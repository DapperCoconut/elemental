import { Element } from './Element';

// Subterfuge — the red/black money element. Once shipped under the name Quantum and the
// id 'quantum'; both were handed over when the real Quantum element arrived, so this is
// now 'subterfuge' end to end (old saves are migrated in PlayerData).
export const subterfugeElement: Element = {
  id: 'subterfuge',
  name: 'Subterfuge',
  color: 0xcc2233,
  emoji: '🕴️',
  abilities: [
    {
      id: 'sub-cutter',
      name: 'Molecular Cutter',
      description: 'Click: hurl a fast dagger that flies until it sticks in a wall, cutting everyone on the way (8 dmg). Up to 3 can be out; the next click recalls them all — a dagger that hits on the way back deals 18. There is a beat between throws, and a longer one after a recall.',
      displayKey: 'Click',
      cooldown: 0,
      cast(ctx) { ctx.subterfugeCutter(ctx.targetX, ctx.targetY); },
    },
    {
      id: 'sub-spray',
      name: 'Spray',
      description: 'Hold to pull out a Tommy gun and fire fast bullets in a 15° cone (2 dmg each). They fly until they hit something. Holds up to 50 bullets; every 10 damage you deal earns 3 more. Press with 0 bullets to buy a 25-round reload for 1 money.',
      displayKey: 'E',
      cooldown: 1000,
      cast(ctx) { ctx.subterfugeSpray(ctx.targetX, ctx.targetY); },
    },
    {
      id: 'sub-recruit',
      name: 'Recruit',
      description: 'Spend 1 money to hire a Thug who stands where you hired him and sprays the enemy with a Tommy gun (1 dmg bullets, 25-round drum, 5s reload). His loyalty bar drains over 40s — projectile hits cost it 2s each. Up to 3 recruits at a time.',
      displayKey: 'R',
      cooldown: 1000,
      cast(ctx) { ctx.subterfugeRecruit(ctx.targetX, ctx.targetY); },
    },
    {
      id: 'sub-bribe',
      name: 'Bribe',
      description: 'Spend 1 money to bribe whatever your cursor is over. Enemy: deals 25% less damage for 8s (censored for the duration). Recruit: loyalty refilled to 120%. No target: bribes whoever is closest.',
      displayKey: 'F',
      cooldown: 1000,
      cast(ctx) { ctx.subterfugeBribe(ctx.targetX, ctx.targetY); },
    },
    {
      id: 'sub-heist',
      name: 'Heist',
      description: 'A bank safe with 150 health drops in at the top of the screen, and your recruits shoot it before anyone else. Break it and it throws out 2 bundles of cash every 2s, three times. Walk over a bundle to pick up 1 money. They stay on the floor until you do.',
      displayKey: 'Q',
      isUltimate: true,
      cooldown: 40000,
      cast(ctx) { ctx.subterfugeHeist(ctx.targetX, ctx.targetY); },
    },
  ],
};
