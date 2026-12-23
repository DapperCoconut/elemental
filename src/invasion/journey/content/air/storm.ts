import { mixC, stroke, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, isleHusk, type Job, type Paint, type Script, type View } from '../../JourneyScript';
import type { Pt, Rect } from '../../JourneyTypes';
import { post, spray } from '../kit';
import { cloud, gustAngle, gustAt, gustK, nearFirst, puffs } from './wind';

const KITE = isleHusk('air', 'kite'), COLLECTOR = isleHusk('air', 'collector');

// ── 5. Kite and key ──────────────────────────────────────────────────

const REEL: Pt = { x: 660, y: 424 }, GRIPS: Pt[] = [{ x: 602, y: 440 }, { x: 718, y: 440 }], JARS: Pt[] = [{ x: 190, y: 640 }, { x: 190, y: 590 }, { x: 190, y: 540 }];
const seat = (id: number): number => 8 + (id < 10 ? id : id - 6);
const heat = (v: View, id: number): number => v.v[seat(id)] ?? 0;
const griping = (v: View, id: number): boolean => !!(v.v[3] & (1 << id));
const kiteAt = (v: View, t: number): Pt => { const k = v.v[2], a = gustAngle(v), w = 0.35 + gustK(v); return { x: REEL.x + Math.cos(a) * 90 * w * k + Math.sin(t * 1.3) * 26 * k, y: REEL.y - 40 - k * 236 + Math.sin(a) * 26 * w + Math.sin(t * 2.1) * 9 }; };
/** v: [jars full, this jar 0–1, how high the kite is, who has hold (bits), who is letting their hair settle (bits), a stray bolt: x, y, seconds away (−1 none), then how charged each person is: four seats, three bots]. */
export const kite: Script = {
  name: 'hold the kite line till your hair stands up',
  crew: 2,
  begin: (h) => { h.v.push(0, 0, 0.4, 0, 0, 0, 0, -1, 0, 0, 0, 0, 0, 0, 0); h.tally(0, 3); },
  tick: (h) => {
    const v = h.v, alone = h.party === 1, on = h.people.filter((p) => p.hold && GRIPS.some((q) => dist(p, q) < 58)), windy = 1 + 0.55 * gustK(h), both = on.length > 1;
    v[3] = 0; for (const p of on) v[3] |= 1 << p.id;
    const up = v[2]; v[2] = clamp01(v[2] + (on.length ? h.dt / 2.6 : -h.dt / (alone ? 10 : 6.5)));
    if (up > 0 && v[2] <= 0) { h.sfx('land', 0.6); h.say('The kite is down. Haul on the line, both of you, get it up again!'); }
    let hot = 0;
    for (const p of h.people) {
      const i = seat(p.id), held = on.includes(p) && v[2] > 0.4;
      v[i] = clamp01(v[i] + (held ? h.dt * 0.115 * windy * (both ? 0.62 : 1) : -h.dt * (alone ? 0.42 : 0.24)));
      if (v[i] > 0.76) v[4] |= 1 << p.id; else if (v[i] < 0.24) v[4] &= ~(1 << p.id);
      if (held) hot = Math.max(hot, v[i]);
      if (held && v[i] > 0.7 && h.rnd() < h.dt * 4) h.sfx('zap', 0.3);
      if (v[i] >= 1) { // They held it too long.
        const k = kiteAt(h, h.age); v[i] = 0.35; v[1] = Math.max(0, v[1] - 0.2); h.fx('bolt', k.x, k.y, p.x, p.y); h.sfx('thunder', 1); h.hurt(p.id, 46); h.shove(p.id, p.x < REEL.x ? -420 : 420, 260); h.smite(p.x, p.y, 150, 420);
        h.say(['That is what "swap" is for!', 'You were lit up like a shop window. Let GO of it next time!', 'Still alive? Good. Somebody else have a turn.'][Math.floor(h.rnd() * 3)]);
      }
    }
    if (on.length && v[2] > 0.4) v[1] += (h.dt / (alone ? 9 : 13)) * (0.4 + 1.5 * hot) * windy * (both ? 1.12 : 1);
    if (v[1] >= 1) {
      v[1] = 0; v[0]++; h.tally(v[0], 3); const k = kiteAt(h, h.age); h.fx('bolt', k.x, k.y, REEL.x, REEL.y); h.fx('run', JARS[v[0] - 1].x, JARS[v[0] - 1].y); h.sfx('thunder', 1); h.sfx('electric-charge', 0.8); h.shards(2);
      h.smite(REEL.x, REEL.y, 210, 160);
      if (v[0] >= 3) { h.done(); return; }
      if (v[0] === 1) { h.say('One jar! The gate twitched. …It has noticed us. Watch the ground for strays!'); v[7] = -0.2; } else h.say('Two! It is properly angry now.');
      h.summon(KITE); h.summon(null);
    }
    // After the first jar the storm throws a few of its own.
    if (v[0] > 0) {
      v[7] -= h.dt;
      if (v[7] < -3.4) { const p = h.people[Math.floor(h.rnd() * h.people.length)], o = h.husks[Math.floor(h.rnd() * h.husks.length)], q = h.rnd() < 0.45 && o ? o : p; if (q) { v[5] = q.x; v[6] = q.y; v[7] = 1.5; h.sfx('electric-charge', 0.4); } }
      if (v[7] <= 0 && v[7] + h.dt > 0) { h.fx('bolt', v[5] + 60, -20, v[5], v[6]); h.blast(v[5], v[6], 74, 0xb8c8ff, 26, 230); h.sfx('zap', 0.8); }
    }
    h.progress((v[0] + v[1]) / 3);
  },
  focus: (v, who, see) => GRIPS.forEach((q, i) => see(i, q.x, q.y, heat(v, who) > 0.72 ? 'LET GO! Swap!' : v.v[2] < 0.4 ? 'Haul the kite up' : 'Hold the line', heat(v, who), 60)),
  use: () => { /* `tick` counts whoever has hold */ },
  jobs: (h, p) => (h.v[4] & (1 << p.id) ? [{ key: `cool${p.id}`, x: REEL.x + (p.x < REEL.x ? -70 : 70), y: REEL.y + 84, near: 40, many: true }] : nearFirst(p, GRIPS.map((q, i): Job => ({ key: `grip${i}`, ...q, work: true, near: 28 })).filter((_, i) => !h.people.some((o) => o.id !== p.id && o.hold && dist(o, GRIPS[i]) < 40)))),
  anchor: () => ({ x: 660, y: 460, r: 190 }),
  // Whoever has the line is not going anywhere.
  drift: (v, x, y, who) => { if (who < 0 || !griping(v, who)) return null; const w = gustAt(v, x, y); return w ? { x: -w.x, y: -w.y } : null; },
  harm: () => 0,
  danger: (v, x, y) => v.v[7] > 0 && Math.hypot(x - v.v[5], y - v.v[6]) < 92,
  goal: (v) => { const me = heat(v, v.mySlot); return me > 0.7 && griping(v, v.mySlot) ? 'YOUR HAIR IS STANDING UP. Let go, somebody else grab it!' : v.v[2] < 0.4 ? 'The kite is coming down. Haul on the line!' : v.v[3] === 0 ? 'Nobody has the line!' : null; },
  gauge: (v) => { const id = v.mySlot, k = heat(v, id); return k > 0.04 ? { label: k > 0.72 ? 'LET GO!' : `CHARGE ${Math.round(k * 100)}%`, k, color: k > 0.72 ? 0xff6a5a : k > 0.45 ? 0xffc84a : 0xa8c8ff, urgent: k > 0.72 } : null; },
  paint: (p) => {
    const { g, hi, air, v, t, ring, arrow, bar } = p, k = kiteAt(v, t), hot = Math.max(0, ...v.everyone().filter((q) => griping(v, q.id)).map((q) => heat(v, q.id))), done = !!v.st.dn;
    // Weather, sat on the roof.
    for (let i = 0; i < 9; i++) { const x = ((i * 151 + t * 9) % 1400) - 100; cloud(air, x, 62 + (i % 3) * 22, 1.05 + (i % 3) * 0.3, mixC(0x2c3048, 0xb8c0ff, hot > 0.6 && Math.sin(t * 23 + i * 2) > 0.7 ? 0.6 : 0), 0.62); }
    // The reel: an iron drum in a timber cradle, a grip each side.
    const { x, y } = REEL, turn = v.v[3] ? t * 5 : 0;
    g.fillStyle(0x04060a, 0.5); g.fillEllipse(x, y + 26, 150, 38); for (const s of [-1, 1]) { g.lineStyle(14, 0x140e0a, 1); g.lineBetween(x + s * 40, y + 24, x + s * 16, y - 30); g.lineStyle(8, 0x7a5836, 1); g.lineBetween(x + s * 40, y + 24, x + s * 16, y - 30); }
    g.fillStyle(0x0c0e14, 1); g.fillRoundedRect(x - 35, y - 27, 70, 40, 9); g.fillStyle(0x586478, 1); g.fillRoundedRect(x - 31, y - 23, 62, 32, 7); for (let i = 0; i < 7; i++) { g.fillStyle(i % 2 ? 0xe8d8a8 : 0xc0a878, 1); g.fillRect(x - 24 + i * 7, y - 21 + Math.sin(turn + i) * 1.5, 5, 28); }
    GRIPS.forEach((q, i) => {
      const s = i ? 1 : -1, on = v.everyone().some((o) => griping(v, o.id) && dist(o, q) < 58); hi.lineStyle(10, 0x140e0a, 1); hi.lineBetween(x + s * 32, y - 8, q.x - s * 6, q.y - 16 + Math.sin(turn + i * 3) * 7); hi.lineStyle(5, 0xd8b07a, 1); hi.lineBetween(x + s * 32, y - 8, q.x - s * 6, q.y - 16 + Math.sin(turn + i * 3) * 7); hi.fillStyle(0x140e0a, 1); hi.fillCircle(q.x - s * 6, q.y - 16 + Math.sin(turn + i * 3) * 7, 9); hi.fillStyle(0xe05a3a, 1); hi.fillCircle(q.x - s * 6, q.y - 16 + Math.sin(turn + i * 3) * 7, 6);
      if (!done) { ring(q.x, q.y + 6, 34, on ? 0x8affb0 : 0xffd070); if (!on && v.v[3] === 0) arrow(q.x, q.y - 54 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070); }
    });
    // The line, with a brass key on it, and the kite.
    if (v.v[2] > 0.02) {
      const pts: Pt[] = []; for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push({ x: x + (k.x - x) * u, y: y - 26 + (k.y - y + 26) * u + Math.sin(u * Math.PI) * (v.v[3] ? 5 : 30) }); }
      stroke(air, pts, 5, 0x0c0a10, 0.8); stroke(air, pts, 2.5, hot > 0.45 ? mixC(0xf0e8d0, 0x8ab8ff, Math.abs(Math.sin(t * 30))) : 0xf0e8d0);
      const q = pts[3], sw = Math.sin(t * 4) * 0.4; for (const [w, c] of [[7, 0x140e0a], [3.5, 0xffd45a]] as const) { air.lineStyle(w, c, 1); air.strokeCircle(q.x, q.y + 7, 6); air.lineBetween(q.x, q.y + 13, q.x + Math.sin(sw) * 20, q.y + 34); air.lineBetween(q.x + Math.sin(sw) * 20, q.y + 34, q.x + Math.sin(sw) * 20 + 8, q.y + 32); air.lineBetween(q.x + Math.sin(sw) * 14, q.y + 27, q.x + Math.sin(sw) * 14 + 7, q.y + 25); }
      if (hot > 0.3) for (let i = 0; i < 3; i++) { air.lineStyle(2.5, 0xc8dcff, hot); zig(air, q, { x: q.x + Math.cos(t * 9 + i * 2) * 40 * hot, y: q.y + Math.sin(t * 9 + i * 2) * 34 * hot }, t + i, 4); }
    }
    kiteBody(air, k.x, k.y, 1.15, t, [0xd84a3a, 0xf4e8d0, 0x3a7ac8, 0xffc83a]);
    // How charged everybody is, and how it looks on them.
    for (const o of v.everyone()) {
      const c = heat(v, o.id); if (c < 0.05) continue; const col = c > 0.72 ? 0xff6a5a : c > 0.45 ? 0xffc84a : 0xa8c8ff;
      bar(o.x, o.y - 46, 52, c, col); for (let i = 0; i < 7; i++) { const a = -Math.PI + 0.35 + (i / 6) * (Math.PI - 0.7), l = 10 + c * 20 + (c > 0.7 ? Math.sin(t * 40 + i) * 4 : 0); hi.lineStyle(3, col, c); hi.lineBetween(o.x + Math.cos(a) * 20, o.y + Math.sin(a) * 20, o.x + Math.cos(a) * (20 + l * c), o.y + Math.sin(a) * (20 + l * c)); }
      if (c > 0.6) for (let i = 0; i < 2; i++) { hi.lineStyle(2, 0xffffff, 0.9); zig(hi, { x: o.x + Math.cos(t * 13 + i * 3) * 22, y: o.y + Math.sin(t * 13 + i * 3) * 22 }, { x: o.x + Math.cos(t * 13 + i * 3 + 1.3) * 34, y: o.y + Math.sin(t * 13 + i * 3 + 1.3) * 30 }, t + i, 3); }
    }
    // Three jars, a cable, and the gate they feed.
    stroke(g, [{ x: x - 30, y: y + 16 }, { x: 540, y: 500 }, { x: 360, y: 552 }, { x: 214, y: 600 }], 9, 0x0c0a10, 0.8); stroke(g, [{ x: x - 30, y: y + 16 }, { x: 540, y: 500 }, { x: 360, y: 552 }, { x: 214, y: 600 }], 5, 0xb86a3a);
    if (v.v[3]) for (let i = 0; i < 4; i++) { const u = (t * 0.7 + i / 4) % 1; g.fillStyle(0xd8e8ff, 0.9); g.fillCircle(x - 30 + (214 - x + 30) * u, y + 16 + (600 - y - 16) * Math.pow(u, 0.8), 4); }
    JARS.forEach((j, i) => { const f = i < v.v[0] ? 1 : i === v.v[0] ? v.v[1] : 0; g.fillStyle(0x04060a, 0.45); g.fillEllipse(j.x, j.y + 18, 46, 14); g.fillStyle(0x0c1018, 1); g.fillRoundedRect(j.x - 19, j.y - 23, 38, 42, 8); g.fillStyle(0x6a8a9c, 1); g.fillRoundedRect(j.x - 16, j.y - 20, 32, 36, 6); g.fillStyle(0xb86a3a, 1); g.fillRoundedRect(j.x - 16, j.y + 2, 32, 14, 5); g.fillStyle(mixC(0x3a5a8a, 0xe8f4ff, f), 1); g.fillRect(j.x - 11, j.y + 12 - 28 * f, 22, 28 * f); if (f > 0) { hi.lineStyle(2.5, 0xffffff, f); zig(hi, { x: j.x - 8, y: j.y - 14 }, { x: j.x + 8, y: j.y + 10 }, t * 1.3 + i, 4); } g.fillStyle(0xffd45a, 1); g.fillCircle(j.x, j.y - 26, 6); if (i < v.v[0]) { air.fillStyle(0xa8c8ff, 0.2 + 0.08 * Math.sin(t * 14 + i)); air.fillCircle(j.x, j.y, 34); } });
    if (v.v[7] > 0) { ring(v.v[5], v.v[6], 74, 0xff8a7a); g.fillStyle(0xb8c8ff, 0.16 + 0.16 * Math.abs(Math.sin(t * 16))); g.fillEllipse(v.v[5], v.v[6], 148, 108); g.lineStyle(3, 0xffffff, 0.9); zig(g, { x: v.v[5] - 40, y: v.v[6] }, { x: v.v[5] + 40, y: v.v[6] + 6 }, t * 2, 7); }
  },
  onFx: (kind, [x, y, x2, y2]) => (kind === 'run' ? { ms: 900, paint: ({ air }, k) => { for (let i = 0; i < 3; i++) { air.lineStyle(6 * (1 - k), i ? 0x9ab8ff : 0xffffff, 1 - k); zig(air, { x: REEL.x, y: REEL.y }, { x, y }, k * 40 + i * 5, 14); } } }
    : { ms: 460, paint: ({ air }, k) => { if (k < 0.18) { air.fillStyle(0xe8f0ff, 0.5); air.fillRect(-20, -20, 1240, 840); } for (const [w, c] of [[16, 0x6a8aff], [8, 0xc8dcff], [3, 0xffffff]] as const) { air.lineStyle(w * (1 - k), c, 1 - k); zig(air, { x, y }, { x: x2, y: y2 }, Math.floor(k * 5) * 3.7, 9); } spray(air, x2, y2, k, 80, 12, 0xd8e8ff); } }),
};
/** A crooked line that will not keep still. */
export function zig(g: G, a: Pt, b: Pt, t: number, n: number): void { const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l; g.beginPath(); g.moveTo(a.x, a.y); for (let i = 1; i < n; i++) { const u = i / n, o = Math.sin(i * 12.9898 + Math.floor(t * 14) * 78.233) * Math.min(26, l * 0.13); g.lineTo(a.x + (b.x - a.x) * u + nx * o, a.y + (b.y - a.y) * u + ny * o); } g.lineTo(b.x, b.y); g.strokePath(); }
export function kiteBody(g: G, x: number, y: number, s: number, t: number, c: number[]): void {
  const w = 34 * s, h = 46 * s, tilt = Math.sin(t * 1.9) * 7 * s, T = { x: x + tilt, y: y - h }, R = { x: x + w, y: y - 8 * s }, B = { x: x - tilt * 0.6, y: y + h * 0.95 }, L = { x: x - w, y: y - 8 * s }, C = { x, y: y - 8 * s };
  g.fillStyle(0x120c10, 1); g.fillTriangle(T.x, T.y - 5 * s, R.x + 6 * s, R.y, L.x - 6 * s, L.y); g.fillTriangle(L.x - 6 * s, L.y, R.x + 6 * s, R.y, B.x, B.y + 6 * s);
  [[T, R], [R, B], [B, L], [L, T]].forEach(([p, q], i) => { g.fillStyle(c[i], 1); g.fillTriangle(p.x, p.y, q.x, q.y, C.x, C.y); }); g.fillStyle(0xffffff, 0.25); g.fillTriangle(T.x, T.y, C.x, C.y, L.x, L.y);
  g.lineStyle(2.4 * s, 0x3a2418, 1); g.lineBetween(T.x, T.y, B.x, B.y); g.lineBetween(L.x, L.y, R.x, R.y);
  const tail: Pt[] = []; for (let i = 0; i <= 8; i++) tail.push({ x: B.x + Math.sin(t * 5 - i * 0.8) * (3 + i * 1.8) * s, y: B.y + i * 9 * s }); stroke(g, tail, 2.4 * s, 0xf0e8d0);
  for (let i = 2; i < 9; i += 2) { const q = tail[i]; g.fillStyle(c[(i / 2) % 4], 1); g.fillTriangle(q.x, q.y, q.x - 8 * s, q.y - 5 * s, q.x - 8 * s, q.y + 5 * s); g.fillTriangle(q.x, q.y, q.x + 8 * s, q.y - 5 * s, q.x + 8 * s, q.y + 5 * s); }
}
/** The storm gate at the end of it: plate iron, and three eyes that open one at a time. */
export function stormGate({ g, hi, v, t }: Paint, r: Rect): void {
  const n = v?.st.v[0] ?? 0, y = r.y + r.h / 2;
  g.fillStyle(0x080a10, 1); g.fillRoundedRect(r.x - 40, r.y - 12, r.w + 48, r.h + 24, 8); g.fillStyle(0x465064, 1); g.fillRoundedRect(r.x - 36, r.y - 7, r.w + 39, r.h + 14, 6); g.fillStyle(0x64708a, 1); g.fillRect(r.x + r.w - 6, r.y - 2, 5, r.h + 4);
  for (let i = 0; i < 6; i++) { g.fillStyle(0xb8c4d8, 1); g.fillCircle(r.x + r.w - 14, r.y + 8 + i * (r.h - 16) / 5, 3); } g.lineStyle(3, 0x0c1018, 1); g.lineBetween(r.x - 36, y, r.x + r.w, y);
  for (let i = 0; i < 3; i++) { const q = r.y + 20 + i * (r.h - 40) / 2, on = i < n; hi.fillStyle(0x080a10, 1); hi.fillCircle(r.x + 2, q, 13); hi.fillStyle(on ? 0xe8f4ff : 0x2a3040, 1); hi.fillCircle(r.x + 2, q, 9); if (on) { hi.lineStyle(2, 0x8ab0ff, 1); zig(hi, { x: r.x - 6, y: q }, { x: r.x + 10, y: q }, t + i, 4); } }
}

