import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';
import type { MasterLook } from './mastery/Brush';
import { leadMaster, leadMasterPlagued } from './mastery/Looks3';

/**
 * Lead — a shady gunman in a charcoal trench coat and a low fedora, who bends lead with magic.
 * A lead slug always hovers over his right hand; his collected guns float behind him. Everything
 * the kit draws lives here: the slug (and its reforming), the five guns, the thrown gun, the
 * shrapnel, rifle tracers, the blast and Bullet Builder's tactical shotgun and its intake.
 */

export type LeadColorFn = ColorFn;

export const LD = {
  coat: 0x2a2d33,
  coatLit: 0x40454e,
  coatDark: 0x15171b,
  hat: 0x1c1e22,
  hatLit: 0x34373d,
  band: 0x7a1f24,
  skin: 0x9ca3ad,
  skinDark: 0x6d747e,
  shirt: 0xc9ccd1,
  lead: 0x7d8591,
  leadLit: 0xc4cad3,
  leadDark: 0x464c55,
  magic: 0x8fa8ff,
  magicLit: 0xdce4ff,
  brass: 0xc9a24a,
  wood: 0x6b4423,
  woodLit: 0x92603a,
  gunmetal: 0x22252a,
  gunLit: 0x4b5058,
  flash: 0xffe6a0,
  fire: 0xff9a3a,
};

const LEAD_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.4, color: LD.magic, alpha: 0.18 },
    { r: 6, color: LD.coatDark, alpha: 1 },
    { r: 4.7, color: LD.gunmetal, alpha: 1, ox: -0.5, oy: -0.5 },
    { r: 1.6, color: LD.gunLit, alpha: 0.9, ox: -1.6, oy: -1.8 },
  ],
  eyeWhite: 0xd9dde3,
  eyePupil: 0x16181c,
  squash: { div: 15, x: 0.32, y: 0.2 },
};

export type GunType = 'pistol' | 'ar' | 'rifle' | 'shotgun' | 'mg' | 'flamer' | 'bazooka' | 'minigun' | 'sniper' | 'launcher';

// ── The gunman ──────────────────────────────────────────────────────────────

export class LeadAvatar extends BaseAvatar {
  /** 0…1 flare on a shot. Decays on its own. */
  flare = 0;
  /** 0…1: a cast being held (Lead Guide's aim, the needle going in). */
  charge = 0;
  /** Lead plagued: the lead has come through. */
  plagued = false;

  /** The Six-Shooter, and what is left of him once he is full of lead. A skin sets it to null. */
  protected masterForm: MasterLook | null = leadMaster;

