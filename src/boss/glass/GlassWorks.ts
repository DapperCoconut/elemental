import { drawShard, GL, MOSAIC } from '../../elements/kits/GlassVisuals';
import { darken, lighten, mix } from '../../ui';
import { CRACK_BACK, CRACK_HOLD, beamAt, bladeAt, paneAt, splinterAt, type Ground, type Hazard, type Pane } from './GlassMove';
import { GOLD, LEAD, cracks, edge, hash, poly, pool, splinter, type G, type Pt } from './GlassTiles';

/** Everything on a course that moves, drawn every frame: panes, blades, light, splinters, the lantern and the way out. */

const TINT = { pane: 0x4fb3e8, crack: 0xf2a24a, bounce: 0x5fe8b0 };

/** `up` 0–1: how far it has come out of the floor. */
export function drawPane(g: G, p: Pane, ground: Ground, t: number, up = 1): void {
  if (p.kind === 'slab' || p.kind === 'floor' || up <= 0) return;
  const at = paneAt(p, t), w = p.w, land = ground.landed.get(p), since = land === undefined ? 99 : t - land;
  let x = at.x, y = at.y + (1 - up) * 46, a = up, tilt = 0;
  if (p.glide) {
    // The wire it runs along.
    const { dx, dy } = p.glide; g.lineStyle(2, LEAD, 0.55 * a); g.lineBetween(p.x + w / 2, p.y + 6, p.x + w / 2 + dx, p.y + 6 + dy); g.fillStyle(GOLD, 0.8 * a); g.fillCircle(p.x + w / 2, p.y + 6, 3); g.fillCircle(p.x + w / 2 + dx, p.y + 6 + dy, 3);
  }
  if (p.kind === 'crack' && since < CRACK_BACK) {
    if (since < CRACK_HOLD) { const k = since / CRACK_HOLD; x += Math.sin(t * 90) * 2.2 * k; y += k * 3; }
    else {
      const f = since - CRACK_HOLD, back = Math.max(0, (since - CRACK_BACK + 0.5) / 0.5);
      if (f < 0.8) for (let i = 0; i < 7; i++) splinter(g, x + ((i + 0.5) * w) / 7 + (hash(i) - 0.5) * 40 * f, y + 4 + f * f * 620 * (0.7 + hash(i + 4) * 0.5), hash(i + 2) * 6 + f * 7, w / 5, lighten(TINT.crack, 0.2), 1 - f / 0.8);
      if (back <= 0) { g.lineStyle(1.2, TINT.crack, 0.28 * a); g.strokeRoundedRect(x, y, w, 11, 4); return; }
      a *= back * 0.6;
    }
  }
  if (p.kind === 'bounce' && since < 0.45) tilt = Math.sin((since / 0.45) * Math.PI * 3) * (1 - since / 0.45) * 7;
  const c = TINT[p.kind];
  g.fillStyle(c, 0.12 * a); g.fillEllipse(x + w / 2, y + 12, w * 1.1, 26);
  if (p.kind === 'bounce') {
    // Tempered: a bow of thick glass on two gold feet.
    g.fillStyle(LEAD, a); g.fillRect(x + 6, y + 8, 8, 18); g.fillRect(x + w - 14, y + 8, 8, 18); g.fillStyle(GOLD, a); g.fillRect(x + 8, y + 9, 4, 15); g.fillRect(x + w - 12, y + 9, 4, 15);
    const bow: Pt[] = []; for (let i = 0; i <= 10; i++) { const u = i / 10; bow.push([x - 3 + (w + 6) * u, y + tilt * Math.sin(u * Math.PI)]); } for (let i = 10; i >= 0; i--) { const u = i / 10; bow.push([x - 3 + (w + 6) * u, y + 9 + 7 * Math.sin(u * Math.PI) + tilt * Math.sin(u * Math.PI)]); }
    g.fillStyle(c, 0.92 * a); poly(g, bow); g.lineStyle(2, LEAD, a); edge(g, bow); g.fillStyle(0xffffff, 0.85 * a); g.fillRect(x + 4, y + 1 + tilt * 0.6, w - 8, 2);
    for (let i = 0; i < 2; i++) { const u = (t * 1.1 + i / 2) % 1, q = y - 8 - u * 26; g.lineStyle(2.4, lighten(c, 0.4), (1 - u) * 0.8 * a); g.lineBetween(x + w / 2 - 9, q + 6, x + w / 2, q); g.lineBetween(x + w / 2, q, x + w / 2 + 9, q + 6); }
    return;
  }
  const n = Math.max(2, Math.round(w / 32));
  g.fillStyle(LEAD, a); g.fillRoundedRect(x - 2, y - 2, w + 4, 16, 4);
  for (let i = 0; i < n; i++) {
    const x0 = x + (w * i) / n, x1 = x + (w * (i + 1)) / n, s = i ? 4 : 0, e = i < n - 1 ? 4 : 0, k = 0.5 + 0.5 * Math.sin(t * 1.4 + i * 1.9 + p.x), col = mix(p.kind === 'crack' ? mix(c, 0xe8504a, hash(i + p.x) * 0.5) : mix(c, MOSAIC[(i + Math.round(p.x)) % MOSAIC.length], 0.42), 0xffffff, k * 0.2);
    const o: Pt[] = [[x0 + s + 0.8, y], [x1 + e - 0.8, y], [x1 - e - 0.8, y + 12], [x0 - s + 0.8, y + 12]]; g.fillStyle(col, 0.94 * a); poly(g, o); g.fillStyle(0xffffff, (0.2 + k * 0.2) * a); poly(g, [o[0], o[1], [x1 + e * 0.4 - 1, y + 4], [x0 + s * 0.4 + 1, y + 4]]);
  }
  g.fillStyle(0xffffff, 0.9 * a); g.fillRect(x + 2, y - 0.5, w - 4, 2);
  if (p.kind === 'crack') { const k = since < CRACK_HOLD ? 0.5 + since / CRACK_HOLD : 0.5; cracks(g, x + w * 0.34, y + 6, 4 + k * 16, 4, p.x, 0.8 + k, 0xffffff, 0.9 * a); cracks(g, x + w * 0.72, y + 6, 3 + k * 14, 4, p.x + 5, 0.8 + k, 0xffffff, 0.8 * a); }
}

