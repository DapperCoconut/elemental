import { ElementCodex } from '../AbilityCodex';

/**
 * Atom — a fighter who is an atom, and whose size is its whole kit: small, medium and large each
 * have their own click, R, F and Q (names in `data/AtomForms.ts`); E is the same at every size.
 *
 * Numbers come from the constants at the top of `kits/AtomKit.ts`. No upgrades, mastery or perks yet.
 */
const atom: ElementCodex = {
  identity:
    'A fighter who is an atom, and whose size is its whole kit. Small, it dashes, shreds and climbs inside its '
    + 'enemies; medium, it fills real electron shells, bonds atoms to itself and splits in two; large, it slams, '
    + 'swallows and grows until it fills the arena.',

  passives: [
    {
      emoji: '⚛️',
      name: 'Massive',
      basics:
        'Hold space to grow: bigger is slower, but you take less damage. Cut Down (E) halves you. Below 0.85× you '
        + 'are small, from 1.45× large, medium in between — and your click, R, F and Q change with it. The ability '
        + 'tray renames itself as you change size.',
      effects: [
        { tag: 'buff', label: 'Size', detail: 'From 0.5× to 2×, growing 0.45× a second while space is held. Your hitbox grows with you.' },
        { tag: 'buff', label: 'Big', detail: 'Up to 40% less damage taken at 2×, but up to 45% slower.' },
        { tag: 'buff', label: 'Small', detail: 'Up to 30% faster at 0.5×.' },
      ],
    },
  ],

  abilities: {
    'atom-click': {
      basics:
        'Small — Dash Cut: dash forward, cutting everyone you pass, then slash in front of you. Medium — Electron '
        + 'Shells: add an electron to your shells, filled 2, 8, 18 like a real atom; an electron that touches an '
        + 'enemy hits them and is used up. Large — Slam: pound the ground around you.',
      cast: 'Click (hold to repeat), aimed at the cursor.',
      effects: [
        { tag: 'damage', label: 'Dash Cut', detail: '8 to everyone passed in a 150px dash, then a 12-damage slash in front. 0.8s.' },
        { tag: 'summon', label: 'Electron Shells', detail: '5 damage an electron. 28 at most (2 + 8 + 18). 0.38s.' },
        { tag: 'damage', label: 'Slam', detail: '20 damage in about 80px (more when bigger), with a shove. 1s.' },
      ],
    },
    'atom-cut': {
      basics:
        'Shrink to half your size. The lost mass flies off as chunks in every direction, each hitting the first '
        + 'enemy it meets. The more you lose, the more chunks.',
      cast: 'E. Needs you above the smallest size.',
      effects: [
        { tag: 'damage', label: 'Chunks', detail: '6 damage each; 3 chunks plus 10 per 1× of size lost.' },
        { tag: 'utility', label: 'Shrink', detail: 'Half your size, down to 0.5×.' },
      ],
    },
    'atom-r': {
      basics:
        'Small — Muscle Tear: dash forward; whoever you hit is shredded by slashes from every side, and part of '
        + 'their health turns frail — blood red on their bar — taking 50% more damage. Medium — Bond: bond a new '
        + 'atom to you, and a dropped atom nearby too if there is room. Bonded atoms orbit you, ram with their '
        + 'nucleus and hit with their electrons, and blow up when out of electrons. A small atom holds them on long, '
        + 'weak single bonds, a medium one on double bonds, a large one on short, strong triple bonds — they change '
        + 'as you do. You can hold as many bonds as you have electrons in your outer shell; lose electrons and '
        + 'atoms break away. A broken bond drops its atom. Large — Clobber: smack forward to stun, slow and swell '
        + 'whoever you hit.',
      cast: 'R, aimed at the cursor.',
      effects: [
        { tag: 'damage', label: 'Muscle Tear', detail: '7 slashes × 4 damage; 30 of their health turns frail for 6s. 7s.' },
        { tag: 'summon', label: 'Bond', detail: 'Ram 9 damage, electrons 5; blows for 16 in 75px. Bond 20 / 40 / 65 hp. Dropped atoms last 14s. 6s.' },
        { tag: 'control', label: 'Clobber', detail: '16 damage, 0.9s stun, then 40% slower and a 1.6× hitbox for 5s. 8s.' },
      ],
    },
    'atom-f': {
      basics:
        'Small — Atom Slip: become tiny for 4 seconds while the camera dives in on you and the rest of the game '
        + 'slows right down. Medium — Fluorine Drain: dash forward; each enemy you hit gives you 3 electrons and '
        + 'turns Unstable — a big red atom behind them — taking more damage, with your electrons homing in on them. '
        + 'Your electrons and bonds spin twice as fast for a while. Large — Consume: bite in front of you and '
        + 'swallow whoever you catch. In your stomach acid eats at them, and their attacks on you do only 20%. You '
        + 'spit them out after a few seconds.',
      cast: 'F, aimed at the cursor.',
      effects: [
        { tag: 'movement', label: 'Atom Slip', detail: '4s at a quarter size; the game runs at a third of its speed while you do not (offline). 12s.' },
        { tag: 'debuff', label: 'Fluorine Drain', detail: '6 damage, +3 electrons, Unstable for 6s: 25% more damage taken. 8s.' },
        { tag: 'dot', label: 'Consume', detail: '3.5s inside; 7 acid damage a second; their hits on you cut to 20%. 11s.' },
      ],
    },
    'atom-q': {
      basics:
        'Small — Invade: jump inside an enemy. You are in their flesh with their heart in the middle: cut the '
        + 'heart and the blood vessels that feed it, and sever every vessel for a huge payout. While you stand in '
        + 'the heart all their health is frail. They shake you out by moving. Medium — Atomic Split: a laser cuts '
        + 'across the arena and splits you in half in a big explosion; your other half walks beside you and copies '
        + 'your attacks. Recast to recombine. Large — Super-Size Me: rise into the middle of the arena and grow '
        + 'until you fill it, smashing everyone into the walls.',
      cast: 'Q. Invade: the enemy nearest the cursor within 380px; inside, WASD to move and click to cut. Charged ultimate (recombining is free).',
      effects: [
        { tag: 'damage', label: 'Invade', detail: 'Vessel cut 3, severed 8, heart 4; all six severed: 45 more and out. Up to 10s; moving fills their meter after 2.5s.' },
        { tag: 'damage', label: 'Atomic Split', detail: 'Laser 20 across the arena, blast 30 in 170px. The other half has 35% of your max health.' },
        { tag: 'control', label: 'Super-Size Me', detail: '10 on contact, 30 against the wall, 2.5s stun. Half damage taken meanwhile.' },
      ],
    },
  },
};

export default atom;
