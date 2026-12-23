import { glow, mixC, type G } from '../../../../isles/art/IsleArt';
import { CARD_BLACK, CARD_RED, GILT, GILT_DARK, GILT_LIT, IVORY, MAHOGANY, MAHOGANY_LIT, POCKET_GREEN, suitPip } from '../../../../isles/content/fate/isle/house/art';
import type { Husk } from '../../../Husk';
import { clamp01, dist, type Host, type Rule, type View } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { spray } from '../kit';
import { coinBurst, dieFace, pedestal, slab, wedge } from './bits';

/** What the Wheel can land on, in the order the pockets go round. */
export const QUICK = 0, LEAD = 1, HEARTS = 2, GLASS = 3, DICE = 4, DARK = 5, REST = 6;
const POCKETS: { name: string; says: string; color: number; ink: string }[] = [
  { name: 'QUICKSTEP', says: 'everybody hurries', color: 0x2a7ac8, ink: '#9adcff' },
  { name: 'LEAD BOOTS', says: 'everybody trudges', color: 0x4a4a58, ink: '#d0d0e0' },
  { name: 'HEARTS', says: 'whoever wounds, mends', color: CARD_RED, ink: '#ff9aa8' },
  { name: 'GLASS JAWS', says: 'every blow lands harder', color: 0x7a3ab0, ink: '#e0b0ff' },
  { name: 'LOADED DICE', says: 'mind your head', color: 0xc87a1a, ink: '#ffd070' },
  { name: 'LIGHTS OUT', says: 'they cannot see you either', color: CARD_BLACK, ink: '#c8c8ff' },
  { name: 'THE HOUSE RESTS', says: 'no rule at all', color: POCKET_GREEN, ink: '#a8ffb8' },
];
const N = POCKETS.length, HOLDS = 17, SPINS = 5.5, FALL = 1.5, DIE_R = 62;

export interface WheelData { /** Where this room's repeater of the Wheel stands. */ wheel: Pt; /** Which pockets it may land on here. */ deck?: number[]; /** Seconds before the first spin. */ quiet?: number }
const data = (v: View): WheelData => (v.def.data ?? {}) as unknown as WheelData;
/** The rule that is true just now, or -1 while the Wheel is turning. */
export const ruleNow = (v: View): number => v.isle[0] ?? -1;

