import { type Champion, dyeColor } from '../../highlab/Champion';
import { paintAura, paintBody, paintGear, paintHead } from '../../highlab/LabLook';
import Phaser from 'phaser';
import {
  AvatarSpec, BaseAvatar, ColorFn, TAU, drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb,
  shadeDark, shadeLight,
} from './ElementVisuals';
import type { HostId } from './ImmortalityDefs';

/** Immortality's palette: holy gold, white light, and each host's trim. */
export const IM = {
  gold: 0xffd34a,
  goldDeep: 0xb8861c,
  goldLit: 0xfff0b0,
  white: 0xfffbe8,
  armour: 0xf2c24a,
  rage: 0xd8402a,
  steel: 0xc9d1da,
  steelDark: 0x6b7480,
  wood: 0x8a5a2b,
  woodDark: 0x5a3a1a,
  leaf: 0x4f9a3a,
  hood: 0x3f7a3a,
  plume: 0xd23a3a,
  blue: 0x4a8cff,
  violet: 0x8a4aff,
  abyss: 0x3a1060,
  ninja: 0x23232e,
  fur: 0x9a6b3a,
  laser: 0xff3a3a,
  flame: 0xffb020,
  space: 0x07061a,
};

/** The gold everything of the god's is painted in right now: its own, or turned to a focus's hue. */
const GOLD = { gold: IM.gold, goldDeep: IM.goldDeep, goldLit: IM.goldLit, armour: IM.armour };
let G = GOLD;
/** Run `draw` with the gold passed through `tint`. Hoods, plumes, steel and the rage red keep their own colours. */
export function inGold(tint: ColorFn, draw: () => void): void {
  G = { gold: tint(IM.gold), goldDeep: tint(IM.goldDeep), goldLit: tint(IM.goldLit), armour: tint(IM.armour) };
  draw();
  G = GOLD;
}

const HANDS: AvatarSpec = {
  hands: [
    { r: 7.4, color: IM.goldDeep, alpha: 0.95 },
    { r: 6, color: IM.gold, alpha: 1 },
    { r: 2.2, color: IM.white, alpha: 0.9, ox: -2, oy: -2 },
  ],
  eyeWhite: 0xffffff,
  eyePupil: 0x2a1a08,
};

/** What a champion looks like right now: its host, mods, and the states that change the look. */
export interface ChampLook {
  host: HostId;
  mods: ReadonlySet<string>;
  /** 0..1 Martyrdom's brightness. */
  bright: number;
  rage: boolean;
  /** Shield health left (0 = none). */
  shield: number;
  /** Weapon swing offset (radians) for slashes and slams. */
  swing: number;
  /** Minigun spin (radians). */
  spin: number;
  /** The Abyss next-champion blessing. */
  blessed: boolean;
  /** One of the High Lab's own: drawn from what it was made of, and `host` and `mods` mean nothing. */
  lab?: { champ: Champion; size: number } | null;
}

export function blankLook(host: HostId = 'sword'): ChampLook {
  return { host, mods: new Set(), bright: 0, rage: false, shield: 0, swing: 0, spin: 0, blessed: false };
}

// ── Weapons ──────────────────────────────────────────────────────────────────

function poly(g: Phaser.GameObjects.Graphics, pts: number[][], color: number, alpha: number): void {
  g.fillStyle(color, alpha);
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fillPath();
}

export function drawSword(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, len: number, alpha: number, sharp: boolean, t: number): void {
  const c = Math.cos(ang), s = Math.sin(ang), px = -s, py = c;
  const bx = x + c * 4, by = y + s * 4;
  const tx = x + c * len, ty = y + s * len;
  if (sharp) {
    g.lineStyle(7, 0x9ff6ff, 0.25 * alpha);
    g.lineBetween(bx, by, tx, ty);
  }
  poly(g, [[bx + px * 2.6, by + py * 2.6], [tx - c * 6 + px * 2.2, ty - s * 6 + py * 2.2], [tx, ty], [tx - c * 6 - px * 2.2, ty - s * 6 - py * 2.2], [bx - px * 2.6, by - py * 2.6]], sharp ? 0xeefcff : IM.steel, alpha);
  g.lineStyle(1, 0xffffff, 0.7 * alpha);
  g.lineBetween(bx + c * 2, by + s * 2, tx - c * 7, ty - s * 7);
  g.lineStyle(3, G.goldDeep, alpha);
  g.lineBetween(bx + px * 7, by + py * 7, bx - px * 7, by - py * 7);
  g.fillStyle(G.gold, alpha);
  g.fillCircle(x - c * 3, y - s * 3, 2.6);
  if (sharp) {
    const k = (t * 1.7) % 1;
    g.fillStyle(0xffffff, (1 - k) * alpha);
    g.fillCircle(bx + c * len * 0.85 * k, by + s * len * 0.85 * k, 1.6);
  }
}

