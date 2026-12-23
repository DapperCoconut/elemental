import { mixC } from '../../../../isles/art/IsleArt';
import { clamp01, dist, type Host, type Job, type Script, type View } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { rope, spray } from '../kit';
import { INK, bell, orb, poly, quaver, ripples, shutEyes } from './art';
import { cry } from './din';

/** Near ones first, for somebody choosing between jobs of equal worth. */
export const nearFirst = (p: Pt, jobs: Job[]): Job[] => jobs.sort((a, b) => dist(a, p) - dist(b, p));

// ── 1. The sleepers ──────────────────────────────────────────────────

/** Three rows of them, wall to wall, and the clear floor between. */
const ROWS = [275, 415, 555], LANES = [208, 345, 485, 628], ROPES = [96, 1104], EACH = 18, GAP = 63, X0 = 64;
const BOLT: Pt = { x: 600, y: 648 };
/** How long a bell goes on swinging once it is let go. */
const swingFor = (h: { party: number }): number => (h.party === 1 ? 13 : 6);
/** v: 0–2 how far each row has gone left, 3–5 right (the third row parts, and only for two bells), 6–8 left bells (s), 9–11 right bells, 12–14 who is awake (bits), 15 who is over (bits), 16 the bolt 0–1, 17 the din has already woken some. */
export const sleepers: Script = {
  name: 'ring there, cross here',
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); },
  tick: (h) => {
    const v = h.v;
    for (let r = 0; r < 3; r++) {
      const l = v[6 + r] = Math.max(0, v[6 + r] - h.dt), q = v[9 + r] = Math.max(0, v[9 + r] - h.dt), both = l > 0 && q > 0;
      // The third row only turns over for one bell. It takes two to get them up.
      const wl = r < 2 ? l > 0 && l >= q : both, wr = r < 2 ? q > 0 && q > l : both;
      v[r] = clamp01(v[r] + (wl ? h.dt / 2.1 : -h.dt / 2.6)); v[3 + r] = clamp01(v[3 + r] + (wr ? h.dt / 2.1 : -h.dt / 2.6));
      for (const p of h.people) if (Math.abs(p.y - ROWS[r]) < 40) for (let i = 0; i < EACH; i++) {
        if (v[12 + r] & (1 << i)) continue;
        const s = sleeperAt(h, r, i);
        if (Math.hypot(p.x - s.x, (p.y - s.y) * 1.15) < 31) { wake(h, r, i); if (h.rnd() < 0.5) h.say(['You trod on somebody. He is up.', 'Mind their fingers! Go where they are NOT!'][r % 2]); break; }
      }
    }
    // Enough din and they do not need treading on.
    const up = (h.isle[4] ?? 0) > 0;
    if (up && !v[17]) for (let n = 0; n < (h.party === 1 ? 1 : 3); n++) { const r = Math.min(2, Math.floor(h.rnd() * 3)), i = Math.floor(h.rnd() * EACH); if (!(v[12 + r] & (1 << i))) wake(h, r, i); }
    v[17] = up ? 1 : 0;
    for (const p of h.people) if (p.y > 598 && !(v[15] & (1 << p.id))) { v[15] |= 1 << p.id; h.sfx('hush', 0.4); }
    const over = h.people.filter((p) => v[15] & (1 << p.id)).length;
    h.tally(over, h.people.length); h.progress((over / Math.max(1, h.people.length)) * 0.6 + v[16] * 0.4);
    if (v[16] >= 1 && over >= h.people.length) h.done();
  },
  focus: (v, _who, see) => {
    for (let r = 0; r < 3; r++) for (const s of [0, 1]) see(r * 2 + s, ROPES[s], LANES[r], r === 2 ? 'Pull. It needs the other bell as well' : 'Pull the bell rope', 0, 66);
    // From the far side, the last pair of bells is something to hide a noise behind.
    for (const s of [0, 1]) if (v.v[16] < 1) see(6 + s, ROPES[s], LANES[3], 'Ring, to cover the bolt', 0, 60);
    if (v.v[16] < 1) see(9, BOLT.x, BOLT.y, 'Draw the bolt, slowly', v.v[16], 72);
  },
  use: (h, key, p) => {
    const v = h.v;
    if (key === 9) {
      const was = v[16]; v[16] = Math.min(1, v[16] + (h.dt / (h.party === 1 ? 11 : 24)) * p.rate);
      if (Math.floor(was * 9) !== Math.floor(v[16] * 9)) { h.sfx('gear-turn', 0.6); const hid = v[8] > 0 || v[11] > 0; cry(h, BOLT.x, BOLT.y, hid ? 0.4 : 1.2, hid ? 0 : 0.03); if (!hid && (h.party > 1 || h.rnd() < 0.3)) { const i = 5 + Math.floor(h.rnd() * 8); if (!(v[14] & (1 << i))) wake(h, 2, i); if (h.rnd() < 0.4) h.say('It squeals like a pig. Somebody ring a bell over it!'); } }
      return;
    }
    const r = Math.min(2, Math.floor(key / 2)), i = (key % 2 ? 9 : 6) + r, full = swingFor(h);
    if (v[i] < full - 1) { h.sfx('clang', 0.8); h.fx('toll', ROPES[key % 2], ROWS[r]); cry(h, ROPES[key % 2], ROWS[r], 1.6, 0.012); }
    v[i] = full;
  },
  jobs: (h, p) => {
    const v = h.v, lane = laneOf(p.y);
    // Halfway through a row is no place to think again.
    for (let r = 0; r < 3; r++) if (Math.abs(p.y - ROWS[r]) < 50) return [{ key: 'over', x: p.x, y: LANES[r + 1], near: 10, all: true }];
    if (lane === 3) {
      if (v[16] >= 1) return [];
      const bolt: Job = { key: 'bolt', x: BOLT.x, y: BOLT.y - 16, work: true, many: true };
      return p.bot && h.party > 2 ? [...nearFirst(p, [0, 1].map((s): Job => ({ key: `cover${s}`, x: ROPES[s] + (s ? -14 : 14), y: LANES[3], work: true }))).slice(0, 1), bolt] : [bolt];
    }
    const open = clearOf(h, lane), side = lane < 2 ? (v[9 + lane] > v[6 + lane] ? 1 : 0) : -1;
    const atRope = [0, 1].find((s) => dist(p, { x: ROPES[s], y: LANES[lane] }) < 74), others = h.people.some((o) => o.id !== p.id && laneOf(o.y) === lane && dist(o, { x: ROPES[0], y: LANES[lane] }) > 80 && dist(o, { x: ROPES[1], y: LANES[lane] }) > 80);
    const over: Job = { key: 'over', x: lane === 2 ? 600 : side ? 440 : 760, y: LANES[lane + 1], near: 10, all: true }, wait: Job = { key: 'wait', x: over.x, y: LANES[lane], all: true };
    const pull = (s: number): Job => ({ key: `rope${lane}${s}`, x: ROPES[s] + (s ? -14 : 14), y: LANES[lane], work: true });
    if (open) return atRope !== undefined && others && h.party > 1 ? [pull(atRope)] : [over];
    if (lane < 2) return [pull(atRope ?? (v[6 + lane] > 0 ? 0 : v[9 + lane] > 0 ? 1 : p.x < 600 ? 0 : 1)), wait];
    // Two bells: one of us each end. Alone, ring one and run for the other.
    if (h.party === 1) return [pull(v[8] <= v[11] ? 0 : 1)];
    return [...nearFirst(p, [pull(0), pull(1)]), wait];
  },
  crew: 2,
  anchor: (h) => { const l = Math.min(3, ...h.people.map((p) => laneOf(p.y))); return { x: 640, y: LANES[l], r: 90 }; },
  goal: (v) => { const mine = laneOf(v.me.y); return mine === 3 ? (v.v[16] < 1 ? 'Draw the bolt, and ring a bell to cover the squeal' : 'Get the others across') : mine === 2 ? 'Both bells at once, and go through the middle' : null; },
  paint: ({ g, hi, v, t, ring, arrow, bar }) => {
    const mine = laneOf(v.me.y);
    for (let r = 0; r < 3; r++) {
      // Mattresses, and the ones who have not heard yet.
      g.fillStyle(0x1a1014, 0.45); g.fillRoundedRect(30, ROWS[r] - 30, 1140, 62, 14); g.fillStyle(0x5a2a30, 0.6); g.fillRoundedRect(34, ROWS[r] - 26, 1132, 54, 12); for (let i = 0; i < 24; i++) { g.lineStyle(1.6, 0xc89a6a, 0.35); g.lineBetween(52 + i * 47, ROWS[r] - 24, 46 + i * 47, ROWS[r] + 26); }
      const open = clearOf(v, r);
      if (open && mine === r) { const x = r === 2 ? 600 : v.v[9 + r] > v.v[6 + r] ? 440 : 760; g.fillStyle(0x8affb0, 0.16 + 0.05 * Math.sin(t * 6)); g.fillRoundedRect(x - 60, ROWS[r] - 50, 120, 100, 20); arrow(x, ROWS[r] + Math.sin(t * 5) * 8, Math.PI / 2, 0x8affb0); }
      for (let i = 0; i < EACH; i++) if (!(v.v[12 + r] & (1 << i))) {
        const s = sleeperAt(v, r, i), c = [0x7a8298, 0x8a7a90, 0x6a8088, 0x907c78][(i + r * 3) % 4];
        if (s.go > 0.03 && s.go < 0.97) orb(g, s.x, s.y - 8, 15, c, t * 9 + i, [{ x: s.x + s.d * 19, y: s.y - 11 }, { x: s.x + s.d * 15, y: s.y - 3 }]);
        else { g.fillStyle(INK, 0.4); g.fillEllipse(s.x, s.y + 13, 40, 11); const b = 1 + Math.sin(t * 1.5 + i * 0.9) * 0.05; for (const q of [-1, 1]) { g.fillStyle(INK, 1); g.fillCircle(s.x + q * 13, s.y + 10, 5.6); g.fillStyle(mixC(c, 0xffffff, 0.12), 1); g.fillCircle(s.x + q * 13, s.y + 9.5, 4); } g.fillStyle(INK, 1); g.fillEllipse(s.x, s.y, 37, 32 * b); g.fillStyle(c, 1); g.fillEllipse(s.x, s.y, 32, 27 * b); g.fillStyle(mixC(c, 0xffffff, 0.35), 0.8); g.fillEllipse(s.x - 5, s.y - 7, 13, 6); }
        shutEyes(g, s.x, s.y - 3, 14); // Nightcap.
        const n = [0xb83a44, 0x3a6a8a, 0xc89a3a][(i + r) % 3], w = Math.sin(t * 1.5 + i) * 2; poly(g, [[s.x - 13, s.y - 10], [s.x + 12, s.y - 12], [s.x + 21, s.y - 21 + w]], INK); poly(g, [[s.x - 10, s.y - 11], [s.x + 10, s.y - 12.5], [s.x + 18, s.y - 20 + w]], n); g.fillStyle(0xf0ece4, 1); g.fillCircle(s.x + 20, s.y - 21 + w, 4); g.fillRoundedRect(s.x - 14, s.y - 12, 27, 5, 2.5);
        if (s.go < 0.03 && (i * 5 + r) % 7 === 0) { const u = (t * 0.35 + i * 0.13) % 1; hi.lineStyle(2.2, 0xe8e0f4, (1 - u) * 0.8); const zx = s.x + 12 + u * 12, zy = s.y - 22 - u * 26, z = 4 + u * 4; hi.beginPath(); hi.moveTo(zx, zy); hi.lineTo(zx + z, zy); hi.lineTo(zx, zy + z); hi.lineTo(zx + z, zy + z); hi.strokePath(); }
      }
      for (const s of [0, 1]) { // A bell over each end of each row, and a rope to stand at.
        const x = ROPES[s], on = v.v[(s ? 9 : 6) + r] > 0, a = on ? Math.sin(t * 8 + s) * 0.42 : Math.sin(t + r) * 0.02, bx = s ? 1146 : 54, by = ROWS[r] - 66;
        hi.fillStyle(INK, 1); hi.fillRoundedRect(bx - 27, by - 14, 54, 11, 4); hi.fillStyle(0x8a5a3a, 1); hi.fillRoundedRect(bx - 25, by - 12, 50, 7, 3); bell(hi, bx, by - 4, 0.82, a, on ? 0xf0b84a : 0xb8843a);
        rope(hi, { x: bx + (s ? -18 : 18), y: by - 8 }, { x, y: LANES[r] - 22 + (on ? Math.sin(t * 8) * 5 : 0) }, 0xc83a3a, 4, 0.9, t); hi.fillStyle(INK, 1); hi.fillRoundedRect(x - 6, LANES[r] - 26, 12, 24, 5); hi.fillStyle(0xe86a5a, 1); hi.fillRoundedRect(x - 4, LANES[r] - 24, 8, 20, 4);
        const want = mine === r && !on && (r === 2 || v.v[(s ? 6 : 9) + r] <= 0); if (mine === r) ring(x, LANES[r] + 6, 32, on ? 0x8affb0 : 0xffd070); if (want) arrow(x, LANES[r] - 52 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070);
        if (r === 2 && mine === 3 && v.v[16] < 1) { rope(hi, { x: bx, y: by + 30 }, { x, y: LANES[3] - 22 }, 0xc83a3a, 4, 0.9, t); hi.fillStyle(INK, 1); hi.fillRoundedRect(x - 6, LANES[3] - 26, 12, 24, 5); hi.fillStyle(0xe86a5a, 1); hi.fillRoundedRect(x - 4, LANES[3] - 24, 8, 20, 4); ring(x, LANES[3] + 6, 32, on ? 0x8affb0 : 0xffd070); }
        if (on) { ripples(hi, bx, by + 26, t, 0.8, 0xffd878, 44); bar(x, LANES[r] + 28, 44, clamp01(v.v[(s ? 9 : 6) + r] / 6), 0xffd878); }
      }
    }
    // The door out, and a bolt as long as a man.
    const k = v.v[16], bx = BOLT.x - 74 + k * 78; g.fillStyle(INK, 1); g.fillRoundedRect(520, 662, 160, 26, 4); g.fillStyle(0x6a4632, 1); g.fillRoundedRect(523, 665, 154, 20, 3); hi.fillStyle(INK, 1); hi.fillRoundedRect(bx, 664, 118, 15, 6); hi.fillStyle(0xa8b0b8, 1); hi.fillRoundedRect(bx + 2, 666, 114, 11, 5); hi.fillStyle(0xffffff, 0.6); hi.fillRect(bx + 8, 668, 98, 2.5); hi.fillStyle(INK, 1); hi.fillCircle(bx + 22, 671, 11); hi.fillStyle(0xd8a03a, 1); hi.fillCircle(bx + 22, 671, 8);
    for (const x of [542, 658]) { hi.fillStyle(INK, 1); hi.fillRoundedRect(x - 9, 659, 18, 26, 4); hi.fillStyle(0x8a7a6a, 1); hi.fillRoundedRect(x - 7, 661, 14, 22, 3); }
    if (mine === 3 && k < 1) { ring(BOLT.x, BOLT.y - 10, 40, 0xffd070); arrow(BOLT.x, BOLT.y - 66 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070); }
  },
  onFx: (kind, [x, y]) => kind === 'toll' ? { ms: 800, paint: ({ hi }, k) => { for (let i = 0; i < 3; i++) { const q = clamp01(k * 1.4 - i * 0.18); hi.lineStyle(6 * (1 - q), 0xffd878, 1 - q); hi.strokeEllipse(x, y - 30, 460 * q, 300 * q); } } } : { ms: 500, paint: ({ hi }, k) => spray(hi, x, y - 10, k, 60, 10, 0xf0ece4) },
};
const laneOf = (y: number): number => ROWS.filter((r) => y > r).length;
function sleeperAt(v: View, r: number, i: number): Pt & { go: number; d: number } {
  const base = X0 + i * GAP, half = i < EACH / 2, l = v.v[r] ?? 0, q = v.v[3 + r] ?? 0, e = (k: number) => k * k * (3 - 2 * k), y = ROWS[r] + ((i * 7) % 5) * 3 - 6;
  if (r === 2) { const k = half ? l : q, to = half ? 64 + i * 42 : 1136 - (EACH - 1 - i) * 42; return { x: base + (to - base) * e(k), y, go: k, d: half ? -1 : 1 }; }
  const k = l > 0 ? l : q, to = l > 0 ? 64 + i * 26 : 1136 - (EACH - 1 - i) * 26;
  return { x: base + (to - base) * e(k), y: y + (k > 0 ? ((i % 3) - 1) * 9 * k : 0), go: k, d: l > 0 ? -1 : 1 };
}
/** Is there a way through this row, and will there still be in a moment? */
function clearOf(v: View, r: number): boolean {
  const l = v.v[6 + r], q = v.v[9 + r];
  return r < 2 ? Math.max(v.v[r], v.v[3 + r]) > 0.88 && Math.max(l, q) > 0.5 : v.v[2] > 0.88 && Math.min(l, q) > 0.5;
}
function wake(h: Host, r: number, i: number): void { const s = sleeperAt(h, r, i); h.v[12 + r] |= 1 << i; h.summon(null, s.x, s.y, 900); h.fx('wake', s.x, s.y); h.sfx('ghost-wail', 0.5); cry(h, s.x, s.y, 1.4, 0.05); }

