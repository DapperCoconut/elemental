import { Element } from './Element';

export const echoElement: Element = {
  id: 'echo',
  name: 'Echo',
  color: 0xccccff,
  emoji: '🦇',
  abilities: [
    {
      id: 'echo-shot',
      name: 'Echolocation',
      description: 'Shout a wide shockwave that bounces off walls up to 5 times. Whoever it hits shows through the dark for 2s. Hold right click on an enemy to lash them with sonic whips.',
      displayKey: 'Click',
      cooldown: 2000,
      cast(ctx) { ctx.echoEcholocation(ctx.targetX, ctx.targetY); },
    },
    {
      id: 'echo-guess',
      name: 'Guess',
      description: 'Guess where they are. Right on them deals 30 and shows them, close by deals 15, and a miss slows you.',
      displayKey: 'E',
      cooldown: 5000,
      cast(ctx) { ctx.echoGuess(ctx.targetX, ctx.targetY); },
    },
    {
      id: 'echo-lantern',
      name: 'Lantern',
      description: 'See further, until 3 hits break the glass. Or aim at an enemy to summon an Echo of them that fights with their own attacks.',
      displayKey: 'R',
      cooldown: 10000,
      cast(ctx) { ctx.echoLantern(ctx.targetX, ctx.targetY); },
    },
    {
      id: 'echo-bat',
      name: 'Bat Form',
      description: 'Half the size, twice the speed: hold right click to rake with your claws, F again to change back. Or aim at an enemy to latch on and drink 10 a second.',
      displayKey: 'F',
      cooldown: 15000,
      cast(ctx) { ctx.echoBatForm(ctx.targetX, ctx.targetY); },
    },
    {
      id: 'echo-eclipse',
      name: 'Total Eclipse',
      description: 'Light up the whole arena for 4s and blind your enemies with it. Or aim at an enemy for 8 detonating lines. Echo Blooms flourish either way.',
      displayKey: 'Q',
      isUltimate: true,
      cooldown: 40000,
      cast(ctx) { ctx.echoEclipse(ctx.targetX, ctx.targetY); },
    },
  ],
};
