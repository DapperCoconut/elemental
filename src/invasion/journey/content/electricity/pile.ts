import { mixC, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, isleHusk, toSegment, type Job, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_DELIVERED, T_GROUND, type Pt } from '../../JourneyTypes';
import { spray } from '../kit';
import { bolt, nudge, on, share, toSwitch } from './grid';

const LINEMAN = isleHusk('electricity', 'lineman'), EARTHED = isleHusk('electricity', 'earthed'), READER = isleHusk('electricity', 'reader'), KEEPER = isleHusk('electricity', 'keeper');

// ── 6. The rods ──────────────────────────────────────────────────────

const RODS: Pt[] = [{ x: 520, y: 250 }, { x: 680, y: 250 }, { x: 840, y: 250 }, { x: 520, y: 412 }, { x: 680, y: 412 }, { x: 840, y: 412 }];
/** Halfway, rods start to rise in pairs: shove one down and the other comes up, unless somebody is on it too. */
const TWIN = [5, 4, 3, 2, 1, 0];
/** v: [shutdown 0–1, six rods' heat 0–1, are they paired, six hands (s)]. */
export const rods: Script = {
  name: 'push down whatever is glowing',
  crew: 2,
  begin: (h) => { h.v.push(0, 0.35, 0, 0.1, 0, 0.5, 0, 0, 0, 0, 0, 0, 0, 0); },
  tick: (h) => {
    const v = h.v, pumps = on(h, 'pumps') ? 0.42 : 1, alone = h.party === 1;
    let worst = 0;
    for (let i = 0; i < 6; i++) {
      const q = 1 + i; v[8 + i] = Math.max(0, v[8 + i] - h.dt);
      if (v[8 + i] <= 0) v[q] += (h.dt / 15) * pumps * (alone ? 0.42 : 1) * (0.35 + 1.25 * Math.max(0, Math.sin(h.age * 0.33 + i * 2.1))) * (1 + v[0] * 0.5);
      if (v[q] >= 1) {
        v[q] = 0.45; v[0] = Math.max(0, v[0] - 0.09); h.fx('scald', RODS[i].x, RODS[i].y); h.sfx('geyser', 1);
        for (const p of h.people) { const d = dist(p, RODS[i]); if (d < 96) { h.hurt(p.id, 34); h.shove(p.id, ((p.x - RODS[i].x) / (d || 1)) * 620, ((p.y - RODS[i].y) / (d || 1)) * 620); } }
        h.smite(RODS[i].x, RODS[i].y, 96, 90); h.say('A rod has blown its seal! Keep them DOWN!');
      }
      worst = Math.max(worst, v[q]);
    }
    const was = v[0]; if (worst < 0.8) v[0] = Math.min(1, v[0] + h.dt / 38);
    if (was < 0.5 && v[0] >= 0.5 && !v[7]) { v[7] = 1; h.sfx('error-popup', 1); h.say('They are linked now, corner to corner! Push one and its twin comes up. One each, TOGETHER!'); h.summon(LINEMAN); h.summon(EARTHED); h.shards(1); }
    if (was < 0.85 && v[0] >= 0.85) h.say('Dial is nearly on the green. Last push!');
    h.progress(v[0]); if (v[0] >= 1) { h.sfx('robot-power', 0.9); h.done(); }
  },
  focus: (v, _w, see) => RODS.forEach((r, i) => see(i, r.x, r.y, v.v[1 + i] > 0.6 ? 'Push it DOWN' : 'Push the rod down', 1 - v.v[1 + i], 62)),
  use: (h, i, p) => {
    const v = h.v, d = (h.dt / 1.7) * p.rate, twin = TWIN[i]; v[8 + i] = 0.3; v[1 + i] = Math.max(0, v[1 + i] - d);
    if (v[7] && v[8 + twin] <= 0) v[1 + twin] = Math.min(0.97, v[1 + twin] + d * (h.party === 1 ? 0.12 : 0.42));
    if (h.rnd() < h.dt * 2.2) h.sfx('stone-slam', 0.3);
  },
  jobs: (h, p) => {
    const v = h.v, here = RODS.findIndex((r) => dist(r, p) < 60), out: Job[] = [];
    if (here >= 0 && v[1 + here] > 0.12 && !(v[1 + here] < 0.5 && Math.max(...v.slice(1, 7)) > 0.72)) out.push({ key: `rod${here}`, ...RODS[here], work: true, near: 24 });
    const hot = RODS.map((r, i) => ({ r, i, k: v[1 + i] })).filter((q) => q.i !== here).sort((a, b) => b.k - a.k);
    const sw = share(h, 'pumps', 'fence'); if (hot[0].k < 0.7) out.push(...sw);
    // Whoever is on a twin wants company.
    if (v[7]) for (const q of hot) if (v[8 + TWIN[q.i]] > 0 && q.k > 0.2) out.push({ key: `rod${q.i}`, ...q.r, work: true, near: 24 });
    for (const q of hot) if (q.k > 0.38) out.push({ key: `rod${q.i}`, ...q.r, work: true, near: 24 });
    out.push(...sw); return out;
  },
  anchor: () => ({ x: 690, y: 340, r: 190 }),
  goal: (v) => { const m = Math.max(...v.v.slice(1, 7)); return m > 0.8 ? 'One of them is about to blow. PUSH IT DOWN' : v.v[7] ? 'They are paired. Push both of a pair together' : null; },
  paint: (p) => {
    const { g, hi, air, v, t, ring, arrow } = p, q = v.v;
    // The pile's lid: a slab with a pipe to every rod.
    g.fillStyle(0x0a0a10, 1); g.fillRoundedRect(446, 186, 468, 292, 22); g.fillStyle(0x3a404a, 1); g.fillRoundedRect(451, 191, 458, 282, 19); g.fillStyle(0x4c5462, 1); g.fillRoundedRect(451, 191, 458, 9, 5); for (let x = 470; x < 900; x += 36) for (const y of [201, 462]) { g.fillStyle(0x1e222a, 1); g.fillCircle(x, y, 4); g.fillStyle(0x8a94a4, 1); g.fillCircle(x - 1, y - 1, 2); }
    for (let i = 0; i < 12; i++) { g.fillStyle(i % 2 ? 0x14120c : 0xe8b02a, 1); g.fillRect(458 + i * 37, 328, 37, 7); }
    const pumps = on(v, 'pumps'); for (const [a, b] of [[0, 1], [1, 2], [3, 4], [4, 5], [1, 4]]) { const s = RODS[a], e = RODS[b]; g.lineStyle(15, 0x0a0a10, 1); g.lineBetween(s.x, s.y, e.x, e.y); g.lineStyle(10, pumps ? 0x3a7a8a : 0x4a4e58, 1); g.lineBetween(s.x, s.y, e.x, e.y); if (pumps) for (let n = 0; n < 4; n++) { const u = (t * 0.7 + n / 4) % 1; g.fillStyle(0xa0f0ff, 0.9); g.fillEllipse(s.x + (e.x - s.x) * u, s.y + (e.y - s.y) * u, 10, 6); } }
    if (q[7]) for (const [a, b] of [[0, 5], [1, 4], [2, 3]]) { const s = RODS[a], e = RODS[b], hot = Math.max(q[1 + a], q[1 + b]); for (let n = 0; n < 16; n++) { const u = (n / 16 + t * 0.08) % 1; g.fillStyle([0xff8ad0, 0xffe08a, 0x8ad0ff][a], 0.35 + hot * 0.6); g.fillCircle(s.x + (e.x - s.x) * u, s.y + (e.y - s.y) * u, 3.4); } }
    RODS.forEach((r, i) => {
      const k = clamp01(q[1 + i]), up = 14 + k * 66, c = k < 0.5 ? mixC(0x6a8a9a, 0xffb84a, k * 2) : mixC(0xffb84a, 0xff3a2a, k * 2 - 1), sh = k > 0.8 ? Math.sin(t * 60 + i) * 2.2 : 0, pair = [0xff8ad0, 0xffe08a, 0x8ad0ff][Math.min(i, TWIN[i])];
      g.fillStyle(0x0a0a10, 1); g.fillEllipse(r.x, r.y + 6, 74, 40); g.fillStyle(q[7] ? mixC(pair, 0x2a2e38, 0.35) : 0x6a7484, 1); g.fillEllipse(r.x, r.y + 5, 66, 34); g.fillStyle(0x14161c, 1); g.fillEllipse(r.x, r.y + 4, 42, 20); if (k > 0.3) { g.fillStyle(c, 0.25 + k * 0.4); g.fillEllipse(r.x, r.y + 4, 40, 18); }
      const x = r.x + sh, top = r.y - up; hi.fillStyle(0x0a0a10, 1); hi.fillRoundedRect(x - 14, top - 3, 28, up + 9, 6); hi.fillStyle(c, 1); hi.fillRoundedRect(x - 11, top, 22, up + 3, 4); hi.fillStyle(0xffffff, 0.4); hi.fillRect(x - 8, top + 3, 4, up - 4); for (let y = top + 16; y < r.y; y += 13) { hi.fillStyle(0x0a0a10, 0.55); hi.fillRect(x - 11, y, 22, 3); }
      hi.fillStyle(0x0a0a10, 1); hi.fillRoundedRect(x - 24, top - 11, 48, 13, 5); hi.fillStyle(q[8 + i] > 0 ? 0xffffff : 0xb8823c, 1); hi.fillRoundedRect(x - 21, top - 9, 42, 8, 4);
      if (k > 0.55) { for (let n = 4; n > 0; n--) { air.fillStyle(c, 0.05 + k * 0.03); air.fillCircle(x, top + up / 2, n * 15); } for (let n = 0; n < 4; n++) { const u = (t * 1.1 + n / 4) % 1; air.fillStyle(0xe8f0f0, 0.4 * (1 - u) * k); air.fillCircle(x + Math.sin(n * 5 + t * 2) * 14, top - u * 46, 6 + u * 13); } }
      if (k > 0.5 && !v.st.dn) { ring(r.x, r.y + 6, k > 0.8 ? 46 : 38, k > 0.8 ? 0xff4a3a : 0xffd070); arrow(r.x, top - 38 + Math.sin(t * (5 + k * 6)) * 5, Math.PI / 2, k > 0.8 ? 0xff4a3a : 0xffd070); }
    });
    // The shutdown dial.
    const gx = 640, gy = 158; g.fillStyle(0x0a0a10, 1); g.fillCircle(gx + 40, gy, 34); g.fillStyle(0xb8823c, 1); g.fillCircle(gx + 40, gy, 31); g.fillStyle(0xf0ead8, 1); g.fillCircle(gx + 40, gy, 26); g.lineStyle(6, 0xd03a2a, 1); g.beginPath(); g.arc(gx + 40, gy, 21, Math.PI * 0.85, Math.PI * 1.5); g.strokePath(); g.lineStyle(6, 0x3ab86a, 1); g.beginPath(); g.arc(gx + 40, gy, 21, Math.PI * 1.75, Math.PI * 2.15); g.strokePath(); const a = Math.PI * (0.85 + 1.25 * q[0]); g.lineStyle(4, 0x1a1418, 1); g.lineBetween(gx + 40, gy, gx + 40 + Math.cos(a) * 22, gy + Math.sin(a) * 22); g.fillStyle(0x1a1418, 1); g.fillCircle(gx + 40, gy, 4.5);
    nudge(p, 'pumps');
  },
  onFx: (_k, [x, y]) => ({ ms: 760, paint: ({ hi, air }, k) => { spray(hi, x, y, k, 120, 16, 0xffe0c0); for (let i = 0; i < 9; i++) { air.fillStyle(0xf0f4f4, 0.5 * (1 - k)); air.fillCircle(x + Math.cos(i * 0.7) * k * 86, y - 20 + Math.sin(i * 0.7) * k * 64 - k * 40, 14 + k * 26); } } }),
};

