import { clamp01, type Host, type Rule, type View } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { spray } from '../kit';
import { GOLD, VENOM, kettle } from './art';

/** `kettles`: where Tansy has left some. `troughs`: raw venom underfoot, except on `boards`. */
/** `side`: which part of a divided room a spot is in. Nobody is sent to a kettle on another side. */
export interface VenomData { kettles: Pt[]; side?(p: Pt): number; troughs?: { x: number; y: number; w: number; h: number }[]; boards?: { x: number; y: number; w: number; h: number }[] }

/** Seven people, then a kettle each: v[0–6] venom 0–1, v[7+] doses. */
const SEATS = 7, SHARE = 122, BREW = 19;
export const seat = (id: number): number => (id >= 10 ? 4 + id - 10 : id);
const data = (v: View): VenomData => (v.def.data ?? { kettles: [] }) as unknown as VenomData;
/** How far gone somebody is, for anything that wants to know. */
export const venomOf = (v: View, id: number): number => v.isle[seat(id)] ?? 0;
/** Host only: more of it, or less. */
export function dose(h: Host, id: number, by: number): void { const i = seat(id); if (h.isle.length > i) h.isle[i] = clamp01(h.isle[i] + by); }
const within = (r: { x: number; y: number; w: number; h: number }, x: number, y: number): boolean => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
export const inTrough = (v: View, x: number, y: number): boolean => { const d = data(v); return (d.troughs ?? []).some((r) => within(r, x, y)) && !(d.boards ?? []).some((r) => within(r, x, y)); };

