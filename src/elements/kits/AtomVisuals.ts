import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Atom — the rig is one glowing electric-blue orb, a soft electron cloud with its nucleus showing
 * through the middle (a knot of red protons and slate neutrons), and three faint orbital rings
 * tilted round it the way every atom diagram draws them. Ball hands are little glowing electrons.
 *
 * Everything AtomKit puts on the field is drawn here: orbiting electrons, the loose atoms of
 * Subatomic Chaos (nucleus + electrons on tilted rings), their blasts, the fluorine atom of
 * Fluorine Drain and the electrons it tears loose, the covalent bond of Bondsmith, and the inside
 * of a body during Intrusion.
 */

export const AT = {
  cloud: 0x4fc3ff,
  cloudLit: 0xbfeaff,
  cloudDeep: 0x1f6fb8,
  proton: 0xff5a4e,
  protonLit: 0xffb0a0,
  neutron: 0x8a98b8,
  neutronLit: 0xd4dcf0,
  electron: 0x7ff6ff,
  electronCore: 0xffffff,
  ring: 0x9fe4ff,
  fluorine: 0xd8f05a,
  fluorineDeep: 0x8aa82a,
  bond: 0xfff3a0,
  blast: 0xffffff,
  gold: 0xffd45a,
};

const ATOM_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.6, color: AT.electron, alpha: 0.22 },
    { r: 5.6, color: AT.cloud, alpha: 0.9 },
    { r: 3.6, color: AT.electron, alpha: 0.95 },
    { r: 1.6, color: AT.electronCore, alpha: 0.95, ox: -1.2, oy: -1.2 },
  ],
  eyeWhite: 0xf2fbff,
  eyePupil: 0x10284a,
  squash: { div: 14, x: 0.3, y: 0.18 },
};

/** The three ring tilts every atom here uses (the classic atom-symbol look). */
export const RING_TILTS = [0, Math.PI / 3, (2 * Math.PI) / 3];
/** How flat an orbital ellipse is (minor / major axis). */
export const RING_FLAT = 0.36;

/** A point on a tilted orbital ellipse of radius `r` at phase `ph`. */
export function orbitPoint(cx: number, cy: number, r: number, tilt: number, ph: number): { x: number; y: number; front: boolean } {
  const ex = Math.cos(ph) * r;
  const ey = Math.sin(ph) * r * RING_FLAT;
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  return { x: cx + ex * c - ey * s, y: cy + ex * s + ey * c, front: Math.sin(ph) > 0 };
}

/** One tilted orbital ring. */
export function drawRing(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, tilt: number, color: number, alpha: number, w = 1): void {
  g.lineStyle(w, color, alpha);
  g.beginPath();
  const n = 28;
  for (let i = 0; i <= n; i++) {
    const p = orbitPoint(cx, cy, r, tilt, (i / n) * TAU);
    if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
  }
  g.strokePath();
}

/** An electron: a white-hot core in a cyan glow, with a short comet tail along `ang`. */
export function drawElectron(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, color: number, alpha: number, tailAng?: number): void {
  if (tailAng !== undefined) {
    for (let i = 1; i <= 3; i++) {
      g.fillStyle(color, (0.28 - i * 0.07) * alpha);
      g.fillCircle(x - Math.cos(tailAng) * i * r * 0.9, y - Math.sin(tailAng) * i * r * 0.9, r * (1 - i * 0.18));
    }
  }
  g.fillStyle(color, 0.35 * alpha);
  g.fillCircle(x, y, r * 1.8);
  g.fillStyle(color, 0.95 * alpha);
  g.fillCircle(x, y, r);
  g.fillStyle(AT.electronCore, alpha);
  g.fillCircle(x - r * 0.25, y - r * 0.25, r * 0.5);
}

/** A nucleus: a knot of protons and neutrons, `n` balls, radius `r`. */
export function drawNucleus(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, alpha: number, seed: number, t: number, protonCol = AT.proton, neutronCol = AT.neutron): void {
  const n = 7;
  const br = r * 0.48;
  const jig = Math.sin(t * 9 + seed) * 0.4;
  g.fillStyle(0x000000, 0.18 * alpha);
  g.fillCircle(x + 1, y + 1.5, r + 1);
  for (let i = 0; i < n; i++) {
    const a = seed * 0.7 + (i / (n - 1)) * TAU;
    const d = i === n - 1 ? 0 : r * 0.52;
    const bx = x + Math.cos(a) * d + (i % 2 ? jig : -jig);
    const by = y + Math.sin(a) * d;
    const proton = (i + Math.floor(seed)) % 2 === 0;
    g.fillStyle(proton ? protonCol : neutronCol, alpha);
    g.fillCircle(bx, by, br);
    g.fillStyle(proton ? AT.protonLit : AT.neutronLit, 0.7 * alpha);
    g.fillCircle(bx - br * 0.3, by - br * 0.3, br * 0.4);
  }
}

