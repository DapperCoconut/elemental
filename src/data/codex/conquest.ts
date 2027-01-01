import { ElementCodex } from '../AbilityCodex';

/**
 * Emotion — the commander with the flag (element id `conquest`; it replaced Conquest 2026-11-25).
 *
 * Verified against `src/elements/conquest.ts` and `kits/EmotionKit.ts`. Every number below is a
 * constant at the top of the kit. No mastery yet.
 */
const conquest: ElementCodex = {
  identity:
    'A commander with a pike and a flag, and an army that feels what he tells it to. Rile knights '
    + 'out of the floor and drag them where you want them, make the enemy cry, and charge past your '
    + 'own soldiers to send them ecstatic.',

  passives: [
    {
      emoji: '⚔️',
      name: 'Soldiers',
      basics:
        'Your troops are real bodies: anything that can hit you can hit them. Each holds a post and '
        + 'attacks any enemy that comes near it. Click a soldier and drag to give it a new post, or '
        + 'drop it on an enemy to send it after them until one of the two is dead.',
      effects: [
        { tag: 'summon', label: 'Knight', detail: '30 HP, 105 speed. Slashes every enemy in front of it for 4 every 0.8s. Guards 190px round its post.' },
        { tag: 'summon', label: 'Archer', detail: '8 HP, 62 speed. Looses a 5 damage arrow every 1.5s from up to 290px, after a 0.45s draw it stands still for.' },
        { tag: 'summon', label: 'Barbarian', detail: '60 HP, 48 speed. Swings for 8 every 0.55s. Every buff it is given is doubled.' },
        { tag: 'summon', label: 'Paladin and mage', detail: 'Only with upgrades. The paladin (110 HP) comes with Militarize or Rule Elantia!, the mage (20 HP) with Rule Elantia! alone.' },
        { tag: 'buff', label: 'Rage potion', detail: 'At 25% HP (15) the Barbarian stops for 0.6s to drink: 60% faster swings and 3 HP a second from then on.' },
        { tag: 'utility', label: 'Orders', detail: 'Hold the click on a soldier and drag. Released within 20px of an enemy: it chases that enemy anywhere. Released on open floor: that is its new post.' },
        { tag: 'utility', label: 'Squads', detail: 'Soldiers within 70px of one another, chained down the rank, take the order together. Moved to open floor they keep their formation; dropped on an enemy they all chase it.' },
        { tag: 'utility', label: 'Cap', detail: '12 soldiers at once. A thirteenth retires your oldest knight.' },
      ],
      notes: [
        'A soldier chasing somebody ignores everyone else on the way. One guarding a post gives up the chase 50px past its 190px.',
        'Soldiers fall with their commander.',
      ],
    },
  ],

  abilities: {
    'emotion-stab': {
      basics:
        'Thrust your pike — a red flag with golden swords on it — toward the cursor. It deals 14 '
        + 'damage to everything on the line, soldiers included. The same button picks up your own '
        + 'soldiers: press on one and drag to give it an order.',
      cast: 'Click or hold, aimed with the cursor. 0.6s cooldown. A press that lands on one of your soldiers drags it instead of stabbing.',
      effects: [
        { tag: 'damage', label: 'Thrust', detail: '14 damage to every enemy within 9px of a 210px line.' },
        { tag: 'utility', label: 'Pierces', detail: 'Does not stop at the first body: 1 thrust can hit any number of enemies.' },
      ],
      upgrade: {
        basics:
          'Commandeering. While you are dragging soldiers, right-click: everyone in the squad who is ready uses the special of their kind, at the enemy nearest your cursor. Letting go of the left button still gives the ordinary order.',
        effects: [
          { tag: 'utility', label: 'The order', requiresUpgrade: 'click', detail: "Right-click with a squad held. It aims at an enemy within 160px of the cursor, or at the cursor itself. A gold diamond by a soldier's health means it is ready." },
          { tag: 'damage', label: 'Knight: whirl', requiresUpgrade: 'click', detail: 'Spins for 2.5s, 35% faster on its feet, for 2 damage every 0.2s to every enemy within 46px. 10s cooldown.' },
          { tag: 'damage', label: 'Archer: barrage', requiresUpgrade: 'click', detail: '8 arrows in 0.8s, 3 damage each, standing still. 9s cooldown.' },
          { tag: 'damage', label: 'Barbarian: thrown axe', requiresUpgrade: 'click', detail: '30 damage to every enemy within 22px of a 430px line. He cannot swing for the 1s it is in the air. 10s cooldown.' },
          { tag: 'heal', label: 'Paladin: mending', requiresUpgrade: 'click', detail: 'For 5s, every other soldier within 110px heals 3 every 0.5s, and you heal 1. 14s cooldown.' },
          { tag: 'area', label: 'Mage: meteors', requiresUpgrade: 'click', detail: '7 meteors over 1.5s, the first on the mark and the rest within 80px of it. 12 damage each in a 48px circle, 0.8s after the circle shows. Reaches 460px. 15s cooldown.' },
          { tag: 'buff', label: 'Buffs count', requiresUpgrade: 'click', detail: 'The 50% from Maximum Nationalism applies to specials too (100% on the Barbarian).' },
        ],
      },
    },

    'emotion-rile': {
      basics:
        'Raise the flag and wave it. Three knights climb out of the floor in front of you — red '
        + 'eyes, steel armour, swords, 30 HP each — and slash any enemy that comes near them.',
      cast: 'E. The knights rise 0.45s after the wave, on the side your enemy is on, and take 0.5s to stand up. 9.4s cooldown.',
      effects: [
        { tag: 'summon', label: 'Knights', detail: '3 knights, 52px from you. 30 HP each; 4 damage a slash, every 0.8s.' },
        { tag: 'utility', label: 'They stay', detail: 'No timer: a knight lasts until it is killed. Up to 12 soldiers at once.' },
      ],
      upgrade: {
        basics:
          'Militarize. The flag raises two knights, two archers and a paladin: a giant in black armour with a giant mace, and a forcefield that takes hits for every soldier near it.',
        effects: [
          { tag: 'summon', label: 'The levy', requiresUpgrade: 'e', detail: '2 knights, 2 archers and 1 paladin instead of 3 knights.' },
          { tag: 'summon', label: 'Paladin', requiresUpgrade: 'e', detail: '110 HP, 62 speed. Swings the mace for 9 every 1.3s at everyone in front of it.' },
          { tag: 'shield', label: 'Forcefield', requiresUpgrade: 'e', detail: 'Takes the damage for every one of your soldiers within 85px of the paladin, itself included, until it has taken 50. It does not cover you.' },
          { tag: 'utility', label: 'Coming back', requiresUpgrade: 'e', detail: 'Broken, it is gone for 8s and returns full. Left alone for 3s, it mends 6 a second.' },
        ],
      },
      notes: ['Everything else in the kit is worth more with knights standing: Euphoria and Maximum Nationalism both buff them.'],
    },

    'emotion-depress': {
      basics:
        'Throw your cape forward and a cone of cold goes with it. Enemies it catches take 8 damage '
        + 'and are Depressed for 8 seconds: they cry, move slower, their shots give up early, and '
        + 'they take more damage the more health you have than they do.',
      cast: 'R, aimed with the cursor. 10s cooldown.',
      effects: [
        { tag: 'damage', label: 'Cold', detail: '8 damage to every enemy in the cone.' },
        { tag: 'area', label: 'Cone', detail: '250px long, about 60° wide.' },
        { tag: 'debuff', label: 'Depressed', detail: '8s. A second cast restarts the 8s.' },
        { tag: 'control', label: 'Slower', detail: '25% slower movement.' },
        { tag: 'debuff', label: 'Short shots', detail: 'Their projectiles fizzle out 0.65s after they are fired.' },
        { tag: 'debuff', label: 'Outclassed', detail: 'Takes +0.5% damage for every 1% of health bar you have over them: +50% at your full bar against their empty one, nothing at all when they are the healthier.' },
      ],
      upgrade: {
        basics:
          'Total Despair. Enemies you depress turn on their own side until they stop crying: husks on husks, a partner on their partner, an enemy on their own summons.',
        effects: [
          { tag: 'damage', label: 'Sorrow', requiresUpgrade: 'r', detail: 'Every 1.2s they strike the nearest teammate or summon within 420px for 10 damage.' },
          { tag: 'damage', label: 'Summons without health', requiresUpgrade: 'r', detail: 'A summon that cannot be hit like a fighter is struck down whole, one every 2s.' },
          { tag: 'control', label: 'Soldiers', requiresUpgrade: 'r', detail: 'Depressed soldiers of an enemy Emotion drop their orders and fight their own commander and each other with their own weapons.' },
          { tag: 'control', label: 'Distracted', requiresUpgrade: 'r', detail: 'Bots and husks go for their own side instead of you. A player keeps control, but the blows still happen by themselves.' },
          { tag: 'cost', label: 'Nobody there', requiresUpgrade: 'r', detail: 'An enemy with 0 teammates and 0 summons just gets the ordinary Depressed.' },
        ],
      },
      notes: [
        'The bonus damage is on everything that hits them — your pike, your soldiers, your slam.',
        'Short shots only reach ordinary projectiles. Beams, melee and things an ability places are not shortened.',
      ],
    },

    'emotion-euphoria': {
      basics:
        'Wind up for a second, then charge with the pike out in front of you, through everything in '
        + 'the way for 38 damage. Your soldiers near you when you go turn ecstatic for 4 seconds: a '
        + 'yellow outline, health above their maximum, and much faster movement and attacks.',
      cast: 'F. 1s wind-up at 15% speed — the aim follows the cursor until you go — then a 0.24s charge. Nothing else can be cast until it ends. 9s cooldown.',
      effects: [
        { tag: 'damage', label: 'Run through', detail: '38 damage to every enemy within 24px of the charge, once each.' },
        { tag: 'movement', label: 'Charge', detail: '320px in 0.24s.' },
        { tag: 'buff', label: 'Ecstatic', detail: 'Soldiers within 220px of you as the charge starts, for 4s.' },
        { tag: 'heal', label: 'Borrowed health', detail: '+10 HP that can go over the maximum. Whatever is still over the maximum after the 4s is lost.' },
        { tag: 'buff', label: 'Faster', detail: '80% faster movement and 80% faster attacks.' },
        { tag: 'buff', label: 'Barbarian', detail: 'Doubled: +20 HP, 160% faster movement and attacks.' },
      ],
      upgrade: {
        basics:
          'Undying Loyalty. A soldier that dies while it is ecstatic only falls, and gets up again when the ecstasy ends.',
        effects: [
          { tag: 'utility', label: 'Fallen', requiresUpgrade: 'f', detail: 'It lies where it dropped until its 4s would have run out. It cannot be hit, healed or ordered.' },
          { tag: 'heal', label: 'Getting up', requiresUpgrade: 'f', detail: '20% of its maximum health: 6 for a knight, 2 for an archer, 22 for a paladin, 12 for the Barbarian, 4 for a mage.' },
          { tag: 'utility', label: 'Once per charge', requiresUpgrade: 'f', detail: 'It gets up without the ecstasy, so 1 more death before your next Euphoria is final.' },
        ],
      },
      notes: ['A soldier still climbing out of the floor is not caught by it.'],
    },

    'emotion-nationalism': {
      basics:
        'Pull out the grand standard and hold it over your head. While you hold it you cannot '
        + 'attack, but you take less damage and move faster, and soldiers near you deal more and '
        + 'take less. Press Q again to slam it into the floor for a large blast; it stays there and '
        + 'calls six more soldiers over six seconds.',
      cast: 'Q to raise it (ultimate: paid for with charge). Q again, after 0.35s, to slam. It slams by itself after 10s.',
      effects: [
        { tag: 'buff', label: 'Standard-bearer', detail: 'You take 35% less damage and move 30% faster while holding it. No Stab, Rile, Depress or Euphoria.' },
        { tag: 'buff', label: 'Rallied', detail: 'Soldiers within 230px of you deal 50% more damage and take 35% less.' },
        { tag: 'buff', label: 'Barbarian', detail: 'Doubled: 100% more damage, 70% less taken.' },
        { tag: 'damage', label: 'Slam', detail: '45 damage to every enemy within 170px.' },
        { tag: 'summon', label: 'Muster', detail: 'One soldier a second for 6s at the planted standard: 3 knights, then 2 archers, then the Barbarian.' },
      ],
      upgrade: {
        basics:
          'Rule Elantia!. While you hold the standard, five cards stand above your abilities and you have 12 credits. What you buy is who answers when it goes into the floor.',
        effects: [
          { tag: 'resource', label: 'Prices', requiresUpgrade: 'q', detail: 'Knight 1, archer 2, paladin 3, Barbarian 4, mage 5. 12 credits each time.' },
          { tag: 'utility', label: 'Choosing', requiresUpgrade: 'q', detail: 'Click a card or press 1 to 5 to add one. Right-click a card to take one back. Credits you do not spend are lost.' },
          { tag: 'summon', label: 'Mage', requiresUpgrade: 'q', detail: '20 HP, 58 speed. Throws a 7 damage fireball every 1.7s from up to 280px. This is the only way to get one.' },
          { tag: 'utility', label: 'No choice', requiresUpgrade: 'q', detail: 'Choose nobody and the usual six come: 3 knights, 2 archers and the Barbarian.' },
          { tag: 'utility', label: 'Arrival', requiresUpgrade: 'q', detail: 'One a second, or faster so that all of them are there within 6s.' },
        ],
      },
      notes: [
        'You can still drag soldiers while holding the standard.',
        'Slamming a second standard while the first is still calling makes the first hand over everyone it still owed at once.',
      ],
    },
  },
};

export default conquest;
