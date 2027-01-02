import Phaser from 'phaser';
import { Brush, type MasterLook } from './mastery/Brush';

/**
 * Shared drawing engine behind every element's visual kit.
 *
 * Fire and Water each grew their own copy of the same three things — a tween-backed
 * animation runner, the blown-out impact flash, and the whole ball-hands-and-eyes character
 * rig. Life is the third element to need them, so the generic halves live here and each
 * element's file keeps only what is genuinely its own: its primitive shape, its palette and
 * its effects.
 *
 * Nothing in this file picks a colour. Every drawing call takes one from the caller, so an
 * element's palette (and its skin) stays the element's business.
 */

/** `(base) => displayed` — an owner's skin mapper, or the identity. */
export type ColorFn = (base: number) => number;

export const TAU = Math.PI * 2;

export const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);
export const easeIn = (t: number): number => t * t;

/**
 * Handed every display object an Fx or avatar creates, when one is installed.
 *
 * In the arena nobody installs one and effects go straight to the scene root at world
 * coordinates, which is what they want. The ability previews on the info screen install one
 * to pull the very same effects into a small masked box — see `ui/AbilityPreview.ts`. That is
 * the whole reason this hook exists: a preview that redrew the art itself would drift from
 * the real ability the moment anyone tuned it.
 */
export type GfxSink = (obj: Phaser.GameObjects.GameObject) => void;

// ── FxBase ────────────────────────────────────────────────────────────────

/**
 * The bit of every element's `Fx` class that has nothing to do with that element: the
 * animation runner and the impact flash.
 */
export abstract class FxBase {
  /** Installed by a preview harness; undefined in the arena. See `GfxSink`. */
  protected sink?: GfxSink;

  constructor(protected scene: Phaser.Scene, protected tint: ColorFn = (c) => c) {}

  /**
   * Route everything this Fx draws from here on into `sink` instead of leaving it loose in
   * the scene. Sticky for the life of the instance, so effects an ability spawns from a
   * `delayedCall` land in the same place as the ones it spawned immediately.
   */
  setSink(sink?: GfxSink): this {
    this.sink = sink;
    return this;
  }

  /**
   * The one place an Fx makes a Graphics. Subclasses with their own persistent layers must
   * come through here rather than calling `scene.add.graphics()`, or their art escapes the
   * preview box and paints itself across the menu.
   */
  protected gfx(depth: number): Phaser.GameObjects.Graphics {
    const g = this.scene.add.graphics().setDepth(depth);
    this.sink?.(g);
    return g;
  }

  /**
   * Runs `draw(g, t)` every frame for `duration` ms with `t` sweeping 0→1, then cleans up.
   * Built on a tween so a scene restart kills it along with everything else — hand-rolling
   * this on scene 'update' leaks a Graphics across every match restart.
   */
  anim(depth: number, duration: number, draw: (g: Phaser.GameObjects.Graphics, t: number) => void): void {
    const g = this.gfx(depth);
    this.scene.tweens.addCounter({
      from: 0, to: 1, duration,
      onUpdate: (tw) => {
        if (!g.active) return;
        g.clear();
        draw(g, Number(tw.getValue()));
      },
      onComplete: () => g.destroy(),
    });
  }

  /** Blown-out core — the first two frames of any real impact. */
  protected flashIn(x: number, y: number, radius: number, hot: number, halo: number, depth: number): void {
    this.anim(depth, 150, (g, t) => {
      g.fillStyle(this.tint(hot), (1 - t) * 0.92);
      g.fillCircle(x, y, radius * (0.5 + t * 0.9));
      g.fillStyle(this.tint(halo), (1 - t) * 0.58);
      g.fillCircle(x, y, radius * (0.8 + t * 1.5));
    });
  }
}

// ── BaseAvatar ────────────────────────────────────────────────────────────

/** One-shot arm gestures. Sustained poses go through `setHold` instead. */
export type ArmGesture =
  | 'punch'    // throw something — one arm jabs along the aim
  | 'dash'     // wind both arms back, then fling them forward
  | 'slam'     // raise overhead, then drive down at the target
  | 'raise'    // both arms thrust skyward and hold (ultimates)
  | 'sweep'    // wide horizontal arc across the aim
  | 'clap'     // arms smack together in front, then bounce apart
  | 'flex';    // both arms pump out to the sides (toggles, buffs)

/** Sustained poses held for as long as an ability is being channelled. */
export type ArmHold =
  | 'spray'    // both hands forward along the aim, jittering (streams, downpours)
  | 'charge'   // hands orbit a compressing point in front of the chest
  | 'draw'     // hands held wide open along the aim, hauling something back
  | 'sow'      // hands low and cupped, working the ground
  | 'brace'    // hands hauled in tight behind a guard, shaking (charged blocks, shield bashes)
  | 'ride'     // arms thrown out wide for balance while something carries you
  | 'reach'    // one hand thrown far out along the aim, the other tucked in (grapples, long limbs)
  | 'gun'      // the right hand levelled along the aim, the left at rest (a weapon strapped to one hand)
  | 'tommy'    // both hands on a long gun held out along the aim (Subterfuge poses it)
  | 'behind'   // both hands clasped out of sight behind the back, perfectly still
  | null;

