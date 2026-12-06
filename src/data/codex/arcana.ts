import { ElementCodex } from '../AbilityCodex';

/**
 * Magic (element id `arcana`; `magic` is Math) — a wizard who casts all five base elements.
 *
 * Verified against `src/elements/arcana.ts`, `kits/ArcanaKit.ts`, `kits/ArcanaSpells.ts`,
 * `kits/ArcanaFamiliar.ts` and `kits/ArcanaRealms.ts`; every number is a constant at the top of those
 * files. No upgrades, mastery or perks yet.
 */
const arcana: ElementCodex = {
  identity:
    'A wizard in a tall starry hat who casts all five base elements: Fire, Water, Life, Air and Earth, picked '
    + 'from a circle menu. A small copy of the chosen element fights beside them.',

  passives: [
    {
      emoji: '🪄',
      name: 'Familiar',
      basics:
        'A small copy of the selected element tags along and fights on its own with that element\'s abilities, '
        + 'at half the damage. Swapping elements swaps the familiar. Enemies can attack it. When it dies it '
        + 'becomes a useless wisp for 20 seconds, then comes back.',
      effects: [
        { tag: 'summon', label: 'Familiar', detail: '100 HP. Half the real element\'s damage. Its own ultimate every 25s.' },
        { tag: 'utility', label: 'Wisp', detail: '20s after it dies. Mana orbs from Meditate shorten it by 1.5s each.' },
      ],
    },
  ],

  abilities: {
    'arcana-crux': {
      basics:
        'Use a slightly weaker primary attack of the selected element: a fireball, a water cut, three petals, a '
        + 'short stab of air, or a stone shield bash. Right click opens the circle menu to change element. In '
        + 'Earth a small stone shield rides in front of you and blocks shots.',
      cast: 'Click. Right click (hold, point, release) to pick the element. Fire is the default.',
      effects: [
        { tag: 'damage', label: 'Fire / Water / Life', detail: '14 every 0.56s / 6 every 0.3s / 3 × 6 every 0.62s.' },
        { tag: 'damage', label: 'Air / Earth', detail: 'Stab 11 every 0.68s / bash 15 every 0.95s.' },
        { tag: 'utility', label: 'Earth shield', detail: '40 HP (80 in the Cave); grows back 7s after it breaks.' },
      ],
    },
    'arcana-spellbook': {
      basics:
        'Cast the selected element\'s spell. Fire: Phoenix Flight, a winged dash that burns everything it passes '
        + '(your own familiar too). Water: charge, then 16 water shots fly out in random directions, splashing '
        + 'where they hit. Life: Rescue Beam, a slow-turning green beam that heals your familiar; press E again '
        + 'while it is on the familiar to swap places. Air: a tornado that carries enemies to a wall and explodes, '
        + 'then follows them. Earth: three orbiting shields; your familiar gets three too if it is close.',
      cast: 'E. 8s cooldown. Life: E again to swap.',
      effects: [
        { tag: 'damage', label: 'Phoenix Flight', detail: '26 to everything in a 70-wide, 260-long path. 20 to your familiar.' },
        { tag: 'damage', label: 'Water burst', detail: '16 shots, each a 48 splash for 7.' },
        { tag: 'heal', label: 'Rescue Beam', detail: '3s, heals the familiar 16/s; 8/s to enemies on it.' },
        { tag: 'damage', label: 'Tornado', detail: '3 every 0.25s while carried, 22 at the wall, then 4 every 0.5s for 3.5s. +45% speed for 4s.' },
        { tag: 'shield', label: 'Earth shields', detail: '3 × 30 HP (50 in the Cave) for 10s; 6 to enemies they touch.' },
      ],
    },
    'arcana-side': {
      basics:
        'A smaller, weaker copy of one Spellbook spell, picked on its own circle menu (it does not follow your '
        + 'Crux element). Phoenix Flight, the water burst, Rescue Beam, the tornado and the Earth shields all come '
        + 'out shorter, paler and softer. The first press opens the menu; hold R to choose again.',
      cast: 'R. 3.5s cooldown. Hold to re-pick. Life: R again on your familiar to swap.',
      effects: [
        { tag: 'damage', label: 'Phoenix Flight', detail: '12 in a 46-wide, 169-long path. 9 to your familiar.' },
        { tag: 'damage', label: 'Water burst', detail: '8 shots, each a 31 splash for 3.' },
        { tag: 'heal', label: 'Rescue Beam', detail: '1.8s, heals the familiar 7/s; 4/s to enemies on it.' },
        { tag: 'damage', label: 'Tornado', detail: 'Carries for up to 1s, 10 at the wall, then hunts for 2.1s. +45% speed for 2.4s.' },
        { tag: 'shield', label: 'Earth shields', detail: '3 × 14 HP (23 in the Cave) for 6s; 3 to enemies they touch.' },
      ],
    },
    'arcana-meditate': {
      basics:
        'Toggle. Your familiar becomes a small wisp that does not fight and cannot be hit. Purple mana orbs drift '
        + 'in from the sides of the arena; each one you catch takes time off all your cooldowns and off a dead '
        + 'familiar\'s wisp time.',
      cast: 'F to start, F again to stop.',
      effects: [
        { tag: 'resource', label: 'Mana orb', detail: 'One every 1.1s (up to 7). Each: cooldowns −0.5s, wisp −1.5s.' },
      ],
    },
    'arcana-teleport': {
      basics:
        'Teleport the fight into the selected element\'s realm for 12 seconds. Your familiar comes back whole and '
        + 'stays that element until the arena returns. Volcano: lava rivers burn enemies and boost a fire familiar, '
        + 'Flame Body costs nothing, and its Flame Nuke erupts the volcano. Ocean: waves shove, salt water grows '
        + 'algae on enemies so blasts hit them harder, and Pain Rain brings piranhas. Jungle: vines grab and stun, '
        + 'plants are fertilised, tougher and heal, and Thrive! makes the familiar invincible. Desert: wind, clouds '
        + 'to hide in, and a tornado that throws enemies and their shots; Tornado Blade swallows it. Cave: the walls '
        + 'close in, stalagmites fall where the earth familiar fights, and shields are much tougher. Earth has no Q '
        + 'in the Cave.',
      cast: 'Q. Charged ultimate.',
      effects: [
        { tag: 'damage', label: 'Volcano', detail: 'Lava 3 every 0.5s; fire familiar ×1.35 damage, cooldowns ×0.65. Eruption 12 rocks, 12 each.' },
        { tag: 'control', label: 'Ocean', detail: 'Waves 6 and a shove every 2.6s. Algae after ~11s: blasts +22 reach, ×1.5. 3 piranhas bite 4.' },
        { tag: 'control', label: 'Jungle', detail: 'A vine every 3.2s: 8 and a 1s stun. Plants ×1.5 HP, heal 3/s.' },
        { tag: 'control', label: 'Desert', detail: 'Tornado holds 1.4s then throws for 10. Stealth twice as fast.' },
        { tag: 'damage', label: 'Cave', detail: 'Stalagmites 14 and a 0.5s stun. Shields 60–80 HP.' },
      ],
    },
  },
};

export default arcana;
