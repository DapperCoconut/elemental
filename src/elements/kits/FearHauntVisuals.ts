import Phaser from 'phaser';
import { TAU, drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb, easeOut } from './ElementVisuals';
import { FearColorFn, hash, poly, shadowBlob } from './FearVisuals';

/**
 * Haunt's room (Fear's Q): two security doors in the side walls and a vent in the top one, each
 * with a switch panel on the wall beside it, and the five things that come for you through them.
 *
 * The things follow the critter body plan — round orb bodies, ball hands and feet, big round
 * eyes — with what they are worn as accessories: Longlegs' stovepipe hat and stitched grin, the
 * Sprinter's hare ears and buck teeth, the Skitter's six feet and one eye, the Twins' bows and
 * held hands, Lights-Out's moth wings and feathered antennae.
 */

type G = Phaser.GameObjects.Graphics;

export type HauntKind = 'longlegs' | 'sprinter' | 'skitter' | 'twins' | 'lightsout';

/** One opening: where it is on the wall, its inward normal and half its length along the wall. */
export interface Opening { x: number; y: number; nx: number; ny: number; half: number; vent: boolean }

const H = Object.freeze({
  recess: 0x020203,
  steel: 0x5a5f69,
  steelDeep: 0x2c2f36,
  steelLit: 0xaab2bd,
  hazard: 0xf2c418,
  hazardDark: 0x16161a,
  panel: 0x23252b,
  panelLit: 0x40444d,
  ledRed: 0xff3030,
  ledGreen: 0x40ff70,
  bang: 0xffe0c0,
  longlegs: 0x35303f,
  longlegsHat: 0x121016,
  sprinter: 0x7a3424,
  sprinterBelly: 0xc89070,
  skitter: 0x4e5e3c,
  twins: 0xd49aac,
  twinsBow: 0x8a1030,
  moth: 0xa49a80,
  mothWing: 0x6e6450,
  mothSpot: 0x2a2418,
  eyeWhite: 0xfff8e8,
  eyeYellow: 0xffd23a,
  eyeGreen: 0x8aff5a,
  eyeAmber: 0xffb050,
  grin: 0x0a0608,
  stitch: 0xd8d0c0,
  tooth: 0xf0ead8,
});

/** What each thing's eyes glow, for the peek in a doorway. */
export const HAUNT_EYE: Record<HauntKind, number> = {
  longlegs: H.eyeWhite, sprinter: H.eyeYellow, skitter: H.eyeGreen, twins: H.eyeWhite, lightsout: H.eyeAmber,
};

export const HAUNT_NAME: Record<HauntKind, string> = {
  longlegs: 'Longlegs', sprinter: 'the Sprinter', skitter: 'the Skitter', twins: 'the Twins', lightsout: 'Lights-Out',
};

// ── The room ─────────────────────────────────────────────────────────────

/**
 * A door (or the vent): the black recess in the wall, its frame, and the slab that slides across
 * when it is shut. `shut` 0..1 how far across the slab is; `peek` the eyes in the dark (null for
 * none); `bang` 0..1 a thing just hit the closed slab; `rattle` 0..1 the vent shaking.
 */
