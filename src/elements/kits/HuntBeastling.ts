import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { graftBoost, graftDamageMult, graftStacks, GRAFT_MAX_STACKS } from '../../combat/SummonGraft';
import { drawBeastling } from './HuntBeastlingVisuals';
import { BEAST_TONES, HuntFx, HuntTones, MOON_TONES } from './HuntVisuals';

/**
 * Hunt Mastery — the Beastling. It is not summoned: a mastered hunter has it at heel all match.
 *
 * - Hunter and hybrid: SHIFT sends it forward. It mauls the first enemy it meets, or brings a lobbed
 *   grenade back red (the kit's `redGrenades`).
 * - Beast: it rides. Entering the form gives a shield, and Slash gets its claws as well. Holding SHIFT
 *   throws it forward to latch on and scratch; letting go leaps the hunter to it.
 * - Blood Scent (or Blood Moon) turns it red and shaggy, and stronger, for the rest of the match.
 */

type Owner = 'player' | 'npc';

export const PUP_COOLDOWN_MS = 8000;
const SEND_SPEED = 760;
const SEND_DIST = 420;
const CATCH_R = 34;
const RETURN_SPEED = 580;
const HEEL_DIST = 46;
const HEEL_SPEED = 210;

const MAUL_DMG = 6;
const MAUL_STRIKES = 4;
const MAUL_GAP_MS = 240;
const LATCH_DMG = 4;
const LATCH_GAP_MS = 260;
const LATCH_MAX_MS = 1800;
/** Everything it does to a body with one of the hunter's bolts in it. */
const IMPALED_MULT = 1.75;
/** After Blood Scent, for good. */
const BLOOD_MULT = 1.5;
const TEAR_R = 42;

const RIDER_DMG = 4;
const MOUNT_SHIELD = 25;
const MOUNT_MS = 260;
const LEAP_SPEED = 1000;

const FETCH_SEEK_R = 130;
const FETCH_PICKUP_R = 24;
const FETCH_DELIVER_R = 42;

/** Killed by Ruin or taken by Splice's Graft: how long until there is another. A stolen one serves as long. */
const AWAY_MS = 15000;

/** The part of the kit's grenade record that fetching touches. */
export interface FetchGrenade {
  owner: Owner;
  x: number; y: number;
  explodeAt: number;
  stopped: boolean;
  carried: boolean;
  red: boolean;
}

/** What the pack needs from HuntKit. */
export interface PackHost {
  readonly scene: Phaser.Scene;
  readonly now: number;
  hasPup(owner: Owner): boolean;
  isBeast(owner: Owner): boolean;
  fighter(owner: Owner): Fighter;
  /** Which way the hunter is looking. */
  facing(owner: Owner): number;
  /** Who it may go for. */
  prey(owner: Owner): Fighter[];
  isImpaled(f: Fighter): boolean;
  /** One scratch landing. The kit decides whether this machine may deal it. */
  scratch(target: Fighter, dmg: number, owner: Owner, blooded: boolean): void;
  grenades(): FetchGrenade[];
  /** The pup is back with it: out of the world, into the hunter's hand. */
  takeGrenade(g: FetchGrenade, owner: Owner): void;
  /** Throw the hunter's body to a point over `ms`. */
  leap(owner: Owner, x: number, y: number, ms: number): void;
  fx(owner: Owner): HuntFx;
  tones(owner: Owner): HuntTones;
}

/** `wait` is off its prey and holding still while the hunter is in the air to it. */
type Mode = 'heel' | 'sent' | 'maul' | 'return' | 'wait' | 'mount' | 'ride';

interface Beastling {
  owner: Owner;
  gfx: Phaser.GameObjects.Graphics;
  x: number; y: number;
  mode: Mode;
  modeAt: number;
  /** This outing is the beast form's: it holds on until the hunter comes. */
  latch: boolean;
  angle: number;
  distLeft: number;
  prey: Fighter | null;
  strikes: number;
  nextStrikeAt: number;
  carrying: FetchGrenade | null;
  fuseLeft: number;
  fromX: number; fromY: number;
  /** Taken by Graft: it fights on its own until this. 0 for a hunter's own. */
  strayUntil: number;
  // Looks
  blood: number;
  heading: number;
  gait: number;
  tailPhase: number;
  nextBlinkAt: number;
  swipeAt: number;
  swipeSide: 1 | -1;
  /** -1 left shoulder, 1 right; eased as the aim crosses over. */
  seatSide: number;
}

