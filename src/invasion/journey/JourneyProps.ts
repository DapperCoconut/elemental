import { dim, lit, mixC, mulberry, hashStr, type G } from '../../isles/art/IsleArt';
import { drawNpc } from '../../isles/world/NpcArt';
import type { BlockerDef, DecorDef, ItemKind, NpcLook, Rect, StationKind } from './JourneyTypes';

/**
 * The things a journey puts on an isle: what people left behind (`paintDecor`, baked once), what is
 * still burning (`paintLiveDecor`, every frame), and the machinery you work (`paintStation`,
 * `paintItem`, `paintBarricade`…). All of it in window coordinates.
 */

const WOOD = 0x7a5230, IRON = 0x4a4e58, SOOT = 0x14100e;

function shadow(g: G, x: number, y: number, w: number, h: number, a = 0.32): void {
  g.fillStyle(0x000000, a); g.fillEllipse(x, y, w, h);
}

/** A fallen body in the critter hand: a slumped orb, a hand, closed eyes. */
function body(g: G, x: number, y: number, s: number, c: number, r: () => number): void {
  g.fillStyle(0x3a0a0c, 0.45); g.fillEllipse(x + 3 * s, y + 5 * s, 44 * s, 20 * s);
  g.fillEllipse(x - 16 * s, y + 9 * s, 16 * s, 8 * s);
  g.fillStyle(dim(c, 0.55), 1); g.fillEllipse(x, y, 32 * s, 25 * s);
  g.fillStyle(c, 1); g.fillEllipse(x - 1 * s, y - 1.5 * s, 28 * s, 21 * s);
  g.fillStyle(lit(c, 0.2), 0.6); g.fillEllipse(x - 6 * s, y - 6 * s, 11 * s, 6 * s);
  g.fillStyle(dim(c, 0.3), 1); g.fillCircle(x + 18 * s, y + 5 * s, 4.6 * s); g.fillCircle(x - 17 * s, y + 6 * s, 4.6 * s);
  g.lineStyle(1.8 * s, SOOT, 0.9);
  const ey = y + 1 * s;
  g.lineBetween(x - 9 * s, ey, x - 4 * s, ey + 1); g.lineBetween(x + 3 * s, ey + 1, x + 8 * s, ey);
  g.fillStyle(0x6a1216, 0.8); g.fillCircle(x + (r() - 0.5) * 12 * s, y - 4 * s, 2.6 * s);
}

function rubble(g: G, x: number, y: number, s: number, c: number, r: () => number, n = 9): void {
  shadow(g, x, y + 6 * s, 74 * s, 24 * s);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = r() * 26 * s, q = (6 + r() * 9) * s;
    const px = x + Math.cos(a) * d * 1.25, py = y + Math.sin(a) * d * 0.5;
    const k = mixC(c, 0x201a18, r() * 0.5);
    g.fillStyle(dim(k, 0.5), 1); g.fillRect(px - q / 2 - 1, py - q / 2 - 1, q + 2, q * 0.8 + 3);
    g.fillStyle(k, 1); g.fillRect(px - q / 2, py - q / 2, q, q * 0.75);
    g.fillStyle(lit(k, 0.2), 0.8); g.fillRect(px - q / 2, py - q / 2, q, 2);
  }
}

