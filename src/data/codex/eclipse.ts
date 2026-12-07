import { ElementCodex } from '../AbilityCodex';

/**
 * Eclipse — a melee brawler whose face is half sun, half moon. Right-click swaps the sun kit
 * (twin daggers) for the moon kit (a giant lunar claymore) at any time, mid-attack included.
 *
 * Numbers come from the constants at the top of `kits/EclipseKit.ts`. No upgrades, mastery or perks yet.
 */
const eclipse: ElementCodex = {
  identity:
    'A brawler whose face is half sun and half moon. Right-click swaps between the sun kit, a pair of fast '
    + 'daggers, and the moon kit, a giant lunar claymore with long reach, at any time, even mid-attack. Both kits '
    + 'leave marks on the enemy, and the mix of marks decides which of four combos goes off.',

  passives: [
    {
      emoji: '🌗',
      name: 'Temporal Shift',
      basics:
        'Right-click swaps sun ⇄ moon at any time, mid-attack included. Every ability has a sun version and a moon '
        + 'version, and the tray shows the one for the form you are in.',
      effects: [
        { tag: 'utility', label: 'Swap', detail: 'Right-click, at most once every 0.16s.' },
      ],
    },
    {
      emoji: '☀️',
      name: 'Sun & Lunar Marks',
      basics:
        'Every 5 sun hits puts a sun mark over the enemy; every moon hit puts a lunar mark. Sun marks make them take '
        + 'more of your damage; lunar marks turn your damage on them into shield. A fourth mark sets off a combo '
        + 'decided by the three already there.',
      effects: [
        { tag: 'debuff', label: 'Sun mark', detail: '+8% of your damage taken per mark. Marks last 9s.' },
        { tag: 'shield', label: 'Lunar mark', detail: '15% of your damage to them comes back as shield per mark (up to 60).' },
        { tag: 'damage', label: '3 sun: Solar', detail: '18 damage in radius 95; for 4s your hits are true damage and they burn (3 every 0.5s).' },
        { tag: 'control', label: '3 moon: Chill', detail: '40% slow for 2.5s and 6 icy shards (6 damage each) at nearby foes.' },
        { tag: 'damage', label: '2 moon 1 sun: Blood', detail: '40% slow for 2.5s and 8 homing blood shards (5 damage each).' },
        { tag: 'dot', label: '2 sun 1 moon: Blue', detail: 'True burn of 4 every 0.5s for 4s that shields you.' },
      ],
    },
  ],

  abilities: {
    'ecl-strike': {
      basics:
        'Sun Strikes: hold for a very fast barrage of light dagger hits. Lunar Cleave: a slow, long-reaching sweep '
        + 'of the claymore that marks every hit. Swap freely between the two while holding.',
      cast: 'Hold Click. Right-click swaps sun ⇄ moon.',
      effects: [
        { tag: 'damage', label: 'Sun Strikes', detail: '3 damage every 0.11s, reach 64.' },
        { tag: 'damage', label: 'Lunar Cleave', detail: '18 damage every 0.9s, reach 120, and a lunar mark.' },
      ],
    },
    'ecl-barrage': {
      basics:
        'Three bursts with a short dash between, then a finisher. Each burst uses whichever form you are in. Sun '
        + 'finishes with a heavy stab that makes them take more damage; moon finishes with a claymore slam. Swap at '
        + 'least once and end on the matching form for a stronger finisher.',
      cast: 'E. Swap mid-barrage to empower the finisher.',
      effects: [
        { tag: 'damage', label: 'Sun burst', detail: '4 stabs of 4 damage, reach 78, dash 55.' },
        { tag: 'damage', label: 'Moon burst', detail: '12 damage slash, reach 132, dash 80.' },
        { tag: 'debuff', label: 'Sun stab', detail: '22 damage and +20% damage taken for 4s. Swapped: also 35% slow for 2s.' },
        { tag: 'damage', label: 'Moon slam', detail: '24 damage in radius 130. Swapped: a 12 damage blast in radius 175 and burning cracks (3 every 0.4s for 3.2s).' },
      ],
    },
    'ecl-mask': {
      basics:
        'Put on the mask of your current form. Mask of Light hits harder and makes your strikes burn health they '
        + 'cannot heal back. Mask of Dusk soaks hits, even true damage, and you resist more the more broken it is. '
        + 'Each mask has its own cooldown; wear both at once for one bigger pool.',
      cast: 'R. Lasts 18s; each mask has a 14s cooldown.',
      effects: [
        { tag: 'buff', label: 'Mask of Light', detail: '25 health, +25% damage, strikes ignite, 50% of hits on a burning foe scorch max HP.' },
        { tag: 'shield', label: 'Mask of Dusk', detail: '75 health that soaks true damage too; 10% to 40% resistance as it breaks.' },
        { tag: 'buff', label: 'Both', detail: '125 health; +15% damage in sun form, +15% resistance in moon form.' },
      ],
    },
    'ecl-path': {
      basics:
        'Path of Flame: dash to the cursor on a wild, looping route, burning everything you run through; swap to '
        + 'moon mid-dash to stop and slam. Moonleap: charge, then leap to the cursor and slam down; swap to sun '
        + 'mid-attack to unleash a flurry of slashes over the area instead.',
      cast: 'F, aimed at the cursor. Right-click mid-move to switch the finish.',
      effects: [
        { tag: 'movement', label: 'Path of Flame', detail: 'Up to 420 long; 7 damage to everything touched (every 0.28s).' },
        { tag: 'damage', label: 'Flame slam', detail: 'Swap to moon: 20 damage in radius 110.' },
        { tag: 'movement', label: 'Moonleap', detail: '0.9s charge, up to 380; 26 damage in radius 120.' },
        { tag: 'damage', label: 'Flurry', detail: 'Swap to sun: 8 slashes of 4 damage in radius 130 over 0.8s.' },
      ],
    },
    'ecl-penumbra': {
      basics:
        'Become your true self. Sun: a four-armed kin of the sun with relentless attack speed; right-click for '
        + 'Frostsun, tougher with wider strikes that chill. Moon: a huge armoured knight with a broadsword that '
        + 'shields you on hit; right-click for Bloodmoon, far more damage and less armour.',
      cast: 'Q. Charged ultimate. Lasts 10s; right-click flips the pair.',
      effects: [
        { tag: 'buff', label: 'Four-armed sun', detail: '×1.35 damage, ×1.15 move speed, a strike every 0.055s.' },
        { tag: 'buff', label: 'Frostsun', detail: '×1.05 damage, 25% resistance, ×1.3 reach, chills.' },
        { tag: 'shield', label: 'Knight', detail: '×1.5 damage, 50% resistance, ×1.6 reach, 5 shield per hit.' },
        { tag: 'buff', label: 'Bloodmoon', detail: '×1.9 damage, 25% resistance, ×1.4 reach.' },
      ],
    },
  },
};

export default eclipse;
