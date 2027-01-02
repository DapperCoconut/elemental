import type Phaser from 'phaser';
import { hash } from '../boss/venom/VenomShapes';

/**
 * The still pictures: the plateaus fought on, the arena in the grove, cherry trees, skies. Each is painted once on an
 * ordinary canvas, which has the soft light and the thousands of petals that redrawing every frame could not afford.
 */
export type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const css = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
const mixc = (a: number, b: number, k: number): number => { const f = (s: number): number => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k); return (f(16) << 16) | (f(8) << 8) | f(0); };
export { css, mixc };

/** Paint `w`×`h` at `k` times its size, once, under `key`. Show it scaled by `1 / k`. */
export function still(scene: Phaser.Scene, key: string, w: number, h: number, k: number, paint: (c: Ctx) => void): string {
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, Math.ceil(w * k), Math.ceil(h * k))!, c = t.getContext(); c.save(); c.scale(k, k); paint(c); c.restore(); t.refresh(); return key;
}
export function show(scene: Phaser.Scene, key: string, x: number, y: number, k: number, depth: number): Phaser.GameObjects.Image { return scene.add.image(x, y, key).setOrigin(0).setScale(1 / k).setDepth(depth); }

export function sky(c: Ctx, w: number, h: number, stops: [number, number][]): void { const g = c.createLinearGradient(0, 0, 0, h); for (const [at, col] of stops) g.addColorStop(at, css(col)); c.fillStyle = g; c.fillRect(0, 0, w, h); }
export function light(c: Ctx, x: number, y: number, r: number, col: number, a: number): void { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, css(col, a)); g.addColorStop(1, css(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
export function cloud(c: Ctx, x: number, y: number, w: number, seed: number, col: number, shade: number, a = 1): void {
  c.globalAlpha = a; const n = 9;
  for (const [dy, cc] of [[w * 0.045, shade], [0, col]] as const) { c.fillStyle = css(cc); c.beginPath(); for (let i = 0; i < n; i++) { const u = i / (n - 1), r = w * (0.07 + 0.11 * Math.sin(u * Math.PI) * (0.7 + hash(seed + i) * 0.6)); c.moveTo(x + (u - 0.5) * w * 0.84 + r, y); c.arc(x + (u - 0.5) * w * 0.84, y - r * 0.35 + dy, r, 0, TAU); } c.fill(); }
  c.globalAlpha = 1;
}
export function petalMark(c: Ctx, x: number, y: number, r: number, a: number, col: string): void { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(-r * 0.1, -r * 0.95, r * 0.85, -r * 0.28); c.lineTo(r * 0.62, 0); c.lineTo(r * 0.85, r * 0.28); c.quadraticCurveTo(-r * 0.1, r * 0.95, -r, 0); c.fill(); c.restore(); }

const BLOSSOM = [0x8f2f62, 0xc2527f, 0xe27aa2, 0xf59fc0, 0xffc4da, 0xffe6ef];
/** A mass of blossom, built up dark to light with the light from the upper left. */
export function blossom(c: Ctx, x: number, y: number, rx: number, ry: number, seed: number, dense = 1, cols: readonly number[] = BLOSSOM): void {
  cols.forEach((col, i) => {
    const k = i / (cols.length - 1), n = Math.round((26 + rx * 0.5) * dense);
    c.fillStyle = css(col, 0.94);
    for (let j = 0; j < n; j++) { const s = seed + i * 77 + j * 3.7, a = hash(s) * TAU, d = Math.sqrt(hash(s + 1)) * (1 - k * 0.3), px = x - rx * 0.24 * k + Math.cos(a) * rx * d, py = y - ry * 0.34 * k + Math.sin(a) * ry * d, r = (rx * 0.18) * (1.15 - k * 0.85) * (0.6 + hash(s + 2) * 0.7) + 1.6; c.beginPath(); for (let q = 0; q < 5; q++) { const b = a + (q / 5) * TAU; c.moveTo(px + Math.cos(b) * r * 0.5 + r * 0.55, py + Math.sin(b) * r * 0.5); c.arc(px + Math.cos(b) * r * 0.5, py + Math.sin(b) * r * 0.5, r * 0.55, 0, TAU); } c.fill(); }
  });
}
function limb(c: Ctx, x: number, y: number, a: number, len: number, w: number, depth: number, seed: number, tips: [number, number, number][]): void {
  const bend = (hash(seed) - 0.5) * 0.7, x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len, mx = (x + x1) / 2 + Math.cos(a + Math.PI / 2) * len * bend * 0.35, my = (y + y1) / 2 + Math.sin(a + Math.PI / 2) * len * bend * 0.35;
  for (const [col, ww, o] of [[0x2a1622, w, 0], [0x55303f, w * 0.72, -w * 0.1], [0x8a5560, w * 0.24, -w * 0.28]] as const) { c.strokeStyle = css(col); c.lineWidth = ww; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + o, y); c.quadraticCurveTo(mx + o, my, x1 + o, y1); c.stroke(); }
  if (depth <= 0) { tips.push([x1, y1, len]); return; }
  const n = depth > 2 ? 3 : 2; for (let i = 0; i < n; i++) limb(c, x1, y1, a + (i - (n - 1) / 2) * (0.62 + hash(seed + i) * 0.3) + (hash(seed + i * 5) - 0.5) * 0.3, len * (0.66 + hash(seed + i * 9) * 0.16), w * 0.62, depth - 1, seed * 1.7 + i * 13.1, tips);
  if (depth < 3) tips.push([x1, y1, len * 0.8]);
}
/** A cherry tree standing at (x, y), about `s` tall. */
export function cherry(c: Ctx, x: number, y: number, s: number, seed: number): void {
  const tips: [number, number, number][] = [], lean = (hash(seed + 4) - 0.5) * 0.3; c.fillStyle = css(0x2a1622); c.beginPath(); c.moveTo(x - s * 0.1, y); c.quadraticCurveTo(x - s * 0.03, y - s * 0.05, x - s * 0.035, y - s * 0.16); c.lineTo(x + s * 0.035, y - s * 0.16); c.quadraticCurveTo(x + s * 0.03, y - s * 0.05, x + s * 0.12, y); c.fill();
  limb(c, x, y - s * 0.02, -Math.PI / 2 + lean, s * 0.3, s * 0.075, 3, seed, tips);
  tips.sort((a, b) => a[1] - b[1]).reverse().forEach(([tx, ty, l], i) => blossom(c, tx, ty - l * 0.1, s * 0.13 + l * 0.34, s * 0.09 + l * 0.24, seed + i * 31, 0.5));
}
/** A pine in tiers. */
export function pine(c: Ctx, x: number, y: number, s: number, seed: number, pinkish = 0): void {
  c.fillStyle = css(0x3a2618); c.fillRect(x - s * 0.04, y - s * 0.2, s * 0.08, s * 0.2);
  for (let i = 0; i < 4; i++) { const yy = y - s * (0.14 + i * 0.2), w = s * (0.34 - i * 0.07), h = s * 0.32; for (const [col, dx, k] of [[0x123a2a, 0, 1], [0x1f6a40, -w * 0.08, 0.84], [0x54a85a, -w * 0.2, 0.46]] as const) { c.fillStyle = css(mixc(col, 0xd06a90, pinkish)); c.beginPath(); c.moveTo(x + dx, yy - h); for (let j = 0; j <= 6; j++) { const u = j / 6, px = x + dx + (u * 2 - 1) * w * k; c.lineTo(px, yy - (j % 2 ? s * 0.045 : 0) + hash(seed + i * 7 + j) * s * 0.02); } c.fill(); } }
}
function boulder(c: Ctx, x: number, y: number, r: number, seed: number, moss: number): void {
  const pts = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU, k = 0.82 + hash(seed + i) * 0.3; return [x + Math.cos(a) * r * k, y + Math.sin(a) * r * 0.78 * k] as const; }), path = (k: number, dx: number, dy: number): void => { c.beginPath(); for (const [px, py] of pts) c.lineTo(x + dx + (px - x) * k, y + dy + (py - y) * k); c.fill(); };
  c.fillStyle = 'rgba(10,20,20,.3)'; c.beginPath(); c.ellipse(x + 3, y + r * 0.62, r * 1.1, r * 0.35, 0, 0, TAU); c.fill(); c.fillStyle = css(0x4a5058); path(1, 0, 0); c.fillStyle = css(0x828a90); path(0.8, -r * 0.08, -r * 0.1); c.fillStyle = css(0xb4bcc0); path(0.42, -r * 0.26, -r * 0.3); c.fillStyle = css(moss, 0.95); c.beginPath(); c.ellipse(x - r * 0.1, y - r * 0.58, r * 0.56, r * 0.2, -0.1, 0, TAU); c.fill();
}

