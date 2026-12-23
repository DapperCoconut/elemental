import { mixC, stroke, type G } from '../../../../isles/art/IsleArt';
import { along, clamp01, dist, isleHusk, type Job, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_DELIVERED, T_GROUND, T_LIVE, T_WAIT, type Pt } from '../../JourneyTypes';
import { fillPts, spray } from '../kit';
import { dustFall, INK, prop, slabOf, timber } from './art';
import { jolt, nearFirst } from './roof';

const MOLE = isleHusk('earth', 'mole'), KNOCKER = isleHusk('earth', 'knocker'), BEARER = isleHusk('earth', 'bearer');
const GIDEON = 'Gideon Flint';

// ── 4. Shore it up ───────────────────────────────────────────────────

/** Where the ceiling of the old mosaic hall means to come down. The last three are its spine. */
const WEAK: Pt[] = [{ x: 420, y: 270 }, { x: 905, y: 290 }, { x: 655, y: 500 }, { x: 330, y: 440 }, { x: 960, y: 470 }, { x: 705, y: 250 }, { x: 420, y: 620 }, { x: 850, y: 610 }, { x: 540, y: 290 }, { x: 665, y: 390 }, { x: 800, y: 290 }];
const SPINE = 8, PILES: Pt[] = [{ x: 1090, y: 600 }, { x: 150, y: 560 }];
const singles = (party: number): number => (party === 1 ? 4 : 6);
/** v: [props standing, stage 0 one by one · 1 the spine, which pile, seconds to the next groan, propped (bits), fallen in (bits), then three groans of place (−1), seconds left, wedged 0–1, seconds it had]. th: timbers. */
export const shoring: Script = {
  name: 'a prop under every groan',
  begin: (h) => { h.v.push(0, 0, 0, 1.5, 0, 0); for (let i = 0; i < 3; i++) h.v.push(-1, 0, 0, 1); h.tally(0, singles(h.party) + (h.party === 1 ? 2 : 3)); },
  tick: (h) => {
    const v = h.v, alone = h.party === 1, n = singles(h.party), total = n + (alone ? 2 : 3), live = [0, 1, 2].filter((i) => v[6 + i * 4] >= 0);
    const groan = (slot: number, at: number, secs: number): void => { v[6 + slot * 4] = at; v[7 + slot * 4] = secs; v[8 + slot * 4] = 0; v[9 + slot * 4] = secs; h.sfx('quake', 0.4); h.fx('groan', WEAK[at].x, WEAK[at].y); };
    for (const i of live) {
      const at = v[6 + i * 4], p = WEAK[at];
      v[7 + i * 4] -= h.dt;
      if (v[7 + i * 4] > 0) continue;
      h.blast(p.x, p.y, 104, 0xc8b08a, 32, 260); h.fx('cave', p.x, p.y); jolt(h, 0.2); v[6 + i * 4] = -1; v[5] |= 1 << at;
      h.say(v[1] ? 'It is going! Prop the rest, and we go round again!' : ['Too slow. Find it another.', 'That one is a skylight now.', 'Never mind that one. Where is the next?'][Math.floor(h.rnd() * 3)], GIDEON);
    }
    if (v[1] === 0) {
      v[3] -= h.dt;
      const now = [0, 1, 2].filter((i) => v[6 + i * 4] >= 0).length, most = alone ? 1 : v[0] >= 3 ? 2 : h.party > 2 ? 2 : 1;
      if (v[0] >= n) { if (!now) { v[1] = 1; v[3] = 3; h.sfx('quake', 1); h.say('That was the ribs. This is the SPINE. Three at once, straight down the middle. Everybody take a timber!', GIDEON); } } else if (v[3] <= 0 && now < Math.min(most, n - v[0])) {
        const busy = [0, 1, 2].map((i) => v[6 + i * 4]), free = WEAK.map((_, i) => i).filter((i) => i < SPINE && !(v[4] & (1 << i)) && !busy.includes(i) && (v[5] & (1 << i) ? h.rnd() < 0.4 : true));
        if (free.length) { groan([0, 1, 2].find((i) => v[6 + i * 4] < 0)!, free[Math.floor(h.rnd() * free.length)], alone ? 15 : 13); v[3] = alone ? 5 : 3.4; }
      }
    } else {
      v[3] -= h.dt;
      if (v[3] <= 0) { const want = (alone ? [0, 2] : [0, 1, 2]).filter((i) => !(v[4] & (1 << (SPINE + i))) && v[6 + i * 4] < 0); if (want.length) { for (const i of want) groan(i, SPINE + i, alone ? 30 : 20); v[3] = 3; } }
    }
    let part = 0; for (const i of [0, 1, 2]) if (v[6 + i * 4] >= 0) part += v[8 + i * 4] * 0.8;
    h.progress((v[0] + part) / total);
    if (v[0] >= total) { h.sfx('stone-rise', 0.8); h.done(); }
  },
  focus: (v, who, see) => {
    if (v.carrying(who) >= 0) { for (const i of [0, 1, 2]) { const at = v.v[6 + i * 4]; if (at >= 0) see(i, WEAK[at].x, WEAK[at].y, 'Wedge the prop', v.v[8 + i * 4], 66); } return; }
    v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(20 + i, q[0], q[1], 'Take the timber'); });
    const p = PILES[v.v[2]]; see(10, p.x, p.y, 'Take a pit prop', 0, 68);
  },
  use: (h, key, p) => {
    const v = h.v;
    if (key >= 20) { h.take(key - 20, p.id); return; }
    if (key === 10) { if ((p.tap || p.bot) && h.th.length < 4) { h.th.push([p.x, p.y, T_GROUND, 0]); h.take(h.th.length - 1, p.id); } return; }
    const n = 6 + key * 4, at = v[n], c = h.carrying(p.id);
    if (at < 0 || c < 0) return;
    v[n + 2] += (h.dt / 1.5) * p.rate; if (h.rnd() < h.dt * 3) h.sfx('hammer-forge', 0.35);
    if (v[n + 2] < 1) return;
    h.th.splice(c, 1); v[n] = -1; v[4] |= 1 << at; v[5] &= ~(1 << at); v[0]++; h.tally(v[0], h.st.n[1]); h.shards(1); h.sfx('stone-rise', 0.5); h.fx('held', WEAK[at].x, WEAK[at].y); jolt(h, -0.08);
    if (v[0] === 3 && v[2] === 0) { v[2] = 1; h.fx('cave', PILES[0].x, PILES[0].y); h.sfx('explosion-medium', 0.7); h.say('There goes the timber! There is more in the market, by the stalls. By THEM.', GIDEON); h.summon(MOLE); h.summon(null); }
  },
  jobs: (h, p) => {
    const v = h.v, open = [0, 1, 2].filter((i) => v[6 + i * 4] >= 0), pile = PILES[v[2]], arms = h.th.filter((q) => q[2] === T_CARRIED).length;
    if (h.carrying(p.id) >= 0) {
      // Not where somebody nearer is already taking theirs.
      const mine = open.filter((i) => !h.people.some((q) => q.id !== p.id && h.carrying(q.id) >= 0 && dist(q, WEAK[v[6 + i * 4]]) < dist(p, WEAK[v[6 + i * 4]]) - 6)), go = nearFirst(p, (mine.length ? mine : open).map((i): Job => ({ key: `wedge${v[6 + i * 4]}`, x: WEAK[v[6 + i * 4]].x, y: WEAK[v[6 + i * 4]].y + 16, work: true, near: 26 })));
      return go.length ? go : [{ key: `ready${p.id}`, x: 640 + (p.id % 3) * 50, y: 440 }];
    }
    const lying = h.th.flatMap((q, i): Job[] => (q[2] === T_GROUND ? [{ key: `up${i}`, x: q[0], y: q[1], work: true }] : []));
    return arms < Math.min(3, Math.max(h.party > 2 ? 2 : 1, open.length)) ? [...lying, { key: `fetch${p.id}`, ...pile, work: true, near: 36 }] : [];
  },
  crew: 2,
  anchor: () => ({ x: 640, y: 420, r: 220 }),
  danger: (v, x, y) => [0, 1, 2].some((i) => { const at = v.v[6 + i * 4]; return at >= 0 && v.v[7 + i * 4] < 1.3 && Math.hypot(x - WEAK[at].x, y - WEAK[at].y) < 118; }),
  speed: (v, who) => (who >= 0 && v.carrying(who) >= 0 ? 0.86 : 1),
  goal: (v) => (v.v[1] ? 'The spine! Three props, all at once!' : null),
  lights: (v) => [{ ...PILES[v.v[2]], r: 120 }, ...WEAK.flatMap((w, i) => (v.v[4] & (1 << i) ? [{ x: w.x, y: w.y - 40, r: 130, a: 0.8 }] : [])), ...[0, 1, 2].flatMap((i) => (v.v[6 + i * 4] >= 0 ? [{ ...WEAK[v.v[6 + i * 4]], r: 150 }] : []))],
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    PILES.forEach((p, i) => {
      if (i > v.v[2]) return;
      if (i < v.v[2]) { for (let k = 0; k < 7; k++) slabOf(g, p.x - 40 + ((k * 37) % 84), p.y - 6 + ((k * 17) % 30), 19 - (k % 3) * 4, k * 2.3, 0x8a7a62); stroke(g, [{ x: p.x - 50, y: p.y + 14 }, { x: p.x - 14, y: p.y - 22 }], 8, 0x8a6034); return; }
      g.fillStyle(0x0a0604, 0.4); g.fillEllipse(p.x, p.y + 12, 130, 36); for (const [dx, dy] of [[-4, 10], [6, 1], [-2, -8], [3, -17]]) timber(g, p.x + dx, p.y + dy, 0.03, 112);
      if (v.carrying(v.mySlot) < 0) { ring(p.x, p.y + 10, 52, 0xffd070); arrow(p.x, p.y - 58 + Math.sin(t * 4) * 5, Math.PI / 2, 0xffd070); }
    });
    WEAK.forEach((w, i) => {
      if (v.v[4] & (1 << i)) { prop(g, hi, w.x, w.y, 1); return; }
      if (v.v[5] & (1 << i)) { g.fillStyle(0x0a0604, 0.35); g.fillEllipse(w.x, w.y + 6, 110, 44); for (let k = 0; k < 6; k++) slabOf(g, w.x + Math.cos(k * 1.1) * 34, w.y + Math.sin(k * 1.1) * 17, 17 - (k % 3) * 4, k + i, 0x8a7a62); }
    });
    for (const i of [0, 1, 2]) {
      const n = 6 + i * 4, at = v.v[n]; if (at < 0) continue;
      const w = WEAK[at], k = 1 - v.v[n + 1] / v.v[n + 3], hot = k > 0.62, c = hot ? 0xff5a3a : 0xffb060;
      g.fillStyle(0x100a06, 0.22 + k * 0.4); g.fillEllipse(w.x, w.y, 210 * (0.5 + k * 0.5), 116 * (0.5 + k * 0.5));
      for (let q = 0; q < 8; q++) { const a = q * 0.785 + at, l = 30 + k * 70 * (0.7 + (q % 3) * 0.15); stroke(g, [{ x: w.x + Math.cos(a) * 10, y: w.y + Math.sin(a) * 6 }, { x: w.x + Math.cos(a + 0.18) * l * 0.55, y: w.y + Math.sin(a + 0.18) * l * 0.3 }, { x: w.x + Math.cos(a) * l, y: w.y + Math.sin(a) * l * 0.55 }], 2.4, 0x140c08, 0.8); }
      g.lineStyle(4, c, hot ? 0.6 + 0.4 * Math.sin(t * 16) : 0.7); g.strokeEllipse(w.x, w.y, 208, 116); ring(w.x, w.y, 34, 0xffd070);
      for (let q = 0; q < 5; q++) dustFall(air, w.x - 60 + q * 30, w.y - 10 + ((q * 13) % 26), t * (1 + k) + q * 0.4, 170, 0.35 + k * 0.6);
      hi.lineStyle(7, INK, 0.9); hi.strokeCircle(w.x, w.y - 4, 25); hi.lineStyle(4.5, c, 1); hi.beginPath(); hi.arc(w.x, w.y - 4, 25, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - k)); hi.strokePath();
      if (v.v[n + 2] > 0) { prop(g, hi, w.x, w.y, v.v[n + 2]); bar(w.x, w.y + 34, 70, v.v[n + 2], 0x8affb0); } else arrow(w.x, w.y - 60 + Math.sin(t * 6 + i) * 6, Math.PI / 2, c);
    }
    for (const q of v.th) if (q[2] === T_CARRIED) timber(hi, q[0], q[1] - 30); else { timber(g, q[0], q[1]); ring(q[0], q[1], 30, 0xffd070); }
  },
  onFx: (kind, [x, y]) => kind === 'cave' ? { ms: 900, paint: ({ hi, air }, k) => { for (let i = 0; i < 9; i++) { const f = Math.min(1, k * 3.2 + (i % 3) * 0.12); slabOf(hi, x + Math.cos(i * 2.2) * 62, y + Math.sin(i * 2.2) * 32 - (1 - f) * 330, 22 - (i % 3) * 5, i * 1.3, 0x8a7a62, k * 4, k > 0.7 ? (1 - k) / 0.3 : 1); } spray(air, x, y, k, 190, 18, 0xd0b88e); } }
    : kind === 'held' ? { ms: 500, paint: ({ hi }, k) => { hi.lineStyle(6 * (1 - k), 0x8affb0, 1 - k); hi.strokeEllipse(x, y, 60 + k * 170, 30 + k * 95); } }
      : { ms: 700, paint: ({ hi }, k) => { hi.lineStyle(5 * (1 - k), 0xffb060, 1 - k); hi.strokeEllipse(x, y, 300 - k * 100, 170 - k * 60); } },
};

