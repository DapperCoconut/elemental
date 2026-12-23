import { mixC, type G } from '../../../../isles/art/IsleArt';
import type { Husk } from '../../../Husk';
import { isleHusk, type HuskRole, type Paint } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { blaze, creep, eyes, INK, leaf, rose, tangle, vine } from './art';
import { seeds, throwPod } from './root';

export const HOUND = isleHusk('life', 'hound'), GARDENER = isleHusk('life', 'gardener'), BRIAR = isleHusk('life', 'briar');
/** Where Old Mother Briar's numbers sit in her script's `v`. */
export const B_HP = 0, B_BURN = 1, B_PODS = 7, PODS = 4;

const speedOf = (k: Husk): Pt => (k.body as { velocity?: Pt } | null)?.velocity ?? { x: 0, y: 0 };
const facing = (k: Husk, p: Paint): number => { const s = speedOf(k); return Math.abs(s.x) > 6 ? Math.sign(s.x) : p.v.me.x < k.x ? -1 : 1; };
/** A ball, lit from the top left. */
function ball(g: G, x: number, y: number, r: number, c: number): void { g.fillStyle(INK, 1); g.fillCircle(x, y, r + 2.4); g.fillStyle(c, 1); g.fillCircle(x, y, r); g.fillStyle(mixC(c, 0xffffff, 0.3), 1); g.fillEllipse(x - r * 0.28, y - r * 0.36, r * 1.05, r * 0.7); }