export function drawOpening(
  g: G, tint: FearColorFn, d: Opening, shut: number, t: number,
  peek: { kind: HauntKind; k: number; seed: number } | null, bang: number, rattle: number,
): void {
  const ax = -d.ny;
  const ay = d.nx;
  const depth = d.vent ? 14 : 18;
  const jx = rattle > 0 ? (Math.random() - 0.5) * 2.5 * rattle : 0;
  const jy = rattle > 0 ? (Math.random() - 0.5) * 2.5 * rattle : 0;
  const P = (u: number, v: number): [number, number] => [d.x + ax * u + d.nx * v + jx, d.y + ay * u + d.ny * v + jy];
  const quad = (u0: number, v0: number, u1: number, v1: number): number[] => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)].flat();
  // The recess.
  g.fillStyle(tint(H.recess), 1);
  poly(g, quad(-d.half, -2, d.half, depth));
  // Something in the dark.
  if (peek && peek.k > 0.01) drawPeek(g, tint, d, peek.kind, peek.k, peek.seed, t);
  // The frame.
  g.fillStyle(tint(H.steelDeep), 1);
  poly(g, quad(-d.half - 7, -2, -d.half, depth + 4));
  poly(g, quad(d.half, -2, d.half + 7, depth + 4));
  g.fillStyle(tint(H.steel), 1);
  poly(g, quad(-d.half - 6, -1, -d.half - 1, depth + 3));
  poly(g, quad(d.half + 1, -1, d.half + 6, depth + 3));
  if (d.vent) {
    // The grate: bars across the vent mouth, always there, you see through them.
    g.lineStyle(2, tint(H.steel), 0.9);
    for (let u = -d.half + 6; u < d.half; u += 8) {
      const a = P(u, -1); const b = P(u, depth);
      g.lineBetween(a[0], a[1], b[0], b[1]);
    }
  }
  // The slab, sliding across from the low end.
  if (shut > 0.01) {
    const len = d.half * 2 * shut;
    const u0 = -d.half;
    const u1 = -d.half + len;
    g.fillStyle(tint(H.steelDeep), 1);
    poly(g, quad(u0, -2, u1, depth + 1));
    g.fillStyle(tint(H.steel), 1);
    poly(g, quad(u0 + 1, 0, u1 - 1, depth - 1));
    g.lineStyle(1, tint(H.steelLit), 0.7);
    const r0 = P(u0 + 2, 2); const r1 = P(u1 - 2, 2);
    g.lineBetween(r0[0], r0[1], r1[0], r1[1]);
    // Rivets.
    for (let u = u0 + 6; u < u1 - 4; u += 12) {
      const p = P(u, depth * 0.5);
      g.fillStyle(tint(H.steelLit), 0.8);
      g.fillCircle(p[0], p[1], 1.3);
    }
    // Hazard stripes on the leading edge.
    for (let i = 0; i < 4; i++) {
      const v0 = (depth * i) / 4;
      const v1 = (depth * (i + 1)) / 4;
      g.fillStyle(tint(i % 2 ? H.hazardDark : H.hazard), 1);
      poly(g, [P(u1 - 7, v0), P(u1, v0), P(u1, v1), P(u1 - 7, v1)].flat());
    }
  }
  if (bang > 0.01) {
    const c = P(0, depth * 0.5);
    g.lineStyle(3 * bang, tint(H.bang), bang);
    g.strokeCircle(c[0], c[1], 10 + (1 - bang) * 26);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      g.lineStyle(2, tint(H.bang), bang);
      g.lineBetween(c[0] + Math.cos(a) * 8, c[1] + Math.sin(a) * 8, c[0] + Math.cos(a) * (14 + 16 * (1 - bang)), c[1] + Math.sin(a) * (14 + 16 * (1 - bang)));
    }
  }
}

