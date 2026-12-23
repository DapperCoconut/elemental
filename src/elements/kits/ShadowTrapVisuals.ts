import Phaser from 'phaser';
import { TAU, drawCritterBall, drawCritterEyes, drawCritterOrb, mixRgb, type ColorFn } from './ElementVisuals';
import { SHADOW, shadowTendril } from './ShadowVisuals';

/**
 * Art for the 2026-12-18 Shadow kit (ShadowKit): the shadow bar and cloud on an afflicted foe,
 * the living shadow that hunts them, the Abyss Claw, the three traps, the Blight Bomb, the Dark
 * Lantern, the trap dial and the "We die in the dark" minesweeper board. Every colour goes through
 * the owner's `ColorFn` (the equipped skin) and comes from the SHADOW palette.
 */

/** Shadow sickness: the one sickly note, a bruise-green over the purple. */
export const SICK = { bile: 0x6a8a2a, glow: 0x9fd04a } as const;

const VENOM = SHADOW.venom;

// ── On the afflicted ──────────────────────────────────────────────────────

/** The purple shadow bar, just under the health bar. `k` 0…1. */
export function drawShadowBar(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, w: number, k: number, sick: boolean, t: number): void {
  const h = 4;
  g.fillStyle(0x000000, 0.65);
  g.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
  g.fillStyle(col(SHADOW.pitch), 0.9);
  g.fillRect(x - w / 2, y, w, h);
  const fill = col(sick ? mixRgb(SHADOW.lilac, SICK.glow, 0.35) : SHADOW.lilac);
  g.fillStyle(fill, 0.95);
  g.fillRect(x - w / 2, y, w * k, h);
  g.fillStyle(col(SHADOW.pale), 0.55);
  g.fillRect(x - w / 2, y, w * k, 1);
  if (k > 0.85) {
    // Nearly full: the bar throbs — their shadow is about to wake.
    const p = 0.4 + 0.4 * Math.sin(t * 12);
    g.lineStyle(1.2, col(SHADOW.mauve), p);
    g.strokeRect(x - w / 2 - 1.5, y - 1.5, w + 3, h + 3);
  }
}

/**
 * The cloud that grows round a shadowed fighter — it *is* their bigger hitbox, so its edge sits at
 * the hit radius. Lumpy puffs that drift, darker at the core.
 */
export function drawShadowCloud(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, k: number, t: number, seed: number): void {
  if (k <= 0.01) return;
  const a = 0.12 + 0.3 * k;
  g.fillStyle(col(SHADOW.umbra), a * 0.7);
  g.fillCircle(x, y, r * 0.92);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + t * 0.35 + seed;
    const wob = Math.sin(t * 1.7 + i * 2.1 + seed) * 0.08;
    const pr = r * (0.34 + 0.08 * Math.sin(i * 1.3 + seed));
    const d = r * (0.66 + wob);
    g.fillStyle(col(i % 2 ? SHADOW.violet : SHADOW.plum), a * 0.8);
    g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.9, pr);
  }
  g.lineStyle(1.2, col(SHADOW.orchid), a * 0.9);
  g.strokeCircle(x, y, r);
}

/** Shadow sickness on top: a bruised green-purple sheen and rising bubbles. */
export function drawSickness(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, t: number): void {
  g.fillStyle(col(SHADOW.orchid), 0.22);
  g.fillCircle(x, y, r);
  g.fillStyle(SICK.bile, 0.16);
  g.fillCircle(x, y + r * 0.15, r * 0.8);
  for (let i = 0; i < 5; i++) {
    const ph = (t * 0.8 + i * 0.21) % 1;
    const bx = x + Math.sin(i * 2.7 + t * 2) * r * 0.55;
    const by = y + r * 0.4 - ph * r * 1.5;
    g.fillStyle(i % 2 ? SICK.glow : col(SHADOW.lilac), 0.7 * (1 - ph));
    g.fillCircle(bx, by, 1.6 + (i % 3));
  }
}

// ── The living shadow ─────────────────────────────────────────────────────

/**
 * A fighter's own shadow, woken: a flat black orb with a lilac rim, two hungry eyes and one
 * hooked claw that rears back (`windup` 0…1) and rakes (`slash` 0…1, 0 = not slashing).
 */
