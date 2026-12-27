import { ElementCodex } from '../AbilityCodex';

/**
 * Soul — necromancy as supply chain. The element manufactures its own corpses, and the fight is
 * won by whoever has more bodies standing at the end.
 *
 * Verified against `src/elements/soul.ts`, `kits/SoulKit.ts`, the soul block of
 * `data/Upgrades.ts`, the Ward and Call of the Void perks and `data/Mastery.ts`.
 */
const soul: ElementCodex = {
  identity:
    'A summoner with no summon button. Soul plants headstones that spit out zombies hunting *you*, '
    + 'burns those zombies down with a lantern of damned wisps, and raises the corpses as Amalgams '
    + 'that fight at your side. Every zombie the lantern kills makes it hit harder, and with Soul Lord '
    + 'the kill count climbs through splitting wisps, bleeding beams and orbiting souls to a golden, '
    + 'angelic ascension. The payoff is the only genuine crew in the game — three bodies that heal, '
    + 'soak part of every hit meant for you, and can be cut down one after another by The Reaping until '
    + 'it earns a swing at the enemy itself.',

  passives: [
    {
      emoji: '⚰️',
      name: 'The Corpse Queue',
      basics:
        'A five-slot queue of bodies, newest at the front, so Arise! always raises your most recent '
        + 'kill. It starts every match empty, so every body is earned. Anything that dies near you fills it — your own grave zombies burned down by the '
        + 'Lantern, enemies you kill, Invasion husks. A corpse remembers its max HP, so raising a 200 HP '
        + 'creature gives you a 200 HP Amalgam, and Angered and variant traits carry through the queue as '
        + 'well.',
      effects: [
        { tag: 'resource', label: 'Capacity', detail: '5 corpses held. The newest goes to the front, so Arise! always raises the most recent kill.' },
        { tag: 'cost', label: 'Empty at the start', detail: 'You begin every match with no corpses. Soul Mastery\'s Corpse Prince is the only body already waiting.' },
        { tag: 'resource', label: 'What fills it', detail: 'Anything that dies near you — your own grave zombies burned down by the Lantern, enemies you killed, and Invasion husks.' },
        { tag: 'utility', label: 'It remembers', detail: 'A corpse keeps its max HP, so raising a 200 HP creature gives you a 200 HP Amalgam. Angered and variant traits carry through the queue too.' },
      ],
      notes: [
        'The queue always shows a picture of each fallen foe, so a tier 3 graveyard\'s output is readable before you raise any of it.',
      ],
    },
    {
      emoji: '🧟',
      name: 'Three Bodies',
      basics:
        'One side may have three living bodies on the field at a time, and grave zombies and '
        + 'Amalgams share the ceiling — a zombie you have not killed yet is a slot your Amalgam '
        + 'cannot use, which is the whole tension of the loop. A grave that comes due while the field '
        + 'is full simply holds its spawn and restarts its 5 second clock, so nothing banks up and '
        + 'arrives at once; Arise refuses outright and does not spend the corpse. The count is drawn '
        + 'beside the corpse queue and turns red at the ceiling.',
      effects: [
        { tag: 'resource', label: 'The ceiling', detail: '3 living bodies per side, counting grave zombies and Amalgams together.' },
        { tag: 'cost', label: 'They compete', detail: 'A grave zombie you have not killed yet occupies a slot your Amalgam cannot use. Killing them is how you make room as well as how you make corpses.' },
        { tag: 'utility', label: 'Graves hold, they do not queue', detail: 'A grave that comes due at the cap skips that spawn and restarts its 5 second clock, so nothing banks up.' },
        { tag: 'utility', label: 'Arise refuses for free', detail: 'Arise at the cap does nothing and does not spend the corpse — you lose the 3 second cooldown and nothing else.' },
      ],
      notes: [
        'The five husks a beaten Alpha breaks into, and the dead its howl calls, arrive over the ceiling. Graves and Arise simply wait until the count is back under it.',
      ],
    },
    {
      emoji: '👻',
      name: 'Amalgams',
      basics:
        'Your risen creatures: a 19px body at 115 px/s carrying the max HP of the corpse it came from. '
        + 'It bites for 8 on a 0.9s cooldown and every 4–6 seconds launches at ×2.4 speed for 0.4s to hit '
        + 'for 15. Amalgams raised from metal, earth, light or silence bodies swing instead of shooting — '
        + '6 damage within 50px every 0.8s. They can be repaired: Death Whistle restores 75% of '
        + 'their max HP outright, and Cruel Offering\'s decay clouds feed them 6 HP a second. And they '
        + 'guard you: Soul Shield passes 12% of every hit on you to each of your summons, nearest first, up to 36% across three.',
      effects: [
        { tag: 'buff', label: 'Soul Shield', detail: 'Passive: each standing summon takes 12% of every hit aimed at you — 24% with two, 36% with three.' },
        { tag: 'summon', label: 'The body', detail: 'A 19px creature moving at 115 px/s, with the max HP of whatever corpse it came from.' },
        { tag: 'damage', label: 'Bite', detail: '8 damage on a 0.9s cooldown.' },
        { tag: 'damage', label: 'Dash bite', detail: 'Every 4–6s it launches at ×2.4 speed for 0.4s and hits for 15.' },
        { tag: 'damage', label: 'Melee lineage', detail: 'Amalgams raised from metal, earth, light or silence bodies swing instead of shooting: 6 damage within 50px every 0.8s.' },
        { tag: 'utility', label: 'They can be healed', detail: 'Death Whistle restores 75% of their max HP outright, and Cruel Offering\'s decay clouds (E+) feed them 6 HP/s with the overflow becoming shield HP.' },
        { tag: 'shield', label: 'They take hits for you', detail: 'While at least one Amalgam stands, you take 20% less from every hit and the Amalgam nearest you takes that 20% instead — a faint thread flicks from you to it.' },
      ],
      notes: [
        'Dealing damage with Amalgams is one of the four Soul Mastery requirements (1000 damage), and raising them is another (200 Amalgams).',
      ],
    },
  ],

  abilities: {
    'soul-lantern': {
      basics:
        'Click throws a flaming wisp that chases your cursor. It bends toward the cursor as it moves — '
        + 'up to 7 radians a second — until it reaches it, then flies straight on; if the cursor ends up '
        + 'behind it, it gives up the chase rather than turning back, so it can never circle the mouse. '
        + 'It hits the first foe or zombie it touches for 8. Hold right click instead to charge a soul '
        + 'beam (1.2s to full) and release to fire it: a 460px line that pierces everything along it for '
        + '6 to 22 depending on charge, on a 1.5s cooldown. Every zombie the lantern family kills this '
        + 'match — wisps, beam, and the Soul Lord effects — adds 5% damage to all of it, up to ×3. Those souls strengthen The Reaping and Soul Drain too.',
      cast: 'Click for a wisp. Hold right click to charge the beam, release to fire it at the cursor.',
      effects: [
        { tag: 'damage', label: 'Wisp', detail: '8 damage to the first foe or zombie it touches. 330 px/s, 0.35s between wisps.' },
        { tag: 'utility', label: 'It follows the cursor — once', detail: 'Bends toward the live cursor until it reaches it, then flies straight. If the cursor swings more than ~100° off its heading it stops chasing instead of circling back.' },
        { tag: 'damage', label: 'Soul beam', detail: 'Right click: hold to charge (1.2s), release to fire a 460px piercing line for 6–22 by charge. Released under 15% charge it fizzles for free. 1.5s cooldown.' },
        { tag: 'dot', label: 'Soul fire', detail: 'The floor under the beam burns for 4s: 3 damage every 0.5s (×souls bonus) to foes and zombies standing in it. It never burns you or your Amalgams.' },
        { tag: 'resource', label: 'Souls', detail: 'Every zombie (grave zombies, enemy Amalgams, Invasion husks, the Alpha) killed by any lantern-family damage counts. The count shows left of the corpse queue.' },
        { tag: 'buff', label: 'It grows', detail: '+5% wisp and beam damage per kill this match, up to +200% (×3) at 40 kills.' },
      ],
      upgrade: {
        basics:
          'Soul Lord turns the kill count into a ladder of new powers, each kept for the rest of the '
          + 'match. At 5 kills a wisp that hits something bursts into 3 smaller wisps in random, evenly '
          + 'spaced directions, each carrying 40% of its damage. At 10 the beam inflicts Hemorrhage: '
          + 'whatever it hits wears a bleeding soul aura for 4s that hurts everything else within 80px '
          + 'for 3 every 0.5s (scaled by kills), and the bearer for 1. At 15 three soul orbs circle you, '
          + 'hitting whatever they touch for 5 (scaled), spinning faster with every further kill. At 25 '
          + 'you ascend: the beam charges in 0.6s, every soul ability burns gold instead of purple, every '
          + 'wisp homes on the nearest target once it is free of the cursor, and you become a golden, '
          + 'haloed, winged figure.',
        effects: [
          { tag: 'damage', label: '5 — Split', detail: 'A wisp that hits bursts into 3 shards in random, equidistant directions, each 40% of the wisp\'s damage. Shards never re-hit the thing the wisp burst on.', requiresUpgrade: 'click' },
          { tag: 'dot', label: '10 — Hemorrhage', detail: 'The beam leaves a 4s soul aura on what it hits: 3 dmg every 0.5s (×kills bonus) to everything else within 80px, and 1 to the bearer. Re-hitting refreshes it.', requiresUpgrade: 'click' },
          { tag: 'damage', label: '15 — Soul orbs', detail: 'Three orbs circle you at 48px, hitting what they touch for 5 (×kills bonus) at most every 0.6s per target. They spin faster with every kill past 15.', requiresUpgrade: 'click' },
          { tag: 'buff', label: '25 — Ascension', detail: 'Beam charges in 0.6s, wisps (and shards) home on the nearest target within 280px once free of the cursor, every soul effect turns gold, and the character turns golden with a halo and wings.', requiresUpgrade: 'click' },
        ],
      },
      notes: [
        'Your own grave zombies are both your corpse supply and your kill count — burning them down with the lantern feeds both at once.',
        'Wisps hit grave zombies on either side, so killing the enemy\'s zombies counts too (though their corpse still goes to the enemy\'s queue).',
        'Kills are counted per match and reset every round.',
      ],
    },

    'soul-arise': {
      basics:
        'Pops the front of the corpse queue and raises one Amalgam carrying that corpse\'s max HP, '
        + 'variant abilities and any Angered buff it died with. There is no cap on how many Amalgams can '
        + 'be out at once beyond the shared 3-body ceiling. 3s cooldown, and it silently does nothing '
        + 'when the queue is empty or when the field is already full — in both cases the corpse stays put.',
      cast: 'E. Pops the front of the corpse queue. Silently does nothing when the queue is empty.',
      effects: [
        { tag: 'summon', label: 'Raise', detail: 'One Amalgam, carrying the corpse\'s max HP, variant abilities and any Angered buff it died with.' },
        { tag: 'resource', label: 'Cost', detail: 'One corpse from the 5-slot queue. Refused without spending anything while you already have 3 bodies standing.' },
        { tag: 'utility', label: 'Availability', detail: '3s cooldown.' },
      ],
      upgrade: {
        basics:
          'Everything you raise now leaves a cloud of decay where it falls — grave zombies and Amalgams '
          + 'alike. An 84px cloud lasting 6 seconds and ticking once a second: 6 damage a second to '
          + 'anything hostile inside it plus a 30% move slow while they stand there, and 6 HP a second to '
          + 'your own Amalgams, with the overflow becoming shield HP up to a second full bar. The rot '
          + 'is left by the death, not by the cast, so it accumulates wherever the fighting actually is.',
        effects: [
          { tag: 'dot', label: 'Rot', detail: '6 damage a second to anything hostile standing in the 84px cloud, ticking once a second for 6 seconds.', requiresUpgrade: 'e' },
          { tag: 'control', label: 'Slow', detail: 'Anything hostile inside a cloud moves at ×0.7 for as long as it stays there. It is read live, so stepping out restores the stride immediately.', requiresUpgrade: 'e' },
          { tag: 'heal', label: 'It feeds your own', detail: '6 HP a second to every Amalgam of yours inside it, with the overflow becoming shield HP.', requiresUpgrade: 'e' },
          { tag: 'summon', label: 'Left by the death', detail: 'Every grave zombie and every Amalgam of yours drops one when it dies — so the rot collects wherever the fighting actually is, not where you aimed.', requiresUpgrade: 'e' },
        ],
      },
    },

    'soul-grave': {
      basics:
        'Plants a permanent headstone at the cursor that spits out one plain zombie every 5 seconds — '
        + 'never anything else, unupgraded. There is '
        + 'no cap and no way to remove one, and the zombies hunt you: 20 HP, 70 px/s, biting for 5 on a '
        + '1.2s cooldown. That is the point — burning your own zombies down with the Lantern is the '
        + 'main way to fill the corpse queue. Almost no cooldown, so you can carpet the arena in seconds, '
        + 'which is exactly the mistake to avoid.',
      cast: 'R at the cursor. Instant.',
      effects: [
        { tag: 'summon', label: 'The grave', detail: 'A permanent headstone spitting out one zombie every 5s. Uncapped in number, and there is no way to remove one — though a grave that comes due while 3 bodies are already standing skips that spawn.' },
        { tag: 'summon', label: 'Plain bodies only', detail: 'Unupgraded, a grave raises the basic 20 HP zombie and nothing else — no variants, no tiers.' },
        { tag: 'cost', label: 'It hunts you', detail: 'Grave zombies target the caster: 20 HP, 70 px/s, biting for 5 on a 1.2s cooldown.' },
        { tag: 'resource', label: 'The point', detail: 'Burning your own zombies down with the Lantern is the main way to fill the corpse queue — 1 body every 10s or so per grave.' },
        { tag: 'utility', label: 'Availability', detail: '0.05s cooldown — you can carpet the arena in seconds, which is exactly the mistake it warns about.' },
      ],
      upgrade: {
        basics:
          'Every grave now raises an elemental variant rather than a plain body, and a cast landed within '
          + '90px of a grave you already own builds that plot up instead of planting a second stone. Two '
          + 'more presses take it to tier 3, and the plot\'s tier is exactly the variant tier it raises — '
          + 'the stone reddens as it goes and the grave-light spreads. A tier 3 graveyard raises them '
          + 'Angered as well: ×2 max HP and ×1.25 move speed, with glowing red eyes. All of it carries down '
          + 'the chain, so a tier 3 body becomes a tier 3 corpse and then a tier 3 Angered Amalgam.',
        effects: [
          { tag: 'summon', label: 'Always a variant', detail: 'Every zombie a grave raises is an elemental variant now, not a 35% chance of one.', requiresUpgrade: 'r' },
          { tag: 'buff', label: 'Build a graveyard', detail: 'A cast within 90px of a grave you own raises that plot a tier instead of planting a stone. 3 tiers is the ceiling.', requiresUpgrade: 'r' },
          { tag: 'summon', label: 'Tier is the tier', detail: 'A tier 2 plot raises tier 2 variants and a tier 3 plot raises tier 3 ones — the same three-tier ladder the Invasion lightning brands husks with.', requiresUpgrade: 'r' },
          { tag: 'summon', label: 'Angered at the top', detail: 'A tier 3 graveyard also raises them Angered: ×2 max HP and ×1.25 move speed, with visibly glowing red eyes.', requiresUpgrade: 'r' },
          { tag: 'utility', label: 'It carries down the chain', detail: 'A tier 3 Angered body becomes a tier 3 Angered corpse and then a tier 3 Angered Amalgam, doubled HP and variant abilities included.', requiresUpgrade: 'r' },
        ],
      },
    },

    'soul-death-whistle': {
      basics:
        'Recalls every living Amalgam to the mark at the cursor; each one that arrives within 30px is '
        + 'healed 75% of its max HP and then resumes fighting from there. Blow it at an enemy and they all '
        + 'hunt that one for 10 seconds after they arrive. 8s cooldown.',
      cast: 'F at the cursor. Every living Amalgam is recalled.',
      effects: [
        { tag: 'heal', label: 'Arrival heal', detail: '75% of an Amalgam\'s max HP restored when it gets within 30px of the shriek point.' },
        { tag: 'utility', label: 'The quarry', detail: 'An enemy within 70px of the shriek becomes the only thing your Amalgams attack until 10s after they arrive, or until it dies.' },
        { tag: 'movement', label: 'The recall', detail: 'Every Amalgam breaks off and runs to the mark, then resumes fighting from there.' },
        { tag: 'utility', label: 'Availability', detail: '8s cooldown.' },
      ],
      upgrade: {
        basics:
          'Every Amalgam that reaches the mark also gets +50% move speed and +50% damage for 10 seconds, '
          + 'trailing red. It multiplies with the Angered buff and with variant traits rather than '
          + 'replacing them.',
        effects: [
          { tag: 'buff', label: 'Blooded', detail: '+50% move speed and +50% damage for 10s on every Amalgam that reaches the mark, with a red trail.', requiresUpgrade: 'f' },
          { tag: 'buff', label: 'Stacks with everything', detail: 'It multiplies with the Angered buff and with variant traits rather than replacing them.', requiresUpgrade: 'f' },
        ],
      },
      notes: [
        'Healing Amalgams with the whistle is one of the four Soul Mastery requirements (200 HP healed).',
      ],
    },

    'soul-reaping': {
      basics:
        'Teleport to the nearest zombie from your graves or enemy summon, never one of your own Amalgams, and cut it for 12. If that leaves '
        + 'it at 20% health or less it is executed: you take its soul, The Reaping is ready again at once, '
        + 'and the limit goes up by 10% for the next one. A body that survives ends the chain, puts The '
        + 'Reaping on cooldown and drops the limit back. Execute one at a 100% limit and the next cast '
        + 'goes for the enemy instead: 40 damage, and an execution at 15% health or less. Every soul you '
        + 'hold adds to all of it. A ring marks the body you would cut next.',
      cast: 'Q. Goes to the nearest body by itself, no aim needed. With nothing to reap it costs nothing.',
      effects: [
        { tag: 'movement', label: 'The step', detail: 'Teleports you to 36px short of the target, from any distance.' },
        { tag: 'damage', label: 'The cut', detail: '12 damage, +5% for each soul, up to ×3.' },
        { tag: 'damage', label: 'Execution', detail: 'At 20% health or less after the cut, through anything. Each soul adds 0.5% to the limit, up to +20%.' },
        { tag: 'buff', label: 'The chain', detail: 'An execution readies The Reaping again and adds 10% to the limit, up to 100%.' },
        { tag: 'cost', label: 'A miss', detail: 'A body left standing spends the cast and resets the limit to 20%.' },
        { tag: 'damage', label: 'The enemy', detail: 'After an execution at 100%, the next cast hits the enemy for 40 (up to 80 with souls) and executes at 15% or less (up to 25%). Then the chain starts over.' },
        { tag: 'utility', label: 'What counts', detail: 'Grave zombies, the enemy\'s Amalgams and princes, a loose Alpha, and Invasion husks other than bosses. It passes over your own Amalgams.' },
        { tag: 'utility', label: 'Availability', detail: '20s cooldown, paid for in ultimate charge.' },
      ],
      upgrade: {
        basics:
          'Harvest of the Many: an executed body gives two souls instead of one and bursts, hurting '
          + 'every foe and hostile zombie within 110px for 16, more with souls. Whatever the burst kills '
          + 'gives its soul as well.',
        effects: [
          { tag: 'resource', label: 'Double souls', detail: '2 souls for each execution, or 20 for a loose Alpha.', requiresUpgrade: 'q' },
          { tag: 'damage', label: 'The burst', detail: '16 damage within 110px of the body, +5% for each soul, up to ×3.', requiresUpgrade: 'q' },
        ],
      },
      notes: [
        'Your own graves feed it, so a field of wounded zombies is a chain waiting to happen. Executed grave zombies still leave corpses.',
        'Executing bodies is one of the four Soul Mastery requirements (50 executed).',
      ],
    },
  },

  perks: {
    ward: {
      basics:
        'All incoming damage ×0.7, a flat 30% off, for as long as at least 2 living Amalgams are within '
        + '220px of you; below that it switches off immediately. It clamps your incoming multiplier at '
        + '0.7 rather than stacking, so it never combines with a stronger reduction.',
      effects: [
        { tag: 'shield', label: 'Damage reduction', detail: 'All incoming damage ×0.7 — a flat 30% off — while the condition holds.' },
        { tag: 'utility', label: 'The condition', detail: 'At least 2 living Amalgams within 220px of you. Below that it switches off immediately.' },
        { tag: 'cost', label: 'Not additive', detail: 'It clamps your incoming multiplier at 0.7 rather than stacking, so it never combines with a stronger reduction.' },
      ],
    },
    'call-of-the-void': {
      basics:
        'Every Death Whistle also executes: any enemy within 150px of the shriek at or below the '
        + 'current threshold dies outright, through anything. The threshold starts at 10% health and '
        + 'rises 5% for every whistle that claims something, to a maximum of 30% — and the first whistle '
        + 'that claims nothing drops it straight back to 10%, so a wasted shriek costs the whole '
        + 'build-up.',
      cast: 'Nothing new to press. Every Death Whistle carries the call.',
      effects: [
        { tag: 'damage', label: 'The claim', detail: 'Every enemy within 150px of the shriek at or below the current threshold dies outright, through anything.' },
        { tag: 'resource', label: 'Escalation', detail: 'Starts at 10% HP. Each whistle that claims something raises the threshold by 5%, to a maximum of 30%.' },
        { tag: 'cost', label: 'The reset', detail: 'The first whistle that claims nothing drops the threshold back to 10%. A wasted shriek costs you the whole build-up.' },
      ],
    },
  },

  mastery: {
    'corpse-prince': {
      basics:
        'You start every match with one special corpse already in the queue: the Corpse Prince, an '
        + 'Amalgam that still looks human — upright, crowned and carrying a sword. Raised with Arise like '
        + 'any other body, he has 50 HP, a 6-damage sword and a 10-damage lunge. When he dies he is '
        + 'not gone: 12 seconds later he is back at the front of your queue, ready to raise again. A '
        + 'permanent defender, on a cooldown.',
      effects: [
        { tag: 'summon', label: 'The Prince', detail: '50 HP at 105 px/s. Sword for 6 on a 0.9s cooldown, and a lunge for 10 every 4–6s.', requiresMastery: true },
        { tag: 'resource', label: 'Starts in the queue', detail: 'He is the one corpse you begin a match with. Raise him with Arise (E).', requiresMastery: true },
        { tag: 'utility', label: 'He comes back', detail: '12s after he falls he returns to the front of the queue. A full queue never pushes him out.', requiresMastery: true },
      ],
      notes: [
        'Passive — no bind and no key. He still counts toward the three-body ceiling while he stands.',
        'His corpse shows gold in the queue so you can tell when he is ready.',
      ],
    },
    'grave-mistake': {
      basics:
        'A bindable two-stage key. The first cast destroys your nearest grave to wake an Alpha — a '
        + 'mini-boss with its own health bar: 340 HP at 85 px/s, hostile to you, biting for 20, firing '
        + '5 green anti-heal bullets every 3 seconds, and leaping onto you after a telegraphed crouch. '
        + 'At 66% and 33% it howls the dead up around it; under 33% it enrages. Killing it is worth 10 '
        + 'souls, and it breaks into five small husks that hunt you and leave a corpse each. From then on '
        + 'the same key is Soul Drain: a beam that takes hold of whatever is nearest your cursor for 5 '
        + 'seconds, hurting it and healing your Amalgams around it. Drain one of your own summons and its '
        + 'health comes to you. 12s cooldown.',
      cast: 'SHIFT. The first cast destroys your nearest grave to wake the Alpha. Once the Alpha is killed the same key becomes Soul Drain, cast at the cursor.',
      effects: [
        { tag: 'summon', label: 'The Alpha', detail: '340 HP, moving at 85 px/s, hostile to you, with a boss bar across the top. It bites for 20.' },
        { tag: 'damage', label: 'Grave Leap', detail: 'Every 7s (4.8s enraged) it crouches for 0.75s over a cracked ring where it will land, then crashes down for 18 in 92px (22 enraged). It cannot be hit mid-air.' },
        { tag: 'summon', label: 'Death Howl', detail: 'At 66% and 33% health it screams and drags two of your dead up as zombies that hunt you — burn them for corpses.' },
        { tag: 'buff', label: 'Enrage', detail: 'Under 33% it moves 35% faster and fires a wider 7-bullet cone every 2s.' },
        { tag: 'resource', label: 'The bounty', detail: '+10 souls. It comes apart into 5 small husks of 30 HP that hunt you; each one you kill goes into your corpse queue. The Alpha itself does not.' },
        { tag: 'debuff', label: 'Anti-heal cones', detail: 'Every 3s it fires 5 green bullets at 5 damage each. Being hit blocks all healing — yours and your allies\' — for 5s.' },
        { tag: 'utility', label: 'Bringing it down', detail: 'Your own zombies and your own shots both damage it.' },
        { tag: 'dot', label: 'Soul Drain', detail: '4 damage every 0.5s for 5s, +5% for each soul up to ×3. Attaches within 360px and snaps past 480px.' },
        { tag: 'heal', label: 'Healing aura', detail: 'Your Amalgams within 120px of the target heal 5 every 0.5s, +5% for each soul up to ×3. The target is never healed.' },
        { tag: 'heal', label: 'Draining your own', detail: 'A summon of yours loses 7 every 0.5s instead, and you are healed for 1.5 times what it loses.' },
        { tag: 'utility', label: 'Availability', detail: '12s cooldown. With nothing in reach it costs nothing.' },
      ],
      notes: [
        'It costs you a grave, which is the resource the whole element runs on — an early Alpha is a real setback if it goes badly.',
        'Anti-heal bile stops Soul Drain healing anyone until it wears off.',
      ],
    },
  },
};

export default soul;