// ── 5. Fire the golem ────────────────────────────────────────────────

const KILNS: Pt[] = [{ x: 180, y: 220 }, { x: 380, y: 220 }, { x: 580, y: 220 }], BENCH: Pt = { x: 700, y: 660 }, BODY: Pt = { x: 800, y: 420 };
/** Leg, leg, arm, arm, head: where each goes on him, lying down. */
const JOINT: Pt[] = [{ x: 104, y: -20 }, { x: 104, y: 24 }, { x: -8, y: -62 }, { x: -8, y: 62 }, { x: -96, y: 0 }];
const READY = 0.6, HOT = 0.84;
const MARCH: Pt[] = [BODY, { x: 900, y: 560 }, { x: 1066, y: 632 }];
/** v: [limb in kiln 1, 2, 3 (−1 none), how fired each of the five is, awake 0–1, how far he has walked 0–1, seconds to his next slam, limbs to make]. th: the five limbs (waiting = still clay). */
export const golem: Script = {
  name: 'fire the golem limb by limb',
  begin: (h) => {
    const mine = h.party === 1 ? [0, 2, 4] : [0, 1, 2, 3, 4];
    h.v.push(-1, -1, -1, 0, 0, 0, 0, 0, 0, 0, 5, mine.length);
    for (let i = 0; i < 5; i++) h.th.push([BENCH.x + (i - 2) * 17, BENCH.y, mine.includes(i) ? T_WAIT : T_DELIVERED, 0]);
    h.tally(0, mine.length);
  },
  tick: (h) => {
    const v = h.v, on = h.th.filter((q) => q[2] === T_DELIVERED).length, done = on - (5 - v[11]);
    if (on < 5) {
      for (const k of [0, 1, 2]) {
        const i = v[k]; if (i < 0) continue;
        const was = v[3 + i]; v[3 + i] += h.dt / 14;
        if (was < READY && v[3 + i] >= READY) h.sfx('ability-ready', 0.6);
        if (was < HOT && v[3 + i] >= HOT) h.sfx('sizzle', 0.6);
        if (v[3 + i] < 1.12) continue;
        // Left in: it goes off like a plate dropped in church.
        v[k] = -1; v[3 + i] = 0; h.th[i] = [BENCH.x + (i - 2) * 17, BENCH.y, T_WAIT, 0]; h.fx('crack', KILNS[k].x, KILNS[k].y - 26); h.sfx('crystal-shatter', 0.9); h.say(['Cracked. More clay.', 'Overdone. He will want one that bends.', 'That was a leg, that was.'][Math.floor(h.rnd() * 3)], 'Wenna the thrower');
        for (const p of h.people) if (dist(p, KILNS[k]) < 80) h.hurt(p.id, 18);
      }
      // One arm is enough to be getting on with.
      if (done >= Math.ceil(v[11] / 2)) { v[10] -= h.dt; if (v[10] <= 0) { v[10] = 4.6; if (h.husks.some((q) => Math.hypot(q.x - BODY.x, q.y - BODY.y) < 190)) { h.smite(BODY.x, BODY.y, 175, 150); h.fx('slam', BODY.x, BODY.y + 10); h.sfx('stone-slam', 0.7); } } }
      h.progress((done + [0, 1, 2].reduce((n, k) => n + (v[k] >= 0 ? Math.min(1, v[3 + v[k]] / READY) * 0.4 : 0), 0)) / (v[11] + 1));
      return;
    }
    const was = v[8]; v[8] = Math.min(1, v[8] + h.dt / 2.6);
    if (was === 0) { h.sfx('golem-ritual', 1); h.say('Up you get, big man. There is a wall wants a word with you.', 'Wenna the thrower'); }
    if (v[8] < 1) return;
    const b = v[9]; v[9] = Math.min(1, v[9] + h.dt / 6);
    if (Math.floor(b * 8) !== Math.floor(v[9] * 8)) { const at = along(MARCH, v[9]); h.sfx('gravity-slam', 0.6); h.fx('slam', at.x, at.y + 30); h.smite(at.x, at.y, 130, 260); }
    h.progress(0.85 + v[9] * 0.15);
    if (v[9] >= 1) { h.fx('burst', 1100, 640); h.sfx('explosion-large', 0.9); jolt(h, 0.2); h.done(); }
  },
  focus: (v, who, see) => {
    const c = v.carrying(who);
    if (c >= 0) { if (v.v[3 + c] >= READY) see(20, BODY.x, BODY.y + 10, 'Fit it on him', 0, 108); else KILNS.forEach((k, i) => { if (v.v[i] < 0) see(10 + i, k.x, k.y, 'Put it in the kiln', 0, 66); }); return; }
    KILNS.forEach((k, i) => { const q = v.v[i]; if (q >= 0 && v.v[3 + q] >= READY) see(13 + i, k.x, k.y, v.v[3 + q] > HOT ? 'OUT! It is going to crack!' : 'Take it out', 0, 66); });
    v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(30 + i, q[0], q[1], 'Pick it up'); });
    if (v.th.some((q) => q[2] === T_WAIT)) see(0, BENCH.x, BENCH.y, 'Take a limb, raw', 0, 72);
  },
  use: (h, key, p) => {
    const v = h.v, c = h.carrying(p.id);
    if (key >= 30) { h.take(key - 30, p.id); return; }
    if (key === 0) { if (!(p.tap || p.bot)) return; const i = h.th.findIndex((q) => q[2] === T_WAIT); if (i >= 0) { h.th[i][0] = p.x; h.th[i][1] = p.y; h.take(i, p.id); h.sfx('slime-splat', 0.4); } return; }
    if (key === 20) { if (c < 0) return; const j = JOINT[c]; h.th[c] = [BODY.x + j.x, BODY.y + j.y, T_DELIVERED, 0]; const n = h.th.filter((q) => q[2] === T_DELIVERED).length - (5 - v[11]); h.tally(n, v[11]); h.shards(1); h.sfx('stone-slam', 0.6); h.fx('fit', BODY.x + j.x, BODY.y + j.y); if (n === Math.ceil(v[11] / 2)) { h.say('He has an arm on him! Anything that gets close to him now, he will clout.', 'Wenna the thrower'); h.summon(BEARER); h.summon(null); } return; }
    if (key >= 13) { const k = key - 13, i = v[k]; if (i < 0 || v[3 + i] < READY) return; v[k] = -1; h.th[i][0] = p.x; h.th[i][1] = p.y; h.take(i, p.id); h.sfx('flame-burst', 0.4); return; }
    const k = key - 10; if (c < 0 || v[k] >= 0) return;
    v[k] = c; h.th[c] = [KILNS[k].x, KILNS[k].y - 30, T_LIVE, 0]; h.sfx('fireball', 0.5); h.fx('fire', KILNS[k].x, KILNS[k].y);
  },
  jobs: (h, p) => {
    const v = h.v, c = h.carrying(p.id), empty = [0, 1, 2].filter((k) => v[k] < 0);
    if (h.th.every((q) => q[2] === T_DELIVERED)) return [];
    if (c >= 0) return v[3 + c] >= READY ? [{ key: `fit${p.id}`, x: BODY.x - 6, y: BODY.y + 92, work: true, near: 34 }] : empty.length ? nearFirst(p, empty.map((k): Job => ({ key: `load${k}`, ...KILNS[k], work: true, near: 26 }))) : [{ key: 'queue', x: 480, y: 270 }];
    const out: Job[] = [], cook = [0, 1, 2].filter((k) => v[k] >= 0).sort((a, b) => v[3 + v[b]] - v[3 + v[a]]);
    for (const k of cook) if (v[3 + v[k]] > READY - 0.16) out.push({ key: `out${k}`, ...KILNS[k], work: v[3 + v[k]] >= READY, near: 26 });
    h.th.forEach((q, i) => { if (q[2] === T_GROUND) out.push({ key: `up${i}`, x: q[0], y: q[1], work: true }); });
    const raw = h.th.filter((q, i) => q[2] === T_CARRIED && v[3 + i] < READY).length;
    if (h.th.some((q) => q[2] === T_WAIT) && raw < empty.length) out.push({ key: `clay${p.id}`, x: BENCH.x, y: BENCH.y - 26, work: true, near: 30 });
    if (cook.length) out.push({ key: `wait${cook[0]}`, ...KILNS[cook[0]], near: 26 });
    return out;
  },
  crew: 2,
  anchor: (h) => (h.v[8] > 0 ? { ...along(MARCH, h.v[9]), r: 170 } : { x: 740, y: 470, r: 210 }),
  speed: (v, who) => (who >= 0 && v.carrying(who) >= 0 ? 0.86 : 1),
  goal: (v) => (v.v[8] > 0 ? 'He is up. Get behind him!' : [0, 1, 2].some((k) => v.v[k] >= 0 && v.v[3 + v.v[k]] > HOT) ? 'It is going to crack! Get it out!' : null),
  lights: (v) => [...KILNS.map((k, i) => ({ x: k.x, y: k.y - 20, r: v.v[i] >= 0 ? 170 : 110 })), { ...BODY, r: 190 }, { ...BENCH, r: 120 }],
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    KILNS.forEach((k, i) => {
      const q = v.v[i], f = q >= 0 ? v.v[3 + q] : 0, c = heat(f), y = k.y - 42;
      // The door, and what the fire looks like through it.
      g.fillStyle(INK, 1); g.fillRoundedRect(k.x - 37, y - 36, 74, 56, { tl: 32, tr: 32, bl: 2, br: 2 }); g.fillStyle(q >= 0 ? mixC(0x7a2408, 0xffc050, clamp01(f)) : 0x3a1608, 1); g.fillRoundedRect(k.x - 31, y - 30, 62, 48, { tl: 28, tr: 28, bl: 0, br: 0 });
      for (let n = 0; n < 6; n++) { const fl = (q >= 0 ? 22 : 9) + Math.sin(t * 10 + n * 2 + i) * 6; g.fillStyle(n % 2 ? 0xffa030 : 0xe85a14, 0.9); g.fillTriangle(k.x - 27 + n * 10 - 5, y + 18, k.x - 27 + n * 10 + 6, y + 18, k.x - 26 + n * 10, y + 18 - fl); }
      if (q >= 0) limb(g, q, k.x, y - 4, c, 0.82);
      g.fillStyle(0x8a8078, 1); g.fillRect(k.x - 40, y + 17, 80, 6);
      if (q >= 0) { const w = 84, bx = k.x - w / 2, by = y - 62; hi.fillStyle(INK, 0.92); hi.fillRoundedRect(bx - 4, by - 4, w + 8, 16, 4); hi.fillStyle(0x6a5a50, 1); hi.fillRect(bx, by, w * (READY / 1.12), 8); hi.fillStyle(0x4ad07a, 1); hi.fillRect(bx + w * (READY / 1.12), by, w * ((HOT - READY) / 1.12), 8); hi.fillStyle(0xe8502a, 1); hi.fillRect(bx + w * (HOT / 1.12), by, w * (1 - HOT / 1.12), 8); const nx = bx + w * clamp01(f / 1.12); hi.fillStyle(INK, 1); hi.fillTriangle(nx - 8, by - 9, nx + 8, by - 9, nx, by + 6); hi.fillStyle(0xffffff, 1); hi.fillTriangle(nx - 5, by - 7, nx + 5, by - 7, nx, by + 2); if (f >= READY) { ring(k.x, k.y + 6, 38, f > HOT ? 0xff5a3a : 0x8affb0); arrow(k.x, by - 28 + Math.sin(t * (f > HOT ? 14 : 5)) * 5, Math.PI / 2, f > HOT ? 0xff5a3a : 0x8affb0); } if (f > HOT) for (let n = 0; n < 4; n++) { const u = (t * 1.4 + n / 4) % 1; air.fillStyle(0x4a4440, 0.5 * (1 - u)); air.fillCircle(k.x + Math.sin(n * 3 + t) * 16, y - 30 - u * 70, 8 + u * 14); } }
      else if (v.carrying(v.mySlot) >= 0 && v.v[3 + v.carrying(v.mySlot)] < READY) { ring(k.x, k.y + 6, 36, 0xffd070); arrow(k.x, y - 56 + Math.sin(t * 5 + i) * 5, Math.PI / 2, 0xffd070); }
    });
    // Wenna's bench: a slab, a tub of slip, and limbs nobody has breathed on yet.
    g.fillStyle(0x0a0604, 0.4); g.fillEllipse(BENCH.x, BENCH.y + 20, 150, 30); g.fillStyle(INK, 1); g.fillRoundedRect(BENCH.x - 66, BENCH.y - 18, 132, 36, 5); g.fillStyle(0x9a6c3c, 1); g.fillRoundedRect(BENCH.x - 62, BENCH.y - 14, 124, 16, 3); g.fillStyle(0xc89a60, 1); g.fillRect(BENCH.x - 62, BENCH.y - 14, 124, 4); for (const q of [-54, 46]) { g.fillStyle(0x6a4522, 1); g.fillRect(BENCH.x + q, BENCH.y + 2, 9, 20); }
    g.fillStyle(INK, 1); g.fillEllipse(BENCH.x + 88, BENCH.y + 8, 46, 26); g.fillStyle(0xb8623a, 1); g.fillEllipse(BENCH.x + 88, BENCH.y + 5, 40, 20); g.fillStyle(0xd88a60, 1); g.fillEllipse(BENCH.x + 84, BENCH.y + 3 + Math.sin(t * 2), 20, 7);
    v.th.forEach((q, i) => { if (q[2] === T_WAIT) limb(g, i, BENCH.x - 44 + i * 22, BENCH.y - 18, 0xa89080, 0.66); else if (q[2] === T_GROUND) { limb(g, i, q[0], q[1], heat(v.v[3 + i]), 0.9); ring(q[0], q[1] + 6, 32, 0xffd070); } else if (q[2] === T_CARRIED) limb(hi, i, q[0], q[1] - 44, heat(v.v[3 + i]), 0.95); });
    if (v.carrying(v.mySlot) < 0 && v.th.some((q) => q[2] === T_WAIT) && [0, 1, 2].some((k) => v.v[k] < 0)) { ring(BENCH.x, BENCH.y, 56, 0xffd070); arrow(BENCH.x, BENCH.y - 62 + Math.sin(t * 4) * 5, Math.PI / 2, 0xffd070); }
    if (v.carrying(v.mySlot) >= 0 && v.v[3 + v.carrying(v.mySlot)] >= READY) { ring(BODY.x, BODY.y + 30, 96, 0x8affb0); arrow(BODY.x, BODY.y - 100 + Math.sin(t * 5) * 6, Math.PI / 2, 0x8affb0); }
    paintGolem(g, hi, air, v, t);
    void bar;
  },
  onFx: (kind, [x, y]) => ({ ms: kind === 'burst' ? 1100 : 560, paint: ({ hi, g }, k) => {
    if (kind === 'slam') { g.lineStyle(7 * (1 - k), 0xffd8a0, 1 - k); g.strokeEllipse(x, y, 340 * k, 170 * k); spray(hi, x, y, k, 120, 10, 0xc89a70); return; }
    if (kind === 'fire') { spray(hi, x, y - 40, k, 50, 10, 0xffa040); return; }
    const R = kind === 'burst' ? 190 : 70; for (let i = 0; i < 14; i++) { const a = i * 0.9, r = R * k * (0.5 + (i % 4) * 0.2); slabOf(hi, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6 - Math.sin(k * 3.14) * R * 0.3, (kind === 'burst' ? 17 : 7) * (1 - k * 0.5), i, kind === 'fit' ? 0xe8a070 : 0xc87848, k * 6, 1 - k); }
  } }),
};
/** Wet clay, then biscuit, then the good red, then too far. */
function heat(f: number): number { return f < READY ? mixC(0xa89080, 0xd87a48, clamp01(f / READY)) : f < HOT ? mixC(0xe88a4a, 0xffb060, (f - READY) / (HOT - READY)) : mixC(0xffd890, 0xffffff, clamp01((f - HOT) / 0.28)); }
/** One piece of him, by itself. */
function limb(g: G, i: number, x: number, y: number, c: number, s: number): void {
  const lo = mixC(c, 0x3a1408, 0.35), up = mixC(c, 0xffffff, 0.35);
  if (i === 4) { g.fillStyle(INK, 1); g.fillCircle(x, y - 6 * s, 25 * s); g.fillStyle(lo, 1); g.fillCircle(x, y - 6 * s, 22 * s); g.fillStyle(c, 1); g.fillCircle(x - 1, y - 8 * s, 19 * s); g.fillStyle(up, 0.8); g.fillEllipse(x - 7 * s, y - 17 * s, 16 * s, 8 * s); for (const q of [-7, 7]) { g.fillStyle(INK, 1); g.fillCircle(x + q * s, y - 6 * s, 4.5 * s); } g.fillRect(x - 6 * s, y + 5 * s, 12 * s, 3 * s); return; }
  const leg = i < 2, w = (leg ? 14 : 11) * s, l = (leg ? 24 : 28) * s;
  g.fillStyle(INK, 1); g.fillRoundedRect(x - w - 3, y - l - 3, w * 2 + 6, l * 1.5 + 6, w); g.fillCircle(x, y + l * 0.62, w * 1.35 + 3); g.fillStyle(lo, 1); g.fillRoundedRect(x - w, y - l, w * 2, l * 1.5, w * 0.9); g.fillStyle(c, 1); g.fillRoundedRect(x - w, y - l, w * 1.6, l * 1.45, w * 0.8); g.fillCircle(x, y + l * 0.62, w * 1.35); g.fillStyle(up, 0.8); g.fillEllipse(x - w * 0.4, y - l * 0.5, w * 0.6, l * 0.7); g.fillEllipse(x - w * 0.5, y + l * 0.5, w * 0.9, w * 0.6);
  for (let k = 0; k < 2; k++) { g.lineStyle(2 * s, lo, 1); g.lineBetween(x - w, y - l * 0.3 + k * 7 * s, x + w, y - l * 0.3 + k * 7 * s); }
}
function paintGolem(g: G, hi: G, air: G, v: View, t: number): void {
  const up = v.v[8], go = v.v[9], at = go > 0 ? along(MARCH, go) : BODY, c = 0xc8683c, lo = 0x8a3c20, li = 0xec9a68, on = (i: number) => v.th[i]?.[2] === T_DELIVERED;
  const part = (x: number, y: number, w: number, h: number, l: G = g): void => { l.fillStyle(INK, 1); l.fillEllipse(x, y, w + 8, h + 8); l.fillStyle(lo, 1); l.fillEllipse(x, y, w, h); l.fillStyle(c, 1); l.fillEllipse(x - w * 0.04, y - h * 0.07, w * 0.88, h * 0.84); l.fillStyle(li, 0.75); l.fillEllipse(x - w * 0.17, y - h * 0.25, w * 0.4, h * 0.26); };
  const seal = (x: number, y: number, r: number, l: G): void => { const q = 0.5 + 0.5 * Math.sin(t * 3); l.lineStyle(4, mixC(0x5a2010, 0xffe08a, clamp01(v.th.filter((z) => z[2] === T_DELIVERED).length / 5) * q), 1); l.strokeCircle(x, y, r); l.strokeTriangle(x, y - r * 0.7, x - r * 0.6, y + r * 0.4, x + r * 0.6, y + r * 0.4); };
  if (up < 0.5) { // Flat on his back on a drying board.
    g.fillStyle(0x0a0604, 0.45); g.fillEllipse(at.x, at.y + 26, 300, 130); g.fillStyle(INK, 1); g.fillRoundedRect(at.x - 142, at.y - 80, 290, 162, 8); for (let i = 0; i < 6; i++) { g.fillStyle(i % 2 ? 0x8a6034 : 0x9a6c3c, 1); g.fillRect(at.x - 138, at.y - 76 + i * 25.8, 282, 24); }
    JOINT.forEach((j, i) => { if (on(i)) return; g.lineStyle(3, 0xffe0b0, 0.5 + 0.3 * Math.sin(t * 3 + i)); if (i === 4) g.strokeCircle(at.x + j.x, at.y + j.y, 30); else g.strokeEllipse(at.x + j.x, at.y + j.y, i < 2 ? 92 : 100, i < 2 ? 38 : 34); });
    const slam = v.v[10] < 0.5 && v.th.filter((z) => z[2] === T_DELIVERED).length > 2 ? 14 : 0;
    for (const i of [0, 1]) if (on(i)) { part(at.x + JOINT[i].x - 14, at.y + JOINT[i].y, 74, 34); part(at.x + JOINT[i].x + 26, at.y + JOINT[i].y, 34, 42); }
    part(at.x, at.y, 132, 104);
    for (const i of [2, 3]) if (on(i)) { part(at.x + JOINT[i].x + 8, at.y + JOINT[i].y, 84, 30); part(at.x + JOINT[i].x + 48 + slam, at.y + JOINT[i].y, 36, 34, slam ? hi : g); }
    if (on(4)) { part(at.x - 90, at.y, 66, 62); for (const q of [-13, 13]) { g.fillStyle(INK, 1); g.fillCircle(at.x - 94, at.y + q, 7); if (up > 0) { air.fillStyle(0xffe08a, up); air.fillCircle(at.x - 94, at.y + q, 5); } } }
    seal(at.x, at.y, 22, g); return;
  }
  // Up. He is a good deal bigger than he looked.
  const w = go > 0 && go < 1 ? Math.sin(go * 50) : 0, x = at.x, y = at.y - 8 - Math.abs(w) * 5;
  g.fillStyle(0x0a0604, 0.5); g.fillEllipse(x, at.y + 62, 160, 46); part(x - 32, at.y + 46 + w * 10, 52, 42); part(x + 32, at.y + 46 - w * 10, 52, 42);
  part(x, y - 6, 136, 124, hi); part(x - 84, y + 10 - w * 18, 50, 78, hi); part(x + 84, y + 10 + w * 18, 50, 78, hi); part(x - 88, y + 46 - w * 18, 46, 42, hi); part(x + 88, y + 46 + w * 18, 46, 42, hi); part(x + 6, y - 78, 74, 66, hi); seal(x, y + 4, 25, hi);
  for (const q of [-14, 14]) { hi.fillStyle(INK, 1); hi.fillCircle(x + 12 + q, y - 80, 10); air.fillStyle(0xffe08a, 1); air.fillCircle(x + 12 + q, y - 80, 6.5); air.fillStyle(0xffe08a, 0.16); air.fillCircle(x + 12 + q, y - 80, 20); } hi.fillStyle(INK, 1); hi.fillRoundedRect(x + 2, y - 62, 22, 6, 3);
}