export const LIFE_DEAD: Record<string, HuskRole> = {
  // A seed-head that learned to run. What it leaves in you is twice the size.
  burr: {
    bodiless: true,
    paint: ({ g, hi, v, t }, k) => {
      const s = speedOf(k), go = Math.hypot(s.x, s.y) > 14, hop = go ? Math.abs(Math.sin(t * 11 + k.netId)) * 9 : 0, { x } = k, y = k.y - hop, roll = t * (go ? 9 : 1) * (s.x < 0 ? -1 : 1);
      g.fillStyle(0x000000, 0.35); g.fillEllipse(k.x, k.y + 17, 34 - hop, 11);
      for (const q of [-1, 1]) ball(g, x + q * 9, k.y + 14 - (go ? Math.max(0, Math.sin(t * 22 + q * 1.6)) * 6 : 0), 4.6, 0x6a5a2a);
      for (let i = 0; i < 13; i++) { const a = roll + i * 0.483, l = 27 + (i % 2) * 4; g.lineStyle(5, INK, 1); g.lineBetween(x + Math.cos(a) * 14, y + Math.sin(a) * 14, x + Math.cos(a) * l, y + Math.sin(a) * l); g.lineStyle(2.4, 0xe0c88a, 1); g.lineBetween(x + Math.cos(a) * 14, y + Math.sin(a) * 14, x + Math.cos(a) * l, y + Math.sin(a) * l); g.lineBetween(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.22) * (l - 3), y + Math.sin(a + 0.22) * (l - 3)); }
      ball(g, x, y, 17, 0x8a9a3e); g.lineStyle(1.6, 0x5a6a24, 0.8); for (const q of [-7, 0, 7]) { g.beginPath(); g.arc(x + q * 1.9, y, 17, q < 0 ? -0.9 : 2.2, q < 0 ? 0.9 : 4.1); if (q) g.strokePath(); }
      eyes(hi, x, y - 2, 5, Math.atan2(v.me.y - y, v.me.x - x), 0xfff8d0); hi.fillStyle(INK, 1); hi.fillEllipse(x, y + 8, 11, 6); hi.fillStyle(0xf8f0d0, 1); for (const q of [-3, 0, 3]) hi.fillTriangle(x + q - 1.6, y + 5.6, x + q + 1.6, y + 5.6, x + q, y + 9.4);
    },
  },
  // Thirty years on the tithe-lawns. The shears went with him.
  gardener: {
    bodiless: true,
    tick: (h, k, m) => {
      m.next ??= h.age + 2 + h.rnd() * 2;
      const p = h.prey(k);
      if (!p || h.age < m.next || Math.hypot(p.x - k.x, p.y - k.y) > 150) return;
      m.next = h.age + 4.6; h.sfx('trap-set', 0.4);
      h.aoe(k, p.x, p.y, 48, 20, 0xb8d86a, 780);
    },
    paint: (p, k) => {
      const { g, hi, v, t } = p, { x, y } = k, f = facing(k, p), s = speedOf(k), go = Math.hypot(s.x, s.y) > 10 ? 1 : 0, bob = Math.sin(t * 6 + k.netId) * 2 * go;
      g.fillStyle(0x000000, 0.4); g.fillEllipse(x, y + 28, 56, 17);
      for (const q of [-1, 1]) ball(g, x + q * 13, y + 25 - Math.max(0, Math.sin(t * 7 + q * 1.6)) * 7 * go, 7.5, 0x5a3a24);
      ball(g, x, y + bob, 26, 0x7a9a78); // Moss on one side of him.
      for (let i = 0; i < 7; i++) { g.fillStyle(i % 2 ? 0x4a7a34 : 0x6a9a3e, 0.9); g.fillCircle(x - f * (10 + (i % 3) * 5), y + 6 + bob + ((i * 7) % 15), 4 + (i % 3)); }
      g.fillStyle(0x3a5a8a, 1); g.fillRoundedRect(x - 15, y + 5 + bob, 30, 19, 5); g.fillStyle(0x5a7ab0, 1); g.fillRect(x - 12, y + 7 + bob, 24, 3); g.fillStyle(0xd8b040, 1); g.fillCircle(x - 10, y + 9 + bob, 2.2); g.fillCircle(x + 10, y + 9 + bob, 2.2); g.fillStyle(0x2a4468, 1); g.fillRoundedRect(x - 7, y + 13 + bob, 14, 8, 2); leaf(g, x + 1, y + 13 + bob, -1.3, 8);
      eyes(hi, x + f * 3, y - 6 + bob, 5.6, Math.atan2(v.me.y - y, v.me.x - x), 0xf0f8c8); hi.lineStyle(3, INK, 1); hi.beginPath(); hi.arc(x + f * 3, y + 6 + bob, 6, Math.PI * 1.15, Math.PI * 1.85); hi.strokePath();
      // Straw hat, a rose gone to hips in the band.
      hi.fillStyle(INK, 1); hi.fillEllipse(x, y - 17 + bob, 72, 20); hi.fillStyle(0xd8b05a, 1); hi.fillEllipse(x, y - 18 + bob, 67, 15); hi.fillStyle(0xf0d488, 1); hi.fillEllipse(x - 8, y - 20 + bob, 40, 7); hi.fillStyle(INK, 1); hi.fillEllipse(x, y - 27 + bob, 38, 25); hi.fillStyle(0xe0bc68, 1); hi.fillEllipse(x, y - 28 + bob, 33, 21); hi.fillStyle(0x8a2a34, 1); hi.fillRect(x - 17, y - 25 + bob, 34, 5); rose(hi, x + f * 13, y - 24 + bob, 5, 0xc83a4a);
      const op = 0.18 + 0.32 * Math.abs(Math.sin(t * 3.2 + k.netId)), hx = x + f * 30, hy = y + 6 + bob, base = f > 0 ? -0.35 : Math.PI + 0.35;
      for (const q of [-1, 1]) { const a = base + q * op, ex = hx + Math.cos(a) * 36, ey = hy + Math.sin(a) * 36; hi.lineStyle(9, INK, 1); hi.lineBetween(hx, hy, ex, ey); hi.lineStyle(5.4, 0xb8c4cc, 1); hi.lineBetween(hx, hy, ex, ey); hi.lineStyle(1.6, 0xffffff, 0.9); hi.lineBetween(hx, hy - 1.6, ex, ey - 1.6); hi.lineStyle(6, 0x6a3a1c, 1); hi.lineBetween(hx, hy, hx - Math.cos(a) * 15, hy - Math.sin(a) * 15); }
      hi.fillStyle(0xe8c048, 1); hi.fillCircle(hx, hy, 3.4); ball(hi, hx - f * 10, hy + 4, 7, 0x7a9a78);
    },
  },
  // The Empress's pack, buried in the bramble with their collars on. See `hare`.
  hound: {
    bodiless: true,
    tick: (_h, k) => { k.incomingDamageMultiplier = 0.12; },
    paint: (p, k) => {
      const { g, hi, v, t } = p, { x, y } = k, f = facing(k, p), s = speedOf(k), go = Math.min(1, Math.hypot(s.x, s.y) / 90), hop = Math.abs(Math.sin(t * 10 + k.netId)) * 7 * go;
      g.fillStyle(0x000000, 0.4); g.fillEllipse(x, y + 21, 62, 16);
      vine(g, creep({ x: x - f * 20, y: y - 2 - hop }, { x: x - f * 46, y: y - 20 - hop + Math.sin(t * 12) * 6 }, t * 3, k.netId, 7, 8), 5, 0x5a6a2e, { leaves: 3 });
      for (const [q, ph] of [[-16, 0], [-7, 2], [9, 3.4], [17, 5.2]] as const) ball(g, x + f * q + Math.sin(t * 15 + ph) * 6 * go, y + 18 - Math.max(0, Math.sin(t * 15 + ph)) * 5 * go, 5.6, 0x3a2c20);
      ball(g, x - f * 4, y - hop, 22, 0x5e4a36);
      for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 - f * (0.95 - i * 0.3), bx = x - f * 4 + Math.cos(a) * 20, by = y - hop + Math.sin(a) * 20; g.fillStyle(INK, 1); g.fillTriangle(bx - 6, by + 2, bx + 6, by + 2, bx + Math.cos(a) * 17, by + Math.sin(a) * 17); g.fillStyle(0x8ab04a, 1); g.fillTriangle(bx - 3.6, by + 1, bx + 3.6, by + 1, bx + Math.cos(a) * 13, by + Math.sin(a) * 13); }
      const hx = x + f * 17, hy = y - 10 - hop;
      for (const q of [-1, 1]) { const ex = hx - f * 3 + q * 9; g.fillStyle(INK, 1); g.fillEllipse(ex, hy - 15, 13, 22); g.fillStyle(0x4a3a2a, 1); g.fillEllipse(ex, hy - 15, 9, 18); g.fillStyle(0xb86a6a, 0.8); g.fillEllipse(ex, hy - 13, 4, 10); }
      ball(hi, hx, hy, 15, 0x6e5840); hi.fillStyle(INK, 1); hi.fillEllipse(hx + f * 13, hy + 5, 22, 15); hi.fillStyle(0x8a7052, 1); hi.fillEllipse(hx + f * 13, hy + 4, 18, 11); hi.fillStyle(INK, 1); hi.fillCircle(hx + f * 21, hy + 1, 4);
      hi.fillStyle(0xf8f0d8, 1); for (const q of [8, 13, 18]) hi.fillTriangle(hx + f * q - 2, hy + 8, hx + f * q + 2, hy + 8, hx + f * q, hy + 14 + Math.sin(t * 9) * 1.5);
      eyes(hi, hx + f * 1, hy - 3, 4.6, Math.atan2(v.me.y - hy, v.me.x - hx), 0xffe08a, 0x8a1010);
      hi.lineStyle(7, INK, 1); hi.lineBetween(hx - f * 12, hy + 12, hx + f * 2, hy + 15); hi.lineStyle(4, 0xb82a34, 1); hi.lineBetween(hx - f * 12, hy + 12, hx + f * 2, hy + 15); hi.fillStyle(0xffd24a, 1); hi.fillCircle(hx - f * 4, hy + 18, 3.6);
    },
  },
  // The first thing ever planted here. She has been let go. See `mother` for what beats her.
  briar: {
    bodiless: true,
    tick: (h, k, m) => {
      const on = (h.v[B_BURN] ?? 0) > 0;
      k.incomingDamageMultiplier = on ? 1.7 : 0.4;
      h.v[B_HP] = Math.max(0.001, k.hp / k.maxHp);
      if (on) { m.next = Math.max(m.next ?? 0, h.age + 1.4); return; }
      m.next ??= h.age + 4;
      if (h.age < m.next) return;
      const p = h.prey(k);
      if (!p) return;
      const hurt = h.v[B_HP] < 0.5; m.turn = (m.turn ?? 0) + 1;
      if (m.turn % 3 === 1) { // A needle, straight through.
        m.next = h.age + (hurt ? 3 : 3.8); h.sfx('whip', 0.7);
        const a = Math.atan2(p.y - k.y, p.x - k.x);
        for (const q of hurt ? [-0.3, 0.3] : [0]) for (let i = 1; i <= 5; i++) h.aoe(k, k.x + Math.cos(a + q) * i * 78, k.y + Math.sin(a + q) * i * 78, 42, 30, 0xe0436c, 700 + i * 120);
      } else if (m.turn % 3 === 2) { // Sows.
        m.next = h.age + (hurt ? 3 : 4); h.fx('sow', k.x, k.y); h.sfx('mortar-launch', 0.6);
        for (const q of h.people.slice(0, PODS)) throwPod(h, B_PODS, PODS, q.x + (h.rnd() - 0.5) * 50, q.y + (h.rnd() - 0.5) * 40);
      } else { // Knits: a ring of thorns round somebody, with one stitch dropped.
        m.next = h.age + (hurt ? 3.6 : 4.4); h.sfx('vine-grow', 0.8);
        const gap = Math.floor(h.rnd() * 8); for (let i = 0; i < 8; i++) if (i !== gap && i !== (gap + 1) % 8) h.aoe(k, p.x + Math.cos(i * 0.785) * 98, p.y + Math.sin(i * 0.785) * 82, 40, 26, 0x9ad04a, 1000);
        h.aoe(k, p.x, p.y, 46, 34, 0xe0436c, 1750);
      }
    },
    paint: (p, k) => briar(p, k),
  },
};

