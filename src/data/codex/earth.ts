import { ElementCodex } from '../AbilityCodex';

/**
 * Earth — rewritten for the 2026-12-20 rework. Verified against `src/elements/earth.ts`,
 * `kits/EarthKit.ts`, `kits/EarthTitan.ts` and the earth block of `data/Upgrades.ts`. Text only:
 * the old showcase loops went with the old kit.
 */
const earth: ElementCodex = {
  identity:
    'A shield-first bruiser. Earth carries a stone plate with its own health bar, bashes and rams '
    + 'people with it, throws it when it is worth throwing, and ends by becoming a titan too big for '
    + 'the arena. It is the only base element whose defence is an object in the world rather than a '
    + 'number on the caster.',

  passives: [
    {
      emoji: '🛡️',
      name: 'The Shield',
      basics:
        'A standing plate of 75 HP that always faces your cursor and guards the half of the circle you '
        + 'face. Broken or thrown, it grows back over 8 seconds: you can watch the stones rise out of '
        + 'the floor into its outline while a bar fills where its health plaque was.',
      effects: [
        { tag: 'shield', label: 'Standing guard', detail: '75 HP, angled to face the cursor, blocking hits from within 90° of where it faces.' },
        { tag: 'utility', label: 'Grows back', detail: 'A broken or thrown plate grows back in 8s, shown on the floor and on the Shield Strike card.' },
        { tag: 'cost', label: 'One direction only', detail: 'Anything that comes from more than 90° off your aim ignores it entirely.' },
      ],
    },
  ],

  abilities: {
    bash: {
      basics:
        'Hold Click to wind up (0.9s to full), release to charge behind the shield. Speed scales 550→800 '
        + 'and duration 200→320ms with the charge; the impact deals 30 rising to 45 with the shield up '
        + '(15→30 without it), and a hit at 95% charge or better also stuns for 700ms. With a rock in '
        + 'front of the plate, the Click launches the rock instead.',
      cast: 'Hold Click to wind up, release to charge. You move at 70% speed while winding up.',
      effects: [
        { tag: 'movement', label: 'Charge', detail: 'Dash speed scales 550 → 800 with charge; duration scales 200ms → 320ms.' },
        { tag: 'damage', label: 'Shield impact', detail: '30 damage at a tap, 45 at full — 15 → 30 with no shield up.' },
        { tag: 'control', label: 'Full-charge stun', detail: 'A hit at ≥95% charge also stuns for 700ms.' },
      ],
      upgrade: {
        basics:
          'You keep your full shield and carry a short grey 25 HP backup on your back, guarding where '
          + 'the plate cannot. It grows back 50% faster (5.3s), and while the main plate is down it swings '
          + 'round to the front to cover you.',
        effects: [
          { tag: 'shield', label: 'Backup plate', detail: '25 HP on your back, guarding hits from more than 90° off your aim.', requiresUpgrade: 'click' },
          { tag: 'utility', label: 'Quick to grow', detail: 'Grows back in 5.3s instead of 8s.', requiresUpgrade: 'click' },
          { tag: 'shield', label: 'Steps in', detail: 'While the main plate is down, the backup moves to the front.', requiresUpgrade: 'click' },
        ],
      },
    },

    'shield-strike': {
      basics:
        'Throw the plate along your aim at 760 px/s, up to 560px. It hits the first enemy it reaches for '
        + '12 + 0.55 per point of HP the plate had (53 from a full 75), and any enemy shot it passes '
        + 'through is smashed out of the air. The plate then grows back as if it had broken.',
      cast: 'E. Needs a plate up. 4s cooldown.',
      effects: [
        { tag: 'damage', label: 'Scales with the plate', detail: '12 + 0.55 × the plate\'s HP: 53 from 75, 67 from Obsidian\'s 100.' },
        { tag: 'utility', label: 'Shot breaker', detail: 'Enemy projectiles within 30px of the flying plate are destroyed.' },
        { tag: 'cost', label: 'You are without it', detail: 'The plate grows back over 8s afterwards.' },
      ],
      upgrade: {
        basics: 'A thrown plate grows back 50% faster: 5.3 seconds instead of 8.',
        effects: [
          { tag: 'utility', label: 'Ouroboros', detail: 'After a Shield Strike, the plate grows back in 5.3s instead of 8s.', requiresUpgrade: 'e' },
        ],
      },
    },

    'rock-dance': {
      basics:
        'Four rocks orbit you at 52px, each hitting enemies it touches for 8 (once per rock every 0.5s). '
        + 'Bash a rock while it is in front of the plate to launch it at 500 px/s for 40 damage and a 3s stun.',
      cast: 'R. Tops the orbit back up to 4. 12s cooldown.',
      effects: [
        { tag: 'summon', label: 'Orbiting stones', detail: '4 rocks, 8 damage on contact, 0.5s per rock between hits.' },
        { tag: 'damage', label: 'Launch', detail: 'A Click with a rock within 45° of the plate fires it at 500 px/s: 40 damage and a 3s stun.' },
      ],
      upgrade: {
        basics:
          'The rocks turn sharp and grey, orbit 2.2× as fast and 3.3× for 1.2s after any Click, and touch for '
          + '10. A launched rock flies at 680 px/s and knocks its target back instead of stunning them; '
          + 'driven into a wall, they are pinned there for 1.6s and take 12 more.',
        effects: [
          { tag: 'buff', label: 'Sharp orbit', detail: 'Orbit speed ×2.2, ×3.3 for 1.2s after a Click; 10 damage on contact.', requiresUpgrade: 'r' },
          { tag: 'control', label: 'Knockback', detail: 'A launched rock (40 damage) shoves its target at 640 px/s for 0.3s instead of stunning.', requiresUpgrade: 'r' },
          { tag: 'control', label: 'Pinned', detail: 'Shoved into a wall: pinned for 1.6s, unable to move or act, and 12 more damage.', requiresUpgrade: 'r' },
        ],
      },
    },

    'bull-rush': {
      basics:
        'Charge forward like a sliding boulder, ramping to 600 px/s in 0.25s. You steer toward the cursor '
        + 'but turn only 1.8 radians a second, and nothing stops you except an enemy (38 damage and a 0.4s '
        + 'stun) or a wall.',
      cast: 'F. Up to 4.5s. 9s cooldown.',
      effects: [
        { tag: 'movement', label: 'Skid', detail: '320 → 600 px/s, turning at most 1.8 rad/s toward the cursor.' },
        { tag: 'damage', label: 'Ram', detail: 'The first enemy you reach takes 38 and is stunned for 0.4s; the rush ends.' },
        { tag: 'cost', label: 'Committed', detail: 'Only an enemy or a wall ends it (a 4.5s safety stop aside).' },
      ],
      upgrade: {
        basics:
          'Hold F while rushing to hold your hand out. An enemy you hit is scooped up instead (8 damage) and '
          + 'carried in front of you, unable to act, taking 0.05 damage per pixel — more the further they '
          + 'go. The wall that ends the rush deals 18 + 0.04 per pixel carried and stuns them for 0.6s.',
        effects: [
          { tag: 'control', label: 'Scooped', detail: 'With F held, a hit enemy is carried 46px ahead of you, stunned and disarmed.', requiresUpgrade: 'f' },
          { tag: 'damage', label: 'Dragged', detail: '0.05 damage per pixel carried, rising by 0.00012 per pixel already travelled.', requiresUpgrade: 'f' },
          { tag: 'damage', label: 'The wall', detail: '18 + 0.04 per pixel carried, and a 0.6s stun. Letting go of F drops them.', requiresUpgrade: 'f' },
        ],
      },
    },

    'earth-titan': {
      basics:
        'You sink into a stone titan far bigger than the arena — only its head and arms fit on screen — '
        + 'for 18 seconds, rooted and untouchable, with five keys of its own. Click brings a hand down '
        + '(22 damage, then 3 chunks that land 2s later for 10); E opens a molten rift down the cursor\'s '
        + 'column for 10s (15 a second); R sends a landslide across the arena that carries everyone and '
        + 'slams them into the far wall (25, then 30 and a 0.7s stun), then 50 rocks rain down; F breathes '
        + 'magma for 5s (5 every 0.2s, scorching the floor); Q erupts, ending the form in 20 blasts.',
      cast: 'Q. An ultimate with a very high charge cost (720 points).',
      effects: [
        { tag: 'shield', label: 'Untouchable', detail: '18s in the titan; your health is held where it was.' },
        { tag: 'damage', label: 'Click — Smash', detail: '22 in a 96px ring, then 3 chunks landing 2s later for 10 each. 1.4s cooldown.' },
        { tag: 'area', label: 'E — Tremor', detail: 'A 10s rift down the cursor\'s column: 15 damage once a second. 5s cooldown.' },
        { tag: 'control', label: 'R — Landslide', detail: '25 on contact, carried to the far wall for 30 and a 0.7s stun, then 50 rocks (12 each). 13s cooldown.' },
        { tag: 'damage', label: 'F — Magma Breath', detail: '5s beam: 5 damage every 0.2s, scorching ground that burns for 5 every 0.5s. 10s cooldown.' },
        { tag: 'area', label: 'Q — Eruption', detail: 'Ends the form: 20 blasts of 20 across the arena.' },
      ],
      upgrade: {
        basics:
          'The titan falls apart into 3 piles of rock scrap. Walking over one heals your plate 25 — past '
          + 'its max — and spikes it: attackers take 35% of what the plate blocks, and Bash and Shield Strike '
          + 'hit 35% harder. The spikes last until that plate breaks or is thrown.',
        effects: [
          { tag: 'heal', label: 'Scrap', detail: '3 piles for 25s. Each heals the plate 25, up to twice its max (a broken plate comes back at 25).', requiresUpgrade: 'q' },
          { tag: 'damage', label: 'Spikes', detail: 'Thorns of 35% of what the plate blocks; Bash, Strike and Tectonic Shift strikes ×1.35.', requiresUpgrade: 'q' },
        ],
      },
      notes: [
        'Borrowed by Subterfuge\'s Dark Treachery, the titan pilots itself and leaves no scrap.',
      ],
    },
  },

  perks: {
    obsidian: {
      basics:
        'The plate goes to 100 HP against the base 75 (the Backup Shield to 35), and you move 15% slower '
        + 'for as long as the perk is equipped.',
      cast: 'Passive.',
      effects: [
        { tag: 'shield', label: 'Reinforced', detail: 'Plate HP raised to 100, against the base 75. Backup Shield 35 instead of 25.' },
        { tag: 'cost', label: 'Heavy', detail: 'You move 15% slower for as long as the perk is equipped.' },
      ],
    },
  },

  mastery: {
    unbreakable: {
      basics:
        'Always on: nothing can knock you back, drag you or move you against your will, slows and stuns '
        + 'do not take hold, and no single hit can exceed 30 damage.',
      effects: [
        { tag: 'shield', label: 'Immovable', detail: 'Immune to knockback, drags and forced movement.' },
        { tag: 'shield', label: 'Unstoppable', detail: 'Slows, roots and stuns are cleared every frame.' },
        { tag: 'shield', label: 'Hard damage cap', detail: 'No single hit can exceed 30 damage.' },
      ],
      notes: [
        'The cap is per hit, not per second — a fast multi-hit ability is unaffected by it.',
      ],
    },
    'tectonic-shift': {
      basics:
        'Press to split the plate into two halves, one in each hand, each with half its health, held 63° '
        + 'either side of your aim. Click becomes a flurry: hold it to strike every 0.17s for 6 in front of '
        + 'you, alternating hands. E throws both halves in a tight V. Your front is open between them, and a '
        + 'broken half takes 12s to grow back. Press again to rejoin them.',
      cast: 'Bindable to R, F or Q. A toggle, 1.2s between presses.',
      effects: [
        { tag: 'shield', label: 'Two halves', detail: 'Each half has half the plate\'s HP and guards 46° either side of itself, leaving ±17° in front open.' },
        { tag: 'damage', label: 'Flurry', detail: 'Hold Click: a strike every 0.17s, 6 damage to enemies within 72px in front.' },
        { tag: 'damage', label: 'Twin Strike', detail: 'E throws both halves 5° apart, each scaled by its own HP.' },
        { tag: 'cost', label: 'Slow to heal', detail: 'A broken half grows back in 12s instead of 8s.' },
      ],
    },
  },
};

export default earth;
