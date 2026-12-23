import { ElementCodex } from '../AbilityCodex';

/**
 * Wax — the swarm (revamped 2026-12-18). Verified against `src/elements/wax.ts`,
 * `kits/WaxKit.ts` and Wax Mastery in `data/Mastery.ts`. Numbers are the kit's own, quoted for a
 * body on the standard 400 health (bee health scales with whatever the body starts on).
 */
const wax: ElementCodex = {
  identity:
    'There is no body. Wax is twenty-five bees, each with its own health and its own hitbox, flying in '
    + 'whatever formation you give them. Anything that touches the swarm is stung. A single shot only '
    + 'ever kills one bee — but a blast hits every bee it covers, so splash damage is what Wax fears.',

  passives: [
    {
      emoji: '🐝',
      name: 'Swarm Mentality',
      basics:
        'You are 25 bees with 25 health each — 625 in all. Your health bar at the top of the screen is '
        + 'a honeycomb of 25 cells, one per bee, with your formation in the readout. Every bee is a hitbox of its own: a shot that reaches a bee costs that bee and '
        + 'nothing more, however hard it hit, while a blast hits every bee inside it. Hits that land on '
        + 'the swarm as a whole (damage over time, a melee swing) go to the bee nearest whoever struck. '
        + 'Heals mend the wounded bees first, then bring dead ones back.',
      effects: [
        { tag: 'resource', label: 'Twenty-five bees', detail: '25 bees × 25 health = 625 health. A bee at 0 falls out of the air.' },
        { tag: 'shield', label: 'One bee per shot', detail: 'A hit can never cost more than the health of the bee it lands on — a 60-damage shot on a 25-health bee costs 25.' },
        { tag: 'cost', label: 'Splash weakness', detail: 'A blast hits every bee it covers, each for the full amount.' },
        { tag: 'utility', label: 'Nowhere to hit', detail: 'A hit on the swarm itself with no bee within 120px of its centre finds nothing.' },
      ],
    },
    {
      emoji: '🔄',
      name: 'Formation',
      basics:
        'Enemies that touch the swarm are stung: 0.5 per touching bee every quarter second (up to 12 bees '
        + 'at once). Space changes the formation: Cluster (a turning ball), Halo (a spinning ring 100px '
        + 'out with nothing in the middle, stings 30% harder), Lance (a two-wide column out along your '
        + 'aim, 8% faster) and Scatter (loose and wide, 10% slower, stings 20% softer — but a blast '
        + 'catches far fewer bees).',
      effects: [
        { tag: 'damage', label: 'The sting', detail: '0.5 damage per touching bee every 0.25s (2 a second per bee), at most 12 bees on one target.' },
        { tag: 'area', label: 'Cluster', detail: 'Every free bee packed in a ball about 120px across.' },
        { tag: 'damage', label: 'Halo', detail: 'A ring about 100px out, spinning at 2.4 rad/s, stinging ×1.3. Move speed ×0.95.' },
        { tag: 'area', label: 'Lance', detail: 'A column out to about 230px along your aim. Move speed ×1.08.' },
        { tag: 'shield', label: 'Scatter', detail: 'Spread out to about 160px from the centre. Stings ×0.8, move speed ×0.9.' },
      ],
      notes: ['Space is the formation key, so Wax has no dodge.'],
    },
  ],

  abilities: {
    'wax-bee-swarm': {
      basics:
        'Five free bees fly to the cursor (up to 520px away) and hover there for 3 seconds, stinging '
        + 'anything within 46px: 1 damage per bee every quarter second. Then they fly home. They take '
        + 'their hitboxes with them. Needs at least one free bee.',
      cast: 'Click, aimed. 0.65s cooldown.',
      effects: [
        { tag: 'summon', label: 'Five bees', detail: 'The 5 free bees nearest the cursor, flying at 640px/s. Fewer if fewer are free.' },
        { tag: 'damage', label: 'Hover sting', detail: '1 damage per bee every 0.25s to anything within 46px, for 3s once they arrive (20 a second for five).' },
        { tag: 'cost', label: 'Spread thin', detail: 'Sent bees can be shot where they hover.' },
      ],
    },

    'wax-pincher': {
      basics:
        'The swarm opens into a claw — two curved jaws reaching out to the cursor — then snaps shut '
        + 'just past it. Every bee that reaches an enemy while the claw closes smashes them for 5, so a whole '
        + 'swarm closing on someone is 125 damage.',
      cast: 'E, aimed. 7s cooldown.',
      effects: [
        { tag: 'area', label: 'The claw', detail: 'Jaws from beside you out to the cursor (110–240px), opening 0.22s, then snapping shut 40px past it over 0.32s.' },
        { tag: 'damage', label: 'Smash', detail: '5 damage for each bee that touches an enemy during the snap — once per bee per enemy.' },
      ],
    },

    'wax-cluster-comb': {
      basics:
        'A honeycomb at the cursor (up to 420px) with 25 health of its own. Up to 6 bees that touch it '
        + 'climb in and heal 9 a second, all the way to 5 past full. A bee that fills up leaves on a honey '
        + 'rush — 50% more damage and 35% more speed for 9 seconds, with a golden trail — to make room '
        + 'for the next. Healing brews honey. Press R again, let it be broken, or wait 14 seconds, and '
        + 'it bursts in a hexagonal blast. With enough honey the blast throws six smaller combs out in a '
        + 'hexagon, which burst in turn — and with more honey those split again, twice.',
      cast: 'R, aimed. R again to burst it. 15s cooldown.',
      effects: [
        { tag: 'heal', label: 'Healing cells', detail: '6 cells. A bee inside heals 9 a second up to 30 (25 + 5 bonus), out of reach of every attack.' },
        { tag: 'buff', label: 'Honey rush', detail: 'A bee that fills up: ×1.5 damage and ×1.35 speed for 9s.' },
        { tag: 'resource', label: 'Honey', detail: '0.4 honey per health healed and 0.3 a second per bee inside, up to 60.' },
        { tag: 'damage', label: 'Hex blast', detail: 'A hexagon 95px across the corners: 24 damage.' },
        { tag: 'damage', label: 'Splitting', detail: '20 honey: 6 combs fly out and burst for 12 (56px). 40: each of those splits into 6 more for 7 (36px). 60: once more, 4 damage each (24px).' },
        { tag: 'summon', label: 'Breakable', detail: 'The comb has 25 health; enemies that break it set the blast off early.' },
      ],
    },

    'wax-flee': {
      basics:
        'The swarm disbands: every free bee flies to its own spot on the arena wall, spread evenly all '
        + 'the way round. Once they have landed (1.3s at most) they come back one at a time, one every '
        + '0.11s, and each one stings whatever it flies through on the way home for 7.',
      cast: 'F. 13s cooldown.',
      effects: [
        { tag: 'movement', label: 'To the walls', detail: 'Each bee to its own point on the wall at 780px/s.' },
        { tag: 'damage', label: 'The way home', detail: '7 damage to every enemy a returning bee passes through, once per bee per enemy.' },
        { tag: 'shield', label: 'Nothing to hit', detail: 'While the bees are away, the middle of the swarm is empty — hits there find nothing.' },
      ],
    },

    'wax-queen-bee': {
      basics:
        'Every bee flies together into one giant Queen Bee for 10 seconds: a single hitbox that takes '
        + '25% less damage from everything, stinging whatever touches her for 3 every quarter second. '
        + 'Your attacks still work, but they send red guard bees out of her instead — no health, no '
        + 'hitboxes, 60% more damage. When it ends the bees burst back out with whatever health the '
        + 'Queen had, shared evenly.',
      cast: 'Q (ultimate, charged by damage dealt and taken). 10 seconds.',
      effects: [
        { tag: 'shield', label: 'One body', detail: 'One hitbox, taking ×0.75 damage. Blasts can only hit it once.' },
        { tag: 'damage', label: 'Royal sting', detail: '3 damage every 0.25s to anything within 30px of her.' },
        { tag: 'summon', label: 'Guard bees', detail: 'Swarm sends 5, Pincher 18 and Flee 16 red guards: ×1.6 damage, cannot be hit.' },
        { tag: 'cost', label: 'Slower', detail: 'Move speed ×0.85.' },
      ],
    },
  },

  mastery: {
    'wax-honey-shell': {
      basics:
        'You start every match inside a ring of honey comb. The first attack of 30 damage or more to '
        + 'reach the swarm — whichever bee it was aimed at — breaks on the shell instead: all of it, '
        + 'nothing gets through. Anything under 30 goes straight through and leaves the shell standing. '
        + 'Eight seconds after it cracks it sets again, and it keeps doing that for the whole match.',
      cast: 'Passive. Always on while Wax Mastery is enabled and Wax is the element being played.',
      effects: [
        { tag: 'shield', label: 'The shell', detail: 'Blocks one whole attack of 30 or more, measured before your armour. Smaller hits pass through without touching it.' },
        { tag: 'utility', label: 'Re-forms', detail: '8 seconds after it cracks, from the moment of the crack.' },
      ],
      notes: [
        'Piercing and true damage go through the shell, as they go through every block.',
        'A blast of 30 or more that covers the swarm cracks the shell on the first bee it reaches; the rest of the bees still take it.',
      ],
    },
  },
};

export default wax;
