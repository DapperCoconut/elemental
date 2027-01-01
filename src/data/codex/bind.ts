import { ElementCodex } from '../AbilityCodex';

/**
 * Bind — something in chains, born under a curse, that ties everything to everything else.
 *
 * Verified against `src/elements/bind.ts`, `kits/BindKit.ts` and `kits/BindGod.ts`; every figure below is a constant
 * at the top of one of those two.
 */
const bind: ElementCodex = {
  identity:
    'Something in chains, born under a curse, that ties everything to everything else. Souls wander its arena: one can '
    + 'be linked to share its hits and heal it. A claw hung from the sky is its grapple and the enemy\'s trap. The flog '
    + 'ties an enemy\'s steps to its own, and Final Bind ties them to its wounds. The skill is in being tied to the '
    + 'right thing at the right moment, and in where you walk while they have to follow.',

  passives: [
    {
      emoji: '⛓️',
      name: 'Bound',
      basics:
        'Every match starts with one curse, rolled at random and printed at the top of the screen: Shackled (−25% move '
        + 'speed), Brittle (+25% damage taken), Feeble (−25% damage dealt) or Sluggish (+25% cooldowns). It lasts the '
        + 'whole match. Only faith, from the mastery, can lift it.',
      effects: [
        { tag: 'cost', label: 'The curse', detail: 'One of four, 25%, all match.' },
      ],
    },
    {
      emoji: '👻',
      name: 'Lost Souls',
      basics:
        'Up to 5 souls drift round the arena, always visible, each with a bar over it. A soul has 60 health. One that dies '
        + 'leaves a wisp of a corpse on the floor for 5 seconds. A new one arrives every 3 seconds while there is room.',
      effects: [
        { tag: 'resource', label: 'The souls', detail: 'Up to 5, 60 health each, a new one every 3s.' },
        { tag: 'utility', label: 'Corpses', detail: 'Stay 5s. Click+ throws them, and the mastery offers them.' },
      ],
    },
  ],

  abilities: {
    'bind-daggers': {
      basics:
        'Throws a dagger at 640 px/s with a short chain behind it, for 11 damage. A dagger that reaches a wall sticks '
        + 'for 5 seconds and spits 3 chain fragments at the nearest enemy every 1.5 seconds, 4 damage each. Right click '
        + 'detonates every dagger you have out into 7 fragments of 5: a flying one on along its path, a stuck one at the '
        + 'nearest enemy. Up to 6 stuck at once.',
      cast: 'Click, held to keep throwing. 0.38s cooldown. Right click detonates.',
      effects: [
        { tag: 'damage', label: 'The dagger', detail: '11 to the first enemy it touches.' },
        { tag: 'damage', label: 'Stuck in a wall', detail: '5s. Every 1.5s, 3 fragments of 4 at the nearest enemy within 540px.' },
        { tag: 'damage', label: 'Detonate (right click)', detail: 'Each dagger bursts into 7 fragments of 5 that fly about 345px.' },
      ],
      upgrade: {
        basics:
          'Eternity Bind: right click on a soul\'s corpse and you chain it, swing it over your shoulder and slam it down '
          + '95px in front of you for 28 damage in an 82px blast. Right click away from a corpse still detonates.',
        effects: [
          { tag: 'damage', label: 'The slam', detail: '28 to every enemy within 82px of where it lands.', requiresUpgrade: 'click' },
          { tag: 'utility', label: 'Reach', detail: 'The corpse has to be within 48px of the cursor and 460px of you.', requiresUpgrade: 'click' },
        ],
      },
    },

    'bind-link': {
      basics:
        'Links you to the soul nearest your cursor, however far away it is. While linked, a hit on you is cut by 30%, and '
        + 'what is left is split evenly between you and the soul. You heal 4 a second as it fades. The soul loses 5 of its '
        + '60 health a second, plus its half of every hit, so a link nobody hits lasts 12 seconds. Linking again moves the '
        + 'link. Aim nearest one of your own claws instead and you fly straight to it and grab hold.',
      cast: 'E, aimed at the cursor. 3s cooldown, half that for a claw.',
      effects: [
        { tag: 'shield', label: 'Shared hits', detail: '−30%, then halved with the soul: you take 35% of the hit.' },
        { tag: 'heal', label: 'The fade', detail: '4 health a second while the link holds.' },
        { tag: 'movement', label: 'To the claw', detail: 'Pulls you to a claw of yours at 1050 px/s and hangs you on it.' },
      ],
      upgrade: {
        basics:
          'Linked Force: linking to a second soul takes the link off you and ties the two souls together. The pair float '
          + 'about 66px from you, between you and the nearest enemy, with a chain about 125px long between them that stops '
          + 'shots. Each shot stopped hurts both souls, they lose 2.5 health a second, and it lasts until one dies. Up to 2.',
        effects: [
          { tag: 'shield', label: 'The shield', detail: 'Stops projectiles. Each one costs each soul 30% of its damage.', requiresUpgrade: 'e' },
          { tag: 'utility', label: 'Free again', detail: 'You are unlinked, and can link to a third soul next.', requiresUpgrade: 'e' },
        ],
      },
    },

    'bind-claw': {
      basics:
        'Hangs a claw on a chain from the top of the screen, at your cursor, for 8 seconds. Touch it and you grab hold for '
        + 'up to 4 seconds. Click while holding on and you are launched toward the cursor. Space drops you. An enemy who '
        + 'touches it takes 8 and is caught for 3 seconds, able to struggle only 20px from it, and then the claw is gone. '
        + 'Up to 2 claws.',
      cast: 'R, at the cursor. 7s cooldown.',
      effects: [
        { tag: 'movement', label: 'The jump', detail: 'Launches you at 1080 px/s for 0.42s.' },
        { tag: 'control', label: 'The trap', detail: '8 damage, then held for 3s.' },
      ],
      upgrade: {
        basics:
          'Whisp Heart: souls within 125px are drawn onto the claw, up to 3, and lose 14 health a second there. When one '
          + 'dies the claw is whisped. Grab it to become a soulweaver for 6 seconds: 35% faster, with 6 whisps and your free '
          + 'souls circling you, each good for one shot. An enemy caught on it takes 4 every 0.4 seconds and 25% more damage '
          + 'from everything.',
        effects: [
          { tag: 'buff', label: 'Soulweaver', detail: '6s, +35% speed, and a whisp per shot stopped.', requiresUpgrade: 'r' },
          { tag: 'debuff', label: 'Caught on it', detail: '4 every 0.4s and +25% damage taken while trapped.', requiresUpgrade: 'r' },
        ],
      },
    },

    'bind-flog': {
      basics:
        'Whips a wide arc 170px in front of you for 20 damage. Everyone hit is bound to your movement for 4 seconds: every '
        + 'step you take, they are moved the same way, whatever they are doing themselves. Their own legs work at 45% speed. '
        + 'While bound they carry your curse at its full 25% too.',
      cast: 'F, toward the cursor. 10s cooldown.',
      effects: [
        { tag: 'damage', label: 'The flog', detail: '20 to every enemy in the arc.' },
        { tag: 'control', label: 'Bound steps', detail: '4s. They move as you move. Teleports do not carry over. Never longer than 7s, however it is stretched.' },
        { tag: 'debuff', label: 'Shared curse', detail: 'Whatever your curse is at the moment, they have it as well.' },
      ],
      upgrade: {
        basics:
          'Vile Flog: the flog hits souls for 22 and heals you 6 for each. Press F again while an enemy is bound and the bind '
          + 'goes taut for at least 3.5 seconds: they are held 150px from you like a ball on a chain, keep their speed as you '
          + 'move, and can hardly walk. Hitting a wall costs them 10 to 26 by speed, and hitting another enemy costs that '
          + 'enemy 14.',
        effects: [
          { tag: 'heal', label: 'Souls flogged', detail: '6 health for you for each, 22 damage to them.', requiresUpgrade: 'f' },
          { tag: 'control', label: 'Taut', detail: 'Held 150px away and swung by your movement.', requiresUpgrade: 'f' },
          { tag: 'damage', label: 'Slammed', detail: '10–26 into a wall. 14 to anyone they are swung into.', requiresUpgrade: 'f' },
        ],
      },
    },

    'bind-final': {
      basics:
        'Ties a great red cord of blood to the enemy nearest your cursor within 620px. For 6 seconds every hit you would '
        + 'take is dealt to them instead. If two Binds do this to each other the two cancel out.',
      cast: 'Q, ultimate, paid for in charge. Refused with nobody in reach.',
      effects: [
        { tag: 'shield', label: 'Untouchable', detail: 'You take nothing for 6s, as long as they live.' },
        { tag: 'damage', label: 'Sent back', detail: 'They take the hit as it would have landed on you.' },
      ],
      upgrade: {
        basics:
          'Wrathful Revenant: aim at a soul instead and it is enraged for 10 seconds. It keeps about 150px from the enemy, '
          + 'dashes through them every 1.5 seconds for 18 and fires 4 shards of 4 about once a second. Hurting it slows it to '
          + '40% for 1.2 seconds, and you take that damage. It leaves a corpse.',
        effects: [
          { tag: 'summon', label: 'The revenant', detail: '10s. Dashes for 18, volleys of 4 × 4.', requiresUpgrade: 'q' },
          { tag: 'cost', label: 'Its wounds', detail: 'Everything it takes, you take.', requiresUpgrade: 'q' },
        ],
      },
    },
  },

  mastery: {
    'unbroken-binds': {
      basics:
        'Binds that cross, hang from the same idol, or tie the same enemy to the same place are enhanced. Their time runs at '
        + 'half speed and each does more: a soul link halves hits before sharing them and heals 70% more, a flog carries 50% '
        + 'more curse, Final Bind sends back 25% more, a claw holds for 4.5 seconds, a shield loses half as much. Enemies '
        + 'who walk through one take 7 every 0.4 seconds. An idol appears every 6.5 seconds, up to 3: press E within 72px of '
        + 'one to move every bind on you to it, which leaves you free to make more.',
      effects: [
        { tag: 'buff', label: 'Overlapping', detail: 'Half the drain, and a stronger effect for every kind of bind.' },
        { tag: 'damage', label: 'Unstable', detail: '7 every 0.4s to enemies touching an enhanced bind.' },
        { tag: 'utility', label: 'Idols', detail: 'Hold your binds. A flogged enemy tied to one cannot get more than 135px from it.' },
      ],
    },
    'bind-offer': {
      basics:
        'Corpses stay until they are used, up to 14. Offer consumes every one within 210px of you in a blast of the same size '
        + 'for 10 damage plus 7 each, and each adds 10% faith. Faith slowly works on your curse: at half it is gone, and past '
        + 'that it turns into a bonus of the same kind, up to 25%. At full faith the Bound God wakes for 18 seconds: chain '
        + 'spears across the arena for 14, a fist for 30, a burning gaze that follows for 5 every 0.2 seconds, and a closing '
        + 'ring of spikes for 18, all marked before they land. Afterwards faith is back at half.',
      cast: 'C. 5s cooldown. Refused with no corpses near you.',
      effects: [
        { tag: 'damage', label: 'The blast', detail: '10, +7 per corpse, within 210px.' },
        { tag: 'resource', label: 'Faith', detail: '+10% per corpse. It never fades by itself.' },
        { tag: 'summon', label: 'The Bound God', detail: '18s at full faith, four attacks.' },
      ],
    },
  },
};

export default bind;
