import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Forsake (element id `forsake`). */
export const FORSAKE_TOWERS: Record<string, TowerDef> = {
  forsake: {
    cost: 260, range: 110, role: 'attack', body: { kind: 'ground' },
    blurb: 'A horned knight in black infernal armour with a huge dark drill. He stands by the road digging, and grinds into anything that walks close enough.',
    traits: {},
    signature: { name: 'Infernal Drill', desc: 'Grinds the nearest husk with constant damage.' },
    attacks: {
      drill: ab(3, 160, { kind: 'beam', color: 0xff3a1a, width: 6, ms: 160 }, 'Infernal Drill: constant grinding damage up close.', { name: 'Infernal Drill', dtype: 'sharp', gesture: 'click' }),
      dynamite: ab(14, 2600, { kind: 'bolt', look: 'orb', color: 0xc81e1e, speed: 380, lob: true, splash: 70, splashMult: 0.8 }, 'Dynamite: a lobbed stick that blasts a crater.', { name: 'Dynamite', dtype: 'blast', gesture: 'e' }),
    },
    paths: [
      path('Deep Dig', 'Down toward hell', [
        up('Tempered Bit', 200, 'The drill grinds harder.', 'sparks', {
          mods: { drill: { damageAdd: 2 } },
        }),
        up('Pressure', 650, 'Husks the drill grinds are slowed by the weight of the deep.', 'bricks', {
          mods: { drill: { rider: { slow: { mult: 0.65, ms: 1200 } } } },
        }),
        up('Crawl of Sins', 2000, 'Adds Crawl of Sins: hellfire hands claw up out of the road and hold husks in place.', 'chains', {
          add: { hands: ab(10, 4200, { kind: 'zone', radius: 60, ms: 2200, color: 0xff5a1a, shape: 'lava', pull: 40 }, 'Crawl of Sins.', { name: 'Crawl of Sins', dtype: 'magic', gesture: 'f', rider: { stun: 900 } }) },
        }),
        up('Ore Seam', 4800, 'Everything ×2. The drill reaches farther.', 'gold-trim', {
          range: 1.2,
          mods: { '*': { damageMult: 2 } },
        }),
        up('Core of Hell', 14000, 'Everything ×3. The hands come up more often.', 'horns', {
          mods: { '*': { damageMult: 3 }, hands: { cooldownMult: 0.6 } },
        }),
      ]),
      path('Demolition', 'Dynamite and minecarts', [
        up('Longer Fuse', 220, 'Dynamite blasts wider.', 'barrel', {
          mods: { dynamite: { areaMult: 1.3 } },
        }),
        up('Batted Stick', 700, 'Dynamite comes faster and hits harder.', 'sparks', {
          mods: { dynamite: { cooldownMult: 0.7, damageAdd: 8 } },
        }),
        up('Predestination', 2300, 'ABILITY — Predestination: a minecart full of dynamite races down the road, blowing up all the way along.', 'gears', {
          active: { name: 'Predestination', desc: 'A loaded minecart blasts all down the road.', cooldown: 25000, cast: ab(40, 0, { kind: 'line', length: 420, width: 50, color: 0xc81e1e }, 'Predestination.', { name: 'Predestination', dtype: 'blast', gesture: 'r' }) },
        }),
        up('Blasting Crew', 6200, 'Everything ×2.5. Dynamite comes twice as often.', 'flame', {
          mods: { '*': { damageMult: 2.5 }, dynamite: { cooldownMult: 0.5 } },
        }),
        up('Own Making', 15500, 'Everything ×3. The ability opens a burning hole in the road where the cart stops.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Hell of Your Own Making', desc: 'A loaded minecart down the road, then a burning hole where it stops.', cooldown: 25000, cast: ab(60, 0, { kind: 'zone', radius: 90, ms: 5000, color: 0x7a0a0a, shape: 'lava', pull: 60 }, 'Hell of Your Own Making.', { name: 'Hell of Your Own Making', dtype: 'magic', gesture: 'q' }) },
        }),
      ]),
      path('Sinner', 'Eyes that burn redder', [
        up('Red Eyes', 240, 'The drill spins faster.', 'eye', {
          mods: { drill: { cooldownMult: 0.8 } },
        }),
        up('Sharper Bit', 720, 'The drill reaches farther and grinds harder.', 'spikes', {
          range: 1.25,
          mods: { drill: { damageAdd: 3 } },
        }),
        up('Doubled Pressure', 2100, 'Husks the drill grinds take more from everything.', 'skull', {
          mods: { drill: { rider: { weaken: { mult: 1.2, ms: 2500 } } } },
        }),
        up('Hellfire', 5400, 'Everything ×2. Everything fires a little faster.', 'cape', {
          mods: { '*': { damageMult: 2, cooldownMult: 0.85 } },
        }),
        up('Forsaken', 14500, 'Everything ×3. The drill slows harder.', 'crown', {
          mods: { '*': { damageMult: 3 }, drill: { rider: { slow: { mult: 0.45, ms: 1600 } } } },
        }),
      ]),
    ],
  },
};
