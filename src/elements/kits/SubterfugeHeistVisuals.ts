import Phaser from 'phaser';
import { SUB, SubColorFn, banknoteLayered } from './SubterfugeVisuals';

/**
 * Painters for Subterfuge's guns and his Heist: the Tommy gun he pulls out, the rounds that leave it,
 * the red and black trails, the six vaults, the security cameras and the cash that comes out.
 *
 * As in `SubterfugeCrewVisuals`, nothing here owns a game object: each function draws one frame into a
 * Graphics the caller owns, and every colour goes through `tint` so a skin recolours the lot.
 */

type G = Phaser.GameObjects.Graphics;
interface Pt { x: number; y: number }
type At = (lx: number, ly: number) => Pt;
const TAU = Math.PI * 2;

function poly(g: G, pts: Pt[]): void {
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.fillPath();
}
function frame(cx: number, cy: number, angle: number): At {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return (lx, ly) => ({ x: cx + lx * cos - ly * sin, y: cy + lx * sin + ly * cos });
}
function box(g: G, at: At, x0: number, y0: number, x1: number, y1: number): void {
  poly(g, [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)]);
}
function twinkle(g: G, x: number, y: number, r: number): void {
  const w = r * 0.26;
  poly(g, [{ x: x - r, y }, { x, y: y - w }, { x: x + r, y }, { x, y: y + w }]);
  poly(g, [{ x, y: y - r }, { x: x + w, y }, { x, y: y + r }, { x: x - w, y }]);
}

// ── Trails ────────────────────────────────────────────────────────────────

export interface TrailPoint { x: number; y: number; at: number }
export const BLADE_TRAIL_MS = 260;

/** Drop what has faded, then remember where the blade is now. */
export function pushTrail(trail: TrailPoint[], x: number, y: number, now: number): void {
  trimTrail(trail, now);
  trail.push({ x, y, at: now });
}
export function trimTrail(trail: TrailPoint[], now: number): void {
  while (trail.length && now - trail[0].at > BLADE_TRAIL_MS) trail.shift();
}

/** A blade's wake: a black ribbon with a hot edge, and a red and a black strand winding round each other down it. */
export function drawBladeTrail(g: G, tint: SubColorFn, trail: TrailPoint[], now: number, alpha: number, wide = 1): void {
  if (trail.length < 2) return;
  let run = 0;
  for (let i = trail.length - 1; i > 0; i--) {
    const a = trail[i], b = trail[i - 1];
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    if (len < 0.5) continue;
    const ka = Math.max(0, 1 - (now - a.at) / BLADE_TRAIL_MS), kb = Math.max(0, 1 - (now - b.at) / BLADE_TRAIL_MS);
    const nx = -dy / len, ny = dx / len;
    const band = (half: number, color: number, al: number): void => {
      g.fillStyle(tint(color), al * alpha);
      poly(g, [
        { x: a.x + nx * half * ka, y: a.y + ny * half * ka }, { x: b.x + nx * half * kb, y: b.y + ny * half * kb },
        { x: b.x - nx * half * kb, y: b.y - ny * half * kb }, { x: a.x - nx * half * ka, y: a.y - ny * half * ka },
      ]);
    };
    band(8.5 * wide, SUB.blood, 0.5 * ka);
    band(5.6 * wide, SUB.ink, 0.85 * ka);
    // The two strands, in short steps so the twist stays round at 1350px a second.
    const steps = Math.max(1, Math.round(len / 7));
    for (let s = 0; s < steps; s++) {
      const u0 = s / steps, u1 = (s + 1) / steps;
      const w0 = Math.sin((run + len * u0) * 0.075) * 6 * wide, w1 = Math.sin((run + len * u1) * 0.075) * 6 * wide;
      const k0 = ka + (kb - ka) * u0, k1 = ka + (kb - ka) * u1;
      const strand = (sign: number, color: number, width: number, al: number): void => {
        g.lineStyle(width * k0, tint(color), al * k0 * alpha);
        g.lineBetween(
          a.x + dx * u0 + nx * w0 * k0 * sign, a.y + dy * u0 + ny * w0 * k0 * sign,
          a.x + dx * u1 + nx * w1 * k1 * sign, a.y + dy * u1 + ny * w1 * k1 * sign);
      };
      strand(-1, SUB.ink, 3.6 * wide, 0.95);
      strand(1, SUB.scarlet, 2.6 * wide, 1);
    }
    run += len;
  }
}

// ── Bullets ───────────────────────────────────────────────────────────────

/** `house` red and black, `silver` for the rounds that were paid for, `crew` the same as house and a size down. */
export type RoundStyle = 'house' | 'silver' | 'crew';

