import Phaser from 'phaser';
import { sharpBody } from '../render/BodyArt';
import { withCurveScale } from '../render/FastGraphics';
import { ArmGesture, BaseAvatar, ColorFn } from '../elements/kits/ElementVisuals';
import { elementBodyTexture, makeElementAvatar } from '../elements/kits/ElementAvatars';
import { makeSkinAvatar } from '../elements/kits/skins/SkinAvatars';
import { getSkinDef, skinColor } from '../data/Skins';
import { equippedFocus, equippedSkin, focusedPair, skinnedColorFn } from './AbilityPreview';

interface PhotoOpts { elementId: string; mastered: boolean; w: number; h: number; scale: number; skinId?: string | null; look?: 'left' | 'right'; foot?: number; /** Drained of colour. Sheet photographs only. */ grey?: boolean }

/** Texels per screen unit in a photograph. */
const PHOTO_RES = 2;
/** One shared sheet of small photographs holds about 150 roster tiles. */
const SHEET_W = 2048, SHEET_H = 1024;
/** Which sheet each photograph is on, and how many of each size have been taken. Textures outlive scenes, so these do too. */
const sheetOf = new Map<string, string>(), sheetCount = new Map<string, number>();

/** An empty texture to work on, kept between photographs. */
function scratch(scene: Phaser.Scene, w: number, h: number, tag = ''): Phaser.Textures.DynamicTexture {
  const name = `portrait-scratch-${w}x${h}${tag}`;
  if (!scene.textures.exists(name)) return scene.textures.addDynamicTexture(name, w, h)!;
  const tex = scene.textures.get(name) as Phaser.Textures.DynamicTexture;
  tex.dirty = true; // `clear` skips a texture it did not see drawn on, and the copies below go round it.
  return tex.clear();
}

// Both copies go straight from texture to texture. `DynamicTexture.draw` passes through one shared buffer that it
// remakes for every change of size, and each remake stalls the game until the graphics card catches up.

/** Draw `from` onto the whole of `to`, which is half its size. */
function halve(scene: Phaser.Scene, from: Phaser.Textures.DynamicTexture, to: Phaser.Textures.DynamicTexture): void {
  const { renderer } = scene.game;
  if (renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) {
    renderer.pipelines.setUtility().copyFrame(from.renderTarget, to.renderTarget);
    renderer.resetScissor();
    renderer.resetViewport();
    return;
  }
  const img = scene.make.image({ key: from.key }, false).setOrigin(0).setScale(0.5);
  to.draw(img, 0, 0);
  img.destroy();
}

/** The same picture in greys. Without WebGL it comes back as it was: the tile's tint has to do. */
function drain(scene: Phaser.Scene, from: Phaser.Textures.DynamicTexture): Phaser.Textures.DynamicTexture {
  const { renderer } = scene.game;
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return from;
  const to = scratch(scene, from.width, from.height, '-grey');
  renderer.pipelines.setUtility().drawFrame(from.renderTarget, to.renderTarget, true, new Phaser.Display.ColorMatrix().grayscale(1));
  renderer.resetScissor();
  renderer.resetViewport();
  return to;
}

/** Copy a `w`×`h` picture onto `sheet` at `x`,`y`. */
function copyOnto(scene: Phaser.Scene, from: Phaser.Textures.DynamicTexture, sheet: Phaser.Textures.DynamicTexture, x: number, y: number, w: number, h: number): void {
  const { renderer } = scene.game;
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) { sheet.draw(from.get(), x, y); return; }
  const { gl } = renderer;
  gl.bindFramebuffer(gl.FRAMEBUFFER, from.renderTarget.framebuffer.webGLFramebuffer);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, sheet.renderTarget.texture.webGLTexture);
  gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, x, y, 0, 0, w, h);
  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

/**
 * A live character portrait: the element's real fighter body with its real rig standing on
 * it, breathing, blinking and looking around, inside a masked box.
 *
 * The element cards used to print an emoji, which said nothing — 🔥 and 🌋 are the same
 * picture to anyone who has not already played fire. This shows the actual character that
 * walks into the arena, including the mastered silhouette and whatever skin is equipped, so
 * the card is a photograph of your fighter rather than a label for it.
 *
 * Everything here is borrowed rather than redrawn, for the same reason `AbilityPreview`
 * refuses to redraw abilities: a hand-painted portrait would drift from the character the
 * moment anyone touched its rig. What this file owns is only the containment (a scaled,
 * masked container) and the idle performance (sway, glances, the odd flourish).
 */
