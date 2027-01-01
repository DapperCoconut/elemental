import Phaser from 'phaser';
import {
  AvatarSpec, BaseAvatar, ColorFn, TAU, drawCritterBall, drawCritterEyes, drawCritterGlint, shadeDark, shadeLight,
} from './ElementVisuals';

/**
 * Spore — a living mushroom warrior, the sporefield that covers the arena, and the spider-legged
 * spore drone that hides in it. Everything the kit draws lives here.
 *
 * The one rule that matters: a planted drone or decoy is drawn with **exactly** the same
 * `drawMushroom` and the same `rollLook` distribution as the baked field, so nothing but the real
 * drone's slow breathing gives it away.
 */

export type SporeColorFn = ColorFn;

export const SP = {
  // The warrior
  flesh: 0x8a55b0,
  fleshLit: 0xd2b2ea,
  fleshDeep: 0x4a2766,
  cap: 0x6a2c8e,
  capLit: 0x9a5cc8,
  capDeep: 0x3a1252,
  capRim: 0xc89ae8,
  spot: 0xf4e6d4,
  gill: 0x2a1238,
  gold: 0xf0c860,
  goldLit: 0xfff0b0,
  // The field (soil and mushroom palette)
  soil: 0x1c1424,
  soilLit: 0x281c34,
  moss: 0x2a3424,
  shadow: 0x000000,
  stemA: 0xe8dcc8,
  stemB: 0xcbb8d8,
  stemC: 0xb89a7a,
  capA: 0x7a3ea4,
  capB: 0x9a5cc8,
  // The three field mushrooms: dim and close together, so anything alive stands out over them.
  fieldCapA: 0x5c4676,
  fieldCapB: 0x4c3e68,
  fieldCapC: 0x6a4c74,
  fieldStem: 0x62586f,
  // Mines
  mine: 0xff8a1e,
  mineLit: 0xffd27a,
  mineDeep: 0x9a3c08,
  // Spores, clouds, healing
  spore: 0xb07ae0,
  sporeLit: 0xe2c8ff,
  sporeDeep: 0x5a2a7a,
  fog: 0x2e1440,
  fogLit: 0x6a3a8e,
  heal: 0x6ad06a,
  healLit: 0xc8ffb0,
  thread: 0x9ae890,
  hypno: 0x7a1ab0,
  white: 0xffffff,
  ink: 0x16121e,
};

/** One mushroom's look. Heights are in px: a fighter is ~44 tall; field mushrooms top out near that. */
export interface MushroomLook {
  /** Stem height (base to cap underside). */
  h: number;
  capR: number;
  cap: number;
  stem: number;
  /** 0 dome, 1 flat, 2 cone. */
  shape: number;
  spots: number;
  tilt: number;
  /** Phase for the spot layout. */
  sp: number;
}

/** A small seeded RNG (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The only three mushrooms there are, at the field's size: a spotted dome, a flat cap and a tall cone. */
const FIELD_LOOKS: MushroomLook[] = [
  { h: 23, capR: 13, cap: SP.fieldCapA, stem: SP.fieldStem, shape: 0, spots: 2, tilt: 0, sp: 0.6 },
  { h: 17, capR: 15, cap: SP.fieldCapB, stem: SP.fieldStem, shape: 1, spots: 0, tilt: 0, sp: 0 },
  { h: 27, capR: 11, cap: SP.fieldCapC, stem: SP.fieldStem, shape: 2, spots: 0, tilt: 0, sp: 0 },
];

/**
 * The one distribution every field mushroom, planted drone and decoy is rolled from: one of the three,
 * give or take a tenth. `size` scales it (small caps on the Q mound).
 */
export function rollLook(rand: () => number, size = 1): MushroomLook {
  const l = FIELD_LOOKS[Math.floor(rand() * FIELD_LOOKS.length)];
  const k = size * (0.9 + rand() * 0.2);
  return { ...l, h: l.h * k, capR: l.capR * k };
}

/** A clump of field mushrooms; everything between the clumps is bare ground. */
export interface Patch { x: number; y: number; rx: number; ry: number }

