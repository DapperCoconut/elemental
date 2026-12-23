import { mixC, mulberry, type G } from '../../../../isles/art/IsleArt';
import { dist, isleHusk, type Job, type Paint, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_GROUND, type Pt } from '../../JourneyTypes';
import { bolt, nearFirst, nudge, on, share, toSwitch } from './grid';

const READER = isleHusk('electricity', 'reader'), EARTHED = isleHusk('electricity', 'earthed');

// ── 1. The service lift ──────────────────────────────────────────────

export const CAGE = { x: 190, y: 224, w: 820, h: 366 };
const GATES: Pt[] = [{ x: 850, y: 252 }, { x: 610, y: 560 }], STOPS = [0.34, 0.69], DEEP = 3400;

/** The cage itself, painted once. The shaft goes past it in `lift`. */
export function cageRoom(g: G): void {
  g.fillStyle(0x0b0910, 1); g.fillRect(-20, -20, 1240, 860);
  const { x, y, w, h } = CAGE;
  g.fillStyle(0x040408, 1); g.fillRoundedRect(x - 16, y - 16, w + 32, h + 40, 12);
  g.fillStyle(0x7a4a28, 1); g.fillRoundedRect(x - 12, y - 12, w + 24, h + 32, 10); g.fillStyle(0xc8844a, 1); g.fillRoundedRect(x - 12, y - 12, w + 24, h + 24, 10); g.fillStyle(0xffc890, 1); g.fillRect(x - 6, y - 10, w + 12, 2);
  g.fillStyle(0x1a1c24, 1); g.fillRect(x, y, w, h);
  const r = mulberry(41);
  for (let px = x; px < x + w; px += 82) for (let py = y; py < y + h; py += 61) { const c = [0x2c303c, 0x323644, 0x282c38][Math.floor(r() * 3)]; g.fillStyle(c, 1); g.fillRect(px + 2, py + 2, 78, 57); g.fillStyle(mixC(c, 0xffffff, 0.12), 1); g.fillRect(px + 2, py + 2, 78, 2); for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) { g.fillStyle(0x11131a, 0.8); g.fillEllipse(px + 13 + a * 13.5 + (b % 2) * 5, py + 12 + b * 12, 7, 3); } for (const [dx, dy] of [[6, 6], [75, 6], [6, 53], [75, 53]]) { g.fillStyle(0x6a6474, 1); g.fillCircle(px + dx, py + dy, 1.8); } if (r() < 0.2) { g.fillStyle(0x7a4a28, 0.25); g.fillEllipse(px + 40, py + 30, 50, 30); } }
  // Her cypher in the floor: this was the Empress's own lift.
  const cx = 730, cy = 410; g.lineStyle(7, 0x7a4a28, 1); g.strokeCircle(cx, cy, 74); g.lineStyle(3, 0xd89a5a, 1); g.strokeCircle(cx, cy, 74); g.strokeCircle(cx, cy, 62); g.fillStyle(0xc8844a, 0.9); g.beginPath(); for (const [i, [dx, dy]] of [[8, -46], [-22, 6], [-3, 6], [-10, 46], [24, -10], [4, -10]].entries()) if (i) g.lineTo(cx + dx, cy + dy); else g.moveTo(cx + dx, cy + dy); g.closePath(); g.fillPath();
  // The torn side, where they get on.
  for (let i = 0; i < 9; i++) { const py = y + 60 + i * 29; g.fillStyle(0x040408, 1); g.fillTriangle(x - 14, py - 14, x + 14 + (i % 3) * 14, py, x - 14, py + 14); g.fillStyle(0x7a4a28, 1); g.fillTriangle(x - 14, py - 14, x + 4 + (i % 3) * 13, py - 3, x - 14, py - 4); }
  for (const gt of GATES) { const up = gt.y < 400, gy = up ? y - 12 : y + h - 6; g.fillStyle(0x0a0a10, 1); g.fillRect(gt.x - 62, gy, 124, 20); }
}

