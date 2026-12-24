import type { FocusSet } from '../Focuses';

/** Focuses for `nature`, `arcana`, `obsidian`, `spore`, `void`. Rules and how-to: docs/claude/focuses.md. */
export const natureToVoid: FocusSet = {
  homeHue: { nature: 100, arcana: 262, obsidian: 262, spore: 278, void: 264 },
  greyLift: { obsidian: 0.35 },
  focuses: [
    // ── Nature ──────────────────────────────────────────────────────
    {
      id: 'nature-briar', elementId: 'nature', name: 'Briar Patch', emoji: '🌹', tint: 0xb050f0,
      description: 'Plant it everywhere. Let them pick a way through.',
      showcase: 'nature-thorn',
      gains: [
        'Thorns grow grass under themselves, so the next ones there hit twice as hard',
        'They stand for 9 seconds instead of 5',
        'Ninety can stand at once instead of 55',
      ],
      costs: [
        'Cows have 50 health instead of 80',
        'Photosynthesis takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'nature-photo': 1.4 } },
    },
    {
      id: 'nature-drive', elementId: 'nature', name: 'Cattle Drive', emoji: '🐄', tint: 0xf0a028,
      description: 'Poke one. The rest will get the idea.',
      showcase: 'nature-cows',
      gains: [
        'A stampeding cow that bumps another of yours sets it off too',
        'Stampedes last 6 seconds instead of 3.5',
        'Being trampled deals 16 instead of 12',
      ],
      costs: [
        'Thorns deal half as much',
        'Predation takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'nature-wolf': 1.4 } },
    },
    {
      id: 'nature-pack', elementId: 'nature', name: 'Wolfpack', emoji: '🐺', tint: 0xf04040,
      description: 'The cows are not the point any more.',
      showcase: 'nature-wolf',
      gains: [
        'Three wolves can run at once instead of two',
        'A wolf that eats a cow is frenzied for 6 seconds: 40% faster, and it bites almost twice as often',
        'Predation comes back 30% sooner',
      ],
      costs: [
        'Consumerism calls one cow instead of two',
        'Wolves get hungry twice as fast',
        'Photosynthesis takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'nature-wolf': 0.7, 'nature-photo': 1.4 } },
    },

    // ── Magic (id `arcana`) ─────────────────────────────────────────
    {
      id: 'arcana-friend', elementId: 'arcana', name: 'Best Friend', emoji: '🐾', tint: 0xf058a0,
      description: 'You hold the wand. It does the work.',
      showcase: 'arcana-crux',
      gains: [
        'Your familiar\'s attacks deal 40% more',
        'It has 150 health instead of 100',
        'Its ultimate comes back in 16 seconds instead of 25',
      ],
      costs: [
        'Elemental Crux deals 30% less',
        'Side-Spell takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'arcana-side': 1.4 } },
    },
    {
      id: 'arcana-polymath', elementId: 'arcana', name: 'Polymath', emoji: '📚', tint: 0xf0b028,
      description: 'Never cast the same thing twice in a row.',
      showcase: 'arcana-crux',
      gains: [
        'Swapping element charges your next Crux, once every 2 seconds: it deals double damage',
        'A charged Crux takes 1 second off your Spellbook and Side-Spell',
      ],
      costs: [
        'A Crux without a charge deals 30% less',
        'Teleportation costs 30% more to charge',
      ],
      stats: { cooldowns: { 'arcana-teleport': 1.3 } },
    },
    {
      id: 'arcana-wayfarer', elementId: 'arcana', name: 'Wayfarer', emoji: '🚪', tint: 0x28c8a0,
      description: 'Home is wherever they are losing.',
      showcase: 'arcana-teleport',
      gains: [
        'Teleportation\'s realms last 18 seconds instead of 12',
        'Arriving readies your Spellbook and Side-Spell at once',
        'It costs 25% less to charge',
      ],
      costs: [
        'Spellbook takes 40% longer to come back',
        'Side-Spell takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'arcana-teleport': 0.75, 'arcana-spellbook': 1.4, 'arcana-side': 1.4 } },
    },

    // ── Obsidian ────────────────────────────────────────────────────
    {
      id: 'obsidian-falconer', elementId: 'obsidian', name: 'Falconer', emoji: '🦅', tint: 0xf09030,
      description: 'It stays at your shoulder until something comes too close.',
      showcase: 'obsidian-molt',
      gains: [
        'Your eagle circles you instead of the arena\'s edge, always there to feed and guard',
        'It holds four shards instead of three',
      ],
      costs: [
        'Arrows deal 25% less',
        'Become takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'obsidian-become': 1.4 } },
    },
    {
      id: 'obsidian-longbow', elementId: 'obsidian', name: 'Longbow', emoji: '🏹', tint: 0x28b8e0,
      description: 'Breathe out. Then let go.',
      showcase: 'obsidian-arrow',
      gains: [
        'A full draw deals 38 instead of 26',
        'It also marks whoever it hits with the eye for 3 seconds: your eagle swoops, your shots bend',
      ],
      costs: [
        'A quick arrow deals 5 instead of 9',
        'Your eagle holds one shard instead of three',
      ],
      stats: {},
    },
    {
      id: 'obsidian-switchblade', elementId: 'obsidian', name: 'Switchblade', emoji: '👥', tint: 0xf04058,
      description: 'Two places to be, and both of them hurt.',
      showcase: 'obsidian-become',
      gains: [
        'Become slashes where you land as well as where you left',
        'It comes back 40% sooner',
        'Its speed boost lasts 4 seconds instead of 2.5',
      ],
      costs: [
        'Perch shines for 2 seconds instead of 3',
        'Molt takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'obsidian-become': 0.6, 'obsidian-molt': 1.4 } },
    },

    // ── Spore ───────────────────────────────────────────────────────
    {
      id: 'spore-minefield', elementId: 'spore', name: 'Minefield', emoji: '💣', tint: 0xf08028,
      description: 'Nobody remembers where they all are. Including you.',
      showcase: 'spore-mine',
      gains: [
        'Six Loaded Spores can hide at once instead of three',
        'One going off sets off every other near it',
        'Loaded Spore comes back 40% sooner',
      ],
      costs: [
        'Shell Game takes 40% longer to come back',
        'Decompose takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'spore-mine': 0.6, 'spore-shell': 1.4, 'spore-decompose': 1.4 } },
    },
    {
      id: 'spore-shellshock', elementId: 'spore', name: 'Shell Shock', emoji: '🪆', tint: 0x28c0e8,
      description: 'Please, step on whichever one you like.',
      showcase: 'spore-shell',
      gains: [
        'A popped decoy blows up for 14 on whoever popped it and everyone close by',
        'Shell Game comes back 30% sooner',
      ],
      costs: [
        'Your drone has 35 health instead of 50',
        'Loaded Spore takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'spore-shell': 0.7, 'spore-mine': 1.5 } },
    },
    {
      id: 'spore-mycelium', elementId: 'spore', name: 'Mycelium', emoji: '🕸️', tint: 0x50c840,
      description: 'Everything here is holding hands.',
      showcase: 'spore-decompose',
      gains: [
        'Decompose\'s threads hurt: 4 damage every half second to anyone standing across one',
        'It heals 7 a second instead of 5',
      ],
      costs: [
        'Spore Burst deals 6 instead of 9',
        'A new drone takes 18 seconds to come out instead of 12',
      ],
      stats: {},
    },

    // ── Void ────────────────────────────────────────────────────────
    {
      id: 'void-undertow', elementId: 'void', name: 'Undertow', emoji: '🌀', tint: 0xf03850,
      description: 'Come closer. That was not a request.',
      showcase: 'void-repulse',
      gains: [
        'Repulse drags enemies in to your crystal instead of throwing them away',
        'It catches them from 460 away instead of 360',
        'Whoever it catches is hollowed for 15',
      ],
      costs: [
        'Shadow Saw runs for 4 seconds instead of 6',
        'Voided Kin costs 30% more to charge',
      ],
      stats: { cooldowns: { 'void-kin': 1.3 } },
    },
    {
      id: 'void-leash', elementId: 'void', name: 'Long Leash', emoji: '🪚', tint: 0x28c898,
      description: 'It goes where you point. Point carefully.',
      showcase: 'void-saw',
      gains: [
        'Shadow Saw runs out to your cursor, up to 170 away, instead of staying at your side',
        'It runs for 8 seconds instead of 6',
      ],
      costs: [
        'A shard hollows 4 instead of 7',
        'Void Horn takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'void-horn': 1.4 } },
    },
    {
      id: 'void-procession', elementId: 'void', name: 'Procession', emoji: '⚰️', tint: 0xf0b428,
      description: 'Do not count them. It only makes it worse.',
      showcase: 'void-kin',
      gains: [
        'Voided Kin sends fourteen creatures instead of ten, and two of them are Titans',
        'They march 25% faster',
      ],
      costs: [
        'Collapse lands for 15% extra instead of 40%',
        'Repulse takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'void-repulse': 1.4 } },
    },
  ],
};
