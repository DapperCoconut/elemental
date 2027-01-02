import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * The Bounce Court's quests. The town is wound tight every night for somebody else, and the grove is the one thing in it that gives when it is
 * pulled. Out of it come a splice for a snapped skein, a balloon big enough to be seen from the Galleries, a supper and a ball, and a chair for
 * a boy who has not sat down in twelve years.
 */

export const Q_SKEIN = 'bounce-s-skein-short';
export const Q_POST = 'bounce-s-balloon-post';
export const Q_BALL = 'bounce-s-new-ball';
export const Q_CHAIR = 'bounce-s-a-chair';

// ── Who stands in the way ──────────────────────────────────────────────

const TALLY: EncounterDef = {
  id: 'bounce-q-skein-duel',
  court: 'bounce',
  name: 'Tampering with a Grid Motor',
  foeName: 'Meter-Reader Ohmsworth Tally',
  foeElement: 'technology',
  difficulty: 3,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1700, y: 1440 },
  look: { body: 0xc8b8a4, accent: 0xc87a3a, hat: 'antenna', traits: ['book', 'glasses', 'satchel'], size: 1.05, eye: 0x9adcff },
  challenge: [
    'Number Four, Crank Row. Skein spliced without a permit. That\'s tampering. That\'s a strike.',
    'Three strikes is the Box. I don\'t make the rules. I only read the meters, and the meters never lie.',
    'Stand aside. I have my book, and my pencil, and I am going to write.',
  ],
  beaten: ['…The pencil\'s broken. I seem to have broken it. I\'ll have to write them up next month.'],
  coins: 90,
};

const SPOOL: EncounterDef = {
  id: 'bounce-q-balloon-post-duel',
  court: 'bounce',
  name: 'Litter on the Wires',
  foeName: 'Lineman Crackett Spool',
  foeElement: 'electricity',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: 'bounce-balloon-works',
  at: { x: 1560, y: 1095 },
  look: { body: 0xb8a48e, accent: 0xc87a3a, hat: 'helmet', traits: ['tool', 'pack'], size: 1.15, eye: 0xdff4ff },
  challenge: [
    'That\'s a balloon. It\'s got a cat on it. I\'ve been a Lineman nineteen years and no Grid float ever had a cat on it.',
    'A float that\'s not on a cable is litter. Litter I shoot. I\'ve never missed a balloon.',
    'Let go of the string, or I\'ll show you what a spark does to a gasbag.',
  ],
  beaten: ['…I missed. I never miss. Go on, then. I didn\'t see anything go up. Nobody looks up here.'],
  coins: 90,
};

const SNUFF: EncounterDef = {
  id: 'bounce-q-warm-supper-duel',
  court: 'bounce',
  name: 'Unlicensed Stew',
  foeName: 'Flame-Finder Ashby Snuff',
  foeElement: 'fire',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: 'bounce-vulcanize',
  at: { x: 470, y: 670 },
  look: { body: 0xd0bca4, accent: 0x3a3e46, hat: 'tophat', traits: ['lantern', 'cane', 'mask'], size: 1.1, eye: 0xf08a2a },
  challenge: [
    'I smell it. Onion. Springvine. A flame turned to a private use. Every flame on Voltreach belongs to the Grid.',
    'I keep the confiscated ones in jars on my belt. Lovely little things. They\'d like company.',
    'Step out of the yard. I\'ll snuff that pot, and anything standing between me and it.',
  ],
  beaten: ['…My jars. You\'ve let my jars out. Oh, they\'re everywhere. Oh, they\'re warm. Oh dear.'],
  coins: 90,
};

