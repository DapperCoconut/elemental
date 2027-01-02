import Phaser from 'phaser';
import { AvatarSpec, ArmHold, ArmPose, BaseAvatar, ColorFn, FxBase, TAU, easeIn, easeOut } from './ElementVisuals';
import type { MasterLook } from './mastery/Brush';
import { technologyMaster } from './mastery/Looks2';

/**
 * Shared drawing kit for everything Technology renders in the *arena*: the terminal rig (screen
 * hands, a CRT head-window, a column of falling code), the virus / boxed / lag / VPN auras, and
 * every one-shot effect its crunchers, popups, cords and bombs throw off.
 *
 * The generic halves — the tween-backed animation runner and the character rig itself — live in
 * ElementVisuals.ts. What stays here is what makes Technology Technology: the bit.
 *
 * Note on scope: this element deliberately renders a lot of *interface* — a browser window, an
 * admin console, Clippy. That chrome stays as real Text and Rectangle objects, because the joke
 * is that it is chrome. What lives in this file is everything that is supposed to be a thing in
 * the world: the projectiles, the popups that block your view, the cable, the bomb, the fighter.
 */

/** `(base) => displayed` — SkinsKit.technologyColor bound to one owner. */
export type TechColorFn = ColorFn;

export type { ArmGesture, ArmHold } from './ElementVisuals';

export const TECH = {
  /** The case, the board, the bezel. */
  night: 0x0a1218,
  board: 0x0d2740,
  steel: 0x223344,
  slate: 0x2f2f4a,
  wire: 0x8899bb,
  /** The screen. */
  screen: 0x061a12,
  phosphor: 0x33ff88,
  phosphorDim: 0x18a05a,
  mint: 0x44ccaa,
  /** The body orb's mid-tone — the hands are cut from it. */
  teal: 0x17645a,
  /** Signal. */
  cyan: 0x33aaee,
  ice: 0x88ddff,
  white: 0xffffff,
  /** Warnings and money. */
  amber: 0xffdd66,
  gold: 0xffaa44,
  rust: 0xff8822,
  alert: 0xff4444,
  /** Infection. */
  plague: 0x77dd33,
  bile: 0x55dd55,
  /** Chrome that is not yours: ads, assistants, admin. */
  adBlue: 0x2255aa,
  violet: 0xbb88ff,
  plum: 0x552277,
} as const;

export interface Pt { x: number; y: number }

/**
 * The adverts a popup can be running. Each is a real-looking window: a light page, a coloured
 * title bar, a picture, two lines of copy and one very clickable button.
 */
export interface AdVariant {
  head: string; sub: string; btn: string;
  /** Page, title bar and button colours; `ink` is the copy colour as a CSS string. */
  page: number; bar: number; button: number; ink: string;
  icon: 'prize' | 'warning' | 'ram' | 'tag' | 'play' | 'update';
}

export const AD_VARIANTS: AdVariant[] = [
  { head: 'CONGRATULATIONS!', sub: 'You are visitor #1,000,000', btn: 'CLAIM PRIZE', page: 0xfff6c8, bar: 0xcc2222, button: 0x22aa44, ink: '#aa1111', icon: 'prize' },
  { head: 'VIRUS DETECTED', sub: '37 threats on this PC', btn: 'SCAN NOW', page: 0xf2f2f2, bar: 0x1f3f9a, button: 0xcc2222, ink: '#aa1111', icon: 'warning' },
  { head: 'FREE RAM', sub: 'Download 64GB today!', btn: 'DOWNLOAD', page: 0xe6ffe9, bar: 0x1c7a3a, button: 0x1c7a3a, ink: '#0d4a22', icon: 'ram' },
  { head: 'HOT DEALS', sub: '90% OFF everything!!', btn: 'BUY NOW', page: 0xfff0e0, bar: 0xe06a10, button: 0xe02a10, ink: '#7a2a00', icon: 'tag' },
  { head: 'You won\'t BELIEVE', sub: 'this one weird trick', btn: 'CLICK HERE', page: 0xf3e8ff, bar: 0x6a2aa8, button: 0x2266dd, ink: '#3a1466', icon: 'play' },
  { head: 'Update required', sub: 'Your player is out of date', btn: 'INSTALL', page: 0xd8d8d8, bar: 0x000080, button: 0x555555, ink: '#111111', icon: 'update' },
];

// ── Path helpers ──────────────────────────────────────────────────────────

function fillPts(g: Phaser.GameObjects.Graphics, pts: Pt[]): void {
  if (pts.length < 3) return;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.fillPath();
}

function strokePts(g: Phaser.GameObjects.Graphics, pts: Pt[], close = false): void {
  if (pts.length < 2) return;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (close) g.closePath();
  g.strokePath();
}

/** Local-to-world for a shape drawn along `angle` at (cx, cy). */
function frame(cx: number, cy: number, angle: number): (lx: number, ly: number) => Pt {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return (lx, ly) => ({ x: cx + lx * cos - ly * sin, y: cy + lx * sin + ly * cos });
}

// ── The primitive ─────────────────────────────────────────────────────────

/**
 * Technology's primitive: a **bit** — a beveled square cell carrying either a 0 or a 1, drawn as
 * geometry rather than as a font glyph.
 *
 * Drawing it rather than typing it is the whole point. A `scene.add.text('1')` is a character in
 * whatever font the browser felt like; a square with a lit bevel and a ring or a bar punched out
 * of it is a *cell on a board*, which is what this element is made of. It also means a bit can
 * be any size, rotate, and take the owner's skin — none of which a Text can.
 */
export function bitTile(
  g: Phaser.GameObjects.Graphics,
  cx: number, cy: number, angle: number, size: number, one: boolean,
): void {
  const at = frame(cx, cy, angle);
  const h = size / 2;
  fillPts(g, [at(-h, -h), at(h, -h), at(h, h), at(-h, h)]);
  void one;
}

/**
 * The bit in four passes: a dark cell, a lit top-left bevel, the glyph punched through it, and
 * a bloom for the ones that are currently "on".
 */
export function bitTileLayered(
  g: Phaser.GameObjects.Graphics, tint: TechColorFn,
  cx: number, cy: number, angle: number, size: number, one: boolean,
  color: number, alpha: number, lit = true,
): void {
  const at = frame(cx, cy, angle);
  const h = size / 2;

  if (lit) {
    g.fillStyle(tint(color), alpha * 0.22);
    bitTile(g, cx, cy, angle, size * 1.9, one);
  }
  g.fillStyle(tint(TECH.night), alpha * 0.85);
  bitTile(g, cx, cy, angle, size, one);
  // Bevel: two bright edges along the top-left, which is what makes a flat square read as a key.
  g.lineStyle(Math.max(0.6, size * 0.1), tint(color), alpha * 0.55);
  strokePts(g, [at(-h, h), at(-h, -h), at(h, -h)]);

  g.fillStyle(tint(color), alpha);
  if (one) {
    // A 1: a bar with a serif foot, so it never reads as a stray tick.
    fillPts(g, [at(-size * 0.09, -h * 0.62), at(size * 0.09, -h * 0.62), at(size * 0.09, h * 0.5), at(-size * 0.09, h * 0.5)]);
    fillPts(g, [at(-size * 0.26, h * 0.5), at(size * 0.26, h * 0.5), at(size * 0.26, h * 0.68), at(-size * 0.26, h * 0.68)]);
  } else {
    // A 0: a ring, drawn as a stroked ellipse so the hole is genuinely a hole.
    g.lineStyle(Math.max(0.9, size * 0.17), tint(color), alpha);
    const ring: Pt[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * TAU;
      ring.push(at(Math.cos(a) * size * 0.24, Math.sin(a) * size * 0.34));
    }
    strokePts(ring.length ? g : g, ring, true);
  }
}

// ── Element shapes ────────────────────────────────────────────────────────

/**
 * The Cruncher: a wedge-mouthed head that chomps as it flies, with one eye and a lit rim.
 *
 * "Addicting Cruncher" is a thing that eats, and the ability's whole loop is feeding it hits to
 * make it stronger. A shape that visibly opens and closes a mouth says that; a triangle does not.
 */
