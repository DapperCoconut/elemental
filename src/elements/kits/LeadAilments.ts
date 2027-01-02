import type Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import type { KitArenaApi, Owner } from './KitModule';
import type { LeadColorFn } from './LeadVisuals';
import { drawAlight, drawHeadache, drawOpened, drawPoisoned, drawVeins } from './LeadUpgradeVisuals';

/**
 * What Lead leaves in a body: lead poisoning and the headache it stores (Click upgrade, and the plagued gunman's own), being set
 * alight (flamethrower, Molten Lead), and the sniper's and the floating pistols' marks.
 *
 * All of it is decided on the attacker's machine. In an online duel the other machine is told what to draw: `led-ac` (a headache),
 * `led-hx` (it goes off), `led-op` (a mark or a burn). Those copies are `seen`: drawn, and nothing else.
 */

const POISON_MS = 3000;
const ACHE_MS = 5000;
const ACHE_PER_HIT = 1.5;
/** Every hit stored makes the whole headache this much worse. */
const ACHE_GROWTH = 0.02;
export const ACHE_MAX = 120;

const SNIPER_MULT = 1.25;
const SNIPER_MS = 4000;
const PISTOL_MULT = 1.12;
const PISTOL_MS = 2500;
const BURN_TICK_MS = 500;

interface Ache { poisonUntil: number; forever: boolean; hits: number; boomAt: number; seed: number; sentAt: number; seen: boolean }
interface Mark { sniper: number; pistol: number; seen: boolean }
interface Burn { owner: Owner; until: number; next: number; dps: number; seen: boolean }
interface Boom { x: number; y: number; born: number; size: number; seed: number; owner: Owner }

export interface AilmentHost {
  readonly api: KitArenaApi;
  readonly now: number;
  readonly t: number;
  simulates(owner: Owner): boolean;
  fighter(owner: Owner): Fighter;
  col(owner: Owner): LeadColorFn;
  bodyR(f: Fighter): number;
  sfx(owner: Owner, name: string, x: number, rate?: number, volume?: number): void;
  /** To the other player of an online duel only: it names nobody, so it means nothing in co-op. */
  relayDuel(owner: Owner, id: string): void;
  /** A hit that stores nothing: the headache itself. */
  hurtPlain(owner: Owner, f: Fighter, dmg: number, dot: boolean): void;
}

/** What `hits` stored hits are worth when they go off. */
export const acheWorth = (hits: number): number => Math.min(ACHE_MAX, hits * ACHE_PER_HIT * (1 + hits * ACHE_GROWTH));

export class LeadAilments {
  private aches: Record<Owner, Map<Fighter, Ache>> = { player: new Map(), npc: new Map() };
  private marks = new Map<Fighter, Mark>();
  private burns = new Map<Fighter, Burn>();
  private booms: Boom[] = [];

  constructor(private readonly h: AilmentHost) {}

  reset(): void {
    for (const f of this.marks.keys()) f.leadVulnMult = 1;
    this.aches = { player: new Map(), npc: new Map() };
    this.marks.clear();
    this.burns.clear();
    this.booms = [];
  }

  get busy(): boolean { return this.aches.player.size + this.aches.npc.size + this.marks.size + this.burns.size + this.booms.length > 0; }

  acheOn(owner: Owner, f: Fighter): { hits: number; worth: number; left: number } | null {
    const a = this.aches[owner].get(f);
    return a ? { hits: a.hits, worth: acheWorth(a.hits), left: a.hits ? a.boomAt - this.h.now : 0 } : null;
  }
  poisoned(owner: Owner, f: Fighter): boolean { const a = this.aches[owner].get(f); return !!a && (a.forever || this.h.now < a.poisonUntil); }
  alight(f: Fighter): boolean { return (this.burns.get(f)?.until ?? 0) > this.h.now; }
  opened(f: Fighter): number { return this.markMult(this.marks.get(f)); }

  // ── Put on ─────────────────────────────────────────────────────────────────

  private ache(owner: Owner, f: Fighter): Ache {
    let a = this.aches[owner].get(f);
    if (!a || a.seen) { a = { poisonUntil: 0, forever: false, hits: 0, boomAt: 0, seed: Math.random() * 50, sentAt: 0, seen: false }; this.aches[owner].set(f, a); }
    return a;
  }

