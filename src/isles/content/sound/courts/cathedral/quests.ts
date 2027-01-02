import type { EncounterDef, QuestDef } from '../../../../IslesTypes';
import { Q_GLASS, Q_NIL, Q_VESPERS, Q_VOICE } from './npcs';

/**
 * The Cathedral Court's four side quests, all grown in the cloister garth, where the Organ's warm breath comes up under the snow.
 *
 * In order they teach the garden's two rules: different plants beside each other sing better (Tobiah), and the same plant beside itself
 * joins into a giant (Osric), which at the far end is a pane of glass the size of a door (Ysolde). The last is the Precentor's account
 * of who Vesper was before she was the Maestro's. They are all about what people do with the ones the Organ took.
 */

const QUELL: EncounterDef = {
  id: 'cathedral-q-breaking-voice-duel',
  court: 'cathedral',
  name: 'Noise, Between the Hours',
  foeName: 'Hush-Warden Brother Quell',
  foeElement: 'silence',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'cathedral-confessional',
  at: { x: 470, y: 800 },
  look: { body: 0xc4b8ac, accent: 0x4a4a60, hat: 'earmuffs', traits: ['lantern', 'book'], size: 1.1, eye: 0xd8dade },
  challenge: [
    'Penn. Chorister, decani. A crack at the Magnificat, a squeak behind the choir school, a cough at Matins.',
    'And now he is gargling. In a cassock. Noise, and a stranger bringing him the means to it.',
    'Hand me the flask. I\'ll write you down too. I write everybody down.',
  ],
  beaten: ['…The ink\'s run. In the snow. I can\'t read what I wrote about him. I can\'t read any of it.'],
  coins: 140,
};
const FORK: EncounterDef = {
  id: 'cathedral-q-compline-duel',
  court: 'cathedral',
  name: 'The Organ Takes No Messages',
  foeName: 'Tuner Absolom Fork',
  foeElement: 'sound',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1120, y: 250 },
  look: { body: 0xb8b0a8, accent: 0xb8c0cc, hat: 'tophat', traits: ['tool', 'glasses'], size: 1.15, eye: 0xeef2fa },
  challenge: [
    'A candle the size of a font. At the grilles. In the wind. Do you know what warm air does to the tuning?',
    'The Organ takes voices. It does not take post. I struck the boy Wren\'s Part myself. A flat B. I remember it.',
    'Put it out, or I tune you.',
  ],
  beaten: ['…Leave it. Leave it lit. A flat B. I always thought it was rather a nice flat B.'],
  coins: 140,
};
const VANE: EncounterDef = {
  id: 'cathedral-q-face-in-glass-duel',
  court: 'cathedral',
  name: 'Inspected for Heresy',
  foeName: 'Canon Lucent Vane',
  foeElement: 'crystal',
  difficulty: 5,
  hpMult: 1,
  gimmick: 'cathedral-rose-window',
  at: { x: 900, y: 1050 },
  look: { body: 0xd8d4cc, accent: 0x2f5ed8, hat: 'mitre', traits: ['glasses', 'cane'], size: 1.05, eye: 0xbfe0ee },
  challenge: [
    'Every pane that goes into that window passes under my lens. I look for the joins. I find a fault in one in three.',
    'And here is a pane with no joins, and a face in it. A muted face. With a mouth. OPEN. Mid-song. In HIS window.',
    'Out on the light with you. We\'ll see how you look with the sun through you.',
  ],
  beaten: ['…I can\'t see anything. My lens is cracked. Put it up. I shall inspect it again in, oh, a century.'],
  coins: 140,
};

