import { mixC } from '../../../../isles/art/IsleArt';
import type { HuskRole } from '../../JourneyScript';
import { inWater } from './tide';

/** Habits and looks of the isle's own dead. */
export const WATER_DEAD: Record<string, HuskRole> = {
  // A salvage suit with somebody still in it. The sea keeps him going: he mends in the water.
  diver: {
    tick: (h, husk) => { if (inWater(h, husk.x, husk.y)) husk.hp = Math.min(husk.maxHp, husk.hp + husk.maxHp * 0.05 * h.dt); },
    paint: ({ g, air, v, t }, husk) => {
      const { x, y } = husk, r = 27, wet = inWater(v, x, y);
      g.fillStyle(0x241608, 1); g.fillCircle(x, y - 6, r + 3);
      g.fillStyle(0xb07a34, 1); g.fillCircle(x, y - 6, r); g.fillStyle(0xd8a450, 1); g.fillEllipse(x - 5, y - 15, 32, 22); g.fillStyle(0xf4d090, 0.7); g.fillEllipse(x - 10, y - 21, 13, 7);
      g.fillStyle(0x6a4418, 1); g.fillRoundedRect(x - 24, y + 14, 48, 10, 4); for (let i = -2; i <= 2; i++) { g.fillStyle(0xf0cc80, 1); g.fillCircle(x + i * 10, y + 19, 2.4); }
      for (const [dx, q] of [[-15, 6], [15, 6], [0, 12]] as const) { // Three ports. Something looks out of the middle one.
        g.fillStyle(0x4a2e10, 1); g.fillCircle(x + dx, y - 6, q + 3.5); g.fillStyle(0x0c2a30, 1); g.fillCircle(x + dx, y - 6, q);
        g.fillStyle(0x3a8a80, 0.6); g.fillEllipse(x + dx, y - 6 + q * 0.4, q * 1.7, q);
      }
      g.fillStyle(0xd8ffc8, 1); g.fillCircle(x - 4.5, y - 7, 3.6); g.fillCircle(x + 4.5, y - 7, 3.6); g.fillStyle(0x0a1a10, 1); g.fillCircle(x - 4 + Math.sin(t) * 1, y - 7, 1.7); g.fillCircle(x + 5 + Math.sin(t) * 1, y - 7, 1.7);
      g.lineStyle(5, 0x1a1410, 1); g.beginPath(); g.moveTo(x + 14, y - 28); for (let i = 1; i < 9; i++) g.lineTo(x + 14 + i * 6, y - 28 - Math.sin(i * 0.5) * 14 + Math.sin(t * 3 + i) * 4); g.strokePath(); // A hose to nowhere.
      if (wet) for (let i = 0; i < 3; i++) { const u = (t * 0.9 + i / 3) % 1; air.lineStyle(2, 0xc8f4ff, 1 - u); air.strokeCircle(x + Math.sin(i * 9 + t) * 12, y - 26 - u * 34, 3 + u * 3); }
    },
  },
  // It lit lamps on the rocks for a living.
  wrecker: {
    paint: ({ g, air, t }, husk) => {
      const { x, y } = husk;
      g.fillStyle(0x101820, 1); g.fillEllipse(x, y - 20, 54, 14); g.fillStyle(0x2c4454, 1); g.fillEllipse(x, y - 22, 48, 10); g.fillStyle(0x3a5a6c, 1); g.fillEllipse(x, y - 28, 30, 18); g.fillStyle(0x182830, 1); g.fillRect(x - 15, y - 25, 30, 4); // Sou'wester.
      const lx = x + 26, ly = y + 2 + Math.sin(t * 3 + x) * 3;
      g.lineStyle(3, 0x2a1c10, 1); g.lineBetween(x + 14, y + 6, lx, ly - 12); g.fillStyle(0x1a1410, 1); g.fillRoundedRect(lx - 7, ly - 11, 14, 19, 3); g.fillStyle(0xa8ff5a, 1); g.fillRoundedRect(lx - 4.5, ly - 7, 9, 12, 2);
      air.fillStyle(0xa8ff5a, 0.12 + 0.04 * Math.sin(t * 11)); air.fillCircle(lx, ly, 28);
    },
  },
  // Eats what glows. See `lanternjaw` for what beats it.
  jaw: {
    bodiless: true,
    tick: (h, husk, m) => {
      const pinned = (h.v[7] ?? 0) > 0;
      husk.incomingDamageMultiplier = pinned ? 1.7 : 0.42;
      h.v[0] = Math.max(0.001, husk.hp / husk.maxHp);
      if (pinned) { m.next = Math.max(m.next ?? 0, h.age + 1.6); return; }
      m.next ??= h.age + 4;
      if (h.age < m.next) return;
      const p = h.prey(husk);
      if (!p) return;
      m.turn = (m.turn ?? 0) + 1;
      if (m.turn % 3 === 0) { // Breathes in.
        m.next = h.age + 5.5; h.fx('inhale', husk.x, husk.y); h.sfx('gust', 0.8);
        for (const q of h.people) { const d = Math.hypot(q.x - husk.x, q.y - husk.y) || 1; if (d < 380) h.shove(q.id, ((husk.x - q.x) / d) * 520, ((husk.y - q.y) / d) * 520); }
        h.aoe(husk, husk.x, husk.y, 105, 46, 0x5affd8, 1000);
      } else { // Three bites in a line, after whoever is nearest.
        m.next = h.age + 3.6;
        const a = Math.atan2(p.y - husk.y, p.x - husk.x);
        for (let i = 1; i <= 3; i++) h.aoe(husk, husk.x + Math.cos(a) * i * 95, husk.y + Math.sin(a) * i * 95, 56, 38, 0x5affd8, 620 + i * 190);
      }
    },
    paint: ({ g, air, v, t }, husk) => {
      const { x, y } = husk, b = husk.body as { velocity?: { x: number; y: number } } | null, s = (b?.velocity?.x ?? v.me.x - x) < 0 ? -1 : 1, pinned = (v.v[7] ?? 0) > 0, gape = pinned ? 0.25 : 0.55 + 0.35 * Math.sin(t * 3.2);
      g.fillStyle(0x04080a, 0.45); g.fillEllipse(x, y + 54, 170, 40);
      const hide = husk.hp < husk.maxHp * 0.35 ? 0x5a4a5a : 0x24505c, dark = mixC(hide, 0x000000, 0.5);
      for (let i = 0; i < 3; i++) { const w = Math.sin(t * 5 - i) * 8; g.fillStyle(mixC(dark, hide, i / 3), 1); g.fillTriangle(x - s * (56 + i * 6), y - 26 + i * 18, x - s * (112 + i * 4), y - 40 + i * 30 + w, x - s * (58), y + 10 + i * 10); }
      g.fillStyle(0x08171c, 1); g.fillEllipse(x, y, 142, 116); g.fillStyle(hide, 1); g.fillEllipse(x, y - 2, 134, 108); g.fillStyle(mixC(hide, 0xffffff, 0.16), 1); g.fillEllipse(x - s * 12, y - 24, 90, 46);
      for (let i = 0; i < 12; i++) { g.fillStyle(dark, 0.7); g.fillCircle(x - s * 40 + ((i * 29) % 74), y - 34 + ((i * 17) % 50), 3 + (i % 3) * 2); }
      for (let i = -2; i <= 2; i++) { g.fillStyle(0x1a3a44, 1); g.fillTriangle(x + i * 20 - 9, y - 48 + Math.abs(i) * 6, x + i * 20 + 9, y - 48 + Math.abs(i) * 6, x + i * 20 - s * 10, y - 76 + Math.abs(i) * 8); }
      // The mouth takes up most of it.
      const mx = x + s * 22, my = y + 18, mh = 54 * gape;
      g.fillStyle(0x040a0c, 1); g.fillEllipse(mx, my, 104, 28 + mh); g.fillStyle(0x5a1a2c, 1); g.fillEllipse(mx, my + 5, 84, 14 + mh * 0.7); g.fillStyle(0x0a0406, 1); g.fillEllipse(mx, my + 2, 60, 6 + mh * 0.5);
      for (let i = 0; i < 9; i++) { const u = (i - 4) / 4.4, tx = mx + u * 47, e = Math.sqrt(Math.max(0, 1 - u * u)), top = my - (14 + mh / 2) * e, bot = my + (14 + mh / 2) * e, l = 14 + (i % 3) * 6; g.fillStyle(0xf0ead0, 1); g.fillTriangle(tx - 5, top, tx + 5, top, tx + s, top + l); g.fillTriangle(tx - 5, bot, tx + 5, bot, tx - s, bot - l * 0.9); }
      for (const [dx, dy, q] of [[34, -26, 13], [-2, -30, 11]] as const) { g.fillStyle(0x08171c, 1); g.fillCircle(x + s * dx, y + dy, q + 3); g.fillStyle(pinned ? 0xf0f0f0 : 0xf4f0b0, 1); g.fillCircle(x + s * dx, y + dy, q); const a = Math.atan2(v.me.y - y, v.me.x - x); g.fillStyle(0x0a0a0a, 1); if (pinned) { g.lineStyle(3, 0x0a0a0a, 1); for (const k of [-1, 1]) g.lineBetween(x + s * dx - 5, y + dy - 5 * k, x + s * dx + 5, y + dy + 5 * k); } else g.fillCircle(x + s * dx + Math.cos(a) * 4, y + dy + Math.sin(a) * 4, 5); }
      // Its lamp.
      const lx = x + s * (74 + Math.sin(t * 1.4) * 6), ly = y - 62 + Math.sin(t * 2.1) * 8;
      g.lineStyle(7, 0x08171c, 1); g.beginPath(); g.moveTo(x + s * 14, y - 50); g.lineTo(x + s * 40, y - 92); g.lineTo(lx, ly); g.strokePath(); g.lineStyle(4, hide, 1); g.beginPath(); g.moveTo(x + s * 14, y - 50); g.lineTo(x + s * 40, y - 92); g.lineTo(lx, ly); g.strokePath();
      for (let i = 4; i > 0; i--) { air.fillStyle(0x7affd8, 0.07); air.fillCircle(lx, ly, i * 17); } air.fillStyle(0xe8fff4, 1); air.fillCircle(lx, ly, 9); air.fillStyle(0x7affd8, 1); air.fillCircle(lx, ly + 1, 6);
    },
  },
};