export function paintDecor(g: G, d: DecorDef): void {
  const { x, y } = d, s = d.s ?? 1, r = mulberry(hashStr(`${d.k}${x},${y}`));
  switch (d.k) {
    case 'bodies': {
      const cs = [0x8a7a5a, 0x5a6a7a, 0x7a5a50, 0x6a7a5a, 0x7a6a86];
      const n = 1 + Math.floor(r() * 2);
      for (let i = 0; i < n; i++) body(g, x + i * 30 * s - 8, y + (i ? 12 * s : 0), s * 0.95, cs[Math.floor(r() * cs.length)], r);
      break;
    }
    case 'rubble': rubble(g, x, y, s * 1.1, 0x6a625c, r, 12); break;
    case 'luggage':
      shadow(g, x, y + 10 * s, 40 * s, 10 * s);
      g.fillStyle(0x3a2416, 1); g.fillRoundedRect(x - 17 * s, y - 12 * s, 34 * s, 24 * s, 4 * s);
      g.fillStyle(0x8a5a34, 1); g.fillRoundedRect(x - 15 * s, y - 10 * s, 30 * s, 20 * s, 3 * s);
      g.fillStyle(0x5a361c, 1); g.fillRect(x - 9 * s, y - 10 * s, 4 * s, 20 * s); g.fillRect(x + 5 * s, y - 10 * s, 4 * s, 20 * s);
      g.lineStyle(2.4 * s, 0x3a2416, 1); g.beginPath(); g.arc(x, y - 12 * s, 6 * s, Math.PI, 0); g.strokePath();
      g.fillStyle(0xe8dcc0, 1); g.fillRect(x + 11 * s, y + 6 * s, 12 * s, 7 * s);
      break;
    case 'cart': {
      shadow(g, x, y + 20 * s, 96 * s, 22 * s);
      g.fillStyle(0x33200f, 1); g.fillRect(x - 40 * s, y - 14 * s, 78 * s, 28 * s);
      for (let i = 0; i < 5; i++) { g.fillStyle(mixC(WOOD, 0x4a3018, r() * 0.7), 1); g.fillRect(x - 38 * s + i * 15 * s, y - 12 * s, 13.5 * s, 24 * s); }
      for (const [wx, wy] of [[-24, 18], [28, 24]] as const) {
        g.lineStyle(4 * s, 0x2a1a0e, 1); g.strokeCircle(x + wx * s, y + wy * s, 12 * s);
        g.lineStyle(2 * s, 0x6a4626, 1);
        for (let k = 0; k < 4; k++) { const a = k * 0.785 + r(); g.lineBetween(x + wx * s - Math.cos(a) * 11 * s, y + wy * s - Math.sin(a) * 11 * s, x + wx * s + Math.cos(a) * 11 * s, y + wy * s + Math.sin(a) * 11 * s); }
      }
      g.lineStyle(5 * s, 0x5a3a1e, 1); g.lineBetween(x + 38 * s, y + 6 * s, x + 66 * s, y + 24 * s);
      break;
    }
    case 'cross':
      g.fillStyle(0x3a3028, 1); g.fillEllipse(x, y + 12 * s, 26 * s, 13 * s);
      g.fillStyle(0x57483a, 1); g.fillEllipse(x, y + 10 * s, 23 * s, 10 * s);
      g.fillStyle(0x2a1a0e, 1); g.fillRect(x - 3 * s, y - 20 * s, 6 * s, 30 * s); g.fillRect(x - 10 * s, y - 13 * s, 20 * s, 6 * s);
      g.fillStyle(WOOD, 1); g.fillRect(x - 1.6 * s, y - 19 * s, 3.4 * s, 28 * s); g.fillRect(x - 9 * s, y - 12 * s, 18 * s, 3.6 * s);
      break;
    case 'lavacrack': {
      for (const [w, c, a] of [[15, 0x1a0c08, 0.75], [8, 0xc8380a, 0.95], [3.4, 0xffb040, 1]] as const) {
        const q = mulberry(hashStr(`${x}${y}`)); let px = x - 44 * s, py = y;
        g.lineStyle(w * s, c, a); g.beginPath(); g.moveTo(px, py);
        for (let i = 0; i < 6; i++) { px += (10 + q() * 9) * s; py += (q() - 0.5) * 26 * s; g.lineTo(px, py); }
        g.strokePath();
      }
      break;
    }
    case 'scorch':
      for (let i = 5; i > 0; i--) { g.fillStyle(SOOT, 0.14); g.fillEllipse(x, y, i * 24 * s, i * 13 * s); }
      for (let i = 0; i < 9; i++) { const a = r() * 6.28; g.lineStyle(3 * s, SOOT, 0.3); g.lineBetween(x + Math.cos(a) * 20 * s, y + Math.sin(a) * 11 * s, x + Math.cos(a) * (50 + r() * 26) * s, y + Math.sin(a) * (26 + r() * 14) * s); }
      break;
    case 'ashdrift':
      for (let i = 0; i < 4; i++) { g.fillStyle(mixC(0x6a6460, 0x2e2a2a, i / 4), 0.85); g.fillEllipse(x + (r() - 0.5) * 34 * s, y + (r() - 0.5) * 12 * s, (64 - i * 9) * s, (24 - i * 3) * s); }
      for (let i = 0; i < 12; i++) { g.fillStyle(r() < 0.3 ? 0xe06a2a : 0xb0a8a0, 0.8); g.fillCircle(x + (r() - 0.5) * 60 * s, y + (r() - 0.5) * 20 * s, 1 + r() * 1.6); }
      break;
    case 'brokencage':
      shadow(g, x, y + 26 * s, 90 * s, 20 * s);
      g.fillStyle(0x24262c, 1); g.fillRect(x - 40 * s, y - 34 * s, 80 * s, 6 * s); g.fillRect(x - 40 * s, y + 22 * s, 80 * s, 7 * s);
      for (let i = 0; i < 8; i++) {
        const bx = x - 36 * s + i * 10.3 * s, bent = i > 2 && i < 6;
        g.lineStyle(3.6 * s, i % 2 ? 0x565a64 : 0x44484f, 1);
        if (bent) { g.lineBetween(bx, y - 30 * s, bx + (i - 4) * 9 * s, y - 6 * s); } else g.lineBetween(bx, y - 30 * s, bx, y + 24 * s);
      }
      break;
    case 'toy': {
      shadow(g, x, y + 7 * s, 20 * s, 7 * s);
      g.fillStyle(0x3a2416, 1); g.fillCircle(x, y, 8 * s); g.fillStyle(0xb8865a, 1); g.fillCircle(x, y - 0.5, 6.8 * s);
      for (const q of [-1, 1]) { g.fillStyle(0xb8865a, 1); g.fillCircle(x + q * 5.5 * s, y - 6 * s, 3 * s); g.fillStyle(SOOT, 1); g.fillCircle(x + q * 2.4 * s, y - 1 * s, 1.1 * s); }
      g.fillStyle(0xc03a3a, 1); g.fillRect(x - 4 * s, y + 5 * s, 8 * s, 2.4 * s);
      break;
    }
    case 'chair':
      shadow(g, x, y + 8 * s, 32 * s, 9 * s);
      g.lineStyle(4 * s, 0x3a2414, 1); g.lineBetween(x - 14 * s, y + 8 * s, x + 6 * s, y - 12 * s); g.lineBetween(x + 6 * s, y - 12 * s, x + 18 * s, y - 2 * s); g.lineBetween(x - 4 * s, y - 2 * s, x + 8 * s, y + 9 * s);
      g.lineStyle(2 * s, 0x8a5e36, 1); g.lineBetween(x - 14 * s, y + 7 * s, x + 6 * s, y - 13 * s); g.lineBetween(x + 6 * s, y - 13 * s, x + 18 * s, y - 3 * s);
      break;
    case 'flagpole':
      shadow(g, x, y + 2, 22 * s, 7 * s);
      g.lineStyle(4 * s, 0x2a1c10, 1); g.lineBetween(x, y, x + 5 * s, y - 62 * s);
      g.fillStyle(0x7a1f1a, 1); g.fillTriangle(x + 5 * s, y - 62 * s, x + 40 * s, y - 52 * s, x + 4 * s, y - 40 * s);
      g.fillStyle(0x4a100e, 1); g.fillTriangle(x + 20 * s, y - 57 * s, x + 40 * s, y - 52 * s, x + 21 * s, y - 47 * s);
      break;
    case 'sandbags':
      shadow(g, x, y + 14 * s, 96 * s, 18 * s);
      for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - (row === 2 ? 1 : 0); i++) {
        const bx = x - 34 * s + i * 23 * s + (row % 2) * 11 * s, by = y + 10 * s - row * 11 * s, c = mixC(0xa8925e, 0x7a6840, r());
        g.fillStyle(dim(c, 0.55), 1); g.fillRoundedRect(bx - 13 * s, by - 7 * s, 26 * s, 14 * s, 6 * s);
        g.fillStyle(c, 1); g.fillRoundedRect(bx - 11.5 * s, by - 6 * s, 23 * s, 11 * s, 5 * s);
        g.fillStyle(lit(c, 0.22), 0.7); g.fillRoundedRect(bx - 9 * s, by - 5 * s, 16 * s, 3 * s, 1.5 * s);
      }
      break;
    case 'wreck':
      shadow(g, x, y + 16 * s, 78 * s, 20 * s);
      g.fillStyle(0x201c1e, 1); g.fillRoundedRect(x - 32 * s, y - 16 * s, 62 * s, 34 * s, 7 * s);
      g.fillStyle(0x6a4a3a, 1); g.fillRoundedRect(x - 29 * s, y - 14 * s, 56 * s, 28 * s, 5 * s);
      g.fillStyle(0x8a5e44, 1); g.fillRect(x - 27 * s, y - 13 * s, 52 * s, 5 * s);
      for (let i = 0; i < 6; i++) { g.fillStyle(0x2a2022, 1); g.fillCircle(x - 24 * s + i * 9.6 * s, y + 9 * s, 1.6 * s); }
      g.fillStyle(SOOT, 1); g.fillCircle(x + 8 * s, y, 9 * s); g.lineStyle(3 * s, 0xb89a5a, 1); g.strokeCircle(x + 8 * s, y, 9 * s);
      g.lineStyle(5 * s, 0x4a3a34, 1); g.lineBetween(x + 26 * s, y - 8 * s, x + 44 * s, y + 12 * s);
      break;
    case 'helmet':
      shadow(g, x, y + 6 * s, 24 * s, 8 * s);
      g.fillStyle(0x22252c, 1); g.fillEllipse(x, y, 24 * s, 17 * s); g.fillStyle(0x7a808c, 1); g.fillEllipse(x, y - 1.5 * s, 20 * s, 13 * s);
      g.fillStyle(0xaab0bc, 0.8); g.fillEllipse(x - 4 * s, y - 4 * s, 7 * s, 4 * s); g.fillStyle(0x8a1f1a, 1); g.fillRect(x - 1.5 * s, y - 8 * s, 3 * s, 12 * s);
      break;
    case 'tents':
      shadow(g, x, y + 4, 84 * s, 16 * s);
      g.fillStyle(0x8a7450, 1); g.fillTriangle(x - 38 * s, y, x, y - 42 * s, x + 38 * s, y); g.fillStyle(0x2a1e14, 1); g.fillTriangle(x - 10 * s, y, x, y - 26 * s, x + 10 * s, y);
      break;
    default: break;
  }
}

