import type { FocusSet } from '../Focuses';

/** Focuses for `goo`, `mute`, `flint`, `laser`, `steel`. Rules and how-to: docs/claude/focuses.md. */
export const slimeToSteel: FocusSet = {
  homeHue: { goo: 116, mute: 356, flint: 22, laser: 351, steel: 72 },
  greyLift: { mute: 0.4, flint: 0.3, laser: 0.3, steel: 0.35 },
  focuses: [
    // ── Slime (id `goo`) ──────────────────────────────────────────────
    {
      id: 'goo-sledge', elementId: 'goo', name: 'Sledge', emoji: '🔨', tint: 0xf08830,
      description: 'Slammy has been told he can stop. He has not stopped.',
      showcase: 'goo-launch',
      gains: [
        'Slammy slams three times where he lands instead of once',
        'Each of those slams reaches 20% wider',
      ],
      costs: [
        'Stocky swallows three shots at most instead of eight',
        'Sticky\'s puddle lasts 2.5 seconds instead of 4.5',
      ],
      stats: {},
    },
    {
      id: 'goo-treatbag', elementId: 'goo', name: 'Treat Bag', emoji: '🍬', tint: 0xf060b8,
      description: 'Everyone gets one. Everyone gets strange.',
      showcase: 'goo-snack',
      gains: [
        'A treat caught by one slime mutates all three of them, each its own way',
        'Slime Snack comes back 30% sooner',
      ],
      costs: [
        'Slimes with no mutation deal 40% less',
        'Slime Shield soaks 45 instead of 70',
      ],
      stats: { cooldowns: { 'goo-snack': 0.7 } },
    },
    {
      id: 'goo-fallguy', elementId: 'goo', name: 'Fall Guy', emoji: '🛡️', tint: 0x3f90f0,
      description: 'There is always another slime.',
      showcase: 'goo-shield',
      gains: [
        'When Slime Shield breaks it bursts, hitting everyone close for 25',
        'The next slime at home becomes a new shield on the spot',
      ],
      costs: [
        'A broken slime is exhausted for 16 seconds instead of 12',
        'A launched Slammy slams for 16 instead of 24',
      ],
      stats: {},
    },

    // ── Silence (id `mute`) ───────────────────────────────────────────
    {
      id: 'mute-backalley', elementId: 'mute', name: 'Back Alley', emoji: '🔪', tint: 0xf08c30,
      description: 'Nobody heard anything. Nobody ever does.',
      showcase: 'mute-technique',
      gains: [
        'Technique draws the knife from 74% farther out, and lunges you onto them',
        'The knife hits for 20 instead of 16',
      ],
      costs: [
        'A plain bullet hits for 5 instead of 8',
        'Sanctuary lasts 5 seconds instead of 8',
      ],
      stats: {},
    },
    {
      id: 'mute-vow', elementId: 'mute', name: 'Vow', emoji: '🤫', tint: 0x9468f4,
      description: 'The quiet goes where you go.',
      showcase: 'mute-sanctuary',
      gains: [
        'Sanctuary\'s circle walks with you instead of staying put',
        'It comes back 25% sooner',
        'Restock dashes at your cursor, and the circle comes with you',
      ],
      costs: [
        'Hollow Point loads three rounds instead of five',
        'Deadly Focus takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'mute-sanctuary': 0.75, 'mute-focus': 1.5 } },
    },
    {
      id: 'mute-silencer', elementId: 'mute', name: 'Silencer', emoji: '🔫', tint: 0x28c4a4,
      description: 'Fill them with holes, then ask one short question.',
      showcase: 'mute-hollow',
      gains: [
        'Every bullet leaves a red slice for the knife to burst, not only Muffle\'s',
        'Hollow Point loads eight rounds instead of five, in 0.8 seconds instead of 1.5',
      ],
      costs: [
        'The knife itself hits for 9 instead of 16',
        'Sanctuary takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'mute-sanctuary': 1.4 } },
    },

    // ── Flint ─────────────────────────────────────────────────────────
    {
      id: 'flint-blur', elementId: 'flint', name: 'Blur', emoji: '👐', tint: 0x3c9cf4,
      description: 'Aim is for people with fewer hands.',
      showcase: 'flint-hands',
      gains: [
        'Flaming Hands lasts 9 seconds instead of 6',
        'Its shards bounce off a wall once and fly their full reach again',
      ],
      costs: [
        'A single Flame Starter shard hits for 5 instead of 8',
        'Thermal Shock costs 40% more to charge',
      ],
      stats: { cooldowns: { 'flint-shock': 1.4 } },
    },
    {
      id: 'flint-backdraft', elementId: 'flint', name: 'Backdraft', emoji: '🥵', tint: 0xe850a8,
      description: 'You are on fire. This is the plan.',
      showcase: 'flint-refine',
      gains: [
        'While you are on fire, your shards and Firestriker hit 60% harder',
        'Enemies who hurt you while you burn get 4 seconds on their own burn instead of 2',
      ],
      costs: [
        'Every strike of Refining Fire sets you on fire, not 15% of them',
        'Flaming Hands takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'flint-hands': 1.4 } },
    },
    {
      id: 'flint-flashpoint', elementId: 'flint', name: 'Flashpoint', emoji: '🌋', tint: 0x48c860,
      description: 'Save it up. Set it off. Save it up again.',
      showcase: 'flint-shock',
      gains: [
        'Thermal Shock leaves the burn alight with half its time left, instead of putting it out',
        'The blade reaches 36% farther',
        'It costs 25% less to charge',
      ],
      costs: [
        'Flaming Hands lasts 4 seconds instead of 6',
        'Firestriker takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'flint-shock': 0.75, 'flint-striker': 1.4 } },
    },

    // ── Laser ─────────────────────────────────────────────────────────
    {
      id: 'laser-trickshot', elementId: 'laser', name: 'Trickshot', emoji: '🎱', tint: 0xf4b428,
      description: 'Never point it at them. That would be too easy.',
      showcase: 'laser-refraction',
      gains: [
        'Refraction bounces off five walls instead of three',
        'A fifth reflection counts too, for 5 times the damage instead of 4',
      ],
      costs: [
        'A Refraction that has not reflected hits for half',
        'Molecular Splicer costs 30% more to charge',
      ],
      stats: { cooldowns: { 'laser-splice': 1.3 } },
    },
    {
      id: 'laser-lattice', elementId: 'laser', name: 'Lattice', emoji: '🕸️', tint: 0x40d078,
      description: 'Every piece of floor is a bad piece of floor.',
      showcase: 'laser-field',
      gains: [
        'Two Laser Fields can stand at once',
        'They burn for 4 a tick instead of 2',
        'Laser Field comes back 40% sooner',
      ],
      costs: [
        'Refraction bounces off two walls instead of three',
        'Tripwire takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'laser-field': 0.6, 'laser-tripwire': 1.4 } },
    },
    {
      id: 'laser-dragnet', elementId: 'laser', name: 'Dragnet', emoji: '🚨', tint: 0x9c60f8,
      description: 'The wire has decided to come to them.',
      showcase: 'laser-tripwire',
      gains: [
        'The tripwire slides along its walls after the nearest enemy, and a Hex Trap creeps after them too',
        'Marked enemies take 60% more from reflected lasers instead of 25%',
      ],
      costs: [
        'Refraction hits for 6 instead of 8 before reflections',
        'Laser Field lasts 3.5 seconds instead of 6',
      ],
      stats: {},
    },

    // ── Steel ─────────────────────────────────────────────────────────
    {
      id: 'steel-percussive', elementId: 'steel', name: 'Percussive', emoji: '🔧', tint: 0xa468f0,
      description: 'Hit it until it works. Then hit it again.',
      showcase: 'steel-wrench',
      gains: [
        'A turret you hit with the wrench fires twice as fast for 5 seconds',
        'It is also repaired by 25',
        'The wrench hits for 16 instead of 11',
      ],
      costs: [
        'A turret you hit slides only half as far',
        'Wrangle takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'steel-wrangle': 1.5 } },
    },
    {
      id: 'steel-derby', elementId: 'steel', name: 'Derby', emoji: '🏎️', tint: 0xf04458,
      description: 'The guns are optional. The engines are not.',
      showcase: 'steel-strapon',
      gains: [
        'Strap-on fits a booster to every turret in reach, not just one',
        'Boosters burn for 8 seconds instead of 5.5',
        'A ramming turret hits for 16 instead of 12',
      ],
      costs: [
        'Turrets take 40% longer between shots',
        'The wrench hits for 7 instead of 11',
      ],
      stats: {},
    },
    {
      id: 'steel-overwatch', elementId: 'steel', name: 'Overwatch', emoji: '🕹️', tint: 0x38a4f4,
      description: 'One thumb, ten guns.',
      showcase: 'steel-wrangle',
      gains: [
        'Wrangle lasts 12 seconds instead of 8',
        'Turrets firing at your crosshair take 30% less time between shots',
      ],
      costs: [
        'Left to themselves, turrets reach 30% less far',
        'Strap-on takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'steel-strapon': 1.5 } },
    },
  ],
};
