import Phaser from 'phaser';
import type { CharmCategory, CharmDef } from '../../data/charms/CharmTypes';
import { parseStrokes } from '../../data/charms/Crests';
import { CATEGORY_COLOR, glowing, Line, mix, strokeLine, strokeWide, toLines } from './Strokes';

/**
 * Charms as they look: a chipped stone tablet with a carved, glowing sign. The tablet's cut says what kind of
 * socket it fits (offense a spearhead, defense a shield, support a round), the sign is one of 46 designs plus a
 * private one for each star, and the glow is the colour of the element whose court cut it.
 */

/** Signs, in a ±17 box. Same writing as the crests: the right half, mirrored, unless a stroke starts with `!`. */
const GLYPHS: Record<string, string> = {
  blade: '-0,-17 4,-11 4,5 0,9;-4,5 10,5;-0,9 0,16;.-0,-11 0,2',
  burst: '=0,-16 3,-6 12,-12 6,-3 16,0 6,3 12,12 3,6 0,16;.@0,0,3',
  arrow: '-0,-17 9,-6;-0,-17 0,13;-0,8 6,14;-0,3 6,9;.-9,-6 4,-6',
  gear: '=0,-16 4,-16 4,-11 8,-9 12,-12 15,-8 11,-4 11,4 15,8 12,12 8,9 4,11 4,16 0,16;@0,0,4',
  spiral: '!~0,0 4,-3 5,3 -2,7 -9,2 -7,-8 3,-12 13,-5 13,7 4,15 -8,14',
  wing: '~0,12 5,-2 16,-13;~16,-13 15,-3 9,2;~14,-1 12,6 6,8;.~11,5 8,12 2,13',
  drop: '~0,-17 5,-7 11,3 7,13 0,15;.!~-5,5 -4,10 0,11',
  bolt: '!=3,-17 -9,2 -1,2 -4,17 10,-4 2,-4',
  ring: '@0,0,13;.@0,0,8;@0,-13,3;.-0,8 0,13',
  flame: '~0,-17 3,-9 11,-1 10,10 0,16;.~0,-3 4,4 3,10 0,12',
  mountain: '-0,-14 6,-3 9,-7 17,12;-0,12 17,12;.-0,-14 0,-5;.-6,-3 2,1',
  wave: '!~-17,-4 -10,-12 -3,-6 3,-2 10,-8 17,-4;!~-17,6 -10,-2 -3,4 3,8 10,2 17,6;.!~-10,14 -3,11 3,15 10,12',
  knot: '~0,-14 10,-10 6,0 -6,8 0,14;@0,0,14',
  hand: '-0,-16 0,0;-5,-13 5,1;-10,-7 9,4;~9,4 8,13 0,16;.~0,6 3,6 4,10',
  gem: '=0,-15 9,-13 16,-4 0,16;-0,-4 16,-4;.-9,-13 6,-4 0,16',
  eye: 'c0,-10 10,-6 17,0 10,6 0,10;@0,0,5;.-0,-15 0,-12;.-8,-13 7,-10',
  mask: '~0,-11 9,-13 15,-6 11,7 0,15;=4,-4 11,-5 8,0;.-0,2 0,7;.-0,11 3,10',
  anchor: '@0,-13,3;-0,-10 0,14;-0,-5 7,-5;~0,14 10,11 14,2;-14,2 9,4',
  heart: '~0,-6 5,-14 14,-11 13,0 0,15;.~4,-8 9,-8 9,-3',
  leaf: '~0,-17 10,-6 9,6 0,12;-0,-11 0,17;.-0,-3 6,-7;.-0,4 6,0',
  claw: '!~-12,-14 -10,2 -4,14;!~-3,-16 0,1 5,15;!~7,-14 9,0 13,11;.!-9,-6 -5,-7;.!-1,-7 4,-8',
  fang: '-0,-10 14,-10;~14,-10 12,4 7,15;~7,15 5,4 3,-10;.-12,-14 0,-14',
  root: '-0,-17 0,3;~0,-6 8,-8 11,-15;~0,3 8,7 14,16;-0,3 0,16;.~0,7 4,11 6,17;.~5,-7 9,-3 14,-4',
  bone: '!--7,7 7,-7;!~-7,7 -13,4 -15,9 -11,11 -9,15 -4,13 -7,7;!~7,-7 13,-4 15,-9 11,-11 9,-15 4,-13 7,-7;.!--4,8 8,-4',
  shield: '=0,-15 13,-11 11,5 0,16;.-0,-9 0,10;.-0,-3 8,-5',
  feather: '!~13,-16 -4,-8 -9,7;!~13,-16 11,0 -4,8 -9,7;!-13,-16 -14,16;.!-2,-4 6,-3;.!-3,3 3,4',
  crown: '-0,-13 6,-1 14,-10 12,9 0,9;-12,14 0,14;.@0,3,2;.@14,-13,2',
  star: '=0,-17 4,-5 16,-5 7,3 11,15 0,8;.@0,0,2',
  moon: '!~6,-15 -8,-12 -13,1 -5,13 8,14;!~6,-15 -2,-4 0,7 8,14;.!@9,-3,2',
  comet: '!@6,6,7;.!@6,6,3;!-0,0 -15,-15;!-3,-2 -5,-15;!--2,3 -15,-5',
  sun: '@0,0,7;-0,-11 0,-17;-8,-8 12,-12;-11,0 17,0;-8,8 12,12;-0,11 0,17;.@0,0,3',
  tower: '=0,-8 3,-8 3,-14 9,-14 9,-3 7,-1 10,15 0,15;.-0,3 3,5 3,15;.-0,-3 7,-3',
  hourglass: '-0,-15 11,-15;-0,15 11,15;-10,-15 0,0;-0,0 10,15;.-0,9 5,12;.-0,-7 4,-9',
  hammer: '=0,-15 13,-15 13,-4 0,-4;-3,-4 3,16;-3,16 0,16;.-8,-15 8,-4',
  coil: '-0,-17 0,-13;c0,-13 12,-11 12,-7 0,-5;c0,-4 12,-2 12,2 0,4;c0,5 12,7 12,11 0,13;-0,13 0,17',
  web: '-0,-17 0,17;-14,-9 -14,9;=0,-12 10,-6 10,6 0,12;.=0,-6 5,-3 5,3 0,6;-14,9 -14,-9',
  shell: '~0,-15 13,-9 15,3 6,12;-6,12 5,16 0,16;-0,12 0,-10;.-3,12 8,-8;.-6,12 13,0',
  skull: '~0,-16 12,-12 13,0 8,6;-8,6 7,14 0,14;@5,-2,3;.-0,4 0,7;.-3,10 3,14',
  serpent: '!~9,-13 1,-16 -7,-11 -4,-4 5,0 9,7 2,14 -8,13 -13,7;!-9,-13 14,-9;!@3,-13,1;.!-14,-9 16,-11',
  chain: 'c0,-17 6,-14 6,-5 0,-2;c0,2 6,5 6,14 0,17;-0,-7 0,7;.@10,0,3',
  key: '@0,-9,7;.@0,-9,3;-0,-2 0,16;!-0,16 7,16;!-0,10 6,10',
  cross: '=0,-17 4,-17 4,-8 12,-8 12,-1 4,-1 4,16 0,16;.-0,-12 0,11',
  scale: '-0,-15 0,14;-0,-11 14,-9;-14,-9 9,3 17,3 14,-9;.~9,3 13,8 17,3;-0,14 7,14',
  horn: '!~-15,4 -6,8 3,4 8,-4 12,-15;!~-13,11 -3,15 8,11 14,2 17,-11;!-15,4 -13,11;!-12,-15 17,-11;.!-5,8 -3,14;.!-7,-2 13,4',
  lantern: '=0,-8 8,-8 10,10 0,10;~0,-16 6,-14 6,-8;-0,14 7,14;~0,-3 4,2 0,7;.-0,-16 0,-13',
  bell: '~0,-14 8,-10 8,2 14,9;-14,9 0,9;@0,13,2.5;-0,-14 0,-17;.-0,4 9,4',
  // ── The twelve signs
  aries: '~0,14 0,-4 5,-14 13,-13 14,-5 9,-2;.@0,16,1',
  taurus: '@0,6,9;~0,-3 9,-7 13,-16;.@0,6,4',
  gemini: '~0,-11 8,-12 14,-16;~0,11 8,12 14,16;-6,-12 6,12;.-0,-4 0,4',
  cancer: '!@-8,-4,5;!@8,4,5;!~-13,-6 -5,-14 7,-14 15,-9;!~13,6 5,14 -7,14 -15,9',
  leo: '!@-7,3,5;!~-4,-1 -9,-10 0,-16 9,-10 5,2 4,12 9,16 14,12',
  virgo: '!--14,-11 -11,-8 -11,11;!~-11,-7 -7,-13 -3,-8;!--3,-8 -3,11;!~-3,-7 1,-13 5,-8;!~5,-8 5,7 9,15 15,16;!~5,-2 11,-8 14,-1 3,14',
  libra: '-0,13 15,13;-15,6 5,6;~5,6 9,-2 8,-10 0,-14;.-0,-7 0,2',
  scorpio: '!--15,-11 -12,-8 -12,10;!~-12,-7 -8,-13 -4,-8;!--4,-8 -4,10;!~-4,-7 0,-13 4,-8;!~4,-8 4,8 8,13 15,9;!-15,9 11,6;!-15,9 14,14',
  sagittarius: '!--13,14 14,-14;!-3,-14 14,-14 14,-3;!--10,-1 2,10;.!-8,-8 14,-8;.!-8,-8 8,-14',
  capricorn: '!--14,-12 -9,-8 -8,8;!~-8,-4 -3,-14 3,-8 3,6 -2,16;!~3,6 6,-1 13,1 12,9 3,8',
  aquarius: '!--16,-3 -9,-10 -4,-3 3,-10 8,-3 16,-10;!--16,9 -9,2 -4,9 3,2 8,9 16,2',
  pisces: '~13,-15 5,-6 5,6 13,15;-0,0 11,0;.@0,0,2',
};

