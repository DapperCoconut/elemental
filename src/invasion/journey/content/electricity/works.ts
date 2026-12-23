import { mixC } from '../../../../isles/art/IsleArt';
import { along, clamp01, dist, isleHusk, type Job, type Script, type View } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { bolt, live, nearFirst, nudge, on, share, supply } from './grid';

const LINEMAN = isleHusk('electricity', 'lineman'), EARTHED = isleHusk('electricity', 'earthed'), READER = isleHusk('electricity', 'reader');

// ── 3. The human dynamo ──────────────────────────────────────────────

const WHEELS: Pt[] = [{ x: 330, y: 246 }, { x: 690, y: 246 }], BELT: Pt = { x: 214, y: 300 };
const BANKS: Pt[] = [{ x: 372, y: 604 }, { x: 424, y: 604 }, { x: 576, y: 604 }, { x: 628, y: 604 }];
/** Whose legs: seats 0–3, then bots. */
const legs = (id: number): number => 4 + (id < 10 ? id : id - 6);
/** v: [charge, wheel one, wheel two, belt: 0 on, then 0.01–1 being mended, 2 mended, then everybody's legs (0–1)]. */
export const dynamo: Script = {
  name: 'the human dynamo',
  crew: 3,
  begin: (h) => { h.v.push(0, 0, 0, 0, ...new Array<number>(8).fill(1)); },
  tick: (h) => {
    const v = h.v, alone = h.party === 1;
    for (const i of [1, 2]) v[i] = Math.max(0, v[i] - h.dt * (alone ? 0.16 : 0.45));
    for (const p of h.people) if (!p.hold || !WHEELS.some((w) => dist(w, p) < 60)) v[legs(p.id)] = Math.min(1, v[legs(p.id)] + h.dt / 7);
    const spin = v[1] + v[2]; supply(h, clamp01(spin * 1.3));
    if (v[0] >= 0.5 && v[3] === 0) { v[3] = 0.01; h.sfx('whip', 1); h.fx('snap', BELT.x, BELT.y); h.say('The belt has come off the west wheel! Somebody put it back on!'); h.summon(LINEMAN); h.summon(EARTHED); }
    const was = v[0]; if (on(h, 'bridge')) v[0] = Math.min(1, v[0] + (h.dt / (alone ? 28 : 38)) * Math.min(1.5, spin));
    if (was < 0.25 && v[0] >= 0.25) h.say('One bank full. If your legs go, swap!');
    if (Math.floor(was * 4) !== Math.floor(v[0] * 4)) { h.sfx('electric-charge', 0.8); h.shards(1); }
    h.progress(v[0]); if (v[0] >= 1) { supply(h, 1); h.sfx('chain', 1); h.done(); }
  },
  focus: (v, who, see) => {
    WHEELS.forEach((w, i) => { if (!(i === 0 && v.v[3] > 0 && v.v[3] < 2)) see(i, w.x, w.y, v.v[legs(who)] < 0.12 ? 'Your legs have gone. Swap!' : 'Run!', v.v[legs(who)], 60); });
    if (v.v[3] > 0 && v.v[3] < 2) see(2, BELT.x, BELT.y, 'Haul the belt back on', v.v[3], 70);
  },
  use: (h, k, p) => {
    const v = h.v, l = legs(p.id);
    if (k === 2) { v[3] += (h.dt / 2.6) * p.rate; if (v[3] >= 1) { v[3] = 2; h.sfx('snap-back', 0.9); h.say('Belt is on. RUN!'); h.shards(1); } return; }
    v[l] = Math.max(0, v[l] - h.dt / (h.party === 1 ? 26 : 12));
    const good = v[l] > 0.02 ? 1 : 0.35; v[1 + k] = Math.min(good * (p.bot ? 0.85 : 1), v[1 + k] + h.dt * 1.5); if (h.rnd() < h.dt * 3) h.sfx('footstep', 0.5);
  },
  jobs: (h, p) => {
    const v = h.v, out: Job[] = [], off = v[3] > 0 && v[3] < 2, there = WHEELS.findIndex((w) => dist(w, p) < 62);
    if (off) out.push({ key: 'belt', ...BELT, work: true });
    const sw = share(h, 'bridge', 'fence');
    if (h.party > 1 || !sw.length || v[1] + v[2] > 0.75 || there < 0) out.push(...sw);
    // Off before they drop, and not back on till they have their wind.
    const fit = v[legs(p.id)] > (there >= 0 ? 0.06 : 0.6) || h.party === 1;
    if (fit) out.push(...nearFirst(p, WHEELS.flatMap((w, i): Job[] => (i === 0 && off ? [] : [{ key: `run${i}`, ...w, work: true, near: 16 }]))));
    return out;
  },
  anchor: () => ({ x: 640, y: 420, r: 180 }),
  goal: (v) => (v.v[3] > 0 && v.v[3] < 2 ? 'Get the belt back on the west wheel' : v.v[1] + v.v[2] < 0.12 ? 'Get in a wheel and RUN. No legs, no power' : null),
  paint: (p) => {
    const { g, hi, v, t, ring, arrow, bar } = p, q = v.v, off = q[3] > 0 && q[3] < 2;
    WHEELS.forEach((w, i) => {
      const s = q[1 + i], a = t * s * 5.5, R = 68, y = w.y - 14; void i;
      g.fillStyle(0x040408, 0.5); g.fillEllipse(w.x, y + R + 4, 150, 26);
      for (const o of [-1, 1]) { g.fillStyle(0x0c0a10, 1); g.fillTriangle(w.x + o * 16, y - 6, w.x + o * 78, y + R + 6, w.x + o * 54, y + R + 6); g.fillStyle(0x5a4030, 1); g.fillTriangle(w.x + o * 18, y, w.x + o * 74, y + R + 3, w.x + o * 58, y + R + 3); }
      g.fillStyle(0x0c0a10, 0.75); g.fillCircle(w.x, y, R + 5); g.lineStyle(15, 0x0c0a10, 1); g.strokeCircle(w.x, y, R); g.lineStyle(10, 0x8a5a34, 1); g.strokeCircle(w.x, y, R); g.lineStyle(3, 0xd89a5a, 1); g.strokeCircle(w.x, y, R + 3);
      for (let n = 0; n < 16; n++) { const b = a + (n / 16) * 6.283; g.lineStyle(4, 0x2a1a10, 1); g.lineBetween(w.x + Math.cos(b) * (R - 6), y + Math.sin(b) * (R - 6), w.x + Math.cos(b) * (R + 5), y + Math.sin(b) * (R + 5)); }
      for (let n = 0; n < 6; n++) { const b = a + (n * Math.PI) / 3; g.lineStyle(3, 0x5a4030, 0.75); g.lineBetween(w.x, y, w.x + Math.cos(b) * (R - 6), y + Math.sin(b) * (R - 6)); }
      hi.lineStyle(4, 0xd89a5a, 0.85); hi.beginPath(); hi.arc(w.x, y, R + 1, 0.35, Math.PI - 0.35); hi.strokePath(); // The near rim goes over their feet.
      if (s > 0.3) for (let n = 0; n < 2; n++) { const b = t * 7 + n * 3.1; bolt(hi, { x: w.x + Math.cos(b) * R, y: y + Math.sin(b) * R }, { x: w.x + Math.cos(b + 0.5) * (R + 20), y: y + Math.sin(b + 0.5) * (R + 20) }, Math.floor(t * 18) + n, 1.7, 0xffc070, s, 6); }
      const idle = s < 0.12 && !(i === 0 && off); if (idle) { ring(w.x, w.y + 8, 34, 0xffd070); arrow(w.x, y - R - 26 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070); }
      hi.fillStyle(0x08080c, 0.9); hi.fillRoundedRect(w.x - 32, y - R - 18, 64, 9, 3); hi.fillStyle(s > 0.6 ? 0x8affb0 : 0xffb84a, 1); hi.fillRect(w.x - 30, y - R - 16, 60 * Math.min(1, s), 5);
    });
    // The belt from the west wheel to the line shaft.
    g.fillStyle(0x0c0a10, 1); g.fillCircle(BELT.x, BELT.y - 30, 18); g.fillStyle(0x6a6474, 1); g.fillCircle(BELT.x, BELT.y - 30, 14); g.fillStyle(0x2a2630, 1); g.fillCircle(BELT.x, BELT.y - 30, 5);
    for (const [w, c] of [[8, 0x0c0a10], [4.6, 0xa86a3a]] as const) { g.lineStyle(w, c, 1); if (off) { g.beginPath(); g.moveTo(BELT.x - 14, BELT.y - 26); for (let n = 1; n < 9; n++) g.lineTo(BELT.x - 14 + n * 10, BELT.y + 2 + Math.sin(n * 1.3 + t * 2) * 9); g.strokePath(); } else { g.lineBetween(BELT.x, BELT.y - 46, 320, WHEELS[0].y - 32); g.lineBetween(BELT.x, BELT.y - 14, 320, WHEELS[0].y + 6); } }
    if (off) { ring(BELT.x, BELT.y + 6, 36, 0xffd070); arrow(BELT.x, BELT.y - 82 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070); bar(BELT.x, BELT.y - 60, 60, q[3], 0xffd070); }
    // Four jars by the drawbridge, a quarter each.
    BANKS.forEach((b, i) => { const k = clamp01(q[0] * 4 - i); g.fillStyle(0x040408, 0.5); g.fillEllipse(b.x, b.y + 30, 44, 12); g.fillStyle(0x0c0a10, 1); g.fillRoundedRect(b.x - 19, b.y - 32, 38, 62, 9); g.fillStyle(0x2c4a5c, 1); g.fillRoundedRect(b.x - 16, b.y - 29, 32, 56, 7); g.fillStyle(mixC(0xc8844a, 0xfff0c0, k), 1); g.fillRect(b.x - 16, b.y + 27 - 44 * k, 32, 44 * k); g.fillStyle(0xffffff, 0.35); g.fillRect(b.x - 12, b.y - 24, 4, 46); g.fillStyle(0x0c0a10, 1); g.fillRect(b.x - 3, b.y - 44, 6, 14); g.fillStyle(0xe0a050, 1); g.fillCircle(b.x, b.y - 46, 7); if (k > 0.05) bolt(hi, { x: b.x, y: b.y - 46 }, { x: b.x + Math.sin(t * 4 + i) * 9, y: b.y + 16 }, Math.floor(t * 15) + i, 1.6, 0xffd890, k, 6); });
    // Everybody can see whose legs are going.
    for (const e of v.everyone()) { const k = q[legs(e.id)]; if (k < 0.97) { hi.fillStyle(0x08080c, 0.85); hi.fillRoundedRect(e.x - 19, e.y + 27, 38, 7, 3); hi.fillStyle(k < 0.25 ? 0xff5a3a : 0x8ad0ff, 1); hi.fillRect(e.x - 17.5, e.y + 28.5, 35 * k, 4); } }
    if (q[1] + q[2] > 0.3) nudge(p, 'bridge');
  },
  onFx: (_k, [x, y]) => ({ ms: 600, paint: ({ hi }, k) => { for (let i = 0; i < 9; i++) { hi.fillStyle(0xd8a878, 0.6 * (1 - k)); hi.fillCircle(x + Math.cos(i * 0.7) * k * 80, y - 20 + Math.sin(i * 0.7) * k * 50, 9 + k * 10); } } }),
};