// ── 7. Hot potato ────────────────────────────────────────────────────

const OVEN: Pt = { x: 150, y: 428 }, POOL: Pt = { x: 890, y: 404 }, BOXES: Pt[] = [{ x: 404, y: 428 }, { x: 690, y: 414 }];
export const SHIELD = { x: 476, y0: 384, y1: 472, w: 24 };
const CORES = 5;
/** Two in, and that end of the pool is boiling. The rest go in off the south side. */
const BANK: Pt = { x: 1010, y: 528 };
const edge = (v: View): Pt => (v.v[0] >= 2 ? BANK : POOL);
const skin = (id: number): number => 4 + (id < 10 ? id : id - 6);
const holder = (v: View): number => { const q = v.th[0]; return q && q[2] === T_CARRIED ? Math.floor(q[3] / 1000) : -1; };
/** The shutter hears the core coming, and only opens for it with power. */
const shut = (v: View): boolean => { const q = v.th[0]; return !!q && q[0] > 270 && q[0] < SHIELD.x + 4 && !on(v, 'shutter'); };
const boxed = (v: View): number => { const q = v.th[0]; return q && q[2] === T_GROUND ? BOXES.findIndex((b) => Math.hypot(b.x - q[0], b.y - q[1]) < 12) : -1; };
/** v: [drowned, how hot in these hands 0–1, on the bare floor (s), seconds to the next one, then everybody's hands (s till they can hold it again)]. */
export const potato: Script = {
  name: 'hot potato with a reactor core',
  crew: 3,
  begin: (h) => { h.v.push(0, 0, 0, 0, ...new Array<number>(8).fill(0)); h.th.push([OVEN.x, OVEN.y, T_GROUND, 0]); h.tally(0, CORES); },
  tick: (h) => {
    const v = h.v, q = h.th[0], who = holder(h), alone = h.party === 1;
    for (let i = 4; i < 12; i++) v[i] = Math.max(0, v[i] - h.dt);
    if (v[3] > 0) { v[3] -= h.dt; if (v[3] <= 0) { h.th[0] = [OVEN.x, OVEN.y, T_GROUND, 0]; h.fx('birth', OVEN.x, OVEN.y); h.sfx('flame-burst', 0.8); } return; }
    if (who >= 0) {
      v[2] = 0; const was = v[1]; v[1] += (h.dt / (alone ? 13 : h.party === 2 ? 8 : 5.2)) * (1 + v[0] * 0.12);
      if (Math.floor(v[1] * 9) !== Math.floor(was * 9)) { h.hurt(who, (alone ? 0.6 : 1) * (3 + v[1] * v[1] * 20)); h.sfx('sizzle', 0.3 + v[1] * 0.5); }
      if (v[1] >= 1) { h.hurt(who, 30); h.drop(0); v[skin(who)] = 4; v[1] = 0; h.fx('spill', q[0], q[1]); h.say('Dropped it! Get it up before it goes through the floor!'); }
      else if (dist({ x: q[0], y: q[1] }, edge(h)) < 56) {
        const to = edge(h), south = v[0] >= 2, wx = south ? to.x : to.x + 76, wy = south ? to.y - 70 : to.y; v[0]++; h.th[0] = [wx, wy, T_DELIVERED, 0]; v[1] = 0; v[3] = 3; h.fx('plunge', wx, wy); h.sfx('splash', 1); h.sfx('sizzle', 1); h.shards(1); h.tally(v[0], CORES); h.progress(v[0] / CORES);
        if (v[0] >= CORES) { h.done(); return; }
        h.say(v[0] === 1 ? 'One drowned. They get warmer, further back in the oven.' : v[0] === 2 ? 'This end is BOILING! Take the rest round to the south side!' : v[0] === 3 ? 'Three. I can see my own bones. They look tired.' : 'Last one. It is humming. I do not like that it is humming.'); h.summon(v[0] === 1 ? LINEMAN : READER); h.summon(EARTHED);
      }
    } else {
      v[1] = Math.max(0, v[1] - h.dt / 2);
      if (boxed(h) < 0 && dist({ x: q[0], y: q[1] }, OVEN) > 40) { v[2] += h.dt; if (v[2] > 7.5) { v[2] = 0; v[3] = 1.2; h.fx('sink', q[0], q[1]); h.sfx('inferno', 0.8); h.th[0] = [q[0], q[1], T_DELIVERED, 0]; h.say('Gone. Straight through. The oven will spit out another, it always does.'); } }
    }
  },
  focus: (v, who, see) => {
    const q = v.th[0], by = holder(v); if (!q || q[2] === T_DELIVERED) return;
    if (by === who) { BOXES.forEach((b, i) => see(10 + i, b.x, b.y, 'Set it in the lead box', 0, 60)); return; }
    const sore = v.v[skin(who)] > 0;
    see(by >= 0 ? 1 : 0, q[0], q[1], sore ? 'Your hands are still smoking' : by >= 0 ? 'TAKE IT OFF THEM' : 'Pick up the core', by >= 0 ? v.v[1] : 0, by >= 0 ? 78 : 58);
  },
  use: (h, k, p) => {
    const v = h.v; if (k >= 10) { if (p.tap || p.bot) { h.drop(0); h.th[0][0] = BOXES[k - 10].x; h.th[0][1] = BOXES[k - 10].y; v[skin(p.id)] = h.party === 1 ? 1.2 : 2; v[1] = 0; h.sfx('clang', 0.7); } return; }
    if (v[skin(p.id)] > 0 || (k === 1 && !p.tap && !p.bot) || (k === 1 && p.bot && v[1] < 0.45)) return;
    if (k === 1) { v[skin(holder(h))] = 3.5; v[1] = 0; h.sfx('whoosh', 0.7); h.fx('pass', p.x, p.y); }
    h.take(0, p.id);
  },
  jobs: (h, p) => {
    const v = h.v, q = h.th[0], who = holder(h), at = { x: q[0], y: q[1] }, out: Job[] = [];
    if (who === p.id) { if (shut(h)) return [{ key: 'carry', x: BOXES[0].x + 22, y: BOXES[0].y, near: 8 }]; return [{ key: 'carry', ...(q[0] < SHIELD.x + 40 ? { x: SHIELD.x + 60, y: 428 } : edge(h)), near: 8 }]; }
    const sw = q[0] < SHIELD.x + 30 && v[3] <= 0 ? toSwitch(h, 'shutter') : toSwitch(h, 'lamps');
    if (h.party === 1) { out.push(...(q[0] < SHIELD.x ? sw : [])); }
    if (who < 0 && v[3] <= 0) out.push({ key: 'core', ...at, work: v[skin(p.id)] <= 0, near: 22 });
    if (h.party > 1) out.push(...sw);
    if (who >= 0) { const dx = q[0] < SHIELD.x + 40 ? 1 : (edge(h).x - at.x) / (dist(edge(h), at) || 1), dy = q[0] < SHIELD.x + 40 ? 0 : (edge(h).y - at.y) / (dist(edge(h), at) || 1); out.push({ key: 'relay', x: Math.min(at.x + 44 * dx, edge(h).x + 10), y: at.y + 44 * dy + (v[0] >= 2 ? 10 : 26), work: v[1] > 0.5 && v[skin(p.id)] <= 0, near: 14 }); }
    else out.push({ key: 'wait', x: q[2] === T_DELIVERED ? OVEN.x + 60 : at.x + 60, y: OVEN.y, near: 30 });
    return out;
  },
  walls: (v) => (shut(v) ? [{ x: SHIELD.x, y: SHIELD.y0, w: SHIELD.w, h: SHIELD.y1 - SHIELD.y0 }] : []),
  speed: (v, who) => (who >= 0 && holder(v) === who ? 0.46 : 1),
  anchor: (h) => ({ x: Math.max(300, h.th[0]?.[0] ?? 400), y: 430, r: 160 }),
  lights: (v) => { const q = v.th[0]; return [...(q && q[2] !== T_DELIVERED ? [{ x: q[0], y: q[1], r: 190 }] : []), { x: 1010, y: 400, r: 170 }, { x: OVEN.x - 40, y: OVEN.y, r: 130 }, ...BOXES.map((b) => ({ ...b, r: 80 }))]; },
  goal: (v) => { const by = holder(v); return by === v.mySlot ? (v.v[1] > 0.5 ? 'HAND IT ON! Get somebody to take it!' : v.v[0] >= 2 ? 'Round to the south side of the pool' : 'Run it to the pool') : by >= 0 && v.v[1] > 0.45 ? 'Take the core off them!' : v.v[2] > 0 ? 'It is melting through the floor. Get it up!' : shut(v) ? 'The shutter has no power' : null; },
  paint: (p) => {
    const { g, hi, air, v, t, ring, arrow, bar } = p, q = v.th[0], who = holder(v), hot = v.v[1], open = on(v, 'shutter'), S = SHIELD;
    // The oven they come out of.
    g.fillStyle(0x040408, 0.5); g.fillEllipse(96, 470, 150, 34); g.fillStyle(0x0a0a10, 1); g.fillRoundedRect(36, 338, 112, 132, 12); g.fillStyle(0x5a5e66, 1); g.fillRoundedRect(41, 343, 102, 122, 9); g.fillStyle(0x7a808a, 1); g.fillRoundedRect(41, 343, 102, 12, 6); g.fillStyle(0x14181a, 1); g.fillCircle(94, 410, 37); g.fillStyle(0x2a6a2a, 1); g.fillCircle(94, 410, 31); g.fillStyle(0x7aff5a, 0.6 + 0.3 * Math.sin(t * 5)); g.fillCircle(94, 410, 24); g.fillStyle(0xe8ffd0, 0.9); g.fillCircle(94, 410, 12); for (let i = 0; i < 6; i++) { g.fillStyle(0x0a0a10, 1); g.fillRect(72 + i * 9, 376, 3.4, 68); }
    for (let i = 0; i < 3; i++) { const u = (t * 0.5 + i / 3) % 1; air.fillStyle(0x9aff7a, 0.22 * (1 - u)); air.fillCircle(92 + Math.sin(i * 4 + t) * 12, 340 - u * 60, 9 + u * 16); }
    // A lead wall right across the street, with one way through.
    for (const [y0, y1] of [[76, S.y0], [S.y1, 740]]) { g.fillStyle(0x040408, 0.5); g.fillRect(S.x - 4, y0, S.w + 18, y1 - y0 + 6); g.fillStyle(0x0c0c12, 1); g.fillRect(S.x - 4, y0, S.w + 8, y1 - y0); g.fillStyle(0x5c6270, 1); g.fillRect(S.x, y0, S.w, y1 - y0); g.fillStyle(0x7e8696, 1); g.fillRect(S.x, y0, 6, y1 - y0); for (let y = y0 + 22; y < y1 - 6; y += 38) { g.fillStyle(0x3a3e4a, 1); g.fillRect(S.x, y, S.w, 3); for (const x of [S.x + 6, S.x + 18]) { g.fillStyle(0xaab2c0, 1); g.fillCircle(x, y - 8, 2.2); } } }
    for (const y of [S.y0, S.y1]) { g.fillStyle(0x0c0c12, 1); g.fillRoundedRect(S.x - 12, y - 14, S.w + 24, 28, 5); for (let i = 0; i < 4; i++) { g.fillStyle(i % 2 ? 0x14120c : 0xe8b02a, 1); g.fillRect(S.x - 9 + i * 10.5, y - 11, 10.5, 22); } }
    const lift = open || !shut(v) ? 1 : 0, sy = S.y0 - 6; for (let i = 0; i < 6; i++) { const y = sy + (i + (lift ? 0 : 1)) * (lift ? 2.4 : 14); hi.fillStyle(0x0c0c12, 1); hi.fillRect(S.x - 2, y, S.w + 4, 13); hi.fillStyle(0x8a93a4, 1); hi.fillRect(S.x, y + 1.5, S.w, 9); hi.fillStyle(0xc8d0dc, 1); hi.fillRect(S.x, y + 1.5, S.w, 2); }
    hi.fillStyle(0x0c0c12, 1); hi.fillCircle(S.x + 12, S.y0 - 30, 10); hi.fillStyle(open ? 0x8affb0 : 0xff4a3a, 1); hi.fillCircle(S.x + 12, S.y0 - 30, 7);
    BOXES.forEach((b) => { g.fillStyle(0x040408, 0.5); g.fillEllipse(b.x, b.y + 20, 64, 18); g.fillStyle(0x0c0c12, 1); g.fillRoundedRect(b.x - 27, b.y - 15, 54, 36, 5); g.fillStyle(0x6a7282, 1); g.fillRoundedRect(b.x - 24, b.y - 12, 48, 30, 4); g.fillStyle(0x24262e, 1); g.fillEllipse(b.x, b.y - 6, 38, 14); g.fillStyle(0xe8b02a, 1); g.fillCircle(b.x, b.y + 9, 6); g.fillStyle(0x14120c, 1); for (let i = 0; i < 3; i++) { const a = i * 2.094 - 1.57; g.slice(b.x, b.y + 9, 5, a - 0.45, a + 0.45); g.fillPath(); } if (who === v.mySlot && hot > 0.35) ring(b.x, b.y, 34, 0x8ad0ff); });
    // The pool's edge, and the ones already in it.
    const E = edge(v), south = v.v[0] >= 2; if (south) for (let i = 0; i < 9; i++) { const u = (t * 1.3 + i / 9) % 1, x = 960 + ((i * 53) % 200), y = 300 + ((i * 71) % 170); g.lineStyle(2, 0xe8fff0, 0.8 * (1 - u)); g.strokeCircle(x, y - u * 16, 4 + u * 11); air.fillStyle(0xf0f8f4, 0.16 * (1 - u)); air.fillCircle(x + Math.sin(i) * 10, y - u * 70, 14 + u * 24); }
    ring(E.x, E.y, 46, who >= 0 ? 0x8affb0 : 0x4a8a7a); if (who >= 0) arrow(E.x + (south ? 0 : 6), E.y - 60 + Math.sin(t * 5) * 5, south ? -Math.PI / 2 : 0, 0x8affb0); for (let i = 0; i < v.v[0]; i++) { const x = 976 + i * 46, y = 390 + Math.sin(i * 3) * 44; g.fillStyle(0x7aff5a, 0.16 + 0.06 * Math.sin(t * 2 + i)); g.fillCircle(x, y, 32); g.fillStyle(0xb8ff90, 0.6); g.fillCircle(x, y, 9); for (let n = 0; n < 2; n++) { const u = (t * 0.8 + n / 2 + i * 0.3) % 1; g.lineStyle(1.6, 0xd8ffe8, 1 - u); g.strokeCircle(x + Math.sin(n * 5) * 8, y - u * 40, 3 + u * 3); } }
    if (q && q[2] !== T_DELIVERED) {
      const held = who >= 0, x = q[0], y = q[1] - (held ? 44 : boxed(v) >= 0 ? 10 : 6), k = held ? hot : 0.25; core(held ? hi : g, x, y, t, k); for (let n = 4; n > 0; n--) { air.fillStyle(mixC(0x7aff5a, 0xff5a2a, k), 0.05 + k * 0.03); air.fillCircle(x, y, n * 17 + Math.sin(t * 8) * 3); }
      if (held) { // A clock made of heat, round whoever has it.
        air.lineStyle(7, 0x08080c, 0.7); air.strokeCircle(q[0], q[1], 34); air.lineStyle(5, mixC(0xffd070, 0xff3a2a, hot), 1); air.beginPath(); air.arc(q[0], q[1], 34, -1.57, -1.57 + 6.283 * clamp01(hot)); air.strokePath(); if (hot > 0.5) for (const e of v.everyone()) if (e.id !== who && v.v[skin(e.id)] <= 0 && Math.hypot(e.x - q[0], e.y - q[1]) < 200) { ring(e.x, e.y + 14, 28, 0x8affb0); arrow((e.x + q[0]) / 2, (e.y + q[1]) / 2, Math.atan2(e.y - q[1], e.x - q[0]), 0x8affb0, 0.6 + 0.4 * Math.sin(t * 12)); }
      } else { ring(q[0], q[1] + 8, 34, 0xffd070); arrow(q[0], q[1] - 62 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070); if (v.v[2] > 0.2) { bar(q[0], q[1] + 38, 60, 1 - v.v[2] / 7.5, 0xff5a3a); g.fillStyle(0xff7a2a, 0.4 * clamp01(v.v[2] / 5)); g.fillEllipse(q[0], q[1] + 10, 30 + v.v[2] * 9, 14 + v.v[2] * 4); } }
      if (q[0] < S.x && (who >= 0 || boxed(v) === 0)) nudge(p, 'shutter');
    }
    for (const e of v.everyone()) if (v.v[skin(e.id)] > 0) for (let n = 0; n < 2; n++) { const u = (t * 1.2 + n / 2) % 1; air.fillStyle(0xd8d8d8, 0.4 * (1 - u)); air.fillCircle(e.x + (n ? 18 : -18), e.y - u * 32, 4 + u * 7); }
  },
  onFx: (kind, [x, y]) => ({ ms: kind === 'plunge' ? 900 : 500, paint: ({ hi, air }, k) => { if (kind === 'plunge') { spray(hi, x, y, k, 130, 22, 0xb8ffd8); for (let i = 0; i < 6; i++) { air.fillStyle(0xf0fff4, 0.4 * (1 - k)); air.fillCircle(x + Math.sin(i * 2) * 40, y - k * 90 - i * 6, 14 + k * 24); } } else { const c = kind === 'pass' ? 0x8affb0 : 0xff8a3a; hi.lineStyle(6 * (1 - k), c, 1 - k); hi.strokeCircle(x, y, 20 + k * 60); for (let i = 0; i < 9; i++) { hi.fillStyle(c, 1 - k); hi.fillCircle(x + Math.cos(i * 0.7) * k * 64, y + Math.sin(i * 0.7) * k * 46, 5 * (1 - k)); } } } }),
};
/** A caged lump of something green that would rather be somewhere else. */
function core(g: G, x: number, y: number, t: number, k: number): void {
  const c = mixC(0x7aff5a, 0xff6a2a, k); g.fillStyle(0x0c0c12, 1); g.fillCircle(x, y, 19); g.fillStyle(c, 1); g.fillCircle(x, y, 15); g.fillStyle(0xffffff, 0.85); g.fillCircle(x - 2, y - 2, 7 + Math.sin(t * 13) * 1.6);
  for (let i = 0; i < 3; i++) { const w = Math.cos(t * 0.9 + (i * Math.PI) / 3); g.lineStyle(4.4, 0x0c0c12, 1); g.strokeEllipse(x, y, 38 * Math.abs(w) + 2, 38); g.lineStyle(2.2, 0xb8823c, 1); g.strokeEllipse(x, y, 38 * Math.abs(w) + 2, 38); } g.lineStyle(4.4, 0x0c0c12, 1); g.strokeEllipse(x, y, 38, 10); g.lineStyle(2.2, 0xe0a858, 1); g.strokeEllipse(x, y, 38, 10);
  for (const dy of [-20, 20]) { g.fillStyle(0x0c0c12, 1); g.fillRoundedRect(x - 9, y + dy - 4, 18, 8, 3); g.fillStyle(0x8a93a4, 1); g.fillRoundedRect(x - 7, y + dy - 2.5, 14, 5, 2); }
}

