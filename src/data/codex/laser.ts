import { ElementCodex } from '../AbilityCodex';

/**
 * Laser — a high-skill sniper pulsing with laser energy.
 *
 * Verified against `src/elements/laser.ts` and `kits/LaserKit.ts`; every number is a constant at
 * the top of the kit. No mastery yet.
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
        + 'a bounce inside a laser field and passing through your own tripwire each count. Lasers pierce, and hit '
        + 'a foe again every time a bounce brings them back. Once a laser has reflected it can hit you too, once.',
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
        + 'line shows exactly where it will go, fields and tripwire included.',
      cast: 'Click (hold to keep firing). 1s cooldown.',
      effects: [
        { tag: 'damage', label: 'Laser', detail: '8 straight, 13 / 18 / 25 / 32 after 1 / 2 / 3 / 4+ reflections.' },
        { tag: 'utility', label: 'Aiming line', detail: 'Only you see it. Faint while on cooldown.' },
      ],
      upgrade: {
        basics:
          'Pulsers: four pulsing circles sit on the walls. Bounce a laser off one and it comes away wider and stronger. The aiming line thickens after one.',
        effects: [
          { tag: 'damage', label: 'Charged', detail: '+25% damage per pulser, two at most on one laser (+50%).' },
          { tag: 'utility', label: 'Width', detail: '7px wider on each side per pulser.' },
          { tag: 'utility', label: 'Placement', detail: '4 at a time, each moves every 7s.' },
        ],
      },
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
        { tag: 'damage', label: 'Trap', detail: '+5 reflections. A foe inside is hit on every pass: the strongest in full, the others for 25%.' },
      ],
      upgrade: {
        basics:
          'Disassembly: E again takes the field apart. The pieces fly to you and build a long rectangle pointing at your cursor. Hit a piece in the air and the laser visits all nine, then goes straight at the nearest enemy.',
        effects: [
          { tag: 'utility', label: 'Flight', detail: '0.9s, 9 pieces.' },
          { tag: 'damage', label: 'Chain', detail: '+1 reflection per piece, so it always arrives at ×4. It cannot hit you.' },
          { tag: 'utility', label: 'Rectangle', detail: '300 by 96, starting 36px in front of you. Lasts what the circle had left, at least 3.5s. Same burn, chop and 5 bounces.' },
        ],
      },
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
      upgrade: {
        basics:
          'Hex Trap: if the emitter or its wire runs through your own laser field, the field becomes a large trap and no wire is laid. An enemy who touches it is shut in a hexagon that moves with them.',
        effects: [
          { tag: 'utility', label: 'Trap', detail: '140px across from middle to corner. Armed after 0.3s, lasts 9s, one at a time.' },
          { tag: 'damage', label: 'Collapse', detail: '6 damage and the 4s mark, to everyone touching it.' },
          { tag: 'control', label: 'Hexagon', detail: '3s. Burns for 2 every 0.5s, chops shots, and gives a laser 3 to 4 more reflections.' },
        ],
      },
    },
    'laser-photon': {
      basics: 'Become light for an instant and blink toward the cursor. If the blink meets a wall it bounces off it.',
      cast: 'F. 5s cooldown.',
      effects: [
        { tag: 'movement', label: 'Blink', detail: '460px, up to two wall bounces.' },
      ],
      upgrade: {
        basics:
          'Phase Field: a blink that meets your own laser field stops in it and turns it into a larger phase field. The bonuses last while you stand in it.',
        effects: [
          { tag: 'utility', label: 'Size', detail: '130px instead of 85px, for 5s.' },
          { tag: 'buff', label: 'Speed', detail: '+35%.' },
          { tag: 'shield', label: 'Phase', detail: '40% of hits pass through you.' },
          { tag: 'utility', label: 'Safe', detail: 'Your own lasers cannot hit you. The field still burns and traps like the normal one.' },
        ],
      },
    },
    'laser-splice': {
      basics:
        'A huge railgun appears on your shoulder and fires a giant red laser that slowly sweeps round the arena, '
        + 'shredding every foe it crosses. Right-click reverses the sweep. You keep moving and casting while '
        + 'it fires. The beam stops at the wall, but a laser field still traps it and your tripwire still boosts it.',
      cast: 'Q. Charged ultimate. Lasts 6s; right-click to reverse (at most every 0.4s).',
      effects: [
        { tag: 'damage', label: 'Shred', detail: '5 every 0.125s to each body on the beam (40/s), × reflections, and again at 25% for each extra pass inside a field.' },
        { tag: 'utility', label: 'Sweep', detail: 'About 43° a second.' },
      ],
      upgrade: {
        basics:
          'Target Lock: a cone surrounds the beam. Stay in it too long and you are locked on: missiles follow until you have been out of it for a moment.',
        effects: [
          { tag: 'utility', label: 'Cone', detail: '18° either side of the beam, 640px long.' },
          { tag: 'utility', label: 'Lock', detail: 'After 0.5s inside.' },
          { tag: 'damage', label: 'Missiles', detail: '5 damage, one every 0.42s for each locked enemy.' },
          { tag: 'control', label: 'Drag', detail: 'Each hit pulls them up to 74px toward the beam.' },
        ],
      },
    },
  },
};

export default laser;
