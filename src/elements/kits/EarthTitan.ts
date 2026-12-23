import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { FONT_DISPLAY } from '../../ui/Theme';
import { EARTH, EarthColorFn, EarthFx, stoneChunkLayered } from './EarthVisuals';

/**
 * Titan — Earth's Q (2026-12 rework). The pilot sinks into a stone golem far bigger than the
 * arena: only its head (hanging over one edge) and its two arms (running down the sides) ever
 * fit on screen. This is the old Titan Form (Q+ until 2026-07's Biome Builder), pulled out of
 * EarthKit and rebuilt the way MagnetMech was, so either side can pilot one.
 *
 * Everything is laid out in the *titan's frame*: the player's hangs off the top edge with its
 * landslide running left→right; the npc's is the same golem turned 180° (head off the bottom
 * edge, landslide right→left). `toWorld`/`toFrame` are one involution: `(W − x, H − y)` flipped.
 *
 * Keys: Click Smash (a hand on the point, 3 chunks kicked up that fall 2s later), E Tremor (a
 * molten rift down the arena at the cursor's column), R Landslide (a wall of earth sweeps the
 * arena, carrying and slamming whoever it catches into the far wall, then the sky falls in),
 * F Magma Breath (a 5s beam from the jaws that scorches the floor) and Q Eruption (ends the
 * form: 20 blasts walk across the arena after the body is gone).
 *
 * The titan only owns its body and its world effects. The pilot (hiding, invulnerability, the
 * HP restore, the fling on Eruption) and Q+ Salvage's scrap piles are EarthKit's.
 */

export type TitanAttack = 'smash' | 'tremor' | 'slide' | 'breath' | 'erupt';
type Timed = Exclude<TitanAttack, 'erupt'>;

export const TITAN_DURATION_MS = 18000;
export const TITAN_COOLDOWNS: Record<Timed, number> = { smash: 1400, tremor: 5000, slide: 13000, breath: 10000 };

const HEAD_RX = 250;
const HEAD_RY = 205;
const HEAD_CY = -30;       // head centre sits above the edge; the chin lands at ~175
const MOUTH_Y = 128;       // breath origin, in frame
const TREMOR_MS = 10000;
const BREATH_MS = 5000;
const ROCK_FALL_MS = 2000; // telegraph window for every falling rock
const PAD = 32;            // arena border inset — keeps effects off the HUD strip

const SMASH_DMG = 22;
const SMASH_R = 96;
const DEBRIS_DMG = 10;
const TREMOR_DMG = 15;
const SLIDE_DMG = 25;
const SLAM_DMG = 30;
const SLAM_STUN_MS = 700;
const RAIN_DMG = 12;
const BREATH_DMG = 5;
const SCORCH_DMG = 5;
const BLASTS = 20;
const BLAST_DMG = 20;
const BLAST_R = 76;

/** Fixed craggy jitter for the skull silhouette — deterministic so the head doesn't boil. */
const JIT = [1.03, 0.93, 1.07, 0.9, 1.09, 0.95, 1.02, 0.91, 1.08, 0.94, 1.01, 0.92, 1.06, 0.97, 1.04, 0.9];

/** The narrow surface the titan needs from EarthKit. */
export interface TitanApi {
  readonly scene: Phaser.Scene;
  readonly width: number;
  readonly height: number;
  readonly tint: EarthColorFn;
  readonly fx: EarthFx;
  /** Everyone this titan may hurt right now. */
  targets(): Fighter[];
  hit(t: Fighter, dmg: number, x: number, y: number, dot?: boolean): void;
  /** A blast radius as the pilot's splash charms make it. */
  splash(r: number): number;
  stun(t: Fighter, ms: number): void;
  /** Drag `t` along to world `x` (the landslide front). The kit decides whose body it may move. */
  carry(t: Fighter, x: number): void;
  shake(ms: number, intensity: number): void;
}

interface Arm {
  side: -1 | 1;
  shoulderX: number; shoulderY: number;
  elbowX: number; elbowY: number;
  restX: number; restY: number;
  fistX: number; fistY: number;
  fromX: number; fromY: number;
  toX: number; toY: number;
  /** Strike point, in frame. */
  targetX: number; targetY: number;
  phase: 'rest' | 'raise' | 'strike' | 'recover';
  phaseStart: number;
  phaseEnd: number;
}

/** A rock in the air — world coords. */
interface Rock {
  sx: number; sy: number; lx: number; ly: number;
  startAt: number; landAt: number;
  peak: number; spin: number; size: number; seed: number;
  dmg: number; radius: number;
}

interface Tremor { x: number; until: number; nextHit: Map<Fighter, number> }
/** The landslide front, in frame x. */
interface Slide { x: number; speed: number; hit: Set<Fighter>; slammed: boolean }
interface Breath { until: number; x: number; y: number; nextTickAt: number; nextScorchAt: number }
interface Scorch { x: number; y: number; r: number; until: number; seed: number }