interface PackSide {
  readyAt: number;
  awayUntil: number;
  blooded: boolean;
  /** Beast form's hold: from the throw until the leap. */
  channeling: boolean;
  released: boolean;
}

const makePackSide = (): PackSide => ({ readyAt: 0, awayUntil: 0, blooded: false, channeling: false, released: false });

const SWIPE_MS = 190;

export class HuntPack {
  private pups: Beastling[] = [];
  private side: Record<Owner, PackSide> = { player: makePackSide(), npc: makePackSide() };

  constructor(private host: PackHost) {}

  reset(): void {
    for (const p of this.pups) p.gfx.destroy();
    this.pups = [];
    this.side = { player: makePackSide(), npc: makePackSide() };
  }

  // ── What the kit asks ──────────────────────────────────────────────────────

  private own(owner: Owner): Beastling | undefined {
    return this.pups.find((p) => p.owner === owner && p.strayUntil === 0);
  }

  isChanneling(owner: Owner): boolean { return this.side[owner].channeling; }
  isReleased(owner: Owner): boolean { return this.side[owner].released; }

  /** At the hunter's side (or on their back) and rested: SHIFT would do something. */
  canSend(owner: Owner): boolean {
    const p = this.own(owner);
    if (!p || this.host.now < this.side[owner].readyAt) return false;
    return this.host.isBeast(owner) ? p.mode === 'ride' : p.mode === 'heel' || (p.mode === 'return' && !p.carrying);
  }

  cooldownRatio(time: number): number {
    return Phaser.Math.Clamp(1 - (this.side.player.readyAt - time) / PUP_COOLDOWN_MS, 0, 1);
  }

  // ── Orders ─────────────────────────────────────────────────────────────────

  /** SHIFT. `force` skips the cooldown: a replayed cast already paid it on the caster's machine. */
  send(owner: Owner, tx: number, ty: number, force = false): boolean {
    const p = this.own(owner);
    if (!p || (!force && !this.canSend(owner))) return false;
    const s = this.side[owner];
    const latch = this.host.isBeast(owner);
    s.readyAt = this.host.now + PUP_COOLDOWN_MS;
    if (latch) {
      const f = this.host.fighter(owner);
      p.x = f.x; p.y = f.y;
      s.channeling = true;
      s.released = false;
    }
    this.launch(p, Math.atan2(ty - p.y, tx - p.x), latch);
    return true;
  }

  /** SHIFT let go: leap to it as soon as it has hold of something. */
  release(owner: Owner): void { this.side[owner].released = true; }

  private launch(p: Beastling, angle: number, latch: boolean): void {
    this.setMode(p, 'sent');
    p.latch = latch;
    p.angle = p.heading = angle;
    p.distLeft = SEND_DIST;
    p.prey = null;
    const tones = this.tones(p);
    this.host.fx(p.owner).smoke(p.x, p.y + 6, 3, 16, 4);
    this.host.fx(p.owner).ring(p.x, p.y, 6, 34, tones.wound, 260, 3, 4);
  }

  /** The beast is out: it jumps on, whatever it was doing. */
  enterBeast(owner: Owner): void {
    const p = this.own(owner);
    if (!p) return;
    if (p.carrying) this.deliver(p);
    this.mount(p);
    const f = this.host.fighter(owner);
    if (!f.netGhost) f.shieldHp += MOUNT_SHIELD;
    this.host.fx(owner).ring(f.x, f.y, 18, 52, this.tones(p).lit, 420, 4, 7);
  }

  leaveBeast(owner: Owner): void {
    this.endChannel(owner);
    const p = this.own(owner);
    if (!p) return;
    p.latch = false;
    p.prey = null;
    this.setMode(p, p.mode === 'ride' || p.mode === 'mount' ? 'heel' : 'return');
  }