function deal(h: Host, not: number): number {
  const deck = (data(h).deck ?? [QUICK, LEAD, HEARTS, GLASS, DICE, DARK, REST]).filter((q) => q !== not);
  return deck[Math.floor(h.rnd() * deck.length)] ?? REST;
}
/** v: [the rule now (−1: turning), seconds left of it (or of the spin), what it will land on, leaned on, then two dice falling: x, y, seconds (≤ 0 none)]. */
export const wheel: Rule = {
  begin: (h) => { h.v.push(REST, data(h).quiet ?? 6, -1, 0, 0, 0, 0, 0, 0, 0, 0); },
  tick: (h) => {
    const v = h.v, was = v[1];
    v[1] = Math.max(0, was - h.dt);
    if (v[0] < 0) {
      // Clack, clack… clack.
      const click = (s: number) => Math.floor(Math.sqrt(s) * 7);
      if (click(was) !== click(v[1])) h.sfx('clock-tick', 0.35);
      if (v[1] <= 0) { v[0] = v[2]; v[1] = HOLDS; v[2] = -1; h.sfx(v[0] === REST ? 'shield-up' : 'judgement', 0.55); h.fx('land', data(h).wheel.x, data(h).wheel.y); }
    } else if (v[1] <= 0) { v[2] = deal(h, v[0]); v[0] = -1; v[1] = SPINS; v[3] = 0; h.sfx('dice', 0.6); }
    // Glass: everything breaks sooner. Bosses mind their own.
    for (const k of h.husks) if (!k.variant.isBoss) k.incomingDamageMultiplier = v[0] === GLASS ? 1.65 : 1;
    for (const n of [5, 8]) {
      if (v[n + 2] > 0) {
        v[n + 2] -= h.dt;
        if (v[n + 2] <= 0) { v[n + 2] = 0; h.blast(v[n], v[n + 1], DIE_R, 0xf2e8d0, 24, 85); h.fx('die', v[n], v[n + 1], 1 + Math.floor(h.rnd() * 6)); }
      } else if (v[0] === DICE && v[1] > 2 && h.rnd() < h.dt * 0.55) {
        // As likely to fall by one of them as by one of you.
        const d = h.rnd() < 0.5 && h.husks.length ? h.husks[Math.floor(h.rnd() * h.husks.length)] : h.people[Math.floor(h.rnd() * h.people.length)];
        if (d) { const p = h.nav.nearest(d.x + (h.rnd() - 0.5) * 110, d.y + (h.rnd() - 0.5) * 90); v[n] = p.x; v[n + 1] = p.y; v[n + 2] = FALL; h.sfx('dice', 0.4); }
      }
    }
  },
  focus: (v, _who, see) => { if (v.v[0] < 0 && !v.v[3] && v.v[1] > 0.4) see(0, data(v).wheel.x, data(v).wheel.y + 26, 'Lean on the Wheel: one pocket on', 0, 62); },
  use: (h, _k, p) => { if (!p.tap || h.v[3] || h.v[0] >= 0) return; h.v[2] = (h.v[2] + 1) % N; h.v[3] = 1; h.v[1] = Math.max(1.4, h.v[1]); h.sfx('clang', 0.6); h.fx('lean', data(h).wheel.x, data(h).wheel.y); },
  speed: (v, who) => { const r = v.v[0]; return r === QUICK ? 1.3 : r === LEAD ? (who < 0 ? 0.6 : 0.72) : 1; },
  // In the dark they only know you are there when they are nearly on you.
  pace: (h, k) => (h.v[0] === DARK && !k.variant.isBoss && !h.nearest(k.x, k.y, 210) ? 0.3 : 1),
  danger: (v, x, y) => [5, 8].some((n) => v.v[n + 2] > 0 && Math.hypot(x - v.v[n], y - v.v[n + 1]) < DIE_R + 18),
  killed: (h, k) => { if (h.v[0] !== HEARTS) return; const p = h.nearest(k.x, k.y, 300); if (p) { h.heal(p.id, 0.06); h.fx('heart', k.x, k.y, p.x, p.y); } },
  bitten: (h, p, n) => {
    // Twelve and over, so that the extra never counts as another bite.
    if (h.v[0] === GLASS && n > 12) h.hurt(p.id, 7);
    if (h.v[0] !== HEARTS) return;
    const k = h.husks.reduce<Husk | null>((a, q) => (!a || dist(q, p) < dist(a, p) ? q : a), null);
    if (k && dist(k, p) < 90 && !k.variant.isBoss) { k.hp = Math.min(k.maxHp, k.hp + k.maxHp * 0.25); h.fx('heart', p.x, p.y, k.x, k.y); }
  },
  dark: (v) => (v.v[0] === DARK ? Math.max(v.def.dark ?? 0, 0.6) : v.def.dark ?? 0),
  lights: (v) => { const w = data(v).wheel; return v.v[0] === DARK && w ? [{ ...w, r: 110 }, ...v.everyone().map((p) => ({ x: p.x, y: p.y, r: 130, a: 0.85 }))] : []; },
  gauge: (v) => {
    const [now, s, next] = v.v;
    if (now === undefined) return null;
    if (now < 0) return { label: `${POCKETS[next]?.name ?? '…'} in ${Math.ceil(s)}`, k: s / SPINS, color: POCKETS[next]?.color === CARD_BLACK ? 0x8a8ad8 : POCKETS[next]?.color ?? GILT, urgent: true };
    return { label: `${POCKETS[now].name} ${Math.ceil(s)}s`, k: s / HOLDS, color: now === DARK ? 0x8a8ad8 : POCKETS[now].color, urgent: s < 3 && now !== REST };
  },
  paint: (p) => {
    const { g, hi, air, v, t, ring, text } = p, [now, s, next, leaned] = v.v, w = data(v).wheel;
    if (now === undefined) return;
    if (w) {
      const show = now < 0 ? next : now, a = -((show + 0.5) / N) * Math.PI * 2 - Math.PI / 2 + (now < 0 ? s * s * 0.9 : 0);
      prizeWheel(g, w.x, w.y - 34, 50, a, now);
      if (now < 0) { glow(air, w.x, w.y - 34, 74, GILT_LIT, 0.05 + 0.02 * Math.sin(t * 12), 3); if (!leaned) ring(w.x, w.y + 30, 36, GILT_LIT); }
      text('wheel-name', w.x, w.y + 46, POCKETS[show].name, 14, POCKETS[show].ink, now < 0 ? 0.65 + 0.35 * Math.sin(t * 9) : 1);
      text('wheel-says', w.x, w.y + 61, now < 0 ? (leaned ? 'no more bets' : 'still turning') : POCKETS[show].says, 10, '#f2e8d0', 0.9);
    }
    // What it has done to everybody.
    const all: (Pt & { h: boolean; v: number })[] = now < 0 || now === REST || now === DARK || now === DICE ? [] : [...v.everyone().map((q) => ({ x: q.x, y: q.y, h: false, v: q.id })), ...v.husks.map((q) => ({ x: q.x, y: q.y, h: true, v: Math.round(q.x) }))];
    all.forEach((q, i) => {
      if (now === QUICK) for (let n = 0; n < 3; n++) { const u = (t * 2.4 + n / 3 + i * 0.3) % 1; g.lineStyle(3, 0x9adcff, 0.6 * (1 - u)); g.lineBetween(q.x - 22 - u * 26, q.y + 6 + n * 6, q.x - 38 - u * 30, q.y + 6 + n * 6); g.lineBetween(q.x + 22 + u * 26, q.y + 6 + n * 6, q.x + 38 + u * 30, q.y + 6 + n * 6); }
      if (now === LEAD) { const bx = q.x + 27, by = q.y + 24; for (let n = 0; n < 4; n++) { g.lineStyle(2, 0x9a9aa8, 1); g.strokeCircle(q.x + 5 + n * 5, q.y + 20 + n, 3); } g.fillStyle(0x0c0c12, 1); g.fillCircle(bx, by, 10); g.fillStyle(0x3c3c48, 1); g.fillCircle(bx, by, 8); g.fillStyle(0x9a9aaa, 0.8); g.fillCircle(bx - 3, by - 3, 2.4); }
      if (now === HEARTS) { const u = (t * 0.7 + i * 0.37) % 1; suitPip(air, q.x + Math.sin(t * 3 + i) * 5, q.y - 34 - u * 16, 6, 'heart', q.h ? 0xa82a4a : 0xff6a80, 1 - u); }
      if (now === GLASS) { const u = (t + i * 0.4) % 1.6; hi.lineStyle(2, 0xf0d8ff, 0.75); const x = q.x + 13, y = q.y - 16; hi.lineBetween(x - 9, y - 9, x - 1, y); hi.lineBetween(x - 1, y, x - 7, y + 8); hi.lineBetween(x - 1, y, x + 6, y + 4); if (u < 0.35) { hi.fillStyle(0xffffff, 1 - u / 0.35); hi.fillTriangle(x - 2, y - 8, x + 2, y - 8, x, y - 14 - u * 14); hi.fillTriangle(x - 2, y - 8, x + 2, y - 8, x, y - 2 + u * 14); } }
    });
    for (const n of [5, 8]) { // A die the size of a wardrobe, and where it is going to be.
      const left = v.v[n + 2]; if (left <= 0) continue;
      const x = v.v[n], y = v.v[n + 1], k = 1 - left / FALL, f = Math.max(0, (k - 0.35) / 0.65), up = 520 * (1 - f * f), tw = Math.floor(t * 14) % 6;
      g.fillStyle(0x0a0604, 0.2 + 0.35 * k); g.fillEllipse(x, y + 6, DIE_R * 2 * (0.4 + 0.6 * k), DIE_R * 1.3 * (0.4 + 0.6 * k)); g.lineStyle(4, 0xffb04a, 0.55 + 0.4 * Math.sin(t * 18)); g.strokeEllipse(x, y + 6, DIE_R * 2, DIE_R * 1.3);
      if (f > 0) { const ky = 0.55 + 0.45 * Math.abs(Math.sin(t * 9)); dieFace(air, x, y - up - 20, 66, 66 * ky, tw + 1); dieFace(air, x, y - up - 20 + 33 * ky + 33 * (1 - ky) + 2, 66, 66 * (1.05 - ky), ((tw + 2) % 6) + 1, 0.28); }
    }
  },
  onFx: (kind, [x, y, a, b]) => kind === 'die' ? { ms: 1500, paint: ({ g, hi }, k) => { const e = clamp01((1 - k) * 4); if (k < 0.3) spray(hi, x, y, k / 0.3, 90, 14, 0xf2e8d0); dieFace(g, x, y - 14 * Math.max(0, Math.sin(k * 20)) * (1 - k), 60 * e, 60 * e, a); } }
    : kind === 'heart' ? { ms: 480, paint: ({ hi }, k) => suitPip(hi, x + (a - x) * k, y + (b - y) * k - Math.sin(k * 3.1) * 40, 10, 'heart', 0xff5a74, 1 - k * 0.4) }
      : kind === 'lean' ? { ms: 420, paint: ({ hi }, k) => spray(hi, x + 40, y - 34, k, 60, 9, GILT_LIT) }
        : { ms: 600, paint: ({ hi }, k) => coinBurst(hi, x, y - 34, k, 10, 90) },
};

