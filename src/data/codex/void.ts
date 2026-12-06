import { ElementCodex } from '../AbilityCodex';

/**
 * Void — a being of dark energy behind a hovering shadow crystal, hollowing enemies out from the inside.
 *
 * Numbers come from the constants at the top of `kits/VoidKit.ts`. No upgrades, mastery or perks yet.
 */
const voidCodex: ElementCodex = {
  identity:
    'A being of dark energy that cannot be hurt by normal means. A shadow crystal hovers over the arena and takes '
    + 'every blow meant for them. Hollow the enemy out, then collapse what is left.',

  passives: [
    {
      emoji: '🔮',
      name: 'Dark Domain',
      basics:
        'A shadow crystal hovers at the top-middle of the arena. You cannot be hurt at all: enemies must hit the crystal '
        + 'instead, and its HP is your HP. A large shadow field around it drags at everything the enemy owns.',
      effects: [
        { tag: 'shield', label: 'Crystal', detail: 'You take no damage; hits on the crystal come off your HP.' },
        { tag: 'control', label: 'Shadow field', detail: 'Radius 221. Enemies inside it are slowed 75%, enemy shots 90%.' },
      ],
    },
  ],

  abilities: {
    'void-shard': {
      basics:
        'Fire fast black shards. A hit does not hurt straight away: it hollows out part of the enemy\'s health bar '
        + '(shown in purple). Hollow drains into real damage on its own, but not while the enemy stands in the '
        + 'crystal\'s shadow field, and hits there hollow more. Hollow cannot be healed or shielded. Right-click to '
        + 'Collapse: cash in all the hollow at once, harder. Shards passing through your own Voided Kin heal them.',
      cast: 'Click to fire. Right-click to Collapse (4s cooldown).',
      effects: [
        { tag: 'debuff', label: 'Hollow', detail: '7 per shard. Drains 40% of the stack a second (at least 3/s); paused in the shadow field, where hits hollow ×1.5.' },
        { tag: 'damage', label: 'Collapse', detail: 'All hollow at once, +40%. If the hollow is at least their remaining HP, the bar cracks and they die.' },
        { tag: 'heal', label: 'Kin', detail: 'Shards heal each Voided Kin creature they pass through by 3.' },
      ],
    },
    'void-horn': {
      basics:
        'Hold E to open a ring of four ancient void creatures and pick one. They do not attack the enemy: they hunt '
        + 'enemy projectiles. A voided shot loses damage (a purple bar shows on it) until it deals none and vanishes.',
      cast: 'Hold E, pick a creature, release. Tap E for your last pick. Up to 2 at once, 18s each.',
      effects: [
        { tag: 'summon', label: 'Squid', detail: 'Homing ink bullets: strip 4 damage every 0.55s, range 230.' },
        { tag: 'summon', label: 'Cluster', detail: '6 orange shots in a cone every 1.3s, 3 each, range 140.' },
        { tag: 'summon', label: 'Wanderer', detail: 'Charges 1.6s, then a hitscan blast strips 18, range 540.' },
        { tag: 'summon', label: 'Legion', detail: 'Minigun spins up over 1.5s, then 1.5 every 0.08s, range 250.' },
      ],
    },
    'void-saw': {
      basics:
        'A black buzzsaw follows you, rapidly cutting any enemy it touches and adding a little hollow. You move a bit '
        + 'faster while it runs, and your Voided Kin creatures it passes near speed up.',
      cast: 'R.',
      effects: [
        { tag: 'damage', label: 'Saw', detail: 'Lasts 6s. 2 damage + 1 hollow every 0.12s on touch (radius 14).' },
        { tag: 'buff', label: 'Speed', detail: '+15% move speed for you; +25% for Voided Kin within 80 of it.' },
      ],
    },
    'void-repulse': {
      basics:
        'A blast of dark energy bursts from the crystal. It throws every enemy far away from it and blasts their '
        + 'projectiles away too.',
      cast: 'F.',
      effects: [
        { tag: 'control', label: 'Repulse', detail: 'Enemies within 360 of the crystal take 6 and are thrown up to 320 away.' },
        { tag: 'utility', label: 'Deflect', detail: 'Enemy shots within 320 are turned straight away from it at 1.2× speed.' },
      ],
    },
    'void-kin': {
      basics:
        'The crystal awakens and sends out a giant void blast that knocks the enemy\'s soul out: a white crystal at the '
        + 'bottom of the arena. Your crystal becomes a portal and void creatures pour out, walking to the soul. The '
        + 'enemy must kill them before they reach it; creatures at the soul attack it, damaging the enemy.',
      cast: 'Q. Charged ultimate.',
      effects: [
        { tag: 'buff', label: 'Awakened', detail: 'The crystal can\'t be hurt for 6s. The blast deals 10.' },
        { tag: 'summon', label: 'Walkers', detail: '5 of them: 40 HP, medium speed, hit the soul for 4.' },
        { tag: 'summon', label: 'Flyers', detail: '4 of them: 18 HP, fast, hit the soul for 2.' },
        { tag: 'summon', label: 'Titan', detail: '1: 160 HP, slow, hits the soul for 9.' },
        { tag: 'damage', label: 'Soul', detail: 'Creatures at the soul attack every 0.8s. Hollow drains at half speed while the soul is out. Ends when all are dead or after 22s.' },
      ],
    },
  },
};

export default voidCodex;
