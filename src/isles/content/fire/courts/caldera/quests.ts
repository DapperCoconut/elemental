import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * Four stories from the crater floor: a crew short of its count, an angler who will not be told that lava has no fish in it, a sulphur-reader
 * with a theory about the Prince, and the overseer who finally asks for the thing everyone wants.
 */

export const Q_COUNT = 'caldera-s-count';
export const Q_HOOKED = 'caldera-s-hooked';
export const Q_VENTS = 'caldera-s-vents';
export const Q_BEDROCK = 'caldera-s-bedrock';

// ── Who stands in the way ──────────────────────────────────────────────

const FLINTWHISTLE: EncounterDef = {
  id: 'caldera-quota-duel',
  court: 'caldera',
  name: 'Short Count',
  foeName: 'Gaffer Flintwhistle',
  foeElement: 'crystal',
  difficulty: 4,
  gimmick: '',
  at: { x: 560, y: 1240 },
  look: { body: 0x4a3e5a, accent: 0x2c2440, hand: 0x8a7aa8, hat: 'helmet', traits: ['brand', 'tool', 'pipe'], size: 1.1, eye: 0xc9b8ff },
  challenge: [
    'Pell\'s crew, full tally? Then my crew eats half rations. I have counted on that cart for weeks.',
    'Those chunks were off MY face. Rhyo threw them. Hand me the chit and walk on.',
  ],
  beaten: ['Fine. Full rations for everyone, then. Do not tell my crew I said that was fair.'],
  coins: 65,
};

const RIME: EncounterDef = {
  id: 'caldera-waterboy-duel',
  court: 'caldera',
  name: 'Frozen Rights',
  foeName: 'Bucket-Bailiff Rime',
  foeElement: 'ice',
  difficulty: 4,
  gimmick: '',
  at: { x: 1110, y: 1610 },
  look: { body: 0x7a96b0, accent: 0x2e4256, hand: 0xcfe6f5, hat: 'cap', traits: ['satchel', 'book'], size: 1.05, eye: 0xdff2ff },
  challenge: [
    'Tull lost the cloud. He did not lose the rights. Every drop in that trough is on my ledger.',
    'If it will not stay sold, it can stay frozen. Stand aside while I put a lid on it.',
  ],
  beaten: ['The ice is melting into the trough. I suppose that is on the ledger too. Free.'],
  coins: 65,
};

const MOTT: EncounterDef = {
  id: 'caldera-hooked-duel',
  court: 'caldera',
  name: 'Poacher\'s Due',
  foeName: 'Hookjaw Mott',
  foeElement: 'hunt',
  difficulty: 4,
  gimmick: '',
  at: { x: 1390, y: 960 },
  look: { body: 0x6a4a34, accent: 0x3a2e22, hand: 0x4a3426, hat: 'hood', traits: ['rod', 'satchel', 'eyepatch'], size: 1.05, eye: 0xffb347 },
  challenge: [
    'That is an eel on your hook. The Prince\'s cook pays a week\'s water for an Ember Eel.',
    'I have been tracking that fish since spring. You just pulled it out from under me. Hand it over.',
  ],
  beaten: ['Keep it. Tell Ferro he still owes me a rod. He knows which one.'],
  coins: 65,
};

const SUET: EncounterDef = {
  id: 'caldera-fights-back-duel', court: 'caldera', name: 'Kitchen Property', foeName: 'Larder-Master Suet',
  foeElement: 'oil', difficulty: 4, gimmick: '',
  at: { x: 1600, y: 580 },
  look: { body: 0xd8b8a0, accent: 0x5a2a1a, hand: 0xe8c8b0, hat: 'cap', traits: ['apron', 'tool'], size: 1.3 },
  challenge: [
    'A fish that size is a banquet. The keep has first call on banquets.',
    'My pan is hot, and you are standing between it and supper.',
  ],
  beaten: ['The pan has gone cold. Eat it yourself, then. See if I care.'],
  coins: 65,
};

