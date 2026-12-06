import { ElementCodex } from '../AbilityCodex';

/**
 * Passion (id `romance` — `passion` is Devotion) — a pink gentleman with a heart pistol, kisses,
 * chocolates, a make-out and a dating sim.
 *
 * Verified against `src/elements/romance.ts` and `kits/RomanceKit.ts`; every number is a constant at
 * the top of the kit. No upgrades, mastery or perks yet.
 */
const romance: ElementCodex = {
  identity:
    'A charmer who wins by wearing you down. Every point of health an enemy loses makes them blush a little '
    + 'deeper — and a blushing enemy takes more from you, hits you softer, and finally bleeds out. Love Bite pays '
    + 'for aim, Smooch and the chocolates grow with the blush, Make-out finishes, and the date rewards a sharp mind.',

  passives: [
    {
      name: 'Vulnerable',
      emoji: '😳',
      basics:
        'Enemies blush as their health falls. The deeper the blush, the worse it is for them — and against you only.',
      effects: [
        { tag: 'debuff', label: 'Under 75%', detail: 'Pink blush: ×1.15 damage taken from your attacks.' },
        { tag: 'debuff', label: 'Under 50%', detail: 'Red blush: ×1.22 taken from you, and they deal you ×0.85.' },
        { tag: 'dot', label: 'Under 25%', detail: 'Crimson blush: ×1.35 taken, ×0.72 dealt, and they lose 1% of their max health a second.' },
        { tag: 'control', label: 'Spared', detail: 'Crimson and you under 20% health: they will not attack you for 3s (once per 12s).' },
      ],
    },
  ],

  abilities: {
    'romance-bite': {
      basics:
        'Shoot a little heart from the pistol. It hurts more the closer to the middle of the enemy it strikes — '
        + 'their heart. Hold the button to keep firing.',
      cast: 'Click, along the aim (540px). 0.38s cooldown.',
      effects: [
        { tag: 'damage', label: 'Heart', detail: '16 dead centre, falling to 5 on the very edge.' },
      ],
    },
    'romance-smooch': {
      basics:
        'Dash forward. Catch someone in front of you and you kiss them, hearts flying off that sting anyone else '
        + 'they touch, then fling them away.',
      cast: 'E, along the aim (170px dash). 7s cooldown.',
      effects: [
        { tag: 'damage', label: 'Kiss', detail: '22 damage, +30% per blush tier.' },
        { tag: 'control', label: 'Held, then thrown', detail: '0.9s held, then flung 170px.' },
        { tag: 'damage', label: 'Hearts', detail: '3 damage to other enemies they touch.' },
      ],
    },
    'romance-chocolates': {
      basics:
        'Lob seven chocolates in a fan across your aim. Each bursts in a gooey mess that sticks to whoever it hits '
        + 'and leaves a puddle behind.',
      cast: 'R, along the aim (150–270px). 8s cooldown.',
      effects: [
        { tag: 'damage', label: 'Burst', detail: '9 damage each, 44px.' },
        { tag: 'dot', label: 'Goo', detail: '3s: 2.5 damage a second, +1.5 per blush tier; up to 3 stacks.' },
      ],
    },
    'romance-makeout': {
      basics:
        'Only against an enemy under 50% health. Dash in, grab them and hide both your faces behind your fedora '
        + 'while the hearts pour out, then let them go. Under 15% health they swoon and drop.',
      cast: 'F, along the aim (230px dash). 12s cooldown; greyed out with no blushing-red target in reach.',
      effects: [
        { tag: 'damage', label: 'Make-out', detail: '34 damage; ×1.6 at red blush, ×2.3 at crimson.' },
        { tag: 'control', label: 'Held', detail: '1.6s, then launched 110px.' },
        { tag: 'damage', label: 'Swoon', detail: 'Under 15% health when it ends: they die (not bosses).' },
      ],
    },
    'romance-shot': {
      basics:
        'Sweep the nearest enemy off to a dating sim. They open with a few facts about themselves, then ask five '
        + 'questions: one tests your memory, some test what you know about their element, and some are traps that '
        + 'punish the obvious charming answer. Click an answer (or press 1–4) before the ribbon runs out.',
      cast: 'Q (an enemy within 700px). Charged ultimate. Both of you are frozen for the date; you take 5% damage meanwhile.',
      effects: [
        { tag: 'damage', label: 'The verdict', detail: '4 / 9 / 20 / 38 / 62 / 95 damage for 0–5 right answers, +20% per blush tier.' },
        { tag: 'utility', label: 'Timer', detail: '6.5s per question; running out counts as wrong.' },
      ],
    },
  },
};

export default romance;
