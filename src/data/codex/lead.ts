import { ElementCodex } from '../AbilityCodex';

/**
 * Lead — a shady gunman who bends lead with magic.
 *
 * Verified against `src/elements/lead.ts` and `kits/LeadKit.ts`; every number is a constant at the top
 * of the kit, in `kits/LeadGuns.ts` (the guns) or in `kits/LeadAilments.ts` (headaches, marks, burns).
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
        'Fire the bullet floating over your hand in a straight line; it pierces. Hold the click to form more and fire '
        + 'them all at once when you let go. Every click after that calls one bullet back, whichever is about to leave the screen, '
        + 'and it pierces everything on the way home. You cannot fire again until every bullet is home or made again. A '
        + 'recast also pulls in every bit of Disposal shrapnel: it arcs to you, past you, then back to your cursor.',
      cast: 'Click to fire, or hold for up to 5 bullets (one more every 0.32s). Click again for each one to recall.',
      effects: [
        { tag: 'damage', label: 'Out', detail: '14 per body, 950px/s.' },
        { tag: 'damage', label: 'Back', detail: '10 per body on the way home.' },
        { tag: 'cost', label: 'Reload', detail: '2s after one goes off the screen, and 1.2s more for each other one lost.' },
        { tag: 'damage', label: 'Recalled shrapnel', detail: 'Once on the way in and once on the way out. Hunting Rifle 14, Pistol 7, Shotgun 6, AR 4, Machine Gun 3 per piece.' },
      ],
      upgrade: {
        basics: 'Lead Lacing: everything you fire turns purple and gives lead poisoning. Bullets that hit a poisoned enemy store a headache in them, seen as purple cracks round them that grow until it goes off.',
        effects: [
          { tag: 'control', label: 'Lead poisoning', detail: '3s, renewed by every bullet, blast or piece of shrapnel of yours that hits.' },
          { tag: 'damage', label: 'Headache', detail: 'Goes off 5s after the first hit it stores. Each hit is worth 1.5, and every hit stored makes all of them 2% bigger: 10 hits deal 18, 30 deal 72. 120 at most.' },
          { tag: 'utility', label: 'What counts', detail: 'Hits, not damage. Burning and puddles store nothing.' },
        ],
      },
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
      upgrade: {
        basics: 'Lead Guide: hold E and a cone closes in until it is one line. Let go and every gun fires inside it.',
        effects: [
          { tag: 'utility', label: 'Cone', detail: 'From 57° wide to a straight line in 2.2s. It narrows each gun\'s own spread as well, down to none.' },
          { tag: 'cost', label: 'While you hold', detail: '50% slower, and you take 25% more damage.' },
        ],
      },
    },
    'lead-accumulate': {
      basics:
        'Three of the five guns are offered; pick one to float behind you. It cannot be used with 4 guns.',
      cast: 'R, then click a gun or press 1–3 (R again picks at random). 3.5s cooldown.',
      effects: [
        { tag: 'utility', label: 'Magazines', detail: 'Pistol 8, AR 30, Rifle 5, Shotgun 6, Machine Gun 100.' },
      ],
      upgrade: {
        basics: 'Dark Market Weaponry: five more guns can be offered, and at least one always is.',
        effects: [
          { tag: 'damage', label: 'Flamethrower', detail: '1.2s of flame, about 170px of reach. 4 a hit, every 0.15s, and sets them alight (3 a second for 2.5s). Shrapnel: 10 embers that burn (5), and a puddle of burning fuel.' },
          { tag: 'damage', label: 'Bazooka', detail: 'A rocket: 42 in a 130px radius. Shrapnel: 3 rockets that go off on whoever they meet when called back (34 in 60px).' },
          { tag: 'damage', label: 'Minigun', detail: '0.9s to wind up, then 45 bullets of 3, ±24°, following your cursor. Shrapnel: 40 rounds (2).' },
          { tag: 'damage', label: 'Sniper', detail: 'Hitscan, 40. They take 25% more damage for 4s. Shrapnel: 4 whole rounds (18) that do the same.' },
          { tag: 'damage', label: 'Grenade Launcher', detail: 'A grenade that bounces off the floor, walls and bodies and goes off after 1.5s: 48 in a 140px radius. Shrapnel: 5 grenades that go off on whoever they meet when called back (20 in 52px).' },
        ],
      },
    },
    'lead-disposal': {
      basics:
        'Throw the selected gun at the cursor. It explodes, and the rounds left in it burst out as shrapnel that '
        + 'lies on the field until a Hand Gun recast pulls it in.',
      cast: 'F. 4s cooldown, 520px. Spends the gun.',
      effects: [
        { tag: 'damage', label: 'Blast', detail: '22 in an 80px radius.' },
        { tag: 'damage', label: 'Shrapnel burst', detail: 'On the way out: Hunting Rifle 12, Pistol 6, Shotgun 5, AR 3, Machine Gun 2 per piece.' },
        { tag: 'utility', label: 'Shrapnel', detail: 'Rifle 6, Pistol 8, Shotgun 12, AR 18, Machine Gun 26 pieces; they lie 8s.' },
      ],
      upgrade: {
        basics: 'Parting Shot: the gun hangs in the air where you threw it and fires one last time before it blows up.',
        effects: [
          { tag: 'damage', label: 'Pistol, AR', detail: '3 aimed bullets of 14; 8 aimed bullets of 7.' },
          { tag: 'damage', label: 'Hunting Rifle', detail: 'Hitscan for 40, through everyone in the line.' },
          { tag: 'damage', label: 'Shotgun, Machine Gun', detail: '18 pellets of 5 all round; 24 bullets of 4 in one turn.' },
          { tag: 'damage', label: 'Flamethrower, Minigun', detail: 'A turning ring of fire; 60 bullets of 3 in three turns.' },
          { tag: 'damage', label: 'Bazooka, Sniper', detail: 'A rocket that hunts them down (42); a shot at every enemy, up to 6, for 30 each, opening them up.' },
          { tag: 'damage', label: 'Grenade Launcher', detail: '4 grenades, one each way (48).' },
        ],
      },
    },
    'lead-builder': {
      basics:
        'A tactical shotgun sucks in every enemy projectile that enters its cone. When it closes, your next click '
        + 'blasts the whole hoard back out, each shot as itself — its look, its damage and its effects — '
        + 'along with a spread of lead pellets.',
      cast: 'Q. Charged ultimate. Q again to close the intake early. Goes off on its own after 10s.',
      effects: [
        { tag: 'utility', label: 'Intake', detail: '5s, a 210px cone 48° wide, up to 30 shots.' },
        { tag: 'damage', label: 'Hoard', detail: 'Whatever each shot dealt.' },
        { tag: 'damage', label: 'Pellets', detail: '6 pellets, 6 each.' },
      ],
      upgrade: {
        basics: 'Molten Lead: the shotgun glows red hot, and so does everything that comes out of it.',
        effects: [
          { tag: 'damage', label: 'Hotter', detail: '20% more damage, hoard and pellets alike.' },
          { tag: 'damage', label: 'Alight', detail: '4 a second for 3s.' },
          { tag: 'damage', label: 'Boiling lead', detail: 'Every shot leaves a puddle where it ends up: 4 every 0.5s for 4s. Standing in several is no worse than in one.' },
        ],
      },
    },
  },

  mastery: {
    'lead-suppressing-fire': {
      basics:
        'Two small pistols held up by purple magic fly to enemies on their own and shoot them. Barrage of Lead makes both empty their magazines.',
      effects: [
        { tag: 'damage', label: 'Pistols', detail: '2 a bullet, one each every 1.1s. 8 each on Barrage of Lead.' },
        { tag: 'control', label: 'Suppressed', detail: 'They take 12% more damage from everything for 2.5s. With a sniper\'s mark as well, 40% in all.' },
      ],
    },
    'lead-bite': {
      basics:
        'Inject yourself with lead: 50 health now, and a weaker body for the rest of the fight. The fifth one leaves you lead plagued: purple metal all through, '
        + 'with none of those penalties and a boost on the same key, but no healing ever again.',
      cast: 'C, with no cooldown. Keep it down for 5s to go straight to the plague. Plagued: 16s cooldown.',
      effects: [
        { tag: 'heal', label: 'Bite', detail: '50 health.' },
        { tag: 'cost', label: 'Each bite', detail: '8% less damage dealt, 8% more taken, 7% slower.' },
        { tag: 'buff', label: 'Plagued: the boost', detail: '35% more damage, 20% less taken, 30% faster, for 6s.' },
        { tag: 'cost', label: 'Plagued: for good', detail: 'No healing. 1% of your health every 1.5s, down to your last point. Every hit you take stores a headache in you that goes off 5s later.' },
      ],
    },
  },
};

export default lead;
