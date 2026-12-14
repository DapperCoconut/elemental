import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Signal (element id `signal`). */
export const SIGNAL_TOWERS: Record<string, TowerDef> = {
  signal: {
    cost: 260, range: 200, role: 'control', body: { kind: 'ground' },
    blurb: 'A gameshow host with a TV for a head. Its face flies out to a TV down the road and back again, and it throws valuables at whatever walks past.',
    traits: {},
    signature: { name: 'Endless Film', desc: 'A studio TV over the road: whatever channel is on hurts the husks under it.' },
    attacks: {
      broadcast: ab(9, 950, { kind: 'bolt', look: 'shard', color: 0x8ff0ff, speed: 700 }, 'Broadcast: the face flies home through a husk.', { name: 'Broadcast', dtype: 'blast', gesture: 'click' }),
      appraise: ab(18, 3200, { kind: 'bolt', look: 'shard', color: 0xffc93c, speed: 560 }, 'Appraisal: a thrown valuable — the pricier, the harder.', { name: 'Appraisal', dtype: 'energy', gesture: 'e' }),
    },
    paths: [
      path('Appraisal', 'Better stock', [
        up('Watch', 200, 'Valuables hit harder.', 'motes', {
          mods: { appraise: { damageAdd: 8 } },
        }),
        up('Ring', 640, 'Valuables are thrown more often.', 'sparks', {
          mods: { appraise: { cooldownMult: 0.7 } },
        }),
        up('Trophy', 1900, 'Valuables pass through a husk.', 'gold-trim', {
          mods: { appraise: { pierceAdd: 1 } },
        }),
        up('Crown', 4800, 'Everything ×2. Valuables stun what they hit.', 'gears', {
          mods: { '*': { damageMult: 2 }, appraise: { rider: { stun: 400 } } },
        }),
        up('Diamond', 14000, 'Everything ×3. A million-dollar throw every few seconds.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          add: { diamond: ab(120, 5000, { kind: 'bolt', look: 'shard', color: 0x8ff0ff, speed: 700 }, 'Diamond: a $1,000,000 throw.', { name: 'Diamond', dtype: 'energy', gesture: 'e' }) },
        }),
      ]),
      path('Channels', 'What is on', [
        up('Cooking Channel', 240, 'Adds a served dish that splashes the road.', 'barrel', {
          add: { dish: ab(14, 2800, { kind: 'nova', radius: 70, color: 0xff7a45 }, 'A dish served hot onto the road.', { name: 'Cooking Channel', dtype: 'blast', gesture: 'r' }) },
        }),
        up('History Channel', 760, 'Adds a cowboy shot down one lane.', 'scope', {
          add: { shot: ab(22, 2600, { kind: 'bolt', look: 'shard', color: 0xfff2b0, speed: 1100 }, 'A cowboy fires down the lane.', { name: 'History Channel', dtype: 'sharp', gesture: 'r' }) },
        }),
        up('Change Channels', 2300, 'ABILITY — Nature Channel: penguins slide through the husks, knocking them back.', 'antenna', {
          active: { name: 'Nature Channel', desc: 'Penguins slide down the road, knocking husks back.', cooldown: 22000, cast: ab(20, 0, { kind: 'nova', radius: 170, color: 0x6ad4ff }, 'Penguins slide through the husks.', { name: 'Nature Channel', rider: { knockback: 70 }, gesture: 'r' }) },
        }),
        up('Prime Time', 5800, 'Everything ×2.5. Everything airs faster.', 'orbit', {
          mods: { '*': { damageMult: 2.5, cooldownMult: 0.8 } },
        }),
        up('Ratings Record', 15000, 'Everything ×3. The Nature Channel hits harder and further.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Nature Channel', desc: 'A stampede of penguins down the road.', cooldown: 20000, cast: ab(50, 0, { kind: 'nova', radius: 220, color: 0x6ad4ff }, 'A stampede of penguins.', { name: 'Nature Channel', rider: { knockback: 110 }, gesture: 'r' }) },
        }),
      ]),
      path('Rig', 'Fixing the show', [
        up('Rigged Answers', 220, 'Broadcast hits harder.', 'crystals', {
          mods: { broadcast: { damageAdd: 6 } },
        }),
        up('Static', 700, 'Broadcast slows what it hits.', 'chains', {
          mods: { broadcast: { rider: { slow: { mult: 0.65, ms: 900 } } } },
        }),
        up('Golden Platter', 2100, 'Broadcast passes through husks.', 'halo', {
          mods: { broadcast: { pierceAdd: 2 } },
        }),
        up('Live Audience', 5200, 'Everything ×2. Broadcast fires faster.', 'eye', {
          mods: { '*': { damageMult: 2 }, broadcast: { cooldownMult: 0.7 } },
        }),
        up('Overstimulate', 14500, 'Everything ×3. Adds a flood of every channel at once.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          add: { over: ab(40, 6000, { kind: 'nova', radius: 150, color: 0xff2d7a }, 'Overstimulate: every channel at once.', { name: 'Overstimulate', rider: { stun: 700 }, gesture: 'q' }) },
        }),
      ]),
    ],
  },
};
