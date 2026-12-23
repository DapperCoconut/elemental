import { mixC, stroke } from '../../../../isles/art/IsleArt';
import type { HuskRole } from '../../JourneyScript';
import { kiteBody } from './storm';
import { callGust, gustAngle, gustAt, gustK } from './wind';

/** Habits and looks of the isle's own dead. */
export const AIR_DEAD: Record<string, HuskRole> = {
  // The breath-tax was due on the first. He is still going round for it.
  collector: {
    tick: (h, husk, m) => {
      m.next ??= h.age + 3 + h.rnd() * 3;
      if (h.age < m.next) return;
      const p = h.prey(husk);
      if (!p || Math.hypot(p.x - husk.x, p.y - husk.y) > 185) { m.next = h.age + 0.6; return; }
      m.next = h.age + 6.5; h.sfx('fear-breath', 0.35); // One deep breath, and it is yours.
      for (const q of h.people) { const d = Math.hypot(q.x - husk.x, q.y - husk.y) || 1; if (d < 185) h.shove(q.id, ((husk.x - q.x) / d) * 330, ((husk.y - q.y) / d) * 330); }
      h.aoe(husk, husk.x, husk.y, 74, 20, 0xa8d8ff, 850);
    },
    paint: ({ g, hi, air, t }, husk) => {
      const { x, y } = husk;
      hi.fillStyle(0x10142a, 1); hi.fillEllipse(x, y - 19, 58, 15); hi.fillRoundedRect(x - 18, y - 41, 36, 24, 6); hi.fillStyle(0x3a4a8a, 1); hi.fillEllipse(x, y - 20, 51, 10); hi.fillRoundedRect(x - 15, y - 38, 30, 19, 5); hi.fillStyle(0xe8b84a, 1); hi.fillRect(x - 15, y - 25, 30, 5); hi.fillStyle(0xfff0b8, 1); hi.fillCircle(x, y - 29, 4.5); // A cap with a badge on it.
      hi.fillStyle(0x10142a, 1); hi.fillCircle(x, y + 9, 13); hi.fillStyle(0xb8842c, 1); hi.fillCircle(x, y + 9, 11); hi.fillStyle(0xfff8e0, 1); hi.fillCircle(x, y + 9, 8); const a = -2.4 + ((t * 0.35 + x * 0.01) % 1) * 4.6; hi.lineStyle(2.4, 0xc83a2a, 1); hi.lineBetween(x, y + 9, x + Math.cos(a) * 7, y + 9 + Math.sin(a) * 7);
      for (const s of [-1, 1]) { const bx = x + s * 27, by = y + 8 + Math.sin(t * 4 + s) * 2; g.fillStyle(0x10142a, 1); g.fillRoundedRect(bx - 8, by - 12, 16, 25, 6); g.fillStyle(0xc8ecff, 1); g.fillRoundedRect(bx - 5.5, by - 9, 11, 20, 4); g.fillStyle([0xff8a7a, 0x7ac8ff][s > 0 ? 1 : 0], 0.9); g.fillRoundedRect(bx - 5.5, by + Math.sin(t * 3 + s) * 2, 11, 10, 4); g.fillStyle(0xa8703a, 1); g.fillRect(bx - 4, by - 16, 8, 6); }
      stroke(hi, [{ x: x + 10, y: y + 9 }, { x: x + 22, y: y + 22 }, { x: x + 36, y: y + 12 }, { x: x + 40, y: y - 6 + Math.sin(t * 3) * 3 }], 6, 0x10142a); stroke(hi, [{ x: x + 10, y: y + 9 }, { x: x + 22, y: y + 22 }, { x: x + 36, y: y + 12 }, { x: x + 40, y: y - 6 + Math.sin(t * 3) * 3 }], 3, 0xc89a5a); for (let i = 0; i < 2; i++) { const u = (t * 0.8 + i / 2) % 1; air.fillStyle(0xd8f0ff, 0.5 * u); air.fillCircle(x + 40 + (1 - u) * 26, y - 10 - (1 - u) * 12, 4 * u); }
    },
  },
  // Got tangled up in somebody's kite when the wind dropped. It has not put them down since.
  kite: {
    paint: ({ g, air, v, t }, husk) => {
      const { x, y } = husk, k = gustK(v), a = gustAngle(v), kx = x + Math.cos(a) * (14 + 40 * k) + Math.sin(t * 1.7 + x * 0.02) * 8, ky = y - 78 + Math.sin(a) * 16 * k + Math.sin(t * 2.3 + y * 0.02) * 6;
      for (const s of [-1, 1]) stroke(air, [{ x: x + s * 14, y: y - 12 }, { x: (x + kx) / 2 + s * 5, y: (y + ky) / 2 }, { x: kx, y: ky + 8 }], 2.4, 0xf0e4c4, 0.95);
      kiteBody(air, kx, ky, 0.62, t + x, [[0xd86a8a, 0xf4e0c0, 0x7a5ab8, 0xf0b84a], [0x4a9ac8, 0xf4f0e0, 0xd84a4a, 0x5ab88a]][Math.floor(Math.abs(husk.maxHp * 7)) % 2]);
      g.lineStyle(4, 0x2a1a20, 1); g.strokeEllipse(x, y + 2, 47, 17); g.lineStyle(2, 0xf0e4c4, 1); g.strokeEllipse(x, y + 2, 47, 17); // The line, round and round them.
      if (k > 0.3) for (let i = 0; i < 3; i++) { air.lineStyle(3, 0xffffff, 0.5 * k); air.lineBetween(x - Math.cos(a) * (26 + i * 12), y + (i - 1) * 11 - Math.sin(a) * 26, x - Math.cos(a) * (56 + i * 12), y + (i - 1) * 11 - Math.sin(a) * 56); }
    },
  },
  // Gravity court. They issued him lead boots so the wind would not have him. Nothing else will either.
  boots: {
    tick: (h, husk) => { const w = gustAt(h, husk.x, husk.y), b = husk.body as { position?: { x: number; y: number } } | null; if (w && b?.position) { husk.x -= w.x * h.dt * 0.92; husk.y -= w.y * h.dt * 0.92; } },
    paint: ({ g, hi, t }, husk) => {
      const { x, y } = husk, st = Math.sin(t * 4 + x * 0.05);
      for (const s of [-1, 1]) { const by = y + 27 - Math.max(0, s * st) * 7; g.fillStyle(0x0c0e14, 0.4); g.fillEllipse(x + s * 15, y + 36, 32, 11); g.fillStyle(0x0c0e14, 1); g.fillRoundedRect(x + s * 15 - 16, by - 13, 32, 24, 9); g.fillStyle(0x6a7688, 1); g.fillRoundedRect(x + s * 15 - 13, by - 10, 26, 18, 7); g.fillStyle(0xa8b4c4, 1); g.fillEllipse(x + s * 15 - 3, by - 6, 15, 6); g.fillStyle(0x3a4250, 1); g.fillRect(x + s * 15 - 13, by + 3, 26, 5); g.fillStyle(0xe8d8a0, 1); g.fillCircle(x + s * 15 - 6, by - 1, 2); g.fillCircle(x + s * 15 + 6, by - 1, 2); }
      hi.fillStyle(0x0c0e14, 1); hi.slice(x, y - 12, 26, Math.PI, 0); hi.fillPath(); hi.fillStyle(0x7a8698, 1); hi.slice(x, y - 13, 22, Math.PI, 0); hi.fillPath(); hi.fillStyle(0xb8c4d4, 1); hi.fillEllipse(x - 7, y - 26, 16, 8); hi.fillStyle(0x0c0e14, 1); hi.fillRoundedRect(x - 28, y - 16, 56, 7, 3); hi.fillStyle(0xc89a4a, 1); hi.fillRoundedRect(x - 26, y - 15, 52, 4, 2);
      hi.lineStyle(5, 0x0c0e14, 1); hi.lineBetween(x, y - 34, x, y - 44); hi.fillStyle(0x0c0e14, 1); hi.fillCircle(x, y - 48, 9); hi.fillStyle(0x9a86c8, 1); hi.fillCircle(x, y - 48, 6.5); hi.fillStyle(0xffffff, 0.8); hi.fillCircle(x - 2, y - 50, 2); // A plumb-bob, pointing the wrong way.
    },
  },
  // Kept the wind-doors for thirty years. Now he is what they were keeping out. See `squall` for what beats him.
  warden: {
    bodiless: true,
    tick: (h, husk, m) => {
      const down = (h.v[1] ?? 0) > 0, on = h.v.slice(2, 6).some((n) => n > 0);
      husk.incomingDamageMultiplier = (down ? 1.8 : 0.36) * (h.party === 1 ? 0.55 : 1);
      if (down) { m.next = Math.max(m.next ?? 0, h.age + 1.8); return; }
      m.next ??= h.age + 3.5; if (h.age < m.next) return;
      const p = h.prey(husk); if (!p) return;
      m.turn = (m.turn ?? 0) + 1; const wild = husk.hp < husk.maxHp * 0.5, rest = (on ? 1.5 : 1) * (wild ? 0.85 : 1);
      if (wild && !m.wild) { m.wild = 1; h.sfx('boss-phase', 0.9); h.say('He has let the doors go! Watch the streamers, he is calling the wind himself!'); h.summon('jrn-air-kite'); h.summon('jrn-air-kite'); m.turn = 3; }
      if (m.turn % 4 === 3) { // He calls it down, towards the nearest edge.
        m.next = h.age + 4.4 * rest; const dirs = [0, Math.PI / 2, -Math.PI / 4], a = dirs[Math.floor(h.rnd() * dirs.length)]; callGust(h, a); h.fx('call', husk.x, husk.y); h.sfx('tornado', 0.7);
        if (wild) for (let i = 0; i < 6; i++) h.aoe(husk, husk.x + Math.cos(i * 1.047) * 165, husk.y + Math.sin(i * 1.047) * 130, 46, 30, 0xb8e4ff, 1300);
      } else if (m.turn % 2 === 0) { // A ring of it, going round him. Close in is the calm bit.
        m.next = h.age + 4 * rest; h.sfx('tornado', 0.4); const n = 9; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + m.turn; h.aoe(husk, husk.x + Math.cos(a) * 150, husk.y + Math.sin(a) * 150, 50, 30, 0xb8e4ff, 800 + i * 95); }
      } else { // A gale, down a lane.
        m.next = h.age + 3.5 * rest; const a = Math.atan2(p.y - husk.y, p.x - husk.x); h.sfx('gust', 0.6); for (let i = 1; i <= 5; i++) h.aoe(husk, husk.x + Math.cos(a) * i * 88, husk.y + Math.sin(a) * i * 88, 50, 34, 0xe8f6ff, 720 + i * 120);
      }
    },
    paint: ({ g, hi, air, v, t }, husk) => {
      const down = (v.v[1] ?? 0) > 0, { x } = husk, wild = husk.hp < husk.maxHp * 0.5, up = down ? 0 : 30 + Math.sin(t * 2.6) * 7, y = husk.y - up, c = wild ? 0x5a4a8a : 0x4a6a9a, dark = mixC(c, 0x000000, 0.55), l = mixC(c, 0xffffff, 0.4), look = Math.atan2(v.me.y - y, v.me.x - x);
      g.fillStyle(0x080a10, 0.42); g.fillEllipse(x, husk.y + 48, down ? 158 : 118, down ? 40 : 30);
      if (!down) for (let i = 0; i < 6; i++) { // What he stands on: weather.
        const q = i / 5, w = 128 - q * 88, yy = husk.y + 46 - (1 - q) * 74, a = t * (7 + i) + i; g.fillStyle(0x1a2438, 0.55); g.fillEllipse(x + Math.sin(t * 3 + i) * 5, yy, w + 8, 25 - q * 9); g.fillStyle(mixC(0xb8d8f0, 0xffffff, q), 0.75); g.fillEllipse(x + Math.sin(t * 3 + i) * 5, yy - 2, w, 20 - q * 8); g.fillStyle(0x6a8aa8, 0.8); g.fillEllipse(x + Math.sin(t * 3 + i) * 5 + Math.cos(a) * w * 0.36, yy + Math.sin(a) * 4, 20 - q * 8, 6);
      }
      // A coat with thirty years of toggles, and the tails of it all going the same way.
      for (let i = 0; i < 5; i++) { const a = down ? 0.5 + i * 0.55 : gustAngle(v) + Math.PI * 0.08 * (i - 2), s = Math.sin(t * 9 + i) * 9; stroke(g, [{ x: x + (i - 2) * 16, y: y + 34 }, { x: x + (i - 2) * 20 + Math.cos(a) * 26, y: y + 52 + s * 0.4 }, { x: x + (i - 2) * 22 + Math.cos(a) * 56, y: y + 58 + s }], 19, 0x0c1020); stroke(g, [{ x: x + (i - 2) * 16, y: y + 34 }, { x: x + (i - 2) * 20 + Math.cos(a) * 26, y: y + 52 + s * 0.4 }, { x: x + (i - 2) * 22 + Math.cos(a) * 56, y: y + 58 + s }], 13, i % 2 ? c : mixC(c, 0x000000, 0.25)); }
      g.fillStyle(0x0c1020, 1); g.fillCircle(x, y, 57); g.fillStyle(c, 1); g.fillCircle(x, y, 53); g.fillStyle(l, 0.45); g.fillEllipse(x - 14, y - 22, 62, 38); g.fillStyle(dark, 0.6); g.fillEllipse(x, y + 32, 82, 34);
      for (let i = 0; i < 3; i++) { g.fillStyle(0x0c1020, 1); g.fillRoundedRect(x - 15, y + 15 + i * 13, 30, 9, 4); g.fillStyle(0xe8d8a8, 1); g.fillRoundedRect(x - 12, y + 17 + i * 13, 24, 5, 3); }
      for (const s of [-1, 1]) { const a = down ? 0.6 * s : Math.sin(t * 5 + s) * 0.35, hx = x + s * 70, hy = y + (down ? 30 : 4) + a * 26; g.fillStyle(0x0c1020, 1); g.fillCircle(hx, hy, 18); g.fillStyle(l, 1); g.fillCircle(hx, hy, 14.5); g.fillStyle(0xffffff, 0.5); g.fillEllipse(hx - 4, hy - 5, 10, 6); }
      // The key to the wind-doors, still.
      for (const [w, q] of [[9, 0x0c1020], [5, 0xffd45a]] as const) { g.lineStyle(w, q, 1); g.strokeCircle(x + 78, y + (down ? 42 : 16), 9); g.lineBetween(x + 78, y + (down ? 51 : 25), x + 78, y + (down ? 78 : 52)); g.lineBetween(x + 78, y + (down ? 76 : 50), x + 88, y + (down ? 76 : 50)); }
      for (const s of [-1, 1]) { hi.fillStyle(0x0c1020, 1); hi.fillCircle(x + s * 19, y - 8, 16); hi.fillStyle(down ? 0xf0f0f0 : wild ? 0xffe0a0 : 0xf4fbff, 1); hi.fillCircle(x + s * 19, y - 8, 13); if (down) { hi.lineStyle(3.4, 0x0c1020, 1); hi.beginPath(); for (let i = 0; i < 12; i++) hi.lineTo(x + s * 19 + Math.cos(i * 0.9 + t * 6) * i * 0.85, y - 8 + Math.sin(i * 0.9 + t * 6) * i * 0.85); hi.strokePath(); } else { hi.fillStyle(0x0c1020, 1); hi.fillCircle(x + s * 19 + Math.cos(look) * 5, y - 8 + Math.sin(look) * 5, 6); hi.fillStyle(0xffffff, 1); hi.fillCircle(x + s * 19 + Math.cos(look) * 5 - 2, y - 10 + Math.sin(look) * 5, 2); hi.lineStyle(6, 0x0c1020, 1); hi.lineBetween(x + s * 7, y - 20, x + s * 33, y - 28); } }
      // A moustache the wind has had for years.
      for (const s of [-1, 1]) { const w = Math.sin(t * 6 + s) * 4; stroke(hi, [{ x, y: y + 8 }, { x: x + s * 20, y: y + 12 }, { x: x + s * 38, y: y + 6 + w }, { x: x + s * 52, y: y - 4 + w }], 13, 0x0c1020); stroke(hi, [{ x, y: y + 8 }, { x: x + s * 20, y: y + 12 }, { x: x + s * 38, y: y + 6 + w }, { x: x + s * 52, y: y - 4 + w }], 8, 0xf0f4fa); }
      hi.fillStyle(0x0c1020, 1); hi.fillEllipse(x, y - 40, 104, 25); hi.fillRoundedRect(x - 36, y - 74, 72, 38, 12); hi.fillStyle(dark, 1); hi.fillEllipse(x, y - 42, 96, 18); hi.fillRoundedRect(x - 32, y - 70, 64, 31, 10); hi.fillStyle(0xe8b84a, 1); hi.fillRect(x - 32, y - 52, 64, 8);
      const va = gustAngle(v), vy = y - 104; for (const [w, q] of [[9, 0x0c1020], [4.5, 0xe8b84a]] as const) { air.lineStyle(w, q, 1); air.lineBetween(x, y - 72, x, vy); air.lineBetween(x - Math.cos(va) * 28, vy - Math.sin(va) * 14, x + Math.cos(va) * 30, vy + Math.sin(va) * 15); } air.fillStyle(0xe8b84a, 1); air.fillCircle(x, vy, 6); air.fillTriangle(x + Math.cos(va) * 42, vy + Math.sin(va) * 21, x + Math.cos(va) * 26 - Math.sin(va) * 11, vy + Math.sin(va) * 13 + Math.cos(va) * 9, x + Math.cos(va) * 26 + Math.sin(va) * 11, vy + Math.sin(va) * 13 - Math.cos(va) * 9);
      if (!down) for (let i = 0; i < 10; i++) { const a = t * 4.4 + i * 0.628, r = 82 + (i % 3) * 13; air.lineStyle(4, 0xffffff, 0.4); air.beginPath(); air.arc(x, y + 6, r, a, a + 0.42); air.strokePath(); } else for (let i = 0; i < 4; i++) { const a = t * 3 + i * 1.571; air.fillStyle(0xffd45a, 1); air.fillCircle(x + Math.cos(a) * 52, y - 92 + Math.sin(a) * 13, 5); }
    },
  },
};
