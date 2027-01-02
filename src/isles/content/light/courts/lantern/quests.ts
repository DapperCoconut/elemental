import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * The Lantern Court's four stories, all of them on or under the lake, and all of them somebody asking for a little dark. In order they
 * teach it: still water that empties if you cast too close (Hesper), a fish worth being patient for (Nell), the spirits, who carry
 * what is said to them (Isolde), and the oil the whole court burns, which ends at the Prince (Amice).
 */

const DOCKET: EncounterDef = {
  id: 'lantern-q-wire-nine-duel',
  court: 'lantern',
  name: 'Filed in Triplicate',
  foeName: 'Wire-Registrar Quill Docket',
  foeElement: 'paper',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1480, y: 1400 },
  look: { body: 0xe4d8c4, accent: 0x5a4430, hat: 'tophat', traits: ['book', 'glasses', 'satchel'], size: 1.05, eye: 0xf0d68a },
  challenge: [
    'A lantern hangs where the register says it hangs. If the register says Nine, it is Nine.',
    'A tag off the wire is government property. A tag in a stranger\'s pocket is theft.',
    'Hand them over and I will file the matter. In triplicate. Under "closed".',
  ],
  beaten: ['…Transfer approved. Wire Two. I shall write that the register was always right. It was resting.'],
  coins: 120,
};
const MERE: EncounterDef = {
  id: 'lantern-q-empty-boat-duel',
  court: 'lantern',
  name: 'One Light Short',
  foeName: 'Lake-Warden Sallow Mere',
  foeElement: 'depths',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'lantern-lantern-lake',
  at: { x: 1040, y: 960 },
  look: { body: 0xb8c4c8, accent: 0x2f4a5c, hat: 'souwester', traits: ['lantern', 'book'], size: 1.15, eye: 0x9fd8ff },
  challenge: [
    'Two hundred and six lights on the lake at noon. Two hundred and five now. I count them every hour.',
    'A light let go into the deep is a soul lost to the dark. That is the law. The child knows the law.',
    'Into the shallows. If you want her light so badly, fish it back out.',
  ],
  beaten: ['…Two hundred and five. I shall write that one sank. Lanterns sink. It happens. Leave the child be.'],
  coins: 120,
};
const BRIGHT: EncounterDef = {
  id: 'lantern-q-nailed-open-duel',
  court: 'lantern',
  name: 'Grief Must Be Seen',
  foeName: 'Clarity-Inspector Candour Bright',
  foeElement: 'light',
  difficulty: 5,
  gimmick: 'lantern-weighing',
  at: { x: 1660, y: 1410 },
  look: { body: 0xf2ead8, accent: 0xe8c25a, hat: 'helmet', traits: ['glasses', 'book', 'cane'], size: 1.1, eye: 0xfff0b0 },
  challenge: [
    'A shutter closed in the Mourning House. A full minute. I timed it from the lane.',
    'What was said in there? Nobody knows. That is precisely the problem. Grief must be seen.',
    'The widow will be fined. You will be weighed. Step onto the scale.',
  ],
  beaten: ['…I shall report the shutters closed by wind. There is no wind in the gorge. I shall report it anyway.'],
  coins: 120,
};

