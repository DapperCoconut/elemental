import type Phaser from 'phaser';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb, shadeDark, shadeLight, TAU } from '../elements/kits/ElementVisuals';
import { type Champion, dyeColor, type Gear, gearColor, gearGlow } from './Champion';
import { WEAPON_MAP, WOOD_MAP } from './Parts';

/**
 * A High Lab champion as the fights draw it: the house's round body, in the colors, armor, hair and weapon it was given
 * in the lab (where it is blocky: `LabModels.ts`). The avatar, the Creation screen, the customize menu and the nexus
 * all paint through here.
 */
type G = Phaser.GameObjects.Graphics;
type Tint = (c: number) => number;
const plain: Tint = (c) => c;

function poly(g: G, p: readonly (readonly [number, number])[], c: number, a: number): void {
  g.fillStyle(c, a); g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); g.closePath(); g.fillPath();
}

/** A held weapon: the hand at (x, y), pointing along `ang`, `k` times its ordinary size. */
export function paintGear(g: G, gear: Gear, x: number, y: number, ang: number, k: number, t: number, alpha = 1): void {
  const def = WEAPON_MAP.get(gear.t); if (!def) return;
  const metal = gearColor(gear), lit = shadeLight(metal, 0.4), dark = shadeDark(metal, 0.4), glow = gearGlow(gear), wood = gear.h ? WOOD_MAP.get(gear.h)!.color : dark;
  const c = Math.cos(ang), s = Math.sin(ang), at = (u: number, v: number): [number, number] => [x + (c * u - s * v) * k, y + (s * u + c * v) * k];
  const line = (u0: number, v0: number, u1: number, v1: number, w: number, col: number, a = 1): void => { const p = at(u0, v0), q = at(u1, v1); g.lineStyle(w * k, col, a * alpha); g.lineBetween(p[0], p[1], q[0], q[1]); };
  const shape = (pts: readonly (readonly [number, number])[], col: number, a = 1): void => poly(g, pts.map(([u, v]) => at(u, v)), col, a * alpha);
  const dot = (u: number, v: number, r: number, col: number, a = 1): void => { const p = at(u, v); g.fillStyle(col, a * alpha); g.fillCircle(p[0], p[1], r * k); };
  const ring = (u: number, v: number, r: number, w: number, col: number, from = 0, to = TAU, a = 1): void => { const p = at(u, v); g.lineStyle(w * k, col, a * alpha); g.beginPath(); g.arc(p[0], p[1], r * k, ang + from, ang + to); g.strokePath(); };
  if (glow !== undefined) { const p = 0.1 + 0.04 * Math.sin(t * 4), far = def.shape === 'dagger' || def.shape === 'fist' || def.shape === 'wand' ? 18 : 34; for (let u = 4; u <= far; u += 5) dot(u, 0, 8, glow, p); }

  if (gear.gun) {
    const long = { bow: 40, spear: 36, crossbow: 30, sword: 30, greatsword: 30, staff: 32 }[gear.t] ?? 22, fat = { greatsword: 9, hammer: 9, mace: 8, axe: 6, flail: 7 }[gear.t] ?? 4.6;
    shape([[-3, 1], [3, 1], [1, 10], [-5, 10]], wood); // the grip
    shape([[-4, -fat / 2], [long * 0.55, -fat / 2], [long * 0.55, fat / 2 + 1], [-4, fat / 2 + 1]], metal);
    line(-3, -fat / 2 + 0.8, long * 0.5, -fat / 2 + 0.8, 1, lit, 0.9);
    const barrels = gear.t === 'trident' ? [-3, 0, 3] : gear.t === 'dagger' || gear.t === 'wand' ? [-2, 2] : [0];
    for (const b of barrels) { line(long * 0.5, b, long, b, fat * (barrels.length > 1 ? 0.5 : 0.62), dark); line(long * 0.5, b - 0.6, long - 1, b - 0.6, 1, lit, 0.8); }
    if (gear.t === 'mace') shape([[long - 4, -4], [long + 4, -8], [long + 4, 8], [long - 4, 4]], metal);
    if (gear.t === 'flail') for (let i = 0; i < 5; i++) dot(long - 2, Math.sin(t * 9 + i * 1.26) * 3.4, 1.3, lit);
    if (gear.t === 'hammer' || gear.t === 'chakram') { dot(6, 5, 5, dark); dot(6, 5, 3, metal); }
    if (gear.t === 'bow') { line(4, -5, 16, -5, 3.4, 0x201c28); dot(16.5, -5, 1.8, 0x70d8ff); }
    if (gear.t === 'scythe') ring(long, -6, 9, 2, lit, 0.4, 2.2);
    if (gear.t === 'sword' || gear.t === 'katana') shape([[long * 0.5, 3], [long + 6, 3], [long * 0.5, 7]], lit);
    if (gear.t === 'staff' || gear.t === 'spear') { dot(long, 0, 3, glow ?? 0xffffff, 0.9); dot(long * 0.55, 0, 2, glow ?? 0xffffff, 0.7); }
    if (gear.t === 'whip') ring(long + 2, 2, 4, 1.8, lit, -1.6, 1.8);
    if (gear.t === 'gauntlets') { dot(2, 0, 6.5, metal); dot(8, 0, 3.4, 0x201c28); }
    return;
  }
  switch (def.shape) {
    case 'blade': case 'dagger': case 'great': {
      const len = def.shape === 'dagger' ? 18 : def.shape === 'great' ? 44 : 33, w = def.shape === 'great' ? 4.6 : def.shape === 'dagger' ? 2.3 : 2.9;
      line(-6, 0, 4, 0, 3, wood);
      shape([[4, -w], [len - w * 2, -w * 0.9], [len, 0], [len - w * 2, w * 0.9], [4, w]], metal); shape([[4, 0], [len - 2, 0], [len - w * 2, w * 0.9], [4, w]], dark, 0.55); line(6, -w * 0.4, len - 6, -w * 0.4, 1, lit);
      line(4, -w - 3.5, 4, w + 3.5, 2.6, dark); dot(-7, 0, 2, lit); break;
    }
    case 'curved': line(-8, 0, 4, 0, 2.8, wood); shape([[4, -2], [16, -3.4], [28, -7.4], [36, -12], [30, -3.6], [17, 1], [4, 1.8]], metal); line(6, -1.4, 28, -6.2, 1, lit); dot(4.4, 0, 3.4, dark); break;
    case 'spear': line(-16, 0, 34, 0, 2.6, wood); shape([[32, -3.6], [47, 0], [32, 3.6], [35, 0]], metal); line(35, 0, 45, 0, 1, lit); line(31, -3, 31, 3, 2, dark); break;
    case 'trident': line(-16, 0, 32, 0, 2.6, wood); line(32, -7, 32, 7, 2.4, metal); for (const v of [-7, 0, 7]) shape([[31, v - 1.6], [45 + (v ? 0 : 3), v], [31, v + 1.6]], v ? metal : lit); break;
    case 'axe': line(-9, 0, 31, 0, 3, wood); shape([[20, -2], [18, -12], [27, -15], [35, -10], [33, -2]], metal); shape([[18, -12], [27, -15], [35, -10], [33, -8], [27, -12], [19.4, -9.6]], lit); shape([[21, 2], [23, 6], [30, 6], [32, 2]], dark); break;
    case 'hammer': line(-9, 0, 30, 0, 3.2, wood); shape([[23, -11], [36, -11], [36, 11], [23, 11]], metal); shape([[23, -11], [36, -11], [36, -7.5], [23, -7.5]], lit); shape([[23, 7.5], [36, 7.5], [36, 11], [23, 11]], dark); break;
    case 'mace': line(-7, 0, 25, 0, 3, wood); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; line(29, 0, 29 + Math.cos(a) * 9.6, Math.sin(a) * 9.6, 2.6, dark); } dot(29, 0, 6.6, metal); dot(27, -2, 2.4, lit); break;
    case 'flail': { line(-7, 0, 18, 0, 3, wood); const b = Math.sin(t * 3.1) * 7; for (let i = 1; i < 5; i++) dot(18 + i * 3.6, b * (i / 5), 1.5, lit); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + t; line(38, b, 38 + Math.cos(a) * 9, b + Math.sin(a) * 9, 2, dark); } dot(38, b, 6.2, metal); dot(36.4, b - 2, 2, lit); break; }
    case 'scythe': line(-13, 2, 33, -2, 2.8, wood); shape([[31, -3], [38, -11], [34, -21], [22, -29], [28, -19], [28, -9]], metal); line(35, -14, 24, -27, 1.2, lit); break;
    case 'whip': { line(-6, 0, 8, 0, 3.4, wood); let p = at(8, 0); for (let i = 1; i <= 12; i++) { const q = at(8 + i * 3.2, Math.sin(i * 0.7 - t * 5) * i * 0.8); g.lineStyle((3 - i * 0.17) * k, i % 2 ? metal : dark, alpha); g.lineBetween(p[0], p[1], q[0], q[1]); p = q; } g.fillStyle(lit, alpha); g.fillCircle(p[0], p[1], 1.8 * k); break; }
    case 'bow': ring(-3, 0, 19, 3.4, wood, -1.15, 1.15); { const u = -3 + Math.cos(1.15) * 19, v = Math.sin(1.15) * 19; line(u, -v, u, v, 1, 0xf4f0e8, 0.8); for (const q of [-1, 1]) dot(u, v * q, 2.4, metal); line(u - 2, 0, 20, 0, 1.6, metal); shape([[20, -2.6], [26, 0], [20, 2.6]], lit); } break;
    case 'crossbow': line(-8, 0, 23, 0, 4.4, wood); ring(9, 0, 14, 3, metal, -1.2, 1.2); { const u = 9 + Math.cos(1.2) * 14, v = Math.sin(1.2) * 14; line(u, -v, 2, 0, 1, 0xf4f0e8, 0.8); line(u, v, 2, 0, 1, 0xf4f0e8, 0.8); } line(3, 0, 27, 0, 1.6, lit); break;
    case 'staff': line(-20, 0, 29, 0, 3, wood); ring(35, 0, 7, 2.4, metal, 0.5, TAU - 0.5); dot(35, 0, 4 + Math.sin(t * 4) * 0.5, glow ?? lit); dot(34, -1.2, 1.5, 0xffffff, 0.9); break;
    case 'wand': line(-4, 0, 17, 0, 2.6, wood); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + t * 0.7; shape([[22 + Math.cos(a) * 6.4, Math.sin(a) * 6.4], [22 + Math.cos(a + 1.9) * 2.6, Math.sin(a + 1.9) * 2.6], [22 + Math.cos(a - 1.9) * 2.6, Math.sin(a - 1.9) * 2.6]], metal); } dot(22, 0, 2.6, glow ?? lit); break;
    case 'ring': ring(12, 0, 11, 4, metal); ring(12, 0, 12.6, 1.2, lit); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + t * 2; shape([[12 + Math.cos(a) * 12, Math.sin(a) * 12], [12 + Math.cos(a + 0.3) * 17.4, Math.sin(a + 0.3) * 17.4], [12 + Math.cos(a + 0.42) * 12, Math.sin(a + 0.42) * 12]], lit); } break;
    case 'fist': dot(3, 0, 8, dark); dot(3, 0, 6.8, metal); for (const v of [-4, 0, 4]) dot(9.4, v, 2.2, lit); line(-3, -5, -3, 5, 2.6, dark); break;
  }
}

