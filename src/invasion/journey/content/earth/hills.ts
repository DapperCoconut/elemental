import { mixC, stroke, type G } from '../../../../isles/art/IsleArt';
import { along, clamp01, dist, isleHusk, toSegment, type Host, type Job, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_GROUND, type Pt } from '../../JourneyTypes';
import { fillPts, rope, spray, wobble } from '../kit';
import { INK, slabOf } from './art';
import { jolt, nearFirst } from './roof';

const MOLE = isleHusk('earth', 'mole'), BEARER = isleHusk('earth', 'bearer');
const GIDEON = 'Gideon Flint';

// ── 7. The pour ──────────────────────────────────────────────────────

/** Runners cut in the casting floor, from the tap (right) to the mould (left). */
const SRC: Pt = { x: 1164, y: 500 }, A: Pt = { x: 1030, y: 500 }, UP: Pt = { x: 1030, y: 350 }, LOW: Pt = { x: 1030, y: 574 }, B1: Pt = { x: 860, y: 350 }, B2: Pt = { x: 860, y: 574 }, MID: Pt = { x: 860, y: 500 };
const MOULD: Pt = { x: 420, y: 505 }, INS: Pt[] = [{ x: 500, y: 440 }, { x: 524, y: 500 }, { x: 500, y: 570 }];
/** Handles: the first splits the metal up or down, the others straight on or in to the middle. */
const GATES: Pt[] = [{ x: 966, y: 500 }, { x: 860, y: 282 }, { x: 860, y: 636 }], TAP: Pt = { x: 1118, y: 420 };
/** Cold slugs that can be sitting in the runners. */
const PLUGS: Pt[] = [{ x: 950, y: 350 }, { x: 950, y: 574 }, { x: 700, y: 350 }, { x: 690, y: 500 }, { x: 700, y: 574 }];
/** For each good way through, where the slugs are. */
const SETS = [[3, 4, 1], [2, 4, 1], [2, 4, 0], [2, 3, 0]];
const ways = (up: boolean, straight: boolean): Pt[] => up ? (straight ? [SRC, A, UP, B1, { x: 560, y: 350 }, INS[0]] : [SRC, A, UP, B1, MID, INS[1]]) : straight ? [SRC, A, LOW, B2, { x: 560, y: 574 }, INS[2]] : [SRC, A, LOW, B2, MID, INS[1]];
const lengthOf = (p: Pt[]): number => p.slice(1).reduce((n, q, i) => n + dist(q, p[i]), 0);
/** Where this pour is going, as the gates stand, and how far it gets. */
function course(v: View): { path: Pt[]; long: number; stop: number } {
  const up = v.v[3] === 0, path = ways(up, v.v[up ? 4 : 5] === 0), long = lengthOf(path), set = SETS[v.v[6]];
  let stop = long, go = 0;
  for (let i = 1; i < path.length; i++) { const l = dist(path[i - 1], path[i]); for (const n of set) { const q = toSegment(PLUGS[n], path[i - 1], path[i]); if (q.d < 6) stop = Math.min(stop, go + q.k * l - 22); } go += l; }
  return { path, long, stop };
}
const POURS = 3;
/** v: [pours in the mould, 0 waiting · 1 running · 2 cooling, how far (px), gate 1 (0 up, 1 down), gate 2, gate 3 (0 straight, 1 in), which way is clear, spilled at x, y, seconds of spill left, skinned over 0/1, stirred 0–1, seconds until it sets, seconds of cooling, how far it will skin (px, 0 never)]. */
export const pour: Script = {
  name: 'turn the gates ahead of the metal',
  begin: (h) => { h.v.push(0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); deal(h); h.tally(0, POURS); },
  tick: (h) => {
    const v = h.v, c = course(h);
    v[9] = Math.max(0, v[9] - h.dt);
    if (v[1] === 2) { v[13] -= h.dt; if (v[13] <= 0) { v[1] = 0; v[2] = 0; if (v[0] >= POURS) h.done(); else deal(h); } }
    if (v[1] === 1) {
      if (v[10]) {
        v[12] -= h.dt;
        if (v[12] <= 0) { v[10] = 0; spill(h, along(c.path, v[2] / c.long)); h.say('It has set in the runner. Break it out and pour again.', 'Brannoc, pourmaster'); return; }
      } else {
        const pace = (h.party === 1 ? 38 : [52, 52, 68][Math.min(2, v[0])]), was = v[2]; v[2] += pace * h.dt;
        if (v[14] > 0 && was < v[14] && v[2] >= v[14]) { v[14] = 0; v[10] = 1; v[11] = 0; v[12] = 14; h.sfx('sizzle', 0.8); h.say('She has skinned over! Get a rake in her, quick, or she sets where she is!', 'Brannoc, pourmaster'); }
        if (v[2] >= c.stop && c.stop < c.long) { spill(h, along(c.path, c.stop / c.long)); h.say(['Wrong way! Look AHEAD of it, not at it!', 'Dead end! Look for the black slugs!'][Math.floor(h.rnd() * 2)], 'Brannoc, pourmaster'); return; }
        if (v[2] >= c.long) {
          v[0]++; v[1] = 2; v[13] = 2.6; h.tally(v[0], POURS); h.shards(2); h.sfx('inferno', 0.6); h.fx('in', MOULD.x, MOULD.y); jolt(h, 0.05);
          h.say(['That is a third of her. The slugs have moved. Look again before you tap.', 'Two! She likes to skin over when she is tired. Last one, and it runs FAST.', 'Full! Let her go black. Oh, she is lovely. Ugly as sin.'][v[0] - 1], 'Brannoc, pourmaster');
          if (v[0] < POURS) { h.summon(v[0] === 1 ? MOLE : BEARER); h.summon(null); }
        }
      }
    }
    h.progress((v[0] + (v[1] === 1 ? v[2] / c.long : 0)) / POURS);
  },
  focus: (v, _who, see) => {
    GATES.forEach((q, i) => { if (!past(v, i)) see(i, q.x, q.y, i === 0 ? (v.v[3] ? 'Turn the gate: UP' : 'Turn the gate: DOWN') : v.v[3 + i] ? 'Turn the gate: STRAIGHT ON' : 'Turn the gate: IN TO THE MIDDLE', 0, 60); });
    if (v.v[1] === 0 && v.v[0] < POURS) see(5, TAP.x, TAP.y, 'Knock out the tap', 0, 62);
    if (v.v[10]) { const at = head(v); see(6, at.x, at.y + 34, 'Rake it through', v.v[11], 74); }
  },
  use: (h, key, p) => {
    const v = h.v;
    if (key === 6) { v[11] += (h.dt / 1.8) * p.rate; if (h.rnd() < h.dt * 3) h.sfx('stab', 0.3); if (v[11] >= 1) { v[10] = 0; v[11] = 0; h.sfx('flame-burst', 0.6); } return; }
    if (!(p.tap || p.bot)) return;
    if (key === 5) { if (p.bot && wrong(h).length) return; v[1] = 1; v[2] = 0; v[14] = v[0] >= 1 ? 250 + h.rnd() * 330 : 0; h.sfx('hammer-forge', 0.9); h.fx('tap', SRC.x, SRC.y); return; }
    if (p.bot && !wrong(h).includes(key)) return;
    v[3 + key] = v[3 + key] ? 0 : 1; h.sfx('gear-turn', 0.8); h.sfx('clang', 0.4);
  },
  jobs: (h, p) => {
    const v = h.v, out: Job[] = [];
    if (v[0] >= POURS || v[1] === 2) return [];
    if (v[10]) { const at = head(h); out.push({ key: 'rake', x: at.x, y: at.y + 42, work: true, near: 22 }); }
    out.push(...nearFirst(p, wrong(h).map((i): Job => ({ key: `gate${i}`, x: GATES[i].x, y: GATES[i].y + (i === 2 ? -6 : 0), work: true, near: 24 }))));
    if (v[1] === 0) out.push({ key: 'tap', x: TAP.x, y: TAP.y, work: !wrong(h).length, near: 24 });
    return out;
  },
  crew: 2,
  anchor: () => ({ x: 740, y: 430, r: 210 }),
  harm: (v, x, y) => { if (v.v[9] > 0 && Math.hypot(x - v.v[7], (y - v.v[8]) * 1.3) < 62) return 13; if (v.v[1] !== 1) return 0; return hotAt(v, x, y, 15) ? 12 : 0; },
  danger: (v, x, y) => (v.v[9] > 0 && Math.hypot(x - v.v[7], (y - v.v[8]) * 1.3) < 72) || (v.v[1] === 1 && hotAt(v, x, y, 17)),
  goal: (v) => v.v[10] ? 'It has skinned over. Rake it through!' : v.v[1] === 1 ? 'Turn the gates ahead of it. Mind the black slugs' : v.v[1] === 0 ? 'Set the gates for the clear runner, then knock out the tap' : null,
  lights: (v) => [{ ...MOULD, r: 190 }, { ...SRC, r: 170 }, ...GATES.map((q) => ({ ...q, r: 95, a: 0.8 })), ...(v.v[1] === 1 ? [0, 0.25, 0.5, 0.75, 1].map((k) => ({ ...along(course(v).path, (v.v[2] * k) / course(v).long), r: 130 })) : []), ...(v.v[9] > 0 ? [{ x: v.v[7], y: v.v[8], r: 190 }] : [])],
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const all = [[SRC, A], [UP, LOW], [UP, { x: 560, y: 350 }], [{ x: 560, y: 350 }, INS[0]], [LOW, { x: 560, y: 574 }], [{ x: 560, y: 574 }, INS[2]], [B1, B2], [MID, INS[1]]], set = SETS[v.v[6]], c = course(v);
    for (const [w, col] of [[42, INK], [36, 0x8a7a62], [26, 0x30261e], [18, 0x1c1612]] as const) for (const l of all) stroke(g, l, w, col);
    for (const l of all) { const n = Math.floor(dist(l[0], l[1]) / 34); for (let i = 1; i < n; i++) { const p = along(l, i / n); g.fillStyle(0x3e3228, 0.8); g.fillCircle(p.x + Math.sin(i * 7) * 5, p.y + Math.cos(i * 5) * 5, 2.4); } }
    // What the gates say it will do, faintly, before it does it.
    if (v.v[1] < 2) for (let d = (t * 60) % 30; d < Math.min(c.stop, c.long); d += 30) { const p = along(c.path, d / c.long), q = along(c.path, Math.min(1, (d + 6) / c.long)), a = Math.atan2(q.y - p.y, q.x - p.x); if (v.v[1] === 1 && d < v.v[2]) continue; g.fillStyle(0xffd070, 0.5); g.fillTriangle(p.x + Math.cos(a) * 7, p.y + Math.sin(a) * 7, p.x + Math.cos(a + 2.4) * 6, p.y + Math.sin(a + 2.4) * 6, p.x + Math.cos(a - 2.4) * 6, p.y + Math.sin(a - 2.4) * 6); }
    if (v.v[1] === 1 || v.v[1] === 2) {
      const far = v.v[1] === 2 ? c.long : v.v[2], cool = v.v[1] === 2 ? 1 - v.v[13] / 2.6 : 0, pts: Pt[] = []; for (let d = 0; d <= far; d += 11) pts.push(along(c.path, d / c.long)); pts.push(along(c.path, far / c.long));
      stroke(g, pts, 24, mixC(0xb8300a, 0x2a1c16, cool)); stroke(g, pts, 16, mixC(0xff7a1a, 0x3a241a, cool)); if (!v.v[10]) stroke(g, pts, 7, mixC(0xffe08a, 0x4a2a1c, cool));
      if (!cool) { for (let i = 0; i < 14; i++) { const u = (t * 0.7 + i / 14) % 1, p = along(c.path, (far * ((i * 0.37) % 1)) / c.long); air.fillStyle(i % 2 ? 0xffd070 : 0xff8a30, 1 - u); air.fillCircle(p.x + Math.sin(i * 5 + t * 3) * 10, p.y - u * 46, 2.8 * (1 - u) + 0.6); } const q = pts[pts.length - 1]; air.fillStyle(0xffb050, 0.22 + 0.06 * Math.sin(t * 14)); air.fillCircle(q.x, q.y, 40); g.fillStyle(v.v[10] ? 0x5a3224 : 0xfff0b0, 1); g.fillCircle(q.x, q.y, 13); if (v.v[10]) { for (let i = 0; i < 4; i++) { g.lineStyle(2.5, 0xff8a30, 0.8); g.lineBetween(q.x - 9 + i * 6, q.y - 9, q.x - 12 + i * 7, q.y + 9); } ring(q.x, q.y + 34, 36, 0xffd070); arrow(q.x, q.y - 40 + Math.sin(t * 8) * 6, Math.PI / 2, 0xffd070); bar(q.x, q.y - 26, 64, v.v[11] || 0.001, 0x8affb0); hi.lineStyle(4, INK, 0.9); hi.strokeCircle(q.x + 44, q.y - 26, 9); hi.lineStyle(3, 0xff7a4a, 1); hi.beginPath(); hi.arc(q.x + 44, q.y - 26, 9, -1.57, -1.57 + 6.28 * clamp01(v.v[12] / 14)); hi.strokePath(); } }
    }
    for (const n of set) { const p = PLUGS[n]; slabOf(g, p.x - 5, p.y + 2, 17, n + 2, 0x2c2628); slabOf(g, p.x + 9, p.y - 3, 14, n + 5, 0x3a3234); if (v.v[1] < 2) { hi.lineStyle(7, INK, 0.9); hi.lineBetween(p.x - 9, p.y - 9, p.x + 9, p.y + 9); hi.lineBetween(p.x + 9, p.y - 9, p.x - 9, p.y + 9); hi.lineStyle(4, 0xff5a3a, 1); hi.lineBetween(p.x - 9, p.y - 9, p.x + 9, p.y + 9); hi.lineBetween(p.x + 9, p.y - 9, p.x - 9, p.y + 9); } }
    if (v.v[9] > 0) { const f = clamp01(v.v[9]), pts = (k: number) => wobble(v.v[7], v.v[8], 66 * k, 50 * k, t, 3, 0.09); fillPts(g, pts(1), 0x8a240a, 0.95 * f); fillPts(g, pts(0.84), 0xf0640e, 0.95 * f); fillPts(g, pts(0.5), 0xffd878, 0.95 * f); }
    // The gates: an iron paddle in the runner, a handle to turn it by.
    [A, B1, B2].forEach((q, i) => {
      const s = v.v[3 + i], h = GATES[i], locked = past(v, i), a = i === 0 ? (s ? 0.62 : -0.62) + Math.PI / 2 : i === 1 ? (s ? 0.78 : 0) : s ? -0.78 : 0, dx = Math.cos(a) * 20, dy = Math.sin(a) * 20;
      g.fillStyle(INK, 1); g.fillCircle(q.x, q.y, 28); g.fillStyle(0x5a544e, 1); g.fillCircle(q.x, q.y, 24); g.fillStyle(0x3a3632, 1); g.fillCircle(q.x, q.y, 18); if (v.v[1] === 1 && locked) { g.fillStyle(0xff8a2a, 1); g.fillCircle(q.x, q.y, 13); }
      stroke(hi, [{ x: q.x - dx, y: q.y - dy }, { x: q.x + dx, y: q.y + dy }], 12, INK); stroke(hi, [{ x: q.x - dx, y: q.y - dy }, { x: q.x + dx, y: q.y + dy }], 7, 0xc8c0b4);
      stroke(g, [{ x: q.x, y: q.y }, h], 7, INK); stroke(g, [{ x: q.x, y: q.y }, h], 3.5, 0x8a847c); g.fillStyle(0x0a0604, 0.4); g.fillEllipse(h.x, h.y + 6, 40, 14);
      hi.fillStyle(INK, 1); hi.fillCircle(h.x, h.y - 10, 17); hi.fillStyle(locked ? 0x6a6460 : 0xd8903a, 1); hi.fillCircle(h.x, h.y - 10, 14); hi.fillStyle(0x2a1c10, 1); hi.fillCircle(h.x, h.y - 10, 10);
      const pa = i === 0 ? (s ? Math.PI / 2 : -Math.PI / 2) : s ? (i === 1 ? Math.PI / 2 : -Math.PI / 2) : Math.PI; arrow(h.x, h.y - 10, pa, locked ? 0x8a8480 : 0xffe08a);
      const used = i === 0 || (i === 1 ? v.v[3] === 0 : v.v[3] === 1); if (!locked && used && v.v[1] < 2) ring(h.x, h.y + 6, 32, 0xffd070);
    });
    // The furnace mouth and its clay plug.
    g.fillStyle(INK, 1); g.fillRoundedRect(SRC.x - 22, SRC.y - 52, 80, 104, 8); g.fillStyle(0x7a3a22, 1); for (let r = 0; r < 5; r++) for (let q = 0; q < 3; q++) g.fillRect(SRC.x - 18 + q * 22 - (r % 2) * 8, SRC.y - 47 + r * 19.5, 20, 17); g.fillStyle(v.v[1] === 1 ? 0xffe08a : 0x4a1c0c, 1); g.fillCircle(SRC.x - 4, SRC.y, 17); if (v.v[1] !== 1) { g.fillStyle(0xb8a888, 1); g.fillCircle(SRC.x - 4, SRC.y, 11); }
    stroke(hi, [{ x: TAP.x - 16, y: TAP.y + 8 }, { x: TAP.x + 18, y: TAP.y - 30 }], 8, INK); stroke(hi, [{ x: TAP.x - 16, y: TAP.y + 8 }, { x: TAP.x + 18, y: TAP.y - 30 }], 4.5, 0xb88a54); hi.fillStyle(INK, 1); hi.fillRoundedRect(TAP.x + 4, TAP.y - 48, 32, 22, 4); hi.fillStyle(0x9a969c, 1); hi.fillRoundedRect(TAP.x + 7, TAP.y - 45, 26, 16, 3);
    if (v.v[1] === 0 && v.v[0] < POURS) { ring(TAP.x, TAP.y + 8, 36, 0xffd070); arrow(TAP.x, TAP.y - 66 + Math.sin(t * 4) * 5, Math.PI / 2, 0xffd070); }
    hook(g, hi, v, t);
  },
  onFx: (kind, [x, y]) => ({ ms: kind === 'spill' ? 750 : 600, paint: ({ hi, air }, k) => { spray(hi, x, y, k, kind === 'spill' ? 130 : kind === 'in' ? 150 : 70, 18, kind === 'tap' ? 0xfff0b0 : 0xffa040); air.fillStyle(0xffc060, 0.35 * (1 - k)); air.fillCircle(x, y, 60 + k * 110); } }),
};
/** The mould in the bell-pit, filling: a crane hook as long as a cow. */
function hook(g: G, hi: G, v: View, t: number): void {
  const k = v.v[0] / POURS, set = v.st.dn ? 1 : 0, { x, y } = MOULD, line = (n: number): Pt[] => { const o: Pt[] = [{ x: x + 2, y: y - 64 }, { x: x + 2, y: y - 18 }]; for (let i = 0; i <= 14; i++) { const a = -0.5 + (i / 14) * 3.9; o.push({ x: x - 4 + Math.cos(a) * 34, y: y + 16 + Math.sin(a) * 34 }); } return o.slice(0, Math.max(2, Math.ceil(o.length * n))); };
  g.fillStyle(INK, 1); g.fillCircle(x, y, 92); g.fillStyle(0xa88a5c, 1); g.fillCircle(x, y, 87); g.fillStyle(0xc4a674, 1); g.fillCircle(x - 6, y - 7, 76); for (let i = 0; i < 30; i++) { g.fillStyle(0x8a6e44, 0.6); g.fillCircle(x + Math.cos(i * 2.4) * (14 + ((i * 17) % 66)), y + Math.sin(i * 2.4) * (14 + ((i * 17) % 66)), 1.8); }
  stroke(g, line(1), 34, 0x5a4426); stroke(g, line(1), 27, 0x2a1e12); g.fillStyle(0x2a1e12, 1); g.fillCircle(x + 2, y - 64, 18);
  if (k > 0) { const c = set ? 0x8a8e98 : mixC(0xff8a20, 0xffe08a, 0.5 + 0.5 * Math.sin(t * 5)); const w = 24; stroke(g, line(1), w * Math.sqrt(k), set ? 0x3a3c44 : 0xc83a0a); stroke(g, line(1), w * Math.sqrt(k) * 0.7, c); g.fillStyle(c, 1); g.fillCircle(x + 2, y - 64, 15 * k); }
  for (const q of [0.7, 2.3, 3.9, 5.5]) { g.fillStyle(INK, 1); g.fillCircle(x + Math.cos(q) * 84, y + Math.sin(q) * 84, 8); g.fillStyle(0x8a847c, 1); g.fillCircle(x + Math.cos(q) * 84, y + Math.sin(q) * 84, 5); }
  hi.fillStyle(INK, 0.9); hi.fillRoundedRect(x - 42, y - 124, 84, 16, 4); for (let i = 0; i < POURS; i++) { hi.fillStyle(i < v.v[0] ? 0xffb040 : 0x4a4038, 1); hi.fillRect(x - 38 + i * 26, y - 120, 23, 8); }
}
const head = (v: View): Pt => { const c = course(v); return along(c.path, v.v[2] / c.long); };
/** The metal has been through this gate: too late. */
function past(v: View, i: number): boolean { if (v.v[1] !== 1) return v.v[1] === 2; const at = i === 0 ? dist(SRC, A) : dist(SRC, A) + (i === 1 ? dist(A, UP) : dist(A, LOW)) + dist(UP, B1); return v.v[2] > at - 26; }
/** Gates that would send it into a slug. */
function wrong(v: View): number[] { const w = v.v[6], up = w < 2, straight = w === 0 || w === 3, out: number[] = [], i = up ? 1 : 2; if ((v.v[3] === 0) !== up) out.push(0); if ((v.v[3 + i] === 0) !== straight) out.push(i); return out.filter((n) => !past(v, n)); }
function hotAt(v: View, x: number, y: number, r: number): boolean { const c = course(v); let go = 0; for (let i = 1; i < c.path.length; i++) { const l = dist(c.path[i - 1], c.path[i]); if (go >= v.v[2]) return false; const q = toSegment({ x, y }, c.path[i - 1], c.path[i]); if (q.d < r && go + q.k * l < v.v[2] + 6) return true; go += l; } return false; }
function deal(h: Host): void { const v = h.v; let w = Math.floor(h.rnd() * 4); if (w === v[6]) w = (w + 1) % 4; v[6] = w; for (const i of [3, 4, 5]) v[i] = h.rnd() < 0.5 ? 0 : 1; if (!wrong(h).length) v[3] = v[3] ? 0 : 1; }
function spill(h: Host, at: Pt): void { const v = h.v; v[7] = at.x; v[8] = at.y; v[9] = 5.5; v[1] = 2; v[13] = 2.2; h.fx('spill', at.x, at.y); h.sfx('inferno', 0.7); h.smite(at.x, at.y, 80, 160); jolt(h, 0.12); for (const p of h.people) if (dist(p, at) < 70) h.hurt(p.id, 20); }

