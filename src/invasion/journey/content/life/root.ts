import { dist, isleHusk, type Host, type Job, type Paint, type Person, type Rule, type Script, type View } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { spray } from '../kit';
import { creep, eyes, INK, leaf, LEAF, rose, smoke, STEM, vine, warn } from './art';

/**
 * EVERY BITE TAKES ROOT.
 *
 * `v`: seven people's seeds (players 0–3, then bots 10–12), then one number for each smudge-pot.
 * A person: 0–1 how far through they have grown; over 1 they are rooted, and 1–2 is how much is left to cut.
 * A pot: 0–1 smoke left in it; below zero it is out, and that many seconds from catching again.
 */
export interface RootData { pots?: Pt[] }

const FOLK = 7, SMOKE = 82, CUT = 900;
const at = (id: number): number => (id < 10 ? id : id - 6);
const pots = (v: View): Pt[] => ((v.def.data ?? {}) as RootData).pots ?? [];

export const seeds = (v: View, id: number): number => v.isle[at(id)] ?? 0;
export const rooted = (v: View, id: number): boolean => seeds(v, id) > 1;
/** Put this much of a seed in somebody. */
export function plant(h: Host, id: number, n: number): void { const i = at(id), was = h.isle[i] ?? 0; if (was <= 1) h.isle[i] = Math.min(1, was + n * (h.party === 1 ? 0.75 : 1)); }
export const inSmoke = (v: View, x: number, y: number): number => pots(v).findIndex((p, i) => (v.isle[FOLK + i] ?? 0) > 0 && Math.hypot(x - p.x, y - p.y) < SMOKE);