export interface LabLookState { champ: Champion; tint?: Tint; /** Extra turn of the weapon, for a swing. */ swing: number; bright: number }

/** Behind the body: the aura it was given. */
export function paintAura(g: G, x: number, y: number, r: number, c: Champion, t: number, alpha: number, tint: Tint = plain): void {
  const col = tint(dyeColor(c, 'power')), lit = shadeLight(col, 0.45), rnd = (i: number): number => (((Math.sin(i * 91.7) * 4371.3) % 1) + 1) % 1;
  switch (c.look.aura) {
    case 'glow': for (let i = 3; i > 0; i--) { g.fillStyle(col, 0.1 * alpha); g.fillCircle(x, y, r * (1 + i * 0.28 + 0.05 * Math.sin(t * 3))); } break;
    case 'flame': for (let i = 0; i < 11; i++) { const a = -Math.PI / 2 + (i / 10 - 0.5) * 4.4, f = 0.6 + 0.4 * Math.sin(t * 9 + i * 2.1), bx = x + Math.cos(a) * r * 0.92, by = y + Math.sin(a) * r * 0.92; poly(g, [[bx - r * 0.24, by + r * 0.1], [bx + Math.cos(a) * r * 0.4, by - r * (0.5 + 0.6 * f)], [bx + r * 0.24, by + r * 0.1]], i % 2 ? col : lit, 0.6 * alpha); } break;
    case 'stars': for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + t * 0.8, d = r * (1.5 + 0.2 * Math.sin(t * 2 + i)), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.8, q = r * (0.12 + 0.07 * Math.sin(t * 6 + i * 2)); g.fillStyle(lit, 0.95 * alpha); g.fillTriangle(px - q, py, px + q, py, px, py - q * 2.3); g.fillTriangle(px - q, py, px + q, py, px, py + q * 2.3); } break;
    case 'smoke': for (let i = 0; i < 9; i++) { const f = (t * 0.5 + rnd(i)) % 1; g.fillStyle(shadeDark(col, 0.55), 0.34 * (1 - f) * alpha); g.fillCircle(x + (rnd(i + 20) - 0.5) * r * 2.2 + Math.sin(t * 2 + i) * r * 0.2, y + r * 0.7 - f * r * 2.3, r * (0.25 + f * 0.5)); } break;
    case 'spark': for (let i = 0; i < 5; i++) { const k = Math.floor(t * 11) + i * 13; if (rnd(k) < 0.4) continue; const a = rnd(k + 1) * TAU; let px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; g.lineStyle(Math.max(1, r * 0.09), lit, 0.9 * alpha); for (let j = 1; j < 4; j++) { const nx = x + Math.cos(a + (rnd(k + j * 3) - 0.5) * 0.7) * r * (1 + j * 0.24), ny = y + Math.sin(a + (rnd(k + j * 5) - 0.5) * 0.7) * r * (1 + j * 0.24); g.lineBetween(px, py, nx, ny); px = nx; py = ny; } } break;
    case 'petal': for (let i = 0; i < 9; i++) { const f = (t * 0.28 + rnd(i)) % 1, a = f * TAU + i, px = x + Math.cos(a) * r * 1.6 * (0.6 + 0.4 * rnd(i + 3)), py = y - r * 1.5 + f * r * 3; g.fillStyle(i % 2 ? col : lit, 0.85 * Math.sin(f * Math.PI) * alpha); g.fillEllipse(px, py, r * 0.3, r * 0.15); } break;
    case 'halo': g.lineStyle(Math.max(1.4, r * 0.15), lit, 0.95 * alpha); g.strokeEllipse(x, y - r * 1.55 + Math.sin(t * 2) * r * 0.06, r * 1.35, r * 0.42); g.lineStyle(Math.max(3, r * 0.4), col, 0.2 * alpha); g.strokeEllipse(x, y - r * 1.55, r * 1.35, r * 0.42); break;
  }
}

