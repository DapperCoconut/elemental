import { ElementCodex } from '../AbilityCodex';

/**
 * Wood — the birch ent (element id `gluttony`, kept from the chef and the scarecrow before it),
 * remade as a pure healer 2026-12-18.
 *
 * Verified against `src/elements/gluttony.ts` and `kits/WoodKit.ts`. Every number below is a
 * constant at the top of the kit. No upgrades, mastery or perks.
 */
const gluttony: ElementCodex = {
  identity:
    'A birch ent: pale papery bark, black marks, and the eye scars birches are known for — and a '
    + 'healer through and through. Nothing it does hurts anybody, except the thorns its woodland '
    + 'sprite throws. It keeps its allies standing with Sap HP, amber health that can climb past '
    + 'their maximum, and with four brews, a root that swaps places, and golden ambrosia that '
    + 'brings the fallen back. On its own it can only look after itself.',

  passives: [
    {
      emoji: '🪵',
      name: 'Sap HP',
      basics:
        'An amber layer of health on top of your own, drawn on the health bar and spent before it. '
        + 'It takes 25% less damage than the hit, and it can go past your maximum health. Every '
        + 'healing move has its own cap on how much Sap HP it can be holding up on one body, and '
        + 'those caps stack — Mend up to 50, Barkbrew 100, Escape Root 25, Eternal Regrowth 50, '
        + 'Cycle of Life 50. Sap only forms once the body is at full health: every heal fills health '
        + 'first. The ent starts every fight with 150.',
      effects: [
        { tag: 'shield', label: 'Layer', detail: 'Spent before health, at 75% of the hit.' },
        { tag: 'resource', label: 'Caps', detail: 'Per source, per body, and they stack: 50 / 100 / 25 / 50 / 50.' },
        { tag: 'heal', label: 'Only at full health', detail: 'A heal fills health first; the rest becomes sap.' },
        { tag: 'buff', label: 'Start', detail: 'The ent walks in with 150.' },
      ],
      notes: ['Piercing damage skips it, like every absorb layer.'],
    },
    {
      emoji: '🌱',
      name: 'Cycle of Life',
      basics:
        'When the ent dies it leaves a circle of roots where it fell, and the circle stays for the '
        + 'rest of the match. Anyone friendly standing in it heals 8 a second (then up to 50 Sap HP), '
        + 'takes 20% less damage, and moves and attacks 20% faster. In a tag-team bout the roots stay '
        + 'for every element that comes after.',
      effects: [
        { tag: 'area', label: 'Circle', detail: '115px around where the ent fell, forever.' },
        { tag: 'heal', label: 'Heal', detail: '8 a second, then up to 50 Sap HP.' },
        { tag: 'buff', label: 'Standing in it', detail: '20% less damage taken, 20% faster moves and attacks.' },
      ],
      notes: ['Downed in co-op counts: the roots grow when you go down, and stay after you are revived.'],
    },
  ],

  abilities: {
    'wood-mend': {
      basics:
        'Throws a green thorn that flies through enemies and stops in the first ally it reaches. '
        + 'It heals them 12, up to 90% more the more health they are missing, and 35% more if they '
        + 'are already regenerating from a thorn. Then they regenerate 4 a second for 3 seconds. Up '
        + 'to 50 Sap HP once they are full.',
      cast: 'Click, toward the cursor.',
      effects: [
        { tag: 'heal', label: 'Thorn', detail: '12, ×1.9 at no health, ×1.35 on a regenerating ally.' },
        { tag: 'heal', label: 'Regeneration', detail: '4 a second for 3s.' },
        { tag: 'resource', label: 'Sap cap', detail: '50.' },
      ],
      notes: ['It never hits you — Wood cannot mend itself with it.'],
    },
    'wood-oakbrew': {
      basics:
        'Hold E to cook the brew picked in the menu at the top of the screen, for up to 3 seconds; '
        + 'let go (or reach 3 seconds) to serve it to everyone within 170px — you included. A longer '
        + 'cook is stronger: from 35% at no cook to 100% at a full one. Getting hit while it is on the '
        + 'boil spills it, and you wait 4 seconds to try again. The four brews last 8 seconds each:\n\n'
        + '• Barkbrew — up to 25% less damage taken, and up to 100 health then Sap HP.\n'
        + '• Swiftsap — up to 30% faster, and cooldowns up to 30% shorter.\n'
        + '• Thornwine — up to 30% more damage, and attacks up to 30% faster.\n'
        + '• Ambermead — the ultimate charges itself, up to 14 points a second.',
      cast: 'E, held. Click a brew in the menu to pick it.',
      effects: [
        { tag: 'area', label: 'Serve', detail: '170px around you, you included.' },
        { tag: 'buff', label: 'Potency', detail: '35% + 65% × how long it cooked (3s max), for 8s.' },
        { tag: 'shield', label: 'Barkbrew', detail: '−25% damage taken, 100 health / Sap HP.' },
        { tag: 'buff', label: 'Swiftsap / Thornwine', detail: '+30% speed, −30% cooldowns / +30% damage, +30% attack speed.' },
        { tag: 'resource', label: 'Ambermead', detail: '14 ult points a second.' },
      ],
      notes: ['The same brew twice keeps the stronger cup and the later end.'],
    },
    'wood-escape-root': {
      basics:
        'Grows a root out of the ground that follows your cursor as it goes, up to 580px. The first '
        + 'ally its tip reaches swaps places with you: you are where they were, they are where you '
        + 'were. They heal 15 (up to 25 Sap HP) and move 45% faster for 3 seconds.',
      cast: 'R, steered with the cursor while it grows.',
      effects: [
        { tag: 'utility', label: 'Swap', detail: 'You and the first ally the tip reaches trade places.' },
        { tag: 'heal', label: 'Heal', detail: '15, up to 25 Sap HP.' },
        { tag: 'buff', label: 'Escape', detail: '+45% speed for 3s.' },
      ],
      notes: ['Reaching nobody, it withers.'],
    },
    'wood-eternal-regrowth': {
      basics:
        'Throws a handful of golden ambrosia up to 440px. Where it lands (120px), every ally gets '
        + '50 health then Sap HP and loses every debuff, and every fallen ally in it stands back up. '
        + 'Only you can see where the fallen lie — a golden outline with a spirit flame over it.',
      cast: 'F, toward the cursor.',
      effects: [
        { tag: 'heal', label: 'Ambrosia', detail: '50 health then Sap HP (cap 50).' },
        { tag: 'utility', label: 'Purge', detail: 'Every debuff comes off.' },
        { tag: 'heal', label: 'Revive', detail: 'Downed allies in it get up, filled up, plus the 50.' },
      ],
    },
    'wood-woodland-sprite': {
      basics:
        'Only with an ally. You turn into a real birch where you stand — invincible — and a fairy '
        + 'comes out of you and rides on the ally nearest your cursor for 10 seconds, wearing them its '
        + 'wings. You go where they go. While it lasts:\n\n'
        + '• Click throws bramble thorns at enemies for 9.\n'
        + '• E cooks and serves as usual, and nothing can spill it.\n'
        + '• R grows a root; once it is grown, R again carries your ally (and you) to its tip, with the heal and speed boost.\n'
        + '• F sprinkles ambrosia on your ally: 50 health / Sap HP, debuffs gone, and every buff on them lasts 4 seconds longer.\n'
        + '• Q ends it early.\n\n'
        + 'If your ally dies while you ride, they come straight back with 100 Sap HP and it ends. '
        + 'When it ends, you step back out of the tree.',
      cast: 'Q. Ultimate: charged by damage dealt and taken, and by healing you give allies.',
      effects: [
        { tag: 'utility', label: 'Ride', detail: 'Bound to the ally nearest the cursor (560px) for 10s; you are invincible.' },
        { tag: 'damage', label: 'Bramble', detail: '9 a thorn.' },
        { tag: 'heal', label: 'Saved', detail: 'They fall: back up with 100 Sap HP.' },
      ],
      notes: ['No ally in reach, no sprite — Q does nothing and costs nothing.'],
    },
  },
};

export default gluttony;
