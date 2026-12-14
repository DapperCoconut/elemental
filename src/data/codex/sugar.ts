import { ElementCodex } from '../AbilityCodex';

/**
 * Sugar — a combo street brawler who will not stay down.
 *
 * Numbers come from the constants at the top of `kits/SugarKit.ts`. No upgrades, mastery or perks yet.
 */
const sugar: ElementCodex = {
  identity:
    'A caramel street brawler with taped fists, a red headband and four stalks of sugar cane on his back. He chains '
    + 'punches that hit harder the longer the combo runs, kicks shots back at you, and when he should die he gets up '
    + 'again on a rainbow RUSH bar.',

  passives: [
    {
      emoji: '🌈',
      name: 'Undying',
      basics:
        'The first time you would die, you refuse: red lightning crackles round you ("I won\'t give up...") and you are '
        + 'reborn with your health bar replaced by a rainbow RUSH bar of 200. RUSH is your health, but abilities have no '
        + 'cooldowns in this form: each one is paid for out of the bar instead. Dying in RUSH is final.',
      effects: [
        { tag: 'utility', label: 'Rebirth', detail: 'Once a game. 1.9s of lightning during which nothing can hurt you.' },
        { tag: 'resource', label: 'RUSH', detail: '200 health that is also your ability fuel.' },
        { tag: 'cost', label: 'Costs', detail: 'Punch 2 · Whirlwind Kick 16 · Sugar Siphon 12 · Dunking Slam 20 · Unceasing 40. You cannot spend your last point.' },
      ],
    },
    {
      emoji: '⚡',
      name: 'Grit',
      basics:
        'While Whirlwind Kick, Sugar Siphon or Dunking Slam sits ready, it charges with electricity. The next time it goes '
        + 'on cooldown, the cooldown is shorter by the charge, and the charge empties.',
      effects: [
        { tag: 'buff', label: 'Charge', detail: 'Up to 50% off the next cooldown, full after 6s of sitting ready.' },
      ],
    },
  ],

  abilities: {
    'sugar-brawl': {
      basics:
        'A quick three-punch combo up close. Every punch that lands in a row adds to the next one\'s damage; a miss '
        + 'breaks the chain. The third punch is an uppercut that throws the enemy into the air: they can barely move until '
        + 'they land, and they count as flying.',
      cast: 'Click (hold to keep punching). 0.23s between punches, 0.52s after the uppercut. The combo resets after 0.95s.',
      effects: [
        { tag: 'damage', label: 'Jab / Cross / Uppercut', detail: '5 / 6 / 9, +20% per punch landed in a row (up to +160%).' },
        { tag: 'control', label: 'Launched', detail: '1s in the air at 15% move speed.' },
      ],
    },
    'sugar-whirlwind': {
      basics:
        'Spin on the spot, kicking everything near you over and over. Projectiles that hit you while you spin are knocked '
        + 'back the way they came. Hits flying enemies (and launched ones) for extra damage. The first hit of a spin '
        + 'takes 2 seconds off every other cooldown.',
      cast: 'E. 7s cooldown.',
      effects: [
        { tag: 'damage', label: 'Kicks', detail: '4 every 0.22s for 1.3s, within 72px. ×1.75 against flying enemies.' },
        { tag: 'shield', label: 'Reflect', detail: 'Shots that reach you fly back at the same speed and damage.' },
        { tag: 'buff', label: 'First hit', detail: '−2s on Brawl, Siphon, Slam and Unceasing\'s charge.' },
        { tag: 'movement', label: 'Spinning', detail: '85% move speed.' },
      ],
    },
    'sugar-siphon': {
      basics:
        'Hold R to spin up a sugar vortex, then let go to throw it. The longer you hold, the farther it flies and the '
        + 'bigger the blast where it lands. An enemy it hits has sugar drawn out of them (slowed), and a sugar lump drops '
        + 'there. Walk over the lump to take Whirlwind Kick off cooldown.',
      cast: 'Hold R, release to throw (full charge 1.2s). 6s cooldown.',
      effects: [
        { tag: 'damage', label: 'Vortex', detail: '5 on the enemy it hits. Range 200px, up to 600px charged.' },
        { tag: 'damage', label: 'Landing blast', detail: '4–18 in a 50–100px radius, by charge.' },
        { tag: 'control', label: 'Siphoned', detail: '55% move speed for 2.5s.' },
        { tag: 'utility', label: 'Sugar lump', detail: 'Lasts 9s. Picking it up readies Whirlwind Kick (in RUSH: +10 RUSH).' },
      ],
    },
    'sugar-dunk': {
      basics:
        'Hold your hands out for 2 seconds (you can still walk, slowly), then dash forward. The first enemy in your path is '
        + 'grabbed and carried, then dunked into the floor at the end of the dash. Landing it makes your next click an uppercut.',
      cast: 'F. 9s cooldown.',
      effects: [
        { tag: 'movement', label: 'Dash', detail: '280px in 0.28s after a 2s wind-up at 35% speed.' },
        { tag: 'damage', label: 'Dunk', detail: '20 to the grabbed enemy, 6 to everyone else within 64px. 6 to anyone else the dash runs through.' },
        { tag: 'buff', label: 'Follow-up', detail: 'Next click is an uppercut.' },
      ],
    },
    'sugar-unceasing': {
      basics:
        'A red X flashes across you and Brawl, Whirlwind Kick, Sugar Siphon and Dunking Slam all come off cooldown. Land a hit '
        + 'with all four and they reset again, and Unceasing lasts longer, as many times as you can keep it up. Meanwhile your '
        + 'cane stalks fire sugar blasts all over the arena; standing in the sugar makes you faster and your cooldowns quicker.',
      cast: 'Q (ultimate, charged by damage; 40 RUSH once reborn). 8s, +2s per reset.',
      effects: [
        { tag: 'buff', label: 'Reset', detail: 'Every other cooldown, on cast and each time all four have landed.' },
        { tag: 'damage', label: 'Sugar blasts', detail: 'One every 0.32s anywhere in the arena: 3 where it lands.' },
        { tag: 'area', label: 'Sugar patch', detail: '56px, lasts 4s.' },
        { tag: 'buff', label: 'In the sugar', detail: '+30% move speed; cooldowns run 1.6× as fast.' },
      ],
    },
  },
};

export default sugar;
