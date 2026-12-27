import Phaser from 'phaser';
import { PreviewScript, PreviewCtx } from '../../../ui/AbilityPreview';
import { BaseAvatar } from '../../../elements/kits/ElementVisuals';
import { distToSegment } from '../../../elements/kits/LightStunts';
import { LIGHT, LightAura, LightAvatar, LightFx, mixColor } from '../../../elements/kits/LightVisuals';

/**
 * Light's showcases.
 *
 * Light is the one element whose caster is never standing still, so almost every loop here runs
 * a small copy of the kit's own car integrator — the same 175 px/s² straightaway gain, the same
 * 3600 px/s² corner brake, the same 2.6π→1.1π turn rate — and paints the lance with the kit's
 * own `LightFx.drawLance`. Retuning the car in `LightKit` changes what these loops look like,
 * which is the point.
 *
 * Containment: every script sets `bodyTexture: ''` so the harness stages no body of its own,
 * adds one it can drive, and re-drives the rig from a frame hook (which runs after the
 * harness's pass). Anything built inside `ctx.at` / `ctx.onFrame` goes through `ctx.capture`.
 */

// ── The car ───────────────────────────────────────────────────────────

const CAR_MAX_SPEED = 620;
const CAR_MIN_COAST = 160;
const CAR_ACCEL_RATE = 175;
const CAR_TURN_BRAKE_RATE = 3600;
const CAR_BASE_TURN_RATE = Math.PI * 2.6;
const CAR_FAST_TURN_RATE = Math.PI * 1.1;
const STRAIGHT_THRESHOLD = 0.4;
const BOOST_TARGET_SPEED = CAR_MAX_SPEED / 3;

interface Car {
  x: number; y: number; angle: number; speed: number;
  boostUntil: number;
  /** 0–1 against whatever ceiling this loop is running. */
  ratio: number;
  maxSpeed: number;
  brakeMult: number;
  accelMult: number;
  enhanced: boolean;
  /** Height off the floor, px. The whole fighter is drawn that much higher. */
  lift: number;
}

/**
 * A car driving a lap of the box, with the rig, the lance layer and the real integrator.
 *
 * `aim` is where the cursor would be — the loop steers toward it every frame, so the meter
 * fills on the long sides and dumps in the corners exactly as it does in a match.
 */
function drive(
  ctx: PreviewCtx,
  o: { maxSpeed?: number; brakeMult?: number; accelMult?: number; startAngle?: number },
): { car: Car; av: BaseAvatar; fx: LightFx; air: Phaser.GameObjects.Graphics; ground: Phaser.GameObjects.Graphics } {
  const fx = ctx.capture(() => new LightFx(ctx.scene, ctx.tint).setSink(ctx.sink));
  const ground = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
  const air = ctx.adopt(ctx.scene.add.graphics().setDepth(10));
  const car: Car = {
    x: ctx.cx, y: ctx.cy, angle: o.startAngle ?? 0, speed: CAR_MIN_COAST,
    boostUntil: 0, ratio: 0,
    maxSpeed: o.maxSpeed ?? CAR_MAX_SPEED,
    brakeMult: o.brakeMult ?? 1,
    accelMult: o.accelMult ?? 1,
    enhanced: false,
    lift: 0,
  };

  // The fighter is a half-scale sprite while driving, with the rig drawn around it.
  if (ctx.scene.textures.exists('elem-light')) {
    const body = ctx.adopt(ctx.scene.add.image(ctx.cx, ctx.cy, 'elem-light').setDepth(5).setScale(0.5));
    ctx.onFrame(() => body.setPosition(car.x, car.y - car.lift));
  }
  const av = ctx.useAvatar(() => new LightAvatar(ctx.scene, ctx.tint, 'player'));
  const lv = av instanceof LightAvatar ? av : null;
  ctx.onFrame((dt) => {
    av.setFacing(car.angle);
    lv?.setSpeed(car.ratio);
    lv?.setHold('ride', car.angle);
    av.update(dt, car.x, car.y - car.lift, 1);
  });
  return { car, av, fx, air, ground };
}

/** One integrator step, run from a frame hook. Mirrors `LightKit.stepCar`. */
function stepCar(car: Car, desired: number, dt: number, elapsed: number): void {
  const dtS = dt / 1000;
  const diff = Phaser.Math.Angle.Wrap(desired - car.angle);
  const absDiff = Math.abs(diff);
  const speedRatio = car.speed / car.maxSpeed;
  const turnRate = CAR_BASE_TURN_RATE - (CAR_BASE_TURN_RATE - CAR_FAST_TURN_RATE) * speedRatio;
  car.angle += Phaser.Math.Clamp(diff, -turnRate * dtS, turnRate * dtS);
  if (absDiff < STRAIGHT_THRESHOLD) {
    car.speed = Math.min(car.maxSpeed, car.speed + CAR_ACCEL_RATE * car.accelMult * dtS);
  } else {
    car.speed = Math.max(CAR_MIN_COAST, car.speed - CAR_TURN_BRAKE_RATE * car.brakeMult * dtS * (absDiff / Math.PI));
  }
  if (elapsed < car.boostUntil) car.speed = Math.max(car.speed, BOOST_TARGET_SPEED);
  car.speed = Phaser.Math.Clamp(car.speed, 0, car.maxSpeed);
  car.x += Math.cos(car.angle) * car.speed * dtS;
  car.y += Math.sin(car.angle) * car.speed * dtS;
  car.ratio = car.speed / car.maxSpeed;
}

/** The lap the loop steers around: an oval that gives real straights and real corners. */
function lapPoint(ctx: PreviewCtx, elapsed: number, period = 4200): { x: number; y: number } {
  const a = (elapsed / period) * Math.PI * 2;
  return { x: ctx.w * 0.5 + Math.cos(a) * ctx.w * 0.3, y: ctx.cy + Math.sin(a) * ctx.h * 0.22 };
}

