import { mixC, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, isleHusk, toSegment, along, type Host, type Job, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_DELIVERED, T_GROUND, type Pt } from '../../JourneyTypes';
import { fillPts, post, rope, spray } from '../kit';
import { clearOne, inShade, minding, moth, nearFirst, noonAt, shades } from './noon';

// ── 5. The trial ─────────────────────────────────────────────────────

const PANS: Pt[] = [{ x: 590, y: 360 }, { x: 830, y: 360 }], POSTX = 710, BENCH: Pt = { x: 710, y: 470 }, DOCK: Pt = { x: 710, y: 170 };
const TABLES: Pt[] = [{ x: 400, y: 470 }, { x: 960, y: 220 }, { x: 560, y: 600 }, { x: 985, y: 485 }];
/** `side`: 0 speaks for them, 1 against. A forgery throws no shadow. */
interface Exhibit { art: number; side: 0 | 1; w: number; forged?: boolean; label: string; line: string }
interface Case { who: number; name: string; charge: string; ex: Exhibit[]; free: boolean; read: string }
const CASES: Case[] = [
  { who: 0x5a8ad8, name: 'THE LAMPLIGHTER', charge: 'The lamplighter is charged with keeping a candle, unlit, "in readiness for a night".', free: true, read: 'Not guilty. You may keep the candle. You may even need it.', ex: [
    { art: 0, side: 0, w: 2, label: 'the candle', line: 'One candle. The wick is as white as the day it was made. That speaks for them.' },
    { art: 1, side: 0, w: 1, label: 'a dusk ticket', line: 'A Dusk Ticket: one hour of shade, stamped, in date. That speaks for them.' },
    { art: 2, side: 1, w: 3, forged: true, label: 'a black curtain', line: 'A curtain, "found in their room". It throws no shadow at all. Somebody made this up.' },
    { art: 3, side: 1, w: 1, label: 'a warm match', line: 'A match, burnt. Against them, a little.' }] },
  { who: 0xb0503a, name: 'THE CLERK', charge: 'The clerk of the Dusk-house is charged with selling other people their own shade.', free: false, read: 'Guilty. They look relieved, if anything.', ex: [
    { art: 1, side: 1, w: 2, label: 'forty tickets', line: 'Forty Dusk Tickets in forty different names, in one pocket. Against them.' },
    { art: 4, side: 0, w: 1, label: 'a kind letter', line: 'A letter from their mother. She says they were a good child. For them, a little.' },
    { art: 5, side: 1, w: 2, label: 'a stopped watch', line: 'A stopwatch that says an hour is forty minutes. Against them.' },
    { art: 6, side: 0, w: 3, forged: true, label: 'a medal', line: 'A medal for honesty. No shadow under it. Nobody ever gave them this.' }] },
  { who: 0xf0f4ff, name: 'ALL OF YOU', charge: 'And the last case is you. Trespass, noise, and standing in unlicensed shade.', free: true, read: 'Not guilty, by reason of having somewhere better to be. The court rises. The court has not stood up in years.', ex: [
    { art: 2, side: 0, w: 2, label: 'a borrowed awning', line: 'The shade you stood in. It was always there. Nobody owns it. For you.' },
    { art: 7, side: 1, w: 3, forged: true, label: 'a signed confession', line: 'Your confession, signed. No shadow. Also, that is not how any of you write.' },
    { art: 4, side: 0, w: 2, label: 'a note from a Clear', line: '"They held the door for me." For you.' },
    { art: 5, side: 1, w: 1, label: 'your arrival time', line: 'You were late. Against you. A little.' }] },
];