export function cruncherHead(
  g: Phaser.GameObjects.Graphics, tint: TechColorFn,
  cx: number, cy: number, angle: number, r: number, chomp: number,
  color: number, alpha: number,
): void {
  // Mouth opens to ~55° at full chomp and shuts to a seam.
  const gape = 0.06 + chomp * 0.92;
  const pts: Pt[] = [{ x: cx, y: cy }];
  const from = angle + gape;
  const to = angle + TAU - gape;
  for (let i = 0; i <= 22; i++) {
    const a = from + (to - from) * (i / 22);
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  g.fillStyle(tint(TECH.night), alpha * 0.5);
  fillPts(g, pts.map((p) => ({ x: p.x + 1, y: p.y + 1.8 })));
  g.fillStyle(tint(color), alpha);
  fillPts(g, pts);
  g.lineStyle(Math.max(0.9, r * 0.12), tint(TECH.white), alpha * 0.55);
  strokePts(g, pts, true);
  // The eye, offset up and forward so the head has a direction even mouth-shut.
  const eye = frame(cx, cy, angle)(-r * 0.1, -r * 0.46);
  g.fillStyle(tint(TECH.night), alpha);
  g.fillCircle(eye.x, eye.y, r * 0.2);
  g.fillStyle(tint(TECH.white), alpha * 0.9);
  g.fillCircle(eye.x + Math.cos(angle) * r * 0.06, eye.y + Math.sin(angle) * r * 0.06, r * 0.09);
}

/**
 * A fake OS window: drop shadow, bezel, a title bar with the three buttons, a content area with
 * scanlines, and a couple of text-lines suggested by bars.
 *
 * Popups, boxed fighters and the byte bomb all wear this, which is what ties them together as
 * "software happening to you" rather than as three unrelated rectangles.
 */
export function windowPane(
  g: Phaser.GameObjects.Graphics, tint: TechColorFn,
  cx: number, cy: number, w: number, h: number, t: number, alpha: number,
  o: { body?: number; bar?: number; accent?: number; scan?: boolean; lines?: number } = {},
): void {
  const body = o.body ?? TECH.adBlue;
  const bar = o.bar ?? TECH.slate;
  const accent = o.accent ?? TECH.white;
  const x = cx - w / 2, y = cy - h / 2;
  const barH = Math.min(16, h * 0.22);

  g.fillStyle(tint(TECH.night), alpha * 0.45);
  g.fillRect(x + 3, y + 4, w, h);
  g.fillStyle(tint(body), alpha);
  g.fillRect(x, y, w, h);
  g.fillStyle(tint(bar), alpha);
  g.fillRect(x, y, w, barH);
  g.lineStyle(1.6, tint(accent), alpha * 0.85);
  g.strokeRect(x, y, w, h);

  // The three buttons, and only the close one is red — which is the joke.
  const br = Math.min(3.4, barH * 0.24);
  for (let i = 0; i < 3; i++) {
    g.fillStyle(tint(i === 2 ? TECH.alert : TECH.wire), alpha * 0.95);
    g.fillCircle(x + w - 8 - i * (br * 3), y + barH / 2, br);
  }
  // A title suggested by a bar rather than spelled out — it reads at any size.
  g.fillStyle(tint(accent), alpha * 0.5);
  g.fillRect(x + 6, y + barH / 2 - 1.4, Math.min(w * 0.4, 44), 2.8);

  if (o.scan !== false) {
    // Scanlines crawling down the content area.
    g.fillStyle(tint(TECH.night), alpha * 0.18);
    for (let sy = y + barH + ((t * 22) % 4); sy < y + h - 1; sy += 4) {
      g.fillRect(x + 1, sy, w - 2, 1.4);
    }
  }
  const lines = o.lines ?? 3;
  for (let i = 0; i < lines; i++) {
    const ly = y + barH + 8 + i * ((h - barH - 12) / Math.max(1, lines));
    if (ly > y + h - 5) break;
    g.fillStyle(tint(accent), alpha * 0.28);
    g.fillRect(x + 8, ly, (w - 16) * (0.9 - i * 0.22), 3);
  }
}

/**
 * A CRT terminal window for screen-space HUD chrome (top-left at `x, y`): a bevelled plastic
 * bezel with a drop shadow, a two-tone title bar with square min/max/close buttons, and an
 * inset phosphor screen with crawling scanlines, a slow rolling refresh band and a dark
 * vignette rim. Meant to be repainted every frame so the scanlines and band move.
 */
export function crtWindow(
  g: Phaser.GameObjects.Graphics, tint: TechColorFn,
  x: number, y: number, w: number, h: number, t: number,
  o: { bezel?: number; bar?: number; screen?: number; glow?: number; alpha?: number; barH?: number } = {},
): { sx: number; sy: number; sw: number; sh: number } {
  const bezel = o.bezel ?? TECH.steel;
  const bar = o.bar ?? TECH.slate;
  const screen = o.screen ?? TECH.screen;
  const glow = o.glow ?? TECH.phosphor;
  const a = (o.alpha ?? 1) * (0.97 + 0.03 * Math.sin(t * 47));
  const barH = o.barH ?? 20;

  g.fillStyle(tint(TECH.night), a * 0.5);
  g.fillRoundedRect(x + 4, y + 5, w, h, 6);
  g.fillStyle(tint(bezel), a);
  g.fillRoundedRect(x, y, w, h, 6);
  // bevel: lit top-left edge, shaded bottom-right edge
  g.lineStyle(1.5, tint(TECH.wire), a * 0.7);
  g.beginPath(); g.moveTo(x + 3, y + h - 3); g.lineTo(x + 3, y + 3); g.lineTo(x + w - 3, y + 3); g.strokePath();
  g.lineStyle(1.5, tint(TECH.night), a * 0.8);
  g.beginPath(); g.moveTo(x + w - 2, y + 3); g.lineTo(x + w - 2, y + h - 2); g.lineTo(x + 3, y + h - 2); g.strokePath();

  // title bar
  g.fillStyle(tint(bar), a);
  g.fillRect(x + 4, y + 4, w - 8, barH - 2);
  g.fillStyle(tint(TECH.white), a * 0.12);
  g.fillRect(x + 4, y + 4, w - 8, (barH - 2) / 2);
  // square buttons, close is the red one
  for (let i = 0; i < 3; i++) {
    const bx = x + w - 8 - 13 - i * 15, by = y + 6;
    const bs = barH - 6;
    g.fillStyle(tint(i === 0 ? TECH.alert : TECH.wire), a);
    g.fillRect(bx, by, bs, bs);
    g.fillStyle(tint(TECH.white), a * 0.35);
    g.fillRect(bx, by, bs, 1.5);
    g.lineStyle(1.4, tint(TECH.night), a * 0.85);
    if (i === 0) {
      g.lineBetween(bx + 3, by + 3, bx + bs - 3, by + bs - 3);
      g.lineBetween(bx + bs - 3, by + 3, bx + 3, by + bs - 3);
    } else if (i === 1) {
      g.strokeRect(bx + 3, by + 3, bs - 6, bs - 6);
    } else {
      g.lineBetween(bx + 3, by + bs - 4, bx + bs - 3, by + bs - 4);
    }
  }

  // the screen
  const sx = x + 6, sy = y + barH + 4, sw = w - 12, sh = h - barH - 10;
  g.fillStyle(tint(screen), a);
  g.fillRect(sx, sy, sw, sh);
  g.fillStyle(tint(glow), a * 0.05);
  g.fillRect(sx + sw * 0.1, sy + sh * 0.1, sw * 0.8, sh * 0.8);
  g.fillStyle(tint(TECH.night), a * 0.22);
  for (let ly = sy + ((t * 18) % 3); ly < sy + sh; ly += 3) g.fillRect(sx, ly, sw, 1);
  const band = sy + ((t * 0.35) % 1) * sh;
  g.fillStyle(tint(glow), a * 0.07);
  g.fillRect(sx, Math.max(sy, band - 6), sw, Math.min(12, sy + sh - band + 6));
  g.lineStyle(3, tint(TECH.night), a * 0.45);
  g.strokeRect(sx + 1.5, sy + 1.5, sw - 3, sh - 3);
  g.lineStyle(1, tint(glow), a * 0.4);
  g.strokeRect(sx, sy, sw, sh);
  return { sx, sy, sw, sh };
}

/** A bevelled terminal key-cap button (centred), lit with a phosphor rim when hovered. */
export function crtButton(
  g: Phaser.GameObjects.Graphics, tint: TechColorFn,
  cx: number, cy: number, w: number, h: number, color: number, hover: boolean, t: number,
): void {
  const x = cx - w / 2, y = cy - h / 2;
  if (hover) {
    g.fillStyle(tint(TECH.phosphor), 0.18 + 0.08 * Math.sin(t * 8));
    g.fillRoundedRect(x - 3, y - 3, w + 6, h + 6, 5);
  }
  g.fillStyle(tint(TECH.night), 0.6);
  g.fillRoundedRect(x + 1, y + 3, w, h, 4);
  g.fillStyle(tint(color), 0.97);
  g.fillRoundedRect(x, y, w, h, 4);
  g.fillStyle(tint(TECH.white), hover ? 0.22 : 0.13);
  g.fillRoundedRect(x + 2, y + 2, w - 4, h / 2 - 2, 3);
  g.fillStyle(tint(TECH.night), 0.3);
  g.fillRect(x + 3, y + h - 3, w - 6, 2);
  g.lineStyle(1.3, tint(hover ? TECH.phosphor : TECH.wire), hover ? 0.95 : 0.6);
  g.strokeRoundedRect(x, y, w, h, 4);
}

/** A sheathed cable: a dark jacket with a bright core stripe and a plug on the far end. */
export function cableRun(
  g: Phaser.GameObjects.Graphics, tint: TechColorFn,
  pts: Pt[], color: number, alpha: number, thick = 5, plug = true,
): void {
  if (pts.length < 2) return;
  g.lineStyle(thick * 1.7, tint(TECH.night), alpha * 0.5);
  strokePts(g, pts.map((p) => ({ x: p.x + 1, y: p.y + 2 })));
  g.lineStyle(thick, tint(TECH.steel), alpha);
  strokePts(g, pts);
  g.lineStyle(thick * 0.34, tint(color), alpha * 0.9);
  strokePts(g, pts);
  if (!plug) return;
  // The plug: a body, two pins, and a lit contact.
  const end = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const a = Math.atan2(end.y - prev.y, end.x - prev.x);
  const at = frame(end.x, end.y, a);
  g.fillStyle(tint(TECH.slate), alpha);
  fillPts(g, [at(-9, -6), at(3, -6), at(3, 6), at(-9, 6)]);
  g.fillStyle(tint(TECH.wire), alpha);
  fillPts(g, [at(3, -4), at(9, -4), at(9, -1), at(3, -1)]);
  fillPts(g, [at(3, 1), at(9, 1), at(9, 4), at(3, 4)]);
  g.fillStyle(tint(color), alpha);
  const led = at(-4, 0);
  g.fillCircle(led.x, led.y, 2);
}

/** Torn scanline bands — the look of a signal being interfered with. */
export function crtGlitch(
  g: Phaser.GameObjects.Graphics, tint: TechColorFn,
  cx: number, cy: number, w: number, h: number, color: number, alpha: number, bands = 5,
): void {
  for (let i = 0; i < bands; i++) {
    const by = cy - h / 2 + Math.random() * h;
    const bw = w * (0.3 + Math.random() * 0.7);
    const off = (Math.random() - 0.5) * w * 0.35;
    g.fillStyle(tint(Math.random() > 0.5 ? color : TECH.white), alpha * (0.25 + Math.random() * 0.5));
    g.fillRect(cx - bw / 2 + off, by, bw, 1.6 + Math.random() * 3);
  }
}

// ── TechnologyFx ──────────────────────────────────────────────────────────

export interface TechCrashOpts {
  /** Bits thrown clear. Defaults to radius/8. */
  bits?: number;
  /** Concentric rings. Defaults to 2. */
  rings?: number;
  duration?: number;
  depth?: number;
  color?: number;
  /** Leave a burned-in mark on the floor. Default true. */
  mark?: boolean;
}

/**
 * One-shot Technology effects. Cheap to construct — build one per owner and hand it that owner's
 * colour mapper.
 */
export class TechnologyFx extends FxBase {
  constructor(scene: Phaser.Scene, tint: TechColorFn = (c) => c) {
    super(scene, tint);
  }

  // `color: number` is spelled out on every signature below: without it TypeScript infers the
  // literal type of the TECH default and refuses every other palette entry at the call site.

  /** Blown-out core — the first two frames of any real impact. */
  flash(x: number, y: number, radius: number, depth = 9, color: number = TECH.phosphor): void {
    this.flashIn(x, y, radius, TECH.white, color, depth);
  }

  /**
   * An expanding ring, drawn as a stepped polygon rather than a circle: this element's edges are
   * all axis-aligned, so its shockwaves are too. Segment count scales with radius.
   */
  ring(
    x: number, y: number, from: number, to: number, color: number,
    duration = 420, depth = 8, width = 3,
  ): void {
    const n = Phaser.Math.Clamp(Math.round(to / 7) * 4, 16, 64);
    this.anim(depth, duration, (g, t) => {
      const r = from + (to - from) * easeOut(t);
      g.lineStyle(width * (1 - t * 0.5), this.tint(color), (1 - t) * 0.9);
      const pts: Pt[] = [];
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU;
        // Quantised radius: the ring advances in steps, like something being rasterised.
        const step = Math.round((r / 6)) * 6;
        pts.push({ x: x + Math.cos(a) * step, y: y + Math.sin(a) * step });
      }
      strokePts(g, pts, true);
    });
  }

  /** Bits flung out of something, tumbling and fading. */
  bits(
    x: number, y: number, count: number,
    o: { speed?: number; spread?: number; angle?: number; size?: number; life?: number; depth?: number; color?: number; drift?: number } = {},
  ): void {
    const speed = o.speed ?? 200;
    const spread = o.spread ?? Math.PI;
    const baseAngle = o.angle ?? 0;
    const size = o.size ?? 9;
    const life = o.life ?? 620;
    const depth = o.depth ?? 9;
    const color = o.color ?? TECH.phosphor;
    const drift = o.drift ?? -18;

    const parts = Array.from({ length: count }, () => ({
      a: baseAngle + (Math.random() - 0.5) * spread * 2,
      v: speed * (0.4 + Math.random()),
      s: size * (0.65 + Math.random() * 0.7),
      spin: (Math.random() - 0.5) * 7,
      one: Math.random() < 0.5,
      delay: Math.random() * 0.2,
    }));
    this.anim(depth, life, (g, t) => {
      for (const p of parts) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        const d = p.v * easeOut(lt) * (life / 1000);
        bitTileLayered(g, this.tint,
          x + Math.cos(p.a) * d, y + Math.sin(p.a) * d + drift * lt,
          p.spin * lt, p.s * (1 - lt * 0.35), p.one, color, 0.95 * (1 - lt * lt));
      }
    });
  }

  /** A single bit peeling off a moving thing — the cruncher's trail, the VPN's wake. */
  bit(x: number, y: number, color: number, depth = 13, size = 9, life = 520): void {
    const one = Math.random() < 0.5;
    const spin = (Math.random() - 0.5) * 3;
    const drift = 8 + Math.random() * 14;
    this.anim(depth, life, (g, t) => {
      bitTileLayered(g, this.tint, x, y - drift * t, spin * t, size * (1 - t * 0.3), one,
        color, 0.95 * (1 - t * t));
    });
  }

  /**
   * A crash: white core, stepped shockwaves, bits thrown clear, a burst of torn scanlines and a
   * burned-in rectangle left on the floor.
   */
  crash(x: number, y: number, radius: number, o: TechCrashOpts = {}): void {
    const color = o.color ?? TECH.cyan;
    const count = o.bits ?? Math.max(4, Math.round(radius / 8));
    const rings = o.rings ?? 2;
    const dur = o.duration ?? Math.round(360 + radius * 1.2);
    const depth = o.depth ?? 9;

    if (o.mark !== false) this.burnIn(x, y, radius * 0.6, depth - 6, color);
    this.flash(x, y, radius * 0.42, depth + 2, color);
    for (let i = 0; i < rings; i++) {
      this.scene.time.delayedCall(i * 80, () =>
        this.ring(x, y, radius * 0.2, radius * (1 + i * 0.28),
          i === 0 ? color : TECH.white, Math.round(dur * (0.85 + i * 0.2)), depth, 3 - i * 0.9));
    }
    this.bits(x, y, count, {
      speed: radius * 2, size: 8 + radius / 14, life: Math.round(dur * 1.4), depth: depth + 1, color,
    });
    this.glitch(x, y, radius * 1.6, radius * 1.1, color, Math.round(dur * 0.7), depth + 1);
  }

  /** A burst of torn signal over a rectangle. */
  glitch(
    x: number, y: number, w: number, h: number, color: number = TECH.cyan,
    duration = 320, depth = 16,
  ): void {
    this.anim(depth, duration, (g, t) => {
      crtGlitch(g, this.tint, x, y, w, h, color, 1 - t, 8);
    });
  }

  /** A rectangle burned into the floor where something crashed, fading as the phosphor cools. */
  burnIn(x: number, y: number, radius: number, depth = 3, color: number = TECH.phosphor): void {
    const cells = 3 + Math.floor(Math.random() * 3);
    const seed = Math.random() * TAU;
    this.anim(depth, 1600, (g, t) => {
      const a = (t < 0.06 ? t / 0.06 : 1 - (t - 0.06) / 0.94) * 0.5;
      g.fillStyle(this.tint(TECH.night), a * 0.7);
      g.fillRect(x - radius, y - radius * 0.7, radius * 2, radius * 1.4);
      g.lineStyle(1.4, this.tint(color), a);
      g.strokeRect(x - radius, y - radius * 0.7, radius * 2, radius * 1.4);
      // A few surviving cells still lit inside the burn.
      for (let i = 0; i < cells; i++) {
        const ang = seed + i * 2.399;
        bitTileLayered(g, this.tint,
          x + Math.cos(ang) * radius * 0.55, y + Math.sin(ang) * radius * 0.4, 0,
          radius * 0.28, i % 2 === 0, color, a * 1.6, false);
      }
    });
  }

  /** A packet travelling from one point to another — an upload, a payout, a handoff. */
  packet(
    sx: number, sy: number, tx: number, ty: number,
    o: { count?: number; duration?: number; depth?: number; color?: number; size?: number } = {},
  ): void {
    const count = o.count ?? 5;
    const dur = o.duration ?? 420;
    const depth = o.depth ?? 12;
    const color = o.color ?? TECH.phosphor;
    const size = o.size ?? 9;
    const lags = Array.from({ length: count }, (_, i) => (i / count) * 0.45);
    const ones = Array.from({ length: count }, () => Math.random() < 0.5);
    this.anim(depth, dur, (g, t) => {
      for (let i = 0; i < count; i++) {
        const lt = Phaser.Math.Clamp((t - lags[i]) / (1 - lags[i]), 0, 1);
        if (lt <= 0) continue;
        // Stepped travel: the packet hops rather than sliding, like a progress bar.
        const u = Math.round(lt * 8) / 8;
        bitTileLayered(g, this.tint, sx + (tx - sx) * u, sy + (ty - sy) * u, 0,
          size, ones[i], color, 1 - lt * lt);
      }
    });
  }

  /**
   * A wind-up: a progress bar filling over the caster with bits streaming into it, so a channel
   * reads as something *loading* rather than as a pause.
   */
  loading(
    x: number, y: number, radius: number, duration: number,
    o: { color?: number; depth?: number; follow?: () => { x: number; y: number } } = {},
  ): void {
    const color = o.color ?? TECH.cyan;
    const depth = o.depth ?? 12;
    const follow = o.follow;
    this.anim(depth, duration, (g, t) => {
      const c = follow ? follow() : { x, y };
      const w = radius * 1.9;
      const by = c.y - radius - 12;
      g.fillStyle(this.tint(TECH.night), 0.75);
      g.fillRect(c.x - w / 2, by - 5, w, 10);
      g.lineStyle(1.4, this.tint(color), 0.9);
      g.strokeRect(c.x - w / 2, by - 5, w, 10);
      // Quantised fill, so it ticks forward in blocks.
      const k = Math.round(t * 12) / 12;
      g.fillStyle(this.tint(color), 0.95);
      g.fillRect(c.x - w / 2 + 1.5, by - 3.5, (w - 3) * k, 7);
      // Bits falling into the bar from above.
      for (let i = 0; i < 6; i++) {
        const p = ((t * 2.4 + i / 6) % 1);
        bitTileLayered(g, this.tint,
          c.x + ((i / 5) - 0.5) * w * 0.9, by - 34 + p * 30, 0,
          8, i % 2 === 0, color, 0.9 * (1 - p), false);
      }
      // …and a ring of them closing on the caster.
      const closing = easeIn(t);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU - t * 3;
        const d = radius * (1.7 - closing * 1.2);
        bitTileLayered(g, this.tint, c.x + Math.cos(a) * d, c.y + Math.sin(a) * d,
          0, 9, i % 2 === 0, color, 0.35 + 0.6 * t, false);
      }
    });
  }

  // ── Per-frame painters ──────────────────────────────────────────────────
  // Drawn into a Graphics the caller already owns, because these ride on live gameplay state: a
  // cruncher's chomp cycle, a popup's remaining life, how far down a bomb's fuse has burned.

  /** A Cruncher in flight, mouth working. */
  static drawCruncher(
    g: Phaser.GameObjects.Graphics, tint: TechColorFn,
    x: number, y: number, angle: number, t: number, color: number, alpha: number,
  ): void {
    // A full chomp cycle roughly six times a second — fast enough to read as eating.
    const chomp = 0.5 + 0.5 * Math.sin(t * 19);
    cruncherHead(g, tint, x, y, angle, 11, chomp, color, alpha);
  }

  /**
   * One popup, drawn as a real advert window: drop shadow, grey frame, coloured title bar with a
   * square close box, a light page, a picture down the left and a fat button along the bottom.
   * Returns where the caller's two pieces of text belong.
   */
  static drawAd(
    g: Phaser.GameObjects.Graphics, tint: TechColorFn,
    x: number, y: number, w: number, h: number, t: number, alpha: number, mine: boolean, variant: number,
  ): { headX: number; headY: number; btnX: number; btnY: number } {
    const v = AD_VARIANTS[variant % AD_VARIANTS.length];
    const k = w / 138;
    const x0 = x - w / 2, y0 = y - h / 2;
    const barH = 14 * k;

    g.fillStyle(tint(TECH.night), alpha * 0.4);
    g.fillRect(x0 + 4 * k, y0 + 5 * k, w, h);
    // frame + page
    g.fillStyle(tint(0xc0c0c0), alpha);
    g.fillRect(x0, y0, w, h);
    g.fillStyle(tint(v.page), alpha);
    g.fillRect(x0 + 2 * k, y0 + barH + 1 * k, w - 4 * k, h - barH - 3 * k);
    // title bar, two-tone like every toolkit of the era
    g.fillStyle(tint(v.bar), alpha);
    g.fillRect(x0 + 2 * k, y0 + 2 * k, w - 4 * k, barH - 2 * k);
    g.fillStyle(tint(TECH.white), alpha * 0.22);
    g.fillRect(x0 + 2 * k, y0 + 2 * k, w - 4 * k, (barH - 2 * k) / 2);
    // title text suggested by bars; a favicon dot before it
    g.fillStyle(tint(TECH.white), alpha * 0.9);
    g.fillCircle(x0 + 8 * k, y0 + barH / 2 + 1 * k, 2.6 * k);
    g.fillRect(x0 + 14 * k, y0 + barH / 2 - 0.5 * k, 34 * k, 2.6 * k);
    g.fillStyle(tint(TECH.white), alpha * 0.5);
    g.fillRect(x0 + 51 * k, y0 + barH / 2 - 0.5 * k, 16 * k, 2.6 * k);
    // min / max / close, square and raised
    for (let i = 0; i < 3; i++) {
      const bx = x0 + w - (13 + i * 12) * k, by = y0 + 3.5 * k, bs = 9 * k;
      g.fillStyle(tint(i === 0 ? 0xdd3333 : 0xc0c0c0), alpha);
      g.fillRect(bx, by, bs, bs);
      g.fillStyle(tint(TECH.white), alpha * 0.55);
      g.fillRect(bx, by, bs, 1.2 * k);
      g.lineStyle(1.2 * k, tint(i === 0 ? TECH.white : TECH.night), alpha);
      if (i === 0) {
        g.lineBetween(bx + 2.2 * k, by + 2.2 * k, bx + bs - 2.2 * k, by + bs - 2.2 * k);
        g.lineBetween(bx + bs - 2.2 * k, by + 2.2 * k, bx + 2.2 * k, by + bs - 2.2 * k);
      } else if (i === 1) {
        g.strokeRect(bx + 2.2 * k, by + 2.2 * k, bs - 4.4 * k, bs - 4.4 * k);
      } else {
        g.lineBetween(bx + 2.2 * k, by + bs - 2.6 * k, bx + bs - 2.2 * k, by + bs - 2.6 * k);
      }
    }
    // raised outer bevel
    g.lineStyle(1.2 * k, tint(TECH.white), alpha * 0.9);
    strokePts(g, [{ x: x0, y: y0 + h }, { x: x0, y: y0 }, { x: x0 + w, y: y0 }]);
    g.lineStyle(1.2 * k, tint(0x555555), alpha * 0.9);
    strokePts(g, [{ x: x0 + w, y: y0 }, { x: x0 + w, y: y0 + h }, { x: x0, y: y0 + h }]);
    if (mine) {
      // Yours carries a mint rim so you can tell cover from clutter at a glance.
      g.lineStyle(1.6 * k, tint(TECH.mint), alpha * (0.7 + 0.3 * Math.sin(t * 5)));
      g.strokeRect(x0 - 1.5 * k, y0 - 1.5 * k, w + 3 * k, h + 3 * k);
    }

    // the picture
    const ix = x0 + 24 * k, iy = y0 + barH + 26 * k;
    const beat = 1 + 0.07 * Math.sin(t * 8 + variant);
    switch (v.icon) {
      case 'prize': {
        // a starburst rosette
        const pts: Pt[] = [];
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * TAU + t * 0.8, r = (i % 2 ? 9 : 15) * k * beat;
          pts.push({ x: ix + Math.cos(a) * r, y: iy + Math.sin(a) * r });
        }
        g.fillStyle(tint(0xffcc00), alpha);
        fillPts(g, pts);
        g.fillStyle(tint(0xcc2222), alpha);
        g.fillCircle(ix, iy, 6.5 * k);
        g.fillStyle(tint(TECH.white), alpha);
        g.fillRect(ix - 1.2 * k, iy - 4 * k, 2.4 * k, 8 * k);
        break;
      }
      case 'warning':
        g.fillStyle(tint(0xffcc00), alpha);
        g.fillTriangle(ix, iy - 14 * k * beat, ix - 15 * k * beat, iy + 11 * k, ix + 15 * k * beat, iy + 11 * k);
        g.lineStyle(1.4 * k, tint(TECH.night), alpha);
        g.strokeTriangle(ix, iy - 14 * k * beat, ix - 15 * k * beat, iy + 11 * k, ix + 15 * k * beat, iy + 11 * k);
        g.fillStyle(tint(TECH.night), alpha);
        g.fillRect(ix - 1.6 * k, iy - 6 * k, 3.2 * k, 9 * k);
        g.fillRect(ix - 1.6 * k, iy + 5 * k, 3.2 * k, 3.2 * k);
        break;
      case 'ram':
        g.fillStyle(tint(0x1c7a3a), alpha);
        g.fillRect(ix - 16 * k, iy - 7 * k, 32 * k, 14 * k);
        g.fillStyle(tint(TECH.night), alpha);
        for (let i = 0; i < 4; i++) g.fillRect(ix - 13.5 * k + i * 7.4 * k, iy - 4.5 * k, 5 * k, 7 * k);
        g.fillStyle(tint(0xffcc00), alpha);
        for (let i = 0; i < 10; i++) g.fillRect(ix - 15 * k + i * 3.1 * k, iy + 7 * k, 1.8 * k, 3.4 * k);
        g.fillStyle(tint(TECH.white), alpha * (0.5 + 0.5 * Math.sin(t * 9)));
        g.fillRect(ix - 13.5 * k, iy - 4.5 * k, 5 * k, 1.4 * k);
        break;
      case 'tag': {
        const f = frame(ix, iy, -0.5 + 0.12 * Math.sin(t * 4));
        g.fillStyle(tint(0xe02a10), alpha);
        fillPts(g, [f(-15 * k, 0), f(-6 * k, -9 * k), f(15 * k, -9 * k), f(15 * k, 9 * k), f(-6 * k, 9 * k)]);
        g.fillStyle(tint(v.page), alpha);
        const hole = f(-8 * k, 0);
        g.fillCircle(hole.x, hole.y, 2.4 * k);
        g.lineStyle(2 * k, tint(TECH.white), alpha);
        const a1 = f(0, 5 * k), a2 = f(10 * k, -5 * k);
        g.lineBetween(a1.x, a1.y, a2.x, a2.y);
        const d1 = f(1.5 * k, -4 * k), d2 = f(9 * k, 4 * k);
        g.fillStyle(tint(TECH.white), alpha);
        g.fillCircle(d1.x, d1.y, 2 * k);
        g.fillCircle(d2.x, d2.y, 2 * k);
        break;
      }
      case 'play':
        g.fillStyle(tint(TECH.night), alpha);
        g.fillRect(ix - 16 * k, iy - 11 * k, 32 * k, 22 * k);
        g.fillStyle(tint(0x6a2aa8), alpha * 0.8);
        g.fillRect(ix - 14 * k, iy - 9 * k, 28 * k, 18 * k);
        g.fillStyle(tint(TECH.white), alpha);
        g.fillTriangle(ix - 5 * k * beat, iy - 6 * k * beat, ix - 5 * k * beat, iy + 6 * k * beat, ix + 7 * k * beat, iy);
        g.fillStyle(tint(0xdd3333), alpha);
        g.fillRect(ix - 14 * k, iy + 7 * k, 28 * k * ((t * 0.3) % 1), 2 * k);
        break;
      case 'update': {
        g.lineStyle(3 * k, tint(0x000080), alpha);
        g.beginPath();
        g.arc(ix, iy, 10 * k, t * 3, t * 3 + 4.4, false);
        g.strokePath();
        const tip = { x: ix + Math.cos(t * 3 + 4.4) * 10 * k, y: iy + Math.sin(t * 3 + 4.4) * 10 * k };
        g.fillStyle(tint(0x000080), alpha);
        g.fillCircle(tip.x, tip.y, 3.4 * k);
        g.fillRect(ix - 1.4 * k, iy - 5 * k, 2.8 * k, 6 * k);
        g.fillTriangle(ix - 4.5 * k, iy + 1 * k, ix + 4.5 * k, iy + 1 * k, ix, iy + 6 * k);
        break;
      }
    }

    // the button: raised, glossy, and pulsing just enough to be annoying
    const bw = 78 * k, bh = 17 * k;
    const bcx = x, bcy = y0 + h - 14 * k;
    g.fillStyle(tint(TECH.night), alpha * 0.35);
    g.fillRoundedRect(bcx - bw / 2 + 1 * k, bcy - bh / 2 + 2 * k, bw, bh, 3 * k);
    g.fillStyle(tint(v.button), alpha);
    g.fillRoundedRect(bcx - bw / 2, bcy - bh / 2, bw, bh, 3 * k);
    g.fillStyle(tint(TECH.white), alpha * (0.22 + 0.14 * Math.sin(t * 6 + variant)));
    g.fillRoundedRect(bcx - bw / 2 + 1.5 * k, bcy - bh / 2 + 1.5 * k, bw - 3 * k, bh / 2 - 1 * k, 2 * k);
    g.lineStyle(1 * k, tint(TECH.white), alpha * 0.8);
    g.strokeRoundedRect(bcx - bw / 2, bcy - bh / 2, bw, bh, 3 * k);

    return { headX: x + 20 * k, headY: y0 + barH + 25 * k, btnX: bcx, btnY: bcy };
  }

  /**
   * A virus critter: a fat abdomen, a thorax, a head with two feelers and six legs that work in
   * alternating tripods as it runs. Green while it incubates, bloodshot once it is feeding. The
   * Ransomware bug is the same animal in red, half as big again, with a padlock on its back.
   */
  static drawBug(
    g: Phaser.GameObjects.Graphics, tint: TechColorFn,
    x: number, y: number, heading: number, t: number, s: number,
    ransom: boolean, hungry: boolean, moving: boolean, cracked: boolean,
  ): void {
    const f = frame(x, y, heading);
    const shell = ransom ? 0xcc1122 : hungry ? 0x99cc22 : TECH.plague;
    const dark = ransom ? 0x550a12 : 0x2a5510;
    const gait = moving ? Math.sin(t * (ransom ? 34 : 24)) : 0;

    // shadow, so it sits ON the screen rather than in it
    g.fillStyle(tint(TECH.night), 0.4);
    g.fillEllipse(x + 1.5 * s, y + 2.5 * s, 22 * s, 14 * s);

    // legs: three a side, each a two-bone hook; opposite tripods swing in opposite phase
    g.lineStyle(1.6 * s, tint(dark), 1);
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const swing = gait * ((i + (side > 0 ? 1 : 0)) % 2 === 0 ? 1 : -1) * 2.6 * s;
        const hip = f((3 - i * 4.2) * s, side * 3.6 * s);
        const knee = f((4.5 - i * 4.6) * s + swing * 0.5, side * 8.5 * s);
        const foot = f((6 - i * 5.6) * s + swing, side * 12.5 * s);
        strokePts(g, [hip, knee, foot]);
      }
    }
    // feelers
    g.lineStyle(1.2 * s, tint(dark), 1);
    for (const side of [-1, 1]) {
      const wag = Math.sin(t * 9 + side) * 1.6 * s;
      strokePts(g, [f(8.5 * s, side * 1.6 * s), f(12 * s, side * 3.6 * s + wag), f(14.5 * s, side * 2.6 * s + wag)]);
    }
    // abdomen, thorax, head
    const ab = f(-5 * s, 0), th = f(2.4 * s, 0), hd = f(7.6 * s, 0);
    g.fillStyle(tint(dark), 1);
    g.fillCircle(ab.x, ab.y, 7.4 * s);
    g.fillStyle(tint(shell), 1);
    g.fillCircle(ab.x, ab.y, 6.2 * s);
    g.fillCircle(th.x, th.y, 4.6 * s);
    g.fillStyle(tint(dark), 1);
    g.fillCircle(hd.x, hd.y, 3.4 * s);
    // the wing-case seam and two bands across the abdomen
    g.lineStyle(1.1 * s, tint(dark), 0.9);
    const s1 = f(-11 * s, 0), s2 = f(-1 * s, 0);
    g.lineBetween(s1.x, s1.y, s2.x, s2.y);
    for (const bx of [-7.4, -3.6]) {
      const b1 = f(bx * s, -4.6 * s), b2 = f(bx * s, 4.6 * s);
      g.lineBetween(b1.x, b1.y, b2.x, b2.y);
    }
    // gloss
    const gl = f(-6.5 * s, -2.6 * s);
    g.fillStyle(tint(TECH.white), 0.4);
    g.fillCircle(gl.x, gl.y, 1.8 * s);
    // eyes: lit, and red once it is eating you
    for (const side of [-1, 1]) {
      const e = f(8.6 * s, side * 1.7 * s);
      g.fillStyle(tint(hungry || ransom ? TECH.alert : TECH.amber), 1);
      g.fillCircle(e.x, e.y, 1.25 * s);
    }
    if (hungry) {
      g.lineStyle(1.4 * s, tint(TECH.alert), 0.35 + 0.35 * Math.sin(t * 10));
      g.strokeCircle(x, y, 13 * s);
    }
    if (ransom) {
      // the padlock on its back
      const lk = f(-5 * s, 0);
      g.lineStyle(1.6 * s, tint(TECH.amber), 1);
      g.beginPath();
      g.arc(lk.x, lk.y - 2.2 * s, 2.6 * s, Math.PI, 0, false);
      g.strokePath();
      g.fillStyle(tint(TECH.amber), 1);
      g.fillRect(lk.x - 3.6 * s, lk.y - 2.2 * s, 7.2 * s, 5.6 * s);
      g.fillStyle(tint(TECH.night), 1);
      g.fillCircle(lk.x, lk.y + 0.4 * s, 1.1 * s);
      g.lineStyle(1.6 * s, tint(TECH.alert), 0.5 + 0.4 * Math.sin(t * 8));
      g.strokeCircle(x, y, 15 * s);
      if (cracked) {
        // one click in: the shell is split
        g.lineStyle(1.4 * s, tint(TECH.white), 0.95);
        strokePts(g, [f(-11 * s, -4 * s), f(-7 * s, -1 * s), f(-9 * s, 2 * s), f(-3 * s, 5 * s)]);
      }
    }
  }

  /**
   * The Zip Bomb: a document icon with a folded corner and a zipper running down its middle,
   * bulging at the seams — forty-two kilobytes with four petabytes inside.
   */
  static drawZip(
    g: Phaser.GameObjects.Graphics, tint: TechColorFn,
    x: number, y: number, t: number, alpha: number, s: number, torn: boolean,
  ): void {
    const bulge = 1 + 0.06 * Math.sin(t * 7);
    const w = 28 * s * bulge, h = 36 * s;
    const jx = torn ? Math.sin(t * 90) * 3 : 0;
    const x0 = x - w / 2 + jx, y0 = y - h / 2;
    const fold = 8 * s;
    const page: Pt[] = [
      { x: x0, y: y0 }, { x: x0 + w - fold, y: y0 }, { x: x0 + w, y: y0 + fold },
      { x: x0 + w, y: y0 + h }, { x: x0, y: y0 + h },
    ];
    g.fillStyle(tint(TECH.night), alpha * 0.45);
    fillPts(g, page.map((p) => ({ x: p.x + 2 * s, y: p.y + 3 * s })));
    g.fillStyle(tint(0xf2e2a0), alpha);
    fillPts(g, page);
    g.fillStyle(tint(0xc8a850), alpha);
    fillPts(g, [{ x: x0 + w - fold, y: y0 }, { x: x0 + w, y: y0 + fold }, { x: x0 + w - fold, y: y0 + fold }]);
    g.lineStyle(1.6 * s, tint(0x7a5a10), alpha);
    strokePts(g, page, true);
    // the zipper: teeth alternating down the centre line, a pull tab riding it
    const zx = x + jx;
    g.fillStyle(tint(0x555555), alpha);
    g.fillRect(zx - 1 * s, y0 + 2 * s, 2 * s, h - 12 * s);
    for (let i = 0; i < 7; i++) {
      g.fillStyle(tint(i % 2 ? 0x888888 : 0x333333), alpha);
      g.fillRect(zx + (i % 2 ? 0 : -3.2 * s), y0 + (3 + i * 3.2) * s, 3.2 * s, 2.2 * s);
    }
    const pull = y0 + (6 + 9 * (0.5 + 0.5 * Math.sin(t * 2.4))) * s;
    g.fillStyle(tint(TECH.amber), alpha);
    g.fillRoundedRect(zx - 2.6 * s, pull, 5.2 * s, 7 * s, 1.5 * s);
    g.fillStyle(tint(TECH.night), alpha);
    g.fillRect(zx - 1 * s, pull + 3.6 * s, 2 * s, 2 * s);
    // the ".zip" label, as a tag across the bottom
    g.fillStyle(tint(0x2255aa), alpha);
    g.fillRect(x0 + 3 * s, y0 + h - 9 * s, w - 6 * s, 6 * s);
    g.fillStyle(tint(TECH.white), alpha);
    for (let i = 0; i < 3; i++) g.fillRect(x0 + (6 + i * 6) * s, y0 + h - 7.4 * s, 4 * s, 2.6 * s);
    // strain lines popping off the corners as it swells
    g.lineStyle(1.3 * s, tint(TECH.alert), alpha * (0.4 + 0.5 * Math.abs(Math.sin(t * 7))));
    for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const px = x + jx + cx * (w / 2 + 3 * s), py = y + cy * (h / 2 + 3 * s);
      g.lineBetween(px, py, px + cx * 4 * s, py + cy * 4 * s);
    }
  }

  /** ;give's ammunition: a bigger, red, furious cruncher with a brow. */
  static drawPacman(
    g: Phaser.GameObjects.Graphics, tint: TechColorFn,
    x: number, y: number, angle: number, t: number, alpha: number,
  ): void {
    const chomp = 0.5 + 0.5 * Math.sin(t * 30);
    g.fillStyle(tint(TECH.alert), alpha * 0.25);
    g.fillCircle(x, y, 19);
    cruncherHead(g, tint, x, y, angle, 14, chomp, TECH.alert, alpha);
    // the brow, slanted down toward the mouth — the whole difference between hungry and angry
    const f = frame(x, y, angle);
    const b1 = f(-7, -9.5), b2 = f(3.5, -4.5);
    g.lineStyle(2.6, tint(TECH.night), alpha);
    g.lineBetween(b1.x, b1.y, b2.x, b2.y);
  }

  /** ;give's phaser: a stubby sci-fi pistol held out from the body, glowing at the emitter. */
  static drawPhaser(
    g: Phaser.GameObjects.Graphics, tint: TechColorFn,
    x: number, y: number, angle: number, t: number, kick: number, alpha: number,
  ): void {
    // Flip the grip so it always hangs below the barrel, whichever way it points.
    const up = Math.cos(angle) < 0 ? -1 : 1;
    const f = frame(x + Math.cos(angle) * (24 - kick * 5), y + Math.sin(angle) * (24 - kick * 5), angle);
    g.fillStyle(tint(TECH.night), alpha);
    fillPts(g, [f(-6, 2 * up), f(-1, 2 * up), f(-3, 11 * up), f(-8, 11 * up)]);
    g.fillStyle(tint(TECH.steel), alpha);
    fillPts(g, [f(-9, -4.5), f(9, -4.5), f(12, -2), f(12, 2), f(9, 4.5), f(-9, 4.5)]);
    g.lineStyle(1.2, tint(TECH.wire), alpha);
    strokePts(g, [f(-9, -4.5), f(9, -4.5), f(12, -2), f(12, 2), f(9, 4.5), f(-9, 4.5)], true);
    // charge coils along the barrel
    for (let i = 0; i < 3; i++) {
      const lit = ((t * 9) | 0) % 3 === i;
      g.fillStyle(tint(lit ? TECH.amber : TECH.alert), alpha * (lit ? 1 : 0.7));
      const c1 = f(-5 + i * 4.6, -3), c2 = f(-2.6 + i * 4.6, -3), c3 = f(-2.6 + i * 4.6, 3), c4 = f(-5 + i * 4.6, 3);
      fillPts(g, [c1, c2, c3, c4]);
    }
    // the emitter
    const tip = f(14, 0);
    g.fillStyle(tint(TECH.alert), alpha * (0.3 + 0.2 * Math.sin(t * 14) + kick * 0.5));
    g.fillCircle(tip.x, tip.y, 6 + kick * 5);
    g.fillStyle(tint(TECH.white), alpha);
    g.fillCircle(tip.x, tip.y, 2.2 + kick * 2);
  }

  /** A fighter that has been turned into a box. */
  static drawBoxed(
    g: Phaser.GameObjects.Graphics, tint: TechColorFn,
    x: number, y: number, r: number, t: number, alpha: number,
  ): void {
    // A shipping crate: slabs, a taped seam and a stencil, snapping to the movement grid.
    const s = r * 1.5;
    g.fillStyle(tint(TECH.night), alpha * 0.4);
    g.fillEllipse(x, y + s * 0.85, s * 1.9, s * 0.5);
    g.fillStyle(tint(TECH.gold), alpha);
    g.fillRect(x - s, y - s * 0.8, s * 2, s * 1.6);
    g.fillStyle(tint(TECH.rust), alpha * 0.55);
    g.fillRect(x - s, y - s * 0.8, s * 2, s * 0.24);
    g.lineStyle(2, tint(TECH.night), alpha * 0.8);
    g.strokeRect(x - s, y - s * 0.8, s * 2, s * 1.6);
    // Tape down the seam.
    g.fillStyle(tint(TECH.wire), alpha * 0.85);
    g.fillRect(x - s * 0.12, y - s * 0.8, s * 0.24, s * 1.6);
    // A stencil that is unmistakably a fighter in a box.
    g.lineStyle(2, tint(TECH.night), alpha * 0.7);
    strokePts(g, [{ x: x - s * 0.5, y: y + s * 0.2 }, { x: x - s * 0.5, y: y - s * 0.2 }, { x: x - s * 0.2, y: y - s * 0.2 }]);
    strokePts(g, [{ x: x + s * 0.5, y: y + s * 0.2 }, { x: x + s * 0.5, y: y - s * 0.2 }, { x: x + s * 0.2, y: y - s * 0.2 }]);
    // The grid it is stuck on, faintly, under it.
    g.lineStyle(1, tint(TECH.cyan), alpha * (0.14 + 0.08 * Math.sin(t * 4)));
    for (let i = -1; i <= 1; i++) {
      g.lineBetween(x + i * s * 1.8, y - s * 2, x + i * s * 1.8, y + s * 2);
      g.lineBetween(x - s * 2, y + i * s * 1.8, x + s * 2, y + i * s * 1.8);
    }
  }

  /** A byte bomb: a cased charge with a seven-segment countdown on the front. */
  static drawByteBomb(
    g: Phaser.GameObjects.Graphics, tint: TechColorFn,
    x: number, y: number, secondsLeft: number, t: number, alpha: number,
  ): void {
    // Panic ramps as the fuse burns: faster flash, hotter casing.
    const panic = Phaser.Math.Clamp(1 - secondsLeft / 8, 0, 1);
    const beat = Math.sin(t * (5 + panic * 22)) > 0 ? 1 : 0;
    g.fillStyle(tint(TECH.night), alpha * 0.45);
    g.fillEllipse(x, y + 17, 34, 9);
    g.fillStyle(tint(TECH.board), alpha);
    g.fillCircle(x, y, 15);
    g.lineStyle(2, tint(panic > 0.6 ? TECH.alert : TECH.cyan), alpha * (0.6 + 0.4 * beat));
    g.strokeCircle(x, y, 15);
    // Circuit traces round the casing.
    g.lineStyle(1.2, tint(TECH.phosphorDim), alpha * 0.8);
    for (let i = 0; i < 4; i++) {
      const a = t * 0.6 + (i / 4) * TAU;
      strokePts(g, [
        { x: x + Math.cos(a) * 6, y: y + Math.sin(a) * 6 },
        { x: x + Math.cos(a) * 12, y: y + Math.sin(a) * 6 },
        { x: x + Math.cos(a) * 12, y: y + Math.sin(a) * 12 },
      ]);
    }
    // The display: a dark panel with the count drawn as blocks.
    g.fillStyle(tint(TECH.screen), alpha);
    g.fillRect(x - 10, y - 5, 20, 10);
    const digits = Math.max(0, Math.min(9, Math.ceil(secondsLeft)));
    g.fillStyle(tint(panic > 0.6 ? TECH.alert : TECH.phosphor), alpha * (0.55 + 0.45 * beat));
    for (let i = 0; i < digits; i++) {
      g.fillRect(x - 9 + (i % 5) * 3.6, y - 3.6 + Math.floor(i / 5) * 4, 2.4, 3);
    }
  }

  /** The Upload cord: a cable from the caster to a head that is looking for something to grab. */
  static drawCord(
    g: Phaser.GameObjects.Graphics, tint: TechColorFn,
    sx: number, sy: number, hx: number, hy: number, t: number, alpha: number, parked: boolean,
  ): void {
    // The cable sags between the two ends and swings, so it never reads as a laser.
    const mx = (sx + hx) / 2 + Math.sin(t * 2.2) * 12;
    const my = (sy + hy) / 2 + Math.abs(hx - sx) * 0.09 + Math.cos(t * 2.6) * 8;
    const pts: Pt[] = [];
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
      pts.push({ x: a * sx + b * mx + c * hx, y: a * sy + b * my + c * hy });
    }
    cableRun(g, tint, pts, TECH.phosphor, alpha, 5);
    if (!parked) return;
    // Parked: it sits there scanning, which is worth showing — it is still live.
    g.lineStyle(1.4, tint(TECH.phosphor), alpha * (0.3 + 0.3 * Math.sin(t * 5)));
    g.strokeCircle(hx, hy, 16 + 6 * Math.sin(t * 3));
  }

  /** A goose. It is a goose. */
  static drawGoose(
    g: Phaser.GameObjects.Graphics, tint: TechColorFn,
    x: number, y: number, facing: number, t: number, alpha: number,
  ): void {
    const look = Math.cos(facing) < 0 ? -1 : 1;
    const waddle = Math.sin(t * 9) * 2;
    g.fillStyle(tint(TECH.night), alpha * 0.35);
    g.fillEllipse(x, y + 13, 26, 7);
    // Legs.
    g.lineStyle(2, tint(TECH.gold), alpha);
    g.lineBetween(x - 3, y + 7, x - 3 + waddle * 0.5, y + 13);
    g.lineBetween(x + 3, y + 7, x + 3 - waddle * 0.5, y + 13);
    // Body, neck and head — one long S, which is the whole silhouette of a goose.
    g.fillStyle(tint(TECH.white), alpha);
    g.fillEllipse(x - look * 3, y + 3, 24, 17);
    g.lineStyle(6, tint(TECH.white), alpha);
    strokePts(g, [
      { x: x + look * 5, y: y + 1 },
      { x: x + look * 10, y: y - 8 + waddle * 0.3 },
      { x: x + look * 8, y: y - 15 + waddle * 0.3 },
    ]);
    g.fillStyle(tint(TECH.white), alpha);
    g.fillCircle(x + look * 8, y - 16 + waddle * 0.3, 5);
    g.fillStyle(tint(TECH.gold), alpha);
    fillPts(g, [
      { x: x + look * 11, y: y - 18 + waddle * 0.3 },
      { x: x + look * 19, y: y - 16 + waddle * 0.3 },
      { x: x + look * 11, y: y - 14 + waddle * 0.3 },
    ]);
    g.fillStyle(tint(TECH.night), alpha);
    g.fillCircle(x + look * 9.5, y - 17.5 + waddle * 0.3, 1.4);
    // A wing tucked against the body.
    g.lineStyle(1.6, tint(TECH.wire), alpha * 0.8);
    g.beginPath();
    g.arc(x - look * 3, y + 3, 9, -0.6, 1.4);
    g.strokePath();
  }
}

