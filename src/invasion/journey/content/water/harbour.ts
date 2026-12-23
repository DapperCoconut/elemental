import { mixC, mulberry, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, isleHusk, type Host, type Job, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_GROUND, type Pt } from '../../JourneyTypes';
import { handWheel, rope, spray, wobble, fillPts } from '../kit';
import { nearFirst } from './palace';

// ── 10. Two oars ─────────────────────────────────────────────────────

/** The ship's boat, held still in the middle while the harbour goes past. */
export const DECK = { x: 330, y: 280, w: 540, h: 240 };
const OARS: Pt[] = [{ x: 640, y: 318 }, { x: 640, y: 482 }], LONG = 4000;
/** Rocks: how far out, how far to one side, how big. */
const REEF: [number, number, number][] = [[800, 30, 74], [1420, -130, 80], [2040, 100, 70], [2640, -40, 84], [3220, 130, 74], [3780, -110, 78]];
const rockAt = (v: View, r: [number, number, number]): Pt => ({ x: 600 + r[0] - v.v[0], y: 400 + r[1] - v.v[1] });
const BOW = 660;
const LEAKS: Pt[] = [{ x: 450, y: 340 }, { x: 760, y: 460 }];
/** v: [distance, sideways, heading, port oar (s), starboard oar (s), hull 0–1, leak 1, leak 2 (0 dry … 1 gushing), speed, which rocks have been hit (bits)]. */
export const oars: Script = {
  name: 'two oars through the reef',
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 1, 0, 0, 0, 0); },
  tick: (h) => {
    const v = h.v, a = v[3] > 0, b = v[4] > 0, wet = v[6] + v[7];
    v[3] = Math.max(0, v[3] - h.dt); v[4] = Math.max(0, v[4] - h.dt);
    // The port oar turns her to starboard, and the other way about.
    v[2] += ((a ? 0.62 : 0) - (b ? 0.62 : 0)) * h.dt; if (a === b) v[2] *= Math.exp(-h.dt * 0.9); v[2] = Math.max(-0.95, Math.min(0.95, v[2]));
    const want = (a && b ? 88 : a || b ? 60 : 16) * (1 - 0.28 * Math.min(1, wet));
    v[8] += (want - v[8]) * Math.min(1, h.dt * 1.4);
    v[0] += v[8] * Math.cos(v[2]) * h.dt; v[1] = Math.max(-230, Math.min(230, v[1] + v[8] * Math.sin(v[2]) * h.dt * 1.5));
    REEF.forEach((r, i) => {
      const p = rockAt(h, r), dy0 = Math.abs(p.y - 400) - DECK.h / 2 - r[2] * 0.62;
      // Her bow is what breaks. Alongside, she only rubs.
      if (p.x < BOW && p.x > DECK.x - 20 && dy0 < 0) v[1] += (p.y < 400 ? 1 : -1) * 70 * h.dt;
      if (v[9] & (1 << i)) return;
      const dx = Math.max(BOW - p.x, 0, p.x - DECK.x - DECK.w - 30), dy = Math.max(DECK.y - p.y, 0, p.y - DECK.y - DECK.h);
      if (Math.hypot(dx, dy) > r[2] * 0.62) return;
      v[9] |= 1 << i; v[5] -= h.party <= 2 ? 0.08 : 0.17; v[8] = 8; const away = p.y < 400 ? 1 : -1; v[1] += away * 26; v[2] = away * 0.4;
      const l = v[6] <= v[7] ? 6 : 7; v[l] = Math.max(v[l], 0.5);
      h.sfx('quake', 1); h.fx('crunch', Math.max(DECK.x, Math.min(DECK.x + DECK.w, p.x)), Math.max(DECK.y, Math.min(DECK.y + DECK.h, p.y)));
      for (const q of h.people) { h.shove(q.id, -340, away * 260); h.hurt(q.id, 14); }
      h.say(['Rock! She is holed. Bail!', 'That was the hull. Bail, somebody!', 'She will not take many more of those!'][i % 3]);
    });
    for (const i of [6, 7]) if (v[i] > 0) { v[i] = Math.min(1, v[i] + h.dt * 0.03); v[5] -= h.dt * (h.party <= 2 ? 0.0022 : 0.007) * v[i]; }
    if (v[5] <= 0) { h.lose('The boat went down under you.'); return; }
    const far = h.party === 1 ? 2750 : h.party === 2 ? 3200 : LONG;
    h.progress(v[0] / far);
    if (v[0] >= far) h.done();
  },
  focus: (v, _who, see) => {
    OARS.forEach((o, i) => see(i, o.x, o.y, i ? 'Pull the starboard oar (she swings to port)' : 'Pull the port oar (she swings to starboard)', 0, 62));
    LEAKS.forEach((l, i) => { if (v.v[6 + i] > 0) see(2 + i, l.x, l.y, 'Bail', 1 - v.v[6 + i], 60); });
  },
  use: (h, k, p) => {
    if (k < 2) { h.v[3 + k] = h.party === 1 ? 4.5 : h.party === 2 ? 1.8 : 0.4; if (h.rnd() < h.dt * 1.2) h.sfx('water-jet', 0.25); return; }
    const i = 4 + k; h.v[i] = Math.max(0, h.v[i] - (h.dt / 3.2) * p.rate); if (h.rnd() < h.dt * 2) h.sfx('splash', 0.3); if (h.v[i] === 0) h.shards(1);
  },
  jobs: (h, p) => {
    const v = h.v, turn = steer(h) - v[2], out: Job[] = [];
    const bail = LEAKS.flatMap((l, i): Job[] => (v[6 + i] > 0 ? [{ key: `bail${i}`, ...l, work: true }] : []));
    const pull = OARS.map((o, i): Job => ({ key: `oar${i}`, ...o, work: i === 0 ? turn > -0.13 : turn < 0.13 }));
    if (h.party === 1) { if (v[6] + v[7] > 0.9) return bail; return [pull[turn > 0.13 ? 0 : turn < -0.13 ? 1 : v[3] < v[4] ? 0 : 1]].map((j) => ({ ...j, work: true })); }
    out.push(...nearFirst(p, pull)); if (bail.length) { if (v[6] + v[7] > 0.7) out.unshift(...bail); else out.splice(1, 0, ...bail); }
    return out;
  },
  crew: 2,
  anchor: () => ({ x: 560, y: 400, r: 130 }),
  goal: (v) => (v.v[6] + v.v[7] > 0.8 ? 'She is filling up. Bail!' : v.v[3] > 0 !== v.v[4] > 0 ? null : null),
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const [d, lat, head, a, b, hull] = v.v, bob = Math.sin(t * 1.8) * 3;
    sea(g, t, d, lat);
    REEF.forEach((r, i) => { const p = rockAt(v, r); if (p.x > -120 && p.x < 1340) reef(g, p.x, p.y, r[2], t, i); });
    const near = REEF.map((r) => rockAt(v, r)).filter((p) => p.x > 1200 && p.x < 1700); for (const p of near) arrow(1160, Math.max(110, Math.min(690, p.y)), 0, 0xff7a5a, 0.5 + 0.5 * Math.sin(t * 8));
    // Her wake, her hull, her boards.
    for (let i = 0; i < 9; i++) { const u = (t * 0.6 + i / 9) % 1; g.lineStyle(3, 0xd8f4ff, 0.5 * (1 - u)); g.lineBetween(330 - u * 330, 330 - u * 60 + head * u * 160, 330 - u * 330 - 30, 326 - u * 66 + head * u * 160); g.lineBetween(330 - u * 330, 470 + u * 60 + head * u * 160, 330 - u * 330 - 30, 474 + u * 66 + head * u * 160); }
    const nose = head * 70, shape = (q: number, c: number, dy: number) => { g.fillStyle(c, 1); g.beginPath(); g.moveTo(DECK.x - q, DECK.y - q + 22 + dy); g.lineTo(DECK.x + 40, DECK.y - q + dy); g.lineTo(DECK.x + DECK.w - 40, DECK.y - q + dy); g.lineTo(DECK.x + DECK.w + 76 + q, 400 + nose * 0.5 + dy); g.lineTo(DECK.x + DECK.w - 40, DECK.y + DECK.h + q + dy); g.lineTo(DECK.x + 40, DECK.y + DECK.h + q + dy); g.lineTo(DECK.x - q, DECK.y + DECK.h + q - 22 + dy); g.closePath(); g.fillPath(); };
    shape(20, 0x061018, 14 + bob); shape(17, 0x4a2418, 6 + bob); shape(12, 0x8a4a2a, bob * 0.5); shape(4, 0x2a1a10, 0); shape(0, 0xa88458, 0);
    for (let i = 1; i < 9; i++) { g.lineStyle(2, 0x6a4c2c, 0.9); g.lineBetween(DECK.x, DECK.y + i * 27, DECK.x + DECK.w, DECK.y + i * 27); }
    for (let i = 0; i < 14; i++) { g.fillStyle(0x3a2818, 0.6); g.fillRect(DECK.x + 30 + ((i * 137) % 480), DECK.y + 4 + (i % 9) * 27, 2, 24); }
    for (const x of [410, 540, 720]) { g.fillStyle(0x2a1a10, 1); g.fillRect(x - 12, DECK.y + 2, 24, DECK.h - 4); g.fillStyle(0x7a5834, 1); g.fillRect(x - 9, DECK.y + 2, 18, DECK.h - 4); }
    const wet = Math.min(1, v.v[6] + v.v[7]); if (wet > 0.05) { g.fillStyle(0x1a5a7c, 0.5 * wet); g.fillRect(DECK.x, DECK.y, DECK.w, DECK.h); }
    OARS.forEach((o, i) => { // Out over the side, and round.
      const s = i ? 1 : -1, on = (i ? b : a) > 0, sw = on ? Math.sin(t * 5) * 0.5 : -0.2, px = o.x, py = i ? DECK.y + DECK.h + 6 : DECK.y - 6, ex = px + Math.sin(sw) * 170, ey = py + s * Math.cos(sw) * 130;
      hi.lineStyle(12, 0x1a100a, 1); hi.lineBetween(o.x - Math.sin(sw) * 40, o.y - s * 8, ex, ey); hi.lineStyle(7, 0xd8b07a, 1); hi.lineBetween(o.x - Math.sin(sw) * 40, o.y - s * 8, ex, ey); hi.fillStyle(0x1a100a, 1); hi.fillEllipse(ex, ey, 34, 44); hi.fillStyle(0xe05a3a, 1); hi.fillEllipse(ex, ey, 26, 36); hi.fillStyle(0x3a3a40, 1); hi.fillCircle(px, py, 8);
      if (on) for (let n = 0; n < 5; n++) { const u = (t * 1.6 + n / 5) % 1; hi.fillStyle(0xe8fbff, 1 - u); hi.fillCircle(ex + Math.cos(n * 2) * 24 * u, ey - Math.sin(u * 3) * 18, 4 * (1 - u)); }
      const turn = steer(v) - v.v[2], want = i === 0 ? turn > -0.13 : turn < 0.13; ring(o.x, o.y, 32, on ? 0x8affb0 : want ? 0xffd070 : 0x6a6a70);
      if (want && !on) arrow(o.x, o.y - 48 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070);
    });
    LEAKS.forEach((l, i) => { const k = v.v[6 + i]; if (k <= 0) return; g.fillStyle(0x061018, 1); g.fillEllipse(l.x, l.y, 40, 22); for (let n = 0; n < 6; n++) { const u = (t * 1.8 + n / 6) % 1; hi.fillStyle(0x9ae0ff, 1 - u); hi.fillCircle(l.x + Math.sin(n * 4) * 26 * u, l.y - Math.sin(u * 3.1) * 44 * k, 5 * (1 - u * 0.6)); } ring(l.x, l.y + 4, 30, 0xff8a5a); bar(l.x, l.y - 48, 50, 1 - k, 0x9ae0ff); });
    air.fillStyle(0x0a0608, 0.75); air.fillRoundedRect(1030, 92, 142, 30, 5); air.fillStyle(0x3a2018, 1); air.fillRect(1038, 110, 126, 6); air.fillStyle(hull < 0.4 ? 0xff5a3a : 0xc88a4a, 1); air.fillRect(1038, 110, 126 * clamp01(hull), 6);
  },
  onFx: (_k, [x, y]) => ({ ms: 800, paint: ({ hi }, k) => { spray(hi, x, y, k, 150, 20, 0xe8fbff); for (let i = 0; i < 9; i++) { hi.fillStyle(0x7a4a2a, 1 - k); hi.fillRect(x + Math.cos(i * 1.9) * 120 * k, y + Math.sin(i * 1.9) * 90 * k - Math.sin(k * 3.1) * 40, 16, 6); } } }),
};
/** The heading that would miss the next rock. */
function steer(v: View): number {
  const next = REEF.find((r) => r[0] + r[2] * 0.7 - v.v[0] > BOW - 600 && r[0] - v.v[0] < 760);
  if (!next) return Math.max(-0.5, Math.min(0.5, -v.v[1] / 160));
  const clear = DECK.h / 2 + next[2] * 0.62 + 22, up = next[1] - clear, down = next[1] + clear, go = Math.abs(up - v.v[1]) < Math.abs(down - v.v[1]) ? up : down, safe = Math.max(-228, Math.min(228, go));
  return Math.abs(safe - v.v[1]) < 10 ? 0 : Math.max(-0.8, Math.min(0.8, (safe - v.v[1]) / 90));
}
function sea(g: G, t: number, dx: number, dy: number): void {
  g.fillStyle(0x0a2a40, 1); g.fillRect(-20, -20, 1240, 840);
  for (let i = 0; i < 70; i++) { const x = ((((i * 193) % 1280) - dx * (0.9 + (i % 3) * 0.05)) % 1280 + 1280) % 1280 - 40, y = ((((i * 127) % 860) - dy) % 860 + 860) % 860 - 30, w = 30 + (i % 5) * 14; g.fillStyle(i % 3 ? 0x123c58 : 0x0e324c, 0.7); g.fillEllipse(x, y, w * 2.4, w * 0.6); g.lineStyle(2, 0x9ad8f0, 0.16 + 0.14 * Math.sin(t * 1.3 + i)); g.beginPath(); g.arc(x, y + w * 0.3, w * 0.7, Math.PI * 1.2, Math.PI * 1.8); g.strokePath(); }
}
function reef(g: G, x: number, y: number, r: number, t: number, seed: number): void {
  fillPts(g, wobble(x, y + r * 0.16, r * 1.28, r * 0.95, t * 1.5, seed, 0.07), 0xe8fbff, 0.45 + 0.1 * Math.sin(t * 2 + seed)); fillPts(g, wobble(x, y + r * 0.12, r * 1.08, r * 0.8, t, seed, 0.07), 0x0a2438, 0.9);
  const rng = mulberry(seed + 9);
  for (let i = 0; i < 5; i++) { const a = i * 1.35 + seed, q = i ? r * 0.42 : 0, px = x + Math.cos(a) * q, py = y + Math.sin(a) * q * 0.6, h = r * (0.6 + rng() * 0.6), w = r * (0.42 + rng() * 0.2); g.fillStyle(0x0c1216, 1); g.fillTriangle(px - w - 3, py + 8, px + w + 3, py + 8, px + w * 0.15, py - h - 4); g.fillStyle(0x3a464c, 1); g.fillTriangle(px - w, py + 6, px + w, py + 6, px + w * 0.15, py - h); g.fillStyle(0x64747a, 1); g.fillTriangle(px - w, py + 6, px - w * 0.1, py + 6, px + w * 0.15, py - h); g.fillStyle(0x3a6a4a, 0.8); g.fillEllipse(px, py + 5, w * 1.7, 8); }
}

