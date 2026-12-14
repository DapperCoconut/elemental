import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Code (element id `code`). */
export const CODE_TOWERS: Record<string, TowerDef> = {
  code: {
    cost: 250, range: 190, role: 'control', body: { kind: 'ground' },
    blurb: 'A black-glass hacker in a halo of green code. It fires bolts of code down the road, and its little terminal floats over the path, burning every husk that walks under it.',
    traits: {},
    signature: { name: 'Terminal', desc: 'A translucent terminal hangs over the road: husks walking under it burn.' },
    attacks: {
      blast: ab(7, 900, { kind: 'bolt', look: 'shard', color: 0x22ff66, speed: 520 }, 'Code Blast: a bolt of green code.', { name: 'Code Blast', dtype: 'blast', gesture: 'click' }),
      terminal: ab(3, 500, { kind: 'zone', radius: 50, ms: 1200, color: 0x0b3a1a, shape: 'smoke' }, 'Terminal: a burning screen over the road.', { name: 'Terminal', dtype: 'blast', gesture: 'click' }),
    },
    paths: [
      path('Modifiers', 'Rewriting the blast', [
        up('Fragmenting', 200, 'Code Blast fires three bolts.', 'motes', {
          mods: { blast: { countAdd: 2, damageMult: 0.7 } },
        }),
        up('Code Loop', 620, 'Bolts pass through a husk.', 'sparks', {
          mods: { blast: { pierceAdd: 1 } },
        }),
        up('Dupe Glitch', 1900, 'Code Blast fires twice as often.', 'antenna', {
          mods: { blast: { cooldownMult: 0.5 } },
        }),
        up('Bad Processing', 4900, 'Everything ×2. Adds a slow red blast that hits very hard.', 'gold-trim', {
          mods: { '*': { damageMult: 2 } },
          add: { bad: ab(40, 2600, { kind: 'bolt', look: 'shard', color: 0xff3344, speed: 900 }, 'Bad Processing: a red blast, two seconds in the making.', { name: 'Bad Processing', dtype: 'blast', gesture: 'click' }) },
        }),
        up('String Splicer', 14000, 'Everything ×3. A long sword of code sweeps the road.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          add: { splice: ab(30, 1400, { kind: 'nova', radius: 120, color: 0x22ff66 }, 'String Splicer: a long sweep of code.', { name: 'String Splicer', dtype: 'sharp', gesture: 'click' }) },
        }),
      ]),
      path('If[]', 'Programs that run themselves', [
        up('if (near)', 240, 'The terminal burns hotter and wider.', 'crystals', {
          mods: { terminal: { damageAdd: 3, areaMult: 1.3 } },
        }),
        up('foe.slow()', 740, 'Husks under the terminal are slowed.', 'chains', {
          mods: { terminal: { rider: { slow: { mult: 0.65, ms: 800 } } } },
        }),
        up('Codex', 2300, 'ABILITY — Codex: husks round the tower are edited weaker for a while.', 'eye', {
          active: { name: 'Codex', desc: 'Husks round the tower take more damage for a while.', cooldown: 24000, cast: ab(8, 0, { kind: 'nova', radius: 160, color: 0x4c97ff }, 'Codex: their stats edited down.', { name: 'Codex', rider: { weaken: { mult: 1.3, ms: 6000 } }, gesture: 'r' }) },
        }),
        up('term.pulse()', 5800, 'Everything ×2.5. The terminal pulses, knocking husks back.', 'orbit', {
          mods: { '*': { damageMult: 2.5 } },
          add: { pulse: ab(14, 3000, { kind: 'nova', radius: 90, color: 0x22ff66 }, 'term.pulse(): a shockwave of code.', { name: 'Terminal Pulse', rider: { knockback: 50 }, gesture: 'e' }) },
        }),
        up('while (true)', 15000, 'Everything ×3. Codex edits harder and longer.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Codex', desc: 'Husks round the tower take much more damage for longer.', cooldown: 24000, cast: ab(30, 0, { kind: 'nova', radius: 190, color: 0x4c97ff }, 'Codex: their stats edited down.', { name: 'Codex', rider: { weaken: { mult: 1.5, ms: 9000 } }, gesture: 'r' }) },
        }),
      ]),
      path('Mod Editor', 'Breaking what walks past', [
        up('Force Quit', 220, 'Adds Force Quit: a block of red code snaps shut on a husk.', 'barrel', {
          add: { quit: ab(14, 3600, { kind: 'nova', radius: 70, color: 0xff3344 }, 'Force Quit: a red block of code.', { name: 'Force Quit', rider: { stun: 500 }, gesture: 'f' }) },
        }),
        up('Memory Leak', 700, 'Husks Force Quit hits keep losing health.', 'scope', {
          mods: { quit: { rider: { toxic: { ms: 3000, dps: 5 } } } },
        }),
        up('Reversed Input', 2100, 'Force Quit scrambles husks: they wander back for a moment.', 'halo', {
          mods: { quit: { rider: { confuse: 1800 } } },
        }),
        up('Overclock', 5200, 'Everything ×2. Everything fires faster.', 'gears', {
          mods: { '*': { damageMult: 2, cooldownMult: 0.75 } },
        }),
        up('Root Access', 14500, 'Everything ×3. Force Quit may send a husk back to the breach.', 'crown', {
          mods: { '*': { damageMult: 3 }, quit: { rider: { banish: 0.2 } } },
        }),
      ]),
    ],
  },
};