function shaft({ g, text }: Paint, k: number, t: number): void {
  const off = k * DEEP, { x: dx, y: dy, w: dw, h: dh } = CAGE, L = dx - 18, R = dx + dw + 18, T = dy - 18, B = dy + dh + 26;
  // One band across the whole shaft, less where the cage is.
  const band = (y: number, h: number, c: number, a = 1): void => {
    g.fillStyle(c, a); g.fillRect(-20, y, L + 20, h); g.fillRect(R, y, 1220 - R, h);
    const up = Math.min(y + h, T) - y; if (up > 0) g.fillRect(L, y, R - L, up); const d0 = Math.max(y, B); if (y + h > d0) g.fillRect(L, d0, R - L, y + h - d0);
  };
  band(-20, 860, 0x100c14);
  const P = 118;
  for (let n = Math.floor(off / P) - 1; n * P - off < 840; n++) {
    const y = n * P - off, storey = ((n % 6) + 6) % 6 === 0;
    band(y, 58, 0x1b1420); band(y, 3, 0x2c2030);
    if (!storey) { band(y + 64, 40, 0x2a140a); band(y + 66, 34, 0xa85c2c); band(y + 69, 9, 0xe09a5c); band(y + 71, 2, 0xffd8a0); band(y + 90, 7, 0x6a3418); }
    for (const [x0, s] of [[20, 1], [1180, -1]] as const) for (let i = 0; i < 3; i++) { const x = x0 + s * i * 58; if (!storey) { g.fillStyle(0x5a2c14, 1); g.fillCircle(x, y + 83, 4); g.fillStyle(0xf0b880, 1); g.fillCircle(x - 1, y + 82, 1.8); } else { // A gallery, and what is left on the treadwheels.
      g.fillStyle(0x06060a, 1); g.fillRoundedRect(x - 25, y + 2, 50, 96, { tl: 24, tr: 24, bl: 0, br: 0 }); g.fillStyle(0xc86a2a, 0.75 + 0.1 * Math.sin(t * 9 + i)); g.fillRoundedRect(x - 20, y + 7, 40, 88, { tl: 20, tr: 20, bl: 0, br: 0 }); g.fillStyle(0xffb860, 0.5); g.fillEllipse(x, y + 66, 34, 46);
      g.lineStyle(4, 0x1a0c08, 1); g.strokeCircle(x, y + 66, 19); for (let q = 0; q < 3; q++) { const a = t * 1.4 + q * 1.047; g.lineStyle(2, 0x1a0c08, 1); g.lineBetween(x - Math.cos(a) * 19, y + 66 - Math.sin(a) * 19, x + Math.cos(a) * 19, y + 66 + Math.sin(a) * 19); } g.fillStyle(0x1a0c08, 1); g.fillCircle(x + Math.sin(t * 5 + n + i) * 2, y + 71, 8); } }
    if (storey) { band(y + 98, 10, 0x040408); band(y + 98, 5, 0x6a4a3a); text(`fl${((n / 6) % 3 + 3) % 3}`, 600, y + 40, `STOREY ${Math.max(1, 9 - Math.round(n / 6))}`, 22, '#c8844a', y < T - 60 || y > B - 20 ? 0.9 : 0); }
  }
  // Guide rails, ropes, and the counterweight on its way up as you go down.
  for (const x of [L - 26, R + 26]) { g.fillStyle(0x08080c, 1); g.fillRect(x - 9, -20, 18, 860); g.fillStyle(0x4a4654, 1); g.fillRect(x - 6, -20, 12, 860); g.fillStyle(0x8a8496, 1); g.fillRect(x - 6, -20, 3, 860); for (let y = -(off % 70); y < 840; y += 70) { g.fillStyle(0x1a1820, 1); g.fillRect(x - 8, y, 16, 5); } }
  const cw = 1500 - off * 0.62; g.fillStyle(0x08080c, 1); g.fillRect(118 - 3, -20, 6, Math.max(0, cw + 20)); g.fillRoundedRect(82, cw, 72, 150, 6); g.fillStyle(0x5a5464, 1); g.fillRoundedRect(86, cw + 4, 64, 142, 4); for (let i = 0; i < 5; i++) { g.fillStyle(0x3a3644, 1); g.fillRect(90, cw + 12 + i * 26, 56, 20); g.fillStyle(0x8a8496, 1); g.fillRect(90, cw + 12 + i * 26, 56, 2); }
}

