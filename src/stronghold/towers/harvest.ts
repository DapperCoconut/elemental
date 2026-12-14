import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Harvest (element id `harvest`). */
export const HARVEST_TOWERS: Record<string, TowerDef> = {
  harvest: {
    cost: 260, range: 180, role: 'attack', body: { kind: 'ground' },
    blurb: 'A cultist in a wendigo skull hung with charms. It throws purple seeds down the road, and the ones that miss take root and wait for the next husk.',
    traits: {},
    signature: { name: 'Sow Corruption', desc: 'Seeds that hit nothing plant themselves on the road and bite what walks over them.' },
    attacks: {
      sow: ab(9, 1150, { kind: 'bolt', look: 'orb', color: 0x9a4fd6, speed: 480 }, 'Sow Corruption: a purple seed.', { name: 'Sow Corruption', dtype: 'magic', gesture: 'click' }),
      bramble: ab(5, 3000, { kind: 'trap', count: 1, hits: 4, ms: 12000, color: 0x9a4fd6, look: 'seed' }, 'A purple plant on the road: its thorns bite husks that walk over it.', { name: 'Bramble', dtype: 'sharp', gesture: 'click' }),
    },
    paths: [
      path('Corruption', 'Purple plants and what they become', [
        up('Thorns', 210, 'Brambles grow thicker: more bites before they wither.', 'roots', {
          mods: { bramble: { damageAdd: 2 } },
        }),
        up('Lashing Bud', 640, 'Adds the stage-three bud: a fanged whip that lashes husks near the tower.', 'spikes', {
          add: { lash: ab(10, 1300, { kind: 'line', length: 110, width: 16, color: 0xd9a6ff }, 'Lashing Bud: a whip of thorns.', { name: 'Lashing Bud', dtype: 'sharp', gesture: 'click' }) },
        }),
        up('Spitter Bloom', 2000, 'A Ritual turns a bramble into an amalgam: a toothed bloom that spits thorns on its own.', 'leaves', {
          add: { spitter: ab(7, 9000, { kind: 'sentry', ms: 14000, max: 1, attackMs: 900, range: 190, color: 0x9a4fd6, look: 'hive' }, 'Spitter Bloom: a corrupted bloom that spits thorns.', { name: 'Spitter Bloom', dtype: 'sharp', gesture: 'r' }) },
        }),
        up('Twin Heads', 5000, 'Everything ×2. The bloom grows a second head.', 'gold-trim', {
          mods: { '*': { damageMult: 2 } },
        }),
        up('Thorn Storm', 14500, 'Everything ×3. Spitter blooms spit twice as often.', 'crown', {
          mods: { '*': { damageMult: 3 }, spitter: { cooldownMult: 0.5 } },
        }),
      ]),
      path('Ritual', 'Red seeds, the knife in the ground, the Egg', [
        up('Seed Mortar', 230, 'Adds Seed Mortar: red seeds that burst where they land.', 'skull', {
          add: { mortar: ab(9, 2800, { kind: 'splash', radius: 46, color: 0xd8343a }, 'Seed Mortar: a red seed bursts on the road.', { name: 'Seed Mortar', dtype: 'blast', gesture: 'e' }) },
        }),
        up('Blister Pods', 700, 'Red seeds that miss become landmines on the road.', 'bones', {
          add: { pods: ab(18, 4600, { kind: 'trap', count: 2, hits: 1, ms: 11000, color: 0xd8343a, look: 'mine', blast: 60 }, 'Blister Pods: red landmines.', { name: 'Blister Pods', dtype: 'blast', gesture: 'e' }) },
        }),
        up('Egg of Fate', 2300, 'ABILITY — Egg of Fate: the Being of Shadows rises by the tower and tears at every husk near it.', 'runes', {
          active: { name: 'Egg of Fate', desc: 'The Being of Shadows rises: husks near the tower are slashed and held in place.', cooldown: 28000, cast: ab(22, 0, { kind: 'nova', radius: 170, color: 0x2a2236 }, 'The Being of Shadows rises.', { name: 'Egg of Fate', rider: { stun: 1200 }, gesture: 'q' }) },
        }),
        up('Mortar Amalgam', 6000, 'Everything ×2.5. Seed Mortar leaves flaming saws spinning where it lands.', 'flame', {
          mods: { '*': { damageMult: 2.5 } },
          add: { saws: ab(4, 3200, { kind: 'zone', radius: 46, ms: 2500, color: 0xffa23a }, 'Flaming saws shred husks in the blast.', { name: 'Flaming Saws', dtype: 'sharp', gesture: 'r', rider: { burn: 1500 } }) },
        }),
        up('Fed Egg', 15500, 'Everything ×3. The Being rises wider, bites harder and holds longer.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Egg of Fate', desc: 'The Being of Shadows rises: husks far round the tower are bitten and held in place.', cooldown: 28000, cast: ab(60, 0, { kind: 'nova', radius: 220, color: 0x2a2236 }, 'The Being of Shadows rises.', { name: 'Egg of Fate', rider: { stun: 2000 }, gesture: 'q' }) },
        }),
      ]),
      path('Harvest', 'The knife, pollen and fear', [
        up('Harvest', 240, 'Adds Harvest: the knife dashes through the first husks on the road.', 'horns', {
          add: { reap: ab(14, 2400, { kind: 'line', length: 130, width: 18, color: 0xb8c0c8 }, 'Harvest: a dash of the knife.', { name: 'Harvest', dtype: 'sharp', gesture: 'f' }) },
        }),
        up('Pollen', 680, 'Harvest scatters pollen: pollinated husks take more from everything.', 'motes', {
          mods: { reap: { rider: { weaken: { mult: 1.2, ms: 4000 } } } },
        }),
        up('Fear', 2100, 'The knife jumpscares: cut husks stumble backward, slowed.', 'eye', {
          mods: { reap: { rider: { weaken: { mult: 1.2, ms: 4000 }, slow: { mult: 0.55, ms: 1800 } } } },
        }),
        up('The Mimic', 5200, 'Everything ×2. A Mimic crawls down the road on its hands and tears through husks.', 'chains', {
          mods: { '*': { damageMult: 2 } },
          add: { mimic: ab(16, 5200, { kind: 'minion', hits: 5, speed: 150, ms: 9000, color: 0x15101a, look: 'spider' }, 'The Mimic: it walks on its hands.', { name: 'The Mimic', dtype: 'sharp', gesture: 'r' }) },
        }),
        up('Sanguine Harvest', 14500, 'Everything ×3. The knife strikes twice as often.', 'crown', {
          mods: { '*': { damageMult: 3 }, reap: { cooldownMult: 0.5 } },
        }),
      ]),
    ],
  },
};
