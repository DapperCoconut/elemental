import { ElementCodex } from '../AbilityCodex';

/**
 * Adrenaline — an all-sports athlete in a football helmet.
 *
 * Numbers come from the constants at the top of `kits/AdrenalineKit.ts`. No upgrades, mastery or perks yet.
 */
const adrenaline: ElementCodex = {
  identity:
    'A football player in a red jersey and a gold helmet who plays every sport at once. He putts golf balls that '
    + 'bounce round the arena, throws touchdown passes to his own wide receivers, swings a baseball bat that knocks '
    + 'shots back on fire, skates the rails for a combo, and finishes with a dunk that cracks the floor.',

  passives: [
    {
      emoji: '🏈',
      name: 'Protected',
      basics:
        'Your helmet takes projectiles for you. After the third, it breaks and falls off your head, and the next '
        + 'shots hit you as normal. A new helmet arrives 15 seconds later.',
      effects: [
        { tag: 'shield', label: 'Helmet', detail: 'Blocks 3 projectiles completely.' },
        { tag: 'utility', label: 'Respawn', detail: '15s after it falls off (or after a Sk8r ram knocks it off).' },
      ],
    },
    {
      emoji: '⚡',
      name: 'Sprint',
      basics:
        'Hold Shift to sprint. Sprinting drains the stamina bar under your health bar, and every dodge takes a chunk '
        + 'out of it. Run it dry and it has to refill slowly, all the way, before you can sprint again.',
      effects: [
        { tag: 'movement', label: 'Sprint', detail: '+55% move speed while Shift is held.' },
        { tag: 'resource', label: 'Stamina', detail: '100. Sprinting drains 30/s, a dodge costs 25. Refills 20/s (11/s when run dry) after 0.7s.' },
      ],
    },
  ],

  abilities: {
    'adr-putt': {
      basics:
        'Stand still and hold the click: a golf ball appears on the ground in front of you, and the longer you hold, '
        + 'the harder the swing. Release to putt it at the cursor. The ball bounces round the arena until it runs out '
        + 'of momentum, then rests there for a while. It shows its score like a golf hole: it starts on an eagle, and '
        + 'every wall it bounces off costs a stroke and lowers its damage. Right-click places a spring (up to 3, they '
        + 'never fade): a ball that rolls over one gets a big boost of momentum, and so do you if you run over it.',
      cast: 'Hold the click while standing still, release to putt. 0.65s cooldown. Right-click: spring.',
      effects: [
        { tag: 'damage', label: 'Golf ball', detail: '3–14 by speed (more for balls going faster still), on every hit.' },
        { tag: 'debuff', label: 'Par', detail: 'Eagle ×1.25 · Birdie ×1.1 · Par ×1 · Bogey ×0.85 · Double ×0.7 · Triple ×0.6 · worse ×0.5.' },
        { tag: 'utility', label: 'Spring', detail: 'Ball: ×1.6 speed (at least +300). You: +60% move speed for 1.4s.' },
      ],
    },
    'adr-touchdown': {
      basics:
        'Cock a football behind your shoulder while the routes of three wide receivers show on the field, then they '
        + 'run them. Click to throw: the ball flies to where you clicked. A receiver who catches it tucks it under his '
        + 'arm and runs at the nearest enemy, and the ball explodes when he gets there. The routes are random every time.',
      cast: 'E, then click to throw while the receivers run. 9s cooldown.',
      effects: [
        { tag: 'damage', label: 'Touchdown', detail: '24 in a 72px blast where the receiver reaches an enemy (or after 3.5s).' },
        { tag: 'damage', label: 'Bad throw', detail: '6 if the ball hits an enemy straight on. Missed throws fizzle.' },
      ],
    },
    'adr-batter': {
      basics:
        'Hold R to charge a baseball bat that grows as it charges (you can walk, slowly), release to swing it at the '
        + 'cursor. It hits hard and knocks enemies back. Any golf ball in the swing is driven along your aim with much '
        + 'more momentum, and any projectile in the swing flies back the way you aimed, harder the longer you charged. '
        + 'At full charge balls and shots it hits catch fire: they leave a trail of fire and set whoever they hit burning.',
      cast: 'Hold R, release to swing (full charge 1.4s). 6s cooldown.',
      effects: [
        { tag: 'damage', label: 'Swing', detail: '8–28 by charge, reach 46–92px.' },
        { tag: 'control', label: 'Knockback', detail: 'Up to 170px.' },
        { tag: 'utility', label: 'Drive', detail: 'Golf balls leave at 800–1700 px/s.' },
        { tag: 'shield', label: 'Reflect', detail: 'Shots come back with ×1–×2 damage.' },
        { tag: 'dot', label: 'On fire', detail: 'Full charge: burning on hit, and a fire trail that burns.' },
      ],
    },
    'adr-sk8r': {
      basics:
        'Hop on a skateboard. You move by dragging the mouse: each drag up, down, left or right pushes the board that '
        + 'way and adds to your combo, and drag combos land tricks for more (an Ollie is down-up, a Kickflip left-right, '
        + 'a 360 Flip down-right-up...). Metal rails rise by the arena walls: roll along one to grind it. Skating '
        + 'around builds the combo over your head too. Recast to ram the enemy: the bigger the combo, the harder the '
        + 'hit, but you come off the board and your helmet falls off.',
      cast: 'F, then drag to skate. F again rams. Up to 10s. 11s cooldown.',
      effects: [
        { tag: 'movement', label: 'Board', detail: 'Pushes of 170 px/s, up to 480 px/s, a long glide. Rails: at least 380 px/s.' },
        { tag: 'resource', label: 'Combo', detail: '+1 per drag, +2–5 per trick, +1 per 160px skated, +1 every 0.25s on a rail.' },
        { tag: 'damage', label: 'Ram', detail: '6 + 1.6 per combo point (up to 70), and a shove.' },
        { tag: 'cost', label: 'Wipeout', detail: 'The ram knocks your helmet off.' },
      ],
    },
    'adr-dunk': {
      basics:
        'Start dribbling a basketball. The dribble gets faster and faster, and so do you. Recast to leap at the cursor '
        + 'and dunk the ball into the floor, hitting everything round you and cracking the earth. The faster you are '
        + 'moving when you leap, the harder the dunk and the bigger its area. The cracked ground slows enemies on it.',
      cast: 'Q (ultimate, charged by damage), then Q again to dunk. Dunks by itself after 9s.',
      effects: [
        { tag: 'movement', label: 'Dribble', detail: 'Up to +55% move speed as the dribble speeds up.' },
        { tag: 'damage', label: 'Dunk', detail: '22–55 in an 80–155px radius, by how fast you were moving.' },
        { tag: 'control', label: 'Cracked earth', detail: '70% move speed for enemies on it. Lasts 6s.' },
      ],
    },
  },
};

export default adrenaline;