// ── 6. The dreamer ───────────────────────────────────────────────────

const BED: Pt = { x: 330, y: 338 }, LAMPS: Pt[] = [{ x: 500, y: 330 }, { x: 670, y: 560 }, { x: 840, y: 340 }, { x: 640, y: 160 }];
const KEYS: Pt[] = [{ x: 575, y: 610 }, { x: 610, y: 120 }, { x: 880, y: 510 }, { x: 60, y: 330 }, { x: 1110, y: 215 }, { x: 480, y: 640 }];
const PIT: Pt = { x: 1110, y: 640 }, OIL = 17, REACH = 128;
const keys = (h: { party: number }): number => (h.party === 1 ? 5 : 6);
/** v: [who is asleep (−1 nobody), keys brought home, the dreamer has one, how long asleep, the nightmare: x, y, seconds till it stirs (0 = up), four night-lights (s), the sleeper's health 0–1, this key 0–1]. */
export const dreamer: Script = {
  name: 'one dreams for the keys, the rest guard the bed',
  crew: 2,
  begin: (h) => { h.v.push(-1, 0, 0, 0, PIT.x, PIT.y, 99, 0, 0, 0, 0, 1, 0); h.tally(0, keys(h)); },
  tick: (h) => {
    const v = h.v, max = h.party === 1 ? 760 : 460;
    for (let i = 7; i < 11; i++) v[i] = Math.max(0, v[i] - h.dt);
    const p = v[0] >= 0 ? h.person(v[0]) : undefined;
    if (v[0] >= 0 && !p) { wake(h, 'They have gone down in the dream. Get them up, and somebody else lie down.'); return; }
    if (!p) { v[11] = 1; h.progress(v[1] / keys(h)); return; }
    v[3] += h.dt;
    // What is in the bed is still them.
    const w = h.ward(0, BED.x, BED.y, max); if (w.hp > 0 && w.hp < max) h.setWard(0, Math.min(max, w.hp + h.dt * (h.party === 1 ? 24 : 12))); v[11] = clamp01(w.hp / max);
    if (w.hp <= 0) { h.setWard(0, max); h.hurt(p.id, 30); h.sfx('fear-scream', 0.6); wake(h, 'They were woken up. By teeth. Keep them OFF the bed!'); return; }
    if (v[6] < 90) {
      v[6] = Math.max(0, v[6] - h.dt);
      if (v[6] <= 0) {
        const d = Math.hypot(p.x - v[4], p.y - v[5]) || 1, sp = (h.party === 1 ? 92 : 122) * h.dt; let ux = (p.x - v[4]) / d, uy = (p.y - v[5]) / d;
        // It cannot come into the light.
        LAMPS.forEach((l, i) => { if (v[7 + i] <= 0) return; const q = Math.hypot(v[4] - l.x, v[5] - l.y) || 1; if (q < REACH + 24) { const k = q < REACH ? 2.4 : 1.1; ux += ((v[4] - l.x) / q) * k; uy += ((v[5] - l.y) / q) * k; } });
        const n = Math.hypot(ux, uy) || 1; v[4] += (ux / n) * sp; v[5] += (uy / n) * sp;
        if (d < 36) { h.hurt(p.id, 24); h.shove(p.id, ((p.x - v[4]) / d) * 520, ((p.y - v[5]) / d) * 520); h.fx('grab', p.x, p.y); h.sfx('nightmare', 0.9); if (v[2]) h.say('It has knocked the key out of their hand! It is back where it was.'); v[2] = 0; v[4] = PIT.x; v[5] = PIT.y; v[6] = 5; }
      }
    }
    h.progress((v[1] + (v[2] ? 0.5 : 0)) / keys(h));
  },
  focus: (v, who, see) => {
    if (who === v.v[0]) {
      const k = KEYS[v.v[1]]; if (!v.v[2] && k) see(1, k.x, k.y, 'Coax the key loose', v.v[12], 66);
      if (v.v[2]) see(2, BED.x, BED.y + 26, 'Slip it under your own pillow', 0, 78); else see(3, BED.x, BED.y + 26, 'Wake up', 0, 40); return;
    }
    if (v.v[0] < 0) see(0, BED.x, BED.y + 26, 'Lie down and dream', 0, 78);
    LAMPS.forEach((l, i) => { if (v.v[7 + i] < OIL - 3) see(10 + i, l.x, l.y, 'Fill the night-light', v.v[7 + i] / OIL, 62); });
  },
  use: (h, key, p) => {
    const v = h.v;
    if (key >= 10) { if (p.id === v[0]) return; const i = key - 3; if (v[i] <= 0) { h.sfx('lantern', 0.7); h.fx('lit', LAMPS[key - 10].x, LAMPS[key - 10].y); } v[i] = Math.min(OIL, v[i] + (h.dt * OIL * p.rate) / 0.9); return; }
    if (key === 0 && v[0] < 0) { v[0] = p.id; v[3] = 0; h.setWard(0, h.party === 1 ? 760 : 460); h.sfx('dream-chime', 0.9); h.fx('doze', BED.x, BED.y); if (v[1] === 0) h.say('They are under. That is them, walking about. THIS is them too. Mind the bed!'); return; }
    if (p.id !== v[0]) return;
    if (key === 1 && !v[2]) { v[12] += h.dt / 1.5; if (v[12] < 1) return; v[12] = 0; v[2] = 1; h.sfx('sparkle', 0.9); h.fx('key', p.x, p.y); } else if (key === 3 && p.tap && v[3] > 3 && !p.bot) { v[0] = -1; h.sfx('hush', 0.6); } else if (key === 2 && v[2]) {
      v[2] = 0; v[1]++; h.tally(v[1], keys(h)); h.sfx('unlock', 0.7); h.fx('key', BED.x, BED.y); h.shards(1);
      if (v[1] >= keys(h)) { v[0] = -1; h.sfx('holy-chord', 0.7); h.done(); return; }
      if (v[1] === 2) { v[6] = 2.5; h.sfx('nightmare', 0.8); h.say('Something has got into the dream. It does not like night-lights. LIGHT them!'); h.summon(COLLECTOR); } else h.say(['One. There is a real one under the pillow. Look.', '', 'Three. It is getting darker in there.', 'Four. Somebody is snoring. It is them.', 'Five. One more, and then breakfast.'][v[1] - 1]);
    }
  },
  jobs: (h, p) => {
    const v = h.v;
    if (p.id === v[0]) return v[2] ? [{ key: 'home', x: BED.x, y: BED.y + 58, work: true, near: 34 }] : [{ key: 'key', ...KEYS[v[1]], work: true, near: 34 }];
    if (v[0] < 0) return !p.bot || h.age > 9 && v[1] === 0 || (v[1] > 0 && h.age > 9) ? [{ key: 'sleep', x: BED.x, y: BED.y + 58, work: true, near: 34 }] : [];
    const out: Job[] = []; if (v[6] < 90) out.push(...LAMPS.map((l, i) => ({ l, i })).filter((q) => v[7 + q.i] < 6 || (dist(p, q.l) < 60 && p.hold && v[7 + q.i] < OIL - 3)).sort((a, b) => v[7 + a.i] - v[7 + b.i]).map(({ l, i }): Job => ({ key: `lamp${i}`, x: l.x, y: l.y + 8, work: true, near: 32 })));
    if (p.bot) out.push({ key: 'by', x: BED.x + 84, y: BED.y + 30, near: 46 });
    return out;
  },
  anchor: (h) => (h.v[0] >= 0 ? { x: BED.x + 50, y: BED.y + 20, r: 150 } : null),
  // They can smell somebody who cannot run.
  lure: (h, k) => { if (h.v[0] < 0) return null; const p = h.people.filter((q) => q.id !== h.v[0]).some((q) => dist(q, k) < 110); return p ? null : { x: BED.x + 12, y: BED.y + 34 }; },
  speed: (v, who) => (who >= 0 && who === v.v[0] ? 1.1 : 1),
  drift: (v, x, y, who) => { if (who < 0 || who !== v.v[0]) return null; const w = gustAt(v, x, y); return w ? { x: -w.x, y: -w.y } : null; },
  lights: (v) => [{ x: BED.x, y: BED.y, r: 165 }, ...LAMPS.map((l, i) => ({ x: l.x, y: l.y - 30, r: v.v[7 + i] > 0 ? 175 * clamp01(v.v[7 + i] / 3) : 46 })), ...v.everyone().filter((p) => p.id === v.v[0]).map((p) => ({ x: p.x, y: p.y, r: 150 })), ...(v.v[0] === v.mySlot && !v.v[2] && KEYS[v.v[1]] ? [{ ...KEYS[v.v[1]], r: 130 }] : [])],
  goal: (v) => (v.v[0] < 0 ? 'Somebody lie down and dream' : v.v[0] === v.mySlot ? (v.v[2] ? 'You have it. Take it home to bed' : 'You are asleep. Find the key only you can see') : v.v[11] < 0.45 ? 'They are at the bed! Get them OFF!' : v.v[6] < 90 ? 'Keep the night-lights lit, and guard the bed' : 'Guard the bed. They are still in it'),
  paint: (p) => {
    const { g, hi, air, v, t, ring, arrow, bar } = p, id = v.v[0], mine = id === v.mySlot, { x, y } = BED, hp = v.v[11];
    // A four-poster in the middle of the street, where the road used to be polite about it.
    g.fillStyle(0x080818, 0.4); g.fillEllipse(x, y + 44, 170, 38); g.fillStyle(0x181024, 1); g.fillRoundedRect(x - 60, y - 46, 120, 92, 10); g.fillStyle(0x8a5a3a, 1); g.fillRoundedRect(x - 56, y - 42, 112, 84, 8); g.fillStyle(0xf4f0fa, 1); g.fillRoundedRect(x - 50, y - 37, 100, 75, 7); g.fillStyle(0xffffff, 1); g.fillEllipse(x, y - 20, 76, 30); g.fillStyle(0xd8d0ec, 1); g.fillEllipse(x, y - 14, 60, 14);
    if (id >= 0) { const br = Math.sin(t * 1.4) * 2; g.fillStyle(0x181024, 1); g.fillCircle(x, y - 14, 20); g.fillStyle(0xe8b890, 1); g.fillCircle(x, y - 14, 17); g.lineStyle(3, 0x181024, 1); for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * 7, y - 14, 4, 0.2, Math.PI - 0.2); g.strokePath(); } g.fillStyle(0x7a5ad8, 1); g.fillTriangle(x - 17, y - 21, x + 17, y - 21, x + 24, y - 44); g.fillStyle(0xffffff, 1); g.fillCircle(x + 25, y - 44, 5.5); g.fillStyle(0x181024, 1); g.fillRoundedRect(x - 53, y - 2 - br, 106, 44 + br, 9); }
    { const q = id >= 0 ? -2 : 16; g.fillStyle(0x7a5ad8, 1); g.fillRoundedRect(x - 49, y + q, 98, 38 - q, 7); for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) if (y + q + 5 + j * 17 < y + 30) { g.fillStyle([0xe8a8c8, 0xf4e0a8, 0xa8d8c8, 0xb8b0f0][(i + j) % 4], 1); g.fillRect(x - 46 + i * 19, y + q + 4 + j * 17, 16, 14); } }
    for (const [dx, dy] of [[-56, -44], [56, -44], [-56, 42], [56, 42]]) { hi.fillStyle(0x181024, 1); hi.fillRoundedRect(x + dx - 6, y + dy - 34, 12, 40, 4); hi.fillStyle(0xb8804a, 1); hi.fillRoundedRect(x + dx - 4, y + dy - 32, 8, 36, 3); hi.fillStyle(0xffe0a0, 1); hi.fillCircle(x + dx, y + dy - 35, 6); }
    if (id < 0 && !v.st.dn) { ring(x, y + 30, 66, 0xffd070); arrow(x, y - 92 + Math.sin(t * 4) * 5, Math.PI / 2, 0xffd070); }
    if (id >= 0) { bar(x, y - 98, 92, hp, hp < 0.45 ? 0xff5a4a : 0x9a7aff); for (let i = 0; i < 3; i++) { const u = (t * 0.35 + i / 3) % 1; p.text(`z${i}`, x + 26 + u * 30, y - 46 - u * 46, 'z', 12 + Math.round(u * 8), '#e8dcff', Math.sin(u * Math.PI)); } }
    for (let i = 0; i < (v.st.n[1] || 6); i++) if (i < v.v[1]) dreamKey(g, x - 50 + i * 20, y + 62, 0.62, 1); else { g.fillStyle(0x181024, 0.6); g.fillCircle(x - 50 + i * 20, y + 62, 5); }
    LAMPS.forEach((l, i) => {
      const k = v.v[7 + i], on = k > 0; g.fillStyle(0x080818, 0.4); g.fillEllipse(l.x, l.y + 4, 40, 14); post(g, l.x, l.y, 40, 0x5a4a7a); hi.fillStyle(0x181024, 1); hi.fillRoundedRect(l.x - 15, l.y - 72, 30, 34, 10); hi.fillStyle(on ? 0xfff0b0 : 0x3a3458, 1); hi.fillCircle(l.x + (on ? 0 : 0), l.y - 55, 11); hi.fillStyle(on ? 0xffd45a : 0x5a5480, 1); hi.fillCircle(l.x, l.y - 55, 8); hi.fillStyle(on ? 0xfff0b0 : 0x3a3458, 1); hi.fillCircle(l.x + 4, l.y - 57, 7);
      if (on) { for (let q = 3; q > 0; q--) { air.fillStyle(0xffe08a, 0.05); air.fillCircle(l.x, l.y - 40, q * 34); } if (v.v[6] < 90) { g.lineStyle(3, 0xffe08a, 0.35 + 0.25 * clamp01(k / 5)); g.strokeEllipse(l.x, l.y, REACH * 2, REACH * 1.7); } bar(l.x, l.y - 84, 40, k / OIL, k < 5 ? 0xff9a5a : 0xffe08a); } else if (v.v[6] < 90 && !mine) { ring(l.x, l.y + 4, 32, 0xffd070); arrow(l.x, l.y - 98 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070); }
    });
    const k = KEYS[v.v[1]], me = id >= 0 ? v.everyone().find((q) => q.id === id) : undefined;
    if (k && id >= 0 && !v.v[2]) { const a = mine ? 1 : 0.28; dreamKey(air, k.x, k.y - 16 + Math.sin(t * 2.4) * 6, 1.25, a); if (mine) { ring(k.x, k.y + 8, 34, 0xd8a8ff); if (v.v[12] > 0) bar(k.x, k.y - 44, 54, v.v[12], 0xd8a8ff); arrow(k.x, k.y - 66 + Math.sin(t * 5) * 6, Math.PI / 2, 0xd8a8ff); } }
    if (me) { // Them, walking about in it.
      for (let i = 0; i < 8; i++) { const a = t * 1.5 + i * 0.785; hi.fillStyle(i % 2 ? 0xd8b8ff : 0xffffff, 0.75); hi.fillCircle(me.x + Math.cos(a) * 31, me.y + Math.sin(a) * 23, 2.6); } g.fillStyle(0xb88aff, 0.22); g.fillEllipse(me.x, me.y + 8, 78, 46); if (v.v[2]) dreamKey(air, me.x, me.y - 46, 0.9, 1);
      stroke(g, [{ x: x + 10, y }, { x: (x + me.x) / 2, y: (y + me.y) / 2 + Math.sin(t) * 24 }, { x: me.x, y: me.y }], 2.5, 0xd8b8ff, 0.35);
      if (mine && v.v[2]) { ring(x, y + 30, 66, 0xd8a8ff); arrow(x, y - 116 + Math.sin(t * 5) * 5, Math.PI / 2, 0xd8a8ff); }
    }
    if (mine) { for (let i = 0; i < 26; i++) { const q = (t * 0.05 + i * 0.137) % 1; air.fillStyle([0xd8b8ff, 0xffd8f0, 0xb8d8ff][i % 3], 0.5 * Math.sin(q * Math.PI)); air.fillCircle((i * 211) % 1200, 720 - q * 640, 3 + (i % 4)); } air.fillStyle(0x7a4ac8, 0.1); air.fillRect(-20, -20, 1240, 840); }
    if (v.v[6] < 90 && id >= 0 && v.v[6] <= 0) nightmare(hi, air, v.v[4], v.v[5], t, me);
  },
  onFx: (kind, [x, y]) => (kind === 'grab' ? { ms: 600, paint: ({ hi }, k) => { spray(hi, x, y, k, 90, 14, 0x3a1a5a); puffs(hi, x, y, k, 60, 8, 0x2a1040); } } : { ms: 800, paint: ({ hi }, k) => { puffs(hi, x, y - 10, k, kind === 'doze' ? 110 : 56, 12, kind === 'lit' ? 0xffe08a : 0xd8b8ff); } }),
};
function wake(h: { v: number[]; say(s: string): void; fx(k: string, ...n: number[]): void }, why: string): void { h.v[0] = -1; h.v[2] = 0; h.v[11] = 1; h.fx('doze', BED.x, BED.y); h.say(why); }
function dreamKey(g: G, x: number, y: number, s: number, a: number): void { g.fillStyle(0xd8a8ff, 0.16 * a); g.fillCircle(x, y, 30 * s); for (const [w, c] of [[9, 0x1a1030], [5, 0xffe8a8]] as const) { g.lineStyle(w * s, c, a); g.strokeCircle(x - 11 * s, y, 8 * s); g.lineBetween(x - 3 * s, y, x + 20 * s, y); g.lineBetween(x + 18 * s, y, x + 18 * s, y + 9 * s); g.lineBetween(x + 10 * s, y, x + 10 * s, y + 7 * s); } }
/** The thing at the bottom of the bed: a round black head, too many hands, and it is smiling. */
function nightmare(g: G, air: G, x: number, y: number, t: number, prey?: Pt): void {
  const a = prey ? Math.atan2(prey.y - y, prey.x - x) : 0; for (let i = 4; i > 0; i--) { air.fillStyle(0x1a0a2c, 0.12); air.fillCircle(x, y, 26 + i * 14 + Math.sin(t * 4 + i) * 4); }
  for (let i = 0; i < 6; i++) { const q = a + (i - 2.5) * 0.52, l = 62 + Math.sin(t * 6 + i * 1.7) * 14, hx = x + Math.cos(q) * l, hy = y + Math.sin(q) * l; stroke(g, [{ x, y }, { x: x + Math.cos(q + 0.4) * l * 0.55, y: y + Math.sin(q + 0.4) * l * 0.55 }, { x: hx, y: hy }], 9, 0x160a24); g.fillStyle(0x160a24, 1); g.fillCircle(hx, hy, 11); g.fillStyle(0x4a2a6a, 1); g.fillCircle(hx, hy, 8); for (let n = -1; n <= 1; n++) { g.fillStyle(0xe8dcff, 1); g.fillTriangle(hx + Math.cos(q + n * 0.6) * 8 - 2, hy + Math.sin(q + n * 0.6) * 8, hx + Math.cos(q + n * 0.6) * 8 + 2, hy + Math.sin(q + n * 0.6) * 8, hx + Math.cos(q + n * 0.6) * 17, hy + Math.sin(q + n * 0.6) * 17); } }
  g.fillStyle(0x0c0416, 1); g.fillCircle(x, y, 33); g.fillStyle(0x2c1644, 1); g.fillCircle(x, y, 29); g.fillStyle(0x4a2a6a, 0.8); g.fillEllipse(x - 8, y - 14, 30, 16);
  for (const s of [-1, 1]) { g.fillStyle(0xffffff, 1); g.fillCircle(x + s * 11, y - 5, 9); g.fillStyle(0xe03a5a, 1); g.fillCircle(x + s * 11 + Math.cos(a) * 3.5, y - 5 + Math.sin(a) * 3.5, 4.2); g.fillStyle(0x0c0416, 1); g.fillCircle(x + s * 11 + Math.cos(a) * 3.5, y - 5 + Math.sin(a) * 3.5, 2); }
  g.fillStyle(0x0c0416, 1); g.slice(x, y + 8, 17, 0.1, Math.PI - 0.1); g.fillPath(); for (let i = -2; i <= 2; i++) { g.fillStyle(0xffffff, 1); g.fillTriangle(x + i * 6 - 3, y + 9, x + i * 6 + 3, y + 9, x + i * 6, y + 16); }
}
