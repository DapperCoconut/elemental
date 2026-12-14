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
    + 'into your laser field and across your tripwire, and mind where the beam comes back: it can hit you.',

  passives: [
    {
      name: 'Reflection',
      emoji: '🔴',
      basics:
        'Every laser hits harder for each reflection it has made before it reaches someone: a wall bounce, '
        + 'a bounce inside a laser field and passing through your own tripwire each count. Lasers pierce, hit each body once, and '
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
    'laser-field': {
      basics:
        'Create a circle made of lasers at your cursor. Foes inside take slight damage over time. Any shot '
        + 'that crosses it, from either side, is chopped into 6 pieces fanned out along its path that share '
        + 'its damage. A laser that enters it bounces round inside 5 times, then leaves.',
      cast: 'E. 7s cooldown. One at a time (a new one replaces it); lasts 6s.',
      effects: [
        { tag: 'damage', label: 'Burn', detail: '2 damage every 0.5s to foes inside.' },
        { tag: 'utility', label: 'Chop', detail: 'A shot becomes 6, each with a sixth of its damage (at least 1).' },
        { tag: 'damage', label: 'Trap', detail: '+5 reflections. A body inside is hit once, at the most reflections the laser reached.' },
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
        'A huge railgun appears on your back and fires a giant red laser that slowly sweeps round the arena, '
        + 'shredding every foe it crosses. Right-click reverses the sweep. You keep moving and casting while '
        + 'it fires. The beam stops at the wall, but a laser field still traps it and your tripwire still boosts it.',
      cast: 'Q. Charged ultimate. Lasts 6s; right-click to reverse (at most every 0.4s).',
      effects: [
        { tag: 'damage', label: 'Shred', detail: '4 every 0.125s to each body on the beam (32/s), × reflections.' },
        { tag: 'utility', label: 'Sweep', detail: 'About 43° a second.' },
      ],
    },
  },
};

export default laser;
