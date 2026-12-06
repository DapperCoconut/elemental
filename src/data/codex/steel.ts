import { ElementCodex } from '../AbilityCodex';

/**
 * Steel — a military mechanic with a giant wrench.
 *
 * Verified against `src/elements/steel.ts` and `kits/SteelKit.ts`; every number is a constant at
 * the top of the kit. No upgrades, mastery or perks yet.
 */
const steel: ElementCodex = {
  identity:
    'A military mechanic in camo and grease with a wrench as long as his arm. He builds little '
    + 'spider-legged turrets, then knocks them into each other: two singles make a double, two doubles '
    + 'a minigun, two miniguns a black destroyer with a rocket pod. Strap a booster on one and let it '
    + 'ricochet around the arena, take the joystick to aim them all, or call the Behemoth for six elites.',

  passives: [
    {
      name: 'Merging',
      emoji: '🔧',
      basics:
        'Two of your finished turrets of the same tier that touch merge into one of the next tier. '
        + 'Turrets of different tiers bump off each other. Up to 10 turrets at once — the oldest ordinary one is scrapped for a new one.',
      effects: [
        { tag: 'summon', label: 'Single', detail: '8 per slow shell every 1.3s. 170 range, 30 health.' },
        { tag: 'summon', label: 'Double', detail: '8 per shell, 2.5× as often (every 0.52s). 190 range, 60 health.' },
        { tag: 'summon', label: 'Minigun', detail: 'Bursts of 12 rounds for 2.5 each, every 1.5s. 220 range, 100 health.' },
        { tag: 'summon', label: 'Destroyer', detail: 'Two miniguns (16-round bursts, 2.5 each, every 1.4s) and a 2×2 rocket pod: 4 missiles in quick succession for 12 in a 58px blast, 7s reload. 250 range, 170 health.' },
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
    },
    'steel-wrangle': {
      basics:
        'Pull out a joystick for 8 seconds. Your cursor becomes a red crosshair: hold click and every turret '
        + 'fires at that spot, whatever its range. Right-click launches every loaded destroyer missile at it. '
        + 'While the joystick is out, missiles wait for your order.',
      cast: 'F. 16s cooldown. Lasts 8s. The wrench is put away while it lasts.',
      effects: [
        { tag: 'utility', label: 'Focus fire', detail: 'Turrets up to 900px away fire at the crosshair.' },
        { tag: 'damage', label: 'Missiles', detail: 'Right-click: each loaded destroyer fires its 4 missiles at the crosshair.' },
      ],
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
    },
  },
};

export default steel;
