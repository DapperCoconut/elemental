import { mixC, mulberry, stroke, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, type Host, type Job, type Paint, type Rule, type View } from '../../JourneyScript';
import type { Pt, Rect, Solid } from '../../JourneyTypes';

/** What a room tells the wind. Angles are where it blows TO, in degrees: 0 east, 90 south. */
export interface WindData {
  dirs?: number[];
  /** Seconds of quiet, and of gust. The streamers turn three seconds before. */
  calm?: number; blow?: number;
  /** px/s, out in the open. */
  force?: number;
  /** Seconds into the quiet on arrival. */
  from?: number;
  /** Where the streamers stand. */
  flags?: Pt[];
  /** Where the floor has gone. */
  drops?: Rect[];
  /** Indoors, or something else is doing the blowing. */
  still?: boolean;
}

export const WARN = 3;
const data = (v: View): WindData => (v.def.data ?? {}) as WindData;
const calmOf = (v: View): number => data(v).calm ?? 9, blowOf = (v: View): number => data(v).blow ?? 3.4;
/** Seconds until it blows. Below zero, it is blowing. */
export const untilGust = (v: View): number => calmOf(v) + WARN - (v.isle[0] ?? 0);
export const gustAngle = (v: View): number => v.isle[1] ?? 0;
/** 0 to 1: how hard, just now. */
export function gustK(v: View): number {
  if (data(v).still) return 0;
  const b = -untilGust(v) / blowOf(v);
  return b <= 0 || b >= 1 ? 0 : clamp01(Math.min(b * 6, (1 - b) * 5));
}
const LEE = 130;
const hit = (s: Solid, x: number, y: number): boolean => (s.kind === 'circle' ? Math.hypot(x - s.x, y - s.y) < s.r + 6 : x > s.x - 8 && x < s.x + s.w + 8 && y > s.y - 26 && y < s.y + s.h + 8);
/** Only things that stand in the room, and are bigger than a lamp post, keep the wind off. */
const breaks = (s: Solid): boolean => (s.kind === 'circle' ? s.r >= 17 && s.x > 0 && s.x < 1200 : s.w + s.h > 50 && s.x > 0 && s.y > 40 && s.x + s.w < 1200 && s.y + s.h < 790);
/** Behind something: out of the wind. */
export function inLee(v: View, x: number, y: number): boolean {
  const a = gustAngle(v), dx = -Math.cos(a), dy = -Math.sin(a);
  return v.nav.solids.some((s) => breaks(s) && [24, 50, 76, 102, LEE].some((d) => hit(s, x + dx * d, y + dy * d)));
}
/** What the wind does to somebody standing here. */
export function gustAt(v: View, x: number, y: number): Pt | null {
  const k = gustK(v);
  if (k <= 0 || inLee(v, x, y)) return null;
  const a = gustAngle(v), f = k * (data(v).force ?? 118);
  return { x: Math.cos(a) * f, y: Math.sin(a) * f };
}
export const inDrop = (v: View, x: number, y: number, pad = 0): boolean => (data(v).drops ?? []).some((r) => x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad);
/** Somebody calls the wind down: the next gust is this way, and soon. */
export function callGust(h: Host, angle: number): void { const w = h.isle as number[]; w[0] = Math.max(w[0], calmOf(h)); if (untilGust(h) > 0) w[1] = angle; }

export const nearFirst = (p: Pt, jobs: Job[]): Job[] => jobs.sort((a, b) => dist(a, p) - dist(b, p));
const bit = (id: number): number => 1 << id;