export function drawLivingShadow(
  g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, ang: number, t: number,
  windup: number, slash: number,
): void {
  // Pooled on the floor beneath it.
  g.fillStyle(col(SHADOW.abyss), 0.45);
  g.fillEllipse(x, y + r * 0.85, r * 2.1, r * 0.7);
  // Wisps trailing off the back.
  for (let i = 0; i < 3; i++) {
    const wa = ang + Math.PI + (i - 1) * 0.5 + Math.sin(t * 3 + i) * 0.2;
    g.fillStyle(col(SHADOW.pitch), 0.6);
    shadowTendril(g, x, y, wa, r * 1.25, r * 0.32, Math.sin(t * 2 + i) * 6, 3, t * 4 + i);
  }
  const bob = Math.sin(t * 5) * 1.5;
  drawCritterOrb(g, x, y + bob, r, col(SHADOW.pitch), 0.96);
  g.lineStyle(1.6, col(SHADOW.lilac), 0.75);
  g.strokeCircle(x, y + bob, r);
  drawCritterEyes(g, x, y + bob - 1, r, ang, 1, { glow: col(SHADOW.lilac), squint: 0.35 + windup * 0.4, brow: 1, browColor: col(SHADOW.abyss) });
  // The claw arm: rears back on the wind-up, sweeps across on the rake.
  const base = ang + (slash > 0 ? -1.1 + slash * 2.2 : -0.9 * windup);
  const reach = r * (1.1 + (slash > 0 ? 0.7 : 0.2 * windup));
  const hx = x + Math.cos(base) * reach, hy = y + bob + Math.sin(base) * reach;
  drawCritterBall(g, hx, hy, r * 0.36, col(SHADOW.violet), 0.95);
  for (let i = -1; i <= 1; i++) {
    g.fillStyle(col(SHADOW.mauve), 0.95);
    shadowTendril(g, hx, hy, base + i * 0.32, r * 0.75, r * 0.12, 5, 0, i);
  }
  if (slash > 0) {
    const sweep = 1.4;
    g.lineStyle(3, col(SHADOW.pale), 0.85 * (1 - slash));
    g.beginPath();
    g.arc(x, y + bob, r * 1.9, ang - sweep / 2, ang - sweep / 2 + sweep * slash);
    g.strokePath();
  }
}

// ── Click: Abyss Claw ─────────────────────────────────────────────────────

/** The thrown hand: a palm with four hooked fingers reaching ahead along `ang`. */
export function drawClaw(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, ang: number, t: number, grip: number): void {
  // Smoke tail behind it.
  for (let i = 1; i <= 4; i++) {
    g.fillStyle(col(SHADOW.umbra), 0.35 - i * 0.06);
    g.fillCircle(x - Math.cos(ang) * i * 9, y - Math.sin(ang) * i * 9, 9 - i);
  }
  const spread = 0.45 * (1 - grip) + 0.12;
  for (let i = 0; i < 4; i++) {
    const fa = ang + (i - 1.5) * spread;
    g.fillStyle(col(i % 2 ? SHADOW.plum : SHADOW.violet), 0.97);
    shadowTendril(g, x, y, fa, 22, 3.6, (i - 1.5) * -3 * (0.5 + grip), 1.5, t * 9 + i);
  }
  g.fillStyle(col(SHADOW.plum), 0.95);
  shadowTendril(g, x, y, ang + 1.5, 13, 3.2, 4, 0, 0);
  drawCritterBall(g, x, y, 8, col(SHADOW.violet), 1);
  g.fillStyle(col(SHADOW.lilac), 0.8);
  g.fillCircle(x, y, 2.6);
}

/** The pull: a tether of smoke from the victim to where they are being hauled. */
export function drawPullTether(g: Phaser.GameObjects.Graphics, col: ColorFn, x1: number, y1: number, x2: number, y2: number, t: number, k: number): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 4) return;
  const ang = Math.atan2(y2 - y1, x2 - x1);
  g.fillStyle(col(SHADOW.violet), 0.55 * k);
  shadowTendril(g, x1, y1, ang, len, 4, 0, 5, t * 8);
  g.fillStyle(col(SHADOW.lilac), 0.7 * k);
  g.fillCircle(x2, y2, 4);
}

// ── E: traps ──────────────────────────────────────────────────────────────

export type TrapKind = 'snap' | 'plume' | 'venom' | 'tripwire' | 'shot' | 'shrapnel';

/**
 * A trap on the ground, drawn only for its owner (enemies never see one). `build` 0…1 while it
 * is still going up; `alpha` keeps it ghostly so it reads as "hidden".
 */