export interface ArmPose { ang: number; dist: number; scale: number }

/** One concentric disc of a ball hand, from outermost glow to innermost glint. */
export interface HandLayer {
  r: number;
  color: number;
  alpha: number;
  /** Offset from the hand centre — a glint dead centre reads as a bulb, not a highlight. */
  ox?: number;
  oy?: number;
}

export interface AvatarSpec {
  /** Concentric discs making up each ball hand, outermost first. */
  hands: HandLayer[];
  eyeWhite: number;
  eyePupil: number;
  /** Motion smear: `div` is the speed that saturates the squash, x/y the stretch amounts. */
  squash?: { div: number; x: number; y: number };
}

const IDLE_DIST = 24;
const ARM_STIFFNESS = 0.32;

const GESTURE_MS: Record<ArmGesture, number> = {
  punch: 320, dash: 420, slam: 460, raise: 900, sweep: 460, clap: 380, flex: 520,
};

/**
 * The character rig every element shares: two ball hands that trail the body on springs, a
 * pair of eyes that track the aim and blink, and two spare Graphics layers — one under the
 * sprite for a soft glow, one over it for the silhouette extra (a plume, a fountain, a
 * sprouting crown).
 *
 * Subclasses supply the look (`AvatarSpec` through `super`), paint the two Graphics layers
 * (`drawGlow` / `drawExtras`), and decide what a mastered character looks like
 * (`applyMastery`). Everything else — poses, gestures, holds, blinking, squash — is here.
 */
export abstract class BaseAvatar {
  /**
   * A veto on drawing, consulted every frame with the rig's anchor point. ArenaScene installs
   * one for a Quantum fight: several kits each stand a rig up on the one player body, and only
   * the body element's may show. Null (the default) means every rig draws as normal.
   */
  static rigFilter: ((avatar: BaseAvatar, x: number, y: number) => boolean) | null = null;

  /**
   * Shrinks applied to whatever rig stands at (x, y), whoever owns it — for a kit that resizes
   * an *enemy* (Space's Crumple), whose rig it does not hold. Each returns a factor (1 = none);
   * they multiply onto the rig's own {@link rigScale}. The adder removes its entry on shutdown.
   */
  static readonly rigScalers = new Set<(x: number, y: number) => number>();

  /** How far off the ground whatever stands at (x, y) is, in px. Same rules as {@link rigScalers}. */
  static readonly rigLifts = new Set<(x: number, y: number) => number>();

  /** Every rig that has been built and not destroyed — see {@link handsAt}. */
  private static readonly rigs = new Set<BaseAvatar>();
  private anchorX = NaN;
  private anchorY = NaN;
  private anchorShown = false;
  /** What the last `update` painted with, so {@link posedFor} can paint again. */
  private painted = { x: 0, y: 0, alpha: 1, rs: 1 };

  /**
   * The two hands of whichever visible rig in `scene` is standing on `(x, y)`, or null if no rig
   * is. Lets one kit ask where *another* element's fighter is holding its hands (Fear's slasher
   * cuts arms where the arms actually are) without the kits knowing about each other.
   */
  static handsAt(scene: Phaser.Scene, x: number, y: number): [{ x: number; y: number }, { x: number; y: number }] | null {
    for (const a of BaseAvatar.rigs) {
      if (a.scene !== scene || !a.anchorShown) continue;
      if (Math.abs(a.anchorX - x) > 6 || Math.abs(a.anchorY - y) > 6) continue;
      return [a.handPos(0), a.handPos(1)];
    }
    return null;
  }

  /**
   * The layers of every rig standing on `(x, y)`, repainted as someone looking along `yaw` sees them: a
   * character facing the camera shows its face, one facing away shows none. `undo` puts the pose back
   * (the layers themselves are repainted by the next `update`). For first-person views.
   */
  static posedFor(scene: Phaser.Scene, x: number, y: number, yaw: number): { layers: Phaser.GameObjects.GameObject[]; undo: () => void } {
    const layers: Phaser.GameObjects.GameObject[] = [], undos: (() => void)[] = [];
    const turn = -(yaw + Math.PI / 2), c = Math.cos(turn), s = Math.sin(turn);
    for (const a of BaseAvatar.rigs) {
      if (a.scene !== scene || !a.anchorShown || Math.abs(a.anchorX - x) > 6 || Math.abs(a.anchorY - y) > 6) continue;
      const was = { facing: a.facing, gesture: a.gestureAngle, hold: a.holdAngle, armX: [...a.armX], armY: [...a.armY], hidden: a.eyesHidden };
      undos.push(() => { a.facing = was.facing; a.gestureAngle = was.gesture; a.holdAngle = was.hold; a.armX = was.armX; a.armY = was.armY; a.eyesHidden = was.hidden; });
      a.facing += turn; a.gestureAngle += turn; a.holdAngle += turn;
      const p = a.painted;
      a.armX = was.armX.map((ax, i) => p.x + (ax - p.x) * c - (was.armY[i] - p.y) * s);
      a.armY = was.armX.map((ax, i) => p.y + (ax - p.x) * s + (was.armY[i] - p.y) * c);
      if (Math.sin(a.facing) < -0.45) a.eyesHidden = true;
      a.armObjs.forEach((o, i) => o.setPosition(a.armX[i], a.armY[i]));
      a.paintRig(p.x, p.y, p.alpha, true, p.rs);
      a.captureInto((o) => { layers.push(o); });
    }
    return { layers, undo: () => undos.forEach((u) => u()) };
  }

