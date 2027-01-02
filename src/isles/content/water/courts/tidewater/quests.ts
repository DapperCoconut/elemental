import type { QuestDef } from '../../../../IslesTypes';
import { LOW_WATER_STONE } from './area';

/**
 * The Tidewater Court's four quests, all of them about the pools.
 *
 * The first is a fishing lesson with an oven at the end of it. The second goes after the thing that has been eating
 * Number Four (Snatchers), the third sets a trap of our own beside the Crown's (crab traps, which are learned here),
 * and the last goes down to the Low-Water Stone, where the Prince calls the sea.
 */
export const TIDEWATER_QUESTS: QuestDef[] = [
  // ── 1. The First Pasty: how to fish, and what fish are for ───────────
  {
    id: 'tidewater-s-first-pasty', area: 'tidewater', name: 'The First Pasty', giver: 'tidewater-morwenna',
    offer: [
      'The first pasty out of every batch goes to the Prince. Not to eat. To be TASTED. By Brill Salter.',
      'One bite. If it isn\'t salt enough for the Crown, he tips the whole tray in the creek. He has a little fork.',
      'I want to bake for the children on the low row, and I want Brill to go hungry. I need hermits.',
      'Pool Hermits. They live in our pools and nowhere else in the world. Can you fish? You will be able to.',
    ],
    accept: ['Fen Netley, down at the pools, in the pipe smoke. He teaches anybody who stands still long enough.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'tidewater-fen',
          lines: [
            'Hermits, for Morwenna? They bite slow. They\'re deciding whether they like your hook better than their house.',
            'Cast where you see a shadow. Wait for the tug. Then keep the fish inside the bar till the line\'s in.',
            'You\'ll land all sorts first. Keep it. Everything out of these pools has a use, and most of it is oil.',
          ],
        },
        hint: 'Ask Fen Netley at the tide pools, south-east, how hermits are caught',
      },
      { objective: { kind: 'trade', what: 'caught:tidewater-pools', count: 6 }, hint: 'Land 6 fish of any kind in the Tide Pools' },
      {
        objective: {
          kind: 'deliver', npc: 'tidewater-morwenna', item: 'fish-pool-hermit', count: 3,
          lines: [
            'Three! Out you come, my loves. They leave the shell if you hum. In with the minnow and the samphire.',
            'While that bakes: you\'ll be fighting Brill, and he bites. Get yourself something for it.',
            'The bench is just by the walk. Four of anything you\'ve caught makes a Heal Potion. Even the oil. Mostly the oil.',
          ],
        },
        hint: 'Catch 3 Pool Hermits in the Tide Pools and bring them to Morwenna at the Low-Tide Larder',
      },
      { objective: { kind: 'trade', what: 'craft:heal', count: 1 }, hint: 'Make a Heal Potion at the workbench by the Low Walk (4 Sweet Oil, or 4 of any Tier 1 material)' },
      {
        objective: { kind: 'duel', area: 'tidewater', foe: {
          id: 'tidewater-q-first-pasty-duel',
          court: 'tidewater',
          name: 'Salt Enough for the Crown',
          foeName: 'Taster Brill Salter',
          foeElement: 'gum',
          difficulty: 2,
          hpMult: 0.9,
          gimmick: '',
          at: { x: 840, y: 1150 },
          look: { body: 0xe8d6c0, accent: 0xf1ecdf, hat: 'chef', traits: ['apron', 'glasses'], size: 1.1 },
          challenge: [
            'I smell crust. Minnow. Samphire. And no Taster at the oven door. Tsk.',
            'The first bite of every batch is the Crown\'s. Hand it over and I\'ll tell you if it\'s salt enough.',
            'It won\'t be. It never is. That is rather the point of me.',
          ],
          beaten: ['Too... sweet. Too sweet by half. Fine. FINE. Give it to the children.'],
          coins: 45,
        } },
        hint: 'Keep the first pasty out of Taster Brill Salter\'s mouth, on the Low Walk',
      },
    ],
    complete: [
      'Ha! Off down the walk, spitting samphire. The first pasty went to a child on the low row. Both hands.',
      'Here\'s the bottle I keep by the oven for burns. It mends more than burns. And there\'s bait, for next time.',
    ],
    reward: { orbs: 4, coins: 45, potions: ['heal:b'], also: ['keep:groundbait:4', 'xp:fishing:120'] },
  },

  // ── 2. Left Under: Snatchers ─────────────────────────────────────────
  {
    id: 'tidewater-s-left-under', area: 'tidewater', name: 'Left Under', giver: 'tidewater-pell',
    skill: { id: 'fishing', at: 12 },
    offer: [
      'We were one coin short at the count. The Prince let the tide into Number Four and never gave the floor back.',
      'I go and look in at the windows at low water. There\'s less in there every week. Somebody\'s emptying my house.',
      'It isn\'t a person. The kettle went last Tuesday. I watched it go. Out of the door, along the creek, whistling.',
      'You\'re good with a line, they say. There\'s something in those pools that has eaten my whole kitchen.',
    ],
    accept: ['Ask Tamsy, the mudlark. She sees everything that goes in the creek. She\'s usually in it.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'tidewater-tamsy',
          lines: [
            'The kettle? I know that kettle. It whistles in B flat. And I know what\'s got it. I\'ve SEEN it.',
            'It\'s a Snatcher. Big as a door. It waits till somebody else\'s fish is on the line and then it eats that.',
            'It doesn\'t know the difference between a fish and a kettle. So don\'t fish for it. Fish for anything. It\'ll come.',
          ],
        },
        hint: 'Ask Tamsy the mudlark what has been in Number Four',
      },
      { objective: { kind: 'trade', what: 'craft:groundbait', count: 1 }, hint: 'Make Groundbait at the workbench (2 Sweet Oil). B throws it on the water and brings the shadows in' },
      { objective: { kind: 'trade', what: 'snatcher@water', count: 1 }, hint: 'Land a Snatcher in any water of the Reach. Let it take the fish off your line, then reel it in' },
      {
        objective: {
          kind: 'talk', npc: 'tidewater-pell',
          lines: [
            'That\'s my good spoon. And the boy\'s first boots. And... oh, give me that. That\'s Ned\'s compass.',
            'The kettle too? It ate the kettle and kept the LID on? I\'m not even angry. That\'s manners.',
            'Put it all behind you, quick. That\'s Cobb on the walk. Tithe-Reeve Cobb. He can hear a spoon from there.',
          ],
        },
        hint: 'Show Pell Mudge what was inside the Snatcher, by the drowned row',
      },
      {
        objective: { kind: 'duel', area: 'tidewater', foe: {
          id: 'tidewater-q-left-under-duel',
          court: 'tidewater',
          name: 'No Salvage',
          foeName: 'Tithe-Reeve Cobb',
          foeElement: 'metal',
          difficulty: 2,
          hpMult: 0.95,
          gimmick: '',
          at: { x: 560, y: 1190 },
          look: { body: 0x9a8d80, accent: 0x7a2219, hat: 'helmet', traits: ['satchel', 'tool'], size: 1.25 },
          challenge: [
            'That\'s Crown salvage under your arm. Left under means left. It\'s the Prince\'s now, and so are you.',
            'I padlock the doors of the low row myself. Every door. I have a great many padlocks.',
            'Put it back, or I\'ll lock you in with it.',
          ],
          beaten: ['...Mark it "lost to the tide". It happens. Things get lost to the tide. All the time.'],
          coins: 45,
        } },
        hint: 'Stand up to Tithe-Reeve Cobb at the edge of the drowned row',
      },
    ],
    complete: [
      'The kettle. The boots. His letters, all run together, but his hand. I\'d know his hand under any water.',
      'Ned\'s compass still points north. He always said it pointed home. Well. Today it\'s right.',
      'Here. This was for the coin we were short of. I saved it up afterwards. I don\'t know why. Habit.',
    ],
    reward: { orbs: 5, coins: 55, also: ['good:pearl:2', 'xp:fishing:220'] },
  },

  // ── 3. The Crown Pots: crab traps, which are learned in these pools ──
  {
    id: 'tidewater-s-crown-pots', area: 'tidewater', name: 'The Crown Pots', giver: 'tidewater-kip',
    skill: { id: 'fishing', at: 22 },
    offer: [
      'Da has to put a hundred crabs a tide in the crown pots. They go to the Prince\'s pool and they just... sit.',
      'Nobody eats them. Nobody even LOOKS at them. They sit in the lighthouse pool with their little faces.',
      'I\'ve got a plan. If there was another pot, right beside his, with better bait, they\'d all go in ours.',
      'Then we let them go round the corner. Da would be cross. Da would want to fight about it. He loses, mostly.',
    ],
    accept: [
      'Fen says you\'re good enough to be trusted with a trap now. It goes on the bank, by the pools.',
      'Set it NOW, before you do anything else. Crabs take most of an hour. They walk sideways. It\'s further.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'grade:silver@water', count: 3 }, hint: 'While the trap fills, land 3 silver fish (or better) in the Reach. Only the best is good enough bait' },
      { objective: { kind: 'trade', what: 'trap@water', count: 1 }, hint: 'Set a crab trap on the bank of the Tide Pools, and come back to empty it. It fills twice as fast here' },
      {
        objective: {
          kind: 'deliver', npc: 'tidewater-fen', item: 'fish-crab', count: 1,
          lines: [
            'So that\'s the boy\'s plan. Out-fish his own father. I wish I\'d had it at his age. I\'d have a better boat.',
            'I\'ll walk them round to the far creek in my hat. You keep this one off Dunwick\'s ankles.',
            'He\'s found out, mind. There\'s only one man shouts "WHO\'S BEEN AT THE CRABS" like it\'s one word.',
          ],
        },
        hint: 'Bring a Harbour Crab out of your trap to Fen Netley at the pools',
      },
      {
        objective: {
          kind: 'talk', npc: 'tidewater-kip',
          lines: [
            'He knows. He\'s not cross about the crabs. He\'s cross because ours was a better pot.',
            'He\'s by the west walk with his sleeves rolled up. Be nice. But win.',
          ],
        },
        hint: 'Tell Kip the crabs are safe',
      },
      { objective: { kind: 'defeat', encounter: 'tidewater-crab-season' }, hint: 'Face Crabber Dunwick (Crab Season) on the west Low Walk' },
    ],
    complete: [
      'Da came home with pinches all up his shins. He sat down. Then he asked me how the pot was made.',
      'We\'re building one together on Sunday. He gave me a crab to keep. He\'s called Captain.',
      'This is my savings. Some of it\'s shells. The round ones are pearls, Fen says, but I like the flat ones.',
    ],
    reward: { orbs: 6, coins: 60, also: ['good:pearl:4', 'stone:luck:1', 'xp:fishing:420'] },
  },

  // ── 4. Slack Water: the gauge, the clock, and Prince Ebb ─────────────
  {
    id: 'tidewater-s-slack-water', area: 'tidewater', name: 'Slack Water', giver: 'tidewater-hesper',
    requires: { courtReady: 'tidewater' },
    offer: [
      'All five of his. I watched from the lamp-room. So did he. He hasn\'t taken his eyes off the flats in days.',
      'There is a minute, between ebb and flood, when the sea stops. Slack water. He calls the tide in that minute.',
      'But the Gauge is running fast, and it was made fast. Nobody down there has had a true slack water in six years.',
      'If it told the right time, just once, when you went up to him... I would like to see his face.',
    ],
    accept: ['Teague Ashlock keeps the Gauge. He can hear that it\'s wrong. He hasn\'t slept well since spring.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'tidewater-teague',
          lines: [
            'Four minutes in the hour. That\'s a family halfway up a ladder with the coin in their hand when the bell goes.',
            'Somebody took three pins out of the escapement. I have cut three more. They took me all night.',
            'And there is Regulator Pendle, below the plaza, pretending to admire a wall. He has come for them.',
          ],
        },
        hint: 'Ask Teague Ashlock at the Tide Gauge why it runs fast',
      },
      {
        objective: { kind: 'duel', area: 'tidewater', foe: {
          id: 'tidewater-q-gauge-duel',
          court: 'tidewater',
          name: 'Four Minutes Fast',
          foeName: 'Regulator Pendle',
          foeElement: 'sand',
          difficulty: 3,
          hpMult: 0.95,
          gimmick: '',
          at: { x: 1200, y: 1070 },
          look: { body: 0xcbb8a0, accent: 0x7f5f22, hat: 'tophat', traits: ['glasses', 'cane', 'book'], size: 1.05, eye: 0xf2d58a },
          challenge: [
            'Those are the Prince\'s pins. The Gauge keeps the Prince\'s time, and the Prince\'s time is a little early.',
            'Four minutes, honestly. Who misses four minutes? Twelve families a month, apparently.',
            'Give them here, and I\'ll be very prompt about forgetting your face.',
          ],
          beaten: ['Two minutes slow. Ashlock\'s time. Very well. Late is a kind of mercy, I suppose.'],
          coins: 45,
        } },
        hint: 'Stop Regulator Pendle taking the pins, below the plaza',
      },
      { objective: { kind: 'trade', what: 'craft:clock', count: 1 }, hint: 'Make a Clock Potion at the workbench (4 of any Tier 1 material, fish oil will do)' },
      {
        objective: {
          kind: 'deliver', npc: 'tidewater-teague', item: 'potion-clock', count: 1,
          lines: [
            'Over the mainspring. All of it. It\'s how my grandmother set it, the day it was built.',
            'Listen. *tick*. *tick*. That is an honest tick. Two minutes slow, the way she liked it.',
            'Two minutes is the length of a ladder and a coin purse. Go on. Spratt has the ledger key, at the booth.',
          ],
        },
        hint: 'Bring the Clock Potion to Teague at the Tide Gauge',
      },
      {
        objective: {
          kind: 'talk', npc: 'tidewater-spratt',
          lines: [
            'The stone, yes. He stands on it at slack water and reads the ledger aloud. Every house one coin short.',
            'Then he lifts his staff and the sea comes for them. I only write the names. I have very neat writing.',
            'I... here. This is the key to the ledger. I\'d rather not have it any more.',
          ],
        },
        hint: 'Ask Tollkeeper Spratt at the Dry Tithe booth about the Low-Water Stone',
      },
      {
        objective: { kind: 'visit', area: 'tidewater', at: { x: LOW_WATER_STONE.x, y: LOW_WATER_STONE.y - 30 }, r: 80, label: 'The Low-Water Stone' },
        hint: 'Stand on the Low-Water Stone at the sea\'s edge, so that he sees you there',
      },
      { objective: { kind: 'prince', prince: 'ebb' }, hint: 'Face Prince Ebb at the lighthouse-manor on the headland' },
    ],
    complete: [
      'He came down the tower on his own feet. He stood an hour at the window, watching the tide not be called.',
      'Then he said: "Let it go where it likes, Hesper. I want to see where it likes." I think he meant it.',
      'Take the lamp-room purse. He never spent a coin of it. I kept a light for years. Now I can see by it.',
    ],
    reward: { orbs: 8, coins: 110, potions: ['clock:b'], also: ['rod:rod-iron', 'marks:10'] },
  },
];
