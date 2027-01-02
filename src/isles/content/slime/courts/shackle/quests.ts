import type { QuestDef } from '../../../../IslesTypes';

/**
 * Four stories of people refusing to owe, all of them down the Chained Deep with the Ore Eaters.
 *
 * An Eater takes what you lend it and pays back half again, which makes it the only honest creditor in the court. Ansel gets his dose
 * that way, the gang gets files cut from Eater teeth, the Wick twins get their page eaten by something raised on a chain, and the
 * Prince, it turns out, once had an Eater of his own.
 */
export const SHACKLE_QUESTS: QuestDef[] = [
  {
    id: 'shackle-s-half-again', area: 'shackle', name: 'Half Again', giver: 'shackle-tadge',
    offer: [
      'Uncle Ansel\'s on the post by the moat. They give him half a dose a moon. He\'s grey to the knuckles.',
      'Nobody can give him anything. The Turnkey writes it down as a loan, and then there\'s interest on it.',
      'But he says there\'s one thing in this court that pays interest to YOU. It lives down the mine. It bites.',
      'He won\'t tell me what it is in case I go and look. Will you ask him? I\'ll only go and look.',
    ],
    accept: [
      'He\'s on the east bank. Talk quietly. He used to dig, before. He was good. He had a hat with a candle on it.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'shackle-ansel', lines: [
            'Tadge sent you about the Eaters. Ha! Twenty years I dug the Chained Deep. Ore Eaters. Lovely things.',
            'One comes up out of the floor and eats your ore. Everybody hits it straight off. That\'s the mistake.',
            'Let it eat. Throw it more! Its belly swells and you can count the lumps. Then beat it, and it all comes out.',
            'All of it, and half again. Ten in, fifteen out. But at ten it\'s full, and a full one digs away with the lot.',
          ],
        },
        hint: 'Ask Ansel Gray on his post by the moat what pays interest',
      },
      { objective: { kind: 'trade', what: 'mined:duskgold', count: 10 }, hint: 'Dig 10 Duskgold in the Chained Deep' },
      { objective: { kind: 'trade', what: 'eater@slime', count: 2 }, hint: 'In the Chained Deep, let an Ore Eater fill up (B throws it ore), then beat it. Twice' },
      {
        objective: {
          kind: 'deliver', npc: 'shackle-ansel', item: 'good:duskgold', count: 12, lines: [
            'Twelve! What did it cost you? Eight? See? That\'s the whole secret. Nobody lent me this. It was coughed up.',
            'That buys a full dose. A whole one. I can feel my thumb just thinking about it.',
            'Put it under the blanket. Quick. That\'s Gall coming up the bank with his book open.',
          ],
        },
        hint: 'Bring Ansel Gray 12 Duskgold',
      },
      {
        objective: {
          kind: 'duel', area: 'shackle',
          foe: {
            id: 'shackle-q-shad-duel',
            court: 'shackle',
            name: 'Interest on Nothing',
            foeName: 'Turnkey Gall',
            foeElement: 'oil',
            difficulty: 4,
            hpMult: 0.9,
            gimmick: '',
            at: { x: 880, y: 1210 },
            look: { body: 0x9aa0a0, accent: 0x2a2a30, hat: 'plague', traits: ['book', 'lantern'], size: 1.1, eye: 0x9adf5a },
            challenge: [
              'Twelve duskgold to a debtor. That\'s a loan. A loan is written, and a loan bears interest. To the debtor.',
              'Unless the lender pays it. Are you the lender, stranger? Shall I open you a page?',
              'An Eater, you say? I have no column for an Eater. Then hand it back, and I\'ll write him down for twelve.',
            ],
            beaten: ['…Into the moat. In my good coat. I shall write myself down for that.'],
            coins: 100,
          },
        },
        hint: 'See off Turnkey Gall on the moat bank',
      },
    ],
    complete: [
      'You knocked the Turnkey in! He came up with weed in his hat! I\'ll never stop laughing. Never.',
      'Uncle Ansel had his dose. He\'s gone pink as far as the wrist. He keeps waving at people to show them.',
      'He says to give you this. A Speed Potion. He bought it years ago, to run with. He says you have it.',
    ],
    reward: { orbs: 10, coins: 100, potions: ['speed:b'], also: ['good:onyx:3', 'good:eatertooth:1', 'xp:mining:900'] },
  },

  {
    id: 'shackle-s-teeth', area: 'shackle', name: 'Teeth in the Bread', giver: 'shackle-rivet',
    offer: [
      'The bread-wives leave the gang a loaf each morning. They\'d put a file in it, if they had a file worth baking.',
      'We\'ve tried three. Works iron, all of it. You can\'t cut Works iron with Works iron. It just sings.',
      'Brank heard the singing. So that was three files and two fingers. We need something that eats iron for its tea.',
      'The Wren girl at the Works is clever with her hands and bad at her job. Will you ask her for me?',
    ],
    accept: [
      'Bless you. I\'d come along, but I\'m attached to the other nine.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'shackle-wren', lines: [
            'What cuts Works iron? Nothing we sell. But an Ore Eater came up through the floor once and had the anvil.',
            'The whole anvil. I found one tooth after. I rubbed it on a cuff for a joke, and the cuff fell in half.',
            'So. Teeth. You want plenty of Eaters at once, and there\'s only one place they come when they\'re called.',
            'Third floor. The Iron Mother. She bellows and they come up all round her. Let them eat while you fight her.',
          ],
        },
        hint: 'Ask Wren Scald at the Manacle Works what cuts Works iron',
      },
      { objective: { kind: 'trade', what: 'guard:shackle:3', count: 1 }, hint: 'Beat the Iron Mother on the third floor of the Chained Deep' },
      { objective: { kind: 'trade', what: 'eater@slime', count: 3 }, hint: 'Beat 3 Ore Eaters in the Chained Deep. The fuller they are, the likelier a tooth' },
      {
        objective: {
          kind: 'deliver', npc: 'shackle-wren', item: 'good:eatertooth', count: 3, lines: [
            'Oh, look at them. Still sharp. Still a bit wet. Hold this strip steady while I set them in a row. There.',
            'I\'ll just try it on something. The press\'ll do. It\'s the hardest iron in the yard, it won\'t even. Oh.',
            'It went through the ram. It went right through the ram. Four hundred pair a week, off that ram.',
            'He\'s heard. He can hear that press stop in his sleep. Get in front of me. Please get in front of me.',
          ],
        },
        hint: 'Bring Wren Scald 3 Eater Teeth',
      },
      {
        objective: {
          kind: 'duel', area: 'shackle',
          foe: {
            id: 'shackle-q-press-duel',
            court: 'shackle',
            name: 'Four Hundred Pair',
            foeName: 'Forgemaster Gorse',
            foeElement: 'magma',
            difficulty: 5,
            hpMult: 0.95,
            gimmick: 'shackle-manacle-works',
            at: { x: 650, y: 966 },
            look: { body: 0xa07860, accent: 0x5a2e18, hat: 'coif', traits: ['apron', 'beard', 'tool'], size: 1.35, eye: 0xffa860 },
            challenge: [
              'My press. My PRESS. There\'s a bite out of her ram. A BITE. Do you know what a ram costs?',
              'Four hundred pair a week, the Prince wants. Not three hundred. Not three hundred and ninety-nine.',
              'The belt still runs. Let\'s see how you like the last of this week\'s batch.',
            ],
            beaten: ['…Three days to cast her a new one. Three days. Four hundred pair. Get out of my yard. Thank you. Get out.'],
            coins: 100,
          },
        },
        hint: 'Face Forgemaster Gorse in the Works yard',
      },
      {
        objective: {
          kind: 'talk', npc: 'shackle-rivet', lines: [
            'Heavy, this loaf. Seeds on top. Nice touch. Is that... are those teeth? It\'s smiling at me.',
            'Not today, we\'ll not cut today. We cut when we choose. Knowing we can is half the... oh. Oh, no.',
            'That\'s Brank. He\'s seen the crumbs on your coat. Stand up straight, stranger. He hates it when you do.',
          ],
        },
        hint: 'Carry the loaf with the file in it to Gammer Rivet on the causeway',
      },
      {
        objective: {
          kind: 'duel', area: 'shackle',
          foe: {
            id: 'shackle-q-files-duel',
            court: 'shackle',
            name: 'The Weight of the Gang',
            foeName: 'Overseer Brank',
            foeElement: 'gravity',
            difficulty: 4,
            hpMult: 0.95,
            gimmick: 'shackle-ball-and-chain',
            at: { x: 1620, y: 884 },
            look: { body: 0xb09078, accent: 0x3a3440, hat: 'helmet', traits: ['beard', 'tool'], size: 1.35, eye: 0xd8dce4 },
            challenge: [
              'Crumbs on your coat, stranger. Crumbs and iron filings. That\'s a funny loaf you\'ve been eating.',
              'Every file on this causeway is the Prince\'s. Every ankle too. I keep them heavy. It\'s what I\'m for.',
              'Irons on. Let\'s see you drag something for once.',
            ],
            beaten: ['…Face-down in the ruts. The gang saw. They\'ll be humming about this for a year.'],
            coins: 100,
          },
        },
        hint: 'Face Overseer Brank on the causeway',
      },
    ],
    complete: [
      'Brank face-down in his own ruts! I\'ll hold that in my head for the next forty-one years if I must.',
      'And a file that bites. The lads have named it. I\'ll not tell you what. Here, from the nine of us.',
    ],
    reward: { orbs: 12, coins: 120, also: ['good:brandsteel:10', 'good:eaterhide:2', 'keep:keg:4', 'xp:mining:1400'] },
  },

  {
    id: 'shackle-s-eaten', area: 'shackle', name: 'The Page That Was Eaten', giver: 'shackle-hesper', skill: { id: 'mining', at: 75 },
    offer: [
      'The Wicks had twins. Two new pages in the Ledger. Eleven doses of their parents\' debt carried onto each.',
      'If I tear a page, Arrears counts the stubs. If I blot it, he copies it out from memory. He has a horrible memory.',
      'But last winter something came up through the archive floor and ate the whole of Quarter Nine. Hinges and all.',
      'He never rewrote it. He won\'t even say "nine". There is no column for eaten. Do you see what I\'m asking?',
    ],
    accept: [
      'I need an Eater, on a chain, and enormous. Nan Clink made a collar once. I don\'t know who for. Ask her.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'shackle-clink', lines: [
            'A collar? I\'ve not been asked that in thirty years. Yes, I can make one. Bring me hide that stretches.',
            'You\'ll want your own as well, dear. Brandsteel, teeth and hide, at any workbench. Get one baited, then click.',
            'On the chain it stops biting and does as it\'s told. Down there they\'ll hold twenty-four on a good chain.',
            'And never let it off full. Off the chain with ten in its belly, it stops being an Eater. It\'s a Glutton.',
          ],
        },
        hint: 'Ask Nan Clink by the Fetterhold about the collar',
      },
      { objective: { kind: 'deliver', npc: 'shackle-clink', item: 'good:eaterhide', count: 4, lines: [
        'Good hide. Pull it. And again. There, it\'s forgotten which way was up. That\'ll go round any neck there is.',
        'This one\'s for Hesper\'s. It\'s a big collar. You had better bring her a big somebody to go in it.',
      ] }, hint: 'Bring Nan Clink 4 Eater Hides' },
      { objective: { kind: 'trade', what: 'glutton@slime', count: 1 }, hint: 'Chain an Eater with the Collar, feed it 10 or more, take it to the Iron Mother, and beat the Glutton it turns into' },
      { objective: { kind: 'deliver', npc: 'shackle-hesper', item: 'good:smallheart', count: 2, lines: [
        'So they go soft after they\'ve burst? And it followed you up the lift? It\'s looking at my shoes.',
        'Small Hearts! It\'s what they love best, Nan says. I\'ll rub one on the Wicks\' page. Left corner. Like jam.',
        'Good thing. Good big thing. This way. Mind the step. He\'s at the book. He\'s always at the book.',
      ] }, hint: 'Bring Hesper Blot 2 Small Hearts (the end of a vein)' },
      { objective: { kind: 'defeat', encounter: 'shackle-ledger' }, hint: 'Clerk Arrears is standing in front of the page. Beat him at the Great Ledger' },
    ],
    complete: [
      'It ate the page. It ate both pages, and the stubs, and his quill. Then it was sick, very neatly, in the inkwell.',
      'He opened the book to write it down. He looked for the column. He\'s gone home, I think. He left his hat.',
      'We\'ve put it in the pen by the mine with the other one. Everyone\'s been to see. Nobody owes it anything.',
      'Take these. One is a tooth it left in the binding. I\'d hang that up, if I were you.',
    ],
    reward: { orbs: 11, coins: 110, also: ['good:eatertooth:4', 'good:veinheart:1', 'stone:yield:1', 'marks:12', 'xp:mining:3000'] },
  },

  {
    id: 'shackle-s-longest-page', area: 'shackle', name: 'The Longest Page', giver: 'shackle-lanyard',
    requires: { courtReady: 'shackle' },
    offer: [
      'The Prince is counting his keys in the Fetterhold. He does it when he\'s frightened. Four hundred and twelve.',
      'Before you go in, you should know what you fight. There was a page at the back of the Ledger. In purple ink.',
      'His mother\'s hand. He cut it out himself, the day he could reach, and nobody has seen it since.',
      'Nan Clink nursed him. If he told anyone where he put it, he told her.',
    ],
    accept: [
      'Nan first, then the page, then the keep. I shall pray for you both, which is unusual for me.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'shackle-clink', lines: [
            'The boy? Sit. His mother keeps a page for each of her brood. What each one cost her. Egg, milk, every dose.',
            'Fetter was sickly. She spent on him. The day he could count she gave him the sum, and his ring of keys.',
            'He\'d an Eater then. A tiny one. Button. It ate his breakfast and his slate, and it slept in my collar.',
            'She had it put down the mine. He sent the page after it, in an iron box, and threw away the key. Onyx, it was.',
          ],
        },
        hint: 'Ask Nan Clink about the Prince as a boy',
      },
      {
        objective: {
          kind: 'deliver', npc: 'shackle-clink', item: 'good:onyx', count: 6, lines: [
            'I polished that key every morning for two years. My thumbs remember it. Give me an hour and the good file.',
            'There. That\'s the four hundred and thirteenth. He always stops at twelve and looks up, have you noticed?',
            'The box went down the deep shaft. Sixth floor. Something big has been sitting on it. I\'ve wondered what.',
          ],
        },
        hint: 'Bring Nan Clink 6 Onyx to cut the key again',
      },
      { objective: { kind: 'trade', what: 'guard:shackle:6', count: 1 }, hint: 'Beat the Iron Mother on the sixth floor of the Chained Deep' },
      {
        objective: {
          kind: 'talk', npc: 'shackle-lanyard', lines: [
            'She was asleep round the box? For thirty years? And there\'s a little old collar on her. A very little one.',
            'Forgive me. Read it to me, I haven\'t my glasses. "Egg. Milk. Nine doses. One Eater, disposed of, two coin."',
            'She charged him for it. And there, at the foot, in a child\'s hand: "paid". "Paid". "Paid". Down to the edge.',
            'Every moon since. He thinks if he stops, he dies. Go and see him. Take him the collar.',
          ],
        },
        hint: 'Read the page to Brother Lanyard',
      },
      { objective: { kind: 'prince', prince: 'fetter' }, hint: 'Face Prince Fetter at the Fetterhold' },
    ],
    complete: [
      'He has sent the keys down to the gang. All of them. In a basket. And he asked me a question I couldn\'t answer.',
      'Whether a debt can be forgiven by the one who owes it. I said I would think. I shall be thinking a long time.',
      'He\'s gone down the mine with a lamp and his own breakfast. He said he\'d be a while. He was nearly smiling.',
      'Take the chapel\'s alms, crate and all. There is nobody left in the Owing House to give them to.',
    ],
    reward: { orbs: 13, coins: 160, crate: 'treasure-common', also: ['good:onyx:6', 'good:duskgold:12', 'stone:luck:1', 'xp:mining:2000'] },
  },
];
