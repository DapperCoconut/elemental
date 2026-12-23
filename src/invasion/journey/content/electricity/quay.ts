import { mixC, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, isleHusk, toSegment, type Job, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_GROUND, type Pt } from '../../JourneyTypes';
import { fillPts, handWheel, rope, spray, wobble } from '../kit';
import { bolt, FENCE, gone, grid, LAMP, live, nearFirst, nudge, on, supply, toSwitch, tube, weld } from './grid';

const LINEMAN = isleHusk('electricity', 'lineman'), EARTHED = isleHusk('electricity', 'earthed'), READER = isleHusk('electricity', 'reader'), FOREMAN = isleHusk('electricity', 'foreman');

// ── 9. Pin the door ──────────────────────────────────────────────────

const FRAMES: Pt[] = [{ x: 200, y: 244 }, { x: 1010, y: 300 }, { x: 600, y: 556 }], EYE = 60, SEEN = 74, BASKET: Pt = { x: 800, y: 440 };
const spot = (i: number): Pt => ({ x: FRAMES[i].x, y: FRAMES[i].y + EYE });
const catsAt = (v: View, i: number): boolean => v.th.some((q) => q[2] === T_GROUND && dist({ x: q[0], y: q[1] }, spot(i)) < 54);
/** Is anybody looking at this one? The dead do not count. They do not look at anything. */
const seen = (v: View, i: number): boolean => on(v, 'lamps') && (catsAt(v, i) || v.everyone().some((q) => dist(q, spot(i)) < SEEN));
/** v: [bolts drawn, which frame it is in, seconds it will stay put, how nearly pinned 0–1, the bolt 0–1, seconds to its next jump, which frame the crew leaves alone]. th: cats. */
export const pin: Script = {
  name: 'pin the door by watching where it is not',
  crew: 3,
  begin: (h) => { h.v.push(0, 1, 0, 0, 0, 1, 1); for (let i = 0; i < (h.party > 2 ? 1 : 2); i++) h.th.push([BASKET.x + i * 34 - 10, BASKET.y + 10, T_GROUND, 0]); h.tally(0, 3); },
  tick: (h) => {
    const v = h.v, dark = [0, 1, 2].filter((i) => !seen(h, i));
    if (v[2] > 0) {
      v[2] -= h.dt;
      if (v[2] <= 0) { v[2] = 0; v[3] = 0; h.say('It has gone again. Lamps on, look at the other two!'); h.sfx('blink', 0.8); }
      if (v[4] >= 1) {
        const f = FRAMES[v[1]]; v[0]++; v[4] = v[3] = v[2] = 0; h.tally(v[0], 3); h.fx('bolt', f.x, f.y); h.sfx('unlock', 1); h.shards(2);
        if (v[0] >= 3) { h.sfx('portal', 0.9); h.done(); return; }
        v[6] = (v[6] + 1) % 3; v[5] = 0; h.say(v[0] === 1 ? 'One bolt! And it has moved. Of course it has moved.' : 'Two! It is cross now. Pin it once more!'); h.summon(v[0] === 1 ? READER : LINEMAN); h.summon(null);
        h.th.forEach((q, i) => { if (q[2] === T_GROUND) { q[0] = BASKET.x + i * 34 - 10; q[1] = BASKET.y + 10; } }); h.sfx('fear-giggle', 0.2);
      }
      return;
    }
    v[5] -= h.dt; v[4] = Math.max(0, v[4] - h.dt * 0.1);
    if (dark.length === 1) {
      if (v[1] !== dark[0]) { v[1] = dark[0]; h.sfx('blink', 0.7); h.fx('hop', FRAMES[v[1]].x, FRAMES[v[1]].y); }
      v[3] = Math.min(1, v[3] + h.dt / 1.5);
      if (v[3] >= 1) { v[2] = h.party === 1 ? 19 : 13; h.sfx('snap-back', 1); h.fx('pin', FRAMES[v[1]].x, FRAMES[v[1]].y); h.say(['It has nowhere else to be! Power to the LOCK, quick, before it thinks of somewhere!', 'Pinned. LOCK!', 'Got it! LOCK!'][v[0]]); }
      return;
    }
    v[3] = Math.max(0, v[3] - h.dt);
    if (v[5] <= 0 && dark.length) { const to = dark.filter((i) => i !== v[1]); v[5] = 1.15; if (to.length) { v[1] = to[Math.floor(h.rnd() * to.length)]; h.fx('hop', FRAMES[v[1]].x, FRAMES[v[1]].y); h.sfx('blink', 0.3); } }
  },
  focus: (v, who, see) => {
    const q = v.v; if (q[2] > 0) see(0, spot(q[1]).x, spot(q[1]).y, on(v, 'lock') ? 'Draw the bolt' : 'The lock has no power', q[4], 70);
    const mine = v.carrying(who), me = v.whereIs(who); if (mine >= 0) { if (me) see(50, me.x, me.y, 'Put the cat down. Ask it to look'); return; }
    v.th.forEach((c, i) => { if (c[2] === T_GROUND) see(1 + i, c[0], c[1], 'Pick up the cat', 0, 46); });
  },
  use: (h, k, p) => {
    const v = h.v;
    if (k === 0) { if (!on(h, 'lock')) return; v[4] = Math.min(1, v[4] + (h.dt / 2.7) * p.rate); if (h.rnd() < h.dt * 2.4) h.sfx('gear-turn', 0.5); return; }
    if (k === 50) { const i = h.carrying(p.id); if (i >= 0 && (p.tap || p.bot)) { h.drop(i); h.sfx('dream-chime', 0.4); } return; }
    const c = h.th[k - 1], at = [0, 1, 2].some((i) => dist(spot(i), { x: c[0], y: c[1] }) < 54); if (p.tap || (!at && dist(p, { x: c[0], y: c[1] }) > 24)) h.take(k - 1, p.id);
  },
  jobs: (h, p) => {
    const v = h.v, out: Job[] = [];
    if (v[2] > 0) { const go: Job = { key: 'bolt', ...spot(v[1]), work: on(h, 'lock'), near: 20 }, sw = toSwitch(h, 'lock'); return h.party === 1 ? (sw.length ? sw : [go]) : [...sw, go]; }
    const watch = [0, 1, 2].filter((i) => i !== v[6]);
    if (h.carrying(p.id) >= 0) { const i = watch.filter((n) => !catsAt(h, n)).sort((a, b) => (h.party > 2 ? 0 : dist(spot(a), p) - dist(spot(b), p)))[0] ?? watch[0]; return [{ key: `set${p.id}`, x: spot(i).x, y: spot(i).y, work: dist(p, spot(i)) < 24, near: 14 }]; }
    const sw = toSwitch(h, 'lamps'); if (h.party > 1) out.push(...sw);
    const held = h.th.some((q) => q[2] === T_CARRIED), bare = watch.filter((i) => !catsAt(h, i));
    h.th.forEach((q, i) => { if (q[2] === T_GROUND && bare.length && !(held && h.party > 2) && !watch.some((n) => dist(spot(n), { x: q[0], y: q[1] }) < 54)) out.push({ key: `cat${i}`, x: q[0], y: q[1], work: true, near: 18 }); });
    // Whoever has the cat is seeing to the first bare one.
    for (const i of h.party > 2 && held ? bare.slice(1) : bare) out.push({ key: `watch${i}`, x: spot(i).x, y: spot(i).y + 8, near: 24 });
    if (h.party === 1) return bare.length ? out.filter((j) => j.key.startsWith('cat')) : sw;
    return out;
  },
  speed: (v, who) => (who >= 0 && v.carrying(who) >= 0 ? 0.92 : 1),
  anchor: () => ({ x: 640, y: 440, r: 210 }),
  lights: (v) => [...FRAMES.map((f, i) => ({ x: f.x, y: f.y, r: i === v.v[1] ? 130 : 70 })), { ...BASKET, r: 80 }],
  goal: (v) => (v.v[2] > 0 ? (on(v, 'lock') ? 'It is pinned. Draw the bolt!' : 'It is pinned! Power to the LOCK!') : !on(v, 'lamps') ? 'You cannot watch in the dark. LAMPS!' : null),
  paint: (p) => {
    const { g, hi, air, v, t, ring, arrow, bar } = p, q = v.v, pinned = q[2] > 0, lit = on(v, 'lamps');
    FRAMES.forEach((f, i) => {
      const here = q[1] === i, look = !pinned && seen(v, i), sh = here && !pinned ? Math.sin(t * 41 + i) * 3 : 0, x = f.x + sh;
      g.fillStyle(0x040408, 0.5); g.fillEllipse(f.x, f.y + 34, 124, 26); g.fillStyle(0x0a0a10, 1); g.fillRoundedRect(f.x - 48, f.y - 76, 96, 112, { tl: 46, tr: 46, bl: 4, br: 4 }); g.fillStyle(0xb8783c, 1); g.fillRoundedRect(f.x - 44, f.y - 72, 88, 106, { tl: 42, tr: 42, bl: 3, br: 3 }); g.fillStyle(0xe8a860, 1); g.fillRect(f.x - 42, f.y - 28, 4, 60);
      g.fillStyle(0x07060c, 1); g.fillRoundedRect(f.x - 34, f.y - 61, 68, 93, { tl: 33, tr: 33, bl: 0, br: 0 });
      for (const [c, o] of [[0xff4ad0, -1], [0x4af0ff, 1]] as const) { // Both of it, wherever it is.
        const al = here ? (pinned ? 1 : 0.8) : look ? 0 : 0.13 + 0.09 * Math.sin(t * 5 + i * 2 + o), dx = pinned && here ? 0 : o * (here ? 5 : 9) + sh; if (al <= 0) continue;
        g.fillStyle(mixC(c, 0x201828, 0.5), al); g.fillRoundedRect(f.x - 29 + dx, f.y - 56, 58, 87, { tl: 28, tr: 28, bl: 0, br: 0 }); g.lineStyle(2.4, c, al); g.strokeRoundedRect(f.x - 29 + dx, f.y - 56, 58, 87, { tl: 28, tr: 28, bl: 0, br: 0 }); for (const y of [-34, -6]) { g.strokeRect(f.x - 19 + dx, f.y + y, 15, 21); g.strokeRect(f.x + 4 + dx, f.y + y, 15, 21); }
      }
      if (here) { for (let n = 0; n < 3; n++) { const y = f.y - 22 + n * 17, done = q[0] > n; hi.fillStyle(0x0a0a10, 1); hi.fillRoundedRect(x + 6, y - 5, 30, 10, 3); hi.fillStyle(done ? 0x4a5a50 : 0xffd070, 1); hi.fillRoundedRect(x + (done ? 18 : 8) - (n === q[0] ? -q[4] * 10 : 0), y - 3, 26, 6, 2); } air.fillStyle(pinned ? 0xffffff : 0xb890ff, 0.08 + 0.04 * Math.sin(t * 9)); air.fillEllipse(f.x, f.y - 14, 150, 170); }
      // An eye over the frame: open if somebody is looking.
      const ey = f.y - 96; hi.fillStyle(0x0a0a10, 1); hi.fillEllipse(f.x, ey, 46, 27); hi.fillStyle(look ? 0xffffff : 0x4a4254, 1); hi.fillEllipse(f.x, ey, 40, look ? 21 : 5); if (look) { hi.fillStyle(0x7a4ae0, 1); hi.fillCircle(f.x + Math.sin(t) * 5, ey, 8); hi.fillStyle(0x0a0a10, 1); hi.fillCircle(f.x + Math.sin(t) * 5, ey, 4); }
      const s = spot(i);
      if (pinned && here) { ring(s.x, s.y, 42, 0x8affb0); arrow(f.x, f.y - 132 + Math.sin(t * 6) * 6, Math.PI / 2, 0x8affb0); hi.fillStyle(0x08080c, 0.9); hi.fillRoundedRect(f.x - 42, f.y + 38, 84, 9, 3); hi.fillStyle(q[2] < 4 ? 0xff5a3a : 0xffd070, 1); hi.fillRect(f.x - 40, f.y + 40, 80 * clamp01(q[2] / 13), 5); if (q[4] > 0) bar(f.x, f.y + 58, 76, q[4], 0x8affb0); }
      else if (!pinned) { ring(s.x, s.y, 40, look ? 0xc8a0ff : 0x6a5a8a); if (look) for (const o of [-1, 1]) { g.lineStyle(2, 0xc8a0ff, 0.35); g.lineBetween(s.x + o * 6, s.y - 8, f.x + o * 26, f.y - 40); } }
    });
    if (q[3] > 0.05 && !pinned) { const f = FRAMES[q[1]]; air.lineStyle(6, 0xffffff, 0.8); air.beginPath(); air.arc(f.x, f.y - 14, 84, -1.57, -1.57 + 6.283 * q[3]); air.strokePath(); }
    // The basket, and whoever is in it.
    g.fillStyle(0x040408, 0.45); g.fillEllipse(BASKET.x + 6, BASKET.y + 26, 96, 20); g.fillStyle(0x140c08, 1); g.fillEllipse(BASKET.x + 6, BASKET.y + 14, 92, 34); g.fillStyle(0xb88a4c, 1); g.fillEllipse(BASKET.x + 6, BASKET.y + 13, 86, 29); g.fillStyle(0x5a2a4a, 1); g.fillEllipse(BASKET.x + 6, BASKET.y + 11, 70, 20); for (let n = 0; n < 8; n++) { g.lineStyle(2, 0x7a5628, 1); g.lineBetween(BASKET.x - 32 + n * 11, BASKET.y + 22, BASKET.x - 27 + n * 11, BASKET.y + 28); }
    v.th.forEach((c, i) => cat(c[2] === T_CARRIED ? hi : g, c[0], c[1] - (c[2] === T_CARRIED ? 40 : 6), t, i, lit && FRAMES.some((_f, n) => dist(spot(n), { x: c[0], y: c[1] }) < 54)));
    if (pinned) nudge(p, 'lock', 0x8affb0); else nudge(p, 'lamps');
  },
  onFx: (kind, [x, y]) => ({ ms: kind === 'hop' ? 260 : 700, paint: ({ hi, air }, k) => { for (const [c, o] of [[0xff4ad0, -1], [0x4af0ff, 1]] as const) { air.lineStyle((kind === 'hop' ? 4 : 8) * (1 - k), c, 1 - k); air.strokeEllipse(x + o * k * 18, y - 14, 70 + k * (kind === 'hop' ? 40 : 150), 100 + k * (kind === 'hop' ? 40 : 150)); } if (kind === 'bolt') spray(hi, x, y - 10, k, 110, 16, 0xffd070); if (kind === 'pin') for (let i = 0; i < 4; i++) { const a = 0.78 + i * 1.571, r = 150 - 74 * Math.min(1, k * 3); hi.fillStyle(0xffffff, 1 - k); hi.fillTriangle(x + Math.cos(a) * r, y - 14 + Math.sin(a) * r, x + Math.cos(a + 0.14) * (r + 40), y - 14 + Math.sin(a + 0.14) * (r + 40), x + Math.cos(a - 0.14) * (r + 40), y - 14 + Math.sin(a - 0.14) * (r + 40)); } } }),
};
/** Neither one thing nor the other until you look. Mostly it is asleep. */
function cat(g: G, x: number, y: number, t: number, n: number, awake: boolean): void {
  const c = n ? 0xe89a4a : 0x4a4660, l = mixC(c, 0xffffff, 0.35), d = 0x100c14, tail = Math.sin(t * 2 + n) * 9;
  g.fillStyle(0x040408, 0.4); g.fillEllipse(x, y + 19, 44, 12); for (const [w, q] of [[9, d], [5.5, c]] as const) { g.lineStyle(w, q, 1); g.beginPath(); g.moveTo(x + 13, y + 10); g.lineTo(x + 25, y + 4); g.lineTo(x + 27 + tail * 0.4, y - 12 + Math.abs(tail) * 0.3); g.strokePath(); }
  for (const s of [-1, 1]) { g.fillStyle(d, 1); g.fillTriangle(x + s * 4, y - 13, x + s * 18, y - 8, x + s * 15, y - 28); g.fillStyle(c, 1); g.fillTriangle(x + s * 6, y - 13, x + s * 16, y - 9, x + s * 14, y - 24); g.fillStyle(0xf0a0b0, 1); g.fillTriangle(x + s * 9, y - 14, x + s * 14, y - 11, x + s * 13, y - 20); }
  g.fillStyle(d, 1); g.fillCircle(x, y, 19); g.fillStyle(c, 1); g.fillCircle(x, y, 16.5); g.fillStyle(l, 1); g.fillEllipse(x, y + 7, 19, 13); for (const s of [-1, 1]) { g.fillStyle(d, 1); g.fillCircle(x + s * 8, y + 15, 6); g.fillStyle(l, 1); g.fillCircle(x + s * 8, y + 14.5, 4.4); }
  for (const s of [-1, 1]) { if (awake) { g.fillStyle(0xe8ff8a, 1); g.fillCircle(x + s * 7, y - 3, 5.4); g.fillStyle(d, 1); g.fillEllipse(x + s * 7, y - 3, 2.6, 8); } else { g.lineStyle(2, d, 1); g.beginPath(); g.arc(x + s * 7, y - 4, 4, 0.2, 2.9); g.strokePath(); } g.lineStyle(1.2, l, 0.9); for (const o of [-2, 2]) g.lineBetween(x + s * 9, y + 4 + o * 0.5, x + s * 22, y + 3 + o); }
  g.fillStyle(0xf0a0b0, 1); g.fillTriangle(x - 2.4, y + 1.5, x + 2.4, y + 1.5, x, y + 4.4);
}