export class ElementPortrait {
  private container: Phaser.GameObjects.Container;
  private maskGfx: Phaser.GameObjects.Graphics;
  private avatar: BaseAvatar | null = null;
  private updateHandler: (t: number, dt: number) => void;
  private needsSort = false;
  private destroyed = false;
  private elapsed = 0;
  /** Countdown to the next unprompted flourish, ms. */
  private nextIdleAt = 2600 + Math.random() * 2600;
  private idleIndex = 0;
  /** Where the fighter has been told to look, or null for the idle glance. */
  private aim: number | null = null;
  /** Where the character stands, in the container's own (pre-scale) coordinates. */
  private readonly footX: number;
  private readonly footY: number;

  constructor(
    private scene: Phaser.Scene,
    private opts: {
      /** Centre of the portrait box, in screen coordinates. */
      x: number; y: number;
      w: number; h: number;
      elementId: string;
      /** Mastered rigs have their own silhouette; the arena drives it off the same flag. */
      mastered: boolean;
      depth: number;
      /** Rig zoom. 1 is arena scale, which is far too big for a card. */
      scale?: number;
      /** Dim the whole portrait — locked and unavailable cards. */
      muted?: boolean;
      /**
       * Show a specific skin instead of whatever is equipped — the trophy hall's vitrines
       * hold the skin an achievement awards. `null` forces the element's own look.
       */
      skinId?: string | null;
      /** Cut the picture to this outline (screen coordinates) instead of the box: slanted panels. */
      mask?: Phaser.Geom.Point[];
      /** Which way the fighter looks. Without it the eyes wander. */
      look?: 'left' | 'right';
      /** Where the feet are, as a fraction of the box's height. */
      foot?: number;
      /** Recolour the rig and its body sprite (top, bottom) in place of a skin: the lab's ghost. */
      tint?: ColorFn;
      bodyTint?: [number, number];
      alpha?: number;
      /** Hands held still at `[left, right]` offsets from the body's centre. See `BaseAvatar.restHands`. */
      restHands?: [[number, number], [number, number]];
    },
  ) {
    const { x, y, w, h, depth } = opts;
    const scale = opts.scale ?? 0.78;

    this.container = scene.add.container(x - w / 2, y - h / 2).setDepth(depth).setScale(scale);
    if (opts.muted) this.container.setAlpha(0.35);
    else if (opts.alpha !== undefined) this.container.setAlpha(opts.alpha);

    this.maskGfx = scene.add.graphics();
    this.maskGfx.fillStyle(0xffffff, 1);
    if (opts.mask) this.maskGfx.fillPoints(opts.mask, true, true);
    else this.maskGfx.fillRect(x - w / 2, y - h / 2, w, h);
    this.maskGfx.setVisible(false);
    this.container.setMask(this.maskGfx.createGeometryMask());

    // Stand the character low in the frame: the rig's crown extras (plumes, crowns, halos)
    // climb ~40px and would otherwise be the first thing the mask cuts off.
    this.footX = (w / scale) / 2;
    this.footY = (h / scale) * (opts.foot ?? 0.62);

    withCurveScale(scale, () => this.build());

    this.updateHandler = (_t, dt) => this.step(dt);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.updateHandler);
    // A scene change tears the display list down without going through the grid's own
    // teardown, and a portrait left driving a destroyed rig throws on the next frame.
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  /**
   * Photograph a portrait into a texture of its own once and return its key. The texture is 2× so it stays crisp under
   * the supersampled camera; show it with `setDisplaySize(w, h)`. Cached in the texture manager under `key`. A roster
   * full of small pictures goes on a shared sheet instead: `bakeOnSheet`.
   */
  static bake(scene: Phaser.Scene, key: string, opts: PhotoOpts): string {
    if (scene.textures.exists(key)) return key;
    ElementPortrait.photograph(scene, opts, () => scene.textures.addDynamicTexture(key, opts.w * PHOTO_RES, opts.h * PHOTO_RES)!);
    return key;
  }

  /** Where the picture `bakeOnSheet` took under `key` is, or null if it has not been taken. */
  static onSheet(key: string): { texture: string; frame: string } | null {
    const texture = sheetOf.get(key);
    return texture ? { texture, frame: key } : null;
  }

