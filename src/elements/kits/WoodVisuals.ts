import Phaser from 'phaser';
import { FxBase, TAU, easeIn, easeOut, drawCritterOrb, drawCritterEyes, drawCritterGlint, drawCritterBall } from './ElementVisuals';
import { WOOD, WoodColorFn, leafPair, wjit } from './GluttonyVisuals';

/**
 * Wood's healer art (the 2026-12-18 revamp). The ent, the birch palette and the leaf/teacup
 * painters stay in GluttonyVisuals; everything the new kit puts on the field is here: the mending
 * thorn, the escape root, the four brews and their menu, Cycle of Life's root circle, the
 * ambrosia dust, and the woodland sprite with the wings it lends.
 *
 * Every colour goes through `tint` so a skin can remap the palette.
 */

export type BrewKind = 'bark' | 'swift' | 'fury' | 'charge';
export const BREW_KINDS: BrewKind[] = ['bark', 'swift', 'fury', 'charge'];

/** What each brew looks like: the liquid, its glow, and an accent for the vessel. */
export const BREW_LOOK: Record<BrewKind, { name: string; liquid: number; glow: number; accent: number }> = {
  bark: { name: 'Barkbrew', liquid: WOOD.amber, glow: WOOD.amberLit, accent: WOOD.woodDark },
  swift: { name: 'Swiftsap', liquid: 0x5fd08a, glow: 0xb8ffd0, accent: 0x2f7a4a },
  fury: { name: 'Thornwine', liquid: 0xc8302c, glow: 0xff8a5a, accent: 0x5a1a14 },
  charge: { name: 'Ambermead', liquid: 0xf2c440, glow: 0xfff0a0, accent: 0x7a4cc8 },
};

const P = (x: number, y: number): Phaser.Geom.Point => new Phaser.Geom.Point(x, y);

// ── Click: Mend ──────────────────────────────────────────────────────────────

/**
 * A thorn in flight. The healing one is a green rose-thorn with a bead of sap glowing at its
 * base; the sprite's harmful one is dark bramble, barbed, with a red tip.
 */
export function mendThorn(
  g: Phaser.GameObjects.Graphics, tint: WoodColorFn, x: number, y: number, ang: number, alpha: number,
  harmful: boolean, t: number,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const L = harmful ? 15 : 13;
  const W = harmful ? 4.2 : 4.8;
  const at = (fx: number, fy: number): Phaser.Geom.Point => P(x + c * fx - s * fy, y + s * fx + c * fy);
  // Glow trail.
  g.fillStyle(tint(harmful ? 0xff6a4a : WOOD.leafLit), alpha * 0.22);
  g.fillEllipse(x - c * 6, y - s * 6, 26, 12);
  const body = [at(L, 0), at(-L * 0.35, W), at(-L * 0.55, 0), at(-L * 0.35, -W)];
  g.fillStyle(tint(harmful ? 0x3a1f16 : WOOD.leafDark), alpha);
  g.fillPoints(body, true);
  const lit = [at(L * 0.85, -0.4), at(-L * 0.25, W * 0.6), at(-L * 0.3, -W * 0.2)];
  g.fillStyle(tint(harmful ? 0x7a3a24 : WOOD.leaf), alpha);
  g.fillPoints(lit, true);
  if (harmful) {
    // Barbs, and a red tip.
    g.lineStyle(1.4, tint(0x2a140e), alpha);
    for (const k of [-1, 1]) {
      const b0 = at(-L * 0.05, W * 0.55 * k);
      const b1 = at(-L * 0.35, W * 1.5 * k);
      g.lineBetween(b0.x, b0.y, b1.x, b1.y);
    }
    const tip = at(L, 0);
    g.fillStyle(tint(0xff5a3a), alpha);
    g.fillCircle(tip.x, tip.y, 1.6);
  } else {
    // A bead of sap at the base, pulsing, and a leaf off the side.
    const bead = at(-L * 0.5, 0);
    const pulse = 0.8 + 0.2 * Math.sin(t * 14);
    g.fillStyle(tint(WOOD.amberLit), alpha * 0.35);
    g.fillCircle(bead.x, bead.y, 5 * pulse);
    g.fillStyle(tint(WOOD.sapGlow), alpha);
    g.fillCircle(bead.x, bead.y, 2.2);
    const lf = at(-L * 0.1, -W * 0.9);
    leafPair(g, tint, lf.x, lf.y, 2, ang - Math.PI * 0.75, alpha * 0.9);
  }
}

// ── R: Escape Root ───────────────────────────────────────────────────────────

/**
 * A root growing along `pts`: a dark bark stroke with a lighter ridge, rootlets off both sides,
 * leaves budding along it, and a pointed living tip. `life` 0..1 fades and shrivels it.
 */
