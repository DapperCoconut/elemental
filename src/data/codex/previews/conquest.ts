import Phaser from 'phaser';
import { PreviewScript, PreviewCtx } from '../../../ui/AbilityPreview';
import {
  EMO, EmotionAvatar, EmotionFx, PLAYER_SIDE_COLOR, TroopKind,
  drawArrow, drawEuphoriaCharge, drawGrandStandard, drawMusterSeals, drawOrderLine, drawRallyRing, drawTears,
  drawEmber, drawTroop, drawTroopHp,
} from '../../../elements/kits/EmotionVisuals';
import {
  drawCredit, drawDespair, drawFallen, drawForcefield, drawMendAura, drawMeteor, drawSorrow, drawThrownAxe, drawWhirl,
} from '../../../elements/kits/EmotionUpgradeVisuals';
import { MUSTER_COST, MUSTER_CREDITS } from '../../../elements/kits/EmotionMuster';

/**
 * Emotion's showcases (the element keeps the id `conquest`).
 *
 * Each loop stages the kit's own painters and `EmotionFx` bursts at the kit's numbers. Nothing
 * here runs `EmotionKit`: the timings below are its constants, replayed. Where the real thing
 * takes longer than a loop can (the six-second muster, the eight seconds of crying) the clock is
 * compressed and the caption carries the true figure.
 */

// ── Kit numbers the loops replay ───────────────────────────────────────
const STAB_REACH = 210;
const STAB_DMG = 14;
const RILE_WAVE_MS = 450;
const RILE_RING = 52;
const RISE_MS = 520;
const KNIGHT_DMG = 4;
const KNIGHT_ATK_MS = 800;
const SWING_MS = 260;
const DEPRESS_LEN = 250;
const DEPRESS_HALF = 0.52;
const DEPRESS_DMG = 8;
const EUPHORIA_CHARGE_MS = 1000;
const EUPHORIA_LEN = 320;
const EUPHORIA_DASH_MS = 240;
const EUPHORIA_DMG = 38;
const RALLY_R = 230;
const SLAM_R = 170;
const SLAM_DMG = 45;
const MUSTER: TroopKind[] = ['knight', 'knight', 'knight', 'archer', 'archer', 'barbarian'];
const BODY_R = 20;

type Pt = { x: number; y: number };
type Gfx = Phaser.GameObjects.Graphics;

// ── Staging ───────────────────────────────────────────────────────────

function fxOf(ctx: PreviewCtx): EmotionFx {
  return ctx.capture(() => new EmotionFx(ctx.scene, ctx.tint).setSink(ctx.sink));
}

/** The commander's rig, or null when a skin has replaced the character. */
function stand(ctx: PreviewCtx): EmotionAvatar | null {
  const made = ctx.useAvatar(() => new EmotionAvatar(ctx.scene, ctx.tint));
  const av = made instanceof EmotionAvatar ? made : null;
  av?.setFacing(ctx.aim);
  return av;
}

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** A damage number. */
function float(ctx: PreviewCtx, x: number, y: number, text: string, size = 11, color = 0xff5a4a): void {
  const t = ctx.adopt(ctx.scene.add.text(x, y, text, {
    fontSize: `${size}px`, fontFamily: 'Arial Black', color: hex(color), stroke: '#050506', strokeThickness: 3,
  }).setOrigin(0.5).setDepth(19));
  ctx.scene.tweens.add({ targets: t, y: y - 16, alpha: 0, duration: 800 });
}

/** The three layers the kit paints on: floor, soldiers, and over everything. */
function layers(ctx: PreviewCtx): { ground: Gfx; unit: Gfx; air: Gfx } {
  const ground = ctx.adopt(ctx.scene.add.graphics().setDepth(3.3));
  const unit = ctx.adopt(ctx.scene.add.graphics().setDepth(5.4));
  const air = ctx.adopt(ctx.scene.add.graphics().setDepth(9.2));
  ctx.onFrame(() => { ground.clear(); unit.clear(); air.clear(); });
  return { ground, unit, air };
}

interface Victim extends Pt { crying: boolean; alpha: number }

/** A training dummy that can be moved, and can be made to cry. */
function victim(ctx: PreviewCtx, start: Pt): Victim {
  const v: Victim = { ...start, crying: false, alpha: 1 };
  const body = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
  const over = ctx.adopt(ctx.scene.add.graphics().setDepth(8));
  ctx.onFrame((_dt, e) => {
    body.clear();
    over.clear();
    if (v.alpha <= 0.01) return;
    body.fillStyle(0x2b2f3d, v.alpha); body.fillCircle(v.x, v.y, BODY_R);
    body.fillStyle(0x3c4254, v.alpha); body.fillCircle(v.x, v.y, 13);
    body.fillStyle(0x8e97ad, 0.9 * v.alpha); body.fillCircle(v.x - 5, v.y - 4, 3.2); body.fillCircle(v.x + 5, v.y - 4, 3.2);
    if (v.crying) drawTears(over, v.x, v.y - 2, BODY_R * 0.95, e / 1000, 0.95);
  });
  return v;
}

