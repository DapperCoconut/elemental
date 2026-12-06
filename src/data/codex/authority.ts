import { ElementCodex } from '../AbilityCodex';

/**
 * Authority — a blue police officer in full riot gear.
 *
 * Verified against `src/elements/authority.ts` and `kits/AuthorityKit.ts`; every number is a
 * constant at the top of the kit. No upgrades, mastery or perks yet.
 */
const authority: ElementCodex = {
  identity:
    'A blue police officer in full riot gear, holding a riot shield out to his right that nothing '
    + 'gets through. His baton punishes anyone already slowed or stunned, his taser and tear gas '
    + 'make sure they are, and the protestors he calls fight whoever is closest — him included. '
    + 'Under Martial Law a helicopter takes him away and a SWAT officer takes his place.',

  passives: [
    {
      name: 'Shield Force',
      emoji: '🛡️',
      basics:
        'You always hold a riot shield out to the right of where you aim, the way a real officer '
        + 'carries one. It has no health: every enemy projectile, thrown object and taser dart that '
        + 'meets it is stopped. Anything that comes round the other side still hits you.',
      effects: [
        { tag: 'shield', label: 'Riot shield', detail: '42px wide, about 25px out from you and a little right of your aim. Under Martial Law it is 78px wide.' },
        { tag: 'cost', label: 'Not a wall', detail: 'It only covers one side; area blasts, beams and melee are not stopped.' },
      ],
    },
  ],

  abilities: {
    'authority-cripple': {
      basics:
        'Smack your baton forward in an arc. Everyone hit is slowed by 15% for a moment. The hit is '
        + 'worth more the slower the enemy already is, and three times as much on a stunned enemy.',
      cast: 'Click (hold to keep swinging). 0.65s cooldown.',
      effects: [
        { tag: 'damage', label: 'Baton', detail: '8 in a 76px arc, up to 28 on a heavily slowed enemy (×1 + 2.5 × their slow, slow capped at 80%).' },
        { tag: 'damage', label: 'Stunned', detail: '24 on a stunned enemy (×3).' },
        { tag: 'control', label: 'Crippled', detail: '15% slow for 1.5s.' },
      ],
    },
    'authority-riot': {
      basics:
        'Three angry protestors with makeshift weapons and armour storm in from random edges of the arena. '
        + 'Throwers hang back and lob bottles, bricks and shoes; brawlers walk up with planks, pipes and bats. '
        + 'They go for whoever is nearest — you or your enemy — and they hit you 50% harder than they hit your enemy. '
        + 'Any attack can hit them.',
      cast: 'E. No real cooldown (0.25s between presses). Up to 12 of yours at once — the oldest goes home.',
      effects: [
        { tag: 'summon', label: 'Thrower', detail: '20 health. Throws for 5 every ~1.5s from up to 230px.' },
        { tag: 'summon', label: 'Brawler', detail: '26 health. Swings for 6 every ~0.95s.' },
        { tag: 'cost', label: 'No side', detail: 'Their hits on you are ×1.5. Your shield still stops their throws.' },
      ],
    },
    'authority-gas': {
      basics:
        'Throw a bottle of tear gas toward your cursor. Enemies in the cloud are slowed by 10% and take damage over time, '
        + 'and an enemy who uses an ability inside it is slowed by another 10% for 2 seconds. Protestors in it '
        + 'are slowed too, choke, and run out of it.',
      cast: 'R. 7s cooldown. Lands up to 300px away; the cloud is 95px across and lasts 5s.',
      effects: [
        { tag: 'dot', label: 'Gas', detail: '2 every 0.5s to enemies (and protestors) inside.' },
        { tag: 'control', label: 'Slow', detail: '10% while inside; another 10% for 2s after casting inside.' },
        { tag: 'utility', label: 'Disperse', detail: 'Protestors run from the cloud and do not attack until they are out.' },
      ],
    },
    'authority-tase': {
      basics:
        'Fire three taser darts in a tight cone, 2° apart. Each dart that hits stuns for 1 second. They stack: '
        + 'three darts in one enemy stun them for 3 seconds, or three enemies for 1 second each. Like a real taser, '
        + 'the range is short.',
      cast: 'F. 9s cooldown. 250px range.',
      effects: [
        { tag: 'control', label: 'Stun', detail: '1s per dart, added together on the same enemy.' },
        { tag: 'utility', label: 'Protestors', detail: 'Darts stun protestors too.' },
      ],
    },
    'authority-martial': {
      basics:
        'A helicopter picks you up and a black-armoured SWAT officer takes your place for 12 seconds. The shield is '
        + 'much longer, the baton heavier, the gas stronger, and Tase also electrifies the baton so it stuns on hit. '
        + 'Your protestors become revolutionaries with real guns and machetes, and more turn up on their own. '
        + 'Police lights flash in from off screen and helicopters pass overhead.',
      cast: 'Q. Charged ultimate. Lasts 12s.',
      effects: [
        { tag: 'shield', label: 'SWAT shield', detail: '78px wide.' },
        { tag: 'damage', label: 'SWAT baton', detail: '×1.6 damage, 88px reach.' },
        { tag: 'control', label: 'Charged baton', detail: 'After a Tase, baton hits stun for 0.45s for 5s.' },
        { tag: 'dot', label: 'Stronger gas', detail: '125px cloud, 3.5 per tick, 20% slow, 15% after-cast slow.' },
        { tag: 'summon', label: 'Revolutionaries', detail: 'Riflemen (40 health, 3-round bursts of 3.5 from 300px) and machete fighters (48 health, 11 a swing). One more arrives every 2.2s.' },
      ],
    },
  },
};

export default authority;
