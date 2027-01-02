import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * The Circuit Court's quests. The court reckons everybody to the last ohm, and under the street is the one machine on the isle that gets its
 * sums wrong in people's favour. Out of it come a misfiled card, the spark for a lamplighter's widow, a heart for an automaton that has done
 * the arithmetic, and four hundred valves a small boy once gave names to.
 */

export const Q_OFF = 'circuit-s-off-by-one';
export const Q_SPARK = 'circuit-s-unmetered';
export const Q_SEVEN = 'circuit-s-unit-seven';
export const Q_RECKON = 'circuit-s-reckoning';

// ── Who stands in the way ──────────────────────────────────────────────

const PUNCTUAL: EncounterDef = {
  id: 'circuit-q-off-by-one-duel',
  court: 'circuit',
  name: 'A Card Read Once',
  foeName: 'Clock-In Auditor Tally Punctual',
  foeElement: 'sand',
  difficulty: 3,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1200, y: 600 },
  look: { body: 0xc8b8a4, accent: 0xc89a40, hat: 'tophat', traits: ['book', 'glasses', 'cane'], size: 1.1, eye: 0xf0cc80 },
  challenge: [
    'A card read once is a card read. A re-feed is a second opinion. The Tabulator does not have opinions.',
    'Every second you stand on these steps I clock. You have been here forty-one. That is forty-one too many.',
    'Step away from the feed.',
  ],
  beaten: ['…Re-feed logged. Reason: the operator was… persuaded. I shall need a new column for that.'],
  coins: 90,
};

const VOLK: EncounterDef = {
  id: 'circuit-q-unmetered-duel',
  court: 'circuit',
  name: 'Unmetered Current',
  foeName: 'Ammeter Volk',
  foeElement: 'electricity',
  difficulty: 3,
  hpMult: 0.95,
  gimmick: 'circuit-traces',
  at: { x: 860, y: 1540 },
  look: { body: 0xb8a890, accent: 0x9af6ff, hat: 'cap', traits: ['satchel', 'tool'], size: 1.1, eye: 0x9af6ff },
  challenge: [
    'One Charge Potion, unmetered, through the letter-flap of a switched-off house. That is a feed, stranger.',
    'A feed off the Grid is a tap on the Grid. I read this street. Every amp of it is the Empress\'s.',
    'Let\'s see how you read.',
  ],
  beaten: ['…I\'ll write it as cough syrup. Nobody meters cough syrup. Yet. Don\'t tell anyone I said yet.'],
  coins: 90,
};

const HUM: EncounterDef = {
  id: 'circuit-q-radio-candle-duel',
  court: 'circuit',
  name: 'Jamming',
  foeName: 'Signal Warden Hum',
  foeElement: 'sound',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: 'circuit-memory-leak',
  at: { x: 2110, y: 560 },
  look: { body: 0xb8b0b8, accent: 0x7a9aff, hat: 'antenna', traits: ['pack', 'glasses'], size: 1.15, eye: 0x7a9aff },
  challenge: [
    'An aerial. On a Grid can. I keep this side quiet, stranger. The Tabulator\'s hum is the only song here.',
    'Every name read on that broadcast is a number with a voice put back in it. That is noise.',
    'I jam noise. I shall play you back to yourself until you stop.',
  ],
  beaten: ['…Let it play, then. I listened, you know. Last night. My brother\'s name was the fortieth.'],
  coins: 90,
};