export function drawPike(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, len: number, alpha: number, sharp: boolean): void {
  const c = Math.cos(ang), s = Math.sin(ang), px = -s, py = c;
  g.lineStyle(3.2, IM.wood, alpha);
  g.lineBetween(x - c * 16, y - s * 16, x + c * (len - 12), y + s * (len - 12));
  const hx = x + c * (len - 14), hy = y + s * (len - 14);
  if (sharp) { g.fillStyle(0x9ff6ff, 0.3 * alpha); g.fillCircle(hx + c * 8, hy + s * 8, 9); }
  poly(g, [[hx + px * 4, hy + py * 4], [hx + c * 16, hy + s * 16], [hx - px * 4, hy - py * 4], [hx - c * 2, hy - s * 2]], sharp ? 0xeefcff : IM.steel, alpha);
  g.fillStyle(IM.plume, alpha);
  g.fillCircle(hx - c * 4, hy - s * 4, 2.4);
}

export function drawBow(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, alpha: number, scope: boolean, draw = 0): void {
  const r = 15;
  const cx = x - Math.cos(ang) * 5, cy = y - Math.sin(ang) * 5;
  g.lineStyle(3, IM.wood, alpha);
  g.beginPath();
  g.arc(cx, cy, r, ang - 1.15, ang + 1.15);
  g.strokePath();
  const ax = cx + Math.cos(ang - 1.15) * r, ay = cy + Math.sin(ang - 1.15) * r;
  const bx = cx + Math.cos(ang + 1.15) * r, by = cy + Math.sin(ang + 1.15) * r;
  const mx = cx + Math.cos(ang) * (r * 0.42 - draw * 8), my = cy + Math.sin(ang) * (r * 0.42 - draw * 8);
  g.lineStyle(1, 0xfff6dc, 0.85 * alpha);
  g.lineBetween(ax, ay, mx, my);
  g.lineBetween(mx, my, bx, by);
  if (scope) {
    const sx = cx + Math.cos(ang) * r + Math.cos(ang - 1.57) * 4, sy = cy + Math.sin(ang) * r + Math.sin(ang - 1.57) * 4;
    g.lineStyle(3, IM.steelDark, alpha);
    g.lineBetween(sx - Math.cos(ang) * 6, sy - Math.sin(ang) * 6, sx + Math.cos(ang) * 6, sy + Math.sin(ang) * 6);
    g.fillStyle(0x7fd8ff, alpha);
    g.fillCircle(sx + Math.cos(ang) * 6, sy + Math.sin(ang) * 6, 1.6);
  }
}

export function drawCrossbow(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, alpha: number): void {
  const c = Math.cos(ang), s = Math.sin(ang), px = -s, py = c;
  g.lineStyle(4, IM.woodDark, alpha);
  g.lineBetween(x - c * 6, y - s * 6, x + c * 18, y + s * 18);
  const fx = x + c * 14, fy = y + s * 14;
  g.lineStyle(3, IM.steelDark, alpha);
  g.beginPath();
  g.moveTo(fx + px * 12 - c * 4, fy + py * 12 - s * 4);
  g.lineTo(fx, fy);
  g.lineTo(fx - px * 12 - c * 4, fy - py * 12 - s * 4);
  g.strokePath();
  g.lineStyle(1, 0xfff6dc, 0.8 * alpha);
  g.lineBetween(fx + px * 12 - c * 4, fy + py * 12 - s * 4, x + c * 2, y + s * 2);
  g.lineBetween(fx - px * 12 - c * 4, fy - py * 12 - s * 4, x + c * 2, y + s * 2);
}

export function drawPistol(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, alpha: number, drum: boolean): void {
  const c = Math.cos(ang), s = Math.sin(ang), px = -s, py = c;
  g.lineStyle(5, IM.steelDark, alpha);
  g.lineBetween(x, y, x + c * 20, y + s * 20);
  g.lineStyle(2, IM.steel, alpha);
  g.lineBetween(x + c * 2 - px, y + s * 2 - py, x + c * 19 - px, y + s * 19 - py);
  g.lineStyle(4, IM.wood, alpha);
  g.lineBetween(x, y, x - c * 3 + px * 7, y - s * 3 + py * 7);
  g.fillStyle(G.gold, alpha);
  g.fillCircle(x + c * 6, y + s * 6, 2);
  if (drum) {
    g.fillStyle(IM.steelDark, alpha);
    g.fillCircle(x + c * 9 + px * 5, y + s * 9 + py * 5, 5);
    g.fillStyle(G.gold, alpha);
    g.fillCircle(x + c * 9 + px * 5, y + s * 9 + py * 5, 2);
  }
}

