import { ElementCodex } from '../AbilityCodex';

/**
 * Myth: one legend from each people, and a gun for the end.
 *
 * Verified against `src/elements/myth.ts`, `kits/MythKit.ts` (crowd, shards, Final Destiny, mastery)
 * and `kits/MythArms.ts` (the four legends). Final Destiny re-arms the five keys as guns, and those
 * are documented as their own entries.
 */
/** Q+ Slayer: one card on Final Destiny and on the gun that shares its key. */
const SLAYER = {
  basics:
    'Slayer: in Final Destiny every gun gets a second act for an Echo Shard. Right-click: the pistol '
    + 'fires twice as fast for 5 seconds. E on cooldown: slam the gun butt in front of you for 8 and a '
    + '3-second stun. R on cooldown: the spent grenades explode again in bigger red blasts. F on '
    + 'cooldown: the rifle is ready again, and every headshot after that readies it again. Q on cooldown: '
    + 'every rocket in the air turns onto your crosshair at double speed.',
  effects: [
    { tag: 'buff' as const, label: 'Rapid fire', detail: 'Right-click, 1 shard: 5s with the pistol\'s cooldown halved.', requiresUpgrade: 'q' },
    { tag: 'control' as const, label: 'Gun butt', detail: 'E on cooldown, 1 shard: 8 damage and a 3s stun to everyone within 78px, ±50° of the facing.', requiresUpgrade: 'q' },
    { tag: 'damage' as const, label: 'Second blast', detail: 'R on cooldown, 1 shard, within 5s of a salvo: each landing point blows again, 18 in 104px.', requiresUpgrade: 'q' },
    { tag: 'resource' as const, label: 'Headshot chain', detail: 'F on cooldown, 1 shard: the rifle is ready now, and each headshot from then on refreshes it again.', requiresUpgrade: 'q' },
    { tag: 'movement' as const, label: 'Re-aim', detail: 'Q on cooldown, 1 shard, with a rocket in the air: it turns onto the crosshair at ×2 speed.', requiresUpgrade: 'q' },
  ],
};