/** The thing waiting in the doorway: only its eyes, and a hint of its edge, in the black. */
function drawPeek(g: G, tint: FearColorFn, d: Opening, kind: HauntKind, k: number, seed: number, t: number): void {
  const ax = -d.ny;
  const ay = d.nx;
  const cx = d.x + d.nx * 6 + ax * Math.sin(t * 0.7 + seed) * d.half * 0.25;
  const cy = d.y + d.ny * 6 + ay * Math.sin(t * 0.7 + seed) * d.half * 0.25;
  const eye = tint(HAUNT_EYE[kind]);
  const blink = (t * 0.6 + hash(seed, 1) * 4) % 4 < 0.1 ? 0.15 : 1;
  const pair = (x: number, y: number, sep: number, r: number): void => {
    for (const sd of [-1, 1]) {
      const ex = x + ax * sep * sd;
      const ey = y + ay * sep * sd;
      g.fillStyle(eye, 0.3 * k);
      g.fillCircle(ex, ey, r * 2.2);
      g.fillStyle(eye, k);
      g.fillEllipse(ex, ey, r * 2 * (d.vent ? 1 : blink), r * 2 * (d.vent ? blink : 1));
    }
  };
  if (kind === 'skitter') {
    g.fillStyle(eye, 0.3 * k);
    g.fillCircle(cx, cy, 8);
    g.fillStyle(eye, k);
    g.fillCircle(cx, cy, 3.6 * blink + 0.4);
    return;
  }
  if (kind === 'twins') {
    pair(cx - ax * 11, cy - ay * 11, 3.5, 1.8);
    pair(cx + ax * 11, cy + ay * 11, 3.5, 1.8);
    return;
  }
  if (kind === 'lightsout') {
    // A pale flutter of wings first, the eyes after.
    for (const sd of [-1, 1]) {
      g.fillStyle(tint(H.mothWing), 0.5 * k * (0.6 + 0.4 * Math.sin(t * 18)));
      g.fillEllipse(cx + ax * 10 * sd, cy + ay * 10 * sd, 14, 14);
    }
    pair(cx, cy, 3.5, 1.7);
    return;
  }
  pair(cx, cy, kind === 'longlegs' ? 5 : 4, kind === 'longlegs' ? 2.4 : 2.2);
  if (kind === 'longlegs' && k > 0.5) {
    // The stitched grin, glimpsed.
    g.lineStyle(1, tint(H.stitch), (k - 0.5) * 1.6);
    g.lineBetween(cx - ax * 7 + d.nx * 6, cy - ay * 7 + d.ny * 6, cx + ax * 7 + d.nx * 6, cy + ay * 7 + d.ny * 6);
  }
}

/**
 * The switch panel on the wall beside an opening: a lever (down = shut), a red or green lamp, and
 * a target ring round it — it is meant to be shot. `shut` 0..1 time left on the shut door;
 * `alarm` 0..1 something is coming to this opening.
 */
export function drawSwitch(g: G, tint: FearColorFn, x: number, y: number, r: number, shut: number, alarm: number, t: number, hitK: number): void {
  const pulse = 0.5 + 0.5 * Math.sin(t * 8);
  g.lineStyle(2, tint(shut > 0 ? H.ledGreen : H.ledRed), 0.35 + 0.35 * alarm * pulse);
  g.strokeCircle(x, y, r + 4 + alarm * pulse * 3);
  g.lineStyle(1, tint(H.panelLit), 0.5);
  g.strokeCircle(x, y, r - 2);
  // The plate.
  g.fillStyle(tint(H.panel), 1);
  g.fillRoundedRect(x - 10, y - 14, 20, 28, 3);
  g.lineStyle(1.2, tint(H.panelLit), 1);
  g.strokeRoundedRect(x - 10, y - 14, 20, 28, 3);
  // The lever.
  const down = shut > 0 ? 1 : 0;
  const ly = y - 4 + down * 8;
  g.fillStyle(tint(H.steelDeep), 1);
  g.fillRect(x - 2, y - 8, 4, 16);
  g.lineStyle(3, tint(H.steel), 1);
  g.lineBetween(x, y, x + 6, ly);
  g.fillStyle(tint(H.ledRed), 1);
  g.fillCircle(x + 6, ly, 3);
  // The lamp, and the time left as a bar.
  const lamp = shut > 0 ? H.ledGreen : H.ledRed;
  g.fillStyle(tint(lamp), 0.35);
  g.fillCircle(x - 5, y - 9, 4.5);
  g.fillStyle(tint(lamp), 1);
  g.fillCircle(x - 5, y - 9, 2);
  if (shut > 0) {
    g.fillStyle(tint(H.ledGreen), 0.9);
    g.fillRect(x - 8, y + 10, 16 * shut, 2.4);
  }
  if (hitK > 0.01) {
    g.lineStyle(3 * hitK, tint(H.bang), hitK);
    g.strokeCircle(x, y, r + (1 - hitK) * 16);
  }
}