/** v: [how far down 0–1, speed, waiting at a landing 0/1, gate north, gate south, landings passed]. */
export const lift: Script = {
  name: 'the lift that runs on the same wire as the fence',
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 0); h.tally(0, 3); },
  tick: (h) => {
    const v = h.v, alone = h.party === 1, go = on(h, 'lift') && !v[2];
    v[1] += ((go ? 1 : 0) - v[1]) * Math.min(1, h.dt * 2.4);
    if (!v[2]) v[0] = Math.min(1, v[0] + (v[1] * h.dt) / 30);
    if (v[1] > 0.4 && h.rnd() < h.dt * 1.4) h.sfx('gear-turn', 0.35);
    if (v[5] < 2 && v[0] >= STOPS[v[5]]) {
      v[2] = 1; v[5]++; v[3] = v[4] = 0; v[1] = 0; h.sfx('clang', 1); h.tally(v[5], 3); h.fx('jolt');
      h.say(v[5] === 1 ? 'A landing. Both gates have sprung. She will not move till they are BOTH shut.' : 'Another one! Same again, both together!');
      h.summon(EARTHED); h.summon(v[5] === 1 ? null : READER); if (!alone) h.summon(null);
    }
    if (v[2]) {
      for (const i of [3, 4]) v[i] = Math.max(0, v[i] - h.dt / (alone ? 16 : 3.6));
      if (Math.min(v[3], v[4]) > (alone ? 0.72 : 0.93)) { v[2] = 0; h.sfx('chain', 1); h.shards(1); h.say(v[5] === 1 ? 'Shut. Give the lift its power back!' : 'That is the last. Down!'); }
    }
    h.progress(v[0]);
    if (v[0] >= 1) { h.sfx('clang', 1); h.done(); }
  },
  focus: (v, _w, see) => { if (v.v[2]) GATES.forEach((q, i) => see(i, q.x, q.y, 'Haul the gate shut, and hold it', v.v[3 + i], 72)); },
  use: (h, i, p) => { h.v[3 + i] = Math.min(1, h.v[3 + i] + (h.dt / 1.25) * p.rate); if (h.rnd() < h.dt * 2) h.sfx('chain', 0.3); },
  jobs: (h, p) => {
    const v = h.v;
    if (!v[2]) return share(h, 'lift', 'fence');
    const g = GATES.map((q, i): Job => ({ key: `gate${i}`, ...q, work: true }));
    if (h.party > 1) return [...nearFirst(p, g), ...toSwitch(h, 'fence')];
    const here = [0, 1].find((i) => dist(p, GATES[i]) < 74);
    return [g[here !== undefined && v[3 + here] < 0.97 ? here : v[3] <= v[4] ? 0 : 1]];
  },
  anchor: () => ({ x: 640, y: 420, r: 150 }),
  goal: (v) => (v.v[2] ? (v.v[3] > 0.5) !== (v.v[4] > 0.5) ? 'Somebody on the other gate!' : 'Haul BOTH gates shut, together' : !on(v, 'lift') ? 'The lift has no power' : null),
  paint: (p) => {
    const { g, hi, v, t, ring, arrow, bar } = p, [k, sp, stop, a, b] = v.v; shaft(p, k, t);
    // Four ropes, humming when she runs.
    for (const [x, y] of [[214, 212], [986, 212]]) for (const o of [-5, 5]) { const q = sp > 0.2 ? Math.sin(t * 50 + o) * 1.2 : 0; hi.lineStyle(5, 0x08080c, 1); hi.lineBetween(x + o + q, -20, x + o, y); hi.lineStyle(2.4, 0x9a94a4, 1); hi.lineBetween(x + o + q, -20, x + o, y); }
    GATES.forEach((q, i) => {
      const up = q.y < 400, y = up ? 222 : 594, sh = stop ? [a, b][i] : 1, half = 58;
      if (stop) { g.fillStyle(0xffb860, 0.14 + 0.05 * Math.sin(t * 6)); g.fillTriangle(q.x - 50, y, q.x + 50, y, q.x, y + (up ? 130 : -130)); }
      for (const s of [-1, 1]) for (let n = 0; n < 5; n++) { // Two leaves of lattice.
        const x0 = q.x + s * (half - (n * half * sh) / 5), x1 = q.x + s * (half - ((n + 1) * half * sh) / 5), top = y - 34; for (const [w, c] of [[4.4, 0x0a0a0e], [2.2, 0xd8a060]] as const) { hi.lineStyle(w, c, 1); hi.lineBetween(x0, top, x1, y); hi.lineBetween(x0, y, x1, top); }
      }
      hi.fillStyle(0x0a0a0e, 1); hi.fillRect(q.x - half - 6, y - 40, 7, 46); hi.fillRect(q.x + half - 1, y - 40, 7, 46); hi.fillStyle(0xb8823c, 1); hi.fillRect(q.x - half - 4, y - 39, 3, 44); hi.fillRect(q.x + half + 1, y - 39, 3, 44);
      if (stop) { ring(q.x, q.y + 6, 40, sh > 0.93 ? 0x8affb0 : 0xffd070); arrow(q.x, q.y + (up ? 62 : -78) + Math.sin(t * 5) * 5, up ? -Math.PI / 2 : Math.PI / 2, 0xffd070); bar(q.x, q.y + (up ? 34 : -52), 70, sh, sh > 0.93 ? 0x8affb0 : 0xffd070); }
    });
    // How far to the bottom: a brass car on a brass rail.
    const rx = 962; hi.fillStyle(0x08080c, 0.95); hi.fillRoundedRect(rx - 12, 290, 24, 230, 8); hi.fillStyle(0xb8823c, 1); hi.fillRect(rx - 2, 300, 4, 210); for (const q of [0, ...STOPS, 1]) { hi.fillStyle(q <= k ? 0x8affb0 : 0xe8dcc0, 1); hi.fillRect(rx - 8, 299 + q * 210, 16, 3); } hi.fillStyle(0x0a0a0e, 1); hi.fillRoundedRect(rx - 11, 291 + k * 210, 22, 19, 4); hi.fillStyle(on(v, 'lift') ? 0xffb060 : 0x8a8496, 1); hi.fillRoundedRect(rx - 8, 294 + k * 210, 16, 13, 3);
    if (!stop) nudge(p, 'lift');
  },
  onFx: () => ({ ms: 380, paint: ({ hi }, k) => { for (let i = 0; i < 18; i++) { const x = 220 + ((i * 97) % 760), s = i % 2 ? 1 : -1; hi.fillStyle(0xffd890, 1 - k); hi.fillCircle(x, (s > 0 ? 592 : 220) + s * k * 60 + k * k * 40, 3.4 * (1 - k)); } } }),
};

