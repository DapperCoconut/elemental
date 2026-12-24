import Phaser from 'phaser';
import { seededRng } from '../data/MutationTree';
import { darken, lighten, mix } from '../ui/Theme';
import type { NodeKind } from './LegendsTypes';

type G = Phaser.GameObjects.Graphics;
const TAU = Math.PI * 2;

export interface MapTheme { name: string; blurb: string; sky: [number, number]; ink: number; accent: number; plate: number }
const THEMES: MapTheme[] = [
  { name: 'The Foothills', blurb: 'Every legend starts at the bottom of something.', sky: [0x35245a, 0x12281c], ink: 0xffd9a0, accent: 0xffa24d, plate: 0x1a2418 },
  { name: 'The Broken Stair', blurb: 'Someone built this. Nobody knows how far it goes.', sky: [0x0c1838, 0x6d86a8], ink: 0xe8f4ff, accent: 0x7fd0ff, plate: 0x16243a },
  { name: 'The Open Sky', blurb: 'There is no more mountain. Keep climbing.', sky: [0x05061a, 0x2b1d5c], ink: 0xf2f0ff, accent: 0xffd970, plate: 0x12123a },
  { name: 'Past the Last Star', blurb: 'Nobody has written about this part.', sky: [0x12030f, 0x54143f], ink: 0xffe2f0, accent: 0xff6fae, plate: 0x2a0c22 },
];
export const themeOf = (map: number): MapTheme => THEMES[Math.min(map, 3)];

/** A four-pointed star with a soft bloom: the one star this mode draws, from the map to the boss's body. */
export function star(g: G, x: number, y: number, r: number, color: number, a = 1): void {
  if (r <= 0.2 || a <= 0) return;
  g.fillStyle(color, 0.16 * a); g.fillCircle(x, y, r * 1.7);
  g.fillStyle(color, a);
  const w = r * 0.3;
  g.fillTriangle(x - w, y, x + w, y, x, y - r * 1.35); g.fillTriangle(x - w, y, x + w, y, x, y + r * 1.35);
  g.fillTriangle(x, y - w, x, y + w, x - r * 1.35, y); g.fillTriangle(x, y - w, x, y + w, x + r * 1.35, y);
  g.fillStyle(0xffffff, a); g.fillCircle(x, y, r * 0.36);
}

function gradient(g: G, x: number, y: number, w: number, h: number, a: number, b: number, bands = 40): void {
  for (let i = 0; i < bands; i++) { g.fillStyle(mix(a, b, i / (bands - 1)), 1); g.fillRect(x, y + (h * i) / bands, w, h / bands + 1); }
}

/** Open night: a gradient, a river of milk across it, and stars. */
export function paintSky(g: G, W: number, H: number, seed: number, density: number, top = 0x04051a, bottom = 0x1c1650): void {
  const r = seededRng(`sky${seed}`);
  gradient(g, 0, 0, W, H, top, bottom);
  for (let i = 0; i < 46; i++) {
    const k = i / 45, x = W * k, y = H * (0.78 - 0.55 * k) + Math.sin(k * 7) * 26;
    g.fillStyle([0x6a4fd0, 0x3f6fe0, 0xb060d0][i % 3], 0.035); g.fillEllipse(x, y, 190 + r() * 120, 70 + r() * 60);
  }
  for (let i = 0; i < 170 * density * (W * H) / 614400; i++) {
    const x = r() * W, y = r() * H, big = r();
    if (big > 0.96) star(g, x, y, 4 + r() * 3, [0xffe9b8, 0xbcd4ff, 0xffc8dc][Math.floor(r() * 3)], 0.8);
    else { g.fillStyle(0xffffff, 0.25 + r() * 0.6); g.fillCircle(x, y, 0.6 + big * 1.1); }
  }
}

function pine(g: G, x: number, y: number, s: number, c: number): void {
  g.fillStyle(darken(c, 0.5), 1); g.fillRect(x - s * 0.06, y - s * 0.1, s * 0.12, s * 0.22);
  for (let i = 0; i < 3; i++) {
    const w = s * (0.36 - i * 0.08), top = y - s * (0.55 + i * 0.24), bot = y - s * (0.06 + i * 0.24);
    g.fillStyle(darken(c, 0.35), 1); g.fillTriangle(x - w, bot, x + w, bot, x, top);
    g.fillStyle(lighten(c, i * 0.05), 1); g.fillTriangle(x - w, bot, x + w * 0.15, bot, x, top);
  }
}
function crag(g: G, x: number, y: number, s: number, c: number, snow: boolean): void {
  g.fillStyle(darken(c, 0.35), 1); g.fillPoints([[-1, 0], [-0.62, -0.7], [-0.2, -1.15], [0.35, -0.8], [0.8, -0.35], [1, 0]].map(([a, b]) => new Phaser.Math.Vector2(x + a * s, y + b * s)), true);
  g.fillStyle(c, 1); g.fillPoints([[-1, 0], [-0.62, -0.7], [-0.2, -1.15], [-0.05, -0.5], [-0.3, 0]].map(([a, b]) => new Phaser.Math.Vector2(x + a * s, y + b * s)), true);
  if (snow) { g.fillStyle(0xf4faff, 0.95); g.fillPoints([[-0.5, -0.83], [-0.2, -1.15], [0.2, -0.91], [0.05, -0.78], [-0.1, -0.9], [-0.28, -0.7]].map(([a, b]) => new Phaser.Math.Vector2(x + a * s, y + b * s)), true); }
}

