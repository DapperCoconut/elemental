import { ElementCodex } from '../AbilityCodex';

/**
 * Laser — a high-skill sniper pulsing with laser energy.
 *
 * Verified against `src/elements/laser.ts` and `kits/LaserKit.ts`; every number is a constant at
 * the top of the kit. No upgrades, mastery or perks yet.
 */
const laser: ElementCodex = {
  identity:
    'A gunmetal sniper behind a red visor. Every laser bounces off the arena walls and hits harder '
    + 'with each reflection — so the best shot is rarely the straight one. Bank shots off walls, '
    + 'through prisms and across your tripwire, and mind where the beam comes back: it can hit you.',

  passives: [
    {
      name: 'Reflection',
      emoji: '🔴',
      basics:
        'Every laser hits harder for each reflection it has made before it reaches someone: a wall bounce, '
        + 'a prism and passing through your own tripwire each count. Lasers pierce, hit each body once, and '
        + 'once a laser has reflected it can hit you too.',
      effects: [
        { tag: 'damage', label: 'Scaling', detail: '×1 / ×1.6 / ×2.3 / ×3.1 / ×4.0 for 0–4+ reflections.' },
        { tag: 'cost', label: 'Self-hits', detail: 'A reflected laser that crosses you deals you its full damage.' },
      ],
    },
  ],

  abilities: {
    'laser-refraction': {
      basics:
        'Fire a high-power hitscan laser that pierces enemies and bounces off walls up to 3 times. A dotted '
        + 'line shows exactly where it will go, prisms and tripwire included.',
      cast: 'Click (hold to keep firing). 1s cooldown.',
      effects: [
        { tag: 'damage', label: 'Laser', detail: '8 straight, 13 / 18 / 25 / 32 after 1 / 2 / 3 / 4+ reflections.' },
        { tag: 'utility', label: 'Aiming line', detail: 'Only you see it. Faint while on cooldown.' },
      ],
    },
    'laser-prism': {
      basics:
        'Set down a mechanical prism where you stand, facing your cursor. A laser that hits it leaves the way '
        + 'it faces, and the redirect counts as a reflection. Each prism redirects a laser once.',
      cast: 'E. 5s cooldown. Up to 2 at once (a third replaces the oldest); each lasts 12s.',
      effects: [
        { tag: 'summon', label: 'Redirect', detail: '+1 reflection, out along its facing.' },
      ],
    },
    'laser-tripwire': {
      basics:
        'Fire an emitter onto the wall you aim at. It projects a beam straight across to the opposite wall. '
        + 'Enemies who cross it are hurt and marked; your lasers that pass through it gain a reflection.',
      cast: 'R. 9s cooldown. Lasts 8s; one at a time.',
      effects: [
        { tag: 'damage', label: 'Trip', detail: '6 damage, once a second per enemy.' },
        { tag: 'debuff', label: 'Mark', detail: '4s: reflected lasers hit them for +25%.' },
        { tag: 'utility', label: 'Boost', detail: 'A laser through the beam: +1 reflection (once per laser).' },
      ],
    },
    'laser-photon': {
      basics: 'Become light for an instant and blink toward the cursor. If the blink meets a wall it bounces off it.',
      cast: 'F. 5s cooldown.',
      effects: [
        { tag: 'movement', label: 'Blink', detail: '230px, one wall bounce.' },
      ],
    },
    'laser-splice': {
      basics:
        'Charge for 1 second (slowed), then fire the most devastating laser there is along the aim you had when '
        + 'you pressed it. It deals nothing until it has bounced off a wall once — then a massive amount, more '
        + 'with every reflection. No aiming line, and it can hit you.',
      cast: 'Q. Charged ultimate. 1s charge at 45% speed.',
      effects: [
        { tag: 'damage', label: 'Splice', detail: '0 before the first reflection, then 32 / 46 / 62 / 80.' },
        { tag: 'utility', label: 'Heavy beam', detail: 'Wider than Refraction; up to 4 wall bounces.' },
      ],
    },
  },
};

export default laser;