const caseOf = (v: View): Case | undefined => CASES[v.v[0]];
const wrongs = (v: View): number[] => (caseOf(v)?.ex ?? []).flatMap((e, i) => { const at = v.v[3 + i]; return (e.forged ? at !== 0 : at !== e.side + 1) ? [i] : []; });
/** v: [cases done, gavel 0–1, tilt −1..1, which pan each exhibit is in (0 none, 1 for, 2 against) ×4, hands on the gavel, mistrials, then which have been looked at (bits), how far each has been read ×4, recess (s)]. th: the exhibits. */
const trialRaw: Script = {
  name: 'weigh the true evidence and leave the forgeries off',
  crew: 3,
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); lay(h); h.tally(0, 3); },
  tick: (h) => {
    const v = h.v, c = caseOf(h);
    if (!c) return;
    if (v[14] > 0) { v[14] -= h.dt; if (v[14] <= 0) { v[14] = 0; lay(h); h.say(c.charge, 'The Court'); } return; }
    let left = 0, right = 0; c.ex.forEach((e, i) => { if (v[3 + i] === 1) left += e.w; if (v[3 + i] === 2) right += e.w; });
    v[2] += (Math.max(-1, Math.min(1, (right - left) / 3)) - v[2]) * Math.min(1, h.dt * 3);
    const hands = h.people.filter((p) => p.hold && dist(p, BENCH) < 84 && h.carrying(p.id) < 0).length, need = Math.min(2, h.party);
    v[7] = hands;
    if (hands >= need) v[1] += h.dt / 1.7; else v[1] = Math.max(0, v[1] - h.dt);
    h.progress((v[0] + v.slice(3, 7).filter((a) => a > 0).length / 4) / 3);
    if (v[1] < 1) return;
    v[1] = 0; h.sfx('judgement', 0.9); h.fx('gavel', BENCH.x, BENCH.y);
    if (wrongs(h).length) {
      v[8]++; for (const p of h.people) if (dist(p, BENCH) < 130) { h.hurt(p.id, 26); const d = dist(p, BENCH) || 1; h.shove(p.id, ((p.x - BENCH.x) / d) * 520, ((p.y - BENCH.y) / d) * 520 + 60); }
      const bad = wrongs(h)[0], e = c.ex[bad];
      h.say(e.forged ? 'MISTRIAL! Something on that scale is a forgery. A true thing throws a shadow.' : v[3 + bad] === 0 ? 'MISTRIAL! The court has not been shown everything.' : 'MISTRIAL! That is in the wrong pan.', 'The Court');
      h.summon(null); if (e.forged || v[3 + bad] !== 0) { v[3 + bad] = 0; h.th[bad] = [TABLES[bad].x, TABLES[bad].y, T_GROUND, 0]; }
      return;
    }
    h.say(c.read, 'The Court'); h.fx('verdict', DOCK.x, DOCK.y, c.free ? 1 : 0); h.sfx(c.free ? 'holy-chord' : 'gravity-slam', 0.8); h.shards(2);
    v[0]++; h.tally(v[0], 3);
    if (v[0] >= 3) { h.done(); return; }
    for (let i = 3; i < 7; i++) v[i] = 0; for (let i = 9; i < 14; i++) v[i] = 0; v[14] = 3.4; h.th.length = 0; h.summon(isleHusk('light', v[0] === 1 ? 'clear' : 'censor')); h.summon(null);
  },
  focus: (v, who, see) => {
    const b = v.carrying(who), c = caseOf(v);
    if (!c || v.v[14] > 0) return;
    if (b >= 0) { PANS.forEach((p, i) => see(20 + i, p.x, p.y + 22, i ? 'Put it in AGAINST' : 'Put it in FOR', 0, 74)); see(30, TABLES[b].x, TABLES[b].y + 16, 'Put it back', 0, 50); return; }
    v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(i, q[0], q[1] + 14, v.v[9] & (1 << i) ? `Take ${c.ex[i].label}` : `Look at ${c.ex[i].label}`, v.v[10 + i]); else if (q[2] === T_DELIVERED) see(i, q[0], q[1] + 34, `Take back ${c.ex[i].label}`, 0, 44); });
    see(40, BENCH.x, BENCH.y, v.v[7] === 1 ? 'It takes two on the gavel' : 'Call for the verdict', v.v[1], 72);
  },
  use: (h, key, p) => {
    const v = h.v, c = caseOf(h), b = h.carrying(p.id);
    if (!c || key === 40) return;
    if (key < 20 && !(v[9] & (1 << key))) { v[10 + key] += (h.dt / 1.1) * p.rate; if (v[10 + key] < 1) return; v[10 + key] = 0; v[9] |= 1 << key; if (!p.bot || c.ex[key].forged) h.say(c.ex[key].line, 'Reading it'); h.take(key, p.id); return; }
    if (key < 20) { if (!(p.tap || p.bot) || (p.bot && h.th[key][2] === T_DELIVERED && !wrongs(h).includes(key))) return; v[3 + key] = 0; h.take(key, p.id); return; }
    if (b < 0 || !(p.tap || p.bot)) return;
    if (key === 30) { h.th[b] = [TABLES[b].x, TABLES[b].y, T_GROUND, 0]; return; }
    const side = key - 20, n = v.slice(3, 7).filter((a) => a === side + 1).length;
    v[3 + b] = side + 1; h.th[b] = [PANS[side].x + (n - 1) * 26, PANS[side].y, T_DELIVERED, 0]; h.sfx('ui-drop', 0.8);
  },
  jobs: (h, p) => {
    const v = h.v, c = caseOf(h), b = h.carrying(p.id);
    if (!c || v[14] > 0) return [];
    if (b >= 0) { const e = c.ex[b], to = e.forged ? { x: TABLES[b].x, y: TABLES[b].y + 24 } : { x: PANS[e.side].x, y: PANS[e.side].y + 34 }; return [{ key: `lay${b}`, ...to, work: dist(p, to) < 24, near: 18 }]; }
    const bad = wrongs(h).filter((i) => h.th[i][2] !== T_CARRIED);
    if (bad.length) return nearFirst(p, bad.map((i): Job => ({ key: `ex${v[0]}-${i}`, x: h.th[i][0], y: h.th[i][1] + 26, work: true, near: 24 })));
    if (wrongs(h).length) return [{ key: 'await', x: BENCH.x - 60, y: BENCH.y + 26, many: true }];
    return [{ key: 'gavel', x: BENCH.x + (p.id % 2 ? 26 : -26), y: BENCH.y + 26, work: true, near: 20, many: true }];
  },
  anchor: () => ({ x: 710, y: 470, r: 170 }),
  // Evidence weighs what it weighs.
  speed: (v, who) => { const b = who < 0 ? -1 : v.carrying(who); return b < 0 ? 1 : 0.94 - 0.15 * (caseOf(v)?.ex[b]?.w ?? 0); },
  goal: (v) => { const c = caseOf(v), b = v.carrying(v.mySlot); if (!c) return null; if (v.v[14] > 0) return 'Next case!'; if (b >= 0) return c.ex[b].side ? 'It speaks AGAINST them. Unless it is a forgery' : 'It speaks FOR them. Unless it is a forgery'; return wrongs(v).length ? null : v.v[7] === 1 ? 'The gavel takes two!' : 'It is all weighed. Everybody to the gavel'; },
  paint: ({ g, hi, air, v, t, ring, arrow, bar, text }) => {
    const c = caseOf(v), tilt = v.v[2], pan = (i: number): Pt => ({ x: PANS[i].x, y: PANS[i].y + (i ? 1 : -1) * tilt * 24 });
    // The dock, and whoever is in it.
    g.fillStyle(0x0a0a14, 0.35); g.fillEllipse(DOCK.x, DOCK.y + 32, 124, 28); g.fillStyle(0x2a1608, 1); g.fillRoundedRect(DOCK.x - 52, DOCK.y + 2, 104, 32, 6); g.fillStyle(0x9a6232, 1); g.fillRoundedRect(DOCK.x - 48, DOCK.y + 5, 96, 25, 4); g.fillStyle(0xe8b848, 1); g.fillRect(DOCK.x - 48, DOCK.y + 5, 96, 4); for (let i = -4; i <= 4; i++) { g.fillStyle(0x5a3414, 1); g.fillRect(DOCK.x + i * 11 - 1.5, DOCK.y + 11, 3, 17); }
    if (c) { clearOne(g, DOCK.x - (v.v[0] === 2 ? 26 : 0) + v.v[14] * 70, DOCK.y - 18 - Math.abs(Math.sin(v.v[14] * 7)) * 7, t, 1.05, 0.35 + 0.65 * (c.free ? 1 : 0.6), c.who, v.me.x > DOCK.x ? 1 : -1); if (v.v[0] === 2) clearOne(g, DOCK.x + 26, DOCK.y - 16, t + 2, 0.95, 1, 0xffb84a, -1); text('dock', DOCK.x, DOCK.y + 50, c.name, 13, '#fff4d0'); }
    // The jury, twelve of them, all quite see-through.
    for (let i = 0; i < 12; i++) { const x = 212 + (i % 6) * 60, y = 280 + Math.floor(i / 6) * 48; clearOne(air, x, y - Math.abs(Math.sin(t * 2 + i)) * 2, t + i, 0.72, 0.12 + (c && i < 6 + tilt * -5 ? 0.35 : 0), i % 3 ? 0x6a9ad0 : 0xd0a04a, 1, 0.9); }
    // The scale.
    g.fillStyle(0x0a0a14, 0.35); g.fillEllipse(POSTX, 402, 110, 26); hi.fillStyle(0x2a1608, 1); hi.fillRoundedRect(POSTX - 40, 384, 80, 18, 6); hi.fillRect(POSTX - 8, 244, 16, 144); hi.fillStyle(0xc8963a, 1); hi.fillRoundedRect(POSTX - 37, 386, 74, 12, 5); hi.fillRect(POSTX - 5, 246, 10, 140); hi.fillStyle(0xffe49a, 1); hi.fillRect(POSTX - 4, 248, 3, 136);
    const l = { x: PANS[0].x, y: 262 - tilt * 24 }, r = { x: PANS[1].x, y: 262 + tilt * 24 }; hi.lineStyle(14, 0x2a1608, 1); hi.lineBetween(l.x, l.y, r.x, r.y); hi.lineStyle(9, 0xe0ae4c, 1); hi.lineBetween(l.x, l.y, r.x, r.y); hi.lineStyle(2.5, 0xfff0b8, 1); hi.lineBetween(l.x, l.y - 3, r.x, r.y - 3); hi.fillStyle(0x2a1608, 1); hi.fillCircle(POSTX, 254, 15); hi.fillStyle(0xf4cc6a, 1); hi.fillCircle(POSTX, 254, 12);
    [l, r].forEach((e, i) => {
      const p = pan(i); for (const d of [-44, 0, 44]) { hi.lineStyle(2.5, 0x6a4a1c, 1); hi.lineBetween(e.x, e.y, p.x + d, p.y - 2); } hi.fillStyle(0x2a1608, 1); hi.slice(p.x, p.y - 3, 54, 0, Math.PI); hi.fillPath(); hi.fillStyle(i ? 0xf0b83a : 0x7a9ae8, 1); hi.slice(p.x, p.y - 1, 49, 0, Math.PI); hi.fillPath(); hi.fillStyle(0xffffff, 0.45); hi.fillEllipse(p.x - 16, p.y + 16, 26, 10); hi.fillStyle(0x2a1608, 1); hi.fillEllipse(p.x, p.y - 2, 110, 19); hi.fillStyle(mixC(i ? 0xf0b83a : 0x7a9ae8, 0x000000, 0.35), 1); hi.fillEllipse(p.x, p.y - 2, 100, 13);
      badge(hi, i, p.x, p.y + 26, 1); text(`pan${i}`, p.x, p.y + 62, i ? 'AGAINST' : 'FOR', 14, i ? '#ffd86a' : '#b8ccff');
    });
    // The bench, and the gavel that takes two.
    const ready = !!c && !wrongs(v).length, up = v.v[1] > 0 ? Math.sin(v.v[1] * 3) * 26 : 0; g.fillStyle(0x0a0a14, 0.35); g.fillEllipse(BENCH.x, BENCH.y + 18, 100, 24); g.fillStyle(0x2a1608, 1); g.fillEllipse(BENCH.x, BENCH.y + 8, 78, 30); g.fillStyle(0x9a6232, 1); g.fillEllipse(BENCH.x, BENCH.y + 4, 70, 24); g.fillStyle(0xc88a4c, 1); g.fillEllipse(BENCH.x, BENCH.y + 2, 52, 15);
    hi.lineStyle(11, 0x2a1608, 1); hi.lineBetween(BENCH.x + 6, BENCH.y - 14 - up, BENCH.x + 58, BENCH.y - 2 - up * 0.3); hi.lineStyle(7, 0xb87a40, 1); hi.lineBetween(BENCH.x + 6, BENCH.y - 14 - up, BENCH.x + 58, BENCH.y - 2 - up * 0.3); hi.fillStyle(0x2a1608, 1); hi.fillRoundedRect(BENCH.x - 25, BENCH.y - 34 - up, 40, 34, 7); hi.fillStyle(0x8a4a26, 1); hi.fillRoundedRect(BENCH.x - 22, BENCH.y - 31 - up, 34, 28, 5); hi.fillStyle(0xf0c860, 1); hi.fillRect(BENCH.x - 22, BENCH.y - 26 - up, 34, 4); hi.fillRect(BENCH.x - 22, BENCH.y - 12 - up, 34, 4);
    ring(BENCH.x, BENCH.y + 10, 50, ready ? 0x8affb0 : 0x8a7a6a); if (ready) arrow(BENCH.x, BENCH.y - 62 + Math.sin(t * 6) * 5, Math.PI / 2, 0x8affb0); if (v.v[1] > 0) bar(BENCH.x, BENCH.y - 70, 76, v.v[1], 0xffe08a);
    if (!c) return;
    TABLES.forEach((q, i) => { g.fillStyle(0x0a0a14, 0.25); g.fillEllipse(q.x, q.y + 26, 82, 20); g.fillStyle(0xb8b0a0, 1); g.fillRoundedRect(q.x - 30, q.y + 6, 60, 20, 4); g.fillStyle(0xf8f4e8, 1); g.fillEllipse(q.x, q.y + 6, 70, 24); g.lineStyle(2.5, 0xd8b050, 1); g.strokeEllipse(q.x, q.y + 6, 62, 19); if (v.th[i]?.[2] === T_GROUND && !v.v[3 + i]) ring(q.x, q.y + 10, 42, v.v[9] & (1 << i) ? 0xa89a80 : 0xffe08a); });
    v.th.forEach((q, i) => {
      const e = c.ex[i]; if (!e) return; const held = q[2] === T_CARRIED, on = q[2] === T_DELIVERED, side = v.v[3 + i] - 1, x = q[0], y = held ? q[1] - 52 : on ? pan(Math.max(0, side)).y - 16 : q[1] - 10, dark = inShade(v, q[0], q[1]);
      // The whole of the law: a true thing throws a shadow.
      if (!e.forged && !dark) { const gy = held ? q[1] + 20 : on ? y + 14 : q[1] + 6; (held ? g : hi).fillStyle(0x1a1440, 0.62); (held ? g : hi).fillEllipse(x + 17, gy, 46, 13); (held ? g : hi).fillTriangle(x - 6, gy + 3, x + 6, gy - 5, x + 46, gy + 1); }
      exhibit(held ? air : hi, e.art, x, y, held ? 1.15 : 1); if (v.v[9] & (1 << i) && !on) badge(held ? air : hi, e.side, x + 25, y - 19, 0.62);
      if (!on) text(`ex${i}`, x, y - 36, e.label, 12, dark ? '#a8a0d0' : '#fff8e4'); for (let n = 0; n < e.w; n++) { (held ? air : hi).fillStyle(0x2a1608, 1); (held ? air : hi).fillCircle(x - 6 * (e.w - 1) + n * 12, y + 20, 4.6); (held ? air : hi).fillStyle(0xf4cc6a, 1); (held ? air : hi).fillCircle(x - 6 * (e.w - 1) + n * 12, y + 20, 3); }
    });
    const mine = v.carrying(v.mySlot); if (mine >= 0) PANS.forEach((p, i) => { ring(p.x, p.y + 34, 40, i === c.ex[mine].side ? 0xffffff : 0x8a8a98); });
  },
  onFx: (kind, [x, y, free]) => kind === 'gavel' ? { ms: 500, paint: ({ hi, air }, k) => { spray(hi, x, y, k, 80, 12, 0xffe49a); air.lineStyle(8 * (1 - k), 0xffffff, 1 - k); air.strokeEllipse(x, y, 260 * k, 150 * k); } }
    : { ms: 1500, paint: ({ hi, air }, k) => { if (free) { for (let i = 0; i < 7; i++) moth(air, x + Math.cos(i * 0.9 + k * 3) * k * 160, y - k * 150 - i * 9, k * 40 + i, 1.2); } else { hi.fillStyle(0x0a0a14, 0.9 * Math.min(1, (1 - k) * 2)); hi.fillEllipse(x, y + 6, 100 * Math.min(1, k * 4), 36 * Math.min(1, k * 4)); } } },
};
export const CHARGE = CASES[0].charge;
export const trial = minding(trialRaw);
function lay(h: Host): void { h.th.length = 0; for (const t of TABLES.slice(0, caseOf(h)?.ex.length ?? 0)) h.th.push([t.x, t.y, T_GROUND, 0]); }
/** A moon for, a sun against. */
function badge(g: G, side: number, x: number, y: number, s: number): void {
  g.fillStyle(0x1a1440, 1); g.fillCircle(x, y, 15 * s); if (side) { g.fillStyle(0xffc83a, 1); for (let i = 0; i < 8; i++) { const a = i * 0.785; g.fillTriangle(x + Math.cos(a - 0.3) * 7 * s, y + Math.sin(a - 0.3) * 7 * s, x + Math.cos(a + 0.3) * 7 * s, y + Math.sin(a + 0.3) * 7 * s, x + Math.cos(a) * 13 * s, y + Math.sin(a) * 13 * s); } g.fillCircle(x, y, 7.5 * s); g.fillStyle(0xfff0b0, 1); g.fillCircle(x - 1.5 * s, y - 1.5 * s, 3.5 * s); } else { g.fillStyle(0xe8f0ff, 1); g.fillCircle(x, y, 10.5 * s); g.fillStyle(0x1a1440, 1); g.fillCircle(x + 5 * s, y - 2.5 * s, 9 * s); }
}
function exhibit(g: G, i: number, x: number, y: number, s: number): void {
  const o = 0x1c1420, R = (c: number, a: number, b: number, w: number, h: number, r = 2) => { g.fillStyle(c, 1); g.fillRoundedRect(x + a * s, y + b * s, w * s, h * s, r * s); };
  if (i === 0) { R(o, -9, -14, 18, 30, 3); R(0xf8f0d8, -6.5, -11.5, 13, 25, 2); R(0xffffff, -5, -10, 3, 21, 1); g.lineStyle(3 * s, o, 1); g.lineBetween(x, y - 13 * s, x + 2 * s, y - 20 * s); R(o, -15, 12, 30, 7, 3); R(0xd8a440, -13, 13.5, 26, 4, 2); }
  else if (i === 1) for (const d of [5, 0, -5]) { R(o, -19 + d * 0.6, -12 + d, 38, 23, 3); R(d < 0 ? 0xd8c8f0 : 0xb8a4e0, -16.5 + d * 0.6, -9.5 + d, 33, 18, 2); if (d < 0) { R(0x5a3a9a, -13 + d * 0.6, -6 + d, 16, 3); R(0x5a3a9a, -13 + d * 0.6, 0 + d, 11, 3); g.fillStyle(0xc83048, 1); g.fillCircle(x + (9 + d * 0.6) * s, y + d * s, 5 * s); } }
  else if (i === 2) { R(o, -20, -17, 40, 7, 3); R(0xc8963a, -18, -15.5, 36, 4, 2); for (let n = 0; n < 4; n++) { R(o, -17 + n * 8.5, -11, 10, 28, 4); R(n % 2 ? 0x3a3468 : 0x4a4488, -15.5 + n * 8.5, -11, 7, 25.5, 3); } }
  else if (i === 3) { g.lineStyle(8 * s, o, 1); g.lineBetween(x - 14 * s, y + 10 * s, x + 11 * s, y - 9 * s); g.lineStyle(4.6 * s, 0xe8c890, 1); g.lineBetween(x - 14 * s, y + 10 * s, x + 7 * s, y - 6 * s); g.fillStyle(o, 1); g.fillCircle(x + 12 * s, y - 10 * s, 7 * s); g.fillStyle(0x4a4448, 1); g.fillCircle(x + 12 * s, y - 10 * s, 4.6 * s); }
  else if (i === 4) { R(o, -19, -13, 38, 27, 3); R(0xfff8e8, -16.5, -10.5, 33, 22, 2); g.lineStyle(2.4 * s, 0xb8a888, 1); g.lineBetween(x - 16 * s, y - 10 * s, x, y + 2 * s); g.lineBetween(x + 16 * s, y - 10 * s, x, y + 2 * s); g.fillStyle(0xe05a6a, 1); g.fillCircle(x, y + 3 * s, 5 * s); }
  else if (i === 5) { g.fillStyle(o, 1); g.fillCircle(x, y + 1 * s, 17 * s); R(o, -5, -21, 10, 9, 2); g.fillStyle(0xd8a440, 1); g.fillCircle(x, y + 1 * s, 14.4 * s); g.fillStyle(0xffffff, 1); g.fillCircle(x, y + 1 * s, 10.6 * s); g.lineStyle(2.6 * s, 0xc83048, 1); g.lineBetween(x, y + 1 * s, x + 5 * s, y - 6 * s); g.lineBetween(x, y + 1 * s, x - 5 * s, y + 1 * s); }
  else if (i === 6) { g.fillStyle(o, 1); g.fillTriangle(x - 12 * s, y - 19 * s, x + 12 * s, y - 19 * s, x, y + 4 * s); g.fillStyle(0xc83048, 1); g.fillTriangle(x - 8 * s, y - 17 * s, x + 8 * s, y - 17 * s, x, y); g.fillStyle(o, 1); g.fillCircle(x, y + 7 * s, 12.5 * s); g.fillStyle(0xf4c848, 1); g.fillCircle(x, y + 7 * s, 10 * s); g.fillStyle(0xfff0b0, 1); g.fillCircle(x - 3 * s, y + 4 * s, 3.6 * s); }
  else { R(o, -15, -19, 30, 38, 3); R(0xfaf4e0, -12.5, -16.5, 25, 33, 2); for (let n = 0; n < 5; n++) R(0x5a5468, -9, -12 + n * 5, 18 - ((n * 7) % 8), 2, 1); g.lineStyle(2.4 * s, 0xc83048, 1); g.beginPath(); for (let n = 0; n < 9; n++) { const px = x + (-8 + n * 2) * s, py = y + (12 + Math.sin(n * 2) * 2.5) * s; if (n) g.lineTo(px, py); else g.moveTo(px, py); } g.strokePath(); }
}

