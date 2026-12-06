import { ElementCodex } from '../AbilityCodex';

/**
 * Friction — a street thug on flint ice skates.
 *
 * Verified against `src/elements/friction.ts` and `kits/FrictionKit.ts`; every number is a constant
 * at the top of the kit. No upgrades, mastery or perks yet.
 */
const friction: ElementCodex = {
  identity:
    'A street thug on flint skates who never stops moving. Every stride scores the floor; close the scratch '
    + 'around someone and the ground blows up under them. Slide through them and go again, grind a wall into '
    + 'a corner blast, blur through a figure 8, dance sparks off their face for cooldowns — then crack the '
    + 'arena in half and ride the fault.',

  passives: [
    {
      name: 'Build-up',
      emoji: '⛸️',
      basics:
        'You skate: movement glides and carries. Every step leaves a dark scratch that fades after 7 seconds. '
        + 'When your scratch crosses itself, the area it encloses explodes and keeps burning. Skating builds '
        + 'momentum (the arc under your feet); stopping or taking a hit bleeds it.',
      effects: [
        { tag: 'damage', label: 'Loop blast', detail: '32 damage to enemies inside a closed loop (at least ~60×60px).' },
        { tag: 'dot', label: 'Hot ground', detail: '3 damage every 0.5s to enemies standing in it, for 4.5s. Up to 4 at once.' },
        { tag: 'buff', label: 'Momentum', detail: 'Up to +45% move speed after 5s of skating; empties in 0.9s standing still; −30% per hit taken.' },
      ],
    },
  ],

  abilities: {
    'fric-slide': {
      basics:
        'Dash forward along your aim, leaving a streak of fizzing sparks. Dash through an enemy and you dash '
        + 'again toward your aim as soon as the first one ends.',
      cast: 'Click (hold to keep casting). 1.1s cooldown.',
      effects: [
        { tag: 'movement', label: 'Dash', detail: '230px in 0.19s.' },
        { tag: 'damage', label: 'Contact', detail: '6 damage to each enemy dashed through, and a second dash (once).' },
        { tag: 'damage', label: 'Sparks', detail: '2 damage every 0.25s to enemies on the streak, which lasts 1.1s.' },
      ],
    },
    'fric-grind': {
      basics:
        'Only usable within reach of a wall. Rush to the nearest wall and grind along it toward the corner on '
        + 'your aim\'s side, throwing sparks at anyone close, then burst in a shower of sparks at the corner.',
      cast: 'E, within 140px of a wall. 6s cooldown.',
      effects: [
        { tag: 'damage', label: 'Grind', detail: '3 damage every 0.11s to enemies within 60px.' },
        { tag: 'damage', label: 'Corner burst', detail: '30 damage in 140px; shoves 70px out of the corner.' },
      ],
    },
    'fric-eight': {
      basics:
        'Become a blur and carve a quick figure 8 toward your aim, then end right back where you started. '
        + 'Nothing can hurt you while you blur, and both loops of the 8 blow up when it closes.',
      cast: 'R. 2 charges, 5s each.',
      effects: [
        { tag: 'shield', label: 'Blur', detail: 'Invincible for 0.52s.' },
        { tag: 'damage', label: 'Cut', detail: '10 damage to each enemy the figure 8 passes through (150px long).' },
        { tag: 'damage', label: 'Self-loop', detail: 'Its two loops close as it finishes: each blows and burns like a scratch loop (32 damage inside).' },
      ],
    },
    'fric-dance': {
      basics:
        'Jump into the air spinning and spray a spiral of sparks. Projectiles pass under you while you jump. '
        + 'If any spark hits an enemy, every other cooldown drops. Use the second charge straight after the '
        + 'first and you flip forward instead, spraying a cone of sparks when you land. Off the Final Fault\'s '
        + 'line, the dance launches a giant multicoloured barrage.',
      cast: 'F. 2 charges, 7s each. A second dance within 1.3s is the flip.',
      effects: [
        { tag: 'damage', label: 'Sparks', detail: '22 sparks, 4 damage each.' },
        { tag: 'utility', label: 'Refund', detail: 'A hit takes 1.5s off every other cooldown (once per dance).' },
        { tag: 'shield', label: 'Airborne', detail: 'Projectiles miss you for 0.62s.' },
        { tag: 'damage', label: 'Flip', detail: 'Flip 170px forward; 16 sparks in a cone, 6 damage each.' },
        { tag: 'damage', label: 'Fault barrage', detail: '64 multicoloured sparks in every direction, 5 damage each.' },
      ],
    },
    'fric-fault': {
      basics:
        'A transform fault cracks down the middle of the arena: a black line that sparks and glows redder. '
        + 'After 3 seconds it slips, and every enemy is tossed around in a small area. Skate on the line to '
        + 'go faster; dance off it for a giant barrage.',
      cast: 'Q. Charged ultimate. The line lasts 11s.',
      effects: [
        { tag: 'damage', label: 'Slip', detail: '20 damage to every enemy, plus 1 per toss.' },
        { tag: 'control', label: 'Tossed', detail: 'Thrown about within 46px for 3s, unable to act.' },
        { tag: 'buff', label: 'Ride the fault', detail: '+30% move speed on the line; momentum fills 3× faster.' },
      ],
    },
  },
};

export default friction;
