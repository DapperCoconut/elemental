import type Phaser from 'phaser';
import type { FishDef, RodDef } from '../IslesTypes';
import { dim, lit } from './IsleArt';

type G = Phaser.GameObjects.Graphics;

/** A fish, side on and facing left, centred on (x, y) and about `r` each way. Flapping, when `t` is given. */
export function drawFish(g: G, f: FishDef, x: number, y: number, r: number, t = 0): void {
  const c = f.color, d = dim(c, 0.4), l = lit(c, 0.45), wag = t ? Math.sin(t * 7) * r * 0.12 : 0;
  const eye = (ex: number, ey: number, er = r * 0.11) => { g.fillStyle(0xffffff, 1); g.fillCircle(ex, ey, er); g.fillStyle(0x101018, 1); g.fillCircle(ex - er * 0.25, ey, er * 0.55); };
  const tail = (tx: number, h: number) => { g.fillStyle(f.fin, 1); g.fillTriangle(tx, y, tx + r * 0.42, y - h + wag, tx + r * 0.3, y + wag * 0.5); g.fillTriangle(tx, y, tx + r * 0.42, y + h + wag, tx + r * 0.3, y + wag * 0.5); };
  /** Body, back shade, belly shine, fins, gill and eye: most of them are this with other proportions. */
  const body = (w: number, h: number) => {
    tail(x + w * 0.82, h * 1.05);
    g.fillStyle(f.fin, 1);
    g.fillTriangle(x - w * 0.25, y - h * 0.8, x + w * 0.4, y - h * 0.65, x + w * 0.25, y - h * 1.5);
    g.fillTriangle(x - w * 0.05, y + h * 0.8, x + w * 0.35, y + h * 0.65, x + w * 0.25, y + h * 1.35);
    g.fillStyle(d, 1); g.fillEllipse(x, y, w * 2, h * 2);
    g.fillStyle(c, 1); g.fillEllipse(x - w * 0.02, y + h * 0.14, w * 1.92, h * 1.66);
    g.fillStyle(l, 0.75); g.fillEllipse(x - w * 0.1, y + h * 0.46, w * 1.3, h * 0.7);
    g.lineStyle(Math.max(1, r * 0.05), d, 0.9); g.beginPath(); g.arc(x - w * 0.42, y, h * 0.7, -1, 1); g.strokePath();
    g.fillStyle(f.fin, 0.9); g.fillEllipse(x - w * 0.05, y + h * 0.25, w * 0.42, h * 0.36);
    eye(x - w * 0.66, y - h * 0.16);
  };
  switch (f.shape) {
    case 'slim': body(r * 0.78, r * 0.24); g.lineStyle(Math.max(1, r * 0.06), lit(f.fin, 0.4), 0.9); g.lineBetween(x - r * 0.35, y - r * 0.03, x + r * 0.55, y - r * 0.03); break;
    case 'plain': body(r * 0.72, r * 0.36); g.fillStyle(d, 0.6); for (let i = 0; i < 4; i++) g.fillEllipse(x - r * 0.2 + i * r * 0.2, y - r * 0.12, r * 0.07, r * 0.36); break;
    case 'round':
      body(r * 0.7, r * 0.5); g.lineStyle(Math.max(1, r * 0.04), d, 0.55);
      for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) { g.beginPath(); g.arc(x - r * 0.1 + i * r * 0.2, y - r * 0.12 + k * r * 0.2, r * 0.12, -1.3, 1.3); g.strokePath(); }
      break;
    case 'long': body(r * 0.86, r * 0.25); g.fillStyle(c, 1); g.fillTriangle(x - r * 0.72, y - r * 0.13, x - r * 0.72, y + r * 0.13, x - r * 1.04, y + r * 0.03); g.fillStyle(l, 0.8); for (let i = 0; i < 4; i++) g.fillCircle(x - r * 0.2 + i * r * 0.2, y - r * 0.06, r * 0.035); break;
    case 'eel': {
      const at = (k: number) => ({ x: x - r * 0.9 + k * r * 1.8, y: y + Math.sin(k * 6.5 + (t ? t * 4 : 0)) * r * 0.24 });
      for (const [w, col] of [[0.32, d], [0.22, c]] as const) for (let i = 0; i <= 26; i++) { const p = at(i / 26); g.fillStyle(col, 1); g.fillCircle(p.x, p.y - (col === c ? r * 0.02 : 0), r * w * (1 - (i / 26) * 0.72) * 0.6); }
      g.fillStyle(f.fin, 0.9); for (let i = 4; i < 24; i += 3) { const p = at(i / 26); g.fillTriangle(p.x - r * 0.06, p.y - r * 0.1, p.x + r * 0.06, p.y - r * 0.1, p.x + r * 0.05, p.y - r * 0.24); }
      const h = at(0); eye(h.x - r * 0.03, h.y - r * 0.05, r * 0.08); break;
    }
    case 'ray':
      g.lineStyle(Math.max(1.5, r * 0.08), d, 1); g.lineBetween(x + r * 0.3, y, x + r * 1.05, y + r * 0.12 + wag);
      g.fillStyle(d, 1); g.fillTriangle(x - r * 0.7, y, x + r * 0.35, y - r * 0.72 - wag, x + r * 0.4, y); g.fillTriangle(x - r * 0.7, y, x + r * 0.35, y + r * 0.72 + wag, x + r * 0.4, y);
      g.fillStyle(c, 1); g.fillEllipse(x - r * 0.08, y, r * 1.02, r * 0.62); g.fillStyle(l, 0.6); for (let i = 0; i < 4; i++) g.fillCircle(x - r * 0.1 + i * r * 0.12, y - r * 0.12 + (i % 2) * r * 0.22, r * 0.05);
      eye(x - r * 0.42, y - r * 0.14, r * 0.08); eye(x - r * 0.42, y + r * 0.14, r * 0.08); break;
    case 'crab':
      g.lineStyle(Math.max(1.5, r * 0.09), d, 1);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.lineBetween(x + s * r * 0.35, y + r * 0.1 + i * r * 0.1, x + s * r * (0.8 - i * 0.05), y + r * (0.1 + i * 0.24) + wag * s); }
      for (const s of [-1, 1]) { g.lineBetween(x + s * r * 0.4, y - r * 0.05, x + s * r * 0.7, y - r * 0.4); g.fillStyle(f.fin, 1); g.fillCircle(x + s * r * 0.72, y - r * 0.5, r * 0.2); g.fillStyle(0x24160c, 1); g.fillTriangle(x + s * r * 0.72, y - r * 0.48, x + s * r * 0.6, y - r * 0.74, x + s * r * 0.8, y - r * 0.74); }
      g.fillStyle(d, 1); g.fillEllipse(x, y + r * 0.05, r * 1.1, r * 0.76); g.fillStyle(c, 1); g.fillEllipse(x, y, r * 1.02, r * 0.62); g.fillStyle(l, 0.5); g.fillEllipse(x - r * 0.12, y - r * 0.12, r * 0.5, r * 0.18);
      eye(x - r * 0.18, y - r * 0.32, r * 0.1); eye(x + r * 0.18, y - r * 0.32, r * 0.1); break;
    case 'sword': body(r * 0.74, r * 0.27); g.fillStyle(f.fin, 1); g.fillTriangle(x - r * 0.66, y - r * 0.08, x - r * 0.66, y + r * 0.04, x - r * 1.35, y - r * 0.06); g.fillTriangle(x - r * 0.3, y - r * 0.2, x + r * 0.1, y - r * 0.24, x - r * 0.02, y - r * 0.72); break;
    case 'lure':
      body(r * 0.62, r * 0.48); g.fillStyle(0x140a14, 1); g.fillTriangle(x - r * 0.64, y + r * 0.02, x - r * 0.2, y + r * 0.12, x - r * 0.46, y + r * 0.34); g.fillStyle(0xffffff, 1); for (let i = 0; i < 3; i++) g.fillTriangle(x - r * 0.54 + i * r * 0.11, y + r * 0.05, x - r * 0.47 + i * r * 0.11, y + r * 0.06, x - r * 0.5 + i * r * 0.11, y + r * 0.16);
      g.lineStyle(Math.max(1, r * 0.05), d, 1); g.beginPath(); g.arc(x - r * 0.5, y - r * 0.4, r * 0.36, -2.7, -0.2); g.strokePath();
      g.fillStyle(f.fin, 0.3); g.fillCircle(x - r * 0.84, y - r * 0.5, r * 0.24); g.fillStyle(f.fin, 1); g.fillCircle(x - r * 0.84, y - r * 0.5, r * 0.12); break;
    case 'axolotl':
      tail(x + r * 0.5, r * 0.3); g.fillStyle(d, 1); g.fillEllipse(x + r * 0.15, y + r * 0.08, r * 1.1, r * 0.42); g.fillStyle(c, 1); g.fillEllipse(x + r * 0.15, y + r * 0.04, r * 1.04, r * 0.34);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.lineStyle(Math.max(1.5, r * 0.09), f.fin, 1); g.lineBetween(x - r * 0.35, y + s * r * 0.14, x - r * (0.3 - i * 0.16), y + s * r * (0.62 - i * 0.05) + wag); }
      for (const lx of [-0.05, 0.4]) { g.fillStyle(d, 1); g.fillCircle(x + r * lx, y + r * 0.3, r * 0.1); }
      g.fillStyle(c, 1); g.fillEllipse(x - r * 0.45, y, r * 0.72, r * 0.62); eye(x - r * 0.62, y - r * 0.1, r * 0.07); eye(x - r * 0.3, y - r * 0.1, r * 0.07); g.lineStyle(Math.max(1, r * 0.05), d, 1); g.beginPath(); g.arc(x - r * 0.46, y + r * 0.02, r * 0.14, 0.4, 2.7); g.strokePath(); break;
    case 'comet':
      for (let i = 5; i > 0; i--) { g.fillStyle(f.fin, 0.16); g.fillEllipse(x + r * (0.25 + i * 0.16), y + wag * 0.4, r * 0.7, r * (0.5 - i * 0.07)); }
      body(r * 0.6, r * 0.24); g.fillStyle(0xffffff, 0.9); g.fillCircle(x - r * 0.1, y - r * 0.02, r * 0.07); g.fillCircle(x + r * 0.2, y - r * 0.05, r * 0.05); break;
  }
}