export function escapeRoot(
  g: Phaser.GameObjects.Graphics, tint: WoodColorFn, pts: { x: number; y: number }[], t: number, alpha: number,
  life: number, seed: number, ready: boolean,
): void {
  const n = pts.length;
  if (n < 2) return;
  const a = alpha * life;
  const width = (i: number): number => 3 + 6 * (1 - i / (n - 1)) * (0.6 + 0.4 * life);
  // Shadow.
  for (let i = 1; i < n; i++) {
    g.lineStyle(width(i) + 3, tint(WOOD.ink), a * 0.3);
    g.lineBetween(pts[i - 1].x + 2, pts[i - 1].y + 4, pts[i].x + 2, pts[i].y + 4);
  }
  for (let i = 1; i < n; i++) {
    g.lineStyle(width(i) + 2, tint(WOOD.barkDark), a);
    g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
  }
  for (let i = 1; i < n; i++) {
    g.lineStyle(width(i), tint(WOOD.wood), a);
    g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
  }
  for (let i = 1; i < n; i++) {
    g.lineStyle(Math.max(1, width(i) * 0.3), tint(WOOD.woodLit), a * 0.8);
    g.lineBetween(pts[i - 1].x - 1, pts[i - 1].y - 1.5, pts[i].x - 1, pts[i].y - 1.5);
  }
  // Rootlets and buds.
  for (let i = 2; i < n - 1; i += 2) {
    const p = pts[i], q = pts[i - 1];
    const ang = Math.atan2(p.y - q.y, p.x - q.x);
    const side = wjit(seed, i) > 0.5 ? 1 : -1;
    const ra = ang + side * (1.1 + wjit(seed, i + 7) * 0.6);
    const rl = 6 + wjit(seed, i + 3) * 8;
    g.lineStyle(1.6, tint(WOOD.barkDark), a * 0.9);
    g.lineBetween(p.x, p.y, p.x + Math.cos(ra) * rl, p.y + Math.sin(ra) * rl);
    if (i % 4 === 0) leafPair(g, tint, p.x, p.y, 2.6 + Math.sin(t * 3 + i) * 0.3, ang - side * 1.3, a);
  }
  // The tip: a pale growing point with a glow — gold once it is ready to carry you.
  const tip = pts[n - 1];
  const prev = pts[n - 2];
  const ta = Math.atan2(tip.y - prev.y, tip.x - prev.x);
  const glow = ready ? WOOD.autumnLit : WOOD.leafLit;
  g.fillStyle(tint(glow), a * (0.3 + 0.15 * Math.sin(t * 10)));
  g.fillCircle(tip.x, tip.y, ready ? 14 : 9);
  g.fillStyle(tint(WOOD.birchLit), a);
  g.fillTriangle(
    tip.x + Math.cos(ta) * 8, tip.y + Math.sin(ta) * 8,
    tip.x + Math.cos(ta + 1.8) * 4, tip.y + Math.sin(ta + 1.8) * 4,
    tip.x + Math.cos(ta - 1.8) * 4, tip.y + Math.sin(ta - 1.8) * 4,
  );
  leafPair(g, tint, tip.x, tip.y, 3, ta + Math.PI, a, ready);
}

// ── E: the brews ─────────────────────────────────────────────────────────────

/**
 * The vessel each brew comes in, `size` ≈ its half-height. Barkbrew is a wooden mug with amber
 * foam and a bark band; Swiftsap a slim green flask with a leaf stopper and a swirl inside;
 * Thornwine a goblet wound in brambles; Ambermead a golden acorn-cup with sparks over it.
 * `fill` 0..1 is how far it is cooked.
 */
