import { ElementCodex } from '../AbilityCodex';

/**
 * Light — a racing game wearing a fighting game's clothes.
 *
 * Verified against `src/elements/light.ts`, `kits/LightKit.ts`, the light block of
 * `data/Upgrades.ts`, the Flicker perk in `data/Perks.ts` and Light Mastery in
 * `data/Mastery.ts`. Numbers here are the ones the kit actually applies.
 */
const light: ElementCodex = {
  identity:
    'Hold the mouse and you stop being a fighter and become a car: half size, permanently moving, '
    + 'steering with the cursor, gaining speed on the straights and losing it in the corners. All '
    + 'the damage is in the lance out front, and the lance is worth six at a crawl and a hundred and '
    + 'six flat out. Every hit costs you speed, and every other key wins it back: a free corner, ramps '
    + 'into the air, tricks, and photons that chase you home. The ultimate spends the lot.',

  passives: [
    {
      emoji: '🏎️',
      name: 'The Acceleration Meter',
      basics:
        'Light is driven, not walked, and this is the throttle. Holding your heading within about 23° '
        + 'of where the cursor asks builds +175 px/s² to a top speed of 620 — 1240 with Redline. '
        + 'Cornering costs −3600 px/s² scaled by how sharp the turn is, floored at a 160 px/s coast, so a '
        + 'full reversal empties the meter almost instantly. Steering itself tightens as you go: 2.6π '
        + 'rad/s at a standstill down to 1.1π at top speed. The meter is also your damage: the lance '
        + 'deals 6 + 100 × ratio², so half a bar is 31 and a full one 106, and each hit takes 40% of the '
        + 'speed you had. Blink, ramps and tricks floor your speed at 207 px/s for a moment, and air time, '
        + 'tricks and photons add to it outright.',
      effects: [
        { tag: 'buff', label: 'Straightaway', detail: '+175 px/s² of speed while your heading is within 0.4 radians (about 23°) of where the cursor is asking you to go. Top speed 620 px/s, or 1240 with the Click+ Redline upgrade.' },
        { tag: 'cost', label: 'Cornering', detail: '−3600 px/s² scaled by how sharp the turn is, floored at a 160 px/s coast. A full 180° reversal empties the meter almost instantly.' },
        { tag: 'utility', label: 'Steering', detail: 'Turn rate falls from 2.6π rad/s at a standstill to 1.1π rad/s at top speed — the faster you go, the wider you have to take the line.' },
        { tag: 'damage', label: 'What it is worth', detail: 'The lance deals 6 + 100 × ratio², so half a meter is 31 damage and a full one is 106. The blast you land with grows with it too, from 15 to 60.' },
        { tag: 'cost', label: 'Hitting somebody', detail: '−40% of your speed for each lance hit, less 10 points for each stack of phase on them.' },
        { tag: 'buff', label: 'Boosts', detail: 'Blink, ramps and tricks hold your speed at a floor of 207 px/s for up to 1.5s. Tricks (+80), photons (+45) and air time (420 px/s²) add to it.' },
      ],
      notes: [
        'The meter only runs while Click is held. Letting go stands you back up at full size and freezes the number where it was.',
        'The Aurora divine perk feeds the meter directly: every wound you take adds 70 speed plus 4 per point of damage, straight onto the car.',
      ],
    },
  ],

  abilities: {
    'light-lance': {
      basics:
        'A click launches a blast of sun energy: 6 damage, and one stack of phase, up to 3, for 15 seconds. Every new hit refreshes all of them. Ramming a phased foe costs you less speed, and each stack gives their shots a 20% chance to come out phased, which pass straight through you while you move at 310 px/s or more. Keep holding and you drive: half size, never still, with a lance 34px ahead that deals 6 + 100 × (speed ratio)² to anything within 30px of its tip.',
      cast: 'Click to throw a blast (0.4s cooldown). Hold past 0.12s to enter car mode; release to stand back up.',
      effects: [
        { tag: 'damage', label: 'Sun blast', detail: '6 damage at 680 px/s, trailing sunlight. 0.4s cooldown.' },
        { tag: 'debuff', label: 'Phase', detail: '1 stack a hit, up to 3. All stacks last 15s from the newest hit.' },
        { tag: 'shield', label: 'Phased shots', detail: '20% a stack, so up to 60%, for each shot they fire to come out phased. It passes through you while you are moving at 310 px/s or faster, and hits as normal if you are slower.' },
        { tag: 'movement', label: 'Car mode', detail: 'Drawn at 0.5 scale with a constant velocity along your heading. The floor of the meter is a 160 px/s coast.' },
        { tag: 'damage', label: 'Lance contact', detail: '6 + 100 × (speed ratio)² within 30px of the tip: 6 at a crawl, 106 at a full meter. 0.25s between hits on the same target.' },
        { tag: 'cost', label: 'Impact', detail: 'Each lance hit costs you 40% of your speed, or 30, 20 and 10% against 1, 2 and 3 stacks of phase.' },
      ],
      upgrade: {
        basics:
          'Top speed doubles from 620 to 1240 px/s, and the lance reads its ratio against the new ceiling, so the top of the meter is still 106. Above 75% of the doubled bar the screen edges tint red, and touching a wall in that zone deals 50 to you and drops your speed to 0.',
        effects: [
          { tag: 'buff', label: 'Doubled ceiling', detail: 'Top speed goes from 620 to 1240 px/s. A full meter is still 106 on the lance, but landing blasts keep growing up to 930 px/s.', requiresUpgrade: 'click' },
          { tag: 'cost', label: 'Wall crash', detail: 'Touching a wall above 75% of the meter deals 50 damage to you and drops your speed to 0.', requiresUpgrade: 'click' },
        ],
      },
      notes: [
        'Blast first, ram second: three stacks turn a 40% speed loss into 10%.',
        'While Killer Kebab riders are on the lance the wall crash is skipped: they take the impact instead of you.',
      ],
    },
    blink: {
      basics:
        'You stop dead for 1 second with your speed kept, facing the cursor the whole time, then shoot off the way you are facing. The one hard corner the meter does not charge you for. Two charges, each refilling 5 seconds after it is spent.',
      cast: 'E. Spends one charge; charges refill independently.',
      effects: [
        { tag: 'movement', label: 'Free corner', detail: 'Any turn at all, with 0 speed lost.' },
        { tag: 'cost', label: 'Held still', detail: '1s rooted, on the spot, before you go.' },
        { tag: 'buff', label: 'Blink boost', detail: '0.6s on release with your speed floored at 207 px/s, so it also gets you out of a stall.' },
        { tag: 'resource', label: 'Charges', detail: '2 held, each refilling 5s after it was spent.' },
      ],
      upgrade: {
        basics:
          'Keep holding E past the first second and steam builds for up to 1.5 seconds more, reddening as it goes. Let go to launch with a boost of 0.4 to 1.6 seconds and up to 80 px/s of extra speed.',
        effects: [
          { tag: 'buff', label: 'Steam launch', detail: 'A speed floor of 207 px/s for 0.4s to 1.6s, plus up to 80 px/s added outright, both scaling with the hold.', requiresUpgrade: 'e' },
          { tag: 'cost', label: 'Rooted while held', detail: 'You stay still for as long as E is down, and for 1s at the least.', requiresUpgrade: 'e' },
        ],
      },
      notes: [
        'An opponent can read how big the launch will be from the colour of the steam.',
      ],
    },
    'prism-ramp': {
      basics:
        'Plants a permanent ramp ahead of you. Driving over your own throws you into the air for 0.9 to 1.4 seconds, longer the faster you were going. Up there floor hazards and melee swings pass under you, you gain speed 2.4 times as fast, and no turn costs you anything, but the lance cannot reach anyone. You come down with a blast of light worth 15 + 45 × your speed out of 620.',
      cast: 'R, planted 74px ahead along your heading (or toward the cursor, if you are not driving).',
      effects: [
        { tag: 'summon', label: 'The ramp', detail: 'Permanent, with a 46px trigger. Five may exist at once; a sixth removes the oldest. 8s cooldown.' },
        { tag: 'movement', label: 'Air time', detail: '0.9s, up to 1.4s at 620 px/s. Speed builds at 420 px/s² instead of 175, in any direction, and turning is free.' },
        { tag: 'shield', label: 'Over the top', detail: 'Floor hazards and melee swings miss you for the whole jump. Shots and blasts still land.' },
        { tag: 'cost', label: 'No lance', detail: '0 lance damage in the air: you sail over them.' },
        { tag: 'damage', label: 'Landing blast', detail: '15 at a standstill, 60 at 620 px/s, up to 82 with Redline, within 80px to 147px. The ring on the floor is its true size.' },
      ],
      upgrade: {
        basics:
          'You shed a solar bomb every half second you are up, the first after 0.2 seconds: 18 damage each within 72px. And R in the air slams you straight down where you are, blast and all, with your momentum kept.',
        effects: [
          { tag: 'damage', label: 'Solar bombs', detail: '18 damage within 72px, 0.42s after each is dropped. 2 to 3 a jump.', requiresUpgrade: 'r' },
          { tag: 'movement', label: 'Slam', detail: 'R in the air lands you at once with 0 speed lost, and sets off the landing blast. It ignores the ramp\'s cooldown.', requiresUpgrade: 'r' },
        ],
      },
      notes: [
        'Only the owner can use a ramp, and only while driving.',
        'Riding ramps is the mastery\'s Stunt Course (150), and landing the blast on foes is Hard Landing (50).',
      ],
    },
    'light-trick': {
      basics:
        'A trick needs a stage: the air off a ramp, once a jump, or a foe within 70px. Either way it adds 80 px/s and summons 3 photons. It deals no damage itself. The photons chase you at 300 px/s, hitting any foe they pass through for 6 without disappearing, and give you 45 px/s each when they catch you.',
      cast: 'F. Works in or out of car mode.',
      effects: [
        { tag: 'buff', label: 'Style points', detail: '+80 px/s, and 1.2s with your speed floored at 207 px/s.' },
        { tag: 'summon', label: 'Photons', detail: '3 a trick, up to 12 at once, for 15s each. They chase at 300 px/s after 0.7s.' },
        { tag: 'summon', label: 'Splitting', detail: 'A photon that passes over one of your ramps becomes 2, still up to 12 at once. Neither can split again for 2s.' },
        { tag: 'damage', label: 'Photon hits', detail: '6 damage, no more than once every 0.45s per photon on the same foe.' },
        { tag: 'resource', label: 'Catching up', detail: '+45 px/s for each one that reaches you.' },
        { tag: 'utility', label: 'Availability', detail: '1s cooldown. A trick with no jump and nobody near does nothing.' },
      ],
      upgrade: {
        basics:
          'After a first trick off a ramp, press F again in the last 0.24 seconds before you touch down, or up to 0.14 seconds after. The landing blast deals 1.8 times the damage over 1.5 times the radius, 3 orange photons join you, and you gain 200 px/s. You get one try a jump.',
        effects: [
          { tag: 'damage', label: 'Bigger blast', detail: '×1.8 damage and ×1.5 radius on the landing blast.', requiresUpgrade: 'f' },
          { tag: 'summon', label: 'Orange photons', detail: '3 of them: 470 px/s, 12 damage a hit, +70 px/s when they catch you.', requiresUpgrade: 'f' },
          { tag: 'buff', label: 'Launch', detail: '+200 px/s on the spot.', requiresUpgrade: 'f' },
          { tag: 'cost', label: 'Too early', detail: '1 try a jump: press before the last 0.24s and the chance is gone.', requiresUpgrade: 'f' },
        ],
      },
      notes: [
        'The white ring closing on the floor under you is the timing: press as it shuts.',
        'Go slowly and the photons come home; go fast and they stay out, working.',
      ],
    },
    'light-supernova': {
      basics:
        'Spends all of your speed to bounce around the arena at 1500 px/s, corner to corner. 620 px/s buys 6 seconds of it, and Redline up to 9. Everything you pass over takes 6. It leaves you at a standstill.',
      cast: 'Q, sent off toward the cursor. Q again stops it. Ult charge, 30s-equivalent cost.',
      effects: [
        { tag: 'resource', label: 'Speed into time', detail: '6s at 620 px/s, scaling linearly, capped at 9s. Under 40 px/s the press is refused and no charge is spent.' },
        { tag: 'movement', label: 'Bouncing', detail: '1500 px/s off every wall. You do not steer it.' },
        { tag: 'damage', label: 'Strikes', detail: '6 damage to anything within 44px of your path, once a pass.' },
        { tag: 'cost', label: 'Broken by control', detail: 'A stun or freeze ends it early at 0 speed, unless Unstoppable (mastery) is on.' },
      ],
      upgrade: {
        basics:
          'Every third dash leaves a rail of light from wall to wall for 14 seconds. Driving on one adds 240 px/s every second. Stay on for 1.4 seconds and it takes you: you shoot to its end at 1500 px/s and slam the wall for 40 within 110px, keep all your speed, and get a second to aim before you go.',
        effects: [
          { tag: 'summon', label: 'Light rail', detail: '1 for every 3 dashes, 52px wide, for 14s. Up to 6 at once.', requiresUpgrade: 'q' },
          { tag: 'buff', label: 'On the rail', detail: '+240 px/s every second, turning or not.', requiresUpgrade: 'q' },
          { tag: 'damage', label: 'Rail slam', detail: '40 damage within 110px of the end of the rail, with 0 speed lost.', requiresUpgrade: 'q' },
          { tag: 'cost', label: 'Redlining', detail: 'Slam above 75% of a Redline meter and it is still a wall crash: 50 to you, and your speed is gone.', requiresUpgrade: 'q' },
        ],
      },
      notes: [
        'Moving that fast, you are always quick enough for phased shots to pass through you.',
        'Killing somebody with a strike is the mastery\'s Hit and Run (5).',
      ],
    },
  },

  perks: {
    flicker: {
      basics:
        'Rides on Blink, including the E+ Steam Charge press. Three charges instead of two, each '
        + 'refilling in 3 seconds instead of 5 — twice the throughput — and every blink leaves an '
        + 'afterimage that flares 0.4 seconds later for 12 damage inside 62px, centred on the spot you '
        + 'left rather than the one you arrived at. The outline tightens and brightens across the whole '
        + 'delay, so it is a mine that announces itself.',
      cast: 'No key of its own — it rides on Blink, including the E+ Steam Charge press.',
      effects: [
        { tag: 'resource', label: 'Deeper magazine', detail: '3 Blink charges instead of 2, each refilling in 3s instead of 5s — twice the throughput.' },
        { tag: 'damage', label: 'Afterimage flare', detail: '12 damage inside 62px, 0.4s after the blink, centred on the spot you left rather than the one you arrived at.' },
        { tag: 'utility', label: 'Telegraphed', detail: 'The outline visibly tightens and brightens across the whole 0.4s, so it is a mine that announces itself.' },
      ],
      notes: [
        'The flare fires at the departure point, which means blinking *away* from somebody is what puts the damage on them.',
        'The perk\'s ingredients are acid, fate and light.',
      ],
    },
  },

  mastery: {
    unstoppable: {
      basics:
        'Two always-on changes, in and out of car mode. Cornering costs 1260 px/s² instead of 3600 — '
        + '35% of the usual, so hard turns bleed off less than half as much speed — and every stun, '
        + 'freeze, root and slow applied to you is ignored outright, with your speed multiplier never '
        + 'allowed below 1.',
      effects: [
        { tag: 'buff', label: 'Cornering', detail: 'The turn brake drops from 3600 to 1260 px/s² — 35% of the usual cost, so hard turns bleed off less than half as much speed.' },
        { tag: 'shield', label: 'Immovable', detail: 'Every stun, freeze, root and slow applied to you is ignored outright, and your speed multiplier is never allowed below 1.' },
        { tag: 'utility', label: 'Always on', detail: 'No key, no cooldown, no cost. It applies in and out of car mode.' },
      ],
      notes: [
        'This is the passive half of Light Mastery — it needs no bind and no key.',
        'It also keeps a Supernova going through a stun or a freeze.',
      ],
    },
    'killer-kebab': {
      basics:
        'A bindable 5-second window in which a lance contact impales instead of damaging: the lance '
        + 'sits 44px out rather than 34 and wears a gold collar. Up to 3 riders at once are pinned at '
        + '46px, 76px and 106px along your heading, position-locked to the shaft and disarmed '
        + 'continuously while they are on it, and they drag: 240 px/s of speed lost every second for the '
        + 'first and 60 more for each one after. Ramming any wall tears every rider off for 25 + 130 × '
        + '(speed ratio)² each — 25 at a crawl, 155 at a full meter — plus 180 of knockback, and you take '
        + 'no wall damage at all while anybody is on the lance, including the Redline crash, though the '
        + 'slam still zeroes your speed. A rider that survives 12 seconds without a wall slides off '
        + 'unharmed. 20s cooldown.',
      cast:
        'SHIFT. Instant; it '
        + 'enhances the lance rather than firing anything.',
      effects: [
        { tag: 'buff', label: 'The window', detail: '5 seconds during which a lance contact impales instead of dealing damage. The lance sits 44px out rather than 34 and wears a gold collar.' },
        { tag: 'control', label: 'Riders', detail: 'Up to 3 at once, pinned at 46px, 76px and 106px along your heading. They are position-locked to the shaft and disarmed continuously for as long as they are on it.' },
        { tag: 'damage', label: 'Wall slam', detail: 'Ramming any wall tears every rider off for 25 + 130 × (speed ratio)² damage each — 25 at a crawl, 155 at a full meter — plus 180 of knockback away from you.' },
        { tag: 'shield', label: 'They take the impact', detail: 'You take no wall damage at all while anything is on the lance, including the Click+ Redline crash. ' },
        { tag: 'cost', label: 'Dead weight', detail: '−240 px/s of speed every second with one rider on, −300 with two, −360 with three. Each stack of phase on a rider takes 30% off its share, so 3 stacks leave a tenth. The slam then takes everything you have left.' },
        { tag: 'utility', label: 'Slide free', detail: 'A rider that survives 12 seconds without a wall comes off on its own, unharmed.' },
        { tag: 'utility', label: 'Availability', detail: '20s cooldown, on a clock of its own.' },
      ],
      notes: [
        'While the window is open the lance does no damage on contact at all — a full spit is three enemies carried and nothing dealt until you find a wall.',
        'Riders are removed with no damage if you die, and a rider that dies while carried simply falls off.',
      ],
    },
  },
};

export default light;
