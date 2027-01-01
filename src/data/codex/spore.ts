import { ElementCodex } from '../AbilityCodex';

/**
 * Spore — a living mushroom warrior, the sporefield over the arena, and the spore drone hiding in it.
 *
 * Verified against `src/elements/spore.ts` and `kits/SporeKit.ts`; every number is a constant at the top
 * of the kit (the field's layout and sizes are `layField` and `FIELD_LOOKS` in `SporeVisuals.ts`). No mastery yet.
 */
const spore: ElementCodex = {
  identity:
    'A living mushroom warrior under a great spotted cap. Patches of mushrooms stand about the arena, and in one '
    + 'of them a little spider-legged spore drone is hiding. Find it, or it keeps him alive.',

  passives: [
    {
      emoji: '🍄',
      name: 'Sporefield',
      basics:
        'Patches of dim mushrooms stand about the arena with bare ground between them. They block nothing and hurt '
        + 'nobody: they are there to hide your drone and your mines. It is the same field every fight, so it pays to '
        + 'learn it.',
      effects: [
        { tag: 'utility', label: 'Field', detail: '15 patches of up to 17 mushrooms, all of just three kinds, 25 to 42 px tall.' },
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
        { tag: 'utility', label: 'Breathing', detail: 'Once planted, the cap swells 7% for 0.75s, every 3.6s.' },
        { tag: 'utility', label: 'Respawn', detail: 'A new drone walks out 12s after one dies.' },
      ],
      notes: [
        'Shell Game, Decompose and Shroom in a Sporefield cannot be cast without a living drone.',
        'Only you see the pointers over your drone and decoys.',
        'Out in a clearing it is a lone mushroom, and easy to pick out.',
      ],
    },
  ],

  abilities: {
    'spore-burst': {
      basics:
        'Blast a line of spores forward. It is instant: the trail of purple spores appears at once, and an enemy on the '
        + 'line is hit straight away and left in a bigger cloud. A hit enemy is Shroomed: purple fog lies over the patches '
        + 'for them, and everyone sees their crazy hypno eyes.',
      cast: 'Click (hold to keep firing). 0.62s between bursts.',
      effects: [
        { tag: 'damage', label: 'Burst', detail: '9 to the first thing on the line, up to 560 away.' },
        { tag: 'debuff', label: 'Shroomed', detail: '2.5s on a hit; the cloud (46 radius, 2.2s) keeps topping it up to 0.9s while they stand in it.' },
      ],
      notes: [
        'It stops at the first enemy, drone or decoy it meets. Against another Spore it hits their drone for 9 or pops a decoy.',
        'Shroomed does no damage and does not slow: it only hides the field from them.',
      ],
      upgrade: {
        basics:
          'Spore Piercer: a blast that passes through your own hidden drone turns red from end to end, hits harder and heals the drone. The enemy learns the drone is somewhere on that line, not where.',
        effects: [
          { tag: 'damage', label: 'Red blast', detail: '15 on a hit instead of 9.' },
          { tag: 'heal', label: 'Drone', detail: '8 health back for each blast through it, up to its full 50. It must be planted.' },
        ],
      },
    },
    'spore-shell': {
      basics:
        'Your drone splits off 3 decoy drones. All four scuttle off in different directions at once and plant themselves '
        + 'in the field. You can still steer the real one while they run. A decoy that is hit pops into a puff of '
        + 'spores that Shrooms whoever popped it. Only the real drone breathes.',
      cast: 'E. 10s cooldown. Needs a living drone. Right-click drag steers the real drone.',
      effects: [
        { tag: 'summon', label: 'Decoys', detail: '3 decoys with 1 HP each, for 15s; they scatter 150 to 260 away.' },
        { tag: 'utility', label: 'Scatter', detail: 'All four run at 230 px/s instead of 170.' },
        { tag: 'debuff', label: 'Pop', detail: 'Whoever popped it, and every enemy within 34, is Shroomed for 3s.' },
      ],
      notes: ['Casting it again replaces any decoys still out.'],
      upgrade: {
        basics:
          'Switcheroo: press E again while decoys are out and your real drone trades places with a random decoy. The two mushrooms look exactly as they did.',
        effects: [
          { tag: 'utility', label: 'Swap', detail: 'Once per Shell Game, while a decoy still stands. It works during Shroom in a Sporefield.' },
        ],
      },
    },
    'spore-mine': {
      basics:
        'Without any animation, plant a spore mine with a glowing orange cap under your feet. It is plain to see on bare '
        + 'ground, but under a mushroom only a faint glow shows. An enemy '
        + 'who steps on it sets off a cloud of spores that hurts and Shrooms everyone near.',
      cast: 'R. 6.5s cooldown. Up to 3 mines; arms after 0.5s.',
      effects: [
        { tag: 'damage', label: 'Blast', detail: '16 to every enemy within 80.' },
        { tag: 'debuff', label: 'Shroomed', detail: '3s, and the cloud (68 radius, 2.2s) keeps topping it up to 0.9s.' },
      ],
      notes: ['Planting a fourth removes the oldest.'],
      upgrade: {
        basics:
          'Red Herring: right-click and hold one of your mines to creep it toward the cursor. It stays armed, and it can be slid under a mushroom.',
        effects: [
          { tag: 'utility', label: 'Creep', detail: '60 px/s, for as long as you hold. Press within 26 px of the mine.' },
        ],
      },
    },
    'spore-decompose': {
      basics:
        'A green aura rises from you and threads of mycelium reach out to your drone, and to every decoy too. You heal '
        + 'for as long as the drone lives. When the enemy kills it, the healing ends.',
      cast: 'F. 14s cooldown. Needs a living drone.',
      effects: [
        { tag: 'heal', label: 'Heal', detail: '5 a second until the drone dies.' },
      ],
      notes: [
        'It has no time limit, and it goes on through Shroom in a Sporefield if you cast it first.',
        'Decoys do not keep it going: only the real drone counts.',
      ],
      upgrade: {
        basics:
          'Consumption: your drone banks health while it hides. When it dies, walk over its body while hurt to carry it on your back and eat it. Fallen enemies and teammates can be eaten the same way.',
        effects: [
          { tag: 'heal', label: 'Bank', detail: '1 health a second while planted, up to 40. A new drone starts from nothing.' },
          { tag: 'heal', label: 'Drone', detail: 'All it had banked, spread over 10s. Only you can eat it.' },
          { tag: 'heal', label: 'The fallen', detail: 'An enemy gives 15% of their max health, from 10 to 30; a teammate gives 25. Over 10s.' },
          { tag: 'utility', label: 'Bodies', detail: 'They lie for 15s. You carry one at a time.' },
        ],
      },
    },
    'spore-field': {
      basics:
        'You become fully infected and turn into part of the sporefield: you cannot move, attack or be hurt. A thick '
        + 'purple cloud chokes the enemy (it only creeps in at the very edges of their screen), harder the longer it '
        + 'lasts. It only ends when your drone is killed. You can still walk your drone.',
      cast: 'Q. Charged ultimate, 252 points. Needs a living drone.',
      effects: [
        { tag: 'damage', label: 'Choke', detail: '4 a second, +0.5 a second for every second, up to 12 a second after 16s. It reaches every enemy, wherever they are.' },
        { tag: 'buff', label: 'Infected', detail: 'Immune to damage and rooted until the drone dies.' },
      ],
      upgrade: {
        basics:
          'Spore Break: whenever your drone is walking, the smog turns red and chokes harder. A walking drone is in plain sight.',
        effects: [
          { tag: 'damage', label: 'Red smog', detail: '60% more, so 6.4 a second at first and up to 19.2.' },
        ],
      },
    },
  },
};

export default spore;