export function drawTrap(
  g: Phaser.GameObjects.Graphics, col: ColorFn, kind: TrapKind, x: number, y: number, r: number, t: number, build: number, alpha: number, sick: boolean,
  ang = -Math.PI / 2,
): void {
  const a = alpha * (0.35 + 0.65 * build);
  const s = 0.4 + 0.6 * build;
  if (kind === 'snap') {
    // Bear-trap jaws: a plate and two rings of teeth.
    g.fillStyle(col(SHADOW.pitch), a * 0.8);
    g.fillCircle(x, y, r * s);
    g.lineStyle(2, col(SHADOW.plum), a);
    g.strokeCircle(x, y, r * 0.95 * s);
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * TAU;
      for (const side of [-1, 1]) {
        const cx = x + side * r * 0.5 * s, cy = y;
        const bx = cx + Math.cos(ang) * r * 0.42 * s * 0.7, by = cy + Math.sin(ang) * r * 0.42 * s;
        g.fillStyle(col(SHADOW.mauve), a);
        g.fillTriangle(bx - 1.6, by, bx + 1.6, by, cx + Math.cos(ang) * r * 0.6 * s * 0.7, cy + Math.sin(ang) * r * 0.6 * s);
      }
    }
    g.fillStyle(col(SHADOW.lilac), a);
    g.fillCircle(x, y, 3 * s);
  } else if (kind === 'plume') {
    // A domed mine with a pressure button and a ring of vents.
    g.fillStyle(col(SHADOW.abyss), a * 0.9);
    g.fillCircle(x, y, r * 0.75 * s);
    g.fillStyle(col(SHADOW.violet), a);
    g.fillCircle(x, y - 1, r * 0.6 * s);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * TAU + 0.3;
      g.fillStyle(col(SHADOW.pitch), a);
      g.fillCircle(x + Math.cos(ang) * r * 0.45 * s, y + Math.sin(ang) * r * 0.45 * s, 2.2 * s);
    }
    const blink = 0.5 + 0.5 * Math.sin(t * 5);
    g.fillStyle(col(SHADOW.lilac), a * (0.5 + 0.5 * blink));
    g.fillCircle(x, y - 1, 3.5 * s);
  } else if (kind === 'tripwire') {
    // A short iron stake with a spool of purple wire round its head.
    g.fillStyle(col(SHADOW.abyss), a * 0.6);
    g.fillEllipse(x, y + 2, r * 1.6 * s, r * 0.7 * s);
    g.fillStyle(col(SHADOW.pitch), a);
    g.fillRect(x - 2 * s, y - r * 0.9 * s, 4 * s, r * s);
    g.fillStyle(col(SHADOW.plum), a);
    g.fillCircle(x, y - r * 0.9 * s, 5 * s);
    g.lineStyle(1.4, col(SHADOW.lilac), a);
    g.strokeCircle(x, y - r * 0.9 * s, 3.4 * s);
    g.fillStyle(col(SHADOW.mauve), a * (0.6 + 0.4 * Math.sin(t * 4)));
    g.fillCircle(x, y - r * 0.9 * s, 1.6 * s);
  } else if (kind === 'shot') {
    // A low dart launcher: a squat housing with a barrel along `ang` and a dart nosed in it.
    g.fillStyle(col(SHADOW.pitch), a * 0.85);
    g.fillCircle(x, y, r * 0.8 * s);
    g.lineStyle(1.5, col(SHADOW.plum), a);
    g.strokeCircle(x, y, r * 0.8 * s);
    const bx = x + Math.cos(ang) * r * 0.95 * s, by = y + Math.sin(ang) * r * 0.95 * s;
    g.lineStyle(5 * s, col(SHADOW.violet), a);
    g.lineBetween(x, y, bx, by);
    g.lineStyle(1.4, col(SHADOW.mauve), a);
    g.lineBetween(x + Math.cos(ang) * r * 0.3 * s, y + Math.sin(ang) * r * 0.3 * s, bx, by);
    g.fillStyle(col(SHADOW.lilac), a * (0.55 + 0.45 * Math.sin(t * 6)));
    g.fillCircle(x, y, 3 * s);
    // The line it watches: a faint dotted sightline.
    for (let i = 1; i <= 4; i++) {
      g.fillStyle(col(SHADOW.lilac), a * 0.28 * (1 - i / 5));
      g.fillCircle(x + Math.cos(ang) * (r + i * 14) * s, y + Math.sin(ang) * (r + i * 14) * s, 1.5);
    }
  } else if (kind === 'shrapnel') {
    // A spiked canister: a dark drum ringed with jagged shards.
    for (let i = 0; i < 8; i++) {
      const sa = (i / 8) * TAU + 0.2;
      const ix = x + Math.cos(sa) * r * 0.5 * s, iy = y + Math.sin(sa) * r * 0.5 * s;
      g.fillStyle(col(i % 2 ? SHADOW.mauve : SHADOW.plum), a);
      g.fillTriangle(
        ix + Math.cos(sa + 1.57) * 2.5 * s, iy + Math.sin(sa + 1.57) * 2.5 * s,
        ix - Math.cos(sa + 1.57) * 2.5 * s, iy - Math.sin(sa + 1.57) * 2.5 * s,
        x + Math.cos(sa) * r * s, y + Math.sin(sa) * r * s,
      );
    }
    g.fillStyle(col(SHADOW.abyss), a);
    g.fillCircle(x, y, r * 0.55 * s);
    g.fillStyle(col(SHADOW.violet), a);
    g.fillCircle(x, y - 1, r * 0.42 * s);
    g.lineStyle(1.2, col(SHADOW.pitch), a);
    g.lineBetween(x - r * 0.3 * s, y - 1, x + r * 0.3 * s, y - 1);
    g.fillStyle(col(SHADOW.lilac), a * 0.8);
    g.fillCircle(x, y - 1, 2.2 * s);
  } else {
    // Venom: a wide sunken pit of thorns with a poisoned sheen.
    g.fillStyle(col(SHADOW.pitch), a * 0.7);
    g.fillCircle(x, y, r * s);
    g.fillStyle(VENOM, a * 0.18);
    g.fillCircle(x, y, r * 0.8 * s);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * TAU + Math.sin(t + i) * 0.04;
      const d = r * (i % 2 ? 0.45 : 0.75) * s;
      g.fillStyle(col(i % 2 ? SHADOW.plum : SHADOW.violet), a);
      shadowTendril(g, x + Math.cos(ang) * d, y + Math.sin(ang) * d, ang + Math.PI * 0.5, 9 * s, 2.2, 2, 0, i);
      if (i % 3 === 0) { g.fillStyle(VENOM, a * 0.85); g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d, 1.6); }
    }
    g.lineStyle(1.2, VENOM, a * 0.5);
    g.strokeCircle(x, y, r * s);
  }
  if (sick) {
    // A shadow-sick foe nearby: every trap's teeth glow hungrily.
    g.lineStyle(1.5, SICK.glow, a * (0.4 + 0.3 * Math.sin(t * 8)));
    g.strokeCircle(x, y, r * 1.12);
  }
}

