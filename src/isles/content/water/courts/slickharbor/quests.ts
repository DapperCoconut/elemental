import type { QuestDef } from '../../../../IslesTypes';
import { ENC_GUSHER } from './encounters';
import { PIERS, SEA_Y } from './areaArt';
import {
  NPC_BESSA, NPC_FENWICK, NPC_ILSE, NPC_NELL, NPC_OSSIE, NPC_PENNOCK, NPC_PRUETT, NPC_TIBBY,
  Q_LAMPS, Q_PUMPS, Q_RAINBOW, Q_TIDEMARK,
} from './npcs';

/**
 * Four quests from Slickharbor, which turn out to be one: what is under the town. The Slick mine runs beneath the quay, the
 * Row and the wells. Its first floors light the Black Row, its drowned floors prove the Prince waters his own crude, a wall
 * of it is the back of somebody's cellar, and from the bottom of it you can hear where the pumps are bolted down.
 */

const AREA = 'slickharbor';

export const SLICKHARBOR_QUESTS: QuestDef[] = [
  // ── 1. Lights on the Black Row: how to mine ──────────────────────────
  {
    id: Q_LAMPS, area: AREA, name: 'Lights on the Black Row', giver: NPC_PENNOCK,
    offer: [
      'Every night I twist wicks for the Queen\'s lamps and walk home past them to a dark house.',
      'The oil\'s all counted. Every drop. But there\'s a stone down the old Slick that sweats it, if you squeeze.',
      'Oilstone. Nobody counts stone, dearie. Nobody\'s been down there to count it. It\'s wet, and things live in it.',
    ],
    accept: [
      'The hill by the west road, with the pump outside. Hit a rock till it breaks. I believe that\'s all it is.',
      'Come back up by the lift before you\'re too full of holes. You keep what you\'re carrying, if you walk out.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'mined:oilstone', count: 8 }, hint: 'Go down the Slick, the mine in the north-west, and mine 8 Oilstone' },
      {
        objective: {
          kind: 'deliver', npc: NPC_PENNOCK, item: 'good:oilstone', count: 6,
          lines: [
            'Look at the colour on that. And all I do is lean on it? Pour, wick, light. There.',
            'Four windows\' worth. But these old lamps have rusted through. I want something that won\'t rust to hang them on.',
            'Brasslode. It comes out of the wall half a pipe already. Bend one end and it\'s a bracket.',
          ],
        },
        hint: 'Bring 6 Oilstone to Ma Pennock at the wick-house',
      },
      {
        objective: {
          kind: 'deliver', npc: NPC_PENNOCK, item: 'good:brasslode', count: 4,
          lines: [
            'One, two, three, four. Listen to them all coming out to look. That\'s Nell. She never comes out.',
            'Little Joss Gallon just asked me what it was. He\'s three. He\'s never seen his own front door.',
            'Oh no. That bell. That\'s Dimmock, the lamp-warden, with his snuffer pole. He\'s seen.',
          ],
        },
        hint: 'Mine 4 Brasslode in the Slick and bring it to Ma Pennock',
      },
      { objective: { kind: 'trade', what: 'craft:heal', count: 1 }, hint: 'Make a Heal Potion at the workbench behind the Bilge & Biscuit (4 Brasslode or Oilstone will do)' },
      {
        objective: { kind: 'duel', area: AREA, foe: {
          id: 'slickharbor-black-row-lamps-duel',
          court: AREA,
          name: 'Lights Out',
          foeName: 'Lamp-Warden Dimmock',
          foeElement: 'silence',
          difficulty: 2,
          gimmick: '',
          at: { x: 160, y: 1268 },
          look: { body: 0xa89a8a, accent: 0x1a1a1e, hat: 'tophat', traits: ['cane', 'lantern'], size: 1.1, eye: 0xd8d8d8 },
          challenge: [
            'Unlicensed flame on the Black Row. Four counts. The Crown\'s light is for the Crown\'s road.',
            'Stand aside. I snuff lamps. I can snuff you just as quietly.',
          ],
          beaten: ['...Let them burn, then. The dark never needed me as much as I thought.'],
          coins: 50,
        } },
        hint: 'Stop Lamp-Warden Dimmock snuffing the Black Row\'s lamps, by the shanties',
      },
    ],
    complete: [
      'Dimmock walked off with his snuffer over his shoulder like a fishing pole. Didn\'t look back.',
      'Four windows, lit. Children reading by them. Well. Holding books up to them. It\'s a start.',
    ],
    reward: { orbs: 4, coins: 45, also: ['good:oilstone:6', 'xp:mining:120'] },
  },

  // ── 2. The Rainbow Proof: the drowned floors, and the first guardian ─
  {
    id: Q_RAINBOW, area: AREA, name: 'The Rainbow Proof', giver: NPC_ILSE,
    skill: { id: 'mining', at: 5 },
    offer: [
      'Every household fined for short weight has been fined by my readings. My readings are honest.',
      'But the Prince\'s own wells read thinner and thinner. As if his crude is being cut with sea.',
      'There is a stone that proves it. Pearlstone only grows where the sea gets in. Clean wells never have any.',
      'The Slick runs under his wells. If you find Pearlstone down there, then he has been watering it for years.',
    ],
    accept: ['Pruett at the Barrel Tithe has the map of the wells. Pruett will say there is no map. Wait a moment.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: NPC_PRUETT,
          lines: [
            'There is no map. ...It\'s in this drawer. It\'s always been in this drawer. I dust it.',
            'His wells come down right over the third floor. That\'s where the big one lives. The men call it the Bung.',
            'They say it\'s stopping a hole. They say if it ever moved, we\'d find out what was behind it. Oh dear.',
          ],
        },
        hint: 'Ask Pruett Ledgersby at the Barrel Tithe where the Prince\'s wells come down',
      },
      { objective: { kind: 'trade', what: 'mined:pearlstone', count: 3 }, hint: 'Mine 3 Pearlstone in the Slick. It is pale and round, and there is more of it lower down' },
      { objective: { kind: 'trade', what: 'guard:slickharbor:3', count: 1 }, hint: 'Beat the Bung, which guards the third floor of the Slick' },
      {
        objective: {
          kind: 'deliver', npc: NPC_ILSE, item: 'good:pearlstone', count: 3,
          lines: [
            'Three. And look at the size of them. That is ten years of sea. Ten years of fines.',
            'It proves he waters it. It does not prove he knows. Riggerman Pitch keeps the well logs on his belt.',
            'And that is Bargemaster Tolle on the oil jetty. He has heard the word "pearl". He can hear it through a hull.',
          ],
        },
        hint: 'Bring 3 Pearlstone to Ilse Sounding, the assayer',
      },
      {
        objective: { kind: 'duel', area: AREA, foe: {
          id: 'slickharbor-catfish-chowder-duel',
          court: AREA,
          name: 'One in Three',
          foeName: 'Bargemaster Tolle',
          foeElement: 'water',
          difficulty: 3,
          gimmick: '',
          at: { x: PIERS[1].x + PIERS[1].w / 2, y: SEA_Y + 140 },
          look: { body: 0x9ab0b8, accent: 0x1e3a4a, hat: 'souwester', traits: ['book', 'beard'], size: 1.2 },
          challenge: [
            'Anything out of royal water owes the royal barge. One in three, fish or stone, no exceptions.',
            'Hand over a pearl or go in after it. The tide answers to my Queen, and so do I.',
          ],
          beaten: ['Entered as... lost overboard. She can keep her pearls. My barge is half sunk anyway.'],
          coins: 55,
        } },
        hint: 'See off Bargemaster Tolle on the oil jetty',
      },
      {
        objective: {
          kind: 'talk', npc: NPC_BESSA,
          lines: [
            'You had Tolle off the jetty? Sit. Eat. He\'s had a third of my pot every night for nine years.',
            'Pitch is in the Nodding Field. He\'ll have his logbook on him. He sleeps with it. His wife told me.',
          ],
        },
        hint: 'Ask Bessa Holdfast at the Bilge & Biscuit where Riggerman Pitch is',
      },
      { objective: { kind: 'defeat', encounter: ENC_GUSHER }, hint: 'Beat Riggerman Pitch in the Nodding Field for the well logs' },
    ],
    complete: [
      'Pitch\'s logbook. "Two parts crude, one part harbour, for the Royal Lamps." In his own hand. With a doodle.',
      'Every family fined short weight was carrying honest oil. I\'ll have the fines reversed if it kills me.',
      'Keep one of the pearls. No. Have all three. I have the book. I don\'t need stones to be angry.',
    ],
    reward: { orbs: 5, coins: 55, potions: ['heal:b'], also: ['good:pearlstone:5', 'keep:keg:4', 'xp:mining:260'] },
  },

  // ── 3. Under the Tidemark: kegs ──────────────────────────────────────
  {
    id: Q_TIDEMARK, area: AREA, name: 'Under the Tidemark', giver: NPC_NELL,
    skill: { id: 'mining', at: 20 },
    offer: [
      'Our house is under the water. Number Nine. It\'s still shut. The door swelled, see. It never let the sea in.',
      'So it\'s all in there, dry. His photograph. The baby\'s bell. Her first shoes. I can see the roof from here.',
      'Tibby\'s been diving for the door. She thinks I don\'t know. She\'s six.',
      'You go down the Slick. They say it runs right under the Row. Is there... could a person come up through a floor?',
    ],
    accept: ['Ask old Fenwick, on the west jetty. He was down there when it was still a mine and not a smell.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: NPC_FENWICK,
          lines: [
            'Number Nine? The fifth gallery goes right beneath their cellar. Three foot of rock and a rug.',
            'You\'ll not dig that upwards with a pick. You want kegs. You want to be good with them, too. It\'s a small rug.',
            'Practise. Get three ore in one blast, and do it till you can do it without looking. Then look anyway.',
          ],
        },
        hint: 'Ask Fenwick Reed on the west jetty what is under Number Nine',
      },
      { objective: { kind: 'trade', what: 'craft:keg', count: 1 }, hint: 'Make Kegs at the workbench (2 Saltpetre and 2 Clinker, both out of the Slick)' },
      { objective: { kind: 'trade', what: 'blast3@water', count: 3 }, hint: 'In the Slick, catch 3 or more ore in one keg, three times. G throws a keg' },
      { objective: { kind: 'trade', what: 'guard:slickharbor:6', count: 1 }, hint: 'Clear the sixth floor of the Slick, so nothing follows you up into the cellar' },
      {
        objective: {
          kind: 'talk', npc: NPC_TIBBY,
          lines: [
            'You came up through the RUG? Our rug? With the ducks? That\'s my favourite thing anybody\'s ever done.',
            'You\'ve got the bell. And the shoes. They\'re tiny. Were those mine? I had tiny FEET.',
            'I won\'t go in any more. I promise. I only went in because nobody else was. Here\'s Mum. Don\'t tell her I cried.',
          ],
        },
        hint: 'Bring what you found to the Gallons on the Black Row. Tibby will want to see it first',
      },
      {
        objective: { kind: 'duel', area: AREA, foe: {
          id: 'slickharbor-under-the-tidemark-duel',
          court: AREA,
          name: 'Crown Salvage',
          foeName: 'Bailiff Cask',
          foeElement: 'fortune',
          difficulty: 3,
          gimmick: '',
          at: { x: 505, y: 1282 },
          look: { body: 0xd8b898, accent: 0x5a4a1a, hat: 'tophat', traits: ['book', 'satchel'], size: 1.15 },
          challenge: [
            'Anything recovered from a house left under is ballast for the Crown. Photographs included.',
            'I\'ll take the bell, the shoes and the face. Then I\'ll take the fine for wading.',
          ],
          beaten: ['Salvage... unrecoverable. Write it how you like. I\'m not coming down the Row again.'],
          coins: 55,
        } },
        hint: 'Stop Bailiff Cask claiming it all as Crown salvage, on the quay',
      },
    ],
    complete: [
      'His photograph. Not a mark on it. I\'d started to forget which side he parted his hair.',
      'Cask ran so fast he left his hat on the quay. Tibby\'s wearing it. It comes down to her chin.',
      'It isn\'t a house. But it\'s what was in it, and that was the part that mattered. Take this.',
    ],
    reward: { orbs: 6, coins: 65, also: ['keep:keg:8', 'stone:fast:1', 'xp:mining:480'] },
  },

  // ── 4. Still the Pumps: Prince Crude ─────────────────────────────────
  {
    id: Q_PUMPS, area: AREA, name: 'Still the Pumps', giver: NPC_OSSIE,
    requires: { questDone: Q_LAMPS },
    offer: [
      'Ma Pennock\'s lamps got people talking. Talking\'s dangerous. Talking\'s how you get a plan.',
      'Here\'s the plan. Every pump in the field runs off one main. If the main was shut, they\'d all stop at once.',
      'The Queen\'s lamps would starve by morning, and the Prince would have to come down out of his tank.',
      'Fenwick dived the main when they laid it. He knows where the wheel is. He\'s never told. Nobody\'s ever asked.',
    ],
    accept: ['West jetty. He\'ll say he\'s retired. He says it to the gulls.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: NPC_FENWICK,
          lines: [
            'The master shut-off? End of the oil jetty, on the last pile. Red wheel, size of a cartwheel.',
            'The handle\'s long gone. He had it melted. It wants a key, and a key wants brass that\'s never been in the sea.',
            'And it\'ll be stiff. So you want stone oil. Mind you, he\'ll know. Once that field goes quiet, he\'ll know.',
          ],
        },
        hint: 'Ask Fenwick Reed on the west jetty about the master shut-off',
      },
      {
        objective: {
          kind: 'deliver', npc: NPC_OSSIE, item: 'good:brasslode', count: 10,
          lines: [
            'Good brass. Hear it ring? That\'s a key. Well, that\'s a stick with an opinion. Give me till it\'s cool.',
            'It\'s the same size as the spanner he takes out of our wages. I measured. I wanted it to be the same.',
          ],
        },
        hint: 'Bring 10 Brasslode from the Slick to Ossie Drum in the Nodding Field',
      },
      {
        objective: {
          kind: 'deliver', npc: NPC_FENWICK, item: 'good:oilstone', count: 10,
          lines: [
            'That\'ll loosen it. I\'ll go down and do the underneath. I know, I know. Retired.',
            'You do the top. Lean on it till something groans. If it\'s you, have a rest.',
          ],
        },
        hint: 'Bring 10 Oilstone to Fenwick Reed on the west jetty',
      },
      {
        objective: {
          kind: 'visit', area: AREA, at: { x: PIERS[1].x + PIERS[1].w / 2, y: SEA_Y + 236 }, r: 70,
          label: 'Master shut-off',
        },
        hint: 'Close the master shut-off at the end of the oil jetty',
      },
      { objective: { kind: 'prince', prince: 'crude' }, hint: 'The Nodding Field has stopped. Face Prince Crude at the Lamphouse Hall' },
    ],
    complete: [
      'Six pumps stopped and the whole Field cheered loud enough to rattle the tanks. He came down. You met him.',
      'Slickharbor\'s pumping for itself now. Daylight hours. Our lamps first.',
      'The lads had a whip-round and made you this. It\'s a lamp. Of course it\'s a lamp. Look who you\'re talking to.',
    ],
    reward: { orbs: 9, coins: 90, also: ['tool:lamp', 'marks:10', 'xp:mining:300'] },
  },
];