/** Lights-Out's blackout coming: the room's lamps stutter. Fills the view with flickering murk. */
export function drawFlicker(g: G, w: number, h: number, k: number, t: number): void {
  if (k <= 0.01) return;
  const on = Math.sin(t * 31) * Math.sin(t * 7.3) > 0.55 - 0.6 * k;
  g.fillStyle(0x000000, (on ? 0.55 : 0.08) * k);
  g.fillRect(0, 0, w, h);
}

/** Where the Skitter will land: a shadow on the floor growing under it. */
export function drawDropShadow(g: G, tint: FearColorFn, x: number, y: number, r: number, k: number, t: number): void {
  g.fillStyle(tint(H.recess), 0.25 + 0.45 * k);
  g.fillEllipse(x, y, r * 2 * (0.4 + 0.6 * k), r * 1.4 * (0.4 + 0.6 * k));
  g.lineStyle(1.5, tint(H.eyeGreen), 0.4 + 0.3 * Math.sin(t * 16));
  g.strokeCircle(x, y, r);
}

// ── The five ─────────────────────────────────────────────────────────────

/** Longlegs: a dusky orb in a stovepipe hat, a stitched grin ear to ear, ball feet that never hurry. */
export function drawLonglegs(g: G, tint: FearColorFn, x: number, y: number, ang: number, t: number, alpha: number): void {
  const step = Math.sin(t * 6);
  const base = tint(H.longlegs);
  g.fillStyle(tint(H.recess), 0.35 * alpha);
  g.fillEllipse(x, y + 22, 34, 10);
  drawCritterBall(g, x - 9, y + 18 + step * 2, 6, base, alpha);
  drawCritterBall(g, x + 9, y + 18 - step * 2, 6, base, alpha);
  drawCritterOrb(g, x, y, 20, base, alpha);
  drawCritterGlint(g, x, y, 20, alpha);
  // Hands hanging low, swaying.
  drawCritterBall(g, x - 22, y + 8 + Math.sin(t * 3) * 3, 5.5, base, alpha);
  drawCritterBall(g, x + 22, y + 8 - Math.sin(t * 3) * 3, 5.5, base, alpha);
  drawCritterEyes(g, x, y - 2, 20, ang, alpha, { glow: tint(H.eyeWhite), squint: 0.3 });
  // The grin: a black slit with stitches across it.
  g.fillStyle(tint(H.grin), alpha);
  g.fillEllipse(x, y + 8, 24, 4);
  g.lineStyle(1, tint(H.stitch), alpha);
  for (let i = -4; i <= 4; i++) g.lineBetween(x + i * 2.6, y + 5.5, x + i * 2.6, y + 10.5);
  // The hat.
  g.fillStyle(tint(H.longlegsHat), alpha);
  g.fillEllipse(x, y - 17, 34, 7);
  g.fillRect(x - 11, y - 44, 22, 28);
  g.fillStyle(tint(H.twinsBow), alpha);
  g.fillRect(x - 11, y - 22, 22, 4);
  g.lineStyle(1, tint(H.panelLit), 0.6 * alpha);
  g.lineBetween(x - 9, y - 42, x - 9, y - 24);
}

