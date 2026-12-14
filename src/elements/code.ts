import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { CodeKit } from './kits/CodeKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): CodeKit => ctx.kit<CodeKit>('code');

/**
 * Code — a green-and-black being wrapped in drifting code snippets and translucent floating
 * screens. Its passive is the Terminal, a see-through screen on the field that burns whoever stands
 * under it (its owner too), can be dragged slowly, and runs the If[] and Codex apps. Everything
 * lives in `CodeKit` (with `CodeApps`, `CodeMods`, `CodeVisuals`).
 */

const blast: Ability = {
  id: 'cde-blast',
  name: 'Code Blast',
  description: 'Launch a blast of code energy forward. Right click: a terminal pops up above your head, deletes your current modifier and types the next one — Fragmenting, Code Loop, Bad Processing, Dupe Glitch, String Splicer. Drag your terminal by clicking on it.',
  displayKey: 'Click',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const ifs: Ability = {
  id: 'cde-if',
  name: 'If[]',
  description: 'Your terminal becomes a block-coding app. Snap a trigger onto up to two effects ("if hurt → launch code blast") and SAVE. Up to 3 If statements run for the rest of the round; press E again to edit them.',
  displayKey: 'E',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doE(ownerOf(ctx)); },
};

const codex: Ability = {
  id: 'cde-codex',
  name: 'Codex',
  description: 'Pull the enemy\'s codex entry up on your terminal. Open any of their abilities and click the green or red arrows to raise or lower its damage, cooldown, speed and size for 15s. The app crashes after 5 changes.',
  displayKey: 'R',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx)); },
};

const quit: Ability = {
  id: 'cde-quit',
  name: 'Force Quit',
  description: 'Snap: a block of red code appears in front of you and hurts what it touches. Every open app in every terminal detonates, and the enemy\'s transformations and charge-ups are cancelled.',
  displayKey: 'F',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const mod: Ability = {
  id: 'cde-mod',
  name: 'Mod Editor',
  description: 'Your terminal fills the screen. You have 30s to write mods that replace the enemy\'s E, R and F for 50s: give each one a strong action and the drawbacks that make it hard to play. You cannot be hurt or attack while you write.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { kit(ctx).doQ(ownerOf(ctx)); },
};

export const codeElement: Element = {
  id: 'code',
  name: 'Code',
  color: 0x22ff66,
  emoji: '💻',
  abilities: [blast, ifs, codex, quit, mod],
};