function dummy(ctx: PreviewCtx, x: number, y: number, scale = 1): void {
  ctx.capture(() => {
    const g = ctx.scene.add.graphics().setDepth(4);
    g.fillStyle(0x2b2f3d, 1); g.fillCircle(x, y, 17 * scale);
    g.fillStyle(0x3c4254, 1); g.fillCircle(x, y, 13 * scale);
    g.fillStyle(0x8e97ad, 0.9);
    g.fillCircle(x - 5 * scale, y - 4 * scale, 3.2 * scale);
    g.fillCircle(x + 5 * scale, y - 4 * scale, 3.2 * scale);
    return g;
  });
}

function float(ctx: PreviewCtx, x: number, y: number, text: string, color: string, size = 11): void {
  const t = ctx.adopt(ctx.scene.add.text(x, y, text, {
    fontSize: `${size}px`, fontFamily: 'Arial Black', color,
  }).setOrigin(0.5).setDepth(14));
  ctx.scene.tweens.add({ targets: t, y: y - 16, alpha: 0, duration: 900 });
}

function label(ctx: PreviewCtx, x: number, y: number, color: string, size = 11): Phaser.GameObjects.Text {
  return ctx.adopt(ctx.scene.add.text(x, y, '', {
    fontSize: `${size}px`, fontFamily: 'Arial Black', color,
  }).setOrigin(0.5).setDepth(14));
}

/** The acceleration bar the kit puts under the health bars, restaged inside the box. */
function accelBar(ctx: PreviewCtx, car: Car): void {
  const w = 150, h = 7;
  const x = ctx.w * 0.5 - w / 2, y = 9;
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(13));
  ctx.onFrame(() => {
    g.clear();
    g.fillStyle(ctx.tint(LIGHT.shade), 0.9);
    g.fillRect(x - 2, y - 2, w + 4, h + 4);
    g.lineStyle(1.5, ctx.tint(LIGHT.steel), 1);
    g.strokeRect(x - 2, y - 2, w + 4, h + 4);
    g.fillStyle(ctx.tint(mixColor(LIGHT.pale, LIGHT.red, car.ratio)), 1);
    g.fillRect(x, y, w * Phaser.Math.Clamp(car.ratio, 0, 1), h);
  });
}

/** Contact damage on the lance tip, at the kit's own formula and 250ms per-target lockout. */
function lanceContact(
  ctx: PreviewCtx, car: Car, fx: LightFx, targets: { x: number; y: number }[], phased = false,
): void {
  const last = new Map<number, number>();
  ctx.onFrame((_dt, elapsed) => {
    const dist = car.enhanced ? 44 : 34;
    const lx = car.x + Math.cos(car.angle) * dist, ly = car.y + Math.sin(car.angle) * dist;
    targets.forEach((t, i) => {
      if (Phaser.Math.Distance.Between(lx, ly, t.x, t.y) > 30) return;
      if (elapsed - (last.get(i) ?? -9999) < 250) return;
      last.set(i, elapsed);
      const dmg = 6 + Math.round(100 * car.ratio * car.ratio);
      const col = mixColor(LIGHT.pale, LIGHT.red, car.ratio);
      // Every hit costs speed: 40% of it, or 10% off a foe with three stacks of phase.
      car.speed = Math.max(CAR_MIN_COAST, car.speed * (phased ? 0.9 : 0.6));
      fx.flare(t.x, t.y, 0.5 + car.ratio * 0.9, 11, col);
      fx.shards(t.x, t.y, 3 + Math.round(car.ratio * 7), {
        speed: 140 + car.ratio * 300, angle: car.angle, spread: 1.1,
        size: 10 + car.ratio * 12, color: col, depth: 10,
      });
      float(ctx, t.x, t.y - 24, `${dmg}`, car.ratio > 0.6 ? '#ff4422' : '#fff4a8', 12 + Math.round(car.ratio * 5));
    });
  });
}

// ══ CLICK — Light Lance ═══════════════════════════════════════════════

export const lightLance: PreviewScript = {
  duration: 8400,
  scale: 0.8,
  bodyTexture: '',
  caption: 'Click — sun blasts phase a foe, then hold to drive through them: each stack saves you speed',
  run(ctx) {
    const { car, fx, air } = drive(ctx, {});
    accelBar(ctx, car);
    const marks = [
      { x: ctx.w * 0.5 + ctx.w * 0.3, y: ctx.cy },
      { x: ctx.w * 0.5 - ctx.w * 0.3, y: ctx.cy },
    ];
    for (const m of marks) dummy(ctx, m.x, m.y, 0.9);
    lanceContact(ctx, car, fx, marks, true);
    // Blasts on the way round, each one leaving a stack of phase on whoever it finds.
    const shots: { x: number; y: number; a: number; trail: { x: number; y: number }[] }[] = [];
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    ctx.onFrame((dt, elapsed) => {
      g.clear();
      for (let i = shots.length - 1; i >= 0; i--) {
        const p = shots[i];
        p.x += Math.cos(p.a) * 680 * dt / 1000; p.y += Math.sin(p.a) * 680 * dt / 1000;
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 13) p.trail.shift();
        LightFx.drawSunTrail(g, ctx.tint, p.trail, elapsed / 1000);
        const hit = marks.find((m) => Phaser.Math.Distance.Between(p.x, p.y, m.x, m.y) < 24);
        if (hit) {
          fx.ring(hit.x, hit.y, 40, 14, LIGHT.pale, 300, 3, 8);
          float(ctx, hit.x, hit.y - 24, '6', '#fff4a8', 12);
        }
        if (hit || p.x < -40 || p.x > ctx.w + 40 || p.y < -40 || p.y > ctx.h + 40) shots.splice(i, 1);
      }
    });
    for (const at of [500, 950, 1400, 4300, 4750]) {
      ctx.at(at, () => {
        const m = marks[at < 3000 ? 0 : 1];
        shots.push({ x: car.x, y: car.y, a: Math.atan2(m.y - car.y, m.x - car.x), trail: [] });
        fx.flare(car.x, car.y, 0.55, 11, LIGHT.gold);
      });
    }
    ctx.onFrame((dt, elapsed) => {
      const aim = lapPoint(ctx, elapsed + 700);
      stepCar(car, Math.atan2(aim.y - car.y, aim.x - car.x), dt, elapsed);
      air.clear();
      LightFx.drawLance(air, ctx.tint, car.x, car.y, car.angle, car.ratio, elapsed / 1000, false);
    });
  },
};