/** One round at (x, y) with `len` px of trail behind it. `head` false once it has hit: the trail finishes on its own. */
export function drawRound(
  g: G, tint: SubColorFn, x: number, y: number, angle: number, len: number,
  style: RoundStyle, t: number, alpha: number, head = true,
): void {
  const at = frame(x, y, angle);
  const s = style === 'crew' ? 0.78 : 1;
  const silver = style === 'silver';
  const taper = (half: number, l: number, color: number, a: number): void => {
    g.fillStyle(tint(color), a * alpha);
    poly(g, [at(0, -half), at(-l, 0), at(0, half)]);
  };
  if (len > 2) {
    if (silver) {
      // Polished: a cold halo, a bright core, and glints shaken loose along it.
      taper(6.5, len * 1.15, SUB.haze, 0.28);
      taper(4, len, SUB.steel, 0.75);
      taper(1.9, len * 0.85, SUB.white, 1);
      g.lineStyle(1, tint(SUB.steelHi), 0.8 * alpha);
      for (const side of [-1, 1]) {
        g.beginPath();
        for (let i = 0; i <= 8; i++) {
          const k = i / 8, p = at(-k * len, Math.sin(k * 9 - t * 40) * 5 * (1 - k * 0.6) * side);
          if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
        }
        g.strokePath();
      }
      g.fillStyle(tint(SUB.white), 0.95 * alpha);
      for (let i = 1; i <= 3; i++) {
        const p = at(-len * (i / 3.4), Math.sin(i * 2.7 + x * 0.05) * 5);
        twinkle(g, p.x, p.y, 4.6 - i);
      }
    } else {
      // Black smoke with a red wire through it.
      taper(5.4 * s, len, SUB.blood, 0.35);
      taper(4.2 * s, len * 0.96, SUB.ink, 0.95);
      taper(1.9 * s, len * 0.8, SUB.scarlet, 1);
      g.fillStyle(tint(SUB.ink), 0.9 * alpha);
      for (let i = 1; i <= 2; i++) {
        const p = at(-len * (0.4 + i * 0.24), Math.sin(i * 4 + (x + y) * 0.07) * 4 * s);
        g.fillCircle(p.x, p.y, (2.2 - i * 0.5) * s);
      }
    }
  }
  if (!head) return;
  // The slug itself: a jacket, a band and a nose.
  const L = 7 * s, H = 2.7 * s;
  g.fillStyle(tint(silver ? SUB.haze : SUB.blood), 0.5 * alpha);
  const mid = at(1, 0);
  g.fillCircle(mid.x, mid.y, 6 * s);
  g.fillStyle(tint(silver ? SUB.steel : SUB.ink), alpha);
  box(g, at, -L, -H, L * 0.3, H);
  g.fillStyle(tint(silver ? SUB.white : SUB.scarlet), alpha);
  poly(g, [at(L * 0.3, -H), at(L * 1.25, 0), at(L * 0.3, H)]);
  g.fillStyle(tint(silver ? SUB.steelHi : SUB.crimson), alpha);
  box(g, at, -L * 0.7, -H, -L * 0.35, H);
  g.fillStyle(tint(SUB.white), (silver ? 0.95 : 0.55) * alpha);
  box(g, at, -L * 0.2, -H * 0.75, L * 0.5, -H * 0.3);
}

// ── The Tommy gun ─────────────────────────────────────────────────────────

/** How far down the aim line the muzzle sits, and where the two hands hold it (local to the body, y on the under side). */
export const TOMMY_MUZZLE = 56;
export const TOMMY_GRIP: Pt = { x: 20, y: 8 };
export const TOMMY_FORE: Pt = { x: 38, y: 7 };

/**
 * The boss's own Tommy gun, held out along `angle` from his middle. `out` 0..1 is it coming from under the coat;
 * `firedAgoMs` drives the kick, the drum and the flash. `silver` when Luxury Rounds are in it.
 */
