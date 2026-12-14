import { ElementCodex } from '../AbilityCodex';

/**
 * Memory — the gentleman with a face of static.
 *
 * Verified against `src/elements/memory.ts` and `kits/MemoryKit.ts`. Every number below is a
 * constant at the top of the kit. Four shop upgrades (E–Q, 2026-10-26) are constants in the kit's
 * "Shop upgrades" block; Click+ is still to come. No mastery, no perks yet.
 */
const memory: ElementCodex = {
  identity:
    'A dark figure in a top hat, with a cane in one hand and an old camera in the other, whose face is '
    + 'nothing but static. Every hit makes its enemies guiltier. Its flash stuns and fills their screen '
    + 'with static, its beam snatches back the time their abilities sat idle, Practice hits harder every '
    + 'time it is used, Burning Memory films the fight and plays it back against them, and Trauma makes '
    + 'them relive a wound every second.',

  passives: [
    {
      emoji: '⚖️',
      name: 'Guilt',
      basics:
        'Every time an enemy of Memory takes damage, from any source, they take 1% more damage for the '
        + 'rest of the match. It stacks without limit — damage over time, Trauma\'s wound included.',
      effects: [
        { tag: 'debuff', label: 'Per hit', detail: '+1% damage taken per hit already taken. Never fades, no cap.' },
      ],
      notes: ['Self-inflicted damage does not count.'],
    },
  ],

  abilities: {
    'memory-forget': {
      basics:
        'Raise your camera and stand perfectly still for 3s, then the flash goes off down a cone in the '
        + 'direction you aimed when you pressed — moving the cursor afterwards does not move the shot. '
        + 'Everyone in the cone takes damage, is stunned and gets a stack of static. Right click swaps the '
        + 'lens: the tighter the cone, the harder it hits and the longer it stuns. What the victim sees '
        + 'depends on how many stacks of static they carry.',
      cast: 'Click. 3.6s cooldown (3s of it is the wind-up). Right click: next lens.',
      effects: [
        { tag: 'damage', label: 'Wide lens', detail: '10 damage, 0.5s stun. 80° cone, 300px.' },
        { tag: 'damage', label: 'Standard lens', detail: '18 damage, 1s stun. 44° cone, 400px.' },
        { tag: 'damage', label: 'Zoom lens', detail: '30 damage, 1.7s stun. 18° cone, 520px.' },
        { tag: 'cost', label: 'Wind-up', detail: '3s standing still. A stun or disarm puts the camera down.' },
        { tag: 'debuff', label: '1 static', detail: 'Memory and its health bar are lost in static on their screen. Bots aiming at you go 16–32° wide 40% of the time.' },
        { tag: 'debuff', label: '2 static', detail: 'Their own health bar is static too.' },
        { tag: 'debuff', label: '3 static', detail: 'Their cooldown bars are static. Bots: every 0.8s, a 45% chance they cannot use anything but their click.' },
        { tag: 'area', label: 'Static', detail: '5s per stack, up to 3; a fourth replaces the oldest.' },
      ],
      notes: ['The cone is drawn on the floor while it charges, so the enemy can see it coming.'],
    },

    'memory-snatch': {
      basics:
        'Spin your cane for 2s, walking at 40% speed, then release a beam of static to your cursor. It '
        + 'splits into two slices that sweep 30° out to each side, making a cone. The beam puts every '
        + 'ready ability they have back on cooldown and takes the time each one had sat ready off all of '
        + 'your cooldowns. The slices lock their ready abilities for 2s and take 2s off yours. Each enemy is '
        + 'hit by the beam or a slice, never both.',
      cast: 'E. 8s cooldown.',
      effects: [
        { tag: 'damage', label: 'Beam', detail: '20 damage. 140–560px long (to the cursor), 22px wide.' },
        { tag: 'debuff', label: 'Beam theft', detail: 'Their ready non-ultimate abilities restart their full cooldown.' },
        { tag: 'buff', label: 'Stolen time', detail: 'Your cooldowns −(time each sat ready): up to 6s per ability, 12s total.' },
        { tag: 'damage', label: 'Slices', detail: '9 damage. Sweep ±30° in 0.24s, 14px wide.' },
        { tag: 'debuff', label: 'Slice theft', detail: 'Their ready abilities locked 2s; your cooldowns −2s.' },
        { tag: 'cost', label: 'Wind-up', detail: '2s spin at 40% speed. A stun or silence cancels it.' },
      ],
      notes: ['Ultimates are never snatched.'],
      upgrade: {
        basics:
          'Shutdown: the snatch also steals ultimate charge from everyone it hits, and banks it as yours. A '
          + 'slice takes a small bite plus a share of their bank; the beam takes a bigger bite and a bigger '
          + 'share. The more they have banked, the more comes out — red-gold sparks pulled across into you.',
        effects: [
          { tag: 'debuff', label: 'Slice', detail: '−(6 + 15% of their bank) ultimate charge.', requiresUpgrade: 'e' },
          { tag: 'debuff', label: 'Beam', detail: '−(14 + 30% of their bank) ultimate charge.', requiresUpgrade: 'e' },
          { tag: 'buff', label: 'Banked', detail: 'Everything taken is added to your own ultimate charge.', requiresUpgrade: 'e' },
        ],
      },
    },

    'memory-rebirth': {
      basics:
        'A thin white line runs wall to wall through your cursor and sweeps round (about 0.75 turns a '
        + 'second), following the cursor. Click to strike a thick white beam along it: 24 damage to anyone '
        + 'it hits. Every strike — hit or miss — adds 4 damage to every strike after it, for the rest of the match.',
      cast: 'R, then Click. 15s cooldown. Fires on its own after 3s.',
      effects: [
        { tag: 'damage', label: 'Beam', detail: '24 damage, +4 per earlier strike this match. Wall to wall, 40px wide.' },
        { tag: 'buff', label: 'Practice', detail: '+4 beam damage per use, permanent for the match.' },
        { tag: 'area', label: 'Sweep', detail: '≈0.75 turns/s round the cursor; auto-fires at 3s.' },
      ],
      notes: ['While the line sweeps, Click strikes it instead of taking a photo.'],
      upgrade: {
        basics:
          'Brain Drain: a strike also seals the passives of everyone it hits for 8s and drains part of '
          + 'whatever their kit has built up — stacks, charges, banked resources. What goes is pulled out '
          + 'of them in a stream of static, each thing by name, and swallowed by you.',
        effects: [
          { tag: 'debuff', label: 'Sealed', detail: 'Their passives are off for 8s.', requiresUpgrade: 'r' },
          { tag: 'debuff', label: 'Drained', detail: 'Part of their built-up kit is lost (each element\'s own snowball).', requiresUpgrade: 'r' },
        ],
      },
    },

    'memory-repression': {
      basics:
        'Press F, then click and drag a frame over part of the arena. Everything inside it is recorded for '
        + '5s. Then the tape plays back on the same spot: a static copy of every enemy and of you that was in '
        + 'frame walks exactly the steps it took and casts each ability again at the moment it did. Enemy '
        + 'copies cast their real abilities, aimed at your cursor and hurting them. Your copy repeats your '
        + 'own moves (all but R). A copy that walked out of frame drops off the tape until it walks back in. '
        + 'Any summon in the frame when the tape ends is burnt into a static glitch that throws static shots '
        + 'at your enemies for the playback.',
      cast: 'F, then click-drag the frame. F again cancels. 15s cooldown.',
      effects: [
        { tag: 'area', label: 'Frame', detail: '70–440px a side, dragged out.' },
        { tag: 'summon', label: 'Static copies', detail: '5s recording, then 5s of playback where it was filmed.' },
        { tag: 'damage', label: 'Their casts', detail: 'Every ability they cast in frame, cast again from the copy at your cursor at the same moment of the 5s tape, at its own damage.' },
        { tag: 'summon', label: 'Your copy', detail: 'Repeats your flashes, Snatches and Trauma in frame. Not Practice, not Burning Memory.' },
        { tag: 'summon', label: 'Static glitch', detail: 'Each summon in frame is destroyed and replaced by a glitch (up to 8) for the playback.' },
        { tag: 'damage', label: 'Static shot', detail: '6 damage and a stack of static. Every 0.9s, 560px reach.' },
      ],
      notes: ['A held ability is copied as a single tap.'],
      upgrade: {
        basics:
          'Unforgettable: a static copy stays out for 8s — when the tape runs out it plays it back the other '
          + 'way, casting again as it goes. A recording also films every static copy in the frame, and when it '
          + 'ends a copy of each one steps out too, up to 10 at a time. When a recording ends, 7s of Burning '
          + 'Memory\'s cooldown come back so the next one can catch the copies still walking.',
        effects: [
          { tag: 'summon', label: 'Copy', detail: '8s, playing the 5s tape forward and then back.', requiresUpgrade: 'f' },
          { tag: 'summon', label: 'Copies of copies', detail: 'Every copy in frame while recording is copied. 10 at most; the oldest goes first.', requiresUpgrade: 'f' },
          { tag: 'utility', label: 'Refund', detail: '−7s cooldown when a recording ends (8s between casts).', requiresUpgrade: 'f' },
        ],
      },
    },

    'memory-trauma': {
      basics:
        'Pulse with a red aura for 5s. When it ends, every enemy takes 5% of the damage they took in '
        + 'those 5 seconds, every second, for the rest of the match. Casting it again replaces the old '
        + 'wound with the new one.',
      cast: 'Q. An ultimate: paid for in charge.',
      effects: [
        { tag: 'area', label: 'Window', detail: '5s. Counts every point of damage they take, from anything.' },
        { tag: 'dot', label: 'Wound', detail: '5% of that total, every 1s, for the rest of the match.' },
        { tag: 'cost', label: 'One wound', detail: 'A new Trauma replaces your old wounds.' },
      ],
      notes: ['Every tick is a hit, so each one also adds a Guilt stack.'],
      upgrade: {
        basics:
          'Salt in the Wound: for the 5 seconds of the window the walls of the arena are buried in red static, '
          + 'and five phantoms — corrupted elements — stand in it. They shout at your enemies in speech bubbles '
          + 'full of red static and throw fast balls of static at them, trailing afterimages. Every ball that '
          + 'lands goes into the wound.',
        effects: [
          { tag: 'summon', label: 'Phantoms', detail: '5, spread round the walls, for the 5s window.', requiresUpgrade: 'q' },
          { tag: 'damage', label: 'Static ball', detail: '12 damage. 950px/s, thrown where you are going, every 1.7s per phantom.', requiresUpgrade: 'q' },
        ],
      },
    },
  },
};

export default memory;
