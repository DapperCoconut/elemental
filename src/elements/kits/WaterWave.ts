import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { WaterColorFn, WaterFx, WATER, waterRibbon } from './WaterVisuals';
import type { WaterArenaApi } from './WaterKit';

type Owner = 'player' | 'npc';

// ── Tide Run (R) ─────────────────────────────────────────────────────────────

/** How long the wave runs. The caster keeps full control for all of it. */
export const TIDE_RUN_MS = 1500;
/** The crest, side to side — the long dimension of the top-down rectangle. */
const TIDE_LEN = 280;
/** Front to back along the direction of travel. */
const TIDE_DEPTH = 56;
const TIDE_SPEED = 320;
/** The wave rises with its back edge just behind the caster, so they start standing on it. */
const TIDE_SPAWN_AHEAD = TIDE_DEPTH / 2 - 12;
/** How long the crest takes to swell from a ripple to its full length. */
const TIDE_RISE_MS = 260;
/** A fighter counts as on the wave this far outside its painted edge (their body radius). */
const TIDE_BODY_PAD = 16;
/** Damage to everyone the wave is carrying: one tick every 0.25s. */
const TIDE_TICK_MS = 250;
const TIDE_TICK_DAMAGE = 6;
/** Riptide focus (data/Focuses.ts): a faster, heavier wave that leaves standing water in its wake. */
const RIPTIDE_SPEED = 1.3;
const RIPTIDE_DAMAGE = 1.6;
const RIPTIDE_WAKE_SPACING = 70;
const RIPTIDE_WAKE_RADIUS = 34;
const RIPTIDE_WAKE_MS = 3000;
/** Where a caught fighter rides — a little ahead of the wave's centre line, on the face. */
const TIDE_HOLD_ALONG = TIDE_DEPTH * 0.18;

// ── Tide Split (R+) ─────────────────────────────────────────────────────────

/** Two mini waves, each this far off the parent's heading — together they make the V. */
const MINI_SPREAD = 0.62;
const MINI_LEN = 120;
const MINI_DEPTH = 36;
const MINI_SPEED = 460;
const MINI_MS = 800;
/** Splashes along the old crest when it detonates. */
const BURST_COUNT = 7;
/** Hit radius of each burst — under the 46px spacing between them, so one body takes one burst. */
const BURST_RADIUS = 30;
/** How big each burst is drawn; the splash art spills past its hit radius. */
const BURST_ART_RADIUS = 52;
const BURST_DAMAGE = 14;

/** Enemies carried on one wave at once to earn The Great Drought (→ the Coral skin). */
const DROUGHT_TARGETS = 5;

interface Wave {
  owner: Owner;
  /** Centre of the rectangle. */
  x: number;
  y: number;
  ang: number;
  len: number;
  depth: number;
  speed: number;
  bornAt: number;
  endsAt: number;
  mini: boolean;
  /** Everyone it is carrying, and where along the crest they sit (signed, from the centre). */
  held: Map<Fighter, number>;
  tickAccum: number;
  rode: boolean;
  sprayAccum: number;
  /** Riptide: how far it has run since it last left a pair of pools. */
  wakeRun: number;
  seed: number;
}

/**
 * Tide Run and its Tide Split upgrade. Owned by WaterKit, which forwards the cast and the
 * recast; this class never talks to ArenaScene directly.
 *
 * Online, each sim moves only the bodies it owns: the caster's sim deals the damage to the
 * replica (attacker-authoritative), and the victim's sim — replaying the same wave as the npc's —
 * is the one that drags its own player along.
 */
export class WaterWave {
  private waves: Wave[] = [];
  private gfx: Phaser.GameObjects.Graphics | null = null;
  private worldT = 0;

  constructor(
    private readonly arena: WaterArenaApi,
    private readonly colFor: (owner: Owner) => WaterColorFn,
    private readonly fxFor: (owner: Owner) => WaterFx,
    private readonly spawnPool: (owner: Owner, x: number, y: number, radius: number, ms: number) => void,
  ) {}

  reset(): void {
    this.waves = [];
    if (this.gfx) { this.gfx.destroy(); this.gfx = null; }
    this.worldT = 0;
  }

  // ── Casts ─────────────────────────────────────────────────────────────────

