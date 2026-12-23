import { glow, mixC, shadow, type G } from '../../../../isles/art/IsleArt';
import { CARD_BLACK, CARD_RED, chip, chipStack, GILT, GILT_DARK, GILT_LIT, IVORY, MAHOGANY, MAHOGANY_LIT, playingCard } from '../../../../isles/content/fate/isle/house/art';
import { horse, warBanner } from '../../../../isles/content/fate/courts/war/art';
import { clamp01, dist, isleHusk, type Host, type Job, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_DELIVERED, T_GROUND, type Pt } from '../../JourneyTypes';
import { edgePts, fillPts, handWheel, spray, wobble } from '../kit';
import { brassBell, cardBurst, coinBurst, lever, pedestal, slab, wedge } from './bits';
import { nearFirst } from './house';

const TAU = Math.PI * 2, wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

// ── 6. The safe ──────────────────────────────────────────────────────

const DOOR: Pt = { x: 600, y: 134 }, DIALS: Pt[] = [{ x: 486, y: 330 }, { x: 714, y: 330 }], EAR: Pt = { x: 600, y: 292 };
/** Each pair of tumblers: how wide the notch is, how fast the dials go. */
const LOCK = [{ wide: 0.42, fast: 1.25 }, { wide: 0.38, fast: 1.5 }, { wide: 0.36, fast: 1.75 }, { wide: 0.34, fast: 1.95 }, { wide: 0.32, fast: 2.15 }];
/** From this pair on it knows somebody is at it: the lamps go, and the notches creep. */
const WOKEN = 2;
const stage = (v: View) => LOCK[Math.min(LOCK.length - 1, v.v[0])];
const inNotch = (v: View, i: number, k = 1): boolean => Math.abs(wrap(v.v[1 + i] - v.v[3 + i])) < stage(v).wide * k;
const spinning = (v: View, i: number): number => (i ? -1 : 1) * stage(v).fast * (i ? 0.9 : 1);
/** v: [tumblers done, left needle, right needle, left notch, right notch, left stopped (s left), right stopped (s left), somebody listening (s), alarm (s), left feel 0–1, right feel 0–1, how much of the bolt is still to draw (0: none)]. */
export const safe: Script = {
  name: 'stop the vault dials in the notch',
  crew: 2,
  begin: (h) => { h.v.push(0, 0, 2, 2.4, 5, 0, 0, 0, 0, 0, 0, 0); h.tally(0, LOCK.length); },
  tick: (h) => {
    const v = h.v; if (v[0] >= LOCK.length) return;
    v[7] = Math.max(0, v[7] - h.dt); v[8] = Math.max(0, v[8] - h.dt);
    if (v[11] > 0) return;
    if (v[0] >= WOKEN) for (const i of [0, 1]) if (v[5 + i] <= 0) v[3 + i] = (v[3 + i] + (i ? 0.35 : -0.35) * h.dt + TAU) % TAU;
    for (const i of [0, 1]) {
      if (v[5 + i] > 0) { v[5 + i] = Math.max(0, v[5 + i] - h.dt); if (v[5 + i] <= 0) { h.sfx('ui-denied', 0.6); h.fx('slip', DIALS[i].x, DIALS[i].y); } continue; }
      const was = inNotch(h, i, 0.6); v[1 + i] = (v[1 + i] + spinning(h, i) * h.dt + TAU) % TAU;
      if (!was && inNotch(h, i, 0.6)) h.sfx('ui-toggle-on', v[7] > 0 ? 0.6 : 0.3); // Tick. That was it.
    }
    if (v[5] > 0 && v[6] > 0) { v[5] = v[6] = v[9] = v[10] = 0; v[11] = 1; h.sfx('unlock', 0.8); if (!v[0]) h.say('Both! Now DRAW THE BOLT! Middle of the door! Pull!'); }
  },
  focus: (v, _who, see) => {
    if (v.v[0] >= LOCK.length) return;
    DIALS.forEach((d, i) => { if (v.v[5 + i] <= 0 && !v.v[11]) see(i, d.x, d.y, 'Stop the dial IN the notch', v.v[9 + i], 64); });
    see(2, EAR.x, EAR.y, v.v[11] > 0 ? 'Draw the bolt!' : 'Listen at the door', v.v[11] > 0 ? 1 - v.v[11] : 0, 60);
  },
  use: (h, i, p) => {
    const v = h.v; if (v[0] >= LOCK.length) return;
    if (i === 2) { if (v[11] > 0) { v[11] = Math.max(0, v[11] - (h.dt / (h.party === 1 ? 2.8 : 6)) * p.rate); if (h.rnd() < h.dt * 4) h.sfx('chain', 0.45); if (v[11] <= 0) drawn(h); } else v[7] = 0.35; return; }
    if (v[5 + i] > 0 || v[11] > 0) return;
    // By feel: anybody patient enough gets there without ever being clever.
    v[9 + i] = Math.min(1, v[9 + i] + h.dt / (h.party === 1 ? 7 : 10));
    if (p.bot ? !(inNotch(h, i, 0.7) && h.rnd() < h.dt * 2.2) && v[9 + i] < 1 : !p.tap && v[9 + i] < 1) return;
    if (inNotch(h, i) || v[9 + i] >= 1) { v[1 + i] = v[3 + i]; v[9 + i] = 0; v[5 + i] = h.party === 1 ? 14 : 8; h.sfx('clang', 0.6); h.fx('set', DIALS[i].x, DIALS[i].y); return; }
    // The alarm.
    v[8] = 3.5; v[9 + i] = 0; h.sfx('error-popup', 0.8); h.fx('miss', DIALS[i].x, DIALS[i].y); ring3(h, 1);
  },
  jobs: (h, p) => {
    if (h.v[0] >= LOCK.length) return [];
    if (h.v[11] > 0) return [{ key: 'bolt', x: EAR.x + (p.bot ? 20 : -20), y: EAR.y + 6, work: true, near: 16, many: true }];
    const dials = DIALS.map((d, i): Job => ({ key: `dial${i}`, x: d.x, y: d.y + 14, work: p.bot || inNotch(h, i, 0.8), near: 20 })), out = nearFirst(p, dials.filter((_, i) => h.v[5 + i] <= 0));
    // The one who has stopped theirs keeps an ear on the other one.
    if (h.party > 1) out.push({ key: 'ear', x: EAR.x, y: EAR.y, work: true, near: 20 });
    return out;
  },
  dark: (v) => (v.v[0] >= WOKEN && v.v[0] < LOCK.length ? 0.55 : 0),
  lights: (v) => (v.v[0] >= WOKEN ? [...DIALS.map((d) => ({ x: d.x, y: d.y - 60, r: 130 })), { x: EAR.x, y: EAR.y - 30, r: 90, a: 0.8 }, { ...DOOR, r: 150, a: 0.8 }, ...v.everyone().map((p) => ({ x: p.x, y: p.y, r: 120, a: 0.8 }))] : []),
  anchor: () => ({ x: 600, y: 420, r: 180 }),
  goal: (v) => { const a = v.v[5] > 0, b = v.v[6] > 0; return v.v[11] > 0 ? 'Both in! Draw the bolt, quick!' : a !== b ? `${a ? 'Left' : 'Right'} dial is holding. Now the ${a ? 'right' : 'left'}, before it slips!` : v.v[7] > 0 ? 'Somebody is listening: the notch shows. Stop it there!' : null; },
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const done = v.v[0] >= LOCK.length, heard = v.v[7] > 0, loud = v.v[8] > 0, k = Math.min(LOCK.length, v.v[0]);
    // The great door: five rings, one for each pair.
    for (let i = 0; i < LOCK.length; i++) { const r = 96 - i * 15, on = i < k; air.lineStyle(14, 0x140c04, 1); air.strokeCircle(DOOR.x, DOOR.y, r); air.lineStyle(9, on ? GILT : 0x6a6480, 1); air.strokeCircle(DOOR.x, DOOR.y, r); for (let n = 0; n < 12; n++) { const a = n * TAU / 12 + (on ? 0 : t * 0.4 * (i % 2 ? -1 : 1)); air.fillStyle(on ? GILT_LIT : 0x9a94b0, 1); air.fillCircle(DOOR.x + Math.cos(a) * r, DOOR.y + Math.sin(a) * r, 3); } air.fillStyle(0x140c04, 1); air.fillCircle(DOOR.x, DOOR.y - r, 6); air.fillStyle(on ? 0x5aff90 : 0xff5a4a, 1); air.fillCircle(DOOR.x, DOOR.y - r, 4); }
    if (done) { fillPts(air, wobble(DOOR.x, DOOR.y, 34, 34, t, 2, 0.02), 0xffe08a, 1); glow(air, DOOR.x, DOOR.y, 170, GILT_LIT, 0.08, 4); for (let i = 0; i < 12; i++) { const u = (t * 0.5 + i / 12) % 1; air.fillStyle(GILT_LIT, 1 - u); air.fillCircle(DOOR.x + Math.sin(i * 5) * 60 * u, DOOR.y + 20 + u * 130, 5 * (1 - u)); } } else handWheel(air, DOOR.x, DOOR.y, 22, v.v[11] > 0 ? v.v[11] * 12 : t * 0.2, GILT);
    DIALS.forEach((d, i) => {
      const x = d.x, y = d.y - 66, held = v.v[5 + i], n = v.v[3 + i], a = v.v[1 + i], w = stage(v).wide, r = 44, near = Math.abs(wrap(a - n)) < w;
      pedestal(g, x, d.y - 4, 34, 36); g.lineStyle(7, 0x140c04, 1); g.lineBetween(x + (i ? -28 : 28), y - 12, DOOR.x + (i ? 62 : -62), DOOR.y + 60); g.lineStyle(4, GILT_DARK, 1); g.lineBetween(x + (i ? -28 : 28), y - 12, DOOR.x + (i ? 62 : -62), DOOR.y + 60);
      g.fillStyle(0x140c04, 1); g.fillCircle(x, y, r + 9); g.fillStyle(held > 0 ? 0x2a9a54 : 0x4a4660, 1); g.fillCircle(x, y, r + 6); g.fillStyle(0x181420, 1); g.fillCircle(x, y, r);
      // The notch: plain to see while somebody has an ear to the door, a gleam now and then if not.
      const gleam = heard || held > 0 ? 0.95 : near ? 0.85 : 0.22 + 0.5 * Math.max(0, Math.sin(t * 2.6 + i * 2)) ** 6;
      wedge(g, x, y, r * 0.52, r - 1, n - w, n + w, held > 0 ? 0x5aff90 : 0xffc040, gleam); if (heard && held <= 0) for (const e of [n - w, n + w]) { g.lineStyle(3, 0xffffff, 0.9); g.lineBetween(x + Math.cos(e) * r * 0.5, y + Math.sin(e) * r * 0.5, x + Math.cos(e) * r, y + Math.sin(e) * r); }
      for (let m = 0; m < 24; m++) { const q = m * TAU / 24; g.lineStyle(m % 6 ? 1.5 : 3, IVORY, 0.8); g.lineBetween(x + Math.cos(q) * (r - 1), y + Math.sin(q) * (r - 1), x + Math.cos(q) * (r - (m % 6 ? 6 : 10)), y + Math.sin(q) * (r - (m % 6 ? 6 : 10))); }
      g.lineStyle(9, 0x140c04, 1); g.lineBetween(x, y, x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4)); g.lineStyle(5, held > 0 ? 0xc8ffd8 : 0xff5a40, 1); g.lineBetween(x, y, x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4)); g.fillStyle(0x140c04, 1); g.fillCircle(x, y, 13); g.fillStyle(GILT, 1); g.fillCircle(x, y, 10); g.fillStyle(GILT_LIT, 1); g.fillCircle(x - 3, y - 3, 4);
      if (held > 0) bar(x, y - r - 18, 74, held / (v.v[5 + i] > 8 ? 14 : 8), 0x5aff90); else if (!done && !v.v[11]) { ring(d.x, d.y + 12, 36, GILT_LIT); if (v.v[9 + i] > 0.03) bar(x, y - r - 18, 60, v.v[9 + i], 0xa8d8ff); }
    });
    if (!done) { // An ear trumpet, on the door.
      air.lineStyle(8, 0x140c04, 1); air.lineBetween(EAR.x, EAR.y - 26, EAR.x, DOOR.y + 98); air.lineStyle(4.5, GILT, 1); air.lineBetween(EAR.x, EAR.y - 26, EAR.x, DOOR.y + 98); slab(air, [{ x: EAR.x - 5, y: EAR.y - 38 }, { x: EAR.x + 5, y: EAR.y - 38 }, { x: EAR.x + 15, y: EAR.y - 18 }, { x: EAR.x - 15, y: EAR.y - 18 }], GILT, 0x140c04, 3); air.fillStyle(0x2a1408, 1); air.fillEllipse(EAR.x, EAR.y - 18, 26, 9);
      if (v.v[11] > 0) { ring(EAR.x, EAR.y + 10, 46, 0x5aff90); arrow(EAR.x, EAR.y + 70 + Math.sin(t * 6) * 6, -Math.PI / 2, 0x5aff90); bar(EAR.x, EAR.y + 34, 90, 1 - v.v[11], 0x5aff90); for (const s of [-1, 1]) slab(air, [{ x: DOOR.x + s * (112 + v.v[11] * 26), y: DOOR.y - 9 }, { x: DOOR.x + s * 74, y: DOOR.y - 9 }, { x: DOOR.x + s * 74, y: DOOR.y + 9 }, { x: DOOR.x + s * (112 + v.v[11] * 26), y: DOOR.y + 9 }], 0xc8ccd8, 0x140c04, 4); } else ring(EAR.x, EAR.y + 10, 28, heard ? 0x5aff90 : 0xa8d8ff); if (v.v[11] > 0) { /* All hands. */ } else if (heard) for (let i = 0; i < 3; i++) { const u = (t * 1.4 + i / 3) % 1; air.lineStyle(3, 0xa8d8ff, 1 - u); air.beginPath(); air.arc(EAR.x, EAR.y - 20, 14 + u * 34, 0.5, 2.6); air.strokePath(); } else arrow(EAR.x + 44, EAR.y - 14, Math.PI, 0xa8d8ff, 0.7);
    }
    for (const s of [-1, 1]) { brassBell(air, DOOR.x + s * 142, DOOR.y - 26, 1.1, loud ? t * 5 : 0); if (loud) for (let i = 1; i < 4; i++) { air.lineStyle(3, 0xff6a4a, 0.7); air.beginPath(); air.arc(DOOR.x + s * 142, DOOR.y - 14, 22 + i * 10, s > 0 ? -0.6 : Math.PI - 0.6, s > 0 ? 0.6 : Math.PI + 0.6); air.strokePath(); } }
  },
  onFx: (kind, [x, y]) => kind === 'clunk' ? { ms: 900, paint: ({ hi }, k) => coinBurst(hi, x, y, k, 20, 170) } : { ms: 420, paint: ({ hi }, k) => spray(hi, x, y - 66, k, 70, 10, kind === 'set' ? 0x5aff90 : 0xff6a4a) },
};
/** One more ring of it open. */
function drawn(h: Host): void {
  const v = h.v; v[0]++; h.tally(v[0], LOCK.length); h.progress(v[0] / LOCK.length); h.sfx('clang', 0.9); h.fx('clunk', DOOR.x, DOOR.y); h.shards(1);
  if (v[0] >= LOCK.length) { h.sfx('quake', 0.8); h.done(); return; }
  v[3] = h.rnd() * TAU; v[4] = h.rnd() * TAU;
  h.say(['One pair down. It is spinning faster now. That is a compliment.', 'It has put the LAMPS out! And the notches are creeping! It knows we are here! Keep an ear to it!', 'Three! I can hear socks!', 'Last pair! Together! Now!'][v[0] - 1]);
  ring3(h, 2); if (v[0] === WOKEN) { h.summon(isleHusk('fate', 'debtor')); v[8] = 4; h.sfx('error-popup', 0.7); }
}
function ring3(h: Host, n: number): void { for (let i = 0; i < n; i++) h.summon(i ? null : isleHusk('fate', 'croupier')); }