export const lightLanceUpgraded: PreviewScript = {
  duration: 9000,
  scale: 0.8,
  bodyTexture: '',
  caption: 'Redline — the meter doubles to 1240 px/s, and past 3/4 a wall is 50 damage',
  run(ctx) {
    const { car, fx, air } = drive(ctx, { maxSpeed: CAR_MAX_SPEED * 2 });
    accelBar(ctx, car);
    const readout = label(ctx, ctx.w * 0.5, 26, '#ff3333', 10);

    // The danger vignette: the four screen edges tinting past 75% of the doubled meter.
    const vig = ctx.adopt(ctx.scene.add.graphics().setDepth(12));
    ctx.onFrame(() => {
      const a = car.ratio > 0.75 ? ((car.ratio - 0.75) / 0.25) * 0.4 : 0;
      vig.clear();
      readout.setText(a > 0 ? '⚠ REDLINE — walls now deal 50' : '');
      if (a <= 0) return;
      vig.fillStyle(ctx.tint(LIGHT.red), a);
      const t = 18;
      vig.fillRect(0, 0, ctx.w, t);
      vig.fillRect(0, ctx.h - t, ctx.w, t);
      vig.fillRect(0, 0, t, ctx.h);
      vig.fillRect(ctx.w - t, 0, t, ctx.h);
    });

    // A long straight to build on, then a wall at the end of it.
    let crashed = false;
    ctx.onFrame((dt, elapsed) => {
      const aim = { x: ctx.w + 400, y: ctx.cy };
      stepCar(car, Math.atan2(aim.y - car.y, aim.x - car.x), dt, elapsed);
      if (!crashed && car.x > ctx.w - 26) {
        crashed = true;
        if (car.ratio > 0.75) {
          fx.boom(car.x, car.y, 78, { color: LIGHT.red, shards: 12 });
          float(ctx, car.x - 60, car.y - 34, '💥 WALL CRASH −50', '#ff3333', 12);
        }
        car.speed = 0;
      }
      air.clear();
      LightFx.drawLance(air, ctx.tint, car.x, car.y, car.angle, car.ratio, elapsed / 1000, false);
    });
  },
};

// ══ E — Blink ═════════════════════════════════════════════════════════

export const blink: PreviewScript = {
  duration: 6000,
  scale: 0.8,
  bodyTexture: '',
  caption: 'E — held still for a second to turn round, then off again with no speed lost; 2 charges, 5s each',
  run(ctx) {
    const { car, av, fx, air } = drive(ctx, {});
    accelBar(ctx, car);
    let charges = 2;
    const mag = label(ctx, ctx.w * 0.5, 26, '#88ddff', 10);
    ctx.onFrame(() => mag.setText(`⚡ ${charges}/2 charges`));

    // Steering at a fixed heading, so what the blink changes is unmistakable.
    let desired = 0;
    let held = false;
    ctx.onFrame((dt, elapsed) => {
      if (held) car.angle = Phaser.Math.Angle.RotateTo(car.angle, desired, dt * 0.004);
      else stepCar(car, desired, dt, elapsed);
      air.clear();
      LightFx.drawLance(air, ctx.tint, car.x, car.y, car.angle, car.ratio, elapsed / 1000, false);
      // Wrap rather than crash — this loop is about the corner, not the wall.
      if (car.x > ctx.w + 40) car.x = -40;
      if (car.x < -40) car.x = ctx.w + 40;
      if (car.y > ctx.h + 40) car.y = -40;
      if (car.y < -40) car.y = ctx.h + 40;
    });

    const doBlink = (delay: number, to: number): void => ctx.at(delay, () => {
      if (charges <= 0) return;
      charges--;
      ctx.at(5000, () => { charges = Math.min(2, charges + 1); });
      const before = Math.round(car.speed);
      desired = to;
      held = true;
      fx.ring(car.x, car.y, 50, 12, LIGHT.glass, 340, 3, 8);
      ctx.at(1000, () => {
        held = false;
        car.angle = to;
        fx.flare(car.x, car.y, 0.8, 11, LIGHT.sky, to);
        fx.speedLines(car.x, car.y, to, 1, 8, LIGHT.sky);
        fx.shards(car.x, car.y, 5, { speed: 260, angle: to + Math.PI, spread: 0.7, size: 13, color: LIGHT.sky, depth: 9 });
        av.play('dash', to);
        float(ctx, car.x, car.y - 30, `still ${before} px/s`, '#88ddff', 10);
      });
    });
    doBlink(1400, Math.PI * 0.72);
    doBlink(3600, -Math.PI * 0.55);
  },
};

