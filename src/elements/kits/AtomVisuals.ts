import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Atom — the rig is one glowing electric-blue orb, a soft electron cloud with its nucleus showing
 * through the middle (a knot of red protons and slate neutrons), and three faint orbital rings
 * tilted round it the way every atom diagram draws them. Ball hands are little glowing electrons.
 *
 * Everything AtomKit puts on the field is drawn here: electron shells, bonded atoms and their
 * single / double / triple bonds, blasts, Cut Down's shards, the slashes of the small form, the
 * Unstable mark, Consume's stomach, the giant of Super-Size Me, Atomic Split's laser, and the
 * flesh, heart and vessels inside a body during Invade.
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

/**
 * A covalent bond: `order` parallel glowing lines (single, double, triple) with beads running down
 * them. `hp` 0..1 — a failing bond flickers red.
 */
export function drawBond(g: Phaser.GameObjects.Graphics, col: ColorFn, x0: number, y0: number, x1: number, y1: number, hp: number, t: number, alpha: number, order = 2): void {
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const px = -Math.sin(ang);
  const py = Math.cos(ang);
  const flick = hp < 0.35 ? (Math.sin(t * 40) > 0 ? 1 : 0.35) : 1;
  const c = col(hp > 0.35 ? AT.bond : AT.proton);
  g.lineStyle(3 + order * 2, c, 0.18 * alpha * flick);
  g.lineBetween(x0, y0, x1, y1);
  g.lineStyle(order === 3 ? 2 : 1.6, c, 0.85 * alpha * flick);
  for (let i = 0; i < order; i++) {
    const off = (i - (order - 1) / 2) * 3.4;
    g.lineBetween(x0 + px * off, y0 + py * off, x1 + px * off, y1 + py * off);
  }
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

// ── Invade: the tiny self inside a body ───────────────────────────────────

/** Mix `c` toward `to` by `k`. */
export function mix(c: number, to: number, k: number): number {
  const r = ((c >> 16) & 255) + ((((to >> 16) & 255) - ((c >> 16) & 255)) * k);
  const gg = ((c >> 8) & 255) + ((((to >> 8) & 255) - ((c >> 8) & 255)) * k);
  const b = (c & 255) + (((to & 255) - (c & 255)) * k);
  return (Math.round(r) << 16) | (Math.round(gg) << 8) | Math.round(b);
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
  /** 0..1 while Fluorine Drain is charging the body. */
  draining = 0;
  /** 0..1 the leap into a body (Invade). */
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


// ── The new kit's pieces ────────────────────────────────────────────────────

export const FLESH = {
  deep: 0x3a0a14,
  wall: 0x7a1a2c,
  meat: 0xb83a4c,
  lit: 0xf08a8a,
  fat: 0xf2c6a0,
  vessel: 0xa0101e,
  vesselLit: 0xff5060,
  blood: 0x8a0010,
  acid: 0xb8f05a,
};

/** A blade-swipe: a bright crescent along `ang`, centred on (x, y). `k` 0..1 over its life. */
export function drawSlash(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, ang: number, k: number, color: number, w = 3): void {
  const a = Math.sin(Math.min(1, k) * Math.PI);
  const sweep = 1.1;
  const head = ang - sweep / 2 + sweep * Math.min(1, k * 1.6);
  g.lineStyle(w * 2.2, color, 0.22 * a);
  g.beginPath();
  g.arc(x, y, r, ang - sweep / 2, head);
  g.strokePath();
  g.lineStyle(w, 0xffffff, 0.95 * a);
  g.beginPath();
  g.arc(x, y, r, ang - sweep / 2 + 0.1, head);
  g.strokePath();
}

/** A straight cut across a body: a white line with a red wake. `k` 0..1. */
export function drawCut(g: Phaser.GameObjects.Graphics, x: number, y: number, len: number, ang: number, k: number): void {
  const a = 1 - k;
  const reach = len * Math.min(1, k * 3);
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const x0 = x - dx * len / 2;
  const y0 = y - dy * len / 2;
  g.lineStyle(4, FLESH.vesselLit, 0.45 * a);
  g.lineBetween(x0, y0, x0 + dx * reach, y0 + dy * reach);
  g.lineStyle(1.6, 0xffffff, a);
  g.lineBetween(x0, y0, x0 + dx * reach, y0 + dy * reach);
}

/** A torn-off chunk of the atom: a little nucleus ball with a spark tail. */
export function drawShard(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, ang: number, seed: number, alpha: number): void {
  for (let i = 1; i <= 3; i++) {
    g.fillStyle(col(AT.cloud), (0.3 - i * 0.08) * alpha);
    g.fillCircle(x - Math.cos(ang) * i * 4, y - Math.sin(ang) * i * 4, 5 - i);
  }
  g.fillStyle(col(AT.cloud), 0.35 * alpha);
  g.fillCircle(x, y, 7);
  const proton = Math.floor(seed * 10) % 2 === 0;
  g.fillStyle(proton ? AT.proton : AT.neutron, alpha);
  g.fillCircle(x, y, 4);
  g.fillStyle(proton ? AT.protonLit : AT.neutronLit, 0.8 * alpha);
  g.fillCircle(x - 1.2, y - 1.2, 1.6);
}

/** A ground slam: a dust ring, cracks and a shock ring. `k` 0..1. */
export function drawSlam(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  const a = 1 - k;
  g.fillStyle(col(AT.cloudDeep), 0.3 * a);
  g.fillCircle(x, y, r * (0.5 + k * 0.5));
  g.lineStyle(5, col(AT.cloudLit), 0.8 * a);
  g.strokeCircle(x, y, r * (0.35 + k * 0.65));
  g.lineStyle(2, 0x2a2030, 0.7 * a);
  for (let i = 0; i < 9; i++) {
    const ang = seed + i * 0.7 + (i % 3) * 0.2;
    const d0 = r * 0.2;
    const d1 = r * (0.55 + ((i * 37) % 10) / 25);
    const mid = ang + (i % 2 ? 0.12 : -0.12);
    g.beginPath();
    g.moveTo(x + Math.cos(ang) * d0, y + Math.sin(ang) * d0);
    g.lineTo(x + Math.cos(mid) * (d0 + d1) / 2, y + Math.sin(mid) * (d0 + d1) / 2);
    g.lineTo(x + Math.cos(ang) * d1, y + Math.sin(ang) * d1);
    g.strokePath();
  }
}

/** Unstable: a big angry red atom drawn behind (and larger than) a marked body. */
export function drawUnstable(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, t: number, alpha: number): void {
  const R = r * 1.7;
  const pulse = 1 + Math.sin(t * 7) * 0.05;
  g.fillStyle(0xff2a3a, 0.16 * alpha);
  g.fillCircle(x, y, R * 1.15 * pulse);
  for (let i = 0; i < 3; i++) drawRing(g, x, y, R * pulse, RING_TILTS[i] + t * 0.9, 0xff4a4a, 0.6 * alpha, 2);
  for (let i = 0; i < 3; i++) {
    const p = orbitPoint(x, y, R * pulse, RING_TILTS[i] + t * 0.9, t * 4 + i * 2.1);
    drawElectron(g, p.x, p.y, 3, 0xff6a5a, alpha);
  }
  drawNucleus(g, x, y - r * 1.15, Math.max(5, r * 0.32), 0.85 * alpha, 4, t, 0xff2a3a, 0x8a3040);
}

/** The swollen outline of a clobbered body. */
export function drawInflated(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, t: number, alpha: number): void {
  const w = 1 + Math.sin(t * 5) * 0.04;
  g.fillStyle(0xffe0a0, 0.12 * alpha);
  g.fillCircle(x, y, r * w);
  g.lineStyle(2, 0xffd060, 0.65 * alpha);
  g.strokeCircle(x, y, r * w);
  // Stitches of strain round the rim.
  g.lineStyle(1.4, 0xffffff, 0.5 * alpha);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + t * 0.4;
    g.lineBetween(x + Math.cos(a) * r * w * 0.9, y + Math.sin(a) * r * w * 0.9, x + Math.cos(a) * r * w * 1.06, y + Math.sin(a) * r * w * 1.06);
  }
}

/** Stun stars circling a head. */
export function drawStunStars(g: Phaser.GameObjects.Graphics, x: number, y: number, t: number, alpha: number): void {
  for (let i = 0; i < 3; i++) {
    const a = t * 5 + (i / 3) * TAU;
    const sx = x + Math.cos(a) * 14;
    const sy = y + Math.sin(a) * 5;
    g.fillStyle(0xfff3a0, alpha);
    g.fillCircle(sx, sy, 2.6);
    g.fillStyle(0xffffff, alpha);
    g.fillCircle(sx - 0.6, sy - 0.6, 1);
  }
}

/** Jaws snapping shut along `ang`. `k` 0..1. */
export function drawBite(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, ang: number, k: number): void {
  const a = 1 - Math.max(0, k - 0.6) / 0.4;
  const open = k < 0.5 ? 0.85 * (1 - k * 2 * 0.2) : 0.85 * Math.max(0, 1 - (k - 0.5) * 4);
  const cx = x + Math.cos(ang) * r * 0.55;
  const cy = y + Math.sin(ang) * r * 0.55;
  for (const side of [-1, 1]) {
    const jaw = ang + side * open;
    g.fillStyle(col(AT.cloudDeep), 0.85 * a);
    g.slice(cx, cy, r * 0.6, jaw - 0.5, jaw + 0.5, false);
    g.fillPath();
    for (let i = 0; i < 4; i++) {
      const ta = jaw - 0.4 + i * 0.27;
      const tx = cx + Math.cos(ta) * r * 0.56;
      const ty = cy + Math.sin(ta) * r * 0.56;
      g.fillStyle(0xffffff, 0.95 * a);
      g.fillTriangle(tx, ty, tx + Math.cos(ta + 0.4) * 5, ty + Math.sin(ta + 0.4) * 5, cx + Math.cos(ta) * r * 0.42, cy + Math.sin(ta) * r * 0.42);
    }
  }
}

/** Consume's stomach, worn on the Atom's belly: a fleshy sac with the eaten curled up inside. */
export function drawStomach(
  g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, t: number, alpha: number,
  eaten: Array<{ color: number; seed: number }>,
): void {
  g.fillStyle(FLESH.deep, 0.85 * alpha);
  g.fillCircle(x, y, r);
  g.fillStyle(FLESH.meat, 0.8 * alpha);
  g.fillCircle(x, y, r * 0.86);
  g.fillStyle(FLESH.wall, 0.9 * alpha);
  g.fillCircle(x, y + r * 0.1, r * 0.66);
  // Acid pooling at the bottom.
  g.fillStyle(FLESH.acid, 0.55 * alpha);
  g.slice(x, y, r * 0.6, 0.35, Math.PI - 0.35, false);
  g.fillPath();
  for (let i = 0; i < 4; i++) {
    const bx = x + Math.sin(t * 2 + i * 1.7) * r * 0.35;
    const by = y + r * 0.4 - ((t * 0.7 + i * 0.25) % 1) * r * 0.5;
    g.lineStyle(1, FLESH.acid, 0.8 * alpha);
    g.strokeCircle(bx, by, 1.5 + (i % 2));
  }
  eaten.forEach((e, i) => {
    const a = t * 1.8 + e.seed + i * 2.3;
    const ex = x + Math.cos(a) * r * 0.25;
    const ey = y + Math.sin(a) * r * 0.18 - 2;
    g.fillStyle(e.color, alpha);
    g.fillCircle(ex, ey, r * 0.3);
    g.fillStyle(0xffffff, 0.35 * alpha);
    g.fillCircle(ex - r * 0.08, ey - r * 0.1, r * 0.1);
    g.fillStyle(0xffffff, alpha);
    g.fillCircle(ex - r * 0.09, ey - r * 0.02, r * 0.07);
    g.fillCircle(ex + r * 0.09, ey - r * 0.02, r * 0.07);
    g.fillStyle(0x000000, alpha);
    g.fillCircle(ex - r * 0.09, ey - r * 0.01, r * 0.035);
    g.fillCircle(ex + r * 0.09, ey - r * 0.01, r * 0.035);
  });
  // Rugae: the stomach wall's folds, and a wet rim.
  g.lineStyle(1.4, FLESH.lit, 0.55 * alpha);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + Math.sin(t * 1.4) * 0.1;
    g.beginPath();
    g.arc(x, y, r * 0.74, a, a + 0.6);
    g.strokePath();
  }
  g.lineStyle(2.4, FLESH.lit, 0.8 * alpha);
  g.strokeCircle(x, y, r * (1 + Math.sin(t * 3) * 0.03));
}

