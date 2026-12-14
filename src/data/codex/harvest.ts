import { ElementCodex } from '../AbilityCodex';

/**
 * Harvest — a cultist in a wendigo skull who farms the arena.
 *
 * Numbers come from the constants at the top of `kits/HarvestKit.ts`. No upgrades, mastery or
 * perks yet.
 */
const harvest: ElementCodex = {
  identity:
    'A cultist in a wendigo skull hung with charms, carrying a small ritual knife. It sows the arena with seeds, '
    + 'mutates what grows, harvests it for pollen, and uses the pollen to bleed and haunt whoever it sticks to.',

  passives: [
    {
      emoji: '🌱',
      name: 'The Garden',
      basics:
        'Seeds that do not hit an enemy plant themselves and grow through three stages. A bar under each plant shows '
        + 'how close the next stage is. Enemy area attacks destroy plants. You can have 16 plants (5 sanguine); the oldest goes when you plant more.',
      effects: [
        { tag: 'utility', label: 'Purple and red', detail: 'Stage 2 after 6s, stage 3 after 9s more.' },
        { tag: 'utility', label: 'Sanguine', detail: 'Stage 2 after 14s, stage 3 after 18s more; every point of damage an enemy takes is 0.22s of growth.' },
        { tag: 'utility', label: 'Feeding', detail: 'A seed that lands on one of your plants gives it 1.5s of growth instead.' },
      ],
    },
    {
      emoji: '🩸',
      name: 'Sanguine Seeds',
      basics:
        'Dropped when your knife hits a pollinated enemy, or when the Being of Shadows bites one. Black, with blood-red veins. '
        + 'They are the only thing that charges the Egg of Fate.',
      effects: [
        { tag: 'utility', label: 'Stage 1', detail: 'Grows faster the more damage enemies take.' },
        { tag: 'heal', label: 'Stage 2', detail: 'Walk over it to heal 14. 5s cooldown.' },
        { tag: 'buff', label: 'Stage 3', detail: 'A red thread to your plants within 170px doubles their growth, and one to you within 260px heals 3 a second.' },
      ],
    },
    {
      emoji: '🌫️',
      name: 'Pollen',
      basics:
        'An enemy touched by a pollen spore is pollinated for 14s. Fog rolls in round the edges of their screen, and '
        + 'hands, eyes and figures show in it. Pollen does no damage: it is what Ritual and Harvest need.',
      effects: [
        { tag: 'debuff', label: 'Pollinated', detail: '14s, refreshed by each new spore.' },
      ],
    },
  ],

  abilities: {
    'hrv-sow': {
      basics:
        'Throw a purple seed toward your cursor. It hurts the first enemy it hits on the way. If it hits nobody it plants itself where it lands.',
      cast: 'Click (hold to keep throwing). 0.7s. 460px.',
      effects: [
        { tag: 'damage', label: 'Seed', detail: '12 to the first enemy in its path.' },
        { tag: 'area', label: 'Stage 2', detail: 'Thorns: 5 every 0.6s to enemies walking over it.' },
        { tag: 'damage', label: 'Stage 3', detail: 'Also lashes the nearest enemy within 100px for 8, every 1.1s.' },
      ],
    },
    'hrv-mortar': {
      basics:
        'The skull leans back and a gaping mouth launches 5 red seeds toward your cursor, scattered. Each explodes where it '
        + 'lands. A seed whose blast hits nobody plants itself.',
      cast: 'E. 8s cooldown. 480px.',
      effects: [
        { tag: 'damage', label: 'Barrage', detail: '5 seeds, 9 each in a 48px blast, scattered up to 85px from the cursor.' },
        { tag: 'damage', label: 'Stage 2', detail: 'Landmine: 16 in 62px when an enemy steps on it, then reloads for 5s.' },
        { tag: 'area', label: 'Stage 3', detail: 'Also bursts for 7 in 105px every 2.2s while an enemy is in range.' },
      ],
    },
    'hrv-ritual': {
      basics:
        'Stab the ground with your knife. Your plants within the ring mutate into amalgams: they keep their stage, stop '
        + 'growing, and last 30s. A pollinated enemy in the ring cracks in half and cannot move while long black hands climb '
        + 'out of the crack; then the Mimic crawls out and hides in the dark. For 20s the enemy sees only a flashlight '
        + 'beam, and the Mimic rushes them from the dark. It stops while the beam is on it and comes on again when the beam moves away. You look like a grinning black demon '
        + 'to them, and their light on you only makes you faster. The Egg of Fate in the ring hatches.',
      cast: 'R. 9s cooldown. 160px ring.',
      effects: [
        { tag: 'summon', label: 'Purple amalgam', detail: 'A bloom that spits thorns. Level 1: one thorn, 6, every 1.3s. Level 2: two heads, two thorns. Level 3: bursts of 7 thorns of 2. 340px.' },
        { tag: 'summon', label: 'Red amalgam', detail: 'A mortar, every 3.2s, 430px. Level 1: 10 in 50px. Level 2: 15 in 68px. Level 3: flaming saws stay 2.5s, 3 every 0.3s.' },
        { tag: 'summon', label: 'Sanguine amalgam', detail: 'Walks at enemies who are not looking at it and claws for 7. Level 2: bursts of 4 slashes of 4. Level 3: faster, +40% damage to amalgams within 130px, and a slash for 10 around itself every 4s.' },
        { tag: 'control', label: 'Mimic', detail: '2.2s unable to move, then 20s of torment. Each time it catches them: 16 and a jumpscare.' },
        { tag: 'buff', label: 'Lit up', detail: '+35% move speed while the tormented enemy\'s flashlight is on you.' },
      ],
    },
    'hrv-reap': {
      basics:
        'Dash forward with your knife. Enemies you hit are cut, jumpscared, and walk away from you in fear. Each of your '
        + 'purple or red plants you hit is harvested back to a shoot and throws pollen spores ahead of you; spores that hit '
        + 'nobody linger for 5s. Hitting a pollinated enemy also drops a sanguine seed.',
      cast: 'F. 6s cooldown. 170px dash.',
      effects: [
        { tag: 'damage', label: 'Knife', detail: '14.' },
        { tag: 'control', label: 'Fear', detail: 'The enemy walks away from you for 3s.' },
        { tag: 'utility', label: 'Spores', detail: '3, 4 or 5 by the plant\'s stage.' },
      ],
    },
    'hrv-egg': {
      basics:
        'A large black egg arrives in the middle of the arena. Sanguine plants charge it, one point a second per stage; '
        + 'nothing else does. It does nothing until a Ritual hatches it. The Being of Shadows stands in a pool of black '
        + 'where the egg was. It slashes enemies near it, and every few seconds reaches out and grabs one: they must mash '
        + 'Space to break free, or it takes a bite out of them and a sanguine seed drops.',
      cast: 'Q (ultimate, charged by damage). One egg at a time.',
      effects: [
        { tag: 'utility', label: 'Levels', detail: 'Level 2 at 20 charge, level 3 at 55. The Being lasts 12s, 18s or 26s.' },
        { tag: 'control', label: 'Grab', detail: 'Every 5.5s, up to 430px. 8 presses in 2.4s to escape.' },
        { tag: 'damage', label: 'Bite', detail: '22, and a sanguine seed where the enemy stands.' },
        { tag: 'damage', label: 'Slash', detail: '9 to an enemy within 170px, every 1.5s.' },
      ],
    },
  },
};

export default harvest;
