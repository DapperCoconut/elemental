import { ElementCodex } from '../AbilityCodex';

/**
 * Mirror — a silvered-glass being with an ornate hand mirror that fights with the enemy's kit.
 *
 * Numbers come from the constants at the top of `kits/MirrorKit.ts`. No upgrades, mastery or perks yet.
 */
const mirror: ElementCodex = {
  identity:
    'A being of silvered glass in gilded bands, holding an ornate hand mirror. It has no attacks of its own: '
    + 'its click is the enemy\'s click shattered into a fractal, its E is whichever of their abilities it copied, '
    + 'and its ultimate makes it their whole kit.',

  passives: [
    {
      emoji: '🪞',
      name: 'Reflection',
      basics:
        'Everything you copy is the real thing: their ability runs through their own kit, with their shop upgrades, '
        + 'its own cooldown and its own controls (hold, recast, right-click). For a few seconds after you use a stolen '
        + 'ability, their kit stays with you, so its forms, summons and held casts keep working.',
      effects: [
        { tag: 'utility', label: 'Borrowed kit', detail: 'Stays carried 5s after each stolen cast. Copy mode returns to your own keys after 2.5s idle, or on any other key or click.' },
        { tag: 'utility', label: 'Their upgrades', detail: 'A copied ability brings the enemy\'s shop upgrades for it (none from your own save).' },
      ],
    },
  ],

  abilities: {
    'mir-flare': {
      basics:
        'Cast the enemy\'s own click toward the cursor, distorted. Each projectile it makes sheds split-offs, '
        + 'copies of it with the same effects, and every split-off sheds its own. A melee or area click is carried '
        + 'by a glass fractal instead: glass shards cut, and the click is cast again from the fractal\'s branch points.',
      cast: 'Click (hold to keep casting), toward the cursor.',
      effects: [
        { tag: 'damage', label: 'Projectile fractal', detail: 'The copied shot sheds 2 split-offs at 90px and 180px; each sheds 2 at 70px and 140px; each of those sheds 2 at 60px. 1 → 4 → 16 → 32. Split-offs deal 35% / 20% / 10% of the shot\'s damage.' },
        { tag: 'damage', label: 'Shatter on impact', detail: 'A shot that hits something sheds everything it still owed (up to 4 split-offs) right there.' },
        { tag: 'damage', label: 'Glass fractal', detail: 'For melee/area clicks: the same 1 → 4 → 16 → 32 tree of glass shards, dealing 4 / 3 / 2 / 1. The click is re-cast at 6 branch points, at 35% damage.' },
        { tag: 'utility', label: 'Cooldown', detail: 'The copied click\'s cooldown ×1.8, between 0.9s and 2.6s (1s with nothing to copy). At most 120 split-offs at once.' },
      ],
    },
    'mir-slam': {
      basics:
        'A gilded mirror opens at the top of the screen showing the enemy\'s E, R and F. Pick one and E becomes it. '
        + 'Pressing E becomes their kit for that one ability, with its key moved onto E, so it charges, recasts and aims '
        + 'exactly as it does for them. Hold E to copy a different ability.',
      cast: 'E. Pick with 1-3 or a click on a card; hold E (about 0.5s) to pick again.',
      effects: [
        { tag: 'utility', label: 'Copy', detail: 'Any of the enemy\'s E, R or F, with its own cooldown. Their Q and click cannot be copied. In Invasion, the nearest husk\'s kit.' },
        { tag: 'utility', label: 'Re-pick', detail: 'Hold E for 0.45s. A held ability only re-picks while it is on cooldown, so the hold still charges it.' },
      ],
    },
    'mir-leech': {
      basics:
        'Shatter and reform at your mirror image: across the arena\'s vertical centre line, or across the horizontal one '
        + 'when you are standing on it. The glass cuts whoever is close where you leave and where you land.',
      cast: 'R.',
      effects: [
        { tag: 'movement', label: 'Reflect', detail: 'Instant. Across the centre line (the horizontal one when within 45px of it). Cooldown 7s.' },
        { tag: 'damage', label: 'Shatter', detail: '8 damage within 70px at either end.' },
      ],
    },
    'mir-swap': {
      basics:
        'The mirror opens again with six alterations for what you copy. Each changes how the stolen ability works. '
        + 'Up to three at a time; a fourth replaces the oldest. They also apply to every ability during House of Mirrors.',
      cast: 'F, then pick with 1-6 or a click.',
      effects: [
        { tag: 'buff', label: 'Quicksilver', detail: 'The stolen ability\'s cooldown is halved.' },
        { tag: 'buff', label: 'Echo', detail: 'It casts a second time 0.45s later, at the same spot.' },
        { tag: 'buff', label: 'Kaleidoscope', detail: 'Two refracted copies at ±29°, but a 35% longer cooldown.' },
        { tag: 'buff', label: 'Reflection', detail: 'Your mirror image casts it too 0.16s later, from your Positional Reflect point, aimed at the mirror of your aim.' },
        { tag: 'buff', label: 'Twin Pane', detail: 'Holds a second charge: cast it twice back to back. The charge refills after one cooldown.' },
        { tag: 'buff', label: 'Silvered', detail: '+35% damage for 3s after each stolen cast.' },
        { tag: 'utility', label: 'Held abilities', detail: 'Held or recast abilities cannot repeat: Echo, Kaleidoscope and Reflection each cut their cooldown 20% instead.' },
        { tag: 'cost', label: 'Cooldown', detail: 'Paid when you pick: 15s.' },
      ],
    },
    'mir-fortunes': {
      basics:
        'The arena becomes a house of mirrors: tall panes stand on the floor, two funhouse mirrors reflect the fight, and '
        + 'three glass reflections of you move as you do. The enemy can only see a short way around themselves. You become '
        + 'their whole kit, click included, and your alterations apply to every ability.',
      cast: 'Q (ultimate, charged by damage).',
      effects: [
        { tag: 'utility', label: 'Their kit', detail: '10s. All of the enemy\'s abilities but Q, with their upgrades. Their Q is locked.' },
        { tag: 'debuff', label: 'Short sight', detail: 'The enemy sees only 150px around themselves; a bot loses track of you beyond that.' },
        { tag: 'utility', label: 'Reflections', detail: 'Three glass copies of you at your mirror points across both centre lines.' },
      ],
    },
  },
};

export default mirror;
