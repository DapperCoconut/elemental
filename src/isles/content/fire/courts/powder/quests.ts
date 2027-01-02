import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * The Powder Court's quests, most of them underground. The garrison is quietly on the people's side: wet powder, an old gunner's stolen lanyard
 * and a signal nobody will admit to reading, a boy who wants one proper bang, and another boy hiding in a crater.
 */

export const Q_WET = 'powder-s-wet';
export const Q_LANYARD = 'powder-s-lanyard';
export const Q_BANG = 'powder-s-bang';
export const Q_DESERTER = 'powder-s-deserter';

// ── Who stands in the way ──────────────────────────────────────────────

const CINDRY: EncounterDef = {
  id: 'powder-wet-powder-duel',
  court: 'powder',
  name: 'The Match Test',
  foeName: 'Proof-Master Cindry',
  foeElement: 'fire',
  difficulty: 2,
  gimmick: '',
  at: { x: 990, y: 500 },
  look: { body: 0xd8a070, accent: 0x8a2a1a, hat: 'tophat', traits: ['glasses', 'lantern'], size: 1.05 },
  challenge: [
    'Damp salt on your boots, and the north wall weeping. Somebody\'s been watering the King\'s powder.',
    'Every keg gets the match, stranger. You\'ll do for a start. Hold still and see if you catch.',
  ],
  beaten: ['Out. My match is out. …The north wall can keep its weather. I never came round here.'],
  coins: 40,
};

const LARKSPUR: EncounterDef = {
  id: 'powder-lanyard-duel',
  court: 'powder',
  name: 'Younger Ears',
  foeName: 'Gunner Larkspur',
  foeElement: 'sound',
  difficulty: 2,
  gimmick: '',
  at: { x: 1150, y: 300 },
  look: { body: 0xe0b890, accent: 0xa3262a, hat: 'helmet', traits: ['scarf', 'tool'], size: 0.95 },
  challenge: [
    'That\'s the north-gun lanyard. The Prince gave those guns to me. Younger ears, he said.',
    'The cord comes with the guns. Hand it over, or I\'ll show you how loud young ears can make it.',
  ],
  beaten: ['Ringing. Everything\'s ringing. …Keep the cord. Tell the old man the third gun still pulls left.'],
  coins: 40,
};

const GLINT: EncounterDef = {
  id: 'powder-semaphore-duel',
  court: 'powder',
  name: 'Read and Report',
  foeName: 'Signal-Ensign Glint',
  foeElement: 'light',
  difficulty: 2,
  gimmick: '',
  at: { x: 1300, y: 520 },
  look: { body: 0xe8d0b0, accent: 0x2f4f8f, hat: 'tricorn', traits: ['glasses', 'book'], size: 0.95 },
  challenge: [
    'H. E. L. P. F. R. E. E. … Cracked it. The keep will want this in writing, with the boy\'s name on top.',
    'You\'re in my light. Step aside, or I\'ll flash you a message of my own.',
  ],
  beaten: ['My glass is cracked. My codebook is in the moat. …I read nothing. Clear skies, no signal.'],
  coins: 40,
};

const GALL: EncounterDef = {
  id: 'powder-hardtack-duel',
  court: 'powder',
  name: 'Off the Books',
  foeName: 'Surgeon-Major Gall',
  foeElement: 'slime',
  difficulty: 2,
  gimmick: '',
  at: { x: 1660, y: 830 },
  look: { body: 0xc8b090, accent: 0x3a4a2a, hat: 'tophat', traits: ['glasses', 'satchel'], size: 1.1 },
  challenge: [
    'Remedies? In MY barracks? The men are on a strict course of hardtack and discipline.',
    'Stand aside. That bottle goes in the moat, and you go on the sick list.',
  ],
  beaten: ['…Prescribe yourself whatever you like. I\'ll be in the infirmary. Lying down.'],
  coins: 40,
};