/** What the eaten see: the whole view walled in by the stomach round the Atom. Screen space. */
export function drawStomachView(g: Phaser.GameObjects.Graphics, w: number, h: number, cx: number, cy: number, r: number, t: number, alpha: number): void {
  const ring = Math.max(w, h);
  for (let i = 0; i < 6; i++) {
    g.lineStyle(ring / 6 + 2, i % 2 ? FLESH.wall : FLESH.deep, 0.92 * alpha);
    g.strokeCircle(cx, cy, r + ring / 12 + (i * ring) / 6);
  }
  g.lineStyle(14, FLESH.meat, 0.95 * alpha);
  g.strokeCircle(cx, cy, r + 7 + Math.sin(t * 3) * 2);
  g.lineStyle(3, FLESH.lit, 0.9 * alpha);
  g.strokeCircle(cx, cy, r + Math.sin(t * 3) * 2);
  g.fillStyle(FLESH.acid, 0.18 * alpha);
  g.fillCircle(cx, cy, r);
}

/** The giant of Super-Size Me: the rig's orb blown up to `r`, eyes and all. */
export function drawGiant(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, face: number, t: number, alpha: number): void {
  g.fillStyle(col(AT.cloudDeep), 0.25 * alpha);
  g.fillCircle(x, y + r * 0.08, r * 1.06);
  g.fillStyle(col(AT.cloudDeep), 0.95 * alpha);
  g.fillCircle(x, y, r);
  g.fillStyle(col(AT.cloud), 0.95 * alpha);
  g.fillCircle(x - r * 0.02, y - r * 0.03, r * 0.95);
  g.fillStyle(col(AT.cloudLit), 0.3 * alpha);
  g.fillCircle(x - r * 0.04, y - r * 0.08, r * 0.7);
  for (let i = 0; i < 3; i++) drawRing(g, x, y, r * 1.12, RING_TILTS[i] + t * 0.4, col(AT.ring), 0.4 * alpha, 3);
  drawNucleus(g, x, y + r * 0.38, r * 0.3, 0.9 * alpha, 2, t);
  for (const side of [-1, 1]) {
    const ex = x + side * r * 0.24 + Math.cos(face) * r * 0.05;
    const ey = y - r * 0.12 + Math.sin(face) * r * 0.04;
    g.fillStyle(0xf2fbff, alpha);
    g.fillCircle(ex, ey, r * 0.13);
    g.fillStyle(0x10284a, alpha);
    g.fillCircle(ex + Math.cos(face) * r * 0.05, ey + Math.sin(face) * r * 0.04, r * 0.07);
    g.fillStyle(0xffffff, alpha);
    g.fillCircle(ex + Math.cos(face) * r * 0.05 - r * 0.025, ey - r * 0.03, r * 0.025);
  }
  g.fillStyle(0xffffff, 0.45 * alpha);
  g.fillEllipse(x - r * 0.35, y - r * 0.55, r * 0.5, r * 0.22);
}

