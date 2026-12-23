import { mixC, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, isleHusk, type Host, type Job, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_GROUND, type Pt } from '../../JourneyTypes';
import { fillPts, handWheel, post, rope, spray, wobble } from '../kit';
import { GOLD, INK, bell, orb, pipe, poly, quaver, ripples } from './art';
import { cry } from './din';
import { round2 } from './ways';
import { nearFirst } from './organ';

// ── 9. The band plays on ─────────────────────────────────────────────

/** The orchestrion on the bandstand, and four barricades that want nailing up. */
const CRANK: Pt = { x: 600, y: 462 }, HULKS: Pt[] = [{ x: 250, y: 262 }, { x: 940, y: 262 }, { x: 250, y: 570 }, { x: 930, y: 560 }];
const boards = (h: { party: number }): number => (h.party === 1 ? 3 : 4);
const NAILS = 12;
/** How many this party was asked for: guests can read it too. */
const asked = (v: View): number => v.st.n[1] || 4;
const songOf = (v: View): { loud: number; bar: number } => (v.v[7] ? { loud: 4.6, bar: 8.6 } : { loud: 6.2, bar: 10 });
/** Is it in one of the loud bits? And how long until that changes. */
function song(v: View): { loud: boolean; left: number; k: number } { const s = songOf(v), q = v.v[1] % s.bar; return q < s.loud ? { loud: true, left: s.loud - q, k: q / s.loud } : { loud: false, left: s.bar - q, k: (q - s.loud) / (s.bar - s.loud) }; }
const playing = (v: View): boolean => v.v[0] > 0;
/** v: 0 how wound up it is 0–1, 1 how far into the tune (s), 2–5 each barricade 0–1, 6 the last nail was heard (s), 7 has it started skipping. */
export const band: Script = {
  name: 'hammer in the loud bits',
  begin: (h) => { h.v.push(0.25, 0, 0, 0, 0, 0, 0, 0); h.tally(0, boards(h)); },
  tick: (h) => {
    const v = h.v, n = boards(h), was = playing(h) && song(h).loud;
    v[0] = Math.max(0, v[0] - h.dt / (h.party === 1 ? 30 : 19)); v[6] = Math.max(0, v[6] - h.dt);
    if (v[0] > 0) { v[1] += h.dt; const s = song(h); if (s.loud && !was) { h.sfx('drum-hit', 0.9); h.fx('brass', 600, 384); } if (!s.loud && was) h.sfx('hush', 0.7); if (s.loud && h.rnd() < h.dt * 3.2) h.sfx(['drum-hit', 'piano-key', 'clang'][Math.floor(h.rnd() * 3)], 0.4); }
    const up = [0, 1, 2, 3].slice(0, n).filter((i) => v[2 + i] >= 1).length; h.tally(up, n); h.progress(v.slice(2, 2 + n).reduce((a, b) => a + b, 0) / n);
    if (!v[7] && up >= 2) { v[7] = 1; v[1] = 0; h.sfx('glitch', 0.6); h.say('It has started skipping. The loud bits are SHORT now. Listen for it.', 'Patter'); h.summon(isleHusk('sound', 'oompah')); h.summon(isleHusk('sound', 'shusher')); }
    if (up >= n) h.done();
  },
  focus: (v, _who, see) => {
    see(9, CRANK.x, CRANK.y, 'Wind the orchestrion', v.v[0], 70);
    for (let i = 0; i < asked(v); i++) if (v.v[2 + i] < 1) see(i, HULKS[i].x, HULKS[i].y, playing(v) && song(v).loud ? 'Hammer!' : 'WAIT for the loud bit', v.v[2 + i], 70);
  },
  use: (h, k, p) => {
    const v = h.v;
    if (k === 9) { v[0] = Math.min(1, v[0] + (h.dt / 3.6) * p.rate); if (h.rnd() < h.dt * 3) h.sfx('gear-turn', 0.35); return; }
    const loud = playing(h) && song(h).loud;
    if (p.bot && (!loud || song(h).left < 0.25)) return;
    const q = Math.floor(v[2 + k] * NAILS); v[2 + k] = Math.min(1, v[2 + k] + (h.dt / (h.party === 1 ? 7 : 11)) * p.rate);
    if (Math.floor(v[2 + k] * NAILS) !== q) { h.sfx('hammer-forge', loud ? 0.45 : 0.9); h.fx('nail', HULKS[k].x, HULKS[k].y); }
    // In the quiet, everybody hears it.
    if (!loud) { cry(h, HULKS[k].x, HULKS[k].y, 2.6, h.dt * 0.16); if (v[6] <= 0) h.fx('heard', HULKS[k].x, HULKS[k].y); v[6] = 0.8; }
    if (v[2 + k] >= 1) { h.shards(1); h.sfx('craft-complete', 0.7); }
  },
  jobs: (h, p) => {
    const v = h.v, loud = playing(h) && song(h).loud, out: Job[] = [], wind: Job = { key: 'wind', x: CRANK.x, y: CRANK.y + 14, work: true }, winding = dist(p, CRANK) < 66 && p.hold && v[0] < 0.94;
    if (winding || v[0] < (h.party === 1 ? 0.2 : 0.35)) out.push(wind);
    const left = Array.from({ length: boards(h) }, (_, i) => i).filter((i) => v[2 + i] < 1);
    out.push(...nearFirst(p, left.map((i): Job => ({ key: `nail${i}`, x: HULKS[i].x, y: HULKS[i].y + 26, work: loud && song(h).left > 0.3, many: true }))));
    return out;
  },
  crew: 3,
  anchor: () => ({ x: 600, y: 530, r: 190 }),
  // A loud band is better than a quiet person, if you are the sort who follows a noise.
  lure: (h, k) => (playing(h) && song(h).loud && (h.isle[4] ?? 0) <= 0 && k.netId % 3 !== 0 && !h.nearest(k.x, k.y, 95) ? { x: 600 + ((k.netId * 47) % 220) - 110, y: 300 + ((k.netId * 31) % 40) } : null),
  goal: (v) => (!playing(v) ? 'It has run down. Wind it up!' : song(v).loud ? 'LOUD BIT! Hammer!' : 'Quiet bit. Hammers DOWN'),
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const on = playing(v), s = song(v), loud = on && s.loud, beat = loud ? Math.abs(Math.sin(t * 7)) : on ? Math.abs(Math.sin(t * 3)) * 0.3 : 0;
    orchestrion(air, 600, 376, t, on ? (loud ? 1 : 0.35) : 0, beat);
    handWheel(hi, CRANK.x, CRANK.y - 18, 19, on ? v.v[0] * -40 : 0, 0xd8a03a); ring(CRANK.x, CRANK.y + 12, 40, v.v[0] < 0.35 ? 0xffd070 : 0x8a8a98); if (v.v[0] < 0.35) arrow(CRANK.x, CRANK.y - 62 + Math.sin(t * 6) * 6, Math.PI / 2, 0xffd070); bar(CRANK.x, CRANK.y + 38, 70, v.v[0], v.v[0] < 0.25 ? 0xff6a4a : 0xffd070);
    if (loud) for (let i = 0; i < 9; i++) { const u = (t * 0.5 + i / 9) % 1, a = i * 2.4; quaver(air, 600 + Math.cos(a) * (60 + u * 190), 360 + Math.sin(a) * (40 + u * 130), 1.2, [0xffd070, 0xff8a6a, 0x8ad8ff][i % 3], (1 - u) * 0.9); }
    for (let i = 0; i < asked(v); i++) {
      const q = HULKS[i], k = v.v[2 + i]; hulk(g, q, k, i); if (k >= 1) continue;
      ring(q.x, q.y + 26, 42, loud ? 0x8affb0 : 0xff6a5a); if (loud) arrow(q.x, q.y - 74 + Math.sin(t * 9) * 7, Math.PI / 2, 0x8affb0); else shh(air, q.x, q.y - 66, t); if (k > 0) bar(q.x, q.y + 54, 64, k, 0xffd070);
    }
    // The tune, on paper: brass for the loud bits, blank for the quiet.
    const y = 585, S = songOf(v), pos = v.v[1] % S.bar, scale = 20; air.fillStyle(INK, 0.92); air.fillRoundedRect(424, y - 16, 352, 32, 7); air.fillStyle(0xf4ead2, 1); air.fillRoundedRect(428, y - 12, 344, 24, 5);
    for (let n = -1; n < 3; n++) { const a = Math.max(430, 490 + (n * S.bar - pos) * scale), b = Math.min(770, 490 + (n * S.bar + S.loud - pos) * scale); if (b > a) { air.fillStyle(0xe8823a, on ? 1 : 0.4); air.fillRect(a, y - 10, b - a, 20); air.fillStyle(0xffc878, on ? 1 : 0.4); air.fillRect(a, y - 8, b - a, 4); } }
    air.fillStyle(0xc8242e, 1); air.fillRect(488, y - 18, 4, 36); air.fillTriangle(482, y - 24, 498, y - 24, 490, y - 15);
  },
  onFx: (kind, [x, y]) => kind === 'nail' ? { ms: 300, paint: ({ hi }, k) => spray(hi, x, y - 10, k, 36, 7, 0xffd878) } : { ms: 700, paint: ({ air }, k) => { const c = kind === 'heard' ? 0xff5a4a : 0xffd070; for (let i = 0; i < 3; i++) { const q = clamp01(k * 1.4 - i * 0.16); air.lineStyle(7 * (1 - q), c, 1 - q); air.strokeEllipse(x, y, 420 * q, 280 * q); } } },
};
/** A finger on the lips. */
function shh(g: G, x: number, y: number, t: number): void { const d = Math.sin(t * 3) * 2; g.fillStyle(INK, 0.95); g.fillCircle(x, y + d, 19); g.fillStyle(0xff8a7a, 1); g.fillCircle(x, y + d, 16); g.fillStyle(INK, 1); g.fillCircle(x - 5.5, y - 4 + d, 2.2); g.fillCircle(x + 5.5, y - 4 + d, 2.2); g.fillEllipse(x, y + 6 + d, 9, 4); g.fillStyle(INK, 1); g.fillRoundedRect(x - 4, y + d, 8, 21, 4); g.fillStyle(0xffe0c8, 1); g.fillRoundedRect(x - 2.4, y + 1.6 + d, 4.8, 18, 2.4); }
function hulk(g: G, q: Pt, k: number, i: number): void {
  const { x, y } = q; g.fillStyle(0x0a0a14, 0.35); g.fillEllipse(x, y + 16, 170, 30); for (const s of [-1, 1]) post(g, x + s * 64, y + 12, 54, 0x5a4030);
  // Whatever was to hand: a piano lid, somebody's door, half a double bass.
  const all = Math.ceil(k * 6), c = [0x9a6c42, 0x7a4a5a, 0x4a6a7a, 0xa8824a, 0x6a4a34, 0x8a5a3a]; for (let n = 0; n < 6; n++) { const yy = y + 4 - n * 9, tilt = ((n * 37 + i * 13) % 9) - 4; if (n >= all) { g.lineStyle(2, 0xf4ead2, 0.25); g.strokeRect(x - 66, yy - 4, 132, 8); continue; } poly(g, [[x - 76, yy - 6 + tilt], [x + 76, yy - 6 - tilt], [x + 76, yy + 6 - tilt], [x - 76, yy + 6 + tilt]], INK); poly(g, [[x - 73, yy - 4 + tilt], [x + 73, yy - 4 - tilt], [x + 73, yy + 4 - tilt], [x - 73, yy + 4 + tilt]], c[(n + i) % 6]); poly(g, [[x - 73, yy - 4 + tilt], [x + 73, yy - 4 - tilt], [x + 73, yy - 2 - tilt], [x - 73, yy - 2 + tilt]], mixC(c[(n + i) % 6], 0xffffff, 0.3)); for (const s of [-1, 1]) { g.fillStyle(0xd8dce4, 1); g.fillCircle(x + s * 62, yy - s * tilt * 0.8, 2.2); } }
}
/** Pipes, a drum, two small brass people with trumpets, and a very worn roll of paper. */
function orchestrion(g: G, x: number, y: number, t: number, on: number, beat: number): void {
  const j = on > 0.9 ? Math.sin(t * 40) * 1.2 : 0; x += j; g.fillStyle(INK, 1); g.fillRoundedRect(x - 88, y - 62, 176, 104, 12); g.fillStyle(0x7a2a3a, 1); g.fillRoundedRect(x - 84, y - 58, 168, 96, 10); g.fillStyle(0xa84a52, 1); g.fillRoundedRect(x - 80, y - 54, 160, 8, 4); g.lineStyle(3, GOLD, 1); g.strokeRoundedRect(x - 77, y - 42, 154, 74, 8);
  for (let i = 0; i < 9; i++) { const h = 24 + Math.sin((i / 8) * Math.PI) * 26, lift = on ? Math.max(0, Math.sin(t * 9 + i * 1.7)) * 5 * on : 0; pipe(g, x - 64 + i * 16, y - 56 - lift, 12, h, [0xe0b84a, 0xc89a3a][i % 2]); }
  g.fillStyle(INK, 1); g.fillCircle(x, y - 4, 29 + beat * 3); g.fillStyle(0xf4ead8, 1); g.fillCircle(x, y - 4, 24 + beat * 3); g.fillStyle(0xb83244, 1); g.fillCircle(x, y - 4, 9); g.fillStyle(0xffffff, 0.7); g.fillEllipse(x - 8, y - 14, 14, 6); for (const s of [-1, 1]) { const a = beat * 0.9; g.lineStyle(5, INK, 1); g.lineBetween(x + s * 42, y + 6, x + s * (20 - a * 6), y - 22 + a * 16); g.lineStyle(2.6, 0xd8b078, 1); g.lineBetween(x + s * 42, y + 6, x + s * (20 - a * 6), y - 22 + a * 16); g.fillStyle(0xf4e8d8, 1); g.fillCircle(x + s * (20 - a * 6), y - 22 + a * 16, 4.5); }
  for (const s of [-1, 1]) { const px = x + s * 58, py = y + 8 - beat * 4; orb(g, px, py, 11, 0xe0b04a, t * 5, [{ x: px + s * 14, y: py - 3 }, { x: px + s * 9, y: py + 2 }], 0xb83244); g.lineStyle(6, INK, 1); g.lineBetween(px + s * 9, py - 3, px + s * 27, py - 8 - beat * 5); g.lineStyle(3.4, 0xffe08a, 1); g.lineBetween(px + s * 9, py - 3, px + s * 27, py - 8 - beat * 5); g.fillStyle(0xffe08a, 1); g.fillEllipse(px + s * 28, py - 8 - beat * 5, 6, 14); }
}

