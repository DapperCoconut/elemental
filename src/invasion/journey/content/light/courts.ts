import { mixC, mulberry, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, isleHusk, toSegment, type Host, type Job, type Person, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_GROUND, T_WAIT, type Pt } from '../../JourneyTypes';
import { fillPts, spray, wobble } from '../kit';
import { minding, moth, nearFirst, noonAt } from './noon';

// ── 2. The sigil ─────────────────────────────────────────────────────

const HUB: Pt = { x: 600, y: 400 };
const pt = (deg: number, rx = 178, ry = 126): Pt => ({ x: HUB.x + Math.cos((deg * Math.PI) / 180) * rx, y: HUB.y + Math.sin((deg * Math.PI) / 180) * ry });
const T3 = [-90, 30, 150].map((a) => pt(a)), S5 = [-90, 54, 198, -18, 126].map((a) => pt(a));
const L = [pt(-90), pt(-150), pt(180, 90, 60), pt(150), pt(90)], R = [pt(-90), pt(-30), pt(0, 90, 60), pt(30), pt(90)];
/** Each figure is steps; a step is one stroke, or two that must be walked together. */
type Stroke = [Pt, Pt];
const FIG: Stroke[][][] = [
  T3.map((a, i): Stroke[] => [[a, T3[(i + 1) % 3]]]),
  S5.map((a, i): Stroke[] => [[a, S5[(i + 1) % 5]]]),
  L.slice(1).map((_, i): Stroke[] => [[L[i], L[i + 1]], [R[i], R[i + 1]]]),
];
const PEN = 92, FIRST = 4, LONGEST = 5;
/** How long a stroke lasts once it is walked. */
const keeps = (h: Host): number => [17, 27, h.party === 1 ? 44 : 25][Math.min(2, h.v[0])];
const between = ([a, b]: Stroke, k: number): Pt => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
/** v: [figures done, step, left pen 0–1, right pen 0–1, then seconds left in each walked step]. */
const sigilRaw: Script = {
  name: 'walk the sigil before its first stroke fades',
  crew: 2,
  begin: (h) => { h.v.push(0, 0, 0, 0, ...Array<number>(LONGEST).fill(0), 1); h.tally(0, 3); },
  tick: (h) => {
    const v = h.v, fig = FIG[v[0]];
    if (!fig) return;
    const step = fig[v[1]], hold = noonAt(h).part !== 'calm';
    step.forEach((s, i) => {
      if (v[2 + i] >= 1) return;
      const at = between(s, v[2 + i]);
      if (h.people.some((p) => dist(p, at) < 44)) { v[2 + i] = Math.min(1, v[2 + i] + (PEN * h.dt) / dist(s[0], s[1])); if (h.rnd() < h.dt * 3) h.sfx('sparkle', 0.35); if (v[2 + i] >= 1) h.sfx('crystal-chime', 0.7); }
    });
    // Drawn strokes fade, faster with a dead foot on them. The noon feeds them.
    for (let i = 0; i < v[1]; i++) {
      const feet = h.husks.filter((k) => fig[i].some((s) => toSegment(k, s[0], s[1]).d < 20)).length;
      if (!hold) v[FIRST + i] -= h.dt * (1 + 0.7 * Math.min(2, feet));
      if (v[FIRST + i] <= 0) { v[1] = 0; v[2] = 0; v[3] = 0; for (let n = 0; n < LONGEST; n++) v[FIRST + n] = 0; h.sfx('snap-back', 0.8); h.say('It went out behind you. From the first stroke again, and keep them off the lines!'); return; }
    }
    if (step.every((_, i) => v[2 + i] >= 1)) {
      v[FIRST + v[1]] = keeps(h); v[1]++; v[2] = 0; v[3] = 0;
      if (v[1] >= fig.length) {
        v[1] = 0; v[0]++; for (let n = 0; n < LONGEST; n++) v[FIRST + n] = 0;
        h.fx('bind', v[0]); h.sfx('incantation', 0.9); h.smite(HUB.x, HUB.y, 250, 170); h.tally(v[0], 3); h.shards(2);
        if (v[0] >= 3) { h.done(); return; }
        h.say(v[0] === 1 ? 'That is one mirror let go. Now the star: five strokes, no lifting.' : h.party === 1 ? 'Last one, and it has two halves. Walk one side, then the other.' : 'Last one, and it has two halves. Two of you, one down each side, together.');
        h.summon(null); h.summon(isleHusk('light', v[0] === 1 ? 'censor' : 'usher'));
      }
    }
    h.progress((v[0] + (v[1] + (v[2] + v[3]) / Math.max(1, step.length)) / fig.length) / 3);
  },
  jobs: (h, p) => {
    const v = h.v, step = FIG[v[0]]?.[v[1]];
    if (!step) return [];
    const out = step.flatMap((s, i): Job[] => { if (v[2 + i] >= 1) return []; const l = dist(s[0], s[1]), at = between(s, Math.min(1, v[2 + i] + 26 / l)); return [{ key: `pen${i}`, ...at, near: 7 }]; });
    // Each keeps to their own side.
    if (out.length > 1 && !p.bot && p.x > HUB.x + 30) out.reverse();
    return out;
  },
  anchor: () => ({ ...HUB, r: 210 }),
  goal: (v) => (v.v[0] === 2 ? 'Two halves: walk both sides at the same time' : v.v[1] > 0 ? 'Keep walking the light. Do not let the first stroke fade' : null),
  paint: ({ g, hi, air, v, t, ring, arrow }) => {
    const n = v.v[0], fig = FIG[n], life = [17, 27, 44][Math.min(2, n)];
    for (let i = 0; i < 3; i++) { // Three great candles for three mirrors let go.
      const x = 546 + i * 54, y = 142, on = i < n; g.fillStyle(0x0a0a1a, 0.4); g.fillEllipse(x, y + 14, 44, 14); g.fillStyle(0x1a1430, 1); g.fillCircle(x, y, 18); g.fillStyle(on ? 0x8a7aff : 0x5a5a78, 1); g.fillCircle(x, y, 15); g.lineStyle(3, on ? 0xffffff : 0x9a9ab8, 1);
      const k = [3, 5, 4][i], pts = Array.from({ length: k }, (_, q) => { const a = (q / k) * 6.283 * (k === 5 ? 2 : 1) - 1.571; return { x: x + Math.cos(a) * 9, y: y + Math.sin(a) * 9 }; }); pts.forEach((p, q) => { const b = pts[(q + 1) % k]; g.lineBetween(p.x, p.y, b.x, b.y); });
    }
    if (!fig) return;
    // The whole figure, scratched in chalk, numbered by its nodes.
    fig.forEach((step, i) => step.forEach((s) => {
      const m = Math.ceil(dist(s[0], s[1]) / 15);
      for (let k = 0; k < m; k++) { const a = between(s, k / m), b = between(s, (k + 0.55) / m); g.lineStyle(6, 0x1a1430, 0.55); g.lineBetween(a.x, a.y, b.x, b.y); g.lineStyle(3, i === v.v[1] ? 0xffffff : 0xd8d4f4, i === v.v[1] ? 0.95 : 0.55); g.lineBetween(a.x, a.y, b.x, b.y); }
      for (const e of s) { g.fillStyle(0x1a1430, 0.9); g.fillCircle(e.x, e.y, 12); g.fillStyle(0xb8b0e8, 1); g.fillCircle(e.x, e.y, 9); g.fillStyle(0x1a1430, 1); g.fillCircle(e.x, e.y, 4); }
      if (i < v.v[1]) { const k = clamp01(v.v[FIRST + i] / life * 1.2), low = v.v[FIRST + i] < 5 ? 0.45 + 0.55 * Math.abs(Math.sin(t * 9)) : 1; fire(g, hi, s[0], s[1], t, k, low); }
    }));
    fig[v.v[1]]?.forEach((s, i) => {
      const k = v.v[2 + i], at = between(s, k), a = Math.atan2(s[1].y - s[0].y, s[1].x - s[0].x);
      if (k > 0) fire(g, hi, s[0], at, t, 1, 1);
      if (k >= 1) return;
      ring(at.x, at.y, 36, i ? 0xffb0e0 : 0xb0c0ff); arrow(at.x + Math.cos(a) * 52, at.y + Math.sin(a) * 52, a, 0xffffff, 0.7 + 0.3 * Math.sin(t * 7));
      for (let q = 0; q < 6; q++) { const b = t * 4 + q * 1.047; hi.fillStyle(q % 2 ? 0xffffff : i ? 0xffb0e0 : 0xb0c0ff, 1); hi.fillCircle(at.x + Math.cos(b) * 15, at.y + Math.sin(b) * 9 - 5, 3.4); }
      air.fillStyle(i ? 0xffb0e0 : 0xb0c0ff, 0.25); air.fillCircle(at.x, at.y - 4, 24 + Math.sin(t * 9) * 3); air.fillStyle(0xffffff, 1); air.fillCircle(at.x, at.y - 4, 7);
    });
  },
  onFx: (_k, [n]) => ({ ms: 1000, sound: 'portal', paint: ({ g, air }, k) => {
    for (const s of FIG[Math.max(0, n - 1)].flat()) { const f = (p: Pt) => ({ x: HUB.x + (p.x - HUB.x) * (1 + k * 0.7), y: HUB.y + (p.y - HUB.y) * (1 + k * 0.7) }), a = f(s[0]), b = f(s[1]); g.lineStyle(18 * (1 - k), 0x8a7aff, 0.7 * (1 - k)); g.lineBetween(a.x, a.y, b.x, b.y); g.lineStyle(7 * (1 - k), 0xffffff, 1 - k); g.lineBetween(a.x, a.y, b.x, b.y); }
    air.fillStyle(0xd8d0ff, 0.45 * (1 - k)); air.fillEllipse(HUB.x, HUB.y, 520 * (0.6 + k * 0.6), 360 * (0.6 + k * 0.6));
  } }),
};
export const sigil = minding(sigilRaw);
/** A stroke of cold fire. */
function fire(g: G, hi: G, a: Pt, b: Pt, t: number, k: number, blink: number): void {
  for (const [w, c, al] of [[20, 0x4a3ac8, 0.35], [10, 0x8a8aff, 0.8], [4, 0xffffff, 1]] as const) { g.lineStyle(w * (0.35 + 0.65 * k), c, al * blink); g.lineBetween(a.x, a.y, b.x, b.y); }
  const n = Math.floor((dist(a, b) / 26) * (0.3 + 0.7 * k)); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u, h = (12 + Math.sin(t * 9 + i * 2) * 5) * k; hi.fillStyle(0x8a8aff, 0.85 * blink); hi.fillTriangle(x - 5, y + 2, x + 5, y + 2, x + Math.sin(t * 7 + i) * 4, y - h); hi.fillStyle(0xf0f0ff, blink); hi.fillTriangle(x - 2.4, y + 1, x + 2.4, y + 1, x + Math.sin(t * 7 + i) * 2, y - h * 0.55); }
}