export const root: Rule = {
  begin: (h) => { for (let i = 0; i < FOLK; i++) h.v.push(0); for (const _ of pots(h)) h.v.push(1); },
  tick: (h) => {
    const v = h.v, here = new Set(h.people.map((p) => at(p.id))), used = pots(h).map(() => false);
    for (let i = 0; i < FOLK; i++) if (!here.has(i)) v[i] = 0; // Whoever picks you up shakes them out.
    for (const p of h.people) {
      const i = at(p.id), s = inSmoke(h, p.x, p.y);
      if (s >= 0 && v[i] > 0) { used[s] = true; const was = v[i]; v[i] = Math.max(was > 1 ? 1 : 0, was - h.dt * (was > 1 ? 0.3 : 0.55)); if (was > 1 && v[i] <= 1) free(h, p); }
      if (v[i] >= 1 && v[i] <= 1.0001) {
        v[i] = 2; h.fx('root', p.x, p.y); h.sfx('vine-grow', 0.9); h.sfx('status-root', 0.6);
        if (h.party === 1) h.say('It has taken root. Hold E and tear yourself out!'); else h.say(p.bot ? 'One of us has taken root! Cut them out!' : 'It has taken root in you. Stand still. Somebody has shears.');
      }
    }
    pots(h).forEach((_, k) => {
      const n = FOLK + k, was = v[n];
      if (was < 0) { v[n] = was + h.dt; if (v[n] >= 0) { v[n] = 1; h.sfx('flame-burst', 0.35); } return; }
      v[n] = used[k] ? was - h.dt / 7 : Math.min(1, was + h.dt / 16);
      if (v[n] <= 0) { v[n] = -8; h.sfx('sizzle', 0.5); }
    });
  },
  bitten: (h, p, n) => {
    // A graze is only a graze. The hooked ones leave twice as much behind.
    const burr = h.husks.some((k) => k.variant.id === BURR && Math.hypot(k.x - p.x, k.y - p.y) < 84);
    plant(h, p.id, n < 6 ? 0.012 : Math.max(0.07, Math.min(0.16, 0.03 + (n / p.f.maxHp) * 1.2)) * (burr ? 1.8 : 1));
  },
  focus: (v, who, see) => { for (const p of v.everyone()) if (rooted(v, p.id)) see(CUT + at(p.id), p.x, p.y, p.id === who ? 'Tear yourself loose' : 'Cut them out', 2 - seeds(v, p.id), p.id === who ? 58 : 72); },
  use: (h, key, p) => {
    const i = key - CUT, self = i === at(p.id);
    if (i < 0 || i >= FOLK || h.v[i] <= 1) return;
    h.v[i] = Math.max(1, h.v[i] - (h.dt / (self ? (h.party === 1 ? 2.3 : 4.5) : 1.2)) * p.rate);
    if (h.rnd() < h.dt * 4) h.sfx('slash', 0.25);
    if (h.v[i] <= 1) { const q = h.people.find((o) => at(o.id) === i); if (q) free(h, q); }
  },
  speed: (v, who) => { if (who < 0) return 1; const s = seeds(v, who); return s > 1 ? 0 : s > 0.7 ? 0.86 : 1; },
  // The dead do not like it either.
  pace: (h, k) => (inSmoke(h, k.x, k.y) >= 0 ? 0.62 : 1),
  gauge: (v) => {
    const s = seeds(v, v.mySlot);
    if (s > 1) return { label: 'ROOTED', k: 2 - s, color: 0xff5a7a, urgent: true };
    return s > 0.7 ? { label: 'NEARLY THROUGH! SMOKE!', k: s, color: 0xff8a4a, urgent: true } : { label: s > 0.02 ? 'SEEDS IN YOU' : 'NOTHING GROWING', k: s, color: 0x7ada4a };
  },
  paint: (p) => {
    const { g, hi, v, t, ring, arrow, bar } = p, mine = seeds(v, v.mySlot);
    pots(v).forEach((q, i) => pot(p, q, v.v[FOLK + i] ?? 0, mine > 0.5 && mine <= 1));
    for (const q of v.everyone()) {
      const s = seeds(v, q.id);
      if (s <= 0.03) continue;
      if (s <= 1) { // Coming up through the hat.
        const n = Math.ceil(s * 7), ripe = s > 0.7;
        for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.42, h = 9 + s * 17 * (0.7 + ((i * 37) % 10) / 22), sway = Math.sin(t * 2.6 + i * 1.7 + q.id) * 0.12;
          const bx = q.x + Math.cos(a) * 19, by = q.y - 4 + Math.sin(a) * 19, ex = bx + Math.cos(a + sway) * h, ey = by + Math.sin(a + sway) * h;
          hi.lineStyle(5, INK, 0.9); hi.lineBetween(bx, by, ex, ey); hi.lineStyle(2.6, ripe ? 0x7a9a2a : STEM, 1); hi.lineBetween(bx, by, ex, ey);
          leaf(hi, ex, ey, a + sway + 0.7, 6 + s * 5, LEAF); leaf(hi, ex, ey, a + sway - 0.7, 6 + s * 5, 0x7aca4a);
          if (ripe && i % 2 === 0) rose(hi, ex, ey, 4.5 + Math.sin(t * 9 + i) * 0.8, 0xff4a6a, 0.8);
        }
        continue;
      }
      const left = s - 1;
      for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, l = (44 + (i % 3) * 13) * (0.55 + 0.45 * left); vine(g, creep({ x: q.x, y: q.y + 10 }, { x: q.x + Math.cos(a) * l, y: q.y + 14 + Math.sin(a) * l * 0.6 }, t, i + q.id, 9, 12), 6, 0x4a3a24, { leaves: 3 }); }
      for (let i = 0; i < 3; i++) if (left > i * 0.3) { const pts: Pt[] = []; for (let k = 0; k <= 11; k++) { const a = -0.5 + (k / 11) * 4.2; pts.push({ x: q.x + Math.cos(a) * (27 - i * 3), y: q.y + 13 - i * 12 + Math.sin(a) * 8 }); } vine(hi, pts, 5, 0x4a7a2e, { leaves: 5 }); }
      rose(hi, q.x + 15, q.y - 17, 7 + Math.sin(t * 4), 0xff4a6a);
      ring(q.x, q.y + 10, 46, 0xff6a8a); arrow(q.x, q.y - 62 + Math.sin(t * 7) * 6, Math.PI / 2, 0xff6a8a); bar(q.x, q.y - 48, 56, 1 - left, 0xff8aa0);
    }
  },
  onFx: (kind, [x, y]) => kind === 'root' ? { ms: 520, paint: ({ g, hi }, k) => { for (let i = 0; i < 9; i++) { const a = i * 0.7; vine(g, creep({ x, y: y + 10 }, { x: x + Math.cos(a) * 80 * k, y: y + 10 + Math.sin(a) * 50 * k }, 0, i, 8, 12), 5, 0x5a4428, { alpha: 1 - k * 0.6 }); } spray(hi, x, y + 8, k, 50, 9, 0x6a4a2a); } }
    : { ms: 560, paint: ({ hi }, k) => { for (let i = 0; i < 14; i++) { const a = i * 0.45, d = 20 + 90 * k; leaf(hi, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7 - Math.sin(k * 3.1) * 30, a + k * 7, 9 * (1 - k * 0.5), i % 3 ? LEAF : 0xff6a8a, 1 - k); } } },
};
function free(h: Host, p: Person): void { h.v[at(p.id)] = 0; h.fx('cut', p.x, p.y); h.sfx('slash', 0.8); h.smite(p.x, p.y, 84, 26); }
export const BURR = isleHusk('life', 'burr');

