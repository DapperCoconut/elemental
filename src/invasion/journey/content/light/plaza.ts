import { mixC } from '../../../../isles/art/IsleArt';
import type { Husk } from '../../../Husk';
import { clamp01, dist, isleHusk, type BossHost, type Job, type Script, type View } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { edgePts, fillPts, rope, spray, wobble } from '../kit';
import { glass, minding, nearFirst, sunbeam } from './noon';

// ── 9. Raise the eclipse ─────────────────────────────────────────────

const SUN: Pt = { x: 600, y: 400 }, SUN_R = 128, DISC_R = 118, REACH_ACROSS = 330;
const WINCH: Pt[] = [{ x: 170, y: 400 }, { x: 1030, y: 400 }, { x: 600, y: 590 }];
/** Which way each disc comes in from. */
const FROM: Pt[] = [{ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0.62 }], METAL = [0x8a5a9a, 0x4a6ac0, 0x3a8a8a];
const GOOD = 0.075;
const discAt = (i: number, d: number): Pt => ({ x: SUN.x + FROM[i].x * REACH_ACROSS * (0.5 - d) * 2, y: SUN.y + FROM[i].y * REACH_ACROSS * (0.5 - d) * 2 });
/** v: [how much is covered 0–1, dark so far 0–1, how far each disc has been hauled ×3 (.5 is right), each pawl (s) ×3, kicks]. */
const eclipseRaw: Script = {
  name: 'haul three discs across the sun until they line up',
  crew: 3,
  begin: (h) => { h.v.push(0, 0, 0.05, 0.12, 0, 0, 0, 0, 0); h.tally(0, 3); },
  tick: (h) => {
    const v = h.v; let on = 0;
    for (let i = 0; i < 3; i++) {
      if (v[5 + i] > 0) v[5 + i] = Math.max(0, v[5 + i] - h.dt); else v[2 + i] = Math.max(0, v[2 + i] - (v[8] ? 0.055 : 0.042) * h.dt);
      if (Math.abs(v[2 + i] - 0.5) < GOOD) on++;
    }
    v[0] = [0, 0, 1, 2].reduce((a, i) => (i ? a + clamp01(1.15 - Math.abs(v[1 + i] - 0.5) * 3.2) / 3 : 0), 0);
    h.tally(on, 3);
    if (on === 3) {
      if (h.rnd() < h.dt * 1.5) h.sfx('dark-drain', 0.4);
      v[1] = Math.min(1, v[1] + h.dt / (h.party === 1 ? 8 : 13));
      if (v[1] >= 0.4 && !v[8]) {
        v[8] = 1; h.sfx('quake', 0.9); h.fx('kick', SUN.x, SUN.y);
        for (let i = 0; i < 3; i++) { v[2 + i] = 0.08 + h.rnd() * 0.18; v[5 + i] = 0; }
        h.say('The mirrors have thrown them off! Haul them back. They are heavier now, and the sun is angry.');
        h.summon(isleHusk('light', 'usher')); h.summon(isleHusk('light', 'clear')); h.summon(null);
      }
      if (v[1] >= 1) { h.sfx('holy-chord', 0.9); h.fx('total', SUN.x, SUN.y); h.smite(SUN.x, SUN.y, 420, 200); h.done(); return; }
    }
    h.progress(v[1]);
  },
  focus: (v, _w, see) => WINCH.forEach((w, i) => { const d = v.v[2 + i]; see(i, w.x, w.y, d > 0.5 + GOOD ? 'Too far. Let it run back' : Math.abs(d - 0.5) < GOOD ? 'That is it. Keep it there' : 'Haul the disc across', d, 74); }),
  use: (h, i, p) => {
    const v = h.v; if (p.bot && v[2 + i] > 0.52) return;
    v[2 + i] = Math.min(1, v[2 + i] + (h.party === 1 ? 0.2 : 0.125) * h.dt * (0.6 + 0.4 * p.rate)); v[5 + i] = h.party === 1 ? 15 : h.party === 2 ? 8 : 0.7; if (h.rnd() < h.dt * 2) h.sfx('chain', 0.35);
  },
  jobs: (h, p) => {
    const v = h.v, job = (i: number): Job => ({ key: `winch${i}`, x: WINCH[i].x, y: WINCH[i].y + 26, near: 22, work: v[2 + i] < (p.hold && dist(p, WINCH[i]) < 70 ? 0.535 : h.party < 3 ? 0.49 : 0.47) });
    const all = [0, 1, 2];
    if (h.party > 2) return nearFirst(p, all.map(job));
    // Not enough hands: whichever is furthest out, or about to slip.
    const need = (i: number): number => (Math.abs(v[2 + i] - 0.5) < GOOD && v[2 + i] <= 0.57 ? v[5 + i] - (v[2 + i] < 0.46 ? 5 : 0) : -10 + v[2 + i]), here = all.find((i) => dist(p, WINCH[i]) < 74);
    if (here !== undefined && v[2 + here] < 0.53) return [job(here), ...all.filter((i) => i !== here).sort((a, b) => need(a) - need(b)).map(job)];
    return all.sort((a, b) => need(a) - need(b)).map(job);
  },
  anchor: () => ({ x: 600, y: 470, r: 210 }),
  dark: (v) => 0.62 * clamp01(v.v[0] * 1.1 - 0.1) * (v.v[1] >= 1 ? 1 : 0.85),
  lights: (v) => [...WINCH.map((w) => ({ x: w.x, y: w.y, r: 130 })), { x: SUN.x, y: SUN.y, r: 230, a: 0.8 }, ...v.everyone().map((p) => ({ x: p.x, y: p.y, r: 110, a: 0.8 })), ...v.husks.map((k) => ({ x: k.x, y: k.y, r: 60, a: 0.6 }))],
  goal: (v) => { const on = [0, 1, 2].filter((i) => Math.abs(v.v[2 + i] - 0.5) < GOOD).length; return on === 3 ? 'All three are across. HOLD THEM THERE' : on === 2 ? 'Two are across. One more!' : null; },
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const cover = v.v[0], total = v.v[1] >= 1 || [0, 1, 2].every((i) => Math.abs(v.v[2 + i] - 0.5) < GOOD);
    // The sun, thrown on the floor as big as a house.
    for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283 + t * 0.06, r = SUN_R * (1.35 + 0.25 * Math.sin(t * 2 + i * 1.7)); g.fillStyle(0xffc84a, 0.34); g.fillTriangle(SUN.x + Math.cos(a - 0.1) * SUN_R, SUN.y + Math.sin(a - 0.1) * SUN_R, SUN.x + Math.cos(a + 0.1) * SUN_R, SUN.y + Math.sin(a + 0.1) * SUN_R, SUN.x + Math.cos(a) * r, SUN.y + Math.sin(a) * r); }
    for (const [k, c, al] of [[1.1, 0xffb03a, 0.5], [1, 0xffe07a, 0.85], [0.8, 0xfff6c8, 0.9], [0.5, 0xffffff, 0.85]] as const) fillPts(g, wobble(SUN.x, SUN.y, SUN_R * k, SUN_R * k, t * 2, k * 9, 0.012), c, al);
    // Rails, and the shadow each disc throws as it comes.
    for (let i = 0; i < 3; i++) {
      const a = discAt(i, 0), d = v.v[2 + i], q = discAt(i, d), ok = Math.abs(d - 0.5) < GOOD, far = discAt(i, 1);
      for (const s of [-14, 14]) { const nx = FROM[i].x ? 0 : s, ny = FROM[i].x ? s : 0; g.lineStyle(5, 0x3a2a1a, 0.5); g.lineBetween(a.x + nx, a.y + ny, (SUN.x + far.x) / 2 + nx, (SUN.y + far.y) / 2 + ny); }
      fillPts(g, wobble(q.x, q.y, DISC_R + 3, DISC_R + 3, 0, i, 0.004), mixC(METAL[i], 0x0a0620, 0.72), 0.72); edgePts(g, wobble(q.x, q.y, DISC_R, DISC_R, 0, i, 0.004), ok ? 6 : 3.5, ok ? 0xffffff : mixC(METAL[i], 0xffffff, 0.4), ok ? 0.9 : 0.7);
      for (let n = 0; n < 12; n++) { const b = (n / 12) * 6.283 + d * 8 * (i % 2 ? -1 : 1); g.fillStyle(mixC(METAL[i], 0xffffff, 0.35), 0.8); g.fillCircle(q.x + Math.cos(b) * (DISC_R - 14), q.y + Math.sin(b) * (DISC_R - 14), 4); }
      g.lineStyle(3, mixC(METAL[i], 0xffffff, 0.3), 0.6); if (i === 0) { g.beginPath(); g.arc(q.x, q.y, 58, 0.9, 5.4); g.strokePath(); } else if (i === 1) for (let n = 0; n < 5; n++) { const b = n * 1.257 - 1.571; g.lineBetween(q.x + Math.cos(b) * 60, q.y + Math.sin(b) * 60, q.x + Math.cos(b + 2.513) * 60, q.y + Math.sin(b + 2.513) * 60); } else for (let n = 0; n < 3; n++) g.strokeCircle(q.x, q.y, 24 + n * 20);
      if (!ok) { const b = Math.atan2(SUN.y - q.y, SUN.x - q.x) + (d > 0.5 ? 0 : 0); arrow(q.x + Math.cos(b) * 60, q.y + Math.sin(b) * 60, b, mixC(METAL[i], 0xffffff, 0.5), 0.8); }
    }
    if (total) { for (let i = 0; i < 26; i++) { const a = i * 0.2417 + t * 0.15, r = SUN_R * (1.5 + 0.5 * Math.sin(t * 1.4 + i * 2.1)); air.fillStyle(0xe8e0ff, 0.16); air.fillTriangle(SUN.x + Math.cos(a - 0.07) * SUN_R, SUN.y + Math.sin(a - 0.07) * SUN_R, SUN.x + Math.cos(a + 0.07) * SUN_R, SUN.y + Math.sin(a + 0.07) * SUN_R, SUN.x + Math.cos(a) * r, SUN.y + Math.sin(a) * r); } air.lineStyle(7, 0xfff6e0, 0.9); air.strokeCircle(SUN.x, SUN.y, SUN_R); air.fillStyle(0xffffff, 1); air.fillCircle(SUN.x + SUN_R * 0.72, SUN.y - SUN_R * 0.69, 9 + Math.sin(t * 5) * 2); }
    if (cover > 0.8) for (let i = 0; i < 24; i++) { air.fillStyle(0xffffff, (cover - 0.8) * 4 * (0.5 + 0.5 * Math.sin(t * 3 + i * 2))); air.fillCircle((i * 197) % 1200, 80 + ((i * 131) % 620), 1.6 + (i % 3) * 0.7); } // Stars. On the floor, but still.
    WINCH.forEach((w, i) => {
      const d = v.v[2 + i], ok = Math.abs(d - 0.5) < GOOD, a = d * 26, q = discAt(i, d); rope(hi, { x: w.x, y: w.y - 24 }, { x: q.x, y: q.y }, mixC(METAL[i], 0xffffff, 0.35), 4, 0.94, t);
      g.fillStyle(0x0a0a14, 0.4); g.fillEllipse(w.x, w.y + 16, 92, 26); for (const s of [-1, 1]) { g.fillStyle(0x24140a, 1); g.fillRoundedRect(w.x + s * 28 - 8, w.y - 34, 16, 50, 4); g.fillStyle(0xa87440, 1); g.fillRoundedRect(w.x + s * 28 - 5, w.y - 31, 10, 44, 3); }
      hi.fillStyle(0x24140a, 1); hi.fillRoundedRect(w.x - 25, w.y - 32, 50, 26, 8); hi.fillStyle(mixC(METAL[i], 0xffffff, 0.15), 1); hi.fillRoundedRect(w.x - 22, w.y - 29, 44, 20, 6); for (let n = 0; n < 6; n++) { const y = w.y - 28 + ((((a * 6 + n * 4) % 20) + 20) % 20); hi.fillStyle(mixC(METAL[i], 0x000000, 0.35), 1); hi.fillRect(w.x - 21, y, 42, 1.6); }
      for (const s of [-1, 1]) { const hx = w.x + s * 40, hy = w.y - 19; hi.lineStyle(7, 0x24140a, 1); hi.lineBetween(hx, hy, hx + Math.cos(a + s) * 6, hy + Math.sin(a + s) * 17); hi.lineStyle(4, 0xd8a440, 1); hi.lineBetween(hx, hy, hx + Math.cos(a + s) * 6, hy + Math.sin(a + s) * 17); hi.fillStyle(0xe05a3a, 1); hi.fillCircle(hx + Math.cos(a + s) * 6, hy + Math.sin(a + s) * 17, 5); }
      ring(w.x, w.y + 14, 48, ok ? 0x8affb0 : d > 0.5 ? 0xff7a5a : 0xffd070); if (!ok && d < 0.5) arrow(w.x, w.y - 82 + Math.sin(t * 5 + i) * 5, Math.PI / 2, 0xffd070);
      // Where the mark is on the dial, and where the disc is.
      air.fillStyle(0x14101c, 0.92); air.fillRoundedRect(w.x - 50, w.y - 62, 100, 15, 6); air.fillStyle(0x4ad080, 1); air.fillRect(w.x - 46 + 92 * (0.5 - GOOD), w.y - 59, 92 * GOOD * 2, 9); air.fillStyle(0xffffff, 1); air.fillRect(w.x - 48 + 92 * d, w.y - 61, 4, 13); if (v.v[5 + i] > 1) bar(w.x, w.y - 72, 60, v.v[5 + i] / 15, 0x8adcf8);
    });
  },
  onFx: (kind, [x, y]) => ({ ms: kind === 'total' ? 1300 : 700, sound: kind === 'total' ? 'black-hole' : 'explosion-medium', paint: ({ air }, k) => { for (let i = 0; i < 3; i++) { air.lineStyle(10 * (1 - k), kind === 'total' ? 0xd8c8ff : 0xffe07a, 1 - k); air.strokeCircle(x, y, SUN_R + (k * 460) / (1 + i * 0.5)); } if (kind !== 'total') { air.fillStyle(0xffffff, 0.6 * (1 - k)); air.fillRect(-20, -20, 1240, 840); } } }),
};
export const eclipse = minding(eclipseRaw);