/**
 * The field's layout: staggered patches with clearings between. The right half is the left half
 * mirrored, because online each player sees the arena flipped and both have to see the same field.
 */
export function layField(b: Phaser.Geom.Rectangle, seed: number): { patches: Patch[]; shrooms: { x: number; y: number; look: MushroomLook }[] } {
  const rand = seeded(seed);
  // A room much bigger than the duel's spreads its patches out rather than growing more without end.
  const big = Math.max(1, Math.sqrt((b.width * b.height) / (180 * 200 * 70)));
  const cols = Math.max(3, Math.round(b.width / (180 * big)) | 1);
  const rows = Math.max(2, Math.round(b.height / (200 * big)));
  const cw = b.width / cols, ch = b.height / rows;
  const patches: Patch[] = [];
  const shrooms: { x: number; y: number; look: MushroomLook }[] = [];
  const mid = (cols - 1) / 2;
  const flip = (x: number): number => b.left + b.right - x;
  for (let c = 0; c <= mid; c++) {
    for (let r = 0; r < rows; r++) {
      const centre = c === mid;
      const size = 0.85 + rand() * 0.3;
      const p: Patch = {
        x: b.left + (c + 0.5) * cw + (centre ? 0 : (rand() - 0.5) * 36),
        y: b.top + (r + (c % 2 ? 0.62 : 0.42)) * ch + (rand() - 0.5) * 24,
        rx: 60 * size, ry: 48 * size,
      };
      patches.push(p);
      if (!centre) patches.push({ ...p, x: flip(p.x) });
      const mine: { x: number; y: number }[] = [];
      for (let i = 0; i < 90 && mine.length < 17; i++) {
        const a = rand() * TAU, d = Math.sqrt(rand());
        const x = p.x + Math.cos(a) * d * p.rx, y = p.y + Math.sin(a) * d * p.ry;
        const look = rollLook(rand);
        // The middle column mirrors itself: only its left half is rolled, clear of the line.
        if (centre && x > p.x - 9) continue;
        if (y < b.top + 22 || y > b.bottom - 6 || x < b.left + 14) continue;
        if (mine.some((m) => Math.hypot(m.x - x, (m.y - y) * 1.25) < 20)) continue;
        mine.push({ x, y });
        shrooms.push({ x, y, look }, { x: flip(x), y, look });
      }
    }
  }
  shrooms.sort((m, n) => m.y - n.y);
  return { patches, shrooms };
}

/** Total height of a mushroom above its base point. */
export function lookTop(l: MushroomLook): number { return l.h + l.capR * (l.shape === 1 ? 0.6 : 1); }

/**
 * A mushroom standing at base point (x, y). `breathe` 0…1 swells the cap (the real drone's tell);
 * `scale` grows it out of the ground (planting). One of the field's own drawn again over something hidden
 * behind it must pass `shadow` false: a second shadow is darker, and would point at what is hiding.
 */