/** The 1s build channel: a ring filling round the caster's feet. */
export function drawBuildRing(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, k: number, t: number): void {
  g.lineStyle(3, col(SHADOW.pitch), 0.6);
  g.strokeCircle(x, y + 16, 22);
  g.lineStyle(3, col(SHADOW.lilac), 0.9);
  g.beginPath();
  g.arc(x, y + 16, 22, -Math.PI / 2, -Math.PI / 2 + TAU * k);
  g.strokePath();
  for (let i = 0; i < 3; i++) {
    const a = t * 6 + i * 2.1;
    g.fillStyle(col(SHADOW.mauve), 0.8);
    g.fillCircle(x + Math.cos(a) * 14, y + 16 + Math.sin(a) * 6, 2);
  }
}

/** A snap's jaws shutting (`k` 0…1). */
export function drawSnapShut(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, k: number): void {
  const gap = r * (1 - Math.min(1, k * 3)) * 0.6;
  for (const side of [-1, 1]) {
    g.fillStyle(col(SHADOW.violet), 1 - k);
    g.fillRect(x - r, y + side * (gap + 3) - 3, r * 2, 6);
    for (let i = 0; i < 6; i++) {
      const tx = x - r + (i + 0.5) * (r * 2 / 6);
      g.fillStyle(col(SHADOW.pale), 1 - k);
      g.fillTriangle(tx - 3, y + side * (gap + 3), tx + 3, y + side * (gap + 3), tx, y + side * gap - side * 5);
    }
  }
}

/** The plume trap's lingering mist: a slow, low cloud. */
export function drawMist(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, life: number, t: number, seed: number): void {
  const a = Math.min(1, life * 3) * 0.42;
  for (let i = 0; i < 11; i++) {
    const ang = (i / 11) * TAU + seed + t * 0.25 * (i % 2 ? 1 : -1);
    const d = r * (0.25 + 0.45 * ((i * 37) % 10) / 10);
    g.fillStyle(col(i % 3 === 0 ? SHADOW.plum : SHADOW.violet), a);
    g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.8, r * (0.3 + 0.08 * Math.sin(t * 1.3 + i)));
  }
  g.fillStyle(col(SHADOW.lilac), a * 0.25);
  g.fillCircle(x, y, r * 0.5);
}