// ── 2. The human chain ───────────────────────────────────────────────

/** Where the current starts, and the bolt it has to reach. */
export const CHAIN: [Pt, Pt][] = [[{ x: 96, y: 206 }, { x: 536, y: 112 }], [{ x: 1104, y: 206 }, { x: 664, y: 112 }], [{ x: 600, y: 566 }, { x: 600, y: 112 }]];
/** Copper men the overseers used, for measuring the shock. */
const MEN: Pt[] = [{ x: 440, y: 300 }, { x: 770, y: 200 }, { x: 700, y: 640 }], JUMP = 124, SLOTS = 4;
const slot = (v: View, i: number): Pt => { const [a, b] = CHAIN[Math.min(2, v.v[0])]; return { x: a.x + ((b.x - a.x) * (i + 1)) / (SLOTS + 1), y: a.y + ((b.y - a.y) * (i + 1)) / (SLOTS + 1) }; };

/** Any body will do: the shortest way for the current to get there, hand to hand. Read by everybody. */
function route(v: View): { at: Pt; id: number; husk: number }[] | null {
  const [a, b] = CHAIN[Math.min(2, v.v[0])], nodes: { at: Pt; id: number; husk: number }[] = [{ at: a, id: -1, husk: -1 }];
  for (const q of v.everyone()) nodes.push({ at: { x: q.x, y: q.y }, id: q.id, husk: -1 });
  for (const q of v.th) if (q[2] === T_GROUND) nodes.push({ at: { x: q[0], y: q[1] }, id: -1, husk: -1 });
  v.husks.forEach((k, i) => { if (k.active) nodes.push({ at: { x: k.x, y: k.y }, id: -1, husk: i }); });
  const from = new Array<number>(nodes.length).fill(-2), queue = [0]; from[0] = -1;
  while (queue.length) {
    const i = queue.shift()!;
    if (dist(nodes[i].at, b) < JUMP) { const out = [{ at: b, id: -1, husk: -1 }]; for (let n = i; n >= 0; n = from[n]) out.unshift(nodes[n]); return out; }
    nodes.forEach((q, n) => { if (from[n] === -2 && dist(q.at, nodes[i].at) < JUMP) { from[n] = i; queue.push(n); } });
  }
  return null;
}

