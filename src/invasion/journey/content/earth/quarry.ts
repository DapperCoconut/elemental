import { stroke, type G } from '../../../../isles/art/IsleArt';
import { along, clamp01, dist, isleHusk, toSegment, type Host, type Job, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_GROUND, type Pt } from '../../JourneyTypes';
import { fillPts, rope, spray, wobble } from '../kit';
import { block, INK, keg, slabOf } from './art';
import { jolt, nearFirst } from './roof';

const SEXTON = isleHusk('earth', 'sexton'), BEARER = isleHusk('earth', 'bearer'), KNOCKER = isleHusk('earth', 'knocker');
const GIDEON = 'Gideon Flint', wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

// ── 10. The Sexton ───────────────────────────────────────────────────

const WALK = 0, AIM = 1, CHARGE = 2, DOWN = 3, DIG = 4, UNDER = 5, STUCK = 6, HOLES = 3, GR = 10;
/**
 * v: [his health, what he is doing, seconds left of it, aim x, aim y, shovelled in 0–1, seen him, who is in a grave (−1), seconds they have been,
 * pulling them out 0–1, then three graves of x, y, how it is (0 none · 1–2 opening · 3 open · 4 filled), which grave he is in, turns taken].
 */
export const sexton: Script = {
  name: 'bury the Sexton in his own graves',
  begin: (h) => { h.v.push(1, WALK, 2.5, 0, 0, 0, 0, -1, 0, 0); for (let i = 0; i < HOLES; i++) h.v.push(0, 0, 0); h.v.push(-1, 0); h.summon(SEXTON, h.def.den.x, h.def.den.y, 2400); h.sfx('boss-intro', 0.9); },
  tick: (h) => {
    const v = h.v, boss = h.husks.find((q) => q.variant.id === SEXTON);
    if (boss) v[6] = 1; else if (v[6]) { h.progress(1); h.done(); return; } else return;
    const low = boss.hp < boss.maxHp * 0.35, was = v[2], body = boss.body as { reset?(x: number, y: number): void } | null;
    v[0] = Math.max(0.001, boss.hp / boss.maxHp); h.progress(v[0]);
    boss.incomingDamageMultiplier = v[1] === DOWN ? 1.6 : v[1] === UNDER ? 0 : v[1] === STUCK ? 0.8 : 0.4;
    v[2] = Math.max(0, v[2] - h.dt);
    for (let i = 0; i < HOLES; i++) {
      const n = GR + i * 3; if (!(v[n + 2] >= 1 && v[n + 2] < 3)) continue;
      v[n + 2] = Math.min(3, v[n + 2] + h.dt * 1.25);
      if (v[n + 2] < 3) continue;
      h.sfx('explosion-small', 0.6); h.fx('open', v[n], v[n + 1]);
      const p = h.people.find((q) => dist(q, { x: v[n], y: v[n + 1] }) < 46);
      if (p && v[7] < 0) { v[7] = p.id; v[8] = 0; v[9] = 0; h.hurt(p.id, 14); h.say(h.party > 1 ? 'Somebody is IN one! Give them a hand out!' : 'You are in it. Climb!'); }
    }
    // Whoever is in the ground. They climb out by themselves, but not quickly.
    if (v[7] >= 0) { v[8] += h.dt; const q = h.person(v[7]); if (!q || v[9] >= 1 || v[8] > (h.party === 1 ? 2.4 : 5)) { if (q) h.shove(q.id, 0, 340); v[7] = -1; } }
    const prey = h.nearest(boss.x, boss.y);
    if (v[1] === DOWN) {
      const n = GR + v[19] * 3; body?.reset?.(v[n], v[n + 1] - 4);
      if (v[5] >= 1) { // Six feet of his own earth on top of him.
        v[n + 2] = 4; v[1] = UNDER; v[2] = 2.4; v[5] = 0; h.sfx('gravity-slam', 1); h.fx('buried', v[n], v[n + 1]); h.shards(3); jolt(h, 0.15);
        h.say(['HERE LIES. That is one. He will not stay down.', 'Pat it flat! PAT IT FLAT!', 'That is a proper burial, that is. He should be flattered.'][Math.floor(h.rnd() * 3)], GIDEON);
        boss.incomingDamageMultiplier = 1; boss.takeForeignDamage(boss.maxHp * 0.21); boss.incomingDamageMultiplier = 0; return;
      }
      if (v[2] <= 0) { v[n + 2] = 0; v[1] = WALK; v[2] = 2.2; v[5] = 0; h.sfx('roar', 0.8); h.say('He is out. That one has fallen in. Get him to dig another.'); for (const p of h.people) { const d = dist(p, boss); if (d < 120) h.shove(p.id, ((p.x - boss.x) / (d || 1)) * 560, ((p.y - boss.y) / (d || 1)) * 560); } }
      return;
    }
    if (v[1] === UNDER) { if (v[2] <= 0) { const a = h.rnd() * 6.28, at = h.nav.nearest(620 + Math.cos(a) * 190, 400 + Math.sin(a) * 160); body?.reset?.(at.x, at.y); v[1] = WALK; v[2] = 1.6; h.fx('open', at.x, at.y); h.sfx('burrow', 1); h.blast(at.x, at.y, 96, 0x8a6a4a, 24, 0); } return; }
    if (v[1] === CHARGE) {
      for (let i = 0; i < HOLES; i++) { const n = GR + i * 3; if (v[n + 2] === 3 && dist(boss, { x: v[n], y: v[n + 1] }) < 50) { v[1] = DOWN; v[2] = low ? 8.5 : 7.5; v[5] = 0; v[19] = i; body?.reset?.(v[n], v[n + 1] - 4); h.sfx('gravity-slam', 1); h.fx('fall', v[n], v[n + 1]); h.say('HE IS IN! Shovel! Everybody, SHOVEL!', GIDEON); if (v[7] >= 0) { h.shove(v[7], 0, 500); v[7] = -1; } return; } }
      for (const p of h.people) { const d = dist(p, boss); if (d < 74 && p.id !== v[7]) { h.hurt(p.id, 26); h.shove(p.id, ((p.x - boss.x) / (d || 1)) * 760, ((p.y - boss.y) / (d || 1)) * 760); } }
      if (dist(boss, { x: v[3], y: v[4] }) < 34 || v[2] <= 0) { v[1] = STUCK; v[2] = 1.7; h.sfx('stone-slam', 0.8); }
      return;
    }
    if (was > 0 && v[2] > 0) return;
    if (v[1] === AIM) { v[1] = CHARGE; v[2] = 1.7; h.sfx('roar', 0.7); return; }
    if (v[1] === DIG || v[1] === STUCK) { v[1] = WALK; v[2] = low ? 0.9 : 1.6; return; }
    // Dig, dig, then come for somebody.
    if (!prey) return;
    const open = holes(h), room = [0, 1, 2].filter((i) => { const s = v[GR + i * 3 + 2]; return s === 0 || s === 4; });
    v[20]++;
    if (open.length < (low ? 2 : 1) || (v[20] % 3 === 0 && open.length < 2)) {
      const n = room.sort((a, b) => v[GR + a * 3 + 2] - v[GR + b * 3 + 2]); v[1] = DIG; v[2] = 1.7; h.sfx('burrow', 0.7);
      for (const [q, i] of n.slice(0, low ? 2 : 1).entries()) { const p = h.people[q ? Math.floor(h.rnd() * h.people.length) : h.people.indexOf(prey)] ?? prey, at = h.nav.nearest(Math.max(390, Math.min(860, p.x)), Math.max(255, Math.min(570, p.y))); if (q && dist(at, { x: v[GR + n[0] * 3], y: v[GR + n[0] * 3 + 1] }) < 120) continue; v[GR + i * 3] = at.x; v[GR + i * 3 + 1] = at.y; v[GR + i * 3 + 2] = 1; }
      return;
    }
    // With the place full of holes he stops minding where he puts his feet: anybody stood across one will do.
    const across = open.length > 1 ? h.people.find((q) => q.id !== v[7] && dist(q, boss) > 110 && open.some((i) => { const g = { x: v[GR + i * 3], y: v[GR + i * 3 + 1] }; return toSegment(g, boss, q).d < 34 && dist(g, boss) > 60; })) : undefined;
    const far = across ?? (h.people.length > 1 && h.rnd() < 0.3 ? h.people[Math.floor(h.rnd() * h.people.length)] : prey), d = dist(far, boss) || 1, go = Math.min(520, d + 170);
    const at = { x: Math.max(360, Math.min(1130, boss.x + ((far.x - boss.x) / d) * go)), y: Math.max(190, Math.min(690, boss.y + ((far.y - boss.y) / d) * go)) };
    v[1] = AIM; v[2] = low ? 1.05 : 1.35; v[3] = at.x; v[4] = at.y; h.sfx('beam-charge', 0.6);
  },
  focus: (v, who, see) => {
    const boss = v.husks.find((q) => q.variant.id === SEXTON);
    if (v.v[1] === DOWN && boss) see(0, boss.x, boss.y, 'SHOVEL', v.v[5], 128);
    if (v.v[7] >= 0 && v.v[7] !== who) { const p = v.whereIs(v.v[7]); if (p) see(1, p.x, p.y, 'Pull them out', v.v[9], 76); }
  },
  use: (h, key, p) => { if (key === 0) { h.v[5] = Math.min(1, h.v[5] + (h.dt / (h.party === 1 ? 4.4 : 6.8)) * p.rate); if (h.rnd() < h.dt * 3) { h.sfx('rock-throw', 0.35); h.fx('dirt', p.x, p.y, h.v[GR + h.v[19] * 3], h.v[GR + h.v[19] * 3 + 1]); } } else h.v[9] += (h.dt / 0.9) * p.rate; },
  jobs: (h, p) => {
    const v = h.v, boss = h.husks.find((q) => q.variant.id === SEXTON);
    if (!boss) return [];
    const out: Job[] = [];
    if (v[1] === DOWN) { const a = Math.atan2(p.y - boss.y, p.x - boss.x), at = h.nav.nearest(boss.x + Math.cos(a) * 82, boss.y + Math.sin(a) * 70); return [{ key: `fill${p.id}`, x: at.x, y: at.y, work: true, near: 40, many: true }]; }
    if (v[7] >= 0 && v[7] !== p.id) { const q = h.person(v[7]); if (q) out.push({ key: 'pull', x: q.x + 34, y: q.y + 6, work: true, near: 30 }); }
    // Stand so that the hole is between you.
    const g = holes(h).map((i) => ({ x: v[GR + i * 3], y: v[GR + i * 3 + 1] })).sort((a, b) => dist(a, boss) - dist(b, boss))[0];
    if (g && v[7] !== p.id && v[1] !== UNDER) { const d = dist(g, boss) || 1, k = Math.max(96, 180 - d), at = { x: g.x + ((g.x - boss.x) / d) * k, y: g.y + ((g.y - boss.y) / d) * k }; if (h.nav.reachable(at.x, at.y)) out.push({ key: 'bait', x: at.x, y: at.y, near: 18 }); }
    return out;
  },
  crew: 2,
  anchor: () => ({ x: 660, y: 420, r: 230 }),
  lure: (h, k) => k.variant.id !== SEXTON ? null : h.v[1] === CHARGE || h.v[1] === AIM ? { x: h.v[3], y: h.v[4] } : null,
  pace: (h, k) => (k.variant.id !== SEXTON ? 1 : [1, 0, 6.2, 0, 0, 0, 0][h.v[1]] ?? 1),
  speed: (v, who) => (who >= 0 && who === v.v[7] ? 0.04 : 1),
  danger: (v, x, y) => {
    for (let i = 0; i < HOLES; i++) { const n = GR + i * 3, s = v.v[n + 2]; if (s >= 1 && s < 3 && Math.hypot(x - v.v[n], y - v.v[n + 1]) < 56) return true; }
    const boss = v.husks.find((q) => q.variant.id === SEXTON); if (!boss || v.v[1] !== CHARGE) return false;
    return toSegment({ x, y }, boss, { x: v.v[3], y: v.v[4] }).d < 66;
  },
  goal: (v) => v.v[1] === DOWN ? 'He is in it! Hold E beside him and SHOVEL' : v.v[7] === v.mySlot ? 'You are in a grave. Climb, or shout' : v.v[7] >= 0 ? 'Pull them out of the ground!' : holes(v).length ? 'Put an open grave between him and you, and let him charge' : 'He digs where you stand. Be somewhere else when it opens',
  paint: ({ g, hi, v, t, ring, arrow, bar }) => {
    const boss = v.husks.find((q) => q.variant.id === SEXTON), st = v.v[1];
    for (let i = 0; i < HOLES; i++) {
      const n = GR + i * 3, x = v.v[n], y = v.v[n + 1], s = v.v[n + 2]; if (!s) continue;
      if (s < 3) { const k = (s - 1) / 2; g.fillStyle(0x1a0e08, 0.25 + 0.5 * k); g.fillRoundedRect(x - 40, y - 52, 80, 104, 6); g.lineStyle(4, 0xff6a3a, 0.6 + 0.4 * Math.sin(t * 15)); g.strokeRoundedRect(x - 44, y - 56, 88, 112, 8); for (let c = 0; c < 6; c++) { const u = (t * 2 + c / 6) % 1; hi.fillStyle(0x7a5a3a, 1 - u); hi.fillCircle(x + Math.cos(c * 1.7) * 60 * u, y + Math.sin(c * 1.7) * 60 * u - Math.sin(u * 3.1) * 30, 6); } continue; }
      if (s === 4) { mound(g, x, y); continue; }
      const in_ = st === DOWN && v.v[19] === i, fill = in_ ? v.v[5] : 0;
      for (const [dx, dy, r] of [[-62, -20, 15], [-58, 14, 18], [-64, 40, 12], [60, -34, 13], [64, 4, 17], [58, 36, 15]]) slabOf(g, x + dx * (1 - fill * 0.2), y + dy, r * (1 - fill * 0.6), dx + dy, 0x7a5a3a);
      g.fillStyle(INK, 1); g.fillRoundedRect(x - 43, y - 55, 86, 110, 5); g.fillStyle(0x5a3e28, 1); g.fillRoundedRect(x - 39, y - 51, 78, 102, 4); g.fillStyle(0x3a2618, 1); g.fillRect(x - 35, y - 38, 70, 88); g.fillStyle(0x120a06, 1); g.fillRect(x - 31, y - 26, 62, 72); for (let c = 0; c < 4; c++) { g.lineStyle(2, 0x2a1a10, 1); g.lineBetween(x - 37 + c * 22, y - 49, x - 33 + c * 20, y - 28); }
      if (!in_ && boss && st < DOWN) { g.lineStyle(3, 0x8affb0, 0.5 + 0.4 * Math.sin(t * 5)); g.strokeRoundedRect(x - 49, y - 61, 98, 122, 9); }
    }
    if (boss && st === AIM) { const a = Math.atan2(v.v[4] - boss.y, v.v[3] - boss.x), l = dist(boss, { x: v.v[3], y: v.v[4] }), px = -Math.sin(a), py = Math.cos(a); fillPts(g, [{ x: boss.x + px * 44, y: boss.y + py * 44 }, { x: v.v[3] + px * 44, y: v.v[4] + py * 44 }, { x: v.v[3] - px * 44, y: v.v[4] - py * 44 }, { x: boss.x - px * 44, y: boss.y - py * 44 }], 0xff4a2a, 0.22 + 0.1 * Math.sin(t * 20)); for (let d = 60; d < l; d += 54) arrow(boss.x + Math.cos(a) * d, boss.y + Math.sin(a) * d, a, 0xff6a3a, clamp01(0.5 + Math.sin(t * 12 - d * 0.03))); }
    if (boss && st === DOWN) { const x = v.v[GR + v.v[19] * 3], y = v.v[GR + v.v[19] * 3 + 1], f = v.v[5]; fillPts(hi, wobble(x, y + 62, 78, 26, 0, 4, 0.09), INK, 1); fillPts(hi, wobble(x, y + 61, 74, 23, 0, 4, 0.09), 0x6a4c30, 1); fillPts(hi, wobble(x - 6, y + 55, 58, 13, 0, 7, 0.1), 0x8e6c48, 1); for (let i = 0; i < 7; i++) slabOf(hi, x - 66 + i * 22, y + 56 + Math.sin(i * 2.1) * 8, 10 + (i % 3) * 3, i, 0x7a5a3a); for (let i = 0; i < Math.ceil(f * 16); i++) slabOf(hi, x + Math.cos(i * 2.4) * (12 + (i % 4) * 9), y + 34 - f * 34 + Math.sin(i * 2.4) * 16, 17, i, i % 2 ? 0x7a5a3a : 0x8e6c48); ring(x, y + 6, 112, 0xffd070); bar(x, y - 126, 130, f, 0x8affb0); bar(x, y - 114, 130, v.v[2] / 8, 0xff6a3a); if (f < 0.9) for (const q of [-1, 1]) arrow(x + q * (104 + Math.sin(t * 7) * 6), y, q > 0 ? Math.PI : 0, 0xffd070); }
    if (v.v[7] >= 0) { const p = v.whereIs(v.v[7]); if (p) { hi.fillStyle(0x7a5a3a, 1); for (let i = 0; i < 7; i++) slabOf(hi, p.x - 30 + i * 10, p.y + 16 + (i % 2) * 5, 10, i, 0x7a5a3a); ring(p.x, p.y, 44, 0xff8a5a); arrow(p.x, p.y - 58 + Math.sin(t * 9) * 6, Math.PI / 2, 0xff8a5a); if (v.v[9] > 0) bar(p.x, p.y - 44, 56, v.v[9], 0x8affb0); } }
  },
  onFx: (kind, n) => kind === 'dirt' ? { ms: 380, paint: ({ hi }, k) => { for (let i = 0; i < 4; i++) { hi.fillStyle(i % 2 ? 0x7a5a3a : 0x9a7850, 1 - k * 0.4); hi.fillCircle(n[0] + (n[2] - n[0]) * k + Math.sin(i * 5) * 9, n[1] + (n[3] - n[1]) * k - Math.sin(k * 3.14) * 56 + i * 4, 6); } } }
    : { ms: kind === 'buried' ? 1100 : 700, paint: ({ hi }, k) => { spray(hi, n[0], n[1], k, kind === 'buried' ? 170 : 110, 18, 0x9a7850); if (kind === 'buried') { const f = clamp01(k * 3), y = n[1] - 30 - (1 - f) * 260; stoneAt(hi, n[0], y, k > 0.8 ? (1 - k) * 5 : 1); } } },
};
const holes = (v: View): number[] => [0, 1, 2].filter((i) => v.v[GR + i * 3 + 2] === 3);
function stoneAt(g: G, x: number, y: number, a = 1): void { g.fillStyle(INK, a); g.fillRoundedRect(x - 25, y - 40, 50, 62, { tl: 25, tr: 25, bl: 2, br: 2 }); g.fillStyle(0x8a867c, a); g.fillRoundedRect(x - 21, y - 36, 42, 56, { tl: 21, tr: 21, bl: 2, br: 2 }); g.fillStyle(0xb0aca0, a); g.fillRoundedRect(x - 17, y - 32, 9, 46, 5); g.lineStyle(2.5, 0x3a3834, a); g.lineBetween(x - 8, y - 14, x + 12, y - 14); g.lineBetween(x - 6, y - 5, x + 10, y - 5); g.lineBetween(x, y - 28, x, y - 19); g.lineBetween(x - 4, y - 25, x + 4, y - 25); }
function mound(g: G, x: number, y: number): void { g.fillStyle(0x0a0604, 0.35); g.fillEllipse(x, y + 14, 106, 96); fillPts(g, wobble(x, y + 8, 46, 52, 0, x, 0.05), INK, 1); fillPts(g, wobble(x, y + 6, 42, 48, 0, x, 0.05), 0x6a4c30, 1); fillPts(g, wobble(x - 5, y, 30, 36, 0, x, 0.07), 0x8a6844, 1); for (let i = 0; i < 6; i++) { g.lineStyle(3, 0x5a3e26, 0.7); g.beginPath(); g.arc(x - 24 + i * 10, y + 10 + (i % 2) * 12, 9, 3.4, 5.6); g.strokePath(); } stoneAt(g, x, y - 46); }

