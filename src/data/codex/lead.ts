import { ElementCodex } from '../AbilityCodex';

/**
 * Lead — a shady gunman who bends lead with magic.
 *
 * Verified against `src/elements/lead.ts` and `kits/LeadKit.ts`; every number is a constant at the top
 * of the kit. No upgrades, mastery or perks yet.
 */
const lead: ElementCodex = {
  identity:
    'A shady gunman who bends lead with magic so that magic and guns work together. A lead bullet always '
    + 'floats over his hand, and every gun he picks up floats behind him — until he empties them all at once '
    + 'or throws one away to blow it into shrapnel.',

  passives: [
    {
      name: 'Floating Arsenal',
      emoji: '🔫',
      basics:
        'Collected guns float behind you, two on each side, trailing after you with a delay and always '
        + 'pointing at your cursor. Right-click changes which one is selected for Disposal.',
      effects: [
        { tag: 'resource', label: 'Arsenal', detail: 'Up to 4 guns.' },
      ],
    },
  ],

  abilities: {
    'lead-handgun': {
      basics:
        'Fire the bullet floating over your hand in a straight line; it pierces. Click again to make it arc back '
        + 'to you, piercing everything on the way home. Lose it off the screen and you form a new one by hand. '
        + 'The recast also pulls in every bit of Disposal shrapnel: it arcs to you, past you, then back to your cursor.',
      cast: 'Click to fire, click again to recall. 0.2s between clicks.',
      effects: [
        { tag: 'damage', label: 'Out', detail: '14 per body, 950px/s.' },
        { tag: 'damage', label: 'Back', detail: '10 per body on the way home.' },
        { tag: 'cost', label: 'Reload', detail: '2s to form a new bullet after one goes off the screen.' },
        { tag: 'damage', label: 'Recalled shrapnel', detail: '8 per piece, once on the way in and once on the way out.' },
      ],
    },
    'lead-barrage': {
      basics:
        'Every gun you carry fires at once from where it floats, toward your cursor.',
      cast: 'E. 6s cooldown. Needs at least 1 gun.',
      effects: [
        { tag: 'damage', label: 'Pistol', detail: '1 bullet, 14.' },
        { tag: 'damage', label: 'AR', detail: '3 bullets, 7 each, 0.07s apart.' },
        { tag: 'damage', label: 'Hunting Rifle', detail: 'Hitscan, 32, stops on the first body.' },
        { tag: 'damage', label: 'Shotgun', detail: '7 pellets, 5 each, about 210px of range.' },
        { tag: 'damage', label: 'Machine Gun', detail: '12 bullets, 4 each, ±13° of spray.' },
      ],
    },
    'lead-accumulate': {
      basics:
        'Three of the five guns are offered; pick one to float behind you. It cannot be used with 4 guns.',
      cast: 'R, then click a gun or press 1–3 (R again picks at random). 3.5s cooldown.',
      effects: [
        { tag: 'utility', label: 'Magazines', detail: 'Pistol 8, AR 30, Rifle 5, Shotgun 6, Machine Gun 100.' },
      ],
    },
    'lead-disposal': {
      basics:
        'Throw the selected gun at the cursor. It explodes, and the rounds left in it burst out as shrapnel that '
        + 'lies on the field until a Hand Gun recast pulls it in.',
      cast: 'F. 4s cooldown, 520px. Spends the gun.',
      effects: [
        { tag: 'damage', label: 'Blast', detail: '22 in an 80px radius.' },
        { tag: 'damage', label: 'Shrapnel burst', detail: '6 per piece on the way out.' },
        { tag: 'utility', label: 'Shrapnel', detail: 'Rifle 6, Pistol 8, Shotgun 12, AR 18, Machine Gun 26 pieces; they lie 8s.' },
      ],
    },
    'lead-builder': {
      basics:
        'A tactical shotgun sucks in every enemy projectile that enters its cone. When it closes, your next click '
        + 'blasts the whole hoard back out, each shot as itself — its look and its effects — at double damage, '
        + 'along with a spread of lead pellets.',
      cast: 'Q. Charged ultimate. Q again to close the intake early. Goes off on its own after 10s.',
      effects: [
        { tag: 'utility', label: 'Intake', detail: '5s, a 210px cone 48° wide, up to 30 shots.' },
        { tag: 'damage', label: 'Hoard', detail: '×2 damage each.' },
        { tag: 'damage', label: 'Pellets', detail: '6 pellets, 6 each.' },
      ],
    },
  },
};

export default lead;