export function drawMushroom(
  g: Phaser.GameObjects.Graphics, col: SporeColorFn, x: number, y: number, l: MushroomLook, alpha: number,
  breathe = 0, scale = 1, shadow = true,
): void {
  if (scale <= 0.02 || alpha <= 0.01) return;
  const s = scale;
  const h = l.h * s;
  const cr = l.capR * s * (1 + 0.07 * breathe);
  const lean = l.tilt * h;
  const cx = x + lean;
  const cy = y - h;
  // Ground shadow.
  if (shadow) {
    g.fillStyle(col(SP.shadow), 0.32 * alpha);
    g.fillEllipse(x + 1, y + 1, cr * 1.9, cr * 0.7);
  }
  // Stem: a tapered quad, lit on its left.
  const sw = Math.max(1.2, cr * 0.36);
  g.fillStyle(col(shadeDark(l.stem, 0.32)), alpha);
  g.fillPoints([
    { x: x - sw, y }, { x: x + sw, y }, { x: cx + sw * 0.7, y: cy }, { x: cx - sw * 0.7, y: cy },
  ], true);
  g.fillStyle(col(l.stem), alpha);
  g.fillPoints([
    { x: x - sw * 0.9, y: y - 0.5 }, { x: x + sw * 0.15, y: y - 0.5 }, { x: cx + sw * 0.05, y: cy }, { x: cx - sw * 0.6, y: cy },
  ], true);
  // Cap underside (gills) and the cap.
  const capCol = l.cap;
  g.fillStyle(col(shadeDark(capCol, 0.6)), alpha);
  g.fillEllipse(cx, cy + 0.6, cr * 2, cr * 0.62);
  if (l.shape === 0) {
    g.fillStyle(col(shadeDark(capCol, 0.25)), alpha);
    g.slice(cx, cy, cr, Math.PI, TAU, false);
    g.fillPath();
    g.fillStyle(col(capCol), alpha);
    g.slice(cx - cr * 0.08, cy - cr * 0.05, cr * 0.84, Math.PI, TAU, false);
    g.fillPath();
  } else if (l.shape === 1) {
    g.fillStyle(col(shadeDark(capCol, 0.25)), alpha);
    g.fillEllipse(cx, cy - cr * 0.18, cr * 2.1, cr * 0.95);
    g.fillStyle(col(capCol), alpha);
    g.fillEllipse(cx - cr * 0.08, cy - cr * 0.28, cr * 1.8, cr * 0.7);
  } else {
    g.fillStyle(col(shadeDark(capCol, 0.25)), alpha);
    g.fillTriangle(cx - cr, cy, cx + cr, cy, cx + cr * 0.08, cy - cr * 1.25);
    g.fillStyle(col(capCol), alpha);
    g.fillTriangle(cx - cr * 0.82, cy - 0.4, cx + cr * 0.55, cy - 0.4, cx + cr * 0.02, cy - cr * 1.12);
  }
  // Spots, then a highlight.
  if (l.spots > 0 && cr >= 4) {
    g.fillStyle(col(shadeLight(capCol, 0.4)), 0.8 * alpha);
    for (let i = 0; i < l.spots; i++) {
      const a = l.sp + i * 2.1;
      const rx = Math.cos(a) * cr * 0.5;
      const ry = -cr * (l.shape === 2 ? 0.45 : 0.35) - Math.abs(Math.sin(a)) * cr * 0.22;
      g.fillCircle(cx + rx, cy + ry, Math.max(0.7, cr * 0.13));
    }
  }
  g.fillStyle(col(shadeLight(capCol, 0.3)), 0.4 * alpha);
  g.fillEllipse(cx - cr * 0.38, cy - cr * (l.shape === 2 ? 0.55 : 0.5), cr * 0.55, cr * 0.22);
}

/**
 * A spore mine: a squat glowing orange cap, 10 px tall. Under a mushroom (`covered`) the enemy sees only
 * light spilling out round the stem; its owner always sees the cap.
 */
export function drawMine(
  g: Phaser.GameObjects.Graphics, col: SporeColorFn, x: number, y: number, alpha: number, ownerView: boolean, covered: boolean, t: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.2 + x);
  const hide = covered && !ownerView;
  g.fillStyle(col(SP.mine), (hide ? 0.13 + 0.05 * pulse : 0.16 + 0.1 * pulse) * alpha);
  g.fillEllipse(x, y, hide ? 24 : 30, hide ? 9 : 15);
  if (hide) return;
  g.fillStyle(col(SP.shadow), 0.4 * alpha);
  g.fillEllipse(x, y + 1, 17, 5);
  g.fillStyle(col(SP.stemA), alpha);
  g.fillRect(x - 2.5, y - 4, 5, 5);
  g.fillStyle(col(SP.mineDeep), alpha);
  g.fillEllipse(x, y - 4, 17, 6);
  g.slice(x, y - 4, 8.5, Math.PI, TAU, false);
  g.fillPath();
  g.fillStyle(col(SP.mine), alpha);
  g.slice(x, y - 4.4, 7.2, Math.PI, TAU, false);
  g.fillPath();
  g.fillStyle(col(SP.mineLit), (0.7 + 0.3 * pulse) * alpha);
  g.fillCircle(x - 3, y - 7, 1.7);
  g.fillCircle(x + 2.6, y - 6.4, 1.3);
  if (ownerView) {
    g.lineStyle(1.2, col(SP.mineLit), 0.55 * alpha);
    g.strokeEllipse(x, y - 2, 24, 14);
  }
}

