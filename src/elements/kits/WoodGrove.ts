import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { TroopBody } from '../../entities/TroopBody';
import type { Projectile } from '../../combat/Projectile';
import { graftBoost, graftDamageMult, graftStacks, GRAFT_HP_MULT, GRAFT_MAX_STACKS } from '../../combat/SummonGraft';
import type { Owner } from './KitModule';
import { WOOD, WoodColorFn, WoodFx } from './GluttonyVisuals';
import { BREW_KINDS, BrewKind } from './WoodVisuals';
import { logLash, mandrake, mandrakeAura, sanctuaryLog } from './WoodUpgradeVisuals';

/**
 * What Wood grows that has health of its own: Mandrake's root-children and Sanctuary's log.
 *
 * Each is a `TroopBody`, registered where its owner's enemies look for targets (as Magma's crew is). Online the
 * owner's machine runs them; the other draws a snapshot and reports what it does to them (`wdx-md` / `wdx-mh`).
 */

export const MANDRAKE_HP = 25;
export const MANDRAKE_CAP = 4;
export const MANDRAKE_AURA_R = 110;
/** The aura is this share of the brew that raised it. */
export const MANDRAKE_POT = 0.6;
const MANDRAKE_R = 11;
const MANDRAKE_SPEED = 190;
const MANDRAKE_RISE_MS = 650;
const AURA_MS = 400;
// Briar: they fight.
const SWIPE_DMG = 6;
const SWIPE_MS = 900;
const SWIPE_REACH = 34;
/** They go for enemies this close to whoever they are looking after. */
const SWIPE_LEASH = 230;
const ROUSED_ATTACK = 0.5;

export const LOG_HP = 100;
const LOG_R = 20;
const LASH_R = 170;
const LASH_EVERY_MS = 2600;
export const LASH_HOLD_MS = 1100;
const LASH_SHOW_MS = 520;

const SNAP_MS = 120;
const LOST_MS = 2500;
const LOG_ROW = 9;

export interface Mandrake {
  id: number; owner: Owner; kind: BrewKind; body: TroopBody; x: number; y: number; facing: number; march: number; seed: number;
  bornAt: number; until: number; auraAt: number; nextAtkAt: number; swungAt: number; hurtAt: number;
  /** Briar: a thorn has set it going. */ rousedUntil: number;
  shots: number; netX: number; netY: number; netSeenAt: number;
}

export interface Log {
  id: number; owner: Owner; body: TroopBody; x: number; y: number; bornAt: number; until: number; nextLashAt: number; hurtAt: number;
  lash: { x: number; y: number; at: number; seed: number } | null; lashes: number; occupied: boolean; netSeenAt: number;
}

export interface GroveHost {
  readonly scene: Phaser.Scene;
  readonly now: number;
  readonly player: Fighter;
  readonly projectiles: Phaser.Physics.Arcade.Group;
  readonly online: boolean;
  readonly duelOnline: boolean;
  simulates(owner: Owner): boolean;
  hittable(owner: Owner): boolean;
  enemiesOf(owner: Owner): Fighter[];
  /** Who the mandrakes keep close to: allies, or the ent when it has none. */
  wardsOf(owner: Owner): Fighter[];
  /** Briar focus. */
  fights(owner: Owner): boolean;
  /** That side's ent already deals Thornwine damage, which its enemies take whoever hits them. */
  furious(owner: Owner): boolean;
  spreadAura(m: Mandrake): void;
  strike(owner: Owner, t: Fighter, amount: number, x: number, y: number): void;
  entrap(owner: Owner, t: Fighter, ms: number): void;
  addEnemyBody(f: Fighter): void;
  removeEnemyBody(f: Fighter): void;
  broadcast(id: string): void;
  mirrorX(x: number): number;
  mirrorAng(a: number): number;
  clampX(x: number): number;
  clampY(y: number): number;
  fx(owner: Owner): WoodFx;
  col(owner: Owner): WoodColorFn;
  brewCol(owner: Owner): WoodColorFn;
  sfx(name: string, x: number, rate: number, volume: number): void;
}

export class WoodGrove {
  mandrakes: Mandrake[] = [];
  logs: Log[] = [];
  private nextId = 1;
  private seq = 0;
  private snapAt = 0;
  private hadAny = false;