// ── 7. Exact weight ──────────────────────────────────────────────────

const PAN = { x: 600, y: 440, r: 92 };
/** What is stamped on each bar, what it really weighs, and where it was dropped. */
const BARS: { says: number; is: number; at: Pt }[] = [{ says: 1, is: 1, at: { x: 420, y: 236 } }, { says: 2, is: 2, at: { x: 770, y: 236 } }, { says: 3, is: 3, at: { x: 300, y: 320 } }, { says: 5, is: 5, at: { x: 930, y: 330 } }, { says: 8, is: 4, at: { x: 330, y: 470 } }, { says: 7, is: 7, at: { x: 800, y: 590 } }, { says: 9, is: 9, at: { x: 440, y: 610 } }];
const WANT = [12, 19, 8, 26, 15], SLOTS: Pt[] = BARS.map((_, i) => ({ x: Math.sin((i * TAU) / 7 + 0.45) * 63, y: -Math.cos((i * TAU) / 7 + 0.45) * 35 }));
/** Where you stand to take one off again: at the rim, beside it. */
const RIM: Pt[] = SLOTS.map((s) => ({ x: PAN.x + s.x * 1.5, y: PAN.y + 6 + s.y * 1.75 }));
const total = (v: View): number => v.th.reduce((s, q, i) => s + (q[2] === T_DELIVERED ? BARS[i].is : 0), 0);
/** The least shifting that makes the number, given what is on the pan or on its way there. */
function plan(v: View): number {
  const want = WANT[Math.min(WANT.length - 1, v.v[0])], on = v.th.reduce((m, q, i) => m | (q[2] === T_DELIVERED ? 1 << i : 0), 0); let best = 0, bd = 99;
  for (let m = 1; m < 1 << BARS.length; m++) { let s = 0, c = 0; for (let i = 0; i < BARS.length; i++) { if (m & (1 << i)) s += BARS[i].is; if ((m ^ on) & (1 << i)) c += v.th[i][2] === T_CARRIED && m & (1 << i) ? 0.2 : 1; } if (s === want && c < bd - 0.01) { bd = c; best = m; } }
  return best;
}
/** v: [numbers made, how long it has read right (s), what the needle shows, the hollow bar has been found out, a moment's grace after setting something down (s)]. th: the seven bars. */
export const weigh: Script = {
  name: 'make the exact weight in gold bars',
  crew: 2,
  begin: (h) => { h.v.push(0, 0, 0, 0, 0); for (const b of BARS) h.th.push([b.at.x, b.at.y, T_GROUND, 0]); h.tally(0, WANT.length); },
  tick: (h) => {
    const v = h.v, sum = total(h), want = WANT[v[0]]; if (v[0] >= WANT.length) return;
    v[4] = Math.max(0, v[4] - h.dt); v[2] += (sum - v[2]) * Math.min(1, h.dt * 6);
    h.th.forEach((q, i) => { if (q[2] === T_DELIVERED) { q[0] = PAN.x + SLOTS[i].x; q[1] = PAN.y + SLOTS[i].y; } });
    if (h.th[4][2] === T_DELIVERED && !v[3]) { v[3] = 1; h.say('That one is stamped EIGHT. The scale says four. It is lead with a nice coat on. That explains the Treasury.'); }
    if (sum !== want) { v[1] = 0; return; }
    v[1] += h.dt; if (v[1] < 2.2) return;
    v[1] = 0; v[0]++; h.tally(v[0], WANT.length); h.progress(v[0] / WANT.length); h.sfx('jackpot', 0.7); h.fx('paid', PAN.x, PAN.y); h.shards(1); h.smite(PAN.x, PAN.y, 190, 120);
    if (v[0] >= WANT.length) { h.done(); return; }
    h.say(['To the ounce! It wants another. NINETEEN.', 'And now it wants EIGHT? It has gone DOWN? Get some of that off, then!', 'TWENTY-SIX. It is not greedy, it says, it is only thorough.', 'Last one: FIFTEEN. I think it just likes having us here.'][v[0] - 1]);
    h.summon(isleHusk('fate', v[0] % 2 ? 'debtor' : 'croupier')); h.summon(null); if (v[0] > 1) h.summon(null);
  },
  focus: (v, who, see) => {
    const c = v.carrying(who);
    if (c >= 0) { see(20, PAN.x, PAN.y, 'Set it on the scale', 0, 112); const p = v.whereIs(who); if (p && dist(p, PAN) > 112) see(21, p.x, p.y + 6, 'Put it down'); return; }
    v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(i, q[0], q[1], `Lift the bar: ${BARS[i].says}`); else if (q[2] === T_DELIVERED) see(i, RIM[i].x, RIM[i].y, `Take the ${i === 4 ? 'false one' : BARS[i].says} off`, 0, 54); });
  },
  use: (h, key, p) => {
    const c = h.carrying(p.id);
    if (key === 21) { if (c < 0 || !(p.tap || p.bot) || (p.bot && plan(h) & (1 << c))) return; h.drop(c); h.v[4] = 0.7; h.sfx('clang', 0.4); return; }
    if (key === 20) { if (c < 0) return; h.v[4] = 1; h.th[c] = [PAN.x + SLOTS[c].x, PAN.y + SLOTS[c].y, T_DELIVERED, 0]; h.sfx('clang', 0.7); h.fx('set', PAN.x + SLOTS[c].x, PAN.y + SLOTS[c].y); return; }
    // Holding on after setting one down does not pick it straight up again.
    if (c >= 0 || (h.v[4] > 0 && !p.tap)) return;
    if (h.th[key][2] === T_DELIVERED && p.bot && plan(h) & (1 << key)) return;
    h.take(key, p.id);
  },
  jobs: (h, p) => {
    if (h.v[0] >= WANT.length) return [];
    const m = plan(h), c = h.carrying(p.id), side = p.x < PAN.x ? -1 : 1;
    if (c >= 0) return m & (1 << c) ? [{ key: `set${c}`, x: PAN.x + side * 54, y: PAN.y + 66, work: true, near: 18 }] : [{ key: `away${c}`, ...BARS[c].at, work: true, near: 24 }];
    return nearFirst(p, BARS.flatMap((_, i): Job[] => { const q = h.th[i], wanted = !!(m & (1 << i)); return q[2] === T_GROUND && wanted ? [{ key: `bar${i}`, x: q[0], y: q[1], work: true, near: 20 }] : q[2] === T_DELIVERED && !wanted ? [{ key: `off${i}`, ...RIM[i], work: true, near: 14 }] : []; }));
  },
  anchor: () => ({ x: 600, y: 440, r: 210 }),
  speed: (v, who) => { const c = who >= 0 ? v.carrying(who) : -1; return c < 0 ? 1 : 1 - BARS[c].is * 0.055; },
  goal: (v) => { const w = WANT[v.v[0]]; if (!w) return null; const s = total(v); return s === w ? 'Exactly. Do not breathe on it' : s > w ? `The scale wants ${w}. It has ${s}: take something off` : `The scale wants ${w}. It has ${s}`; },
  paint: ({ g, hi, v, t, ring, arrow, text }) => {
    const want = WANT[v.v[0]], sum = total(v), ok = sum === want, k = clamp01(v.v[2] / 34), sink = k * 9, { x, y, r } = PAN;
    // The weighbridge: a brass dish on a red and black plinth, and it does go down.
    shadow(g, x, y + 30, 260, 110, 0.4); g.fillStyle(0x140c04, 1); g.fillEllipse(x, y + 20, r * 2.5, r * 1.45);
    for (let i = 0; i < 24; i++) wedge(g, x, y + 16, r * 0.9, r * 1.22, i * TAU / 24, (i + 1) * TAU / 24, i % 2 ? CARD_RED : CARD_BLACK, 1, 0.58);
    g.lineStyle(3, GILT, 1); g.strokeEllipse(x, y + 16, r * 2.44, r * 1.42);
    g.fillStyle(0x140c04, 1); g.fillEllipse(x, y + 8 + sink, r * 2 + 8, r * 1.2 + 8); g.fillStyle(GILT_DARK, 1); g.fillEllipse(x, y + 6 + sink, r * 2, r * 1.2); g.fillStyle(GILT, 1); g.fillEllipse(x, y + sink, r * 2, r * 1.18); g.fillStyle(mixC(GILT, 0x000000, 0.22), 1); g.fillEllipse(x, y + 3 + sink, r * 1.72, r * 0.98); g.lineStyle(2, GILT_LIT, 0.8); g.strokeEllipse(x, y + 3 + sink, r * 1.3, r * 0.7);
    if (ok) { g.fillStyle(0x5aff90, 0.3 + 0.2 * Math.sin(t * 12)); g.fillEllipse(x, y + 3 + sink, r * 1.72, r * 0.98); }
    v.th.forEach((q, i) => { if (q[2] === T_DELIVERED) goldBar(g, q[0], q[1] + sink, BARS[i], i === 4 && v.v[3] > 0); });
    // The dial above it: how much there is, and how much there should be.
    const dx = x, dy = 262, R = 58, ang = (n: number) => Math.PI * 0.8 + clamp01(n / 34) * Math.PI * 1.4;
    g.fillStyle(0x140c04, 1); g.fillRect(dx - 11, dy + 40, 22, 98); g.fillStyle(GILT_DARK, 1); g.fillRect(dx - 7, dy + 40, 14, 96); hi.fillStyle(0x140c04, 1); hi.fillCircle(dx, dy, R + 8); hi.fillStyle(GILT, 1); hi.fillCircle(dx, dy, R + 5); hi.fillStyle(0xf4ead2, 1); hi.fillCircle(dx, dy, R);
    for (let n = 0; n <= 34; n++) { const a = ang(n), big = n % 5 === 0; hi.lineStyle(big ? 3 : 1.5, 0x2a1c10, 1); hi.lineBetween(dx + Math.cos(a) * (R - 3), dy + Math.sin(a) * (R - 3), dx + Math.cos(a) * (R - (big ? 13 : 8)), dy + Math.sin(a) * (R - (big ? 13 : 8))); }
    if (want) { const a = ang(want); slab(hi, [{ x: dx + Math.cos(a) * (R - 12), y: dy + Math.sin(a) * (R - 12) }, { x: dx + Math.cos(a - 0.12) * (R + 13), y: dy + Math.sin(a - 0.12) * (R + 13) }, { x: dx + Math.cos(a + 0.12) * (R + 13), y: dy + Math.sin(a + 0.12) * (R + 13) }], 0x3ad070, 0x140c04, 2.5); }
    const a = ang(v.v[2]) + Math.sin(t * 17) * 0.012; hi.lineStyle(7, 0x140c04, 1); hi.lineBetween(dx, dy, dx + Math.cos(a) * (R - 12), dy + Math.sin(a) * (R - 12)); hi.lineStyle(4, CARD_RED, 1); hi.lineBetween(dx, dy, dx + Math.cos(a) * (R - 12), dy + Math.sin(a) * (R - 12)); hi.fillStyle(0x140c04, 1); hi.fillCircle(dx, dy, 8); hi.fillStyle(GILT, 1); hi.fillCircle(dx, dy, 5.5);
    if (want) { slab(hi, [{ x: dx - 66, y: dy + 30 }, { x: dx + 66, y: dy + 30 }, { x: dx + 66, y: dy + 60 }, { x: dx - 66, y: dy + 60 }], 0x20140c, GILT, 3); text('sum', dx, dy + 45, `${sum} of ${want}`, 19, ok ? '#7affa0' : sum > want ? '#ff8a6a' : '#ffe08a'); }
    const c = v.carrying(v.mySlot); if (c >= 0) { ring(x, y + 14, 104, 0x5aff90); arrow(x, y - 58 + Math.sin(t * 5) * 5, Math.PI / 2, 0x5aff90); }
    v.th.forEach((q, i) => { if (q[2] === T_GROUND) { ring(q[0], q[1] + 4, 32, GILT_LIT); goldBar(g, q[0], q[1], BARS[i], i === 4 && v.v[3] > 0); } else if (q[2] === T_CARRIED) goldBar(hi, q[0], q[1] - 40, BARS[i], i === 4 && v.v[3] > 0); });
    v.th.forEach((q, i) => text(`bar${i}`, q[0], q[1] + (q[2] === T_CARRIED ? -46 : q[2] === T_DELIVERED ? sink - 6 : -6), i === 4 && v.v[3] ? '4!' : `${BARS[i].says}`, 13, i === 4 && v.v[3] ? '#ff9a8a' : '#fff4c8'));
  },
  onFx: (kind, [x, y]) => kind === 'paid' ? { ms: 1000, paint: ({ hi }, k) => coinBurst(hi, x, y, k, 24, 180) } : { ms: 320, paint: ({ hi }, k) => spray(hi, x, y, k, 50, 8, GILT_LIT) },
};
function goldBar(g: G, x: number, y: number, b: { is: number; says: number }, found: boolean): void {
  const w = 17 + b.says * 1.5, h = 10 + b.says * 0.5, c = found ? 0x7a7a88 : 0xe0a828, l = found ? 0xb0b0c0 : 0xffdc70;
  g.fillStyle(0x000000, 0.35); g.fillEllipse(x + 2, y + h, w * 2.2, h); slab(g, [{ x: x - w, y: y + h }, { x: x + w, y: y + h }, { x: x + w - 5, y: y - h + 4 }, { x: x - w + 5, y: y - h + 4 }], mixC(c, 0x000000, 0.3), 0x1c1004, 3); slab(g, [{ x: x - w + 5, y: y - h + 4 }, { x: x + w - 5, y: y - h + 4 }, { x: x + w - 9, y: y - h - 6 }, { x: x - w + 9, y: y - h - 6 }], l, 0x1c1004, 2); g.fillStyle(c, 1); g.fillRect(x - w + 6, y - h + 8, w * 2 - 12, h * 1.4); g.fillStyle(0xffffff, 0.5); g.fillRect(x - w + 8, y - h + 9, 5, h * 1.1);
}