// ── 11. Three fuses ──────────────────────────────────────────────────

const HOLE: Pt[] = [{ x: 478, y: 610 }, { x: 600, y: 596 }, { x: 722, y: 610 }], STORE: Pt = { x: 300, y: 270 };
/** Fuses, from the hole back to the end you light. */
const FUSE: Pt[][] = [[HOLE[0], { x: 420, y: 560 }, { x: 330, y: 590 }, { x: 250, y: 520 }, { x: 170, y: 470 }], [HOLE[1], { x: 616, y: 520 }, { x: 572, y: 460 }, { x: 630, y: 420 }, { x: 600, y: 380 }], [HOLE[2], { x: 790, y: 560 }, { x: 870, y: 598 }, { x: 940, y: 540 }, { x: 1040, y: 500 }]];
const END: Pt[] = FUSE.map((f) => f[f.length - 1]);
/** Seconds of fuse for each hole, by blast. Knots in the fuse show it: one a second, near enough. */
const LONG = (few: boolean): number[][] => (few ? [[9, 3, 14], [14, 9, 3]] : [[6, 3, 9], [9, 6, 3]]);
const WINDOW = (few: boolean): number => (few ? 2.6 : 1.8);
/** v: [blasts done, charge in hole 1, 2, 3 (0–1), fuse 1, 2, 3 (−1 unlit, else seconds left, −2 gone up), seconds the rock hangs loose, 1 = few hands]. th: kegs. */
export const fuses: Script = {
  name: 'three fuses, one bang',
  begin: (h) => { h.v.push(0, 0, 0, 0, -1, -1, -1, 0, h.party <= 2 ? 1 : 0); h.tally(0, 2); },
  tick: (h) => {
    const v = h.v, few = v[8] === 1;
    if (v[7] > 0) { v[7] = Math.max(0, v[7] - h.dt); if (v[7] <= 0) { // Not together: it settles again.
      for (const i of [0, 1, 2]) { if (v[4 + i] === -2) v[1 + i] = 0; v[4 + i] = -1; }
      jolt(h, 0.25); h.sfx('rock-throw', 0.8); h.say(['One at a time is just noise. ALL of them, together. Longest fuse FIRST.', 'It rocked, and sat down again. Count the knots: longest first.'][Math.floor(h.rnd() * 2)], GIDEON); return; } }
    for (const i of [0, 1, 2]) {
      if (v[4 + i] < 0) continue;
      v[4 + i] = Math.max(0, v[4 + i] - h.dt);
      if (v[4 + i] > 0) continue;
      v[4 + i] = -2; h.blast(HOLE[i].x, HOLE[i].y + 8, 128, 0xffa040, 40, 420); h.fx('bang', HOLE[i].x, HOLE[i].y); if (v[7] <= 0) v[7] = WINDOW(few);
      if (![0, 1, 2].every((n) => v[4 + n] === -2)) continue;
      v[7] = 0; v[0]++; h.tally(v[0], 2); h.shards(3); jolt(h, 0.45); h.sfx('explosion-large', 1); h.fx('down', 600, 640); for (const n of [0, 1, 2]) { v[1 + n] = 0; v[4 + n] = -1; }
      if (v[0] >= 2) { h.done(); return; }
      h.say('HA! Half of it! Again, and mind: I have cut the fuses different. Count the knots.', GIDEON); h.summon(BEARER); h.summon(KNOCKER);
    }
    h.progress((v[0] + (v[1] + v[2] + v[3]) * 0.22 + ([4, 5, 6].some((n) => v[n] >= 0) ? 0.2 : 0)) / 2);
  },
  focus: (v, who, see) => {
    if (v.carrying(who) >= 0) { HOLE.forEach((q, i) => { if (v.v[1 + i] < 1) see(i, q.x, q.y - 14, 'Tamp the charge', v.v[1 + i], 64); }); return; }
    v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(20 + i, q[0], q[1], 'Take the keg'); });
    if ([1, 2, 3].filter((n) => v.v[n] < 1).length > v.th.length) see(10, STORE.x, STORE.y, 'Take a keg', 0, 66);
    END.forEach((q, i) => { if (v.v[1 + i] >= 1 && v.v[4 + i] === -1) see(4 + i, q.x, q.y, `Light the fuse (${knots(v, i)} knots)`, 0, 62); });
  },
  use: (h, key, p) => {
    const v = h.v, c = h.carrying(p.id);
    if (key >= 20) { h.take(key - 20, p.id); return; }
    if (key < 3) { if (c < 0 || v[4 + key] !== -1) return; v[1 + key] = Math.min(1, v[1 + key] + (h.dt / 1.1) * p.rate); if (h.rnd() < h.dt * 4) h.sfx('drum-hit', 0.3); if (v[1 + key] >= 1) { h.th.splice(c, 1); h.sfx('trap-set', 0.7); if ([1, 2, 3].every((n) => v[n] >= 1)) h.say('All packed. Count the knots. Longest FIRST, shortest last, and then do not be here.', GIDEON); } return; }
    if (!(p.tap || p.bot)) return;
    if (key === 10) { h.th.push([p.x, p.y, T_GROUND, 0]); h.take(h.th.length - 1, p.id); return; }
    const i = key - 4;
    if (p.bot && !due(h, i)) return;
    v[4 + i] = LONG(v[8] === 1)[v[0]][i]; h.sfx('sizzle', 0.8); h.fx('spark', END[i].x, END[i].y);
  },
  jobs: (h, p) => {
    const v = h.v, few = v[8] === 1, len = LONG(few)[v[0]] ?? [0, 0, 0], need = [0, 1, 2].filter((i) => v[1 + i] < 1);
    if (h.carrying(p.id) >= 0) return nearFirst(p, need.filter((i) => !h.people.some((q) => q.id !== p.id && h.carrying(q.id) >= 0 && dist(q, HOLE[i]) < dist(p, HOLE[i]) - 8) || need.length === 1).concat(need).map((i): Job => ({ key: `tamp${i}`, x: HOLE[i].x, y: HOLE[i].y - 24, work: true, near: 20 })));
    if (v[7] > 0) return [];
    if (need.length) { const lying = h.th.findIndex((q) => q[2] === T_GROUND); return [...(lying >= 0 ? [{ key: `up${lying}`, x: h.th[lying][0], y: h.th[lying][1], work: true }] : []), ...(need.length > h.th.length ? [{ key: `keg${p.id}`, ...STORE, work: true, near: 30 }] : []), ...(h.th.length ? [{ key: `back${p.id}`, x: 600, y: 440 }] : [])]; }
    const left = [0, 1, 2].filter((i) => v[4 + i] === -1).sort((a, b) => len[b] - len[a]), job = (i: number): Job => ({ key: `fuse${i}`, x: END[i].x, y: END[i].y - 6, work: due(h, i), near: 16 });
    if (!left.length) return [{ key: `clear${p.id}`, x: 600 + (p.id % 3) * 50 - 50, y: 290 }];
    if (h.party <= 2) return left.filter((i) => !p.bot || !h.people.some((q) => !q.bot && dist(q, END[i]) < 60)).map(job);
    // One to an end: not where somebody else already is.
    return nearFirst(p, left.filter((i) => !h.people.some((q) => q.id !== p.id && (p.bot || !q.bot) && dist(q, END[i]) < 56 && dist(q, END[i]) <= dist(p, END[i]))).map(job)).sort((a, b) => Number(dist(b, p) < 40) - Number(dist(a, p) < 40));
  },
  crew: 2,
  anchor: () => ({ x: 640, y: 400, r: 210 }),
  danger: (v, x, y) => HOLE.some((q, i) => v.v[4 + i] >= 0 && v.v[4 + i] < 2.4 && Math.hypot(x - q.x, y - q.y - 8) < 148),
  speed: (v, who) => (who >= 0 && v.carrying(who) >= 0 ? 0.86 : 1),
  goal: (v) => (v.v[7] > 0 ? 'NOW! The rest of them, NOW!' : [4, 5, 6].some((n) => v.v[n] >= 0) ? 'Light the others so they all go up together' : [1, 2, 3].every((n) => v.v[n] >= 1) ? 'Light the LONGEST fuse first. Knots show how long' : null),
  paint: ({ g, hi, air, v, t, ring, arrow, bar, text }) => {
    const n = v.v[0], few = v.v[8] === 1, len = LONG(few)[Math.min(1, n)], shake = v.v[7] > 0 ? Math.sin(t * 50) * 4 : 0;
    // What is in the way.
    if (!v.st.dn) for (let i = 0; i < (n ? 15 : 27); i++) { const row = Math.floor(i / 9), x = 528 + (i % 9) * 18 + (row % 2) * 8 + shake, y = 726 - row * 25 - ((i * 7) % 9); slabOf(g, x, y, 25 - (i % 4) * 3, i * 2.1, i % 3 ? 0xb89c70 : 0xa08660); }
    HOLE.forEach((q, i) => {
      const c = v.v[1 + i], f = v.v[4 + i], secs = len[i], pts = FUSE[i], lit = f >= 0, burnt = lit ? 1 - f / secs : 0;
      g.fillStyle(INK, 1); g.fillEllipse(q.x, q.y + 6, 42, 24); g.fillStyle(0x6a5a44, 1); g.fillEllipse(q.x, q.y + 5, 36, 19); g.fillStyle(0x0a0604, 1); g.fillEllipse(q.x, q.y + 6, 26, 13);
      if (c > 0) { g.fillStyle(0xc83a24, 1); g.fillEllipse(q.x, q.y + 6 - c * 3, 24 * c, 12 * c); if (c < 1) bar(q.x, q.y - 40, 54, c, 0xffd070); }
      if (f !== -2 && !v.st.dn) {
        stroke(g, pts, 7, INK, c >= 1 ? 1 : 0.45); stroke(g, pts, 4, c >= 1 ? 0xe8d8b0 : 0x8a7a60, c >= 1 ? 1 : 0.5);
        const m = knots(v, i); for (let k = 0; k < m; k++) { const u = (k + 0.5) / m, a = along(pts, u); if (lit && 1 - burnt < u) continue; g.fillStyle(INK, 1); g.fillCircle(a.x, a.y, 7.5); g.fillStyle(c >= 1 ? 0xffc04a : 0x8a7a60, 1); g.fillCircle(a.x, a.y, 5); }
        const e = END[i]; if (!lit) { stroke(g, [e, { x: e.x, y: e.y - 20 }], 8, INK); stroke(g, [e, { x: e.x, y: e.y - 20 }], 4.5, 0x9a6c3c); if (c >= 1) { const longest = [0, 1, 2].filter((k) => v.v[4 + k] === -1).every((k) => len[k] <= secs); ring(e.x, e.y, 34, longest ? 0x8affb0 : 0xffd070); arrow(e.x, e.y - 58 + Math.sin(t * 5) * 5, Math.PI / 2, longest ? 0x8affb0 : 0xffd070); } text(`kn${i}`, e.x + 34, e.y - 12, `${m}`, 20, c >= 1 ? '#ffe0a0' : '#a09078'); }
        if (lit) { const s = along(pts, 1 - burnt); for (let k = 0; k < 9; k++) { const u = (t * 3 + k / 9) % 1; air.fillStyle(k % 2 ? 0xffffff : 0xffb040, 1 - u); air.fillCircle(s.x + Math.cos(k * 2.4 + t * 5) * 22 * u, s.y + Math.sin(k * 2.4 + t * 5) * 18 * u - u * 8, 3.4 * (1 - u) + 0.8); } air.fillStyle(0xffd070, 0.25); air.fillCircle(s.x, s.y, 20 + Math.sin(t * 30) * 4); if (f < 2.6) { g.lineStyle(5, 0xff4a2a, 0.5 + 0.5 * Math.sin(t * 18)); g.strokeEllipse(q.x, q.y + 8, 256, 190); } }
      }
      if (v.carrying(v.mySlot) >= 0 && c < 1) { ring(q.x, q.y + 6, 36, 0x8affb0); arrow(q.x, q.y - 50 + Math.sin(t * 5 + i) * 5, Math.PI / 2, 0x8affb0); }
    });
    // The powder store: a cave with a door on it, for once in this place, for a good reason.
    g.fillStyle(0x0a0604, 0.4); g.fillEllipse(STORE.x, STORE.y + 10, 130, 34); for (const [dx, dy] of [[-34, -16], [0, -20], [34, -16], [-18, 2], [18, 2]]) keg(g, STORE.x + dx, STORE.y + dy - 4);
    if (v.carrying(v.mySlot) < 0 && [1, 2, 3].filter((k) => v.v[k] < 1).length > v.th.length && !v.st.dn) { ring(STORE.x, STORE.y + 6, 54, 0xffd070); arrow(STORE.x, STORE.y - 66 + Math.sin(t * 4) * 5, Math.PI / 2, 0xffd070); }
    for (const q of v.th) { if (q[2] === T_CARRIED) keg(hi, q[0], q[1] - 44); else { keg(g, q[0], q[1]); ring(q[0], q[1] + 8, 28, 0xffd070); } }
  },
  onFx: (kind, [x, y]) => ({ ms: kind === 'down' ? 1200 : 700, paint: ({ hi, air }, k) => { const R = kind === 'down' ? 230 : kind === 'bang' ? 120 : 40; for (let i = 0; i < (kind === 'down' ? 20 : 10); i++) { const a = -Math.PI + (i / (kind === 'down' ? 20 : 10)) * Math.PI, r = R * k * (0.6 + (i % 4) * 0.2); slabOf(hi, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7 + k * k * 120, 15 - (i % 3) * 4, i, 0xb89c70, k * 7, 1 - k); } for (let i = 0; i < 7; i++) { air.fillStyle(0xd8c49a, 0.35 * (1 - k)); air.fillCircle(x + Math.cos(i * 0.9) * R * 0.7 * k, y + Math.sin(i * 0.9) * R * 0.4 * k - k * 30, 20 + k * 34); } } }),
};
const knots = (v: View, i: number): number => { const q = LONG(v.v[8] === 1)[Math.min(1, v.v[0])][i]; return Math.round(v.v[8] === 1 ? q / 1.5 : q); };
/** Is this the moment for this one? The longest waits for nobody; the others wait for it to burn down to them. */
function due(h: Host, i: number): boolean {
  const v = h.v, len = LONG(v[8] === 1)[v[0]], lit = [0, 1, 2].filter((n) => v[4 + n] >= 0);
  if (v[1 + i] < 1 || v[4 + i] !== -1) return false;
  return lit.length ? Math.max(...lit.map((n) => v[4 + n])) <= len[i] + 0.2 : [0, 1, 2].every((n) => len[n] <= len[i]);
}