/** Fires, smoke and candles. `hi` is the layer over everyone's heads. */
export function paintLiveDecor(g: G, hi: G, d: DecorDef, t: number): void {
  const { x, y } = d, s = d.s ?? 1, q = hashStr(`${x},${y}`) % 100;
  if (d.k === 'fire') {
    g.fillStyle(0xff7a20, 0.1); g.fillCircle(x, y - 8 * s, 56 * s + Math.sin(t * 7 + q) * 4);
    g.fillStyle(0xff9a30, 0.12); g.fillCircle(x, y - 8 * s, 36 * s);
    g.fillStyle(0x1c100c, 1); g.fillEllipse(x, y + 6 * s, 46 * s, 14 * s);
    for (let i = 0; i < 5; i++) {
      const fx = x + (i - 2) * 9 * s, h = (22 + 14 * Math.sin(t * (6 + i) + i * 2 + q)) * s * (i === 2 ? 1.35 : 1);
      g.fillStyle(0xd8420c, 0.95); g.fillTriangle(fx - 9 * s, y + 5 * s, fx + 9 * s, y + 5 * s, fx + Math.sin(t * 9 + i) * 5 * s, y - h);
      g.fillStyle(0xffa62a, 1); g.fillTriangle(fx - 5 * s, y + 5 * s, fx + 5 * s, y + 5 * s, fx + Math.sin(t * 9 + i) * 3 * s, y - h * 0.62);
      g.fillStyle(0xfff0b0, 0.95); g.fillTriangle(fx - 2.4 * s, y + 5 * s, fx + 2.4 * s, y + 5 * s, fx, y - h * 0.3);
    }
    for (let i = 0; i < 3; i++) { const k = (t * 0.7 + i / 3 + q) % 1; hi.fillStyle(0xffb050, 1 - k); hi.fillCircle(x + Math.sin(k * 9 + i * 2) * 13 * s, y - k * 80 * s, 1.8); }
  } else if (d.k === 'smoke') {
    for (let i = 0; i < 6; i++) {
      const k = (t * 0.14 + i / 6 + q / 100) % 1;
      hi.fillStyle(0x2c2626, 0.26 * Math.sin(k * Math.PI)); hi.fillCircle(x + Math.sin(k * 4 + i) * 14 * s + k * 34 * s, y - k * 120 * s, (12 + k * 30) * s);
    }
  } else if (d.k === 'candles') {
    const r = mulberry(q);
    for (let i = 0; i < 8; i++) {
      const cx = x + (r() - 0.5) * 66 * s, cy = y + (r() - 0.5) * 24 * s, h = (8 + r() * 9) * s, on = i < 2;
      g.fillStyle(0x000000, 0.25); g.fillEllipse(cx, cy + 1, 10 * s, 4 * s);
      g.fillStyle(0xe8dcb8, 1); g.fillRect(cx - 3 * s, cy - h, 6 * s, h); g.fillStyle(0xc8b88a, 1); g.fillRect(cx + 1 * s, cy - h, 2 * s, h);
      if (on) flame(g, cx, cy - h, 5 * s, t + i);
    }
  }
}