const HUES: Record<string, number> = {
  // courts, by their element
  hearth: 0xff5a1e, powder: 0xa05aff, boilerworks: 0xe0705a, candlewick: 0xf2c85b, corona: 0xc84aff, caldera: 0xff7a1e,
  tidewater: 0x2a9dff, slickharbor: 0xd0963a, sailmaker: 0xe8607a, rimefast: 0x9adcff, inkwell: 0xb4b8c8, abyssal: 0x18b8b8,
  bloom: 0x5ae05a, confection: 0xffa0cc, wildhunt: 0xff6a28, spore: 0xa8d832, ossuary: 0xe84a58, heartwood: 0xc89058,
  galeward: 0xc0e8ff, fable: 0x8a6cff, slumber: 0x9fb8ff, stormeye: 0x5a9cff, orbit: 0xa05ae8, starfall: 0x7a5aff,
  stonehold: 0xb09a78, potter: 0xd88050, dunesea: 0xe8c87a, forge: 0xa8b8c8, geode: 0x7ae0ff, rubble: 0xe85a48,
  dynamo: 0xffee3a, circuit: 0x44e0b8, bounce: 0xff5a80, lodestar: 0xe8405a, halflife: 0x8aff48, superposition: 0x5dff8a,
  fang: 0x78e048, shackle: 0xe0b743, web: 0xe8dcc0, cloak: 0xe84848, umbral: 0xa868d8, grave: 0x9088c8,
  card: 0x88eecc, clockwork: 0xffd844, treasury: 0xf0b838, remembrance: 0xa898c0, mind: 0xf0e0f8, war: 0xe85040,
  brass: 0xff78d0, cavern: 0xc8c8ff, libretto: 0xf2ead6, masque: 0xc060ff, hush: 0xb0a8c0, cathedral: 0xf5e08a,
  noon: 0xfff080, lantern: 0xccaaff, mural: 0xf0508c, workshop: 0xe88038, arcane: 0x48d8b8, tribunal: 0xf8dc88,
  // waters, by isle
  fire: 0xff8a3a, water: 0x3ab8ff, life: 0x70e870, air: 0xb8e4ff, earth: 0xc8a878, electricity: 0xfff050, slime: 0x90e040,
  fate: 0x90f0d8, sound: 0xff90d8, light: 0xfff4b0,
  // stars
  aries: 0xff6a4a, taurus: 0x8ad06a, gemini: 0xffe066, cancer: 0x8ad8ff, leo: 0xffb030, virgo: 0xb8f0a0, libra: 0xff9ad0,
  scorpio: 0xd0406a, sagittarius: 0xa880ff, capricorn: 0xb8a088, aquarius: 0x58c8ff, pisces: 0x88f0e0,
};

