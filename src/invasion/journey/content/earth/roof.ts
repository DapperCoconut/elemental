import { mixC, stroke, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, type Host, type Job, type Rule, type View } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { dustFall, slabOf } from './art';

export interface RoofData {
  /** Open sky: nothing overhead, say nothing about it. */
  still?: boolean;
  /** What is overhead, if it is not a roof. */
  name?: string;
  /** Seconds from quiet to coming in, left alone. */
  secs?: number;
  /** How far gone it is on arrival, 0–1. */
  from?: number;
  /** Seconds between odd stones. 0: none, the room has its own ideas. */
  loose?: number;
  /** Screw-jacks: wind one up and the roof goes back. Nothing lands beside one. */
  jacks?: Pt[];
  /** Keep the big falls off this spot (the thing everybody must stand at). */
  spare?: (Pt & { r: number })[];
}

/** Near ones first, for somebody choosing between jobs of equal worth. */
export const nearFirst = (p: Pt, jobs: Job[]): Job[] => jobs.sort((a, b) => dist(a, p) - dist(b, p));

const WARN = 1.8, LIE = 5, STONES = 6, AT = 4, SAFE = 78;
const data = (v: View): RoofData => (v.def.data ?? {}) as RoofData;
/** v: [strain 0–1, seconds left of a fall, until the next odd stone, seconds a jack has been turning, then six stones of x, y, age (−1.8 dust … 0 lands … 5 gone, 99 none)]. */
export const strain = (v: View): number => v.isle[0] ?? 0;
/** Something shook the place (or, below zero, held it up). */
export function jolt(v: View, n: number): void { if (!data(v).still && v.isle.length) v.isle[0] = clamp01(v.isle[0] + n); }

/** Dust now, stone in a moment. */
function drop(h: Host, x: number, y: number): void {
  const d = data(h), at = h.nav.nearest(x, y);
  if ((d.jacks ?? []).some((j) => dist(j, at) < SAFE) || (d.spare ?? []).some((j) => dist(j, at) < j.r)) return;
  for (let i = 0; i < STONES; i++) { const n = AT + i * 3; if (h.v[n + 2] < 90) continue; h.v[n] = at.x; h.v[n + 1] = at.y; h.v[n + 2] = -WARN; return; }
}

