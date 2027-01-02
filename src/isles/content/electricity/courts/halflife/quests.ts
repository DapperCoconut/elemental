import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * The Halflife Court's quests. Everything here is always running out, and the one place where things come out more than they went in is the
 * garden under the pond: a roof buried under thistles, a green boy who needs the light taken out of him, a counter that clicks at a vegetable,
 * and a prince who has never held anything that stayed.
 */

export const Q_ROOF = 'halflife-s-lead-roof';
export const Q_GREY = 'halflife-s-grey-boy';
export const Q_TICKET = 'halflife-s-hot-ticket';
export const Q_DOME = 'halflife-s-something-that-stays';

// ── Who stands in the way ──────────────────────────────────────────────

const HARROW: EncounterDef = {
  id: 'halflife-q-lead-roof-duel',
  court: 'halflife',
  name: 'Recalled',
  foeName: 'Leadwarden Ingot Harrow',
  foeElement: 'metal',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 500, y: 1230 },
  look: { body: 0xb8b0a4, accent: 0x3a4048, hat: 'helmet', traits: ['tool', 'beard'], size: 1.25, eye: 0x8a93a0 },
  challenge: [
    'Four sheets short on the cart and four sheets on a widow\'s step. I can count, stranger.',
    'Lead is His Highness\'s. Lent, not given. Lent things come back. That\'s the meaning of lent.',
    'Put them down, or I\'ll recall you along with them.',
  ],
  beaten: ['…Four sheets. Lost off the cart. It happens. I\'ll write "weather". Get her roof on before I change my mind.'],
  coins: 105,
};

const HALE: EncounterDef = {
  id: 'halflife-q-gar-broth-duel',
  court: 'halflife',
  name: 'Spent Fuel',
  foeName: 'Coolant-Keeper Brisk Hale',
  foeElement: 'ice',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1900, y: 990 },
  look: { body: 0xc8d8e0, accent: 0x1f8a7a, hat: 'diving', traits: ['tool', 'satchel'], size: 1.1, eye: 0x6ff0d0 },
  challenge: [
    'Every drop in that pond is the dome\'s coolant. You have been watering a vegetable with it. That makes it fuel.',
    'Spent fuel belongs to His Highness. Hung over a sick child\'s bed is not a place His Highness keeps fuel.',
    'Give me the gourd. It\'s cold work, keeping things cold. I\'m very good at it.',
  ],
  beaten: ['…It\'s only a gourd. The core doesn\'t miss it. Don\'t tell Moss I said that.'],
  coins: 105,
};

const VARLEY: EncounterDef = {
  id: 'halflife-q-wind-back-duel',
  court: 'halflife',
  name: 'Borrowed Time',
  foeName: 'Clock-Clerk Tocsin Varley',
  foeElement: 'sand',
  difficulty: 5,
  hpMult: 0.9,
  gimmick: 'halflife-half-life',
  at: { x: 1150, y: 1040 },
  look: { body: 0xd8c8b0, accent: 0xffb02a, hat: 'tophat', traits: ['glasses', 'book', 'cane'], size: 1, eye: 0xffe08a },
  challenge: [
    'Every clock in this court stopped on the same tick. There is SAP in them. Sap, stranger.',
    'Time is the Prince\'s. You have glued it. I don\'t believe there\'s even a form for that.',
    'Step into the yard. I\'ll show you how fast things run out.',
  ],
  beaten: ['…Let them stand, then. Do you know, it\'s rather quiet. I don\'t think I\'ve ever heard quiet.'],
  coins: 105,
};

