import { ElementCodex } from '../AbilityCodex';

/**
 * Fear — a masked black shadow (element id `silence`; revamped 2026-12-19).
 *
 * Verified against `src/elements/silence.ts`, `kits/FearKit.ts` and `kits/FearHaunt.ts`. Every
 * number below is a constant at the top of those files, or of `FearSoul.ts` and `src/night/duel/HauntNight.ts`.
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
      upgrade: {
        basics: 'Phantom: you walk on, and a phantom stays where you were to scream the beam along the line you first aimed.',
        effects: [
          { tag: 'movement', label: 'Free to move', detail: 'No rooting at all. The beam starts where you cast it, not where you are by then.' },
        ],
      },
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
      upgrade: {
        basics: 'Stalk: press E again while hidden. Beside an enemy you frighten them and vanish all over again; anywhere else you simply appear.',
        effects: [
          { tag: 'debuff', label: 'Fright', detail: 'The uncloaking fear above, to each enemy within 230px that a Stalk has not frightened for 5s.' },
          { tag: 'buff', label: 'Hidden again', detail: 'A whole new Creep, and another instant Jumpscare. No limit on how often.' },
        ],
      },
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
      upgrade: {
        basics: 'Chain Drag: hold the mouse on the cage and pull it about, with everyone in it.',
        effects: [
          { tag: 'control', label: 'Chain', detail: 'It follows the mouse at 230px a second. A click shorter than 0.15s on it is still a Jumpscare.' },
        ],
      },
    },

    'fear-panic': {
      basics:
        'Lob a black canister that screams as it lands. A second later it bursts in red lightning. '
        + 'Whoever it catches has a panic attack: nothing works but their click, their heart shows over '
        + 'them, swollen to a bigger hitbox, and their screen blurs at the edges.',
      cast: 'F, at the cursor (up to 460px away). 14s cooldown. Lands after 0.6s, bursts 1s later.',
      effects: [
        { tag: 'damage', label: 'Burst', detail: '10 damage within 115px, +15 fear.' },
        { tag: 'control', label: 'Panic', detail: '6s. They cannot use any ability except their click.' },
        { tag: 'debuff', label: 'Heart out', detail: 'Their hitbox is 20% bigger while it lasts.' },
      ],
      upgrade: {
        basics:
          'Phantom Flicker: F while hidden does not throw the canister. You flicker in plain sight for 2s; get through it and you '
          + 'are hidden again, with a scream trap where you stood. It goes off when you are next seen.',
        effects: [
          { tag: 'utility', label: 'Flicker', detail: '2s, on top of your Creep. 20 damage taken, or any cast of yours, ends it with nothing.' },
          { tag: 'debuff', label: 'Scream', detail: '+45 fear within 230px, and 25% more damage taken for 5s.' },
          { tag: 'buff', label: 'Speed', detail: '20% faster for 8s for each enemy it reaches, up to 60%.' },
        ],
      },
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
      upgrade: {
        basics:
          'The Night Shift: the fight stops, and your enemy sits in the chair of the real office with its doors, heaters, lamp, '
          + 'monitor and battery until 6 AM. You see the playhouse from above and send the five where you like.',
        effects: [
          { tag: 'utility', label: 'The map', detail: '40s. Up to 3 out at once; each rests 5 to 9s after an outing. 1 to 5 picks one; A, S, D or the mouse sends it.' },
          { tag: 'damage', label: 'Getting in', detail: 'Longlegs 32, the Sprinter 34, the Skitter 28, the Twins 28, Lights-Out 26, and +14 to +20 fear. Then it goes home.' },
          { tag: 'utility', label: 'Changing your mind', detail: 'Longlegs can be turned round any time. The Sprinter swerves once, the Skitter changes grates once, the Twins swap once.' },
          { tag: 'utility', label: 'What you see', detail: 'Which doors are shut or lit, the camera being watched, the lamp, the heaters and the battery.' },
          { tag: 'area', label: 'Elsewhere', detail: 'Against husks and bosses, and in 2V2, the doors open in the arena as before, and what gets in bites everyone within 220px.' },
        ],
      },
    },
  },

  mastery: {
    'only-thing-to-fear': {
      basics:
        'The farther you are from the nearest enemy, the less human you look: arms, swellings and eyes grow out of the shadow. '
        + 'You take less damage and deal more, up to a limit.',
      effects: [
        { tag: 'buff', label: 'Tougher', detail: 'Up to 35% less damage taken.' },
        { tag: 'buff', label: 'Stronger', detail: 'Up to 35% more damage from everything of yours except what gets into the office.' },
        { tag: 'utility', label: 'Distance', detail: 'Nothing within 130px, growing to all of it at 520px.' },
      ],
    },
    'banshee-wail': {
      basics:
        'Stand still for 3s, then wail in a cone of ghostly blue. It frightens them badly and tears their soul out for 7s: a second '
        + 'thing to hit. After that the body snaps back to the soul.',
      cast: 'SHIFT. 16s cooldown. The cone follows your cursor while you charge.',
      effects: [
        { tag: 'damage', label: 'Wail', detail: '30 damage and +50 fear, 400px long and about 63 degrees wide.' },
        { tag: 'debuff', label: 'Soul', detail: 'Lands 120px behind them. Hits on it deal half damage to them.' },
        { tag: 'damage', label: 'Both at once', detail: 'A shot that hits body and soul together deals 50% of the body\'s damage again.' },
        { tag: 'control', label: 'Snap', detail: 'When the 7s are up they are pulled to wherever the soul is.' },
      ],
    },
  },
};

export default silence;
