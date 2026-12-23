import { mixC } from '../../../../isles/art/IsleArt';
import { clamp01, dist, isleHusk, toSegment, type Host, type Job, type Person, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_GROUND, type Pt } from '../../JourneyTypes';
import { edgePts, fillPts, handWheel, post, rope, spray, wobble } from '../kit';
import { tideLevel } from './tide';

/** Near ones first, for somebody choosing between jobs of equal worth. */
export const nearFirst = (p: Pt, jobs: Job[]): Job[] => jobs.sort((a, b) => dist(a, p) - dist(b, p));
const someone = (h: Host, at: Pt, r = 62): boolean => h.people.some((q) => q.hold && dist(q, at) < r);

// ── 1. Two sluices, together ─────────────────────────────────────────

const WHEELS: Pt[] = [{ x: 130, y: 330 }, { x: 1070, y: 330 }];
const PAWL = 10;
/** v: [drained 0–1, wheel 1's pawl (s), wheel 2's, strain on 1, strain on 2, turning 1, turning 2]. */
export const sluices: Script = {
  name: 'two sluices held together',
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 0, 0); },
  tick: (h) => {
    const v = h.v, alone = h.party === 1, on = [0, 1].map((i) => v[1 + i] > 0);
    for (const i of [0, 1]) {
      v[1 + i] = Math.max(0, v[1 + i] - h.dt);
      // One gate open and the other shut: all the water in the palace leans on the one.
      v[3 + i] = clamp01(v[3 + i] + (on[i] && !on[1 - i] && !alone ? h.dt / 5.5 : -h.dt / 2.5));
      if (v[3 + i] >= 1) {
        v[3 + i] = 0; v[1 + i] = 0;
        h.fx('burst', WHEELS[i].x, WHEELS[i].y); h.sfx('geyser', 0.9);
        for (const p of h.people) { const d = dist(p, WHEELS[i]); if (d < 130) { h.shove(p.id, (i ? -1 : 1) * 760, (p.y - WHEELS[i].y) * 3 + 80); h.hurt(p.id, 26); } }
        h.say('It blew back. Both wheels, at the same time!');
      }
      v[5 + i] = on[i] ? 1 : 0;
    }
    const was = v[0];
    if (on[0] && on[1]) v[0] = Math.min(1, v[0] + h.dt / 26); else if (!on[0] && !on[1]) v[0] = Math.max(0, v[0] - h.dt / 90);
    for (const [k, s] of [[0.35, 'It is going down! Something is standing up in the shallows.'], [0.7, 'Nearly! Do not let go now!']] as const) if (was < k && v[0] >= k) { h.say(s); h.summon(isleHusk('water', 'diver')); h.summon(null); h.sfx('bubble', 0.9); }
    h.progress(v[0]);
    if (v[0] >= 1) h.done();
  },
  focus: (v, _who, see) => WHEELS.forEach((w, i) => see(i, w.x, w.y, v.v[1 + i] > 0 ? 'Keep it open' : 'Turn the sluice wheel', v.v[0], 78)),
  use: (h, i) => { h.v[1 + i] = h.party === 1 ? PAWL : 0.35; if (h.rnd() < h.dt * 2.2) h.sfx('gear-turn', 0.4); },
  jobs: (h, p) => {
    const v = h.v;
    // A bot with nobody on the other wheel steps back before it blows.
    const jobs = WHEELS.map((w, i): Job => ({ key: `w${i}`, ...w, work: true })).filter((_, i) => !p.bot || v[3 + i] < 0.55 || v[2 - i] > 0);
    if (h.party > 1) return nearFirst(p, jobs);
    const here = dist(p, WHEELS[0]) < 70 ? 0 : dist(p, WHEELS[1]) < 70 ? 1 : -1;
    const go = here >= 0 ? (v[1 + here] < PAWL - 0.5 || v[2 - here] > 5.2 ? here : 1 - here) : v[1] <= v[2] ? 0 : 1;
    return [jobs[go]];
  },
  anchor: () => ({ x: 600, y: 470, r: 190 }),
  goal: (v) => (v.v[1] > 0) !== (v.v[2] > 0) ? 'Somebody take the other wheel!' : null,
  paint: ({ g, hi, v, t, ring, arrow }) => {
    const [done, a, b, sa, sb] = v.v, depth = 1 - done;
    // The whole hall is ankle deep until they are done.
    g.fillStyle(0x1a5270, 0.34 * depth); g.fillRect(-20, 40, 1240, 690);
    for (let i = 0; i < 26; i++) { const x = (i * 173 + t * 14) % 1240 - 20, y = 90 + ((i * 97) % 610); g.lineStyle(2, 0xa8e4f8, 0.3 * depth); g.beginPath(); g.arc(x, y, 14 + (i % 4) * 4, Math.PI * 1.15, Math.PI * 1.85); g.strokePath(); }
    WHEELS.forEach((w, i) => {
      const open = i ? b : a, st = i ? sb : sa, side = i ? 1 : -1, shake = st > 0.4 ? Math.sin(t * 60) * st * 3 : 0;
      // The pipe behind, and what comes out of it.
      g.fillStyle(0x10161a, 1); g.fillRoundedRect(w.x + side * 26 - 30, w.y - 86, 60, 72, 8); g.fillStyle(0x3c545c, 1); g.fillRoundedRect(w.x + side * 26 - 26, w.y - 82, 52, 64, 6); g.fillStyle(0x06090b, 1); g.fillCircle(w.x + side * 26, w.y - 50, 20);
      for (let n = -1; n <= 1; n++) { g.fillStyle(0x6a8a90, 1); g.fillRect(w.x + side * 26 + n * 11 - 2, w.y - 70, 4, 40); }
      if (open > 0) for (let n = 0; n < 7; n++) { const u = (t * 2.2 + n / 7) % 1; g.fillStyle(n % 2 ? 0x8adcf8 : 0x3a9ac8, 0.8 * (1 - u)); g.fillEllipse(w.x + side * 26 + Math.sin(n * 5) * 10, w.y - 50 + (u - 0.3) * 60, 16 + u * 20, 12); }
      handWheel(g, w.x + shake, w.y - 6, 25, (open > 0 ? t * 2.6 : 0) * (i ? 1 : -1), st > 0.4 ? mixC(0xb8402a, 0xff8a4a, st) : 0xb8742c);
      if (open <= 0) { ring(w.x, w.y + 14, 40, 0xffd070); arrow(w.x, w.y - 96 + Math.sin(t * 4) * 5, Math.PI / 2, 0xffd070); }
      if (st > 0.02) { hi.fillStyle(0x0a0808, 0.85); hi.fillRoundedRect(w.x - 34, w.y - 62, 68, 9, 3); hi.fillStyle(st > 0.6 ? 0xff5a3a : 0xffb84a, 1); hi.fillRect(w.x - 32, w.y - 60, 64 * st, 5); }
      if (v.v[1 + i] > 0.5) { hi.fillStyle(0x0a0808, 0.85); hi.fillCircle(w.x + 38, w.y - 26, 11); hi.fillStyle(0x8adcf8, 1); hi.slice(w.x + 38, w.y - 26, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp01(v.v[1 + i] / PAWL)); hi.fillPath(); }
    });
    // How deep it still is, on the pillar in the middle.
    const gx = 600, gy = 214;
    hi.fillStyle(0x0a1216, 0.95); hi.fillRoundedRect(gx - 13, gy - 78, 26, 150, 7); hi.fillStyle(0xe8dcc0, 1); hi.fillRoundedRect(gx - 9, gy - 74, 18, 142, 5); hi.fillStyle(0x2a8ac8, 1); hi.fillRect(gx - 9, gy - 74 + 142 * done, 18, 142 * depth);
    for (let i = 1; i < 8; i++) { hi.fillStyle(0x241810, 1); hi.fillRect(gx - 9, gy - 74 + i * 17.7, i % 2 ? 7 : 11, 2); }
  },
  onFx: (_k, [x, y]) => ({ ms: 700, sound: 'explosion-small', paint: ({ hi }, k) => { spray(hi, x, y, k, 150, 18, 0xa8e8ff); spray(hi, x, y - 20, k, 90, 12, 0xffffff); } }),
};