// ── 8. The Noon Herald ───────────────────────────────────────────────

export const HERALD_COLOR = 0xf4b830, STROKES = 12;
const HERALD = isleHusk('light', 'herald'), STAND: Pt[] = [{ x: 400, y: 420 }, { x: 700, y: 220 }, { x: 915, y: 480 }];
const CRACKED = 13, TOLL = 1.05;
const boss = (v: View): Husk | undefined => v.husks.find((q) => q.variant.id === HERALD);
/** The shadow he throws: away from where the sun has got to, and longer as noon comes on. */
function shadowOf(v: View, b: Pt): { x: number; y: number; rx: number; ry: number } { const a = v.v[13]; return { x: b.x + Math.cos(a) * 112, y: b.y + 30 + Math.sin(a) * 74, rx: 92, ry: 58 }; }
const backOf = (m: Pt, b: Pt, r = 46): Pt => { const d = dist(m, b) || 1; return { x: m.x + ((m.x - b.x) / d) * r, y: m.y + ((m.y - b.y) / d) * r }; };
const facing = (v: View, i: number, b: Pt): boolean => { const want = Math.atan2(b.y - STAND[i].y, b.x - STAND[i].x), d = want - v.v[5 + i * 2]; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.36; };
function covered(v: View, x: number, y: number): boolean {
  const b = boss(v); if (!b) return true;
  const s = shadowOf(v, b); if (((x - s.x) / s.rx) ** 2 + ((y - s.y) / s.ry) ** 2 < 1) return true;
  return STAND.some((m, i) => v.v[4 + i * 2] > 0 && v.v[10 + i] <= 0 && Math.hypot(backOf(m, b).x - x, backOf(m, b).y - y) < 66);
}
/** v: [his health, strokes rung, seconds to the next, dazed (s), then for each mirror: held (s), which way it looks; then its cracks (s) ×3, which way his shadow lies, noons rung, seen]. */
export const herald: Script = {
  name: 'hand the Noon Herald his own noon back',
  crew: 2,
  begin: (h) => { h.v.push(1, 0, 3, 0, 0, 0, 0, Math.PI / 2, 0, Math.PI, 0, 0, 0, 0.6, 0, 0); h.summon(HERALD, 820, 380, 2400); h.sfx('boss-intro', 0.9); },
  tick: (h) => {
    const v = h.v, b = boss(h);
    if (b) v[15] = 1; else if (v[15]) { h.progress(1); h.done(); return; } else return;
    h.progress(v[0]); v[3] = Math.max(0, v[3] - h.dt); v[13] += h.dt * 0.16;
    for (let i = 0; i < 3; i++) { v[10 + i] = Math.max(0, v[10 + i] - h.dt); if (v[4 + i * 2] > 0) { v[4 + i * 2] = Math.max(0, v[4 + i * 2] - h.dt); const want = Math.atan2(b.y - STAND[i].y, b.x - STAND[i].x), d = want - v[5 + i * 2], q = Math.atan2(Math.sin(d), Math.cos(d)); v[5 + i * 2] += Math.max(-1.7 * h.dt, Math.min(1.7 * h.dt, q)); } }
    if (v[3] > 0) return;
    v[2] -= h.dt;
    if (v[2] > 0) return;
    if (v[1] < STROKES) { v[1]++; v[2] = v[1] === STROKES ? 0.7 : TOLL; h.sfx(v[1] % 2 ? 'clang' : 'anvil', 0.25 + v[1] * 0.045); h.fx('toll', b.x, b.y, v[1]); if (v[1] === 7) h.say(v[14] ? ['Seven! Behind the glass!', 'He is past seven! Glass or shadow, pick one!'][v[14] % 2] : 'Seven! When he gets to twelve, be behind a mirror. Or in his shadow, if you have the nerve.'); return; }
    // Twelve.
    v[1] = 0; v[14]++; v[2] = 3.2; h.fx('noon', b.x, b.y); h.sfx('beam-fire', 1); h.sfx('holy-chord', 0.8);
    for (const p of h.people) if (!covered(h, p.x, p.y)) h.hurt(p.id, 58);
    let caught = 0;
    for (let i = 0; i < 3; i++) if (v[4 + i * 2] > 0 && v[10 + i] <= 0 && facing(h, i, b)) { caught++; v[10 + i] = CRACKED; v[4 + i * 2] = 0; h.fx('back', STAND[i].x, STAND[i].y, b.x, b.y); }
    if (caught) { v[3] = 6 + caught * 1.2; b.incomingDamageMultiplier = 1; b.takeForeignDamage(b.maxHp * ((h.party === 1 ? 0.17 : 0.13) + caught * 0.035)); h.sfx('crystal-shatter', 0.9); h.say(['He has seen himself! Hit him! HIT HIM!', 'Straight back in his face! Go!', 'He does not like it either!'][v[14] % 3]); h.shards(2); } else if (v[14] < 3) h.say('Nobody had a glass on him. Take hold of one and it turns to face him by itself.');
    h.summon(null); if (v[14] % 2 === 0) h.summon(isleHusk('light', 'clear'));
  },
  focus: (v, _w, see) => { const b = boss(v); STAND.forEach((m, i) => { if (v.v[10 + i] <= 0) { const s = b ? backOf(m, b, 30) : m; see(i, s.x, s.y, v.v[4 + i * 2] > 0 ? (b && facing(v, i, b) ? 'It is on him. HOLD IT' : 'Turning it on him') : 'Take hold of the mirror', 0, 78); } }); },
  use: (h, i) => { if (h.v[10 + i] <= 0) h.v[4 + i * 2] = 0.3; },
  jobs: (h, p) => {
    const v = h.v, b = boss(h);
    if (!b || v[3] > 0 || v[1] < 5) return [];
    const out: Job[] = [], whole = [0, 1, 2].filter((i) => v[10 + i] <= 0).sort((a, c) => dist(STAND[a], p) - dist(STAND[c], p));
    for (const i of whole) out.push({ key: `glass${i}`, ...backOf(STAND[i], b, 34), work: true, near: 20 });
    if (v[1] >= 7) { const held = whole.filter((i) => v[4 + i * 2] > 0), s = shadowOf(h, b), at = held.length ? backOf(STAND[held[0]], b, 60) : s; out.push({ key: `hide${p.id}`, x: at.x, y: at.y, near: 22, all: true }); }
    return p.bot || h.party > 1 ? out : out.slice(0, whole.length ? 1 : 2);
  },
  anchor: (h) => { const b = boss(h); return b ? { x: b.x, y: b.y + 70, r: 170 } : null; },
  pace: (h, k) => (k.variant.id === HERALD ? (h.v[3] > 0 ? 0 : h.v[1] >= 10 ? 0.35 : 1) : 1),
  gauge: (v) => (v.v[3] > 0 ? { label: 'DAZED', k: v.v[3] / 8, color: 0x8affb0 } : { label: v.v[1] >= STROKES ? 'NOON' : `STROKE ${v.v[1]} OF 12`, k: v.v[1] / STROKES, color: v.v[1] > 7 ? 0xff7a2a : 0xffd86a, urgent: v.v[1] > 7 }),
  goal: (v) => (v.v[3] > 0 ? 'He is dazzled. Hit him!' : v.v[1] >= 7 ? 'Noon is coming. Behind a mirror, or into his shadow!' : null),
  paint: ({ g, hi, air, v, t, ring, arrow }) => {
    const b = boss(v), n = v.v[1], late = clamp01((n - 6) / 6);
    if (late > 0) { g.fillStyle(0xfff0a0, 0.3 * late + (n >= 11 ? 0.12 * Math.sin(t * 22) : 0)); g.fillRect(-20, -20, 1240, 840); }
    if (b) { // The one shadow in the square.
      const s = shadowOf(v, b), pts = (k: number) => wobble(s.x, s.y, s.rx * k, s.ry * k, 0, 3, 0.015); fillPts(g, pts(1.08), 0x5a4a8a, 0.25); fillPts(g, pts(1), 0x2c2658, 0.45 + 0.25 * late); fillPts(g, [{ x: b.x - 40, y: b.y + 36 }, { x: b.x + 40, y: b.y + 36 }, { x: s.x + s.rx * 0.7, y: s.y }, { x: s.x - s.rx * 0.7, y: s.y }], 0x2c2658, 0.3);
      if (n >= 7) { edgePts(g, pts(1), 5, 0xb0a0ff, 0.6 + 0.4 * Math.sin(t * 9)); }
    }
    STAND.forEach((m, i) => {
      const crack = v.v[10 + i], held = v.v[4 + i * 2] > 0, a = v.v[5 + i * 2], ok = !!b && facing(v, i, b);
      g.fillStyle(0x5a4a3a, 0.7); g.fillEllipse(m.x, m.y + 16, 96, 34); g.fillStyle(0xe8d8b0, 1); g.fillEllipse(m.x, m.y + 13, 88, 29); g.lineStyle(3, 0xb8903a, 1); g.strokeEllipse(m.x, m.y + 13, 74, 23);
      if (b && crack <= 0) { const q = backOf(m, b); fillPts(g, wobble(q.x, q.y + 6, 60, 42, 0, i, 0.02), 0x2c2658, held ? 0.62 : 0.22); if (n >= 5 || held) edgePts(g, wobble(q.x, q.y + 6, 60, 42, 0, i, 0.02), 3.5, held ? 0x8affb0 : 0xb0a0ff, 0.8); }
      glass(g, hi, m.x, m.y, a, held && n > 0, t, 1.7, crack > 0);
      if (crack <= 0 && n >= 4 && !held && !v.v[3]) { ring(m.x, m.y + 14, 58, 0xffd070); arrow(m.x, m.y - 84 + Math.sin(t * 6) * 6, Math.PI / 2, 0xffd070); }
      if (held && b) for (let k = 0; k < 9; k++) { const u = ((t * 0.9 + k / 9) % 1), l = dist(m, b); hi.fillStyle(ok ? 0x8affb0 : 0xffd070, 0.8 * (1 - u)); hi.fillCircle(m.x + Math.cos(a) * l * u, m.y - 20 + Math.sin(a) * l * u, 4); }
      if (crack > 0) { hi.fillStyle(0x14101c, 0.9); hi.fillRoundedRect(m.x - 32, m.y - 66, 64, 9, 3); hi.fillStyle(0x8aa0c0, 1); hi.fillRect(m.x - 30, m.y - 64, 60 * (1 - crack / CRACKED), 5); }
    });
    void air;
  },
  onFx: (kind, [x, y, x2, y2]) => kind === 'noon' ? { ms: 900, paint: ({ air }, k) => { air.fillStyle(0xfffbe8, 0.85 * (1 - k) ** 1.5); air.fillRect(-20, -20, 1240, 840); for (let i = 0; i < 20; i++) { const a = i * 0.314; air.fillStyle(0xffffff, 0.5 * (1 - k)); air.fillTriangle(x, y, x + Math.cos(a) * 1300, y + Math.sin(a) * 1300, x + Math.cos(a + 0.09) * 1300, y + Math.sin(a + 0.09) * 1300); } } }
    : kind === 'back' ? { ms: 1000, paint: ({ air, hi }, k) => { if (k < 0.7) sunbeam(air, { x, y: y - 24 }, { x: x2, y: y2 - 14 }, k * 9, 2.2 * (1 - k)); spray(hi, x, y - 20, k, 120, 20, 0xd8f4ff); spray(air, x2, y2 - 14, k, 170, 20, 0xfff0a0); } }
      : { ms: 620, paint: ({ g }, k) => { g.lineStyle((3 + x2 * 0.8) * (1 - k), 0xffb03a, 1 - k); g.strokeEllipse(x, y + 30, 120 + k * (160 + x2 * 26), 80 + k * (100 + x2 * 17)); } },
};
/** What he does with his hands while he counts. */
export function heraldTick(h: BossHost, husk: Husk, m: Record<string, number>): void {
  const v = h.v, dazed = v[3] > 0;
  husk.incomingDamageMultiplier = dazed ? 1.7 : 0.45; v[0] = Math.max(0.001, husk.hp / husk.maxHp);
  m.next ??= h.age + 3.5;
  if (dazed || v[1] >= 10) { m.next = Math.max(m.next, h.age + 1.3); return; }
  if (h.age < m.next) return;
  const p = h.prey(husk); if (!p) return;
  m.turn = (m.turn ?? 0) + 1;
  const a = Math.atan2(p.y - husk.y, p.x - husk.x), low = v[0] < 0.45;
  if (m.turn % 3 === 0) { m.next = h.age + 4.6; for (let i = 0; i < 6; i++) { const q = a + (i / 6) * 6.283; h.aoe(husk, husk.x + Math.cos(q) * 150, husk.y + Math.sin(q) * 118, 48, 28, 0xffc83a, 950 + i * 90); } } // The bell, all the way round.
  else { m.next = h.age + (low ? 2.8 : 3.7); for (let i = 1; i <= (low ? 4 : 3); i++) h.aoe(husk, husk.x + Math.cos(a) * i * 92, husk.y + Math.sin(a) * i * 92, 50, 32, 0xffc83a, 640 + i * 180); }
}