  /** Every object any live rig in `scene` is drawn with, for a kit taking a picture of the field without its fighters. */
  static layersIn(scene: Phaser.Scene): Set<Phaser.GameObjects.GameObject> {
    const out = new Set<Phaser.GameObjects.GameObject>();
    for (const a of BaseAvatar.rigs) if (a.scene === scene) a.captureInto((o) => { out.add(o); });
    return out;
  }

  private armObjs: Phaser.GameObjects.Container[] = [];
  private eyeObjs: { white: Phaser.GameObjects.Arc; pupil: Phaser.GameObjects.Arc }[] = [];
  /** Soft under-glow. Separate Graphics from `extras` because one Graphics has one depth. */
  private glow: Phaser.GameObjects.Graphics;
  /** Replacement torso, drawn over the sprite but *under* the face — see `drawBody`. */
  private body: Phaser.GameObjects.Graphics;
  /** The silhouette extra, drawn *over* the sprite — under it only the dark tips would clear the body. */
  private extras: Phaser.GameObjects.Graphics;

  /** Live hand positions in world space — lerped toward the pose target each frame. */
  protected armX = [0, 0];
  protected armY = [0, 0];
  private armScale = [1, 1];

  protected facing = 0;
  protected t = 0;
  protected intensity = 1;
  protected orbit = 0;
  protected mastered = false;

  private gesture: ArmGesture | null = null;
  private gestureT = 0;
  private gestureDur = 0;
  private gestureSide = 1;
  private gestureAngle = 0;
  private nextPunchSide = 1;

  /**
   * The character a mastered fighter turns into (`mastery/`). It replaces all three painted layers, so the `mastered` branches left in
   * a rig's own draw methods only run while `masterOff()` or through `drawLive`. Null keeps the rig's own (snow, flint, mute, and skins).
   */
  protected readonly masterForm: MasterLook | null = null;
  /** The form the hands and eyes are dressed for. */
  private worn: MasterLook | null = null;

  protected hold: ArmHold = null;
  /** Eyes held shut (a serene or sleeping character) rather than blinking. */
  protected eyesShut = false;
  /** Eyes not drawn at all this frame (Signal's face has left its screen). */
  protected eyesHidden = false;
  protected holdAngle = 0;

  private blinkAt = 0;
  private blinkUntil = 0;
  private trailAccum = 0;

  /**
   * Uniform scale for the whole rig, about the fighter's own position. 1 is normal.
   *
   * Every layer here is drawn in world coordinates off the `(x, y)` handed to `update`, so this
   * cannot be a `setScale` on the objects alone — the graphics layers are scaled *and* offset so
   * that `(x, y)` stays put and everything around it shrinks toward it. First added for
   * Radiation's (since retired) Final Vision; a kit that shrinks
   * a fighter's `sizeMult` should set this to the same factor or the sprite and the rig part ways.
   */
  private rigScale = 1;

  private squash: { div: number; x: number; y: number };

  /** Where the idle hands rest, `[left, right]` off the body's centre, instead of circling it (a menu's shopkeeper). */
  restHands: [[number, number], [number, number]] | null = null;

  constructor(
    protected scene: Phaser.Scene,
    protected tint: ColorFn,
    depth: number,
    private spec: AvatarSpec,
  ) {
    this.glow = scene.add.graphics().setDepth(depth - 3);
    // Fighter sprites sit at depth 5 and the rig defaults to 6, so the half step is the only
    // slot that is over the sprite and still under the eyes.
    this.body = scene.add.graphics().setDepth(depth - 0.5);
    this.extras = scene.add.graphics().setDepth(depth + 2);
    this.squash = spec.squash ?? { div: 14, x: 0.5, y: 0.28 };

    for (let i = 0; i < 2; i++) {
      const layers = spec.hands.map((l) =>
        scene.add.circle(l.ox ?? 0, l.oy ?? 0, l.r, tint(l.color), l.alpha));
      this.armObjs.push(scene.add.container(0, 0, layers).setDepth(depth));

      const white = scene.add.circle(0, 0, 4.4, tint(spec.eyeWhite), 0.95).setDepth(depth);
      const pupil = scene.add.circle(0, 0, 2.2, tint(spec.eyePupil), 1).setDepth(depth + 1);
      this.eyeObjs.push({ white, pupil });
    }
    this.blinkAt = 1500 + Math.random() * 3000;
    BaseAvatar.rigs.add(this);
  }