  constructor(scene: Phaser.Scene, tint: LeadColorFn, depth = 6) {
    super(scene, tint, depth, LEAD_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 260);
    if (this.masterForm) this.masterForm = this.plagued ? leadMasterPlagued : leadMaster;
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(): void { /* The mastered gunman is another man: `masterForm`. */ }

  protected formPower(): number { return Math.max(this.flare, this.charge); }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    g.fillStyle(col(LD.coatDark), 0.45 * a);
    g.fillEllipse(x, y + 20, 38, 9);
    g.fillStyle(col(LD.magic), (0.06 + 0.2 * this.flare) * a);
    g.fillCircle(x, y, 27);
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // Lead-grey face over the whole orb, the coat painted over its lower half.
    g.fillStyle(col(LD.skinDark), alpha);
    g.fillCircle(x, y, 17.5);
    g.fillStyle(col(LD.skin), alpha);
    g.fillCircle(x - 0.6, y - 1, 15.8);
    // Stubble shadow along the jaw.
    g.fillStyle(col(LD.skinDark), 0.5 * alpha);
    g.fillEllipse(x, y + 3, 22, 6);
    // The trench coat: a dark lower half with an upturned collar either side of the face.
    g.fillStyle(col(LD.coat), alpha);
    g.beginPath();
    g.arc(x, y, 17.5, 0.08, Math.PI - 0.08);
    g.lineTo(x - 16, y + 3);
    g.lineTo(x - 9, y + 4);
    g.lineTo(x, y + 13);
    g.lineTo(x + 9, y + 4);
    g.lineTo(x + 16, y + 3);
    g.closePath();
    g.fillPath();
    // Shirt and a thin dark-red tie in the V.
    g.fillStyle(col(LD.shirt), alpha);
    g.fillTriangle(x - 5, y + 5, x + 5, y + 5, x, y + 12.5);
    g.fillStyle(col(LD.band), alpha);
    g.fillTriangle(x - 1.4, y + 6, x + 1.4, y + 6, x, y + 13);
    // Collar points standing up past the jaw.
    g.fillStyle(col(LD.coatLit), alpha);
    g.fillTriangle(x - 16.5, y + 1, x - 8, y + 4.5, x - 13, y - 5);
    g.fillTriangle(x + 16.5, y + 1, x + 8, y + 4.5, x + 13, y - 5);
    // Coat seam and two buttons.
    g.lineStyle(1, col(LD.coatDark), 0.9 * alpha);
    g.lineBetween(x, y + 13, x, y + 17);
    g.fillStyle(col(LD.coatDark), alpha);
    g.fillCircle(x - 4, y + 14.5, 0.9);
    g.fillCircle(x + 4, y + 14.5, 0.9);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const tilt = Math.cos(this.facing) >= 0 ? 1 : -1;
    // A low fedora: the brim sits just over the eyes and throws them in shadow.
    const by = y - 10.5;
    g.fillStyle(col(LD.coatDark), 0.35 * alpha);
    g.fillEllipse(x, by + 3, 30, 5);
    g.fillStyle(col(LD.hat), alpha);
    g.fillEllipse(x + tilt * 0.8, by, 40, 8.5);
    g.fillStyle(col(LD.hatLit), alpha);
    g.fillEllipse(x + tilt * 0.8, by - 1, 36, 4.5);
    // Crown with the pinch on top.
    g.fillStyle(col(LD.hat), alpha);
    g.fillRoundedRect(x - 11 + tilt, by - 13, 22, 13, { tl: 6, tr: 6, bl: 1, br: 1 });
    g.fillStyle(col(LD.hatLit), 0.6 * alpha);
    g.fillRoundedRect(x - 9 + tilt, by - 12, 7, 10, 3);
    g.lineStyle(1, col(LD.coatDark), 0.9 * alpha);
    g.lineBetween(x + tilt, by - 12.5, x + tilt * 1.5, by - 8);
    // The band.
    g.fillStyle(col(LD.band), alpha);
    g.fillRect(x - 11 + tilt, by - 4.5, 22, 3);
    // Lead motes always drifting round him — the magic that holds his guns up.
    for (let i = 0; i < 3; i++) {
      const ang = this.t * 0.9 + i * TAU / 3;
      const r = 23 + 2 * Math.sin(this.t * 2 + i);
      g.fillStyle(col(LD.magic), (0.25 + 0.2 * Math.sin(this.t * 3 + i)) * alpha);
      g.fillCircle(x + Math.cos(ang) * r, y + Math.sin(ang) * r * 0.55 + 4, 1.2);
    }
  }
}

// ── Shared drawing ──────────────────────────────────────────────────────────

/** For Lead's other art files. */
export { frame as gunFrame, poly as gunPoly };

/** A point `u` along `ang` and `v` across it (flipped so the grip always hangs down). */
function frame(x: number, y: number, ang: number): (u: number, v: number) => Phaser.Types.Math.Vector2Like {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const flip = c < 0 ? -1 : 1;
  return (u, v) => ({ x: x + c * u - s * v * flip, y: y + s * u + c * v * flip });
}

function poly(g: Phaser.GameObjects.Graphics, P: (u: number, v: number) => Phaser.Types.Math.Vector2Like, pts: number[], color: number, alpha: number): void {
  const out: Phaser.Types.Math.Vector2Like[] = [];
  for (let i = 0; i < pts.length; i += 2) out.push(P(pts[i], pts[i + 1]));
  g.fillStyle(color, alpha);
  g.fillPoints(out as Phaser.Math.Vector2[], true);
}

/** A lead slug pointing along `ang`, `s` its scale. */
export function drawSlug(
  g: Phaser.GameObjects.Graphics, col: LeadColorFn, x: number, y: number, ang: number, s: number, alpha: number,
): void {
  if (s <= 0.02 || alpha <= 0) return;
  const P = frame(x, y, ang);
  poly(g, P, [-5 * s, -2.6 * s, 2 * s, -2.6 * s, 5 * s, -1.4 * s, 6 * s, 0, 5 * s, 1.4 * s, 2 * s, 2.6 * s, -5 * s, 2.6 * s], col(LD.lead), alpha);
  poly(g, P, [-5 * s, -2.6 * s, -3.4 * s, -2.6 * s, -3.4 * s, 2.6 * s, -5 * s, 2.6 * s], col(LD.leadDark), alpha);
  const a = P(-3 * s, -1.4 * s);
  const b = P(4 * s, -1.1 * s);
  g.lineStyle(Math.max(0.8, 0.9 * s), col(LD.leadLit), 0.85 * alpha);
  g.lineBetween(a.x, a.y, b.x, b.y);
}