// ── TechnologyAura ────────────────────────────────────────────────────────

export type TechAuraStyle =
  | 'virus'      // infected: something is eating you from the inside
  | 'boxed'      // stuck on the movement grid
  | 'lag'        // your inputs are arriving late
  | 'vpn'        // mastery passive: the longer you move, the faster you go
  | 'shelter'    // standing under your own popup
  | 'invincible';// admin console, or an Admin Points cash-in

/**
 * A persistent Technology effect riding on a fighter. One Graphics, driven by whoever owns it.
 *
 * The styles differ in *shape* because several stack: a virus crawls, a box grids, lag tears,
 * a VPN streams behind you, shelter roofs you and invincibility encases you.
 */
export class TechnologyAura {
  private g: Phaser.GameObjects.Graphics;
  private t = 0;
  private intensity = 1;
  private angle = 0;

  constructor(
    scene: Phaser.Scene,
    private tint: TechColorFn,
    private style: TechAuraStyle,
    private radius: number,
    depth = 4,
  ) {
    this.g = scene.add.graphics().setDepth(depth);
  }

  /** Usually a remaining or ramp fraction, 0–1. */
  setIntensity(v: number): void { this.intensity = v; }
  setAngle(a: number): void { this.angle = a; }

  update(delta: number, x: number, y: number, alpha = 1): void {
    if (!this.g.active) return;
    this.t += delta / 1000;
    const g = this.g;
    g.clear();
    if (alpha <= 0.02) return;
    const k = Phaser.Math.Clamp(this.intensity, 0, 1);
    const r = this.radius;
    const t = this.t;

    switch (this.style) {
      case 'virus': {
        // Corrupted cells crawling over the body, plus the odd flipped bit.
        for (let i = 0; i < 7; i++) {
          const a = t * 1.6 + (i / 7) * TAU;
          const d = r * (0.75 + 0.25 * Math.sin(t * 3 + i * 2));
          bitTileLayered(g, this.tint, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8,
            Math.sin(t * 4 + i) * 0.3, 8, (i + Math.floor(t * 3)) % 2 === 0,
            TECH.plague, alpha * 0.9, false);
        }
        crtGlitch(g, this.tint, x, y, r * 2, r * 1.7, TECH.plague, alpha * 0.5, 3);
        break;
      }
      case 'boxed': {
        // The grid it is locked to, brighter on the lines it can actually move along.
        g.lineStyle(1.4, this.tint(TECH.cyan), alpha * (0.28 + 0.14 * Math.sin(t * 5)));
        for (let i = -2; i <= 2; i++) {
          g.lineBetween(x + i * r, y - r * 2.4, x + i * r, y + r * 2.4);
          g.lineBetween(x - r * 2.4, y + i * r, x + r * 2.4, y + i * r);
        }
        break;
      }
      case 'lag': {
        // Ghosts of where you were, plus tearing across the body.
        for (let i = 1; i <= 3; i++) {
          g.lineStyle(1.6, this.tint(TECH.cyan), alpha * 0.3 / i);
          g.strokeRect(x - r - i * 4, y - r - i * 4, (r + i * 4) * 2, (r + i * 4) * 2);
        }
        crtGlitch(g, this.tint, x, y, r * 2.4, r * 2, TECH.cyan, alpha * 0.6, 5);
        break;
      }
      case 'vpn': {
        // A stream of packets pulled off behind you, denser the longer the ramp has run.
        if (k <= 0.05) break;
        const n = 2 + Math.round(k * 5);
        for (let i = 0; i < n; i++) {
          const p = (t * 3 + i / n) % 1;
          const a = this.angle + Math.PI + (i - n / 2) * 0.14;
          bitTileLayered(g, this.tint,
            x + Math.cos(a) * r * (0.5 + p * 1.6), y + Math.sin(a) * r * (0.5 + p * 1.6),
            0, 9 * (1 - p * 0.5), i % 2 === 0, TECH.cyan, alpha * 0.9 * (1 - p), false);
        }
        break;
      }
      case 'shelter': {
        // A roof of pixels over your head, and the resistance readout under it.
        g.fillStyle(this.tint(TECH.board), alpha * 0.3);
        g.fillRect(x - r * 1.3, y - r * 1.8, r * 2.6, r * 0.5);
        g.lineStyle(1.4, this.tint(TECH.mint), alpha * 0.7);
        g.strokeRect(x - r * 1.3, y - r * 1.8, r * 2.6, r * 0.5);
        for (let i = 0; i < 5; i++) {
          bitTileLayered(g, this.tint, x + (i - 2) * r * 0.45, y - r * 1.55, 0, 7,
            (i + Math.floor(t * 2)) % 2 === 0, TECH.mint, alpha * 0.85, false);
        }
        break;
      }
      case 'invincible': {
        // A wireframe cage: axis-aligned, unmistakably "not part of the simulation".
        const pulse = 0.5 + 0.5 * Math.sin(t * 6);
        g.lineStyle(2.4, this.tint(TECH.amber), alpha * (0.5 + 0.4 * pulse));
        g.strokeRect(x - r, y - r, r * 2, r * 2);
        g.lineStyle(1.2, this.tint(TECH.white), alpha * 0.6);
        for (let i = 1; i < 4; i++) {
          g.lineBetween(x - r + (i / 4) * r * 2, y - r, x - r + (i / 4) * r * 2, y + r);
          g.lineBetween(x - r, y - r + (i / 4) * r * 2, x + r, y - r + (i / 4) * r * 2);
        }
        break;
      }
    }
  }