export class EarthTitan {
  /** True while the body is up. World effects keep running after it falls. */
  active = true;
  until: number;
  readonly duration = TITAN_DURATION_MS;
  private readonly flip: boolean;
  private arms: Arm[] = [];
  private readyAt: Record<Timed, number> = { smash: 0, tremor: 0, slide: 0, breath: 0 };
  private rocks: Rock[] = [];
  private tremor: Tremor | null = null;
  private slide: Slide | null = null;
  private breath: Breath | null = null;
  private scorch: Scorch[] = [];
  private scorchAccum = 0;
  private blastsLeft = 0;
  private blastNextAt = 0;
  private aimX = 0;
  private aimY = 0;

  // The body draws over everything on purpose; floor effects stay ≤20 so the ability cards
  // (21–23) are never painted over.
  private bodyG: Phaser.GameObjects.Graphics;
  private beamG: Phaser.GameObjects.Graphics;
  private floorG: Phaser.GameObjects.Graphics;
  private worldG: Phaser.GameObjects.Graphics;
  private label: Phaser.GameObjects.Text | null;

  constructor(private api: TitanApi, flip: boolean, now: number) {
    this.flip = flip;
    this.until = now + TITAN_DURATION_MS;
    const { scene, width: W, height: H } = api;
    this.floorG = scene.add.graphics().setDepth(3);
    this.worldG = scene.add.graphics().setDepth(17);
    this.beamG = scene.add.graphics().setDepth(28);
    this.bodyG = scene.add.graphics().setDepth(30);
    // The body and the breath are drawn in frame coordinates on a turned layer.
    if (flip) {
      this.bodyG.setPosition(W, H).setScale(-1, -1);
      this.beamG.setPosition(W, H).setScale(-1, -1);
    }
    const lp = this.toWorld(W / 2, 200);
    this.label = scene.add.text(lp.x, lp.y, '', {
      fontSize: '12px', fontFamily: FONT_DISPLAY, color: '#ffd28a', stroke: '#1c1409', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(32);

    const mkArm = (side: -1 | 1): Arm => {
      const rx = side < 0 ? 68 : W - 68;
      const ry = H * 0.78;
      return {
        side, shoulderX: side < 0 ? -70 : W + 70, shoulderY: -70, elbowX: side < 0 ? 46 : W - 46, elbowY: H * 0.36,
        restX: rx, restY: ry, fistX: rx, fistY: ry, fromX: rx, fromY: ry, toX: rx, toY: ry, targetX: rx, targetY: ry,
        phase: 'rest', phaseStart: 0, phaseEnd: 0,
      };
    };
    this.arms = [mkArm(-1), mkArm(1)];

    // Rise: a wall of dust and debris torn along the edge, and a long heavy quake.
    api.shake(1200, 0.028);
    for (let i = 0; i < 5; i++) {
      const p = this.toWorld(60 + (i / 4) * (W - 120), 130);
      api.fx.dust(p.x, p.y, 4, 70, 29);
      api.fx.debris(p.x, p.y, 6, { speed: 190, size: 7, life: 900, fall: 240, depth: 29 });
    }
    const c = this.toWorld(W / 2, 170);
    api.fx.ring(c.x, c.y, 60, W * 0.7, EARTH.dust, 900, 7, 29);
  }

  // ── Frame helpers ──────────────────────────────────────────────────────

  private toWorld(x: number, y: number): { x: number; y: number } {
    return this.flip ? { x: this.api.width - x, y: this.api.height - y } : { x, y };
  }
  private toFrame(x: number, y: number): { x: number; y: number } { return this.toWorld(x, y); }
  private clampWorld(x: number, y: number): { x: number; y: number } {
    return {
      x: Phaser.Math.Clamp(x, PAD + 20, this.api.width - PAD - 20),
      y: Phaser.Math.Clamp(y, PAD + 40, this.api.height - PAD - 20),
    };
  }

  // ── Keys ───────────────────────────────────────────────────────────────

  ready(a: Timed, time: number): boolean { return this.active && time >= this.readyAt[a]; }

  /** 0 = just used, 1 = ready. For the ability tray. */
  readyRatio(a: Timed, time: number): number {
    const left = this.readyAt[a] - time;
    return left <= 0 ? 1 : Phaser.Math.Clamp(1 - left / TITAN_COOLDOWNS[a], 0, 1);
  }

  /** Fire one key; `x, y` is the aim in world coordinates. False if it could not go. */
  use(a: TitanAttack, time: number, x: number, y: number): boolean {
    if (!this.active) return false;
    if (a === 'erupt') { this.end(time, true); return true; }
    if (time < this.readyAt[a]) return false;
    if (a === 'smash' && !this.smash(time, x, y)) return false;
    if (a === 'tremor') this.tremorCast(time, x);
    if (a === 'slide') this.slideCast();
    if (a === 'breath') this.breathCast(time, x, y);
    this.readyAt[a] = time + TITAN_COOLDOWNS[a];
    return true;
  }

  /** Click — Titan Smash: bring a hand down on the point. */
  private smash(time: number, x: number, y: number): boolean {
    const w = this.clampWorld(x, y);
    const f = this.toFrame(w.x, w.y);
    const preferred = f.x < this.api.width / 2 ? -1 : 1;
    const arm = this.arms.find((a) => a.side === preferred && a.phase === 'rest') ?? this.arms.find((a) => a.phase === 'rest');
    if (!arm) return false;
    arm.targetX = f.x; arm.targetY = f.y;
    arm.phase = 'raise';
    arm.phaseStart = time; arm.phaseEnd = time + 200;
    arm.fromX = arm.fistX; arm.fromY = arm.fistY;
    arm.toX = f.x; arm.toY = f.y - 250;
    this.api.shake(160, 0.008);
    return true;
  }

  /** E — Titan Tremor: a molten rift splitting the arena down the cursor's column. */
  private tremorCast(time: number, x: number): void {
    this.tremor = { x: Phaser.Math.Clamp(x, 40, this.api.width - 40), until: time + TREMOR_MS, nextHit: new Map() };
    this.api.shake(700, 0.03);
    this.api.fx.debris(this.tremor.x, this.api.height / 2, 12, { speed: 180, size: 6, life: 700, fall: 200, depth: 18 });
  }

  /** R — Landslide: a wall of earth sweeps the arena and pins whoever it catches. */
  private slideCast(): void {
    this.slide = { x: -110, speed: 720, hit: new Set(), slammed: false };
    this.api.shake(1500, 0.016);
  }

  /** F — Magma Breath: a beam out of the jaws, dragged across the floor for 5s. */
  private breathCast(time: number, x: number, y: number): void {
    this.breath = { until: time + BREATH_MS, x, y, nextTickAt: time, nextScorchAt: time };
    this.aimBreath(x, y);
    this.api.shake(400, 0.02);
  }

  private aimBreath(x: number, y: number): void {
    if (!this.breath) return;
    const H = this.api.height;
    this.breath.x = Phaser.Math.Clamp(x, 10, this.api.width - 10);
    const minY = MOUTH_Y + 20;
    this.breath.y = this.flip ? Phaser.Math.Clamp(y, PAD, H - minY) : Phaser.Math.Clamp(y, minY, H - PAD);
  }

  /** Shut the body down. `erupt` = the Q self-destruct (twenty blasts queue up). Safe twice. */
  end(time: number, erupt: boolean): void {
    if (!this.active) return;
    this.active = false;
    this.breath = null;
    this.bodyG.clear();
    this.beamG.clear();
    this.label?.destroy();
    this.label = null;
    const { width: W } = this.api;
    // The body coming apart in mid-air.
    for (const cx of [W / 2 - 160, W / 2, W / 2 + 160, 50, W - 50]) {
      const p = this.toWorld(cx, Phaser.Math.Between(60, 180));
      this.api.fx.debris(p.x, p.y, 8, { speed: 130, size: 9, life: 1100, fall: 460, depth: 27, molten: cx === W / 2 });
      this.api.fx.dust(p.x, p.y, 3, 80, 26);
    }
    if (erupt) {
      this.blastsLeft = BLASTS;
      this.blastNextAt = time + 700;
      this.api.shake(900, 0.045);
    } else {
      this.api.shake(700, 0.02);
    }
  }

  /** Where the head's jaw sits in world space (the Eruption flings the pilot out of it). */
  mouthWorld(): { x: number; y: number } { return this.toWorld(this.api.width / 2, MOUTH_Y); }

  /** A spot inside the arena on the titan's own side, for scrap piles and a flung pilot. */
  landingSpot(spread = 140): { x: number; y: number } {
    const { width: W, height: H } = this.api;
    const fx = Phaser.Math.Clamp(W / 2 + Phaser.Math.Between(-spread, spread), 70, W - 70);
    const dy = Math.max(70, Math.round(spread * 0.45));
    const fy = Phaser.Math.Clamp(H * 0.62 + Phaser.Math.Between(-dy, dy), 220, H - 70);
    return this.toWorld(fx, fy);
  }

  /** Nothing of this titan is left on screen — the kit may drop it. */
  get done(): boolean {
    return !this.active && this.rocks.length === 0 && !this.tremor && !this.slide
      && this.scorch.length === 0 && this.blastsLeft === 0;
  }

  destroy(): void {
    this.active = false;
    for (const g of [this.bodyG, this.beamG, this.floorG, this.worldG]) g.destroy();
    this.label?.destroy();
    this.label = null;
  }

  // ── Per-frame ──────────────────────────────────────────────────────────

  /** `aimX, aimY` steers a live breath: the pilot's cursor, or the bot's target. */
  update(time: number, delta: number, aimX: number, aimY: number): void {
    if (this.active && time >= this.until) this.end(time, false);
    this.aimX = aimX; this.aimY = aimY;
    if (this.active) {
      this.updateArms(time);
      if (this.breath) this.aimBreath(aimX, aimY);
    }
    this.updateWorld(time, delta);
    this.paint(time);
    if (this.label) this.label.setText(`🗿 TITAN  ${Math.max(0, (this.until - time) / 1000).toFixed(1)}s`);
  }

  private updateArms(time: number): void {
    for (const a of this.arms) {
      if (a.phase === 'rest') {
        a.fistX = a.restX + Math.sin(time / 780 + a.side) * 5;
        a.fistY = a.restY + Math.sin(time / 560 + a.side) * 7;
        continue;
      }
      const t = Phaser.Math.Clamp((time - a.phaseStart) / Math.max(1, a.phaseEnd - a.phaseStart), 0, 1);
      const e = a.phase === 'strike' ? t * t : 1 - (1 - t) * (1 - t);
      a.fistX = Phaser.Math.Linear(a.fromX, a.toX, e);
      a.fistY = Phaser.Math.Linear(a.fromY, a.toY, e);
      if (t < 1) continue;
      if (a.phase === 'raise') {
        a.phase = 'strike';
        a.phaseStart = time; a.phaseEnd = time + 110;
        a.fromX = a.fistX; a.fromY = a.fistY;
        a.toX = a.targetX; a.toY = a.targetY;
      } else if (a.phase === 'strike') {
        this.smashImpact(a);
        a.phase = 'recover';
        a.phaseStart = time; a.phaseEnd = time + 480;
        a.fromX = a.fistX; a.fromY = a.fistY;
        a.toX = a.restX; a.toY = a.restY;
      } else {
        a.phase = 'rest';
      }
    }
  }

  private smashImpact(arm: Arm): void {
    const w = this.toWorld(arm.targetX, arm.targetY);
    this.api.shake(430, 0.032);
    for (const t of this.api.targets()) {
      if (Phaser.Math.Distance.Between(w.x, w.y, t.x, t.y) > this.api.splash(SMASH_R)) continue;
      this.api.hit(t, SMASH_DMG, w.x, w.y);
    }
    // A hand the size of a car landing on the arena floor.
    this.api.fx.impact(w.x, w.y, this.api.splash(130), { shards: 18, dust: 6, depth: 5, duration: 560 });
    // Three chunks of floor kicked into the air; they come back down 2s later.
    for (let i = 0; i < 3; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 90 + Math.random() * 150;
      const l = this.clampWorld(w.x + Math.cos(ang) * dist, w.y + Math.sin(ang) * dist);
      this.spawnRock(w.x, w.y, l.x, l.y, ROCK_FALL_MS, DEBRIS_DMG, 46, 13 + Math.random() * 7);
    }
  }

  private spawnRock(sx: number, sy: number, lx: number, ly: number, ms: number, dmg: number, radius: number, size: number): void {
    const now = this.api.scene.time.now;
    // Rocks kicked up off the floor arc; rocks already falling out of the sky come straight down
    // — an arc would park them off-screen for most of the flight.
    const fromSky = this.flip ? sy > this.api.height : sy < 0;
    this.rocks.push({
      sx, sy, lx, ly, startAt: now, landAt: now + ms,
      peak: fromSky ? 0 : 160 + Math.random() * 90,
      spin: (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 4),
      size, seed: Math.random(), dmg, radius: this.api.splash(radius),
    });
  }

  private updateWorld(time: number, delta: number): void {
    const { width: W, height: H } = this.api;
    const dt = delta / 1000;

    // Rocks.
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i];
      if (time < r.landAt) continue;
      this.rocks.splice(i, 1);
      // Even a harmless rock breaks when it lands — no rock in this game just disappears.
      this.api.fx.impact(r.lx, r.ly, r.dmg > 0 ? 64 : 34, {
        shards: r.dmg > 0 ? 9 : 5, dust: r.dmg > 0 ? 2 : 1, crater: r.dmg > 0, depth: 5, duration: r.dmg > 0 ? 380 : 280,
      });
      if (r.dmg <= 0) continue;
      this.api.shake(170, 0.012);
      for (const t of this.api.targets()) {
        if (Phaser.Math.Distance.Between(r.lx, r.ly, t.x, t.y) > r.radius) continue;
        this.api.hit(t, r.dmg, r.lx, r.ly);
      }
    }

    // Tremor rift.
    if (this.tremor) {
      const tr = this.tremor;
      if (time >= tr.until) {
        this.tremor = null;
      } else {
        for (const t of this.api.targets()) {
          if (Math.abs(t.x - tr.x) > 26) continue;
          if (time < (tr.nextHit.get(t) ?? 0)) continue;
          tr.nextHit.set(t, time + 1000);
          this.api.hit(t, TREMOR_DMG, tr.x, t.y);
          this.api.shake(180, 0.012);
        }
      }
    }

    // Landslide (frame x; the npc's runs the other way).
    if (this.slide) {
      const sl = this.slide;
      sl.x += sl.speed * dt;
      const front = sl.x + 78;
      for (const t of this.api.targets()) {
        const fx = this.toFrame(t.x, t.y).x;
        if (fx > front) continue;
        if (!sl.hit.has(t)) {
          sl.hit.add(t);
          this.api.hit(t, SLIDE_DMG, t.x, t.y);
        }
        // Carried along on the front of the slide.
        this.api.carry(t, this.toWorld(Math.min(W - PAD - 12, front), 0).x);
      }
      if (!sl.slammed && front >= W - 30) {
        sl.slammed = true;
        this.api.shake(520, 0.04);
        for (const t of this.api.targets()) {
          if (this.toFrame(t.x, t.y).x < W - 170) continue;
          this.api.hit(t, SLAM_DMG, t.x, t.y);
          this.api.stun(t, SLAM_STUN_MS);
          // Crushed against the far wall: the wall itself gives way behind them.
          this.api.fx.impact(this.toWorld(W - 20, 0).x, t.y, 96, { shards: 14, dust: 3, crater: false, depth: 18, duration: 480 });
        }
      }
      if (sl.x > W + 160) {
        this.slide = null;
        // …and then the sky falls in.
        for (let i = 0; i < 50; i++) {
          const lx = Phaser.Math.Between(PAD + 20, W - PAD - 20);
          const ly = Phaser.Math.Between(PAD + 40, H - PAD - 20);
          const skyY = this.flip ? H + 90 + Math.random() * 120 : -90 - Math.random() * 120;
          this.spawnRock(lx + Phaser.Math.Between(-60, 60), skyY, lx, ly, ROCK_FALL_MS + Phaser.Math.Between(0, 400), RAIN_DMG, 46, 11 + Math.random() * 8);
        }
      }
    }

    // Magma breath.
    if (this.breath) {
      const b = this.breath;
      if (time >= b.until) {
        this.breath = null;
      } else {
        const o = this.mouthWorld();
        if (time >= b.nextTickAt) {
          b.nextTickAt = time + 200;
          for (const t of this.api.targets()) {
            if (distToSegment(t.x, t.y, o.x, o.y, b.x, b.y) > 34) continue;
            this.api.hit(t, BREATH_DMG, b.x, b.y);
          }
        }
        if (time >= b.nextScorchAt) {
          b.nextScorchAt = time + 110;
          this.addScorch(b.x, b.y, 32, time + 7000);
          this.api.shake(90, 0.004);
        }
      }
    }

    // Scorched ground.
    for (let i = this.scorch.length - 1; i >= 0; i--) if (time >= this.scorch[i].until) this.scorch.splice(i, 1);
    if (this.scorch.length > 0) {
      this.scorchAccum += delta;
      if (this.scorchAccum >= 500) {
        this.scorchAccum = 0;
        for (const t of this.api.targets()) {
          if (!this.scorch.some((s) => Phaser.Math.Distance.Between(t.x, t.y, s.x, s.y) <= s.r)) continue;
          this.api.hit(t, SCORCH_DMG, t.x, t.y, true);
        }
      }
    }

    // Eruption carpet (fires after the body is already gone).
    if (this.blastsLeft > 0 && time >= this.blastNextAt) {
      this.blastsLeft--;
      this.blastNextAt = time + 140;
      const x = Phaser.Math.Between(PAD + 30, W - PAD - 30);
      const y = Phaser.Math.Between(PAD + 40, H - PAD - 30);
      this.api.shake(220, 0.022);
      this.api.fx.impact(x, y, this.api.splash(92), { shards: 13, dust: 3, molten: true, crater: false, depth: 7, duration: 440 });
      this.api.fx.pillar(x, y, 20, 58, 8);
      for (const t of this.api.targets()) {
        if (Phaser.Math.Distance.Between(x, y, t.x, t.y) > this.api.splash(BLAST_R)) continue;
        this.api.hit(t, BLAST_DMG, x, y);
      }
      this.addScorch(x, y, 46, time + 9000);
    }
  }