export function drawMinigun(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, alpha: number, spin: number): void {
  const c = Math.cos(ang), s = Math.sin(ang), px = -s, py = c;
  g.lineStyle(10, IM.steelDark, alpha);
  g.lineBetween(x - c * 4, y - s * 4, x + c * 12, y + s * 12);
  for (let i = 0; i < 3; i++) {
    const o = Math.sin(spin + i * TAU / 3) * 3.2;
    const sh = 0.6 + 0.4 * Math.cos(spin + i * TAU / 3);
    g.lineStyle(2.2, shadeLight(IM.steelDark, 0.4 * sh), alpha);
    g.lineBetween(x + c * 12 + px * o, y + s * 12 + py * o, x + c * 30 + px * o, y + s * 30 + py * o);
  }
  g.lineStyle(2, G.gold, alpha);
  g.strokeCircle(x + c * 22, y + s * 22, 4.5);
}

export function drawMace(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, alpha: number, flail: boolean, t: number): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  g.lineStyle(4, IM.woodDark, alpha);
  g.lineBetween(x - c * 4, y - s * 4, x + c * 14, y + s * 14);
  let hx = x + c * 22, hy = y + s * 22;
  if (flail) {
    const sway = Math.sin(t * 6) * 0.35;
    const a2 = ang + sway;
    let lx = x + c * 14, ly = y + s * 14;
    for (let i = 1; i <= 4; i++) {
      const nx = x + c * 14 + Math.cos(a2) * i * 6, ny = y + s * 14 + Math.sin(a2) * i * 6 + i * i * 0.5;
      g.lineStyle(1.6, IM.steel, alpha);
      g.strokeCircle((lx + nx) / 2, (ly + ny) / 2, 1.8);
      lx = nx; ly = ny;
    }
    hx = lx; hy = ly;
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + t * 0.4;
    poly(g, [[hx + Math.cos(a - 0.3) * 7, hy + Math.sin(a - 0.3) * 7], [hx + Math.cos(a) * 12, hy + Math.sin(a) * 12], [hx + Math.cos(a + 0.3) * 7, hy + Math.sin(a + 0.3) * 7]], IM.steelDark, alpha);
  }
  g.fillStyle(IM.steel, alpha);
  g.fillCircle(hx, hy, 8);
  g.fillStyle(G.gold, alpha);
  g.fillCircle(hx, hy, 3.4);
  g.fillStyle(0xffffff, 0.6 * alpha);
  g.fillCircle(hx - 2.5, hy - 2.5, 2);
}

// ── The champion ─────────────────────────────────────────────────────────────

/** The armour orb itself: gold, red in rage, dark-veined for Abyss, plated for Fortified. */
export function paintChampionBody(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, look: ChampLook, t: number, alpha: number): void {
  const m = look.mods;
  if (look.host === 'gun' && m.has('burnout')) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + t * 1.3;
      const fl = 0.6 + 0.4 * Math.sin(t * 9 + i * 1.7);
      g.fillStyle(i % 2 ? IM.flame : G.gold, 0.55 * alpha);
      g.fillTriangle(
        x + Math.cos(a - 0.3) * r, y + Math.sin(a - 0.3) * r,
        x + Math.cos(a + 0.3) * r, y + Math.sin(a + 0.3) * r,
        x + Math.cos(a) * (r + 9 * fl), y + Math.sin(a) * (r + 9 * fl) - 5 * fl,
      );
    }
  }
  let base = look.rage ? IM.rage : G.armour;
  if (look.host === 'archer') base = m.has('ninja') ? 0xd9b25a : 0xe8c45a;
  if (look.host === 'gun') base = 0xe6b84a;
  drawCritterOrb(g, x, y, r, base, alpha);
  if (look.host === 'jugg') {
    // A breastplate seam.
    g.lineStyle(1.4, shadeDark(base, 0.4), 0.8 * alpha);
    g.beginPath();
    g.arc(x, y + r * 0.2, r * 0.62, 0.35, Math.PI - 0.35);
    g.strokePath();
    if (m.has('fortified')) {
      g.fillStyle(shadeDark(base, 0.5), alpha);
      for (const a of [0.6, 1.1, 1.57, 2.05, 2.55]) g.fillCircle(x + Math.cos(a) * r * 0.62, y + r * 0.2 + Math.sin(a) * r * 0.62, 1.4);
      g.lineStyle(2, IM.steel, 0.9 * alpha);
      g.lineBetween(x - r * 0.8, y + r * 0.05, x + r * 0.8, y + r * 0.05);
    }
    if (m.has('abyss')) {
      const pulse = 0.6 + 0.4 * Math.sin(t * 3);
      g.lineStyle(1.6, IM.violet, 0.85 * pulse * alpha);
      g.beginPath();
      g.moveTo(x - r * 0.5, y - r * 0.1); g.lineTo(x - r * 0.25, y + r * 0.2); g.lineTo(x - r * 0.4, y + r * 0.55);
      g.moveTo(x + r * 0.45, y + r * 0.05); g.lineTo(x + r * 0.2, y + r * 0.35); g.lineTo(x + r * 0.35, y + r * 0.7);
      g.strokePath();
    }
  }
  if (look.host === 'gun' && m.has('strapped')) {
    g.lineStyle(4, IM.woodDark, alpha);
    g.lineBetween(x - r * 0.75, y - r * 0.35, x + r * 0.6, y + r * 0.75);
    g.fillStyle(G.gold, alpha);
    for (let i = 1; i < 5; i++) {
      const k = i / 5;
      g.fillCircle(x - r * 0.75 + r * 1.35 * k, y - r * 0.35 + r * 1.1 * k, 1.5);
    }
  }
  if (look.host === 'archer' && m.has('crossbow')) {
    g.fillStyle(IM.steel, 0.9 * alpha);
    g.fillEllipse(x, y + r * 0.45, r * 1.2, r * 0.5);
  }
  if (look.host === 'archer' && m.has('poacher')) {
    g.fillStyle(IM.fur, 0.9 * alpha);
    g.fillEllipse(x, y + r * 0.6, r * 1.5, r * 0.5);
    g.fillStyle(0x4a2a10, 0.9 * alpha);
    for (const dx of [-0.45, 0, 0.42]) g.fillCircle(x + r * dx, y + r * 0.6, 1.8);
  }
  drawCritterGlint(g, x, y, r, alpha);
}