  destroy(): void { this.g.destroy(); }
}

// ── TechnologyAvatar ──────────────────────────────────────────────────────

/** Concentric discs of one hand — plain balls cut from the body's teal. */
const TECH_AVATAR: AvatarSpec = {
  hands: [
    { r: 11, color: TECH.cyan, alpha: 0.22 },
    { r: 7.4, color: TECH.teal, alpha: 1 },
    { r: 4.6, color: TECH.mint, alpha: 1 },
    { r: 2, color: TECH.white, alpha: 0.9, ox: -2, oy: -2.2 },
  ],
  eyeWhite: TECH.phosphor,
  eyePupil: TECH.night,
  // Servo-driven hands: they snap to position and barely smear.
  squash: { div: 18, x: 0.3, y: 0.16 },
};

/**
 * The Technology character rig: a plain teal orb of screen-light with two little-screen ball
 * hands and tracking eyes, wearing a single **antenna** on the crown — a short mast with a
 * blinking signal bead, the one thing that says "machine" before anything is cast.
 *
 * Mastery grows the antenna and turns its bead amber (pulsing faster as the VPN ramp banks
 * speed), and adds what only the sysadmin has: an amber HUD visor across the eyes, a second
 * mast, and a tilted ring of amber bit tiles orbiting the body.
 */
