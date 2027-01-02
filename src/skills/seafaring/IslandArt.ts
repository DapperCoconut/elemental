import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../../elements/kits/ElementVisuals';
import { mulberry } from '../../isles/art/IsleArt';
import { blob, GROUND } from './IsletArt';
import type { Ground, Islet } from './Islets';
import { type G, type Pt, TAU } from './Parts';

/** An island underfoot. Ground is painted once; what stands on it is drawn by where its feet are. */

export const CX = 480, CY = 322, RX = 352, RY = 226;
/** Is there land here? `pad` in from the water. */
export const onLand = (x: number, y: number, pad = 0): boolean => ((x - CX) / (RX - pad)) ** 2 + ((y - CY) / (RY - pad)) ** 2 <= 0.86;

export function paintGround(g: G, i: Islet): void {
  const c = GROUND[i.ground], r = mulberry(Math.abs(i.x * 7 + i.y)), seed = Math.abs(i.x) % 7, k = RY / RX;
  for (const [m, col, a] of [[1.34, 0xa8eef4, 0.12], [1.2, 0xc8f6fa, 0.18], [1.09, 0xffffff, 0.35]] as const) { g.fillStyle(col, a); g.fillPoints(blob(CX, CY, RX, seed, m * 0.94, k, 60), true); }
  g.fillStyle(c.dark, 1); g.fillPoints(blob(CX, CY + 12, RX, seed, 0.97, k, 60), true); g.fillStyle(c.shore, 1); g.fillPoints(blob(CX, CY, RX, seed, 0.97, k, 60), true); g.fillStyle(c.land, 1); g.fillPoints(blob(CX, CY - 5, RX, seed, 0.82, k, 60), true);
  const spot = (m: number): Pt => { const a = r() * TAU, q = Math.sqrt(r()) * m; return { x: CX + Math.cos(a) * RX * q, y: CY + Math.sin(a) * RY * q }; };
  for (let n = 0; n < 16; n++) { const p = spot(0.66), s = 20 + r() * 46; g.fillStyle(n % 2 ? c.lit : c.dark, 0.13); g.fillEllipse(p.x, p.y, s * 2.3, s * 1.2); }
  for (let n = 0; n < 130; n++) { const p = spot(0.82), s = 1.4 + r() * 2.6; g.fillStyle(n % 3 ? c.dark : c.lit, 0.4); g.fillEllipse(p.x, p.y, s * 2, s * 1.2); }
  for (let n = 0; n < 46; n++) {
    const p = spot(0.76), s = 5 + r() * 6;
    if (i.ground === 'sand' || i.ground === 'moss' || i.ground === 'weed' || i.ground === 'bone') for (const q of [-0.5, 0, 0.5]) { g.lineStyle(2, c.tuft, 0.85); g.lineBetween(p.x + q * 4, p.y, p.x + q * s * 1.5, p.y - s * (1.1 - Math.abs(q) * 0.5)); } else if (i.ground === 'cloud') { g.fillStyle(0xffffff, 0.8); g.fillCircle(p.x, p.y, s); g.fillCircle(p.x + s, p.y + 2, s * 0.7); } else if (i.ground === 'ash') { g.lineStyle(2, 0x1a1416, 0.8); g.lineBetween(p.x - s, p.y, p.x, p.y + 3); g.lineBetween(p.x, p.y + 3, p.x + s, p.y - 2); if (n % 4 === 0) { g.lineStyle(1.4, 0xff8a3a, 0.8); g.lineBetween(p.x - s * 0.7, p.y, p.x, p.y + 2); } } else { g.lineStyle(1.6, c.dark, 0.45); g.lineBetween(p.x - s, p.y, p.x + s * 0.4, p.y + 3); g.lineBetween(p.x + s * 0.4, p.y + 3, p.x + s * 1.4, p.y - 3); }
  }
  // Shells and stones along the tide line.
  for (let n = 0; n < 34; n++) { const a = r() * TAU, q = 0.86 + r() * 0.07, x = CX + Math.cos(a) * RX * q, y = CY + Math.sin(a) * RY * q; g.fillStyle(0x000000, 0.18); g.fillEllipse(x + 1, y + 2, 9, 4); g.fillStyle([0xf4e8d4, 0xd8a890, 0x9aa4b0][n % 3], 1); g.fillEllipse(x, y, 7, 5); }
  // The jetty she is tied up at.
  const jy = CY + RY * 0.84; g.fillStyle(0x2a1a0e, 1); g.fillRect(CX - 21, jy, 42, 104); g.fillStyle(0x8a6238, 1); g.fillRect(CX - 18, jy, 36, 102); g.lineStyle(1.6, 0x5a3c1e, 1); for (let n = 0; n < 9; n++) g.lineBetween(CX - 18, jy + 10 + n * 11, CX + 18, jy + 10 + n * 11);
  for (const q of [-21, 21]) for (const v of [22, 84]) { g.fillStyle(0x2a1a0e, 1); g.fillCircle(CX + q, jy + v, 6.5); g.fillStyle(0xa87c4a, 1); g.fillCircle(CX + q, jy + v - 2, 5); }
}

