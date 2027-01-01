import { ElementCodex } from '../AbilityCodex';

/**
 * Mirror — a silvered-glass being with an ornate hand mirror that fights with the enemy's kit.
 *
 * Numbers come from the constants at the top of `kits/MirrorKit.ts`. No mastery yet.
 */
const mirror: ElementCodex = {
  identity:
    'A being of silvered glass in gilded bands, holding an ornate hand mirror. It has no attacks of its own: '
    + 'its click is the enemy\'s click shattered into a fractal, its E is whichever of their abilities it copied, '
    + 'and its ultimate is theirs.',

  passives: [
    {
      emoji: '🪞',
      name: 'Reflection',
      basics:
        'Everything you copy is the real thing: their ability runs through their own kit, with their shop upgrades, '
        + 'its own cooldown and its own controls (hold, recast, right-click). For a few seconds after you use a stolen '
        + 'ability or your click, their kit stays with you, so its forms, summons and held casts keep working.',
      effects: [
        { tag: 'utility', label: 'Borrowed kit', detail: 'Stays carried 5s after each click or stolen cast. Copy mode returns to your own keys after 2.5s idle, or on any other key or click.' },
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
        { tag: 'damage', label: 'Projectile fractal', detail: 'The copied shot sheds 2 split-offs at 90px, 180px and 290px; each sheds 2 at 70px and 140px; each of those sheds 2 at 60px. The shot deals 40% of its damage, split-offs 14% / 9% / 6%.' },
        { tag: 'damage', label: 'Long range', detail: 'Every piece grows stronger past 110px from where you clicked, up to ×2.6 at 440px.' },
        { tag: 'damage', label: 'Most per click', detail: 'One click can deal one foe at most 70% of the copied click\'s damage up close, rising to 180% at 440px (never under 8).' },
        { tag: 'damage', label: 'Shatter on impact', detail: 'A shot that hits something sheds everything it still owed (up to 6 split-offs, always at least 2) right there.' },
        { tag: 'damage', label: 'Glass fractal', detail: 'For melee/area clicks: a tree of glass shards dealing 5 / 4 / 3 / 2 before range. The click is re-cast at 9 branch points, at 20% damage near and 45% far.' },
        { tag: 'utility', label: 'Cooldown', detail: 'The copied click\'s cooldown ×1.8, between 0.9s and 2.6s (1s with nothing to copy). At most 120 split-offs at once.' },
      ],
      upgrade: {
        basics: 'Stained Glass: the third generation carries their E and the fourth their R.',
        effects: [
          { tag: 'damage', label: 'E and R panes', detail: 'A third-generation piece casts their E at whoever it hits (every 4s), a fourth-generation one their R (every 6s), at 35% damage.' },
          { tag: 'damage', label: 'Bare pane', detail: 'One that is held, recast, moves them, summons or costs something bursts for 6 within 46px instead.' },
          { tag: 'buff', label: 'More per click', detail: 'The most one click can deal goes up 30%.' },
        ],
      },
    },
    'mir-slam': {
      basics:
        'A gilded mirror opens at the top of the screen showing the enemy\'s E, R and F. Pick one and E becomes it. '
        + 'Pressing E becomes their kit for that one ability, with its key moved onto E, so it charges, recasts and aims '
        + 'exactly as it does for them. Hold E to copy a different ability.',
      cast: 'E. Pick with the number keys or a click on a card; hold E (about 0.5s) to pick again.',
      effects: [
        { tag: 'utility', label: 'Copy', detail: 'Any of the enemy\'s E, R or F, with its own cooldown. In Invasion, the nearest husk\'s kit.' },
        { tag: 'utility', label: 'Re-pick', detail: 'Hold E for 0.45s. A held ability only re-picks while it is on cooldown, so the hold still charges it.' },
      ],
      upgrade: {
        basics: 'Dual Mirage: copy two, and E uses both.',
        effects: [
          { tag: 'utility', label: 'Two copies', detail: 'Both go off on one press, 0.04s apart, each on its own cooldown.' },
          { tag: 'utility', label: 'Their mastery', detail: 'If the enemy has their mastery on, its C ability is on the cards too. Twin Pane, Prism, Silver Backing and Inversion do not touch it.' },
        ],
      },
    },
    'mir-leech': {
      basics:
        'Shatter and reform where your dark self stands: across the arena\'s vertical centre line, or across the horizontal one '
        + 'when you are standing on it. The glass cuts whoever is close where you leave and where you land.',
      cast: 'R.',
      effects: [
        { tag: 'movement', label: 'Reflect', detail: 'Instant. Across the centre line (the horizontal one when within 45px of it). Cooldown 7s.' },
        { tag: 'damage', label: 'Shatter', detail: '8 damage within 70px at either end.' },
        { tag: 'utility', label: 'Dark self', detail: 'Always on screen, mirroring you. Both sides can see it.' },
      ],
      upgrade: {
        basics: 'Awakened Reflection: your dark self is real for 3s after a reflect.',
        effects: [
          { tag: 'summon', label: 'Second attacker', detail: 'Throws your fractal (60% of its damage limit) and casts your copies 0.12s after you, at your cursor. A copy that is held, recast or moves you becomes a fractal.' },
          { tag: 'shield', label: 'Solid', detail: 'Enemy shots that touch it break.' },
        ],
      },
    },
    'mir-swap': {
      basics:
        'The mirror opens again with six alterations for what you copy. Each changes how the stolen ability works. '
        + 'Up to three at a time; a fourth replaces the oldest.',
      cast: 'F, then pick with 1-6 or a click.',
      effects: [
        { tag: 'buff', label: 'Twin Pane', detail: 'Stores a second charge. It refills after one cooldown.' },
        { tag: 'damage', label: 'Static', detail: 'Its hits charge the foe (up to 3, for 8s). The next click piece within 70px spends one: lightning runs through up to 6 pieces within 150px and into them for 4 + 3 a piece.' },
        { tag: 'summon', label: 'Prism', detail: 'Leaves a prism where you aimed for 8s (2 at most). Click pieces through it start splitting again and deal 25% more.' },
        { tag: 'control', label: 'Inversion', detail: 'The ability is cast at your cursor (up to 420px away), aimed back at you. One that is held, recast or moves you pulls foes near the cursor 90px toward you instead.' },
        { tag: 'damage', label: 'Symmetry', detail: '+60% damage to foes within 130px of your dark self.' },
        { tag: 'shield', label: 'Silver Backing', detail: 'For 6s a pane at your back takes one hit from behind and returns it (up to 30).' },
        { tag: 'cost', label: 'Cooldown', detail: 'Paid when you pick: 10s.' },
      ],
      upgrade: {
        basics: 'Black Mirror: pick an alteration you have to turn it to its dark side.',
        effects: [
          { tag: 'buff', label: 'Triple Pane', detail: 'Three charges. Each cast costs 5 health.' },
          { tag: 'control', label: 'Live Wire', detail: 'Arcs reach twice as far, deal 50% more and stun for 0.4s. Each shocks you for 4.' },
          { tag: 'damage', label: 'Black Prism', detail: 'Pieces through it deal 60% more. Enemy shots through it split too, into two extra at 40% damage.' },
          { tag: 'damage', label: 'Implosion', detail: 'Cast from both ends. Drags you up to 110px toward your cursor.' },
          { tag: 'damage', label: 'Asymmetry', detail: '+130% near your dark self, -35% anywhere else.' },
          { tag: 'shield', label: 'Cracked Backing', detail: 'Returns three hits at double damage (up to 45 each). Hits from the front deal 20% more while it is up.' },
        ],
      },
    },
    'mir-fortunes': {
      basics:
        'Use the enemy\'s own ultimate. Its card shows what it will be. If theirs changes what their keys do, '
        + 'you have their whole kit until it ends.',
      cast: 'Q (ultimate, charged by damage).',
      effects: [
        { tag: 'resource', label: 'Cost', detail: '85% of the charge the enemy pays. One without a price in charge costs 173.' },
        { tag: 'utility', label: 'Their kit', detail: 'With their upgrades. Their kit keeps running behind yours for 20s after.' },
        { tag: 'utility', label: 'Set-up', detail: 'If theirs has to be chosen or set up first (Light\'s speed, Justice\'s evidence, Stone hanging from the ceiling), you have their whole kit for 9-33s to do it, then press Q again. If you never do, nothing is spent.' },
        { tag: 'damage', label: 'Grand Fractal', detail: 'When theirs cannot work for a copy, or refuses: 10 glass fractals at double damage from you and 10 from your dark self. At most 38 damage to one foe up close, 97 at 440px.' },
      ],
      upgrade: {
        basics: 'Copy No Longer: your alterations work on the copied ultimate.',
        effects: [
          { tag: 'buff', label: 'Altered', detail: 'Its hits count for Static and Symmetry for 6s. Twin Pane and Triple Pane store it, each charge back after 60s. Inversion pulls when the ultimate is a form.' },
        ],
      },
    },
  },
};

export default mirror;