export function flame(g: G, x: number, y: number, s: number, t: number): void {
  g.fillStyle(0xffb040, 0.16); g.fillCircle(x, y - s, s * 3.4 + Math.sin(t * 8) * s * 0.4);
  const w = Math.sin(t * 11) * s * 0.3;
  g.fillStyle(0xff8a20, 1); g.fillTriangle(x - s * 0.8, y, x + s * 0.8, y, x + w, y - s * 2.6); g.fillCircle(x, y - s * 0.4, s * 0.85);
  g.fillStyle(0xfff2b8, 1); g.fillTriangle(x - s * 0.4, y, x + s * 0.4, y, x + w * 0.6, y - s * 1.5); g.fillCircle(x, y - s * 0.3, s * 0.45);
}

export function wheel(g: G, x: number, y: number, r: number, spokes: number, a: number, c: number): void {
  g.lineStyle(r * 0.5, dim(c, 0.6), 1); g.strokeCircle(x, y, r);
  g.lineStyle(r * 0.28, c, 1); g.strokeCircle(x, y, r);
  for (let i = 0; i < spokes; i++) { const q = a + (i / spokes) * Math.PI * 2; g.lineStyle(r * 0.2, c, 1); g.lineBetween(x, y, x + Math.cos(q) * r, y + Math.sin(q) * r); }
  g.fillStyle(dim(c, 0.4), 1); g.fillCircle(x, y, r * 0.3); g.fillStyle(lit(c, 0.3), 1); g.fillCircle(x - r * 0.06, y - r * 0.06, r * 0.16);
}

