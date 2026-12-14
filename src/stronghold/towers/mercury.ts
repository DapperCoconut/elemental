import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Mercury (element id `mercury`). */
export const MERCURY_TOWERS: Record<string, TowerDef> = {
  mercury: {
    cost: 250, range: 185, role: 'attack', body: { kind: 'ground' },
    blurb: 'A wobbling blob of liquid metal with bright little eyes. It flicks heavy mercury slugs down the road, and every one it lands leaves the husk poisoned and soft.',
    traits: {},
    signature: { name: 'Momentum Shot', desc: 'Momentum Shot poisons, and a poisoned husk takes more from everything.' },
    attacks: {
      shot: ab(8, 1100, { kind: 'bolt', look: 'orb', color: 0xc8d2dc, speed: 520 }, 'Momentum Shot: a heavy slug of mercury.', { name: 'Momentum Shot', dtype: 'blast', gesture: 'click', rider: { weaken: { mult: 1.1, ms: 4000 } } }),
      puddle: ab(3, 2600, { kind: 'zone', radius: 40, ms: 6000, color: 0x9aa6b2, shape: 'puddle' }, 'A mercury puddle: poisoned husks walking through take more damage.', { name: 'Mercury Puddle', dtype: 'magic', gesture: 'click', rider: { weaken: { mult: 1.1, ms: 3000 } } }),
    },
    paths: [
      path('Splatter', 'Pressure and spray', [
        up('Splatter', 200, 'Adds Splatter: a wide cone of mercury bullets.', 'motes', {
          add: { splatter: ab(4, 2600, { kind: 'bolt', look: 'bubble', color: 0xc8d2dc, speed: 480, count: 7, spread: 0.7 }, 'Splatter: a frenzied barf of mercury.', { name: 'Splatter', dtype: 'blast', gesture: 'e' }) },
        }),
        up('Steady Hand', 620, 'Splatter tightens into a narrow, harder cone.', 'scope', {
          mods: { splatter: { damageAdd: 3, countAdd: -2 } },
        }),
        up('Perfect Pressure', 1900, 'Adds the high-pressure beam: a straight line of mercury through the road.', 'sparks', {
          add: { beam: ab(26, 3400, { kind: 'line', length: 260, width: 14, color: 0xe4ecf2 }, 'Perfect Splatter: a beam of high-pressure mercury.', { name: 'Perfect Splatter', dtype: 'blast', gesture: 'e' }) },
        }),
        up('Toxic Pressure', 4800, 'Everything ×2. The beam hits poisoned husks far harder.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, beam: { rider: { weaken: { mult: 1.25, ms: 3000 } } } },
        }),
        up('Quicksilver', 14000, 'Everything ×3. The beam fires twice as often.', 'crown', {
          mods: { '*': { damageMult: 3 }, beam: { cooldownMult: 0.5 } },
        }),
      ]),
      path('Pools', 'Puddles that never dry', [
        up('Standing Pools', 220, 'Puddles last far longer and spread wider.', 'crystals', {
          mods: { puddle: { areaMult: 1.3, damageAdd: 2 } },
        }),
        up('Heavy Metal', 700, 'Husks in a puddle slog through it slowly.', 'chains', {
          mods: { puddle: { rider: { slow: { mult: 0.7, ms: 800 } } } },
        }),
        up('Extreme Metallurgy', 2300, 'ABILITY — Extreme Metallurgy: the whole road near the tower floods with mercury and spikes burst out of it.', 'halo', {
          active: { name: 'Extreme Metallurgy', desc: 'Floods the road round the tower: husks slog through it while spikes stab up at them.', cooldown: 26000, cast: ab(18, 0, { kind: 'nova', radius: 170, color: 0xb8c4ce }, 'Mercury floods the road.', { name: 'Extreme Metallurgy', rider: { slow: { mult: 0.5, ms: 4000 } }, gesture: 'q' }) },
        }),
        up('Mercury Shark', 6000, 'Everything ×2.5. A shark of mercury swims the pools and bites husks near the tower.', 'orbit', {
          mods: { '*': { damageMult: 2.5 } },
          add: { shark: ab(14, 2200, { kind: 'splash', radius: 50, color: 0xd6dee6, shape: 'geyser' }, 'Mercury Shark: it jumps out of the floor and bites.', { name: 'Mercury Shark', dtype: 'sharp', gesture: 'q' }) },
        }),
        up('Liquid Floor', 15500, 'Everything ×3. Extreme Metallurgy floods wider and hits harder.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Extreme Metallurgy', desc: 'Floods the road far round the tower: husks slog through it while spikes stab up at them.', cooldown: 26000, cast: ab(50, 0, { kind: 'nova', radius: 220, color: 0xb8c4ce }, 'Mercury floods the road.', { name: 'Extreme Metallurgy', rider: { slow: { mult: 0.45, ms: 5000 } }, gesture: 'q' }) },
        }),
      ]),
      path('Melt', 'The body that will not stay solid', [
        up('Slick-Slide', 240, 'Momentum Shots fly faster and pass through a husk.', 'antenna', {
          mods: { shot: { pierceAdd: 1 } },
        }),
        up('Metal Bead', 680, 'Momentum Shots poison deeper: husks take even more from everything.', 'barrel', {
          mods: { shot: { rider: { weaken: { mult: 1.2, ms: 4000 } } } },
        }),
        up('Bead Split', 2100, 'Adds Bead Split: three mercury beads roll out and bump through the road.', 'gears', {
          add: { beads: ab(7, 1800, { kind: 'bolt', look: 'orb', color: 0xb8c4ce, speed: 300, count: 3, spread: 0.6, pierce: 2 }, 'Bead Split: three rolling beads.', { name: 'Bead Split', dtype: 'blast', gesture: 'e' }) },
        }),
        up('Runes of Melt', 5000, 'Everything ×2. The beads poison what they roll over: everything hits it harder.', 'eye', {
          mods: { '*': { damageMult: 2 }, beads: { rider: { weaken: { mult: 1.2, ms: 4000 } } } },
        }),
        up('Quicksilver Heart', 14500, 'Everything ×3. Shots fire twice as often.', 'crown', {
          mods: { '*': { damageMult: 3 }, shot: { cooldownMult: 0.5 } },
        }),
      ]),
    ],
  },
};