export const blinkUpgraded: PreviewScript = {
  duration: 6600,
  scale: 0.8,
  bodyTexture: '',
  caption: 'Steam Charge — keep holding past the first second: 1.5s more buys the full launch',
  run(ctx) {
    const { car, fx, air } = drive(ctx, {});
    accelBar(ctx, car);
    const readout = label(ctx, ctx.w * 0.5, 26, '#ff6622', 10);
    let holding = false;
    let holdStart = 0;

    ctx.onFrame((dt, elapsed) => {
      if (holding) {
        // Rooted: no movement and no drain. The meter is frozen where it was.
        readout.setText(`👁️ FOCUSING  ${((elapsed - holdStart) / 1000).toFixed(1)}s / 2.5s`);
      } else {
        readout.setText('');
        stepCar(car, car.angle, dt, elapsed);
      }
      air.clear();
      LightFx.drawLance(air, ctx.tint, car.x, car.y, car.angle, car.ratio, elapsed / 1000, false);
      if (car.x > ctx.w + 40) car.x = -40;
    });

    ctx.at(1400, () => {
      holding = true;
      holdStart = 1400;
      fx.ring(car.x, car.y, 50, 12, LIGHT.glass, 340, 3, 8);
      const aura = ctx.capture(() => new LightAura(ctx.scene, ctx.tint, 'charge', 24, 4));
      let live = true;
      ctx.onFrame((dt, elapsed) => {
        if (!live) return;
        aura.setIntensity(Phaser.Math.Clamp((elapsed - holdStart - 1000) / 1500, 0, 1));
        aura.setAngle(car.angle);
        aura.update(dt, car.x, car.y, 1);
        // Steam every 130ms, reddening with the hold.
      });
      for (let i = 1; i <= 11; i++) {
        ctx.at(1000 + i * 130, () => fx.steam(car.x + Phaser.Math.Between(-6, 6), car.y - 16,
          Phaser.Math.Clamp((i * 130) / 1500, 0, 1)));
      }
      ctx.at(2500, () => {
        live = false;
        aura.destroy();
        holding = false;
        car.boostUntil = 3900 + 1600;   // a full hold buys the maximum 1600ms window
        car.speed = Math.min(car.maxSpeed, car.speed + 80);
        fx.flare(car.x, car.y, 1.8, 11, LIGHT.sky, car.angle);
        fx.speedLines(car.x, car.y, car.angle, 1.8, 8, LIGHT.sky);
        fx.boom(car.x, car.y, 110, { color: LIGHT.red, shards: 15, mark: false });
        float(ctx, car.x, car.y - 34, '🔥 STEAM RELEASE — 1.6s boost', '#ff6622', 11);
      });
    });
  },
};

// ══ R — Prism Ramp ════════════════════════════════════════════════════

/** One jump, as the kit runs it: lift, the free speed up there, and the blast on the way down. */
interface Jump { from: number; until: number; tricks: number; perfect: boolean; bombs: number }

/**
 * A straight run over a ramp in the middle of the box, on a loop: the shared stage for R, R+, F
 * and F+. `onAir` runs every frame of the jump; `slamAt` cuts it short, as R does in the air (R+).
 */
function jumpRun(ctx: PreviewCtx, o: {
  slamAt?: number;
  onAir?: (j: Jump, elapsed: number) => void;
  onLand?: (j: Jump, dmg: number, elapsed: number) => void;
}) {
  const stage = drive(ctx, {});
  const { car, fx, air, ground } = stage;
  accelBar(ctx, car);
  car.x = -20; car.speed = 330;
  const ramp = { x: ctx.w * 0.3, y: ctx.cy };
  const foe = { x: ctx.w * 0.76, y: ctx.cy - 20 };
  dummy(ctx, foe.x, foe.y, 0.9);
  const state: { jump: Jump | null } = { jump: null };
  let ridden = false;
  const lift = (elapsed: number): number => {
    if (!state.jump) return 0;
    const k = Phaser.Math.Clamp((elapsed - state.jump.from) / (state.jump.until - state.jump.from), 0, 1);
    return 4 * 52 * k * (1 - k);
  };
  ctx.onFrame((dt, elapsed) => {
    const t = elapsed / 1000;
    stepCar(car, 0, dt, elapsed);
    if (state.jump) {
      car.speed = Math.min(car.maxSpeed, car.speed + CAR_ACCEL_RATE * 1.4 * dt / 1000);
      o.onAir?.(state.jump, elapsed);
      const slam = o.slamAt !== undefined && elapsed - state.jump.from >= o.slamAt;
      if (elapsed >= state.jump.until || slam) {
        const j = state.jump;
        state.jump = null;
        const r = (80 + 45 * car.ratio) * (j.perfect ? 1.5 : 1);
        const dmg = Math.round((15 + 45 * car.ratio) * (j.perfect ? 1.8 : 1));
        fx.boom(car.x, car.y, r, { color: j.perfect ? LIGHT.ember : LIGHT.gold, shards: j.perfect ? 18 : 11 });
        if (Phaser.Math.Distance.Between(car.x, car.y, foe.x, foe.y) <= r) float(ctx, foe.x, foe.y - 24, `${dmg}`, '#ffdd44', 16);
        o.onLand?.(j, dmg, elapsed);
      }
    } else if (!ridden && Math.abs(car.x - ramp.x) < 46) {
      ridden = true;
      state.jump = { from: elapsed, until: elapsed + 900 + 500 * car.ratio, tricks: 0, perfect: false, bombs: 0 };
      fx.boom(ramp.x, ramp.y, 60, { color: LIGHT.cyan, shards: 8, mark: false });
    }
    if (car.x > ctx.w + 60) { car.x = -40; car.speed = 330; ridden = false; }
    ground.clear();
    LightFx.drawRamp(ground, ctx.tint, ramp.x, ramp.y, 0, t);
    air.clear();
    const up = car.lift = lift(elapsed);
    if (state.jump) {
      const k = (elapsed - state.jump.from) / (state.jump.until - state.jump.from);
      LightFx.drawAirtime(ground, ctx.tint, car.x, car.y, up, k, 80 + 45 * car.ratio);
      LightFx.drawCharge(air, ctx.tint, car.x, car.y - up, k, t);
    }
    LightFx.drawLance(air, ctx.tint, car.x, car.y - up, car.angle, car.ratio, t, false);
  });
  return { ...stage, foe };
}

