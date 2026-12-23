import { glow, mixC, mulberry, shadow, type G } from '../../../../isles/art/IsleArt';
import { BAIZE, BAIZE_DEEP, BAIZE_LIT, CARD_BLACK, CARD_RED, CARD_RED_DEEP, chipStack, gamingTable, GILT, GILT_DARK, GILT_LIT, greenLamp, IVORY, MAHOGANY, MAHOGANY_DEEP, MAHOGANY_LIT, POCKET_GREEN, VELVET, wheelSeal } from '../../../../isles/content/fate/isle/house/art';
import { clamp01, dist, isleHusk, type Host, type Job, type Script, type View } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { spray } from '../kit';
import { cardBurst, chipPile, coinBurst, dieFace, wedge } from './bits';

export const nearFirst = (p: Pt, jobs: Job[]): Job[] => jobs.sort((a, b) => dist(a, p) - dist(b, p));
const TAU = Math.PI * 2;

// ── 1. Rouge ou noir ─────────────────────────────────────────────────

/** The big wheel, let into the floor. Its hub is the only thing in the way. */
export const BIG: Pt & { r: number; hub: number } = { x: 600, y: 405, r: 292, hub: 58 };
const W = 12, Q = TAU / W, BET = 8, RESULT = 2.1;
const RED = 0, BLACK = 1, ZERO = 2;
/** What the croupier calls each round, and what he changes it to with three seconds left. */
const CALLS: { say: number; then?: number }[] = [{ say: RED }, { say: BLACK }, { say: BLACK, then: RED }, { say: RED, then: BLACK }, { say: RED, then: ZERO }];
const colourAt = (v: View, x: number, y: number): number => {
  const d = Math.hypot(x - BIG.x, y - BIG.y);
  if (d > BIG.r - 6 || d < BIG.hub - 6) return -1;
  const i = Math.floor((((Math.atan2(y - BIG.y, x - BIG.x) - v.v[2]) % TAU) + TAU) % TAU / Q) % W;
  return i === 0 && v.v[3] === ZERO ? ZERO : i % 2;
};
/** v: [rounds won, seconds left, the wheel's angle, the colour called, running (1) or paying out (0), who was right (0–1), changed his mind]. */
export const rouge: Script = {
  name: 'rouge ou noir on the great wheel',
  crew: 4,
  begin: (h) => { h.v.push(0, BET + 5, 0, RED, 1, 0, 0); h.tally(0, CALLS.length); },
  tick: (h) => {
    const v = h.v, call = CALLS[Math.min(CALLS.length - 1, v[0])], was = v[1];
    v[1] = Math.max(0, was - h.dt);
    v[2] = (v[2] + spin(h) * h.dt) % TAU;
    if (!v[4]) {
      if (v[1] > 0) return;
      if (v[0] >= CALLS.length) { h.done(); return; }
      const next = CALLS[v[0]]; v[4] = 1; v[1] = BET; v[3] = next.say; v[6] = 0; h.sfx('whistle', 0.4);
      return;
    }
    h.timer(v[1]);
    if (Math.ceil(was) !== Math.ceil(v[1])) h.sfx(v[1] < 3 ? 'countdown-tick' : 'clock-tick', 0.45);
    if (call.then !== undefined && !v[6] && v[1] <= (call.then === ZERO ? 5.6 : h.party === 1 ? 4.6 : 4)) {
      v[6] = 1; v[3] = call.then; h.sfx('ui-denied', 0.8); h.fx('swap', call.then);
      h.say(call.then === ZERO ? 'ZERO! He has called ZERO! The one green pocket, everybody in it!' : 'He has changed his mind. He is allowed to. It is his wheel.');
    }
    if (v[1] > 0) return;
    // The ball drops. It is true for the dead as well.
    const right = h.people.filter((p) => colourAt(h, p.x, p.y) === v[3]), share = right.length / Math.max(1, h.people.length);
    for (const p of h.people) if (!right.includes(p)) { h.hurt(p.id, 30); const d = dist(p, BIG) || 1; h.shove(p.id, ((p.x - BIG.x) / d) * 420, ((p.y - BIG.y) / d) * 420); h.fx('bust', p.x, p.y); }
    for (const k of h.husks) if (colourAt(h, k.x, k.y) !== v[3] && dist(k, BIG) < BIG.r) { h.fx('bust', k.x, k.y); k.takeForeignDamage(150); }
    v[4] = 0; v[1] = RESULT; v[5] = share; h.fx('drop', v[3]); h.sfx('stone-slam', 0.5);
    if (share >= 0.5) {
      v[0]++; h.tally(v[0], CALLS.length); h.sfx('jackpot', 0.6); h.shards(1);
      for (const p of right) h.heal(p.id, 0.05);
      if (v[0] === 2) { h.say('Two in a row. Now he has noticed you.'); h.summon(isleHusk('fate', 'croupier')); h.summon(isleHusk('fate', 'croupier')); }
      if (v[0] >= CALLS.length) h.say('Five! The House has never paid five! Look, the doors do not know what to do!');
    } else { h.sfx('error-popup', 0.7); h.say(right.length ? 'Half of you or more, or the House keeps it.' : 'Nobody. The House thanks you for playing.'); h.summon(null); }
    h.progress(v[0] / CALLS.length);
  },
  jobs: (h, p) => {
    if (!h.v[4] || h.v[1] > BET - 0.4) return [{ key: 'by', ...ringPt(h, p, 170), near: 40, all: true, many: true }];
    return [{ key: 'colour', ...pocketFor(h, p), near: 16, all: true, many: true }];
  },
  anchor: () => ({ x: BIG.x, y: BIG.y + 60, r: 240 }),
  // It takes you round with it.
  drift: (v, x, y) => { const d = Math.hypot(x - BIG.x, y - BIG.y); if (d > BIG.r || d < 20) return null; const w = spin(v); return { x: -(y - BIG.y) * w, y: (x - BIG.x) * w }; },
  goal: (v) => (!v.v[4] ? null : v.v[3] === ZERO ? 'ZERO! Get into the green pocket' : `${v.v[3] === RED ? 'ROUGE! Be standing on RED' : 'NOIR! Be standing on BLACK'} when the ball drops`),
  paint: (p) => {
    const { g, hi, air, v, t, ring, arrow, text } = p, [won, left, a, call, run, , changed] = v.v, { x, y, r, hub } = BIG;
    for (let i = 0; i < W; i++) {
      const c = i === 0 && call === ZERO ? ZERO : i % 2, a0 = a + i * Q, on = !!run && c === call, base = c === ZERO ? POCKET_GREEN : c === RED ? CARD_RED : 0x201c28;
      wedge(g, x, y, hub, r, a0, a0 + Q, base); wedge(g, x, y, r * 0.62, r * 0.93, a0 + 0.03, a0 + Q - 0.03, mixC(base, 0xffffff, 0.09)); wedge(g, x, y, hub + 4, r * 0.3, a0, a0 + Q, mixC(base, 0x000000, 0.25));
      if (on) wedge(g, x, y, hub, r, a0, a0 + Q, 0xffe8a0, 0.13 + 0.09 * Math.sin(t * 7));
      const m = a0 + Q / 2; // Its number, as gilt pips.
      for (let n = 0; n <= i % 3; n++) { g.fillStyle(GILT_LIT, 0.8); g.fillCircle(x + Math.cos(m + (n - (i % 3) / 2) * 0.09) * r * 0.84, y + Math.sin(m + (n - (i % 3) / 2) * 0.09) * r * 0.84, 4); }
      g.lineStyle(5, 0x140c04, 1); g.lineBetween(x + Math.cos(a0) * hub, y + Math.sin(a0) * hub, x + Math.cos(a0) * r, y + Math.sin(a0) * r); g.lineStyle(2.5, GILT, 1); g.lineBetween(x + Math.cos(a0) * hub, y + Math.sin(a0) * hub, x + Math.cos(a0) * r, y + Math.sin(a0) * r);
      if (on) for (const e of [a0 + 0.02, a0 + Q - 0.02]) { g.lineStyle(4, GILT_LIT, 0.6 + 0.4 * Math.sin(t * 7)); g.lineBetween(x + Math.cos(e) * (hub + 8), y + Math.sin(e) * (hub + 8), x + Math.cos(e) * (r - 6), y + Math.sin(e) * (r - 6)); }
    }
    g.lineStyle(4, GILT, 1); g.strokeCircle(x, y, r); g.lineStyle(2, GILT_DARK, 0.9); g.strokeCircle(x, y, r * 0.6);
    // The hub: a turret as tall as a man, four arms, going round with it.
    shadow(g, x + 6, y + 30, 150, 60, 0.4); g.fillStyle(0x140c04, 1); g.fillCircle(x, y, hub); g.fillStyle(MAHOGANY, 1); g.fillCircle(x, y, hub - 4); g.fillStyle(MAHOGANY_LIT, 1); g.fillEllipse(x - 5, y - 7, hub * 1.45, hub * 1.35);
    for (let i = 0; i < 4; i++) { const q = a * 1.6 + i * Math.PI / 2, ex = x + Math.cos(q) * 46, ey = y + Math.sin(q) * 46; g.lineStyle(12, 0x140c04, 1); g.lineBetween(x, y, ex, ey); g.lineStyle(7, GILT, 1); g.lineBetween(x, y, ex, ey); g.fillStyle(0x140c04, 1); g.fillCircle(ex, ey, 10); g.fillStyle(GILT_LIT, 1); g.fillCircle(ex, ey, 7.5); }
    // What he is calling, on a lamp over the hub where everybody can see it.
    const col = call === ZERO ? POCKET_GREEN : call === RED ? CARD_RED : 0x201c28, pop = run && (left > BET - 0.7 || (changed && Math.sin(t * 16) > 0)) ? 1.16 : 1;
    hi.fillStyle(0x140c04, 1); hi.fillCircle(x, y - 6, 39 * pop); hi.fillStyle(GILT, 1); hi.fillCircle(x, y - 6, 36 * pop); hi.fillStyle(run ? col : 0x3a3030, 1); hi.fillCircle(x, y - 6, 31 * pop); hi.fillStyle(0xffffff, 0.22); hi.fillEllipse(x - 8, y - 20, 32, 16);
    if (run) { text('call', x, y - 11, ['ROUGE', 'NOIR', 'ZERO'][call], 15, '#ffffff'); text('secs', x, y + 9, `${Math.ceil(left)}`, 16, left < 3 ? '#ffe08a' : '#ffffff'); }
    // The ball: round the rim, slower and slower, then in.
    const k = run ? 1 - left / BET : 1, hit = a + (pocketOf(call) + 0.5) * Q, run2 = run ? left * left * 0.42 : 0, ba = hit - run2, br = run ? r + 8 - Math.max(0, (k - 0.82) / 0.18) * r * 0.42 : r * 0.62, bx = x + Math.cos(ba) * br, by = y + Math.sin(ba) * br, hopY = run && k > 0.82 ? Math.abs(Math.sin(k * 60)) * 16 : 0;
    if (run) for (let i = 1; i < 7; i++) { const q = ba - i * 0.05 * Math.min(1, left * 0.4); air.fillStyle(0xffffff, 0.16 - i * 0.02); air.fillCircle(x + Math.cos(q) * br, y + Math.sin(q) * br, 13 - i); }
    g.fillStyle(0x000000, 0.4); g.fillEllipse(bx + 4, by + 9, 28, 14); hi.fillStyle(0x3a3428, 1); hi.fillCircle(bx, by - hopY, 15); hi.fillStyle(0xf8f4e8, 1); hi.fillCircle(bx, by - hopY, 13); hi.fillStyle(0xffffff, 1); hi.fillCircle(bx - 4, by - 5 - hopY, 4.5);
    // Are you all right where you are?
    if (run && !v.me.downed && v.me.hp > 0) { const ok = colourAt(v, v.me.x, v.me.y) === call; if (ok) ring(v.me.x, v.me.y + 12, 26, 0x8affb0); else { const q = pocketFor(v, { x: v.me.x, y: v.me.y, id: v.mySlot }); arrow(v.me.x + Math.cos(Math.atan2(q.y - v.me.y, q.x - v.me.x)) * 44, v.me.y + Math.sin(Math.atan2(q.y - v.me.y, q.x - v.me.x)) * 44, Math.atan2(q.y - v.me.y, q.x - v.me.x), 0xffe08a); ring(q.x, q.y, 30, 0xffe08a); } }
    for (let i = 0; i < won; i++) chipStack(g, 500 + i * 50, 772, 3 + i * 2, i % 2 ? CARD_BLACK : CARD_RED, 11);
  },
  onFx: (kind, [x, y]) => kind === 'drop' ? { ms: 900, paint: ({ air }, k) => { const c = x === ZERO ? 0x5affa0 : x === RED ? 0xff5a5a : 0xb0a8d0; air.lineStyle(12 * (1 - k), c, 1 - k); air.strokeCircle(BIG.x, BIG.y, 60 + k * 250); coinBurst(air, BIG.x, BIG.y - 30, k, 16, 180); } }
    : kind === 'swap' ? { ms: 600, paint: ({ air }, k) => { air.lineStyle(8 * (1 - k), GILT_LIT, 1 - k); air.strokeCircle(BIG.x, BIG.y - 6, 40 + k * 90); } }
      : { ms: 520, paint: ({ hi }, k) => { spray(hi, x, y, k, 70, 10, 0xff6a4a); cardBurst(hi, x, y, k, 5, 60); } },
};
function spin(v: View): number { return (v.v[0] % 2 ? -1 : 1) * (0.09 + v.v[0] * 0.022) * (v.v[4] ? 1 : 0.35); }
function pocketOf(call: number): number { return call === ZERO ? 0 : call === RED ? 4 : 3; }
function ringPt(v: View, p: Pt & { id: number }, r: number): Pt { const a = v.v[2] + p.id * 1.3; return { x: BIG.x + Math.cos(a) * r, y: BIG.y + Math.sin(a) * r }; }
/** The nearest wedge that would do, and a place in it that is this person's own. */
function pocketFor(v: View, p: Pt & { id: number }): Pt {
  const call = v.v[3], a = Math.atan2(p.y - BIG.y, p.x - BIG.x), lane = 150 + (p.id % 4) * 26;
  let best = 0, bd = 9;
  for (let i = 0; i < W; i++) { if (call === ZERO ? i !== 0 : i % 2 !== call) continue; const m = v.v[2] + (i + 0.5) * Q, d = Math.abs(Math.atan2(Math.sin(m - a), Math.cos(m - a))); if (d < bd) { bd = d; best = m; } }
  return { x: BIG.x + Math.cos(best) * lane, y: BIG.y + Math.sin(best) * lane };
}
/** The hall round it, painted once. */
export function rouletteHall(g: G): void {
  const r = mulberry(41), { x, y } = BIG;
  g.fillStyle(MAHOGANY_DEEP, 1); g.fillRect(0, 0, 1200, 800);
  for (let i = 0; i < 25; i++) for (let j = 0; j < 17; j++) { const c = (i + j) % 2 ? CARD_RED_DEEP : 0x1c1620; g.fillStyle(mixC(c, 0xffffff, r() * 0.05), 1); g.fillRect(i * 48, j * 48, 48, 48); g.lineStyle(1, 0x3a2028, 0.5); g.strokeRect(i * 48, j * 48, 48, 48); if (r() < 0.06) { g.lineStyle(2, 0x0a0608, 0.7); g.lineBetween(i * 48 + r() * 48, j * 48, i * 48 + r() * 48, j * 48 + 48); } }
  // Walls: velvet, gilt, and the way through at top and bottom.
  for (const [wy, h] of [[0, 72], [736, 64]]) { g.fillStyle(0x120608, 1); g.fillRect(0, wy, 1200, h); g.fillStyle(VELVET, 1); g.fillRect(0, wy + 4, 1200, h - 12); for (let i = 0; i < 40; i++) { g.fillStyle(0x3a0818, 0.7); g.fillRect(i * 30, wy + 4, 7, h - 12); g.fillStyle(0x8a1a3a, 0.5); g.fillRect(i * 30 + 12, wy + 4, 3, h - 12); } g.fillStyle(GILT_DARK, 1); g.fillRect(0, wy + (wy ? 0 : h - 10), 1200, 9); g.fillStyle(GILT, 1); g.fillRect(0, wy + (wy ? 1 : h - 9), 1200, 4); for (let i = 0; i < 12; i++) if (Math.abs(i * 100 + 50 - 600) > 90) wheelSeal(g, i * 100 + 50, wy + h * 0.42, 14, GILT, 0.7); }
  for (const wy of [0, 736]) { g.fillStyle(0x080406, 1); g.fillRect(536, wy, 128, 74); g.fillStyle(CARD_RED_DEEP, 1); g.fillRect(560, wy, 80, 74); g.fillStyle(GILT, 0.8); g.fillRect(557, wy, 4, 74); g.fillRect(639, wy, 4, 74); g.fillStyle(GILT_DARK, 1); g.fillRect(528, wy, 10, 74); g.fillRect(662, wy, 10, 74); }
  // Runners from the doors to the wheel, and the bowl it sits in.
  g.fillStyle(CARD_RED_DEEP, 1); g.fillRect(560, 72, 80, 664); g.fillStyle(GILT, 0.8); g.fillRect(557, 72, 4, 664); g.fillRect(639, 72, 4, 664);
  shadow(g, x, y + 24, 680, 660, 0.4); g.fillStyle(0x120806, 1); g.fillCircle(x, y, 334); g.fillStyle(MAHOGANY, 1); g.fillCircle(x, y, 329); g.fillStyle(MAHOGANY_LIT, 1); g.fillCircle(x - 3, y - 4, 321); g.fillStyle(mixC(MAHOGANY, 0x000000, 0.35), 1); g.fillCircle(x, y, 310); g.lineStyle(3, GILT, 0.9); g.strokeCircle(x, y, 326); g.strokeCircle(x, y, 309);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, c = Math.cos(a), s = Math.sin(a), d = 318; g.fillStyle(0x140c04, 1); g.fillPoints([{ x: x + c * (d - 9), y: y + s * (d - 9) }, { x: x + c * d - s * 14, y: y + s * d + c * 14 }, { x: x + c * (d + 9), y: y + s * (d + 9) }, { x: x + c * d + s * 14, y: y + s * d - c * 14 }], true, true); g.fillStyle(GILT_LIT, 1); g.fillPoints([{ x: x + c * (d - 5), y: y + s * (d - 5) }, { x: x + c * d - s * 9, y: y + s * d + c * 9 }, { x: x + c * (d + 5), y: y + s * (d + 5) }, { x: x + c * d + s * 9, y: y + s * d - c * 9 }], true, true); }
  for (const [tx, ty] of [[130, 262], [1070, 262], [130, 640], [1070, 640]]) gamingTable(g, tx, ty, 168, r);
  for (const [lx, ly] of [[250, 116], [950, 116]]) greenLamp(g, lx, ly, 1.3, true, 20);
  for (const [cx, cy, s] of [[256, 700, 2], [950, 702, 5]]) chipPile(g, cx, cy, s);
}