/** Helmets, hats and trims — every mod adds something you can see. Rooted at the crown. */
export function paintChampionHead(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, look: ChampLook, t: number, alpha: number, face: number): void {
  const m = look.mods;
  const top = y - r * 0.78;
  const steelOr = (c: number): number => (look.rage ? IM.rage : c);
  switch (look.host) {
    case 'sword': {
      // A gold helm cap with a plume (a tall crest for the Gladiator).
      g.fillStyle(steelOr(G.goldDeep), alpha);
      g.beginPath();
      g.arc(x, y - r * 0.15, r * 0.98, Math.PI * 1.08, Math.PI * 1.92);
      g.closePath();
      g.fillPath();
      if (m.has('gladiator')) {
        for (let i = -4; i <= 4; i++) {
          const a = -Math.PI / 2 + i * 0.16;
          g.lineStyle(3, IM.plume, alpha);
          g.lineBetween(x + Math.cos(a) * r * 0.85, y - r * 0.15 + Math.sin(a) * r * 0.85, x + Math.cos(a) * r * 1.45, y - r * 0.15 + Math.sin(a) * r * 1.45);
        }
      } else {
        const sway = Math.sin(t * 3) * 2;
        g.fillStyle(IM.plume, alpha);
        g.fillEllipse(x - 3 + sway, top - 6, 7, 12);
      }
      if (m.has('tough')) {
        for (const sd of [-1, 1]) {
          g.fillStyle(IM.steel, alpha);
          g.fillEllipse(x + sd * r * 0.92, y - r * 0.05, r * 0.55, r * 0.38);
          g.fillStyle(0xffffff, 0.5 * alpha);
          g.fillCircle(x + sd * r * 0.92 - 1.5, y - r * 0.12, 1.4);
        }
      }
      if (m.has('chosen')) {
        g.lineStyle(2.4, IM.white, 0.9 * alpha);
        g.strokeEllipse(x, top - 10, r * 1.2, r * 0.36);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + t * 0.5;
          g.lineStyle(1.4, G.goldLit, 0.5 * alpha);
          g.lineBetween(x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15, x + Math.cos(a) * r * 1.6, y + Math.sin(a) * r * 1.6);
        }
      }
      break;
    }
    case 'archer': {
      if (m.has('crossbow')) {
        // A steel kettle hat.
        g.fillStyle(IM.steel, alpha);
        g.fillEllipse(x, top + 2, r * 2.2, r * 0.42);
        g.fillStyle(IM.steelDark, alpha);
        g.beginPath();
        g.arc(x, top + 2, r * 0.7, Math.PI, TAU);
        g.closePath();
        g.fillPath();
      } else if (m.has('poacher')) {
        // A fur cap with a tail.
        g.fillStyle(IM.fur, alpha);
        g.beginPath();
        g.arc(x, y - r * 0.3, r * 0.92, Math.PI * 1.05, Math.PI * 1.95);
        g.closePath();
        g.fillPath();
        g.fillStyle(0x4a2a10, alpha);
        g.fillEllipse(x + r * 0.9, top + 4 + Math.sin(t * 4) * 1.5, 6, 14);
      } else {
        // A pointed green hood, the tip trailing away from the aim.
        const back = face + Math.PI;
        g.fillStyle(IM.hood, alpha);
        g.beginPath();
        g.arc(x, y - r * 0.2, r * 0.95, Math.PI * 1.02, Math.PI * 1.98);
        g.closePath();
        g.fillPath();
        poly(g, [[x - r * 0.4, top + 2], [x + Math.cos(back) * r * 1.3, top - 4 + Math.sin(back) * 4], [x + r * 0.4, top + 2]], IM.hood, alpha);
      }
      if (m.has('speedy')) {
        for (const sd of [-1, 1]) {
          const fl = Math.sin(t * 14) * 0.2;
          for (let i = 0; i < 3; i++) {
            const a = -Math.PI / 2 + sd * (1.1 + i * 0.28 + fl);
            g.fillStyle(0xffffff, 0.95 * alpha);
            g.fillEllipse(x + Math.cos(a) * r * 1.05, y - r * 0.3 + Math.sin(a) * r * 0.9, 9, 4);
          }
        }
      }
      if (m.has('ninja')) {
        g.fillStyle(IM.ninja, alpha);
        g.fillRect(x - r * 0.95, y - r * 0.42, r * 1.9, r * 0.22);
        const back = face + Math.PI;
        g.lineStyle(2, IM.ninja, alpha);
        const tx = x + Math.cos(back) * r, ty = y - r * 0.32 + Math.sin(back) * r * 0.3;
        g.lineBetween(tx, ty, tx + Math.cos(back + 0.4) * 10, ty + Math.sin(back + 0.4) * 10 + Math.sin(t * 8) * 2);
        g.lineBetween(tx, ty, tx + Math.cos(back - 0.2) * 12, ty + Math.sin(back - 0.2) * 12 + Math.cos(t * 8) * 2);
      }
      if (m.has('sniper')) {
        g.lineStyle(1.6, G.gold, alpha);
        g.strokeCircle(x + r * 0.36, y - r * 0.12, r * 0.3);
        g.lineBetween(x + r * 0.62, y - r * 0.05, x + r * 0.8, y + r * 0.4);
      }
      break;
    }
    case 'gun': {
      if (m.has('commando')) {
        g.fillStyle(IM.plume, alpha);
        g.fillRect(x - r * 0.95, y - r * 0.62, r * 1.9, r * 0.24);
        const back = face + Math.PI;
        g.lineStyle(2.4, IM.plume, alpha);
        g.lineBetween(x + Math.cos(back) * r * 0.9, y - r * 0.5, x + Math.cos(back) * r * 1.4, y - r * 0.3 + Math.sin(t * 7) * 2);
      } else {
        // A wide-brimmed hat.
        g.fillStyle(IM.woodDark, alpha);
        g.fillEllipse(x, top + 3, r * 2.4, r * 0.4);
        g.fillStyle(IM.wood, alpha);
        g.fillRoundedRect(x - r * 0.6, top - r * 0.5, r * 1.2, r * 0.6, 4);
        g.fillStyle(G.gold, alpha);
        g.fillRect(x - r * 0.6, top - 1, r * 1.2, 2.4);
      }
      if (m.has('focus')) {
        g.fillStyle(IM.laser, 0.75 * alpha);
        g.fillCircle(x - r * 0.36, y - r * 0.18, r * 0.24);
        g.fillCircle(x + r * 0.36, y - r * 0.18, r * 0.24);
        g.lineStyle(1.4, IM.ninja, alpha);
        g.lineBetween(x - r * 0.95, y - r * 0.2, x + r * 0.95, y - r * 0.2);
      }
      if (m.has('barrage')) {
        g.fillStyle(G.gold, alpha);
        for (let i = 0; i < 4; i++) g.fillRect(x - r * 0.75 + i * r * 0.42, y + r * 0.72, 3, 5);
      }
      break;
    }
    case 'jugg': {
      // A great helm with a visor slit.
      g.fillStyle(steelOr(G.goldDeep), alpha);
      g.beginPath();
      g.arc(x, y - r * 0.05, r * 1.0, Math.PI * 1.02, Math.PI * 1.98);
      g.closePath();
      g.fillPath();
      g.fillStyle(0x1a1208, 0.85 * alpha);
      g.fillRect(x - r * 0.8, y - r * 0.5, r * 1.6, r * 0.16);
      if (m.has('berserker')) {
        for (const sd of [-1, 1]) {
          g.fillStyle(0xf4ead0, alpha);
          g.fillTriangle(x + sd * r * 0.7, top + 4, x + sd * r * 0.95, top + 8, x + sd * r * 1.35, top - 10);
        }
      }
      if (m.has('eternal')) {
        for (let i = -3; i <= 3; i++) {
          const a = -Math.PI / 2 + i * 0.3;
          g.fillStyle(IM.leaf, alpha);
          g.fillEllipse(x + Math.cos(a) * r * 1.02, y - r * 0.05 + Math.sin(a) * r * 1.02, 6, 3.5);
        }
        const k = (t * 0.8) % 1;
        g.fillStyle(0x8aff8a, (1 - k) * 0.8 * alpha);
        g.fillCircle(x + Math.sin(t * 2) * r * 0.6, y + r * 0.6 - k * r * 1.8, 1.8);
      }
      break;
    }
  }
}

