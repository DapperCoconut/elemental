import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * The Superposition Court's quests, out of a well with two of everything in it. An eel with no eyelids reads a widow's meter, a boxed cat is
 * found by what he smells, a man who is two men proves it with a carp that is two carp, and a prince who was never one thing is handed a
 * fish that makes up its mind when it is held.
 */

export const Q_OFF = 'superposition-s-both-off';
export const Q_CAT = 'superposition-s-cat-crate';
export const Q_TWICE = 'superposition-s-twice';
export const Q_COLLAPSE = 'superposition-s-collapse';

// ── Who stands in the way ──────────────────────────────────────────────

const VANE: EncounterDef = {
  id: 'superposition-q-both-off-duel',
  court: 'superposition',
  name: 'Read as Short',
  foeName: 'Auditor Coulomb Vane',
  foeElement: 'electricity',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 760, y: 1700 },
  look: { body: 0xc0b8a8, accent: 0xc0703a, hat: 'helmet', traits: ['book', 'glasses', 'satchel'], size: 1.15, eye: 0xdff4ff },
  challenge: [
    'Observed by whom? An EEL. Eels are not on the Grid. Their looking does not count.',
    'The meter collapses to short. I have the switch here. Stand aside from the lady\'s door.',
    'Or stand in front of it, and I\'ll audit you instead.',
  ],
  beaten: ['…Paid. The ledger says paid. I wrote it. Why did I write it? Its looking counted, apparently.'],
  coins: 115,
};

const QUINT: EncounterDef = {
  id: 'superposition-q-probably-perch-duel',
  court: 'superposition',
  name: 'Odds Are',
  foeName: 'Odds-Clerk Marlo Quint',
  foeElement: 'fate',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: 'superposition-entangle',
  at: { x: 1000, y: 1420 },
  look: { body: 0xd0c4b0, accent: 0xcfa94e, hat: 'tophat', traits: ['book', 'glasses', 'cane'], size: 1.05, eye: 0xf4dc94 },
  challenge: [
    'Every fish in the well is the Grid\'s with a probability of nine in ten. I have it on my slate.',
    'One fish. Seen twice. Point nine each. One point eight fish owed. I\'ll take two and call it rounding.',
    'Or we can play it out, and see whose odds come in.',
  ],
  beaten: ['…The odds were very much against that. I shall rub out the slate. Both columns.'],
  coins: 115,
};

const HORA: EncounterDef = {
  id: 'superposition-q-twice-duel',
  court: 'superposition',
  name: 'At One Time',
  foeName: 'Census-Taker Hora Tally',
  foeElement: 'sand',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'superposition-tunnel',
  at: { x: 320, y: 590 },
  look: { body: 0xd8ccb8, accent: 0x7a5e22, hat: 'veil', traits: ['book', 'glasses'], size: 1.1, eye: 0xcfa94e },
  challenge: [
    'A census is a single moment, stranger. At one moment, a man is in one place. That is all a census is.',
    'Ambrose Twice was counted twice at the same moment. That is fraud, or a miracle. I don\'t do miracles.',
    'Step away from my post. I am about to make him one person again, and send the spare up.',
  ],
  beaten: ['…Two persons, both resident. In ink. I have never written that. My hand is shaking. Go away.'],
  coins: 115,
};

