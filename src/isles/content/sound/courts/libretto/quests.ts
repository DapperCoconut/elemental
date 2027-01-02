import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * The Libretto Court's four side quests: somebody's words being kept off the page, and what it takes to grow a page of your own.
 *
 * They go through the garden by the race in order. Papyra comes up in a quarter of an hour and hands its seed back (Quoin); Critic's
 * Rose only grows when somebody has been beaten (Hester); two plants side by side make a third that neither catalogue has (Tibb); and
 * because nothing planted here is ever bought twice, the reeds by the race are still the ones Prince Folio wrote on at six (Colophon).
 */

const PLATEN: EncounterDef = {
  id: 'libretto-q-lullaby-duel',
  court: 'libretto',
  name: 'Forty Copies',
  foeName: 'Press-Inspector Galley Platen',
  foeElement: 'metal',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1960, y: 1385 },
  look: { body: 0xa8a8a0, accent: 0x2e3036, hat: 'helmet', traits: ['tool', 'glasses'], size: 1.2, eye: 0xd8dade },
  challenge: [
    'The type is weighed every night. The paper is counted every morning. Last night there were forty sheets too many.',
    'Paper does not grow, devil. …What do you mean, "it does"? Since when?',
    'An unproofed forme on a locked press. That is a noise in lead. Step away from the bar.',
  ],
  beaten: ['…Count it again tomorrow. Perhaps I was wrong. Perhaps I should stop counting things.'],
  coins: 115,
};
const TARE: EncounterDef = {
  id: 'libretto-q-signers-ink-duel',
  court: 'libretto',
  name: 'No Slip, No Ink',
  foeName: 'Ink-Rationer Quota Tare',
  foeElement: 'justice',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'libretto-redacted',
  at: { x: 860, y: 1440 },
  look: { body: 0xc8bcb0, accent: 0x7a1218, hat: 'tophat', traits: ['book', 'glasses'], size: 1.05, eye: 0xc8242c },
  challenge: [
    'Ink is issued by slip. A slip is issued for the Score. The muted do not sing the Score. No slip.',
    'Unrationed ink is unaccounted ink. Unaccounted ink is how noise gets written down.',
    'I shall take the pots. And a note of your name.',
  ],
  beaten: ['…I shall write it in the ledger as "spilt". Ink spills. Everybody knows ink spills.'],
  coins: 115,
};
const MORTMAIN: EncounterDef = {
  id: 'libretto-q-dead-letters-duel',
  court: 'libretto',
  name: 'Return to Sender',
  foeName: 'Dead-Letter Clerk Ledger Mortmain',
  foeElement: 'memory',
  difficulty: 5,
  hpMult: 1,
  gimmick: 'libretto-folio-storm',
  at: { x: 1080, y: 150 },
  look: { body: 0xb0a898, accent: 0x4e5866, hat: 'veil', traits: ['book', 'satchel', 'glasses'], size: 1.1, eye: 0x9ab8e8 },
  challenge: [
    'I read everything the boy writes. I know his hand. And there it is, in the cathedral\'s own hymn sheets. In leaf.',
    'The Organ does not receive post. I have told him so in writing, eleven times. Filed.',
    'Hand them back, or I shall have to remember you.',
  ],
  beaten: ['…Gone up the mountain. Un-filed. I shall remember them anyway. I liked the one about the porridge.'],
  coins: 115,
};