/** An iron pot of damp leaves and hot tar, on three legs. */
function pot({ g, hi, air, t, ring, arrow, bar }: Paint, q: Pt, k: number, want: boolean): void {
  const { x, y } = q, lit = k > 0;
  if (lit) { g.fillStyle(0xb8c4b0, 0.09); g.fillEllipse(x, y + 4, SMOKE * 2, SMOKE * 1.7); g.lineStyle(2, 0xd8e4cc, 0.28); g.strokeEllipse(x, y + 4, SMOKE * 2, SMOKE * 1.7); }
  g.fillStyle(0x000000, 0.4); g.fillEllipse(x, y + 16, 58, 18);
  for (const s of [-1, 0, 1]) { g.lineStyle(7, INK, 1); g.lineBetween(x + s * 13, y + 2, x + s * 21, y + 17); g.lineStyle(3.5, 0x4a4a50, 1); g.lineBetween(x + s * 13, y + 2, x + s * 21, y + 17); }
  g.fillStyle(INK, 1); g.fillEllipse(x, y - 4, 48, 38); g.fillStyle(0x34343a, 1); g.fillEllipse(x, y - 4, 43, 33); g.fillStyle(0x5c5c66, 1); g.fillEllipse(x - 9, y - 8, 15, 15); g.fillStyle(INK, 1); g.fillEllipse(x, y - 17, 46, 15); g.fillStyle(0x6a6a74, 1); g.fillEllipse(x, y - 18, 42, 12); g.fillStyle(lit ? 0x6a1c08 : 0x18181a, 1); g.fillEllipse(x, y - 17, 34, 9);
  if (lit) for (let i = 0; i < 6; i++) { g.fillStyle([0xff7a20, 0xffc04a, 0xd83a10][i % 3], 0.75 + 0.25 * Math.sin(t * 8 + i * 2)); g.fillEllipse(x - 13 + i * 5.2, y - 18 + (i % 2) * 3, 6, 4); }
  for (const s of [-1, 1]) { g.lineStyle(3, 0x7a7a84, 1); g.strokeCircle(x + s * 24, y - 10, 4.5); }
  leaf(g, x + 6, y - 18, -0.6, 9, 0x6a7a3a); leaf(g, x - 7, y - 19, -2.3, 8, 0x5a6a34);
  if (lit) { smoke(hi, x, y - 20, t, 0.55 + 0.45 * k, 6); smoke(air, x + 6, y - 30, t + 1.7, 0.4 * k, 4, 0xe0e8d8, 80); } else bar(x, y - 38, 40, 1 + k / 8, 0xff9a4a);
  if (lit && k < 0.95) bar(x, y + 28, 40, k, 0xd8e4cc);
  if (want && lit) { ring(x, y + 8, 40, 0x8affb0); arrow(x, y - 62 + Math.sin(t * 6) * 6, Math.PI / 2, 0x8affb0); }
}

/** What comes before any objective: get loose, get somebody loose, or get into the smoke. Null: nothing the matter. */
function rootJobs(h: Host, p: Person): Job[] | null {
  if (rooted(h, p.id)) return [{ key: `tear${p.id}`, x: p.x, y: p.y, work: true, all: true, near: 300 }];
  for (const q of h.people) {
    if (q.id === p.id || !rooted(h, q.id)) continue;
    const far = (o: Person): number => dist(o, q) + (o.bot ? 0 : 160) + (h.carrying(o.id) >= 0 ? 260 : 0);
    const best = h.people.filter((o) => o !== q && !rooted(h, o.id)).sort((a, b) => far(a) - far(b))[0];
    if (best?.id === p.id) return [{ key: `cut${q.id}`, x: q.x, y: q.y, work: true, all: true }];
  }
  const s = seeds(h, p.id), in_ = inSmoke(h, p.x, p.y) >= 0;
  if (h.carrying(p.id) < 0 && (s > 0.74 || (in_ && s > 0.12))) {
    const q = pots(h).map((o, i) => ({ ...o, k: h.isle[FOLK + i] })).filter((o) => o.k > (in_ ? 0 : 0.3)).sort((a, b) => dist(a, p) - dist(b, p))[0];
    if (q && dist(q, p) < 620) return [{ key: `smoke${p.id}`, x: q.x + (p.id % 2 ? 44 : -44), y: q.y + 22, all: true, near: 26 }];
  }
  return null;
}
/** Every objective here is one you may be rooted in the middle of. */
export const wild = (s: Script): Script => ({ ...s, jobs: (h, p) => rootJobs(h, p) ?? s.jobs?.(h, p) ?? [] });