export const SUPERPOSITION_QUESTS: QuestDef[] = [
  // ── 1. A witness with no eyelids ─────────────────────────────────────
  {
    id: Q_OFF, area: 'superposition', name: 'Both Switched Off', giver: 'superposition-hesper',
    offer: [
      'Twice switched off. Third time I\'m earthed, and my meter reads paid and short at once.',
      'Probst says if anyone watches the meter all through the Brownout Bell, it has to pick one.',
      'I tried. I\'m eighty-one. I blinked. Would you ask him what counts as watching?',
    ],
    accept: ['Thank you. Probst is at the reading board, by the waystone. He chalks a column for each of me.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'superposition-probst', lines: [
            'Number Three? Paid in one state, short in the other. Unread, it\'s read as short. That\'s the rule.',
            'But observed at the Bell, a meter collapses. Whatever it shows then is what it was all along.',
            'It\'s the blinking that does for people. One blink, and you get both again. I\'ve never met a person who could.',
            'I said a person. I chose that word. The warden at the well might tell you why I chose it.',
          ],
        },
        hint: 'Ask Meterman Probst at the reading board how a meter is read',
      },
      {
        objective: {
          kind: 'talk', npc: 'superposition-fennick', lines: [
            'Fish don\'t blink. No eyelids. And nothing stares like an eel. It\'s all they\'ve got, socially.',
            'You can have one from here if you\'ve the eye for it. Two shadows to every fish. Only the real one leaves bubbles.',
            'If you haven\'t yet, any eel will do. They\'re in the race at Dynamo and off the quay at Terminus.',
            'Bring two. One eel is a rumour. Two eels is a witness and a signature.',
          ],
        },
        hint: 'Ask Fennick Lowe at the Quantum Well who never blinks',
      },
      { objective: { kind: 'fish', fish: 'fish-eel', count: 2 }, hint: 'Catch 2 Eels (the sea at Terminus and the Mill Race have them too)' },
      {
        objective: {
          kind: 'deliver', npc: 'superposition-hesper', item: 'fish-eel', count: 1, lines: [
            'In the jam jar, on the step, facing the meter. Oh, it is rude, isn\'t it. Look at it look.',
            'The needles are shaking. They don\'t like it. I don\'t like it. Good. Leave it there.',
          ],
        },
        hint: 'Set 1 Eel in front of Hesper Ket\'s meter on Lower Either Row',
      },
      {
        objective: {
          kind: 'deliver', npc: 'superposition-probst', item: 'fish-eel', count: 1, lines: [
            'Second witness. On the board, between the columns. Now it can see them both, and they can both see it.',
            'And there\'s the Bell. …Paid. Number Three, paid. Both needles, one reading. I\'ve waited thirty years to see that.',
            'Auditor Vane\'s on the Row with the switch. He won\'t like the eel. Go on. I\'ll mind it.',
          ],
        },
        hint: 'Give 1 Eel to Meterman Probst at the reading board, for the other column',
      },
      { objective: { kind: 'duel', area: 'superposition', foe: VANE }, hint: 'Stop Auditor Coulomb Vane switching off Hesper\'s house' },
    ],
    complete: [
      'Paid! And Vane wrote it in his own hand, with an eel looking at him. My door opened when I touched it.',
      'I\'ve put the eel in the bath. We\'ve an understanding. Here, it\'s what I had by for the third time.',
    ],
    reward: { orbs: 8, coins: 110, also: ['keep:groundbait:4', 'good:oil3:3'] },
  },

  // ── 2. Two shadows, one cat ──────────────────────────────────────────
  {
    id: Q_CAT, area: 'superposition', name: 'The Cat in the Crate', giver: 'superposition-quill', skill: { id: 'fishing', at: 46 },
    offer: [
      'They boxed Pounce. He was sitting on our meter when the Wardens came, so he went in with it.',
      'Felis says he\'s undecided now. In there or not in there. He IS in there. Cats are always in boxes.',
      'Tamsin made all the boxes. She\'ll know which. Will you find him? Please? He\'s ginger.',
    ],
    accept: ['Tamsin\'s at her bench in the Box Yard. She\'s big and she smells of sawdust. She\'s nice really.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'superposition-tamsin', lines: [
            'The ginger? Aye. Living things get the crates with air holes. I drill those big. Always have.',
            'There\'s forty of those out there, and I can\'t lift a lid. Opened is decided, and decided is billed.',
            'But nobody\'s made a rule about what you hold UP to an air hole. What does a cat want that it can\'t be sure of?',
          ],
        },
        hint: 'Ask Tamsin Hollow, the crate-wright, which crates have air holes',
      },
      { objective: { kind: 'trade', what: 'caught:superposition-well', count: 4 }, hint: 'Land 4 fish from the Quantum Well: cast at the shadow with bubbles over it' },
      { objective: { kind: 'fish', fish: 'fish-maybe-carp', count: 2 }, hint: 'Catch 2 Maybe Carp in the Quantum Well' },
      {
        objective: {
          kind: 'deliver', npc: 'superposition-tamsin', item: 'fish-maybe-carp', count: 2, lines: [
            'Pfff. A fish that\'s maybe there and a smell that definitely is. Right. First crate. Nothing. Second. Nothing.',
            'Third… hear that? That\'s a purr. That\'s a purr you could saw wood with. Bay four, bottom of the stack.',
            'And there\'s Felis, back from her dinner. She has the keys. She\'s seen the carp. Off you go, I\'m only a carpenter.',
          ],
        },
        hint: 'Bring 2 Maybe Carp to Tamsin Hollow in the Box Yard',
      },
      { objective: { kind: 'defeat', encounter: 'superposition-box' }, hint: 'Felis has the keys: beat Keeper Felis (Schrödinger\'s Box) in the Box Yard' },
    ],
    complete: [
      'POUNCE! Felis opened it herself, with her back to everybody, and he jumped straight at her face.',
      'He\'s only ONE cat. He\'s only ever been one. Here, this is my money box. It\'s not sealed, look.',
      'And Tamsin says have a crate. She checked it. There\'s no cat in this one.',
    ],
    reward: { orbs: 9, coins: 120, crate: 'item-common', also: ['keep:sweetbait:4', 'good:pearl:1'] },
  },

  // ── 3. The fish in the bath ──────────────────────────────────────────
  {
    id: Q_TWICE, area: 'superposition', name: 'The Man Who Is Twice', giver: 'superposition-ambrose', skill: { id: 'fishing', at: 50 },
    offer: [
      'One night the Observatory looked away from Number Nine, and in the morning there were two of me.',
      'The census says Ambrose Twice owes the Draw once, and is switched off thrice, so one of us goes up the Coil.',
      'I know we\'re both real. I can\'t prove it. Would you ask the other me? He\'s at the Twin Squares. He\'ll know.',
    ],
    accept: ['Don\'t tell him I sent you. He\'ll know anyway. He always knows what I\'d say. Usually first.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'superposition-ambrose-other', lines: [
            'He sent you? Of course he did. I\'d have sent you. Proof, is it? Come and look at my bath.',
            'Somebody lands a fish at the well and its double turns up in there. Eleven carp. I haven\'t washed since spring.',
            'So. Land one nobody could mistake. Big. Handsome. If its twin turns up in my bath, two of a thing can be real.',
            'And if it holds for a carp, it holds for me. I\'d want to be at least as real as a carp.',
          ],
        },
        hint: 'Find the other Ambrose Twice at the Twin Squares',
      },
      { objective: { kind: 'trade', what: 'chain@electricity', count: 1 }, hint: 'Fill a shoal\'s chain on Voltreach, so there are plenty to choose from' },
      { objective: { kind: 'trade', what: 'grade:gold@electricity', count: 1 }, hint: 'Land a fish of Gold grade or better on Voltreach' },
      { objective: { kind: 'fish', fish: 'fish-maybe-carp', count: 2 }, hint: 'Catch 2 Maybe Carp in the Quantum Well' },
      {
        objective: {
          kind: 'deliver', npc: 'superposition-ambrose-other', item: 'fish-maybe-carp', count: 1, lines: [
            'Hold him up. Scar on the left fin. Now look in the bath. Scar on the left fin. Same look on his face, too.',
            'That\'s two of one fish. Both wet. Both cross. I could cry. I think I am, and I expect he is too.',
            'Oh no. That\'s the Odds-Clerk at the gate with his slate. He bills by the fish, and he\'s just counted one twice.',
          ],
        },
        hint: 'Bring 1 Maybe Carp to the other Ambrose Twice, and compare it with the bath',
      },
      { objective: { kind: 'duel', area: 'superposition', foe: QUINT }, hint: 'Beat Odds-Clerk Marlo Quint by the gate' },
      { objective: { kind: 'duel', area: 'superposition', foe: HORA }, hint: 'Show the other carp to Census-Taker Hora Tally at the census post, and face her' },
    ],
    complete: [
      'Two persons, both resident! Hora wrote it herself. He came up the street and we waved. We can\'t touch.',
      'This is from both of us. We each put in half. So it\'s a whole. That\'s how it works, isn\'t it?',
      'And two Clock Potions. There was only the one, yesterday. I\'ve stopped asking.',
    ],
    reward: { orbs: 12, coins: 150, potions: ['clock:b', 'clock:b'], also: ['good:pearl:2', 'stone:yield:2', 'marks:5'] },
  },

  // ── 4. The fish that decides ─────────────────────────────────────────
  {
    id: Q_COLLAPSE, area: 'superposition', name: 'Collapse', giver: 'superposition-orr',
    requires: { courtReady: 'superposition' }, skill: { id: 'fishing', at: 54 },
    offer: [
      'All five of his keepers. His Highness watched from both halves of the house at once.',
      'He has not eaten. He has also eaten. I lay two places and clear one. I have done it for eleven years.',
      'Before you go in, ask Fennick about him. He sat on the well\'s rim as a boy. I think there was a fish.',
    ],
    accept: ['Fennick, at the well. Then come and knock. Once, please. If you knock twice he answers twice.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'superposition-fennick', lines: [
            'He was seven before they opened the cradle. Seven years, alive and not, in a box in the Coil.',
            'Then he came down here and sat on my rim and watched the ripples cross. I asked him what it was like in there.',
            'He said, "Like being everything, and nobody\'s." Seven. I went home and looked at my own lads all night.',
            'There\'s a perch in here with stripes that won\'t settle. Pick it up and they do. He only ever saw it in the water.',
          ],
        },
        hint: 'Ask Fennick Lowe at the Quantum Well about the Prince as a boy',
      },
      { objective: { kind: 'trade', what: 'craft:sweetbait', count: 1 }, hint: 'Make Sweet Bait at a workbench (2 Amber Oil, 2 Sweet Oil): it calls the rare ones' },
      { objective: { kind: 'fish', fish: 'fish-probability-perch', count: 1 }, hint: 'Catch 1 Probability Perch in any water of Voltreach (throw Sweet Bait with B)' },
      {
        objective: {
          kind: 'deliver', npc: 'superposition-eigen', item: 'fish-probability-perch', count: 1, lines: [
            'Oh, don\'t put it down! Look at the stripes. It was every perch it could be, and now it\'s that one.',
            'I\'ve a bowl. Everything on my shelves is two things until you buy it. This one you can have for nothing.',
            'Carry it with your hand in the water. It likes to be sure. Don\'t we all, my dear.',
          ],
        },
        hint: 'Bring the Probability Perch to Ottilie Eigen at her kiosk, who has a bowl for it',
      },
      {
        objective: {
          kind: 'talk', npc: 'superposition-orr', lines: [
            'For His Highness? A perch. One perch. I shall lay one place.',
            'He has seen it from the window. Both windows. He asked which one it was. I said, "That one, sir."',
            'He has never been told that about anything. He is coming down. I would stand back from the step.',
          ],
        },
        hint: 'Take the bowl to Either Orr at the House of Both',
      },
      { objective: { kind: 'prince', prince: 'both' }, hint: 'Face Prince Both at the House of Both' },
    ],
    complete: [
      'He is one. Just the one. He is sitting on the step with his hand in the bowl, and he is crying.',
      'He says it is the first time he has known what he feels. I asked what. He said, "This one."',
      'Take the household purse. He wants it spent. The perch is staying.',
    ],
    reward: { orbs: 14, coins: 160, crate: 'treasure-rare', also: ['keep:nightbait:3', 'stone:xp:2', 'marks:6'] },
  },
];
