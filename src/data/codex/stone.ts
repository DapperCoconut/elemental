import { ElementCodex } from '../AbilityCodex';

/**
 * Stone — the rune shaman under Stone Force.
 *
 * Verified against `src/elements/stone.ts` and `kits/StoneKit.ts`; every number is a constant at
 * the top of the kit. No upgrades, mastery or perks yet.
 */
const stone: ElementCodex = {
  identity:
    'The one element that lives side-on. Gravity holds the shaman to the bottom of the arena; he jumps, '
    + 'climbs the walls and hangs from the roof, and everything he throws falls — harder the further it '
    + 'drops. Build slabs to stand on, ride geysers up, and bring the ceiling down.',

  passives: [
    {
      name: 'Stone Force',
      emoji: '🪨',
      basics:
        'Gravity pulls you to the bottom of the arena. A and D walk, Space jumps (let go early for a short '
        + 'hop). Hold W against a side wall to climb it. Reach the top and you hang from it: A and D shuffle '
        + 'along, S or Space lets go. S + Space drops through a slab you are standing on. Only you fall — '
        + 'your foes still move freely.',
      effects: [
        { tag: 'movement', label: 'Jump', detail: '~150px high. Wall jump (once per airtime, resets on landing or hanging): Space while pressed against a side wall or the end of a rock formation.' },
        { tag: 'movement', label: 'Hang', detail: 'Cling to the ceiling and move along it at 85% speed.' },
      ],
    },
  ],

  abilities: {
    'stone-lob': {
      basics:
        'Throw a rock toward the cursor. Gravity drags it down hard, so it arcs; the further it falls from '
        + 'the top of its arc, the harder it hits. Lob from above.',
      cast: 'Click (hold to keep throwing). 0.55s cooldown.',
      effects: [
        { tag: 'damage', label: 'Rock', detail: '8 damage, +7 per 100px it fell, up to 46.' },
      ],
    },
    'stone-form': {
      basics:
        'Hold E and drag the mouse: a stone slab rises between where you pressed and where you let go '
        + '(a tap raises a plank). Land on it from above; jump up through it from below. Enemy bullets '
        + 'that hit it are stopped, and it cracks until it breaks.',
      cast: 'Hold E, drag, release. 5s cooldown. Up to 3 slabs; each lasts 20s.',
      effects: [
        { tag: 'summon', label: 'Platform', detail: 'Up to 260×140px.' },
        { tag: 'shield', label: 'Wall', detail: '70 hp, +1 per 180px² of slab.' },
      ],
    },
    'stone-statue': {
      basics:
        'Turn into a solid stone statue and slam straight down. Hitting the floor, a slab or a foe bursts '
        + 'in a quake that knocks rocks up into the air — they come back down on whoever is near. On the '
        + 'ground, you hop first. Land on your own geyser and you bounce off it for a second impact.',
      cast: 'R. 7s cooldown.',
      effects: [
        { tag: 'damage', label: 'Impact', detail: '12 + 40 per 360px fallen (up to 84), in 70–196px; knocks foes up.' },
        { tag: 'shield', label: 'Stone', detail: 'Take 40% damage while a statue.' },
      ],
    },
    'stone-rend': {
      basics:
        'Slam the surface beneath you — the floor or a slab — and a geyser of water bursts out, launching '
        + 'you high. Anything that falls onto it (rocks, stalactites, a falling slab, a statue) bounces back '
        + 'up, and the jet keeps pushing whatever is inside it.',
      cast: 'F. 6s cooldown. Up to 2 geysers; each lasts 14.4s.',
      effects: [
        { tag: 'damage', label: 'Eruption', detail: '12 damage to foes in the column and knocks them up; 4 every 0.5s after.' },
        { tag: 'movement', label: 'Launch', detail: '~340px straight up.' },
      ],
    },
    'stone-catacombs': {
      basics:
        'Only while hanging from the ceiling. You glow with old magic as stalactites grow along the whole '
        + 'roof; 1.5 seconds later it erupts. Every stalactite and a rain of rock fall, and every slab you '
        + 'made falls with them, crushing what is underneath.',
      cast: 'Q while hanging. Charged ultimate.',
      effects: [
        { tag: 'damage', label: 'Stalactites', detail: '36 + 5 per 100px fallen, up to 64; they pierce.' },
        { tag: 'damage', label: 'Falling slabs', detail: '28–48 to everyone under one.' },
      ],
    },
  },
};

export default stone;
