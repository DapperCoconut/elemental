import { ElementCodex } from '../AbilityCodex';

/**
 * Copper — a steampunk boiler robot that builds a field of copper pylons and then electrifies,
 * launches, shorts out and finally overloads them.
 *
 * Numbers come from the constants at the top of `kits/CopperKit.ts`. No upgrades, mastery or perks yet.
 */
const copper: ElementCodex = {
  identity:
    'A round copper-boiler robot with a cog on its back and electric eyes. It plants copper pylons anywhere '
    + 'on the field, as many as it likes, and every other ability turns those pylons into weapons: wiring them '
    + 'together, firing them like cannonballs, shorting them out or blowing them all up at once.',

  passives: [
    {
      emoji: '⚙️',
      name: 'Copper Pylons',
      basics:
        'Pylons are real objects with health. They stand in the way of enemy shots and blasts and soak them, and '
        + 'when one is destroyed it bursts in an electric explosion. There is no limit to how many you can have.',
      effects: [
        { tag: 'summon', label: 'Pylon', detail: '40 health; blocks enemy shots and blasts. No maximum count.' },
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
        { tag: 'summon', label: 'Place pylon', detail: 'One pylon with 40 health at the cursor; no maximum.' },
      ],
    },
    'copper-chain': {
      basics:
        'Electricity links all your pylons along the shortest wiring through every one of them. Enemies touching '
        + 'a link take constant damage and are heavily slowed.',
      cast: 'E. Needs at least two pylons to make a link.',
      effects: [
        { tag: 'area', label: 'Wiring', detail: 'One chain through every pylon, shortest total length; lasts 2s.' },
        { tag: 'dot', label: 'Live wire', detail: '4 damage every 0.2s while touching a link (20 per second), for up to 2s.' },
        { tag: 'control', label: 'Heavy slow', detail: '65% slow while touching a link, lasting 0.45s after leaving it.' },
      ],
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
    },
  },
};

export default copper;
