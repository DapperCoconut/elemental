import { ElementCodex } from '../AbilityCodex';

/**
 * Fear — a masked black shadow (element id `silence`; revamped 2026-12-19).
 *
 * Verified against `src/elements/silence.ts`, `kits/FearKit.ts` and `kits/FearHaunt.ts`. Every
 * number below is a constant at the top of those files. No upgrades, perks or mastery: every key
 * is `noUpgrade`.
 */
const silence: ElementCodex = {
  identity:
    'A black shadow dripping goo behind a cracked white mask. It stands still to scream a purple '
    + 'beam, creeps up unseen, cages, sends its enemies into a panic, and makes them work a night '
    + 'shift with things coming through the doors.',

  passives: [
    {
      emoji: '💓',
      name: 'Fear',
      basics:
        'Every Fear hit leaves fear behind (0 to 100), shown on the enemy\'s own screen as a heart '
        + 'that beats faster the more afraid they are. Your hits land harder on a frightened enemy '
        + 'and spend some of the fear. The closer they are to you the slower a frightened enemy '
        + 'moves, and at full fear they bolt.',
      effects: [
        { tag: 'debuff', label: 'Frightened', detail: 'Your Jumpscare and Panic Attack blast deal up to 50% more, scaled by fear (25% at 50 fear).' },
        { tag: 'utility', label: 'Spent', detail: 'Each of those hits removes 35% of their fear plus 5.' },
        { tag: 'control', label: 'Near you', detail: 'Up to 45% slower at full fear within 70px of you, fading out by 360px.' },
        { tag: 'control', label: 'Bolt', detail: 'At full fear within 320px of you they run straight away for 1s, out of control (at most every 3.5s).' },
        { tag: 'utility', label: 'Ebb', detail: 'Fear starts draining 2.5s after it was last fed, 5 a second.' },
      ],
      notes: ['Haunt\'s things and panic jolts are dread: they add fear but never spend it.'],
    },
  ],

  abilities: {
    'fear-scare': {
      basics:
        'You stand still while purple gathers in the mask, then a beam screams out of its mouth '
        + 'along the line you cast it on — wherever you are aiming by then. A line telegraphs it, '
        + 'so it is a shot to place, not to spam.',
      cast: 'Click toward the cursor. 2.6s cooldown. 0.6s wind-up (none straight out of Creep).',
      effects: [
        { tag: 'damage', label: 'Beam', detail: '24 damage to every enemy on a 620px line, 20px wide.' },
        { tag: 'debuff', label: 'Fear', detail: '+22 fear to each enemy hit (after the hit spends what they had).' },
        { tag: 'control', label: 'Rooted', detail: 'You cannot move or dodge from the click until the beam ends.' },
      ],
      noUpgrade: true,
    },

    'fear-creep': {
      basics:
        'Vanish and move faster. Your next Jumpscare fires the moment you click. Casting anything '
        + 'reveals you — and uncloaking near an enemy frightens them, much more the closer you are.',
      cast: 'E. 12s cooldown. Lasts 3s; the instant Jumpscare stays ready 4s after.',
      effects: [
        { tag: 'buff', label: 'Hidden', detail: 'Invisible to the enemy for 3s, 45% faster. Bots lose track of you.' },
        { tag: 'debuff', label: 'Uncloak', detail: 'Up to +55 fear to each enemy within 320px, falling off with distance. From +20 the mask flashes in their face.' },
      ],
      noUpgrade: true,
    },

    'fear-cage': {
      basics:
        'Drop a square rusty cage on the cursor. It starts big and shrinks for 5s. Nobody who was inside '
        + 'can leave, nobody outside can get in — you included — but every shot passes the bars.',
      cast: 'R, at the cursor (up to 420px away). 12s cooldown.',
      effects: [
        { tag: 'control', label: 'Cage', detail: 'A 260px square, shrinking to 88px over 5s.' },
        { tag: 'debuff', label: 'Fear', detail: '+6 fear a second to enemies inside.' },
      ],
      noUpgrade: true,
    },

    'fear-panic': {
      basics:
        'Lob a black canister that screams as it lands. A second later it bursts in red lightning. '
        + 'Whoever it catches has a panic attack: every ability they use (except their click) hurts '
        + 'and frightens them, their heart shows over them, swollen to a bigger hitbox, and their '
        + 'screen blurs at the edges.',
      cast: 'F, at the cursor (up to 460px away). 14s cooldown. Lands after 0.6s, bursts 1s later.',
      effects: [
        { tag: 'damage', label: 'Burst', detail: '10 damage within 115px, +15 fear.' },
        { tag: 'debuff', label: 'Panic', detail: '6s. Each non-click ability they use: 12 damage and +15 fear.' },
        { tag: 'debuff', label: 'Heart out', detail: 'Their hitbox is 20% bigger while it lasts.' },
      ],
      noUpgrade: true,
    },

    'fear-haunt': {
      basics:
        'A night shift in the middle of the fight. Two security doors open in the side walls and a '
        + 'vent in the top one, each with a switch beside it. Shooting a switch — a shot through it, '
        + 'an ability aimed at it or a blast over it — slams that door shut for a while. Five things '
        + 'take turns coming; whatever reaches an open door gets in.',
      cast: 'Q. Ultimate (charged by damage dealt and taken). Lasts 16s; doors stay shut 2.8s.',
      effects: [
        { tag: 'summon', label: 'Longlegs', detail: 'Side door, slow, eyes in the doorway for a long time. Inside 6.5s: walks after them, 10 damage and +12 fear a grab.' },
        { tag: 'summon', label: 'The Sprinter', detail: 'Side door: silent, then a shriek and 1.3s to shut it. A shut door stops it but bangs open. Inside: one dash, 16 damage, +15 fear.' },
        { tag: 'summon', label: 'The Skitter', detail: 'The vent, rattling louder as it comes. Inside: drops on the spot they stood on, 14 damage within 58px, +12 fear.' },
        { tag: 'summon', label: 'The Twins', detail: 'Their eyes show at one side door and swap to the other 0.9s before they arrive. Inside 5.2s: circle and take turns lunging, 6 damage and +7 fear each.' },
        { tag: 'summon', label: 'Lights-Out', detail: 'Any opening; the lamps flicker as it comes. Inside 4.2s: lights out (they see 85px round themselves), +9 fear a second, then a 10-damage bite.' },
      ],
      notes: ['Bots and husks keep the doors too, worse the easier they are; the easy ones fall for the Twins.'],
      noUpgrade: true,
    },
  },
};

export default silence;