export function drawTommyGun(
  g: G, tint: SubColorFn, x: number, y: number, angle: number, t: number, alpha: number,
  o: { out: number; firedAgoMs: number; silver: boolean; empty: boolean; mastered: boolean },
): void {
  const side = Math.cos(angle) < 0 ? -1 : 1;
  const fired = o.firedAgoMs < 90;
  const kick = fired ? 4 * (1 - o.firedAgoMs / 90) : 0;
  const a = alpha * Math.min(1, o.out * 2);
  // Out of the coat: it swings up from the hip and grows to full length.
  const at0 = frame(x, y + 3, angle + (1 - o.out) * 1.5 * side);
  const k = 0.45 + 0.55 * o.out;
  const w: At = (lx, ly) => at0((lx - kick) * k, ly * side * k);
  const trim = o.silver ? SUB.steelHi : o.mastered ? SUB.gold : SUB.brass;

  g.fillStyle(tint(SUB.ink), a * 0.5);
  poly(g, [w(4, 3), w(TOMMY_MUZZLE, 1), w(TOMMY_MUZZLE, 6), w(4, 12)]);
  // Stock, in walnut with a grain line and a steel butt.
  g.fillStyle(tint(SUB.wood), a);
  poly(g, [w(2, -2), w(17, -3.4), w(17, 2.6), w(12, 4), w(2, 8)]);
  g.fillStyle(tint(SUB.graphite), a);
  poly(g, [w(0, -2.4), w(2.6, -2.4), w(2.6, 8.4), w(0, 8.4)]);
  g.lineStyle(0.9, tint(SUB.ink), a * 0.5);
  const g0 = w(4, 2.6), g1 = w(16, -0.6);
  g.lineBetween(g0.x, g0.y, g1.x, g1.y);
  // Pistol grip and the vertical foregrip.
  g.fillStyle(tint(SUB.wood), a);
  poly(g, [w(18, 2), w(22.5, 2), w(20.5, 12), w(16, 11)]);
  poly(g, [w(36, 2), w(41, 2), w(40.5, 11), w(37, 11)]);
  // Receiver, with a bolt that runs back on every round.
  g.fillStyle(tint(SUB.ink), a);
  box(g, w, 15.5, -4.6, 37, 3.6);
  g.fillStyle(tint(SUB.graphite), a);
  box(g, w, 16.5, -3.8, 36, 2.6);
  g.fillStyle(tint(SUB.steel), a);
  const bolt = fired ? -5 * (1 - o.firedAgoMs / 90) : 0;
  box(g, w, 28 + bolt, -6.6, 31 + bolt, -3.6);
  g.lineStyle(1.2, tint(trim), a);
  const r0 = w(17, -3), r1 = w(35.5, -3);
  g.lineBetween(r0.x, r0.y, r1.x, r1.y);
  // Barrel: cooling fins, then the compensator and front sight.
  g.fillStyle(tint(SUB.ink), a);
  box(g, w, 37, -2.6, 52, 2);
  g.fillStyle(tint(SUB.steel), a);
  box(g, w, 37, -1.7, 52, 0.6);
  g.fillStyle(tint(SUB.graphite), a);
  for (let i = 0; i < 5; i++) box(g, w, 38 + i * 2.3, -3.2, 39.1 + i * 2.3, 2.6);
  g.fillStyle(tint(SUB.ink), a);
  box(g, w, 51, -3.4, TOMMY_MUZZLE, 2.8);
  g.fillStyle(tint(trim), a);
  box(g, w, 52.2, -3.4, 53.4, 2.8);
  box(g, w, 49.6, -6, 51, -2.6);
  // The drum.
  if (!o.empty) {
    const d = w(29, 8.6), R = 7.4 * k;
    g.fillStyle(tint(SUB.ink), a);
    g.fillCircle(d.x, d.y, R);
    g.fillStyle(tint(o.silver ? SUB.steelHi : SUB.steel), a);
    g.fillCircle(d.x, d.y, R * 0.82);
    g.fillStyle(tint(o.silver ? SUB.steel : SUB.graphite), a);
    g.fillCircle(d.x, d.y, R * 0.64);
    const turn = fired ? t * 26 : 0.4;
    g.fillStyle(tint(o.silver ? SUB.white : trim), a);
    for (let i = 0; i < 6; i++) {
      const an = turn + (i / 6) * TAU;
      g.fillCircle(d.x + Math.cos(an) * R * 0.45, d.y + Math.sin(an) * R * 0.45, R * 0.13);
    }
    g.fillStyle(tint(SUB.crimson), a);
    g.fillCircle(d.x, d.y, R * 0.2);
  }
  // Muzzle flash, red with a black heart; silver when the rounds are.
  if (fired && o.out > 0.8) {
    const p = 1 - o.firedAgoMs / 90;
    const m = w(TOMMY_MUZZLE + kick, -0.3);
    const mf = frame(m.x, m.y, angle);
    const star = (r: number, color: number, al: number): void => {
      g.fillStyle(tint(color), al * a);
      const spin = (Math.floor(o.firedAgoMs / 30) + Math.floor(t * 12)) * 0.5;
      poly(g, Array.from({ length: 10 }, (_, i) => {
        const an = (i / 10) * TAU + (i % 2 ? 0 : spin * 0.1), rr = r * (i % 2 ? 0.42 : 1);
        return mf(Math.cos(an) * rr * 1.25 + r * 0.55, Math.sin(an) * rr * 0.75);
      }));
    };
    star(17 * p, o.silver ? SUB.haze : SUB.blood, 0.75);
    star(12 * p, o.silver ? SUB.steelHi : SUB.flame, 0.9);
    star(6 * p, SUB.white, 1);
  }
}

// ── The vaults ────────────────────────────────────────────────────────────

/** Half the width of the safe each amount of cash buys. */
export const VAULT_R = [36, 40, 45, 50, 55, 60] as const;

export interface VaultLook {
  tier: number;
  /** 1 whole, 0 broken. */
  hp: number;
  /** 0 shut … 1 swung right open. */
  open: number;
  /** ms since the last hit, for the flash. */
  hitAgoMs: number;
  /** Turns the wheel. */
  spin: number;
}

/**
 * The safe, front on, centred on (x, y). Every note put in shows: an office safe, then a bolted one, a wheel-locked
 * strongbox, a bank vault, a chained vault, and last a gilded one behind lasers with its alarms turning.
 */