/** Trees, rocks and the like: where nothing else stands. They are solid. */
export function scenery(i: Islet): { x: number; y: number; r: number; s: number }[] {
  const r = mulberry(Math.abs(i.x * 3 + i.y * 11)), out: { x: number; y: number; r: number; s: number }[] = [];
  for (let n = 0; n < 160 && out.length < 15; n++) { const a = r() * TAU, q = 0.3 + Math.sqrt(r()) * 0.52, x = CX + Math.cos(a) * RX * q, y = CY + Math.sin(a) * RY * q; if (i.spots.some((s) => Math.hypot(s.at.x - x, s.at.y - y) < (s.kind === 'bells' || s.kind === 'statues' || s.kind === 'pool' ? 138 : 62)) || Math.abs(x - CX) < 50 || out.some((o) => Math.hypot(o.x - x, o.y - y) < 56)) continue; out.push({ x, y, r: 13, s: 0.8 + r() * 0.5 }); }
  return out;
}
export function drawSceneryBit(g: G, ground: Ground, x: number, y: number, s: number, t: number): void {
  const c = GROUND[ground], sw = Math.sin(t * 1.1 + x) * 3;
  g.fillStyle(0x000000, 0.24); g.fillEllipse(x + 8, y + 2, 54 * s, 17 * s);
  if (ground === 'sand') {
    const tx = x + 9 * s + sw, ty = y - 70 * s; for (const [w, col] of [[11, 0x3a2410], [7, 0xa87a44]]) { g.lineStyle(w * s, col, 1); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1, y - 34 * s); g.lineTo(tx, ty); g.strokePath(); } for (let k = 1; k < 6; k++) { g.lineStyle(1.5, 0x6a4420, 1); g.lineBetween(x - 3 * s, y - k * 11 * s, x + 5 * s, y - k * 11 * s - 2); }
    for (let k = 0; k < 7; k++) { const a = k * TAU / 7 + 0.2 + Math.sin(t + k) * 0.05; for (const [w, col] of [[10, 0x1e5a34], [6, k % 2 ? 0x3f9a50 : 0x64ba5c]]) { g.lineStyle(w * s, col, 1); g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + Math.cos(a) * 20 * s, ty + Math.sin(a) * 9 * s - 8 * s); g.lineTo(tx + Math.cos(a) * 42 * s, ty + Math.sin(a) * 17 * s + 7 * s); g.strokePath(); } } for (const q of [-5, 5]) { g.fillStyle(0x3a2410, 1); g.fillCircle(tx + q * s, ty + 6 * s, 5.5 * s); g.fillStyle(0x8a5a30, 1); g.fillCircle(tx + q * s - 1, ty + 5 * s, 4 * s); }
  } else if (ground === 'moss' || ground === 'cloud') {
    const leaf = ground === 'cloud' ? [0x8a78d0, 0xb8a8f0, 0xe0d8ff] : [0x1e4a2a, 0x3a7a3e, 0x6aae54]; g.fillStyle(0x2a1a0e, 1); g.fillRect(x - 7 * s, y - 36 * s, 14 * s, 38 * s); g.fillStyle(0x7a5030, 1); g.fillRect(x - 4.5 * s, y - 36 * s, 9 * s, 36 * s);
    for (const [u, v, r] of [[0, -62, 27], [-19, -48, 19], [19, -49, 20], [2, -38, 17]]) { g.fillStyle(leaf[0], 1); g.fillCircle(x + (u + sw * 0.5) * s, y + v * s, (r + 2.5) * s); } for (const [u, v, r] of [[0, -62, 27], [-19, -48, 19], [19, -49, 20], [2, -38, 17]]) { g.fillStyle(leaf[1], 1); g.fillCircle(x + (u + sw * 0.5) * s, y + v * s, r * s); } for (const [u, v, r] of [[-7, -70, 13], [-22, -53, 8], [14, -55, 9]]) { g.fillStyle(leaf[2], 0.85); g.fillCircle(x + (u + sw * 0.5) * s, y + v * s, r * s); }
  } else if (ground === 'weed') { for (let k = -2; k <= 2; k++) { let px = x + k * 7 * s, py = y; for (let j = 1; j <= 5; j++) { const nx = x + k * (7 + j * 2.4) * s + Math.sin(t * 1.6 + j * 0.8 + k) * j * 2, ny = y - j * 15 * s; g.lineStyle((12 - j * 1.7) * s, 0x0e3a2a, 1); g.lineBetween(px, py, nx, ny); g.lineStyle((8 - j * 1.2) * s, k % 2 ? 0x3f9a5a : 0x67ba5e, 1); g.lineBetween(px, py, nx, ny); px = nx; py = ny; } g.fillStyle(0xd0e07a, 1); g.fillCircle(px, py, 4.5 * s); } } else if (ground === 'bone') { for (const q of [-1, 1]) for (const [w, col] of [[11, 0x3a3228], [7, 0xe0d4ba]]) { g.lineStyle(w * s, col, 1); g.beginPath(); g.moveTo(x + q * 24 * s, y); g.lineTo(x + q * 30 * s, y - 32 * s); g.lineTo(x + q * 20 * s, y - 58 * s); g.lineTo(x + q * 5 * s, y - 70 * s); g.strokePath(); } } else {
    const spikes: [number, number, number][] = ground === 'rock' || ground === 'salt' || ground === 'ash' ? [[-13, 30, 17], [11, 42, 19], [0, 22, 15]] : [[-14, 40, 11], [12, 52, 12], [0, 70, 14]];
    for (const [u, h, w] of spikes) { g.fillStyle(c.dark, 1); g.fillTriangle(x + (u - w - 2) * s, y + 2, x + (u + w + 2) * s, y + 2, x + (u + 3) * s, y - (h + 4) * s); g.fillStyle(c.land, 1); g.fillTriangle(x + (u - w) * s, y, x + (u + w) * s, y, x + (u + 3) * s, y - h * s); g.fillStyle(c.lit, 1); g.fillTriangle(x + (u - w) * s, y, x + (u + 1) * s, y, x + (u + 3) * s, y - h * s); }
    if (ground === 'ash') { g.fillStyle(0xff8a3a, 0.7 + 0.3 * Math.sin(t * 2 + x)); g.fillEllipse(x + 4, y - 6, 9, 3); }
  }
}