/** Something you hold E at. `p` 0–1, `on` = it wants working, `done` = it has been. */
export function paintStation(g: G, kind: StationKind, x: number, y: number, p: number, on: boolean, done: boolean, t: number): void {
  shadow(g, x, y + 14, 44, 13);
  const lamp = (lx: number, ly: number): void => {
    const c = done ? 0x5aff7a : on ? 0xffb030 : 0x5a2a20, f = on && !done ? 0.6 + 0.4 * Math.sin(t * 6) : 1;
    g.fillStyle(c, 0.22 * f); g.fillCircle(lx, ly, 10); g.fillStyle(0x101010, 1); g.fillCircle(lx, ly, 5); g.fillStyle(c, f); g.fillCircle(lx, ly, 3.6);
  };
  switch (kind) {
    case 'damper': case 'valve': {
      const c = kind === 'valve' ? 0xc23a2a : 0xc8963a;
      g.fillStyle(0x1c1a1e, 1); g.fillRect(x - 8, y - 4, 16, 20); g.fillStyle(kind === 'valve' ? 0xb8683a : IRON, 1); g.fillRect(x - 6, y - 4, 12, 18);
      wheel(g, x, y - 12, 15, 5, p * 9 + (done ? 9 : 0), c); lamp(x + 21, y + 4);
      break;
    }
    case 'winch':
      g.fillStyle(0x2a1a0e, 1); g.fillRect(x - 24, y - 14, 7, 30); g.fillRect(x + 17, y - 14, 7, 30);
      g.fillStyle(WOOD, 1); g.fillRect(x - 18, y - 9, 36, 15); g.lineStyle(2.5, 0x9a9ca6, 1);
      for (let i = 0; i < 7; i++) g.lineBetween(x - 15 + i * 5, y - 9, x - 13 + i * 5, y + 6);
      wheel(g, x + 27, y - 2, 13, 4, p * 26, 0x8a8e98); lamp(x - 21, y - 21);
      break;
    case 'pylon': {
      g.lineStyle(4, 0x2a3a3a, 1); g.lineBetween(x - 13, y + 14, x, y - 46); g.lineBetween(x + 13, y + 14, x, y - 46); g.lineBetween(x - 8, y - 6, x + 8, y - 6);
      g.lineStyle(2, 0x6aa89a, 1); g.lineBetween(x - 13, y + 13, x, y - 46); g.lineBetween(x + 13, y + 13, x, y - 46);
      for (let i = 0; i < 3; i++) { g.fillStyle(0xb8863a, 1); g.fillEllipse(x, y - 46 - i * 6, 22 - i * 5, 6); }
      const hot = done || on || p > 0;
      if (hot) {
        g.fillStyle(done ? 0xffe080 : 0xb070ff, 0.2 + 0.1 * Math.sin(t * 10)); g.fillCircle(x, y - 60, 20 + p * 14);
        g.lineStyle(2, done ? 0xfff0b0 : 0xe0b8ff, 0.95);
        for (let i = 0; i < 3; i++) { let ax = x, ay = y - 60; g.beginPath(); g.moveTo(ax, ay); for (let k = 0; k < 4; k++) { ax += (Math.random() - 0.5) * 18; ay += (Math.random() - 0.4) * 15; g.lineTo(ax, ay); } g.strokePath(); }
      }
      g.fillStyle(hot ? 0xffffff : 0x4a4a5a, 1); g.fillCircle(x, y - 60, 5);
      break;
    }
    case 'fuse':
      g.lineStyle(3, 0x2a1c12, 1); g.beginPath(); g.moveTo(x - 60, y + 4); for (let i = 1; i <= 8; i++) g.lineTo(x - 60 + i * 7.6, y + 4 + Math.sin(i * 1.7) * 5); g.strokePath();
      g.fillStyle(0x3a2a1c, 1); g.fillRoundedRect(x - 10, y - 9, 20, 18, 3); g.fillStyle(0x9a6a3a, 1); g.fillRoundedRect(x - 8, y - 7, 16, 14, 2);
      if (on || done) { const sx = done ? x - 50 : x; for (let i = 0; i < 6; i++) { g.fillStyle(i % 2 ? 0xffe080 : 0xff8a30, 1); g.fillCircle(sx + (Math.random() - 0.5) * 18, y - 4 + (Math.random() - 0.5) * 18, 1.8); } }
      break;
    case 'taper':
      g.fillStyle(0x6a5a3a, 1); g.fillEllipse(x, y + 12, 34, 13); g.fillStyle(0xb89a5a, 1); g.fillEllipse(x, y + 9, 30, 11);
      g.fillStyle(0xc8b88a, 1); g.fillRect(x - 8, y - 40, 16, 50); g.fillStyle(0xf2e6c2, 1); g.fillRect(x - 8, y - 40, 10, 50); g.fillEllipse(x, y - 40, 16, 6);
      for (const [dx, h] of [[-8, 16], [5, 24], [0, 10]] as const) { g.fillStyle(0xf8f0d8, 1); g.fillRoundedRect(x + dx, y - 40, 5, h, 2.5); }
      g.lineStyle(2, SOOT, 1); g.lineBetween(x, y - 40, x, y - 47);
      if (done) flame(g, x, y - 45, 9, t); else if (on) { g.lineStyle(2, 0xffb040, 0.5 + 0.4 * Math.sin(t * 5)); g.strokeCircle(x, y - 48, 10); }
      break;
    case 'cannon': paintCannon(g, x, y, done ? 0 : 1, t); break;
    default:
      g.fillStyle(0x201810, 1); g.fillRect(x - 14, y - 16, 28, 30); g.fillStyle(WOOD, 1); g.fillRect(x - 12, y - 14, 24, 26); lamp(x, y - 2);
      break;
  }
}