/** GUSTS. `v`: [seconds into this round, which way (radians), how many so far, who has just gone over (bits), seconds until they land]. */
export const wind: Rule = {
  begin: (h) => { const d = data(h); h.v.push(d.from ?? 0, ((d.dirs?.[0] ?? 0) * Math.PI) / 180, 0, 0, 0); },
  tick: (h) => {
    const v = h.v, d = data(h);
    if (!d.still) {
      const was = untilGust(h);
      v[0] += h.dt;
      const now = untilGust(h);
      if (was >= WARN && now < WARN) h.sfx('whistle', 0.35);
      if (was >= 0 && now < 0) h.sfx('gust', 0.9);
      if (now < -blowOf(h)) { v[0] = 0; v[2]++; const l = d.dirs ?? [0], last = v[1]; const pick = l.filter((a) => Math.abs((a * Math.PI) / 180 - last) > 0.01); const a = (pick.length ? pick : l)[Math.floor(h.rnd() * (pick.length || l.length))]; v[1] = (a * Math.PI) / 180; }
    }
    // Edges are edges. You have a rope round you. They do not.
    if (!d.drops?.length) return;
    if (v[4] > 0) { v[4] -= h.dt; if (v[4] <= 0) { for (const p of h.people) if (v[3] & bit(p.id)) h.hurt(p.id, 24); v[3] = 0; v[4] = 0; } }
    for (const p of h.people) if (inDrop(h, p.x, p.y, -10) && !(v[3] & bit(p.id))) {
      const r = d.drops.find((q) => p.x > q.x && p.x < q.x + q.w && p.y > q.y && p.y < q.y + q.h)!, to = safeSide(h, r, p), l = Math.hypot(to.x - p.x, to.y - p.y) || 1, f = (l + 74) / 0.165;
      v[3] |= bit(p.id); v[4] = 0.5; h.shove(p.id, ((to.x - p.x) / l) * f, ((to.y - p.y) / l) * f); h.sfx('grapple', 0.7); h.fx('over', p.x, p.y, to.x, to.y);
    }
    for (const k of h.husks) if (inDrop(h, k.x, k.y, -8) && !k.variant.isBoss) { h.fx('fall', k.x, k.y); h.sfx('whoosh', 0.4); k.takeForeignDamage(k.hp + k.shieldHp + 9999); }
  },
  drift: (v, x, y) => gustAt(v, x, y),
  danger: (v, x, y) => {
    if (!data(v).drops?.length) return false;
    if (inDrop(v, x, y, 24)) return true;
    if (untilGust(v) > 0.8 || inLee(v, x, y)) return false;
    const a = gustAngle(v); return inDrop(v, x + Math.cos(a) * 60, y + Math.sin(a) * 60) || inDrop(v, x + Math.cos(a) * 120, y + Math.sin(a) * 120);
  },
  // Whatever is under a kite goes where the wind goes.
  pace: (h, k) => (k.variant.id === 'jrn-air-kite' ? 1 + 0.9 * gustK(h) : 1),
  gauge: (v) => {
    if (data(v).still) return null;
    const s = untilGust(v), way = '→↘↓↙←↖↑↗'[((Math.round(gustAngle(v) / (Math.PI / 4)) % 8) + 8) % 8];
    if (s <= 0) return { label: `${way} HOLD ON ${way}`, k: 1 - gustK(v) * 0.1, color: 0xff7a5a, urgent: true };
    if (s <= WARN) return { label: `GUST ${way} IN ${Math.ceil(s)}s`, k: 1 - s / (calmOf(v) + WARN), color: 0xffc85a, urgent: true };
    return { label: `WIND ${way} ${Math.ceil(s)}s`, k: 1 - s / (calmOf(v) + WARN), color: 0xb8e4ff };
  },
  onFx: (kind, [x, y, x2, y2]) => (kind === 'over'
    ? { ms: 520, paint: ({ hi }, k) => { stroke(hi, [{ x: x2, y: y2 - 40 }, { x: (x + x2) / 2, y: (y + y2) / 2 - 30 * k }, { x: x + (x2 - x) * k, y: y + (y2 - y) * k - 10 }], 4, 0xe8c890, 1 - k * 0.5); puffs(hi, x, y, k, 60, 7); } }
    : { ms: 900, paint: ({ g }, k) => { const s = 1 - k; g.fillStyle(0x1a2418, s); g.fillCircle(x, y + k * 34, 17 * s); g.fillStyle(0x7a9a6a, s); g.fillCircle(x, y + k * 34, 14 * s); g.fillStyle(0xffffff, s); g.fillCircle(x - 5 * s, y + k * 34 - 3, 4 * s); g.fillCircle(x + 5 * s, y + k * 34 - 3, 4 * s); puffs(g, x, y + 20, k, 46, 6); } }),
  paint: (p) => {
    const { g, air, v, t } = p, d = data(v);
    (d.drops ?? []).forEach((r, i) => drop(g, r, i, t));
    if (d.still) return;
    const s = untilGust(v), k = gustK(v), a = gustAngle(v), warn = s <= WARN && s > 0;
    // Out of the wind: where to be, while it matters.
    if (warn || k > 0) { const q = warn ? clamp01((WARN - s) / 0.6) : 1; for (const l of leeOf(v)) { g.fillStyle(0xd0f0ff, 0.17 * q); g.beginPath(); g.moveTo(l[0].x, l[0].y); for (const c of l) g.lineTo(c.x, c.y); g.closePath(); g.fillPath(); g.lineStyle(2, 0xe8faff, 0.4 * q); g.strokePath(); } }
    for (const f of d.flags ?? []) streamer(p, f, a, warn ? 0.55 : k > 0 ? 1 : 0.16, warn, k > 0);
    if (k > 0) {
      const ux = Math.cos(a), uy = Math.sin(a);
      for (let i = 0; i < 46; i++) { // Long pale lines, and what it has picked up.
        const u = (t * (1.1 + (i % 5) * 0.16) + i * 0.137) % 1, off = ((i * 97) % 1300) - 650, px = 600 + ux * (u - 0.5) * 1500 - uy * off, py = 410 + uy * (u - 0.5) * 1500 + ux * off, l = 46 + (i % 4) * 26;
        if (py < 60 || py > 740) continue;
        air.lineStyle(2 + (i % 3), 0xffffff, 0.34 * k * Math.sin(u * Math.PI)); air.beginPath(); air.moveTo(px - ux * l, py - uy * l); air.lineTo(px - ux * l * 0.4 - uy * 4, py - uy * l * 0.4 + ux * 4); air.lineTo(px, py); air.strokePath();
        if (i % 5 === 0) { const q = t * 9 + i; air.fillStyle([0xf4ead0, 0xd8a45a, 0x9ac08a][i % 3], 0.9 * k); air.fillTriangle(px + Math.cos(q) * 7, py + Math.sin(q) * 5, px + Math.cos(q + 2.2) * 7, py + Math.sin(q + 2.2) * 5, px + Math.cos(q + 4) * 7, py + Math.sin(q + 4) * 5); }
      }
    }
  },
};