/** The weapon in the right hand. */
export function paintChampionWeapon(g: Phaser.GameObjects.Graphics, hx: number, hy: number, ang: number, look: ChampLook, t: number, alpha: number): void {
  const m = look.mods;
  const a = ang + look.swing;
  switch (look.host) {
    case 'sword':
      if (m.has('gladiator')) drawPike(g, hx, hy, a, 58, alpha, m.has('sharpened') || m.has('chosen'));
      else drawSword(g, hx, hy, a, m.has('chosen') ? 38 : 32, alpha, m.has('sharpened') || m.has('chosen'), t);
      break;
    case 'archer':
      if (m.has('crossbow')) drawCrossbow(g, hx, hy, ang, alpha);
      else drawBow(g, hx, hy, ang, alpha, m.has('sniper'));
      break;
    case 'gun':
      if (m.has('commando')) drawMinigun(g, hx, hy, ang, alpha, look.spin);
      else drawPistol(g, hx, hy, ang, alpha, m.has('barrage'));
      if (m.has('focus')) {
        g.lineStyle(1, IM.laser, 0.35 * alpha);
        g.lineBetween(hx + Math.cos(ang) * 20, hy + Math.sin(ang) * 20, hx + Math.cos(ang) * 160, hy + Math.sin(ang) * 160);
      }
      break;
    case 'jugg':
      drawMace(g, hx, hy, a, alpha, m.has('flail'), t);
      break;
  }
}