  /**
   * Hand every layer of the rig to `sink`. Unlike `FxBase.setSink` this is a one-shot sweep
   * rather than a standing hook, because an avatar builds all of its objects in the
   * constructor and never makes another — call it once, immediately after construction.
   */
  captureInto(sink: GfxSink): this {
    for (const c of this.armObjs) sink(c);
    for (const e of this.eyeObjs) { sink(e.white); sink(e.pupil); }
    sink(this.glow);
    sink(this.body);
    sink(this.extras);
    return this;
  }

  /** Aim direction in radians — hands and eyes orient off this. */
  setFacing(angle: number): void { this.facing = angle; }

  /** 1 = normal, higher while a stance buff is up (bigger, faster, wider). */
  setIntensity(v: number): void { this.intensity = v; }

  /** Shrink or grow the whole rig about the fighter's own position. See {@link rigScale}. */
  setRigScale(v: number): void { this.rigScale = Phaser.Math.Clamp(v, 0.2, 3); }

  /**
   * Mastery tell. The setter early-outs when unchanged, so kits can call this every frame
   * with their `masteryActive` flag.
   */
  setMastered(on: boolean): void {
    if (on === this.mastered) return;
    this.mastered = on;
    this.applyMastery(on);
  }

  /** Fire a one-shot gesture. `angle` defaults to the current facing. */
  play(gesture: ArmGesture, angle?: number, duration?: number): void {
    this.gesture = gesture;
    this.gestureT = 0;
    this.gestureAngle = angle ?? this.facing;
    this.gestureDur = duration ?? GESTURE_MS[gesture];
    if (gesture === 'punch') {
      // Alternate hands, so spamming a click ability doesn't look mechanical.
      this.gestureSide = this.nextPunchSide;
      this.nextPunchSide = -this.nextPunchSide as 1 | -1;
    }
  }

  /** Enter/leave a sustained pose. Overrides any running gesture while set. */
  setHold(hold: ArmHold, angle?: number): void {
    this.hold = hold;
    if (angle !== undefined) this.holdAngle = angle;
  }

  /** World position of one hand: 0 is the left (`side -1`), 1 the right (`side +1`). */
  handPos(i: 0 | 1): { x: number; y: number } {
    return { x: this.armX[i], y: this.armY[i] };
  }

  /** World position of the hand that just threw something — good for muzzle effects. */
  castHand(): { x: number; y: number } {
    const i = this.gestureSide > 0 ? 1 : 0;
    return { x: this.armX[i], y: this.armY[i] };
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    const dt = delta / 1000;
    this.t += dt;
    if (this.gesture) {
      this.gestureT += delta;
      if (this.gestureT >= this.gestureDur) this.gesture = null;
    }
    this.orbit += dt * (this.intensity > 1 ? 2.4 : 0.35);

    const visible = alpha > 0.02 && (BaseAvatar.rigFilter === null || BaseAvatar.rigFilter(this, x, y));
    this.anchorX = x;
    this.anchorY = y;
    this.anchorShown = visible;
    for (const up of BaseAvatar.rigLifts) y -= up(x, y);
    for (const c of this.armObjs) c.setVisible(visible);
    for (const e of this.eyeObjs) { e.white.setVisible(visible); e.pupil.setVisible(visible); }

    // ── Hands ───────────────────────────────────────────────────────────
    let rs = this.rigScale;
    for (const sc of BaseAvatar.rigScalers) rs *= sc(x, y);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const pose = this.poseFor(side);
      const tx = x + Math.cos(pose.ang) * pose.dist * rs;
      const ty = y + Math.sin(pose.ang) * pose.dist * rs;

      // Spring follow: the hands lag the body, so running drags them behind you.
      const k = Math.min(1, ARM_STIFFNESS * (delta / 16.67));
      const prevX = this.armX[i], prevY = this.armY[i];
      this.armX[i] += (tx - this.armX[i]) * k;
      this.armY[i] += (ty - this.armY[i]) * k;
      this.armScale[i] += (pose.scale - this.armScale[i]) * k;

      const c = this.armObjs[i];
      c.setPosition(this.armX[i], this.armY[i]);
      // Squash along the direction of travel for a bit of motion smear.
      const vx = this.armX[i] - prevX, vy = this.armY[i] - prevY;
      const sp = Math.min(1, Math.hypot(vx, vy) / this.squash.div);
      c.setRotation(sp > 0.05 ? Math.atan2(vy, vx) : 0);
      c.setScale(this.armScale[i] * rs * (1 + sp * this.squash.x), this.armScale[i] * rs * (1 - sp * this.squash.y));
      c.setAlpha(alpha);
    }

