import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Void (element id `void`). */
export const VOID_TOWERS: Record<string, TowerDef> = {
  void: {
    cost: 180, range: 220, role: 'control', body: { kind: 'ground' },
    blurb: 'A being of dark energy under a hovering shadow crystal. Hollow Shards that eat a husk from the inside, ancient void creatures that hunt beside it, and a shadow field that drags the road to a crawl.',
    signature: { name: 'Dark Domain', desc: 'Husks hit by Hollow Shards are hollowed out for 1.5s: the next hit on them lands ×1.5.' },
    traits: {},
    attacks: {
      shard: ab(12, 650, { kind: 'bolt', texture: 'proj-void-shard', color: 0x9b5cff, speed: 640 }, 'Hollow Shards: fast black shards.', { name: 'Hollow Shards', rider: { expose: 1500 } }),
    },
    paths: [
      path('Hollow Shards', 'Hollow them out, then Collapse', [
        up('Sharper Shards', 160, 'Hollow Shards +6 and fly faster.', 'crystals', {
          mods: { shard: { damageAdd: 6, fx: { speed: 780 } } },
        }),
        up('Collapse', 520, 'Adds Collapse: hollowed husks crack open, losing 4% of their current health.', 'motes', {
          add: { collapse: ab(30, 4000, { kind: 'splash', radius: 60, color: 0x9b5cff, shape: 'burst' }, 'Collapse: all the hollow cashed in at once.', { name: 'Collapse', rider: { pct: 0.04 } }) },
        }),
        up('Shard Volley', 1600, 'Hollow Shards fire three at a time.', 'spikes', {
          mods: { shard: { fx: { count: 3, spread: 0.3 } } },
        }),
        up('Deep Hollow', 4600, 'Everything ×2. Shards pierce a husk.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, shard: { pierceAdd: 1 } },
        }),
        up('The Bar Cracks', 13500, 'Everything ×3. Collapse executes husks under 15% health.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          add: { crack: ab(0, 2500, { kind: 'execute', thresholdFrac: 0.15, color: 0x9b5cff }, 'The hollow is bigger than what is left: the husk cracks.', { name: 'Cracked Bar' }) },
        }),
      ]),
      path('Void Horn', 'Ancient void creatures that hunt beside it', [
        up('The Squid', 240, 'Adds the Squid: a void squid beside the tower spits ink bullets with perfect aim.', 'eye', {
          add: { squid: ab(9, 6000, { kind: 'sentry', ms: 12000, max: 1, attackMs: 500, range: 200, color: 0x5a3a8a, look: 'crystal' }, 'The Squid answers the horn.', { name: 'Squid', gesture: 'e' }) },
        }),
        up('The Cluster', 700, 'Adds the Cluster: a void jellyfish that blasts a cone of orange shots.', 'bubbles', {
          add: { cluster: ab(8, 2600, { kind: 'bolt', texture: 'proj-void-shard', color: 0xff8a3a, speed: 380, count: 6, spread: 0.7 }, 'The Cluster: a shotgun cone of flowing orange shots.', { name: 'Cluster', gesture: 'e' }) },
        }),
        up('Voided Kin', 2100, 'ABILITY — Voided Kin: the crystal awakens and its blast tears at every husk on the map.', 'horns', {
          active: { name: 'Voided Kin', desc: 'The crystal becomes a portal: a giant void blast hits every husk on the map for 120 and knocks them back.', cooldown: 30000, global: true, cast: ab(120, 0, { kind: 'field', color: 0x3a1a5c }, 'The crystal awakens.', { rider: { knockback: 60 }, gesture: 'q' }) },
        }),
        up('The Legion', 5200, 'Everything ×2.5. The Squid is joined by the Legion: two creatures at once.', 'gears', {
          mods: { '*': { damageMult: 2.5 }, squid: { fx: { max: 2 } } },
        }),
        up('The Wanderer', 14000, 'Everything ×3. Adds the Wanderer, and Voided Kin hits far harder.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Voided Kin', desc: 'Walkers, Flyers and a Titan pour from the portal: every husk on the map takes 400, is knocked back and hollowed (×1.2 from everything for 3s).', cooldown: 30000, global: true, cast: ab(400, 0, { kind: 'field', color: 0x3a1a5c }, 'The void creatures march.', { rider: { knockback: 90, weaken: { mult: 1.2, ms: 3000 } }, gesture: 'q' }) },
          add: { wanderer: ab(220, 3500, { kind: 'beam', color: 0xc08cff, width: 6, ms: 200 }, 'The Wanderer surfaces and fires.', { name: 'Wanderer', gesture: 'e' }) },
        }),
      ]),
      path('Dark Domain', 'The shadow field drags the road to a crawl', [
        up('Shadow Field', 220, 'Adds a shadow field round the tower: husks in it slow 40%.', 'moon', {
          add: { domain: ab(4, 500, { kind: 'aura', radius: 120, color: 0x3a1a5c, look: 'pulse' }, 'Dark Domain: the shadow field.', { name: 'Dark Domain', rider: { slow: { mult: 0.6, ms: 600 } } }) },
        }),
        up('Wider Domain', 620, 'The field reaches 30% further.', 'orbit', {
          mods: { domain: { areaMult: 1.3 } },
        }),
        up('Repulse', 1800, 'Adds Repulse: a blast of dark energy throws nearby husks back up the road.', 'runes', {
          add: { repulse: ab(40, 5000, { kind: 'nova', radius: 150, color: 0xc08cff }, 'Repulse: dark energy throws them away.', { name: 'Repulse', rider: { knockback: 70 }, gesture: 'f' }) },
        }),
        up('Shadow Saw', 4700, 'Everything ×2. The field slows 60% and husks in it take ×1.2 from everything.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, domain: { rider: { slow: { mult: 0.4, ms: 600 }, weaken: { mult: 1.2, ms: 600 } } } },
        }),
        up('Absolute Domain', 13000, 'Everything ×3. The field slows 75%.', 'crown', {
          mods: { '*': { damageMult: 3 }, domain: { rider: { slow: { mult: 0.25, ms: 600 }, weaken: { mult: 1.2, ms: 600 } } } },
        }),
      ]),
    ],
  },
};
