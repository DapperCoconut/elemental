import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Atom (element id `atom`). */
export const ATOM_TOWERS: Record<string, TowerDef> = {
  atom: {
    cost: 260, range: 170, role: 'attack', body: { kind: 'ground' },
    blurb: 'A glowing blue atom with its electrons racing round it. It flicks electrons at husks, lobs loose atoms that bounce down the road and go off when they run dry, and can climb right inside a husk to tear it apart from within.',
    traits: {},
    signature: { name: 'Electron Attraction', desc: 'Electrons race round the tower and zap any husk that walks through the orbit.' },
    attacks: {
      electrons: ab(4, 450, { kind: 'aura', radius: 60, color: 0x7ff6ff, look: 'orbit' }, 'Electron Attraction: electrons orbiting the tower, zapping husks that pass.', { name: 'Electron Attraction', dtype: 'energy', gesture: 'click' }),
      chaos: ab(14, 2600, { kind: 'bolt', look: 'orb', color: 0x4fc3ff, speed: 260, bounces: 3, splash: 70, splashMult: 0.6 }, 'Subatomic Chaos: a loose atom that bounces about, then blows.', { name: 'Subatomic Chaos', dtype: 'energy', gesture: 'e' }),
    },
    paths: [
      path('Electron Shells', 'A fuller, faster orbit', [
        up('Second Shell', 190, 'Electron Attraction +3 and reaches further.', 'orbit', {
          mods: { electrons: { damageAdd: 3, areaMult: 1.25 } },
        }),
        up('Excited State', 560, 'Electrons zap faster and leave husks slowed.', 'sparks', {
          mods: { electrons: { cooldownMult: 0.7, rider: { slow: { mult: 0.75, ms: 900 } } } },
        }),
        up('Ionising Orbit', 1700, 'Electrons leave husks brittle.', 'motes', {
          mods: { electrons: { rider: { brittle: { add: 3, ms: 3000 } } } },
        }),
        up('Big Atom', 4600, 'Everything ×2. Atomic Manipulation: the tower swells and its orbit hits harder.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, electrons: { areaMult: 1.2 } },
        }),
        up('Noble Gas', 13500, 'Everything ×3. A full shell: the orbit never stops.', 'crown', {
          mods: { '*': { damageMult: 3 }, electrons: { cooldownMult: 0.6 } },
        }),
      ]),
      path('Chain Reaction', 'Atoms that set each other off', [
        up('Heavier Nucleus', 230, 'Subatomic Chaos +8 and blasts wider.', 'crystals', {
          mods: { chaos: { damageAdd: 8, areaMult: 1.25 } },
        }),
        up('Fluorine Drain', 720, 'Adds Fluorine Drain: a cone that rips electrons out of husks.', 'antenna', {
          add: { drain: ab(10, 3000, { kind: 'line', length: 200, width: 60, color: 0xd8f05a }, 'Fluorine Drain: a cone that tears electrons loose.', { name: 'Fluorine Drain', dtype: 'energy', rider: { slow: { mult: 0.7, ms: 1200 } }, gesture: 'r' }) },
        }),
        up('Bondsmith', 2400, 'ABILITY — Bondsmith: an atom swung round the tower on a bond, smashing husks.', 'chains', {
          active: { name: 'Bondsmith', desc: 'A bonded atom swings round the tower, smashing every husk it meets.', cooldown: 25000, cast: ab(24, 300, { kind: 'aura', radius: 95, color: 0xfff3a0, look: 'orbit' }, 'A bonded atom on a swing.', { name: 'Bondsmith', rider: { knockback: 30 }, gesture: 'f' }) },
        }),
        up('Chain Reaction', 5800, 'Everything ×2.5. Atoms bounce more and their blasts set off more blasts.', 'gears', {
          mods: { '*': { damageMult: 2.5 }, chaos: { fx: { bounces: 6, splashMult: 0.85 } } },
        }),
        up('Critical Mass', 15500, 'Everything ×3. Two atoms at a time; Bondsmith swings harder and wider.', 'crown', {
          mods: { '*': { damageMult: 3 }, chaos: { countAdd: 1, rider: { stun: 400 } } },
          active: { name: 'Bondsmith', desc: 'Two bonded atoms swing round the tower, smashing every husk they meet.', cooldown: 20000, cast: ab(40, 250, { kind: 'aura', radius: 120, color: 0xfff3a0, look: 'orbit' }, 'Two bonded atoms on a swing.', { name: 'Bondsmith', rider: { knockback: 45, stun: 300 }, gesture: 'f' }) },
        }),
      ]),
      path('Intrusion', 'Inside the husk', [
        up('Subatomic', 210, 'Electrons strip husk armour: they leave them exposed.', 'eye', {
          mods: { electrons: { rider: { expose: 2000 } } },
        }),
        up('Quick Orbit', 640, 'Everything recharges faster.', 'scope', {
          mods: { '*': { cooldownMult: 0.8 } },
        }),
        up('Intrusion', 2000, 'Adds Intrusion: the atom climbs inside a husk and tears it apart from within.', 'halo', {
          add: { intrude: ab(36, 5000, { kind: 'bolt', look: 'orb', color: 0xff5a4e, speed: 520, size: 0.8 }, 'Intrusion: inside a husk, stealing its electrons.', { name: 'Intrusion', dtype: 'energy', rider: { pct: 0.06, weaken: { mult: 1.25, ms: 4000 } }, gesture: 'q' }) },
        }),
        up('Stolen Electrons', 4900, 'Everything ×2. Intrusion leaves the husk weaker for longer.', 'sparks', {
          mods: { '*': { damageMult: 2 }, intrude: { rider: { pct: 0.08, weaken: { mult: 1.35, ms: 6000 } } } },
        }),
        up('Total Fission', 14000, 'Everything ×3. Intrusion tears a chunk of the husk\'s health away.', 'crown', {
          mods: { '*': { damageMult: 3 }, intrude: { rider: { pct: 0.14, weaken: { mult: 1.5, ms: 8000 } } } },
        }),
      ]),
    ],
  },
};
