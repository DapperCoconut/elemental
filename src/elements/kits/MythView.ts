import Phaser from 'phaser';
import {
  GunKind, MYTH, MythColorFn, crowdFigure, jitter, muzzleFlash, pinpricks, star,
} from './MythVisuals';
import { FONT_DISPLAY } from '../../ui/Theme';
import { DOOM_GUN_NAMES } from './skins/DoomFx';
import { paintGun3D } from './MythGuns';
import { BODY_H, MythWorld3D, ViewBody, ViewProp, WorldCam } from './MythWorld3D';

export type { ViewBody, ViewProp } from './MythWorld3D';

/**
 * Final Destiny's first-person frame.
 *
 * The arena keeps simulating in two dimensions underneath; this is only a *picture* of it, taken
 * from the Myth player's eyes along a yaw the kit owns. `MythWorld3D` rebuilds the place in 3D from
 * photographs of the field; this class lays the rest over it: shots and effects as billboards, health
 * bars, warnings for what is about to hit, the gun, and the HUD. Without WebGL it falls back to the
 * plain walls, floor and sky at the bottom of the file. Nothing here touches the sim.
 *
 * Depths: the whole frame sits in 19.0–19.9, over every world layer (fighters are 5, kit art
 * tops out around 15) and under the HUD at 20+, so the ability bar, the health bars and the
 * status tray stay exactly where they are.
 */

export const VIEW_FOV = Math.PI / 2;
/** px from the camera to the picture plane for a 90° field across the full width. */
const FOCAL = 480;
const NEAR = 6;
/** The camera's eye above the floor, and the wall's top above the floor, both in world px. */
const EYE = 40;
const WALL = 96;
const HORIZON_K = 0.47;
const MAX_IMAGES = 28;
const MAX_DRAWS = 24;
const CROWD_STEP = 46;

export interface ViewSprite {
  kind: 'sprite';
  x: number; y: number;
  texture: string;
  /** World px tall and wide — a fighter is 48. */
  height: number;
  width: number;
  /** Its middle floats this far over the floor; without it, it stands on its feet. */
  up?: number;
  rot?: number;
  tint?: number;
  alpha?: number;
}

export interface ViewDraw {
  kind: 'draw';
  x: number; y: number;
  /** World px tall, so the painter's `scale` is comparable to a sprite's. */
  height: number;
  /** Paint at screen `(sx, sy)` (the feet), `scale` = screen px per world px. */
  draw(g: Phaser.GameObjects.Graphics, sx: number, sy: number, scale: number): void;
}

export type ViewEntity = ViewSprite | ViewDraw;

/** Something hostile in the air. */
export interface ViewThreat { x: number; y: number; vx: number; vy: number }
/** A shot of the player's own, from the muzzle to where it went. `k` 0 to 1. */
export interface ViewTracer { x: number; y: number; k: number; wide: number }

export interface ViewCamera {
  x: number; y: number;
  yaw: number;
  /** Look up (+) or down (−): px the horizon sits below its rest line. The kit clamps it to the view's limits. */
  pitch: number;
  /** 0–1 walking bob phase, in radians. */
  bob: number;
  /** The frame's bounds — the walls. */
  bounds: Phaser.Geom.Rectangle;
}

export interface ViewHud {
  gun: GunKind;
  recoil: number;
  /** The held gun's cooldown, 0 to 1. */
  cool: number;
  /** Seconds left in the form, and how long it lasts. */
  secondsLeft: number;
  seconds: number;
  jeering: boolean;
  /** Where the last hit came from, as a world angle, or null once it has faded. */
  hurtFrom: number | null;
  tracers: ViewTracer[];
  /** The crowd's state: 0 seated, 1 jumping; and whether they are jeering. */
  crowdBounce: number;
  crowdArms: number;
  /** A flash across the whole frame — being hit. 0–1. */
  hurt: number;
  /** A gun just landed (1 → 0): the hit marker on the crosshair. */
  hitMark: number;
  /** A rifle headshot just landed (1 → 0): the gold marker, the banner and the ring. */
  headMark: number;
  /** The mouse is captured. When it is not, a prompt says how to capture it. */
  locked: boolean;
  /** Q+ Slayer states worth showing next to the gun's name. */
  rapid: boolean;
  chain: boolean;
  /** Echo Shards held, and the hand size — the over-head pips are under the frame. */
  shards: number;
  shardMax: number;
  /** Slayer's gun-butt slam (1 → 0): the shotgun swings stock-first across the frame. */
  butt: number;
  /** Slayer's second grenade blast (1 → 0): the frame flushes red. */
  blast: number;
  /** The kit's latest word to the player (world text is under the frame), with its fade. */
  toast: { text: string; color: number; a: number } | null;
}

interface SkyStar { a: number; e: number; r: number; blue: boolean }

