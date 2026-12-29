import Phaser from 'phaser';
import { DEPTH, mix } from '../Theme';
import { ElementPortrait } from '../ElementPortrait';
import { ArmGesture } from '../../elements/kits/ElementVisuals';
import type { Mood } from './MenuCharacter';

/** What the hands do when a mood lands. Moods with no entry leave them alone. */
const MOOD_GESTURE: Partial<Record<Mood, ArmGesture>> = {
  pleased: 'clap', greedy: 'flex', grumpy: 'sweep', surprised: 'raise', shocked: 'raise',
};

/** How far above the counter line the middle of the body is, in rig units (the orb is 20 across the radius). */
const STAND = 17;
const SOOT = 0x14110e;
const MOONLIT = 0x9fd7ff;

/**
 * An element's own fighter working a menu: Gold behind the shop counter, Venom at the lab benches
 * (the same plague doctor who runs the Brewing Bench on the quest screen). It is the live arena rig
 * from `ElementPortrait`, blown up and stood behind a counter, so it never drifts from the fighter.
 * It answers to the same calls as a `MenuCharacter`: moods, talking, looking, and `blacken` when a
 * mix goes off in its face.
 *
 * `(x, y)` is the counter line it stands behind; draw the counter one depth above it.
 */
export class ElementKeeper {
  private portrait: ElementPortrait;
  private sootGfx: Phaser.GameObjects.Graphics;
  private readonly scale: number;
  private readonly cx: number;
  private readonly cy: number;
  private lookX: number;
  private lookY: number;
  private facing: number;
  private talking = false;
  private talk = 0;
  private jolt = 0;
  private soot = 0;
  private seed = 3;
  private t = 0;
  private destroyed = false;

  constructor(
    private scene: Phaser.Scene, x: number, y: number,
    private opts: { elementId: string; skinId?: string | null; scale?: number; depth?: number; face?: 'left' | 'right'; spectral?: boolean },
  ) {
    const s = this.scale = opts.scale ?? 3;
    const depth = opts.depth ?? DEPTH.content;
    this.cx = x;
    this.cy = y - STAND * s;
    const left = opts.face === 'left';
    this.lookX = this.cx + (left ? -300 : 300);
    this.lookY = this.cy + 30;
    this.facing = Math.atan2(30, left ? -300 : 300);
    // A ghost: everything drained toward a cold moonlit blue, and see-through.
    const drain = (c: number): number => mix(mix(c, MOONLIT, 0.55), 0x6a7aa8, 0.25);
    this.portrait = new ElementPortrait(scene, {
      x: this.cx, y: this.cy, w: 160 * s, h: 130 * s, foot: 0.5,
      elementId: opts.elementId, mastered: false, skinId: opts.skinId ?? null, depth, scale: s,
      // Out to either side, just clear of the counter: never over the face.
      restHands: [[-29, 7], [30, 3]],
      ...(opts.spectral ? { tint: drain, bodyTint: [0xb4dcf4, 0x5f7fae] as [number, number], alpha: 0.72 } : {}),
    });
    this.portrait.face(this.facing);
    this.sootGfx = scene.add.graphics().setDepth(depth + 0.5);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.step, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
    scene.input.on('pointermove', this.onPointer, this);
  }

  /** Just over the head, where a speech bubble's tail should land. */
  mouth(): { x: number; y: number } {
    return { x: this.cx, y: this.cy - 30 * this.scale };
  }

  setTalking(on: boolean): void { this.talking = on; }

  setMood(mood: Mood): void {
    const gesture = MOOD_GESTURE[mood];
    if (gesture) this.portrait.poke(gesture);
    if (mood === 'shocked') this.jolt = Math.max(this.jolt, 0.5);
  }

  lookAt(x: number, y: number): void { this.lookX = x; this.lookY = y; }

  /** A blast just went off in its face: soot that settles over the next few seconds. */
  blacken(amount = 1): void {
    if (!this.opts.spectral) this.soot = Math.min(1, this.soot + amount);
    this.seed += 1;
    this.setMood('shocked');
    this.jolt = 1;
  }

  private onPointer(p: Phaser.Input.Pointer): void { this.lookAt(p.worldX, p.worldY); }

  private step(_time: number, dt: number): void {
    if (this.destroyed) return;
    this.t += dt / 1000;
    const want = Math.atan2(this.lookY - this.cy, this.lookX - this.cx);
    this.facing += Phaser.Math.Angle.Wrap(want - this.facing) * Math.min(1, dt / 160);
    this.portrait.face(this.facing);

    // No mouths on these two, so talking is a quick nod of the whole body.
    this.talk += ((this.talking ? 1 : 0) - this.talk) * Math.min(1, dt / 90);
    this.jolt = Math.max(0, this.jolt - dt / 600);
    const x = this.cx + Math.sin(this.t * 60) * this.jolt * 4;
    const y = this.cy + Math.sin(this.t * 1.7) * 1.4 - Math.abs(Math.sin(this.t * 11)) * 5 * this.talk;
    this.portrait.moveTo(x, y);
    this.soot = Math.max(0, this.soot - dt / 14000);
    this.paintSoot(x, y);
  }

  private paintSoot(x: number, y: number): void {
    const g = this.sootGfx.clear().setPosition(x, y);
    if (this.soot <= 0.02) return;
    const s = this.scale;
    const rand = (n: number): number => { const h = Math.sin((n + this.seed * 3) * 78.233) * 43758.5453; return h - Math.floor(h); };
    // Smudges, kept inside the orb.
    for (let i = 0; i < 11; i++) {
      const a = rand(i) * Math.PI * 2, d = Math.sqrt(rand(i + 20)) * 13 * s;
      g.fillStyle(SOOT, this.soot * 0.62);
      g.fillEllipse(Math.cos(a) * d, Math.sin(a) * d, (5 + rand(i + 40) * 6) * s, (3 + rand(i + 60) * 3) * s);
    }
    // Smoke still coming off the crown.
    for (let i = 0; i < 5; i++) {
      const p = (this.t * 0.45 + i / 5) % 1;
      g.fillStyle(0x8a847a, this.soot * 0.7 * (1 - p));
      g.fillCircle((i - 2) * 6 * s + Math.sin(this.t * 2 + i) * 6, (-18 - p * 24) * s, (2 + p * 4) * s);
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.step, this);
    this.scene.input.off('pointermove', this.onPointer, this);
    this.portrait.destroy();
    this.sootGfx.destroy();
  }
}
