import type { EncounterDef, QuestDef } from '../../../../IslesTypes';
import { FEET, GRATE } from './area';

/**
 * The Rubble Court's four side quests, and what they teach of the City Below: there are doors down there, and rooms behind them, and lamp
 * posts that light if you knock.
 *
 * The Regent's burying is at its most literal here: he buried a whole city. The quests dig four things back up. A child, a dead man's
 * lamp with its street's name under it, a book, and the boy the Prince used to be. Each ends with someone whose job is keeping it buried.
 */

const PRUE: EncounterDef = {
  id: 'rubble-q-street-names-duel',
  court: 'rubble',
  name: 'Withdrawn',
  foeName: 'Effacer Prue Blankstone',
  foeElement: 'memory',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1110, y: 1060 },
  look: { body: 0xe4dccc, accent: 0x9a2e26, hat: 'coif', traits: ['tool', 'apron', 'glasses'], size: 1.05, eye: 0xf0ece0 },
  challenge: [
    'Those names are withdrawn. I withdrew them. Five hundred and twelve corners, one letter at a time.',
    'A name is a debt. A street that remembers its name remembers who used to own it. The Regent owns it now.',
    'Give me the plate, and I will make you forget you ever read it. I am very good at it.',
  ],
  beaten: ['…The King\'s Walk. I had forgotten that one myself. How strange, to have forgotten on purpose.'],
  coins: 105,
};
const REAM: EncounterDef = {
  id: 'rubble-q-what-the-well-keeps-duel',
  court: 'rubble',
  name: 'Pulped',
  foeName: 'Pulper Gristle Ream',
  foeElement: 'paper',
  difficulty: 4,
  hpMult: 1,
  gimmick: 'rubble-aqueduct',
  at: { x: 1990, y: 1340 },
  look: { body: 0xd8d0c0, accent: 0x7a6a4a, hat: 'cap', traits: ['apron', 'tool', 'pack'], size: 1.2, eye: 0xe6dcc6 },
  challenge: [
    'A song is a book that hasn\'t been written down yet. I pulp books. I see no difference.',
    'Forty carts of the Book of the Capital, into the vat, into the well. And still she sings it.',
    'Stand aside, picker. Let\'s see how a song does in the wet.',
  ],
  beaten: ['…Sodden. Like everything I ever touched. Tell her to sing it. I will try not to listen.'],
  coins: 105,
};
const MATTOCK: EncounterDef = {
  id: 'rubble-q-kit-in-the-cellar-duel',
  court: 'rubble',
  name: 'Backfilled',
  foeName: 'Backfiller Sod Mattock',
  foeElement: 'earth',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'rubble-sinkhole',
  at: { x: 1000, y: 1490 },
  look: { body: 0xa08a70, accent: 0x5f5a52, hat: 'helmet', traits: ['tool', 'beard', 'pack'], size: 1.3, eye: 0xc09a6a },
  challenge: [
    'A fallen cellar is a buried cellar. That is not cruelty. That is just how holes work.',
    'I have filled four hundred holes in this city. Some of them were singing. They all stopped eventually.',
    'Put those beams down, picker. You\'re standing on my next job.',
  ],
  beaten: ['…Prop it, then. I\'ll write it down as filled. Nobody ever comes to check a filled hole.'],
  coins: 105,
};
const MORROW: EncounterDef = {
  id: 'rubble-q-tams-lantern-duel',
  court: 'rubble',
  name: 'Snuffed',
  foeName: 'Snuffer Wick Morrow',
  foeElement: 'shadow',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'rubble-procession',
  at: { x: 1290, y: 420 },
  look: { body: 0x9a948a, accent: 0x1e1a18, hat: 'tophat', traits: ['cane', 'scarf'], size: 1.1, eye: 0xa8a4c8 },
  challenge: [
    'Dusk. And a lamp is lit on the Way. That is my lamp to snuff, and my dark to keep.',
    'A dead man who can see his name might stop walking. A dead man who stops might ask to be dug up.',
    'Stand away from the wick.',
  ],
  beaten: ['…Leave it burning. I shall say the wind was wrong tonight. It so rarely is.'],
  coins: 105,
};