/** Glow, shield dome and Martyrdom's light, under and over the body. */
export function paintChampionAura(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, look: ChampLook, t: number, alpha: number): void {
  if (look.blessed) {
    g.fillStyle(IM.violet, 0.16 * alpha);
    g.fillCircle(x, y, r * 1.7);
  }
  g.fillStyle(look.rage ? IM.rage : G.gold, 0.14 * alpha);
  g.fillCircle(x, y, r * 1.45);
  g.fillStyle(0x000000, 0.22 * alpha);
  g.fillEllipse(x, y + r + 2, r * 1.8, r * 0.5);
  if (look.shield > 0) {
    const k = Math.min(1, look.shield / 25);
    g.fillStyle(G.goldLit, 0.12 + 0.12 * k);
    g.fillCircle(x, y, r * 1.85);
    g.lineStyle(2, G.gold, 0.5 + 0.4 * k);
    g.strokeCircle(x, y, r * 1.85);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + t * 0.6;
      g.fillStyle(IM.white, 0.6 * k);
      g.fillCircle(x + Math.cos(a) * r * 1.85, y + Math.sin(a) * r * 1.85, 1.8);
    }
  }
}

export function paintChampionBright(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, bright: number, t: number): void {
  if (bright <= 0) return;
  const pulse = 1 + Math.sin(t * (10 + bright * 30)) * 0.12;
  g.fillStyle(IM.white, Math.min(0.9, 0.25 + bright * 0.65));
  g.fillCircle(x, y, r * (1 + bright * 1.4) * pulse);
  g.fillStyle(G.goldLit, 0.35 * bright);
  g.fillCircle(x, y, r * (1.6 + bright * 2.6) * pulse);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + t * 2;
    g.lineStyle(2, IM.white, 0.6 * bright);
    g.lineBetween(x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 1.2, x + Math.cos(a) * r * (2 + bright * 3), y + Math.sin(a) * r * (2 + bright * 3));
  }
}

/**
 * A champion drawn whole into one Graphics, without the rig — for the Creation screen's previews.
 * `s` scales it about (x, y).
 */
export function paintChampionStatic(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number, look: ChampLook, t: number, alpha = 1): void {
  const r = 17 * s * sizeOfLook(look);
  const face = 0.25;
  paintChampionAura(g, x, y, r, look, t, alpha);
  const lh = { x: x - r * 1.25, y: y + r * 0.45 + Math.sin(t * 2.2) * 1.5 };
  const rh = { x: x + r * 1.25, y: y + r * 0.3 + Math.sin(t * 2.2 + 1) * 1.5 };
  paintChampionBody(g, x, y, r, look, t, alpha);
  drawCritterEyes(g, x, y, r, face, alpha, { brow: look.rage ? 1 : 0 });
  paintChampionHead(g, x, y, r, look, t, alpha, face);
  if (look.host === 'archer') {
    if (look.mods.has('crossbow')) drawCrossbow(g, rh.x, rh.y, face, alpha);
    else drawBow(g, lh.x + r * 2.5, lh.y - r * 0.1, face, alpha, look.mods.has('sniper'));
  } else paintChampionWeapon(g, rh.x, rh.y, -0.6, look, t, alpha);
  drawCritterBall(g, lh.x, lh.y, r * 0.38, G.gold, alpha);
  drawCritterBall(g, rh.x, rh.y, r * 0.38, G.gold, alpha);
  if (look.host === 'sword' && look.mods.has('proficient')) {
    for (const h of [lh, rh]) { g.lineStyle(2, IM.blue, alpha); g.strokeCircle(h.x, h.y, r * 0.44); }
  }
}