export function drawChest(g: G, x: number, y: number, o: { open: boolean; lock: boolean; lift: number; t: number; rich: number }): void {
  const trim = [0x9aa0aa, 0xffc83a, 0xff9ae0][o.rich], wood = [0x8a5a30, 0x7a3a28, 0x3a2a5a][o.rich], Y = y - o.lift;
  g.fillStyle(0x000000, 0.28); g.fillEllipse(x + 3, y + 3, 64, 19);
  if (!o.open && !o.lock) { g.fillStyle(trim, 0.12 + 0.06 * Math.sin(o.t * 3)); g.fillCircle(x, Y - 16, 42); }
  g.fillStyle(0x1e120a, 1); g.fillRoundedRect(x - 29, Y - 25, 58, 29, 4); g.fillStyle(wood, 1); g.fillRect(x - 26, Y - 22, 52, 23); g.fillStyle(0x000000, 0.2); for (const k of [-14, 0, 14]) g.fillRect(x + k, Y - 22, 1.6, 23);
  if (o.open) { g.fillStyle(0x0e0806, 1); g.fillRect(x - 25, Y - 29, 50, 9); g.fillStyle(0x1e120a, 1); g.fillRoundedRect(x - 29, Y - 53, 58, 25, 8); g.fillStyle(wood, 1); g.fillRoundedRect(x - 26, Y - 50, 52, 20, 6); g.fillStyle(trim, 1); for (const k of [-21, 15]) g.fillRect(x + k, Y - 51, 6, 21); } else { g.fillStyle(0x1e120a, 1); g.fillRoundedRect(x - 30, Y - 42, 60, 20, { tl: 13, tr: 13, bl: 2, br: 2 }); g.fillStyle(wood, 1); g.fillRoundedRect(x - 27, Y - 39, 54, 15, { tl: 10, tr: 10, bl: 1, br: 1 }); g.fillStyle(0xffffff, 0.16); g.fillRoundedRect(x - 22, Y - 38, 44, 5, 3); }
  g.fillStyle(trim, 1); for (const k of [-21, 15]) g.fillRect(x + k, Y - (o.open ? 22 : 39), 6, o.open ? 23 : 40); g.fillRect(x - 26, Y - 3, 52, 4);
  if (!o.open) { g.fillStyle(0x1e120a, 1); g.fillCircle(x, Y - 21, 8); g.fillStyle(o.lock ? 0x7a8090 : trim, 1); g.fillCircle(x, Y - 21, 6); g.fillStyle(0x1e120a, 1); g.fillCircle(x, Y - 22, 2); g.fillRect(x - 1, Y - 22, 2, 5); }
  if (o.lock) { g.lineStyle(6, 0x1a1a22, 1); g.lineBetween(x - 29, Y - 35, x + 29, Y); g.lineBetween(x + 29, Y - 35, x - 29, Y); g.lineStyle(3, 0x9aa0b0, 1); g.lineBetween(x - 29, Y - 35, x + 29, Y); g.lineBetween(x + 29, Y - 35, x - 29, Y); }
}

