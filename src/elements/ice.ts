import { Element } from './Element';
import { Ability, CastContext } from './Ability';

const iceSpike: Ability = {
  id: 'ice-spike',
  name: 'Ice Spike',
  description: 'Fire a piercing ice projectile toward cursor. Applies 1 frost stack on hit.',
  displayKey: 'Click',
  cooldown: 600,
  cast(ctx: CastContext) {
    ctx.fireIceSpike(ctx.targetX, ctx.targetY);
  },
};

const frostBlast: Ability = {
  id: 'frost-blast',
  name: 'Frost Blast',
  description: 'Hitscan ice beam. 7.5 dmg per frost stack, removes them all, and shatters every bit of brittle health on whoever it hits.',
  displayKey: 'E',
  cooldown: 8000,
  cast(ctx: CastContext) {
    ctx.fireFrostBlast(ctx.targetX, ctx.targetY);
  },
};

const crackshot: Ability = {
  id: 'crackshot',
  name: 'Crackshot',
  description: 'Toggle: your shots turn black ice. Each hit also cracks some of the enemy\'s health into brittle health, more with every hit in a row. Missing a shot resets the streak and the cracks heal over.',
  displayKey: 'R',
  cooldown: 400,
  cast(ctx: CastContext) {
    ctx.toggleCrackshot();
  },
};

const piton: Ability = {
  id: 'piton',
  name: 'Piton',
  description: 'Launch a piton. In an enemy it makes them take more damage (more per frost stack); touch them to kick off, ripping it out. In a wall you can mount it: levitating, 33% dodge, an ice rifle with rime shots. Space dismounts.',
  displayKey: 'F',
  cooldown: 5000,
  cast(ctx: CastContext) {
    ctx.firePiton(ctx.targetX, ctx.targetY);
  },
};

const frozenSolid: Ability = {
  id: 'frozen-solid',
  name: 'Frozen Solid',
  description: '45° cone to borders. An enemy caught becomes an ice sculpture for up to 5s, gaining 1 frost stack a second. The first hit on the statue shatters it for ×3 damage, falling to ×1.5 as it melts.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 12000,
  cast(ctx: CastContext) {
    ctx.fireFrozenSolid(ctx.targetX, ctx.targetY);
  },
};

export const iceElement: Element = {
  id: 'ice',
  name: 'Ice',
  color: 0x88ccff,
  emoji: '🧊',
  abilities: [iceSpike, frostBlast, crackshot, piton, frozenSolid],
};