/** Atomic Split's laser: a beam straight across the arena at `y`. `k` 0..1. */
export function drawSplitLaser(g: Phaser.GameObjects.Graphics, x0: number, x1: number, y: number, k: number, t: number): void {
  const a = k < 0.15 ? k / 0.15 : Math.max(0, 1 - (k - 0.15) / 0.85);
  const w = 14 * a + Math.sin(t * 60) * 1.5;
  g.fillStyle(0xff3a5a, 0.25 * a);
  g.fillRect(x0, y - w * 1.6, x1 - x0, w * 3.2);
  g.fillStyle(0xff6a8a, 0.7 * a);
  g.fillRect(x0, y - w / 2, x1 - x0, w);
  g.fillStyle(0xffffff, 0.95 * a);
  g.fillRect(x0, y - w / 6, x1 - x0, w / 3);
}

/**
 * Inside a body (Invade), in screen space: the whole view is flesh, a pulsing heart — the body's own
 * colour — in the middle, and the blood vessels that feed it running out to the wall.
 */
export function drawFleshCavity(g: Phaser.GameObjects.Graphics, w: number, h: number, cx: number, cy: number, R: number, t: number, fade: number): void {
  g.fillStyle(FLESH.deep, 0.97 * fade);
  g.fillRect(0, 0, w, h);
  for (let i = 5; i >= 1; i--) {
    g.fillStyle(mix(FLESH.wall, FLESH.meat, (5 - i) / 5), 0.6 * fade);
    g.fillCircle(cx, cy, R * (0.6 + i * 0.09) + Math.sin(t * 1.6 + i) * 4);
  }
  // Fat globules and fibres in the walls.
  for (let i = 0; i < 18; i++) {
    const a = i * 2.39 + t * 0.04 * (i % 2 ? 1 : -1);
    const d = R * (0.35 + ((i * 41) % 60) / 100);
    const r = 6 + ((i * 13) % 12);
    g.fillStyle(FLESH.fat, 0.12 * fade);
    g.fillCircle(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r);
  }
  g.lineStyle(12, FLESH.wall, 0.8 * fade);
  g.strokeCircle(cx, cy, R + 8);
  g.lineStyle(3, FLESH.lit, 0.7 * fade);
  g.beginPath();
  const n = 64;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const r = R + Math.sin(a * 9 + t * 3) * 3;
    if (i === 0) g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); else g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  g.strokePath();
}