/** What can be gathered: whole, or a stump of it until it comes back. */
export function drawPick(g: G, look: 'tree' | 'scrap' | 'reeds' | 'crystal' | 'star' | 'shells', x: number, y: number, full: boolean, t: number, jolt: number): void {
  const j = Math.sin(t * 60) * jolt * 5; x += j;
  g.fillStyle(0x000000, 0.25); g.fillEllipse(x + 4, y + 3, 66, 20);
  if (full) { g.fillStyle(0xffffff, 0.08 + 0.05 * Math.sin(t * 3 + x)); g.fillEllipse(x, y - 14, 84, 62); }
  if (look === 'tree') { const n = full ? 4 : 1; for (let k = 0; k < n; k++) { const yy = y - 5 - Math.floor(k / 2) * 15, xx = x + (k % 2 ? 9 : -7) + (k > 1 ? 2 : 0); g.fillStyle(0x24140a, 1); g.fillRoundedRect(xx - 32, yy - 9, 62, 17, 8); g.fillStyle(0x8a5a34, 1); g.fillRoundedRect(xx - 30, yy - 7, 56, 13, 6); g.fillStyle(0xd8a870, 1); g.fillCircle(xx + 25, yy - 1, 6.4); g.lineStyle(1.3, 0x8a5a34, 1); g.strokeCircle(xx + 25, yy - 1, 3.2); g.lineStyle(1.3, 0x5a3820, 1); g.lineBetween(xx - 24, yy - 2, xx + 10, yy - 3); } } else if (look === 'scrap') { g.lineStyle(8, 0x181a20, 1); g.lineBetween(x - 26, y, x - 4, y - (full ? 38 : 12)); g.lineStyle(4.5, 0x8a929e, 1); g.lineBetween(x - 26, y, x - 4, y - (full ? 38 : 12)); if (full) { for (const [u, v, w, h, c] of [[2, -14, 36, 16, 0x6a727e], [-22, -11, 26, 13, 0x9a6a4a], [8, -28, 22, 13, 0x8a929e]]) { g.fillStyle(0x181a20, 1); g.fillRect(x + u - 2, y + v - 2, w + 4, h + 4); g.fillStyle(c, 1); g.fillRect(x + u, y + v, w, h); g.fillStyle(0xffffff, 0.25); g.fillRect(x + u, y + v, w, 3); for (const q of [4, w - 5]) { g.fillStyle(0x181a20, 1); g.fillCircle(x + u + q, y + v + h / 2, 1.8); } } g.lineStyle(6, 0x181a20, 1); g.strokeCircle(x + 32, y - 4, 10); g.lineStyle(3, 0xb8c0cc, 1); g.strokeCircle(x + 32, y - 4, 10); } } else if (look === 'reeds') { for (let k = -4; k <= 4; k++) { const h = full ? 46 - Math.abs(k) * 4 : 11, sw = full ? Math.sin(t * 1.8 + k) * 4 : 0; g.lineStyle(5, 0x2a3a1a, 1); g.lineBetween(x + k * 6, y, x + k * 7.5 + sw, y - h); g.lineStyle(2.6, 0xa8c05a, 1); g.lineBetween(x + k * 6, y, x + k * 7.5 + sw, y - h); if (full) { g.fillStyle(0x4a3050, 1); g.fillEllipse(x + k * 7.5 + sw, y - h - 5, 9, 16); g.fillStyle(0xe8c8f0, 1); g.fillEllipse(x + k * 7.5 + sw, y - h - 5, 6.4, 13); } } } else if (look === 'shells') { for (let k = 0; k < (full ? 7 : 2); k++) { const u = (k % 4 - 1.5) * 17 + (k > 3 ? 8 : 0), v = k > 3 ? -13 : 0; g.fillStyle(0x3a3a44, 1); g.slice(x + u, y + v, 12, Math.PI, 0); g.fillPath(); g.fillStyle([0xd8c8d0, 0xa8b0c0, 0xe8d0b8][k % 3], 1); g.slice(x + u, y + v, 10, Math.PI, 0); g.fillPath(); g.lineStyle(1.2, 0x6a6470, 1); for (const q of [-0.6, 0, 0.6]) g.lineBetween(x + u, y + v, x + u + Math.sin(q) * 9, y + v - Math.cos(q) * 9); } } else {
    const star = look === 'star', c = star ? 0x6ac8ff : 0x8af0d8; if (star) { g.fillStyle(0x2a1e24, 0.5); g.fillEllipse(x, y, 76, 26); }
    for (const [u, h, w] of full ? [[-17, 26, 9], [14, 33, 10], [-2, 48, 12]] : [[-8, 9, 8], [9, 7, 7]]) { g.fillStyle(0x123048, 1); g.fillPoints([{ x: x + u - w - 2, y: y + 2 }, { x: x + u - w * 0.7, y: y - h * 0.7 }, { x: x + u, y: y - h - 3 }, { x: x + u + w * 0.9, y: y - h * 0.62 }, { x: x + u + w + 2, y: y + 2 }] as Phaser.Geom.Point[], true); g.fillStyle(c, 1); g.fillPoints([{ x: x + u - w, y }, { x: x + u - w * 0.6, y: y - h * 0.68 }, { x: x + u, y: y - h }, { x: x + u + w * 0.75, y: y - h * 0.6 }, { x: x + u + w, y }] as Phaser.Geom.Point[], true); g.fillStyle(0xffffff, 0.55); g.fillTriangle(x + u - w * 0.7, y - 2, x + u - w * 0.3, y - h * 0.68, x + u, y - 3); }
    if (full && star) for (let k = 0; k < 4; k++) { const q = (t * 0.5 + k / 4) % 1; g.fillStyle(0xffffff, 1 - q); g.fillCircle(x + Math.sin(k * 2.4) * 24, y - 12 - q * 46, 2.4); }
  }
}

