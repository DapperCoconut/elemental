import type { EncounterDef, QuestDef } from '../../../../IslesTypes';
import { BELL_PIT, TRIP } from './area';

/**
 * The Forge Court's four side quests, and what they teach of the quay on the quench pond: iron that came up out of the sea is nobody's slag,
 * and a ship with enough of it bolted on goes where the others cannot.
 *
 * A household seven stone light, a night shift that may not eat on land, a bell that has to learn a song, and a Prince who once made a
 * hinge. Each is somebody doing one small thing the Hook can't weigh.
 */

const PLUMB: EncounterDef = {
  id: 'forge-q-short-weight-duel',
  court: 'forge',
  name: 'Whose Slag',
  foeName: 'Hookwarden Corvin Plumb',
  foeElement: 'metal',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1300, y: 860 },
  look: { body: 0xb8a898, accent: 0x3c4046, hat: 'helmet', traits: ['book', 'tool'], size: 1.2, eye: 0x9aa4ae },
  challenge: [
    'The slag is the Prince\'s. The land is the Prince\'s. And the sea is right NEXT to the land.',
    'A household pays in its own iron or it is short. That is the whole of the Hook. It is a beautiful thing.',
    'Take the porthole off the cradle, stranger. Or I take them off you.',
  ],
  beaten: ['…The beam reads ninety-eight. The beam is honest. I will have to think about the beam.'],
  coins: 95,
};
const RIME: EncounterDef = {
  id: 'forge-q-night-shift-duel',
  court: 'forge',
  name: 'The Cold End',
  foeName: 'Quench-Reeve Edda Rime',
  foeElement: 'ice',
  difficulty: 4,
  hpMult: 0.9,
  gimmick: '',
  at: { x: 262, y: 1400 },
  look: { body: 0xd0dce4, accent: 0x6a8ea0, hat: 'hood', traits: ['rod', 'satchel'], size: 1.05, eye: 0xc8e8ff },
  challenge: [
    'The quench pond is the Prince\'s temper. Nobody cooks on it. Nobody breathes on it. Cold water, hard steel.',
    'You put a STOVE on it, and now the Prince\'s blades come out soft. Soft blades. Do you know what that costs?',
    'I keep the cold end. I\'ll keep you there too.',
  ],
  beaten: ['…The water was cold anyway. It\'s always cold. I keep it cold. …Is there any cod left?'],
  coins: 95,
};
const HUSH: EncounterDef = {
  id: 'forge-q-song-in-the-bell-duel',
  court: 'forge',
  name: 'Not a Note',
  foeName: 'Knell-Warden Sabra Hush',
  foeElement: 'silence',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'forge-crucible',
  at: { x: BELL_PIT.x + 40, y: BELL_PIT.y + 150 },
  look: { body: 0xd8d0c8, accent: 0x2a2a2e, hat: 'veil', traits: ['book', 'lantern'], size: 1.1, eye: 0xb0b0c0 },
  challenge: [
    'Music plates. From under the sea. I heard you row. I hear everything. I am the Knell-Warden.',
    'A bell rings one note: the name of the one going down. That is all a bell is for.',
    'Hand me the plates. I will melt them into the pour myself, and nobody will hear a thing.',
  ],
  beaten: ['…Go. Go and tune it. I will not hear it. I have decided not to hear it. It is my whole job.'],
  coins: 95,
};

