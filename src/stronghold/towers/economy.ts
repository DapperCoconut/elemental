import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Economy (element id `economy`). */
export const ECONOMY_TOWERS: Record<string, TowerDef> = {
  economy: {
    cost: 220, range: 190, role: 'economy', body: { kind: 'ground' },
    blurb: 'A round little stockbroker in a pinstripe suit and a green visor. It flings fistfuls of coins down the road, and what it really does is make you money.',
    traits: {},
    signature: { name: 'Coin Toss', desc: 'Three coins at a time; the bank behind it pays out every wave.' },
    attacks: {
      coins: ab(5, 900, { kind: 'bolt', look: 'orb', color: 0xf2c53d, speed: 560, count: 3, spread: 0.4 }, 'Coin Toss: a cone of three gold coins.', { name: 'Coin Toss', dtype: 'blast', gesture: 'click' }),
    },
    paths: [
      path('Portfolio', 'Stocks, dividends and interest', [
        up('Dividends', 200, 'Pays 50 gold every wave cleared.', 'coins', { traits: { income: 50 } }),
        up('Blue Chips', 480, 'Pays 130 gold a wave, plus 3% interest on your banked gold.', 'sack', { traits: { income: 130, interest: 0.03 } }),
        up('Stock Exchange', 1400, 'Pays 340 a wave and 6% interest.', 'banner', { traits: { income: 340, interest: 0.06 } }),
        up('Bull Market', 3800, 'Pays 700 a wave and 9% interest; coins hit twice as hard.', 'gold-trim', {
          traits: { income: 700, interest: 0.09 },
          mods: { '*': { damageMult: 2 } },
        }),
        up('Market Maker', 11500, 'Pays 1900 a wave and 12% interest; coins ×3.', 'crown', {
          traits: { income: 1900, interest: 0.12 },
          mods: { '*': { damageMult: 3 } },
        }),
      ]),
      path('Trickle Down', 'Invest in the coins, then rain gold', [
        up('Self-Invest', 220, 'Coins hit harder and fly faster.', 'sparks', {
          mods: { coins: { damageAdd: 3, fx: { speed: 680 } } },
        }),
        up('Compound Interest', 650, 'Throws five coins at a time.', 'coins', {
          mods: { coins: { countAdd: 2 } },
        }),
        up('Trickle Down', 2200, 'ABILITY — Trickle Down Economics: gold bars rain on the road round the tower.', 'halo', {
          active: { name: 'Trickle Down Economics', desc: 'Gold bars rain on the road round the tower, crushing husks under them.', cooldown: 26000, cast: ab(30, 0, { kind: 'splash', radius: 160, color: 0xf2c53d, delayMs: 400 }, 'Gold bars rain down.', { name: 'Trickle Down Economics', dtype: 'blast', gesture: 'q' }) },
        }),
        up('Gold Bars', 6200, 'Everything ×2.5. Adds falling gold bars on its own: a heavy splash every few seconds.', 'gold-trim', {
          mods: { '*': { damageMult: 2.5 } },
          add: { bars: ab(16, 2600, { kind: 'splash', radius: 50, color: 0xfff1b0, delayMs: 350 }, 'A gold bar drops out of the sky.', { name: 'Gold Bar', dtype: 'blast', gesture: 'q' }) },
        }),
        up('Golden Parachute', 15500, 'Everything ×3. Trickle Down Economics rains wider and heavier.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Trickle Down Economics', desc: 'Gold bars rain far round the tower, crushing husks under them.', cooldown: 26000, cast: ab(90, 0, { kind: 'splash', radius: 220, color: 0xf2c53d, delayMs: 400 }, 'A downpour of gold bars.', { name: 'Trickle Down Economics', dtype: 'blast', gesture: 'q' }) },
        }),
      ]),
      path('Financial Ruin', 'Loans and insurance', [
        up('Insurance', 240, 'Absorbs 2 breaches a wave.', 'shield', { traits: { keepWard: 2 } }),
        up('Payday Loan', 700, 'Pays 120 gold every wave cleared; coins hit harder.', 'sack', {
          traits: { keepWard: 2, income: 120 },
          mods: { coins: { damageAdd: 3 } },
        }),
        up('Mortgage', 2000, 'Absorbs 4 breaches a wave and pays 300 a wave.', 'banner', {
          traits: { keepWard: 4, income: 300 },
        }),
        up('Hedge Fund', 5200, 'Everything ×2. Absorbs 6 breaches a wave.', 'gold-trim', {
          traits: { keepWard: 6, income: 300 },
          mods: { '*': { damageMult: 2 } },
        }),
        up('Too Big to Fail', 14000, 'Everything ×3. Absorbs 8 breaches a wave and pays 800 a wave.', 'crown', {
          traits: { keepWard: 8, income: 800 },
          mods: { '*': { damageMult: 3 } },
        }),
      ]),
    ],
  },
};
