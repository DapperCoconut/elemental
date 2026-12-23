import { mixC, stroke, type G } from '../../../../isles/art/IsleArt';
import type { HuskRole, View } from '../../JourneyScript';
import type { Husk } from '../../../Husk';
import { block, INK, slabOf } from './art';
import { jolt } from './roof';

/** Clockwork for habits: every machine works them out alike from the screen's clock. */
const beat = (v: View, h: Husk, every: number): number => (v.clock / 1000 + h.netId * 1.37) % every;
const UNDER = 2.7, CYCLE = 7.2;
export const isUnder = (v: View, h: Husk): boolean => beat(v, h, CYCLE) < UNDER;
const facing = (v: View, h: Husk): number => { const b = h.body as { velocity?: { x: number } } | null, q = b?.velocity?.x ?? 0; return Math.abs(q) > 4 ? Math.sign(q) : v.me.x < h.x ? -1 : 1; };
const eyes = (g: G, x: number, y: number, s: number, gap: number, r: number, white: number, dot: number, tx: number, ty: number): void => { const a = Math.atan2(ty - y, tx - x); for (const d of [-gap, gap]) { g.fillStyle(INK, 1); g.fillCircle(x + s * 3 + d, y, r + 1.8); g.fillStyle(white, 1); g.fillCircle(x + s * 3 + d, y, r); g.fillStyle(dot, 1); g.fillCircle(x + s * 3 + d + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4, r * 0.46); } };
const ball = (g: G, x: number, y: number, r: number, c: number): void => { g.fillStyle(INK, 1); g.fillCircle(x, y, r + 2.2); g.fillStyle(c, 1); g.fillCircle(x, y, r); g.fillStyle(mixC(c, 0xffffff, 0.35), 0.8); g.fillEllipse(x - r * 0.3, y - r * 0.4, r * 0.8, r * 0.5); };

