import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Alkaline (element id `alkaline`). */
export const ALKALINE_TOWERS: Record<string, TowerDef> = {
  alkaline: {
    cost: 260, range: 160, role: 'attack', body: { kind: 'ground' },
    blurb: 'Half bleach white, half acid green. It throws a bleach cube into the husks and builds itself a state by the road: a dictatorship down one path, an anarchy down another, and walls of troops down the third.',
    traits: {},
    signature: { name: 'Bleach Cube', desc: 'A sharp white cube that smashes the front husk.' },
    attacks: {
      cube: ab(9, 760, { kind: 'bolt', look: 'orb', color: 0xf6f8fb, speed: 520 }, 'Bleach Cube: a sharp white cube.', { name: 'Bleach Cube', dtype: 'blast', gesture: 'click' }),
    },
    paths: [
      path('Anarchy', 'Spears, rockets and fire', [
        up('Acid Spear', 230, 'Adds the Acid Spear: a dark spear that marks what it hits.', 'pennant', {
          add: { spear: ab(12, 1500, { kind: 'bolt', look: 'orb', color: 0x5cff3a, speed: 720 }, 'Acid Spear.', { name: 'Acid Spear', dtype: 'blast', gesture: 'click', rider: { slow: { mult: 0.85, ms: 1500 } } }) },
        }),
        up('Rocket', 700, 'Adds a Rocket launcher beside it.', 'scope', {
          add: { rocket: ab(14, 2600, { kind: 'bolt', look: 'orb', color: 0xff7a1a, speed: 430, splash: 42, splashMult: 0.6 }, 'Rocket.', { name: 'Rocket', dtype: 'blast', gesture: 'r' }) },
        }),
        up('Rocket Battery', 2000, 'Rockets come twice as fast and reach farther.', 'sparks', {
          range: 1.25,
          mods: { rocket: { cooldownMult: 0.5 } },
        }),
        up('Torch', 5200, 'Everything ×2. Rockets set the husks on fire.', 'flame', {
          mods: { '*': { damageMult: 2 }, rocket: { rider: { burn: 3000 } } },
        }),
        up('Anarchy', 14000, 'Everything ×3. Spears slow harder.', 'crown', {
          mods: { '*': { damageMult: 3 }, spear: { rider: { slow: { mult: 0.6, ms: 2200 } } } },
        }),
      ]),
      path('Dictatorship', 'Bombs, convoys and fear', [
        up('Factory', 220, 'A factory behind it: cubes come faster.', 'banner', {
          mods: { cube: { cooldownMult: 0.75 } },
        }),
        up('Forcefield', 650, 'Cubes hit harder.', 'orbit', {
          mods: { cube: { damageAdd: 5 } },
        }),
        up('Dictatorship', 2100, 'ABILITY — Bombing Run: a plane bombs four crosshairs down the road.', 'antenna', {
          active: { name: 'Bombing Run', desc: 'Four bombs along the road.', cooldown: 28000, cast: ab(70, 0, { kind: 'splash', radius: 120, color: 0x2f7bff, shape: 'crater' }, 'Bombing Run.', { name: 'Bombing Run', dtype: 'blast', gesture: 'q' }) },
        }),
        up('Convoy', 5600, 'Everything ×2.5. Adds the Convoy: a tank shell every few seconds.', 'gold-trim', {
          mods: { '*': { damageMult: 2.5 } },
          add: { shell: ab(26, 3400, { kind: 'bolt', look: 'orb', color: 0x9cc8ff, speed: 640, splash: 46, splashMult: 0.6 }, 'Convoy shell.', { name: 'Convoy', dtype: 'blast', gesture: 'e' }) },
        }),
        up('Rule of Fear', 14500, 'Everything ×3. The Bombing Run is far bigger.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Bombing Run', desc: 'A carpet of bombs along the road.', cooldown: 28000, cast: ab(150, 0, { kind: 'splash', radius: 170, color: 0x2f7bff, shape: 'crater' }, 'Bombing Run.', { name: 'Bombing Run', dtype: 'blast', gesture: 'q' }) },
        }),
      ]),
      path('Garrison', 'Troops and walls', [
        up('Barracks', 240, 'Adds a troop of riflemen who shoot the husk at the front.', 'banner', {
          add: { rifles: ab(5, 1100, { kind: 'bolt', look: 'orb', color: 0xc2ff9a, speed: 900 }, 'Rifle volley.', { name: 'Troops', dtype: 'blast', gesture: 'e' }) },
        }),
        up('Training Ground', 680, 'The troops fire faster and hit harder.', 'chains', {
          mods: { rifles: { cooldownMult: 0.7, damageAdd: 3 } },
        }),
        up('Battle Base', 2200, 'Elite troops: volleys hit much harder.', 'horns', {
          mods: { rifles: { damageAdd: 10 } },
        }),
        up('Standpoint', 5400, 'Everything ×2. It reaches farther from behind its wall.', 'gold-trim', {
          range: 1.2,
          mods: { '*': { damageMult: 2 } },
        }),
        up('Security Center', 14000, 'Everything ×3. Volleys stagger what they hit.', 'crown', {
          mods: { '*': { damageMult: 3 }, rifles: { rider: { stun: 300 } } },
        }),
      ]),
    ],
  },
};
