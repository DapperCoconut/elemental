import { mixC } from '../../../../isles/art/IsleArt';
import type { HuskRole } from '../../JourneyScript';
import { bolt } from './grid';

/** Where the ball is, for whoever is keeping goal. See `ball`. */
const side = (husk: { x: number; body: unknown }, meX: number): number => { const vx = (husk.body as { velocity?: { x: number } } | null)?.velocity?.x ?? 0; return (Math.abs(vx) > 8 ? vx : meX - husk.x) < 0 ? -1 : 1; };

/** Habits and looks of the isle's own dead. What the reader, the lineman and the Earthed do is in the isle's rule. */
export const ELECTRICITY_DEAD: Record<string, HuskRole> = {
  // Goes to the board and turns you off. Nothing personal.
  reader: {
    paint: ({ g, hi, v, t }, husk) => {
      const { x, y } = husk, s = side(husk, v.me.x);
      g.fillStyle(0x0a0a10, 1); g.fillEllipse(x, y - 19, 50, 12); g.fillStyle(0x2c3040, 1); g.fillEllipse(x, y - 20.5, 45, 8); g.fillStyle(0x0a0a10, 1); g.fillEllipse(x, y - 28, 33, 24); g.fillStyle(0x363c50, 1); g.fillEllipse(x, y - 28, 28, 20); g.fillStyle(0x5a6480, 1); g.fillEllipse(x - 5, y - 32, 10, 6); g.fillStyle(0xb8823c, 1); g.fillRect(x - 14, y - 23, 28, 4); // A bowler.
      g.fillStyle(0x1a1418, 1); g.fillEllipse(x - 6, y + 7, 14, 6); g.fillEllipse(x + 6, y + 7, 14, 6); // And a moustache.
      hi.fillStyle(0x0a0a10, 1); hi.fillRoundedRect(x + s * 22 - 10, y + 1, 20, 24, 3); hi.fillStyle(0x7a3a30, 1); hi.fillRoundedRect(x + s * 22 - 8, y + 3, 16, 20, 2); hi.fillStyle(0xf0e8d0, 1); hi.fillRect(x + s * 22 - 5, y + 6, 10, 12); for (let i = 0; i < 3; i++) { hi.fillStyle(0x4a4a5a, 1); hi.fillRect(x + s * 22 - 4, y + 8 + i * 3.2, 5 + ((i * 3) % 4), 1.3); }
      const w = Math.sin(t * 8 + x * 0.1) * 5; hi.lineStyle(2, 0xf0c050, 1); hi.lineBetween(x - s * 20, y + 8, x - s * 26 + w * 0.3, y - 2 + w); hi.fillStyle(0xe85a4a, 1); hi.fillCircle(x - s * 26 + w * 0.3, y - 2 + w, 2.4); // The pencil never stops.
    },
  },
  // In rubber from head to foot. The fence is nothing to him.
  lineman: {
    paint: ({ g, hi, air, v, t }, husk) => {
      const { x, y } = husk, s = side(husk, v.me.x);
      g.fillStyle(0x14100a, 1); g.fillEllipse(x, y - 13, 52, 40); g.fillStyle(0xd89a28, 1); g.fillEllipse(x, y - 14, 46, 34); g.fillStyle(0xffd060, 1); g.fillEllipse(x - 7, y - 22, 20, 11); g.fillStyle(0x14100a, 1); g.fillEllipse(x, y - 6, 34, 23); // Hood.
      for (const q of [-7, 7]) { const b = 0.7 + 0.3 * Math.sin(t * 7 + q); g.fillStyle(0x9af0ff, 0.25 * b); g.fillCircle(x + q, y - 6, 9); g.fillStyle(0xd8fbff, b); g.fillCircle(x + q, y - 6, 4.6); g.fillStyle(0x0a2030, 1); g.fillCircle(x + q + s, y - 6, 2); }
      g.fillStyle(0x2a1c10, 1); g.fillRect(x - 21, y + 10, 42, 7); for (let i = -2; i <= 2; i++) { g.fillStyle(0xb8b8c0, 1); g.fillRect(x + i * 8 - 1.5, y + 11, 3, 9); }
      for (let i = 0; i < 3; i++) { hi.lineStyle(6, 0x14100a, 1); hi.strokeEllipse(x - s * 19, y + 1 + i * 3, 21, 25); hi.lineStyle(3.4, 0xc87a3c, 1); hi.strokeEllipse(x - s * 19, y + 1 + i * 3, 21, 25); } // A coil over one shoulder.
      const hx = x + s * 27, hy = y + 4 + Math.sin(t * 4) * 3; hi.fillStyle(0x14100a, 1); hi.fillCircle(hx, hy, 8); hi.fillStyle(0xd89a28, 1); hi.fillCircle(hx, hy, 6); bolt(air, { x: hx, y: hy - 4 }, { x: hx + s * 13, y: hy - 17 }, Math.floor(t * 15) + (husk.netId ?? 0), 1.6, 0x7ad8ff, 0.9, 6);
    },
  },
  // They cranked for her until they dropped, and then they did not stop.
  earthed: {
    paint: ({ g, hi, t }, husk) => {
      const { x, y } = husk, n = (husk.netId * 37) % 900 + 100;
      g.fillStyle(0x0e0a0a, 1); g.fillEllipse(x, y - 20, 38, 20); for (let i = -2; i <= 2; i++) { g.fillStyle(i % 2 ? 0xd8d0c0 : 0x5a5868, 1); g.fillEllipse(x + i * 6.6, y - 21, 8, 15 - Math.abs(i) * 2.4); } // Striped cap.
      g.lineStyle(8, 0x1c100a, 1); g.strokeEllipse(x, y + 13, 40, 13); g.lineStyle(4.6, 0xd88848, 1); g.strokeEllipse(x, y + 13, 40, 13); g.fillStyle(0xffd8a0, 1); g.fillCircle(x - 10, y + 17, 2); // A copper collar.
      for (let i = 0; i < 5; i++) { const cx = x - 8 + Math.sin(t * 6 + i * 0.8) * (2 + i), cy = y + 22 + i * 7; g.lineStyle(3.4, 0x120c0a, 1); g.strokeEllipse(cx, cy, 6, 9); g.lineStyle(1.6, 0xa8a0a0, 1); g.strokeEllipse(cx, cy, 6, 9); }
      hi.fillStyle(0xf0e8d0, 1); hi.fillRoundedRect(x + 4, y + 12, 15, 9, 2); for (let i = 0; i < 3; i++) { hi.fillStyle(0x2a2430, 1); hi.fillRect(x + 6 + i * 4, y + 14, 2, 3 + (Math.floor(n / 10 ** i) % 3)); }
      if (Math.sin(t * 2.4 + husk.netId) > 0.1) bolt(hi, { x: x - 18, y: y + 12 }, { x: x + 18, y: y + 12 }, Math.floor(t * 14) + n, 1.3, 0xffb070, 0.8, 7);
    },
  },
  // Clockwork, and undefeated at home.
  keeper: {
    bodiless: true,
    paint: ({ g, hi, v, t }, husk) => {
      const { x, y } = husk, s = side(husk, v.me.x), bob = Math.abs(Math.sin(t * 7)) * 5, reach = 34 + Math.sin(t * 5) * 6;
      g.fillStyle(0x040408, 0.45); g.fillEllipse(x, y + 32, 72, 18);
      for (const q of [-1, 1]) { g.fillStyle(0x140c10, 1); g.fillEllipse(x + q * 14, y + 28 - (q > 0 ? bob : 0), 24, 15); g.fillStyle(0x2c2c3a, 1); g.fillEllipse(x + q * 14, y + 26 - (q > 0 ? bob : 0), 19, 10); }
      const by = y - bob * 0.5; g.fillStyle(0x140c10, 1); g.fillCircle(x, by, 33); g.fillStyle(0xe8d8b8, 1); g.fillCircle(x, by, 30); g.fillStyle(0xfff4dc, 1); g.fillEllipse(x - 9, by - 13, 24, 15);
      g.fillStyle(0xd83a34, 1); g.beginPath(); g.arc(x, by, 30, 0.25, Math.PI - 0.25); g.closePath(); g.fillPath(); g.fillStyle(0xffffff, 1); g.fillRect(x - 5, by + 9, 3, 13); g.fillRect(x - 1, by + 9, 6, 3); g.fillRect(x + 3, by + 9, 3, 13); g.fillRect(x - 1, by + 19, 6, 3); // Number 0: nothing gets in.
      g.fillStyle(0x140c10, 1); g.fillEllipse(x, by - 24, 52, 20); g.fillStyle(0x2a5ac0, 1); g.fillEllipse(x, by - 26, 46, 15); g.fillStyle(0x140c10, 1); g.fillEllipse(x + s * 22, by - 20, 26, 9); g.fillStyle(0x3a72e0, 1); g.fillEllipse(x + s * 22, by - 21, 22, 6);
      for (const q of [-10, 10]) { g.fillStyle(0x140c10, 1); g.fillCircle(x + q, by - 5, 8.5); g.fillStyle(0xffffff, 1); g.fillCircle(x + q, by - 5, 7); g.fillStyle(0x201018, 1); g.fillCircle(x + q + s * 2.4, by - 4, 3.4); g.lineStyle(3, 0x4a2a1c, 1); g.lineBetween(x + q - 7, by - 16 + (q < 0 ? 0 : 4), x + q + 7, by - 12 - (q < 0 ? 0 : 4)); }
      g.fillStyle(0xe87a6a, 0.8); g.fillCircle(x - 18, by + 5, 4); g.fillCircle(x + 18, by + 5, 4);
      for (const q of [-1, 1]) { const gx = x + q * (reach + 6), gy = by - 8 + Math.sin(t * 5 + q) * 8; hi.fillStyle(0x140c10, 1); hi.fillCircle(gx, gy, 15); hi.fillStyle(0xf8f8f0, 1); hi.fillCircle(gx, gy, 12.5); for (let i = -1; i <= 1; i++) { hi.lineStyle(2, 0xb8b0a8, 1); hi.lineBetween(gx + i * 5, gy - 9, gx + i * 4, gy - 1); } }
      const k = t * 2.6; g.lineStyle(6, 0x140c10, 1); g.lineBetween(x - s * 30, by, x - s * 44, by); g.lineStyle(3, 0xe0b050, 1); g.lineBetween(x - s * 30, by, x - s * 44, by); for (const q of [-1, 1]) { g.fillStyle(0x140c10, 1); g.fillEllipse(x - s * 46, by + q * 9 * Math.cos(k), 12, 15 * Math.abs(Math.cos(k)) + 5); g.fillStyle(0xe0b050, 1); g.fillEllipse(x - s * 46, by + q * 9 * Math.cos(k), 8, 11 * Math.abs(Math.cos(k)) + 3); } // Still wound.
    },
  },
  // Runs off the same board as you. See `foreman` for what that means.
  foreman: {
    bodiless: true,
    tick: (h, husk, m) => {
      const v = h.v, plugged = v[1] >= 0, stunned = v[2] > 0;
      v[0] = Math.max(0.001, husk.hp / husk.maxHp);
      husk.incomingDamageMultiplier = plugged ? 0.25 : stunned ? 1.7 : 1.3;
      if (!plugged) { m.next = Math.max(m.next ?? 0, h.age + 1.3); return; }
      m.next ??= h.age + 3;
      if (h.age < m.next) return;
      const p = h.prey(husk); if (!p) return;
      const wild = v[0] < 0.5; m.turn = (m.turn ?? 0) + 1;
      if (m.turn % 3 === 0) { // The hammer: everything near him.
        m.next = h.age + (wild ? 3.4 : 4.4); h.sfx('electric-charge', 0.9); h.aoe(husk, husk.x, husk.y, 125, 44, 0xffc85a, 1050);
        if (wild) for (let i = 0; i < 6; i++) h.aoe(husk, husk.x + Math.cos(i * 1.047) * 200, husk.y + Math.sin(i * 1.047) * 165, 46, 30, 0xffc85a, 1500);
      } else { // The whip.
        m.next = h.age + (wild ? 2.7 : 3.4); h.sfx('whip', 0.8);
        const a = Math.atan2(p.y - husk.y, p.x - husk.x); for (const o of wild ? [-0.3, 0.3] : [0]) for (let i = 1; i <= 4; i++) h.aoe(husk, husk.x + Math.cos(a + o) * i * 78, husk.y + Math.sin(a + o) * i * 78, 44, 32, 0x7ad8ff, 700 + i * 130);
      }
    },
    paint: ({ g, hi, air, v, t }, husk) => {
      const { x, y } = husk, s = side(husk, v.me.x), plugged = (v.v[1] ?? -1) >= 0, stunned = (v.v[2] ?? 0) > 0, hot = plugged ? 1 : 0, sag = stunned ? 10 : 0, by = y + sag + Math.sin(t * (plugged ? 6 : 2)) * 2;
      const skin = plugged ? 0x9a7448 : 0x5a4c48, dark = 0x140c0c, hurt = husk.hp < husk.maxHp * 0.5;
      g.fillStyle(0x040408, 0.5); g.fillEllipse(x, y + 58, 150, 36);
      for (const q of [-1, 1]) { const st = stunned ? 0 : Math.max(0, Math.sin(t * 5 + q)) * 8; g.fillStyle(dark, 1); g.fillEllipse(x + q * 28, y + 52 - st, 46, 28); g.fillStyle(0x3a3440, 1); g.fillEllipse(x + q * 28, y + 49 - st, 38, 20); g.fillStyle(0x6a6474, 1); g.fillEllipse(x + q * 28 - 5, y + 45 - st, 14, 6); }
      g.fillStyle(dark, 1); g.fillCircle(x, by, 57); g.fillStyle(skin, 1); g.fillCircle(x, by, 53); g.fillStyle(mixC(skin, 0xffffff, 0.22), 1); g.fillEllipse(x - 14, by - 26, 46, 26);
      // A rubber apron, a tie, and a meter where the rest of him was.
      g.fillStyle(dark, 1); g.beginPath(); g.arc(x, by, 53, 0.12, Math.PI - 0.12); g.closePath(); g.fillPath(); g.fillStyle(0x2c4a50, 1); g.beginPath(); g.arc(x, by, 49, 0.18, Math.PI - 0.18); g.closePath(); g.fillPath(); g.lineStyle(4, 0xb8823c, 1); g.lineBetween(x - 46, by + 9, x + 46, by + 9);
      g.fillStyle(dark, 1); g.fillCircle(x, by + 27, 21); g.fillStyle(0xb8823c, 1); g.fillCircle(x, by + 27, 19); g.fillStyle(0xf4ecd4, 1); g.fillCircle(x, by + 27, 15.5); for (let i = 0; i < 7; i++) { const a = Math.PI * (1.1 + i * 0.133); g.lineStyle(1.6, i > 4 ? 0xd03a2a : 0x2a2430, 1); g.lineBetween(x + Math.cos(a) * 11, by + 31 + Math.sin(a) * 11, x + Math.cos(a) * 14, by + 31 + Math.sin(a) * 14); } const na = Math.PI * (plugged ? 1.78 + Math.sin(t * 23) * 0.06 : 1.13); g.lineStyle(2.4, 0xd03a2a, 1); g.lineBetween(x, by + 32, x + Math.cos(na) * 13, by + 32 + Math.sin(na) * 13);
      for (const q of [-17, 17]) { g.fillStyle(dark, 1); g.fillCircle(x + q, by - 11, 14); g.fillStyle(plugged ? 0xfff2b0 : 0xb8b0b0, 1); g.fillCircle(x + q, by - 11, 11.5); if (stunned) { g.lineStyle(3, dark, 1); for (const k of [-1, 1]) g.lineBetween(x + q - 5, by - 11 - 5 * k, x + q + 5, by - 11 + 5 * k); } else { const a = Math.atan2(v.me.y - y, v.me.x - x); g.fillStyle(0x1a0a08, 1); g.fillCircle(x + q + Math.cos(a) * 4, by - 11 + Math.sin(a) * 4, 5); } g.lineStyle(5, 0x2a1810, 1); g.lineBetween(x + q - 11, by - 26 - Math.sign(q) * 5, x + q + 11, by - 26 + Math.sign(q) * 5); }
      g.fillStyle(0x2a1810, 1); g.fillEllipse(x - 13, by + 4, 30, 11); g.fillEllipse(x + 13, by + 4, 30, 11);
      // Hard hat with a lamp.
      g.fillStyle(dark, 1); g.fillEllipse(x, by - 43, 98, 22); g.fillStyle(0xe8a82a, 1); g.fillEllipse(x, by - 45, 90, 15); g.fillStyle(dark, 1); g.fillEllipse(x, by - 56, 70, 40); g.fillStyle(0xe8a82a, 1); g.fillEllipse(x, by - 56, 63, 34); g.fillStyle(0xffdc7a, 1); g.fillEllipse(x - 12, by - 63, 24, 11); g.fillStyle(0xb87818, 1); g.fillRect(x - 4, by - 73, 8, 26); if (hurt) { g.lineStyle(3, 0x4a2a10, 1); g.beginPath(); g.moveTo(x + 14, by - 70); g.lineTo(x + 20, by - 60); g.lineTo(x + 13, by - 54); g.lineTo(x + 22, by - 45); g.strokePath(); }
      g.fillStyle(dark, 1); g.fillCircle(x + s * 24, by - 53, 9); g.fillStyle(plugged ? 0xffffff : 0x4a4650, 1); g.fillCircle(x + s * 24, by - 53, 6); if (plugged) { air.fillStyle(0xfff0b0, 0.18); air.fillTriangle(x + s * 24, by - 53, x + s * 210, by - 96, x + s * 210, by + 20); }
      // One fist, one whip of cable.
      const hx = x + s * 66, hy = by + 10 + Math.sin(t * 4) * 5; for (const [px, py] of [[hx, hy], [x - s * 64, by + 16 - Math.sin(t * 4) * 5]]) { hi.fillStyle(dark, 1); hi.fillCircle(px, py, 18); hi.fillStyle(0x4a3a34, 1); hi.fillCircle(px, py, 15); hi.fillStyle(0x7a6458, 1); hi.fillCircle(px - 4, py - 5, 5); }
      for (const [w, c] of [[9, dark], [5, 0xc87a3c], [1.6, 0xffc890]] as const) { hi.lineStyle(w, c, 1); hi.beginPath(); hi.moveTo(hx, hy); for (let i = 1; i < 10; i++) hi.lineTo(hx + s * i * 8, hy + (stunned ? i * i * 0.5 : Math.sin(t * 6 - i * 0.7) * i * 2.6)); hi.strokePath(); }
      if (hot) { for (let i = 0; i < 4; i++) { const a = t * 1.3 + i * 1.57, b = a + 0.9; bolt(air, { x: x + Math.cos(a) * 58, y: by + Math.sin(a) * 56 }, { x: x + Math.cos(b) * 60, y: by + Math.sin(b) * 58 }, Math.floor(t * 18) + i * 5, 2, 0xffd880, 0.9, 9); } }
      if (stunned) for (let i = 0; i < 4; i++) { const u = (t * 0.6 + i / 4) % 1; hi.fillStyle(0x4a4650, 0.55 * (1 - u)); hi.fillCircle(x + Math.sin(i * 5 + t) * 26, by - 60 - u * 60, 8 + u * 16); }
    },
  },
};