  /** Its claws on top of a Slash: what they add, 0 when it is not riding. */
  slash(owner: Owner, angle: number): number {
    const p = this.own(owner);
    if (!p || p.mode !== 'ride') return 0;
    this.swipe(p, angle);
    this.host.fx(owner).rake(p.x + Math.cos(angle) * 40, p.y + Math.sin(angle) * 40, angle, 34, 2, 8, this.tones(p), 10);
    return Math.round(RIDER_DMG * this.power(p));
  }

  /** It has tasted blood: red, shaggy and stronger for the rest of the match. */
  bloodUp(owner: Owner): void {
    const s = this.side[owner];
    if (s.blooded || !this.host.hasPup(owner)) return;
    s.blooded = true;
    const p = this.own(owner);
    if (p) this.host.fx(owner).howl(p.x, p.y, 58, 560, 8, MOON_TONES);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  update(time: number, dt: number): void {
    for (const owner of ['player', 'npc'] as const) {
      const f = this.host.fighter(owner);
      const p = this.own(owner);
      const want = this.host.hasPup(owner) && f.active && f.hp > 0;
      if (want && !p && time >= this.side[owner].awayUntil) this.spawn(owner, time);
      else if (!want && p) this.remove(p);
    }
    for (const p of [...this.pups]) {
      if (p.strayUntil && (time >= p.strayUntil || !this.host.fighter(p.owner).active)) { this.remove(p); continue; }
      this.tick(p, time, dt);
      this.look(p, time, dt);
    }
  }

  private spawn(owner: Owner, time: number): void {
    const f = this.host.fighter(owner);
    const p: Beastling = {
      owner, gfx: this.host.scene.add.graphics().setDepth(6),
      x: f.x - 30, y: f.y + 14, mode: this.host.isBeast(owner) ? 'ride' : 'heel', modeAt: time,
      latch: false, angle: 0, distLeft: 0, prey: null, strikes: 0, nextStrikeAt: 0,
      carrying: null, fuseLeft: 0, fromX: 0, fromY: 0, strayUntil: 0,
      blood: this.side[owner].blooded ? 1 : 0, heading: 0, gait: 0, tailPhase: 0,
      nextBlinkAt: time + 1800, swipeAt: -1000, swipeSide: 1, seatSide: -1,
    };
    this.pups.push(p);
    this.host.fx(owner).smoke(p.x, p.y, 3, 16, 4);
  }

  private remove(p: Beastling): void {
    this.drop(p);
    if (p.strayUntil === 0) this.endChannel(p.owner);
    this.host.fx(p.owner).smoke(p.x, p.y, 3, 18, 5);
    p.gfx.destroy();
    this.pups = this.pups.filter((q) => q !== p);
  }

  private tick(p: Beastling, time: number, dt: number): void {
    const f = this.host.fighter(p.owner);
    switch (p.mode) {
      case 'heel': {
        // Behind the aim, clear of the weapon. The dead zone keeps it from circling with every twitch of the mouse.
        const a = this.host.facing(p.owner) + Math.PI;
        const gap = Phaser.Math.Distance.Between(p.x, p.y, f.x, f.y);
        // It hurries the further behind it falls, so a dashing hunter never loses it.
        this.walk(p, f.x + Math.cos(a) * HEEL_DIST, f.y + 10 + Math.sin(a) * HEEL_DIST, Math.min(700, HEEL_SPEED + Math.max(0, gap - HEEL_DIST) * 3), 22, dt);
        if (gap < HEEL_DIST + 26) p.heading = this.host.facing(p.owner);
        if (p.strayUntil && time - p.modeAt > 2500) {
          const t = this.nearest(p, SEND_DIST);
          if (t) this.launch(p, Math.atan2(t.y - p.y, t.x - p.x), false);
        }
        break;
      }
      case 'sent': this.tickSent(p, dt); break;
      case 'maul': this.tickMaul(p, time); break;
      case 'return': {
        this.pickUp(p, time);
        this.walk(p, f.x, f.y, RETURN_SPEED, 0, dt);
        if (Phaser.Math.Distance.Between(p.x, p.y, f.x, f.y) > FETCH_DELIVER_R) break;
        if (p.carrying) this.deliver(p);
        if (p.strayUntil === 0 && this.host.isBeast(p.owner)) this.mount(p);
        else this.setMode(p, 'heel');
        break;
      }
      case 'wait':
        if (Phaser.Math.Distance.Between(p.x, p.y, f.x, f.y) < 46 || time - p.modeAt > 600) this.mount(p);
        break;
      case 'mount': {
        const k = Math.min(1, (time - p.modeAt) / MOUNT_MS);
        const seat = this.seat(p);
        p.x = Phaser.Math.Linear(p.fromX, seat.x, k);
        p.y = Phaser.Math.Linear(p.fromY, seat.y, k);
        if (k >= 1) this.setMode(p, 'ride');
        break;
      }
      case 'ride': {
        const seat = this.seat(p);
        p.x = seat.x; p.y = seat.y;
        p.heading = this.host.facing(p.owner);
        break;
      }
    }
  }

  private tickSent(p: Beastling, dt: number): void {
    // A frag within reach comes before a throat.
    const loose = p.latch || p.carrying ? null : this.looseGrenade(p, FETCH_SEEK_R);
    if (loose) p.angle = Math.atan2(loose.y - p.y, loose.x - p.x);
    const b = this.host.scene.physics.world.bounds;
    // Small steps, so a long frame cannot carry it through anybody.
    for (let left = Math.min(SEND_SPEED * dt, p.distLeft); left > 0; left -= 14) {
      const step = Math.min(left, 14);
      const nx = p.x + Math.cos(p.angle) * step, ny = p.y + Math.sin(p.angle) * step;
      p.x = Phaser.Math.Clamp(nx, b.x + 14, b.right - 14);
      p.y = Phaser.Math.Clamp(ny, b.y + 14, b.bottom - 14);
      p.distLeft -= step;
      p.gait += step / 9;
      if (nx !== p.x || ny !== p.y) p.distLeft = 0;
      if (loose) {
        if (this.pickUp(p, this.host.now)) { this.setMode(p, 'return'); return; }
        continue;
      }
      const t = this.nearest(p, CATCH_R);
      if (t) {
        this.setMode(p, 'maul');
        p.prey = t;
        p.strikes = 0;
        p.nextStrikeAt = this.host.now;
        return;
      }
      if (p.distLeft <= 0) break;
    }
    p.heading = p.angle;
    if (Math.random() < dt * 26) this.host.fx(p.owner).smoke(p.x - Math.cos(p.angle) * 10, p.y + 8, 1, 9, 4);
    if (p.distLeft > 0) return;
    if (p.latch) this.leapTo(p);
    else this.setMode(p, 'return');
  }

  /** On somebody: it hangs off them and tears until its strikes, or the hunter's hold, run out. */
  private tickMaul(p: Beastling, time: number): void {
    const t = p.prey;
    const alive = !!t && t.active && t.hp > 0;
    if (t && alive) {
      const a = p.angle + Math.PI + Math.sin(time / 130) * 0.5;
      p.x = t.x + Math.cos(a) * 19;
      p.y = t.y + Math.sin(a) * 15 - 4;
      p.heading = Math.atan2(t.y - p.y, t.x - p.x);
      if (time >= p.nextStrikeAt) this.tear(p, t, time);
    }
    if (p.latch) {
      const done = !alive || time - p.modeAt >= LATCH_MAX_MS || (this.side[p.owner].released && p.strikes > 0);
      if (done) this.leapTo(p);
    } else if (!alive || p.strikes >= MAUL_STRIKES) this.setMode(p, 'return');
  }

  private tear(p: Beastling, prey: Fighter, time: number): void {
    p.strikes++;
    p.nextStrikeAt = time + (p.latch ? LATCH_GAP_MS : MAUL_GAP_MS);
    this.swipe(p, p.heading);
    const fx = this.host.fx(p.owner), blooded = p.blood > 0.5;
    const base = (p.latch ? LATCH_DMG : MAUL_DMG) * this.power(p);
    const caught = this.host.prey(p.owner).filter((t) => t === prey || Phaser.Math.Distance.Between(p.x, p.y, t.x, t.y) <= TEAR_R);
    for (const t of caught) {
      const impaled = this.host.isImpaled(t);
      this.host.scratch(t, Math.round(base * (impaled ? IMPALED_MULT : 1)), p.owner, blooded);
      const a = p.heading + p.swipeSide * 0.6;
      fx.rake(t.x, t.y, a, blooded ? 44 : 34, 3, 9, this.tones(p), 9);
      fx.splatter(t.x, t.y, (impaled ? 6 : 3) + (blooded ? 3 : 0), { speed: 140, angle: a, spread: 1.3, size: 2.4, life: 420, depth: 8, tones: BEAST_TONES });
    }
  }

  // ── The reunion ────────────────────────────────────────────────────────────

  private leapTo(p: Beastling): void {
    this.endChannel(p.owner);
    p.latch = false;
    p.prey = null;
    this.setMode(p, 'wait');
    const f = this.host.fighter(p.owner);
    const d = Phaser.Math.Distance.Between(f.x, f.y, p.x, p.y);
    // A replica's body is moved by its owner's machine.
    if (d > 40 && !f.netGhost) this.host.leap(p.owner, p.x, p.y, Phaser.Math.Clamp((d / LEAP_SPEED) * 1000, 110, 480));
  }

  private endChannel(owner: Owner): void {
    this.side[owner].channeling = false;
    this.side[owner].released = false;
  }

  private mount(p: Beastling): void {
    p.latch = false;
    p.prey = null;
    p.fromX = p.x; p.fromY = p.y;
    this.setMode(p, 'mount');
  }

  /** Where it sits: on the shoulder away from the aim, under the health bar. */
  private seat(p: Beastling): { x: number; y: number } {
    const f = this.host.fighter(p.owner);
    const want = Math.cos(this.host.facing(p.owner)) < 0 ? 1 : -1;
    p.seatSide += (want - p.seatSide) * 0.25;
    return { x: f.x + p.seatSide * 24 * f.scaleX, y: f.y - 11 * f.scaleY };
  }

  // ── Grenades ───────────────────────────────────────────────────────────────

  private looseGrenade(p: Beastling, reach: number): FetchGrenade | null {
    let best: FetchGrenade | null = null, bestD = reach;
    for (const g of this.host.grenades()) {
      if (g.owner !== p.owner || g.carried) continue;
      const d = Phaser.Math.Distance.Between(p.x, p.y, g.x, g.y);
      if (d <= bestD) { best = g; bestD = d; }
    }
    return best;
  }

  private pickUp(p: Beastling, time: number): boolean {
    if (p.carrying || p.strayUntil) return false;
    const g = this.looseGrenade(p, FETCH_PICKUP_R);
    if (!g) return false;
    p.carrying = g;
    p.fuseLeft = Math.max(200, g.explodeAt - time);
    g.stopped = true;
    g.carried = true;
    // Its fuse is out while it is in the pup's mouth.
    g.explodeAt = Infinity;
    return true;
  }

  private deliver(p: Beastling): void {
    const g = p.carrying;
    if (!g) return;
    p.carrying = null;
    this.host.takeGrenade(g, p.owner);
    this.host.fx(p.owner).ring(p.x, p.y, 8, 44, 0xff3322, 340, 4, 7);
  }

  /** Gone with a frag in its mouth: it falls where it stood and burns the fuse it had. */
  private drop(p: Beastling): void {
    const g = p.carrying;
    if (!g) return;
    p.carrying = null;
    g.x = p.x; g.y = p.y;
    g.carried = false;
    g.explodeAt = this.host.now + p.fuseLeft;
  }

  // ── Small things ───────────────────────────────────────────────────────────

  private setMode(p: Beastling, mode: Mode): void { p.mode = mode; p.modeAt = this.host.now; }
  private power(p: Beastling): number { return (p.blood > 0.5 || this.side[p.owner].blooded ? BLOOD_MULT : 1) * graftDamageMult(p); }
  private tones(p: Beastling): HuntTones { return p.blood > 0.5 ? MOON_TONES : this.host.tones(p.owner); }

  private swipe(p: Beastling, angle: number): void {
    p.swipeAt = this.host.now;
    p.swipeSide = p.swipeSide === 1 ? -1 : 1;
    p.heading = angle;
  }

  private nearest(p: Beastling, reach: number): Fighter | null {
    let best: Fighter | null = null, bestD = reach;
    for (const t of this.host.prey(p.owner)) {
      const d = Phaser.Math.Distance.Between(p.x, p.y, t.x, t.y);
      if (d <= bestD) { best = t; bestD = d; }
    }
    return best;
  }

  private walk(p: Beastling, x: number, y: number, speed: number, arrive: number, dt: number): void {
    const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
    if (d <= arrive || d < 0.5) return;
    const step = Math.min(speed * dt, d - arrive);
    p.x += (dx / d) * step;
    p.y += (dy / d) * step;
    p.gait += step / 8;
    if (step > 0.4) p.heading = Math.atan2(dy, dx);
  }

  private look(p: Beastling, time: number, dt: number): void {
    const want = p.strayUntil === 0 && this.side[p.owner].blooded ? 1 : p.strayUntil ? p.blood : 0;
    p.blood += (want - p.blood) * Math.min(1, dt * 3);
    p.tailPhase += dt * (p.carrying ? 15 : p.mode === 'heel' || p.mode === 'ride' ? 8 : 4);
    if (time > p.nextBlinkAt + 110) p.nextBlinkAt = time + 1600 + Math.random() * 2200;
    if (p.carrying) { p.carrying.x = p.x; p.carrying.y = p.y; }
    const swipe = (time - p.swipeAt) / SWIPE_MS;
    const f = this.host.fighter(p.owner);
    const riding = p.mode === 'ride';
    const hop = p.mode === 'mount' ? Math.sin(Math.min(1, (time - p.modeAt) / MOUNT_MS) * Math.PI) * 26 : 0;
    const away = p.mode === 'sent' || p.mode === 'maul';
    // Next to an unseen hunter it would give them away.
    const alpha = f.forceInvisible && !away ? (p.owner === 'player' ? 0.35 : 0) : 1;
    p.gfx.clear().setDepth(riding || p.mode === 'mount' ? 8.4 : p.mode === 'maul' ? 7.5 : 6);
    if (alpha <= 0) return;
    drawBeastling(p.gfx, p.x, p.y, time, p.blood, {
      heading: p.heading, gait: p.gait, tailPhase: p.tailPhase, z: hop, riding,
      angry: away, blink: time >= p.nextBlinkAt, swipe: swipe >= 0 && swipe < 1 ? swipe : 0, swipeSide: p.swipeSide,
      carrying: p.carrying ? 'red' : null,
    }, alpha);
  }

  // ── Other kits ─────────────────────────────────────────────────────────────

  /** Ruin's Spikes (see `combat/SummonPurge.ts`). One on its hunter's back is part of them. */
  purge(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    for (const p of [...this.pups]) {
      if (p.owner === exceptOwner || p.mode === 'ride' || p.mode === 'mount') continue;
      if (Phaser.Math.Distance.Between(x, y, p.x, p.y) > radius) continue;
      report?.(p.x, p.y);
      if (p.strayUntil === 0) this.side[p.owner].awayUntil = this.host.now + AWAY_MS;
      this.remove(p);
      n++;
    }
    return n;
  }

  /**
   * Splice's Graft (see `combat/SummonGraft.ts`): an enemy's pup goes to heel for the caster and fights
   * on its own for a while; the caster's own scratches harder.
   */
  graft(
    x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun = false,
  ): number {
    let n = 0;
    for (const p of this.pups) {
      if (Phaser.Math.Distance.Between(x, y, p.x, p.y) > radius) continue;
      if (p.owner !== caster) {
        if (p.mode === 'ride' || p.mode === 'mount') continue;
        report?.(p.x, p.y, true);
        n++;
        if (dryRun) continue;
        this.drop(p);
        if (p.strayUntil === 0) {
          this.side[p.owner].awayUntil = this.host.now + AWAY_MS;
          this.endChannel(p.owner);
        }
        p.owner = caster;
        p.strayUntil = this.host.now + AWAY_MS;
        p.latch = false;
        p.prey = null;
        this.setMode(p, 'heel');
      } else if (dryRun) {
        if (graftStacks(p) < GRAFT_MAX_STACKS) { report?.(p.x, p.y, false); n++; }
      } else if (graftBoost(p)) {
        report?.(p.x, p.y, false);
        n++;
      }
    }
    return n;
  }
}