export const prismRamp: PreviewScript = {
  duration: 6400,
  scale: 0.72,
  bodyTexture: '',
  caption: 'R — off the ramp and into the air: free speed, nothing on the floor can touch you, and a blast where you land',
  run(ctx) { jumpRun(ctx, {}); },
};

export const prismRampUpgraded: PreviewScript = {
  duration: 6400,
  scale: 0.72,
  bodyTexture: '',
  caption: 'Solar Bombs — 18 damage each, one every half second in the air; R again slams you straight down',
  run(ctx) {
    const bombs: { x: number; y: number; at: number }[] = [];
    const { car, fx, foe } = jumpRun(ctx, {
      slamAt: 860,
      onAir: (j, elapsed) => {
        if (elapsed - j.from < 200 + j.bombs * 500) return;
        j.bombs++;
        bombs.push({ x: car.x, y: car.y, at: elapsed + 420 });
      },
      onLand: () => float(ctx, car.x, car.y - 40, 'R — slam', '#ffaa22', 11),
    });
    const under = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
    const over = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    ctx.onFrame((_dt, elapsed) => {
      under.clear(); over.clear();
      for (let i = bombs.length - 1; i >= 0; i--) {
        const b = bombs[i];
        if (elapsed >= b.at) {
          bombs.splice(i, 1);
          fx.boom(b.x, b.y, 72, { color: LIGHT.gold, shards: 8 });
          if (Phaser.Math.Distance.Between(b.x, b.y, foe.x, foe.y) <= 72) float(ctx, foe.x, foe.y - 24, '18', '#ffdd44', 13);
          continue;
        }
        const k = Phaser.Math.Clamp(1 - (b.at - elapsed) / 420, 0, 1);
        LightFx.drawSolarBombMark(under, ctx.tint, b.x, b.y, 72, k);
        LightFx.drawSolarBomb(over, ctx.tint, b.x, b.y - 46 * (1 - k * k), elapsed / 1000);
      }
    });
  },
};

// ══ F — Light Trick ═══════════════════════════════════════════════════

/** Photons chasing the car at the kit's own speeds, hitting the dummy on the way. */
function photonField(ctx: PreviewCtx, car: Car, fx: LightFx, foe: { x: number; y: number }): (orange: boolean) => void {
  const list: { x: number; y: number; vx: number; vy: number; born: number; orange: boolean; hitAt: number; trail: { x: number; y: number }[] }[] = [];
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(11));
  let now = 0;
  ctx.onFrame((dt, elapsed) => {
    now = elapsed;
    const s = dt / 1000;
    g.clear();
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      const dx = car.x - p.x, dy = car.y - p.y, d = Math.hypot(dx, dy) || 1;
      const v = p.orange ? 470 : 300;
      if (elapsed - p.born > 700) {
        p.vx += (dx / d * v - p.vx) * Math.min(1, s * 5);
        p.vy += (dy / d * v - p.vy) * Math.min(1, s * 5);
        if (d < 26) {
          car.speed = Math.min(car.maxSpeed, car.speed + (p.orange ? 70 : 45));
          fx.ring(car.x, car.y, 34, 10, p.orange ? LIGHT.ember : LIGHT.gold, 260, 3, 8);
          list.splice(i, 1);
          continue;
        }
      } else { p.vx *= 1 - s * 2.2; p.vy *= 1 - s * 2.2; }
      p.x += p.vx * s; p.y += p.vy * s;
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 9) p.trail.shift();
      if (elapsed >= p.hitAt && Phaser.Math.Distance.Between(p.x, p.y, foe.x, foe.y) < 27) {
        p.hitAt = elapsed + 450;
        float(ctx, foe.x + Phaser.Math.Between(-14, 14), foe.y - 24, p.orange ? '12' : '6', p.orange ? '#ff8800' : '#fff4a8', 12);
        fx.shards(p.x, p.y, 4, { speed: 200, size: 11, color: LIGHT.pale, depth: 10 });
      }
      LightFx.drawPhoton(g, ctx.tint, p.x, p.y, p.trail, p.orange, elapsed / 1000 + i);
    }
  });
  return (orange) => {
    for (let i = 0; i < 3; i++) {
      const a = 0.6 + (i / 3) * Math.PI * 2;
      list.push({ x: car.x, y: car.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, born: now, orange, hitAt: 0, trail: [] });
    }
  };
}

function trickScript(perfect: boolean): PreviewScript {
  return {
    duration: 7600,
    scale: 0.72,
    bodyTexture: '',
    caption: perfect
      ? 'Perfect Landing — a second trick as you touch down: a far bigger blast, 3 orange photons, +200 speed'
      : 'F — a trick off the ramp: +80 speed and 3 photons that chase you, hitting whatever is in between',
    run(ctx) {
      let summon: (orange: boolean) => void = () => {};
      const { car, av, fx, foe } = jumpRun(ctx, {
        onAir: (j, elapsed) => {
          if (j.tricks === 0 && elapsed - j.from > 260) {
            j.tricks = 1;
            car.speed = Math.min(car.maxSpeed, car.speed + 80);
            av.play('clap');
            fx.ring(car.x, car.y - 40, 10, 60, LIGHT.pale, 320, 4, 8);
            summon(false);
          } else if (perfect && j.tricks === 1 && j.until - elapsed < 120) {
            j.tricks = 2;
            j.perfect = true;
            av.play('clap');
          }
        },
        onLand: (j) => {
          if (!j.perfect) return;
          car.speed = Math.min(car.maxSpeed, car.speed + 200);
          fx.speedLines(car.x, car.y, 0, 1.8, 8, LIGHT.ember);
          summon(true);
        },
      });
      summon = photonField(ctx, car, fx, foe);
    },
  };
}

