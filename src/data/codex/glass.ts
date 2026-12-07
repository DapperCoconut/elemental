import { ElementCodex } from '../AbilityCodex';

/**
 * Glass — a glass cannon that banks power (forged weapons, tempered health, embedded shards) and
 * spends it all in one rush with Glorious Purpose.
 *
 * Numbers come from the constants at the top of `kits/GlassKit.ts`. No upgrades, mastery or perks yet.
 */
const glass: ElementCodex = {
  identity:
    'A true glass cannon: a mosaic of many colours with shards drifting all round it. It spends the fight '
    + 'building power, forging glass weapons to hang at its back and tempering its health hard, and then '
    + 'spends every bit of it in one glorious rush.',

  passives: [
    {
      emoji: '🗡️',
      name: 'The Rack',
      basics:
        'Forged weapons hang at your back and do nothing until Glorious Purpose. Then your click swings them '
        + 'one after another, and each shatters after its third swing.',
      effects: [
        { tag: 'resource', label: 'Weapons', detail: 'Up to 3 carried, 3 swings each.' },
      ],
    },
  ],

  abilities: {
    'glass-blow': {
      basics:
        'Blow a random glass shape — a ball, cone, vase, star, bottle or spike — over half a second, then launch '
        + 'it. When it hits an enemy or a wall it splits into 3 shards that fly out evenly in every direction.',
      cast: 'Click (hold to keep blowing), aimed at the cursor when it launches.',
      effects: [
        { tag: 'damage', label: 'Bulb', detail: '12 damage. Blown for 0.5s, flies 640px.' },
        { tag: 'damage', label: 'Split', detail: '3 shards 120° apart, 5 damage each, flying 210px. On a wall they bounce off the way it came.' },
      ],
    },
    'glass-forge': {
      basics:
        'Blow a random glass weapon over 2 seconds. It joins the rack at your back, ready for Glorious Purpose.',
      cast: 'E. Not while the rack is full (3).',
      effects: [
        { tag: 'summon', label: 'Dagger', detail: 'A barrage of 4 slashes, 4 damage each in an 80px arc.' },
        { tag: 'summon', label: 'Blade', detail: 'A glass wave that flies 400px and pierces, 14 damage.' },
        { tag: 'summon', label: 'Mace', detail: 'A slam just ahead of you, 18 damage in a 100px circle.' },
      ],
    },
    'glass-temper': {
      basics:
        'A refining fire turns your health into tempered health. Tempered health is hard to break: it resists '
        + 'damage, and no single hit can take more than 20 of it.',
      cast: 'R.',
      effects: [
        { tag: 'shield', label: 'Temper', detail: '5 health a second becomes tempered health, for 5s (25 total). It never takes your last health point.' },
        { tag: 'shield', label: 'Tempered health', detail: 'Hits on it are cut to 60%, and it loses at most 20 to one hit — while it holds, the rest of the hit is soaked.' },
      ],
    },
    'glass-defenestrate': {
      basics:
        'Launch forward. Grab the first enemy you hit and throw them through the arena wall, which shatters like '
        + 'glass. They are gone for a moment, then fall back into the arena with two glass shards stuck in them.',
      cast: 'F, aimed at the cursor. They are thrown on along the line of your dash.',
      effects: [
        { tag: 'damage', label: 'Through the wall', detail: '14 damage as they break the wall.' },
        { tag: 'control', label: 'Thrown out', detail: 'Gone for 1.4s, then fall back in 120px from the break 0.55s later. Nothing can hit them while they are gone.' },
        { tag: 'debuff', label: 'Embedded shards', detail: '+2 shards. Each makes them take 5% more damage, with no limit, for the rest of the match.' },
      ],
    },
    'glass-purpose': {
      basics:
        'The rush. You move much faster but take more damage, and your click swings the weapons on your rack in '
        + 'turn — punches if the rack is empty. Hits you take spray glass shards, and each weapon that shatters '
        + 'becomes shards orbiting you, stabbing enemies.',
      cast: 'Q. Charged ultimate.',
      effects: [
        { tag: 'buff', label: 'Glorious Purpose', detail: '8s of 50% more speed, and 25% more damage taken.' },
        { tag: 'damage', label: 'Punch', detail: '7 damage at 70px when the rack is empty.' },
        { tag: 'damage', label: 'Shard spray', detail: 'Each hit taken throws 3 shards (5 damage each); at most one spray every 0.16s.' },
        { tag: 'damage', label: 'Orbit', detail: 'Each shattered weapon adds 3 orbiting shards: 4 damage per stab, each shard stabbing the same enemy at most every 0.45s.' },
      ],
    },
  },
};

export default glass;