function blade(g: G, x: number, y: number, r: number, t: number): void {
  pool(g, x, y, r * 1.5, r * 1.5, 0xff8a70, 0.16);
  for (let i = 0; i < 3; i++) { g.lineStyle(2, 0xffffff, 0.22 - i * 0.06); g.beginPath(); g.arc(x, y, r - 1 - i * 3, t * 9 + i * 2, t * 9 + i * 2 + 1.5); g.strokePath(); }
  const n = 7, spin = t * 9;
  for (let i = 0; i < n; i++) {
    const a = spin + (i / n) * Math.PI * 2, b = a + 0.62, o: Pt[] = [[x + Math.cos(a) * r * 1.08, y + Math.sin(a) * r * 1.08], [x + Math.cos(b) * r * 0.62, y + Math.sin(b) * r * 0.62], [x + Math.cos(b + 0.5) * r * 0.24, y + Math.sin(b + 0.5) * r * 0.24], [x + Math.cos(a - 0.12) * r * 0.42, y + Math.sin(a - 0.12) * r * 0.42]];
    g.fillStyle(mix(0xe8504a, 0xffe0d8, (i % 2) * 0.45), 1); poly(g, o); g.lineStyle(1.6, LEAD, 1); edge(g, o); g.lineStyle(1.4, 0xffffff, 0.95); g.lineBetween(o[0][0], o[0][1], o[1][0], o[1][1]);
  }
  g.fillStyle(LEAD, 1); g.fillCircle(x, y, r * 0.34); g.fillStyle(GOLD, 1); g.fillCircle(x, y, r * 0.26); g.fillStyle(0xffffff, 0.8); g.fillCircle(x - r * 0.08, y - r * 0.08, r * 0.08);
}

const BOW = [0xe8504a, 0xf2b33d, 0x6fcf6a, 0x4fb3e8, 0xa86fe0];

/** Light with the colours falling out of its sides. */
export function ray(g: G, x: number, y: number, a: number, len: number, w: number, t: number, k = 1): void {
  const c = Math.cos(a), s = Math.sin(a), ex = x + c * len, ey = y + s * len, W = w * (1 + Math.sin(t * 40) * 0.08);
  g.lineStyle(W * 3.4, 0xfff0d0, 0.14 * k); g.lineBetween(x, y, ex, ey);
  BOW.forEach((col, i) => { const o = ((i - 2) / 2) * W * 0.85; g.lineStyle(W * 0.42, col, 0.75 * k); g.lineBetween(x - s * o * 0.4, y + c * o * 0.4, ex - s * o, ey + c * o); });
  g.lineStyle(W * 0.72, 0xffffff, 0.96 * k); g.lineBetween(x, y, ex, ey);
  pool(g, ex, ey, W * 2.2, W * 2.2, 0xffffff, 0.5 * k);
}