// ── 2. The lifeline ──────────────────────────────────────────────────

/** The palace's three currents, wall to wall, and which way each one goes. */
const FLOWS = [{ y: 160, h: 78, d: 1 }, { y: 280, h: 78, d: -1 }, { y: 400, h: 78, d: 1 }];
const POSTS: Pt[] = [{ x: 600, y: 108 }, { x: 430, y: 222 }, { x: 770, y: 342 }, { x: 560, y: 478 }];
const flowAt = (y: number) => FLOWS.find((f) => Math.abs(y - f.y) < f.h / 2);
const onRope = (v: View, x: number, y: number): boolean => {
  const n = Math.min(3, Math.floor(v.v[0]));
  for (let i = 0; i < n; i++) if (toSegment({ x, y }, POSTS[i], POSTS[i + 1]).d < 34) return true;
  const q = v.th[0];
  return !!q && q[2] === T_CARRIED && v.v[2] > 0 && Math.hypot(q[0] - x, q[1] - y) < 26;
};
/** v: [posts tied, tying 0–1, seconds of brace left, who has been across (bits)]. th[0]: the rope's end. */
export const lifeline: Script = {
  name: 'a lifeline across the currents',
  begin: (h) => { h.v.push(0, 0, 0, 0); h.th.push([POSTS[0].x, POSTS[0].y + 14, T_GROUND, 0]); h.tally(0, 3); },
  tick: (h) => {
    const v = h.v, n = Math.floor(v[0]), q = h.th[0];
    v[2] = Math.max(0, v[2] - h.dt);
    // Dropped in a current, it is hauled back to the last post.
    if (q[2] === T_GROUND && (flowAt(q[1]) || dist({ x: q[0], y: q[1] }, POSTS[n]) > 120)) { q[0] = POSTS[n].x; q[1] = POSTS[n].y + 14; }
    // The mouths in the walls.
    for (const p of h.people) if (flowAt(p.y) && (p.x < 74 || p.x > 1126)) { h.hurt(p.id, 34); h.shove(p.id, p.x < 600 ? 900 : -900, 260); h.sfx('claw', 0.8); h.fx('bite', p.x < 600 ? 46 : 1154, p.y); }
    for (const e of h.husks) if (flowAt(e.y) && (e.x < 74 || e.x > 1126)) { h.fx('bite', e.x < 600 ? 46 : 1154, e.y); h.smite(e.x, e.y, 20, 60); }
    if (n >= 3) {
      // Everybody over.
      for (const p of h.people) if (p.y > 446) v[3] |= 1 << p.id;
      const over = h.people.filter((p) => v[3] & (1 << p.id)).length;
      h.progress(over / Math.max(1, h.people.length));
      if (over >= h.people.length) h.done();
    }
  },
  focus: (v, who, see) => {
    const n = Math.floor(v.v[0]), q = v.th[0];
    if (n >= 3 || !q) return;
    if (q[2] === T_GROUND) see(0, q[0], q[1], "Take the rope's end");
    else if (v.carrying(who) === 0) see(1, POSTS[n + 1].x, POSTS[n + 1].y, 'Tie it off', v.v[1], 70);
    else see(2, POSTS[n].x, POSTS[n].y, 'Brace the line', 0, 74);
  },
  use: (h, key, p) => {
    const v = h.v, n = Math.floor(v[0]);
    if (key === 0) h.take(0, p.id); else if (key === 2) v[2] = 0.4;
    else {
      v[1] += (h.dt / 3.4) * p.rate * (v[2] > 0 || h.party === 1 ? 1 : 0.55);
      if (v[1] < 1) return;
      v[1] = 0; v[0] = n + 1; h.th[0] = [POSTS[n + 1].x, POSTS[n + 1].y + 14, T_GROUND, 0];
      h.tally(n + 1, 3); h.sfx('chain', 0.8); h.shards(1);
      if (n + 1 === 3) h.say('It holds! Hand over hand. Everybody across!'); else { h.say(['One across. The next one runs the other way.', 'Two. Keep hold of it!'][n]); h.summon(isleHusk('water', 'diver')); }
    }
  },
  jobs: (h, p) => {
    const n = Math.floor(h.v[0]), q = h.th[0];
    if (n >= 3) return p.y > 456 ? [] : [{ key: 'over', ...walk(p), near: 10, all: true }];
    if (h.carrying(p.id) === 0) { // Along what is tied, then upstream of the next post.
      return [{ key: 'tie', ...POSTS[n + 1], work: true, near: 40 }];
    }
    if (q[2] === T_GROUND) return dist(p, { x: q[0], y: q[1] }) > 60 && p.y < POSTS[n].y - 40 ? [{ key: 'rope', ...walk(p), near: 8 }] : [{ key: 'rope', x: q[0], y: q[1], work: true }];
    return [{ key: 'brace', ...POSTS[n], work: true }];
  },
  // Not in the water unless you have a hand on something. Bracing halves it for the one out in front.
  drift: (v, x, y, who) => {
    const f = flowAt(y);
    if (!f || (who >= 0 && onRope(v, x, y))) return null;
    const carrying = who >= 0 && v.carrying(who) === 0;
    if (who >= 10 && v.v[0] >= 3) return null; // They have it in both hands.
    return { x: f.d * (who >= 10 ? 0.55 : 1) * (330 + 130 * tideLevel(v)) * (carrying ? (v.v[2] > 0 ? 0 : 0.6) : 1), y: 0 };
  },
  danger: (v, x, y) => (x < 130 || x > 1070) && !!flowAt(y),
  speed: (v, who) => (who >= 0 && v.carrying(who) === 0 ? (v.v[2] > 0 ? 0.85 : 0.62) : 1),
  goal: (v) => v.v[0] >= 3 ? 'Everybody across, along the rope' : v.th[0]?.[2] === T_CARRIED ? (v.v[2] > 0 ? 'The line is braced. Tie it to the next post' : 'Tie it to the next post. Somebody brace the line!') : null,
  paint: ({ g, hi, v, t, ring, arrow, bar }) => {
    const n = Math.floor(v.v[0]), q = v.th[0], fast = 1 + 0.4 * tideLevel(v);
    for (const f of FLOWS) {
      const y0 = f.y - f.h / 2;
      g.fillStyle(0x0a3448, 0.8); g.fillRect(-20, y0, 1240, f.h); g.fillStyle(0x155a78, 0.55); g.fillRect(-20, y0 + 9, 1240, f.h - 18); g.fillStyle(0x1f7a9c, 0.35); g.fillRect(-20, y0 + 24, 1240, f.h - 48);
      for (let i = 0; i < 24; i++) { const u = (((i * 211) % 1240) + f.d * t * 330 * fast * (0.75 + (i % 4) * 0.12)) % 1240, x = u < 0 ? u + 1240 : u, l = 34 + (i % 5) * 16; g.lineStyle(2 + (i % 2), 0xc8f4ff, 0.32 + (i % 3) * 0.1); g.lineBetween(x - 20, y0 + 8 + ((i * 37) % (f.h - 16)), x - 20 - f.d * l, y0 + 8 + ((i * 37) % (f.h - 16))); }
      for (const e of [y0, y0 + f.h]) { g.lineStyle(4, 0xe8fbff, 0.55); g.beginPath(); for (let x = -20; x <= 1220; x += 20) { const y = e + Math.sin(x * 0.05 + t * 5 * f.d) * 3; if (x < 0) g.moveTo(x, y); else g.lineTo(x, y); } g.strokePath(); }
      const mx = f.d > 0 ? 1176 : 24; // Where it ends up.
      g.fillStyle(0x1a0c08, 1); g.fillCircle(mx, f.y, 40); g.fillStyle(0xb8742c, 1); g.fillCircle(mx, f.y, 36); g.fillStyle(0x0a0404, 1); g.fillCircle(mx, f.y, 25);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28 + t * 0.6; g.fillStyle(0xf4ead0, 1); g.fillTriangle(mx + Math.cos(a - 0.2) * 26, f.y + Math.sin(a - 0.2) * 26, mx + Math.cos(a + 0.2) * 26, f.y + Math.sin(a + 0.2) * 26, mx + Math.cos(a) * 12, f.y + Math.sin(a) * 12); }
    }
    for (let i = 0; i < n; i++) rope(hi, { x: POSTS[i].x, y: POSTS[i].y - 26 }, { x: POSTS[i + 1].x, y: POSTS[i + 1].y - 26 }, 0xe0c080, 5, 0.86, t);
    if (q && n < 3) {
      const held = q[2] === T_CARRIED, end = { x: q[0], y: q[1] - (held ? 14 : 4) };
      if (held) rope(hi, { x: POSTS[n].x, y: POSTS[n].y - 26 }, end, v.v[2] > 0 ? 0xffe09a : 0xc89a5a, 5, v.v[2] > 0 ? 0.94 : 0.35, t);
      else { ring(q[0], q[1], 26, 0xffd070); for (let i = 0; i < 3; i++) { g.lineStyle(5, 0x140e0a, 1); g.strokeEllipse(q[0], q[1] - i * 4, 34, 16); g.lineStyle(3, 0xd8b070, 1); g.strokeEllipse(q[0], q[1] - i * 4, 34, 16); } }
    }
    POSTS.forEach((p, i) => { post(g, p.x, p.y, 40, 0x6a5238, i <= n); if (i === n + 1 && n < 3) { ring(p.x, p.y, 36, 0x8affb0); arrow(p.x, p.y - 62 + Math.sin(t * 4) * 4, Math.PI / 2, 0x8affb0); if (v.v[1] > 0) bar(p.x, p.y - 56, 60, v.v[1], 0x8affb0); } if (i === n && q?.[2] === T_CARRIED && n < 3) ring(p.x, p.y, 34, v.v[2] > 0 ? 0xffe09a : 0xff9a5a); });
    if (n >= 3) { ring(600, 560, 90, 0x8affb0); arrow(600, 520 + Math.sin(t * 4) * 5, Math.PI / 2, 0x8affb0); }
  },
  onFx: (_k, [x, y]) => ({ ms: 420, paint: ({ hi }, k) => { spray(hi, x, y, k, 70, 10, 0xd8f8ff); hi.fillStyle(0xf4ead0, 1 - k); const o = 24 * (1 - k); hi.fillTriangle(x - 22, y - o - 12, x + 22, y - o - 12, x, y - o + 14); hi.fillTriangle(x - 22, y + o + 12, x + 22, y + o + 12, x, y + o - 14); } }),
};
/** The next place to put your feet, going down the rope: onto it, then always a little further along. */
function walk(p: Person): Pt {
  let best = { d: 1e9, i: 0, k: 0 };
  for (let i = 0; i < 3; i++) { const q = toSegment(p, POSTS[i], POSTS[i + 1]); if (q.d < best.d + (q.d < 24 ? 12 : 0)) best = { d: q.d, i, k: q.k }; }
  const a = POSTS[best.i], b = POSTS[best.i + 1], on = best.k + (best.d > 30 ? 0 : 60 / dist(a, b));
  if (on >= 1) return best.i === 2 ? { x: 560, y: 510 } : { x: b.x + (POSTS[best.i + 2].x - b.x) * 0.2, y: b.y + (POSTS[best.i + 2].y - b.y) * 0.2 };
  return { x: a.x + (b.x - a.x) * on, y: a.y + (b.y - a.y) * on };
}