interface Unit extends Pt {
  kind: TroopKind;
  born: number;
  ang: number;
  swingAt: number;
  hp: number;
  max: number;
  ecstaticUntil: number;
  enraged: boolean;
  rallied: boolean;
  held: boolean;
  gone: boolean;
  seed: number;
  moving: boolean;
  unarmed?: boolean;
}

const UNIT_HP: Record<TroopKind, number> = { knight: 30, archer: 8, barbarian: 60, paladin: 110, mage: 20 };
const UNIT_R: Record<TroopKind, number> = { knight: 10, archer: 9, barbarian: 16, paladin: 15, mage: 10 };

function unit(kind: TroopKind, at: Pt, born = -2000, seed = 1): Unit {
  return {
    ...at, kind, born, ang: 0, swingAt: -1, hp: UNIT_HP[kind], max: UNIT_HP[kind], ecstaticUntil: -1,
    enraged: false, rallied: false, held: false, gone: false, seed, moving: false,
  };
}

/** Paint a soldier the way the kit does: rising for 520ms, swinging for 260ms after `swingAt`. */
function paintUnit(ctx: PreviewCtx, g: Gfx, air: Gfx, u: Unit, e: number): void {
  if (u.gone || e < u.born) return;
  const swingMs = u.kind === 'archer' || u.kind === 'mage' ? 450 : SWING_MS;
  const swing = u.swingAt >= 0 && e - u.swingAt < swingMs ? Math.max(0.01, (e - u.swingAt) / swingMs) : 0;
  const ecstatic = e < u.ecstaticUntil;
  drawTroop(g, ctx.tint, u.kind, u.x, u.y, PLAYER_SIDE_COLOR, {
    ang: u.ang, march: u.seed + (u.moving ? e / 110 : 0), swing, birth: Math.min(1, (e - u.born) / RISE_MS),
    alpha: 1, t: e / 1000, ecstatic, enraged: u.enraged, rallied: u.rallied, held: u.held, unarmed: u.unarmed,
  });
  if (e - u.born > RISE_MS * 0.6) {
    const w = u.kind === 'barbarian' || u.kind === 'paladin' ? 30 : 18;
    drawTroopHp(air, u.x, u.y - UNIT_R[u.kind] * 2 - (u.kind === 'knight' ? 16 : 12), w,
      Math.min(u.hp, u.max) / u.max, Math.max(0, u.hp - u.max) / u.max, PLAYER_SIDE_COLOR, 0.95);
  }
}

/** Walk a point to `to` between `from` and `from + ms` into the loop. */
function walk(ctx: PreviewCtx, p: Pt & { moving?: boolean }, to: Pt, from: number, ms: number): void {
  let a: Pt | null = null;
  let done = false;
  ctx.onFrame((_dt, e) => {
    if (done || e < from) return;
    if (!a) a = { x: p.x, y: p.y };
    const k = Phaser.Math.Clamp((e - from) / ms, 0, 1);
    p.x = a.x + (to.x - a.x) * k;
    p.y = a.y + (to.y - a.y) * k;
    p.moving = k < 1;
    if (k >= 1) done = true;
  });
}

// ══ PASSIVE — Soldiers ═════════════════════════════════════════════════

