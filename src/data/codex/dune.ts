import { ElementCodex } from '../AbilityCodex';

/**
 * Sand (id `dune`; `sand` is Time). A treasure hunter with a dashing scarf and a djinn to sell to.
 *
 * Verified against `src/elements/dune.ts`, `kits/SandKit.ts` and `kits/SandParkour.ts`. Remade 2026-12-31;
 * the old text is in `docs/old-codex/dune.txt`.
 */
const dune: ElementCodex = {
  identity:
    'A treasure hunter in a wide hat and a dashing scarf. Sand raises parkour around the enemy, climbs it for gold, sells the gold '
    + 'to a djinn, and spends what it is paid on smuggled weapons.',

  passives: [
    {
      emoji: '🧣',
      name: 'The Scarf',
      basics:
        'Space jumps. Hold it to go higher. Press it again in the air to dash in the direction you are moving, or toward the cursor if '
        + 'you are standing still. Nothing can hit you during the dash. The scarf loses its colour when the dash is spent, and gets it '
        + 'back when you land or grab a wall.',
      effects: [
        { tag: 'utility', label: 'Jump', detail: 'Up to about 82 high. You can still jump 0.1s after leaving an edge, and a press 0.13s early counts.' },
        { tag: 'utility', label: 'Dash', detail: '1 dash in the air. About 100px in 0.15s, and nothing can hit you during it.' },
      ],
    },
    {
      emoji: '🧗',
      name: 'Climbing',
      basics:
        'Touch a sandstone wall in the air and you hang from it. Jump off it, or you slip and drop after a moment. Falling off your course '
        + 'hurts more the higher you were; dashing just before you hit the floor halves it. A lift of sand under your last platform '
        + 'carries you back up.',
      effects: [
        { tag: 'utility', label: 'Walls', detail: 'You hang for 1.4s. Grabbing one gives your dash back.' },
        { tag: 'cost', label: 'Falls', detail: 'Up to 25 damage from high up, half with a dash before landing. A course that runs out of time drops you for free.' },
      ],
    },
  ],

  abilities: {
    'dune-striker': {
      basics: 'Hold out your flintlock and fire. The shot lands at once. It hits harder from a platform, and harder still while you are in the air.',
      cast: 'Click, or hold. 2s reload.',
      effects: [
        { tag: 'damage', label: 'Shot', detail: '30. On your course or a wall, or jumping from it: +10. In the air: +5. 45 at most.' },
      ],
      upgrade: {
        basics: 'Djinn Strike: right click pours soul sand into the flintlock. The next shot is white and much stronger.',
        effects: [{ tag: 'damage', label: 'White shot', detail: 'Double damage, up to 90. Costs 15 soul sand.' }],
      },
    },
    'dune-adventure': {
      basics:
        'Raise a short parkour course that snakes around the enemy. Some platforms hold gold, which goes in the bag on your back. Use it '
        + 'again while you stand on the course to build it higher: there is more gold up there, and a worse fall.',
      cast: 'E. 7s cooldown.',
      effects: [
        { tag: 'summon', label: 'Course', detail: '5 platforms and a wall, then 4 more each time, up to 7 times. Lasts 20s, and building on it starts the 20s again.' },
        { tag: 'utility', label: 'Gold', detail: 'Each golden platform is worth more the higher it is.' },
      ],
      upgrade: {
        basics: 'Temple Refuge: some platforms stand in a protective bubble.',
        effects: [
          { tag: 'heal', label: 'Inside', detail: '4 health a second.' },
          { tag: 'shield', label: 'Bubble', detail: 'Takes the damage you would have taken, until it shatters. It is stronger the higher it is.' },
        ],
      },
    },
    'dune-sellout': {
      basics: 'The dark eye of the djinn opens around you and takes your gold, one coin at a time. You are paid in white soul sand.',
      cast: 'R. Needs gold. 6s cooldown. The sale takes 1.5s, and you can move and fight during it.',
      effects: [
        { tag: 'resource', label: 'Price', detail: '3 soul sand for each piece of gold. The bar holds 120 and you start with 20. Gold that will not fit stays in the bag.' },
      ],
      upgrade: {
        basics: 'Flying Favor: every piece of gold you sell also gives you a little of a random stat for the rest of the match. You always sell the whole bag.',
        effects: [{ tag: 'buff', label: 'Favour', detail: '0.5% each of damage, speed, reload, armour or cheaper prices. Each stops at 30%.' }],
      },
    },
    'dune-smuggle': {
      basics:
        'Open a wheel of smuggled goods and spend soul sand. The bomb, the whip and the tomb go in your hand, and your next click uses them. '
        + 'The shield goes on at once. Right click puts back what you are holding.',
      cast: 'F, then click an item. Or hold F, point, and let go.',
      effects: [
        { tag: 'damage', label: 'Sand Bomb', detail: '25 soul sand. 34 damage in a 120 radius, and it throws you high into the air if you are within 170.' },
        { tag: 'damage', label: 'Sand Whip', detail: '20 soul sand. 32 damage in a wide arc 235 long.' },
        { tag: 'area', label: 'Sand Tomb', detail: '35 soul sand. 45% slow for 3.2s in a 95 radius, and 8 blasts of 9 damage.' },
        { tag: 'shield', label: 'Sand Shield', detail: '30 soul sand. 50 shield health. Buying another fills it back up.' },
      ],
      upgrade: {
        basics: 'Under the Counter: two more items on the wheel.',
        effects: [
          { tag: 'utility', label: 'Winged Boots', detail: '15 soul sand. Your next fall costs nothing: the boots fly you back to where you fell from.' },
          { tag: 'summon', label: 'Assault Ankh', detail: '55 soul sand. Circles you for the whole match: 3 damage every 1.6s, and shots that touch it deal half. Up to 6.' },
        ],
      },
    },
    'dune-scry': {
      basics:
        'Golden scarabs burst out of you on tentacles of sand and fly to the cursor, which you can move while they are in the air. They '
        + 'explode in gold and emerald. The higher up you are when you cast it, the harder they hit.',
      cast: 'Q. Ultimate.',
      effects: [
        { tag: 'damage', label: 'Scarabs', detail: '12 scarabs, 5 damage each in a 70 radius.' },
        { tag: 'buff', label: 'Height', detail: 'Double damage from 200 up, and 2.5 times from 300 up.' },
      ],
      upgrade: {
        basics: 'Thief\'s Demise: the scarabs curse whoever they hit. The eye of the djinn lurks around them and fires at them every time you jump.',
        effects: [{ tag: 'damage', label: 'Curse', detail: 'Lasts 12s. 3 purple bullets of 2 damage for each jump, at most every 0.9s.' }],
      },
    },
  },

  mastery: {
    'soul-scarf': {
      basics: 'Passive. Your scarf is white, made of soul sand, and has two tails. You can dash twice in the air before you have to touch down.',
      effects: [{ tag: 'utility', label: 'Dashes', detail: '2 in the air instead of 1. Both come back when you land or grab a wall.' }],
    },
    'dune-gauntlet': {
      basics:
        'Raise a hard course of dark temple sandstone that snakes around the sides of the arena. Some of its leaps take both of your dashes. '
        + 'Reach the end and a god favours you: you are rich, and you have phoenix wings for the rest of the match.',
      cast: 'C. The course stands for 50s, and the cooldown is 50s after that. Once you have the wings you cannot cast it again.',
      effects: [
        { tag: 'damage', label: 'Traps', detail: 'Laser spinners and flames deal 6 each time. Sand blocks crumble under you, and some platforms slide.' },
        { tag: 'utility', label: 'Checkpoints', detail: 'The sand lift takes you back to the last one. There is 1 at each end of every long leap.' },
        { tag: 'buff', label: 'Favour', detail: '100 gold.' },
        { tag: 'buff', label: 'Phoenix wings', detail: 'Jumps 18% stronger, 2.5 soul sand a second, falls hurt half as much, and up to 35% less damage taken the higher you are.' },
        { tag: 'damage', label: 'Fiery landings', detail: '10 damage in a 90 radius when you land, at most every 0.5s.' },
      ],
    },
  },
};

export default dune;