// ── 7. Herd the wisps ────────────────────────────────────────────────

const MOUTH: Pt = { x: 420, y: 430 }, CHAIN: Pt = { x: 250, y: 560 }, GULP = 78, W0 = 4;
const HOMES: Pt[] = [{ x: 720, y: 440 }, { x: 640, y: 620 }, { x: 260, y: 220 }, { x: 880, y: 470 }, { x: 420, y: 640 }, { x: 640, y: 220 }];
const flock = (h: Host): number => [0, 3, 4, 5, 6][Math.min(4, h.party)];
const pairs = (h: Host): boolean => h.party > 2;
/** v: [door (s), caught, how many in all, does the last one need two, then x, y of each (x −1: in the lantern)]. */
const wispsRaw: Script = {
  name: 'herd the wisps into the open lantern',
  crew: 3,
  begin: (h) => { const n = flock(h); h.v.push(0, 0, n, pairs(h) ? 1 : 0); for (let i = 0; i < n; i++) h.v.push(HOMES[i].x, HOMES[i].y); h.tally(0, n); },
  tick: (h) => {
    const v = h.v, n = v[2], cool = shades(h), bright = noonAt(h).part !== 'calm'; v[0] = Math.max(0, v[0] - h.dt);
    for (let i = 0; i < n; i++) {
      const k = W0 + i * 2; if (v[k] < 0) continue;
      const at = { x: v[k], y: v[k + 1] }, big = i === n - 1, need = big && v[3] ? 2 : 1, d = dist(at, MOUTH);
      let vx = Math.cos(h.age * 0.9 + i * 2.1) * 16, vy = Math.sin(h.age * 1.2 + i * 1.7) * 14;
      const near = h.people.filter((p) => dist(p, at) < 138 && dist(p, CHAIN) > 60);
      if (near.length >= need) for (const p of near) { const l = dist(p, at) || 1, f = (big ? 118 : 150) * (1.15 - l / 160); vx += ((at.x - p.x) / l) * f / need; vy += ((at.y - p.y) / l) * f / need; }
      else if (bright && cool.length) { const s = cool.sort((a, b) => dist(a, at) - dist(b, at))[0], l = dist(s, at) || 1; if (l > 30) { vx += ((s.x - at.x) / l) * 46; vy += ((s.y - at.y) / l) * 46; } }
      // The open lantern draws them; a shut one is just a wall.
      if (d < GULP + 60) { const f = v[0] > 0 ? 70 : -90 * clamp01((GULP + 30 - d) / 40); vx += ((MOUTH.x - at.x) / (d || 1)) * f; vy += ((MOUTH.y - at.y) / (d || 1)) * f; }
      // Room left behind them, always, for somebody to get round.
      if (at.x < 150) vx += (150 - at.x) * 4; if (at.x > 1050) vx -= (at.x - 1050) * 4; if (at.y < 170) vy += (170 - at.y) * 4; if (at.y > 640) vy -= (at.y - 640) * 4;
      v[k] += vx * h.dt; v[k + 1] += vy * h.dt;
      if (d < GULP && v[0] > 0) {
        h.fx('in', at.x, at.y, big ? 1 : 0); v[k] = -1; v[k + 1] = 0; v[1]++; h.tally(v[1], n); h.shards(1); h.sfx('wings', 0.7); h.sfx('crystal-chime', 0.6);
        if (v[1] >= n) { h.done(); return; }
        if (v[1] === n >> 1) { h.say('They are humming in there. It is not a bad sound.'); h.summon(isleHusk('light', 'usher')); h.summon(null); }
        if (v[1] === n - 1) h.say(v[3] ? 'Only the old one left. It will not budge for one of you. Come at it two together!' : 'One more. Gently.');
      }
    }
    h.progress(v[1] / n);
  },
  focus: (v, _w, see) => see(0, CHAIN.x, CHAIN.y, v.v[0] > 0 ? 'Hold the lantern open' : 'Haul the lantern open', 0, 72),
  use: (h) => { h.v[0] = h.party === 1 ? 14 : 0.4; if (h.rnd() < h.dt * 1.5) h.sfx('chain', 0.35); },
  jobs: (h, p) => {
    const v = h.v, n = v[2], out: Job[] = [], live = Array.from({ length: n }, (_, i) => i).filter((i) => v[W0 + i * 2] >= 0), chain: Job = { key: 'chain', x: CHAIN.x + 8, y: CHAIN.y + 18, work: true, near: 24 };
    const near = Math.min(...live.map((i) => Math.hypot(v[W0 + i * 2] - MOUTH.x, v[W0 + i * 2 + 1] - MOUTH.y)));
    if (h.party > 1) out.push(chain); else if (v[0] < (dist(p, CHAIN) < 90 ? 13 : 1.5) && near < 330) return [chain];
    // Far ones first would spread everybody out: one wisp, one drover, the same ones all the way.
    const order = live.filter((i) => !(i === n - 1 && live.length > 1));
    for (const i of order) { const big = i === n - 1 && !!v[3]; for (const s of big ? [-1, 1] : [0]) out.push({ key: `w${i}${s}`, ...behind(p, { x: v[W0 + i * 2], y: v[W0 + i * 2 + 1] }, s), near: 8 }); }
    return out;
  },
  anchor: () => ({ x: 560, y: 480, r: 190 }),
  goal: (v) => (v.v[0] <= 0 && Array.from({ length: v.v[2] }, (_, i) => i).some((i) => v.v[W0 + i * 2] >= 0 && Math.hypot(v.v[W0 + i * 2] - MOUTH.x, v.v[W0 + i * 2 + 1] - MOUTH.y) < 170) ? 'Somebody hold the lantern open!' : null),
  paint: ({ g, hi, air, v, t, ring, arrow }) => {
    const open = clamp01(v.v[0] * 3), { x, y } = MOUTH, inside = v.v[1], glow = inside / Math.max(1, v.v[2]);
    rope(g, { x: CHAIN.x, y: CHAIN.y - 30 }, { x: x - 58, y: y - 104 }, 0x7a7a88, 5, 0.9, t); post(g, CHAIN.x, CHAIN.y, 46, 0x6a4a2a, true); ring(CHAIN.x, CHAIN.y + 8, 40, open > 0 ? 0x8affb0 : 0xffd070); if (open <= 0) arrow(CHAIN.x, CHAIN.y - 70 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070);
    // The great lantern, on its side of the square, with its door up.
    g.fillStyle(0x0a0a1a, 0.4); g.fillEllipse(x, y + 44, 190, 48); g.fillStyle(0x7ab8ff, 0.1 + 0.12 * glow + open * 0.06); g.fillEllipse(x, y + 22, GULP * 2.5, GULP * 1.7); g.lineStyle(3, open > 0 ? 0xbfe8ff : 0x6a7a98, 0.8); g.strokeEllipse(x, y + 22, GULP * 2, GULP * 1.35);
    hi.fillStyle(0x16121c, 1); hi.fillRoundedRect(x - 68, y + 26, 136, 22, 6); hi.fillStyle(0xb8863a, 1); hi.fillRoundedRect(x - 64, y + 29, 128, 13, 5); hi.fillStyle(0x0a1a34, 0.72); hi.fillRect(x - 56, y - 84, 112, 112); hi.fillStyle(0x6ab0ff, 0.12 + 0.35 * glow); hi.fillRect(x - 56, y - 84, 112, 112);
    for (let i = 0; i < inside; i++) wisp(hi, x + Math.cos(t * 1.1 + i * 1.3) * 36, y - 26 + Math.sin(t * 1.7 + i * 2) * 34, t + i, 0.6, i, 1);
    for (const px of [-60, -20, 20, 60]) { hi.fillStyle(0x16121c, 1); hi.fillRect(x + px - 5, y - 90, 10, 122); hi.fillStyle(0xd8a440, 1); hi.fillRect(x + px - 3, y - 90, 5, 122); if (Math.abs(px) === 20 && open > 0) { hi.fillStyle(0x0a1a34, 1); hi.fillRect(x + px - 5, y - 30 + 58 * (1 - open), 10, 58 * open); } }
    const lift = open * 46; hi.fillStyle(0x16121c, 1); hi.fillRect(x - 24, y - 32 - lift, 48, 60); hi.fillStyle(0x9ad0ff, 0.5); hi.fillRect(x - 20, y - 28 - lift, 40, 52); hi.lineStyle(3, 0xd8a440, 1); hi.strokeRect(x - 20, y - 28 - lift, 40, 52); hi.lineBetween(x - 20, y - 2 - lift, x + 20, y - 2 - lift);
    hi.fillStyle(0x16121c, 1); hi.fillTriangle(x - 82, y - 84, x + 82, y - 84, x, y - 142); hi.fillStyle(0xb8863a, 1); hi.fillTriangle(x - 72, y - 87, x + 72, y - 87, x, y - 136); hi.fillStyle(0xffe49a, 1); hi.fillTriangle(x - 60, y - 90, x - 34, y - 90, x - 6, y - 128); hi.lineStyle(7, 0x16121c, 1); hi.strokeCircle(x, y - 150, 12); hi.lineStyle(4, 0xd8a440, 1); hi.strokeCircle(x, y - 150, 12);
    if (open > 0) for (let i = 0; i < 8; i++) { const u = 1 - ((t * 0.7 + i / 8) % 1), a = i * 0.785 + t * 0.4; air.fillStyle(0xbfe8ff, 0.8 * (1 - u)); air.fillCircle(x + Math.cos(a) * GULP * 1.4 * u, y + 14 + Math.sin(a) * GULP * u, 3); }
    for (let i = 0; i < v.v[2]; i++) {
      const wx = v.v[W0 + i * 2], wy = v.v[W0 + i * 2 + 1]; if (wx < 0) continue; const big = i === v.v[2] - 1, bright = noonAt(v).part === 'noon' && !inShade(v, wx, wy);
      g.fillStyle(0x1a1440, 0.3); g.fillEllipse(wx, wy + 24, big ? 48 : 32, big ? 15 : 10); wisp(hi, wx, wy, t + i, big ? 1.7 : 1.1, i, bright ? 0.35 : 1);
      // The way it will bolt: away from whoever is close.
      const p = v.everyone().filter((q) => Math.hypot(q.x - wx, q.y - wy) < 138)[0]; if (p && !(big && v.v[3])) { const a = Math.atan2(wy - p.y, wx - p.x); arrow(wx + Math.cos(a) * 44, wy + Math.sin(a) * 40, a, 0xd8f0ff, 0.8); }
      if (big && v.v[1] === v.v[2] - 1) ring(wx, wy + 16, 52, 0xffe08a);
    }
  },
  onFx: (_k, [x, y, big]) => ({ ms: 600, paint: ({ air }, k) => { wisp(air, x + (MOUTH.x - x) * k, y + (MOUTH.y - 26 - y) * k, k * 9, (big ? 1.7 : 1.1) * (1 - k * 0.5), 1, 1); spray(air, MOUTH.x, MOUTH.y - 20, k, 90, 14, 0xbfe8ff); } }),
};
export const wisps = minding(wispsRaw);
/** Round to the far side of it from the lantern, and then in. `s` spreads two drovers apart. */
function behind(p: Pt, w: Pt, s: number): Pt {
  const want = Math.atan2(w.y - MOUTH.y, w.x - MOUTH.x) + s * 0.5, now = Math.atan2(p.y - w.y, p.x - w.x), off = Math.atan2(Math.sin(want - now), Math.cos(want - now)), l = dist(p, w);
  if (Math.abs(off) < 0.75) { const r = l > 100 ? 72 : 58; return { x: w.x + Math.cos(want) * r, y: w.y + Math.sin(want) * r }; }
  const a = now + Math.sign(off) * 0.6, r = 172; return { x: Math.max(50, Math.min(1150, w.x + Math.cos(a) * r)), y: Math.max(100, Math.min(712, w.y + Math.sin(a) * r)) };
}
/** Somebody's soul, and it is ticklish. */
function wisp(g: G, x: number, y: number, t: number, s: number, i: number, a: number): void {
  const c = [0x8ad0ff, 0xa8e8ff, 0xb8b8ff, 0x9affe0, 0xc8d8ff, 0xffe8b0][i % 6], b = Math.sin(t * 3) * 3 * s;
  for (let n = 3; n > 0; n--) { g.fillStyle(c, 0.09 * a); g.fillCircle(x, y + b, (11 + n * 8) * s); }
  for (let n = 0; n < 3; n++) { const w = Math.sin(t * 5 + n * 2) * 4 * s; g.fillStyle(c, 0.75 * a); g.fillTriangle(x - 11 * s + n * 8 * s, y + 5 * s + b, x - 3 * s + n * 8 * s, y + 5 * s + b, x - 8 * s + n * 8 * s + w, y + (20 + n % 2 * 5) * s + b); }
  g.fillStyle(0x1a3a6a, 0.8 * a); g.fillCircle(x, y + b, 14 * s); g.fillStyle(c, a); g.fillCircle(x, y + b, 12.2 * s); g.fillStyle(0xffffff, 0.8 * a); g.fillEllipse(x - 4 * s, y - 5 * s + b, 9 * s, 5 * s);
  for (const d of [-1, 1]) { g.fillStyle(0x142040, a); g.fillEllipse(x + d * 4.6 * s, y + b, 4.4 * s, 6.2 * s); g.fillStyle(0xffffff, a); g.fillCircle(x + d * 4.6 * s - s, y - 1.6 * s + b, 1.4 * s); } g.fillStyle(0xff9ab0, 0.7 * a); g.fillCircle(x - 9 * s, y + 4 * s + b, 2 * s); g.fillCircle(x + 9 * s, y + 4 * s + b, 2 * s); g.fillStyle(0x142040, a); g.fillEllipse(x, y + 5.5 * s + b, 4 * s, 3 * s);
}