/** Habits and looks of the isle's own dead. */
export const EARTH_DEAD: Record<string, HuskRole> = {
  // Died owing a stone, and is still bringing it. Hits land on the stone until it cracks.
  bearer: {
    bodiless: true,
    tick: (h, husk, m) => {
      const whole = husk.hp > husk.maxHp * 0.5, crane = !!(h.def.data as { crane?: boolean } | undefined)?.crane;
      husk.incomingDamageMultiplier = crane ? (Math.hypot(husk.x - 620, husk.y - 470) < 110 ? 1.5 : 0.12) : whole ? 0.55 : 1;
      if (!whole && !m.broke) { m.broke = 1; h.sfx('stone-slam', 0.7); h.blast(husk.x, husk.y - 10, 60, 0xc8b08a, 0, 0); }
    },
    paint: ({ g, hi, v, t }, husk) => {
      const { x, y } = husk, s = facing(v, husk), w = Math.sin(t * 5 + husk.netId) * 5, whole = husk.hp > husk.maxHp * 0.5, c = 0x7a7468;
      g.fillStyle(0x0a0604, 0.45); g.fillEllipse(x, y + 26, 66, 20);
      ball(g, x - 13, y + 23 + w * 0.5, 9, 0x5a544a); ball(g, x + 13, y + 23 - w * 0.5, 9, 0x5a544a);
      g.fillStyle(INK, 1); g.fillCircle(x, y, 28); g.fillStyle(c, 1); g.fillCircle(x, y, 25); g.fillStyle(mixC(c, 0xffffff, 0.2), 1); g.fillEllipse(x - 7, y - 11, 24, 15);
      for (let i = 0; i < 5; i++) { g.lineStyle(2, 0x3a342c, 0.7); g.lineBetween(x - 14 + i * 7, y + 8 + (i % 2) * 5, x - 10 + i * 7, y + 15); }
      g.fillStyle(0x4a3a2a, 1); g.fillRect(x - 24, y + 4, 48, 7); g.fillStyle(0xc89a40, 1); g.fillRect(x - 5, y + 3, 10, 9); // A porter's belt.
      eyes(g, x, y - 5, s, 9, 6.5, whole ? 0xe8e0b0 : 0xffb070, 0x1a120c, v.me.x, v.me.y);
      if (whole) { block(hi, x + s * 3, y - 24 + Math.abs(w) * 0.5, 62, 44, 0xa89a80); for (const q of [-1, 1]) ball(hi, x + q * 27, y - 25 + Math.abs(w) * 0.5, 8.5, c); const k = 1 - (husk.hp / husk.maxHp - 0.5) * 2; if (k > 0.25) { hi.lineStyle(3, INK, 1); hi.beginPath(); hi.moveTo(x - 10, y - 68); hi.lineTo(x - 2, y - 52); hi.lineTo(x - 11, y - 44); if (k > 0.6) hi.lineTo(x + 8, y - 26); hi.strokePath(); } } else { for (const q of [-1, 1]) ball(g, x + q * (30 + w), y + 2 - q * w, 8.5, c); slabOf(g, x + s * 37, y, 11, husk.netId, 0xa89a80); }
    },
  },
  // Knocks on the ground until the roof answers.
  knocker: {
    bodiless: true,
    tick: (h, husk, m) => {
      const p = h.prey(husk), d = p ? Math.hypot(p.x - husk.x, p.y - husk.y) : 999, k = beat(h, husk, 2.8);
      const at = d < 250 && d > 60; m.at = at ? 1 : 0;
      husk.effectSpeedMult = at ? 0.04 : 1;
      if (at && p && (m.was ?? 0) < 2.1 && k >= 2.1) { h.sfx('drum-hit', 0.5); jolt(h, 0.035); h.aoe(husk, p.x, p.y, 44, 20, 0xe8c078, 1100); }
      m.was = k;
    },
    paint: ({ g, hi, v, t }, husk) => {
      const { x, y } = husk, s = facing(v, husk), k = beat(v, husk, 2.8), up = k < 1.5 ? k / 1.5 : k < 2.1 ? 1 : Math.max(0, 1 - (k - 2.1) * 9), c = 0xc09a62;
      g.fillStyle(0x0a0604, 0.4); g.fillEllipse(x, y + 21, 48, 15); ball(g, x - 9, y + 18, 7, 0x7a5a34); ball(g, x + 9, y + 18, 7, 0x7a5a34);
      g.fillStyle(INK, 1); g.fillCircle(x, y, 21); g.fillStyle(c, 1); g.fillCircle(x, y, 18.5); g.fillStyle(0xe0c08a, 1); g.fillEllipse(x - 5, y - 8, 17, 11);
      // A miner's cap with the candle still in it, and big ears for listening at walls.
      for (const q of [-1, 1]) { ball(g, x + q * 19, y - 5, 7, c); g.fillStyle(0xe8a890, 1); g.fillCircle(x + q * 19, y - 5, 3.5); }
      g.fillStyle(INK, 1); g.fillEllipse(x, y - 14, 40, 14); g.fillStyle(0x7a4a28, 1); g.fillEllipse(x, y - 15, 35, 10); g.fillEllipse(x, y - 20, 25, 15); g.fillStyle(0xf0e8d0, 1); g.fillRect(x + s * 4 - 2.5, y - 35, 5, 10); hi.fillStyle(0x9affc0, 0.9); hi.fillTriangle(x + s * 4 - 4, y - 35, x + s * 4 + 4, y - 35, x + s * 4 + Math.sin(t * 12) * 2, y - 46);
      eyes(g, x, y - 1, s, 7, 5.5, 0xf4f0d8, 0x14100c, v.me.x, v.me.y); g.fillStyle(INK, 1); g.fillEllipse(x + s * 3, y + 9, 8, 5 + up * 3);
      const hx = x + s * 25, hy = y + 10 - up * 38; ball(hi, hx, hy, 6.5, c); stroke(hi, [{ x: hx, y: hy + 7 }, { x: hx + s * 4, y: hy - 14 }], 6, INK); stroke(hi, [{ x: hx, y: hy + 7 }, { x: hx + s * 4, y: hy - 14 }], 3, 0xa87846); hi.fillStyle(INK, 1); hi.fillRoundedRect(hx + s * 4 - 13, hy - 25, 26, 14, 3); hi.fillStyle(0x9a9690, 1); hi.fillRoundedRect(hx + s * 4 - 10.5, hy - 22.5, 21, 9, 2);
      if (k > 2.1 && k < 2.6) { const q = (k - 2.1) * 2; g.lineStyle(3, 0xffe0a0, 1 - q); g.strokeEllipse(x + s * 28, y + 20, 60 * q, 26 * q); }
    },
  },
  // Goes under, and comes up nearer.
  mole: {
    bodiless: true,
    tick: (h, husk, m) => {
      const under = isUnder(h, husk);
      husk.incomingDamageMultiplier = under ? 0.15 : 1; husk.effectSpeedMult = under ? 2.1 : 1; husk.effectDamageMult = under ? 0 : 1;
      if (m.under && !under) { h.sfx('burrow', 0.5); const p = h.nearest(husk.x, husk.y, 74); h.fx('erupt', husk.x, husk.y); if (p) { h.hurt(p.id, 16); h.shove(p.id, (p.x - husk.x) * 5, (p.y - husk.y) * 5); } }
      m.under = under ? 1 : 0;
    },
    paint: ({ g, v, t }, husk) => {
      const { x, y } = husk, k = beat(v, husk, CYCLE), s = facing(v, husk);
      if (k < UNDER) { // A heap of earth, going somewhere.
        const b = husk.body as { velocity?: { x: number; y: number } } | null, a = Math.atan2(b?.velocity?.y ?? 0, b?.velocity?.x ?? 1);
        for (let i = 5; i >= 0; i--) { const px = x - Math.cos(a) * i * 15, py = y + 12 - Math.sin(a) * i * 12, r = 19 - i * 2.4; g.fillStyle(INK, 0.8 - i * 0.1); g.fillEllipse(px, py + 2, r * 2.3, r * 1.2); g.fillStyle(i % 2 ? 0x7a5838 : 0x93704a, 1 - i * 0.12); g.fillEllipse(px, py, r * 2, r * 0.95); }
        for (let i = 0; i < 5; i++) { const u = (t * 2.4 + i / 5) % 1; g.fillStyle(0xa8845a, 1 - u); g.fillCircle(x + Math.cos(i * 2.2) * 26 * u, y + 8 - Math.sin(u * 3.1) * 22, 3.5); }
        if (UNDER - k < 0.8) { g.lineStyle(3, 0xffb060, 0.6 + 0.4 * Math.sin(t * 16)); g.strokeEllipse(x, y + 10, 88, 48); }
        return;
      }
      const w = Math.sin(t * 7 + husk.netId) * 6, c = 0x5c4234, rise = Math.min(1, (k - UNDER) * 4), yy = y + (1 - rise) * 16;
      g.fillStyle(0x0a0604, 0.45); g.fillEllipse(x, y + 22, 54, 17); ball(g, x - 10, yy + 19 + w * 0.4, 7.5, 0xd89a88); ball(g, x + 10, yy + 19 - w * 0.4, 7.5, 0xd89a88);
      g.fillStyle(INK, 1); g.fillCircle(x, yy, 24); g.fillStyle(c, 1); g.fillCircle(x, yy, 21.5); g.fillStyle(0x7a5c48, 1); g.fillEllipse(x - 6, yy - 9, 20, 12);
      for (const q of [-1, 1]) { const hx = x + q * 25, hy = yy + 4 + q * w; for (let i = -1; i <= 1; i++) { g.fillStyle(INK, 1); g.fillTriangle(hx + i * 5 - 3.5, hy + 2, hx + i * 5 + 3.5, hy + 2, hx + i * 8, hy + 18); g.fillStyle(0xf0e4c4, 1); g.fillTriangle(hx + i * 5 - 2, hy + 3, hx + i * 5 + 2, hy + 3, hx + i * 7.4, hy + 15); } ball(g, hx, hy, 8.5, 0xd89a88); }
      // Goggles: he was a tunneller before.
      g.fillStyle(0x2a1c14, 1); g.fillRect(x - 21, yy - 9, 42, 6); eyes(g, x, yy - 5, s, 8, 7, 0xa8f0c0, 0x0c2014, v.me.x, v.me.y); g.lineStyle(2.5, 0xc89a40, 1); g.strokeCircle(x + s * 3 - 8, yy - 5, 8); g.strokeCircle(x + s * 3 + 8, yy - 5, 8);
      g.fillStyle(0xf0a8a0, 1); g.fillCircle(x + s * 9, yy + 6, 5); g.fillStyle(0xffffff, 0.7); g.fillCircle(x + s * 9 - 1.5, yy + 4.5, 1.6);
    },
  },
  // Dug everybody's. See `sexton` for what beats him.
  sexton: {
    bodiless: true,
    paint: (p, husk) => paintSexton(p.g, p.hi, p.air, p.v, p.t, husk),
  },
};

