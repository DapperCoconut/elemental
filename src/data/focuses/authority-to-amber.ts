import type { FocusSet } from '../Focuses';

/** Focuses for `authority`, `gas`, `lead`, `debt`, `amber`. Rules and how-to: docs/claude/focuses.md. */
export const authorityToAmber: FocusSet = {
  homeHue: { authority: 222, gas: 78, lead: 228, debt: 36, amber: 35 },
  greyLift: { authority: 0.25, lead: 0.4, debt: 0.3 },
  focuses: [
    // ── Authority ────────────────────────────────────────────────────────
    {
      id: 'authority-phalanx', elementId: 'authority', name: 'Phalanx', emoji: '🛡️', tint: 0xf0b838,
      description: 'Let them shoot. It all goes back through the baton.',
      showcase: 'authority-cripple',
      gains: [
        'Your riot shield is 70% longer (40% longer under Martial Law)',
        'Every shot, dart or thrown brick it stops adds 40% to your next Cripple, up to triple damage',
      ],
      costs: [
        'Tase fires one dart instead of three',
        'Tear Gas takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'authority-gas': 1.4 } },
    },
    {
      id: 'authority-agitator', elementId: 'authority', name: 'Agitator', emoji: '📣', tint: 0xe83c48,
      description: 'It is not your riot until you hit it with a stick.',
      showcase: 'authority-riot',
      gains: [
        'Cripple does not hurt your protestors: it sends them after your enemy for 8 seconds',
        'They leave you alone for that time, move 40% faster and hit 25% harder',
      ],
      costs: [
        'You can have eight protestors out instead of twelve',
        'Cripple deals 6 instead of 8',
      ],
      stats: {},
    },
    {
      id: 'authority-riotact', elementId: 'authority', name: 'Riot Act', emoji: '⚡', tint: 0x50c858,
      description: 'Tear gas is flammable. Nobody told them.',
      showcase: 'authority-tase',
      gains: [
        'A Tase dart that flies into your Tear Gas blows the cloud up for 45 damage to every foe in it',
        'Tase comes back 35% sooner',
        'Tear Gas comes back 30% sooner',
      ],
      costs: [
        'Each dart stuns for half a second instead of a full one',
        'Martial Law costs 30% more to charge',
      ],
      stats: { cooldowns: { 'authority-tase': 0.65, 'authority-gas': 0.7, 'authority-martial': 1.3 } },
    },

    // ── Gas ────────────────────────────────────────────────────────
    {
      id: 'gas-wildcat', elementId: 'gas', name: 'Wildcat', emoji: '🧨', tint: 0xf06830,
      description: 'One match, and the whole arena finds out.',
      showcase: 'gas-match',
      gains: [
        'A blast lights clouds 60 pixels further away, so Rapid Release can chain on its own',
        'Each link down a chain adds 30% damage instead of 15%, up to four times the damage',
        'One chain can deal 150 to a foe instead of 110',
      ],
      costs: [
        'The first cloud of a chain deals 40% less',
        'Gas Ghouls cost 40 gas instead of 25',
      ],
      stats: {},
    },
    {
      id: 'gas-poltergeist', elementId: 'gas', name: 'Poltergeist', emoji: '👻', tint: 0xa868f0,
      description: 'The ghouls have learned to bite, and to turn around.',
      showcase: 'gas-ghouls',
      gains: [
        'Gas Ghouls sends five ghouls instead of three',
        'A ghoul bites for 6, flies through, then swings round and bites the same foe once more',
      ],
      costs: [
        'Gas explosions deal 30% less',
        'Full of Gas drains your gas twice as fast',
      ],
      stats: {},
    },
    {
      id: 'gas-exhaust', elementId: 'gas', name: 'Exhaust', emoji: '💨', tint: 0x40a0f0,
      description: 'Drive in circles. Throw a match over your shoulder.',
      showcase: 'gas-push',
      gains: [
        'Full of Gas makes you 55% faster instead of 33%, and drains half as fast',
        'Its trail clouds are half again as wide and come more often, so the trail burns as one',
        'Ending it after 2 seconds or more drops one big cloud',
      ],
      costs: [
        'Rapid Release lets out half as many clouds',
        'Gas Ghouls takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'gas-ghouls': 1.5 } },
    },

    // ── Lead ────────────────────────────────────────────────────────
    {
      id: 'lead-homecoming', elementId: 'lead', name: 'Homecoming', emoji: '🪃', tint: 0xf0a030,
      description: 'One bullet. You have grown attached to it.',
      showcase: 'lead-handgun',
      gains: [
        'Each time the Hand Gun\'s bullet hits and gets home, it deals 3 more, up to 15 more',
        'It flies 25% faster both ways',
      ],
      costs: [
        'Holding the click does not form any more bullets',
        'Losing it off the screen resets that, and a new one takes 3.5 seconds instead of 2',
        'Barrage of Lead\'s guns deal 35% less',
      ],
      stats: {},
    },
    {
      id: 'lead-armsdealer', elementId: 'lead', name: 'Arms Dealer', emoji: '💼', tint: 0xe84890,
      description: 'Buy one, get one. Carry six.',
      showcase: 'lead-barrage',
      gains: [
        'Gun Accumulation gives you two of the gun you pick',
        'You can carry six guns instead of four',
      ],
      costs: [
        'The Hand Gun deals 40% less',
        'Disposal leaves half as much shrapnel',
      ],
      stats: {},
    },
    {
      id: 'lead-scrapyard', elementId: 'lead', name: 'Scrapyard', emoji: '⚙️', tint: 0x48c870,
      description: 'Mind the floor.',
      showcase: 'lead-disposal',
      gains: [
        'Disposal\'s shrapnel lies on the field for 16 seconds instead of 8',
        'Walking over a piece costs a foe 60% of what it deals when you call it back',
        'Disposal comes back 40% sooner',
      ],
      costs: [
        'You can carry two guns instead of four',
        'Shrapnel you pull back in deals 35% less',
      ],
      stats: { cooldowns: { 'lead-disposal': 0.6 } },
    },

    // ── Debt ────────────────────────────────────────────────────────
    {
      id: 'debt-usurer', elementId: 'debt', name: 'Usurer', emoji: '📈', tint: 0xf0c030,
      description: 'Let them hit you once. Then let time do its work.',
      showcase: 'debt-taxes',
      gains: [
        'Whoever owes you anything owes 4 more every second, up to 200',
        'Damage they deal you adds 30% more to the debt than it cost you',
      ],
      costs: [
        'A rifle round deals 12 instead of 18',
        'Cycle of Debt takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'debt-cycle': 1.4 } },
    },
    {
      id: 'debt-repeater', elementId: 'debt', name: 'Repeater', emoji: '🔁', tint: 0xe84838,
      description: 'Three rounds, then the bolt. Make them count.',
      showcase: 'debt-bolt',
      gains: [
        'Bolt Action holds three rounds, so you only work the bolt after the third',
        'Rounds fly 30% faster',
      ],
      costs: [
        'Each round deals 13 instead of 18',
        'Loan Shark\'s kick tops out at 35 damage instead of 60',
      ],
      stats: {},
    },
    {
      id: 'debt-repoman', elementId: 'debt', name: 'Repo Man', emoji: '🪝', tint: 0x4490f0,
      description: 'He is here for what is his, and a little of what is yours.',
      showcase: 'debt-shark',
      gains: [
        'Loan Shark\'s kick heals you for half of what it deals, and always deals at least 16',
        'The claw reaches 600 pixels instead of 430',
        'Loan Shark comes back 40% sooner',
      ],
      costs: [
        'Cycle of Debt braces for 1 second instead of 1.5',
        'Hessians takes 60% longer to come back',
      ],
      stats: { cooldowns: { 'debt-shark': 0.6, 'debt-hessians': 1.6 } },
    },

    // ── Amber ────────────────────────────────────────────────────────
    {
      id: 'amber-excavator', elementId: 'amber', name: 'Excavator', emoji: '⛏️', tint: 0x50c070,
      description: 'Dig faster, dig more, keep a spare.',
      showcase: 'amber-summon',
      gains: [
        'A digsite clears in three strokes instead of five',
        'Sites you clear refill in 18 seconds instead of 30',
        'Summon two runes or more, and the newest one stays in your sack',
      ],
      costs: [
        'Amber Sling deals 30% less',
        'King Rune costs 30% more to charge',
      ],
      stats: { cooldowns: { 'amber-king': 1.3 } },
    },
    {
      id: 'amber-trebuchet', elementId: 'amber', name: 'Trebuchet', emoji: '🧊', tint: 0x4490f0,
      description: 'Swing it all the way round. Preserve what it hits.',
      showcase: 'amber-sling',
      gains: [
        'A cube slung at 80% charge or more sets the foe it hits in amber, held still for 0.8 seconds',
        'One full turn charges the sling instead of one and a half',
      ],
      costs: [
        'A digsite takes eight strokes to clear instead of five',
        'Moskeeters takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'amber-moskeeters': 1.4 } },
    },
    {
      id: 'amber-bloodsucker', elementId: 'amber', name: 'Bloodsucker', emoji: '🦟', tint: 0xe83c50,
      description: 'They drink, they come home, they go back for more.',
      showcase: 'amber-moskeeters',
      gains: [
        'Moskeeters throws four drones instead of three',
        'A drone that brings blood home flies straight back out for a second drink',
      ],
      costs: [
        'Each drink takes 10 health instead of 15',
        'Amber Sling deals 35% less',
      ],
      stats: {},
    },
  ],
};