/** Muzzle north, up the road. `ready` 0–1. */
export function paintCannon(g: G, x: number, y: number, ready: number, t: number): void {
  shadow(g, x, y + 16, 58, 16);
  wheel(g, x - 19, y + 6, 13, 6, 0.3, WOOD); wheel(g, x + 19, y + 6, 13, 6, 0.3, WOOD);
  g.fillStyle(0x3a2616, 1); g.fillRect(x - 12, y - 4, 24, 26); g.fillStyle(WOOD, 1); g.fillRect(x - 9, y - 4, 18, 23);
  g.fillStyle(0x16181c, 1); g.fillRoundedRect(x - 10, y - 38, 20, 48, 6); g.fillStyle(0x4c515c, 1); g.fillRoundedRect(x - 8, y - 37, 16, 46, 5);
  g.fillStyle(0x7c828e, 0.8); g.fillRect(x - 6, y - 35, 4, 40); g.fillStyle(0x16181c, 1); g.fillRect(x - 12, y - 40, 24, 7); g.fillRect(x - 11, y - 14, 22, 4);
  if (ready >= 1) { g.fillStyle(0xffc040, 0.35 + 0.25 * Math.sin(t * 5)); g.fillCircle(x, y + 5, 7); g.fillStyle(0xfff0b0, 1); g.fillCircle(x, y + 5, 2.6); }
}

export function paintItem(g: G, kind: ItemKind, x: number, y: number, t: number, strength = 1, look?: NpcLook): void {
  switch (kind) {
    case 'keg':
      g.fillStyle(0x22140a, 1); g.fillRoundedRect(x - 11, y - 14, 22, 28, 6); g.fillStyle(0x9a4a26, 1); g.fillRoundedRect(x - 9.5, y - 12.5, 19, 25, 5);
      g.fillStyle(0xc8703a, 1); g.fillRect(x - 6, y - 12, 4, 24); g.fillStyle(0x3a3e46, 1); g.fillRect(x - 11, y - 8, 22, 3.4); g.fillRect(x - 11, y + 5, 22, 3.4);
      g.fillStyle(0x1a0c06, 1); g.fillCircle(x + 1, y - 1, 4); g.fillStyle(0xffd060, 1); g.fillTriangle(x - 2, y + 1.6, x + 4, y + 1.6, x + 1, y - 4);
      break;
    case 'shot':
      for (const [dx, dy] of [[-7, 4], [7, 4], [0, -6]] as const) { g.fillStyle(0x0c0e12, 1); g.fillCircle(x + dx, y + dy, 8.4); g.fillStyle(0x444a56, 1); g.fillCircle(x + dx, y + dy, 7); g.fillStyle(0x9aa2b0, 0.9); g.fillCircle(x + dx - 2.4, y + dy - 2.6, 2); }
      break;
    case 'plank':
      for (let i = 0; i < 3; i++) { g.fillStyle(0x2a1a0c, 1); g.fillRect(x - 21, y - 8 + i * 6, 42, 6.4); g.fillStyle(mixC(0xa8763e, 0x7a5028, i / 3), 1); g.fillRect(x - 20, y - 7.4 + i * 6, 40, 4.8); g.fillStyle(0x2a1a0c, 1); g.fillCircle(x - 16, y - 5 + i * 6, 1); g.fillCircle(x + 16, y - 5 + i * 6, 1); }
      break;
    case 'gear': wheel(g, x, y, 12, 6, t * 0.6, 0xc89a4a); for (let i = 0; i < 8; i++) { const a = t * 0.6 + i * 0.785; g.fillStyle(0xc89a4a, 1); g.fillCircle(x + Math.cos(a) * 15, y + Math.sin(a) * 15, 3); } break;
    case 'flame': {
      g.lineStyle(4.5, 0x3a2412, 1); g.lineBetween(x - 7, y + 16, x + 3, y - 4);
      flame(g, x + 4, y - 4, 4 + 5 * strength, t);
      break;
    }
    case 'person':
      if (look) drawNpc(g, look, { x, y: y + 14, t, look: Math.PI / 2, moving: false, cower: true, talking: Math.sin(t) > 0.3 });
      break;
    default: break;
  }
}

