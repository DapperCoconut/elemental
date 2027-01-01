import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { TroopBody } from '../../entities/TroopBody';
import type { Projectile } from '../../combat/Projectile';
import { graftBoost, graftDamageMult, graftStacks, GRAFT_HP_MULT, GRAFT_MAX_STACKS } from '../../combat/SummonGraft';
import { MAG, MagmaColorFn, MagmaFx } from './MagmaVisuals';
import { crewMate, MateKind } from './MagmaUpgradeVisuals';

/**
 * Limoncello's upgrade: flaming pirates climbing up out of the hold.
 *
 * Each is a `TroopBody`, registered where its owner's enemies look for targets, so every element
 * can hit one without knowing they exist (as Emotion's soldiers are). Online the owner's machine
 * runs them; the other draws a snapshot and reports what it does to them (`mgm-crew` / `mgm-hit`).
 */

type Owner = 'player' | 'npc';

interface MateStats { hp: number; r: number; speed: number; dmg: number; atkMs: number; windMs: number; range: number; standoff: number }

export const CREW: Record<MateKind, MateStats> = {
  sword: { hp: 24, r: 11, speed: 150, dmg: 7, atkMs: 950, windMs: 220, range: 40, standoff: 32 },
  pistol: { hp: 18, r: 11, speed: 95, dmg: 9, atkMs: 2200, windMs: 450, range: 340, standoff: 230 },
  blunder: { hp: 34, r: 13, speed: 78, dmg: 3, atkMs: 2600, windMs: 500, range: 130, standoff: 85 },
};
const ORDER: MateKind[] = ['sword', 'pistol', 'blunder'];
const KIND_NO: Record<MateKind, number> = { sword: 0, pistol: 1, blunder: 2 };
/** The first three come up together; after that, one at a time. */
export const CREW_FIRST = 3;
export const CREW_EVERY_MS = 6500;
export const CREW_CAP = 5;
/** How long they last once the ship is gone. */
export const CREW_ORPHAN_MS = 8000;
const RISE_MS = 520;
const SWING_MS = 260;
/** The swing lands a little further out than where he starts it. */
const SWORD_REACH = 52;
const PISTOL_SPEED = 470;
const PISTOL_FLY = 420;
const BLUNDER_PELLETS = 5;
const BLUNDER_FLY = 160;
const BLUNDER_SHOVE = 60;
const SNAP_MS = 120;
const LOST_MS = 2500;

interface Mate {
  id: number;
  owner: Owner;
  kind: MateKind;
  body: TroopBody;
  x: number;
  y: number;
  facing: number;
  march: number;
  bornAt: number;
  nextAtkAt: number;
  /** When the wind-up ends and it goes off; 0 when not winding up. */
  strikeAt: number;
  swungAt: number;
  /** 0 while there is a ship under him. */
  until: number;
  seed: number;
  /** Attacks made, for the other machine to replay. */
  shots: number;
  netX: number;
  netY: number;
  netSeenAt: number;
}

interface CrewSide { mates: Mate[]; nextAt: number; mustered: number; nextId: number; snapAt: number; hadAny: boolean }
const makeSide = (): CrewSide => ({ mates: [], nextAt: 0, mustered: 0, nextId: 1, snapAt: 0, hadAny: false });

/** A shot leaving a sailor's gun: the kit flies it with its own pellets. */
export interface CrewShot { x: number; y: number; ang: number; speed: number; range: number; dmg: number; shove: number }

/** What the crew needs from the kit that owns it. */
export interface CrewHost {
  readonly scene: Phaser.Scene;
  readonly now: number;
  readonly player: Fighter;
  readonly projectiles: Phaser.Physics.Arcade.Group;
  /** This machine decides what that side's crew does. */
  simulates(owner: Owner): boolean;
  /** Another machine is on the other end of a one-on-one bout. */
  readonly duelOnline: boolean;
  /** Anybody at all is on the other end. */
  readonly online: boolean;
  /** That side's crew belongs on the board as something its enemies can hit. */
  hittable(owner: Owner): boolean;
  targetsOf(owner: Owner): Fighter[];
  strike(owner: Owner, t: Fighter, amount: number): void;
  shove(t: Fighter, ang: number, distance: number): void;
  shoot(owner: Owner, shot: CrewShot): void;
  addEnemyBody(f: Fighter): void;
  removeEnemyBody(f: Fighter): void;
  broadcast(id: string): void;
  mirrorX(x: number): number;
  clampX(x: number): number;
  clampY(y: number): number;
  fx(owner: Owner): MagmaFx;
  col(owner: Owner): MagmaColorFn;
  sfx(name: string, x: number, rate: number, volume: number): void;
}

