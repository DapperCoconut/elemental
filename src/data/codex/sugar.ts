import { ElementCodex } from '../AbilityCodex';

/**
 * Pain (element id `sugar`) — a battered boxer who spends the damage he has taken.
 *
 * Numbers come from the constants at the top of `kits/PainKit.ts`.
 */
const sugar: ElementCodex = {
  identity:
    'A red boxer with crazy spiked hair, an eyepatch over the eye he lost and a black eye on the one he kept. Every hit '
    + 'he takes becomes pain, and pain is what he fights with: the closer he is to going down, the more dangerous he is.',

  passives: [
    {
      emoji: '💢',
      name: 'Pain Store',
      basics:
        'Health you lose becomes pain, one for one, in a red bar under you that holds 100. Barrage and the Shoulder Check '
        + 'recasts spend it, and Final Stand turns it back into health.',
      effects: [
        { tag: 'resource', label: 'Pain', detail: '1 per point of health lost, up to 100. Hits a shield takes give none.' },
        { tag: 'resource', label: 'Bigger bar', detail: 'Holds 200.', requiresUpgrade: 'e' },
      ],
    },
  ],

  abilities: {
    'pain-bout': {
      basics:
        'Launch a crackling red fist that flies 430px before it fizzles out. It strays up to 2 degrees either way, and it '
        + 'hits harder the less health you have. Hold to keep punching.',
      cast: 'Hold Click. 0.46s between punches.',
      effects: [
        { tag: 'damage', label: 'Damage', detail: '7 at full health, rising to 17 at none.' },
      ],
      upgrade: {
        basics:
          'You punch faster the lower your health is. Your fists also punch enemy shots they meet: a punched shot trails '
          + 'red lightning and deals less, but you still get pain for the whole of it.',
        effects: [
          { tag: 'buff', label: 'Desperation', detail: 'Up to twice the attack speed as your health runs out.' },
          { tag: 'shield', label: 'Punched shots', detail: '25% less damage, full pain. Each shot can be punched once.' },
        ],
      },
    },
    'pain-barrage': {
      basics:
        'Burn half of your pain on a flurry of wild punches at your cursor. The more pain it burns, the more punches come out.',
      cast: 'Press E. 6s cooldown. You walk slower while punching.',
      effects: [
        { tag: 'damage', label: 'Punches', detail: '3 each, up to 13 degrees off your aim, 340px reach.' },
        { tag: 'resource', label: 'Count', detail: '3, plus 1 for every 5 pain burned: 13 from a full bar.' },
      ],
      upgrade: {
        basics: 'Your bar holds 200 pain, and a Barrage that burns at least 50 ends in a sucker punch.',
        effects: [
          { tag: 'resource', label: 'Bigger bar', detail: 'Up to 200 pain, so up to 23 punches.' },
          { tag: 'damage', label: 'Sucker punch', detail: '22 damage, flies dead straight, big knockback.' },
        ],
      },
    },
    'pain-torture': {
      basics:
        'Tap to stab yourself once. Hold instead to keep stabbing until you let go: smaller hits, and more pain for every '
        + 'point of health. It can kill you.',
      cast: 'Tap or hold R. 3s cooldown.',
      effects: [
        { tag: 'cost', label: 'Tap', detail: '25 damage to yourself for 50 pain (2 per health).' },
        { tag: 'cost', label: 'Hold', detail: '5 damage for 13 pain every 0.18s (2.6 per health). You move at 45% speed.' },
      ],
      upgrade: {
        basics:
          'When you stop, you scream, and everyone near takes as much damage as you did to yourself. If the Torture kills '
          + 'you and you get back up, the scream covers the whole screen and you come back stronger.',
        effects: [
          { tag: 'damage', label: 'Scream', detail: 'The damage you dealt yourself, within 130px plus 1px per point, up to 260px.' },
          { tag: 'damage', label: 'Death scream', detail: 'The whole screen, for 1.5 times what you dealt yourself (at least 40).' },
          { tag: 'buff', label: 'After it', detail: '+35% damage and +30% speed for 8s.' },
        ],
      },
    },
    'pain-shoulder': {
      basics:
        'Dash forward at a steady pace behind your shoulder. Shots from the front break on it. The first enemy you hit is '
        + 'knocked back, and for 4 seconds you can press F again to leap to them and slam the ground.',
      cast: 'Press F. 8s cooldown. Press F again after a hit (25 pain).',
      effects: [
        { tag: 'damage', label: 'Shoulder', detail: '14 damage and a knockback. Dashes about 310px.' },
        { tag: 'shield', label: 'Guard', detail: 'Blocks projectiles from the front while dashing.' },
        { tag: 'damage', label: 'Leap Slam', detail: '22 damage within 78px. Costs 25 pain.' },
      ],
      upgrade: {
        basics:
          'Within 3 seconds of the slam, press F once more to rush the enemy, grab them and throw them in an arc to your '
          + 'cursor. They are stuck in the ground where they land.',
        effects: [
          { tag: 'damage', label: 'Throw', detail: '14 damage on landing, up to 400px away. Costs 35 pain.' },
          { tag: 'control', label: 'Buried', detail: 'Cannot move or use abilities for 3s.' },
          { tag: 'damage', label: 'Own traps', detail: 'Their own traps, fires, clouds and damaging puddles on that spot hurt them.' },
        ],
      },
    },
    'pain-stand': {
      basics:
        'Be consumed by pain for 5 seconds. If you die in that time you get straight back up with health equal to your pain, '
        + 'and the bar empties. If you do not die, nothing is spent but the charge.',
      cast: 'Press Q. Ultimate, charged by damage.',
      effects: [
        { tag: 'heal', label: 'Revive', detail: 'Health equal to your pain. Nothing can hurt you for 0.6s after.' },
        { tag: 'cost', label: 'Cost', detail: 'All of your pain, only if it revives you.' },
      ],
      upgrade: {
        basics: 'Once a match, dying while Final Stand is charged brings you straight back without using it.',
        effects: [
          { tag: 'heal', label: 'Damnation', detail: '50 health. Spends no pain and none of the charge.' },
        ],
      },
    },
  },

  mastery: {
    endure: {
      basics:
        'You can lose at most 50 health to enemies every 3 seconds. Anything past that still fills your pain bar but does no '
        + 'damage: the red aura round you hardens as you get close. Pain also toughens you.',
      effects: [
        { tag: 'shield', label: 'Damage limit', detail: '50 health per 3s, counted from the first hit. Damage you do to yourself is not limited.' },
        { tag: 'shield', label: 'Resistance', detail: 'Up to 33% less damage taken, at 200 pain (16.5% at 100).' },
      ],
    },
    'pain-amplifier': {
      basics:
        'Kick out a wave of red energy that passes through everyone it hits and leaves a charge in them. After 8 seconds it '
        + 'goes off, and every point of damage they took in between makes it bigger.',
      cast: 'Bindable to R, F or Q. 14s cooldown.',
      effects: [
        { tag: 'damage', label: 'Wave', detail: '6 damage, 360px reach, widening as it goes.' },
        { tag: 'damage', label: 'Detonation', detail: '14 plus 40% of the damage they took, up to 90. Others within 74px take half.' },
      ],
    },
  },
};

export default sugar;