// ── 8. Roped together ────────────────────────────────────────────────

const CAIRNS: Pt[] = [{ x: 300, y: 330 }, { x: 780, y: 250 }, { x: 480, y: 470 }, { x: 840, y: 420 }, { x: 560, y: 650 }];
const REACH = 158, MAD = 3;
/** The needle is no good near the buried ship: for that leg it is the ship's bell. */
const lost = (v: View): boolean => v.v[0] === MAD;
const bit = (id: number): number => 1 << (id < 10 ? id : id - 6);
/** v: [cairns lit, lighting 0–1, gust (below zero: until it, above: left of it), which way it blows (rad), who has hold (bits), seconds to the bell]. th[0]: the compass. */
export const roped: Script = {
  name: 'roped together in the storm',
  begin: (h) => { h.v.push(0, 0, -9, 0.2, 0, 1); h.th.push([600, 180, T_GROUND, 0]); h.tally(0, CAIRNS.length); },
  tick: (h) => {
    const v = h.v, q = h.th[0], at = { x: q[0], y: q[1] }, was = v[2];
    v[2] += h.dt;
    if (was < -2 && v[2] >= -2) { v[3] = (h.rnd() - 0.5) * 1.2 + (h.rnd() < 0.5 ? 0 : Math.PI); h.sfx('gust', 0.6); h.say(['Hold on to each other!', 'Big one. HOLD!', 'Down! Hold the rope!'][Math.floor(h.rnd() * 3)]); }
    if (was < 0 && v[2] >= 0) h.sfx('sand', 1);
    if (v[2] > 2) v[2] = -8 - h.rnd() * 4;
    v[4] = 0; for (const p of h.people) if (p.hold && v[2] > -2.2 && dist(p, at) < REACH + 20) v[4] |= bit(p.id);
    if (lost(h)) { v[5] -= h.dt; if (v[5] <= 0) { v[5] = 1.5; h.sfx('clang', 0.35); h.fx('bell', CAIRNS[MAD].x, CAIRNS[MAD].y); } }
    v[1] = Math.max(0, v[1] - h.dt * 0.05);
    h.progress((v[0] + v[1]) / CAIRNS.length);
  },
  focus: (v, who, see) => {
    const q = v.th[0], me = v.whereIs(who), c = CAIRNS[v.v[0]];
    if (!q || !me || v.st.dn) return;
    if (v.v[2] > -2) { if (dist(me, { x: q[0], y: q[1] }) < REACH + 20) see(2, me.x, me.y, 'HOLD ON', 0, 60); return; }
    if (q[2] === T_GROUND) see(0, q[0], q[1], 'Take the compass', 0, 66);
    if (c && dist(c, { x: q[0], y: q[1] }) < REACH) see(1, c.x, c.y, 'Light the cairn', v.v[1], 72);
  },
  use: (h, key, p) => {
    const v = h.v;
    if (key === 0) { h.take(0, p.id); return; }
    if (key !== 1) return;
    v[1] += (h.dt / 2.8) * p.rate;
    if (v[1] < 1) return;
    const c = CAIRNS[v[0]]; v[1] = 0; v[0]++; h.tally(v[0], CAIRNS.length); h.sfx('flame-burst', 0.7); h.fx('lit', c.x, c.y); h.shards(1); h.heal(p.id, 0.08);
    if (v[0] >= CAIRNS.length) { h.done(); return; }
    if (v[0] === MAD) { h.say(h.party === 1 ? 'The needle is spinning. There is iron under here. But there is a bell on it. Follow the bell.' : 'The needle has gone mad: iron, underfoot! Everybody BUT the compass, listen for the bell. Tell them which way!', GIDEON); h.summon(MOLE); } else h.say(['One. Look back. You cannot see it. That is why we light them.', 'Two. Stay on the rope.', '', 'That was a ship. In the desert. I am not asking. Last one!'][v[0] - 1], GIDEON);
    h.summon(null);
  },
  jobs: (h, p) => {
    const v = h.v, q = h.th[0], at = { x: q[0], y: q[1] }, c = CAIRNS[v[0]], has = h.carrying(p.id) === 0;
    if (!c) return [];
    if (v[2] > -1.7 && dist(p, at) < REACH + 10) return [{ key: `hold${p.id}`, x: p.x, y: p.y, work: true, all: true, near: 60 }];
    if (q[2] === T_GROUND) return [{ key: 'compass', ...at, work: true }];
    const near = dist(at, c) < 110;
    if (has) return [{ key: 'lead', x: c.x - 18, y: c.y + 40, work: true, near: 18 }];
    if (near) return [{ key: 'light', x: c.x + 26, y: c.y + 36, work: true, near: 18 }, ...(p.bot ? [] : [{ key: 'by', x: at.x - 40, y: at.y + 10, near: 40 }])];
    return p.bot ? [] : [{ key: 'follow', x: at.x - 46, y: at.y + 8, near: 46, many: true }];
  },
  crew: 1,
  anchor: (h) => ({ x: h.th[0][0], y: h.th[0][1], r: 88 }),
  // Off the rope there is nothing but sand, and it is moving.
  harm: (v, x, y) => { const q = v.th[0]; return q && !v.st.dn && Math.hypot(x - q[0], y - q[1]) > REACH + 26 ? 7 : 0; },
  sparesDead: true,
  danger: () => false,
  drift: (v, _x, _y, who) => { const g = v.v[2]; if (g < 0) return null; const k = who < 0 ? 0.5 : v.v[4] & bit(who) ? 0.06 : 1; return { x: Math.cos(v.v[3]) * 330 * k, y: Math.sin(v.v[3]) * 330 * k }; },
  speed: (v, who, x, y) => { const q = v.th[0]; return who >= 0 && q && Math.hypot(x - q[0], y - q[1]) > REACH + 26 ? 0.75 : v.v[2] > 0 ? 0.6 : 1; },
  gauge: (v) => { const g = v.v[2]; return v.v[0] >= CAIRNS.length ? null : g > 0 ? { label: 'HOLD ON', k: 1, color: 0xff8a3a, urgent: true } : { label: g > -2 ? 'HOLD ON TO EACH OTHER' : `NEXT GUST ${Math.ceil(-g)}s`, k: clamp01(1 + g / 11), color: 0xe8c070, urgent: g > -2 }; },
  goal: (v) => {
    const q = v.th[0], mine = v.carrying(v.mySlot) === 0;
    if (v.v[2] > -2) return 'HOLD ON! Keep hold of E until it has blown by';
    if (q?.[2] === T_GROUND) return 'Somebody take the compass';
    if (Math.hypot(v.me.x - q[0], v.me.y - q[1]) > REACH) return 'You are off the rope. Back to the lamp!';
    return lost(v) ? (mine ? 'Your needle is mad. The others can hear a bell: ask them' : 'You can hear a bell. Tell whoever has the compass where') : mine ? 'You have the compass. Take them where it points' : 'Stay near the lamp. Only the compass knows the way';
  },
  dark: () => 0.16,
  lights: (v) => [{ x: v.th[0]?.[0] ?? 0, y: v.th[0]?.[1] ?? 0, r: 240 }, ...CAIRNS.slice(0, v.v[0]).map((c) => ({ ...c, r: 130 }))],
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const q = v.th[0], n = v.v[0], gust = v.v[2]; if (!q) return;
    const at = { x: q[0], y: q[1] }, held = q[2] === T_CARRIED, by = held ? Math.floor(q[3] / 1000) : -1, dirx = Math.cos(v.v[3]), diry = Math.sin(v.v[3]);
    // The wreck under the fourth leg.
    const w = CAIRNS[MAD]; for (let i = 0; i < 6; i++) { const x = w.x - 78 + i * 31, h = 26 + Math.sin(i * 0.6 + 0.4) * 34; g.lineStyle(12, INK, 1); g.beginPath(); g.arc(x, w.y + 22, h, Math.PI * 1.05, Math.PI * 1.6); g.strokePath(); g.lineStyle(7, 0x8a6a44, 1); g.beginPath(); g.arc(x, w.y + 22, h, Math.PI * 1.05, Math.PI * 1.6); g.strokePath(); } g.fillStyle(0xc89a5a, 1); g.fillEllipse(w.x, w.y + 30, 220, 26);
    CAIRNS.forEach((c, i) => {
      const lit = i < n, now = i === n;
      g.fillStyle(0x0a0604, 0.35); g.fillEllipse(c.x, c.y + 12, 74, 24); for (const [dx, dy, r] of [[-15, 6, 17], [15, 7, 16], [0, -3, 18], [-7, -20, 13], [6, -31, 10], [0, -42, 7]]) slabOf(g, c.x + dx, c.y + dy, r, i * 3 + dx, 0xa8845a);
      if (i === MAD) { stroke(hi, [{ x: c.x - 20, y: c.y - 8 }, { x: c.x - 20, y: c.y - 72 }, { x: c.x + 8, y: c.y - 72 }], 6, INK); stroke(hi, [{ x: c.x - 20, y: c.y - 8 }, { x: c.x - 20, y: c.y - 72 }, { x: c.x + 8, y: c.y - 72 }], 3, 0x8a6a44); const s = Math.sin(t * 4) * 6; hi.fillStyle(INK, 1); hi.fillEllipse(c.x + 6 + s, c.y - 56, 22, 25); hi.fillStyle(0xd8a040, 1); hi.fillEllipse(c.x + 6 + s, c.y - 57, 17, 20); hi.fillRect(c.x - 5 + s, c.y - 49, 22, 4); }
      if (lit) { hi.fillStyle(INK, 1); hi.fillRoundedRect(c.x - 9, c.y - 70, 18, 23, 4); hi.fillStyle(0xffe08a, 1); hi.fillRoundedRect(c.x - 6, c.y - 66, 12, 16, 3); for (let k = 3; k; k--) { air.fillStyle(0xffd070, 0.1); air.fillCircle(c.x, c.y - 58, k * 20 + Math.sin(t * 8 + i) * 2); } } else if (now && dist(at, c) < REACH + 30) { ring(c.x, c.y + 12, 44, 0xffd070); arrow(c.x, c.y - 90 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070); }
      if (now && v.v[1] > 0.02) bar(c.x, c.y - 78, 64, v.v[1], 0xffd070);
    });
    // Outside the rope: sand, going sideways.
    const sx = gust > -2 ? dirx : 0.9, sy = gust > -2 ? diry : 0.2, hard = gust > 0 ? 1 : gust > -2 ? 0.5 : 0.18;
    for (const [r0, a] of [[REACH + 10, 0.3], [REACH + 46, 0.3], [REACH + 100, 0.34]] as const) { air.fillStyle(0xb8884a, a); for (let i = 0; i < 40; i++) { const p = (i / 40) * 6.283, e = ((i + 1) / 40) * 6.283, r1 = r0 + Math.sin(p * 5 + t * 2) * 7, r2 = r0 + Math.sin(e * 5 + t * 2) * 7, far = 1500; fillPts(air, [{ x: at.x + Math.cos(p) * r1, y: at.y + Math.sin(p) * r1 }, { x: at.x + Math.cos(p) * far, y: at.y + Math.sin(p) * far }, { x: at.x + Math.cos(e) * far, y: at.y + Math.sin(e) * far }, { x: at.x + Math.cos(e) * r2, y: at.y + Math.sin(e) * r2 }], 0xb8884a, a); } }
    for (let i = 0; i < 58; i++) { const sp = 380 + (i % 7) * 90 + hard * 500, l = 40 + hard * 90 + (i % 4) * 16, u = (i * 233 + t * sp) % 1500, x0 = (sx < 0 ? 1350 - u : u - 150), y0 = ((i * 97) % 760) + 30 + (u - 750) * (sy / Math.max(0.4, Math.abs(sx))) * 0.6; air.lineStyle(1.6 + (i % 3), i % 2 ? 0xffe8b8 : 0xe8c080, 0.2 + hard * 0.3); air.lineBetween(x0, y0, x0 - sx * l, y0 - sy * l); }
    // What the lamps are for.
    for (const c of CAIRNS.slice(0, n)) { for (let k = 3; k; k--) { air.fillStyle(0xffd070, 0.13); air.fillCircle(c.x, c.y - 58, k * 17 + Math.sin(t * 8 + c.x) * 2); } air.fillStyle(0xfff4c8, 1); air.fillRoundedRect(c.x - 6, c.y - 66, 12, 16, 3); }
    // The rope, hand to hand, and whoever is not on it.
    const on = v.everyone().filter((p) => p.id !== by && dist(p, at) < REACH + 26); for (const p of on) rope(hi, { x: at.x, y: at.y + 2 }, { x: p.x, y: p.y + 4 }, v.v[4] & bit(p.id) ? 0xffe09a : 0xc8a874, 4, v.v[4] & bit(p.id) ? 0.96 : 0.62, t);
    g.lineStyle(3, 0xffe09a, 0.4); g.strokeCircle(at.x, at.y, REACH);
    for (const p of v.everyone()) if (v.v[4] & bit(p.id)) { hi.lineStyle(4, 0x8affb0, 0.8); hi.strokeCircle(p.x, p.y, 27); }
    // The compass itself, held up in a lamp.
    const cy = at.y - (held ? 52 : 4), want = CAIRNS[n], mine = v.carrying(v.mySlot) === 0, a = want ? Math.atan2(want.y - at.y, want.x - at.x) : 0, na = lost(v) ? t * 9 + Math.sin(t * 3) * 3 : mine || v.st.dn ? a + Math.sin(t * 5) * 0.07 : t * 0.6;
    hi.fillStyle(INK, 1); hi.fillCircle(at.x, cy, 17); hi.fillStyle(0xd8a040, 1); hi.fillCircle(at.x, cy, 14.5); hi.fillStyle(0xf8f0d8, 1); hi.fillCircle(at.x, cy, 11); if (mine || !held || lost(v)) { hi.fillStyle(0xd83a2a, 1); hi.fillTriangle(at.x + Math.cos(na) * 10, cy + Math.sin(na) * 10, at.x + Math.cos(na + 1.6) * 3.6, cy + Math.sin(na + 1.6) * 3.6, at.x + Math.cos(na - 1.6) * 3.6, cy + Math.sin(na - 1.6) * 3.6); hi.fillStyle(0x3a3a44, 1); hi.fillTriangle(at.x - Math.cos(na) * 10, cy - Math.sin(na) * 10, at.x + Math.cos(na + 1.6) * 3.6, cy + Math.sin(na + 1.6) * 3.6, at.x + Math.cos(na - 1.6) * 3.6, cy + Math.sin(na - 1.6) * 3.6); }
    air.fillStyle(0xffd070, 0.12); air.fillCircle(at.x, cy, 34 + Math.sin(t * 7) * 2);
    if (!held) { ring(at.x, at.y + 8, 34, 0xffd070); arrow(at.x, at.y - 46 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070); }
    if (mine && want && !lost(v)) for (let i = 0; i < 3; i++) arrow(at.x + Math.cos(a) * (62 + i * 22), at.y + Math.sin(a) * (62 + i * 22), a, 0xff6a4a, 0.4 + 0.6 * clamp01(Math.sin(t * 6 - i)));
    const off = dist(v.me, at); if (off > REACH + 10) { const b = Math.atan2(at.y - v.me.y, at.x - v.me.x); arrow(v.me.x + Math.cos(b) * 46, v.me.y + Math.sin(b) * 46, b, 0xffe09a); }
    if (gust > -2 && gust < 0) for (let i = 0; i < 3; i++) arrow(v.me.x - dirx * (90 - i * 24), v.me.y - diry * (90 - i * 24), v.v[3], 0xff9a4a, clamp01(Math.sin(t * 9 - i)));
  },
  onFx: (kind, [x, y]) => kind === 'bell' ? { ms: 1300, paint: ({ air, v }, k) => { if (v.carrying(v.mySlot) === 0 && v.everyone().length > 1) return; for (let i = 0; i < 3; i++) { const u = clamp01(k * 1.3 - i * 0.14); air.lineStyle(7 * (1 - u), 0xffe08a, (1 - u) * 0.95); air.strokeCircle(x, y - 50, 20 + u * 260); } const b = Math.atan2(y - v.me.y, x - v.me.x); if (dist(v.me, { x, y }) > 120) { air.fillStyle(0xffe08a, 1 - k); air.fillCircle(v.me.x + Math.cos(b) * 74, v.me.y + Math.sin(b) * 74, 8); air.lineStyle(3, 0xffe08a, 1 - k); air.beginPath(); air.arc(v.me.x, v.me.y, 74 + k * 16, b - 0.4, b + 0.4); air.strokePath(); } } }
    : { ms: 700, paint: ({ air }, k) => { air.fillStyle(0xffd070, 0.4 * (1 - k)); air.fillCircle(x, y - 50, 30 + k * 170); } },
};

