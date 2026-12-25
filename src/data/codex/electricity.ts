import { ElementCodex } from '../AbilityCodex';

/**
 * Electricity — rewritten for the 2026-12-22 rework. Verified against `src/elements/electricity.ts`,
 * `kits/ElectricityKit.ts` and the electricity block of `data/Upgrades.ts`. Text only: the old
 * showcase loops went with the old kit (its text is kept in `docs/old-codex/electricity.txt`).
 */
const electricity: ElementCodex = {
  identity:
    'A Roman soldier made of current. Nothing he does has a real cooldown; everything is paid for out '
    + 'of a five-segment battery he wears at his side. He plants spears as conduits, fills enemies with '
    + 'shocks that jump from body to body, and every hit he lands makes the next one worse for good.',

  passives: [
    {
      emoji: '💛',
      name: 'Heart Shock',
      basics:
        'Every time an enemy takes damage while fighting you, they take 1% more damage for the rest of '
        + 'the match. There is no limit. Sparks, burns and shocks each count as a hit. The number over an enemy is how much extra it takes.',
      effects: [
        { tag: 'debuff', label: 'Permanent', detail: '+1% damage taken per hit, from every source, with no cap and no expiry.' },
      ],
    },
    {
      emoji: '🔋',
      name: 'Battery',
      basics:
        'Five segments, shown to the left of you, refilling one every 2 seconds. Abilities have a 0.2s '
        + 'cooldown and cost battery instead. Flash Step is free; the Dragon costs ultimate charge.',
      effects: [
        { tag: 'resource', label: 'Five segments', detail: 'Refills 1 every 2s, except while Discharge is running or a Lightning Ball is being fed.' },
      ],
    },
    {
      emoji: '⚡',
      name: 'Shock',
      basics:
        'A shock stays in a body for 1 second. While it is there the body moves at half speed. When it '
        + 'leaves it deals 4 damage and jumps to every enemy, conduit and dragon within 165px, which hold '
        + 'it for a second in turn. It never fades while it has somewhere to go: a shock only dies when it leaves a body with nothing in reach. A body holds one copy of the same shock at a time.',
      effects: [
        { tag: 'control', label: 'Heavy slow', detail: '50% slower while holding at least 1 shock.' },
        { tag: 'damage', label: 'On the way out', detail: '7 damage per shock as it leaves. A body holds up to 8.' },
        { tag: 'utility', label: 'Chains', detail: 'Jumps to everything within 165px, up to 2 visits per body.' },
      ],
    },
  ],

  abilities: {
    'zeus-spear': {
      basics:
        'Throw a spear at 780 px/s for 13 damage, for 1 battery. Right click instead calls down a bolt at '
        + 'the cursor after 0.26s for 12 damage in 58px, for 2 battery, and leaves one of your spears '
        + 'standing there as a conduit for 15s. A spear thrown into a conduit gives it a charge; 1 second '
        + 'later, as soon as anything is within 165px, it lets the shock go.',
      cast: 'Click to throw. Right click to strike and plant a conduit.',
      effects: [
        { tag: 'damage', label: 'Spear', detail: '13 damage to the first enemy hit. 1 battery.' },
        { tag: 'damage', label: 'Strike', detail: '12 damage within 58px of the cursor, anywhere. 2 battery.' },
        { tag: 'summon', label: 'Conduit', detail: 'Lasts 15s and holds up to 6 charges, each kept until a target is in reach.' },
      ],
      upgrade: {
        basics:
          'Conduits gain a pale yellow aura, 135px wide each way. Any projectile of yours that enters it '
          + 'turns onto an enemy inside the aura, or the nearest enemy if nobody is inside. Sparks are '
          + 'drawn the same way. A spear that hits the conduit itself charges it and carries on.',
        effects: [
          { tag: 'utility', label: 'Seeking aura', detail: 'Turns every shot of yours within 135px of a conduit, once per conduit.', requiresUpgrade: 'click' },
        ],
      },
    },

    'lightning-ball': {
      basics:
        'A ball that drifts at 62 px/s for 9 seconds, straight through anyone in its way. Every 0.7s it '
        + 'hits everything within 92px for 3 and shocks it, conduits and the dragon included. 2 battery.',
      cast: 'E, aimed at the cursor.',
      effects: [
        { tag: 'damage', label: 'Each beat', detail: '3 damage and a shock to everything within 92px, every 0.7s.' },
        { tag: 'utility', label: 'Pierces', detail: 'Never stops on a body. Lasts 9s or until it leaves the arena.' },
      ],
      upgrade: {
        basics:
          'Hold E to pour in up to 3 more battery, 2 a second. A fully fed ball flies 2.6× faster and '
          + 'beats every 0.32s.',
        effects: [
          { tag: 'buff', label: 'Overfeed', detail: 'Up to 161 px/s and a beat every 0.32s for 3 extra battery.', requiresUpgrade: 'e' },
        ],
      },
    },

    discharge: {
      basics:
        'Sparks pour out toward your cursor, 15 a second, in a tight stream. Each zigzags forward in sudden '
        + 'spurts for 1.1s and deals 3 to the first enemy it touches. Drains 1.3 battery a second until you press R again '
        + 'or run dry.',
      cast: 'R to start (needs 1 battery), R again to stop.',
      effects: [
        { tag: 'damage', label: 'Sparks', detail: '3 damage each, about 15 a second, for up to 3.8s on a full battery.' },
        { tag: 'cost', label: 'Drain', detail: '1.3 battery a second, and nothing refills meanwhile.' },
      ],
      upgrade: {
        basics: 'An enemy hit by a spark is hurt again for 1 a second later. Every spark leaves its own.',
        effects: [
          { tag: 'damage', label: 'Aftershock', detail: '1 damage 1s after each spark hit, with no limit on how many overlap.', requiresUpgrade: 'r' },
        ],
      },
    },

    'flash-step': {
      basics:
        'You leave for the sky and cannot be hit. A mark on the ground follows your cursor and locks '
        + '0.3s before you strike down as lightning, 2 seconds after you left. The landing deals 16 within 92px and '
        + 'shocks everyone it hits. You come down holding two shocks, which leave after 1s and 2s; they do '
        + 'not hurt or slow you. You cannot step again until both have gone. No battery cost.',
      cast: 'F. Move the cursor to choose where you land.',
      effects: [
        { tag: 'shield', label: 'Away', detail: 'Invisible and untouchable for 2s.' },
        { tag: 'damage', label: 'Landing', detail: '16 damage and a shock within 92px.' },
        { tag: 'utility', label: 'Two shocks of your own', detail: 'Released from your body 1s and 2s after landing.' },
      ],
      upgrade: {
        basics: 'Gives you 2 battery each time you use it, up to the usual 5.',
        effects: [
          { tag: 'resource', label: 'Sky Charge', detail: '+2 battery on use.', requiresUpgrade: 'f' },
        ],
      },
    },

    'lightning-dragon': {
      basics:
        'A dragon over 300px long hunts for 16 seconds. It rams for 10 with its head, and the ball in its '
        + 'mouth hits for 1 and shocks everything within 84px every 0.55s. Shocks can jump into it: it '
        + 'holds two and passes each on to anyone within 165px of any part of its body.',
      cast: 'Q, for ultimate charge.',
      effects: [
        { tag: 'summon', label: 'Hunts alone', detail: '16s at 330 px/s, seeking the nearest enemy.' },
        { tag: 'damage', label: 'Ram', detail: '10 damage, at most once every 0.8s per enemy.' },
        { tag: 'utility', label: 'Stores shocks', detail: 'Holds 2 for 1s each, then releases them along its whole length.' },
      ],
      upgrade: {
        basics:
          'Press Space within 75px of the dragon to ride it at 390 px/s. Your movement keys steer it; let '
          + 'go and it hunts. Battery refills 2.2× faster and up to 7. A spark settles on you every 0.42s, '
          + 'up to 28, and they all fly when you get off with Space.',
        effects: [
          { tag: 'movement', label: 'Ride', detail: '390 px/s, steered with your movement keys.', requiresUpgrade: 'q' },
          { tag: 'resource', label: 'Overcharge', detail: 'Refills 1.1 a second, up to 2 past the cap. The extra stays until spent.', requiresUpgrade: 'q' },
          { tag: 'damage', label: 'Stored sparks', detail: 'Up to 28 loose sparks, 2 damage each, thrown all round at once when you get off.', requiresUpgrade: 'q' },
        ],
      },
    },
  },

  mastery: {
    'conductive-armor': {
      basics:
        'Your armor turns gold and joins the circuit. Shocks can jump into you like into an enemy or a '
        + 'conduit, never hurt or slow you, and leave again 1 second later.',
      effects: [
        { tag: 'buff', label: 'Conducts', detail: 'Holds up to 8 shocks, takes 0 damage from them, and re-emits each after 1s within 165px.' },
      ],
    },
    'theseus-binds': {
      basics:
        'Throw a golden cord 480px, through everyone it touches, for 2 battery. Bound enemies take 2 every '
        + '0.3s for 3 seconds, move at half speed and are jolted to a stop for 0.12s about twice a second. '
        + 'Any shock they take while bound, the cord\'s own included, leaves an orange burn: 1 damage every '
        + '0.7s for 3s, and each stack makes it bite more often.',
      cast: 'Bindable to R, F or Q.',
      effects: [
        { tag: 'damage', label: 'Through the cord', detail: '2 damage every 0.3s for 3s.' },
        { tag: 'dot', label: 'Orange burn', detail: '1 damage every 0.7s divided by the stacks, 3s per stack.' },
        { tag: 'utility', label: 'On a conduit', detail: 'It throws out a 135px field for 4s: 6 damage a second.' },
        { tag: 'utility', label: 'On a Lightning Ball', detail: 'It turns back toward you and lives long enough to reach you.' },
        { tag: 'movement', label: 'On the dragon', detail: 'Pulls you onto its side from up to 480px away.' },
      ],
    },
  },
};

export default electricity;