/** The body: skin above, shirt and trousers wrapped round the bottom of the orb, plates over them. */
export function paintBody(g: G, x: number, y: number, r: number, c: Champion, alpha: number): void {
  const skin = dyeColor(c, 'skin'), shirt = dyeColor(c, 'shirt'), pants = dyeColor(c, 'pants');
  drawCritterOrb(g, x, y, r, skin, alpha);
  const band = (from: number, to: number, col: number, a = 1, squash = 0.98): void => {
    // The slice of the orb between two heights, as shares of its radius.
    const p: [number, number][] = []; const n = 14;
    for (let i = 0; i <= n; i++) { const h = from + ((to - from) * i) / n; p.push([x + Math.sqrt(Math.max(0, 1 - h * h)) * r * squash, y + h * r * squash]); }
    for (let i = n; i >= 0; i--) { const h = from + ((to - from) * i) / n; p.push([x - Math.sqrt(Math.max(0, 1 - h * h)) * r * squash, y + h * r * squash]); }
    poly(g, p, col, a * alpha);
  };
  band(0.3, 0.72, shirt); band(0.3, 0.38, shadeLight(shirt, 0.3), 0.8); band(0.72, 0.99, pants); band(0.7, 0.75, shadeDark(pants, 0.5), 0.9);
  const { chest, legs } = c.armor;
  if (legs) { const m = gearColor(legs); band(0.72, 0.99, m); band(0.72, 0.79, shadeLight(m, 0.4), 0.9); g.lineStyle(1, shadeDark(m, 0.5), alpha); g.lineBetween(x, y + r * 0.74, x, y + r * 0.96); }
  if (chest) {
    const m = gearColor(chest), glow = gearGlow(chest); band(0.2, 0.7, m); band(0.2, 0.3, shadeLight(m, 0.45), 0.9); band(0.6, 0.7, shadeDark(m, 0.35), 0.9);
    g.lineStyle(Math.max(1, r * 0.07), shadeDark(m, 0.45), alpha); g.beginPath(); g.arc(x, y + r * 0.1, r * 0.46, 0.5, Math.PI - 0.5); g.strokePath();
    for (const s of [-1, 1]) { g.fillStyle(shadeDark(m, 0.3), alpha); g.fillCircle(x + s * r * 0.92, y + r * 0.2, r * 0.27); g.fillStyle(shadeLight(m, 0.25), alpha); g.fillCircle(x + s * r * 0.9, y + r * 0.15, r * 0.18); }
    if (glow !== undefined) { g.fillStyle(glow, 0.9 * alpha); g.fillCircle(x, y + r * 0.44, r * 0.13); g.fillStyle(glow, 0.3 * alpha); g.fillCircle(x, y + r * 0.44, r * 0.25); }
  }
  // Feet.
  const boots = c.armor.boots, foot = boots ? gearColor(boots) : shadeDark(pants, 0.35);
  for (const s of [-1, 1]) drawCritterBall(g, x + s * r * 0.46, y + r * 0.98, r * 0.3, foot, alpha);
  drawCritterGlint(g, x, y, r, alpha);
}