/**
 * A whole free atom: nucleus, its rings and its electrons. `phases` holds each live electron's
 * phase (one per electron, ring = index % 3).
 */
export function drawAtom(
  g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, nucR: number, orbitR: number,
  phases: number[], spin: number, alpha: number, t: number, seed: number, glow: number,
  protonCol = AT.proton,
): void {
  // Electron cloud.
  g.fillStyle(col(AT.cloud), (0.1 + glow * 0.18) * alpha);
  g.fillCircle(x, y, orbitR + 4);
  for (let i = 0; i < 3; i++) drawRing(g, x, y, orbitR, RING_TILTS[i] + spin, col(AT.ring), 0.32 * alpha);
  // Electrons behind the nucleus first, then the nucleus, then the ones in front.
  const pts = phases.map((ph, i) => orbitPoint(x, y, orbitR, RING_TILTS[i % 3] + spin, ph));
  for (const p of pts) if (!p.front) drawElectron(g, p.x, p.y, 3.2, col(AT.electron), alpha * 0.85);
  drawNucleus(g, x, y, nucR, alpha, seed, t, protonCol);
  for (const p of pts) if (p.front) drawElectron(g, p.x, p.y, 3.4, col(AT.electron), alpha);
  if (!phases.length) {
    // Stripped bare: the nucleus shudders and glows hot before it goes.
    g.lineStyle(2, col(AT.blast), (0.4 + Math.sin(t * 30) * 0.3) * alpha);
    g.strokeCircle(x, y, nucR + 3);
  }
}

/** An atom blast: a white flash, a blue shock ring and flung sparks. `k` 0..1. */
export function drawBlast(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, k: number, seed: number, big: boolean): void {
  const a = 1 - k;
  g.fillStyle(col(AT.blast), 0.75 * a * a);
  g.fillCircle(x, y, r * (0.25 + k * 0.5));
  g.fillStyle(col(AT.cloud), 0.35 * a);
  g.fillCircle(x, y, r * (0.4 + k * 0.6));
  g.lineStyle(big ? 4 : 2.5, col(AT.cloudLit), 0.9 * a);
  g.strokeCircle(x, y, r * (0.3 + k * 0.75));
  if (big) {
    g.lineStyle(2, col(AT.proton), 0.7 * a);
    g.strokeCircle(x, y, r * (0.2 + k * 0.95));
  }
  const n = big ? 12 : 8;
  for (let i = 0; i < n; i++) {
    const ang = seed + (i / n) * TAU;
    const d = r * (0.2 + k * 0.9);
    drawElectron(g, x + Math.cos(ang) * d, y + Math.sin(ang) * d, 2, col(i % 3 ? AT.electron : AT.proton), a, ang);
  }
}

/** The fluorine atom held out on the hand, and the cone it drains. `k` 0..1 over the cast. */
export function drawFluorine(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, range: number, half: number, k: number, t: number): void {
  const a = Math.sin(Math.min(1, k) * Math.PI);
  // The pull: a pale yellow-green cone with inward-flowing streaks.
  g.fillStyle(AT.fluorine, 0.1 * a);
  g.slice(x, y, range, ang - half, ang + half, false);
  g.fillPath();
  for (let i = 0; i < 7; i++) {
    const off = ((i / 7) - 0.5) * 2 * half * 0.9;
    const along = 1 - ((t * 1.8 + i * 0.37) % 1);
    const d0 = range * along;
    const d1 = Math.max(20, d0 - 36);
    g.lineStyle(1.6, AT.fluorine, 0.55 * a * along);
    g.lineBetween(x + Math.cos(ang + off) * d0, y + Math.sin(ang + off) * d0, x + Math.cos(ang + off * 0.9) * d1, y + Math.sin(ang + off * 0.9) * d1);
  }
  // The fluorine atom itself: small yellow-green nucleus, a tight hungry shell.
  const fx = x + Math.cos(ang) * 26;
  const fy = y + Math.sin(ang) * 26;
  g.fillStyle(AT.fluorine, 0.3 * a);
  g.fillCircle(fx, fy, 13);
  drawRing(g, fx, fy, 10, t * 4, AT.fluorine, 0.8 * a, 1.2);
  drawRing(g, fx, fy, 10, t * 4 + Math.PI / 2, AT.fluorine, 0.8 * a, 1.2);
  drawNucleus(g, fx, fy, 5, a, 3, t, AT.fluorine, AT.fluorineDeep);
}

