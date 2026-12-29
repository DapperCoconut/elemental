import { ElementCodex } from '../AbilityCodex';

/**
 * Gunpowder — a Napoleonic line infantryman (revamped 2026-12-14).
 *
 * Verified against `src/elements/gunpowder.ts`, `kits/GunpowderKit.ts` and Gunpowder Mastery in
 * `data/Mastery.ts`. Numbers here are the ones the kit actually applies.
 */
const gunpowder: ElementCodex = {
  identity:
    'Black powder and drill. One musket that hits like a cart and takes five seconds to reload, a '
    + 'butt-stroke that leaves the enemy coated in powder, and an artillery park — mortars, a field '
    + 'cannon, a whole firing line made of smoke. Even dying is an attack.',

  passives: [
    {
      emoji: '💥',
      name: 'Self-Destruct',
      basics:
        'Dying does not kill you. You glow white-hot for 1.6 seconds, unable to move or use '
        + 'abilities, and then explode: 50 damage to every enemy within 190px. If the blast kills '
        + 'the enemy, you win. If it does not, you still die.',
      effects: [
        { tag: 'utility', label: 'The fuse', detail: '1.6 seconds of glowing at 1 health. You cannot move or cast, and you cannot be finished off.' },
        { tag: 'damage', label: 'The blast', detail: '50 damage to every enemy within 190px.' },
        { tag: 'cost', label: 'Either way', detail: 'If the blast kills the enemy you win the fight; if not, you die when it goes off.' },
      ],
      notes: ['Winning a fight with the blast is the mastery\'s Blaze of Glory requirement — 3 times.'],
    },
  ],

  abilities: {
    'gunpowder-fire': {
      basics:
        'A musket ball at 1150 px/s for 30 damage that pierces through everything in its path, with '
        + 'a hanging cloud of smoke at the muzzle. Then you reload: 5 whole seconds of priming, '
        + 'biting the cartridge, ramming it home and shouldering. While reloading, the click thrusts '
        + 'your bayonet instead — 12 damage within 64px, once every 0.45s — but each thrust sets the '
        + 'reload back 0.7s.',
      cast: 'Click, aimed at the cursor. While reloading, Click is the bayonet.',
      effects: [
        { tag: 'damage', label: 'The ball', detail: '30 damage to every body it passes through (it pierces), flying at 1150 px/s.' },
        { tag: 'cost', label: 'Reload', detail: '5 seconds after every shot before the next one.' },
        { tag: 'damage', label: 'Bayonet', detail: '12 damage within 64px in front of you, once every 0.45s, only while reloading.' },
        { tag: 'cost', label: 'Fumbling', detail: 'Each bayonet thrust sets the reload back 0.7s.' },
      ],
      upgrade: {
        basics: 'You carry a pistol too. When the musket is empty, the click fires the pistol, and only when both are empty is it the bayonet.',
        effects: [
          { tag: 'damage', label: 'Pistol', detail: '12 damage, piercing, at 960 px/s.' },
          { tag: 'utility', label: 'Its own reload', detail: '2 seconds. Bayonet thrusts do not set it back, and it reloads alongside the musket.' },
        ],
      },
      notes: ['Landing musket balls is the mastery\'s Dead Eye requirement — 50 hits.'],
    },

    'gunpowder-powder-slam': {
      basics:
        'A short lunge (170ms at 560 px/s) ending in the butt of the musket: 8 damage, a 1.5-second '
        + 'stun, and a coat of powder for 6 seconds. A powdered enemy explodes every time an attack '
        + 'hits them — 18 damage to everything of theirs within 140px, at most once every 0.7s. Slam '
        + 'into the arena wall instead and the wall explodes for 14 damage in 90px, launching you '
        + 'backwards at 760 px/s. 8s cooldown.',
      cast: 'E, aimed. You lunge toward the cursor.',
      effects: [
        { tag: 'damage', label: 'Butt-stroke', detail: '8 damage to whoever the lunge reaches.' },
        { tag: 'control', label: 'Stun', detail: '1.5 seconds: no moving, no abilities.' },
        { tag: 'debuff', label: 'Powder', detail: '6 seconds. Every hit of 3+ damage on them sets off an 18-damage explosion in 140px, at most once every 0.7s.' },
        { tag: 'movement', label: 'Wall blast', detail: 'Hit the wall: 14 damage in 90px around the impact and you are launched backwards at 760 px/s for 0.3s.' },
        { tag: 'utility', label: 'Availability', detail: '8s cooldown.' },
      ],
      upgrade: {
        basics: 'Powder burns before it is gone. The first damage a powdered enemy takes lights it, and every hit while it burns explodes.',
        effects: [
          { tag: 'debuff', label: 'Lit', detail: 'Any damage lights it, a burn included. No explosion yet.' },
          { tag: 'damage', label: 'Burning', detail: '3 seconds. Each hit of 3 or more damage sets off an 18-damage explosion in 140px, at most once every 0.5s.' },
          { tag: 'cost', label: 'Burnt off', detail: 'When the 3 seconds are up there is no powder left.' },
        ],
      },
      notes: ['Setting off powdered enemies is the mastery\'s Powder Keg requirement — 40 explosions.'],
    },

    'gunpowder-mortar-battery': {
      basics:
        'Sets down a mortar just behind you. 0.9s later it lobs a bomb at your cursor that lands 1.1s '
        + 'after that for 22 damage in an 80px blast, and it keeps firing at that same spot every 8 '
        + 'seconds on its own. Up to 3 mortars at once; they never fade, and a 4th replaces the oldest. '
        + 'Hold R for 0.32s to re-aim every mortar at the cursor (from their next shot on) — that puts '
        + 'R on a 16s cooldown. 3.5s cooldown otherwise.',
      cast: 'R (tap) to place, aimed. Hold R with mortars out to re-aim them all; release to confirm.',
      effects: [
        { tag: 'summon', label: 'Mortar', detail: 'Up to 3 at once, permanent. A 4th replaces the oldest.' },
        { tag: 'damage', label: 'The shell', detail: '22 damage in an 80px blast, every 8 seconds per mortar.' },
        { tag: 'utility', label: 'Timing', detail: 'First shot 0.9s after placing; each shell is in the air for 1.1s with its landing spot marked.' },
        { tag: 'utility', label: 'Re-aim', detail: 'Hold R (0.32s) to move every mortar\'s aim to the cursor. Costs a 16s R cooldown.' },
      ],
      upgrade: {
        basics: 'The battery corrects itself. A shell that hits somebody sends every mortar to around that spot.',
        effects: [
          { tag: 'utility', label: 'Flare', detail: 'Each mortar picks its own spot within 60px of the enemy, so together they cover more ground.' },
          { tag: 'buff', label: 'Hurry', detail: 'Holding R to re-aim makes every mortar fire 2.5 times as fast for 6 seconds.' },
        ],
      },
      notes: ['Shell hits are the mastery\'s Grand Battery requirement — 60 hits.'],
    },

    'gunpowder-cannon-barrage': {
      basics:
        'Rolls out a field cannon in front of you that turns to follow your cursor (4.2 rad/s). '
        + 'Click to fire a roundshot: 34 damage, a knockback, and infinite pierce, in a '
        + 'straight line across the arena at 820 px/s. The cannon vanishes 3 seconds after it fires '
        + '(and fires by itself if left for 10s). 11s cooldown.',
      cast: 'F to roll it out, Click to fire.',
      effects: [
        { tag: 'summon', label: 'Cannon', detail: 'Turns toward the cursor at 4.2 rad/s; fires by itself after 10s.' },
        { tag: 'damage', label: 'Roundshot', detail: '34 damage to everything in its line — infinite pierce, 820 px/s.' },
        { tag: 'control', label: 'Knockback', detail: 'Everyone it hits is thrown along its line at 520 px/s for 0.22s.' },
        { tag: 'utility', label: 'Availability', detail: '11s cooldown. The cannon is gone 3s after firing.' },
      ],
      upgrade: {
        basics: 'Press F while the cannon is out to change what is in it: round shot, canister, hot shot.',
        effects: [
          { tag: 'damage', label: 'Canister Shot', detail: '14 balls of 5 damage in a cone, out to about 460px. Each stops in the first body it hits.' },
          { tag: 'damage', label: 'Hot Shot', detail: '24 damage, piercing, no knockback.' },
          { tag: 'dot', label: 'Fire', detail: 'Whoever it hits burns for 4s, and it leaves fire on the floor along its path for 4.5s: 2 damage every 0.5s.' },
        ],
      },
    },

    'gunpowder-fire-at-will': {
      basics:
        'Throws clouds of powder around you that coalesce into 8 powder soldiers, 4 to each side. '
        + '1.3s after the cast they all fire toward your cursor at once — 10 damage a ball, each up '
        + 'to 7° off — and 3 seconds later every soldier explodes for 16 damage in 70px. If your '
        + 'cannon is on the field, the soldier nearest it mans the gun and fires it with the volley.',
      cast: 'Q, aimed. Ultimate: charged by damage dealt and taken.',
      effects: [
        { tag: 'summon', label: 'The line', detail: '8 powder soldiers, 4 on each side of you.' },
        { tag: 'damage', label: 'Volley', detail: '10 damage per ball, all fired at once toward the cursor, up to 7° off.' },
        { tag: 'damage', label: 'Powder men', detail: '3s after the volley each soldier explodes: 16 damage in 70px.' },
        { tag: 'summon', label: 'Gun crew', detail: 'With a cannon on the field, one soldier reloads and fires it with the volley.' },
      ],
      upgrade: {
        basics: 'They no longer wait to go off. A second after the volley the line charges the enemy in a wedge.',
        effects: [
          { tag: 'summon', label: 'Charge', detail: '270 px/s, turning to follow, for up to 2.6 seconds. When one reaches an enemy they all explode.' },
          { tag: 'utility', label: 'Sabre', detail: 'Press Q again to send them early. If they have not fired yet, they fire first.' },
        ],
      },
    },
  },

  mastery: {
    fireworks: {
      basics:
        'Touching the arena edge plants a firework on the wall behind you, at most one every 0.5 '
        + 'seconds and never within 48px of another. After a 1-second fuse it crosses the arena at 780 '
        + 'px/s dealing 10 damage to anybody within 14px, then bursts for 10 more in a 74px area where it '
        + 'stops — on impact, or against the far wall if it hits nothing — sparing whoever it ran into. '
        + 'No key, no cooldown and no cost: it is a consequence of where you are standing.',
      effects: [
        { tag: 'summon', label: 'Planting', detail: 'Touching the arena edge plants a firework on the wall behind you, at most one every 0.5 seconds and never within 48px of another.' },
        { tag: 'damage', label: 'The run', detail: 'After a 1-second fuse it crosses the arena at 780 px/s, dealing 10 damage to anybody within 14px of it.' },
        { tag: 'damage', label: 'The burst', detail: 'A further 10 damage in a 74px area where it stops — on impact, or against the far wall if it hits nothing. Whoever it ran into is spared the burst.' },
        { tag: 'utility', label: 'Always on', detail: 'No key, no cooldown of its own, no cost. It is a consequence of where you are standing.' },
      ],
      notes: [
        'This is the passive half of Gunpowder Mastery — it needs no bind and no key.',
        'Because the burst spares the fighter it hit, a firework that connects is worth 10 and one that misses is worth 10 in an area — the ability is oddly indifferent to aim.',
      ],
    },
    'blast-infuse': {
      basics:
        'Dash forward with glowing hands. The first object you touch becomes a bomb: it glows orange, turns red and explodes. '
        + 'If you touch nothing, the floor in front of you does.',
      cast: 'SHIFT, aimed at the cursor. 11s cooldown.',
      effects: [
        { tag: 'movement', label: 'Dash', detail: 'About 240px, stopping at the first object.' },
        { tag: 'damage', label: 'Blast', detail: '42 damage to every enemy within 150px, 2.2 seconds later.' },
        { tag: 'utility', label: 'What it works on', detail: 'Summons, buildings, traps, shots, orbiting things, puddles and clouds, yours or theirs, and the shield an enemy is holding. Not the enemy.' },
        { tag: 'utility', label: 'The object', detail: 'It keeps moving with the charge in it, and is destroyed by the blast. If it is destroyed first, it goes off there and then.' },
      ],
    },
  },
};

export default gunpowder;