/**
 * The spore drone moving about: an orb mushroom cap for a body with little spider legs that end
 * in ball feet, and big round eyes looking where it scuttles. `pop` 0…1 squashes it into the
 * ground as it plants.
 */
export function drawDrone(
  g: Phaser.GameObjects.Graphics, col: SporeColorFn, x: number, y: number, ang: number, walk: number, alpha: number,
  pop = 0, flash = 0,
): void {
  const r = 7.5 * (1 - 0.6 * pop);
  if (r <= 0.5) return;
  const bodyY = y - 6 * (1 - pop);
  g.fillStyle(col(SP.shadow), 0.32 * alpha);
  g.fillEllipse(x, y + 1, 18 * (1 - 0.4 * pop), 6);
  // Six spider legs: thin knees, ball feet that step in two alternating triplets.
  const ca = Math.cos(ang), sa = Math.sin(ang);
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1;
    const k = i % 3;
    const phase = walk * TAU + (k % 2 === 0 ? 0 : Math.PI) + (side > 0 ? Math.PI : 0);
    const lift = Math.max(0, Math.sin(phase)) * 2.2;
    const along = (k - 1) * 4.6 + Math.cos(phase) * 1.6;
    // Feet sit out to the sides of the heading.
    const fx = x + ca * along - sa * side * 9 * (1 - 0.5 * pop);
    const fy = y + sa * along * 0.6 + ca * side * 4 - lift;
    const kx = (x + fx) / 2 + (fx - x) * 0.1, ky = bodyY - 3 - lift * 0.5;
    g.lineStyle(1.4, col(SP.capDeep), alpha);
    g.lineBetween(x, bodyY, kx, ky);
    g.lineBetween(kx, ky, fx, fy);
    drawCritterBall(g, fx, fy, 1.8, col(SP.flesh), alpha);
  }
  // The body: a mushroom cap orb, stem stub underneath.
  g.fillStyle(col(SP.stemA), alpha);
  g.fillRoundedRect(x - 3, bodyY - 1, 6, 6 * (1 - pop) + 1, 2);
  const base = col(flash > 0 ? 0xffffff : SP.capB);
  g.fillStyle(shadeDark(base, 0.55), alpha);
  g.fillEllipse(x, bodyY - r * 0.2, r * 2.3, r * 1.9);
  g.fillStyle(shadeDark(base, 0.15), alpha);
  g.fillEllipse(x, bodyY - r * 0.28, r * 2.0, r * 1.62);
  g.fillStyle(base, alpha);
  g.fillEllipse(x, bodyY - r * 0.36, r * 1.62, r * 1.24);
  g.fillStyle(col(SP.spot), 0.95 * alpha);
  g.fillCircle(x - r * 0.55, bodyY - r * 0.75, r * 0.17);
  g.fillCircle(x + r * 0.5, bodyY - r * 0.8, r * 0.13);
  g.fillCircle(x + r * 0.05, bodyY - r * 1.0, r * 0.11);
  drawCritterGlint(g, x, bodyY - r * 0.3, r, alpha);
  if (pop < 0.6) drawCritterEyes(g, x, bodyY - r * 0.05, r * 1.1, ang, alpha * (1 - pop / 0.6));
}