  /** One laced projectile lands: it stores a hit if they were poisoned already, and poisons them again. */
  struck(owner: Owner, f: Fighter): void {
    if (!this.h.simulates(owner)) return;
    const a = this.ache(owner, f);
    if (a.forever || this.h.now < a.poisonUntil) this.store(owner, f, a);
    a.poisonUntil = this.h.now + POISON_MS * f.statusDurMult;
    this.tell(owner, f, a);
  }

  /** The plagued gunman: poisoned for good, by his own lead. */
  plague(owner: Owner): void { this.ache(owner, this.h.fighter(owner)).forever = true; }

  /** Something hurt the plagued gunman. */
  ownHurt(owner: Owner): void {
    const f = this.h.fighter(owner), a = this.ache(owner, f);
    this.store(owner, f, a);
    this.tell(owner, f, a);
  }

  private store(_owner: Owner, _f: Fighter, a: Ache): void {
    if (a.hits === 0) a.boomAt = this.h.now + ACHE_MS;
    a.hits++;
  }

  private tell(owner: Owner, f: Fighter, a: Ache): void {
    if (this.h.now - a.sentAt < 180) return;
    a.sentAt = this.h.now;
    this.h.relayDuel(owner, `led-ac:${a.hits}:${Math.max(0, Math.round(a.boomAt - this.h.now))}:${f === this.h.fighter(owner) ? 1 : 0}`);
  }

  mark(owner: Owner, f: Fighter, kind: 'sniper' | 'pistol', seen = false): void {
    if (!seen && !this.h.simulates(owner)) return;
    let m = this.marks.get(f);
    if (!m || m.seen !== seen) { m = { sniper: 0, pistol: 0, seen }; this.marks.set(f, m); }
    const ms = (kind === 'sniper' ? SNIPER_MS : PISTOL_MS) * (seen ? 1 : f.statusDurMult);
    if (!seen && m[kind] - this.h.now < ms * 0.5) this.h.relayDuel(owner, `led-op:${kind === 'sniper' ? 's' : 'p'}`);
    m[kind] = this.h.now + ms;
    if (!seen) f.leadVulnMult = this.markMult(m);
  }

  private markMult(m: Mark | undefined): number {
    if (!m) return 1;
    return (this.h.now < m.sniper ? SNIPER_MULT : 1) * (this.h.now < m.pistol ? PISTOL_MULT : 1);
  }

  burn(owner: Owner, f: Fighter, dps: number, ms: number, seen = false): void {
    if (!seen && !this.h.simulates(owner)) return;
    const old = this.burns.get(f), until = this.h.now + ms * (seen ? 1 : f.statusDurMult);
    if (!seen && (!old || old.until - this.h.now < ms * 0.5)) this.h.relayDuel(owner, `led-op:b:${ms}`);
    this.burns.set(f, { owner, until: Math.max(old?.until ?? 0, until), next: old?.next ?? this.h.now + BURN_TICK_MS, dps: Math.max(old && old.until > this.h.now ? old.dps : 0, dps), seen });
  }

  // ── Online duel: what the other machine saw ────────────────────────────────

  hear(head: string, args: string[]): void {
    const n = Number(args[0]), them = this.h.fighter('npc'), me = this.h.fighter('player');
    if (head === 'led-op') {
      if (args[0] === 's') this.mark('npc', me, 'sniper', true);
      else if (args[0] === 'p') this.mark('npc', me, 'pistol', true);
      else if (args[0] === 'b') this.burn('npc', me, 0, Math.min(6000, Number(args[1]) || 0), true);
      return;
    }
    const own = args[2] === '1', f = own ? them : me, map = this.aches.npc;
    if (!Number.isFinite(n) || !f) return;
    if (head === 'led-hx') { map.delete(f); this.boom('npc', f, n); return; }
    const a = map.get(f) ?? { poisonUntil: 0, forever: own, hits: 0, boomAt: 0, seed: Math.random() * 50, sentAt: 0, seen: true };
    a.hits = n; a.boomAt = this.h.now + (Number(args[1]) || 0); a.poisonUntil = this.h.now + POISON_MS;
    map.set(f, a);
  }