    // Fast-moving hands shed something.
    this.trailAccum += delta;
    if (this.trailAccum >= 90 && visible) {
      this.trailAccum = 0;
      const moved = Math.hypot(this.armX[0] - x, this.armY[0] - y);
      if (moved > IDLE_DIST * 1.35 || this.intensity > 1) {
        const i = Math.random() < 0.5 ? 0 : 1;
        this.emitTrail(this.armX[i], this.armY[i]);
      }
    }

    // ── Eyes ────────────────────────────────────────────────────────────
    this.blinkAt -= delta;
    if (this.blinkAt <= 0) { this.blinkUntil = 110; this.blinkAt = 2200 + Math.random() * 3400; }
    if (this.blinkUntil > 0) this.blinkUntil -= delta;
    this.painted = { x, y, alpha, rs };
    this.paintRig(x, y, alpha, visible, rs);
  }

  /** Eyes and the three element-owned layers, for the pose as it stands. */
  private paintRig(x: number, y: number, alpha: number, visible: boolean, rs: number): void {
    // Narrowed while casting: the cheapest read on "this character is doing something".
    const form = this.mastered && !this.masterOff() ? this.masterForm : null;
    if (form !== this.worn) { this.worn = form; this.wear(form); }
    const open = this.eyesShut || this.blinkUntil > 0 ? 0.12 : (this.gesture || this.hold ? 0.72 : 1);

    const look = this.facing;
    const bob = Math.sin(this.t * 2.6) * 1.1;
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const e = this.eyeObjs[i];
      const ex = x + (side * 7.2 + Math.cos(look) * 2.4) * rs;
      const ey = y + (-4 + Math.sin(look) * 2.0 + bob) * rs;
      e.white.setPosition(ex, ey);
      e.white.setScale(rs, open * rs);
      const shown = visible && !this.eyesHidden && !form?.ownEyes;
      e.white.setVisible(shown);
      e.pupil.setVisible(shown);
      e.white.setAlpha(alpha);
      e.pupil.setPosition(ex + Math.cos(look) * 1.8 * rs, ey + Math.sin(look) * 1.6 * rs);
      e.pupil.setScale(rs, open * rs);
      e.pupil.setAlpha(alpha);
    }

    // ── Element-owned layers ────────────────────────────────────────────
    // The painters below all work in world coordinates off `(x, y)`, so the rig scale is applied
    // as a transform that leaves that one point exactly where it is.
    for (const g of [this.glow, this.body, this.extras]) {
      g.setPosition(x * (1 - rs), y * (1 - rs));
      g.setScale(rs);
    }
    this.glow.clear();
    this.body.clear();
    this.extras.clear();
    if (visible) {
      // Slow breathing pulse shared by every layer, so glow and silhouette move together.
      const a = alpha * (0.66 + 0.12 * Math.sin(this.t * 5.5));
      if (form) {
        const brush = (g: Phaser.GameObjects.Graphics): Brush => new Brush(g, this.tint, x, y, alpha, this.t, look, this.formPower(), this.formAccent());
        form.under?.(brush(this.glow));
        this.drawLive('glow', this.glow, x, y, a, alpha);
        form.body(brush(this.body));
        this.drawLive('body', this.body, x, y, a, alpha);
        // First person, from behind: no face, so nothing that is drawn over it.
        if (!this.eyesHidden || !form.ownEyes) form.over?.(brush(this.extras));
        this.drawLive('extras', this.extras, x, y, a, alpha);
        return;
      }
      this.drawGlow(this.glow, x, y, a, alpha);
      this.drawBody(this.body, x, y, a, alpha);
      this.drawExtras(this.extras, x, y, a, alpha);
    }
  }

  destroy(): void {
    BaseAvatar.rigs.delete(this);
    for (const c of this.armObjs) c.destroy();
    for (const e of this.eyeObjs) { e.white.destroy(); e.pupil.destroy(); }
    this.glow.destroy();
    this.body.destroy();
    this.extras.destroy();
    this.armObjs = [];
    this.eyeObjs = [];
  }

  // ── Subclass hooks ──────────────────────────────────────────────────────

  /** Soft under-glow, drawn beneath the fighter sprite. */
  protected abstract drawGlow(
    g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number,
  ): void;

  /**
   * A replacement torso, painted over the fighter sprite but under the eyes — the one layer
   * that can change what the character *is* rather than what it is wearing. Default is
   * nothing: an element whose sprite already is its body leaves this alone. Skins that swap
   * the character wholesale (see `skins/`) draw their silhouette here, and repaint the
   * sprite underneath to their own base colour so nothing of the element shows past it.
   */
  protected drawBody(
    _g: Phaser.GameObjects.Graphics, _x: number, _y: number, _a: number, _alpha: number,
  ): void {}

  /**
   * The silhouette extra, drawn over the sprite. Root it at the crown (`y - 18`) so it never
   * covers the face.
   */
  protected abstract drawExtras(
    g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number,
  ): void;

  /** True while the character is something else altogether (a beast, an ascended soul), so `masterForm` stands aside. */
  protected masterOff(): boolean { return false; }

  /** 0…1, handed to the mastered form: whatever this element turns up as it goes. */
  protected formPower(): number { return 0; }

  /** A colour that changes in play and that the mastered form should wear, or 0. */
  protected formAccent(): number { return 0; }

  /** What a mastered fighter must still show on top of its form: a held weapon, a stance, a counter. */
  protected drawLive(
    _layer: 'glow' | 'body' | 'extras', _g: Phaser.GameObjects.Graphics, _x: number, _y: number, _a: number, _alpha: number,
  ): void {}

  /** Hands and eyes in the mastered form's colours, or back in the element's. */
  private wear(form: MasterLook | null): void {
    const eye = form?.eye ?? (form ? 0xffffff : this.spec.eyeWhite), pupil = form?.pupil ?? this.spec.eyePupil;
    if (form) for (const e of this.eyeObjs) { e.white.setFillStyle(this.tint(eye), 0.98); e.pupil.setFillStyle(this.tint(pupil), 1); }
    else for (const e of this.eyeObjs) e.pupil.setFillStyle(this.tint(pupil), 1);
    if (!form) {
      this.spec.hands.forEach((l, i) => this.forEachHandLayer(i, (arc) => { arc.setRadius(l.r); arc.setFillStyle(this.tint(l.color), l.alpha); arc.setStrokeStyle(); }));
      for (const e of this.eyeObjs) e.white.setFillStyle(this.tint(eye), 0.95);
      this.redress();
    }
    if (!form?.hands) return;
    let solid = 1;
    this.spec.hands.forEach((l, i) => {
      const color = l.alpha < 0.6 ? form.hands![0] : form.hands![Math.min(2, solid++)];
      this.forEachHandLayer(i, (arc) => { arc.setRadius(l.r); arc.setFillStyle(this.tint(color), l.alpha); arc.setStrokeStyle(); });
    });
  }

  /** Paint the hands and eyes for the state the rig is in, once the mastered form has come off it. */
  protected redress(): void { this.applyMastery(this.mastered); }

  /** Permanent, silhouette-level upgrade for a mastered fighter. A tint alone is invisible in play. */
  protected abstract applyMastery(on: boolean): void;

  /** Shed a particle off a fast-moving hand. */
  protected emitTrail(_x: number, _y: number): void {}

  /** Extra sustained poses beyond the built-in four. Return null to fall through. */
  protected extraHoldPose(_hold: ArmHold, _side: number, _idle: ArmPose): ArmPose | null { return null; }

  /** Nth concentric disc of one hand — for `applyMastery` to resize or recolour. */
  protected handLayer(i: number, layer: number): Phaser.GameObjects.Arc {
    return this.armObjs[i].list[layer] as Phaser.GameObjects.Arc;
  }

  protected forEachHandLayer(layer: number, fn: (arc: Phaser.GameObjects.Arc) => void): void {
    for (const c of this.armObjs) fn(c.list[layer] as Phaser.GameObjects.Arc);
  }

  protected setEyeWhite(color: number): void {
    for (const e of this.eyeObjs) e.white.setFillStyle(this.tint(color), 0.95);
  }

  // ── Poses ───────────────────────────────────────────────────────────────

  /** Target polar offset for one hand, blending the idle sway with any active gesture/hold. */
  private poseFor(side: number): ArmPose {
    const idleAng = this.facing + this.orbit + side * 1.28 + Math.sin(this.t * 2.2 + side) * 0.09;
    const idle: ArmPose = {
      ang: idleAng,
      dist: (IDLE_DIST + Math.sin(this.t * 3.1 + side * 1.7) * 2.6) * (this.intensity > 1 ? 1.2 : 1),
      scale: this.intensity > 1 ? 1.3 : 1,
    };

    if (this.restHands) {
      const [hx, hy] = this.restHands[side < 0 ? 0 : 1];
      const sway = Math.sin(this.t * 2.2 + side) * 0.8;
      idle.ang = Math.atan2(hy + sway, hx);
      idle.dist = Math.hypot(hx, hy + sway);
    }

    if (this.hold) {
      const held = this.holdPose(this.hold, side, idle);
      if (held) return held;
    }
    if (!this.gesture) return idle;

    const t = Math.min(1, this.gestureT / this.gestureDur);
    const a = this.gestureAngle;
    let target: ArmPose = idle;
    let blend = 0;

    switch (this.gesture) {
      case 'punch': {
        const active = side === this.gestureSide;
        blend = t < 0.22 ? easeOut(t / 0.22) : 1 - easeIn((t - 0.22) / 0.78);
        target = active
          ? { ang: a, dist: 46, scale: idle.scale * 1.2 }
          : { ang: a + side * 2.0, dist: 15, scale: idle.scale * 0.85 };
        break;
      }
      case 'dash': {
        // Wind up behind, then fling forward.
        if (t < 0.3) {
          blend = easeOut(t / 0.3);
          target = { ang: a + Math.PI + side * 0.4, dist: 38, scale: idle.scale };
        } else {
          blend = 1 - easeIn((t - 0.3) / 0.7);
          target = { ang: a + side * 0.22, dist: 42, scale: idle.scale * 1.15 };
        }
        break;
      }
      case 'slam': {
        if (t < 0.4) {
          blend = easeOut(t / 0.4);
          target = { ang: -Math.PI / 2 + side * 0.5, dist: 40, scale: idle.scale * 1.15 };
        } else {
          blend = 1 - easeIn((t - 0.4) / 0.6);
          target = { ang: a + side * 0.16, dist: 46, scale: idle.scale * 1.25 };
        }
        break;
      }
      case 'raise': {
        blend = t < 0.15 ? easeOut(t / 0.15) : t > 0.8 ? 1 - easeIn((t - 0.8) / 0.2) : 1;
        target = {
          ang: -Math.PI / 2 + side * 0.55,
          dist: 46 + Math.sin(this.t * 12) * 2,
          scale: idle.scale * 1.35,
        };
        break;
      }
      case 'sweep': {
        blend = t < 0.12 ? t / 0.12 : t > 0.85 ? 1 - (t - 0.85) / 0.15 : 1;
        target = { ang: a - 1.35 + t * 2.7 + side * 0.18, dist: 42, scale: idle.scale * 1.15 };
        break;
      }
      case 'clap': {
        blend = t < 0.35 ? easeOut(t / 0.35) : 1 - easeIn((t - 0.35) / 0.65);
        target = t < 0.35
          ? { ang: a + side * 0.9, dist: 40, scale: idle.scale }
          : { ang: a + side * 0.06, dist: 26, scale: idle.scale * 1.3 };
        break;
      }
      case 'flex': {
        blend = t < 0.2 ? easeOut(t / 0.2) : 1 - easeIn((t - 0.2) / 0.8);
        target = { ang: this.facing + side * (Math.PI / 2), dist: 40, scale: idle.scale * 1.35 };
        break;
      }
    }

    return {
      // RotateTo takes the short way round, so a hand never unwinds through a full turn.
      ang: Phaser.Math.Angle.RotateTo(idle.ang, target.ang, Math.abs(Phaser.Math.Angle.Wrap(target.ang - idle.ang)) * blend),
      dist: idle.dist + (target.dist - idle.dist) * blend,
      scale: idle.scale + (target.scale - idle.scale) * blend,
    };
  }

  private holdPose(hold: ArmHold, side: number, idle: ArmPose): ArmPose | null {
    switch (hold) {
      case 'spray': {
        const jitter = (Math.random() - 0.5) * 0.12;
        return { ang: this.holdAngle + side * 0.28 + jitter, dist: 32 + Math.random() * 3, scale: idle.scale * 1.15 };
      }
      case 'charge':
        return {
          ang: this.facing + this.t * 7 + side * Math.PI,
          dist: 15 + Math.random() * 2.5,
          scale: idle.scale * 0.9,
        };
      case 'draw': {
        // Hands held wide open along the aim, pulsing back toward the body as they haul
        // something out of whatever is in front — an outward push would read as a beam.
        const pull = 0.5 + 0.5 * Math.sin(this.t * 6);
        return {
          ang: this.holdAngle + side * 0.62,
          dist: 26 + pull * 12,
          scale: idle.scale * (1.05 + pull * 0.25),
        };
      }
      case 'gun':
        // Only the right hand comes up; it sits a touch off the aim line so the gun clears the face.
        return side > 0
          ? { ang: this.holdAngle + 0.22, dist: 30, scale: idle.scale * 1.05 }
          : idle;
      case 'behind':
        return { ang: this.holdAngle + Math.PI + side * 0.34, dist: 13, scale: idle.scale * 0.8 };
      case 'sow': {
        // Low and cupped, working close to the ground rather than out at arm's length.
        const knead = Math.sin(this.t * 5 + side * 1.4);
        return {
          ang: this.holdAngle + side * 0.75 + knead * 0.1,
          dist: 20 + knead * 3,
          scale: idle.scale * 1.1,
        };
      }
      default:
        return this.extraHoldPose(hold, side, idle);
    }
  }
}

