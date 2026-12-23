import { ElementCodex } from '../AbilityCodex';

/**
 * Creation — revamped 2026-12-19: a tinkerer with a hotbar. Scavenge parts, craft them into bombs,
 * weapons and toy robots, gear up in cog armour, and grow a persistent knowledge tree.
 *
 * Verified against `src/elements/creation.ts`, `kits/CreationKit.ts`, `data/CreationTree.ts` and the
 * Automaton perk in `data/Perks.ts`. Numbers are the untreed base; the tree changes many of them.
 */
const creation: ElementCodex = {
  identity:
    'A tinkerer who fights with whatever turns up. Scavenge the floor for gears, saws and wire, '
    + 'craft them into bombs, click weapons and wind-up toy robots, bolt on cog armour that fires its '
    + 'own rocket barrages, and every Eureka banks a point in a knowledge tree that stays learned '
    + 'from match to match.',

  passives: [
    {
      emoji: '🎒',
      name: 'The Hotbar',
      basics:
        'Eight slots at the top of the screen, one item each. Click a slot to pick its item; your next '
        + 'click in the arena uses it instead of firing rockets. Gears, saws, wire and Cog-Hearts are '
        + 'usable on their own; crafted items are better. Anything that would go past eight is lost.',
      effects: [
        { tag: 'utility', label: 'Picking', detail: 'Click a slot, or press its number (1–8), to pick it; do it again to put it back. The next arena click uses it at the cursor.' },
        { tag: 'buff', label: 'Gear', detail: 'For 4.5s your crown gear spins up in blue: +30% movement and charging twice as fast.' },
        { tag: 'damage', label: 'Saw', detail: 'Flies to the cursor and stays on it for 3s, 5 damage every 0.25s to anything it touches, then comes back.' },
        { tag: 'damage', label: 'Wire', detail: '8 erratic sparks at the cursor, 6 damage each.' },
        { tag: 'summon', label: 'Cog-Heart', detail: 'A cog bug buzzes around you for 12s and dives at any enemy within 170px, exploding for 22 in 55px.' },
        { tag: 'utility', label: 'Click weapons', detail: 'The Chainsaw, Zapper and Bomb Launcher replace your click for 12 seconds.' },
      ],
    },
    {
      emoji: '📓',
      name: "Inventor's Journal",
      basics:
        'Every recipe you craft is written down for good. The Journal also holds the knowledge tree: '
        + '45 nodes in five branches off Creativity, bought with the knowledge points Eureka earns. '
        + 'Points and nodes are saved — what you learn stays learned. Open it from the Craft menu, or '
        + 'from the JOURNAL tab on the element panel.',
      effects: [
        { tag: 'resource', label: 'Knowledge points', detail: '1 per Eureka (2 with Deep Thought). Practice fights bank none.' },
        { tag: 'utility', label: 'Branches', detail: 'Charge, Rockets, Exoskeleton, Enhancements and Resourceful. Deeper nodes cost 2–4 points.' },
      ],
      notes: ['Bots carry a tree too, larger the harder they are.'],
    },
  ],

  abilities: {
    'crt-rocket': {
      basics:
        'Hold to fan out up to 5 rockets 30° apart, one more every 0.6 seconds; release and they curve '
        + 'in to meet at the cursor, then fly on past. 8 damage each, and they pierce. With an item '
        + 'picked on the hotbar the next click uses the item instead. 0.5s cooldown.',
      cast: 'Hold Click to charge, release to fire.',
      effects: [
        { tag: 'damage', label: 'Each rocket', detail: '8 damage to everything it passes through.' },
        { tag: 'area', label: 'The fan', detail: '1 rocket, plus 1 every 0.6s held, up to 5, 30° apart. They converge on the cursor.' },
        { tag: 'utility', label: 'Availability', detail: '0.5s cooldown.' },
      ],
      notes: ['The Rockets branch makes them explode, lob down from the sky, circle you, or fire as one huge rocket.'],
    },

    'crt-scavenge': {
      basics:
        'Rummage around for 2 seconds, 35% slower, kicking up dust that hurts every enemy within 85px '
        + 'for 3 every 0.4s. Then you find 2 random items — Gear, Saw or Wire — plus a Cog-Heart if the '
        + 'dust hurt anybody. 7s cooldown.',
      cast: 'E. You can move and fight while you scavenge.',
      effects: [
        { tag: 'damage', label: 'Dust', detail: '3 damage every 0.4s to enemies within 85px.' },
        { tag: 'cost', label: 'Bent double', detail: '35% slower for the 2 seconds.' },
        { tag: 'resource', label: 'The find', detail: '2 random of Gear, Saw, Wire. A Cog-Heart too if the dust hurt an enemy.' },
        { tag: 'utility', label: 'Availability', detail: '7s cooldown.' },
      ],
    },

    'crt-enhance': {
      basics:
        'Bolt on cog armour over 5 seconds, building up to 50 cog health. While you wear it, a rocket '
        + 'pod fires 4 rockets into the air every 3 seconds; they come down around the nearest enemy for '
        + '8 damage in 44px each. When the cog health is gone, so are all the bonuses. 16s cooldown.',
      cast: 'R. Casting again while armoured starts a fresh build.',
      effects: [
        { tag: 'shield', label: 'Cog health', detail: 'Up to 50, built up over 5s. Spent before your health at the full rate of the hit.' },
        { tag: 'damage', label: 'Barrage', detail: '4 rockets every 3s, landing within 75px of the nearest enemy, 8 damage in 44px each.' },
        { tag: 'utility', label: 'Availability', detail: '16s cooldown.' },
      ],
      notes: ['The Enhancements branch adds a forcefield, jet boosters, more and bigger missiles, or orbital lasers.'],
    },

    'crt-craft': {
      basics:
        'Opens the crafting menu over the arena, which keeps running. It lists what your hotbar can '
        + 'make right now and every recipe already in your Journal. Click one to craft it; add a Nexus '
        + 'to double the yield. Each craft has a 0.6s cooldown.',
      cast: 'F to open or close. Click a recipe to craft it.',
      effects: [
        { tag: 'resource', label: 'Recipes', detail: '13 to discover: Cog Bomb, Chainsaw, Zapper, Bomb Launcher, Shrapnel Bomb, Charged Saw, Saw Bot, Tesla Bot, Bomb Bots, Gear Snake, Drill, Shock Bomb, Overclock.' },
        { tag: 'utility', label: 'Nexus', detail: 'A craft with the Nexus added yields 2 items (3 with Prime Nexus).' },
        { tag: 'utility', label: 'Availability', detail: '0.6s cooldown per craft.' },
      ],
    },

    'crt-eureka': {
      basics:
        'An idea strikes: you gain a Nexus on the hotbar and 1 knowledge point for the Journal.',
      cast: 'Q, once the ultimate is charged.',
      effects: [
        { tag: 'resource', label: 'Nexus', detail: 'A purple atom on the hotbar. Add it to a craft for twice the yield.' },
        { tag: 'resource', label: 'Knowledge', detail: '1 knowledge point, saved for good.' },
      ],
    },
  },

  perks: {
    automaton: {
      basics:
        'Every Eureka also winds up 3 automatons. They march at your enemies for 20 seconds, ramming '
        + 'for 12 damage (each automaton at most every 0.5 seconds).',
      effects: [
        { tag: 'summon', label: 'The bots', detail: '3 automatons for 20 seconds.' },
        { tag: 'damage', label: 'Ramming', detail: '12 damage on contact, 0.5s per automaton.' },
      ],
    },
  },
};

export default creation;