/** The Sprinter: a lean rust-red hare orb, ears laid flat back with speed, buck teeth, yellow eyes. */
export function drawSprinter(g: G, tint: FearColorFn, x: number, y: number, ang: number, t: number, alpha: number, running: boolean): void {
  const base = tint(H.sprinter);
  const back = ang + Math.PI;
  if (running) {
    for (let i = 1; i <= 4; i++) {
      g.fillStyle(base, 0.12 * alpha * (5 - i));
      g.fillCircle(x + Math.cos(back) * i * 12, y + Math.sin(back) * i * 12, 15 - i * 2);
    }
  }
  const step = Math.sin(t * 22);
  drawCritterBall(g, x + Math.cos(ang + 1.9) * 13 + step * 2, y + Math.sin(ang + 1.9) * 13 + 6, 5, base, alpha);
  drawCritterBall(g, x + Math.cos(ang - 1.9) * 13 - step * 2, y + Math.sin(ang - 1.9) * 13 + 6, 5, base, alpha);
  // Ears, swept back.
  for (const sd of [-1, 1]) {
    const ea = back + sd * 0.35;
    const ex = x + Math.cos(ea) * 18;
    const ey = y - 10 + Math.sin(ea) * 10;
    g.fillStyle(base, alpha);
    g.fillEllipse(ex, ey, 9, 22);
    g.fillStyle(tint(H.sprinterBelly), alpha * 0.8);
    g.fillEllipse(ex, ey, 4, 15);
  }
  drawCritterOrb(g, x, y, 16, base, alpha);
  drawCritterGlint(g, x, y, 16, alpha);
  drawCritterEyes(g, x, y - 1, 16, ang, alpha, { glow: tint(H.eyeYellow), brow: 1 });
  // Buck teeth.
  const mx = x + Math.cos(ang) * 3;
  const my = y + 7;
  g.fillStyle(tint(H.grin), alpha);
  g.fillEllipse(mx, my, 10, 5);
  g.fillStyle(tint(H.tooth), alpha);
  g.fillRect(mx - 3.2, my - 1, 3, 5);
  g.fillRect(mx + 0.2, my - 1, 3, 5);
}

/** The Skitter: a small mossy orb on six scrabbling ball feet, one huge green eye. */
export function drawSkitter(g: G, tint: FearColorFn, x: number, y: number, ang: number, t: number, alpha: number, lift = 0): void {
  const base = tint(H.skitter);
  g.fillStyle(tint(H.recess), 0.35 * alpha * (1 - lift));
  g.fillEllipse(x, y + 14 + lift * 30, 30 * (1 - lift * 0.5), 9 * (1 - lift * 0.5));
  for (let i = 0; i < 6; i++) {
    const a = ang + Math.PI / 2 + ((i % 3) - 1) * 0.65 + (i < 3 ? 0 : Math.PI);
    const sc = Math.sin(t * 26 + i * 2) * 3;
    drawCritterBall(g, x + Math.cos(a) * (17 + sc), y + Math.sin(a) * (14 + sc) + 4, 4, base, alpha);
  }
  drawCritterOrb(g, x, y, 13, base, alpha);
  drawCritterGlint(g, x, y, 13, alpha);
  // The one eye.
  const ex = x + Math.cos(ang) * 2.5;
  const ey = y - 1.5 + Math.sin(ang) * 1.5;
  g.fillStyle(tint(H.eyeGreen), 0.35 * alpha);
  g.fillCircle(ex, ey, 9);
  g.fillStyle(tint(H.eyeWhite), alpha);
  g.fillCircle(ex, ey, 6.5);
  g.fillStyle(tint(H.eyeGreen), alpha);
  g.fillCircle(ex + Math.cos(ang) * 1.8, ey + Math.sin(ang) * 1.4, 4);
  g.fillStyle(tint(H.grin), alpha);
  g.fillEllipse(ex + Math.cos(ang) * 2.2, ey + Math.sin(ang) * 1.6, 1.6, 4.2);
}