export const HALFLIFE_QUESTS: QuestDef[] = [
  // ── 1. The roof under the thistles ───────────────────────────────────
  {
    id: Q_ROOF, area: 'halflife', name: 'The Lead Off the Roof', giver: 'halflife-pewter',
    offer: [
      'When the recall came they stripped my roof to the rafters. Sheet by sheet, onto the Leadwarden\'s cart.',
      'But they\'re careless, and the neighbours are not. Four sheets went missing off the back of it.',
      'They buried them in the Strange Beds, where no inspector will put a spade. Only I can\'t dig. Look at my hands.',
    ],
    accept: [
      'Tobern keeps the beds, down by the pond. Say Marrow sent you. Say it quietly.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'halflife-tobern', lines: [
            'Marrow\'s roof? Never heard of it. Beds two and five. You\'ll want an excuse to be digging there.',
            'So plant thistles. Glowthistle. It drinks the glow out of the ground. It\'s half the reason I\'ve still got ears.',
            'Things come up strange here, mind. Three times as often as in any other garden. Double, mostly. Don\'t name them.',
            'Three hours and they\'re ripe. Fenn buys every leaf. And if your spade goes clang, you didn\'t hear it.',
          ],
        },
        hint: 'Speak to Tobern Scrill at the garden south of the cooling pond',
      },
      { objective: { kind: 'trade', what: 'harvest:glowthistle', count: 2 }, hint: 'Grow and harvest 2 Glowthistles (seeds at the stall in the Strange Beds, ripe in 3 hours)' },
      {
        objective: {
          kind: 'deliver', npc: 'halflife-fenn', item: 'good:leaf3', count: 4, lines: [
            'Thistle leaf! Bandage it on and it sucks the glow straight out. Marrow\'s first. She\'ll say she\'s fine. She isn\'t.',
            'There. And what\'s this under the leaves? It\'s very flat, for a vegetable. It\'s very heavy, for a vegetable.',
            'Take it round to Gauss, then. Put a leaf on top. She\'ll pretend harder if you help her.',
          ],
        },
        hint: 'Bring 4 Stormleaf from the harvest to Nurse Ottilie Fenn at the Glow Ward',
      },
      {
        objective: {
          kind: 'talk', npc: 'halflife-gauss', lines: [
            'Pewter, Number Six. Four sheets of Crown lead, returned. Hm. Returned is a generous word. There\'s a worm on it.',
            'I can write her back in good standing. The book only asks if there\'s lead on the roof. It doesn\'t ask about worms.',
            'Oh. Oh no. That\'s the Leadwarden coming down the row. He counts his sheets. He counts them every night.',
          ],
        },
        hint: 'Show the four sheets to Clerk Dimity Gauss at the Tally House',
      },
      { objective: { kind: 'duel', area: 'halflife', foe: HARROW }, hint: 'See off Leadwarden Ingot Harrow on Leadrow' },
    ],
    complete: [
      'The roof\'s on. Galena\'s boy nailed it for nothing and wouldn\'t look me in the eye. Bless him.',
      'There\'s a thistle growing out of the gutter already. I\'ve decided to like it. Here. Edwin\'s rainy-day jar.',
    ],
    reward: { orbs: 8, coins: 120, also: ['seed:glowthistle:2', 'seed:kettlegourd:3'] },
  },

  // ── 2. A lamp that works backwards ───────────────────────────────────
  {
    id: Q_GREY, area: 'halflife', name: 'Grey Is Good', giver: 'halflife-tobern', requires: { questDone: Q_ROOF },
    offer: [
      'The little Hodd boy\'s in the Ward, green to the eyebrows. You can read by him. His sister does.',
      'Thistle leaf won\'t shift that much. But I saw a thing grow here once. A gourd with a light in it.',
      'Hang it over a bed and it doesn\'t give light, it takes it. Nobody planted it. Two neighbours had got friendly.',
    ],
    accept: [
      'Ask Fenn what it was. She wrote it down. She writes everything down, it\'s how she sleeps.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'halflife-fenn', lines: [
            'The Glowgourd! Bed four, nine years ago. Here: "Thistle on the left, Kettle Gourd on the right. Cause: unknown."',
            'It\'s not that unknown, is it. You put the two side by side and leave them alone together. Like a dance.',
            'It doesn\'t always take. Plant more than one pair. And fill the rest, would you? He needs the leaf meanwhile.',
          ],
        },
        hint: 'Ask Nurse Ottilie Fenn what grew over bed four',
      },
      { objective: { kind: 'trade', what: 'harvest@electricity', count: 6 }, hint: 'Harvest 6 plants on Voltreach. Plant Glowthistles and Kettle Gourds in beds beside each other' },
      { objective: { kind: 'trade', what: 'cross@electricity', count: 1 }, hint: 'Get a cross on Voltreach: a ripe Glowthistle next to a ripe Kettle Gourd can make a Glowgourd' },
      {
        objective: {
          kind: 'deliver', npc: 'halflife-fenn', item: 'good:leaf3', count: 8, lines: [
            'Hang it there. Higher. Now the leaves, both arms. Now everybody be quiet and look at the boy, not the gourd.',
            '…It\'s getting brighter. The gourd is. And he\'s going… he\'s going GREY. Oh, look at him. Like a dishcloth. Lovely.',
            'Who\'s that on the pond lane? Diving hat. That\'s the Coolant-Keeper, and he\'s following your watering can\'s drips.',
          ],
        },
        hint: 'Hang the gourd and bring 8 Stormleaf to Nurse Fenn',
      },
      { objective: { kind: 'duel', area: 'halflife', foe: HALE }, hint: 'Beat Coolant-Keeper Brisk Hale on the pond lane' },
    ],
    complete: [
      'He\'s grey all over and asking for bread. Grey and hungry! That\'s a well child, that is.',
      'His sister\'s cross. She\'d got to the good bit of her book. Here, this was at the bottom of the pond. It hums.',
    ],
    reward: { orbs: 9, coins: 130, crate: 'treasure-common', also: ['seed:atomroot:1', 'keep:feed:4'] },
  },

  // ── 3. Evidence of a vegetable ───────────────────────────────────────
  {
    id: Q_TICKET, area: 'halflife', name: 'The Hot Ticket', giver: 'halflife-linnet', skill: { id: 'gardening', at: 50 },
    offer: [
      'Counter Click says Da reads hot. Every shift. Hot\'s short. Short twice is switched off. Once more, earthed.',
      'But he only clicks at people who\'ve complained. I\'ve kept a list. I want to make him do it in front of everybody.',
      'If his counter says a VEGETABLE is a miner, then it\'s not the miner that\'s wrong. Is it?',
    ],
    accept: [
      'Gauss knows the rules for evidence. It\'s got to be big. She said people don\'t look at small evidence.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'halflife-gauss', lines: [
            'A vegetable as a witness. There is no rule against it. I have looked. I looked twice, because I was enjoying it.',
            'It must be the size of a man, or he\'ll say his needle slipped. Two of a kind, side by side, and hope they join.',
            'And bring an Atomroot too. It\'s in two places until you pick it. If Click reads ONE figure off that, he\'s lying.',
          ],
        },
        hint: 'Ask Clerk Dimity Gauss at the Tally House what would count as evidence',
      },
      { objective: { kind: 'trade', what: 'harvest:atomroot', count: 1 }, hint: 'Grow and harvest 1 Atomroot (seeds at the Strange Beds, ripe in 7 hours)' },
      { objective: { kind: 'trade', what: 'giant@electricity', count: 1 }, hint: 'Harvest a giant on Voltreach: the same plant in beds side by side may join' },
      {
        objective: {
          kind: 'deliver', npc: 'halflife-gauss', item: 'good:giantsap', count: 1, lines: [
            'Sap from the witness. Sealed, dated, sticky. Exhibit A. Exhibit B is in two places, so I have given it two labels.',
            'Now he reads them. In front of the whole shift. If it says HOT, every ticket he ever wrote comes off my board.',
            'Go and fetch him. Bring his counter. I\'d bring him too, but it\'s the counter I\'d trust to come quietly.',
          ],
        },
        hint: 'Bring 1 Giant Sap to Clerk Dimity Gauss as evidence',
      },
      { objective: { kind: 'defeat', encounter: 'halflife-geiger' }, hint: 'Counter Click (Geiger) is at the pit rim, and will not take it quietly' },
    ],
    complete: [
      'It said HOT! He pointed it at a THISTLE and it said hot, miner, second offence! Everybody heard!',
      'Gauss wiped the whole board. Da came home. He carried me on his shoulders and I\'m too OLD for that.',
      'He says this is for you. It\'s his pit-money. And I want the thistle to have a medal.',
    ],
    reward: { orbs: 11, coins: 150, also: ['good:compost:6', 'seed:bloodbulb:1', 'marks:5'] },
  },

  // ── 4. Something that stays ──────────────────────────────────────────
  {
    id: Q_DOME, area: 'halflife', name: 'Something That Stays', giver: 'halflife-moss',
    requires: { courtReady: 'halflife' }, skill: { id: 'gardening', at: 54 },
    offer: [
      'All five. His Highness has put on a second pair of gloves, which means he is going to fight you.',
      'Before you go in, you should know what he is. Ask Ottilie Fenn. She was there.',
      'And do not bring him flowers. People do. They drop their petals as he looks at them. He keeps the petals.',
    ],
    accept: ['Fenn first. Then the door. I will open it. Nobody else ever has.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'halflife-fenn', lines: [
            'He was six. The Empress came down from the Coil with a lead chain and a harness. Small. Made to measure.',
            'They lowered him into the core to be charged. For the Endless Current. Ten minutes. He came up glowing.',
            'He reached for his mother and she stepped back. He has never held a thing since that didn\'t wilt.',
            'There\'s one plant that wouldn\'t. The Bloodbulb. It lives on fights, not on light. Nothing he is could hurt it.',
          ],
        },
        hint: 'Ask Nurse Ottilie Fenn about the Prince as a boy',
      },
      { objective: { kind: 'trade', what: 'harvest:bloodbulb', count: 1 }, hint: 'Grow a Bloodbulb in a garden and win 10 fights while it is in the ground' },
      {
        objective: {
          kind: 'deliver', npc: 'halflife-mabel', item: 'good:giantsap', count: 2, lines: [
            'For the clocks? All of them? Oh, you wicked thing. In the escapement, here. One drop and she\'ll stand for a day.',
            'He can hear them from the dome, you know. All of them, running down. He\'s never had an hour that wasn\'t leaving.',
            'Listen. …Listen! That\'s the whole court not ticking. And that\'s Varley, not taking it well.',
          ],
        },
        hint: 'Bring 2 Giant Sap to Mabel Halloway, to stop every clock in the court for a day',
      },
      { objective: { kind: 'duel', area: 'halflife', foe: VARLEY }, hint: 'Face Clock-Clerk Tocsin Varley south of the Decay Square' },
      { objective: { kind: 'prince', prince: 'isotope' }, hint: 'Face Prince Isotope at the Reactor Dome' },
    ],
    complete: [
      'He is on the forecourt with his gloves off and the Bloodbulb in his lap. It bit him. He was delighted.',
      'He asked how long it would last. I said, as long as somebody fights near it. He has me shadow-boxing.',
      'He said to give you half the dome\'s purse. Then he said no, all of it. It was the first whole thing he ever gave.',
    ],
    reward: { orbs: 14, coins: 220, crate: 'treasure-rare', also: ['seed:bloodbulb:2', 'stone:yield:2', 'marks:6'] },
  },
];
