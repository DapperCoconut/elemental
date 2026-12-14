import { ElementCodex } from '../AbilityCodex';

/**
 * Joviality — a Christmas elf who gives the enemy presents and then takes them all back.
 *
 * Verified against `src/elements/joviality.ts` and `kits/JovialityKit.ts`; every number is a constant
 * at the top of the kit. No upgrades, mastery or perks yet.
 */
const joviality: ElementCodex = {
  identity:
    'A Christmas elf who plays a long game of giving. Gifts drag the enemy wherever you like but leave them '
    + 'stronger; Pacify throws them more. Every gift they open is banked, and Merry Christmas to All! puts '
    + 'one present under the tree for each — all of them yours.',

  passives: [
    {
      name: 'Gifts',
      emoji: '🎁',
      basics:
        'Every gift holds one buff for the rest of the match, shown by its wrapping and by a little box under '
        + 'whoever opened it: red Might, blue Ward, green Haste, pink Vigor, gold Cheer, purple Quickness, pale '
        + 'blue Shield. They stack.',
      effects: [
        { tag: 'buff', label: 'Might', detail: '+15% damage dealt per gift, up to +120%.' },
        { tag: 'buff', label: 'Ward', detail: '×0.88 damage taken per gift, down to ×0.4.' },
        { tag: 'buff', label: 'Haste', detail: '+12% speed per gift, up to +75%.' },
        { tag: 'buff', label: 'Vigor', detail: '+25 max HP per gift, healed at once.' },
        { tag: 'heal', label: 'Cheer', detail: '1.5 HP a second per gift, healed every 2s.' },
        { tag: 'buff', label: 'Quickness', detail: '×0.88 cooldowns per gift, down to ×0.45.' },
        { tag: 'shield', label: 'Shield', detail: 'A one-hit shield every 15s, divided by the gifts (to 3s).' },
      ],
    },
  ],

  abilities: {
    'jov-ornament': {
      basics:
        'Throw an ornament with every click. Each one is red or green at random: red damages and green heals, '
        + 'whoever it hits — throw a green at the enemy and you heal them. Your hat and the little bauble over your '
        + 'head show the colour of the next one. Right-click swaps between throwing at the cursor and smashing it '
        + 'straight onto yourself: greens heal you, reds hurt you.',
      cast: 'Click, once per ornament. No cooldown. Right-click: aim at the cursor ⇄ at yourself.',
      effects: [
        { tag: 'damage', label: 'Red', detail: '7 damage to whoever it hits — you too, when aimed at yourself.' },
        { tag: 'heal', label: 'Green', detail: 'Heals 7 HP to whoever it hits — the enemy too.' },
        { tag: 'area', label: 'Throw', detail: 'Flies 640px/s up to 520px; stops on the first body.' },
      ],
    },
    'jov-gift': {
      basics:
        'Put a wrapped gift at the cursor. The nearest enemy is drawn straight to it and cannot steer until they '
        + 'reach it; opening it gives them a random buff (its colour) for the rest of the match — and banks a '
        + 'present for your tree.',
      cast: 'E, at the cursor (up to 400px away). 8s cooldown.',
      effects: [
        { tag: 'control', label: 'Lure', detail: 'Walks them to the gift for up to 4s. The gift stays 9s.' },
        { tag: 'cost', label: 'A present', detail: 'Whoever opens it keeps one random buff (see Gifts).' },
      ],
    },
    'jov-wishlist': {
      basics:
        'Unroll a scroll of every element and click one to add it to your wishlist (top right; up to three). '
        + 'Each wish counts down on its own, but every point of damage you take pushes it back. When a wish runs '
        + 'out, you get all of that element\'s boons at full strength. Click off the scroll, right-click or press R '
        + 'to put it away.',
      cast: 'R opens the scroll; picking an element starts the 14s cooldown.',
      effects: [
        { tag: 'utility', label: 'Wish', detail: '24s to come true; each point of damage taken adds 0.12s back.' },
        { tag: 'buff', label: 'Granted', detail: 'Three boons per element (shown on the scroll), each worth three gifts.' },
      ],
    },
    'jov-pacify': {
      basics:
        'Spin for 1.5 seconds. Every hit is turned away; for each one, a gift is thrown at the enemy instead — '
        + 'which is one more present under your tree.',
      cast: 'F. 10s cooldown.',
      effects: [
        { tag: 'shield', label: 'Spin', detail: 'Blocks every hit for 1.5s (piercing hits get through).' },
        { tag: 'cost', label: 'Thrown gifts', detail: 'One per hit of 3+ damage, at most 6 a spin.' },
      ],
    },
    'jov-tree': {
      basics:
        'Summon a Christmas tree. It drops one present for every gift the enemy has opened this match, each the '
        + 'same buff they got. Only you can open them.',
      cast: 'Q, at the cursor (up to 300px away). Charged ultimate.',
      effects: [
        { tag: 'summon', label: 'Tree', detail: 'Stands 12s; presents land around it over about 3s and last 5s after it goes.' },
        { tag: 'buff', label: 'Presents', detail: 'One per gift the enemy ever opened; walk over one to open it.' },
      ],
    },
  },
};

export default joviality;
