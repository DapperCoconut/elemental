import { ElementCodex } from '../AbilityCodex';

/**
 * Authority — a police officer in blue, with a riot shield.
 *
 * Verified against `src/elements/authority.ts` and `kits/AuthorityKit.ts`; every number is a
 * constant at the top of the kit (the Rap Sheet's are in `kits/AuthorityPrecinct.ts`).
 */
const authority: ElementCodex = {
  identity:
    'A police officer in blue, holding a riot shield out to his right that nothing '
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
      upgrade: {
        basics: 'Shield Bash: right click to lunge behind your shield and shove everyone in front of you.',
        effects: [
          { tag: 'movement', label: 'Lunge', detail: 'About 155px in 0.22s. 4s cooldown. Your shield is squared up in front of you the whole way.' },
          { tag: 'damage', label: 'Bash', detail: '10 damage and a shove. Protestors take 8 and are knocked down the same way.' },
          { tag: 'control', label: 'Slam', detail: 'Shoved into a wall or a protestor: stunned for 0.6s, so the next Cripple is worth three times as much.' },
          { tag: 'cost', label: 'Wearing off', detail: 'Every stun from your upgrades is shorter on an enemy one of them stunned in the last 6s: 60%, 35%, then 20%.' },
        ],
      },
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
      upgrade: {
        basics: 'Paddy Wagon: arrest your own riot, and get a van for it.',
        effects: [
          { tag: 'utility', label: 'Arrest', detail: 'A Cripple that leaves a protestor below 30% health takes them off the field in cuffs. The cuffs under your feet count them.' },
          { tag: 'damage', label: 'The wagon', detail: 'Every third arrest: a van drives in from behind you along your swing and out the other side. 42 damage and a shove to enemies, 60 to protestors.' },
        ],
      },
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
      upgrade: {
        basics: 'Kettling: press R again while the gas is up to fence it in.',
        effects: [
          { tag: 'control', label: 'Barricades', detail: '3s. Enemies in the cloud cannot walk out of it. A dash or blink of more than 60px past the fence gets away. Protestors climb over.' },
          { tag: 'control', label: 'Thicker air', detail: 'The slow grows by 5% for every second spent inside, up to 25% more.' },
        ],
      },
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
      upgrade: {
        basics: 'Live Wire: your darts stay in, with the current on.',
        effects: [
          { tag: 'utility', label: 'Hooked', detail: '4s. The wires snap if you get more than 330px away.' },
          { tag: 'damage', label: 'Shock', detail: 'Press F again, up to 3 times, 0.9s apart: 8 damage plus 3 for each dart in them, and a 0.4s stun.' },
          { tag: 'damage', label: 'Jump', detail: 'Enemies and protestors within 125px take 8 (protestors 16) and the same stun.' },
        ],
      },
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
      upgrade: {
        basics: 'Air Support: the helicopter that dropped you off stays overhead.',
        effects: [
          { tag: 'control', label: 'Searchlight', detail: 'A 78px light that chases your cursor. Enemies in it are slowed 15%, and your revolutionaries go for them and leave you alone.' },
          { tag: 'damage', label: 'Strafing run', detail: 'Press Q again: Martial Law ends, and 16 rounds rake a 440px line through the light. 9 each, up to 50% more the earlier you call it.' },
        ],
      },
    },
  },

  mastery: {
    'authority-rap-sheet': {
      basics: 'Enemies earn heat for breaking the law, and heat is wanted stars. The more stars, the more police. They shoot, they can be shot, and they never hurt you.',
      effects: [
        { tag: 'utility', label: 'Offences', detail: 'Hitting you, a protestor or an officer: 1 heat (each at most every 0.8s). Attacking inside your gas: 1.5. Killing an officer: 2. An ultimate: 4.' },
        { tag: 'utility', label: 'Stars', detail: 'At 2, 5, 9, 14 and 20 heat. After 6s without an offence, 1 heat a second wears off.' },
        { tag: 'summon', label: '1 and 2 stars', detail: 'One beat cop, then two, arriving by squad car. 32 health, 4 a shot.' },
        { tag: 'summon', label: '3 stars', detail: 'A SWAT van brings two troopers: 60 health, bursts of three for 3 each.' },
        { tag: 'summon', label: '4 stars', detail: 'A police helicopter circles them: 90 health, bursts of five for 3 each.' },
        { tag: 'summon', label: '5 stars', detail: 'A heavy trooper: 150 health, takes 40% less damage, a slow minigun.' },
        { tag: 'debuff', label: 'Wanted', detail: 'Each star makes your slows 10% stronger on them and your stuns 8% longer.' },
      ],
    },
    'authority-embolden': {
      basics: 'Bash your baton on your shield. Red energy rolls out over 260px and makes everything in it angry, whoever\'s side it is on.',
      cast: 'C. 14s cooldown. Lasts 6s.',
      effects: [
        { tag: 'buff', label: 'You', detail: '30% more damage, 35% faster.' },
        { tag: 'cost', label: 'Everything else', detail: 'Protestors, police, teammates and enemies in reach are 35% faster too. No damage for them.' },
      ],
    },
  },
};

export default authority;