/**
 * The top of a crag with the clouds under it, 960×640. `k` is how high it is: meadow at 0, and by 1 the grass has gone under
 * the petals.
 */
export function paintPlateau(c: Ctx, k: number, seed: number): void {
  const g1 = mixc(0x58b350, 0xc8849c, Math.max(0, k * 1.5 - 0.5)), g2 = mixc(0x3c8f46, 0xa85f80, Math.max(0, k * 1.5 - 0.5)), lit = mixc(0x93dc6a, 0xf6b6c8, Math.max(0, k * 1.5 - 0.5));
  sky(c, 960, 640, [[0, mixc(0x6fbdf0, 0xf3a9c4, k)], [1, mixc(0xd8f2ff, 0xffe9dc, k)]]);
  for (let i = 0; i < 17; i++) cloud(c, hash(seed + i) * 1040 - 40, (i / 17) * 660 + 10, 190 + hash(seed + i * 3) * 200, seed + i * 9, mixc(0xffffff, 0xfff1f4, k), mixc(0xb9dcf0, 0xe9b2cb, k), 0.92);
  // The crag: an uneven rim, rock hanging under it.
  const rim = Array.from({ length: 56 }, (_, i) => { const a = (i / 56) * TAU, s = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.3, j = 1 + (hash(seed + i * 2.3) - 0.5) * 0.035; return [480 + s(Math.cos(a)) * 457 * j, 296 + s(Math.sin(a)) * 268 * j] as const; });
  const shape = (dx: number, dy: number, q = 1): void => { c.beginPath(); for (const [x, y] of rim) c.lineTo(480 + (x - 480) * q + dx, 296 + (y - 296) * q + dy); c.closePath(); };
  c.fillStyle = css(0x3b3a4c); shape(0, 46); c.fill(); c.fillStyle = css(mixc(0x6d6a72, 0x8a5f74, k)); shape(0, 30); c.fill();
  c.save(); shape(0, 46); c.clip(); for (let i = 0; i < 90; i++) { const x = hash(seed + i) * 960; c.fillStyle = css(i % 3 ? 0x2e2d3e : 0x9a96a0, 0.35); c.fillRect(x, 545 + hash(seed + i * 5) * 40, 3 + hash(i) * 12, 8 + hash(i * 3) * 40); } c.restore();
  c.fillStyle = css(g2); shape(0, 6); c.fill(); c.save(); shape(0, 0); c.clip(); c.fillStyle = css(g1); c.fillRect(0, 0, 960, 640);
  for (let i = 0; i < 46; i++) { const x = hash(seed + i * 1.7) * 960, y = hash(seed + i * 2.9) * 620; c.fillStyle = css(i % 2 ? g2 : lit, 0.17); c.beginPath(); c.ellipse(x, y, 50 + hash(i) * 110, 22 + hash(i * 2) * 46, 0, 0, TAU); c.fill(); }
  for (let i = 0; i < 1500; i++) { const x = hash(seed + i * 0.71) * 960, y = hash(seed + i * 1.37) * 620, h = 4 + hash(i) * 6; c.strokeStyle = css(i % 3 ? g2 : lit, 0.6); c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 1, y - h * 0.6, x + (hash(i * 3) - 0.5) * 7, y - h); c.stroke(); }
  for (let i = 0; i < 90 * (1 - k * 0.6); i++) { const x = hash(seed + i * 4.1) * 960, y = hash(seed + i * 6.3) * 620, col = [0xffffff, 0xffe066, 0xff9ac4, 0xb9a0ff][i % 4]; c.fillStyle = css(col); for (let q = 0; q < 5; q++) { c.beginPath(); c.arc(x + Math.cos((q / 5) * TAU) * 2.5, y + Math.sin((q / 5) * TAU) * 2.5, 1.7, 0, TAU); c.fill(); } c.fillStyle = css(0xffb020); c.beginPath(); c.arc(x, y, 1.4, 0, TAU); c.fill(); }
  for (let i = 0; i < k * 1500; i++) petalMark(c, hash(seed + i * 1.13) * 960, hash(seed + i * 2.71) * 620, 3 + hash(i) * 3, hash(i * 5) * TAU, css([0xffd9e6, 0xf7a8c4, 0xe98aae, 0xffeef4][i % 4], 0.85));
  const shade = c.createRadialGradient(480, 300, 230, 480, 300, 590); shade.addColorStop(0, 'rgba(10,30,30,0)'); shade.addColorStop(1, 'rgba(10,30,40,.3)'); c.fillStyle = shade; c.fillRect(0, 0, 960, 640); c.restore();
  c.strokeStyle = css(lit, 0.9); c.lineWidth = 3; shape(0, 0, 0.997); c.stroke();
  // Nothing tall stands where the fight is, only round its edge.
  const round: [number, number][] = [[34, 120], [926, 104], [22, 330], [940, 360], [120, 40], [842, 36], [60, 500], [905, 520], [300, 22], [668, 24]];
  round.forEach(([x, y], i) => { if (i % 3 === 2) boulder(c, x, y, 24 + hash(seed + i) * 12, seed + i, lit); else if (k > 0.55 && i % 2 === 0) cherry(c, x, y + 24, 128 + hash(seed + i) * 40, seed + i * 7); else pine(c, x, y + 24, 92 + hash(seed + i) * 36, seed + i, k > 0.5 ? 0.25 : 0); });
}

