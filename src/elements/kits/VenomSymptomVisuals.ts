import Phaser from 'phaser';
import { ACID, AcidColorFn, AcidTones, POISONS, PoisonKind, acidBlob } from './AcidVisuals';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb, shadeDark, shadeLight } from './ElementVisuals';

/**
 * How Venom's symptoms look. Every function draws one thing at one point and keeps no state, so
 * the kit and the Codex previews share them.
 */

type G = Phaser.GameObjects.Graphics;
const TAU = Math.PI * 2;

const mixColor = (a: number, b: number, k: number): number => {
  const ch = (s: number): number => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

export interface SickLook {
  rot: boolean;
  para: boolean;
  purge: boolean;
  melt: boolean;
  /** Down and thrashing, and the twitch just before it. */
  fit: boolean;
  warn: boolean;
  /** 0–1: how much of the health chunks can take is gone. The bites stay after the poison does. */
  eaten: number;
  /** 0–1: how deep in a sinkhole. */
  mire: number;
  /** The body's own colour, and the way it is looking. */
  color: number;
  face: number;
}

function zigzag(g: G, x: number, y: number, a: number, len: number, seed: number): void {
  g.beginPath();
  g.moveTo(x, y);
  for (let i = 1; i <= 4; i++) {
    const d = (len * i) / 4, side = (i % 2 ? 1 : -1) * (4 + (Math.sin(seed * 7 + i) + 1) * 2);
    g.lineTo(x + Math.cos(a) * d - Math.sin(a) * side, y + Math.sin(a) * d + Math.cos(a) * side);
  }
  g.strokePath();
}

/**
 * A body gone to goo: a wide slumped mound over where it stood, lobes sliding off it into a
 * puddle, and the eyes still floating in it, one lower than the other. `face` null leaves them out.
 */
export function drawGoo(g: G, x: number, y: number, base: number, t: number, face: number | null, alpha: number): void {
  const wob = Math.sin(t * 3.2), dark = shadeDark(base, 0.42), lite = shadeLight(base, 0.4);
  // The puddle, its rim creeping out in tongues.
  g.fillStyle(shadeDark(base, 0.62), 0.8 * alpha);
  g.fillEllipse(x, y + 20, 88 + wob * 3, 28);
  g.fillStyle(dark, alpha);
  g.fillEllipse(x, y + 18, 80 + wob * 3, 23);
  for (let i = 0; i < 7; i++) {
    const a = 0.25 + i * 0.44, r = 38 + Math.sin(t * 2.3 + i * 1.9) * 5;
    g.fillEllipse(x + Math.cos(a) * r, y + 18 + Math.sin(a) * r * 0.32, 17, 10);
  }
  // The mound: three slumped tiers, each sliding a little on the one below.
  g.fillStyle(shadeDark(base, 0.2), alpha);
  g.fillEllipse(x + wob * 1.5, y + 13, 62, 26);
  g.fillStyle(base, alpha);
  g.fillEllipse(x - wob * 1.2, y + 5, 47 - wob, 30 + wob);
  g.fillEllipse(x + wob * 1.8, y - 5, 33, 22);
  // Runs down the front, fat at the end.
  for (let i = 0; i < 5; i++) {
    const p = (t * 0.45 + i * 0.41) % 1, dx = x - 20 + i * 10, y0 = y + 1 + Math.abs(i - 2) * 3, len = 5 + p * 15;
    g.fillStyle(shadeDark(base, 0.1), alpha * (1 - p * 0.5));
    g.fillRoundedRect(dx - 2.4, y0, 4.8, len, 2.4);
    g.fillCircle(dx, y0 + len, 3.6);
  }
  g.fillStyle(lite, 0.75 * alpha);
  g.fillEllipse(x - 9 + wob * 1.8, y - 10, 11, 5);
  g.fillEllipse(x - 24, y + 11, 9, 3.4);
  g.fillCircle(x + 26, y + 17 + wob, 2);
  if (face === null) return;
  for (const side of [-1, 1]) {
    const ex = x + side * 9 + Math.cos(face) * 3 + wob * 1.2, ey = y - 1 + side * 2.4 + Math.sin(t * 2 + side) * 1.2;
    g.fillStyle(0xffffff, alpha);
    g.fillEllipse(ex, ey, 11, 12.5);
    g.fillStyle(0x16121e, alpha);
    g.fillCircle(ex + Math.cos(face) * 2.4, ey + Math.sin(face) * 2.2 + 0.6, 3.1);
    g.fillStyle(base, alpha);
    g.fillEllipse(ex, ey - 5.4, 12.5, 5.4);
  }
}

/** Everything wrong with one body, drawn over it. */
export function drawSick(g: G, x: number, y: number, t: number, s: SickLook): void {
  if (s.melt) {
    drawGoo(g, x, y, mixColor(s.color, POISONS[3].color, 0.3), t, s.fit ? null : s.face, 1);
  }
  if (s.rot || s.eaten > 0) {
    // Bites out of the outline: more of them the more has gone.
    const n = Math.min(6, (s.rot ? 1 : 0) + Math.ceil(s.eaten * 5));
    for (let i = 0; i < n; i++) {
      const a = 0.7 + i * 2.39, bx = x + Math.cos(a) * 18, by = y + Math.sin(a) * 18, r = 5 + (i % 3) * 1.4;
      g.fillStyle(0x24100c, 0.92);
      g.fillCircle(bx, by, r);
      g.fillStyle(shadeDark(POISONS[0].color, 0.35), 0.95);
      g.fillCircle(bx - Math.cos(a) * 1.6, by - Math.sin(a) * 1.6, r * 0.62);
      g.fillStyle(shadeLight(POISONS[0].color, 0.35), 0.8);
      g.fillCircle(bx - Math.cos(a) * 2.8 - 0.8, by - Math.sin(a) * 2.8 - 0.8, r * 0.22);
    }
    if (s.rot) {
      for (let i = 0; i < 4; i++) {
        const p = (t * 1.3 + i / 4) % 1;
        g.fillStyle(i % 2 ? s.color : POISONS[0].color, 1 - p);
        g.fillCircle(x - 14 + i * 9.5 + Math.sin(t * 3 + i * 2) * 2, y + 8 + p * 18, 2.4 - p);
      }
    }
  }
  if (s.purge) {
    // Green about the gills: bubbles climbing out of the mouth, and a queasy swirl overhead.
    for (let i = 0; i < 4; i++) {
      const p = (t * 0.9 + i / 4) % 1;
      g.fillStyle(i % 2 ? 0x9fd64a : POISONS[2].color, (1 - p) * 0.9);
      g.fillCircle(x + Math.sin(t * 5 + i * 1.8) * 5, y + 3 - p * 22, 1.6 + p * 2.6);
    }
    g.lineStyle(2, 0x9fd64a, 0.85);
    g.beginPath();
    for (let i = 0; i <= 18; i++) {
      const u = i / 18, a = u * TAU * 1.7 + t * 4, r = 2 + u * 7;
      const px = x + Math.cos(a) * r, py = y - 34 + Math.sin(a) * r * 0.5;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.strokePath();
  }
  if (s.para || s.warn || s.fit) {
    const n = s.fit ? 8 : s.warn ? 5 : 2;
    const beat = Math.floor(t * (s.fit ? 22 : s.warn ? 18 : 6));
    g.lineStyle(s.fit ? 2.6 : s.warn ? 2.2 : 1.5, POISONS[1].color, s.fit || s.warn ? 1 : 0.7);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + beat * 1.3;
      zigzag(g, x + Math.cos(a) * 15, y + Math.sin(a) * 15, a, s.fit ? 25 : 13, beat + i);
    }
    if (s.warn && !s.fit) {
      // The tell: a ring closing on them.
      g.lineStyle(2.5, ACID.white, 0.5 + 0.5 * Math.sin(t * 40));
      g.strokeCircle(x, y, 30 + Math.sin(t * 34) * 3);
    }
    if (s.fit) {
      // Spirals where the eyes were.
      for (const side of [-1, 1]) {
        g.fillStyle(0xffffff, 1);
        g.fillCircle(x + side * 7, y - 4, 5.6);
        g.lineStyle(1.4, 0x2a2208, 1);
        g.beginPath();
        for (let i = 0; i <= 14; i++) {
          const a = (i / 14) * TAU * 1.8 + t * 14 * side, r = (i / 14) * 4.6;
          if (i === 0) g.moveTo(x + side * 7, y - 4); else g.lineTo(x + side * 7 + Math.cos(a) * r, y - 4 + Math.sin(a) * r);
        }
        g.strokePath();
      }
    }
  }
  if (s.mire > 0) {
    // The floor climbing up them.
    const h = 6 + s.mire * 26;
    g.fillStyle(POISONS[3].dark, 0.9);
    g.fillEllipse(x, y + 24 - h * 0.45, 56, 12 + h * 0.7);
    g.fillStyle(POISONS[3].color, 0.85);
    g.fillEllipse(x, y + 24 - h * 0.7, 48, 8 + h * 0.3);
    g.fillStyle(shadeLight(POISONS[3].color, 0.4), 0.8);
    for (let i = 0; i < 3; i++) g.fillCircle(x - 15 + i * 15, y + 23 - h * 0.75 + Math.sin(t * 5 + i * 2) * 2, 2.2);
  }
}

/** A lump of somebody: an uneven clod in their colour with a raw underside. `p` is its flight, 0–1. */
export function drawGib(g: G, x: number, y: number, color: number, seed: number, p: number, alpha: number): void {
  if (p >= 1) { g.fillStyle(0x140a06, 0.3 * alpha); g.fillEllipse(x, y + 5, 15, 5); }
  g.fillStyle(shadeDark(color, 0.5), alpha);
  acidBlob(g, x, y, 7.4, p * 6, seed, 6);
  g.fillStyle(color, alpha);
  acidBlob(g, x, y - 1, 5.6, p * 6, seed, 6);
  g.fillStyle(shadeDark(POISONS[0].color, 0.2), alpha);
  g.fillEllipse(x + 1.6, y + 2.6, 6, 3.4);
  g.fillStyle(shadeLight(color, 0.5), alpha * 0.85);
  g.fillCircle(x - 2.2, y - 2.8, 1.5);
}

/** The organ that came up: a fat pulsing bean with tubes, on a smear of acid. */
export function drawOrgan(g: G, x: number, y: number, t: number, seed: number, alpha: number): void {
  const beat = 1 + Math.max(0, Math.sin(t * 6 + seed)) * 0.16;
  g.fillStyle(0x6fae24, 0.45 * alpha);
  g.fillEllipse(x, y + 7, 30, 11);
  g.lineStyle(4, 0x7a1630, alpha);
  g.lineBetween(x + 4, y - 6, x + 9, y - 13);
  g.lineBetween(x - 3, y - 7, x - 5, y - 13);
  g.fillStyle(0x7a1630, alpha);
  g.fillCircle(x - 4 * beat, y, 9 * beat);
  g.fillCircle(x + 5 * beat, y - 1, 8 * beat);
  g.fillStyle(0xd8405a, alpha);
  g.fillCircle(x - 4 * beat, y - 1, 6.8 * beat);
  g.fillCircle(x + 5 * beat, y - 2, 5.8 * beat);
  g.fillStyle(0xffb0bd, alpha * 0.9);
  g.fillEllipse(x - 6, y - 4, 5, 3);
  g.lineStyle(1.6, 0xffe08a, alpha * (0.4 + 0.4 * Math.sin(t * 5)));
  g.strokeCircle(x, y, 19);
}

/** A loose chunk of the venom, up on its own feet and looking for someone. */
export function drawCrawler(g: G, x: number, y: number, ang: number, t: number, seed: number, home: boolean): void {
  const base = home ? mixColor(ACID.neon, POISONS[3].color, 0.5) : ACID.neon;
  const step = Math.sin(t * 18 + seed);
  g.fillStyle(0x0c1406, 0.35);
  g.fillEllipse(x, y + 9, 20, 7);
  for (const side of [-1, 1]) drawCritterBall(g, x + side * 5 + Math.cos(ang) * step * side * 3, y + 7 - Math.max(0, step * side) * 3, 3.2, shadeDark(base, 0.25), 1);
  drawCritterOrb(g, x, y - Math.abs(step) * 1.6, 8.5, base, 1);
  g.fillStyle(shadeDark(POISONS[0].color, 0.15), 0.95);
  g.fillEllipse(x - Math.cos(ang) * 5, y + 2, 6, 4);
  drawCritterEyes(g, x, y - Math.abs(step) * 1.6, 8.5, ang, 1, { brow: home ? 0 : 0.6 });
}

/** The skin left standing over a dive: the doctor's own shape, deflated, stitched and empty-eyed. */
export function drawHost(g: G, tint: AcidColorFn, tones: AcidTones, x: number, y: number, t: number, ang: number, alpha: number): void {
  const sag = Math.sin(t * 2.2) * 1.5;
  const base = tint(tones.body);
  g.fillStyle(0x0c1406, 0.4 * alpha);
  g.fillEllipse(x, y + 21, 48, 14);
  for (const side of [-1, 1]) {
    drawCritterBall(g, x + side * 11, y + 19, 6, shadeDark(base, 0.3), alpha);
    drawCritterBall(g, x + side * 23, y + 7 + sag * side, 6, base, alpha);
  }
  drawCritterOrb(g, x, y + sag * 0.4, 20, base, alpha);
  // Sutures down the front.
  g.lineStyle(1.8, tint(ACID.rot), alpha);
  g.lineBetween(x, y + 4, x + 1, y + 18);
  for (let i = 0; i < 4; i++) g.lineBetween(x - 3.4, y + 6 + i * 3.4, x + 4, y + 7 + i * 3.4);
  // The beak, drooping, and two holes where it should be looking at you.
  const dx = Math.cos(ang);
  g.fillStyle(0xd8c79a, alpha);
  g.fillTriangle(x + dx * 5 - 5, y - 2, x + dx * 5 + 5, y - 2, x + dx * 20, y + 9 + sag);
  g.fillStyle(0x9b8757, alpha);
  g.fillTriangle(x + dx * 5 - 3, y + 1, x + dx * 5 + 4, y + 1, x + dx * 20, y + 9 + sag);
  for (const side of [-1, 1]) {
    g.fillStyle(0x0a0f06, alpha);
    g.fillCircle(x + side * 7 + dx * 3, y - 6, 4.6);
    g.lineStyle(1.4, 0xd8c79a, alpha);
    g.strokeCircle(x + side * 7 + dx * 3, y - 6, 4.8);
  }
  drawCritterGlint(g, x, y, 20, alpha * 0.6);
  // Pressure building inside.
  const p = (t * 0.8) % 1;
  g.fillStyle(tint(tones.hot), (1 - p) * 0.8 * alpha);
  g.fillCircle(x + 9, y + 10 - p * 24, 2 + p * 2);
}

/** The Test Subject: a pale copy in the enemy's colour, half grown out of the acid, wired and labelled. */
export function drawSubject(
  g: G, tint: AcidColorFn, tones: AcidTones, x: number, y: number, color: number, t: number, grow: number, alpha: number, dosed: readonly boolean[],
): void {
  const base = mixColor(color, 0xb9c9a0, 0.45);
  const h = (1 - grow) * 26;
  const by = y + h + Math.sin(t * 2.6) * 1.2;
  g.fillStyle(tint(tones.rind), 0.9 * alpha);
  acidBlob(g, x, y + 19, 31 * (0.5 + grow * 0.5), t, 2.2, 8);
  g.fillStyle(tint(tones.live), 0.85 * alpha);
  acidBlob(g, x, y + 18, 24 * (0.5 + grow * 0.5), t, 4.6, 7);
  for (const side of [-1, 1]) drawCritterBall(g, x + side * 22, by + 5 + Math.sin(t * 3 + side) * 2, 6 * grow + 1, base, alpha);
  drawCritterOrb(g, x, by, 19 * (0.5 + grow * 0.5), base, alpha);
  // Blotches, a cross-stitched scalp, and lids too heavy to open.
  g.fillStyle(shadeDark(base, 0.3), 0.6 * alpha);
  g.fillCircle(x - 10, by + 6, 3.4);
  g.fillCircle(x + 11, by - 2, 2.6);
  g.fillCircle(x + 5, by + 11, 2.8);
  g.lineStyle(1.6, 0x2a3018, alpha);
  g.lineBetween(x - 8, by - 14, x + 6, by - 16);
  for (let i = 0; i < 4; i++) g.lineBetween(x - 7 + i * 4, by - 17, x - 6 + i * 4, by - 12);
  drawCritterEyes(g, x, by, 19, Math.PI / 2, alpha, { squint: 0.8, brow: -0.7 });
  // The drip feeding it, and a lamp for every poison already in.
  g.lineStyle(2, 0xc9d8b8, 0.85 * alpha);
  g.beginPath();
  g.moveTo(x + 13, by - 8);
  g.lineTo(x + 24, by - 24);
  g.lineTo(x + 24, by - 32);
  g.strokePath();
  g.fillStyle(0xe8f4dc, 0.55 * alpha);
  g.fillRoundedRect(x + 18, by - 48, 12, 17, 3);
  g.fillStyle(tint(tones.hot), 0.9 * alpha);
  g.fillRoundedRect(x + 19.5, by - 42 + Math.sin(t * 3), 9, 9, 2);
  dosed.forEach((on, k) => {
    g.fillStyle(on ? POISONS[k].color : 0x23291a, alpha);
    g.fillCircle(x - 15 + k * 10, by - 30, on ? 4 + Math.sin(t * 9) * 0.6 : 2.6);
  });
}

/** What a filled bomb leaves: the cloud, the gas, the drain, the hole. `p` is the drain's pull, 0–1. */
export function drawZone(g: G, kind: PoisonKind, x: number, y: number, r: number, t: number, alpha: number, p = 0): void {
  const c = POISONS[kind];
  if (kind === 0 || kind === 1) {
    // Billows that roll over one another.
    for (let i = 0; i < 11; i++) {
      const a = i * 2.39 + t * (kind === 0 ? 0.35 : 1.5), d = r * (0.12 + 0.72 * ((i * 0.37) % 1));
      const br = r * (0.26 + 0.07 * Math.sin(t * 2 + i));
      g.fillStyle(i % 3 === 0 ? c.dark : c.color, (i % 3 === 0 ? 0.3 : 0.17) * alpha);
      g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85, br);
    }
    if (kind === 0) {
      // The things in it doing the eating.
      for (let i = 0; i < 16; i++) {
        const a = i * 1.7 + t * (1.1 + (i % 4) * 0.35), d = r * (0.2 + 0.7 * ((i * 0.61) % 1));
        const px = x + Math.cos(a) * d, py = y + Math.sin(a * 1.2) * d * 0.8;
        g.fillStyle(0x24100c, 0.95 * alpha);
        g.fillCircle(px, py, 2.6);
        g.fillStyle(shadeLight(c.color, 0.4), alpha);
        g.fillCircle(px + 1, py - 0.8, 1);
      }
    } else {
      g.lineStyle(2, c.color, alpha);
      for (let i = 0; i < 7; i++) zigzag(g, x + Math.cos(i * 2.39) * r * 0.5, y + Math.sin(i * 2.39) * r * 0.45, i + Math.floor(t * 16), r * 0.32, i + Math.floor(t * 16));
    }
    g.lineStyle(2, c.color, 0.55 * alpha);
    g.strokeCircle(x, y, r);
    return;
  }
  if (kind === 2) {
    // A drain, winding tighter as it pulls.
    for (let arm = 0; arm < 5; arm++) {
      g.lineStyle(4 - p * 1.5, arm % 2 ? 0x9fd64a : c.color, 0.8 * alpha);
      g.beginPath();
      for (let i = 0; i <= 16; i++) {
        const u = i / 16, a = (arm / 5) * TAU + u * (2.4 + p * 2.6) - t * 7, d = r * 1.3 * (1 - u) * (1 - p * 0.35);
        if (i === 0) g.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); else g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      g.strokePath();
    }
    g.fillStyle(c.dark, 0.9 * alpha);
    g.fillCircle(x, y, 12 + p * 14);
    return;
  }
  // The sinkhole: rings stepping down into the dark, with the rim sliding in.
  for (let i = 0; i < 5; i++) {
    g.fillStyle(mixColor(c.color, 0x14051c, 0.25 + i * 0.17), (i === 0 ? 0.75 : 0.95) * alpha);
    acidBlob(g, x, y + i * 1.6, r * (1 - i * 0.19), t * (0.6 + i * 0.25), 1.3 + i, 8);
  }
  for (let i = 0; i < 9; i++) {
    const u = (t * 0.35 + i / 9) % 1, a = i * 2.39 + u * 1.2, d = r * (1 - u) * 0.95;
    g.fillStyle(shadeLight(c.color, 0.35), (1 - u) * alpha);
    g.fillEllipse(x + Math.cos(a) * d, y + Math.sin(a) * d, 7 * (1 - u) + 2, 4 * (1 - u) + 1.5);
  }
}