/** A venom bite still eating someone: green drips off them. */
export function drawVenomDrip(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, t: number): void {
  for (let i = 0; i < 4; i++) {
    const ph = (t * 1.2 + i * 0.25) % 1;
    g.fillStyle(VENOM, 0.8 * (1 - ph));
    g.fillCircle(x + (i - 1.5) * r * 0.4, y + r * 0.2 + ph * r * 0.9, 2);
  }
}

/** The bottom-right trap dial: a socket per trap on a ring, the chosen one turned to the top. */
export function drawTrapDial(
  g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, rot: number, sel: TrapKind, t: number, kinds: TrapKind[],
): void {
  g.fillStyle(0x000000, 0.45);
  g.fillCircle(x, y, r + 6);
  g.fillStyle(col(SHADOW.pitch), 0.92);
  g.fillCircle(x, y, r + 3);
  g.lineStyle(3, col(SHADOW.orchid), 0.95);
  g.strokeCircle(x, y, r + 3);
  g.lineStyle(1.2, col(SHADOW.lilac), 0.5);
  g.strokeCircle(x, y, r * 0.55);
  const n = kinds.length;
  const small = n > 3 ? 0.7 : 1;
  kinds.forEach((k, i) => {
    const a = -Math.PI / 2 + rot + (i / n) * TAU;
    const sx = x + Math.cos(a) * r * 0.64, sy = y + Math.sin(a) * r * 0.64;
    const on = k === sel;
    if (on) {
      g.fillStyle(col(SHADOW.amethyst), 0.35 + 0.15 * Math.sin(t * 4));
      g.fillCircle(sx, sy, r * 0.42 * small);
    }
    drawTrap(g, col, k, sx, sy, r * (k === 'venom' ? 0.34 : 0.3) * small, t, 1, on ? 1 : 0.55, false);
  });
  // The pointer notch at the top.
  g.fillStyle(col(SHADOW.pale), 0.95);
  g.fillTriangle(x - 5, y - r - 9, x + 5, y - r - 9, x, y - r - 1);
}

/** Tripwire: a thin purple wire between two stakes, humming. */
export function drawWire(g: Phaser.GameObjects.Graphics, col: ColorFn, x1: number, y1: number, x2: number, y2: number, t: number, alpha: number): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 2) return;
  const sx1 = x1, sy1 = y1 - 12, sx2 = x2, sy2 = y2 - 12;
  g.lineStyle(3, col(SHADOW.pitch), 0.35 * alpha);
  g.lineBetween(sx1, sy1 + 2, sx2, sy2 + 2);
  g.lineStyle(1.3, col(SHADOW.lilac), (0.6 + 0.25 * Math.sin(t * 9)) * alpha);
  g.lineBetween(sx1, sy1, sx2, sy2);
  // Little barbs every so often.
  const n = Math.floor(len / 40);
  for (let i = 1; i <= n; i++) {
    const k = i / (n + 1);
    g.fillStyle(col(SHADOW.mauve), 0.8 * alpha);
    g.fillCircle(sx1 + (sx2 - sx1) * k, sy1 + (sy2 - sy1) * k, 1.6);
  }
}

/** A Shot Trap dart: a thin black needle with a lilac tip and a smoke tail. */
export function drawDart(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, ang: number): void {
  const cx = Math.cos(ang), cy = Math.sin(ang);
  for (let i = 1; i <= 3; i++) {
    g.fillStyle(col(SHADOW.umbra), 0.35 - i * 0.08);
    g.fillCircle(x - cx * i * 6, y - cy * i * 6, 3.5 - i * 0.7);
  }
  g.lineStyle(2.4, col(SHADOW.pitch), 1);
  g.lineBetween(x - cx * 10, y - cy * 10, x + cx * 6, y + cy * 6);
  g.fillStyle(col(SHADOW.lilac), 1);
  g.fillTriangle(x + cx * 10, y + cy * 10, x + cx * 4 - cy * 2.4, y + cy * 4 + cx * 2.4, x + cx * 4 + cy * 2.4, y + cy * 4 - cx * 2.4);
  g.fillStyle(col(SHADOW.mauve), 0.9);
  g.fillTriangle(x - cx * 10, y - cy * 10, x - cx * 6 - cy * 3, y - cy * 6 + cx * 3, x - cx * 6 + cy * 3, y - cy * 6 - cx * 3);
}

