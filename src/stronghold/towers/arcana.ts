import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Magic (element id `arcana`; `magic` is Math's tower). */
export const ARCANA_TOWERS: Record<string, TowerDef> = {
  arcana: {
    cost: 175, range: 220, role: 'attack', body: { kind: 'ground' },
    blurb: 'A wizard in a tall starry hat who casts all five base elements. Bolts of every element, a little familiar that fights beside them, and realms that swallow the road.',
    signature: { name: 'Elemental Crux', desc: 'Every Crux bolt leaves its husk exposed for 1s: the next element finds the gap.' },
    traits: {},
    attacks: {
      crux: ab(13, 700, { kind: 'bolt', texture: 'proj-fire', color: 0xb08cff, speed: 560 }, 'Elemental Crux: a bolt of fire.', { name: 'Elemental Crux', rider: { expose: 1000 } }),
    },
    paths: [
      path('Spellbook', 'The big spells of every element', [
        up('Phoenix Feather', 170, 'Crux bolts +7 and fly faster.', 'motes', {
          mods: { crux: { damageAdd: 7, fx: { speed: 720 } } },
        }),
        up('Water Burst', 520, 'Adds Water Burst: sixteen water shots burst out round the tower.', 'orbit', {
          add: { burst: ab(9, 4200, { kind: 'bolt', texture: 'proj-water', color: 0x2a9ce8, speed: 460, count: 16, spread: Math.PI * 2 }, 'Water Burst: sixteen shots in every direction.', { name: 'Water Burst', gesture: 'e' }) },
        }),
        up('Air Tornado', 1700, 'Adds Air Tornado: a tornado rolls down the road, slowing and grinding husks.', 'wings', {
          add: { tornado: ab(30, 6000, { kind: 'line', length: 220, width: 60, color: 0xaad8ff }, 'Air Tornado: the wind carries them back.', { name: 'Air Tornado', rider: { slow: { mult: 0.6, ms: 1500 } }, gesture: 'e' }) },
        }),
        up('Grimoire', 4700, 'Everything ×2. Crux bolts pierce a husk.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, crux: { pierceAdd: 1 } },
        }),
        up('Archmage', 13500, 'Everything ×3. Hits crit: 25% for ×2.5.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          traits: { crit: { chance: 0.25, mult: 2.5 } },
        }),
      ]),
      path('Teleportation', 'Realms that swallow the road', [
        up('Volcano', 230, 'Adds Volcano: lava runs over the road where husks walk.', 'spikes', {
          add: { lava: ab(6, 4000, { kind: 'zone', radius: 70, ms: 4000, color: 0xff5a0f, shape: 'lava' }, 'Volcano: a lava river on the road.', { name: 'Volcano', gesture: 'q' }) },
        }),
        up('Ocean', 640, 'Adds Ocean: a wave crashes down the road, slowing husks 40%.', 'orbit', {
          add: { wave: ab(22, 5000, { kind: 'line', length: 240, width: 70, color: 0x2a9ce8 }, 'Ocean: a wave down the road.', { name: 'Ocean', rider: { slow: { mult: 0.6, ms: 2000 } }, gesture: 'q' }) },
        }),
        up('Cave', 1900, 'ABILITY — Cave: stalagmites fall on every husk in range for 260 and stun them.', 'crystals', {
          active: { name: 'Cave', desc: 'Stalagmites fall on every husk in range: 260 and a long slow.', cooldown: 30000, cast: ab(260, 0, { kind: 'splash', radius: 220, color: 0xa8865a, shape: 'ring' }, 'The ceiling comes down.', { rider: { slow: { mult: 0.3, ms: 2500 } } }) },
        }),
        up('Jungle', 4800, 'Everything ×2. Vines hold husks: they take ×1.2 from everything.', 'roots', {
          mods: { '*': { damageMult: 2 }, lava: { rider: { weaken: { mult: 1.2, ms: 2500 } } } },
        }),
        up('Five Realms', 13000, 'ABILITY — Five Realms: every husk on the map is swept through all five realms for 600.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Five Realms', desc: 'Volcano, ocean, jungle, desert and cave in turn: every husk on the map takes 600 and is slowed 50% for 3s.', cooldown: 45000, global: true, cast: ab(600, 0, { kind: 'field', color: 0x7a4ad0 }, 'The arena turns inside out.', { rider: { slow: { mult: 0.5, ms: 3000 } } }) },
        }),
      ]),
      path('Familiar', 'A small copy of an element at the tower\'s side', [
        up('Familiar', 240, 'Adds the Familiar: a little fire spirit that runs down the road and burns husks.', 'halo', {
          add: { familiar: ab(14, 3000, { kind: 'minion', hits: 4, speed: 240, ms: 4000, color: 0xff6a1a, look: 'ghost', size: 0.8 }, 'The familiar joins the fight.', { name: 'Familiar', gesture: 'f' }) },
        }),
        up('Rescue Beam', 650, 'Familiar hits +60% and comes back 25% sooner.', 'motes', {
          mods: { familiar: { damageMult: 1.6, cooldownMult: 0.75 } },
        }),
        up('Meditate', 1900, 'Everything comes 25% sooner: mana drifts in to the tower.', 'lantern', {
          mods: { '*': { cooldownMult: 0.75 } },
        }),
        up('Wisp Bond', 5000, 'Everything ×2.5. The familiar burns husks it touches.', 'gold-trim', {
          mods: { '*': { damageMult: 2.5 }, familiar: { rider: { expose: 2000 } } },
        }),
        up('Five Familiars', 14000, 'Everything ×3. The familiar runs out twice as often.', 'crown', {
          mods: { '*': { damageMult: 3 }, familiar: { cooldownMult: 0.5 } },
        }),
      ]),
    ],
  },
};
