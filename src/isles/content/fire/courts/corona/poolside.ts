import type { AreaPainter, Pt, Rect, Solid } from '../../../../IslesTypes';
import { dim, glow, lit, mixC, shadow, type G } from '../../../../art/IsleArt';
import { creel, netRack, poly, rod, rodStand, slab } from '../../courtArt';
import { POOL } from './layout';
import { BRASS, BRASS_DARK, BRASS_LIT, COPPER, GLASS_DEEP, GLASS_GLINT, GLASS_SHEEN, IRON, PLASMA, PLASMA_CORE, PLASMA_LIT } from './palette';

/**
 * The banks of the Glass Pool. The pylons drain into the water, so the people who fish it have put earthing rods round it, with copper run down
 * into the glass, and a jar that fills with what the rods drink.
 */

const RODS: Pt[] = [{ x: POOL.x + 46, y: POOL.y - 14 }, { x: POOL.x + POOL.w - 16, y: POOL.y - 14 }];
const JAR: Pt = { x: 806, y: 1092 };
/** Every so long the water discharges into the rods, one after the other. */
const BEAT = 4.2;

export const POOLSIDE_SOLIDS: Solid[] = [
  ...RODS.map((p): Solid => ({ kind: 'circle', x: p.x, y: p.y - 3, r: 9 })),
  { kind: 'circle', x: JAR.x, y: JAR.y - 6, r: 17 },
  { kind: 'rect', x: 482, y: 1030, w: 90, h: 8 },
  { kind: 'rect', x: 330, y: 1008, w: 54, h: 8 },
];

/** Copper strip let into the glass, from the rods round to the jar. */
export function poolsideGround(g: G): void {
  const y = POOL.y - 17, pts: Pt[] = [RODS[0], { x: RODS[0].x + 10, y }, { x: JAR.x - 40, y }, { x: JAR.x - 14, y: JAR.y - 14 }, JAR];
  for (const [w, c] of [[9, dim(COPPER, 0.55)], [5, 0xb0683a], [1.6, 0xf0b080]] as [number, number][]) { g.lineStyle(w, c, 1); for (let i = 0; i < pts.length - 1; i++) g.lineBetween(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y); }
  for (let x = RODS[0].x + 40; x < JAR.x - 50; x += 46) { g.fillStyle(BRASS_DARK, 1); g.fillRect(x - 5, y - 6, 10, 12); g.fillStyle(BRASS_LIT, 1); g.fillCircle(x, y, 2); }
}

/** A tall earthing rod: a stone foot, a stack of glass insulators, and a spike. */
function earthRod(g: G, { x, y }: Pt): void {
  shadow(g, x, y + 2, 34, 11);
  poly(g, [{ x: x - 13, y: y + 1 }, { x: x + 13, y: y + 1 }, { x: x + 8, y: y - 13 }, { x: x - 8, y: y - 13 }], IRON); poly(g, [{ x: x - 10, y: y - 1 }, { x: x + 10, y: y - 1 }, { x: x + 6, y: y - 11 }, { x: x - 6, y: y - 11 }], 0x6f6a74);
  rod(g, { x, y: y - 10 }, { x, y: y - 92 }, 5, 0xb0683a);
  for (let i = 0; i < 4; i++) { const yy = y - 24 - i * 13; g.fillStyle(dim(GLASS_DEEP, 0.4), 1); g.fillEllipse(x, yy + 1, 23 - i * 2, 9); g.fillStyle(mixC(GLASS_SHEEN, PLASMA_LIT, 0.25), 1); g.fillEllipse(x, yy - 1, 20 - i * 2, 7); g.fillStyle(GLASS_GLINT, 0.8); g.fillEllipse(x - 4, yy - 2.5, 6, 2); }
  g.fillStyle(BRASS_DARK, 1); g.fillCircle(x, y - 80, 6); g.fillStyle(BRASS_LIT, 1); g.fillCircle(x - 1, y - 81, 4); g.fillStyle(0xf0b080, 1); g.fillTriangle(x - 3, y - 88, x + 3, y - 88, x, y - 106);
}

/** The jar all of it goes into. Somebody has painted FULL on it, rather low down. */
function stormJar(g: G, { x, y }: Pt): void {
  shadow(g, x, y + 2, 50, 14);
  slab(g, x - 20, y - 8, 40, 9, 0x5a4a5a);
  g.fillStyle(dim(GLASS_DEEP, 0.5), 1); g.fillRoundedRect(x - 18, y - 56, 36, 50, 11); g.fillStyle(0x2a2440, 1); g.fillRoundedRect(x - 15, y - 53, 30, 44, 9); g.fillStyle(BRASS, 1); g.fillRect(x - 17, y - 26, 34, 4); g.fillRect(x - 17, y - 14, 34, 4);
  g.fillStyle(0xe8dcc0, 1); g.fillRect(x - 10, y - 37, 20, 8); g.fillStyle(0xb0302a, 1); for (let i = 0; i < 4; i++) g.fillRect(x - 8 + i * 4.4, y - 35, 3, 4);
  slab(g, x - 12, y - 62, 24, 8, BRASS_DARK); rod(g, { x, y: y - 60 }, { x, y: y - 74 }, 4, BRASS); g.fillStyle(BRASS_LIT, 1); g.fillCircle(x, y - 77, 6); g.fillStyle(0xffffff, 0.6); g.fillCircle(x - 2, y - 79, 2);
  g.fillStyle(GLASS_GLINT, 0.35); g.fillRoundedRect(x - 13, y - 50, 5, 34, 2);
}