/** A caltrop: four little shadow spikes. Seen by everyone — they are on the floor. */
export function drawCaltrop(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, seed: number, life: number): void {
  const a = Math.min(1, life * 4);
  g.fillStyle(col(SHADOW.abyss), 0.45 * a);
  g.fillEllipse(x, y + 2, r * 1.6, r * 0.7);
  for (let i = 0; i < 4; i++) {
    const sa = seed + (i / 4) * TAU;
    g.fillStyle(col(i % 2 ? SHADOW.plum : SHADOW.mauve), 0.95 * a);
    g.fillTriangle(
      x + Math.cos(sa + 1.57) * 2, y + Math.sin(sa + 1.57) * 2,
      x - Math.cos(sa + 1.57) * 2, y - Math.sin(sa + 1.57) * 2,
      x + Math.cos(sa) * r, y + Math.sin(sa) * r * 0.8,
    );
  }
  g.fillStyle(col(SHADOW.pitch), a);
  g.fillCircle(x, y, 2);
}

/** F+ Lunar Primer: a moon-pale arc round a trap filling with its charge. */
export function drawPrimeCharge(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, k: number, t: number): void {
  if (k <= 0.01) return;
  g.fillStyle(col(SHADOW.pale), 0.08 + 0.12 * k);
  g.fillCircle(x, y, r * 1.1);
  g.lineStyle(2.4, col(SHADOW.pitch), 0.6);
  g.strokeCircle(x, y, r + 5);
  g.lineStyle(2.4, col(SHADOW.pale), 0.85);
  g.beginPath();
  g.arc(x, y, r + 5, -Math.PI / 2, -Math.PI / 2 + TAU * k);
  g.strokePath();
  if (k >= 1) {
    g.lineStyle(1.2, col(SHADOW.white), 0.4 + 0.3 * Math.sin(t * 6));
    g.strokeCircle(x, y, r + 9);
  }
}

/** R+ wound bomb: a ring closing on it; bright and doubled on the beat. */
export function drawBombRing(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, t: number, beat: boolean): void {
  g.lineStyle(beat ? 4 : 2, col(beat ? SHADOW.white : SHADOW.mauve), beat ? 1 : 0.75);
  g.strokeCircle(x, y, r);
  if (beat) {
    g.lineStyle(1.5, col(SHADOW.lilac), 0.6 + 0.4 * Math.sin(t * 30));
    g.strokeCircle(x, y, r + 5);
  }
}

/** R+ on the beat: a crackling bolt of dark energy carrying a trap onto its victim. */
export function drawDarkBolt(g: Phaser.GameObjects.Graphics, col: ColorFn, x1: number, y1: number, x2: number, y2: number, k: number): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 2) return;
  const nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
  const pts: Array<{ x: number; y: number }> = [];
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const j = i === 0 || i === n ? 0 : Math.sin(i * 2.7 + k * 20) * 9;
    pts.push({ x: x1 + (x2 - x1) * f + nx * j, y: y1 + (y2 - y1) * f + ny * j });
  }
  for (const [w, c, a] of [[6, SHADOW.violet, 0.5], [2.4, SHADOW.pale, 0.95]] as const) {
    g.lineStyle(w, col(c), a * (1 - k));
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) g.lineTo(p.x, p.y);
    g.strokePath();
  }
}

/**
 * Q+ Stifling Shade: the red shadow — the living shadow's orb, in blood, with two curled horns, a
 * mane of black flame and burning eyes. Same wind-up / rake as the purple one.
 */