// ── 12. The block-crane ──────────────────────────────────────────────

export const MAST: Pt = { x: 620, y: 470 };
const YARD = Math.atan2(-70, 250), BOW = Math.atan2(185, -162), STERN = Math.atan2(185, -28), BRAKE: Pt = { x: 716, y: 516 }, TAIL = 90;
const boom = (a: number): number => (Math.sin(a) > 0.4 ? Math.min(250, 185 / Math.sin(a)) : 250);
const hookAt = (a: number): Pt => ({ x: MAST.x + Math.cos(a) * boom(a), y: MAST.y + Math.sin(a) * boom(a) });
const load = (party: number): number => (party === 1 ? 5 : party === 2 ? 6 : 8);
const near = (a: number, b: number, k = 0.14): boolean => Math.abs(wrap(a - b)) < k;
/** v: [where the boom points, a stone on the hook 0/1, hooking 0–1, stones in the bow, in the stern, how the crane is 0–1, waves of bearers sent, swinging (s), the way of the swing, stones wanted, list of the barge −1–1, seconds until the hook can be used, the brake coming off 0–1]. */
export const crane: Script = {
  name: 'load the barge with the block-crane',
  finale: true,
  crew: 2,
  begin: (h) => { h.v.push(-1.2, 0, 0, 0, 0, 1, 0, 0, 0, load(h.party), 0, 0, 0); h.tally(0, load(h.party)); },
  tick: (h) => {
    const v = h.v, on = v[3] + v[4];
    v[7] = Math.max(0, v[7] - h.dt); v[11] = Math.max(0, v[11] - h.dt); v[12] = Math.max(0, v[12] - h.dt * 0.8); v[10] += (clamp01((v[4] - v[3]) / 6 + 0.5) * 2 - 1 - v[10]) * Math.min(1, h.dt * 1.5);
    if (v[7] <= 0) v[8] *= Math.exp(-h.dt * 3);
    if (!h.people.some((p) => p.hold && !v[1] && dist(p, stand(YARD)) < 74)) v[2] = Math.max(0, v[2] - h.dt * 0.4);
    // The ones only a stone will stop.
    const marks = [0.2, 0.45, 0.72], waves = h.party <= 2 ? 2 : 3;
    if (v[6] < waves && on >= Math.ceil(marks[v[6]] * v[9])) {
      v[6]++; h.sfx('roar', 0.8); h.summon(BEARER); if (v[6] === 3 || (v[6] === 2 && h.party > 2)) h.summon(BEARER);
      h.say(['Tithe-Bearers, after the crane! Drop a stone on them!', 'More of them! Swing it onto THEM!', 'All of them are coming! Nearly there!'][v[6] - 1]); for (let i = 0; i < 2; i++) h.summon(null);
    }
    const at = bearers(h).filter((k) => dist(k, MAST) < 92).length;
    if (at) { v[5] -= h.dt * 0.022 * at; if (h.rnd() < h.dt * 1.5) { h.sfx('hammer-forge', 0.7); h.fx('knock', MAST.x, MAST.y - 20); } }
    if (v[5] <= 0) { h.lose('The crane is down, and the last of the stone with it.'); return; }
    h.progress((on + v[1] * 0.3) / v[9]); h.timer(Math.max(1, (v[9] - on) * 11 - v[1] * 5));
    if (on >= v[9]) { h.sfx('train-horn', 1); h.done(); }
  },
  focus: (v, _who, see) => {
    const t = tailAt(v.v[0]);
    see(0, t.x, t.y, 'Walk her round', 0, 104);
    if (v.v[1]) see(1, BRAKE.x, BRAKE.y, where(v) === 'bow' || where(v) === 'stern' ? 'Let go: onto the barge' : 'Let go!', v.v[12], 62);
    else if (near(v.v[0], YARD) && v.v[11] <= 0) { const s = stand(YARD); see(2, s.x, s.y, 'Hook a stone on', v.v[2], 74); }
  },
  use: (h, key, p) => {
    const v = h.v;
    if (key === 0) { const at = Math.atan2(p.y - MAST.y, p.x - MAST.x) + Math.PI, to = aim(h), d = wrap((near(at, to, 0.2) ? to : at) - v[0]) /* she likes to settle where she is wanted */, go = Math.max(-1, Math.min(1, d * 4)) * (h.party === 1 ? 1.25 : v[1] ? 0.95 : 1.15) * h.dt; if (Math.abs(d) < 0.02) return; v[0] = wrap(v[0] + (Math.abs(go) > Math.abs(d) ? d : go)); v[7] = 0.25; v[8] += (Math.sign(d) * 0.9 - v[8]) * Math.min(1, h.dt * 3); if (h.rnd() < h.dt * 2.4) h.sfx('gear-turn', 0.35); return; }
    if (key === 2) { v[2] += (h.dt / 1.3) * p.rate; if (v[2] >= 1) { v[2] = 0; v[1] = 1; h.sfx('chain', 0.8); } return; }
    if (!v[1]) return;
    const spot = where(h), at = hookAt(v[0]);
    if (p.bot && spot !== 'bow' && spot !== 'stern' && !bearers(h).some((k) => dist(k, at) < 78)) return;
    if (p.bot && (spot === 'bow' || spot === 'stern') && !near(v[0], aim(h), 0.12)) return;
    v[12] += h.dt * 4; if (v[12] < 1) return;
    v[12] = 0; v[1] = 0; v[11] = 0.7;
    if (spot === 'bow' || spot === 'stern') {
      const i = spot === 'bow' ? 3 : 4; v[i]++; h.fx('aboard', at.x, at.y); h.sfx('stone-slam', 0.9); h.shards(2);
      if (Math.abs(v[3] - v[4]) >= 3) { v[i] -= 2; h.fx('splash', at.x + (i === 3 ? -60 : 60), at.y + 20); h.sfx('splash', 1); h.say('Two over the side! BOTH ENDS! Load BOTH ENDS!'); }
      const n = v[3] + v[4]; h.tally(n, v[9]); if (n === Math.floor(v[9] / 2)) h.say('Half! Look, she is sitting lower.');
      return;
    }
    if (spot === 'sea') { h.fx('splash', at.x, at.y); h.sfx('splash', 1); h.say('That was the harbour. It has plenty.'); return; }
    h.fx('smash', at.x, at.y); h.sfx('stone-slam', 1); h.sfx('quake', 0.5); jolt(h, 0.05);
    for (const k of h.husks) if (dist(k, at) < 100) { k.incomingDamageMultiplier = 1; k.takeForeignDamage(k.maxHp * 4); }
    for (const p2 of h.people) if (dist(p2, at) < 56) { h.hurt(p2.id, 26); h.shove(p2.id, (p2.x - at.x) * 8, (p2.y - at.y) * 8); }
  },
  jobs: (h, p) => {
    const v = h.v, goal = aim(h), d = wrap(goal - v[0]), at = hookAt(v[0]), foe = target(h), brake: Job = { key: 'brake', ...BRAKE, near: 22 }, s = stand(YARD), hooking: Job = { key: 'hook', x: s.x, y: s.y, near: 24 };
    const lined = Math.abs(d) < (foe && v[1] ? 0.1 : 0.09), tail = tailAt(v[0] + Math.max(-0.62, Math.min(0.62, d))), swing: Job = { key: 'swing', ...tail, work: true, near: 10 };
    // Somebody has to be on the tail: whichever of the bots is nearest it.
    const first = p.bot && !h.people.some((q) => q.bot && q.id !== p.id && dist(q, swing) < dist(p, swing));
    if (!lined) return h.party === 1 ? [swing] : first ? [swing, v[1] ? brake : hooking] : dist(p, swing) < 96 ? [swing, v[1] ? brake : hooking] : v[1] ? (dist(p, BRAKE) < 60 ? [brake, swing] : [swing, brake]) : dist(p, s) < 70 ? [hooking, swing] : [swing, hooking];
    const drop = v[1] && (foe ? dist(foe, at) < 78 : true);
    if (v[1]) return [{ ...brake, work: !!drop }, ...(h.party === 1 ? [] : [{ key: 'by', x: s.x, y: s.y }])];
    return [{ ...hooking, work: v[11] <= 0 }, ...(h.party === 1 ? [] : [{ key: 'by', ...BRAKE }])];
  },
  anchor: () => ({ x: 590, y: 380, r: 190 }),
  lure: (_h, k) => (k.variant.id === BEARER ? { x: MAST.x - 62, y: MAST.y - 40 } : null),
  // They put it down for a breather. Always in the same place, bless them.
  pace: (_h, k) => (k.variant.id === BEARER && Math.abs(dist(k, MAST) - 250) < 40 ? 0.2 : 1),
  goal: (v) => (target(v) ? (v.v[1] ? 'Swing the stone over the Bearer and let go!' : 'Tithe-Bearers! Hook a stone, quick!') : v.v[1] ? 'Walk the stone round over the barge, and let go' : near(v.v[0], YARD) ? 'Hook on a stone' : 'Walk the boom round to the stone yard'),
  lights: (v) => [{ ...MAST, r: 190 }, { ...hookAt(v.v[0]), r: 150 }, { ...hookAt(YARD), r: 130 }, { x: 500, y: 660, r: 240 }],
  paint: ({ g, hi, air, v, t, ring, arrow, bar, npc }) => {
    const [a, has, hk, bow, stern, hp, , sw, dir, want, list] = v.v, at = hookAt(a), foe = target(v), goal = aim(v), sway = Math.sin(t * 3.1) * 5 + dir * -12, top = { x: MAST.x, y: MAST.y - 150 }, tip = { x: at.x, y: at.y - 172 };
    barge(g, hi, t, bow, stern, list, want); npc({ body: 0x9a6a4a, accent: 0x3a6a7a, hat: 'souwester', traits: ['scarf'], hand: 0x7a4e34 }, 392, 640 + Math.sin(t * 1.6) * 3, { talking: true, look: 0.4 });
    // The yard, with the Regent's mark on every one.
    const y = hookAt(YARD); g.fillStyle(0x0a0604, 0.35); g.fillEllipse(y.x + 30, y.y + 16, 170, 54); for (const [dx, dy] of [[78, -22], [36, -26], [84, 14]]) block(g, y.x + dx, y.y + dy + 12, 46, 36, 0xb8a888); if (!has || !near(a, YARD, 0.3)) block(g, y.x, y.y + 16, 48, 36, 0xc8b898);
    // Where a stone may go.
    for (const [q, s] of [[BOW, 'bow'], [STERN, 'stern']] as const) if (has && !foe) { const p = hookAt(q), it = near(goal, q); hi.lineStyle(4, it ? 0x8affb0 : 0xffd070, 0.6 + 0.3 * Math.sin(t * 6)); hi.strokeEllipse(p.x, p.y - 4, 74, 34); if (it) arrow(p.x, p.y - 58 + Math.sin(t * 5) * 6, Math.PI / 2, 0x8affb0); void s; }
    if (!has) { ring(y.x, y.y + 12, 46, 0xffd070); if (near(a, YARD)) { const s = stand(YARD); ring(s.x, s.y + 6, 32, 0x8affb0); arrow(s.x, s.y - 50 + Math.sin(t * 5) * 5, Math.PI / 2, 0x8affb0); } }
    if (foe && has) { g.lineStyle(5, 0xff5a3a, 0.6 + 0.4 * Math.sin(t * 10)); g.strokeEllipse(foe.x, foe.y + 14, 120, 60); arrow(foe.x, foe.y - 110 + Math.sin(t * 9) * 6, Math.PI / 2, 0xff5a3a); }
    // Its shadow says where the stone will land.
    g.fillStyle(0x0a0604, has ? 0.5 : 0.28); g.fillEllipse(at.x, at.y + 10, has ? 84 : 40, has ? 40 : 18); if (has) { g.lineStyle(3, 0xffffff, 0.55); g.strokeEllipse(at.x, at.y + 10, 84, 40); }
    // The tail, and which way to walk it.
    const tl = tailAt(a), d = wrap(goal - a), s = Math.sign(d) || 1; g.lineStyle(3, 0xffe09a, 0.3); g.strokeCircle(MAST.x, MAST.y, TAIL); if (Math.abs(d) > 0.09) { for (let i = 1; i < 5; i++) { const q = a + Math.PI + s * i * 0.3; if (i * 0.3 < Math.abs(d) + 0.2) arrow(MAST.x + Math.cos(q) * TAIL, MAST.y + Math.sin(q) * TAIL, q + (s * Math.PI) / 2, 0xffd070, clamp01(0.45 + Math.sin(t * 8 - i))); } }
    ring(tl.x, tl.y + 4, 28, sw > 0 ? 0x8affb0 : Math.abs(d) > 0.09 ? 0xffd070 : 0x8a7a60);
    // The crane: a stone foot, a mast, a boom of pine, and Brannoc's hook.
    g.fillStyle(0x0a0604, 0.45); g.fillEllipse(MAST.x, MAST.y + 12, 96, 36); g.fillStyle(INK, 1); g.fillEllipse(MAST.x, MAST.y + 4, 70, 38); g.fillStyle(0x9a8c78, 1); g.fillEllipse(MAST.x, MAST.y, 63, 31); g.fillStyle(0xbcae96, 1); g.fillEllipse(MAST.x, MAST.y - 5, 52, 22); for (let i = 0; i < 10; i++) { const q = i * 0.628 + a; g.fillStyle(0x3a3634, 1); g.fillCircle(MAST.x + Math.cos(q) * 27, MAST.y - 4 + Math.sin(q) * 12, 3); }
    const wood = (p: Pt, q: Pt, w: number): void => { stroke(hi, [p, q], w + 6, INK); stroke(hi, [p, q], w, 0x9a6c3c); stroke(hi, [{ x: p.x, y: p.y - w * 0.28 }, { x: q.x, y: q.y - w * 0.28 }], w * 0.28, 0xc89a60); };
    const back = { x: MAST.x - Math.cos(a) * 62, y: MAST.y - 128 - Math.sin(a) * 24 };
    rope(hi, back, { x: tl.x, y: tl.y - 6 }, sw > 0 ? 0xffe09a : 0xc8a874, 4, sw > 0 ? 0.95 : 0.5, t); hi.fillStyle(INK, 1); hi.fillCircle(tl.x, tl.y - 6, 7); hi.fillStyle(0xe8c890, 1); hi.fillCircle(tl.x, tl.y - 6, 4.5);
    wood({ x: MAST.x, y: MAST.y - 4 }, top, 17); wood(back, tip, 12); for (const q of [0.35, 0.7]) wood({ x: MAST.x, y: MAST.y - 90 }, { x: back.x + (tip.x - back.x) * q, y: back.y + (tip.y - back.y) * q }, 5); rope(hi, { x: top.x, y: top.y - 14 }, tip, 0x8a8480, 3, 1); rope(hi, { x: top.x, y: top.y - 14 }, back, 0x8a8480, 3, 1); block(hi, back.x, back.y + 20, 34, 30, 0x7a7068, false); hi.fillStyle(INK, 1); hi.fillCircle(top.x, top.y - 12, 9); hi.fillStyle(0xd8a040, 1); hi.fillCircle(top.x, top.y - 12, 6);
    const hx = at.x + sway, hy = at.y - (has ? 62 : near(a, YARD) ? 34 + hk * 10 : 70); rope(hi, tip, { x: hx, y: hy }, 0x6a6a72, 4, 1); hi.lineStyle(9, INK, 1); hi.beginPath(); hi.arc(hx - 3, hy + 12, 11, -1.2, 2.6); hi.strokePath(); hi.lineStyle(5, 0xa8acb8, 1); hi.beginPath(); hi.arc(hx - 3, hy + 12, 11, -1.2, 2.6); hi.strokePath();
    if (has) { hi.lineStyle(3.5, 0x4a4a52, 1); hi.lineBetween(hx, hy + 14, hx - 22, hy + 30); hi.lineBetween(hx, hy + 14, hx + 22, hy + 30); block(hi, hx, hy + 64, 52, 38, 0xc8b898); }
    // The brake.
    const on = has && Math.abs(d) < 0.12; g.fillStyle(0x0a0604, 0.4); g.fillEllipse(BRAKE.x, BRAKE.y + 6, 44, 15); g.fillStyle(INK, 1); g.fillRoundedRect(BRAKE.x - 15, BRAKE.y - 14, 30, 22, 4); g.fillStyle(0x6a665e, 1); g.fillRoundedRect(BRAKE.x - 12, BRAKE.y - 11, 24, 16, 3); const la = has ? -0.5 : 0.5; stroke(hi, [{ x: BRAKE.x, y: BRAKE.y - 10 }, { x: BRAKE.x + Math.sin(la) * 34, y: BRAKE.y - 10 - Math.cos(la) * 34 }], 9, INK); stroke(hi, [{ x: BRAKE.x, y: BRAKE.y - 10 }, { x: BRAKE.x + Math.sin(la) * 34, y: BRAKE.y - 10 - Math.cos(la) * 34 }], 5, 0xb0acb4); hi.fillStyle(0xe8402a, 1); hi.fillCircle(BRAKE.x + Math.sin(la) * 34, BRAKE.y - 10 - Math.cos(la) * 34, 7.5); ring(BRAKE.x, BRAKE.y + 8, 32, on ? 0x8affb0 : 0x8a7a60); if (on) arrow(BRAKE.x, BRAKE.y - 72 + Math.sin(t * 8) * 6, Math.PI / 2, 0x8affb0);
    if (hk > 0) bar(y.x, y.y - 46, 60, hk, 0xffd070);
    if (hp < 0.995) { bar(MAST.x, MAST.y - 178, 110, hp, hp < 0.4 ? 0xff5a3a : 0xd8c890); if (hp < 0.6) for (let i = 0; i < 5; i++) { const u = (t * 0.8 + i / 5) % 1; air.fillStyle(0x5a5048, 0.4 * (1 - u)); air.fillCircle(MAST.x + Math.sin(i * 3 + t) * 18, MAST.y - 40 - u * 90, 8 + u * 16); } }
  },
  onFx: (kind, [x, y]) => ({ ms: 750, paint: ({ hi, g }, k) => {
    if (kind === 'knock') { spray(hi, x, y, k, 60, 9, 0xe8c890); return; }
    if (k < 0.16 && kind !== 'splash') { block(hi, x, y + 14 - (0.16 - k) * 380, 52, 38, 0xc8b898); return; }
    const q = (k - 0.16) / 0.84; if (q < 0) return; if (kind === 'smash') { for (let i = 0; i < 11; i++) { const a = i * 0.571; slabOf(hi, x + Math.cos(a) * 120 * q, y + Math.sin(a) * 66 * q - Math.sin(q * 3.14) * 46, 15 - (i % 3) * 4, i, 0xb8a888, q * 6, 1 - q); } g.lineStyle(10 * (1 - q), 0xffe0a0, 1 - q); g.strokeEllipse(x, y + 8, 260 * q, 140 * q); } else spray(hi, x, y, q, kind === 'splash' ? 130 : 80, 18, kind === 'splash' ? 0xd8f4ff : 0xd8c8a0);
  } }),
};
const tailAt = (a: number): Pt => ({ x: MAST.x - Math.cos(a) * TAIL, y: MAST.y - Math.sin(a) * TAIL });
/** Where the hook man stands: beside the stone, not under it. */
const stand = (a: number): Pt => { const p = hookAt(a); return { x: p.x - 18, y: p.y + 46 }; };
const bearers = (v: View): View['husks'] => v.husks.filter((k) => k.variant.id === BEARER);
/** A bearer the boom can reach, or is about to. */
function target(v: View): View['husks'][number] | null { return bearers(v).filter((k) => { const d = dist(k, MAST); return d > 175 && d < 345; }).sort((a, b) => dist(a, MAST) - dist(b, MAST))[0] ?? null; }
/** Where the boom ought to be pointing. */
function aim(v: View): number {
  if (!v.v[1]) return YARD;
  const k = target(v); if (k) return Math.atan2(k.y - MAST.y, k.x - MAST.x);
  return v.v[3] <= v.v[4] ? BOW : STERN;
}
function where(v: View): 'bow' | 'stern' | 'sea' | 'quay' { const a = v.v[0]; return near(a, BOW, 0.17) ? 'bow' : near(a, STERN, 0.17) ? 'stern' : hookAt(a).y > 604 && !(hookAt(a).x > 645 && hookAt(a).x < 755) ? 'sea' : 'quay'; }
/** The Heavy Heart: a flat iron-bound stone barge with a mast as an afterthought. */
function barge(g: G, hi: G, t: number, bow: number, stern: number, list: number, want: number): void {
  const deep = ((bow + stern) / want) * 14, b = Math.sin(t * 1.5) * 3 + deep, x0 = 352, x1 = 646, y = 652, tilt = (x: number): number => list * ((x - 499) / 147) * 9 + b - 8;
  fillPts(g, wobble(499, y + 30, 178, 44, t, 5, 0.03), 0xbfe0e8, 0.35);
  const hull = (e: number, c: number, dy: number): void => fillPts(g, [{ x: x0 - 14 - e, y: y - 26 + tilt(x0) + dy }, { x: x1 + e, y: y - 26 + tilt(x1) + dy }, { x: x1 - 8 + e, y: y + 40 + tilt(x1) * 0.5 + dy }, { x: x0 + 16 - e, y: y + 40 + tilt(x0) * 0.5 + dy }], c, 1);
  hull(4, INK, 2); hull(0, 0x5a3a24, 0); fillPts(g, [{ x: x0 - 6, y: y - 22 + tilt(x0) }, { x: x1 - 4, y: y - 22 + tilt(x1) }, { x: x1 - 8, y: y + 14 + tilt(x1) }, { x: x0 + 4, y: y + 14 + tilt(x0) }], 0x8a6238, 1);
  for (let i = 1; i < 11; i++) { const x = x0 + i * 26.6; g.lineStyle(2, 0x4a3018, 0.9); g.lineBetween(x, y - 21 + tilt(x), x, y + 13 + tilt(x)); } g.lineStyle(5, 0x3c3a40, 1); g.lineBetween(x0 - 10, y + 17 + tilt(x0), x1 - 2, y + 17 + tilt(x1)); g.lineBetween(x0 + 2, y + 30 + tilt(x0) * 0.6, x1 - 6, y + 30 + tilt(x1) * 0.6); for (let i = 0; i < 12; i++) { const x = x0 + 4 + i * 25; g.fillStyle(0x8a868e, 1); g.fillCircle(x, y + 17 + tilt(x), 2.6); }
  const pile = (n: number, cx: number): void => { for (let i = 0; i < n; i++) { const row = i < 3 ? 0 : i < 5 ? 1 : 2, col = row === 0 ? i - 1 : row === 1 ? i - 3.5 : 0; block(g, cx + col * 34, y + 6 - row * 22 + tilt(cx), 32, 26, 0xc0b090); } }; pile(bow, 452); pile(stern, 588);
  // Her two bobs of paint, and somebody's washing.
  g.fillStyle(0xe8b040, 1); g.fillCircle(x0 + 14, y + 24 + tilt(x0) * 0.8, 5); hi.fillStyle(INK, 1); hi.fillRect(516, y - 104 + tilt(516), 9, 92); hi.fillStyle(0x9a6c3c, 1); hi.fillRect(518, y - 102 + tilt(516), 5, 88); fillPts(hi, [{ x: 525, y: y - 100 + tilt(516) }, { x: 556 + Math.sin(t * 4) * 4, y: y - 92 + Math.sin(t * 3) * 3 + tilt(516) }, { x: 525, y: y - 82 + tilt(516) }], 0xe85a3a, 1);
}