// ── 8. Kick the ball ─────────────────────────────────────────────────

const R = 33, BREAKERS: { x: number; y: number; nx: number; ny: number }[] = [{ x: 62, y: 420, nx: 1, ny: 0 }, { x: 430, y: 692, nx: 0, ny: -1 }, { x: 372, y: 104, nx: 0, ny: 1 }, { x: 1138, y: 400, nx: -1, ny: 0 }, { x: 1138, y: 400, nx: -1, ny: 0 }], HARD = 200;
const mark = (v: View): { x: number; y: number; nx: number; ny: number } => BREAKERS[Math.min(4, v.v[4])];
/** The way the ball ought to go next: straight there, or round what is in between. */
function lane(v: View): Pt {
  const b = { x: v.v[0], y: v.v[1] }, m = mark(v), goal = { x: m.x + m.nx * 40, y: m.y + m.ny * 40 };
  const clear = (a: Pt, e: Pt): boolean => !v.nav.solids.some((s) => (s.kind === 'circle' ? toSegment(s, a, e).d < s.r + R - 6 : [[s.x, s.y], [s.x + s.w, s.y], [s.x, s.y + s.h], [s.x + s.w, s.y + s.h], [s.x + s.w / 2, s.y + s.h / 2]].some(([x, y]) => toSegment({ x, y }, a, e).d < R - 4)));
  if (clear(b, goal)) return goal;
  const via = [{ x: 390, y: 420 }, { x: 760, y: 390 }, { x: 600, y: 270 }, { x: 590, y: 540 }, { x: 400, y: 250 }, { x: 950, y: 400 }, { x: 200, y: 420 }].filter((q) => dist(q, b) > 60 && clear(b, q)).sort((p, q) => dist(p, b) * 0.6 + dist(p, goal) + (clear(p, goal) ? 0 : 500) - (dist(q, b) * 0.6 + dist(q, goal) + (clear(q, goal) ? 0 : 500)));
  return via[0] ?? goal;
}
/** v: [ball x, y, vx, vy, breakers thrown, rolled (radians), kick rest (s), is the Goalkeeper out]. */
export const ball: Script = {
  name: 'kick the great rubber ball at the breakers',
  crew: 2,
  begin: (h) => { h.v.push(450, 330, 0, 0, 0, 0, 0, 0); h.tally(0, 5); },
  tick: (h) => {
    const v = h.v, m = mark(h); v[6] = Math.max(0, v[6] - h.dt);
    // Everybody has a shoulder, the dead included.
    for (const e of [...h.people.map((p) => ({ x: p.x, y: p.y, k: 1 })), ...h.husks.map((k) => ({ x: k.x, y: k.y, k: k.variant.id === KEEPER ? 2.4 : 0.8 }))]) {
      const d = Math.hypot(v[0] - e.x, v[1] - e.y) || 1, reach = R + (e.k > 2 ? 34 : 17); if (d > reach) continue;
      const nx = (v[0] - e.x) / d, ny = (v[1] - e.y) / d, into = v[2] * nx + v[3] * ny, need = 120 * e.k; if (into < need) { v[2] += nx * (need - into); v[3] += ny * (need - into); }
      if (e.k > 2 && v[4] >= 3 && into < -120) { h.sfx('boing', 1); h.fx('save', e.x, e.y); }
      v[0] = e.x + nx * reach; v[1] = e.y + ny * reach;
    }
    let speed = Math.hypot(v[2], v[3]); const steps = Math.max(1, Math.ceil((speed * h.dt) / 12));
    for (let s = 0; s < steps; s++) {
      v[0] += (v[2] * h.dt) / steps; v[1] += (v[3] * h.dt) / steps;
      const hit = (nx: number, ny: number, push: number): void => { v[0] += nx * push; v[1] += ny * push; const into = v[2] * nx + v[3] * ny; if (into < 0) { v[2] -= 1.82 * into * nx; v[3] -= 1.82 * into * ny; if (into < -150) { h.sfx('boing', 0.6); h.fx('bounce', v[0] - nx * R, v[1] - ny * R); } } };
      if (Math.hypot(v[0] - m.x, v[1] - m.y) < R + 42 && -(v[2] * m.nx + v[3] * m.ny) > HARD * 0.8 && speed > HARD) {
        v[4]++; h.tally(v[4], 5); h.progress(v[4] / 5); h.fx('smash', m.x, m.y); h.sfx('clang', 1); h.sfx('thunder', 0.7); h.shards(1); v[2] = m.nx * 260 + v[2] * 0.2; v[3] = m.ny * 260 + v[3] * 0.2;
        if (v[4] >= 5) { h.done(); return; }
        h.say(['', 'That is one! Bottom of the square next, the red box!', 'Two! Up top, by the houses!', 'Now the big one, out east, past the toy shop. Oh. It has a GOALKEEPER.', 'GOAL! Again, the lock is still half on!'][v[4]]);
        if (v[4] === 3) { h.summon(KEEPER, 1050, 400, 1500); h.sfx('crit', 1); } else h.summon(null); return;
      }
      if (v[0] < 44 + R) hit(1, 0, 44 + R - v[0]); if (v[0] > 1156 - R) hit(-1, 0, v[0] - 1156 + R); if (v[1] < 96 + R) hit(0, 1, 96 + R - v[1]); if (v[1] > 716 - R) hit(0, -1, v[1] - 716 + R);
      for (const q of h.nav.solids) { const cx = q.kind === 'circle' ? q.x : Math.max(q.x, Math.min(q.x + q.w, v[0])), cy = q.kind === 'circle' ? q.y : Math.max(q.y, Math.min(q.y + q.h, v[1])), d = Math.hypot(v[0] - cx, v[1] - cy), r = R + (q.kind === 'circle' ? q.r : 0); if (d > 0.01 && d < r) hit((v[0] - cx) / d, (v[1] - cy) / d, r - d); }
    }
    const f = Math.exp(-h.dt * (on(h, 'springs') ? 0.42 : 0.95)); v[2] *= f; v[3] *= f; speed = Math.hypot(v[2], v[3]); v[5] = (v[5] + (speed * h.dt) / R) % 6.283;
    if (speed > 230 && Math.floor(h.age * 4) !== Math.floor((h.age - h.dt) * 4)) for (const k of h.husks) if (Math.hypot(k.x - v[0], k.y - v[1]) < R + 34) { k.takeForeignDamage(k.maxHp * (k.variant.id === KEEPER ? 0.12 : 0.4)); h.sfx('hit-heavy', 0.6); }
    v[7] = h.husks.some((k) => k.variant.id === KEEPER) ? 1 : 0;
  },
  focus: (v, _w, see) => see(0, v.v[0], v.v[1], on(v, 'springs') ? 'KICK IT' : 'Kick it (the springs are off)', 0, 88),
  use: (h, _k, p) => {
    const v = h.v; if (v[6] > 0 || !(p.tap || p.bot || p.hold)) return;
    const l = lane(h), a = { x: l.x - v[0], y: l.y - v[1] }, al = Math.hypot(a.x, a.y) || 1, b = { x: v[0] - p.x, y: v[1] - p.y }, bl = Math.hypot(b.x, b.y) || 1;
    const dot = (a.x * b.x + a.y * b.y) / (al * bl), help = p.bot ? 0.86 : dot > 0.2 ? 0.82 : 0.15, dx = (a.x / al) * help + (b.x / bl) * (1 - help), dy = (a.y / al) * help + (b.y / bl) * (1 - help), dl = Math.hypot(dx, dy) || 1, hard = on(h, 'springs') ? 610 : 330;
    if (p.bot && dot < 0.1) return; // Not from the wrong side.
    v[2] = (dx / dl) * hard; v[3] = (dy / dl) * hard; v[6] = p.tap || p.bot ? 0.55 : 1.1; h.sfx('boing', 1); h.fx('kick', v[0], v[1], dx / dl, dy / dl);
  },
  jobs: (h, p) => {
    const v = h.v, l = lane(h), d = Math.hypot(l.x - v[0], l.y - v[1]) || 1, ux = (l.x - v[0]) / d, uy = (l.y - v[1]) / d, lead = 0.25, bx = v[0] + v[2] * lead, by = v[1] + v[3] * lead;
    const side = (p.x - v[0]) * -uy + (p.y - v[1]) * ux, ahead = (p.x - v[0]) * ux + (p.y - v[1]) * uy, fast = Math.hypot(v[2], v[3]) > 260;
    // Round behind it first, not through it.
    const spot = ahead > -14 ? { x: bx - ux * 40 - uy * (side < 0 ? -84 : 84), y: by - uy * 40 + ux * (side < 0 ? -84 : 84) } : { x: bx - ux * 56, y: by - uy * 56 };
    const kick: Job = { key: 'kick', ...spot, work: ahead < -14 && !fast && dist(p, { x: v[0], y: v[1] }) < 84, near: 14 }, sw = share(h, 'springs', 'fence');
    return [...(h.party === 1 && dist(p, { x: v[0], y: v[1] }) < 120 ? [] : sw), kick];
  },
  // He will not leave his line.
  lure: (h, k) => (k.variant.id === KEEPER ? { x: 1056, y: Math.max(318, Math.min(482, h.v[1] + h.v[3] * 0.18)) } : null),
  anchor: (h) => ({ x: h.v[0], y: h.v[1], r: 190 }),
  goal: (v) => (v.v[4] >= 3 ? (v.v[7] ? 'Past the Goalkeeper, or through him' : 'Put it in the goal!') : null),
  paint: (p) => {
    const { g, hi, air, v, t, arrow, ring } = p, q = v.v, spr = on(v, 'springs'), speed = Math.hypot(q[2], q[3]);
    BREAKERS.slice(0, 4).forEach((b, i) => {
      const got = i < 3 ? q[4] > i : q[4] >= 5, now = !v.st.dn && (i === 3 ? q[4] >= 3 : q[4] === i), a = Math.atan2(b.ny, b.nx), big = i === 3 ? 1.5 : 1;
      const c = (f: number, s: number): Pt => ({ x: b.x + Math.cos(a) * f - Math.sin(a) * s, y: b.y + Math.sin(a) * f + Math.cos(a) * s });
      const quad = (f0: number, f1: number, s: number, col: number, al = 1): void => { const pts = [c(f0, -s), c(f1, -s), c(f1, s), c(f0, s)]; g.fillStyle(col, al); g.beginPath(); pts.forEach((r, n) => (n ? g.lineTo(r.x, r.y) : g.moveTo(r.x, r.y))); g.closePath(); g.fillPath(); };
      quad(-26, 22, 46 * big, 0x0a0a10); quad(-22, 18, 42 * big, got ? 0x2a6a4a : 0x8a2a24); quad(-22, -12, 42 * big, got ? 0x3a9a68 : 0xd8483a); quad(10, 26, 24 * big, 0x0a0a10); quad(12, 23, 20 * big, got ? 0x8affb0 : now ? 0xffd070 : 0x7a7484); for (const s of [-34, 34]) { const e = c(4, s * big); g.fillStyle(0xf0c878, 1); g.fillCircle(e.x, e.y, 4); }
      const e = c(-4, 0); if (!got) { g.fillStyle(0xffd070, 1); g.fillTriangle(e.x - 5, e.y - 11, e.x + 5, e.y - 1, e.x - 1, e.y); g.fillTriangle(e.x + 5, e.y + 11, e.x - 5, e.y + 1, e.x + 1, e.y); }
      if (now) { for (let n = 0; n < 3; n++) { const r = 34 + ((t * 40 + n * 26) % 78); air.lineStyle(4, 0xffd070, 0.7 * (1 - (r - 34) / 78)); air.strokeCircle(b.x, b.y, r); } const s = c(76 + Math.sin(t * 5) * 7, 0); arrow(s.x, s.y, a + Math.PI, 0xffd070); }
    });
    if (q[4] >= 3) for (const s of [-1, 1]) { const x = 1092, y = 400 + s * 96; g.fillStyle(0x040408, 0.5); g.fillEllipse(x, y, 30, 10); g.fillStyle(0x0a0a10, 1); g.fillRect(x - 7, y - 90, 14, 92); for (let n = 0; n < 6; n++) { g.fillStyle(n % 2 ? 0xf8f4ec : 0xd8403a, 1); g.fillRect(x - 5, y - 88 + n * 14.6, 10, 14.6); } } // Posts. Somebody has brought posts.
    if (spr) for (let n = 0; n < 26; n++) { const x = 330 + ((n * 137) % 540), y = 180 + ((n * 89) % 440), k = 0.5 + 0.5 * Math.sin(t * 7 + n * 1.7); if (((x - 600) / 250) ** 2 + ((y - 400) / 175) ** 2 < 1.5) { g.lineStyle(2.4, 0xffb060, 0.25 + 0.4 * k); g.strokeEllipse(x, y, 18 + k * 12, 9 + k * 6); } }
    // The ball: rubber, stitched, bigger than you, with a face somebody painted.
    const x = q[0], y = q[1], lift = Math.min(12, speed * 0.02) * Math.abs(Math.sin(t * 9)), by = y - 10 - lift, a = Math.atan2(q[3], q[2]), sq = Math.min(0.14, speed / 5000);
    g.fillStyle(0x040408, 0.5); g.fillEllipse(x, y + 20, 70 - lift, 22); if (speed > 200) for (let n = 1; n < 6; n++) { hi.fillStyle(0xff7a5a, 0.14 - n * 0.02); hi.fillCircle(x - q[2] * n * 0.018, by - q[3] * n * 0.018, R - n * 2); }
    hi.fillStyle(0x140a0c, 1); hi.fillEllipse(x, by, (R + 4) * 2 * (1 + sq * Math.abs(Math.cos(a))), (R + 4) * 2 * (1 + sq * Math.abs(Math.sin(a)))); hi.fillStyle(0xd8403a, 1); hi.fillCircle(x, by, R);
    for (let n = 0; n < 3; n++) { const u = Math.sin(q[5] + n * 2.094), w = Math.cos(q[5] + n * 2.094); if (w > -0.2) { const px = x + Math.cos(a) * u * R * 0.72, py = by + Math.sin(a) * u * R * 0.72; hi.fillStyle(n ? 0xf8e8c8 : 0x3a72d8, 0.95); hi.fillEllipse(px, py, 22 * Math.max(0.25, w), 22 * Math.max(0.35, w)); } }
    hi.fillStyle(0xffffff, 0.45); hi.fillEllipse(x - 11, by - 16, 19, 10); hi.lineStyle(2.4, 0x8a1e1c, 0.8); hi.strokeCircle(x, by, R - 5);
    if (!v.st.dn) { const l = lane(v), la = Math.atan2(l.y - y, l.x - x); ring(x, y + 8, 48, spr ? 0x8affb0 : 0xffd070); for (let n = 0; n < 3; n++) arrow(x + Math.cos(la) * (62 + n * 26), y + Math.sin(la) * (62 + n * 26), la, 0xffd070, 0.35 + 0.5 * Math.max(0, Math.sin(t * 8 - n))); const back = { x: x - Math.cos(la) * 58, y: y - Math.sin(la) * 58 }; g.lineStyle(3, 0x8affb0, 0.6); g.strokeEllipse(back.x, back.y + 10, 34, 18); }
    nudge(p, 'springs');
  },
  onFx: (kind, [x, y, dx = 0, dy = 0]) => ({ ms: kind === 'smash' ? 800 : 380, paint: ({ hi, air }, k) => { if (kind === 'smash') { for (let i = 0; i < 6; i++) bolt(air, { x, y }, { x: x + Math.cos(i * 1.05) * 130 * k, y: y + Math.sin(i * 1.05) * 110 * k }, i + Math.floor(k * 8), 3 * (1 - k), 0xffd070, 1 - k, 14); spray(hi, x, y, k, 110, 16, 0xffb060); } else if (kind === 'kick') { for (let i = -2; i <= 2; i++) { const a = Math.atan2(dy, dx) + Math.PI + i * 0.35; hi.lineStyle(4 * (1 - k), 0xffffff, 1 - k); hi.lineBetween(x + Math.cos(a) * 34, y + Math.sin(a) * 34, x + Math.cos(a) * (44 + k * 40), y + Math.sin(a) * (44 + k * 40)); } } else { hi.lineStyle(5 * (1 - k), kind === 'save' ? 0x8ad0ff : 0xffffff, 1 - k); hi.strokeCircle(x, y, 10 + k * 40); } } }),
};
