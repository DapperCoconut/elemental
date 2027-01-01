import Phaser from 'phaser';
import { TAU } from './ElementVisuals';
import { EMO, EmotionColorFn, TroopKind, drawTroop, jitter } from './EmotionVisuals';

/** Art for Emotion's five upgrades: the soldiers' specials, the forcefield, Total Despair and the fallen. */

type G = Phaser.GameObjects.Graphics;

// ── Commandeering (Click+) ────────────────────────────────────────────────

/** A knight spinning: the blade is a bright ring with three cutting edges chasing round it. */
export function drawWhirl(g: G, x: number, y: number, r: number, t: number, side: number): void {
  g.fillStyle(EMO.steel, 0.1);
  g.fillCircle(x, y, r);
  g.lineStyle(1.4, side, 0.55);
  g.strokeCircle(x, y, r);
  for (let i = 0; i < 3; i++) {
    const a = t * 17 + (i / 3) * TAU;
    for (let k = 0; k < 4; k++) {
      g.lineStyle(5 - k, k ? EMO.steel : 0xffffff, 0.75 - k * 0.17);
      g.beginPath();
      g.arc(x, y, r - 3 - k * 0.8, a - 0.34 * (k + 1), a - 0.34 * k);
      g.strokePath();
    }
  }
}

/** The barbarian's axe in the air, turning over as it goes. */
export function drawThrownAxe(g: G, tint: EmotionColorFn, x: number, y: number, spin: number, scale = 1): void {
  g.fillStyle(0x000000, 0.25);
  g.fillEllipse(x, y + 24 * scale, 40 * scale, 10 * scale);
  for (let i = 1; i <= 3; i++) {
    g.lineStyle(5 - i, 0xffffff, 0.4 - i * 0.1);
    for (const o of [0, Math.PI]) {
      g.beginPath();
      g.arc(x, y, 20 * scale, spin + o - 0.35 * i, spin + o - 0.35 * (i - 1));
      g.strokePath();
    }
  }
  const c = Math.cos(spin), s = Math.sin(spin);
  const P = (a: number, b: number) => ({ x: x + (a * c - b * s) * scale, y: y + (a * s + b * c) * scale });
  const line = (w: number, col: number): void => {
    const p = P(-20, 0), q = P(18, 0);
    g.lineStyle(w * scale, col, 1);
    g.lineBetween(p.x, p.y, q.x, q.y);
  };
  line(7, 0x1a1008);
  line(4, tint(EMO.timber));
  for (const f of [-1, 1]) {
    const blade = (k: number) => [P(7 - k, 0), P(4 - k, f * (15 + k)), P(12, f * (20 + k)), P(21 + k, f * (15 + k)), P(17 + k, 0)];
    g.fillStyle(0x14181e, 1);
    g.fillPoints(blade(1.8), true);
    g.fillStyle(tint(EMO.iron), 1);
    g.fillPoints(blade(0), true);
    const e = blade(-1);
    g.lineStyle(2 * scale, 0xffffff, 0.8);
    g.strokePoints([e[1], e[2], e[3]], false, false);
  }
}

/** The paladin mending the soldiers round it: green light on the floor, and crosses going up. */
export function drawMendAura(g: G, x: number, y: number, r: number, t: number, left: number): void {
  const a = Math.min(1, left * 5);
  const pulse = (t * 1.1) % 1;
  g.fillStyle(EMO.mend, 0.09 * a);
  g.fillCircle(x, y, r);
  g.lineStyle(2.2, EMO.mend, 0.55 * a);
  g.strokeCircle(x, y, r);
  g.lineStyle(3 * (1 - pulse) + 0.5, 0xffffff, 0.5 * (1 - pulse) * a);
  g.strokeCircle(x, y, r * pulse);
  for (let i = 0; i < 9; i++) {
    const k = (t * 0.7 + jitter(3, i)) % 1;
    const an = jitter(7, i) * TAU, d = Math.sqrt(jitter(11, i)) * r * 0.92;
    const px = x + Math.cos(an) * d, py = y + Math.sin(an) * d - k * 26;
    const s = 2 + jitter(5, i) * 1.6;
    g.fillStyle(i % 2 ? EMO.mend : 0xffffff, a * Math.sin(k * Math.PI));
    g.fillRect(px - s * 1.6, py - s * 0.5, s * 3.2, s);
    g.fillRect(px - s * 0.5, py - s * 1.6, s, s * 3.2);
  }
}

