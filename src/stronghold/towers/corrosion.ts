import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Corrosion (element id `corrosion`). */
export const CORROSION_TOWERS: Record<string, TowerDef> = {
  corrosion: {
    cost: 190, range: 210, role: 'control', body: { kind: 'ground' },
    blurb: 'A deep-sea diver in rusted, barnacled armour, a giant anchor on a chain behind him. Wild Currents that shove husks back up the road, sea mines scattered in their path, and a whirlpool that spins the whole road around.',
    signature: { name: 'Rusted Bar', desc: 'Wild Current rusts what it hits for 2s: armour, shells and wards stop counting.' },
    traits: {},
    attacks: {
      current: ab(9, 1200, { kind: 'line', length: 200, width: 30, color: 0x3e8a80 }, 'Wild Current: a wave of brackish water along a line.', { name: 'Wild Current', rider: { knockback: 14, corrode: 2000 } }),
    },
    paths: [
      path('Wild Current', 'Brackish water that drives them back', [
        up('Heavier Water', 160, 'Wild Current +6 and pushes further.', 'bubbles', {
          mods: { current: { damageAdd: 6, rider: { knockback: 22, corrode: 2000 } } },
        }),
        up('Rust', 540, 'Adds Rust: a rusted husk is stunned for a moment.', 'chains', {
          add: { rust: ab(14, 3500, { kind: 'splash', radius: 50, color: 0xb5562a, shape: 'burst' }, 'Rust: Lockdown seizes the husk.', { name: 'Rust', rider: { stun: 700, corrode: 3000 }, gesture: 'e' }) },
        }),
        up('Misfire', 1600, 'Adds Misfire: rusted husks turn round and walk back the way they came.', 'gears', {
          add: { misfire: ab(20, 5000, { kind: 'splash', radius: 70, color: 0xb5562a, shape: 'ring' }, 'Misfire: their own legs go the wrong way.', { name: 'Misfire', rider: { confuse: 1500 }, gesture: 'r' }) },
        }),
        up('Riptide', 4600, 'Everything ×2. Wild Current runs much longer.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, current: { areaMult: 1.4 } },
        }),
        up('Breaker', 13500, 'Everything ×3. Rust stuns longer and leaves husks taking ×1.25 from everything.', 'crown', {
          mods: { '*': { damageMult: 3 }, rust: { rider: { stun: 1200, corrode: 3000, weaken: { mult: 1.25, ms: 3000 } } } },
        }),
      ]),
      path('Mount', 'Plant the anchor; the sea does the rest', [
        up('Anchored', 240, 'Adds the anchor: it swings round the tower and slams husks that come close.', 'chains', {
          add: { anchor: ab(18, 1600, { kind: 'nova', radius: 90, color: 0x8a6a4a }, 'The anchor swings round on its chain.', { name: 'Anchored', rider: { knockback: 30 } }) },
        }),
        up('Momentum', 700, 'The anchor swings faster and hits harder.', 'orbit', {
          mods: { anchor: { damageAdd: 12, cooldownMult: 0.7 } },
        }),
        up('Mount', 2100, 'ABILITY — Mount: plant the anchor and a giant whirlpool drags the road back.', 'moat', {
          active: { name: 'Mount', desc: 'A 220px whirlpool drags husks back up the road and churns them for 4.5s.', cooldown: 32000, cast: ab(40, 0, { kind: 'zone', radius: 220, ms: 4500, color: 0x2a6a80, shape: 'storm', pull: 90 }, 'The anchor is planted.', { rider: { slow: { mult: 0.6, ms: 800 } }, gesture: 'q' }) },
        }),
        up('Barnacled', 5200, 'Everything ×2.5. The anchor rusts what it slams.', 'crystals', {
          mods: { '*': { damageMult: 2.5 }, anchor: { rider: { knockback: 30, corrode: 2500 } } },
        }),
        up('Plates of Iron', 14000, 'Everything ×3. Mount stuns every husk in it when the whirlpool stops.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Mount', desc: 'A 260px whirlpool drags husks back for 4.5s, rusts them, and leaves them stunned and slowed.', cooldown: 32000, cast: ab(120, 0, { kind: 'zone', radius: 260, ms: 4500, color: 0x2a6a80, shape: 'storm', pull: 120 }, 'Every plate is flung across the road.', { rider: { stun: 1500, corrode: 4000, slow: { mult: 0.75, ms: 8000 } }, gesture: 'q' }) },
        }),
      ]),
      path('Minefield', 'Sea mines strewn across the road', [
        up('Sea Mines', 220, 'Adds Minefield: sea mines scattered on the road.', 'spikes', {
          add: { mines: ab(24, 4500, { kind: 'trap', count: 3, hits: 1, ms: 12000, color: 0x3e8a80, look: 'mine', blast: 60 }, 'Minefield: sea mines on the road.', { name: 'Minefield', gesture: 'f' }) },
        }),
        up('More Mines', 620, 'Four mines at a time, and they last longer.', 'barrel', {
          mods: { mines: { fx: { count: 4, ms: 16000 } } },
        }),
        up('Destroy', 1800, 'Adds Destroy: a water burst round the target that sets off nearby mines.', 'runes', {
          add: { destroy: ab(36, 4000, { kind: 'splash', radius: 90, color: 0x5ab8c8, shape: 'geyser' }, 'Destroy: the rust bursts into water.', { name: 'Destroy', rider: { knockback: 20 }, gesture: 'e' }) },
        }),
        up('Depth Charges', 4700, 'Everything ×2. Mines blast wider and rust what they hit.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, mines: { fx: { blast: 80 }, rider: { corrode: 3000 } } },
        }),
        up('Sunken Field', 13000, 'Everything ×3. Six mines at a time; each blast stuns.', 'crown', {
          mods: { '*': { damageMult: 3 }, mines: { fx: { count: 6 }, rider: { corrode: 3000, stun: 600 } } },
        }),
      ]),
    ],
  },
};