/** The ground of the grove's arena: a floor of petals, and the slow shadow of the tree. `dark` is his second half, under a black sun. */
export function paintGrove(c: Ctx, dark: boolean): void {
  const P = dark ? { sky: 0x0c0610, a: 0x2a0f22, b: 0x1a0916, lit: 0x6a2348, pet: [0xff6aa0, 0xd03a78, 0x8a2456, 0xffc4da] } : { sky: 0xf4a6c4, a: 0xf0a2bd, b: 0xdc7fa4, lit: 0xffd6e2, pet: [0xffe6ee, 0xffc2d6, 0xe97ba4, 0xfff6f8] };
  c.fillStyle = css(P.sky); c.fillRect(0, 0, 960, 640); light(c, 480, 300, 620, P.lit, dark ? 0.35 : 0.9); c.fillStyle = css(P.a, 0.72); c.fillRect(0, 0, 960, 640);
  for (let i = 0; i < 90; i++) { c.fillStyle = css(i % 2 ? P.b : P.lit, 0.13); c.beginPath(); c.ellipse(hash(i * 1.7) * 960, hash(i * 2.9) * 640, 50 + hash(i) * 130, 20 + hash(i * 2) * 46, hash(i * 7) * 0.4, 0, TAU); c.fill(); }
  // Ripples raked into it, as round a stone in a garden.
  for (let i = 0; i < 9; i++) { c.strokeStyle = css(P.b, dark ? 0.55 : 0.34); c.lineWidth = 2; c.beginPath(); c.ellipse(480, 300, 120 + i * 58, 74 + i * 38, 0, 0, TAU); c.stroke(); c.strokeStyle = css(P.lit, dark ? 0.2 : 0.5); c.lineWidth = 1; c.beginPath(); c.ellipse(480, 302, 120 + i * 58, 74 + i * 38, 0, 0, TAU); c.stroke(); }
  for (let i = 0; i < 4200; i++) petalMark(c, hash(i * 1.13) * 960, hash(i * 2.71) * 640, 2.6 + hash(i) * 3.6, hash(i * 5) * TAU, css(P.pet[i % 4], dark ? 0.35 : 0.72));
  for (const [x, y, s] of [[-10, 90, 190], [970, 70, 200], [-16, 380, 170], [978, 420, 180], [200, 6, 130], [770, 2, 140]] as const) blossom(c, x, y, s * 0.62, s * 0.5, x + y, 1.3, dark ? [0x12060f, 0x2c0f22, 0x4c1836, 0x7a2450, 0xb83a70, 0xff7aaa] : undefined);
  const v = c.createRadialGradient(480, 300, 250, 480, 300, 640); v.addColorStop(0, 'rgba(60,0,40,0)'); v.addColorStop(1, dark ? 'rgba(4,0,8,.8)' : 'rgba(120,20,70,.34)'); c.fillStyle = v; c.fillRect(0, 0, 960, 640);
}