  /**
   * Photograph a small portrait into a shared sheet, as the frame `key`. Making a render texture stalls the game until
   * the graphics card catches up, so a hundred pictures must not each make their own.
   */
  static bakeOnSheet(scene: Phaser.Scene, key: string, opts: PhotoOpts): { texture: string; frame: string } {
    const had = ElementPortrait.onSheet(key);
    if (had) return had;
    // A gap round each picture keeps its neighbours from bleeding in when it is shown scaled.
    const GAP = 2, w = opts.w * PHOTO_RES, h = opts.h * PHOTO_RES, size = `${w}x${h}`;
    const cols = Math.floor(SHEET_W / (w + GAP)), room = cols * Math.floor(SHEET_H / (h + GAP));
    const taken = ElementPortrait.photograph(scene, opts, () => scratch(scene, w, h)), shot = opts.grey ? drain(scene, taken) : taken;
    const n = sheetCount.get(size) ?? 0, slot = n % room, texture = `portrait-sheet-${size}-${Math.floor(n / room)}`;
    const sheet = scene.textures.exists(texture)
      ? scene.textures.get(texture) as Phaser.Textures.DynamicTexture : scene.textures.addDynamicTexture(texture, SHEET_W, SHEET_H)!;
    const x = (slot % cols) * (w + GAP), y = Math.floor(slot / cols) * (h + GAP);
    copyOnto(scene, shot, sheet, x, y, w, h);
    sheet.add(key, 0, x, y, w, h);
    sheetCount.set(size, n + 1);
    sheetOf.set(key, texture);
    return { texture, frame: key };
  }

  /** Pose a fighter and draw it on the texture `final` makes: larger than asked, then halved down, because a texture gets no anti-aliasing. */
  private static photograph(scene: Phaser.Scene, opts: PhotoOpts, final: () => Phaser.Textures.DynamicTexture): Phaser.Textures.DynamicTexture {
    const p = new ElementPortrait(scene, {
      x: -4000, y: -4000, w: opts.w, h: opts.h,
      elementId: opts.elementId, mastered: opts.mastered, depth: 0, scale: opts.scale,
      skinId: opts.skinId, look: opts.look, foot: opts.foot,
    });
    try {
      // A few ticks put the hands, eyes and mastered silhouette where they rest.
      p.nextIdleAt = Number.POSITIVE_INFINITY;
      for (let i = 0; i < 3; i++) p.step(16);
      p.container.clearMask();
      // Halving with a linear filter averages exactly four pixels into one, so each step is a clean 2×2 smooth.
      let over = Math.max(opts.w, opts.h) * PHOTO_RES * 4 <= 2048 ? 4 : 2;
      p.container.setPosition(0, 0).setScale(opts.scale * PHOTO_RES * over);
      const at = (k: number): Phaser.Textures.DynamicTexture => k === 1 ? final() : scratch(scene, opts.w * PHOTO_RES * k, opts.h * PHOTO_RES * k);
      let from = at(over);
      from.draw(p.container, 0, 0);
      for (over /= 2; over >= 1; over /= 2) {
        const to = at(over);
        halve(scene, from, to);
        // Too big to leave lying about for the next picture.
        if (from.width > 512) scene.textures.remove(from);
        from = to;
      }
      return from;
    } finally {
      p.destroy();
    }
  }

  /** Slide the whole box (rig and mask) to a new centre, for rooms that pan. */
  moveTo(x: number, y: number): void {
    if (this.destroyed) return;
    const { w, h } = this.opts;
    this.container.setPosition(x - w / 2, y - h / 2);
    this.maskGfx.setPosition(x - this.opts.x, y - this.opts.y);
  }

  /** Swell the picture about a point and slide it, mask and all, so it moves as one with the panel it stands in. */
  setView(px: number, py: number, scale: number, dx = 0, dy = 0): void {
    if (this.destroyed) return;
    const { x, y, w, h } = this.opts, base = this.opts.scale ?? 0.78;
    this.container.setPosition(px + (x - w / 2 - px) * scale + dx, py + (y - h / 2 - py) * scale + dy).setScale(base * scale);
    this.maskGfx.setPosition(px * (1 - scale) + dx, py * (1 - scale) + dy).setScale(scale);
  }

  setDepth(d: number): void { if (!this.destroyed) this.container.setDepth(d); }

  /** Off screen: stop drawing and stop animating. */
  setShown(on: boolean): void { if (!this.destroyed) this.container.setVisible(on); }

  /** Look along `angle` (radians) from now on instead of glancing about. */
  face(angle: number): void { this.aim = angle; }

