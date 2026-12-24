import Phaser from 'phaser';
import * as PlayerData from '../data/PlayerData';
import { FocusDef } from '../data/Focuses';
import { allSelectableElements, findElementDef } from '../data/ElementRoster';
import { C, DEPTH, FONT_DISPLAY, FONT_UI, T, hex, mix } from './Theme';
import { addButton } from './Button';
import { addModal } from './Panel';
import { addElementCrest } from './Cards';

/** The payoff card for a focus just made: whose it is, what it gives and what it costs. */
export function showFocusCard(scene: Phaser.Scene, focus: FocusDef, onClose: () => void): void {
  // Right of centre: the keeper's speech bubble owns the left 250px.
  const cx = 605;
  const el = findElementDef(focus.elementId);
  const name = el?.name ?? focus.elementId;
  const objects: Phaser.GameObjects.GameObject[] = [];
  const W = 640;
  const depth = DEPTH.modal + 42;

  const modal = addModal(scene, { x: cx, w: W, h: 400, accent: focus.tint, glow: 0.6, title: '◎  NEW FOCUS', depth: DEPTH.modal + 40 });
  objects.push(modal.scrim, ...modal.objects);

  const crestX = cx - W / 2 + 110;
  objects.push(...addElementCrest(scene, {
    x: crestX, y: modal.contentTop + 84, w: 164, h: 138, elementId: focus.elementId, name: `${el?.emoji ?? ''}  ${name}`,
    accent: el?.color ?? C.arcane, mastered: PlayerData.isMasteryEnabled(focus.elementId), depth: DEPTH.modal + 41, portraitScale: 0.78,
  }).objects);

  const x = cx - W / 2 + 212;
  const wrap = { width: W - 240 };
  let y = modal.contentTop + 12;
  const line = (text: string, size: number, color: string, gap: number, font = FONT_UI): void => {
    const t = scene.add.text(x, y, text, { fontSize: `${size}px`, fontFamily: font, color, wordWrap: wrap, lineSpacing: 2 }).setDepth(depth);
    objects.push(t);
    y += t.height + gap;
  };
  line(`${focus.emoji}  ${focus.name.toUpperCase()} FOCUS`, 22, hex(mix(focus.tint, 0xffffff, 0.55)), 4, FONT_DISPLAY);
  line(focus.description, 12, T.dim, 10);
  for (const g of focus.gains) line(`▲ ${g}`, 12, '#93d79c', 4);
  y += 4;
  for (const c of focus.costs) line(`▼ ${c}`, 12, '#dd9a8e', 4);

  const owned = allSelectableElements().some((e) => e.id === focus.elementId);
  objects.push(scene.add.text(cx, modal.bottom - 76, owned ? `Choose it on ${name}'s customize screen` : `Saved. You can use it once you unlock ${name}.`, {
    fontSize: '12px', fontFamily: FONT_UI, color: owned ? T.dim : T.gold, letterSpacing: 1,
  }).setOrigin(0.5).setDepth(depth));
  objects.push(addButton(scene, {
    x: cx, y: modal.bottom - 38, w: 180, h: 44, label: 'CONTINUE', icon: '✔', accent: focus.tint, variant: 'solid', fontSize: 15, depth,
    onClick: () => { for (const o of objects) o.destroy(); onClose(); },
  }).container);
}