/** The ground a map is walked over. `busy` says whether a square or path is near a point, so scenery keeps off them. */
export function paintMap(g: G, index: number, W: number, H: number, seed: string, busy: (x: number, y: number) => boolean): void {
  const t = themeOf(index), r = seededRng(`${seed}:scenery:${index}`);
  if (index >= 2) {
    paintSky(g, W, H, index * 31 + 5, 1.1, t.sky[0], t.sky[1]);
    // The last of the clouds, at the foot of the map.
    for (let i = 0; i < 26; i++) { const x = r() * W, y = H - 6 - r() * 60; g.fillStyle(mix(t.sky[1], 0xffffff, 0.2 + r() * 0.25), 0.55); g.fillEllipse(x, y, 130 + r() * 110, 34 + r() * 26); }
    return;
  }
  gradient(g, 0, 0, W, H, t.sky[0], t.sky[1], 60);
  if (index === 0) {
    // Rolling ground, each fold a little lighter than the one behind it.
    for (let i = 0; i < 15; i++) {
      const y = 40 + i * (H / 14), c = mix(0x2c2350, 0x24492c, Math.min(1, i / 11)), p = r() * 9;
      g.fillStyle(c, 1);
      g.fillPoints([new Phaser.Math.Vector2(0, H), ...Array.from({ length: 25 }, (_, k) => new Phaser.Math.Vector2(k * W / 24, y + Math.sin(k * 0.55 + p) * 17 + Math.sin(k * 0.21 + p * 2) * 20)), new Phaser.Math.Vector2(W, H)], true);
      for (let k = 0; k < 16; k++) {
        const x = r() * W, yy = y + 20 + r() * 50;
        if (busy(x, yy - 14)) continue;
        if (r() < 0.68) pine(g, x, yy, 34 + r() * 24, mix(c, 0x3f8f55, 0.4));
        else { g.fillStyle(lighten(c, 0.16), 1); for (let q = 0; q < 3; q++) g.fillTriangle(x + q * 5 - 2, yy, x + q * 5 + 2, yy, x + q * 5 + (q - 1) * 3, yy - 10); }
      }
    }
    for (let i = 0; i < 40; i++) { const x = r() * W, y = r() * H; g.fillStyle(0xffe08a, 0.16); g.fillCircle(x, y, 5); g.fillStyle(0xfff2b8, 0.85); g.fillCircle(x, y, 1.5); }
    return;
  }
  for (let i = 0; i < 13; i++) {
    const y = 90 + i * (H / 12), c = mix(0x2a3c66, 0x7f97b8, i / 12);
    for (let k = 0; k < 9; k++) { const x = r() * W; if (!busy(x, y - 24)) crag(g, x, y + r() * 40, 34 + r() * 44, c, true); }
    g.fillStyle(mix(c, 0xf0f8ff, 0.55), 0.5); g.fillEllipse(r() * W, y + 44, 360 + r() * 240, 26);
  }
  // What is left of the stair itself, broken off in places.
  for (let i = 0; i < 46; i++) {
    const y = H - 30 - i * (H / 46), x = W * 0.36 + Math.sin(i * 0.23) * 210;
    if (r() < 0.36) continue;
    g.fillStyle(0x2a3650, 0.75); g.fillRect(x - 44, y + 5, 88, 10);
    g.fillStyle(0xa9bcd6, 0.8); g.fillRect(x - 44, y, 88 - r() * 30, 7);
  }
  for (let i = 0; i < 150; i++) { g.fillStyle(0xffffff, 0.35 + r() * 0.5); g.fillCircle(r() * W, r() * H, 0.8 + r() * 1.3); }
}