export class MythView {
  /** How far the horizon may travel for looking up / down, in px. */
  static readonly PITCH_UP = 220;
  static readonly PITCH_DOWN = 200;
  private scene: Phaser.Scene;
  private tint: MythColorFn;
  private W: number;
  private H: number;
  private scenery: Phaser.GameObjects.Graphics | null = null;
  private images: Phaser.GameObjects.Image[] = [];
  private draws: Phaser.GameObjects.Graphics[] = [];
  private overlay: Phaser.GameObjects.Graphics | null = null;
  private hud: Phaser.GameObjects.Graphics | null = null;
  private timerText: Phaser.GameObjects.Text | null = null;
  private gunText: Phaser.GameObjects.Text | null = null;
  private headText: Phaser.GameObjects.Text | null = null;
  private lockText: Phaser.GameObjects.Text | null = null;
  private toastText: Phaser.GameObjects.Text | null = null;
  private labels: Phaser.GameObjects.Text[] = [];
  private stars: SkyStar[] = [];
  private t = 0;
  private open = false;
  /** Undefined until it is first wanted; null where there is no WebGL to draw it. */
  private world: MythWorld3D | null | undefined;
  private lastYaw = 0;
  private lag = 0;
  /** The player's equipped Myth skin: Doom swaps the guns and the labels (visual only). */
  private skin: string | null = null;

  constructor(scene: Phaser.Scene, tint: MythColorFn, width: number, height: number) {
    this.scene = scene;
    this.tint = tint;
    this.W = width;
    this.H = height;
    for (let i = 0; i < 160; i++) {
      this.stars.push({ a: jitter(3, i) * Math.PI * 2, e: Math.pow(jitter(5, i), 0.7), r: 0.7 + jitter(7, i) * 1.6, blue: jitter(9, i) > 0.8 });
    }
  }

  isOpen(): boolean { return this.open; }

  setSkin(id: string | null): void { this.skin = id; }

  /** Compile the 3D world ahead of the first look through it. */
  prepare(): void {
    if (this.world !== undefined) return;
    this.world = MythWorld3D.make(this.scene, this.tint, this.W, this.H);
    this.world?.setAwake(false);
  }

