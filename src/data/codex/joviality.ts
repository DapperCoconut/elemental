import { ElementCodex } from '../AbilityCodex';

/**
 * Festivity (id `joviality`): a Christmas elf who gives the enemy presents and then takes them all back.
 *
 * Verified against `src/elements/joviality.ts`, `kits/JovialityKit.ts`, `FestivityBoons.ts`, `FestivityWrap.ts` and
 * `data/FestivityWishes.ts`; every number is a constant at the top of one of them.
 */
const joviality: ElementCodex = {
  identity:
    'A Christmas elf who plays a long game of giving. Gifts make the enemy stronger, and every one they open is a present '
    + 'for you under Merry Christmas to All! Until then, wishes lend you other elements\' boosts and Wrap keeps the enemy still.',

  passives: [
    {
      name: 'Gifts',
      emoji: '🎁',
      basics:
        'Every gift holds one boost for the rest of the match, shown by its wrapping and by a little box under whoever '
        + 'opened it. They stack. Only enemies can open the gifts you leave, and only you can open the presents under your tree. '
        + 'Nobody is made to walk to a gift: bots pick them up when it suits them.',
      effects: [
        { tag: 'buff', label: 'Might (red)', detail: '+15% damage dealt per gift, up to +120%.' },
        { tag: 'buff', label: 'Ward (blue)', detail: '×0.88 damage taken per gift, down to ×0.4.' },
        { tag: 'buff', label: 'Haste (green)', detail: '+12% speed per gift, up to +75%.' },
        { tag: 'buff', label: 'Vigor (pink)', detail: '+25 max health per gift, healed at once.' },
        { tag: 'heal', label: 'Cheer (yellow)', detail: '1.5 health a second per gift, healed every 2s.' },
        { tag: 'buff', label: 'Quickness (purple)', detail: '×0.88 cooldowns per gift, down to ×0.45.' },
        { tag: 'shield', label: 'Shield (pale blue)', detail: 'Blocks a hit every 15s, divided by the gifts (to 3s).' },
        { tag: 'utility', label: 'Limits', detail: 'Gifts, wishes and potency together stop at ×3 damage, ×0.25 taken, ×2.2 speed, ×0.3 cooldowns, 60% dodge and 60% lifesteal.' },
      ],
    },
  ],

  abilities: {
    'jov-ornament': {
      basics:
        'Throw an ornament with every click. Each one is red or green at random: red damages and green heals, '
        + 'whoever it hits. Your hat and the bauble over your head show the next one. Right-click swaps between throwing at '
        + 'the cursor and smashing it onto yourself.',
      cast: 'Click, once per ornament. No cooldown. Right-click: aim at the cursor or at yourself.',
      effects: [
        { tag: 'damage', label: 'Red', detail: '14 damage to whoever it hits, you too when aimed at yourself.' },
        { tag: 'heal', label: 'Green', detail: 'Heals 14 to whoever it hits, the enemy too.' },
        { tag: 'area', label: 'Throw', detail: 'Flies 640px/s up to 520px; stops on the first body.' },
      ],
      upgrade: {
        basics: 'Refunds: an ornament that would heal an enemy or hurt you does nothing, and uses up a refund instead.',
        effects: [
          { tag: 'utility', label: 'Slots', detail: 'Up to 3, shown as receipts over your head. Each comes back 5s after it is used.', requiresUpgrade: 'click' },
          { tag: 'utility', label: 'Spent on', detail: 'A green that hits an enemy missing health, or a red you smash on yourself. With none left they land as usual.', requiresUpgrade: 'click' },
        ],
      },
    },
    'jov-gift': {
      basics: 'Leave a wrapped gift at the cursor. Whichever enemy opens it gets a random boost for the rest of the match, and banks a present for your tree.',
      cast: 'E, at the cursor (up to 400px away). 8s cooldown.',
      effects: [
        { tag: 'utility', label: 'Waiting', detail: 'Stays 20s. Only enemies can open it.' },
        { tag: 'control', label: 'Bots', detail: 'Start to care after 1 to 4s, if it is within 280px or has lain there 6s, and not while they are being hit.' },
        { tag: 'cost', label: 'A present', detail: 'Whoever opens it keeps one random boost (see Gifts).' },
      ],
      upgrade: {
        basics: 'Kill of Kindness: a sleigh drops the gift from overhead and it lands in an explosion of confetti.',
        effects: [
          { tag: 'damage', label: 'Confetti', detail: '22 damage within 95px, 0.75s after the cast. The circle on the floor shows where.', requiresUpgrade: 'e' },
        ],
      },
    },
    'jov-wishlist': {
      basics:
        'Unroll a scroll of every element and click one to wish for it (top right; up to three). Each wish counts down, but '
        + 'damage you take pushes it back. When it runs out you get the boosts that element really gives itself, by name, as '
        + 'strong as it ever gets them, for the rest of the match. Point at an element on the scroll to read what it brings.',
      cast: 'R opens the scroll; picking an element starts the 14s cooldown. Click off the scroll, right-click or press R to put it away.',
      effects: [
        { tag: 'utility', label: 'Wish', detail: '24s to come true; each point of damage taken adds 0.12s back.' },
        { tag: 'buff', label: 'Granted', detail: 'Every boost in that element\'s kit: Fire brings Flame Body, +100% speed and damage. Shields refill every 15s.' },
      ],
      upgrade: {
        basics: 'Personalized Gift: a bar at the top of the screen where you choose what your gifts hold, those made by Wrap included.',
        effects: [
          { tag: 'utility', label: 'Effects', detail: 'Tick any of the seven; gifts pick from those. None ticked: any of them.', requiresUpgrade: 'r' },
          { tag: 'buff', label: 'Premium', detail: 'Each gift is worth two, for them now and for you under the tree.', requiresUpgrade: 'r' },
          { tag: 'buff', label: 'Golden', detail: 'The gift holds no effect, but all its owner\'s gifts and wishes get 15% stronger, up to ×2.5. Works with Premium.', requiresUpgrade: 'r' },
        ],
      },
    },
    'jov-wrap': {
      basics:
        'Throw out a rolling bundle of wrapping paper. Enemy shots it goes over become gifts for them. An enemy it hits is shut '
        + 'in a giant present: they cannot move until they break it, and they break it by using their abilities.',
      cast: 'F, towards the cursor. 12s cooldown.',
      effects: [
        { tag: 'area', label: 'Roll', detail: '430px/s for up to 620px, 24px either side. Stops at the first enemy or wall.' },
        { tag: 'utility', label: 'Shots', detail: 'Every shot it touches becomes a gift where it was, as long as fewer than six are lying around.' },
        { tag: 'control', label: 'The present', detail: '35 health, in front of them on the side they aim at. Everything they do lands on it; an ability that touches nothing still costs it 5. It falls off after 9s.' },
        { tag: 'control', label: 'Husks', detail: 'Stunned inside for 4.5s instead. Enemies that cannot be held take 15 damage.' },
      ],
      upgrade: {
        basics: 'Speedy Delivery: pick up an enemy you have wrapped and throw them.',
        effects: [
          { tag: 'movement', label: 'Carry', detail: 'Space within 82px. You walk at 80% speed.', requiresUpgrade: 'f' },
          { tag: 'damage', label: 'Delivered', detail: 'Space again: up to 470px. 26 damage to them, 14 to others within 70px, and the present bursts.', requiresUpgrade: 'f' },
        ],
      },
      notes: ['Your own attacks still hurt whoever is inside. Nobody can be wrapped again for 1.5s after getting out.'],
    },
    'jov-tree': {
      basics:
        'Summon a Christmas tree. It drops one present for every gift the enemy has opened this match, each the '
        + 'same boost they got. Only you can open them.',
      cast: 'Q, at the cursor (up to 300px away). Charged ultimate.',
      effects: [
        { tag: 'summon', label: 'Tree', detail: 'Stands 12s; presents land around it over about 3s and last 5s after it goes.' },
        { tag: 'buff', label: 'Presents', detail: 'One per gift the enemy ever opened; walk over one to open it.' },
      ],
      upgrade: {
        basics: 'Ultimate Joy: a grander tree with golden presents under it.',
        effects: [
          { tag: 'buff', label: 'Golden presents', detail: 'Three more, each making all your gifts and wishes 15% stronger for the match.', requiresUpgrade: 'q' },
        ],
      },
    },
  },

  mastery: {
    'jov-naughty': {
      basics: 'Half the gifts you leave are mimics. They look like any other gift to everyone but you, and still hold their boost, but they bite whoever opens them. Your tree brings mimics of its own, and those are on your side.',
      effects: [
        { tag: 'damage', label: 'Bite', detail: '14 damage on opening, for about half of all gifts.' },
        { tag: 'summon', label: 'From the tree', detail: 'One for every two presents, 2 to 5 of them. They run to you at 165px/s for up to 12s.' },
        { tag: 'heal', label: 'Latched on', detail: '3 health a second each, for 8s.' },
      ],
    },
    'jov-pierce': {
      basics: 'Throw a cane licked down to a point. It goes through everyone in its way, hits harder the more boosts you have, and breaks some of theirs.',
      cast: 'C, towards the cursor. 10s cooldown.',
      effects: [
        { tag: 'damage', label: 'Cane', detail: '16, plus 4 for every gift and every boost a wish brought you, up to 90.' },
        { tag: 'debuff', label: 'Sapped', detail: 'All their gifts and wishes are 15% weaker for the match, down to ×0.4. It stacks, and counts against gifts they open later.' },
        { tag: 'utility', label: 'Presents', detail: 'Gifts and presents it hits are destroyed, yours included. So is the one around a wrapped enemy.' },
      ],
    },
  },
};

export default joviality;