export function brewVessel(
  g: Phaser.GameObjects.Graphics, tint: WoodColorFn, kind: BrewKind, x: number, y: number, size: number,
  alpha: number, t: number, fill = 1,
): void {
  const L = BREW_LOOK[kind];
  const s = size;
  g.fillStyle(tint(WOOD.ink), alpha * 0.35);
  g.fillEllipse(x, y + s * 1.05, s * 1.8, s * 0.45);
  switch (kind) {
    case 'bark': {
      // Mug body.
      g.fillStyle(tint(WOOD.woodDark), alpha);
      g.fillRoundedRect(x - s * 0.8, y - s * 0.7, s * 1.6, s * 1.7, s * 0.25);
      g.fillStyle(tint(WOOD.wood), alpha);
      g.fillRoundedRect(x - s * 0.66, y - s * 0.6, s * 1.32, s * 1.5, s * 0.2);
      // Staves.
      g.lineStyle(1, tint(WOOD.woodDark), alpha * 0.8);
      for (const k of [-0.3, 0.1, 0.45]) g.lineBetween(x + s * k, y - s * 0.55, x + s * k, y + s * 0.85);
      // Birch band.
      g.fillStyle(tint(WOOD.birch), alpha);
      g.fillRect(x - s * 0.8, y + s * 0.15, s * 1.6, s * 0.28);
      g.fillStyle(tint(WOOD.barkDark), alpha);
      g.fillRect(x - s * 0.3, y + s * 0.2, s * 0.3, s * 0.1);
      // Handle.
      g.lineStyle(s * 0.22, tint(WOOD.woodDark), alpha);
      g.beginPath();
      g.arc(x + s * 0.85, y + s * 0.1, s * 0.38, -Math.PI / 2, Math.PI / 2);
      g.strokePath();
      // Amber foam.
      g.fillStyle(tint(L.liquid), alpha * (0.4 + 0.6 * fill));
      g.fillEllipse(x, y - s * 0.62, s * 1.36, s * 0.42);
      g.fillStyle(tint(L.glow), alpha * fill);
      for (let i = 0; i < 4; i++) g.fillCircle(x - s * 0.45 + i * s * 0.3, y - s * 0.72 + Math.sin(t * 3 + i) * 1, s * 0.16);
      break;
    }
    case 'swift': {
      // Slim flask: round bottom, neck, leaf stopper.
      g.fillStyle(tint(L.accent), alpha);
      g.fillCircle(x, y + s * 0.3, s * 0.78);
      g.fillRect(x - s * 0.26, y - s * 0.9, s * 0.52, s * 0.9);
      g.fillStyle(tint(0xe8fff0), alpha * 0.55);
      g.fillCircle(x, y + s * 0.3, s * 0.66);
      g.fillRect(x - s * 0.16, y - s * 0.85, s * 0.32, s * 0.9);
      g.fillStyle(tint(L.liquid), alpha * (0.5 + 0.5 * fill));
      g.fillCircle(x, y + s * 0.4, s * 0.56 * (0.5 + 0.5 * fill));
      // The swirl.
      g.lineStyle(1.3, tint(L.glow), alpha * fill);
      g.beginPath();
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        const a = t * 5 + u * TAU * 1.3;
        const r = s * 0.42 * u;
        if (i === 0) g.moveTo(x + Math.cos(a) * r, y + s * 0.4 + Math.sin(a) * r * 0.7);
        else g.lineTo(x + Math.cos(a) * r, y + s * 0.4 + Math.sin(a) * r * 0.7);
      }
      g.strokePath();
      leafPair(g, tint, x, y - s * 0.95, s * 0.32, -Math.PI / 2, alpha);
      g.fillStyle(0xffffff, alpha * 0.6);
      g.fillEllipse(x - s * 0.3, y + s * 0.05, s * 0.2, s * 0.34);
      break;
    }
    case 'fury': {
      // Goblet: bowl, stem, foot, wound in brambles.
      g.fillStyle(tint(L.accent), alpha);
      g.fillTriangle(x - s * 0.85, y - s * 0.7, x + s * 0.85, y - s * 0.7, x, y + s * 0.3);
      g.fillRect(x - s * 0.1, y + s * 0.2, s * 0.2, s * 0.6);
      g.fillEllipse(x, y + s * 0.85, s * 1.1, s * 0.3);
      g.fillStyle(tint(L.liquid), alpha * (0.5 + 0.5 * fill));
      g.fillTriangle(x - s * 0.7, y - s * 0.62, x + s * 0.7, y - s * 0.62, x, y + s * 0.12);
      g.fillStyle(tint(L.glow), alpha * fill * 0.8);
      g.fillEllipse(x, y - s * 0.62, s * 1.3, s * 0.2);
      // Brambles round the bowl.
      g.lineStyle(1.4, tint(0x3a2416), alpha);
      g.beginPath();
      for (let i = 0; i <= 12; i++) {
        const u = i / 12;
        const bx = x - s * 0.75 + u * s * 1.5;
        const by = y - s * 0.35 + Math.sin(u * TAU * 1.5) * s * 0.12 + u * s * 0.1;
        if (i === 0) g.moveTo(bx, by); else g.lineTo(bx, by);
      }
      g.strokePath();
      for (let i = 0; i < 4; i++) {
        const bx = x - s * 0.55 + i * s * 0.36;
        const by = y - s * 0.38 + Math.sin(i * 2.3) * s * 0.1;
        g.fillStyle(tint(0x2a140e), alpha);
        g.fillTriangle(bx, by - s * 0.22, bx - s * 0.07, by, bx + s * 0.07, by);
      }
      break;
    }
    case 'charge': {
      // An acorn-cup: a scaly cap for a bowl, golden mead in it, sparks rising.
      g.fillStyle(tint(WOOD.woodDark), alpha);
      g.fillEllipse(x, y + s * 0.15, s * 1.8, s * 1.4);
      g.fillStyle(tint(WOOD.wood), alpha);
      g.fillEllipse(x, y + s * 0.12, s * 1.6, s * 1.2);
      g.lineStyle(1, tint(WOOD.woodDark), alpha * 0.9);
      for (let r = 0; r < 3; r++) {
        for (let i = 0; i < 5; i++) {
          const cx = x - s * 0.6 + i * s * 0.3 + (r % 2) * s * 0.15;
          const cy = y + s * 0.05 + r * s * 0.25;
          g.strokeEllipse(cx, cy, s * 0.26, s * 0.18);
        }
      }
      g.fillStyle(tint(L.liquid), alpha * (0.5 + 0.5 * fill));
      g.fillEllipse(x, y - s * 0.42, s * 1.5, s * 0.46);
      g.fillStyle(tint(L.glow), alpha * fill);
      g.fillEllipse(x - s * 0.2, y - s * 0.46, s * 0.6, s * 0.14);
      // Stalk.
      g.lineStyle(s * 0.16, tint(WOOD.woodDark), alpha);
      g.lineBetween(x + s * 0.7, y - s * 0.1, x + s * 1.0, y - s * 0.4);
      // Sparks, violet and gold.
      for (let i = 0; i < 4; i++) {
        const u = (t * 0.9 + i / 4) % 1;
        const px = x + Math.sin(i * 2.1 + t * 2) * s * 0.5;
        const py = y - s * 0.6 - u * s * 1.2;
        g.fillStyle(tint(i % 2 ? L.accent : L.glow), alpha * (1 - u) * fill);
        g.fillCircle(px, py, s * 0.12);
      }
      break;
    }
  }
}