// ── 10. The Foreman ──────────────────────────────────────────────────

const LINES: Pt[] = [{ x: 150, y: 548 }, { x: 1030, y: 600 }, { x: 1040, y: 170 }], HUE = [0xff5a4a, 0xf4f0e4, 0x5a9aff];
/** v: [his health 0–1, the line he is plugged into (−1: none), stunned (s), plugging in 0–1, has he turned up, the line that was live, how long he has been fed (s)]. */
export const foreman: Script = {
  name: 'cut the Foreman off and make him walk',
  begin: (h) => { h.v.push(1, 0, 0, 0, 0, 0, 0); h.summon(FOREMAN, 660, 440, 2400); h.sfx('boss-intro', 0.9); },
  tick: (h) => {
    const v = h.v, l = live(h), boss = h.husks.find((k) => k.variant.id === FOREMAN);
    if (boss) v[4] = 1; else if (v[4]) { h.progress(0); h.done(); return; } else return;
    h.progress(v[0]);
    // The switch you have just left is welded for a while. So is every other. Choose well.
    if (l !== v[5]) { v[5] = l; for (let i = 0; i < 3; i++) if (i !== l) weld(h, i, 2.05); }
    if (v[1] >= 0) {
      v[6] += h.dt;
      if (l !== v[1]) { v[1] = -1; v[2] = 3.4; v[3] = 0; v[6] = 0; h.fx('cut', boss.x, boss.y); h.sfx('robot-power', 0.4); h.sfx('dark-drain', 0.9); h.shards(1); if (h.rnd() < 0.6) h.say(['He has run down! Hit him!', 'Off you go! Everything on him while he walks!'][h.rnd() < 0.5 ? 0 : 1]); }
      return;
    }
    if (v[2] > 0) { v[2] -= h.dt; return; }
    if (l < 0) return;
    if (dist(boss, { x: LINES[l].x, y: LINES[l].y + 20 }) < 84) { v[3] += h.dt / 1.9; if (v[3] >= 1) { v[1] = l; v[3] = 0; v[6] = 0; h.fx('plug', LINES[l].x, LINES[l].y); h.sfx('thunder', 0.8); if (v[0] < 0.5 && h.rnd() < 0.8) { h.summon(EARTHED); if (h.party > 1) h.summon(null); } } } else v[3] = Math.max(0, v[3] - h.dt);
  },
  lure: (h, k) => (k.variant.id === FOREMAN && h.v[1] < 0 && live(h) >= 0 ? { x: LINES[live(h)].x, y: LINES[live(h)].y + 40 } : null),
  pace: (h, k) => (k.variant.id !== FOREMAN ? 1 : h.v[2] > 0 || h.v[3] > 0 ? 0 : h.v[1] < 0 ? 0.95 : h.v[0] < 0.5 ? 1.15 : 0.9),
  jobs: (h, p) => {
    const v = h.v, boss = h.husks.find((k) => k.variant.id === FOREMAN), d = grid(h).board; if (!boss) return [];
    // Nothing to throw: stay by him and hit him. (The crew fight without being asked.)
    const by: Job[] = p.bot ? [] : [{ key: 'near', x: boss.x, y: boss.y + 118, near: 30 }]; if (v[1] < 0) return by;
    // The one that is furthest from where he is standing.
    const far = [0, 1, 2].filter((i) => i !== v[1]).sort((a, b) => dist(LINES[b], boss) - dist(LINES[a], boss)), i = far.find((n) => !gone(h, n)) ?? far[0];
    if (!(v[6] > 0.6) || gone(h, i)) return by;
    return [{ key: 'line', x: d[i].x, y: d[i].y, work: !gone(h, i) && v[6] > 1.2, near: 16 }];
  },
  harm: (v, x, y) => { const k = v.husks.find((q) => q.variant.id === FOREMAN), l = v.v[1]; return k && l >= 0 && toSegment({ x, y }, LINES[l], k).d < 15 && Math.hypot(k.x - x, k.y - y) > 60 ? 7 : 0; },
  danger: () => false, sparesDead: true,
  goal: (v) => (v.v[1] >= 0 ? 'Throw the board to another line. Far from him is best' : v.v[2] > 0 ? 'He has run down. Hit him!' : v.v[4] ? 'Hit him while he walks to the live line' : null),
  paint: (p) => {
    const { g, hi, air, v, t, ring, arrow } = p, q = v.v, k = v.husks.find((e) => e.variant.id === FOREMAN), l = live(v), d = grid(v).board;
    LINES.forEach((s, i) => {
      const lit = l === i, c = HUE[i]; g.fillStyle(0x040408, 0.5); g.fillEllipse(s.x, s.y + 14, 104, 28);
      for (const o of [-1, 1]) { g.lineStyle(9, 0x0a0a10, 1); g.lineBetween(s.x + o * 30, s.y + 12, s.x + o * 9, s.y - 96); g.lineStyle(5, 0x7a4e2e, 1); g.lineBetween(s.x + o * 30, s.y + 12, s.x + o * 9, s.y - 96); } for (let n = 0; n < 4; n++) { const w = 27 - n * 5.4, y = s.y - n * 26; g.lineStyle(4, 0x0a0a10, 1); g.lineBetween(s.x - w, y, s.x + w - 5, y - 26); g.lineBetween(s.x + w, y, s.x - w + 5, y - 26); g.lineStyle(2, 0xb87a48, 1); g.lineBetween(s.x - w, y, s.x + w - 5, y - 26); g.lineBetween(s.x + w, y, s.x - w + 5, y - 26); }
      hi.fillStyle(0x0a0a10, 1); hi.fillRoundedRect(s.x - 40, s.y - 106, 80, 13, 4); hi.fillStyle(lit ? c : mixC(c, 0x201820, 0.6), 1); hi.fillRoundedRect(s.x - 37, s.y - 103, 74, 7, 3); for (const o of [-30, 0, 30]) { hi.fillStyle(0x0a0a10, 1); hi.fillCircle(s.x + o, s.y - 114, 8); hi.fillStyle(lit ? 0xffffff : 0x7ac8b8, 1); hi.fillCircle(s.x + o, s.y - 114, 5.6); }
      if (lit) { for (let n = 0; n < 2; n++) bolt(air, { x: s.x - 30 + n * 30, y: s.y - 116 }, { x: s.x + n * 30, y: s.y - 116 }, Math.floor(t * 17) + n * 4, 2, c, 0.95, 10); air.fillStyle(c, 0.1 + 0.04 * Math.sin(t * 9)); air.fillCircle(s.x, s.y - 90, 62); if (q[1] < 0) { ring(s.x, s.y + 20, 74, c); arrow(s.x, s.y - 160 + Math.sin(t * 5) * 6, Math.PI / 2, c); } }
      g.fillStyle(0x0a0a10, 1); g.fillCircle(s.x, s.y + 4, 15); g.fillStyle(mixC(c, 0x302830, lit ? 0 : 0.5), 1); g.fillCircle(s.x, s.y + 4, 12); g.fillStyle(0x0a0a10, 1); for (const o of [-4, 4]) g.fillCircle(s.x + o, s.y + 4, 2.6);
    });
    if (!k) return;
    // His flex: tight and singing when he is plugged in, trailing when he is not.
    if (q[1] >= 0) { const s = LINES[q[1]]; rope(g, { x: s.x, y: s.y + 4 }, { x: k.x, y: k.y + 24 }, mixC(HUE[q[1]], 0x603020, 0.35), 7, 0.9, t); for (let n = 0; n < 2; n++) bolt(g, { x: s.x, y: s.y + 4 }, { x: k.x, y: k.y + 24 }, Math.floor(t * 15) + n * 11, 1.7, HUE[q[1]], 0.75, 13); }
    else { const b = k.body as { velocity?: Pt } | null, a = Math.atan2(-(b?.velocity?.y ?? -1), -(b?.velocity?.x ?? 0)); rope(g, { x: k.x, y: k.y + 30 }, { x: k.x + Math.cos(a) * 120, y: k.y + 36 + Math.sin(a) * 90 }, 0x7a5034, 7, 0.4, t); if (q[3] > 0) { hi.fillStyle(0x08080c, 0.9); hi.fillRoundedRect(k.x - 44, k.y - 104, 88, 10, 3); hi.fillStyle(0xff5a3a, 1); hi.fillRect(k.x - 42, k.y - 102, 84 * clamp01(q[3]), 6); } }
    if (q[1] >= 0) { // The best switch.
      const far = [0, 1, 2].filter((i) => i !== q[1]).sort((a, b) => dist(LINES[b], k) - dist(LINES[a], k)), i = far.find((n) => !gone(v, n)); if (i !== undefined) { ring(d[i].x, d[i].y + 4, 30, 0x8affb0); arrow(d[i].x, d[i].y + 44 - Math.sin(t * 5) * 5, -Math.PI / 2, 0x8affb0); } }
  },
  onFx: (kind, [x, y]) => ({ ms: 700, paint: ({ hi, air }, k) => { const c = kind === 'cut' ? 0x9ad8ff : 0xffc85a; for (let i = 0; i < 8; i++) bolt(air, { x, y: y - 10 }, { x: x + Math.cos(i * 0.785) * 150 * k, y: y - 10 + Math.sin(i * 0.785) * 120 * k }, i + Math.floor(k * 7), 3.4 * (1 - k), c, 1 - k, 14); hi.lineStyle(9 * (1 - k), c, 1 - k); hi.strokeCircle(x, y, 40 + k * 130); } }),
};

