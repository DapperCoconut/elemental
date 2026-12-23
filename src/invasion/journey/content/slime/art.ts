import { dim, lit, mixC, type G } from '../../../../isles/art/IsleArt';
import type { Pt } from '../../JourneyTypes';

/** Fangmire's own drawing: snakes, kettles, silk, bone. Shapes only. */

export const VENOM = 0x9ae83a, VENOM_DEEP = 0x2e5a14, GOLD = 0xffc46a, SILK = 0xeef0ea, BONE = 0xeae4cc;

/** A round, tapering body along some points: outline, colour, light along the back, and a band every so often. */
export function tube(g: G, pts: Pt[], w0: number, w1: number, color: number, band = 0, belly = 0): void {
  const run: { x: number; y: number; w: number; k: number }[] = [];
  let total = 0; for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  let gone = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(l / Math.max(4, Math.min(w0, w1) * 0.5 + 2)));
    for (let j = 0; j < n; j++) { const q = j / n, k = (gone + l * q) / (total || 1); run.push({ x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q, w: w0 + (w1 - w0) * k, k }); }
    gone += l;
  }
  g.fillStyle(dim(color, 0.78), 1); for (const p of run) g.fillCircle(p.x, p.y, p.w / 2 + 2.5);
  run.forEach((p, i) => { g.fillStyle(band && i % 5 < 2 ? band : color, 1); g.fillCircle(p.x, p.y, p.w / 2); });
  if (belly) for (const p of run) { g.fillStyle(belly, 0.5); g.fillEllipse(p.x, p.y + p.w * 0.26, p.w * 0.66, p.w * 0.3); }
  for (const p of run) { g.fillStyle(lit(color, 0.45), 0.4); g.fillCircle(p.x - p.w * 0.1, p.y - p.w * 0.24, p.w * 0.15); }
}

/** Two big round eyes, slit down the middle. `lid` 0 open – 1 shut. */
export function snakeEyes(g: G, x: number, y: number, gap: number, r: number, look: number, iris: number, lid = 0, lidColor = 0x2a4a2a): void {
  for (const s of [-1, 1]) {
    const ex = x + s * gap;
    g.fillStyle(0x0a0f0a, 1); g.fillCircle(ex, y, r + 2); g.fillStyle(iris, 1); g.fillCircle(ex, y, r);
    g.fillStyle(0x0a0f0a, 1); g.fillEllipse(ex + Math.cos(look) * r * 0.3, y + Math.sin(look) * r * 0.3, r * 0.5, r * 1.35);
    g.fillStyle(0xffffff, 0.9); g.fillCircle(ex - r * 0.35, y - r * 0.4, r * 0.24);
    if (lid > 0) { g.fillStyle(lidColor, 1); g.fillRect(ex - r - 2, y - r - 2, r * 2 + 4, (r * 2 + 4) * lid); g.fillStyle(dim(lidColor, 0.5), 1); g.fillRect(ex - r - 2, y - r - 2 + (r * 2 + 4) * lid - 2, r * 2 + 4, 2.4); }
  }
}

