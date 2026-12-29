import Phaser from 'phaser';
import { findElementDef } from '../../data/ElementRoster';
import { bountyDifficulty } from '../../data/Encounters';
import { MEGA_COST } from '../../data/MutationTree';
import { bountyBlock } from '../../quests/BountyFoes';
import { getGiver } from '../../quests/QuestData';
import type { LineId, Quest, QuestBounty } from '../../quests/QuestTypes';
import { Sfx } from '../../audio';
import { fillDiamond } from '../Shapes';
import { ElementPortrait } from '../ElementPortrait';
import { DEPTH, FONT_DISPLAY, FONT_UI, hex, mix } from '../Theme';

type Wanted = { giver: LineId; quest: Quest; bounty: QuestBounty };

const PAPER = 0xe2cfa2, INK = 0x3a2412;

/** A torn, foxed sheet, a different tear for every seed. */
export function drawParchment(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, seed: number, paper = PAPER): void {
  let s = seed * 7919 + 13;
  const rnd = (): number => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const l = x - w / 2, t = y - h / 2;
  const pts: Phaser.Geom.Point[] = [];
  const along = (x1: number, y1: number, x2: number, y2: number, n: number, jx: number, jy: number): void => {
    for (let i = 0; i < n; i++) pts.push(new Phaser.Geom.Point(x1 + (x2 - x1) * i / n + (rnd() - 0.5) * jx, y1 + (y2 - y1) * i / n + (rnd() - 0.5) * jy));
  };
  along(l, t, l + w, t, 9, 3, 4); along(l + w, t, l + w, t + h, 12, 4, 3); along(l + w, t + h, l, t + h, 9, 3, 7); along(l, t + h, l, t, 12, 4, 3);
  g.fillStyle(0x000000, 0.4); g.fillPoints(pts.map((p) => new Phaser.Geom.Point(p.x + 4, p.y + 6)), true);
  g.fillStyle(paper, 1); g.fillPoints(pts, true);
  for (let i = 0; i < 9; i++) { g.fillStyle(mix(paper, 0x7a4a1a, 0.55), 0.07 + rnd() * 0.08); g.fillEllipse(l + 14 + rnd() * (w - 28), t + 14 + rnd() * (h - 28), 10 + rnd() * 34, 8 + rnd() * 22); }
  // Creases where it was folded into a pocket.
  g.lineStyle(1, mix(paper, 0x000000, 0.35), 0.35);
  g.lineBetween(l + 5, y + 6, l + w - 5, y + 2); g.lineBetween(x - 4, t + 6, x + 2, t + h - 8);
  g.lineStyle(1.4, mix(paper, 0x5a2c0a, 0.7), 0.6); g.strokePoints(pts, true);
}