/** Where a meteor will land, and the meteor itself on the way in. `k` is 0–1 through the fall. */
export function drawMeteor(ground: G, air: G, x: number, y: number, r: number, k: number, t: number, seed: number): void {
  ground.fillStyle(EMO.emberDeep, 0.12 + 0.2 * k);
  ground.fillCircle(x, y, r);
  ground.fillStyle(EMO.ember, 0.25);
  ground.fillCircle(x, y, r * k);
  ground.lineStyle(2, EMO.ember, 0.85);
  ground.strokeCircle(x, y, r);
  if (k < 0.35) return;
  const u = (k - 0.35) / 0.65;
  const h = (1 - u) * 420;
  const mx = x + h * 0.45, my = y - h;
  for (let i = 7; i >= 1; i--) {
    const w = Math.sin(t * 30 + i * 2 + seed) * 2.5;
    air.fillStyle(i % 2 ? EMO.ember : EMO.emberDeep, 0.55 - i * 0.06);
    air.fillCircle(mx + i * 7 + w, my - i * 15, 14 - i * 1.5);
  }
  air.fillStyle(0x2a100a, 1);
  air.fillCircle(mx, my, 13);
  air.fillStyle(EMO.emberDeep, 1);
  air.fillCircle(mx - 1, my + 1, 10.5);
  air.fillStyle(EMO.ember, 1);
  for (let i = 0; i < 4; i++) air.fillCircle(mx + (jitter(seed, i) - 0.5) * 14, my + (jitter(seed, i + 9) - 0.5) * 14, 2.6);
  air.fillStyle(EMO.joyCore, 0.9);
  air.fillEllipse(mx - 3, my + 6, 10, 5);
}

/** Under a soldier's health: a gold chevron when its special is ready, filling while it is not. */
export function drawSpecialPip(g: G, x: number, y: number, k: number): void {
  const at = (s: number) => [{ x, y: y - s }, { x: x + s, y }, { x, y: y + s }, { x: x - s, y }];
  g.fillStyle(0x000000, 0.75);
  g.fillPoints(at(4.6), true);
  g.fillStyle(k >= 1 ? EMO.joy : 0x77705a, 1);
  g.fillPoints(at(k >= 1 ? 3.2 : 0.8 + 2 * k), true);
}

// ── Militarize (E+) ───────────────────────────────────────────────────────

/** The paladin's forcefield: a dome of gold panels that thins and cracks as it is spent. */
export function drawForcefield(g: G, x: number, y: number, r: number, k: number, t: number, hitAgo: number): void {
  const flash = Math.max(0, 1 - hitAgo / 220);
  const a = 0.35 + 0.65 * k;
  g.fillStyle(EMO.ward, (0.05 + 0.06 * k + 0.16 * flash));
  g.fillCircle(x, y, r);
  g.lineStyle(2 + flash * 2, EMO.ward, 0.6 * a + 0.4 * flash);
  g.strokeCircle(x, y, r);
  g.lineStyle(1, 0xffffff, 0.35 * a);
  g.beginPath();
  g.arc(x, y, r - 4, Math.PI * 1.15, Math.PI * 1.6);
  g.strokePath();
  // Panels: six ribs bowed round the dome, turning slowly.
  for (let i = 0; i < 6; i++) {
    const u = ((i / 6 + t * 0.045) % 1) * 2 - 1;
    g.lineStyle(1, EMO.ward, (0.12 + 0.12 * flash) * a);
    g.strokeEllipse(x, y, Math.abs(u) * r * 2, r * 2);
  }
  if (k < 0.6) {
    const n = Math.ceil((0.6 - k) * 12);
    for (let i = 0; i < n; i++) {
      const a0 = jitter(17, i) * TAU;
      const p0 = { x: x + Math.cos(a0) * r, y: y + Math.sin(a0) * r };
      const p1 = { x: x + Math.cos(a0 + 0.14) * r * 0.86, y: y + Math.sin(a0 + 0.14) * r * 0.86 };
      const p2 = { x: x + Math.cos(a0 - 0.05) * r * 0.72, y: y + Math.sin(a0 - 0.05) * r * 0.72 };
      g.lineStyle(1.6, 0xffffff, 0.75);
      g.lineBetween(p0.x, p0.y, p1.x, p1.y);
      g.lineBetween(p1.x, p1.y, p2.x, p2.y);
    }
  }
}

// ── Total Despair (R+) ────────────────────────────────────────────────────