  constructor(private readonly host: GroveHost) {}

  /** Runs before the new match's fighters exist. */
  reset(): void {
    for (const o of [...this.mandrakes, ...this.logs]) if (o.body.active) o.body.destroy();
    this.mandrakes = [];
    this.logs = [];
    this.hadAny = false;
    this.snapAt = 0;
  }

  get empty(): boolean { return !this.mandrakes.length && !this.logs.length && !this.hadAny; }
  of(owner: Owner): Mandrake[] { return this.mandrakes.filter((m) => m.owner === owner && m.body.active && m.body.hp > 0); }
  logOf(owner: Owner): Log | null { return this.logs.find((l) => l.owner === owner && l.body.active && l.body.hp > 0) ?? null; }
  bodiesOf(owner: Owner): TroopBody[] { return [...this.mandrakes, ...this.logs].filter((o) => o.owner === owner && o.body.active).map((o) => o.body); }

  // ── Growing and dying ──────────────────────────────────────────────────

  private makeBody(owner: Owner, name: string, x: number, y: number, hp: number, r: number): TroopBody {
    const body = new TroopBody(this.host.scene, x, y, name, WOOD.wood, hp, r);
    body.netAuthoritativeDamage = owner === 'player' && this.host.duelOnline;
    return body;
  }

  private struck(o: Mandrake | Log, lost: number): void {
    o.hurtAt = this.host.now;
    this.host.fx(o.owner).splinters(o.x, o.y - 4, 4, 18, 300, 9);
    if (o.owner === 'npc' && this.host.duelOnline) this.host.broadcast(`wdx-mh:${o.id}:${Math.round(lost)}:${this.seq++}`);
  }

  private register(o: Mandrake | Log): void {
    if (!this.host.hittable(o.owner)) return;
    if (o.owner === 'npc') this.host.addEnemyBody(o.body);
    else if (!this.host.player.bodySections.includes(o.body)) this.host.player.bodySections.push(o.body);
  }

  private unregister(o: Mandrake | Log): void {
    if (o.owner === 'npc') { if (this.host.hittable('npc')) this.host.removeEnemyBody(o.body); return; }
    const p = this.host.player;
    if (p) p.bodySections = p.bodySections.filter((b) => b !== o.body);
  }

  sprout(owner: Owner, kind: BrewKind, px: number, py: number, id?: number): Mandrake {
    const mine = this.of(owner);
    if (id === undefined && mine.length >= MANDRAKE_CAP) this.remove(mine[0], true);
    const x = this.host.clampX(px), y = this.host.clampY(py), now = this.host.now;
    const body = this.makeBody(owner, 'Mandrake', x, y, MANDRAKE_HP, MANDRAKE_R);
    const m: Mandrake = {
      id: id ?? this.nextId++, owner, kind, body, x, y, facing: Math.PI / 2, march: 0, seed: Math.random() * 99, bornAt: now, until: Infinity,
      auraAt: now + MANDRAKE_RISE_MS, nextAtkAt: now + MANDRAKE_RISE_MS + 200, swungAt: -9999, hurtAt: -9999, rousedUntil: 0,
      shots: 0, netX: x, netY: y, netSeenAt: now,
    };
    body.onStruck = (lost) => this.struck(m, lost);
    this.register(m);
    this.mandrakes.push(m);
    this.host.fx(owner).splinters(x, y + 6, 10, 30, 520, 5);
    this.host.sfx('vine-grow', x, 1.5, 0.5);
    return m;
  }

  plantLog(owner: Owner, x: number, y: number, id?: number): Log {
    for (const l of this.logs.filter((q) => q.owner === owner)) this.remove(l, false);
    const body = this.makeBody(owner, 'Sanctuary', x, y, LOG_HP, LOG_R), now = this.host.now;
    const l: Log = { id: id ?? this.nextId++, owner, body, x, y, bornAt: now, until: Infinity, nextLashAt: now + 500, hurtAt: -9999, lash: null, lashes: 0, occupied: false, netSeenAt: now };
    body.onStruck = (lost) => this.struck(l, lost);
    this.register(l);
    this.logs.push(l);
    return l;
  }

