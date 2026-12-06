import Phaser from 'phaser';
import { SCHOOLS, SCHOOL_EMOJI, drawRadial, radialSliceAngle } from './ArcanaVisuals';

/**
 * Magic's circle menu: five slices (Fire, Water, Life, Air, Earth) around the point it opened at.
 * The kit opens it (right click for the Crux, a held or first R for the Side-Spell), feeds it the
 * cursor every frame, and closes it with `pick()` — which returns the slice the cursor points into,
 * or -1 when the cursor stayed in the dead centre. Drawn in world space (logical 960×640) off
 * `pointer.worldX/worldY`, on its own Graphics and five emoji labels.
 */
export class ArcanaRadial {
  private g: Phaser.GameObjects.Graphics | null = null;
  private labels: Phaser.GameObjects.Text[] = [];
  private openAt = 0;
  private x = 0;
  private y = 0;
  private hover = -1;
  private t = 0;
  mode: 'crux' | 'side' | null = null;
  /** Opened by a tap rather than a hold: it stays up until a click or the key again. */
  sticky = false;

  constructor(private scene: Phaser.Scene) {}

  get isOpen(): boolean { return this.mode !== null; }

  open(mode: 'crux' | 'side', x: number, y: number, now: number, sticky = false): void {
    const b = this.scene.physics.world.bounds;
    this.x = Phaser.Math.Clamp(x, b.left + 84, b.right - 84);
    this.y = Phaser.Math.Clamp(y, b.top + 84, b.bottom - 84);
    this.mode = mode;
    this.sticky = sticky;
    this.openAt = now;
    this.hover = -1;
    if (!this.g) this.g = this.scene.add.graphics().setDepth(60);
    if (!this.labels.length) {
      this.labels = SCHOOLS.map((s) => this.scene.add.text(0, 0, SCHOOL_EMOJI[s], { fontSize: '20px' }).setOrigin(0.5).setDepth(61));
    }
  }

  /** Track the cursor; returns the hovered slice. */
  update(mx: number, my: number, now: number, delta: number, current: number): number {
    if (!this.mode || !this.g) return -1;
    this.t += delta / 1000;
    const dx = mx - this.x, dy = my - this.y;
    if (Math.hypot(dx, dy) < 20) this.hover = -1;
    else {
      const a = Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) + Math.PI / 2 + Math.PI / 5);
      this.hover = Math.floor(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2 / 5)) % 5;
    }
    const k = Math.min(1, (now - this.openAt) / 120);
    this.g.clear();
    drawRadial(this.g, this.x, this.y, k, this.hover, current, this.mode, this.t);
    this.labels.forEach((l, i) => {
      const a = radialSliceAngle(i);
      const r = 50 * k;
      l.setPosition(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r).setAlpha(k).setVisible(true)
        .setScale(i === this.hover ? 1.25 : 1);
    });
    return this.hover;
  }

  /** Close and return the slice under the cursor (-1 for none). */
  pick(): number {
    const h = this.hover;
    this.close();
    return h;
  }

  close(): void {
    this.mode = null;
    this.sticky = false;
    this.g?.clear();
    for (const l of this.labels) l.setVisible(false);
  }

  destroy(): void {
    this.g?.destroy();
    this.g = null;
    for (const l of this.labels) l.destroy();
    this.labels = [];
    this.mode = null;
  }
}
