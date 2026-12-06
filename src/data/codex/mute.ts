import { ElementCodex } from '../AbilityCodex';

/**
 * Silence (element id `mute` — `silence` is Fear) — a black-and-white assassin.
 *
 * Verified against `src/elements/mute.ts` and `kits/SilenceKit.ts`; every number is a constant at
 * the top of the kit. No upgrades, mastery or perks yet.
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
  ],

  abilities: {
    'mute-technique': {
      basics: 'An enemy within reach gets the knife; anything farther gets a pistol round.',
      cast: 'Click (hold to keep attacking). 0.42s cooldown.',
      effects: [
        { tag: 'damage', label: 'Knife', detail: '16 damage to anyone within ~92px. ×2 on a hollow-point mark; bursts Muffle slices.' },
        { tag: 'damage', label: 'Pistol', detail: '8 damage, 620px range.' },
      ],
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
    },
    'mute-sanctuary': {
      basics:
        'Drive your knife into the floor where you stand. For 8 seconds the circle is black and white, '
        + 'and any enemy inside is silenced (a grey X) — they can only click.',
      cast: 'R. 16s cooldown. 140px radius.',
      effects: [
        { tag: 'control', label: 'Silence', detail: 'Only the click ability can be cast while inside.' },
      ],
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
        { tag: 'damage', label: 'All three', detail: '64 damage, ignoring shields.' },
        { tag: 'damage', label: 'Aura', detail: '+1 damage per stack, and the aura\'s multiplier applies.' },
      ],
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
    },
  },
};

export default mute;
