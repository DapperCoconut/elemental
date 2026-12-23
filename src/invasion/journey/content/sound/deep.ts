import { mixC, mulberry, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, isleHusk, type Host, type Job, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_GROUND, type Pt } from '../../JourneyTypes';
import { fillPts, handWheel, post, spray, wobble } from '../kit';
import { INK, SILK, eyes, orb, poly, quaver, ripples, shutEyes } from './art';
import { cry } from './din';
import { nearFirst } from './organ';
import { round2 } from './ways';

// ── 3. Hush, little one ──────────────────────────────────────────────

const NURSERY: Pt = { x: 900, y: 136 }, SLEDGE: Pt = { x: 156, y: 600 };
const BOXES: Pt[] = [{ x: 760, y: 262 }, { x: 570, y: 420 }, { x: 390, y: 540 }];
const KIDS = [{ name: 'Pim', c: 0xe8a07a, w: 0x5a8ac8 }, { name: 'Dot', c: 0xc88a6a, w: 0xe8b84a }, { name: 'Little Wick', c: 0xf0c0a0, w: 0x7ab86a }, { name: 'Bernadette', c: 0xe8987a, w: 0xd85a6a }];
const HOW_MANY = 4;
/** Seconds of being carried before this one has had enough. Bernadette has had enough already. */
const TEMPER = [6.5, 6, 5.4, 3.8], TUNE = 13, EARSHOT = 150;
const soothed = (v: View, x: number, y: number): boolean => BOXES.some((b, i) => v.v[4 + i] > 0 && dist(b, { x, y }) < EARSHOT);
/** v: 0 taken home, 1 how near she is to crying 0–1, 2 crying (s), 3 being rocked (s), 4–6 each music box (s of tune left). th[0]: the child. */
export const child: Script = {
  name: 'hush, little one',
  begin: (h) => { h.v.push(0, 0.1, 0, 0, 0, 0, 0); h.th.push([NURSERY.x, NURSERY.y, T_GROUND, 0]); h.tally(0, HOW_MANY); },
  tick: (h) => {
    const v = h.v, q = h.th[0], i = Math.min(3, v[0]), at = { x: q[0], y: q[1] };
    for (const n of [4, 5, 6]) v[n] = Math.max(0, v[n] - h.dt);
    v[3] = Math.max(0, v[3] - h.dt); v[2] = Math.max(0, v[2] - h.dt);
    const out = q[2] === T_CARRIED || dist(at, NURSERY) > 40, near = h.husks.some((k) => dist(k, at) < 120);
    if (!out) v[1] = Math.max(0.1, v[1] - h.dt * 0.2);
    else if (v[3] > 0) v[1] = Math.max(0, v[1] - h.dt / 1.5);
    else if (soothed(h, at.x, at.y)) v[1] = Math.max(0, v[1] - h.dt / 2.6);
    else v[1] += (h.dt / (TEMPER[i] * (h.party === 1 ? 1.25 : 1))) * (near ? 1.7 : 1);
    if (v[1] >= 1) {
      v[1] = 0.5; v[2] = 2.8; h.sfx('screech', 0.7); h.fx('wail', at.x, at.y); cry(h, at.x, at.y, 3.2, 0.2);
      h.say([`${KIDS[i].name} is off. They heard that in the next valley.`, 'Rock her! ROCK her!', 'It is not her fault. It is very much her problem, though.'][Math.floor(h.rnd() * 3)]);
    }
    if (v[2] > 0) cry(h, at.x, at.y, 2.6);
    if (dist(at, SLEDGE) < 62) {
      v[0]++; v[1] = 0.1; v[2] = 0; h.tally(v[0], HOW_MANY); h.shards(1); h.sfx('dream-chime', 0.7); h.fx('home', SLEDGE.x, SLEDGE.y);
      if (v[0] >= HOW_MANY) { h.done(); return; }
      h.th[0] = [NURSERY.x, NURSERY.y, T_GROUND, 0];
      const last = v[0] === HOW_MANY - 1;
      h.say(last ? 'That leaves Bernadette. Nobody has ever got Bernadette to do anything quietly.' : ['', 'One in the blankets. Back for the next.', 'Two. Do NOT sing. He fined people for singing to them.'][v[0]] ?? 'Next.');
      h.summon(last ? isleHusk('sound', 'shusher') : null); if (h.party > 1) h.summon(null);
    }
    h.progress((v[0] + clamp01(1 - dist(at, SLEDGE) / dist(NURSERY, SLEDGE))) / HOW_MANY);
  },
  focus: (v, who, see) => {
    const q = v.th[0], me = v.whereIs(who);
    if (!q) return;
    if (v.carrying(who) === 0) { if (me) see(1, me.x, me.y, 'Rock her', v.v[1]); return; }
    if (q[2] === T_GROUND) see(0, q[0], q[1], 'Pick her up', 0, 66);
    BOXES.forEach((b, i) => see(4 + i, b.x, b.y, 'Wind the music box', v.v[4 + i] / TUNE, 64));
  },
  use: (h, k, p) => {
    const v = h.v;
    if (k === 0) h.take(0, p.id);
    else if (k === 1) { if (h.carrying(p.id) === 0) v[3] = 0.2; }
    else { if (v[k] <= 0) h.sfx('crystal-chime', 0.5); v[k] = Math.min(TUNE, v[k] + h.dt * 9 * p.rate); if (h.rnd() < h.dt * 3) h.sfx('gear-turn', 0.25); }
  },
  jobs: (h, p) => {
    const v = h.v, q = h.th[0], at = { x: q[0], y: q[1] };
    if (h.carrying(p.id) === 0) {
      if (v[1] > 0.7 || v[2] > 0 || (p.hold && v[1] > 0.14)) return [{ key: 'rock', x: p.x, y: p.y, work: true, near: 60 }];
      return [{ key: 'home', x: SLEDGE.x + 8, y: SLEDGE.y - 6, near: 16 }];
    }
    const out: Job[] = [];
    if (q[2] === T_GROUND) out.push({ key: 'child', x: at.x, y: at.y + 14, work: true });
    // Go on ahead and set the next one playing.
    BOXES.forEach((b, i) => { const ahead = q[2] === T_GROUND ? i === 0 : b.x < at.x + 60 && dist(b, at) < 420; if (ahead && (v[4 + i] < 4 || (p.hold && dist(p, b) < 60 && v[4 + i] < TUNE - 1))) out.push({ key: `box${i}`, x: b.x, y: b.y + 26, work: true }); });
    return out;
  },
  crew: 2,
  anchor: (h) => ({ x: h.th[0][0], y: h.th[0][1] + 20, r: 110 }),
  speed: (v, who) => (who >= 0 && v.carrying(who) === 0 ? (v.v[3] > 0 ? 0.24 : 0.58) : 1),
  goal: (v) => { const q = v.th[0], mine = v.carrying(v.mySlot) === 0; if (!q) return null; if (v.v[2] > 0) return 'SHE IS CRYING. Rock her!'; return mine ? (v.v[1] > 0.6 ? 'Stop and rock her!' : 'Carry her to the sledge') : q[2] === T_CARRIED ? 'Go ahead and wind the music boxes' : null; },
  paint: ({ g, hi, air, v, t, ring, arrow, npc }) => {
    const q = v.th[0], n = v.v[0], total = HOW_MANY;
    BOXES.forEach((b, i) => {
      const on = v.v[4 + i] > 0, k = v.v[4 + i] / TUNE;
      if (on) { g.fillStyle(0xffe0a0, 0.1); g.fillCircle(b.x, b.y, EARSHOT); g.lineStyle(3, 0xffe0a0, 0.4 + 0.2 * Math.sin(t * 4)); g.strokeCircle(b.x, b.y, EARSHOT); for (let m = 0; m < 5; m++) { const u = (t * 0.45 + m / 5) % 1, a = m * 2.4 + t * 0.5; quaver(air, b.x + Math.cos(a) * (18 + u * 90), b.y - 30 + Math.sin(a) * 40 * u - u * 30, 1, [0xffe0a0, 0xffb0c0, 0xb0e0ff][m % 3], 1 - u); } }
      musicBox(g, hi, b.x, b.y, t, on, i); if (on) { hi.lineStyle(4, 0xffd878, 1); hi.beginPath(); hi.arc(b.x, b.y - 22, 34, -1.57, -1.57 + 6.28 * k); hi.strokePath(); }
      const next = !on && !!q && q[2] === T_CARRIED && b.x < q[0] + 40 && dist(b, { x: q[0], y: q[1] }) < 420; ring(b.x, b.y + 12, 34, on ? 0x8affb0 : next ? 0xffd070 : 0x8a8aa0); if (next) arrow(b.x, b.y - 84 + Math.sin(t * 6) * 6, Math.PI / 2, 0xffd070);
    });
    // The nursery's baskets, and the sledge with Mother Batten sat on the back of it.
    for (let i = n + (q && q[2] !== T_GROUND ? 1 : 0); i < total; i++) { const x = NURSERY.x + 62 + (i - n) * 46, y = NURSERY.y + 4; if (i === n) continue; basket(g, x, y); infant(g, x, y - 6, KIDS[i], t + i, 0, false); }
    basket(g, NURSERY.x, NURSERY.y + 6);
    const S = SLEDGE; g.fillStyle(0x4a5a7a, 0.35); g.fillEllipse(S.x, S.y + 26, 190, 34); for (const s of [0, 1]) { g.lineStyle(9, INK, 1); g.beginPath(); g.moveTo(S.x + 84, S.y + 18 + s * 12); g.lineTo(S.x - 72, S.y + 18 + s * 12); g.lineTo(S.x - 94, S.y + 2 + s * 12); g.strokePath(); g.lineStyle(5, 0xc88a4a, 1); g.beginPath(); g.moveTo(S.x + 84, S.y + 18 + s * 12); g.lineTo(S.x - 72, S.y + 18 + s * 12); g.lineTo(S.x - 94, S.y + 2 + s * 12); g.strokePath(); }
    g.fillStyle(INK, 1); g.fillRoundedRect(S.x - 74, S.y - 22, 156, 42, 9); g.fillStyle(0xa84a4a, 1); g.fillRoundedRect(S.x - 71, S.y - 19, 150, 36, 8); g.fillStyle(0xd8706a, 1); g.fillRect(S.x - 64, S.y - 15, 136, 6); for (let i = 0; i < 5; i++) { g.fillStyle(0xf0c860, 1); g.fillCircle(S.x - 56 + i * 30, S.y + 8, 3); }
    fillPts(g, wobble(S.x - 10, S.y - 20, 60, 14, 0, 3, 0.06), 0xf0ece0, 1); for (let i = 0; i < n; i++) infant(g, S.x - 52 + i * 30, S.y - 26, KIDS[i], t + i, 0, false);
    npc({ body: 0xd8a880, accent: 0x5a6a9a, hat: 'hood', traits: ['scarf'] }, S.x + 66, S.y - 34, { talking: n > 0 && Math.sin(t) > 0, look: 0 });
    if (!q || n >= total) return;
    const held = q[2] === T_CARRIED, kid = KIDS[n], m = v.v[1], sob = v.v[2] > 0, sway = v.v[3] > 0 ? Math.sin(t * 7) * 9 : 0, x = q[0] + (held ? 16 + sway : 0), y = q[1] - (held ? 16 : 0);
    infant(held ? hi : g, x, y, kid, t, m, sob);
    if (!held) { ring(q[0], q[1] + 6, 34, 0xffd070); arrow(q[0], q[1] - 52 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070); } else { ring(S.x, S.y + 6, 62, 0x8affb0); if (v.carrying(v.mySlot) === 0) arrow(S.x, S.y - 84 + Math.sin(t * 5) * 6, Math.PI / 2, 0x8affb0); }
    // Her temper, over her head where everybody can keep an eye on it.
    const c = m > 0.7 ? 0xff5a4a : m > 0.4 ? 0xffb84a : 0x8affb0; air.fillStyle(INK, 0.9); air.fillRoundedRect(q[0] - 34, q[1] - 66, 68, 12, 6); air.fillStyle(c, 1); air.fillRoundedRect(q[0] - 31, q[1] - 63, 62 * clamp01(m), 6, 3); if (sob) ripples(air, x, y, t * 1.6, 1.6, 0xff7a6a, 90);
  },
  onFx: (kind, [x, y]) => ({ ms: kind === 'wail' ? 1100 : 800, paint: ({ hi }, k) => { if (kind === 'home') { for (let i = 0; i < 9; i++) quaver(hi, x + Math.cos(i * 0.7) * 100 * k, y - 20 + Math.sin(i * 0.7) * 60 * k - k * 40, 1.4, [0xffe0a0, 0xffb0c0, 0x9ae0b0][i % 3], 1 - k); return; } for (let i = 0; i < 4; i++) { const q = clamp01(k * 1.4 - i * 0.13); hi.lineStyle(7 * (1 - q), 0xff7a6a, 1 - q); hi.strokeEllipse(x, y, 700 * q, 520 * q); } } }),
};
function basket(g: G, x: number, y: number): void { g.fillStyle(0x3a4a6a, 0.35); g.fillEllipse(x, y + 13, 50, 14); g.fillStyle(INK, 1); g.fillEllipse(x, y + 4, 46, 24); g.fillStyle(0xb8844a, 1); g.fillEllipse(x, y + 4, 41, 19); for (let i = -2; i <= 2; i++) { g.lineStyle(2, 0x7a5228, 1); g.lineBetween(x + i * 8 - 3, y + 2, x + i * 8 + 3, y + 12); } g.fillStyle(0xf4f0e4, 1); g.fillEllipse(x, y - 1, 35, 12); }
/** A round face, a shawl, and one curl. */
function infant(g: G, x: number, y: number, k: { c: number; w: number }, t: number, mood: number, sob: boolean): void {
  const j = sob ? Math.sin(t * 40) * 1.6 : 0, r = 11; x += j;
  g.fillStyle(INK, 1); g.fillEllipse(x, y + 6, 34, 26); g.fillStyle(k.w, 1); g.fillEllipse(x, y + 6, 30, 22); g.fillStyle(mixC(k.w, 0xffffff, 0.4), 1); g.fillEllipse(x - 5, y + 11, 13, 6); g.fillStyle(INK, 1); g.fillCircle(x, y - 3, r + 2.2); g.fillStyle(mixC(k.c, 0xff4a3a, sob ? 0.45 : mood * 0.3), 1); g.fillCircle(x, y - 3, r); g.fillStyle(0xffffff, 0.35); g.fillEllipse(x - 3, y - 8, 8, 4); g.lineStyle(2.4, 0x6a4028, 1); g.beginPath(); g.arc(x + 1, y - 14, 3.4, -0.4, 4.2); g.strokePath();
  if (sob) { shutEyes(g, x, y - 3, r); g.fillStyle(INK, 1); g.fillEllipse(x, y + 2.6, 9, 7); g.fillStyle(0xd84a5a, 1); g.fillEllipse(x, y + 4, 5, 3); for (const s of [-1, 1]) { const u = (t * 2.4 + (s > 0 ? 0.5 : 0)) % 1; g.fillStyle(0x9ae0ff, 1 - u * 0.6); g.fillCircle(x + s * (8 + u * 14), y - 4 - Math.sin(u * 3) * 8, 2.8); } } else if (mood > 0.35) { eyes(g, x, y - 4, r, 1.57); g.lineStyle(1.8, INK, 1); g.beginPath(); g.arc(x, y + 5, 3, Math.PI + 0.4, -0.4); g.strokePath(); } else { shutEyes(g, x, y - 2, r); g.lineStyle(1.6, INK, 1); g.beginPath(); g.arc(x, y + 1, 2.4, 0.3, 2.8); g.strokePath(); }
}
function musicBox(g: G, hi: G, x: number, y: number, t: number, on: boolean, i: number): void {
  const c = [0xc85a6a, 0x4a8ab0, 0x7a5aa8][i]; g.fillStyle(0x3a4a6a, 0.35); g.fillEllipse(x, y + 14, 70, 18); g.fillStyle(INK, 1); g.fillRoundedRect(x - 29, y - 16, 58, 31, 6); g.fillStyle(c, 1); g.fillRoundedRect(x - 26, y - 13, 52, 25, 5); g.fillStyle(mixC(c, 0xffffff, 0.4), 1); g.fillRect(x - 22, y - 11, 44, 4); for (const s of [-1, 1]) { g.fillStyle(0xf0c860, 1); g.fillRect(x + s * 21 - 3, y - 13, 6, 25); }
  poly(g, [[x - 29, y - 16], [x + 29, y - 16], [x + 24, y - 37], [x - 24, y - 37]], INK); poly(g, [[x - 25, y - 18], [x + 25, y - 18], [x + 21, y - 34], [x - 21, y - 34]], 0xf0e0d0); handWheel(g, x + 37, y - 2, 7, on ? -t * 5 : 0, 0xd8a03a);
  const a = on ? t * 3 : i, dy = on ? Math.abs(Math.sin(t * 5)) * 4 : 0; orb(hi, x, y - 27 - dy, 7.5, 0xfff0f0, on ? t * 8 : 0, [{ x: x + Math.cos(a) * 12, y: y - 37 - dy }, { x: x - Math.cos(a) * 12, y: y - 37 - dy }], 0xe88aa0); poly(hi, [[x - 5, y - 25 - dy], [x + 5, y - 25 - dy], [x + 13, y - 18 - dy], [x - 13, y - 18 - dy]], 0xff9ab0);
}

