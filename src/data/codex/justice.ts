import { ElementCodex } from '../AbilityCodex';

/**
 * Justice — a magistrate on the floor and a valkyrie in the air, spending one blue bar for both.
 *
 * Verified against `src/elements/justice.ts`, `kits/JusticeKit.ts` and `kits/JusticeCourt.ts`:
 * every figure below is a constant at the top of one of the two. The ability
 * list is ten entries — indices 0–4 are the ground stance, 5–9 the flight stance — and F is the
 * door between them.
 *
 * Its five shop upgrades do not respect that split. Each one is bought against a *key*, and
 * both stances share the five keys, so Will Strike changes what a spear does in the air as well as
 * on the floor, World Maker arms an arena border the flight stance is the only thing that can tear
 * out, and Blind Justice pays into both Qs. Every ability that an upgrade reaches carries its own
 * `upgrade` block below, whether or not that slot is "its" key.
 */
const justice: ElementCodex = {
  identity:
    'Justice is two characters sharing one bar of Willpower. On the ground you are a magistrate '
    + 'with a spear who fences the arena off with marble, burns Willpower to become harder to '
    + 'kill, and takes the enemy to court. In the air you are a valkyrie who hovers over your own '
    + 'walls, tears the arena border out and drives it across the map, and turns into a red angel of '
    + 'death. Hurting somebody shakes evidence out of them, and both of those endings are paid for in '
    + 'evidence. Nothing here is subtle and almost none '
    + 'of it can be dodged sideways — Justice wins by deciding where the fight is allowed to happen.',

  passives: [
    {
      emoji: '🔍',
      name: 'Evidence',
      basics:
        'Hurting an enemy knocks evidence out of them: one piece for every 15% of their maximum health '
        + 'you take off, never less than 25 damage or more than 75. It hangs over their head, three at '
        + 'most, and weakens them for as long as it is there. Every element has three of its own, each '
        + 'with a different weakness.',
      effects: [
        { tag: 'utility', label: 'The price', detail: 'One piece per 15% of maximum health in damage, clamped to 25–75. A 400-health fighter gives one up every 60 damage. Any damage counts, not just Justice\'s.' },
        { tag: 'debuff', label: 'Seven kinds', detail: 'Deals 15% less damage · moves 14% slower · cooldowns 20% longer · Click 35% slower · takes 15% more damage · heals for half · ultimate charges 40% slower.' },
        { tag: 'debuff', label: 'Three an element', detail: 'Fire, for example: a Scorched Matchbook (damage), a Melted Shoe (speed) and a Petrol Receipt (cooldowns).' },
        { tag: 'cost', label: 'Spent, not lost', detail: 'It never wears off. It goes when you show it to a jury or burn it as Executioner.' },
      ],
      notes: [
        'Nothing is banked while all three are out: the next piece starts from zero once you have spent one.',
        'Two pieces of the same weakness cannot be on one body, so an element\'s three never overlap.',
      ],
    },
    {
      emoji: '💙',
      name: 'Willpower',
      basics:
        'A 100-point bar, full at the start of every match, refilling at 5 a second whether or not '
        + 'anything is draining it — and at 6 a second for 2 seconds after any hit that lands on you, '
        + 'renewed by every further hit. Sheer Will burns 10 a second against that, a net 5, so a full '
        + 'bar lasts 20 seconds of it. Flight costs 2 a second, which is a net gain of 3 — flying on its '
        + 'own fills the bar. Both together is 12 a second, a net 7 down, about 14 seconds from full. At '
        + '0 you get "💤 WILL SPENT": Sheer Will switches itself off and flight drops you to the ground, '
        + 'and neither can be switched back on below 5.',
      effects: [
        { tag: 'resource', label: 'The bar', detail: '100 Willpower, full at the start of every match, and it refills at 5 a second whether or not anything is draining it.' },
        { tag: 'resource', label: 'Determination', detail: 'Any hit that lands on you sets the regen to 6 a second for the next 2 seconds. Every further hit renews the window.' },
        { tag: 'cost', label: 'Sheer Will', detail: '10 a second against the 5 coming in — a net 5 a second, so a full bar burns out in 20 seconds of it.' },
        { tag: 'cost', label: 'Flight', detail: '2 a second against the 5 coming in — a net *gain* of 3 a second. Flying on its own fills the bar.' },
        { tag: 'cost', label: 'Both at once', detail: '12 a second, a net 7 a second down: about 14 seconds from full before the floor takes you back.' },
        { tag: 'utility', label: 'Running dry', detail: 'At 0 you get "💤 WILL SPENT", Sheer Will switches itself off and flight drops you to the ground. Neither can be switched back on below 5 Willpower.' },
      ],
      notes: [
        'The HUD prints the live net rate next to the number, and turns red under 25 — the bar is meant to be read as a rate, not a pool.',
        'Because regen never pauses, Sheer Will is a 20-second timer you can stop and restart at will, not a resource you can run out of by accident mid-combo.',
        'Flight paying for itself is the whole reason the flight stance is the default cruising position and Sheer Will is the thing you switch on for a fight.',
      ],
    },
    {
      emoji: '🕊️',
      name: 'Two Stances',
      basics:
        'F takes off, on a 2.5s cooldown and needing 5 Willpower, and F lands again on a 0.5s cooldown, '
        + 'with the whole ability tray rebuilt to match the stance you are in. The air gives +33% move '
        + 'speed and lets you cross your own Coliseum ring, which nothing else can; it costs +20% damage '
        + 'taken from everything for as long as you are up. Hovering also stops enemy puddles halving '
        + 'your speed and refuses damage from any source that has not moved in 3 seconds. Coliseum rings, '
        + 'flame pillars, evidence and a running sentence all carry through a stance change — a grappling '
        + 'chain, flying or already hooked, is dropped the instant your feet touch the floor.',
      effects: [
        { tag: 'utility', label: 'The swap', detail: 'F takes off (2.5s cooldown, needs 5 Willpower) and F lands again (0.5s cooldown). The ability tray is rebuilt to match the stance you are in.' },
        { tag: 'buff', label: 'What the air gives', detail: '+33% move speed, and you are the only thing that can cross your own Coliseum ring.' },
        { tag: 'cost', label: 'What the air costs', detail: '+20% damage taken from everything, for as long as you are up.' },
        { tag: 'shield', label: 'Hovering', detail: 'Enemy puddles stop halving your speed, and damage from any source that has not moved in 3 seconds does not land on you at all.' },
        { tag: 'utility', label: 'What carries over', detail: 'Coliseum rings, flame pillars, evidence and a running sentence all keep going through a stance change. A grappling chain — flying or already hooked — is dropped the instant your feet touch the floor.' },
      ],
      notes: [
        'Landing is not free of consequence: Descend and being forced down by an empty bar do the same thing to your chains.',
        'Descend has its own 0.5s cooldown, but taking off again runs Flight\'s 2.5s, so the stance dance has a floor of about three seconds a round trip.',
        'The 20% vulnerability and Sheer Will\'s 25% cut are both written to the same field and compose rather than overwrite: flying with a fresh retaliation up is ×1.2 × 0.75 = ×0.9, so you are momentarily *tougher* in the air than standing still.',
      ],
    },
  ],

  abilities: {
    // ── Ground stance ───────────────────────────────────────────────
    'justice-stab': {
      basics:
        'One press, two attacks. A 20-damage thrust to every body within 96px in a 60° wedge — 30° '
        + 'either side of the aim, so it is neither a circle nor single-target — and a 15-damage spear '
        + 'launched 30px ahead at 620 px/s that dies on the first body it touches. The thrown spear is a '
        + 'real arena projectile on the proj-justice-spear texture, so anything that blocks, eats, steals '
        + 'or reflects shots can do it to this one. A body standing on the line inside 96px takes both '
        + 'halves off one press. 800ms between casts.',
      cast: 'Click, aimed at the cursor. 800ms between casts.',
      effects: [
        { tag: 'damage', label: 'The thrust', detail: '20 damage to every body within 96px in a 60° wedge in front of you — 30° either side of the aim. It is not a circle and it is not single-target.' },
        { tag: 'damage', label: 'The spear', detail: '15 damage, launched 30px ahead of you at 620 px/s and dying on the first body it touches.' },
        { tag: 'utility', label: 'A real projectile', detail: 'The thrown spear is an arena projectile on the `proj-justice-spear` texture, so anything in the game that blocks, eats, steals or reflects shots can do it to this one.' },
        { tag: 'damage', label: 'Point blank', detail: 'A body standing on the line inside 96px takes both halves off one press: 20, then 15 when the spear arrives.' },
      ],
      upgrade: {
        basics:
          'Will Strike puts a load on the next spear: right-click spends 20 Willpower, and the next strike '
          + 'deals 25% more and sets whoever it hits alight in blue for 4 seconds. The fire burns for 3 every '
          + '500ms, and they take 20% more damage from everything while it lasts. The thrust and the thrown '
          + 'spear behind it both count, and so does an axe swing. Death from Above replaces the hand weapon '
          + 'for the 5 seconds after you land: no spear, an axe dealing 5 damage in a 90° arc inside 84px on a '
          + '100ms cooldown instead of 800ms, auto-firing while the button is held, shoving you 22px over '
          + '110ms along your existing heading with every swing.',
        effects: [
          { tag: 'cost', label: 'Loading it', requiresUpgrade: 'click', detail: 'Right-click, 20 Willpower. It stays loaded until the next strike, hit or miss.' },
          { tag: 'damage', label: 'The strike', requiresUpgrade: 'click', detail: '+25% on both halves: 25 from the thrust and 19 from the spear behind it.' },
          { tag: 'dot', label: 'Blue flame', requiresUpgrade: 'click', detail: '4 seconds, 3 damage every 500ms.' },
          { tag: 'debuff', label: 'And it opens them up', requiresUpgrade: 'click', detail: 'A burning body takes 20% more damage from every source.' },
          { tag: 'damage', label: 'The axe', requiresUpgrade: 'f', detail: '5 damage in a 90° arc inside 84px, on a 100ms cooldown instead of 800ms, for the 5 seconds after you press F to land.' },
          { tag: 'movement', label: 'Rushing down', requiresUpgrade: 'f', detail: 'Every swing shoves you 22px over 110ms along whatever direction you were already moving — about 200 px/s on top of your own speed for as long as you keep swinging.' },
          { tag: 'utility', label: 'Held, not clicked', requiresUpgrade: 'f', detail: 'The axe auto-fires while the mouse button is down. No spear is thrown by an axe swing.' },
        ],
      },
      notes: [
        'The wedge is rolled before the throw, and it takes Sheer Will\'s Righteous bonus with it — so swinging at empty air spends the +33% on nothing and the spear then flies at its plain 15.',
        'The animation draws 76px of spear; the wedge reaches 96px, because a body\'s own width counts.',
        'Your own Coliseum destroys your own spear the moment it crosses the ring. The wall does not check who fired.',
        'A loaded axe swing spends the whole charge on one 5-damage chop. It is worth it for the fire, not the hit.',
      ],
    },

    'justice-coliseum': {
      basics:
        'Raises a 152px ring of 16 columns centred on you, rising over 320ms and holding people once it '
        + 'is 60% up, standing 8 seconds and sinking over its last 400ms. Everyone is held on the side '
        + 'they were on: insiders pushed back to 134px from the centre, outsiders held out at 170px, and '
        + 'the shove stops their velocity dead. Any projectile crossing the ring in either direction is '
        + 'destroyed at the crossing point, tracked per ring by which side the shot was on last frame so '
        + 'nothing tunnels through at speed. It holds you too — only the flight stance passes through '
        + 'your own wall. One per side; a second ring sinks the first within 120ms. 14s cooldown.',
      cast: 'E, no aim — the ring is centred on you at the instant of the cast. 14s cooldown, 8s of wall.',
      effects: [
        { tag: 'area', label: 'The ring', detail: '152px radius, 16 columns, rising over 320ms. It starts holding people once it is 60% up — about 190ms — and sinks over its last 400ms.' },
        { tag: 'control', label: 'The wall', detail: 'Everyone is held on the side they were on when it went up: insiders are pushed back to 134px from the centre, outsiders held out at 170px, and the shove stops their velocity dead.' },
        { tag: 'shield', label: 'Shots die on it', detail: 'Any projectile that crosses the ring in either direction is destroyed at the crossing point. It is tracked per ring by which side the shot was on last frame, so nothing tunnels through at speed.' },
        { tag: 'cost', label: 'It holds you too', detail: 'A magistrate standing on the ground is subject to their own wall. Only the flight stance passes through it.' },
        { tag: 'utility', label: 'One per side', detail: 'Raising a second ring sinks the first within 120ms rather than stacking two cages.' },
      ],
      upgrade: {
        basics:
          'World Maker. Standing within 152px of the centre of a ring of your own gives +25% move speed '
          + 'and +25% on every damage figure Justice deals. The arena itself is re-fitted as well: every '
          + 'border wall grows iron spikes dealing 20 damage to any enemy within 40px, once every 2 seconds '
          + 'per body rather than per wall, so a corner is not worth double. They are owner-scoped — they '
          + 'hurt everything you are allowed to hurt and never you — and they travel: a wall ripped out by '
          + 'Bind carries its spikes across the arena on its leading face, so the crossing costs 20 on top '
          + 'of the shove. The 15-second hole a ripped wall leaves has no spikes in it at all.',
        effects: [
          { tag: 'buff', label: 'Home ground', requiresUpgrade: 'e', detail: '+25% move speed and +25% damage on every figure Justice deals, for as long as you are within 152px of the centre of a ring of your own.' },
          { tag: 'damage', label: 'The spikes', requiresUpgrade: 'e', detail: '20 damage to any enemy within 40px of a standing arena wall, once every 2 seconds per body — not per wall, so a corner is not worth double.' },
          { tag: 'utility', label: 'Only yours bite', requiresUpgrade: 'e', detail: 'The spikes are owner-scoped: they hurt everything you are allowed to hurt and never you.' },
          { tag: 'summon', label: 'They travel', requiresUpgrade: 'e', detail: 'A wall ripped out by Bind carries its spikes across the arena on its leading face, so the crossing costs 20 on top of the shove.' },
          { tag: 'utility', label: 'And they leave', requiresUpgrade: 'e', detail: 'The 15-second hole a ripped wall leaves behind has no spikes in it at all — that side of the arena is safe until the border comes back.' },
        ],
      },
      notes: [
        'Who is inside and who is outside is decided once, at the cast, by a 152px distance check. Anything that joins the fight afterwards — an Invasion husk spawned later — is not on the list at all and walks through the marble as though it were not there.',
        'Casting it on top of the enemy locks them in with you; casting it on yourself and taking off is the trick, because you can then leave and they cannot follow.',
        'Eight seconds of a full circle is the longest hard denial in the kit, and it costs nothing but the 14s cooldown.',
      ],
    },

    'justice-sheer-will': {
      basics:
        'A toggle costing 10 Willpower a second against the standing 5 of regen — a net 5, so 20 '
        + 'seconds from a full bar. While it burns you move 20% faster, and the moment a hit lands on you '
        + 'it cows the attacker: 25% less damage from everything for 3 seconds, renewed by every further '
        + 'hit, and that same hit arms the next damage figure Justice deals at ×1.33, announced as "⚖️ '
        + 'RIGHTEOUS +33%" and spent once. Pressing R again releases it for free; running the bar to zero '
        + 'forces it off. Needs at least 5 Willpower to switch on, 1.2s between presses.',
      cast: 'R toggles it on and off. Needs at least 5 Willpower to switch on; 1.2s between presses.',
      effects: [
        { tag: 'buff', label: 'Speed', detail: '+20% move speed for as long as it is burning.' },
        { tag: 'cost', label: 'The burn', detail: '10 Willpower a second against the standing 5 a second of regen — a net 5, so 20 seconds from a full bar.' },
        { tag: 'shield', label: 'Cowed attackers', detail: 'The moment a hit lands on you, you take 25% less damage from everything for 3 seconds. Every further hit renews the 3 seconds.' },
        { tag: 'buff', label: 'Righteous', detail: 'That same hit arms the next damage figure Justice deals: ×1.33, rounded, announced as "⚖️ RIGHTEOUS +33%", and spent once.' },
        { tag: 'utility', label: 'Switching off', detail: 'Pressing R again releases it for free ("Will released"). Running the bar to zero forces it off with "💤 WILL SPENT".' },
      ],
      upgrade: {
        basics:
          'Your health cannot be driven below 1 while Sheer Will is on — a floor on the subtraction '
          + 'rather than invulnerability, so the hit resolves and the number shows and the health stops. '
          + 'Standing on that last point doubles the burn to 20 Willpower a second, a net 15 down, so a '
          + 'full bar buys under 7 seconds of it, and switching off or emptying the bar lifts the floor '
          + 'immediately with no grace period. It also makes your Pillar of Flame solid: enemies are held '
          + 'on whichever side they were last seen clear of, pressed against the 42px face — which is '
          + 'inside the damage band, so a blocked enemy takes the full 6 damage every 500ms for as long as '
          + 'they are pinned there.',
        effects: [
          { tag: 'shield', label: 'You cannot die', requiresUpgrade: 'r', detail: 'Health cannot be driven below 1 while Sheer Will is on. It is a floor on the subtraction, not invulnerability — the hit resolves, the number shows, the health stops.' },
          { tag: 'cost', label: 'The price of the floor', requiresUpgrade: 'r', detail: 'At 1 health the burn doubles to 20 Willpower a second — a net 15 down, so a full bar buys under 7 seconds of standing on the last point.' },
          { tag: 'utility', label: 'When it ends', requiresUpgrade: 'r', detail: 'Switching Sheer Will off, or running the bar to zero, lifts the floor immediately. There is no grace period on the other side of it.' },
          { tag: 'control', label: 'Solid fire', requiresUpgrade: 'r', detail: 'Your Pillar of Flame becomes a wall: enemies are held on whichever side of it they were last seen clear of, pressed against the 42px face.' },
          { tag: 'dot', label: 'And it still burns', requiresUpgrade: 'r', detail: 'The face they are held against is inside the damage band, so a blocked enemy takes the full 6 damage every 500ms for as long as they are pinned there.' },
        ],
      },
      notes: [
        'Both of the good halves need you to have been hit. Turning it on and then not being touched buys 20% speed and nothing else at all.',
        'Righteous is spent by whatever Justice damage lands next, and every source counts — a 6-point flame pillar tick will happily eat it and become 8.',
        'The damage cut is written to your own incoming multiplier rather than to the attacker, so it stacks multiplicatively with flight\'s +20% instead of replacing it.',
      ],
    },

    'justice-flight': {
      basics:
        'Takes you into the air for as long as the bar allows: +33% move speed, +20% damage taken from '
        + 'every source, and a drain of 2 Willpower a second against 5 of regen, so flying is a net gain '
        + 'of 3 rather than a cost. The tray becomes a different five — Spear of Heaven, Bind, Pillar of '
        + 'Flame, Descend and Executioner — and the ground five are unreachable until you land. You '
        + 'pass through your own Coliseum ring freely and nobody else does, enemy puddles stop halving '
        + 'your speed, and damage from any source that has not moved in the last 3 seconds cannot land on '
        + 'you. Needs 5 Willpower, 2.5s cooldown, and it ends with Descend or on its own when the bar '
        + 'empties.',
      cast: 'F. Needs at least 5 Willpower. 2.5s cooldown. Flight ends with Descend, or on its own when the bar empties.',
      effects: [
        { tag: 'movement', label: 'Speed', detail: '+33% move speed the whole time you are up.' },
        { tag: 'cost', label: 'Vulnerable', detail: '+20% damage taken from every source while airborne.' },
        { tag: 'resource', label: 'The drain', detail: '2 Willpower a second against 5 a second of regen — flying is a net gain of 3 a second, not a cost.' },
        { tag: 'utility', label: 'A different five', detail: 'The tray becomes Spear of Heaven, Bind, Pillar of Flame, Descend and Executioner. The ground five are unreachable until you land.' },
        { tag: 'shield', label: 'Over your own walls', detail: 'You pass through your own Coliseum ring freely. Nobody else does, including anyone trapped inside it.' },
        { tag: 'shield', label: 'Hovering', detail: 'Enemy puddles no longer halve your speed, and damage from any source that has not moved in the last 3 seconds cannot land on you.' },
      ],
      notes: [
        'The bar emptying grounds you with "🪶 Grounded" and drops any chain you had out, in flight or already hooked.',
        'Because flight nets +3 Willpower a second and Sheer Will nets −5, the two together are −7 — about 14 seconds of both from a full bar.',
        'Taking off inside your own Coliseum with the enemy in it is the strongest thing the stance does: you can leave, and they have eight seconds of marble to look at.',
      ],
    },

    'justice-judgement-day': {
      basics:
        'Takes whoever you have the most evidence on to court. The fight stops and you have 9 seconds to '
        + 'pick which pieces to show, up to 3. Six jurors then vote. Each piece adds 40% to the odds of a '
        + 'conviction, your missing health adds up to 67%, and the first 50% of all that is lost: one piece '
        + 'at full health convinces nobody. Convicted, they are chained to the floor and disarmed for 1.4 to '
        + '2.4 seconds, then nerfed in every regard for 6 to 11. Everything you showed is gone whichever way '
        + 'the vote goes. It needs at least one piece of evidence on somebody, or Q does nothing and is not '
        + 'spent.',
      cast: 'Q. Click the evidence or press 1, 2 and 3, then PRESENT, Q or SPACE. Presenting nothing presents all of it. Ultimate.',
      effects: [
        { tag: 'utility', label: 'The odds', detail: '40% a piece, plus up to 67% for your missing health, minus 50%. Three pieces convict 70% of the time at full health, and always from 55% health down.' },
        { tag: 'control', label: 'Chained down', detail: 'Rooted and disarmed for 1.2 seconds plus 0.2 for every piece shown.' },
        { tag: 'debuff', label: 'The sentence', detail: '5 seconds plus 1 for every piece: less damage, speed, healing and ultimate charge, longer cooldowns, and they take more damage.' },
        { tag: 'debuff', label: 'How heavy', detail: 'Three pieces: −28% damage, −28% speed, +42% cooldowns (and Click another 21% on top), +21% damage taken, −56% healing, −49% ultimate charge.' },
        { tag: 'shield', label: 'Recess', detail: 'Both of you are held and guarded while court sits, and everything Justice has running waits for it.' },
        { tag: 'cost', label: 'The evidence', detail: 'Whatever you showed is spent, guilty or not. Anything you kept back stays over their head.' },
      ],
      upgrade: {
        basics:
          'Blind Justice. Click a piece of evidence over somebody\'s head to reinforce it with 20 Willpower: '
          + 'it shines blue. In court a blue piece adds 60% to the odds instead of 40, and counts double toward '
          + 'the sentence, both how long it runs and how hard it bites. Three of them convict at any health, '
          + 'for 11 seconds, at full weight.',
        effects: [
          { tag: 'cost', label: 'Reinforcing', requiresUpgrade: 'q', detail: '20 Willpower a piece, one click each, any time it is hanging there. The click does not also swing your spear.' },
          { tag: 'utility', label: 'More convincing', requiresUpgrade: 'q', detail: '+60% to the odds instead of +40%.' },
          { tag: 'debuff', label: 'Worse punishments', requiresUpgrade: 'q', detail: 'Three blue pieces: −40% damage, −40% speed, +60% cooldowns, +30% damage taken, −80% healing, −70% ultimate charge, for 11 seconds.' },
        ],
      },
      notes: [
        'The bar at the top of the table is the true chance, and it moves as you pick.',
        'Being hurt helps: the same two pieces are 30% at full health and near certain at a sliver.',
        'With Combo Excelsius at S rank or above, any single piece convicts.',
        'Evidence weakens them while it hangs there, so a case you are not sure of can be worth more left alone.',
      ],
    },

    // ── Flight stance ───────────────────────────────────────────────
    'justice-spear-throw': {
      basics:
        'The flight stance\'s click: a spear thrown at the cursor at 800 px/s that bursts for 20 damage '
        + 'to everything within 64px. It goes off on coming within 18px of the point you aimed at, within '
        + '24px of any enemy on the way, or on reaching the arena edge, whichever happens first. The kit '
        + 'steps and paints this one itself rather than spawning a sprite, so nothing that blocks, steals '
        + 'or reflects shots can touch it — and it flies straight through a Coliseum wall. 1.5s between '
        + 'throws.',
      cast: 'Click, thrown at the cursor. 1.5s between throws.',
      effects: [
        { tag: 'damage', label: 'The burst', detail: '20 damage to everything within 64px of where it goes off.' },
        { tag: 'movement', label: 'The flight', detail: '800 px/s from your hand toward the cursor.' },
        { tag: 'utility', label: 'What sets it off', detail: 'Coming within 18px of the point you aimed at, coming within 24px of any enemy on the way, or reaching the arena edge. Whichever happens first.' },
        { tag: 'utility', label: 'Not a projectile', detail: 'The kit steps and paints this one itself rather than spawning a sprite, so nothing that blocks, steals or reflects shots can touch it — and it flies straight through a Coliseum wall.' },
      ],
      upgrade: {
        basics:
          'A loaded spear (right-click, 20 Willpower) bursts for 25% more, sets everybody in the blast alight '
          + 'in blue for 4 seconds, and leaves a blazing puddle 58px across the middle for 5 seconds. Anybody '
          + 'standing in it stays alight.',
        effects: [
          { tag: 'dot', label: 'Blue flame', requiresUpgrade: 'click', detail: 'Everybody inside the burst: 3 damage every 500ms for 4 seconds, and 20% more damage taken from everything.' },
          { tag: 'area', label: 'The puddle', requiresUpgrade: 'click', detail: '58px radius, 5 seconds. It relights anybody who touches it, so the 4 seconds start when they leave.' },
        ],
      },
      notes: [
        'Because it bursts on the first body inside 24px, aiming past somebody still catches them on the way through.',
        'Compare the ground click: 800ms for 20 in a wedge plus a 15 spear, versus 1.5s for 20 in a 64px circle you can place anywhere. The air trades rate for placement.',
        'It goes off on the arena edge rather than vanishing, so a wild throw still makes a burst somebody could be standing in.',
      ],
    },

    'justice-bind': {
      basics:
        'E throws a chain at the cursor at 1050 px/s that deals 10 damage to every body it passes '
        + 'through, once each, and does not stop for anyone. It sinks into whichever arena edge it '
        + 'reaches and hangs there 7 seconds — "⛓️ HOOKED — press E" — before rotting off. Pressing E '
        + 'again rips that whole wall out, free because the throw already paid for it: a 26px slab '
        + 'spanning the full width or height of the arena, crossing at 300 px/s, pinning anything its '
        + 'face touches 33px in front of it with the wall\'s own velocity and a 260ms stun renewed every '
        + 'frame for the entire crossing. Reaching the far side it comes apart for 20 damage and a '
        + '2-second stun to every enemy in the arena, wherever they are standing, and the edge it came '
        + 'from is missing for 15 seconds. Hooking into a wall that is already lying somewhere else gives '
        + '"⛓️ Nothing there" and spends the anchor for nothing. 5s cooldown on the throw.',
      cast: 'E throws the chain at the cursor (5s cooldown). E again while it is hooked rips the wall out, and that recast is free — the throw already paid for it.',
      effects: [
        { tag: 'damage', label: 'The chain', detail: '10 damage to every body it passes through, once each. 1050 px/s, and it does not stop for anyone.' },
        { tag: 'summon', label: 'Hooked', detail: 'It sinks into whichever arena edge it reaches and stays there for 7 seconds — "⛓️ HOOKED — press E" — then rots off on its own.' },
        { tag: 'summon', label: 'The slab', detail: 'The whole wall: 26px thick, spanning the full width or height of the arena, crossing at 300 px/s.' },
        { tag: 'control', label: 'Shoved', detail: 'Anything the face touches is pinned 33px in front of it, given the wall\'s own velocity and stunned for 260ms, renewed every frame — for the entire crossing.' },
        { tag: 'damage', label: 'The impact', detail: 'Reaching the far side, it comes apart for 20 damage and a 2-second stun — and that lands on every enemy in the arena, wherever they happen to be standing.' },
        { tag: 'utility', label: 'The hole', detail: 'The edge it came from is missing for 15 seconds. Hooking into a wall that is already lying somewhere else gives "⛓️ Nothing there" and spends the anchor for nothing.' },
      ],
      upgrade: {
        basics:
          'A crossing wall now carries spikes: 20 damage to anything it touches, once every 2 seconds per '
          + 'body, on top of the shove and the 260ms stun. The edge it came from is spikeless for the 15 '
          + 'seconds it is missing, so ripping a wall out disarms that side of the arena.',
        effects: [
          { tag: 'damage', label: 'Spiked slab', requiresUpgrade: 'e', detail: '20 damage to anything the crossing wall touches, once every 2 seconds per body, on top of the shove and the 260ms stun.' },
          { tag: 'utility', label: 'The hole is safe', requiresUpgrade: 'e', detail: 'The edge it came from is spikeless for the 15 seconds it is missing — ripping a wall out disarms that side of the arena.' },
        ],
      },
      notes: [
        'The impact has no distance check at all. Twenty damage and two seconds of stun on everybody, from anywhere, is the largest piece of control Justice owns, and it is not aimed.',
        'The hole in the border is painted, not opened — nothing can leave the arena through it. All it does is stop that wall being ripped twice inside 15 seconds.',
        'Landing (or being grounded by an empty bar) drops the anchor and any chain still in flight. This is an air-only tool from throw to impact.',
        'Three bodies in a line take 10 each on the way out — the chain is a pierce, not a shot.',
      ],
    },

    'justice-pillar': {
      basics:
        'Raises a wall of fire from the top of the arena to the bottom at the cursor\'s x — only the x '
        + 'is read — clamped 26px in from either wall, 26px either side of the line, for 8 seconds. Any '
        + 'enemy within 42px takes 6 damage every 500ms, 12 a second, so 96 to somebody who stands in it '
        + 'the whole time, and moves at ×0.75 speed; a second pillar does not stack, the first one found '
        + 'wins. Your own pillar neither burns nor slows you. 14s cooldown.',
      cast: 'R, at the cursor. Only the cursor\'s x is read; the pillar is always full height. 14s cooldown, 8s of fire.',
      effects: [
        { tag: 'area', label: 'The wall', detail: 'Top of the arena to the bottom, 26px either side of the line, placed at the cursor\'s x and clamped 26px in from either wall. 8 seconds.' },
        { tag: 'dot', label: 'Burning', detail: '6 damage every 500ms — 12 a second — to any enemy within 42px of the line. 96 damage to somebody who stands in it the whole 8 seconds.' },
        { tag: 'control', label: 'Wading', detail: '×0.75 move speed to anyone in that same 42px band. It does not stack with a second pillar — the first one found wins.' },
        { tag: 'utility', label: 'Yours is yours', detail: 'Your own pillar neither burns nor slows you. Only the other side\'s does.' },
      ],
      upgrade: {
        basics:
          'The pillar becomes a real wall: enemies cannot cross it, each held on whichever side of the '
          + '42px band they were last seen clear of with their horizontal velocity stopped dead. The face '
          + 'they are held at is inside the burn band, so a blocked enemy takes the full 12 a second for as '
          + 'long as they lean on it. Anything the game has declared unstoppable walks through exactly as '
          + 'before — it is hard control and obeys the same rule everything else does.',
        effects: [
          { tag: 'control', label: 'A real wall', requiresUpgrade: 'r', detail: 'Enemies cannot cross. Each one is held on whichever side of the 42px band they were last seen clear of, and their horizontal velocity is stopped dead.' },
          { tag: 'dot', label: 'Pressed against it', requiresUpgrade: 'r', detail: 'The face they are held at is inside the burn band, so a blocked enemy takes the full 6 damage every 500ms — 12 a second — for as long as they lean on it.' },
          { tag: 'utility', label: 'Unstoppable passes', requiresUpgrade: 'r', detail: 'Anything the game has declared unstoppable walks through it exactly as before. The wall is hard control and obeys the same rule everything else does.' },
        ],
      },
      notes: [
        'The y of your cursor is thrown away. Aiming this is a one-dimensional decision.',
        'Each tick passes through Sheer Will\'s Righteous bonus, so the first 6 after being hit is an 8 — a wasteful place for the amplifier to land.',
        'The AI is told about hostile pillars explicitly and steers around a 60px-wide danger band, so against an NPC this is genuinely area denial rather than free damage.',
        'Nothing stops two of your pillars being up at once; the 14s cooldown against an 8s life is the only limit.',
      ],
    },

    'justice-descend': {
      basics:
        'Ends flight immediately: the +33% speed, the +20% damage taken and the 2 Willpower a second '
        + 'all stop at once, and the tray is rebuilt as the ground five — Spear Thrust, Coliseum, Sheer '
        + 'Will, Flight of the Valkyrie, Judge, Jury. Any anchored chain and any chain still flying is '
        + 'let go the moment you land, and the wall you were about to rip out stays where it is. Your own '
        + 'Coliseum ring applies to you again from the frame you touch down. 0.5s cooldown.',
      cast: 'F while airborne. 0.5s cooldown.',
      effects: [
        { tag: 'movement', label: 'Landing', detail: 'Ends flight immediately: the +33% speed, the +20% damage taken and the 2 Willpower a second all stop at once.' },
        { tag: 'utility', label: 'The tray', detail: 'The ability row is rebuilt as the ground five: Spear Thrust, Coliseum, Sheer Will, Flight of the Valkyrie, Judge, Jury.' },
        { tag: 'cost', label: 'What you drop', detail: 'Any anchored chain and any chain still flying is let go the moment you land. The wall you were about to rip out stays where it is.' },
        { tag: 'utility', label: 'Back in the cage', detail: 'Your own Coliseum ring applies to you again from the frame you touch down.' },
      ],
      upgrade: {
        basics:
          'A landing you chose arms an axe for 5 seconds: Click deals 5 damage in a 90° arc inside 84px '
          + 'on a 100ms cooldown — about 20 swings, or 100 damage, if every one lands — auto-firing while '
          + 'the button is held rather than clicked, and each swing shoves you 22px over 110ms along the '
          + 'direction you are already moving, roughly +200 px/s. No spear is thrown by an axe swing. Being '
          + 'dropped by an empty Willpower bar gives you nothing.',
        effects: [
          { tag: 'damage', label: 'The axe', requiresUpgrade: 'f', detail: '5 seconds in which Click deals 5 damage in a 90° arc inside 84px on a 100ms cooldown — about 20 swings, or 100 damage, if every one lands.' },
          { tag: 'movement', label: 'The rush', requiresUpgrade: 'f', detail: 'Each swing shoves you 22px over 110ms along the direction you are already moving, roughly +200 px/s while you keep the button down.' },
          { tag: 'utility', label: 'Auto-fire', requiresUpgrade: 'f', detail: 'Hold the mouse button rather than clicking. No spear is thrown by an axe swing.' },
          { tag: 'cost', label: 'Pressed, not forced', requiresUpgrade: 'f', detail: 'Only a landing you chose arms it. Being dropped by an empty Willpower bar gives you nothing.' },
        ],
      },
      notes: [
        'Landing is on a 0.5s cooldown but taking off runs Flight\'s own 2.5s, so a round trip has a floor of about three seconds.',
        'Running the bar to zero does exactly this for you, with "🪶 Grounded" instead — including the dropped chain.',
        'Landing inside a Coliseum you raised and then flew out of will simply hold you outside it. The wall remembers which side you were on when it went up.',
      ],
    },

    'justice-seraphim': {
      basics:
        'Turns you into the red angel of death for 10 seconds: +10% damage, +10% speed, 5% off every '
        + 'cooldown and 5% less damage taken. Flying costs no Willpower and its 20% weakness is gone. Press '
        + 'Q again in the air to burn a piece of evidence, up to 3: each is worth another 10% damage, 6% '
        + 'speed, 6% off cooldowns and 6% less damage taken, and 2 more seconds. Landing does not end it.',
      cast: 'Q to change. Q again, in the air, burns one piece of evidence. Ultimate; the presses after the first are free.',
      effects: [
        { tag: 'buff', label: 'The angel', detail: '10 seconds of +10% damage, +10% speed, −5% cooldowns and −5% damage taken, with no evidence at all.' },
        { tag: 'resource', label: 'Burning evidence', detail: 'Each piece: +10% damage, +6% speed, −6% cooldowns, −6% damage taken and 2 seconds more. Three at most.' },
        { tag: 'buff', label: 'Fed to the full', detail: 'Three plain pieces: +40% damage, +28% speed, −23% cooldowns, −23% damage taken, 16 seconds.' },
        { tag: 'shield', label: 'Better wings', detail: 'No Willpower drain and none of flight\'s +20% damage taken for as long as the form lasts.' },
      ],
      upgrade: {
        basics:
          'Blind Justice. A piece you have reinforced with 20 Willpower is worth 60% more when it is burned: '
          + '+16% damage, +9.6% speed, and 9.6% each off cooldowns and damage taken.',
        effects: [
          { tag: 'buff', label: 'Blue evidence', requiresUpgrade: 'q', detail: 'Three of them: +58% damage, +39% speed, −34% cooldowns and −34% damage taken.' },
        ],
      },
      notes: [
        'The best piece goes first: a blue one if there is one.',
        'Burning evidence takes that weakness off them, so the last piece is a choice between their strength and yours.',
        'Taking the form down to the floor is allowed, and so is Death from Above on the way.',
      ],
    },
  },

  mastery: {
    'combo-excelsius': {
      basics:
        'A style meter fed by thirty-five named combos, climbing six ranks — D, C, B, A, S, SS — at 100 '
        + 'style each, with overflow carrying into the next rank and a lost rank dropping you to 60 '
        + 'rather than zero. It bleeds the whole time: 2 a second at D, 3 at C, 4 at B, 6 at A, 8 at S '
        + 'and 11 at SS, so a rank is held rather than reached. Each rank pays Willpower regeneration '
        + '(+15% at C rising to ×2 at SS, multiplying the regeneration rather than the net, so it is '
        + 'worth most while you are spending hardest), move speed (+4% at C to +22% at SS) and cooldowns '
        + '(−5% at C to −32% at SS, on every ability in both stances). No key.',
      cast: 'Passive — no key. The meter fills from thirty-five named combos and bleeds down the whole time.',
      effects: [
        { tag: 'resource', label: 'The ladder', detail: 'Six ranks — D, C, B, A, S, SS — 100 style each. Overflow carries into the next rank; a rank lost drops you to 60 rather than to zero.' },
        { tag: 'cost', label: 'The bleed', detail: '2 style a second at D, 3 at C, 4 at B, 6 at A, 8 at S and 11 at SS. A rank is held, not reached.' },
        { tag: 'buff', label: 'Willpower', detail: '+15% regeneration at C, +30% at B, +50% at A, +75% at S, ×2 at SS. It multiplies the regeneration, not the net — so it is worth most while you are spending hardest.' },
        { tag: 'buff', label: 'Movement', detail: '+4% at C, +8% at B, +12% at A, +17% at S, +22% at SS.' },
        { tag: 'buff', label: 'Cooldowns', detail: '−5% at C, −10% at B, −16% at A, −24% at S, −32% at SS, on every ability in both stances.' },
        { tag: 'debuff', label: 'Beyond Justice', requiresMastery: true, detail: 'At S and above the jury never acquits: any single piece of evidence convicts, with I AM BEYOND JUSTICE across the screen as court opens.' },
      ],
      notes: [
        'All thirty-five combos are written out on the Rules of Law page of this screen — what each one is worth and exactly what you have to do.',
        'The biggest single award in the table is Last Word (50): a kill made while you are under a tenth of your own health.',
        'Most combos carry a re-award gate of a few seconds, so a repeatable interaction — a pillar somebody is standing in, a wall they are pinned against — cannot be tapped for style.',
        'The meter is the player\'s alone. A bot has no mastery loadout to switch the passive on with.',
      ],
    },
    testament: {
      basics:
        'One ability with a half for each stance. On the ground, 30 Willpower buys a blue aura for 4 '
        + 'seconds, and every 26px you cover in it gathers a small spear, 48 at most; when it ends they all '
        + 'go for the nearest enemy at 2 damage each. In the air, 25 Willpower buys a 300px dash in 280ms '
        + 'behind a wave 116px wide: 22 damage to everybody it meets, and they are carried along in front of '
        + 'it. Dash into a wall you have ripped out and it shatters, for 45 damage and a 1.2 second stun to '
        + 'anybody touching it.',
      cast: 'C, in either stance. 15 seconds of cooldown after the ground half, 9 after the air half.',
      effects: [
        { tag: 'summon', label: 'Distance into spears', detail: 'One for every 26px moved during the 4 seconds, 48 at most. Speed is damage: a plain run is about 25, and Sheer Will inside your own Coliseum fills more of it.' },
        { tag: 'damage', label: 'The volley', detail: '2 damage a spear, let go 35ms apart, homing. They pick a new target if the first one dies.' },
        { tag: 'movement', label: 'The dash', detail: '300px in 280ms toward the cursor.' },
        { tag: 'control', label: 'The wave', detail: '22 damage to everybody it meets, and they are pushed along in front of you to wherever you stop.' },
        { tag: 'damage', label: 'Shattering a wall', detail: '45 damage and 1.2 seconds stunned to every enemy within 62px of a moving wall you dash into. The wall is gone.' },
      ],
      notes: [
        'The volley goes for whoever is nearest when the aura ends, not where you are aiming.',
        'A wall you shatter never reaches the far side, so its 20 damage and 2 second stun are traded away.',
        'Both halves share one cooldown.',
      ],
    },
  },
};

export default justice;
