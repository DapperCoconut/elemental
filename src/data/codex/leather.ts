import { ElementCodex } from '../AbilityCodex';

/**
 * Leather — a cowboy with a whip, a revolver on a strap, a lasso, a branding iron and a horse.
 *
 * Verified against `src/elements/leather.ts` and `kits/LeatherKit.ts`; every number is a constant at
 * the top of the kit. Upgrades 2026-12-30. No mastery yet.
 */
const leather: ElementCodex = {
  identity:
    'A cowboy who works up close and at the end of a rope. Lasso them, haul them in, brand them — and '
    + 'everything after that hits harder: the Barrel Whip reloads as fast as your timing allows, the rope '
    + 'burns, a burst of damage sets them alight, and the rifle on the leather horse hits like a train.',

  passives: [
    {
      name: 'Branded',
      emoji: '🔥',
      basics:
        'A branded enemy wears a golden longhorn for 12 seconds. Everything that hits them does more, and if '
        + 'they take a lot of damage in a short time the brand catches fire.',
      effects: [
        { tag: 'debuff', label: 'Vulnerable', detail: '×1.12 damage taken from every source.' },
        { tag: 'dot', label: 'Brand fire', detail: '50 damage inside 2s lights it: 5 damage every 0.5s for 4s.' },
        { tag: 'dot', label: 'Rope burn', detail: 'Under your lasso: 4 damage a second.' },
      ],
    },
  ],

  abilities: {
    'leather-whip': {
      basics:
        'Every click lashes the whip across your aim. Keep the button held and the tip follows the cursor, so '
        + 'dragging it across an enemy lashes them too. Only the fast-moving part of the whip hurts — and the very '
        + 'end of it cracks.',
      cast: 'Click (hold and drag to keep lashing). 0.45s cooldown.',
      effects: [
        { tag: 'damage', label: 'Lash', detail: '8 damage and a 0.1s stun.' },
        { tag: 'control', label: 'Crack', detail: 'With the edge: 18 damage and a 0.5s stun. An enemy takes the long stun at most every 2.5s.' },
        { tag: 'area', label: 'Reach', detail: 'The whip is 175px long; one hit per enemy every 0.45s.' },
      ],
      upgrade: {
        basics:
          'Knotting: the whip grows longer and has red knots tied along it. Every knot that strikes is its own hit, so a lash that lays '
          + 'several across an enemy hits several times. Brand, or a pass through burning scraps, heats them.',
        effects: [
          { tag: 'area', label: 'Reach', detail: '215px instead of 175.' },
          { tag: 'damage', label: 'Knots', detail: 'Five, 4 damage each, each one once per enemy every 0.45s.' },
          { tag: 'damage', label: 'Heated', detail: '6 damage each for 2.5s.' },
        ],
      },
    },
    'leather-barrel': {
      basics:
        'The revolver flies out on a strand of leather, spins on the strap and fires six rounds at the nearest '
        + 'enemy, then comes back. If an enemy is branded, a reload dial pops up as it lands back in your hand: '
        + 'press E while the hand is in the red-hot band to reset the cooldown. Miss and that reload is lost.',
      cast: 'E, at the cursor (up to 300px). 8s cooldown; E again on the dial to quick-reload.',
      effects: [
        { tag: 'damage', label: 'Bullets', detail: '6 rounds, 5 damage each.' },
        { tag: 'utility', label: 'Quick reload', detail: 'Branded enemy only: the band is 45–62% of a 1.1s dial. No limit in a row.' },
      ],
      upgrade: {
        basics:
          'Hot Loads: the band is wider and has a flaming stretch in the middle. Land on that and the revolver you throw next is on fire.',
        effects: [
          { tag: 'utility', label: 'Wider band', detail: '25% of the dial instead of 17%. The flaming stretch is the middle 8%.' },
          { tag: 'damage', label: 'Flaming rounds', detail: '12 bullets instead of 6: 3 damage each, 4 to the branded.' },
          { tag: 'dot', label: 'Alight', detail: '2 damage every 0.5s for 2s.' },
          { tag: 'damage', label: 'Spinning gun', detail: '5 damage every 0.5s to anyone within 34px of it.' },
        ],
      },
    },
    'leather-lasso': {
      basics:
        'Throw a loop. An enemy it catches is slowed and takes more damage; every step they take loosens the '
        + 'rope and weakens both, until it snaps. Recast to haul them right in front of you.',
      cast: 'R, at the cursor (400px). 11s cooldown; R again to pull.',
      effects: [
        { tag: 'control', label: 'Slow', detail: 'Up to 40%, falling as they move; snaps after 380px or 8s.' },
        { tag: 'debuff', label: 'Exposed', detail: 'Up to ×1.15 damage taken, falling with the slow.' },
        { tag: 'control', label: 'Haul', detail: 'Pulls them 50px in front of you and holds them 0.3s.' },
      ],
      upgrade: {
        basics:
          'Lasso Slam: the recast hauls them in, then slams them down toward your cursor and lets go. Scraps of their leather stay '
          + 'burning on the floor. Whip through the flames and your whip tip catches fire.',
        effects: [
          { tag: 'damage', label: 'Slam', detail: '18 damage and a 0.25s stun, 135px toward the cursor.' },
          { tag: 'dot', label: 'Scraps', detail: 'Six, for 4s: 3 damage every 0.5s to enemies touching them, and sets them alight.' },
          { tag: 'buff', label: 'Lit whip', detail: 'For 2.5s the tip deals 5 more and sets enemies alight. It brands too if you own Brand Whip.' },
        ],
      },
    },
    'leather-brand': {
      basics:
        'Poke a red-hot branding iron forward. Whoever it touches is branded for 12 seconds (see Branded).',
      cast: 'F, along the aim (82px). 14s cooldown.',
      effects: [
        { tag: 'damage', label: 'Poke', detail: '6 damage.' },
        { tag: 'debuff', label: 'Brand', detail: '12s: ×1.12 damage taken, brand fire, rope burn, quick reloads, rifle ×1.6.' },
      ],
      upgrade: {
        basics:
          'Brand Whip: using the iron leaves your next whip scorching for 2.5s. The tip brands whoever it cracks, and an enemy wearing '
          + 'both brands is worse off than with one. While an enemy wears both, the reload dial has a second band.',
        effects: [
          { tag: 'damage', label: 'Scorching tip', detail: '5 more damage, sets them alight, and brands them.' },
          { tag: 'debuff', label: 'Two brands', detail: '×1.2 damage taken instead of ×1.12. Brand fire lights at 38 damage instead of 50, and ticks for 7 instead of 5. The second brand does not make the first last longer.' },
          { tag: 'utility', label: 'Two bands', detail: 'Only while an enemy wears both brands. A 1.3s dial. One band reloads as usual. Both throws two revolvers at once, and each is on fire if its band was landed in the flaming stretch.' },
        ],
      },
    },
    'leather-steed': {
      basics:
        'Ride a horse made of leather for 8 seconds. It skates after the cursor and tramples whoever it runs '
        + 'over; strands of leather fly off it and tie enemies behind it, right under the hind hooves. You carry a '
        + 'hunting rifle with three rounds — Click fires one.',
      cast: 'Q. Charged ultimate. Click fires the rifle while it has rounds.',
      effects: [
        { tag: 'damage', label: 'Trample', detail: '6 damage, every 0.45s per enemy under the horse.' },
        { tag: 'control', label: 'Strands', detail: 'One every 0.8s (320px): 4 damage and tied behind the horse for 2s. Nobody can be tied again for 1.8s after.' },
        { tag: 'damage', label: 'Rifle', detail: '3 hitscan rounds: 20 damage, 32 against the branded.' },
      ],
      upgrade: {
        basics:
          'Iron Horse: an empty rifle reloads on the same dial as the revolver while an enemy is branded. Using Brand while you ride '
          + 'also brands the steed.',
        effects: [
          { tag: 'utility', label: 'Rifle reload', detail: 'E in a band: 2 rounds. With two bands, both give 4. Rounds loaded in the flaming stretch deal 5 more and set enemies alight.' },
          { tag: 'buff', label: 'Branded steed', detail: '×1.65 speed instead of ×1.45, and it turns faster.' },
          { tag: 'damage', label: 'Trample', detail: '9 instead of 6.' },
          { tag: 'dot', label: 'Dragged', detail: '3 damage every 0.3s to whoever is tied behind it.' },
        ],
      },
    },
  },
};

export default leather;
