import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Adrenaline (element id `adrenaline`). */
export const ADRENALINE_TOWERS: Record<string, TowerDef> = {
  adrenaline: {
    cost: 230, range: 150, role: 'attack', body: { kind: 'ground' },
    blurb: 'A football player in a gold helmet who plays every sport at once. He stands by the road putting golf balls into the husks, and gets out the bat, the football and the skateboard as he trains up.',
    traits: {},
    signature: { name: 'Putt', desc: 'Golf balls that bounce down the road.' },
    attacks: {
      putt: ab(6, 700, { kind: 'bolt', look: 'orb', color: 0xffffff, speed: 520 }, 'Putt: a golf ball off the tee.', { name: 'Putt', dtype: 'blast', gesture: 'click' }),
    },
    paths: [
      path('Golf', 'Longer drives, better scores', [
        up('Graphite Shaft', 200, 'Balls fly faster and hit harder.', 'sparks', {
          mods: { putt: { damageAdd: 3 } },
        }),
        up('Springs', 600, 'Springs by the tee: balls come off faster.', 'orbit', {
          mods: { putt: { cooldownMult: 0.7 } },
        }),
        up('Batter Up', 1900, 'Adds Batter Up: every few seconds a full swing drives a flaming ball down the road.', 'flame', {
          add: { drive: ab(20, 3600, { kind: 'bolt', look: 'orb', color: 0xff7a1a, speed: 700, splash: 40, splashMult: 0.6 }, 'Batter Up.', { name: 'Batter Up', dtype: 'blast', gesture: 'r', rider: { burn: 2500 } }) },
        }),
        up('Eagle Eye', 4600, 'Everything ×2. He putts twice as often.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, putt: { cooldownMult: 0.5 } },
        }),
        up('Hole in One', 13500, 'Everything ×3.', 'crown', {
          mods: { '*': { damageMult: 3 } },
        }),
      ]),
      path('Touchdown', 'Receivers and passes', [
        up('Touchdown', 220, 'Adds Touchdown: a pass to a receiver who runs it into the husks and explodes.', 'banner', {
          add: { touchdown: ab(14, 3200, { kind: 'splash', radius: 72, color: 0xff7a1a, shape: 'crater' }, 'Touchdown.', { name: 'Touchdown', dtype: 'blast', gesture: 'e' }) },
        }),
        up('Deep Routes', 650, 'He reaches farther, and the blast is wider.', 'scope', {
          range: 1.3,
          mods: { touchdown: { areaMult: 1.3 } },
        }),
        up('DUNK', 2200, 'ABILITY — DUNK: he dribbles, leaps and slams the ball into the road, cracking it.', 'horns', {
          active: { name: 'DUNK', desc: 'A huge slam that cracks the road and slows the husks on it.', cooldown: 30000, cast: ab(80, 0, { kind: 'splash', radius: 130, color: 0xe8731f, shape: 'crater' }, 'DUNK.', { name: 'DUNK', dtype: 'blast', gesture: 'q', rider: { slow: { mult: 0.7, ms: 6000 } } }) },
        }),
        up('Playbook', 6000, 'Everything ×2.5. Touchdowns come faster.', 'book', {
          mods: { '*': { damageMult: 2.5 }, touchdown: { cooldownMult: 0.6 } },
        }),
        up('Hall of Fame', 15000, 'Everything ×3. DUNK hits harder over a bigger area, and the crack slows harder.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'DUNK', desc: 'A monster slam that cracks the whole road and drags the husks on it.', cooldown: 30000, cast: ab(160, 0, { kind: 'splash', radius: 170, color: 0xe8731f, shape: 'crater' }, 'DUNK.', { name: 'DUNK', dtype: 'blast', gesture: 'q', rider: { slow: { mult: 0.55, ms: 7000 } } }) },
        }),
      ]),
      path('Sk8r', 'Rails and rams', [
        up('Sk8r', 240, 'Adds Sk8r: he rolls out and rams the husk at the front.', 'pennant', {
          add: { ram: ab(18, 2600, { kind: 'splash', radius: 34, color: 0xff5a1f, shape: 'strike' }, 'Sk8r ram.', { name: 'Sk8r', dtype: 'blast', gesture: 'f', rider: { stun: 600 } }) },
        }),
        up('Grind', 700, 'Rams come faster.', 'chains', {
          mods: { ram: { cooldownMult: 0.7 } },
        }),
        up('Combo', 2100, 'Rams hit much harder.', 'sparks', {
          mods: { ram: { damageAdd: 20 } },
        }),
        up('Adrenaline Rush', 5200, 'Everything ×2. Everything comes a little faster.', 'antenna', {
          mods: { '*': { damageMult: 2, cooldownMult: 0.85 } },
        }),
        up('Pro Skater', 14000, 'Everything ×3. Rams stun longer.', 'crown', {
          mods: { '*': { damageMult: 3 }, ram: { rider: { stun: 1200 } } },
        }),
      ]),
    ],
  },
};