/** A rod leaning across its square, with its reel and a hook on the line. */
export function drawRod(g: G, rod: RodDef, x: number, y: number, r: number): void {
  const x0 = x - r * 0.75, y0 = y + r * 0.8, x1 = x + r * 0.6, y1 = y - r * 0.85, w = Math.max(2, r * 0.13);
  g.lineStyle(w * 1.7, 0x120c08, 0.8); g.lineBetween(x0, y0, x1, y1);
  g.lineStyle(w, rod.color, 1); g.lineBetween(x0, y0, x1, y1);
  g.lineStyle(w * 0.4, lit(rod.color, 0.5), 0.9); g.lineBetween(x0 + w * 0.3, y0 - w, x1, y1);
  g.lineStyle(w * 1.8, 0x5a3a22, 1); g.lineBetween(x0, y0, x0 + (x1 - x0) * 0.26, y0 + (y1 - y0) * 0.26);
  const rx = x0 + (x1 - x0) * 0.33 + r * 0.14, ry = y0 + (y1 - y0) * 0.33 + r * 0.12;
  g.fillStyle(0x2a2a30, 1); g.fillCircle(rx, ry, r * 0.2); g.fillStyle(rod.isle ? 0xffd86a : 0xb0b8c4, 1); g.fillCircle(rx, ry, r * 0.13); g.fillStyle(0x2a2a30, 1); g.fillCircle(rx, ry, r * 0.04);
  if (rod.haul) {
    // Iron bands down the shaft, a chain for a line and a grapple for a hook; the Depths Rod has its lamp lit.
    for (const k of [0.45, 0.62, 0.79]) { const bx = x0 + (x1 - x0) * k, by = y0 + (y1 - y0) * k; g.lineStyle(w * 1.5, rod.haul.rich ? 0xd8b45a : 0x5a5e66, 1); g.lineBetween(bx - w * 0.3, by + w * 0.35, bx + w * 0.3, by - w * 0.35); }
    const hx = x1 + r * 0.08, hy = y + r * 0.3;
    g.lineStyle(Math.max(1, r * 0.05), 0x9aa2ac, 1); for (let i = 0; i < 6; i++) g.strokeEllipse(x1 + (hx - x1) * i / 6, y1 + (hy - y1) * (i + 0.5) / 6, r * (i % 2 ? 0.05 : 0.11), r * 0.17);
    g.lineStyle(Math.max(1.5, r * 0.09), 0xc0c8d2, 1); g.lineBetween(hx, hy, hx, hy + r * 0.3);
    for (const s of [-1, 1]) { g.beginPath(); g.arc(hx + s * r * 0.15, hy + r * 0.26, r * 0.15, s > 0 ? 0.1 : 0, s > 0 ? Math.PI : Math.PI - 0.1); g.strokePath(); }
    if (rod.haul.rich) { g.fillStyle(0x8af0ff, 0.22); g.fillCircle(x1, y1, r * 0.34); g.fillStyle(0x8af0ff, 0.5); g.fillCircle(x1, y1, r * 0.18); g.fillStyle(0xffffff, 1); g.fillCircle(x1, y1, r * 0.09); }
    return;
  }
  g.lineStyle(Math.max(1, r * 0.04), 0xf0f0f0, 0.8); g.lineBetween(x1, y1, x1 + r * 0.12, y + r * 0.2);
  g.lineStyle(Math.max(1.5, r * 0.07), 0xd0d8e0, 1); g.beginPath(); g.arc(x1 + r * 0.03, y + r * 0.26, r * 0.12, -0.3, 2.6); g.strokePath();
}
