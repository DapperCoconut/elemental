import type { FocusSet } from '../Focuses';

/** Focuses for `electricity`, `slime`, `fate`, `sound`, `light`. Rules and how-to: docs/claude/focuses.md. */
export const electricityToLight: FocusSet = {
  homeHue: { electricity: 52, slime: 95, fate: 160, sound: 345, light: 50 },
  greyLift: { fate: 0.25, light: 0.35 },
  focuses: [
    // ── Electricity ────────────────────────────────────────────────────────
    {
      id: 'electricity-grid', elementId: 'electricity', name: 'Grid', emoji: '🔌', tint: 0x28c890,
      description: 'Plant spears. Let them talk to each other.',
      showcase: 'zeus-spear',
      gains: [
        'A right click conduit lands already holding a shock',
        'Conduits stand for 25 seconds instead of 15',
      ],
      costs: [
        'A thrown Zeus Spear deals 8 instead of 13',
        'Lightning Ball strikes every 1.1 seconds instead of 0.7',
      ],
      stats: {},
    },
    {
      id: 'electricity-overload', elementId: 'electricity', name: 'Overload', emoji: '💢', tint: 0xf05030,
      description: 'Get close, let go, and do not stop.',
      showcase: 'discharge',
      gains: [
        'Discharge throws 50% more sparks',
        'Sparks that land feed your battery, up to 0.9 a second, so it runs far longer up close',
      ],
      costs: [
        'A thrown Zeus Spear deals 7 instead of 13',
        'Conduits stand for 8 seconds instead of 15',
      ],
      stats: {},
    },
    {
      id: 'electricity-skyfall', elementId: 'electricity', name: 'Skyfall', emoji: '🌩️', tint: 0x6070f8,
      description: 'What goes up comes down on somebody.',
      showcase: 'flash-step',
      gains: [
        'Flash Step comes down after 1.5 seconds instead of 3',
        'It deals 24 instead of 16, over a 36% wider area',
        'Landing throws out 16 sparks',
      ],
      costs: [
        'Your battery fills 30% slower',
        'Lightning Dragon costs 30% more to charge',
      ],
      stats: { cooldowns: { 'lightning-dragon': 1.3 } },
    },

    // ── Venom (id `slime`) ────────────────────────────────────────────────────────
    {
      id: 'slime-apothecary', elementId: 'slime', name: 'Apothecary', emoji: '⚗️', tint: 0xb060f0,
      description: 'Mix your medicines. Ignore the label.',
      showcase: 'pick-your-poison',
      gains: [
        'Inject deals 5 more for every different poison already in them',
        'A vial loads your next two shots instead of one',
        'Pick Your Poison comes back 40% sooner',
      ],
      costs: [
        'Acid Reflux\'s bomb never grows, however much acid is down',
        'Burrow\'s bite deals 18 instead of 30',
      ],
      stats: { cooldowns: { 'pick-your-poison': 0.6 } },
    },
    {
      id: 'slime-cluster', elementId: 'slime', name: 'Cluster', emoji: '🧨', tint: 0xf08028,
      description: 'One bomb is a rumour. Nine is a weather event.',
      showcase: 'acid-reflux',
      gains: [
        'Acid Reflux\'s bomb throws eight cluster bombs all round it when it bursts',
        'Shot out of the air, it sheds eight more on the way instead of five',
      ],
      costs: [
        'Inject deals 8 instead of 12',
        'Burrow takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'venom-burrow': 1.5 } },
    },
    {
      id: 'slime-lurker', elementId: 'slime', name: 'Lurker', emoji: '🐊', tint: 0x3890f8,
      description: 'It was only a puddle a moment ago.',
      showcase: 'venom-burrow',
      gains: [
        'Burrow\'s bite deals 42 instead of 30, and reaches 37% further',
        'A bite that lands leaves a pool of acid under you',
        'Burrow comes back 40% sooner',
      ],
      costs: [
        'The syringe holds two shots instead of three',
        'Acid Reflux takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'venom-burrow': 0.6, 'acid-reflux': 1.4 } },
    },

    // ── Fate ────────────────────────────────────────────────────────
    {
      id: 'fate-snakeeyes', elementId: 'fate', name: 'Snake Eyes', emoji: '🎲', tint: 0xf04050,
      description: 'Keep rolling. Luck is a matter of volume.',
      showcase: 'fate-dice-of-doom',
      gains: [
        'A thrown die that hits is rolled again for free, up to three times a cast',
        'Dice of Doom comes back 25% sooner',
      ],
      costs: [
        'A card survives two throws instead of three',
        'All In! costs 30% more to charge',
      ],
      stats: { cooldowns: { 'fate-dice-of-doom': 0.75, 'fate-all-in': 1.3 } },
    },
    {
      id: 'fate-hexer', elementId: 'fate', name: 'Hexer', emoji: '🪬', tint: 0xa858f0,
      description: 'Take it off, if you like. It would prefer you did.',
      showcase: 'fate-cursed-talisman',
      gains: [
        'The talisman adds 20% more crit chance, 35% in all',
        'It stays on for 20 seconds instead of 12',
        'Shoot it off and it bursts, dealing 30 to whoever wore it',
      ],
      costs: [
        'Side Shuffle deals three cards behind you instead of five',
        'Dice of Doom takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'fate-dice-of-doom': 1.4 } },
    },
    {
      id: 'fate-highstakes', elementId: 'fate', name: 'High Stakes', emoji: '💰', tint: 0xf0b428,
      description: 'The house always wins. Be the house.',
      showcase: 'fate-all-in',
      gains: [
        'Win All In! and the cards you wagered come back to your hand',
        'Its strike lands 40% wider',
        'It costs 25% less to charge',
      ],
      costs: [
        'Lose, and it takes 30 of your health as well',
        'You draw a card every 7 seconds instead of 5',
      ],
      stats: { cooldowns: { 'fate-all-in': 0.75 } },
    },

    // ── Sound ────────────────────────────────────────────────────────
    {
      id: 'sound-percussion', elementId: 'sound', name: 'Percussion', emoji: '🥁', tint: 0xf09028,
      description: 'Hit things on the beat.',
      showcase: 'baton',
      gains: [
        'Every beat you hit rings out of the baton, dealing 12 to everyone near it',
        'The baton reaches 240px from you instead of 170',
      ],
      costs: [
        'Out of Tune lasts 4 seconds instead of 8',
        'Crescendo takes 40% longer to come back',
      ],
      stats: { cooldowns: { crescendo: 1.4 } },
    },
    {
      id: 'sound-encore', elementId: 'sound', name: 'Encore', emoji: '💃', tint: 0x28c0c8,
      description: 'They asked for one more. They did not ask for three.',
      showcase: 'crescendo',
      gains: [
        'Crescendo lasts 3 seconds instead of 2',
        'It lets out a wave of 20 damage every second, instead of one of 30 at the end',
      ],
      costs: [
        'The baton deals 30% less',
        'Fermata takes 40% longer to come back',
      ],
      stats: { cooldowns: { fermata: 1.4 } },
    },
    {
      id: 'sound-discord', elementId: 'sound', name: 'Discord', emoji: '🎻', tint: 0xa050f0,
      description: 'Leave it unresolved for as long as you can bear.',
      showcase: 'fermata',
      gains: [
        'Out of Tune lasts 10 seconds instead of 8',
        'Detonating it deals more the longer you wait, from 25 up to 60',
        'Fermata comes back 25% sooner',
      ],
      costs: [
        'Crescendo\'s wave deals 18 instead of 30',
        'Call of the Void\'s notes deal 10 instead of 15',
      ],
      stats: { cooldowns: { fermata: 0.75 } },
    },

    // ── Light ────────────────────────────────────────────────────────
    {
      id: 'light-prismatic', elementId: 'light', name: 'Prismatic', emoji: '🌈', tint: 0xe858c0,
      description: 'Set them up like dominoes.',
      showcase: 'prism-ramp',
      gains: [
        'Prism Ramps launch five lances instead of three',
        'A lance that flies into another of your ramps sets it off too, for 12 damage a lance',
        'Prism Ramp comes back 30% sooner',
      ],
      costs: [
        'The Light Lance you hold deals at most 66 instead of 106',
        'Supernova costs 30% more to charge',
      ],
      stats: { cooldowns: { 'prism-ramp': 0.7, 'light-supernova': 1.3 } },
    },
    {
      id: 'light-pulsar', elementId: 'light', name: 'Pulsar', emoji: '🔦', tint: 0x5080ff,
      description: 'Burn at both ends.',
      showcase: 'light-supernova',
      gains: [
        'Supernova fires a second beam out of your back',
        'It turns twice as fast after your cursor',
        'It costs 25% less to charge',
      ],
      costs: [
        'Prism Ramp takes 50% longer to come back',
        'Light Trick takes 2 seconds to come back instead of 1',
      ],
      stats: { cooldowns: { 'light-supernova': 0.75, 'prism-ramp': 1.5, 'light-trick': 2 } },
    },
    {
      id: 'light-afterimage', elementId: 'light', name: 'Afterimage', emoji: '👥', tint: 0x30d080,
      description: 'By the time they see you, you were there.',
      showcase: 'blink',
      gains: [
        'Blink leaves a double of you that bursts for 18 damage',
        'It holds four charges instead of two',
        'Each one refills in 3 seconds instead of 5',
      ],
      costs: [
        'Supernova burns for 4 seconds from top speed instead of 6',
        'Only three Prism Ramps can stand instead of five',
      ],
      stats: { cooldowns: { blink: 0.6 } },
    },
  ],
};