export const passiveSoldiers: PreviewScript = {
  duration: 7200,
  caption: 'Soldiers — each guards a post. Click one and drag: drop it on open floor for a new post, or on an enemy to send it after them',
  run(ctx) {
    stand(ctx);
    const { ground, unit: ug, air } = layers(ctx);
    void ground;
    const v = victim(ctx, { x: ctx.tx + 40, y: ctx.cy - 8 });
    const a = unit('knight', { x: ctx.cx + 60, y: ctx.cy - 28 }, -2000, 1);
    const b = unit('knight', { x: ctx.cx + 66, y: ctx.cy + 30 }, -2000, 4);
    const cursor = { x: a.x, y: a.y };
    let dragging: Unit | null = null;
    let attack = false;
    // First order: a new post, on open floor.
    const post = { x: ctx.cx + 170, y: ctx.cy - 40 };
    ctx.at(500, () => { dragging = a; a.held = true; attack = false; cursor.x = a.x; cursor.y = a.y; });
    walk(ctx, cursor, post, 500, 900);
    ctx.at(1500, () => { dragging = null; a.held = false; });
    walk(ctx, a, post, 1500, 1100);
    // Second order: dropped on the enemy.
    ctx.at(3000, () => { dragging = b; b.held = true; attack = false; cursor.x = b.x; cursor.y = b.y; });
    walk(ctx, cursor, { x: v.x, y: v.y }, 3000, 900);
    ctx.at(3800, () => { attack = true; });
    ctx.at(4000, () => { dragging = null; b.held = false; });
    walk(ctx, b, { x: v.x - BODY_R - 16, y: v.y + 6 }, 4000, 1500);
    for (let t = 5600; t < 7000; t += KNIGHT_ATK_MS) {
      ctx.at(t, () => { b.swingAt = t; });
      ctx.at(t + 110, () => float(ctx, v.x + 14, v.y - 24, `-${KNIGHT_DMG}`, 10));
    }
    ctx.onFrame((_dt, e) => {
      a.ang = a.moving ? Math.atan2(post.y - a.y, post.x - a.x) : 0;
      b.ang = Math.atan2(v.y - b.y, v.x - b.x);
      for (const u of [a, b].sort((p, q) => p.y - q.y)) paintUnit(ctx, ug, air, u, e);
      if (dragging) drawOrderLine(air, dragging.x, dragging.y, cursor.x, cursor.y, e / 1000, attack);
    });
  },
};

// ══ Click — Stab ═══════════════════════════════════════════════════════

export const stab: PreviewScript = {
  duration: 2600,
  caption: 'Click — thrust the pike and its flag 210px for 14 damage, through everything on the line',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = stand(ctx);
    const near = victim(ctx, { x: ctx.cx + 110, y: ctx.cy });
    const far = victim(ctx, { x: ctx.cx + STAB_REACH - 22, y: ctx.cy });
    for (const t of [500, 1100, 1700]) {
      ctx.at(t, () => {
        const c = ctx.casterAt();
        fx.thrust(c.x, c.y, ctx.aim, STAB_REACH, t);
        av?.hidePike(260);
        av?.play('punch', ctx.aim);
      });
      ctx.at(t + 80, () => {
        float(ctx, near.x, near.y - 26, `-${STAB_DMG}`);
        float(ctx, far.x, far.y - 26, `-${STAB_DMG}`);
      });
    }
  },
};

// ══ E — Rile ═══════════════════════════════════════════════════════════

export const rile: PreviewScript = {
  duration: 5600,
  caption: 'E — wave the flag: three knights rise (30 HP each) and slash any enemy that comes near for 4 a swing',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = stand(ctx);
    const { unit: ug, air } = layers(ctx);
    const v = victim(ctx, { x: ctx.w - 50, y: ctx.cy });
    const knights: Unit[] = [];
    ctx.at(400, () => {
      const c = ctx.casterAt();
      av?.play('raise');
      fx.call(c.x, c.y, RILE_RING + 34);
    });
    ctx.at(400 + RILE_WAVE_MS, () => {
      const c = ctx.casterAt();
      for (let i = 0; i < 3; i++) {
        const a = ctx.aim + (i - 1) * 0.95;
        const at = { x: c.x + Math.cos(a) * RILE_RING, y: c.y + Math.sin(a) * RILE_RING };
        knights.push(unit('knight', at, 400 + RILE_WAVE_MS, i * 2.1 + 1));
        fx.rise(at.x, at.y, 14);
      }
    });
    // The enemy wanders into their guard and is cut down for it.
    const meet = { x: ctx.cx + 150, y: ctx.cy };
    walk(ctx, v, meet, 1900, 1100);
    ctx.at(2600, () => knights.forEach((k, i) => walk(ctx, k, { x: meet.x - 34 - (i === 1 ? 4 : 0), y: meet.y + (i - 1) * 24 }, 2600, 500)));
    for (let t = 3200; t < 5300; t += KNIGHT_ATK_MS) {
      ctx.at(t, () => {
        knights.forEach((k) => { k.swingAt = t; });
      });
      ctx.at(t + 110, () => float(ctx, v.x + 16, v.y - 26, `-${KNIGHT_DMG * 3}`));
    }
    ctx.onFrame((_dt, e) => {
      for (const k of [...knights].sort((p, q) => p.y - q.y)) {
        k.ang = Math.atan2(v.y - k.y, v.x - k.x);
        paintUnit(ctx, ug, air, k, e);
      }
    });
  },
};

// ══ R — Depress ════════════════════════════════════════════════════════

