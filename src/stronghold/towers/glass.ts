import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Glass (element id `glass`). */
export const GLASS_TOWERS: Record<string, TowerDef> = {
  glass: {
    cost: 250, range: 175, role: 'attack', body: { kind: 'ground' },
    blurb: 'A mosaic of stained glass with shards drifting round it. It blows glass bulbs that burst into splinters, hangs forged glass weapons at its back, and every so often throws a husk clean out through a pane.',
    traits: {},
    signature: { name: 'Glass Blow', desc: 'Glass Blow bulbs burst into three splinters when they hit, catching husks behind the first.' },
    attacks: {
      blow: ab(12, 1300, { kind: 'bolt', look: 'orb', color: 0x7fd8d0, speed: 420, splash: 45, splashMult: 0.45 }, 'Glass Blow: a blown bulb that bursts into splinters.', { name: 'Glass Blow', dtype: 'sharp', gesture: 'click' }),
      shards: ab(4, 1300, { kind: 'bolt', look: 'shard', color: 0xf2b33d, speed: 480, count: 3, spread: 120, pierce: 1 }, 'Splinters: three glass shards thrown out evenly.', { name: 'Splinters', dtype: 'sharp', gesture: 'click' }),
    },
    paths: [
      path('Glassblower', 'Bulbs and splinters', [
        up('Thicker Glass', 190, 'Glass Blow +6 and bursts wider.', 'crystals', {
          mods: { blow: { damageAdd: 6, areaMult: 1.25 } },
        }),
        up('Lead Crystal', 560, 'Splinters +3 and pass through one more husk.', 'sparks', {
          mods: { shards: { damageAdd: 3, pierceAdd: 1 } },
        }),
        up('Mosaic Burst', 1700, 'Five splinters a burst, and they bleed husks.', 'motes', {
          mods: { shards: { countAdd: 2, rider: { bleed: 3000 } } },
        }),
        up('Furnace Fresh', 4600, 'Everything ×2. Bulbs fly faster and splash harder.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, blow: { fx: { speed: 560, splashMult: 0.7 } } },
        }),
        up('Cathedral Window', 13500, 'Everything ×3. Every bulb is a cluster of three.', 'crown', {
          mods: { '*': { damageMult: 3 }, blow: { countAdd: 2 } },
        }),
      ]),
      path('Forge', 'Glass weapons and the rush', [
        up('Forged Blade', 230, 'Adds the Blade: a long ranged slash of glass.', 'gears', {
          add: { blade: ab(16, 2600, { kind: 'line', length: 220, width: 34, color: 0x4fb3e8 }, 'Blade: a long ranged slash.', { name: 'Blade', dtype: 'sharp', gesture: 'e' }) },
        }),
        up('Forged Mace', 720, 'Adds the Mace: an area slam round the tower.', 'barrel', {
          add: { mace: ab(22, 3600, { kind: 'nova', radius: 100, color: 0xa86fe0 }, 'Mace: an area slam.', { name: 'Mace', rider: { stun: 300 }, gesture: 'e' }) },
        }),
        up('Glorious Purpose', 2400, 'ABILITY — Glorious Purpose: every attack fires far faster for a while.', 'halo', {
          active: { name: 'Glorious Purpose', desc: 'For 6s the tower attacks twice as fast and hits harder.', cooldown: 30000, cast: ab(0, 0, { kind: 'rally', radius: 1, ms: 6000, fireRateMult: 2, damageMult: 1.3, color: 0x7fd8d0 }, 'The rush.', { gesture: 'q' }) },
        }),
        up('Orbiting Shards', 5800, 'Everything ×2.5. Broken weapons orbit the tower, stabbing husks that pass.', 'orbit', {
          mods: { '*': { damageMult: 2.5 } },
          add: { orbit: ab(10, 400, { kind: 'aura', radius: 70, color: 0xf07ab8, look: 'orbit' }, 'Orbiting Shards: shattered weapons circling the tower.', { name: 'Orbiting Shards', gesture: 'q' }) },
        }),
        up('Armoury of Glass', 15500, 'Everything ×3. Glorious Purpose lasts 10s and triples the attack rate.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Glorious Purpose', desc: 'For 10s the tower attacks three times as fast and hits harder.', cooldown: 30000, cast: ab(0, 0, { kind: 'rally', radius: 1, ms: 10000, fireRateMult: 3, damageMult: 1.5, color: 0x7fd8d0 }, 'The rush.', { gesture: 'q' }) },
        }),
      ]),
      path('Defenestrate', 'Shards embedded and husks thrown out', [
        up('Embedded Shards', 210, 'Splinters leave husks brittle: every hit on them lands harder.', 'chains', {
          mods: { shards: { rider: { brittle: { add: 2, ms: 6000 } } } },
        }),
        up('Temper', 640, 'Everything recharges faster: refining fire in the glass.', 'antenna', {
          mods: { '*': { cooldownMult: 0.8 } },
        }),
        up('Defenestrate', 2000, 'Adds Defenestrate: a husk is thrown back out through the glass.', 'eye', {
          add: { throw: ab(40, 5000, { kind: 'bolt', look: 'shard', color: 0xeafffb, speed: 520, size: 1.4 }, 'Defenestrate: grabbed and thrown out through the wall.', { name: 'Defenestrate', rider: { banish: 0.35, brittle: { add: 4, ms: 8000 } }, gesture: 'f' }) },
        }),
        up('Shattered Panes', 4900, 'Everything ×2. Brittle lasts longer and bites deeper.', 'scope', {
          mods: { '*': { damageMult: 2 }, shards: { rider: { brittle: { add: 4, ms: 9000 } } } },
        }),
        up('Through the Window', 14000, 'Everything ×3. Defenestrate always throws a husk out.', 'crown', {
          mods: { '*': { damageMult: 3 }, throw: { rider: { banish: 1, brittle: { add: 6, ms: 10000 } } } },
        }),
      ]),
    ],
  },
};