/** The slug hovering over the hand, ringed by the magic that holds it. `form` 0…1 while it reforms. */
export function drawHoverSlug(
  g: Phaser.GameObjects.Graphics, col: LeadColorFn, x: number, y: number, ang: number, t: number, form: number, alpha: number,
): void {
  const bob = Math.sin(t * 3.2) * 1.5;
  const yy = y + bob;
  if (form < 1) {
    // Reloading: molten droplets spiral in and the slug grows out of them.
    for (let i = 0; i < 7; i++) {
      const ph = (t * 1.4 + i / 7) % 1;
      const r = 22 * (1 - ph) + 3;
      const a = i * 0.9 + t * 4;
      g.fillStyle(col(i % 2 ? LD.leadLit : LD.fire), (0.35 + 0.5 * ph) * alpha);
      g.fillCircle(x + Math.cos(a) * r, yy + Math.sin(a) * r * 0.6, 1 + ph * 1.2);
    }
    g.fillStyle(col(LD.fire), 0.35 * (1 - form) * alpha);
    g.fillCircle(x, yy, 3 + 4 * form);
    g.lineStyle(1.2, col(LD.magic), 0.5 * alpha);
    g.beginPath();
    g.arc(x, yy, 9, -Math.PI / 2, -Math.PI / 2 + TAU * form);
    g.strokePath();
    drawSlug(g, col, x, yy, ang, 1.15 * form, alpha);
    return;
  }
  g.fillStyle(col(LD.magic), 0.14 * alpha);
  g.fillCircle(x, yy, 9);
  g.lineStyle(1, col(LD.magic), (0.35 + 0.2 * Math.sin(t * 5)) * alpha);
  g.strokeEllipse(x, yy + 5, 14, 4);
  drawSlug(g, col, x, yy, ang, 1.15, alpha);
}

/** A flying slug with its smear behind it. */
export function drawFlyingSlug(
  g: Phaser.GameObjects.Graphics, col: LeadColorFn, x: number, y: number, ang: number, trail: { x: number; y: number }[], back: boolean,
): void {
  for (let i = 1; i < trail.length; i++) {
    const k = i / trail.length;
    g.lineStyle(1 + 3 * k, col(back ? LD.magic : LD.leadLit), 0.4 * k);
    g.lineBetween(trail[i - 1].x, trail[i - 1].y, trail[i].x, trail[i].y);
  }
  if (back) {
    g.fillStyle(col(LD.magic), 0.25);
    g.fillCircle(x, y, 8);
  }
  drawSlug(g, col, x, y, ang, 1.3, 1);
}