export const depress: PreviewScript = {
  duration: 5200,
  caption: 'R — a 250px cone of cold for 8. Depressed for 8s: crying, 25% slower, shots fizzle after 0.65s, and up to +50% damage taken the healthier you are than them',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = stand(ctx);
    const v = victim(ctx, { x: ctx.cx + 190, y: ctx.cy });
    const shotG = ctx.adopt(ctx.scene.add.graphics().setDepth(7));
    const shots: { x: number; born: number; done: boolean }[] = [];
    ctx.at(500, () => {
      const c = ctx.casterAt();
      av?.flareCape();
      av?.play('sweep', ctx.aim);
      fx.coldBlast(c.x, c.y, ctx.aim, DEPRESS_HALF, DEPRESS_LEN);
    });
    ctx.at(760, () => {
      v.crying = true;
      fx.gloom(v.x, v.y);
      float(ctx, v.x, v.y - 26, `-${DEPRESS_DMG}`);
    });
    // Their shots give up on the way over.
    for (const t of [1900, 2900, 3900]) ctx.at(t, () => shots.push({ x: v.x - BODY_R, born: t, done: false }));
    ctx.onFrame((dt, e) => {
      shotG.clear();
      for (const s of shots) {
        if (s.done) continue;
        s.x -= (260 * dt) / 1000;
        if (e - s.born >= 650) { s.done = true; fx.fizzle(s.x, ctx.cy - 2); continue; }
        const k = (e - s.born) / 650;
        shotG.fillStyle(k > 0.6 ? EMO.gloom : 0xffa040, 1 - k * 0.4);
        shotG.fillCircle(s.x, ctx.cy - 2 + k * k * 5, 6 - k * 2);
        shotG.fillStyle(0xffa040, 0.3 * (1 - k));
        shotG.fillEllipse(s.x + 10, ctx.cy - 2, 20, 7);
      }
    });
  },
};

// ══ F — Euphoria ═══════════════════════════════════════════════════════

export const euphoria: PreviewScript = {
  duration: 6200,
  caption: 'F — 1s wind-up, then a 320px charge for 38 through everything. Soldiers within 220px turn ecstatic for 4s: +10 HP over their maximum, 80% faster feet and blades',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = stand(ctx);
    const { ground, unit: ug, air } = layers(ctx);
    const v = victim(ctx, { x: ctx.cx + 180, y: ctx.cy });
    const knights = [
      unit('knight', { x: ctx.cx - 6, y: ctx.cy - 50 }, -2000, 1),
      unit('knight', { x: ctx.cx + 44, y: ctx.cy + 48 }, -2000, 3),
    ];
    const START = 500;
    const GO = START + EUPHORIA_CHARGE_MS;
    const home = { x: ctx.cx, y: ctx.cy };
    const end = { x: ctx.cx + EUPHORIA_LEN, y: ctx.cy };
    ctx.at(GO, () => {
      av?.play('dash', ctx.aim);
      ctx.glideCaster({ from: home, to: end, ms: EUPHORIA_DASH_MS, ease: 'linear', onDone: () => fx.dashTrail(home.x, home.y, end.x, end.y) });
      for (const k of knights) { k.ecstaticUntil = GO + 4000; k.hp = k.max + 10; fx.joy(k.x, k.y - 4, 10); }
    });
    ctx.at(GO + 130, () => { float(ctx, v.x, v.y - 26, `-${EUPHORIA_DMG}`, 13); fx.spark(v.x, v.y, EMO.joy, 7); });
    // Ecstatic: they cross the floor and cut twice as fast as they did.
    ctx.at(GO + 300, () => knights.forEach((k, i) => walk(ctx, k, { x: v.x - 30, y: v.y + (i ? 22 : -22) }, GO + 300, 650)));
    for (let t = GO + 1000; t < 5400; t += Math.round(KNIGHT_ATK_MS / 1.8)) {
      ctx.at(t, () => knights.forEach((k) => { k.swingAt = t; }));
      ctx.at(t + 110, () => float(ctx, v.x + 16, v.y - 26, `-${KNIGHT_DMG * 2}`, 10));
    }
    ctx.at(5500, () => ctx.moveCaster(home.x, home.y));
    ctx.onFrame((_dt, e) => {
      const c = ctx.casterAt();
      const k = Phaser.Math.Clamp((e - START) / EUPHORIA_CHARGE_MS, 0, 1);
      if (e >= START && e < GO) drawEuphoriaCharge(ground, c.x, c.y, ctx.aim, EUPHORIA_LEN, k, e / 1000);
      av?.setCharge(e >= START && e < GO + EUPHORIA_DASH_MS ? k : 0);
      for (const u of [...knights].sort((p, q) => p.y - q.y)) {
        u.ang = Math.atan2(v.y - u.y, v.x - u.x);
        paintUnit(ctx, ug, air, u, e);
      }
    });
  },
};

