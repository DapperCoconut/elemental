import type { FocusSet } from '../Focuses';

/** Focuses for `corrosion`, `eclipse`, `copper`, `glass`, `atom`. Rules and how-to: docs/claude/focuses.md. */
export const corrosionToAtom: FocusSet = {
  homeHue: { corrosion: 25, eclipse: 38, copper: 28, glass: 176, atom: 200 },
  greyLift: { corrosion: 0.3 },
  focuses: [
    // ── Corrosion ────────────────────────────────────────────────────────
    {
      id: 'corrosion-ballast', elementId: 'corrosion', name: 'Ballast', emoji: '⚓', tint: 0xf04058,
      description: 'The anchor is the weapon. You are just what it is tied to.',
      showcase: 'crs-current',
      gains: [
        'The anchor hits 75% harder',
        'Its chain is half as long again',
        'It keeps nearly all its swing after a hit, instead of losing about half',
      ],
      costs: ['You walk 8% slower', 'Minefield drops 4 mines instead of 8'],
      stats: { speed: 0.92 },
    },
    {
      id: 'corrosion-daisychain', elementId: 'corrosion', name: 'Daisy Chain', emoji: '💣', tint: 0xb8e038,
      description: 'It only takes one.',
      showcase: 'crs-mines',
      gains: [
        'A mine that goes off sets off your other mines near it, one after another, for 12 damage each',
        'Minefield drops 12 mines instead of 8, and 24 can be out at once instead of 16',
      ],
      costs: ['Wild Current deals 5 instead of 9', 'Rust lasts 14 seconds instead of 24'],
      stats: {},
    },
    {
      id: 'corrosion-tetanus', elementId: 'corrosion', name: 'Tetanus', emoji: '🦠', tint: 0x9a68f8,
      description: 'Sooner or later every button they have will hurt.',
      showcase: 'crs-rust',
      gains: [
        'Rust also takes hold of the next ability along the bar',
        'Rust goes off even when its ability is not the one you have selected',
        'It lasts 36 seconds instead of 24, and comes back 30% sooner',
      ],
      costs: [
        'Lockdown stuns for 0.7 seconds instead of 1',
        'Minefield drops 4 mines instead of 8',
        'Mount costs 30% more to charge',
      ],
      stats: { cooldowns: { 'crs-rust': 0.7, 'crs-mount': 1.3 } },
    },

    // ── Eclipse ────────────────────────────────────────────────────────
    {
      id: 'eclipse-syzygy', elementId: 'eclipse', name: 'Syzygy', emoji: '🪐', tint: 0x30d0a0,
      description: 'Line them up. Then line them up again.',
      showcase: 'ecl-strike',
      gains: [
        'A combo leaves behind the mark that set it off, so the next needs three more instead of four',
        'A sun mark takes 3 hits instead of 5',
      ],
      costs: [
        'Sun Strikes deal 2 instead of 3, and Lunar Cleave 14 instead of 18',
        'Penumbra costs 25% more to charge',
      ],
      stats: { cooldowns: { 'ecl-penumbra': 1.25 } },
    },
    {
      id: 'eclipse-masquerade', elementId: 'eclipse', name: 'Masquerade', emoji: '🎭', tint: 0xe850b0,
      description: 'Wear it until it breaks. Make sure they are close when it does.',
      showcase: 'ecl-mask',
      gains: [
        'A mask that breaks or runs out bursts for 24 around you, and marks everyone it hits',
        'Masks hold 40% more',
        'Each mask comes back in 10 seconds instead of 14',
      ],
      costs: ['Barrage takes 40% longer to come back', 'Path of Flame and Moonleap take 30% longer to come back'],
      stats: { cooldowns: { 'ecl-barrage': 1.4, 'ecl-path': 1.3 } },
    },
    {
      id: 'eclipse-twilight', elementId: 'eclipse', name: 'Twilight', emoji: '🌗', tint: 0x7058f8,
      description: 'Neither one nor the other, and never for long.',
      showcase: 'ecl-path',
      gains: [
        'The first hit within 1.5 seconds of a swap deals 16 more, up to once every 1.2 seconds',
        'Swapping in the middle of Path of Flame or Moonleap hits 50% harder',
        'Path of Flame and Moonleap come back 25% sooner',
      ],
      costs: ['Go 3 seconds without swapping and your hits deal 25% less', 'Masks hold 40% less'],
      stats: { cooldowns: { 'ecl-path': 0.75 } },
    },

    // ── Copper ────────────────────────────────────────────────────────
    {
      id: 'copper-grid', elementId: 'copper', name: 'Live Grid', emoji: '🕸️', tint: 0x3a90f8,
      description: 'A fence, then a cage, then the whole floor.',
      showcase: 'copper-chain',
      gains: [
        'Chain wires every pylon to the three nearest it, not in one line through them all',
        'It stays live for 3.5 seconds instead of 2',
      ],
      costs: ['Short Circuit deals 7 instead of 11', 'Electromagnetic Pulse stuns for 0.4 seconds instead of 0.9'],
      stats: {},
    },
    {
      id: 'copper-bankshot', elementId: 'copper', name: 'Bank Shot', emoji: '🪩', tint: 0xf050a8,
      description: 'Bank it off the wall. Then off them.',
      showcase: 'copper-emp',
      gains: [
        'A launched pylon slides twice as far and comes off walls at almost full speed',
        'It rams for 18 instead of 12, and can ram again after each of its first 3 bounces',
      ],
      costs: ['Pylons have 24 health instead of 40', 'Chain slows by 35% instead of 65%'],
      stats: {},
    },
    {
      id: 'copper-overcurrent', elementId: 'copper', name: 'Overcurrent', emoji: '🔌', tint: 0x90dc38,
      description: 'Build it close together. Regret it all at once.',
      showcase: 'copper-short',
      gains: [
        'A pylon that is destroyed bursts for 18 instead of 10',
        'The burst also takes 20 health off your other pylons near it, so they can go up in a chain',
        'Short Circuit comes back 30% sooner',
      ],
      costs: [
        'Short Circuit costs each pylon half its health instead of a third',
        'Place Pylon and Electromagnetic Pulse take 40% longer to come back',
      ],
      stats: { cooldowns: { 'copper-short': 0.7, 'copper-pylon': 1.4, 'copper-emp': 1.4 } },
    },

    // ── Glass ────────────────────────────────────────────────────────
    {
      id: 'glass-splinter', elementId: 'glass', name: 'Splinter', emoji: '🔹', tint: 0xf05088,
      description: 'Miss on purpose. The wall will sort it out.',
      showcase: 'glass-blow',
      gains: [
        'A blown shape breaks into 5 shards instead of 3',
        'Shards fly over 40% further and come off a wall once',
      ],
      costs: ['Forge takes 40% longer to come back', 'Defenestrate\'s throw deals 8 instead of 14'],
      stats: { cooldowns: { 'glass-forge': 1.4 } },
    },
    {
      id: 'glass-kiln', elementId: 'glass', name: 'Kiln', emoji: '🏺', tint: 0xf89030,
      description: 'Go on. Hit the glass.',
      showcase: 'glass-temper',
      gains: [
        'Temper hardens 10 health a second instead of 5',
        'A hit on your tempered health sprays 3 shards',
      ],
      costs: ['A blown shape hits for 8 instead of 12', 'You walk 8% slower'],
      stats: { speed: 0.92 },
    },
    {
      id: 'glass-glazier', elementId: 'glass', name: 'Glazier', emoji: '⚔️', tint: 0x7868f8,
      description: 'Five blades, no plan to bring any of them home.',
      showcase: 'glass-forge',
      gains: [
        'You carry 5 weapons instead of 3, each forged in 1.2 seconds instead of 2',
        'A weapon that shatters adds 2 seconds to Glorious Purpose, up to 16 seconds in all',
      ],
      costs: ['Temper lasts 3 seconds instead of 5', 'Defenestrate takes 40% longer to come back'],
      stats: { cooldowns: { 'glass-defenestrate': 1.4 } },
    },

    // ── Atom ────────────────────────────────────────────────────────
    {
      id: 'atom-quark', elementId: 'atom', name: 'Quark', emoji: '🔬', tint: 0xf04870,
      description: 'Stay small. Stay moving. Stay in their way.',
      showcase: 'atom-click',
      gains: [
        'A Dash Cut that hits is ready again in 0.5 seconds instead of 0.8',
        'Dash Cut goes a third further',
        'Muscle Tear turns 50 health frail instead of 30',
      ],
      costs: ['You grow 40% slower', 'Cut Down\'s chunks deal 3 instead of 6'],
      stats: {},
    },
    {
      id: 'atom-covalent', elementId: 'atom', name: 'Covalent', emoji: '🔗', tint: 0x60d858,
      description: 'It is not a crowd. It is a molecule.',
      showcase: 'atom-r',
      gains: [
        'Each time a bonded atom rams someone you gain 2 electrons, and more electrons hold more bonds',
        'Bond comes back in 3.6 seconds instead of 6',
        'A bonded atom blows up for 24 instead of 16',
      ],
      costs: ['Slam deals 13 instead of 20', 'The slash that ends Dash Cut deals 8 instead of 12'],
      stats: {},
    },
    {
      id: 'atom-fission', elementId: 'atom', name: 'Fission', emoji: '☢️', tint: 0xf8a028,
      description: 'Get big. Fall apart. Repeat.',
      showcase: 'atom-cut',
      gains: [
        'Cut Down throws twice as many chunks',
        'It takes 4 seconds off your R and F',
        'You grow 60% faster',
      ],
      costs: ['Slam deals 13 instead of 20', 'You take 15% more damage'],
      stats: { taken: 1.15 },
    },
  ],
};