/** One of the guns (or Bullet Builder's tactical shotgun), muzzle along `ang`. `t` turns a minigun's barrels. */
export function drawGun(
  g: Phaser.GameObjects.Graphics, col: LeadColorFn, type: GunType | 'tactical', x: number, y: number, ang: number,
  s: number, alpha: number, glow = 0, t = 0,
): void {
  const P = frame(x, y, ang);
  const S = (pts: number[]): number[] => pts.map((v) => v * s);
  if (glow > 0) {
    g.fillStyle(col(LD.magic), 0.18 * glow * alpha);
    g.fillCircle(x, y, 15 * s);
  }
  const metal = col(LD.gunmetal);
  const lit = col(LD.gunLit);
  const wood = col(LD.wood);
  const woodLit = col(LD.woodLit);
  switch (type) {
    case 'pistol':
      poly(g, P, S([-6, -3, 8, -3, 8, 0.5, -6, 0.5]), lit, alpha);          // slide
      poly(g, P, S([-6, 0.5, 4, 0.5, 4, 2, -6, 2]), metal, alpha);          // frame
      poly(g, P, S([-6, 1, -2, 1, -4, 8, -8, 8]), metal, alpha);            // grip
      poly(g, P, S([-1, 2, 2, 2, 1, 4.5]), metal, alpha);                   // trigger guard
      break;
    case 'ar':
      poly(g, P, S([-15, -1, -8, -3, -8, 2.5, -15, 4]), metal, alpha);      // stock
      poly(g, P, S([-8, -3, 8, -3, 8, 2, -8, 2]), lit, alpha);              // receiver
      poly(g, P, S([8, -1.6, 17, -1.6, 17, 0.4, 8, 0.4]), metal, alpha);    // barrel
      poly(g, P, S([-1, 2, 3, 2, 5, 9, 1, 9.5]), metal, alpha);             // curved mag
      poly(g, P, S([-6, 2, -3, 2, -4, 6.5, -7, 6.5]), metal, alpha);        // grip
      poly(g, P, S([-4, -4.6, 4, -4.6, 4, -3, -4, -3]), metal, alpha);      // carry rail
      break;
    case 'rifle':
      poly(g, P, S([-18, -1.5, -6, -2, -6, 2, -16, 4.5, -18, 4]), wood, alpha); // stock
      poly(g, P, S([-6, -2, 6, -2, 6, 1.8, -6, 1.8]), woodLit, alpha);       // fore-end
      poly(g, P, S([-6, -1.2, 22, -1.2, 22, 0.2, -6, 0.2]), metal, alpha);   // long barrel
      poly(g, P, S([-5, -5.5, 6, -5.5, 6, -3.2, -5, -3.2]), metal, alpha);   // scope
      poly(g, P, S([5, -6, 7, -6, 7, -2.8, 5, -2.8]), lit, alpha);
      poly(g, P, S([-4, 1.5, -2, 1.5, -2.5, 4, -4.5, 4]), metal, alpha);     // bolt / trigger
      break;
    case 'shotgun':
      poly(g, P, S([-16, -1, -7, -2.5, -7, 2.5, -15, 4.5]), wood, alpha);
      poly(g, P, S([-7, -2.6, 16, -2.6, 16, -0.4, -7, -0.4]), metal, alpha); // upper barrel
      poly(g, P, S([-7, -0.2, 16, -0.2, 16, 2, -7, 2]), lit, alpha);          // lower barrel
      poly(g, P, S([3, 2, 10, 2, 10, 4.4, 3, 4.4]), woodLit, alpha);          // pump
      break;
    case 'mg':
      poly(g, P, S([-14, -3, -6, -4.5, -6, 3.5, -14, 2]), metal, alpha);
      poly(g, P, S([-6, -4.5, 7, -4.5, 7, 3, -6, 3]), lit, alpha);             // receiver
      poly(g, P, S([7, -2.6, 20, -2.6, 20, 1, 7, 1]), metal, alpha);           // barrel jacket
      g.fillStyle(col(LD.coatDark), alpha);
      for (const u of [10, 13, 16]) { const p = P(u * s, -0.8 * s); g.fillCircle(p.x, p.y, 0.9 * s); }
      { const p = P(-1 * s, 6.5 * s); g.fillStyle(metal, alpha); g.fillCircle(p.x, p.y, 4.4 * s); } // drum
      { const p = P(-1 * s, 6.5 * s); g.fillStyle(col(LD.brass), alpha); g.fillCircle(p.x, p.y, 1.6 * s); }
      poly(g, P, S([16, 1, 17, 1, 15, 6, 14, 6]), metal, alpha);               // bipod leg
      break;
    case 'flamer':
      for (const [u, c] of [[-13, LD.band], [-7.4, 0xb3372a]] as const) {
        poly(g, P, S([u - 2.6, 1, u + 2.6, 1, u + 2.6, 12, u - 2.6, 12]), metal, alpha);          // fuel bottles
        poly(g, P, S([u - 1.8, 2, u + 1.8, 2, u + 1.8, 11, u - 1.8, 11]), col(c), alpha);
        poly(g, P, S([u - 1.8, 5, u + 1.8, 5, u + 1.8, 6.4, u - 1.8, 6.4]), col(LD.brass), alpha);
      }
      poly(g, P, S([-16, -3, 5, -3, 5, 2, -16, 2]), lit, alpha);                // body
      poly(g, P, S([5, -2, 17, -2, 17, 0.4, 5, 0.4]), metal, alpha);            // pipe
      poly(g, P, S([17, -3.4, 21, -4, 21, 2.4, 17, 1.8]), col(LD.brass), alpha); // nozzle
      poly(g, P, S([-2, 2, 1, 2, 0, 7, -3.4, 7]), metal, alpha);                // grip
      { const p = P(22.5 * s, -0.8 * s), w = Math.sin(t * 30) * 0.5;             // pilot light
        g.fillStyle(col(LD.fire), 0.9 * alpha); g.fillCircle(p.x, p.y, (2 + w) * s);
        g.fillStyle(0xffffff, 0.8 * alpha); g.fillCircle(p.x, p.y, 0.9 * s); }
      break;
    case 'bazooka':
      poly(g, P, S([-22, -5.4, -17, -4, -17, 3, -22, 4.4]), metal, alpha);      // venturi
      poly(g, P, S([-17, -4, 17, -4, 17, 3, -17, 3]), col(0x4a5a3a), alpha);    // tube
      poly(g, P, S([-17, -4, 17, -4, 17, -2.2, -17, -2.2]), col(0x6f8256), alpha);
      poly(g, P, S([-8, -4, -5, -4, -5, 3, -8, 3]), col(LD.brass), alpha);      // bands
      poly(g, P, S([8, -4, 11, -4, 11, 3, 8, 3]), col(LD.brass), alpha);
      poly(g, P, S([17, -5, 20, -5, 20, 4, 17, 4]), metal, alpha);              // lip
      poly(g, P, S([20, -3.4, 24, -2.4, 27, -0.5, 24, 1.4, 20, 2.4]), col(LD.band), alpha); // the rocket's nose
      poly(g, P, S([-1, -8.6, 5, -8.6, 5, -4, 3, -4, 3, -6.6, -1, -6.6]), metal, alpha);    // sight
      poly(g, P, S([-3, 3, 0, 3, -1, 9, -4.4, 9]), metal, alpha);
      break;
    case 'minigun': {
      poly(g, P, S([-15, -5.4, -2, -5.4, -2, 4.4, -15, 4.4]), lit, alpha);      // motor
      poly(g, P, S([-15, -5.4, -2, -5.4, -2, -3.2, -15, -3.2]), metal, alpha);
      poly(g, P, S([-12, 4.4, -4, 4.4, -3, 11, -13, 11]), col(0x4a5a3a), alpha); // ammo box
      for (let i = 0; i < 3; i++) poly(g, P, S([-11 + i * 2.4, 6, -9.8 + i * 2.4, 6, -9.8 + i * 2.4, 9.6, -11 + i * 2.4, 9.6]), col(LD.brass), alpha);
      poly(g, P, S([-2, -4, 2, -4, 2, 3, -2, 3]), metal, alpha);
      for (let i = 0; i < 6; i++) {                                             // barrels, going round
        const a = t * 26 + i * TAU / 6, v = -0.5 + Math.sin(a) * 3.2, near = Math.cos(a) > 0;
        poly(g, P, S([2, v - 0.9, 22, v - 0.9, 22, v + 0.9, 2, v + 0.9]), near ? col(LD.lead) : col(LD.leadDark), alpha);
      }
      poly(g, P, S([13, -4.6, 15, -4.6, 15, 3.6, 13, 3.6]), metal, alpha);      // clamp
      poly(g, P, S([-9, -9, 0, -9, 0, -7.4, -9, -7.4]), metal, alpha);          // carry handle
      break;
    }
    case 'sniper':
      poly(g, P, S([-22, -1.6, -8, -3, -8, 2.4, -20, 5, -22, 4.4]), metal, alpha);   // stock
      poly(g, P, S([-18, 0.6, -12, -0.6, -12, 1.4, -18, 3]), col(LD.coatLit), alpha);
      poly(g, P, S([-8, -3, 7, -3, 7, 2.2, -8, 2.2]), lit, alpha);                   // receiver
      poly(g, P, S([7, -1.8, 30, -1.5, 30, 0.1, 7, 0.4]), metal, alpha);             // a very long barrel
      poly(g, P, S([30, -3, 35, -3, 35, 1.6, 30, 1.6]), lit, alpha);                 // brake
      poly(g, P, S([-8, -8.4, 7, -7.4, 7, -4.6, -8, -4]), metal, alpha);             // scope
      { const p = P(7.4 * s, -6 * s); g.fillStyle(col(LD.magic), alpha); g.fillCircle(p.x, p.y, 1.9 * s); g.fillStyle(0xffffff, 0.9 * alpha); g.fillCircle(p.x, p.y, 0.8 * s); }
      poly(g, P, S([-2, 2.2, 2, 2.2, 2.6, 7, -1.4, 7]), metal, alpha);               // mag
      poly(g, P, S([19, 0.2, 20.4, 0.2, 17.4, 7.6, 16, 7.6]), lit, alpha);           // bipod
      break;
    case 'launcher':
      poly(g, P, S([-16, -1, -8, -2.5, -8, 2.5, -15, 5]), wood, alpha);
      { const p = P(-2 * s, 0.4 * s); g.fillStyle(metal, alpha); g.fillCircle(p.x, p.y, 7.4 * s);                    // drum
        g.fillStyle(lit, alpha); g.fillCircle(p.x, p.y, 6 * s);
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + ang, q = { x: p.x + Math.cos(a) * 3.7 * s, y: p.y + Math.sin(a) * 3.7 * s }; g.fillStyle(col(i % 2 ? 0x6f8256 : LD.brass), alpha); g.fillCircle(q.x, q.y, 1.5 * s); } }
      poly(g, P, S([5, -3.6, 17, -3.6, 17, 3.2, 5, 3.2]), metal, alpha);        // fat barrel
      poly(g, P, S([5, -3.6, 17, -3.6, 17, -1.6, 5, -1.6]), lit, alpha);
      poly(g, P, S([17, -4.4, 19, -4.4, 19, 4, 17, 4]), col(LD.brass), alpha);
      poly(g, P, S([-8, 6, -5, 6, -6, 11, -9, 11]), metal, alpha);
      break;
    case 'tactical':
      poly(g, P, S([-17, -2, -8, -3, -8, 3, -12, 3, -17, 6]), metal, alpha);   // folding stock
      poly(g, P, S([-8, -3.4, 9, -3.4, 9, 2.4, -8, 2.4]), lit, alpha);          // receiver
      poly(g, P, S([9, -3, 24, -3, 24, 0.2, 9, 0.2]), metal, alpha);            // barrel
      poly(g, P, S([9, 0.4, 21, 0.4, 21, 2.6, 9, 2.6]), metal, alpha);          // tube mag
      poly(g, P, S([11, 2.6, 18, 2.6, 18, 5.4, 11, 5.4]), lit, alpha);          // pump
      poly(g, P, S([-5, 2.4, -2, 2.4, -3, 8, -6.5, 8]), metal, alpha);          // pistol grip
      poly(g, P, S([-4, -5.6, 6, -5.6, 6, -3.4, -4, -3.4]), metal, alpha);      // rail
      { const p = P(24 * s, -1.4 * s); g.fillStyle(col(LD.coatDark), alpha); g.fillCircle(p.x, p.y, 2 * s); }
      break;
  }
  // A cold glint along the top.
  const a = P(-4 * s, -3.2 * s);
  const b = P(6 * s, -3.2 * s);
  g.lineStyle(0.8, col(LD.leadLit), 0.4 * alpha);
  g.lineBetween(a.x, a.y, b.x, b.y);
}

