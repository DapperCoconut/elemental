import Phaser from 'phaser';
import { getGiver, lineLength, TRAPDOOR_QUEST } from '../../quests/QuestData';
import { busyWith, currentQuest, giverPhase, questsDone, taskCount, vileOn } from '../../quests/Quests';
import { rewardChips, taskGoal, taskText, taskWhere } from '../../quests/QuestText';
import type { LineId } from '../../quests/QuestTypes';
import { drawIcon } from '../Icons';
import { drawMeter, drawOrnateRule } from '../Shapes';
import { C, FONT_DISPLAY, FONT_UI, hex, mix, T } from '../Theme';

/**
 * One giver's current quest, written out: name, the job in their words, tasks with their meters, and the pay. Shared by
 * the Quest Board and the TAB log. Returns its objects and the first free y underneath.
 */
export function drawQuestSheet(
  scene: Phaser.Scene, id: LineId, box: { x: number; y: number; w: number }, depth: number, opts: { where?: boolean } = {},
): { objects: Phaser.GameObjects.GameObject[]; bottom: number } {
  const giver = getGiver(id), phase = giverPhase(id), quest = currentQuest(id), accent = giver.accent;
  const objects: Phaser.GameObjects.GameObject[] = [];
  const g = scene.add.graphics().setDepth(depth);
  objects.push(g);
  const { x, w } = box;
  let y = box.y;
  const line = (s: string, size: number, color: string, o: { display?: boolean; x?: number; right?: boolean; wrap?: number; italic?: boolean } = {}): Phaser.GameObjects.Text => {
    const t = scene.add.text(o.x ?? x, y, s, {
      fontSize: `${size}px`, fontFamily: o.display ? FONT_DISPLAY : FONT_UI, color, wordWrap: { width: o.wrap ?? w }, lineSpacing: 2, fontStyle: o.italic ? 'italic' : 'normal',
    }).setOrigin(o.right ? 1 : 0, 0).setDepth(depth + 1);
    objects.push(t);
    return t;
  };

  if (phase === 'locked') {
    y += line(id === 'venomHard' || id === 'venomEndless' ? 'Not yet.' : 'They are not talking to you yet.', 14, T.normal).height + 8;
    y += line(giver.unlock, 15, hex(mix(accent, 0xffffff, 0.5)), { display: true }).height;
    if (id === 'venomHard') y += 8 + line(`The key to it is the pay for quest ${TRAPDOOR_QUEST} on the first tab.`, 14, T.normal).height;
    return { objects, bottom: y };
  }
  if (!quest) {
    y += line('EVERY QUEST DONE', 19, hex(mix(accent, 0xffffff, 0.5)), { display: true }).height + 8;
    y += line(`All ${giver.quests.length}. Nothing left on the list.`, 14, T.normal).height;
    return { objects, bottom: y };
  }
  line(`QUEST ${questsDone(id) + 1} ${giver.endless ? '' : `OF ${lineLength(giver)}`}`, 10, hex(mix(accent, 0xffffff, 0.35)), { display: true }).setLetterSpacing(2);
  // A green skull for each Vile Potion on it.
  for (let i = 0; i < vileOn(id); i++) drawIcon(g, 'skull', x + w - 10 - i * 22, y + 6, 9, 0x8fd61e);
  y += 17;
  const name = line(quest.name, 21, T.bright, { display: true });
  for (let s = 21; s > 15 && name.height > 32; s--) name.setFontSize(s);
  y += name.height + 4;
  // While another of this counter's quests is running there is only one thing to say.
  const other = phase === 'offer' ? busyWith(id) : null;
  y += (other ? line(`Finish "${currentQuest(other)?.name}" first: one quest at a time from this counter.`, 13, T.gold) : line(quest.brief, 13, '#d8cdb8', { italic: true })).height + 10;
  drawOrnateRule(g, x + w / 2, y, w / 2 - 6, accent, 0.5);
  y += 10;

  const live = phase === 'active' || phase === 'ready';
  quest.tasks.forEach((t, i) => {
    const goal = taskGoal(t), have = live || t.on === 'fused' || t.on === 'stabilised' || t.on === 'mixed' ? taskCount(id, i) : 0, done = have >= goal;
    const mark = mix(done ? C.verdant : accent, 0xffffff, 0.2);
    g.lineStyle(1.5, mark, 0.9); g.strokeRoundedRect(x + 1, y + 2, 14, 14, 3);
    if (done) drawIcon(g, 'check', x + 8, y + 9, 7, mark);
    const label = line(taskText(t), 13, done ? T.dim : T.bright, { x: x + 24, wrap: w - 84 });
    line(`${have}/${goal}`, 12, hex(mark), { display: true, x: x + w, right: true });
    y += label.height + 3;
    if (opts.where && !done) y += line(taskWhere(t), 11, T.faint, { x: x + 24, wrap: w - 84 }).height + 2;
    drawMeter(g, x + 24, y + 1, w - 26, 5, have / goal, done ? C.verdant : accent);
    y += 15;
  });

  y += 2;
  line('PAY', 10, hex(mix(accent, 0xffffff, 0.35)), { display: true }).setLetterSpacing(2);
  y += 16;
  let cx = x;
  for (const c of rewardChips(quest.reward)) {
    const t = scene.add.text(cx + 8, y + 4, `${c.icon} ${c.text}`, {
      fontSize: c.big ? '13px' : '12px', fontFamily: c.big ? FONT_DISPLAY : FONT_UI, color: hex(mix(c.color, 0xffffff, 0.45)),
    }).setDepth(depth + 1);
    if (cx > x && cx + t.width + 16 > x + w) { cx = x; y += 28; t.setPosition(cx + 8, y + 4); }
    g.fillStyle(mix(C.plate, c.color, c.big ? 0.32 : 0.16), 1); g.fillRoundedRect(cx, y, t.width + 16, 24, 6);
    g.lineStyle(1, c.color, c.big ? 0.95 : 0.5); g.strokeRoundedRect(cx, y, t.width + 16, 24, 6);
    objects.push(t);
    cx += t.width + 22;
  }
  return { objects, bottom: y + 30 };
}
