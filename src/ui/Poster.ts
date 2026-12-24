import Phaser from 'phaser';
import { C, DEPTH, FONT_DISPLAY, FONT_UI, T, hex, mix } from './Theme';
import { drawIcon, IconName } from './Icons';
import { ElementPortrait } from './ElementPortrait';
import { Sfx } from '../audio';

/**
 * The menus' poster style: full-colour panels that all lean the same way, heavy italic lettering, and live fighters
 * for art. Panels slam in from off screen and swell under the pointer. Every selection screen is built from here, so
 * the lean, the lettering and the timing are the same everywhere. See `docs/claude/menu-style.md`.
 */

type G = Phaser.GameObjects.Graphics;
type Obj = Phaser.GameObjects.GameObject;
type Pt = Phaser.Geom.Point;

/** How far an edge moves right for each pixel it climbs. Every slanted edge on every screen uses this. */
export const LEAN = 0.17;
const W = 960, H = 640;

/** A box whose left and right edges lean about its own middle. */
export interface Box { x: number; y: number; w: number; h: number }

/** The four corners of a leaning box, clockwise from top left. `x`,`y` is its centre. */
export function leanPoints(b: Box, grow = 0): Pt[] {
  const hw = b.w / 2 + grow, hh = b.h / 2 + grow, s = hh * LEAN;
  return [[-hw + s, -hh], [hw + s, -hh], [hw - s, hh], [-hw - s, hh]].map(([x, y]) => new Phaser.Geom.Point(b.x + x, b.y + y));
}

/** The leaning box between two x positions measured at the middle of the screen, so neighbours share an edge line. */
export function leanSpan(x0: number, x1: number, y0: number, y1: number): Box {
  const y = (y0 + y1) / 2;
  return { x: (x0 + x1) / 2 + (H / 2 - y) * LEAN, y, w: x1 - x0, h: y1 - y0 };
}

// ── Lettering ────────────────────────────────────────────────────────

export interface PosterTextOpts {
  size: number; color?: string; depth?: number; ox?: number; oy?: number;
  /** Outline width; 0 for none. */
  stroke?: number; strokeColor?: string; spacing?: number;
  /** Shrink to fit this width. */
  max?: number;
}

/** Heavy italic lettering. The weight and slant are asked for outright, so it holds up without Arial Black installed. */
export function posterText(scene: Phaser.Scene, x: number, y: number, s: string, o: PosterTextOpts): Phaser.GameObjects.Text {
  const stroke = o.stroke ?? Math.max(3, Math.round(o.size * 0.16));
  const t = scene.add.text(x, y, s, {
    fontSize: `${o.size}px`, fontFamily: FONT_DISPLAY, fontStyle: 'italic 900', color: o.color ?? '#ffffff',
    stroke: o.strokeColor ?? '#08060e', strokeThickness: stroke, letterSpacing: o.spacing ?? 0,
    // Italic ink overhangs its advance width, and the canvas would cut the last letter.
    padding: { left: 2, right: Math.ceil(o.size * 0.22) },
  }).setOrigin(o.ox ?? 0.5, o.oy ?? 0.5).setDepth(o.depth ?? DEPTH.content);
  fitText(t, o.max);
  return t;
}

/** Shrink a text object to a width; it returns to full size when the string is short enough. */
export function fitText(t: Phaser.GameObjects.Text, max?: number): void {
  if (max) t.setScale(Math.min(1, max / t.width));
}

// ── Painting ─────────────────────────────────────────────────────────

/**
 * Rows of dots that shrink as they climb: printed-poster shading. Clipped to the leaning box.
 * Each is a diamond of two triangles: a screen holds thousands, and as circles they were most of a menu's frame.
 */
export function halftone(g: G, b: Box, color: number, alpha: number, step = 13): void {
  const top = b.y - b.h / 2;
  g.fillStyle(color, alpha);
  for (let row = 0; row * step < b.h; row++) {
    const y = top + b.h - row * step - step / 2, r = (1 - (row * step) / (b.h * 0.85)) * step * 0.48;
    if (r < 1) break;
    const mid = b.x + (b.y - y) * LEAN, half = b.w / 2 - r - 1;
    for (let x = mid - half + (row % 2) * step / 2; x <= mid + half; x += step) {
      g.fillTriangle(x - r, y, x, y - r, x + r, y);
      g.fillTriangle(x - r, y, x + r, y, x, y + r);
    }
  }
}

