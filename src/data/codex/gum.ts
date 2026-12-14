import { ElementCodex } from '../AbilityCodex';

/**
 * Savor (id `gum`) — a line cook with three cleavers and a plate on its head.
 *
 * Verified against `src/elements/gum.ts` and `kits/SavorKit.ts`; every figure below is a constant
 * at the top of the kit. No shop upgrades, perks or mastery.
 */
const gum: ElementCodex = {
  identity:
    'A line cook who fights with three butcher\'s cleavers. Cleavers that cut an enemy come back with '
    + 'paste; seasoning the paste turns it into food on the plate on your head; the oven cooks it; and '
    + 'serving it to the customers waiting in line buffs you — or throw it at the enemy to debuff them.',

  passives: [
    {
      emoji: '🧾',
      name: 'Order Up',
      basics:
        'Four customers wait along the top wall. The one at the front asks for a food or a mix of up to '
        + 'three, some of it cooked (a flame tag), and has a patience bar. Serve a meal that has everything '
        + 'they asked for and you eat it for buffs and health; serve it in time and the restaurant\'s '
        + 'star rating goes up. Buffs last 10 seconds and stack with each meal.',
      effects: [
        { tag: 'buff', label: 'Wheat / Bread', detail: '+8% / +15% resistance per item (cap 45%); heals 3 / 8.' },
        { tag: 'buff', label: 'Raw meat / Meat', detail: '+10% / +16% damage per item (cap 60%). Raw meat heals nothing and hurts you for 6; meat heals 8.' },
        { tag: 'buff', label: 'Raw veg / Veg', detail: '+10% / +18% speed per item (cap 60%); heals 3 / 8.' },
        { tag: 'buff', label: 'Patience', detail: 'Everything scales from ×0.5 (bar empty) to ×1 (bar full).' },
        { tag: 'buff', label: 'Mixes', detail: 'Each ingredient the order asked for counts ×1.3 for a two-item mix, ×1.6 for three.' },
        { tag: 'utility', label: 'Stars', detail: 'Start at 1, up to 5. A matched order adds 0.3 + 0.4 × patience left; a wrong meal −0.2 (it is still eaten at 40%); a customer who gives up −0.4.' },
      ],
      notes: ['Patience: 18s, +7s per extra item, +4s per cooked item. A meal reaching the top wall within 150px of the front customer is caught.'],
    },
  ],

  abilities: {
    'savor-cleave': {
      basics:
        'Throw one of three cleavers. It pierces every enemy on its way and sticks in the wall. Walk over '
        + 'it to pick it up. A cleaver that cut an enemy carries a lump of grey paste; picking it up scrapes '
        + 'the paste onto the floor, where it stays for 15 seconds.',
      cast: 'Click (hold to keep throwing). 0.38s cooldown. Needs a cleaver in hand.',
      effects: [
        { tag: 'damage', label: 'Cleaver', detail: '22 damage to each enemy it passes through; 860 px/s.' },
        { tag: 'utility', label: 'Paste', detail: 'Season turns it into food.' },
      ],
    },
    'savor-serve': {
      basics:
        'Throw the whole plate (up to 5 items). The front customer catches it; your own oven takes it in to '
        + 'cook; an enemy is hit by it.',
      cast: 'E. 0.6s cooldown. Needs food on the plate.',
      effects: [
        { tag: 'damage', label: 'Hit', detail: '4 + 3 per item.' },
        { tag: 'debuff', label: 'Wheat / Bread', detail: 'They take +6% / +12% damage per item for 5s (cap 50%).' },
        { tag: 'debuff', label: 'Raw meat / Meat', detail: 'They deal −8% / −14% damage per item for 5s (cap 50%). Raw meat also poisons 4/s for 4s.' },
        { tag: 'debuff', label: 'Raw veg / Veg', detail: '15% / 25% slow per item for 5s (cap 60%).' },
      ],
    },
    'savor-season': {
      basics:
        'A cone of seasoning, 180px. Enemies in it lose a little of everything and take a quarter of the '
        + 'damage they took in the last 3 seconds. Paste in the cone becomes wheat, raw meat or raw veg on '
        + 'the plate — three times as likely to be something the front customer wants.',
      cast: 'R. 6s cooldown.',
      effects: [
        { tag: 'debuff', label: 'Seasoned', detail: '+8% damage taken, −8% damage dealt, 8% slow for 4s.' },
        { tag: 'damage', label: 'Sting', detail: '25% of the damage they took in the last 3s.' },
        { tag: 'utility', label: 'Paste to food', detail: 'One food per lump, while the plate has room.' },
      ],
    },
    'savor-cook': {
      basics:
        'Slam an oven down in front of you. Walk into it (or Serve into it) and the raw food on your plate '
        + 'goes in; 2.4 seconds later it flies back cooked — wheat as bread. An enemy who walks into it is '
        + 'swallowed, burned and spat back out.',
      cast: 'F. 14s cooldown. The oven lasts 12s; a new one replaces the old.',
      effects: [
        { tag: 'damage', label: 'Slam', detail: '20 damage and a knockback within 72px.' },
        { tag: 'utility', label: 'Cooking', detail: 'Four items at a time. Whatever is inside when the oven closes comes home as it is.' },
        { tag: 'control', label: 'Swallowed', detail: 'Held 2s, 5 damage every 0.4s, then spat out 150px. Not swallowed again for 4s.' },
      ],
    },
    'savor-lunch-rush': {
      basics:
        'The whole line rushes across the arena, trampling enemies, and the plate is eaten on the spot as a '
        + 'perfect order. A fresh line arrives 3 seconds later.',
      cast: 'Q. Charged ultimate.',
      effects: [
        { tag: 'damage', label: 'Stampede', detail: '3 + 2 per star customers, each 10 + 2 per star damage to every enemy it runs into, with a shove.' },
        { tag: 'buff', label: 'Eat the plate', detail: 'Full buffs (×1, every ingredient counted as a mix) and +0.15 stars per item.' },
      ],
    },
  },
};

export default gum;