  /** A one-shot flourish — the grid fires one when the pointer enters the card. */
  poke(gesture: ArmGesture = 'raise'): void {
    this.avatar?.play(gesture, -Math.PI / 2);
    this.nextIdleAt = this.elapsed + 3000;
  }

  private build(): void {
    const { elementId } = this.opts;
    const skin = this.opts.skinId !== undefined ? getSkinDef(this.opts.skinId) : equippedSkin(elementId);
    const tint: ColorFn = this.opts.tint ?? (this.opts.skinId === undefined
      ? skinnedColorFn(elementId)
      : (skin?.palette || skin?.remap) ? ((base) => skinColor(skin, base)) : ((c) => c));

    // The body sprite first, so the rig's hands and eyes land on top of a torso rather than
    // hanging in the air. Two elements paint their own body instead and have no texture.
    const bodyTex = elementBodyTexture(this.scene, elementId);
    if (bodyTex) {
      this.capture(() => {
        const art = sharpBody(this.scene, bodyTex, this.opts.scale ?? 0.78);
        const body = this.scene.add.image(this.footX, this.footY, art.key).setScale(art.unit).setDepth(5);
        const bt = this.opts.bodyTint ?? (this.opts.skinId === undefined ? focusedPair(equippedFocus(elementId), skin?.bodyTint) : skin?.bodyTint);
        if (bt) body.setTintFill(bt[0], bt[0], bt[1], bt[1]);
        return body;
      });
    }

    // A skin that replaces the character wins over the element's own rig, exactly as it
    // does in the arena — the card has to show the fighter the player actually fields.
    const avatar = this.capture(() =>
      makeSkinAvatar(skin?.id ?? null, this.scene) ?? makeElementAvatar(elementId, this.scene, tint));
    if (avatar) {
      this.capture(() => avatar.captureInto((o) => this.adopt(o)));
      avatar.restHands = this.opts.restHands ?? null;
      this.avatar = avatar;
    }
  }

  private step(deltaMs: number): void {
    if (this.destroyed || !this.avatar || !this.container.visible) return;
    this.elapsed += deltaMs;

    // Avatars build a private Fx in their constructor that this class never sees, and its
    // gestures emit through it during `update` — so the drive has to happen inside a capture
    // window or the sparks land loose on the menu. Same reasoning as `AbilityPreviewBox`.
    withCurveScale(this.opts.scale ?? 0.78, () => this.capture(() => {
      const a = this.avatar!;
      // A slow glance across the frame. Facing barely moves the hands (they orbit on their
      // own), so this reads almost entirely in the eyes, which is the point.
      const { look } = this.opts, sway = Math.sin(this.elapsed / 1600);
      a.setFacing(this.aim !== null ? this.aim : look ? (look === 'left' ? Math.PI : 0) + sway * 0.3 : sway * 1.25 - Math.PI / 12);
      a.setMastered(this.opts.mastered);
      if (this.elapsed >= this.nextIdleAt) {
        // Alternate so a row of five cards never falls into lockstep.
        const IDLES: ArmGesture[] = ['flex', 'raise', 'sweep', 'clap'];
        a.play(IDLES[this.idleIndex++ % IDLES.length], -Math.PI / 2);
        this.nextIdleAt = this.elapsed + 4200 + Math.random() * 3600;
      }
      a.update(deltaMs, this.footX, this.footY, 1);
    }));

    // Child depths were set before reparenting, so the container was never flagged dirty.
    if (this.needsSort) { this.container.sort('depth'); this.needsSort = false; }
  }

  /** Pull one object into the masked box; destroy stragglers that arrive after teardown. */
  private adopt<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    if (this.destroyed || !this.container.active) {
      (obj as Phaser.GameObjects.GameObject & { destroy(): void }).destroy();
      return obj;
    }
    this.container.add(obj);
    this.needsSort = true;
    return obj;
  }

  /** Run `fn` and adopt everything new on the scene's display list afterwards. */
  private capture<T>(fn: () => T): T {
    const list = this.scene.children.list;
    const before = new Set(list);
    let out: T;
    try {
      out = fn();
    } finally {
      // Snapshot first: adopting mutates the very array being walked.
      for (const o of [...list]) if (!before.has(o)) this.adopt(o);
    }
    return out;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.updateHandler);
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    this.avatar?.destroy();
    this.avatar = null;
    this.container.destroy();
    this.maskGfx.destroy();
  }
}
