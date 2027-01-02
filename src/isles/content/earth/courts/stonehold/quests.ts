import type { EncounterDef, QuestDef } from '../../../../IslesTypes';
import { FALLEN } from './area';

/**
 * The Stonehold Court's four side quests, and what they teach of the Great Halls: the roof comes down, and the props hold.
 *
 * A widow two blocks short, a boy whose stone wants a rim, the street names that turned out to be holding the town up, and a Prince who
 * has not moved in thirty years. Each is somebody refusing to stay put under the stone.
 */

const GROUT: EncounterDef = {
  id: 'stonehold-q-buried-names-duel',
  court: 'stonehold',
  name: 'Lime and Trowel',
  foeName: 'Plasterer Grout Whitlow',
  foeElement: 'chalk',
  difficulty: 3,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 800, y: 870 },
  look: { body: 0xe8e2d4, accent: 0x5b4a6e, hat: 'cap', traits: ['tool', 'apron'], size: 1.15, eye: 0xf0ecdc },
  challenge: [
    'A name is a thing a man remembers. A remembered thing is a thing he wants back. So: plaster.',
    'I have smoothed over eleven hundred names in this court. Every one of them a kindness.',
    'You scratched four of my kindnesses. I have a whole bucket. Let us see how white I can make you.',
  ],
  beaten: ['…The lime\'s cured round them now. Hard as the stone. Fine. Let them read it. I\'m going home.'],
  coins: 70,
};
const LUGG: EncounterDef = {
  id: 'stonehold-q-carps-weight-duel',
  court: 'stonehold',
  name: 'Weighed and Found Wanting',
  foeName: 'Pit-Reeve Ottery Lugg',
  foeElement: 'metal',
  difficulty: 3,
  hpMult: 0.95,
  gimmick: 'stonehold-tithe-scales',
  at: { x: 1560, y: 880 },
  look: { body: 0xb8a088, accent: 0x4a4a52, hat: 'helmet', traits: ['tool', 'beard'], size: 1.3, eye: 0xc9a24a },
  challenge: [
    'Weight is weight, stranger. A stone is a weight. A small boy\'s iron hoop is a weight.',
    'Every pound that leaves that pit is a pound short of somebody\'s Tithe. I hang it on my steelyard.',
    'Let\'s see what you weigh. Onto the scales with you.',
  ],
  beaten: ['…Let the boy have his hoop, then. Write it down as a loss. I\'ll find the weight elsewhere.'],
  coins: 70,
};
const STOOP: EncounterDef = {
  id: 'stonehold-q-walled-in-duel',
  court: 'stonehold',
  name: 'Three Courses and a Cart',
  foeName: 'Mason Corbel Stoop',
  foeElement: 'bind',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 2110, y: 1090 },
  look: { body: 0xa8a8a4, accent: 0x5b4a6e, hat: 'coif', traits: ['tool', 'apron', 'beard'], size: 1.25, eye: 0xd8dade },
  challenge: [
    'I lay a course a day. Neat. Plumb. You could run a level along any wall of mine and the bubble wouldn\'t move.',
    'You\'ve pulled three of my blocks. Three. Do you know how long it takes the mortar to go off?',
    'Never mind. There are plenty of blocks. And I\'ve walled up bigger than you.',
  ],
  beaten: ['…Leave it down, then. A wall nobody wants to stand isn\'t a wall. It\'s a heap. I don\'t build heaps.'],
  coins: 70,
};