  private remove(o: Mandrake | Log, loud: boolean): void {
    const isLog = 'lashes' in o;
    if (isLog) this.logs = this.logs.filter((l) => l !== o);
    else this.mandrakes = this.mandrakes.filter((m) => m !== o);
    this.unregister(o);
    if (loud) {
      const fx = this.host.fx(o.owner);
      fx.splinters(o.x, o.y - (isLog ? 14 : 0), isLog ? 26 : 9, isLog ? 74 : 34, isLog ? 760 : 460, 9);
      fx.leaves(o.x, o.y - 10, isLog ? 14 : 5, isLog ? 60 : 24, 900, 9);
      this.host.sfx(isLog ? 'shield-break' : 'hit', o.x, isLog ? 0.6 : 1.5, 0.6);
    }
    if (o.body.active) o.body.destroy();
  }

  // ── Per frame ──────────────────────────────────────────────────────────

  update(dt: number): void {
    const now = this.host.now;
    for (const o of [...this.mandrakes, ...this.logs]) {
      if (!o.body.active || (this.host.simulates(o.owner) && (o.body.hp <= 0 || now >= o.until))) { this.remove(o, true); continue; }
      if (!this.host.simulates(o.owner) && now - o.netSeenAt > LOST_MS) { this.remove(o, false); continue; }
      if (o.owner === 'player') this.register(o);
    }
    const taken = new Map<Fighter, number>();
    for (const m of this.mandrakes) {
      if (this.host.simulates(m.owner)) this.think(m, dt, taken);
      else {
        if (Math.hypot(m.netX - m.x, m.netY - m.y) > 1) m.march += dt * 11;
        m.x += (m.netX - m.x) * Math.min(1, dt * 14);
        m.y += (m.netY - m.y) * Math.min(1, dt * 14);
      }
      m.body.place(m.x, m.y);
    }
    for (const l of this.logs) {
      l.body.place(l.x, l.y);
      if (this.host.simulates(l.owner) && now >= l.nextLashAt) this.tryLash(l);
    }
    this.catchShots();
    this.relay();
  }