/** YOU ARE ALREADY POISONED. It climbs; a dose brings it down, for everybody standing close. */
export const venom: Rule = {
  begin: (h) => { for (let i = 0; i < SEATS; i++) h.v.push(0.12); for (let i = 0; i < data(h).kettles.length; i++) h.v.push(i ? 0.5 : 1); },
  tick: (h) => {
    const v = h.v;
    for (let i = SEATS; i < v.length; i++) v[i] = Math.min(2, v[i] + h.dt / BREW);
    for (const p of h.people) {
      const i = seat(p.id), was = v[i];
      v[i] = clamp01(was + h.dt / (p.bot ? 105 : h.party === 1 ? 84 : 70) + (inTrough(h, p.x, p.y) ? h.dt * 0.17 : 0));
      if (was < 0.75 && v[i] >= 0.75 && !p.bot) h.sfx('status-poison', 0.7);
      if (v[i] >= 1 && Math.floor(h.age / 0.8) !== Math.floor((h.age - h.dt) / 0.8)) h.hurt(p.id, 7);
    }
  },
  bitten: (h, p) => { h.v[seat(p.id)] = clamp01(h.v[seat(p.id)] + 0.04); },
  speed: (v, who) => { const k = who < 0 ? 0 : v.isle[seat(who)] ?? 0; return k > 0.97 ? 0.76 : k > 0.75 ? 0.88 : 1; },
  gauge: (v) => {
    const k = v.v[seat(v.mySlot)] ?? 0;
    return { label: k >= 0.97 ? 'IT HAS YOU. DRINK' : k > 0.75 ? 'FIND A KETTLE' : `VENOM ${Math.round(k * 100)}%`, k, color: k > 0.75 ? 0xd86aff : VENOM, urgent: k > 0.75 };
  },
  focus: (v, who, see) => { data(v).kettles.forEach((q, i) => { if ((v.v[SEATS + i] ?? 0) >= 1 && (v.v[seat(who)] ?? 0) > 0.2) see(i, q.x, q.y + 16, 'Pour a dose. Everybody close gets some', 0, 62); }); },
  use: (h, i, p) => {
    if (h.v[SEATS + i] < 1 || !(p.tap || p.bot || h.v[seat(p.id)] > 0.6)) return;
    const at = data(h).kettles[i]; h.v[SEATS + i] -= 1; h.fx('dose', at.x, at.y);
    for (const q of h.people) if (Math.hypot(q.x - at.x, q.y - at.y) < SHARE) { dose(h, q.id, -0.62); h.heal(q.id, 0.08); }
  },
  onFx: (_k, [x, y]) => ({ ms: 900, sound: 'potion-drink', paint: ({ g, hi }, k) => { g.lineStyle(6 * (1 - k), GOLD, 1 - k); g.strokeCircle(x, y, SHARE * Math.min(1, k * 2.2)); g.fillStyle(GOLD, 0.2 * (1 - k)); g.fillCircle(x, y, SHARE * Math.min(1, k * 2.2)); spray(hi, x, y - 30, k, 70, 12, 0xffe0a0); } }),
  paint: ({ g, hi, air, v, t, ring, arrow }) => {
    const mine = v.v[seat(v.mySlot)] ?? 0;
    data(v).kettles.forEach((q, i) => {
      const n = v.v[SEATS + i] ?? 0; kettle(g, hi, q.x, q.y, n, t);
      if (n >= 1 && mine > 0.45) { ring(q.x, q.y + 6, 40, GOLD); g.lineStyle(2, GOLD, 0.35); g.strokeCircle(q.x, q.y, SHARE); }
      if (n >= 1 && mine > 0.72) arrow(q.x, q.y - 88 + Math.sin(t * 7) * 6, Math.PI / 2, GOLD);
      if (n < 1) { g.lineStyle(4, GOLD, 0.55); g.beginPath(); g.arc(q.x, q.y + 6, 34, -1.57, -1.57 + 6.28 * n); g.strokePath(); }
    });
    // It shows on people: a sheen at the feet, then bubbles, then worse.
    for (const p of v.everyone()) {
      const k = v.v[seat(p.id)] ?? 0; if (k < 0.4) continue;
      const c = k > 0.75 ? 0xc05aff : VENOM; g.fillStyle(c, 0.1 + 0.16 * k); g.fillEllipse(p.x, p.y + 15, 46 + 10 * k, 20 + 5 * k); g.lineStyle(2.5, c, 0.3 + 0.4 * k); g.strokeEllipse(p.x, p.y + 15, 46 + 10 * k, 20 + 5 * k);
      for (let i = 0; i < Math.floor(k * 6); i++) { const u = (t * 0.7 + i * 0.29) % 1; hi.fillStyle(c, 0.8 * (1 - u)); hi.fillCircle(p.x + Math.sin(i * 5 + t) * 17, p.y + 10 - u * 40, 3.4 * (1 - u * 0.5)); }
    }
    if (mine > 0.66) { // The edges of things go.
      const a = clamp01((mine - 0.66) / 0.34) * (0.75 + 0.25 * Math.sin(t * (4 + mine * 4))), c = mine > 0.9 ? 0x6a1a9a : 0x3a5a10;
      for (let i = 0; i < 5; i++) { const w = 26 + i * 24; air.fillStyle(c, 0.12 * a); air.fillRect(0, 0, w, 800); air.fillRect(1200 - w, 0, w, 800); air.fillRect(0, 0, 1200, w * 0.7); air.fillRect(0, 800 - w * 0.7, 1200, w * 0.7); }
    }
  },
};

/** Every room's own rule: the bots, and anybody with sense, go for a dose before it is too late. It must come before the work, so it is not the isle's. */
export const doses: Rule = {
  jobs: (h, p) => {
    const k = venomOf(h, p.id);
    if (k < (h.carrying(p.id) >= 0 ? 0.93 : p.bot ? 0.74 : 0.7)) return [];
    return data(h).kettles.map((q, i) => ({ q, i })).filter(({ q, i }) => (h.isle[SEATS + i] ?? 0) >= 1 && (!data(h).side || data(h).side!(q) === data(h).side!(p))).sort((a, b) => Math.hypot(a.q.x - p.x, a.q.y - p.y) - Math.hypot(b.q.x - p.x, b.q.y - p.y)).slice(0, 1)
      .map(({ q, i }) => ({ key: `dose${i}`, x: q.x, y: q.y + 30, work: true, all: true, near: 36 }));
  },
};