  /** Raise a wave in front of that side's fighter, rolling toward (tx, ty). */
  start(owner: Owner, tx: number, ty: number): void {
    const f = this.fighterOf(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const prev = this.mainWave(owner);
    if (prev) this.endWave(prev);

    const now = this.arena.scene.time.now;
    this.waves.push({
      owner,
      x: f.x + Math.cos(ang) * TIDE_SPAWN_AHEAD,
      y: f.y + Math.sin(ang) * TIDE_SPAWN_AHEAD,
      ang, len: TIDE_LEN, depth: TIDE_DEPTH, speed: TIDE_SPEED * (this.riptide(owner) ? RIPTIDE_SPEED : 1),
      bornAt: now, endsAt: now + TIDE_RUN_MS, mini: false,
      held: new Map(), tickAccum: 0, rode: false, sprayAccum: 0, wakeRun: 0, seed: Math.random() * 10,
    });

    // The sea heaving up out of the ground in front of the caster.
    const fx = this.fxFor(owner);
    const cx = f.x + Math.cos(ang) * TIDE_SPAWN_AHEAD, cy = f.y + Math.sin(ang) * TIDE_SPAWN_AHEAD;
    for (const s of [-0.4, 0, 0.4]) {
      fx.spray(cx - Math.sin(ang) * TIDE_LEN * s, cy + Math.cos(ang) * TIDE_LEN * s, 5, {
        angle: ang, spread: 1.1, speed: 170, size: 3, life: 460, fall: 50, depth: 6,
      });
    }
    fx.mist(cx, cy, 3, TIDE_LEN * 0.35, 3);
    this.arena.scene.cameras.main.shake(120, 0.003);
  }

  /** True while that side has a full-size wave out — the R+ recast window. */
  hasMainWave(owner: Owner): boolean {
    return this.mainWave(owner) !== null;
  }

  /**
   * Tide Split: the wave bursts. Splashes go off all along where its crest stood, everyone it was
   * carrying drops, and two mini waves fly out of it in a V. False if there was no wave to split.
   */
  split(owner: Owner): boolean {
    const w = this.mainWave(owner);
    if (!w) return false;
    const fx = this.fxFor(owner);
    const cos = Math.cos(w.ang), sin = Math.sin(w.ang);

    const caster = this.fighterOf(owner);
    const burstR = splashOf(caster, BURST_RADIUS), burstArtR = splashOf(caster, BURST_ART_RADIUS);
    for (let i = 0; i < BURST_COUNT; i++) {
      const lat = (i / (BURST_COUNT - 1) - 0.5) * w.len;
      const bx = w.x - sin * lat, by = w.y + cos * lat;
      // The arena chokepoint — it reaches husks, decoys and bubbles too, and owns allied immunity.
      this.arena.dealAoeDamageFromOwner(bx, by, burstR, BURST_DAMAGE, owner);
      this.arena.scene.time.delayedCall(i * 22, () => {
        fx.splash(bx, by, burstArtR, { drops: 9, mist: 1, duration: 380, depth: 7 });
      });
    }
    this.arena.scene.cameras.main.shake(200, 0.006);

    w.held.clear();
    this.waves.splice(this.waves.indexOf(w), 1);

    const now = this.arena.scene.time.now;
    for (const side of [-1, 1]) {
      const ang = w.ang + side * MINI_SPREAD;
      this.waves.push({
        owner, x: w.x, y: w.y, ang,
        len: MINI_LEN, depth: MINI_DEPTH, speed: MINI_SPEED,
        bornAt: now, endsAt: now + MINI_MS, mini: true,
        held: new Map(), tickAccum: 0, rode: true, sprayAccum: 0, wakeRun: 0, seed: Math.random() * 10,
      });
    }
    return true;
  }

  // ── Reads ─────────────────────────────────────────────────────────────────

  /** Bot read: the npc's wave is carrying the player right now. */
  npcHoldsPlayer(): boolean {
    return this.waves.some((w) => w.owner === 'npc' && w.held.has(this.arena.player));
  }

  /**
   * Bot read for Tide Split: detonating now is worth it — the main wave has carried the player
   * long enough to have banked some ticks, or it is about to run out with them still aboard.
   */
  npcSplitReady(): boolean {
    const w = this.mainWave('npc');
    if (!w || !w.held.has(this.arena.player)) return false;
    const now = this.arena.scene.time.now;
    return now - w.bornAt > 650 || w.endsAt - now < 250;
  }

  // ── Per frame ─────────────────────────────────────────────────────────────

  update(time: number, delta: number): void {
    const dt = delta / 1000;
    this.worldT += dt;
    if (this.waves.length === 0) {
      if (this.gfx) this.gfx.clear();
      return;
    }
    if (!this.gfx) this.gfx = this.arena.scene.add.graphics().setDepth(4);
    const g = this.gfx;
    g.clear();

    const bounds = this.bounds();
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      if (time >= w.endsAt || !Phaser.Geom.Rectangle.Contains(
        Phaser.Geom.Rectangle.Inflate(Phaser.Geom.Rectangle.Clone(bounds), 60, 60), w.x, w.y)) {
        this.endWave(w);
        continue;
      }
      const vx = Math.cos(w.ang) * w.speed, vy = Math.sin(w.ang) * w.speed;
      w.x += vx * dt;
      w.y += vy * dt;

      this.carryRider(w, vx * dt, vy * dt, bounds);
      this.catchFighters(w);
      this.carryHeld(w, time, bounds);
      this.tickHeld(w, delta);
      if (!w.mini && this.riptide(w.owner)) {
        w.wakeRun += w.speed * dt;
        if (w.wakeRun >= RIPTIDE_WAKE_SPACING) {
          w.wakeRun -= RIPTIDE_WAKE_SPACING;
          const r = splashOf(this.fighterOf(w.owner), RIPTIDE_WAKE_RADIUS);
          for (const lat of [-0.28, 0, 0.28]) {
            const p = this.toWorld(w, -w.depth / 2, lat * w.len);
            if (Phaser.Geom.Rectangle.Contains(bounds, p.x, p.y)) this.spawnPool(w.owner, p.x, p.y, r, RIPTIDE_WAKE_MS);
          }
        }
      }

      w.sprayAccum += delta;
      if (w.sprayAccum >= (w.mini ? 90 : 60)) {
        w.sprayAccum = 0;
        const lat = (Math.random() - 0.5) * w.len;
        const front = this.toWorld(w, w.depth / 2, lat);
        this.fxFor(w.owner).spray(front.x, front.y, 2, {
          angle: w.ang, spread: 0.9, speed: 150, size: 2.8, life: 360, fall: -10, depth: 6,
        });
      }
      this.paint(g, w, time);
    }
  }