/** Where a gun's muzzle is, for flashes and shots. */
export function gunMuzzle(type: GunType | 'tactical', x: number, y: number, ang: number, s: number): { x: number; y: number } {
  const len = { pistol: 8, ar: 17, rifle: 22, shotgun: 16, mg: 20, flamer: 22, bazooka: 24, minigun: 22, sniper: 35, launcher: 19, tactical: 24 }[type] * s;
  return { x: x + Math.cos(ang) * len, y: y + Math.sin(ang) * len };
}

export function drawMuzzleFlash(
  g: Phaser.GameObjects.Graphics, col: LeadColorFn, x: number, y: number, ang: number, k: number, size: number,
): void {
  const f = 1 - k;
  if (f <= 0) return;
  const P = frame(x, y, ang);
  poly(g, P, [0, -3 * size, 10 * size * f + 4, 0, 0, 3 * size], col(LD.fire), 0.85 * f);
  poly(g, P, [0, -1.6 * size, 6 * size * f + 2, 0, 0, 1.6 * size], col(LD.flash), f);
  g.fillStyle(col(LD.flash), 0.5 * f);
  g.fillCircle(x, y, 3 * size * f + 1);
}

/** A shrapnel fragment: a jagged scrap of lead; streaked when it moves fast. */
export function drawShard(
  g: Phaser.GameObjects.Graphics, col: LeadColorFn, x: number, y: number, ang: number, spin: number, speed: number,
  recalled: boolean, alpha: number,
): void {
  if (speed > 120) {
    const len = Math.min(18, speed / 40);
    g.lineStyle(2, col(recalled ? LD.magic : LD.leadLit), 0.45 * alpha);
    g.lineBetween(x, y, x - Math.cos(ang) * len, y - Math.sin(ang) * len);
  }
  if (recalled) {
    g.fillStyle(col(LD.magic), 0.22 * alpha);
    g.fillCircle(x, y, 6);
  }
  const P = frame(x, y, spin);
  poly(g, P, [-3.4, -1.8, 0.5, -3, 3.6, -0.6, 2, 2.4, -2.6, 2], col(LD.lead), alpha);
  poly(g, P, [-3.4, -1.8, 0.5, -3, 0, -0.5], col(LD.leadLit), 0.9 * alpha);
}