export const nearFirst = (p: Pt, jobs: Job[]): Job[] => jobs.sort((a, b) => dist(a, p) - dist(b, p));

// ── Seed pods: something throws one at where you are; it lands, and a bit of it lands in you ──

const FLY = 1.35, IDLE = 99;
/** Three numbers a pod, from `b`: x, y, seconds since landing (below 0 it is in the air). */
export function addPods(h: Host, n: number): number { const b = h.v.length; for (let i = 0; i < n; i++) h.v.push(0, 0, IDLE); return b; }
export function throwPod(h: Host, b: number, n: number, x: number, y: number): boolean { for (let i = 0; i < n; i++) if (h.v[b + i * 3 + 2] >= IDLE) { h.v[b + i * 3] = x; h.v[b + i * 3 + 1] = y; h.v[b + i * 3 + 2] = -FLY; h.sfx('boing', 0.35); return true; } return false; }
export function tickPods(h: Host, b: number, n: number, hurt = 16, seed = 0.24, r = 62): void {
  for (let i = b; i < b + n * 3; i += 3) {
    if (h.v[i + 2] >= IDLE) continue;
    h.v[i + 2] += h.dt;
    if (h.v[i + 2] < 0) continue;
    h.v[i + 2] = IDLE; h.fx('pod', h.v[i], h.v[i + 1]); h.sfx('slime-splat', 0.6);
    for (const p of h.people) if (Math.hypot(p.x - h.v[i], (p.y - h.v[i + 1]) * 1.25) < r) { h.hurt(p.id, hurt); plant(h, p.id, seed); }
  }
}
export const podDanger = (v: View, b: number, n: number, x: number, y: number, r = 74): boolean => { for (let i = b; i < b + n * 3; i += 3) if ((v.v[i + 2] ?? IDLE) < 0 && Math.hypot(x - v.v[i], (y - v.v[i + 1]) * 1.25) < r) return true; return false; };
export function paintPods({ g, air, v, t }: Paint, b: number, n: number, from: Pt, r = 62): void {
  for (let i = b; i < b + n * 3; i += 3) {
    const a = v.v[i + 2] ?? IDLE;
    if (a >= 0) continue;
    const k = 1 + a / FLY, x = v.v[i], y = v.v[i + 1], px = from.x + (x - from.x) * k, py = from.y + (y - from.y) * k - Math.sin(k * Math.PI) * 190;
    warn(g, x, y, r, k, 0xff6a8a); g.fillStyle(0x000000, 0.3); g.fillEllipse(px, from.y + (y - from.y) * k, 26, 12);
    for (let q = 0; q < 8; q++) { const z = q * 0.785 + t * 6; air.fillStyle(0xd8c08a, 1); air.fillTriangle(px + Math.cos(z - 0.25) * 12, py + Math.sin(z - 0.25) * 12, px + Math.cos(z + 0.25) * 12, py + Math.sin(z + 0.25) * 12, px + Math.cos(z) * 22, py + Math.sin(z) * 22); }
    air.fillStyle(INK, 1); air.fillCircle(px, py, 15); air.fillStyle(0x7a9a3a, 1); air.fillCircle(px, py, 12.5); air.fillStyle(0xb8d86a, 1); air.fillEllipse(px - 4, py - 5, 9, 6); eyes(air, px, py + 1, 3.4, t * 6);
  }
}
/** For a script's `onFx`: what a pod does when it lands. */
export const podFx = (kind: string, [x, y]: number[]): ReturnType<NonNullable<Rule['onFx']>> => kind !== 'pod' ? null : { ms: 620, paint: ({ g, hi }, k) => { spray(hi, x, y, k, 96, 14, 0xb8d86a); for (let i = 0; i < 8; i++) { const a = i * 0.785, l = 54 * Math.min(1, k * 2.4); g.lineStyle(4, 0x5a7a2a, 1 - k); g.lineBetween(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l * 0.7); leaf(hi, x + Math.cos(a) * l, y + Math.sin(a) * l * 0.7 - 6, a - 0.6, 10, LEAF, 1 - k); } } };