/** A covalent bond: two parallel glowing lines with beads running down them. `hp` 0..1. */
export function drawBond(g: Phaser.GameObjects.Graphics, col: ColorFn, x0: number, y0: number, x1: number, y1: number, hp: number, t: number, alpha: number): void {
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const nx = -Math.sin(ang) * 3;
  const ny = Math.cos(ang) * 3;
  const flick = hp < 0.35 ? (Math.sin(t * 40) > 0 ? 1 : 0.35) : 1;
  const c = col(hp > 0.35 ? AT.bond : AT.proton);
  g.lineStyle(5, c, 0.18 * alpha * flick);
  g.lineBetween(x0, y0, x1, y1);
  g.lineStyle(1.6, c, 0.85 * alpha * flick);
  g.lineBetween(x0 + nx, y0 + ny, x1 + nx, y1 + ny);
  g.lineBetween(x0 - nx, y0 - ny, x1 - nx, y1 - ny);
  const len = Math.hypot(x1 - x0, y1 - y0);
  for (let i = 0; i < 3; i++) {
    const f = (t * 1.6 + i / 3) % 1;
    g.fillStyle(col(AT.cloudLit), 0.9 * alpha * flick);
    g.fillCircle(x0 + Math.cos(ang) * len * f, y0 + Math.sin(ang) * len * f, 1.8);
  }
}

/** A drained electron flying home along a curve. */
export function drawFlyingElectron(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, ang: number, alpha: number): void {
  drawElectron(g, x, y, 3, col(AT.electron), alpha, ang);
}

// ── Intrusion: the inside of a body ─────────────────────────────────────────

/** Mix `c` toward `to` by `k`. */
export function mix(c: number, to: number, k: number): number {
  const r = ((c >> 16) & 255) + ((((to >> 16) & 255) - ((c >> 16) & 255)) * k);
  const gg = ((c >> 8) & 255) + ((((to >> 8) & 255) - ((c >> 8) & 255)) * k);
  const b = (c & 255) + (((to & 255) - (c & 255)) * k);
  return (Math.round(r) << 16) | (Math.round(gg) << 8) | Math.round(b);
}

/**
 * The backdrop of a body's insides, drawn in screen space: the screen washed in the body's own
 * colour, a membrane ring round the play space, cells drifting in the plasma.
 */
export function drawInterior(g: Phaser.GameObjects.Graphics, w: number, h: number, cx: number, cy: number, R: number, body: number, t: number, fade: number): void {
  const deep = mix(body, 0x000000, 0.72);
  const mid = mix(body, 0x000000, 0.45);
  const lit = mix(body, 0xffffff, 0.35);
  g.fillStyle(deep, 0.97 * fade);
  g.fillRect(0, 0, w, h);
  // The cell's plasma: rings of the body colour, lighter toward the middle.
  for (let i = 5; i >= 1; i--) {
    g.fillStyle(mix(mid, body, (5 - i) / 6), 0.5 * fade);
    g.fillCircle(cx, cy, R * (0.55 + i * 0.09) + Math.sin(t * 1.3 + i) * 3);
  }
  // Drifting cells and organelles out past the membrane.
  for (let i = 0; i < 14; i++) {
    const a = i * 2.39 + t * 0.06 * (i % 2 ? 1 : -1);
    const d = R + 40 + ((i * 53) % 220);
    const r = 14 + ((i * 17) % 22);
    g.fillStyle(mix(body, 0xffffff, 0.15), 0.18 * fade);
    g.fillCircle(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, r);
    g.lineStyle(1.5, lit, 0.25 * fade);
    g.strokeCircle(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, r);
  }
  // The membrane: a wobbling double wall.
  g.lineStyle(10, lit, 0.22 * fade);
  g.strokeCircle(cx, cy, R + 6);
  g.lineStyle(3, lit, 0.75 * fade);
  g.beginPath();
  const n = 64;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const r = R + Math.sin(a * 7 + t * 2.4) * 2.5;
    if (i === 0) g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); else g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  g.strokePath();
}

