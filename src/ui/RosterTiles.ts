import Phaser from 'phaser';
import { elementBodyTexture } from '../elements/kits/ElementAvatars';
import { equippedFocus, equippedSkin } from './AbilityPreview';
import { ElementPortrait } from './ElementPortrait';
import { LEAN, leanPoints, posterText } from './Poster';
import { C, DEPTH, hex, mix } from './Theme';

/**
 * Small photographs of every fighter, for rosters that show a hundred at once: the element select, the ban board,
 * Stronghold's towers and the online lobby. A live rig each would cost a frame, so each is drawn once into a texture.
 */

const BAKE_W = 64, BAKE_H = 48, BAKE_SCALE = 0.7;
/** Tiles photographed per frame, so a cold roster fills in over a few frames, not one hitch. */
const BAKES_PER_FRAME = 4;

/** Lighten a colour until it can carry text on near-black: Silence and Shadow are almost black themselves. */
export function legible(color: number): number {
  let out = color;
  for (let i = 0; i < 8; i++) {
    const r = (out >> 16) & 255, g = (out >> 8) & 255, b = out & 255;
    if (0.299 * r + 0.587 * g + 0.114 * b >= 148) break;
    out = mix(out, 0xffffff, 0.28);
  }
  return out;
}

/** The texture a tile's photograph is cached under. Mastery, skin and focus change the picture. */
function tileKey(id: string, mastered: boolean): string {
  return `roster-tile-${id}-${mastered ? 'm' : 'b'}-${equippedSkin(id)?.id ?? 'none'}-${equippedFocus(id)?.id ?? 'none'}`;
}

/** The biggest tile that shows `count` of them in a box without paging, down to `min`. */
export function fitTiles(count: number, w: number, h: number, o: { max: number; min: number; gap: number; aspect: number }): { cols: number; rows: number; tileW: number; tileH: number } {
  const at = (tileW: number) => {
    const tileH = Math.round(tileW * o.aspect);
    return { tileW, tileH, cols: Math.max(1, Math.floor((w + o.gap) / (tileW + o.gap))), rows: Math.max(1, Math.floor((h + o.gap) / (tileH + o.gap))) };
  };
  let size = o.max, fit = at(size);
  while (size > o.min && fit.cols * fit.rows < count) fit = at(--size);
  return fit;
}

export interface TileLook { state: 'idle' | 'hot' | 'on'; muted?: boolean; struck?: boolean; edge?: number }

export interface RosterTile {
  id: string; image: Phaser.GameObjects.Image; objects: Phaser.GameObjects.GameObject[]; hit: Phaser.GameObjects.Zone;
  paint(look: TileLook): void;
}

