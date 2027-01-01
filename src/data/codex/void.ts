import { ElementCodex } from '../AbilityCodex';

/**
 * Void — a tower defence of dark fish round a crystal.
 *
 * Verified against `src/elements/void.ts`, `kits/VoidKit.ts`, `kits/VoidShoal.ts` and `data/VoidSigils.ts` (every fish's
 * numbers); the rest are constants at the top of the kit. No mastery yet.
 */
const voidCodex: ElementCodex = {
  identity:
    'Nothing can hurt the Void itself: its health is in a shadow crystal on its own side of the arena. Kill enemy shots to '
    + 'earn remnant, spend it on fish that guard the crystal, then flood the arena and send them all at the enemy.',

  passives: [
    {
      name: 'Dark Domain',
      emoji: '🔮',
      basics:
        'Your body cannot be hurt, and enemy shots pass through it. Everything that hits your crystal hurts you instead. '
        + 'The crystal stands in a pool of goop that slows enemies and their shots.',
      effects: [
        { tag: 'utility', label: 'Crystal', detail: 'Takes full damage from shots, blasts and brawlers. On your side wall, half way up.' },
        { tag: 'control', label: 'Goop', detail: '221 round the crystal. Enemies move at 25% speed in it, their shots at 10%.' },
        { tag: 'utility', label: 'Against husks', detail: 'In Invasion and the mine your body can be hurt, and the crystal, goop and fish travel with you.' },
      ],
    },
    {
      name: 'Void-Bound',
      emoji: '🐟',
      basics:
        'Pick four sigils in Customize. Each is a void fish you can call with Awaken: Snapper, Barracuda, Eel, Pufferfish, '
        + 'Jellyfish or Thrasher, and seven more from the void shop (E+).',
      effects: [
        { tag: 'summon', label: 'Prices', detail: 'Snapper 8, Pufferfish 12, Barracuda 14, Eel 20, Jellyfish 20, Thrasher 60 remnant.' },
        { tag: 'summon', label: 'Void shop', detail: 'Piranha 4, Icefish 14, Lionfish 16, Frog 18, Porpoise 26, Nurse Shark 30, Whale 80 remnant.' },
      ],
    },
    {
      name: 'Remnant',
      emoji: '🟣',
      basics: 'Killing an enemy shot gives remnant, more for a stronger shot. Fish and Age of Destruction spend it.',
      effects: [
        { tag: 'utility', label: 'Bar', detail: 'Holds 100. You start with 35.' },
        { tag: 'utility', label: 'Pay', detail: '2 to 9 a shot, by its damage. Abyss Slash gives 1.5 for each enemy it hits. Husks pay 4 to 10 when they die.' },
      ],
    },
  ],

  abilities: {
    'void-slash': {
      basics: 'Swing a dark sickle in front of you. It cuts enemies and the shots in its way.',
      cast: 'Click (hold to keep swinging). 0.38s cooldown.',
      effects: [
        { tag: 'damage', label: 'Slash', detail: '6 damage, reaching 105. Takes 6 off every shot it touches.' },
      ],
      upgrade: {
        basics: 'Inner Decay: stand inside an enemy and decay fills. The more you have, the harder and faster you swing.',
        effects: [
          { tag: 'buff', label: 'Decay', detail: 'Full in 4s inside an enemy, gone in 2s outside.' },
          { tag: 'damage', label: 'At full', detail: '+80% slash damage and 40% less cooldown.' },
        ],
      },
    },
    'void-awaken': {
      basics: 'Call your picked sigil\'s fish where you stand. It guards that spot and attacks enemy shots. Only works inside your goop.',
      cast: 'E. Right-click changes sigil; hold E and let go over one to pick and call it. No cooldown, costs the sigil\'s remnant.',
      effects: [
        { tag: 'summon', label: 'Fish', detail: 'Nothing can hurt them while they guard. Each has its own attack. Hover one in Customize to read it.' },
        { tag: 'utility', label: 'Room', detail: 'Room for 10 around the crystal; big fish take more. A new one pushes out the oldest.' },
      ],
      upgrade: {
        basics: 'Void Market: opens the void shop in Customize, with seven more fish. Winning a fight as Void corrupts its crate, and void crystals come out.',
        effects: [
          { tag: 'utility', label: 'Crystals', detail: '3-5 from a common crate, 5-8 rare, 9-13 epic, 18-26 legendary.' },
          { tag: 'summon', label: 'Prices', detail: 'Piranha 10, Icefish 20, Lionfish 25, Nurse Shark 30, Frog 30, Porpoise 40, Whale 60 crystals.' },
        ],
      },
    },
    'void-cloak': {
      basics: 'Move faster and drag a trail of shadow behind you. The trail slows and hurts enemies and wears down their shots.',
      cast: 'R. 11s cooldown.',
      effects: [
        { tag: 'utility', label: 'Speed', detail: '+40% for 4s.' },
        { tag: 'control', label: 'Trail', detail: 'Lasts 2.5s. Enemies in it are 35% slower and take 3 every 0.5s.' },
        { tag: 'utility', label: 'Shots', detail: 'Go at 40% speed in it and lose 4 damage a second.' },
      ],
      upgrade: {
        basics: 'Vacuum Fill: press R again to end the cloak and pull enemies into you. They cannot move away until it lets go.',
        effects: [
          { tag: 'control', label: 'Pull', detail: 'Everyone within 320, held for 2.5s.' },
        ],
      },
    },
    'void-age': {
      basics: 'Your mouth bursts into tentacles and sprays a stream of remnant for as long as you hold it and can pay for it.',
      cast: 'Hold F. 0.7s cooldown. Burns 14 remnant a second, and needs 6 to start.',
      effects: [
        { tag: 'damage', label: 'Stream', detail: '4 damage every 0.11s, reaching 330.' },
        { tag: 'utility', label: 'Shots', detail: 'Takes 3 off every shot in it each time. These pay half remnant.' },
      ],
      upgrade: {
        basics: 'Grasping Maw: the tentacles grab enemies you spray and keep them right in front of you.',
        effects: [
          { tag: 'control', label: 'Grab', detail: 'Within 210, three at most, for as long as you spray.' },
          { tag: 'cost', label: 'Snapping', detail: 'They break after 45 damage: shots that hit them, or anything that hits your body. No new grab on that enemy for 1.6s.' },
        ],
      },
    },
    'void-sea': {
      basics:
        'A wave of void goo crosses the arena and carries the enemy to the far wall. In the sea your fish leave their posts '
        + 'and swim at the enemy to blow themselves up on them. The enemy has to kill them first.',
      cast: 'Q. Ultimate.',
      effects: [
        { tag: 'damage', label: 'Wave', detail: '8 damage.' },
        { tag: 'control', label: 'Sea', detail: '18s. Enemies move at 20% speed. It drains early once no fish are left.' },
        { tag: 'summon', label: 'Shoal', detail: 'Each fish has its own health, speed and bite. Survivors swim home after.' },
      ],
      upgrade: {
        basics: 'Return to Void: in the sea every fish turns into a dark form that is harder to stop.',
        effects: [
          { tag: 'summon', label: 'Dark forms', detail: 'One per kind, listed with each fish in Customize.' },
        ],
      },
    },
  },
};

export default voidCodex;
