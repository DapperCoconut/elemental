import type { FocusSet } from '../Focuses';

/** Focuses for `astra`, `memory`, `string`, `snow`, `space`. Rules and how-to: docs/claude/focuses.md. */
export const astraToSpace: FocusSet = {
  homeHue: { astra: 252, memory: 255, string: 38, snow: 208, space: 356 },
  greyLift: { astra: 0.3, memory: 0.4, string: 0.4, snow: 0.4, space: 0.3 },
  focuses: [
    // ── Astra ────────────────────────────────────────────────────────
    {
      id: 'astra-annihilation', elementId: 'astra', name: 'Annihilation', emoji: '⚛️', tint: 0x40d070,
      description: 'Bring your own matter.',
      showcase: 'astra-antimatter',
      gains: [
        'Anti-Matter also goes off on your own comet lying on the floor, using the comet up',
        'Each annihilation throws off 5 photons instead of 3, and 25 can be out at once instead of 15',
        'Comet comes back 30% sooner',
      ],
      costs: [
        'Supernova gains 0.3 damage per point of mass instead of 0.5',
        'Nuclear Fusion takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'astra-comet': 0.7, 'astra-fusion': 1.4 } },
    },
    {
      id: 'astra-red-giant', elementId: 'astra', name: 'Red Giant', emoji: '🔴', tint: 0xf04828,
      description: 'Swell, burst, swell again. You will never collapse.',
      showcase: 'astra-supernova',
      gains: [
        'Supernova can throw 80 mass at once instead of 45',
        'It comes back 30% sooner',
        'A dust cloud is worth 15 mass instead of 10, and one drifts in every 1.5 seconds instead of 2.2',
      ],
      costs: [
        'Singularity cannot be used at all',
        'Anti-Matter\'s blast deals 12 instead of 18',
      ],
      stats: { cooldowns: { 'astra-supernova': 0.7 } },
    },
    {
      id: 'astra-satellite', elementId: 'astra', name: 'Satellite', emoji: '🛰️', tint: 0xf0b030,
      description: 'Why let go of it? It is doing so well.',
      showcase: 'astra-comet',
      gains: [
        'While you swing a comet it hits everyone it passes for 10, up to twice a second each',
        'It reaches full spin in 1.7 seconds instead of 2.8',
      ],
      costs: [
        'An annihilation throws off 1 photon instead of 3',
        'Nuclear Fusion lasts 2 seconds instead of 3',
      ],
      stats: {},
    },

    // ── Memory ────────────────────────────────────────────────────────
    {
      id: 'memory-paparazzi', elementId: 'memory', name: 'Paparazzi', emoji: '📸', tint: 0xf0d038,
      description: 'One more. One more. Look this way. One more.',
      showcase: 'memory-forget',
      gains: [
        'Flash goes off after 2 seconds instead of 3',
        'It deals 5 more for every stack of static they already carry',
        'Static lasts 8 seconds instead of 5',
      ],
      costs: [
        'A Practice strike adds 2 damage to the next one instead of 4',
        'Memory Snatch takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'memory-snatch': 1.4 } },
    },
    {
      id: 'memory-drill', elementId: 'memory', name: 'Drill', emoji: '✖️', tint: 0x30b8e8,
      description: 'Again. From the top. Harder this time.',
      showcase: 'memory-rebirth',
      gains: [
        'Practice strikes along two crossed lines instead of one',
        'Every strike adds 6 damage to the next one instead of 4',
        'It comes back 30% sooner',
      ],
      costs: [
        'Flash deals 30% less',
        'Burning Memory takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'memory-rebirth': 0.7, 'memory-repression': 1.4 } },
    },
    {
      id: 'memory-final-cut', elementId: 'memory', name: 'Final Cut', emoji: '🎬', tint: 0x50d080,
      description: 'Everyone gets a big finish.',
      showcase: 'memory-repression',
      gains: [
        'A static copy still in frame when its tape ends bursts for 18 damage within 90px',
        'Burning Memory can film an area up to 600px a side instead of 440',
        'It comes back 30% sooner',
      ],
      costs: [
        'Memory Snatch\'s beam deals 12 instead of 20',
        'Practice starts at 16 damage instead of 24',
      ],
      stats: { cooldowns: { 'memory-repression': 0.7 } },
    },

    // ── String ────────────────────────────────────────────────────────
    {
      id: 'string-unravel', elementId: 'string', name: 'Unravel', emoji: '🧶', tint: 0x4090f0,
      description: 'Tie them up tight. Then let one thread go.',
      showcase: 'string-snag',
      gains: [
        'When an enemy snaps a string, every other string tied to them snaps as well, for 12 damage each',
        'Seven strings can be out at once instead of five',
        'They last 18 seconds instead of 12',
      ],
      costs: [
        'Spiders bite for 5 instead of 8',
        'Hexing Strand takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'string-hexing-strand': 1.4 } },
    },
    {
      id: 'string-nursery', elementId: 'string', name: 'Nursery', emoji: '🕷️', tint: 0xf05048,
      description: 'They grow up so fast. They are also very hungry.',
      showcase: 'string-spider-dance',
      gains: [
        'Spider Dance sends out eight spiders instead of five',
        'They dance for 12 seconds instead of 8',
        'A spider whose string goes climbs onto your nearest other one instead of running wild',
      ],
      costs: [
        'A snapped string deals 10 instead of 16',
        'Linen Tomb costs 30% more to charge',
      ],
      stats: { cooldowns: { 'string-linen-tomb': 1.3 } },
    },
    {
      id: 'string-puppeteer', elementId: 'string', name: 'Puppeteer', emoji: '🎭', tint: 0x50c050,
      description: 'Walk them into it. All of it.',
      showcase: 'string-marionette',
      gains: [
        'A puppet snaps any string of yours it is pushed into at once, and takes the hit',
        'Marionette holds them for 7.5 seconds instead of 5',
        'They walk 34% faster when you steer them',
      ],
      costs: [
        'Spider Dance sends out three spiders instead of five',
        'Snapping your Hexing Strand deals 14 instead of 22',
      ],
      stats: {},
    },

    // ── Snow ────────────────────────────────────────────────────────
    {
      id: 'snow-avalanche', elementId: 'snow', name: 'Avalanche', emoji: '🏔️', tint: 0xf08030,
      description: 'It started as a very small snowball.',
      showcase: 'snow-ball',
      gains: [
        'A snowball that rolls over one of your piles swallows it and hits for 8 to 20 more',
        'Snowballs are fully grown in half the distance',
        'A new pile forms every 4 seconds instead of 6.5',
      ],
      costs: [
        'Wet snow thrown with the Shovel deals 40% less',
        'Snowblow takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'snow-blow': 1.4 } },
    },
    {
      id: 'snow-snowplough', elementId: 'snow', name: 'Snowplough', emoji: '🚜', tint: 0x48c868,
      description: 'The road will be clear. The people on it will not.',
      showcase: 'snow-blow',
      gains: [
        'Riding over a pile throws it ahead of you as a cone of wet snow',
        'Snowblow lasts 7.5 seconds instead of 5',
        'It steers 50% tighter',
      ],
      costs: [
        'Snowballs deal 30% less',
        'Only one Snow Machine can stand at a time instead of three',
      ],
      stats: {},
    },
    {
      id: 'snow-deep-freeze', elementId: 'snow', name: 'Deep Freeze', emoji: '🧊', tint: 0xa860f0,
      description: 'Slow is only the first half of stopped.',
      showcase: 'snow-machine',
      gains: [
        'An enemy whose chill fills up freezes solid for 1.5 seconds, then starts again from no chill',
        'The blizzard chills them 50% faster',
        'Snow Machines run for 8 seconds instead of 5',
      ],
      costs: [
        'Frost\'s Bite deals 45 instead of 70',
        'Snowballs deal 25% less',
      ],
      stats: {},
    },

    // ── Space ────────────────────────────────────────────────────────
    {
      id: 'space-rebound', elementId: 'space', name: 'Rebound', emoji: '🪩', tint: 0xf0b830,
      description: 'Every wall is a bumper.',
      showcase: 'space-blitz',
      gains: [
        'Blitz bounces off the wall it hits and goes again, up to twice, erupting each time',
        'With Kugel Blitz, those first two are worth as much as the first dash',
        'It comes back 25% sooner',
      ],
      costs: [
        'An eruption deals up to 40 instead of 70',
        'Reformation costs 30% more to charge',
      ],
      stats: { cooldowns: { 'space-blitz': 0.75, 'space-reform': 1.3 } },
    },
    {
      id: 'space-tesseract', elementId: 'space', name: 'Tesseract', emoji: '🟦', tint: 0x4088f8,
      description: 'There is a square behind that square.',
      showcase: 'space-swap',
      gains: [
        'Teleporting onto the cluster scatters six squares instead of four',
        'Each square bursts for 9 damage within 85px when its time is up',
        'The cluster pulls from 330px instead of 250, and rests for 2.5 seconds instead of 5',
        'Cubical Curse lasts 7 seconds instead of 5, and Shatter drops 14 cubes instead of 9',
      ],
      costs: [
        'Spatial Slice deals 25% less',
        'Blitz takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'space-blitz': 1.4 } },
    },
    {
      id: 'space-vise', elementId: 'space', name: 'Vise', emoji: '🗜️', tint: 0x40c870,
      description: 'The room was this small when you came in. Honest.',
      showcase: 'space-constrict',
      gains: [
        'Constrict\'s seam keeps sliding toward your side, squeezing the room',
        'Anyone pressed against it is cut for 6 every half second',
        'It lasts 7 seconds instead of 5 (14 with World Eater, and both cuts close in)',
      ],
      costs: [
        'Blitz\'s eruption deals up to 45 instead of 70',
        'Spatial Swap takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'space-swap': 1.4 } },
    },
  ],
};