export const LANTERN_QUESTS: QuestDef[] = [
  {
    id: 'lantern-s-wire-nine', area: 'lantern', name: 'Wire Nine', giver: 'lantern-hesper',
    offer: [
      'My Aldo\'s on the wrong wire. Somebody else is in his place on Nine, and he\'s hanging among strangers.',
      'The brass tags fall off in the heat. They used to drop on the path. Now they drop in the lake.',
      'And the Registrar won\'t look in the lake. He says if it\'s in the lake it isn\'t in the register.',
    ],
    accept: ['Ask Tobias. He knows who every light is. He only can\'t prove it.'],
    stages: [
      { objective: { kind: 'talk', npc: 'lantern-tobias', lines: [
        'Tags? I know where the tags go. The wickfish have them. They swallow anything that looks like a light.',
        'But that\'s quiet water. Put a line down beside a fish here and every fish in the lake is gone for a minute.',
        'Stand back. Throw long, well away from the shadow, and let it swim to you. It wants to. Everything here does.',
      ] }, hint: 'Ask Tobias Wick, at the lamp standard, where the tags go' },
      { objective: { kind: 'trade', what: 'caught:lantern-lake', count: 4 }, hint: 'Catch 4 fish in the Lantern Lake. Cast well away from the shadows: a close cast scares them all (Fishing 78)' },
      { objective: { kind: 'fish', fish: 'fish-wickfish', count: 2 }, hint: 'Catch 2 Wickfish in the Lantern Lake. They are the ones with a light of their own' },
      { objective: { kind: 'deliver', npc: 'lantern-tobias', item: 'fish-wickfish', count: 2, lines: [
        'Hold him up to the light. See? Full of brass, like a church plate. Kelly. Marsh. And VANE. Aldo Vane.',
        'Wire Two, this says. Over the water. So the fellow on Nine is a Marsh. Poor chap. I\'ll swap them over.',
        'As soon as the Registrar signs. And that\'s his inkpot I can hear, so he has seen you with loose tags.',
      ] }, hint: 'Bring Tobias the 2 Wickfish, tags and all' },
      { objective: { kind: 'duel', area: 'lantern', foe: DOCKET }, hint: 'Face Wire-Registrar Quill Docket by the wire posts' },
      { objective: { kind: 'talk', npc: 'lantern-tobias', lines: [
        'Signed! In triplicate. I carried Aldo across myself, along the edge of the water, so he could see where he was going.',
        'He went left. The flame, I mean. Forty years I\'ve done this, and I never had one lean to look where it lived.',
      ] }, hint: 'Tell Tobias that the transfer is signed' },
    ],
    complete: [
      'He\'s on Wire Two. Over the lake, where he asked me. Tobias says his light went left. LEFT. He always did.',
      'I\'ve knitted you a thing. It isn\'t finished. Take the purse instead. Aldo would want you to.',
    ],
    reward: { orbs: 13, coins: 150, also: ['good:oil5:4', 'keep:nightbait:4', 'xp:fishing:900'] },
  },
  {
    id: 'lantern-s-empty-boat', area: 'lantern', name: 'A Boat With No Lantern', giver: 'lantern-nell',
    offer: [
      'Granny said the eels carry the light that drips off the lanterns down to the bottom, to the dark.',
      'She said down there it rests. I kept her wick-bead when they hung her. It still glows. Look.',
      'If you caught me an eel, I could tie the bead to it and let it go. Then a bit of her could rest.',
    ],
    accept: ['It has to be an old one that knows the way. The little ones just go round and round.'],
    stages: [
      { objective: { kind: 'talk', npc: 'lantern-wenna', lines: [
        'For Nell? An old one only comes up for what it can\'t see properly. Dark bait. Smells of night, if you remember night.',
        'I\'m not allowed to sell it. I\'m allowed to tell you how it\'s made, because nobody thought to write that one down.',
      ] }, hint: 'Ask Wenna Lamplugh at the lantern shop what an old eel comes up for' },
      { objective: { kind: 'trade', what: 'craft:nightbait', count: 1 }, hint: 'Make Night Bait at a workbench (Crafting 30)' },
      { objective: { kind: 'trade', what: 'grade:gold@light', count: 1 }, hint: 'Land a gold catch anywhere on Solmara: keep the fish in the band nearly all the way up' },
      { objective: { kind: 'deliver', npc: 'lantern-nell', item: 'fish-eel', count: 1, lines: [
        'Oh, he\'s BEAUTIFUL. Hold him STILL. There, the bead\'s tied behind his fin. Off you go, wriggly.',
        'He\'s going down! Right down! I can\'t see the light any more. That means it\'s dark down there!',
        'Uh oh. That\'s the Lake-Warden. He counts every light on the lake. He\'s just counted one fewer.',
      ] }, hint: 'Catch an Eel in the Lantern Lake and bring it to Nell at the boat landing' },
      { objective: { kind: 'duel', area: 'lantern', foe: MERE }, hint: 'Face Lake-Warden Sallow Mere on the bank' },
      { objective: { kind: 'talk', npc: 'lantern-amice', lines: [
        'A light let go into the lake. I should enter that in the book. There is a column for it. It has been empty for years.',
        'I shall put "went home". …Tell the child her grandmother used to do it too. Every winter. Somebody\'s bead. I saw her.',
        'I never wrote that down either.',
      ] }, hint: 'Tell Amice Lowe, the Verger at the Columbarium, before the Warden does' },
    ],
    complete: [
      'Granny did it TOO? She never said! She only said "the eels know the way". She KNEW because she\'d SENT them!',
      'Then they\'re all down there. Everybody\'s bits. It isn\'t one light having a rest, it\'s a whole street.',
      'Here, it\'s a Speed Potion. I won it off a lamp-boy, racing. Nobody believes me.',
    ],
    reward: { orbs: 14, coins: 150, potions: ['speed:b'], also: ['keep:bloodbait:2', 'good:pearl:3', 'marks:10'] },
  },
  {
    id: 'lantern-s-nailed-open', area: 'lantern', name: 'Nailed Open', giver: 'lantern-isolde', skill: { id: 'fishing', at: 88 },
    offer: [
      'The parting must be said in the dark. That\'s the old rite. Tam\'s hung a month and I\'ve not said it.',
      'They nailed the shutters open. I had those nails out with a spoon the first night. It isn\'t the nails.',
      'It\'s what comes after. You say the words, and something has to carry them. And nothing\'s come to this house.',
    ],
    accept: ['The Verger knows the old rite. She\'d have to say she didn\'t. Ask her quietly.'],
    stages: [
      { objective: { kind: 'talk', npc: 'lantern-amice', lines: [
        'The words go by water. They always did. There are fish in this lake that nobody ever spawned, and they carry them.',
        'They come up to a light with somebody in it. So you will see them here before you see them anywhere.',
        'A Paper Koi takes what was written, and a Wisp Whiting what was only said. You will want both. People forget the second.',
      ] }, hint: 'Ask Amice Lowe at the Columbarium what carries the words' },
      { objective: { kind: 'fish', fish: 'fish-paper-koi', count: 1 }, hint: 'Catch a Paper Koi, a spirit fish. They come most often to the Lantern Lake (Fishing 85)' },
      { objective: { kind: 'fish', fish: 'fish-wisp-whiting', count: 1 }, hint: 'Catch a Wisp Whiting, a spirit fish, in the Lantern Lake. A Spirit Line holds them best' },
      { objective: { kind: 'trade', what: 'craft:hush', count: 1 }, hint: 'Brew a Hush Potion at a workbench from Sun Oil and a Spirit Scale (Crafting 84)' },
      { objective: { kind: 'deliver', npc: 'lantern-isolde', item: 'potion-hush', count: 1, lines: [
        '(She pulls the stopper. The wires stop creaking. The shutters swing to, and nobody in the lane hears them.)',
        '(very softly) Go well, Tam. Go into the dark and be not afraid of it. I am letting go of your hand.',
        '(Something pale goes past the sill, and out towards the water.) …There. There. Did you see it take them?',
        'Somebody saw the shutters. There\'s a whistle. That\'s the Inspector. Let her come. It\'s said.',
      ] }, hint: 'Bring Isolde Ashcombe the Hush Potion at the Mourning House' },
      { objective: { kind: 'duel', area: 'lantern', foe: BRIGHT }, hint: 'Face Clarity-Inspector Candour Bright outside the Mourning House' },
    ],
    complete: [
      'I said it. In the dark, in the old words, and something came for them. Did you see which way it went?',
      'Out over the middle. That\'s where he learnt to swim. Badly.',
      'Take these. They were Tam\'s savings, for a Dusk Ticket of his own. He\'d want them spent on someone brave.',
    ],
    reward: { orbs: 16, coins: 150, also: ['good:spiritscale:3', 'keep:goldbait:2', 'stone:luck:2', 'marks:15', 'xp:fishing:2500'] },
  },
  {
    id: 'lantern-s-lowest-niche', area: 'lantern', name: 'The Lowest Niche', giver: 'lantern-amice',
    offer: [
      'There are nine thousand lanterns in there. His Highness trims one of them first, every morning. The lowest, by the door.',
      'I have dusted round it for twenty-two years, and he has never told me whose it is. I have never liked to lift it.',
      'You will stand in front of him before long. I should like you to know who he is. I should like to know myself.',
    ],
    accept: [
      'Begin with poor Pellam, by the wires. His mother\'s wax runs out today. It is the same question, really.',
      'Who do you keep lit, and what for.',
    ],
    stages: [
      { objective: { kind: 'talk', npc: 'lantern-pellam', lines: [
        'Marigold Glass. Wire Three, sixth up. Her wax is in arrears, and a Clear can\'t work, so I can\'t pay it.',
        'Snuff lets the debtors gutter at the turn of the hour. All in a row. He calls it trimming the book.',
        'She\'d burn on fish oil. Anyone would. Good oil off lake fish. Eight measures is a whole year.',
      ] }, hint: 'Ask Pellam Glass, the Clear, what his mother owes' },
      { objective: { kind: 'deliver', npc: 'lantern-tobias', item: 'good:oil5', count: 8, lines: [
        'Sun Oil. That\'s a year and a bit for Marigold, and I\'ll spill none of it. There. Look at her. Like a girl.',
        'Snuff won\'t have it, mind. Oil off a fish is oil he hasn\'t sold. He\'s got his shears out in the yard.',
      ] }, hint: 'Bring Tobias Wick 8 Sun Oil, from the fish of Solmara and Resonance' },
      { objective: { kind: 'defeat', encounter: 'lantern-wick-trimming' }, hint: 'Stop Chandler Snuff (Wick Trimming) in the Wick Yard before he trims the book' },
      { objective: { kind: 'talk', npc: 'lantern-tobias', lines: [
        'The lowest niche? That\'s Ffion\'s. His sister. Before the Noon, she walked out one night, and they found her at dawn.',
        'In the old well, she was. He\'d been holding her hand in the dark. He let go. He was six.',
        'When the Despot pinned the sun, he promised the boy nobody would ever be lost in the dark again. And nobody has been.',
        'There\'s nothing in that lantern. I made it. You can\'t catch a soul a year late. I told him so. He said trim it anyway.',
      ] }, hint: 'Ask Tobias Wick whose lantern is in the lowest niche' },
      { objective: { kind: 'talk', npc: 'lantern-amice', lines: [
        'Empty. Oh, the poor boy. All the rest of them are up there so that nobody will notice the one that isn\'t.',
        'When his five are beaten he will see you. I will leave the doors open. Be as gentle as the thing allows.',
      ] }, hint: 'Tell Amice Lowe whose lantern it is' },
      { objective: { kind: 'prince', prince: 'wisp' }, hint: 'Face Prince Wisp at the Columbarium of Lights' },
    ],
    complete: [
      'He has opened the little lantern. It was empty. He says he always knew. He says he couldn\'t bear to look.',
      'Then he opened one more. Just one. It went up, and up, and we all watched it until it was gone.',
      'Take the alms, and the crate they were kept on. He says the dead have no need of either. He is right, of course.',
    ],
    reward: { orbs: 16, coins: 200, crate: 'treasure-common', also: ['good:oil5:6', 'keep:goldbait:1', 'marks:12', 'xp:fishing:1200'] },
  },
];