  private addScorch(x: number, y: number, r: number, until: number): void {
    this.scorch.push({ x, y, r, until, seed: Math.random() * 10 });
    // Cap the ground clutter so a long breath + a full eruption can't pile up forever.
    while (this.scorch.length > 90) this.scorch.shift();
  }

  // ── Painting ───────────────────────────────────────────────────────────

  private paint(time: number): void {
    const c = this.api.tint;
    const fg = this.floorG, wg = this.worldG, bg = this.bodyG, beam = this.beamG;
    fg.clear(); wg.clear(); bg.clear(); beam.clear();

    // Scorch: crusted slag over a glowing seam network.
    for (const s of this.scorch) {
      const fade = Phaser.Math.Clamp((s.until - time) / 1200, 0, 1);
      const a = (0.36 + 0.16 * Math.sin(time / 160 + s.x)) * fade * 2;
      fg.fillStyle(c(EARTH.crevice), 0.55 * fade);
      fg.fillCircle(s.x, s.y, s.r);
      fg.fillStyle(c(EARTH.ember), Math.min(0.5, a));
      fg.fillCircle(s.x, s.y, s.r * 0.78);
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + s.seed;
        stoneChunkLayered(fg, c, s.x + Math.cos(ang) * s.r * 0.4, s.y + Math.sin(ang) * s.r * 0.4, ang, s.r * 0.4, s.r * 0.2, 0.85 * fade, s.seed + i);
      }
    }

