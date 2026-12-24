import Phaser from 'phaser';
import { addButton, addModal, DEPTH, FONT_UI, T } from '../ui';
import { HAND, handReady } from './Ink';

const W = 440, H = 452;

/** The hunter's own book, shut: hide cover, brass corners, a strap, and a photograph sticking out. Drawn about 0,0. */
function paintBook(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(0x000000, 0.4); g.fillRoundedRect(-72, -88, 158, 196, 10);
  // The pages, and one photograph that would not stay in.
  g.fillStyle(0xf7f1e0, 1); g.fillPoints([{ x: 40, y: -108 }, { x: 76, y: -101 }, { x: 66, y: -52 }, { x: 30, y: -58 }], true);
  g.fillStyle(0x241a24, 1); g.fillPoints([{ x: 43, y: -103 }, { x: 71, y: -98 }, { x: 65, y: -66 }, { x: 36, y: -70 }], true);
  g.fillStyle(0xd8c8a0, 1); g.fillRoundedRect(-70, -90, 150, 186, 6);
  g.lineStyle(1, 0xa8946a, 0.8); for (let i = 0; i < 4; i++) g.lineBetween(73 + i * 2, -84, 73 + i * 2, 90);
  g.fillStyle(0x5a3320, 1); g.fillRoundedRect(-78, -94, 150, 188, 8);
  g.fillStyle(0x6e4128, 1); g.fillRoundedRect(-58, -91, 127, 182, 6);
  g.fillStyle(0x3c2014, 1); g.fillRect(-60, -94, 4, 188);
  // Wear, and the stitching round the edge.
  g.fillStyle(0x86543a, 0.5); g.fillEllipse(30, 60, 58, 30); g.fillEllipse(-22, -62, 44, 22);
  g.lineStyle(1.5, 0xc89a64, 0.75);
  for (let y = -80; y < 78; y += 11) { g.lineBetween(-50, y, -50, y + 6); g.lineBetween(61, y, 61, y + 6); }
  for (let x = -46; x < 56; x += 11) { g.lineBetween(x, -84, x + 6, -84); g.lineBetween(x, 84, x + 6, 84); }
  for (const s of [-1, 1]) { g.fillStyle(0xb08a3c, 1); g.fillTriangle(72, s * 94, 48, s * 94, 72, s * 70); g.fillStyle(0xf0d488, 1); g.fillCircle(65, s * 87, 2.4); }
  // The strap and its buckle.
  g.fillStyle(0x2c1810, 1); g.fillRect(-78, 28, 150, 17); g.fillStyle(0x4a2a1a, 1); g.fillRect(-78, 28, 150, 4);
  g.lineStyle(4, 0xd8b058, 1); g.strokeRoundedRect(20, 23, 25, 27, 4); g.lineStyle(3, 0xf0d488, 1); g.lineBetween(20, 36, 38, 36);
}

/** The hunter puts the journal in the player's hands. Everything returned goes when the board shuts it. */
export function showJournalGift(scene: Phaser.Scene, accent: number, on: { open: () => void; close: () => void }): Phaser.GameObjects.GameObject[] {
  const cx = scene.scale.width / 2, cy = scene.scale.height / 2, depth = DEPTH.modalContent;
  const modal = addModal(scene, { w: W, h: H, accent, title: 'HUNTER\'S JOURNAL', glow: 0.6, onScrimClick: on.close });
  const rays = scene.add.graphics();
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; rays.fillStyle(0xffd24a, 0.07); rays.fillTriangle(0, 0, Math.cos(a - 0.12) * 140, Math.sin(a - 0.12) * 140, Math.cos(a + 0.12) * 140, Math.sin(a + 0.12) * 140); }
  const art = scene.add.graphics(); paintBook(art);
  const name = scene.add.text(6, -34, 'Hunter\'s\nJournal', { fontSize: '29px', fontFamily: HAND, fontStyle: '700', color: '#f0d8a8', align: 'center', lineSpacing: -6 }).setOrigin(0.5);
  handReady(() => { if (name.active) name.setFontFamily(HAND).updateText(); });
  const book = scene.add.container(cx, modal.contentTop + 118, [rays, scene.add.container(0, 0, [art, name]).setAngle(-6)]).setDepth(depth).setScale(0.3);
  scene.tweens.add({ targets: book, scale: 1, duration: 380, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: rays, angle: 360, duration: 24000, repeat: -1 });
  const line = scene.add.text(cx, cy + 92, 'Learn an element and I will have a page on it.\nOpen it any time: TAB, then HUNTER.', {
    fontSize: '15px', fontFamily: FONT_UI, color: T.normal, align: 'center', lineSpacing: 5,
  }).setOrigin(0.5).setDepth(depth);
  const y = cy + H / 2 - 38;
  const read = addButton(scene, { x: cx - 98, y, w: 184, h: 44, label: 'OPEN IT', accent, variant: 'solid', fontSize: 16, depth, onClick: on.open });
  const later = addButton(scene, { x: cx + 98, y, w: 184, h: 44, label: 'LATER', accent, variant: 'quiet', fontSize: 16, depth, onClick: on.close });
  return [modal.scrim, modal.g, ...modal.objects, book, line, read.container, later.container];
}