// ── 9. Tug of war ────────────────────────────────────────────────────

const LINE = 345, GRIPS: Pt[] = [440, 370, 300, 230].map((x) => ({ x, y: LINE + 18 })), THEIRS = [800, 860, 920, 980];
const HEFT: Record<string, number> = { [BEARER]: 1 };
/** v: [won 0–1, pegs in, our pull, theirs, seconds they have had the better of it, snatch flash (s), anchor man sent, how far the stone has rolled 0–1]. */
export const tugOfWar: Script = {
  name: 'tug of war with the dead',
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 0, 0, 0); },
  tick: (h) => {
    const v = h.v, alone = h.party === 1;
    if (v[0] >= 1) { // It has come unstuck, and it is coming this way.
      const was = v[7]; v[7] = Math.min(1, v[7] + h.dt / 1.9); const x = stoneX(h);
      for (const k of h.husks) if (Math.hypot(k.x - x, k.y - LINE) < 82) k.takeForeignDamage(900);
      if (Math.floor(was * 6) !== Math.floor(v[7] * 6)) h.sfx('stone-slam', 0.7);
      if (v[7] >= 1) h.done();
      return;
    }
    const on = h.people.filter((p) => p.hold && GRIPS.some((q) => dist(p, q) < 62)), they = team(h).filter((k) => Math.abs(k.y - LINE) < 40 && k.x > 740);
    const us = on.reduce((n, p) => n + (p.bot ? 0.8 : 1), 0) * (alone ? 2 : 1), them = they.reduce((n, k) => n + (HEFT[k.variant.id] ?? 0.33), 0);
    v[2] += (us - v[2]) * Math.min(1, h.dt * 5); v[3] += (them - v[3]) * Math.min(1, h.dt * 5); v[5] = Math.max(0, v[5] - h.dt);
    const was = v[0], floor = v[1] / 3;
    v[0] = Math.max(floor, Math.min(1, v[0] + (v[2] - v[3]) * 0.024 * h.dt));
    if (h.rnd() < h.dt * (v[2] > 0.3 ? 1.1 : 0)) h.sfx('stretch', 0.3);
    if (v[1] < 2 && v[0] >= (v[1] + 1) / 3) { v[1]++; h.sfx('hammer-forge', 0.9); h.shards(1); h.fx('peg', knot(v[0]), LINE); h.say(v[1] === 1 ? 'Peg it! It cannot go back past that. Breathe. AGAIN!' : 'Two pegs! They are putting a big lad on the end. Somebody go and have a word with him.', 'Cobb, road-master'); h.summon(v[1] === 2 ? BEARER : null); h.summon(null); v[6] = v[1]; }
    // Lose the argument for long enough and they have you off your feet.
    v[4] = v[3] > v[2] + 0.35 && on.length ? v[4] + h.dt : Math.max(0, v[4] - h.dt * 2);
    if (v[4] > 2.6) { v[4] = 0; v[5] = 0.7; v[0] = Math.max(floor, v[0] - 0.06); h.sfx('whip', 0.9); h.fx('snatch', knot(v[0]), LINE); for (const p of on) { h.shove(p.id, 640, 0); h.hurt(p.id, 10); } h.say('Snatched! There are too many of them on it. Get round there and thin them out!', 'Cobb, road-master'); }
    h.progress(v[0]); void was;
    if (v[0] >= 1) { h.sfx('quake', 1); h.say('SHE MOVES! OFF THE ROPE! GET OFF THE ROPE!', 'Cobb, road-master'); }
  },
  focus: (v, _who, see) => { if (v.v[0] < 1) GRIPS.forEach((q, i) => see(i, q.x, q.y, 'PULL', v.v[0], 56)); },
  use: () => { /* `tick` counts the hands */ },
  // Four of them on it? Then one of us is more use round the other end.
  jobs: (h, p) => (h.v[0] >= 1 || (p.bot && h.v[3] > 1.9 && h.people.some((q) => q.bot && q.id < p.id && GRIPS.some((g) => dist(q, g) < 40))) ? [] : nearFirst(p, GRIPS.map((q, i): Job => ({ key: `grip${i}`, ...q, work: true, near: 16 })))),
  crew: 2,
  anchor: (h) => (h.v[0] >= 1 ? { x: 400, y: 560, r: 120 } : { x: 790, y: 390, r: 170 }),
  danger: (v, x, y) => v.v[0] >= 1 && v.v[7] < 1 && Math.abs(y - LINE) < 74,
  harm: (v, x, y) => (v.v[0] >= 1 && v.v[7] < 1 && Math.hypot(x - stoneX(v), y - LINE) < 58 ? 16 : 0),
  lure: (h, k) => { const i = team(h).indexOf(k); return i >= 0 && h.v[0] < 1 ? { x: THEIRS[i], y: LINE + 4 } : null; },
  goal: (v) => (v.v[0] >= 1 ? 'OFF THE ROPE! It is rolling!' : v.v[3] > v.v[2] ? 'They are winning. Hit the ones on the rope!' : null),
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const k = v.v[0], roll = v.v[7], x = knot(k), moving = v.v[2] - v.v[3], jig = Math.sin(t * 22) * (v.v[2] > 0.3 && v.v[3] > 0.3 ? 2 : 0.4), sx = stoneX(v), yy = LINE + jig;
    // How the ground looks after a few hundred years of this.
    g.fillStyle(0x3a2a1a, 0.4); g.fillEllipse(600, LINE + 22, 900, 50); for (let i = 0; i < 26; i++) { g.lineStyle(3, 0x2a1c10, 0.45); const q = 190 + i * 33; g.lineBetween(q, LINE + 12 + (i % 3) * 7, q + 18, LINE + 16 + (i % 3) * 7); }
    for (let i = 1; i < 3; i++) { const p = knot(i / 3); g.fillStyle(0xffe08a, 0.4); g.fillRect(p - 1.5, LINE - 34, 3, 70); if (i <= v.v[1]) { stroke(hi, [{ x: p + 6, y: LINE + 30 }, { x: p - 3, y: LINE - 30 }], 13, INK); stroke(hi, [{ x: p + 6, y: LINE + 30 }, { x: p - 3, y: LINE - 30 }], 8, 0x9a969c); hi.fillStyle(0xc8c4cc, 1); hi.fillEllipse(p - 3, LINE - 31, 20, 9); } else { g.lineStyle(3, 0xffe08a, 0.7); g.strokeEllipse(p, LINE + 30, 30, 12); } }
    const win = knot(1); g.fillStyle(0x8affb0, 0.16); g.fillRect(win - 6, LINE - 44, 12, 92); for (let i = 0; i < 4; i++) { g.fillStyle(0x8affb0, i % 2 ? 0.8 : 0.35); g.fillRect(win - 6, LINE - 44 + i * 23, 12, 23); }
    if (roll < 1 && k < 1) { rope(hi, { x: 170, y: yy + 5 }, { x: sx - 40, y: yy }, 0xc8a874, 9, 0.985, t); for (let q = 178; q < sx - 46; q += 15) { hi.lineStyle(2, 0x7a5a30, 0.8); hi.lineBetween(q, yy - 3, q + 7, yy + 6); } hi.fillStyle(INK, 1); hi.fillTriangle(x - 15, yy, x + 15, yy, x, yy + 42); hi.fillStyle(0xe8402a, 1); hi.fillTriangle(x - 11, yy + 2, x + 11, yy + 2, x, yy + 34); hi.fillStyle(INK, 1); hi.fillCircle(x, yy, 10); hi.fillStyle(0xf0d090, 1); hi.fillCircle(x, yy, 7); }
    GRIPS.forEach((q, i) => { if (k >= 1) return; const on = v.everyone().some((p) => dist(p, q) < 30); ring(q.x, q.y + 4, 26, on ? 0x8affb0 : 0xffd070); if (!on) arrow(q.x, q.y - 52 + Math.sin(t * 4 + i) * 4, Math.PI / 2, 0xffd070); });
    for (const q of team(v)) if (k < 1 && Math.abs(q.y - LINE) < 44) { g.lineStyle(3, 0xff5a3a, 0.7 + 0.3 * Math.sin(t * 8)); g.strokeEllipse(q.x, q.y + 18, 58, 24); }
    // Prince Bould's rolling stone, home at last in the road he built for it.
    const r = 62, a = -roll * 9 + (moving > 0.2 && k < 1 ? Math.sin(t * 9) * 0.02 : 0); g.fillStyle(0x0a0604, 0.5); g.fillEllipse(sx, LINE + 58, 150, 38); g.fillStyle(INK, 1); g.fillCircle(sx, LINE, r + 4); g.fillStyle(0x6e6456, 1); g.fillCircle(sx, LINE, r); g.fillStyle(0x8e8270, 1); g.fillCircle(sx - 7, LINE - 9, r * 0.8); g.fillStyle(0xaca08a, 0.8); g.fillEllipse(sx - 20, LINE - 30, 46, 26); for (let i = 0; i < 7; i++) { const q = a + i * 0.9, d = 18 + (i % 3) * 15; g.fillStyle(0x4c4438, 0.75); g.fillCircle(sx + Math.cos(q) * d, LINE + Math.sin(q) * d, 5 + (i % 3) * 2); } g.lineStyle(7, 0x4a4a52, 1); for (const q of [a, a + 1.57]) { g.beginPath(); g.arc(sx, LINE, r * 0.62, q, q + 0.9); g.strokePath(); } g.fillStyle(INK, 1); g.fillCircle(sx, LINE, 13); g.fillStyle(0x9a969c, 1); g.fillCircle(sx, LINE, 9);
    if (roll > 0 && roll < 1) { for (let i = 0; i < 8; i++) { const u = (t * 2 + i / 8) % 1; air.fillStyle(0xc8a878, 0.5 * (1 - u)); air.fillCircle(sx + 50 + u * 90, LINE + 40 - u * 46 + Math.sin(i * 4) * 18, 10 + u * 20); } }
    if (k < 1) { // Whose hands, against whose.
      const y = 160, w = 250, us = v.v[2], th = v.v[3], m = clamp01(0.5 - (us - th) * 0.14); hi.fillStyle(INK, 0.9); hi.fillRoundedRect(600 - w / 2 - 5, y - 10, w + 10, 20, 6); hi.fillStyle(0x4ad07a, 1); hi.fillRect(600 - w / 2, y - 6, w * (1 - m), 12); hi.fillStyle(0xe8502a, 1); hi.fillRect(600 - w / 2 + w * (1 - m), y - 6, w * m, 12); hi.fillStyle(0xffffff, 1); hi.fillRect(600 - w / 2 + w * (1 - m) - 2, y - 11, 4, 22);
      if (v.v[4] > 0.5) { arrow(700 + Math.sin(t * 14) * 8, LINE - 60, 0, 0xff5a3a); bar(600, y + 18, 120, v.v[4] / 2.6, 0xff5a3a); }
    }
  },
  onFx: (kind, [x, y]) => ({ ms: 520, paint: ({ hi }, k) => { spray(hi, x, y, k, kind === 'snatch' ? 120 : 60, 14, kind === 'snatch' ? 0xff9a5a : 0xffe0a0); if (kind === 'snatch') for (let i = 0; i < 5; i++) { hi.lineStyle(4, 0xffffff, 1 - k); hi.lineBetween(x - 200 + i * 60 + k * 160, y - 20 + i * 10, x - 250 + i * 60 + k * 160, y - 20 + i * 10); } } }),
};
const knot = (k: number): number => 690 - 250 * k;
const stoneX = (v: View): number => 1120 - v.v[0] * 34 - v.v[7] * 1010;
/** The ones on the other end: the first few to come up, always the same ones. */
function team(v: View): View['husks'] { const cap = Math.max(2, Math.min(4, v.everyone().length)); return [...v.husks].filter((k) => k.variant.id !== MOLE).sort((a, b) => Number(b.variant.id === BEARER) - Number(a.variant.id === BEARER) || a.netId - b.netId).slice(0, cap); }
