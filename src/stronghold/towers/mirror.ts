import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Mirror (element id `mirror`). */
export const MIRROR_TOWERS: Record<string, TowerDef> = {
  mirror: {
    cost: 260, range: 180, role: 'control', body: { kind: 'ground' },
    blurb: 'A fragile, cracked figure of silvered glass with a blackened bone flute. Its notes open pools of shadow on the road, and dark claws reach out of them for any husk walking through.',
    traits: {},
    signature: { name: 'Beyond Flare', desc: 'Beyond Flare leaves a pool of shadow on the road: claws in it cut every husk that walks through.' },
    attacks: {
      flare: ab(6, 1400, { kind: 'zone', radius: 55, ms: 3000, color: 0x1a1622, shape: 'smoke' }, 'Beyond Flare: a pool of shadow with claws in it.', { name: 'Beyond Flare', dtype: 'sharp', gesture: 'click' }),
      shard: ab(5, 1400, { kind: 'bolt', look: 'shard', color: 0xc9d4de, speed: 460 }, 'Glass Splinter: a sliver of cracked mirror.', { name: 'Glass Splinter', dtype: 'sharp', gesture: 'click' }),
    },
    paths: [
      path('Flautist', 'Shadow pools and claws', [
        up('Deeper Notes', 200, 'Beyond Flare +4 and its pools spread wider.', 'motes', {
          mods: { flare: { damageAdd: 4, areaMult: 1.25 } },
        }),
        up('Light Repressed', 600, 'Husks in the shadow are exposed: their next hit lands harder.', 'eye', {
          mods: { flare: { rider: { expose: 2000 } } },
        }),
        up('Hollow Bone', 1800, 'Splinters fly twice as often and pass through a husk.', 'sparks', {
          mods: { shard: { cooldownMult: 0.5, pierceAdd: 1 } },
        }),
        up('Requiem', 4800, 'Everything ×2. The shadow drags at husks\' legs.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, flare: { rider: { slow: { mult: 0.7, ms: 700 } } } },
        }),
        up('The Song Beyond', 14000, 'Everything ×3. Every note opens two pools.', 'crown', {
          mods: { '*': { damageMult: 3 }, flare: { countAdd: 1 } },
        }),
      ]),
      path('Shatter', 'The floor breaks and the hand reaches', [
        up('Shatter Slam', 240, 'Adds Shatter Slam: the floor cracks round the tower.', 'crystals', {
          add: { slam: ab(16, 3800, { kind: 'nova', radius: 95, color: 0x7d8b99 }, 'Shatter Slam: a fist through the floor.', { name: 'Shatter Slam', dtype: 'blast', gesture: 'e' }) },
        }),
        up('The Black Hand', 760, 'The slam grabs: husks it hits are held still a moment.', 'chains', {
          mods: { slam: { rider: { stun: 700 } } },
        }),
        up('Mirror Realm', 2400, 'ABILITY — Mirror Realm: husks near the tower are dragged into the dark and come out walking the wrong way.', 'halo', {
          active: { name: 'Mirror Realm', desc: 'Husks round the tower lose their way and walk back toward the breach for a while.', cooldown: 28000, cast: ab(10, 0, { kind: 'nova', radius: 150, color: 0x07060a }, 'Dragged into the mirror realm.', { name: 'Mirror Realm', rider: { confuse: 3500 }, gesture: 'e' }) },
        }),
        up('Bad Fortunes', 6000, 'Everything ×2.5. Toothy grinners pour out of the glass to bite at husks round the tower.', 'orbit', {
          mods: { '*': { damageMult: 2.5 } },
          add: { grinners: ab(8, 500, { kind: 'aura', radius: 80, color: 0x0c0a10, look: 'orbit' }, 'Grinners: black things with shining teeth, biting.', { name: 'Grinners', dtype: 'sharp', gesture: 'q' }) },
        }),
        up('Broken Reflection', 15500, 'Everything ×3. Mirror Realm lasts longer and hits harder.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Mirror Realm', desc: 'Husks round the tower lose their way and walk back toward the breach for longer.', cooldown: 28000, cast: ab(40, 0, { kind: 'nova', radius: 180, color: 0x07060a }, 'Dragged into the mirror realm.', { name: 'Mirror Realm', rider: { confuse: 6000 }, gesture: 'e' }) },
        }),
      ]),
      path('Soul Leech', 'Draining what walks past', [
        up('Soul Leech', 220, 'Adds Soul Leech: a black leech that feeds on a husk.', 'antenna', {
          add: { leech: ab(10, 3200, { kind: 'bolt', look: 'dart', color: 0x3a0a14, speed: 380 }, 'Soul Leech: it bites and keeps feeding.', { name: 'Soul Leech', rider: { toxic: { ms: 3000, dps: 4 } }, gesture: 'r' }) },
        }),
        up('Thinning Soul', 680, 'Leeched husks weaken: everything hits them harder.', 'barrel', {
          mods: { leech: { rider: { weaken: { mult: 1.2, ms: 4000 } } } },
        }),
        up('Screech', 2100, 'Adds the Screech: husks near the tower are scared back down the road.', 'scope', {
          add: { screech: ab(8, 6000, { kind: 'nova', radius: 120, color: 0xff2a2a }, 'Screech: a horrific scream.', { name: 'Screech', rider: { knockback: 70 }, gesture: 'e' }) },
        }),
        up('Hollowed Out', 5000, 'Everything ×2. The leech takes a share of a husk\'s current health.', 'gears', {
          mods: { '*': { damageMult: 2 }, leech: { rider: { pct: 0.05 } } },
        }),
        up('Soulless', 14500, 'Everything ×3. Leeched husks may be thrown back to the breach.', 'crown', {
          mods: { '*': { damageMult: 3 }, leech: { rider: { banish: 0.2 } } },
        }),
      ]),
    ],
  },
};