export function drawRedShade(
  g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, ang: number, t: number,
  windup: number, slash: number,
): void {
  const RED = SHADOW.blood, DARK = 0x3a0010, HOT = 0xff6a7a;
  g.fillStyle(DARK, 0.5);
  g.fillEllipse(x, y + r * 0.85, r * 2.3, r * 0.75);
  for (let i = 0; i < 4; i++) {
    const wa = ang + Math.PI + (i - 1.5) * 0.45 + Math.sin(t * 3 + i) * 0.2;
    g.fillStyle(i % 2 ? DARK : col(SHADOW.pitch), 0.7);
    shadowTendril(g, x, y, wa, r * 1.35, r * 0.32, Math.sin(t * 2 + i) * 6, 3, t * 4 + i);
  }
  const bob = Math.sin(t * 6) * 1.5;
  // Horns: two curved wedges sweeping up and back off the brow.
  for (const side of [-1, 1]) {
    const hx = x + side * r * 0.55, hy = y + bob - r * 0.7;
    g.fillStyle(0x1a0006, 1);
    g.fillTriangle(hx - side * 4, hy + 3, hx + side * 4, hy + 4, hx + side * r * 0.55, hy - r * 0.75);
    g.fillStyle(0x5a1020, 1);
    g.fillTriangle(hx + side * 1, hy + 2, hx + side * 3.5, hy + 2, hx + side * r * 0.5, hy - r * 0.62);
  }
  drawCritterOrb(g, x, y + bob, r, RED, 0.97);
  g.lineStyle(1.8, HOT, 0.8);
  g.strokeCircle(x, y + bob, r);
  // A crown of black flame licking up off it.
  for (let i = 0; i < 5; i++) {
    const fx = x + (i - 2) * r * 0.32;
    const h = r * (0.35 + 0.2 * Math.sin(t * 9 + i * 1.7));
    g.fillStyle(0x1a0006, 0.75);
    g.fillTriangle(fx - 3, y + bob - r * 0.75, fx + 3, y + bob - r * 0.75, fx + Math.sin(t * 5 + i) * 2, y + bob - r * 0.75 - h);
  }
  drawCritterEyes(g, x, y + bob - 1, r, ang, 1, { glow: 0xffcc55, squint: 0.45 + windup * 0.4, brow: 1, browColor: 0x1a0006 });
  const base = ang + (slash > 0 ? -1.1 + slash * 2.2 : -0.9 * windup);
  const reach = r * (1.15 + (slash > 0 ? 0.75 : 0.2 * windup));
  const hx = x + Math.cos(base) * reach, hy = y + bob + Math.sin(base) * reach;
  drawCritterBall(g, hx, hy, r * 0.38, 0x8a1428, 0.97);
  for (let i = -1; i <= 1; i++) {
    g.fillStyle(HOT, 0.95);
    shadowTendril(g, hx, hy, base + i * 0.32, r * 0.8, r * 0.12, 5, 0, i);
  }
  if (slash > 0) {
    g.lineStyle(3.5, HOT, 0.85 * (1 - slash));
    g.beginPath();
    g.arc(x, y + bob, r * 2, ang - 0.75, ang - 0.75 + 1.5 * slash);
    g.strokePath();
  }
}

// ── R: Blight Bomb ────────────────────────────────────────────────────────

/** The bomb: a black orb with a purple fuse-glow and a ring of thorns that grip what it hits. */
export function drawBlightBomb(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, t: number, stuck: boolean): void {
  const pulse = 0.5 + 0.5 * Math.sin(t * (stuck ? 10 : 6));
  g.fillStyle(col(SHADOW.amethyst), 0.25 + 0.25 * pulse);
  g.fillCircle(x, y, 14);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + t * (stuck ? 0 : 3);
    g.fillStyle(col(SHADOW.plum), 1);
    shadowTendril(g, x, y, a, 13, 2.4, 2, 0, i);
  }
  drawCritterBall(g, x, y, 8.5, col(SHADOW.pitch), 1);
  g.fillStyle(col(SHADOW.lilac), 0.6 + 0.4 * pulse);
  g.fillCircle(x + 2, y - 2, 2.6);
  g.lineStyle(1.5, col(SHADOW.orchid), 0.9);
  g.strokeCircle(x, y, 8.5);
}

// ── F: Dark Lantern ───────────────────────────────────────────────────────

/**
 * A crooked iron post with a black lantern hung off its arm. Its light is black-light: a deep
 * violet glow on the floor, never warm. `life` 1 → 0 dims it out.
 */