  // ── Internals ─────────────────────────────────────────────────────────────

  private fighterOf(owner: Owner): Fighter {
    return owner === 'player' ? this.arena.player : this.arena.npc;
  }

  private riptide(owner: Owner): boolean {
    return this.arena.hasFocus(owner, 'water-riptide');
  }

  private mainWave(owner: Owner): Wave | null {
    return this.waves.find((w) => w.owner === owner && !w.mini) ?? null;
  }

  private bounds(): Phaser.Geom.Rectangle {
    const world = (this.arena.scene as unknown as { physics: { world: Phaser.Physics.Arcade.World } }).physics.world;
    return world.bounds;
  }

  private toWorld(w: Wave, along: number, lat: number): { x: number; y: number } {
    const cos = Math.cos(w.ang), sin = Math.sin(w.ang);
    return { x: w.x + cos * along - sin * lat, y: w.y + sin * along + cos * lat };
  }

  /** Signed position of a point in the wave's frame: along its heading, and across its crest. */
  private local(w: Wave, x: number, y: number): { along: number; lat: number } {
    const dx = x - w.x, dy = y - w.y;
    const cos = Math.cos(w.ang), sin = Math.sin(w.ang);
    return { along: dx * cos + dy * sin, lat: -dx * sin + dy * cos };
  }

  private onWave(w: Wave, f: Fighter): boolean {
    const { along, lat } = this.local(w, f.x, f.y);
    return Math.abs(along) <= w.depth / 2 + TIDE_BODY_PAD && Math.abs(lat) <= w.len / 2 + TIDE_BODY_PAD * 0.5;
  }

