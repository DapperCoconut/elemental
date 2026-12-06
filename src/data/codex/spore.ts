import { ElementCodex } from '../AbilityCodex';

/**
 * Spore — a living mushroom warrior, the sporefield over the arena, and the spore drone hiding in it.
 *
 * Verified against `src/elements/spore.ts` and `kits/SporeKit.ts`; every number is a constant at the top
 * of the kit. No upgrades, mastery or perks yet.
 */
const spore: ElementCodex = {
  identity:
    'A living mushroom warrior under a great spotted cap. A field of mushrooms covers the arena, and somewhere in '
    + 'it a little spider-legged spore drone is hiding. Find it, or it keeps him alive.',

  passives: [
    {
      emoji: '🍄',
      name: 'Sporefield',
      basics:
        'A very dense field of mushrooms covers the whole arena, about half as tall as a fighter. It is the same field '
        + 'every fight, so it pays to learn it.',
      effects: [
        { tag: 'utility', label: 'Field', detail: 'One mushroom every 11 px across the arena, up to about 22 px tall.' },
      ],
    },
    {
      emoji: '🕷️',
      name: 'Spore Drone',
      basics:
        'A small mushroom with spider legs is your spore drone. Right-click and drag to walk it. When it stops, it turns '
        + 'into a random mushroom of the field and plants itself to hide. Enemy shots, blasts and feet hurt it. Every few '
        + 'seconds the real drone breathes: its cap swells, very slightly.',
      effects: [
        { tag: 'summon', label: 'Drone', detail: '50 HP. Walks 170 px/s and plants after standing still for 0.32s.' },
        { tag: 'damage', label: 'Stamped', detail: 'An enemy standing on it deals it 30 a second.' },
        { tag: 'utility', label: 'Respawn', detail: 'A new drone walks out 12s after one dies.' },
      ],
    },
  ],

  abilities: {
    'spore-burst': {
      basics:
        'Blast a line of spores forward. It is instant: the trail of purple spores appears at once, and an enemy on the '
        + 'line is hit straight away and left in a bigger cloud. A hit enemy is Shroomed: purple fog covers the field '
        + 'for them, and everyone sees their crazy hypno eyes.',
      cast: 'Click (hold to keep firing). 0.62s between bursts.',
      effects: [
        { tag: 'damage', label: 'Burst', detail: '9 on a hit, up to 560 away.' },
        { tag: 'debuff', label: 'Shroomed', detail: '2.5s on a hit; the 46-wide cloud keeps it up for 0.9s while they stand in it (2.2s).' },
      ],
    },
    'spore-shell': {
      basics:
        'Your drone splits off 3 decoy drones. All four scuttle off in different directions at once and plant themselves '
        + 'in the field. You can still steer the real one while they run. A decoy that is hit pops into a puff of '
        + 'spores that Shrooms whoever popped it. Only the real drone breathes.',
      cast: 'E. 10s cooldown. Needs a living drone. Right-click drag steers the real drone.',
      effects: [
        { tag: 'summon', label: 'Decoys', detail: '3 decoys with 1 HP each, for 15s; they scatter 150 to 260 away.' },
        { tag: 'debuff', label: 'Pop', detail: 'Shroomed for 3s.' },
      ],
    },
    'spore-mine': {
      basics:
        'Without any animation, plant a tiny spore mine under your feet, short enough to vanish in the field. An enemy '
        + 'who steps on it sets off a cloud of spores that hurts and Shrooms everyone near.',
      cast: 'R. 6.5s cooldown. Up to 3 mines; arms after 0.5s.',
      effects: [
        { tag: 'damage', label: 'Blast', detail: '16 to every enemy within 80.' },
        { tag: 'debuff', label: 'Shroomed', detail: '3s, and the cloud keeps it up for 2.2s.' },
      ],
    },
    'spore-decompose': {
      basics:
        'A green aura rises from you and threads of mycelium reach out to your drone, and to every decoy too. You heal '
        + 'for as long as the drone lives. When the enemy kills it, the healing ends.',
      cast: 'F. 14s cooldown. Needs a living drone.',
      effects: [
        { tag: 'heal', label: 'Heal', detail: '5 a second until the drone dies.' },
      ],
    },
    'spore-field': {
      basics:
        'You become fully infected and turn into part of the sporefield: you cannot move, attack or be hurt. A thick '
        + 'purple cloud chokes the enemy (it only creeps in at the very edges of their screen), harder the longer it '
        + 'lasts. It only ends when your drone is killed. You can still walk your drone.',
      cast: 'Q. Charged ultimate. Needs a living drone.',
      effects: [
        { tag: 'damage', label: 'Choke', detail: '4 a second, +0.5 a second for every second, up to 12 a second.' },
        { tag: 'buff', label: 'Infected', detail: 'Immune to damage and rooted until the drone dies.' },
      ],
    },
  },
};

export default spore;
