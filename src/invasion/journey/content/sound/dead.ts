import type { BossHost, HuskRole } from '../../JourneyScript';
import type { Husk } from '../../../Husk';
import { INK, SILK, orb, poly, quaver } from './art';
import { cry } from './din';

const vel = (k: Husk): { x: number; y: number } => (k.body as { velocity?: { x: number; y: number } } | null)?.velocity ?? { x: 0, y: 0 };

/** Habits and looks of the isle's own dead. */
export const SOUND_DEAD: Record<string, HuskRole> = {
  // A warden of the Hush, in his earmuffs. The only one of them who has to look for you. See `din`.
  shusher: {
    paint: ({ g, hi, air, t }, k) => {
      const { x, y } = k, s = vel(k).x < 0 ? -1 : 1, lx = x + s * 33, ly = y + 1 + Math.sin(t * 3 + x) * 3;
      poly(g, [[x - 25, y + 22], [x - 20, y - 4], [x + 20, y - 4], [x + 25, y + 22], [x + 12, y + 28], [x - 12, y + 28]], INK); poly(g, [[x - 21, y + 20], [x - 17, y - 2], [x + 17, y - 2], [x + 21, y + 20], [x + 11, y + 25], [x - 11, y + 25]], 0x5a4a6a); g.fillStyle(0x7a6a8a, 1); g.fillRect(x - 3, y + 2, 6, 22); for (const q of [6, 14, 22]) { g.fillStyle(0xd8c8a8, 1); g.fillCircle(x, y + q, 2.3); }
      // Round eyes, open, and lit.
      for (const q of [-1, 1]) { hi.fillStyle(INK, 1); hi.fillCircle(x + q * 8, y - 8, 7.5); hi.fillStyle(0xfff0b0, 1); hi.fillCircle(x + q * 8, y - 8, 5.6); hi.fillStyle(INK, 1); hi.fillCircle(x + q * 8 + s * 1.6, y - 8, 2.5); }
      hi.lineStyle(7, INK, 1); hi.beginPath(); hi.arc(x, y - 10, 23, Math.PI + 0.25, -0.25); hi.strokePath(); hi.lineStyle(3.5, 0x8a8a98, 1); hi.beginPath(); hi.arc(x, y - 10, 23, Math.PI + 0.25, -0.25); hi.strokePath();
      for (const q of [-1, 1]) { hi.fillStyle(INK, 1); hi.fillEllipse(x + q * 23, y - 5, 16, 22); hi.fillStyle(0xb85a6a, 1); hi.fillEllipse(x + q * 23, y - 5, 12, 18); hi.fillStyle(0xe89aa0, 1); hi.fillEllipse(x + q * 23 - 2, y - 9, 5, 7); }
      // One finger to where his lips would be.
      hi.fillStyle(INK, 1); hi.fillCircle(x - s * 5, y + 8, 7.5); hi.fillRoundedRect(x - s * 5 - 4, y - 5, 8, 14, 4); hi.fillStyle(0xc8b8c0, 1); hi.fillCircle(x - s * 5, y + 8, 5.5); hi.fillRoundedRect(x - s * 5 - 2.4, y - 3, 4.8, 12, 2.4);
      hi.lineStyle(3, 0x2a1c18, 1); hi.lineBetween(x + s * 20, y - 8, lx, ly - 13); hi.fillStyle(INK, 1); hi.fillRoundedRect(lx - 8, ly - 13, 16, 24, 4); hi.fillStyle(0xffd070, 1); hi.fillRoundedRect(lx - 5, ly - 8, 10, 14, 2); hi.fillStyle(0xffffff, 0.9); hi.fillEllipse(lx, ly - 1, 4, 8); air.fillStyle(0xffd070, 0.1 + 0.03 * Math.sin(t * 9)); air.fillCircle(lx, ly, 36);
    },
  },
  // Still in the band. Everything he has to say, he says through the tuba, and it carries.
  oompah: {
    tick: (h, k, m) => {
      m.next ??= h.age + 2.5;
      if (m.at !== undefined && h.age >= m.at) {
        delete m.at; h.fx('oom', m.x, m.y); h.sfx('train-horn', 0.35); cry(h, k.x, k.y, 1.4, 0.03);
        for (const p of h.people) { const d = Math.hypot(p.x - m.x, p.y - m.y); if (d < 84) h.shove(p.id, Math.cos(m.a) * 480, Math.sin(m.a) * 480); }
      }
      if (h.age < m.next) return;
      const p = h.prey(k);
      if (!p || Math.hypot(p.x - k.x, p.y - k.y) > 210) return;
      m.next = h.age + 6.2; m.a = Math.atan2(p.y - k.y, p.x - k.x); m.x = k.x + Math.cos(m.a) * 92; m.y = k.y + Math.sin(m.a) * 92; m.at = h.age + 0.95;
      h.aoe(k, m.x, m.y, 74, 18, 0xffc84a, 950);
    },
    paint: ({ g, hi, t }, k) => {
      const { x, y } = k, puff = 1 + Math.sin(t * 5 + x) * 0.05, bx = x + 20, by = y - 40 * puff;
      g.fillStyle(0x8a2a34, 1); g.fillRoundedRect(x - 19, y + 6, 38, 15, 5); for (const q of [-10, 0, 10]) { g.fillStyle(0xf0c860, 1); g.fillCircle(x + q, y + 12, 2.4); }
      const coil = (w: number, c: number): void => { hi.lineStyle(w, c, 1); hi.strokeEllipse(x + 3, y + 3, 50, 44); hi.beginPath(); hi.moveTo(x + 27, y + 4); hi.lineTo(x + 25, y - 18); hi.lineTo(bx, by + 8); hi.strokePath(); hi.beginPath(); hi.moveTo(x - 20, y + 3); hi.lineTo(x - 13, y + 1); hi.strokePath(); };
      coil(14, INK); coil(9, 0xd8a03a); coil(3, 0xfff0b8);
      poly(hi, [[bx - 6, by + 12], [bx + 6, by + 12], [bx + 27, by - 12], [bx - 27, by - 12]], INK); poly(hi, [[bx - 4, by + 9], [bx + 4, by + 9], [bx + 23, by - 11], [bx - 23, by - 11]], 0xd8a03a); hi.fillStyle(INK, 1); hi.fillEllipse(bx, by - 12, 56, 19); hi.fillStyle(0xf0c860, 1); hi.fillEllipse(bx, by - 12, 50, 15); hi.fillStyle(0x4a2c10, 1); hi.fillEllipse(bx, by - 11, 37, 9);
      hi.fillStyle(INK, 1); hi.fillRoundedRect(x - 18, y - 34, 32, 13, 4); hi.fillStyle(0x8a2a34, 1); hi.fillRoundedRect(x - 16, y - 32, 28, 9, 3); hi.fillStyle(0xf0c860, 1); hi.fillRect(x - 16, y - 26, 28, 3); hi.fillStyle(SILK, 1); hi.fillEllipse(x - 2, y - 38, 7, 13);
    },
  },
  // She was always going to be given the solo. When she falls, she takes it.
  soprano: {
    paint: ({ g, hi, t }, k) => {
      const { x, y } = k, o = 0.6 + 0.4 * Math.sin(t * 6 + x);
      poly(g, [[x - 13, y + 2], [x + 13, y + 2], [x + 23, y + 23], [x, y + 28], [x - 23, y + 23]], INK); poly(g, [[x - 11, y + 4], [x + 11, y + 4], [x + 19, y + 21], [x, y + 25], [x - 19, y + 21]], 0xf0e8f4); poly(g, [[x, y + 4], [x + 11, y + 4], [x + 19, y + 21], [x, y + 25]], 0xccbcd8); g.fillStyle(0x9a3a5a, 1); g.fillTriangle(x - 9, y + 5, x + 9, y + 5, x, y + 15);
      hi.fillStyle(INK, 1); hi.fillEllipse(x, y + 5, 11, 7 + o * 7); hi.fillStyle(0x8a2a4a, 1); hi.fillEllipse(x, y + 7, 7, 3 + o * 4);
      for (const s of [-1, 1]) { hi.fillStyle(INK, 1); hi.fillCircle(x + s * 14, y - 17, 7.5); hi.fillStyle(0xc89ab8, 1); hi.fillCircle(x + s * 14, y - 17, 5.4); } hi.fillStyle(0xf0c860, 1); hi.fillTriangle(x - 8, y - 19, x + 8, y - 19, x, y - 28);
      for (let i = 0; i < 2; i++) { const u = (t * 0.7 + i / 2 + x * 0.01) % 1; quaver(hi, x + 14 + u * 22, y - 8 - u * 34 + Math.sin(u * 9) * 5, 0.75, 0xf0d8ff, (1 - u) * 0.9); }
    },
  },
  // He kept time for the Maestro for thirty years. Nobody has told him it is over. See `conductor` for what beats him.
  conductor: { bodiless: true, tick: conducts, paint: paintConductor },
};

