import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Immortality (element id `immortality`). */
export const IMMORTALITY_TOWERS: Record<string, TowerDef> = {
  immortality: {
    cost: 280, range: 180, role: 'attack', body: { kind: 'ground' },
    blurb: 'A golden shrine with a floating crown over it. It never fights itself: it sends a champion out to the road, and the champion\'s blade does the work.',
    traits: {},
    signature: { name: 'Champion\'s Slash', desc: 'The shrine\'s champion cuts whatever comes near, and every path makes it a different hero.' },
    attacks: {
      slash: ab(10, 1000, { kind: 'splash', radius: 46, color: 0xffd34a, shape: 'strike' }, 'Champion\'s Slash: a golden cut across the road.', { name: 'Champion\'s Slash', dtype: 'sharp', gesture: 'click' }),
    },
    paths: [
      path('Swordsman', 'Blades and glory', [
        up('Energy Slice', 220, 'Adds Energy Slice: the swordsman flings a golden arc down the road.', 'sparks', {
          add: { slice: ab(9, 2200, { kind: 'bolt', look: 'orb', color: 0xffe27a, speed: 520, pierce: 2 }, 'Energy Slice: a flying arc of gold.', { name: 'Energy Slice', dtype: 'sharp', gesture: 'e' }) },
        }),
        up('Sharpened Blades', 650, 'The slash and the slice both cut deeper.', 'scope', {
          mods: { slash: { damageAdd: 6 }, slice: { damageAdd: 4 } },
        }),
        up('Spin Slash', 2000, 'Adds Spin Slash: three golden spins round the shrine.', 'orbit', {
          add: { spin: ab(14, 3200, { kind: 'nova', radius: 110, color: 0xffd34a }, 'Spin Slash: three turns of the blade.', { name: 'Spin Slash', dtype: 'sharp', gesture: 'r' }) },
        }),
        up('Gladiator', 5000, 'Everything ×2. The champion takes up a long pike: the slash reaches far down the road.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, slash: { areaMult: 1.5 } },
        }),
        up('Chosen One', 14500, 'Everything ×3. The slash comes twice as often.', 'crown', {
          mods: { '*': { damageMult: 3 }, slash: { cooldownMult: 0.5 } },
        }),
      ]),
      path('Juggernaut', 'The great golden wall', [
        up('Mace Slam', 240, 'The champion slams a mace: the slash hits a wider patch of road.', 'shield', {
          mods: { slash: { areaMult: 1.3, damageAdd: 3 } },
        }),
        up('Falling Rocks', 700, 'Adds Falling Rocks: golden boulders drop from the sky onto the road.', 'crystals', {
          add: { rocks: ab(16, 3000, { kind: 'splash', radius: 52, color: 0xe0b23a, shape: 'meteor' }, 'Falling Rocks: a boulder out of the sky.', { name: 'Falling Rocks', dtype: 'blast', gesture: 'e' }) },
        }),
        up('Rage', 2200, 'ABILITY — Rage: the juggernaut puts on red armour and stamps the whole road round the shrine.', 'horns', {
          active: { name: 'Rage', desc: 'A red-armoured stamp round the shrine: husks are hurt and knocked slow.', cooldown: 24000, cast: ab(22, 0, { kind: 'nova', radius: 160, color: 0xff5a3a }, 'Rage stamps the road.', { name: 'Rage', rider: { slow: { mult: 0.6, ms: 2500 } }, gesture: 'f' }) },
        }),
        up('Abyss', 6000, 'Everything ×2.5. Husks hit by the rocks are weakened: they take more from everything.', 'halo', {
          mods: { '*': { damageMult: 2.5 }, rocks: { rider: { weaken: { mult: 1.2, ms: 3000 } } } },
        }),
        up('Self-Destruct', 15500, 'Everything ×3. Rage becomes a blinding golden explosion that reaches far down the road.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Self-Destruct', desc: 'The champion goes blinding bright and explodes over the road round the shrine.', cooldown: 24000, cast: ab(70, 0, { kind: 'nova', radius: 230, color: 0xfff2b0 }, 'A golden explosion.', { name: 'Self-Destruct', rider: { slow: { mult: 0.5, ms: 3000 } }, gesture: 'q' }) },
        }),
      ]),
      path('Archer', 'Arrows from the shrine steps', [
        up('Long Arrow', 200, 'Adds Long Arrow: a slow golden arrow that flies far down the road.', 'antenna', {
          add: { arrow: ab(12, 1600, { kind: 'bolt', look: 'orb', color: 0xffe9a0, speed: 420 }, 'Long Arrow: a slow golden arrow.', { name: 'Long Arrow', dtype: 'sharp', gesture: 'click' }) },
        }),
        up('Barrage', 620, 'Arrows fly three at a time.', 'motes', {
          mods: { arrow: { countAdd: 2 } },
        }),
        up('Sniper', 1900, 'Arrows pierce through husks and hit harder.', 'eye', {
          mods: { arrow: { pierceAdd: 2, damageAdd: 6 } },
        }),
        up('Gunsman', 4800, 'Everything ×2. A gunsman joins the archer: a cone of golden bullets.', 'barrel', {
          mods: { '*': { damageMult: 2 } },
          add: { cone: ab(5, 2400, { kind: 'bolt', look: 'bubble', color: 0xffd34a, speed: 560, count: 8, spread: 0.8 }, 'Golden Cone: eight bullets at once.', { name: 'Golden Cone', dtype: 'blast', gesture: 'e' }) },
        }),
        up('Bullet Rain', 14000, 'Everything ×3. Arrows fly twice as often.', 'crown', {
          mods: { '*': { damageMult: 3 }, arrow: { cooldownMult: 0.5 } },
        }),
      ]),
    ],
  },
};