    // Smash reticles under every hand that is on its way down.
    for (const a of this.arms) {
      if (a.phase !== 'raise' && a.phase !== 'strike') continue;
      const w = this.toWorld(a.targetX, a.targetY);
      const pulse = 0.72 + 0.28 * Math.sin(time / 70);
      fg.fillStyle(c(EARTH.ember), 0.13 * pulse);
      fg.fillCircle(w.x, w.y, 74 * pulse);
      fg.lineStyle(4, c(EARTH.magma), 0.85 * pulse);
      fg.strokeCircle(w.x, w.y, 74 * pulse);
      fg.lineStyle(2.5, c(EARTH.gold), 0.6 * pulse);
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2 + time / 900;
        fg.lineBetween(w.x + Math.cos(ang) * 22, w.y + Math.sin(ang) * 22, w.x + Math.cos(ang) * 92, w.y + Math.sin(ang) * 92);
      }
    }

    // Rock shadows on the floor, rocks in the air.
    for (const r of this.rocks) {
      const t = Phaser.Math.Clamp((time - r.startAt) / Math.max(1, r.landAt - r.startAt), 0, 1);
      const sw = Math.max(8, r.size * 2 * (0.3 + 0.7 * t));
      fg.fillStyle(0x000000, 0.14 + 0.36 * t);
      fg.fillEllipse(r.lx, r.ly, sw, sw * 0.42);
      if (r.dmg > 0 && t > 0.4) {
        fg.lineStyle(2, c(EARTH.magma), (t - 0.4) * 1.2);
        fg.strokeCircle(r.lx, r.ly, r.radius * (1.2 - t * 0.2));
      }
      const x = Phaser.Math.Linear(r.sx, r.lx, t);
      const lift = Math.sin(t * Math.PI) * r.peak;
      const y = Phaser.Math.Linear(r.sy, r.ly, t) - (this.flip ? -lift : lift);
      stoneChunkLayered(wg, c, x, y, t * r.spin, r.size * 1.4, r.size * 0.8, 1, r.seed * 9, EARTH.magma);
    }

    if (this.tremor) this.paintTremor(fg, this.tremor, time);
    if (this.slide) this.paintSlide(wg, this.slide, time);

    if (!this.active) return;
    this.paintHead(bg, time);
    this.paintArms(bg, time);
    this.paintBanner(bg, time);
    if (this.breath) this.paintBreath(beam, this.breath, time);
  }

  private paintTremor(g: Phaser.GameObjects.Graphics, tr: Tremor, time: number): void {
    const c = this.api.tint;
    const top = PAD, bot = this.api.height - PAD;
    const fade = Phaser.Math.Clamp((tr.until - time) / 600, 0, 1);
    const flicker = 0.55 + 0.25 * Math.sin(time / 180);
    const seam = (y: number) => tr.x + Math.sin((y + time / 6) / 55) * 13;
    g.fillStyle(c(EARTH.crevice), 0.85 * fade);
    g.fillRect(tr.x - 24, top, 48, bot - top);
    for (const [w, col, a] of [[10, EARTH.ember, flicker], [4, EARTH.gold, flicker * 0.9]] as const) {
      g.lineStyle(w, c(col), a * fade);
      g.beginPath();
      g.moveTo(tr.x, top);
      for (let y = top; y <= bot; y += 40) g.lineTo(seam(y), y);
      g.lineTo(seam(bot), bot);
      g.strokePath();
    }
    // Broken slabs along both lips.
    for (let y = top + 10; y < bot - 30; y += 66) {
      stoneChunkLayered(g, c, tr.x - 28, y + 14, Math.PI / 2, 16, 7, fade, y);
      stoneChunkLayered(g, c, tr.x + 28, Math.min(y + 44, bot - 16), Math.PI / 2, 16, 7, fade, y + 3);
    }
  }

  /** The landslide: a moving wall of earth with boulders tumbling off its leading edge. */
  private paintSlide(g: Phaser.GameObjects.Graphics, sl: Slide, time: number): void {
    const c = this.api.tint;
    const H = this.api.height;
    const top = PAD, bot = H - PAD;
    const t = time / 1000;
    const X = (fx: number) => this.toWorld(fx, 0).x;
    const x0 = Math.min(X(sl.x - 200), X(sl.x + 60));
    g.fillStyle(c(EARTH.umber), 0.72);
    g.fillRect(x0, top, 260, bot - top);
    const x1 = Math.min(X(sl.x - 100), X(sl.x + 70));
    g.fillStyle(c(EARTH.stone), 0.78);
    g.fillRect(x1, top, 170, bot - top);
    // Boulders churning along the front.
    for (let y = top; y <= bot; y += 24) {
      const bulge = Math.sin(y / 40 + t * 6) * 11 + Math.sin(y / 17 - t * 9) * 5;
      const fx = sl.x + 62 + bulge;
      stoneChunkLayered(g, c, X(fx), y, t * 4 + y, 16, 12, 0.95, y * 0.1);
      stoneChunkLayered(g, c, X(fx - 18), y + 10, -t * 3 + y, 12, 9, 0.9, y * 0.1 + 2);
    }
    // Dust thrown ahead of the front.
    for (let i = 0; i < 16; i++) {
      const y = top + ((i * 97 + Math.floor(t * 220)) % (bot - top));
      const lead = (i * 53 + Math.floor(t * 300)) % 60;
      g.fillStyle(c(EARTH.dust), 0.5 * (1 - lead / 60));
      g.fillCircle(X(sl.x + 84 + lead), y, 6 - lead / 14);
    }
  }

  private paintHead(g: Phaser.GameObjects.Graphics, time: number): void {
    const c = this.api.tint;
    const W = this.api.width;
    const cx = W / 2 + Math.sin(time / 1100) * 7;
    const cy = HEAD_CY + Math.sin(time / 800) * 3;
    const pts = JIT.map((j, i) => {
      const a = (i / JIT.length) * Math.PI * 2;
      return new Phaser.Geom.Point(cx + Math.cos(a) * HEAD_RX * j, cy + Math.sin(a) * HEAD_RY * j);
    });
    g.fillStyle(c(EARTH.stone), 1);
    g.fillPoints(pts, true);
    g.lineStyle(5, c(EARTH.umber), 1);
    g.strokePoints(pts, true);
    // Cheek plates — lighter slabs so the face reads as stacked rock.
    g.fillStyle(c(EARTH.rock), 1);
    g.fillTriangle(cx - 200, cy + 60, cx - 120, cy + 40, cx - 140, cy + 150);
    g.fillTriangle(cx + 200, cy + 60, cx + 120, cy + 40, cx + 140, cy + 150);
    g.fillStyle(c(EARTH.shale), 1);
    g.fillTriangle(cx - 70, cy + 150, cx + 70, cy + 150, cx, cy + 205);
    // Brow ridge.
    g.fillStyle(c(EARTH.umber), 1);
    g.fillRect(cx - 210, cy + 30, 420, 26);
    // Eyes — molten, pulsing.
    const pulse = 0.72 + 0.28 * Math.sin(time / 220);
    for (const sx of [-1, 1]) {
      const ex = cx + sx * 104, ey = cy + 88;
      g.fillStyle(c(EARTH.crevice), 1);
      g.fillEllipse(ex, ey, 92, 54);
      g.fillStyle(c(EARTH.ember), pulse);
      g.fillEllipse(ex, ey, 62 * pulse + 12, 32 * pulse + 8);
      g.fillStyle(c(EARTH.gold), pulse);
      g.fillEllipse(ex, ey, 26 * pulse + 6, 15 * pulse + 4);
      g.fillStyle(c(EARTH.stone), 1);
      g.fillTriangle(ex - 54, ey - 30, ex + 54, ey - 30, ex + sx * 20, ey - 6);
    }
    // Jagged mouth with lava between the teeth, locked to the breath origin.
    const mouthY = MOUTH_Y + (cy - HEAD_CY);
    g.fillStyle(c(EARTH.crevice), 1);
    g.fillRect(cx - 130, mouthY - 20, 260, 40);
    g.fillStyle(c(EARTH.ember), (this.breath ? 0.85 : 0.5) + 0.15 * Math.sin(time / 300));
    g.fillRect(cx - 126, mouthY - 8, 252, 16);
    g.fillStyle(c(EARTH.sand), 1);
    for (let i = 0; i < 7; i++) {
      const tx = cx - 126 + i * 38;
      g.fillTriangle(tx, mouthY - 20, tx + 34, mouthY - 20, tx + 17, mouthY + 8);
      g.fillTriangle(tx + 8, mouthY + 20, tx + 42, mouthY + 20, tx + 25, mouthY - 6);
    }
    // Lava cracks crawling down the face; the crown of standing stones the rig wears, huge.
    g.lineStyle(4, c(EARTH.ember), 0.55 + 0.25 * Math.sin(time / 260));
    g.beginPath();
    g.moveTo(cx - 168, cy + 20); g.lineTo(cx - 150, cy + 72); g.lineTo(cx - 176, cy + 120); g.lineTo(cx - 152, cy + 168);
    g.moveTo(cx + 172, cy + 34); g.lineTo(cx + 148, cy + 86); g.lineTo(cx + 178, cy + 134);
    g.moveTo(cx + 20, cy + 8); g.lineTo(cx - 6, cy + 54);
    g.strokePath();
    // The amber gem in the keystone, set in the brow — the same gem the little rig carries.
    g.fillStyle(c(EARTH.umber), 1);
    g.fillCircle(cx, cy + 42, 16);
    g.fillStyle(c(EARTH.magma), 1);
    g.fillTriangle(cx, cy + 28, cx + 12, cy + 42, cx, cy + 56);
    g.fillTriangle(cx, cy + 28, cx - 12, cy + 42, cx, cy + 56);
    g.fillStyle(c(EARTH.chalk), 0.5 + 0.3 * Math.sin(time / 200));
    g.fillCircle(cx - 4, cy + 36, 3);
  }

  private limb(g: Phaser.GameObjects.Graphics, x1: number, y1: number, x2: number, y2: number, w1: number, w2: number): void {
    const c = this.api.tint;
    const a = Math.atan2(y2 - y1, x2 - x1);
    const nx = Math.cos(a + Math.PI / 2), ny = Math.sin(a + Math.PI / 2);
    const quad = [
      new Phaser.Geom.Point(x1 + nx * w1, y1 + ny * w1), new Phaser.Geom.Point(x2 + nx * w2, y2 + ny * w2),
      new Phaser.Geom.Point(x2 - nx * w2, y2 - ny * w2), new Phaser.Geom.Point(x1 - nx * w1, y1 - ny * w1),
    ];
    g.fillStyle(c(EARTH.stone), 1);
    g.fillPoints(quad, true);
    g.lineStyle(5, c(EARTH.umber), 1);
    g.strokePoints(quad, true);
    g.lineStyle(3, c(EARTH.shale), 0.9);
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      const px = Phaser.Math.Linear(x1, x2, t), py = Phaser.Math.Linear(y1, y2, t);
      const pw = Phaser.Math.Linear(w1, w2, t) * 0.92;
      g.lineBetween(px + nx * pw, py + ny * pw, px - nx * pw, py - ny * pw);
    }
  }

  private paintArms(g: Phaser.GameObjects.Graphics, time: number): void {
    const c = this.api.tint;
    for (const a of this.arms) {
      const midX = (a.shoulderX + a.fistX) / 2 + a.side * 46;
      const midY = (a.shoulderY + a.fistY) / 2;
      const ex = Phaser.Math.Linear(a.elbowX, midX, 0.55);
      const ey = Phaser.Math.Linear(a.elbowY, midY, 0.55);
      this.limb(g, a.shoulderX, a.shoulderY, ex, ey, 62, 50);
      this.limb(g, ex, ey, a.fistX, a.fistY, 50, 40);
      g.fillStyle(c(EARTH.rock), 1);
      g.fillCircle(ex, ey, 54);
      g.lineStyle(5, c(EARTH.umber), 1);
      g.strokeCircle(ex, ey, 54);
      // Fist: a craggy knuckled boulder — the rig's ball hand, a hundred times over.
      const r = 56;
      const fpts = Array.from({ length: 12 }, (_, i) => {
        const ang = (i / 12) * Math.PI * 2;
        return new Phaser.Geom.Point(a.fistX + Math.cos(ang) * r * JIT[i], a.fistY + Math.sin(ang) * r * JIT[(i + 3) % JIT.length]);
      });
      g.fillStyle(c(EARTH.rock), 1);
      g.fillPoints(fpts, true);
      g.lineStyle(5, c(EARTH.umber), 1);
      g.strokePoints(fpts, true);
      g.fillStyle(c(EARTH.sand), 1);
      for (let k = 0; k < 4; k++) g.fillCircle(a.fistX - 33 + k * 22, a.fistY - 22, 13);
      if (a.phase !== 'rest') {
        g.lineStyle(4, c(EARTH.ember), 0.5 + 0.4 * Math.sin(time / 90));
        g.strokeCircle(a.fistX, a.fistY, r + 6);
      }
      g.lineStyle(4, c(EARTH.ember), 0.35 + 0.2 * Math.sin(time / 300 + a.side));
      g.lineBetween(a.fistX - 26, a.fistY + 20, a.fistX + 12, a.fistY + 34);
    }
  }

  /** The countdown: a carved stone lintel with a magma band that crumbles as time runs out. */
  private paintBanner(g: Phaser.GameObjects.Graphics, time: number): void {
    const c = this.api.tint;
    const W = this.api.width;
    const left = Math.max(0, this.until - time);
    const ratio = Phaser.Math.Clamp(left / TITAN_DURATION_MS, 0, 1);
    const cx = W / 2, cy = 200, w = 176, h = 30;
    const x0 = cx - w / 2, y0 = cy - h / 2;
    const urgent = left < 3000;
    const pulse = 0.5 + 0.5 * Math.sin(time / (urgent ? 70 : 260));
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(x0 + 2, y0 + 3, w, h, 4);
    g.fillStyle(c(EARTH.umber), 1);
    g.fillRoundedRect(x0, y0, w, h, 4);
    g.fillStyle(c(EARTH.stone), 1);
    g.fillRoundedRect(x0 + 2, y0 + 2, w - 4, h - 6, 3);
    const bx = x0 + 10, bw = w - 20, by = y0 + h - 8;
    g.fillStyle(c(EARTH.crevice), 1);
    g.fillRect(bx, by, bw, 5);
    g.fillStyle(c(urgent ? EARTH.ember : EARTH.magma), 0.85 + 0.15 * pulse);
    g.fillRect(bx, by, bw * ratio, 5);
    g.fillStyle(c(EARTH.gold), 0.7);
    g.fillRect(bx, by, bw * ratio, 1.5);
  }

  private paintBreath(g: Phaser.GameObjects.Graphics, b: Breath, time: number): void {
    const c = this.api.tint;
    const W = this.api.width;
    // In frame coordinates (the layer is turned for a flipped titan).
    const tgt = this.toFrame(b.x, b.y);
    const ox = W / 2, oy = MOUTH_Y;
    const jitter = Math.sin(time / 40) * 3;
    g.lineStyle(46 + jitter, c(EARTH.crevice), 0.35);
    g.lineBetween(ox, oy, tgt.x, tgt.y);
    g.lineStyle(26 + jitter, c(EARTH.ember), 0.75);
    g.lineBetween(ox, oy, tgt.x, tgt.y);
    g.lineStyle(10, c(EARTH.gold), 0.95);
    g.lineBetween(ox, oy, tgt.x, tgt.y);
    g.fillStyle(c(EARTH.ember), 0.5 + 0.2 * Math.sin(time / 100));
    g.fillCircle(tgt.x, tgt.y, 30 + Math.sin(time / 90) * 4);
    g.fillStyle(c(EARTH.gold), 0.8);
    g.fillCircle(tgt.x, tgt.y, 14);
    g.lineStyle(3, c(EARTH.gold), 0.8);
    for (let i = 0; i < 5; i++) {
      const a = time / 120 + (i / 5) * Math.PI * 2;
      const len = 20 + ((i * 37 + Math.floor(time / 60)) % 22);
      g.lineBetween(tgt.x, tgt.y, tgt.x + Math.cos(a) * len, tgt.y + Math.sin(a) * len);
    }
  }
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Phaser.Math.Clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}