export function drawLantern(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, auraR: number, t: number, life: number, rise: number): void {
  const flick = 0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 3.7);
  const a = Math.min(1, life * 4) * rise;
  // Black-light pooled on the floor.
  g.fillStyle(col(SHADOW.orchid), 0.08 * a * flick);
  g.fillCircle(x, y, auraR);
  g.fillStyle(col(SHADOW.amethyst), 0.1 * a * flick);
  g.fillCircle(x, y, auraR * 0.62);
  g.lineStyle(1.5, col(SHADOW.lilac), 0.35 * a);
  g.strokeCircle(x, y, auraR);
  // The post, bent twice.
  const h = 46 * rise;
  g.lineStyle(4, 0x2a2633, a);
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x - 2, y - h * 0.45);
  g.lineTo(x + 3, y - h * 0.8);
  g.lineTo(x + 1, y - h);
  g.strokePath();
  g.fillStyle(0x2a2633, a);
  g.fillEllipse(x, y + 1, 14, 5);
  // The crooked arm and the lantern on it.
  const ax = x + 1, ay = y - h;
  g.lineStyle(3, 0x2a2633, a);
  g.lineBetween(ax, ay, ax + 14, ay + 3);
  const sway = Math.sin(t * 1.6) * 2;
  const lx = ax + 14 + sway, ly = ay + 13;
  g.lineStyle(1, 0x2a2633, a);
  g.lineBetween(ax + 14, ay + 3, lx, ly - 7);
  g.fillStyle(col(SHADOW.lilac), 0.35 * a * flick);
  g.fillCircle(lx, ly, 13);
  g.fillStyle(0x0b0910, a);
  g.fillRect(lx - 5, ly - 7, 10, 13);
  g.fillStyle(col(SHADOW.amethyst), 0.9 * a * flick);
  g.fillRect(lx - 3, ly - 5, 6, 9);
  g.fillStyle(col(SHADOW.mauve), 0.9 * a * flick);
  g.fillCircle(lx, ly, 2);
  g.fillStyle(0x0b0910, a);
  g.fillTriangle(lx - 6, ly - 7, lx + 6, ly - 7, lx, ly - 12);
}

/** Purple flames licking someone over half-shadowed in a lantern's light. `k` 0…1 strength. */
export function drawPurpleFlames(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, k: number, t: number): void {
  const n = 4 + Math.round(k * 4);
  for (let i = 0; i < n; i++) {
    const ph = (t * 2.2 + i * 0.37) % 1;
    const fx = x + Math.sin(i * 2.3 + t * 3) * r * 0.6;
    const fy = y + r * 0.3 - ph * r * (1 + k);
    const fr = (3 + k * 4) * (1 - ph);
    g.fillStyle(col(i % 2 ? SHADOW.amethyst : SHADOW.lilac), 0.85 * (1 - ph));
    g.fillTriangle(fx - fr, fy + fr, fx + fr, fy + fr, fx, fy - fr * 1.8);
  }
}

// ── Q: We die in the dark ─────────────────────────────────────────────────

/** One unrevealed tile of the board: a puff of purple cloud. */
export function drawCloudTile(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, s: number, t: number, i: number, alpha: number): void {
  const wob = Math.sin(t * 0.9 + i * 1.7) * 0.06;
  g.fillStyle(col(i % 3 === 0 ? SHADOW.plum : SHADOW.violet), alpha * 0.92);
  g.fillRect(x - s / 2, y - s / 2, s, s);
  g.fillStyle(col(SHADOW.orchid), alpha * 0.22);
  g.fillCircle(x - s * 0.15, y - s * 0.12, s * (0.32 + wob));
  g.fillStyle(col(SHADOW.umbra), alpha * 0.4);
  g.fillCircle(x + s * 0.2, y + s * 0.18, s * 0.26);
}

/** A revealed tile: dark floor showing through, framed. */
export function drawOpenTile(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, s: number, alpha: number): void {
  g.lineStyle(1, col(SHADOW.plum), alpha * 0.5);
  g.strokeRect(x - s / 2 + 0.5, y - s / 2 + 0.5, s - 1, s - 1);
}

/** A mine as its owner sees it: a skull-ish dark orb with a lilac spark. */
export function drawMine(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, s: number, t: number): void {
  const p = 0.5 + 0.5 * Math.sin(t * 4 + x * 0.1);
  g.fillStyle(col(SHADOW.lilac), 0.18 + 0.15 * p);
  g.fillCircle(x, y, s * 0.42);
  drawCritterBall(g, x, y, s * 0.22, col(SHADOW.abyss), 0.95);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.785;
    g.lineStyle(2, col(SHADOW.orchid), 0.9);
    g.lineBetween(x + Math.cos(a) * s * 0.2, y + Math.sin(a) * s * 0.2, x + Math.cos(a) * s * 0.34, y + Math.sin(a) * s * 0.34);
  }
  g.fillStyle(col(SHADOW.mauve), 0.6 + 0.4 * p);
  g.fillCircle(x, y, 2.2);
}

/** The purple numerals — brighter the more mines a tile touches. */
export const MINE_NUMBER_COLORS = ['#b388ff', '#c06bff', '#d94cff', '#ff4ce0', '#ff4c9a', '#ff4c6a', '#ff6a4c', '#ff9a4c'];
