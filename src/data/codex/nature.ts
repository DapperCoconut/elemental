import { ElementCodex } from '../AbilityCodex';

/**
 * Nature — a peaceful nature being with a lotus on their head.
 *
 * Verified against `src/elements/nature.ts` and `kits/NatureKit.ts`; every number is a constant at the
 * top of the kit. No upgrades, mastery or perks yet.
 */
const nature: ElementCodex = {
  identity:
    'A peaceful nature being with a large lotus flower on their head. A whole life simulation runs while they fight: '
    + 'grass grows, cows graze and breed, and a wolf hunts the cows.',

  passives: [
    {
      emoji: '🌱',
      name: 'Cycle of Life',
      basics:
        'Grass grows at random round the arena all fight long, and spreads from tuft to tuft until up to 60% of the '
        + 'arena is green. Your thorns, your cows and your Photosynthesis all feed on it. Two Natures share the same grass.',
      effects: [
        { tag: 'resource', label: 'Grass', detail: 'Sprouts at random and spreads. Cows eat it. Coverage is capped at 60%.' },
        { tag: 'utility', label: 'Scalded', detail: 'After Natural Apocalypse no grass grows for 30s.' },
      ],
    },
  ],

  abilities: {
    'nature-thorn': {
      basics:
        'Hold the click to keep thorns growing where your mouse is. Enemies standing on them take light damage over '
        + 'time. Thorns that grow over grass get bigger and hit twice as hard. A thorn that grows under one of your '
        + 'cows pokes it into a stampede: it charges off, bounces round the walls and tramples enemies.',
      cast: 'Click (hold). A thorn every 0.14s. Thorns last 5s, up to 55 at once.',
      effects: [
        { tag: 'damage', label: 'Thorns', detail: '2 every 0.3s while you stand on them (4 over grass).' },
        { tag: 'damage', label: 'Stampede', detail: 'A poked cow charges for 3.5s: 12 and a shove to anyone it tramples.' },
      ],
    },
    'nature-photo': {
      basics:
        'Soak up the sun and heal. The more of the arena is covered in grass, the more you heal. Your cows and wolves heal too.',
      cast: 'E. 9s cooldown.',
      effects: [
        { tag: 'heal', label: 'Sunlight', detail: '6 on bare ground, up to 60 when the grass is at its 60% cap.' },
        { tag: 'heal', label: 'Animals', detail: 'Your animals heal 30% of their health.' },
      ],
    },
    'nature-cows': {
      basics:
        'Summon 2 cows in front of you. They block shots. A while after they arrive they get hungry and go looking for '
        + 'grass. A cow that has eaten its fill finds another full cow and they make a calf, then rest a while before '
        + 'getting hungry again. Cows heal when they eat and starve when there is no grass.',
      cast: 'R. 14s cooldown. Up to 10 cows.',
      effects: [
        { tag: 'summon', label: 'Cow', detail: '80 health. Stops enemy shots.' },
        { tag: 'utility', label: 'Grazing', detail: '4 tufts to get full; each heals the cow 12. Hungry after 4s (9s after mating).' },
        { tag: 'utility', label: 'Starving', detail: 'Hungry for 12s without a bite: 4 damage per second.' },
      ],
    },
    'nature-wolf': {
      basics:
        'Summon an angry red wolf. When it is not hungry it bites the enemy hard, and runs away when its health gets '
        + 'low. When it is hungry (or hurt) it hunts down a cow and eats it, which heals it fully. It starves when '
        + 'there are no cows.',
      cast: 'F. 16s cooldown. Up to 2 wolves.',
      effects: [
        { tag: 'summon', label: 'Wolf', detail: '120 health. Stops enemy shots.' },
        { tag: 'damage', label: 'Bite', detail: '16 every 0.9s.' },
        { tag: 'utility', label: 'Hunger', detail: 'Hungry 14s after it arrives and 16s after each meal. Runs below 35% health.' },
      ],
    },
    'nature-apocalypse': {
      basics:
        'Unleash a barrage of natural disasters for 7 seconds. Lightning strikes all over, earthquake lines crack open '
        + 'under your foes, and a volcano rises at the top of the arena, pouring lava and throwing magma chunks. It '
        + 'kills all of your thorns and every blade of grass, and no grass grows for 30 seconds.',
      cast: 'Q. Charged ultimate.',
      effects: [
        { tag: 'damage', label: 'Lightning', detail: '16 per strike, a strike every 0.38s, each marked before it lands.' },
        { tag: 'damage', label: 'Quake lines', detail: '3 every 0.25s to anyone standing on one. Three lines, 5s each.' },
        { tag: 'damage', label: 'Volcano', detail: 'Magma chunks: 22 each, leaving a lava puddle. Lava: 5 every 0.25s.' },
      ],
    },
  },
};

export default nature;
