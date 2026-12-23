import { mixC, mulberry, type G } from '../../../../isles/art/IsleArt';
import type { Solid } from '../../../../isles/IslesTypes';
import { clamp01, dist, isleHusk, type Host, type Job, type Person, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_DELIVERED, T_GROUND, type Pt } from '../../JourneyTypes';
import { handWheel, spray } from '../kit';
import { cloud, gustAngle, gustAt, gustK, inLee, nearFirst } from './wind';

const BOOTS = isleHusk('air', 'boots'), KITE = isleHusk('air', 'kite');

// ── 3. Catch a falling star ──────────────────────────────────────────

const LENS: Pt = { x: 600, y: 380 }, SET: Pt = { x: 520, y: 424 }, IRIS: Pt = { x: 690, y: 424 };
const FALL = 4.4, KEEP = 17, HELD = 4;
const need = (h: { party: number }): number => (h.party === 1 ? 7 : 9);
const star3 = (i: number): number => 4 + i * 4;
/** v: [set in the lens, shutter held open (s), next one (s), how many have fallen, then three falling: x, y, seconds up (−1 none), big; then four caught: warmth 0–1; then whether each is big]. th: the caught ones. */
export const stars: Script = {
  name: 'stand under a falling star and catch it',
  crew: 2,
  begin: (h) => { h.v.push(0, 0, 1.5, 0); for (let i = 0; i < 3; i++) h.v.push(0, 0, -1, 0); for (let i = 0; i < HELD * 2; i++) h.v.push(0); for (let i = 0; i < HELD; i++) h.th.push([-90, -90, T_DELIVERED, 0]); h.tally(0, need(h)); },
  tick: (h) => {
    const v = h.v;
    v[1] = Math.max(0, v[1] - h.dt); v[2] -= h.dt;
    if (v[2] <= 0) {
      const i = [0, 1, 2].find((n) => v[star3(n) + 2] < 0);
      v[2] = (h.party === 1 ? 4.6 : 4) + h.rnd() * 1.4;
      for (let tries = 0; i !== undefined && tries < 14; tries++) {
        const x = 110 + h.rnd() * 980, y = 150 + h.rnd() * 460, n = h.nav.nearest(x, y);
        if (Math.hypot(n.x - x, n.y - y) > 4 || dist({ x, y }, LENS) < 190 || dist({ x, y }, h.def.den) < 130 || [0, 1, 2].some((q) => v[star3(q) + 2] >= 0 && Math.hypot(v[star3(q)] - x, v[star3(q) + 1] - y) < 210)) continue;
        // The third is a whopper. So is every third after it.
        const big = v[3] % 3 === 2 ? 1 : 0, s = star3(i); v[s] = x; v[s + 1] = y; v[s + 2] = FALL + big * 1.4; v[s + 3] = big; v[3]++; h.sfx(big ? 'meteor' : 'sparkle', big ? 0.5 : 0.7);
        if (v[3] === 3) h.say(h.party === 1 ? 'That is a big one. Bend your knees.' : 'That is a BIG one. It wants two of you under it!');
        break;
      }
    }
    for (let i = 0; i < 3; i++) {
      const s = star3(i); if (v[s + 2] < 0) continue;
      const w = gustAt(h, v[s], v[s + 1]); // They blow about like anything else.
      if (w) { const x = v[s] + w.x * 0.75 * h.dt, y = v[s + 1] + w.y * 0.75 * h.dt; if (h.nav.reachable(x, y) && x > 70 && x < 1130 && y > 120 && y < 650) { v[s] = x; v[s + 1] = y; } }
      v[s + 2] -= h.dt; if (v[s + 2] > 0) continue;
      const big = v[s + 3] > 0, x = v[s], y = v[s + 1], r = big ? 84 : 58, under = h.people.filter((p) => Math.hypot(p.x - x, p.y - y) < r), free = under.filter((p) => h.carrying(p.id) < 0).sort((a, b) => dist(a, { x, y }) - dist(b, { x, y }))[0], slot = h.th.findIndex((q) => q[2] === T_DELIVERED);
      v[s + 2] = -1;
      const caught = !!free && under.length >= (big && h.party > 1 ? 2 : 1);
      if (slot >= 0) { v[16 + slot] = caught ? 1 : 0.5; v[16 + HELD + slot] = big && caught ? 1 : 0; h.th[slot] = [x, y, T_GROUND, 0]; }
      if (caught && slot >= 0) { h.take(slot, free.id); h.fx('caught', x, y, big ? 1 : 0); h.sfx('crystal-chime', 0.9); h.shards(big ? 2 : 1); } else { h.blast(x, y, big ? 130 : 92, 0x8ac8ff, big ? 34 : 22, 150); h.sfx('crystal-shatter', 0.7); if (big && under.length) h.say('One pair of arms was never going to hold that.'); }
    }
    h.th.forEach((q, i) => {
      if (q[2] === T_DELIVERED) return;
      v[16 + i] -= (h.dt / KEEP) * (gustK(h) > 0.3 && !inLee(h, q[0], q[1]) ? 1.8 : 1) * (h.party === 1 ? 0.75 : 1);
      if (v[16 + i] <= 0) { h.fx('cold', q[0], q[1]); h.sfx('sizzle', 0.5); q[2] = T_DELIVERED; q[0] = q[1] = -90; }
    });
    h.progress(v[0] / need(h)); if (v[0] >= need(h)) { h.sfx('light-beam', 1); h.fx('beam', LENS.x, LENS.y); h.done(); }
  },
  focus: (v, who, see) => {
    const c = v.carrying(who);
    if (c >= 0) see(20, SET.x, SET.y, v.v[1] > 0 ? 'Set it in the lens' : 'Shut. Somebody hold the wheel!', v.v[16 + c], 66);
    else v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(i, q[0], q[1], 'Take what is left of it', v.v[16 + i]); });
    see(21, IRIS.x, IRIS.y, 'Hold the shutter open', 0, 62);
  },
  use: (h, key, p) => {
    const v = h.v, c = h.carrying(p.id);
    if (key === 21) { v[1] = h.party === 1 ? 7 : 0.4; if (h.rnd() < h.dt * 2) h.sfx('gear-turn', 0.3); return; }
    if (key < 20) { if (c < 0 && h.th[key][2] === T_GROUND) h.take(key, p.id); return; }
    if (c < 0 || v[1] <= 0) return;
    const worth = v[16 + HELD + c] ? 2 : 1; h.th[c] = [-90, -90, T_DELIVERED, 0]; const was = v[0]; v[0] = Math.min(need(h), v[0] + worth); h.tally(v[0], need(h)); h.fx('set', LENS.x, LENS.y - 20); h.sfx('holy-chord', 0.5);
    if (was < need(h) / 2 && v[0] >= need(h) / 2 && v[0] < need(h)) { h.say('It is waking up. So is everything that hates it.'); v[2] = Math.min(v[2], 0.3); h.summon(KITE); h.summon(KITE); h.summon(null); }
  },
  jobs: (h, p) => {
    const v = h.v, c = h.carrying(p.id), out: Job[] = [], iris: Job = { key: 'iris', x: IRIS.x, y: IRIS.y + 6, work: true };
    if (c >= 0) return h.party === 1 && v[1] < 0.8 && (dist(p, IRIS) < 60 || v[1] <= 0 || dist(p, SET) > 60 * v[1]) ? [iris] : [{ key: `set${c}`, x: SET.x, y: SET.y + 6, work: v[1] > 0, near: 30 }];
    const loaded = h.people.some((q) => q.id !== p.id && h.carrying(q.id) >= 0), manned = h.people.some((q) => q.id !== p.id && q.hold && dist(q, IRIS) < 60);
    if (loaded && !manned && h.party > 1) out.push(iris);
    const up = [0, 1, 2].filter((i) => v[star3(i) + 2] >= 0).map((i) => ({ x: v[star3(i)], y: v[star3(i) + 1], i, big: v[star3(i) + 3] > 0 }));
    for (const s of up.sort((a, b) => dist(a, p) - dist(b, p))) { const others = h.people.filter((q) => q.id !== p.id && dist(q, s) < 40).length; if (others < (s.big ? 2 : 1)) for (let n = 0; n < (s.big && h.party > 1 ? 2 : 1); n++) out.push({ key: `star${s.i}.${n}`, x: s.x + (s.big ? n * 34 - 17 : 0), y: s.y, near: 10 }); }
    out.push(...nearFirst(p, h.th.flatMap((q, i): Job[] => (q[2] === T_GROUND && v[16 + i] > 0.2 ? [{ key: `ember${i}`, x: q[0], y: q[1], work: true }] : []))));
    if (!out.length && h.party > 1) out.push(iris);
    return out;
  },
  speed: (v, who) => (who >= 0 && v.carrying(who) >= 0 ? 0.95 : 1),
  goal: (v) => { const c = v.carrying(v.mySlot); if (c >= 0) return v.v[1] > 0 ? 'The shutter is open. Set it in the lens!' : 'To the lens, before it goes cold'; if (v.th.some((q) => q[2] === T_CARRIED) && v.v[1] <= 0) return 'Somebody has a star. Hold the shutter open!'; return null; },
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const open = v.v[1] > 0, n = v.v[0], full = v.st.n[1] || 7, done = !!v.st.dn;
    // The great lens, on its gimbal, in the middle of its own map of the sky.
    const { x, y } = LENS;
    g.fillStyle(0x04060e, 0.5); g.fillEllipse(x, y + 30, 170, 54);
    for (const a of [0.5, 2.64, -Math.PI / 2 + 0.01]) { g.lineStyle(15, 0x140e0a, 1); g.lineBetween(x, y - 10, x + Math.cos(a) * 62, y + 16 + Math.sin(a) * 26); g.lineStyle(9, 0x9a6a2c, 1); g.lineBetween(x, y - 10, x + Math.cos(a) * 62, y + 16 + Math.sin(a) * 26); }
    g.fillStyle(0x140e0a, 1); g.fillCircle(x, y - 18, 58); g.fillStyle(0xb8842c, 1); g.fillCircle(x, y - 18, 54); g.fillStyle(0xf0c860, 1); g.fillEllipse(x - 10, y - 40, 74, 38); g.fillStyle(0xb8842c, 1); g.fillCircle(x, y - 14, 48);
    for (let i = 0; i < full; i++) { const a = -Math.PI / 2 + (i / full) * 6.283, sx = x + Math.cos(a) * 49, sy = y - 18 + Math.sin(a) * 49; g.fillStyle(0x140e0a, 1); g.fillCircle(sx, sy, 7.5); g.fillStyle(i < n ? 0xe8fbff : 0x3a2c1c, 1); g.fillCircle(sx, sy, 5.4); if (i < n) { air.fillStyle(0x9adcff, 0.25); air.fillCircle(sx, sy, 13 + Math.sin(t * 5 + i) * 2); } }
    g.fillStyle(0x0a1434, 1); g.fillCircle(x, y - 18, 39); const lit = n / full;
    g.fillStyle(mixC(0x24407a, 0xd8f4ff, lit), 1); g.fillCircle(x, y - 18, 34); g.fillStyle(0xffffff, 0.4 + 0.4 * lit); g.fillEllipse(x - 12, y - 33, 22, 11);
    const o = open || done ? 1 : 0.12; for (let i = 0; i < 6; i++) { const a = i * 1.047 + (1 - o) * 0.5, r = 38, q = 6 + 30 * o; hi.fillStyle(i % 2 ? 0x5a5264 : 0x6e667a, 1); hi.beginPath(); hi.moveTo(x + Math.cos(a) * r, y - 18 + Math.sin(a) * r); hi.lineTo(x + Math.cos(a + 1.05) * r, y - 18 + Math.sin(a + 1.05) * r); hi.lineTo(x + Math.cos(a + 1.4) * q, y - 18 + Math.sin(a + 1.4) * q); hi.closePath(); hi.fillPath(); hi.lineStyle(1.5, 0x1a1620, 1); hi.strokePath(); }
    handWheel(g, IRIS.x, IRIS.y - 8, 19, open ? t * 4 : 0, 0x9a6ad8); g.lineStyle(5, 0x140e0a, 1); g.lineBetween(IRIS.x - 18, IRIS.y - 14, x + 44, y - 4); g.lineStyle(2.5, 0xc89a4a, 1); g.lineBetween(IRIS.x - 18, IRIS.y - 14, x + 44, y - 4);
    const loaded = v.th.some((q) => q[2] === T_CARRIED); if (loaded && !open) { ring(IRIS.x, IRIS.y + 6, 36, 0xffd070); arrow(IRIS.x, IRIS.y - 52 + Math.sin(t * 6) * 5, Math.PI / 2, 0xffd070); }
    if (v.carrying(v.mySlot) >= 0) { ring(SET.x, SET.y, 38, open ? 0x8affb0 : 0xff9a5a); arrow(SET.x, SET.y - 44 + Math.sin(t * 6) * 5, Math.PI / 2, open ? 0x8affb0 : 0xff9a5a); } else { g.lineStyle(2, 0x8ab0e0, 0.4); g.strokeEllipse(SET.x, SET.y + 4, 58, 30); }
    for (let i = 0; i < 3; i++) {
      const s = star3(i), up = v.v[s + 2]; if (up < 0) continue;
      const sx = v.v[s], sy = v.v[s + 1], big = v.v[s + 3] > 0, k = clamp01(1 - up / (FALL + (big ? 1.4 : 0))), r = big ? 84 : 58, c = big ? 0xffc86a : 0x9ae0ff, under = v.everyone().filter((p) => Math.hypot(p.x - sx, p.y - sy) < r).length, ok = under >= (big && v.everyone().length > 1 ? 2 : 1);
      g.fillStyle(0x04060e, 0.2 + 0.25 * k); g.fillEllipse(sx, sy + 8, r * 1.5 * (0.4 + 0.6 * k), r * (0.4 + 0.6 * k)); g.fillStyle(c, 0.12 + 0.14 * k); g.fillEllipse(sx, sy + 8, r * 2, r * 1.45); g.lineStyle(4, ok ? 0x8affb0 : c, 0.95); g.strokeEllipse(sx, sy + 8, r * 2, r * 1.45); g.lineStyle(3, 0xffffff, 0.8); g.strokeEllipse(sx, sy + 8, r * 2 * (1 - k) + 14, (r * 2 * (1 - k) + 14) * 0.72);
      if (big) for (const d of [-1, 1]) { g.fillStyle(under > (d > 0 ? 1 : 0) ? 0x8affb0 : 0xffe8b8, 0.75); g.fillEllipse(sx + d * 26 - 7, sy + 10, 9, 17); g.fillEllipse(sx + d * 26 + 7, sy + 10, 9, 17); }
      if (!ok) arrow(sx, sy - 40 + Math.sin(t * 6) * 6, Math.PI / 2, c);
      const h = up * 205, px = sx + h * 0.42, py = sy - h - 12;
      for (let q = 9; q > 0; q--) { air.fillStyle(q % 2 ? c : 0xffffff, 0.09 * (10 - q)); air.fillCircle(px + q * 7.5 + Math.sin(t * 20 + q) * 2, py - q * 17, (big ? 21 : 13) * (1 - q / 11)); }
      starBody(air, px, py, big ? 25 : 16, t * 3, c);
    }
    v.th.forEach((q, i) => {
      if (q[2] === T_DELIVERED) return;
      const up = q[2] === T_CARRIED, w = clamp01(v.v[16 + i]), big = v.v[16 + HELD + i] > 0, c = mixC(0x5a6478, big ? 0xffc86a : 0x9ae0ff, clamp01(w * 1.4)), qy = q[1] - (up ? 54 : 6), l = up ? air : g;
      l.fillStyle(c, 0.16 * w + 0.05); l.fillCircle(q[0], qy, 32 + Math.sin(t * 6) * 3); starBody(l, q[0], qy, (big ? 21 : 15) * (0.75 + 0.25 * w), t * 1.2, c); if (!up) ring(q[0], q[1] + 4, 28, 0x9ae0ff); bar(q[0], qy - 32, 44, w, w < 0.35 ? 0xff7a5a : 0x9ae0ff);
    });

  },
  onFx: (kind, [x, y, b]) => (kind === 'beam' ? { ms: 3200, paint: ({ air }, k) => { const w = 60 * Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.5) * (1 - k * 0.6); for (const [q, a] of [[1, 0.25], [0.6, 0.4], [0.25, 0.8]] as const) { air.fillStyle(q < 0.3 ? 0xffffff : 0x9adcff, a * (1 - k)); air.fillTriangle(x - w * q, 760, x + w * q, 760, x, y - 18); air.fillRect(x - w * q * 0.5, -20, w * q, y); } } }
    : { ms: kind === 'cold' ? 700 : 620, paint: ({ hi, air }, k) => { spray(hi, x, y - 20, k, kind === 'cold' ? 40 : b ? 130 : 90, 14, kind === 'cold' ? 0x8a94a8 : b ? 0xffd48a : 0xc8f0ff); if (kind !== 'cold') { air.lineStyle(5 * (1 - k), 0xffffff, 1 - k); air.strokeCircle(x, y - 20, 20 + k * 80); } } }),
};
export function starBody(g: G, x: number, y: number, r: number, a: number, c: number): void {
  const shape = (s: number, col: number, dx = 0, dy = 0): void => { g.fillStyle(col, 1); g.beginPath(); for (let i = 0; i < 10; i++) { const q = a + (i * Math.PI) / 5, d = (i % 2 ? 0.52 : 1.12) * r * s; if (i) g.lineTo(x + dx + Math.cos(q) * d, y + dy + Math.sin(q) * d); else g.moveTo(x + dx + Math.cos(q) * d, y + dy + Math.sin(q) * d); } g.closePath(); g.fillPath(); };
  shape(1.24, 0x141a30); shape(1, c); shape(0.62, mixC(c, 0xffffff, 0.65), -r * 0.08, -r * 0.1);
  g.fillStyle(0x141a30, 1); g.fillCircle(x - r * 0.24, y, r * 0.12); g.fillCircle(x + r * 0.24, y, r * 0.12);
}

