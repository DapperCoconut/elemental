import Phaser from 'phaser';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb, mixRgb } from './ElementVisuals';
import { HUNT } from './HuntVisuals';

/** Everything `drawBeastling` needs about the pup that is not its position. */
export interface BeastlingPose {
  /** Radians, the way it is looking. The body mirrors on its sign; the eyes follow it fully. */
  heading: number;
  /** Stride phase, advanced by distance walked. */
  gait: number;
  tailPhase: number;
  /** Height off the ground, px. Lifts the body clear of its shadow. */
  z?: number;
  /** Ears back, brows down: it is going for somebody. */
  angry?: boolean;
  /** 0–1 through a swipe of its claws. Which paw swings follows `swipeSide`. */
  swipe?: number;
  swipeSide?: 1 | -1;
  blink?: boolean;
  /** A grenade clamped in its jaws. */
  carrying?: 'plain' | 'red' | null;
  /** On somebody's back: no shadow of its own, paws tucked under. */
  riding?: boolean;
}

const COAT = 0x8f4d24, COAT_BLOOD = 0xb81e1e;
const DARK = 0x452213, DARK_BLOOD = 0x4f0909;
const BELLY = 0xdba86c, BELLY_BLOOD = 0xee7a5c;

/**
 * The mastery beastling: a small orb of the same make as the fighters, with the beast's ears, claws
 * and fangs. `blood` (0–1) is what tasting Blood Scent does to it for good: red, bigger, and shaggy.
 */