// ── Critters ──────────────────────────────────────────────────────────────

/*
 * The fighters' body plan in miniature, for everything an element summons that walks or flies
 * on its own: cows, wolves, soldiers, pets, turrets with faces. A summon drawn from these sits
 * in the arena as one of the cast, not as a sticker from a different game:
 *   - the body is a round orb — rim → shell → body → lit core, a rim light, a glint;
 *   - feet and hands are plain balls, never stick legs;
 *   - two big round eyes look where it is going;
 *   - what makes it *that* animal (horns, ears, a snout, a tail) sits on the orb as an accessory.
 * Every colour comes from the caller, already through its owner's skin mapper.
 */

export const mixRgb = (a: number, b: number, k: number): number => {
  const ar = (a >> 16) & 0xff, ag = (a >> 8) & 0xff, ab = a & 0xff;
  const br = (b >> 16) & 0xff, bg = (b >> 8) & 0xff, bb = b & 0xff;
  return (Math.round(ar + (br - ar) * k) << 16) | (Math.round(ag + (bg - ag) * k) << 8) | Math.round(ab + (bb - ab) * k);
};
/** `c` pushed `k` of the way to black. */
export const shadeDark = (c: number, k: number): number => mixRgb(c, 0x000000, k);
/** `c` pushed `k` of the way to white. */
export const shadeLight = (c: number, k: number): number => mixRgb(c, 0xffffff, k);