  /**
   * Whoever cast it can stand on it and be carried. Only the bodies this sim owns are moved —
   * an online opponent's replica is placed by the network, not by us.
   */
  private carryRider(w: Wave, dx: number, dy: number, b: Phaser.Geom.Rectangle): void {
    if (w.mini) return;
    const f = this.fighterOf(w.owner);
    if (!f.active || f.hp <= 0 || !this.ownsBody(f) || !this.onWave(w, f)) return;
    f.x = Phaser.Math.Clamp(f.x + dx, b.x + 12, b.right - 12);
    f.y = Phaser.Math.Clamp(f.y + dy, b.y + 12, b.bottom - 12);
    if (!w.rode && w.owner === 'player') {
      w.rode = true;
      // Water Mastery — Pressure Rider: each Tide Run you actually ride.
      this.arena.recordMasteryStat('geyserBoosts', 1);
    }
  }

  private ownsBody(f: Fighter): boolean {
    return f === this.arena.player || !(this.arena.isOnline && f === this.arena.npc);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc') return [this.arena.player];
    return this.arena.enemies.filter((f) => this.arena.isTargetable(f));
  }

  private catchFighters(w: Wave): void {
    const fx = this.fxFor(w.owner);
    for (const f of this.targetsOf(w.owner)) {
      if (!f.active || f.hp <= 0 || w.held.has(f) || !this.onWave(w, f)) continue;
      if (this.waves.some((o) => o !== w && o.held.has(f))) continue;
      const { lat } = this.local(w, f.x, f.y);
      w.held.set(f, Phaser.Math.Clamp(lat, -w.len / 2, w.len / 2));
      f.lastDamageOwner = w.owner;
      fx.splash(f.x, f.y, 34, { drops: 8, mist: 0, wet: false, duration: 260, depth: 8 });
    }
    if (w.owner === 'player' && this.arena.isInvasion && w.held.size >= DROUGHT_TARGETS) {
      this.arena.unlockAchievement('great-drought');
    }
  }