/** The nearest bit of floor beside a hole. */
function safeSide(v: View, r: Rect, p: Pt): Pt {
  const out = [{ x: r.x - 40, y: p.y }, { x: r.x + r.w + 40, y: p.y }, { x: p.x, y: r.y - 40 }, { x: p.x, y: r.y + r.h + 40 }].filter((q) => q.x > 40 && q.x < 1160 && q.y > 92 && q.y < 720 && v.nav.reachable(q.x, q.y));
  return out.sort((a, b) => dist(a, p) - dist(b, p))[0] ?? v.def.enter;
}

/** The still air behind each thing that stands up: its outline, dragged downwind. Kept while neither walls nor wind change. */
const shelters = new WeakMap<Solid[], Map<number, Pt[][]>>();
function leeOf(v: View): Pt[][] {
  let m = shelters.get(v.nav.solids); if (!m) shelters.set(v.nav.solids, m = new Map());
  const a = Math.round(gustAngle(v) * 100); let l = m.get(a);
  if (!l) {
    const dx = Math.cos(a / 100) * LEE, dy = Math.sin(a / 100) * LEE;
    m.set(a, l = v.nav.solids.filter(breaks).map((s) => {
      const c: Pt[] = s.kind === 'circle' ? Array.from({ length: 12 }, (_, i) => ({ x: s.x + Math.cos(i * 0.5236) * (s.r + 6), y: s.y + Math.sin(i * 0.5236) * (s.r + 6) })) : [{ x: s.x - 8, y: s.y - 26 }, { x: s.x + s.w + 8, y: s.y - 26 }, { x: s.x + s.w + 8, y: s.y + s.h + 8 }, { x: s.x - 8, y: s.y + s.h + 8 }];
      return hull([...c, ...c.map((q) => ({ x: q.x + dx, y: q.y + dy }))]);
    }));
  }
  return l;
}
function hull(pts: Pt[]): Pt[] {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y), half = (q: Pt[]): Pt[] => { const o: Pt[] = []; for (const c of q) { while (o.length > 1 && (o[o.length - 1].x - o[o.length - 2].x) * (c.y - o[o.length - 2].y) - (o[o.length - 1].y - o[o.length - 2].y) * (c.x - o[o.length - 2].x) <= 0) o.pop(); o.push(c); } o.pop(); return o; };
  return [...half(p), ...half(p.reverse())];
}

