import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Pain (element id `sugar`). */
export const SUGAR_TOWERS: Record<string, TowerDef> = {
  sugar: {
    cost: 240, range: 130, role: 'attack', body: { kind: 'ground' },
    blurb: 'A red boxer with wild spiked hair, an eyepatch and a black eye. He stands by the road with his gloves up and hits anything that walks past, as hard as he has ever been hit.',
    traits: {},
    signature: { name: 'Bout', desc: 'Crackling red fists, and a heavy sucker punch that stuns the husk for a moment.' },
    attacks: {
      bout: ab(6, 420, { kind: 'bolt', look: 'orb', color: 0xff2a2a, speed: 620 }, 'Bout: a crackling red fist.', { name: 'Bout', dtype: 'blast', gesture: 'click' }),
      sucker: ab(12, 1800, { kind: 'splash', radius: 32, color: 0xff5a4a, shape: 'strike' }, 'A sucker punch: the husk is stunned.', { name: 'Sucker Punch', dtype: 'blast', gesture: 'click', rider: { stun: 500 } }),
    },
    paths: [
      path('Barrage', 'More punches, harder punches', [
        up('Heavy Gloves', 200, 'Fists hit harder.', 'sparks', {
          mods: { bout: { damageAdd: 3 } },
        }),
        up('Desperation', 600, 'Fists come faster.', 'banner', {
          mods: { bout: { cooldownMult: 0.7 } },
        }),
        up('Shoulder Check', 1900, 'Adds Leap Slam: every few seconds he slams the road beside a husk, hurting and stunning everything round it.', 'chains', {
          add: { slam: ab(30, 5000, { kind: 'splash', radius: 72, color: 0xd8283a, shape: 'crater' }, 'Leap Slam.', { name: 'Leap Slam', dtype: 'blast', gesture: 'f', rider: { stun: 1000 } }) },
        }),
        up('Combo King', 4600, 'Everything ×2. Sucker punches come twice as often.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, sucker: { cooldownMult: 0.5 } },
        }),
        up('Undisputed', 13500, 'Everything ×3.', 'crown', {
          mods: { '*': { damageMult: 3 } },
        }),
      ]),
      path('Scream', 'Pain let out on everyone near', [
        up('Scream of Pain', 220, 'Adds a scream that hurts every husk round the tower.', 'orbit', {
          add: { scream: ab(5, 1400, { kind: 'nova', radius: 115, color: 0xff2a2a }, 'Scream of Pain.', { name: 'Scream of Pain', dtype: 'magic', gesture: 'r' }) },
        }),
        up('Louder', 650, 'The scream reaches farther and hits harder.', 'motes', {
          mods: { scream: { areaMult: 1.3, damageAdd: 3 } },
        }),
        up('Final Stand', 2200, 'ABILITY — Final Stand: consumed by pain, every attack comes much faster for a while.', 'horns', {
          active: { name: 'Final Stand', desc: 'The tower attacks far faster for a while.', cooldown: 30000, cast: ab(0, 0, { kind: 'overclock', ms: 6000, fireRateMult: 2, damageMult: 1.3, color: 0xff2a2a }, 'Final Stand.', { name: 'Final Stand', gesture: 'q' }) },
        }),
        up('Glutton for Pain', 6000, 'Everything ×2.5. Screams come more often.', 'bees', {
          mods: { '*': { damageMult: 2.5 }, scream: { cooldownMult: 0.7 } },
        }),
        up('Damnation', 15000, 'Everything ×3. Screams come twice as often, and Final Stand lasts longer and burns hotter.', 'crown', {
          mods: { '*': { damageMult: 3 }, scream: { cooldownMult: 0.5 } },
          active: { name: 'Final Stand', desc: 'The tower attacks far faster and harder for a long while.', cooldown: 30000, cast: ab(0, 0, { kind: 'overclock', ms: 9000, fireRateMult: 2.5, damageMult: 1.6, color: 0xff2a2a }, 'Final Stand.', { name: 'Final Stand', gesture: 'q' }) },
        }),
      ]),
      path('Amplifier', 'Pain planted in them', [
        up('Pain Amplifier', 240, 'Adds Pain Amplifier: a kicked wave of red energy that slows what it hits.', 'crystals', {
          add: { amp: ab(7, 2200, { kind: 'bolt', look: 'orb', color: 0xff5a4a, speed: 520, splash: 55, splashMult: 0.6 }, 'Pain Amplifier.', { name: 'Pain Amplifier', dtype: 'magic', gesture: 'e', rider: { slow: { mult: 0.55, ms: 2500 } } }) },
        }),
        up('Long Kick', 700, 'The tower reaches farther, and the wave blasts wider.', 'scope', {
          range: 1.3,
          mods: { amp: { areaMult: 1.3 } },
        }),
        up('Amplified', 2100, 'Husks the wave hits take more from everything.', 'eye', {
          mods: { amp: { rider: { weaken: { mult: 1.2, ms: 3000 } } } },
        }),
        up('Endure', 5200, 'Everything ×2. Everything fires a little faster.', 'antenna', {
          mods: { '*': { damageMult: 2, cooldownMult: 0.85 } },
        }),
        up('World of Pain', 14000, 'Everything ×3. The wave slows harder.', 'crown', {
          mods: { '*': { damageMult: 3 }, amp: { rider: { slow: { mult: 0.4, ms: 3000 } } } },
        }),
      ]),
    ],
  },
};
