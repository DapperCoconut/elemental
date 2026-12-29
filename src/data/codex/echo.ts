import { ElementCodex } from '../AbilityCodex';

/**
 * Echo — the element that turns the lights off.
 *
 * Verified against `src/elements/echo.ts`, `kits/EchoKit.ts`, the five shop upgrades in
 * `data/Upgrades.ts`, the Beacon perk in `data/Perks.ts` and the two mastery enhancements in
 * `data/Mastery.ts`.
 */
const echo: ElementCodex = {
  identity:
    'The only element that changes what you can see. Pick Echo and the arena goes black except '
    + 'for a circle around you — for both of you — and the whole match becomes a question of who '
    + 'knows where the other one is. Every key is an answer to that question and every one of them '
    + 'is a gamble: the click is a bouncing shout you fire into the dark and hope finds somebody, '
    + 'E is a literal guess at a patch of floor that punishes you for being wrong, R hands you a '
    + 'lantern that makes you the brightest thing in the room, F turns you into a bat, and Q takes '
    + 'the dark off everything at once. Echo does perfectly ordinary damage. What it actually '
    + 'plays for is information.',

  passives: [
    {
      emoji: '🌑',
      name: 'The Dark',
      basics:
        'The whole arena is under a sheet — bodies, projectiles, hazards and health bars alike — and '
        + 'you see 90px of clear ground around you, 128px with the lantern lit, and only 45px in bat '
        + 'form, because a bat sees by sound rather than by light. A landed Guess opens an 80px window '
        + 'for half a second, an Echo summon shows itself, 30px round, and Total Eclipse takes the '
        + 'sheet off the whole arena for 4 seconds. Under mastery, warping to a bloom leaves you glowing '
        + 'for 8 seconds with your own light ×1.25 wider — 112px normally, 160px with the lantern up.',
      effects: [
        { tag: 'utility', label: 'How far you see', detail: '90px of clear ground around you normally. 128px with the lantern lit, and only 45px in bat form — a bat sees by sound, not by light.' },
        { tag: 'utility', label: 'What the dark hides', detail: 'Everything. Bodies, projectiles, hazards and health bars are all painted under the sheet.' },
        { tag: 'utility', label: 'What lifts it', detail: 'A landed Guess opens an 80px window for half a second. An Echo summon shows itself, 30px round. Total Eclipse takes the sheet off the whole arena for 4 seconds.' },
        { tag: 'buff', label: 'Bioluminescence', detail: 'Warping to a bloom leaves you glowing for 8 seconds: your own light is ×1.25 wider, which is 112px normally and 160px with the lantern up.', requiresMastery: true },
      ],
      notes: [
        'The lantern is the element\'s central tension: 128px is nearly half again the base circle, and it makes you visible to somebody who can only see 90px.',
        'The Torch divine perk replaces the steady circle with a flame — half again as wide at full health, guttering down to 30% of normal once you have soaked 350 raw damage. It reads damage taken rather than current health, so healing cannot relight it.',
      ],
    },
    {
      emoji: '👂',
      name: 'Hypersense',
      basics:
        'Your ears hear the bullet before you do. Every 3 seconds the next shot about to hit you is dodged '
        + 'for you, 145px to the side and untouchable for 0.28 seconds on the way. In bat form it is ready '
        + 'every 1 second.',
      effects: [
        { tag: 'movement', label: 'The dodge', detail: '145px sideways out of a shot\'s path when it is 0.3 seconds from landing. It does not spend your own dodge.' },
        { tag: 'shield', label: 'Untouchable on the way', detail: '0.28 seconds, the same as a dodge you make yourself.' },
        { tag: 'utility', label: 'How often', detail: 'Every 3 seconds, or every 1 second in bat form.' },
        { tag: 'cost', label: 'Only bullets', detail: '0 help against melee, beams, blasts or anything on the floor.' },
      ],
      notes: [
        'It goes off on the next shot that would land, so a weak one can bait it out ahead of a strong one.',
      ],
    },
  ],

  abilities: {
    'echo-shot': {
      basics:
        'Shouts a shockwave at the cursor: a crescent about 110px from horn to horn that deals 18 damage '
        + 'to the first body anywhere along its front, travelling 440 px/s and bouncing off the arena '
        + 'edges up to 5 times before it dies, '
        + 'with each bounce gated at 0.5s so a corner cannot eat two at once. Every bounce throws a chirp '
        + 'back off the wall it hit and knocks three motes loose, which is genuinely readable information '
        + 'about where the walls are in the dark, and the collapse that lands is bigger the further it '
        + 'came — 46px plus 6 per bounce — so the shape tells you how far the shot had gone. Whoever it hits is '
        + 'exposed: a squiggling outline over the dark for 2 seconds. 2s cooldown. Right click, held with the '
        + 'cursor on an enemy within 340px, lashes them with sonic whips: 10 damage every 0.4 seconds, and red '
        + 'lash marks round them for 5 seconds that your claws cut 50% deeper into.',
      cast: 'Click, aimed at the cursor. 2s cooldown. Hold right click on an enemy for the whips.',
      effects: [
        { tag: 'damage', label: 'The hit', detail: '18 damage to the first body anywhere along the front — a crescent about 110px wide and 16px deep, so what you see is what connects. The shout is spent on that first body.' },
        { tag: 'area', label: 'The flight', detail: '440 px/s, bouncing off the arena edges up to 5 times before it dies. Each bounce is gated at 0.5s so a corner cannot eat two at once.' },
        { tag: 'utility', label: 'Exposed', detail: 'Whoever it hits wears a squiggling outline you can see through the dark for 2 seconds.' },
        { tag: 'damage', label: 'Sonic whips', detail: 'Hold right click with the cursor within 42px of an enemy, up to 340px away: 10 damage every 0.4 seconds.' },
        { tag: 'debuff', label: 'Lashed', detail: 'Red marks in a 95px area round them for 5 seconds, seen through the dark. Claws deal 50% more to them.' },
        { tag: 'utility', label: 'It maps the room', detail: 'Every bounce throws a chirp back off the wall it hit and knocks three motes loose, which is genuinely readable information about where the walls are in the dark.' },
        { tag: 'utility', label: 'The collapse scales with travel', detail: 'The wavefront that lands is bigger the further it came — 46px plus 6 per bounce, with more arcs and a longer ring. Cosmetic, but it tells you how far the shot had gone.' },
      ],
      upgrade: {
        basics:
          'On each bounce the shout rotates 60% of the way from its current heading toward your cursor, '
          + 'keeping the same 440 px/s. It steers at the walls rather than continuously, so a shout with '
          + 'nothing to bounce off travels perfectly straight.',
        effects: [
          { tag: 'buff', label: 'The bend', detail: 'On each bounce the shout rotates 60% of the way from its current heading toward your cursor, keeping the same 440 px/s.', requiresUpgrade: 'click' },
          { tag: 'utility', label: 'Only on a bounce', detail: 'It steers at the walls, not continuously. A shout with nothing to bounce off travels perfectly straight.', requiresUpgrade: 'click' },
        ],
      },
      notes: [
        'Five bounces at 440 px/s is several seconds of a live shot in the arena, which is why the click is the element\'s primary damage rather than an opener.',
        'A bot\'s Re-location bends toward the player\'s actual position rather than a cursor, which makes an upgraded Echo opponent\'s shouts genuinely hard to shake.',
      ],
    },

    'echo-guess': {
      basics:
        'A guess at where they are standing. Within 44px of where you pointed is 30 damage plus a '
        + 'half-second reveal of the spot; within 90px is 15, because the wash is wider than the guess '
        + 'and being roughly right is still worth something. Being wrong leaves you Disoriented — 50% '
        + 'move speed for 3 seconds — and the cooldown is gone, which is the single worst thing you can '
        + 'do to yourself in this element. The wash it throws is tight when it lands and loose when it '
        + 'does not, so the shape alone tells you whether you were right. 5s cooldown.',
      cast: 'E, aimed at the cursor. 5s cooldown. The wash it throws is tight when it lands and loose when it does not, so the shape alone tells you whether you were right.',
      effects: [
        { tag: 'damage', label: 'A direct hit', detail: '30 damage within 44px of where you pointed, plus a 0.5-second reveal of the spot.' },
        { tag: 'damage', label: 'A near miss', detail: '15 damage if they are within 90px — the wash is wider than the guess, so being roughly right is still worth something.' },
        { tag: 'cost', label: 'Being wrong', detail: 'Disoriented: 50% move speed for 3 seconds, and the cooldown is gone. It is the single worst thing you can do to yourself in this element.' },
      ],
      upgrade: {
        basics:
          'Any correct guess knocks 4 seconds straight off the cooldown, leaving 1, and it counts the '
          + '15-damage near miss as well as the 30.',
        effects: [
          { tag: 'buff', label: 'The chain', detail: '4 seconds knocked straight off the cooldown on any correct guess, leaving 1 second. It works on the 15-damage near miss as well as the 30.', requiresUpgrade: 'e' },
        ],
      },
      notes: [
        'A chain of guesses at 1 second each is by a distance the highest damage output in the element — and one miss ends it, spends five seconds and halves your speed.',
        'A shout that lands shows you their outline for 2 seconds, which turns the next Guess into a sure thing.',
      ],
    },

    'echo-lantern': {
      basics:
        'One key, two jobs, decided by whether a body is within 35px of the cursor. Away from a body it '
        + 'toggles the lantern: 128px of vision instead of 90 until 3 hits, of any size, break the glass. On '
        + 'a body it tears an Echo off them: a pale double with 25 HP that lives 10 seconds, wears their '
        + 'element and fights them with their own attacks at 60% damage. 10s cooldown.',
      cast: 'R. 10s cooldown. A body within 35px of the cursor summons; anything else toggles the lantern.',
      effects: [
        { tag: 'utility', label: 'The lantern', detail: 'A toggle: 128px of vision instead of 90 for as long as it stays lit. Pressing R again puts it out.' },
        { tag: 'cost', label: 'It breaks', detail: '3 hits that cost you health, however small, and the glass goes.' },
        { tag: 'summon', label: 'The Echo', detail: '25 HP for 10 seconds. It keeps about 170px away and sidesteps, or walks right up if their attack is a short one.' },
        { tag: 'damage', label: 'Their own attacks', detail: 'It casts the element\'s real click and its damaging abilities at 60% damage, 1.5 times as far apart. It leaves out ultimates, held abilities and anything that would move, heal or shield you.' },
        { tag: 'damage', label: 'When the attack comes to nothing', detail: 'A plain bolt in their colour instead, for 7 damage.' },
        { tag: 'utility', label: 'You can see it', detail: 'It shows itself through the dark, 30px round.' },
      ],
      upgrade: {
        basics:
          'The lantern spills its light as you walk: a trail on the floor that lasts 5 seconds and shows '
          + '48px round every step of it. Summoned Echoes light 62px of ground around them.',
        effects: [
          { tag: 'utility', label: 'The trail', detail: 'A pool of light every 24px you walk with the lantern lit. Each lasts 5 seconds and shows 48px round it.', requiresUpgrade: 'r' },
          { tag: 'utility', label: 'Lit summons', detail: 'Every Echo shows 62px of ground round it instead of 30.', requiresUpgrade: 'r' },
        ],
      },
      notes: [
        'Enemy shots cost a summon 8 HP each and are eaten by it, so four take one down.',
        'What you summon depends on who you fight: an Echo of a sniper snipes, an Echo of a brawler walks up and swings.',
        'The summon has to be aimed at an actual body. A shout that lands outlines them for 2 seconds, which is long enough.',
      ],
    },

    'echo-bat': {
      basics:
        'One key, two jobs, again decided by whether a body is within 35px of the cursor. Away from a '
        + 'body it is bat form: 5 seconds at ×2 move speed and half size, with vision cut from 90px to '
        + '45px and Hypersense ready every second. Your abilities are put away; hold right click for a '
        + 'barrage of claws, 4 damage every 0.16 seconds within 62px, 6 on a lashed enemy. F again '
        + 'changes you back. On a body it is a latch: 3 seconds held on them, untouchable, drinking 5 '
        + 'health every 0.5 seconds, and untouchable for 2 seconds more after letting go. 15s cooldown.',
      cast: 'F. 15s cooldown. A body within 35px of the cursor is latched on to; anything else is the form change. F again ends the form.',
      effects: [
        { tag: 'movement', label: 'Bat form', detail: '5 seconds at ×2 move speed and half size, with vision cut from 90px to 45px. Shouts, Guess, Lantern and Eclipse are locked out.' },
        { tag: 'damage', label: 'Claws', detail: 'Hold right click: 4 damage every 0.16 seconds to everyone in front of you within 62px. 6 to anyone lashed.' },
        { tag: 'movement', label: 'The latch', detail: '3 seconds. You are flown onto them at 500 px/s and held on their body, and you cannot move or cast.' },
        { tag: 'dot', label: 'The drink', detail: '5 damage every 0.5 seconds: 30 across the 3 seconds.' },
        { tag: 'heal', label: 'Lifesteal', detail: 'Every bite heals you for the same 5.' },
        { tag: 'shield', label: 'Untouchable', detail: 'Invincible for the whole latch and for 2 seconds after it ends.' },
        { tag: 'utility', label: 'F again', detail: 'Drops bat form at once. It costs 0, and the cooldown is already running.' },
      ],
      upgrade: {
        basics:
          'In bat form a click launches a smaller Echolocation: 60% of the size and 55% of the damage, '
          + 'every 0.9 seconds. Claws reach 98px and leave whoever they hit lashed. A latch also leaves '
          + 'an 8-second tag that pings them every 3 seconds, wherever they are.',
        effects: [
          { tag: 'damage', label: 'Squeaks', detail: 'Click in bat form for a shout of 10 damage, 60% of the size, every 0.9 seconds. It bounces and exposes like the full one.', requiresUpgrade: 'f' },
          { tag: 'area', label: 'Longer claws', detail: '98px instead of 62.', requiresUpgrade: 'f' },
          { tag: 'debuff', label: 'Lashing claws', detail: 'Every hit lashes for 5 seconds, so all but the first swipe deal 50% more.', requiresUpgrade: 'f' },
          { tag: 'utility', label: 'The tracker', detail: 'A latch leaves an 8-second tag: every 3 seconds the target is pinged wherever they are, through the dark.', requiresUpgrade: 'f' },
        ],
      },
      notes: [
        'Whips first, then the bat: lash marks last 5 seconds, which is as long as the form does.',
        'The 2 seconds after a latch are yours to walk away in, or to start whipping.',
        'Bat form doubles your speed and halves your sight, so it is much better at reaching somebody than at finding them.',
      ],
    },

    'echo-eclipse': {
      basics:
        'One key, two jobs. Away from a body it lifts the dark for 4 seconds and packs the light into '
        + 'your enemies\' eyes, scattering their aim by 90° for as long. On a body it lays 8 standing '
        + 'waves at random places and angles right across the arena, detonating 3 seconds later for 60 '
        + 'damage to anything within 35px. Either way your Echo Blooms flourish for 8 seconds: 1.7 times '
        + 'the size, and shooting at enemies on their own. 40s cooldown.',
      cast: 'Q, ultimate. 40s cooldown. A body within 35px of the cursor gives the lines; anything else gives the reveal.',
      effects: [
        { tag: 'utility', label: 'The reveal', detail: '4 seconds with no dark at all, anywhere.' },
        { tag: 'debuff', label: 'Flash-blind', detail: 'Light covers their eyes and throws their aim off by up to 90° for 4 seconds.' },
        { tag: 'damage', label: 'The lines', detail: '8 standing waves right across the arena, detonating 3 seconds after the cast for 60 damage to anything within 35px of the line.' },
        { tag: 'summon', label: 'Blooms flourish', detail: 'For 8 seconds every bloom you have is 1.7 times the size and spits at the nearest enemy within 460px every 0.85 seconds.', requiresMastery: true },
      ],
      upgrade: {
        basics:
          'The reveal cast turns the tables: for its 4 seconds the enemy has your 90px circle of sight '
          + 'and you have none of the dark. The direct cast strings 6 of its 8 lines within 130px of your '
          + 'cursor, and each leaves its light along the slash for 2 seconds.',
        effects: [
          { tag: 'debuff', label: 'Lights out', detail: '4 seconds in which they see only 90px round themselves. A bot that cannot see you wanders.', requiresUpgrade: 'q' },
          { tag: 'damage', label: 'Lines where you pointed', detail: '6 of the 8 lines cross within 130px of your cursor instead of anywhere in the arena, 2 of them right through it.', requiresUpgrade: 'q' },
          { tag: 'utility', label: 'Lingering lines', detail: 'Bigger blasts, 62px instead of 48, and an afterimage that holds for 2.4 seconds.', requiresUpgrade: 'q' },
        ],
      },
      notes: [
        'Every line that crosses them counts, so with Q+ whoever stands still for the 3 seconds takes several.',
        'Plant your blooms before you press it: the flourish refills their batteries too.',
      ],
    },
  },

  perks: {
    beacon: {
      basics:
        'Vision becomes a torch beam rather than a circle: 130px of reach across a 70° wedge, 35° '
        + 'either side of the cursor — much further in the direction you are looking and completely blind '
        + 'everywhere else — shrinking to 60px in bat form, with bioluminescence multiplying whatever it '
        + 'currently is by 1.25. R now runs on 3 batteries, each recharging over 8 seconds independently: '
        + 'a lantern cast on empty space costs 1 and widens the cone 20%, to 156px, for 2 seconds, while '
        + 'a cast on a body costs 2 and summons an Echo exactly as normal. Not enough charge prints 🔋 '
        + 'EMPTY and does nothing — no cast, no cooldown.',
      cast: 'Passive vision change, plus a battery cost on every R press.',
      effects: [
        { tag: 'utility', label: 'The cone', detail: '130px of reach and 35° either side of the cursor — a 70° wedge — instead of a 90px circle. Much further in the direction you are looking and completely blind everywhere else.' },
        { tag: 'resource', label: 'The batteries', detail: '3, each recharging over 8 seconds independently.' },
        { tag: 'utility', label: 'Lantern on empty space', detail: '1 battery, and the cone widens by 20% — to 156px — for 2 seconds.' },
        { tag: 'utility', label: 'Lantern on a body', detail: '2 batteries, and the Echo summon works exactly as normal.' },
        { tag: 'cost', label: 'Empty means refused', detail: 'Not enough charge and the press prints 🔋 EMPTY and does nothing — no cast, no cooldown.' },
        { tag: 'utility', label: 'Bat form still blinds you', detail: 'The cone shrinks to 60px in bat form, and bioluminescence multiplies whatever it currently is by 1.25.' },
      ],
      notes: [
        'The trade is directional certainty for total blindness behind you. It makes chasing enormously easier and being chased considerably worse.',
        'Two batteries for a summon means an Echo costs most of your vision budget, which is a real decision rather than a free extra.',
        'The lantern toggle\'s 128px circle is replaced by the cone entirely — the perk changes what the vision *is*, not just its size.',
      ],
    },
  },

  mastery: {
    'vibration-detection': {
      basics:
        'The dark starts reporting movement. A footstep is sampled every 90ms and more than 6px of '
        + 'movement flares a 64°-wide arc at 34px, held 0.42 seconds and rate-limited to one every 220ms '
        + 'so walking does not become a solid ring. Every ability the enemy casts flares immediately as '
        + 'an 84° arc at 40px, held 0.7 seconds, drawn noticeably brighter and never rate-limited. It '
        + 'reports only four quadrants — right, down, left and up, taken from the angle to the enemy — so '
        + 'it says "over there somewhere" and never how far. No cast, no cooldown and no resource, and it '
        + 'works through the dark, through bat form and through the lantern being out.',
      effects: [
        { tag: 'utility', label: 'A footstep', detail: 'Sampled every 90ms; more than 6px of movement flares a 64°-wide arc at 34px, held for 0.42 seconds. Rate-limited to one every 220ms so walking does not become a solid ring.' },
        { tag: 'utility', label: 'A cast', detail: 'Every ability the enemy casts flares immediately — an 84° arc at 40px, held for 0.7 seconds and drawn noticeably brighter. It is never rate-limited.' },
        { tag: 'utility', label: 'Four quadrants only', detail: 'Right, down, left and up, taken from the angle to the enemy. Deliberately coarse: it says "over there somewhere", never how far.' },
        { tag: 'utility', label: 'It is always on', detail: 'No cast, no cooldown, no resource. It works through the dark, through bat form and through the lantern being out.' },
      ],
      notes: [
        'A cast flaring brighter than a footstep is the real information. Somebody who has just pressed a key is somebody whose ultimate is in the air.',
        'It pairs directly with Guess: a quadrant plus a cursor is a far better bet than a cursor alone, and the whole cost of a wrong guess is what this exists to reduce.',
      ],
    },
    'echo-bloom': {
      basics:
        'A bindable seed launched at 540 px/s that plants on the first wall or body it touches, up to 3 '
        + 'at once with a fourth replacing the oldest, and they never wilt. Aiming within 35px of a body '
        + 'sprouts a terror bloom straight out of them instead, for 15 seconds, cutting their damage '
        + 'dealt by 25% the whole time it is rooted. Holding the key for 0.22s opens a bloom\'s eye: a '
        + 'thin 24° beam at your cursor, 300px long or 210px from a terror bloom, with the arena dark '
        + 'everywhere else including around your own body. The beam runs on a battery: 7 seconds of light, '
        + 'refilled over 11 while you are not looking through that bloom. While viewing, Click spits a bullet at your cursor at 620 px/s '
        + 'every 0.35 seconds — 5 damage from an echo bloom, 10 from a terror bloom — and a bullet that '
        + 'finds your own body is worth +25 shield HP instead. Right-click cycles to the next bloom, '
        + 'drawing a line from the eye you left to the one you took, and Space teleports you into the '
        + 'bloom: the bloom is spent, you glow bioluminescent for 8 seconds with your light 25% wider, '
        + 'and a terror bloom also hands you 100 weak HP. Entering grants 100 shield HP, losing all of it '
        + 'throws you out instantly, and leaving voluntarily strips whatever is left — the shield belongs '
        + 'to the eye rather than to you. Looking through a terror bloom also paints every step the enemy '
        + 'has taken over the last 6 seconds as a heat trail, sampled 14 times a second. 12s cooldown on '
        + 'the plant.',
      cast: 'Tap SHIFT to launch a seed at the cursor; hold it for 0.22s to open a bloom\'s eye. 12s cooldown on the plant.',
      effects: [
        { tag: 'summon', label: 'Echo blooms', detail: 'A seed at 540 px/s planting on the first wall or body it touches. Up to 3 at once; a fourth replaces the oldest. They never wilt.' },
        { tag: 'debuff', label: 'Terror blooms', detail: 'Aiming the cast within 35px of a body sprouts one straight out of them for 15 seconds, cutting their damage dealt by 25% for the whole time it is rooted.' },
        { tag: 'utility', label: 'Looking through one', detail: 'A thin 24° beam at your cursor, 300px long, or 210px from a terror bloom. The arena is dark everywhere else, including around your own body.' },
        { tag: 'resource', label: 'The battery', detail: '7 seconds of light per bloom. It refills over 11 seconds while you are not looking through it, and a dead one relights at 30%.' },
        { tag: 'summon', label: 'Flourishing', detail: 'Total Eclipse makes every bloom 1.7 times the size for 8 seconds, refills its battery and has it shoot on its own.' },
        { tag: 'damage', label: 'Shooting out of one', detail: 'Click while viewing to spit a bullet at your cursor: 5 damage from an echo bloom, 10 from a terror bloom, at 620 px/s, one every 0.35 seconds.' },
        { tag: 'shield', label: 'Shooting yourself', detail: 'A bullet that finds your own body is worth +25 shield HP instead of damage.' },
        { tag: 'utility', label: 'Hopping', detail: 'Right-click while viewing cycles to the next bloom, drawing a line from the eye you left to the one you took.' },
        { tag: 'movement', label: 'Stepping through', detail: 'Space teleports you into the bloom. The bloom is spent, and you glow bioluminescent for 8 seconds with your own light 25% wider. Warping to a terror bloom also hands you 100 weak HP.' },
        { tag: 'shield', label: 'The price of the view', detail: 'Entering grants 100 shield HP. Lose all of it and you are thrown out instantly, and leaving voluntarily strips whatever is left — the shield belongs to the eye, not to you.' },
        { tag: 'utility', label: 'A terror bloom sees differently', detail: 'Looking through one paints every step the enemy has taken over the last 6 seconds as a heat trail, sampled 14 times a second.' },
      ],
      notes: [
        'Your body is still standing in the arena while you are looking out of a flower, and it is completely undefended except by the hundred shield the view gave you.',
        'A terror bloom is the best object in the element: 25% off their damage, a doubled bullet, a full record of where they have walked, and a hundred weak HP if you decide to teleport into them.',
        'Planting is the only thing on a cooldown. Viewing, hopping, shooting and warping are all free once a bloom is in the ground.',
        'Three permanent eyes scattered around a dark arena is the closest this element gets to solving its own problem.',
      ],
    },
  },
};

export default echo;