export function drawBeastling(
  g: Phaser.GameObjects.Graphics, x: number, y: number, t: number, blood: number, pose: BeastlingPose, alpha = 1,
): void {
  const s = 1 + 0.2 * blood;
  const d = Math.cos(pose.heading) < 0 ? -1 : 1;
  const R = 12 * s;
  const z = pose.z ?? 0;
  const swipe = pose.swipe ?? 0;
  const lunge = Math.sin(swipe * Math.PI);
  const bob = pose.riding ? Math.sin(t / 190) * 0.8 : Math.abs(Math.sin(pose.gait)) * 2 * s;
  const cx = x + lunge * 4 * s * Math.cos(pose.heading);
  const cy = y - 2.5 * s - z - bob + lunge * 2 * s * Math.sin(pose.heading);
  const coat = mixRgb(COAT, COAT_BLOOD, blood), dark = mixRgb(DARK, DARK_BLOOD, blood), belly = mixRgb(BELLY, BELLY_BLOOD, blood);
  const angry = !!pose.angry || swipe > 0;

  if (!pose.riding) {
    const k = 1 / (1 + z / 40);
    g.fillStyle(HUNT.pitch, 0.28 * alpha * k);
    g.fillEllipse(x, y + 11 * s, 27 * s * k, 7 * s * k);
  }

  const foot = (ox: number, ph: number, far: boolean): void => {
    const sw = pose.riding || z > 1 ? 0 : Math.sin(pose.gait + ph);
    const px = cx + (ox + sw * 3.4) * s * d;
    const py = pose.riding || z > 1 ? cy + R * 0.86 : y + 8.8 * s - Math.max(0, sw) * 3 * s - (far ? 1 : 0);
    drawCritterBall(g, px, py, (far ? 3 : 3.5) * s, far ? dark : coat, alpha);
  };
  foot(-5, Math.PI + 0.6, true); foot(5.5, 0.6, true);

  // The tail: a chain of balls, pale at the tip.
  for (let i = 4; i >= 0; i--) {
    const k = i / 4;
    const wag = Math.sin(pose.tailPhase - k * 1.4) * 3.4 * s * k;
    const tx = cx - (R * 0.82 + k * 9 * s) * d;
    const ty = cy + R * 0.2 - k * k * 10 * s + wag;
    const tr = (3.5 - k * 0.5 + blood * 0.9) * s;
    g.fillStyle(dark, alpha);
    g.fillCircle(tx, ty, tr);
    g.fillStyle(i === 4 ? belly : coat, alpha);
    g.fillCircle(tx - 0.4 * d, ty - 0.5 * s, tr * 0.72);
  }

  // Fur: a few tufts on a plain pup, a whole ragged mane once it has had blood.
  const tufts = 17;
  for (let ring = 0; ring < 2; ring++) {
    const len = R * (ring === 0 ? 0.16 + 0.46 * blood : 0.08 + 0.3 * blood);
    g.fillStyle(ring === 0 ? dark : coat, alpha);
    for (let i = 0; i < tufts; i++) {
      const a = ((i + ring * 0.5) / tufts) * Math.PI * 2 + Math.sin(t / 260 + i * 1.7) * 0.05;
      const l = len * (0.7 + 0.5 * Math.abs(Math.sin(i * 2.3 + ring)));
      const w = R * 0.2;
      // Tips trail back and hang down, so it reads as hair and not as a spiked ball.
      const bx = cx + Math.cos(a) * R * 0.9, by = cy + Math.sin(a) * R * 0.9;
      const px = -Math.sin(a) * w, py = Math.cos(a) * w;
      g.fillTriangle(bx + px, by + py, bx - px, by - py,
        cx + Math.cos(a) * (R * 0.9 + l) - d * l * 0.45, cy + Math.sin(a) * (R * 0.9 + l) + l * 0.4);
    }
  }

  // Ears: the beast's own, tall and notched; flat back on the attack.
  for (const side of [-1, 1]) {
    const bx = cx + side * R * 0.5, by = cy - R * 0.62;
    const twitch = Math.sin(t / 420 + side * 2) * 0.8;
    const tipX = bx + side * 3 * s + (angry ? -d * 5 * s : twitch), tipY = by - (angry ? 6 : 10.5) * s;
    g.fillStyle(dark, alpha);
    g.fillTriangle(bx - 4.4 * s, by + 2.4 * s, bx + 4.4 * s, by + 2.4 * s, tipX, tipY);
    g.fillStyle(belly, alpha * 0.9);
    g.fillTriangle(bx - 2 * s, by + 1.4 * s, bx + 2 * s, by + 1.4 * s, bx + (tipX - bx) * 0.7, by + (tipY - by) * 0.7);
  }

  drawCritterOrb(g, cx, cy, R, coat, alpha);
  g.fillStyle(belly, alpha * 0.75);
  g.fillEllipse(cx + R * 0.08 * d, cy + R * 0.58, R * 0.95, R * 0.46);
  // Forelock, falling between the ears.
  g.fillStyle(dark, alpha);
  for (let i = -1; i <= 1; i++) {
    const fx = cx + i * R * 0.24;
    g.fillTriangle(fx - R * 0.17, cy - R * 0.94, fx + R * 0.17, cy - R * 0.94, fx + d * R * 0.12, cy - R * (0.62 - blood * 0.12));
  }
  drawCritterGlint(g, cx, cy, R, alpha);

  // Muzzle and mouth.
  const lookX = Math.cos(pose.heading), lookY = Math.sin(pose.heading);
  const mx = cx + lookX * R * 0.5, my = cy + R * 0.36 + lookY * R * 0.12;
  const mr = R * 0.36;
  const jaw = angry ? (1.6 + lunge * 3.2) * s : 0;
  if (jaw > 0) {
    g.fillStyle(HUNT.maw, alpha);
    g.fillEllipse(mx, my + mr * 0.55 + jaw * 0.4, mr * 1.7, mr * 0.7 + jaw);
  }
  g.fillStyle(dark, alpha);
  g.fillEllipse(mx, my, mr * 2.2, mr * 1.6);
  g.fillStyle(belly, alpha);
  g.fillEllipse(mx, my - 0.4 * s, mr * 1.8, mr * 1.25);
  g.fillStyle(HUNT.pitch, alpha);
  g.fillEllipse(mx + lookX * mr * 0.35, my - mr * 0.42, 3.8 * s, 2.7 * s);
  g.fillStyle(HUNT.bone, alpha);
  for (const side of [-1, 1]) {
    const fx = mx + side * mr * 0.52, fy = my + mr * 0.5;
    g.fillTriangle(fx - 1.2 * s, fy, fx + 1.2 * s, fy, fx, fy + (2.6 + blood + jaw * 0.3) * s);
  }

  // Eyes.
  if (pose.blink) {
    g.lineStyle(1.5 * s, HUNT.pitch, alpha);
    for (const side of [-1, 1]) {
      const ex = cx + side * R * 0.36 + lookX * R * 0.2, ey = cy - R * 0.14;
      g.lineBetween(ex - R * 0.2, ey, ex + R * 0.2, ey);
    }
  } else {
    drawCritterEyes(g, cx, cy, R, pose.heading, alpha, blood > 0.5
      ? { glow: 0xffd24a, brow: 1, browColor: DARK_BLOOD, squint: 0.2 }
      : angry ? { brow: 1, browColor: DARK } : {});
  }

  foot(-8, 0, false);
  const reach = lunge * R * 1.15;
  if (reach < 1) foot(8.5, Math.PI, false);
  else {
    // The swiping paw, claws out.
    const a = pose.heading + (pose.swipeSide ?? 1) * (0.9 - swipe * 1.8);
    const px = cx + Math.cos(a) * (R * 0.7 + reach), py = cy + Math.sin(a) * (R * 0.7 + reach);
    drawCritterBall(g, px, py, 4.2 * s, coat, alpha);
    g.fillStyle(HUNT.bone, alpha);
    for (let i = -1; i <= 1; i++) {
      const ca = a + i * 0.45;
      const bx = px + Math.cos(ca) * 3.4 * s, by = py + Math.sin(ca) * 3.4 * s;
      const nx = -Math.sin(ca) * 1.3 * s, ny = Math.cos(ca) * 1.3 * s;
      g.fillTriangle(bx + nx, by + ny, bx - nx, by - ny, bx + Math.cos(ca) * (4 + blood * 2) * s, by + Math.sin(ca) * (4 + blood * 2) * s);
    }
  }

  if (pose.carrying) {
    const gx = mx + lookX * 5 * s, gy = my + mr * 0.9;
    const red = pose.carrying === 'red';
    if (red) { g.fillStyle(0xff3322, alpha * (0.25 + 0.12 * Math.sin(t / 90))); g.fillCircle(gx, gy, 11 * s); }
    drawCritterBall(g, gx, gy, 6 * s, red ? 0xc41c1c : HUNT.hide, alpha);
    g.fillStyle(HUNT.steel, alpha);
    g.fillRect(gx - 1.5 * s, gy - 9 * s, 3 * s, 3.6 * s);
  }
}