/** One leaning tile: the fighter's photograph over its colour, and its name along the foot. `x`,`y` is the centre. */
export function addRosterTile(scene: Phaser.Scene, o: { id: string; name: string; color: number; x: number; y: number; w: number; h: number; mastered?: boolean; depth?: number; note?: string }): RosterTile & { key: string; mastered: boolean } {
  const depth = o.depth ?? DEPTH.panel, nameH = Math.max(11, Math.round(o.h * 0.24)), mastered = !!o.mastered;
  const g = scene.add.graphics().setDepth(depth), over = scene.add.graphics().setDepth(depth + 3);
  const key = tileKey(o.id, mastered), baked = scene.textures.exists(key);
  const body = baked ? key : elementBodyTexture(scene, o.id);
  // Until it is photographed the bare body stands in; three elements paint their own and wait a frame or two.
  const image = scene.add.image(o.x + 1, o.y - nameH / 2 + 1, body ?? '__DEFAULT').setDepth(depth + 1).setVisible(!!body);
  const fit = (): void => { const s = Math.min((o.w - 2) / BAKE_W, (o.h - nameH) / BAKE_H); image.setDisplaySize(BAKE_W * s, BAKE_H * s); };
  if (baked) fit(); else image.setScale(0.6);
  image.setData('fit', fit);
  const name = posterText(scene, o.x - (o.h / 2 - nameH / 2) * LEAN, o.y + o.h / 2 - nameH / 2, o.name.toUpperCase(), {
    size: Math.min(13, Math.max(9, Math.round(nameH * 0.78))), stroke: 0, max: o.w - 6, depth: depth + 2, color: hex(legible(o.color)),
  });
  const objects: Phaser.GameObjects.GameObject[] = [g, over, image, name];
  if (o.note) objects.push(posterText(scene, o.x + o.w / 2 - 1, o.y - o.h / 2 + 8, o.note, { size: 10, stroke: 3, ox: 1, depth: depth + 3, color: '#ffd24a' }));
  const box = { x: o.x, y: o.y, w: o.w, h: o.h };
  const paint = ({ state, muted, struck, edge }: TileLook): void => {
    const on = state === 'on', hot = state === 'hot', color = muted ? 0x50506a : o.color;
    g.clear(); over.clear();
    if (on) { g.fillStyle(0xffffff, 1); g.fillPoints(leanPoints(box, 3.5), true, true); }
    g.fillStyle(mix(0x0c0a16, color, muted ? 0.25 : on ? 0.8 : hot ? 0.65 : 0.4), 1); g.fillPoints(leanPoints(box), true, true);
    g.fillStyle(0xffffff, on || hot ? 0.16 : 0.05); g.fillPoints(leanPoints({ x: o.x + o.h * 0.04, y: o.y - o.h * 0.25, w: o.w, h: o.h * 0.5 }), true, true);
    const ny = o.h / 2 - nameH / 2;
    g.fillStyle(0x07050d, 0.86); g.fillPoints(leanPoints({ x: o.x - ny * LEAN, y: o.y + ny, w: o.w, h: nameH }), true, true);
    g.lineStyle(on ? 2.5 : hot ? 2 : 1, edge ?? (on || hot ? 0xffffff : mix(color, 0xffffff, 0.15)), muted ? 0.5 : 1); g.strokePoints(leanPoints(box), true, true);
    if (mastered) { const p = leanPoints(box)[1]; over.fillStyle(C.gold, 1); over.fillTriangle(p.x - 12, p.y + 1, p.x - 1, p.y + 1, p.x - 3, p.y + 12); }
    if (struck) {
      const [a, b, c, d] = leanPoints(box, -3);
      for (const [w, col] of [[7, 0x05030a], [4, C.blood]]) { over.lineStyle(w, col, 1); over.lineBetween(a.x, a.y, c.x, c.y); over.lineBetween(b.x, b.y, d.x, d.y); }
    }
    image.setAlpha(struck ? 0.45 : muted ? 0.35 : 1); if (muted || struck) image.setTint(0x8888a0); else image.clearTint();
    name.setAlpha(muted ? 0.5 : 1);
  };
  paint({ state: 'idle' });
  const hit = scene.add.zone(o.x, o.y, o.w, o.h).setDepth(depth + 4).setInteractive({ useHandCursor: true });
  objects.push(hit);
  return { id: o.id, image, objects, hit, paint, key, mastered };
}

/** One fighter's small photograph, `h` tall, with no tile round it. Hand it to `bakeTiles` with the rest. */
export function addRosterPhoto(scene: Phaser.Scene, id: string, x: number, y: number, h: number, depth: number): { id: string; image: Phaser.GameObjects.Image; key: string; mastered: boolean } {
  const key = tileKey(id, false), baked = scene.textures.exists(key), body = baked ? key : elementBodyTexture(scene, id);
  const image = scene.add.image(x, y, body ?? '__DEFAULT').setDepth(depth).setVisible(!!body);
  const fit = (): void => { image.setDisplaySize((h * BAKE_W) / BAKE_H, h); };
  if (baked) fit(); else image.setDisplaySize(h * 0.8, h * 0.8);
  image.setData('fit', fit);
  return { id, image, key, mastered: false };
}

/** Photograph every tile that still lacks one, a few a frame. The returned object stops the work when destroyed. */
export function bakeTiles(scene: Phaser.Scene, tiles: { id: string; image: Phaser.GameObjects.Image; key: string; mastered: boolean }[]): Phaser.GameObjects.GameObject {
  const handle = scene.add.zone(-10, -10, 1, 1), pending = tiles.filter((t) => t.image.texture.key !== t.key);
  const UPDATE = Phaser.Scenes.Events.UPDATE;
  const work = (): void => {
    for (let n = 0; n < BAKES_PER_FRAME && pending.length; n++) {
      const t = pending.shift()!;
      if (!t.image.active) continue;
      try {
        ElementPortrait.bake(scene, t.key, { elementId: t.id, mastered: t.mastered, w: BAKE_W, h: BAKE_H, scale: BAKE_SCALE });
      } catch (err) {
        // One rig that cannot be photographed keeps its bare body; the roster carries on.
        console.warn(`roster tile bake failed for ${t.id}`, err);
        continue;
      }
      t.image.setTexture(t.key).setScale(1).setVisible(true);
      (t.image.getData('fit') as () => void)();
    }
    if (!pending.length) scene.events.off(UPDATE, work);
  };
  if (pending.length) { scene.events.on(UPDATE, work); handle.once('destroy', () => scene.events.off(UPDATE, work)); }
  return handle;
}