  private boom(owner: Owner, f: Fighter, worth: number): void {
    this.booms.push({ x: f.x, y: f.y, born: this.h.now, size: Math.min(1, worth / ACHE_MAX), seed: Math.random() * 50, owner });
    this.h.sfx(owner, 'crystal-shatter', f.x, 0.7, 0.6);
    this.h.sfx(owner, 'explosion-small', f.x, 0.8, 0.5);
    if (worth > 30) this.h.api.scene.cameras.main.shake(140, 0.003 + worth * 0.00004);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  update(): void {
    const now = this.h.now, live = (f: Fighter): boolean => f.active && f.hp > 0;
    for (const owner of ['player', 'npc'] as Owner[]) {
      for (const [f, a] of [...this.aches[owner]]) {
        if (!live(f) || (!a.forever && !a.hits && now >= a.poisonUntil)) { this.aches[owner].delete(f); continue; }
        if (!a.hits || now < a.boomAt) continue;
        if (a.seen) { if (now > a.boomAt + 500) { if (a.forever) a.hits = 0; else this.aches[owner].delete(f); } continue; }
        const worth = acheWorth(a.hits), self = f === this.h.fighter(owner);
        a.hits = 0;
        this.boom(owner, f, worth);
        this.h.relayDuel(owner, `led-hx:${Math.round(worth)}:0:${self ? 1 : 0}`);
        this.h.hurtPlain(owner, f, worth, false);
      }
    }
    for (const [f, m] of [...this.marks]) {
      if (!live(f) || (now >= m.sniper && now >= m.pistol)) { if (!m.seen) f.leadVulnMult = 1; this.marks.delete(f); continue; }
      if (!m.seen) f.leadVulnMult = this.markMult(m);
    }
    for (const [f, b] of [...this.burns]) {
      if (!live(f) || now >= b.until) { this.burns.delete(f); continue; }
      if (b.seen || now < b.next) continue;
      b.next = now + BURN_TICK_MS;
      this.h.hurtPlain(b.owner, f, (b.dps * BURN_TICK_MS) / 1000, true);
    }
    this.booms = this.booms.filter((b) => now - b.born < 520);
  }

  draw(ground: Phaser.GameObjects.Graphics, air: Phaser.GameObjects.Graphics): void {
    const { now, t } = this.h;
    for (const owner of ['player', 'npc'] as Owner[]) {
      const col = this.h.col(owner);
      for (const [f, a] of this.aches[owner]) {
        if (f.forceInvisible) continue;
        const r = this.h.bodyR(f);
        if (a.forever || now < a.poisonUntil) drawPoisoned(air, col, f.x, f.y, r, t, f.alpha);
        if (a.hits) drawVeins(ground, col, f.x, f.y, r, acheWorth(a.hits) / ACHE_MAX, Math.min(1, Math.max(0, (a.boomAt - now) / ACHE_MS)), t, a.seed, f.alpha);
      }
    }
    for (const [f, b] of this.burns) if (!f.forceInvisible) drawAlight(air, this.h.col(b.owner), f.x, f.y, this.h.bodyR(f), t, f.alpha);
    for (const [f, m] of this.marks) if (!f.forceInvisible) drawOpened(air, this.h.col(f === this.h.fighter('player') ? 'npc' : 'player'), f.x, f.y, t, now < m.sniper);
    for (const b of this.booms) drawHeadache(air, this.h.col(b.owner), b.x, b.y, (now - b.born) / 520, b.size, b.seed);
  }

  /** The local player's tray. */
  showStatus(): void {
    const set = this.h.api.setStatusIndicator.bind(this.h.api), me = this.h.fighter('player'), now = this.h.now;
    const a = [this.aches.npc.get(me), this.aches.player.get(me)].filter((x): x is Ache => !!x).sort((x, y) => y.hits - x.hits)[0];
    const sick = a && (a.forever || a.hits > 0 || now < a.poisonUntil), m = this.marks.get(me), b = this.burns.get(me);
    set('lead-poison', sick ? {
      name: 'Lead Poisoning', emoji: '💜', color: 0x9a5cff, count: a.hits || undefined,
      description: 'Every bullet that hits you adds to a headache. It goes off 5 seconds after it starts.',
    } : null);
    set('lead-open', m && this.markMult(m) > 1 ? {
      name: 'Opened Up', emoji: '🎯', color: 0xff4a5a, description: `You take ${Math.round((this.markMult(m) - 1) * 100)}% more damage.`,
    } : null);
    set('lead-burn', b && now < b.until ? { name: 'Alight', emoji: '🔥', color: 0xff7a1a, description: 'Burning.' } : null);
  }

  clearStatus(): void { for (const id of ['lead-poison', 'lead-open', 'lead-burn']) this.h.api.setStatusIndicator(id, null); }
}
