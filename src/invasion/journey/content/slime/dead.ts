import { dim, lit, type G } from '../../../../isles/art/IsleArt';
import type { HuskRole, Paint } from '../../JourneyScript';
import type { Husk } from '../../../Husk';
import { BONE, VENOM, links, snakeEyes, tube } from './art';
import { dose } from './venom';

const heading = (husk: Husk, v: Paint['v']): number => { const b = husk.body as { velocity?: { x: number; y: number } } | null, vx = b?.velocity?.x ?? 0, vy = b?.velocity?.y ?? 0; return Math.hypot(vx, vy) > 6 ? Math.atan2(vy, vx) : Math.atan2(v.me.y - husk.y, v.me.x - husk.x); };
const ball = (g: G, x: number, y: number, r: number, c: number): void => { g.fillStyle(dim(c, 0.78), 1); g.fillCircle(x, y, r + 2); g.fillStyle(c, 1); g.fillCircle(x, y, r); g.fillStyle(lit(c, 0.5), 0.6); g.fillCircle(x - r * 0.3, y - r * 0.35, r * 0.35); };

export const SLIME_DEAD: Record<string, HuskRole> = {
  // One of the clutch, a day too early, and it can only do one thing.
  hatchling: {
    bodiless: true,
    tick: (h, husk, m) => { // It lunges the last bit, and what it leaves behind is venom.
      m.next ??= h.age + 1.4; if (h.age < m.next) return;
      const p = h.nearest(husk.x, husk.y, 90); if (!p) return;
      m.next = h.age + 3.2; h.aoe(husk, p.x, p.y, 34, 9, VENOM, 520); dose(h, p.id, 0.03);
    },
    paint: ({ g, v, t }, husk) => {
      const { x, y } = husk, a = heading(husk, v), ph = t * 13 + husk.netId, pts = [{ x, y }];
      for (let i = 1; i < 7; i++) { const s = Math.sin(ph - i * 0.9) * i * 2.1; pts.push({ x: x - Math.cos(a) * i * 9 - Math.sin(a) * s, y: y - Math.sin(a) * i * 9 + Math.cos(a) * s }); }
      g.fillStyle(0x05080a, 0.35); g.fillEllipse(x - Math.cos(a) * 20, y + 12, 58, 16); tube(g, pts, 17, 5, 0x8ab83a, 0x4e7a1e);
      ball(g, x, y, 12.5, 0x9acc48); snakeEyes(g, x + Math.cos(a) * 3, y - 1 + Math.sin(a) * 2, 6, 4.8, a, 0xffe06a);
      for (let i = 0; i < 4; i++) { g.fillStyle(0xe8e2c8, 1); g.fillTriangle(x - 10 + i * 5, y - 10, x - 4 + i * 5, y - 10, x - 7 + i * 5, y - 17 - (i % 2) * 3); } // It has kept its hat on.
    },
  },
  // Passed over at the last new moon. What went grey in them has to go somewhere.
  greyling: {
    tick: (h, husk, m) => {
      m.next ??= h.age + 2.5 + (husk.netId % 3); if (h.age < m.next) return;
      const p = h.nearest(husk.x, husk.y, 330); if (!p) return;
      m.next = h.age + 5.2; m.spit = h.age; h.sfx('acid-spray', 0.35);
      h.aoe(husk, p.x, p.y, 52, 13, VENOM, 950); if (Math.hypot(p.x - husk.x, p.y - husk.y) < 120) dose(h, p.id, 0.05);
    },
    paint: ({ g, air, t }, husk) => {
      const { x, y } = husk, up = 1 + Math.sin(t * 2 + x) * 0.03; // Blankets, a ration ticket, a face like wet paper.
      g.fillStyle(0x141816, 1); g.fillEllipse(x, y - 1, 48 * up, 50); g.fillStyle(0x7a8880, 1); g.fillEllipse(x, y, 43 * up, 45); g.fillStyle(0x94a49a, 1); g.fillEllipse(x - 5, y - 5, 28, 30);
      for (let i = 0; i < 5; i++) { g.fillStyle(i % 2 ? 0x5e6a64 : 0x6c7a72, 1); g.fillTriangle(x - 21 + i * 9, y + 14, x - 12 + i * 9, y + 14, x - 17 + i * 9, y + 25 + Math.sin(t * 3 + i) * 2); }
      g.fillStyle(0x141816, 1); g.fillEllipse(x, y - 6, 32, 29); g.fillStyle(0xc4d0c4, 1); g.fillEllipse(x, y - 5, 27, 24);
      for (const s of [-1, 1]) { g.fillStyle(0x3a4a34, 1); g.fillCircle(x + s * 6.5, y - 7, 5.6); g.fillStyle(0xe8ffc0, 1); g.fillCircle(x + s * 6.5, y - 7, 3.6); g.fillStyle(0x1a2a10, 1); g.fillCircle(x + s * 6.5, y - 6, 1.6); }
      g.fillStyle(0x2a3a14, 1); g.fillEllipse(x, y + 3, 9, 5 + Math.sin(t * 2.4 + x) * 2); g.fillStyle(VENOM, 0.9); g.fillRect(x + 1, y + 4, 2.6, 5 + Math.sin(t * 2 + x) * 3);
      g.fillStyle(0xf0e4c0, 1); g.fillRect(x + 11, y + 6, 12, 8); g.fillStyle(0xb83a3a, 1); g.fillRect(x + 13, y + 8, 8, 1.6); g.fillRect(x + 13, y + 11, 6, 1.6);
      for (let i = 0; i < 2; i++) { const u = (t * 0.5 + i * 0.5 + x) % 1; air.fillStyle(VENOM, 0.3 * (1 - u)); air.fillCircle(x + Math.sin(i * 4 + t) * 12, y - 20 - u * 26, 4 + u * 5); }
    },
  },
  // He had every key on the isle. Now he only has the ball.
  turnkey: {
    tick: (h, husk, m) => {
      m.next ??= h.age + 3; if (h.age < m.next) return;
      const p = h.nearest(husk.x, husk.y, 190); if (!p) return;
      m.next = h.age + 4.6; h.sfx('chain', 0.6); const a = Math.atan2(p.y - husk.y, p.x - husk.x);
      for (let i = 0; i < 3; i++) h.aoe(husk, husk.x + Math.cos(a + (i - 1) * 0.75) * 92, husk.y + Math.sin(a + (i - 1) * 0.75) * 92, 46, 26, 0xc8a8ff, 700 + i * 170); // Round it goes.
    },
    paint: ({ g, hi, t }, husk) => {
      const { x, y } = husk, a = t * 1.6 + husk.netId, bx = x + Math.cos(a) * 46, by = y + 12 + Math.sin(a) * 22;
      links(g, { x: x + 12, y: y + 10 }, { x: bx, y: by }, 0x9a9aa8, 9, 6);
      ball(by > y + 12 ? hi : g, bx, by, 14, 0x3a3a46); (by > y + 12 ? hi : g).fillStyle(0xffffff, 0.5); (by > y + 12 ? hi : g).fillCircle(bx - 5, by - 5, 3);
      g.fillStyle(0x120e16, 1); g.fillEllipse(x, y - 19, 56, 18); g.fillStyle(0x4a3a62, 1); g.fillEllipse(x, y - 21, 50, 12); g.fillStyle(0x5e4a7c, 1); g.fillRoundedRect(x - 17, y - 37, 34, 18, 5); g.fillStyle(0xd8b04a, 1); g.fillRect(x - 17, y - 25, 34, 4); g.fillCircle(x, y - 28, 5); g.fillStyle(0x120e16, 1); g.fillCircle(x, y - 29, 1.7); g.fillRect(x - 0.8, y - 28, 1.6, 4);
      g.fillStyle(0x120e16, 1); g.fillEllipse(x, y + 3, 34, 11); g.fillStyle(0x8a6a4a, 1); for (const s of [-1, 1]) g.fillEllipse(x + s * 8, y + 2, 17, 7); // The moustache outlived him.
      g.lineStyle(3, 0xd8b04a, 1); g.strokeCircle(x - 19, y + 13, 7); for (let i = 0; i < 4; i++) { const q = 1.2 + i * 0.35 + Math.sin(t * 5 + i) * 0.12, kx = x - 19 + Math.cos(q) * 17, ky = y + 13 + Math.sin(q) * 15; g.lineStyle(2.6, i % 2 ? 0xd8b04a : 0xb0b0bc, 1); g.lineBetween(x - 19 + Math.cos(q) * 7, y + 13 + Math.sin(q) * 7, kx, ky); g.lineBetween(kx, ky, kx + 4, ky - 1); }
    },
  },
  // A skin with nobody in it. The first time you kill it, it only folds.
  hollow: {
    bodiless: true,
    tick: (h, husk, m) => {
      if (!m.done && husk.hp < husk.maxHp * 0.4) { m.done = 1; m.up = h.age + 1.7; husk.incomingDamageMultiplier = 0.08; h.sfx('smoke', 0.5); }
      if (m.up && h.age >= m.up) { m.up = 0; husk.incomingDamageMultiplier = 1; husk.hp = Math.min(husk.maxHp, husk.hp + husk.maxHp * 0.35); h.sfx('gust', 0.5); h.aoe(husk, husk.x, husk.y, 78, 15, 0xe8e0b0, 380); }
    },
    paint: ({ g, hi, v, t }, husk) => {
      const { x, y } = husk, folded = husk.incomingDamageMultiplier < 0.5, f = folded ? 0.34 : 1, w = Math.sin(t * 3.4 + husk.netId) * 3, c = 0xd8d2a4, dy = folded ? 13 : 0;
      g.fillStyle(0x05080a, 0.35); g.fillEllipse(x, y + 19, 48, 14);
      const tail = [{ x, y: y + 8 + dy }, { x: x + 14 + w, y: y + 20 }, { x: x - 8, y: y + 27 }, { x: x - 30 - w, y: y + 20 }]; tube(g, tail, 24, 6, c, 0xb0a878);
      g.fillStyle(0x3a3620, 1); g.fillEllipse(x + w * 0.4, y - 6 + dy, 47, 50 * f); g.fillStyle(c, 0.96); g.fillEllipse(x + w * 0.4, y - 6 + dy, 42, 45 * f); g.fillStyle(0xf2eecc, 0.9); g.fillEllipse(x - 7 + w * 0.4, y - 14 * f + dy, 20, 20 * f);
      for (let i = 0; i < 9; i++) { g.lineStyle(1.4, 0x9a9262, 0.65); g.strokeEllipse(x + w * 0.4 + Math.cos(i * 2.4) * 13, y - 6 + dy + Math.sin(i * 2.4) * 15 * f, 9, 6 * f); }
      for (const s of [-1, 1]) { g.fillStyle(0x1a180c, 1); g.fillEllipse(x + s * 9 + w * 0.4, y - 9 * f + dy, 13, 15 * f); if (!folded) { g.fillStyle(0xffe06a, 0.55 + 0.4 * Math.sin(t * 5 + s)); g.fillCircle(x + s * 9 + w * 0.4 + Math.sign(v.me.x - x) * 2, y - 8, 2.4); } }
      hi.lineStyle(3, 0x3a3620, 1); hi.lineBetween(x - 4 + w, y - 28 * f + dy, x + 5 + w, y - 14 * f + dy); hi.lineBetween(x + 5 + w, y - 14 * f + dy, x + w, y + 2 + dy); // Split down the front, the way they leave them.
      for (const s of [-1, 1]) ball(g, x + s * 25, y + 4 + Math.sin(t * 6 + s) * 3 + dy, 6.5, c);
    },
  },
  // The eldest of the brood. See `moultMother` for what beats her: she cannot be cut until she is peeled.
  mother: {
    bodiless: true,
    tick: (h, husk, m) => {
      const v = h.v, mode = v[1] ?? 0;
      husk.incomingDamageMultiplier = mode === 4 ? 1.75 : mode === 3 ? 0.7 : 0.38;
      v[0] = Math.max(0.001, husk.hp / husk.maxHp);
      if (mode !== 0) { m.next = Math.max(m.next ?? 0, h.age + 1.4); return; }
      m.next ??= h.age + 3; if (h.age < m.next) return;
      const p = h.prey(husk); if (!p) return;
      m.turn = (m.turn ?? 0) + 1; m.next = h.age + 4.2;
      if (Math.hypot(p.x - husk.x, p.y - husk.y) < 150) { h.sfx('whip', 0.8); for (let i = 0; i < 6; i++) { const a = m.turn + (i * Math.PI) / 3; h.aoe(husk, husk.x + Math.cos(a) * 118, husk.y + Math.sin(a) * 98, 50, 30, 0x7ae0a0, 600 + i * 90); } } // Tail, all the way round.
      else { h.sfx('acid-spray', 0.8); const a = Math.atan2(p.y - husk.y, p.x - husk.x), d = Math.hypot(p.x - husk.x, p.y - husk.y); for (let i = -1; i <= 1; i++) { h.aoe(husk, husk.x + Math.cos(a + i * 0.4) * d, husk.y + Math.sin(a + i * 0.4) * d, 58, 24, VENOM, 900 + Math.abs(i) * 200); } for (const q of h.people) if (Math.hypot(q.x - p.x, q.y - p.y) < 58) dose(h, q.id, 0.05); }
    },
    paint: ({ g, hi, air, v, t }, husk) => {
      const { x, y } = husk, mode = v.v[1] ?? 0, a = v.v[11] ?? 0, raw = mode === 4, snag = mode === 3, dash = mode === 2;
      const c = raw ? 0xf09a9a : husk.hp < husk.maxHp * 0.35 ? 0x5a6a4a : 0x2a7a52, band = raw ? 0xf8baa8 : 0xc8d86a;
      // Eleven yards of her, behind.
      const pts = [{ x, y: y + 6 }], bend = dash ? 10 : snag ? 26 + Math.sin(t * 20) * 8 : 34, sp = dash ? 14 : snag ? 16 : 3.2;
      for (let i = 1; i <= 11; i++) { const s = Math.sin(t * sp - i * 0.75) * bend * Math.min(1, i / 3); pts.push({ x: x - Math.cos(a) * i * (dash ? 25 : 18) - Math.sin(a) * s, y: y + 6 - Math.sin(a) * i * (dash ? 25 : 18) + Math.cos(a) * s }); }
      g.fillStyle(0x04080a, 0.4); for (const p of pts) g.fillEllipse(p.x, p.y + 28, 66, 22);
      tube(g, [...pts].reverse(), 14, 74, c, dim(c, 0.28), band);
      if (!raw) for (let i = 1; i < 10; i++) { const p = pts[i]; g.fillStyle(band, 0.85); const r = 13 - i; g.fillTriangle(p.x - r, p.y - 6, p.x + r, p.y - 6, p.x, p.y - 6 - r); g.fillTriangle(p.x - r, p.y - 6, p.x + r, p.y - 6, p.x, p.y - 6 + r); }
      if (mode === 0 && v.v[8] > 0) for (let i = 0; i < 6; i++) { const p = pts[2 + i], s = i % 2 ? 1 : -1; g.fillStyle(0xe8e4bc, 0.85); g.fillTriangle(p.x + s * 20, p.y - 8, p.x + s * 34, p.y + 8 + Math.sin(t * 4 + i) * 4, p.x + s * 14, p.y + 10); } // Last week's, still coming off.
      // Hood and head.
      const hx = x + Math.cos(a) * 20, hy = y - 22 + Math.sin(a) * 12, flare = mode === 1 ? 1.22 + Math.sin(t * 24) * 0.05 : dash ? 0.74 : 1;
      g.fillStyle(dim(c, 0.8), 1); g.fillEllipse(hx, hy + 8, 146 * flare + 8, 104); g.fillStyle(c, 1); g.fillEllipse(hx, hy + 8, 146 * flare, 97); g.fillStyle(lit(c, 0.18), 1); g.fillEllipse(hx - 8, hy - 8, 104 * flare, 54); g.fillStyle(band, 0.9); g.fillEllipse(hx, hy + 24, 60, 58);
      for (let i = 0; i < 5; i++) { g.fillStyle(dim(band, 0.3), 0.7); g.fillRect(hx - 23, hy + 16 + i * 8, 46, 3); }
      for (const s of [-1, 1]) { g.fillStyle(dim(c, 0.6), 1); g.fillCircle(hx + s * 51 * flare, hy + 10, 15); g.fillStyle(raw ? 0xffd8c8 : 0xffc46a, 1); g.fillCircle(hx + s * 51 * flare, hy + 10, 11); g.fillStyle(dim(c, 0.7), 1); g.fillCircle(hx + s * 51 * flare, hy + 10, 5); }
      hi.fillStyle(dim(c, 0.8), 1); hi.fillCircle(hx, hy - 6, 38); hi.fillStyle(lit(c, 0.06), 1); hi.fillCircle(hx, hy - 6, 34); hi.fillStyle(lit(c, 0.35), 0.6); hi.fillEllipse(hx - 9, hy - 25, 30, 13);
      if (snag || raw) { for (const s of [-1, 1]) { hi.fillStyle(0x0a0f0a, 1); hi.fillCircle(hx + s * 15, hy - 10, 13); hi.fillStyle(0xffffff, 1); hi.fillCircle(hx + s * 15, hy - 10, 11); hi.fillStyle(0x0a0f0a, 1); hi.fillCircle(hx + s * 15 + Math.sin(t * 9) * 3, hy - 10, 4); } } else snakeEyes(hi, hx, hy - 10, 15, 11.5, Math.atan2(v.me.y - hy, v.me.x - hx), mode === 1 ? 0xff7a4a : 0xffe06a, 0.22, dim(c, 0.2));
      const gape = mode === 1 ? 26 : dash ? 30 : snag ? 18 : 12 + Math.sin(t * 2.6) * 4;
      hi.fillStyle(0x0a0f0a, 1); hi.fillEllipse(hx, hy + 17, 44, gape + 5); hi.fillStyle(0x7a1a34, 1); hi.fillEllipse(hx, hy + 18, 37, gape); for (const s of [-1, 1]) { hi.fillStyle(BONE, 1); hi.fillTriangle(hx + s * 12 - 4, hy + 10, hx + s * 12 + 4, hy + 10, hx + s * 11, hy + 18 + gape * 0.6); hi.fillStyle(VENOM, 0.9); hi.fillCircle(hx + s * 11, hy + 20 + gape * 0.6 + ((t * 26 + s * 7) % 14), 2.6); }
      // Things people gave her: a christening spoon, a string of rings.
      for (let i = 0; i < 7; i++) { const q = 0.5 + i * 0.36; hi.fillStyle(i === 3 ? 0xff8ac0 : 0xffd86a, 1); hi.fillCircle(hx + Math.cos(q) * 40, hy + 8 + Math.sin(q) * 32, i === 3 ? 6 : 4); }
      if (raw) for (let i = 0; i < 6; i++) { const u = (t * 1.1 + i / 6) % 1; air.fillStyle(0xffd0c0, 0.7 * (1 - u)); air.fillCircle(x + Math.sin(i * 9) * 70, y - u * 70, 4); }
    },
  },
};