/** A soft cloud of purple spores: a few drifting lobes and glittering motes. `k` is age 0…1. */
export function drawSporeCloud(
  g: Phaser.GameObjects.Graphics, col: SporeColorFn, x: number, y: number, r: number, k: number, seed: number, alpha: number,
): void {
  const grow = 0.55 + 0.45 * Math.min(1, k * 4);
  const fade = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
  const a = alpha * fade;
  if (a <= 0.01) return;
  const lobes = Math.max(3, Math.min(5, Math.round(r / 12)));
  g.fillStyle(col(SP.sporeDeep), 0.22 * a);
  g.fillCircle(x, y, r * grow);
  for (let i = 0; i < lobes; i++) {
    const ang = seed + (i / lobes) * TAU + k * 0.6;
    const d = r * 0.5 * grow;
    const lr = r * (0.42 + 0.14 * Math.sin(seed * 3 + i)) * grow;
    g.fillStyle(col(i % 2 ? SP.spore : SP.capB), 0.26 * a);
    g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.8, lr);
  }
  g.fillStyle(col(SP.sporeLit), 0.2 * a);
  g.fillCircle(x - r * 0.15, y - r * 0.18, r * 0.42 * grow);
  const motes = Math.max(2, Math.round(r / 10));
  for (let i = 0; i < motes; i++) {
    const ang = seed * 7 + i * 2.39996;
    const d = r * grow * (0.25 + ((i * 0.618) % 1) * 0.7);
    const rise = k * 10;
    g.fillStyle(col(SP.sporeLit), 0.7 * a * (0.5 + 0.5 * Math.sin(k * 20 + i)));
    g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.8 - rise, 1.1);
  }
}

/** The instant blast line of a Spore Burst, fading over `k` 0…1. */
export function drawBurstLine(
  g: Phaser.GameObjects.Graphics, col: SporeColorFn, x0: number, y0: number, x1: number, y1: number, k: number, seed: number,
): void {
  const a = 1 - k;
  if (a <= 0) return;
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const len = Math.hypot(x1 - x0, y1 - y0);
  const nx = -Math.sin(ang), ny = Math.cos(ang);
  g.lineStyle(9 * a + 2, col(SP.spore), 0.25 * a);
  g.lineBetween(x0, y0, x1, y1);
  g.lineStyle(3 * a + 1, col(SP.sporeLit), 0.75 * a);
  g.lineBetween(x0, y0, x1, y1);
  // Spores blown outward off the line.
  const n = Math.round(len / 34);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const off = Math.sin(seed + i * 1.7) * (4 + 14 * k);
    g.fillStyle(col(i % 2 ? SP.sporeLit : SP.spore), 0.8 * a);
    g.fillCircle(x0 + (x1 - x0) * u + nx * off, y0 + (y1 - y0) * u + ny * off, 1.4 + (i % 3) * 0.4);
  }
}