  /** Build the layers. Idempotent. */
  show(): void {
    if (this.open) return;
    this.open = true;
    const s = this.scene;
    this.prepare();
    this.world?.setAwake(true);
    this.scenery = s.add.graphics().setDepth(19.0);
    this.overlay = s.add.graphics().setDepth(19.75);
    this.hud = s.add.graphics().setDepth(19.8);
    this.timerText = s.add.text(this.W / 2, 51, '', {
      fontSize: '13px', fontFamily: FONT_DISPLAY, color: '#fff6d5', stroke: '#05030c', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(19.9);
    this.gunText = s.add.text(82, 272, '', {
      fontSize: '12px', fontFamily: FONT_DISPLAY, color: '#b39dff', stroke: '#05030c', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(19.9);
    this.headText = s.add.text(this.W / 2, this.H / 2 - 70, 'HEADSHOT', {
      fontSize: '26px', fontFamily: FONT_DISPLAY, color: '#ffd166', stroke: '#05030c', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(19.92).setVisible(false);
    this.lockText = s.add.text(this.W / 2, this.H / 2 + 46, 'CLICK TO CAPTURE THE MOUSE', {
      fontSize: '11px', fontFamily: FONT_DISPLAY, color: '#fff6d5', stroke: '#05030c', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(19.9).setVisible(false);
    this.toastText = s.add.text(this.W / 2, 156, '', {
      fontSize: '15px', fontFamily: FONT_DISPLAY, color: '#fff6d5', stroke: '#05030c', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(19.91).setVisible(false);
  }

  hide(): void {
    if (!this.open) return;
    this.open = false;
    this.world?.setAwake(false);
    this.scenery?.destroy(); this.scenery = null;
    this.overlay?.destroy(); this.overlay = null;
    this.hud?.destroy(); this.hud = null;
    this.timerText?.destroy(); this.timerText = null;
    this.gunText?.destroy(); this.gunText = null;
    this.headText?.destroy(); this.headText = null;
    this.lockText?.destroy(); this.lockText = null;
    this.toastText?.destroy(); this.toastText = null;
    for (const im of this.images) im.destroy();
    this.images = [];
    for (const g of this.draws) g.destroy();
    this.draws = [];
    for (const l of this.labels) l.destroy();
    this.labels = [];
  }

  destroy(): void { this.hide(); this.world?.destroy(); this.world = undefined; }

  // ── Projection ─────────────────────────────────────────────────────────────

  /** World → camera space: `z` forward along the yaw, `s` to the right of it. */
  private toCam(cam: ViewCamera, px: number, py: number): { z: number; s: number } {
    const dx = px - cam.x;
    const dy = py - cam.y;
    const ca = Math.cos(cam.yaw);
    const sa = Math.sin(cam.yaw);
    return { z: dx * ca + dy * sa, s: -dx * sa + dy * ca };
  }

  private horizon(cam: ViewCamera): number {
    return this.H * HORIZON_K + cam.pitch + Math.sin(cam.bob) * 3;
  }

  /** Clip a camera-space segment to the near plane. Null when wholly behind. */
  private clipNear(a: { z: number; s: number }, b: { z: number; s: number }): [{ z: number; s: number }, { z: number; s: number }] | null {
    if (a.z < NEAR && b.z < NEAR) return null;
    if (a.z >= NEAR && b.z >= NEAR) return [a, b];
    const k = (NEAR - a.z) / (b.z - a.z);
    const m = { z: NEAR, s: a.s + (b.s - a.s) * k };
    return a.z < NEAR ? [m, b] : [a, m];
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  render(
    delta: number, cam: ViewCamera, bodies: ViewBody[], props: ViewProp[], entities: ViewEntity[], threats: ViewThreat[],
    skip: Set<Phaser.GameObjects.GameObject>, hud: ViewHud,
  ): void {
    if (!this.open || !this.scenery || !this.overlay || !this.hud) return;
    this.t += delta / 1000;
    const turned = Phaser.Math.Angle.Wrap(cam.yaw - this.lastYaw);
    this.lastYaw = cam.yaw;
    this.lag += (Phaser.Math.Clamp(-turned * 9, -1, 1) - this.lag) * Math.min(1, delta / 90);
    const g = this.scenery;
    g.clear();
    const HY = this.horizon(cam);
    const wc: WorldCam = { x: cam.x, y: cam.y, yaw: cam.yaw, horizon: HY, bounds: cam.bounds };
    if (this.world) {
      this.world.render(delta, wc, bodies, props, skip, {
        cheer: hud.crowdBounce > 0 ? 1 : 0, boo: hud.jeering ? 1 : 0, frenzy: hud.crowdBounce > 1 ? 1 : 0, hurt: Math.max(hud.hurt, hud.blast),
      });
    } else {
      this.paintSky(g, cam, HY);
      this.paintFloor(g, cam, HY);
      this.paintWalls(g, cam, HY, hud);
      for (const b of bodies) {
        const s = 48 * (b.f.sizeMult || 1);
        entities.push({ kind: 'sprite', x: b.f.x, y: b.f.y, texture: b.f.texture.key, height: s, width: s, alpha: Math.max(0.35, b.f.alpha) });
      }
    }
    const spots = bodies.map((b) => ({ b, p: MythWorld3D.project(wc, b.f.x, b.f.y, 0, this.W) }));
    this.paintEntities(cam, HY, entities, spots.flatMap(({ b, p }) => (p && this.world ? [{ x: p.x, z: p.z, r: 21 * (b.f.sizeMult || 1) * p.k }] : [])));
    this.paintHud(cam, hud);
    const o = this.hud;
    let li = 0;
    let onTarget = false;
    for (const { b, p } of spots) {
      if (!p || p.x < -80 || p.x > this.W + 80) continue;
      const size = b.f.sizeMult || 1, top = p.y - (BODY_H + 34 * size) * p.k, minor = !b.label;
      const w = minor ? Phaser.Math.Clamp(18 * size * p.k, 14, 44) : Phaser.Math.Clamp(46 * size * p.k, 44, 150);
      const y = Math.max(minor ? p.y - (BODY_H + 20 * size) * p.k : top, 92);
      if (Math.abs(p.x - this.W / 2) < 20 * size * p.k) onTarget = true;
      o.fillStyle(0x05030c, 0.85); o.fillRoundedRect(p.x - w / 2 - 2, y - 2, w + 4, 10, 3);
      o.fillStyle(b.hpRatio > 0.35 ? 0x58e06a : 0xff4a5e, 1); o.fillRect(p.x - w / 2, y, w * Phaser.Math.Clamp(b.hpRatio, 0, 1), 6);
      o.fillStyle(0xffffff, 0.35); o.fillRect(p.x - w / 2, y, w * Phaser.Math.Clamp(b.hpRatio, 0, 1), 2);
      if (b.label && li < 6) this.label(li++).setText(b.label).setPosition(p.x, y - 17).setFontSize(11).setDepth(19.86).setVisible(true);
    }
    for (let i = li; i < this.labels.length; i++) this.labels[i].setVisible(false);
    this.paintThreats(o, wc, threats, hud);
    this.paintSight(o, hud, onTarget);
    this.paintRadar(o, cam, bodies, threats);
  }

  /** Brackets on every hostile shot in view, closing in as it does; an arrow round the sight for each one that is not. */
  private paintThreats(g: Phaser.GameObjects.Graphics, cam: WorldCam, threats: ViewThreat[], hud: ViewHud): void {
    const W = this.W, H = this.H, red = this.tint(MYTH.red);
    const arrow = (ang: number, r: number, a: number, size: number, c: number): void => {
      const x = W / 2 + Math.cos(ang) * r, y = H / 2 + Math.sin(ang) * r;
      const p = (d: number, l: number): Phaser.Geom.Point => new Phaser.Geom.Point(x + Math.cos(ang + d) * l, y + Math.sin(ang + d) * l);
      g.fillStyle(c, a); g.fillPoints([p(0, size), p(2.45, size), p(Math.PI, size * 0.35), p(-2.45, size)], true);
    };
    for (const t of threats) {
      const dx = cam.x - t.x, dy = cam.y - t.y, d = Math.hypot(dx, dy), v = Math.hypot(t.vx, t.vy);
      const closing = v < 20 ? 0 : (t.vx * dx + t.vy * dy) / (v * Math.max(1, d));
      if (d > 700 || (v >= 20 && closing < 0.2)) continue;
      const near = 1 - Phaser.Math.Clamp(d / 520, 0, 1), hot = closing > 0.93 || d < 90;
      const p = MythWorld3D.project(cam, t.x, t.y, 22, W);
      if (p && p.x > 6 && p.x < W - 6 && p.y > 0 && p.y < H - 70) {
        const s = Phaser.Math.Clamp(15 * p.k, 9, 60) + (hot ? 3 * Math.sin(this.t * 22) : 0), l = s * 0.45;
        g.lineStyle(hot ? 3 : 1.8, hot ? red : this.tint(MYTH.gold), 0.45 + 0.5 * near);
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          g.strokePoints([new Phaser.Geom.Point(p.x + sx * (s - l), p.y + sy * s), new Phaser.Geom.Point(p.x + sx * s, p.y + sy * s), new Phaser.Geom.Point(p.x + sx * s, p.y + sy * (s - l))], false, false);
        }
      } else {
        // Up is ahead, down is behind.
        arrow(Math.atan2(t.y - cam.y, t.x - cam.x) - cam.yaw - Math.PI / 2, 108 - near * 26, 0.35 + 0.6 * near, 9 + near * 8, hot ? red : this.tint(MYTH.gold));
      }
    }
    if (hud.hurtFrom !== null && hud.hurt > 0.03) {
      const a = hud.hurtFrom - cam.yaw - Math.PI / 2;
      for (let i = 0; i < 4; i++) { g.lineStyle(11 - i * 2.4, red, hud.hurt * (0.25 + i * 0.2)); g.beginPath(); g.arc(W / 2, H / 2, 146 + i * 2, a - 0.42 + i * 0.05, a + 0.42 - i * 0.05); g.strokePath(); }
    }
  }

  /** The sight: four ticks and a dot, red on a body, thrown open by the shot. */
  private paintSight(g: Phaser.GameObjects.Graphics, hud: ViewHud, onTarget: boolean): void {
    const x = this.W / 2, y = this.H / 2, r = (hud.gun === 'shotgun' ? 15 : hud.gun === 'rifle' ? 5 : 8) + hud.recoil * 13;
    const c = this.tint(hud.headMark > 0.05 ? MYTH.gold : onTarget ? MYTH.red : MYTH.star);
    for (const [w, k, a] of [[4.5, this.tint(MYTH.void), 0.7], [2.2, c, 1]]) {
      g.lineStyle(w, k, a);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.lineBetween(x + dx * r, y + dy * r, x + dx * (r + 9), y + dy * (r + 9));
      if (hud.gun === 'shotgun' || hud.gun === 'launcher') g.strokeCircle(x, y, r + 14);
    }
    g.fillStyle(this.tint(MYTH.void), 0.7); g.fillCircle(x, y, 3); g.fillStyle(c, 1); g.fillCircle(x, y, 1.8);
    if (hud.cool < 1) { g.lineStyle(3, this.tint(MYTH.gold), 0.85); g.beginPath(); g.arc(x, y, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hud.cool); g.strokePath(); }
  }

  /** The arena from above, turned so that up is the way you look. */
  private paintRadar(g: Phaser.GameObjects.Graphics, cam: ViewCamera, bodies: ViewBody[], threats: ViewThreat[]): void {
    const X = 82, Y = 196, R = 54, k = R / 420, c = Math.cos(-cam.yaw - Math.PI / 2), s = Math.sin(-cam.yaw - Math.PI / 2);
    const at = (x: number, y: number): { x: number; y: number; d: number } => {
      const dx = (x - cam.x) * k, dy = (y - cam.y) * k, u = dx * c - dy * s, v = dx * s + dy * c, d = Math.hypot(u, v), m = d > R - 5 ? (R - 5) / d : 1;
      return { x: X + u * m, y: Y + v * m, d };
    };
    g.fillStyle(this.tint(MYTH.void), 0.82); g.fillCircle(X, Y, R + 4);
    g.lineStyle(1, this.tint(MYTH.iris), 0.4); g.strokeCircle(X, Y, R * 0.5);
    g.fillStyle(this.tint(MYTH.star), 0.08); g.slice(X, Y, R, -Math.PI * 0.75, -Math.PI * 0.25); g.fillPath();
    // The walls, where they come inside the circle.
    const b = cam.bounds, corners = [[b.x, b.y], [b.right, b.y], [b.right, b.bottom], [b.x, b.bottom]];
    g.lineStyle(2, this.tint(MYTH.haze), 0.75);
    corners.forEach(([x0, y0], i) => {
      const [x1, y1] = corners[(i + 1) % 4];
      let last: { x: number; y: number; d: number } | null = null;
      for (let j = 0; j <= 20; j++) { const p = at(x0 + (x1 - x0) * j / 20, y0 + (y1 - y0) * j / 20); if (last && last.d < R - 5 && p.d < R - 5) g.lineBetween(last.x, last.y, p.x, p.y); last = p; }
    });
    for (const t of threats) { const p = at(t.x, t.y); if (p.d < R) { g.fillStyle(this.tint(MYTH.gold), 1); g.fillCircle(p.x, p.y, 2.2); } }
    for (const q of bodies) { const p = at(q.f.x, q.f.y); g.fillStyle(this.tint(MYTH.void), 1); g.fillCircle(p.x, p.y, 5.4); g.fillStyle(this.tint(MYTH.red), 1); g.fillCircle(p.x, p.y, 4); }
    g.fillStyle(this.tint(MYTH.star), 1); g.fillPoints([new Phaser.Geom.Point(X, Y - 7), new Phaser.Geom.Point(X + 5, Y + 5), new Phaser.Geom.Point(X, Y + 2), new Phaser.Geom.Point(X - 5, Y + 5)], true);
    g.lineStyle(2, this.tint(MYTH.gold), 0.9); g.strokeCircle(X, Y, R + 4);
  }

  private paintSky(g: Phaser.GameObjects.Graphics, cam: ViewCamera, HY: number): void {
    const W = this.W;
    g.fillStyle(this.tint(MYTH.void), 1);
    g.fillRect(0, 0, W, HY);
    // A faint band of nebula low on the horizon, scrolling with the yaw.
    const bandX = ((-cam.yaw / (Math.PI * 2)) * W * 2.4) % W;
    for (let i = -1; i <= 1; i++) {
      g.fillStyle(this.tint(MYTH.violet), 0.22);
      g.fillEllipse(bandX + i * W + W * 0.3, HY - 30, W * 0.9, 70);
      g.fillStyle(this.tint(MYTH.iris), 0.08);
      g.fillEllipse(bandX + i * W + W * 0.3, HY - 46, W * 0.6, 40);
    }
    const half = VIEW_FOV / 2 + 0.25;
    for (const st of this.stars) {
      let d = st.a - cam.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) > half) continue;
      const sx = W / 2 + Math.tan(d) * FOCAL;
      if (sx < -4 || sx > W + 4) continue;
      const sy = HY - st.e * HY * 0.96 - 2;
      const tw = 0.6 + 0.4 * Math.sin(this.t * (1.2 + st.r) + st.a * 9);
      if (st.r > 1.9) star(g, sx, sy, st.r * 1.6, this.tint(st.blue ? MYTH.starBlue : MYTH.star), tw, { points: 4 });
      else { g.fillStyle(this.tint(st.blue ? MYTH.starBlue : MYTH.star), tw); g.fillCircle(sx, sy, st.r * 0.8); }
    }
  }

  private paintFloor(g: Phaser.GameObjects.Graphics, cam: ViewCamera, HY: number): void {
    const W = this.W;
    const H = this.H;
    // Distance bands: the floor darkens toward the horizon.
    const bands = 14;
    for (let i = 0; i < bands; i++) {
      const y0 = HY + (H - HY) * (i / bands);
      const y1 = HY + (H - HY) * ((i + 1) / bands);
      const k = i / bands;
      g.fillStyle(this.tint(k < 0.15 ? MYTH.deep : MYTH.dusk), 1);
      g.fillRect(0, y0, W, y1 - y0 + 1);
      g.fillStyle(this.tint(MYTH.void), 0.75 * (1 - k));
      g.fillRect(0, y0, W, y1 - y0 + 1);
    }
    // The real 80px grid, projected.
    const b = cam.bounds;
    const line = (x0: number, y0: number, x1: number, y1: number): void => {
      const seg = this.clipNear(this.toCam(cam, x0, y0), this.toCam(cam, x1, y1));
      if (!seg) return;
      const [a, c] = seg;
      const ax = W / 2 + (a.s / a.z) * FOCAL;
      const ay = HY + (EYE / a.z) * FOCAL;
      const cx = W / 2 + (c.s / c.z) * FOCAL;
      const cy = HY + (EYE / c.z) * FOCAL;
      g.lineStyle(1, this.tint(MYTH.iris), 0.28);
      g.lineBetween(ax, ay, cx, cy);
    };
    for (let x = Math.ceil(b.x / 80) * 80; x <= b.right; x += 80) line(x, b.y, x, b.bottom);
    for (let y = Math.ceil(b.y / 80) * 80; y <= b.bottom; y += 80) line(b.x, y, b.right, y);
  }

  private paintWalls(g: Phaser.GameObjects.Graphics, cam: ViewCamera, HY: number, hud: ViewHud): void {
    const W = this.W;
    const b = cam.bounds;
    const corners = [
      { x: b.x, y: b.y }, { x: b.right, y: b.y }, { x: b.right, y: b.bottom }, { x: b.x, y: b.bottom },
    ];
    interface Quad { pts: Phaser.Geom.Point[]; z: number; edge: number; seg: [{ z: number; s: number }, { z: number; s: number }] }
    const quads: Quad[] = [];
    for (let e = 0; e < 4; e++) {
      const p0 = corners[e];
      const p1 = corners[(e + 1) % 4];
      const seg = this.clipNear(this.toCam(cam, p0.x, p0.y), this.toCam(cam, p1.x, p1.y));
      if (!seg) continue;
      const [a, c] = seg;
      const ax = W / 2 + (a.s / a.z) * FOCAL;
      const cx = W / 2 + (c.s / c.z) * FOCAL;
      const aTop = HY - ((WALL - EYE) / a.z) * FOCAL;
      const aBot = HY + (EYE / a.z) * FOCAL;
      const cTop = HY - ((WALL - EYE) / c.z) * FOCAL;
      const cBot = HY + (EYE / c.z) * FOCAL;
      quads.push({
        pts: [new Phaser.Geom.Point(ax, aTop), new Phaser.Geom.Point(cx, cTop), new Phaser.Geom.Point(cx, cBot), new Phaser.Geom.Point(ax, aBot)],
        z: (a.z + c.z) / 2, edge: e, seg,
      });
    }
    quads.sort((p, q) => q.z - p.z);
    for (const q of quads) {
      const shade = Phaser.Math.Clamp(1 - q.z / 1400, 0.25, 1);
      g.fillStyle(this.tint(MYTH.dusk), 1);
      g.fillPoints(q.pts, true);
      g.fillStyle(this.tint(MYTH.void), 1 - shade * 0.9);
      g.fillPoints(q.pts, true);
      g.lineStyle(1.5, this.tint(MYTH.iris), 0.55 * shade);
      g.strokePoints(q.pts, true, true);
      // Panel seams every 80px of wall, and the crowd on the parapet above.
      const p0 = corners[q.edge];
      const p1 = corners[(q.edge + 1) % 4];
      const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const ux = (p1.x - p0.x) / len;
      const uy = (p1.y - p0.y) / len;
      for (let d = 80; d < len; d += 80) {
        const c = this.toCam(cam, p0.x + ux * d, p0.y + uy * d);
        if (c.z < NEAR) continue;
        const sx = W / 2 + (c.s / c.z) * FOCAL;
        if (sx < -10 || sx > W + 10) continue;
        const top = HY - ((WALL - EYE) / c.z) * FOCAL;
        const bot = HY + (EYE / c.z) * FOCAL;
        g.lineStyle(1, this.tint(MYTH.iris), 0.3 * Phaser.Math.Clamp(1 - c.z / 1400, 0.2, 1));
        g.lineBetween(sx, top, sx, bot);
        pinpricks(g, this.tint, sx, (top + bot) / 2, Math.min(18, (bot - top) * 0.2), q.edge * 31 + d, 2, this.t, 0.6);
      }
      for (let d = CROWD_STEP / 2; d < len; d += CROWD_STEP) {
        const c = this.toCam(cam, p0.x + ux * d, p0.y + uy * d);
        if (c.z < NEAR * 3) continue;
        const sx = W / 2 + (c.s / c.z) * FOCAL;
        if (sx < -20 || sx > W + 20) continue;
        const top = HY - ((WALL - EYE) / c.z) * FOCAL;
        const s = Phaser.Math.Clamp((FOCAL / c.z) * 9, 2.5, 26);
        const i = q.edge * 97 + Math.round(d);
        const bounce = hud.crowdBounce * (0.5 + 0.5 * Math.abs(Math.sin(this.t * 9 + jitter(11, i) * 6)));
        const lit = hud.crowdArms;
        crowdFigure(g, sx, top - s * 0.2, s, this.tint(jitter(13, i) > 0.5 ? MYTH.crowdLit : MYTH.crowdDark), lit, bounce, hud.crowdArms, Phaser.Math.Clamp(1 - c.z / 1600, 0.3, 1));
      }
    }
  }

  private paintEntities(cam: ViewCamera, HY: number, entities: ViewEntity[], covers: { x: number; z: number; r: number }[]): void {
    const W = this.W;
    interface Placed { e: ViewEntity; z: number; sx: number; sy: number; scale: number }
    const placed: Placed[] = [];
    for (const e of entities) {
      const c = this.toCam(cam, e.x, e.y);
      if (c.z < NEAR) continue;
      const sx = W / 2 + (c.s / c.z) * FOCAL;
      if (sx < -240 || sx > W + 240) continue;
      // Behind somebody: the picture underneath cannot hide it, so leave it out.
      if (covers.some((q) => q.z < c.z - 14 && Math.abs(q.x - sx) < q.r)) continue;
      placed.push({ e, z: c.z, sx, sy: HY + (EYE / c.z) * FOCAL, scale: FOCAL / c.z });
    }
    placed.sort((a, b) => b.z - a.z);
    let imgI = 0;
    let drawI = 0;
    for (let i = 0; i < placed.length; i++) {
      const p = placed[i];
      const depth = 19.1 + (i / Math.max(1, placed.length)) * 0.6;
      if (p.e.kind === 'sprite') {
        if (imgI >= MAX_IMAGES) continue;
        const im = this.image(imgI++);
        im.setTexture(p.e.texture);
        im.setPosition(p.sx, p.sy - (p.e.up ?? 0) * p.scale);
        im.setOrigin(0.5, p.e.up === undefined ? 1 : 0.5).setRotation(p.e.rot ?? 0);
        im.setDisplaySize(p.e.width * p.scale, p.e.height * p.scale);
        im.setAlpha(p.e.alpha ?? 1);
        if (p.e.tint !== undefined) im.setTint(p.e.tint); else im.clearTint();
        im.setDepth(depth).setVisible(true);
        // Shadow, health bar and label on a draw layer just under the sprite.
        if (drawI < MAX_DRAWS) {
          const g = this.draw(drawI++);
          g.setDepth(depth - 0.0005);
          const w = p.e.width * p.scale;
          g.fillStyle(this.tint(MYTH.void), 0.55);
          g.fillEllipse(p.sx, p.sy + 2, w * 0.9, Math.max(3, w * 0.22));
        }
      } else {
        if (drawI >= MAX_DRAWS) continue;
        const g = this.draw(drawI++);
        g.setDepth(depth);
        p.e.draw(g, p.sx, p.sy, p.scale);
      }
    }
    for (let i = imgI; i < this.images.length; i++) this.images[i].setVisible(false);
    for (let i = drawI; i < this.draws.length; i++) this.draws[i].clear();
  }

  private paintHud(cam: ViewCamera, hud: ViewHud): void {
    const W = this.W;
    const H = this.H;
    const o = this.overlay!;
    const g = this.hud!;
    o.clear();
    g.clear();
    // The gun, big in the lower right, swaying with the walk and kicking with the shot. A soft
    // halo behind it keeps the dark metal off the dark floor.
    const swayX = Math.sin(cam.bob) * 7;
    const swayY = Math.abs(Math.cos(cam.bob)) * 6;
    // The butt slam: a quick arc — the gun lunges toward the crosshair and swings stock-first,
    // then falls back. `swing` rises and falls across the animation.
    const swing = hud.butt > 0 ? Math.sin(Math.PI * (1 - hud.butt)) : 0;
    const doom = this.skin === 'doom';
    const m = paintGun3D(g, this.tint, hud.gun, W, H - 64, {
      recoil: hud.butt > 0 ? 0 : hud.recoil, cool: hud.cool, t: this.t, swayX, swayY, swing, lag: this.lag,
    }, doom);
    const wc: WorldCam = { x: cam.x, y: cam.y, yaw: cam.yaw, horizon: this.horizon(cam), bounds: cam.bounds };
    for (const tr of hud.tracers) {
      const e = MythWorld3D.project(wc, tr.x, tr.y, 26, W);
      if (!e) continue;
      const u = Math.min(1, tr.k * 1.7), a = 1 - tr.k, x0 = m.x + (e.x - m.x) * u * 0.7, y0 = m.y + (e.y - m.y) * u * 0.7;
      o.lineStyle(tr.wide * 3, this.tint(MYTH.gold), a * 0.25); o.lineBetween(x0, y0, e.x, e.y);
      o.lineStyle(tr.wide, this.tint(MYTH.star), a); o.lineBetween(x0, y0, e.x, e.y);
      star(o, e.x, e.y, 10 * a, this.tint(MYTH.gold), a, { points: 6, rot: tr.k * 3 });
    }
    if (hud.butt > 0 && hud.butt < 0.7) {
      // The connect: speed lines raking in toward the crosshair and a white crack under it.
      const k = 1 - hud.butt / 0.7;
      const a = Math.min(1, hud.butt * 2.2);
      g.lineStyle(3, this.tint(MYTH.white), a * 0.7);
      for (let i = 0; i < 9; i++) {
        const ang = Math.PI * 0.15 + (i / 8) * Math.PI * 0.75;
        const r0 = 60 + k * 30;
        const r1 = 150 + k * 90;
        g.lineBetween(W / 2 + Math.cos(ang) * r0, H / 2 + Math.sin(ang) * r0, W / 2 + Math.cos(ang) * r1, H / 2 + Math.sin(ang) * r1);
      }
      star(g, W / 2, H / 2 + 26, 30 + k * 30, this.tint(MYTH.white), a * 0.8, { points: 8, inner: 0.25, rot: 0.2 });
    }
    if (hud.blast > 0) {
      // The second blast: a red flush over the whole frame, hot at first.
      g.fillStyle(this.tint(MYTH.red), hud.blast * hud.blast * 0.28);
      g.fillRect(0, 0, W, H);
    }
    if (hud.butt <= 0 && hud.recoil > 0.55) muzzleFlash(g, this.tint, m.x, m.y, (16 + hud.recoil * 10) * (hud.gun === 'pistol' ? 1.6 : 2.5), 1 - (hud.recoil - 0.55) / 0.45);
    const cx = W / 2;
    const cy = H / 2;
    if (hud.hitMark > 0.02) {
      // The hit marker: four short slashes on the diagonals.
      const a = hud.hitMark;
      const c = this.tint(hud.headMark > 0.05 ? MYTH.gold : MYTH.white);
      g.lineStyle(2.5, c, a);
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.lineBetween(cx + dx * 7, cy + dy * 7, cx + dx * 15, cy + dy * 15);
    }
    if (hud.headMark > 0.02) {
      // The headshot: a big gold X, a crown of stars and an expanding ring, and the banner.
      const a = Math.min(1, hud.headMark * 1.6);
      const k = 1 - hud.headMark;
      g.lineStyle(4, this.tint(MYTH.gold), a);
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.lineBetween(cx + dx * 10, cy + dy * 10, cx + dx * 24, cy + dy * 24);
      g.lineStyle(2, this.tint(MYTH.gold), a * 0.8);
      g.strokeCircle(cx, cy, 20 + k * 70);
      for (let i = 0; i < 5; i++) {
        const ang = -Math.PI / 2 + (i - 2) * 0.32;
        star(g, cx + Math.cos(ang) * 40, cy + Math.sin(ang) * 40 - k * 10, 6, this.tint(MYTH.gold), a, { points: 5, rot: -Math.PI / 2 });
      }
      this.headText?.setVisible(true).setAlpha(a).setScale(1 + 0.25 * (1 - Math.min(1, k * 4)));
    } else {
      this.headText?.setVisible(false);
    }
    this.lockText?.setVisible(!hud.locked);
    if (this.toastText) {
      if (hud.toast && hud.toast.a > 0.01) {
        this.toastText.setText(hud.toast.text).setColor(`#${hud.toast.color.toString(16).padStart(6, '0')}`)
          .setAlpha(hud.toast.a).setVisible(true);
      } else {
        this.toastText.setVisible(false);
      }
    }
    // The form's clock: a band of night sky in a gold-filigreed void plate, burning down from
    // the right, a star at each end and a comet riding the burning edge.
    const bw = 220;
    const k = Phaser.Math.Clamp(hud.secondsLeft / hud.seconds, 0, 1);
    const L = W / 2 - bw / 2;
    g.fillStyle(this.tint(MYTH.void), 0.8);
    g.fillRoundedRect(L - 14, 40, bw + 28, 34, 10);
    g.lineStyle(1.2, this.tint(MYTH.gold), 0.65);
    g.strokeRoundedRect(L - 14, 40, bw + 28, 34, 10);
    g.lineStyle(1, this.tint(MYTH.violet), 0.8);
    g.strokeRoundedRect(L - 11, 43, bw + 22, 28, 8);
    // Filigree ticks hanging off the bottom edge.
    for (let i = 0; i <= 8; i++) {
      const tx = L + (bw * i) / 8;
      g.lineStyle(1, this.tint(MYTH.gold), i % 4 === 0 ? 0.7 : 0.35);
      g.lineBetween(tx, 71, tx, i % 4 === 0 ? 76 : 74);
    }
    g.fillStyle(this.tint(MYTH.deep), 1);
    g.fillRoundedRect(L - 1, 60, bw + 2, 9, 4);
    if (k > 0) {
      g.fillStyle(this.tint(MYTH.violet), 1);
      g.fillRoundedRect(L, 61, bw * k, 7, 3);
      g.fillStyle(this.tint(MYTH.iris), 1);
      g.fillRoundedRect(L, 61, bw * k, 4.5, 2);
      g.fillStyle(this.tint(MYTH.star), 0.85);
      g.fillRoundedRect(L, 61.5, bw * k, 1.4, 0.7);
      // Stars twinkling inside the band.
      for (let i = 0; i < 14; i++) {
        const sx = L + 4 + jitter(21, i) * (bw - 8);
        if (sx > L + bw * k - 2) continue;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(this.t * (1.5 + jitter(22, i)) + i));
        g.fillStyle(this.tint(i % 3 ? MYTH.star : MYTH.starBlue), tw);
        g.fillCircle(sx, 63 + jitter(23, i) * 3, 0.8);
      }
      const hx = L + bw * k;
      g.fillStyle(this.tint(MYTH.gold), 0.35);
      g.fillCircle(hx, 64.5, 7);
      star(g, hx, 64.5, 5, this.tint(MYTH.star), 1, { points: 4, rot: this.t * 3 });
    }
    star(g, L - 7, 64.5, 4, this.tint(MYTH.gold), 0.9, { points: 4 });
    star(g, L + bw + 7, 64.5, 4, this.tint(MYTH.gold), 0.9, { points: 4 });
    this.timerText?.setText(`${doom ? 'RIP AND TEAR' : 'FINAL DESTINY'}  ${hud.secondsLeft.toFixed(1)}s`);
    const name = doom ? DOOM_GUN_NAMES[hud.gun] : { pistol: 'PISTOL', shotgun: 'SHOTGUN', launcher: 'GRENADE BARRAGE', rifle: 'HUNTER RIFLE', rocket: 'SHADOW ROCKET' }[hud.gun];
    this.gunText?.setText(`${name}${hud.rapid ? '  · RAPID' : ''}${hud.chain ? '  · CHAIN' : ''}`)
      .setColor(`#${this.tint(MYTH.haze).toString(16).padStart(6, '0')}`);
    // Under the radar: the gun's name on a void plate, then the shards it can spend.
    if (this.gunText) {
      const tw = Math.max(110, this.gunText.width + 22);
      g.fillStyle(this.tint(MYTH.void), 0.72); g.fillRoundedRect(82 - tw / 2, 261, tw, 22, 8);
      g.lineStyle(1, this.tint(MYTH.gold), 0.7); g.strokeRoundedRect(82 - tw / 2, 261, tw, 22, 8);
    }
    for (let i = 0; i < hud.shardMax; i++) {
      const x = 82 + (i - (hud.shardMax - 1) / 2) * 20, on = i < hud.shards;
      g.fillStyle(this.tint(MYTH.void), 0.6); g.fillCircle(x, 300, 9);
      star(g, x, 300, on ? 8 : 5, this.tint(on ? MYTH.shard : MYTH.iris), on ? 1 : 0.5, { points: 4, rot: on ? this.t * 1.5 + i : 0 });
    }
  }

  private image(i: number): Phaser.GameObjects.Image {
    while (this.images.length <= i) this.images.push(this.scene.add.image(0, 0, '__DEFAULT').setDepth(19.2).setVisible(false));
    return this.images[i];
  }

  private draw(i: number): Phaser.GameObjects.Graphics {
    while (this.draws.length <= i) this.draws.push(this.scene.add.graphics().setDepth(19.2));
    const g = this.draws[i];
    g.clear();
    return g;
  }

  private label(i: number): Phaser.GameObjects.Text {
    while (this.labels.length <= i) {
      this.labels.push(this.scene.add.text(0, 0, '', {
        fontSize: '10px', fontFamily: 'Arial Black', color: '#fff6d5', stroke: '#05030c', strokeThickness: 2,
      }).setOrigin(0.5, 0).setDepth(19.5).setVisible(false));
    }
    return this.labels[i];
  }
}