  /** Everyone caught rides the face of the wave and cannot walk off it. */
  private carryHeld(w: Wave, time: number, b: Phaser.Geom.Rectangle): void {
    for (const [f, lat] of w.held) {
      if (!f.active || f.hp <= 0 || f.unstoppable) { w.held.delete(f); continue; }
      if (!this.ownsBody(f)) continue;
      const p = this.toWorld(w, TIDE_HOLD_ALONG, lat);
      f.x = Phaser.Math.Clamp(p.x, b.x + 12, b.right - 12);
      f.y = Phaser.Math.Clamp(p.y, b.y + 12, b.bottom - 12);
      (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
      // The bot's and a husk's movement both read the scene-clock stun.
      if (f !== this.arena.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, time + 120);
    }
  }

  private tickHeld(w: Wave, delta: number): void {
    if (w.held.size === 0) { w.tickAccum = 0; return; }
    w.tickAccum += delta;
    while (w.tickAccum >= TIDE_TICK_MS) {
      w.tickAccum -= TIDE_TICK_MS;
      for (const f of w.held.keys()) {
        if (!f.active || f.hp <= 0) continue;
        f.lastDamageOwner = w.owner;
        f.takeDamage(this.riptide(w.owner) ? TIDE_TICK_DAMAGE * RIPTIDE_DAMAGE : TIDE_TICK_DAMAGE);
      }
    }
  }

  private endWave(w: Wave): void {
    const idx = this.waves.indexOf(w);
    if (idx !== -1) this.waves.splice(idx, 1);
    const fx = this.fxFor(w.owner);
    // It breaks and lets go: a line of foam where it stood, and whoever it held dropped wet.
    for (const f of w.held.keys()) {
      if (f.active) fx.splash(f.x, f.y, 30, { drops: 6, mist: 0, wet: true, duration: 240, depth: 8 });
    }
    w.held.clear();
    const n = w.mini ? 2 : 5;
    for (let i = 0; i < n; i++) {
      const p = this.toWorld(w, w.depth / 2, (i / (n - 1) - 0.5) * w.len);
      fx.spray(p.x, p.y, 3, { angle: w.ang, spread: 1.3, speed: 120, size: 2.8, life: 420, fall: 40, depth: 5 });
    }
  }

  private paint(g: Phaser.GameObjects.Graphics, w: Wave, time: number): void {
    const col = this.colFor(w.owner);
    const rise = Phaser.Math.Clamp((time - w.bornAt) / TIDE_RISE_MS, 0, 1);
    const fade = Phaser.Math.Clamp((w.endsAt - time) / 220, 0, 1);
    const a = Math.min(1, 0.25 + 0.75 * rise) * fade;
    paintTideWave(g, col, this.worldT, { x: w.x, y: w.y, ang: w.ang, len: w.len, depth: w.depth, seed: w.seed, rise, alpha: a, mini: w.mini });

    // A churning collar round everyone it is carrying.
    for (const f of w.held.keys()) {
      if (!f.active) continue;
      g.lineStyle(3, col(WATER.foam), 0.75 * a);
      g.strokeCircle(f.x, f.y, 20 + Math.sin(this.worldT * 12) * 2);
    }
  }
}

/** The shape of one wave, for `paintTideWave`. `rise` 0–1 swells it from a ripple to full size. */
export interface TideWaveShape {
  x: number;
  y: number;
  ang: number;
  len: number;
  depth: number;
  seed: number;
  rise: number;
  alpha: number;
  mini?: boolean;
}

/**
 * Top-down wave: a long band rolling along its heading — deep trough at the back, bright
 * face, a wobbling white lip on the leading edge with curls breaking over it, and a fading
 * sheet of water dragged behind. Shared by the arena and the codex preview.
 */
export function paintTideWave(g: Phaser.GameObjects.Graphics, col: WaterColorFn, worldT: number, w: TideWaveShape): void {
  const cos = Math.cos(w.ang), sin = Math.sin(w.ang);
  const at = (along: number, lat: number): { x: number; y: number } =>
    ({ x: w.x + cos * along - sin * lat, y: w.y + sin * along + cos * lat });
  const a = w.alpha;
  const half = (w.len / 2) * (0.5 + 0.5 * w.rise);
  const d = w.depth * (0.55 + 0.45 * w.rise);
  const step = w.mini ? 12 : 14;
  const lead = (lat: number): number =>
    d / 2 + Math.sin(lat * 0.05 + worldT * 7 + w.seed) * (w.mini ? 3 : 5);

  // The sheet behind it.
  for (let k = 0; k < 3; k++) {
    const from = -d / 2 - k * 26, to = from - 26;
    const hw = half * (1 - k * 0.1);
    g.fillStyle(col(WATER.ocean), (0.2 - k * 0.06) * a);
    g.fillPoints([at(from, -hw), at(from, hw), at(to, hw), at(to, -hw)], true);
  }

  // Body: deep trough → ocean → bright face, each band laid back from the lip.
  const layers: Array<[number, number, number]> = [
    [1, WATER.deep, 0.78],
    [0.64, WATER.ocean, 0.85],
    [0.32, WATER.bright, 0.88],
  ];
  for (const [frac, c, al] of layers) {
    const front: { x: number; y: number }[] = [];
    const back: { x: number; y: number }[] = [];
    for (let lat = -half; lat <= half + 0.01; lat += step) {
      const f = lead(lat);
      front.push(at(f, lat));
      back.push(at(f - d * frac * (0.88 + Math.sin(lat * 0.03 + worldT * 3) * 0.12), lat));
    }
    g.fillStyle(col(c), al * a);
    g.fillPoints([...front, ...back.reverse()], true);
    // Rounded ends, so the band reads as water and not a plank.
    for (const s of [-1, 1]) {
      const e = at(lead(s * half) - (d * frac) / 2, s * half);
      g.fillCircle(e.x, e.y, (d * frac) / 2);
    }
  }

  // Foam lip and the curls breaking over it.
  const lip: { x: number; y: number }[] = [];
  for (let lat = -half; lat <= half + 0.01; lat += step) lip.push(at(lead(lat), lat));
  g.lineStyle(w.mini ? 3 : 4, col(WATER.white), 0.9 * a);
  g.strokePoints(lip, false);
  g.fillStyle(col(WATER.foam), 0.85 * a);
  for (let lat = -half + 10; lat <= half - 10; lat += w.mini ? 26 : 32) {
    const p = at(lead(lat) - 2, lat);
    const curl = Math.sin(lat * 0.07 + worldT * 8) * 0.5;
    waterRibbon(g, p.x, p.y, w.ang + curl, w.mini ? 10 : 15, w.mini ? 3 : 4, 5);
  }
}