export function drawVault(g: G, tint: SubColorFn, x: number, y: number, t: number, alpha: number, o: VaultLook): void {
  const n = Phaser.Math.Clamp(Math.round(o.tier), 0, 5);
  const R = VAULT_R[n], H = R * 0.92;
  const hurt = o.hitAgoMs < 110 ? 1 - o.hitAgoMs / 110 : 0;
  const jx = hurt * Math.sin(t * 90) * 2;
  x += jx;
  const shell = [SUB.graphite, SUB.slate, SUB.ashDark, SUB.slate, SUB.charcoal, SUB.ink][n];
  const plate = [SUB.ashDark, SUB.graphite, SUB.ash, SUB.steel, SUB.steel, SUB.brass][n];
  const trim = n >= 5 ? SUB.gold : n >= 3 ? SUB.brass : SUB.steel;

  // Shadow, and for the big ones the slab it stands in.
  g.fillStyle(tint(SUB.ink), 0.45 * alpha);
  g.fillEllipse(x, y + H + 5, R * 2.5, 14);
  if (n >= 3) {
    g.fillStyle(tint(SUB.ink), alpha);
    g.fillRoundedRect(x - R - 9, y - H - 7, R * 2 + 18, H * 2 + 14, 6);
    g.fillStyle(tint(SUB.graphite), alpha);
    g.fillRoundedRect(x - R - 7, y - H - 5, R * 2 + 14, H * 2 + 10, 5);
    // Masonry courses.
    g.lineStyle(1, tint(SUB.ink), 0.55 * alpha);
    for (let i = 1; i < 6; i++) {
      const yy = y - H - 5 + (i * (H * 2 + 10)) / 6;
      g.lineBetween(x - R - 7, yy, x - R, yy);
      g.lineBetween(x + R, yy, x + R + 7, yy);
    }
  } else {
    g.fillStyle(tint(SUB.ink), alpha);
    for (const sx of [-1, 1]) g.fillRoundedRect(x + sx * R * 0.72 - 6, y + H - 2, 12, 8, 2);
  }

  // The body.
  g.fillStyle(tint(SUB.ink), alpha);
  g.fillRoundedRect(x - R - 1.5, y - H - 1.5, R * 2 + 3, H * 2 + 3, 7);
  g.fillStyle(tint(shell), alpha);
  g.fillRoundedRect(x - R, y - H, R * 2, H * 2, 6);
  g.fillStyle(tint(SUB.white), 0.09 * alpha);
  g.fillRoundedRect(x - R + 3, y - H + 3, R * 2 - 6, H * 0.5, 4);
  g.lineStyle(n >= 5 ? 3 : 2, tint(trim), 0.9 * alpha);
  g.strokeRoundedRect(x - R + 3, y - H + 3, R * 2 - 6, H * 2 - 6, 5);

  // Rivets: more of them the more it cost.
  if (n >= 1) {
    const per = 2 + n;
    for (let i = 0; i <= per; i++) {
      const u = -1 + (2 * i) / per;
      for (const s of [-1, 1]) {
        for (const p of [{ x: x + u * (R - 7), y: y + s * (H - 7) }, { x: x + s * (R - 7), y: y + u * (H - 7) }]) {
          g.fillStyle(tint(SUB.ink), 0.7 * alpha);
          g.fillCircle(p.x + 0.6, p.y + 0.8, 2.1);
          g.fillStyle(tint(trim), alpha);
          g.fillCircle(p.x, p.y, 1.7);
        }
      }
    }
  }
  // Hazard stripes along the foot of the serious ones.
  if (n >= 4) {
    g.fillStyle(tint(SUB.gold), alpha);
    g.fillRect(x - R + 10, y + H - 15, R * 2 - 20, 7);
    g.fillStyle(tint(SUB.ink), alpha);
    for (let i = 0; i < 9; i++) {
      const sx = x - R + 12 + i * ((R * 2 - 26) / 9);
      poly(g, [{ x: sx, y: y + H - 8 }, { x: sx + 5, y: y + H - 15 }, { x: sx + 9, y: y + H - 15 }, { x: sx + 4, y: y + H - 8 }]);
    }
  }

  const round = n >= 2;
  const D = R * (round ? 0.7 : 0.74), DH = round ? D : H * 0.76;
  const hx = x - D;

  // Inside: only worth painting once the door has moved.
  if (o.open > 0.02) {
    const glow = 0.75 + 0.25 * Math.sin(t * 7);
    g.fillStyle(tint(SUB.gold), 0.25 * o.open * glow * alpha);
    g.fillCircle(x, y, R * 1.55);
    g.fillStyle(tint(SUB.ink), alpha);
    if (round) g.fillCircle(x, y, D); else g.fillRect(x - D, y - DH, D * 2, DH * 2);
    g.fillStyle(tint(SUB.gold), 0.55 * glow * alpha);
    if (round) g.fillCircle(x, y, D * 0.86); else g.fillRect(x - D + 4, y - DH + 4, D * 2 - 8, DH * 2 - 8);
    for (let row = 0; row < 3; row++) {
      for (let i = -1 - (row < 2 ? 0 : -1); i <= 1; i++) {
        drawCashBundle(g, tint, x + i * D * 0.44, y + D * 0.5 - row * D * 0.34, 0, D * 0.023 + 0.25, t, alpha);
      }
    }
  }

  // The door, hinged on the left. Open, it foreshortens and swings out past the frame.
  const f = Math.cos(o.open * 1.95);
  const dw = Math.abs(f);
  const dcx = hx + D * f;
  const px = (lx: number): number => dcx + lx * dw;
  const dcol = f < 0 ? SUB.ashDark : plate;
  if (round) {
    g.fillStyle(tint(SUB.ink), alpha);
    g.fillEllipse(dcx, y, (D + 2) * 2 * dw + 5, (D + 2) * 2);
    g.fillStyle(tint(dcol), alpha);
    g.fillEllipse(dcx, y, D * 2 * dw + 2, D * 2);
    g.lineStyle(2.5, tint(trim), alpha);
    g.strokeEllipse(dcx, y, D * 1.72 * dw + 2, D * 1.72);
    g.fillStyle(tint(SUB.graphite), alpha);
    g.fillEllipse(dcx, y, D * 1.18 * dw + 1, D * 1.18);
    const bolts = 6 + n * 2;
    for (let i = 0; i < bolts; i++) {
      const an = (i / bolts) * TAU;
      g.fillStyle(tint(SUB.ink), alpha);
      g.fillCircle(px(Math.cos(an) * D * 0.73), y + Math.sin(an) * D * 0.73, 2.8);
      g.fillStyle(tint(n >= 5 ? SUB.gold : SUB.steelHi), alpha);
      g.fillCircle(px(Math.cos(an) * D * 0.73) - 0.5, y + Math.sin(an) * D * 0.73 - 0.6, 1.7);
    }
  } else {
    g.fillStyle(tint(SUB.ink), alpha);
    g.fillRect(px(-D) - 1.5, y - DH - 1.5, D * 2 * dw + 3, DH * 2 + 3);
    g.fillStyle(tint(dcol), alpha);
    g.fillRect(px(-D), y - DH, D * 2 * dw, DH * 2);
    g.lineStyle(1.5, tint(SUB.ink), 0.55 * alpha);
    g.strokeRect(px(-D * 0.84), y - DH * 0.84, D * 1.68 * dw, DH * 1.68);
  }
  if (f > 0.15) {
    if (round) {
      // The wheel.
      const spokes = 3 + Math.floor(n / 2);
      const wr = D * 0.48;
      for (const [lw, c] of [[5, SUB.ink], [2.8, trim]] as const) {
        g.lineStyle(lw, tint(c), alpha);
        g.strokeEllipse(dcx, y, wr * 1.5 * dw, wr * 1.5);
        for (let i = 0; i < spokes * 2; i++) {
          const an = o.spin + (i / (spokes * 2)) * TAU;
          g.lineBetween(dcx, y, px(Math.cos(an) * wr), y + Math.sin(an) * wr);
        }
      }
      g.fillStyle(tint(n >= 4 ? SUB.crimson : SUB.steelHi), alpha);
      g.fillEllipse(dcx, y, wr * 0.5 * dw, wr * 0.5);
    } else {
      // A combination dial and a lever.
      const cx = px(-D * 0.12);
      g.fillStyle(tint(SUB.ink), alpha);
      g.fillEllipse(cx, y, 21 * dw, 21);
      g.fillStyle(tint(SUB.steelHi), alpha);
      g.fillEllipse(cx, y, 15 * dw, 15);
      g.lineStyle(1.3, tint(SUB.ink), alpha);
      for (let i = 0; i < 8; i++) {
        const an = o.spin + (i / 8) * TAU;
        g.lineBetween(cx + Math.cos(an) * 5 * dw, y + Math.sin(an) * 5, cx + Math.cos(an) * 7.2 * dw, y + Math.sin(an) * 7.2);
      }
      g.fillStyle(tint(SUB.crimson), alpha);
      g.fillCircle(cx + Math.cos(o.spin) * 3.4 * dw, y + Math.sin(o.spin) * 3.4, 1.5);
      g.lineStyle(4.6, tint(SUB.ink), alpha);
      g.lineBetween(px(D * 0.5), y - 2, px(D * 0.5), y + 13);
      g.lineStyle(2.6, tint(trim), alpha);
      g.lineBetween(px(D * 0.5), y - 2, px(D * 0.5), y + 13);
    }
  }
  // Hinges.
  for (let i = 0; i < 2 + Math.floor(n / 2); i++) {
    const c = 1 + Math.floor(n / 2);
    const hy = y + (c === 0 ? 0 : (i / c - 0.5) * DH * 1.1);
    g.fillStyle(tint(SUB.ink), alpha);
    g.fillRoundedRect(hx - 6, hy - 5.5, 9, 11, 2);
    g.fillStyle(tint(trim), alpha);
    g.fillRoundedRect(hx - 5, hy - 4.5, 7, 9, 2);
  }

  if (o.open < 0.02) {
    // Locking bars shot across into the frame.
    if (n >= 3) {
      for (const s of [-1, 1]) {
        for (const yy of [-0.42, 0, 0.42]) {
          const bx = x + s * D * 0.94;
          g.fillStyle(tint(SUB.ink), alpha);
          g.fillRect(Math.min(bx, bx + s * 19), y + yy * D - 4, 19, 8);
          g.fillStyle(tint(trim), alpha);
          g.fillRect(Math.min(bx, bx + s * 18), y + yy * D - 2.6, 18, 5.2);
          g.fillStyle(tint(SUB.white), 0.5 * alpha);
          g.fillRect(Math.min(bx, bx + s * 18), y + yy * D - 2.4, 18, 1.2);
        }
      }
    }
    // Chains corner to corner, and the padlock where they cross.
    if (n >= 4) {
      for (const s of [-1, 1]) {
        const links = 15;
        for (let i = 0; i <= links; i++) {
          const u = -1 + (2 * i) / links;
          const lx = x + u * (R - 4), ly = y + u * s * (H - 6) + Math.cos(u * 1.57) * 4;
          g.lineStyle(3.6, tint(SUB.ink), alpha);
          g.strokeEllipse(lx, ly, i % 2 ? 8 : 5.4, i % 2 ? 5.4 : 8);
          g.lineStyle(1.8, tint(n >= 5 ? SUB.gold : SUB.steel), alpha);
          g.strokeEllipse(lx, ly, i % 2 ? 8 : 5.4, i % 2 ? 5.4 : 8);
        }
      }
      g.lineStyle(5, tint(SUB.ink), alpha);
      g.beginPath(); g.arc(x, y + 1, 7, Math.PI, TAU, false); g.strokePath();
      g.lineStyle(2.8, tint(SUB.steelHi), alpha);
      g.beginPath(); g.arc(x, y + 1, 7, Math.PI, TAU, false); g.strokePath();
      g.fillStyle(tint(SUB.ink), alpha);
      g.fillRoundedRect(x - 11.5, y - 0.5, 23, 18, 4);
      g.fillStyle(tint(SUB.gold), alpha);
      g.fillRoundedRect(x - 10, y + 1, 20, 15, 3);
      g.fillStyle(tint(SUB.ink), alpha);
      g.fillCircle(x, y + 7, 2.6);
      g.fillRect(x - 1.1, y + 7, 2.2, 6);
    }
    // A laser grid across the last one.
    if (n >= 5) {
      for (let i = 0; i < 5; i++) {
        const u = -0.8 + i * 0.4, wob = Math.sin(t * 1.6 + i) * 4, on = 0.55 + 0.35 * Math.sin(t * 9 + i * 2);
        for (const [lw, c, al] of [[4, SUB.blood, 0.3], [1.4, SUB.scarlet, 1], [0.6, SUB.white, 0.8]] as const) {
          g.lineStyle(lw, tint(c), al * on * alpha);
          g.lineBetween(x - R - 6, y + u * H + wob, x + R + 6, y + u * H - wob);
        }
        for (const s of [-1, 1]) {
          g.fillStyle(tint(SUB.ink), alpha);
          g.fillCircle(x + s * (R + 6), y + u * H + wob * -s, 3.4);
          g.fillStyle(tint(SUB.scarlet), alpha);
          g.fillCircle(x + s * (R + 6), y + u * H + wob * -s, 1.7);
        }
      }
    }
  }
  // Alarms on the roof: one, then two.
  if (n >= 3) {
    for (const s of n >= 5 ? [-1, 1] : [0]) {
      const ax = x + s * R * 0.62, ay = y - H - 9;
      const sweep = Math.abs(Math.sin(t * 5 + s));
      g.fillStyle(tint(SUB.scarlet), (0.12 + 0.24 * sweep) * alpha);
      g.fillCircle(ax, ay, 15);
      g.fillStyle(tint(SUB.ink), alpha);
      g.fillRect(ax - 6, ay + 2, 12, 5);
      g.fillStyle(tint(SUB.crimson), alpha);
      g.beginPath(); g.arc(ax, ay + 2, 5.4, Math.PI, TAU, false); g.closePath(); g.fillPath();
      g.fillStyle(tint(SUB.white), sweep * 0.9 * alpha);
      g.fillEllipse(ax + Math.cos(t * 5 + s) * 2.4, ay - 1, 3, 3.4);
    }
  }

  // The state it is in: dents, then cracks with light in them.
  if (o.open < 0.02 && o.hp < 0.75) {
    const count = o.hp < 0.25 ? 7 : o.hp < 0.5 ? 5 : 3;
    for (let i = 0; i < count; i++) {
      const an = i * 2.399 + 0.6, r0 = R * 0.3, bx = x + Math.cos(an) * r0, by = y + Math.sin(an) * r0;
      const pts: Pt[] = [{ x: bx, y: by }];
      for (let k = 1; k <= 3; k++) {
        const wob = Math.sin(i * 7.1 + k * 3.3) * 0.5;
        pts.push({ x: bx + Math.cos(an + wob) * k * R * 0.2, y: by + Math.sin(an + wob) * k * R * 0.18 });
      }
      for (const [lw, c] of [[3.4, SUB.ink], [1.2, o.hp < 0.4 ? SUB.gold : SUB.ash]] as const) {
        g.lineStyle(lw, tint(c), 0.95 * alpha);
        g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (const p of pts.slice(1)) g.lineTo(p.x, p.y); g.strokePath();
      }
    }
  }
  if (hurt > 0) {
    g.fillStyle(tint(SUB.white), 0.28 * hurt * alpha);
    g.fillRoundedRect(x - R, y - H, R * 2, H * 2, 6);
  }

  // Its health, on a steel plate above it.
  if (o.open < 0.02) {
    const bw = R * 2, by = y - H - (n >= 3 ? 24 : 13);
    g.fillStyle(tint(SUB.ink), 0.9 * alpha);
    g.fillRoundedRect(x - bw / 2 - 2, by - 2, bw + 4, 9, 3);
    g.fillStyle(tint(SUB.slate), alpha);
    g.fillRect(x - bw / 2, by, bw, 5);
    g.fillStyle(tint(SUB.crimson), alpha);
    g.fillRect(x - bw / 2, by, bw * o.hp, 5);
    g.fillStyle(tint(SUB.white), 0.35 * alpha);
    g.fillRect(x - bw / 2, by, bw * o.hp, 1.6);
  }
}