const VELL: EncounterDef = {
  id: 'caldera-omens-duel',
  court: 'caldera',
  name: 'Unsaid',
  foeName: 'Hushwarden Vell',
  foeElement: 'silence',
  difficulty: 4,
  gimmick: '',
  at: { x: 1300, y: 600 },
  look: { body: 0x3a3640, accent: 0x1f1d24, hand: 0x2a2630, hat: 'hood', traits: ['mask', 'brand'], size: 1.0, eye: 0xb8b0c8 },
  challenge: [
    'The keep has heard what you have been sniffing at. Readings about the Prince cracking.',
    'Those words do not reach the sulphur-reader. Nothing reaches her. That is my whole job.',
  ],
  beaten: ['Say it, then. Say it loud. He will hear it from you before he hears it from me.'],
  coins: 65,
};

const GRUDD: EncounterDef = {
  id: 'caldera-heir-duel',
  court: 'caldera',
  name: 'Last Cart',
  foeName: 'Cartmaster Grudd',
  foeElement: 'metal',
  difficulty: 4,
  hpMult: 1.1,
  gimmick: '',
  at: { x: 1150, y: 1380 },
  look: { body: 0x5a5a62, accent: 0x2a2626, hand: 0x8a8a94, hat: 'helmet', traits: ['brand', 'tool', 'beard'], size: 1.25, eye: 0xff8a3a },
  challenge: [
    'Prince down or not, the Kiln is owed its blocks. The cart goes up at the bell. It always goes up.',
    'Someone rides it, if the quota is short. Today the quota is everybody. Out of the road.',
  ],
  beaten: ['The axle is cracked. Huh. Eleven years, and I never once thought the cart could just... stop.'],
  coins: 65,
};

