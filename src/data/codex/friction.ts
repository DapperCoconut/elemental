import { ElementCodex } from '../AbilityCodex';

/**
 * Friction — a street thug on flint ice skates.
 *
 * Verified against `src/elements/friction.ts` and `kits/FrictionKit.ts`; every number is a constant
 * at the top of the kit. Upgrades and mastery 2026-12-31.
 */
const friction: ElementCodex = {
  identity:
    'A street thug on flint skates who never stops moving. Every stride scores the floor; close the scratch '
    + 'around someone and the ground blows up under them. Slide through them and go again, grind a wall into '
    + 'a corner blast, blur through a figure 8, dance sparks off their face for cooldowns — then crack the '
    + 'arena in half and fill your loops with magma.',

  passives: [
    {
      name: 'Build-up',
      emoji: '⛸️',
      basics:
        'You skate: movement glides and carries. Every step leaves a dark scratch that fades after 12 seconds. '
        + 'When your scratch crosses itself, the area it encloses explodes and keeps burning. Skating builds '
        + 'momentum (the arc under your feet); stopping or taking a hit bleeds it.',
      effects: [
        { tag: 'damage', label: 'Loop blast', detail: '44 damage to enemies inside a closed loop (at least ~60×60px).' },
        { tag: 'dot', label: 'Hot ground', detail: '4 damage every 0.5s to enemies standing in it, for 4.5s. Up to 4 at once.' },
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
      upgrade: {
        basics: 'Suspense: an ability that is ready and left alone fills with suspense. Its card closes up in violet, and a coil winds round your feet. Using it lets everything go at once.',
        effects: [
          { tag: 'utility', label: 'Filling', detail: 'Starts after 0.6s of being ready, full 4s later. Each ability fills on its own; one with charges fills while it has any left.' },
          { tag: 'damage', label: 'Let go', detail: 'Up to +100% damage and +50% speed for that attack. Figure 8 loops and magma loops get up to +50% damage.' },
          { tag: 'buff', label: 'Cooldown', detail: 'The next cooldown (or the next charge) is up to 40% shorter. Final Fault gets up to 40% of its charge back.' },
        ],
      },
    },
    'fric-grind': {
      basics:
        'Only usable within reach of a wall. Rush to the nearest wall and grind along it toward the corner on '
        + 'your aim\'s side, throwing sparks at anyone close, then burst in a shower of sparks at the corner. '
        + 'The Final Fault can be ground like a wall.',
      cast: 'E, within 140px of a wall. 6s cooldown.',
      effects: [
        { tag: 'damage', label: 'Grind', detail: '3 damage every 0.11s to enemies within 60px.' },
        { tag: 'damage', label: 'Corner burst', detail: '30 damage in 140px; shoves 70px out of the corner.' },
      ],
      upgrade: {
        basics: 'Deep Grind: hold E to skate slowly and carve a deep cut that stays for the whole fight. Tap E next to a wall to grind as before.',
        effects: [
          { tag: 'utility', label: 'The cut', detail: '70 to 1100px long, any shape, 2 at most: a third replaces the oldest. You move at 45% speed while cutting.' },
          { tag: 'damage', label: 'Loops', detail: 'Your scratch can close a loop on a cut, as often as you like. A loop using both a cut and the fault is magma.' },
          { tag: 'movement', label: 'Rail', detail: 'Wall Grind rides a cut to the end your aim points to, with the same burst there.' },
        ],
      },
    },
    'fric-eight': {
      basics:
        'Become a blur and carve a fat figure 8 toward your aim, then end right back where you started. '
        + 'Nothing can hurt you while you blur, and both loops of the 8 blow up when it closes.',
      cast: 'R. 2 charges, 5s each.',
      effects: [
        { tag: 'shield', label: 'Blur', detail: 'Invincible for 0.52s.' },
        { tag: 'damage', label: 'Cut', detail: '10 damage to each enemy the figure 8 passes through (about 165px long, 120px wide).' },
        { tag: 'damage', label: 'Self-loop', detail: 'Its two loops close as it finishes: each blows and burns like a scratch loop (44 damage inside).' },
      ],
      upgrade: {
        basics: 'Four-Leaf Clover: one more charge, and a recast crosses the last 8 instead of following your aim.',
        effects: [
          { tag: 'buff', label: 'Charges', detail: '3 instead of 2.' },
          { tag: 'damage', label: 'Clover', detail: 'Press R during an 8, or within 1.2s of one, and the next is turned a quarter: four leaves, four explosions.' },
        ],
      },
    },
    'fric-dance': {
      basics:
        'Jump into the air spinning and spray a spiral of sparks. Projectiles pass under you while you jump. '
        + 'If any spark hits an enemy, every other cooldown drops. Use the second charge straight after the '
        + 'first and you flip forward instead, spraying a cone of sparks when you land.',
      cast: 'F. 2 charges, 7s each. A second dance within 1.3s is the flip.',
      effects: [
        { tag: 'damage', label: 'Sparks', detail: '22 sparks, 4 damage each.' },
        { tag: 'utility', label: 'Refund', detail: 'A hit takes 1.5s off every other cooldown (once per dance).' },
        { tag: 'shield', label: 'Airborne', detail: 'Projectiles miss you for 0.62s.' },
        { tag: 'damage', label: 'Flip', detail: 'Flip 170px forward; 16 sparks in a cone, 6 damage each.' },
      ],
      upgrade: {
        basics: 'Pickpocket: one more charge, and the time your sparks save you comes out of your enemy\'s pocket.',
        effects: [
          { tag: 'buff', label: 'Charges', detail: '3 instead of 2.' },
          { tag: 'debuff', label: 'Steal', detail: 'Each enemy hit (3 a dance) waits 1.5s longer for every ability with a cooldown but their click, even one that was ready. Yours drop 1.5s for each.' },
        ],
      },
    },
    'fric-fault': {
      basics:
        'A giant fault line tears open down the middle of the arena. It is a side for your loops: skate away '
        + 'from it and back, and the ground between is packed with magma and erupts, throwing clods that explode '
        + 'again around it. It is not used up, and you can grind it like a wall.',
      cast: 'Q. Charged ultimate. The line lasts 10s.',
      effects: [
        { tag: 'damage', label: 'Opening', detail: '20 damage to enemies within 46px of the line as it tears.' },
        { tag: 'damage', label: 'Magma loop', detail: '85 damage inside, instead of 44.' },
        { tag: 'damage', label: 'Magma clusters', detail: '7 clods land in and around the loop: 22 damage in 58px each, 3 per enemy at most.' },
        { tag: 'dot', label: 'Magma pool', detail: '8 damage every 0.5s to enemies standing in it, for 6s.' },
        { tag: 'movement', label: 'Rail', detail: 'Wall Grind rides it to the end your aim points to, with the same burst there.' },
      ],
      upgrade: {
        basics: 'Mountain Range: while the fault is open, the arena is a skate park.',
        effects: [
          { tag: 'movement', label: 'Berms', detail: 'Skate onto one along its curve and it carries you round at +40% speed, momentum filling 3x faster. Press another way to drop off. Two ring the middle, one turns each corner.' },
          { tag: 'damage', label: 'Made for magma', detail: 'The middle ring is cut in half by the fault: riding one side from end to end closes a magma loop.' },
          { tag: 'movement', label: 'Side bars', detail: 'Two bars, one up each side, to ride with Wall Grind.' },
        ],
      },
    },
  },

  mastery: {
    'friction-burnout': {
      basics: 'Momentum goes past full, into the red. A fuse runs round the gauge under your feet while you are there.',
      effects: [
        { tag: 'buff', label: 'In the red', detail: 'Up to 30% past full momentum, and speed with it. Loops deal 50% more.' },
        { tag: 'dot', label: 'Burning scratches', detail: 'Scratches laid in the red burn for 4s: 3 damage every 0.5s to enemies on them.' },
        { tag: 'debuff', label: 'Wipe-out', detail: '5s in the red without a loop and all momentum is gone. Closing one drops you to 80% and resets the fuse.' },
      ],
    },
    'fric-tag': {
      basics: 'Spray one of five pieces under you. They stay for the whole fight. Any loop closed round one, a Figure 8\'s included, sets it off.',
      cast: 'C. 10s cooldown.',
      effects: [
        { tag: 'buff', label: 'One piece', detail: '+30% damage, +25% speed, cooldowns 25% shorter for 8s. Hits cost no momentum.' },
        { tag: 'buff', label: 'More pieces', detail: 'Each further one going at once: +10% damage, +5% speed, 5% off cooldowns, up to 5.' },
      ],
    },
  },
};

export default friction;
