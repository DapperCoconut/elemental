import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { StoneKit } from './kits/StoneKit';
import { ownerOf } from './kits/KitModule';

const stn = (ctx: CastContext): StoneKit => ctx.kit<StoneKit>('stone');

/**
 * Stone — the rune shaman under Stone Force: gravity holds him to the bottom of the arena, Space
 * jumps, he climbs the walls and hangs from the top, and everything he throws falls hard.
 * Everything lives in `StoneKit`.
 */

const lob: Ability = {
  id: 'stone-lob',
  name: 'Lob',
  description: 'Throw a rock toward the cursor. Gravity drags it down hard — the further it falls, the more damage it deals.',
  displayKey: 'Click',
  cooldown: 550,
  cast(ctx: CastContext) { stn(ctx).doLob(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const form: Ability = {
  id: 'stone-form',
  name: 'Rock Formation',
  description: 'Hold E and drag the mouse to raise a stone slab between the two points. Stand on it, and it soaks up bullets until it breaks.',
  displayKey: 'E',
  cooldown: 5000,
  cast(ctx: CastContext) { stn(ctx).doForm(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const statue: Ability = {
  id: 'stone-statue',
  name: 'Statue',
  description: 'Turn into a solid stone statue and slam straight down. Where it lands — the floor, a platform or a foe — it bursts in a huge quake that knocks rocks up into the air. The further the fall, the bigger the hit.',
  displayKey: 'R',
  cooldown: 7000,
  cast(ctx: CastContext) { stn(ctx).doStatue(ownerOf(ctx)); },
};

const rend: Ability = {
  id: 'stone-rend',
  name: 'Earth-rend',
  description: 'Slam the surface beneath you and a geyser of water bursts out, launching you upward. Works on your platforms too. Rocks, stalactites and statues dropped onto it bounce back up — and a statue lands twice.',
  displayKey: 'F',
  cooldown: 6000,
  cast(ctx: CastContext) { stn(ctx).doRend(ownerOf(ctx)); },
};

const cata: Ability = {
  id: 'stone-catacombs',
  name: 'Catacombs',
  description: 'Only while hanging from the ceiling. Glow with old magic as stalactites grow along the roof, then the whole ceiling erupts: stalactites and rock rain down, and every platform you made falls with them.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { stn(ctx).doCata(ownerOf(ctx)); },
};

export const stoneElement: Element = {
  id: 'stone',
  name: 'Stone',
  color: 0x8a857d,
  emoji: '🗿',
  abilities: [lob, form, statue, rend, cata],
};