/** Over the face: hair or helmet, and whatever the face is up to. */
export function paintHead(g: G, x: number, y: number, r: number, c: Champion, t: number, alpha: number, face: number): void {
  const hair = dyeColor(c, 'hair'), lit = shadeLight(hair, 0.3), ex = x + Math.cos(face) * r * 0.2, ey = y - r * 0.18, cap = (h: number, col: number): void => { g.fillStyle(col, alpha); g.beginPath(); g.arc(x, y, r * 1.03, -Math.PI / 2 - h, -Math.PI / 2 + h); g.closePath(); g.fillPath(); };
  const helm = c.armor.helm;
  if (!helm) switch (c.look.hair) {
    case 'short': cap(1.05, hair); g.lineStyle(Math.max(1, r * 0.08), lit, 0.8 * alpha); g.beginPath(); g.arc(x, y, r * 0.86, -2.2, -1.3); g.strokePath(); break;
    case 'spiky': cap(0.95, hair); for (let i = -2; i <= 2; i++) { const a = -Math.PI / 2 + i * 0.4; poly(g, [[x + Math.cos(a - 0.24) * r * 0.9, y + Math.sin(a - 0.24) * r * 0.9], [x + Math.cos(a + 0.1) * r * 1.62, y + Math.sin(a + 0.1) * r * 1.62], [x + Math.cos(a + 0.24) * r * 0.9, y + Math.sin(a + 0.24) * r * 0.9]], i % 2 ? lit : hair, alpha); } break;
    case 'long': cap(1.12, hair); for (const s of [-1, 1]) { g.fillStyle(hair, alpha); g.fillEllipse(x + s * r * 0.96, y + r * 0.22, r * 0.44, r * 1.35); g.fillStyle(lit, 0.6 * alpha); g.fillEllipse(x + s * r * 0.99, y + r * 0.05, r * 0.14, r * 0.8); } break;
    case 'bun': cap(1, hair); drawCritterBall(g, x, y - r * 1.2, r * 0.38, hair, alpha); break;
    case 'mohawk': for (let i = -3; i <= 3; i++) { const a = -Math.PI / 2 + i * 0.2; poly(g, [[x + Math.cos(a - 0.15) * r * 0.85, y + Math.sin(a - 0.15) * r * 0.85], [x + Math.cos(a) * r * (1.75 - Math.abs(i) * 0.12), y + Math.sin(a) * r * (1.75 - Math.abs(i) * 0.12)], [x + Math.cos(a + 0.15) * r * 0.85, y + Math.sin(a + 0.15) * r * 0.85]], i % 2 ? hair : lit, alpha); } break;
    case 'curly': for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i / 8 - 0.5) * 2.7; g.fillStyle(i % 2 ? hair : lit, alpha); g.fillCircle(x + Math.cos(a) * r * 0.98, y + Math.sin(a) * r * 0.98, r * 0.34); } break;
    case 'crown': { const b = y - r * 0.72; g.fillStyle(0xd8a020, alpha); g.fillRect(x - r * 0.66, b - r * 0.1, r * 1.32, r * 0.24); for (let i = 0; i < 5; i++) { const px = x + (i - 2) * r * 0.3; poly(g, [[px - r * 0.15, b - r * 0.08], [px, b - r * (i === 2 ? 0.72 : 0.5)], [px + r * 0.15, b - r * 0.08]], 0xffd34a, alpha); g.fillStyle(i % 2 ? 0x5ad8ff : 0xff3a5a, alpha); g.fillCircle(px, b + r * 0.03, r * 0.07); } break; }
  } else {
    const m = gearColor(helm), glow = gearGlow(helm); cap(1.28, shadeDark(m, 0.35)); g.fillStyle(m, alpha); g.beginPath(); g.arc(x, y, r * 0.95, -Math.PI / 2 - 1.2, -Math.PI / 2 + 1.2); g.closePath(); g.fillPath();
    g.lineStyle(Math.max(1.2, r * 0.13), shadeLight(m, 0.5), alpha); g.beginPath(); g.arc(x, y, r * 0.78, -2.3, -1.4); g.strokePath();
    g.lineStyle(Math.max(1.4, r * 0.16), shadeDark(m, 0.5), alpha); g.lineBetween(x - r * 0.9, y - r * 0.36, x + r * 0.9, y - r * 0.36);
    poly(g, [[x - r * 0.12, y - r * 0.9], [x, y - r * 1.5], [x + r * 0.12, y - r * 0.9]], glow ?? shadeLight(m, 0.3), alpha); void t;
  }
  const line = (x0: number, y0: number, x1: number, y1: number, w: number, col = 0x2a1a10): void => { g.lineStyle(Math.max(1, r * w), col, alpha); g.lineBetween(ex + x0 * r, ey + y0 * r, ex + x1 * r, ey + y1 * r); };
  const mouth = (up: number, w = 0.2): void => { g.lineStyle(Math.max(1, r * 0.08), 0x4a2018, alpha); g.beginPath(); if (up >= 0) g.arc(ex, ey + r * 0.22, r * w, 0.35, Math.PI - 0.35); else g.arc(ex, ey + r * 0.6, r * w, Math.PI + 0.4, -0.4); g.strokePath(); };
  switch (c.look.face) {
    case 'smile': mouth(1); break;
    case 'stern': line(-0.6, -0.42, -0.14, -0.22, 0.1); line(0.6, -0.42, 0.14, -0.22, 0.1); mouth(-1); break;
    case 'grin': g.fillStyle(0xffffff, alpha); g.fillRoundedRect(ex - r * 0.28, ey + r * 0.24, r * 0.56, r * 0.18, r * 0.06); g.lineStyle(1, 0x4a2018, 0.9 * alpha); g.strokeRoundedRect(ex - r * 0.28, ey + r * 0.24, r * 0.56, r * 0.18, r * 0.06); break;
    case 'shades': for (const s of [-1, 1]) { g.fillStyle(0x14121a, alpha); g.fillRoundedRect(ex + s * r * 0.36 - r * 0.29, ey - r * 0.2, r * 0.58, r * 0.38, r * 0.1); g.fillStyle(0xffffff, 0.4 * alpha); g.fillRect(ex + s * r * 0.36 - r * 0.18, ey - r * 0.13, r * 0.16, r * 0.08); } line(-0.1, -0.08, 0.1, -0.08, 0.08, 0x14121a); mouth(1, 0.16); break;
    case 'patch': g.fillStyle(0x1c1820, alpha); g.fillEllipse(ex + r * 0.37, ey, r * 0.5, r * 0.48); line(-0.95, -0.42, 0.85, -0.08, 0.07, 0x1c1820); mouth(-1, 0.16); break;
    case 'scar': line(0.22, -0.4, 0.55, 0.4, 0.07, 0xa03030); line(0.24, -0.02, 0.5, -0.1, 0.05, 0xa03030); mouth(1, 0.14); break;
    case 'sleepy': for (const s of [-1, 1]) { g.fillStyle(shadeDark(dyeColor(c, 'skin'), 0.15), alpha); g.fillRect(ex + s * r * 0.38 - r * 0.28, ey - r * 0.28, r * 0.56, r * 0.26); } mouth(1, 0.1); break;
    case 'mask': g.fillStyle(shadeDark(dyeColor(c, 'shirt'), 0.3), alpha); g.fillRoundedRect(x - r * 0.78, y + r * 0.04, r * 1.56, r * 0.34, r * 0.12); line(-0.5, 0.36, 0.5, 0.36, 0.04, 0xffffff); break;
  }
}