// ── 11. Keep the light turning ───────────────────────────────────────

const LAMP: Pt = { x: 600, y: 420 }, CRANKS: Pt[] = [{ x: 430, y: 560 }, { x: 770, y: 560 }], CASKS: Pt = { x: 250, y: 640 }, FILL: Pt = { x: 600, y: 610 };
/** Where the pier's end is, on this rock. */
export const PIER: Pt = { x: 180, y: 470 };
const LANE: Pt[] = [{ x: 1240, y: 150 }, { x: 960, y: 120 }, { x: 820, y: 250 }, { x: 560, y: 210 }, { x: 640, y: 100 }, { x: 330, y: 130 }, { x: 250, y: 270 }, { x: 420, y: 300 }, { x: 210, y: 390 }];
const LEGS = LANE.slice(1).map((p, i) => dist(p, LANE[i])), SAIL = LEGS.reduce((a, b) => a + b, 0), FALSE: Pt[] = [{ x: 1000, y: 300 }, { x: 120, y: 160 }];
const shipAt = (k: number): { x: number; y: number; a: number } => { let go = clamp01(k) * SAIL; for (let i = 0; i < LEGS.length; i++) { if (go <= LEGS[i] || i === LEGS.length - 1) { const q = Math.min(1, go / LEGS[i]); return { x: LANE[i].x + (LANE[i + 1].x - LANE[i].x) * q, y: LANE[i].y + (LANE[i + 1].y - LANE[i].y) * q, a: Math.atan2(LANE[i + 1].y - LANE[i].y, LANE[i + 1].x - LANE[i].x) }; } go -= LEGS[i]; } return { ...LANE[0], a: 0 }; };
const bearing = (p: Pt): number => Math.atan2(p.y - LAMP.y, p.x - LAMP.x);
const off = (v: View, p: Pt): number => Math.abs(Math.atan2(Math.sin(v.v[0] - bearing(p)), Math.cos(v.v[0] - bearing(p))));
const WIDTH = 0.17;
/** v: [where the beam points, oil 0–1, how far in she is 0–1, hull 0–1, left crank (s), right crank (s), which false light is lit (0 none), how long it has been out-shone (s), next false light]. th: oil in arms. */
export const light: Script = {
  name: 'keep the lighthouse turning',
  finale: true,
  crew: 2,
  begin: (h) => { h.v.push(-0.9, 0.75, 0, 1, 0, 0, 0, 0, 0); },
  tick: (h) => {
    const v = h.v, s = shipAt(v[2]);
    v[1] = Math.max(0, v[1] - h.dt / (h.party <= 2 ? 62 : 46));
    for (const [i, d] of [[4, -1], [5, 1]] as const) if (v[i] > 0) { v[i] = Math.max(0, v[i] - h.dt); v[0] = Math.max(-Math.PI - 0.1, Math.min(0.1, v[0] + d * 0.5 * h.dt)); }
    const lit = v[1] > 0 && off(h, s) < WIDTH;
    if (lit) v[2] = Math.min(1, v[2] + (h.dt * 17.5) / SAIL * (v[6] ? 0.55 : 1)); else v[3] -= h.dt / ((v[6] ? 34 : 52) * (h.party <= 2 ? 1.4 : 1));
    // Somebody is showing a lamp on the rocks. Put the beam on it until it goes out.
    if (!v[6] && v[8] < 2 && v[2] > [0.3, 0.64][v[8]]) { v[6] = v[8] + 1; v[8]++; v[7] = 0; h.sfx('ghost-wail', 0.8); h.say('That green light is not ours! Wreckers! Put the beam on it!'); h.summon(isleHusk('water', 'wrecker')); h.summon(isleHusk('water', 'wrecker')); }
    if (v[6] && v[1] > 0 && off(h, FALSE[v[6] - 1]) < WIDTH) { v[7] += h.dt; if (v[7] > 1.6) { h.fx('snuff', FALSE[v[6] - 1].x, FALSE[v[6] - 1].y); h.sfx('light-beam', 0.8); h.say('Gone! Now find her again!'); v[6] = 0; h.shards(2); } }
    for (const [k, line] of [[0.12, 'She has seen us! Keep it on her!'], [0.5, 'Halfway through. They are coming up the rocks!'], [0.86, 'I can hear her bell! One more turn!']] as const) { const was = v[2] - (lit ? (h.dt * 17.5) / SAIL : 0); if (was < k && v[2] >= k) { h.say(line, 'Pilot Merrow'); if (k > 0.4) { h.summon(isleHusk('water', 'diver')); for (let i = 0; i < 3; i++) h.summon(null); } } }
    for (let i = h.th.length - 1; i >= 0; i--) if (h.th[i][2] === T_GROUND && dist({ x: h.th[i][0], y: h.th[i][1] }, CASKS) < 30) h.th.splice(i, 1);
    if (v[3] <= 0) { h.lose('She struck. The reef has her.'); return; }
    h.progress(v[2]); h.timer((SAIL * (1 - v[2])) / 17.5);
    if (v[2] >= 1) { h.sfx('train-horn', 1); h.done(); }
  },
  focus: (v, who, see) => {
    if (v.carrying(who) >= 0) { see(3, FILL.x, FILL.y, 'Fill the lamp', v.v[1], 74); return; }
    v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(10 + i, q[0], q[1], 'Take the oil'); });
    see(0, CRANKS[0].x, CRANKS[0].y, 'Swing the beam left', 0, 66); see(1, CRANKS[1].x, CRANKS[1].y, 'Swing the beam right', 0, 66); see(2, CASKS.x, CASKS.y, 'Take lamp oil', 0, 66);
  },
  use: (h, k, p) => {
    if (k < 2) { h.v[4 + k] = 0.12; if (h.rnd() < h.dt * 2.5) h.sfx('gear-turn', 0.3); return; }
    if (!(p.tap || p.bot)) return;
    if (k === 2) { if (h.th.length < 3) { h.th.push([p.x, p.y, T_GROUND, 0]); h.take(h.th.length - 1, p.id); } } else if (k === 3) { const c = h.carrying(p.id); if (c >= 0) { h.th.splice(c, 1); h.v[1] = Math.min(1, h.v[1] + 0.5); h.sfx('flame-burst', 0.7); h.fx('fed', LAMP.x, LAMP.y); } } else h.take(k - 10, p.id);
  },
  jobs: (h, p) => {
    const v = h.v, out: Job[] = [], goal = aim(h), d = Math.atan2(Math.sin(goal - v[0]), Math.cos(goal - v[0]));
    if (h.carrying(p.id) >= 0) return [{ key: 'fill', ...FILL, work: v[1] < 0.75 }];
    const oil: Job = { key: `oil${p.id}`, ...CASKS, work: true };
    if (v[1] < 0.2 && !h.th.length) out.push(oil);
    // Two at the cranks, each waiting for their side.
    if (Math.abs(d) > 0.07) out.push({ key: d < 0 ? 'left' : 'right', ...CRANKS[d < 0 ? 0 : 1], work: true });
    if (v[1] < 0.55 && !h.th.length) out.push(oil);
    if (h.party > 1) out.push({ key: d < 0 ? 'right' : 'left', ...CRANKS[d < 0 ? 1 : 0] });
    else if (!out.length) out.push({ key: 'by', ...CRANKS[aheadDir(h) < 0 ? 0 : 1] });
    return out;
  },
  anchor: () => ({ x: 640, y: 590, r: 170 }),
  speed: (v, who) => (who >= 0 && v.carrying(who) >= 0 ? 0.92 : 1),
  goal: (v) => (v.v[1] <= 0 ? 'THE LIGHT IS OUT. Feed it!' : v.v[6] ? 'Burn out the false light!' : off(v, shipAt(v.v[2])) > WIDTH ? 'She is in the dark. Swing the light onto her!' : v.v[1] < 0.25 ? 'The lamp is guttering. Oil!' : null),
  dark: (v) => 0.42 + (v.v[1] <= 0 ? 0.2 : 0),
  lights: (v) => [{ x: LAMP.x, y: LAMP.y, r: 150 + 130 * clamp01(v.v[1] * 3) }, { x: CASKS.x, y: CASKS.y, r: 100 }, { ...CRANKS[0], r: 100 }, { ...CRANKS[1], r: 100 }, ...(v.v[1] > 0 ? [0.25, 0.45, 0.65, 0.85, 1.05].map((k) => ({ x: LAMP.x + Math.cos(v.v[0]) * 560 * k, y: LAMP.y + Math.sin(v.v[0]) * 560 * k, r: 50 + 95 * k })) : []), ...(v.v[6] ? [{ ...FALSE[v.v[6] - 1], r: 70 }] : [])],
  paint: ({ g, hi, air, v, t, ring, arrow }) => {
    const [a, oil, k, hull] = v.v, s = shipAt(k), lit = oil > 0 && off(v, s) < WIDTH;
    // Black water, the reef, and her road through it.
    g.fillStyle(0x07202f, 1); g.fillRect(-20, -20, 1240, 420);
    for (let i = 0; i < 46; i++) { const y = 20 + ((i * 53) % 370), x = ((i * 211 + t * (8 + (i % 4) * 4)) % 1300) - 40, w = 26 + y * 0.09 + (i % 3) * 10; g.lineStyle(2.5, 0x5a9ab8, 0.18 + 0.14 * Math.sin(t * 1.6 + i)); g.beginPath(); g.arc(x, y, w, Math.PI * 1.22, Math.PI * 1.78); g.strokePath(); }
    for (const [x, y, r] of ROCKS) reef(g, x, y, r, t, x % 17);
    for (let i = 0; i < 60; i++) { const q = shipAt(i / 60); if (i / 60 > k) { g.fillStyle(0xbfe8ff, 0.2); g.fillCircle(q.x, q.y, 2.6); } }
    hulk(g, s.x, s.y, s.a, t, lit, hull); if (!lit) { arrow(s.x, s.y - 74 + Math.sin(t * 6) * 5, Math.PI / 2, 0xff7a5a); }
    // The rock itself.
    fillPts(g, shelf(t), 0xd8f4ff, 0.5); g.fillStyle(0x141c20, 1); g.fillRect(-20, 412, 1240, 420); g.fillStyle(0x3a464a, 1); g.fillRect(-20, 420, 1240, 420);
    const rng = mulberry(5); for (let i = 0; i < 90; i++) { const x = rng() * 1200, y = 426 + rng() * 320, w = 30 + rng() * 80; g.fillStyle([0x445256, 0x323e42, 0x4e5e60][i % 3], 0.8); g.fillEllipse(x, y, w, w * 0.4); if (i % 4 === 0) { g.lineStyle(2, 0x1a2226, 0.7); g.lineBetween(x, y, x + w * 0.5, y + 10); } if (i % 9 === 0) { g.fillStyle(0x3a6a52, 0.6); g.fillEllipse(x, y, w * 0.6, 9); } }
    for (let x = -20; x < 1220; x += 40) { const q = Math.sin(x * 0.7) * 8 + Math.sin(t * 1.6 + x * 0.03) * 4; g.fillStyle(0xe8fbff, 0.7); g.fillEllipse(x, 416 + q, 54, 10); }
    // The jetty.
    g.fillStyle(0x140e08, 1); g.fillRect(PIER.x - 56, 372, 112, 128); for (let y = 376; y < 498; y += 13) { g.fillStyle(y % 2 ? 0x7a5c3a : 0x8a6a44, 1); g.fillRect(PIER.x - 52, y, 104, 11); }
    // The tower's foot, and the lamp house.
    g.fillStyle(0x04080a, 0.45); g.fillEllipse(600, 560, 210, 56); for (const [w, h, c] of [[158, 0, 0x101416], [150, 3, 0xe8e0d0]] as const) { g.fillStyle(c, 1); g.beginPath(); g.moveTo(600 - w / 2, 556); g.lineTo(600 - w / 2 + 20, 440 + h); g.lineTo(600 + w / 2 - 20, 440 + h); g.lineTo(600 + w / 2, 556); g.closePath(); g.fillPath(); }
    g.fillStyle(0xb83a2a, 1); g.fillRect(538, 476, 124, 26); g.fillRect(532, 528, 136, 24); g.fillStyle(0xffffff, 0.25); g.fillRect(552, 446, 14, 108); g.fillStyle(0x14100c, 1); g.fillRoundedRect(582, 516, 36, 40, { tl: 18, tr: 18, bl: 0, br: 0 });
    hi.fillStyle(0x101416, 1); hi.fillRoundedRect(546, 428, 108, 16, 5); hi.fillRect(562, 384, 76, 46); hi.fillStyle(oil > 0 ? 0xfff0b0 : 0x2a3030, 1); hi.fillRect(567, 389, 66, 38); hi.fillStyle(0x101416, 1); for (const x of [584, 600, 616]) hi.fillRect(x - 1.5, 389, 3, 38); hi.fillTriangle(552, 386, 648, 386, 600, 352); hi.fillStyle(0xb83a2a, 1); hi.fillTriangle(562, 383, 638, 383, 600, 358);
    if (oil > 0) { // The beam.
      const f = Math.min(1, oil * 4) * (oil < 0.2 ? 0.7 + 0.3 * Math.sin(t * 22) : 1), R = 1100;
      for (const [w, al] of [[WIDTH * 1.25, 0.12], [WIDTH, 0.14], [WIDTH * 0.45, 0.2]] as const) { air.fillStyle(lit ? 0xfff4b8 : 0xffe48a, al * f); air.fillTriangle(LAMP.x, LAMP.y - 12, LAMP.x + Math.cos(a - w) * R, LAMP.y - 12 + Math.sin(a - w) * R, LAMP.x + Math.cos(a + w) * R, LAMP.y - 12 + Math.sin(a + w) * R); }
      air.fillStyle(0xffffff, 0.9 * f); air.fillCircle(LAMP.x, LAMP.y - 12, 13); air.fillStyle(0xfff0b0, 0.3 * f); air.fillCircle(LAMP.x, LAMP.y - 12, 34 + Math.sin(t * 6) * 3);
    }
    if (v.v[6]) { const q = FALSE[v.v[6] - 1]; for (let i = 4; i > 0; i--) { air.fillStyle(0x8aff4a, 0.1); air.fillCircle(q.x, q.y - 20, i * 15 + Math.sin(t * 9) * 3); } air.fillStyle(0xe8ffc8, 1); air.fillCircle(q.x, q.y - 20, 8); arrow(q.x, q.y - 66 + Math.sin(t * 7) * 6, Math.PI / 2, 0x8aff4a); if (v.v[7] > 0) { air.lineStyle(5, 0xfff0b0, 1); air.beginPath(); air.arc(q.x, q.y - 20, 30, -1.57, -1.57 + 6.28 * clamp01(v.v[7] / 1.6)); air.strokePath(); } }
    // Cranks, casks, the oil gauge on the door.
    const goal = aim(v), d = Math.atan2(Math.sin(goal - a), Math.cos(goal - a));
    CRANKS.forEach((c, i) => { rope(g, { x: c.x, y: c.y - 14 }, { x: 600 + (i ? 54 : -54), y: 470 }, 0x8a8a90, 4, 0.92, t); handWheel(g, c.x, c.y - 8, 22, v.v[4 + i] > 0 ? t * (i ? 6 : -6) : 0, 0x3a8ab8); const want = i ? d > 0.09 : d < -0.09; ring(c.x, c.y + 14, 36, want ? 0xffd070 : 0x5a7a8a); arrow(c.x, c.y - 66, i ? 0 : Math.PI, want ? 0xffd070 : 0x5a7a8a, want ? 0.6 + 0.4 * Math.sin(t * 7) : 0.5); });
    for (const [dx, dy] of [[-26, 0], [6, 6], [-10, -20]]) cask(g, CASKS.x + dx, CASKS.y + dy - 6); ring(CASKS.x, CASKS.y + 10, 40, oil < 0.4 ? 0xffd070 : 0x5a7a8a); if (oil < 0.3) arrow(CASKS.x, CASKS.y - 66 + Math.sin(t * 7) * 6, Math.PI / 2, 0xffd070);
    hi.fillStyle(0x0a0608, 0.9); hi.fillRoundedRect(676, 446, 18, 92, 5); hi.fillStyle(oil < 0.25 ? 0xff5a3a : 0xffc83a, 1); hi.fillRect(680, 450 + 84 * (1 - oil), 10, 84 * oil);
    for (const q of v.th) cask(q[2] === T_CARRIED ? hi : g, q[0], q[1] - (q[2] === T_CARRIED ? 44 : 4)); if (v.carrying(v.mySlot) >= 0) { ring(FILL.x, FILL.y, 40, 0x8affb0); arrow(FILL.x, FILL.y - 44 + Math.sin(t * 6) * 5, Math.PI / 2, 0x8affb0); }
  },
  onFx: (kind, [x, y]) => kind === 'snuff' ? { ms: 700, paint: ({ hi }, k) => spray(hi, x, y - 20, k, 90, 16, 0x8aff4a) } : { ms: 500, paint: ({ air }, k) => { air.fillStyle(0xffd070, 0.6 * (1 - k)); air.fillCircle(x, y - 12, 30 + k * 120); } },
};
const ROCKS: [number, number, number][] = [[1090, 230, 52], [900, 60, 46], [700, 310, 50], [690, 170, 40], [470, 100, 44], [440, 210, 40], [130, 220, 46], [340, 340, 34], [60, 340, 40], [1000, 330, 38]];
const shelf = (t: number): Pt[] => wobble(600, 520, 760, 128, t, 3, 0.02);
/** Where the beam ought to be: on the false light if there is one, a shade ahead of her if not. */
function aim(v: View): number { return bearing(v.v[6] ? FALSE[v.v[6] - 1] : shipAt(v.v[2] + 0.008)); }
function aheadDir(h: Host): number { const d = bearing(shipAt(h.v[2] + 0.08)) - h.v[0]; return Math.atan2(Math.sin(d), Math.cos(d)); }
function cask(g: G, x: number, y: number): void { g.fillStyle(0x140e08, 1); g.fillRoundedRect(x - 14, y - 18, 28, 36, 8); g.fillStyle(0xb8742c, 1); g.fillRoundedRect(x - 11, y - 15, 22, 30, 6); g.fillStyle(mixC(0xb8742c, 0xffffff, 0.35), 1); g.fillRect(x - 7, y - 12, 4, 24); g.fillStyle(0x3a3a40, 1); g.fillRect(x - 12, y - 8, 24, 4); g.fillRect(x - 12, y + 5, 24, 4); g.fillStyle(0xffd070, 1); g.fillCircle(x + 2, y, 4); }
/** The Second Tide, coming in through the rocks. */
function hulk(g: G, x: number, y: number, a: number, t: number, lit: boolean, hull: number): void {
  const s = Math.cos(a) < 0 ? -1 : 1, b = Math.sin(t * 1.7) * 3, q = 0.62 + y / 900, c = lit ? 0 : 0.35, dk = (n: number) => mixC(n, 0x0a1a24, c);
  g.fillStyle(0xd8f4ff, 0.4); g.fillEllipse(x, y + 18 * q, 150 * q, 20 * q);
  const P = (px: number, py: number): Pt => ({ x: x + s * px * q, y: y + b + py * q });
  const poly = (col: number, pts: [number, number][]) => fillPts(g, pts.map(([px, py]) => P(px, py)), dk(col), 1);
  poly(0x100a08, [[-70, -14], [78, -20], [54, 24], [-52, 24]]); poly(0x6a3a28, [[-66, -11], [72, -16], [51, 20], [-49, 20]]); poly(0x2a8a9a, [[-65, -8], [68, -13], [64, -5], [-62, 0]]);
  for (const [mx, h] of [[-24, 92], [20, 104]] as const) { poly(0x2a1a10, [[mx - 3, -h], [mx + 3, -h], [mx + 3, -10], [mx - 3, -10]]); poly(0xe8dcc0, [[mx - 24, -h + 10], [mx + 18, -h + 10], [mx + 30, -h * 0.55], [mx + 20, -20], [mx - 26, -20]]); poly(0xd0bf98, [[mx - 24, -h * 0.55], [mx + 30, -h * 0.55], [mx + 20, -20], [mx - 26, -20]]); }
  if (hull < 0.5) { const p = P(-10, 6); g.fillStyle(0x0a0608, 1); g.fillEllipse(p.x, p.y, 26 * q, 14 * q); }
  for (let i = -2; i <= 2; i++) { const p = P(i * 20, 6); g.fillStyle(0xffd070, 0.9); g.fillCircle(p.x, p.y, 3 * q); }
}
/** Painted once under the moving parts. */
export function seaRoom(g: G): void { g.fillStyle(0x0a2a40, 1); g.fillRect(0, 0, 1200, 800); }