// ── 4. Two keys ──────────────────────────────────────────────────────

const DESKS: Pt[] = [{ x: 120, y: 336 }, { x: 1080, y: 306 }], HEART: Pt = { x: 600, y: 476 };
const TRACE: Pt[][] = [[HEART, { x: 540, y: 446 }, { x: 160, y: 446 }, { x: 120, y: 410 }, { x: 120, y: 316 }], [HEART, { x: 660, y: 476 }, { x: 1040, y: 476 }, { x: 1080, y: 436 }, { x: 1080, y: 286 }]];
const TRAVEL = 2.5, BEAT = 3.3, LATE = 0.42;
/** Five tumblers; four for somebody who has to run between the desks. */
const needs = (v: View): number => v.v[9];
const due = (v: View): boolean => Math.abs(v.v[1] - TRAVEL) < LATE;
/** v: [tumblers, where in the beat (s), what sort: 0 good 1 red, key one turned (s), key two, pulse one eaten, pulse two eaten, somebody only held it, has it noticed, how many it wants]. */
export const keys: Script = {
  name: 'two keys on one pulse',
  crew: 3,
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 0, 0, 0, 0, h.party === 1 ? 4 : 5); h.tally(0, needs(h)); },
  tick: (h) => {
    const v = h.v, hot = on(h, 'keys');
    for (const i of [3, 4]) v[i] = Math.max(0, v[i] - h.dt);
    if (!hot) { v[1] = 0; v[5] = v[6] = 0; return; }
    v[1] += h.dt;
    for (const i of [0, 1]) if (!v[5 + i] && v[1] < TRAVEL - 0.1) { const at = along(TRACE[i], v[1] / TRAVEL), k = h.husks.find((q) => Math.hypot(q.x - at.x, q.y - at.y) < 26); if (k) { v[5 + i] = 1; k.takeForeignDamage(k.maxHp * 0.35); h.fx('eaten', at.x, at.y); h.sfx('zap', 0.8); } }
    if (v[3] > 0 && v[4] > 0) {
      v[0] = Math.min(needs(h), v[0] + (v[7] ? 0.5 : 1)); v[3] = v[4] = v[7] = 0; v[5] = v[6] = 1; h.sfx('unlock', 0.9); h.shards(1); h.fx('turn', DESKS[0].x, DESKS[0].y); h.fx('turn', DESKS[1].x, DESKS[1].y); h.tally(Math.floor(v[0]), needs(h));
      if (v[0] >= needs(h) - 3 && v[0] >= 1 && !v[8]) { v[8] = 1; h.say('It has noticed. Some of them will come down RED now. Leave the red ones alone!'); h.summon(READER); h.summon(LINEMAN); }
      if (v[0] === needs(h) - 1) h.say('One more. Do not get clever.');
      if (v[0] >= needs(h)) { h.done(); return; }
    }
    if (v[1] > BEAT) { v[1] = 0; v[5] = v[6] = 0; if (h.party > 1) v[7] = 0; v[2] = v[8] && h.rnd() < 0.34 && !v[2] ? 1 : 0; h.sfx(v[2] ? 'ui-denied' : 'clock-tick', 0.8); }
    h.progress(v[0] / needs(h));
  },
  focus: (v, _w, see) => DESKS.forEach((d, i) => see(i, d.x, d.y, v.v[3 + i] > 0 ? 'Turned! Now the other one' : v.v[2] ? 'RED. Hands off!' : 'Turn the key when the pulse arrives', due(v) ? 1 : v.v[1] / TRAVEL, 66)),
  use: (h, i, p) => {
    const v = h.v; if (!on(h, 'keys') || v[3 + i] > 0) return;
    const good = due(h) && !v[5 + i];
    if (p.bot ? !good || v[2] === 1 : !p.tap && !(good && !v[2] && v[1] > TRAVEL + 0.2)) return;
    if (good && v[2] === 0) { v[3 + i] = h.party === 1 ? 15 : 0.95; if (!p.tap && !p.bot) v[7] = 1; h.sfx('gear-turn', 0.9); return; }
    // Too soon, too late, or red.
    h.hurt(p.id, v[2] ? 26 : 9); h.sfx('zap', 0.7); h.fx('miss', DESKS[i].x, DESKS[i].y); if (v[2] && due(h)) { v[0] = Math.max(0, v[0] - 0.5); h.tally(Math.floor(v[0]), needs(h)); }
  },
  jobs: (h, p) => {
    const v = h.v, sw = share(h, 'keys', 'lamps'), now = on(h, 'keys') && due(h) && !v[2] && v[1] > TRAVEL - 0.12;
    const d = DESKS.map((q, i): Job => ({ key: `key${i}`, ...q, work: now && !v[5 + i] && v[3 + i] <= 0, near: 22 }));
    if (h.party === 1) return sw.length ? sw : [d[v[3] > 0 ? 1 : v[4] > 0 ? 0 : dist(p, DESKS[0]) < dist(p, DESKS[1]) ? 0 : 1]];
    return [...sw, ...nearFirst(p, d)];
  },
  anchor: () => ({ x: 640, y: 500, r: 190 }),
  goal: (v) => (!on(v, 'keys') ? 'The keys have no power' : v.v[2] ? 'RED PULSE. Do not touch the keys' : (v.v[3] > 0) !== (v.v[4] > 0) ? 'One is turned. The other! The other!' : null),
  lights: (v) => [...DESKS.map((d) => ({ x: d.x, y: d.y - 20, r: 130 })), { x: HEART.x, y: HEART.y, r: 110 }, ...(on(v, 'keys') ? [0, 1].filter((i) => !v.v[5 + i]).map((i) => ({ ...along(TRACE[i], v.v[1] / TRAVEL), r: 100 })) : [])],
  paint: (p) => {
    const { g, hi, air, v, t, ring, arrow } = p, q = v.v, hot = on(v, 'keys'), red = !!q[2], c = red ? 0xff4a3a : 0x8affe0;
    TRACE.forEach((path, i) => {
      for (const [w, col, a] of [[22, 0x0a140e, 0.8], [16, 0x8a4a22, 1], [11, hot ? 0xd8823c : 0x9a5a30, 1], [2, 0xffd0a0, hot ? 0.8 : 0.3]] as const) { g.lineStyle(w, col, a); g.beginPath(); g.moveTo(path[0].x, path[0].y); for (const s of path) g.lineTo(s.x, s.y); g.strokePath(); }
      for (const s of path.slice(1, -1)) { g.fillStyle(0x8a4a22, 1); g.fillCircle(s.x, s.y, 13); g.fillStyle(0xd8d4cc, 1); g.fillCircle(s.x, s.y, 8); g.fillStyle(0x14100c, 1); g.fillCircle(s.x, s.y, 3.5); }
      if (hot && !q[5 + i] && q[1] < TRAVEL + 0.1) { const at = along(path, q[1] / TRAVEL); for (let n = 1; n < 7; n++) { const b = along(path, q[1] / TRAVEL - n * 0.022); hi.fillStyle(c, 0.4 - n * 0.05); hi.fillCircle(b.x, b.y, 13 - n); } hi.fillStyle(c, 1); hi.fillCircle(at.x, at.y, 11); hi.fillStyle(0xffffff, 1); hi.fillCircle(at.x, at.y, 5.5); air.fillStyle(c, 0.18); air.fillCircle(at.x, at.y, 34); for (let n = 0; n < 2; n++) bolt(hi, at, { x: at.x + Math.cos(t * 9 + n * 3) * 24, y: at.y + Math.sin(t * 9 + n * 3) * 24 }, Math.floor(t * 20) + n, 1.6, c, 0.9, 6); }
    });
    // The clock in the middle that sends them.
    g.fillStyle(0x040408, 0.5); g.fillEllipse(HEART.x, HEART.y + 30, 96, 22); g.fillStyle(0x0c0a10, 1); g.fillCircle(HEART.x, HEART.y, 38); g.fillStyle(0xb8823c, 1); g.fillCircle(HEART.x, HEART.y, 34); g.fillStyle(red && hot ? 0x5a1410 : 0x10241e, 1); g.fillCircle(HEART.x, HEART.y, 28);
    for (let n = 0; n < needs(v); n++) { const a = -Math.PI / 2 + (n / needs(v)) * 6.283; const got = q[0] >= n + 1; g.fillStyle(0x0c0a10, 1); g.fillCircle(HEART.x + Math.cos(a) * 20, HEART.y + Math.sin(a) * 20, 6.4); g.fillStyle(got ? 0x8affb0 : q[0] > n ? 0xffd070 : 0x3a4a44, 1); g.fillCircle(HEART.x + Math.cos(a) * 20, HEART.y + Math.sin(a) * 20, 4.6); }
    g.lineStyle(4, 0xffe0a0, 1); const ha = -Math.PI / 2 + (q[1] / BEAT) * 6.283; g.lineBetween(HEART.x, HEART.y, HEART.x + Math.cos(ha) * 13, HEART.y + Math.sin(ha) * 13); g.fillStyle(0xffe0a0, 1); g.fillCircle(HEART.x, HEART.y, 4);
    DESKS.forEach((d, i) => {
      const y = d.y - 48, turned = q[3 + i] > 0, soon = hot && !red && !q[5 + i] ? clamp01(q[1] / TRAVEL) : 0, ready = hot && due(v) && !red && !q[5 + i];
      g.fillStyle(0x040408, 0.5); g.fillEllipse(d.x, d.y - 8, 108, 22); g.fillStyle(0x0c0a10, 1); g.fillRoundedRect(d.x - 50, y - 34, 100, 72, 8); g.fillStyle(0x3a4452, 1); g.fillRoundedRect(d.x - 46, y - 30, 92, 64, 6); g.fillStyle(0x5a6878, 1); g.fillRect(d.x - 44, y - 29, 88, 4); g.fillStyle(0x1c222c, 1); g.fillRoundedRect(d.x - 40, y - 20, 42, 26, 3);
      for (let n = 0; n < 5; n++) { g.fillStyle(n / 5 < soon ? 0x8affe0 : 0x2a3a3a, 1); g.fillRect(d.x - 37 + n * 7.6, y + 1 - n * 3.6, 5.4, 3 + n * 3.6); } for (let n = 0; n < 6; n++) { g.fillStyle([0xe85a4a, 0xe8c04a, 0x5ac87a][n % 3], 0.5 + 0.5 * Math.sin(t * 3 + n * 2 + i)); g.fillCircle(d.x - 36 + n * 8, y + 16, 2.4); }
      const kx = d.x + 24, ky = y - 2; g.fillStyle(0x0c0a10, 1); g.fillCircle(kx, ky, 19); g.fillStyle(turned ? 0x8affb0 : ready ? 0xffffff : 0xb8823c, 1); g.fillCircle(kx, ky, 16); g.fillStyle(0x14181e, 1); g.fillCircle(kx, ky, 11); const ka = turned ? 0 : -Math.PI / 2; hi.lineStyle(9, 0x0c0a10, 1); hi.lineBetween(kx - Math.cos(ka) * 13, ky - Math.sin(ka) * 13, kx + Math.cos(ka) * 13, ky + Math.sin(ka) * 13); hi.lineStyle(5, 0xffd070, 1); hi.lineBetween(kx - Math.cos(ka) * 13, ky - Math.sin(ka) * 13, kx + Math.cos(ka) * 13, ky + Math.sin(ka) * 13);
      ring(d.x, d.y + 10, ready ? 42 : 34, turned ? 0x8affb0 : red && hot ? 0xff4a3a : ready ? 0xffffff : 0xffd070); if (hot && !red && !turned) arrow(d.x, y - 58 + Math.sin(t * 5) * 5, Math.PI / 2, ready ? 0xffffff : 0xffd070);
      if (red && hot) { hi.lineStyle(7, 0x0c0a10, 1); hi.strokeCircle(kx, ky - 46, 13); hi.lineStyle(4, 0xff4a3a, 1); hi.strokeCircle(kx, ky - 46, 13); hi.lineBetween(kx - 9, ky - 55, kx + 9, ky - 37); }
      if (v.v[3 + i] > 1) { hi.fillStyle(0x08080c, 0.9); hi.fillCircle(d.x - 62, y, 12); hi.fillStyle(0x8affb0, 1); hi.slice(d.x - 62, y, 9, -Math.PI / 2, -Math.PI / 2 + 6.28 * clamp01(q[3 + i] / 15)); hi.fillPath(); }
    });
    nudge(p, 'keys');
  },
  onFx: (kind, [x, y]) => ({ ms: kind === 'turn' ? 600 : 420, paint: ({ hi, air }, k) => { const c = kind === 'turn' ? 0x8affb0 : kind === 'miss' ? 0xff6a4a : 0xffc070; for (let i = 0; i < 5; i++) bolt(air, { x, y: y - 30 }, { x: x + Math.cos(i * 1.3) * 70 * k, y: y - 30 + Math.sin(i * 1.3) * 60 * k }, i + Math.floor(k * 6), 2.4 * (1 - k), c, 1 - k); hi.lineStyle(5 * (1 - k), c, 1 - k); hi.strokeCircle(x, y - 30, 16 + k * 60); } }),
};