export const CIRCUIT_QUESTS: QuestDef[] = [
  // ── 1. Down the Line, and what the belts do ──────────────────────────
  {
    id: Q_OFF, area: 'circuit', name: 'Off by One', giver: 'circuit-nell',
    offer: [
      'I punched my mother\'s card wrong. One hole, one column over. The Tabulator read her short.',
      'Her lock\'s red. Switched off. That\'s twice. Three and they take her up the Coil.',
      'The bad card got kicked out with the misfeeds, and misfeeds go down the chute, into the mine. To HIM.',
      'Foreman 404. He files everything that\'s lost, so nobody can find it. Would you go and find it?',
    ],
    accept: [
      'Ask Unit Seven how it goes down there. It\'s by the windery, on the north side of the bus. It\'s polite.',
      'The mouth\'s behind it, where the street broke. Thank you. I can\'t go. I\'ve eleven hundred cards to punch.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'circuit-seven', lines: [
            'THE UNDERSTREET LINE. THE BELTS CARRY LOOSE ORE TO A CRUSHER. ONE LUMP GOES IN. TWO COME OUT.',
            'I HAVE CHECKED THIS ARITHMETIC MANY TIMES. IT IS WRONG. IT IS THE ONLY KIND MISTAKE ON THE ISLE.',
            'BREAK THE ROCK BY A BELT AND DO NOT PICK IT UP. THIS WILL FEEL LIKE LOSING IT. IT IS NOT.',
            'RED COPPER WILL BE WANTED. THE CARD READER HAS NOT HAD NEW BRUSHES SINCE I WAS WOUND.',
          ],
        },
        hint: 'Ask Unit Seven, by the windery, about the mine',
      },
      { objective: { kind: 'trade', what: 'mined:redcopper', count: 12 }, hint: 'Dig 12 Red Copper in the Understreet Line. Let the belts take it to the crusher' },
      { objective: { kind: 'trade', what: 'guard:circuit:3', count: 1 }, hint: 'Beat Foreman 404 on floor 3, who keeps the lost cards in his hat' },
      {
        objective: {
          kind: 'deliver', npc: 'circuit-dekker', item: 'good:redcopper', count: 6, lines: [
            'Copper? And a card with a boot on it. Number 3-1-1… here. Column nine. Look at that. One over.',
            'She cranked her quota and then some. The machine read the hole, not the house. It always does.',
            'New brushes, and it\'ll read her true. But the Auditor clocks every re-feed, and he says a card read once is read.',
            'He\'s coming up the steps now. He has his punch-clock with him.',
          ],
        },
        hint: 'Take 6 Red Copper and the card to Operator Quill Dekker at the Tabulator',
      },
      { objective: { kind: 'duel', area: 'circuit', foe: PUNCTUAL }, hint: 'Face Clock-In Auditor Tally Punctual on the Tabulator steps' },
    ],
    complete: [
      'It read true! Dekker sent a runner. Mother\'s lock went green while I was stood right there.',
      'Is it right he had them alphabetical? All the lost ones? That\'s the saddest thing I ever heard. Here. Take this.',
    ],
    reward: { orbs: 7, coins: 100, also: ['keep:keg:4', 'good:redcopper:4'] },
  },

  // ── 2. A heart out of a vein, and the spark ──────────────────────────
  {
    id: Q_SPARK, area: 'circuit', name: 'Unmetered', giver: 'circuit-wick',
    offer: [
      'My Gran\'s gone dim. She sits in the dark and doesn\'t crank, and if she doesn\'t crank, she\'s short.',
      'A Charge Potion puts the spark back in you. Everybody knows. It\'s red copper, and a heart out of the rock.',
      'But the Grid says it\'s unmetered current. Drinking one is theft. You\'re not on the Grid, though…',
      'Would you get her one? I\'d go, but I\'ve got forty more turns before the Bell.',
    ],
    accept: [
      'Dekker says you follow the shiny bit, and then the next shiny bit, and there\'s a heart at the end.',
      'Then Gran\'s at 1-0-7, by the mills. Thank you! Thirty-nine. Thirty-eight.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'vein@electricity', count: 2 }, hint: 'Follow 2 veins to their Hearts in the Understreet Line: break ore, then dig where it glints' },
      { objective: { kind: 'trade', what: 'mined:redcopper', count: 16 }, hint: 'Dig 16 Red Copper in the Understreet Line' },
      { objective: { kind: 'trade', what: 'blast3@electricity', count: 1 }, hint: 'Catch 3 pieces of ore in one Keg blast on Voltreach: the noise covers the brewing' },
      {
        objective: {
          kind: 'deliver', npc: 'circuit-dorrit', item: 'potion-charge', count: 1, lines: [
            '(through the door) A Charge Potion? Wick sent you? Pass it through the letter-flap, dear. Quickly.',
            '…Oh. Oh, that\'s the spark. Like the first lamp of the night. I could crank a week on this.',
            'Hush. Somebody\'s at the meter. That\'s Ammeter Volk\'s step. He reads the street. He\'s seen the glow.',
          ],
        },
        hint: 'Pass 1 Charge Potion to Dorrit Spindle (workbench: 4 Red Copper, 1 Small Heart)',
      },
      { objective: { kind: 'duel', area: 'circuit', foe: VOLK }, hint: 'See off Ammeter Volk outside house 1-0-7' },
    ],
    complete: [
      'Gran cranked a WHOLE HOUR! She was singing! A lamplighter song, she said. About lighting the dark.',
      'Here, it\'s my crank-money. Gran says to give it to you and she says it with a spark in her voice.',
    ],
    reward: { orbs: 8, coins: 110, crate: 'item-common', also: ['keep:keg:5', 'good:geode:1'] },
  },

  // ── 3. A heart that does not run down ────────────────────────────────
  {
    id: Q_SEVEN, area: 'circuit', name: 'Wound and Unwilling', giver: 'circuit-seven', skill: { id: 'mining', at: 52 },
    offer: [
      'I AM UNIT SEVEN. I HAVE STOPPED. THE FEE FOR ME IS LARGER THAN THE QUOTA I CRANK. THIS IS A FRAUD.',
      'TONIGHT GEARLOCK WILL REWIND ME. A REWIND RESETS THE ARITHMETIC. I WILL NOT REMEMBER IT IS WRONG.',
      'I REQUIRE A HEART THAT DOES NOT RUN DOWN. I AM TOLD THERE ARE SOME UNDER THE STREET. WILL YOU HELP?',
    ],
    accept: ['THANK YOU. THE VALVE-MENDER ON THE WEST STREET WILL KNOW WHICH KIND. I WILL STAND HERE. I AM GOOD AT IT.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'circuit-hesper', lines: [
            'An automaton wants a new heart? A spring-wound one? …That\'s the best thing I\'ve heard all year.',
            'A Small Heart won\'t do. It\'d have the hiccups. You want a proper Vein Heart, a fist across, still beating.',
            'Some veins don\'t stop at the floor. They fall. Follow one down, and down again, and it\'s bigger each time.',
            'And brandsteel for the cage it sits in. Nothing that chimes. I\'ll not have him chiming.',
          ],
        },
        hint: 'Ask Hesper Thermion, the valve-mender, on the west street',
      },
      { objective: { kind: 'trade', what: 'mined:brandsteel', count: 14 }, hint: 'Dig 14 Brandsteel in the Understreet Line' },
      { objective: { kind: 'trade', what: 'guard:circuit:6', count: 1 }, hint: 'Get past Foreman 404 again, on floor 6' },
      {
        objective: {
          kind: 'deliver', npc: 'circuit-hesper', item: 'good:brandsteel', count: 8, lines: [
            'Eight. Good. Hold this end. No, the other end. That end\'s hot. I did say.',
            'That\'s his ribs done. Look how neat. Gearlock uses rivets. RIVETS. On a chest.',
          ],
        },
        hint: 'Bring 8 Brandsteel to Hesper Thermion',
      },
      {
        objective: {
          kind: 'deliver', npc: 'circuit-hesper', item: 'good:veinheart', count: 1, lines: [
            'Oh, you beauty. Put your hand on it. It was going before there was a street. It won\'t stop for us.',
            'In it goes. …There. Hear him? He\'s not ticking. He\'s beating. That\'s a different noise altogether.',
            'Gearlock won\'t like it. She has keys for everything she makes. He hasn\'t got a keyhole any more.',
          ],
        },
        hint: 'Bring 1 Vein Heart to Hesper Thermion (follow a falling vein down a floor or two)',
      },
      { objective: { kind: 'defeat', encounter: 'circuit-automaton' }, hint: 'Face Tinker Gearlock (Automaton) at the windery before she rewinds Unit Seven' },
    ],
    complete: [
      'THE NEW HEART IS FITTED. IT IS WARM. I DID NOT KNOW I COULD BE WARM.',
      'I WILL CRANK FOR HOUSE 2-1-1 FOR NO FEE. HERE IS THE FEE THEY PAID FOR ME. IT IS NOW YOURS. IT IS EXACT.',
    ],
    reward: { orbs: 11, coins: 140, also: ['good:brandsteel:6', 'stone:fast:2', 'marks:5'] },
  },

  // ── 4. Four hundred valves with names on ─────────────────────────────
  {
    id: Q_RECKON, area: 'circuit', name: 'The Reckoning', giver: 'circuit-tull',
    requires: { courtReady: 'circuit' }, skill: { id: 'mining', at: 55 },
    offer: [
      'All five of them. The Prince has reckoned the odds of you reaching the Die. He reckoned zero.',
      'He is not used to zero being wrong. Before you go in, you should know what reckoned him. Ask Dekker.',
      'I keep his tables. There is one entry I have never been able to close. Four hundred items, disposed of. Below.',
    ],
    accept: ['Dekker first. Then below. Then the Die. It is always unlocked. Nobody comes.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'circuit-dekker', lines: [
            'Byte? The Empress brought him here at four. Left him in the tape bay. "Teach him to count," she said.',
            'He cried the first week. The Tabulator doesn\'t stop for crying. So he gave the valves names, and talked to them.',
            'One night he told his mother. She had all four hundred thrown down the mine and walled in. He stopped talking.',
            'There\'s a radio, you know. Radio Candle. She reads out names. If only he could hear THOSE names.',
          ],
        },
        hint: 'Ask Operator Dekker how the Prince was raised',
      },
      { objective: { kind: 'trade', what: 'room@electricity', count: 1 }, hint: 'Open a buried room in the Understreet Line: look for a sealed door in the rock' },
      { objective: { kind: 'trade', what: 'mined:geode', count: 3 }, hint: 'Dig 3 Geodes in the Understreet Line' },
      {
        objective: {
          kind: 'deliver', npc: 'circuit-hesper', item: 'good:geode', count: 2, lines: [
            'His valves. With the names still on, in crayon. "Gerald." "Big Gerald." "Not Gerald." Oh, give me a minute.',
            'Right. A crystal set. A bit of geode, a whisker of wire, and it plays off nothing at all. No meter. No licence.',
            'Wren will read the list on the air tonight. I\'ll get the aerial up. Hum will come. He always does.',
          ],
        },
        hint: 'Bring 2 Geodes and the valves to Hesper Thermion, who will build a crystal radio',
      },
      { objective: { kind: 'duel', area: 'circuit', foe: HUM }, hint: 'Stop Signal Warden Hum from jamming the aerial, by the windery' },
      { objective: { kind: 'prince', prince: 'byte' }, hint: 'Face Prince Byte at the Die' },
    ],
    complete: [
      'He is sitting on the Tabulator steps with Dekker, and the radio. She read all four hundred. It took an hour.',
      'He said them with her. Not one forgotten. He asked if Big Gerald was all right. I said I would look into it.',
      'Take the Chief Operator\'s purse. The table says it is yours. For once the table and I agree.',
    ],
    reward: { orbs: 14, coins: 170, crate: 'treasure-rare', also: ['good:relic:2', 'stone:yield:2', 'marks:6'] },
  },
];
