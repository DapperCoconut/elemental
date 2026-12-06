import { ElementCodex } from '../AbilityCodex';

/**
 * Amber — a paleontologist.
 *
 * Verified against `src/elements/amber.ts` and `kits/AmberKit.ts`; every number is a constant at the
 * top of the kit. No upgrades, mastery or perks yet.
 */
const amber: ElementCodex = {
  identity:
    'A paleontologist with a giant rune stone strapped to their back with string and a trusty brush on their belt. '
    + 'They dig runes out of the ground and use them to raise dinosaurs made of bone.',

  passives: [
    {
      emoji: '🦴',
      name: 'Digsite',
      basics:
        'Four digsites sit at the corners of the arena. Walk up to one and click to brush it out (or hold the click). '
        + 'When the bar fills you hold up the rune you found: Flying, Terror, Rushing or Spiked, at random. The site '
        + 'then fills back in.',
      effects: [
        { tag: 'resource', label: 'Runes', detail: '5 brush strokes per site. Up to 6 runes in the sack, shown in a backpack under your health bar.' },
        { tag: 'utility', label: 'Refill', detail: 'A dug site is ready again after 30s. Two Ambers share the same sites.' },
      ],
    },
  ],

  abilities: {
    'amber-sling': {
      basics:
        'Launch a solid cube of amber. Hold the click and swing the mouse round yourself to whirl the sling first: '
        + 'the more you swing, the harder and faster the cube flies. Release to throw it at the cursor.',
      cast: 'Click (hold and swing to charge). 2.25s cooldown.',
      effects: [
        { tag: 'damage', label: 'Cube', detail: '12, up to 36 at full charge (one and a half turns of swinging).' },
      ],
    },
    'amber-moskeeters': {
      basics:
        'Throw three mechanical mosquito drones forward. Any that hits or even gets close to an enemy locks onto them '
        + 'and drains their health, then flies back and heals you for what it drank.',
      cast: 'E. 7s cooldown.',
      effects: [
        { tag: 'damage', label: 'Drain', detail: '3 every 0.2s, 5 times per drone (15 each, 45 for all three).' },
        { tag: 'heal', label: 'Return', detail: 'Heals you for 100% of what a drone drank when it gets back to you.' },
      ],
    },
    'amber-summon': {
      basics:
        'Spend every rune in your sack to raise bone dinosaurs, one per rune. Flying: a pterodactyl crosses the top of '
        + 'the arena, diving at foes below it. Terror: a pack of four raptors runs in from the edges and closes in '
        + 'round a foe. Rushing: a triceratops charges through the top or bottom half, whichever the foe is in. '
        + 'Spiked: a stegosaurus tail stabs across the arena three times.',
      cast: 'R. 9s cooldown. Needs a rune.',
      effects: [
        { tag: 'damage', label: 'Pterodactyl', detail: '18 per dive.' },
        { tag: 'damage', label: 'Raptors', detail: '14 per second while any raptor is on you, for 6s.' },
        { tag: 'damage', label: 'Triceratops', detail: '38 and a shove, after a warning across the half it charges through.' },
        { tag: 'damage', label: 'Stegosaurus', detail: '24 per stab, 3 stabs, each aimed after a warning line.' },
      ],
    },
    'amber-ponder': {
      basics:
        'Study your runes for 7 seconds of buffs, without spending them. Each copy of a rune adds to its buff, up to three.',
      cast: 'F. 13s cooldown. Needs a rune.',
      effects: [
        { tag: 'buff', label: 'Flying', detail: '+15% speed per rune.' },
        { tag: 'buff', label: 'Terror', detail: '+15% damage per rune (dinosaurs included).' },
        { tag: 'buff', label: 'Rushing', detail: 'Cooldowns 12% shorter per rune, sling included.' },
        { tag: 'shield', label: 'Spiked', detail: '12% less damage taken per rune, and 20% per rune of it thrown back at the nearest foe.' },
      ],
    },
    'amber-king': {
      basics:
        'Raise the king of the dinosaurs. A T-Rex skull and its tiny arms loom over the top of the arena. A roar slows '
        + 'every foe, two arm swipes rake where they stand, and a bite from the top of the arena to the bottom finishes '
        + 'the job — every swipe and the bite are marked before they land.',
      cast: 'Q. Charged ultimate.',
      effects: [
        { tag: 'control', label: 'Roar', detail: 'Every foe slowed to 55% for 4s.' },
        { tag: 'damage', label: 'Swipes', detail: '20 each, two of them.' },
        { tag: 'damage', label: 'Bite', detail: '55 to anyone in a 300px-wide column the full height of the arena.' },
      ],
    },
  },
};

export default amber;