// ── 8. The standards ─────────────────────────────────────────────────

const POLES: Pt[] = [{ x: 262, y: 366 }, { x: 938, y: 366 }, { x: 600, y: 570 }], CLOTH = [CARD_RED, 0x20202c, 0xd8a83a], SUIT = ['heart', 'spade', 'lot'] as const;
const HOLD_R = 78, FLYING = 0.5, holdFor = (v: { party: number }): number => (v.party === 1 ? 15 : v.party === 2 ? 20 : 27), WARN = 2.4, LANE = 50, RUN = 860;
/** v: [three flags: how far up 0–1, seconds held with all three flying, which lane is being ridden (−1), seconds of warning left (0: they are in it), how far across they are, which way, seconds to the next charge]. */
export const standards: Script = {
  name: 'fly all three standards at once',
  crew: 3,
  begin: (h) => { h.v.push(0, 0, 0, 0, -1, 0, 0, 1, 15); h.tally(0, 3); },
  tick: (h) => {
    const v = h.v, alone = h.party === 1;
    POLES.forEach((p, i) => {
      const was = v[i], kept = h.count(p.x, p.y, HOLD_R) > 0, dead = h.husks.filter((k) => dist(k, p) < 66).length;
      if (!kept) v[i] = Math.max(0, was - h.dt * (dead ? (h.party === 2 ? 0.12 : 0.22) : alone ? 0.02 : h.party === 2 ? 0.03 : 0.06));
      else if (dead > 2) v[i] = Math.max(0, was - h.dt * 0.05);
      if (was >= FLYING && v[i] < FLYING) { h.sfx('ui-denied', 0.7); h.fx('fell', p.x, p.y); }
    });
    const up = [0, 1, 2].filter((i) => v[i] >= FLYING).length, was = v[3], need = holdFor(h);
    if (h.tally(up, 3), up === 3) { v[3] += h.dt; if (was === 0) h.say('All three! Now KEEP them there! Every recruit on the isle can see that!'); }
    h.progress(v[3] / need); h.timer(up === 3 ? need - v[3] : -1);
    for (const [k, line] of [[0.35, 'They are laying their pikes down! Some of them are just… going home.'], [0.72, 'Nearly! The whole back rank has sat down!']] as const) if (was < need * k && v[3] >= need * k) { h.say(line); h.summon(isleHusk('fate', 'croupier')); h.summon(isleHusk('fate', 'debtor')); }
    if (v[3] >= need) { h.sfx('train-horn', 0.8); h.done(); return; }
    // The King's Horse. They were told to charge at the flags and nobody has told them to stop.
    if (v[4] < 0) { v[8] -= h.dt; if (v[8] <= 0 && up > 0) { const flying = [0, 1, 2].filter((i) => v[i] >= 0.2); v[4] = flying[Math.floor(h.rnd() * flying.length)]; v[5] = WARN; v[7] = h.rnd() < 0.5 ? 1 : -1; h.sfx('train-horn', 0.4); if (v[3] < 8) h.say('Hooves! Off that line, let them by, and get straight back on it!'); } return; }
    if (v[5] > 0) { v[5] -= h.dt; if (v[5] <= 0) { v[5] = 0; v[6] = v[7] > 0 ? -140 : 1340; h.sfx('quake', 0.7); } return; }
    const x0 = v[6], y = POLES[v[4]].y; v[6] += v[7] * RUN * h.dt; const lo = Math.min(x0, v[6]), hiX = Math.max(x0, v[6]);
    for (const p of h.people) if (p.x >= lo && p.x < hiX && Math.abs(p.y - y) < LANE) { h.hurt(p.id, 32); h.shove(p.id, v[7] * 520, p.y < y ? -460 : 460); h.sfx('hit-heavy', 0.7); }
    for (const k of h.husks) if (k.x >= lo && k.x < hiX && Math.abs(k.y - y) < LANE + 8) k.takeForeignDamage(260);
    if (v[6] < -300 || v[6] > 1500) { v[4] = -1; v[8] = h.party <= 2 ? 13 : 9; }
  },
  focus: (v, _who, see) => POLES.forEach((p, i) => { if (v.v[i] < 0.995) see(i, p.x, p.y + 16, 'Haul the standard up', v.v[i], 76); }),
  use: (h, i, p) => { const was = h.v[i]; h.v[i] = Math.min(1, was + (h.dt / 2.8) * p.rate); if (h.rnd() < h.dt * 2.5) h.sfx('chain', 0.3); if (was < FLYING && h.v[i] >= FLYING) { h.sfx('status-buff', 0.6); h.fx('up', POLES[i].x, POLES[i].y); } },
  jobs: (h, p) => {
    const v = h.v, all = POLES.map((q, i): Job => ({ key: `flag${i}`, x: q.x + (i === 1 ? -26 : 26), y: q.y + 24, work: v[i] < 0.97, near: 26 }));
    if (h.party > 2) return nearFirst(p, all);
    // Two of you, three of them: top this one up, then the lowest that nobody is at.
    if (h.party === 2) { const near = POLES.findIndex((q) => dist(q, p) < 96), taken = (i: number): boolean => h.people.some((o) => o.id !== p.id && dist(o, POLES[i]) < 96), open = [0, 1, 2].filter((i) => i === near || !taken(i)).sort((a, b) => v[a] - v[b]); return [all[near >= 0 && v[near] < 0.96 ? near : open[0] ?? 0]]; }
    // One of you and three of them: top this one up, then the lowest.
    const here = POLES.findIndex((q) => dist(q, p) < 96);
    return [here >= 0 && v[here] < 0.96 ? all[here] : all[[0, 1, 2].sort((a, b) => v[a] - v[b])[0]]];
  },
  anchor: () => ({ x: 600, y: 420, r: 230 }),
  danger: (v, x, y) => { const l = v.v[4]; if (l < 0 || Math.abs(y - POLES[l].y) > LANE + 14) return false; if (v.v[5] > 1.2) return false; return v.v[5] > 0 || (x - v.v[6]) * v.v[7] > -40; },
  // The rank and file march on the flags, not on you.
  lure: (h, k) => { if (k.variant.id.startsWith('jrn-fate') || k.netId % 3) return null; const i = [0, 1, 2].filter((n) => h.v[n] > 0.1).sort((a, b) => dist(POLES[a], k) - dist(POLES[b], k))[0]; return i === undefined || h.nearest(k.x, k.y, 110) ? null : { x: POLES[i].x, y: POLES[i].y + 22 }; },
  goal: (v) => { const down = [0, 1, 2].filter((i) => v.v[i] < FLYING); return v.v[4] >= 0 && Math.abs(v.me.y - POLES[v.v[4]].y) < LANE + 10 && !v.me.downed ? 'HOOVES! Get off the line!' : !down.length ? 'All three are flying. Keep them up!' : down.length < 3 ? `${3 - down.length} of 3 flying. The ${down.map((i) => ['red', 'black', 'gold'][i]).join(' and the ')} one${down.length > 1 ? 's are' : ' is'} down` : null; },
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const l = v.v[4], all = [0, 1, 2].every((i) => v.v[i] >= FLYING);
    if (l >= 0) { // Where they are going to ride.
      const y = POLES[l].y, warn = v.v[5] > 0, d = v.v[7]; g.fillStyle(0xc8281a, warn ? 0.18 + 0.14 * Math.sin(t * 14) : 0.2); g.fillRect(0, y - LANE, 1200, LANE * 2); for (const e of [-1, 1]) for (let x = 0; x < 1200; x += 46) { g.fillStyle(0xffb090, 0.8); g.fillRect(x + ((t * 90 * d) % 46), y + e * LANE - 2, 26, 4); }
      for (let i = 0; i < 9; i++) { const u = ((i / 9 + t * 0.35 * d) % 1 + 1) % 1, x = u * 1200; g.fillStyle(0x2a0a06, 0.7); for (const e of [-1, 1]) { g.fillEllipse(x, y + e * 16, 17, 12); g.fillStyle(0xc8281a, 0.6); g.fillEllipse(x + 4 * d, y + e * 16, 9, 5); g.fillStyle(0x2a0a06, 0.7); } }
      if (warn) for (let i = 0; i < 3; i++) arrow(d > 0 ? 60 + i * 38 : 1140 - i * 38, y, d > 0 ? 0 : Math.PI, 0xffb090, 0.5 + 0.5 * Math.sin(t * 12 - i));
    }
    POLES.forEach((p, i) => {
      const k = v.v[i], up = k >= FLYING, c = CLOTH[i];
      g.fillStyle(up ? mixC(c, 0xffffff, 0.35) : 0x000000, up ? 0.13 : 0.12); g.fillEllipse(p.x, p.y + 10, HOLD_R * 2, HOLD_R * 1.2); edgePts(g, wobble(p.x, p.y + 10, HOLD_R, HOLD_R * 0.6, 0, i, 0), 3, up ? 0x8affb0 : 0xffb080, 0.7);
      // Chips and drumheads round the foot of it.
      for (let q = 0; q < 5; q++) chipStack(g, p.x + Math.cos(q * 1.26 + 0.6) * 25, p.y + 8 + Math.sin(q * 1.26 + 0.6) * 11, 3 + (q % 3), q % 2 ? CARD_RED : CARD_BLACK, 8);
      warBanner(hi, p.x, p.y + 6, 54 + 78 * k, c, SUIT[i], t * 3 + i, k < 0.25 ? 1 : 0); hi.fillStyle(0x140c04, 1); hi.fillRect(p.x - 7, p.y - 8, 14, 12); hi.fillStyle(GILT, 1); hi.fillRect(p.x - 5, p.y - 6, 10, 8);
      bar(p.x, p.y + 42, 74, k, up ? 0x5aff90 : 0xffa04a); if (!up) { ring(p.x, p.y + 12, 48, 0xffc070); arrow(p.x, p.y - 84 + Math.sin(t * 5) * 6, Math.PI / 2, 0xffc070); }
      if (all) for (let n = 0; n < 9; n++) { const q = POLES[(i + 1) % 3], u = (n / 9 + t * 0.4) % 1; air.fillStyle(GILT_LIT, 0.5); air.fillCircle(p.x + (q.x - p.x) * u, p.y - 80 + (q.y - p.y) * u - Math.sin(u * 3.14) * 30, 3); }
    });
    if (l >= 0 && v.v[5] <= 0) for (let i = 0; i < 3; i++) { const x = v.v[6] - v.v[7] * i * 84, y = POLES[l].y + [0, -26, 26][i] + 26; horse(hi, x, y, 1.15, v.v[7], t * 17 + i * 2, [CARD_RED, 0x24202e, 0x6a1a2a][i], true, 0x4a4438); for (let n = 0; n < 4; n++) { const u = (t * 3 + n / 4 + i * 0.2) % 1; g.fillStyle(0xb09878, 0.5 * (1 - u)); g.fillCircle(x - v.v[7] * (30 + u * 70), y + 2 - u * 20, 7 + u * 12); } }
  },
  onFx: (kind, [x, y]) => ({ ms: 600, paint: ({ hi }, k) => spray(hi, x, y - 40, k, 90, 14, kind === 'up' ? GILT_LIT : 0x9a6a5a) }),
};