export const RUBBLE_QUESTS: QuestDef[] = [
  // ── 1. The City Below for the first time: doors ──────────────────────
  {
    id: 'rubble-s-cellar',
    area: 'rubble',
    name: 'Kit in the Cellar',
    giver: 'rubble-nan',
    offer: [
      'The cellar under the Exchange came in this morning with my grandson in it. Kit. He\'s singing down there.',
      'He\'s alive. But a fallen cellar is a buried cellar, the Prince says. The Backfiller comes at dusk.',
      'We can\'t lift the grate.',
      'But every cellar in this city has a back door, and every back door opens on the City Below.',
      'Will you go round? He\'s only small. He thinks he\'s large, which doesn\'t help.',
    ],
    accept: ['Shout down the grate first, so he knows somebody\'s coming. It\'s by the Exchange. Follow the singing.'],
    stages: [
      {
        objective: { kind: 'visit', area: 'rubble', at: { x: GRATE.x, y: GRATE.y + 30 }, r: 60, label: 'The cellar grate' },
        hint: 'Call down through the cellar grate by the Exchange',
      },
      {
        objective: {
          kind: 'talk', npc: 'rubble-dredge',
          lines: [
            'A boy? Behind a door? There\'s nothing down there BUT doors. It\'s a city. They buried it with the doors shut.',
            'Knock every lamp post you pass. They light. Don\'t ask me who\'s paying for it. When you see a door, open it.',
            'Most rooms have something in them. Chairs, mostly.',
            'Look for one with a small boy. It\'ll be the one with the noise.',
          ],
        },
        hint: 'Ask Old Dredge, who lets the rope down, about the doors in the City Below',
      },
      { objective: { kind: 'trade', what: 'room@earth', count: 2 }, hint: 'Find 2 buried rooms in the City Below. Look for a door in the rock, on any floor' },
      {
        objective: {
          kind: 'deliver', npc: 'rubble-nan', item: 'good:brandsteel', count: 6,
          lines: [
            'You found him? He wouldn\'t come? He\'s WHAT? He\'s guarding a painting?',
            'Right. Then we prop it till he\'s hungry. He gets hungry at four.',
            'Give me those, they\'ll hold a roof up till teatime.',
            'Quick, now. That\'s a shovel, that is. I know that shovel.',
          ],
        },
        hint: 'Bring Nan Tolley 6 Brandsteel to prop the cellar with',
      },
      { objective: { kind: 'duel', area: 'rubble', foe: MATTOCK }, hint: 'See off Backfiller Sod Mattock at the grate' },
    ],
    complete: [
      'He\'s out! Grey with dust from his hair to his boots, and he came up still singing, the little horror.',
      'He says there\'s a man on the wall with a loaf, and a dog, and they\'re laughing.',
      'I said, who told you that you could go down there.',
      'This was his grandfather\'s. A picker\'s purse. It\'s yours. So is the crate he was sitting on.',
    ],
    reward: { orbs: 8, coins: 110, crate: 'treasure-common', also: ['good:relic:1', 'good:redcopper:4', 'xp:mining:300'] },
  },

  // ── 2. Copper, and a street with its name back ───────────────────────
  {
    id: 'rubble-s-lamp',
    area: 'rubble',
    name: 'Tam\'s Lamp',
    giver: 'rubble-agnes',
    offer: [
      'My Tam lit the lamps on the Street of Lamps. When the city was buried, he went with it.',
      'He walks up the Way at dusk with the rest of them. There used to be a lamp each, so they\'d know where to stop.',
      'I\'ve lit his every night for forty years. He goes straight past it. I don\'t think he can tell that it\'s his.',
      'Would you ask the Sexton what I\'m doing wrong? I\'d go myself, but he\'s very tall, and I get cross.',
    ],
    accept: ['He\'s up at the gate, with the Roll. I\'ll wait on the Way. I\'ve got quite good at it.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'rubble-crouch',
          lines: [
            'Tallis, Tamsin. Lamplighter. Row forty, page nine.',
            'His lamp is the ninth from the gate, west side, by the tomb steps.',
            'There is a plate under it. There was a street on the plate. The Effacers took the street off.',
            'The dead do not remember their faces, you see. They remember their address. Castellan cuts letters. Ask him.',
          ],
        },
        hint: 'Ask Sexton Crouch at the Sepulchre gate about Tam\'s lamp',
      },
      {
        objective: {
          kind: 'talk', npc: 'rubble-hobb',
          lines: [
            'The Street of Lamps! I can cut it. I can\'t SPELL it. My father cut that one, and he did a thing with the P.',
            'The street\'s still down there.',
            'Same corners, same plates, nobody\'s ever chiselled the ones underneath. Go and look at the P.',
            'And bring me redcopper, for the new plate. It wants to hum a bit. He\'ll hear it before he sees it.',
          ],
        },
        hint: 'Ask Hobb Castellan, by the Way, to cut a new plate',
      },
      { objective: { kind: 'trade', what: 'mined:redcopper', count: 10 }, hint: 'Dig 10 Redcopper in the City Below' },
      { objective: { kind: 'trade', what: 'room@earth', count: 2 }, hint: 'Look at the letters over 2 more buried doors. Lamp posts light if you knock them' },
      {
        objective: {
          kind: 'deliver', npc: 'rubble-hobb', item: 'good:redcopper', count: 6,
          lines: [
            'It had a little flame coming out of the top? The P? Oh, Dad.',
            'Forty years I\'ve been telling people that was a chip.',
            'There. The Street of Lamps. Hold it by the edges. Hear it? That\'s the copper. That\'s not me. I\'m not crying.',
            'Don\'t turn round. Very clean apron. That\'s the Effacer. She\'s heard it humming.',
          ],
        },
        hint: 'Bring Hobb Castellan 6 Redcopper for the plate',
      },
      { objective: { kind: 'duel', area: 'rubble', foe: PRUE }, hint: 'Face Effacer Prue Blankstone before she takes the plate' },
      {
        objective: { kind: 'visit', area: 'rubble', at: { x: 1150, y: 330 }, r: 60, label: 'Tam\'s lamp' },
        hint: 'Hang the plate under Tam\'s lamp, by the tomb steps, and light it',
      },
      { objective: { kind: 'duel', area: 'rubble', foe: MORROW }, hint: 'Keep Snuffer Wick Morrow off Tam\'s lamp' },
    ],
    complete: [
      'He stopped. He came up the Way with his head down, and it hummed, and he stopped, and he read it.',
      'And then he looked at me and he said, "You\'ve let the wick get long." Forty years. That\'s my Tam.',
      'I\'ve nothing worth giving but this. It was his. A lamplighter\'s wage for a year. He says to count it.',
    ],
    reward: { orbs: 10, coins: 130, also: ['stone:xp:1', 'good:redcopper:8', 'keep:keg:4', 'marks:10'] },
  },

  // ── 3. The deep streets, and who collects the rent ───────────────────
  {
    id: 'rubble-s-book',
    area: 'rubble',
    name: 'The Rent Book',
    giver: 'rubble-ysolde',
    skill: { id: 'mining', at: 55 },
    offer: [
      'The Regent pulped the Book of the Capital. Every copy. Forty carts, into the vat, down the well.',
      'I had it by heart, nearly. I have the beginning and the end.',
      'The middle is gone, and the middle is where everybody is.',
      'But last week a page came up in Dredge\'s bucket. A real page.',
      'My page. And on the back of it somebody had written: "Overdue".',
      'Somebody down there is using my book for scrap paper. Will you find out who, and take it off them?',
    ],
    accept: ['Ask Dredge. It was his bucket. He\'s by the well, pretending that it wasn\'t.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'rubble-dredge',
          lines: [
            'That\'s the Landlord\'s hand. He still collects.',
            'The city\'s been buried forty years, and he\'s never once let anybody off a week.',
            'He writes it all down.',
            'And when they threw the Book down the well, he thought somebody had sent him stationery.',
            'He keeps the good paper at the bottom. Ninth floor. Take a lamp.',
            'Take two. And for pity\'s sake don\'t tell him you\'re visiting.',
          ],
        },
        hint: 'Ask Old Dredge by the well whose handwriting that is',
      },
      { objective: { kind: 'trade', what: 'guard:rubble:9', count: 1 }, hint: 'Beat the Landlord on the 9th floor of the City Below. Beat him on the 6th first, and the deep floors open' },
      { objective: { kind: 'trade', what: 'room@earth', count: 4 }, hint: 'He nailed the pages up as notices. Take them down in 4 buried rooms. A brass lamp shows where the rooms are' },
      {
        objective: {
          kind: 'deliver', npc: 'rubble-orra', item: 'good:relic', count: 3,
          lines: [
            'Pages? With singing on them? I\'ve never seen a page in my life. What sort of pages. How much.',
            'All right. Eleven. I\'ve been wrapping tesserae in them.',
            'They\'re very good paper. Three relics, and I never met you.',
            'Oh, give over looking like that. Two of them I\'d kept back.',
            'I can\'t read, but I liked how the lines went in and out.',
          ],
        },
        hint: 'Buy the missing pages back from Magpie Orra for 3 Relics',
      },
      {
        objective: {
          kind: 'talk', npc: 'rubble-ysolde',
          lines: [
            'Give it here. Give it here. "And the lamplighter\'s wife, who was cross."',
            '"And the boy who stacked stones." It\'s the middle.',
            'It isn\'t songs at all. It\'s the census.',
            'They wrote a verse for everybody who lived here. Everybody. Even the bad ones.',
            'I\'ll sing it. I\'ll sing it now, and somebody can write it down, and.',
            'Oh, no. That\'s the pulp-cart. He always hears.',
          ],
        },
        hint: 'Bring the pages to Cantor Ysolde by the well',
      },
      { objective: { kind: 'duel', area: 'rubble', foe: REAM }, hint: 'Stop Pulper Gristle Ream at the well' },
    ],
    complete: [
      'I sang it all. Five hundred and twelve people. When I got to Ream\'s own verse he sat down on the cart.',
      'It said he was kind to horses. He said, "I was, you know." He\'s drying the last pages on his own line.',
      'Dredge hauled this up while you were down there. He says it\'s yours.',
      'The Landlord says it\'s his, but the Landlord would.',
    ],
    reward: { orbs: 11, coins: 140, crate: 'treasure-rare', also: ['good:relic:3', 'good:veinheart:1', 'stone:luck:2', 'marks:18'] },
  },

  // ── 4. The Prince who knocks things down ─────────────────────────────
  {
    id: 'rubble-s-capital',
    area: 'rubble',
    name: 'The Old Capital',
    giver: 'rubble-penhallow',
    requires: { courtReady: 'rubble' },
    offer: [
      'All five of his crew in the dust. He\'s in the yard by the crane. He\'s asked for the long chain.',
      'Before you go in you should know something about the boy. The Sexton was there. Ask him what happened.',
      'And then go and stand under the colossus\'s feet. Everyone in the court should, once.',
    ],
    accept: ['The Sexton, then the feet. Then the yard. Mind the ball. He never misses twice.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'rubble-crouch',
          lines: [
            'Wreck? He built a tower of offcuts in the palace yard when he was nine. Higher than the wall. Very fine.',
            'His father had it buried. With the boy watching. He said a king\'s son builds nothing that might outlast him.',
            'Two years later the boy pulled the colossus over himself. Eleven. He stood on its face and cried.',
          ],
        },
        hint: 'Ask Sexton Crouch about the Prince as a boy',
      },
      {
        objective: { kind: 'visit', area: 'rubble', at: { x: FEET.x, y: FEET.y + 50 }, r: 80, label: 'The colossus\'s feet' },
        hint: 'Stand under the colossus\'s feet on the plinth',
      },
      { objective: { kind: 'trade', what: 'guard:rubble:3', count: 1 }, hint: 'The Landlord has the old palace yard. Beat him on the 3rd floor of the City Below, and see what\'s left of the tower' },
      {
        objective: {
          kind: 'talk', npc: 'rubble-penhallow',
          lines: [
            'Standing. It\'s STANDING? They dropped forty feet of spoil on it. A nine-year-old\'s tower. No mortar.',
            'And it\'s holding the roof up. Of course it is.',
            'It\'s the only thing down there with no lintel to fail. I taught him that.',
            'He thinks it\'s gone. He\'s thought so for thirty years.',
            'I couldn\'t get it past the chain. You might, if you hit him first.',
          ],
        },
        hint: 'Tell Foreman Penhallow what is holding up the palace yard',
      },
      { objective: { kind: 'prince', prince: 'wreck' }, hint: 'Face Prince Wreck in the Wrecker\'s Yard' },
    ],
    complete: [
      'He went down on the rope. He was an hour.',
      'When he came up he\'d a bit of slate in his hand, and he wouldn\'t put it down.',
      'He\'s stopped the crane. He asked me whether I still had the palace plans. I said I had. He said good.',
      'Take the foreman\'s purse. The works will be needing a new one now. For building.',
    ],
    reward: { orbs: 10, coins: 160, also: ['good:relic:2', 'good:ironbark:5', 'marks:12'] },
  },
];