// ── Cash ──────────────────────────────────────────────────────────────────

/** A strapped brick of notes. */
export function drawCashBundle(
  g: G, tint: SubColorFn, x: number, y: number, angle: number, k: number, t: number, alpha: number,
): void {
  const at = frame(x, y, angle);
  const W = 11 * k, H = 6.6 * k;
  g.fillStyle(tint(SUB.ink), alpha);
  box(g, at, -W - 1.2, -H - 1.2, W + 1.2, H + 3.4 * k + 1.2);
  // The edge of the stack.
  g.fillStyle(tint(SUB.paperShade), alpha);
  box(g, at, -W, H - 1, W, H + 3.4 * k);
  g.lineStyle(0.7, tint(SUB.olive), 0.7 * alpha);
  for (let i = 1; i < 3; i++) {
    const a0 = at(-W, H + i * 1.1 * k), a1 = at(W, H + i * 1.1 * k);
    g.lineBetween(a0.x, a0.y, a1.x, a1.y);
  }
  g.fillStyle(tint(SUB.moneyGreen), alpha);
  box(g, at, -W, -H, W, H);
  g.fillStyle(tint(SUB.olive), 0.85 * alpha);
  box(g, at, -W + 1.6 * k, -H + 1.4 * k, W - 1.6 * k, H - 1.4 * k);
  g.fillStyle(tint(SUB.moneyGreen), alpha);
  g.fillCircle(x, y, 3.3 * k);
  // The paper strap.
  g.fillStyle(tint(SUB.paper), alpha);
  box(g, at, -2.6 * k, -H - 0.6, 2.6 * k, H + 3.4 * k);
  g.fillStyle(tint(SUB.crimson), alpha);
  box(g, at, -2.6 * k, -0.9 * k, 2.6 * k, 0.9 * k);
  void t;
}