// ── 11. Last ferry charging ──────────────────────────────────────────

const CRANKS: Pt[] = [{ x: 470, y: 494 }, { x: 890, y: 508 }], PLUG: Pt = { x: 590, y: 552 }, BERTH: Pt = { x: 745, y: 570 }, SURGE = [0.2, 0.48, 0.76];
/** v: [charge 0–1, the accumulator 0–1, how far she has swung off 0–1, crank one (s), crank two, waves so far, the lead: 0 in, else 0.01–1 going back in, is the fence wanted, times the line has parted, how long the fence has had (−: how long till it wants more)]. */
export const ferry: Script = {
  name: 'share the current between ship, fence and lamps',
  finale: true,
  crew: 3,
  begin: (h) => { h.v.push(0, 0.7, 0, 0, 0, 0, 0, 0, 0, 0); },
  tick: (h) => {
    const v = h.v, alone = h.party === 1, was = v[0];
    for (const i of [3, 4]) if (v[i] > 0) { v[i] = Math.max(0, v[i] - h.dt); v[1] = Math.min(1, v[1] + (h.dt / 19) * (alone ? 1.5 : h.party === 2 ? 1.3 : 1)); }
    if (alone) v[1] = Math.min(1, v[1] + h.dt / 46);
    const l = grid(h).board[live(h)]?.id; if (l) v[1] = Math.max(0, v[1] - h.dt / (l === 'ship' ? 15 : 34) * (alone ? 0.6 : 1));
    supply(h, v[1] > 0.01 ? Math.max(0.2, v[1]) : 0);
    // In the dark she swings off the quay. The lamps are what the pilot steers by.
    v[2] = clamp01(v[2] + (on(h, 'lamps') ? -h.dt / 6 : h.dt / (alone ? 44 : h.party === 2 ? 38 : 30)));
    if (on(h, 'ship') && !v[6]) v[0] = Math.min(1, v[0] + h.dt / (alone ? 76 : 62));
    if (v[2] >= 1) {
      v[8]++; h.sfx('snap-back', 1); h.sfx('train-horn', 0.8); h.fx('part', BERTH.x, BERTH.y);
      if (v[8] >= 2) { h.lose('She swung off in the dark, and the last line parted.'); return; }
      v[2] = 0.35; v[0] = Math.max(0, v[0] - 0.12); h.say('A mooring has parted! There is ONE left. Show me some LIGHTS!', 'Skipper Joule');
    }
    if (v[5] < 3 && v[0] >= SURGE[v[5]]) {
      const n = v[5]++; h.sfx('roar', 0.9); h.say(['Here they come, down the west road! FENCE!', 'More! The whole night shift! FENCE, FENCE!', 'That is everybody who ever worked here! Hold it!'][n]);
      for (let i = 0; i < (alone ? 2 : 3 + n); i++) h.summon(i % 2 ? EARTHED : null); if (!alone || n === 2) h.summon(n % 2 ? LINEMAN : READER);
    }
    if (was < 0.4 && v[0] >= 0.4 && !v[6]) { v[6] = 0.01; h.fx('part', PLUG.x, PLUG.y); h.sfx('zap', 1); h.say('The lead has jumped out! Somebody shove it back in!', 'Skipper Joule'); }
    if (was < 0.9 && v[0] >= 0.9) h.say('Nearly there! I can feel her wanting to go!', 'Skipper Joule');
    const near = h.husks.filter((k) => k.x < 430).length; if (v[7]) { v[9] += on(h, 'fence') ? h.dt : h.dt * 0.3; if (near === 0 || v[9] > 5.5) { v[7] = 0; v[9] = -11; } } else { v[9] = Math.min(0, v[9] + h.dt); if (near >= 3 && v[9] >= 0) v[7] = 1; }
    h.progress(v[0]); h.timer((1 - v[0]) * (alone ? 76 : 62));
    if (v[0] >= 1) { h.sfx('train-horn', 1); h.done(); }
  },
  focus: (v, _w, see) => { CRANKS.forEach((c, i) => see(i, c.x, c.y, 'Crank for more current', v.v[1], 66)); if (v.v[6]) see(2, PLUG.x, PLUG.y, 'Shove the lead back in', v.v[6], 70); },
  use: (h, k, p) => {
    if (k < 2) { h.v[3 + k] = 0.1 + 0.12 * p.rate; if (h.rnd() < h.dt * 2.4) h.sfx('gear-turn', 0.35); return; }
    h.v[6] += (h.dt / 2.8) * p.rate; if (h.v[6] >= 1) { h.v[6] = 0; h.sfx('electric-charge', 1); h.shards(2); h.say('She is drinking again! Good hands!', 'Skipper Joule'); }
  },
  jobs: (h, p) => {
    const v = h.v, l = grid(h).board[live(h)]?.id, out: Job[] = [];
    if (v[6]) out.push({ key: 'lead', ...PLUG, work: true });
    // Lamps before she parts, the fence while they are on it, and the ship with whatever is left.
    const want = v[2] > 0.66 || (l === 'lamps' && v[2] > 0.08) ? 'lamps' : v[7] && v[2] < 0.6 ? 'fence' : 'ship', cr = nearFirst(p, CRANKS.map((c, i): Job => ({ key: `crank${i}`, ...c, work: true })));
    if (h.party === 1) { if (v[1] < 0.12 || (p.hold && v[1] < 0.8 && CRANKS.some((c) => dist(c, p) < 60) && v[2] < 0.6)) return [cr[0]]; return [...out, ...toSwitch(h, want === 'fence' ? 'ship' : want), cr[0]]; }
    return [...out, ...toSwitch(h, want), ...(v[1] < 0.96 ? cr : [])];
  },
  anchor: () => ({ x: 600, y: 430, r: 190 }),
  goal: (v) => (v.v[1] <= 0.02 ? 'The accumulator is flat. CRANK!' : v.v[6] ? 'Shove the lead back into the ferry' : v.v[2] > 0.62 ? 'She is swinging off in the dark. LAMPS!' : v.v[7] && !on(v, 'fence') ? 'They are at the fence. Is it on?' : null),
  paint: (p) => {
    const { g, hi, air, v, t, ring, arrow, bar } = p, [k, acc, off, c1, c2, , lead] = v.v, sea = 600, dy = off * 34 + Math.sin(t * 1.3) * 2.5, dx = off * 46;
    g.fillStyle(0x07101c, 1); g.fillRect(152, sea, 1070, 230); for (let i = 0; i < 34; i++) { const x = 160 + ((i * 173 + t * (9 + (i % 3) * 5)) % 1060), y = sea + 12 + ((i * 47) % 124); g.lineStyle(2.4, 0x3a6a9a, 0.3 + 0.18 * Math.sin(t * 1.8 + i)); g.beginPath(); g.arc(x, y, 15 + (i % 4) * 5, Math.PI * 1.18, Math.PI * 1.82); g.strokePath(); }
    // The Last Ferry: flat, wide, copper to the waterline, and lit from the inside as she fills.
    const x0 = 480 + dx, w = 560, y0 = 620 + dy; fillPts(g, wobble(x0 + w / 2, y0 + 78, w / 2 + 26, 34, t, 3, 0.02), 0x0c2a44, 0.9);
    const hull = (o: number, c: number): void => { g.fillStyle(c, 1); g.beginPath(); g.moveTo(x0 - 24 + o, y0 + o); g.lineTo(x0 + w + 34 - o, y0 + o); g.lineTo(x0 + w - 16 - o, y0 + 88 - o); g.lineTo(x0 + 22 + o, y0 + 88 - o); g.closePath(); g.fillPath(); };
    hull(-4, 0x08080c); hull(0, 0x5a2e1a); hull(5, 0x8a4a28); g.fillStyle(0xc87a44, 1); g.fillRect(x0 - 12, y0 + 8, w + 32, 7); g.fillStyle(0x2a3a4a, 1); g.fillRect(x0 + 2, y0 + 60, w - 2, 20); for (let i = 0; i < 20; i++) { g.fillStyle(0xe8a868, 1); g.fillCircle(x0 + 2 + i * 28.5, y0 + 21, 2.3); }
    for (let i = 0; i < 12; i++) { const px = x0 + 40 + i * 42, lit = k > (i + 0.5) / 12; g.fillStyle(0x08080c, 1); g.fillCircle(px, y0 + 42, 12); g.fillStyle(0xd8a060, 1); g.fillCircle(px, y0 + 42, 10.4); g.fillStyle(lit ? 0xfff0b0 : 0x1a2430, 1); g.fillCircle(px, y0 + 42, 8); if (lit) { air.fillStyle(LAMP, 0.12); air.fillCircle(px, y0 + 42, 19); } }
    g.fillStyle(0x08080c, 1); g.fillRect(x0 - 26, y0 - 6, w + 62, 10); g.fillStyle(0xa87848, 1); g.fillRect(x0 - 23, y0 - 4, w + 56, 6);
    // Moorings and gangway.
    for (const [bx, sx] of [[540, 40], [980, w - 60]]) { const parted = v.v[8] > 0 && bx === 980; g.fillStyle(0x08080c, 1); g.fillRoundedRect(bx - 9, sea - 24, 18, 22, 5); g.fillStyle(0x6a7484, 1); g.fillRoundedRect(bx - 6, sea - 22, 12, 18, 4); if (!parted) rope(g, { x: bx, y: sea - 16 }, { x: x0 + sx, y: y0 }, off > 0.6 ? 0xff9a6a : 0xc8a874, 5, 0.35 + off * 0.6, t); }
    g.fillStyle(0x08080c, 1); g.fillRect(BERTH.x - 34, sea - 8, 68, 34 + dy); for (let i = 0; i < 5; i++) { g.fillStyle(i % 2 ? 0x8a6440 : 0xa67a50, 1); g.fillRect(BERTH.x - 31, sea - 6 + i * ((30 + dy) / 5), 62, (30 + dy) / 5 - 1.5); }
    // The lead, from the accumulator to her side.
    const pulled = lead > 0; g.fillStyle(0x08080c, 1); g.fillRoundedRect(PLUG.x - 22, sea - 34, 44, 30, 5); g.fillStyle(0x4a5464, 1); g.fillRoundedRect(PLUG.x - 19, sea - 31, 38, 24, 4); g.fillStyle(0x08080c, 1); for (const o of [-7, 7]) g.fillCircle(PLUG.x + o, sea - 19, 4); if (!pulled) { rope(g, { x: PLUG.x, y: sea - 16 }, { x: x0 + 150, y: y0 + 8 }, on(v, 'ship') ? 0xff9a4a : 0x5a4a44, 7, 0.5, t); if (on(v, 'ship')) bolt(air, { x: PLUG.x, y: sea - 18 }, { x: x0 + 150, y: y0 + 8 }, Math.floor(t * 16), 2, 0xffc070, 0.9, 9); }
    else { rope(g, { x: PLUG.x - 60, y: sea - 30 }, { x: PLUG.x + 20, y: sea - 58 + Math.sin(t * 9) * 8 }, 0xff9a4a, 7, 0.4, t); bolt(air, { x: PLUG.x + 20, y: sea - 58 + Math.sin(t * 9) * 8 }, { x: PLUG.x + 44, y: sea - 76 }, Math.floor(t * 18), 2.4, 0xffc070, 1, 9); ring(PLUG.x, PLUG.y, 42, 0xffd070); arrow(PLUG.x, PLUG.y - 74 + Math.sin(t * 6) * 5, Math.PI / 2, 0xffd070); bar(PLUG.x, PLUG.y - 50, 64, lead, 0xffd070); }
    CRANKS.forEach((c, i) => { const turning = (i ? c2 : c1) > 0; g.fillStyle(0x08080c, 1); g.fillRoundedRect(c.x - 30, c.y - 62, 60, 34, 6); g.fillStyle(0x3a4454, 1); g.fillRoundedRect(c.x - 27, c.y - 59, 54, 28, 5); for (let n = 0; n < 5; n++) { g.fillStyle(0xc87a3c, 1); g.fillRect(c.x - 23 + n * 10, c.y - 57, 6, 24); } handWheel(g, c.x, c.y - 14, 23, turning ? t * 7 : 0.3, 0xd89a4a); if (turning) bolt(hi, { x: c.x - 26, y: c.y - 62 }, { x: c.x + 26, y: c.y - 62 }, Math.floor(t * 18) + i, 2, 0xffc070, 0.9, 8); ring(c.x, c.y + 12, 38, acc < 0.35 ? 0xffd070 : 0x6a7a8a); if (acc < 0.35 && !turning) arrow(c.x, c.y - 92 + Math.sin(t * 6) * 5, Math.PI / 2, 0xffd070); });
    tube(hi, 584, 420, 96, acc, acc < 0.2 ? 0xff5a3a : 0xffb04a, t); p.text('acc', 584, 358, 'IN STORE', 10, acc < 0.2 ? '#ff8a6a' : '#e8d8b8');
    // How far off she has swung: a compass of trouble by the gangway.
    if (off > 0.35) { const u = clamp01((off - 0.35) / 0.65); bar(BERTH.x, BERTH.y - 34, 80, 1 - u, off > 0.7 ? 0xff5a3a : 0xffd070); if (off > 0.62) { arrow(BERTH.x + 60, BERTH.y + 4, Math.PI / 4, 0xff7a5a); nudge(p, 'lamps', 0xff9a6a); } }
    else if (v.v[7]) nudge(p, 'fence', FENCE); else nudge(p, 'ship');
    p.npc({ body: 0xc89a78, accent: 0x2a5a7a, hat: 'cap', traits: ['beard', 'scarf'] }, 800 + dx, 612 + dy, { talking: true, look: -Math.PI / 2 });
  },
  onFx: (_k, [x, y]) => ({ ms: 700, paint: ({ hi, air }, k) => { spray(hi, x, y, k, 100, 14, 0xffd890); for (let i = 0; i < 5; i++) bolt(air, { x, y }, { x: x + Math.cos(i * 1.256) * 100 * k, y: y + Math.sin(i * 1.256) * 80 * k }, i + Math.floor(k * 7), 3 * (1 - k), 0xffc070, 1 - k, 12); } }),
};
