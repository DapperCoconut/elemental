import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { Companion, CompanionKit, REVIVE_RADIUS, STYLE_RANGE, type CompanionWorld } from '../city/Companions';
import type { Husk } from '../Husk';
import type { JourneyNav } from './JourneyNav';
import type { Pt } from './JourneyTypes';

/** An errand for one bot: be there, and work it if it is that sort of place. */
export interface BotJob { x: number; y: number; work: boolean; near?: number }

export interface PartyWorld extends CompanionWorld {
  readonly nav: JourneyNav | null;
  /** Where the fight is: the thing being held, or the player. */
  anchor(): Pt & { r: number };
  jobFor(bot: number): BotJob | null;
  /** The way out is open and that is where everyone is going. */
  leaving(): Pt | null;
  /** Is this floor about to hurt? */
  danger(x: number, y: number): boolean;
  /** Everyone lying down that a bot can pick up (co-op players included). */
  fallen(): Fighter[];
  reviveHuman(f: Fighter): void;
}

export const journeyTag = (c: Companion): string => (c.downed ? `💀 ${c.element.name.toUpperCase()} NEEDS A HAND` : `🤖 ${c.element.name.toUpperCase()}`);

const BOT_REVIVE = 2600;
const PLAYER_REVIVE = 2200;

/**
 * The other three. They fight the way City companions do, but they walk round walls, stay with the
 * party, take an errand off the objective when nobody else is on it, and come for you when you fall.
 * Nobody gets up on their own here: if everyone is down, that is the end of the section.
 */
export class JourneyParty extends CompanionKit {
  private rescue = new Map<Fighter, { by: Companion; p: number }>();
  /** How long each bot has been getting nowhere. */
  private stuck = new Map<Companion, { x: number; y: number; ms: number }>();
  private pw: PartyWorld;

  constructor(world: PartyWorld) { super(world); this.pw = world; }

  /** Bots come fully equipped, and get a little better the further you have all come. */
  outfit(level: number): void {
    for (const c of this.list) {
      c.tier = 3;
      c.dmgMult = 1.15 + level * 0.09;
      const hp = Math.round(460 + level * 36);
      if (hp > c.maxHp) { c.increaseMaxHp(hp - c.maxHp); c.hp = Math.min(c.maxHp, c.hp + 26); }
    }
  }

  /** A new screen: everybody is on their feet, at the way in. */
  place(at: Pt, screen: number, frac: number): void {
    this.rescue.clear();
    this.shots = []; this.fx = [];
    this.list.forEach((c, i) => {
      if (c.downed) this.reviveCompanion(c, 0.5);
      c.heal(Math.round(c.maxHp * frac));
      c.roomIndex = screen;
      c.channelUntil = 0;
      const p = this.pw.nav?.nearest(at.x + (i - 1) * 46, at.y + 34) ?? at;
      (c.body as Phaser.Physics.Arcade.Body).reset(p.x, p.y);
    });
    this.standPlayer(frac);
  }

  /** Solo only: the player's own down state lives here. */
  standPlayer(frac: number): void {
    if (this.playerDowned) this.revivePlayer(0.5);
    this.world.player.heal(Math.round(this.world.player.maxHp * frac));
  }

  get allDown(): boolean { return this.list.every((c) => c.downed || !c.active); }

  protected tagOf(c: Companion): string { return journeyTag(c); }

  protected assignPosts(): void { for (const c of this.list) c.post = c.roomIndex; }

  protected think(c: Companion, husks: Husk[], time: number): void {
    const body = c.body as Phaser.Physics.Arcade.Body, w = this.pw, near = this.nearestHusk(c, husks, STYLE_RANGE[c.style] * 1.25);
    if (near) this.attack(c, near, husks, time);

    // Off the floor that is about to burn, before anything else.
    if (w.danger(c.x, c.y)) { this.flee(c); return; }

    const r = [...this.rescue.entries()].find(([, v]) => v.by === c);
    if (r) {
      const near = w.nav?.nearest(r[0].x, r[0].y) ?? r[0], f = Phaser.Math.Distance.Between(near.x, near.y, r[0].x, r[0].y) > 40 ? near : r[0];
      if (Phaser.Math.Distance.Between(c.x, c.y, f.x, f.y) > REVIVE_RADIUS * 0.6) this.walk(c, f.x, f.y, 1.15); else body.setVelocity(0, 0);
      return;
    }
    const out = w.leaving();
    if (out) { this.goNear(c, out.x + (this.list.indexOf(c) - 1) * 26, out.y, 34, 1.1); return; }

    const job = w.jobFor(this.list.indexOf(c));
    if (job) { this.goNear(c, job.x, job.y, job.near ?? 22, 1); return; }

    const a = w.anchor(), away = Phaser.Math.Distance.Between(c.x, c.y, a.x, a.y);
    const target = away < a.r + 130 ? this.huskNearest(c.x, c.y, husks.filter((h) => h.roomIndex === c.roomIndex && Phaser.Math.Distance.Between(a.x, a.y, h.x, h.y) < a.r + 150)) : null;
    if (target) {
      const d = Phaser.Math.Distance.Between(c.x, c.y, target.x, target.y), range = STYLE_RANGE[c.style];
      const seen = w.nav?.sees(c.x, c.y, target.x, target.y) ?? true;
      if (d > range * 1.05 || !seen) this.walk(c, target.x, target.y, 1);
      else if (d < range * 0.55 && c.style !== 'cleave' && c.style !== 'nova') this.steer(c, target.x, target.y, -0.8);
      else body.setVelocity(0, 0);
      return;
    }
    const q = (this.list.indexOf(c) / Math.max(1, this.list.length)) * Math.PI * 2 + 0.6;
    this.goNear(c, a.x + Math.cos(q) * Math.min(80, a.r * 0.6), a.y + Math.sin(q) * Math.min(62, a.r * 0.45), 26, 0.9);
  }