/** The floor of a fight, in keeping with the map above it. */
export function paintLegendsFloor(scene: Phaser.Scene, index: number, W: number, H: number): void {
  const g = scene.add.graphics().setDepth(-100), r = seededRng(`floor${index}`), t = themeOf(index);
  if (index >= 2) {
    paintSky(g, W, H, index * 17 + 3, 0.8, darken(t.sky[0], 0.1), darken(t.sky[1], 0.25));
    g.lineStyle(1.5, t.accent, 0.2); for (const q of [90, 170, 250]) g.strokeCircle(W / 2, H / 2 + 30, q);
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; star(g, W / 2 + Math.cos(a) * 250, H / 2 + 30 + Math.sin(a) * 250, 5, t.accent, 0.45); }
    return;
  }
  const base = index === 0 ? 0x1c3322 : 0x3b4c68;
  g.fillStyle(base, 1); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) { g.fillStyle(r() < 0.5 ? lighten(base, 0.05) : darken(base, 0.14), 0.6); g.fillEllipse(r() * W, r() * H, 60 + r() * 140, 24 + r() * 50); }
  if (index === 0) {
    for (let i = 0; i < 130; i++) { const x = r() * W, y = r() * H; g.fillStyle(lighten(base, 0.12 + r() * 0.08), 0.8); for (let q = -1; q <= 1; q++) g.fillTriangle(x + q * 4 - 1.5, y, x + q * 4 + 1.5, y, x + q * 6, y - 8); }
    for (let i = 0; i < 30; i++) { const x = r() * W, edge = r() < 0.5; pine(g, x, edge ? 78 + r() * 14 : H + 14 + r() * 12, 60 + r() * 30, 0x2b5c3a); }
    return;
  }
  for (let y = 90; y < H; y += 62) for (let x = ((y / 62) | 0) % 2 ? -50 : 0; x < W; x += 104) {
    if (r() < 0.2) continue;
    g.fillStyle(mix(base, 0x8fa4c4, 0.25 + r() * 0.15), 0.8); g.fillRoundedRect(x + 3, y + 3, 98, 56, 6);
    g.lineStyle(1.5, 0xdfeaf8, 0.18); g.lineBetween(x + 8, y + 6, x + 94, y + 6);
  }
  for (let i = 0; i < 16; i++) { g.fillStyle(0xf0f8ff, 0.35); g.fillEllipse(r() * W, r() < 0.5 ? 96 : H - 6, 170 + r() * 140, 34); }
}

export const KIND_INFO: Record<NodeKind, { name: string; blurb: string; color: number }> = {
  start: { name: 'Trailhead', blurb: 'Where this stretch begins.', color: 0x9aa4b8 },
  fight: { name: 'Fight', blurb: 'Win for stardust and a pick of three cards.', color: 0xff8a5c },
  elite: { name: 'Elite', blurb: 'A stronger foe carrying more. Its cards are rare or better, with a potion among them.', color: 0xff4d6d },
  trial: { name: 'Mastery Trial', blurb: 'Your own element, mastered. Beat it and the mastery is yours.', color: 0xffd23f },
  boss: { name: 'Champion', blurb: 'A giant with a full build and a second wind. Pays a life, a socket and epic cards.', color: 0xff3b3b },
  final: { name: 'The Zodiac', blurb: 'The sky itself.', color: 0xffe9a0 },
  shop: { name: 'Shop', blurb: 'Spend stardust.', color: 0x5fd08a },
  forge: { name: 'Forge', blurb: 'An upgrade you lack, a greater charm, or a second copy of a boon.', color: 0xffa24d },
  focus: { name: 'Focus Shrine', blurb: 'Take a focus, or trade the one you have.', color: 0xb07bff },
  altar: { name: 'Charm Altar', blurb: 'Opens a crest socket and gives one of three charms.', color: 0x5cc8ff },
  treasure: { name: 'Treasure', blurb: 'One of three potions.', color: 0xffcf4a },
  mutagen: { name: 'Mutagen Pool', blurb: 'Grow a mutation. Drink deeper for two, and what you meet next grows too.', color: 0x8fe04a },
  campfire: { name: 'Campfire', blurb: 'Feed a boon to the fire and it comes back doubled. Stop before it burns.', color: 0xff7a2f },
  event: { name: 'Stranger', blurb: 'Someone is on the path.', color: 0xc9b8ff },
};