/** A repeater: the House's great Wheel, in small, on a stand. The pointer is at the top. */
function prizeWheel(g: G, x: number, y: number, r: number, a: number, now: number): void {
  pedestal(g, x, y + 66, 34, 40);
  for (const s of [-1, 1]) { g.lineStyle(9, 0x140c04, 1); g.lineBetween(x + s * 14, y + 34, x, y); g.lineStyle(5, GILT_DARK, 1); g.lineBetween(x + s * 14, y + 34, x, y); }
  g.fillStyle(0x120806, 1); g.fillCircle(x, y, r + 9); g.fillStyle(MAHOGANY, 1); g.fillCircle(x, y, r + 6); g.fillStyle(MAHOGANY_LIT, 1); g.fillEllipse(x - 5, y - 6, r * 1.9, r * 1.86); g.lineStyle(2.5, GILT, 1); g.strokeCircle(x, y, r + 3);
  const q = (Math.PI * 2) / N;
  POCKETS.forEach((p, i) => { wedge(g, x, y, 0, r, a + i * q, a + (i + 1) * q, now >= 0 && i !== now ? mixC(p.color, 0x100808, 0.35) : p.color); });
  POCKETS.forEach((_, i) => { const e = a + i * q, m = e + q / 2; g.lineStyle(2, GILT, 1); g.lineBetween(x, y, x + Math.cos(e) * r, y + Math.sin(e) * r); g.fillStyle(IVORY, 1); g.fillCircle(x + Math.cos(e) * (r + 1), y + Math.sin(e) * (r + 1), 2.6); icon(g, i, x + Math.cos(m) * r * 0.64, y + Math.sin(m) * r * 0.64, 8.5); });
  g.fillStyle(0x140c04, 1); g.fillCircle(x, y, 10); g.fillStyle(GILT, 1); g.fillCircle(x, y, 8); g.fillStyle(GILT_LIT, 1); g.fillCircle(x - 2, y - 2, 3.4);
  slab(g, [{ x: x - 8, y: y - r - 14 }, { x: x + 8, y: y - r - 14 }, { x, y: y - r + 6 }], CARD_RED, 0x140c04, 2.5); g.fillStyle(GILT_LIT, 1); g.fillCircle(x, y - r - 11, 3);
}
/** A rule, as a picture. */
export function icon(g: G, i: number, x: number, y: number, s: number): void {
  if (i === QUICK) { // A shoe with a wing on it.
    slab(g, [{ x: x - s * 0.8, y: y - s * 0.4 }, { x: x - s * 0.1, y: y - s * 0.4 }, { x: x + s * 0.1, y: y + s * 0.15 }, { x: x + s, y: y + s * 0.35 }, { x: x + s, y: y + s * 0.8 }, { x: x - s * 0.8, y: y + s * 0.8 }], IVORY, 0x101828, 1.5);
    for (let n = 0; n < 3; n++) { g.lineStyle(2.2, 0xffffff, 1); g.lineBetween(x - s * 0.5, y - s * 0.1, x - s * 1.2, y - s * (0.9 - n * 0.4)); }
  } else if (i === LEAD) { slab(g, [{ x: x - s * 0.5, y: y - s * 0.35 }, { x: x + s * 0.5, y: y - s * 0.35 }, { x: x + s * 0.9, y: y + s * 0.85 }, { x: x - s * 0.9, y: y + s * 0.85 }], 0xb8b8c8, 0x101018, 1.5); g.lineStyle(2.4, 0xd8d8e4, 1); g.strokeCircle(x, y - s * 0.65, s * 0.3); } else if (i === HEARTS) suitPip(g, x, y, s * 0.95, 'heart', 0xffd0d8);
  else if (i === GLASS) { slab(g, [{ x: x - s * 0.7, y: y - s * 0.9 }, { x: x + s * 0.7, y: y - s * 0.9 }, { x: x + s * 0.15, y: y + s * 0.15 }, { x: x - s * 0.15, y: y + s * 0.15 }], 0xf0e0ff, 0x201030, 1.5); g.lineStyle(2, 0xf0e0ff, 1); g.lineBetween(x, y + s * 0.1, x, y + s * 0.8); g.lineBetween(x - s * 0.5, y + s * 0.85, x + s * 0.5, y + s * 0.85); g.lineStyle(1.6, 0x4a1a70, 1); g.lineBetween(x - s * 0.1, y - s * 0.9, x + s * 0.15, y - s * 0.5); g.lineBetween(x + s * 0.15, y - s * 0.5, x - s * 0.12, y - s * 0.15); } else if (i === DICE) dieFace(g, x, y, s * 1.5, s * 1.5, 5);
  else if (i === DARK) { g.fillStyle(0xe8e8ff, 1); g.fillCircle(x, y, s * 0.85); g.fillStyle(CARD_BLACK, 1); g.fillCircle(x + s * 0.38, y - s * 0.2, s * 0.72); } else suitPip(g, x, y, s * 0.95, 'club', 0xd8ffe0);
}