/** v: [bolts drawn, how far this one is 0–1, is it flowing]. th: the copper men. */
export const chain: Script = {
  name: 'hand to hand from the jar to the lock',
  crew: 3,
  begin: (h) => { h.v.push(0, 0, 0); for (const q of MEN) h.th.push([q.x, q.y, T_GROUND, 0]); h.tally(0, 3); },
  tick: (h) => {
    const v = h.v, r = route(h), flow = !!r && on(h, 'jars');
    if (flow && !v[2]) h.sfx('plasma-arc', 0.8);
    v[2] = flow ? 1 : 0;
    if (!flow) v[1] = Math.max(0, v[1] - h.dt / 26); else v[1] += h.dt / 6.4;
    if (flow && Math.floor(h.age * 1.5) !== Math.floor((h.age - h.dt) * 1.5)) {
      h.sfx('zap', 0.45);
      for (const q of r!) { if (q.id >= 0) h.hurt(q.id, h.party === 1 ? 2 : 4); if (q.husk >= 0) { const k = h.husks[q.husk]; k?.takeForeignDamage(k.maxHp * 0.3); } }
    }
    h.progress((v[0] + Math.min(1, v[1])) / 3);
    if (v[1] < 1) return;
    const at = CHAIN[v[0]][1]; h.fx('bolt', at.x, at.y); h.sfx('clang', 1); h.shards(1); v[0]++; v[1] = 0; h.tally(v[0], 3);
    if (v[0] >= 3) { h.done(); return; }
    h.say(v[0] === 1 ? 'One bolt! Other side now. Bring the copper men, they do not complain.' : 'Two! The last one is up the middle. Mind the bus bar.');
    h.summon(READER); h.summon(null);
  },
  focus: (v, who, see) => {
    const mine = v.carrying(who), me = v.whereIs(who);
    if (mine >= 0) { if (me) see(50, me.x, me.y, 'Stand him here'); return; }
    v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(i, q[0], q[1], 'Carry the copper man'); });
  },
  use: (h, k, p) => {
    if (k === 50) { const i = h.carrying(p.id); if (i >= 0 && (p.tap || p.bot)) { h.drop(i); h.sfx('clang', 0.4); } return; }
    // Not straight back up again with the key still down.
    const q = h.th[k], placed = [0, 1, 2, 3].some((i) => dist(slot(h, i), { x: q[0], y: q[1] }) < 44);
    if (p.tap || (!placed && dist(p, { x: q[0], y: q[1] }) > 26) || (p.bot && !placed)) h.take(k, p.id);
  },
  jobs: (h, p) => {
    const filled = (i: number): boolean => h.th.some((q) => q[2] === T_GROUND && dist(slot(h, i), { x: q[0], y: q[1] }) < 46);
    const open = [3, 2, 1, 0].filter((i) => !filled(i)), out: Job[] = [];
    if (h.carrying(p.id) >= 0) { const c = h.th.filter((q) => q[2] === T_CARRIED), n = c.findIndex((q) => Math.floor(q[3] / 1000) === p.id), s = slot(h, open[Math.min(n, open.length - 1)] ?? 1); return [{ key: `put${p.id}`, ...s, work: dist(p, s) < 18, near: 9 }]; }
    const sw = share(h, 'jars', 'fence');
    if (h.party > 1 || dist(p, { x: 375, y: 460 }) < 200 || h.v[2]) out.push(...sw);
    const loose = h.th.map((q, i) => ({ x: q[0], y: q[1], i, g: q[2] === T_GROUND })).filter((q) => q.g && ![0, 1, 2, 3].some((i) => dist(slot(h, i), q) < 46)), held = h.th.filter((q) => q[2] === T_CARRIED).length;
    out.push(...nearFirst(p, loose.slice(0, Math.max(0, open.length - held)).map((q): Job => ({ key: `haul${q.i}`, x: q.x, y: q.y, work: true, near: 20 }))));
    if (h.party === 1 && !out.length) out.push(...toSwitch(h, 'jars'));
    for (const i of open.slice(held)) out.push({ key: `stand${i}`, ...slot(h, i), near: 12 });
    if (!out.some((q) => q.key.startsWith('haul'))) out.push(...sw);
    return out;
  },
  speed: (v, who) => (who >= 0 && v.carrying(who) >= 0 ? 0.8 : 1),
  anchor: (h) => ({ ...slot(h, 1), r: 170 }),
  goal: (v) => (v.v[2] ? 'It is going through you. HOLD STILL!' : route(v) ? 'The chain is made. Give the jars their power!' : null),
  paint: (p) => {
    const { g, hi, air, v, t, ring, bar } = p, n = Math.min(2, v.v[0]), [a, b] = CHAIN[n], r = v.st.dn ? null : route(v), flow = !!v.v[2];
    CHAIN.forEach(([s, e], i) => {
      const now = i === n && !v.st.dn;
      // The terminal: a brass knob on a glass stack.
      g.fillStyle(0x040408, 0.5); g.fillEllipse(s.x, s.y + 20, 58, 18); for (let q = 0; q < 3; q++) { g.fillStyle(0x0a0a10, 1); g.fillEllipse(s.x, s.y + 14 - q * 10, 42 - q * 5, 15); g.fillStyle([0x5a9a90, 0x7ac0b0, 0x9ae0d0][q], 1); g.fillEllipse(s.x, s.y + 13 - q * 10, 37 - q * 5, 11); } g.fillStyle(0x0a0a10, 1); g.fillCircle(s.x, s.y - 20, 16); g.fillStyle(now ? 0xffb860 : 0x8a5a34, 1); g.fillCircle(s.x, s.y - 20, 13.5); g.fillStyle(0xfff0d0, 0.9); g.fillCircle(s.x - 4, s.y - 25, 4);
      // The bolt in the door.
      const back = i < v.v[0]; g.fillStyle(0x0a0a10, 1); g.fillRoundedRect(e.x - 21, e.y - 46, 42, 38, 5); g.fillStyle(back ? 0x3a6a4a : 0xb8823c, 1); g.fillRoundedRect(e.x - 18, e.y - 43, 36, 32, 4); g.fillStyle(0x0a0a10, 1); g.fillRect(e.x - 5, e.y - 40, 10, 26); g.fillStyle(back ? 0x8affb0 : now ? 0xffd070 : 0xd8d0c8, 1); g.fillRect(e.x - 3, e.y - 38 - (back ? 9 : 0), 6, 22); if (now) bar(e.x, e.y - 52, 60, v.v[1], 0x8affb0);
    });
    if (!v.st.dn) for (let i = 0; i < SLOTS; i++) { // Where bodies want to be.
      const s = slot(v, i), full = [...v.everyone(), ...v.th.filter((q) => q[2] === T_GROUND).map((q) => ({ x: q[0], y: q[1] }))].some((q) => dist(q, s) < 46);
      ring(s.x, s.y + 12, 27, full ? 0x8affb0 : 0xffd070); if (!full) for (const o of [-6, 6]) { g.fillStyle(0xffd070, 0.45 + 0.25 * Math.sin(t * 5 + i)); g.fillEllipse(s.x + o, s.y + 12, 8, 13); }
      const q = i ? slot(v, i - 1) : a; for (let k = 1; k < 6; k++) { g.fillStyle(0xffd070, 0.3); g.fillCircle(q.x + ((s.x - q.x) * k) / 6, q.y + ((s.y - q.y) * k) / 6 + 12, 2); }
    }
    for (const q of v.th) copperMan(q[2] === T_CARRIED ? hi : g, q[0], q[1] - (q[2] === T_CARRIED ? 34 : 6), t, flow && !!r?.some((s) => s.at.x === q[0] && s.at.y === q[1]));
    if (r) for (let i = 1; i < r.length; i++) { const s = r[i - 1].at, e = r[i].at; if (flow) for (let q = 0; q < 2; q++) bolt(air, { x: s.x, y: s.y - 6 }, { x: e.x, y: e.y - 6 }, Math.floor(t * 20) + i * 7 + q * 31, 3 - q, 0xffc070, 0.95, 12); else { hi.lineStyle(2.5, 0x8affb0, 0.35 + 0.2 * Math.sin(t * 8)); hi.lineBetween(s.x, s.y, e.x, e.y); } }
    else if (!v.st.dn) for (let i = 0; i < 2; i++) bolt(air, { x: a.x, y: a.y - 20 }, { x: a.x + Math.cos(t * 2 + i * 3) * 34, y: a.y - 20 + Math.sin(t * 3 + i * 3) * 26 }, Math.floor(t * 12) + i, 1.4, 0xffc070, on(v, 'jars') ? 0.9 : 0.25, 6);
    void b; if (r) nudge(p, 'jars', 0x8affb0);
  },
  onFx: (_k, [x, y]) => ({ ms: 700, paint: ({ hi, air }, k) => { for (let i = 0; i < 16; i++) { const a = i * 0.8, d = k * (50 + (i % 4) * 22); hi.fillStyle(i % 2 ? 0xffd070 : 0x8affb0, 1 - k); hi.fillCircle(x + Math.cos(a) * d, y - 26 + Math.sin(a) * d * 0.7 + k * k * 50, 5 * (1 - k)); } air.lineStyle(5 * (1 - k), 0x8affb0, 1 - k); air.strokeCircle(x, y - 26, 20 + k * 60); } }),
};