/**
 * The brew menu at the top of the screen: four vessels in a birch-bark strip, the chosen one
 * lifted on an amber plate. While cooking, the chosen plate fills with a ring of progress.
 */
export function brewMenu(
  g: Phaser.GameObjects.Graphics, tint: WoodColorFn, cx: number, y: number, chosen: BrewKind, cook: number | null,
  ready: boolean, t: number, hover: number,
): { x: number; y: number; r: number }[] {
  const step = 46;
  const slots = BREW_KINDS.map((_, i) => ({ x: cx + (i - 1.5) * step, y, r: 19 }));
  // The strip.
  const w = step * 4 + 14;
  g.fillStyle(tint(WOOD.ink), 0.55);
  g.fillRoundedRect(cx - w / 2, y - 24, w, 48, 12);
  g.lineStyle(2, tint(WOOD.birchShadow), 0.9);
  g.strokeRoundedRect(cx - w / 2, y - 24, w, 48, 12);
  for (let k = 0; k < 6; k++) {
    g.fillStyle(tint(WOOD.barkDark), 0.6);
    g.fillRect(cx - w / 2 + 10 + k * (w - 20) / 6, y - 24, 8, 2);
  }
  BREW_KINDS.forEach((kind, i) => {
    const s = slots[i];
    const on = kind === chosen;
    const L = BREW_LOOK[kind];
    g.fillStyle(tint(on ? WOOD.amberDeep : WOOD.bark), on ? 0.95 : 0.7);
    g.fillCircle(s.x, s.y, s.r);
    if (on) {
      g.lineStyle(2.2, tint(L.glow), 0.9 + 0.1 * Math.sin(t * 5));
      g.strokeCircle(s.x, s.y, s.r + 1);
    } else if (hover === i) {
      g.lineStyle(1.6, tint(WOOD.birchLit), 0.7);
      g.strokeCircle(s.x, s.y, s.r);
    }
    if (on && cook !== null) {
      g.lineStyle(3.2, tint(L.glow), 1);
      g.beginPath();
      g.arc(s.x, s.y, s.r + 4, -Math.PI / 2, -Math.PI / 2 + TAU * cook);
      g.strokePath();
    }
    brewVessel(g, tint, kind, s.x, s.y + 1, on ? 9.5 : 8, on ? 1 : (ready ? 0.75 : 0.5), t, on && cook !== null ? Math.max(0.2, cook) : 1);
  });
  return slots;
}