/** A leaning plate: a flat colour deepening toward the floor, light streaks, dots and a hard edge. */
export function paintLean(g: G, b: Box, color: number, o: { hot?: boolean; muted?: boolean; dots?: boolean; edge?: number } = {}): void {
  const base = o.muted ? mix(C.plate, color, 0.12) : color;
  const p = leanPoints(b);
  g.fillStyle(0x000000, 0.45);
  g.fillPoints(p.map((q) => new Phaser.Geom.Point(q.x + 5, q.y + 6)), true, true);
  const rows = Math.max(10, Math.min(48, Math.round(b.h / 11))), top = o.hot ? mix(base, 0xffffff, 0.18) : mix(base, 0xffffff, 0.04), floor = mix(base, 0x05030c, o.hot ? 0.5 : 0.66);
  for (let i = 0; i < rows; i++) {
    const y0 = b.y - b.h / 2 + (b.h * i) / rows, y1 = b.y - b.h / 2 + (b.h * (i + 1)) / rows + (i < rows - 1 ? 0.6 : 0);
    const a = b.x + (b.y - y0) * LEAN, c = b.x + (b.y - y1) * LEAN, hw = b.w / 2;
    g.fillStyle(mix(top, floor, i / (rows - 1)), 1);
    g.fillPoints([new Phaser.Geom.Point(a - hw, y0), new Phaser.Geom.Point(a + hw, y0), new Phaser.Geom.Point(c + hw, y1), new Phaser.Geom.Point(c - hw, y1)], true, true);
  }
  if (!o.muted) {
    for (const [at, w, al] of [[0.2, 0.09, 0.07], [0.34, 0.03, 0.09], [0.78, 0.14, 0.05]]) {
      g.fillStyle(0xffffff, al * (o.hot ? 1.7 : 1));
      g.fillPoints(leanPoints({ x: b.x - b.w / 2 + b.w * at, y: b.y, w: b.w * w, h: b.h }), true, true);
    }
    if (o.dots !== false) halftone(g, b, 0x000000, 0.2, b.h > 220 ? 18 : 13);
  }
  const edge = o.edge ?? (o.hot ? 0xffffff : mix(base, 0xffffff, 0.5));
  g.lineStyle(o.hot ? 4 : 2, edge, o.muted ? 0.35 : 1);
  g.strokePoints(p, true, true);
}

/** The full-screen ground behind everything: two colours split along the lean, dots, and stripes that drift. */
export function addPosterBackdrop(scene: Phaser.Scene, color: number, second = color): G {
  const g = scene.add.graphics().setDepth(DEPTH.backdrop);
  const a = mix(0x0a0812, color, 0.3), b = mix(0x07060e, second, 0.16);
  g.fillStyle(b, 1); g.fillRect(0, 0, W, H);
  g.fillStyle(a, 1);
  g.fillPoints([new Phaser.Geom.Point(0, 0), new Phaser.Geom.Point(W * 0.62 + H * LEAN, 0), new Phaser.Geom.Point(W * 0.62 - H * LEAN, H), new Phaser.Geom.Point(0, H)], true, true);
  halftone(g, { x: W / 2, y: H / 2, w: W + 260, h: H }, 0x000000, 0.22, 24);
  const s = scene.add.graphics().setDepth(DEPTH.backdrop + 1);
  const gap = 160;
  for (let x = -gap * 2; x < W + gap * 2; x += gap) {
    s.fillStyle(0xffffff, 0.022);
    s.fillPoints(leanPoints({ x, y: H / 2, w: 52, h: H + 20 }), true, true);
  }
  scene.tweens.add({ targets: s, x: gap, duration: 9000, repeat: -1 });
  return g;
}

// ── Header ───────────────────────────────────────────────────────────

export interface PosterHeader { set(title: string, sub?: string, color?: number): void; objects: Obj[] }

/** Height the header takes off the top of the screen. */
export const HEADER_H = 70;