/** A tailor's dummy in copper, with a face somebody has drawn on. */
function copperMan(g: G, x: number, y: number, t: number, lit: boolean): void {
  const c = lit ? 0xffc070 : 0xc87a42;
  g.fillStyle(0x040408, 0.45); g.fillEllipse(x, y + 28, 38, 11); g.fillStyle(0x140c0a, 1); g.fillEllipse(x, y + 25, 32, 11); g.fillStyle(0x4a3a34, 1); g.fillEllipse(x, y + 23.5, 27, 7); g.fillStyle(0x140c0a, 1); g.fillRect(x - 3.5, y + 8, 7, 17);
  g.fillStyle(0x140c0a, 1); g.fillCircle(x, y, 21); g.fillStyle(c, 1); g.fillCircle(x, y, 18.5); g.fillStyle(mixC(c, 0xffffff, 0.4), 1); g.fillEllipse(x - 6, y - 8, 14, 9);
  g.lineStyle(1.6, mixC(c, 0x000000, 0.45), 1); g.beginPath(); g.moveTo(x, y - 18); g.lineTo(x, y + 18); g.strokePath(); for (const q of [-13, 0, 13]) { g.fillStyle(mixC(c, 0x000000, 0.45), 1); g.fillCircle(x + 9, y + q * 0.6, 1.4); }
  for (const s of [-1, 1]) { const w = lit ? Math.sin(t * 40 + s) * 2 : 0; g.fillStyle(0x140c0a, 1); g.fillCircle(x + s * 24, y + 4 + w, 7.5); g.fillStyle(c, 1); g.fillCircle(x + s * 24, y + 4 + w, 5.6); g.fillStyle(0xffffff, 1); g.fillCircle(x + s * 6, y - 2, 4.6); g.fillStyle(0x140c0a, 1); g.fillCircle(x + s * 6 + (lit ? 0 : 1), y - 2, lit ? 1.4 : 2.3); }
  g.lineStyle(1.8, 0x140c0a, 1); g.beginPath(); g.arc(x, y + 6, 5, lit ? Math.PI + 0.3 : 0.3, lit ? -0.3 : Math.PI - 0.3); g.strokePath();
}