/** A pole with three ribbons on it. They already lean the way the next one is coming. */
function streamer({ g, hi, t, arrow }: Paint, p: Pt, a: number, k: number, warn: boolean, on: boolean): void {
  const h = 74, c = on ? 0xff6a4a : warn ? 0xffb03a : 0x6ab8f0, top = p.y - h;
  g.fillStyle(0x080a10, 0.4); g.fillEllipse(p.x, p.y + 3, 34, 12);
  g.fillStyle(0x14100e, 1); g.fillRoundedRect(p.x - 6, top - 2, 12, h + 6, 4); g.fillStyle(0xe8e0d0, 1); g.fillRoundedRect(p.x - 4, top, 8, h + 2, 3);
  for (let i = 0; i < 4; i++) { g.fillStyle(0xc8483a, 1); g.fillRect(p.x - 4, p.y - 10 - i * 18, 8, 8); }
  g.fillStyle(0x14100e, 1); g.fillEllipse(p.x, p.y + 1, 26, 11); g.fillStyle(0x8a7a6a, 1); g.fillEllipse(p.x, p.y - 1, 21, 8);
  const ux = Math.cos(a), uy = Math.sin(a), len = 52 + 26 * k;
  for (let n = 0; n < 3; n++) {
    const pts: Pt[] = [];
    for (let i = 0; i <= 9; i++) { const q = i / 9, w = Math.sin(t * (on ? 17 : warn ? 9 : 3) - i * 0.8 + n * 1.3) * (3 + 5 * q) * (0.5 + k); pts.push({ x: p.x + ux * len * q * (0.35 + 0.65 * k) - uy * w, y: top + 6 + n * 9 + uy * len * q * (0.35 + 0.65 * k) + ux * w + (1 - k) * q * q * 40 }); }
    stroke(hi, pts, 9, 0x14100e, 0.9); stroke(hi, pts, 6, [c, 0xfff4dc, mixC(c, 0xffffff, 0.4)][n]);
  }
  hi.fillStyle(0x14100e, 1); hi.fillCircle(p.x, top, 7); hi.fillStyle(0xffd45a, 1); hi.fillCircle(p.x, top - 1, 5);
  if (warn || on) for (let i = 0; i < 3; i++) arrow(p.x + ux * (34 + i * 24), p.y + 8 + uy * (34 + i * 24), a, c, 0.35 + 0.6 * ((t * 3 - i * 0.33 + 9) % 1));
}