// ── 2. The loaded die ────────────────────────────────────────────────

const GRID = { x: 252, y: 196, c: 7, r: 4, s: 99 };
const cell = (c: number, r: number): Pt => ({ x: GRID.x + (c + 0.5) * GRID.s, y: GRID.y + (r + 0.5) * GRID.s });
/** East, west, south, north. */
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
/** Four locks: where, which face it wants up, and where the House has stacked its chips meanwhile. */
const LOCKS: { at: [number, number]; face: number; chips: [number, number][] }[] = [
  { at: [5, 1], face: 6, chips: [[3, 0], [3, 3]] },
  { at: [1, 2], face: 1, chips: [[3, 0], [3, 1]] },
  { at: [6, 3], face: 3, chips: [[2, 3], [3, 1], [5, 1]] },
  { at: [3, 0], face: 2, chips: [[1, 1], [4, 1], [5, 3]] },
];
interface Die { c: number; r: number; top: number; south: number; east: number }
const roll = (d: Die, q: number): Die => q === 0 ? { ...d, c: d.c + 1, top: 7 - d.east, east: d.top } : q === 1 ? { ...d, c: d.c - 1, top: d.east, east: 7 - d.top }
  : q === 2 ? { ...d, r: d.r + 1, top: 7 - d.south, south: d.top } : { ...d, r: d.r - 1, top: d.south, south: 7 - d.top };