// ══ Q — Maximum Nationalism ════════════════════════════════════════════

export const nationalism: PreviewScript = {
  duration: 9000,
  scale: 0.8,
  caption: 'Q — hold the grand standard: no attacks, 35% less damage taken, 30% faster; soldiers within 230px deal +50% and take 35% less. Q again: a 45 damage slam in 170px, then 3 knights, 2 archers and the Barbarian over 6s',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = stand(ctx);
    const { ground, unit: ug, air } = layers(ctx);
    const v = victim(ctx, { x: ctx.cx + 150, y: ctx.cy });
    const guard = unit('knight', { x: ctx.cx + 60, y: ctx.cy + 34 }, -2000, 2);
    const called: Unit[] = [];
    const RAISE = 400;
    const SLAM = 2400;
    const EVERY = 800;             // the kit's second, compressed
    let planted: Pt | null = null;
    const arrows: { x: number; y: number; ang: number; until: number }[] = [];
    ctx.at(RAISE, () => {
      const c = ctx.casterAt();
      av?.setStandard(true);
      av?.play('raise');
      fx.call(c.x, c.y, RALLY_R);
      guard.rallied = true;
    });
    for (const t of [1100, 1900]) {
      ctx.at(t, () => { guard.swingAt = t; });
      ctx.at(t + 110, () => float(ctx, v.x - 10, v.y - 26, `-${KNIGHT_DMG * 1.5}`, 10));
    }
    ctx.at(SLAM, () => {
      const c = ctx.casterAt();
      av?.setStandard(false);
      av?.play('slam');
      guard.rallied = false;
      planted = { x: c.x, y: c.y + 14 };
      fx.slam(c.x, c.y + 14, SLAM_R);
      float(ctx, v.x, v.y - 28, `-${SLAM_DMG}`, 14);
    });
    MUSTER.forEach((kind, i) => {
      const t = SLAM + (i + 1) * EVERY;
      ctx.at(t, () => {
        if (!planted) return;
        const a = -Math.PI / 2 + (i / MUSTER.length) * Math.PI * 2;
        const at = { x: planted.x + Math.cos(a) * 44, y: planted.y - 8 + Math.sin(a) * 31 };
        called.push(unit(kind, at, t, i * 1.7));
        fx.rise(at.x, at.y, kind === 'barbarian' ? 22 : 14);
      });
    });
    // The archers, once they are up, start in on the enemy.
    for (const t of [SLAM + 5 * EVERY + 700, SLAM + 6 * EVERY + 700]) {
      ctx.at(t, () => {
        for (const u of called.filter((c) => c.kind === 'archer')) {
          u.swingAt = t;
          ctx.at(t + 450, () => arrows.push({ x: u.x, y: u.y - 4, ang: Math.atan2(v.y - u.y, v.x - u.x), until: t + 450 + 260 }));
        }
      });
    }
    ctx.onFrame((dt, e) => {
      const c = ctx.casterAt();
      if (e >= RAISE && e < SLAM) drawRallyRing(ground, ctx.tint, c.x, c.y, RALLY_R, e / 1000, 1);
      if (planted) {
        const since = e - SLAM;
        const n = Math.min(MUSTER.length, Math.floor(since / EVERY));
        if (n < MUSTER.length) drawMusterSeals(ground, ctx.tint, planted.x, planted.y, n, MUSTER.length, (since % EVERY) / EVERY, e / 1000);
        drawGrandStandard(ug, ctx.tint, planted.x, planted.y, 72, e / 1000, 3, 1, 1, true);
      }
      for (const u of [guard, ...called].sort((p, q) => p.y - q.y)) {
        u.ang = Math.atan2(v.y - u.y, v.x - u.x);
        paintUnit(ctx, ug, air, u, e);
      }
      for (const a of arrows) {
        if (e > a.until) continue;
        a.x += (Math.cos(a.ang) * 560 * dt) / 1000;
        a.y += (Math.sin(a.ang) * 560 * dt) / 1000;
        drawArrow(air, ctx.tint, a.x, a.y, a.ang, 1);
      }
    });
  },
};

// ══ Upgrades ═══════════════════════════════════════════════════════════