/** Crazy hypno eyes over a Shroomed fighter's face: white discs with spinning spirals. */
export function drawHypnoEyes(g: Phaser.GameObjects.Graphics, col: SporeColorFn, x: number, y: number, t: number, alpha: number): void {
  for (const side of [-1, 1]) {
    const ex = x + side * 7.2;
    const ey = y - 4;
    const wob = Math.sin(t * 9 + side) * 0.6;
    g.fillStyle(col(SP.white), alpha);
    g.fillCircle(ex, ey + wob, 5.2);
    g.lineStyle(1.3, col(SP.hypno), alpha);
    const spin = t * 10 * side;
    g.beginPath();
    for (let i = 0; i <= 22; i++) {
      const u = i / 22;
      const a = spin + u * TAU * 2.2;
      const rr = 0.4 + u * 4.4;
      const px = ex + Math.cos(a) * rr, py = ey + wob + Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.strokePath();
    g.fillStyle(col(SP.ink), alpha);
    g.fillCircle(ex, ey + wob, 1.1);
  }
  // A little ring of spores orbiting the head.
  for (let i = 0; i < 4; i++) {
    const a = t * 2.4 + i * (TAU / 4);
    g.fillStyle(col(SP.sporeLit), 0.7 * alpha);
    g.fillCircle(x + Math.cos(a) * 15, y - 20 + Math.sin(a) * 4, 1.3);
  }
}

/** Purple fog lying over the mushroom patches: the Shroomed fighter's own view only. The clearings stay readable. */
export function drawShroomFog(
  g: Phaser.GameObjects.Graphics, col: SporeColorFn, b: Phaser.Geom.Rectangle, patches: Patch[], t: number, k: number,
): void {
  if (k <= 0.01) return;
  g.fillStyle(col(SP.fog), 0.28 * k);
  g.fillRect(b.left, b.top, b.width, b.height);
  patches.forEach((p, i) => {
    const dx = Math.sin(t * 0.5 + i) * 5;
    g.fillStyle(col(SP.fog), 0.5 * k);
    g.fillEllipse(p.x + dx, p.y - 10, p.rx * 2.6, p.ry * 2.8);
    g.fillStyle(col(SP.fog), 0.75 * k);
    g.fillEllipse(p.x - dx, p.y - 12, p.rx * 2.2, p.ry * 2.4);
    g.fillStyle(col(SP.fogLit), 0.2 * k);
    g.fillEllipse(p.x - dx * 2, p.y - 20, p.rx * 1.5, p.ry * 1.3);
  });
}

/** The thick choking cloud at the very edges of the victim's screen. Never over the middle. */
export function drawChokeVignette(g: Phaser.GameObjects.Graphics, col: SporeColorFn, w: number, h: number, t: number, k: number): void {
  if (k <= 0.01) return;
  const band = 26 + 8 * Math.sin(t * 1.3);
  g.fillStyle(col(SP.sporeDeep), 0.45 * k);
  g.fillRect(0, 0, w, band * 0.6);
  g.fillRect(0, h - band * 0.6, w, band * 0.6);
  g.fillRect(0, 0, band * 0.6, h);
  g.fillRect(w - band * 0.6, 0, band * 0.6, h);
  const n = 22;
  for (let i = 0; i < n; i++) {
    const u = (i / n + t * 0.02) % 1;
    const per = 2 * (w + h);
    let d = u * per;
    let px: number, py: number;
    if (d < w) { px = d; py = 0; } else if ((d -= w) < h) { px = w; py = d; } else if ((d -= h) < w) { px = w - d; py = h; } else { d -= w; px = 0; py = h - d; }
    const rr = band * (0.9 + 0.4 * Math.sin(t * 2 + i * 1.3));
    g.fillStyle(col(i % 2 ? SP.spore : SP.capA), 0.3 * k);
    g.fillCircle(px, py, rr);
  }
}

/** Spores coiling round a choking victim (everyone sees this). */
export function drawChokeSwirl(g: Phaser.GameObjects.Graphics, col: SporeColorFn, x: number, y: number, t: number, power: number): void {
  for (let i = 0; i < 5; i++) {
    const a = t * 2.2 + i * (TAU / 5);
    const rr = 24 + 4 * Math.sin(t * 3 + i);
    g.fillStyle(col(i % 2 ? SP.spore : SP.sporeDeep), 0.3 + 0.2 * power);
    g.fillCircle(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7, 6 + 3 * power);
  }
  g.fillStyle(col(SP.sporeLit), 0.5);
  for (let i = 0; i < 5; i++) {
    const a = -t * 3 + i * 1.3;
    g.fillCircle(x + Math.cos(a) * 14, y - 6 + Math.sin(a) * 9, 1.2);
  }
}

/** Decompose: a green aura rising from the caster. */
export function drawDecomposeAura(g: Phaser.GameObjects.Graphics, col: SporeColorFn, x: number, y: number, t: number): void {
  g.fillStyle(col(SP.heal), 0.1);
  g.fillCircle(x, y, 34 + 2 * Math.sin(t * 3));
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.7 + i / 3) % 1;
    g.lineStyle(2, col(SP.heal), 0.5 * (1 - k));
    g.strokeEllipse(x, y + 18 - k * 30, 44 - k * 14, 14 - k * 4);
  }
  for (let i = 0; i < 6; i++) {
    const k = (t * 0.9 + i / 6) % 1;
    const a = i * 1.7;
    g.fillStyle(col(SP.healLit), 0.8 * (1 - k));
    g.fillCircle(x + Math.cos(a) * 18, y + 14 - k * 40, 1.6);
  }
}

/** A thread of mycelium from the caster to a drone, motes of life flowing home along it. */
export function drawThread(
  g: Phaser.GameObjects.Graphics, col: SporeColorFn, x0: number, y0: number, x1: number, y1: number, t: number, seed: number,
): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 4) return;
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const nx = -Math.sin(ang), ny = Math.cos(ang);
  const n = Math.max(6, Math.round(len / 18));
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const wob = Math.sin(u * 9 + seed + t * 1.5) * 5 * Math.sin(u * Math.PI);
    pts.push({ x: x0 + (x1 - x0) * u + nx * wob, y: y0 + (y1 - y0) * u + ny * wob });
  }
  g.lineStyle(1, col(SP.thread), 0.45);
  g.strokePoints(pts, false);
  for (let m = 0; m < 2; m++) {
    const u = 1 - ((t * 0.5 + m / 2 + seed * 0.1) % 1);
    const i = Math.min(n, Math.floor(u * n));
    const p = pts[i];
    g.fillStyle(col(SP.healLit), 0.75);
    g.fillCircle(p.x, p.y, 1.6);
  }
}