/** A cobra reared up out of a coil, hood spread, looking at you. (x, y) is the ground under it. */
export function cobra(g: G, x: number, y: number, h: number, lean: number, t: number, color: number, o: { lid?: number; hood?: number; s?: number; gape?: number } = {}): Pt {
  const s = o.s ?? 1, hood = o.hood ?? 1, hx = x + lean, hy = y - h, w = 20 * s;
  g.fillStyle(0x05080a, 0.4); g.fillEllipse(x, y + 5, 78 * s, 24 * s);
  for (let i = 0; i < 2; i++) { const q = 1 - i * 0.26; g.fillStyle(dim(color, 0.78), 1); g.fillEllipse(x, y - i * 11 * s, 66 * s * q + 5, 26 * s * q + 5); g.fillStyle(i ? color : dim(color, 0.18), 1); g.fillEllipse(x, y - i * 11 * s, 66 * s * q, 26 * s * q); g.fillStyle(lit(color, 0.35), 0.5); g.fillEllipse(x - 8 * s, y - 5 * s - i * 11 * s, 34 * s * q, 7 * s); }
  const pts: Pt[] = []; for (let i = 0; i <= 8; i++) { const k = i / 8; pts.push({ x: x + lean * k * k + Math.sin(k * 3.1 + t * 2) * 7 * s * (1 - k), y: y - 12 * s - (h - 12 * s) * k }); }
  tube(g, pts, w * 1.1, w * 0.95, color, dim(color, 0.3), lit(color, 0.6));
  // The hood, with two marks on it like a face looking the other way.
  if (hood > 0.05) {
    const hw = 62 * s * (0.35 + 0.65 * hood), hh = 66 * s;
    g.fillStyle(dim(color, 0.8), 1); g.fillEllipse(hx, hy + 14 * s, hw + 6, hh + 6); g.fillStyle(color, 1); g.fillEllipse(hx, hy + 14 * s, hw, hh); g.fillStyle(lit(color, 0.3), 1); g.fillEllipse(hx, hy + 18 * s, hw * 0.52, hh * 0.84);
    for (let i = 0; i < 4; i++) { g.fillStyle(dim(color, 0.25), 0.8); g.fillRect(hx - hw * 0.17, hy + (18 + i * 7) * s, hw * 0.34, 2.4 * s); }
    for (const q of [-1, 1]) { g.fillStyle(GOLD, 0.85); g.fillCircle(hx + q * hw * 0.36, hy + 18 * s, 5.5 * s); g.fillStyle(dim(color, 0.6), 1); g.fillCircle(hx + q * hw * 0.36, hy + 18 * s, 2.6 * s); }
  }
  g.fillStyle(dim(color, 0.8), 1); g.fillCircle(hx, hy, 19.5 * s); g.fillStyle(lit(color, 0.08), 1); g.fillCircle(hx, hy, 17 * s); g.fillStyle(lit(color, 0.4), 0.6); g.fillEllipse(hx - 5 * s, hy - 10 * s, 15 * s, 7 * s);
  snakeEyes(g, hx, hy - 2 * s, 8 * s, 6 * s, Math.PI / 2, 0xffe06a, o.lid ?? 0, dim(color, 0.15));
  if (o.gape) { g.fillStyle(0x5a1424, 1); g.fillEllipse(hx, hy + 11 * s, 18 * s, 13 * s * o.gape); for (const q of [-1, 1]) { g.fillStyle(0xffffff, 1); g.fillTriangle(hx + q * 6 * s - 2, hy + 8 * s, hx + q * 6 * s + 2, hy + 8 * s, hx + q * 6 * s, hy + 18 * s); } }
  else if (Math.sin(t * 3 + x) > 0.4) { g.lineStyle(2.4 * s, 0xe0486a, 1); g.lineBetween(hx, hy + 12 * s, hx, hy + 21 * s); g.lineBetween(hx, hy + 21 * s, hx - 4 * s, hy + 26 * s); g.lineBetween(hx, hy + 21 * s, hx + 4 * s, hy + 26 * s); }
  return { x: hx, y: hy };
}

/** One of the old teeth standing out of the mire. (x, y): its foot. */
export function fang(g: G, x: number, y: number, h: number, lean = 0): void {
  const w = h * 0.24;
  g.fillStyle(0x05080a, 0.42); g.fillEllipse(x + w * 0.2, y + 4, w * 3.1, w * 0.95);
  g.fillStyle(0x2a2618, 1); g.beginPath(); g.moveTo(x - w - 3, y + 3); g.lineTo(x + lean - 1, y - h - 6); g.lineTo(x + lean + 4, y - h - 4); g.lineTo(x + w + 4, y + 3); g.closePath(); g.fillPath();
  g.fillStyle(BONE, 1); g.beginPath(); g.moveTo(x - w, y); g.lineTo(x + lean, y - h); g.lineTo(x + w, y); g.closePath(); g.fillPath();
  g.fillStyle(0xfffdf0, 1); g.beginPath(); g.moveTo(x - w * 0.7, y - 4); g.lineTo(x + lean, y - h); g.lineTo(x - w * 0.12, y - 4); g.closePath(); g.fillPath();
  g.fillStyle(0xb0a684, 1); g.beginPath(); g.moveTo(x + w * 0.42, y); g.lineTo(x + lean, y - h); g.lineTo(x + w, y); g.closePath(); g.fillPath();
  g.lineStyle(1.8, 0x8a8062, 0.8); for (let i = 1; i < 5; i++) { const k = i / 6, q = w * (1 - k) * 0.9; g.lineBetween(x + lean * k - q * 0.2, y - h * k, x + lean * k + q * 0.7, y - h * k - 5); }
  g.fillStyle(0x3a4a24, 1); g.fillEllipse(x, y + 1, w * 2.3, w * 0.62); g.fillStyle(0x5a7a34, 1); g.fillEllipse(x - w * 0.3, y - 2, w * 1.5, w * 0.34);
}