  private goNear(c: Companion, x: number, y: number, near: number, spd: number): void {
    const p = this.pw.nav?.nearest(x, y) ?? { x, y };
    if (Phaser.Math.Distance.Between(c.x, c.y, p.x, p.y) > near) this.walk(c, p.x, p.y, spd); else (c.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
  }

  /** Round the walls, and not into the fire. */
  private walk(c: Companion, x: number, y: number, spd: number): void {
    const nav = this.pw.nav;
    let dx = x - c.x, dy = y - c.y;
    if (nav && !nav.sees(c.x, c.y, x, y)) {
      const gx = Math.round(x / 20) * 20, gy = Math.round(y / 20) * 20;
      const d = nav.dir(nav.field(`b${gx},${gy}`, [{ x: gx, y: gy }], this.world.scene.time.now), c.x, c.y);
      if (d) { dx = d.x; dy = d.y; }
    }
    const l = Math.hypot(dx, dy) || 1;
    const s = this.stuck.get(c) ?? { x: c.x, y: c.y, ms: 0 };
    s.ms += 16;
    if (s.ms > 900) { if (Math.hypot(c.x - s.x, c.y - s.y) < 12) { dx += (Math.random() - 0.5) * l * 2; dy += (Math.random() - 0.5) * l * 2; } s.x = c.x; s.y = c.y; s.ms = 0; }
    this.stuck.set(c, s);
    if (this.pw.danger(c.x + (dx / l) * 34, c.y + (dy / l) * 34)) { (c.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0); return; }
    this.steer(c, c.x + dx, c.y + dy, spd);
  }

  private flee(c: Companion): void {
    for (const r of [46, 84, 130]) {
      let best: Pt | null = null, bd = Infinity;
      for (let i = 0; i < 12; i++) {
        const x = c.x + Math.cos(i * 0.5236) * r, y = c.y + Math.sin(i * 0.5236) * r;
        if (this.pw.danger(x, y) || (this.pw.nav && !this.pw.nav.reachable(x, y))) continue;
        const a = this.pw.leaving() ?? this.pw.anchor(), d = Math.hypot(a.x - x, a.y - y);
        if (d < bd) { bd = d; best = { x, y }; }
      }
      if (best) { this.steer(c, best.x, best.y, 1.25); return; }
    }
  }

  /** Nobody comes round by themselves, and a bot can lift a player as well as another bot. */
  protected tickRevives(delta: number): void {
    const p = this.world.player, w = this.pw, down = w.fallen();
    let hint = '', label = '';
    for (const f of [...this.rescue.keys()]) { const r = this.rescue.get(f)!; if (!down.includes(f) || r.by.downed) this.rescue.delete(f); }
    // Players first; then whoever has the nearest pair of free hands.
    for (const f of [...down].sort((a, b) => Number(a instanceof Companion) - Number(b instanceof Companion))) {
      if (this.rescue.has(f)) continue;
      let by: Companion | null = null, bd = Infinity;
      for (const c of this.list) {
        if (c.downed || c === f || [...this.rescue.values()].some((r) => r.by === c)) continue;
        const d = Phaser.Math.Distance.Between(c.x, c.y, f.x, f.y);
        if (d < bd) { bd = d; by = c; }
      }
      if (by) this.rescue.set(f, { by, p: 0 });
    }
    for (const [f, r] of this.rescue) {
      // Down somewhere nobody can walk to (over a wall, in a river): reach in from the nearest floor, and pull them out.
      const at = w.nav?.nearest(f.x, f.y) ?? f, far = Phaser.Math.Distance.Between(at.x, at.y, f.x, f.y) > 40;
      if (Phaser.Math.Distance.Between(r.by.x, r.by.y, far ? at.x : f.x, far ? at.y : f.y) <= REVIVE_RADIUS) r.p += delta; else r.p = Math.max(0, r.p - delta * 0.3);
      if (f === p) label = r.p > 0 ? `DOWN\n${r.by.element.name.toUpperCase()} HAS YOU   ${Math.min(99, Math.round((r.p / BOT_REVIVE) * 100))}%` : `DOWN\n${r.by.element.name.toUpperCase()} IS COMING`;
      if (r.p >= BOT_REVIVE) { this.rescue.delete(f); if (far && (f === p || f instanceof Companion)) (f.body as Phaser.Physics.Arcade.Body).reset(at.x, at.y); if (f instanceof Companion) this.reviveCompanion(f, 0.5); else w.reviveHuman(f); }
    }
    const up = !p.downed && !this.playerDowned;
    if (up) {
      const f = this.list.find((c) => c.downed && Phaser.Math.Distance.Between(p.x, p.y, c.x, c.y) <= REVIVE_RADIUS);
      for (const c of this.list) if (c !== f) c.reviveProgress = 0;
      if (f) {
        f.reviveProgress += delta;
        hint = `PICKING UP ${f.element.name.toUpperCase()}   ${Math.min(99, Math.round((f.reviveProgress / PLAYER_REVIVE) * 100))}%`;
        if (f.reviveProgress >= PLAYER_REVIVE) this.reviveCompanion(f, 0.5);
      }
    }
    this.reviveHint?.setText(hint).setY(500);
    this.downedLabel?.setVisible(this.playerDowned).setText(label || 'DOWN\nNOBODY IS LEFT STANDING');
  }

  /** Solo: a bot (or a new screen) has you back up. */
  standUp(): void { this.revivePlayer(0.5); }
}
