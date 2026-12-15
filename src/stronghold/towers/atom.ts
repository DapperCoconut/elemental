import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Atom (element id `atom`). */
export const ATOM_TOWERS: Record<string, TowerDef> = {
  atom: {
    cost: 260, range: 170, role: 'attack', body: { kind: 'ground' },
    blurb: 'A glowing blue atom that changes its size to change its whole kit. It keeps electrons in its shells to zap husks, sheds chunks of itself down the road, and can go tiny enough to climb inside a husk, or huge enough to flatten one.',
    traits: {},
    signature: { name: 'Massive', desc: 'The tower grows and shrinks, and its attacks change with it.' },
    attacks: {
      electrons: ab(4, 450, { kind: 'aura', radius: 60, color: 0x7ff6ff, look: 'orbit' }, 'Electron Shells: electrons orbiting the tower, zapping husks that pass.', { name: 'Electron Shells', dtype: 'energy', gesture: 'click' }),
      cut: ab(10, 2600, { kind: 'bolt', look: 'orb', color: 0x4fc3ff, speed: 320, bounces: 1, splash: 50, splashMult: 0.6 }, 'Cut Down: a chunk of the atom flung down the road.', { name: 'Cut Down', dtype: 'energy', gesture: 'e' }),
    },
    paths: [
      path('Small', 'Quick, sharp and inside them', [
        up('Dash Cut', 190, 'Electron Shells +3: the small atom cuts what it passes.', 'sparks', {
          mods: { electrons: { damageAdd: 3, cooldownMult: 0.85 } },
        }),
        up('Muscle Tear', 600, 'Hits leave husks torn: brittle, taking more damage.', 'motes', {
          mods: { electrons: { rider: { brittle: { add: 3, ms: 3000 } } } },
        }),
        up('Invade', 2000, 'Adds Invade: the atom climbs inside a husk and cuts at its heart.', 'halo', {
          add: { invade: ab(36, 5000, { kind: 'bolt', look: 'orb', color: 0xff5a4e, speed: 520, size: 0.6 }, 'Invade: inside a husk, cutting its heart and vessels.', { name: 'Invade', dtype: 'energy', rider: { pct: 0.06, weaken: { mult: 1.25, ms: 4000 } }, gesture: 'q' }) },
        }),
        up('Severed Vessels', 4900, 'Everything ×2. Invade leaves the husk weaker for longer.', 'eye', {
          mods: { '*': { damageMult: 2 }, invade: { rider: { pct: 0.08, weaken: { mult: 1.35, ms: 6000 } } } },
        }),
        up('Heart Stopper', 14000, 'Everything ×3. Invade tears a chunk of the husk\'s health away.', 'crown', {
          mods: { '*': { damageMult: 3 }, invade: { rider: { pct: 0.14, weaken: { mult: 1.5, ms: 8000 } } } },
        }),
      ]),
      path('Medium', 'Shells, bonds and unstable husks', [
        up('Second Shell', 230, 'Electron Shells +3 and reaches further.', 'orbit', {
          mods: { electrons: { damageAdd: 3, areaMult: 1.25 } },
        }),
        up('Fluorine Drain', 720, 'Adds Fluorine Drain: a lunge that leaves husks Unstable and slowed.', 'antenna', {
          add: { drain: ab(10, 3000, { kind: 'line', length: 180, width: 60, color: 0xd8f05a }, 'Fluorine Drain: a lunge that leaves husks Unstable.', { name: 'Fluorine Drain', dtype: 'energy', rider: { slow: { mult: 0.7, ms: 1200 }, expose: 2000 }, gesture: 'f' }) },
        }),
        up('Bond', 2400, 'ABILITY — Bond: a bonded atom orbits the tower, ramming every husk it meets.', 'chains', {
          active: { name: 'Bond', desc: 'A bonded atom orbits the tower, ramming every husk it meets.', cooldown: 25000, cast: ab(24, 300, { kind: 'aura', radius: 95, color: 0xfff3a0, look: 'orbit' }, 'A bonded atom on a double bond.', { name: 'Bond', rider: { knockback: 30 }, gesture: 'r' }) },
        }),
        up('Third Shell', 5800, 'Everything ×2.5. A third shell of electrons.', 'gears', {
          mods: { '*': { damageMult: 2.5 }, electrons: { cooldownMult: 0.7, areaMult: 1.15 } },
        }),
        up('Atomic Split', 15500, 'Everything ×3. Split in two: two chunks flung at a time; Bond holds a triple bond.', 'crown', {
          mods: { '*': { damageMult: 3 }, cut: { countAdd: 1 } },
          active: { name: 'Bond', desc: 'Two atoms on triple bonds orbit the tower, ramming every husk they meet.', cooldown: 20000, cast: ab(40, 250, { kind: 'aura', radius: 120, color: 0xfff3a0, look: 'orbit' }, 'Two bonded atoms.', { name: 'Bond', rider: { knockback: 45, stun: 300 }, gesture: 'r' }) },
        }),
      ]),
      path('Large', 'Slam, clobber, swallow', [
        up('Heavier Nucleus', 210, 'Cut Down +8 and blasts wider.', 'crystals', {
          mods: { cut: { damageAdd: 8, areaMult: 1.25 } },
        }),
        up('Slam', 640, 'Adds Slam: the big atom pounds the ground round the tower.', 'scope', {
          add: { slam: ab(16, 1800, { kind: 'aura', radius: 80, color: 0x4fc3ff }, 'Slam: the ground round the tower pounded.', { name: 'Slam', dtype: 'blast', rider: { knockback: 25 }, gesture: 'click' }) },
        }),
        up('Clobber', 2000, 'Slam leaves husks stunned and slowed.', 'gold-trim', {
          mods: { slam: { rider: { stun: 400, slow: { mult: 0.6, ms: 2000 } } } },
        }),
        up('Consume', 5200, 'Everything ×2. Slam bites a share of a husk\'s health away.', 'halo', {
          mods: { '*': { damageMult: 2 }, slam: { rider: { pct: 0.05 } } },
        }),
        up('Super-Size Me', 14500, 'Everything ×3. Slam fills the road and smashes husks back.', 'crown', {
          mods: { '*': { damageMult: 3 }, slam: { areaMult: 1.6, rider: { knockback: 60, stun: 700 } } },
        }),
      ]),
    ],
  },
};