export const CALDERA_QUESTS: QuestDef[] = [
  // ── 1. Short ────────────────────────────────────────────────────────
  {
    id: Q_COUNT, area: 'caldera', name: 'Short Count', giver: 'caldera-pell',
    offer: [
      'My crew is five blocks short. Short crews get a cart ride up to the Kiln door.',
      'They are hungry. But there is a line in the rules: the keep will take fish against the count.',
      'One bucket, one block. Nobody has ever done it. Who up here has a fish? But you, I can smell the sea on you.',
    ],
    accept: ['Bless you. Sprats, off the pier at Emberport. And do not try the lake. That is a different sort of fishing.'],
    stages: [
      { objective: { kind: 'trade', what: 'caught:emberport-sea', count: 6 }, hint: 'Catch 6 fish off the piers in Emberport (Sal Gudgeon sells rods)' },
      {
        objective: {
          kind: 'deliver', npc: 'caldera-clinker', item: 'fish-cinder-sprat', count: 3, lines: [
            'What is this. This is a bucket. ...Rule nineteen. I wrote rule nineteen. I did not think anybody had read it.',
            'Fine. Tally stands. Nobody rides the cart today.',
            'Mind Gaffer Flintwhistle on the camp road. A short crew means double rations for his.',
          ],
        },
        hint: 'Have Overseer Clinker at the quarry count 3 Cinder Sprats',
      },
      { objective: { kind: 'duel', area: 'caldera', foe: FLINTWHISTLE }, hint: 'Get past Gaffer Flintwhistle on the camp road below the west bridge' },
      {
        objective: {
          kind: 'talk', npc: 'caldera-wren', lines: [
            'Pell\'s crew gets supper! But it\'s salt fish and there\'s no WATER. I carry the buckets. They come back lighter.',
            'The trough by the forge used to fill with rain. Then Rainmaker Tull taught the cloud to follow him about.',
            'If somebody beat him, the cloud could go home! Joss says so! Joss says "probably"!',
          ],
        },
        hint: 'Tell Wren, the water runner, that Pell\'s crew is eating tonight',
      },
      { objective: { kind: 'defeat', encounter: 'caldera-cooling-rain' }, hint: 'Beat Rainmaker Tull (Cooling Rain)' },
      { objective: { kind: 'duel', area: 'caldera', foe: RIME }, hint: 'Stop Bucket-Bailiff Rime from freezing the rain trough, south of the forge' },
    ],
    complete: [
      'Supper, AND something to drink with it. Wren is standing in the trough with both boots on.',
      'First full tally in a month. Here, the crew pooled what we had. It is not much. It is everything.',
    ],
    reward: { orbs: 5, coins: 70, also: ['good:pearl:1', 'good:oil1:6'] },
  },

  // ── 2. Lava ─────────────────────────────────────────────────────────
  {
    id: Q_HOOKED, area: 'caldera', name: 'Hooked on Fire', giver: 'caldera-ferro',
    skill: { id: 'fishing', at: 15 },
    offer: [
      'People say you cannot fish lava. People say a lot of things right before I prove them wrong.',
      'You need a rod that will not melt, or a Cinder Line on one that will. Oil and a pearl, at any workbench.',
      'Bring in two Slag Carp, then something with real teeth. I will make it worth it.',
    ],
    accept: [
      'The line heats while you pull. When it glows, let it cool. Like blowing on soup, if the soup hated you.',
      'And watch for Hookjaw Mott. He poaches for the keep kitchen, and he can smell an eel on a line.',
    ],
    stages: [
      { objective: { kind: 'fish', fish: 'fish-slag-carp', count: 2 }, hint: 'Catch 2 Slag Carp in the Caldera Lake (needs a Cinder Line or a heatproof rod)' },
      { objective: { kind: 'fish', fish: 'fish-ember-eel', count: 1 }, hint: 'Catch 1 Ember Eel in the Caldera Lake' },
      { objective: { kind: 'duel', area: 'caldera', foe: MOTT }, hint: 'Hookjaw Mott wants the eel. Beat him on the jetty road' },
      {
        objective: {
          kind: 'deliver', npc: 'caldera-ferro', item: 'fish-ember-eel', count: 1, lines: [
            'An eel! Look at those teeth. Forty years, and you are the second I have seen land one.',
            'The first was me. ...Now look past the jetty. The wide shadow. That one is not coming up to be eaten.',
            'Hook one of those and it drags you to the shore and settles it there. I am too old to be settled.',
          ],
        },
        hint: 'Bring Ferro an Ember Eel, at the jetty',
      },
      { objective: { kind: 'trade', what: 'fishfight', count: 1 }, hint: 'Hook one of the big ones and win the fight when it comes ashore' },
      { objective: { kind: 'duel', area: 'caldera', foe: SUET }, hint: 'Beat Larder-Master Suet, who wants it for a banquet, on the lake road' },
    ],
    complete: [
      'You beat it with your HANDS? I tell people that story about me, and in mine I had a harpoon.',
      'The rod is mine. Was. Clinker and wire. Ugly, and it has never once burned. Go, before I change my mind.',
    ],
    reward: { orbs: 6, coins: 110, potions: ['burning:b'], also: ['rod:rod-clinker', 'stone:fast:1'] },
  },

  // ── 3. What the fish saw ────────────────────────────────────────────
  {
    id: Q_VENTS, area: 'caldera', name: 'What the Vents Say', giver: 'caldera-ysolde',
    requires: { questDone: Q_HOOKED }, skill: { id: 'fishing', at: 25 },
    offer: [
      'The vents talk, if you can stand the smell. I have been listening for nine years.',
      'They say the Prince is hollow. Glass on the outside, fire on the in. They say he cracks when he boils over.',
      'I cannot go to the Prince with gossip. But there is a ray in that lake with a back of cooled glass.',
    ],
    accept: ['Glassback. Bring it to me whole. I do not want to eat it. I want to ask it something.'],
    stages: [
      { objective: { kind: 'trade', what: 'lava', count: 5 }, hint: 'Land 5 fish out of the Caldera Lake, and watch what the heat does' },
      { objective: { kind: 'fish', fish: 'fish-glassback-ray', count: 1 }, hint: 'Catch 1 Glassback Ray in the Caldera Lake (a wide shadow, and a strong one)' },
      {
        objective: {
          kind: 'deliver', npc: 'caldera-ysolde', item: 'fish-glassback-ray', count: 1, lines: [
            'Hold it to the light. There. See the cracks? It split itself every time it got hot, and healed.',
            'Glass over fire. It does not break when you hit it. It breaks when it is too hot to be glass.',
            'The high vents keep time for this whole mountain. I need their beat. Surtr will not want you to have it.',
          ],
        },
        hint: 'Bring the Glassback Ray to Ysolde, the sulphur-reader',
      },
      { objective: { kind: 'defeat', encounter: 'caldera-eruption-clock' }, hint: 'Beat Ventkeeper Surtr at the high vents (Eruption Clock)' },
      { objective: { kind: 'trade', what: 'grade:silver@fire', count: 2 }, hint: 'Land 2 fish of silver grade or better on Brandmark. Ysolde wants the reading twice' },
      { objective: { kind: 'duel', area: 'caldera', foe: VELL }, hint: 'Hushwarden Vell will not let the reading reach Ysolde. Beat him below the keep road' },
    ],
    complete: [
      'The keep sent a hush after you? Then it is true. The ray says: it breaks for its own heat.',
      'Surtr\'s clock says: wait, and it will open on its own.',
      'So when the Prince boils over, wait for the crack. Then hit him. Take this. It is good for timing.',
    ],
    reward: { orbs: 6, coins: 90, potions: ['clock:b'], crate: 'treasure-rare', also: ['good:pearl:3', 'stone:luck:1'] },
  },

  // ── 4. The last cart ────────────────────────────────────────────────
  {
    id: Q_BEDROCK, area: 'caldera', name: 'Break the Bedrock', giver: 'caldera-clinker',
    requires: { courtReady: 'caldera' },
    offer: [
      'You have beaten every champion in the crater. Even the golem. Even Surtr\'s clock.',
      'I have counted blocks for that man for eleven years. I counted the carts, too. Every one.',
      'I would like, very much, to stop counting. Go up to the keep and break him.',
    ],
    accept: ['Tell Pell first. Quietly. I will keep the tally board here. If you come back, I am going to burn it.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'caldera-pell', lines: [
            'Clinker said that? CLINKER? Say it again. Slowly. I want to remember what my face did.',
            'When the bell stops, we put the picks down. All at once. But some of mine can hardly stand.',
            'Something for their hands and their backs. Then they will stand.',
          ],
        },
        hint: 'Tell Pell Greywick, in the forge camp, what Clinker asked',
      },
      {
        objective: {
          kind: 'deliver', npc: 'caldera-pell', item: 'potion-heal', count: 2, lines: [
            'One each side of the camp, a mouthful a head. Old Joss is doing a little dance. Look away.',
            'We are ready. We have been ready eleven years. Go and stop that bell.',
          ],
        },
        hint: 'Bring Pell 2 Heal Potions for the crews',
      },
      { objective: { kind: 'prince', prince: 'basalt' }, hint: 'Defeat Prince Basalt at his keep' },
      {
        objective: {
          kind: 'talk', npc: 'caldera-ashlock', lines: [
            'His lock has gone dark. I saw it go. The picks went down a moment after. You could hear it STOP.',
            'But I keep the door, and I know the hour. Somebody is still harnessing the cart. Listen. That is the axle.',
          ],
        },
        hint: 'Ask Doorwarden Ashlock, at the Kiln door, whether the lock went dark',
      },
      { objective: { kind: 'duel', area: 'caldera', foe: GRUDD }, hint: 'Stop Cartmaster Grudd from running the last quota cart (processional road)' },
    ],
    complete: [
      'Grudd\'s cart is in the ditch and Pell is shouting "picks DOWN" across the camp. Nobody cuts for the Kiln.',
      'The board burns. Eleven years of marks, gone up in a minute. I am crying and laughing. Both.',
      'There is one door left in this crater. Up on the rim. I do not envy you it.',
    ],
    reward: { orbs: 7, coins: 120, crate: 'treasure-rare', also: ['marks:6'] },
  },
];