/** A critter's body: the fighters' orb at radius `r`. */
export function drawCritterOrb(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, base: number, alpha: number): void {
  g.fillStyle(shadeDark(base, 0.55), alpha);
  g.fillCircle(x, y, r);
  g.fillStyle(shadeDark(base, 0.18), alpha);
  g.fillCircle(x, y, r * 0.86);
  g.fillStyle(base, alpha);
  g.fillCircle(x, y + r * 0.06, r * 0.7);
  g.fillStyle(shadeLight(base, 0.22), alpha);
  g.fillCircle(x, y + r * 0.16, r * 0.5);
  g.fillStyle(shadeLight(base, 0.45), alpha * 0.6);
  g.fillEllipse(x, y + r * 0.5, r * 0.9, r * 0.36);
  if (r >= 6) {
    g.lineStyle(Math.max(1, r * 0.1), shadeLight(base, 0.55), alpha * 0.6);
    g.beginPath();
    g.arc(x, y, r * 0.8, Math.PI * 1.15, Math.PI * 1.85);
    g.strokePath();
  }
}

/** The orb's glint. Paint it after any markings so the body still reads as a lit ball. */
export function drawCritterGlint(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, alpha: number): void {
  g.fillStyle(0xffffff, alpha * 0.8);
  g.fillEllipse(x - r * 0.32, y - r * 0.36, r * 0.4, r * 0.24);
}

