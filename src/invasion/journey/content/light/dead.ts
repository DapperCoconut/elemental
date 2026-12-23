import { mixC } from '../../../../isles/art/IsleArt';
import type { HuskRole } from '../../JourneyScript';
import { inShade, noonAt } from './noon';
import { HERALD_COLOR, heraldTick, STROKES } from './plaza';

const side = (husk: { x: number; body: unknown }, meX: number): number => { const vx = (husk.body as { velocity?: { x: number } } | null)?.velocity?.x ?? 0; return (Math.abs(vx) > 8 ? vx : meX - husk.x) < 0 ? -1 : 1; };

/** Habits and looks of the isle's own dead. What the Censor does to a patch of shade is in the isle's rule. */
export const LIGHT_DEAD: Record<string, HuskRole> = {
  // Left under the Burning Glass until you could read through them. Quick, and hard to see in the sun.
  clear: {
    bodiless: true,
    paint: ({ g, hi, v, t }, husk) => {
      const { x, y } = husk, s = side(husk, v.me.x), cool = inShade(v, x, y), a = cool ? 1 : 0.8, hop = Math.abs(Math.sin(t * 9 + husk.netId)) * 4, by = y - 4 - hop;
      for (const d of [-1, 1]) { g.fillStyle(0x2a4a60, a); g.fillEllipse(x + d * 9, y + 17 - (d > 0 ? hop : 0), 15, 10); g.fillStyle(0xb8dcec, a); g.fillEllipse(x + d * 9, y + 16 - (d > 0 ? hop : 0), 11, 7); }
      g.lineStyle(3.5, 0x2a4a60, a); g.strokeCircle(x, by, 21); g.fillStyle(0x9ccce4, cool ? 0.8 : 0.42); g.fillCircle(x, by, 20); g.fillStyle(0xe8fbff, 0.5); g.fillCircle(x - 3, by - 3, 14);
      g.lineStyle(2, 0xffffff, 0.75); for (let i = -1; i <= 1; i++) { g.beginPath(); g.arc(x + 1, by + 6 + i * 6, 9, 0.35, Math.PI - 0.35); g.strokePath(); } // Ribs, if you look.
      g.fillStyle(0xffffff, 0.95); g.fillEllipse(x - 9, by - 11, 11, 7); g.fillCircle(x + 11, by + 10, 2.4);
      for (const d of [-7, 7]) { g.fillStyle(0x182838, 1); g.fillCircle(x + d + s * 2, by - 2, 6.6); g.fillStyle(0xffb03a, 1); g.fillCircle(x + d + s * 3, by - 2, 3.6); g.fillStyle(0xffffff, 1); g.fillCircle(x + d + s * 3 - 1, by - 3.4, 1.4); }
      g.fillStyle(0x182838, 1); g.fillEllipse(x + s * 3, by + 9, 11, 6 + Math.sin(t * 6) * 2);
      for (const d of [-1, 1]) { const w = Math.sin(t * 9 + d) * 5; hi.fillStyle(0x2a4a60, a); hi.fillCircle(x + d * 22 + s * 7, by + 2 + w, 7.4); hi.fillStyle(0xd0f0fc, a); hi.fillCircle(x + d * 22 + s * 7, by + 2 + w, 5.2); }
      hi.lineStyle(2, 0x8a6a30, 1); hi.lineBetween(x - 9, by + 17, x + 9, by + 17); hi.fillStyle(0xf4e8c0, 1); hi.fillRect(x - 6, by + 15, 12, 8); hi.fillStyle(0xc03a2a, 1); hi.fillRect(x - 4, by + 18, 8, 2); // Their ticket. Expired.
    },
  },
  // Shows people to their seats. All of them are in the sun.
  usher: {
    tick: (h, husk, m) => {
      const bright = noonAt(h).part === 'noon';
      m.next ??= h.age + 2.5 + h.rnd() * 2;
      if (h.age < m.next) return;
      const p = h.prey(husk);
      if (!p || Math.hypot(p.x - husk.x, p.y - husk.y) > 430) { m.next = h.age + 1; return; }
      m.next = h.age + (bright ? 2.6 : 5.2) + h.rnd();
      h.aoe(husk, p.x, p.y, 46, 20, 0xffd84a, 1050);
    },
    paint: ({ g, hi, air, v, t }, husk) => {
      const { x, y } = husk, s = side(husk, v.me.x);
      for (const d of [-1, 1]) { g.fillStyle(0x3a1808, 1); g.fillTriangle(x - 24, y + 4, x + 24, y + 4, x + d * 12, y + 27); g.fillStyle(0xc8482a, 1); g.fillTriangle(x - 20, y + 5, x + 20, y + 5, x + d * 10, y + 23); } // Red tailcoat.
      for (let i = 0; i < 3; i++) { g.fillStyle(0xffe08a, 1); g.fillCircle(x, y + 7 + i * 5, 2.1); }
      g.fillStyle(0x3a1808, 1); g.fillRoundedRect(x - 17, y - 36, 34, 17, 5); g.fillStyle(0xc8482a, 1); g.fillRoundedRect(x - 14, y - 34, 28, 13, 4); g.fillStyle(0xf0c040, 1); g.fillRect(x - 15, y - 25, 30, 4); g.fillStyle(0xf8e0a0, 1); g.fillCircle(x, y - 29, 3); // A pillbox hat.
      const px = x + s * 27, py = y - 26 + Math.sin(t * 3 + x) * 3, a = t * 0.8 + husk.netId; // The glass on its stick.
      hi.lineStyle(6, 0x2a1808, 1); hi.lineBetween(px, py, px - s * 3, y + 22); hi.lineStyle(3, 0xc8963a, 1); hi.lineBetween(px, py, px - s * 3, y + 22);
      hi.fillStyle(0x2a1808, 1); hi.fillCircle(px, py, 14); hi.fillStyle(0xe8b848, 1); hi.fillCircle(px, py, 12); hi.fillStyle(0xbfeaff, 1); hi.fillCircle(px, py, 8.6); hi.fillStyle(0xffffff, 1); hi.fillEllipse(px - 2.5, py - 3, 6, 4);
      for (let i = 0; i < 4; i++) { const q = a + i * 1.571; air.lineStyle(2, 0xfff4b0, 0.5 + 0.4 * Math.sin(t * 6)); air.lineBetween(px + Math.cos(q) * 5, py + Math.sin(q) * 5, px + Math.cos(q) * 19, py + Math.sin(q) * 19); }
      hi.fillStyle(0x3a1808, 1); hi.fillCircle(px - s * 2, y + 6, 6.5); hi.fillStyle(0xffffff, 1); hi.fillCircle(px - s * 2, y + 6, 4.8); // White glove.
    },
  },
  // Any shadow, anywhere: one coat. He has started on the shade itself.
  censor: {
    bodiless: true,
    paint: ({ g, hi, v, t }, husk) => {
      const { x, y } = husk, s = side(husk, v.me.x), sway = Math.sin(t * 3.4 + husk.netId) * 3, by = y - 8;
      g.fillStyle(0x0a0a14, 0.35); g.fillEllipse(x, y + 25, 66, 18);
      for (const d of [-1, 1]) { g.fillStyle(0x2c2a30, 1); g.fillEllipse(x + d * 13, y + 21 - Math.max(0, d * sway), 23, 14); g.fillStyle(0x6a6470, 1); g.fillEllipse(x + d * 13, y + 19 - Math.max(0, d * sway), 18, 9); }
      g.fillStyle(0x2c2a30, 1); g.fillCircle(x, by, 32); g.fillStyle(0xe8e2d4, 1); g.fillCircle(x, by, 29); g.fillStyle(0xfffdf6, 1); g.fillEllipse(x - 8, by - 11, 30, 21);
      g.fillStyle(0x8a94a8, 1); g.fillRoundedRect(x - 17, by + 4, 34, 24, 8); g.fillStyle(0xa8b4c8, 1); g.fillRoundedRect(x - 14, by + 6, 28, 18, 6); g.lineStyle(4, 0x8a94a8, 1); for (const d of [-1, 1]) g.lineBetween(x + d * 14, by + 6, x + d * 20, by - 16); // Dungarees.
      for (let i = 0; i < 7; i++) { g.fillStyle(0xffffff, 1); g.fillEllipse(x - 20 + ((i * 17) % 40), by - 4 + ((i * 11) % 28), 5 + (i % 3) * 2, 4); }
      for (const d of [-9, 9]) { g.fillStyle(0x2c2a30, 1); g.fillCircle(x + d + s * 3, by - 5, 8); g.fillStyle(0xffffff, 1); g.fillCircle(x + d + s * 3, by - 5, 6.4); g.fillStyle(0x3a2018, 1); g.fillCircle(x + d + s * 5, by - 4, 3); g.lineStyle(4, 0x2c2a30, 1); g.lineBetween(x + d + s * 3 - 7, by - 13 + (d < 0 ? 0 : 3) * s, x + d + s * 3 + 7, by - 13 + (d < 0 ? 3 : 0) * s); }
      g.fillStyle(0x2c2a30, 1); g.fillTriangle(x - 25, by - 20, x + 25, by - 20, x + 4, by - 48); g.fillStyle(0xf4eed8, 1); g.fillTriangle(x - 21, by - 22, x + 21, by - 22, x + 3, by - 44); for (let i = 0; i < 3; i++) { g.fillStyle(0x4a4458, 0.8); g.fillRect(x - 11 + i * 2, by - 27 - i * 5, 21 - i * 7, 2); } // Newspaper hat. Yesterday's, all blanks.
      const rx = x + s * (40 + sway), ry = y + 9 + sway * 1.5; // The roller, loaded.
      hi.lineStyle(7, 0x2c2a30, 1); hi.lineBetween(x + s * 18, by + 2, rx, ry - 6); hi.lineStyle(4, 0xb88a50, 1); hi.lineBetween(x + s * 18, by + 2, rx, ry - 6); hi.fillStyle(0x2c2a30, 1); hi.fillRoundedRect(rx - 9, ry - 21, 18, 44, 8); hi.fillStyle(0xffffff, 1); hi.fillRoundedRect(rx - 6.5, ry - 18.5, 13, 39, 6);
      for (let i = 0; i < 3; i++) { const u = (t * 0.9 + i / 3) % 1; g.fillStyle(0xffffff, 0.85 * (1 - u)); g.fillEllipse(rx - 5 + i * 5, ry + 22 + u * 12, 5, 7); }
      for (const [hx, hy] of [[x + s * 20, by + 3], [x + s * 30, by + 7]]) { hi.fillStyle(0x2c2a30, 1); hi.fillCircle(hx, hy, 7.5); hi.fillStyle(0xe8e2d4, 1); hi.fillCircle(hx, hy, 5.5); }
    },
  },
  // Rings noon. See `herald` for the one thing he cannot look at.
  herald: {
    bodiless: true,
    tick: heraldTick,
    paint: ({ g, hi, air, v, t }, husk) => {
      const { x, y } = husk, s = side(husk, v.me.x), dazed = (v.v[3] ?? 0) > 0, n = v.v[1] ?? 0, near = Math.max(0, (n - 7) / 5), hurt = husk.hp < husk.maxHp * 0.4, step = dazed ? 0 : Math.sin(t * 5) * 5, by = y - 14 + Math.abs(step) * 0.5;
      const gold = dazed ? 0xa89a80 : HERALD_COLOR, dark = mixC(gold, 0x2a1000, 0.62), hot = dazed ? 0xc8c0b0 : mixC(0xffe07a, 0xffffff, near);
      for (const d of [-1, 1]) { g.fillStyle(0x2a1404, 1); g.fillEllipse(x + d * 24, y + 47 - Math.max(0, d * step), 40, 24); g.fillStyle(0xe8e0d0, 1); g.fillEllipse(x + d * 24, y + 44 - Math.max(0, d * step), 33, 17); g.fillStyle(gold, 1); g.fillEllipse(x + d * 24 + s * 6, y + 46 - Math.max(0, d * step), 14, 9); }
      // His head is a sunburst, and it turns.
      for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283 + t * (ring ? -0.5 : 0.35) * (dazed ? 0.1 : 1 + near * 3), r1 = 58, r2 = (ring ? 80 : 96) + near * 12 + Math.sin(t * 5 + i) * 3, w = 0.17; g.fillStyle(ring ? hot : dark, 1); g.fillTriangle(x + Math.cos(a - w) * r1, by + Math.sin(a - w) * r1, x + Math.cos(a + w) * r1, by + Math.sin(a + w) * r1, x + Math.cos(a) * r2, by + Math.sin(a) * r2); }
      g.fillStyle(0x2a1404, 1); g.fillCircle(x, by, 64); g.fillStyle(gold, 1); g.fillCircle(x, by, 60); g.fillStyle(mixC(gold, 0xffffff, 0.35), 1); g.fillEllipse(x - 14, by - 22, 66, 44); g.fillStyle(mixC(gold, 0xffffff, 0.75), 0.9); g.fillEllipse(x - 24, by - 34, 24, 13);
      g.lineStyle(3, dark, 0.8); g.strokeCircle(x, by, 52); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 - 1.571, on = i < n; g.fillStyle(on ? 0xffffff : dark, 1); g.fillCircle(x + Math.cos(a) * 52, by + Math.sin(a) * 52, on ? 5.5 : 3.5); } // Twelve studs, lit as he counts.
      for (const d of [-1, 1]) { const ex = x + d * 21 + s * 6, ey = by - 8; g.fillStyle(0x2a1404, 1); g.fillCircle(ex, ey, 15.5); g.fillStyle(0xffffff, 1); g.fillCircle(ex, ey, 13); if (dazed) { g.lineStyle(3, 0x4a2a10, 1); g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * 0.75 + t * 6, r = i * 0.7; if (i) g.lineTo(ex + Math.cos(a) * r, ey + Math.sin(a) * r); else g.moveTo(ex, ey); } g.strokePath(); } else { const a = Math.atan2(v.me.y - ey, v.me.x - ex); g.fillStyle(0xd8601a, 1); g.fillCircle(ex + Math.cos(a) * 4.5, ey + Math.sin(a) * 4.5, 7); g.fillStyle(0x1a0a04, 1); g.fillCircle(ex + Math.cos(a) * 5, ey + Math.sin(a) * 5, 3.6); } g.lineStyle(6, 0x2a1404, 1); g.lineBetween(ex - 13, ey - 18 + (d * s > 0 ? 6 : 0) * (hurt ? 1.5 : 1), ex + 13, ey - 18 + (d * s > 0 ? 0 : 6) * (hurt ? 1.5 : 1)); }
      const mw = 30, mh = dazed ? 10 : 9 + Math.abs(Math.sin(n * 2 + t * 4)) * 14; g.fillStyle(0x2a0a04, 1); g.fillEllipse(x + s * 6, by + 25, mw + 12, mh + 6); g.fillStyle(0x8a2414, 1); g.fillEllipse(x + s * 6, by + 28, mw, mh * 0.6); g.fillStyle(0xfff4d8, 1); g.fillRect(x + s * 6 - 13, by + 25 - mh / 2 - 1, 26, 5);
      if (hurt) { g.lineStyle(3, 0x2a1404, 1); g.lineBetween(x - 36, by - 40, x - 22, by - 24); g.lineBetween(x - 22, by - 24, x - 30, by - 10); g.lineBetween(x + 40, by + 12, x + 28, by + 26); }
      g.fillStyle(0x3a1020, 1); g.fillRoundedRect(x - 34, by + 46, 68, 14, 5); g.fillStyle(0xc83048, 1); g.fillRoundedRect(x - 31, by + 48, 62, 9, 4); g.fillStyle(0xffe8a0, 1); g.fillCircle(x, by + 53, 6); // A sash.
      // The hand bell.
      const swing = dazed ? 1.1 : Math.sin(t * (2.4 + near * 9)) * (0.35 + near * 0.5), bx = x + s * 82, bb = by + 6, P = (u: number, w: number) => ({ x: bx + Math.sin(swing) * u + Math.cos(swing) * w, y: bb + Math.cos(swing) * u - Math.sin(swing) * w });
      const quad = (c: number, u1: number, w1: number, u2: number, w2: number) => { const a = P(u1, -w1), b = P(u1, w1), d = P(u2, w2), e = P(u2, -w2); hi.fillStyle(c, 1); hi.fillTriangle(a.x, a.y, b.x, b.y, d.x, d.y); hi.fillTriangle(a.x, a.y, d.x, d.y, e.x, e.y); };
      quad(0x2a1404, -28, 7, 4, 7); quad(0x8a4a20, -25, 4, 4, 4); quad(0x2a1404, 0, 14, 36, 27); quad(0xe0a030, 3, 11, 33, 23); quad(0xffe8a0, 5, -3, 31, -12); const lip = P(35, 0), clap = P(42, Math.sin(t * 13) * 5); hi.fillStyle(0x2a1404, 1); hi.fillCircle(clap.x, clap.y, 6.5); hi.fillStyle(0xc88a30, 1); hi.fillEllipse(lip.x, lip.y, 48, 10);
      for (const [hx, hy] of [[bx, bb - 13], [x - s * 78, by + 20 + step]]) { hi.fillStyle(0x2a1404, 1); hi.fillCircle(hx, hy, 15); hi.fillStyle(0xffffff, 1); hi.fillCircle(hx, hy, 12); }
      if (!dazed) for (let i = 4; i > 0; i--) { air.fillStyle(0xffe08a, 0.03 + near * 0.035); air.fillCircle(x, by, 60 + i * (18 + near * 16)); }
      void STROKES;
    },
  },
};
