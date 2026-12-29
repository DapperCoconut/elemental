import { ElementCodex } from '../AbilityCodex';

/** Plasma — a triangle of lightning that does not care whose side it is on. Numbers are the ones in `kits/PlasmaKit.ts`. */
const plasma: ElementCodex = {
  identity:
    'You never aim Plasma, you only pull it. A triangle of caged lightning drifts about the field and burns whoever it '
    + 'touches, you included. Everything else you do feeds it, throws it or gives it teeth. Hurting yourself is part of the '
    + 'plan: it makes you untouchable for a moment and tougher for good.',

  passives: [
    {
      emoji: '❓',
      name: 'Innate Instability',
      basics:
        'Space does not move you. It turns you into something that is barely an element for 2 seconds, and nothing can hurt you '
        + 'while it lasts. It comes back 7 seconds after you press it. Every 25 damage your own plasma does to you sets it off by '
        + 'itself and leaves you taking 3% less damage for the rest of the fight, up to 40%.',
      effects: [
        { tag: 'buff', label: 'Untouchable', detail: '2 seconds in which nothing at all can hurt you. 7 second cooldown on Space.' },
        { tag: 'buff', label: 'Resistance', detail: '3% less damage taken each time self damage sets it off, up to 40%.' },
        { tag: 'cost', label: 'Your own plasma', detail: 'Your phasers, currents, blades and saws hurt you for 60% of what they do to an enemy.' },
      ],
    },
    {
      emoji: '🌀',
      name: 'Chaos',
      basics: 'Whoever a chaos blade or a saw cuts is in Chaos. 2 seconds later a new blade flies straight up out of the top of them, and it can cut anybody.',
      effects: [],
    },
  ],

  abilities: {
    'plasma-phaser': {
      basics:
        'One phaser is always on the field. Each pulse at your cursor drags it that way, and holding the button sends about six a second. '
        + 'It deals 8 to whoever it touches when it is slow and up to 18 when it is fast, at most twice a second each.',
      cast: 'Click or hold, at the cursor.',
      effects: [],
      upgrade: { basics: 'You have two phasers, and they are red. Within 270px of anybody, enemy or you, they drift that way by themselves.', effects: [] },
    },
    'plasma-current': {
      basics:
        'Two pylons fly forward with lightning between them, up to 460px apart. The lightning deals 2 damage 20 times a second. It stops at a wall '
        + 'or when you press E again, and lasts 12 seconds; you can have two. An enemy who runs into a pylon takes 10 and sets the whole thing off for 10 more. '
        + 'A phaser that crosses it is fed for 7 seconds: your pulses pull it 60% harder, and it strikes the nearest body within 200px for 7 every 0.9 seconds, you included.',
      cast: 'Hold E to widen the gap, release to launch, press E again to stop it.',
      effects: [],
      upgrade: { basics: 'Two of your currents that cross are both stronger: 3 damage a tick and a wider line. A phaser that crosses one is pulled more than twice as hard and strikes for 11 every 0.6 seconds.', effects: [] },
    },
    'plasma-unstable-charge': {
      basics:
        'Each phaser charges for 2 seconds and then dashes at you, dealing 35 to anyone in the way. It fixes its line just before it goes, at the last '
        + 'moment that still leaves you time to walk clear. Keep moving sideways and it misses. 9 second cooldown.',
      cast: 'R. The dashed line shows where it is pointing; when the line turns solid it is fixed.',
      effects: [],
      upgrade: { basics: 'After the dash each phaser charges for 2 more seconds and dashes at you again.', effects: [] },
    },
    'plasma-chaos-blades': {
      basics:
        'Three daggers fly out evenly for 9 damage each. At a wall a dagger turns on the spot for 2 seconds and flies off a new way. After its third turn '
        + 'the next wall shatters it. Anyone cut is put in Chaos. 12 second cooldown.',
      cast: 'F. No aim.',
      effects: [],
      upgrade: { basics: 'A blade that meets one of your phasers gives it a saw for 8 seconds, dealing 4 five times a second to anyone around it and putting them in Chaos. Crossing a Plasma Current makes the saw 70px wide and last 16 seconds.', effects: [] },
    },
    'plasma-pure-chaos': {
      basics:
        'Five volleys over 20 seconds, the first at once. Each phaser fires five homing orbs, or three if you have two phasers. With an enemy within 160px of that phaser '
        + 'they hunt the enemy for 8 each, otherwise they come for you for 5 each. A phaser fed by a Plasma Current fires orbs that hit 60% harder.',
      cast: 'Q.',
      effects: [],
      upgrade: { basics: 'A 1.2 second charge fills your phasers with white energy. They fire 8 volleys in the same 20 seconds and touch for 60% more, and each volley throws them the way they face, bouncing from wall to wall.', effects: [] },
    },
  },

  mastery: {
    'chaos-storm': {
      basics:
        'The safe part of the arena shrinks for 120 seconds, down to a 160px square in the middle. Anybody outside it takes 5 damage a second, you included. It starts at the opening bell.',
      effects: [],
    },
    plasmorb: {
      basics:
        'Each phaser launches an orb at the cursor. It circles the first body it meets for 8 seconds, dealing 2 every half second to them and 4 to anyone else it brushes. '
        + 'Touch it with a phaser and for 3 seconds it burns three times as fast. A phaser fed by a Plasma Current fires an instant laser instead. It can catch you too. 14 second cooldown.',
      cast: 'SHIFT, at the cursor.',
      effects: [],
    },
  },
};

export default plasma;
