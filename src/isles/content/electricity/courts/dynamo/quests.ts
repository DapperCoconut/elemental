import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * The Dynamo Court's quests, all of them out of the race. The Grid owns every spark in this town except the ones that swim: a dead volt
 * herring glows by what the current really is, fish oil is heat with no meter on it, and a boy who was afraid of the dark was never told
 * there was a lamp that takes from nobody.
 */

export const Q_METER = 'dynamo-s-meter';
export const Q_LOAF = 'dynamo-s-loaf';
export const Q_CAGE = 'dynamo-s-cage';
export const Q_BELL = 'dynamo-s-bell';

// ── Who stands in the way ──────────────────────────────────────────────

const TALLY: EncounterDef = {
  id: 'dynamo-q-crooked-meter-duel',
  court: 'dynamo',
  name: 'A Tenth Each Night',
  foeName: 'Meter-Reader Quill Tally',
  foeElement: 'technology',
  difficulty: 3,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 640, y: 1500 },
  look: { body: 0xc8b4a0, accent: 0xc8a24a, hat: 'tophat', traits: ['glasses', 'book', 'tool'], size: 0.95, eye: 0xf0d68a },
  challenge: [
    'A tenth. A TENTH. Nobody misses a tenth. Nobody but a widow with a stranger at her elbow.',
    'And her evidence is a fish. You\'ll stand up in front of the Grid and swear on a herring, will you?',
    'Give it here, and I\'ll read your meter too.',
  ],
  beaten: ['…Re-chalk them, then. All of them. I\'ll walk the wheel. I\'ve always wondered what it was like.'],
  coins: 70,
};

const RIMEWELL: EncounterDef = {
  id: 'dynamo-q-brownout-loaf-duel',
  court: 'dynamo',
  name: 'Heat Is Current',
  foeName: 'Cold-Warden Rimewell Sharpe',
  foeElement: 'ice',
  difficulty: 3,
  gimmick: 'dynamo-brownout',
  at: { x: 360, y: 1505 },
  look: { body: 0xd6dce4, accent: 0x9ed6e6, hat: 'beanie', traits: ['scarf', 'cane', 'glasses'], size: 1.05, eye: 0xd6f4ff },
  challenge: [
    'Heat is current. Bread warm from an oven is current. You have passed current into a house that is off.',
    'A switched-off house is cold. That is what switched off MEANS. Otherwise, why pay?',
    'Hand me what\'s left of the loaf, and stand in the dark where you belong.',
  ],
  beaten: ['…The bread\'s gone cold anyway, by now. Cold is cold. I\'ll write it as cold.'],
  coins: 70,
};

const WIRROW: EncounterDef = {
  id: 'dynamo-q-three-times-off-duel',
  court: 'dynamo',
  name: 'Earthed',
  foeName: 'Earthing-Sergeant Holdfast Wirrow',
  foeElement: 'bind',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: 'dynamo-lightning-rods',
  at: { x: 1150, y: 372 },
  look: { body: 0xb0a090, accent: 0x7a3e1d, hat: 'helmet', traits: ['tool', 'bandage', 'beard'], size: 1.25, eye: 0xd8382e },
  challenge: [
    'Circuit seven went dark and the lock went with it. Locks don\'t fail. People fail locks.',
    'Three times off is earthed. That is the law the Empress wrote, and the cage is the law with wheels on.',
    'I\'ll take him up myself, on foot if I have to. And you can walk up beside him.',
  ],
  beaten: ['…Write it in the book as a failed lock. Write it neat. I\'ll sign it. My hand\'s shaking. Write it.'],
  coins: 80,
};