// ── 10. The pied horn ────────────────────────────────────────────────

const PIT = { x: 545, y: 290, rx: 128, ry: 76 }, PIT2 = { x: 800, y: 420, rx: 100, ry: 62 }, STAND: Pt = { x: 420, y: 566 };
const many = (h: { party: number }): number => [16, 16, 28, 32, 36][h.party];
type Hole = { x: number; y: number; rx: number; ry: number };
const within = (q: Hole, x: number, y: number, k = 1): boolean => ((x - q.x) / (q.rx * k)) ** 2 + ((y - q.y) / (q.ry * k)) ** 2 < 1;
const pitsOf = (v: View): Hole[] => (v.v[3] > 0 ? [PIT2] : [PIT]);
const bearerOf = (v: View): { id: number; x: number; y: number } | null => { const q = v.th[0]; return q && q[2] === T_CARRIED ? { id: Math.floor(q[3] / 1000), x: q[0], y: q[1] } : null; };
/** Whose lungs are whose: players from the front, bots (who count from ten) from the back. */
const lung = (id: number): number => 4 + (id >= 10 ? 13 - id : id);
/** v: 0 fallen in, 1 blowing (s), 2 the second pit's warning (s), 3 is the second one open, 4–7 each player's breath 0–1, 8 which side the bearer stands (radians), 9 until more of them hear it (s). th[0]: the horn. */
export const horn: Script = {
  name: 'the pied horn',
  begin: (h) => { h.v.push(0, 0, 0, 0, 1, 1, 1, 1, 1.57, 0); h.th.push([STAND.x, STAND.y, T_GROUND, 0]); h.tally(0, many(h)); for (let i = 0; i < (h.party === 1 ? 2 : 4); i++) h.summon(null); },
  tick: (h) => {
    const v = h.v, was = v[1]; v[1] = Math.max(0, v[1] - h.dt); const b = bearerOf(h);
    for (let i = 0; i < 4; i++) if (!(v[1] > 0 && b && lung(b.id) === 4 + i)) v[4 + i] = Math.min(1, v[4 + i] + h.dt / (h.party === 1 ? 4 : 9));
    if (v[1] > 0 && was <= 0.01) h.sfx('train-horn', 0.8);
    if (v[1] > 0 && b) { cry(h, b.x, b.y, 2.2); if (h.rnd() < h.dt * 1.1) h.sfx('train-horn', 0.35); }
    for (const q of pitsOf(h)) for (const k of [...h.husks]) if (!k.variant.isBoss && within(q, k.x, k.y, 0.84)) {
      v[0]++; h.tally(v[0], many(h)); h.fx('fall', k.x, k.y, q.x, q.y); h.sfx('whoosh', 0.5); if (v[0] % 4 === 0) h.sfx('piano-crash', 0.5); h.shards(1); k.takeForeignDamage(k.maxHp * 4);
    }
    // An empty parade ground is no use to anybody: blow, and more of them come up to see.
    v[9] -= h.dt * (v[1] > 0 ? 1 : 0.4); if (v[9] <= 0) { v[9] = h.party === 1 ? 2.4 : 2; if (h.husks.length < (h.party === 1 ? 2 : 5)) h.summon(null); }
    h.progress(v[0] / many(h));
    if (v[0] >= many(h)) { h.done(); return; }
    if (!v[3] && v[2] <= 0 && v[0] >= many(h) / 2) { v[2] = 3; h.say('The pit is FULL. Mind out, the other one is going!'); h.sfx('quake', 0.8); }
    if (v[2] > 0) { v[2] -= h.dt; if (v[2] <= 0) { v[3] = 1; h.sfx('explosion-medium', 0.8); h.fx('cave', PIT2.x, PIT2.y); h.summon(isleHusk('sound', 'oompah')); for (const p of h.people) if (within(PIT2, p.x, p.y, 1.1)) { const d = dist(p, PIT2) || 1; h.shove(p.id, ((p.x - PIT2.x) / d) * 600 + 40, ((p.y - PIT2.y) / d) * 600); } } }
  },
  focus: (v, who, see) => {
    const q = v.th[0]; if (!q) return;
    if (v.carrying(who) === 0) { const me = v.whereIs(who); if (me) see(1, me.x, me.y, v.v[lung(who)] < 0.08 ? 'Out of puff' : 'BLOW', v.v[lung(who)]); return; }
    if (q[2] === T_GROUND) see(0, q[0], q[1], 'Pick up the horn', 0, 66); else if (q[2] === T_CARRIED && !!bearerOf(v) && v.v[lung(who)] > v.v[lung(bearerOf(v)!.id)] + 0.2) see(2, q[0], q[1], 'Take the horn. You have the breath', 0, 54);
  },
  use: (h, k, p) => {
    const v = h.v;
    if (k === 0) h.take(0, p.id);
    else if (k === 2) { if (!(p.tap || p.bot) || v[lung(p.id)] < 0.5) return; const b = bearerOf(h); if (!b || (h.people.find((o) => o.id === b.id)?.hold && v[lung(b.id)] > 0.12)) return; h.drop(0); h.take(0, p.id); h.sfx('ui-equip', 0.6); } else if (h.carrying(p.id) === 0) {
      // Seven seconds to a lungful. Once it is gone, it wants a moment.
      if (v[lung(p.id)] <= 0.02 || (v[1] <= 0 && v[lung(p.id)] < 0.16)) return; v[1] = 0.25; v[lung(p.id)] = Math.max(0, v[lung(p.id)] - h.dt / (h.party === 1 ? 10 : 7));
    }
  },
  jobs: (h, p) => {
    const v = h.v, q = h.th[0], holes = pitsOf(h), go = (to: Pt, more: Partial<Job> & { key: string }): Job => { const w = round2(p, to, holes); return { ...w, ...more, work: more.work && w.x === to.x && w.y === to.y }; };
    if (q[2] === T_GROUND) return [go({ x: q[0], y: q[1] + 10 }, { key: 'horn', work: true })];
    if (h.carrying(p.id) === 0) {
      const s = bearing(h), at = dist(p, s) < 60; const w = round2(p, s, holes);
      return [at ? { key: 'blow', x: p.x, y: p.y, work: v[1] > 0 ? v[lung(p.id)] > 0.03 : v[lung(p.id)] > 0.45, near: 60 } : { key: 'blow', ...w, near: 24 }];
    }
    // Stand by with a full chest.
    const b = bearerOf(h)!; return v[lung(b.id)] < 0.3 && v[lung(p.id)] > 0.6 && p.bot ? [go({ x: b.x + (p.x < b.x ? -26 : 26), y: b.y }, { key: 'swap', work: true, near: 44 })] : [];
  },
  crew: 2,
  anchor: (h) => { const s = bearing(h); return { x: s.x, y: s.y, r: 80 }; },
  // Whatever it is saying, they want to hear the end of it.
  lureAll: true,
  lure: (h, k) => { const b = bearerOf(h); return b && h.v[1] > 0 && !deaf(k) ? { x: b.x, y: b.y } : null; },
  drift: (v, x, y, who) => { const b = bearerOf(v); if (who >= 0 || !b || v.v[1] <= 0) return null; const d = dist(b, { x, y }) || 1; if (d < 74) return { x: (x - b.x) / d * 70, y: (y - b.y) / d * 70 }; const hole = pitsOf(v)[0]; return within(hole, x, y, 1.5) ? { x: (hole.x - x) * 1.1, y: (hole.y - y) * 1.1 } : { x: ((b.x - x) / d) * 45, y: ((b.y - y) / d) * 45 }; },
  harm: (v, x, y) => (pitsOf(v).some((q) => within(q, x, y, 0.86)) ? 14 : 0),
  danger: (v, x, y) => pitsOf(v).some((q) => within(q, x, y, 1.1)) || (v.v[2] > 0 && within(PIT2, x, y, 1.15)),
  speed: (v, who, x, y) => (who >= 0 && v.carrying(who) === 0 ? (v.v[1] > 0 ? 0.6 : 0.85) : who >= 0 && pitsOf(v).some((q) => within(q, x, y, 0.86)) ? 0.55 : 1),
  goal: (v) => { const b = bearerOf(v); return !b ? 'Pick up the horn' : b.id === v.mySlot ? (v.v[lung(b.id)] < 0.1 ? 'Out of puff. Breathe, or pass it on' : 'Put the pit between you and them, and BLOW') : v.v[lung(b.id)] < 0.3 ? 'They are out of puff. Take the horn!' : null; },
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    orchestraPit(g, PIT, t, v.v[3] > 0 ? 1 : clamp01(v.v[0] / (asked(v) / 2)) * 0.6); if (v.v[3] > 0) orchestraPit(g, PIT2, t, clamp01((v.v[0] - asked(v) / 2) / (asked(v) / 2)) * 0.6);
    else if (v.v[2] > 0) { g.lineStyle(6, 0xff6a4a, 0.6 + 0.4 * Math.sin(t * 14)); g.strokeEllipse(PIT2.x, PIT2.y, PIT2.rx * 2, PIT2.ry * 2); for (let i = 0; i < 9; i++) { const a = i * 0.7; g.lineStyle(4, INK, 0.8); g.lineBetween(PIT2.x + Math.cos(a) * 12, PIT2.y + Math.sin(a) * 8, PIT2.x + Math.cos(a + 0.2) * PIT2.rx * 0.8, PIT2.y + Math.sin(a + 0.2) * PIT2.ry * 0.8); } }
    const q = v.th[0]; if (!q) return; const b = bearerOf(v), blow = v.v[1] > 0 && !!b;
    if (!b) { fillPts(g, wobble(q[0], q[1] + 8, 38, 16, 0, 1, 0.05), INK, 1); fillPts(g, wobble(q[0], q[1] + 7, 34, 13, 0, 1, 0.05), 0xb83244, 1); greatHorn(hi, q[0], q[1] - 6, -0.3, 1); ring(q[0], q[1] + 8, 42, 0xffd070); arrow(q[0], q[1] - 58 + Math.sin(t * 5) * 6, Math.PI / 2, 0xffd070); return; }
    const hole = pitsOf(v)[0], a = Math.atan2(hole.y - b.y, hole.x - b.x); greatHorn(hi, b.x + Math.cos(a) * 16, b.y - 12 + Math.sin(a) * 10, a, 1 + (blow ? Math.sin(t * 22) * 0.05 : 0));
    const puff = v.v[lung(b.id)]; bar(b.x, b.y - 46, 56, puff, puff < 0.3 ? 0xff6a4a : 0x9ae0ff); if (blow) { for (let i = 0; i < 6; i++) { const u = (t * 0.9 + i / 6) % 1, w = 0.34; air.lineStyle(7 * (1 - u) + 1, 0xffd070, 1 - u); air.beginPath(); air.arc(b.x, b.y - 10, 40 + u * 420, a - w, a + w); air.strokePath(); } for (const k of v.husks) if (!deaf(k)) quaver(air, k.x + 10, k.y - 34 + Math.sin(t * 6 + k.x) * 4, 0.9, 0xffd070); } else ripples(air, b.x, b.y, t, 0.2, 0x9ae0ff, 24);
    if (!blow && v.carrying(v.mySlot) !== 0 && puff < 0.3) { ring(b.x, b.y + 6, 44, 0xffd070); arrow(b.x, b.y - 78 + Math.sin(t * 7) * 6, Math.PI / 2, 0xffd070); }
  },
  onFx: (kind, [x, y, px, py]) => kind === 'fall' ? { ms: 700, paint: ({ hi }, k) => { const c = { x: x + (px - x) * k, y: y + (py - y) * k + k * 24 }; hi.fillStyle(INK, 1 - k * 0.6); hi.fillCircle(c.x, c.y, 17 * (1 - k * 0.8)); hi.fillStyle(0xf4e8e0, 1 - k * 0.5); hi.fillRoundedRect(c.x - 15 * (1 - k), c.y - 5 * (1 - k), 30 * (1 - k), 8 * (1 - k), 3); for (let i = 0; i < 4; i++) quaver(hi, px + (i - 1.5) * 34, py - k * 80, 1, 0xffd070, 1 - k); } } : { ms: 800, paint: ({ hi }, k) => spray(hi, x, y, k, kind === 'cave' ? 170 : 90, 18, 0xc8b49a) },
};
/** The usher is stone deaf, and proud of it. */
const deaf = (k: { variant: { id: string } }): boolean => k.variant.id === isleHusk('sound', 'shusher');
/** The side of the pit across from most of them, held on to until it is properly wrong. */
function bearing(h: Host): Pt {
  const q = pitsOf(h)[0], v = h.v, ks = h.husks.filter((k) => !deaf(k));
  if (ks.length) { let x = 0, y = 0; for (const k of ks) { x += k.x - q.x; y += (k.y - q.y) * 1.4; } const to = Math.atan2(-y, -x), off = Math.abs(((to - v[8] + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (off > 1.25 && h.v[1] <= 0) v[8] = to; }
  return { x: Math.max(90, Math.min(1010, q.x + Math.cos(v[8]) * (q.rx + 78))), y: Math.max(130, Math.min(600, q.y + Math.sin(v[8]) * (q.ry + 72))) };
}
function greatHorn(g: G, x: number, y: number, a: number, s: number): void {
  const at = (fx: number, fy: number): [number, number] => [x + (Math.cos(a) * fx - Math.sin(a) * fy) * s, y + (Math.sin(a) * fx + Math.cos(a) * fy) * s];
  poly(g, [at(-18, -4), at(28, -9), at(52, -25), at(52, 25), at(28, 9), at(-18, 4)], INK); poly(g, [at(-15, -2), at(28, -6), at(48, -20), at(48, 20), at(28, 6), at(-15, 2)], 0xe0a83a); poly(g, [at(-15, -2), at(28, -6), at(48, -20), at(48, -11), at(28, -3)], 0xfff0b0); const m = at(49, 0); g.fillStyle(INK, 1); g.fillCircle(m[0], m[1], 14 * s); g.fillStyle(0x7a4418, 1); g.fillCircle(m[0], m[1], 10 * s); const c = at(8, 12); g.lineStyle(5, INK, 1); g.strokeCircle(c[0], c[1], 10 * s); g.lineStyle(2.6, 0xe0a83a, 1); g.strokeCircle(c[0], c[1], 10 * s);
}
function orchestraPit(g: G, q: Hole, t: number, full: number): void {
  fillPts(g, wobble(q.x, q.y, q.rx * 1.1, q.ry * 1.14, 0, q.x, 0.04), 0x5a4a48, 1); g.fillStyle(INK, 1); g.fillEllipse(q.x, q.y, q.rx * 2.04, q.ry * 2.04); g.fillStyle(0x3a2230, 1); g.fillEllipse(q.x, q.y + 5, q.rx * 1.92, q.ry * 1.86); g.fillStyle(0x140a14, 1); g.fillEllipse(q.x, q.y + 12, q.rx * 1.74, q.ry * 1.6);
  // Music stands, a harp, and a great many hands.
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4, x = q.x + Math.cos(a) * q.rx * 0.5, y = q.y + 14 + Math.sin(a) * q.ry * 0.44; g.lineStyle(3, 0x4a3a4a, 1); g.lineBetween(x, y, x, y + 14); poly(g, [[x - 11, y - 9], [x + 11, y - 9], [x + 9, y + 2], [x - 9, y + 2]], 0x6a5a62); poly(g, [[x - 8, y - 8], [x + 8, y - 8], [x + 7, y - 1], [x - 7, y - 1]], 0xc8bca8); }
  for (let i = 0; i < Math.round(full * 14); i++) { const a = i * 2.4, r = Math.sqrt((i + 1) / 15), x = q.x + Math.cos(a) * q.rx * 0.78 * r, y = q.y + 10 + Math.sin(a) * q.ry * 0.68 * r - full * 6, w = Math.sin(t * 4 + i) * 4; g.fillStyle(INK, 1); g.fillCircle(x, y, 14); g.fillStyle([0x7a8a78, 0x8a7a88, 0x6a7a8a][i % 3], 1); g.fillCircle(x, y, 11.5); g.fillStyle(0xf0e8e4, 1); g.fillRoundedRect(x - 11, y - 4, 22, 6, 3); g.fillStyle(INK, 1); g.fillCircle(x + 12, y - 12 + w, 5.4); g.fillStyle(0x9aa898, 1); g.fillCircle(x + 12, y - 12 + w, 3.8); }
}

// ── 11. Eight tolls ──────────────────────────────────────────────────

const PULLS: Pt[] = [{ x: 548, y: 398 }, { x: 652, y: 398 }], TOLLS = 8, GANG: Pt = { x: 340, y: 660 };
/** Things on the quay that will not shut up, and what one does about each. */
const NOISY: (Pt & { say: string })[] = [{ x: 180, y: 300, say: 'Stuff the ferry horn with a coat' }, { x: 1000, y: 260, say: 'Catch hold of the shutter' }, { x: 900, y: 385, say: 'Put a blanket over the geese' }, { x: 200, y: 500, say: 'Lash down the loose chain' }];
const LISTEN = 4.6;
/** v: 0 tolls rung, 1 this pull 0–1, 2,3 each rope pulled (s), 4 listening (s), 5 the bell still swinging (s), 6 how sound the rope is 0–1, 7 what is making a row (−1 nothing), 8 muffling it 0–1, 9 how near the ship is 0–1, 10 the ship is in: until everybody can board (s), 11 too loud just now, 12 only one of us. */
export const carillon: Script = {
  name: 'eight tolls, and a silence after each', finale: true,
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 0, 1, -1, 0, 0, 0, 0, h.party === 1 ? 1 : 0); h.tally(0, TOLLS); },
  tick: (h) => {
    const v = h.v, alone = h.party === 1;
    v[2] = Math.max(0, v[2] - h.dt); v[3] = Math.max(0, v[3] - h.dt); v[5] = Math.max(0, v[5] - h.dt); v[9] += Math.min(h.dt * 0.03, Math.max(-h.dt * 0.03, v[0] / TOLLS - v[9]));
    // The dead lean on the ropes, given time.
    const at = h.husks.filter((k) => dist(k, { x: 600, y: 396 }) < 84).length; v[6] = clamp01(v[6] + h.dt * (at ? -0.0085 * Math.min(4, at) * (alone ? 0.6 : 1) : 0.012));
    if (v[6] <= 0) { h.sfx('snap-back', 1); h.lose('The bell rope is in ribbons, and the ship has gone about.'); return; }
    if (v[10]) { h.progress(1); v[10] = Math.max(0.01, v[10] - h.dt); h.timer(v[10]); if (v[10] <= 0.01) h.done(); return; }
    h.progress((v[0] + (v[4] > 0 ? 1 - v[4] / LISTEN : 0)) / (TOLLS + 1));
    if (v[4] > 0) {
      const row = v[7] >= 0, quiet = (h.isle[3] ?? 0) < 0.75 && !row; v[11] = quiet ? 0 : 1;
      if (row && h.rnd() < h.dt * 1.4) { cry(h, NOISY[v[7]].x, NOISY[v[7]].y, 1.6, 0.02); h.sfx(['train-horn', 'clang', 'screech', 'chain'][v[7]], 0.4); }
      v[4] -= h.dt * (quiet ? 1 : row ? 0 : 0.34);
      if (v[4] > 0) return;
      v[4] = 0; v[11] = 0; h.sfx('train-horn', 0.45); h.fx('answer', 340, 740);
      if (v[0] >= TOLLS) { v[10] = 12; h.timer(12); h.say('She is IN! Twelve seconds to get a rope on her. Hold the pier!', 'Lark'); h.sfx('boss-phase', 0.6); for (let i = 0; i < (alone ? 2 : 6); i++) h.summon(i % 3 ? null : isleHusk('sound', 'soprano')); return; }
      if (v[0] === 1) h.say('She answered! Once more. And then hush, so she can hear where we are.', 'Lark');
      if (v[0] === 5) h.say('I can see her lamps. Three more.', 'Lark');
      return;
    }
    const need = alone ? v[2] > 0 || v[3] > 0 : v[2] > 0 && v[3] > 0;
    if (!need || v[5] > 0.4) { v[1] = Math.max(0, v[1] - h.dt * 0.5); return; }
    v[1] += h.dt / (alone ? 2.6 : 2); cry(h, 600, 392, 0.8);
    if (v[1] < 1) return;
    v[0]++; v[1] = 0; v[4] = LISTEN; v[5] = 2.6; h.tally(v[0], TOLLS); h.shards(1); h.sfx('clang', 1); h.sfx('holy-chord', 0.7); h.fx('toll', 600, 300); cry(h, 600, 360, 4, 0.1);
    for (let i = 0; i < (alone ? 1 : v[0] > 4 ? 3 : 2); i++) h.summon(i === 0 && v[0] % 3 === 2 ? isleHusk('sound', v[0] > 4 ? 'oompah' : 'soprano') : null);
    if (v[0] >= 3 && (v[0] % (alone ? 3 : 2) === 1)) { v[7] = Math.floor(v[0] * 1.6) % 4; v[8] = 0; h.say(['The ferry horn has gone off by itself! Stuff it with something!', 'A shutter is banging! Hold it still!', 'The geese are awake. Put the blanket BACK.', 'The mooring chain is loose. Lash it down!'][v[7]]); } else if (v[0] === 1) h.say('Now HUSH. Not a sword, not a sneeze. Let her listen.', 'Lark');
  },
  focus: (v, _who, see) => {
    if (v.v[10]) return;
    if (v.v[7] >= 0) { const q = NOISY[v.v[7]]; see(10 + v.v[7], q.x, q.y, q.say, v.v[8], 74); }
    if (v.v[4] <= 0) PULLS.forEach((q, i) => see(i, q.x, q.y, !v.v[12] && v.v[2 + (1 - i)] <= 0 ? 'Pull. It takes two of you' : 'PULL!', v.v[1], 58));
  },
  use: (h, k, p) => {
    const v = h.v;
    if (k >= 10) { if (v[7] !== k - 10) return; v[8] += (h.dt / (h.party === 1 ? 1.5 : 2.2)) * p.rate; if (v[8] < 1) return; v[7] = -1; v[8] = 0; h.sfx('hush', 0.9); h.shards(1); h.isle[3] = Math.min(h.isle[3] ?? 0, 0.4); return; }
    if (v[4] > 0 || v[10]) return; if (v[2 + k] <= 0) h.sfx('stretch', 0.3); v[2 + k] = 0.35;
  },
  jobs: (h, p) => {
    const v = h.v; if (v[10]) return [{ key: 'pier', x: GANG.x, y: GANG.y - 30, near: 40, all: true }];
    const out: Job[] = []; if (v[7] >= 0) out.push({ key: 'row', x: NOISY[v[7]].x, y: NOISY[v[7]].y + 30, work: true });
    out.push(...nearFirst(p, PULLS.map((q, i): Job => ({ key: `rope${i}`, x: q.x, y: q.y + 14, work: v[4] <= 0 }))));
    if (h.party === 1 && v[7] < 0) return out.slice(0, 1); return out;
  },
  crew: 2,
  anchor: (h) => (h.v[10] ? { x: GANG.x, y: GANG.y - 60, r: 90 } : { x: 600, y: 450, r: 100 }),
  // Once she is listening, they listen too, and the crowd stands about with its head on one side.
  pace: (h, k) => (h.v[4] > 0 && (h.isle[3] ?? 0) < 0.75 && !h.nearest(k.x, k.y, 150) ? 0.45 : 1),
  lure: (h, k) => (h.v[5] > 0 && !h.nearest(k.x, k.y, 110) ? { x: 600, y: 400 } : null),
  goal: (v) => (v.v[10] ? 'She is berthing. Hold the pier!' : v.v[7] >= 0 && v.v[4] > 0 ? 'Stop that ROW, or she will never hear it' : v.v[4] > 0 ? (v.v[11] ? 'Too loud! Walk, do not fight, HUSH' : 'Hush. She is listening') : 'Two on the ropes. Toll the bell'),
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const swing = v.v[5] > 0 ? Math.sin(t * 5.5) * 0.5 * clamp01(v.v[5] / 1.6) : -v.v[1] * 0.3; ship(g, 930 - v.v[9] * 372, 700 - v.v[9] * 22, t, v.v[9]);
    // The tower's bell, let down on its beam to where two people can reach the ropes.
    for (const y of [116, 124]) { air.fillStyle(y === 116 ? INK : 0x8a5e3a, 1); air.fillRoundedRect(y === 116 ? 516 : 520, y, y === 116 ? 168 : 160, y === 116 ? 26 : 12, 5); } for (const s of [-1, 1]) { air.fillStyle(INK, 1); air.fillRoundedRect(600 + s * 70 - 9, 110, 18, 38, 4); air.fillStyle(0x9aa4b0, 1); air.fillRoundedRect(600 + s * 70 - 6, 113, 12, 32, 3); } bell(air, 600, 146, 2.1, swing, 0xd8a03a);
    PULLS.forEach((q, i) => { const on = v.v[2 + i] > 0, y = q.y - 14 + (on ? Math.sin(t * 9 + i) * 7 : 0); rope(air, { x: 600 + (i ? 40 : -40), y: 136 }, { x: q.x, y }, v.v[6] < 0.35 ? 0xd86a4a : 0xe0c080, 5, 0.95, t); air.fillStyle(INK, 1); air.fillRoundedRect(q.x - 7, y - 5, 14, 27, 5); air.fillStyle(0xc8323e, 1); air.fillRoundedRect(q.x - 5, y - 3, 10, 22, 4); if (v.v[4] <= 0 && !v.v[10]) { ring(q.x, q.y + 12, 30, on ? 0x8affb0 : 0xffd070); if (!on) arrow(q.x, q.y - 62 + Math.sin(t * 6 + i) * 6, Math.PI / 2, 0xffd070); } });
    if (v.v[6] < 0.97) { bar(600, 440, 90, v.v[6], v.v[6] < 0.35 ? 0xff5a4a : 0xe0c080); }
    noisy(g, hi, v.v[7], t); if (v.v[7] >= 0) { const q = NOISY[v.v[7]]; ripples(air, q.x, q.y - 10, t * 1.6, 1.3, 0xff7a6a, 80); ring(q.x, q.y + 20, 46, 0xff6a5a); arrow(q.x, q.y - 86 + Math.sin(t * 8) * 7, Math.PI / 2, 0xff6a5a); if (v.v[8] > 0) bar(q.x, q.y + 52, 60, v.v[8], 0x8affb0); }
    // The listening: a ring closing round the bell while nobody makes a sound.
    if (v.v[4] > 0) { const k = 1 - v.v[4] / LISTEN, c = v.v[11] ? 0xff7a5a : 0x9ae0ff; air.lineStyle(10, INK, 0.7); air.strokeCircle(600, 212, 62); air.lineStyle(6, c, 1); air.beginPath(); air.arc(600, 212, 62, -1.57, -1.57 + 6.283 * clamp01(k)); air.strokePath(); if (v.v[11]) for (let i = 0; i < 8; i++) { const a = i * 0.785 + t; air.lineStyle(4, c, 0.8); air.lineBetween(600 + Math.cos(a) * 72, 212 + Math.sin(a) * 72, 600 + Math.cos(a) * (84 + Math.sin(t * 20 + i) * 6), 212 + Math.sin(a) * (84 + Math.sin(t * 20 + i) * 6)); } }
    if (v.v[10]) { ring(GANG.x, GANG.y, 52, 0x8affb0); arrow(GANG.x, GANG.y - 70 + Math.sin(t * 6) * 6, Math.PI / 2, 0x8affb0); }
  },
  onFx: (kind, [x, y]) => ({ ms: 1300, paint: ({ air }, k) => { const c = kind === 'toll' ? 0xffd878 : 0x9ae0ff; for (let i = 0; i < 4; i++) { const q = clamp01(k * 1.35 - i * 0.11); air.lineStyle(9 * (1 - q), c, 1 - q); air.strokeEllipse(x, y, (kind === 'toll' ? 1300 : 760) * q, (kind === 'toll' ? 900 : 520) * q); } } }),
};
/** The Encore: broad, lit up like a theatre, and in no particular hurry. */
function ship(g: G, x: number, y: number, t: number, near: number): void {
  const s = 0.55 + near * 0.5, b = Math.sin(t * 1.3) * 3; y += b; const P = (px: number, py: number): [number, number] => [x + px * s, y + py * s];
  g.fillStyle(0xffe0a0, 0.1 + near * 0.08); g.fillEllipse(x, y + 10 * s, 420 * s, 80 * s); for (const m of [-60, 50]) { g.lineStyle(9 * s, INK, 1); g.lineBetween(...P(m, -24), ...P(m, -150)); g.lineStyle(5 * s, 0x9a6c42, 1); g.lineBetween(...P(m, -24), ...P(m, -150)); const w = Math.sin(t * 1.7 + m) * 5; poly(g, [P(m - 6, -144), P(m + 52 + w, -104), P(m + 46 + w, -50), P(m - 4, -42)], INK); poly(g, [P(m - 3, -138), P(m + 47 + w, -101), P(m + 42 + w, -54), P(m - 1, -46)], m < 0 ? 0xf4e8d4 : 0xe8b0a8); poly(g, [P(m, -150), P(m + 26, -158 + w), P(m, -164)], 0xd83a4a); }
  poly(g, [P(-150, -34), P(150, -34), P(118, 28), P(-122, 28)], INK); poly(g, [P(-143, -29), P(143, -29), P(114, 23), P(-118, 23)], 0x8a2e3e); poly(g, [P(-143, -29), P(143, -29), P(139, -20), P(-138, -20)], GOLD); for (let i = 0; i < 7; i++) { const q = P(-96 + i * 32, -4); g.fillStyle(INK, 1); g.fillCircle(q[0], q[1], 8.5 * s); g.fillStyle(0xffe08a, 1); g.fillCircle(q[0], q[1], 6 * s); } for (let i = 0; i < 9; i++) { const q = P(-128 + i * 32, -46 + Math.sin(i * 1.2) * 5); g.fillStyle([0xffd070, 0xff8a7a, 0x8ad8ff][i % 3], 0.9); g.fillCircle(q[0], q[1], 4 * s); }
  g.fillStyle(0xdaf0f8, 0.5); for (let i = 0; i < 6; i++) { const q = P(-110 + i * 44, 28); g.fillEllipse(q[0], q[1] + Math.sin(t * 2 + i) * 2, 40 * s, 7 * s); }
}
function noisy(g: G, hi: G, on: number, t: number): void {
  const j = (i: number, a: number): number => (on === i ? Math.sin(t * 36) * a : 0); let q: Pt = NOISY[0]; let x = q.x + j(0, 3), y = q.y;
  g.fillStyle(0x1a2230, 0.35); g.fillEllipse(q.x, y + 14, 88, 22); g.fillStyle(INK, 1); g.fillRoundedRect(x - 32, y - 8, 64, 24, 7); g.fillStyle(0xb8483a, 1); g.fillRoundedRect(x - 29, y - 5, 58, 18, 6); poly(hi, [[x - 26, y - 34], [x + 8, y - 40], [x + 36, y - 58], [x + 36, y - 4], [x + 8, y - 20], [x - 26, y - 24]], INK); poly(hi, [[x - 23, y - 32], [x + 8, y - 37], [x + 32, y - 52], [x + 32, y - 10], [x + 8, y - 23], [x - 23, y - 26]], 0xd8a83a); hi.fillStyle(0x4a2a18, 1); hi.fillEllipse(x + 32, y - 31, 11, 38);
  q = NOISY[1]; x = q.x; y = q.y; const open = on === 1 ? 14 + Math.abs(Math.sin(t * 9)) * 30 : 6; g.fillStyle(0x1a2230, 0.35); g.fillEllipse(x, y + 16, 104, 22); g.fillStyle(INK, 1); g.fillRoundedRect(x - 42, y - 58, 84, 74, 6); g.fillStyle(0x6a7a8a, 1); g.fillRoundedRect(x - 38, y - 54, 76, 66, 4); g.fillStyle(0xffe0a0, 0.9); g.fillRect(x - 22, y - 44, 44, 40); for (const s of [-1, 1]) { poly(hi, [[x + s * 23, y - 48], [x + s * (23 + open), y - 54], [x + s * (23 + open), y + 4], [x + s * 23, y - 2]], INK); poly(hi, [[x + s * 24.5, y - 45], [x + s * (22 + open), y - 50], [x + s * (22 + open), y], [x + s * 24.5, y - 5]], 0x4a8a7a); }
  q = NOISY[2]; x = q.x; y = q.y; g.fillStyle(0x1a2230, 0.35); g.fillEllipse(x, y + 14, 110, 24); g.fillStyle(INK, 1); g.fillRoundedRect(x - 48, y - 12, 96, 30, 5); g.fillStyle(0xb8844a, 1); g.fillRoundedRect(x - 45, y - 9, 90, 24, 4); for (let i = 0; i < 6; i++) { g.fillStyle(0x7a5228, 1); g.fillRect(x - 40 + i * 15, y - 9, 3, 24); } if (on === 2) for (let i = -1; i < 2; i++) { const gy = y - 22 - Math.abs(Math.sin(t * 8 + i)) * 9, gx = x + i * 27; orb(hi, gx, gy + 6, 11, 0xf8f8f0, t * 8 + i, [{ x: gx - 15, y: gy + 2 - Math.sin(t * 14) * 6 }, { x: gx + 15, y: gy + 2 - Math.sin(t * 14) * 6 }], 0xff9a3a); hi.lineStyle(9, INK, 1); hi.lineBetween(gx, gy - 2, gx, gy - 20); hi.lineStyle(5.6, 0xf8f8f0, 1); hi.lineBetween(gx, gy - 2, gx, gy - 20); hi.fillStyle(INK, 1); hi.fillCircle(gx, gy - 22, 7.4); hi.fillStyle(0xf8f8f0, 1); hi.fillCircle(gx, gy - 22, 5.6); hi.fillStyle(0xff9a3a, 1); hi.fillTriangle(gx + 3, gy - 25, gx + 3, gy - 18, gx + 15, gy - 21); hi.fillStyle(INK, 1); hi.fillCircle(gx + 1.6, gy - 24, 1.5); } else { fillPts(hi, wobble(x, y - 14, 49, 17, 0, 4, 0.08), INK, 1); fillPts(hi, wobble(x, y - 15, 45, 13, 0, 4, 0.08), 0x7a6ab0, 1); }
  q = NOISY[3]; x = q.x; y = q.y; for (const s of [-1, 1]) { post(g, x + s * 38, y + 12, 32, 0x5a4a40, true); } for (let i = 0; i <= 8; i++) { const u = i / 8, cy = y - 14 + Math.sin(u * Math.PI) * (18 + j(3, 9)); hi.lineStyle(5, INK, 1); hi.strokeEllipse(x - 36 + u * 72, cy, i % 2 ? 6 : 12, 8); hi.lineStyle(2.6, 0xa8b4c0, 1); hi.strokeEllipse(x - 36 + u * 72, cy, i % 2 ? 6 : 12, 8); }
}