  private nearest(owner: Owner, x: number, y: number, within: number): Fighter | null {
    let best: Fighter | null = null, bd = within;
    for (const e of this.host.enemiesOf(owner)) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  private think(m: Mandrake, dt: number, taken: Map<Fighter, number>): void {
    const now = this.host.now;
    if (now < m.bornAt + MANDRAKE_RISE_MS) return;
    // Shared out: each keeps to whoever has fewest so far.
    const wards = this.host.wardsOf(m.owner);
    let ward: Fighter | null = null;
    for (const w of wards) if (!ward || (taken.get(w) ?? 0) < (taken.get(ward) ?? 0)) ward = w;
    if (ward) taken.set(ward, (taken.get(ward) ?? 0) + 1);
    if (now >= m.auraAt) { m.auraAt = now + AURA_MS; this.host.spreadAura(m); }
    if (m.body.stunnedUntil > Date.now() || m.body.frozenUntil > now) return;

    let gx = m.x, gy = m.y, stop = 6;
    const home = ward ?? m;
    if (ward) {
      const a = m.seed + this.mandrakes.indexOf(m) * 2.1;
      gx = ward.x + Math.cos(a) * 46; gy = ward.y + Math.sin(a) * 38;
    }
    const foe = this.host.fights(m.owner) ? this.nearest(m.owner, home.x, home.y, SWIPE_LEASH) : null;
    if (foe) {
      const d = Math.hypot(foe.x - m.x, foe.y - m.y), reach = SWIPE_REACH + ((foe.body as Phaser.Physics.Arcade.Body | null)?.radius || 18);
      gx = foe.x; gy = foe.y; stop = reach - 8;
      m.facing = Math.atan2(foe.y - m.y, foe.x - m.x);
      if (d <= reach && now >= m.nextAtkAt) {
        const roused = now < m.rousedUntil ? ROUSED_ATTACK : 1;
        m.nextAtkAt = now + SWIPE_MS * m.body.woodClickCooldownMult * roused;
        m.swungAt = now; m.shots++;
        // The ent's own Thornwine is already in what its enemies take: count the cup once.
        const cup = this.host.furious(m.owner) ? 1 : m.body.woodDamageMult;
        this.host.strike(m.owner, foe, SWIPE_DMG * graftDamageMult(m) * cup, m.x, m.y);
        this.host.sfx('slash', m.x, 1.7, 0.3);
      }
    }
    const dx = gx - m.x, dy = gy - m.y, d = Math.hypot(dx, dy);
    if (d <= stop) return;
    if (!foe) m.facing = Math.atan2(dy, dx);
    // Left behind (a swap, a dash), it hurries.
    const v = MANDRAKE_SPEED * (d > 220 ? 2 : 1) * m.body.woodSpeedMult * m.body.statusSpeedMult(), step = Math.min(v * dt, d - stop);
    m.march += dt * (5 + v / 24);
    m.x = this.host.clampX(m.x + (dx / d) * step);
    m.y = this.host.clampY(m.y + (dy / d) * step);
  }

  private tryLash(l: Log): void {
    const e = this.nearest(l.owner, l.x, l.y, LASH_R);
    if (!e || e instanceof TroopBody) return;
    l.nextLashAt = this.host.now + LASH_EVERY_MS;
    l.lashes++;
    this.showLash(l, e.x, e.y);
    this.host.entrap(l.owner, e, LASH_HOLD_MS);
  }

  private showLash(l: Log, x: number, y: number): void {
    l.lash = { x, y, at: this.host.now, seed: Math.random() * 9 };
    this.host.sfx('whoosh', l.x, 0.7, 0.5);
  }

  /** The enemy's shots against the player's growths; the npc's are in the arena's own enemy group. */
  private catchShots(): void {
    const mine = [...this.mandrakes, ...this.logs].filter((o) => o.owner === 'player');
    if (!mine.length || !this.host.hittable('player')) return;
    for (const obj of [...(this.host.projectiles?.getChildren?.() ?? [])]) {
      const p = obj as Projectile;
      if (!p.active || p.isFromPlayer || p.isHeal) continue;
      const o = mine.find((q) => q.body.active && q.body.hp > 0 && Math.hypot(p.x - q.x, p.y - q.y) <= ('lashes' in q ? LOG_R : MANDRAKE_R) + 8);
      if (!o) continue;
      o.body.lastDamageOwner = 'npc';
      o.body.takeDamage(Math.max(1, p.damage));
      p.setActive(false).setVisible(false);
      (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  paint(ground: Phaser.GameObjects.Graphics, mid: Phaser.GameObjects.Graphics, t: number): void {
    const now = this.host.now;
    for (const l of this.logs) {
      sanctuaryLog(mid, this.host.col(l.owner), l.x, l.y + 18, l.body.hp / l.body.maxHp, l.occupied, Math.max(0, 1 - (now - l.hurtAt) / 220), t);
      if (l.lash && now - l.lash.at < LASH_SHOW_MS) logLash(mid, this.host.col(l.owner), { x: l.x, y: l.y + 10 }, l.lash, (now - l.lash.at) / LASH_SHOW_MS, l.lash.seed);
    }
    for (const m of [...this.mandrakes].sort((a, b) => a.y - b.y)) {
      const rise = Phaser.Math.Clamp((now - m.bornAt) / MANDRAKE_RISE_MS, 0, 1);
      mandrakeAura(ground, this.host.brewCol(m.owner), m.kind, m.x, m.y, MANDRAKE_AURA_R * rise, t, 0.9);
      mandrake(mid, this.host.brewCol(m.owner), {
        kind: m.kind, x: m.x, y: m.y, r: MANDRAKE_R + (now < m.rousedUntil ? 1.5 : 0), facing: m.facing, march: m.march, seed: m.seed, rise,
        swing: Phaser.Math.Clamp((now - m.swungAt) / 260, 0, 1), hp: m.body.hp / m.body.maxHp, fights: this.host.fights(m.owner), hurt: now - m.hurtAt < 120 ? 1 : 0,
      }, t);
    }
  }

  // ── Online ─────────────────────────────────────────────────────────────

  private relay(): void {
    if (!this.host.online || this.host.now < this.snapAt) return;
    const mine = this.mandrakes.filter((m) => m.owner === 'player'), log = this.logOf('player');
    if (!mine.length && !log && !this.hadAny) return;
    this.snapAt = this.host.now + SNAP_MS;
    this.hadAny = mine.length > 0 || !!log;
    const rows = mine.map((m) => [m.id, BREW_KINDS.indexOf(m.kind), Math.round(m.x), Math.round(m.y), Math.round(m.body.hp), m.shots, Math.round(m.facing * 100)].join(','));
    if (log) rows.push([log.id, LOG_ROW, Math.round(log.x), Math.round(log.y), Math.round(log.body.hp), log.lashes, log.occupied ? 1 : 0, ...(log.lash ? [Math.round(log.lash.x), Math.round(log.lash.y)] : [])].join(','));
    this.host.broadcast(`wdx-md:${this.seq++}:${rows.join(';')}`);
  }

  applySnapshot(text: string): void {
    const now = this.host.now, seen = new Set<number>();
    for (const row of text ? text.split(';') : []) {
      const v = row.split(',').map(Number);
      if (v.length < 7 || v.some((n) => !Number.isFinite(n))) continue;
      const [id, kindNo, rx, y, hp, count, extra] = v, x = this.host.mirrorX(rx);
      seen.add(id);
      if (kindNo === LOG_ROW) {
        let l = this.logs.find((q) => q.owner === 'npc' && q.id === id);
        if (!l) { l = this.plantLog('npc', x, y, id); l.lashes = count; }
        l.netSeenAt = now; l.occupied = extra === 1;
        if (l.body.hp > 0) l.body.hp = Math.max(1, hp);
        if (count !== l.lashes) { l.lashes = count; if (v.length >= 9) this.showLash(l, this.host.mirrorX(v[7]), v[8]); }
        continue;
      }
      const kind = BREW_KINDS[kindNo];
      if (!kind) continue;
      let m = this.mandrakes.find((q) => q.owner === 'npc' && q.id === id);
      if (!m) { m = this.sprout('npc', kind, x, y, id); m.shots = count; }
      m.netX = x; m.netY = y; m.netSeenAt = now; m.facing = this.host.mirrorAng(extra / 100);
      // Their word on its health is final, except that one we have just cut down stays down.
      if (m.body.hp > 0) m.body.hp = Math.max(1, hp);
      if (count !== m.shots) { m.shots = count; m.swungAt = now; }
    }
    for (const o of [...this.mandrakes, ...this.logs]) if (o.owner === 'npc' && !seen.has(o.id)) this.remove(o, true);
  }

  /** They hit one of ours. */
  applyHit(id: number, amount: number): void {
    const o = [...this.mandrakes, ...this.logs].find((q) => q.owner === 'player' && q.id === id);
    if (!o || !o.body.active || o.body.hp <= 0) return;
    o.body.lastDamageOwner = 'npc';
    o.body.takeDamage(Math.max(1, amount), { netApplied: true });
  }

  // ── Ruin and Splice ────────────────────────────────────────────────────

  purge(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    for (const o of [...this.mandrakes, ...this.logs]) {
      if (o.owner === exceptOwner || !this.host.simulates(o.owner) || Math.hypot(o.x - x, o.y - y) > radius) continue;
      report?.(o.x, o.y);
      this.remove(o, true);
      n++;
    }
    return n;
  }

  /** Theirs change sides (a mandrake follows its new people, a log shelters them); the caster's own come back tougher. */
  graft(x: number, y: number, radius: number, caster: Owner, report?: (px: number, py: number, converted: boolean) => void, dryRun = false): number {
    let n = 0;
    for (const o of [...this.mandrakes, ...this.logs]) {
      if (Math.hypot(o.x - x, o.y - y) > radius || !o.body.active) continue;
      const turns = o.owner !== caster;
      if (!turns && (dryRun ? graftStacks(o) >= GRAFT_MAX_STACKS : !graftBoost(o))) continue;
      report?.(o.x, o.y, turns);
      n++;
      if (dryRun) continue;
      if (!turns) { o.body.maxHp *= GRAFT_HP_MULT; o.body.hp *= GRAFT_HP_MULT; continue; }
      this.unregister(o);
      o.owner = caster;
      o.id = this.nextId++;
      o.netSeenAt = this.host.now;
      o.body.netAuthoritativeDamage = caster === 'player' && this.host.duelOnline;
      this.register(o);
    }
    return n;
  }
}