/** A pot on the boil in front of the ent while it cooks: steam, bubbles, the brew's colour. */
export function brewCauldron(
  g: Phaser.GameObjects.Graphics, tint: WoodColorFn, kind: BrewKind, x: number, y: number, cook: number, t: number,
  alpha: number, locked: boolean,
): void {
  const L = BREW_LOOK[kind];
  // Fire under it.
  for (let i = 0; i < 3; i++) {
    const fx = x - 6 + i * 6;
    const h = 5 + Math.sin(t * 18 + i * 2) * 2;
    g.fillStyle(tint(0xff9a3a), alpha * 0.85);
    g.fillTriangle(fx - 3, y + 10, fx + 3, y + 10, fx, y + 10 - h);
  }
  g.fillStyle(tint(WOOD.barkDark), alpha);
  g.fillEllipse(x, y + 3, 24, 16);
  g.fillStyle(tint(WOOD.bark), alpha);
  g.fillEllipse(x, y + 1, 20, 12);
  g.fillStyle(tint(L.liquid), alpha);
  g.fillEllipse(x, y - 3, 18, 6);
  g.fillStyle(tint(L.glow), alpha * (0.4 + cook * 0.6));
  for (let i = 0; i < 3; i++) {
    const u = (t * (1.4 + cook * 2) + i / 3) % 1;
    g.fillCircle(x - 5 + i * 5, y - 4 - u * 4, 1.6 * (1 - u) + 0.6);
  }
  // Steam.
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.8 + i / 3) % 1;
    g.fillStyle(tint(0xffffff), alpha * 0.25 * (1 - u) * (0.4 + cook));
    g.fillCircle(x + Math.sin(t * 2 + i) * 4, y - 8 - u * 18, 3 + u * 4);
  }
  // The sprite's brew cannot be spilt: a ring of gold leaves holds the pot.
  if (locked) {
    for (let i = 0; i < 6; i++) {
      const a = t * 1.5 + (i / 6) * TAU;
      leafPair(g, tint, x + Math.cos(a) * 16, y + Math.sin(a) * 9, 2, a, alpha, true);
    }
  }
}

// ── Cycle of Life ────────────────────────────────────────────────────────────

/**
 * Where a Wood fell: a ring of gnarled roots breaking the ground, a green glow inside, little
 * white flowers on the roots, and motes rising from the middle.
 */
export function rootCircle(
  g: Phaser.GameObjects.Graphics, tint: WoodColorFn, x: number, y: number, r: number, t: number, alpha: number,
  seed: number,
): void {
  g.fillStyle(tint(WOOD.leaf), alpha * (0.1 + 0.03 * Math.sin(t * 2)));
  g.fillEllipse(x, y, r * 2, r * 1.5);
  g.fillStyle(tint(WOOD.leafLit), alpha * 0.08);
  g.fillEllipse(x, y, r * 1.3, r * 0.95);
  // Roots: overlapping arcs breaking the surface.
  const arcs = 9;
  for (let i = 0; i < arcs; i++) {
    const a0 = (i / arcs) * TAU + wjit(seed, i) * 0.4;
    const span = 0.7 + wjit(seed, i + 9) * 0.4;
    const rr = r * (0.88 + wjit(seed, i + 3) * 0.16);
    const width = 4 + wjit(seed, i + 5) * 3;
    for (const [w, c, k] of [[width + 2, WOOD.barkDark, 1], [width, WOOD.wood, 1], [width * 0.35, WOOD.woodLit, 0.8]] as const) {
      g.lineStyle(w, tint(c), alpha * k);
      g.beginPath();
      for (let s = 0; s <= 8; s++) {
        const a = a0 + (s / 8) * span;
        const bump = Math.sin((s / 8) * Math.PI) * 3;
        const px = x + Math.cos(a) * (rr + bump);
        const py = y + Math.sin(a) * (rr + bump) * 0.75 - bump * 0.6;
        if (s === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.strokePath();
    }
    // A flower on every other root.
    if (i % 2 === 0) {
      const a = a0 + span * 0.5;
      const fx = x + Math.cos(a) * rr;
      const fy = y + Math.sin(a) * rr * 0.75 - 3;
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * TAU + t * 0.3;
        g.fillStyle(tint(WOOD.birchLit), alpha);
        g.fillCircle(fx + Math.cos(pa) * 2.4, fy + Math.sin(pa) * 2.4, 1.8);
      }
      g.fillStyle(tint(WOOD.autumnLit), alpha);
      g.fillCircle(fx, fy, 1.4);
    } else {
      const a = a0 + span * 0.3;
      leafPair(g, tint, x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.75 - 2, 2.6, -Math.PI / 2 + Math.sin(t + i) * 0.3, alpha);
    }
  }
  // A sapling in the middle — what is left of the ent.
  g.lineStyle(2.4, tint(WOOD.birch), alpha);
  g.lineBetween(x, y + 4, x, y - 14);
  g.lineStyle(1, tint(WOOD.barkDark), alpha);
  g.lineBetween(x - 1.5, y - 4, x + 1.5, y - 4);
  leafPair(g, tint, x, y - 14, 3.2, -Math.PI / 2 + Math.sin(t * 1.4) * 0.15, alpha);
  // Motes rising.
  for (let i = 0; i < 7; i++) {
    const u = (t * 0.35 + wjit(seed, i + 20)) % 1;
    const a = wjit(seed, i + 30) * TAU;
    const d = r * 0.7 * wjit(seed, i + 40);
    g.fillStyle(tint(i % 3 ? WOOD.leafLit : WOOD.sapGlow), alpha * 0.8 * Math.sin(u * Math.PI));
    g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7 - u * 34, 1.6);
  }
}