export const commandeering: PreviewScript = {
  duration: 7600,
  scale: 0.8,
  caption: 'Click+ — right-click while dragging a squad: whirl, arrow barrage, thrown axe, healing aura or meteors, by soldier',
  run(ctx) {
    stand(ctx);
    const fx = fxOf(ctx);
    const { ground, unit: ug, air } = layers(ctx);
    const v = victim(ctx, { x: ctx.cx + 230, y: ctx.cy });
    const knight = unit('knight', { x: v.x - 42, y: v.y + 6 }, -2000, 1);
    const archer = unit('archer', { x: ctx.cx + 60, y: ctx.cy + 60 }, -2000, 2);
    const barb = unit('barbarian', { x: ctx.cx + 70, y: ctx.cy - 62 }, -2000, 3);
    const paladin = unit('paladin', { x: ctx.cx + 130, y: ctx.cy + 26 }, -2000, 4);
    const mage = unit('mage', { x: ctx.cx - 30, y: ctx.cy + 66 }, -2000, 5);
    const squad = [knight, archer, barb, paladin, mage];
    knight.hp = 12; archer.hp = 3;
    const GO = 900;
    const arrows: { x: number; y: number; ang: number; until: number }[] = [];
    for (let i = 0; i < 8; i++) ctx.at(GO + i * 100, () => {
      const a = Math.atan2(v.y - archer.y, v.x - archer.x);
      arrows.push({ x: archer.x, y: archer.y, ang: a + Math.sin(i * 5) * 0.1, until: GO + i * 100 + 340 });
      ctx.at(GO + i * 100 + 340, () => float(ctx, v.x + 14, v.y - 24, '-3', 9));
    });
    ctx.at(GO + 420, () => { float(ctx, v.x, v.y - 30, '-30', 14); fx.spark(v.x, v.y, EMO.steel, 9); });
    for (let t = GO; t < GO + 2500; t += 400) ctx.at(t, () => float(ctx, v.x - 18, v.y - 20, '-4', 9));
    const spots = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ x: v.x + (i ? Math.cos(i * 2.4) * 55 : 0), y: v.y + (i ? Math.sin(i * 2.4) * 40 : 0), at: GO + 500 + i * 220 }));
    for (const m of spots) ctx.at(m.at + 800, () => { fx.slam(m.x, m.y, 48); float(ctx, v.x + 6, v.y - 34, '-12', 11); });
    ctx.onFrame((dt, e) => {
      const lead = e < GO + 200;
      for (const u of squad) { u.held = e > 300 && lead; u.ang = Math.atan2(v.y - u.y, v.x - u.x); }
      const whirl = e >= GO && e < GO + 2500;
      if (whirl) { drawWhirl(ug, knight.x, knight.y, 46, e / 1000, PLAYER_SIDE_COLOR); knight.ang = e / 60; }
      barb.unarmed = e >= GO && e < GO + 1000;
      if (barb.unarmed) {
        const k = (e - GO) / 1000, a = Math.atan2(v.y - barb.y, v.x - barb.x);
        drawThrownAxe(air, ctx.tint, barb.x + Math.cos(a) * k * 430, barb.y + Math.sin(a) * k * 430, k * 23);
      }
      if (e >= GO && e < GO + 5000) {
        drawMendAura(ground, paladin.x, paladin.y, 110, e / 1000, (GO + 5000 - e) / 1000);
        knight.hp = Math.min(30, knight.hp + dt * 0.006); archer.hp = Math.min(8, archer.hp + dt * 0.006);
      }
      for (const m of spots) if (e >= m.at && e < m.at + 800) drawMeteor(ground, air, m.x, m.y, 48, (e - m.at) / 800, e / 1000, m.at);
      for (const u of [...squad].sort((p, q) => p.y - q.y)) paintUnit(ctx, ug, air, u, e);
      for (const a of arrows) if (e < a.until) {
        a.x += (Math.cos(a.ang) * 560 * dt) / 1000; a.y += (Math.sin(a.ang) * 560 * dt) / 1000;
        drawArrow(air, ctx.tint, a.x, a.y, a.ang, 1);
      }
    });
  },
};