export function puffs(g: G, x: number, y: number, k: number, r: number, n: number, color = 0xffffff): void {
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + i * 0.7, d = r * Math.sqrt(k) * (0.6 + ((i * 7) % 5) / 9); g.fillStyle(color, 0.7 * (1 - k)); g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.65, 11 * (1 - k * 0.5)); }
}
export function cloud(g: G, x: number, y: number, s: number, c = 0xf4c8d4, a = 1): void {
  g.fillStyle(mixC(c, 0x6a5a94, 0.35), a); g.fillEllipse(x, y + 9 * s, 120 * s, 26 * s);
  for (const [dx, dy, w, h] of [[-38, 2, 56, 34], [-10, -9, 66, 48], [28, -3, 60, 38], [50, 5, 40, 22]]) { g.fillStyle(c, a); g.fillEllipse(x + dx * s, y + dy * s, w * s, h * s); }
  g.fillStyle(mixC(c, 0xffffff, 0.6), a); g.fillEllipse(x - 14 * s, y - 17 * s, 40 * s, 20 * s); g.fillEllipse(x + 26 * s, y - 9 * s, 30 * s, 14 * s);
}

/** A hole with weather in it: broken paving round the rim, the cliff under the near lip, and a long way down. */
function drop(g: G, r: Rect, seed: number, t: number): void {
  const rng = mulberry(seed * 71 + Math.round(r.x + r.y * 3) + 5), rim: Pt[] = [], edge = (x: number, y: number): Pt => ({ x: x + (x > 8 && x < 1192 ? (rng() - 0.5) * 20 : 0), y: y + (y > 60 && y < 740 ? (rng() - 0.5) * 18 : 0) });
  const nx = Math.max(2, Math.round(r.w / 24)), ny = Math.max(2, Math.round(r.h / 24));
  for (let i = 0; i < nx; i++) rim.push(edge(r.x + (r.w * i) / nx, r.y)); for (let i = 0; i < ny; i++) rim.push(edge(r.x + r.w, r.y + (r.h * i) / ny));
  for (let i = 0; i < nx; i++) rim.push(edge(r.x + r.w - (r.w * i) / nx, r.y + r.h)); for (let i = 0; i < ny; i++) rim.push(edge(r.x, r.y + r.h - (r.h * i) / ny));
  const poly = (pts: Pt[], c: number, a = 1): void => { g.fillStyle(c, a); g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (const q of pts) g.lineTo(q.x, q.y); g.closePath(); g.fillPath(); };
  const mx = r.x + r.w / 2, my = r.y + r.h / 2, grow = (px: number): Pt[] => rim.map((q) => ({ x: q.x + Math.sign(q.x - mx) * px, y: q.y + Math.sign(q.y - my) * px }));
  poly(grow(7), 0x1a1418, 0.55); poly(rim, 0x4a3a48);
  const low = rim.map((q) => ({ x: q.x, y: q.y < my - r.h * 0.3 && r.y > 60 ? q.y + 24 + ((q.x * 7) % 9) : q.y }));
  poly(low, 0x7a7eb4); poly(low.map((q) => ({ x: mx + (q.x - mx) * 0.86, y: my + 8 + (q.y - my) * 0.82 })), 0x9296c8, 0.8); poly(low.map((q) => ({ x: mx + (q.x - mx) * 0.6, y: my + 14 + (q.y - my) * 0.56 })), 0xaeb0dc, 0.7);
  const s = Math.min(r.w, r.h) / 170, span = Math.max(0, r.w - 120 * s - 16);
  for (let i = 0; i < 3; i++) { const u = (t * 0.02 * (1 + i * 0.4) + i * 0.37) % 1; cloud(g, Math.max(66 * s, r.x) + 60 * s + u * span * 0.9, r.y + r.h * (0.42 + i * 0.2), s * (0.62 + i * 0.12), 0xf0c4d4, 0.75 * Math.sin(u * Math.PI)); }
  // Paving that has not made its mind up yet.
  for (let i = 0; i < rim.length; i += 3) { const q = rim[i]; if (q.x < 10 || q.x > 1190 || q.y < 60 || q.y > 735) continue; const w = 9 + rng() * 10; g.fillStyle(0x1a1418, 1); g.fillRect(q.x - w / 2 - 1.5, q.y - 5, w + 3, 11); g.fillStyle(0x9a8c8c, 1); g.fillRect(q.x - w / 2, q.y - 4, w, 7); g.fillStyle(0xc4b8b4, 1); g.fillRect(q.x - w / 2, q.y - 4, w, 2); }
}
