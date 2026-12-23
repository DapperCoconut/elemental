import type { G } from '../../../../isles/art/IsleArt';
import type { NpcLook } from '../../../../isles/IslesTypes';
import { along, clamp01, dist, isleHusk, type Host, type Job, type Script } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { spray } from '../kit';
import { GOLD, links } from './art';
import { TANSY, nearFirst } from './slough';
import { dose } from './venom';

const HOLLOW = isleHusk('slime', 'hollow'), TURNKEY = isleHusk('slime', 'turnkey');
const long = (p: Pt[]): number => p.slice(1).reduce((n, q, i) => n + dist(q, p[i]), 0);

// ── 5. The bearers ───────────────────────────────────────────────────

/** Down the lane to a hole somebody has dug; and then, quickly, the other way. */
const TO_GRAVE: Pt[] = [{ x: 240, y: 170 }, { x: 240, y: 615 }, { x: 660, y: 615 }], TO_TANSY: Pt[] = [{ x: 660, y: 615 }, { x: 880, y: 615 }, { x: 880, y: 130 }, { x: 1010, y: 130 }];
const L1 = long(TO_GRAVE), L2 = long(TO_TANSY), GRAVE: Pt = { x: 742, y: 612 };
const pathOf = (v: number[]): Pt[] => (v[1] ? TO_TANSY : TO_GRAVE), lengthOf = (v: number[]): number => (v[1] ? L2 : L1);
const coffinAt = (v: number[]): Pt & { a: number } => { const k = v[0] / lengthOf(v), p = along(pathOf(v), k), q = along(pathOf(v), Math.min(1, k + 0.02)), r = along(pathOf(v), Math.max(0, k - 0.02)); return { ...p, a: Math.atan2(q.y - r.y, q.x - r.x) }; };
/** Four corners: front left, front right, back left, back right. */
const handle = (v: number[], i: number): Pt => { const c = coffinAt(v), f = i < 2 ? 36 : -36, s = i % 2 ? 36 : -36; return { x: c.x + Math.cos(c.a) * f - Math.sin(c.a) * s, y: c.y + Math.sin(c.a) * f + Math.cos(c.a) * s }; };
/** v: [how far along, which road, tilt −1…1, who has each corner (id + 1), how long since they let go ×4, its speed x, y, set down (s), knocks]. */
export const bearers: Script = {
  name: 'bear the coffin on many hands',
  crew: 2,
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1.5, 0); },
  tick: (h) => {
    const v = h.v, c = coffinAt(v);
    for (let i = 0; i < 4; i++) { v[7 + i] = Math.max(0, v[7 + i] - h.dt); if (v[7 + i] <= 0) v[3 + i] = 0; }
    v[13] = Math.max(0, v[13] - h.dt);
    const on = [0, 1, 2, 3].filter((i) => v[3 + i]), left = on.filter((i) => i % 2 === 0).length, right = on.length - left;
    // Two on one side and nobody on the other, and he slides.
    const lean = h.party === 1 || !on.length ? 0 : (right - left) / Math.max(2, on.length);
    v[2] += (lean - v[2]) * Math.min(1, h.dt * (v[1] ? 0.85 : 0.6));
    if (Math.abs(v[2]) > 0.86) {
      h.fx('drop', c.x, c.y); h.sfx('stone-slam', 0.9); v[2] = 0; v[13] = 2; for (let i = 3; i < 11; i++) v[i] = 0; h.summon(HOLLOW);
      h.say(v[1] ? ['OW.', 'I have been carried better by the DEAD.', 'One each SIDE. It is a box, not a wheelbarrow!'][Math.floor(h.rnd() * 3)] : 'One each side, or it slides. Pick it up again.', v[1] ? 'The deceased' : undefined);
    }
    const near = h.husks.filter((k) => dist(k, c) < 66).length, go = v[13] > 0 || !on.length ? 0 : (h.party === 1 ? 29 : [0, 15, 29, 37, 45][on.length]) * (near ? 0.45 : 1) * (v[1] ? 1.18 : 1);
    v[0] = Math.min(lengthOf(v), v[0] + go * h.dt); v[11] = Math.cos(c.a) * go; v[12] = Math.sin(c.a) * go;
    if (go && h.rnd() < h.dt * 1.3) h.sfx('footstep', 0.5);
    if (!v[1] && v[0] >= L1) { // Ding.
      v[1] = 1; v[0] = 0; v[2] = 0; v[13] = 5; for (let i = 3; i < 11; i++) v[i] = 0; h.sfx('crystal-chime', 1); h.fx('ding', c.x, c.y); h.shards(2);
      h.say('…That is the bell. The one on the coffin. The one that is for if they are NOT dead.'); h.say('Has it gone? The tax woman. Is she gone?', 'The deceased'); h.say('Bring him HERE! Round by the lane! And do not drop him, he is only mostly dead!', 'Tansy Rue'); h.summon(null); h.summon(TURNKEY);
    }
    if (v[1]) { const was = v[14]; v[14] += h.dt; if (Math.floor(v[14] / 2.6) !== Math.floor(was / 2.6)) h.sfx('crystal-chime', 0.4); for (const [k, s] of [[0.38, 'Eleven years I have not paid the Moult-Tithe. You only have to die the once.'], [0.72, 'Is that a KNEE? Whose knee is that?']] as const) if (v[0] - go * h.dt < L2 * k && v[0] >= L2 * k) h.say(s, 'The deceased'); }
    h.progress((v[0] + (v[1] ? L1 : 0)) / (L1 + L2));
    if (v[1] && v[0] >= L2) h.done();
  },
  focus: (v, who, see) => { if (v.v[13] > 0 && v.v[1] && v.v[0] === 0) return; for (let i = 0; i < 4; i++) if (!v.v[3 + i] || v.v[3 + i] === who + 1) { const p = handle(v.v, i); see(i, p.x, p.y, 'Take a corner', 0, v.v[3 + i] ? 84 : 52); } },
  use: (h, i, p) => { const v = h.v; if (v[13] > 0) return; for (let n = 0; n < 4; n++) if (n !== i && v[3 + n] === p.id + 1) { v[3 + n] = 0; v[7 + n] = 0; } v[3 + i] = p.id + 1; v[7 + i] = 0.35; },
  jobs: (h, p) => {
    const v = h.v, mine = [0, 1, 2, 3].find((i) => v[3 + i] === p.id + 1), at = (i: number): Job => ({ key: `corner${i}`, ...handle(v, i), work: v[13] <= 0, near: 24 });
    if (mine !== undefined) return [at(mine)];
    const l = [0, 2].filter((i) => v[3 + i]).length, r = [1, 3].filter((i) => v[3 + i]).length, free = [0, 1, 2, 3].filter((i) => !v[3 + i]);
    return [...nearFirst(p, free.filter((i) => (l === r ? true : l < r ? i % 2 === 0 : i % 2 === 1)).map(at)), ...nearFirst(p, free.filter((i) => l !== r && (l < r ? i % 2 === 1 : i % 2 === 0)).map(at))];
  },
  anchor: (h) => { const c = coffinAt(h.v); return { x: c.x, y: c.y, r: 130 }; },
  // Hands on it: you go where it goes.
  drift: (v, x, y, who) => { if (who < 0) return null; const i = [0, 1, 2, 3].find((n) => v.v[3 + n] === who + 1); if (i === undefined) return null; const p = handle(v.v, i), d = Math.hypot(p.x - x, p.y - y); return d > 84 ? null : { x: v.v[11] + (p.x - x) * 2.4, y: v.v[12] + (p.y - y) * 2.4 }; },
  goal: (v) => { const on = [3, 4, 5, 6].filter((i) => v.v[i]).length; if (Math.abs(v.v[2]) > 0.45) return 'It is SLIDING. Somebody take the other side!'; return v.v[1] ? (on ? 'He is not dead. Get him to Tansy!' : 'Pick him up again!') : null; },
  paint: ({ g, hi, v, t, ring, arrow, bar, npc }) => {
    const s = v.v, c = coffinAt(s), on = [0, 1, 2, 3].filter((i) => s[3 + i]).length, up = s[13] > 0 || !on ? 0 : 12, path = pathOf(s), l = lengthOf(s);
    for (let d = s[0] + 60; d < l; d += 26) { const p = along(path, d / l); g.fillStyle(s[1] ? 0x8affb0 : 0xd8d0e8, 0.4); g.fillEllipse(p.x, p.y, 9, 5); }
    // The hole, dug by somebody hopeful.
    g.fillStyle(0x0a0806, 1); g.fillEllipse(GRAVE.x, GRAVE.y + 2, 136, 66); g.fillStyle(0x4a3826, 1); g.fillEllipse(GRAVE.x, GRAVE.y, 126, 58); g.fillStyle(0x030302, 1); g.fillEllipse(GRAVE.x, GRAVE.y + 4, 108, 46); g.fillStyle(0x5a4630, 1); g.fillEllipse(GRAVE.x + 64, GRAVE.y - 38, 78, 28); g.fillStyle(0x7a6044, 1); g.fillEllipse(GRAVE.x + 58, GRAVE.y - 44, 50, 14);
    g.lineStyle(6, 0x120e0a, 1); g.lineBetween(GRAVE.x + 80, GRAVE.y - 38, GRAVE.x + 96, GRAVE.y - 92); g.lineStyle(3, 0xa8845a, 1); g.lineBetween(GRAVE.x + 80, GRAVE.y - 38, GRAVE.x + 96, GRAVE.y - 92); if (!s[1]) { ring(GRAVE.x, GRAVE.y, 62, 0xd8d0e8); }
    npc(TANSY, 1062, 118, { look: Math.PI, talking: !!s[1] }); if (s[1]) { ring(1010, 130, 56, 0x8affb0); arrow(1010, 84 + Math.sin(t * 5) * 5, Math.PI / 2, 0x8affb0); }
    box(hi, c, s[2], up, t, !!s[1], s[13] <= 0 && on > 0);
    for (let i = 0; i < 4; i++) { const p = handle(s, i); if (s[3 + i]) { g.fillStyle(0x8affb0, 0.3); g.fillCircle(p.x, p.y, 17); } else { const want = (i % 2 ? 1 : -1) * s[2] < -0.12; ring(p.x, p.y, 21, want ? 0xff7a5a : GOLD); if (!on || want) arrow(p.x, p.y - 34 + Math.sin(t * 5 + i) * 4, Math.PI / 2, want ? 0xff7a5a : GOLD); } }
    if (Math.abs(s[2]) > 0.2) { hi.fillStyle(0x0a0608, 0.85); hi.fillRoundedRect(c.x - 42, c.y - 78, 84, 12, 5); hi.fillStyle(Math.abs(s[2]) > 0.5 ? 0xff5a3a : GOLD, 1); hi.fillCircle(c.x + s[2] * 36, c.y - 72, 6); }
  },
  onFx: (kind, [x, y]) => kind === 'ding' ? { ms: 1500, paint: ({ hi }, k) => { for (let i = 0; i < 4; i++) { const q = clamp01(k * 1.7 - i * 0.2); if (q > 0) { hi.lineStyle(5 * (1 - q), 0xffe08a, 1 - q); hi.strokeCircle(x, y - 50, q * 170); } } } } : { ms: 600, paint: ({ hi }, k) => { spray(hi, x, y, k, 100, 14, 0xb8a078); } },
};
/** The box. `a` along the road, `tilt` which way he is sliding, `up` how high they have it. */
function box(g: G, c: Pt & { a: number }, tilt: number, up: number, t: number, alive: boolean, moving: boolean): void {
  const ux = Math.cos(c.a), uy = Math.sin(c.a), vx = -uy, vy = ux, bob = moving ? Math.sin(t * 9) * 2 : 0;
  const P = (f: number, s: number, z: number): Pt => ({ x: c.x + ux * f + vx * s, y: c.y + uy * f + vy * s - z - up - bob + s * tilt * 0.35 });
  const poly = (col: number, a: number, q: Pt[]): void => { g.fillStyle(col, a); g.beginPath(); g.moveTo(q[0].x, q[0].y); for (const p of q) g.lineTo(p.x, p.y); g.closePath(); g.fillPath(); };
  const shape = (e: number, z: number): Pt[] => [P(48 + e, -10 - e, z), P(48 + e, 10 + e, z), P(16, 23 + e, z), P(-50 - e, 13 + e, z), P(-50 - e, -13 - e, z), P(16, -23 - e, z)];
  g.fillStyle(0x030302, 0.45); g.fillEllipse(c.x, c.y + 8, 80 + Math.abs(ux) * 44, 44 + Math.abs(uy) * 60);
  for (const f of [30, -34]) { const p = P(f, -40, 4), q = P(f, 40, 4); g.lineStyle(8, 0x120c08, 1); g.lineBetween(p.x, p.y, q.x, q.y); g.lineStyle(4.5, 0xa8845a, 1); g.lineBetween(p.x, p.y, q.x, q.y); for (const e of [p, q]) { g.fillStyle(0xd8b04a, 1); g.fillCircle(e.x, e.y, 4.5); } }
  poly(0x120c08, 1, shape(4, -4)); for (let z = 0; z < 18; z += 3) poly(z < 6 ? 0x3a2418 : 0x4c3020, 1, shape(1, z)); poly(0x120c08, 1, shape(4, 18));
  const rattle = alive ? Math.max(0, Math.sin(t * 2.4)) * Math.abs(Math.sin(t * 31)) * 5 : 0;
  poly(0x7a4e30, 1, shape(1.5, 20 + rattle)); poly(0x9a6a44, 1, shape(-4, 21 + rattle)); poly(0x7a4e30, 1, shape(-8, 22 + rattle));
  if (rattle > 1.5) for (const s of [-1, 1]) { const e = P(26, s * 5, 17); g.fillStyle(0xffffff, 1); g.fillCircle(e.x, e.y, 3.6); g.fillStyle(0x100c08, 1); g.fillCircle(e.x, e.y, 1.7); }
  const a = P(-18, 0, 23 + rattle), b = P(20, 0, 23 + rattle), d1 = P(8, -9, 23 + rattle), d2 = P(8, 9, 23 + rattle); g.lineStyle(4, 0xe8c86a, 1); g.lineBetween(a.x, a.y, b.x, b.y); g.lineBetween(d1.x, d1.y, d2.x, d2.y);
  for (let i = 0; i < 4; i++) { const p = P(-34 + i * 22, i % 2 ? 7 : -7, 24 + rattle); g.fillStyle([0xe8a0c0, 0xf0f0f0, 0xe8d06a, 0xb8a0e8][i], 1); for (let n = 0; n < 5; n++) g.fillCircle(p.x + Math.cos(n * 1.256) * 3.6, p.y + Math.sin(n * 1.256) * 3, 2.6); g.fillStyle(0x6a4a1a, 1); g.fillCircle(p.x, p.y, 1.8); }
  // The bell, on its little post at the head.
  const q = P(40, 0, 22), sw = alive ? Math.sin(t * 17) * Math.max(0, Math.sin(t * 2.4)) * 7 : Math.sin(t * 2); g.lineStyle(5, 0x120c08, 1); g.lineBetween(q.x, q.y, q.x, q.y - 30); g.lineBetween(q.x, q.y - 30, q.x + 13, q.y - 30); g.lineStyle(2.4, 0xb0b0b8, 1); g.lineBetween(q.x, q.y, q.x, q.y - 30); g.lineBetween(q.x, q.y - 30, q.x + 13, q.y - 30);
  g.fillStyle(0x3a2408, 1); g.fillTriangle(q.x + 13, q.y - 31, q.x + 4 + sw, q.y - 13, q.x + 22 + sw, q.y - 13); g.fillStyle(0xf0c04a, 1); g.fillTriangle(q.x + 13, q.y - 28, q.x + 7 + sw, q.y - 15, q.x + 19 + sw, q.y - 15); g.fillCircle(q.x + 13 + sw * 1.4, q.y - 12, 2.6);
}

