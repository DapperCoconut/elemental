import { ElementCodex } from '../AbilityCodex';

/**
 * Wood — the birch ent (element id `gluttony`, kept from the chef and the scarecrow before it),
 * remade as a pure healer 2026-12-18; upgrades, mastery and a new look 2026-12-30.
 *
 * Verified against `src/elements/gluttony.ts` and `kits/WoodKit.ts`. Every number below is a
 * constant at the top of the kit (or of `WoodGrove.ts` / `WoodWall.ts`).
 */
const gluttony: ElementCodex = {
  identity:
    'An old ent of the woods: a round heartwood body, a mane of leaves and a stag\'s pair of birch antlers. It is a '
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
      upgrade: {
        basics: 'Adaptation: right-click changes your thorn between Barrage, Shotgun and Snipe. The card and the thorns in your hand show which one is ready.',
        effects: [
          { tag: 'heal', label: 'Snipe', detail: '38 a thorn, 900px, 1.5s cooldown. Sap cap 80.' },
          { tag: 'heal', label: 'Barrage', detail: '3 thorns of 7, 540px, 0.85s cooldown. Sap cap 50.' },
          { tag: 'heal', label: 'Shotgun', detail: '7 thorns of 6 in a fan, 190px, 0.9s cooldown. Sap cap 25.' },
          { tag: 'utility', label: 'All three', detail: 'Keep the bonuses for hurt and regenerating allies, and leave the regeneration. They share one pool of Sap HP.' },
        ],
      },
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
      upgrade: {
        basics: 'Mandrake: a fully cooked brew also raises a mandrake, which keeps close to your allies and gives off that brew.',
        effects: [
          { tag: 'utility', label: 'The mandrake', detail: '25 health, no time limit, up to 4 (the oldest makes room). With no allies it follows you. Everything that heals an ally heals it.' },
          { tag: 'area', label: 'Aura', detail: '110px around it: its brew at 60% strength, to you, your allies and other mandrakes.' },
          { tag: 'utility', label: 'Stacking', detail: 'The stronger of a brew and an aura of the same kind counts, not both.' },
        ],
      },
      notes: ['The same brew twice keeps the stronger cup and the later end.'],
    },
    'wood-escape-root': {
      basics:
        'Grows a root out of the ground that follows your cursor as it goes, up to 760px, and waits at it for up to 1.7s in all. The first '
        + 'ally its tip reaches swaps places with you: you are where they were, they are where you '
        + 'were. They heal 15 (up to 25 Sap HP) and move 45% faster for 3 seconds.',
      cast: 'R, steered with the cursor while it grows.',
      effects: [
        { tag: 'utility', label: 'Swap', detail: 'You and the first ally the tip reaches trade places.' },
        { tag: 'heal', label: 'Heal', detail: '15, up to 25 Sap HP.' },
        { tag: 'buff', label: 'Escape', detail: '+45% speed for 3s.' },
      ],
      upgrade: {
        basics: 'Root Loft: a swap leaves a bed of roots where you started, under the ally you just pulled out.',
        effects: [
          { tag: 'area', label: 'The bed', detail: '95px, for 6s.' },
          { tag: 'buff', label: 'Standing on it', detail: '30% less damage taken, for you, your allies and your mandrakes.' },
        ],
      },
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
      upgrade: {
        basics: 'Ambrosia Berry: every ally the ambrosia touches also gets a berry to wear, up to 3. The sprite\'s sprinkle gives one too.',
        effects: [
          { tag: 'heal', label: 'Eaten', detail: 'By itself, below 35% health: 60 health, then 45 Sap HP over 6s even if they are not full. At most one every 1.5s.' },
          { tag: 'resource', label: 'Sap cap', detail: '90.' },
        ],
      },
    },
    'wood-woodland-sprite': {
      basics:
        'Only with an ally. You turn into a real birch where you stand — invincible — and a fairy '
        + 'comes out of you and rides on the ally nearest your cursor for 10 seconds, wearing them its '
        + 'wings. You go where they go. While it lasts:\n\n'
        + '• Click throws bramble thorns at enemies for 9.\n'
        + '• E cooks and serves as usual, and nothing can spill it.\n'
        + '• R grows a root to your cursor; once it is there, R again carries your ally (and you) to its tip, with the heal and speed boost.\n'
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
      upgrade: {
        basics: 'Sanctuary: when the sprite comes home, the tree stays standing as a hollow log.',
        effects: [
          { tag: 'control', label: 'Lash', detail: 'Every 2.6s, the nearest enemy within 170px is held in place for 1.1s. They can still attack.' },
          { tag: 'heal', label: 'Hiding', detail: 'An ally who stands still at it goes inside: untouchable, 16 health a second (then up to 50 Sap HP). Moving takes them out. Hurt bots run to it by themselves.' },
          { tag: 'shield', label: 'The log', detail: '100 health. One stands at a time, and it has no time limit.' },
        ],
      },
      notes: ['No ally in reach, no sprite — Q does nothing and costs nothing.'],
    },
  },

  mastery: {
    'rings-of-age': {
      basics:
        'Every 150 healing you do adds a growth ring, up to 10. Each one gives you and your allies 10 more maximum '
        + 'health (and that much health) for the rest of the match.',
      effects: [
        { tag: 'buff', label: 'A ring', detail: '+10 maximum health for you and every ally. +100 at all 10.' },
        { tag: 'utility', label: 'What counts', detail: 'Health and Sap HP that really land, on anyone, yourself included.' },
      ],
      notes: ['You age as they add up: rings in the bark, more antler, moss, mushrooms, and at last blossom.'],
    },
    'wood-root-protect': {
      basics:
        'Hold up a long wall of roots, which swings round after your cursor. Shots stop in it, and enemies are pushed off it. '
        + 'You can move, heal and brew behind it.',
      cast: 'C, held. No cooldown until it shatters, then 12s.',
      effects: [
        { tag: 'shield', label: 'The wall', detail: '150px long, 40px in front of you, 100 health. What it loses stays lost until it shatters and grows back whole.' },
        { tag: 'control', label: 'In the way', detail: 'Enemies cannot walk or dash through it. Teleports still get past.' },
        { tag: 'utility', label: 'Area attacks', detail: 'One that touches the wall is taken by it, once, and hurts nobody on your side.' },
      ],
      notes: ['Damage over time already on you is not stopped.', 'You cannot hold it up while the sprite is out.'],
    },
  },
};

export default gluttony;