export const LIBRETTO_QUESTS: QuestDef[] = [
  // ── 1. Paper that nobody counted ─────────────────────────────────────
  {
    id: 'libretto-s-lullaby', area: 'libretto', name: 'The Lullaby in Lead', giver: 'libretto-quoin',
    offer: [
      '(whispering) There was a lullaby on this terrace. Every mother sang it. Then the Censor struck it: "noise".',
      'I set it in lead the night before. It\'s been under my bench for forty years with a sandwich tin on top.',
      'I\'ve type, I\'ve a press and I\'ve a devil. What I haven\'t got is paper. They count the paper.',
      'But they only count what comes out of the mill. Nobody\'s ever counted what comes up by the race.',
    ],
    accept: ['Gall Oakapple keeps the beds there, across the bridge, below the mill. Say it\'s for a cough.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'libretto-gall', lines: [
            'For a cough. Right. That\'ll be Ezra, then. It\'s always a cough with Ezra.',
            'Papyra\'s what you want. A quarter of an hour, and it\'s up to your hat. And here\'s the thing about this ground.',
            'Whatever you cut, you get the seed back. Every time. Buy a packet once and you\'re done with the shop for life.',
            'It\'s the rags. Forty years of old shirts in this soil. I suppose it\'s got used to things being used twice.',
          ],
        },
        hint: 'Ask Gall Oakapple, in the paper beds below the mill, about paper nobody counts',
      },
      { objective: { kind: 'trade', what: 'harvest:papyra', count: 4 }, hint: 'Grow Papyra and harvest 4 beds (15 minutes). In Libretto every harvest gives its seed back' },
      {
        objective: {
          kind: 'deliver', npc: 'libretto-brede', item: 'good:leaf5', count: 6, lines: [
            'Reed, not rag? I haven\'t laid reed since I was a lad. In it goes. Dip, lift, shake. Forty, was it?',
            'Small sheets. Cradle size. I never asked what for, and you never told me, and I\'m whistling.',
          ],
        },
        hint: 'Bring Vatman Brede at the paper mill 6 Sunleaf, to lay forty sheets',
      },
      {
        objective: {
          kind: 'talk', npc: 'libretto-nib', lines: [
            'Paper! Give here. Ink it, lean on the bar, and… "Hush now, little one, the snow is soft."',
            'Oh. That\'s the one my mum used to hum. She always stopped when I came in. I thought she\'d forgotten the rest.',
            'Oh no. That\'s the Press-Inspector on the step. He counts the paper every morning. He\'s EARLY.',
          ],
        },
        hint: 'Take the sheets to Nib at the Press Hall',
      },
      { objective: { kind: 'duel', area: 'libretto', foe: PLATEN }, hint: 'Stop Press-Inspector Galley Platen in the press yard' },
    ],
    complete: [
      'Forty copies, pulled while you had him busy. Nib\'s arms are aching. He\'s never been prouder.',
      'They\'ll be in every cradle on the terrace by morning. And I\'ve my sandwich tin back. Here, it\'s the rainy-day tin.',
    ],
    reward: { orbs: 11, coins: 100, also: ['seed:papyra:4', 'good:compost:8', 'xp:gardening:500'] },
  },

  // ── 2. A rose that likes an argument ─────────────────────────────────
  {
    id: 'libretto-s-signers-ink', area: 'libretto', name: 'Ink for the Signers', giver: 'libretto-vellum',
    offer: [
      '(she signs, slowly: The muted cannot speak. So they write. But ink is rationed. The muted get no slip.)',
      '(signs: I have eleven pupils and one pencil. It is this long. She shows you. It is not very long.)',
      '(signs: Gall has a rose. It is red, and it is rude. Free ink. Will you ask? This sign is "please".)',
    ],
    accept: ['(she signs a flower, then a boxing match, then a bigger flower. She does it again in case you missed it.)'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'libretto-gall', lines: [
            'Critic\'s Rose. It was bred by a reviewer. It doesn\'t care for sun, it doesn\'t care for water. It likes a fight.',
            'Plant it and go and win one. It puts on an inch every time somebody\'s been told they\'re no good.',
            'And what comes out of it is the blackest ink on this isle. Bitter, mind. Don\'t lick the pen.',
          ],
        },
        hint: 'Ask Gall Oakapple in the paper beds about the rose',
      },
      { objective: { kind: 'trade', what: 'harvest:inkrose', count: 1 }, hint: 'Plant a Critic\'s Rose, win fights until it is grown, and harvest it' },
      {
        objective: {
          kind: 'deliver', npc: 'libretto-gall', item: 'good:leaf5', count: 8, lines: [
            'Lovely. Look at that. It\'s still muttering. Eleven pots, and a drop over for me.',
            '…Oh, look who\'s coming along the Inkwell with her ledger open. The Rationer. She can smell it, that one.',
          ],
        },
        hint: 'Bring Gall 8 Sunleaf off the rose, to press for ink',
      },
      { objective: { kind: 'duel', area: 'libretto', foe: TARE }, hint: 'Face Ink-Rationer Quota Tare by the Inkwell' },
      {
        objective: {
          kind: 'talk', npc: 'libretto-fell', lines: [
            '(whispering) Hester\'s pupils wrote their names. All eleven. They\'ve pinned them on the Galley, in the square.',
            'They looked a bit bare. So I drew round them. A cat, a cup, a bird on a stave. There\'s a goose on Wilfred\'s.',
            'Only Blackline\'s seen. He\'s sharpening his pen. He does that when he\'s happy.',
          ],
        },
        hint: 'See what Marginalia Fell, at the west scriptorium, has done with the names',
      },
      { objective: { kind: 'defeat', encounter: 'libretto-redacted' }, hint: 'Beat Censor Blackline (Redacted) at the Office before he strikes the names out' },
    ],
    complete: [
      '(Her pupils come up the lane, each with a full pot, holding them like eggs. She signs for a long time.)',
      '(signs: Their names are still up. People stop and read them out. OUT LOUD. Wilfred has walked past nine times.)',
      '(signs: They wrote yours as well. They were not sure of the spelling. They have put three, to be safe.)',
    ],
    reward: { orbs: 14, coins: 120, potions: ['damage:b'], also: ['seed:inkrose:2', 'seed:inkbell:3', 'marks:8'] },
  },

  // ── 3. Something neither catalogue has ───────────────────────────────
  {
    id: 'libretto-s-dead-letters', area: 'libretto', name: 'Dead Letters', giver: 'libretto-tibb', skill: { id: 'gardening', at: 88 },
    offer: [
      'I write to my gran every week. She\'s in the Organ. Every week the Office puts the letter in the bins.',
      'The Organ doesn\'t get post. It\'s a rule. Do you know what it DOES get? Hymn sheets. Every day. A whole cart.',
      'So I thought, what if my letter was a hymn sheet? I asked Gall. She laughed, and then she stopped laughing.',
    ],
    accept: ['She said, "You\'d have to grow one." And then she wouldn\'t say anything else. Ask her! She likes you!'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'libretto-gall', lines: [
            'I did say it. Then I lay awake. It could be done, you know. It was done, once, before the Office.',
            'Papyra for the page. Choirbell, off the cathedral\'s stall, for the tune. Side by side, and wait for them to talk.',
            'If they get on, one of them drops a seed that\'s both. It opens like a book, and what\'s on the leaf gets sung.',
            'In this ground your parents come back to you as well. So if they won\'t talk the first time, have another go.',
          ],
        },
        hint: 'Ask Gall Oakapple how to grow a hymn sheet',
      },
      { objective: { kind: 'trade', what: 'cross', count: 1 }, hint: 'Cross two plants: grow Papyra beside Choirbell and harvest them until one gives a new seed' },
      { objective: { kind: 'trade', what: 'harvest:hymnal', count: 1 }, hint: 'Plant the new Hymnal seed (Papyra beside Choirbell) and harvest it' },
      {
        objective: {
          kind: 'deliver', npc: 'libretto-tibb', item: 'good:leaf5', count: 3, lines: [
            '(He writes with his tongue out. It takes some time. The leaf hums along, a bit behind.)',
            '"Dear Gran, I am nine now. We had porridge. I can whistle. They say you are flat but I think it\'s them."',
            'It sang it! It sang PORRIDGE! Rubric does the cart. He checks every sheet. Will you ask him not to?',
          ],
        },
        hint: 'Bring Tibb Ashlar 3 Sunleaf off the Hymnal, to write on',
      },
      {
        objective: {
          kind: 'talk', npc: 'libretto-rubric', lines: [
            'Four hundred sheets for the cathedral. I read every one. It is my duty. It has been my duty for thirty years.',
            '(He comes to a green one. He reads it. It sings to him, quietly. He puts it back in the middle of the pile.)',
            'All in order. …I am told the boy\'s grandmother takes the alto. Mortmain is on the North Road. Hurry.',
          ],
        },
        hint: 'Put the letters past Precentor Rubric at the east scriptorium',
      },
      { objective: { kind: 'duel', area: 'libretto', foe: MORTMAIN }, hint: 'See off Dead-Letter Clerk Ledger Mortmain at the top of the North Road' },
    ],
    complete: [
      'They put it on the stand at Compline and the whole cathedral had to sing it! "We had porridge"! In four parts!',
      'And pipe four hundred and twelve came in late, and went on after everybody stopped. That was her. She was LAUGHING.',
      'Here. It\'s my stamp money. I was saving it for the twelfth letter. I don\'t need a stamp for a leaf.',
    ],
    reward: { orbs: 16, coins: 140, crate: 'treasure-epic', also: ['seed:hymnal:3', 'seed:choirbell:3', 'stone:luck:2', 'xp:gardening:1500'] },
  },

  // ── 4. The Prince ────────────────────────────────────────────────────
  {
    id: 'libretto-s-rag-boy', area: 'libretto', name: 'The Rag-Boy\'s Song', giver: 'libretto-colophon', requires: { courtReady: 'libretto' },
    offer: [
      'His Highness was the mill\'s rag-boy. One winter he wrote a song on a spoilt sheet and sang it at Vespers.',
      'The Maestro heard it and made him first chair, on condition he never write a word of his own again.',
      'He keeps the sheet in his coat. He has never struck it out. But it is a small sheet. It is only half a song.',
    ],
    accept: ['Ask Brede, at the mill. He was there. Then the Bindery. I will leave the door on the latch.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'libretto-brede', lines: [
            'Little Fol. Sorted rags at that table from when he was six. Sang while he did it. It was about the water-wheel.',
            'He only had the one sheet, and it was reed. I\'d let him have it because it was spoilt. He ran out of room.',
            'He asked me for another. I said tomorrow. And tomorrow there was a carriage in the yard.',
            'It\'s the same reed, you know, by the race. Cut it, plant it, cut it. Nobody\'s bought any since. Same plant.',
          ],
        },
        hint: 'Hear about the rag-boy from Vatman Brede at the paper mill',
      },
      { objective: { kind: 'trade', what: 'harvest:papyra', count: 3 }, hint: 'Cut 3 beds of Papyra: it comes from the plant he wrote on' },
      {
        objective: {
          kind: 'deliver', npc: 'libretto-brede', item: 'good:leaf5', count: 4, lines: [
            '(He lays it himself, and does not hurry. He holds the wet sheet up to the window to look through it.)',
            'There. A bit spoilt at one corner. I did that on purpose. He\'ll know what it is.',
          ],
        },
        hint: 'Bring Vatman Brede 4 Sunleaf, to lay the second sheet',
      },
      {
        objective: {
          kind: 'talk', npc: 'libretto-quoin', lines: [
            '(whispering) For HIM? …He used to sweep up under my frame. He\'d put the sorts back in the right boxes. Nobody does.',
            'Then he\'ll want something to write with that isn\'t red. Here. My pencil. I\'ve had it since before the Office.',
            'Tell him it rubs out. Tell him that\'s not the same as being struck.',
          ],
        },
        hint: 'Ask Ezra Quoin at the Press Hall for something to write with that isn\'t red',
      },
      { objective: { kind: 'prince', prince: 'folio' }, hint: 'Face Prince Folio at the Bindery' },
    ],
    complete: [
      'He has written the second verse. It took him nine minutes and thirty-four years. He asked me to read it aloud.',
      'I did. It is not a very good song. He laughed. I have not heard him laugh in thirty years.',
      'He said to give you the archive\'s fund. "Spend it on something nobody approved."',
    ],
    reward: { orbs: 14, coins: 140, crate: 'item-rare', also: ['seed:papyra:6', 'good:leaf5:8', 'marks:12', 'xp:gardening:800'] },
  },
];