/** Cash lying on the floor, bobbing under a pool of green light until somebody walks over it. */
export function drawLooseCash(g: G, tint: SubColorFn, x: number, y: number, lift: number, t: number, alpha: number, blocked: boolean): void {
  const bob = lift > 0 ? 0 : Math.sin(t * 3 + x) * 1.6;
  g.fillStyle(tint(SUB.ink), 0.35 * alpha);
  g.fillEllipse(x, y + 10, 24 - Math.min(12, lift * 0.1), 7);
  if (lift <= 0) {
    g.fillStyle(tint(blocked ? SUB.ash : SUB.moneyGreen), (0.13 + 0.06 * Math.sin(t * 4 + x)) * alpha);
    g.fillCircle(x, y, 19);
    g.lineStyle(1.2, tint(blocked ? SUB.ash : SUB.moneyGreen), 0.55 * alpha);
    g.strokeCircle(x, y, 17 + Math.sin(t * 4 + x) * 1.5);
  }
  drawCashBundle(g, tint, x, y - lift + bob, lift > 0 ? t * 9 : Math.sin(x) * 0.3, 1, t, alpha);
  if (lift <= 0 && !blocked) {
    const k = (t * 0.8 + x * 0.013) % 1;
    g.fillStyle(tint(SUB.white), (1 - k) * alpha);
    twinkle(g, x - 8 + k * 16, y - 7 + bob, 3.4 * Math.sin(k * Math.PI));
  }
}