export function paintBarricade(g: G, r: Rect, k: number, t: number): void {
  const tall = r.h > r.w, q = mulberry(hashStr(`${r.x}${r.y}`));
  if (k <= 0) { // Splinters.
    for (let i = 0; i < 9; i++) { g.fillStyle(mixC(WOOD, 0x3a2412, q()), 0.9); g.fillRect(r.x + q() * r.w, r.y + q() * r.h, 5 + q() * 13, 3); }
    g.lineStyle(1.5, 0xffb060, 0.25 + 0.15 * Math.sin(t * 4)); g.strokeRoundedRect(r.x, r.y, r.w, r.h, 4);
    return;
  }
  const len = tall ? r.h : r.w, n = Math.max(2, Math.round(len / 30));
  shadow(g, r.x + r.w / 2, r.y + r.h + 3, r.w + 12, tall ? 16 : 12);
  const plank = (x: number, y: number, w: number, h: number): void => {
    const c = mixC(0x9a6c3c, 0x5e3e20, q() * 0.8 + (1 - k) * 0.2);
    g.fillStyle(0x24160a, 1); g.fillRect(x - 1.2, y - 1.2, w + 2.4, h + 2.4); g.fillStyle(c, 1); g.fillRect(x, y, w, h); g.fillStyle(lit(c, 0.2), 0.8); g.fillRect(x, y, tall ? 2 : w, tall ? h : 2);
  };
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n * len;
    g.lineStyle(6, 0x24160a, 1);
    const cx = tall ? r.x + r.w / 2 : r.x + u, cy = tall ? r.y + u : r.y + r.h / 2;
    g.lineBetween(cx - 10, cy + 13, cx + 7, cy - 17); g.lineBetween(cx + 10, cy + 13, cx - 7, cy - 17);
    g.lineStyle(3.4, 0x84592e, 1); g.lineBetween(cx - 10, cy + 13, cx + 7, cy - 17); g.lineBetween(cx + 10, cy + 13, cx - 7, cy - 17);
    // Boards go missing as it is chewed.
    if (q() < k + 0.12) { if (tall) plank(r.x + 1, r.y + (i / n) * len, 7, len / n); else plank(r.x + (i / n) * len, r.y + 1, len / n, 7); }
    if (q() < k * 1.1) { if (tall) plank(r.x + r.w - 8, r.y + (i / n) * len, 7, len / n); else plank(r.x + (i / n) * len, r.y + r.h - 8, len / n, 7); }
  }
  if (k < 0.99) {
    const w = 34, x = r.x + r.w / 2 - w / 2, y = r.y - (tall ? 8 : 20);
    g.fillStyle(0x000000, 0.7); g.fillRect(x - 1, y - 1, w + 2, 6); g.fillStyle(k > 0.4 ? 0xd8a850 : 0xe0482a, 1); g.fillRect(x, y, w * k, 4);
  }
}

export function paintBlocker(g: G, b: BlockerDef, t: number): void {
  const { x, y, w, h } = b.rect;
  if (b.kind === 'gate') {
    const tall = h > w;
    g.fillStyle(0x0c0c10, 0.5); g.fillRect(x - 4, y + h - 2, w + 8, 10);
    g.fillStyle(0x17181c, 1); g.fillRect(x - 5, y - 26, 10, h + 30); g.fillRect(x + w - 5, y - 26, 10, h + 30);
    g.fillStyle(0x5a5e68, 1); g.fillRect(x - 3, y - 24, 5, h + 26); g.fillRect(x + w - 3, y - 24, 5, h + 26);
    if (tall) {
      for (let i = 0; i <= h / 13; i++) { g.lineStyle(4, 0x1a1b20, 1); g.lineBetween(x, y - 20 + i * 13, x + w, y - 20 + i * 13); g.lineStyle(2, 0x6a6e78, 1); g.lineBetween(x, y - 21 + i * 13, x + w, y - 21 + i * 13); }
    } else {
      for (let i = 1; i < w / 13; i++) { g.lineStyle(5, 0x1a1b20, 1); g.lineBetween(x + i * 13, y - 24, x + i * 13, y + h); g.lineStyle(2.4, 0x6a6e78, 1); g.lineBetween(x + i * 13 - 1, y - 24, x + i * 13 - 1, y + h); g.fillStyle(0x6a6e78, 1); g.fillTriangle(x + i * 13 - 4, y - 23, x + i * 13 + 3, y - 23, x + i * 13 - 0.5, y - 32); }
      g.fillStyle(0x1a1b20, 1); g.fillRect(x, y - 14, w, 6); g.fillRect(x, y + h - 9, w, 6);
    }
    g.fillStyle(0x7a1f16, 1); g.fillCircle(x + w / 2, y + h / 2 - 6, 9); g.fillStyle(0xff5a3a, 0.6 + 0.3 * Math.sin(t * 4)); g.fillCircle(x + w / 2, y + h / 2 - 6, 4.5);
  } else if (b.kind === 'rubble') {
    const r = mulberry(hashStr(b.id));
    for (let i = 0; i < 6; i++) rubble(g, x + w * (0.2 + r() * 0.6), y + h * ((i + 0.5) / 6), 1.1, 0x5a5058, r, 8);
  } else if (b.kind === 'lava') {
    g.fillStyle(0x2a0e06, 1); g.fillRoundedRect(x - 5, y - 5, w + 10, h + 10, 14); g.fillStyle(0xd8440c, 1); g.fillRoundedRect(x, y, w, h, 12);
    g.fillStyle(0xffa030, 0.8); g.fillRoundedRect(x + 8, y + 6, w - 16, h - 12, 9);
  } else { g.fillStyle(0x06060a, 1); g.fillRoundedRect(x, y, w, h, 6); }
}