/** Shroom in a Sporefield: the warrior gone to mushrooms, a mound of caps over the body. */
export function drawFungalMound(
  g: Phaser.GameObjects.Graphics, col: SporeColorFn, x: number, y: number, t: number, looks: MushroomLook[], grow: number,
): void {
  g.fillStyle(col(SP.shadow), 0.35);
  g.fillEllipse(x, y + 18, 56 * grow, 16 * grow);
  g.fillStyle(col(SP.soil), 1);
  g.fillEllipse(x, y + 8, 50 * grow, 30 * grow);
  g.fillStyle(col(SP.moss), 1);
  g.fillEllipse(x - 2, y + 4, 42 * grow, 22 * grow);
  for (let i = 0; i < looks.length; i++) {
    const a = i * 2.39996;
    const d = (i / looks.length) * 20;
    const px = x + Math.cos(a) * d;
    const py = y + 12 + Math.sin(a) * d * 0.5;
    drawMushroom(g, col, px, py, looks[i], 1, 0.4 + 0.4 * Math.sin(t * 1.4 + i), grow);
  }
  for (let i = 0; i < 4; i++) {
    const k = (t * 0.4 + i / 4) % 1;
    g.fillStyle(col(SP.sporeLit), 0.6 * (1 - k));
    g.fillCircle(x + Math.sin(i * 2.1) * 16, y - 6 - k * 30, 1.4);
  }
}

/** Owner's eyes only: a small pointer over the real drone, a fainter one over a decoy, and a sliver of health. */
export function drawOwnerMark(g: Phaser.GameObjects.Graphics, col: SporeColorFn, x: number, y: number, t: number, hpK: number, decoy: boolean): void {
  const top = y - 48 + Math.sin(t * 3) * 1.5;
  const w = decoy ? 4 : 6;
  g.fillStyle(col(decoy ? SP.spot : SP.sporeLit), decoy ? 0.4 : 0.95);
  g.fillTriangle(x - w, top - w, x + w, top - w, x, top + 2);
  if (!decoy && hpK < 0.999) {
    g.lineStyle(2, col(SP.heal), 0.8);
    g.beginPath();
    g.arc(x, y - 6, 16, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, hpK));
    g.strokePath();
  }
}

// ── The warrior ─────────────────────────────────────────────────────────────

const SPORE_AVATAR: AvatarSpec = {
  hands: [
    { r: 6.2, color: SP.fleshDeep, alpha: 1 },
    { r: 5, color: SP.flesh, alpha: 1, ox: -0.4, oy: -0.4 },
    { r: 1.8, color: SP.fleshLit, alpha: 0.9, ox: -1.6, oy: -1.8 },
  ],
  eyeWhite: 0xfff6ee,
  eyePupil: 0x24102e,
  squash: { div: 14, x: 0.4, y: 0.24 },
};

/**
 * A living mushroom warrior: a mauve orb of mushroom flesh wearing a great spotted purple cap,
 * gills underneath, spores sifting off its rim. Mastered: the cap's rim and spots glow gold and a
 * ring of luminous spores orbits the crown.
 */
export class SporeAvatar extends BaseAvatar {
  /** 0…1 flare on a cast. Decays on its own. */
  flare = 0;
  /** 0…1 Decompose's green glow. */
  heal = 0;