/** Charms that would otherwise share both a sign and a colour with another. */
const OWN: Record<string, number> = {
  Static: 0xff9a3a, Dusk: 0xff6ab0, Cocoon: 0xa8f0d0, Wisp: 0x7affd8, Penance: 0xff6a4a, Prism: 0xff8af0, Faceted: 0xb89aff, Rallying: 0xffb040,
  Noonday: 0xffa040, Verdict: 0xff9a5a, Cavefish: 0x80d8a0, Hydra: 0x58d8c0, Lamprey: 0xe06a90, Meteoric: 0xffb060, Salamander: 0x68c8ff,
  Bramble: 0xe888a8, Orbiting: 0x58b0ff, Hushed: 0x8a9ae0, Rewind: 0x6ae8e0, Woven: 0xffb870, Eel: 0x60c8ff, Memory: 0xf0b060,
};

export function runeColor(c: CharmDef): number {
  const own = OWN[c.name.replace(' Charm', '')];
  if (own) return own;
  const s = c.source;
  return HUES[s.kind === 'court' ? s.court : s.kind === 'fish' ? s.isle : s.sign] ?? CATEGORY_COLOR[c.category];
}

export const hasGlyph = (id: string): boolean => id in GLYPHS;
export const glyphIds = (): string[] => Object.keys(GLYPHS);