// ── 6. Break the chain ───────────────────────────────────────────────

const ANVILS: Pt[] = [{ x: 600, y: 385 }, { x: 225, y: 440 }, { x: 975, y: 610 }], SPAN = 118;
const GANG: { name: string; look: NpcLook; line: string }[] = [
  { name: 'Bess Clasp', look: { body: 0xc88a5a, accent: 0x7a6a5a, hat: 'bandana', size: 1.1 }, line: 'Forty links I forged for that woman. Give me an end. I want to WATCH it go.' },
  { name: 'Dod Arrears', look: { body: 0xe0b088, accent: 0x6a7a5a, hat: 'cap', traits: ['glasses'] }, line: 'I owed her nine moults and a sandwich. I should like to not talk about the sandwich.' },
  { name: 'Little Link', look: { body: 0xd8a070, accent: 0x8a5a7a, hat: 'none', size: 0.74 }, line: 'Do it again! Do MINE again!' },
];
const peg = (n: number, s: number): Pt => ({ x: ANVILS[n].x + s * SPAN, y: ANVILS[n].y + 6 }), block = (n: number): Pt => ({ x: ANVILS[n].x, y: ANVILS[n].y + 40 });
const HIT = [0.26, 0.21, 0.175], READY = 0.84;
const ripe = (v: number[]): boolean => (v[0] === 2 ? v[7] > 0.55 : v[4] > READY);
/** v: [chains broken, this one's link 0–1, left end (s), right end (s), how taut 0–1, hammer's rest (s), glow, how long it has been singing (s)]. */
export const chain: Script = {
  name: 'stretch it and strike it',
  crew: 2,
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 0, 0, 0); h.tally(0, 3); },
  tick: (h) => {
    const v = h.v, n = v[0]; if (n >= 3) return;
    v[2] = Math.max(0, v[2] - h.dt); v[3] = Math.max(0, v[3] - h.dt); v[5] = Math.max(0, v[5] - h.dt); v[6] = Math.max(0, v[6] - h.dt);
    if (n === 1) v[3] = 1; // Bess has that one.
    const both = v[2] > 0 && v[3] > 0, was = v[4];
    v[4] = clamp01(v[4] + (both ? h.dt / 1.5 : -h.dt / 0.6)); if (was < 1 && v[4] >= 1) h.sfx('stretch', 0.8);
    v[7] = v[4] >= 1 ? v[7] + h.dt : 0;
    // Hold it at full stretch too long and it takes itself back.
    if (v[7] > (h.party < 3 ? 5 : 2.7)) {
      v[7] = v[4] = v[2] = v[3] = 0; v[5] = 0.8; h.fx('whip', ANVILS[n].x, ANVILS[n].y); h.sfx('whip', 1);
      for (const s of [-1, 1]) for (const p of h.people) if (p.hold && dist(p, peg(n, s)) < 60) { h.hurt(p.id, 18); h.shove(p.id, -s * 560, 60); }
      h.say(['It got away from you. Hit it when it SINGS.', 'Too long! Pull, sing, HIT. In that order.'][Math.floor(h.rnd() * 2)]);
    }
    h.progress((n + v[1]) / 3);
  },
  focus: (v, _who, see) => { const n = v.v[0]; if (n >= 3) return; for (const s of [-1, 1]) if (!(n === 1 && s > 0)) { const p = peg(n, s); see(s < 0 ? 0 : 1, p.x, p.y, 'Pull it tight', v.v[4], 60); } const b = block(n); see(2, b.x, b.y, ripe(v.v) ? 'STRIKE!' : 'Strike when it sings', v.v[1], 60); },
  use: (h, k, p) => {
    const v = h.v, n = v[0];
    if (k < 2) { v[2 + k] = h.party === 1 ? 8 : h.party === 2 ? 4.5 : 0.35; if (h.rnd() < h.dt * 1.5) h.sfx('chain', 0.4); return; }
    if (!(p.tap || p.bot) || v[5] > 0 || (p.bot && !ripe(v))) return;
    v[5] = 0.95;
    if (!ripe(v)) { h.sfx('clang', 0.6); h.fx('dud', ANVILS[n].x, ANVILS[n].y); h.shove(p.id, 0, 300); v[4] *= 0.5; h.say(n === 2 ? 'This one is cold iron. Wait until it SINGS.' : 'Slack. It just bounced. Pull it tight first!'); return; }
    v[1] += HIT[n] * (v[7] > 1.2 ? 1.45 : 1) * (h.party === 1 ? 1.2 : 1); v[6] = 0.9; v[4] = 0.25; v[7] = 0; h.sfx('hammer-forge', 0.9); h.fx('hit', ANVILS[n].x, ANVILS[n].y);
    if (v[1] < 0.995) return;
    v[1] = 0; v[2] = v[3] = v[4] = 0; v[0]++; h.tally(v[0], 3); h.shards(2); h.sfx('crystal-shatter', 0.9); h.fx('part', ANVILS[n].x, ANVILS[n].y); h.say(GANG[n].line, GANG[n].name);
    if (v[0] >= 3) { h.done(); return; } h.summon(TURNKEY); if (h.party > 2) h.summon(null);
  },
  jobs: (h, p) => {
    const v = h.v, n = v[0]; if (n >= 3) return [];
    const l: Job = { key: 'left', ...peg(n, -1), work: true, near: 16 }, r: Job = { key: 'right', ...peg(n, 1), work: true, near: 16 }, s: Job = { key: 'strike', ...block(n), work: v[5] <= 0 && ripe(v), near: 14 };
    const pulls = n === 1 ? [l] : [l, r];
    if (h.party >= 3) return nearFirst(p, [...pulls, s]);
    if (h.party === 2 && p.bot) return [n === 1 || v[2] <= v[3] ? l : r]; if (h.party === 2 && h.people.some((q) => q.bot)) return [s];
    const low = dist(p, s) < 40 ? 0.5 : h.party === 2 ? 2.2 : 5.2; return [v[2] <= low ? l : n !== 1 && v[3] <= low ? r : s];
  },
  anchor: (h) => ({ x: ANVILS[Math.min(2, h.v[0])].x, y: ANVILS[Math.min(2, h.v[0])].y + 60, r: 180 }),
  goal: (v) => { const n = v.v[0]; if (n >= 3) return null; if (ripe(v.v)) return 'It is singing. HIT IT!'; const a = v.v[2] > 0, b = v.v[3] > 0; return a !== b && n !== 1 ? 'It wants pulling from both ends' : null; },
  paint: ({ g, hi, v, t, ring, arrow, bar, npc }) => {
    ANVILS.forEach((a, n) => {
      const on = v.v[0] === n, done = v.v[0] > n, ta = on ? v.v[4] : 0, sing = on && ripe(v.v), l = peg(n, -1), r = peg(n, 1), who = GANG[n], hum = sing ? Math.sin(t * 70) * 2.4 : 0;
      g.fillStyle(0x05060a, 0.45); g.fillEllipse(a.x, a.y + 14, 104, 28); g.fillStyle(0x100c0a, 1); g.fillRoundedRect(a.x - 27, a.y - 14, 54, 30, 5); g.fillStyle(0x6a4a2e, 1); g.fillRoundedRect(a.x - 24, a.y - 12, 48, 26, 4); for (let i = 0; i < 4; i++) { g.fillStyle(0x4a3018, 1); g.fillRect(a.x - 20 + i * 12, a.y - 10, 2, 22); }
      g.fillStyle(0x0e0e14, 1); g.beginPath(); g.moveTo(a.x - 56, a.y - 38); g.lineTo(a.x + 34, a.y - 42); g.lineTo(a.x + 34, a.y - 26); g.lineTo(a.x + 14, a.y - 20); g.lineTo(a.x + 22, a.y - 8); g.lineTo(a.x - 22, a.y - 8); g.lineTo(a.x - 14, a.y - 20); g.closePath(); g.fillPath(); g.fillStyle(0x5a6070, 1); g.beginPath(); g.moveTo(a.x - 48, a.y - 36); g.lineTo(a.x + 31, a.y - 39); g.lineTo(a.x + 31, a.y - 28); g.lineTo(a.x + 9, a.y - 21); g.lineTo(a.x + 16, a.y - 11); g.lineTo(a.x - 16, a.y - 11); g.lineTo(a.x - 9, a.y - 21); g.closePath(); g.fillPath(); g.fillStyle(0xa8b0c0, 1); g.fillRect(a.x - 44, a.y - 38, 74, 4);
      if (done) { if (n || v.v[0] !== 1) npc(who.look, a.x + (n === 1 ? -70 : 66), a.y - 6 + Math.abs(Math.sin(t * 4 + n)) * -5, { look: Math.PI / 2 }); links(g, { x: a.x - 90, y: a.y + 20 }, { x: a.x - 34, y: a.y + 26 }, 0x7a7a86, 5); links(g, { x: a.x + 34, y: a.y + 28 }, { x: a.x + 92, y: a.y + 18 }, 0x7a7a86, 5); return; }
      npc(who.look, a.x, a.y - 84, { look: Math.PI / 2, cower: !on, talking: sing });
      const c = sing ? 0xffd8a0 : ta > 0.4 ? 0xb8a898 : 0x8a8a96, y = a.y - 42 + hum;
      const pull = (e: Pt, s: number): Pt => ({ x: e.x - s * 12 * (1 - ta), y: e.y - 8 + 12 * (1 - ta) });
      links(hi, pull(l, -1), { x: a.x - 10, y }, c, 34 * (1 - ta), 8); links(hi, { x: a.x + 10, y }, pull(r, 1), c, 34 * (1 - ta), 8);
      const hot = on ? v.v[1] : 0; hi.lineStyle(9, 0x0e0c10, 1); hi.strokeEllipse(a.x, y, 32, 19); hi.lineStyle(5.5, hot > 0.6 ? 0xff8a3a : hot > 0.2 ? 0xe8683a : c, 1); hi.strokeEllipse(a.x, y, 32, 19); if (hot > 0.15) { hi.lineStyle(2.4, 0xfff4c0, 1); for (let i = 0; i < hot * 6; i++) hi.lineBetween(a.x - 12 + i * 5, y - 10, a.x - 9 + i * 5, y - 3); }
      links(g, { x: a.x, y: a.y - 70 }, { x: a.x, y: y - 10 }, 0x7a7a86, 0, 5);
      if (!on) return;
      if (n === 1) npc(GANG[0].look, r.x + 6, r.y, { look: Math.PI, moving: ta > 0.2 });
      const b = block(n), swing = v.v[6] > 0.6 ? (v.v[6] - 0.6) * 3.3 : 0, hx = b.x + 27, hy = b.y - 34; // The hammer, leaning until somebody swings it.
      const an = -0.5 - swing * 1.3; hi.lineStyle(8, 0x100c0a, 1); hi.lineBetween(hx, hy + 30, hx + Math.sin(an) * 44, hy + 30 - Math.cos(an) * 44); hi.lineStyle(4.5, 0xb8906a, 1); hi.lineBetween(hx, hy + 30, hx + Math.sin(an) * 44, hy + 30 - Math.cos(an) * 44); hi.fillStyle(0x0e0e14, 1); hi.fillRoundedRect(hx + Math.sin(an) * 46 - 16, hy + 20 - Math.cos(an) * 46, 32, 20, 4); hi.fillStyle(0x8a94a8, 1); hi.fillRoundedRect(hx + Math.sin(an) * 46 - 13, hy + 22 - Math.cos(an) * 46, 26, 15, 3);
      ring(l.x, l.y + 8, 30, v.v[2] > 0 ? 0x8affb0 : GOLD); if (v.v[2] <= 0) arrow(l.x, l.y - 40 + Math.sin(t * 5) * 5, Math.PI / 2, GOLD); if (n !== 1) { ring(r.x, r.y + 8, 30, v.v[3] > 0 ? 0x8affb0 : GOLD); if (v.v[3] <= 0) arrow(r.x, r.y - 40 + Math.sin(t * 5) * 5, Math.PI / 2, GOLD); }
      ring(b.x, b.y + 8, 30, sing ? 0xff7a3a : 0x8a94a8); if (sing) arrow(b.x - 44, b.y + 6, 0, 0xff7a3a);
      bar(a.x, a.y - 122, 96, v.v[1], 0xff9a4a); hi.fillStyle(0x0a0608, 0.85); hi.fillRoundedRect(a.x - 50, a.y + 64, 100, 11, 4); hi.fillStyle(0x4a3a2a, 1); hi.fillRect(a.x - 47, a.y + 67, 94, 5); const from = n === 2 ? 0.97 : READY; hi.fillStyle(0x8affb0, 0.55); hi.fillRect(a.x - 47 + 94 * from, a.y + 65, 94 * (1 - from) + 2, 9); hi.fillStyle(sing ? 0xffe08a : 0xc8d0e0, 1); hi.fillRect(a.x - 47, a.y + 67, 94 * ta, 5);
      if (sing) for (let i = 0; i < 3; i++) { const u = (t * 1.6 + i / 3) % 1; hi.lineStyle(3 * (1 - u), 0xffe8b0, 1 - u); hi.strokeEllipse(a.x, y, 40 + u * 120, 24 + u * 60); }
    });
  },
  onFx: (kind, [x, y]) => kind === 'whip' ? { ms: 500, paint: ({ hi }, k) => { for (const s of [-1, 1]) links(hi, { x: x + s * 10, y: y - 40 }, { x: x + s * 130, y: y - 40 - Math.sin(k * 3.1) * 120 }, 0xffb08a, -50 * (1 - k), 7); } }
    : kind === 'part' ? { ms: 900, paint: ({ hi }, k) => { spray(hi, x, y - 40, k, 170, 24, 0xffc06a); spray(hi, x, y - 40, k, 90, 12, 0xffffff); } } : { ms: 380, paint: ({ hi }, k) => { spray(hi, x, y - 42, k, kind === 'hit' ? 110 : 44, kind === 'hit' ? 16 : 6, kind === 'hit' ? 0xffb04a : 0xb0b8c8); } },
};

