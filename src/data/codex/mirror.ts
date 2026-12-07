import { ElementCodex } from '../AbilityCodex';

/**
 * Mirror — a fragile glass being with a bone flute: a quarter of the health, three deaths that do
 * not stick, and a ghoul version of every ability.
 *
 * Numbers come from the constants at the top of `kits/MirrorKit.ts`. No upgrades, mastery or perks yet.
 */
const mirror: ElementCodex = {
  identity:
    'A fragile, cracked being of glass with a dark bone flute. It has a quarter of the usual health, but it '
    + 'dies three times before it stays dead, and every death turns it into an invisible, untouchable ghoul '
    + 'with an ability set of its own.',

  passives: [
    {
      emoji: '🪞',
      name: 'Shatter Soul',
      basics:
        'You have 100 health instead of 400. When you die, you shatter into glass shards and walk the '
        + 'colour-inverted mirror realm as a black ghoul, watched by shadow figures with red eyes. Black goo '
        + 'oozes out of the great mirror at the top of the arena down to your shards, and when it reaches '
        + 'them you reform there with full health. Three times a game.',
      effects: [
        { tag: 'resource', label: 'Health', detail: 'Max health is a quarter of normal (400 → 100).' },
        { tag: 'utility', label: 'Revives', detail: '3 per game. The goo takes 15s to reach the shards; you reform where the shards rest, at full health.' },
        { tag: 'buff', label: 'Ghoul form', detail: 'Invisible and invincible, 25% faster. Every ability is swapped for its ghoul version.' },
        { tag: 'utility', label: 'The great mirror', detail: 'Really reflects the arena. Souls drained by Soul Leech fog over in it, and at 3 doses the reflection is gone.' },
      ],
    },
  ],

  abilities: {
    'mir-flare': {
      basics:
        'Blow into the bone flute: a pool of light-swallowing shadow opens at your cursor, and dark claws slash '
        + 'at any enemy standing in it. As a ghoul, slash forward with black claws instead (the enemy can see the '
        + 'claws). During Bad Fortunes, the click commands the monstrosities.',
      cast: 'Click (hold to keep playing), at the cursor.',
      effects: [
        { tag: 'area', label: 'Shadow pool', detail: '64px radius, lasts 3.2s, up to 420px away. Up to 3 at once. Every 1.1s.' },
        { tag: 'dot', label: 'Claws', detail: '5 damage every 0.45s to each enemy in a pool.' },
        { tag: 'damage', label: 'Ghoul: Black Claws', detail: '12 damage in an 85px arc in front, every 0.55s.' },
        { tag: 'utility', label: 'Command', detail: 'During Bad Fortunes: the monstrosities attack whoever is nearest the clicked point for 2.5s.' },
      ],
    },
    'mir-slam': {
      basics:
        'Slam a fist into the floor: it shatters round you, and a black hand reaches out of the crack for the '
        + 'nearest enemy. They must mash Space to break free; if they cannot, they are dragged into the mirror realm, '
        + 'pitch dark but for a flashlight, full of toothy creatures that only light drives off. You become a ghoul '
        + 'to hunt them until they find the exit mirror. As a ghoul, E is a horrific screech instead.',
      cast: 'E.',
      effects: [
        { tag: 'damage', label: 'Slam', detail: '14 damage in a 110px circle. Cooldown 10s.' },
        { tag: 'control', label: 'Black hand', detail: 'Grabs the nearest enemy within 170px and drags them toward the crack for 2.4s. 9 presses of Space break free.' },
        { tag: 'control', label: 'Mirror realm', detail: 'Up to 9s. A random exit mirror at least 280px away. 7 critters, 4 damage per bite; a flashlight (300px cone) dispels them for 1.2s.' },
        { tag: 'damage', label: 'Ghoul: Screech', detail: '6 damage in 220px and a 2.6s unstoppable retreat; jumpscares the one it hits. Cooldown 9s.' },
      ],
    },
    'mir-leech': {
      basics:
        'Launch a black leech. It feeds on the first enemy it reaches, then drops off and crawls back to you; pick it '
        + 'up for a dose of their soul. Hold R to inject a dose: for a few seconds you become a shadow of their element, '
        + 'with all of their abilities. As a ghoul, R summons three corrupted copies of the enemy that creep in '
        + 'when not looked at.',
      cast: 'R to launch; hold R with a dose banked to inject.',
      effects: [
        { tag: 'dot', label: 'Feeding', detail: '2 damage every 0.4s for 3s (15). Flies 520px. Cooldown 9s.' },
        { tag: 'resource', label: 'Soul doses', detail: 'Up to 3. Picking a fed leech up gives a dose and heals 8.' },
        { tag: 'buff', label: 'Inject', detail: 'Hold 0.45s: become their element for 6.5s. A soul that cannot be worn heals 25 instead.' },
        { tag: 'summon', label: 'Ghoul: Corrupted Reflections', detail: '3 copies at 260px, for 9s. Creep in at 55px/s unless looked at (then back off at 75px/s). 10 damage on reaching them. Cooldown 12s.' },
      ],
    },
    'mir-swap': {
      basics:
        'Shatter and reform at the exact mirror image of where you stand, across the middle of the arena. The glass '
        + 'cuts whoever is close at both ends. As a ghoul, F pulls your shards to you, shredding every enemy on the way.',
      cast: 'F.',
      effects: [
        { tag: 'movement', label: 'Mirrored', detail: 'Reflected across the arena\'s centre line, 0.22s in transit (untouchable). Cooldown 8s.' },
        { tag: 'damage', label: 'Shatter', detail: '6 damage in 70px where you leave and where you land.' },
        { tag: 'damage', label: 'Ghoul: Shard Storm', detail: '14 shards fly to you; each deals 3 to every enemy it passes. You reform where they land. Cooldown 6s.' },
      ],
    },
    'mir-fortunes': {
      basics:
        'The great mirror shatters. Grinners and three other kinds of monstrosity pour out while black goo floods the '
        + 'arena, dragging at enemy legs; your click commands them. As a ghoul, your ghoul crawls out through the mirror '
        + 'too, seen but untouchable, hitting harder until you reform.',
      cast: 'Q (ultimate, charged by damage).',
      effects: [
        { tag: 'summon', label: 'Monstrosities', detail: 'For 12s, one every 0.55s, up to 10: Grinners (4/bite), Stalkers (7, 55px reach), Maws (12) and Watchers (6-damage tears). Area damage kills them.' },
        { tag: 'control', label: 'Goo flood', detail: 'Spreads over 2.5s; enemies in it move 20% slower.' },
        { tag: 'buff', label: 'Ghoul: Emerge', detail: 'A dead Mirror crawls out of the glass: visible, still invincible, all damage ×1.5 until it reforms.' },
      ],
    },
  },
};

export default mirror;
