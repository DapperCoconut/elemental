import { ElementCodex } from '../AbilityCodex';

/**
 * Ice — cold as bookkeeping, and a climber's kit. Nothing in it hits hard on its own; everything
 * in it makes the next thing hit harder.
 *
 * Verified against `src/elements/ice.ts`, `kits/IceKit.ts`, the ice block of `data/Upgrades.ts`,
 * the Rink and Snow perks, and `data/Mastery.ts`. Numbers here are the ones the kit applies.
 */
const ice: ElementCodex = {
  identity:
    'Cryomancy run as a ledger, with a rope and a rifle. An Ice Spike does eight damage and that is '
    + 'the point — the shot is not the payload, the frost it leaves is. Crackshot turns health '
    + 'brittle, Piton turns a frosted body into a springboard and a wall into a sniper\'s perch, and '
    + 'Frozen Solid carves the enemy into a statue whose first hit is worth three. Frost Blast cashes '
    + 'all of it at once.',

  passives: [
    {
      emoji: '❄️',
      name: 'Frost Stacks',
      basics:
        'Ice\'s whole economy. Up to 5 stacks (8 on a rimed target), each running its own 8-second '
        + 'timer. 3 stacks make all damage taken ×1.20, 4 ×1.30, 5 ×1.45, 6 ×1.60, 7 ×1.75 and 8 ×1.90 '
        + '— from every source in the game. Each stack also slows by 10%, counting at most five. Stacks '
        + 'come from Ice Spike hits, icy trails (1 every 1.2s), a sculpture (1 a second) and Frostmetal '
        + 'pitons. A frozen or deeply frozen target\'s timers are held still.',
      effects: [
        { tag: 'debuff', label: 'The cap', detail: '5 stacks, or 8 while rimed. Each lasts 8s on its own timer and falls off independently.' },
        { tag: 'debuff', label: 'Vulnerability curve', detail: 'Nothing at 1–2 stacks. ×1.20 at 3, ×1.30 at 4, ×1.45 at 5, ×1.60 at 6, ×1.75 at 7, ×1.90 at 8 — on every source of damage.' },
        { tag: 'control', label: 'Slow', detail: '10% slower per stack, counting at most 5 stacks (50%).' },
        { tag: 'utility', label: 'Frozen holds the clock', detail: 'While a target is frozen (a sculpture) or deeply frozen (Frostmetal Tips) their stack timers are held, so they lose no frost.' },
      ],
      notes: [
        'The curve runs on you as well. Ice mirrors are a race to see whose ❄️ count is higher when the beams come out.',
        'A Curling Bomb makes every stack after it last 10s instead of 8.',
      ],
    },
    {
      emoji: '🌨️',
      name: 'Rime',
      basics:
        'The ice rifle\'s mark: a snowflake over their head for 6 seconds. Every ice shot that hits a '
        + 'rimed target lays an extra frost stack on top of its own, and their cap rises from 5 to 8. '
        + 'Past 5 the extra comes at half rate — two rimed hits for each further stack.',
      effects: [
        { tag: 'debuff', label: 'Extra stack', detail: 'Each ice shot on a rimed target lays 1 extra frost stack, so 2 per hit below 5 stacks.' },
        { tag: 'debuff', label: 'Higher cap', detail: 'Rimed targets can carry up to 8 stacks. From 5 to 8 it takes 2 rimed hits per stack.' },
        { tag: 'debuff', label: 'Deep frost', detail: 'Each stack past 5 makes Crackshot crack 30% more of their health (+30/60/90% at 6/7/8) and makes them slide: their steering takes hold slower and slower the deeper the frost.' },
        { tag: 'utility', label: 'Duration', detail: 'Rifle shots apply it for 6s, refreshed on every rifle hit.' },
      ],
    },
    {
      emoji: '🧊',
      name: 'Brittle Health',
      basics:
        'Health frozen in place. It is not health: it cannot be hurt and does nothing, and 30 seconds '
        + 'after it formed it turns into real health. Frost Blast shatters every bit of it on whoever '
        + 'it hits, and then it is simply gone. It shows as a pale cracked pane after the health bar. '
        + 'Crackshot makes it out of the enemy\'s health; Brittle Shatter (E+) makes it out of their heals.',
      effects: [
        { tag: 'utility', label: 'Pending', detail: 'Each chunk becomes real health 30s after it formed. Until then it cannot be damaged and does nothing.' },
        { tag: 'damage', label: 'Shattered', detail: 'A Frost Blast that hits destroys 100% of the chunks on the target, permanently.' },
      ],
    },
  ],

  abilities: {
    'ice-spike': {
      basics:
        '8 damage plus 1 frost stack (2 on a rimed target). The shard is not consumed on contact, so it '
        + 'keeps travelling and can chain through a line of enemies for a stack each. 520 px/s on a 0.6s '
        + 'cooldown. Hanging off a piton it becomes the ice rifle: 14 damage at 780 px/s, and every hit rimes.',
      cast: 'Click, aimed at the cursor. On a piton it fires from the rifle instead.',
      effects: [
        { tag: 'damage', label: 'Impact', detail: '8 damage, or 14 from the ice rifle while mounted.' },
        { tag: 'debuff', label: 'Frost on hit', detail: '1 frost stack per hit, +1 on a rimed target (half a stack past 5).' },
        { tag: 'debuff', label: 'Rifle rime', detail: 'Ice rifle hits rime the target for 6s.' },
        { tag: 'utility', label: 'Piercing', detail: 'The shard keeps travelling through enemies, one stack each. 520 px/s (rifle 780), 0.6s cooldown.' },
      ],
      upgrade: {
        basics:
          'Click becomes a held spray after the first spike: a 150px cone at about a 37° half-angle, 2 '
          + 'damage every 200ms. It never adds a stack; it resets every stack already on a target back to '
          + 'a full 8 seconds. Not while mounted — on a piton the click is always the rifle.',
        effects: [
          { tag: 'damage', label: 'Spray tick', detail: '2 damage per tick, one tick every 200ms while held — 10 damage a second.', requiresUpgrade: 'click' },
          { tag: 'area', label: 'The cone', detail: '150px range and a ~37° half-angle from the cursor line.', requiresUpgrade: 'click' },
          { tag: 'debuff', label: 'Refresh, not apply', detail: 'Every stack already on a target has its expiry reset to a full 8s. It never adds one.', requiresUpgrade: 'click' },
        ],
      },
      notes: [
        'The spray also lights and steers a Curling Bomb.',
      ],
    },

    'frost-blast': {
      basics:
        'A hitscan beam 1200px along your aim, catching anything within 32px of the line. It deals 7.5 '
        + 'damage per frost stack on each target — 38 at five, 60 at eight — strips every stack, and '
        + 'shatters all of their brittle health. Blasted targets cannot take new frost for 3 seconds. '
        + '8s cooldown; it will not cast unless someone carries stacks or brittle health.',
      cast: 'E, along the aim line. Hitscan and instant.',
      effects: [
        { tag: 'damage', label: 'Per stack', detail: '7.5 damage for every frost stack on the target, rounded — 38 at five, 60 at eight.' },
        { tag: 'damage', label: 'Brittle shatter', detail: 'Destroys 100% of the brittle health on everyone it hits, for good.' },
        { tag: 'area', label: 'The beam', detail: '1200px along the aim, 32px either side of the line.' },
        { tag: 'cost', label: 'Frost immunity', detail: 'A blasted target cannot take a new frost stack for 3s.' },
        { tag: 'utility', label: 'Availability', detail: '8s cooldown.' },
      ],
      upgrade: {
        basics:
          'Brittle Shatter: every heal an enemy receives is parked as brittle health for 30 seconds '
          + 'before it lands. Their regeneration, lifesteal and potions all wait — and every Frost Blast '
          + 'in the meantime smashes whatever is waiting.',
        effects: [
          { tag: 'debuff', label: 'Frozen heals', detail: 'Enemy heals become brittle health for 30s, then heal them for real.', requiresUpgrade: 'e' },
          { tag: 'damage', label: 'Denial', detail: 'Frost Blast destroys all of it at once, so a heal that never lands is a heal of 0.', requiresUpgrade: 'e' },
        ],
      },
      notes: [
        'Landing this on a target at 5 or more stacks is one of the four Ice Mastery requirements (100 hits).',
      ],
    },

    crackshot: {
      basics:
        'A toggle that turns your shots black ice. On top of their normal damage, each hit cracks some '
        + 'of the target\'s health into brittle health: 4 on the first hit, 3 more for every further '
        + 'hit in a row, up to 22. A shot that ends without hitting anything resets the streak, and every '
        + 'crack you made heals straight back. Brittle health never takes their last point of health.',
      cast: 'R to toggle on, R again to toggle off. 0.4s between flips.',
      effects: [
        { tag: 'damage', label: 'Cracks', detail: '4 brittle on the first hit, +3 per hit in a row (4, 7, 10…), capped at 22 a hit.' },
        { tag: 'cost', label: 'A miss', detail: 'Any Crackshot shot that ends without hitting resets the streak and heals every crack back at once.' },
        { tag: 'utility', label: 'Cash-in', detail: 'Frost Blast shatters the cracks for good; left alone, they heal back after 30s.' },
        { tag: 'utility', label: 'Rifle too', detail: 'Ice rifle shots crack as well, and Curling Bombs set down under it are black ice.' },
      ],
      upgrade: {
        basics:
          'Arctic Survival: whenever a Frost Blast shatters brittle health, 20% of what broke comes back '
          + 'to you as brittle health of your own, which heals you 30 seconds later.',
        effects: [
          { tag: 'heal', label: 'Salvage', detail: '20% of the brittle health your Frost Blast breaks becomes your own brittle health, healing you after 30s.', requiresUpgrade: 'r' },
        ],
      },
      notes: [
        'Cracking 400 health is one of the four Ice Mastery requirements.',
      ],
    },

    piton: {
      basics:
        'Launch a piton at 760 px/s. Into an enemy: 10 damage, and for 8 seconds they take ×1.10 damage '
        + 'from everything plus ×0.04 per frost stack on them. Touch them to kick off — you spring away, '
        + 'ripping it out for 8 + 4 per stack damage. Into a wall it stands 12 seconds; walk into it to '
        + 'mount: levitating, 33% dodge, no walking, and Ice Spike becomes the ice rifle. Up to 6 seconds; '
        + 'Space drops you and the piton comes out with you. Up to 3 out at once; 5s cooldown.',
      cast: 'F, toward the cursor. Walk into an impaled enemy to kick off, into a wall piton to mount; Space to drop.',
      effects: [
        { tag: 'damage', label: 'Impale', detail: '10 damage on hit; the piton stays in them for 8s.' },
        { tag: 'debuff', label: 'Impaled', detail: 'Damage taken ×(1.10 + 0.04 per frost stack) from every source while it is in — ×1.30 at 5 stacks, ×1.42 at 8.' },
        { tag: 'movement', label: 'Kick off', detail: 'Touching them rips it out: 8 + 4 per frost stack damage, and you spring away at 380 + 55 per stack px/s.' },
        { tag: 'buff', label: 'Mounted', detail: 'On a wall piton for up to 6s: levitating (floor hazards cannot touch you), 33% chance to dodge any hit, and you cannot walk.' },
        { tag: 'damage', label: 'Ice rifle', detail: 'Mounted, Ice Spike fires 14-damage icicles at 780 px/s that rime what they hit.' },
        { tag: 'utility', label: 'Availability', detail: '5s cooldown, up to 3 pitons out. Wall pitons stand 12s.' },
      ],
      upgrade: {
        basics:
          'Frostmetal Tips: the pitons get blue-hot points. One in an enemy lays a frost stack every 3 '
          + 'seconds. One in a wall grows an ice sheet round itself — 22px out to 92px over its life, twice '
          + 'as fast while you hang from it — that slows and frosts like any icy trail. A kick-off leaves '
          + 'them deeply frozen for 6 seconds: their stacks stop fading and Frost Blast leaves one behind.',
        effects: [
          { tag: 'debuff', label: 'Freezing blade', detail: '1 frost stack every 3s on whoever the piton is in.', requiresUpgrade: 'f' },
          { tag: 'summon', label: 'Ice sheet', detail: 'A wall piton freezes the floor round it, growing from 22px to 92px, twice as fast while mounted.', requiresUpgrade: 'f' },
          { tag: 'debuff', label: 'Deeply frozen', detail: 'Kicking off leaves them deeply frozen for 6s: stacks do not fade, and Frost Blast leaves 1 stack behind.', requiresUpgrade: 'f' },
        ],
      },
      notes: [
        '40 kick-offs is one of the four Ice Mastery requirements.',
        'With the mastery, a piton fired into your own Curling Bomb sticks there — see Curling Bomb.',
      ],
    },

    'frozen-solid': {
      basics:
        'A 45° cone out to the arena borders. Anyone caught is carved into an ice sculpture for up to 5 '
        + 'seconds: frozen in place, gaining a frost stack every second. The first real hit shatters it '
        + 'and is multiplied — ×3 up to one second in, easing to ×1.5 by four seconds — so the statue '
        + 'visibly melts toward a worse deal. 12s cooldown.',
      cast: 'Q, toward the cursor.',
      effects: [
        { tag: 'control', label: 'Sculpture', detail: 'Frozen for up to 5s. Their frost timers are held the whole time.' },
        { tag: 'debuff', label: 'Gathering frost', detail: '1 frost stack per second while the statue stands.' },
        { tag: 'damage', label: 'Shatter', detail: 'The first hit breaks it and is multiplied ×3 within 1s of the cast, falling evenly to ×1.5 at 4s.' },
        { tag: 'area', label: 'The cone', detail: '±22.5° off the aim, to the arena borders.' },
        { tag: 'utility', label: 'Availability', detail: '12s ultimate.' },
      ],
      upgrade: {
        basics:
          'Melt Collection: shattering a sculpture gives you +25% damage, move speed and attack speed '
          + '(Ice Spike comes back 0.2s sooner) for 1.5 seconds per frost stack it held. A five-stack '
          + 'shatter also has you leaving ice trails as you walk; they last 10 seconds, and a Curling Bomb '
          + 'on them barely slows at all.',
        effects: [
          { tag: 'buff', label: 'The haul', detail: '+25% damage, speed and attack speed for 1.5s per frost stack the statue had (7.5s at 5).', requiresUpgrade: 'q' },
          { tag: 'summon', label: 'Meltwater trail', detail: 'From a 5+ stack shatter: you leave 10s ice trails as you move, for the rest of the buff.', requiresUpgrade: 'q' },
          { tag: 'movement', label: 'Fast lane', detail: 'A Curling Bomb on those trails keeps nearly all its speed (drag 0.12 instead of 0.9).', requiresUpgrade: 'q' },
        ],
      },
      notes: [
        'Frost Blast is the natural shatter: its per-stack damage is multiplied too.',
      ],
    },
  },

  perks: {
    rink: {
      basics:
        'Frozen Solid tiles its cone with ice as well as freezing: 32 plates — 8 distance bands at 4 '
        + 'angles — out to the full 1200px reach, standing 8 seconds and freezing outward from you rather '
        + 'than appearing at once. Rink plates damp velocity by only 1.5% a frame instead of stopping '
        + 'anyone, so both fighters slide on their own momentum. You get ×1.25 move speed on any of your '
        + 'ice and a further ×1.25 for the 2 seconds after throwing a Piton — the two multiply to ×1.56.',
      cast: 'Nothing to press. Frozen Solid tiles its cone with rink plates on top of its normal freeze.',
      effects: [
        { tag: 'summon', label: 'The rink', detail: 'Frozen Solid lays 32 plates through its cone — 8 distance bands at 4 angles each, out to the full 1200px reach — for 8s. They freeze outward from you rather than appearing at once.' },
        { tag: 'control', label: 'Slippery for both', detail: 'Anybody standing on a rink plate has their velocity damped by only 1.5% a frame instead of stopping, so both fighters slide across their own momentum.' },
        { tag: 'buff', label: 'Home ice', detail: '×1.25 move speed while you are standing on any of your ice.' },
        { tag: 'buff', label: 'Fresh off the rope', detail: 'A further ×1.25 for the 2s after throwing a Piton — the two multiply, so a throw made on your own rink is ×1.56.' },
      ],
      notes: [
        'The rink plates are ordinary icy trails, so they also slow enemies 20% and apply frost every 1.2s. The perk is added on top of Frozen Solid, not instead of it.',
      ],
    },
    snow: {
      basics:
        'Q stops freezing anything at all and plants a turret instead. It stands 30 seconds with a '
        + '460px range, tracking its mark and easing its barrel round, eats your Ice Spikes passing '
        + 'within 30px as ammunition up to 5 rounds, and fires one snowball every 5s for 15 damage at 460 '
        + 'px/s, each applying 1 frost stack and a 50% slow for 3 seconds. The sculpture, its shatter '
        + 'bonus and Melt Collection are all gone with it.',
      cast: 'Q plants a turret at the cursor. Frozen Solid no longer freezes anything at all.',
      effects: [
        { tag: 'summon', label: 'The turret', detail: 'Stands 30s with a 460px engagement range and an ammo counter over its head. It tracks its mark and eases its barrel around rather than snapping.' },
        { tag: 'resource', label: 'Loading it', detail: 'Ice Spikes passing within 30px of the turret are eaten as ammunition, up to 5 rounds held.' },
        { tag: 'damage', label: 'Its shot', detail: 'One snowball every 5s for 15 damage at 460 px/s, connecting within 24px of a body.' },
        { tag: 'debuff', label: 'Snowball payload', detail: 'Each hit applies 1 frost stack and a 50% slow for 3s.' },
        { tag: 'cost', label: 'No sculpture at all', detail: 'The 5s statue, its ×3 shatter and Melt Collection are all gone — Q has no crowd control while this perk is equipped.' },
      ],
    },
  },

  mastery: {
    'viral-frost': {
      basics:
        'Frost becomes contagious: an enemy carrying frost passes 1 stack to every other enemy within '
        + '110px, each catching at most one every 2 seconds. It respects the frost immunity Frost Blast leaves.',
      effects: [
        { tag: 'debuff', label: 'Proximity spread', detail: 'A frosted enemy gives 1 stack to every other enemy within 110px.' },
        { tag: 'utility', label: 'Catch rate', detail: 'Each enemy can only catch a spread stack once every 2s.' },
      ],
      notes: [
        'Passive — no bind and no key. In a one-on-one match it never fires; it is an Invasion and world-boss enhancement.',
      ],
    },
    'curling-bomb': {
      basics:
        'A bindable 15px bomb set down 62px in front of you. It is inert until one of your own shots '
        + 'strikes it: that lights a 1.5s wick and launches it the way the shot was going — 330 px/s for '
        + 'an 8-damage spike, faster for harder shots (about 580 for the rifle) — bouncing off the walls. '
        + 'Later shots steer it. The blast deals 35 damage inside 110px, lands 2 frost stacks, and makes '
        + 'every stack they take for the rest of the match last 10s. A Piton fired into it sticks: walk '
        + 'into it to climb on and ride it, and every shot you fire from on top launches you with it. '
        + 'Unlit, it melts after 20 seconds. 20s cooldown.',
      cast: 'Bindable to R, F or Q. Sets the bomb down in front of you; shoot it to light and launch it.',
      effects: [
        { tag: 'summon', label: 'The bomb', detail: 'A 15px bomb set down 62px ahead of you. It bounces off the walls and, unlit, melts after 20s.' },
        { tag: 'movement', label: 'Launching it', detail: 'A shot launches it at 330 px/s × (shot damage ÷ 8), between ×0.8 and ×2.2.' },
        { tag: 'damage', label: 'The blast', detail: '1.5s after it is lit: 35 damage to everyone within 110px.' },
        { tag: 'debuff', label: 'Frost payload', detail: '2 frost stacks on everyone in the blast.' },
        { tag: 'debuff', label: 'Slow thaw', detail: 'Every stack they carried gets 2 more seconds, and every later one lasts 10s instead of 8.' },
        { tag: 'movement', label: 'Ride it', detail: 'Piton the bomb and walk into it to mount (up to 6s). Your shots start inside it, so each one launches you along its line.' },
        { tag: 'utility', label: 'Availability', detail: '20s cooldown, one bomb at a time.' },
      ],
      notes: [
        'Ride it into them: the blast never hurts its own rider.',
      ],
    },
  },
};

export default ice;
