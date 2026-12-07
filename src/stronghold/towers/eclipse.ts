import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Eclipse (element id `eclipse`). */
export const ECLIPSE_TOWERS: Record<string, TowerDef> = {
  eclipse: {
    cost: 210, range: 150, role: 'attack', body: { kind: 'ground' },
    blurb: 'A brawler whose face is half sun, half moon. Twin sun daggers that shred whatever is close, a lunar claymore that cleaves a wide arc, and a true form that turns him into a four-armed sun or an armoured knight.',
    signature: { name: 'Sun & Lunar Marks', desc: 'Sun Strikes leave husks taking ×1.1 from everything for 2s; Lunar Cleave chills them.' },
    traits: { focus: { per: 1, cap: 8 } },
    attacks: {
      sun: ab(4, 220, { kind: 'splash', radius: 34, color: 0xffc24a, shape: 'strike' }, 'Sun Strikes: a very fast flurry of dagger hits.', { name: 'Sun Strikes', range: 0.6, rider: { weaken: { mult: 1.1, ms: 2000 } } }),
      moon: ab(20, 1500, { kind: 'nova', radius: 90, color: 0xb8c8ec }, 'Lunar Cleave: a slow, wide sweep of the claymore.', { name: 'Lunar Cleave', rider: { frost: 1 }, gesture: 'click' }),
    },
    paths: [
      path('Sun', 'Daggers, fire and true damage', [
        up('Sharper Daggers', 170, 'Sun Strikes +3 and strike faster.', 'sparks', {
          mods: { sun: { damageAdd: 3, cooldownMult: 0.85 } },
        }),
        up('Mask of Light', 520, 'Everything ×1.25, and Sun Strikes set husks alight.', 'sun', {
          mods: { '*': { damageMult: 1.25 }, sun: { rider: { weaken: { mult: 1.1, ms: 2000 }, burn: 2000 } } },
        }),
        up('Path of Flame', 1500, 'Adds Path of Flame: a burning dash that scorches a line of husks.', 'flame', {
          add: { flame: ab(26, 4500, { kind: 'line', length: 220, width: 34, color: 0xff8a2a }, 'Path of Flame: a looping, burning run.', { name: 'Path of Flame', rider: { burn: 3000 }, gesture: 'f' }) },
        }),
        up('Solar Blast', 4400, 'Everything ×2. Sun Strikes turn to magic damage and leave husks exposed.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, sun: { dtype: 'magic', rider: { weaken: { mult: 1.15, ms: 2500 }, burn: 2000, expose: 2000 } } },
        }),
        up('Four-Armed Sun', 13000, 'Everything ×3. Sun Strikes twice as fast; Path of Flame burns hotter.', 'crown', {
          mods: { '*': { damageMult: 3 }, sun: { cooldownMult: 0.5 }, flame: { areaMult: 1.3, rider: { burn: 5000 } } },
        }),
      ]),
      path('Penumbra', 'Both halves of the face at once', [
        up('Barrage', 230, 'Adds Barrage: three dashing bursts and a heavy finishing stab.', 'banner', {
          add: { barrage: ab(30, 5000, { kind: 'splash', radius: 60, color: 0xe8a33a, shape: 'strike' }, 'Barrage: three bursts and a heavy stab.', { name: 'Barrage', rider: { weaken: { mult: 1.2, ms: 4000 } }, gesture: 'e' }) },
        }),
        up('Temporal Shift', 680, 'Everything strikes faster: swapping kits mid-swing.', 'orbit', {
          mods: { '*': { cooldownMult: 0.8 } },
        }),
        up('Penumbra', 2200, 'ABILITY — Penumbra: become the true self for 10s, far faster and stronger.', 'halo', {
          active: { name: 'Penumbra', desc: 'For 10s the tower attacks twice as fast and hits ×1.5 harder.', cooldown: 34000, selfBuff: { ms: 10000, fireRateMult: 2, damageMult: 1.5 } },
        }),
        up('Blood Moon', 5400, 'Everything ×2.5. Every attack bleeds.', 'horns', {
          mods: { '*': { damageMult: 2.5, rider: { bleed: 2000 } } },
        }),
        up('True Self', 14500, 'Everything ×3. Penumbra lasts 14s and opens with a blast of sun and moon.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Penumbra', desc: 'A 160px blast of sun and moon, then for 14s the tower attacks twice as fast and hits ×2 harder.', cooldown: 34000, selfBuff: { ms: 14000, fireRateMult: 2, damageMult: 2 }, cast: ab(160, 0, { kind: 'nova', radius: 160, color: 0xe8a33a }, 'The true self wakes.', { rider: { burn: 3000, frost: 3 }, gesture: 'q' }) },
        }),
      ]),
      path('Moon', 'The claymore, frost and shields', [
        up('Heavier Claymore', 210, 'Lunar Cleave +12 and reaches further.', 'moon', {
          mods: { moon: { damageAdd: 12, areaMult: 1.2 } },
        }),
        up('Mask of Dusk', 620, 'Lunar Cleave chills harder and breaks armour.', 'shield', {
          mods: { moon: { rider: { frost: 2, corrode: 2000 } } },
        }),
        up('Moonleap', 1800, 'Adds Moonleap: a leap onto the road and a crashing slam.', 'wings', {
          add: { leap: ab(44, 5500, { kind: 'splash', radius: 90, color: 0xb8c8ec, delayMs: 400, shape: 'crater' }, 'Moonleap: leap and slam down.', { name: 'Moonleap', range: 1.4, rider: { stun: 600 }, gesture: 'f' }) },
        }),
        up('Icy Shrapnel', 4800, 'Everything ×2. Frosted husks shatter for ×1.5.', 'crystals', {
          mods: { '*': { damageMult: 2 }, moon: { rider: { frost: 3, corrode: 2000 } } },
          traits: { shatter: 1.5 },
        }),
        up('Armoured Knight', 13500, 'Everything ×3. Lunar Cleave sweeps a huge arc; Moonleap stuns longer.', 'crown', {
          mods: { '*': { damageMult: 3 }, moon: { areaMult: 1.4 }, leap: { rider: { stun: 1200 } } },
        }),
      ]),
    ],
  },
};