  constructor(scene: Phaser.Scene, tint: SporeColorFn, depth = 6) {
    super(scene, tint, depth, SPORE_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 320);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(0, (arc) => arc.setRadius(on ? 7.4 : 6.2));
    this.forEachHandLayer(2, (arc) => arc.setFillStyle(this.tint(on ? SP.goldLit : SP.fleshLit), 0.9));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    g.fillStyle(col(SP.shadow), 0.3 * alpha);
    g.fillEllipse(x, y + 21, 44, 10);
    if (this.flare > 0) {
      g.fillStyle(col(SP.spore), 0.14 * this.flare * alpha);
      g.fillCircle(x, y, 32 + 2 * Math.sin(this.t * 5));
    }
    if (this.heal > 0.02) {
      g.fillStyle(col(SP.heal), 0.12 * this.heal * alpha);
      g.fillCircle(x, y, 30);
    }
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // Faint fibrous streaks of mushroom flesh, running up the body.
    g.lineStyle(0.9, col(SP.fleshLit), 0.28 * alpha);
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(x + i * 5, y + 18 - Math.abs(i));
      g.lineTo(x + i * 4.2, y + 6);
      g.strokePath();
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const m = this.mastered;
    const lean = Math.cos(this.facing) * 1.6;
    const cx = x + lean;
    const cy = y - 17;
    const w = 26;
    const bob = Math.sin(this.t * 2.6) * 0.8;
    // Gills under the brim.
    g.fillStyle(col(SP.gill), alpha);
    g.fillEllipse(cx, cy + 1.5 + bob, w * 2, 8);
    g.lineStyle(0.7, col(SP.capLit), 0.5 * alpha);
    for (let i = -6; i <= 6; i++) g.lineBetween(cx, cy + 1 + bob, cx + i * 3.8, cy + 3.8 + bob);
    // The cap: a wide spotted dome.
    g.fillStyle(col(SP.capDeep), alpha);
    g.slice(cx, cy + bob, w, Math.PI, TAU, false);
    g.fillPath();
    g.fillStyle(col(SP.cap), alpha);
    g.slice(cx - 1.5, cy - 0.6 + bob, w - 3, Math.PI, TAU, false);
    g.fillPath();
    g.fillStyle(col(SP.capLit), alpha);
    g.slice(cx - 4, cy - 2 + bob, w - 11, Math.PI * 1.05, Math.PI * 1.75, false);
    g.fillPath();
    // Rim.
    g.lineStyle(m ? 2.2 : 1.4, col(m ? SP.gold : SP.capRim), 0.9 * alpha);
    g.beginPath();
    g.arc(cx, cy + bob, w - 0.5, Math.PI, TAU, false);
    g.strokePath();
    // Spots.
    const spots: Array<[number, number, number]> = [[-14, -6, 3.2], [-4, -15, 3.6], [8, -10, 3], [17, -4, 2.2], [-19, -1, 1.8], [2, -4, 2]];
    for (const [sx, sy, sr] of spots) {
      if (m) {
        g.fillStyle(col(SP.goldLit), 0.3 * alpha);
        g.fillCircle(cx + sx, cy + sy + bob, sr + 2);
      }
      g.fillStyle(col(m ? SP.goldLit : SP.spot), alpha);
      g.fillCircle(cx + sx, cy + sy + bob, sr);
    }
    g.fillStyle(col(SP.white), 0.5 * alpha);
    g.fillEllipse(cx - 9, cy - 13 + bob, 9, 3.4);
    // Spores sifting off the brim.
    const n = 5 + Math.round(this.flare * 6);
    for (let i = 0; i < n; i++) {
      const k = (this.t * 0.45 + i / n) % 1;
      const px = cx + Math.sin(i * 2.7) * w * 0.9;
      const py = cy + 4 + k * 26;
      g.fillStyle(col(m ? SP.goldLit : SP.sporeLit), 0.6 * (1 - k) * alpha);
      g.fillCircle(px + Math.sin(this.t * 2 + i) * 2, py, 1.1);
    }
    if (m) {
      // Mastered only: a ring of luminous spores orbiting the crown.
      for (let i = 0; i < 6; i++) {
        const a = this.t * 1.6 + i * (TAU / 6);
        g.fillStyle(col(SP.goldLit), 0.85 * alpha);
        g.fillCircle(cx + Math.cos(a) * 30, cy - 6 + Math.sin(a) * 7, 2);
      }
    }
  }
}
