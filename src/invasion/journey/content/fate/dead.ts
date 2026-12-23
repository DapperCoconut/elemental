import { mixC, shadow } from '../../../../isles/art/IsleArt';
import { blackChip, CARD_BLACK, CARD_RED, GILT, GILT_DARK, GILT_LIT, IVORY, LAMP_GREEN, playingCard, rake, wheelSeal } from '../../../../isles/content/fate/isle/house/art';
import type { HuskRole } from '../../JourneyScript';
import { croupierBody, eyes, hand, slab } from './bits';

const SICK = 0x8a9a6a;
/** Habits and looks of the isle's own dead. */
export const FATE_DEAD: Record<string, HuskRole> = {
  // He took the chips in for thirty years. He is still doing it.
  croupier: {
    bodiless: true,
    tick: (h, husk, m) => {
      m.next ??= h.age + 2.5;
      const p = h.prey(husk);
      if (!p || h.age < m.next) return;
      const d = Math.hypot(p.x - husk.x, p.y - husk.y);
      if (d < 70 || d > 200) return;
      m.next = h.age + 5.5;
      // The rake goes out; whatever is under it comes back.
      const a = Math.atan2(p.y - husk.y, p.x - husk.x);
      h.aoe(husk, husk.x + Math.cos(a) * Math.min(150, d), husk.y + Math.sin(a) * Math.min(150, d), 40, 14, GILT, 700); h.shove(p.id, -Math.cos(a) * 240, -Math.sin(a) * 240); h.sfx('whip', 0.4);
    },
    paint: ({ g, v, t }, husk) => {
      const { x, y } = husk, a = Math.atan2(v.me.y - y, v.me.x - x), s = Math.cos(a) < 0 ? -1 : 1, sw = Math.sin(t * 3 + x * 0.05) * 5;
      croupierBody(g, x, y, 20, 0x6a1424, SICK, a, t);
      blackChip(g, x, y + 17, 5);
      // A green eye-shade, still straight.
      g.fillStyle(0x0c1008, 1); g.fillEllipse(x, y - 13, 46, 13); g.fillStyle(LAMP_GREEN, 0.95); g.fillEllipse(x, y - 14, 41, 9); g.fillStyle(0x9affb0, 0.5); g.fillEllipse(x - 8, y - 16, 16, 3); g.lineStyle(3.5, CARD_BLACK, 1); g.beginPath(); g.arc(x, y - 6, 20, Math.PI * 1.16, Math.PI * 1.84); g.strokePath();
      rake(g, x - s * 6, y + 14 + sw * 0.3, x + s * 46, y - 6 + sw); hand(g, x + s * 6, y + 11 + sw * 0.3, 5.5, SICK); hand(g, x + s * 24, y + 3 + sw * 0.6, 5.5, SICK);
    },
  },
  // Everything he owes is still in his pockets. Finish him from a distance.
  debtor: {
    bodiless: true,
    tick: (h, husk, m) => {
      if (husk.hp > husk.maxHp * 0.34) return;
      if (!m.at) { m.at = h.age + 1.7; h.aoe(husk, husk.x, husk.y, 92, 30, 0xff5a3a, 1700); h.sfx('money', 0.7); }
      (husk.body as unknown as { setVelocity(x: number, y: number): void }).setVelocity(0, 0);
      if (h.age >= m.at) { h.smite(husk.x, husk.y, 92, 120); husk.takeForeignDamage(husk.hp + 9999); }
    },
    paint: ({ g, hi, v, t }, husk) => {
      const due = husk.hp <= husk.maxHp * 0.34, x = husk.x + (due ? Math.sin(t * 50) * 2.5 : 0), y = husk.y, r = 25 + (due ? 4 + Math.sin(t * 18) * 2.5 : 0), a = Math.atan2(v.me.y - y, v.me.x - x);
      shadow(g, x, y + r, r * 2.2);
      for (const s of [-1, 1]) { const f = Math.sin(t * 5 + s) * 2; g.fillStyle(0x0c0808, 1); g.fillEllipse(x + s * 11, y + r - 1 + f * s, 19, 13); g.fillStyle(0x4a3a30, 1); g.fillEllipse(x + s * 11, y + r - 2 + f * s, 15, 9); }
      g.fillStyle(0x0c0808, 1); g.fillCircle(x, y, r + 3); g.fillStyle(due ? 0xc8583a : 0x6a6a86, 1); g.fillCircle(x, y, r); g.fillStyle(due ? 0xffa06a : 0x8a8aa8, 1); g.fillEllipse(x - 8, y - 13, 22, 12);
      // A barrel held up by braces: it was the last thing they left him.
      slab(g, [{ x: x - r * 0.98, y: y + 4 }, { x: x + r * 0.98, y: y + 4 }, { x: x + r * 0.78, y: y + r * 0.92 }, { x: x - r * 0.78, y: y + r * 0.92 }], 0x8a5a2c, 0x1a0e06, 3);
      for (let i = -2; i <= 2; i++) { g.lineStyle(2, 0x4a2c12, 1); g.lineBetween(x + i * 9, y + 5, x + i * 7, y + r * 0.9); } g.fillStyle(0x3a3a40, 1); g.fillRect(x - r * 0.95, y + 7, r * 1.9, 3.5); g.fillRect(x - r * 0.84, y + r * 0.7, r * 1.68, 3.5); for (const s of [-1, 1]) { g.lineStyle(3.5, 0x3a2414, 1); g.lineBetween(x + s * r * 0.6, y + 5, x + s * r * 0.75, y - r * 0.5); }
      eyes(g, x, y - 6, 7, 9, a, due ? 0xffe08a : 0xe8e8f0);
      for (let i = 0; i < 4; i++) { const u = (t * 0.8 + i / 4 + x * 0.01) % 1; g.fillStyle(CARD_BLACK, 1 - u); g.fillEllipse(x + Math.sin(i * 4 + x) * r, y + r * (0.2 + u), 9, 6); g.fillStyle(IVORY, 0.8 * (1 - u)); g.fillEllipse(x + Math.sin(i * 4 + x) * r, y + r * (0.2 + u), 4, 2.4); }
      for (const s of [-1, 1]) hand(g, x + s * (r + 3), y + 5 + Math.sin(t * 4 + s) * 3, 6, due ? 0xc8583a : 0x6a6a86);
      if (due) for (let i = 0; i < 3; i++) { const u = (t * 2.2 + i / 3) % 1; hi.lineStyle(3, 0xffc04a, 1 - u); hi.lineBetween(x + (i - 1) * 14, y - r - 4 - u * 12, x + (i - 1) * 18, y - r - 12 - u * 16); }
    },
  },
  // Never where you hit.
  joker: {
    bodiless: true,
    tick: (h, husk, m) => {
      m.next ??= h.age + 2 + h.rnd() * 2;
      const p = h.prey(husk);
      if (!p || h.age < m.next) return;
      const d = Math.hypot(p.x - husk.x, p.y - husk.y);
      if (d < 110 || d > 300) return;
      m.next = h.age + 5;
      // Straight over your head, to the far side, and a card where he stood.
      const at = h.nav.nearest(p.x + ((p.x - husk.x) / d) * 120, p.y + ((p.y - husk.y) / d) * 120);
      h.aoe(husk, husk.x, husk.y, 58, 18, 0xc86aff, 650); h.sfx('card-throw', 0.6);
      (husk.body as unknown as { reset(x: number, y: number): void }).reset(at.x, at.y);
    },
    paint: ({ g, v, t }, husk) => {
      const { x, y } = husk, a = Math.atan2(v.me.y - y, v.me.x - x), hop = Math.abs(Math.sin(t * 7 + x * 0.03)) * 7, r = 17, yy = y - hop;
      shadow(g, x, y + r, r * (2.1 - hop * 0.05));
      for (const s of [-1, 1]) { g.fillStyle(0x0c0808, 1); g.fillEllipse(x + s * 8, yy + r, 16, 10); g.fillStyle(s < 0 ? CARD_RED : 0xe8c040, 1); g.fillEllipse(x + s * 8, yy + r - 1, 12, 6.5); g.fillStyle(GILT_LIT, 1); g.fillCircle(x + s * 16, yy + r - 3, 3); }
      g.fillStyle(0x0c0808, 1); g.fillCircle(x, yy, r + 3); g.fillStyle(0xe8dcd0, 1); g.fillCircle(x, yy, r); slab(g, [{ x: x - r, y: yy + 4 }, { x, y: yy + 9 }, { x, y: yy + r }, { x: x - 11, y: yy + 13 }], CARD_RED, 0, 0); slab(g, [{ x: x + r, y: yy + 4 }, { x, y: yy + 9 }, { x, y: yy + r }, { x: x + 11, y: yy + 13 }], 0x6a2ab0, 0, 0);
      // Three horns, three bells.
      for (const [i, c] of [[-1, CARD_RED], [1, 0x6a2ab0], [0, GILT]] as const) { const w = Math.sin(t * 6 + i * 2) * 4, tx = x + i * 27 + w, ty = yy - (i ? 24 : 37) + Math.abs(w) * 0.4; slab(g, [{ x: x + i * 7 - 9, y: yy - 11 }, { x: x + i * 7 + 9, y: yy - 11 }, { x: tx, y: ty }], c, 0x0c0808, 2.5); g.fillStyle(0x0c0808, 1); g.fillCircle(tx, ty, 5); g.fillStyle(GILT_LIT, 1); g.fillCircle(tx, ty, 3.4); }
      eyes(g, x, yy - 2, 6, 7, a, 0xffffff); g.lineStyle(2.5, 0x8a1020, 1); g.beginPath(); g.arc(x, yy + 1, 9, 0.35, Math.PI - 0.35); g.strokePath();
      for (const s of [-1, 1]) hand(g, x + s * 22, yy + 2 + Math.sin(t * 8 + s * 2) * 6, 5, 0xe8dcd0); playingCard(g, x + 25, yy - 7 + Math.sin(t * 8 + 2) * 6, 12, 17, 0.3, { suit: 'spade', pips: 1 });
    },
  },
  // He watched the tables. See `lady` for how he is caught.
  boss: {
    bodiless: true,
    tick: (h, husk, m) => {
      const v = h.v, busted = v[2] > 0, dealing = v[1] > 0;
      husk.incomingDamageMultiplier = busted ? 1.7 : dealing ? 0.2 : 0.42;
      v[0] = Math.max(0.001, husk.hp / husk.maxHp);
      if (busted || dealing) { m.next = h.age + 2.2; return; }
      m.next ??= h.age + 3;
      const p = h.prey(husk);
      if (!p || h.age < m.next) return;
      m.turn = (m.turn ?? 0) + 1;
      const a = Math.atan2(p.y - husk.y, p.x - husk.x);
      if (m.turn % 3 === 0) { // The big rake: a whole arc of the floor, from one side to the other.
        m.next = h.age + 4; h.sfx('whip', 0.9);
        for (let i = -3; i <= 3; i++) h.aoe(husk, husk.x + Math.cos(a + i * 0.34) * 150, husk.y + Math.sin(a + i * 0.34) * 150, 46, 34, GILT, 850 + (i + 3) * 90);
      } else if (m.turn % 3 === 1) { // A stack of chips over somebody's head, and one beside it.
        m.next = h.age + 3; h.sfx('money', 0.7);
        for (const [dx, dy, w] of [[0, 0, 900], [90, 34, 1150], [-90, -34, 1150], [30, -86, 1400]]) h.aoe(husk, p.x + dx, p.y + dy, 50, 30, CARD_RED, w);
      } else { m.next = h.age + 3; h.sfx('card-throw', 0.8); for (let i = 1; i <= 4; i++) h.aoe(husk, husk.x + Math.cos(a) * (40 + i * 88), husk.y + Math.sin(a) * (40 + i * 88), 48, 32, IVORY, 620 + i * 150); }
    },
    paint: ({ g, hi, air, v, t }, husk) => {
      const { x } = husk, y = husk.y - 6, busted = (v.st.v[2] ?? 0) > 0, dealing = (v.st.v[1] ?? 0) > 0, a = Math.atan2(v.me.y - y, v.me.x - x), r = 58, bob = busted ? Math.sin(t * 20) * 2 : Math.sin(t * 2.4) * 3;
      const skin = busted ? 0xc89a8a : 0x9aa878, vest = 0x14502e;
      shadow(g, x, y + r + 8, 160, 40, 0.45);
      for (const s of [-1, 1]) { g.fillStyle(0x080606, 1); g.fillEllipse(x + s * 27, y + r + 3, 48, 26); g.fillStyle(0x2c2430, 1); g.fillEllipse(x + s * 27, y + r, 42, 19); g.fillStyle(IVORY, 1); g.fillEllipse(x + s * 27, y + r - 5, 26, 8); g.fillStyle(0x4a3c50, 0.9); g.fillEllipse(x + s * 22, y + r - 4, 13, 5); }
      g.fillStyle(0x080606, 1); g.fillCircle(x, y + bob, r + 5); g.fillStyle(skin, 1); g.fillCircle(x, y + bob, r); g.fillStyle(mixC(skin, 0xffffff, 0.2), 1); g.fillEllipse(x - 16, y - 34 + bob, 50, 24);
      // The waistcoat of the house: baize, with the wheel on every button.
      const by = y + bob;
      for (const s of [-1, 1]) { slab(g, [{ x: x + s * 57, y: by + 8 }, { x: x + s * 12, y: by + 14 }, { x: x + s * 2, y: by + 57 }, { x: x + s * 30, y: by + 50 }, { x: x + s * 48, y: by + 33 }], vest, 0x061a0c, 2.5); slab(g, [{ x: x + s * 26, y: by + 12 }, { x: x + s * 12, y: by + 14 }, { x: x + s * 3, y: by + 50 }], 0x2a8a50, 0, 0); for (let i = 0; i < 3; i++) { g.lineStyle(1.4, GILT, 0.5); g.lineBetween(x + s * (52 - i * 9), by + 11, x + s * (36 - i * 9), by + 44); } }
      slab(g, [{ x: x - 11, y: by + 14 }, { x: x + 11, y: by + 14 }, { x, y: by + 53 }], IVORY, 0, 0); for (const s of [-1, 1]) slab(g, [{ x, y: by + 15 }, { x: x + s * 19, y: by + 5 }, { x: x + s * 19, y: by + 24 }], CARD_RED, 0x3a0408, 2); g.fillStyle(0x7a0e18, 1); g.fillCircle(x, by + 15, 5);
      wheelSeal(g, x, by + 34, 8, GILT); g.lineStyle(2.5, GILT, 1); g.beginPath(); g.arc(x + 24, by + 24, 15, 0.3, Math.PI - 0.3); g.strokePath(); g.fillStyle(GILT_LIT, 1); g.fillCircle(x + 38, by + 29, 4.5);
      // Face: he has seen what you did there.
      if (busted) for (const s of [-1, 1]) { g.fillStyle(0x080606, 1); g.fillCircle(x + s * 19, by - 12, 15); g.fillStyle(0xffffff, 1); g.fillCircle(x + s * 19, by - 12, 13); g.lineStyle(3.5, CARD_RED, 1); g.beginPath(); for (let i = 0; i < 16; i++) { const q = i * 0.8 + t * 6, d = i * 0.75; if (i) g.lineTo(x + s * 19 + Math.cos(q) * d, by - 12 + Math.sin(q) * d); else g.moveTo(x + s * 19, by - 12); } g.strokePath(); }
      else { eyes(g, x, by - 12, 13, 19, a, 0xf4f0c0); for (const s of [-1, 1]) slab(g, [{ x: x + s * 4, y: by - 20 }, { x: x + s * 34, y: by - 33 }, { x: x + s * 36, y: by - 27 }, { x: x + s * 6, y: by - 13 }], 0x1a1210, 0, 0); }
      for (const s of [-1, 1]) slab(g, [{ x: x + s * 1, y: by + 3 }, { x: x + s * 24, y: by - 1 }, { x: x + s * 33, y: by - 10 }, { x: x + s * 24, y: by + 8 }], 0x1a1210, 0, 0); // Moustache, waxed.
      // Bowler hat, a card in the band.
      g.fillStyle(0x080606, 1); g.fillEllipse(x, by - 42, 104, 22); g.fillStyle(0x241c28, 1); g.fillEllipse(x, by - 44, 96, 16); g.fillStyle(0x080606, 1); g.fillEllipse(x, by - 62, 72, 52); g.fillStyle(0x2e2434, 1); g.fillEllipse(x, by - 63, 65, 45); g.fillStyle(CARD_RED, 1); g.fillRect(x - 32, by - 56, 64, 8); g.fillStyle(0x5a4a64, 0.8); g.fillEllipse(x - 12, by - 74, 24, 9); playingCard(g, x + 24, by - 63, 17, 25, 0.28, { suit: 'spade', pips: 1 });
      // Hands: one for the rake, one for the cards.
      const lift = dealing ? Math.sin(t * 13) * 14 : Math.sin(t * 2) * 5, dir = Math.cos(a) < 0 ? -1 : 1;
      if (!busted) { hi.lineStyle(9, 0x080606, 1); hi.lineBetween(x - dir * 40, by + 52, x + dir * 104, by - 26 + lift * 0.4); hi.lineStyle(5, 0x3a2430, 1); hi.lineBetween(x - dir * 40, by + 52, x + dir * 104, by - 26 + lift * 0.4); slab(hi, [{ x: x + dir * 96, y: by - 52 + lift * 0.4 }, { x: x + dir * 108, y: by - 54 + lift * 0.4 }, { x: x + dir * 118, y: by + 4 + lift * 0.4 }, { x: x + dir * 106, y: by + 6 + lift * 0.4 }], GILT, 0x140c04, 3); }
      hand(hi, x + dir * 62, by - 2 + lift * 0.3, 14, skin); hand(hi, x - dir * 63, by + 20 + (busted ? Math.sin(t * 9) * 8 : lift), 14, skin);
      if (!busted) for (let i = -1; i <= 1; i++) playingCard(hi, x - dir * 68 + i * 9, by + 1 + lift + Math.abs(i) * 3, 17, 25, i * 0.32, 'back');
      if (busted) for (let i = 0; i < 5; i++) { const q = t * 3 + i * 1.26; playingCard(air, x + Math.cos(q) * 54, by - 88 + Math.sin(q) * 12, 13, 18, q, i % 2 ? 'back' : { suit: 'heart', pips: 1 }); }
      else { air.lineStyle(3, GILT_DARK, 0.35 + 0.15 * Math.sin(t * 3)); air.strokeEllipse(x, y + r + 6, 178, 50); }
    },
  },
};