// ── 5. Polarity ──────────────────────────────────────────────────────

const FIELD = { x0: 330, x1: 900, y0: 262, y1: 610 }, MAGS: Pt[] = [{ x: 262, y: 440 }, { x: 968, y: 440 }, { x: 600, y: 196 }, { x: 590, y: 676 }];
const PLATES: Pt[] = [{ x: 400, y: 556 }, { x: 832, y: 300 }, { x: 440, y: 320 }, { x: 800, y: 566 }], ALL = 4, GATE_X = 590, PUSH: Pt[] = [{ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: 0, y: 1 }];
const aim = (v: View): Pt => (v.v[4] < ALL ? PLATES[v.v[4]] : { x: GATE_X, y: 700 });
/** Which way is furthest off, once momentum has had its say: −1/0/1 each way. */
const want = (v: View): { x: number; y: number } => { const q = v.v, a = aim(v), dx = a.x - q[0] - q[2] * 0.55, dy = a.y - q[1] - q[3] * 0.55, ram = q[4] >= ALL; return { x: Math.abs(dx) < (ram ? 24 : 18) ? 0 : Math.sign(dx), y: ram ? (Math.abs(a.x - q[0]) > 40 ? (q[1] > 500 ? -1 : 0) : 1) : Math.abs(dy) < 18 ? 0 : Math.sign(dy) }; };
/** v: [iron x, y, vx, vy, plates done, resting on one 0–1, poles 1/−1, seconds to the next turn, whose go: 0 east–west, 1 north–south]. */
export const polarity: Script = {
  name: 'slide the iron with four magnets',
  crew: 2,
  begin: (h) => { h.v.push(600, 330, 0, 0, 0, 0, 1, 0, 0); h.tally(0, ALL + 1); },
  tick: (h) => {
    const v = h.v, l = live(h), w = want(h);
    if (l >= 0) { v[2] += PUSH[l].x * v[6] * 330 * h.dt; v[3] += PUSH[l].y * v[6] * 330 * h.dt; }
    const f = Math.exp(-h.dt * (l >= 0 ? 1.1 : 2.3)); v[2] *= f; v[3] *= f;
    v[0] += v[2] * h.dt; v[1] += v[3] * h.dt;
    const speed = Math.hypot(v[2], v[3]);
    for (const [i, a, b] of [[0, FIELD.x0, FIELD.x1], [1, FIELD.y0, FIELD.y1]] as const) if (v[i] < a || v[i] > b) {
      if (i === 1 && v[4] >= ALL && v[1] > b && Math.abs(v[0] - GATE_X) < 66 && v[3] > 95) { h.fx('ram', v[0], v[1] + 40); h.sfx('explosion-large', 0.9); h.sfx('clang', 1); h.tally(ALL + 1, ALL + 1); h.done(); return; }
      if (Math.abs(v[2 + i]) > 60) { h.sfx('clang', 0.7); h.fx('hit', v[0], v[1]); }
      v[i] = Math.max(a, Math.min(b, v[i])); v[2 + i] *= -0.35;
    }
    if (v[8] === 0 ? !w.x && w.y : !w.y && w.x) v[8] = v[8] ? 0 : 1;
    const beat = Math.floor(h.age * 3) !== Math.floor((h.age - h.dt) * 3);
    if (beat && speed > 60) { for (const k of h.husks) if (Math.hypot(k.x - v[0], k.y - v[1]) < 58) { k.takeForeignDamage(k.maxHp * 0.3); h.sfx('bone', 0.6); } for (const p of h.people) if (Math.hypot(p.x - v[0], p.y - v[1]) < 46 && speed > 100) { h.hurt(p.id, 14); h.shove(p.id, v[2] * 3, v[3] * 3); } }
    if (v[4] >= 1) {
      v[7] -= h.dt;
      if (v[7] <= 0) { v[7] = h.party <= 2 ? 20 : 13; if (v[4] > 0) { v[6] = -v[6]; h.sfx('magnet-pull', 1); h.fx('flip'); h.say(v[6] < 0 ? 'The Lodestone has turned over! Everything PUSHES now!' : 'It has turned back. They pull again.'); } }
    }
    if (v[4] < ALL) {
      const a = PLATES[v[4]]; v[5] = clamp01(v[5] + (dist({ x: v[0], y: v[1] }, a) < 46 && speed < 78 ? h.dt / 0.8 : -h.dt));
      if (v[5] >= 1) { v[5] = 0; v[4]++; h.tally(v[4], ALL + 1); h.sfx('unlock', 0.9); h.fx('seat', a.x, a.y); h.shards(1); if (v[4] === 1) v[7] = 5; h.summon(v[4] === 2 ? LINEMAN : null); h.summon(null); h.say(['', 'One contact made. Next plate!', 'Two. It is a very slow kind of dancing.', 'Three. One more, bottom right.', 'All four! The gate is live. Now line it up and RAM IT!'][v[4]]); }
    }
    h.progress((v[4] + v[5]) / (ALL + 1));
  },
  jobs: (h, p) => {
    const v = h.v, w = want(h), d = (h.def.data as unknown as { board: Pt[] }).board, turn = v[6], ew = w.x * turn < 0 ? 0 : 1, ns = w.y * turn < 0 ? 2 : 3;
    const free = (i: number): boolean => live(h) < 0 || live(h) === i;
    const a: Job = { key: 'ew', x: d[ew].x, y: d[ew].y, work: w.x !== 0 && v[8] === 0 && free(ew), near: 10 }, b: Job = { key: 'ns', x: d[ns].x, y: d[ns].y, work: w.y !== 0 && v[8] === 1 && free(ns), near: 10 };
    // The board nobody is standing at comes first, then the one whose go it is.
    const minded = (x: number): boolean => h.people.some((q) => q.id !== p.id && dist(q, { x, y: d[0].y }) < 110), score = (j: Job): number => (minded(j.key === 'ew' ? (d[0].x + d[1].x) / 2 : (d[2].x + d[3].x) / 2) ? 0 : 2) + (j.work ? 1 : 0);
    return h.party === 1 ? [v[8] ? b : a] : p.bot ? nearFirst(p, [a, b]).sort((m, n) => score(n) - score(m)) : [dist(p, d[0]) < dist(p, d[2]) ? a : b];
  },
  danger: (v, x, y) => Math.hypot(v.v[2], v.v[3]) > 70 && Math.hypot(x - v.v[0] - v.v[2] * 0.4, y - v.v[1] - v.v[3] * 0.4) < 62,
  anchor: () => ({ x: 620, y: 440, r: 200 }),
  goal: (v) => (v.v[4] >= ALL ? 'Line it up with the gate, then drive it SOUTH' : v.v[6] < 0 ? 'The poles have turned: magnets PUSH. Reach the plate' : null),
  paint: (p) => {
    const { g, hi, air, v, t, ring, arrow, bar } = p, q = v.v, l = live(v), x = q[0], y = q[1], a = aim(v), w = want(v), mine = Math.hypot(q[2], q[3]);
    MAGS.forEach((m, i) => {
      const lit = l === i, d = PUSH[i], ang = Math.atan2(-d.y, -d.x), pull = q[6] > 0, nx = -Math.sin(ang), ny = Math.cos(ang), P = (f: number, s: number): Pt => ({ x: m.x + Math.cos(ang) * f + nx * s, y: m.y + Math.sin(ang) * f + ny * s });
      g.fillStyle(0x040408, 0.45); g.fillEllipse(m.x, m.y + 26, 104, 30);
      // A horseshoe, feet towards the field.
      for (const [wd, off, cs] of [[26, 0, [0x0c0a10, 0x0c0a10]], [19, 0, pull ? [0xd8403a, 0x3a6ae0] : [0x3a6ae0, 0xd8403a]], [5, -5, [0xffb0a0, 0xb0c8ff]]] as const) for (const s of [0, 1]) { const o = s ? 1 : -1; g.lineStyle(wd, cs[s], 1); g.beginPath(); const e = P(26, o * (26 + off * 0.3)); g.moveTo(e.x, e.y); for (let n = 0; n <= 6; n++) { const b = (n / 6) * (Math.PI / 2), c = P(-6 - Math.sin(b) * 26, o * 26 * Math.cos(b)); g.lineTo(c.x, c.y); } g.strokePath(); }
      for (const o of [-26, 26]) { const e = P(28, o); g.fillStyle(0x0c0a10, 1); g.fillCircle(e.x, e.y, 14); g.fillStyle(0xc8ccd4, 1); g.fillCircle(e.x, e.y, 11); if (lit) bolt(air, e, P(46 + Math.sin(t * 30) * 8, o * 0.4), Math.floor(t * 18) + o, 2, 0xffd890, 0.9, 6); }
      if (lit) for (let n = 0; n < 7; n++) for (const o of [-1, 0, 1]) { const u = (t * 1.1 + n / 7) % 1, f = pull ? 1 - u : u, e = P(50 + f * 250, o * (26 + f * 70)); air.fillStyle(pull ? 0xffd890 : 0x9ad0ff, 0.55 * Math.sin(u * Math.PI)); air.fillTriangle(e.x + Math.cos(ang) * (pull ? -11 : 11), e.y + Math.sin(ang) * (pull ? -11 : 11), e.x + nx * 6, e.y + ny * 6, e.x - nx * 6, e.y - ny * 6); }
    });
    PLATES.forEach((c, i) => { const done = i < q[4], now = i === q[4]; g.fillStyle(0x0c0a10, 1); g.fillEllipse(c.x, c.y, 104, 70); g.fillStyle(done ? 0x2a6a4a : 0x7a4a28, 1); g.fillEllipse(c.x, c.y, 96, 62); g.fillStyle(done ? 0x3a8a5e : now ? 0xe09a54 : 0xa86a3a, 1); g.fillEllipse(c.x, c.y - 2, 80, 49); g.lineStyle(3, done ? 0x8affb0 : 0x5a3418, 1); g.strokeEllipse(c.x, c.y - 2, 58, 34); for (let n = 0; n < 8; n++) { const b = n * 0.785; g.fillStyle(done ? 0x8affb0 : 0xffd8a0, 1); g.fillCircle(c.x + Math.cos(b) * 43, c.y + Math.sin(b) * 27, 2.6); } if (now) { ring(c.x, c.y, 60, 0xffd070); arrow(c.x, c.y - 66 + Math.sin(t * 5) * 6, Math.PI / 2, 0xffd070); if (q[5] > 0) bar(c.x, c.y + 44, 70, q[5], 0x8affb0); } });
    if (q[4] >= ALL) { for (let n = 0; n < 3; n++) arrow(GATE_X, 540 + n * 34 + Math.sin(t * 6) * 6, Math.PI / 2, 0xff9a4a); ring(GATE_X, 634, 62, 0xff9a4a); }
    // Four tons of it, hanging a foot off the ground.
    const hov = Math.sin(t * 2.2) * 4 - (l >= 0 ? 6 : 0), by = y - 26 + hov, tilt = q[2] * 0.03; g.fillStyle(0x040408, 0.5); g.fillEllipse(x, y + 16, 100, 34); if (l >= 0) for (let n = 0; n < 5; n++) { const u = (t * 1.6 + n / 5) % 1; g.fillStyle(0xb8c0d0, 0.6 * (1 - u)); g.fillCircle(x + Math.sin(n * 7) * 34, y + 14 - u * 26, 2.4); }
    const body = [[-44, -20], [-18, -37], [20, -35], [46, -14], [42, 18], [14, 33], [-24, 31], [-47, 10]].map(([dx, dy]) => ({ x: x + dx + tilt * dy * 0.12, y: by + dy }));
    const poly = (s: number, c: number, ox = 0, oy = 0): void => { hi.fillStyle(c, 1); hi.beginPath(); body.forEach((b, i) => { const px = x + (b.x - x) * s + ox, py = by + (b.y - by) * s + oy; if (i) hi.lineTo(px, py); else hi.moveTo(px, py); }); hi.closePath(); hi.fillPath(); };
    poly(1.1, 0x0a0a10); poly(1, 0x464e5e); poly(0.8, 0x5e687c, -3, -6); poly(0.5, 0x7e8aa0, -8, -11); hi.fillStyle(0xb8c4d8, 0.9); hi.fillEllipse(x - 18, by - 20, 20, 7); for (const [dx, dy, r] of [[18, 8, 6], [-12, 14, 5], [26, -12, 4], [2, -2, 4]]) { hi.fillStyle(0x323a48, 1); hi.fillCircle(x + dx, by + dy, r); hi.fillStyle(0x222834, 1); hi.fillCircle(x + dx - 1, by + dy - 1, r * 0.6); } for (let n = 0; n < 9; n++) { const b = n * 0.7 + 0.2; hi.lineStyle(1.8, 0x9aa4b8, 0.8); hi.lineBetween(x + Math.cos(b) * 44, by + Math.sin(b) * 33, x + Math.cos(b) * (52 + Math.sin(t * 8 + n) * 2), by + Math.sin(b) * 40); }
    hi.lineStyle(3, 0xf0c050, 1); hi.lineBetween(x - 30, by + 21, x + 32, by + 23); // A line to say which way it wants to go.
    if (mine > 20) { air.lineStyle(3, 0xffffff, 0.3); for (const o of [-22, 0, 22]) air.lineBetween(x - q[2] * 0.12 - q[3] * o * 0.002, by - q[3] * 0.12 + o * 0.5, x - q[2] * 0.4, by - q[3] * 0.4 + o * 0.5); }
    if (w.x) arrow(x + w.x * 74, by, w.x > 0 ? 0 : Math.PI, q[8] === 0 ? 0xffd070 : 0x7a7060, q[8] === 0 ? 0.95 : 0.4); if (w.y) arrow(x, by + w.y * 66, w.y > 0 ? Math.PI / 2 : -Math.PI / 2, q[8] === 1 ? 0xffd070 : 0x7a7060, q[8] === 1 ? 0.95 : 0.4);
    void a;
    // Which switch does that, today.
    const board = (v.def.data as unknown as { board: Pt[] }).board; for (const [on1, i] of [[w.x && q[8] === 0, w.x * q[6] < 0 ? 0 : 1], [w.y && q[8] === 1, w.y * q[6] < 0 ? 2 : 3]] as const) if (on1) { ring(board[i].x, board[i].y + 4, 30, 0xffd070); arrow(board[i].x, board[i].y - 112 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070); }
    if (q[4] >= 1 && q[7] < 3 && q[7] > 0) { air.lineStyle(6, q[6] > 0 ? 0x5a8aff : 0xff6a5a, 0.4 + 0.4 * Math.sin(t * 14)); air.strokeCircle(x, by, 74 + (3 - q[7]) * 12); }
  },
  onFx: (kind, [x, y]) => kind === 'flip'
    ? { ms: 900, paint: ({ air }, k) => { for (let i = 0; i < 4; i++) { const r = ((k + i * 0.25) % 1) * 700; air.lineStyle(8 * (1 - k), i % 2 ? 0xff6a5a : 0x5a8aff, 0.6 * (1 - k)); air.strokeEllipse(615, 440, r * 1.5, r); } } }
    : { ms: kind === 'ram' ? 900 : 480, paint: ({ hi, air }, k) => { const n = kind === 'ram' ? 26 : 10, R = kind === 'ram' ? 190 : 70; for (let i = 0; i < n; i++) { const a = i * 2.4, d = k * R * (0.4 + (i % 5) / 6); hi.fillStyle([0xffd070, 0xffffff, 0x9aa4b8][i % 3], 1 - k); hi.fillRect(x + Math.cos(a) * d - 4, y + Math.sin(a) * d * 0.7 + k * k * 60, 8 * (1 - k) + 2, 6 * (1 - k) + 1); } air.lineStyle(7 * (1 - k), 0xffd070, 1 - k); air.strokeCircle(x, y, 20 + k * R); } },
};