// ── 4. The shout ─────────────────────────────────────────────────────

const STONES: Pt[] = [{ x: 600, y: 210 }, { x: 890, y: 500 }, { x: 330, y: 470 }], FAR = 480, LAST = 5.4;
const LAMP: Pt = { x: 118, y: 392 };
const HOLES: (Pt & { r: number })[] = [{ x: 440, y: 262, r: 40 }, { x: 610, y: 420, r: 46 }, { x: 765, y: 400, r: 36 }, { x: 480, y: 580, r: 42 }, { x: 950, y: 630, r: 38 }, { x: 745, y: 225, r: 36 }, { x: 250, y: 330, r: 34 }];
/** Where a frightened person ends up, in the dark. */
const NOOKS: Pt[] = [{ x: 330, y: 200 }, { x: 520, y: 320 }, { x: 690, y: 520 }, { x: 1060, y: 250 }, { x: 590, y: 640 }, { x: 1060, y: 560 }, { x: 620, y: 300 }, { x: 860, y: 300 }, { x: 990, y: 400 }];
const LOST: { body: number; accent: number }[] = [{ body: 0xe0a878, accent: 0x4a7ab0 }, { body: 0xb87a50, accent: 0xb85a5a }, { body: 0xf0c8a0, accent: 0x6a9a5a }, { body: 0x9a6a4a, accent: 0xd8a03a }, { body: 0xe8b890, accent: 0x8a5ab0 }];
const lost = (h: { party: number }): number => (h.party === 1 ? 4 : 8);
const echoR = (v: View, i: number): number => (v.v[i] <= 0 ? 0 : FAR * clamp01((LAST - v.v[i]) / 0.9));
const echoA = (v: View, i: number): number => clamp01(v.v[i] / 1.7);
const seen = (v: View, x: number, y: number): boolean => STONES.some((s, i) => v.v[i] > 0.5 && dist(s, { x, y }) < echoR(v, i));
/** v: 0–2 how long each stone's echo lasts yet (s), 3 brought in, 4–6 what answers at each stone (s until it does; below 0: nothing). 7–9 each stone's rest (s), 10–17 how far each of the lost has been talked round 0–1. th: the lost. */
export const shout: Script = {
  name: 'shout, and look quickly',
  begin: (h) => {
    h.v.push(0, 0, 0, 0, -1, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); const pool = [...NOOKS];
    // Never two in the first corner anybody looks in.
    for (let i = 0; i < lost(h); i++) { const q = pool.splice(Math.floor(h.rnd() * pool.length), 1)[0]; h.th.push([q.x, q.y, T_GROUND, 0]); }
    h.tally(0, lost(h));
  },
  tick: (h) => {
    const v = h.v;
    for (let i = 0; i < 3; i++) {
      v[i] = Math.max(0, v[i] - h.dt); v[7 + i] = Math.max(0, v[7 + i] - h.dt);
      if (v[4 + i] <= 0) continue;
      v[4 + i] = Math.max(0, v[4 + i] - h.dt);
      if (v[4 + i] > 0) continue;
      v[4 + i] = -1; const s = STONES[i]; h.fx('answer', s.x, s.y); h.sfx('roar', 0.6); cry(h, s.x, s.y, 2, 0.03);
      for (const p of h.people) { const d = dist(p, s); if (d < 100) { h.hurt(p.id, 24); h.shove(p.id, ((p.x - s.x) / (d || 1)) * 520, ((p.y - s.y) / (d || 1)) * 520 + 40); } }
    }
    for (let i = h.th.length - 1; i >= 0; i--) {
      const q = h.th[i];
      if (q[2] !== T_CARRIED || dist({ x: q[0], y: q[1] }, LAMP) > 74) continue;
      h.th.splice(i, 1); v.splice(10 + i, 1); v.push(0); v[3]++; h.tally(v[3], lost(h)); h.shards(1); h.sfx('heal', 0.5); h.fx('found', LAMP.x, LAMP.y);
      if (v[3] === 1) h.say('One! He says there are more. He says it with his hands: they never got their voices back.');
      if (v[3] === Math.floor(lost(h) / 2)) { h.say('Something in here has started shouting BACK. Shout, then get away from the stone!'); h.sfx('echo-ping', 0.9); h.summon(isleHusk('sound', 'soprano')); h.summon(isleHusk('sound', 'soprano')); }
    }
    h.progress(v[3] / lost(h));
    if (v[3] >= lost(h)) h.done();
  },
  focus: (v, who, see) => {
    if (v.carrying(who) < 0) v.th.forEach((q, i) => { if (q[2] === T_GROUND && (seen(v, q[0], q[1]) || v.everyone().some((p) => p.id === who && dist(p, { x: q[0], y: q[1] }) < 52))) see(10 + i, q[0], q[1], 'Coax them up', v.v[10 + i], 62); });
    STONES.forEach((s, i) => { if (v.v[7 + i] <= 0) see(i, s.x, s.y, 'SHOUT', 0, 66); });
  },
  use: (h, k, p) => {
    if (k >= 10) { const i = k - 10; h.v[k] += (h.dt / (h.party === 1 ? 1.4 : 2.8)) * p.rate; if (h.v[k] >= 1 && h.th[i]) { h.take(i, p.id); h.sfx('dream-chime', 0.4); } return; }
    if (!(p.tap || p.bot) || h.v[7 + k] > 0) return;
    const s = STONES[k]; h.v[k] = LAST; h.v[7 + k] = h.party === 1 ? 7 : 10; cry(h, s.x, s.y, 2.3, 0.05); h.sfx('echo-ping', 0.9); h.sfx('sonic-pulse', 0.5); h.fx('shout', s.x, s.y);
    if (h.v[3] >= Math.floor(lost(h) / 2)) h.v[4 + k] = 1.7;
  },
  jobs: (h, p) => {
    const v = h.v, left = h.th.map((q, i) => ({ x: q[0], y: q[1], s: q[2], i })).filter((q) => q.s === T_GROUND);
    if (h.carrying(p.id) >= 0) return [{ key: 'home', ...round(p, { x: LAMP.x + 20, y: LAMP.y }), near: 14 }];
    const was = after.get(p.f), seenNow = left.filter((q) => seen(h, q.x, q.y) || dist(q, p) < 90 || (was && dist(was, q) < 6));
    const mine = seenNow.find((q) => was && dist(was, q) < 6) ?? [...seenNow].sort((a, b) => dist(a, p) - dist(b, p))[0];
    if (mine) after.set(p.f, { x: mine.x, y: mine.y }); else after.delete(p.f);
    const out: Job[] = (p.bot ? seenNow : mine ? [mine] : []).map((q): Job => ({ key: `lost${q.i}`, ...(dist(p, q) < 80 ? { x: q.x, y: q.y } : round(p, q)), work: true, near: 24 }));
    nearFirst(p, out);
    if (!left.length) return [];
    // Whoever is not running does the shouting, from the stone that will show the most.
    const best = [0, 1, 2].filter((i) => v[4 + i] < 0 && v[7 + i] < 2).sort((a, b) => Number(dist(STONES[a], left[0]) > FAR) - Number(dist(STONES[b], left[0]) > FAR) || dist(STONES[a], p) - dist(STONES[b], p))[0];
    if (best === undefined) return out;
    const s = STONES[best], there = dist(p, s) < 80, call: Job = { key: 'shout', ...(there ? { x: s.x, y: s.y + 34 } : round(p, { x: s.x, y: s.y + 34 })), work: v[7 + best] <= 0, near: 20 };
    return p.bot && !out.length ? [call] : p.bot && h.people.filter((o) => dist(o, s) < 90).length === 0 && !STONES.some((_, i) => v[i] > 2.5) ? [call, ...out] : [...out, call];
  },
  crew: 2,
  anchor: () => ({ x: 560, y: 400, r: 200 }),
  harm: (v, x, y) => (holeAt(v, x, y, 0.82) ? 11 : 0),
  danger: (v, x, y) => !!holeAt(v, x, y, 1.12) || STONES.some((s, i) => v.v[4 + i] > 0 && v.v[4 + i] < 1.4 && dist(s, { x, y }) < 112),
  speed: (v, who, x, y) => (who >= 0 && holeAt(v, x, y, 0.82) ? 0.55 : who >= 0 && v.carrying(who) >= 0 ? 0.74 : 1),
  dark: () => 0.93,
  lights: (v) => [{ x: LAMP.x, y: LAMP.y - 20, r: 170 }, ...STONES.map((s, i) => ({ x: s.x, y: s.y, r: v.v[i] > 0 ? Math.max(74, echoR(v, i)) : 74, a: v.v[i] > 0 ? 0.35 + 0.65 * echoA(v, i) : 0.75 })), ...v.th.filter((q) => q[2] === T_CARRIED).map((q) => ({ x: q[0], y: q[1], r: 90 }))],
  goal: (v) => (v.carrying(v.mySlot) >= 0 ? 'Bring them to the lamp. Mind the holes' : STONES.some((_, i) => v.v[i] > 0.5) ? 'Look! Quickly, before it fades!' : null),
  paint: ({ g, hi, air, v, t, ring, arrow, bar, npc }) => {
    for (const q of HOLES) { fillPts(g, wobble(q.x, q.y, q.r * 1.16, q.r * 0.9, 0, q.x, 0.08), 0x5a6270, 1); fillPts(g, wobble(q.x, q.y + 3, q.r * 1.02, q.r * 0.77, 0, q.x, 0.08), 0x1a1c28, 1); fillPts(g, wobble(q.x, q.y + 7, q.r * 0.82, q.r * 0.58, 0, q.x, 0.08), 0x04040a, 1); const r = mulberry(q.x); for (let i = 0; i < 7; i++) { const a = r() * 6.28; g.lineStyle(2.5, 0x14161e, 0.9); g.lineBetween(q.x + Math.cos(a) * q.r, q.y + Math.sin(a) * q.r * 0.8, q.x + Math.cos(a) * q.r * (1.3 + r() * 0.3), q.y + Math.sin(a) * q.r * (1 + r() * 0.25)); } }
    STONES.forEach((s, i) => {
      const on = v.v[i] > 0, back = v.v[4 + i] > 0; earStone(g, hi, s.x, s.y, t, on);
      if (on) { const r = echoR(v, i); for (let n = 0; n < 3; n++) { air.lineStyle(6 - n * 1.8, 0xa8e8f0, 0.5 * echoA(v, i) * (r < FAR ? 1 : 0.35)); air.strokeCircle(s.x, s.y, Math.max(4, r - n * 22)); } }
      if (back) { ring(s.x, s.y, 100, 0xff5a4a); air.lineStyle(5, 0xff5a4a, 0.9); air.strokeCircle(s.x, s.y, 100 * clamp01(v.v[4 + i] / 1.7) + 6); } else if (v.v[7 + i] > 0) { ring(s.x, s.y + 8, 40, 0x5a6478); bar(s.x, s.y + 40, 54, 1 - v.v[7 + i] / 10, 0xa8e8f0); } else { ring(s.x, s.y + 8, 40, 0xa8e8f0); arrow(s.x, s.y - 86 + Math.sin(t * 5) * 5, Math.PI / 2, 0xa8e8f0); }
    });
    v.th.forEach((q, i) => {
      const held = q[2] === T_CARRIED, x = q[0] + (held ? 26 : 0), y = q[1] + (held ? 6 : 0), show = held || seen(v, q[0], q[1]); npc(LOST[i % 5], x, y, { cower: !held, moving: held });
      hi.fillStyle(SILK, 1); hi.fillRoundedRect(x - 9, y + 4, 18, 5, 2); // The ribbon at the throat.
      if (!held && show) { ring(q[0], q[1] + 6, 30, 0xffd070); arrow(q[0], q[1] - 44 + Math.sin(t * 7) * 5, Math.PI / 2, 0xffd070); } if (!held && !show && Math.sin(t * 1.3 + i * 2) > 0.86) quaver(air, q[0] + 10, q[1] - 26, 0.8, 0x8ab0b8, 0.35); if (!held && v.v[10 + i] > 0) bar(q[0], q[1] + 34, 50, v.v[10 + i], 0xffd070); // Breathing. Barely.
    });
    post(g, LAMP.x, LAMP.y - 4, 62, 0x6a4a38, true); hi.lineStyle(4, INK, 1); hi.lineBetween(LAMP.x, LAMP.y - 60, LAMP.x + 24, LAMP.y - 66); hi.fillStyle(INK, 1); hi.fillRoundedRect(LAMP.x + 14, LAMP.y - 64, 20, 30, 5); hi.fillStyle(0xffd070, 1); hi.fillRoundedRect(LAMP.x + 17, LAMP.y - 58, 14, 20, 3); air.fillStyle(0xffd070, 0.12 + 0.03 * Math.sin(t * 8)); air.fillCircle(LAMP.x + 24, LAMP.y - 48, 46); ring(LAMP.x, LAMP.y + 6, 66, 0x8affb0); if (v.carrying(v.mySlot) >= 0) arrow(LAMP.x, LAMP.y - 92 + Math.sin(t * 6) * 6, Math.PI / 2, 0x8affb0);
    for (let i = 0; i < v.v[3]; i++) npc(LOST[(i + 2) % 5], LAMP.x - 40 + (i % 3) * 32, LAMP.y + 34 + Math.floor(i / 3) * 26, { look: 0 });
  },
  onFx: (kind, [x, y]) => kind === 'found' ? { ms: 700, paint: ({ hi }, k) => spray(hi, x, y - 10, k, 80, 14, 0xffe08a) } : { ms: 700, paint: ({ air }, k) => { const c = kind === 'answer' ? 0xff5a4a : 0xc8f8ff; for (let i = 0; i < 4; i++) { const q = clamp01(k * 1.5 - i * 0.14); air.lineStyle(9 * (1 - q), c, 1 - q); air.strokeCircle(x, y, q * (kind === 'answer' ? 150 : 260)); } } },
};
const holeAt = (_v: View, x: number, y: number, k: number): (Pt & { r: number }) | undefined => HOLES.find((q) => ((x - q.x) / (q.r * k)) ** 2 + ((y - q.y) / (q.r * 0.8 * k)) ** 2 < 1);
const round = (p: Pt, to: Pt): Pt => round2(p, to, HOLES.map((q) => ({ x: q.x, y: q.y, rx: q.r, ry: q.r * 0.8 })));
/** Host only: who each of us has set off to fetch. You saw where they were; the light going does not change that. */
const after = new WeakMap<object, Pt>();
/** A boulder the shape of an ear. The whole cave is on the other end of it. */
function earStone(g: G, hi: G, x: number, y: number, t: number, on: boolean): void {
  g.fillStyle(0x05060a, 0.5); g.fillEllipse(x, y + 12, 96, 28); fillPts(g, wobble(x, y - 20, 45, 47, 0, x, 0.05), INK, 1); fillPts(g, wobble(x, y - 21, 40, 42, 0, x, 0.05), 0x6a7484, 1); fillPts(g, wobble(x - 7, y - 32, 26, 21, 0, x, 0.06), 0x8a96a6, 1);
  const c = on ? 0xc8f8ff : 0x3a4252; hi.lineStyle(8, INK, 1); hi.beginPath(); hi.arc(x, y - 21, 24, -2.4, 1.9); hi.strokePath(); hi.lineStyle(4.5, c, 1); hi.beginPath(); hi.arc(x, y - 21, 24, -2.4, 1.9); hi.strokePath(); hi.lineStyle(4, c, 1); hi.beginPath(); hi.arc(x - 1, y - 18, 13, -2.6, 1.4); hi.strokePath(); hi.fillStyle(0x0a0c12, 1); hi.fillEllipse(x - 3, y - 13, 12, 15);
  if (on) for (let i = 0; i < 3; i++) { hi.fillStyle(0xc8f8ff, 0.9); hi.fillCircle(x + Math.cos(t * 3 + i * 2.1) * 50, y - 20 + Math.sin(t * 3 + i * 2.1) * 38, 3); }
}