// ── 3. Walk the bell ─────────────────────────────────────────────────

const TRACK: Pt[] = [{ x: 260, y: 170 }, { x: 640, y: 190 }, { x: 700, y: 330 }, { x: 600, y: 470 }, { x: 600, y: 660 }];
const LEGS = TRACK.slice(1).map((p, i) => dist(p, TRACK[i])), LONG = LEGS.reduce((a, b) => a + b, 0);
const SNAGS = [{ k: 0.3, dx: -40, dy: 235 }, { k: 0.66, dx: 245, dy: -10 }];
const bellAt = (k: number): Pt => { let go = clamp01(k) * LONG; for (let i = 0; i < LEGS.length; i++) { if (go <= LEGS[i]) { const q = go / LEGS[i]; return { x: TRACK[i].x + (TRACK[i + 1].x - TRACK[i].x) * q, y: TRACK[i].y + (TRACK[i + 1].y - TRACK[i].y) * q }; } go -= LEGS[i]; } return TRACK[TRACK.length - 1]; };
const airR = (v: View): number => 78 + 135 * v.v[1];
/** v: [how far, air 0–1, next snag, freeing it 0–1, pushing now, pumping now]. */
export const bell: Script = {
  name: 'walk the diving bell',
  begin: (h) => { h.v.push(0, 1, 0, 0, 0, 0); },
  tick: (h) => {
    const v = h.v, at = bellAt(v[0]), snag = SNAGS[v[2]], stuck = snag && v[0] >= snag.k;
    v[1] = clamp01(v[1] - h.dt / 15); v[5] = Math.max(0, v[5] - h.dt);
    const push = h.people.filter((p) => dist(p, at) < 96).length;
    v[4] = push;
    if (!stuck && push > 0) v[0] = Math.min(1, v[0] + ((13 + push * 5.5) * h.dt) / LONG);
    if (stuck && v[3] === 0) { v[3] = 0.001; h.sfx('chain', 0.9); h.say(v[2] ? 'Snagged again. Out to the right!' : 'The chain has snagged. Somebody hold their breath and free it!'); h.summon(isleHusk('water', 'diver')); }
    h.progress(v[0]);
    if (v[0] >= 1) h.done();
  },
  focus: (v, _who, see) => {
    const at = bellAt(v.v[0]), s = SNAGS[v.v[2]];
    see(0, at.x, at.y + 26, 'Pump air into the bell', v.v[1], 82);
    if (s && v.v[0] >= s.k) see(1, at.x + s.dx, at.y + s.dy, 'Free the chain', v.v[3], 70);
  },
  use: (h, key, p) => {
    const v = h.v;
    if (key === 0) { v[1] = clamp01(v[1] + (h.dt / 4.6) * p.rate); v[5] = 0.25; if (h.rnd() < h.dt * 1.6) h.sfx('bubble', 0.5); return; }
    v[3] += (h.dt / 1.9) * p.rate;
    if (v[3] >= 1) { v[3] = 0; v[2]++; h.sfx('chain', 1); h.say('Free! Back under it, quick!'); h.shards(1); }
  },
  jobs: (h, p) => {
    const v = h.v, at = bellAt(v[0]), s = SNAGS[v[2]], out: Job[] = [];
    const pump: Job = { key: 'pump', x: at.x, y: at.y + 30, work: true }, free: Job | null = s && v[0] >= s.k ? { key: 'free', x: at.x + s.dx, y: at.y + s.dy, work: true } : null;
    if (free && (v[1] > 0.6 || dist(p, free) < 90)) out.push(free);
    if (v[1] < 0.75 || (p.hold && v[1] < 0.98 && dist(p, pump) < 60)) out.push(pump);
    out.push({ key: 'push', x: at.x - 40, y: at.y + 36, near: 30, many: true });
    return out;
  },
  anchor: (h) => ({ ...bellAt(h.v[0]), r: 60 + airR(h) * 0.35 }),
  // Outside the air there is only the sea.
  harm: (v, x, y) => { const at = bellAt(v.v[0]); return Math.hypot(x - at.x, y - at.y) > airR(v) + 14 ? 7 : 0; },
  sparesDead: true,
  danger: () => false,
  speed: (v, who, x, y) => { const at = bellAt(v.v[0]); return who >= 0 && Math.hypot(x - at.x, y - at.y) > airR(v) + 14 ? 0.78 : 1; },
  goal: (v) => { const s = SNAGS[v.v[2]]; return s && v.v[0] >= s.k ? 'Free the chain, outside the air' : v.v[1] < 0.3 ? 'The air is going! Pump!' : null; },
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const [k, a, , fr] = v.v, at = bellAt(k), r = airR(v), s = SNAGS[v.v[2]];
    TRACK.forEach((p, i) => { if (i) { const q = TRACK[i - 1], n = Math.ceil(dist(p, q) / 22); for (let j = 0; j < n; j++) { const x = q.x + ((p.x - q.x) * j) / n, y = q.y + ((p.y - q.y) * j) / n; g.fillStyle(0x8adcf8, 0.25); g.fillCircle(x, y, 3); } } });
    // The sea, everywhere the air is not: four slabs and a ring of them.
    air.fillStyle(0x062a44, 0.5);
    for (let i = 0; i < 48; i++) { const p = (i / 48) * 6.283, q = ((i + 1) / 48) * 6.283, far = 1500; air.beginPath(); air.moveTo(at.x + Math.cos(p) * r, at.y + Math.sin(p) * r); air.lineTo(at.x + Math.cos(p) * far, at.y + Math.sin(p) * far); air.lineTo(at.x + Math.cos(q) * far, at.y + Math.sin(q) * far); air.lineTo(at.x + Math.cos(q) * r, at.y + Math.sin(q) * r); air.closePath(); air.fillPath(); }
    const rim = wobble(at.x, at.y, r, r, t * 2, 4, 0.012); edgePts(air, rim, 5, a < 0.3 ? 0xff9a7a : 0xc8f6ff, 0.8); edgePts(air, wobble(at.x, at.y, r - 9, r - 9, t * 2, 4, 0.012), 2, 0xffffff, 0.35); fillPts(g, rim, 0x5ab8d8, 0.1);
    for (let i = 0; i < 16; i++) { const u = (t * 0.3 + i * 0.137) % 1, p = i * 2.399; air.lineStyle(1.8, 0xd8f8ff, 0.5 * (1 - u)); air.strokeCircle(at.x + Math.cos(p) * (r + 30 + (i % 5) * 60), at.y + Math.sin(p) * (r + 30 + (i % 5) * 50) - u * 70, 3 + (i % 3) * 2); }
    // Her: brass, riveted, on a chain going up out of sight.
    const x = at.x, y = at.y - 8, wob = v.v[4] > 0 && !(s && k >= s.k) ? Math.sin(t * 7) * 2 : 0;
    for (let i = 0; i < 16; i++) { hi.lineStyle(4, 0x141a1c, 0.9); hi.strokeEllipse(x + wob * 0.4 + Math.sin(t + i * 0.3) * 1.5, y - 72 - i * 15, 9, 15); hi.lineStyle(2, 0x7a8a8c, 0.9); hi.strokeEllipse(x + wob * 0.4 + Math.sin(t + i * 0.3) * 1.5, y - 72 - i * 15, 9, 15); }
    g.fillStyle(0x04080a, 0.5); g.fillEllipse(x, y + 34, 120, 32);
    g.fillStyle(0x1c1006, 1); g.fillEllipse(x + wob, y - 22, 88, 92); g.fillRoundedRect(x - 48 + wob, y - 22, 96, 48, 8);
    g.fillStyle(0x9a6a2c, 1); g.fillEllipse(x + wob, y - 22, 80, 84); g.fillRoundedRect(x - 44 + wob, y - 20, 88, 42, 6); g.fillStyle(0xd09a4a, 1); g.fillEllipse(x - 10 + wob, y - 34, 48, 48); g.fillStyle(0xf4d498, 0.7); g.fillEllipse(x - 18 + wob, y - 46, 16, 14);
    g.fillStyle(0x5a3a14, 1); g.fillRect(x - 47 + wob, y + 12, 94, 10); for (let i = -4; i <= 4; i++) { g.fillStyle(0xf0cc80, 1); g.fillCircle(x + i * 10 + wob, y + 17, 2.2); }
    for (const dx of [-22, 22]) { g.fillStyle(0x3a2410, 1); g.fillCircle(x + dx + wob, y - 16, 13); g.fillStyle(0xffe8a0, 1); g.fillCircle(x + dx + wob, y - 16, 9); g.fillStyle(0xffffff, 0.8); g.fillCircle(x + dx - 3 + wob, y - 19, 3); }
    const pd = v.v[5] > 0 ? Math.sin(t * 13) * 9 : 0; g.lineStyle(6, 0x1a1008, 1); g.lineBetween(x - 30, y + 34 + pd, x + 30, y + 34 - pd); g.lineStyle(3.5, 0xc8a060, 1); g.lineBetween(x - 30, y + 34 + pd, x + 30, y + 34 - pd); g.fillStyle(0xe05a3a, 1); g.fillCircle(x - 30, y + 34 + pd, 5); g.fillCircle(x + 30, y + 34 - pd, 5);
    if (a < 0.45) { ring(x, y + 34, 44, 0xff9a7a); arrow(x, y - 86, Math.PI / 2, 0xff9a7a); }
    if (s && k >= s.k) {
      const sx = at.x + s.dx, sy = at.y + s.dy;
      rope(air, { x: at.x, y: at.y + 20 }, { x: sx, y: sy }, 0x7a8a90, 5, 0.9, t);
      for (let i = 0; i < 3; i++) { air.fillStyle(i % 2 ? 0xd85a7a : 0xa83a5a, 1); air.fillTriangle(sx - 22 + i * 14, sy + 10, sx - 8 + i * 14, sy + 10, sx - 18 + i * 15, sy - 26 - i * 5); } air.lineStyle(5, 0xa8b8bc, 1); air.strokeCircle(sx, sy, 13);
      ring(sx, sy, 38, 0xffd070); arrow(sx, sy - 52 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070); if (fr > 0.01) bar(sx, sy - 44, 60, fr, 0xffd070);
    }
  },
};
