import { ElementCodex } from '../AbilityCodex';

/**
 * Economy — a stockbroker whose health is money.
 *
 * Numbers come from the constants at the top of `kits/EconomyKit.ts`. No upgrades, mastery or
 * perks yet.
 */
const economy: ElementCodex = {
  identity:
    'A round stockbroker in a pinstripe suit, red tie and green banker\'s visor. Its health is a bank balance: every '
    + 'ability costs money, hits pay it back with profit, and a stock market on the back wall can be traded at any time.',

  passives: [
    {
      emoji: '💰',
      name: 'Richer & Richer',
      basics:
        'Instead of health you have money: a full bar is $1,000,000, worth exactly the usual health. Damage takes money. '
        + 'Abilities spend it too, but spending can never take you below $20k: only a loan coming due can bankrupt you.',
      effects: [
        { tag: 'utility', label: 'Bank', detail: '$1M = full health. Earnings fill the bar back up, with no ceiling: every million past the first stacks a new colour on the bar.' },
      ],
    },
    {
      emoji: '📈',
      name: 'Stocks',
      basics:
        'The camera pulls back to show a stock exchange above the arena. Three stocks (BANK, TECH, FARM) move every half '
        + 'second; TECH swings hardest, BANK least, and now and then one booms or crashes. Click BUY or SELL on the board '
        + 'to trade one share at the current price. Clicks on the board never throw coins.',
      effects: [
        { tag: 'utility', label: 'Shares', detail: 'Up to 10 of each stock. Prices start at $20k and stay between $2k and $150k.' },
      ],
    },
  ],

  abilities: {
    'eco-coins': {
      basics:
        'Throw a cone of 3 coins. Each coin costs money to throw, and each coin that hits an enemy pays you back 1.7× '
        + 'what it cost (more once you have invested).',
      cast: 'Click (hold to keep throwing). 0.6s.',
      effects: [
        { tag: 'cost', label: 'Cost', detail: '$10k a coin ($30k a throw), +$5k a coin per Self-Invest level.' },
        { tag: 'damage', label: 'Coin', detail: '5 each, +1 per Self-Invest level. 620 px/s, 470px.' },
        { tag: 'heal', label: 'Payout', detail: '×1.7 the coin\'s cost on a hit, +0.35 per Self-Invest level (×3.45 at level 5).' },
      ],
    },
    'eco-invest': {
      basics:
        'Spend money to upgrade your coins. Each level costs more, and makes coins cost more to throw but pay back more '
        + 'and hit harder.',
      cast: 'E. 1.2s between levels. 5 levels.',
      effects: [
        { tag: 'cost', label: 'Price', detail: '$40k, $80k, $120k, $160k, $200k.' },
        { tag: 'buff', label: 'Per level', detail: 'Coins: +$5k cost, +1 damage, +0.35 payout multiplier.' },
      ],
    },
    'eco-ruin': {
      basics:
        'Tap: borrow $200k. 30 seconds later $250k is taken back automatically, and that charge can bankrupt you. '
        + 'Hold: choose an ability to mortgage by pressing its key (or clicking for Coin Toss). Every use of a mortgaged '
        + 'ability pays you $30k, but after its 5th use that ability is gone for the rest of the fight.',
      cast: 'R (tap or hold). One loan at a time.',
      effects: [
        { tag: 'heal', label: 'Loan', detail: '+$200k now; -$250k after 30s.' },
        { tag: 'heal', label: 'Mortgage', detail: '+$30k a use, 5 uses, then the ability is foreclosed.' },
      ],
    },
    'eco-insure': {
      basics:
        'Pay for insurance: for 12 seconds you cannot lose more than $150k to damage. Money spent on Trickle Down '
        + 'Economics while insured comes out of the cover first.',
      cast: 'F. 20s cooldown.',
      effects: [
        { tag: 'cost', label: 'Premium', detail: '$50k.' },
        { tag: 'buff', label: 'Cover', detail: 'Damage taken capped at $150k for 12s.' },
      ],
    },
    'eco-trickle': {
      basics:
        'Hold Q to raise the stake, release to cast at your cursor. Every stock you hold is sold first, then the stake is '
        + 'spent on gold bars that rain over the area for 2.4s; half of them fall on whoever is standing in it. Each '
        + 'bar leaves a pile of coins you can walk over to get some of the money back.',
      cast: 'Q (ultimate, charged by damage). Hold 0.6s for $250k, 1.2s for $500k.',
      effects: [
        { tag: 'cost', label: 'Stake', detail: '$100k, $250k or $500k (never below $20k left).' },
        { tag: 'damage', label: 'Gold bar', detail: 'One per $10k: 8 in a 30px splash after a 0.42s warning. 170px rain.' },
        { tag: 'heal', label: 'Coin piles', detail: '$6k each, for 9s.' },
      ],
    },
  },
};

export default economy;
