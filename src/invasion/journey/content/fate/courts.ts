import { glow, mixC, shadow, type G } from '../../../../isles/art/IsleArt';
import { CARD_BLACK, CARD_RED, GILT, GILT_DARK, GILT_LIT, IVORY } from '../../../../isles/content/fate/isle/house/art';
import { chessPiece, type PieceKind } from '../../../../isles/content/fate/courts/mind/art';
import { memoryBottle } from '../../../../isles/content/fate/courts/remembrance/art';
import { clamp01, dist, isleHusk, type Host, type Job, type Person, type Script, type View } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { handWheel, spray } from '../kit';
import { brassBell, coinBurst, eyes, hand, slab } from './bits';
import { nearFirst } from './house';

// ── 3. Pairs ─────────────────────────────────────────────────────────

const JARS: Pt[] = [{ x: 280, y: 244 }, { x: 440, y: 222 }, { x: 600, y: 238 }, { x: 750, y: 216 }, { x: 180, y: 392 }, { x: 350, y: 388 }, { x: 530, y: 392 }, { x: 700, y: 398 }, { x: 250, y: 548 }, { x: 430, y: 538 }, { x: 620, y: 548 }, { x: 800, y: 530 }];
const TINT = [0xe0503a, 0x4a86e0, 0xf08ab0, 0xb07a42, 0x3ac0b0, 0xe8c040];
const SAW = 14, content = (v: View, i: number): number => (v.v[SAW - 12 + i] < 0 ? -1 : Math.floor(v.v[SAW - 12 + i] / 2));
const open = (v: View, i: number): number => { const n = v.v[SAW - 12 + i]; return n < 0 ? 0 : n - Math.floor(n / 2) * 2; };
const IS_OPEN = 0.35, knows = (v: View, i: number): boolean => !!(v.v[SAW] & (1 << i));
/** v: [pairs found, how long two have stood open (s; below 0: nothing opens), then twelve jars: which memory × 2 + how far open (−1 gone), which have been seen (bits), two on the move, and how far (0–1)]. */
export const pairs: Script = {
  name: 'turn over two memories at once',
  crew: 2,
  begin: (h) => {
    const deck = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5];
    for (let i = 11; i > 0; i--) { const j = Math.floor(h.rnd() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    h.v.push(0, 0, ...deck.map((q) => q * 2), 0, -1, -1, 0); h.tally(0, 6);
  },
  tick: (h) => {
    const v = h.v, off = SAW - 12, up: number[] = [];
    if (v[17] > 0) { v[17] = Math.max(0, v[17] - h.dt / 1.5); if (v[17] <= 0) { v[15] = v[16] = -1; } }
    for (let i = 0; i < 12; i++) {
      const o = open(h, i); if (content(h, i) < 0 || o <= 0) continue;
      const left = Math.max(0, o - h.dt / (h.party === 1 ? 14 : 1.5)); v[off + i] = content(h, i) * 2 + left;
      if (left > IS_OPEN) { up.push(i); v[SAW] |= 1 << i; }
    }
    if (v[1] < 0) { v[1] = Math.min(0, v[1] + h.dt); return; }
    if (up.length < 2) { v[1] = 0; return; }
    v[1] += h.dt;
    if (v[1] < 0.75) return;
    v[1] = -1.1;
    const a = up.find((i) => up.some((j) => j !== i && content(h, j) === content(h, i))), b = a === undefined ? -1 : up.find((j) => j !== a && content(h, j) === content(h, a))!;
    for (const i of up) v[off + i] = content(h, i) * 2;
    if (a === undefined) { for (const i of up) h.fx('slam', JARS[i].x, JARS[i].y); h.sfx('error-popup', 0.5); h.sfx('fear-door', 0.4); h.summon(null); return; }
    h.fx('match', JARS[a].x, JARS[a].y, JARS[b].x, JARS[b].y, content(h, a)); v[off + a] = v[off + b] = -1; v[0]++;
    h.sfx('crystal-chime', 0.8); h.shards(1); h.tally(v[0], 6); h.progress(v[0] / 6);
    for (const p of h.people) h.heal(p.id, 0.05);
    if (v[0] >= 6) { h.done(); return; }
    if (v[0] === 1) h.say('Somebody\'s kite, or somebody\'s dog. It has gone home. Two at a time, that is all it takes.');
    if (v[0] >= 3 && v[0] < 6) { // The mist takes two of them for a walk. Watch where they go.
      const rest = JARS.map((_, i) => i).filter((i) => content(h, i) >= 0), i = rest[Math.floor(h.rnd() * rest.length)], j = rest.filter((q) => q !== i)[Math.floor(h.rnd() * (rest.length - 1))];
      [v[off + i], v[off + j]] = [content(h, j) * 2, content(h, i) * 2]; const si = knows(h, i), sj = knows(h, j); if (si !== sj) v[SAW] ^= (1 << i) | (1 << j);
      v[15] = i; v[16] = j; v[17] = 1; h.sfx('ghost-wail', 0.5);
      if (v[0] === 3) { h.say('Watch the shelves! Two of them have just changed places!'); h.summon(isleHusk('fate', 'debtor')); }
    }
  },
  focus: (v, _who, see) => { if (v.v[17] > 0) return; JARS.forEach((q, i) => { if (content(v, i) >= 0) see(i, q.x, q.y + 22, open(v, i) > IS_OPEN ? 'Hold it open' : 'Pull the cork', open(v, i), 58); }); },
  use: (h, i, p) => {
    const v = h.v, c = content(h, i); if (c < 0 || v[1] < 0 || v[17] > 0) return;
    const was = open(h, i), now = Math.min(0.99, was + h.dt * (h.party === 1 ? 2.2 : 3) * Math.max(0.8, p.rate)); v[SAW - 12 + i] = c * 2 + now;
    if (was < 0.1 && now >= 0.1) h.sfx('bubble', 0.5);
  },
  jobs: (h, p) => {
    const alone = h.party === 1, left = JARS.map((_, i) => i).filter((i) => content(h, i) >= 0), job = (i: number): Job => ({ key: `jar${i}`, x: JARS[i].x, y: JARS[i].y + 34, work: true, near: 18 });
    const held = left.filter((i) => open(h, i) > IS_OPEN), first = held[0] ?? pairOf(h, left)[0];
    if (first === undefined) return [];
    const mate = mateOf(h, left, first);
    if (!alone) return nearFirst(p, [first, mate].filter((q) => q >= 0).map(job));
    // One pair of hands: they stay open a good while.
    if (open(h, first) < 0.8 && dist(p, JARS[first]) < 90) return [job(first)];
    return [job(open(h, first) > IS_OPEN + 0.1 ? mate : first)];
  },
  anchor: () => ({ x: 480, y: 380, r: 240 }),
  goal: (v) => (v.v[17] > 0 ? 'Two of them are changing places. Watch!' : null),
  paint: ({ g, hi, air, v, t, ring }) => {
    const sw = v.v[17], a = v.v[15], b = v.v[16];
    // Nobody has been here to water anything. A pale mist, knee deep.
    for (let i = 0; i < 9; i++) { const x = ((i * 157 + t * 9) % 1300) - 50, y = 150 + ((i * 83) % 480); air.fillStyle(0xe8dcc0, 0.045 + 0.05 * (sw > 0 ? 1 : 0)); air.fillEllipse(x, y, 330, 88); }
    JARS.forEach((q, i) => {
      const gone = content(v, i) < 0; plinth(g, q.x, q.y + 12, gone);
      if (gone) return;
      const o = open(v, i), other = i === a ? JARS[b] : i === b ? JARS[a] : null, k = other && sw > 0 ? sw * sw * (3 - 2 * sw) : 0, x = other ? q.x + (other.x - q.x) * k : q.x, y = other ? q.y + (other.y - q.y) * k - Math.sin(k * Math.PI) * 50 : q.y, c = TINT[content(v, i)], known = knows(v, i);
      memoryBottle(k > 0 ? hi : g, x, y + 6, 2.5, o > IS_OPEN ? c : 0xb8a888, 0.5 + o, t);
      if (o > 0.04) { // What is in it.
        const r = 37 * Math.min(1, o * 1.6), by = y - 106 - Math.sin(t * 2.4 + i) * 3;
        hi.fillStyle(0x2a2018, 1); hi.fillCircle(x, by, r + 3); hi.fillStyle(0xf4e8cc, 1); hi.fillCircle(x, by, r); hi.fillStyle(mixC(c, 0xf4e8cc, 0.72), 1); hi.fillCircle(x, by, r * 0.86); for (const [d, s] of [[-r - 5, 6], [-r - 14, 3.5]] as const) { hi.fillStyle(0x2a2018, 1); hi.fillCircle(x + 5, by - d, s + 2); hi.fillStyle(0xf4e8cc, 1); hi.fillCircle(x + 5, by - d, s); }
        if (r > 26) memory(hi, content(v, i), x, by, r / 34, t);
        glow(air, x, by, 60, c, 0.05, 3);
      } else if (!known) ring(x, y + 24, 25, 0xd8c8a0);
      if (o <= 0.04 && known) { g.fillStyle(0x2a2018, 1); g.fillCircle(x + 15, y + 22, 5); g.fillStyle(0xf4e8cc, 1); g.fillCircle(x + 15, y + 22, 3.5); }
    });
    if (v.v[1] > 0) { const up = JARS.filter((_, i) => open(v, i) > IS_OPEN); for (let i = 1; i < up.length; i++) for (let n = 0; n < 14; n++) { const u = (n / 14 + t * 0.7) % 1; air.fillStyle(GILT_LIT, 0.8); air.fillCircle(up[0].x + (up[i].x - up[0].x) * u, up[0].y - 106 + (up[i].y - up[0].y) * u - Math.sin(u * 3.14) * 26, 3); } }
  },
  onFx: (kind, [x, y, x2, y2, c]) => kind === 'slam' ? { ms: 420, paint: ({ hi }, k) => spray(hi, x, y - 40, k, 60, 9, 0xb8a888) }
    : { ms: 1700, paint: ({ air }, k) => { const m = { x: (x + x2) / 2, y: (y + y2) / 2 - 90 }, u = Math.min(1, k * 3); for (const p of [{ x, y }, { x: x2, y: y2 }]) { if (u < 1) memory(air, c, p.x + (m.x - p.x) * u, p.y - 104 + (m.y - p.y + 104) * u, 1, 0); } if (u >= 1) { const q = (k - 0.33) / 0.67; glow(air, m.x, m.y - q * 160, 80, TINT[c] ?? GILT, 0.12 * (1 - q), 4); memory(air, c, m.x + Math.sin(q * 8) * 14, m.y - q * 160, 1.6 * (1 - q * q), 0); spray(air, m.x, m.y, Math.min(1, q * 2), 90, 14, TINT[c] ?? GILT); } } },
};
function pairOf(v: View, left: number[]): number[] {
  for (const i of left) if (knows(v, i)) { const j = left.find((q) => q > i && knows(v, q) && content(v, q) === content(v, i)); if (j !== undefined) return [i, j]; }
  const dark = left.filter((i) => !knows(v, i)); return dark.length ? [dark[0]] : left.slice(0, 1);
}
/** The other hand's jar: its twin if anybody has seen it, or the nearest nobody has. */
function mateOf(v: View, left: number[], i: number): number {
  if (knows(v, i)) { const j = left.find((q) => q !== i && knows(v, q) && content(v, q) === content(v, i)); if (j !== undefined) return j; }
  const near = (l: number[]) => l.filter((q) => q !== i).sort((a, b) => dist(JARS[a], JARS[i]) - dist(JARS[b], JARS[i]))[0];
  return near(left.filter((q) => !knows(v, q))) ?? near(left) ?? -1;
}
function plinth(g: G, x: number, y: number, bare: boolean): void {
  shadow(g, x, y + 16, 66); g.fillStyle(0x201a14, 1); g.fillRoundedRect(x - 25, y - 6, 50, 26, 4); g.fillEllipse(x, y - 5, 54, 21); g.fillStyle(0x8a7e68, 1); g.fillRoundedRect(x - 22, y - 5, 44, 22, 3); g.fillStyle(0xa89c84, 1); g.fillRect(x - 18, y - 2, 6, 17); g.fillStyle(0x6a604e, 1); g.fillRect(x - 22, y + 11, 44, 6); g.fillStyle(bare ? 0x9a8e76 : 0xc8bca0, 1); g.fillEllipse(x, y - 6, 49, 17);
  if (bare) { g.lineStyle(2, 0x6a604e, 1); g.strokeEllipse(x, y - 6, 22, 8); }
}
/** Six things somebody sold. */
function memory(g: G, i: number, x: number, y: number, s: number, t: number): void {
  const P = (...q: [number, number][]) => q.map(([a, b]) => ({ x: x + a * s, y: y + b * s }));
  const w = Math.max(0.6, 2 * s), O = 0x1a1210;
  if (i === 0) { slab(g, P([0, -24], [15, -6], [0, 13], [-15, -6]), 0xe0503a, O, w); slab(g, P([0, -24], [0, 13], [-15, -6]), 0xf4c040, O, w * 0.6); g.lineStyle(w, O, 1); for (let n = 0; n < 4; n++) { g.lineBetween(x + Math.sin(n + t * 3) * 4 * s, y + (13 + n * 4) * s, x + Math.sin(n + 1 + t * 3) * 4 * s, y + (17 + n * 4) * s); } } // The kite.
  else if (i === 1) { for (let n = -1; n <= 1; n++) slab(g, P([n * 14 - 7, 0], [n * 14 + 7, 0], [n * 3, -19]), n ? 0x4a86e0 : 0xa8d0ff, O, w); g.fillStyle(O, 1); g.fillCircle(x, y - 21 * s, 2.4 * s); g.lineStyle(3 * s, O, 1); g.lineBetween(x, y, x, y + 16 * s); g.beginPath(); g.arc(x + 5 * s, y + 16 * s, 5 * s, 0, Math.PI); g.strokePath(); } // The umbrella.
  else if (i === 2) { slab(g, P([-19, 2], [19, 2], [17, 18], [-17, 18]), 0xf08ab0, O, w); slab(g, P([-13, -10], [13, -10], [13, 2], [-13, 2]), 0xfff0e0, O, w); for (let n = -2; n <= 2; n++) { g.fillStyle(0xffffff, 1); g.fillCircle(x + n * 8 * s, y + 3 * s, 4 * s); } g.fillStyle(0x4a86e0, 1); g.fillRect(x - 2 * s, y - 19 * s, 4 * s, 9 * s); g.fillStyle(0xffc040, 1); g.fillEllipse(x, y - 22 * s, 5 * s, 8 * s); } // The cake.
  else if (i === 3) { for (const q of [-1, 1]) { g.fillStyle(O, 1); g.fillEllipse(x + q * 17 * s, y - 2 * s, 14 * s, 25 * s); g.fillStyle(0x7a4a22, 1); g.fillEllipse(x + q * 17 * s, y - 2 * s, 10 * s, 21 * s); } g.fillStyle(O, 1); g.fillCircle(x, y, 17 * s); g.fillStyle(0xb07a42, 1); g.fillCircle(x, y, 15 * s); g.fillStyle(0xf0d8b0, 1); g.fillEllipse(x, y + 7 * s, 17 * s, 12 * s); g.fillStyle(O, 1); g.fillEllipse(x, y + 3 * s, 7 * s, 5 * s); if (s > 0.4) eyes(g, x, y - 5 * s, 4 * s, 6.5 * s, -1.2, 0xffffff); g.fillStyle(0xf08a90, 1); g.fillEllipse(x + 2 * s, y + 14 * s, 6 * s, 9 * s); } // The dog.
  else if (i === 4) { slab(g, P([-20, 6], [20, 6], [12, 17], [-12, 17]), 0x8a4a2a, O, w); slab(g, P([2, -22], [2, 3], [17, 3]), 0xffffff, O, w); slab(g, P([-2, -16], [-2, 3], [-12, 3]), 0x3ac0b0, O, w); g.lineStyle(2 * s, 0x3a86c0, 1); for (let n = -1; n <= 1; n++) { g.beginPath(); g.arc(x + n * 13 * s, y + 21 * s, 5 * s, Math.PI, 0); g.strokePath(); } } // The boat.
  else { g.lineStyle(9 * s, O, 1); g.strokeCircle(x - 9 * s, y, 8 * s); g.lineBetween(x, y, x + 20 * s, y); g.lineStyle(5 * s, 0xe8c040, 1); g.strokeCircle(x - 9 * s, y, 8 * s); g.lineBetween(x, y, x + 20 * s, y); g.lineBetween(x + 12 * s, y, x + 12 * s, y + 9 * s); g.lineBetween(x + 19 * s, y, x + 19 * s, y + 7 * s); } // The key.
}

// ── 4. The chess problem ─────────────────────────────────────────────

/** They built houses over the last row, so it is roped off. */
const B = { x: 360, y: 160, s: 60 };
const sq = (c: number, r: number): Pt => ({ x: B.x + (c + 0.5) * B.s, y: B.y + (r + 0.5) * B.s });
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
type Sq = [number, number];
const WHITE: { kind: PieceKind; at: Sq }[] = [{ kind: 'rook', at: [1, 5] }, { kind: 'bishop', at: [4, 6] }, { kind: 'knight', at: [6, 5] }];
const PROBLEMS: { king: Sq; cover: Sq[]; pawns: Sq[] }[] = [
  { king: [3, 4], cover: [[3, 5], [2, 4]], pawns: [[4, 2], [3, 0], [2, 5]] },
  { king: [3, 3], cover: [[3, 4], [3, 2]], pawns: [[7, 5], [4, 0], [7, 0]] },
  { king: [4, 4], cover: [[3, 4], [4, 5], [4, 3]], pawns: [[3, 1], [0, 5], [7, 0]] },
];
const same = (a: Sq, b: Sq): boolean => a[0] === b[0] && a[1] === b[1];
const onBoard = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < 8 && r < 7;
type Pos = Sq[];
const posOf = (v: View): Pos => [0, 1, 2].map((i): Sq => [Math.round(v.v[i * 2]), Math.round(v.v[i * 2 + 1])]);
const blocked = (n: number, ps: Pos, not: number, c: number, r: number): boolean => same(PROBLEMS[n].king, [c, r]) || PROBLEMS[n].pawns.some((q) => same(q, [c, r])) || ps.some((q, i) => i !== not && same(q, [c, r]));
/** Where a piece ends up if it is shoved that way: null if it will not go, or there is no room behind it. */
function slide(n: number, ps: Pos, i: number, q: number): Sq | null {
  const [dx, dy] = DIRS[q]; let [c, r] = ps[i];
  if (blocked(n, ps, i, c - dx, r - dy)) return null;
  while (onBoard(c + dx, r + dy) && !blocked(n, ps, i, c + dx, r + dy)) { c += dx; r += dy; }
  return same([c, r], ps[i]) ? null : [c, r];
}
const covered = (n: number, ps: Pos): number => PROBLEMS[n].cover.filter((c) => ps.some((p) => same(p, c))).length;
const known = new Map<number, [number, number] | null>();
/** Room for every arrangement of three pieces on sixty-four squares: which search last came by, and the move that search began with. */
let search = 0; const visited = new Int32Array(1 << 18), queue = new Int32Array(1 << 18), opening = new Int8Array(1 << 18);
/** The next move of the shortest solution: [piece, direction]. The same position always gives the same answer. */
function nextMove(n: number, from: Pos): [number, number] | null {
  const start = from.reduce((s, p, i) => s | ((p[0] + p[1] * 8) << (6 * i)), 0), k0 = start + n * (1 << 18), had = known.get(k0);
  if (had !== undefined) return had;
  const men = new Uint8Array(64), cover = PROBLEMS[n].cover.map((q) => q[0] + q[1] * 8); for (const q of [PROBLEMS[n].king, ...PROBLEMS[n].pawns]) men[q[0] + q[1] * 8] = 1;
  search++; let head = 0, tail = 0; queue[tail++] = start; visited[start] = search; opening[start] = -1;
  while (head < tail) {
    const s = queue[head++], p = [s & 63, (s >> 6) & 63, s >> 12];
    if (cover.every((c) => p.includes(c))) { const o = opening[s], first: [number, number] | null = o < 0 ? null : [o >> 2, o & 3]; known.set(k0, first); return first; }
    for (let i = 0; i < 3; i++) {
      const a = p[(i + 1) % 3], b = p[(i + 2) % 3], full = (c: number, r: number) => { const k = c + r * 8; return !!men[k] || k === a || k === b; };
      for (let q = 0; q < 4; q++) {
        const [dx, dy] = DIRS[q]; let c = p[i] & 7, r = p[i] >> 3;
        if (onBoard(c - dx, r - dy) && full(c - dx, r - dy)) continue;
        while (onBoard(c + dx, r + dy) && !full(c + dx, r + dy)) { c += dx; r += dy; }
        const next = (s & ~(63 << (6 * i))) | ((c + r * 8) << (6 * i)); if (visited[next] === search) continue;
        visited[next] = search; opening[next] = opening[s] < 0 ? i * 4 + q : opening[s]; queue[tail++] = next;
      }
    }
  }
  known.set(k0, null); return null;
}
const SHOVE = 0.6, SLIDE = 8.5;
/** v: [three pieces: column, row, which is sliding (−1), its way, its last square column, row, problems solved, how hard somebody is pushing 0–1, at what (piece × 4 + way), pushing (s), pause (s), the king's old square: column, row]. */
export const chess: Script = {
  name: 'a chess problem with sliding pieces',
  crew: 1,
  begin: (h) => { h.v.push(...WHITE.flatMap((p) => p.at), -1, 0, 0, 0, 0, 0, -1, 0, 0, ...PROBLEMS[0].king); h.tally(0, PROBLEMS.length); },
  tick: (h) => {
    const v = h.v, n = v[10];
    if (n >= PROBLEMS.length) { v[14] -= h.dt; if (v[14] <= 0) h.done(); return; }
    if (v[14] > 0) { // The board is being set again.
      v[14] = Math.max(0, v[14] - h.dt); return;
    }
    v[13] = Math.max(0, v[13] - h.dt); if (v[13] <= 0) v[11] = Math.max(0, v[11] - h.dt * 3);
    const i = v[6];
    if (i >= 0) {
      const [dx, dy] = DIRS[v[7]], c = v[i * 2], r = v[i * 2 + 1], step = SLIDE * h.dt, left = Math.abs(v[8] - c) + Math.abs(v[9] - r), at = sq(c, r);
      // It stops for anything. You are something.
      const next: Sq = [Math.floor(dx > 0 ? c + 1 : dx < 0 ? Math.ceil(c) - 1 : Math.round(c)), Math.floor(dy > 0 ? r + 1 : dy < 0 ? Math.ceil(r) - 1 : Math.round(r))], inWay = h.people.find((p) => !p.bot && left > 0.3 && Math.abs(p.x - sq(...next).x) < 30 && Math.abs(p.y - sq(...next).y) < 30);
      if (inWay) { const cc = dx > 0 ? Math.floor(c) : dx < 0 ? Math.ceil(c) : c, rr = dy > 0 ? Math.floor(r) : dy < 0 ? Math.ceil(r) : r; v[8] = cc; v[9] = rr; }
      if (left <= step || inWay) { v[i * 2] = v[8]; v[i * 2 + 1] = v[9]; v[6] = -1; h.sfx('stone-slam', 0.5); h.fx('stop', sq(v[8], v[9]).x, sq(v[8], v[9]).y); settle(h); } else { v[i * 2] = c + dx * step; v[i * 2 + 1] = r + dy * step; }
      for (const k of h.husks) if (Math.hypot(k.x - at.x, k.y - at.y) < 46) { k.takeForeignDamage(900 * h.dt); }
      for (const p of h.people) if (p.bot && Math.hypot(p.x - at.x, p.y - at.y) < 42) h.shove(p.id, dy * 260 + dx * 60, dx * 260 + dy * 60);
    }
    h.progress((n + covered(n, posOf(h)) / PROBLEMS[n].cover.length * 0.9) / PROBLEMS.length);
  },
  focus: (v, _who, see) => {
    const n = v.v[10]; if (n >= PROBLEMS.length || v.v[6] >= 0 || v.v[14] > 0) return;
    const ps = posOf(v);
    ps.forEach((p, i) => DIRS.forEach(([dx, dy], q) => { if (slide(n, ps, i, q)) { const at = sq(...p); see(i * 4 + q, at.x - dx * 47, at.y - dy * 47, `Shove the ${WHITE[i].kind}`, v.v[12] === i * 4 + q ? v.v[11] : 0, 46); } }));
  },
  use: (h, key, p) => {
    const v = h.v, n = v[10], i = key >> 2, q = key & 3, ps = posOf(h);
    if (v[6] >= 0 || v[14] > 0 || n >= PROBLEMS.length || (v[13] > 0 && v[12] !== key)) return;
    const to = slide(n, ps, i, q); if (!to) return;
    if (v[12] !== key) { v[12] = key; v[11] = 0; }
    v[11] += (h.dt / SHOVE) * p.rate; v[13] = 0.2;
    if (v[11] >= 1) { v[11] = 0; v[12] = -1; v[6] = i; v[7] = q; v[8] = to[0]; v[9] = to[1]; h.sfx('rock-throw', 0.5); }
  },
  jobs: (h) => {
    const v = h.v, n = v[10]; if (n >= PROBLEMS.length || v[14] > 0) return [];
    const ps = posOf(h); if (v[6] >= 0) ps[v[6]] = [v[8], v[9]];
    const m = nextMove(n, ps); if (!m) return [];
    const at = sq(...ps[m[0]]); return [{ key: 'shove', x: at.x - DIRS[m[1]][0] * 48, y: at.y - DIRS[m[1]][1] * 48, work: v[6] < 0, near: 12 }];
  },
  anchor: () => ({ x: 600, y: 420, r: 230 }),
  walls: (v) => {
    const n = v.v[10] ?? 0; if (!v.v.length || n >= PROBLEMS.length) return [];
    const box = (c: number, r: number) => { const p = sq(c, r); return { x: p.x - 21, y: p.y - 21, w: 42, h: 42 }; };
    return [box(...PROBLEMS[n].king), ...PROBLEMS[n].pawns.map((p) => box(...p)), ...posOf(v).filter((_, i) => i !== v.v[6]).map((p) => box(...p))];
  },
  goal: (v) => { const n = v.v[10]; if (n >= PROBLEMS.length) return 'Mate.'; const c = PROBLEMS[n].cover.length, d = covered(n, posOf(v)); return d ? `${d} of ${c} squares. Slide another one onto a gold square` : null; },
  paint: ({ g, hi, v, t, ring, arrow, bar }) => {
    const n = v.v[10], last = PROBLEMS.length - 1, P = PROBLEMS[Math.min(last, n)], over = n > last, ps = posOf(v), busy = v.v[14] > 0 && !over;
    if (!over) P.cover.forEach((c) => { // Where he could still run to.
      const p = sq(...c), on = ps.some((q, i) => same(q, c) && v.v[6] !== i), k = 0.5 + 0.5 * Math.sin(t * 5);
      g.fillStyle(on ? 0x3ad070 : GILT, on ? 0.75 : 0.4 + 0.25 * k); g.fillRect(p.x - 29, p.y - 29, 58, 58); g.lineStyle(4, on ? 0xc8ffd8 : GILT_LIT, 1); g.strokeRect(p.x - 26, p.y - 26, 52, 52);
      if (!on) { for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.lineStyle(4, 0x7a1018, 1); g.lineBetween(p.x + sx * 26, p.y + sy * 26, p.x + sx * 14, p.y + sy * 26); g.lineBetween(p.x + sx * 26, p.y + sy * 26, p.x + sx * 26, p.y + sy * 14); } arrow(p.x, p.y - 8 + k * 6, Math.PI / 2, GILT_LIT, 0.8); }
    });
    g.fillStyle(0x0c0a10, 0.62); g.fillRect(B.x, B.y + B.s * 7, B.s * 8, B.s);
    for (let i = 0; i < 6; i++) { const x = B.x + 4 + i * 94.4, y = B.y + B.s * 7 + 6; if (i < 5) for (const [w, col] of [[7, 0x1a0408], [4, CARD_RED]] as const) { g.lineStyle(w, col, 1); g.beginPath(); g.moveTo(x, y - 20); for (let n = 1; n < 9; n++) g.lineTo(x + n * 11.8, y - 20 + Math.sin((n / 8) * Math.PI) * 13); g.strokePath(); } g.fillStyle(0x140c04, 1); g.fillEllipse(x, y + 1, 17, 8); g.fillRect(x - 4, y - 25, 8, 26); g.fillStyle(GILT, 1); g.fillRect(x - 2, y - 24, 4, 24); g.fillCircle(x, y - 26, 5); }
    // Everybody on the board, back row first.
    const men: { y: number; draw(): void }[] = [];
    if (!over) for (const c of P.pawns) { const p = sq(...c); men.push({ y: p.y, draw: () => man(g, p.x, p.y, 'pawn', false, 1, t, Math.atan2(v.me.y - p.y, v.me.x - p.x), 0) }); }
    const ko = sq(v.v[15], v.v[16]), kn = sq(...P.king), kk = busy ? 1 - clamp01(v.v[14] / 1.2) : 1, kx = ko.x + (kn.x - ko.x) * kk, ky = ko.y + (kn.y - ko.y) * kk - (busy ? Math.abs(Math.sin(kk * 15)) * 16 : 0), afraid = over ? 0 : covered(n, ps) / P.cover.length;
    men.push({ y: ky, draw: () => man(g, kx + Math.sin(t * 40) * afraid * 1.5, ky, 'king', false, 1.18, t, Math.atan2(v.me.y - ky, v.me.x - kx), over ? clamp01((1.7 - v.v[14]) * 1.6) : 0) });
    WHITE.forEach((w, i) => { const p = sq(v.v[i * 2], v.v[i * 2 + 1]), go = v.v[6] === i, pushing = v.v[13] > 0 && v.v[12] >> 2 === i; if (go) { const [dx, dy] = DIRS[v.v[7]]; for (let k = 1; k < 5; k++) { g.lineStyle(5 - k, 0xffffff, 0.5 - k * 0.1); g.lineBetween(p.x - dx * (20 + k * 16) - dy * 12, p.y - dy * (20 + k * 16) - dx * 12, p.x - dx * (34 + k * 16) - dy * 12, p.y - dy * (34 + k * 16) - dx * 12); g.lineBetween(p.x - dx * (20 + k * 16) + dy * 12, p.y - dy * (20 + k * 16) + dx * 12, p.x - dx * (34 + k * 16) + dy * 12, p.y - dy * (34 + k * 16) + dx * 12); } } men.push({ y: p.y, draw: () => { if (!go && !over) ring(p.x, p.y + 12, 25, 0xa8d8ff); man(g, p.x + (pushing ? Math.sin(t * 50) * 1.6 : 0), p.y, w.kind, true, 1.12, go ? t * 3 : t, go ? Math.atan2(DIRS[v.v[7]][1], DIRS[v.v[7]][0]) : Math.PI / 2, 0); } }); });
    men.sort((a, b) => a.y - b.y).forEach((m) => m.draw());
    if (v.v[11] > 0 && v.v[12] >= 0) { // Which way it would go, and where it would stop.
      const i = v.v[12] >> 2, q = v.v[12] & 3, to = slide(n, ps, i, q), p = sq(...ps[i]); bar(p.x, p.y - 58, 54, v.v[11], 0xa8d8ff);
      if (to) { const e = sq(...to); for (let u = 0.15; u < 1; u += 0.09) { hi.fillStyle(0xa8e0ff, 0.9); hi.fillCircle(p.x + (e.x - p.x) * u, p.y + (e.y - p.y) * u, 3.5); } hi.lineStyle(3, 0xa8e0ff, 0.9); hi.strokeRect(e.x - 26, e.y - 26, 52, 52); }
    }
  },
  onFx: (kind, [x, y]) => kind === 'mate' ? { ms: 900, paint: ({ hi }, k) => coinBurst(hi, x, y, k, 18, 150) } : { ms: 380, paint: ({ g }, k) => { for (let i = 0; i < 9; i++) { const a = i * 0.7; g.fillStyle(0xe8dcc0, 0.6 * (1 - k)); g.fillCircle(x + Math.cos(a) * (22 + k * 30), y + 12 + Math.sin(a) * (16 + k * 18), 6 * (1 - k) + 1.5); } } },
};
/** A piece has come to rest. Is that mate? Is there any mate left? */
function settle(h: Host): void {
  const v = h.v, n = v[10], ps = posOf(h), at = sq(...PROBLEMS[n].king);
  if (covered(n, ps) === PROBLEMS[n].cover.length) {
    v[10] = n + 1; h.tally(n + 1, PROBLEMS.length); h.fx('mate', at.x, at.y); h.sfx('judgement', 0.8); h.shards(1); h.smite(at.x, at.y, 150, 160);
    [v[15], v[16]] = PROBLEMS[n].king;
    if (n + 1 >= PROBLEMS.length) { v[14] = 1.7; h.say('Mate. He is lying down! In thirty years I have never seen him lie down!'); h.sfx('quake', 0.7); return; }
    v[14] = 1.3; h.say(n ? 'Again! Three squares this time. He has run out of friends.' : 'Check. And he has WALKED OFF. That is not in the book.');
    h.summon(isleHusk('fate', n ? 'debtor' : 'joker')); h.summon(null);
    // Nobody may be standing where the new men are.
    const taken: Pos = [];
    for (let i = 0; i < 3; i++) { let best = ps[i], bd = 99; if (blocked(n + 1, taken, -1, ...ps[i])) for (let c = 0; c < 8; c++) for (let r = 0; r < 7; r++) { const d = Math.abs(c - ps[i][0]) + Math.abs(r - ps[i][1]); if (d < bd && !blocked(n + 1, [...taken, ...ps.slice(i + 1)], -1, c, r)) { bd = d; best = [c, r]; } } taken.push(best); [v[i * 2], v[i * 2 + 1]] = best; }
  }
  if (!nextMove(v[10], posOf(h))) { h.say('Stalemate. Set them up again.'); WHITE.forEach((w, i) => { [v[i * 2], v[i * 2 + 1]] = w.at; }); v[14] = 0.8; }
}
/** One of the busted, playing a piece: ball feet, ball hands, and the piece for a hat. */
function man(g: G, x: number, y: number, kind: PieceKind, white: boolean, s: number, t: number, look: number, fall: number): void {
  const c = white ? IVORY : 0x34303e, r = 17 * s, yy = y + 4 + Math.sin(t * 3 + x) * 1.2;
  if (fall > 0.05) { shadow(g, x + 20, y + 14, 80); const q = fall * 1.45, X = (d: number): Pt => ({ x: x + Math.sin(q) * d, y: y + 14 - Math.cos(q) * d }); const b = X(18), h = X(48); g.fillStyle(0x0c0a10, 1); g.fillCircle(b.x, b.y, r + 3); g.fillStyle(c, 1); g.fillCircle(b.x, b.y, r); eyes(g, b.x, b.y - 2, 5, 7, 1.5, 0xf0f0ff); g.lineStyle(16, 0x0c0a10, 1); g.lineBetween(b.x + 8, b.y, h.x, h.y); g.lineStyle(11, c, 1); g.lineBetween(b.x + 8, b.y, h.x, h.y); g.fillStyle(GILT, 1); g.fillCircle(h.x + 4, h.y, 8); return; }
  for (const q of [-1, 1]) { g.fillStyle(0x0c0a10, 1); g.fillEllipse(x + q * 8 * s, yy + r, 15 * s, 10 * s); g.fillStyle(mixC(c, 0x000000, 0.25), 1); g.fillEllipse(x + q * 8 * s, yy + r - 1, 11 * s, 6.5 * s); }
  shadow(g, x, yy + r + 3, r * 2.3); g.fillStyle(0x0c0a10, 1); g.fillCircle(x, yy, r + 3); g.fillStyle(c, 1); g.fillCircle(x, yy, r); g.fillStyle(mixC(c, 0xffffff, 0.35), 0.8); g.fillEllipse(x - 6 * s, yy - 9 * s, 14 * s, 8 * s); g.fillStyle(white ? CARD_RED : GILT_DARK, 1); g.fillRect(x - r * 0.9, yy + r * 0.42, r * 1.8, 4);
  if (white) for (const [dx, dy] of [[-2.5, 0], [2.5, 0], [0, -2.5]]) chessPiece(g, x + dx, yy - r * 0.62 + dy, kind, false, 0.8 * s);
  chessPiece(g, x, yy - r * 0.62, kind, white, 0.8 * s); eyes(g, x, yy - 1, 5.2 * s, 6.6 * s, look, white ? 0xffffff : 0xffd8a0); for (const q of [-1, 1]) hand(g, x + q * (r + 3), yy + 6 + Math.sin(t * 4 + q) * 2, 4.6 * s, c);
}