// ── 2. The chord ─────────────────────────────────────────────────────

/** Six of the Great Organ's pedals, set into the floor for people the size of the Maestro's opinion of himself. */
const KEYS = [60, 240, 420, 780, 960, 1140], KEY_Y = 610, BELLOWS: Pt = { x: 600, y: 596 };
const HUES = [0xe85a5a, 0xf0a03a, 0xe8d84a, 0x6ad07a, 0x5aa8f0, 0xb87af0];
const chords = (h: { party: number }): number => (h.party === 1 ? 4 : 6);
/** How long a pedal takes to come back up. */
const sticks = (h: { party: number }): number => [14, 7, 5.5, 1.7][Math.min(3, h.party - 1)];
/** v: 0 wind, 1 chords played, 2 this chord 0–1, 3–8 each pedal still down (s), 9–11 the chord (−1 none), 12 a pedal that has stuck (−1 none), 13 kicking it 0–1, 14 pumping (s), 15 sounding. */
export const chord: Script = {
  name: 'one on the bellows, the rest on the chord',
  begin: (h) => { h.v.push(0.35, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -1, 0, 0, 0); deal(h); h.tally(0, chords(h)); },
  tick: (h) => {
    const v = h.v, want = wanted(h), down = want.every((k) => v[3 + k] > 0), easy = [0.5, 0.5, 0.7, 0.6, 1][h.party];
    let held = 0;
    for (let i = 0; i < 6; i++) { if (v[3 + i] > 0) held++; v[3 + i] = Math.max(0, v[3 + i] - h.dt); }
    v[14] = Math.max(0, v[14] - h.dt);
    v[0] = clamp01(v[0] - h.dt * easy * (1 / 20 + held / 40 + (v[12] >= 0 ? 1 / 16 : 0)));
    const on = down && v[0] > 0.02 && v[12] < 0; v[15] = on ? 1 : 0;
    if (on) {
      v[2] = Math.min(1, v[2] + h.dt / 3); cry(h, 600, 470, 1.8);
      if (h.rnd() < h.dt * 5) h.sfx('piano-key', 0.45);
    } else v[2] = Math.max(0, v[2] - h.dt / 5);
    if (v[2] >= 1) {
      v[1]++; v[2] = 0; h.tally(v[1], chords(h)); h.shards(1); h.sfx('holy-chord', 0.9);
      for (const k of want) { h.fx('column', KEYS[k], k); h.smite(KEYS[k], 470, 96, 90); h.smite(KEYS[k], 600, 80, 90); v[3 + k] = 0; }
      if (v[1] >= chords(h)) { h.done(); return; }
      deal(h);
      if (v[1] === 2) h.say('That was a third. Now the full chord. Three of them.', 'Patter');
      if (v[1] === 3 || v[1] === 5) { // An organ-builder would call it a cipher. An organ-builder has better words than that for it, too.
        let i = 0; while (want.includes(i) || wanted(h).includes(i)) i++; v[12] = i; v[13] = 0; h.sfx('train-horn', 0.5); h.say('A pedal has stuck down! It is eating all the wind. Kick it loose!');
      } else { h.summon(null); if (h.party > 1) h.summon(null); }
    }
    h.progress((v[1] + v[2]) / chords(h));
    if (v[12] >= 0) cry(h, KEYS[v[12]], KEY_Y - 60, 1.3, h.dt * 0.012);
  },
  focus: (v, _who, see) => {
    see(9, BELLOWS.x, BELLOWS.y, 'Tread the bellows', v.v[0], 74);
    KEYS.forEach((x, i) => { if (v.v[12] === i) see(i, x, KEY_Y, 'Kick it loose', v.v[13], 66); else see(i, x, KEY_Y, wanted(v).includes(i) ? 'Stand on the pedal' : 'Not this one', 0, wanted(v).includes(i) ? 66 : 40); });
  },
  use: (h, k, p) => {
    const v = h.v;
    if (k === 9) { if (v[14] <= 0) h.sfx('gust', 0.35); v[0] = clamp01(v[0] + (h.dt / 3.4) * p.rate); v[14] = 0.6; return; }
    if (v[12] === k) { v[13] += (h.dt / 1.4) * p.rate; if (v[13] >= 1) { v[12] = -1; v[13] = 0; h.sfx('spear-throw', 0.6); h.sfx('clang', 0.5); h.shards(1); h.say('Free! Breathe!'); } return; }
    if (!wanted(h).includes(k)) return;
    if (v[3 + k] <= 0) h.sfx('piano-key', 0.8); v[3 + k] = Math.max(v[3 + k], sticks(h));
  },
  jobs: (h, p) => {
    const v = h.v, want = wanted(h), out: Job[] = [], stick = sticks(h), here = (q: Pt): boolean => dist(p, q) < 66;
    const pump: Job = { key: 'pump', x: BELLOWS.x, y: BELLOWS.y + 14, work: true }, pumping = here(pump) && p.hold && v[0] < 0.96;
    if (v[12] >= 0) out.push({ key: 'cipher', x: KEYS[v[12]], y: KEY_Y, work: true });
    const keys = want.map((k): Job & { k: number } => ({ key: `k${k}`, x: KEYS[k], y: KEY_Y, work: true, k })), low = v[0] < (h.party === 1 ? 0.3 : 0.45);
    if (h.party >= 4) { // Enough of us for one each. The people at it choose first; a bot keeps the wind up.
      if (p.bot) out.push(pump); out.push(...nearFirst(p, keys)); if (!p.bot && low) out.push(pump);
      return out;
    }
    if (pumping || (low && (h.party === 1 || p.bot))) out.push(pump);
    // Too few: whichever is nearest coming back up.
    out.push(...keys.filter((q) => !h.people.some((o) => o.id !== p.id && dist(o, q) < 60)).sort((a, b) => v[3 + a.k] - v[3 + b.k]).filter((q) => v[3 + q.k] < stick - 0.4));
    if (!out.length) out.push(pump);
    return out;
  },
  crew: 3,
  anchor: () => ({ x: 640, y: 440, r: 170 }),
  goal: (v) => (v.v[12] >= 0 ? 'A pedal has stuck. Kick it loose!' : v.v[0] < 0.08 ? 'No wind! Somebody tread the bellows!' : v.v[15] ? 'That is it! HOLD it!' : null),
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const want = wanted(v), wind = v.v[0], sound = v.v[15] > 0;
    KEYS.forEach((x, i) => {
      const on = v.v[3 + i] > 0, hot = want.includes(i), stuck = v.v[12] === i, c = HUES[i], dy = on || stuck ? 5 : 0;
      if (hot) { g.fillStyle(c, (on ? 0.5 : 0.24) + 0.08 * Math.sin(t * 6)); g.fillRoundedRect(x - 31, 328 + dy, 62, 326, 6); }
      g.fillStyle(INK, 1); g.fillRoundedRect(x - 32, KEY_Y - 24 + dy, 64, 56, 8); g.fillStyle(hot ? mixC(c, 0xffffff, on ? 0.45 : 0.15) : stuck ? 0xff6a4a : 0xe8e0cc, 1); g.fillRoundedRect(x - 28, KEY_Y - 21 + dy, 56, 46, 6); g.fillStyle(0xffffff, 0.4); g.fillRoundedRect(x - 24, KEY_Y - 18 + dy, 48, 7, 3); if (!dy) { g.fillStyle(0x000000, 0.25); g.fillRect(x - 28, KEY_Y + 19, 56, 6); }
      quaver(g, x, KEY_Y + 9 + dy, 1.3, INK, 0.75);
      if (hot) { ring(x, KEY_Y + 6, 38, on ? 0x8affb0 : c); if (!on) arrow(x, KEY_Y - 62 + Math.sin(t * 5 + i) * 6, Math.PI / 2, c); else bar(x, KEY_Y + 42, 50, clamp01(v.v[3 + i] / 1.7), 0x8affb0); }
      if (stuck) { ring(x, KEY_Y, 44, 0xff5a3a); arrow(x, KEY_Y - 66 + Math.sin(t * 9) * 7, Math.PI / 2, 0xff5a3a); for (let n = 0; n < 5; n++) { const u = (t * 1.5 + n / 5) % 1; hi.lineStyle(4 * (1 - u), 0xff8a6a, 1 - u); hi.lineBetween(x + (n - 2) * 9, KEY_Y - 40 - u * 60, x + (n - 2) * 13, KEY_Y - 56 - u * 60); } }
      // What it plays: sound, going straight up.
      if ((on && hot && wind > 0.02) || stuck) for (let n = 0; n < 6; n++) { const u = (t * (sound ? 1.3 : 0.7) + n / 6) % 1; air.fillStyle(stuck ? 0xff6a4a : c, 0.2 * (1 - u)); air.fillEllipse(x, KEY_Y - 60 - u * 330, 40 + u * 34, 26); }
    });
    // The bellows: a leather lung with a tread at each side.
    const b = BELLOWS, up = 18 + wind * 40, tr = v.v[14] > 0 ? Math.sin(t * 9) : 0; g.fillStyle(0x0a0608, 0.45); g.fillEllipse(b.x, b.y + 10, 150, 38);
    g.fillStyle(INK, 1); g.fillRoundedRect(b.x - 62, b.y - 4, 124, 18, 5); g.fillStyle(0x7a4a30, 1); g.fillRoundedRect(b.x - 59, b.y - 1, 118, 12, 4);
    for (let i = 0; i < 5; i++) { const y = b.y - 4 - (i * up) / 5, w = 104 + (i % 2 ? 12 : 0); g.fillStyle(INK, 1); g.fillRoundedRect(b.x - w / 2 - 2, y - up / 5 - 2, w + 4, up / 5 + 4, 5); g.fillStyle(i % 2 ? 0xa85a44 : 0x8a4236, 1); g.fillRoundedRect(b.x - w / 2, y - up / 5, w, up / 5 + 1, 4); }
    g.fillStyle(INK, 1); g.fillRoundedRect(b.x - 60, b.y - up - 15, 120, 14, 5); g.fillStyle(0xb8784a, 1); g.fillRoundedRect(b.x - 57, b.y - up - 13, 114, 9, 4); for (const s of [-1, 0, 1]) { g.fillStyle(0xf0c860, 1); g.fillCircle(b.x + s * 46, b.y - up - 8.5, 2.6); }
    for (const s of [-1, 1]) { const y = b.y + 10 + s * tr * 6; g.fillStyle(INK, 1); g.fillRoundedRect(b.x + s * 34 - 24, y, 48, 14, 4); g.fillStyle(0xd8a878, 1); g.fillRoundedRect(b.x + s * 34 - 21, y + 2, 42, 8, 3); }
    hi.fillStyle(INK, 0.9); hi.fillRoundedRect(b.x + 72, b.y - 66, 18, 80, 5); hi.fillStyle(wind < 0.2 ? 0xff6a4a : 0x9ad8f0, 1); hi.fillRect(b.x + 76, b.y - 62 + 72 * (1 - wind), 10, 72 * wind);
    if (wind < 0.4) { ring(b.x, b.y + 12, 44, 0xffd070); arrow(b.x, b.y - up - 44 + Math.sin(t * 6) * 6, Math.PI / 2, 0xffd070); }
    // How much of the chord they have heard so far.
    if (v.v[2] > 0) { air.fillStyle(INK, 0.85); air.fillRoundedRect(480, 372, 240, 16, 8); air.fillStyle(sound ? 0xffe08a : 0x9a8a6a, 1); air.fillRoundedRect(483, 375, 234 * v.v[2], 10, 5); if (sound) for (let i = 0; i < 4; i++) { const u = (t * 0.8 + i / 4) % 1; quaver(air, 510 + i * 60, 360 - u * 46, 1.3, HUES[want[i % want.length]], 1 - u); } }
  },
  onFx: (_k, [x, i]) => ({ ms: 900, paint: ({ air, hi }, k) => { air.fillStyle(HUES[i] ?? 0xffffff, 0.55 * (1 - k)); air.fillRect(x - 34 * (1 - k * 0.6), 100, 68 * (1 - k * 0.6), 550); air.fillStyle(0xffffff, 0.6 * (1 - k)); air.fillRect(x - 12 * (1 - k), 100, 24 * (1 - k), 550); spray(hi, x, 600, k, 110, 14, HUES[i] ?? 0xffffff); } }),
};
function wanted(v: View): number[] { return [v.v[9], v.v[10], v.v[11]].filter((k) => k >= 0); }
/** The next chord: two notes at first, then three. Alone, they are close together. */
function deal(h: Host): void {
  const v = h.v, n = v[1] < 2 ? 2 : 3, was = v[1] ? wanted(h).join() : '', all = h.party === 1 ? [0, 1, 2, 3].map((q) => q + (v[1] % 2 ? 2 : 0)) : [0, 1, 2, 3, 4, 5];
  let pick: number[] = [];
  for (let tries = 0; tries < 9; tries++) { const pool = [...all]; pick = []; while (pick.length < n) pick.push(pool.splice(Math.floor(h.rnd() * pool.length), 1)[0]); pick.sort((a, b) => a - b); if (pick.join() !== was) break; }
  v[9] = pick[0]; v[10] = pick[1]; v[11] = pick[2] ?? -1;
}