/** The sign on a quiet square, drawn inside a circle of radius ~20. */
export function drawGlyph(g: G, kind: NodeKind, x: number, y: number, s = 1): void {
  const c = KIND_INFO[kind].color, D = darken(c, 0.55), L = lighten(c, 0.5);
  const tri = (a: number[], col: number, al = 1): void => { g.fillStyle(col, al); g.fillTriangle(x + a[0] * s, y + a[1] * s, x + a[2] * s, y + a[3] * s, x + a[4] * s, y + a[5] * s); };
  const box = (a: number, b: number, w: number, h: number, col: number, rad = 0): void => { g.fillStyle(col, 1); if (rad) g.fillRoundedRect(x + a * s, y + b * s, w * s, h * s, rad * s); else g.fillRect(x + a * s, y + b * s, w * s, h * s); };
  const dot = (a: number, b: number, r: number, col: number, al = 1): void => { g.fillStyle(col, al); g.fillCircle(x + a * s, y + b * s, r * s); };
  const line = (w: number, col: number, p: number[]): void => { g.lineStyle(w * s, col, 1); g.beginPath(); g.moveTo(x + p[0] * s, y + p[1] * s); for (let i = 2; i < p.length; i += 2) g.lineTo(x + p[i] * s, y + p[i + 1] * s); g.strokePath(); };
  switch (kind) {
    case 'shop':
      box(-12, -1, 24, 13, D); box(-10, 1, 20, 11, 0x3a2716); box(-3, 4, 6, 8, L);
      for (let i = 0; i < 4; i++) { box(-14 + i * 7, -11, 7, 8, i % 2 ? 0xfff4e0 : c); dot(-10.5 + i * 7, -3, 3.5, i % 2 ? 0xfff4e0 : c); }
      break;
    case 'forge':
      box(-6, 3, 12, 5, D); box(-10, 8, 20, 4, D); box(-13, -5, 24, 8, 0x8a93a6, 2); tri([11, -5, 11, 2, 18, -4], 0x8a93a6); box(-13, -5, 24, 2.5, 0xe2e8f4);
      dot(-3, -10, 2, L); dot(4, -13, 1.6, c); dot(8, -9, 1.3, L);
      break;
    case 'focus':
      g.fillStyle(D, 1); g.fillEllipse(x, y, 34 * s, 21 * s); g.fillStyle(0xf6f0ff, 1); g.fillEllipse(x, y, 29 * s, 16 * s); dot(0, 0, 7, c); dot(0, 0, 3.4, 0x1a0c30); dot(-2.4, -2.6, 1.8, 0xffffff);
      break;
    case 'altar':
      box(-12, 7, 24, 5, D); box(-8, 2, 16, 6, 0x6f7c92); tri([0, -15, -8, -5, 8, -5], L); tri([-8, -5, 8, -5, 0, 3], c); tri([0, -15, -8, -5, 0, -5], 0xffffff, 0.45);
      break;
    case 'treasure':
      box(-13, -2, 26, 13, 0x7a4a22, 2); g.fillStyle(0x9a6230, 1); g.fillRoundedRect(x - 13 * s, y - 11 * s, 26 * s, 11 * s, { tl: 8 * s, tr: 8 * s, bl: 0, br: 0 }); box(-13, -2, 26, 2.6, c); box(-9, -11, 3, 22, c); box(6, -11, 3, 22, c); box(-3, -4, 6, 7, L, 1.5);
      break;
    case 'mutagen':
      box(-3.5, -14, 7, 10, 0xdff5e4); box(-5.5, -15, 11, 3, 0x9a7a4a); dot(0, 3, 10.5, 0xdff5e4); dot(0, 3, 8.6, 0x20401c); g.fillStyle(c, 1); g.slice(x, y + 3 * s, 8.6 * s, 0, Math.PI, false); g.fillPath(); dot(-3, 1, 2, c); dot(3, -1, 1.4, L); dot(-4.5, -1.5, 1.8, 0xffffff, 0.8);
      break;
    case 'campfire':
      line(4.5, 0x6a4020, [-12, 12, 12, 6]); line(4.5, 0x8a5830, [12, 12, -12, 6]); tri([-9, 6, 9, 6, 0, -15], c); tri([-9, 6, -2, 6, -8, -7], c); tri([9, 6, 2, 6, 8, -5], c); tri([-5, 6, 5, 6, 0, -7], 0xffd23f); tri([-2.5, 6, 2.5, 6, 0, -1], 0xfff6d0);
      break;
    case 'event':
      dot(0, -7, 6.5, D); g.fillStyle(D, 1); g.fillPoints([[-11, 13], [-7, -3], [7, -3], [11, 13]].map(([a, b]) => new Phaser.Math.Vector2(x + a * s, y + b * s)), true); tri([-8, -5, 8, -5, 0, -18], c); tri([-10, 12, 10, 12, 0, -4], c); dot(-2.6, -6, 1.5, 0xffffff); dot(2.6, -6, 1.5, 0xffffff);
      break;
    case 'start': tri([-3, -14, -3, -2, 12, -8], 0xff6a4d); line(3, 0xe8dcc0, [-4, -15, -4, 13]); break;
    case 'final': star(g, x, y, 15 * s, c, 1); break;
    default: line(4, L, [-9, -10, 9, 10]); line(4, L, [9, -10, -9, 10]); line(3, D, [-11, 4, -4, 11]); line(3, D, [11, 4, 4, 11]);
  }
}
