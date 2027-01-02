import type Phaser from 'phaser';
import { elementBodyTexture, makeElementAvatar } from '../elements/kits/ElementAvatars';
import type { ArmGesture } from '../elements/kits/ElementVisuals';
import { sharpBody } from '../render/BodyArt';

/** An element's own character standing in a scene that is not a duel: the body and the rig on it, and nothing behind them. */
export class Rig {
  private body: Phaser.GameObjects.Image | null = null; private avatar: ReturnType<typeof makeElementAvatar>; private unit = 1;
  constructor(scene: Phaser.Scene, readonly id: string, depth = 5) {
    const key = elementBodyTexture(scene, id); if (key) { const art = sharpBody(scene, key, 1); this.unit = art.unit; this.body = scene.add.image(0, 0, art.key).setScale(art.unit).setDepth(depth); }
    this.avatar = makeElementAvatar(id, scene, (c) => c);
  }
  play(g: ArmGesture, a: number): void { this.avatar?.play(g, a); }
  place(x: number, y: number, a: number, dt: number, alpha = 1, struck = false): void { this.body?.setPosition(x, y).setAlpha(alpha).setScale(this.unit); if (struck) this.body?.setTintFill(0xffffff); else this.body?.clearTint(); this.avatar?.setFacing(a); this.avatar?.update(dt * 1000, x, y, alpha); }
  destroy(): void { this.body?.destroy(); this.avatar?.destroy(); this.body = null; this.avatar = null; }
}