// ── 3. Mix the night ─────────────────────────────────────────────────

const R1 = 1, B1 = 2, Y1 = 4;
const VATS: (Pt & { c: number })[] = [{ x: 400, y: 560, c: R1 }, { x: 690, y: 590, c: B1 }, { x: 960, y: 520, c: Y1 }];
export const PAINTS: Record<number, number> = { 0: 0xd8d0c4, 1: 0xd8303a, 2: 0x2a56d8, 4: 0xf4c428, 3: 0x6a3ac0, 6: 0x2a9a5a, 5: 0xf08a28 };
/** The wall, in six pieces: which paint, and what is under the whitewash. */
const WALL = { x: 342, y: 112, w: 516, h: 176 }, CELL = WALL.w / 6;
const WANT = [3, 5, 3, 6, 2, 6];
const cellX = (i: number): number => WALL.x + CELL * (i + 0.5);
const FACE = 362;
const coats = (h: Host): number => (h.party < 4 ? 1 : 2);
/** v: [pieces done, which piece is being whitewashed (−1), how far, then paint on each of six, then what is in each bucket, then pouring (s) for each]. th: the buckets. */
const muralRaw: Script = {
  name: 'mix two paints and fill the night in by number',
  crew: 3,
  begin: (h) => { h.v.push(0, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); for (let i = 0; i < Math.min(3, h.party); i++) h.th.push([540 + i * 58, 466, T_GROUND, 0]); h.tally(0, 6); },
  tick: (h) => {
    const v = h.v, need = (c: number) => WANT.some((w, i) => w === c && v[3 + i] < 1);
    // Two buckets touch, and both come away mixed.
    h.th.forEach((a, i) => h.th.forEach((b, j) => {
      if (j <= i || a[2] !== T_CARRIED || b[2] !== T_CARRIED || Math.hypot(a[0] - b[0], a[1] - b[1]) > 46) return;
      const c = v[9 + i], d = v[9 + j], mix = c | d;
      if (!c || !d || c === d || mix === 7 || !need(mix) || (c | d) === c || (c | d) === d) return;
      v[9 + i] = v[9 + j] = mix; h.fx('slosh', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, mix); h.sfx('slime-splat', 0.7);
    }));
    const man = h.husks.find((k) => k.variant.id === isleHusk('light', 'censor')), at = man ? [0, 1, 2, 3, 4, 5].filter((i) => v[3 + i] > 0).sort((a, b) => Math.abs(cellX(a) - man.x) - Math.abs(cellX(b) - man.x))[0] : undefined;
    if (man && at !== undefined && Math.abs(man.x - cellX(at)) < 40 && man.y < FACE + 40) {
      if (v[1] !== at) { v[1] = at; v[2] = 0; }
      v[2] += h.dt / 6;
      if (v[2] >= 1) { if (v[3 + at] >= 1) v[0]--; v[3 + at] = 0; v[1] = -1; v[2] = 0; h.sfx('ui-drop', 0.8); h.say('He has painted it out! Get him away from the wall!'); h.tally(v[0], 6); }
    } else { v[1] = -1; v[2] = 0; }
    h.progress(v.slice(3, 9).reduce((a, b) => a + b, 0) / 6);
    if (v[0] >= 6) h.done();
  },
  lure: (h, k) => { if (k.variant.id !== isleHusk('light', 'censor')) return null; const i = [0, 1, 2, 3, 4, 5].filter((n) => h.v[3 + n] > 0).sort((a, b) => Math.abs(cellX(a) - k.x) - Math.abs(cellX(b) - k.x))[0]; return i === undefined ? null : { x: cellX(i), y: FACE }; },
  focus: (v, who, see) => {
    const b = v.carrying(who);
    if (b < 0) { v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(i, q[0], q[1], 'Take a bucket'); }); return; }
    const c = v.v[9 + b];
    VATS.forEach((q, i) => { if (!(c & q.c)) see(10 + i, q.x, q.y + 20, c ? 'Mix it in' : 'Dip the bucket', v.v[12 + b], 70); });
    WANT.forEach((w, i) => { if (c && v.v[3 + i] < 1) see(20 + i, cellX(i), FACE, w === c ? 'Throw it!' : 'Not that colour', w === c ? v.v[12 + b] : 0, 62); });
  },
  use: (h, key, p) => {
    const v = h.v, b = h.carrying(p.id);
    if (key < 10) { h.take(key, p.id); return; }
    if (b < 0) return;
    if (key >= 20 && WANT[key - 20] !== v[9 + b]) { if (p.tap) h.sfx('ui-denied', 0.5); return; }
    v[12 + b] += (h.dt / 0.55) * p.rate;
    if (v[12 + b] < 1) return;
    v[12 + b] = 0;
    if (key < 20) { const c = VATS[key - 10].c; v[9 + b] = (v[9 + b] | c) === 7 || v[9 + b] === 3 || v[9 + b] === 5 || v[9 + b] === 6 ? c : v[9 + b] | c; h.fx('slosh', p.x, p.y - 20, v[9 + b]); h.sfx('splash', 0.5); return; }
    const i = key - 20, was = v[3 + i];
    v[3 + i] = Math.min(1, was + 1 / coats(h)); h.fx('throw', p.x, p.y - 20, cellX(i), WALL.y + WALL.h * 0.5, v[9 + b]); v[9 + b] = 0; h.sfx('slime-splat', 0.8);
    if (was < 1 && v[3 + i] >= 1) {
      v[0]++; h.tally(v[0], 6); h.shards(1);
      if (v[0] === 3 || (v[0] === 5 && h.party > 1)) { h.summon(isleHusk('light', 'censor')); h.say(v[0] === 3 ? 'That one has a roller. He is going to paint it all out again.' : 'Another one with a roller!'); }
    }
  },
  jobs: (h, p) => {
    const v = h.v, b = h.carrying(p.id);
    if (b < 0) return nearFirst(p, h.th.flatMap((q, i): Job[] => (q[2] === T_GROUND ? [{ key: `bucket${i}`, x: q[0], y: q[1], work: true }] : [])));
    // Which piece this bucket is for: the ones other buckets are not already on.
    const left = [0, 1, 2, 3, 4, 5].filter((i) => v[3 + i] < 1), rank = h.th.slice(0, b).filter((q) => q[2] === T_CARRIED).length;
    if (!left.length) return [];
    const c = v[9 + b], fits = left.filter((i) => WANT[i] === c), i = fits.length ? fits[rank % fits.length] : left[(rank * 2) % left.length], want = WANT[i];
    if (c === want) return [{ key: `throw${b}`, x: cellX(i), y: FACE + 8, work: true, near: 22 }];
    const missing = VATS.filter((q) => (want & q.c) && ((c & ~want) || !(c & q.c)));
    const vat = nearFirst(p, missing.map((q): Job => ({ key: `vat${b}`, x: q.x, y: q.y + 34, work: true, near: 24 })))[0];
    return vat ? [vat] : [];
  },
  anchor: () => ({ x: 620, y: 440, r: 190 }),
  speed: (v, who) => (who >= 0 && v.carrying(who) >= 0 ? 0.94 : 1),
  goal: (v) => { if (v.v[1] >= 0) return 'He is whitewashing it! Stop him!'; const b = v.carrying(v.mySlot), c = b < 0 ? 0 : v.v[9 + b]; return b < 0 ? null : c === 0 ? 'Dip it in a vat, then in another' : WANT.some((w, i) => w === c && v.v[3 + i] < 1) ? 'Throw it on the piece with that colour' : 'Dip it in a second vat to mix it'; },
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    nightWall(air, v, t);
    const mine = v.carrying(v.mySlot), held = mine < 0 ? 0 : v.v[9 + mine];
    WANT.forEach((w, i) => {
      if (v.v[3 + i] >= 1) return;
      const x = cellX(i), ok = held === w;
      g.fillStyle(0x3a3028, 0.35); g.fillEllipse(x, FACE + 4, 70, 18); fillPts(g, wobble(x, FACE + 2, 26, 9, 0, i, 0.12), PAINTS[w], 0.95);
      if (ok) { ring(x, FACE + 2, 34, 0xffffff); arrow(x, FACE - 38 + Math.sin(t * 6) * 5, -Math.PI / 2, 0xffffff); }
    });
    if (v.v[1] >= 0) { const x = cellX(v.v[1]); bar(x, FACE - 44, 70, v.v[2], 0xffffff); ring(x, FACE, 44, 0xff5a4a); }
    VATS.forEach((q, i) => {
      const c = PAINTS[q.c], use = mine >= 0 && !(held & q.c) && WANT.some((w, n) => v.v[3 + n] < 1 && (w & q.c) && (held === 0 || (held | q.c) === w));
      g.fillStyle(0x0a0808, 0.4); g.fillEllipse(q.x, q.y + 24, 120, 36); g.fillStyle(0x24160c, 1); g.fillRoundedRect(q.x - 46, q.y - 30, 92, 54, 14); g.fillStyle(0x9a6a3a, 1); g.fillRoundedRect(q.x - 42, q.y - 28, 84, 48, 11);
      for (let k = -3; k <= 3; k++) { g.lineStyle(2, 0x5a3818, 0.8); g.lineBetween(q.x + k * 12, q.y - 24, q.x + k * 12, q.y + 19); } for (const dy of [-14, 9]) { g.fillStyle(0x3a3a44, 1); g.fillRect(q.x - 44, q.y + dy, 88, 6); g.fillStyle(0x8a8a98, 1); g.fillRect(q.x - 42, q.y + dy + 1, 84, 2); }
      g.fillStyle(0x24160c, 1); g.fillEllipse(q.x, q.y - 28, 94, 36); g.fillStyle(mixC(c, 0x000000, 0.35), 1); g.fillEllipse(q.x, q.y - 28, 84, 29); fillPts(g, wobble(q.x, q.y - 27, 39, 12, t * 2, i * 3, 0.05), c, 1); g.fillStyle(mixC(c, 0xffffff, 0.6), 0.9); g.fillEllipse(q.x - 14, q.y - 32, 26, 6);
      for (let k = 0; k < 3; k++) { const u = (t * 0.7 + k / 3) % 1; g.lineStyle(2, mixC(c, 0xffffff, 0.5), 1 - u); g.strokeEllipse(q.x + Math.sin(k * 4) * 22, q.y - 27, u * 20, u * 8); } for (let k = 0; k < 3; k++) { g.fillStyle(c, 1); g.fillRoundedRect(q.x - 30 + k * 24, q.y - 16, 7, 14 + ((k * 7 + i * 5) % 16), 3); }
      const a = t * 0.8 + i; hi.lineStyle(7, 0x24160c, 1); hi.lineBetween(q.x + Math.cos(a) * 16, q.y - 30 + Math.sin(a) * 6, q.x + Math.cos(a) * 26 + 6, q.y - 76); hi.lineStyle(4, 0xc89a60, 1); hi.lineBetween(q.x + Math.cos(a) * 16, q.y - 30 + Math.sin(a) * 6, q.x + Math.cos(a) * 26 + 6, q.y - 76);
      if (use) { ring(q.x, q.y + 26, 46, 0xffffff); arrow(q.x, q.y - 92 + Math.sin(t * 5) * 5, Math.PI / 2, c); }
    });
    v.th.forEach((q, i) => { const up = q[2] === T_CARRIED ? 44 : 2; bucket(q[2] === T_CARRIED ? hi : g, q[0], q[1] - up, v.v[9 + i], t); if (q[2] === T_GROUND) ring(q[0], q[1] + 4, 28, 0xffffff); if (v.v[12 + i] > 0.05) bar(q[0], q[1] - 74, 44, v.v[12 + i], PAINTS[v.v[9 + i]]); });
  },
  onFx: (kind, n) => kind === 'throw' ? { ms: 620, paint: ({ air }, k) => { const [x, y, x2, y2, c] = n, col = PAINTS[c]; const q = Math.min(1, k * 2); if (q < 1) for (let i = 0; i < 9; i++) { const u = clamp01(q - i * 0.03); air.fillStyle(col, 1); air.fillCircle(x + (x2 - x) * u + Math.sin(i * 5) * 8 * u, y + (y2 - y) * u - Math.sin(u * 3.14) * 40 + Math.cos(i * 7) * 6, 11 - i); } else spray(air, x2, y2, (k - 0.5) * 2, 60, 14, col); } }
    : { ms: 420, paint: ({ hi }, k) => spray(hi, n[0], n[1], k, 46, 10, PAINTS[n[2]] ?? 0xffffff) },
};
export const mural = minding(muralRaw);
function bucket(g: G, x: number, y: number, c: number, t: number): void {
  g.lineStyle(3, 0x2a2430, 1); g.beginPath(); g.arc(x, y - 9, 15, Math.PI, 0); g.strokePath(); g.fillStyle(0x16121a, 1); g.fillTriangle(x - 18, y - 11, x + 18, y - 11, x + 12, y + 16); g.fillTriangle(x - 18, y - 11, x + 12, y + 16, x - 12, y + 16); g.fillStyle(0x8a90a4, 1); g.fillTriangle(x - 15, y - 9, x + 15, y - 9, x + 10, y + 13); g.fillTriangle(x - 15, y - 9, x + 10, y + 13, x - 10, y + 13); g.fillStyle(0xc8d0e0, 1); g.fillTriangle(x - 13, y - 8, x - 8, y - 8, x - 8, y + 11);
  g.fillStyle(0x16121a, 1); g.fillEllipse(x, y - 10, 37, 14); g.fillStyle(c ? PAINTS[c] : 0x4a4a5a, 1); g.fillEllipse(x, y - 10, 31, 10); if (!c) return; g.fillStyle(0xffffff, 0.5); g.fillEllipse(x - 5, y - 12, 12, 3); g.fillStyle(PAINTS[c], 1); g.fillRoundedRect(x + 5, y - 7, 6, 11 + Math.sin(t * 3) * 2, 3);
}
/** Auriel's noon, whitewashed, and the night coming up through it a piece at a time. */
function nightWall(g: G, v: View, t: number): void {
  const { x, y, w, h } = WALL, r = mulberry(77);
  g.fillStyle(0x2a1a08, 1); g.fillRect(x - 14, y - 14, w + 28, h + 28); g.fillStyle(0xd8a440, 1); g.fillRect(x - 10, y - 10, w + 20, h + 20); g.fillStyle(0xffe49a, 1); g.fillRect(x - 10, y - 10, w + 20, 4); g.fillStyle(0x2a1a08, 1); g.fillRect(x - 3, y - 3, w + 6, h + 6);
  const stars = Array.from({ length: 40 }, () => ({ x: x + r() * w, y: y + r() * h * 0.62, s: 1 + r() * 2.2 }));
  for (let i = 0; i < 6; i++) {
    const cx = x + i * CELL, k = v.v[3 + i] ?? 0, c = PAINTS[WANT[i]], wash = v.v[1] === i ? v.v[2] : 0;
    g.fillStyle(0xf4eee0, 1); g.fillRect(cx, y, CELL, h);
    for (let n = 0; n < 5; n++) { g.fillStyle(0xe4dccc, 0.8); g.fillRect(cx + 4, y + 8 + n * 34 + ((i * 13) % 11), CELL - 8, 9); }
    if (k > 0) {
      const top = h * (1 - k);
      g.fillStyle(mixC(c, 0x0a0a2a, 0.45), 1); g.fillRect(cx, y + top, CELL, h - top); g.fillStyle(c, 0.75); g.fillRect(cx, y + Math.max(top, h * 0.5), CELL, h - Math.max(top, h * 0.5));
      for (const s of stars) if (s.x > cx + 3 && s.x < cx + CELL - 3 && s.y > y + top) { const b = 0.6 + 0.4 * Math.sin(t * 3 + s.x); g.fillStyle(0xffffff, b); g.fillCircle(s.x, s.y, s.s); }
      if (i === 1 && k >= 1) { for (let n = 3; n > 0; n--) { g.fillStyle(0xfff0c0, 0.13); g.fillCircle(cx + CELL / 2, y + 56, 24 + n * 8); } g.fillStyle(0xfff4d0, 1); g.fillCircle(cx + CELL / 2, y + 56, 25); g.fillStyle(0xe0c890, 1); g.fillCircle(cx + CELL / 2 + 8, y + 50, 5); g.fillCircle(cx + CELL / 2 - 9, y + 64, 4); }
      const base = y + h; for (let n = 0; n < 3; n++) { const hx = cx + 14 + n * 28, hh = 26 + ((i * 37 + n * 23) % 34); if (hh > h * k) continue; g.fillStyle(0x0a0a20, 1); if (i === 4) { g.lineStyle(3, 0xa8d0ff, 0.6 + 0.3 * Math.sin(t * 2 + n)); g.lineBetween(cx + 8 + n * 6, base - 12 - n * 13, cx + 50 + n * 9, base - 12 - n * 13); } else { g.fillRect(hx - 11, base - hh, 22, hh); g.fillTriangle(hx - 14, base - hh, hx + 14, base - hh, hx, base - hh - 13); g.fillStyle(0xffd86a, 1); g.fillRect(hx - 5, base - hh + 8, 5, 6); } }
      g.fillStyle(c, 1); if (k < 1) for (let n = 0; n < 7; n++) g.fillCircle(cx + 6 + n * 12, y + top + Math.sin(n * 2 + i) * 3, 7);
    }
    if (wash > 0) { g.fillStyle(0xffffff, 0.95); g.fillRect(cx, y, CELL, h * wash); for (let n = 0; n < 6; n++) g.fillRoundedRect(cx + 4 + n * 14, y + h * wash - 4, 7, 12 + ((n * 7) % 15), 3); }
    if (k < 1) { // The number, and the paint that goes with it.
      const mx = cx + CELL / 2, my = y + 62; g.fillStyle(0x2a1a2a, 1); g.fillCircle(mx, my, 23); g.fillStyle(c, 1); g.fillCircle(mx, my, 20); g.fillStyle(mixC(c, 0xffffff, 0.45), 1); g.fillEllipse(mx - 6, my - 8, 14, 8);
      const parts = VATS.filter((q) => WANT[i] & q.c); parts.forEach((q, n) => { const px = mx + (n - (parts.length - 1) / 2) * 32, py = my + 48; g.fillStyle(0x2a1a2a, 1); g.fillCircle(px, py, 11); g.fillStyle(PAINTS[q.c], 1); g.fillCircle(px, py, 8.5); }); if (parts.length > 1) { g.lineStyle(4, 0x2a1a2a, 1); g.lineBetween(mx - 4, my + 48, mx + 4, my + 48); g.lineBetween(mx, my + 44, mx, my + 52); }
    }
    g.lineStyle(3, 0x8a7a6a, k >= 1 ? 0.15 : 0.9); if (i) for (let n = 0; n < 9; n++) g.lineBetween(cx, y + n * 20, cx, y + n * 20 + 11);
  }
  // The planks the painters left.
  for (const px of [x - 24, x + w / 2, x + w + 24]) { g.fillStyle(0x24140a, 1); g.fillRect(px - 5, y - 24, 10, h + 62); g.fillStyle(0xa87440, 1); g.fillRect(px - 3, y - 22, 5, h + 58); } g.fillStyle(0x24140a, 1); g.fillRect(x - 40, y + h + 14, w + 80, 12); g.fillStyle(0xc89458, 1); g.fillRect(x - 38, y + h + 16, w + 76, 6);
  if ((v.v[0] ?? 0) >= 3) for (let i = 0; i < 3; i++) moth(g, x + w / 2 + Math.cos(t * 0.6 + i * 2) * 200, y + 60 + Math.sin(t * 1.1 + i) * 40, t * 10 + i, 1.1);
}