/** THE ROOF. */
export const roof: Rule = {
  begin: (h) => { h.v.push(data(h).from ?? 0.15, 0, 5, 0); for (let i = 0; i < STONES; i++) h.v.push(0, 0, 99); },
  tick: (h) => {
    const v = h.v, d = data(h);
    if (d.still) return;
    v[3] = Math.max(0, v[3] - h.dt);
    const near = (): Pt => { const p = h.people[Math.floor(h.rnd() * h.people.length)] ?? h.def.enter; return { x: p.x + (h.rnd() - 0.5) * 150, y: p.y + (h.rnd() - 0.5) * 120 }; };
    if (v[1] > 0) { // It is coming in.
      const was = v[1]; v[1] = Math.max(0, v[1] - h.dt);
      if (Math.floor(was / 0.55) !== Math.floor(v[1] / 0.55)) { const a = h.rnd() < 0.6 ? near() : { x: 80 + h.rnd() * 1040, y: 120 + h.rnd() * 560 }; drop(h, a.x, a.y); }
      if (v[1] <= 0) v[0] = 0.08;
    } else {
      const was = v[0];
      v[0] = clamp01(v[0] + h.dt / (d.secs ?? 58) + h.struck * 0.000012);
      if (was < 0.78 && v[0] >= 0.78) { h.sfx('quake', 0.45); h.say(d.jacks?.length ? 'Dust. Wind the jack up, or get under it.' : 'Dust. Look up.'); }
      if (v[0] >= 1) { v[1] = 4.6; h.sfx('quake', 1); h.sfx('roar', 0.5); h.say(['Here it comes! Watch the dust!', 'It is coming in! Watch the floor, not the ceiling!', 'Duchess says MOVE!'][Math.floor(h.rnd() * 3)], 'Gideon Flint'); }
      const every = d.loose ?? 8;
      if (every) { v[2] -= h.dt * (0.6 + v[0]); if (v[2] <= 0) { v[2] = every * (0.8 + h.rnd() * 0.5); const a = near(); drop(h, a.x, a.y); } }
    }
    for (let i = 0; i < STONES; i++) {
      const n = AT + i * 3, was = v[n + 2];
      if (was > 90) continue;
      v[n + 2] += h.dt;
      if (was < 0 && v[n + 2] >= 0) {
        const at = { x: v[n], y: v[n + 1] };
        h.fx('land', at.x, at.y); h.sfx('stone-slam', 0.6); h.smite(at.x, at.y, 46, 130);
        for (const p of h.people) { const q = dist(p, at); if (q < 44) { h.hurt(p.id, 24); h.shove(p.id, ((p.x - at.x) / (q || 1)) * 380 + 20, ((p.y - at.y) / (q || 1)) * 380); } }
      }
      if (v[n + 2] > LIE) v[n + 2] = 99;
    }
  },
  focus: (v, _who, see) => { if (strain(v) > 0.06 && !(v.isle[1] > 0)) (data(v).jacks ?? []).forEach((j, i) => see(i, j.x, j.y + 14, 'Wind the jack up', 1 - strain(v), 56)); },
  use: (h, _k, p) => { h.v[0] = Math.max(0.03, h.v[0] - h.dt * 0.24 * p.rate); h.v[3] = 0.3; if (h.rnd() < h.dt * 3) h.sfx('gear-turn', 0.35); },
  jobs: (h, p) => {
    const js = data(h).jacks ?? [], s = h.v[0];
    if (!js.length || h.v[1] > 0 || data(h).still) return [];
    const j = [...js].sort((a, b) => dist(a, p) - dist(b, p))[0];
    return s > 0.62 || (p.hold && s > 0.14 && dist(p, j) < 70) ? [{ key: 'jack', x: j.x, y: j.y + 26, work: true }] : [];
  },
  danger: (v, x, y) => { for (let i = 0; i < STONES; i++) { const n = AT + i * 3, a = v.isle[n + 2] ?? 99; if (a < 0.1 && Math.hypot(x - v.isle[n], y - v.isle[n + 1]) < 54) return true; } return false; },
  // Clambering over it.
  speed: (v, _who, x, y) => { for (let i = 0; i < STONES; i++) { const n = AT + i * 3, a = v.isle[n + 2] ?? 99; if (a > 0 && a < LIE - 0.6 && Math.hypot(x - v.isle[n], y - v.isle[n + 1]) < 32) return 0.72; } return 1; },
  gauge: (v) => {
    const d = data(v), s = strain(v), name = d.name ?? 'THE ROOF';
    if (d.still) return null;
    if (v.isle[1] > 0) return { label: `${name} IS COMING IN`, k: 1, color: 0xff5a3a, urgent: true };
    return { label: s > 0.78 ? `${name}: ANY MOMENT` : s > 0.45 ? `${name} IS GROANING` : `${name} IS HOLDING`, k: s, color: mixC(0xc8b490, 0xff6a3a, clamp01(s * 1.1 - 0.2)), urgent: s > 0.78 };
  },
  lights: (v) => (data(v).jacks ?? []).map((j) => ({ x: j.x, y: j.y - 30, r: 120, a: 0.85 })),
  paint: ({ g, hi, air, v, t }) => {
    const d = data(v), s = strain(v), in_ = v.isle[1] > 0;
    if (d.still) return;
    (d.jacks ?? []).forEach((j) => jack(g, hi, j.x, j.y, s, v.isle[3] > 0 ? t * 7 : 0, in_, t));
    // It leaks before it falls.
    const n = in_ ? 22 : Math.round(clamp01((s - 0.4) / 0.6) * 15);
    for (let i = 0; i < n; i++) { const x = 40 + ((i * 317) % 1120), y = 100 + ((i * 191) % 600); dustFall(air, x, y, t + i * 0.37, 150, 0.3 + 0.35 * s, 0xc8b08a); }
    for (let i = 0; i < STONES; i++) {
      const q = AT + i * 3, x = v.isle[q], y = v.isle[q + 1], a = v.isle[q + 2] ?? 99;
      if (a > LIE) continue;
      if (a < 0) {
        const k = 1 + a / WARN;
        g.fillStyle(0x140c08, 0.2 + 0.4 * k); g.fillEllipse(x, y, 40 + 54 * k, 24 + 32 * k);
        g.lineStyle(3.5, k > 0.6 ? 0xff5a3a : 0xffb060, 0.55 + 0.4 * Math.sin(t * 14)); g.strokeEllipse(x, y, 94, 58);
        for (let c = 0; c < 5; c++) { const an = c * 1.26 + x; stroke(g, [{ x, y }, { x: x + Math.cos(an) * 20 * k, y: y + Math.sin(an) * 12 * k }, { x: x + Math.cos(an + 0.3) * 42 * k, y: y + Math.sin(an + 0.3) * 25 * k }], 2, 0x1a0e08, 0.7); }
        for (let c = 0; c < 4; c++) dustFall(air, x - 24 + c * 16, y, t * 1.4 + c * 0.3, 210, 0.35 + 0.5 * k, 0xe0c89a);
        if (k > 0.72) { const f = (k - 0.72) / 0.28; slabOf(air, x, y - 330 * (1 - f * f), 34, x * 7 + y, 0x8a7a66, t * 5); }
      } else { const f = clamp01((LIE - a) / 0.8); g.fillStyle(0x140c08, 0.35 * f); g.fillEllipse(x, y + 7, 88, 32); for (const [dx, dy, r] of [[-20, 4, 17], [19, 5, 15], [1, -4, 24], [-4, 11, 11]]) slabOf(g, x + dx, y + dy, r * (0.6 + 0.4 * f), x + dx * 3, 0x8a7a66, 0, f); }
    }
  },
  onFx: (_k, [x, y]) => ({ ms: 620, paint: ({ hi, air }, k) => {
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + x, r = 26 + k * 62; hi.fillStyle(i % 2 ? 0xc8b08a : 0xa89070, 0.45 * (1 - k)); hi.fillCircle(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.55, 13 + k * 15); }
    for (let i = 0; i < 10; i++) { const a = i * 2.1 + y; air.fillStyle(0x5a4c3e, 1 - k); air.fillRect(x + Math.cos(a) * 74 * k, y + Math.sin(a) * 40 * k - Math.sin(k * 3.14) * 40, 7, 6); }
  } }),
};