const cache = new Map<string, Line[]>();
function glyph(id: string): Line[] {
  let l = cache.get(id);
  if (!l) cache.set(id, (l = toLines(parseStrokes(GLYPHS[id] ?? GLYPHS.star, false))));
  return l;
}

function rng(seed: string): () => number {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822519) ^ Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}

/** The cut of a tablet (unit size). Sockets are cut to match. */
export function tabletShape(cat: CharmCategory): [number, number][] {
  if (cat === 'offense') return [[0, -1.12], [0.5, -0.72], [0.86, -0.1], [0.7, 0.52], [0, 1.1], [-0.7, 0.52], [-0.86, -0.1], [-0.5, -0.72]];
  if (cat === 'defense') return [[-0.5, -0.94], [0.5, -0.94], [0.9, -0.6], [0.88, 0.24], [0.46, 0.8], [0, 1.02], [-0.46, 0.8], [-0.88, 0.24], [-0.9, -0.6]];
  return Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2 + 0.26; return [Math.cos(a) * 0.97, Math.sin(a) * 0.97]; });
}

export interface RuneLook { greater?: boolean; /** Not owned: bare stone, sign barely cut. */ locked?: boolean; /** Extra light, 0–1. */ heat?: number; shadow?: boolean }

/** Draw one charm centred on (x, y); `r` is the tablet's half height. */
export function drawRune(g: Phaser.GameObjects.Graphics, c: CharmDef, x: number, y: number, r: number, o: RuneLook = {}): void {
  const col = glowing(runeColor(c));
  const heat = o.heat ?? 0;
  const roll = rng(c.id);
  const pts = tabletShape(c.category).map(([px, py]) => {
    const k = 0.95 + roll() * 0.09;
    return new Phaser.Math.Vector2(x + px * r * k, y + py * r * k);
  });
  const star = c.source.kind === 'star';
  const base = o.locked ? 0x24222a : mix(star ? 0x23244a : 0x3a3640, col, star ? 0.1 : 0.13);
  if (!o.locked && (o.greater || heat > 0 || star)) {
    for (let i = 3; i > 0; i--) { g.fillStyle(col, (0.05 + heat * 0.12)); g.fillCircle(x, y, r * (1 + i * 0.16)); }
  }
  if (o.shadow !== false) { g.fillStyle(0x000000, 0.42); g.fillPoints(pts.map((p) => ({ x: p.x + r * 0.07, y: p.y + r * 0.13 })) as Phaser.Math.Vector2[], true); }
  g.fillStyle(base, 1); g.fillPoints(pts, true);
  // A worn face inside the cut edge, lit from the upper left.
  const inner = pts.map((p) => new Phaser.Math.Vector2(x + (p.x - x) * 0.82, y + (p.y - y) * 0.82));
  g.fillStyle(mix(base, 0x000000, 0.22), 1); g.fillPoints(inner, true);
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const lit = ((a.x + b.x) / 2 - x) * -0.6 + ((a.y + b.y) / 2 - y) * -0.8;
    g.lineStyle(Math.max(1, r * 0.06), lit > 0 ? mix(base, 0xffffff, 0.42) : mix(base, 0x000000, 0.55), lit > 0 ? 0.85 : 0.9);
    g.lineBetween(a.x, a.y, b.x, b.y);
  }
  // Chips out of the edge, pits and a crack: the same ones every time for the same charm.
  g.fillStyle(mix(base, 0x000000, 0.5), 1);
  for (let i = 0; i < 2; i++) {
    const p = pts[Math.floor(roll() * n)], q = pts[Math.floor(roll() * n)];
    const cx = p.x + (x - p.x) * 0.08, cy = p.y + (y - p.y) * 0.08;
    g.fillTriangle(cx, cy, cx + (q.x - cx) * 0.1, cy + (q.y - cy) * 0.1, cx + (x - cx) * 0.2, cy + (y - cy) * 0.16);
  }
  if (r > 14) {
    g.fillStyle(mix(base, 0xffffff, 0.2), 0.35);
    for (let i = 0; i < 7; i++) { const a = roll() * 6.28, d = roll() * 0.72; g.fillCircle(x + Math.cos(a) * r * d * 0.8, y + Math.sin(a) * r * d, r * 0.022); }
    const e = pts[Math.floor(roll() * n)];
    g.lineStyle(Math.max(0.8, r * 0.03), 0x000000, 0.45);
    g.beginPath(); g.moveTo(e.x, e.y);
    let px = e.x, py = e.y;
    for (let i = 0; i < 3; i++) { px += (x - px) * 0.22 + (roll() - 0.5) * r * 0.22; py += (y - py) * 0.22 + (roll() - 0.5) * r * 0.22; g.lineTo(px, py); }
    g.strokePath();
  }
  if (o.greater && !o.locked) {
    g.lineStyle(r * 0.13, 0x6a4410, 1); g.strokePoints(pts, true, true);
    g.lineStyle(r * 0.08, 0xf0bc48, 1); g.strokePoints(pts, true, true);
    g.lineStyle(Math.max(0.7, r * 0.025), 0xfff2c0, 0.9); g.strokePoints(pts.slice(-3).concat(pts.slice(0, 1)), false, false);
    for (let i = 0; i < n; i += Math.ceil(n / 4)) { g.fillStyle(0xfff0b8, 1); g.fillCircle(pts[i].x, pts[i].y, r * 0.075); }
  }
  // The carving: a dark groove with light lying in it.
  const k = (r / 17) * 0.56;
  const w = r * 0.095;
  const hot = Math.min(1, heat + (o.greater ? 0.25 : 0));
  if (o.locked) for (const l of glyph(c.glyph)) strokeWide(g, l, x, y + r * 0.03, k, w * (l.fine ? 1.7 : 2.3), mix(base, 0x000000, o.locked ? 0.4 : 0.7));
  if (o.locked) { for (const l of glyph(c.glyph)) strokeLine(g, l, x, y, k, w * 0.6, 0x55505e, 0.55); return; }
  for (const l of glyph(c.glyph)) strokeWide(g, l, x, y, k, w * 3.6, mix(mix(base, 0x000000, 0.3), col, 0.16 + hot * 0.22));
  for (const l of glyph(c.glyph)) strokeWide(g, l, x, y + r * 0.03, k, w * (l.fine ? 1.7 : 2.3), mix(base, 0x000000, o.locked ? 0.4 : 0.7));
  for (const l of glyph(c.glyph)) strokeLine(g, l, x, y, k, w * (l.fine ? 0.75 : 1.25), mix(col, 0xffffff, hot * 0.5), l.fine ? 0.75 : 1);
  for (const l of glyph(c.glyph)) if (!l.fine) strokeLine(g, l, x, y, k, w * 0.42, mix(col, 0xffffff, 0.7), 0.9);
}

