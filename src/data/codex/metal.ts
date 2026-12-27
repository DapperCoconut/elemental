import { ElementCodex } from '../AbilityCodex';

/**
 * Metal — a knight who spills blood, drinks it, and wears what is left.
 *
 * Numbers come from the constants at the top of `kits/MetalKit.ts`.
 */
const metal: ElementCodex = {
  identity:
    'A knight in a great helm with a longsword. Almost everything he does leaves blood on the floor, and the blood stays there '
    + 'until he uses it: to heal, to feed his shield, or all at once as a suit of scarlet armor.',

  passives: [
    {
      emoji: '🩸',
      name: 'Blood Puddles',
      basics:
        'The blood you spill stays on the floor until you use it. Puddles come in three sizes, and two of the same size that '
        + 'lie close together run into one of the next size up.',
      effects: [
        { tag: 'resource', label: 'Small', detail: 'Worth 4 blood.' },
        { tag: 'resource', label: 'Medium', detail: 'Worth 8 blood. Two small ones make one.' },
        { tag: 'resource', label: 'Large', detail: 'Worth 16 blood. Two medium ones make one.' },
      ],
      notes: ['You can have 36 puddles out. Past that, the oldest small one dries up.'],
    },
  ],

  abilities: {
    'metal-slash': {
      basics: 'Swing your sword and hit everyone around you, whichever way they are. Every slash drips a small blood puddle, even a miss.',
      cast: 'Hold Click. 0.6s between slashes.',
      effects: [
        { tag: 'damage', label: 'Slash', detail: '25 damage within 90px, with a knockback.' },
        { tag: 'resource', label: 'Blood', detail: 'One small puddle, under whoever you hit or at the tip of your sword.' },
      ],
      upgrade: {
        basics:
          'One click plays a three-part combo: a slice, a slice back the other way, and a dash forward that stabs whoever is '
          + 'in the way.',
        effects: [
          { tag: 'damage', label: 'Slices', detail: '16 damage each within 90px. A new combo can start every 1s.' },
          { tag: 'movement', label: 'Stab', detail: '24 damage in a line, a dash of about 110px and a big knockback.' },
          { tag: 'resource', label: 'Blood', detail: 'Each part drips a small puddle, so 3 a combo.' },
        ],
      },
    },
    'metal-siphon': {
      basics:
        'Hold out an orb of blood that pulls in your puddles from a cone in front of you. Each one that reaches it heals you for '
        + 'what it is worth. You can keep moving, turning and slashing.',
      cast: 'Press E. 10s cooldown.',
      effects: [
        { tag: 'heal', label: 'Healing', detail: '4, 8 or 16 for a small, medium or large puddle.' },
        { tag: 'area', label: 'Cone', detail: '330px long, 64 degrees wide, for 3s. You walk 15% slower.' },
      ],
      upgrade: {
        basics: 'It also drags blood out of enemies in the cone. When it ends, that blood smashes into everyone it came from.',
        effects: [
          { tag: 'damage', label: 'Drain', detail: '3 damage every 0.3s within 240px, healing you 2 each time.' },
          { tag: 'damage', label: 'Strike', detail: '6 plus 40% of what you drained: up to 18, with a knockback. Heals you 6.' },
        ],
      },
    },
    'metal-chakram': {
      basics:
        'Throw a chakram. It cuts whoever it hits and leaves a medium puddle under them, bounces to other enemies nearby, then '
        + 'flies back to you.',
      cast: 'Press R. 6s cooldown.',
      effects: [
        { tag: 'damage', label: 'Cut', detail: '20 damage. Flies 420px.' },
        { tag: 'resource', label: 'Blood', detail: 'A medium puddle out of each enemy it hits.' },
        { tag: 'utility', label: 'Bounces', detail: 'Up to 4, to enemies within 260px it has not hit yet.' },
      ],
      upgrade: {
        basics:
          'Swing your sword as the chakram comes back and it launches forward again, toward your cursor. Several chakrams can '
          + 'be out at once.',
        effects: [
          { tag: 'buff', label: 'Slice Bounce', detail: '15% more damage each time, up to 3 times per chakram. Swing when it is within 95px.' },
        ],
      },
    },
    'metal-scrap-shield': {
      basics: 'Whirl metal scraps around yourself. Nothing can hurt you until they fall.',
      cast: 'Press F. 14s cooldown.',
      effects: [
        { tag: 'shield', label: 'Shield', detail: 'Blocks all damage for 3s.' },
      ],
      upgrade: {
        basics:
          'Keep F held to suck in blood puddles near you. Each one makes the shield last longer, and once it has drunk any, '
          + 'the hits it blocks spill blood.',
        effects: [
          { tag: 'shield', label: 'Longer', detail: '+0.4s, +0.8s or +1.6s for a small, medium or large puddle. Up to 4s more.' },
          { tag: 'resource', label: 'Blood', detail: 'A small puddle for a blocked hit, or a medium one if it was 18 damage or more. At most one every 0.2s.' },
          { tag: 'area', label: 'Reach', detail: 'Pulls puddles from 260px.' },
        ],
      },
    },
    'metal-bloodsteel': {
      basics:
        'Suck in every blood puddle in the arena and wear it as scarlet armor. It is blood health on top of your own, even past '
        + 'your maximum, and it is lost first. As it is beaten off you it drops puddles and fires shrapnel.',
      cast: 'Press Q. Ultimate, charged by damage.',
      effects: [
        { tag: 'shield', label: 'Blood health', detail: '50, plus what every puddle is worth. Up to 170.' },
        { tag: 'damage', label: 'Shrapnel', detail: 'Every 20 blood health lost drops a small puddle and fires 6 shards of 7 damage.' },
        { tag: 'utility', label: 'Shatter', detail: 'When it runs out: 12 shards and a medium puddle.' },
      ],
      upgrade: {
        basics: 'Your sword turns to bloodsteel as well, for as long as the armor lasts.',
        effects: [
          { tag: 'buff', label: 'Speed', detail: 'You attack twice as fast.' },
          { tag: 'heal', label: 'Lifesteal', detail: '35% of your sword damage comes back as blood health.' },
        ],
      },
    },
  },

  mastery: {
    'bloodsteel-flail': {
      basics:
        'A flail hangs off you on a loose chain. Anything you swing into it sends it flying, and it hurts whoever it hits: the '
        + 'faster it is going, the more. It also bats your chakrams at the nearest enemy.',
      effects: [
        { tag: 'damage', label: 'Flail', detail: '4 damage when it is barely moving, up to 34 at full speed.' },
        { tag: 'buff', label: 'Batted chakrams', detail: 'Up to 80% more damage, depending on how fast the flail is going.' },
        { tag: 'buff', label: 'While in Bloodsteel', detail: 'It deals 35% more and drinks the puddles it touches into blood health.' },
        { tag: 'buff', label: 'Bloodsteel chakrams', detail: 'One it bats in Bloodsteel deals 40% more and bounces off up to 4 puddles near the enemy to hit them again.' },
      ],
    },
    'blood-letter': {
      basics:
        'Poke a spear forward. If it hits, it stays out: keep it on them to keep hurting them and spilling blood. They bleed '
        + 'puddles for a while after.',
      cast: 'SHIFT. 10s cooldown.',
      effects: [
        { tag: 'damage', label: 'Poke', detail: '18 damage, 165px reach, and a medium puddle.' },
        { tag: 'dot', label: 'Held in', detail: '3 damage every 0.25s and a small puddle every 0.7s, for 3s.' },
        { tag: 'debuff', label: 'Bleeding', detail: 'A small puddle every 2.5s for 15s.' },
      ],
      notes: ['It sends the flail flying if it hits it.'],
    },
  },
};

export default metal;