// ── 5. Set the clock ─────────────────────────────────────────────────

const DIAL = { x: 600, y: 400, rx: 226, ry: 176 }, CRANKS: Pt[] = [{ x: 292, y: 470 }, { x: 908, y: 470 }];
/** What it is asked for: the words, the hour hand, the minute hand (degrees from noon). */
const TIMES: { say: string; at: [number, number] }[] = [{ say: 'TWENTY PAST TWO', at: [70, 120] }, { say: 'TEN TO SIX', at: [175, 300] }, { say: 'HALF PAST NINE', at: [285, 180] }, { say: 'TWENTY TO FIVE', at: [140, 240] }, { say: 'MIDNIGHT', at: [0, 0] }];
const LEN = [0.6, 0.93], TURN = 0.5, NEAR = 0.13, LOCK = 1.1, BACK = 3;
const RAD = Math.PI / 180, wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const tip = (a: number, k: number): Pt => ({ x: DIAL.x + Math.sin(a) * DIAL.rx * k, y: DIAL.y - Math.cos(a) * DIAL.ry * k });
const wants = (v: View, i: number): number => TIMES[Math.min(TIMES.length - 1, v.v[4])].at[i] * RAD;
const right = (v: View, i: number): boolean => Math.abs(wrap(v.v[i] - wants(v, i))) < NEAR;
const way = (v: View): number => (v.v[4] >= BACK ? -1 : 1);
/** How far this spot is round the dial from a hand, in the way the hand is going: 0 is under it. Null: out of its reach. */
function under(v: View, x: number, y: number, a: number, len: number): number | null { const dx = (x - DIAL.x) / DIAL.rx, dy = (y - DIAL.y) / DIAL.ry, d = Math.hypot(dx, dy); return d > len + 0.04 || d < 0.14 ? null : wrap(Math.atan2(dx, -dy) - a); }
/** v: [hour hand, minute hand, hour crank turning (s), minute crank (s), times set, how long both have been right (s), the second hand, striking (s)]. */
export const setClock: Script = {
  name: 'set the great clock, a hand each',
  crew: 2,
  begin: (h) => { h.v.push(0.2, 5.4, 0, 0, 0, 0, 0, 0); h.tally(0, TIMES.length); },
  tick: (h) => {
    const v = h.v, alone = h.party === 1, w = way(h);
    if (v[4] >= TIMES.length) return;
    v[7] = Math.max(0, v[7] - h.dt);
    for (const i of [0, 1]) {
      if (v[2 + i] > 0) { v[2 + i] = Math.max(0, v[2 + i] - h.dt); v[i] += w * TURN * (i ? 1.12 : 0.9) * h.dt; if (h.rnd() < h.dt * 3) h.sfx('gear-turn', 0.3); }
      // Left to itself it goes on telling the time.
      else if (!alone && !(right(h, 0) && right(h, 1))) v[i] += w * (i ? 0.012 : 0.006) * h.dt;
      v[i] = ((v[i] % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    }
    if (v[4] >= BACK) v[6] = (v[6] - 0.62 * h.dt + Math.PI * 2) % (Math.PI * 2);
    if (right(h, 0) && right(h, 1)) {
      const was = v[5]; v[5] += h.dt; if (was === 0) h.sfx('clock-tick', 0.9);
      if (v[5] >= LOCK) {
        v[5] = 0; v[4]++; v[7] = 2; h.tally(v[4], TIMES.length); h.sfx('judgement', 0.9); h.fx('strike'); h.shards(1);
        for (const k of h.husks) if (!k.variant.isBoss) k.takeForeignDamage(90);
        if (v[4] >= TIMES.length) { h.done(); return; }
        h.say(['It struck! They do not like it when it strikes. Next one is on the plate.', 'Good. That is an hour somebody has just been given back.', 'It is running BACKWARDS! And the second hand has woken up. Do not be under it!', 'Midnight. All it wants now is midnight.'][v[4] - 1]);
        if (v[4] === BACK) { v[6] = Math.PI; h.sfx('time-warp', 0.8); h.summon(isleHusk('fate', 'croupier')); h.summon(isleHusk('fate', 'joker')); }
      }
    } else v[5] = 0;
    h.progress((v[4] + v[5] / LOCK) / TIMES.length);
  },
  focus: (v, _who, see) => { if (v.v[4] < TIMES.length) CRANKS.forEach((c, i) => see(i, c.x, c.y, right(v, i) ? 'That is right. Let go!' : i ? 'Crank the MINUTE hand' : 'Crank the HOUR hand', right(v, i) ? 1 : 0, 72)); },
  use: (h, i, p) => { if (p.bot && right(h, i)) return; h.v[2 + i] = 0.1; },
  jobs: (h, p) => {
    if (h.v[4] >= TIMES.length) return [];
    // Stop a little inside it, not on the edge.
    const off = (i: number): boolean => Math.abs(wrap(h.v[i] - wants(h, i))) > NEAR * 0.55, all = CRANKS.map((c, i): Job => ({ key: `crank${i}`, x: c.x, y: c.y + 26, work: off(i), near: 26 }));
    if (h.party > 1) return nearFirst(p, all);
    const here = dist(p, all[0]) < 60 ? 0 : dist(p, all[1]) < 60 ? 1 : -1;
    return [here >= 0 && off(here) ? all[here] : off(0) ? all[0] : all[1]];
  },
  // While it is striking they stand and listen.
  pace: (h, k) => (h.v[7] > 0 && !k.variant.isBoss ? 0.08 : 1),
  anchor: () => ({ x: 600, y: 630, r: 170 }),
  harm: (v, x, y) => {
    for (const i of [0, 1]) if (v.v[2 + i] > 0) { const d = under(v, x, y, v.v[i], LEN[i]); if (d !== null && Math.abs(d) < 0.13) return 11; }
    if (v.v[4] >= BACK && v.v[4] < TIMES.length) { const d = under(v, x, y, v.v[6], 1); if (d !== null && Math.abs(d) < 0.1) return 13; }
    return 0;
  },
  danger: (v, x, y) => {
    const w = way(v);
    for (const i of [0, 1]) if (v.v[2 + i] > 0) { const d = under(v, x, y, v.v[i], LEN[i]); if (d !== null && d * w > -0.2 && d * w < 0.5) return true; }
    if (v.v[4] >= BACK && v.v[4] < TIMES.length) { const d = under(v, x, y, v.v[6], 1); if (d !== null && d < 0.2 && d > -0.6) return true; }
    return false;
  },
  // A hand as long as a cart does not stop for you.
  drift: (v, x, y) => {
    const w = way(v), push = (d: number | null, wide: number, sgn: number): Pt | null => { if (d === null || Math.abs(d) > wide) return null; const a = Math.atan2(x - DIAL.x, -(y - DIAL.y)); return { x: Math.cos(a) * sgn * 330 + Math.sin(a) * 90, y: Math.sin(a) * sgn * 330 - Math.cos(a) * 90 }; };
    for (const i of [0, 1]) if (v.v[2 + i] > 0) { const q = push(under(v, x, y, v.v[i], LEN[i]), 0.14, w); if (q) return q; }
    return v.v[4] >= BACK && v.v[4] < TIMES.length ? push(under(v, x, y, v.v[6], 1), 0.11, -1) : null;
  },
  goal: (v) => { const q = TIMES[v.v[4]]; return q ? `Set it to ${q.say}${right(v, 0) && right(v, 1) ? '. Hold it there!' : ''}` : null; },
  paint: ({ g, hi, air, v, t, ring, arrow, text, bar }) => {
    const n = Math.min(TIMES.length - 1, v.v[4]), done = v.v[4] >= TIMES.length, w = way(v), { x, y, rx, ry } = DIAL;
    // The face, let into the square. Roman numerals the size of doors.
    g.fillStyle(0x140c04, 0.85); g.fillEllipse(x, y + 4, rx * 2 + 26, ry * 2 + 24); g.fillStyle(GILT_DARK, 1); g.fillEllipse(x, y, rx * 2 + 16, ry * 2 + 14); g.fillStyle(GILT, 1); g.fillEllipse(x, y, rx * 2 + 9, ry * 2 + 8); g.fillStyle(0xefe4c8, 1); g.fillEllipse(x, y, rx * 2, ry * 2); g.fillStyle(0xe0d2ae, 1); g.fillEllipse(x, y, rx * 1.36, ry * 1.36); g.fillStyle(0xf4ead2, 1); g.fillEllipse(x, y, rx * 1.28, ry * 1.28);
    for (let i = 0; i < 60; i++) { const a = i * 6 * RAD, p = tip(a, 0.985), q = tip(a, i % 5 ? 0.95 : 0.92); g.lineStyle(i % 5 ? 2 : 4, 0x2a1c10, 1); g.lineBetween(p.x, p.y, q.x, q.y); }
    for (let i = 0; i < 12; i++) { const p = tip(i * 30 * RAD, 0.8); numeral(g, p.x, p.y, i || 12); }
    for (let i = 0; i < 8; i++) { const a = i * 45 * RAD, p = tip(a, 0.3), l = tip(a - 0.3, 0.12), r2 = tip(a + 0.3, 0.12); slab(g, [l, p, r2, { x, y }], i % 2 ? CARD_RED : 0x2a2430, 0, 0); }
    // Where they are wanted: gold, under the glass.
    if (!done) [0, 1].forEach((i) => { const a = wants(v, i), ok = right(v, i), k = 0.55 + 0.35 * Math.sin(t * 5), c = ok ? 0x3ad070 : 0xffa020; for (let d = 0.2; d < LEN[i]; d += 0.06) { const p = tip(a, d); g.fillStyle(c, k); g.fillCircle(p.x, p.y, i ? 5 : 7); } const e = tip(a, LEN[i]); g.fillStyle(0x140c04, 1); g.fillCircle(e.x, e.y, 15); g.fillStyle(c, 1); g.fillCircle(e.x, e.y, 12); g.fillStyle(0xfff4d0, 1); if (i) g.fillRect(e.x - 1.5, e.y - 8, 3, 16); else g.fillCircle(e.x, e.y, 5); });
    // The hands.
    const sweep = (a: number, len: number, dir: number) => { for (let i = 1; i < 7; i++) { const p = tip(a + dir * i * 0.07, len), q = tip(a + dir * (i - 1) * 0.07, len); g.fillStyle(0xff5a3a, 0.26 - i * 0.036); g.fillTriangle(x, y, p.x, p.y, q.x, q.y); } };
    [0, 1].forEach((i) => { if (v.v[2 + i] > 0) sweep(v.v[i], LEN[i], w); clockHand(g, hi, v.v[i], LEN[i], i ? 15 : 23, i ? 0x30384a : 0x7a1424, right(v, i)); });
    if (v.v[4] >= BACK && !done) { sweep(v.v[6], 1, -1); const p = tip(v.v[6], 1.0), q = tip(v.v[6] + Math.PI, 0.24); g.lineStyle(9, 0x140c04, 1); g.lineBetween(q.x, q.y, p.x, p.y); g.lineStyle(5, 0xff4a30, 1); g.lineBetween(q.x, q.y, p.x, p.y); g.fillStyle(0x140c04, 1); g.fillCircle(q.x, q.y, 15); g.fillStyle(0xff4a30, 1); g.fillCircle(q.x, q.y, 12); }
    g.fillStyle(0x140c04, 1); g.fillCircle(x, y, 19); g.fillStyle(GILT, 1); g.fillCircle(x, y, 16); g.fillStyle(GILT_LIT, 1); g.fillCircle(x - 4, y - 4, 6);
    // The time that is wanted, on a plate.
    slab(hi, [{ x: x - 128, y: 158 }, { x: x + 128, y: 158 }, { x: x + 140, y: 178 }, { x: x + 128, y: 198 }, { x: x - 128, y: 198 }, { x: x - 140, y: 178 }], 0x2a1410, 0x140c04, 4); hi.lineStyle(2, GILT, 1); hi.strokeRect(x - 122, 163, 244, 30); if (!done) text('time', x, 178, TIMES[n].say, 17, '#ffe08a'); brassBell(hi, x - 158, 160, 0.9, v.v[7] > 0 ? v.v[7] * 3 : 0); brassBell(hi, x + 158, 160, 0.9, v.v[7] > 0 ? v.v[7] * 3 + 1 : 0);
    if (v.v[5] > 0) bar(x, 212, 160, v.v[5] / LOCK, 0x5aff90);
    CRANKS.forEach((c, i) => {
      const ok = right(v, i), on = v.v[2 + i] > 0, col = i ? 0x4a6ac0 : 0xb02a3a;
      g.fillStyle(0x140c04, 1); g.fillRoundedRect(c.x - 31, c.y - 54, 62, 62, 8); g.fillStyle(0x5a3a20, 1); g.fillRoundedRect(c.x - 27, c.y - 50, 54, 54, 6); g.fillStyle(0x7a5430, 1); g.fillRect(c.x - 23, c.y - 47, 7, 48); handWheel(g, c.x, c.y - 24, 22, on ? t * 6 * w : 0, ok ? 0x3ad070 : col);
      // Which hand it is: a small one of the same shape.
      hi.fillStyle(0x140c04, 1); hi.fillCircle(c.x, c.y - 76, 17); hi.fillStyle(0xf4ead2, 1); hi.fillCircle(c.x, c.y - 76, 14); hi.lineStyle(i ? 3 : 6, i ? 0x30384a : 0x7a1424, 1); hi.lineBetween(c.x, c.y - 76, c.x + (i ? 5 : 4), c.y - 76 - (i ? 11 : 7));
      if (!done) { ring(c.x, c.y + 20, 42, ok ? 0x5aff90 : GILT_LIT); if (!ok && !on) arrow(c.x, c.y - 108 + Math.sin(t * 4) * 5, Math.PI / 2, GILT_LIT); }
    });
    if (v.v[7] > 0) glow(air, x, y, 260, GILT_LIT, 0.03 * v.v[7], 4);
  },
  onFx: () => ({ ms: 1100, paint: ({ air }, k) => { for (let i = 0; i < 3; i++) { const q = clamp01(k * 1.5 - i * 0.2); if (q > 0 && q < 1) { air.lineStyle(10 * (1 - q), GILT_LIT, 1 - q); air.strokeEllipse(DIAL.x, DIAL.y, q * 1500, q * 1100); } } } }),
};
function clockHand(g: G, hi: G, a: number, len: number, w: number, color: number, ok: boolean): void {
  const p = (d: number, side: number): Pt => { const q = tip(a, d), c = Math.cos(a), s = Math.sin(a); return { x: q.x + c * side, y: q.y + s * side }; };
  const shape = (k: number): Pt[] => [p(-0.16, w * 0.5 * k), p(0, w * 0.75 * k), p(len * 0.62, w * 0.5 * k), p(len * 0.7, w * 1.15 * k), p(len, 0), p(len * 0.7, -w * 1.15 * k), p(len * 0.62, -w * 0.5 * k), p(0, -w * 0.75 * k), p(-0.16, -w * 0.5 * k)];
  g.fillStyle(0x000000, 0.28); g.fillPoints(shape(1.1).map((q) => ({ x: q.x + 6, y: q.y + 9 })), true, true); slab(g, shape(1), ok ? 0x1e7a44 : color, 0x0c0806, 4); slab(g, shape(0.42), ok ? 0x5aff90 : mixC(color, 0xffffff, 0.3), 0, 0); void hi;
}
function numeral(g: G, x: number, y: number, n: number): void {
  const s = ['', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][n], w = [...s].reduce((a, c) => a + (c === 'I' ? 7 : 15), 0); let at = x - w / 2;
  g.lineStyle(4.5, 0x2a1c10, 1);
  for (const c of s) { if (c === 'I') { g.lineBetween(at + 3, y - 12, at + 3, y + 12); at += 7; } else { if (c === 'V') { g.lineBetween(at + 1, y - 12, at + 7, y + 12); g.lineBetween(at + 13, y - 12, at + 7, y + 12); } else { g.lineBetween(at + 1, y - 12, at + 13, y + 12); g.lineBetween(at + 13, y - 12, at + 1, y + 12); } at += 15; } }
}
