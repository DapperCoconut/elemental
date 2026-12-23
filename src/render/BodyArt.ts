import Phaser from 'phaser';
import { RENDER_SCALE } from './SuperSample';

/**
 * Sharp element bodies for menus.
 *
 * BootScene paints each `elem-*` body as a 48×48 sprite, the size a fighter is in the arena. Menus show the same
 * fighter up to six times bigger, where that sprite is a blur. So the drawing commands are kept, and `sharpBody`
 * re-runs them at whatever density a screen needs, the first time it is asked.
 */

type Finish = (tex: Phaser.Textures.CanvasTexture) => void;
interface Recipe { commands: unknown[]; w: number; h: number; finish?: Finish }
type Commands = { commandBuffer: unknown[] };

const recipes = new Map<string, Recipe>();
/** Texels per arena unit a body can be painted at. */
const DENSITIES = [2, 4, 8, 12];

/** Keep the commands behind every element body `gfx` bakes from here on. */
export function recordBodies(gfx: Phaser.GameObjects.Graphics): void {
  const bake = gfx.generateTexture;
  gfx.generateTexture = function (key, width, height) {
    if (typeof key === 'string' && width && height && (key.startsWith('elem-') || key === 'quantum-body')) {
      recipes.set(key, { commands: (gfx as unknown as Commands).commandBuffer.slice(), w: width, h: height });
    }
    return bake.call(this, key, width, height);
  };
}

/** Touch up a body with canvas work after its commands are drawn, now and at every density. */
export function finishBody(scene: Phaser.Scene, key: string, finish: Finish): void {
  finish(scene.textures.get(key) as Phaser.Textures.CanvasTexture);
  const r = recipes.get(key);
  if (r) r.finish = finish;
}

/**
 * The texture to show body `key` with at `scale` times arena size, and the scale that brings it back to arena size
 * (multiply by your own). Falls back to the plain sprite for a body nobody recorded.
 */
export function sharpBody(scene: Phaser.Scene, key: string, scale: number): { key: string; unit: number } {
  const r = recipes.get(key);
  if (!r) return { key, unit: 1 };
  const k = DENSITIES.find((d) => d >= scale * RENDER_SCALE) ?? DENSITIES[DENSITIES.length - 1];
  const sharp = `${key}@${k}`;
  if (!scene.textures.exists(sharp)) {
    const g = scene.make.graphics({}, false).setScale(k);
    (g as unknown as Commands).commandBuffer = r.commands.slice();
    g.generateTexture(sharp, r.w * k, r.h * k);
    g.destroy();
    r.finish?.(scene.textures.get(sharp) as Phaser.Textures.CanvasTexture);
  }
  return { key: sharp, unit: 1 / k };
}