// ── 4. The balance ───────────────────────────────────────────────────

/** The orrery's floor, let down on one chain. */
export const PLATE = { x: 600, y: 392, rx: 480, ry: 246 };
/** Everything off the plate, as steps. */
export const plateWalls: Solid[] = (() => {
  const out: Solid[] = [{ kind: 'rect', x: 0, y: 0, w: 1200, h: PLATE.y - PLATE.ry + 14 }, { kind: 'rect', x: 0, y: PLATE.y + PLATE.ry - 4, w: 1200, h: 800 }];
  for (let y = PLATE.y - PLATE.ry; y < PLATE.y + PLATE.ry; y += 24) { const q = Math.max(Math.abs(y - PLATE.y), Math.abs(y + 24 - PLATE.y)) / PLATE.ry, w = q >= 1 ? 0 : PLATE.rx * Math.sqrt(1 - q * q); out.push({ kind: 'rect', x: 0, y, w: PLATE.x - w, h: 24 }, { kind: 'rect', x: PLATE.x + w, y, w: 1200 - PLATE.x - w, h: 24 }); }
  return out;
})();
const WINCH: Pt = { x: 600, y: 400 }, LIMIT = 0.52, PIGS: Pt[] = [{ x: 470, y: 520 }, { x: 730, y: 520 }];
const weigh = (husk: { variant: { id: string } }): number => (husk.variant.id === BOOTS ? 1.8 : 0.55);
/** Where the weight is, without person `skip`: the pull each way, 1 being one body at the very rim. */
function load(v: View, skip = -1): Pt {
  let x = 0, y = 0; const add = (p: Pt, w: number): void => { x += (w * (p.x - PLATE.x)) / PLATE.rx; y += (w * (p.y - PLATE.y)) / PLATE.ry; };
  for (const p of v.everyone()) if (p.id !== skip) add(p, 1);
  for (const k of v.husks) add(k, weigh(k));
  for (const q of v.th) if (q[2] !== T_CARRIED || Math.floor(q[3] / 1000) !== skip) add({ x: q[0], y: q[1] }, 2);
  if (v.v[9] > 0) add({ x: v.v[5], y: v.v[6] }, v.v[10]);
  const k = gustK(v), a = gustAngle(v); return { x: x + Math.cos(a) * k * 1.3, y: y + Math.sin(a) * k * 1.3 };
}
const steep = (v: View): number => Math.hypot(v.v[1], v.v[2]);
/** v: [how far down 0–1, tilt east, tilt south (1 is spilling), winch (s), how long it has been too steep, the loose moon: x, y, its speed each way, 0 hung / 1 loose, what it weighs]. th: two lead pigs. */
export const balance: Script = {
  name: 'keep the sinking platform level',
  crew: 3,
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 600, 200, 0, 0, 0, h.party === 1 ? 0.45 : 1.1); for (const p of PIGS) h.th.push([p.x, p.y, T_GROUND, 0]); },
  tick: (h) => {
    const v = h.v, m = load(h), q = v[3] > 0 ? 1 / 5.8 : 1 / 4.6, was = v[0];
    for (const i of [0, 1]) { const want = Math.max(-1.25, Math.min(1.25, (i ? m.y : m.x) * q)); v[1 + i] += (want - v[1 + i]) * Math.min(1, h.dt * 0.95); }
    v[3] = Math.max(0, v[3] - h.dt);
    const s = steep(h), going = v[3] > 0 && s < LIMIT;
    if (going) { v[0] = Math.min(1, v[0] + (h.dt / (h.party === 1 ? 30 : 33)) * (1.1 - s * 0.7)); if (h.rnd() < h.dt * 1.4) h.sfx('chain', 0.25); }
    v[4] = s > 0.92 ? v[4] + h.dt : Math.max(0, v[4] - h.dt * 1.5);
    if (v[4] > 1.5) { // It drops a corner, and takes everybody with it.
      v[4] = 0; const ux = v[1] / s, uy = v[2] / s; v[0] = Math.max(0, v[0] - 0.05); h.sfx('quake', 1); h.fx('lurch', ux, uy); h.say(['It slipped! Uphill, everybody, UPHILL!', 'Spread OUT! It weighs everyone!'][Math.floor(h.rnd() * 2)]);
      for (const p of h.people) { h.hurt(p.id, 14); h.shove(p.id, -ux * 760, -uy * 560); } for (const k of h.husks) if (!k.variant.isBoss) { k.takeForeignDamage(90); }
      v[1] *= 0.2; v[2] *= 0.2;
    }
    if (was < 0.5 && v[0] >= 0.5) { v[9] = 1; v[5] = 600; v[6] = 230; v[7] = 60; v[8] = 40; h.sfx('meteor', 0.8); h.fx('moon', 600, 230); h.say('The little moon has come off its arm. It ROLLS. Mind your feet!'); h.summon(BOOTS); }
    if (was < 0.25 && v[0] >= 0.25) h.summon(BOOTS);
    if (v[9]) {
      v[7] += v[1] * 330 * h.dt; v[8] += v[2] * 330 * h.dt; const f = Math.exp(-h.dt * 0.5); v[7] *= f; v[8] *= f;
      for (const p of h.people) { const d = Math.hypot(v[5] - p.x, v[6] - p.y) || 1; if (d < 54) { const sp = Math.hypot(v[7], v[8]), ux = (v[5] - p.x) / d, uy = (v[6] - p.y) / d; if (sp > 120) { h.hurt(p.id, 14); h.shove(p.id, -ux * 460, -uy * 460); h.sfx('gravity-slam', 0.5); } v[7] = v[7] * 0.4 + ux * 130; v[8] = v[8] * 0.4 + uy * 130; } }
      if (Math.hypot(v[7], v[8]) > 60) for (const k of h.husks) if (Math.hypot(k.x - v[5], k.y - v[6]) < 50) k.takeForeignDamage(320 * h.dt);
      v[5] += v[7] * h.dt; v[6] += v[8] * h.dt; const e = Math.hypot((v[5] - PLATE.x) / (PLATE.rx - 44), (v[6] - PLATE.y) / (PLATE.ry - 40));
      if (e > 1) { v[5] = PLATE.x + (v[5] - PLATE.x) / e; v[6] = PLATE.y + (v[6] - PLATE.y) / e; v[7] *= -0.35; v[8] *= -0.35; }
    }
    h.progress(v[0]); if (v[0] >= 1) { h.sfx('quake', 0.8); h.done(); }
  },
  focus: (v, who, see) => {
    see(0, WINCH.x, WINCH.y + 18, steep(v) < LIMIT ? 'Let out the chain' : 'Jammed. Hang on it, it steadies the floor', v.v[0], 66);
    const me = v.whereIs(who); if (v.carrying(who) >= 0) { if (me && dist(me, WINCH) > 76) see(9, me.x, me.y + 6, 'Put the lead down here'); } else v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(1 + i, q[0], q[1], 'Lift the lead pig (heavy as two of you)'); });
  },
  use: (h, key, p) => {
    if (key === 0) { h.v[3] = h.party === 1 ? 6 : 0.4; return; }
    if (!p.tap) return;
    if (key === 9) { const c = h.carrying(p.id); if (c >= 0) { h.drop(c); h.sfx('stone-slam', 0.5); } } else if (h.carrying(p.id) < 0 && h.th[key - 1][2] === T_GROUND) h.take(key - 1, p.id);
  },
  jobs: (h, p) => {
    const v = h.v, out: Job[] = [], winch: Job = { key: 'winch', x: WINCH.x, y: WINCH.y + 44, work: true, near: 30 }, manned = h.people.some((q) => q.id !== p.id && q.hold && dist(q, WINCH) < 74);
    const c = h.carrying(p.id), at = counter(h, p, c >= 0 ? 3 : 1), s = steep(h);
    if (c >= 0) return [{ key: 'lay', ...at, work: true, near: 26 }];
    if (h.party === 1) return (v[3] < 0.6 || (dist(p, WINCH) < 72 && v[3] < 5.4)) && s < LIMIT - 0.04 ? [winch] : [{ key: 'level', ...at, near: 30 }];
    if (!manned) out.push(winch);
    if (!p.bot || s > 0.26) out.push({ key: `level${p.id}`, ...at, near: 26, many: true });
    return out;
  },
  anchor: () => ({ x: 600, y: 400, r: 210 }),
  // Everything goes downhill.
  drift: (v, x, y, who) => { const s = steep(v); if (s < 0.14 || (who >= 0 && Math.hypot(x - WINCH.x, y - WINCH.y - 18) < 54)) return null; const f = who < 0 ? 24 : 74; return { x: v.v[1] * f, y: v.v[2] * f }; },
  speed: (v, who) => (who >= 0 && v.carrying(who) >= 0 ? 0.74 : 1),
  goal: (v) => { const s = steep(v); return s > 0.8 ? 'It is going over! Get to the HIGH side!' : s > LIMIT ? 'Too steep, the chain has jammed. Spread out!' : v.v[3] <= 0 ? 'It is level. Somebody let out the chain!' : null; },
  gauge: (v) => { const s = steep(v); return { label: s > 0.8 ? 'TIPPING' : s > LIMIT ? 'TOO STEEP' : 'LEVEL', k: 1 - s * 0.8, color: s > 0.8 ? 0xff5a4a : s > LIMIT ? 0xffb84a : 0x8ae0a0, urgent: s > 0.8 }; },
  paint: ({ g, hi, air, v, t, ring, arrow }) => {
    const [down, tx, ty] = v.v, s = steep(v), run = v.v[3] > 0 && s < LIMIT && !v.st.dn, fall = down * 5200;
    // The sky going up past.
    for (let i = 0; i < 12; i++) { const left = i % 2 === 0, x = left ? 20 + ((i * 47) % 90) : 1180 - ((i * 53) % 90), y = 860 - (((i * 211 + fall * (0.7 + (i % 3) * 0.25)) % 1000) + 1000) % 1000; cloud(g, x, y, 0.62 + (i % 3) * 0.16, i % 3 ? 0xf0c4d4 : 0xe8d4f0, 0.92); }
    // The rim: thicker on the side that is down.
    for (let i = 0; i < 64; i++) { const a = (i / 64) * 6.283, b = ((i + 1.15) / 64) * 6.283, low = Math.max(0, Math.cos(a) * tx + Math.sin(a) * ty), w = 9 + low * 12, P = (q: number): Pt => ({ x: PLATE.x + Math.cos(q) * (PLATE.rx + 4), y: PLATE.y + Math.sin(q) * (PLATE.ry + 4) }), p = P(a), q = P(b); g.lineStyle(w + 5, 0x120c0a, 1); g.lineBetween(p.x, p.y + 3, q.x, q.y + 3); g.lineStyle(w, mixC(0xd8a440, 0xff5a3a, clamp01(low * 1.2)), 1); g.lineBetween(p.x, p.y, q.x, q.y); if (i % 4 === 0) { hi.fillStyle(0x120c0a, 1); hi.fillCircle(p.x, p.y - 12, 6); hi.fillStyle(0xffe08a, 1); hi.fillCircle(p.x, p.y - 13, 4); } }
    // Which way is down, in chevrons across the floor.
    if (s > 0.2) { const a = Math.atan2(ty, tx); for (let i = 0; i < 4; i++) { const u = (t * 0.7 + i / 4) % 1, d = (u - 0.5) * 520; arrow(PLATE.x + Math.cos(a) * d, PLATE.y + Math.sin(a) * d * 0.55, a, s > LIMIT ? 0xff7a5a : 0xffd070, Math.sin(u * Math.PI) * clamp01(s * 1.4)); } }
    // The winch, its chain, and a bubble in a dish to tell you what your feet already know.
    for (let i = 0; i < 26; i++) { const y = WINCH.y - 74 - i * 16 + ((down * 2600) % 16); if (y > WINCH.y - 70) continue; hi.lineStyle(6, 0x120c0a, 1); hi.strokeEllipse(WINCH.x + tx * i * -1.5, y, i % 2 ? 6 : 12, 17); hi.lineStyle(3, 0x9aa8b8, 1); hi.strokeEllipse(WINCH.x + tx * i * -1.5, y, i % 2 ? 6 : 12, 17); }
    g.fillStyle(0x080608, 0.5); g.fillEllipse(WINCH.x, WINCH.y + 20, 112, 36); g.fillStyle(0x120c0a, 1); g.fillRoundedRect(WINCH.x - 40, WINCH.y - 40, 80, 58, 9); g.fillStyle(0x8a5a2c, 1); g.fillRoundedRect(WINCH.x - 36, WINCH.y - 36, 72, 50, 7); g.fillStyle(0xc89248, 1); g.fillRect(WINCH.x - 32, WINCH.y - 33, 64, 6);
    hi.fillStyle(0x120c0a, 1); hi.fillRoundedRect(WINCH.x - 30, WINCH.y - 72, 60, 36, 8); for (let i = 0; i < 6; i++) { hi.fillStyle((i + Math.floor(down * 90)) % 2 ? 0x7a8898 : 0xa8b6c4, 1); hi.fillRect(WINCH.x - 26 + i * 9, WINCH.y - 69, 8, 30); } handWheel(hi, WINCH.x + 44, WINCH.y - 40, 15, run ? t * 5 : 0, 0xc83a2a);
    const bx = WINCH.x, by = WINCH.y - 8, bob = Math.min(1, s); g.fillStyle(0x120c0a, 1); g.fillEllipse(bx, by, 52, 34); g.fillStyle(0xc8f0a0, 1); g.fillEllipse(bx, by, 45, 28); g.lineStyle(2, 0x2a4a1c, 1); g.strokeEllipse(bx, by, 20, 13); g.fillStyle(s > LIMIT ? 0xff7a5a : 0xffffff, 1); g.fillEllipse(bx - (s ? tx / s : 0) * bob * 16, by - (s ? ty / s : 0) * bob * 9, 11, 9);
    if (v.v[3] <= 0 && !v.st.dn) { ring(WINCH.x, WINCH.y + 40, 40, s < LIMIT ? 0xffd070 : 0xff7a5a); arrow(WINCH.x - 62, WINCH.y - 20 + Math.sin(t * 4) * 5, 0.5, s < LIMIT ? 0xffd070 : 0xff7a5a); }
    for (const q of v.th) { const up = q[2] === T_CARRIED, l = up ? hi : g, x = q[0], y = q[1] - (up ? 44 : 4); if (!up) { g.fillStyle(0x080608, 0.45); g.fillEllipse(x, q[1] + 12, 58, 18); ring(x, q[1] + 8, 32, 0xa8b8c8); } l.fillStyle(0x0c0e12, 1); l.beginPath(); l.moveTo(x - 27, y + 14); l.lineTo(x - 19, y - 14); l.lineTo(x + 19, y - 14); l.lineTo(x + 27, y + 14); l.closePath(); l.fillPath(); l.fillStyle(0x6a7484, 1); l.beginPath(); l.moveTo(x - 23, y + 11); l.lineTo(x - 17, y - 11); l.lineTo(x + 17, y - 11); l.lineTo(x + 23, y + 11); l.closePath(); l.fillPath(); l.fillStyle(0xa8b4c4, 1); l.fillRect(x - 16, y - 11, 32, 5); l.lineStyle(5, 0x0c0e12, 1); l.beginPath(); l.arc(x, y - 14, 9, Math.PI, 0); l.strokePath(); }
    if (v.v[9]) { const x = v.v[5], y = v.v[6], r = 36, roll = (x + y) * 0.03; g.fillStyle(0x080608, 0.5); g.fillEllipse(x, y + 26, 82, 26); g.fillStyle(0x100c18, 1); g.fillCircle(x, y, r + 4); g.fillStyle(0xb8b4d0, 1); g.fillCircle(x, y, r); g.fillStyle(0xdcd8f0, 1); g.fillEllipse(x - 8, y - 12, 42, 30); for (let i = 0; i < 6; i++) { const a = roll + i * 1.05, d = 12 + (i % 3) * 7, z = Math.sin(a * 0.9 + i); if (z < -0.2) continue; g.fillStyle(0x8a86a8, 0.9); g.fillEllipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9, 12 - (i % 3) * 2, 9); } g.lineStyle(4, 0xc89a3a, 1); g.beginPath(); g.arc(x, y, r, roll, roll + 2.4); g.strokePath(); }
    if (v.st.dn) { g.fillStyle(0x140e08, 1); g.fillRect(540, 636, 120, 120); for (let y = 640; y < 752; y += 14) { g.fillStyle(y % 4 ? 0x8a6a44 : 0x7a5c3a, 1); g.fillRect(544, y, 112, 12); } }

  },
  onFx: (kind, [a, b]) => (kind === 'moon' ? { ms: 700, paint: ({ hi }, k) => spray(hi, a, b + 20, k, 130, 18, 0xdcd8f0) } : { ms: 900, paint: ({ hi }, k) => { for (let i = 0; i < 22; i++) { const u = clamp01(k * 1.3 - (i % 5) * 0.05), off = (i - 11) * 44; hi.lineStyle(5, 0xffd8a0, 0.7 * (1 - u)); hi.lineBetween(600 + a * (u - 0.5) * 900 - b * off, 392 + b * (u - 0.5) * 500 + a * off, 600 + a * (u - 0.5) * 900 - b * off - a * 60, 392 + b * (u - 0.5) * 500 + a * off - b * 60); } } }),
};
/** Where somebody who weighs `w` ought to stand to put it right. */
function counter(h: Host, p: Person, w: number): Pt {
  const m = load(h, p.id), share = 0.75 / w, off = (p.id % 3) * 0.55 - 0.55, x = (-m.x * Math.cos(off) + m.y * Math.sin(off)) * share, y = (-m.y * Math.cos(off) - m.x * Math.sin(off)) * share, l = Math.hypot(x, y), q = l > 0.76 ? 0.76 / l : 1, ex = PLATE.x + x * q * PLATE.rx, ey = PLATE.y + y * q * PLATE.ry;
  // Not on top of the winch.
  const d = Math.hypot(ex - WINCH.x, ey - WINCH.y); return d < 84 ? { x: WINCH.x + (ex < WINCH.x ? -92 : 92), y: WINCH.y + 30 } : { x: ex, y: ey };
}
/** Painted once: the orrery's brass floor, hung in the open sky. */
export function plateRoom(g: G): void {
  for (let i = 0; i < 20; i++) { g.fillStyle(mixC(0x5a5a9a, 0xe8b8c8, i / 19), 1); g.fillRect(0, i * 40, 1200, 41); }
  const r = mulberry(41); for (let i = 0; i < 9; i++) cloud(g, r() * 1200, 60 + r() * 700, 0.8 + r() * 0.9, 0xeec0d0, 0.5);
  for (const [x, y, s] of [[90, 210, 1], [1130, 330, 0.8], [1080, 700, 1.1]]) { g.fillStyle(0x3a3450, 1); g.fillTriangle(x - 70 * s, y, x + 70 * s, y, x + 8 * s, y + 90 * s); g.fillStyle(0x5a8a6a, 1); g.fillEllipse(x, y, 150 * s, 30 * s); g.fillStyle(0x7aaa7a, 1); g.fillEllipse(x - 8 * s, y - 4 * s, 110 * s, 16 * s); }
  const { x, y, rx, ry } = PLATE, e = (k: number, c: number, dy = 0, a = 1): void => { g.fillStyle(c, a); g.fillEllipse(x, y + dy, rx * 2 * k, ry * 2 * k); }, l = (k: number, w: number, c: number, a = 1): void => { g.lineStyle(w, c, a); g.strokeEllipse(x, y, rx * 2 * k, ry * 2 * k); };
  e(1.03, 0x120c0a, 34); e(1.01, 0x5a3a1c, 26); e(1.02, 0x120c0a); e(1, 0x8a7a94); e(0.985, 0x6a6480);
  // Boards of slate, let into brass: a wheel of the sky.
  for (let n = 0; n < 48; n++) { const a = (n / 48) * 6.283; g.lineStyle(2, 0x4a4460, 0.8); g.lineBetween(x + Math.cos(a) * rx * 0.74, y + Math.sin(a) * ry * 0.74, x + Math.cos(a) * rx * 0.98, y + Math.sin(a) * ry * 0.98); }
  for (let i = 0; i < 260; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.97; g.fillStyle(r() < 0.5 ? 0x5a5470 : 0x7c7694, 0.55); g.fillEllipse(x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d, 14 + r() * 26, 6 + r() * 9); }
  e(0.72, 0x3a3a62); e(0.7, 0x444674); for (let i = 0; i < 90; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.68; g.fillStyle(r() < 0.2 ? 0xffe08a : 0xb8c4f0, 0.8); g.fillCircle(x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d, 1 + r() * 2); }
  for (const [k, w] of [[0.98, 5], [0.73, 7], [0.5, 4], [0.27, 4]]) { l(k, w + 4, 0x120c0a, 0.8); l(k, w, 0xc8963c); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.lineStyle(7, 0x120c0a, 0.7); g.lineBetween(x + Math.cos(a) * rx * 0.27, y + Math.sin(a) * ry * 0.27, x + Math.cos(a) * rx * 0.72, y + Math.sin(a) * ry * 0.72); g.lineStyle(4, 0xc8963c, 1); g.lineBetween(x + Math.cos(a) * rx * 0.27, y + Math.sin(a) * ry * 0.27, x + Math.cos(a) * rx * 0.72, y + Math.sin(a) * ry * 0.72); }
  // Planets, inlaid, where they stood the night the King fell.
  for (const [k, a, s, c] of [[0.5, 0.7, 26, 0xd86a4a], [0.73, 2.4, 32, 0x4a9ac8], [0.73, 5.2, 24, 0x8ac87a], [0.5, 3.9, 20, 0xe8c87a], [0.98, 1.2, 0, 0]] as const) { if (!s) continue; const px = x + Math.cos(a) * rx * k, py = y + Math.sin(a) * ry * k; g.fillStyle(0x120c0a, 1); g.fillEllipse(px, py, s * 2 + 8, s * 1.5 + 8); g.fillStyle(c, 1); g.fillEllipse(px, py, s * 2, s * 1.5); g.fillStyle(mixC(c, 0xffffff, 0.45), 1); g.fillEllipse(px - s * 0.3, py - s * 0.25, s, s * 0.55); }
}
