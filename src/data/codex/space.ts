import { ElementCodex } from '../AbilityCodex';

/**
 * Space — space as the concept (what things take up), in red and white hollow squares.
 *
 * Verified against `src/elements/space.ts` and `kits/SpaceKit.ts`; every number is a constant at the
 * top of the kit, or of `kits/SpaceWorld.ts` for Reformation.
 */
const space: ElementCodex = {
  identity:
    'A fighter who bends the room instead of the enemy. It cuts the arena smaller, hauls the enemy into a '
    + 'knot of squares, and then makes walls to dash them into — Blitz erupts hardest off a wall that comes '
    + 'early, and Constrict and Spatial Swap both make walls.',

  passives: [],

  abilities: {
    'space-slice': {
      basics:
        'Stab forward with a red dagger, and four more in a line in front of it, each one whiter and '
        + 'weaker than the last. Point blank, the red daggers do the work; at reach, only the white tips land.',
      cast: 'Click (hold to keep stabbing). 0.65s cooldown.',
      effects: [
        { tag: 'damage', label: 'Daggers', detail: '9 / 7 / 5 / 3.5 / 2.5 damage, nearest first, 45ms apart. Each is 30px long; the chain reaches 165px.' },
      ],
      upgrade: {
        basics: 'Dance of the Daggers: where the line meets a wall or anything solid, it bounces toward the nearest enemy and a whole new burst of five begins, red dagger first.',
        effects: [
          { tag: 'damage', label: 'Bounce', detail: 'Up to 2 a stab. Each burst is worth 80% of the one before.' },
          { tag: 'utility', label: 'Bounces off', detail: 'The arena edge, seams, Swap squares, loose cubes, saws.' },
        ],
      },
    },
    'space-constrict': {
      basics:
        'Hold E and drag to draw a seam across the arena; let go to cut. For 5 seconds the side away from you '
        + 'is gone: nobody can step into it, and anyone standing there is cut and thrown back out across the seam. '
        + 'Tap instead of dragging and the seam runs through the cursor, square to your aim. The seam is a wall for Blitz.',
      cast: 'E, hold and drag. 9s cooldown.',
      effects: [
        { tag: 'area', label: 'Cut', detail: 'Lasts 5s. Always leaves 50px of floor between you and the seam, and never cuts off more than 60% of the arena.' },
        { tag: 'damage', label: 'Severed', detail: '16 damage to anyone on the far side when it lands; they are shoved back onto the floor.' },
      ],
      upgrade: {
        basics: 'World Eater: cuts last twice as long, two can be open at once, and edges give you speed.',
        effects: [
          { tag: 'area', label: 'Cuts', detail: '10s, two at a time. Together they always leave 28% of the arena.' },
          { tag: 'movement', label: 'Edge speed', detail: '40% faster for 1s after touching a wall or a cut.' },
        ],
      },
    },
    'space-swap': {
      basics:
        'Summon a cluster of red and white squares at your cursor. It pulls enemies within reach toward it, '
        + 'harder the longer they stay; pulled all the way in, they are stunned and the cluster rests for 5 seconds '
        + 'before it pulls again. Press R again to teleport onto the cluster, ending it and scattering four large '
        + 'squares that are solid for 5 seconds — and walls for Blitz.',
      cast: 'R, at the cursor (up to 360px away). Recast to teleport. 10s cooldown after the teleport.',
      effects: [
        { tag: 'control', label: 'Pull', detail: 'Within 250px: 40px/s, plus 120px/s for every second they stay, up to 340px/s. Lasts 12s.' },
        { tag: 'control', label: 'Stun', detail: '0.5s on touching the cluster; it then rests for 5s.' },
        { tag: 'movement', label: 'Swap', detail: 'Teleport onto the cluster.' },
        { tag: 'summon', label: 'Squares', detail: 'Four 36px solid squares flung ~60px out, for 5s.' },
      ],
      upgrade: {
        basics: 'Cubical Curse: whoever reaches the middle becomes a cube. Everything hits them more easily, they jam in gaps they used to fit through, and they are a wall for everyone else, Blitz included.',
        effects: [
          { tag: 'debuff', label: 'Cube', detail: '5s. Hitbox 50% bigger; solid as a 62px square.' },
        ],
      },
    },
    'space-blitz': {
      basics:
        'Dash forward with red and white lightning crackling behind you. Hit a wall — the arena edge, a Constrict '
        + 'seam or a Swap square — and the lightning erupts all around you. The sooner the wall comes, the bigger '
        + 'the blast; reach the end of the dash with no wall and nothing erupts.',
      cast: 'F, toward the cursor. 7s cooldown.',
      effects: [
        { tag: 'movement', label: 'Dash', detail: '900px/s for up to 0.62s (about 560px).' },
        { tag: 'damage', label: 'Eruption', detail: '70 damage off a wall struck at once, falling to 18 by the end of the dash. 150px radius.' },
      ],
      upgrade: {
        basics: 'Kugel Blitz: an eruption throws you off again at once in a random open direction, until a dash meets nothing or you press F.',
        effects: [
          { tag: 'damage', label: 'Again', detail: 'Each is worth 55% of the one before, up to 8 more.' },
        ],
      },
    },
    'space-reform': {
      basics:
        'You jump into a white portal, and it opens until the enemy is gone too. On the other side is a small square world with red '
        + 'walls. The bar at the top is its stability; when it runs out the world breaks and you are both back in the arena. Under the '
        + 'bar are effects to switch on and off, by clicking them or with the number keys, and each drains stability faster. In '
        + 'Invasion and boss fights the world closes round whoever is near you and leaves the rest of the room alone.',
      cast: 'Q. Charged ultimate. Click the effects, or press 1, 2 and 3.',
      effects: [
        { tag: 'area', label: 'World', detail: '390px across, about 22s with nothing switched on. Each effect costs 3 stability to switch on.' },
        { tag: 'area', label: 'Cut', detail: 'The world shrinks to 68% of its size. 2.5 stability a second.' },
        { tag: 'summon', label: 'Shatter', detail: '9 small cubes you can push about. They are solid: Blitz erupts on them. 1.5 a second.' },
        { tag: 'damage', label: 'Collapse', detail: 'A saw flies through the middle about every 2.4s: 9 every 0.2s to anyone touching it, you included. Blitz into one and it bursts into 10 splinters of 9. 3 a second.' },
      ],
      upgrade: {
        basics: 'Reality Throne: you arrive on a throne over the world and hop down into it. Four great cubes float outside; grab one with the mouse and slam it into a wall.',
        effects: [
          { tag: 'damage', label: 'Slam', detail: '34 to enemies within 90px of that wall, 9 splinters of 7, then 26 more and a 0.45s stun when they hit the far side. Costs 5 stability.' },
          { tag: 'damage', label: 'Domination', detail: 'A ring of swords: 5 every 0.4s to enemies within 92px. 3 stability a second. Key 4.' },
        ],
      },
    },
  },

  mastery: {
    'space-unconstricted': {
      basics:
        'The edge of the arena is a door to the other side, and the space you cut off is yours to walk in. Nobody can follow. The nothing around your '
        + 'Reformation counts as cut space too. Blitz still stops and erupts at the arena edge.',
      effects: [
        { tag: 'buff', label: 'In a cut', detail: '40% faster, 10% more damage, cooldowns 60% quicker, bad effects wear off twice as fast.' },
        { tag: 'buff', label: 'Where two meet', detail: '80% faster, 40% more damage, cooldowns 2.5 times as quick, bad effects 3.5 times.' },
        { tag: 'damage', label: 'Blitz out', detail: 'Erupts as you leave cut space, and again on whatever you hit.' },
        { tag: 'utility', label: 'Going round', detail: 'Not in Invasion, boss fights or mapped rooms, whose edges are real walls.' },
      ],
    },
    'space-paths': {
      basics:
        'Red air spreads round you, and you blink to every surface inside it, throwing a dagger at the nearest enemy from each, before you land back where you started.',
      cast: 'C. 13s cooldown. Needs at least one surface in reach.',
      effects: [
        { tag: 'area', label: 'Red air', detail: '210px.' },
        { tag: 'damage', label: 'Dagger', detail: '8 each, one from every surface, up to 16.' },
        { tag: 'utility', label: 'Surfaces', detail: 'A wall or a seam is 1. A Swap square, a loose cube or a cursed enemy is 4.' },
      ],
    },
  },
};

export default space;