export const STONEHOLD_QUESTS: QuestDef[] = [
  // ── 1. The Great Halls for the first time: props, and a vein ─────────
  {
    id: 'stonehold-s-weight',
    area: 'stonehold',
    name: 'Two Blocks Short',
    giver: 'stonehold-agnes',
    offer: [
      'Mum was two blocks short. The frost got into her quarry face and the whole season came out as gravel.',
      'So Stoop the mason is walling up her front door. Three courses so far. I post her bread over the top.',
      'But the board counts weight. It never says what OF.',
      'And brandsteel weighs double. It\'s only down in the Great Halls.',
      'I\'d go, but the roof falls in. Ask Ness Gudgeon, by the old pool.',
      'She props it. She\'ll tell you where not to stand.',
    ],
    accept: ['Ness first, then the Halls. North, against the mesa.', 'Listen to the roof. Everybody who didn\'t is why we listen.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'stonehold-ness',
          lines: [
            'So. The Halls. The roof down there has come down eleven times this year, and it has never once been sorry.',
            'It groans first. When it groans, you get beside a prop and you stay beside it.',
            'Not near it. Beside it. Hug it if you like.',
            'And if a stone\'s got a bright thread running out of it, that\'s a vein.',
            'Follow it along, ore by ore. They pay at the end.',
          ],
        },
        hint: 'Ask Ness Gudgeon, by the flooded quarry, how to stay under a roof',
      },
      { objective: { kind: 'trade', what: 'mined:brandsteel', count: 12 }, hint: 'Dig 12 Brandsteel in the Great Halls. When the roof groans, stand by a prop' },
      { objective: { kind: 'trade', what: 'vein', count: 1 }, hint: 'Follow one vein down there to its end, ore by ore' },
      {
        objective: {
          kind: 'deliver', npc: 'stonehold-plumb', item: 'good:brandsteel', count: 8,
          lines: [
            'Eight pieces. Hm. It says here "stone". Is this stone? It came out of a wall. I\'ve seen stone do that.',
            'Hollin household: paid. In fact it\'s over. In fact the Regent owes HER about a bathtub. I\'ll write that small.',
            'You\'d better get to that door. Stoop\'s got his bucket, and nobody\'s ever told him to stop before.',
          ],
        },
        hint: 'Bring 8 Brandsteel to Tallyman Plumb at the Tithe pit',
      },
      { objective: { kind: 'duel', area: 'stonehold', foe: STOOP }, hint: 'Tell Mason Corbel Stoop, outside the Hollins\' house, that his wall is paid off' },
    ],
    complete: [
      'She came out through the gap on her hands and knees, and she was LAUGHING. Dust in her hair, and laughing.',
      'She says there\'s more weight in that wall now than she ever owed, and she\'d like it back.',
      'She\'s thinking of a bench.',
      'Here. This was for the fine. "Spend it on something round," she says.',
    ],
    reward: { orbs: 7, coins: 70, also: ['keep:keg:4', 'good:brandsteel:6', 'xp:mining:300'] },
  },

  // ── 2. Kegs, under a roof that minds ─────────────────────────────────
  {
    id: 'stonehold-s-round',
    area: 'stonehold',
    name: 'Law of the Road',
    giver: 'stonehold-kit',
    offer: [
      'Our stone jumped the runnel. Our whole season, cut round to roll, and I pushed it too hard.',
      'It went into Roller Cobb\'s yard, and he says it\'s his. Law of the road, he says. What jumps is his.',
      'And it\'s got a flat bit now. From landing.',
      'So even if he gave it back it\'d go round like this. Dunk. Dunk. Dunk.',
      'Would you ask Plumb if it\'s a real law? He knows all of them. Even the fake ones.',
    ],
    accept: ['Plumb\'s at the pit, with the board. Don\'t tell him about the flat bit. He\'ll write it down.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'stonehold-plumb',
          lines: [
            '"What jumps is Cobb\'s." No.',
            'The law says what jumps belongs to whoever can make it roll again. Nobody reads to the end.',
            'So make it roll. A flat stone wants an iron rim, hooped on hot.',
            'That\'s bone-iron. It\'s all the way up the walls of the Halls.',
            'You won\'t get it with a pick before the weighing.',
            'You want a keg. Mind the roof. The roof does not care for kegs.',
          ],
        },
        hint: 'Ask Tallyman Plumb at the Tithe pit about the law of the road',
      },
      { objective: { kind: 'trade', what: 'craft:keg', count: 1 }, hint: 'Make Powder Kegs at a workbench (2 Saltpetre and 2 Clinker)' },
      { objective: { kind: 'trade', what: 'blast3@earth', count: 1 }, hint: 'Break 3 or more ores with one keg, on this isle. They come out double' },
      {
        objective: {
          kind: 'deliver', npc: 'stonehold-bryn', item: 'good:boneiron', count: 8,
          lines: [
            'A rim! Into the coals with it.',
            'This slab\'s had nothing but bread on it for three hundred years. It\'ll be thrilled.',
            'There. Hot, round, and smelling faintly of spelt. Roll it out of here before it cools.',
            'Oh, stone and sorrow. That\'s Lugg, with his steelyard. He\'s heard there\'s iron about that he hasn\'t weighed.',
          ],
        },
        hint: 'Bring 8 Boneiron from the Halls to Bryn Hearth at the Flatbread Stone',
      },
      { objective: { kind: 'duel', area: 'stonehold', foe: LUGG }, hint: 'See off Pit-Reeve Ottery Lugg on the east road' },
      { objective: { kind: 'defeat', encounter: 'stonehold-rolling-stone' }, hint: 'Beat Roller Cobb (Rolling Stone) in his yard by the runnel' },
    ],
    complete: [
      'It ROLLED! Cobb hooped it himself and walked it down to the Scales, talking to it the whole way.',
      'It weighs more now, with the rim. We\'re over! Dad says nobody\'s ever been over. He had to sit down.',
      'The pit gang sent you this, because of Lugg. They won\'t say what it\'s for. I think it\'s for fighting.',
    ],
    reward: { orbs: 8, coins: 80, potions: ['brawler:b'], also: ['stone:yield:1', 'good:geode:1', 'keep:keg:4', 'marks:10'] },
  },

  // ── 3. The deep Halls, and who lives on the ninth floor ──────────────
  {
    id: 'stonehold-s-names',
    area: 'stonehold',
    name: 'What the Roof Remembers',
    giver: 'stonehold-ysolde',
    skill: { id: 'mining', at: 50 },
    offer: [
      'See the lintels this side of the road? Fresh plaster on four of them.',
      'Under it are the house names. I cut those.',
      'Scraping\'s no good. Grout comes round with his bucket and does them again. He\'s quite cheerful about it.',
      'But there were street stones too. One on every corner, big as a door, cut deep.',
      'Forty years ago they all went in one night.',
      'If I had those I\'d have the true letters, and I could cut them so deep he\'d run out of lime.',
      'Ask Abner where they went.',
    ],
    accept: ['Abner Menhenick, south of the road. Speak up. Not because he\'s deaf. Because he likes it.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'stonehold-abner',
          lines: [
            'The street stones! Down the Great Halls, the lot.',
            'The roof was coming in, and the Regent wanted it held up cheap.',
            'So Kingsway went under as a lintel. And it stayed a lintel for thirty years, and then one day it stood up.',
            'That\'s what the pit gang call him. Lintel. He\'s on every third floor. He\'s made of whatever\'s down there.',
            'The higher floors, he\'s only rubble. Go to the ninth. He wears the good letters down there.',
          ],
        },
        hint: 'Ask Abner Menhenick where the old street stones went',
      },
      { objective: { kind: 'trade', what: 'guard:stonehold:9', count: 1 }, hint: 'Beat Lintel on the 9th floor of the Great Halls. Beat him on the 6th first, and the deep floors open' },
      {
        objective: {
          kind: 'talk', npc: 'stonehold-abner',
          lines: [
            'You read him? Before he hit you, or after? Go on. Say them.',
            '"Kingsway." Yes. "Lantern Row." Yes. "Heron Steps."',
            'Oh, I see. I see what they did. That\'s not a pit full of stolen names. That\'s what the town is STANDING on.',
            'Take one of them out and Stonehold\'s in the cellar. Leave him be.',
            'Put the stones back in your head, and let Ysolde do the rest.',
            'She\'ll want black for the letters. Ground clinker. Lime won\'t take on it. Don\'t tell Grout that. Actually, do.',
          ],
        },
        hint: 'Tell Abner what was written on Lintel',
      },
      {
        objective: {
          kind: 'deliver', npc: 'stonehold-ysolde', item: 'good:clinker', count: 10,
          lines: [
            'Underneath us. All this time, he was plastering my lintels, and the big ones were holding up his feet.',
            'Ten of clinker. That\'s the whole road, two coats. Say them to me slowly. I\'ll cut while you talk.',
            'That\'s a bucket, out there. Keep him off me for as long as it takes to do a K.',
          ],
        },
        hint: 'Bring Ysolde Carver 10 Clinker to black the letters with',
      },
      { objective: { kind: 'duel', area: 'stonehold', foe: GROUT }, hint: 'Stop Plasterer Grout Whitlow before he smooths the names over again' },
    ],
    complete: [
      'He put a whole bucket on "Kingsway" and it slid off and landed on his boots. He stood there and READ it.',
      'Then he asked me which street he was born in. I had to look it up.',
      'It was Heron Steps. He\'s plastered it nine times.',
      'Take this. It came up the shaft in somebody\'s cart, still beating.',
      'I don\'t want it on my bench. It knows when I\'m late.',
    ],
    reward: { orbs: 10, coins: 95, crate: 'item-rare', also: ['good:veinheart:1', 'stone:luck:2', 'good:duskgold:4', 'marks:16'] },
  },

  // ── 4. The Prince who doesn't ────────────────────────────────────────
  {
    id: 'stonehold-s-unmoved',
    area: 'stonehold',
    name: 'The Unmoved',
    giver: 'stonehold-shale',
    requires: { courtReady: 'stonehold' },
    offer: [
      'All five of them. He watched from the gate. He didn\'t move, of course. But his fingers did.',
      'Before you go up, see the stone they pulled down by the avenue. The one with the Old King\'s mark.',
      'Then ask Abner who raised it. And then come and knock. Somebody should knock on that gate.',
    ],
    accept: ['The fallen stone, then Abner. I\'ll sit here and wait. I\'m better at waiting than he is. I taught him.'],
    stages: [
      {
        objective: { kind: 'visit', area: 'stonehold', at: { x: FALLEN.x, y: FALLEN.y + 46 }, r: 80, label: 'The fallen stone' },
        hint: 'Stand by the Old King\'s fallen stone beside the menhir avenue',
      },
      {
        objective: {
          kind: 'talk', npc: 'stonehold-abner',
          lines: [
            'That stone? The Old King raised it with us. He was on the rope himself, front of the line, laughing.',
            'He said a stone stands best when it\'s been moved to where it\'s wanted.',
            'The Regent pulled it down the year he sealed the tomb.',
            'Young Bould was there. He was four. He watched it fall, and he went and sat on his father\'s gate.',
            'We brought it up that road on rollers, you know. Steel ones.',
            'Bryn\'s grandmother shod them. Bryn could do it again, if anyone asked.',
          ],
        },
        hint: 'Ask Abner Menhenick who raised the fallen stone',
      },
      {
        objective: {
          kind: 'deliver', npc: 'stonehold-bryn', item: 'good:brandsteel', count: 6,
          lines: [
            'Rollers? For THAT stone? Nobody\'s asked for rollers since my gran. She kept the pattern under the flour.',
            'Six. Done. I\'ve had the pit gang slide them under it while he was looking at the sky.',
            'He\'s always looking at the sky.',
            'So it\'s ready. All it wants is somebody to push.',
            'Have a word with the Tumble boy. He\'s the best pusher we\'ve got.',
          ],
        },
        hint: 'Bring Bryn Hearth 6 Brandsteel from the Great Halls, for rollers',
      },
      {
        objective: {
          kind: 'talk', npc: 'stonehold-kit',
          lines: [
            'How do you start a big one? You don\'t push it. Everyone pushes it.',
            'You lean on it, and you wait, and it has a think.',
            'And then it goes a bit. And THEN you push. Dad says it works on goats as well.',
            'Is it for the Prince? Does he know how? I could show him. I wouldn\'t tell anyone he didn\'t know.',
          ],
        },
        hint: 'Ask Kit Tumble, on the rolling road, how you start a big stone moving',
      },
      { objective: { kind: 'prince', prince: 'bould' }, hint: 'Face Prince Bould at his boulder keep' },
    ],
    complete: [
      'He came down off the gate. He walked right past me to the avenue and put his hands on the fallen stone.',
      'Then he leaned. And he waited. And it went. He laughed like he was four. I heard it from here.',
      'Take the keep\'s purse. He says it\'s to pay for raising the stone again. Somebody else can sit on the gate.',
    ],
    reward: { orbs: 9, coins: 130, also: ['good:geode:2', 'good:ironbark:4', 'marks:12'] },
  },
];