export const BOUNCE_QUESTS: QuestDef[] = [
  // ── 1. Pull, and it pulls back ───────────────────────────────────────
  {
    id: Q_SKEIN, area: 'bounce', name: 'A Skein Short', giver: 'bounce-nan',
    offer: [
      'Our skein snapped in the night. Two strikes on our door already. A third at the Bell and it\'s the Box.',
      'Hevea can splice it, she says, if she has fresh cloth. The works\' stuff is all promised to the Grid.',
      'She\'d grow it herself, but they count her trees. They don\'t count yours. Would you? My knees don\'t garden.',
    ],
    accept: [
      'She\'s in the plantation, past the square and down. Tell her twelve turns. She\'ll know what I mean.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'bounce-hevea', lines: [
            'Twelve turns? That\'s a skein splice. That\'s three good lengths of Rubbercloth, and the Bell\'s tonight.',
            'Springvine, then. It\'s up in a quarter of an hour. Pull, and it pulls back. Hold on to your hat.',
            'For when you\'ve time, plant a proper tree. Here you can tap it halfway for half the milk, and again at the end.',
            'And cut it, and it\'s back in a third of the time. Nowhere else does that. It\'s the soil. It\'s mostly rubber.',
          ],
        },
        hint: 'Speak to Hevea Coombs in the plantation, south-west of the square',
      },
      { objective: { kind: 'trade', what: 'harvest:springvine', count: 2 }, hint: 'Grow and harvest 2 Springvines (seeds at the stall in the grove, ripe in 15 minutes)' },
      {
        objective: {
          kind: 'deliver', npc: 'bounce-hevea', item: 'good:rubbercloth', count: 3, lines: [
            'Good and snappy. Hold the ends while I wrap. Ten. Eleven. Don\'t let go. I said don\'t. …Twelve.',
            'There. Better than new. If you HAD let go we\'d be picking you out of the pylon. I didn\'t like to say.',
          ],
        },
        hint: 'Bring 3 Rubbercloth to Hevea Coombs for the splice',
      },
      {
        objective: {
          kind: 'talk', npc: 'bounce-plimsoll', lines: [
            'For Nan\'s attic? Give it here, I\'ve a key. I\'ve a key to every attic on the Row. Nobody asks a doctor why.',
            'Tobias is winding already. Listen to that. That\'s a skein with its heart in it.',
            '…Ah. Don\'t look now. That\'s the Meter-Reader, and he\'s heard it too. He knows what a new splice sounds like.',
          ],
        },
        hint: 'Pass the spliced skein to Dr Ada Plimsoll on Crank Row',
      },
      { objective: { kind: 'duel', area: 'bounce', foe: TALLY }, hint: 'Stop Meter-Reader Ohmsworth Tally on Crank Row before he writes the Lattimers up' },
    ],
    complete: [
      'Wound to the mark by the Bell! The lever went, and our lights stayed on. Tobias cried. I cried. The cat left.',
      'Two strikes. Two, not three. Here, the rainy-day tin. It was for the day the Box came. It didn\'t.',
    ],
    reward: { orbs: 7, coins: 90, also: ['seed:rubbertree:2', 'seed:springvine:2'] },
  },

  // ── 2. Big enough to see from the Galleries ──────────────────────────
  {
    id: Q_POST, area: 'bounce', name: 'The Balloon Post', giver: 'bounce-tilly',
    offer: [
      'My mum got put away. She\'s up the Crown Coil, cranking. I sent her a balloon with a cat on it. Nothing happened.',
      'I think it was too small. She\'d be looking, but she\'s ever so high up. So I need a BIG one.',
      'Mr Loft says big ones are only for the Grid. But he said it in the voice where he\'s about to say yes.',
    ],
    accept: [
      'He\'s the big shop with the red stripes. Tell him it\'s for Tilly. Tell him it\'s the same cat, but bigger.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'bounce-fennimore', lines: [
            'How big? …Oh, hang it. Big enough to see from the Galleries would want eight lengths, double-stitched.',
            'And not springvine. Springvine pops. Tree cloth, off a proper Rubber Tree. Hevea will show you where to tap.',
            'The Grid takes every tree in those rows. So it\'ll have to be one of your own. I\'ll be cutting the cat out.',
          ],
        },
        hint: 'Ask Fennimore Loft on Gasbag Row for a bigger balloon',
      },
      { objective: { kind: 'trade', what: 'harvest:rubbertree', count: 1 }, hint: 'Grow and harvest 1 Rubber Tree. In the grove at Bounce you can also tap it halfway' },
      {
        objective: {
          kind: 'deliver', npc: 'bounce-fennimore', item: 'good:rubbercloth', count: 8, lines: [
            'Oh, that\'s lovely stuff. Feel that. No, don\'t stretch it, I\'ve only got the one window.',
            'Three half-hitches. And gas. And, steady, the cat. I gave it whiskers. I hope that isn\'t overstepping.',
            'Now it wants something to hold it down till the wind turns, or she\'ll go up with it. Ask Gussie. She has sacks.',
          ],
        },
        hint: 'Bring 8 Rubbercloth to Fennimore Loft',
      },
      {
        objective: {
          kind: 'talk', npc: 'bounce-gussie', lines: [
            'Ballast? Pet, I\'ve forty pounds of potatoes nobody\'s meant to know about. Put two sacks on the string.',
            'And this is for the mother, tie it on. It\'s a bun. It\'s a rock bun, so it\'s ballast and all.',
            'Mind yourself on the Row. Spool\'s up a pylon there, and he\'s never met a balloon he didn\'t shoot.',
          ],
        },
        hint: 'Ask Ma Gussie, at the works\' back door, for ballast',
      },
      { objective: { kind: 'duel', area: 'bounce', foe: SPOOL }, hint: 'See off Lineman Crackett Spool on Gasbag Row' },
    ],
    complete: [
      'It went UP! And there was a light in the Galleries, and it went off and on. Off and on! Three times!',
      'That\'s her. That\'s what she does with the bedroom lamp. That\'s goodnight, that is.',
      'Mr Loft had something in his eye. He says you\'re to have this crate. I drew a cat on it.',
    ],
    reward: { orbs: 8, coins: 100, crate: 'item-common', also: ['seed:rubbertree:1', 'keep:feed:4'] },
  },

  // ── 3. Supper first, then the ball ───────────────────────────────────
  {
    id: Q_BALL, area: 'bounce', name: 'A New Ball', giver: 'bounce-nibs', skill: { id: 'gardening', at: 50 },
    offer: [
      'Ricochet took every ball off the Ball Court. Play is by licence, he says. So we\'re going to make one of our own.',
      'A big one. Bigger than his. If it\'s bigger than the court he can\'t confiscate it, he\'s only got the two arms.',
      'Only half my team\'s off Crank Row, and they\'re too hungry to run. So it\'s supper first. Then the ball.',
    ],
    accept: [
      'Ask Dr Plimsoll what to feed them. She says it\'s not medicine, but she writes it down like it is.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'bounce-plimsoll', lines: [
            'Warm food. That\'s the whole prescription, and I\'m not allowed to write it. Twenty-two bowls.',
            'You\'d want a berry the size of a cart. They do happen: same plant, side by side, and they join up.',
            'A giant gives you sap too. Hevea says giant sap is what makes a ball come back. I\'m told that\'s the point of one.',
          ],
        },
        hint: 'Ask Dr Ada Plimsoll on Crank Row what the team needs',
      },
      { objective: { kind: 'trade', what: 'giant@electricity', count: 1 }, hint: 'Harvest a giant on Voltreach: the same plant in beds side by side may join. Big plants give sap' },
      {
        objective: {
          kind: 'deliver', npc: 'bounce-gussie', item: 'good:leaf3', count: 8, lines: [
            'For the Row? Course it is. Pot\'s on. It\'s berry, potato, leaf and a bit of sulphur. I\'m joking about the sulphur.',
            'Oh, get behind the racks, pet. That sniffing at the gate. That\'s the Flame-Finder, nose first.',
            'He smells a cookpot on licensed fire, he\'ll call it theft and take the fire AND the pot. Go on, stop him.',
          ],
        },
        hint: 'Bring 8 Stormleaf to Ma Gussie at the vulcanizing works\' back door',
      },
      { objective: { kind: 'duel', area: 'bounce', foe: SNUFF }, hint: 'Drive Flame-Finder Ashby Snuff out of the works yard' },
      {
        objective: {
          kind: 'deliver', npc: 'bounce-hevea', item: 'good:giantsap', count: 1, lines: [
            'Giant sap, is it? Stand back. Further. You see that wall? Further than that.',
            'It wants nine coats, and each one wants to leave. …There. Red, and as big as Nibs. Don\'t drop it. I mean that.',
          ],
        },
        hint: 'Bring 1 Giant Sap to Hevea Coombs, to make the ball',
      },
      { objective: { kind: 'defeat', encounter: 'bounce-superball' }, hint: 'Tell Pitcher Ricochet (Superball) about it, at the Ball Court' },
    ],
    complete: [
      'We played a match! Two hours, no licence! The ball went over the wall once and came back on its OWN.',
      'The Moffats\' little sister scored with her face. Ricochet clapped. He didn\'t know he was doing it.',
      'The team saved up. It was for a new ball. And the doctor says this one\'s for bruises. You\'ll get bruises.',
    ],
    reward: { orbs: 11, coins: 130, potions: ['heal:b'], also: ['seed:springvine:3', 'good:compost:6', 'marks:5'] },
  },

  // ── 4. A chair ───────────────────────────────────────────────────────
  {
    id: Q_CHAIR, area: 'bounce', name: 'A Chair', giver: 'bounce-marguerite',
    requires: { courtReady: 'bounce' }, skill: { id: 'gardening', at: 54 },
    offer: [
      'All five of his playmates beaten. His Highness is bouncing so fast in there the floorboards are splitting.',
      'You\'ll beat him. Then he\'ll stop, and he has never stopped. I don\'t know what happens to him when he stops.',
      'Talk to old Hobb on the North Road, before you go in. He built the key in the Prince\'s back. Ask him why.',
    ],
    accept: [
      'And come back by way of me. I\'ll do his morning winding early. He\'ll want to be tight.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'bounce-hobb', lines: [
            'The key. Yes. Her Majesty brought me the boy when he was four. He wouldn\'t sit still. She hated that.',
            'She said: make him a toy\'s back, with a key, and tell him toys that run down are put away.',
            'So I did. The key turns. It turns nothing. There is no spring behind it. There never was.',
            'Twelve years he\'s bounced, so as not to run down. There isn\'t a chair in that palace. I\'d like to fix that.',
          ],
        },
        hint: 'Ask Escapement Hobb on the North Road about the key in the Prince\'s back',
      },
      { objective: { kind: 'trade', what: 'harvest:rubbertree', count: 2 }, hint: 'Harvest 2 Rubber Trees. In the grove a cut tree is back in a third of the time' },
      {
        objective: {
          kind: 'deliver', npc: 'bounce-hobb', item: 'good:rubbercloth', count: 12, lines: [
            'Twelve. That\'s a seat, a back and two arms. No springs. I\'ve had enough of springs. Sit on that. Go on.',
            '…Well? It doesn\'t do anything, does it. It just has you. Forty years of toys, and that\'s the best thing I\'ve made.',
          ],
        },
        hint: 'Bring 12 Rubbercloth to Escapement Hobb, who is building a chair',
      },
      {
        objective: {
          kind: 'deliver', npc: 'bounce-marguerite', item: 'potion-rubberblood', count: 1, lines: [
            'Rubberblood. For after. So that when he comes down, he comes down soft. I\'ll put it in his cocoa.',
            'A hundred turns, this morning. He counted along. At ninety-nine he asked me if it hurts, running down.',
            'I said I\'d ask somebody. …Go on in. I\'ll bring the chair round by the back.',
          ],
        },
        hint: 'Bring 1 Rubberblood Potion to Marguerite Ratchet (workbench, Crafting 48: 4 Rubbercloth, 3 Stormleaf)',
      },
      { objective: { kind: 'prince', prince: 'sprocket' }, hint: 'Face Prince Sprocket at the Toy Works' },
    ],
    complete: [
      'He looked at the chair for ten minutes. Then he asked if it was a trap. Then he sat in it.',
      'He hasn\'t got up. He keeps checking he hasn\'t run down. He hasn\'t. He\'s asked for a second cushion.',
      'Take the winder\'s purse. I shan\'t need it. Nobody in this town needs winding now.',
    ],
    reward: { orbs: 14, coins: 190, crate: 'treasure-rare', also: ['seed:rubbertree:2', 'stone:yield:2', 'marks:6'] },
  },
];