// ── 7. The face that isn't ───────────────────────────────────────────

const SPOTS: Pt[] = [{ x: 440, y: 330 }, { x: 600, y: 285 }, { x: 760, y: 340 }, { x: 760, y: 480 }, { x: 600, y: 525 }, { x: 440, y: 470 }];
const BELL: Pt = { x: 610, y: 186 }, LAMP: Pt = { x: 560, y: 616 };
const FOLK: NpcLook[] = [
  { body: 0xd8a078, accent: 0x7a3a5a, hat: 'hood', traits: ['mask'] }, { body: 0xb87a50, accent: 0x3a5a7a, hat: 'tophat', traits: ['mask', 'cane'] }, { body: 0xe8c0a0, accent: 0x5a7a4a, hat: 'none', traits: ['mask', 'scarf'], size: 0.85 },
  { body: 0x9a6a4a, accent: 0xb88a3a, hat: 'bandana', traits: ['mask'] }, { body: 0xf0d0b0, accent: 0x6a4a8a, hat: 'cap', traits: ['mask', 'satchel'] }, { body: 0xc89068, accent: 0x3a7a7a, hat: 'veil', traits: ['mask'], size: 1.1 },
];
/** What gives it away, round by round: 0 no breath in the cold, 1 does not jump at a bell, 2 no shadow in the light, 3 no breath, and there are two of them. */
const TELLS = [0, 1, 2, 3], ASK = 1.2;
const dead = (v: number[], i: number): boolean => ((v[1] >> i) & 1) === 1, gone = (v: number[], i: number): boolean => ((v[2] >> i) & 1) === 1;
const deal = (h: Host): void => {
  const v = h.v, n = v[0], first = Math.floor(h.rnd() * 6); v[1] = 1 << first; if (n === 3) v[1] |= 1 << ((first + 2 + Math.floor(h.rnd() * 3)) % 6); v[2] = 0; v[3] = 2.6; v[4] = 0; v[5] = 0; v[6] = -1; v[7] = 0; v[8] = 0;
  const turn = 1 + Math.floor(h.rnd() * 5); for (let i = 0; i < 6; i++) v[9 + i] = (v[9 + i] + turn) % 6;
};
/** v: [round, which are dead (bits), which are gone (bits), walking (s), since the bell (s, 0 none), being asked 0–1, who, seconds into the round, tool used, their places ×6, then x, y ×6, the lamp up (s)]. */
export const faces: Script = {
  name: 'find the face that is not one',
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 0, -1, 0, 0); for (let i = 0; i < 6; i++) h.v.push(i); for (const s of SPOTS) h.v.push(s.x, s.y); h.v.push(0); deal(h); h.tally(0, 4); },
  tick: (h) => {
    const v = h.v; if (v[0] >= 4) return;
    v[3] = Math.max(0, v[3] - h.dt); v[7] += h.dt; v[27] = Math.max(0, v[27] - h.dt); if (v[4] > 0) { v[4] += h.dt; if (v[4] > 2.2) v[4] = 0; }
    for (let i = 0; i < 6; i++) { const to = SPOTS[v[9 + i]], dx = to.x - v[15 + i * 2], dy = to.y - v[16 + i * 2], d = Math.hypot(dx, dy); if (d > 3) { const s = Math.min(d, 150 * h.dt); v[15 + i * 2] += (dx / d) * s; v[16 + i * 2] += (dy / d) * s; } }
    // Nobody is asking any more: they forget.
    if (!h.people.some((p) => p.hold && v[6] >= 0 && dist(p, body(v, v[6])) < 76)) { v[5] = Math.max(0, v[5] - h.dt * 1.5); if (v[5] <= 0) v[6] = -1; }
    h.progress((v[0] + v[5] * 0.5) / 4);
  },
  focus: (v, _who, see) => {
    if (v.v[0] >= 4) return; const k = TELLS[v.v[0]];
    if (k === 1) see(10, BELL.x, BELL.y, 'Ring it, and see who does not jump', 0, 70); if (k === 2) see(11, LAMP.x, LAMP.y, 'Hold the lamp up', 0, 70);
    if (v.v[3] <= 0) for (let i = 0; i < 6; i++) if (!gone(v.v, i)) { const b = body(v.v, i); see(i, b.x, b.y, 'You. Take that mask off', v.v[6] === i ? v.v[5] : 0, 54); }
  },
  use: (h, k, p) => {
    const v = h.v;
    if (k === 10) { if ((p.tap || p.bot) && v[4] === 0) { v[4] = 0.01; v[8] = 1; h.sfx('crystal-chime', 1); h.sfx('clang', 0.5); h.fx('ring', BELL.x, BELL.y); } return; }
    if (k === 11) { v[27] = h.party === 1 ? 9 : 0.4; v[8] = 1; return; }
    if (v[3] > 0 || gone(v, k)) return; if (v[6] !== k) { v[6] = k; v[5] = 0; } v[5] += (h.dt / ASK) * p.rate; if (v[5] < 1) return;
    v[5] = 0; v[6] = -1; const at = body(v, k);
    if (dead(v, k)) {
      v[2] |= 1 << k; h.fx('unmask', at.x, at.y); h.sfx('ghost-wail', 0.8); h.summon(HOLLOW, at.x, at.y, 350); h.shards(1);
      if ((v[1] & ~v[2]) !== 0) { h.say('That was one. There is ANOTHER one.'); return; }
      v[0]++; h.tally(v[0], 4); if (v[0] >= 4) { h.done(); return; }
      deal(h); h.say(['Nobody in there at all. Right. Again: this one has learnt to puff. Ring the bell. The living JUMP.', 'It did not so much as blink! There is another. Hold up the lamp, and count the shadows.', 'No shadow, no supper. Last lot. And I make it TWO this time.'][v[0] - 1], 'The masker'); h.summon(null); if (h.party > 2) h.summon(TURNKEY);
    } else { // Alive, and furious.
      const d = dist(p, at) || 1; h.hurt(p.id, 14); dose(h, p.id, 0.08); h.shove(p.id, ((p.x - at.x) / d) * 520, ((p.y - at.y) / d) * 520); h.fx('slap', at.x, at.y); h.sfx('whip', 0.9);
      h.say(['That is my FACE!', 'I have never been so insulted, and I have lived HERE.', 'Do I look dead to you? Do not answer that.', 'That was glued on!'][Math.floor(h.rnd() * 4)], 'A townsperson'); const n = v[0], was = v[1], turn = 1 + Math.floor(h.rnd() * 5); v[3] = 2.4; for (let i = 0; i < 6; i++) v[9 + i] = (v[9 + i] + turn) % 6; v[0] = n; v[1] = was; h.summon(null);
    }
  },
  jobs: (h, p) => {
    const v = h.v; if (v[0] >= 4) return []; const k = TELLS[v[0]], tool: Job | null = k === 1 ? { key: 'bell', ...BELL, work: v[4] === 0 } : k === 2 ? { key: 'lamp', ...LAMP, work: true } : null;
    const i = [0, 1, 2, 3, 4, 5].find((n) => dead(v, n) && !gone(v, n)); const ask: Job | null = i === undefined || v[3] > 0 ? null : { key: `ask${i}`, x: body(v, i).x, y: body(v, i).y + 26, work: true, near: 22 };
    // Bots fetch and carry. They will not do your looking for you, not for a good long while.
    if (p.bot) return [...(tool ? [tool] : []), ...(ask && v[7] > 26 ? [ask] : [])];
    if (tool && !v[8] && h.party === 1) return [tool]; return ask ? [ask] : tool ? [tool] : [];
  },
  anchor: () => ({ x: 600, y: 400, r: 190 }),
  goal: (v) => (v.v[0] >= 4 ? null : ['Cold tonight. One of them has no breath', 'Ring the bell. One of them will not jump', 'Hold the lamp up. One has no shadow', 'Two of these are dead. Watch for breath'][v.v[0]]),
  paint: ({ g, hi, air, v, t, ring, arrow, npc }) => {
    const s = v.v, k = s[0] < 4 ? TELLS[s[0]] : -1, lit2 = s[27] > 0;
    // The bell and the lamp stand either side of the square.
    g.fillStyle(0x05060a, 0.45); g.fillEllipse(BELL.x, BELL.y + 4, 74, 22); for (const q of [-1, 1]) { g.fillStyle(0x100c14, 1); g.fillRect(BELL.x + q * 25 - 5, BELL.y - 74, 10, 78); g.fillStyle(0x5a4a6a, 1); g.fillRect(BELL.x + q * 25 - 3, BELL.y - 72, 6, 74); } g.fillStyle(0x100c14, 1); g.fillRoundedRect(BELL.x - 36, BELL.y - 82, 72, 13, 4); g.fillStyle(0x7a6a8a, 1); g.fillRoundedRect(BELL.x - 33, BELL.y - 80, 66, 8, 3);
    const sw = s[4] > 0 ? Math.sin(s[4] * 13) * 15 * Math.max(0, 1 - s[4] / 2.2) : 0; hi.fillStyle(0x2a1c08, 1); hi.fillTriangle(BELL.x, BELL.y - 74, BELL.x - 23 + sw, BELL.y - 30, BELL.x + 23 + sw, BELL.y - 30); hi.fillEllipse(BELL.x + sw, BELL.y - 30, 49, 13); hi.fillStyle(0xd8a83a, 1); hi.fillTriangle(BELL.x, BELL.y - 68, BELL.x - 18 + sw, BELL.y - 32, BELL.x + 18 + sw, BELL.y - 32); hi.fillEllipse(BELL.x + sw, BELL.y - 32, 40, 8); hi.fillStyle(0xfff0b0, 0.8); hi.fillTriangle(BELL.x - 3, BELL.y - 60, BELL.x - 11 + sw, BELL.y - 35, BELL.x - 4 + sw, BELL.y - 35); hi.fillStyle(0x2a1c08, 1); hi.fillCircle(BELL.x + sw * 1.7, BELL.y - 24, 5);
    g.fillStyle(0x05060a, 0.45); g.fillEllipse(LAMP.x, LAMP.y + 4, 60, 18); g.lineStyle(9, 0x100c14, 1); g.lineBetween(LAMP.x, LAMP.y + 2, LAMP.x, LAMP.y - 92); g.lineStyle(5, 0x6a6a7a, 1); g.lineBetween(LAMP.x, LAMP.y + 2, LAMP.x, LAMP.y - 92); hi.fillStyle(0x100c14, 1); hi.fillRoundedRect(LAMP.x - 19, LAMP.y - 128, 38, 42, 6); hi.fillStyle(lit2 ? 0xfff4c8 : 0x4a4454, 1); hi.fillRoundedRect(LAMP.x - 14, LAMP.y - 122, 28, 31, 4); hi.fillStyle(0x100c14, 1); hi.fillTriangle(LAMP.x - 25, LAMP.y - 126, LAMP.x + 25, LAMP.y - 126, LAMP.x, LAMP.y - 145);
    if (lit2) { air.fillStyle(0xfff0b8, 0.1); air.fillTriangle(LAMP.x, LAMP.y - 100, 330, 225, 870, 225); air.fillStyle(0xfff0b8, 0.3); air.fillCircle(LAMP.x, LAMP.y - 107, 34); }
    if (k === 1) { ring(BELL.x, BELL.y + 8, 38, GOLD); if (!s[8]) arrow(BELL.x, BELL.y - 104 + Math.sin(t * 5) * 5, Math.PI / 2, GOLD); } if (k === 2) { ring(LAMP.x, LAMP.y + 8, 38, GOLD); if (!lit2) arrow(LAMP.x, LAMP.y - 160 + Math.sin(t * 5) * 5, Math.PI / 2, GOLD); }
    for (let i = 0; i < 6; i++) {
      if (gone(s, i)) continue; const b = body(s, i), d = dead(s, i), jump = s[4] > 0.12 && s[4] < 0.75 && !(d && k === 1) ? Math.sin(((s[4] - 0.12) / 0.63) * Math.PI) * 26 : 0, walk = s[3] > 0 && dist(b, SPOTS[s[9 + i]]) > 5;
      if (lit2 && !(d && k === 2)) { const a = Math.atan2(b.y - LAMP.y, b.x - LAMP.x); g.fillStyle(0x030206, 0.68); for (let n = 1; n < 9; n++) g.fillEllipse(b.x + Math.cos(a) * n * 10, b.y + 14 + Math.sin(a) * n * 10, 30, 17); }
      npc(FOLK[i], b.x, b.y - jump, { moving: walk, look: Math.atan2(v.me.y - b.y, v.me.x - b.x), talking: s[6] === i });
      if (jump > 4) { hi.lineStyle(3, 0xffffff, 0.8); for (const q of [-1, 0, 1]) hi.lineBetween(b.x + q * 12, b.y - 48 - jump, b.x + q * 19, b.y - 60 - jump); }
      // Breath, slow, out of everyone who has any.
      if (!((k === 0 || k === 3) && d)) for (let n = 0; n < 4; n++) { const u = ((t + i * 0.83) % 2.5) / 1.5 - n * 0.09; if (u > 0 && u < 1) { hi.fillStyle(0xe8f0ff, 0.62 * (1 - u)); hi.fillCircle(b.x + 15 + u * 28 + n * 4, b.y - 10 - u * 17 - n * 2, 5 + u * 9); } }
      if (s[3] <= 0 && Math.hypot(v.me.x - b.x, v.me.y - b.y) < 70) ring(b.x, b.y + 12, 28, 0xe8d8ff);
    }
  },
  onFx: (kind, [x, y]) => kind === 'ring' ? { ms: 900, paint: ({ hi }, k) => { for (let i = 0; i < 3; i++) { const q = clamp01(k * 1.4 - i * 0.18); hi.lineStyle(5 * (1 - q), 0xffe08a, 1 - q); hi.strokeCircle(x, y - 45, q * 330); } } }
    : kind === 'slap' ? { ms: 420, paint: ({ hi }, k) => { hi.fillStyle(0xffd0b0, 1 - k); hi.fillCircle(x + 30 * k, y - 16, 15); for (let i = 0; i < 4; i++) hi.fillCircle(x + 30 * k - 11 + i * 7, y - 34, 5); hi.lineStyle(4 * (1 - k), 0xffffff, 1 - k); hi.strokeCircle(x + 30, y - 16, 14 + 50 * k); } }
      : { ms: 1000, paint: ({ hi }, k) => { spray(hi, x, y - 14, k, 100, 16, 0xe8d8ff); const my = y - 20 - Math.sin(k * 2.6) * 86, a = 1 - k; hi.fillStyle(0x1a1420, a); hi.fillEllipse(x + k * 40, my, 34, 42); hi.fillStyle(0xf8f4ea, a); hi.fillEllipse(x + k * 40, my, 29, 37); hi.fillStyle(0x1a1420, a); for (const s of [-1, 1]) hi.fillEllipse(x + k * 40 + s * 7, my - 4, 8, 6); hi.fillStyle(0xc83a5a, a); hi.fillEllipse(x + k * 40, my + 9, 11, 4); } },
};
function body(v: number[], i: number): Pt { return { x: v[15 + i * 2], y: v[16 + i * 2] }; }