// ── 4. The assembly line ─────────────────────────────────────────────

const BELT = 246, IN = 70, OUT = 1130, FIT = 296, LEVER: Pt = { x: 150, y: 350 };
/** Head, arms, wheel, heart. */
const BINS: Pt[] = [{ x: 350, y: 420 }, { x: 600, y: 386 }, { x: 800, y: 386 }, { x: 1000, y: 376 }], PART_C = [0x5ac8e8, 0xf0a040, 0x9ad05a, 0xf05a78];
const TROLLEYS = 4, UNIT = 5, PARTS = UNIT + TROLLEYS * 3, SLOTS = 4;
const quota = (h: Host): number => [0, 5, 6, 8, 9][Math.min(4, h.party)];
const lacks = (v: View, u: number): number => v.v[UNIT + u * 3 + 1] & ~v.v[UNIT + u * 3 + 2];
/** v: [finished, lever held (s), secs to the next, how many sent, marching (s), then for each of 4 on the belt: x (−1 none), what it wants (bits), what it has (bits); then what each of the 4 parts in play is]. th: parts in arms. */
const lineRaw: Script = {
  name: 'the right part on the right automaton as it goes by',
  crew: 2,
  begin: (h) => { h.v.push(0, 0, 1, 0, 0); for (let i = 0; i < TROLLEYS; i++) h.v.push(-1, 0, 0); for (let i = 0; i < SLOTS; i++) { h.v.push(0); h.th.push([0, -200, T_WAIT, 0]); } h.tally(0, quota(h)); },
  tick: (h) => {
    const v = h.v, late = v[0] >= quota(h) / 2, slow = v[1] > 0;
    v[1] = Math.max(0, v[1] - h.dt); v[2] -= h.dt * (slow ? 0.4 : 1);
    if (v[4] > 0) { v[4] -= h.dt; if (v[4] <= 0) { v[4] = 0; h.smite(h.def.den.x, h.def.den.y, 150, 120); h.fx('punch', h.def.den.x, h.def.den.y); h.sfx('hammer-forge', 0.9); } }
    for (let u = 0; u < TROLLEYS; u++) {
      const n = UNIT + u * 3;
      if (v[n] < 0) {
        if (v[2] <= 0) {
          const a = Math.floor(h.rnd() * 4), b = (a + 1 + Math.floor(h.rnd() * 3)) % 4;
          v[n] = IN; v[n + 1] = (1 << a) | (late ? 1 << b : 0); v[n + 2] = 0; v[3]++; v[2] = (h.party === 1 ? 8 : 5.4) + (late ? 1.4 : 0); h.sfx('gear-turn', 0.4);
        }
        continue;
      }
      v[n] += (h.party === 1 ? 46 : late ? 66 : 58) * (slow ? 0.35 : 1) * h.dt;
      if (!lacks(h, u)) {
        const x = v[n]; v[n] = -1; v[0]++; h.tally(v[0], quota(h)); h.shards(1); h.fx('march', x, h.def.den.x, h.def.den.y); h.sfx('robot-power', 0.8); v[4] = 1.5;
        if (v[0] >= quota(h)) { h.done(); return; }
        if (v[0] === Math.ceil(quota(h) / 2)) h.say('Now it is sending them through with two bits missing. The lever at the front slows the belt.');
      } else if (v[n] >= OUT) { v[n] = -1; h.fx('crush', OUT - 10, BELT); h.sfx('clang', 0.9); h.summon(null); if (h.rnd() < 0.5) h.say(['Into the crusher. They come back worse.', 'Missed one. It will hold that against us.'][Math.floor(h.rnd() * 2)]); }
    }
    h.progress(v[0] / quota(h));
  },
  dropped: (h, i) => { h.th[i] = [0, -200, T_WAIT, 0]; },
  focus: (v, who, see) => {
    const c = v.carrying(who), k = c < 0 ? -1 : v.v[PARTS + c];
    if (c >= 0) for (let u = 0; u < TROLLEYS; u++) if (v.v[UNIT + u * 3] >= 0 && lacks(v, u) & (1 << k)) see(20 + u, v.v[UNIT + u * 3], FIT, 'Fit it!', 0, 84);
    BINS.forEach((b, i) => { if (i !== k) see(i, b.x, b.y, `Take ${['a head', 'arms', 'a wheel', 'a heart'][i]}`, 0, 62); });
    if (c < 0) see(10, LEVER.x, LEVER.y, v.v[1] > 0 ? 'Belt slowed' : 'Lean on the lever', 0, 66);
  },
  use: (h, key, p) => {
    const v = h.v, c = h.carrying(p.id);
    if (key === 10) { v[1] = 0.35; return; }
    if (key < 10) {
      if (c >= 0) { if (p.tap || p.bot) { v[PARTS + c] = key; h.sfx('ui-equip', 0.5); } return; }
      const i = h.th.findIndex((q) => q[2] === T_WAIT); if (i < 0) return; h.th[i] = [p.x, p.y, T_GROUND, 0]; v[PARTS + i] = key; h.take(i, p.id); return;
    }
    if (c < 0) return;
    const u = key - 20; if (!(lacks(h, u) & (1 << v[PARTS + c]))) return;
    v[UNIT + u * 3 + 2] |= 1 << v[PARTS + c]; h.th[c] = [0, -200, T_WAIT, 0]; h.fx('fit', v[UNIT + u * 3], BELT); h.sfx('hammer-forge', 0.6);
  },
  jobs: (h, p) => {
    const v = h.v, c = h.carrying(p.id), up = [0, 1, 2, 3].filter((u) => v[UNIT + u * 3] >= 0 && lacks(h, u)).sort((a, b) => v[UNIT + b * 3] - v[UNIT + a * 3]);
    if (c >= 0) {
      const k = v[PARTS + c], u = up.find((q) => lacks(h, q) & (1 << k) && v[UNIT + q * 3] < OUT - 30);
      if (u !== undefined) { const x = v[UNIT + u * 3], lead = Math.min(110, Math.abs(p.x - x) * 0.3); return [{ key: `fit${c}`, x: Math.min(1100, x + lead), y: FIT + 8, work: Math.abs(p.x - x) < 66, near: 14 }]; }
      // Nobody wants it: change it for one that somebody does.
      const n = wanted(h, p, up); return n.length ? n : [{ key: `hold${c}`, x: 620, y: FIT + 40 }];
    }
    const out = wanted(h, p, up);
    if (h.party > 2 && up.some((u) => v[UNIT + u * 3] > 780)) out.push({ key: 'lever', ...LEVER, work: true, near: 28 });
    if (!out.length) out.push({ key: `by${p.id}`, x: 560, y: FIT + 40 });
    return out;
  },
  anchor: () => ({ x: 620, y: 470, r: 190 }),
  goal: (v) => { const c = v.carrying(v.mySlot); return c < 0 ? null : ['A head: find one without', 'Arms: find one without', 'A wheel: find one without', 'A heart: find one without'][v.v[PARTS + c]]; },
  paint: ({ g, hi, air, v, t, ring, arrow }) => {
    const slow = v.v[1] > 0, run = t * (slow ? 20 : 58);
    // The belt.
    g.fillStyle(0x0a0a10, 0.4); g.fillRect(IN - 50, BELT + 34, OUT - IN + 100, 22); g.fillStyle(0x14121a, 1); g.fillRoundedRect(IN - 56, BELT + 2, OUT - IN + 112, 42, 18); g.fillStyle(0x3a3644, 1); g.fillRoundedRect(IN - 52, BELT + 5, OUT - IN + 104, 22, 11); g.fillStyle(0x6a5030, 1); g.fillRect(IN - 40, BELT + 29, OUT - IN + 80, 11); g.fillStyle(0xc8963a, 1); g.fillRect(IN - 40, BELT + 29, OUT - IN + 80, 3);
    for (let x = IN - 44 + (run % 34); x < OUT + 44; x += 34) { g.lineStyle(3, 0x201c28, 1); g.lineBetween(x, BELT + 6, x - 7, BELT + 26); } for (let x = IN - 20; x < OUT + 40; x += 62) { g.fillStyle(0x14121a, 1); g.fillCircle(x, BELT + 35, 9); g.fillStyle(0xd8a440, 1); g.fillCircle(x, BELT + 35, 6.5); const a = run * 0.09; g.lineStyle(2, 0x5a3a10, 1); g.lineBetween(x - Math.cos(a) * 5, BELT + 35 - Math.sin(a) * 5, x + Math.cos(a) * 5, BELT + 35 + Math.sin(a) * 5); }
    { // Where they come from, and where the unfinished ones go.
      hi.fillStyle(0x14121a, 1); hi.fillRoundedRect(IN - 74, BELT - 78, 74, 126, 10); hi.fillStyle(0xb8823a, 1); hi.fillRoundedRect(IN - 70, BELT - 74, 66, 118, 8); hi.fillStyle(0x14121a, 1); hi.fillRoundedRect(IN - 34, BELT - 40, 32, 66, 6); hi.fillStyle(0xffe49a, 1); hi.fillRect(IN - 66, BELT - 70, 58, 5); for (let i = 0; i < 3; i++) { hi.fillStyle(Math.sin(t * 5 + i * 2) > 0 ? 0xff7a4a : 0x5a2a18, 1); hi.fillCircle(IN - 56, BELT - 50 + i * 18, 5); }
      const jaw = 12 + Math.abs(Math.sin(t * 3)) * 24; hi.fillStyle(0x14121a, 1); hi.fillRoundedRect(OUT + 4, BELT - 84, 70, 132, 8); hi.fillStyle(0x5a6070, 1); hi.fillRoundedRect(OUT + 8, BELT - 80, 62, 124, 6); hi.fillStyle(0x14121a, 1); hi.fillRect(OUT + 4, BELT - 34, 40, 62); for (let i = 0; i < 4; i++) { hi.fillStyle(0xd8dce8, 1); hi.fillTriangle(OUT + 4 + i * 10, BELT - 34, OUT + 14 + i * 10, BELT - 34, OUT + 9 + i * 10, BELT - 34 + jaw); hi.fillTriangle(OUT + 4 + i * 10, BELT + 28, OUT + 14 + i * 10, BELT + 28, OUT + 9 + i * 10, BELT + 28 - jaw); }
    }
    BINS.forEach((b, i) => {
      const want = [0, 1, 2, 3].some((u) => v.v[UNIT + u * 3] >= 0 && lacks(v, u) & (1 << i));
      g.fillStyle(0x0a0a10, 0.35); g.fillEllipse(b.x, b.y + 30, 104, 26); g.fillStyle(0x24160c, 1); g.fillRoundedRect(b.x - 42, b.y - 10, 84, 40, 6); g.fillStyle(0x9a6a3a, 1); g.fillRoundedRect(b.x - 38, b.y - 7, 76, 33, 4); g.fillStyle(PART_C[i], 1); g.fillRect(b.x - 38, b.y + 8, 76, 7); g.fillStyle(0x24160c, 1); g.fillEllipse(b.x, b.y - 9, 78, 20);
      for (const [dx, dy] of [[-20, -10], [18, -11], [0, -18]]) part(g, i, b.x + dx, b.y + dy, 0.8, t); if (want) { ring(b.x, b.y + 12, 48, PART_C[i]); }
    });
    // The lever.
    const la = slow ? 0.7 : -0.6; g.fillStyle(0x14121a, 1); g.fillRoundedRect(LEVER.x - 20, LEVER.y - 12, 40, 26, 6); g.fillStyle(0x6a7080, 1); g.fillRoundedRect(LEVER.x - 16, LEVER.y - 9, 32, 19, 4); hi.lineStyle(9, 0x14121a, 1); hi.lineBetween(LEVER.x, LEVER.y - 4, LEVER.x + Math.sin(la) * 46, LEVER.y - 4 - Math.cos(la) * 46); hi.lineStyle(5, 0xc8ccd8, 1); hi.lineBetween(LEVER.x, LEVER.y - 4, LEVER.x + Math.sin(la) * 46, LEVER.y - 4 - Math.cos(la) * 46); hi.fillStyle(0x14121a, 1); hi.fillCircle(LEVER.x + Math.sin(la) * 48, LEVER.y - 4 - Math.cos(la) * 48, 11); hi.fillStyle(slow ? 0x7affa0 : 0xe8483a, 1); hi.fillCircle(LEVER.x + Math.sin(la) * 48, LEVER.y - 4 - Math.cos(la) * 48, 8.5); ring(LEVER.x, LEVER.y + 8, 36, slow ? 0x7affa0 : 0x8a90a0);
    const mine = v.carrying(v.mySlot), k = mine < 0 ? -1 : v.v[PARTS + mine];
    for (let u = 0; u < TROLLEYS; u++) {
      const x = v.v[UNIT + u * 3]; if (x < 0) continue;
      const miss = lacks(v, u), has = 15 & ~miss; automaton(hi, x, BELT - 12, has, t, u);
      // What it is short of, on a card over its head.
      const list = [0, 1, 2, 3].filter((i) => miss & (1 << i)), w = list.length * 34 + 10, y = BELT - 88; air.fillStyle(0x14121a, 1); air.fillRoundedRect(x - w / 2 - 3, y - 21, w + 6, 42, 9); air.fillStyle(x > 900 ? mixC(0xfff8e8, 0xff7a5a, 0.5 + 0.5 * Math.sin(t * 12)) : 0xfff8e8, 1); air.fillRoundedRect(x - w / 2, y - 18, w, 36, 7); air.fillTriangle(x - 7, y + 17, x + 7, y + 17, x, y + 28);
      list.forEach((i, n) => part(air, i, x + (n - (list.length - 1) / 2) * 34, y, 0.95, t));
      if (k >= 0 && miss & (1 << k)) { ring(x, FIT, 40, 0xffffff); arrow(x, FIT + 40 + Math.sin(t * 7) * 5, -Math.PI / 2, 0xffffff); }
    }
    v.th.forEach((q, i) => { if (q[2] === T_CARRIED) { hi.fillStyle(0xffffff, 0.35); hi.fillCircle(q[0], q[1] - 46, 21); part(hi, v.v[PARTS + i], q[0], q[1] - 46, 1.15, t); } });
  },
  onFx: (kind, n) => kind === 'march' ? { ms: 1500, paint: ({ hi }, k) => { const x = n[0] + (n[1] - n[0]) * k, y = BELT + 20 + (n[2] - BELT - 20) * k; automaton(hi, x, y - Math.abs(Math.sin(k * 26)) * 14, 15, k * 30, 0); } }
    : kind === 'punch' ? { ms: 600, sound: 'explosion-small', paint: ({ hi }, k) => { spray(hi, n[0], n[1], k, 170, 20, 0xffd070); hi.lineStyle(9 * (1 - k), 0xffffff, 1 - k); hi.strokeCircle(n[0], n[1], 150 * k); } }
      : { ms: 450, paint: ({ hi }, k) => spray(hi, n[0], n[1], k, kind === 'crush' ? 80 : 50, 12, kind === 'crush' ? 0xff8a4a : 0xbfffd0) },
};
export const line = minding(lineRaw);
/** Bins worth going to: something on the belt wants it, and nobody is bringing it. */
function wanted(h: Host, p: Person, up: number[]): Job[] {
  const v = h.v, coming = h.th.flatMap((q, i) => (q[2] === T_CARRIED && Math.floor(q[3] / 1000) !== p.id ? [v[PARTS + i]] : []));
  return up.flatMap((u): Job[] => [0, 1, 2, 3].flatMap((k) => { if (!(lacks(h, u) & (1 << k))) return []; const n = coming.indexOf(k); if (n >= 0) { coming.splice(n, 1); return []; } if (OUT - v[UNIT + u * 3] < 150) return []; return [{ key: `take${u}-${k}`, x: BINS[k].x, y: BINS[k].y - 26, work: true, near: 26 }]; }));
}
function part(g: G, i: number, x: number, y: number, s: number, t: number): void {
  const o = 0x14121a, c = PART_C[i];
  if (i === 0) { g.fillStyle(o, 1); g.fillCircle(x, y, 13 * s); g.fillStyle(c, 1); g.fillCircle(x, y, 10.6 * s); g.fillStyle(0xffffff, 1); g.fillCircle(x - 4 * s, y - 1 * s, 3.6 * s); g.fillCircle(x + 4 * s, y - 1 * s, 3.6 * s); g.fillStyle(o, 1); g.fillCircle(x - 3.6 * s, y - 0.5 * s, 1.8 * s); g.fillCircle(x + 4.4 * s, y - 0.5 * s, 1.8 * s); g.lineStyle(2.4 * s, o, 1); g.lineBetween(x, y - 11 * s, x, y - 17 * s); g.fillStyle(0xffe08a, 1); g.fillCircle(x, y - 18 * s, 2.8 * s); } else if (i === 1) for (const d of [-1, 1]) { g.lineStyle(8 * s, o, 1); g.lineBetween(x + d * 3 * s, y - 6 * s, x + d * 10 * s, y + 5 * s); g.lineStyle(4.6 * s, c, 1); g.lineBetween(x + d * 3 * s, y - 6 * s, x + d * 10 * s, y + 5 * s); g.fillStyle(o, 1); g.fillCircle(x + d * 10 * s, y + 7 * s, 5.8 * s); g.fillStyle(0xffffff, 1); g.fillCircle(x + d * 10 * s, y + 7 * s, 4 * s); } else if (i === 2) { g.fillStyle(o, 1); g.fillCircle(x, y, 13 * s); g.fillStyle(c, 1); g.fillCircle(x, y, 10.6 * s); g.fillStyle(o, 1); g.fillCircle(x, y, 6.4 * s); g.lineStyle(2.4 * s, c, 1); for (let n = 0; n < 3; n++) g.lineBetween(x - Math.cos(n * 1.047) * 8 * s, y - Math.sin(n * 1.047) * 8 * s, x + Math.cos(n * 1.047) * 8 * s, y + Math.sin(n * 1.047) * 8 * s); g.fillStyle(0xffffff, 1); g.fillCircle(x, y, 2.6 * s); } else { const b = 1 + 0.08 * Math.sin(t * 7), q = s * b; for (const [col, r] of [[o, 1.26], [c, 1]] as const) { g.fillStyle(col, 1); g.fillCircle(x - 5 * q, y - 3.5 * q, 6.6 * q * r); g.fillCircle(x + 5 * q, y - 3.5 * q, 6.6 * q * r); g.fillTriangle(x - 11 * q * r, y - 1 * q, x + 11 * q * r, y - 1 * q, x, y + 12 * q * r); } g.fillStyle(0xffffff, 0.8); g.fillCircle(x - 6 * q, y - 5 * q, 2.2 * q); }
}
/** Brass, round, and hopeful. `has`: which of its four parts it has. */
function automaton(g: G, x: number, y: number, has: number, t: number, i: number): void {
  const o = 0x14121a, b = Math.sin(t * 5 + i) * 1.5;
  if (has & 4) { g.fillStyle(o, 1); g.fillCircle(x, y + 22, 13); g.fillStyle(PART_C[2], 1); g.fillCircle(x, y + 22, 10); g.lineStyle(2.5, o, 1); for (let n = 0; n < 3; n++) { const a = t * 3 + n * 1.047; g.lineBetween(x - Math.cos(a) * 9, y + 22 - Math.sin(a) * 9, x + Math.cos(a) * 9, y + 22 + Math.sin(a) * 9); } } else { g.lineStyle(4, o, 1); g.lineBetween(x - 9, y + 12, x - 9, y + 30); g.lineBetween(x + 9, y + 12, x + 9, y + 30); }
  g.fillStyle(o, 1); g.fillCircle(x, y + 2 + b, 23); g.fillStyle(0xc8963a, 1); g.fillCircle(x, y + 2 + b, 20.5); g.fillStyle(0xf4d080, 1); g.fillEllipse(x - 6, y - 7 + b, 17, 10); for (let n = 0; n < 5; n++) { g.fillStyle(0x6a4614, 1); g.fillCircle(x - 14 + n * 7, y + 15 + b - Math.abs(n - 2) * 1.6, 1.8); }
  if (has & 8) part(g, 3, x, y + 5 + b, 0.72, t); else { g.fillStyle(o, 1); g.fillCircle(x, y + 5 + b, 8); g.fillStyle(0x4a4454, 1); g.fillCircle(x, y + 5 + b, 5.5); }
  for (const d of [-1, 1]) if (has & 2) { const w = Math.sin(t * 5 + d + i) * 5; g.lineStyle(7, o, 1); g.lineBetween(x + d * 19, y + b, x + d * 30, y + 6 + w); g.lineStyle(4, PART_C[1], 1); g.lineBetween(x + d * 19, y + b, x + d * 30, y + 6 + w); g.fillStyle(o, 1); g.fillCircle(x + d * 31, y + 8 + w, 7.5); g.fillStyle(0xffffff, 1); g.fillCircle(x + d * 31, y + 8 + w, 5.4); } else { g.fillStyle(o, 1); g.fillCircle(x + d * 20, y + 1 + b, 4.5); }
  if (has & 1) part(g, 0, x, y - 27 + b, 1.25, t); else { g.lineStyle(3, o, 1); g.beginPath(); for (let n = 0; n < 9; n++) { const px = x + Math.sin(n * 1.6 + t * 4) * 5, py = y - 20 + b - n * 2; if (n) g.lineTo(px, py); else g.moveTo(px, py); } g.strokePath(); }
}
