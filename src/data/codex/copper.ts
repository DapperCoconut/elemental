import { ElementCodex } from '../AbilityCodex';

/**
 * Copper — a steampunk boiler robot that builds a field of copper pylons and then electrifies,
 * launches, shorts out and finally overloads them.
 *
 * Numbers come from the constants at the top of `kits/CopperKit.ts`. Upgrades and mastery 2026-12-31.
 */
const copper: ElementCodex = {
  identity:
    'A round copper-boiler robot with a cog on its back and electric eyes. It plants copper pylons anywhere '
    + 'on the field, up to six at once, and every other ability turns those pylons into weapons: wiring them '
    + 'together, firing them like cannonballs, shorting them out or blowing them all up at once.',

  passives: [
    {
      emoji: '⚙️',
      name: 'Copper Pylons',
      basics:
        'Pylons are real objects with health. They hurt whoever they land on, stand in the way of enemy shots and blasts and soak them, and '
        + 'when one is destroyed it bursts in an electric explosion. You can have 6; placing another quietly takes down your oldest.',
      effects: [
        { tag: 'summon', label: 'Pylon', detail: '40 health; blocks enemy shots and blasts. 6 at once.' },
        { tag: 'damage', label: 'Landing', detail: '8 damage to an enemy it comes down on.' },
        { tag: 'damage', label: 'Death blast', detail: '10 damage in a 75px electric explosion where a pylon is destroyed. It also hits enemy pylons and turrets.' },
      ],
    },
  ],

  abilities: {
    'copper-pylon': {
      basics:
        'Plant a copper pylon at your mouse. Build a wall to hide behind, a ring to trap them in, or a line to '
        + 'wire up with Chain.',
      cast: 'Click, placed at the cursor.',
      effects: [
        { tag: 'summon', label: 'Place pylon', detail: 'One pylon with 40 health at the cursor; 6 at once, the oldest makes room.' },
        { tag: 'damage', label: 'Landing', detail: '8 damage to an enemy under it.' },
      ],
      upgrade: {
        basics:
          'Pylon Mk2: a better machine that mends itself, and gives off a small lightning storm whenever Chain runs through it.',
        effects: [
          { tag: 'heal', label: 'Self-repair', detail: '2.5 health a second, always.' },
          { tag: 'dot', label: 'Storm', detail: '2 damage every 0.4s within 62px of a wired pylon. Storms do not stack.' },
        ],
      },
    },
    'copper-chain': {
      basics:
        'Electricity links all your pylons along the shortest wiring through every one of them. Enemies touching '
        + 'a link take constant damage and are heavily slowed.',
      cast: 'E. Needs at least two pylons to make a link.',
      effects: [
        { tag: 'area', label: 'Wiring', detail: 'One chain through every pylon, shortest total length; lasts 3s.' },
        { tag: 'dot', label: 'Live wire', detail: '4 damage every 0.2s while touching a link (20 per second), for up to 3s.' },
        { tag: 'control', label: 'Heavy slow', detail: '65% slow while touching a link, lasting 0.45s after leaving it.' },
      ],
      upgrade: {
        basics:
          'Cross-chain: besides the shortest wiring, pylons are wired in the order you placed them. Place them in a zigzag or a star and the chains cross.',
        effects: [
          { tag: 'damage', label: 'Crossed chain', detail: '7 damage every 0.2s instead of 4, and twice as wide.' },
          { tag: 'utility', label: 'Lasts longer', detail: 'Crossed chains stay on for 1.5s after the rest go out.' },
        ],
      },
    },
    'copper-emp': {
      basics:
        'A wave of lightning from your hand. Any pylon it hits is charged and launched forward; a charged pylon '
        + 'hurts enemies it runs into and charges and launches any pylon it hits in turn. If the wave hits the '
        + 'enemy, it stuns them and arcs to your nearest pylon, firing it at them.',
      cast: 'R, aimed at the cursor.',
      effects: [
        { tag: 'damage', label: 'Pulse hit', detail: '10 damage and a 0.9s stun on the first enemy it touches. The wave reaches 560px.' },
        { tag: 'control', label: 'Pylon launch', detail: 'Pylons hit are charged and fired in the direction they were struck.' },
        { tag: 'damage', label: 'Charged pylon', detail: '12 damage to each enemy it runs into, once per launch. Any pylon it hits flies off at 430px/s or more and is charged too.' },
        { tag: 'utility', label: 'Arc', detail: 'On an enemy hit, your 1 nearest pylon is fired straight at them.' },
      ],
      upgrade: {
        basics:
          'Electromagnet: the pylons in the way of the wave slide to spots spread evenly round the enemy it points at, or in front of you, so that the wires between them run through the middle.',
        effects: [
          { tag: 'utility', label: 'Spread', detail: 'Up to 130px apart, staggered near and far.' },
          { tag: 'dot', label: 'Tether', detail: 'While a pylon is moving, lightning runs from you to it: 4 damage every 0.2s and the 65% slow.' },
        ],
      },
    },
    'copper-short': {
      basics:
        'Every pylon discharges an electric blast around itself, but each loses a third of its maximum health. '
        + 'Weakened pylons die from it, and explode as they go.',
      cast: 'F.',
      effects: [
        { tag: 'damage', label: 'Discharge', detail: '11 damage in an 85px blast around each pylon, all at once. Overlapping blasts stack.' },
        { tag: 'cost', label: 'Burn-out', detail: 'Each pylon loses 1/3 of its max health (13 of 40); 3 shorts kill a fresh one.' },
        { tag: 'damage', label: 'Chain death', detail: 'Pylons this kills set off their 1 death blast each too.' },
      ],
      upgrade: {
        basics:
          'Restart: use it while Chain is on and the Chain starts over.',
        effects: [
          { tag: 'utility', label: 'Again', detail: 'A full 3s from the moment you press F.' },
        ],
      },
    },
    'copper-overload': {
      basics:
        'Lightning strikes every pylon on the field. Each one overloads and explodes in a bigger, stronger version '
        + 'of its death blast, and is destroyed.',
      cast: 'Q. Charged ultimate.',
      effects: [
        { tag: 'damage', label: 'Overload', detail: 'Each pylon explodes for 26 damage in a 140px blast and is destroyed, nearest to you first, 0.08s apart.' },
        { tag: 'area', label: 'Field-wide', detail: 'Hits every one of your pylons, with no range limit. Bolts land 0.38s after the cast.' },
      ],
      upgrade: {
        basics:
          'Super-static: every bolt leaves a lightning field on the floor. Build on top of it.',
        effects: [
          { tag: 'dot', label: 'Field', detail: '3 damage every 0.5s within 72px, for 8s.' },
          { tag: 'buff', label: 'Boosted pylon', detail: 'A pylon in the field deals 75% more damage with everything: chains, rams, blasts and landings.' },
          { tag: 'cost', label: 'Wear', detail: 'It loses 2.5 health every 0.5s.' },
        ],
      },
    },
  },
};

export default copper;