/** The title strip: a leaning banner with the screen's name, and what to do in small type beside it. */
export function addPosterHeader(scene: Phaser.Scene, o: { title: string; sub?: string; color: number; onBack?: () => void; depth?: number }): PosterHeader {
  const depth = o.depth ?? DEPTH.content + 4;
  const g = scene.add.graphics().setDepth(depth);
  const left = o.onBack ? 128 : 24;
  const title = posterText(scene, left + 26, 34, '', { size: 32, ox: 0, depth: depth + 1 });
  const sub = scene.add.text(0, 35, '', { fontSize: '14px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#ffffff' }).setOrigin(0, 0.5).setDepth(depth + 1);
  const objects: Obj[] = [g, title, sub];
  let color = o.color;
  const set = (s: string, line = '', c = color): void => {
    color = c;
    title.setText(s); fitText(title, 560);
    sub.setText(line);
    g.clear();
    g.fillStyle(0x05040a, 0.72); g.fillRect(0, 10, W, 48);
    g.fillStyle(mix(color, 0x000000, 0.3), 1); g.fillRect(0, 58, W, 3);
    const w = title.displayWidth + 52, b: Box = { x: left + w / 2, y: 34, w, h: 54 };
    paintLean(g, b, mix(color, 0x000000, 0.12));
    sub.setX(left + w + 20); fitText(sub, W - 24 - sub.x);
  };
  set(o.title, o.sub);
  if (o.onBack) objects.push(addPosterButton(scene, { x: 66, y: 34, w: 96, h: 38, label: 'BACK', color: 0x4a4a66, size: 16, depth: depth + 2, quiet: true, onClick: o.onBack }).container);
  for (const t of [g, title, sub]) {
    const home = t.x;
    t.x = home - 500;
    scene.tweens.add({ targets: t, x: home, duration: 260, ease: 'Cubic.easeOut' });
  }
  // `set` moves the subtitle, so a header changed mid-slide has to land where it was told to.
  return {
    set: (s, l, c) => { scene.tweens.killTweensOf([g, title, sub]); g.x = 0; title.x = left + 26; set(s, l, c); },
    objects,
  };
}

// ── Buttons ──────────────────────────────────────────────────────────

export interface PosterButton {
  container: Phaser.GameObjects.Container;
  setLabel(s: string): void; setSub(s: string): void; setColor(c: number): void; setDisabled(d: boolean): void;
  pulse(): PosterButton;
}