/** A ball hand or foot: rim, lit centre, a glint. */
export function drawCritterBall(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, base: number, alpha: number): void {
  g.fillStyle(shadeDark(base, 0.5), alpha);
  g.fillCircle(x, y, r);
  g.fillStyle(shadeLight(base, 0.12), alpha);
  g.fillCircle(x, y - r * 0.08, r * 0.72);
  g.fillStyle(0xffffff, alpha * 0.55);
  g.fillCircle(x - r * 0.3, y - r * 0.3, r * 0.26);
}

/**
 * Two eyes on an orb of radius `r` centred at (x, y), looking along `ang`. `glow` swaps the pupils
 * for lit sockets (rage, a hunting predator); `squint` 0…1 narrows them; `brow` > 0 draws angry
 * brows slanting in, < 0 worried ones slanting out.
 */
export function drawCritterEyes(
  g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, ang: number, alpha: number,
  opts: { glow?: number; squint?: number; brow?: number; browColor?: number } = {},
): void {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const er = r * 0.25;
  const sep = r * 0.36;
  const lx = ca * r * 0.28, ly = sa * r * 0.14 - r * 0.12;
  const sq = 1 - 0.55 * (opts.squint ?? 0);
  for (const side of [-1, 1]) {
    // The far eye sits a touch smaller when it looks sideways, so the face turns.
    const far = side * ca < 0 ? 1 - Math.abs(ca) * 0.18 : 1;
    const ex = x + side * sep * (1 - Math.abs(ca) * 0.25) + lx;
    const ey = y + ly;
    const rr = er * far;
    if (opts.glow !== undefined) {
      g.fillStyle(opts.glow, alpha * 0.35);
      g.fillEllipse(ex, ey, rr * 3.2, rr * 3.2 * sq);
      g.fillStyle(opts.glow, alpha);
      g.fillEllipse(ex, ey, rr * 1.8, rr * 1.8 * sq);
      g.fillStyle(0xffffff, alpha * 0.85);
      g.fillCircle(ex, ey, rr * 0.38);
    } else {
      g.fillStyle(0xffffff, alpha);
      g.fillEllipse(ex, ey, rr * 2, rr * 2 * sq);
      g.fillStyle(0x16121e, alpha);
      g.fillCircle(ex + ca * rr * 0.35, ey + sa * rr * 0.3, rr * 0.62 * Math.min(1, sq + 0.2));
      g.fillStyle(0xffffff, alpha * 0.9);
      g.fillCircle(ex + ca * rr * 0.35 - rr * 0.22, ey - rr * 0.25, rr * 0.2);
    }
    const brow = opts.brow ?? 0;
    if (brow !== 0) {
      // Inner end is the one nearer the face's centre line.
      const inner = -side;
      const bx0 = ex - rr * 1.1 * inner, bx1 = ex + rr * 1.1 * inner;
      const by = ey - rr * 1.25;
      g.lineStyle(Math.max(1, r * 0.11), opts.browColor ?? 0x16121e, alpha);
      g.lineBetween(bx0, by - rr * 0.45 * brow, bx1, by + rr * 0.45 * brow);
    }
  }
}