export class MagmaCrew {
  private sides: Record<Owner, CrewSide> = { player: makeSide(), npc: makeSide() };
  private seq = 0;

  constructor(private readonly host: CrewHost) {}

  /** Runs before the new match's fighters exist: the old bodies went down with the old scene. */
  reset(): void {
    for (const o of ['player', 'npc'] as Owner[]) for (const m of this.sides[o].mates) if (m.body.active) m.body.destroy();
    this.sides = { player: makeSide(), npc: makeSide() };
  }

  count(owner: Owner): number { return this.sides[owner].mates.length; }

  /** A ship has just finished coming up: her first watch is on its way out of the hold. */
  board(owner: Owner): void {
    const s = this.sides[owner];
    s.nextAt = this.host.now;
    s.mustered = 0;
    for (const m of s.mates) m.until = 0;
  }

  /** She has gone down. Whoever is left fights on until he burns out. */
  orphan(owner: Owner): void {
    for (const m of this.sides[owner].mates) if (!m.until) m.until = this.host.now + CREW_ORPHAN_MS;
  }

  update(owner: Owner, hatch: { x: number; y: number } | null, dt: number): void {
    const s = this.sides[owner];
    const now = this.host.now;
    if (hatch && this.host.simulates(owner) && now >= s.nextAt) {
      const n = s.mustered === 0 ? CREW_FIRST : 1;
      for (let i = 0; i < n && s.mates.length < CREW_CAP; i++) {
        this.spawn(owner, ORDER[s.mustered % ORDER.length], hatch.x + (i - (n - 1) / 2) * 34, hatch.y);
        s.mustered++;
      }
      s.nextAt = now + CREW_EVERY_MS;
    }
    for (const m of [...s.mates]) {
      if (this.host.simulates(owner)) this.think(m, dt);
      else {
        const k = Math.min(1, dt * 14);
        if (Math.hypot(m.netX - m.x, m.netY - m.y) > 1) m.march += dt * 10;
        m.x += (m.netX - m.x) * k;
        m.y += (m.netY - m.y) * k;
        if (now - m.netSeenAt > LOST_MS) { this.remove(m, false); continue; }
      }
      if (!m.body.active) continue;
      m.body.place(m.x, m.y);
      const p = this.host.player;
      if (owner === 'player' && this.host.hittable(owner) && !p.bodySections.includes(m.body)) p.bodySections.push(m.body);
    }
    this.separate(s.mates, dt);
    if (owner === 'player') { this.catchShots(); this.relay(); }
  }

  private spawn(owner: Owner, kind: MateKind, px: number, py: number, id?: number): Mate {
    const s = this.sides[owner];
    const st = CREW[kind];
    const x = this.host.clampX(px), y = this.host.clampY(py);
    const body = new TroopBody(this.host.scene, x, y, `${kind} pirate`, MAG.magma, st.hp, st.r);
    // Online, ours lose only what the other machine says it took: its attacks are replayed here
    // too, and every blow would land twice.
    body.netAuthoritativeDamage = owner === 'player' && this.host.duelOnline;
    const now = this.host.now;
    const m: Mate = {
      id: id ?? s.nextId++, owner, kind, body, x, y, facing: Math.PI / 2, march: Math.random() * 6, bornAt: now,
      nextAtkAt: now + RISE_MS + 200 + Math.random() * 300, strikeAt: 0, swungAt: -9999, until: 0, seed: Math.random() * 99,
      shots: 0, netX: x, netY: y, netSeenAt: now,
    };
    body.onStruck = (lost) => {
      this.host.fx(m.owner).ember(m.x, m.y - 6, 4, 14, 320, MAG.gold);
      if (m.owner === 'npc' && this.host.duelOnline) this.host.broadcast(`mgm-hit:${m.id}:${Math.round(lost)}:${this.seq++}`);
    };
    this.register(m);
    s.mates.push(m);
    const fx = this.host.fx(owner);
    fx.erupt(x, y, 24, MAG.gold);
    fx.smoke(x, y, 3, 600);
    return m;
  }