/** Over somebody in Total Despair: a broken heart, and black weather going round them. */
export function drawDespair(g: G, x: number, y: number, r: number, t: number): void {
  for (let i = 0; i < 7; i++) {
    const a = t * 2.6 + (i / 7) * TAU;
    g.fillStyle(i % 2 ? EMO.gloomDeep : 0x0c1020, 0.55);
    g.fillEllipse(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 0.75 + r * 0.2, r * 0.8, r * 0.42);
  }
  const hy = y - r * 2.1 + Math.sin(t * 3) * 1.5;
  const gap = 1.8 + Math.sin(t * 5) * 0.8;
  for (const sd of [-1, 1]) {
    const hx = x + sd * gap;
    for (const [grow, col] of [[1.4, 0x0c1020], [0, EMO.gloom]] as [number, number][]) {
      g.fillStyle(col, 1);
      g.fillCircle(hx + sd * 4, hy - 2, 4.4 + grow);
      g.fillTriangle(hx - sd * grow, hy - 5 - grow, hx + sd * (8.2 + grow), hy, hx - sd * grow, hy + 9 + grow);
    }
  }
  g.lineStyle(1.4, 0xdcebff, 0.9);
  g.lineBetween(x + 1, hy - 5, x - 2, hy - 1);
  g.lineBetween(x - 2, hy - 1, x + 2, hy + 3);
  g.lineBetween(x + 2, hy + 3, x, hy + 8);
}

/** What the despairing throw at their own side: a black tear with a cold heart. */
export function drawSorrow(g: G, x: number, y: number, ang: number, t: number): void {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  for (let i = 5; i >= 1; i--) {
    g.fillStyle(i % 2 ? EMO.gloom : EMO.gloomDeep, 0.6 - i * 0.09);
    g.fillCircle(x - ca * i * 7, y - sa * i * 7 + Math.sin(t * 20 + i) * 1.5, 7 - i);
  }
  g.fillStyle(0x0c1020, 1);
  g.fillCircle(x, y, 8);
  g.fillStyle(EMO.gloom, 1);
  g.fillCircle(x, y, 5.8);
  g.fillStyle(0xdcebff, 1);
  g.fillCircle(x + ca * 2, y + sa * 2, 2.4);
}

// ── Undying Loyalty (F+) ──────────────────────────────────────────────────

/** A soldier that will not stay down: its armour on the floor under a ring of yellow that runs out. `k` is 0–1 to its return. */
export function drawFallen(g: G, tint: EmotionColorFn, kind: TroopKind, x: number, y: number, r: number, side: number, k: number, t: number): void {
  g.fillStyle(0x000000, 0.3);
  g.fillEllipse(x, y + r * 0.6, r * 2.6, r);
  g.fillStyle(EMO.joy, 0.1 + 0.08 * Math.sin(t * 7));
  g.fillEllipse(x, y + r * 0.5, r * 3, r * 1.4);
  g.lineStyle(2.4, EMO.joy, 0.95);
  g.beginPath();
  g.arc(x, y + r * 0.4, r * 1.45, -Math.PI / 2, -Math.PI / 2 + TAU * k);
  g.strokePath();
  // It lies there, dimmed, twitching as it comes back.
  drawTroop(g, tint, kind, x, y + r * 0.45, side, {
    ang: Math.PI / 2, march: 0, swing: 0, birth: 0.35 + 0.15 * k, alpha: 0.42 + 0.3 * k + 0.08 * Math.sin(t * 16), t,
  });
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.9 + i / 4) % 1;
    g.fillStyle(EMO.joyCore, (1 - u) * 0.9);
    g.fillCircle(x + Math.sin(i * 2.2 + t) * r * 0.9, y + r * 0.4 - u * r * 2.6, 1.8 * (1 - u) + 0.4);
  }
}

/** One credit: a gold coin with a sword struck on it. */
export function drawCredit(g: G, x: number, y: number, r: number, lit: boolean): void {
  g.fillStyle(0x1a1206, 1);
  g.fillCircle(x, y, r + 1.2);
  g.fillStyle(lit ? EMO.gold : 0x4a4436, 1);
  g.fillCircle(x, y, r);
  g.lineStyle(1, lit ? 0xfff2b8 : 0x6a6250, 0.9);
  g.strokeCircle(x, y, r * 0.74);
  g.lineStyle(Math.max(1, r * 0.26), lit ? EMO.goldDeep : 0x2e2a20, 1);
  g.lineBetween(x, y - r * 0.5, x, y + r * 0.5);
  g.lineBetween(x - r * 0.3, y + r * 0.12, x + r * 0.3, y + r * 0.12);
}