export function paintCrate(g: G, x: number, y: number, open: boolean, t: number): void {
  shadow(g, x, y + 12, 38, 11);
  g.fillStyle(0x2a1a10, 1); g.fillRoundedRect(x - 17, y - 13, 34, 26, 3); g.fillStyle(open ? 0x5a4634 : 0xd8ccb0, 1); g.fillRoundedRect(x - 15, y - 11, 30, 22, 2);
  if (open) { g.fillStyle(0x1a120c, 1); g.fillRect(x - 12, y - 8, 24, 14); g.fillStyle(0xd8ccb0, 1); g.fillRect(x - 18, y - 21, 34, 7); return; }
  g.fillStyle(0xb02a26, 1); g.fillRect(x - 3, y - 8, 6, 16); g.fillRect(x - 8, y - 3, 16, 6);
  g.lineStyle(2, 0xff8a7a, 0.35 + 0.3 * Math.sin(t * 3)); g.strokeRoundedRect(x - 19, y - 15, 38, 30, 4);
}

export function paintNote(g: G, x: number, y: number, t: number): void {
  const b = Math.sin(t * 2.4 + x) * 1.4;
  g.fillStyle(0xffe9a8, 0.12 + 0.06 * Math.sin(t * 3)); g.fillCircle(x, y, 17);
  g.fillStyle(0x3a2a18, 1); g.fillRect(x - 7.6, y - 9 + b, 15, 18); g.fillStyle(0xf0e2bc, 1); g.fillRect(x - 6.4, y - 8 + b, 13, 16);
  g.lineStyle(1, 0x7a6644, 1); for (let i = 0; i < 4; i++) g.lineBetween(x - 4, y - 4.5 + i * 3.4 + b, x + (i === 3 ? 1 : 4), y - 4.5 + i * 3.4 + b);
}

/** The wagon you put your shoulder to. */
export function paintWagon(g: G, x: number, y: number, roll: number, t: number): void {
  shadow(g, x, y + 24, 92, 24);
  for (const q of [-1, 1]) { wheel(g, x + q * 34, y + 14, 15, 8, roll * 0.07, 0x9a6a3a); wheel(g, x + q * 34, y - 14, 12, 8, roll * 0.07, 0x7a5230); }
  g.fillStyle(0x2a180c, 1); g.fillRoundedRect(x - 31, y - 34, 62, 58, 5); g.fillStyle(0x8a5e34, 1); g.fillRoundedRect(x - 28, y - 31, 56, 52, 4);
  for (let i = 0; i < 4; i++) { g.fillStyle(0x5a3a1e, 1); g.fillRect(x - 28, y - 20 + i * 11, 56, 1.6); }
  const cs = [0xe0b48a, 0xa87a58, 0xc89a78, 0x8a6048, 0xd8a888, 0xb08a68];
  for (let i = 0; i < 6; i++) {
    const kx = x - 17 + (i % 3) * 17, ky = y - 18 + Math.floor(i / 3) * 20 + Math.sin(t * 4 + i * 1.3) * 1.4;
    g.fillStyle(0x2a180c, 1); g.fillCircle(kx, ky, 8.4); g.fillStyle(cs[i], 1); g.fillCircle(kx, ky, 7.2); g.fillStyle([0xb04a3a, 0x3a6a8a, 0x5a7a3a][i % 3], 1); g.fillEllipse(kx, ky - 5.4, 12, 5);
    for (const e of [-1, 1]) { g.fillStyle(0xffffff, 1); g.fillCircle(kx + e * 2.8, ky + 0.6, 2.1); g.fillStyle(0x101010, 1); g.fillCircle(kx + e * 2.8, ky + 1, 1.1); }
  }
  g.lineStyle(3, 0x3a2412, 1); g.lineBetween(x + 28, y - 30, x + 28, y - 48); flame(g, x + 28, y - 48, 4.6, t);
}
