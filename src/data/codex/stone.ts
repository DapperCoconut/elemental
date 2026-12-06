import { ElementCodex } from '../AbilityCodex';

/**
 * Stone — an ancient shaman covered in stony runes.
 *
 * Verified against `src/elements/stone.ts` and `kits/StoneKit.ts`; every number is a constant at
 * the top of the kit. No upgrades, mastery or perks yet.
 */
const stone: ElementCodex = {
  identity:
    'An ancient shaman who wins the long fight. Curse them and their own shots start healing you; plant '
    + 'runestones that drink up their fire until they burst; pin a voodoo doll of them where your runes can '
    + 'reach it — then wake the stones, or call the Ancients down on every one at once.',

  passives: [
    {
      name: 'Cursed',
      emoji: '🔮',
      basics:
        'The Sailing Stone and every runestone blast curse whoever they hit for 6 seconds. Faint runes fade '
        + 'in and out across a cursed player\'s screen. A third of a cursed enemy\'s projectiles come out '
        + 'cursed — twice the size, purple — and heal you for what they would have dealt.',
      effects: [
        { tag: 'debuff', label: 'Cursed shots', detail: '33% of their projectiles: ×2 size, heal you instead of hurting you.' },
        { tag: 'utility', label: 'Passes runes', detail: 'Cursed shots fly straight through runestones.' },
      ],
    },
  ],

  abilities: {
    'stone-sail': {
      basics:
        'Cast out a cone of repulsing purple energy. Enemies in it are shoved back and cursed. A runestone in '
        + 'the cone lurches forward and rams anyone in its path — and gains a little charge.',
      cast: 'Click (hold to keep casting). 0.65s cooldown.',
      effects: [
        { tag: 'damage', label: 'Wave', detail: '9 damage in a 190px cone; shoves 60px.' },
        { tag: 'debuff', label: 'Curse', detail: '6s (see Cursed).' },
        { tag: 'damage', label: 'Ram', detail: 'A hit runestone lurches 150px: 18 damage to whoever it rams. +20% charge.' },
      ],
    },
    'stone-rune': {
      basics:
        'A big runestone erupts at the cursor, impaling anyone standing there. It is solid — nobody walks '
        + 'through it, and anyone it rises under is shoved clear. Enemy projectiles that hit it are '
        + 'soaked up and charge it. Once full, it detonates in a cursing blast and heals you.',
      cast: 'E, at the cursor (up to 420px). 4.5s cooldown. Up to 4 runestones; each lasts 25s.',
      effects: [
        { tag: 'damage', label: 'Impale', detail: '16 damage and a 0.3s root.' },
        { tag: 'utility', label: 'Charge', detail: 'Full after soaking 60 projectile damage.' },
        { tag: 'damage', label: 'Detonate', detail: '30 damage in 110px, curses, and heals you 22.' },
      ],
    },
    'stone-pin': {
      basics:
        'Launch a pin that flies through runestones. If it hits an enemy, a voodoo doll of them drops between '
        + 'you. Every one of your hits that reaches the doll — the wave, an impale, a ram, spikes, a blast — '
        + 'hurts them the same, until the doll has taken 35 damage and shatters.',
      cast: 'R, along the aim (540px). 10s cooldown. Up to 2 dolls; each lasts 15s.',
      effects: [
        { tag: 'damage', label: 'Pin', detail: '10 damage.' },
        { tag: 'summon', label: 'Voodoo doll', detail: 'Damage to the doll is dealt to its victim too, up to 35.' },
      ],
    },
    'stone-awaken': {
      basics: 'Every runestone you have grows purple spikes that pierce enemies (and dolls) around it.',
      cast: 'F. 9s cooldown. Needs at least one runestone.',
      effects: [
        { tag: 'damage', label: 'Spikes', detail: '26 damage within 95px of each runestone; each extra stone deals half.' },
      ],
    },
    'stone-call': {
      basics:
        'Dark shadows gather and Norse glyphs cover the enemy\'s whole screen. Two seconds later lightning '
        + 'strikes every runestone and they all detonate — harder the more each was charged.',
      cast: 'Q. Charged ultimate.',
      effects: [
        { tag: 'damage', label: 'Lightning', detail: '30 damage in 130px around each runestone, +45 at full charge; curses.' },
        { tag: 'control', label: 'Glyphs', detail: 'The victim\'s screen is written over for 2s.' },
      ],
    },
  },
};

export default stone;
