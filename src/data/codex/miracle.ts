import { ElementCodex } from '../AbilityCodex';

/**
 * Miracle — a white being with golden eyes held shut.
 *
 * Verified against `src/elements/miracle.ts` and `kits/MiracleKit.ts`; every number is a constant at the
 * top of the kit. No upgrades, mastery or perks yet.
 */
const miracle: ElementCodex = {
  identity:
    'A white being with golden eyes held shut, hung about with floating golden ornaments. It wins on luck pushed '
    + 'to the extreme — it never needs to open its eyes to beat you.',

  passives: [],

  abilities: {
    'miracle-fortune': {
      basics:
        'Release a burst of angelic white energy around you. It deals no damage itself. Enemy projectiles it touches glow white but fly on '
        + 'as normal — they can still hit you. A glowing shot that reaches a wall instead rebounds onto the enemy, '
        + 'speeding up until it hits; it never misses. A piercing shot can go through you and still rebound.',
      cast: 'Click. 0.9s between bursts.',
      effects: [
        { tag: 'area', label: 'Burst', detail: '120px radius. No damage.' },
        { tag: 'utility', label: 'Glowing shots', detail: 'Enemy shots in the burst (for 0.26s) glow; at a wall they rebound onto the enemy.' },
        { tag: 'damage', label: 'Rebound', detail: 'A rebound deals the shot\'s own damage (at least 4).' },
      ],
    },
    'miracle-twice': {
      basics:
        'A yellow circle appears at your cursor and wanders about. After 2 seconds lightning strikes wherever it '
        + 'is. If the strike hits an enemy, a second strike lands on the same spot 2 seconds later, twice as wide.',
      cast: 'E. 5s cooldown.',
      effects: [
        { tag: 'damage', label: 'Strike', detail: '26 in a 52px radius.' },
        { tag: 'damage', label: 'Second strike', detail: '26 in a 104px radius, only after a hit.' },
      ],
    },
    'miracle-tunnel': {
      basics:
        'Teleport toward your cursor, through anything inside the arena (never out of it). A white aura lingers '
        + 'along the path, and enemy projectiles that cross it glow white just as Undeniable Fortune makes them.',
      cast: 'R. 7s cooldown.',
      effects: [
        { tag: 'movement', label: 'Teleport', detail: '230px.' },
        { tag: 'area', label: 'Aura', detail: '5s, 36px wide; makes enemy shots that cross it glow.' },
      ],
    },
    'miracle-combust': {
      basics:
        'Only after 3 seconds without taking damage. The nearest enemy to your cursor glows, then explodes into '
        + 'tiny pieces. While in pieces they cannot move or act, and only the pieces can be hit — each has its own '
        + 'hitbox. Then they recombine and carry on.',
      cast: 'F. Needs 3s untouched. 14s cooldown.',
      effects: [
        { tag: 'damage', label: 'Explosion', detail: '20 after a 0.9s glow.' },
        { tag: 'control', label: 'Pieces', detail: '2.8s: 7 pieces, held, hidden and disarmed.' },
        { tag: 'damage', label: 'Piece hits', detail: 'An area hit passes 60% of its damage on for every piece it catches; a shot passes all of it.' },
      ],
    },
    'miracle-hailmary': {
      basics:
        'Only at 50 health or less. Fly to the top of the screen on angel wings — invincible, but unable to attack — '
        + 'and bombard the enemy with a laser while you both race to click the eyes that open on screen: golden '
        + 'ones for you, red ones for them. Win and the beam consumes them; lose and you descend and the fight goes on.',
      cast: 'Q. Charged ultimate. Needs 50 health or less.',
      effects: [
        { tag: 'buff', label: 'Invincible', detail: 'From take-off until you land again.' },
        { tag: 'control', label: 'Race', detail: '5s. Neither side can attack while it runs.' },
        { tag: 'damage', label: 'Consume', detail: '80 if you win: 40 ticks of 2 over 2s.' },
      ],
    },
  },
};

export default miracle;
