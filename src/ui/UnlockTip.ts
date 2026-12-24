import Phaser from 'phaser';
import type { ElementDef } from '../data/ElementRoster';
import { howToGet } from '../data/ElementObtain';
import { Box, LEAN, leanPoints, posterText } from './Poster';
import { legible, RosterTile } from './RosterTiles';
import { DEPTH, FONT_UI, hex } from './Theme';

const TIP_W = 290, PAD = 12;

/** While the pointer is on a grey tile, a card beside it says how to get that element. It goes when the tile does. */
export function wireUnlockTip(scene: Phaser.Scene, tile: RosterTile, el: ElementDef, box: Box): void {
  let tip: Phaser.GameObjects.Container | null = null;
  const hide = (): void => { tip?.destroy(); tip = null; };
  tile.hit.on('pointerover', () => { hide(); tip = unlockTip(scene, el, box); });
  tile.hit.on('pointerout', hide);
  tile.hit.once('destroy', hide);
}

function unlockTip(scene: Phaser.Scene, el: ElementDef, tile: Box): Phaser.GameObjects.Container {
  const color = legible(el.color);
  const name = posterText(scene, 0, 0, el.name.toUpperCase(), { size: 18, ox: 0, oy: 0, stroke: 3, max: TIP_W - PAD * 2 - 80, color: hex(color) });
  const lock = posterText(scene, 0, 0, 'LOCKED', { size: 12, ox: 1, oy: 0, stroke: 3, color: '#b8b8c4' });
  const how = scene.add.text(0, 0, howToGet(el.id), { fontSize: '14px', fontFamily: FONT_UI, color: '#ffffff', wordWrap: { width: TIP_W - PAD * 2 - 8 }, lineSpacing: 2 });
  const h = PAD + 24 + how.height + PAD, w = TIP_W + h * LEAN;
  // Above the tile; below it when there is no room.
  const above = tile.y - tile.h / 2 - 8 - h / 2, y = above - h / 2 > 4 ? above : tile.y + tile.h / 2 + 8 + h / 2;
  const x = Phaser.Math.Clamp(tile.x, w / 2 + 6, scene.scale.width - w / 2 - 6);
  const g = scene.add.graphics(), at = { x: 0, y: 0, w: TIP_W, h };
  g.fillStyle(0x000000, 0.5); g.fillPoints(leanPoints({ ...at, x: 4, y: 5 }, 2), true, true);
  g.fillStyle(0x0b0914, 1); g.fillPoints(leanPoints(at), true, true);
  g.lineStyle(2, color, 1); g.strokePoints(leanPoints(at), true, true);
  name.setPosition(-TIP_W / 2 + PAD + 8, -h / 2 + PAD - 4);
  lock.setPosition(TIP_W / 2 - PAD, -h / 2 + PAD);
  how.setPosition(-TIP_W / 2 + PAD + 4, -h / 2 + PAD + 23);
  return scene.add.container(x, y, [g, name, lock, how]).setDepth(DEPTH.overlay);
}
