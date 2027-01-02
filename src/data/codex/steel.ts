import { ElementCodex } from '../AbilityCodex';

/**
 * Steel — a military mechanic with a giant wrench.
 *
 * Verified against `src/elements/steel.ts` and `kits/SteelKit.ts`; every number is a constant at
 * the top of the kit or, for a turret's own weapons, in `kits/SteelParts.ts`.
 */
const steel: ElementCodex = {
  identity:
    'A military mechanic in camo and grease with a wrench as long as his arm. He builds little '
    + 'spider-legged turrets, then knocks them into each other: two singles make a double, two doubles '
    + 'a minigun, two miniguns a black twin minigun. Strap a booster on one and let it '
    + 'ricochet around the arena, take the joystick to aim them all, or call the Behemoth for six elites.',

  passives: [
    {
      name: 'Merging',
      emoji: '🔧',
      basics:
        'Two of your finished turrets of the same tier that touch merge into one of the next tier. '
        + 'Turrets of different tiers bump off each other. Up to 10 turrets at once — the oldest of the smallest ordinary ones is scrapped for a new one.',
      effects: [
        { tag: 'summon', label: 'Single', detail: '8 per slow shell every 1.3s. 170 range, 30 health.' },
        { tag: 'summon', label: 'Double', detail: '8 per shell, 2.5× as often (every 0.52s). 190 range, 60 health.' },
        { tag: 'summon', label: 'Minigun', detail: 'Bursts of 12 rounds for 2.5 each, every 1.5s. 220 range, 100 health.' },
        { tag: 'summon', label: 'Twin minigun', detail: 'Two miniguns: bursts of 16 rounds for 2.5 each, every 1.4s. 250 range, 170 health.' },
        { tag: 'cost', label: 'Breakable', detail: 'Enemy shots that cross a turret stop on it and hurt it; blasts hurt it too.' },
      ],
    },
  ],

  abilities: {
    'steel-wrench': {
      basics:
        'Swing the wrench in an arc in front of you: enemies in it are hurt and knocked back. Any turret '
        + 'in the arc is launched along the swing — straight into a turret of the same tier, and they merge.',
      cast: 'Click (hold to keep swinging). 0.6s cooldown.',
      effects: [
        { tag: 'damage', label: 'Wrench', detail: '11 in a 78px arc.' },
        { tag: 'control', label: 'Knockback', detail: 'Shoves enemies 70px.' },
        { tag: 'utility', label: 'Launch', detail: 'A hit turret slides about 200px (heavier tiers less); a fast turret rams enemies for 12 and a shove.' },
      ],
      upgrade: {
        basics: 'Tinker: right click to work on the turret nearest your cursor for a second. Each time does something new. You cannot swing while you work.',
        effects: [
          { tag: 'heal', label: '1: patched', detail: 'Heals 60% of its health.' },
          { tag: 'buff', label: '2: reinforced', detail: '40% more health.' },
          { tag: 'buff', label: '3: overclocked', detail: '30% more damage, and the wrench launches it 35% faster.' },
          { tag: 'utility', label: 'After that', detail: 'Heals 35% each time. A merged turret keeps the better of the two\'s work. With the mastery, every time also gives back half its shield, even a shattered one.' },
        ],
      },
    },
    'steel-construct': {
      basics:
        'Build a small turret near your cursor: a mounted gun on a platform held up by four spider legs. '
        + 'It takes 2 seconds to build and does nothing until it is finished.',
      cast: 'E. 3.5s cooldown. Up to 140px from you.',
      effects: [
        { tag: 'summon', label: 'Single turret', detail: 'Very short range (170), slow shells for 8.' },
        { tag: 'utility', label: 'Merge on finish', detail: 'Build it on top of a finished single and the two merge into a double the moment it is done.' },
      ],
      upgrade: {
        basics: 'Punisher: keep holding E and the scaffold grows into a rocket turret. Takes 3.4 seconds. It fires rarely, but a very long way.',
        effects: [
          { tag: 'damage', label: 'By tier', detail: '1 rocket for 18, then 2, 3 and 4 for 16 each, in a 52px blast. Every 3.4s down to 2.8s, from 380 up to 500 range.' },
          { tag: 'damage', label: 'Mortars', detail: 'The last tier also drops 3 rockets from above with each volley: 14 each in a marked 48px circle.' },
          { tag: 'utility', label: 'Both in one', detail: 'A Punisher and a gun turret of the same tier merge into one with both weapons and a third more health, at that tier. It merges up with any gun turret, Punisher or mix of its own tier.' },
          { tag: 'cost', label: 'Fragile', detail: '26, 50, 85 and 140 health.' },
        ],
      },
    },
    'steel-strapon': {
      basics:
        'Strap a booster to the turret nearest your cursor (it must be within reach of you). The booster thrusts '
        + 'toward your cursor and pushes the turret with real force. It bounces off walls and spins as it hits '
        + 'them, so the thrust can end up pointing a different way — it never sticks in a corner.',
      cast: 'R. 7s cooldown. Only with a turret within 220px of you. The booster burns for 5.5s.',
      effects: [
        { tag: 'utility', label: 'Thrust', detail: 'Tops out around 400px/s; the turret keeps firing as it goes.' },
        { tag: 'damage', label: 'Ram', detail: '12 and a 60px shove to each enemy it runs into (once every 0.65s each).' },
        { tag: 'utility', label: 'Merge', detail: 'A boosted turret that hits a twin merges with it and keeps the booster.' },
      ],
      upgrade: {
        basics: 'Bashers: the booster turns toward the nearest enemy by itself, and the turret wears a bumper.',
        effects: [
          { tag: 'damage', label: 'Bumper', detail: '20 instead of 12 and a 90px shove, at almost any speed. It comes round for another go until the booster burns out.' },
        ],
      },
    },
    'steel-wrangle': {
      basics:
        'Pull out a joystick for 8 seconds. Your cursor becomes a red crosshair: hold click and every turret '
        + 'fires at that spot, whatever its range.',
      cast: 'F. 16s cooldown. Lasts 8s. The wrench is put away while it lasts.',
      effects: [
        { tag: 'utility', label: 'Focus fire', detail: 'Turrets up to 900px away fire at the crosshair.' },
      ],
      upgrade: {
        basics: 'Mount Wrangle: if a turret is close by when you use Wrangle, it climbs onto your back and stays there.',
        effects: [
          { tag: 'utility', label: 'Mounted', detail: 'The nearest turret within 130px. It follows you and keeps firing. Mount another and the old one is left in its place.' },
          { tag: 'utility', label: 'Out of the way', detail: 'Shots go past it to you, but blasts still hurt it. It does not merge while you wear it.' },
        ],
      },
    },
    'steel-behemoth': {
      basics:
        'A gigantic cargo plane flies overhead and throws the whole arena into its shadow. Six crates drop on '
        + 'parachutes and open into black elite turrets with red laser sights.',
      cast: 'Q. Charged ultimate. Crates land about 1.5s after the plane passes over them.',
      effects: [
        { tag: 'summon', label: 'Elites', detail: '6 single turrets with 45% more range.' },
        { tag: 'utility', label: 'Black sheen', detail: 'Elite + elite merges stay elite; elite + ordinary makes a hybrid. Both keep the extra range.' },
      ],
      upgrade: {
        basics: 'The Prototype: a seventh, bigger crate brings a Mecha. It walks slowly toward the nearest enemy, and merges with a turret of any tier.',
        effects: [
          { tag: 'summon', label: 'Alone', detail: '180 health. Arm cannons: 12 every 1.1s.' },
          { tag: 'buff', label: 'With a turret', detail: 'Double that turret\'s health plus 100, 25% more damage and 10% more range, and it walks.' },
          { tag: 'utility', label: 'Merging on', detail: 'After that it merges like any turret of its tier and stays a Mecha. It does not count toward the limit of 10.' },
        ],
      },
    },
  },

  mastery: {
    'steel-shield-force': {
      basics: 'Every turret stands in a shield. Shots from outside stop on it, and anything that would hurt the turret hurts the shield instead, until it shatters.',
      effects: [
        { tag: 'shield', label: 'By tier', detail: '25, 50, 90 and 150 health; 22, 33, 49 and 70px across its radius. A Mecha\'s is half as strong again and 12px wider.' },
        { tag: 'shield', label: 'Cover', detail: 'Stand inside one and hits from outside land on it. Damage over time, and enemies in there with you, still reach you.' },
        { tag: 'cost', label: 'Shattered', detail: 'It does not grow back. A merge gives the new turret a fresh one.' },
      ],
    },
    'steel-destroyer': {
      basics: 'Build a Destroyer near your cursor. It rears back and charges when an enemy comes near. It can be merged onto a turret of any tier, and what you get keeps the higher tier.',
      cast: 'C. 16s cooldown. Ready in 0.9s.',
      effects: [
        { tag: 'damage', label: 'Charge', detail: '18, 26, 36 or 48 by tier and a 90px shove, every 2.6s, from 240px. 60, 100, 150 or 220 health.' },
        { tag: 'damage', label: 'With guns: shotgun', detail: '5 to 10 pellets for about 3 each, every 1.35s down to 0.85s, from 130 to 170px.' },
        { tag: 'damage', label: 'With rockets: flamethrower', detail: 'Burns everyone in a cone of 110 to 150px for 12 to 32 a second, and for 2 every 0.5s for 2s after.' },
        { tag: 'movement', label: 'Closing in', detail: 'Both still charge to get close, every 4.2s, for 60% of the damage. Add the last piece and it has shotgun and flamethrower.' },
      ],
    },
  },
};

export default steel;
