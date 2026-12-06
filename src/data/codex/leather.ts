import { ElementCodex } from '../AbilityCodex';

/**
 * Leather — a cowboy with a whip, a revolver on a strap, a lasso, a branding iron and a horse.
 *
 * Verified against `src/elements/leather.ts` and `kits/LeatherKit.ts`; every number is a constant at
 * the top of the kit. No upgrades, mastery or perks yet.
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
        'A branded enemy wears a glowing horseshoe for 12 seconds. Everything that hits them does more, and if '
        + 'they take a lot of damage in a short time the brand catches fire.',
      effects: [
        { tag: 'debuff', label: 'Vulnerable', detail: '×1.2 damage taken from every source.' },
        { tag: 'dot', label: 'Brand fire', detail: '40 damage inside 2s lights it: 7 damage every 0.5s for 4s.' },
        { tag: 'dot', label: 'Rope burn', detail: 'Under your lasso: 8 damage a second.' },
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
        { tag: 'damage', label: 'Lash', detail: '12 damage and a 0.1s stun.' },
        { tag: 'control', label: 'Crack', detail: 'With the edge: 26 damage and a 0.5s stun.' },
        { tag: 'area', label: 'Reach', detail: 'The whip is 175px long; one hit per enemy every 0.35s.' },
      ],
    },
    'leather-barrel': {
      basics:
        'The revolver flies out on a strand of leather, spins on the strap and fires six rounds at the nearest '
        + 'enemy, then comes back. If an enemy is branded, a reload dial pops up as it lands back in your hand: '
        + 'press E while the hand is in the red-hot band to reset the cooldown. Miss and that reload is lost.',
      cast: 'E, at the cursor (up to 300px). 7s cooldown; E again on the dial to quick-reload.',
      effects: [
        { tag: 'damage', label: 'Bullets', detail: '6 rounds, 7 damage each.' },
        { tag: 'utility', label: 'Quick reload', detail: 'Branded enemy only: the band is 45–62% of a 1.1s dial. No limit in a row.' },
      ],
    },
    'leather-lasso': {
      basics:
        'Throw a loop. An enemy it catches is slowed and takes more damage; every step they take loosens the '
        + 'rope and weakens both, until it snaps. Recast to haul them right in front of you.',
      cast: 'R, at the cursor (400px). 9s cooldown; R again to pull.',
      effects: [
        { tag: 'control', label: 'Slow', detail: 'Up to 50%, falling as they move; snaps after 380px or 8s.' },
        { tag: 'debuff', label: 'Exposed', detail: 'Up to ×1.25 damage taken, falling with the slow.' },
        { tag: 'control', label: 'Haul', detail: 'Pulls them 50px in front of you and holds them 0.3s.' },
      ],
    },
    'leather-brand': {
      basics:
        'Poke a red-hot branding iron forward. Whoever it touches is branded for 12 seconds (see Branded).',
      cast: 'F, along the aim (82px). 8s cooldown.',
      effects: [
        { tag: 'damage', label: 'Poke', detail: '8 damage.' },
        { tag: 'debuff', label: 'Brand', detail: '12s: ×1.2 damage taken, brand fire, rope burn, quick reloads, rifle ×2.5.' },
      ],
    },
    'leather-steed': {
      basics:
        'Ride a horse made of leather for 9 seconds. It skates after the cursor and tramples whoever it runs '
        + 'over; strands of leather fly off it and tie enemies behind it, right under the hind hooves. You carry a '
        + 'hunting rifle with three rounds — Click fires one.',
      cast: 'Q. Charged ultimate. Click fires the rifle while it has rounds.',
      effects: [
        { tag: 'damage', label: 'Trample', detail: '9 damage, every 0.35s per enemy under the horse.' },
        { tag: 'control', label: 'Strands', detail: 'One every 0.8s (320px): 6 damage and tied behind the horse for 2s.' },
        { tag: 'damage', label: 'Rifle', detail: '3 hitscan rounds: 30 damage, 75 against the branded.' },
      ],
    },
  },
};

export default leather;