// ── F: Eternal Regrowth ──────────────────────────────────────────────────────

/** A handful of ambrosia in the air: a tumbling cloud of golden glitter. */
export function ambrosiaCloud(
  g: Phaser.GameObjects.Graphics, tint: WoodColorFn, x: number, y: number, t: number, alpha: number, seed: number,
): void {
  g.fillStyle(tint(WOOD.autumnLit), alpha * 0.25);
  g.fillCircle(x, y, 12);
  for (let i = 0; i < 12; i++) {
    const a = wjit(seed, i) * TAU + t * (2 + wjit(seed, i + 5) * 3);
    const d = 3 + wjit(seed, i + 9) * 9;
    const tw = 0.5 + 0.5 * Math.sin(t * 20 + i * 1.7);
    g.fillStyle(tint(i % 4 === 0 ? 0xffffff : WOOD.autumnLit), alpha * (0.5 + 0.5 * tw));
    g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.8 + tw * 1.2);
  }
}

/** On the Wood's screen only: where a fallen ally lies — a golden outline and a sprout waiting. */
export function corpseWisp(
  g: Phaser.GameObjects.Graphics, tint: WoodColorFn, x: number, y: number, t: number, alpha: number,
): void {
  const bob = Math.sin(t * 2) * 2;
  g.lineStyle(2, tint(WOOD.autumnLit), alpha * (0.5 + 0.2 * Math.sin(t * 3)));
  g.strokeEllipse(x, y + 14, 44, 14);
  g.fillStyle(tint(WOOD.autumnLit), alpha * 0.12);
  g.fillCircle(x, y, 22);
  // A spirit flame over the body.
  g.fillStyle(tint(WOOD.sapGlow), alpha * 0.55);
  g.fillEllipse(x, y - 30 + bob, 10, 14);
  g.fillStyle(tint(0xffffff), alpha * 0.8);
  g.fillCircle(x, y - 28 + bob, 2.6);
  leafPair(g, tint, x, y - 38 + bob, 2.4, -Math.PI / 2, alpha, true);
}

// ── Q: Woodland Sprite ───────────────────────────────────────────────────────

/** Two pairs of dragonfly wings, translucent, veined, beating. `span` is the upper wing's length. */
export function fairyWings(
  g: Phaser.GameObjects.Graphics, tint: WoodColorFn, x: number, y: number, span: number, t: number, alpha: number,
): void {
  const beat = 0.75 + 0.25 * Math.sin(t * 28);
  for (const side of [-1, 1]) {
    for (const [k, len, a0] of [[0, span, -0.55], [1, span * 0.75, 0.25]] as const) {
      const ang = a0 * (k === 0 ? beat : 1 / beat);
      const dx = side * Math.cos(ang) * len;
      const dy = Math.sin(ang) * len;
      const tipX = x + dx, tipY = y + dy;
      const nx = -dy / (len || 1), ny = dx / (len || 1);
      const w = len * 0.32;
      const pts = [P(x, y), P(x + dx * 0.5 + nx * w * side, y + dy * 0.5 + ny * w * side), P(tipX, tipY),
        P(x + dx * 0.5 - nx * w * 0.6 * side, y + dy * 0.5 - ny * w * 0.6 * side)];
      g.fillStyle(tint(0xd8fff0), alpha * 0.32);
      g.fillPoints(pts, true);
      g.lineStyle(1, tint(0xffffff), alpha * 0.6);
      g.strokePoints(pts, true);
      g.lineStyle(0.7, tint(WOOD.leafLit), alpha * 0.55);
      g.lineBetween(x, y, tipX, tipY);
    }
  }
}