export class TechnologyAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = technologyMaster;
  protected formPower(): number { return this.vpn; }
  private fx: TechnologyFx;
  /** Phosphor green for the player, cyan for the NPC, so two Tech fighters never blur together. */
  private accent: number;
  /** VPN ramp, 0–1 — how much speed the mastery passive has banked. */
  private vpn = 0;

  constructor(scene: Phaser.Scene, tint: TechColorFn, owner: 'player' | 'npc' = 'player', depth = 6) {
    super(scene, tint, depth, TECH_AVATAR);
    this.fx = new TechnologyFx(scene, tint);
    this.accent = owner === 'player' ? TECH.phosphor : TECH.cyan;
  }

  /** VPN ramp, 0–1. Speeds up the antenna bead's pulse. */
  setVpn(v: number): void { this.vpn = Phaser.Math.Clamp(v, 0, 1); }

  /**
   * Mastery tell: amber eyes, a wider corona and amber bezel on each hand; `drawExtras` raises
   * the antenna and lights its bead amber. Shape changes, not brighter tints — a tint alone
   * vanishes at gameplay zoom.
   */
  protected applyMastery(on: boolean): void {
    this.setEyeWhite(on ? TECH.amber : TECH.phosphor);
    this.forEachHandLayer(0, (glow) => glow.setRadius(on ? 15 : 11));
    this.forEachHandLayer(1, (shell) => {
      if (on) shell.setStrokeStyle(2, this.tint(TECH.amber), 0.95);
      else shell.setStrokeStyle();
    });
  }

  /** Fast-moving hands shed bits. */
  protected emitTrail(x: number, y: number): void {
    this.fx.bit(x, y, this.accent, 5, 8, 460);
  }

  /** Hands held flat and low, typing. */
  protected extraHoldPose(hold: ArmHold, side: number, idle: ArmPose): ArmPose | null {
    if (hold !== 'brace') return null;
    // Deliberately jittery: this is a keyboard, not a breath.
    const key = Math.random() < 0.4 ? 1 : 0;
    return {
      ang: Math.PI / 2 + side * 0.5,
      dist: 22 + key * 2,
      scale: idle.scale * (1 - key * 0.06),
    };
  }

  /** A soft pool of screen-light, stronger once mastered. */
  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const k = this.intensity * (this.mastered ? 1.15 : 1);
    g.fillStyle(this.tint(this.mastered ? TECH.mint : this.accent), a * (this.mastered ? 0.28 : 0.2) * k);
    g.fillCircle(x, y, 27 * k);
  }

  /**
   * Body markings: printed-circuit traces running across the lower shell to solder pads, and a
   * row of three status LEDs on the chest that blink in sequence. Mastered, an amber HUD visor
   * band sits across the eyes (under them, so they still track) and the traces light amber.
   */
  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const tint = this.tint;
    const m = this.mastered;
    const trace = tint(m ? TECH.amber : TECH.phosphorDim);
    g.lineStyle(1.1, trace, alpha * (m ? 0.75 : 0.5));
    const runs: Pt[][] = [
      [{ x: x - 17, y: y + 6 }, { x: x - 10, y: y + 6 }, { x: x - 6, y: y + 11 }, { x: x - 6, y: y + 16 }],
      [{ x: x + 17, y: y + 5 }, { x: x + 11, y: y + 5 }, { x: x + 8, y: y + 9 }, { x: x + 2, y: y + 9 }],
      [{ x: x + 4, y: y + 19 }, { x: x + 4, y: y + 14 }, { x: x + 12, y: y + 14 }],
    ];
    for (const r of runs) strokePts(g, r);
    g.fillStyle(trace, alpha * 0.9);
    for (const r of runs) { const e = r[r.length - 1]; g.fillCircle(e.x, e.y, 1.5); }
    // status LEDs
    const step = Math.floor(this.t * (m ? 6 : 3)) % 3;
    for (let i = 0; i < 3; i++) {
      const on = i === step;
      g.fillStyle(tint(TECH.night), alpha * 0.8);
      g.fillCircle(x - 4 + i * 4, y + 3, 1.6);
      g.fillStyle(tint(on ? (m ? TECH.amber : this.accent) : TECH.teal), alpha * (on ? 1 : 0.7));
      g.fillCircle(x - 4 + i * 4, y + 3, 1.1);
    }
    if (m) {
      // the HUD visor
      const lx = Math.cos(this.facing) * 2.4;
      g.fillStyle(tint(TECH.night), alpha * 0.6);
      g.fillRoundedRect(x - 15 + lx, y - 9, 30, 10, 4);
      g.lineStyle(1.4, tint(TECH.amber), alpha * 0.95);
      g.strokeRoundedRect(x - 15 + lx, y - 9, 30, 10, 4);
      const sweep = ((this.t * 0.8) % 1) * 26;
      g.fillStyle(tint(TECH.amber), alpha * 0.35);
      g.fillRect(x - 13 + lx + sweep, y - 8, 2, 8);
    }
  }

  /**
   * The antenna, rooted on the crown on a small base cap, raked toward the facing side and
   * swaying as the body moves. Drawn over the sprite so the cap sits on the body.
   */
  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    void a;
    const tint = this.tint;
    const m = this.mastered;
    // Rooted off-centre and raked well over to one side, so the bead stays clear of the
    // health bar that sits straight above the head.
    const side = Math.cos(this.facing) >= 0 ? 1 : -1;
    const rootX = x + side * 8;
    const rootY = y - 18;
    const len = m ? 16 : 13;
    const sway = side * 1.0 + Math.sin(this.t * 2.2) * 0.1;
    const tipX = rootX + Math.sin(sway) * len;
    const tipY = rootY - Math.cos(sway) * len;

    // Base cap: a little dark dome bolted to the crown.
    g.fillStyle(tint(TECH.night), alpha);
    g.fillEllipse(rootX, rootY + 1, 12, 6.5);
    g.fillStyle(tint(TECH.steel), alpha);
    g.fillEllipse(rootX, rootY + 0.4, 9.5, 4.6);

    // Mast: a dark outline under a steel wire, so it reads against any floor.
    g.lineStyle(3.2, tint(TECH.night), alpha);
    g.lineBetween(rootX, rootY, tipX, tipY);
    g.lineStyle(1.6, tint(m ? TECH.amber : TECH.wire), alpha);
    g.lineBetween(rootX, rootY, tipX, tipY);

    // Signal bead: blinks in the accent; amber, bigger and faster with the VPN once mastered.
    const rate = m ? 5 + this.vpn * 7 : 3;
    const pulse = 0.5 + 0.5 * Math.sin(this.t * rate);
    const bead = m ? TECH.amber : this.accent;
    g.fillStyle(tint(bead), alpha * (m ? 0.3 : 0.18) * (0.6 + pulse * 0.4));
    g.fillCircle(tipX, tipY, m ? 7.5 : 5);
    g.fillStyle(tint(TECH.night), alpha);
    g.fillCircle(tipX, tipY, m ? 3.8 : 3.1);
    g.fillStyle(tint(bead), alpha * (0.7 + pulse * 0.3));
    g.fillCircle(tipX, tipY, m ? 2.9 : 2.2);
    g.fillStyle(tint(TECH.white), alpha * 0.7);
    g.fillCircle(tipX - 0.8, tipY - 0.8, 0.8);

    // Signal arcs radiating off the bead when it peaks.
    if (pulse > 0.7) {
      g.lineStyle(1.2, tint(bead), alpha * (pulse - 0.7) * 2.5);
      g.beginPath();
      g.arc(tipX, tipY, m ? 10 : 8, -Math.PI * 0.8, -Math.PI * 0.2, false);
      g.strokePath();
    }

    // Pixel ticks round each hand — a little targeting reticle on every screen-hand.
    for (let i = 0; i < 2; i++) {
      const hx = this.armX[i], hy = this.armY[i];
      if (hx === 0 && hy === 0) continue;
      g.fillStyle(tint(m ? TECH.amber : this.accent), alpha * 0.85);
      for (let k = 0; k < 4; k++) {
        const ka = (k / 4) * Math.PI * 2 + Math.PI / 4;
        g.fillRect(hx + Math.cos(ka) * 9.5 - 1, hy + Math.sin(ka) * 9.5 - 1, 2, 2);
      }
    }

    if (!m) return;
    // ── Mastered only: twin mast + data ring ──
    // A second, shorter mast on the opposite side of the crown, and a tilted ring of amber bit
    // tiles orbiting the body — the sysadmin's halo.
    const r2X = x - side * 8;
    const t2X = r2X - Math.sin(sway) * 10, t2Y = rootY - Math.cos(sway) * 10;
    g.fillStyle(tint(TECH.night), alpha);
    g.fillEllipse(r2X, rootY + 1, 10, 5.5);
    g.lineStyle(3, tint(TECH.night), alpha);
    g.lineBetween(r2X, rootY, t2X, t2Y);
    g.lineStyle(1.4, tint(TECH.amber), alpha);
    g.lineBetween(r2X, rootY, t2X, t2Y);
    g.fillStyle(tint(TECH.amber), alpha * (0.6 + 0.4 * Math.sin(this.t * rate + 2)));
    g.fillCircle(t2X, t2Y, 2.2);
    for (let i = 0; i < 8; i++) {
      const oa = this.t * 1.4 + (i / 8) * Math.PI * 2;
      const ox = x + Math.cos(oa) * 30;
      const oy = y + 4 + Math.sin(oa) * 9;
      const front = Math.sin(oa) > 0;
      // Passing behind the body: hidden by it rather than drawn over the face.
      if (!front && Math.abs(Math.cos(oa)) < 0.75) continue;
      g.fillStyle(tint(TECH.night), alpha * (front ? 0.9 : 0.45));
      g.fillRect(ox - 3, oy - 3, 6, 6);
      g.fillStyle(tint(i % 2 ? TECH.amber : TECH.gold), alpha * (front ? 1 : 0.5));
      g.fillRect(ox - 2, oy - 2, 4, 4);
    }
  }
}