/** One blood vessel from (x0,y0) at the heart to (x1,y1) at the wall. `hp` 0..1; 0 = severed. */
export function drawVessel(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, hp: number, t: number, alpha: number, seed: number): void {
  const mx = (x0 + x1) / 2 + Math.sin(seed) * 24;
  const my = (y0 + y1) / 2 + Math.cos(seed) * 24;
  const pt = (k: number): { x: number; y: number } => ({
    x: (1 - k) * (1 - k) * x0 + 2 * (1 - k) * k * mx + k * k * x1,
    y: (1 - k) * (1 - k) * y0 + 2 * (1 - k) * k * my + k * k * y1,
  });
  const n = 18;
  if (hp <= 0) {
    // Severed: two limp stubs and a pool.
    for (const [a0, a1] of [[0, 0.3], [0.7, 1]] as Array<[number, number]>) {
      g.lineStyle(7, FLESH.blood, 0.8 * alpha);
      g.beginPath();
      for (let i = 0; i <= 6; i++) { const p = pt(a0 + (a1 - a0) * (i / 6)); if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); }
      g.strokePath();
    }
    const p = pt(0.5);
    g.fillStyle(FLESH.blood, 0.6 * alpha);
    g.fillEllipse(p.x, p.y, 34, 16);
    return;
  }
  const throb = 1 + Math.sin(t * 7 + seed) * 0.15;
  g.lineStyle(10 * throb, FLESH.vessel, alpha);
  g.beginPath();
  for (let i = 0; i <= n; i++) { const p = pt(i / n); if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); }
  g.strokePath();
  g.lineStyle(3, FLESH.vesselLit, 0.7 * alpha);
  g.beginPath();
  for (let i = 0; i <= n; i++) { const p = pt(i / n); if (i === 0) g.moveTo(p.x - 2, p.y - 2); else g.lineTo(p.x - 2, p.y - 2); }
  g.strokePath();
  // Pulses of blood running in to the heart.
  for (let i = 0; i < 3; i++) {
    const p = pt(1 - ((t * 0.9 + i / 3 + seed) % 1));
    g.fillStyle(FLESH.vesselLit, 0.85 * alpha);
    g.fillCircle(p.x, p.y, 3.4 * throb);
  }
  // Cuts already in it.
  if (hp < 1) {
    const cuts = Math.round((1 - hp) * 3);
    for (let i = 0; i < cuts; i++) {
      const p = pt(0.35 + i * 0.15);
      g.lineStyle(2, 0xffffff, 0.8 * alpha);
      g.lineBetween(p.x - 5, p.y - 5, p.x + 5, p.y + 5);
    }
  }
}

/** The heart in the middle of the body: the body's own colour, beating. */
export function drawHeart(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, color: number, t: number, alpha: number, hurt: number): void {
  const beat = 1 + Math.max(0, Math.sin(t * 7.5)) ** 6 * 0.12;
  const R = r * beat;
  g.fillStyle(0x000000, 0.3 * alpha);
  g.fillCircle(x + 3, y + 5, R);
  g.fillStyle(mix(color, 0x000000, 0.35), alpha);
  g.fillCircle(x, y, R);
  g.fillStyle(color, alpha);
  g.fillCircle(x - R * 0.06, y - R * 0.06, R * 0.9);
  g.fillStyle(mix(color, 0xffffff, 0.45), 0.5 * alpha);
  g.fillEllipse(x - R * 0.35, y - R * 0.4, R * 0.6, R * 0.3);
  if (hurt > 0) {
    g.fillStyle(0xffffff, 0.6 * hurt * alpha);
    g.fillCircle(x, y, R);
  }
}