/** An empty (or waiting) socket: the tablet's cut sunk into the crest. */
export function drawSocketHole(g: Phaser.GameObjects.Graphics, cat: CharmCategory, x: number, y: number, r: number, line: number, hot = 0): void {
  const pts = tabletShape(cat).map(([px, py]) => new Phaser.Math.Vector2(x + px * r, y + py * r));
  const c = CATEGORY_COLOR[cat];
  const big = pts.map((p) => new Phaser.Math.Vector2(x + (p.x - x) * 1.16, y + (p.y - y) * 1.16));
  g.fillStyle(0x0a080e, 1); g.fillPoints(big, true);
  g.lineStyle(r * 0.09, line, 1); g.strokePoints(big, true, true);
  g.fillStyle(mix(0x050408, c, 0.12 + hot * 0.3), 1); g.fillPoints(pts, true);
  g.lineStyle(r * 0.05, c, 0.55 + hot * 0.45); g.strokePoints(pts, true, true);
  // What it takes, cut small in the bottom: a point, a bar or a dot.
  g.fillStyle(c, 0.4 + hot * 0.5);
  if (cat === 'offense') g.fillTriangle(x, y - r * 0.3, x + r * 0.2, y + r * 0.2, x - r * 0.2, y + r * 0.2);
  else if (cat === 'defense') g.fillRect(x - r * 0.2, y - r * 0.2, r * 0.4, r * 0.4);
  else g.fillCircle(x, y, r * 0.2);
}
