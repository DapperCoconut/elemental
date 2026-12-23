import { ElementCodex } from '../AbilityCodex';

/**
 * Water — verified against `src/elements/water.ts`, `kits/WaterKit.ts`, the shared puddle tick
 * in `ArenaScene.update`, and the water block of `data/Upgrades.ts`.
 */
const water: ElementCodex = {
  identity:
    'Hydromancy as pressure work: nothing water does hits especially hard on its own, and almost '
    + 'everything it does either compounds on a target that stays put or moves the caster faster than '
    + 'the fight expects. It is the patient element — it wins by covering ground and waiting.',

  abilities: {
    'water-cut': {
      basics:
        'A thin blade of water thrown at the cursor for 8 damage. It flies 620 px/s — the fastest of '
        + 'the base click projectiles — is used up on the first fighter it touches, and returns every '
        + '0.25s: four a second, twice fire\'s rate for 40% of the damage.',
      cast: 'Click, aimed at the cursor. Instant. The blade orients to its own travel.',
      effects: [
        { tag: 'damage', label: 'Slash', detail: '8 damage to the first fighter it touches.' },
        { tag: 'utility', label: 'Flight', detail: '620 px/s — the fastest of the base-element click projectiles. Spawned 32px out from the caster.' },
        { tag: 'utility', label: 'Rate of fire', detail: '0.25s cooldown, four per second. Twice the rate of fire\'s click for 40% of the damage.' },
      ],
      upgrade: {
        basics:
          'Breaker Cut: the blade bursts when it lands. Everyone else within 56px of the fighter it hit '
          + 'takes the cut\'s full 8 damage as well, so a cut into a crowd hits the whole huddle.',
        effects: [
          { tag: 'area', label: 'Splash radius', detail: '56px around the fighter the cut hit.', requiresUpgrade: 'click' },
          { tag: 'damage', label: 'Splash damage', detail: 'Everyone else inside takes the cut\'s 8 damage. The target itself is hit once, not twice.', requiresUpgrade: 'click' },
        ],
      },
    },

    splash: {
      basics:
        'Opens a 2-second rain window that drops a 36px pool at your live cursor every 0.15s — about 13 '
        + 'pools a cast. Each pool lasts 1 second and deals 2 damage every 0.25s, 8 a second, to anyone '
        + 'standing in it. 5s cooldown, counted from the start of the window.',
      cast: 'E. Opens a 2s window; pools drop at the live cursor position every 0.15s for as long as it runs.',
      effects: [
        { tag: 'area', label: 'Downpour', detail: '2s of rain, one pool every 0.15s — about 13 pools per cast, laid wherever the cursor is at that instant.' },
        { tag: 'area', label: 'Pool', detail: 'Each pool is 36px across and lasts 1s.' },
        { tag: 'dot', label: 'Standing water', detail: '2 damage every 0.25s to anyone standing in a pool — 8 damage per second, and it stacks with nothing, it simply keeps ticking.' },
        { tag: 'utility', label: 'Availability', detail: '5s cooldown from the start of the window.' },
      ],
      upgrade: {
        basics:
          'Only the last drop changes, and it changes a lot: it lands 54px across instead of 36 and '
          + 'stands for 5 seconds instead of 1, so the cast leaves a real puddle behind rather than a '
          + 'passing shower.',
        effects: [
          { tag: 'area', label: 'Final pool', detail: 'The last drop of the sequence lands at 54px instead of 36px — 1.5× wider.', requiresUpgrade: 'e' },
          { tag: 'area', label: 'Lasting', detail: 'That pool sticks for 5s instead of 1s, so it outlives the cast by a wide margin.', requiresUpgrade: 'e' },
        ],
      },
      notes: [
        'Pools you own also count as wet ground for Slipstream — a mastery speed bonus for standing in your own water.',
        'An enemy carried by Tide Run cannot walk out of the downpour.',
        'With the Stalagmite perk the downpour plants stalagmites instead of pools: your own water clicks passing through one are relaunched as a 7 damage spike (11 if it was the upgraded final drop).',
      ],
    },

    'tide-run': {
      basics:
        'A long wave rises in front of you and rolls toward the cursor for 1.5 seconds — 280px of '
        + 'crest side to side, 56px deep, moving 320 px/s. It rises with you standing on its back edge: '
        + 'stay on it and it carries you, step off and it rolls on without you. You keep full control '
        + 'the whole time. Any enemy it reaches is caught on its face, cannot walk off, and takes 6 '
        + 'damage every 0.25s until the wave breaks. 9s cooldown.',
      cast: 'R, aimed at the cursor. You keep moving and casting while it runs.',
      effects: [
        { tag: 'area', label: 'The wave', detail: '280px long and 56px deep, rolling 320 px/s for 1.5s — about 480px of travel.' },
        { tag: 'utility', label: 'Ride it', detail: 'Stand on your own wave and it carries you at 320 px/s on top of your own movement.' },
        { tag: 'debuff', label: 'Caught', detail: 'An enemy it reaches is carried along on its face and cannot move until the wave breaks.' },
        { tag: 'dot', label: 'Dragged under', detail: '6 damage every 0.25s to everyone it carries — 24 a second, up to 36 over a full run.' },
        { tag: 'utility', label: 'Availability', detail: '9s cooldown.' },
      ],
      upgrade: {
        basics:
          'Tide Split: press R again while the wave is out and it bursts. Seven splashes go off along '
          + 'where the crest stood, 14 damage each, everyone it carried drops, and two smaller '
          + 'waves fly out of it in a V — 120px long, 460 px/s, 0.8s — catching and dragging whoever '
          + 'they reach.',
        effects: [
          { tag: 'damage', label: 'Burst', detail: 'Seven splashes 46px apart along the crest, 14 damage each — a 30px hit each, so one body takes one.', requiresUpgrade: 'r' },
          { tag: 'area', label: 'The V', detail: 'Two mini waves, about 35° either side of the wave\'s heading: 120px long, 460 px/s, 0.8s.', requiresUpgrade: 'r' },
          { tag: 'dot', label: 'Mini drag', detail: 'The mini waves catch and carry like the big one, 6 damage every 0.25s.', requiresUpgrade: 'r' },
        ],
      },
      notes: [
        'Anyone the wave is carrying cannot step out of a Splash pool or around a Pressure Dagger.',
        'Riding it is a 1.5s sprint in a straight line — away from a fight as easily as into one.',
      ],
    },

    'pressure-dagger': {
      basics:
        'Hold F to charge, release to throw a piercing lance at 700 px/s. 16 damage uncharged, ×1.5 at '
        + 'one second of charge and ×2 at two, and it passes through bodies instead of stopping on the '
        + 'first. The longer you hold, the wider it flies — up to three times as wide at full charge. '
        + '4s cooldown from the release.',
      cast: 'Hold F to charge, release to throw. The blade\'s length and colour track the tier you are at.',
      effects: [
        { tag: 'damage', label: 'Base throw', detail: '16 damage at tier 0, launched at 700 px/s.' },
        { tag: 'damage', label: 'Tier 1', detail: '1s of charge — 1.5× damage.' },
        { tag: 'damage', label: 'Tier 2', detail: '2s of charge — 2× damage, the full lance.' },
        { tag: 'utility', label: 'Piercing', detail: 'The dagger pierces rather than being consumed on the first body.' },
        { tag: 'area', label: 'Widening', detail: 'Its width grows the whole time you hold: 14px uncharged, up to 42px (3×) at 2s.' },
        { tag: 'utility', label: 'Availability', detail: '4s cooldown, counted from the release.' },
      ],
      upgrade: {
        basics:
          'Storm Front: a fully charged two-second dagger leaves Splash puddles behind it the whole way it '
          + 'flies — one every 46px, 34px across, standing 2.5 seconds. A line of slowing, ticking water '
          + 'drawn straight across the arena.',
        effects: [
          { tag: 'area', label: 'Trail', detail: 'A 34px pool every 46px of a full-charge lance\'s flight, each lasting 2.5s.', requiresUpgrade: 'f' },
          { tag: 'dot', label: 'Standing water', detail: 'Ordinary Splash pools: 2 damage every 0.25s and a slow to enemies in them.', requiresUpgrade: 'f' },
        ],
      },
      notes: [
        'The NPC does not charge — it throws at tier 0 for a flat 16 the moment the ability comes up.',
      ],
    },

    'pain-rain': {
      basics:
        'The ultimate: 200 drops fall across the whole arena inside 0.8 seconds, each painting a 14px '
        + 'shadow on the ground 50–800ms before it lands and then striking a 55px radius. Every single '
        + 'drop is dodgeable, you keep full control while it falls, and the camera shakes 320ms as the '
        + 'storm goes up. 50s cooldown, the longest of any base element ability.',
      cast: 'Q. Instant, arena-wide; you keep full control while the rain falls.',
      effects: [
        { tag: 'damage', label: 'The rain', detail: '200 individual drops fall across the arena, each landing as its own impact.' },
        { tag: 'area', label: 'Telegraph', detail: 'Every drop paints a 14px shadow on the ground 50–800ms before it lands, then hits a 55px radius. The whole storm resolves inside 0.8s and every single drop is individually dodgeable.' },
        { tag: 'utility', label: 'Availability', detail: '50s cooldown — the longest of any base element ability.' },
        { tag: 'utility', label: 'Screen impact', detail: '320ms camera shake as the storm is raised.' },
      ],
      upgrade: {
        basics:
          'A quarter of the drops leave a 54px pool where they land, standing for 5 seconds and ticking '
          + 'the usual 2 damage per 0.25s. The ultimate floods the arena instead of only passing over it.',
        effects: [
          { tag: 'area', label: 'Tidal splashes', detail: '25% of drops leave a 54px pool behind them, lasting 5s — the same pool the Tidal Pool upgrade produces.', requiresUpgrade: 'q' },
          { tag: 'dot', label: 'Flooded arena', detail: 'Those pools tick the standard 2 damage per 0.25s, so the ultimate leaves behind sustained area damage rather than a single burst.', requiresUpgrade: 'q' },
        ],
      },
    },
    // Alternate ultimate — swapped in for Pain Rain from the customize panel (cheats only for now).
    'bubble-barrage': {
      basics:
        'The alternate ultimate, in place of Pain Rain. You blow 20 bubbles in a cone in front of you, '
        + 'streaming out over about half a second, slowing as they drift. A bubble that touches a foe '
        + 'sticks to them — up to 4 on one foe — and a bubble that reaches a foe already wearing 4 pops '
        + 'on them for 8 damage instead. Each bubble has 75 HP, and every point of damage it takes passes '
        + 'on to its wearer at 50%: splash, blasts and puddles that catch a bubbled foe hit them and every '
        + 'bubble on them. 36s cooldown.',
      cast: 'Q (when equipped as the alternate). Aimed at the cursor. 36s cooldown.',
      noUpgrade: true,
      effects: [
        { tag: 'area', label: 'The volley', detail: '20 bubbles over ~0.56s, inside about 31° either side of your aim, at 240–380 px/s and slowing; free bubbles pop after 1.8–2.1s.' },
        { tag: 'debuff', label: 'Clinging', detail: 'Up to 4 bubbles orbit one foe for 10s each. A bubble arriving at a foe already wearing 4 pops on them for 8 damage.' },
        { tag: 'damage', label: 'Pass-through', detail: 'Each bubble has 75 HP. An area hit that reaches a bubble damages it too, and 50% of what it absorbs lands on its wearer — four bubbles can turn a 10-damage blast into 30.' },
        { tag: 'utility', label: 'What counts', detail: 'Every area hit counts — the arena AoE chokepoint, Pain Rain drops, Splashy splashes, Poseidon waves and each 0.25s puddle tick. Single-target shots do not hit bubbles.' },
      ],
    },
  },

  perks: {
    'water-drippy': {
      basics:
        'You drip as you walk. Every 46px you move leaves a 20px puddle behind you for 2.6 seconds. '
        + 'They are ordinary Splash pools — they slow foes by half and tick 2 damage every 0.25s.',
      cast: 'Passive. Walk.',
      effects: [
        { tag: 'area', label: 'Trail', detail: 'A 20px pool every 46px walked, lasting 2.6s. At most 16 at once; the oldest dries up first.' },
        { tag: 'dot', label: 'Wet ground', detail: 'Each drip ticks 2 damage per 0.25s and halves the speed of any foe standing in it.' },
      ],
    },
    'water-splashy': {
      basics:
        'Every puddle you make is 50% bigger — Splash, the Tidal Pool, Squall Splashes and Drippy. And '
        + 'Water Cut splashes when it lands: everything else within 64px of the target takes 4 damage.',
      cast: 'Passive.',
      effects: [
        { tag: 'area', label: 'Bigger pools', detail: 'Every pool you lay is 1.5× as wide: Splash 54px, Tidal Pool 81px, Squall 81px, drips 30px.' },
        { tag: 'damage', label: 'Splash damage', detail: 'A Water Cut hit deals 4 damage to everything else within 64px of its target — and to every bubble on the target.' },
      ],
    },
    'water-poseidon': {
      basics:
        'Water Cut becomes a small wave that shoves foes back 16px. Your dodge becomes a wave you ride: '
        + 'twice as long, 15% faster, and 12 damage to anyone you ride into. And every ultimate you cast '
        + 'sends a great wave across the whole arena, crashing into every foe for 25 damage.',
      cast: 'Passive. Changes Click, Space and Q.',
      effects: [
        { tag: 'utility', label: 'Wave cuts', detail: 'Each Water Cut hit shoves its target 16px along the shot.' },
        { tag: 'damage', label: 'Wave ride', detail: 'Dodging rides a wave for 0.56s (i-frames still 0.28s) at 1.15× dodge speed, hitting anyone within 42px for 12 damage and throwing them aside.' },
        { tag: 'damage', label: "Poseidon's wave", detail: 'Casting Pain Rain or Bubble Barrage sends a wave across the arena in ~1.1s: 25 damage to every foe it crosses, and 25 to each bubble they wear.' },
      ],
    },
    stalagmite: {
      basics:
        'Splash stops making puddles and makes stalagmites: heavy damage on contact in place of the '
        + '2-per-0.25s tick, with no slow and no ground denial at all. Your own water clicks passing near '
        + 'a spike are eaten and relaunched from it at 500 px/s for 7 damage — 11 from an upgraded final '
        + 'spike.',
      cast: 'Passive. Changes what E produces.',
      effects: [
        { tag: 'damage', label: 'Spikes not pools', detail: 'Splash drops stalagmites instead of puddles — strong initial damage in place of the 2-per-0.25s tick.' },
        { tag: 'cost', label: 'No slow, no DoT', detail: 'Everything the standing water used to do is gone. The ground is no longer denied, only dangerous on contact.' },
        { tag: 'damage', label: 'Relaunch', detail: 'Your own water click passing within 60% of a spike is consumed and relaunched from it at 500 px/s for 7 damage — 11 from an upgraded final spike.' },
      ],
    },
  },
  mastery: {
    slipstream: {
      basics:
        'Standing in any of your own water makes you 25% faster. Base Splash pools, the E+ tidal pool '
        + 'and the Q+ squall splashes all count.',
      effects: [
        { tag: 'buff', label: 'Wet ground', detail: '25% faster movement while standing in any of your own water.' },
        { tag: 'utility', label: 'What counts', detail: 'Base Splash pools, the E+ tidal pool, and Q+ Squall Splashes all qualify.' },
      ],
    },
    siphon: {
      basics:
        'A bindable Bubble Barrage: the alternate ultimate\'s volley, smaller and tighter. You blow 10 '
        + 'bubbles in a cone about 16° either side of your aim. Each sticks to the foe it reaches — up '
        + 'to 4 on one — and 50% of whatever damage a bubble takes passes on to its wearer. 12s cooldown.',
      cast: 'Bindable to R, F or Q. Aimed at the cursor.',
      effects: [
        { tag: 'area', label: 'The volley', detail: '10 bubbles inside about 16° either side of your aim, at 240–380 px/s and slowing.' },
        { tag: 'debuff', label: 'Clinging', detail: 'Up to 4 bubbles orbit one foe for 10s each; one arriving at a foe already wearing 4 pops on them for 8.' },
        { tag: 'damage', label: 'Pass-through', detail: 'Each bubble has 75 HP, and 50% of the damage it takes lands on its wearer.' },
        { tag: 'utility', label: 'Availability', detail: '12s cooldown.' },
      ],
      notes: [
        'Area damage is what reaches bubbles — Splash pools, Storm Front trails and Tide Split bursts on a bubbled foe hit every bubble too.',
      ],
    },
  },
};

export default water;