/** Tansy's copper kettle on three legs, and a phial on the hook for every dose there is in it. */
export function kettle(g: G, hi: G, x: number, y: number, doses: number, t: number): void {
  g.fillStyle(0x05080a, 0.42); g.fillEllipse(x, y + 8, 66, 20);
  for (let i = 0; i < 5; i++) { const f = 8 + Math.sin(t * 9 + i * 2) * 4; g.fillStyle(i % 2 ? 0xffc83a : 0xe8580c, 0.95); g.fillTriangle(x - 14 + i * 7 - 5, y + 6, x - 14 + i * 7 + 5, y + 6, x - 14 + i * 7, y + 4 - f); }
  for (const s of [-1, 0, 1]) { g.lineStyle(6, 0x120e0a, 1); g.lineBetween(x + s * 25, y + 9, x + s * 3, y - 54); g.lineStyle(3, 0x7a5a38, 1); g.lineBetween(x + s * 25, y + 9, x + s * 3, y - 54); }
  g.fillStyle(0x241206, 1); g.fillEllipse(x, y - 14, 44, 38); g.fillStyle(0xc8703a, 1); g.fillEllipse(x, y - 14, 38, 32); g.fillStyle(0xf0a468, 1); g.fillEllipse(x - 7, y - 20, 16, 12); g.fillStyle(0x7a3c18, 1); g.fillEllipse(x, y - 2, 28, 7);
  g.fillStyle(0x241206, 1); g.fillEllipse(x, y - 29, 32, 11); g.fillStyle(doses >= 1 ? GOLD : 0x5a4a34, 1); g.fillEllipse(x, y - 29, 26, 7);
  g.lineStyle(4, 0x241206, 1); g.beginPath(); g.moveTo(x + 18, y - 16); g.lineTo(x + 30, y - 24); g.strokePath(); // The spout.
  for (let i = 0; i < 3; i++) { const u = (t * 0.5 + i / 3) % 1; hi.fillStyle(doses >= 1 ? 0xffe8b8 : 0x9a9a94, 0.34 * (1 - u)); hi.fillCircle(x + Math.sin(t * 2 + i * 2) * 7, y - 34 - u * 36, 5 + u * 8); }
  const n = Math.floor(doses + 0.001);
  for (let i = 0; i < 2; i++) { // Phials on the hooks.
    const px = x + (i ? 25 : -25), py = y - 40 + Math.sin(t * 2.2 + i) * 1.5;
    hi.lineStyle(2, 0x7a5a38, 1); hi.lineBetween(x, y - 54, px, py - 8); if (i >= n) { hi.lineStyle(1.5, 0xffffff, 0.25); hi.strokeRoundedRect(px - 4, py - 5, 8, 16, 3); continue; }
    hi.fillStyle(0x241c10, 1); hi.fillRoundedRect(px - 7, py - 8, 14, 22, 5); hi.fillStyle(0xfff0cc, 1); hi.fillRoundedRect(px - 5, py - 6, 10, 18, 4); hi.fillStyle(GOLD, 1); hi.fillRoundedRect(px - 5, py, 10, 12, 4); hi.fillStyle(0x8a5a34, 1); hi.fillRect(px - 4, py - 11, 8, 5); hi.fillStyle(0xffffff, 0.8); hi.fillRect(px - 3, py - 3, 2, 10);
  }
}