const myth: ElementCodex = {
  identity:
    'Myth carries one legend from each people: Mjolnir from the Norse, Excalibur from the knights, the '
    + 'Gorgon\'s head from the Greeks and the Eye of Horus from Egypt. The hammer flies out and comes back, '
    + 'the sword blocks what is in front of you and pays it back in cuts, the head turns whoever looks at it '
    + 'to stone for you to shatter, and the eye wipes you clean and sends ten suns spiralling out. A crowd '
    + 'rings the arena and throws an Echo Shard for every 45 damage you put together inside four seconds; a '
    + 'shard buys back E, R or F while it is still on cooldown. The ultimate, Final Destiny, puts you inside '
    + 'the arena in first person for fifteen seconds with five guns.',

  passives: [
    {
      emoji: '🎭',
      name: 'The Crowd',
      basics:
        'A crowd fills the border all the way round the arena, and it is watching you. Deal 45 damage '
        + 'inside any four-second window and it cheers for 2.6 seconds — jumping, arms up, confetti of '
        + 'stars — and throws you an Echo Shard, then it sits back down for 5 seconds before it can be '
        + 'won over again. Take 50 damage inside four seconds and it jeers instead: you are Jeered for 4 '
        + 'seconds, taking 10% more damage, and the booing cannot repeat for 6 seconds.',
      effects: [
        { tag: 'resource', label: 'The cheer', detail: '45 damage dealt inside a rolling 4s window = +1 Echo Shard (3 held at most) and a 2.6s cheer. 5s before the meter can pay out again; the window empties when it does.' },
        { tag: 'debuff', label: 'The jeer', detail: '50 damage taken (pre-mitigation) inside a rolling 4s window = Jeered for 4s: 10% more damage taken. 6s before it can repeat.' },
        { tag: 'utility', label: 'Who counts', detail: 'Only damage this kit dealt fills the cheer meter; everything aimed at you fills the jeer meter, mitigated or not.' },
      ],
      notes: [
        'The whole crowd — both bots in a mirror share it — is one mood: a cheer and a jeer cannot overlap, the newer one wins.',
        'What a statue soaks does not count. Shattering it does, and so does every shard of stone that lands.',
      ],
    },
    {
      emoji: '💠',
      name: 'Echo Shards',
      basics:
        'The crowd\'s currency, held as spinning cyan crystals over your head, three at most. Press E, R or F '
        + 'while it is on cooldown and a shard is spent to cast it anyway, right now. The cooldown already '
        + 'running is left alone, so with three shards you can open the eye four times in a row.',
      effects: [
        { tag: 'resource', label: 'The cap', detail: '3 shards held at most (5 with Unquenched). A cheer with a full hand is wasted.' },
        { tag: 'resource', label: 'The spend', detail: 'One shard per extra cast of Excalibur, the Gorgon\'s head or the Eye of Horus. With none, the press is refused.' },
        { tag: 'utility', label: 'Not a cooldown', detail: 'An extra cast neither waits for the cooldown nor restarts it.' },
      ],
      notes: [
        'In Final Destiny shards wait, unless you own Slayer, which spends them on the guns.',
        'Putting the Gorgon\'s head away is free. Press R again after that, while it is on cooldown, and a shard is spent to bring it back.',
      ],
    },
  ],

  abilities: {
    'myth-mjolnir': {
      basics:
        'Throw the hammer through your cursor. It bows out to one side, turns, and comes back along the other '
        + 'to wherever you are standing by then: 16 damage on the way out and 10 on the way home, to everyone it '
        + 'passes over. Every hit calls lightning down on that spot, 10 more to every other foe within 90px.',
      cast: 'Click; hold to throw again each time it is back in your hand. 0.9s cooldown. The throw reaches as far as the cursor, 140px at least and 360px at most.',
      effects: [
        { tag: 'damage', label: 'The hammer', detail: '16 out, 10 back. Each body is hit once each way.' },
        { tag: 'area', label: 'The thunder', detail: '10 to every other foe within 90px of a body it hits.' },
        { tag: 'utility', label: 'The arc', detail: '0.52s to 1.1s there and back, by distance. The way home bends to follow you.' },
      ],
      notes: [
        'Walk after you throw: the return path is drawn to you, so you choose who it passes through.',
        'There is one Mjolnir. While it is out your hand is empty, and throwing short gets it back sooner.',
      ],
      upgrade: {
        basics:
          'Unquenched: hold up to 5 Echo Shards instead of 3. Win the crowd twice inside 10 seconds and '
          + 'it goes wild for 6: the spectators leap twice as high and start throwing stars over the wall '
          + 'at your foe, 3 damage each, about two a second.',
        effects: [
          { tag: 'resource', label: 'Deeper pockets', detail: '5 Echo Shards held at most.', requiresUpgrade: 'click' },
          { tag: 'buff', label: 'Frenzy', detail: 'Two cheers inside 10s = a 6s frenzy. Each new cheer during it starts it again.', requiresUpgrade: 'click' },
          { tag: 'damage', label: 'Crowd stars', detail: 'One star every 0.45s from the stands at the nearest foe: 400 px/s, 3 damage, gone after 1.8s.', requiresUpgrade: 'click' },
        ],
      },
    },

    'myth-excalibur': {
      basics:
        'Hold the blade out toward your cursor for up to 2.5 seconds. Anything that would hurt you from the '
        + 'front is stopped by it, and the damage goes into the blade, which grows brighter with each hit. When '
        + 'you let go, or when the time runs out, you surge forward swinging: one cut for free and one more for '
        + 'every 12 damage blocked, up to 8 cuts of 9 each.',
      cast: 'Hold E, aimed at the cursor; let go to strike. 8s cooldown. A tap still holds it for a quarter of a second.',
      effects: [
        { tag: 'shield', label: 'The guard', detail: 'Blocks every hit from within 75° of your aim, piercing ones included. Hits from behind land as usual.' },
        { tag: 'cost', label: 'The weight', detail: 'You walk at 55% speed while it is out.' },
        { tag: 'damage', label: 'The flurry', detail: '1 cut + 1 per 12 damage blocked, 8 at most, 9 damage each: 72 for a full blade. 0.095s apart.' },
        { tag: 'movement', label: 'The surge', detail: 'You are carried forward with the cuts. They reach 120px, up to 170px with a full blade, and follow your aim.' },
      ],
      notes: [
        'A hit with no direction to it, such as poison, counts as coming from the front.',
        'Eighty-four blocked damage fills the blade. After that, holding on only keeps you safe.',
      ],
      upgrade: {
        basics:
          'World Shatter: the flurry leaves a rift in the floor along the line you strike. Step through one '
          + 'of your own rifts for 30% speed and Indomitable (stuns and slows do nothing) for 3 seconds; that '
          + 'rift then goes dark for 8 seconds. Four rifts at most, and a fifth replaces the oldest. Spending '
          + 'an Echo Shard on anything relights every rift at once.',
        effects: [
          { tag: 'summon', label: 'Rifts', detail: 'One per flurry. 4 at most; the oldest goes first.', requiresUpgrade: 'e' },
          { tag: 'buff', label: 'Crossing', detail: '3s of ×1.3 speed and Indomitable on touching a lit rift of your own.', requiresUpgrade: 'e' },
          { tag: 'resource', label: 'Recharge', detail: '8s dark after it is used. Any Echo Shard spend recharges all of them.', requiresUpgrade: 'e' },
        ],
      },
    },

    'myth-gorgon': {
      basics:
        'Pull out the head of a gorgon. For 3 seconds it throws a green cone 260px long that follows your aim. '
        + 'Stone creeps up any foe who is in the cone and looking your way; 0.9 seconds of it in all and they are '
        + 'a statue, stunned for up to 3.5 seconds. Deal 25 damage to the statue and it shatters: 20 damage to '
        + 'whoever is inside, and ten shards of stone fly out all round for 7 each. Press R again to put the head away early.',
      cast: 'R, held on the cursor for you. 11s cooldown. R again puts the head away, free; statues stay standing.',
      effects: [
        { tag: 'area', label: 'The gaze', detail: 'A 260px cone, 28° either side of your aim, for 3s. Looking away (more than 80° off you) stops the stone creeping.' },
        { tag: 'control', label: 'Stone', detail: '0.9s of looking = stunned until the statue is broken, 3.5s at most.' },
        { tag: 'utility', label: 'The statue', detail: '25 health. It takes the damage meant for whoever is inside, and breaks when it runs out.' },
        { tag: 'damage', label: 'Shattering', detail: '20 to whoever was inside once the 25 health is gone. Left alone, it crumbles and does nothing.' },
        { tag: 'damage', label: 'Shards', detail: '10 of them, 7 damage each to the first other foe in the way, 270px out.' },
        { tag: 'debuff', label: 'Half turned', detail: 'Freed from stone, or out of the cone after 0.3s of looking: slowed 40% for 2.6s.' },
      ],
      notes: [
        'A player looks where their cursor is. Turning it away from the head is how you escape it.',
        'Everyone in the cone can turn to stone at once. Each statue has its own health to break.',
        'The same head turns each foe only once. To do it again, bring it out again: a shard will do.',
        'The head comes and goes without slowing you: throw Mjolnir with the other hand.',
      ],
      noUpgrade: true,
    },

    'myth-horus': {
      basics:
        'Your golden eye opens. Every negative effect on you is gone at once, and ten small suns burst out and '
        + 'circle you, further and further away, for 4.2 seconds. Each does 8 to the first foe it touches and '
        + 'goes out.',
      cast: 'F. 14s cooldown.',
      effects: [
        { tag: 'heal', label: 'The purge', detail: 'Slows, burns, poisons and the rest: 100% of them cleared the moment you cast it.' },
        { tag: 'damage', label: 'The suns', detail: '10 suns, 8 damage each, one hit each.' },
        { tag: 'area', label: 'The spiral', detail: 'They start 34px out and drift away at 62 px/s, to about 295px, moving with you as you walk.' },
      ],
      notes: [
        'The ring is tight at first. Open the eye while someone is on top of you and several suns land together.',
        'It answers a slow or a poison better than waiting for it: keep a shard if you know one is coming.',
      ],
      noUpgrade: true,
    },

    'myth-destiny': {
      basics:
        'Fifteen seconds inside the arena, through your own eyes. The floor, the walls, the crowd and everyone '
        + 'in the fight are there in 3D, and so is everything thrown at you: shots, puddles and blasts are in the '
        + 'world where they really are, with brackets on the ones coming your way and arrows for the ones you '
        + 'cannot see. The mouse turns the camera, the crosshair stays in the centre and every shot goes straight '
        + 'down it. The five keys become five guns, each with its own cooldown, and the four legends are away '
        + 'until it ends.',
      cast: 'Q, facing the cursor. 30s cooldown. Cannot be ended early.',
      effects: [
        { tag: 'utility', label: 'The view', detail: '15s, 90° across. What any ability draws on the field is drawn here too.' },
        { tag: 'movement', label: 'The controls', detail: 'Mouse-look on a locked pointer; the crosshair is fixed at the centre. If the browser refuses the lock, holding the cursor near a screen edge turns you instead. WASD is forward/back/strafe at full speed.' },
        { tag: 'utility', label: 'Warnings', detail: 'Brackets close on hostile shots, red when they will hit. Arrows round the crosshair point at the ones out of view, a red arc shows where you were just hit from, and the radar on the left has everyone on it.' },
        { tag: 'utility', label: 'Hit cues', detail: 'Every gun hit flashes a hit marker on the crosshair; a rifle headshot adds a gold X, a ring and a HEADSHOT banner.' },
        { tag: 'utility', label: 'The guns', detail: 'Click Pistol (0.36s), E Shotgun (2.2s), R Grenade Barrage (6s), F Hunter Rifle (4.5s), Q Shadow Rocket (12s) — each documented on its own card.' },
        { tag: 'cost', label: 'The trade', detail: 'No hammer, sword, head or eye for the duration. Shards are kept.' },
      ],
      notes: [
        'Everyone else sees you standing in the arena with the gun in both hands, firing in two dimensions — your shots are ordinary arena shots.',
        'A speech bubble pins to the corners of the screen while you are in there, since heads are not where the picture says.',
      ],
      upgrade: SLAYER,
    },

    'myth-pistol': {
      basics:
        'Final Destiny\'s Click. A 980 px/s round for 8 damage that lives 1.1 seconds. Every hit leaves the '
        + 'target Exposed to Myth: 5% more damage taken per stack for 5 seconds, up to 4 stacks.',
      cast: 'Click in first person; hold to fire every 0.36s.',
      effects: [
        { tag: 'damage', label: 'The round', detail: '8 damage on the first body within 20px of its path. 980 px/s, gone after 1.1s or a wall.' },
        { tag: 'debuff', label: 'Exposed', detail: '+1 stack per hit, 4 at most: 5% more damage taken per stack for 5s, refreshed by each hit.' },
      ],
      notes: ['It is a registered projectile: anything that steals or intercepts shots can take it.', 'Slayer: right-click spends a shard for 5s of fire at double rate.'],
      noUpgrade: true,
    },

    'myth-shotgun': {
      basics:
        'Final Destiny\'s E. Seven pellets in a 28° cone out to 200px, 6 damage each to the first body on their '
        + 'line, so a point-blank target eats all seven for 42. Exposed stacks count double against it: a target at '
        + '15% vulnerability takes 30% more from every pellet.',
      cast: 'E in first person. 2.2s cooldown.',
      effects: [
        { tag: 'damage', label: 'The pellets', detail: '7 × 6, ±14° fan, 200px reach, 14px wide each. One body can take all seven.' },
        { tag: 'damage', label: 'The doubling', detail: 'Each pellet is multiplied by 1 + 2 × the target\'s Exposed fraction: ×1.2 at one stack, ×1.4 at four.' },
      ],
      notes: ['Four pistol stacks then a point-blank shotgun is 42 × 1.4 — the kit\'s biggest single press.', 'Slayer: E on cooldown spends a shard for a gun-butt slam — 8 damage and a 3s stun in a 78px arc in front.'],
      noUpgrade: true,
    },

    'myth-grenades': {
      basics:
        'Final Destiny\'s R. Three grenades lobbed 230px in a 40° cone, landing 0.7 seconds later 60ms apart. Each '
        + 'bursts for 14 in a 72px radius. A body caught by a second grenade of the same salvo takes ×1.25 from '
        + 'it, and ×1.5 from a third.',
      cast: 'R in first person. 6s cooldown.',
      effects: [
        { tag: 'damage', label: 'Each grenade', detail: '14 damage within 72px of where it lands, 230px out along ±20°.' },
        { tag: 'damage', label: 'Stacking', detail: 'Per body per salvo: 1st hit ×1, 2nd ×1.25, 3rd ×1.5 — up to 52.5 for all three.' },
        { tag: 'utility', label: 'The flight', detail: '0.7s in the air; the landing rings grow on the floor as they come down.' },
      ],
      notes: ['The landing points are clamped inside the arena, so a wall shot still lands three.', 'Slayer: R on cooldown spends a shard to set the last salvo off again where it lies (within 5s) — red 104px blasts, 18 each.'],
      noUpgrade: true,
    },

    'myth-rifle': {
      basics:
        'Final Destiny\'s F. One round down your aim for 900px that passes through everyone within 16px of the '
        + 'line for 26 damage. Pass within 9px of a body\'s centre and it is a headshot: ×1.5, 39.',
      cast: 'F in first person. 4.5s cooldown.',
      effects: [
        { tag: 'damage', label: 'The round', detail: '26 to every body within 16px of a 900px line. Pierces.' },
        { tag: 'damage', label: 'Headshot', detail: '×1.5 (39) when the line passes within 9px of the body\'s centre.' },
      ],
      notes: ['It is hitscan: there is nothing to dodge once the crosshair is on them.', 'Slayer: F on cooldown spends a shard to ready the rifle at once, and from then on every headshot readies it again.'],
      noUpgrade: true,
    },

    'myth-rocket': {
      basics:
        'Final Destiny\'s Q. A slow rocket at 190 px/s that bursts for 30 in a 150px radius when it meets a body or '
        + 'a wall, +20 to the body it struck directly, and leaves a 110px cloud for 5 seconds that does 5 a second '
        + 'to everyone standing in it.',
      cast: 'Q in first person. 12s cooldown.',
      effects: [
        { tag: 'damage', label: 'The blast', detail: '30 damage within 150px of the burst.' },
        { tag: 'damage', label: 'Direct hit', detail: '+20 to a body within 22px of the rocket itself: 50.' },
        { tag: 'dot', label: 'The cloud', detail: '110px radius, 5s, 2.5 damage every 0.5s to grounded bodies inside it.' },
        { tag: 'utility', label: 'The flight', detail: '190 px/s — slow enough to walk away from, and a registered projectile.' },
      ],
      upgrade: SLAYER,
      notes: ['It is slow. Fire it at someone stunned, or cornered.'],
    },
  },

  mastery: {
    'myth-last-stand': {
      basics:
        'The hit that should kill you leaves you at 1 HP instead — and nothing can take that last point for '
        + 'the next 8 seconds. You burn red and the screen runs red at the edges, with a meter across the '
        + 'bottom. Deal 75 damage before the eight seconds are out and the crowd gives you a second breath: '
        + 'you are back up at full health. Fall short and the death it held off arrives. It happens once a '
        + 'match, whichever way it ends.',
      cast: 'Passive. Always on while Myth Mastery is enabled and Myth is the element being played.',
      effects: [
        { tag: 'shield', label: 'Held at 1 HP', detail: 'Health cannot fall below 1 while Indomitable is owed or running. Every hit still lands and shows its number.' },
        { tag: 'resource', label: 'The goal', detail: '75 damage dealt in the 8 seconds, by anything of yours except the crowd\'s stars.' },
        { tag: 'heal', label: 'Second breath', detail: 'Reach 75 and you return to full health when the eight seconds end.' },
        { tag: 'cost', label: 'Or you fall', detail: 'Short of 75 at the end and you are defeated on the spot.' },
      ],
      notes: [
        'Once per match: after a second breath, the next death is a real one.',
        'Damage done inside the Lands of Myth by your Wormhole counts toward the 75.',
        'A Myth NPC in its last stand stops retreating and goes for you with everything.',
      ],
    },
    'myth-wormhole': {
      basics:
        'Throw a portal straight ahead: it flies 520px, and the first enemy it touches is taken. They vanish '
        + 'from the arena for 8 seconds — untouchable and unable to act there — and the portal stands where it '
        + 'caught them, glowing red, until they come back out of it. Meanwhile they are fighting on a starry '
        + 'plain of obsidian against things that never stop coming: tanky slow brutes, fast little stalkers, '
        + 'mounted beyonders that throw spears and beyonders on foot that stab. The damage is real. Stand '
        + 'within 110px of the red portal and a window opens above it so you can watch.',
      cast: 'Press C to throw at the cursor. 20 second cooldown from the throw. One portal at a time, and not during Final Destiny.',
      effects: [
        { tag: 'control', label: 'Trapped', detail: '8 seconds out of the arena: hidden, untouchable, no abilities. They come back where the portal stands.' },
        { tag: 'damage', label: 'The Lands of Myth', detail: 'Brute 12 a hit (slow, 70 HP), stalker 4 (fast, 14 HP), spearman 8 (28 HP), mounted beyonder 6 a spear (34 HP). Four at least, up to seven.' },
        { tag: 'utility', label: 'Fighting back', detail: 'The captive strikes with a bolt for 10 — WASD and Click for a player, on its own for a bot or a husk. More always spawn.' },
        { tag: 'utility', label: 'Peer in', detail: 'Stand within 110px of your red portal to see the realm in a window over it.' },
        { tag: 'resource', label: 'The crowd watches', detail: 'What the realm does to them counts as your damage for the crowd\'s cheer.' },
      ],
      notes: [
        'Anything that cannot be moved (bosses, Unstoppable bodies) bounces the portal off.',
        'Online, the captive\'s own machine runs their realm; what you see through the portal is your side\'s copy of it.',
        'A Myth NPC on Nightmare throws it at you in range, and waits beside the portal for you to come out.',
      ],
    },
  },
};

export default myth;