/** The fairy: a small lit orb with big eyes, dragonfly wings, a leaf cap, and a glitter trail. */
export function woodFairy(
  g: Phaser.GameObjects.Graphics, tint: WoodColorFn, x: number, y: number, ang: number, t: number, alpha: number,
): void {
  const bob = Math.sin(t * 6) * 2.5;
  const fy = y + bob;
  g.fillStyle(tint(WOOD.sapGlow), alpha * 0.25);
  g.fillCircle(x, fy, 18);
  fairyWings(g, tint, x, fy - 2, 15, t, alpha);
  drawCritterOrb(g, x, fy, 8, tint(0x9ef0a8), alpha);
  drawCritterEyes(g, x, fy + 0.5, 8, ang, alpha);
  drawCritterGlint(g, x, fy, 8, alpha);
  leafPair(g, tint, x, fy - 7, 2.6, -Math.PI / 2, alpha, true);
  // Little ball hands.
  drawCritterBall(g, x - 8, fy + 4, 2.2, tint(0x9ef0a8), alpha);
  drawCritterBall(g, x + 8, fy + 4, 2.2, tint(0x9ef0a8), alpha);
  for (let i = 0; i < 5; i++) {
    const u = (t * 1.6 + i / 5) % 1;
    g.fillStyle(tint(i % 2 ? WOOD.autumnLit : 0xffffff), alpha * (1 - u));
    g.fillCircle(x - Math.cos(ang) * u * 18 + Math.sin(i * 3) * 3, fy + 6 + u * 10, 1.2 * (1 - u) + 0.4);
  }
}

/** The sprite's gift on its ally: wings on their back and a ring of gold leaves round their feet. */
export function sprigAura(
  g: Phaser.GameObjects.Graphics, tint: WoodColorFn, x: number, y: number, t: number, alpha: number,
): void {
  fairyWings(g, tint, x, y - 8, 30, t, alpha * 0.9);
  g.lineStyle(2, tint(WOOD.autumnLit), alpha * 0.55);
  g.strokeEllipse(x, y + 16, 60, 18);
  for (let i = 0; i < 6; i++) {
    const a = t * 0.9 + (i / 6) * TAU;
    leafPair(g, tint, x + Math.cos(a) * 30, y + 16 + Math.sin(a) * 9, 2.2, a, alpha * 0.8, true);
  }
}

/** The ent standing as a real tree while its sprite is out: a birch with a lit hollow in it. */
export function hollowGlow(
  g: Phaser.GameObjects.Graphics, tint: WoodColorFn, x: number, y: number, t: number, alpha: number,
): void {
  g.fillStyle(tint(WOOD.ink), alpha);
  g.fillEllipse(x, y, 10, 14);
  g.fillStyle(tint(WOOD.sapGlow), alpha * (0.5 + 0.3 * Math.sin(t * 4)));
  g.fillEllipse(x, y + 1, 6, 9);
}

// ── One-shots ────────────────────────────────────────────────────────────────