/** A rifle's hitscan line. */
export function drawTracer(
  g: Phaser.GameObjects.Graphics, col: LeadColorFn, x0: number, y0: number, x1: number, y1: number, k: number,
): void {
  const f = 1 - k;
  if (f <= 0) return;
  g.lineStyle(6, col(LD.fire), 0.18 * f);
  g.lineBetween(x0, y0, x1, y1);
  g.lineStyle(2, col(LD.flash), 0.9 * f);
  g.lineBetween(x0, y0, x1, y1);
}

/** A thrown gun going off: a hot flash, a ring of torn metal and smoke. */
export function drawBlast(
  g: Phaser.GameObjects.Graphics, col: LeadColorFn, x: number, y: number, r: number, k: number, seed: number,
): void {
  const f = 1 - k;
  if (f <= 0) return;
  g.fillStyle(col(LD.coatDark), 0.35 * f);
  g.fillCircle(x, y, r * (0.7 + 0.5 * k));
  g.fillStyle(col(LD.fire), 0.6 * f * f);
  g.fillCircle(x, y, r * (0.35 + 0.5 * k));
  g.fillStyle(col(LD.flash), 0.9 * f * f * f);
  g.fillCircle(x, y, r * 0.3);
  g.lineStyle(3 * f + 1, col(LD.leadLit), 0.8 * f);
  g.strokeCircle(x, y, r * (0.4 + 0.7 * k));
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + seed;
    const d = r * (0.3 + 0.9 * k);
    g.lineStyle(2, col(LD.lead), 0.8 * f);
    g.lineBetween(x + Math.cos(a) * d * 0.7, y + Math.sin(a) * d * 0.7, x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
}

/** Bullet Builder's intake: a cone of air dragged into the shotgun's barrel. */
export function drawIntake(
  g: Phaser.GameObjects.Graphics, col: LeadColorFn, x: number, y: number, dir: number, radius: number, half: number,
  t: number, fade: number, held: number,
): void {
  g.fillStyle(col(LD.magic), 0.07 * fade);
  g.slice(x, y, radius, dir - half, dir + half, false);
  g.fillPath();
  g.lineStyle(1.2, col(LD.magic), 0.4 * fade);
  for (const e of [-1, 1]) {
    g.lineBetween(x, y, x + Math.cos(dir + e * half) * radius, y + Math.sin(dir + e * half) * radius);
  }
  for (let i = 0; i < 12; i++) {
    const ph = (t * 1.8 + i / 12) % 1;
    const a = dir + (((i * 0.618) % 1) - 0.5) * 2 * half * (1 - ph * 0.8);
    const r0 = radius * (1 - ph);
    const r1 = Math.max(10, r0 - 22);
    g.lineStyle(1.4, col(i % 3 ? LD.leadLit : LD.magic), 0.6 * fade * (0.4 + ph));
    g.lineBetween(x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1);
  }
  // The swallowed hoard churning in the magazine — one mote per round held.
  for (let i = 0; i < Math.min(held, 24); i++) {
    const a = t * 6 + i * 1.7;
    g.fillStyle(col(i % 2 ? LD.brass : LD.leadLit), 0.8 * fade);
    g.fillCircle(x + Math.cos(a) * 9, y + Math.sin(a) * 5, 1.4);
  }
}

/** The ring under the selected gun. */
export function drawSelectRing(g: Phaser.GameObjects.Graphics, col: LeadColorFn, x: number, y: number, t: number): void {
  g.lineStyle(1.4, col(LD.magicLit), 0.55 + 0.25 * Math.sin(t * 6));
  g.strokeCircle(x, y, 15);
  g.lineStyle(1, col(LD.magic), 0.3);
  g.strokeCircle(x, y, 18);
}