/** An egg as tall as a man. `rest` 0 asleep – 1 about to hatch. */
export function egg(g: G, x: number, y: number, rest: number, t: number, seed: number): void {
  const rock = Math.sin(t * (5 + rest * 16) + seed) * rest * 7, w = 54, h = 88, cx = x + rock * 0.8, cy = y - 38;
  g.fillStyle(0x05080a, 0.45); g.fillEllipse(x, y + 7, 78, 22);
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + seed; g.lineStyle(5, i % 2 ? 0x6a5a34 : 0x4a3c22, 1); g.lineBetween(x + Math.cos(a) * 20, y + 2 + Math.sin(a) * 6, x + Math.cos(a) * 42, y + 6 + Math.sin(a) * 13); }
  g.fillStyle(0x1e2216, 1); g.fillEllipse(cx, cy, w + 7, h + 7); const c = mixC(0xe8e2c8, 0xb8d85a, rest * 0.7);
  g.fillStyle(dim(c, 0.16), 1); g.fillEllipse(cx, cy, w, h); g.fillStyle(c, 1); g.fillEllipse(cx - 4 + rock * 0.3, cy - 4, w * 0.82, h * 0.86); g.fillStyle(0xffffff, 0.7); g.fillEllipse(cx - 12, cy - 22, 13, 24);
  for (let i = 0; i < 9; i++) { g.fillStyle(0x7a8a4a, 0.55); g.fillCircle(cx + Math.cos(i * 2.4 + seed) * w * 0.32, cy + Math.sin(i * 2.4 + seed) * h * 0.34, 2 + (i % 3)); }
  if (rest > 0.3) { // Something turns over in there.
    const a = t * (1.5 + rest * 4) + seed; g.fillStyle(0x3a5a1c, 0.2 + rest * 0.35); g.fillEllipse(cx + Math.cos(a) * 9, cy + Math.sin(a) * 15, 26, 36); g.fillStyle(0xffe06a, rest * 0.8); g.fillCircle(cx + Math.cos(a) * 9 - 6, cy + Math.sin(a) * 15 - 6, 3.4); g.fillCircle(cx + Math.cos(a) * 9 + 6, cy + Math.sin(a) * 15 - 6, 3.4);
  }
  if (rest > 0.6) { g.lineStyle(3, 0x1e2216, 1); g.beginPath(); g.moveTo(cx - 22, cy - 10); for (let i = 1; i < 7 * ((rest - 0.6) / 0.4) + 1; i++) g.lineTo(cx - 22 + i * 7, cy - 10 + (i % 2 ? -8 : 5)); g.strokePath(); }
}
/** What is left of one. */
export function shell(g: G, x: number, y: number): void {
  g.fillStyle(0x05080a, 0.4); g.fillEllipse(x, y + 6, 76, 20); g.fillStyle(0x1e2216, 1); g.fillEllipse(x, y - 8, 58, 40); g.fillStyle(0xe8e2c8, 1); g.fillEllipse(x, y - 6, 51, 34); g.fillStyle(0x4a5a24, 1); g.fillEllipse(x, y - 16, 42, 14);
  for (let i = 0; i < 6; i++) { g.fillStyle(0xe8e2c8, 1); g.fillTriangle(x - 26 + i * 9, y - 15, x - 17 + i * 9, y - 15, x - 22 + i * 9, y - 27 - (i % 3) * 5); }
  for (let i = 0; i < 5; i++) { g.fillStyle(0xc8c2a0, 1); g.fillTriangle(x - 44 + i * 21, y + 14, x - 34 + i * 21, y + 11, x - 38 + i * 21, y + 19); }
}

/** A strand of silk between two points, beaded where it catches light. */
export function silk(g: G, a: Pt, b: Pt, w: number, k: number, t: number, color = SILK): void {
  const wob = (1 - k) * 9, pts: Pt[] = []; for (let i = 0; i <= 10; i++) { const q = i / 10; pts.push({ x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q + Math.sin(q * Math.PI) * (3 + Math.sin(t * 21 + i) * wob) }); }
  for (const [ww, c, al] of [[w + 4, 0x141820, 0.75], [w, color, 1]] as const) { g.lineStyle(ww, c, al); g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (const p of pts) g.lineTo(p.x, p.y); g.strokePath(); }
  for (let i = 1; i < 10; i += 2) { g.fillStyle(0xffffff, 0.9); g.fillCircle(pts[i].x, pts[i].y, w * 0.62); }
}

/** Iron links from a to b. */
export function links(g: G, a: Pt, b: Pt, color: number, sag: number, r = 7): void {
  const n = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / (r * 1.7)));
  for (let i = 0; i <= n; i++) { const k = i / n, x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * sag; g.lineStyle(r * 0.75, 0x0e0c10, 1); g.strokeEllipse(x, y, i % 2 ? r * 1.7 : r * 0.9, r * 1.2); g.lineStyle(r * 0.4, color, 1); g.strokeEllipse(x, y, i % 2 ? r * 1.7 : r * 0.9, r * 1.2); }
}