/** The board of targets. Every object is returned so the caller can clear it. */
export function drawBountyPosters(
  scene: Phaser.Scene, wanted: Wanted[], playerElement: string,
  box: { cx: number; cy: number; width: number }, onPick: (b: QuestBounty) => void,
): Phaser.GameObjects.GameObject[] {
  const out: Phaser.GameObjects.GameObject[] = [];
  const gap = 14, w = Math.min(196, (box.width - gap * (wanted.length - 1)) / Math.max(1, wanted.length)), h = 344;
  const left = box.cx - (wanted.length * w + (wanted.length - 1) * gap) / 2 + w / 2;
  wanted.forEach(({ giver, quest, bounty }, i) => {
    const x = left + i * (w + gap), y = box.cy + (i % 2 ? 6 : -4), who = getGiver(giver);
    const element = bounty.mirror ? playerElement : bounty.element, el = findElementDef(element);
    const block = bountyBlock(bounty, playerElement);
    const top = y - h / 2;
    const g = scene.add.graphics().setDepth(DEPTH.content);
    const text = (ty: number, s: string, size: number, color: string, display = true): Phaser.GameObjects.Text => {
      const t = scene.add.text(x, ty, s, {
        fontSize: `${size}px`, fontFamily: display ? FONT_DISPLAY : FONT_UI, color, align: 'center', wordWrap: { width: w - 22 },
      }).setOrigin(0.5).setDepth(DEPTH.content + 2);
      out.push(t);
      return t;
    };
    const paint = (hot: boolean): void => {
      g.clear();
      drawParchment(g, x, y, w, h, i + 3, block ? 0xa39a86 : hot ? mix(PAPER, 0xffffff, 0.25) : PAPER);
      // The nail, and the frame the likeness is drawn in.
      g.fillStyle(0x20140c, 1); g.fillCircle(x, top + 9, 4.5); g.fillStyle(0xb8b8c4, 1); g.fillCircle(x - 1, top + 8, 2.4);
      const c = el?.color ?? 0x888888;
      g.fillStyle(mix(PAPER, c, 0.3), 1); g.fillRect(x - w / 2 + 14, top + 54, w - 28, 116);
      g.lineStyle(2.5, INK, 0.9); g.strokeRect(x - w / 2 + 14, top + 54, w - 28, 116);
      g.lineStyle(1, INK, 0.5); g.strokeRect(x - w / 2 + 18, top + 58, w - 36, 108);
      const rung = bounty.mirror ? 5 : bountyDifficulty(bounty.level);
      for (let k = 0; k < 5; k++) fillDiamond(g, x - 28 + k * 14, top + 232, k < rung ? 5 : 3, k < rung ? 0x8a1a10 : 0x9a8660, 1);
      // Wax in the colour of whoever is paying.
      g.fillStyle(mix(who.accent, 0x000000, 0.35), 1); g.fillCircle(x, y + h / 2 - 30, 15);
      g.fillStyle(who.accent, 1); g.fillCircle(x, y + h / 2 - 31, 12);
      g.fillStyle(mix(who.accent, 0xffffff, 0.5), 0.8); g.fillEllipse(x - 4, y + h / 2 - 36, 7, 4);
    };
    paint(false);
    out.push(g);
    text(top + 34, 'WANTED', Math.min(26, w / 7), hex(INK)).setLetterSpacing(3);
    const portrait = new ElementPortrait(scene, {
      x, y: top + 112, w: w - 36, h: 108, elementId: element, mastered: false, depth: DEPTH.content + 1, scale: 1.05, skinId: bounty.mirror ? undefined : null, muted: !!block,
    });
    g.once(Phaser.GameObjects.Events.DESTROY, () => portrait.destroy());
    const name = text(top + 190, (bounty.mirror ? 'Yourself' : bounty.name).toUpperCase(), 17, hex(INK));
    for (let s = 17; s > 11 && name.height > 26; s--) name.setFontSize(s);
    text(top + 213, `${bounty.mega ? '☣ MEGA ' : ''}${el?.name ?? ''}${bounty.pair ? ` + ${findElementDef(bounty.pair.second)?.name}` : ''}`, 12, bounty.mega ? '#8a1a10' : '#6a4a22');
    text(top + 252, bounty.mirror ? 'Your build, Nightmare' : `Mutation ${bounty.level + (bounty.mega?.length ?? 0) * MEGA_COST}`, 12, '#5a3a18', false);
    text(top + 282, block ?? (bounty.pair ? `2V2, with ${findElementDef(bounty.pair.ally)?.name} beside you` : `${who.name}: ${quest.name}`), 11, block ? '#8a1a10' : '#6a4a22', false);

    const hit = scene.add.rectangle(x, y, w, h, 0xffffff, 0).setDepth(DEPTH.content + 3).setInteractive({ useHandCursor: !block });
    hit.on('pointerover', () => { if (block) return; paint(true); portrait.poke('flex'); Sfx.play('ui-hover'); });
    hit.on('pointerout', () => paint(false));
    hit.on('pointerdown', () => { if (block) { Sfx.play('ui-denied'); return; } Sfx.play('ui-equip'); onPick(bounty); });
    out.push(hit);
  });
  return out;
}