// ── Security cameras ──────────────────────────────────────────────────────

/** What a camera can see: a fan of light down the floor, amber while it looks and red once it has him. */
export function drawCameraCone(
  g: G, tint: SubColorFn, x: number, y: number, angle: number, half: number, range: number, alert: number, t: number, alpha: number,
): void {
  const c = alert > 0.02 ? SUB.scarlet : SUB.gold;
  for (let i = 0; i < 3; i++) {
    const r = range * (1 - i * 0.28);
    g.fillStyle(tint(c), (0.045 + alert * 0.05) * alpha);
    g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, angle - half, angle + half, false); g.closePath(); g.fillPath();
  }
  g.lineStyle(1.4, tint(c), (0.35 + alert * 0.4) * alpha);
  for (const s of [-1, 1]) g.lineBetween(x, y, x + Math.cos(angle + half * s) * range, y + Math.sin(angle + half * s) * range);
  const sweep = (t * 0.7) % 1;
  g.lineStyle(1.6, tint(c), (1 - sweep) * 0.5 * alpha);
  g.beginPath(); g.arc(x, y, range * sweep, angle - half, angle + half, false); g.strokePath();
}

/** The camera on its bracket. `firedAgoMs` kicks the little gun slung under it. */
export function drawCamera(
  g: G, tint: SubColorFn, x: number, y: number, angle: number, alert: number, firedAgoMs: number, t: number, alpha: number,
): void {
  g.fillStyle(tint(SUB.ink), alpha);
  g.fillRoundedRect(x - 9, y - 13, 18, 6, 2);
  g.lineStyle(4, tint(SUB.ink), alpha);
  g.lineBetween(x, y - 9, x, y);
  g.lineStyle(2, tint(SUB.steel), alpha);
  g.lineBetween(x, y - 9, x, y);
  const kick = firedAgoMs < 120 ? 3 * (1 - firedAgoMs / 120) : 0;
  const w = frame(x, y, angle), side = Math.cos(angle) < 0 ? -1 : 1;
  const at: At = (lx, ly) => w(lx - kick, ly * side);
  g.fillStyle(tint(SUB.ink), alpha);
  box(g, at, -11, -7, 13, 7);
  box(g, at, 2, 6, 17, 11);
  g.fillStyle(tint(SUB.steel), alpha);
  box(g, at, -9.5, -5.5, 11.5, 5.5);
  box(g, at, 4, 7.4, 16, 9.4);
  g.fillStyle(tint(SUB.white), 0.6 * alpha);
  box(g, at, -9.5, -5.5, 11.5, -3);
  g.fillStyle(tint(SUB.crimson), alpha);
  box(g, at, -7, 0.5, 6, 2.6);
  const l = at(13, 0);
  g.fillStyle(tint(SUB.ink), alpha);
  g.fillCircle(l.x, l.y, 5.4);
  g.fillStyle(tint(alert > 0.02 ? SUB.scarlet : SUB.haze), alpha);
  g.fillCircle(l.x, l.y, 3.6);
  g.fillStyle(tint(SUB.white), alpha);
  g.fillCircle(l.x - 1, l.y - 1.2, 1.2);
  // The light on top: blinking, then solid.
  const lamp = at(-6, -8);
  const on = alert > 0.9 || Math.sin(t * (alert > 0.02 ? 24 : 5)) > 0;
  g.fillStyle(tint(on ? SUB.scarlet : SUB.wine), alpha);
  g.fillCircle(lamp.x, lamp.y, 2.2);
  if (firedAgoMs < 90) {
    const m = at(20, 8.4);
    g.fillStyle(tint(SUB.gold), (1 - firedAgoMs / 90) * alpha);
    twinkle(g, m.x, m.y, 11 * (1 - firedAgoMs / 90) + 2);
  }
}

