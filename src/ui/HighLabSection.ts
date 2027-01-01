import Phaser from 'phaser';
import { Sfx } from '../audio';
import * as PlayerData from '../data/PlayerData';
import { build, MAX_PRICE } from '../highlab/Champion';
import { paintLabChampion } from '../highlab/LabLook';
import { LAB_COST, LabSave, MAX_PICKED, SAVE_SLOTS } from '../highlab/LabSave';
import { abilityLines, DIM, GOLD, GREEN, LIT, PALE, RED, statLines } from '../highlab/LabUi';
import { FONT_DISPLAY, FONT_UI } from './Theme';

export interface LabSectionOpts { cx: number; colX: number; colW: number; y: number; inView: (localY: number) => boolean; rebuild: () => void }

/** Into the lab, from whatever screen this is. */
export function enterHighLab(scene: Phaser.Scene, closed: () => void): boolean {
  if (!LabSave.isOpen()) { if (!PlayerData.spendDivineNuclei(LAB_COST)) return false; LabSave.open(); Sfx.play('unlock'); }
  scene.scene.launch('HighLabScene', { over: scene.scene.key, closed });
  return true;
}

/**
 * Immortality's part of the customize screen, where any other element has its mastery and upgrades: the way into the High
 * Lab, and the champions saved there, of whom four go to fights. Goes into the page's scrolling container; returns where the next section starts.
 */
export function addLabSection(scene: Phaser.Scene, page: Phaser.GameObjects.Container, o: LabSectionOpts): number {
  const g = scene.add.graphics(); page.add(g);
  const text = (x: number, y: number, s: string, size: number, color: string, t: { bold?: boolean; ox?: number; oy?: number; wrap?: number; max?: number } = {}): Phaser.GameObjects.Text => {
    const q = scene.add.text(x, y, s, { fontSize: `${size}px`, fontFamily: t.bold ? FONT_DISPLAY : FONT_UI, color, ...(t.wrap ? { wordWrap: { width: t.wrap } } : {}) }).setOrigin(t.ox ?? 0, t.oy ?? 0.5);
    if (t.max && q.width > t.max) q.setScale(t.max / q.width); page.add(q); return q;
  };
  const zone = (x: number, y: number, w: number, h: number, go: () => void, over?: (on: boolean) => void): void => {
    const z = scene.add.rectangle(x, y, w, h, 0xffffff, 0).setInteractive({ useHandCursor: true });
    z.on('pointerdown', () => { if (o.inView(y)) go(); }).on('pointerover', () => { z.setFillStyle(0xffffff, 0.07); over?.(true); }).on('pointerout', () => { z.setFillStyle(0xffffff, 0); over?.(false); }); page.add(z);
  };
  const isOpen = LabSave.isOpen(), { colX: x, colW: w } = o;
  let y = o.y;

  // ── The door ──
  g.fillStyle(0x1a1006, 1); g.fillRect(x, y, w, 66); g.lineStyle(2, 0xb8862a, 0.95); g.strokeRect(x + 1, y + 1, w - 2, 64);
  text(x + 18, y + 22, isOpen ? 'Make champions of your own, and save them here.' : 'Make champions of your own: forge their weapons, train their abilities.', 14, LIT, { bold: true, max: w - 330 });
  const can = isOpen || PlayerData.getDivineNuclei() >= LAB_COST;
  const line = text(x + 18, y + 45, isOpen ? `${LabSave.slots().filter((c) => c).length} of ${SAVE_SLOTS} saved` : `Costs ${LAB_COST} divine nuclei, once. You have ${PlayerData.getDivineNuclei()}.`, 12, can ? DIM : RED, { max: w - 330 });
  const bx = x + w - 150, by = y + 33;
  g.fillStyle(can ? 0x8a6420 : 0x2a2014, 1); g.fillRect(bx - 132, by - 20, 264, 40); g.fillStyle(0xffffff, can ? 0.1 : 0.03); g.fillRect(bx - 132, by - 20, 264, 20); g.lineStyle(2, can ? 0xf0c860 : 0x5a4a2a, 1); g.strokeRect(bx - 132, by - 20, 264, 40);
  text(bx, by, isOpen ? 'ENTER THE HIGH LAB' : `OPEN IT  ·  ${LAB_COST} DIVINE NUCLEI`, 15, can ? LIT : '#7a6a4c', { bold: true, ox: 0.5, max: 250 });
  zone(bx, by, 264, 40, () => { if (!enterHighLab(scene, o.rebuild)) { Sfx.play('ui-denied'); line.setText(`It takes ${LAB_COST} divine nuclei. You have ${PlayerData.getDivineNuclei()}.`).setColor(RED); } });
  y += 76;
  if (!isOpen) return y + 6;

  // ── Who goes to fights ──
  const all = LabSave.slots().map((c, i) => ({ c, i })).filter((q) => q.c), picked = LabSave.picked();
  if (!all.length) { text(o.cx, y + 12, 'Nobody is saved yet.', 12, DIM, { ox: 0.5 }); return y + 34; }
  const say = text(x, y + 8, '', 12, PALE, { max: w }), rest = (): void => { say.setScale(1).setText(`Click to choose who goes to fights: ${picked.length} of ${MAX_PICKED}. They stand beside the four usual hosts. Ranked allows only those four.`).setColor(PALE); if (say.width > w) say.setScale(w / say.width); };
  rest(); y += 24;
  const cols = Math.floor((w + 8) / 108), cw = 100, ch = 118;
  all.forEach(({ c, i }, k) => {
    const px = x + (k % cols) * (cw + 8), py = y + Math.floor(k / cols) * (ch + 8), b = build(c!), on = picked.includes(i);
    g.fillStyle(on ? 0x24401c : 0x1a130a, 1); g.fillRect(px, py, cw, ch); g.lineStyle(on ? 2.5 : 1.5, on ? 0x8ae070 : 0x6a5020, 1); g.strokeRect(px + 1, py + 1, cw - 2, ch - 2);
    paintLabChampion(g, px + cw / 2 - 2, py + 44, 1.05, c!, b.size, 1.2);
    text(px + cw / 2, py + 82, c!.n || 'Nameless', 12, LIT, { bold: true, ox: 0.5, max: cw - 8 }); text(px + cw / 2, py + 96, `${b.price} power`, 11, b.price > MAX_PRICE ? RED : GOLD, { ox: 0.5 });
    if (on) text(px + cw / 2, py + 109, 'IN FIGHTS', 9, GREEN, { bold: true, ox: 0.5 });
    zone(px + cw / 2, py + ch / 2, cw, ch, () => {
      if (!LabSave.toggle(i)) { Sfx.play('ui-denied'); say.setScale(1).setText(`Only ${MAX_PICKED} can go to fights. Click one that is going to keep it out.`).setColor(RED); return; }
      Sfx.play('ui-equip'); o.rebuild();
    }, (hot) => { if (!hot) { rest(); return; } say.setScale(1).setColor(LIT).setText(`${statLines(b).slice(0, 3).map(([n, v]) => `${n} ${v}`).join('   ')}   ·   ${abilityLines(c!, b).map((a) => `${a.key}: ${a.name}`).join('   ')}`); if (say.width > w) say.setScale(w / say.width); });
  });
  return y + Math.ceil(all.length / cols) * (ch + 8) + 6;
}