const free = (n: number, c: number, r: number): boolean => c >= 0 && r >= 0 && c < GRID.c && r < GRID.r && !LOCKS[n].chips.some((q) => q[0] === c && q[1] === r);
/** Room to roll into, and room behind it for whoever is pushing. */
const canRoll = (n: number, d: Die, q: number): boolean => { const [dx, dy] = DIRS[q], bc = d.c - dx, br = d.r - dy; return free(n, d.c + dx, d.r + dy) && !LOCKS[n].chips.some((k) => k[0] === bc && k[1] === br); };
const dieOf = (v: View): Die => ({ c: v.v[0], r: v.v[1], top: v.v[2], south: v.v[3], east: v.v[4] });
const solved = new Map<string, number>();
/** Which way next, by the shortest road. A pure sum: the same question always has the same answer. */
function nextRoll(n: number, from: Die): number {
  const key = (d: Die) => `${n}:${d.c}${d.r}${d.top}${d.south}${d.east}`, k0 = key(from), had = solved.get(k0);
  if (had !== undefined) return had;
  const seen = new Set([k0]); let edge = [{ d: from, first: -1 }];
  while (edge.length) {
    const next: typeof edge = [];
    for (const e of edge) for (let q = 0; q < 4; q++) {
      if (!canRoll(n, e.d, q)) continue;
      const d = roll(e.d, q), k = key(d); if (seen.has(k)) continue; seen.add(k);
      const first = e.first < 0 ? q : e.first;
      if (d.c === LOCKS[n].at[0] && d.r === LOCKS[n].at[1] && d.top === LOCKS[n].face) { solved.set(k0, first); return first; }
      next.push({ d, first });
    }
    edge = next;
  }
  solved.set(k0, -1); return -1;
}
/** v: [column, row, top face, south face, east face, how far over it is 0–1, which way, locks opened, somebody pushing (s), how many]. */
export const loadedDie: Script = {
  name: 'roll the loaded die into its lock',
  crew: 2,
  begin: (h) => { h.v.push(1, 1, 2, 3, 6, 0, 0, 0, 0, 0); h.tally(0, LOCKS.length); },
  tick: (h) => {
    const v = h.v, n = v[7];
    if (n >= LOCKS.length) return;
    v[8] = Math.max(0, v[8] - h.dt);
    if (v[8] <= 0) v[5] = Math.max(0, v[5] - h.dt * 2.2);
    if (v[5] >= 1) {
      const d = roll(dieOf(h), v[6]); [v[0], v[1], v[2], v[3], v[4]] = [d.c, d.r, d.top, d.south, d.east]; v[5] = 0; v[8] = 0;
      const at = cell(d.c, d.r); h.sfx('stone-slam', 0.6); h.fx('thud', at.x, at.y); h.smite(at.x, at.y, 54, 170);
      if (d.c === LOCKS[n].at[0] && d.r === LOCKS[n].at[1] && d.top === LOCKS[n].face) {
        v[7] = n + 1; h.tally(n + 1, LOCKS.length); h.sfx('unlock', 0.9); h.fx('lock', at.x, at.y); h.shards(1); h.smite(at.x, at.y, 170, 90);
        if (n + 1 >= LOCKS.length) { h.done(); return; }
        h.say(['It took it! One. Something in the wall went clunk, in a good way.', 'Two! And somebody is moving the chips about. It got HEAVIER, too. Two of you on it.', 'Three! Last one. He will not like this one.'][n]);
        if (n === 1) { h.summon(isleHusk('fate', 'debtor')); h.summon(isleHusk('fate', 'joker')); } else h.summon(null);
      }
    }
    h.progress((v[7] + (v[5] > 0 ? 0.05 : 0)) / LOCKS.length);
  },
  focus: (v, _who, see) => {
    const n = v.v[7]; if (n >= LOCKS.length) return;
    const d = dieOf(v), at = cell(d.c, d.r);
    DIRS.forEach(([dx, dy], q) => { if (canRoll(n, d, q)) see(q, at.x - dx * 70, at.y - dy * 70, 'Heave the die over', v.v[6] === q ? v.v[5] : 0, 60); });
  },
  use: (h, q, p) => {
    const v = h.v, n = v[7];
    if (n >= LOCKS.length || (v[5] > 0 && v[6] !== q && v[8] > 0) || !canRoll(n, dieOf(h), q)) return;
    if (v[6] !== q) { v[6] = q; v[5] = 0; }
    // After the second lock there is lead in it.
    v[5] += (h.dt / (n >= 2 && h.party > 1 ? 1.9 : 1.15)) * Math.max(0.75, p.rate); v[8] = 0.2;
    if (h.rnd() < h.dt * 2) h.sfx('stone-rise', 0.25);
  },
  jobs: (h) => {
    const n = h.v[7]; if (n >= LOCKS.length) return [];
    const d = dieOf(h), q = nextRoll(n, d), at = cell(d.c, d.r); if (q < 0) return [];
    return [{ key: 'push', x: at.x - DIRS[q][0] * 72, y: at.y - DIRS[q][1] * 72, work: true, many: true, near: 16 }];
  },
  walls: (v) => {
    const n = Math.min(LOCKS.length - 1, v.v[7] ?? 0), box = (c: number, r: number, s: number) => { const at = cell(c, r); return { x: at.x - s / 2, y: at.y - s / 2, w: s, h: s }; };
    return v.v.length ? [box(v.v[0], v.v[1], 78), ...LOCKS[n].chips.map(([c, r]) => box(c, r, 70))] : [];
  },
  goal: (v) => (v.v[7] < LOCKS.length ? `Roll the die into the lock with a ${['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'][LOCKS[v.v[7]].face]} on top` : null),
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const n = Math.min(LOCKS.length - 1, v.v[7]), lock = LOCKS[n], done = v.v[7] >= LOCKS.length, w = GRID.c * GRID.s, hh = GRID.r * GRID.s;
    // A craps table laid flat on the floor.
    g.fillStyle(0x0a0604, 0.5); g.fillRect(GRID.x - 22, GRID.y - 14, w + 50, hh + 46); g.fillStyle(0x140806, 1); g.fillRoundedRect(GRID.x - 24, GRID.y - 24, w + 48, hh + 48, 18); g.fillStyle(MAHOGANY_LIT, 1); g.fillRoundedRect(GRID.x - 20, GRID.y - 20, w + 40, hh + 40, 15); g.fillStyle(MAHOGANY, 1); g.fillRoundedRect(GRID.x - 9, GRID.y - 9, w + 18, hh + 18, 7); g.fillStyle(GILT, 1); g.fillRect(GRID.x - 4, GRID.y - 4, w + 8, hh + 8);
    for (let c = 0; c < GRID.c; c++) for (let r = 0; r < GRID.r; r++) { const at = cell(c, r); g.fillStyle((c + r) % 2 ? BAIZE : BAIZE_DEEP, 1); g.fillRect(at.x - GRID.s / 2, at.y - GRID.s / 2, GRID.s, GRID.s); g.fillStyle(BAIZE_LIT, 0.13); g.fillRect(at.x - GRID.s / 2 + 5, at.y - GRID.s / 2 + 5, GRID.s - 10, GRID.s - 10); g.lineStyle(1.5, GILT_LIT, 0.22); g.strokeRect(at.x - GRID.s / 2 + 5, at.y - GRID.s / 2 + 5, GRID.s - 10, GRID.s - 10); }
    LOCKS.forEach((q, i) => { if (i >= v.v[7]) return; const at = cell(...q.at); dieFace(g, at.x, at.y, 56, 56, q.face, 0.55, true); });
    if (!done) { // The lock: a socket the shape of the answer.
      const at = cell(...lock.at), k = 0.5 + 0.5 * Math.sin(t * 5);
      g.fillStyle(0x0c0604, 1); g.fillRect(at.x - 45, at.y - 45, 90, 90); g.lineStyle(5, GILT_LIT, 0.65 + 0.35 * k); g.strokeRect(at.x - 45, at.y - 45, 90, 90); dieFace(g, at.x, at.y, 62, 62, lock.face, 0.1 + 0.2 * k, true);
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.fillStyle(0x140c04, 1); g.fillCircle(at.x + sx * 45, at.y + sy * 45, 9); g.fillStyle(GILT, 1); g.fillCircle(at.x + sx * 45, at.y + sy * 45, 6.5); }
      arrow(at.x, at.y - 62 + Math.sin(t * 4) * 5, Math.PI / 2, GILT_LIT);
      lock.chips.forEach(([c, r], i) => { const p = cell(c, r); chipPile(g, p.x, p.y + 8, i + n * 3); });
    }
    // The die, going over: the old top shrinking away ahead, the new one coming up behind.
    const d = dieOf(v), at = cell(d.c, d.r), k = clamp01(v.v[5]), e = k * k * (3 - 2 * k), [dx, dy] = DIRS[v.v[6]] ?? DIRS[0], to = roll(d, v.v[6] ?? 0).top, s = 80, th = e * Math.PI / 2, A = s * Math.cos(th), B = s * Math.sin(th), cx = at.x + dx * GRID.s * e, cy = at.y + dy * GRID.s * e - Math.sin(e * Math.PI) * 14, all = A + B;
    g.fillStyle(0x040302, 0.5); g.fillRoundedRect(cx - (dx ? all : s) / 2 - 4, cy - (dy ? all : s) / 2 + 8, (dx ? all : s) + 14, (dy ? all : s) + 14, 12);
    g.fillStyle(0x140c08, 1); g.fillRoundedRect(cx - 43, cy + 26, 86, 32, 9); g.fillStyle(0xb8a478, 1); g.fillRoundedRect(cx - 40, cy + 28, 80, 27, 8);
    if (k < 0.01) dieFace(g, cx, cy, s, s, d.top); else if (dx) { dieFace(g, cx + dx * (all / 2 - A / 2), cy, A, s, d.top, e * 0.35); dieFace(g, cx - dx * (all / 2 - B / 2), cy, B, s, to, 0.3 * (1 - e)); } else { dieFace(g, cx, cy + dy * (all / 2 - A / 2), s, A, d.top, e * 0.35); dieFace(g, cx, cy - dy * (all / 2 - B / 2), s, B, to, 0.3 * (1 - e)); }
    if (done) return;
    // What each way over would bring up.
    if (k < 0.01) DIRS.forEach(([ax, ay], q) => { if (!canRoll(n, d, q)) return; const f = roll(d, q).top, x = at.x + ax * 72, y = at.y + ay * 72, hot = f === lock.face; hi.fillStyle(0x140c04, 0.8); hi.fillCircle(x, y, 19); dieFace(hi, x, y, 22, 22, f, hot ? 0 : 0.25, hot); arrow(x + ax * 25, y + ay * 25, Math.atan2(ay, ax), hot ? GILT_LIT : 0xd8d0c0, 0.9); });
    else bar(cx, cy - 58, 66, k, v.v[7] >= 2 ? 0xffa04a : 0x9affb0);
    ring(at.x, at.y + 30, 62, GILT_LIT); glow(air, cell(...lock.at).x, cell(...lock.at).y, 60, GILT_LIT, 0.04, 3);
  },
  onFx: (kind, [x, y]) => kind === 'lock' ? { ms: 900, paint: ({ hi }, k) => { coinBurst(hi, x, y, k, 22, 170); hi.lineStyle(8 * (1 - k), GILT_LIT, 1 - k); hi.strokeRect(x - 45 - k * 70, y - 45 - k * 70, 90 + k * 140, 90 + k * 140); } }
    : { ms: 420, paint: ({ g }, k) => { for (let i = 0; i < 10; i++) { const a = i * 0.63; g.fillStyle(0xe8dcc0, 0.5 * (1 - k)); g.fillCircle(x + Math.cos(a) * (44 + k * 34), y + 20 + Math.sin(a) * (38 + k * 24), 8 * (1 - k) + 2); } } },
};
