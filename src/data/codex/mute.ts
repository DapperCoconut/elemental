import { ElementCodex } from '../AbilityCodex';

/**
 * Silence (element id `mute` — `silence` is Fear) — a black-and-white assassin.
 *
 * Verified against `src/elements/mute.ts` and `kits/SilenceKit.ts`; every number is a constant at
 * the top of the kit (contracts: `SilenceContracts.ts`, Oppression: `SilenceOppression.ts`). Upgrades and mastery 2026-12-31.
 */
const mute: ElementCodex = {
  identity:
    'A black-and-white assassin who stacks marks and cashes them in. Shoot from range, knife them up '
    + 'close, mark them with hollow points, silence them in a circle, let the aura build — then detonate '
    + 'it all, or catch them in Muffle and finish it in black and white.',

  passives: [
    {
      name: 'Deadly Focus',
      emoji: '🎯',
      basics:
        'Every hit you land builds a black-and-white aura on that enemy: each stack is 3% more damage '
        + 'from you to them, up to 20 stacks. It also grows on its own while you keep hitting them. Hit '
        + 'anyone else and the aura moves to them, starting over.',
      effects: [
        { tag: 'debuff', label: 'Aura', detail: '+3% damage from you per stack (max 20). +1 per hit, +1 every 1.5s while you keep at them.' },
      ],
    },
    {
      name: 'Golden Relic',
      emoji: '🏺',
      basics:
        'Everything you have put on an enemy shows in a golden relic over their head, one gem for each effect. Point at '
        + 'it to read what they have and how long it lasts. Deadly Focus breaks it.',
      effects: [
        { tag: 'utility', label: 'Gems', detail: 'Green: aura. White: hollow point. Blue: silence. Red: wounded. Purple: panicked. Hanging under it, orange: slices, dark red: bleeding.' },
      ],
    },
  ],

  abilities: {
    'mute-technique': {
      basics: 'An enemy within reach gets the knife; anything farther gets a pistol round.',
      cast: 'Click (hold to keep attacking). 0.42s cooldown.',
      effects: [
        { tag: 'damage', label: 'Knife', detail: '16 damage to anyone within ~92px. ×2 on a hollow-point mark; bursts Muffle slices.' },
        { tag: 'damage', label: 'Pistol', detail: '8 damage, 620px range.' },
      ],
      upgrade: {
        basics:
          'Suppressor: right click screws a silencer on, or takes it off. Enemies cannot see silenced bullets, and one that '
          + 'hits silences them. Hollow points and the Muffle barrage are silenced too.',
        effects: [
          { tag: 'utility', label: 'Fitting it', detail: '1s either way. You can still use your knife.' },
          { tag: 'control', label: 'Silence', detail: '1s, at most once every 3s on the same enemy.' },
          { tag: 'cost', label: 'Weaker', detail: '25% less damage and 0.63s between shots. The bullets fly 50% faster.' },
        ],
      },
    },
    'mute-hollow': {
      basics:
        'Open the gun and load five white hollow-point rounds (1.5s, you can still knife). Your next '
        + 'five shots fire them.',
      cast: 'E. 9s cooldown.',
      effects: [
        { tag: 'damage', label: 'Hollow point', detail: '9 true damage.' },
        { tag: 'debuff', label: 'Red plus', detail: 'For 5s the target takes double damage from your knife.' },
      ],
      upgrade: {
        basics:
          'Blade Stance: with an enemy in knife reach, E gives you three strong strikes at once instead of loading the gun. '
          + 'You see them under you. Your next clicks near an enemy use them.',
        effects: [
          { tag: 'damage', label: 'Strong strike', detail: 'Dashes up to 95px onto the enemy: knife damage +10 (26).' },
          { tag: 'debuff', label: 'Wounded', detail: '6s: your bullets deal 25% more to them. Deadly Focus can detonate it.' },
        ],
      },
    },
    'mute-sanctuary': {
      basics:
        'Drive your knife into the floor where you stand. For 8 seconds the circle is black and white, '
        + 'and any enemy inside is silenced (a grey X) — they can only click.',
      cast: 'R. 16s cooldown. 140px radius.',
      effects: [
        { tag: 'control', label: 'Silence', detail: 'Only the click ability can be cast while inside.' },
      ],
      upgrade: {
        basics:
          'Restock: while the circle is up, press R again to dash back to the middle of it with your hollow points loaded, '
          + 'slashing whoever is in the way. Once per circle.',
        effects: [
          { tag: 'damage', label: 'Slash', detail: '20 to each enemy within 62px of your path. It counts as a knife hit.' },
          { tag: 'cost', label: 'Silenced', detail: 'You can only click for 3s.' },
        ],
      },
    },
    'mute-focus': {
      basics:
        'Detonate every mark on every enemy in range: the hollow-point plus, silence (from any source) '
        + 'and the Deadly Focus aura. The more of the three are on them, the harder it hits. Spends the '
        + 'plus and the aura.',
      cast: 'F. 6s cooldown. Needs at least one mark.',
      effects: [
        { tag: 'damage', label: 'One mark', detail: '14 damage.' },
        { tag: 'damage', label: 'Two marks', detail: '32 damage.' },
        { tag: 'damage', label: 'All three', detail: '64 damage, ignoring shields. With a wound and panic there can be five: 80, then 95.' },
        { tag: 'damage', label: 'Aura', detail: '+1 damage per stack, and the aura\'s multiplier applies.' },
      ],
      upgrade: {
        basics:
          'Aftershock: enemies you detonate panic. Panic makes everything else you put on them stronger, and it is one more '
          + 'effect to detonate next time.',
        effects: [
          { tag: 'debuff', label: 'Panicked', detail: 'Per effect detonated, other effects are 10% stronger (50% at most). 4s for one effect, +1s for each more.' },
        ],
      },
    },
    'mute-muffle': {
      basics:
        'From range: stand still and fire 15 bullets in quick succession; each that lands leaves a red '
        + 'slice, and your next stab bursts them all. Up close: dash forward — catch someone and the world '
        + 'goes black and white but for the blood, while five rings close on them. Click (or Q) as each '
        + 'ring lands to stab. Afterwards they bleed heavily: every bullet spurts blood and deals bonus damage.',
      cast: 'Q. Charged ultimate. Close means within 170px.',
      effects: [
        { tag: 'damage', label: 'Barrage', detail: '15 bullets × 4 damage.' },
        { tag: 'debuff', label: 'Slices', detail: '+5 damage each on your next stab (up to 15).' },
        { tag: 'control', label: 'Execution', detail: 'Both held in place; 12 damage per ring answered (×2 on a plus).' },
        { tag: 'debuff', label: 'Bleeding', detail: '8s: bullets deal +3% of their max HP (up to 18). Not a damage-over-time.' },
      ],
      upgrade: {
        basics:
          'Bounty Hunter: two contracts are always pinned in the bottom right. Do what one says and you get the buff on it; '
          + 'a new one comes 3 seconds later. One you get nowhere with for 45 seconds is swapped. With more than one enemy there is also an extreme contract on one of them.',
        effects: [
          { tag: 'buff', label: 'Contracts', detail: '+15% damage or +20% speed for 12s, 20 health, 50 ultimate charge, Hollow Point and Focus ready, or 8 aura stacks.' },
          { tag: 'buff', label: 'Extreme contracts', detail: '+50% damage for 20s, +30% damage and speed for 20s, 80 health, or Muffle fully charged. Void if the target dies any other way.' },
        ],
      },
    },
  },

  mastery: {
    'mute-oppression': {
      basics:
        'An enemy ability that is ready and goes unused bleeds its colour until it is white and black. You see it on the '
        + 'stones under them, they see it on their own cards. Keep them silenced and it only gets worse.',
      effects: [
        { tag: 'debuff', label: 'Bled white', detail: 'Starts after 2s ready, full after 14s. The next use deals up to 40% less for 2.5s and takes up to 60% longer to come back. An ultimate only loses damage.' },
        { tag: 'debuff', label: 'No abilities', detail: 'Husks and companions deal up to 25% less over the same time.' },
      ],
    },
    'mute-hush': {
      basics:
        'Charge for 3 seconds, slowly, to go quiet. You put the cigarette out and take the submachine gun. Click to fire, or '
        + 'to stab in a flurry up close. Right click throws the long knife. Press C again to charge back out.',
      cast: 'C. No cooldown: 3s in, 3s out. Pressed again on the way, it is called off.',
      effects: [
        { tag: 'damage', label: 'Submachine gun', detail: '3 a bullet, 12.5 a second, 40 rounds, 3.2s to reload. A bleed adds a fifth of its bonus to each.' },
        { tag: 'damage', label: 'Flurry', detail: '5 a stab, about 8 a second.' },
        { tag: 'damage', label: 'Long knife', detail: '14 damage, 800px, wounds for 6s. 4s between throws.' },
        { tag: 'cost', label: 'Quiet', detail: '28% slower and click only. 45% slower while charging.' },
      ],
    },
  },
};

export default mute;