export const lightTrick = trickScript(false);
export const lightTrickUpgraded = trickScript(true);

// ══ Q — Supernova ═════════════════════════════════════════════════════

/** The kit's bounce in a small box, slowed to fit it. Q+ leaves every third dash as a rail, then rides one. */
function supernovaScript(rails: boolean): PreviewScript {
  return {
    duration: rails ? 8800 : 6400,
    scale: 0.6,
    bodyTexture: '',
    caption: rails
      ? 'Light Rail — every third dash leaves a rail; stay on one and it fires you into the wall for 40, speed intact'
      : 'Q — all your speed at once: bouncing off every wall, 6 damage to whatever you pass through',
    run(ctx) {
      const { car, fx, ground, air } = drive(ctx, {});
      accelBar(ctx, car);
      car.speed = 520;
      const star = ctx.adopt(ctx.scene.add.graphics().setDepth(4.5));
      const foe = { x: ctx.w * 0.62, y: ctx.cy - ctx.h * 0.12 };
      dummy(ctx, foe.x, foe.y, 0.9);
      const START = 900, END = rails ? 4300 : 5400, V = 1050;
      const lanes: { x1: number; y1: number; x2: number; y2: number }[] = [];
      const trail: { x: number; y: number }[] = [];
      let on = false, over = false, dx = 0.8, dy = 0.6, dashes = 0, fromX = 0, fromY = 0, hitAt = 0, slammed = false, ride = 0;
      ctx.onFrame((dt, elapsed) => {
        const s = dt / 1000, t = elapsed / 1000;
        star.clear(); air.clear(); ground.clear();
        for (const r of lanes) LightFx.drawRail(ground, ctx.tint, r.x1, r.y1, r.x2, r.y2, 26, 1, t, r.x1);
        if (!on && !over) {
          stepCar(car, 0, dt, elapsed);
          if (elapsed >= START) {
            on = true; fromX = car.x; fromY = car.y;
            fx.flare(car.x, car.y, 1.5, 12, LIGHT.white);
            fx.ring(car.x, car.y, 10, 96, LIGHT.gold, 360, 5, 9);
          }
        } else if (on) {
          const px = car.x, py = car.y;
          car.x += dx * V * s; car.y += dy * V * s;
          car.angle = Math.atan2(dy, dx); car.speed = 0; car.ratio = 0;
          const hitX = car.x < 24 || car.x > ctx.w - 24, hitY = car.y < 24 || car.y > ctx.h - 24;
          if (hitX) dx = car.x < 24 ? Math.abs(dx) : -Math.abs(dx);
          if (hitY) dy = car.y < 24 ? Math.abs(dy) : -Math.abs(dy);
          car.x = Phaser.Math.Clamp(car.x, 24, ctx.w - 24); car.y = Phaser.Math.Clamp(car.y, 24, ctx.h - 24);
          if (hitX || hitY) {
            dashes++;
            fx.ring(car.x, car.y, 8, 46, LIGHT.gold, 240, 4, 8);
            if (rails && dashes % 3 === 0) lanes.push({ x1: fromX, y1: fromY, x2: car.x, y2: car.y });
            fromX = car.x; fromY = car.y;
          }
          if (elapsed >= hitAt && distToSegment(foe.x, foe.y, px, py, car.x, car.y) < 44) {
            hitAt = elapsed + 200;
            fx.flare(foe.x, foe.y, 0.6, 11, LIGHT.pale);
            float(ctx, foe.x, foe.y - 24, '6', '#fff4a8', 13);
          }
          trail.push({ x: car.x, y: car.y });
          if (trail.length > 26) trail.shift();
          LightFx.drawNovaStar(star, ctx.tint, car.x, car.y, trail, Phaser.Math.Clamp((END - elapsed) / (END - START), 0, 1), t);
          if (elapsed >= END) { on = false; over = true; fx.flare(car.x, car.y, 0.9); }
        } else if (rails && lanes.length > 0) {
          // Back on the newest rail: speed builds, it takes hold, and the wall gets the rest.
          const r = lanes[lanes.length - 1];
          const len = Math.hypot(r.x2 - r.x1, r.y2 - r.y1) || 1;
          if (!slammed) {
            ride += (ride < len * 0.45 ? 210 : V) * s;
            const k = Math.min(1, ride / len);
            car.x = r.x1 + (r.x2 - r.x1) * k; car.y = r.y1 + (r.y2 - r.y1) * k;
            car.angle = Math.atan2(r.y2 - r.y1, r.x2 - r.x1);
            car.speed = Math.min(car.maxSpeed, car.speed + 415 * s);
            car.ratio = car.speed / car.maxSpeed;
            if (k >= 1) {
              slammed = true;
              fx.boom(car.x, car.y, 110, { color: LIGHT.amber, shards: 16 });
              float(ctx, car.x, car.y - 34, `40 — still ${Math.round(car.speed)} px/s`, '#ffaa22', 12);
            }
          } else car.angle = Math.atan2(ctx.cy - car.y, ctx.cx - car.x);
          LightFx.drawLance(air, ctx.tint, car.x, car.y, car.angle, car.ratio, t, false);
        }
      });
    },
  };
}

export const supernova = supernovaScript(false);
export const supernovaUpgraded = supernovaScript(true);

// ══ Passive ═══════════════════════════════════════════════════════════