export const DYNAMO_QUESTS: QuestDef[] = [
  // ── 1. The charged water, and an honest fish ─────────────────────────
  {
    id: Q_METER, area: 'dynamo', name: 'Honest as a Herring', giver: 'dynamo-hettie',
    offer: [
      'We crank full. Every night. And every morning the meter at our door reads short. One tag already.',
      'I can\'t say the meter lies. A meter can\'t lie, that\'s the law. I\'d need another meter to say it did.',
      'Bram says there is one. It\'s about so long, it swims, and it has never once taken a bribe.',
    ],
    accept: ['Bram Sluice, past the wheelhouses, on the town side of the race. He\'ll tell you it better than I can.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'dynamo-bram', lines: [
            'A volt herring, caught, glows all night. Hang it by a live wire and it glows as bright as the wire is.',
            'There\'s four of them hung under dials across the water, if you want to see a dial blush.',
            'Now, the race is charged. When sparks climb your line the gauge says LET GO, so you let go, and then pull on.',
            'Do it right and the jolt stuns the fish for you. Do it wrong and it stuns you. Have a go at it first.',
          ],
        },
        hint: 'Ask Bram Sluice by the east footbridge what a volt herring is good for',
      },
      { objective: { kind: 'trade', what: 'surge', count: 3 }, hint: 'Fish the Mill Race (Fishing 18). When it says LET GO!, let go: ride out 3 sparks' },
      { objective: { kind: 'fish', fish: 'fish-volt-herring', count: 3 }, hint: 'Catch 3 Volt Herring, in the race or anywhere else on Voltreach' },
      {
        objective: {
          kind: 'deliver', npc: 'dynamo-sal', item: 'fish-volt-herring', count: 1, lines: [
            'Hang it where? On my meter? It\'s a dead house, love, there\'s nothing to… oh. Oh, look at that. It\'s lit.',
            'There\'s current coming to my door. Full current. So who\'s it going to, if it isn\'t coming in?',
            'Show Ambrose. He won\'t look at me any more. He might look at a fish.',
          ],
        },
        hint: 'Hang 1 Volt Herring on Sal Draycott\'s meter, next door at No. 13',
      },
      {
        objective: {
          kind: 'deliver', npc: 'dynamo-ambrose', item: 'fish-volt-herring', count: 2, lines: [
            'One for the master meter, one for number twelve. Same wire. They should glow the same. They… do.',
            'But the dial on twelve reads a tenth under. So the fish is right, and the meter has been TAUGHT to be wrong.',
            'A tenth, off every door on the Row, every night for a year. Somebody sells it on. Quill Tally reads the Row.',
            'Oh. Oh no. He\'s here. He reads at this hour. He\'s seen the fish in my hand.',
          ],
        },
        hint: 'Bring 2 Volt Herring to Ambrose Ledger at the Meter Board',
      },
      { objective: { kind: 'duel', area: 'dynamo', foe: TALLY }, hint: 'Stop Meter-Reader Quill Tally on Crank Row' },
    ],
    complete: [
      'Full! Ambrose chalked us FULL, back a whole month. The tag\'s off. My lads slept in a warm house.',
      'I\'ve nailed a herring over the door. It smells, and I have never been so proud of a smell. Here, take this.',
    ],
    reward: { orbs: 8, coins: 80, also: ['keep:groundbait:4', 'good:oil3:3'] },
  },

  // ── 2. Shoals, and heat with no meter on it ──────────────────────────
  {
    id: Q_LOAF, area: 'dynamo', name: 'A Loaf for the Switched-Off', giver: 'dynamo-bettony',
    offer: [
      'Sal Draycott\'s house is off. Her girls are locked inside it. The lock\'s on the current, see.',
      'No heat in there, no oven. And it\'s theft from the Grid to send warmth to an unmetered house.',
      'But nobody ever metered a fish. Storm Oil, out of Voltreach fish. Rub it and it\'s hot till morning.',
      'The bottle says do not rub it. That\'s how I know it works.',
    ],
    accept: [
      'Go where the shoals are. Bram\'s race gets twice as many as anywhere, and a shoal is a lot of oil in one place.',
      'And something for the little one\'s cough. A Heal Potion, off a bench or a shelf. She\'s only four.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'caught:dynamo-race', count: 6 }, hint: 'Land 6 fish from the Mill Race' },
      { objective: { kind: 'trade', what: 'chain@electricity', count: 1 }, hint: 'Cast into the ring of a shoal and keep catching till its chain is full' },
      {
        objective: {
          kind: 'deliver', npc: 'dynamo-bettony', item: 'good:oil3', count: 6, lines: [
            'In the dough, under the crust, and a smear round the tin. Now don\'t breathe. Now rub. …OW. Ha! Look at it!',
            'That loaf will be hot on Thursday. Not one spark off my meter, and I\'ve lost an eyebrow.',
            'Trouble is, your shoal\'s gone and wedged itself in a wheel, and Tessa\'s on the bank with her list of fines.',
          ],
        },
        hint: 'Bring 6 Storm Oil (from the fish of Voltreach) to Bettony Crust at the Ovenlight',
      },
      { objective: { kind: 'defeat', encounter: 'dynamo-mill-race' }, hint: 'Beat Millwright Tessa (Mill Race) on the race bank, and have Bram\'s fines torn up' },
      {
        objective: {
          kind: 'deliver', npc: 'dynamo-sal', item: 'potion-heal', count: 1, lines: [
            'Bread? HOT bread? And a Heal Potion? Through the letterbox. Careful. Girls, come here. Come HERE.',
            'She\'s drunk it. She\'s stopped coughing. They\'re sat round that loaf like it\'s a stove. It IS a stove.',
            'That\'s Rimewell Sharpe coming down the Row. The Cold-Warden. She checks that switched-off houses stay cold.',
          ],
        },
        hint: 'Pass 1 Heal Potion and the loaves through Sal Draycott\'s letterbox, No. 13 Crank Row',
      },
      { objective: { kind: 'duel', area: 'dynamo', foe: RIMEWELL }, hint: 'Face Cold-Warden Rimewell Sharpe outside No. 13' },
    ],
    complete: [
      'Rimewell wrote me up for heat loss. I asked her what from. She\'s still thinking. I\'ve framed the ticket.',
      'I\'m doing forty a night now, love, and every one goes out the back door glowing. Take a share of the till.',
    ],
    reward: { orbs: 9, coins: 75, potions: ['heal:b'], crate: 'treasure-common', also: ['keep:sweetbait:3', 'good:oil3:4'] },
  },

  // ── 3. Blood bait, and the thing behind wheel three ──────────────────
  {
    id: Q_CAGE, area: 'dynamo', name: 'Three Times Off', giver: 'dynamo-ada', skill: { id: 'fishing', at: 50 },
    offer: [
      'My brother Jory is in that cage. Three times switched off. At the Bell it takes him up the rails.',
      'To the Treadmill Galleries in the Crown Coil. Nobody I know has come back down.',
      'The lock\'s held by current, not a key. Mott keeps it. Talk to him? He knew our father.',
    ],
    accept: ['Be quick. The Bell rings when it rings. It doesn\'t wait for anybody.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'dynamo-mott', lines: [
            'I can\'t open it. Current holds the lock. It comes off wheel three, by circuit seven, and wheel three never stops.',
            'Well. It stopped once. Something the length of a door swam into it after another man\'s trout, and sat there.',
            'They got it out with a crane. It\'s back. It lies up under the grille and takes what\'s on other people\'s lines.',
            'If somebody got that off the bottom and into the wheel, the lock would let go. Shocking, how locks fail.',
          ],
        },
        hint: 'Ask Mott Earley, the turnkey, about the cage lock',
      },
      { objective: { kind: 'fish', fish: 'fish-turbine-trout', count: 2 }, hint: 'Catch 2 Turbine Trout in the Mill Race: what it likes to steal' },
      { objective: { kind: 'trade', what: 'craft:bloodbait', count: 1 }, hint: 'Make Blood Bait at a workbench (4 Storm Oil, 1 Bigfin)' },
      { objective: { kind: 'trade', what: 'snatcher@electricity', count: 1 }, hint: 'Hook a fish, let the Snatcher take it, and land the Snatcher (any water on Voltreach)' },
      {
        objective: {
          kind: 'talk', npc: 'dynamo-bram', lines: [
            'Is that… you landed the Door. Nineteen years I\'ve kept this race and I\'ve only ever had him to shout at.',
            'Into wheel three, is it? I didn\'t hear that. I\'m going to stand over here and not hear it. Mind your coat.',
            'There she goes. Hear that? It\'s a wheel stopping. I always thought I\'d hate it. And there goes circuit seven.',
          ],
        },
        hint: 'Show the Snatcher to Bram Sluice, who keeps wheel three',
      },
      { objective: { kind: 'duel', area: 'dynamo', foe: WIRROW }, hint: 'Stop Earthing-Sergeant Wirrow at the cage before he takes Jory up the rails' },
    ],
    complete: [
      'He\'s out. He\'s OUT. He walked out of the cage and sat down on the road and cried, and I sat with him.',
      'Mott signed the cage up the rails empty. And the Door got off the wheel and swam away, Bram says. Good.',
      'Here. It\'s what we saved to visit him. We won\'t need to now.',
    ],
    reward: { orbs: 11, coins: 90, also: ['keep:bloodbait:2', 'good:bigfin:1', 'stone:luck:2', 'marks:5'] },
  },

  // ── 4. A lamp that takes from nobody ─────────────────────────────────
  {
    id: Q_BELL, area: 'dynamo', name: 'The Brownout Bell', giver: 'dynamo-dunmore',
    requires: { courtReady: 'dynamo' }, skill: { id: 'fishing', at: 48 },
    offer: [
      'All five of his champions down, and he\'ll have heard it over the wires. He\'s pacing. He\'s always pacing.',
      'Before you go up to the hall, ask Ivy Faraday about him. On the treadwheel. She raised him, near enough.',
      'You could go up there and put his lights out. I\'d sooner you took him one. She\'ll know what I mean.',
    ],
    accept: ['Ivy first. Then up to the hall. He\'ll be at the door before you are. He always is.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'dynamo-ivy', lines: [
            'Volt was frightened of the dark. Terribly. He\'d sit up in bed all night with a lamp in each hand.',
            'His mother came once, to see why the nursery drew so much. She said, then never let it be dark. So he hasn\'t.',
            'I used to tell him there was a fish that shone till morning and took nothing from anybody. He never saw one.',
            'It has to be a fine one, dear. The common sort fade by four, and four is exactly when he wakes.',
          ],
        },
        hint: 'Ask Ivy Faraday on the treadwheel about the Prince',
      },
      { objective: { kind: 'trade', what: 'grade:gold@electricity', count: 1 }, hint: 'Land a fish of Gold grade or better on Voltreach (Gilded Bait helps)' },
      {
        objective: {
          kind: 'deliver', npc: 'dynamo-ottilie', item: 'fish-volt-herring', count: 3, lines: [
            'A night-light. With herring in it. For HIM. Forty years I\'ve wound cable, and nobody ever asked me for a lamp.',
            'Three round the glass, your gold one in the middle, a coil to hang it by. No plug. I keep looking for the plug.',
            'It\'s the first thing off my frame that isn\'t joined to anything. Go on, take it, before I get sentimental.',
          ],
        },
        hint: 'Bring 3 Volt Herring to Ottilie Spool, who will make the lamp',
      },
      {
        objective: {
          kind: 'talk', npc: 'dynamo-ivy', lines: [
            'Oh, it does shine. Look, it has a face. He\'d have liked that it has a face.',
            'Hang it under the Bell on your way. If he comes to see the lights go out, there\'ll be one that doesn\'t.',
            'He will fight you first, dear. He doesn\'t know how to do anything first but that.',
          ],
        },
        hint: 'Show Ivy Faraday the lamp',
      },
      { objective: { kind: 'prince', prince: 'volt' }, hint: 'Face Prince Volt at the Generator Hall' },
    ],
    complete: [
      'He came down at the hour and didn\'t ring it. He found your lamp under the bronze. He sat down and looked at it.',
      'Then he walked, WALKED, to the Ovenlight with it under his arm, and Bettony gave him a bun.',
      'Take the bell fund. It was for a new hammer. I think we\'ve done with hammers.',
    ],
    reward: { orbs: 14, coins: 140, crate: 'treasure-rare', also: ['keep:goldbait:2', 'good:pearl:3', 'marks:6'] },
  },
];