export const militarize: PreviewScript = {
  duration: 6200,
  caption: 'E+ — two knights, two archers and a paladin (110 HP). Its forcefield takes the first 50 damage aimed at any soldier within 85px',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = stand(ctx);
    const { unit: ug, air } = layers(ctx);
    const v = victim(ctx, { x: ctx.w - 40, y: ctx.cy });
    const levy: Unit[] = [];
    let field = 50, hitAt = -999;
    ctx.at(400, () => { av?.play('raise'); const c = ctx.casterAt(); fx.call(c.x, c.y, RILE_RING + 34); });
    const UP = 400 + RILE_WAVE_MS;
    ctx.at(UP, () => (['archer', 'knight', 'paladin', 'knight', 'archer'] as TroopKind[]).forEach((kind, i) => {
      const a = ctx.aim + (i - 2) * 0.95;
      const at = { x: ctx.cx + Math.cos(a) * RILE_RING, y: ctx.cy + Math.sin(a) * RILE_RING };
      levy.push(unit(kind, at, UP, i * 1.9 + 1));
      fx.rise(at.x, at.y, kind === 'paladin' ? 22 : 14);
    }));
    const shots: { x: number; from: number }[] = [];
    for (let i = 0; i < 5; i++) ctx.at(2000 + i * 600, () => shots.push({ x: v.x - 20, from: 2000 + i * 600 }));
    ctx.onFrame((dt, e) => {
      const p = levy[2];
      for (const s of shots) {
        s.x -= dt * 0.34;
        if (p && field > 0 && s.x < p.x + 85) { s.x = -999; field = Math.max(0, field - 14); hitAt = e; fx.spark(p.x + 85, ctx.cy, EMO.ward, 6); }
        if (s.x > 0) { air.fillStyle(0xffa040, 1); air.fillCircle(s.x, ctx.cy, 6); }
      }
      for (const u of [...levy].sort((a, b) => a.y - b.y)) { u.ang = Math.atan2(v.y - u.y, v.x - u.x); paintUnit(ctx, ug, air, u, e); }
      if (p && e > UP + RISE_MS && field > 0) drawForcefield(air, p.x, p.y, 85, field / 50, e / 1000, e - hitAt);
    });
  },
};

export const totalDespair: PreviewScript = {
  duration: 6000,
  caption: 'R+ — the depressed turn on their own side: every 1.2s they strike their nearest teammate or summon for 10',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = stand(ctx);
    const { air } = layers(ctx);
    const v = victim(ctx, { x: ctx.cx + 150, y: ctx.cy });
    const mate = victim(ctx, { x: ctx.cx + 285, y: ctx.cy + 24 });
    ctx.at(500, () => { av?.flareCape(); av?.play('sweep', ctx.aim); fx.coldBlast(ctx.cx, ctx.cy, ctx.aim, DEPRESS_HALF, 210); });
    ctx.at(760, () => { v.crying = true; fx.gloom(v.x, v.y); float(ctx, v.x, v.y - 26, `-${DEPRESS_DMG}`); });
    const throws = [1500, 2700, 3900, 5100];
    for (const t of throws) ctx.at(t + 300, () => { float(ctx, mate.x, mate.y - 26, '-10', 12); fx.fizzle(mate.x, mate.y); });
    ctx.onFrame((_dt, e) => {
      if (v.crying) drawDespair(air, v.x, v.y, BODY_R, e / 1000);
      const a = Math.atan2(mate.y - v.y, mate.x - v.x), d = Math.hypot(mate.x - v.x, mate.y - v.y);
      for (const t of throws) {
        const k = (e - t) / 300;
        if (k >= 0 && k < 1) drawSorrow(air, v.x + Math.cos(a) * d * k, v.y + Math.sin(a) * d * k, a, e / 1000);
      }
    });
  },
};

export const undyingLoyalty: PreviewScript = {
  duration: 7000,
  caption: 'F+ — a soldier that dies ecstatic only falls: when the 4s are up it rises with 20% of its health',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = stand(ctx);
    const { ground, unit: ug, air } = layers(ctx);
    const v = victim(ctx, { x: ctx.cx + 170, y: ctx.cy });
    const ks = [unit('knight', { x: ctx.cx + 118, y: ctx.cy - 34 }, -2000, 1), unit('knight', { x: ctx.cx + 118, y: ctx.cy + 34 }, -2000, 3)];
    const GO = 1300, FELL = 2300, BACK = GO + 4000;
    const home = { x: ctx.cx, y: ctx.cy };
    ctx.at(GO, () => {
      av?.play('dash', ctx.aim);
      ctx.glideCaster({ from: home, to: { x: ctx.cx + EUPHORIA_LEN, y: ctx.cy }, ms: EUPHORIA_DASH_MS, ease: 'linear', onDone: () => fx.dashTrail(home.x, home.y, ctx.cx + EUPHORIA_LEN, ctx.cy) });
      for (const k of ks) { k.ecstaticUntil = BACK; k.hp = 40; fx.joy(k.x, k.y - 4, 10); }
      float(ctx, v.x, v.y - 26, `-${EUPHORIA_DMG}`, 13);
    });
    ctx.at(FELL, () => { ks[0].gone = true; fx.fall(ks[0].x, ks[0].y, PLAYER_SIDE_COLOR, 10); });
    ctx.at(BACK, () => { Object.assign(ks[0], { gone: false, born: BACK, hp: 6, ecstaticUntil: -1 }); ks[1].hp = 30; fx.rise(ks[0].x, ks[0].y, 14); fx.joy(ks[0].x, ks[0].y, 13); });
    for (let t = GO + 400; t < 6800; t += 450) ctx.at(t, () => { ks[1].swingAt = t; float(ctx, v.x + 14, v.y - 24, `-${KNIGHT_DMG}`, 10); });
    ctx.at(6800, () => ctx.moveCaster(home.x, home.y));
    ctx.onFrame((_dt, e) => {
      av?.setCharge(e > 300 && e < GO + EUPHORIA_DASH_MS ? Math.min(1, (e - 300) / 1000) : 0);
      if (e >= FELL && e < BACK) drawFallen(ground, ctx.tint, 'knight', ks[0].x, ks[0].y, 10, PLAYER_SIDE_COLOR, (e - FELL) / (BACK - FELL), e / 1000);
      for (const u of ks) { u.ang = Math.atan2(v.y - u.y, v.x - u.x); paintUnit(ctx, ug, air, u, e); }
    });
  },
};