// ── 6. The crystal's tune ────────────────────────────────────────────

const CHIMES: Pt[] = [{ x: 290, y: 330 }, { x: 420, y: 202 }, { x: 780, y: 202 }, { x: 910, y: 330 }, { x: 600, y: 440 }];
const HUE = [0xff6a8a, 0xffc04a, 0x6aff9a, 0x5ac8ff, 0xc88aff];
const NOTE = 0.62, MONO: Pt = { x: 600, y: 250 };
const rounds = (party: number): number[] => (party === 1 ? [3, 4, 5] : [3, 4, 5, 6]);
const first = (n: number): number => n % 10, second = (n: number): number => Math.floor(n / 10) - 1;
/** v: [round, 0 it plays · 1 you play, which note, clock (s), 1 = show the next one, glow of five crystals (s), six notes (a + 10 × (b + 1) for two at once), half of a pair already ringing (−1), how long it will ring (s), rounds]. */
export const tune: Script = {
  name: 'play the crystal its tune back',
  begin: (h) => {
    h.v.push(0, 0, 0, -1.6, 0, 0, 0, 0, 0, 0);
    let last = -1; for (let i = 0; i < 6; i++) { let a = Math.floor(h.rnd() * 5); if (a === last) a = (a + 1 + Math.floor(h.rnd() * 3)) % 5; last = a; let q = a; if (h.party > 1 && (i === 3 || i === 5)) { const b = (a + 2 + Math.floor(h.rnd() * 2)) % 5; q = a + 10 * (b + 1); last = a; } h.v.push(q); }
    // Never the same crystal twice running, pairs included.
    for (let i = 1; i < 6; i++) { const was = [first(h.v[9 + i]), second(h.v[9 + i])]; if (second(h.v[10 + i]) < 0) { let a = first(h.v[10 + i]); while (was.includes(a)) a = (a + 1) % 5; h.v[10 + i] = a; } else { const ok = [0, 1, 2, 3, 4].filter((n) => !was.includes(n)); h.v[10 + i] = ok[0] + 10 * (ok[1 + Math.floor(h.rnd() * (ok.length - 1))] + 1); } }
    h.v.push(-1, 0, rounds(h.party).length); h.tally(0, rounds(h.party).length);
  },
  tick: (h) => {
    const v = h.v, len = rounds(h.party)[v[0]];
    for (let i = 5; i < 10; i++) v[i] = Math.max(0, v[i] - h.dt);
    v[3] += h.dt;
    if (v[1] === 0) {
      if (v[3] >= v[2] * NOTE) {
        if (v[2] >= len) { v[1] = 1; v[2] = 0; v[3] = 0; return; }
        const n = v[10 + v[2]]; v[5 + first(n)] = NOTE * 0.9; if (second(n) >= 0) v[5 + second(n)] = NOTE * 0.9; h.sfx('crystal-chime', 0.55); h.fx('beam', first(n), second(n)); v[2]++;
      }
      return;
    }
    if (v[16] >= 0) { v[17] -= h.dt; if (v[17] <= 0) { v[16] = -1; h.say('Too long between. Both of them, close together.', GIDEON); } }
    if (v[3] > 13) { v[1] = 0; v[2] = 0; v[3] = -0.6; v[16] = -1; } // It has the patience of a rock, but not for ever.
    h.progress((v[0] + v[2] / len) / rounds(h.party).length);
  },
  focus: (v, _who, see) => { if (v.v[1] === 1) CHIMES.forEach((c, i) => see(i, c.x, c.y + 24, `Strike the ${['ROSE', 'AMBER', 'GREEN', 'BLUE', 'VIOLET'][i]} crystal`, 0, 64)); },
  use: (h, i, p) => {
    const v = h.v, n = v[10 + v[2]], a = first(n), b = second(n), right = i === a || i === b;
    if (v[1] !== 1 || !(p.tap || p.bot) || (p.bot && !right) || v[16] === i || (v[5 + i] > 0.25 && !p.tap)) return;
    v[3] = 0; v[5 + i] = 0.5; h.sfx('crystal-chime', 0.7);
    if (!right) {
      v[1] = 0; v[2] = 0; v[3] = -1.3; v[4] = 1; v[16] = -1; h.sfx('crystal-shatter', 0.7); h.fx('wrong', CHIMES[i].x, CHIMES[i].y); jolt(h, 0.12);
      for (const q of h.people) { const d = dist(q, CHIMES[i]); if (d < 90) { h.hurt(q.id, 14); h.shove(q.id, ((q.x - CHIMES[i].x) / (d || 1)) * 420, ((q.y - CHIMES[i].y) / (d || 1)) * 420 + 60); } }
      h.say(['Wrong one. Listen again.', 'It did not like that. From the top.', 'Duchess is embarrassed for you. Again.'][Math.floor(h.rnd() * 3)], GIDEON); return;
    }
    h.fx('ring', CHIMES[i].x, CHIMES[i].y, i);
    if (b >= 0 && v[16] < 0) { v[16] = i; v[17] = 4; v[5 + i] = 4; return; }
    v[16] = -1; v[2]++; if (b >= 0) { v[5 + a] = 0.5; v[5 + b] = 0.5; }
    if (v[2] < rounds(h.party)[v[0]]) return;
    v[0]++; v[2] = 0; v[1] = 0; v[3] = -1.8; v[4] = 0; h.tally(v[0], rounds(h.party).length); h.shards(2); h.sfx('holy-chord', 0.5); h.fx('good', MONO.x, MONO.y); jolt(h, -0.25); h.smite(MONO.x, MONO.y, 300, 70);
    if (v[0] >= rounds(h.party).length) { h.done(); return; }
    h.say(['A note longer now.', h.party > 1 ? 'Two at once, this time. One of you on each.' : 'Longer again.', 'Last one. All of it.'][v[0] - 1], GIDEON); h.summon(v[0] === 2 ? BEARER : KNOCKER); h.summon(null);
  },
  jobs: (h, p) => {
    const v = h.v, at = (i: number, work: boolean, key = 'hit'): Job => ({ key: `${key}${i}`, x: CHIMES[i].x, y: CHIMES[i].y + 34, work, near: 16 });
    const len = rounds(h.party)[v[0]] ?? 0, n = v[1] === 1 ? v[2] : 0, now = v[10 + n], a = first(now), b = second(now), out: Job[] = [];
    if (v[1] === 1) { if (b >= 0) out.push(...nearFirst(p, [a, b].filter((i) => i !== v[16]).map((i) => at(i, true)))); else out.push(at(a, true)); } else out.push(at(a, false, 'by'));
    // Stand by for the one after, if somebody is already on this one.
    if (n + 1 < len) { const next = at(first(v[10 + n + 1]), false, 'by'), hit = CHIMES[a], other = h.people.some((q) => q.id !== p.id && dist(q, { x: hit.x, y: hit.y + 34 }) < 40); if (b < 0 && other && dist(p, { x: hit.x, y: hit.y + 34 }) > 60) out.unshift(next); else out.push(next); }
    return out;
  },
  crew: 2,
  anchor: () => ({ x: 600, y: 350, r: 210 }),
  goal: (v) => (v.v[1] === 0 ? 'Watch. It is playing' : v.v[16] >= 0 ? 'And the other one, quick!' : 'Now play it back'),
  lights: () => [...CHIMES.map((c) => ({ x: c.x, y: c.y - 20, r: 130 })), { ...MONO, r: 200 }],
  paint: ({ g, hi, air, v, t, ring, arrow }) => {
    const len = [3, 4, 5, 6][v.v[0]] ?? 0, n = v.v[10 + v.v[2]] ?? 0;
    CHIMES.forEach((c, i) => {
      const k = clamp01(v.v[5 + i] / 0.5), col = HUE[i], sh = k * Math.sin(t * 60) * 2, h = 72 + (i % 3) * 7;
      g.fillStyle(0x0a0610, 0.45); g.fillEllipse(c.x, c.y + 8, 84, 28); g.fillStyle(col, 0.1 + k * 0.3); g.fillEllipse(c.x, c.y + 8, 110 + k * 60, 44 + k * 24);
      for (const [dx, q, w] of [[-20, 0.52, 11], [19, 0.6, 12], [0, 1, 17]] as const) { const x = c.x + dx + sh, top = c.y - h * q, lean = dx * 0.35; const poly = (e: number, cc: number, al = 1): void => fillPts(g, [{ x: x - w - e, y: c.y + 6 + e }, { x: x - w + lean - e, y: top + 18 }, { x: x + lean, y: top - e * 1.6 }, { x: x + w + lean + e, y: top + 18 }, { x: x + w + e, y: c.y + 6 + e }], cc, al); poly(3, 0x120a18); poly(0, mixC(col, 0x201030, 0.35 - k * 0.35)); fillPts(g, [{ x: x - w * 0.1, y: c.y + 6 }, { x: x + lean, y: top }, { x: x + w + lean, y: top + 18 }, { x: x + w, y: c.y + 6 }], mixC(col, k > 0 ? 0xffffff : 0x201030, k > 0 ? k * 0.5 : 0.14), 1); fillPts(g, [{ x: x - w * 0.8, y: c.y }, { x: x - w * 0.7 + lean, y: top + 21 }, { x: x - w * 0.35 + lean, y: top + 14 }, { x: x - w * 0.45, y: c.y }], 0xffffff, 0.35 + k * 0.5); }
      sign(hi, i, c.x, c.y - h - 24, 9 + k * 4, k > 0 ? 0xffffff : col);
      if (k > 0) { air.fillStyle(col, 0.16 * k); air.fillCircle(c.x, c.y - 30, 70); for (let q = 0; q < 2; q++) { const u = (t * 1.8 + q / 2) % 1; air.lineStyle(4 * (1 - u), col, (1 - u) * k); air.strokeEllipse(c.x, c.y - 16, 60 + u * 130, 34 + u * 74); } }
      const want = v.v[1] === 1 && !v.st.dn && (v.v[4] === 1 || v.v[16] >= 0) && (first(n) === i || second(n) === i) && v.v[16] !== i;
      if (v.v[1] === 1 && !v.st.dn) g.lineStyle(2, col, 0.5), g.strokeEllipse(c.x, c.y + 26, 64, 30);
      if (want) { ring(c.x, c.y + 26, 40, 0xffffff); arrow(c.x, c.y - h - 52 + Math.sin(t * 6) * 6, Math.PI / 2, 0xffffff); }
    });
    // The tune, on the great prism: a bead for each note, lit as you get it back.
    const y = MONO.y - 144; hi.fillStyle(0x0c0812, 0.86); hi.fillRoundedRect(MONO.x - len * 17 - 12, y - 17, len * 34 + 24, 34, 9);
    for (let i = 0; i < len; i++) { const q = v.v[10 + i], x = MONO.x - (len - 1) * 17 + i * 34, got = v.v[1] === 1 && i < v.v[2], play = v.v[1] === 0 && i === v.v[2] - 1 && v.v[3] > 0, pair = second(q) >= 0, show = got || play; if (pair) { hi.lineStyle(2, 0xffffff, 0.5); hi.strokeRoundedRect(x - 15, y - 13, 30, 26, 6); } for (const [k, dx] of (pair ? [[first(q), -7], [second(q), 7]] : [[first(q), 0]]) as [number, number][]) { if (show) sign(hi, k, x + dx, y, pair ? 6 : 9, HUE[k]); else { hi.fillStyle(0x5a4e66, 1); hi.fillCircle(x + dx, y, pair ? 4 : 5.5); } } }
    if (v.v[1] === 1 && !v.st.dn) { const u = clamp01(v.v[3] / 13); hi.fillStyle(0xffffff, 0.5); hi.fillRect(MONO.x - len * 17, y + 20, len * 34 * (1 - u), 2.5); }
  },
  onFx: (kind, n) => kind === 'beam' ? { ms: 460, paint: ({ air }, k) => { for (const i of n) if (i >= 0) { air.lineStyle(9 * (1 - k), HUE[i], 0.8 * (1 - k)); air.lineBetween(MONO.x, MONO.y - 60, CHIMES[i].x, CHIMES[i].y - 40); air.lineStyle(3 * (1 - k), 0xffffff, 1 - k); air.lineBetween(MONO.x, MONO.y - 60, CHIMES[i].x, CHIMES[i].y - 40); } } }
    : kind === 'wrong' ? { ms: 700, paint: ({ hi }, k) => { for (let i = 0; i < 16; i++) { const a = i * 0.39, r = 100 * k; hi.fillStyle(i % 2 ? 0xffffff : 0xff6a6a, 1 - k); hi.fillTriangle(n[0] + Math.cos(a) * r, n[1] + Math.sin(a) * r * 0.7, n[0] + Math.cos(a + 0.12) * r * 1.2, n[1] + Math.sin(a + 0.12) * r * 0.84, n[0] + Math.cos(a) * r * 1.35, n[1] + Math.sin(a) * r * 0.95); } } }
      : kind === 'good' ? { ms: 900, paint: ({ hi }, k) => { for (let i = 0; i < 5; i++) { const u = clamp01(k * 1.4 - i * 0.08); hi.lineStyle(9 * (1 - u), HUE[i], 1 - u); hi.strokeEllipse(n[0], n[1] + 20, 620 * u, 380 * u); } } }
        : { ms: 420, paint: ({ air }, k) => { air.lineStyle(6 * (1 - k), HUE[n[2]] ?? 0xffffff, 1 - k); air.strokeEllipse(n[0], n[1] - 16, 60 + k * 120, 34 + k * 66); } },
};
/** A mark for each crystal, so nobody has to go by colour. */
function sign(g: G, i: number, x: number, y: number, s: number, c: number): void {
  const go = (col: number, w: number): void => {
    g.lineStyle(w, col, 1); g.fillStyle(col, 1);
    if (i === 0) g.strokeCircle(x, y, s * 0.8); else if (i === 1) g.strokeTriangle(x, y - s, x - s, y + s * 0.8, x + s, y + s * 0.8); else if (i === 2) g.strokeRect(x - s * 0.75, y - s * 0.75, s * 1.5, s * 1.5); else if (i === 3) { g.lineBetween(x - s, y - s * 0.4, x, y + s * 0.6); g.lineBetween(x, y + s * 0.6, x + s, y - s * 0.4); g.lineBetween(x - s, y - s, x, y); g.lineBetween(x, y, x + s, y - s); } else { g.lineBetween(x - s, y, x + s, y); g.lineBetween(x, y - s, x, y + s); g.lineBetween(x - s * 0.7, y - s * 0.7, x + s * 0.7, y + s * 0.7); g.lineBetween(x + s * 0.7, y - s * 0.7, x - s * 0.7, y + s * 0.7); }
  };
  go(0x120a18, s * 0.62); go(c, s * 0.3);
}