export function sizeOfLook(look: ChampLook): number {
  if (look.lab) return look.lab.size;
  const m = look.mods;
  if (look.host === 'jugg') return 1.3;
  if (look.host === 'gun' && m.has('commando')) return 1.2;
  if (look.host === 'archer' && m.has('ninja')) return 0.75;
  if (look.host === 'sword' && m.has('chosen')) return 1.15;
  return 1;
}

/**
 * The champion rig: the shared ball hands and tracking eyes over a golden armour orb, with the
 * host's helmet and weapon and a visible trim for every mod. The kit feeds `look` every frame.
 */
export class ChampionAvatar extends BaseAvatar {
  look: ChampLook = blankLook();

  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) {
    super(scene, tint, depth, HANDS);
  }

  protected applyMastery(_on: boolean): void {}

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    if (this.look.lab) { paintAura(g, x, y, 17, this.look.lab.champ, this.t, alpha, this.tint); return; }
    inGold(this.tint, () => paintChampionAura(g, x, y, 17, this.look, this.t, alpha));
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    if (this.look.lab) { paintBody(g, x, y, 17, this.look.lab.champ, alpha); return; }
    inGold(this.tint, () => paintChampionBody(g, x, y, 17, this.look, this.t, alpha));
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    if (this.look.lab) { this.drawLab(g, x, y, alpha, this.look.lab.champ, this.look.lab.size); return; }
    inGold(this.tint, () => this.drawKit(g, x, y, alpha));
  }

  /** Hair or helmet, its own weapon, and hands the color of its skin over the golden ones. */
  private drawLab(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number, c: Champion, size: number): void {
    paintHead(g, x, y, 17, c, this.t, alpha, this.facing);
    // This layer is scaled about the body, and the hands are already where they should be.
    const hand = (i: number): [number, number] => [x + (this.armX[i] - x) / size, y + (this.armY[i] - y) / size], w = c.weapon, twin = !!w && (w.t === 'gauntlets' || (w.t === 'dagger' && !!w.gun)), fists = !!w && w.t === 'gauntlets' && !w.gun;
    if (!fists) for (const i of [0, 1]) drawCritterBall(g, ...hand(i), 7.4, dyeColor(c, 'skin'), alpha);
    if (w) for (const i of twin ? [0, 1] : [w.t === 'bow' && !w.gun ? 0 : 1]) paintGear(g, w, ...hand(i), this.facing + this.look.swing, 1, this.t, alpha);
    paintChampionBright(g, x, y, 17, this.look.bright, this.t);
  }

  /** Helmet, weapon and shine. */
  private drawKit(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const look = this.look;
    paintChampionHead(g, x, y, 17, look, this.t, alpha, this.facing);
    if (look.host === 'archer') {
      // The bow is held out in the left hand, toward the aim.
      paintChampionWeapon(g, this.armX[0], this.armY[0], this.facing, look, this.t, alpha);
    } else {
      paintChampionWeapon(g, this.armX[1], this.armY[1], this.facing, look, this.t, alpha);
    }
    if (look.host === 'sword' && look.mods.has('proficient')) {
      for (let i = 0; i < 2; i++) {
        g.lineStyle(2, IM.blue, alpha);
        g.strokeCircle(this.armX[i], this.armY[i], 8.2);
      }
    }
    paintChampionBright(g, x, y, 17, look.bright, this.t);
  }

  protected emitTrail(x: number, y: number): void {
    const d = this.scene.add.circle(x, y, 2, this.tint(IM.goldLit), 0.8).setDepth(3.2);
    this.scene.tweens.add({ targets: d, alpha: 0, scale: 0.3, duration: 360, onComplete: () => d.destroy() });
  }
}

// ── The god ──────────────────────────────────────────────────────────────────

/**
 * The golden god, drawn whole at (x, y) with radius `r`: rays, a halo, a robed orb, a crown, eyes
 * on `look`, and two ball hands (raised while it is creating).
 */