/** One of the Twins: a little porcelain-pink orb with a red bow, button eyes and a held hand. */
export function drawTwin(g: G, tint: FearColorFn, x: number, y: number, ang: number, t: number, alpha: number, handX: number, handY: number, lunge: number): void {
  const base = tint(H.twins);
  const hop = Math.abs(Math.sin(t * 7)) * 3;
  g.fillStyle(tint(H.recess), 0.3 * alpha);
  g.fillEllipse(x, y + 13, 22, 7);
  // The held hand, reaching for the other twin.
  const hx = x + (handX - x) * 0.45;
  const hy = y + (handY - y) * 0.45;
  drawCritterBall(g, hx, hy, 4, base, alpha);
  drawCritterBall(g, x - 7, y + 11, 4, base, alpha);
  drawCritterBall(g, x + 7, y + 11, 4, base, alpha);
  drawCritterOrb(g, x, y - hop, 11 * (1 + 0.15 * lunge), base, alpha);
  drawCritterGlint(g, x, y - hop, 11, alpha);
  drawCritterEyes(g, x, y - hop - 1, 11, ang, alpha, lunge > 0.2 ? { glow: tint(H.ledRed) } : {});
  // A thin smile, wider in the lunge.
  g.lineStyle(1.2, tint(H.grin), alpha);
  g.beginPath();
  g.arc(x, y - hop + 3, 4 + 3 * lunge, 0.25, Math.PI - 0.25, false);
  g.strokePath();
  // The bow.
  const by = y - hop - 11;
  g.fillStyle(tint(H.twinsBow), alpha);
  g.fillTriangle(x, by, x - 8, by - 5, x - 8, by + 4);
  g.fillTriangle(x, by, x + 8, by - 5, x + 8, by + 4);
  g.fillCircle(x, by, 2.4);
}

/** Lights-Out: a dusty moth orb, big eye-spotted wings beating, feathered antennae, amber eyes. */
export function drawMoth(g: G, tint: FearColorFn, x: number, y: number, ang: number, t: number, alpha: number): void {
  const base = tint(H.moth);
  const beat = Math.sin(t * 20);
  for (const sd of [-1, 1]) {
    const wx = x + sd * (16 + beat * 3);
    const wy = y - 4;
    g.fillStyle(tint(H.mothWing), alpha * 0.95);
    g.fillEllipse(wx, wy, 24 + beat * 4, 30);
    g.fillStyle(base, alpha * 0.6);
    g.fillEllipse(wx + sd * 2, wy - 4, 14, 16);
    // The eye-spot.
    g.fillStyle(tint(H.mothSpot), alpha);
    g.fillCircle(wx + sd * 2, wy + 2, 5);
    g.fillStyle(tint(H.eyeAmber), alpha * 0.8);
    g.fillCircle(wx + sd * 2, wy + 2, 2);
  }
  drawCritterOrb(g, x, y, 14, base, alpha);
  drawCritterGlint(g, x, y, 14, alpha);
  drawCritterEyes(g, x, y, 14, ang, alpha, { glow: tint(H.eyeAmber), squint: 0.4 });
  // Feathered antennae.
  for (const sd of [-1, 1]) {
    const ax0 = x + sd * 4;
    const ay0 = y - 12;
    const ax1 = x + sd * 13;
    const ay1 = y - 26;
    g.lineStyle(1.2, base, alpha);
    g.lineBetween(ax0, ay0, ax1, ay1);
    for (let i = 1; i <= 4; i++) {
      const u = i / 5;
      const px = ax0 + (ax1 - ax0) * u;
      const py = ay0 + (ay1 - ay0) * u;
      g.lineBetween(px, py, px + sd * 4, py + 2);
      g.lineBetween(px, py, px - sd * 2, py - 3);
    }
  }
  // Dust shaken off the wings.
  for (let i = 0; i < 5; i++) {
    const f = (t * 0.9 + i / 5) % 1;
    g.fillStyle(base, 0.5 * alpha * (1 - f));
    g.fillCircle(x + Math.sin(i * 3.1 + t) * 22, y + 8 + f * 26, 1.3);
  }
}

/** A thing leaving: it sinks into a pool of black and is gone. `k` 0..1. */
export function drawVanish(g: G, tint: FearColorFn, x: number, y: number, r: number, k: number, t: number, seed: number): void {
  shadowBlob(g, x, y + 6, r * (1.2 - 0.6 * k), r * (0.5 - 0.25 * k), seed, t, 0.12, tint(H.recess), 0.8 * (1 - k));
  const e = easeOut(k);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    g.fillStyle(tint(H.recess), 0.6 * (1 - k));
    g.fillCircle(x + Math.cos(a) * r * e, y + Math.sin(a) * r * 0.5 * e, 3 * (1 - k));
  }
}