export function drawHazard(g: G, h: Hazard, t: number, a = 1): void {
  switch (h.kind) {
    case 'blade': {
      const p = bladeAt(h, t); g.lineStyle(2, LEAD, 0.5);
      if (h.orbit) { g.strokeCircle(h.x, h.y, h.orbit); g.lineStyle(3, LEAD, 0.9); g.lineBetween(h.x, h.y, p.x, p.y); g.fillStyle(GOLD, 1); g.fillCircle(h.x, h.y, 5); g.lineStyle(1.5, LEAD, 1); g.strokeCircle(h.x, h.y, 5); }
      else if (h.glide) { g.lineBetween(h.x, h.y, h.x + h.glide.dx, h.y + h.glide.dy); g.fillStyle(GOLD, 0.9); g.fillCircle(h.x, h.y, 3); g.fillCircle(h.x + h.glide.dx, h.y + h.glide.dy, 3); }
      blade(g, p.x, p.y, h.r, t); break;
    }
    case 'beam': {
      const b = beamAt(h, t), c = Math.cos(b.a), s = Math.sin(b.a);
      if (b.warn > 0) { g.lineStyle(1 + b.warn * 2.2, 0xfff0d0, (0.25 + b.warn * 0.5) * a); g.lineBetween(h.x, h.y, h.x + c * h.len, h.y + s * h.len); pool(g, h.x, h.y, 26 * b.warn, 26 * b.warn, 0xfff0d0, 0.5 * a); }
      if (b.lit) ray(g, h.x, h.y, b.a, h.len, 9, t, a);
      // The prism, hung by its chain and turned to where it points.
      g.lineStyle(2, LEAD, 0.9); g.lineBetween(h.x, 40, h.x, h.y - 14); const o: Pt[] = [0, 2.1, 4.19].map((q) => [h.x + Math.cos(b.a + q) * 17, h.y + Math.sin(b.a + q) * 17]);
      g.fillStyle(LEAD, 1); poly(g, o.map(([x, y]) => [h.x + (x - h.x) * 1.2, h.y + (y - h.y) * 1.2])); g.fillStyle(mix(0xbfe9e6, 0xffffff, b.lit ? 0.8 : b.warn * 0.6), 1); poly(g, o); g.fillStyle(0xa86fe0, 0.4); poly(g, [o[0], o[1], [h.x, h.y]]); g.fillStyle(0xf2b33d, 0.4); poly(g, [o[0], o[2], [h.x, h.y]]); g.lineStyle(1.4, 0xffffff, 0.9); g.lineBetween(o[1][0], o[1][1], o[0][0], o[0][1]); break;
    }
    case 'spitter': {
      const s = splinterAt(h, t), c = Math.cos(h.a), n = Math.sin(h.a);
      if (s.flying) { for (let i = 1; i < 4; i++) splinter(g, s.x - c * i * 11, s.y - n * i * 11, h.a, 22 - i * 4, 0x4fb3e8, 0.3 - i * 0.08); splinter(g, s.x, s.y, h.a, 30, 0xf07ab8, 1); }
      pool(g, h.x + c * 8, h.y + n * 8, 22 * s.warn, 22 * s.warn, 0xff9ad0, 0.7);
      g.fillStyle(LEAD, 1); g.fillCircle(h.x, h.y, 15); g.fillStyle(GOLD, 1); g.fillCircle(h.x, h.y, 12.5); g.fillStyle(darken(GOLD, 0.45), 1); g.fillCircle(h.x + c * 2, h.y, 9); g.fillStyle(mix(0x2a1030, 0xff9ad0, s.warn), 1); g.fillCircle(h.x + c * 3, h.y, 6.5); for (let i = 0; i < 6; i++) { const q = i * 1.047; g.fillStyle(LEAD, 1); g.fillCircle(h.x + Math.cos(q) * 11, h.y + Math.sin(q) * 11, 1.4); } break;
    }
    case 'spikes': for (let i = 0; i < h.w / 9; i++) splinter(g, h.x + 4 + i * 9, h.y - 5, -Math.PI / 2 + (hash(i + h.x) - 0.5) * 0.6, 19 + hash(i) * 7, MOSAIC[i % 7], a);
  }
}

/** The flame of a lantern: grey until you have reached it. */
export function drawLantern(g: G, x: number, y: number, t: number, lit: number): void {
  const ly = y - 54, c = mix(0x5a6470, 0xffc860, lit);
  if (lit > 0) pool(g, x, ly, 46 + Math.sin(t * 5) * 3, 46 + Math.sin(t * 5) * 3, 0xffc860, 0.3 * lit);
  const o: Pt[] = [[x - 9, ly - 8], [x, ly - 16], [x + 9, ly - 8], [x + 8, ly + 9], [x - 8, ly + 9]];
  g.fillStyle(LEAD, 1); poly(g, o.map(([a, b]) => [x + (a - x) * 1.24, ly + (b - ly) * 1.18])); g.fillStyle(c, 0.92); poly(g, o); g.fillStyle(lighten(c, 0.35), 0.9); poly(g, [o[0], o[1], [x, ly + 9], o[4]]); g.lineStyle(1.6, LEAD, 1); g.lineBetween(x, ly - 16, x, ly + 9);
  if (lit > 0.3) { g.fillStyle(0xffffff, 0.9 * lit); g.fillEllipse(x, ly + 1 + Math.sin(t * 9), 6, 11 + Math.sin(t * 12) * 2); }
}

/** Light behind the door out. */
export function drawDoorLight(g: G, x: number, y: number, t: number, grand: boolean): void {
  const h = grand ? 76 : 60; pool(g, x, y - h / 2, 52 + Math.sin(t * 2) * 4, 62, grand ? 0xffe0a0 : 0xbff4ff, 0.34);
  for (let i = 0; i < 6; i++) { const u = (t * 0.35 + i / 6) % 1; drawShard(g, x + Math.sin(i * 2.2 + t) * 20, y - 6 - u * h, t * 2 + i, 6, MOSAIC[i], (1 - u) * 0.9); }
  const q = y - h - 26 + Math.sin(t * 4) * 3; g.lineStyle(3, GL.glassLit, 0.9); g.lineBetween(x - 8, q, x, q + 7); g.lineBetween(x, q + 7, x + 8, q);
}