function briar({ g, hi, air, v, t }: Paint, k: Husk): void {
  const { x, y } = k, on = (v.st.v[B_BURN] ?? 0) > 0, look = Math.atan2(v.me.y - y + 20, v.me.x - x), sway = Math.sin(t * (on ? 13 : 2.1)) * (on ? 6 : 4), tired = k.hp < k.maxHp * 0.5;
  // Her train: whatever she has walked through, and it is still attached.
  for (let i = 0; i < 9; i++) { const a = 0.35 + i * 0.31 + Math.sin(t * 0.8 + i) * 0.05, l = 92 + (i % 3) * 22; vine(g, creep({ x, y: y + 26 }, { x: x + Math.cos(a) * l, y: y + 34 + Math.sin(a) * l * 0.42 }, t, i * 3, 13, 14), 9 - (i % 3), i % 2 ? 0x4a3a24 : 0x3e5a28, { leaves: 3 }); }
  for (const q of [-1, 1]) ball(g, x + q * 26, y + 52 - Math.max(0, Math.sin(t * 5 + q * 1.57)) * 6, 12, 0x4a3420);
  tangle(g, x + sway * 0.3, y + 8, 66, 52, t, 5, { roses: 6, c: on ? 0x5a3a1c : tired ? 0x6a5a2a : 0x3a6a2c, loops: 9, roseC: on ? 0x6a2a2a : 0xe0436c });
  // A shawl of leaves.
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9 - r; i++) { const a = 0.42 + (i / (8 - r)) * 2.3; leaf(g, x + sway * 0.4 + Math.cos(a) * (54 - r * 11), y - 16 + Math.sin(a) * (38 - r * 9), a + 0.1 * Math.sin(t * 2 + i), 19, on ? mixC(0x8a5a2a, 0x2a1a10, (i % 3) / 3) : mixC([0x4a8a3a, 0x7aa83e, 0x3a7044][i % 3], 0xb87a2a, tired ? 0.45 : 0)); }
  // The needles, with something half-made on them.
  for (const q of [-1, 1]) {
    const hx = x + q * (56 + sway * 0.3), hy = y + 6 + Math.sin(t * 5 + q) * 5, a = -Math.PI / 2 - q * (0.5 + Math.sin(t * 5 + q) * 0.12);
    vine(hi, creep({ x: x + q * 36, y: y - 12 }, { x: hx, y: hy }, t, q * 4, 7, 9), 9, 0x3e5a28);
    hi.lineStyle(9, INK, 1); hi.lineBetween(hx - Math.cos(a) * 24, hy - Math.sin(a) * 24, hx + Math.cos(a) * 62, hy + Math.sin(a) * 62); hi.lineStyle(5, 0xe8d8a8, 1); hi.lineBetween(hx - Math.cos(a) * 24, hy - Math.sin(a) * 24, hx + Math.cos(a) * 62, hy + Math.sin(a) * 62); rose(hi, hx - Math.cos(a) * 24, hy - Math.sin(a) * 24, 7, 0xb82a4a); ball(hi, hx, hy, 12, 0x9a7a4a);
  }
  hi.lineStyle(4, 0xb82a4a, 0.95); hi.beginPath(); for (let i = 0; i <= 14; i++) { const u = i / 14, px = x - 56 + u * 112, py = y + 12 + Math.sin(u * Math.PI) * 26 + Math.sin(i * 1.7 + t * 5) * 3; if (i) hi.lineTo(px, py); else hi.moveTo(px, py); } hi.strokePath();
  // Face: a very old apple, in a bonnet that was a prize-winner.
  const fx = x + sway, fy = y - 42;
  for (let i = 0; i < 13; i++) { const a = i * 0.483 + 0.2; hi.fillStyle(INK, 1); hi.fillCircle(fx + Math.cos(a) * 34, fy - 3 + Math.sin(a) * 32, 14); } for (let i = 0; i < 13; i++) { const a = i * 0.483 + 0.2; hi.fillStyle(on ? 0x7a4a34 : i % 2 ? 0xf0708c : 0xe04c70, 1); hi.fillCircle(fx + Math.cos(a) * 34, fy - 3 + Math.sin(a) * 32, 11.4); hi.fillStyle(0xffffff, 0.22); hi.fillCircle(fx + Math.cos(a) * 34 - 3, fy - 6 + Math.sin(a) * 32, 5); }
  ball(hi, fx, fy, 31, on ? 0xb06a3a : 0xc8a468); hi.lineStyle(1.8, 0x7a5a30, 0.75); for (const [dx, dy, w] of [[-13, -17, 9], [12, -18, 9], [0, -21, 12], [-21, 6, 6], [21, 6, 6]] as const) { hi.beginPath(); hi.arc(fx + dx, fy + dy + 6, w, Math.PI * 1.2, Math.PI * 1.8); hi.strokePath(); }
  for (const q of [-1, 1]) { hi.fillStyle(0xe04a4a, 0.55); hi.fillCircle(fx + q * 19, fy + 9, 7); }
  eyes(hi, fx, fy - 4, 8.4, look, on ? 0xffffff : 0xfff4c0, on ? 0x101010 : 0x3a6a10); hi.lineStyle(2.6, 0x4a3a20, 1); for (const q of [-1, 1]) hi.strokeCircle(fx + q * 10.6, fy - 4, 12); hi.lineBetween(fx - 1.6, fy - 5, fx + 1.6, fy - 5);
  hi.fillStyle(INK, 1); if (on) hi.fillEllipse(fx, fy + 17, 17, 14 + Math.sin(t * 20) * 3); else { hi.fillEllipse(fx, fy + 16, 24, 8); hi.fillStyle(0xf0e0b8, 1); for (const q of [-7, 1, 6]) hi.fillTriangle(fx + q - 2.4, fy + 13, fx + q + 2.4, fy + 13, fx + q, fy + 18); }
  if (on) { blaze(air, x - 30, y + 24, 50, 58, t, 5); blaze(air, x + 32, y + 20, 48, 50, t + 2, 5); blaze(air, x + 4, y - 60, 46, 36, t + 4, 5); } else for (let i = 0; i < 4; i++) { const u = (t * 0.4 + i / 4) % 1; air.fillStyle(0xffc0d0, 0.8 * (1 - u)); air.fillEllipse(x + Math.sin(i * 9 + t) * 70, y - 50 + u * 90, 7, 4); }
}
/** Who she can smell: the one with the most of her in them. */
export const favourite = (v: Parameters<typeof seeds>[0]): number => { let best = -1, bs = 0.18; for (const p of v.everyone()) { const s = Math.min(1.2, seeds(v, p.id)); if (s > bs) { bs = s; best = p.id; } } return best; };
