import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Sugar (element id `sugar`). */
export const SUGAR_TOWERS: Record<string, TowerDef> = {
  sugar: {
    cost: 240, range: 120, role: 'attack', body: { kind: 'ground' },
    blurb: 'A caramel street brawler in a red headband, four stalks of sugar cane on his back. He waits by the road with his taped fists up and throws fast combos at anything that walks past.',
    traits: {},
    signature: { name: 'Brawl', desc: 'A fast punch combo; the uppercut stuns the husk in the air for a moment.' },
    attacks: {
      brawl: ab(6, 380, { kind: 'splash', radius: 26, color: 0xf6f1e6, shape: 'burst' }, 'Brawl: a quick jab-cross.', { name: 'Brawl', dtype: 'sharp', gesture: 'click' }),
      uppercut: ab(10, 1600, { kind: 'splash', radius: 30, color: 0xff8fb8, shape: 'strike' }, 'The uppercut: a husk knocked into the air.', { name: 'Uppercut', dtype: 'blast', gesture: 'click', rider: { stun: 500 } }),
    },
    paths: [
      path('Combo', 'Longer chains, harder hands', [
        up('Taped Fists', 200, 'Punches hit harder.', 'sparks', {
          mods: { brawl: { damageAdd: 3 } },
        }),
        up('Chain', 600, 'Punches come faster.', 'banner', {
          mods: { brawl: { cooldownMult: 0.7 } },
        }),
        up('Dunking Slam', 1900, 'Adds Dunking Slam: every few seconds he grabs a husk and dunks it into the road, hurting everything round it.', 'chains', {
          add: { dunk: ab(30, 5000, { kind: 'splash', radius: 70, color: 0xd8283a, shape: 'crater' }, 'Dunking Slam.', { name: 'Dunking Slam', dtype: 'blast', gesture: 'f', rider: { stun: 1000 } }) },
        }),
        up('No Mercy', 4600, 'Everything ×2. Uppercuts come twice as often.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, uppercut: { cooldownMult: 0.5 } },
        }),
        up('Street King', 13500, 'Everything ×3.', 'crown', {
          mods: { '*': { damageMult: 3 } },
        }),
      ]),
      path('Whirlwind', 'Kicks and sugar storms', [
        up('Whirlwind Kick', 220, 'Adds Whirlwind Kick: a spinning kick round the tower.', 'orbit', {
          add: { kick: ab(5, 1400, { kind: 'nova', radius: 110, color: 0xff8fb8 }, 'Whirlwind Kick.', { name: 'Whirlwind Kick', dtype: 'blast', gesture: 'e' }) },
        }),
        up('Wider Spin', 650, 'The kick reaches farther and hits harder.', 'motes', {
          mods: { kick: { areaMult: 1.3, damageAdd: 3 } },
        }),
        up('Unceasing', 2200, 'ABILITY — Unceasing: the cane stalks fire sugar blasts all down the road, and every attack comes faster for a while.', 'horns', {
          active: { name: 'Unceasing', desc: 'The tower attacks far faster for a while.', cooldown: 30000, cast: ab(0, 0, { kind: 'overclock', ms: 6000, fireRateMult: 2, damageMult: 1.3, color: 0xff2a2a }, 'Unceasing.', { name: 'Unceasing', gesture: 'q' }) },
        }),
        up('Sugar Storm', 6000, 'Everything ×2.5. The stalks keep firing sugar onto the road.', 'bees', {
          mods: { '*': { damageMult: 2.5 } },
          add: { blasts: ab(6, 900, { kind: 'bolt', look: 'orb', color: 0xff8fb8, speed: 420, lob: true, splash: 40, splashMult: 0.6 }, 'Sugar blast.', { name: 'Sugar Blast', dtype: 'blast', gesture: 'q' }) },
        }),
        up('Rainbow Rush', 15000, 'Everything ×3. Kicks come twice as often, and Unceasing lasts longer and burns hotter.', 'crown', {
          mods: { '*': { damageMult: 3 }, kick: { cooldownMult: 0.5 } },
          active: { name: 'Unceasing', desc: 'The tower attacks far faster and harder for a long while.', cooldown: 30000, cast: ab(0, 0, { kind: 'overclock', ms: 9000, fireRateMult: 2.5, damageMult: 1.6, color: 0xff2a2a }, 'Unceasing.', { name: 'Unceasing', gesture: 'q' }) },
        }),
      ]),
      path('Siphon', 'Sugar drawn out of them', [
        up('Sugar Siphon', 240, 'Adds Sugar Siphon: a thrown vortex that slows what it hits.', 'crystals', {
          add: { siphon: ab(7, 2200, { kind: 'bolt', look: 'orb', color: 0xd84c86, speed: 460, splash: 50, splashMult: 0.6 }, 'Sugar Siphon.', { name: 'Sugar Siphon', dtype: 'magic', gesture: 'r', rider: { slow: { mult: 0.55, ms: 2500 } } }) },
        }),
        up('Long Throw', 700, 'The tower reaches farther, and the vortex blasts wider.', 'scope', {
          range: 1.3,
          mods: { siphon: { areaMult: 1.3 } },
        }),
        up('Sugar Crash', 2100, 'Siphoned husks take more from everything.', 'eye', {
          mods: { siphon: { rider: { weaken: { mult: 1.2, ms: 3000 } } } },
        }),
        up('Grit', 5200, 'Everything ×2. Everything fires a little faster.', 'antenna', {
          mods: { '*': { damageMult: 2, cooldownMult: 0.85 } },
        }),
        up('Undying', 14000, 'Everything ×3. The vortex slows harder.', 'crown', {
          mods: { '*': { damageMult: 3 }, siphon: { rider: { slow: { mult: 0.4, ms: 3000 } } } },
        }),
      ]),
    ],
  },
};
