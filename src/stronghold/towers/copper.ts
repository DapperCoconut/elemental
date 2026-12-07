import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Copper (element id `copper`). */
export const COPPER_TOWERS: Record<string, TowerDef> = {
  copper: {
    cost: 230, range: 160, role: 'trap', body: { kind: 'ground' },
    blurb: 'A steampunk boiler robot with a cog on its back. It plants copper pylons along the road, wires them together with live current, fires them like cannonballs and, when it is time, blows the whole field up.',
    traits: {},
    signature: { name: 'Copper Pylons', desc: 'Place Pylon drops pylons on the road that burst in an electric explosion when husks break them.' },
    attacks: {
      pylon: ab(14, 2200, { kind: 'trap', count: 1, hits: 3, ms: 14000, color: 0xb87333, look: 'pin', blast: 50 }, 'Place Pylon: a copper pylon on the road that bursts when husks wear it down.', { name: 'Place Pylon', dtype: 'energy', gesture: 'click' }),
      chain: ab(5, 900, { kind: 'chain', jumps: 3, jumpRange: 90, color: 0x9ff3ff, falloff: 0.85 }, 'Chain: live current arcing from husk to husk.', { name: 'Chain', rider: { slow: { mult: 0.6, ms: 900 } }, gesture: 'e' }),
    },
    paths: [
      path('Wiring', 'Chain, current and the slow', [
        up('Thicker Wire', 180, 'Chain +3 and jumps to one more husk.', 'sparks', {
          mods: { chain: { damageAdd: 3, countAdd: 1 } },
        }),
        up('Heavy Current', 540, 'Chain slows far harder and leaves husks soaked in sparks.', 'chains', {
          mods: { chain: { rider: { slow: { mult: 0.4, ms: 1200 }, soak: 2000 } } },
        }),
        up('Live Grid', 1600, 'Adds a live grid of wiring across the road that shocks and slows.', 'antenna', {
          add: { grid: ab(6, 4000, { kind: 'zone', radius: 70, ms: 2000, color: 0x9ff3ff, shape: 'storm' }, 'Live Grid: the pylons wired together for 2s.', { name: 'Chain Grid', rider: { slow: { mult: 0.35, ms: 600 } }, gesture: 'e' }) },
        }),
        up('High Voltage', 4500, 'Everything ×2. Chain jumps further and stuns briefly.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, chain: { fx: { jumpRange: 130 }, rider: { slow: { mult: 0.4, ms: 1200 }, soak: 2000, stun: 250 } } },
        }),
        up('Power Station', 13000, 'Everything ×3. The grid is wider, lasts longer and never lets go.', 'crown', {
          mods: { '*': { damageMult: 3 }, grid: { areaMult: 1.4, fx: { ms: 3500 } } },
        }),
      ]),
      path('Overload', 'Short circuits and the big blast', [
        up('Short Circuit', 240, 'Adds Short Circuit: a discharge round the tower.', 'gears', {
          add: { short: ab(18, 4500, { kind: 'nova', radius: 95, color: 0x9ff3ff }, 'Short Circuit: every pylon discharges at once.', { name: 'Short Circuit', rider: { stun: 300 }, gesture: 'f' }) },
        }),
        up('Steam Pressure', 700, 'Everything recharges faster: the boiler runs hot.', 'barrel', {
          mods: { '*': { cooldownMult: 0.8 } },
        }),
        up('System Overload', 2300, 'ABILITY — System Overload: lightning strikes every pylon and they all explode.', 'halo', {
          active: { name: 'System Overload', desc: 'A 150px electric blast that stuns.', cooldown: 32000, cast: ab(150, 0, { kind: 'nova', radius: 150, color: 0x9ff3ff }, 'Lightning strikes every pylon.', { rider: { stun: 800 }, gesture: 'q' }) },
        }),
        up('Copper Coil', 5600, 'Everything ×2.5. Short Circuit reaches further.', 'orbit', {
          mods: { '*': { damageMult: 2.5 }, short: { areaMult: 1.3 } },
        }),
        up('Meltdown', 15000, 'Everything ×3. System Overload is a 220px blast that stuns twice as long.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'System Overload', desc: 'A 220px electric blast that stuns for 1.6s.', cooldown: 32000, cast: ab(400, 0, { kind: 'nova', radius: 220, color: 0x9ff3ff }, 'Every pylon overloads at once.', { rider: { stun: 1600, soak: 2000 }, gesture: 'q' }) },
        }),
      ]),
      path('Pulse', 'The EMP and launched pylons', [
        up('Pulse Emitter', 200, 'Adds Electromagnetic Pulse: a lightning wave that stuns.', 'eye', {
          add: { emp: ab(16, 3500, { kind: 'line', length: 200, width: 40, color: 0x9ff3ff }, 'Electromagnetic Pulse: a wave of lightning from the hand.', { name: 'Electromagnetic Pulse', rider: { stun: 500 }, gesture: 'r' }) },
        }),
        up('Charged Pylons', 650, 'Place Pylon drops two pylons, and they burst harder.', 'crystals', {
          mods: { pylon: { countAdd: 1, damageAdd: 10 } },
        }),
        up('Pylon Cannon', 1900, 'Adds launched pylons: charged pylons fired down the road that bowl husks back.', 'scope', {
          add: { launch: ab(30, 3000, { kind: 'bolt', look: 'shell', color: 0xb87333, speed: 360, pierce: 3, size: 1.3 }, 'A charged pylon launched by the pulse.', { name: 'Charged Pylon', rider: { knockback: 30 }, gesture: 'r' }) },
        }),
        up('Ricochet Pylons', 4700, 'Everything ×2. Launched pylons knock into each other and hit more husks.', 'motes', {
          mods: { '*': { damageMult: 2 }, launch: { pierceAdd: 3, fx: { bounces: 2 } } },
        }),
        up('Tesla Engine', 13500, 'Everything ×3. The pulse is twice as wide and stuns longer.', 'crown', {
          mods: { '*': { damageMult: 3 }, emp: { areaMult: 2, rider: { stun: 1000 } } },
        }),
      ]),
    ],
  },
};