// ── 9. Double or nothing ─────────────────────────────────────────────

const TABLE: Pt = { x: 600, y: 406 }, BELL: Pt = { x: 424, y: 410 }, PUSH: Pt = { x: 776, y: 410 }, GOAL = 36, STAKE = 3, CHOOSE = 8;
/** Places on the floor where a chip can come to rest. */
const FELT: Pt[] = [{ x: 600, y: 170 }, { x: 500, y: 200 }, { x: 664, y: 206 }, { x: 478, y: 262 }, { x: 830, y: 270 }, { x: 330, y: 330 }, { x: 880, y: 370 }, { x: 330, y: 430 }, { x: 870, y: 480 }, { x: 400, y: 580 }, { x: 520, y: 560 }, { x: 640, y: 590 }, { x: 790, y: 596 }, { x: 600, y: 520 }, { x: 510, y: 300 }, { x: 690, y: 296 }, { x: 460, y: 490 }, { x: 710, y: 510 }, { x: 250, y: 520 }, { x: 270, y: 240 }, { x: 950, y: 270 }, { x: 960, y: 560 }, { x: 220, y: 400 }, { x: 900, y: 620 }];
/** The hand: which places, off a number everybody has. Good chips first, jokers after. */
const spots = (seed: number, n: number): Pt[] => { const step = [5, 7, 11, 13, 17, 19, 23][Math.floor(seed) % 7]; return Array.from({ length: n }, (_, i) => FELT[(Math.floor(seed / 7) + i * step) % FELT.length]); };
/** v: [banked, the pot, dealt (1) or choosing (0), seconds left, the seed, chips taken (bits), good chips, jokers, pushes in a row, needed]. */
export const double: Script = {
  name: 'double or nothing',
  crew: 3,
  begin: (h) => { h.v.push(0, STAKE, 0, 3, 0, 0, 0, 0, 0, 0); h.tally(0, GOAL); },
  tick: (h) => {
    const v = h.v, was = v[3], alone = h.party === 1; v[3] = Math.max(0, was - h.dt);
    if (Math.ceil(was) !== Math.ceil(v[3]) && v[3] < 3.5) h.sfx('countdown-tick', 0.5);
    if (!v[2]) { h.timer(v[1] > STAKE ? v[3] : -1); if (v[3] <= 0) deal(h); return; }
    h.timer(v[3]);
    const at = spots(v[4], v[6] + v[7]);
    at.forEach((c, i) => {
      if (v[5] & (1 << i)) return;
      const p = h.nearest(c.x, c.y, 34); if (!p || p.f.downed || (i >= v[6] && p.bot)) return;
      v[5] |= 1 << i;
      if (i < v[6]) { h.fx('chip', c.x, c.y); h.sfx('money', 0.45); } else { h.blast(c.x, c.y, 74, 0xc86aff, 26, 130); h.fx('joke', c.x, c.y); h.sfx('fear-giggle', 0.7); }
    });
    const got = at.filter((_, i) => i < v[6] && v[5] & (1 << i)).length;
    h.progress(got / v[9]);
    if (got >= v[9]) {
      v[1] *= 2; v[8]++; v[2] = 0; v[3] = CHOOSE; h.sfx('jackpot', 0.6 + v[8] * 0.08); h.fx('win', TABLE.x, TABLE.y); h.shards(1); h.progress(0);
      h.say(v[8] === 1 ? `That makes ${v[1]}. Ring the bell and it is ours. Or push the lever, and it doubles, or it is nobody's.` : v[1] >= 24 ? `${v[1]}! Marlo would like it noted that Marlo is NOT looking.` : `${v[1]} on the table. Bank it, or push?`);
      return;
    }
    if (v[3] > 0) return;
    const lostPot = v[1]; v[1] = STAKE; v[8] = 0; v[2] = 0; v[3] = 3.4; h.progress(0); h.sfx('defeat', 0.4); h.fx('bust', TABLE.x, TABLE.y); h.summon(null); h.summon(isleHusk('fate', 'croupier'));
    h.say(lostPot > STAKE ? `And it is all gone. ${lostPot} of them. That is how the place was paid for.` : 'Too slow. It only cost you the stake.'); void alone;
  },
  focus: (v, _who, see) => {
    if (v.v[2] || v.v[1] <= STAKE) return;
    see(0, BELL.x, BELL.y, `BANK ${v.v[1]}`, 0, 74); see(1, PUSH.x, PUSH.y, `PUSH IT: ${v.v[1] * 2} or nothing`, 0, 74);
  },
  use: (h, k, p) => {
    const v = h.v; if (!(p.tap || p.bot) || v[2] || v[1] <= STAKE) return;
    if (k === 1) { deal(h); return; }
    v[0] = Math.min(GOAL, v[0] + v[1]); h.tally(v[0], GOAL); h.sfx('reward-big', 0.7); h.fx('bank', BELL.x, BELL.y); const first = v[0] === v[1];
    v[1] = STAKE; v[8] = 0; v[3] = 3;
    if (v[0] >= GOAL) { h.done(); return; }
    h.say(first ? 'Banked. They cannot touch it. They have started putting JOKERS in the deal, mind. Leave the ones that grin.' : `${v[0]} in the box. ${GOAL} and we can all go home.`);
    if (first) { h.summon(isleHusk('fate', 'joker')); h.summon(isleHusk('fate', 'joker')); }
  },
  jobs: (h, p) => {
    const v = h.v;
    if (v[2]) return nearFirst(p, spots(v[4], v[6] + v[7]).flatMap((c, i): Job[] => (i < v[6] && !(v[5] & (1 << i)) ? [{ key: `chip${i}-${v[4]}`, x: c.x, y: c.y, near: 16 }] : [])));
    if (v[1] <= STAKE) return [{ key: 'by', x: TABLE.x, y: TABLE.y + 96, many: true, near: 60 }];
    // The careful way: bank at twelve. A bot leaves it to you until the clock has nearly gone.
    const bank = v[1] >= 12 || v[0] + v[1] >= GOAL, slow = p.bot && v[3] > 2.4;
    return [{ key: bank ? 'bank' : 'push', x: bank ? BELL.x - 14 : PUSH.x + 14, y: (bank ? BELL : PUSH).y + 34, work: !slow, near: 20 }];
  },
  anchor: () => ({ x: 600, y: 440, r: 240 }),
  danger: (v, x, y) => !!v.v[2] && spots(v.v[4], v.v[6] + v.v[7]).some((c, i) => i >= v.v[6] && !(v.v[5] & (1 << i)) && Math.hypot(c.x - x, c.y - y) < 42),
  goal: (v) => { if (!v.v[2]) return v.v[1] > STAKE ? `${v.v[1]} in the pot. BANK it, or PUSH for ${v.v[1] * 2}?` : 'The House is dealing. Get ready to grab'; const got = spots(v.v[4], v.v[6]).filter((_, i) => v.v[5] & (1 << i)).length; return `Grab ${Math.max(0, v.v[9] - got)} more chips${v.v[7] ? '. Not the jokers' : ''}. ${v.v[1] * 2} or nothing`; },
  paint: ({ g, hi, air, v, t, ring, arrow, text }) => {
    const pot = v.v[1], on = !!v.v[2], can = !on && pot > STAKE, { x, y } = TABLE;
    // The table: a drum of baize, with the pot on it getting taller.
    shadow(g, x, y + 40, 210, 60, 0.45); g.fillStyle(0x140806, 1); g.fillEllipse(x, y + 30, 186, 82); g.fillRect(x - 93, y - 6, 186, 38); g.fillStyle(MAHOGANY, 1); g.fillEllipse(x, y + 27, 178, 74); g.fillRect(x - 89, y - 6, 178, 34); for (let i = 0; i < 9; i++) { g.fillStyle(i % 2 ? CARD_RED : CARD_BLACK, 1); g.fillRect(x - 84 + i * 19, y + 6 + Math.sin((i / 8) * Math.PI) * 20, 15, 18); g.fillStyle(GILT, 0.8); g.fillCircle(x - 76.5 + i * 19, y + 15 + Math.sin((i / 8) * Math.PI) * 20, 2.6); }
    g.fillStyle(0x140806, 1); g.fillEllipse(x, y - 8, 194, 92); g.fillStyle(MAHOGANY_LIT, 1); g.fillEllipse(x, y - 11, 188, 86); g.fillStyle(0x1e6a3a, 1); g.fillEllipse(x, y - 12, 164, 70); g.fillStyle(0x3a9a5a, 0.4); g.fillEllipse(x - 14, y - 20, 100, 34); g.lineStyle(2, GILT_LIT, 0.6); g.strokeEllipse(x, y - 12, 134, 54);
    const n = Math.min(24, pot), piles = Math.ceil(n / 6); for (let i = 0; i < piles; i++) chipStack(hi, x + [-58, 58, -22, 22][i], y + [2, 2, 18, 18][i], Math.min(6, n - i * 6), [CARD_RED, 0x24202e, GILT, 0x2a5ab8][i % 4], 15);
    text('pot', x, y - 76 - (can ? Math.abs(Math.sin(t * 4)) * 5 : 0), `${pot}`, 30, pot >= 24 ? '#ff9a5a' : '#ffe08a'); text('pot2', x, y - 53, on ? `win: ${pot * 2}` : 'in the pot', 11, '#f2e8d0');
    // Two ways to go.
    pedestal(g, BELL.x, BELL.y + 6, 34, 44); brassBell(hi, BELL.x, BELL.y - 58, 1.3, can ? t * 0.6 : 0); pedestal(g, PUSH.x, PUSH.y + 6, 34, 44); lever(hi, PUSH.x, PUSH.y - 30, on ? 1 : 0, CARD_RED);
    text('bank', BELL.x, BELL.y + 32, 'BANK', 14, can ? '#7affa0' : '#a89a80'); text('push', PUSH.x, PUSH.y + 32, 'PUSH', 14, can ? '#ff9a7a' : '#a89a80');
    if (can) { ring(BELL.x, BELL.y + 14, 46, 0x5aff90); ring(PUSH.x, PUSH.y + 14, 46, 0xff7a5a); arrow(BELL.x, BELL.y - 92 + Math.sin(t * 5) * 6, Math.PI / 2, 0x5aff90); arrow(PUSH.x, PUSH.y - 100 + Math.sin(t * 5 + 1) * 6, Math.PI / 2, 0xff7a5a); }
    // What is safe.
    slab(g, [{ x: BELL.x - 128, y: BELL.y - 36 }, { x: BELL.x - 58, y: BELL.y - 36 }, { x: BELL.x - 58, y: BELL.y + 14 }, { x: BELL.x - 128, y: BELL.y + 14 }], 0x3a4452, 0x0c0c12, 4); g.fillStyle(0x5a6676, 1); g.fillRect(BELL.x - 124, BELL.y - 32, 62, 9); for (let i = 0; i < Math.floor(v.v[0] / 4); i++) chip(g, BELL.x - 114 + (i % 4) * 14, BELL.y - 40 - Math.floor(i / 4) * 7, 8, i % 2 ? CARD_RED : GILT); text('safe', BELL.x - 93, BELL.y - 8, `${v.v[0]} / ${GOAL}`, 13, '#ffe08a');
    if (!on) return;
    const at = spots(v.v[4], v.v[6] + v.v[7]), age = clamp01((roundFor(v) - v.v[3]) / 0.5), low = v.v[3] < 3;
    at.forEach((c, i) => {
      if (v.v[5] & (1 << i)) return;
      const px = x + (c.x - x) * age, py = y + (c.y - y) * age - Math.sin(age * Math.PI) * 110, hop = Math.abs(Math.sin(t * 5 + i)) * 7;
      if (i < v.v[6]) { g.fillStyle(0x000000, 0.35); g.fillEllipse(px, py + 9, 40, 18); if (age >= 1) ring(px, py + 6, 25, low ? 0xff8a5a : 0x8affb0); chip(hi, px, py - hop - 6, 18, i % 3 === 0 ? GILT : i % 3 === 1 ? CARD_RED : 0x2a5ab8); hi.fillStyle(0xffffff, 0.35 + 0.35 * Math.sin(t * 6 + i)); hi.fillEllipse(px - 6, py - hop - 11, 10, 5); }
      else { // It grins.
        g.fillStyle(0x6a1ab0, 0.25 + 0.12 * Math.sin(t * 8)); g.fillEllipse(px, py + 6, 82, 52); g.lineStyle(3, 0xd88aff, 0.8); g.strokeEllipse(px, py + 6, 82, 52); playingCard(hi, px, py - 10, 34, 46, Math.sin(t * 3 + i) * 0.15, 'blank'); hi.fillStyle(0x6a2ab0, 1); hi.fillCircle(px, py - 8, 11); for (const s of [-1, 1]) { hi.fillTriangle(px + s * 3, py - 15, px + s * 11, py - 11, px + s * 15, py - 26); hi.fillStyle(GILT_LIT, 1); hi.fillCircle(px + s * 15, py - 26, 3); hi.fillCircle(px + s * 4, py - 10, 2.8); hi.fillStyle(0x6a2ab0, 1); } hi.lineStyle(2.5, GILT_LIT, 1); hi.beginPath(); hi.arc(px, py - 7, 6.5, 0.2, Math.PI - 0.2); hi.strokePath();
      }
    });
    if (low) { air.lineStyle(6, 0xff5a3a, 0.4 + 0.4 * Math.sin(t * 14)); air.strokeEllipse(x, y - 10, 210, 104); }
  },
  onFx: (kind, [x, y]) => kind === 'chip' ? { ms: 420, paint: ({ hi }, k) => { chip(hi, x + (TABLE.x - x) * k, y + (TABLE.y - 40 - y) * k - Math.sin(k * 3.1) * 70, 13, GILT, 1); spray(hi, x, y, k, 40, 7, GILT_LIT); } }
    : kind === 'win' || kind === 'bank' ? { ms: 950, paint: ({ hi }, k) => coinBurst(hi, x, y - 20, k, 24, 190) } : { ms: 900, paint: ({ hi }, k) => cardBurst(hi, x, y - 10, k, 16, 210) },
};
const roundFor = (v: View): number => 9.5 + v.v[8] * 0.8;
function deal(h: Host): void {
  const v = h.v, alone = h.party === 1;
  v[4] = Math.floor(h.rnd() * 160); v[5] = 0; v[6] = (alone ? 4 : 7) + v[8]; v[9] = v[6] - (v[8] ? 1 : 0); v[7] = v[0] > 0 ? 2 + v[8] : v[8]; v[2] = 1; v[3] = roundFor(h); h.sfx('card-shuffle', 0.8);
  if (v[8]) h.summon(null);
}