/** A camera's shot: a red bolt, slow enough to walk out of. */
export function drawCameraBolt(g: G, tint: SubColorFn, x: number, y: number, angle: number, t: number, alpha: number): void {
  const at = frame(x, y, angle);
  g.fillStyle(tint(SUB.scarlet), 0.3 * alpha);
  g.fillCircle(x, y, 8 + Math.sin(t * 30) * 1.4);
  g.fillStyle(tint(SUB.blood), alpha);
  poly(g, [at(8, 0), at(0, -4), at(-18, 0), at(0, 4)]);
  g.fillStyle(tint(SUB.white), alpha);
  poly(g, [at(5, 0), at(0, -1.8), at(-7, 0), at(0, 1.8)]);
}

// ── The pool ──────────────────────────────────────────────────────────────

/** The green meter over the Q card: one cell for every note that can go into the next heist. */
export function drawHeistPool(g: G, tint: SubColorFn, x: number, y: number, w: number, h: number, have: number, max: number, t: number, sinceMs: number): void {
  g.fillStyle(tint(SUB.ink), 0.95);
  g.fillRoundedRect(x, y, w, h, 3);
  g.lineStyle(1, tint(SUB.moneyGreen), 0.85);
  g.strokeRoundedRect(x + 0.5, y + 0.5, w - 1, h - 1, 3);
  const cw = (w - 4) / max;
  for (let i = 0; i < max; i++) {
    const cx = x + 2 + i * cw;
    const lit = i < have;
    g.fillStyle(tint(lit ? SUB.moneyGreen : SUB.olive), lit ? 0.85 + 0.15 * Math.sin(t * 5 - i) : 0.35);
    g.fillRect(cx + 0.8, y + 2, cw - 1.6, h - 4);
    if (lit) { g.fillStyle(tint(SUB.white), 0.45); g.fillRect(cx + 0.8, y + 2, cw - 1.6, 1.6); }
    if (lit && i === have - 1 && sinceMs < 350) {
      g.fillStyle(tint(SUB.white), 1 - sinceMs / 350);
      g.fillRect(cx, y + 1, cw, h - 2);
    }
  }
}

/** A few notes blown out of the door with each burst. */
export function drawBurstNotes(g: G, tint: SubColorFn, x: number, y: number, k: number, t: number): void {
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.1 + 0.8 * (i / 8)), d = 26 + k * (70 + (i % 3) * 26);
    banknoteLayered(g, tint, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8 + k * k * 34, a + t * 5 + i, 14, 4.6, 1 - k, 0.4, SUB.gold);
  }
}