/** A screw-jack with its head against the roof: somewhere to be when it comes in. */
function jack(g: G, hi: G, x: number, y: number, s: number, turn: number, on: boolean, t: number): void {
  g.fillStyle(0xffd070, on ? 0.13 : 0.045); g.fillEllipse(x, y + 6, SAFE * 2, SAFE * 1.2);
  g.lineStyle(on ? 4 : 2, 0xffd070, on ? 0.7 + 0.3 * Math.sin(t * 10) : 0.32); g.strokeEllipse(x, y + 6, SAFE * 2, SAFE * 1.2);
  g.fillStyle(0x0c0806, 0.5); g.fillEllipse(x, y + 8, 64, 22);
  g.fillStyle(0x14100e, 1); g.fillTriangle(x - 28, y + 8, x + 28, y + 8, x, y - 30); g.fillStyle(0x5c5854, 1); g.fillTriangle(x - 23, y + 5, x + 23, y + 5, x, y - 25); g.fillStyle(0x8c8882, 1); g.fillTriangle(x - 23, y + 5, x - 9, y + 5, x - 1, y - 22);
  const top = y - 104 + s * 12;
  hi.fillStyle(0x14100e, 1); hi.fillRect(x - 8, top, 16, y - 14 - top); hi.fillStyle(0x9a948c, 1); hi.fillRect(x - 5.5, top, 11, y - 16 - top);
  for (let i = 0; i < 9; i++) { const yy = top + 8 + ((i * 9 + turn * 6) % 78); if (yy < y - 20) { hi.lineStyle(2.5, 0x4a4642, 1); hi.lineBetween(x - 6, yy + 2, x + 6, yy - 2); } }
  hi.fillStyle(0x140c08, 1); hi.fillRoundedRect(x - 44, top - 15, 88, 17, 3); hi.fillStyle(0x8a6238, 1); hi.fillRoundedRect(x - 41, top - 12, 82, 11, 2); hi.fillStyle(0xb88a54, 1); hi.fillRect(x - 41, top - 12, 82, 3); hi.fillStyle(0x3c3a38, 1); hi.fillRect(x - 24, top - 13, 7, 14); hi.fillRect(x + 17, top - 13, 7, 14);
  const w = Math.cos(turn) * 27; hi.lineStyle(8, 0x14100e, 1); hi.lineBetween(x - w, y - 30 - Math.sin(turn) * 7, x + w, y - 30 + Math.sin(turn) * 7); hi.lineStyle(4.5, 0xd8a048, 1); hi.lineBetween(x - w, y - 30 - Math.sin(turn) * 7, x + w, y - 30 + Math.sin(turn) * 7); hi.fillStyle(0xe85a3a, 1); hi.fillCircle(x - w, y - 30 - Math.sin(turn) * 7, 5.5); hi.fillCircle(x + w, y - 30 + Math.sin(turn) * 7, 5.5);
  // A lamp hung on it.
  hi.fillStyle(0x14100e, 1); hi.fillRoundedRect(x + 12, y - 72, 13, 18, 3); hi.fillStyle(0xffd878, 1); hi.fillRoundedRect(x + 14.5, y - 69, 8, 12, 2); hi.fillStyle(0xffd070, 0.12); hi.fillCircle(x + 18, y - 63, 24 + Math.sin(t * 9) * 2);
}