export const CATHEDRAL_QUESTS: QuestDef[] = [
  // ── 1. A choir of beds ───────────────────────────────────────────────
  {
    id: Q_VOICE, area: 'cathedral', name: 'A Breaking Voice', giver: 'cathedral-tobiah',
    offer: [
      '(whispering) My voice cracked at the Magnificat. Brother Quell wrote it down. If it cracks again, I\'m muted.',
      'Gran had a gargle for it. She held her high note through three winters on it. It tasted of hedge.',
      'Sister Fenella grows the things that go in it. But she\'s one person, and there\'s forty of us with throats.',
      'I can\'t garden. I can\'t be seen not practising. Could you?',
    ],
    accept: ['She\'s in the cloister garth, where the pond was. It\'s warm in there. Don\'t tell her who it\'s for. She\'ll know.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'cathedral-fenella', lines: [
            'For Penn. I\'ve got ears. Yes, of course I remember his granny. Tough as a gargoyle, and she gargled like one.',
            'The Organ breathes out through the rock, so the snow never lies on this bed. I had the pond out years ago.',
            'Now. This garden is a choir. Put a plant next to one that\'s different, and they both try harder.',
            'Four different neighbours, and you\'ll carry it home in two trips. Any seed will do for learning on.',
          ],
        },
        hint: 'Ask Sister Fenella in the cloister garth about the gargle',
      },
      { objective: { kind: 'trade', what: 'harvest@sound', count: 5 }, hint: 'Harvest 5 beds on Choirholm. In the cloister, each different plant beside a bed adds a tenth to it' },
      {
        objective: {
          kind: 'deliver', npc: 'cathedral-fenella', item: 'good:leaf5', count: 4, lines: [
            'Sunleaf. Smell that. It smells like the inside of a good hat.',
            '(She pounds it with salt and something from a brown jar.) Every four hours, and never in front of a canon.',
          ],
        },
        hint: 'Bring Sister Fenella 4 Sunleaf. Papyra (Libretto\'s stall, 15 minutes) and Choirbell both bear it',
      },
      {
        objective: {
          kind: 'talk', npc: 'cathedral-tobiah', lines: [
            '(He tips his head back. It sounds like a drain with ambitions.) Mi, mi, MI. Oh! It\'s holding! It\'s HOLDING!',
            '(whispering) Was that loud? That was loud. That\'s his lantern. He\'s coming along the walk. With the book.',
          ],
        },
        hint: 'Take the gargle to Tobiah by the choir school',
      },
      { objective: { kind: 'duel', area: 'cathedral', foe: QUELL }, hint: 'Get past Hush-Warden Brother Quell by the choir school' },
    ],
    complete: [
      'High G! I held it! Right through Vespers! I only squeaked on the Amen, and nobody minds the Amen.',
      'The whole decani side wants some now. We\'ve been gargling in the vestry. In four parts.',
      'Here, my prize for the Christmas solo. I won\'t win it next year. I\'ll be a goose.',
    ],
    reward: { orbs: 12, coins: 110, potions: ['harmony:b'], also: ['seed:choirbell:3', 'good:compost:8', 'xp:gardening:500'] },
  },

  // ── 2. One enormous candle ───────────────────────────────────────────
  {
    id: Q_NIL, area: 'cathedral', name: 'Nil', giver: 'cathedral-osric',
    offer: [
      '(whispering) Forty years I\'ve counted candles. Paid flames go in the book. The pilgrims\' stubs go as "nil".',
      'And Taper snuffs them. Every one, every night. A pauper\'s prayer for a muted child. Nil. Snuffed.',
      'She has a hook on a pole. It reaches seven feet. I have measured it, when she was asleep.',
      'So tonight I would like to write down a candle that is eight feet tall. Sister Fenella says such a thing grows.',
    ],
    accept: ['Two of a kind, she says, and close together. I shall sharpen my pencil. I have never needed a sharp one.'],
    stages: [
      { objective: { kind: 'trade', what: 'harvest:choirbell', count: 2 }, hint: 'Grow Choirbell in the cloister garth and harvest 2 beds. It is sold at the stall there' },
      { objective: { kind: 'trade', what: 'giant@sound', count: 1 }, hint: 'Grow a giant on Choirholm: put one kind in beds side by side and harvest it once it has joined up' },
      {
        objective: {
          kind: 'deliver', npc: 'cathedral-osric', item: 'good:giantsap', count: 1, lines: [
            'It sets like wax. Look at it. It\'s still trying to get taller. I have had to tie it to a chair.',
            'One wick for everybody. Now where? Not the forest. She knows the forest. She could snuff that in her sleep.',
            'There\'s a mother who stands in the Organ Yard every night, in the wind. Ask her where it\'s warmest wanted.',
          ],
        },
        hint: 'Bring Brother Osric 1 Giant Sap, for the candle',
      },
      {
        objective: {
          kind: 'talk', npc: 'cathedral-agathe', lines: [
            '(whispering) Here. By this grille. The wind goes in here and comes out of the seventh pipe. That\'s my Wren.',
            'They don\'t let you send a word up. A word is noise. But it\'s so cold in a pipe. Nobody said you couldn\'t send warm.',
            '(She holds her hands round the flame. Then she holds them to the grille.) Oh. The Tuner\'s seen us.',
          ],
        },
        hint: 'Carry the candle to Mother Agathe in the Organ Yard, behind the cathedral',
      },
      { objective: { kind: 'duel', area: 'cathedral', foe: FORK }, hint: 'Face Tuner Absolom Fork in the Organ Yard' },
      { objective: { kind: 'defeat', encounter: 'cathedral-candle-vigil' }, hint: 'Stop Votary Taper (Candle Vigil) in the Votive Forest before she finds a longer pole' },
    ],
    complete: [
      'I wrote ONE. In ink. And at Compline the seventh pipe went flat, for a bar. Flat as a pancake. He was warm.',
      'Then they came up the stair with their stubs and lit them off it. I have written four hundred and nine.',
      'I had to ask Brother Tallowby for another book. He asked what for. I said "customers". It was very nearly a joke.',
    ],
    reward: { orbs: 14, coins: 150, also: ['good:singcedar:3', 'seed:choirbell:4', 'keep:feed:6', 'marks:8'] },
  },

  // ── 3. A petal the size of a door ────────────────────────────────────
  {
    id: Q_GLASS, area: 'cathedral', name: 'The Face in the Glass', giver: 'cathedral-ysolde', skill: { id: 'gardening', at: 90 },
    offer: [
      'The new pane goes up tomorrow. The Maestro in glory. And in the border, small, my Jory. Nearly done.',
      'Canon Vane looks for joins. Every lead line, he runs his lens along it. He finds a face, he breaks the pane.',
      'So I want glass with no joins in it. One sheet, and the face inside. Nobody can blow that. I\'ve tried. I\'ve scars.',
      'But there\'s a flower in the cloister with petals you can see Tuesday through. If one of them came up BIG...',
    ],
    accept: ['Rose Window, it\'s called. Somebody had a sense of humour. Fenella keeps the seed next to the shears.'],
    stages: [
      { objective: { kind: 'trade', what: 'harvest:rosewindow', count: 2 }, hint: 'Grow Rose Window in the cloister garth and harvest 2 beds' },
      {
        objective: {
          kind: 'talk', npc: 'cathedral-fenella', lines: [
            'As big as a door? Then you want it to join, and then you want it to walk. They get up, you know, the good ones.',
            'When it pulls its roots out, hold on. Don\'t apologise, just hold. It pays double for the exercise.',
            'And two kinds that will cross can join as well, if you know what you\'re about. One plant, two minds. I love those.',
          ],
        },
        hint: 'Ask Sister Fenella how to get a petal that size',
      },
      { objective: { kind: 'trade', what: 'giant@sound', count: 2 }, hint: 'Grow 2 more giants on Choirholm. A restless one pulls up its roots: hold it down for twice as much' },
      {
        objective: {
          kind: 'deliver', npc: 'cathedral-ysolde', item: 'good:giantsap', count: 2, lines: [
            '(She pours it between two petals and lays her hand flat on top, and does not breathe.) There. There he is. Look.',
            'Singing. He\'s got his mouth open, in the Maestro\'s window. You couldn\'t get a knife between him and the gold.',
            'Oh no. That\'s Canon Vane\'s lantern on the close. He\'s come to inspect. He\'ll have his lens.',
          ],
        },
        hint: 'Bring Ysolde Quarrel 2 Giant Sap at her kiln, to set the pane',
      },
      { objective: { kind: 'duel', area: 'cathedral', foe: VANE }, hint: 'Stop Canon Lucent Vane from breaking the pane, on the close' },
    ],
    complete: [
      'It\'s up. Jory\'s in the rose, at the edge, in red. Tonight the sun went through him onto the close.',
      'Three pilgrims stopped and stood in his face. They took their hats off. They didn\'t know why.',
      'It\'s still growing, mind. He\'s a quarter-inch bigger than yesterday. In ten years that\'ll be HIS window.',
    ],
    reward: { orbs: 16, coins: 170, crate: 'treasure-epic', also: ['seed:rosewindow:3', 'good:giantsap:2', 'stone:yield:2', 'xp:gardening:1600'] },
  },

  // ── 4. The Prince ────────────────────────────────────────────────────
  {
    id: Q_VESPERS, area: 'cathedral', name: 'Vespers', giver: 'cathedral-dulcie', requires: { courtReady: 'cathedral' },
    offer: [
      'She\'ll fight you at Vespers. She always sings at Vespers. Before you go in, you ought to know who she was.',
      'Simeon rang her naming bell, forty years ago. He knows her note. Her own Part, before the Maestro took it.',
      'He can\'t tell her. He hasn\'t a voice to tell her with. I have thought about that every evening for thirty years.',
    ],
    accept: ['Simeon first, by the Angelus. I\'ll hold the choir back. Tonight she sings alone.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'cathedral-simeon', lines: [
            '(He signs: VESPER. SMALL. He holds a hand at a child\'s height. CLEAR. BRIGHT. He touches his ear and smiles.)',
            '(He signs: HER NOTE. And he reaches up and rings the Angelus once, very softly. A high E.)',
            '(He signs: MAESTRO CAME. TOOK THE REED. "MINE NOW." He pinches his own collar. Then he looks away.)',
            '(He points at the cloister. He makes four little bells of his fingers, and listens to each. ONE OF THOSE.)',
          ],
        },
        hint: 'Ask Old Simeon by the Angelus bell about Vesper\'s naming',
      },
      { objective: { kind: 'trade', what: 'harvest:choirbell', count: 1 }, hint: 'Grow Choirbell in the cloister garth and harvest a bed: four bells to a stem, each with its own note' },
      {
        objective: {
          kind: 'deliver', npc: 'cathedral-simeon', item: 'good:leaf5', count: 3, lines: [
            '(He rings the Angelus with one knuckle and holds a stem beside it. Nothing. Another. Nothing.)',
            '(The third stem answers. One bell on it, the smallest. High, and clear, and quite sure of itself.)',
            '(He signs: E. He signs: HERS. He wraps the stem in his own white ribbon, and puts it in your hand.)',
          ],
        },
        hint: 'Bring Old Simeon 3 Sunleaf, with the bells still on the stem',
      },
      {
        objective: {
          kind: 'talk', npc: 'cathedral-tobiah', lines: [
            '(whispering) That\'s an E? That\'s right at the top. That\'s where I squeak. (He tries it. It holds.) Ha!',
            'I\'ll stand on the choir stair and keep it going. Then it\'s in the air when she comes out. She can\'t miss it.',
            'She taught me to breathe, you know. Before. She used to say, "From the boots, Penn." She was nice about boots.',
          ],
        },
        hint: 'Take the bell to Tobiah by the choir school, and have him hold the note',
      },
      { objective: { kind: 'prince', prince: 'vesper' }, hint: 'Face Prince Vesper at the west doors of the cathedral' },
    ],
    complete: [
      'She came out of the chancel with a flower in her hand and asked me what it was saying. I said, "You."',
      'She sang it. Just the one note, very small. And then she sat down on the step and sang it again, to be sure.',
      'The choir fund, and a crate from the vestry. They may sing what they like. It will cost a fortune in throat sweets.',
    ],
    reward: { orbs: 15, coins: 220, crate: 'item-rare', also: ['seed:songcedar:1', 'good:leaf5:8', 'marks:12', 'xp:gardening:900'] },
  },
];