/** A warning in the only language everybody here reads: a person, a fish, and the person's hair. */
function shockSign(g: G, x: number, y: number): void {
  shadow(g, x, y + 2, 30, 9);
  slab(g, x - 3, y - 50, 6, 52, 0x6a4a2c); slab(g, x - 26, y - 62, 52, 32, 0xe8dcc0);
  g.fillStyle(0x2a2630, 1); g.fillCircle(x - 12, y - 46, 5); g.fillRect(x - 14, y - 42, 4, 8); g.lineStyle(1.6, 0x2a2630, 1); for (let i = 0; i < 5; i++) g.lineBetween(x - 12, y - 48, x - 18 + i * 3, y - 58); g.lineBetween(x - 10, y - 40, x + 3, y - 46); g.lineBetween(x + 3, y - 46, x + 12, y - 38);
  g.fillStyle(PLASMA, 1); g.fillEllipse(x + 15, y - 37, 11, 6); g.fillTriangle(x + 9, y - 37, x + 5, y - 41, x + 5, y - 33);
}

export const POOLSIDE_PIECES: NonNullable<AreaPainter['pieces']> = [
  ...RODS.map((p) => ({ x: p.x, y: p.y, w: 50, h: 120, draw: (g: G) => earthRod(g, p) })),
  { x: JAR.x, y: JAR.y, w: 60, h: 90, draw: (g) => stormJar(g, JAR) },
  { x: 527, y: 1036, w: 120, h: 90, draw: (g) => netRack(g, 527, 1036, 84, 0x7a6a5a, 0xd8c8f0) },
  { x: 357, y: 1014, w: 90, h: 90, draw: (g) => rodStand(g, 357, 1014, 0x6b4a1c, [PLASMA, 0xffd54a, 0x8fe0e0]) },
  { x: 632, y: 1036, w: 60, h: 50, draw: (g) => creel(g, 632, 1036, 0xb89a64, 0xb0f0ff) },
  { x: 800, y: 1262, w: 60, h: 70, draw: (g) => shockSign(g, 800, 1262) },
];

const jag = (g: G, a: Pt, b: Pt, seed: number, w: number, c: number, al: number): void => {
  let p = a; g.lineStyle(w, c, al);
  for (let i = 1; i <= 7; i++) { const u = i / 7, k = i < 7 ? 1 : 0, q = { x: a.x + (b.x - a.x) * u + Math.sin(seed * 12.9 + i * 78.2) * 10 * k, y: a.y + (b.y - a.y) * u + Math.sin(seed * 39.3 + i * 11.1) * 7 * k }; g.lineBetween(p.x, p.y, q.x, q.y); p = q; }
};

/** The water hums, and lets go into a rod; the copper carries it round and the jar takes it. */
export function animatePoolside(g: G, t: number, view: Rect): void {
  if (POOL.x - 200 > view.x + view.w || POOL.x + POOL.w + 200 < view.x || POOL.y - 200 > view.y + view.h || POOL.y + POOL.h + 120 < view.y) return;
  RODS.forEach((r, i) => {
    const q = ((t + i * BEAT / 2) % BEAT) / BEAT, top = { x: r.x, y: r.y - 104 };
    glow(g, top.x, top.y, 10 + q * 12, PLASMA, 0.06 + q * 0.06, 2);
    if (q > 0.86) { const seed = Math.floor(t * 18) + i * 7, hit = { x: POOL.x + 130 + i * 130, y: POOL.y + 90 }; jag(g, top, hit, seed, 6, PLASMA, 0.3); jag(g, top, hit, seed, 2, PLASMA_CORE, 0.95); g.lineStyle(2, PLASMA_LIT, 0.8); g.strokeEllipse(hit.x, hit.y, 30 + (q - 0.86) * 500, 10 + (q - 0.86) * 170); }
    if (q < 0.16) { const u = q / 0.16, x = r.x + (JAR.x - 14 - r.x) * u; g.fillStyle(PLASMA_LIT, 0.9); g.fillCircle(x, POOL.y - 17, 4); g.fillStyle(PLASMA, 0.35); g.fillCircle(x, POOL.y - 17, 10); }
  });
  const fill = 0.35 + 0.3 * ((t % BEAT) / BEAT); g.fillStyle(PLASMA, 0.5); g.fillRoundedRect(JAR.x - 13, JAR.y - 11 - 38 * fill, 26, 38 * fill, 5);
  const seed = Math.floor(t * 9); jag(g, { x: JAR.x, y: JAR.y - 48 }, { x: JAR.x + Math.sin(seed) * 9, y: JAR.y - 14 }, seed, 1.6, lit(PLASMA_LIT, 0.4), 0.9);
}