export const passiveAccelMeter: PreviewScript = {
  duration: 9000,
  scale: 0.8,
  bodyTexture: '',
  caption: '+175 px/s² on the straights, −3600 in the corners — and the lance is worth 6 to 106',
  run(ctx) {
    const { car, air } = drive(ctx, {});
    accelBar(ctx, car);
    const readout = label(ctx, ctx.w * 0.5, 26, '#fff4a8', 10);
    ctx.onFrame((dt, elapsed) => {
      const aim = lapPoint(ctx, elapsed + 700, 5200);
      const desired = Math.atan2(aim.y - car.y, aim.x - car.x);
      const absDiff = Math.abs(Phaser.Math.Angle.Wrap(desired - car.angle));
      stepCar(car, desired, dt, elapsed);
      air.clear();
      LightFx.drawLance(air, ctx.tint, car.x, car.y, car.angle, car.ratio, elapsed / 1000, false);
      readout.setText(
        `${Math.round(car.speed)} px/s   —   ${absDiff < STRAIGHT_THRESHOLD ? 'STRAIGHT +175' : 'CORNER −3600'}`
        + `   —   lance ${6 + Math.round(100 * car.ratio * car.ratio)}`,
      );
    });
  },
};

// ══ Perk — Flicker ════════════════════════════════════════════════════

export const perkFlicker: PreviewScript = {
  duration: 6600,
  scale: 0.88,
  bodyTexture: '',
  caption: 'Flicker — 3 charges on 3s, and the spot you left flares for 12 in 62px',
  run(ctx) {
    const { car, av, fx, air, ground } = drive(ctx, {});
    accelBar(ctx, car);
    dummy(ctx, ctx.w * 0.42, ctx.cy, 0.9);
    let charges = 3;
    const mag = label(ctx, ctx.w * 0.5, 26, '#fff4a8', 10);
    ctx.onFrame(() => mag.setText(`🕯️ ${charges}/3 charges  (3s each)`));

    // Afterimages: a hollow wedge of the car you were, tightening as its fuse runs down.
    const ghosts: { x: number; y: number; angle: number; born: number }[] = [];
    let desired = 0;
    ctx.onFrame((dt, elapsed) => {
      stepCar(car, desired, dt, elapsed);
      air.clear();
      LightFx.drawLance(air, ctx.tint, car.x, car.y, car.angle, car.ratio, elapsed / 1000, false);
      ground.clear();
      for (let i = ghosts.length - 1; i >= 0; i--) {
        const gh = ghosts[i];
        const k = Phaser.Math.Clamp((elapsed - gh.born) / 400, 0, 1);
        if (k >= 1) {
          ghosts.splice(i, 1);
          fx.flash(gh.x, gh.y, 31, 9, LIGHT.pale);
          fx.ring(gh.x, gh.y, 8, 62, LIGHT.glow, 300, 4, 8);
          fx.sparkle(gh.x, gh.y, 6, 50, 11, LIGHT.glow);
          float(ctx, gh.x, gh.y - 24, '12', '#ffffcc', 13);
          continue;
        }
        const cos = Math.cos(gh.angle), sin = Math.sin(gh.angle);
        const len = 18 * (1 - k * 0.35), wid = 10 * (1 - k * 0.35);
        ground.lineStyle(1.5 + k * 2, ctx.tint(LIGHT.pale), 0.35 + 0.5 * k);
        ground.beginPath();
        ground.moveTo(gh.x + cos * len, gh.y + sin * len);
        ground.lineTo(gh.x - cos * len * 0.7 - sin * wid, gh.y - sin * len * 0.7 + cos * wid);
        ground.lineTo(gh.x - cos * len * 0.7 + sin * wid, gh.y - sin * len * 0.7 - cos * wid);
        ground.closePath();
        ground.strokePath();
        ground.fillStyle(ctx.tint(LIGHT.glow), 0.15 + 0.45 * k * k);
        ground.fillCircle(gh.x, gh.y, 3 + 7 * k * k);
        ground.lineStyle(1, ctx.tint(LIGHT.glow), 0.5 * (1 - k));
        ground.strokeCircle(gh.x, gh.y, 62 * (1 - k * 0.75));
      }
      if (car.x > ctx.w + 40) car.x = -40;
    });

    // Blinking *away* is what puts the flare on somebody — the ghost is at the departure point.
    const doBlink = (delay: number, to: number): void => ctx.at(delay, () => {
      if (charges <= 0) return;
      charges--;
      ctx.at(3000, () => { charges = Math.min(3, charges + 1); });
      ghosts.push({ x: car.x, y: car.y, angle: car.angle, born: delay });
      desired = to;
      car.angle = to;
      fx.flare(car.x, car.y, 0.8, 11, LIGHT.sky, to);
      fx.speedLines(car.x, car.y, to, 1, 8, LIGHT.sky);
      av.play('dash', to);
    });
    doBlink(1600, -0.5);
    doBlink(3000, 0.5);
    doBlink(4400, -0.2);
  },
};

// ══ Mastery ═══════════════════════════════════════════════════════════

export const masteryUnstoppable: PreviewScript = {
  duration: 9000,
  scale: 0.8,
  bodyTexture: '',
  caption: 'Unstoppable — corners cost 35% of the usual speed, and no slow or stun sticks',
  run(ctx) {
    const { car, av, fx, air } = drive(ctx, { brakeMult: 0.35 });
    av.setMastered(true);
    accelBar(ctx, car);
    const readout = label(ctx, ctx.w * 0.5, 26, '#ffaa22', 10);

    // A stock car on the same lap, shown as a ghost bar, so the difference is a comparison.
    const stock: Car = { ...car, x: car.x, y: car.y, brakeMult: 1 };
    const stockBar = ctx.adopt(ctx.scene.add.graphics().setDepth(13));
    ctx.onFrame((dt, elapsed) => {
      const aim = lapPoint(ctx, elapsed + 700, 4200);
      stepCar(car, Math.atan2(aim.y - car.y, aim.x - car.x), dt, elapsed);
      stepCar(stock, Math.atan2(aim.y - stock.y, aim.x - stock.x), dt, elapsed);
      air.clear();
      LightFx.drawLance(air, ctx.tint, car.x, car.y, car.angle, car.ratio, elapsed / 1000, false);
      stockBar.clear();
      stockBar.fillStyle(ctx.tint(LIGHT.steel), 0.85);
      stockBar.fillRect(ctx.w * 0.5 - 75, 19, 150 * Phaser.Math.Clamp(stock.ratio, 0, 1), 3);
      readout.setText(`mastered ${Math.round(car.speed)} px/s   vs   stock ${Math.round(stock.speed)} px/s`);
    });

    for (const d of [1800, 4200, 6600]) {
      ctx.at(d, () => {
        fx.ring(car.x, car.y, 10, 46, LIGHT.amber, 320, 3, 8);
        float(ctx, car.x, car.y - 30, 'SLOW IGNORED', '#ffaa22', 10);
      });
    }
  },
};