  private register(m: Mate): void {
    if (!this.host.hittable(m.owner)) return;
    if (m.owner === 'npc') this.host.addEnemyBody(m.body);
    else this.host.player.bodySections.push(m.body);
  }

  private unregister(m: Mate): void {
    if (m.owner === 'npc') { if (this.host.hittable('npc')) this.host.removeEnemyBody(m.body); return; }
    const p = this.host.player;
    if (p) p.bodySections = p.bodySections.filter((b) => b !== m.body);
  }

  private remove(m: Mate, loud: boolean): void {
    const s = this.sides[m.owner];
    const i = s.mates.indexOf(m);
    if (i < 0) return;
    s.mates.splice(i, 1);
    this.unregister(m);
    if (loud) {
      const fx = this.host.fx(m.owner);
      fx.erupt(m.x, m.y, 26, MAG.magma);
      fx.splat(m.x, m.y, 16);
      fx.smoke(m.x, m.y, 4, 800);
      this.host.sfx('sizzle', m.x, 1.1, 0.5);
    }
    if (m.body.active) m.body.destroy();
  }

  private think(m: Mate, dt: number): void {
    const now = this.host.now;
    if (!m.body.active || m.body.hp <= 0 || (m.until > 0 && now >= m.until)) { this.remove(m, true); return; }
    if (now < m.bornAt + RISE_MS) return;
    if (m.body.stunnedUntil > Date.now() || m.body.frozenUntil > now) { m.strikeAt = 0; return; }
    const st = CREW[m.kind];
    let foe: Fighter | null = null;
    let d = Infinity;
    for (const t of this.host.targetsOf(m.owner)) {
      const k = Math.hypot(t.x - m.x, t.y - m.y);
      if (k < d) { d = k; foe = t; }
    }
    if (!foe) { m.strikeAt = 0; return; }
    const want = Math.atan2(foe.y - m.y, foe.x - m.x);

    if (m.strikeAt > 0) {
      // He commits to a line as the wind-up ends, so stepping aside late beats him.
      if (m.strikeAt - now > 120) m.facing = want;
      if (now >= m.strikeAt) { m.strikeAt = 0; m.shots++; this.attack(m, true); }
      return;
    }
    m.facing += Phaser.Math.Angle.Wrap(want - m.facing) * Math.min(1, dt * 10);
    if (d <= st.range && now >= m.nextAtkAt) {
      m.strikeAt = now + st.windMs;
      m.nextAtkAt = now + st.atkMs;
      return;
    }
    const step = st.speed * m.body.emotionSlowMult() * dt;
    // The gunman gives ground when crowded; the other two only ever come on.
    const dir = d > st.standoff ? 1 : m.kind === 'pistol' && d < st.standoff - 70 ? -0.7 : 0;
    if (!dir) return;
    m.march += dt * (6 + st.speed / 22);
    m.x = this.host.clampX(m.x + Math.cos(want) * Math.min(step, Math.abs(d - st.standoff)) * dir);
    m.y = this.host.clampY(m.y + Math.sin(want) * Math.min(step, Math.abs(d - st.standoff)) * dir);
  }

