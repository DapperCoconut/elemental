import Phaser from 'phaser';
import { Sfx } from '../audio';
import { FONT_UI, hex, mix } from '../ui/Theme';
import { drawBottle } from './PotionArt';
import { bottleColors, SPLASH_REACH, typeOf } from './PotionDefs';
import { takePotion } from './PotionSave';

/**
 * A splash potion held out over the world and thrown. The bag puts one in the hand; the scene it was opened over owns
 * the hand, and says through `SplashHost` what can be hit and what a hit does. The bottle leaves the bag only when it is
 * thrown, and it cannot be thrown where it would be wasted.
 */
export interface SplashHost {
  scene: Phaser.Scene;
  /** Who is throwing. */
  from(): { x: number; y: number };
  /** Why this one cannot be held out here and now, or null. */
  why(key: string): string | null;
  /** Why it would be wasted on this spot, or null. */
  waste(key: string, x: number, y: number): string | null;
  /** It broke here. */
  land(key: string, x: number, y: number): void;
  depth: number;
}

const RANGE = 430, FLIGHT = 420, LIFE = 850;
interface Thrown { key: string; x0: number; y0: number; x: number; y: number; t: number; g: Phaser.GameObjects.Graphics }
interface Pool { x: number; y: number; r: number; t: number; c: number; bits: { a: number; v: number; s: number; glass: boolean }[] }

/** How far a bottle reaches from where it breaks. An X-Splash Blast reaches everything, so its ring is only a mark. */
export const splashReach = (key: string): number => SPLASH_REACH[typeOf(key)] ?? 90;

export class SplashHand {
  private key: string | null = null;
  /** The button that chose or threw it is still down: no ability may hear it. */
  private pressed = false;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly bottle: Phaser.GameObjects.Graphics;
  private readonly note: Phaser.GameObjects.Text;
  private flying: Thrown[] = [];
  private pools: Pool[] = [];