/** A leaning button. */
export function addPosterButton(scene: Phaser.Scene, o: {
  x: number; y: number; w: number; h: number; label: string; sub?: string; color: number; size?: number;
  icon?: IconName; depth?: number; quiet?: boolean; disabled?: boolean; onClick: () => void; onHover?: () => void; onOut?: () => void;
}): PosterButton {
  const c = scene.add.container(o.x, o.y).setDepth(o.depth ?? DEPTH.content + 2);
  const g = scene.add.graphics(), art = scene.add.graphics();
  const size = o.size ?? Math.round(o.h * 0.42), iconW = o.icon ? size * 1.5 : 0;
  const label = posterText(scene, iconW / 2, o.sub ? -o.h * 0.13 : 0, o.label, { size, max: o.w - 26 - iconW, stroke: Math.max(3, size * 0.2) });
  const sub = scene.add.text(iconW / 2, o.h * 0.27, o.sub ?? '', { fontSize: `${Math.min(15, Math.max(10, Math.round(size * 0.5)))}px`, fontFamily: FONT_UI, fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
  fitText(sub, o.w - 26 - iconW);
  const hit = scene.add.rectangle(0, 0, o.w, o.h, 0xffffff, 0).setInteractive({ useHandCursor: true });
  c.add([g, art, label, sub, hit]);
  let color = o.color, off = !!o.disabled, hot = false;
  const paint = (): void => {
    g.clear();
    paintLean(g, { x: 0, y: 0, w: o.w - o.h * LEAN, h: o.h }, color, { hot: hot && !off, muted: off, dots: o.h > 40 });
    label.setAlpha(off ? 0.4 : 1); sub.setAlpha(off ? 0.4 : 0.9);
    art.clear();
    if (o.icon) drawIcon(art, o.icon, label.x - label.displayWidth / 2 - size * 0.8, 0, size * 0.55, off ? 0x6a6a80 : 0xffffff);
  };
  paint();
  hit.on('pointerover', () => { if (off) return; hot = true; paint(); Sfx.hover(); scene.tweens.add({ targets: c, scale: 1.05, duration: 110, ease: 'Back.easeOut' }); o.onHover?.(); });
  hit.on('pointerout', () => { hot = false; paint(); scene.tweens.add({ targets: c, scale: 1, duration: 120 }); o.onOut?.(); });
  hit.on('pointerdown', () => { if (off) { Sfx.denied(); return; } if (o.quiet) Sfx.back(); else Sfx.click(); o.onClick(); });
  const self: PosterButton = {
    container: c,
    setLabel: (s) => { label.setText(s); fitText(label, o.w - 26 - iconW); paint(); },
    setSub: (s) => { sub.setText(s); fitText(sub, o.w - 26 - iconW); },
    setColor: (v) => { color = v; paint(); },
    setDisabled: (d) => { if (off !== d) { off = d; hot = false; paint(); } },
    pulse: () => { scene.tweens.add({ targets: g, alpha: { from: 1, to: 0.72 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); return self; },
  };
  return self;
}

// ── Panels ───────────────────────────────────────────────────────────

export interface PosterFighter { id: string; mastered?: boolean; scale: number; /** Offset from the panel's centre. */ dx?: number; dy?: number; look?: 'left' | 'right'; skinId?: string | null }

export interface PosterPanelOpts extends Box {
  color: number; label: string; sub?: string; size?: number;
  /** Where the lettering sits, from the panel's centre. Bottom left by default. */
  textAt?: { x: number; y: number; ox?: number };
  /** Room for the lettering, when the panel runs off the screen or is only partly free. */
  textW?: number;
  fighters?: PosterFighter[]; icon?: IconName; iconSize?: number; iconAt?: { x: number; y: number };
  /** Drawn on the panel under its lettering, in the panel's own coordinates (0,0 is its centre). */
  art?: (g: G) => void;
  /** Cut that drawing to the panel's outline. */
  clipArt?: boolean;
  badge?: string; muted?: boolean; depth?: number;
  /** Where it slams in from, and how long after the screen opens. */
  from?: 'left' | 'right' | 'top' | 'bottom'; delay?: number;
  onClick?: () => void; onHover?: () => void; onOut?: () => void;
}

export interface PosterPanel { container: Phaser.GameObjects.Container; portraits: ElementPortrait[]; repaint(active: boolean): void; setShown(on: boolean): void; /** Put more on the panel, in its own coordinates. */ add(o: Obj[]): void; destroy(): void }

/** One big choice: a leaning colour panel with a fighter on it and its name in heavy type. */
export function addPosterPanel(scene: Phaser.Scene, o: PosterPanelOpts): PosterPanel {
  const depth = o.depth ?? DEPTH.panel;
  const box: Box = { x: 0, y: 0, w: o.w, h: o.h };
  // Three layers, because a portrait owns its own container: plate, fighters, lettering.
  const back = scene.add.container(o.x, o.y).setDepth(depth), front = scene.add.container(o.x, o.y).setDepth(depth + 3);
  const plate = scene.add.graphics(), art = scene.add.graphics(), shade = scene.add.graphics(), top = scene.add.graphics();
  back.add([plate, art]); front.add([shade, top]);
  let hot = false, active = false;
  const paint = (): void => { plate.clear(); paintLean(plate, box, o.color, { hot: hot || active, muted: o.muted, edge: active ? 0xffffff : undefined }); };
  paint();
  o.art?.(art);
  const size = o.size ?? 30, at = o.textAt ?? { x: -o.w / 2 + 20 - o.h * LEAN / 2 + 14, y: o.h / 2 - (o.sub ? 46 : 28), ox: 0 };
  if (o.icon) {
    const ia = o.iconAt ?? { x: 0, y: -o.h * 0.1 };
    drawIcon(art, o.icon, ia.x + 3, ia.y + 4, o.iconSize ?? 44, 0x000000);
    drawIcon(art, o.icon, ia.x, ia.y, o.iconSize ?? 44, o.muted ? 0x7a7a90 : mix(o.color, 0xffffff, 0.75));
  }
  // A dark foot under the lettering, so it reads over whatever the fighter is doing.
  const foot = Math.min(o.h * 0.6, size * 1.6 + (o.sub ? 74 : 22));
  for (let i = 0; i < 6; i++) {
    const h = foot * (1 - i / 6), y = o.h / 2 - h / 2 - 1;
    shade.fillStyle(0x05030c, 0.17);
    shade.fillPoints(leanPoints({ x: -y * LEAN, y, w: o.w - 3, h }), true, true);
  }
  const label = posterText(scene, at.x, at.y, o.label, { size, ox: at.ox ?? 0, max: o.textW ?? o.w - 34, color: o.muted ? '#8a8aa0' : '#ffffff' });
  front.add(label);
  if (o.sub) {
    const sub = scene.add.text(at.x + 2, at.y + size * 0.62 + 1, o.sub, { fontSize: '13px', fontFamily: FONT_UI, fontStyle: 'bold', color: o.muted ? '#77778c' : '#f0ecff', lineSpacing: 1, align: (at.ox ?? 0) === 0.5 ? 'center' : 'left', wordWrap: { width: o.textW ?? o.w - 40 } })
      .setOrigin(at.ox ?? 0, 0).setShadow(0, 1, '#000000', 3, false, true);
    front.add(sub);
  }
  if (o.badge) {
    const b = posterText(scene, 0, -o.h / 2 + 18, o.badge, { size: 13, stroke: 0, color: '#181008' });
    const w = b.width + 18, bx = o.w / 2 + o.h * LEAN / 2 - w / 2 - 12;
    b.setX(bx);
    top.fillStyle(C.gold, 1); top.fillPoints(leanPoints({ x: bx, y: -o.h / 2 + 18, w, h: 22 }), true, true);
    front.add(b);
  }
  const mask = leanPoints(o, -2);
  const portraits = (o.fighters ?? []).map((f) => {
    // The box is only where the feet are measured from; the panel's outline is what cuts the picture.
    return new ElementPortrait(scene, {
      x: o.x + (f.dx ?? 0), y: o.y + (f.dy ?? 0), w: 200, h: 200, elementId: f.id, mastered: !!f.mastered, depth: depth + 1,
      scale: f.scale, look: f.look, mask, foot: 0.5, muted: o.muted, skinId: f.skinId,
    });
  });
  let cut: G | null = null;
  if (o.clipArt) {
    cut = scene.make.graphics({}, false);
    cut.fillStyle(0xffffff, 1); cut.fillPoints(mask, true, true);
    art.setMask(cut.createGeometryMask());
  }
  const view = { s: 1, dx: 0, dy: 0 };
  const apply = (): void => {
    cut?.setPosition(o.x * (1 - view.s) + view.dx, o.y * (1 - view.s) + view.dy).setScale(view.s);
    for (const c of [back, front]) c.setScale(view.s).setPosition(o.x + view.dx, o.y + view.dy);
    for (const p of portraits) p.setView(o.x, o.y, view.s, view.dx, view.dy);
  };
  if (o.from) {
    if (o.from === 'left') view.dx = -W; else if (o.from === 'right') view.dx = W; else view.dy = o.from === 'top' ? -H : H;
    apply();
    scene.tweens.add({ targets: view, dx: 0, dy: 0, duration: 300, delay: o.delay ?? 0, ease: 'Back.easeOut', easeParams: [0.9], onUpdate: apply, onComplete: apply });
  }
  if (o.onClick && !o.muted) {
    const hit = scene.add.polygon(0, 0, leanPoints({ x: o.w / 2, y: o.h / 2, w: o.w, h: o.h }).flatMap((p) => [p.x, p.y]), 0xffffff, 0).setOrigin(0, 0).setPosition(-o.w / 2, -o.h / 2);
    hit.setInteractive({ hitArea: new Phaser.Geom.Polygon(leanPoints({ x: o.w / 2, y: o.h / 2, w: o.w, h: o.h })), hitAreaCallback: Phaser.Geom.Polygon.Contains, useHandCursor: true });
    front.add(hit);
    const swell = (s: number): void => { scene.tweens.add({ targets: view, s, duration: 150, ease: 'Back.easeOut', onUpdate: apply, onComplete: apply }); };
    const lift = (d: number): void => { back.setDepth(depth + d); front.setDepth(depth + 3 + d); for (const p of portraits) p.setDepth(depth + 1 + d); };
    hit.on('pointerover', () => { hot = true; paint(); lift(4); swell(1.035); Sfx.hover(); portraits.forEach((p) => p.poke('flex')); o.onHover?.(); });
    hit.on('pointerout', () => { hot = false; paint(); lift(0); swell(1); o.onOut?.(); });
    hit.on('pointerdown', () => { Sfx.click(); o.onClick!(); });
  }
  let dead = false;
  // The scene's own teardown destroys `back` first, so its event takes the rest along and leaves `back` alone.
  const rest = (): void => {
    if (dead) return;
    dead = true;
    scene.tweens.killTweensOf(view);
    portraits.forEach((p) => p.destroy()); front.destroy(); cut?.destroy();
  };
  back.once('destroy', rest);
  const destroy = (): void => { back.destroy(); };
  return {
    container: back, portraits, destroy,
    repaint: (a) => { active = a; paint(); },
    setShown: (on) => { back.setVisible(on); front.setVisible(on); for (const p of portraits) p.setShown(on); },
    add: (more) => { front.add(more); },
  };
}

/** A gold exclamation mark that will not hold still: someone in there wants the player. */
export function addPosterAlert(scene: Phaser.Scene, x: number, y: number, r = 19): Phaser.GameObjects.Container {
  const halo = scene.add.graphics(), g = scene.add.graphics(), k = r / 19;
  for (let i = 3; i >= 1; i--) { halo.fillStyle(C.gold, 0.13); halo.fillCircle(0, 0, r + i * 5 * k); }
  g.fillStyle(0x000000, 0.45); g.fillCircle(2, 4, r + 1);
  g.fillStyle(C.gold, 1); g.fillCircle(0, 0, r); g.lineStyle(3 * k, 0x181008, 1); g.strokeCircle(0, 0, r - 1);
  g.fillStyle(0x181008, 1); g.fillRoundedRect(-3 * k, -11 * k, 6 * k, 14 * k, 3 * k); g.fillCircle(0, 8 * k, 3.4 * k);
  const mark = scene.add.container(x, y, [halo, g]).setName('alert');
  const moves = [
    scene.tweens.add({ targets: mark, y: y - 5 * k, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
    scene.tweens.add({ targets: halo, scale: 1.25, alpha: 0.4, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
  ];
  mark.once('destroy', () => moves.forEach((t) => t.remove()));
  return mark;
}

// ── Name banners ─────────────────────────────────────────────────────

export interface FighterCardOpts extends Box {
  elementId: string | null; color: number; name: string; tag: string; mastered?: boolean;
  look?: 'left' | 'right'; scale?: number; depth?: number; skinId?: string | null; from?: 'left' | 'right'; delay?: number;
}

/** A fighter from the chest up with a name banner across it: one half of a match-up. A `null` element is a question mark. */
export function addFighterCard(scene: Phaser.Scene, o: FighterCardOpts): { objects: Obj[]; portrait: ElementPortrait | null } {
  const color = o.color, right = o.look === 'left', lean = leanPoints({ x: o.x, y: o.y, w: o.w, h: o.h });
  // A card may run off the screen: the picture and lettering are centred on what is left of it.
  const seen = (x0: number, x1: number): [number, number] => [Math.max(0, x0) - o.x, Math.min(W, x1) - o.x];
  const [m0, m1] = seen((lean[0].x + lean[3].x) / 2, (lean[1].x + lean[2].x) / 2), shift = (m0 + m1) / 2;
  const panel = addPosterPanel(scene, {
    x: o.x, y: o.y, w: o.w, h: o.h, color, label: '', size: 24, depth: o.depth, from: o.from, delay: o.delay,
    fighters: o.elementId ? [{ id: o.elementId, mastered: o.mastered, scale: o.scale ?? o.h / 74, dx: shift, dy: -o.h * 0.08, look: o.look, skinId: o.skinId }] : [],
  });
  const front = scene.add.container(o.x, o.y).setDepth((o.depth ?? DEPTH.panel) + 3);
  if (!o.elementId) front.add(posterText(scene, shift, -o.h * 0.12, '?', { size: Math.round(o.h * 0.5), color: hex(mix(color, 0xffffff, 0.4)) }));
  const y = o.h / 2 - 24, mid = -y * LEAN;
  const g = scene.add.graphics();
  g.fillStyle(0x08060e, 0.92); g.fillPoints(leanPoints({ x: mid, y, w: o.w - 4, h: 38 }), true, true);
  g.fillStyle(mix(color, 0xffffff, 0.25), 1); g.fillPoints(leanPoints({ x: mid + (right ? -1 : 1) * (o.w / 2 - 8), y, w: 10, h: 38 }), true, true);
  const ox = right ? 1 : 0, [f0, f1] = seen(o.x + mid - o.w / 2, o.x + mid + o.w / 2), tx = right ? f1 - 20 : f0 + 20, max = f1 - f0 - 44;
  const name = posterText(scene, tx, y + 3, o.name.toUpperCase(), { size: 23, ox, max });
  const tag = posterText(scene, tx, y - 24, o.tag, { size: 12, ox, color: o.mastered ? T.gold : '#ffffff', max });
  front.add([g, name, tag]);
  if (o.from) { front.x += o.from === 'left' ? -W : W; scene.tweens.add({ targets: front, x: o.x, duration: 300, delay: o.delay ?? 0, ease: 'Back.easeOut', easeParams: [0.9] }); }
  front.once('destroy', () => panel.destroy());
  return { objects: [front], portrait: panel.portraits[0] ?? null };
}

/** A photograph of a fighter in solid black. */
export function addSilhouette(scene: Phaser.Scene, x: number, y: number, elementId: string, mastered: boolean, scale: number): Phaser.GameObjects.Image {
  const size = 84, fine = 3, key = ElementPortrait.bake(scene, `sil-${elementId}-${mastered ? 'm' : 'b'}`, { elementId, mastered, w: size * fine, h: size * fine, scale: fine, skinId: null, foot: 0.55 });
  return scene.add.image(x, y, key).setDisplaySize(size * scale, size * scale).setTintFill(0x05030a);
}

// ── Versus ───────────────────────────────────────────────────────────

export interface VersusSide { elementId: string; name: string; color: number; tag: string; mastered?: boolean; skinId?: string | null }

/** "VS" slammed between two sides. */
export function addVsMark(scene: Phaser.Scene, x: number, y: number, size: number, depth: number, delay = 260): Phaser.GameObjects.Text {
  const vs = posterText(scene, x, y, 'VS', { size, color: '#ffd24a', stroke: size * 0.22, depth }).setAlpha(0).setScale(3);
  scene.tweens.add({ targets: vs, scale: 1, alpha: 1, duration: 200, delay, ease: 'Cubic.easeIn', onComplete: () => scene.cameras.main?.shake(110, 0.005) });
  return vs;
}

/** The full-screen versus card: both fighters slam in, VS lands between them, and `done` is called once. A click skips it. */
export function playVersus(scene: Phaser.Scene, you: VersusSide, foe: VersusSide, line: string, done: () => void): void {
  const depth = DEPTH.modal + 20;
  scene.add.rectangle(W / 2, H / 2, W, H, 0x05030a, 1).setDepth(depth).setInteractive().on('pointerdown', () => finish());
  addFighterCard(scene, { ...leanSpan(-160, 474, 0, H), elementId: you.elementId, color: you.color, name: '', tag: '', mastered: you.mastered, skinId: you.skinId, look: 'right', scale: 6.4, depth: depth + 1, from: 'left' });
  addFighterCard(scene, { ...leanSpan(486, 1120, 0, H), elementId: foe.elementId, color: foe.color, name: '', tag: '', mastered: foe.mastered, skinId: foe.skinId ?? null, look: 'left', scale: 6.4, depth: depth + 1, from: 'right', delay: 120 });
  posterText(scene, 40, 500, you.name.toUpperCase(), { size: 50, ox: 0, max: 380, depth: depth + 8 });
  posterText(scene, 40, 456, you.tag, { size: 16, ox: 0, max: 380, depth: depth + 8 });
  posterText(scene, W - 40, 130, foe.name.toUpperCase(), { size: 50, ox: 1, max: 380, depth: depth + 8 });
  posterText(scene, W - 40, 86, foe.tag, { size: 16, ox: 1, max: 380, depth: depth + 8 });
  posterText(scene, W / 2, H - 34, line, { size: 20, depth: depth + 8 });
  addVsMark(scene, W / 2, H / 2, 110, depth + 9, 480);
  scene.time.delayedCall(480, () => Sfx.play('boss-intro'));
  let over = false;
  const finish = (): void => { if (over) return; over = true; done(); };
  scene.time.delayedCall(2100, finish);
}

// ── The dial ─────────────────────────────────────────────────────────

export interface DialStop { label: string; color: number }
export interface DialHandle { set(i: number): void; /** The four corners of a wedge, in screen coordinates. */ corners(i: number, inset: number): { x: number; y: number }[]; objects: Obj[] }

/** A half-circle dial, one coloured wedge a stop, with a needle that swings to the pick. */
export function addDial(scene: Phaser.Scene, o: { x: number; y: number; r: number; inner: number; stops: DialStop[]; value: number; depth?: number; onPick: (i: number) => void }): DialHandle {
  const depth = o.depth ?? DEPTH.panel, n = o.stops.length, span = Math.PI / n, gap = 0.018;
  const g = scene.add.graphics().setDepth(depth), needle = scene.add.graphics().setDepth(depth + 2).setPosition(o.x, o.y);
  const objects: Obj[] = [g, needle];
  let value = o.value, hot = -1;
  const at = (a: number, r: number): Pt => new Phaser.Geom.Point(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r);
  const wedge = (i: number, r0: number, r1: number): Pt[] => {
    const a0 = Math.PI + span * i + gap, a1 = Math.PI + span * (i + 1) - gap, pts: Pt[] = [];
    for (let k = 0; k <= 12; k++) pts.push(at(a0 + ((a1 - a0) * k) / 12, r1));
    for (let k = 12; k >= 0; k--) pts.push(at(a0 + ((a1 - a0) * k) / 12, r0));
    return pts;
  };
  const labels = o.stops.map((s, i) => {
    const a = Math.PI + span * (i + 0.5), p = at(a, (o.r + o.inner) / 2 + 4);
    const t = posterText(scene, p.x, p.y, s.label.toUpperCase(), { size: 15, depth: depth + 1, max: (o.r - o.inner) * 0.92 });
    objects.push(t);
    return t;
  });
  const paint = (): void => {
    g.clear();
    g.fillStyle(0x05030a, 0.8); g.fillCircle(o.x, o.y, o.inner - 6);
    o.stops.forEach((s, i) => {
      const on = i === value, r = o.r + (on ? 12 : i === hot ? 5 : 0);
      g.fillStyle(on ? s.color : mix(s.color, 0x0a0812, i === hot ? 0.45 : 0.68), 1); g.fillPoints(wedge(i, o.inner, r), true, true);
      g.fillStyle(0xffffff, on ? 0.2 : 0.06); g.fillPoints(wedge(i, r - 10, r), true, true);
      g.lineStyle(on ? 3 : 1.5, on ? 0xffffff : mix(s.color, 0xffffff, 0.2), 1); g.strokePoints(wedge(i, o.inner, r), true, true);
      labels[i].setAlpha(on ? 1 : 0.72);
    });
  };
  needle.fillStyle(0x05030a, 1); needle.fillTriangle(o.inner - 30, -11, o.inner - 30, 11, o.inner + 13, 0);
  needle.fillStyle(0xffffff, 1); needle.fillTriangle(o.inner - 27, -7, o.inner - 27, 7, o.inner + 8, 0);
  const angle = (i: number): number => Math.PI + span * (i + 0.5);
  needle.setRotation(angle(value));
  paint();
  const swing = { a: angle(value) };
  const set = (i: number): void => {
    value = i; paint();
    scene.tweens.killTweensOf(swing);
    scene.tweens.add({ targets: swing, a: angle(i), duration: 320, ease: 'Back.easeOut', onUpdate: () => needle.setRotation(swing.a) });
  };
  o.stops.forEach((_s, i) => {
    const pts = wedge(i, o.inner, o.r);
    const hit = scene.add.zone(0, 0, W, H).setOrigin(0).setDepth(depth + 3);
    hit.setInteractive({ hitArea: new Phaser.Geom.Polygon(pts), hitAreaCallback: Phaser.Geom.Polygon.Contains, useHandCursor: true });
    hit.on('pointerover', () => { hot = i; paint(); Sfx.hover(); });
    hit.on('pointerout', () => { if (hot === i) { hot = -1; paint(); } });
    hit.on('pointerdown', () => { Sfx.click(); set(i); o.onPick(i); });
    objects.push(hit);
  });
  return {
    set, objects,
    corners: (i, inset) => {
      const a0 = Math.PI + span * i, a1 = a0 + span, out = inset / o.r + 0.02, inn = inset / o.inner + 0.02;
      return [at(a0 + out, o.r - inset), at(a1 - out, o.r - inset), at(a1 - inn, o.inner + inset), at(a0 + inn, o.inner + inset)];
    },
  };
}