/** Where his baton goes, for a bar of four. */
const FOUR = [{ x: 0, y: 96 }, { x: -108, y: 26 }, { x: 108, y: 26 }, { x: 0, y: -88 }];
/** Reads the fight's own numbers (see `conductor` in `stage.ts`): 2 dazed, 10 the pause, 11 whose turn to be slammed, 12 when. */
function conducts(h: BossHost, k: Husk, m: Record<string, number>): void {
  const v = h.v, dazed = v[2] > 0;
  k.incomingDamageMultiplier = dazed ? 1.7 : 0.4;
  v[0] = Math.max(0.001, k.hp / k.maxHp);
  if (dazed) { m.next = Math.max(m.next ?? 0, h.age + 1.4); v[10] = 0; v[11] = -1; return; }
  m.next ??= h.age + 3.5; m.pause ??= h.age + 15;
  // Somebody has played a wrong note over there, and he has gone to see about it.
  if (v[11] >= 0) {
    v[12] -= h.dt;
    if (v[12] <= 0 && !m.slam) { m.slam = 1; h.aoe(k, k.x, k.y + 12, 104, 36, 0xffb84a, 760); h.sfx('drum-hit', 0.9); m.next = Math.max(m.next, h.age + 2.2); }
    if (v[12] <= -1.1) { v[11] = -1; m.slam = 0; }
    return;
  }
  m.slam = 0;
  // The general pause. Whoever moves in it, he hears.
  if (v[10] > 0) {
    v[10] = Math.max(0, v[10] - h.dt);
    for (const p of h.people) {
      const lx = m[`x${p.id}`], ly = m[`y${p.id}`]; m[`x${p.id}`] = p.x; m[`y${p.id}`] = p.y;
      if (v[10] > 1 || v[10] <= 0 || lx === undefined || Math.hypot(p.x - lx, p.y - ly) < 1.1 || (m[`h${p.id}`] ?? 0) > h.age) continue;
      m[`h${p.id}`] = h.age + 2; h.hurt(p.id, 24); h.fx('caught', p.x, p.y); h.sfx('whip', 0.6);
    }
    return;
  }
  if (h.age >= m.pause && k.hp < k.maxHp * 0.8) { m.pause = h.age + 17; v[10] = 2.6; m.next = h.age + 3.6; h.sfx('hush', 0.9); return; }
  if (h.age < m.next) return;
  const p = h.prey(k);
  if (!p) return;
  m.next = h.age + (k.hp < k.maxHp * 0.45 ? 3.4 : 4.4); h.sfx('whoosh', 0.6);
  FOUR.forEach((q, i) => h.aoe(k, p.x + q.x, p.y + q.y, 54, 30, 0xffb84a, 760 + i * 260)); // Down, left, right, up.
}