/** The tiny Atom user inside a body: a little blue orb with a ring and two dot eyes. */
export function drawTinySelf(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, face: number, t: number, alpha: number): void {
  g.fillStyle(col(AT.cloud), 0.3 * alpha);
  g.fillCircle(x, y, 14);
  drawRing(g, x, y, 15, t * 3, col(AT.ring), 0.6 * alpha);
  g.fillStyle(col(AT.cloudDeep), alpha);
  g.fillCircle(x, y, 8.6);
  g.fillStyle(col(AT.cloud), alpha);
  g.fillCircle(x - 0.4, y - 0.6, 7.8);
  for (const side of [-1, 1]) {
    const ex = x + side * 3 + Math.cos(face) * 1.2;
    const ey = y - 1.5 + Math.sin(face) * 1;
    g.fillStyle(0xf2fbff, alpha);
    g.fillCircle(ex, ey, 1.9);
    g.fillStyle(0x10284a, alpha);
    g.fillCircle(ex + Math.cos(face) * 0.7, ey + Math.sin(face) * 0.6, 1);
  }
}

// ── The rig ──────────────────────────────────────────────────────────────────

export class AtomAvatar extends BaseAvatar {
  /** 1 on a cast, decays: the cloud brightens. */
  flare = 0;
  /** 0..1 while the fluorine atom is out. */
  draining = 0;
  /** 0..1 the leap into a body (Intrusion). */
  leaping = 0;

  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) {
    super(scene, tint, depth, ATOM_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 380);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(0, (arc) => arc.setFillStyle(this.tint(on ? AT.gold : AT.electron), on ? 0.5 : 0.22));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    g.fillStyle(col(AT.cloudDeep), 0.3 * a);
    g.fillEllipse(x, y + 20, 36, 9);
    g.fillStyle(col(AT.cloud), (0.14 + this.flare * 0.2) * a);
    g.fillCircle(x, y, 28 + Math.sin(this.t * 3) * 1.5);
    if (this.draining > 0) {
      g.fillStyle(AT.fluorine, 0.14 * this.draining * a);
      g.fillCircle(x, y, 32);
    }
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const R = 17;
    // The electron cloud: soft layered blue, brightest at the rim where the light catches it.
    g.fillStyle(col(AT.cloudDeep), alpha);
    g.fillCircle(x, y, R + 0.6);
    g.fillStyle(col(AT.cloud), alpha);
    g.fillCircle(x - 0.4, y - 0.6, R - 0.8);
    g.fillStyle(col(AT.cloudLit), 0.35 * alpha);
    g.fillCircle(x - 0.6, y - 1.2, R - 5);
    // The nucleus shows through low in the cloud, under the eyes.
    drawNucleus(g, x, y + 6.5, 5.2, 0.9 * alpha, 2, this.t);
    // A soft white glint.
    g.fillStyle(0xffffff, 0.5 * alpha);
    g.fillEllipse(x - 6, y - 10, 9, 4);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // The three orbital rings, slowly precessing; a mastered atom gets a gilded fourth ring.
    const spin = this.t * 0.4;
    for (let i = 0; i < 3; i++) drawRing(g, x, y, 25, RING_TILTS[i] + spin, col(AT.ring), (0.28 + this.flare * 0.3) * alpha, 1.2);
    if (this.mastered) {
      drawRing(g, x, y, 30, spin * -1.6, col(AT.gold), 0.85 * alpha, 1.8);
      const p = orbitPoint(x, y, 30, spin * -1.6, this.t * 5);
      drawElectron(g, p.x, p.y, 3, col(AT.gold), alpha);
    }
    // Its own resident electron, always there, racing round one ring.
    const p = orbitPoint(x, y, 25, RING_TILTS[1] + spin, this.t * 4.2);
    drawElectron(g, p.x, p.y, 2.4, col(AT.electron), alpha * (p.front ? 1 : 0.6));
    if (this.draining > 0) drawRing(g, x, y, 20, -this.t * 6, AT.fluorine, 0.6 * this.draining * alpha, 1.4);
  }
}