  constructor(private readonly host: SplashHost) {
    const { scene, depth } = host;
    this.g = scene.add.graphics().setDepth(depth);
    this.bottle = scene.add.graphics().setDepth(depth + 1);
    this.note = scene.add.text(0, 0, '', { fontFamily: FONT_UI, fontSize: '12px', color: '#ffffff', stroke: '#0c0814', strokeThickness: 4, align: 'center' }).setOrigin(0.5, 0).setDepth(depth + 1).setVisible(false);
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer, over: unknown[]) => {
      if (!this.key) return;
      // A button on the HUD is a button, not somewhere to throw it.
      if (over.length && !p.rightButtonDown()) return;
      this.swallow();
      if (p.rightButtonDown()) this.putAway(); else this.throwAt();
    });
  }

  get held(): string | null { return this.key; }
  why(key: string): string | null { return this.host.why(key); }

  hold(key: string): void { this.key = key; this.swallow(); Sfx.play('ui-click'); }
  putAway(): void { if (!this.key) return; this.key = null; Sfx.play('ui-close'); }

  /** True while the mouse belongs to the bottle and not to whoever is holding it. */
  captures(): boolean { return !!this.key || this.pressed; }

  private swallow(): void {
    this.pressed = true;
    window.addEventListener('pointerup', () => { this.pressed = false; }, { once: true });
  }

  /** Where the mouse points, no further off than an arm can throw. */
  private aim(): { x: number; y: number } {
    const { scene } = this.host, p = scene.input.activePointer, o = this.host.from();
    p.updateWorldPoint(scene.cameras.main);
    const dx = p.worldX - o.x, dy = p.worldY - o.y, k = Math.min(1, RANGE / (Math.hypot(dx, dy) || 1));
    return { x: o.x + dx * k, y: o.y + dy * k };
  }

  private throwAt(): void {
    const key = this.key!, at = this.aim(), o = this.host.from();
    if (this.host.why(key) || this.host.waste(key, at.x, at.y)) { Sfx.play('ui-denied'); return; }
    this.key = null;
    if (!takePotion(key)) return;
    Sfx.play('whoosh');
    this.flying.push({ key, x0: o.x, y0: o.y - 26, x: at.x, y: at.y, t: 0, g: this.host.scene.add.graphics().setDepth(this.host.depth + 1) });
  }

  update(delta: number): void {
    const { g, bottle, note, host } = this, now = host.scene.time.now;
    g.clear(); bottle.clear();
    if (this.key && host.why(this.key)) this.putAway();
    note.setVisible(!!this.key);
    if (this.key) this.drawAim(this.key, now);

    for (const f of [...this.flying]) {
      f.t += delta;
      const k = Math.min(1, f.t / FLIGHT), up = Math.sin(k * Math.PI) * (50 + Math.hypot(f.x - f.x0, f.y - f.y0) * 0.22);
      f.g.clear(); drawBottle(f.g, f.key, 0, 0, 15, { t: now });
      f.g.setPosition(f.x0 + (f.x - f.x0) * k, f.y0 + (f.y - f.y0) * k - up).setRotation(k * 9 * (f.x < f.x0 ? -1 : 1));
      g.fillStyle(0x000000, 0.25); g.fillEllipse(f.x0 + (f.x - f.x0) * k, f.y0 + 26 + (f.y - f.y0 - 26) * k, 16, 7);
      if (k < 1) continue;
      f.g.destroy();
      this.flying.splice(this.flying.indexOf(f), 1);
      this.pools.push({
        x: f.x, y: f.y, r: f.key === 'blast:x' ? 620 : splashReach(f.key), t: 0, c: bottleColors(f.key)[0] ?? 0xffffff,
        bits: Array.from({ length: 34 }, (_, i) => ({ a: Math.random() * 6.28, v: 0.35 + Math.random() * 0.75, s: 2 + Math.random() * 5, glass: i % 4 === 0 })),
      });
      Sfx.play('crystal-shatter'); Sfx.play('splash');
      host.land(f.key, f.x, f.y);
    }
    for (const p of this.pools) { p.t += delta; this.drawPool(p); }
    this.pools = this.pools.filter((p) => p.t < LIFE);
  }

  private drawAim(key: string, now: number): void {
    const { g, note, host } = this, at = this.aim(), o = host.from(), bad = host.waste(key, at.x, at.y), c = bad ? 0xff6a6a : mix(bottleColors(key)[0] ?? 0xffffff, 0xffffff, 0.35), r = splashReach(key);
    const side = at.x < o.x ? -1 : 1, hx = o.x + side * 20, hy = o.y - 24, lift = 50 + Math.hypot(at.x - hx, at.y - hy) * 0.22;
    for (let i = 1; i < 14; i++) { const k = (i + (now / 130) % 1) / 14; g.fillStyle(c, 0.85); g.fillCircle(hx + (at.x - hx) * k, hy + (at.y - hy) * k - Math.sin(k * Math.PI) * lift, 2.4); }
    g.fillStyle(c, 0.12); g.fillCircle(at.x, at.y, r);
    g.lineStyle(2, c, 0.9);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + now / 1400; g.beginPath(); g.arc(at.x, at.y, r, a, a + 0.32); g.strokePath(); }
    drawBottle(this.bottle, key, hx, hy + Math.sin(now / 260) * 2, 16, { t: now });
    note.setText(`${bad ?? 'Click to throw'}\nRight-click to put it away`).setColor(bad ? '#ffb0a8' : hex(mix(c, 0xffffff, 0.5))).setPosition(at.x, at.y + Math.min(r, 90) + 6);
  }

  private drawPool(p: Pool): void {
    const { g } = this, k = p.t / LIFE, out = 1 - (1 - k) ** 3, fade = 1 - k;
    g.fillStyle(p.c, 0.34 * fade); g.fillCircle(p.x, p.y, p.r * out);
    g.lineStyle(7 * fade + 1, mix(p.c, 0xffffff, 0.45), fade); g.strokeCircle(p.x, p.y, p.r * out);
    g.fillStyle(0xffffff, 0.7 * Math.max(0, 1 - k * 5)); g.fillCircle(p.x, p.y, p.r * 0.45);
    for (const b of p.bits) {
      const d = p.r * b.v * out, x = p.x + Math.cos(b.a) * d, y = p.y + Math.sin(b.a) * d * 0.85 - Math.sin(k * Math.PI) * 34 * b.v;
      if (b.glass) { g.fillStyle(0xe4f2ff, 0.9 * fade); g.fillTriangle(x - b.s, y + b.s * 0.5, x + b.s, y, x, y - b.s); }
      else { g.fillStyle(mix(p.c, 0xffffff, b.v * 0.4), fade); g.fillCircle(x, y, b.s * (0.5 + fade * 0.6)); }
    }
  }
}

/** Drips and a sinking swirl on a foe somebody has weakened. `y` is about its middle. */
export function drawWeakened(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, now: number): void {
  const c = 0x9a7ae0, lit = mix(c, 0xffffff, 0.45);
  g.fillStyle(c, 0.22); g.fillEllipse(x, y + r * 0.75, r * 2.3, r * 1.0);
  for (let i = 0; i < 3; i++) { const a = now / 700 + i * 2.1; g.lineStyle(3, i ? c : lit, 0.95); g.beginPath(); g.arc(x, y, r * (1.02 + i * 0.13), a, a + 1.2); g.strokePath(); }
  // Falling chevrons: whatever they had is draining out of them.
  for (let i = 0; i < 3; i++) { const k = (now / 1500 + i / 3) % 1, cx = x + (i - 1) * r * 0.75, cy = y - r * 0.9 + k * r * 1.8, w = r * 0.2; g.lineStyle(3, lit, Math.sin(k * Math.PI)); g.lineBetween(cx - w, cy - w * 0.7, cx, cy); g.lineBetween(cx, cy, cx + w, cy - w * 0.7); }
}