/** v (from `sexton`): [health, state, clock, aim x, aim y, …]. States: 0 walks, 1 aims, 2 charges, 3 in a grave, 4 digs, 5 under, 6 spade stuck. */
function paintSexton(g: G, hi: G, air: G, v: View, t: number, husk: Husk): void {
  const st = v.v[1] ?? 0, { x } = husk, s = st === 1 || st === 2 ? (v.v[3] < x ? -1 : 1) : facing(v, husk), low = husk.hp < husk.maxHp * 0.35;
  if (st === 5) return;
  const bob = st === 2 ? Math.sin(t * 24) * 4 : Math.sin(t * 3.4) * 3, y = husk.y + bob + (st === 3 ? 40 : 0), coat = low ? 0x4a2a34 : 0x322c3c, skin = 0xa8b09a;
  if (st !== 3) { g.fillStyle(0x040204, 0.5); g.fillEllipse(x, husk.y + 52, 150, 38); const w = Math.sin(t * (st === 2 ? 20 : 5)) * 10; ball(g, x - 25, husk.y + 48 + w * 0.5, 16, 0x1c181e); ball(g, x + 25, husk.y + 48 - w * 0.5, 16, 0x1c181e); }
  // Somebody's headstone, on his back.
  const bx = x - s * 38; g.fillStyle(INK, 1); g.fillRoundedRect(bx - 27, y - 78, 54, 88, { tl: 27, tr: 27, bl: 2, br: 2 }); g.fillStyle(0x7c7870, 1); g.fillRoundedRect(bx - 23, y - 74, 46, 82, { tl: 23, tr: 23, bl: 2, br: 2 }); g.fillStyle(0x9c988e, 1); g.fillRoundedRect(bx - 19, y - 70, 12, 72, 6); g.lineStyle(3, 0x3a3834, 1); g.lineBetween(bx - 10, y - 52, bx + 12, y - 52); g.lineBetween(bx - 8, y - 42, bx + 10, y - 42);
  g.fillStyle(INK, 1); g.fillCircle(x, y, 58); g.fillStyle(coat, 1); g.fillCircle(x, y, 54); g.fillStyle(mixC(coat, 0xffffff, 0.12), 1); g.fillEllipse(x - 16, y - 20, 58, 40);
  // Black coat, silver buttons, a collar that was white.
  g.fillStyle(mixC(coat, 0x000000, 0.35), 1); g.fillTriangle(x + s * 8 - 5, y - 2, x + s * 8 + 5, y - 2, x + s * 4, y + 52); for (let i = 0; i < 4; i++) { g.fillStyle(0xd8d4c8, 1); g.fillCircle(x + s * 14, y + 12 + i * 10, 3); g.fillStyle(0x6a665c, 1); g.fillCircle(x + s * 14 + 1, y + 13 + i * 10, 1.5); }
  g.fillStyle(0xd8d0bc, 1); g.fillEllipse(x + s * 8, y + 5, 62, 14); g.fillStyle(INK, 1); g.fillTriangle(x + s * 8, y + 4, x + s * 8 - 13, y + 13, x + s * 8 + 13, y + 13);
  // The face: long, patient, and pleased to see you.
  g.fillStyle(INK, 1); g.fillEllipse(x + s * 8, y - 15, 80, 52); g.fillStyle(skin, 1); g.fillEllipse(x + s * 8, y - 16, 74, 46); g.fillStyle(mixC(skin, 0xffffff, 0.25), 1); g.fillEllipse(x + s * 2, y - 27, 40, 16);
  const out = st === 3 || st === 6; for (const q of [-15, 15]) { const ex = x + s * 11 + q, ey = y - 18; g.fillStyle(0x1a1c18, 1); g.fillCircle(ex, ey, 13); if (out) { g.lineStyle(3.5, 0xe8f0d0, 1); for (const k of [-1, 1]) g.lineBetween(ex - 5, ey - 5 * k, ex + 5, ey + 5 * k); } else { const a = Math.atan2((st === 1 || st === 2 ? v.v[4] : v.me.y) - ey, (st === 1 || st === 2 ? v.v[3] : v.me.x) - ex), c = st === 1 || st === 2 || low ? 0xff6a3a : 0xd8f0a0; g.fillStyle(c, 1); g.fillCircle(ex, ey, 9.5); g.fillStyle(0x0c0e0a, 1); g.fillCircle(ex + Math.cos(a) * 4, ey + Math.sin(a) * 4, 4.4); air.fillStyle(c, 0.14); air.fillCircle(ex, ey, 20); } }
  g.fillStyle(INK, 1); g.fillEllipse(x + s * 12, y + 0.5, st === 2 ? 34 : 26, st === 2 ? 14 : 6); for (let i = -2; i <= 2; i++) { g.fillStyle(0xe8e0c0, 1); g.fillRect(x + s * 12 + i * 5 - 1.8, y - 2, 3.6, st === 2 ? 7 : 4); }
  // The hat, with a weeper on it.
  hi.fillStyle(INK, 1); hi.fillEllipse(x + s * 5, y - 40, 104, 25); hi.fillStyle(0x24202a, 1); hi.fillEllipse(x + s * 5, y - 42, 96, 18); hi.fillStyle(INK, 1); hi.fillRoundedRect(x + s * 3 - 31, y - 96, 62, 56, 6); hi.fillStyle(0x302a38, 1); hi.fillRoundedRect(x + s * 3 - 27, y - 92, 54, 50, 5); hi.fillStyle(0x4a4254, 1); hi.fillRect(x + s * 3 - 23, y - 90, 8, 40); hi.fillStyle(0x8a2a34, 1); hi.fillRect(x + s * 3 - 28, y - 56, 56, 11); stroke(hi, [{ x: x - s * 26, y: y - 50 }, { x: x - s * (44 + Math.sin(t * 2) * 5), y: y - 32 }, { x: x - s * (52 + Math.sin(t * 2 + 1) * 8), y: y - 6 }], 7, 0x8a2a34);
  // The spade.
  const dig = st === 4 ? Math.sin(t * 9) : 0, a = st === 1 ? -0.5 * s - s * 0.9 : st === 2 ? s * 1.5 : st === 6 ? s * 2.6 : st === 3 ? s * 0.5 : s * (0.5 + dig * 0.5), hx = x + s * 58, hy = y + 14 + dig * 9, dx = Math.sin(a), dy = Math.cos(a) * (st === 1 ? -1 : 1), tip = { x: hx + dx * 62, y: hy + dy * 62 }, end = { x: hx - dx * 48, y: hy - dy * 48 };
  stroke(hi, [end, tip], 13, INK); stroke(hi, [end, tip], 8, 0x8a6238); stroke(hi, [{ x: end.x - dy * 13, y: end.y + dx * 13 }, { x: end.x + dy * 13, y: end.y - dx * 13 }], 9, INK); stroke(hi, [{ x: end.x - dy * 11, y: end.y + dx * 11 }, { x: end.x + dy * 11, y: end.y - dx * 11 }], 5, 0xb88a54);
  for (const [w, l, c] of [[23, 52, INK], [19, 46, 0x9aa0a8], [8, 40, 0xd0d8e0]] as const) { hi.fillStyle(c, 1); hi.beginPath(); hi.moveTo(tip.x - dy * w, tip.y + dx * w); hi.lineTo(tip.x + dy * w, tip.y - dx * w); hi.lineTo(tip.x + dy * w * 0.8 + dx * l * 0.7, tip.y - dx * w * 0.8 + dy * l * 0.7); hi.lineTo(tip.x + dx * l, tip.y + dy * l); hi.lineTo(tip.x - dy * w * 0.8 + dx * l * 0.7, tip.y + dx * w * 0.8 + dy * l * 0.7); hi.closePath(); hi.fillPath(); }
  ball(hi, hx, hy, 14, skin); ball(hi, hx - dx * 28, hy - dy * 28, 13, skin);
}
