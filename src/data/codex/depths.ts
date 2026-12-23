import { ElementCodex } from '../AbilityCodex';

/**
 * Depths — reworked 2026-12-18: the arena goes under water and the enemy needs air.
 *
 * Verified against `src/elements/depths.ts` and `kits/DepthsKit.ts`. Depths has no upgrades,
 * mastery or perks after the rework; every figure below is a constant at the top of the kit.
 */
const depths: ElementCodex = {
  identity:
    'The whole arena is under water, and your enemy has a tank of air to keep topped up from the '
    + 'bubbles that surface. Everything Depths does makes that harder: algae that drains their air '
    + 'faster, a tooth and a whirlpool that pin them away from it, a wall of tentacles between them '
    + 'and it, and a kraken that strikes them for moving at all. Stand still long enough and you '
    + 'vanish — with a fake bubble left out as bait.',

  passives: [
    {
      emoji: '🎣',
      name: 'Lure',
      basics:
        'Stand still for 0.6 seconds and you start to fade, fully invisible 2.2 seconds later. Any '
        + 'attack brings you straight back, and moving brings you back in a quarter of a second. '
        + 'While you are fully gone, a fake air bubble appears 90–210px from you. It looks exactly '
        + 'like a real one. An enemy who takes it gets you instead: you dash onto them and strike '
        + 'for 22 damage.',
      effects: [
        { tag: 'utility', label: 'Going under', detail: 'Standing still for 0.6s starts a 2.2s fade to invisible. Your health bar hides past 85%. On your own screen you never fade past 65%.' },
        { tag: 'utility', label: 'Coming back', detail: 'Any attack (Click, E, F, Q, or using a catch) reveals you at once. Moving brings you back in 0.26s. Fishing does not reveal you.' },
        { tag: 'summon', label: 'The bait', detail: 'One fake air bubble 90–210px from you while you are fully invisible. It pops when you come back.' },
        { tag: 'damage', label: 'The strike', detail: 'An enemy who takes the fake: you dash onto them in 0.2s and hit for 22.' },
      ],
      notes: ['Bots cannot see you while you are fully invisible, and a bot short of air goes for the nearest bubble — it cannot tell the bait from the real thing.'],
    },
    {
      emoji: '🫧',
      name: 'Drown',
      basics:
        'The arena is under water. Every enemy has an oxygen tank that empties over 22 seconds. Air '
        + 'bubbles surface at random round the arena (one every 2.6s, up to 3 at once, each lasting '
        + '11s); walking into one refills 35% of the tank. An empty tank drowns them: 2 damage a '
        + 'second, rising by 2 every second they stay out of air, up to 14 a second. Reaching a bubble '
        + 'starts the count over.',
      effects: [
        { tag: 'resource', label: 'The tank', detail: '100 air, draining over 22 seconds. Algae (Click) makes it drain faster. Husks drain at half speed.' },
        { tag: 'summon', label: 'Air bubbles', detail: 'One every 2.6s at a random spot, up to 3 at a time, 11s each. +35% air, and the drowning starts over.' },
        { tag: 'dot', label: 'Drowning', detail: 'At 0 air: 2 damage a second, +2 more for every second out of air, capped at 14 a second.' },
      ],
      notes: ['The tank shows over the drowning fighter\'s head, and in your status tray when it is you.'],
    },
  ],

  abilities: {
    'dpt-eutrophication': {
      basics:
        'Spray 7 algae shots in a loose burst toward the cursor — they spread up to 22° either side and '
        + 'fly 375–570px. Each deals 4 damage and sticks to whoever it hits, up to 8 clumps. Every clump '
        + 'drains their air 12.5% faster (8 clumps: twice as fast). Clumps shake off one at a time, one '
        + 'for every 240px the target moves. 2.4s cooldown.',
      cast: 'Click, toward the cursor.',
      effects: [
        { tag: 'damage', label: 'Each shot', detail: '4 damage. 7 shots, inaccurate (±22°), 375–570px range.' },
        { tag: 'debuff', label: 'Algae', detail: 'Each hit sticks one clump (max 8). Each clump: +12.5% air drain.' },
        { tag: 'utility', label: 'Shaking it off', detail: 'One clump falls off for every 240px the target travels.' },
        { tag: 'utility', label: 'Availability', detail: '2.4s cooldown.' },
      ],
      notes: ['The catfish (R) holds a target longer and hurts more for every clump on them.'],
    },
    'dpt-sawtooth': {
      basics:
        'Launch a shark\'s tooth toward the cursor (600px range). Whoever it hits takes 8 damage and the '
        + 'tooth lodges in them for 2.6 seconds, grinding for 3 damage every quarter second and slowing '
        + 'them by 80% the whole time — 39 damage if it stays in. 8s cooldown.',
      cast: 'E, toward the cursor.',
      effects: [
        { tag: 'damage', label: 'Impact', detail: '8 damage.' },
        { tag: 'dot', label: 'Grinding', detail: '3 damage every 0.25s for 2.6s (31 total).' },
        { tag: 'control', label: 'Shredded', detail: '80% slower while the tooth is in them.' },
        { tag: 'utility', label: 'Availability', detail: '8s cooldown.' },
      ],
    },
    'dpt-angler': {
      basics:
        'A whirlpool opens 120px in front of you for 8 seconds: enemies in it (95px) are 40% slower '
        + 'and pulled toward the middle at 50px a second. You fish in it — stand still for 3 seconds and '
        + 'you land one of five catches at random. Moving more than 10px, or recasting, gives up the '
        + 'fishing (the whirlpool stays). With a catch in your mouth, recast R to use it toward the '
        + 'cursor. 12s cooldown, paid when you start fishing.',
      cast: 'R starts fishing; R again stops it, or uses the catch.',
      effects: [
        { tag: 'area', label: 'Whirlpool', detail: '95px, 8 seconds. 40% slow, and a 50 px/s pull to the centre.' },
        { tag: 'utility', label: 'Fishing', detail: '3 seconds standing still. Moving 10px or recasting gives up.' },
        { tag: 'damage', label: 'Catfish', detail: 'Launched forward (620px). Swallows whoever it hits: stunned for 0.9s +0.3s per algae clump on them, taking 8 +4 per clump over that time.' },
        { tag: 'summon', label: 'Jellyfish', detail: '3 jellyfish fan out and stop after 170px. They float for 12s; touching one is 10 damage and a 0.7s stun (each enemy can be stung once every 1.6s).' },
        { tag: 'movement', label: 'Lionfish', detail: 'Dash 260px toward the cursor, leaving 5 barbs for 9s. A barb poisons (4 damage a second for 4s) and slows by 45% for 2s.' },
        { tag: 'control', label: 'Icefish', detail: 'Launched forward (640px), leaving a slowing frost trail. A hit deals 12, slows by 50% for 2s and leaves a 110px frost patch. Frost slows by 40% for 4.5s.' },
        { tag: 'control', label: 'Chum', detail: '3 kraken arms wake up behind you for 12s. One at a time, an arm grabs the nearest enemy within 170px and keeps them within 60px of you for 2 seconds, then is spent.' },
      ],
    },
    'dpt-thrash': {
      basics:
        'A wall of up to 24 tentacles (about 750px) grows from your feet toward the cursor and stands for '
        + '6.5 seconds. Each tentacle hurts an enemy who touches it for 6 (once every 0.9s per wall), '
        + 'and nobody can walk through it. Recast F: after 0.45s every tentacle slams down toward the '
        + 'cursor, 5 damage each to whatever is under it, and the wall is gone. 15s cooldown.',
      cast: 'F toward the cursor; F again to slam.',
      effects: [
        { tag: 'summon', label: 'The wall', detail: 'Up to 24 tentacles, 30px apart, for 6.5s. It stops at the arena edge.' },
        { tag: 'control', label: 'Blocks bodies', detail: 'Enemies are pushed out of the tentacles.' },
        { tag: 'damage', label: 'Contact', detail: '6 damage, at most once every 0.9s per wall.' },
        { tag: 'damage', label: 'Slam', detail: '0.45s wind-up, then every tentacle comes down 84px toward the cursor: 5 damage each. Several can hit the same enemy.' },
        { tag: 'utility', label: 'Availability', detail: '15s cooldown. A new wall replaces your old one.' },
      ],
    },
    'dpt-kraken': {
      basics:
        'For 8 seconds a kraken looms over the top of the arena with its arms round the left, top and '
        + 'right walls. Its giant eye turns green and red in a fixed rhythm (green 1.3s, red 1.5s, green '
        + '1s, red 1.7s, green 0.8s, red 1.7s) and lights the arena its colour. Green is safe. 0.45s '
        + 'after it turns red, any enemy who moves is struck by an arm from the nearest wall for 20 '
        + 'damage (once a second at most).',
      cast: 'Q. Ultimate.',
      effects: [
        { tag: 'area', label: 'The eye', detail: 'Green and red in turn for 8 seconds. The pupil narrows to a slit in the 0.45s warning before red strikes.' },
        { tag: 'damage', label: 'Red light', detail: 'Moving under an armed red eye: 20 damage from the nearest wall, at most once a second.' },
        { tag: 'utility', label: 'Availability', detail: 'Ultimate: paid in charge, like every ultimate.' },
      ],
      notes: ['Bots try to stop when the eye goes red; easier bots react late or not at all.'],
    },
  },
};

export default depths;