export const FORGE_QUESTS: QuestDef[] = [
  // ── 1. The first wreck ───────────────────────────────────────────────
  {
    id: 'forge-s-weight',
    area: 'forge',
    name: 'Short Weight',
    giver: 'forge-ada',
    offer: [
      'Our pig\'s seven stone light. The furnace ate a charge. Ma says it happens. Ma says it like a prayer.',
      'You can\'t use slag-iron. That\'s the Prince\'s. You can\'t use nails. They count the nails. I asked.',
      'But Nan Haskell says there\'s iron that isn\'t ANYBODY\'S. She wouldn\'t say where. She just pointed at the water.',
    ],
    accept: ['She\'s down by the wharf. She\'ll tell you if you ask. She tells everyone if they ask. Nobody asks.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'forge-nan',
          lines: [
            'Ships, love. What do you think ships are held together with?',
            'And what do you think is lying on the bottom out there?',
            'Forty years of ore barges went down off this isle. The Prince wrote every one of them off. In ink. I saw him.',
            'If he\'s written it off, it isn\'t his. Take a boat out from the quay. There\'s a winch. Mind your fingers.',
          ],
        },
        hint: 'Ask Nan Haskell, by the quench pond, whose iron is nobody\'s',
      },
      { objective: { kind: 'trade', what: 'wreck', count: 1 }, hint: 'Cast off from the quay and winch up one wreck. The small ones float in the near sea' },
      {
        objective: {
          kind: 'deliver', npc: 'forge-prudence', item: 'good:scrapiron', count: 8,
          lines: [
            'Ferrous household. On the cradle, please. Ninety-one stone, four.',
            'And the… is that a porthole? Ninety-eight. Full.',
            'Full. I shall write it in black. I have not written a black line since the spring.',
            'Oh. Oh no. The Hookwarden has seen the porthole. He is coming down off the gantry. He is coming down QUICKLY.',
          ],
        },
        hint: 'Put 8 Ship\'s Iron on the Tithe Hook, with Prudence Tare',
      },
      { objective: { kind: 'duel', area: 'forge', foe: PLUMB }, hint: 'Face Hookwarden Corvin Plumb under the Tithe Hook' },
      { objective: { kind: 'trade', what: 'cargo', count: 1 }, hint: 'Ma has hinges to sell across the sea while nobody is looking. Take one cargo from the quay and land it' },
    ],
    complete: [
      'Black ink! Prudence wrote us in BLACK.',
      'Ma went and read it three times, and the third time she read it out loud.',
      'And somebody over the sea BOUGHT the hinges! They don\'t even have a Hook! They just have doors!',
      'She sent you this. It was for bricks, for when they bricked our door. We won\'t need bricks.',
    ],
    reward: { orbs: 8, coins: 90, also: ['part:scrap:6', 'keep:patch:3', 'xp:seafaring:300'] },
  },

  // ── 2. Plate, and a current ──────────────────────────────────────────
  {
    id: 'forge-s-night',
    area: 'forge',
    name: 'The Night Shift',
    giver: 'forge-nan',
    offer: [
      'The furnace crews work the night through on an empty belly.',
      'Eat in the court before the Hook, and you\'re short.',
      'IN THE COURT. I had Prudence read me the rule out. It doesn\'t say a thing about eating in a boat.',
      'You\'ve a boat. I\'ve a stove. Fenwick\'s lot could eat off the coast, and come home having never had a crumb.',
    ],
    accept: ['Go and tell Fenwick at Number Three. You\'ll have to shout. You\'ll have to shout it secretly.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'forge-fenwick',
          lines: [
            'A BOAT? WITH A STOVE? THAT\'S A GOOD SECRET! I WON\'T TELL A SOUL! LADS! THERE\'S A BOAT WITH A STOVE!',
            'NOW, THAT\'S THE HOTTEST STOVE IN TOWN! NAN MADE IT OUT OF A FURNACE! IT\'LL GO STRAIGHT THROUGH A WOOD DECK!',
            'YOU WANT PLATE UNDER IT! IRON! THERE\'S A YARD DOES IT, DOWN ON THE QUAY! AND COD! WE LIKE COD!',
          ],
        },
        hint: 'Tell Fenwick Bellows, at the third furnace, about the boat',
      },
      { objective: { kind: 'trade', what: 'craft:scrap', count: 1 }, hint: 'Make a batch of Scrap Metal blocks at any workbench, to stand the stove on' },
      {
        objective: {
          kind: 'deliver', npc: 'forge-fenwick', item: 'fish-cod', count: 3,
          lines: [
            'COD! LOOK AT THE SIZE OF IT! I\'LL CARRY IT UNDER MY COAT! NOBODY\'LL NOTICE! DOES IT SHOW?',
            'RIGHT! MIDNIGHT! WE\'LL COME DOWN QUIET! WE\'RE VERY QUIET! WE TOOK OUR BOOTS OFF TO PRACTISE!',
          ],
        },
        hint: 'Bring Fenwick 3 Cod. They bite in the harbour at Quarrymouth',
      },
      { objective: { kind: 'trade', what: 'current', count: 1 }, hint: 'Cast off from the quay and sail a current, ring to ring, while the crew has its supper' },
      { objective: { kind: 'duel', area: 'forge', foe: RIME }, hint: 'See off Quench-Reeve Edda Rime, who is waiting on the quay' },
    ],
    complete: [
      'Fed the whole night shift! Three crews!',
      'Fenwick had thirds and swore it was seconds. They heard him in the Hall.',
      'And not one of them ate a crumb in the court. Prudence wrote it down, just like that. "Not a crumb."',
      'Here. A Heal Potion. Silas at the harbour brews them.',
      'Don\'t ask what I traded him for it. It was the other stove.',
    ],
    reward: { orbs: 8, coins: 90, potions: ['heal:b'], also: ['part:scrap:4', 'good:sea3:4', 'marks:8'] },
  },

  // ── 3. The far sea ───────────────────────────────────────────────────
  {
    id: 'forge-s-bell',
    area: 'forge',
    name: 'The Song in the Bell',
    giver: 'forge-osric',
    skill: { id: 'seafaring', at: 50 },
    offer: [
      'The Regent has ordered a great bell. Four ton. To ring over the Sepulchre "so the buried hear no other sound".',
      'He buried the hammer-songs. I cannot unbury them. But a bell\'s lip can be cut to ring any tune at all.',
      'If I had the Long Heat, every note, I would tune his bell to it. He would ring it himself. He would pay me.',
      'Wim at Number One knows the song. Ask him. Quietly.',
    ],
    accept: ['Quietly. The Knell-Warden listens at the pit. She has very good ears. It is her whole job.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'forge-wim',
          lines: [
            'The Long Heat? For the bell? Old Osric. Ha. Ha! I can\'t sing it you here. The hammer\'s listening.',
            'But there were plates. Tin, punched, off the old smithy organ. The holes are the notes. We put them on a ship.',
            'The Marigold. She went north, and the sea froze round her, and that was that. There\'s thirty wrecks out there.',
            'You\'ll want a bow for ice, and plate on your sides. And there\'s things in that sea that eat ships. Good luck.',
          ],
        },
        hint: 'Ask Wim Tapper at the first furnace about the Long Heat',
      },
      { objective: { kind: 'trade', what: 'craft:refined', count: 1 }, hint: 'Make Refined Metal blocks at a workbench (Crafting 40), and plate your ship with them at the quay' },
      { objective: { kind: 'trade', what: 'wreck', count: 3 }, hint: 'Strip 3 wrecks, looking for the Marigold. The Icefield has the most, if you have an Icebreaker Bow' },
      { objective: { kind: 'trade', what: 'gulper', count: 1 }, hint: 'The Marigold had been bitten in half. Burst a Gulper, and see what it swallowed' },
      {
        objective: {
          kind: 'talk', npc: 'forge-linka',
          lines: [
            'So that\'s the song, is it? Full of holes. Osric\'s got a tune, then.',
            'Has he thought what he\'s going to hit it with?',
            'A bell wants a clapper. I\'ve made four crates of collar blanks for this season. My best work. Open rings.',
            'Melt those. I want the thing that hits his bell to be every collar nobody\'s going to wear.',
            'Only Rusk\'s got them. He\'s holding them for the Hall, in the scrapyard, on that magnet. Go and pull.',
          ],
        },
        hint: 'Take the plates past Linka Shackleby, the chainmaker at the bridge works',
      },
      { objective: { kind: 'defeat', encounter: 'forge-scrap-magnet' }, hint: 'Beat Rusk (Scrap Magnet) in the scrapyard for the collar blanks' },
      { objective: { kind: 'duel', area: 'forge', foe: HUSH }, hint: 'Beat Knell-Warden Sabra Hush at the bell pit before she melts the plates' },
    ],
    complete: [
      'I have cut the lip. Nine verses round the soundbow, and Linka\'s clapper in the middle.',
      'When they strike it, it sings.',
      'Every time he rings it for a burial, the whole Hold will hear the Long Heat. I have invoiced him for it.',
      'Take this. It was for my own bell. I don\'t think I want one now. I think I\'d rather be hummed.',
    ],
    reward: { orbs: 10, coins: 100, also: ['part:refined:10', 'good:sea3:10', 'good:ambergris:2', 'stone:luck:2', 'marks:16'] },
  },

  // ── 4. The Prince who made a hinge ───────────────────────────────────
  {
    id: 'forge-s-hinge',
    area: 'forge',
    name: 'The Last Heat',
    giver: 'forge-hollin',
    requires: { courtReady: 'forge' },
    offer: [
      'All five of his smiths. His Highness has asked for the quench tank filled, and his hammer.',
      'Before you go in: Mrs Clinker taught him, or her father did. Ask her who he was before he was hard.',
      'And stand by the Great Hammer for a while. Everyone in this court has had to learn to stand still by it.',
    ],
    accept: ['Mrs Clinker, then the Great Hammer. When you are ready, I will open the doors myself.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'forge-mags',
          lines: [
            'He was a gentle boy. Ten years old, sent to Ezra to be made hard. He made a hinge. A perfect little hinge.',
            'He swung it back and forth for an hour and laughed. The Regent came to watch the lesson that day.',
            'Ezra was interred for softness. The boy was quenched in that pond. He never made a hinge again.',
          ],
        },
        hint: 'Ask Mags Clinker who the Prince was as a boy',
      },
      {
        objective: { kind: 'visit', area: 'forge', at: { x: TRIP.x - 20, y: TRIP.y + 70 }, r: 80, label: 'The Great Trip-Hammer' },
        hint: 'Stand by the Great Trip-Hammer on Hook Square',
      },
      {
        objective: {
          kind: 'deliver', npc: 'forge-mags', item: 'good:driftwood', count: 4,
          lines: [
            'I\'ve still got it. The hinge. It was in Ezra\'s apron.',
            'I\'ve never known what to do with it. It isn\'t holding anything.',
            'It wants a door, doesn\'t it? Only a small one. Driftwood\'s good.',
            'Driftwood\'s been let go of, and it came back anyway.',
            'There. A door about as big as your hand. It doesn\'t go anywhere. Listen to it, though. Not a squeak.',
          ],
        },
        hint: 'Bring Mags 4 Driftwood. It floats in the near sea, off the quay',
      },
      { objective: { kind: 'trade', what: 'wreck', count: 1 }, hint: 'A door wants a frame that never saw the Hook. Winch up one more wreck for Mags' },
      { objective: { kind: 'prince', prince: 'anvil' }, hint: 'Face Prince Anvil at the Anvil Hall' },
    ],
    complete: [
      'I put the little door on his anvil. He opened it. He shut it.',
      'I counted four hundred and then I went to make tea.',
      'Then he walked out and put his hand on the Great Hammer\'s cam, and it stopped. Thirty years. It just stopped.',
      'Take the Hall\'s purse. He says he has a lot of doors to open now, and will need very good hinges.',
      'And a Greater Brawler Brew, from the five smiths. They say you hit like a hammer that listens.',
    ],
    reward: { orbs: 9, coins: 145, potions: ['brawler:g'], also: ['part:refined:4', 'part:cannon:1', 'marks:12'] },
  },
];
