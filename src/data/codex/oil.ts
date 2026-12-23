import { ElementCodex } from '../AbilityCodex';

/**
 * Oil — an industrial kit. Nothing it owns is cast at the enemy; it is built, driven or
 * detonated, and the drones are both the ammunition and the resource.
 *
 * Verified against `src/elements/oil.ts`, `kits/OilKit.ts`, the oil block of `data/Upgrades.ts`,
 * the Bio Fuel and Gasoline perks, and `data/Mastery.ts`.
 */
const oil: ElementCodex = {
  identity:
    'Machinery rather than magic. Oil fights through hardware it has to build first — a swarm of '
    + 'quadcopters that are simultaneously its damage, its ammunition and (with mastery) its '
    + 'turret — plus barrels of crude that roll, spill and burn. It is the only element in the tier '
    + 'whose opening thirty seconds are spent constructing rather than attacking.',

  passives: [
    {
      emoji: '🛩️',
      name: 'The Drone Swarm',
      basics:
        'The resource everything else spends. Up to 6 drones for a player, 4 for an AI, held on orbit '
        + 'indefinitely, each carrying a magazine of 3 shots — a drone at zero shots is destroyed on the '
        + 'spot, so the swarm is ammunition rather than a permanent escort. Every Drone Command volley '
        + 'costs 1 shot from every drone at once and Drone Destroy consumes a whole drone. Scrap from the '
        + 'Shredder rebuilds them: walk over a pile and a drone is built on the spot.',
      effects: [
        { tag: 'resource', label: 'The cap', detail: '6 drones for a player, 4 for an AI. Held on orbit indefinitely until spent.' },
        { tag: 'resource', label: 'Magazines', detail: '3 shots each. A drone at zero shots is destroyed on the spot — the swarm is consumable, not a permanent escort.' },
        { tag: 'utility', label: 'What spends them', detail: 'Every Drone Command volley costs 1 shot from every drone at once. Drone Destroy consumes a whole drone; the mastery Turret takes all of them.' },
        { tag: 'summon', label: 'Scrap', detail: 'A Shredder pile (25% per shredded shot) builds 1 drone the moment you walk over it, and is pulled in from 90px.' },
      ],
      notes: [
        'The Bio Fuel perk raises every magazine to 5 shots, which is 67% more volleys out of the same build-up.',
        'With Oil Mastery you choose what kind of drone gets built — see Drone Fleet.',
      ],
    },
    {
      emoji: '🛢️',
      name: 'Oil Puddles and Oily',
      basics:
        'The floor half of the kit. A puddle is 60px in radius and stands 18 seconds, left by rolling '
        + 'barrels every 80px, by every barrel detonation (two extra), by every Drone Destroy, by the '
        + 'Shredder (50% per shot) and by a Train Morph every 2s. '
        + 'Standing in one applies Oily for 8 seconds, refreshed while you stay. A lit puddle deals 2 '
        + 'damage every 0.3s — about 6.7 a second — and sets Burning, which is 3 damage every 0.5s for 5 '
        + 'seconds, 30 in total. Lighting a puddle halves whatever life it had left: twice as hot for '
        + 'half as long. Shooting an Oily enemy with a drone laser burns the coat straight off them and '
        + 'Burns them too.',
      effects: [
        { tag: 'area', label: 'The spill', detail: '60px radius, standing 18s. Left by rolling barrels every 80px, by every barrel detonation (2 extra), by every Drone Destroy blast (1), by the Shredder (50% per shredded shot), and by a Train Morph every 2s.' },
        { tag: 'debuff', label: 'Oily', detail: 'Standing in a puddle applies Oily for 8s, refreshed continuously while you stay in it.' },
        { tag: 'dot', label: 'Ignited puddles', detail: 'A lit puddle deals 2 damage every 0.3s to anyone inside — about 6.7 a second — and sets them Burning. Your Arm Laser lights every one of your own puddles its beam crosses; drone lasers and detonated barrels light them too. Lighting a puddle with a laser halves whatever lifetime it had left: it burns twice as hot for half as long.' },
        { tag: 'dot', label: 'Burning', detail: '3 damage every 0.5s for 5s — 30 total. Applied by stepping in a lit puddle, or by shooting an Oily enemy with a drone laser, which burns the coat straight off them.' },
      ],
      notes: [
        'Setting your own puddles alight is one of the four Oil Mastery requirements (100 ignites).',
        'Puddles belong to whoever spilled them. Your own never coat or burn you.',
      ],
    },
  ],

  abilities: {
    'drone-command': {
      basics:
        'Two buttons. Hold Click to fire the laser gun strapped to your right hand: a hitscan shot every '
        + '110ms for 2 damage, out to your cursor (560px at most) or the first enemy across the line. Every shot adds heat, and '
        + 'about 2.4s of held fire tops the gauge out — the gun overheats and locks for 2.2s while it vents. '
        + 'Let go early and it cools (from 0.22s after the last shot). Right-click runs the drones: hold it '
        + 'to build them — the first 0.5s in, then one a second to the cap — or release inside 300ms to fire '
        + 'a volley: 3 damage per drone within 40px of the cursor, so a full six is 18 on one point, at the '
        + 'cost of one shot from every drone whether or not it hit. Drone beams destroy enemy projectiles '
        + 'within 14px of their path, set your own puddles alight within 20px, and strip the coat off an '
        + 'Oily enemy within 40px to Burn them for 5 seconds. A beam crossing your rolling barrel (24px) '
        + 'blows it up burning, flinging 5 lit puddles around it. Volleys are 1 second apart. With no drones '
        + 'up, a right-click tap while a barrel is rolling detonates the barrel instead.',
      cast: 'Hold Click to fire the arm laser. Right-click held past 300ms builds drones; released under 300ms it is a volley — or, with no drones, detonates a rolling barrel.',
      effects: [
        { tag: 'damage', label: 'Arm laser', detail: '2 damage per hitscan shot, one every 110ms (≈18 per second held). Stops at the cursor (560px at most), the first enemy, or the wall.' },
        { tag: 'resource', label: 'Heat', detail: '+4.6% per shot; full after 22 shots. Cools 50% a second once the trigger has been off 0.22s.' },
        { tag: 'cost', label: 'Overheat', detail: 'At full heat the gun locks for 2.2s while the gauge drains.' },
        { tag: 'summon', label: 'Building (RMB)', detail: 'First drone 0.5s into the hold, then one every 1s, to the cap of 6.' },
        { tag: 'damage', label: 'The volley (RMB)', detail: '3 damage per drone within 40px of the cursor. All six firing at once is 18 on a single point.' },
        { tag: 'resource', label: 'Volley cost', detail: '1 shot from every drone, spent whether or not the beam hit anything. A 3-shot fleet is three volleys.' },
        { tag: 'utility', label: 'Point defence', detail: 'Enemy projectiles within 14px of any drone beam\'s path are destroyed outright.' },
        { tag: 'dot', label: 'Ignition', detail: 'A drone beam landing within 20px of one of your own puddles sets it alight. One landing within 40px of an Oily enemy strips the coat and Burns them for 5s.' },
        { tag: 'utility', label: 'Volley cadence', detail: '1s between volleys, enforced only when you actually had drones to fire.' },
        { tag: 'damage', label: 'Shooting the barrel', detail: 'A drone beam passing within 24px of your rolling barrel detonates it (20 damage, 50px), lights both scatter puddles and flings 5 more lit puddles 80–150px out.' },
        { tag: 'utility', label: 'Barrel detonator', detail: 'With 0 drones up, a right-click tap with a barrel in play blows the barrel: a bigger blast with an oil pillar, a 220ms shake, and both scatter puddles lit.' },
      ],
      upgrade: {
        basics:
          'The arm laser cooks off with a bang: when it overheats it explodes round you for 16 damage in '
          + 'a 110px radius. A drone that reaches 0 shots is no longer discarded: it flies to the cursor over '
          + '0.4s and detonates for 5 damage in a 60px radius. Orbiting drones also deal 5 melee damage to '
          + 'anything that touches them, once a second each.',
        effects: [
          { tag: 'damage', label: 'Overheat blast', detail: '16 damage to every enemy within 110px of you when the arm laser overheats. The lockout still applies.', requiresUpgrade: 'click' },
          { tag: 'damage', label: 'Spent-drone bomb', detail: 'A drone that hits 0 shots flies to the cursor over 0.4s and detonates for 5 damage in a 60px radius rather than being discarded.', requiresUpgrade: 'click' },
          { tag: 'damage', label: 'Contact damage', detail: 'Orbiting drones deal 5 melee damage to an enemy that touches them, on a 1s cooldown per drone.', requiresUpgrade: 'click' },
        ],
      },
      notes: [
        'With Runaway Shredder (F+) a beam that hits your Shredder starts it driving at the enemy.',
        'Because a volley costs a shot from every drone regardless of hits, a six-drone fleet fired at nothing is a third of your ammunition gone.',
        'The laser and the drones are separate buttons: you can build drones on RMB, then hose with the laser between volleys.',
      ],
    },

    'barrel-roll': {
      basics:
        'Rolls a barrel from you toward the cursor at 300 px/s, leaving a 60px puddle every 80px of '
        + 'travel. It detonates for 20 damage in a 50px radius with a 150ms shake and two more puddles '
        + 'scattered within 25px — set off by touching an enemy, reaching a wall, or being hit by an '
        + 'enemy projectile — or shot by one of your drone lasers, which sets it off burning and flings 5 lit '
        + 'puddles round the blast. 3s cooldown, and '
        + 'casting again while one is rolling blows the old one first.',
      cast: 'E, aimed at the cursor. Casting again while one is rolling detonates the old barrel first.',
      effects: [
        { tag: 'damage', label: 'Detonation', detail: '20 damage in a 50px radius, plus a 150ms camera shake.' },
        { tag: 'summon', label: 'The spill', detail: 'One 60px puddle every 80px of travel, plus 2 more scattered within 25px of the blast.' },
        { tag: 'movement', label: 'Travel', detail: '300 px/s in a straight line from the caster toward the cursor.' },
        { tag: 'cost', label: 'What sets it off', detail: 'Touching an enemy (within 30px), reaching a wall, or being hit by an enemy projectile (within 30px).' },
        { tag: 'dot', label: 'Shot by a drone', detail: 'A drone laser within 24px detonates it burning: both scatter puddles lit and 5 more lit puddles flung 80–150px out.' },
        { tag: 'utility', label: 'Availability', detail: '3s cooldown.' },
      ],
      upgrade: {
        basics:
          'You ride it. Glued to the drum at its 300 px/s with WASD doing nothing, steering toward the '
          + 'cursor at 150° a second so it curves rather than snapping. Release E to drop off — or hit a '
          + 'wall or the enemy, which detonates the barrel underneath you.',
        effects: [
          { tag: 'movement', label: 'The ride', detail: 'You are glued to the barrel and carried at its 300 px/s. WASD does nothing — the barrel is the only thing moving you.', requiresUpgrade: 'e' },
          { tag: 'movement', label: 'Steering', detail: 'The barrel turns toward the cursor at 150° per second while ridden, so it curves rather than tracking instantly.', requiresUpgrade: 'e' },
          { tag: 'cost', label: 'Getting off', detail: 'Releasing E drops you. So does hitting a wall or the enemy — which detonates the barrel underneath you.', requiresUpgrade: 'e' },
        ],
      },
      notes: [
        'The ridden barrel is drawn under the fighters rather than over them, so the rider is always visible on top of it.',
        'A ridden barrel still spills every 80px, so a long ride paints a lane of oil for the drones to light afterwards.',
      ],
    },

    'drone-destroy': {
      basics:
        'Sends one drone from its orbit to the cursor over 500ms whatever the distance, arriving for 20 '
        + 'damage in a 60px radius with a 120ms shake, and leaves a 60px oil puddle where it blew. It costs '
        + 'the whole drone and any shots it still had. Refuses to cast with no drones, always takes the most recently built one, 3s cooldown.',
      cast: 'R at the cursor. Refuses to cast with no drones. The drone taken is the most recently built one.',
      effects: [
        { tag: 'damage', label: 'Impact', detail: '20 damage in a 60px radius on arrival, with a 120ms camera shake.' },
        { tag: 'summon', label: 'Wreck', detail: 'The blast leaves 1 oil puddle (60px) at the impact point.' },
        { tag: 'movement', label: 'The run', detail: '500ms of flight from the drone\'s orbit position to the cursor, whatever the distance.' },
        { tag: 'resource', label: 'Cost', detail: 'One whole drone, destroyed. Its remaining shots are lost with it.' },
        { tag: 'utility', label: 'Availability', detail: '3s cooldown.' },
      ],
      upgrade: {
        basics:
          'The run now empties the magazine on the way in: after a 340ms charge, 4 damage per remaining '
          + 'shot fired at the live cursor 90ms apart — 12 extra from a full drone, 20 from a Bio Fuel one '
          + '— and the crash itself becomes 5 × its shots + 5, so 20 from a full drone, 30 from a five-shot '
          + 'one and still 5 from an empty one. The drone tracks your cursor throughout, so both the volley '
          + 'and the crash can be re-aimed mid-run.',
        effects: [
          { tag: 'damage', label: 'The dump', detail: '4 damage per remaining shot, fired at the live cursor 90ms apart after a 340ms charge. A full 3-shot drone is 12 extra damage; a Bio Fuel drone is 20.', requiresUpgrade: 'r' },
          { tag: 'damage', label: 'Scaled blast', detail: 'The detonation becomes 5 × (shots it had) + 5 — 20 damage from a full 3-shot drone, 30 from a 5-shot one, and still 5 from an empty one.', requiresUpgrade: 'r' },
          { tag: 'utility', label: 'Live tracking', detail: 'The drone keeps following your cursor through the whole sequence, so both the volley and the crash can be re-aimed mid-run.', requiresUpgrade: 'r' },
          { tag: 'damage', label: 'Bruiser overclock', detail: 'With Drone Fleet on Bruisers the drone flies to the cursor, throws 5 punches (6 damage each, 48px) over 0.55s, then explodes for the scaled blast.', requiresUpgrade: 'r' },
        ],
      },
      notes: [
        'With Overclock a full drone is worth 32 damage rather than 20, so the upgrade is a straight 60% increase on a fully loaded launch.',
        'With the Gasoline perk a Blast-Drone launched this way hits for 40 instead of 20, and a Drone-Prime pulls out of the run and flies home — the blast lands, the airframe survives.',
      ],
    },

    'shield-gen': {
      basics:
        'Throws a wood-chipper Shredder up to 150px toward the cursor (at least 60px out). Once it lands '
        + 'it stands for 5 seconds and shreds every enemy projectile that touches its 60×36px box. Each '
        + 'shredded shot has a 50% chance to spill a 60px oil puddle out of the chute and a 25% chance to '
        + 'drop a pile of scrap; walking over scrap (pulled in from 90px) builds a drone on the spot. '
        + '12s cooldown, and a second throw replaces the first.',
      cast: 'F toward the cursor. Only one Shredder at a time.',
      effects: [
        { tag: 'shield', label: 'Shredding', detail: 'Every enemy projectile touching the 60×36px box is destroyed, for the 5s it stands.' },
        { tag: 'summon', label: 'Oil out', detail: '50% chance per shredded shot to spill a 60px oil puddle behind it.' },
        { tag: 'summon', label: 'Scrap', detail: '25% chance per shredded shot to drop a scrap pile (10s). Walk over it for 1 instant drone (up to the 6 cap).' },
        { tag: 'utility', label: 'Availability', detail: '12s cooldown. Thrown 60–150px.' },
      ],
      upgrade: {
        basics:
          'Hit it with a drone laser and it starts driving at the nearest enemy at 150 px/s for 5 seconds, '
          + 'chewing up anyone it reaches for 5 damage every 0.3s along with their projectiles, then parks '
          + 'for 5 more seconds. Every oil puddle of yours it drives over, and every drone laser that hits it '
          + 'while it drives, adds 3 seconds of driving (capped at 15s ahead).',
        effects: [
          { tag: 'movement', label: 'Runaway', detail: 'A drone laser within 28px starts it driving at the nearest enemy at 150 px/s for 5s, then it parks for 5s more.', requiresUpgrade: 'f' },
          { tag: 'damage', label: 'Chewing', detail: '5 damage every 0.3s to enemies within 42px while it drives — about 17 a second.', requiresUpgrade: 'f' },
          { tag: 'buff', label: 'Fuel', detail: '+3s of driving per oil puddle of yours it drives over, and per drone laser that hits it while driving (capped at 15s ahead).', requiresUpgrade: 'f' },
        ],
      },
      notes: [
        'Shredding enemy projectiles is one of the four Oil Mastery requirements (200 shots).',
        'The AI throws one into the line of fire between itself and you.',
      ],
    },

    'train-morph': {
      basics:
        'You become a train on rails for 7 seconds: a constant 200 px/s in whichever of the four cardinal '
        + 'directions you last pressed, unable to stop, cancel or travel diagonally. The head deals 8 damage '
        + 'within 28px on a shared 0.5s cooldown, every wagon 3 within 20px on its own 0.5s timer, and a '
        + 'puddle drops off the tail every 2 seconds. Drive the locomotive over any other puddle of yours to '
        + 'slurp it up: +1s, +10% speed (to ×2.0) and +20% damage (to ×3.0) per puddle. The train never '
        + 'drinks its own spill. 30s cooldown, counted from when the train ends.',
      cast: 'Q. WASD snaps to the four cardinal directions; there is no way to stop or cancel. The cooldown starts when the train ends.',
      effects: [
        { tag: 'movement', label: 'On rails', detail: 'A constant 200 px/s in whichever of the four directions you last pressed.' },
        { tag: 'utility', label: 'Duration', detail: 'Always 7s, plus 1s per puddle slurped.' },
        { tag: 'damage', label: 'The locomotive', detail: '8 damage within 28px of the head, on a shared 0.5s cooldown.' },
        { tag: 'damage', label: 'Every wagon', detail: '3 damage within 20px of each segment, each on its own independent 0.5s cooldown.' },
        { tag: 'summon', label: 'Spillage', detail: 'One oil puddle off the tail every 2s. The train never slurps these.' },
        { tag: 'buff', label: 'Slurping', detail: 'Each of your other puddles the head runs over: +1s, +10% speed (to ×2.0), +20% damage (to ×3.0).' },
        { tag: 'utility', label: 'Availability', detail: '30s cooldown, counted from the moment the train ends.' },
      ],
      upgrade: {
        basics:
          'Convoy: the same number of cars, but three are special. The last car is always an Oil Car, '
          + 'leaking a puddle every 1.5s. Two more (the 1st and 3rd wagons) are rolled from three: a Gunner '
          + 'Car firing a 3-damage drone laser every 0.55s at the nearest enemy within 420px, a Shredder Car '
          + 'that shreds projectiles within 34px (same puddle/scrap odds) and drops scrap every 3.5s, and a '
          + 'Rocket Car firing a 14-damage missile every 2.4s at anyone within 900px. Car damage scales '
          + 'with slurping.',
        effects: [
          { tag: 'summon', label: 'Oil Car', detail: 'Always the last car. Leaks an oil puddle every 1.5s.', requiresUpgrade: 'q' },
          { tag: 'damage', label: 'Gunner Car', detail: 'A drone laser every 0.55s at the nearest enemy within 420px, 3 damage (scaled by the train multiplier).', requiresUpgrade: 'q' },
          { tag: 'shield', label: 'Shredder Car', detail: 'Shreds enemy projectiles within 34px (50% puddle, 25% scrap each), and drops scrap every 3.5s anyway.', requiresUpgrade: 'q' },
          { tag: 'damage', label: 'Rocket Car', detail: 'A long-range missile every 2.4s at an enemy within 900px: 14 damage in 64px (scaled).', requiresUpgrade: 'q' },
          { tag: 'utility', label: 'The roll', detail: '2 of the 3 specials per run, in random order.', requiresUpgrade: 'q' },
        ],
      },
      notes: [
        'Slurping puddles is one of the four Oil Mastery requirements (60 puddles), and running enemies down with the train is another (50 kills).',
        'A barrel rolled ahead of the train is a fuel line: every puddle it leaves is another second and more damage.',
      ],
    },
  },

  perks: {
    'bio-fuel': {
      basics:
        'Magazines go from 3 shots to 5, which is 67% more volleys out of the same building time. It '
        + 'compounds with Overclock: a full drone dumps 20 damage of bullets instead of 12 and detonates '
        + 'for 30 instead of 20.',
      effects: [
        { tag: 'resource', label: 'Bigger magazines', detail: '5 shots per drone instead of 3 — 67% more volleys out of the same time spent building.' },
        { tag: 'damage', label: 'More out of Overclock', detail: 'With R+ a full drone dumps 20 damage of bullets instead of 12, and detonates for 30 instead of 20.' },
      ],
      notes: [
        'It does not raise the 6-drone cap, only what each one is worth.',
      ],
    },
    gasoline: {
      basics:
        'Every drone rolls its kind as it is assembled: 14% Med-Drone, 14% Bash-Drone, 14% Blast-Drone, '
        + '8% Drone-Prime — a 50% chance of something special, 50% a standard airframe. 💊 Med heals you '
        + '2 HP a second while it stays on the orbit. 🥊 Bash spends its shot ramming: it drops off, '
        + 'crosses in about 0.2s, deals 10 damage in a 46px radius with a 620 shove for 220ms, and climbs '
        + 'back on station. 💣 Blast lobs a 10-damage bomb instead of a laser and doubles every '
        + 'detonation it is part of — 40 from a Drone Destroy. ⭐ Prime carries 5 shots whatever else is '
        + 'fitted and survives a Drone Destroy: it pulls out of the run, the blast still lands, and the '
        + 'airframe flies home.',
      cast: 'Nothing to press. Every drone built rolls its kind on assembly.',
      effects: [
        { tag: 'utility', label: 'The roll', detail: '14% Med-Drone, 14% Bash-Drone, 14% Blast-Drone, 8% Drone-Prime — 50% chance of a special per build, and 50% a standard airframe.' },
        { tag: 'heal', label: '💊 Med-Drone', detail: 'Heals you 2 HP per second for as long as it stays on the orbit.' },
        { tag: 'damage', label: '🥊 Bash-Drone', detail: 'Spends its shot ramming instead of firing: drops off the orbit, crosses to the mark in ~0.2s, deals 10 damage in a 46px radius with a 620 shove for 220ms, then climbs back on station.' },
        { tag: 'damage', label: '💣 Blast-Drone', detail: 'Lobs a 10-damage bomb instead of a laser, and doubles every detonation it is part of — 40 from a Drone Destroy, and twice the Overclock blast.' },
        { tag: 'resource', label: '⭐ Drone-Prime', detail: 'Carries 5 shots whatever else is fitted, and survives a Drone Destroy — it pulls out of the run, the blast still lands, and the airframe flies home.' },
      ],
    },
  },

  mastery: {
    'drone-fleet': {
      basics:
        'A dial in the bottom right (mouse wheel, or click it) sets what the workshop builds. Base '
        + 'Drones are the normal ones with saw-toothed rotors that deal 3 damage to anyone touching them '
        + '(0.4s per drone). Medi Drones fire 2-damage lasers but heal you 4 HP every 4s, and a puddle they '
        + 'shoot turns green and heals you 2 HP every 0.5s while you stand in it — it can still be lit. '
        + 'Bruiser Drones ram the cursor for 14 damage and a light shove, and sit out volleys until they are '
        + 'back. Rocket Drones carry 2 rockets (8 damage, 56px) instead of 3 lasers, and a rocket into one of '
        + 'your puddles blows it up for 12 more in 80px.',
      cast: 'Nothing to press in combat — turn the dial. The choice is kept between matches.',
      effects: [
        { tag: 'damage', label: 'Base Drones', detail: 'Rotors deal 3 damage to enemies within 26px, once every 0.4s per drone.' },
        { tag: 'heal', label: 'Medi Drones', detail: 'Lasers deal 2 instead of 3. Each heals you 4 HP every 4s. Puddles they shoot turn green and heal you 2 HP every 0.5s.' },
        { tag: 'damage', label: 'Bruiser Drones', detail: 'Ram the cursor for 14 damage in 46px with a light shove; can\'t fire again until back on station.' },
        { tag: 'damage', label: 'Rocket Drones', detail: '2 rockets per drone, 8 damage in 56px each. A rocket landing on your puddle detonates it: 12 damage in 80px.' },
      ],
      notes: [
        'Passive — no bind and no key. With the mastery on, the dial replaces the Gasoline roll.',
      ],
    },
    turret: {
      basics:
        'Bindable. Casting builds a turret where you stand out of every drone you have (at least 1) and '
        + 'seats you in it at once. It has 50 health, takes every hit meant for you, and stands 10 seconds '
        + 'or until destroyed. Hold click to fire: each drone in the rack fires its own round in turn, one '
        + 'drone every 0.6s — so 1 drone is a shot every 0.6s and 6 drones a shot every 0.1s. Standard '
        + 'drones fire 2-damage lasers, Medi lasers heal you 1, Rocket and Blast drones fire rockets, '
        + 'Bruisers fire 7-damage fists. Recast to climb out — the turret is dismantled. 20s cooldown.',
      cast: 'Bindable to R, F or Q. Cast to build it and jump in; recast to climb out.',
      effects: [
        { tag: 'resource', label: 'The cost', detail: 'Every drone you have, at least 1.' },
        { tag: 'summon', label: 'The turret', detail: '50 health, a 24px body, 10s or until destroyed. It absorbs every hit aimed at you.' },
        { tag: 'damage', label: 'Fire rate', detail: 'One round per 0.6s ÷ drones in the rack — 0.1s with a full 6.' },
        { tag: 'damage', label: 'Rounds', detail: 'Laser 2 (20px), Medi laser 1 + 1 heal, rocket 8 (56px), Bruiser fist 7 (34px) with a shove.' },
        { tag: 'cost', label: 'Rooted', detail: 'You cannot move while in it.' },
        { tag: 'utility', label: 'Availability', detail: '20s cooldown.' },
      ],
      notes: [
        'Turret lasers are drone lasers: they light puddles, blow up your barrel, and kick a Runaway Shredder into gear.',
      ],
    },
  },
};

export default oil;