  /** The blow itself. `real` is false for a replica, which only shows it. */
  private attack(m: Mate, real: boolean): void {
    const st = CREW[m.kind];
    const mult = graftDamageMult(m);
    m.swungAt = this.host.now;
    if (m.kind === 'sword') {
      this.host.sfx('slash', m.x, 1.3, 0.4);
      if (!real) return;
      for (const t of this.host.targetsOf(m.owner)) {
        if (Math.hypot(t.x - m.x, t.y - m.y) > SWORD_REACH) continue;
        if (Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - m.y, t.x - m.x) - m.facing)) > 1.1) continue;
        this.host.strike(m.owner, t, st.dmg * mult);
      }
      return;
    }
    const mx = m.x + Math.cos(m.facing) * (st.r + 18), my = m.y + Math.sin(m.facing) * (st.r + 18);
    const dmg = real ? st.dmg * mult : 0;
    if (m.kind === 'pistol') {
      this.host.shoot(m.owner, { x: mx, y: my, ang: m.facing, speed: PISTOL_SPEED, range: PISTOL_FLY, dmg, shove: 10 });
      this.host.sfx('explosion-small', m.x, 1.8, 0.35);
    } else {
      for (let i = 0; i < BLUNDER_PELLETS; i++) {
        const a = m.facing + (i / (BLUNDER_PELLETS - 1) - 0.5) * 0.66;
        this.host.shoot(m.owner, { x: mx, y: my, ang: a, speed: 520, range: BLUNDER_FLY, dmg, shove: BLUNDER_SHOVE });
      }
      this.host.sfx('explosion-small', m.x, 1.3, 0.5);
    }
    this.host.fx(m.owner).smoke(mx, my, 2, 500);
  }

  /** Nobody stands inside anybody. */
  private separate(mates: Mate[], dt: number): void {
    for (let i = 0; i < mates.length; i++) {
      for (let j = i + 1; j < mates.length; j++) {
        const a = mates[i], b = mates[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const gap = CREW[a.kind].r + CREW[b.kind].r + 6 - d;
        if (gap <= 0) continue;
        const k = Math.min(gap / 2, 90 * dt);
        a.x = this.host.clampX(a.x - (dx / d) * k); a.y = this.host.clampY(a.y - (dy / d) * k);
        b.x = this.host.clampX(b.x + (dx / d) * k); b.y = this.host.clampY(b.y + (dy / d) * k);
      }
    }
  }

  /** The enemy's shots against the player's sailors; the npc's are in the arena's own enemy group. */
  private catchShots(): void {
    const mine = this.sides.player.mates;
    if (!mine.length || !this.host.hittable('player')) return;
    for (const obj of [...(this.host.projectiles?.getChildren?.() ?? [])]) {
      const p = obj as Projectile;
      if (!p.active || p.isFromPlayer || p.isHeal) continue;
      const m = mine.find((o) => o.body.active && o.body.hp > 0 && Math.hypot(p.x - o.x, p.y - o.y) <= CREW[o.kind].r + 8);
      if (!m) continue;
      m.body.lastDamageOwner = 'npc';
      m.body.takeDamage(Math.max(1, p.damage));
      p.setActive(false).setVisible(false);
      (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
    }
  }

  paint(g: Phaser.GameObjects.Graphics, t: number): void {
    const now = this.host.now;
    for (const o of ['player', 'npc'] as Owner[]) {
      for (const m of this.sides[o].mates) {
        crewMate(g, this.host.col(o), {
          kind: m.kind, x: m.x, y: m.y, r: CREW[m.kind].r, facing: m.facing, march: m.march, seed: m.seed,
          rise: Phaser.Math.Clamp((now - m.bornAt) / RISE_MS, 0, 1),
          swing: Phaser.Math.Clamp((now - m.swungAt) / SWING_MS, 0, 1),
          wind: m.strikeAt > 0 ? Phaser.Math.Clamp(1 - (m.strikeAt - now) / CREW[m.kind].windMs, 0, 1) : 0,
          hp: m.body.hp / m.body.maxHp,
          burn: m.until > 0 ? Phaser.Math.Clamp((m.until - now) / CREW_ORPHAN_MS, 0, 1) : 1,
        }, t);
      }
    }
  }

  // ── Online ─────────────────────────────────────────────────────────────

  private relay(): void {
    const s = this.sides.player;
    if (!this.host.online || this.host.now < s.snapAt || (!s.mates.length && !s.hadAny)) return;
    s.snapAt = this.host.now + SNAP_MS;
    s.hadAny = s.mates.length > 0;
    const rows = s.mates.map((m) => [
      m.id, KIND_NO[m.kind], Math.round(m.x), Math.round(m.y), Math.max(0, Math.round(m.body.hp)),
      m.shots, Math.round(m.facing * 100), m.until > 0 ? Math.max(1, Math.round(m.until - this.host.now)) : 0,
    ].join(','));
    this.host.broadcast(`mgm-crew:${this.seq++}:${rows.join(';')}`);
  }

  /** Their crew, as their machine last had it. */
  applySnapshot(body: string): void {
    const s = this.sides.npc;
    const now = this.host.now;
    const seen = new Set<number>();
    for (const row of body ? body.split(';') : []) {
      const v = row.split(',').map(Number);
      if (v.length < 8 || v.some((n) => !Number.isFinite(n))) continue;
      const [id, kindNo, rx, y, hp, shots, facing, left] = v;
      const kind = ORDER[kindNo];
      if (!kind) continue;
      const x = this.host.mirrorX(rx);
      seen.add(id);
      let m = s.mates.find((o) => o.id === id);
      if (!m) {
        if (hp <= 0) continue;
        m = this.spawn('npc', kind, x, y, id);
        m.shots = shots;
      }
      m.netX = x; m.netY = y; m.netSeenAt = now;
      m.facing = this.host.mirrorX(0) === 0 ? facing / 100 : Math.PI - facing / 100;
      m.until = left > 0 ? now + left : 0;
      // Their word on its health is final, except that one we have just cut down stays down.
      if (m.body.active && m.body.hp > 0) m.body.hp = Math.max(1, hp);
      if (shots !== m.shots) { m.shots = shots; this.attack(m, false); }
    }
    for (const m of [...s.mates]) if (!seen.has(m.id)) this.remove(m, true);
  }

  /** They hit one of ours. */
  applyHit(id: number, amount: number): void {
    const m = this.sides.player.mates.find((o) => o.id === id);
    if (!m || !m.body.active || m.body.hp <= 0) return;
    m.body.lastDamageOwner = 'npc';
    m.body.takeDamage(Math.max(1, amount), { netApplied: true });
  }

  // ── Ruin and Splice ────────────────────────────────────────────────────

  purge(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    for (const o of ['player', 'npc'] as Owner[]) {
      if (o === exceptOwner || !this.host.simulates(o)) continue;
      for (const m of [...this.sides[o].mates]) {
        if (Math.hypot(m.x - x, m.y - y) > radius) continue;
        report?.(m.x, m.y);
        this.remove(m, true);
        n++;
      }
    }
    return n;
  }

  /** Theirs change sides, the caster's own come back tougher. */
  graft(
    x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun = false,
  ): number {
    let n = 0;
    // Listed up front: one that has just changed sides must not then be strengthened as well.
    for (const m of [...this.sides.player.mates, ...this.sides.npc.mates]) {
      if (Math.hypot(m.x - x, m.y - y) > radius || !m.body.active) continue;
      const turns = m.owner !== caster;
      if (!turns && (dryRun ? graftStacks(m) >= GRAFT_MAX_STACKS : !graftBoost(m))) continue;
      report?.(m.x, m.y, turns);
      n++;
      if (dryRun) continue;
      if (turns) this.turn(m, caster);
      else { m.body.maxHp *= GRAFT_HP_MULT; m.body.hp *= GRAFT_HP_MULT; }
    }
    return n;
  }

  private turn(m: Mate, to: Owner): void {
    const from = this.sides[m.owner];
    from.mates.splice(from.mates.indexOf(m), 1);
    this.unregister(m);
    m.owner = to;
    m.id = this.sides[to].nextId++;
    m.strikeAt = 0;
    // No ship of his new captain's under him: he burns out like any other castaway.
    m.until = this.host.now + CREW_ORPHAN_MS;
    m.body.netAuthoritativeDamage = to === 'player' && this.host.duelOnline;
    this.sides[to].mates.push(m);
    this.register(m);
  }
}