export function paintGod(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, look: number, t: number, creating: boolean, alpha = 1): void {
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + t * 0.15;
    const len = r * (2.1 + 0.35 * Math.sin(t * 2 + i));
    g.fillStyle(G.goldLit, 0.08 * alpha);
    g.fillTriangle(x, y, x + Math.cos(a - 0.09) * len, y + Math.sin(a - 0.09) * len, x + Math.cos(a + 0.09) * len, y + Math.sin(a + 0.09) * len);
  }
  g.fillStyle(G.gold, 0.12 * alpha);
  g.fillCircle(x, y, r * 1.6);
  g.lineStyle(3, IM.white, 0.75 * alpha);
  g.strokeCircle(x, y - r * 0.1, r * 1.25);
  // Robe hem falling away beneath.
  g.fillStyle(IM.white, 0.85 * alpha);
  g.fillTriangle(x - r * 0.8, y + r * 0.3, x + r * 0.8, y + r * 0.3, x + Math.sin(t * 1.4) * 4, y + r * 1.6);
  drawCritterOrb(g, x, y, r, G.gold, alpha);
  g.fillStyle(IM.white, 0.9 * alpha);
  g.fillEllipse(x, y + r * 0.55, r * 1.3, r * 0.5);
  drawCritterGlint(g, x, y, r, alpha);
  drawCritterEyes(g, x, y, r, look, alpha, { squint: 0.35 });
  // The crown.
  const cy = y - r * 0.82;
  g.fillStyle(G.goldDeep, alpha);
  g.fillRect(x - r * 0.62, cy - 2, r * 1.24, r * 0.22);
  for (let i = 0; i < 5; i++) {
    const px = x - r * 0.62 + (i + 0.5) * (r * 1.24 / 5);
    const h = i === 2 ? r * 0.55 : r * 0.38;
    g.fillStyle(G.gold, alpha);
    g.fillTriangle(px - r * 0.12, cy, px + r * 0.12, cy, px, cy - h);
    g.fillStyle(i === 2 ? 0xff3a5a : 0x5ad8ff, alpha);
    g.fillCircle(px, cy - h + 3, 2.2);
  }
  // Hands: raised to the stars while creating, resting otherwise.
  for (const sd of [-1, 1]) {
    const hx = x + sd * r * (creating ? 1.25 : 1.35);
    const hy = y + (creating ? -r * 0.7 + Math.sin(t * 3 + sd) * 3 : r * 0.35 + Math.sin(t * 2 + sd) * 2);
    drawCritterBall(g, hx, hy, r * 0.32, G.gold, alpha);
  }
}

/** A field of stars and a nebula for the Creation screen. */
export function paintStarfield(g: Phaser.GameObjects.Graphics, w: number, h: number, t: number, alpha: number): void {
  g.fillStyle(IM.space, 0.94 * alpha);
  g.fillRect(0, 0, w, h);
  const neb = [[0.2, 0.3, 0x3a1a6a], [0.75, 0.6, 0x1a3a6a], [0.5, 0.85, 0x5a3a10]] as const;
  for (const [nx, ny, c] of neb) {
    for (let k = 3; k >= 1; k--) {
      g.fillStyle(c, 0.12 * alpha);
      g.fillEllipse(w * nx + Math.sin(t * 0.1 + nx * 9) * 20, h * ny, w * 0.22 * k, h * 0.14 * k);
    }
  }
  for (let i = 0; i < 140; i++) {
    const sx = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
    const sy = ((Math.sin(i * 78.233) * 12345.678) % 1 + 1) % 1;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (0.8 + (i % 7) * 0.3) + i));
    g.fillStyle(i % 9 === 0 ? IM.goldLit : 0xffffff, tw * alpha);
    g.fillCircle(sx * w, sy * h, i % 13 === 0 ? 1.8 : 1);
  }
}

/** The portrait / menu rig for Immortality: the god itself, smaller. */
export class ImmortalityAvatar extends BaseAvatar {
  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) {
    super(scene, tint, depth, HANDS);
  }

  protected applyMastery(_on: boolean): void {}

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * TAU + this.t * 0.2;
      g.fillStyle(this.tint(IM.goldLit), 0.1 * a);
      g.fillTriangle(x, y, x + Math.cos(ang - 0.1) * 40, y + Math.sin(ang - 0.1) * 40, x + Math.cos(ang + 0.1) * 40, y + Math.sin(ang + 0.1) * 40);
    }
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    g.lineStyle(2, this.tint(IM.white), 0.7 * alpha);
    g.strokeCircle(x, y - 2, 22);
    drawCritterOrb(g, x, y, 17, this.tint(IM.gold), alpha);
    g.fillStyle(this.tint(IM.white), 0.9 * alpha);
    g.fillEllipse(x, y + 9, 22, 8);
    drawCritterGlint(g, x, y, 17, alpha);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const cy = y - 14;
    g.fillStyle(this.tint(IM.goldDeep), alpha);
    g.fillRect(x - 10, cy - 2, 20, 4);
    for (let i = 0; i < 5; i++) {
      const px = x - 10 + (i + 0.5) * 4;
      const h = i === 2 ? 9 : 6;
      g.fillStyle(this.tint(IM.gold), alpha);
      g.fillTriangle(px - 2, cy, px + 2, cy, px, cy - h);
    }
    g.fillStyle(0xff3a5a, alpha);
    g.fillCircle(x, cy - 7, 1.6);
  }
}