export class WoodHealFx extends FxBase {
  /** A thorn landing on an ally: a burst of leaves and a green ring. */
  mendHit(x: number, y: number): void {
    this.anim(9, 420, (g, t) => {
      g.lineStyle(2.5 * (1 - t), this.tint(WOOD.leafLit), 1 - t);
      g.strokeCircle(x, y, 8 + easeOut(t) * 22);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.3;
        leafPair(g, this.tint, x + Math.cos(a) * easeOut(t) * 20, y + Math.sin(a) * easeOut(t) * 20 - t * 8, 2.2, a, 1 - t);
      }
    });
  }

  /** The sprite's thorn into an enemy: splinters of bramble. */
  thornHit(x: number, y: number, ang: number): void {
    const bits = Array.from({ length: 6 }, () => ({ a: ang + Math.PI + (Math.random() - 0.5) * 1.8, d: 10 + Math.random() * 14 }));
    this.anim(9, 300, (g, t) => {
      for (const b of bits) {
        g.lineStyle(1.6, this.tint(0x3a1f16), 1 - t);
        const bx = x + Math.cos(b.a) * b.d * easeOut(t);
        const by = y + Math.sin(b.a) * b.d * easeOut(t);
        g.lineBetween(bx, by, bx + Math.cos(b.a) * 4, by + Math.sin(b.a) * 4);
      }
      g.fillStyle(this.tint(0xff5a3a), (1 - t) * 0.6);
      g.fillCircle(x, y, 5 * (1 - t));
    });
  }

  /** A brew served: a splash ring in its colour and that brew's own particles. */
  brewServe(kind: BrewKind, x: number, y: number, r: number): void {
    const L = BREW_LOOK[kind];
    const seed = Math.random() * 99;
    this.anim(3.4, 700, (g, t) => {
      const rr = r * easeOut(t);
      g.fillStyle(this.tint(L.liquid), 0.16 * (1 - t));
      g.fillEllipse(x, y, rr * 2, rr * 1.5);
      g.lineStyle(3 * (1 - t) + 1, this.tint(L.glow), 0.9 * (1 - t));
      g.strokeEllipse(x, y, rr * 2, rr * 1.5);
    });
    this.anim(9, 900, (g, t) => {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + wjit(seed, i) * 0.4;
        const d = r * (0.3 + 0.7 * wjit(seed, i + 3)) * easeOut(t);
        const px = x + Math.cos(a) * d;
        const py = y + Math.sin(a) * d * 0.75;
        const al = 1 - t;
        switch (kind) {
          case 'bark':
            g.fillStyle(this.tint(i % 2 ? WOOD.birch : WOOD.amberLit), al);
            g.fillRect(px - 2, py - 1 - t * 10, 4, 2.4);
            break;
          case 'swift':
            g.lineStyle(1.4, this.tint(L.glow), al);
            g.beginPath();
            g.arc(px, py - t * 6, 4 + t * 3, a, a + 2.4);
            g.strokePath();
            break;
          case 'fury':
            g.fillStyle(this.tint(i % 2 ? L.liquid : 0x2a140e), al);
            g.fillTriangle(px, py - 5, px - 2, py + 1, px + 2, py + 1);
            break;
          case 'charge':
            g.fillStyle(this.tint(i % 2 ? L.accent : L.glow), al);
            g.fillCircle(px, py - t * 26, 1.8 * (1 - t) + 0.6);
            break;
        }
      }
    });
  }

  /** The brew spilt — someone hit the cook. */
  brewSpill(x: number, y: number, kind: BrewKind): void {
    const L = BREW_LOOK[kind];
    const drops = Array.from({ length: 9 }, () => ({ a: Math.random() * TAU, d: 10 + Math.random() * 26 }));
    this.anim(4, 650, (g, t) => {
      g.fillStyle(this.tint(L.liquid), 0.55 * (1 - t));
      g.fillEllipse(x, y + 14, 20 + t * 30, 7 + t * 9);
      for (const dr of drops) {
        g.fillStyle(this.tint(L.liquid), 1 - t);
        g.fillCircle(x + Math.cos(dr.a) * dr.d * easeOut(t), y + 4 + Math.sin(dr.a) * dr.d * 0.5 * easeOut(t) + t * t * 12, 2);
      }
    });
  }

  /** Two bodies trading places through the root: a burst of leaves at each end. */
  swap(ax: number, ay: number, bx: number, by: number): void {
    for (const [x, y] of [[ax, ay], [bx, by]]) {
      this.anim(9, 520, (g, t) => {
        g.lineStyle(3 * (1 - t), this.tint(WOOD.leafLit), 1 - t);
        g.strokeEllipse(x, y + 10, 30 + t * 30, 10 + t * 10);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          leafPair(g, this.tint, x + Math.cos(a) * 14, y - easeIn(t) * 30 + Math.sin(a) * 6, 2.4, a, 1 - t);
        }
      });
    }
  }

  /** Ambrosia landing: a gold flash, glitter falling, and a ring the size of the burst. */
  ambrosiaBurst(x: number, y: number, r: number): void {
    const seed = Math.random() * 99;
    this.anim(3.4, 600, (g, t) => {
      g.fillStyle(this.tint(WOOD.autumnLit), 0.22 * (1 - t));
      g.fillEllipse(x, y, r * 2 * easeOut(t), r * 1.5 * easeOut(t));
      g.lineStyle(2.4 * (1 - t) + 0.6, this.tint(WOOD.sapGlow), 1 - t);
      g.strokeEllipse(x, y, r * 2 * easeOut(t), r * 1.5 * easeOut(t));
    });
    this.anim(9, 1100, (g, t) => {
      for (let i = 0; i < 22; i++) {
        const a = wjit(seed, i) * TAU;
        const d = r * wjit(seed, i + 5);
        const tw = 0.5 + 0.5 * Math.sin(t * 30 + i);
        g.fillStyle(this.tint(i % 3 ? WOOD.autumnLit : 0xffffff), (1 - t) * tw);
        g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.75 - 26 * (1 - t), 1.4);
      }
    });
  }

  /** Someone stood back up out of the ambrosia: a column of gold. */
  revive(x: number, y: number): void {
    this.anim(9, 900, (g, t) => {
      const h = 90 * easeOut(Math.min(1, t * 2));
      g.fillStyle(this.tint(WOOD.sapGlow), 0.35 * (1 - t));
      g.fillRect(x - 14, y - h + 16, 28, h);
      g.lineStyle(2, this.tint(WOOD.autumnLit), 1 - t);
      g.strokeEllipse(x, y + 16, 40 + t * 20, 12 + t * 6);
    });
  }

  /** The sprite leaving the tree, or going home to it. */
  spriteBurst(x: number, y: number): void {
    this.anim(9, 600, (g, t) => {
      g.lineStyle(2 * (1 - t) + 0.5, this.tint(WOOD.autumnLit), 1 - t);
      g.strokeCircle(x, y, 6 + 30 * easeOut(t));
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + t;
        g.fillStyle(this.tint(i % 2 ? 0xffffff : WOOD.sapGlow), 1 - t);
        g.fillCircle(x + Math.cos(a) * 30 * easeOut(t), y + Math.sin(a) * 30 * easeOut(t), 1.6);
      }
    });
  }
}