export const masteryKillerKebab: PreviewScript = {
  duration: 9000,
  scale: 0.8,
  bodyTexture: '',
  caption: 'Killer Kebab — spear up to 3 and ram a wall with them; they drag on your speed until you do',
  run(ctx) {
    const { car, av, fx, air } = drive(ctx, {});
    av.setMastered(true);
    accelBar(ctx, car);
    const riders: { x: number; y: number; on: boolean }[] = [
      { x: ctx.w * 0.34, y: ctx.cy - 6, on: false },
      { x: ctx.w * 0.52, y: ctx.cy + 4, on: false },
      { x: ctx.w * 0.68, y: ctx.cy - 3, on: false },
    ];
    const rg = ctx.adopt(ctx.scene.add.graphics().setDepth(6));
    let slammed = false;

    ctx.at(300, () => {
      car.enhanced = true;
      av.play('flex');
      fx.flare(car.x, car.y, 1.1, 12, LIGHT.amber, car.angle);
      fx.ring(car.x, car.y, 14, 62, LIGHT.amber, 420, 5, 9);
      fx.shards(car.x, car.y, 8, { speed: 220, size: 15, color: LIGHT.amber, depth: 11 });
      float(ctx, car.x, car.y - 40, '🍢 KILLER KEBAB', '#ffaa22', 12);
      const aura = ctx.capture(() => new LightAura(ctx.scene, ctx.tint, 'kebab', 28, 4));
      let live = true;
      ctx.onFrame((dt) => {
        if (!live) return;
        aura.setAngle(car.angle);
        aura.update(dt, car.x, car.y, 1);
      });
      // The window is 5s; after it the lance goes back to hitting rather than impaling.
      ctx.at(5000, () => { live = false; aura.destroy(); car.enhanced = false; });
    });

    ctx.onFrame((dt, elapsed) => {
      stepCar(car, slammed ? Math.PI : 0, dt, elapsed);
      const load = riders.filter((r) => r.on).length;
      if (load > 0) car.speed = Math.max(CAR_MIN_COAST, car.speed - (240 + 60 * (load - 1)) * dt / 1000);
      air.clear();
      LightFx.drawLance(air, ctx.tint, car.x, car.y, car.angle, car.ratio, elapsed / 1000, car.enhanced);
      rg.clear();

      // A stab during the window impales instead of damaging.
      const lx = car.x + Math.cos(car.angle) * 44, ly = car.y + Math.sin(car.angle) * 44;
      const carried = riders.filter((r) => r.on);
      for (const r of riders) {
        if (r.on || slammed || !car.enhanced) continue;
        if (Phaser.Math.Distance.Between(lx, ly, r.x, r.y) > 30 || carried.length >= 3) continue;
        r.on = true;
        fx.flare(r.x, r.y, 0.9, 12, LIGHT.amber);
        fx.shards(r.x, r.y, 6, { speed: 200, angle: car.angle, spread: 1.2, size: 13, color: LIGHT.amber, depth: 11 });
        float(ctx, r.x, r.y - 30, '🍢 SKEWERED', '#ffaa22', 11);
      }

      // Riders hang off the shaft nose to tail at 46 / 76 / 106px.
      const on = riders.filter((r) => r.on);
      on.forEach((r, i) => {
        const d = 46 + i * 30;
        r.x = car.x + Math.cos(car.angle) * d;
        r.y = car.y + Math.sin(car.angle) * d;
      });
      if (on.length > 0) {
        const len = 46 + (on.length - 1) * 30 + 26;
        LightFx.drawKebabShaft(air, ctx.tint, car.x, car.y, car.angle, len, car.ratio, elapsed / 1000);
      }
      for (const r of riders) {
        if (r.on) LightFx.drawSpike(air, ctx.tint, r.x, r.y, car.angle, elapsed / 1000);
        rg.fillStyle(0x2b2f3d, 1); rg.fillCircle(r.x, r.y, 15);
        rg.fillStyle(0x3c4254, 1); rg.fillCircle(r.x, r.y, 11);
        if (r.on) {
          rg.fillStyle(ctx.tint(LIGHT.hot), 0.35);
          rg.fillCircle(r.x, r.y, 9);
        }
      }

      // Ram the wall: every rider is torn off for 25 + 130 × ratio².
      if (!slammed && on.length > 0 && car.x > ctx.w - 30) {
        slammed = true;
        const dmg = 25 + Math.round(130 * car.ratio * car.ratio);
        for (const r of on) {
          fx.boom(r.x, r.y, 60 + car.ratio * 40, {
            color: mixColor(LIGHT.amber, LIGHT.red, car.ratio), shards: 8 + Math.round(car.ratio * 8), mark: false,
          });
          float(ctx, r.x, r.y - 26, `${dmg}`, '#ff6622', 15);
          r.on = false;
        }
        fx.flare(car.x, car.y, 1.3, 12, LIGHT.red, car.angle);
        fx.ring(car.x, car.y, 16, 90, LIGHT.red, 400, 5, 9);
        float(ctx, car.x - 70, car.y - 44, `💥 KEBAB SLAM ${dmg}`, '#ff6622', 12);
        car.speed = 0;
      }
    });
  },
};