// ── 6. The canopy ────────────────────────────────────────────────────

const WAY: Pt[] = [{ x: 980, y: 330 }, { x: 800, y: 330 }, { x: 560, y: 330 }, { x: 340, y: 500 }, { x: 340, y: 620 }];
const OFFS: Pt[] = [{ x: -112, y: -60 }, { x: 112, y: -60 }, { x: 112, y: 60 }, { x: -112, y: 60 }];
/** Where along the way each lost one is sitting. */
const LOST = [0.28, 0.55, 0.85], LOOK_C = [0xd86a4a, 0x5aa86a, 0x8a6ad0];
const STOPS = (n: number): number => (n === 1 ? 6 : 11);
const spotOf = (v: View, i: number, s: number): Pt => { const c = along(WAY, clamp01(s / v.v[3])); return { x: c.x + OFFS[i].x, y: c.y + OFFS[i].y }; };
const waiting = (v: View): number => { const k = v.v[0] / v.v[3], i = v.v[1]; return i < LOST.length && k >= LOST[i] - 0.01 ? i : -1; };
const lostAt = (i: number): Pt => { const c = along(WAY, LOST[i]); return { x: c.x + 20, y: c.y + 6 }; };
function hull(pts: Pt[]): Pt[] {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y), cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x), half = (l: Pt[]) => { const o: Pt[] = []; for (const q of l) { while (o.length > 1 && cross(o[o.length - 2], o[o.length - 1], q) <= 0) o.pop(); o.push(q); } o.pop(); return o; };
  return [...half(p), ...half([...p].reverse())];
}
/** Where a pole should be standing next, and the ones nobody has that are not there yet. */
const markOf = (v: View, i: number): Pt => spotOf(v, i, Math.min(v.v[3], v.v[0] + (waiting(v) >= 0 ? 0 : 1)));
const adrift = (v: View): number[] => [0, 1, 2, 3].filter((i) => v.th[i]?.[2] === T_GROUND && dist({ x: v.th[i][0], y: v.th[i][1] }, markOf(v, i)) >= 34);
const poles = (v: View): Pt[] => v.th.slice(0, 4).map((q) => ({ x: q[0], y: q[1] }));
export function underCloth(v: View, x: number, y: number, pad = 34): boolean {
  const h = hull(poles(v)); if (h.length < 3) return h.some((q) => Math.hypot(q.x - x, q.y - y) < pad);
  let inside = true; for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length]; if ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) < 0) inside = false; if (toSegment({ x, y }, a, b).d < pad) return true; }
  return inside;
}
/** v: [stops made, lost ones picked up, coaxing 0–1, how many stops there are, how long this stop has been going (s), then for each pole how long since it changed hands ×4]. th: the four poles. */
export const canopy: Script = {
  name: 'four poles and one piece of shade',
  crew: 3,
  begin: (h) => { h.v.push(0, 0, 0, STOPS(h.party), 0, 1, 1, 1, 1); for (let i = 0; i < 4; i++) { const p = spotOf(h, i, 0); h.th.push([p.x, p.y, T_GROUND, 0]); } h.tally(0, LOST.length); },
  tick: (h) => {
    const v = h.v; v[4] += h.dt; for (let i = 0; i < 4; i++) v[5 + i] = Math.min(1, v[5 + i] + h.dt);
    if (waiting(h) < 0 && v[0] < v[3] && v[4] > (h.party === 1 ? 0 : 1.9) && [0, 1, 2, 3].every((i) => dist({ x: h.th[i][0], y: h.th[i][1] }, spotOf(h, i, v[0] + 1)) < 38)) {
      v[0]++; v[4] = 0; h.sfx('land', 0.4);
      if (v[0] === Math.floor(v[3] * 0.6)) { h.say('One with a roller, coming for the cloth. Do not let him near a pole.'); h.summon(isleHusk('light', 'censor')); }
      if (v[0] >= v[3]) { h.done(); return; }
    }
    h.progress(v[0] / v[3]);
  },
  focus: (v, who, see) => {
    const c = v.carrying(who), w = waiting(v);
    if (w >= 0) see(20, lostAt(w).x, lostAt(w).y, 'Take their hand', v.v[2], 70);
    if (c >= 0) { const p = v.whereIs(who); if (w < 0 || !p || dist(p, lostAt(w)) > 66) see(10, v.th[c][0], v.th[c][1], 'Plant the pole'); } else for (const i of adrift(v)) see(i, v.th[i][0], v.th[i][1], 'Take up the pole', 0, 62);
  },
  use: (h, key, p) => {
    const v = h.v;
    if (key === 20) { v[2] += (h.dt / 1.5) * p.rate; if (v[2] >= 1) { v[2] = 0; v[1]++; h.tally(v[1], LOST.length); h.shards(1); h.sfx('heal', 0.6); h.say(['"Is there room?" There is always room.', '"I was only going to sit for a minute." That was in spring.', '"Oh, that is nice," says the last one. "I had forgotten nice."'][v[1] - 1]); h.summon(null); } return; }
    if (key < 10) { if ((p.tap || p.bot || v[5 + key] >= 0.7) && h.carrying(p.id) < 0) { h.take(key, p.id); v[5 + key] = 0; } return; }
    const c = h.carrying(p.id); if (c >= 0 && (p.tap || p.bot || (v[5 + c] >= 0.7 && adrift(h).length && dist(p, markOf(h, c)) < 30))) { h.drop(c); v[5 + c] = 0; h.sfx('ui-drop', 0.5); }
  },
  jobs: (h, p) => {
    const v = h.v, c = h.carrying(p.id), w = waiting(h), loose = adrift(h);
    if (w >= 0) {
      // A free hand if there is one; if not, or nobody comes, whoever has the lowest pole.
      const free = h.people.some((q) => h.carrying(q.id) < 0), least = Math.min(...h.people.map((q) => h.carrying(q.id)).filter((n) => n >= 0)), l = lostAt(w);
      if (free ? c < 0 || (c === least && v[4] > 7) : c === least) return [{ key: 'lost', x: l.x - 14, y: l.y + 18, work: true, near: 26 }];
    }
    if (c >= 0) {
      const s = markOf(h, c), at = dist(p, s) < 28;
      // Set it down only if somebody else's pole is standing about in the sun.
      if (at && loose.length) return [{ key: `pole${c}`, ...s, work: true, near: 14 }];
      return [{ key: `pole${c}`, ...s, near: 12 }];
    }
    // As many of the free hands as there are poles standing about; the rest walk underneath.
    if (h.people.filter((q) => h.carrying(q.id) < 0 && q.id < p.id).length < loose.length) return nearFirst(p, loose.map((i): Job => ({ key: `pole${i}`, x: h.th[i][0], y: h.th[i][1], work: true, near: 26 })));
    const mid = along(WAY, v[0] / v[3]); return [{ key: `under${p.id}`, x: mid.x + (p.id % 3) * 30 - 30, y: mid.y + 14, near: 50, all: true }];
  },
  anchor: (h) => { const c = along(WAY, h.v[0] / h.v[3]); return { ...c, r: 95 }; },
  harm: (v, x, y) => (underCloth(v, x, y) ? 0 : 6),
  sparesDead: true,
  danger: () => false,
  speed: (v, who, x, y) => (who < 0 ? 1 : (v.carrying(who) >= 0 ? 0.72 : 1) * (underCloth(v, x, y) ? 1 : 0.88)),
  gauge: () => ({ label: 'NO SHADE BUT YOURS', k: 1, color: 0xffd86a }),
  goal: (v) => (waiting(v) >= 0 ? 'Somebody is sitting in the sun. Bring them under' : v.th.some((q) => q[2] === T_GROUND) && v.carrying(v.mySlot) < 0 ? 'Take a pole and walk it to its mark' : 'Walk your pole to the next mark'),
  paint: ({ g, hi, air, v, t, ring, arrow, bar, delta }) => {
    void delta; const end = v.v[0] >= v.v[3], w = waiting(v), mine = v.carrying(v.mySlot);
    // Everything is noon.
    g.fillStyle(0xfff6c8, 0.34 + 0.03 * Math.sin(t * 20)); g.fillRect(-20, -20, 1240, 840);
    for (let i = 0; i < 40; i++) { const x = (i * 211) % 1200, y = 90 + ((i * 127) % 630), l = 26 + (i % 4) * 12; if (underCloth(v, x, y)) continue; g.lineStyle(3, 0xffffff, 0.6); g.beginPath(); for (let n = 0; n <= 6; n++) { const px = x - l / 2 + (l * n) / 6, py = y + Math.sin(n * 1.4 + t * 13 + i) * 4; if (n) g.lineTo(px, py); else g.moveTo(px, py); } g.strokePath(); }
    for (let i = 0; i <= 60; i++) { const q = along(WAY, i / 60); if (i / 60 > v.v[0] / v.v[3]) { g.fillStyle(0x6a5a8a, 0.5); g.fillEllipse(q.x, q.y + 8, 9, 5); } }
    const ps = poles(v), h = hull(ps);
    if (h.length > 2) { const c = { x: h.reduce((a, q) => a + q.x, 0) / h.length, y: h.reduce((a, q) => a + q.y, 0) / h.length }, grow = (k: number) => h.map((q) => ({ x: c.x + (q.x - c.x) * k, y: c.y + (q.y - c.y) * k })); fillPts(g, grow(1.24), 0x2c2658, 0.34); fillPts(g, grow(1.12), 0x231e50, 0.5); fillPts(g, grow(0.8), 0x1a1644, 0.3); }
    for (let i = 0; i < 4; i++) { if (end || w >= 0) break; const s = spotOf(v, i, v.v[0] + 1), ok = Math.hypot(v.th[i][0] - s.x, v.th[i][1] - s.y) < 30; ring(s.x, s.y, 24, ok ? 0x8affb0 : i === mine ? 0xffffff : 0xffb84a); if (i === mine && !ok) arrow(s.x, s.y - 44 + Math.sin(t * 6) * 5, Math.PI / 2, 0xffffff); }
    LOST.forEach((_, i) => { const got = i < v.v[1], at = lostAt(i); if (got) { const m = along(WAY, v.v[0] / v.v[3]); clearOne(g, m.x + (i - 1) * 40, m.y + 26 + (i % 2) * 14, t * 1.4 + i, 0.9, 0.5 + 0.4 * (v.v[0] / v.v[3]), LOOK_C[i], -1); } else { clearOne(g, at.x, at.y + 8, t + i, 0.9, 0.05, LOOK_C[i], 1); if (i === w) { ring(at.x, at.y + 18, 40, 0x8affb0); arrow(at.x, at.y - 44 + Math.sin(t * 5) * 5, Math.PI / 2, 0x8affb0); if (v.v[2] > 0) bar(at.x, at.y - 34, 56, v.v[2], 0x8affb0); } } });
    v.th.forEach((q, i) => { // Poles, with a finial and somebody's hand halfway up.
      const x = q[0], y = q[1], up = q[2] === T_CARRIED, top = y - 92; g.fillStyle(0x0a0a14, 0.4); g.fillEllipse(x, y + 4, 26, 10); hi.fillStyle(0x24140a, 1); hi.fillRect(x - 5, top, 10, y - top + 4); hi.fillStyle(0xb8803e, 1); hi.fillRect(x - 3, top, 6, y - top + 2); hi.fillStyle(0xf0c880, 1); hi.fillRect(x - 2, top, 2, y - top); for (let n = 0; n < 4; n++) { hi.fillStyle(0xe05a4a, 1); hi.fillRect(x - 3, top + 14 + n * 20, 6, 5); }
      if (!up && adrift(v).includes(i)) ring(x, y + 2, 26, 0xffd070);
    });
    if (h.length > 2) { // The cloth, high enough to see under.
      const lift = h.map((q) => ({ x: q.x, y: q.y - 90 })), c = { x: lift.reduce((a, q) => a + q.x, 0) / lift.length, y: lift.reduce((a, q) => a + q.y, 0) / lift.length + 12 + Math.sin(t * 2) * 3 };
      lift.forEach((a, i) => { const b = lift[(i + 1) % lift.length], n = 4; for (let k = 0; k < n; k++) { const p = { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }, q = { x: a.x + ((b.x - a.x) * (k + 1)) / n, y: a.y + ((b.y - a.y) * (k + 1)) / n }; air.fillStyle((k + i) % 2 ? 0xf4ecd8 : 0xd8564a, 0.34); air.fillTriangle(p.x, p.y, q.x, q.y, c.x, c.y); air.fillStyle((k + i) % 2 ? 0xf4ecd8 : 0xd8564a, 0.9); const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 + 13 + Math.sin(t * 5 + k + i) * 3 }; air.fillTriangle(p.x, p.y, q.x, q.y, m.x, m.y); } air.lineStyle(5, 0x24140a, 0.9); air.lineBetween(a.x, a.y, b.x, b.y); air.lineStyle(2.5, 0xffe0a0, 1); air.lineBetween(a.x, a.y, b.x, b.y); });
      for (const q of lift) { air.fillStyle(0x24140a, 1); air.fillCircle(q.x, q.y - 3, 8); air.fillStyle(0xf4cc6a, 1); air.fillCircle(q.x, q.y - 3, 5.5); }
      for (let i = 0; i < 2; i++) moth(air, c.x + Math.cos(t * 0.8 + i * 3) * 70, c.y + 46 + Math.sin(t * 1.3 + i) * 18, t * 11 + i, 1);
    }
  },
};

