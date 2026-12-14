import { Element } from './Element';
import { Ability, CastContext } from './Ability';

/**
 * Memory — a test element, reachable only from a cheat-mode save for now.
 *
 * A dark figure in a top hat, with a cane in one hand and an old camera in the other, whose face is
 * nothing but static. Its passive is Guilt: every time an enemy takes damage, they take 1% more for
 * the rest of the match, without limit. Its camera flash stuns and fills the victim's screen with
 * static; its beam snatches back the time their ready abilities have been sitting idle; its
 * Practice beam hits harder every time it is used; Burning Memory films a patch of the arena and
 * plays it back as static copies; and its Trauma makes them relive a wound every second.
 *
 * Every `cast` below is a one-line delegate; the whole simulation lives in MemoryKit.
 */

const forget: Ability = {
  id: 'memory-forget',
  name: 'Flash',
  description: 'Raise your camera and stand still for 3s, then the flash fills a cone in the direction you aimed when you pressed: damage, a stun and a stack of static (5s, up to 3). Right click swaps lens — Wide: 10 damage, 0.5s stun, big cone. Standard: 18, 1s. Zoom: 30, 1.7s, a narrow cone that reaches further. Static: 1 stack hides you and your bar on their screen, 2 their own health, 3 their cooldowns.',
  displayKey: 'Click',
  cooldown: 3600,
  cast(ctx: CastContext) { ctx.memoryForget(ctx.targetX, ctx.targetY); },
};

const snatch: Ability = {
  id: 'memory-snatch',
  name: 'Memory Snatch',
  description: 'Spin your cane for 2s (slowed), then release a static beam to your cursor that splits and slices outward into a cone. The beam does 20 damage and puts every ready ability they have back on cooldown — and takes the time each sat ready off all of yours. The slices do 9 damage, lock their ready abilities for 2s and take 2s off yours. Each enemy is hit by one or the other.',
  displayKey: 'E',
  cooldown: 8000,
  cast(ctx: CastContext) { ctx.memorySnatch(ctx.targetX, ctx.targetY); },
};

const rebirth: Ability = {
  id: 'memory-rebirth',
  name: 'Practice',
  description: 'A white line runs wall to wall through your cursor and sweeps round the arena. Click to strike a thick white beam where it is: 24 damage. Every strike adds 4 damage to every strike after it, for the rest of the match. Fires on its own after 3s.',
  displayKey: 'R',
  cooldown: 15000,
  cast(ctx: CastContext) { ctx.memoryRebirth(ctx.targetX, ctx.targetY); },
};

const repression: Ability = {
  id: 'memory-repression',
  name: 'Burning Memory',
  description: 'Press F, then click and drag over the area to film. Everything in it is recorded for 5s, then plays back as static copies. Enemy copies walk their steps and cast their real abilities again, aimed at your cursor. Your copy repeats your moves, except R. Summons in the frame become static glitches that throw static shots at your enemies.',
  displayKey: 'F',
  cooldown: 15000,
  cast(ctx: CastContext) { ctx.memoryRepression(ctx.targetX, ctx.targetY); },
};

const trauma: Ability = {
  id: 'memory-trauma',
  name: 'Trauma',
  description: 'Pulse with a red aura for 5s. Afterwards, every enemy takes 5% of the damage they took in those 5s, every second, for the rest of the match. Casting it again replaces the old wound with the new one.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 45000,
  cast(ctx: CastContext) { ctx.memoryTrauma(); },
};

export const memoryElement: Element = {
  id: 'memory',
  name: 'Memory',
  color: 0x4a4458,
  emoji: '🎩',
  abilities: [forget, snatch, rebirth, repression, trauma],
};