export const ruleElantia: PreviewScript = {
  duration: 7600,
  scale: 0.85,
  caption: 'Q+ — 12 credits to choose who comes. Knight 1, archer 2, paladin 3, Barbarian 4, mage 5',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = stand(ctx);
    const { ground, unit: ug, air } = layers(ctx);
    const v = victim(ctx, { x: ctx.cx + 210, y: ctx.cy });
    const buy: TroopKind[] = ['mage', 'barbarian', 'paladin'];
    const called: Unit[] = [];
    const embers: { x: number; y: number; ang: number; until: number }[] = [];
    const SLAM = 2700;
    ctx.at(400, () => { av?.setStandard(true); av?.play('raise'); fx.call(ctx.cx, ctx.cy, 120); });
    ctx.at(SLAM, () => { av?.setStandard(false); av?.play('slam'); fx.slam(ctx.cx, ctx.cy + 14, SLAM_R); });
    buy.forEach((kind, i) => ctx.at(SLAM + 600 + i * 500, () => {
      const at = { x: ctx.cx + 62 - (kind === 'mage' ? 90 : 0), y: ctx.cy + (i - 1) * 52 };
      called.push(unit(kind, at, SLAM + 600 + i * 500, i * 2 + 1));
      fx.rise(at.x, at.y, 20);
    }));
    for (const t of [4900, 6300]) ctx.at(t, () => {
      const m = called.find((u) => u.kind === 'mage');
      if (!m) return;
      m.swingAt = t;
      ctx.at(t + 450, () => embers.push({ x: m.x, y: m.y, ang: Math.atan2(v.y - m.y, v.x - m.x), until: t + 450 + 600 }));
      ctx.at(t + 1050, () => float(ctx, v.x, v.y - 26, '-7'));
    });
    ctx.onFrame((dt, e) => {
      const n = e < 1000 ? 0 : e < 1500 ? 1 : e < 2000 ? 2 : 3;
      if (e > 400 && e < SLAM) {
        const left = MUSTER_CREDITS - buy.slice(0, n).reduce((s, k) => s + MUSTER_COST[k], 0);
        for (let i = 0; i < MUSTER_CREDITS; i++) drawCredit(air, ctx.cx + (i - 5.5) * 15, ctx.cy - 92, 5, i < left);
        buy.slice(0, n).forEach((k, i) => drawTroop(air, ctx.tint, k, ctx.cx + 80 + i * 55, ctx.cy - 60, PLAYER_SIDE_COLOR, { ang: 0.5, march: 0, swing: 0, birth: 1, alpha: 0.95, t: e / 1000 }));
      }
      if (e >= SLAM) {
        const done = called.length;
        if (done < 3) drawMusterSeals(ground, ctx.tint, ctx.cx, ctx.cy + 14, done, 3, ((e - SLAM) % 500) / 500, e / 1000);
        drawGrandStandard(ug, ctx.tint, ctx.cx - 20, ctx.cy + 14, 72, e / 1000, 3, 1, 1, true);
      }
      for (const u of [...called].sort((a, b) => a.y - b.y)) { u.ang = Math.atan2(v.y - u.y, v.x - u.x); paintUnit(ctx, ug, air, u, e); }
      for (const m of embers) if (e < m.until) {
        m.x += (Math.cos(m.ang) * 400 * dt) / 1000; m.y += (Math.sin(m.ang) * 400 * dt) / 1000;
        drawEmber(air, m.x, m.y, m.ang, e / 1000);
      }
    });
  },
};
