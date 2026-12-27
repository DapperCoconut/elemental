import { ElementCodex } from '../AbilityCodex';

/**
 * Venom (element id `slime`) — the plague doctor. It was Acid, and Slime before that; the id never moved.
 *
 * Verified against `src/elements/slime.ts`, `kits/SlimeKit.ts`, `kits/AcidGrid.ts`, the slime
 * block of `data/Upgrades.ts` and Venom Mastery in `data/Mastery.ts`. Numbers here are the ones
 * the kit actually applies.
 */
const slime: ElementCodex = {
  identity:
    'A plague doctor with a syringe gun. Its toxin does no damage: every stack makes each new negative '
    + 'effect on the victim last 2% longer, up to three times as long at 100. The harm comes from what '
    + 'gets stretched — the four poisons Pick Your Poison loads into the gun — and from the floor, a grid '
    + 'of permanent acid that the shots trickle, the bomb floods and the rain falls on. Burrow under it '
    + 'and come up biting to put every one of those effects back to full length.',

  passives: [
    {
      emoji: '☠️',
      name: 'Toxin',
      basics:
        'Stacks laid by Inject (2 a hit), the bomb (5 to 25), cluster bombs (2), loose chunks (4) and '
        + 'standing on your acid (1 a second). They never fade and cap at 100. Each stack makes every new '
        + 'negative effect that lands on that body last 2% longer — at 100 stacks, 200% longer. The '
        + 'Burrow bite raises the count by 25%.',
      effects: [
        { tag: 'debuff', label: 'Longer debuffs', detail: '+2% duration per stack on every timed negative effect applied to them, from any source — burns, slows, stuns and your own four poisons alike.' },
        { tag: 'utility', label: 'The cap', detail: '100 stacks: every new negative effect lasts 3× as long.' },
        { tag: 'utility', label: 'Permanent', detail: '0 stacks are lost over time — toxin stays for the whole match.' },
      ],
      notes: [
        'The stretch is applied the moment an effect lands, at the toxin they have right then. Effects that hold a separate timer per stack (frost) are not stretched.',
        'Online, the stacks are decided on the venom\'s machine and mirrored to the victim.',
      ],
    },
    {
      emoji: '🟢',
      name: 'Acid Floor',
      basics:
        'Your acid is a grid of 16px cells across the whole arena, so overlapping pools never count '
        + 'twice. Fresh acid glows: the first body to walk over a fresh cell takes 0.3 damage for it '
        + 'and cools it. Spent acid stays forever, and anyone standing on any of your acid takes 1 damage '
        + 'and 1 toxin every second.',
      effects: [
        { tag: 'damage', label: 'Fresh cells', detail: '0.3 damage per fresh cell walked over, which cools it — roughly 4 for crossing a whole bomb crater\'s width.' },
        { tag: 'dot', label: 'Standing', detail: '1 damage and 1 toxin a second to anyone on your acid, the moment they step on and every second after.' },
        { tag: 'area', label: 'Permanent', detail: 'Acid never dries — 100% of what you lay is still on the floor when the match ends.' },
        { tag: 'utility', label: 'Re-lighting', detail: 'Laying acid over spent acid makes it fresh again.' },
      ],
      notes: [
        'Your acid only hurts your enemies. Standing in it is the precondition for Burrow, and it is what feeds goo form.',
      ],
    },
    {
      emoji: '📊',
      name: 'Acidification',
      basics:
        'The gauge across the top of the screen is the share of the arena that is your acid. At 15% and '
        + '35% (the red lines) Acid Reflux\'s bomb grows a size, and the toxin a bomb lays climbs with every '
        + 'point of coverage. With Venom Mastery, 20%, 40%, 60% and 80% each earn one Test Subject.',
      effects: [
        { tag: 'buff', label: 'Bomb sizes', detail: 'Under 15%: 25 damage in 80px. 15–35%: 38 in 105px. 35% or more: 52 in 130px.' },
        { tag: 'debuff', label: 'Bomb toxin', detail: '5 toxin plus 0.4 per percent of coverage, up to 25 — 9 at 10% acid, 19 at 35%.' },
        { tag: 'utility', label: 'Milestones', detail: '20%, 40%, 60% and 80% each hand over one Test Subject, once per match — the diamonds on the gauge appear with the mastery.' },
      ],
      notes: [
        'Venom Mastery tracks it two ways: 500% laid down across all matches, and a single-match high of 80%.',
      ],
    },
  ],

  abilities: {
    'venom-inject': {
      basics:
        'Fires one blob of venom from the syringe gun at 720 px/s: 12 damage and 2 toxin. The blob dribbles '
        + 'a 16px-wide line of acid behind it as it flies and leaves a 34px puddle under whoever it hits. The '
        + 'barrel holds 3 shots; the third starts a 1-second reload in which you stab yourself with the '
        + 'needle and draw it full again. 0.42s between shots.',
      cast: 'Click, aimed at the cursor. Hold to keep firing. With the upgrade, right click injects yourself.',
      effects: [
        { tag: 'damage', label: 'The shot', detail: '12 damage per blob, 720 px/s.' },
        { tag: 'debuff', label: 'Toxin', detail: '2 toxin on every hit.' },
        { tag: 'summon', label: 'Trickle', detail: 'An unbroken line of fresh acid 1 cell (16px) wide, from the needle to wherever the shot went.' },
        { tag: 'summon', label: 'Puddle', detail: 'A 34px puddle of fresh acid under an enemy it hits.' },
        { tag: 'cost', label: 'Reload', detail: '3 shots a barrel, then a 1s self-stab before the next one. 0.42s between shots.' },
      ],
      upgrade: {
        basics:
          'Right click turns a shot on yourself. It spends one shot, leaves a 40px puddle of fresh acid under '
          + 'you and gives you 5 self-toxin: each stack makes every new positive effect on you last 2% longer. '
          + 'If a poison was loaded you get its symptom as an 8s boon instead of its harm. With Poison Synergy '
          + 'owned, boons running together react in pairs, and each new one adds 4s to the others.',
        effects: [
          { tag: 'cost', label: 'One shot', detail: 'Uses 1 of the 3 shots in the barrel (the last one starts the 1s reload) and any loaded poison. 0.42s between stabs.', requiresUpgrade: 'click' },
          { tag: 'summon', label: 'Puddle', detail: 'A 40px puddle of fresh acid at your feet.', requiresUpgrade: 'click' },
          { tag: 'buff', label: 'Self-toxin', detail: '+5 a stab, capped at 100, never fading. +2% duration per stack on every timed positive effect that lands on you, from any source.', requiresUpgrade: 'click' },
          { tag: 'summon', label: 'Loose Flesh (Disintegrating)', detail: '8s: losing health drops a chunk of you, at most one every 0.4s and 6 at a time. It crawls to the nearest enemy and bursts for 4 toxin and a 20px pool.', requiresUpgrade: 'click' },
          { tag: 'movement', label: 'Twitch Reflex (Paralyzing)', detail: '8s: every 2s you jerk 46px aside from a shot about to hit you, and that shot misses.', requiresUpgrade: 'click' },
          { tag: 'utility', label: 'Projectile Vomit (Purging)', detail: 'Clears every negative effect at once. For 8s Inject is a 135px cone: 9 damage and 2 toxin to everyone in it, painting it with acid.', requiresUpgrade: 'click' },
          { tag: 'shield', label: 'Goo Form (Melting)', detail: '8s: shots deal 50% damage to you. On your acid, ×1.4 speed and 2 HP every 0.5s.', requiresUpgrade: 'click' },
          { tag: 'summon', label: 'Combo: Loose Flesh + Twitch', detail: 'Each jerk throws a chunk back at the shooter, moving at 360 px/s instead of 165.', requiresUpgrade: 'e' },
          { tag: 'summon', label: 'Combo: Loose Flesh + Vomit', detail: 'Each spray brings up 1 fast chunk with it.', requiresUpgrade: 'e' },
          { tag: 'heal', label: 'Combo: Loose Flesh + Goo', detail: 'Chunks crawl home after bursting and are reabsorbed for 6 HP each.', requiresUpgrade: 'e' },
          { tag: 'area', label: 'Combo: Twitch + Vomit', detail: 'Each jerk also sprays acid all round you: 85px, 6 damage, 2 toxin.', requiresUpgrade: 'e' },
          { tag: 'movement', label: 'Combo: Twitch + Goo', detail: 'You jerk every 1s instead of 2, 74px instead of 46, leaving acid behind you.', requiresUpgrade: 'e' },
          { tag: 'area', label: 'Combo: Vomit + Goo', detail: 'The spray becomes a narrow 290px stream.', requiresUpgrade: 'e' },
        ],
      },
      notes: [
        'A shot that passes within reach of your own Acid Reflux bomb in the air bursts it into cluster bombs, and is used up doing it.',
        'The liquid in the barrel shows what is loaded: green is plain venom, anything else is a poison.',
      ],
    },

    'pick-your-poison': {
      basics:
        'Four vials circle you: Disintegrating above, Paralyzing to the right, Purging below, Melting to '
        + 'the left. Release toward one and your next Inject shot carries it. Each does one thing to a body '
        + 'for 8 seconds: chunks fall off it, it has seizures, it throws up, or it turns to goo. 7s cooldown.',
      cast: 'Hold E to open the wheel, release toward a vial. A tap picks whichever the cursor is nearest.',
      effects: [
        { tag: 'dot', label: 'Disintegrating: falling apart', detail: 'Every 1s a chunk drops off: 3 damage and 1.5% of max health (at most 4) gone for the rest of the match. Chunks can take at most 20% of a body\'s max health in total.' },
        { tag: 'control', label: 'Paralyzing: seizures', detail: '2 a dose, at 1.8s and 5.2s, each with a 0.6s twitch first. They collapse for 0.9s and one ready ability goes off in a random direction, never the ultimate. Never more than 2 in 8s, whatever causes them.' },
        { tag: 'debuff', label: 'Purging: vomiting', detail: 'Every 2s they throw up, losing 1 positive effect (a shield first) and spraying your acid 95px in front of them.' },
        { tag: 'debuff', label: 'Melting: turning to goo', detail: '35% slower with a 35% wider body, leaving a 17px puddle of acid every 0.35s.' },
        { tag: 'utility', label: 'Availability', detail: '7s cooldown, starting when the vial is loaded. 1 shot is loaded per pick.' },
      ],
      upgrade: {
        basics:
          'Two of your poisons running on the same enemy react, and each of the six pairs does something '
          + 'of its own for as long as both last. Boons you inject into yourself pair up the same way; those '
          + 'six are listed under Inject.',
        effects: [
          { tag: 'damage', label: 'Disintegrating + Paralyzing', detail: 'Each seizure shakes 3 extra chunks loose.', requiresUpgrade: 'e' },
          { tag: 'heal', label: 'Disintegrating + Purging', detail: 'They vomit up an organ. Walk within 32px in the next 7s to eat it for 10 HP; 2 can be on the floor at once.', requiresUpgrade: 'e' },
          { tag: 'summon', label: 'Disintegrating + Melting', detail: 'Each fallen chunk melts into a 24px pool of acid.', requiresUpgrade: 'e' },
          { tag: 'area', label: 'Paralyzing + Purging', detail: 'A seizure makes them vomit in a full circle, 85px, losing 1 more positive effect.', requiresUpgrade: 'e' },
          { tag: 'control', label: 'Paralyzing + Melting', detail: 'On your acid they slide: turning and stopping slowly for as long as they stand on it, and 0.2s after.', requiresUpgrade: 'e' },
          { tag: 'area', label: 'Purging + Melting', detail: 'They vomit a narrow 220px stream instead of a 95px splash.', requiresUpgrade: 'e' },
          { tag: 'buff', label: 'Self-injected boons', detail: 'Each new boon adds 4s to the others already in you, so 2 can overlap. Needs Self-Inject.', requiresUpgrade: 'e' },
        ],
      },
      notes: [
        'All four are timed negative effects, so toxin stretches them: at 100 toxin they run 24s. The number of seizures does not grow with it.',
        'A loaded shot that bursts your bomb hands its poison to all 5 cluster bombs.',
        'Against an invasion husk the first vomit also cancels a baked-in speed bonus and removes a variant\'s bonus max HP.',
      ],
    },

    'acid-reflux': {
      basics:
        'The first press pulls an acid bomb out; the second lobs it at 300 px/s. It bursts on the first '
        + 'enemy or wall it reaches into a pool of fresh acid — 25 damage in 80px — and lays 5 to 25 toxin '
        + 'depending on how much of the arena is acid. At 15% acid the bomb is banded brass: 38 damage in '
        + '105px. At 35% it is spiked and red-hot: 52 in 130px. Hit it in the air with Inject and it sheds '
        + '5 cluster bombs. 9s cooldown.',
      cast: 'R to pull the bomb out, R again to throw it at the cursor. The cooldown starts on the throw.',
      effects: [
        { tag: 'damage', label: 'The blast', detail: '25 damage in 80px; 38 in 105px at 15% acid; 52 in 130px at 35%.' },
        { tag: 'summon', label: 'The crater', detail: 'The whole blast radius becomes fresh acid, with 6 to 10 gouts thrown past the rim.' },
        { tag: 'debuff', label: 'Toxin', detail: '5 toxin plus 0.4 per percent of acid coverage, capped at 25.' },
        { tag: 'summon', label: 'Cluster bombs', detail: 'An Inject shot passing the flying bomb bursts it once: 5 bomblets land 80–160px ahead after 0.5s, each a 44px pool, 8 damage and 2 toxin.' },
        { tag: 'utility', label: 'Availability', detail: '9s cooldown from the throw; the bomb flies up to 4s if nothing stops it.' },
      ],
      upgrade: {
        basics:
          'Use Pick Your Poison while the bomb is in your hand and the vial goes into the bomb instead of the '
          + 'gun. The blast then leaves one thing behind: a cloud that eats flesh, a burst of nerve gas, a drain '
          + 'that swallows and spits, or a sinkhole.',
        effects: [
          { tag: 'utility', label: 'Filling it', detail: 'E with the bomb held fills the bomb and spends Pick Your Poison\'s 7s cooldown; the gun is not loaded. The blast itself is unchanged.', requiresUpgrade: 'r' },
          { tag: 'dot', label: 'Flesh-eating cloud (Disintegrating)', detail: 'Hangs over the crater for 4s. Anyone inside drops a chunk every 0.5s.', requiresUpgrade: 'r' },
          { tag: 'control', label: 'Nerve gas (Paralyzing)', detail: 'Everyone in the blast has a seizure at once: 0.9s down. It counts toward the 2-in-8s limit.', requiresUpgrade: 'r' },
          { tag: 'control', label: 'The Heave (Purging)', detail: 'For 0.7s everyone within 1.35× the blast is dragged in, then thrown out, losing 1 positive effect.', requiresUpgrade: 'r' },
          { tag: 'area', label: 'Sinkhole (Melting)', detail: '4s. Enemies inside slow by up to 70% as they sink; after 1.6s they are stuck fast for 1.2s, once per hole.', requiresUpgrade: 'r' },
        ],
      },
      notes: [
        'The bomb\'s size is read when it is thrown, and the one in your hand already shows it.',
        'The clustered bomb keeps flying and still bursts where it lands.',
        'A filled bomb that is shot into clusters by a plain shot hands its own poison to the 5 cluster bombs.',
      ],
    },

    'venom-burrow': {
      basics:
        'Dive under your acid: fully invincible at ×1.35 move speed, and no attacking while under. Only '
        + 'enterable while standing on your acid. Press again, or reach the end of the acid, and you come '
        + 'up biting everything within 95px: 30 damage, every negative effect on them restored to the '
        + 'length it was applied at, and their toxin raised by 25%. 5s cooldown, and 1.5s after surfacing '
        + 'before you can go under again.',
      cast: 'F to submerge, F again to surface and bite.',
      effects: [
        { tag: 'shield', label: 'Invincible', detail: '100% immune while burrowed — a flat immunity, not a reduction.' },
        { tag: 'movement', label: 'Faster underground', detail: '×1.35 move speed while under.' },
        { tag: 'damage', label: 'The bite', detail: '30 damage to every enemy within 95px of where you come up.' },
        { tag: 'debuff', label: 'Restored', detail: 'Every timed negative effect still running on the bitten goes back to its full applied length — an 8s poison with 1s left has 8s again.' },
        { tag: 'debuff', label: 'Toxin ×1.25', detail: 'Their toxin is multiplied by 1.25 — 40 becomes 50.' },
        { tag: 'cost', label: 'Acid only', detail: 'Entry needs acid underfoot; leaving your acid surfaces you (with the bite). 5s cooldown, 1.5s lock after surfacing.' },
      ],
      upgrade: {
        basics:
          'Burrow no longer needs acid: dive anywhere and tunnel under clean floor, trailing acid, for up to '
          + 'half a second before you are forced up. Diving leaves an empty skin standing where you were. An '
          + 'enemy who hits it or walks into it bursts it, and catches a random poison.',
        effects: [
          { tag: 'movement', label: 'Tunnelling', detail: 'Burrow can be entered off acid. Off your acid you surface (with the bite) after 0.5s; back on it the clock resets.', requiresUpgrade: 'f' },
          { tag: 'summon', label: 'The trail', detail: 'A 13px line of fresh acid along the tunnel, appearing 0.65s behind you or all at once when you surface.', requiresUpgrade: 'f' },
          { tag: 'summon', label: 'The skin', detail: 'Stands for up to 4s. Bots go after it instead of you.', requiresUpgrade: 'f' },
          { tag: 'debuff', label: 'Bursting it', detail: 'A shot, a blast or a touch bursts it into a 40px pool and gives the nearest enemy 1 random poison they do not already have, at its full 8s.', requiresUpgrade: 'f' },
        ],
      },
      notes: [
        'The restore counts the stretch toxin gave the effect when it landed.',
        'With the Murk divine perk, a toad hops about on the surface while you are under, dribbling 26px of acid wherever it lands.',
      ],
    },

    'acid-apocalypse': {
      basics:
        'Eight seconds of acid rain over all of your acid at once. Every enemy standing on it takes 6 '
        + 'damage every 0.5s — 12 a second, up to 96 — on top of the floor\'s own 1 damage and 1 toxin. '
        + 'With no acid down it does nothing. 25s cooldown.',
      cast: 'Q. Instant, no lock.',
      effects: [
        { tag: 'dot', label: 'Rain damage', detail: '6 damage every 0.5s to every enemy on your acid, for 8s — up to 96.' },
        { tag: 'area', label: 'Reach', detail: 'There is no radius: every one of your 16px acid cells is under the rain.' },
        { tag: 'utility', label: 'Availability', detail: '25s cooldown, a 320ms camera shake on the cast.' },
      ],
      upgrade: {
        basics:
          'Your acid creeps outward while the rain falls: every 0.5s, every clean cell touching acid has a '
          + '15% chance to fill, and the new acid stays.',
        effects: [
          { tag: 'area', label: 'Creep', detail: 'Each rain beat (0.5s), every clean cell bordering your acid has a 15% chance to become acid — roughly a cell every 3 seconds at the edge.', requiresUpgrade: 'q' },
          { tag: 'buff', label: 'Permanent gain', detail: 'The new acid never dries, so every cast permanently raises the gauge.', requiresUpgrade: 'q' },
        ],
      },
      notes: [
        'Rain kills count toward the mastery\'s Meltdown requirement.',
      ],
    },
  },

  perks: {
    electrolysis: {
      basics:
        'Your pools become a circuit. Every 1.4 seconds a current arcs between two of your puddles or '
        + 'craters within 220px of each other, chosen at random, dealing 12 damage to anything within 20px '
        + 'of the line and jolting it to 45% speed for 0.45s. One arc in five surges: 36 damage, and it '
        + 'jumps on to a third pool.',
      cast: 'Passive. It starts arcing the moment you have two pools close enough to conduct.',
      effects: [
        { tag: 'damage', label: 'The arc', detail: '12 damage to anything within 20px of the line between two pools, every 1.4 seconds.' },
        { tag: 'debuff', label: 'The jolt', detail: 'Anything the current crosses is dropped to 45% speed for 0.45s.' },
        { tag: 'damage', label: 'Surge', detail: 'A 20% chance per arc: 36 damage instead of 12, and it chains to a third pool.' },
        { tag: 'area', label: 'Conducting range', detail: '220px between pool centres.' },
      ],
      notes: [
        'Inject puddles, bomb craters and cluster pools are all terminals; the thin trickle a shot leaves is not.',
      ],
    },
  },

  mastery: {
    'acid-walker': {
      basics:
        'Stepping off your acid starts a 5-second window in which you lay a print every 34px walked. '
        + 'Prints are 15px and deal 2 damage every 0.5s for 3 seconds, or 26px and 4 if laid within 3 '
        + 'seconds of surfacing from Burrow.',
      effects: [
        { tag: 'utility', label: 'The window', detail: '5 seconds of prints from the moment you step off your acid.' },
        { tag: 'summon', label: 'Spacing', detail: 'One print every 34px walked.' },
        { tag: 'dot', label: 'Normal prints', detail: '15px, 2 damage every 0.5s, lasting 3 seconds.' },
        { tag: 'dot', label: 'Boosted prints', detail: '26px and 4 damage every 0.5s within 3s of surfacing.' },
      ],
      notes: [
        'Prints are their own thing, not acid: they do not count toward coverage and do not poison.',
      ],
    },
    'shed-skin': {
      basics:
        'No cooldown. Each acidification milestone (20%, 40%, 60% and 80%) banks one Test Subject, so a match '
        + 'holds at most four. It is a sickly copy of the nearest enemy, grown out of your acid, that stands '
        + 'still for 10 seconds. Poison it and the real one catches the same thing for half as long.',
      cast: 'SHIFT. Aim at the acid you want it to grow from. Does nothing without one banked.',
      effects: [
        { tag: 'utility', label: 'Charges', detail: '1 at each of 20%, 40%, 60% and 80% coverage: four per match at most, no cooldown between them.' },
        { tag: 'summon', label: 'The copy', detail: 'Grows from your acid nearest the cursor (within 420px) and stands for 10s, then falls into a 30px pool. A new one replaces the old.' },
        { tag: 'debuff', label: 'Shared poison', detail: 'A poisoned Inject, cluster bomb, filled bomb or spray that reaches it gives the real enemy that poison for 4s. A half dose of Paralyzing is 1 seizure.' },
      ],
      notes: [
        'Plain shots fly straight through it. Only poisoned ones go in.',
        'The gauge shows the four milestones as diamonds while Test Subject is bound.',
      ],
    },
  },
};

export default slime;
