import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Void (element id `void`). */
export const VOID_TOWERS: Record<string, TowerDef> = {
  void: {
    cost: 180, range: 220, role: 'control', body: { kind: 'ground' },
    blurb: 'A being of dark energy guarding a shadow crystal. Abyss Slash that rots a husk from the inside, void fish that hunt beside it, and a pool of goop that drags the road to a crawl.',
    signature: { name: 'Dark Domain', desc: 'Husks hit by Abyss Slash decay for 1.5s: the next hit on them lands ×1.5.' },
    traits: {},
    attacks: {
      shard: ab(12, 650, { kind: 'bolt', texture: 'proj-void-shard', color: 0x9b5cff, speed: 640 }, 'Abyss Slash: a flying sickle of black water.', { name: 'Abyss Slash', rider: { expose: 1500 } }),
    },
    paths: [
      path('Abyss Slash', 'Rot them, then crack them open', [
        up('Sharper Sickle', 160, 'Abyss Slash +6 and flies faster.', 'crystals', {
          mods: { shard: { damageAdd: 6, fx: { speed: 780 } } },
        }),
        up('Inner Decay', 520, 'Adds Inner Decay: rotting husks crack open, losing 4% of their current health.', 'motes', {
          add: { collapse: ab(30, 4000, { kind: 'splash', radius: 60, color: 0x9b5cff, shape: 'burst' }, 'Inner Decay: the rot reaches the middle.', { name: 'Inner Decay', rider: { pct: 0.04 } }) },
        }),
        up('Three Sickles', 1600, 'Abyss Slash throws three at a time.', 'spikes', {
          mods: { shard: { fx: { count: 3, spread: 0.3 } } },
        }),
        up('Deep Rot', 4600, 'Everything ×2. Sickles pierce a husk.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, shard: { pierceAdd: 1 } },
        }),
        up('Rotted Through', 13500, 'Everything ×3. Inner Decay executes husks under 15% health.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          add: { crack: ab(0, 2500, { kind: 'execute', thresholdFrac: 0.15, color: 0x9b5cff }, 'There is more rot than husk left.', { name: 'Rotted Through' }) },
        }),
      ]),
      path('Awaken', 'Void fish that hunt beside it', [
        up('Snapper', 240, 'Adds a Snapper: a void fish beside the tower that spits at husks.', 'eye', {
          add: { squid: ab(9, 6000, { kind: 'sentry', ms: 12000, max: 1, attackMs: 500, range: 200, color: 0x5a3a8a, look: 'crystal' }, 'The Snapper wakes.', { name: 'Snapper', gesture: 'e' }) },
        }),
        up('Barracuda', 700, 'Adds a Barracuda: it fires a burst of teeth.', 'bubbles', {
          add: { cluster: ab(8, 2600, { kind: 'bolt', texture: 'proj-void-shard', color: 0xff8a3a, speed: 380, count: 6, spread: 0.7 }, 'The Barracuda: a burst of teeth.', { name: 'Barracuda', gesture: 'e' }) },
        }),
        up('Primordial Sea', 2100, 'ABILITY — Primordial Sea: a wave of void goo crashes over every husk on the map.', 'horns', {
          active: { name: 'Primordial Sea', desc: 'The wave hits every husk on the map for 120 and carries them back.', cooldown: 30000, global: true, cast: ab(120, 0, { kind: 'field', color: 0x3a1a5c }, 'The sea rises.', { rider: { knockback: 60 }, gesture: 'q' }) },
        }),
        up('The Shoal', 5200, 'Everything ×2.5. Two Snappers at once.', 'gears', {
          mods: { '*': { damageMult: 2.5 }, squid: { fx: { max: 2 } } },
        }),
        up('Eel', 14000, 'Everything ×3. Adds an Eel, a sniper, and Primordial Sea hits far harder.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Primordial Sea', desc: 'The whole shoal rides the wave: every husk on the map takes 400, is carried back and rots (×1.2 from everything for 3s).', cooldown: 30000, global: true, cast: ab(400, 0, { kind: 'field', color: 0x3a1a5c }, 'The shoal attacks.', { rider: { knockback: 90, weaken: { mult: 1.2, ms: 3000 } }, gesture: 'q' }) },
          add: { wanderer: ab(220, 3500, { kind: 'beam', color: 0xc08cff, width: 6, ms: 200 }, 'The Eel uncoils and fires.', { name: 'Eel', gesture: 'e' }) },
        }),
      ]),
      path('Dark Domain', 'The goop drags the road to a crawl', [
        up('Goop', 220, 'Adds a pool of goop round the tower: husks in it slow 40%.', 'moon', {
          add: { domain: ab(4, 500, { kind: 'aura', radius: 120, color: 0x3a1a5c, look: 'pulse' }, 'Dark Domain: the goop.', { name: 'Dark Domain', rider: { slow: { mult: 0.6, ms: 600 } } }) },
        }),
        up('Wider Domain', 620, 'The goop reaches 30% further.', 'orbit', {
          mods: { domain: { areaMult: 1.3 } },
        }),
        up('The Tide', 1800, 'Adds the Tide: a ring of goop throws nearby husks back up the road.', 'runes', {
          add: { repulse: ab(40, 5000, { kind: 'nova', radius: 150, color: 0xc08cff }, 'The Tide throws them away.', { name: 'The Tide', rider: { knockback: 70 }, gesture: 'f' }) },
        }),
        up('Undertow', 4700, 'Everything ×2. The goop slows 60% and husks in it take ×1.2 from everything.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, domain: { rider: { slow: { mult: 0.4, ms: 600 }, weaken: { mult: 1.2, ms: 600 } } } },
        }),
        up('Absolute Domain', 13000, 'Everything ×3. The goop slows 75%.', 'crown', {
          mods: { '*': { damageMult: 3 }, domain: { rider: { slow: { mult: 0.25, ms: 600 }, weaken: { mult: 1.2, ms: 600 } } } },
        }),
      ]),
    ],
  },
};