/** One standing still, for menus. `s` 1 is the size it has in a fight. */
export function paintLabChampion(g: G, x: number, y: number, s: number, c: Champion, size: number, t: number, alpha = 1, tint: Tint = plain): void {
  const r = 17 * s * size, bob = Math.sin(t * 2.2) * 1.4 * s, hands = [[x - r * 1.22, y + r * 0.42 + bob], [x + r * 1.22, y + r * 0.3 - bob]] as const, skin = dyeColor(c, 'skin');
  g.fillStyle(0x000000, 0.28 * alpha); g.fillEllipse(x, y + r * 1.28, r * 2, r * 0.46);
  paintAura(g, x, y, r, c, t, alpha, tint); paintBody(g, x, y, r, c, alpha); drawCritterEyes(g, x, y, r, 0.25, alpha); paintHead(g, x, y, r, c, t, alpha, 0.25);
  if (c.weapon) { const twin = c.weapon.t === 'gauntlets' || (c.weapon.gun && c.weapon.t === 'dagger'); paintGear(g, c.weapon, hands[1][0], hands[1][1], twin ? -0.2 : -0.75, s * size, t, alpha); if (twin) paintGear(g, c.weapon, hands[0][0], hands[0][1], Math.PI + 0.2, s * size, t, alpha); }
  for (const [hx, hy] of hands) if (c.weapon?.t !== 'gauntlets' || c.weapon.gun) drawCritterBall(g, hx, hy, r * 0.38, skin, alpha);
}