const SCRITCH: EncounterDef = {
  id: 'powder-big-bang-duel', court: 'powder', name: 'Strike Anywhere', foeName: 'Matchwright Scritch',
  foeElement: 'friction', difficulty: 2, gimmick: '',
  at: { x: 1360, y: 1000 },
  look: { body: 0xe0c090, accent: 0x9a1a1a, hat: 'beanie', traits: ['satchel', 'glasses'], size: 0.95 },
  challenge: [
    'Heard a bang. Lovely bang. Not one of mine, and every bang in this fort is one of mine.',
    'Who sold you the match? Never mind. I\'ll take it out of your eyebrows.',
  ],
  beaten: ['Struck out. That\'s a match joke. Nobody ever laughs.'],
  coins: 40,
};

export const POWDER_QUESTS: QuestDef[] = [
  // ── 1. The first time down a mine ───────────────────────────────────
  {
    id: Q_WET, area: 'powder', name: 'Wet Powder', giver: 'powder-wadding',
    offer: [
      'Prince Fuse wants forty kegs by week\'s end. Dry, mind. He tests every one with a match.',
      'I make honest kegs. What goes in them is the King\'s business. But a keg can leak, can\'t it?',
      'Saltpetre out of the Lode comes up damp. Dig me some, and don\'t you dare let it dry. Quietly, now.',
    ],
    accept: [
      'The mine mouth is under the bank, past the sandbags on the east road. Hit the pale lumps till they give.',
      'Don\'t let the Quartermaster see you carrying wet saltpetre. He counts everything, even sins.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'mined:saltpetre', count: 6 }, hint: 'Dig 6 Saltpetre in the Powder Lode, under the bank south of the east road' },
      {
        objective: {
          kind: 'deliver', npc: 'powder-dobbin', item: 'good:saltpetre', count: 4, lines: [
            'Saltpetre? Wet? I\'ve seen nothing. I count kegs, not puddles.',
            'Tell Mother Wadding the damp corner of my store is the one by the north wall. That was a weather report.',
            'And get yourself a proper pick. Brasslode and clinker, at the workbench. That one\'s a spoon.',
          ],
        },
        hint: 'Take 4 Saltpetre to Quartermaster Dobbin, quietly',
      },
      { objective: { kind: 'trade', what: 'mined:brasslode', count: 8 }, hint: 'Dig 8 Brasslode in the Powder Lode (keep any Clinker too)' },
      { objective: { kind: 'trade', what: 'craft:pickaxe', count: 1 }, hint: 'Make a better Pickaxe at any workbench (8 Brasslode, 6 Clinker)' },
      { objective: { kind: 'trade', what: 'guard:powder:3', count: 1 }, hint: 'Beat Old Touchhole, who lives on floor 3 of the Lode' },
      {
        objective: {
          kind: 'talk', npc: 'powder-dobbin', lines: [
            'You\'ve met Old Touchhole, then. He was here before the fort. He thinks we\'re his attic.',
            'Every keg\'s sat in the wet now, and the count\'s still forty. I\'m very proud of that count.',
            'Only, Proof-Master Cindry has just gone round the north wall with a match. If he finds the damp, we all hang.',
          ],
        },
        hint: 'Go back to Quartermaster Dobbin',
      },
      { objective: { kind: 'duel', area: 'powder', foe: CINDRY }, hint: 'Stop Proof-Master Cindry from testing the damp kegs (behind the Quartermastery)' },
    ],
    complete: [
      'The north wall? The old goat. He\'s been wetting them himself for a year, then.',
      'And you put out Cindry\'s match? Forty kegs, and not one will catch. The Prince will blame the moat. Here.',
    ],
    reward: { orbs: 4, coins: 50, also: ['keep:keg:3', 'good:cinderglass:2'] },
  },

  // ── 2. The lanyard, and the flags ───────────────────────────────────
  {
    id: Q_LANYARD, area: 'powder', name: 'Younger Ears', giver: 'powder-brisket',
    offer: [
      'Forty years I fired the north guns. Then Hask came and said the Prince wanted "younger ears".',
      'She took my firing lanyard. Red cord, brass toggle. Wears it off her belt like a scalp.',
      'Beat her on the ridge and custom says she hands it back. Gunner\'s custom. Older than kings.',
    ],
    accept: ['Go on, then. Mind the third gun. It pulls left.'],
    stages: [
      { objective: { kind: 'defeat', encounter: 'powder-cannon-ridge' }, hint: 'Beat Gunnery-Sergeant Hask on Cannon Ridge' },
      {
        objective: {
          kind: 'talk', npc: 'powder-brisket', lines: [
            'The cord\'s here. Where\'s the toggle? ...Forty years of brass, and she drops it down the AIR SHAFT?',
            'Then it\'s landed on the moles. Nothing that shiny stays on the floor. The big one will have it in his nest.',
            'There are black stripes in the walls on the way. Follow one to its end. There\'s always something worth the walk.',
          ],
        },
        hint: 'Take the cord back to Old Gunner Brisket',
      },
      { objective: { kind: 'trade', what: 'vein@fire', count: 1 }, hint: 'Follow a vein to its end in the Powder Lode (Mining 5)' },
      { objective: { kind: 'trade', what: 'guard:powder:6', count: 1 }, hint: 'Beat Old Touchhole again, on floor 6 of the Lode, for the brass toggle' },
      { objective: { kind: 'duel', area: 'powder', foe: LARKSPUR }, hint: 'Gunner Larkspur wants the lanyard too. Beat them by the North Gate' },
      {
        objective: {
          kind: 'talk', npc: 'powder-pim', lines: [
            'Brisket sent you? But he\'s never said a word to me. I\'ve flown HELP FREE COURT all week and nobody answers.',
            'He READ it? All week? He says the old gunners will stand when it\'s time? He could have WAVED.',
            'Oh no. The new Signal-Ensign has a glass and a codebook. If Brisket can read my flags, so can Glint.',
          ],
        },
        hint: 'Brisket has a message for Ensign Pim, by the signal mast: "I read you"',
      },
      { objective: { kind: 'duel', area: 'powder', foe: GLINT }, hint: 'Stop Signal-Ensign Glint before the flags are reported (road to the keep)' },
    ],
    complete: [
      'Toggle and all. It\'s got tooth marks. Well, so have I.',
      'And young Larkspur came for it? Then there\'s a gunner learned it\'s worth fighting for.',
      'The lad\'s just run up READ YOU, twice, upside down. He\'s happy. Keep something of mine.',
    ],
    reward: { orbs: 6, coins: 60, potions: ['damage:b'], also: ['good:smallheart:1', 'keep:keg:4'] },
  },

  // ── 3. Three in one ─────────────────────────────────────────────────
  {
    id: Q_BANG, area: 'powder', name: 'One Big Bang', giver: 'powder-hobb',
    requires: { questDone: Q_WET }, skill: { id: 'mining', at: 12 },
    offer: [
      'I carry kegs all day and I\'ve never once been let to light one. Not ONE.',
      'You can go down the Lode, though! Nobody\'s watching down there! You could blow up ANYTHING!',
      'Three lumps of ore in one keg pays double. That\'s SCIENCE. Tell me what it sounds like!',
    ],
    accept: [
      'Our barrels go off too, the ones down there! One good knock! And then RUN!',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'blast3@fire', count: 3 }, hint: 'Three times over, break 3 ore or more with one keg in the Lode (G throws one)' },
      { objective: { kind: 'trade', what: 'eater@fire', count: 1 }, hint: 'Something down there eats ore. Burst an Ore Eater in the Lode' },
      {
        objective: {
          kind: 'deliver', npc: 'powder-tamp', item: 'good:eaterhide', count: 1, lines: [
            'Hobb sent you with this? Hobb has no eyebrows. Hobb has been practising.',
            'It will do, though. Eater hide doesn\'t burn. I\'ll have an apron and a pair of very small gloves out of it.',
            'Could you boil me something for the boy\'s hands as well? Before the Surgeon-Major prescribes him a march.',
          ],
        },
        hint: 'Take an Eater Hide to Sister Tamp by the barracks',
      },
      {
        objective: {
          kind: 'deliver', npc: 'powder-tamp', item: 'potion-heal', count: 1, lines: [
            'Good and cold. Hold still, Hobb. He isn\'t here, I\'m practising.',
            'Oh, no. Surgeon-Major Gall smelled the bottle. He says "no remedies off the books". Please, keep him off it.',
          ],
        },
        hint: 'Bring Sister Tamp a Heal Potion (any workbench)',
      },
      { objective: { kind: 'duel', area: 'powder', foe: GALL }, hint: 'Keep Surgeon-Major Gall off Sister Tamp\'s bottles (east road)' },
      { objective: { kind: 'trade', what: 'guard:powder:9', count: 1 }, hint: 'Beat Old Touchhole on floor 9 of the Lode. Kegs help' },
      { objective: { kind: 'duel', area: 'powder', foe: SCRITCH }, hint: 'Stop Matchwright Scritch on the parade road' },
    ],
    complete: [
      'THREE? In ONE? Three TIMES? What did it sound like? Do it with your mouth. Do it AGAIN.',
      'I\'ve got gloves now. Sister Tamp says I can light one when I\'m nine. I\'m nine in FEBRUARY.',
      'I found this down a cannon. I wasn\'t supposed to be down the cannon.',
    ],
    reward: { orbs: 6, coins: 60, potions: ['blast:l', 'heal:b'], also: ['keep:keg:6', 'stone:fast:1'] },
  },

  // ── 4. Desertion ────────────────────────────────────────────────────
  {
    id: Q_DESERTER, area: 'powder', name: 'Desertion', giver: 'powder-ash',
    offer: [
      'Don\'t shout. I\'m not here. I\'m a crater.',
      'I ran from the Minefield Drill. Ironsides sends the new lads across first, to "find" the mines.',
      'My name\'s on the Prince\'s list now. Beat Ironsides and the drill stops. And... tell my mum I\'m alive?',
    ],
    accept: ['She\'s the cooper, Mother Wadding. Don\'t say where I am. She\'ll come and box my ears.'],
    stages: [
      { objective: { kind: 'defeat', encounter: 'powder-minefield' }, hint: 'Beat Sapper Ironsides at the Minefield Drill' },
      {
        objective: {
          kind: 'talk', npc: 'powder-wadding', lines: [
            'He\'s ALIVE? That daft, beautiful boy.',
            'And living in a hole! With the range firing over it! It wants shoring up, and a lid. I\'ll make the lid.',
            'Clinker for the walls. It\'s ugly and it doesn\'t fall down. Same as his father.',
          ],
        },
        hint: 'Tell Mother Wadding her son is alive',
      },
      { objective: { kind: 'trade', what: 'mined:clinker', count: 12 }, hint: 'Dig 12 Clinker in the Powder Lode' },
      {
        objective: {
          kind: 'deliver', npc: 'powder-ash', item: 'good:clinker', count: 8, lines: [
            'You told her. Was she angry? Was she crying? Don\'t tell me. I\'ll cry too.',
            'It\'s got walls now. And a lid, with a handle, and my name burned on the inside where nobody sees. That\'s Mum.',
            'I can stay here till the Prince falls. It\'s only, could he fall soon? The lid\'s very heavy.',
          ],
        },
        hint: 'Take 8 Clinker to Ash, in the crater at the far end of the range',
      },
      { objective: { kind: 'prince', prince: 'fuse' }, hint: 'Bring down Prince Fuse. The list burns with him' },
    ],
    complete: [
      'The Prince is down? Then the list is just paper.',
      'I\'m going home. Mum\'s going to box my ears, and I\'m going to let her. Thank you.',
      'Keep what\'s in the hole. I found it while I was digging. You don\'t get that on parade.',
    ],
    reward: { orbs: 6, coins: 50, also: ['good:smallheart:1', 'stone:luck:1', 'marks:5'] },
  },
];