function paintConductor({ g, hi, air, v, t }: Parameters<NonNullable<HuskRole['paint']>>[0], k: Husk): void {
  const { x, y } = k, dazed = (v.v[2] ?? 0) > 0, pause = v.v[10] ?? 0, s = vel(k).x < 0 ? -1 : 1, run = Math.hypot(vel(k).x, vel(k).y) > 20 && !dazed ? t * 9 : 0, bob = dazed ? Math.sin(t * 3) * 3 : Math.sin(t * 5) * 2, r = 42, cy = y - 14 + bob;
  // Tails.
  for (const q of [-1, 1]) { const w = Math.sin(t * 4 + q) * 7 - s * (run ? 14 : 4); poly(g, [[x + q * 6, y + 8], [x + q * 36, y + 4], [x + q * 40 + w, y + 58], [x + q * 22 + w, y + 46]], INK); poly(g, [[x + q * 8, y + 10], [x + q * 32, y + 8], [x + q * 36 + w, y + 52], [x + q * 21 + w, y + 42]], q > 0 ? 0x3a2430 : 0x2c1c28); }
  const beat = t * (dazed ? 1 : 5.2), arm = dazed ? { x: x + 52, y: cy + 34 } : pause > 0 ? { x: x + 46, y: cy - 52 } : { x: x + 56 + Math.sin(beat) * 16, y: cy - 24 + Math.sin(beat * 2) * 22 }, off = dazed ? { x: x - 52, y: cy + 34 } : { x: x - 56, y: cy - 6 + Math.sin(beat + 1.4) * 14 };
  orb(g, x, cy, r, 0x2e2230, run, [off, arm], 0x1a1218);
  // Shirt, tie, a face that was once very sure of itself.
  poly(g, [[x - 15, cy + 4], [x + 15, cy + 4], [x + 9, cy + 38], [x - 9, cy + 38]], 0xf0e8e0); g.fillStyle(0xc8bcb8, 1); g.fillRect(x - 1, cy + 14, 2, 22); for (const q of [-1, 1]) { g.fillStyle(INK, 1); g.fillTriangle(x, cy + 10, x + q * 16, cy + 3, x + q * 16, cy + 17); g.fillStyle(0xa82a3a, 1); g.fillTriangle(x + q * 2, cy + 10, x + q * 13, cy + 5.5, x + q * 13, cy + 14.5); }
  g.fillStyle(0xb8a0a8, 1); g.fillEllipse(x, cy - 14, 56, 40); g.fillStyle(0xd8c4c4, 1); g.fillEllipse(x - 5, cy - 20, 36, 20); g.fillStyle(INK, 1); if (dazed) { g.lineStyle(3.5, INK, 1); g.beginPath(); for (let i = 0; i <= 6; i++) { const px = x - 12 + i * 4, py = cy + 1 + (i % 2 ? 3 : -2); if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.strokePath(); } else g.fillEllipse(x, cy + 1, 17, 4 + 4 * Math.abs(Math.sin(beat)));
  // The hair does half the work.
  for (let i = 0; i < 11; i++) { const a = Math.PI * (1.02 + i * 0.096), l = 24 + ((i * 7) % 5) * 5, w = Math.sin(t * 5 + i) * 5, bx = x + Math.cos(a) * 29, by = cy - 18 + Math.sin(a) * 21; g.lineStyle(13, INK, 1); g.lineBetween(bx, by, bx + Math.cos(a) * l + w, by + Math.sin(a) * l); g.lineStyle(9, i % 2 ? 0xe8e4ec : 0xccc4d4, 1); g.lineBetween(bx, by, bx + Math.cos(a) * l + w, by + Math.sin(a) * l); }
  hi.fillStyle(INK, 1); hi.fillRoundedRect(x - 34, cy - 27, 68, 17, 5); hi.fillStyle(SILK, 1); hi.fillRoundedRect(x - 32, cy - 25, 64, 13, 4); hi.lineStyle(1.6, 0xb8a8b8, 1); hi.lineBetween(x - 25, cy - 20, x + 22, cy - 17);
  for (const n of [0, 1]) { const w = Math.sin(t * 4 + n) * 7; poly(hi, [[x - s * 30, cy - 24], [x - s * 30, cy - 13], [x - s * (64 - n * 8), cy - 4 + n * 14 + w], [x - s * (68 - n * 10), cy - 15 + n * 14 + w]], n ? 0xd4c8d4 : SILK); }
  if (dazed) { for (let i = 0; i < 4; i++) { const a = t * 3 + (i * Math.PI) / 2; quaver(air, x + Math.cos(a) * 44, cy - 52 + Math.sin(a) * 12, 1.3, 0xffe08a); } return; }
  // The baton, and what it is telling them to do.
  const ba = pause > 0 ? -1.57 : -0.7 + Math.sin(beat) * 0.6, ex = arm.x + Math.cos(ba) * 54, ey = arm.y + Math.sin(ba) * 54; hi.lineStyle(7, INK, 1); hi.lineBetween(arm.x, arm.y, ex, ey); hi.lineStyle(3.5, 0xfff4e0, 1); hi.lineBetween(arm.x, arm.y, ex, ey); hi.fillStyle(0x8a5a34, 1); hi.fillCircle(arm.x, arm.y, 6); air.fillStyle(0xffe08a, 0.3); air.fillCircle(ex, ey, 11); air.fillStyle(0xfff8e0, 1); air.fillCircle(ex, ey, 4);
  if (pause > 0) { // The fermata: an eyebrow over a dot. Everybody stop.
    const warn = pause > 1, q = warn ? (2.6 - pause) / 1.6 : 1, py = cy - 118; for (const [w, c] of [[17, INK], [10, warn ? 0xffd070 : 0xff5a4a]] as const) { air.lineStyle(w, c, 1); air.beginPath(); air.arc(x, py, 46, Math.PI, 0); air.strokePath(); air.fillStyle(c, 1); air.fillCircle(x, py - 6, w * 0.75); }
    air.lineStyle(5, warn ? 0xffd070 : 0xff5a4a, 0.8); air.strokeCircle(x, y, 60 + (1 - q) * 560); if (!warn) { air.fillStyle(0xff5a4a, 0.07); air.fillRect(-20, -20, 1240, 840); }
  }

}