// ── 5. Tune the bridge ───────────────────────────────────────────────

/** The near bank's pegs; the last two are the bass strings, and want two pairs of hands. */
const PEGS: Pt[] = [{ x: 470, y: 144 }, { x: 470, y: 202 }, { x: 470, y: 260 }, { x: 470, y: 320 }, { x: 470, y: 540 }], FORK: Pt = { x: 760, y: 330 };
const NOTES = [0xf0d85a, 0x7ad87a, 0x5ab8f0, 0xb88af0, 0xf07a7a], TRUE = 0.055, HUM = 9;
const bass = (i: number): boolean => i >= 3;
const inTune = (v: View, i: number): boolean => Math.abs(v.v[i] - v.v[5 + i]) <= TRUE;
/** v: 0–4 how tight each string is, 5–9 how tight it ought to be, 10 the fork still humming (s), 11 which time through (0, 1), 12 all of them true, for how long (s), 13–17 a snapped one still thrashing (s). */
export const strings: Script = {
  name: 'tune the bridge, string by string',
  begin: (h) => { h.v.push(0.1, 0.16, 0.08, 0.12, 0.1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); pitch(h); h.tally(0, 5); },
  tick: (h) => {
    const v = h.v, alone = h.party === 1;
    v[10] = Math.max(0, v[10] - h.dt);
    let good = 0;
    for (let i = 0; i < 5; i++) {
      v[13 + i] = Math.max(0, v[13 + i] - h.dt);
      const near = h.husks.some((k) => dist(k, PEGS[i]) < 56);
      // Too sharp, it eases back by itself. With something leaning on the peg, it goes flat.
      if (v[i] > v[5 + i] + TRUE * 0.6) v[i] -= h.dt * 0.02; else if (near && v[i] > 0.1) v[i] = Math.max(0.05, v[i] - h.dt * (alone ? 0.008 : 0.022));
      if (inTune(h, i)) good++;
    }
    h.tally(good, 5); h.progress((v[11] + good / 5) / 2);
    v[12] = good >= 5 ? v[12] + h.dt : 0;
    if (v[12] < 0.8) return;
    h.sfx('holy-chord', 0.9); h.shards(2); h.fx('true', 366, 400);
    if (v[11] >= 1) { h.done(); return; }
    v[11] = 1; v[12] = 0; v[10] = 0; for (let i = 0; i < 5; i++) v[i] = Math.max(0.12, v[i] - 0.34 - h.rnd() * 0.12); pitch(h);
    h.say('It lifted! And now it hangs, so they have all gone slack. Strike the fork. Once more, and higher.'); h.sfx('stretch', 0.9); h.summon(isleHusk('sound', 'oompah')); if (!alone) h.summon(null);
  },
  focus: (v, _who, see) => {
    see(9, FORK.x, FORK.y, v.v[10] > 0 ? 'Strike the fork again' : 'Strike the tuning fork', v.v[10] / HUM, 66);
    PEGS.forEach((q, i) => see(i, q.x, q.y, inTune(v, i) ? 'True. Leave it' : v.v[i] > v.v[5 + i] ? 'Too sharp! Let it settle' : bass(i) ? 'Wind the bass string (two of you)' : 'Wind the string', v.v[i], 64));
  },
  use: (h, k, p) => {
    const v = h.v;
    if (k === 9) { if ((p.tap || p.bot) && v[10] < HUM - 2) { v[10] = h.party === 1 ? HUM * 2 : HUM; h.sfx('crystal-chime', 1); h.fx('fork', FORK.x, FORK.y); cry(h, FORK.x, FORK.y, 1.6, 0.02); } return; }
    // A bot stops when it is right. People have to listen.
    if (v[13 + k] > 0 || (p.bot && v[k] > v[5 + k] - 0.012)) return;
    v[k] += h.dt * (bass(k) ? 0.085 : 0.14) * p.rate * (h.party === 1 ? 1.3 : 1);
    if (h.rnd() < h.dt * 3) h.sfx('stretch', 0.22);
    if (v[k] < v[5 + k] + 0.17) return;
    v[k] = 0.05; v[13 + k] = 1.6; h.sfx('snap-back', 1); h.fx('snap', PEGS[k].x, PEGS[k].y); cry(h, PEGS[k].x, PEGS[k].y, 2.2, 0.1); h.say('SNAPPED. New string. Stop when it is in the GREEN.');
    for (const q of h.people) if (dist(q, PEGS[k]) < 92) { h.hurt(q.id, 20); h.shove(q.id, 420, (q.y - PEGS[k].y) * 4); }
  },
  jobs: (h, p) => {
    const v = h.v, out: Job[] = [], todo = PEGS.map((q, i) => ({ ...q, i })).filter((q) => !inTune(h, q.i) && v[13 + q.i] <= 0), flat = todo.filter((q) => v[q.i] < v[5 + q.i]);
    if (!flat.length) return [];
    const fork: Job = { key: 'fork', x: FORK.x - 10, y: FORK.y + 26, work: true };
    if (v[10] < 1.2) { out.push(fork); if (h.party === 1 || v[10] <= 0) return out; }
    out.push(...nearFirst(p, flat.map((q): Job => ({ key: `peg${q.i}`, x: q.x + 18, y: q.y + 4, near: 26, work: p.bot || v[q.i] < v[5 + q.i] - 0.015, many: bass(q.i) }))));
    return out;
  },
  crew: 2,
  anchor: () => ({ x: 600, y: 360, r: 170 }),
  // A string that is singing is something to go and see about.
  lure: (h, k) => {
    if (h.isle[4] > 0 || h.isle[3] > 1.2 || k.netId % 3 || h.nearest(k.x, k.y, 130)) return null;
    let best: Pt | null = null, bd = 900; for (let i = 0; i < 5; i++) if (inTune(h, i)) { const d = dist(PEGS[i], k); if (d < bd) { bd = d; best = { x: PEGS[i].x + 24, y: PEGS[i].y }; } } return best;
  },
  goal: (v) => (v.v[10] <= 0 ? 'Strike the fork, or you cannot hear what is right' : 'Wind each string into the green, and STOP'),
  paint: ({ g, hi, air, v, t, ring, arrow }) => {
    const hum = v.v[10] > 0, up = clamp01((v.v[11] + (v.st.n[0] / 5) * 0.9) / 1.9), done = v.st.dn > 0, lift = done ? 1 : up;
    // The harp: a gilt pillar on the far bank and a neck that leans out over the drop.
    g.fillStyle(0x05060a, 0.5); g.fillEllipse(250, 666, 110, 30); for (const [w, c] of [[34, INK], [26, 0xb8843a], [9, 0xf4d890]] as const) { hi.lineStyle(w, c, 1); hi.beginPath(); hi.moveTo(250, 660); hi.lineTo(238, 380); hi.lineTo(252, 170); hi.lineTo(296, 108); hi.strokePath(); hi.beginPath(); hi.arc(262, 128, 26, 0.3, 4.6); hi.strokePath(); }
    for (let i = 0; i < 6; i++) { hi.fillStyle(INK, 1); hi.fillCircle(245, 230 + i * 74, 9); hi.fillStyle(0xe85a5a, 1); hi.fillCircle(245, 230 + i * 74, 6); }
    // The deck, hanging from it in a belly until it is in tune.
    const planks = 13; for (let i = 0; i < planks; i++) { const k = (i + 0.5) / planks, x = 294 + k * 144, sag = Math.sin(k * Math.PI) * (1 - lift) * 62 + Math.sin(t * 3 + i * 0.6) * (1 - lift) * 3, y = 622 + sag; g.fillStyle(INK, 1); g.fillRoundedRect(x - 6, y - 28, 12, 58, 3); g.fillStyle(i % 2 ? 0xa87a48 : 0x946a3c, 1); g.fillRoundedRect(x - 4.4, y - 26, 9, 54, 2); g.fillStyle(0xd8b078, 0.8); g.fillRect(x - 3, y - 24, 2, 50); }
    for (const s of [-1, 1]) { const pts: Pt[] = []; for (let i = 0; i <= 12; i++) pts.push({ x: 290 + i * 12.6, y: 622 + s * 28 + Math.sin((i / 12) * Math.PI) * (1 - lift) * 62 }); g.lineStyle(5, INK, 1); g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (const q of pts) g.lineTo(q.x, q.y); g.strokePath(); g.lineStyle(2.6, 0xe0c080, 1); g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (const q of pts) g.lineTo(q.x, q.y); g.strokePath(); }
    PEGS.forEach((q, i) => {
      const k = v.v[i], ok = inTune(v, i), sharp = k > v.v[5 + i] + TRUE, snapped = v.v[13 + i] > 0, a = { x: 248, y: 176 + i * 78 }, w = bass(i) ? 5 : 3, c = NOTES[i];
      // The string: slack it droops, tight it hums.
      hi.lineStyle(w + 3, INK, 0.75); const line = (): void => { hi.beginPath(); for (let n = 0; n <= 22; n++) { const u = n / 22, sn = Math.sin(u * Math.PI), y = a.y + (q.y - 22 - a.y) * u + (snapped ? Math.sin(t * 30 + n) * 26 * u : sn * (1 - clamp01(k * 1.25)) * 54 + (ok ? Math.sin(t * 60 + n * 0.4) * 3.4 * sn : 0)), x = a.x + (q.x - a.x) * u * (snapped ? 0.72 : 1); if (n) hi.lineTo(x, y); else hi.moveTo(x, y); } hi.strokePath(); }; line(); hi.lineStyle(w, ok ? c : mixC(c, 0x6a6a74, 0.55), 1); line();
      post(g, q.x, q.y + 6, 34, 0x7a4a34); handWheel(g, q.x, q.y - 14, bass(i) ? 15 : 12, k * 26, bass(i) ? 0xa85a4a : 0xd8a03a);
      // How tight it is, and, while the fork is singing, how tight it wants to be.
      const mx = q.x + 34, my = q.y - 40, mh = 46; air.fillStyle(INK, 0.92); air.fillRoundedRect(mx - 3, my - 3, 18, mh + 6, 5); if (hum) { air.fillStyle(0x3adf7a, 0.95); air.fillRect(mx, my + mh * (1 - v.v[5 + i] - TRUE), 12, mh * TRUE * 2); air.fillStyle(0xff4a3a, 0.9); air.fillRect(mx, my, 12, Math.max(0, mh * (1 - v.v[5 + i] - 0.17))); }
      const ny = my + mh * (1 - clamp01(k)); air.fillStyle(0xffffff, 1); air.fillTriangle(mx + 22, ny - 5, mx + 22, ny + 5, mx + 10, ny); air.fillRect(mx, ny - 1.5, 12, 3);
      ring(q.x + 8, q.y + 8, 27, ok ? 0x8affb0 : hum && !sharp ? 0xffd070 : 0x6a7080); if (hum && !ok && !sharp && !snapped) arrow(q.x + 68, q.y - 16 + Math.sin(t * 6 + i) * 3, Math.PI, 0xffd070); if (ok) quaver(air, q.x + 66, q.y - 14 + Math.sin(t * 5 + i) * 4, 1.2, c, 0.95);
    });
    // The fork, taller than anybody.
    const s = hum ? Math.sin(t * 70) * 3 : 0, f = FORK; g.fillStyle(0x05060a, 0.45); g.fillEllipse(f.x, f.y + 8, 78, 22); g.fillStyle(INK, 1); g.fillRoundedRect(f.x - 27, f.y - 10, 54, 20, 7); g.fillStyle(0x8a4a3a, 1); g.fillRoundedRect(f.x - 24, f.y - 8, 48, 14, 5); for (const [w, c] of [[14, INK], [8.5, 0xb8c4d0]] as const) { hi.lineStyle(w, c, 1); hi.beginPath(); hi.moveTo(f.x, f.y - 8); hi.lineTo(f.x, f.y - 42); hi.strokePath(); hi.beginPath(); hi.moveTo(f.x - 15 - s, f.y - 116); hi.lineTo(f.x - 15, f.y - 56); hi.arc(f.x, f.y - 56, 15, Math.PI, 0, true); hi.lineTo(f.x + 15 + s, f.y - 116); hi.strokePath(); } hi.lineStyle(2.4, 0xffffff, 0.8); hi.lineBetween(f.x - 17 - s, f.y - 112, f.x - 17, f.y - 58);
    if (hum) { ripples(air, f.x, f.y - 84, t, 1, 0xc8f0ff, 60); hi.lineStyle(4, 0xc8f0ff, 1); hi.beginPath(); hi.arc(f.x, f.y - 84, 36, -1.57, -1.57 + 6.28 * clamp01(v.v[10] / HUM)); hi.strokePath(); } else { ring(f.x, f.y + 8, 42, 0xffd070); arrow(f.x, f.y - 148 + Math.sin(t * 6) * 6, Math.PI / 2, 0xffd070); }
  },
  onFx: (kind, [x, y]) => kind === 'true' ? { ms: 1200, paint: ({ air }, k) => { for (let i = 0; i < 5; i++) { const q = clamp01(k * 1.5 - i * 0.12); air.lineStyle(8 * (1 - q), NOTES[i], 1 - q); air.strokeEllipse(x, y, 900 * q, 620 * q); } } } : { ms: 600, paint: ({ hi }, k) => spray(hi, x, y - 20, k, kind === 'snap' ? 120 : 90, 14, kind === 'snap' ? 0xff8a6a : 0xc8f0ff) },
};
function pitch(h: Host): void { for (let i = 0; i < 5; i++) h.v[5 + i] = (h.v[11] ? 0.62 : 0.5) + h.rnd() * 0.22; }