/** A standing bell: a stone arch with a bell in it, in its own colour. */
export function drawBell(g: G, x: number, y: number, c: number, ring: number, near: boolean, t: number): void {
  g.fillStyle(0x000000, 0.25); g.fillEllipse(x + 4, y + 3, 54, 17);
  for (const k of [-19, 19]) { g.fillStyle(0x23252e, 1); g.fillRect(x + k - 7, y - 50, 14, 53); g.fillStyle(0x7a8090, 1); g.fillRect(x + k - 5, y - 48, 10, 50); g.fillStyle(0xffffff, 0.2); g.fillRect(x + k - 5, y - 48, 3, 50); } g.fillStyle(0x23252e, 1); g.fillRoundedRect(x - 31, y - 64, 62, 17, 5); g.fillStyle(0x949aac, 1); g.fillRoundedRect(x - 29, y - 62, 58, 12, 4);
  const a = Math.sin(t * 15) * ring * 0.5, bx = x + Math.sin(a) * 18, by = y - 46 + Math.cos(a) * 4;
  if (ring > 0) { g.fillStyle(c, 0.35 * ring); g.fillCircle(x, y - 32, 50 * ring + 10); for (const q of [1, 1.5]) { g.lineStyle(3, c, ring * 0.8); g.strokeCircle(x, y - 32, 30 + (1 - ring) * 54 * q); } }
  g.fillStyle(0x1a1214, 1); g.fillTriangle(bx, by - 4, bx - 16, by + 24, bx + 16, by + 24); g.fillEllipse(bx, by + 24, 36, 10); g.fillStyle(c, 1); g.fillTriangle(bx, by, bx - 12, by + 22, bx + 12, by + 22); g.fillEllipse(bx, by + 23, 29, 7); g.fillStyle(0xffffff, 0.4); g.fillTriangle(bx - 2, by + 4, bx - 9, by + 21, bx - 4, by + 21); g.fillStyle(0x1a1214, 1); g.fillCircle(bx - a * 20, by + 28, 4);
  if (near) { g.lineStyle(2.5, 0xffffff, 0.6 + 0.3 * Math.sin(t * 6)); g.strokeEllipse(x, y + 1, 66, 22); }
}
/** A stone king the size of a child: an orb in a crown, looking one of four ways. */
export function drawKing(g: G, x: number, y: number, face: number, right: boolean, near: boolean, t: number): void {
  g.fillStyle(0x000000, 0.25); g.fillEllipse(x + 4, y + 4, 56, 18); g.fillStyle(0x2a2c36, 1); g.fillRoundedRect(x - 23, y - 9, 46, 15, 4); g.fillStyle(0x8a90a0, 1); g.fillRoundedRect(x - 21, y - 8, 42, 11, 3);
  const c = right ? 0xd8c89a : 0x9aa0ac; for (const k of [-10, 10]) drawCritterBall(g, x + k, y - 10, 6.5, c, 1); drawCritterOrb(g, x, y - 29, 20, c, 1);
  const a = face * Math.PI / 2; for (const k of [-1, 1]) drawCritterBall(g, x + k * 20, y - 25, 6, c, 1); drawCritterEyes(g, x, y - 29, 19, a, 1, right ? { glow: 0xffd24a } : {});
  for (const [d, col] of [[2, 0x2a2018], [0, 0xffc42a]]) { g.fillStyle(col, 1); g.fillPoints([[-14 - d, -42 + d], [-16 - d, -58 - d], [-7, -50 - d], [0, -62 - d], [7, -50 - d], [16 + d, -58 - d], [14 + d, -42 + d]].map(([u, v]) => ({ x: x + u, y: y + v })) as Phaser.Geom.Point[], true); }
  drawCritterGlint(g, x, y - 29, 20, 0.8); if (near) { g.lineStyle(2.5, 0xffffff, 0.6 + 0.3 * Math.sin(t * 6)); g.strokeEllipse(x, y, 66, 22); }
}
/** The water of a pool, under whatever swims in it. */
export function drawPool(g: G, b: { x: number; y: number; w: number; h: number }, tint: number, t: number): void {
  const x = b.x + b.w / 2, y = b.y + b.h / 2, oval = (k: number): Phaser.Geom.Point[] => blob(x, y, b.w / 2, 2.4, k, b.h / b.w, 40);
  g.fillStyle(0x000000, 0.25); g.fillPoints(oval(1.16), true); g.fillStyle(0xffffff, 0.22); g.fillPoints(oval(1.09), true); g.fillStyle(tint, 1); g.fillPoints(oval(1.03), true); g.fillStyle(0x000000, 0.22); g.fillPoints(oval(0.74), true);
  for (let i = 0; i < 8; i++) { const q = (t * 0.25 + i * 0.13) % 1, a = i * 2.4; g.lineStyle(1.8, 0xffffff, 0.3 * (1 - q)); g.strokeEllipse(x + Math.cos(a) * b.w * 0.27, y + Math.sin(a) * b.h * 0.25, 10 + q * 36, 5 + q * 15); }
}
/** The ship's own little boat at the end of the jetty. */
export function drawSkiff(g: G, x: number, y: number, c: number, t: number, near: boolean): void {
  const b = Math.sin(t * 1.5) * 2; g.fillStyle(0xffffff, 0.3); g.fillEllipse(x, y + 7, 108, 42); g.fillStyle(0x24140a, 1); g.fillPoints([[-46, -10], [32, -12], [52, 0], [32, 15], [-46, 13]].map(([u, v]) => ({ x: x + u, y: y + v + b })) as Phaser.Geom.Point[], true); g.fillStyle(0x9a6a3c, 1); g.fillPoints([[-42, -7], [30, -9], [46, 0], [30, 11], [-42, 9]].map(([u, v]) => ({ x: x + u, y: y + v + b })) as Phaser.Geom.Point[], true); g.fillStyle(0x4a2e18, 1); g.fillRect(x - 35, y - 4 + b, 62, 10); for (const k of [-20, 6]) { g.fillStyle(0xc89a5c, 1); g.fillRect(x + k, y - 7 + b, 8, 15); }
  g.lineStyle(4, 0x24140a, 1); g.lineBetween(x - 32, y + b, x - 32, y - 40 + b); g.fillStyle(c, 1); g.fillTriangle(x - 30, y - 40 + b, x - 30, y - 20 + b, x - 6 + Math.sin(t * 5) * 3, y - 31 + b); if (near) { g.lineStyle(2.5, 0xffffff, 0.6 + 0.3 * Math.sin(t * 6)); g.strokeEllipse(x, y + 6, 124, 50); }
}
