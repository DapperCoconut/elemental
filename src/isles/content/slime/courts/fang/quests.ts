import type { QuestDef } from '../../../../IslesTypes';

/**
 * Four stories out of the Snapjaw Garden, where the plants hold your grubs for you and every grub is a fat one.
 *
 * Fang is the first court, so they also explain the isle: the Moult-Tithe and being passed over (Hesp), the Beadle and the ears who
 * feed him (Pomfret, Nell, Corwen), the yokes in the Shed (Tamsin), and the Prince, who was milked first (Scutch). Each is somebody
 * finding what the law forgot to forbid, and planting it.
 */
export const FANG_QUESTS: QuestDef[] = [
  {
    id: 'fang-s-short-a-skin', area: 'fang', name: 'Short a Skin', giver: 'fang-hesp',
    offer: [
      'We were a skin short at the Moult-Tithe. The Reeve wrote us down. We were passed over at the Draught.',
      'If the tithe is made whole before the new moon, a house can be written back in. That\'s the law, he says.',
      'And the law says a skin must be shed by the household. I\'m seventy-one, dear. I\'m not shedding anything.',
      'But we\'ve a bed in the Snapjaw Garden. And what lives in our bed is our household. Isn\'t it? I think it is.',
    ],
    accept: [
      'Ask Wick about the grubs. He\'s by the pit-yard gate. He has names for them. Try not to learn the names.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'fang-wick', lines: [
            'Gran\'s got you on the grubs? Good! It\'s easy. Buy a seed at the stall, stick it in a bed, and wait for company.',
            'Anywhere else a grub eats half your plant. Here the Snapjaws grab it first. So it\'s just stuck there. Fat. Furious.',
            'Squash it and it\'s all silk inside. Cogweed\'s quick. Is Gran all right? She keeps sitting on her hands.',
          ],
        },
        hint: 'Ask Wick at the pit-yard gate about the grubs',
      },
      { objective: { kind: 'trade', what: 'harvest@slime', count: 2 }, hint: 'Grow and pick 2 plants in the Snapjaw Garden. Cogweed takes 12 minutes' },
      { objective: { kind: 'trade', what: 'grub@slime', count: 3 }, hint: 'Squash 3 grubs in the Snapjaw Garden. A Lure Leaf on a bed brings one' },
      {
        objective: {
          kind: 'deliver', npc: 'fang-hesp', item: 'good:grubsilk', count: 3, lines: [
            'Look at that. Shed by the household, in the household\'s own bed. You could make a christening gown of it.',
            'I\'ve pinned our name on. WICKERLY, three, in full. Take it up to the Hall deck for me?',
            'The Reeve won\'t like it. He likes the law, but only when he\'s the one who remembers it.',
          ],
        },
        hint: 'Bring Granny Hesp 3 Grub Silk',
      },
      {
        objective: {
          kind: 'duel', area: 'fang',
          foe: {
            id: 'fang-q-short-a-skin-duel',
            court: 'fang',
            name: 'Shed by the Household',
            foeName: 'Tithe-Reeve Gall Hookworth',
            foeElement: 'bind',
            difficulty: 3,
            hpMult: 0.95,
            gimmick: 'fang-the-mark',
            at: { x: 1800, y: 492 },
            look: { body: 0xb8a890, accent: 0x3a3a3a, hat: 'tophat', traits: ['book', 'cane', 'glasses'], size: 1.1, eye: 0x9a94a0 },
            challenge: [
              'Three skins. From a grub. A tithe is shed by the household that owes it. You tell me the grub is household.',
              'Then the grub owes a tithe as well. I shall need its full name. What do you mean, "Colin"?',
              'Hold out your wrist. Let us see whose Draught you are drinking.',
            ],
            beaten: ['…Tithe whole. Let the book say whole. I shall find the law about grubs later. There is one.'],
            coins: 90,
          },
        },
        hint: 'Take the silk to Tithe-Reeve Gall Hookworth on the Hall deck',
      },
    ],
    complete: [
      'Written back in! A dose came this morning with WICKERLY on the jar. The grey has stopped at the knuckle.',
      'He\'s put the grub in the book. Colin Wickerly, in good standing. It gets a dose as well. I\'ve told no one.',
      'Take this. It was put by for the long cart. I shan\'t be needing the long cart.',
    ],
    reward: { orbs: 10, coins: 70, also: ['keep:lureleaf:5', 'seed:cogweed:4', 'seed:silkspinner:1', 'xp:gardening:900'] },
  },

  {
    id: 'fang-s-bread-for-the-grey', area: 'fang', name: 'Bread for the Grey', giver: 'fang-pomfret',
    offer: [
      'Nell Mudlark\'s house is passed over. Three of them left. Whatever I send round, the Beadle takes for "arrears".',
      'Nobody may give the passed-over bread. It\'s on the board. I\'ve read that board through and through, looking.',
      'It doesn\'t say they can\'t GROW it. Nobody thought of that. Nobody up there has ever seen a vegetable with its hat on.',
    ],
    accept: [
      'Tell Nell first. She\'s down by the causeway. She\'ll say no. Say it again, louder, and mention gourds.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'fang-nell', lines: [
            'A garden? Us? We\'re passed over, we\'re not allowed a... It doesn\'t say? It really doesn\'t say?',
            'Gourds. My husband grew gourds. They whistled. The little one used to whistle back at them.',
            'But they have to come up quick, or he\'ll have them out of the ground. Can you make a garden hurry?',
          ],
        },
        hint: 'Tell Nell Mudlark, by the causeway, about the garden',
      },
      { objective: { kind: 'trade', what: 'harvest:kettlegourd', count: 3 }, hint: 'Grow and pick 3 Kettle Gourds (12 minutes each)' },
      { objective: { kind: 'trade', what: 'grub@slime', count: 2 }, hint: 'Squash 2 grubs in the Snapjaw Garden. A plant shoots up when its grub is gone' },
      {
        objective: {
          kind: 'talk', npc: 'fang-pomfret', lines: [
            'You squash the grub, and the plant goes up like a cork? I shall never look at a fritter the same way.',
            'Gourd fritters, then. Nell\'s own gourds, Nell\'s own paper. All I did was be near them with a hot pan.',
            'Oh, no. That\'s the Beadle going down the walk with his napkin on. Already. Who TOLD him?',
          ],
        },
        hint: 'Tell Pomfret at The Charmer\'s Basket that the garden is up',
      },
      {
        objective: {
          kind: 'duel', area: 'fang',
          foe: {
            id: 'fang-q-bread-for-the-grey-duel',
            court: 'fang',
            name: 'In Arrears',
            foeName: 'Ration-Beadle Crumb Larder',
            foeElement: 'gluttony',
            difficulty: 3,
            hpMult: 1.0,
            gimmick: '',
            at: { x: 1650, y: 1580 },
            look: { body: 0xd0a888, accent: 0x5a3a24, hat: 'helmet', traits: ['apron', 'book'], size: 1.35, eye: 0xd8b45a },
            challenge: [
              'A passed-over house is in arrears to the Hall. Arrears are paid in bread. Fritters are bread, fried.',
              'I eat what I collect. It saves on carts. Stand away from that shutter.',
            ],
            beaten: ['…Let them have it. I\'m full anyway. I\'m always full. It never helps.'],
            coins: 90,
          },
        },
        hint: 'See off Ration-Beadle Crumb Larder on the causeway',
      },
      {
        objective: {
          kind: 'talk', npc: 'fang-corwen', lines: [
            'Shh. Who told him? The man under my floor. Lattice Peep. He sits under there with an ear-trumpet, every night.',
            'He had your gourds off me. I only said "nice gourds", at supper. One notch. He gets a dose for a notch.',
            'He\'ll hand his sticks in at the new moon, and it\'ll be my three girls off the list. He\'s out the back now.',
          ],
        },
        hint: 'Ask Corwen Mudd on the east walk who told the Beadle',
      },
      {
        objective: {
          kind: 'duel', area: 'fang',
          foe: {
            id: 'fang-q-ear-at-the-window-duel',
            court: 'fang',
            name: 'Notches',
            foeName: 'Informer Lattice Peep',
            foeElement: 'shadow',
            difficulty: 4,
            hpMult: 0.9,
            gimmick: 'fang-shed-skin',
            at: { x: 2230, y: 1210 },
            look: { body: 0x9a9488, accent: 0x2a2a30, hat: 'cowl', traits: ['mask', 'satchel'], size: 0.9, eye: 0xf2d232 },
            challenge: [
              'My sticks? Mine. A man\'s notches are his living. I\'ve a Mark like anyone, and only one dose a moon.',
              'Two doses for a name. Three for a name and a word. You know what the long cart is. So do I.',
              'Go home, and I\'ll forget your face. I\'m good at faces. I\'m better at forgetting, for a fee.',
            ],
            beaten: ['…Burn them, then. I\'ll tell the Hall the fen took them. The fen takes everything, they believe that.'],
            coins: 90,
          },
        },
        hint: 'Face Informer Lattice Peep behind Corwen\'s hut',
      },
    ],
    complete: [
      'Nell sent the paper back with "THANK YOU" written on it in grease. I\'ve pinned it over the oven.',
      'And she\'s sent a gourd. It whistled all through the morning batch. The dough came up in tune.',
      'Here, the Basket\'s tips jar. Don\'t argue. It was going to the Beadle\'s "arrears" otherwise.',
    ],
    reward: { orbs: 13, coins: 90, also: ['keep:feed:6', 'seed:kettlegourd:4', 'seed:nightshade:2', 'xp:gardening:1400'] },
  },

  {
    id: 'fang-s-old-yoke', area: 'fang', name: 'The Old Yoke', giver: 'fang-tamsin', skill: { id: 'gardening', at: 68 },
    offer: [
      'Grandmother Mab\'s been in the end yoke forty years. Oldest adder in the shed. She\'s going dry.',
      'Hask says a dry serpent is pressed till it\'s empty. "Milked out." They don\'t come back from milked out.',
      'I could have her out of there in a breath. But he counts heads from his chair, every hour. Heads with teeth.',
      'So I need something in the yoke that\'s green, and has teeth, and drips. Orrin grows a lily. Have you seen it smile?',
    ],
    accept: [
      'It has to be a big one. Mab\'s a big girl. Two of anything side by side can grow into one, if they get on.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'harvest:fanglily', count: 2 }, hint: 'Grow and pick 2 Fang Lilies (4 hours in the Snapjaw Garden)' },
      {
        objective: {
          kind: 'talk', npc: 'fang-orrin', lines: [
            'Two sets of fangs, and it drips when you press it. I\'d not know it from Mab in a bad light. Nor would she.',
            'But that\'s a small one. Small ones simper. You want a giant. Giants leer. Pairs, neighbours, same kind.',
            'You\'ll not believe how they look at you once they\'re joined. Practise on gourds. Gourds forgive.',
          ],
        },
        hint: 'Show the lilies to Orrin Fenwright in the garden',
      },
      { objective: { kind: 'trade', what: 'giant@slime', count: 1 }, hint: 'Grow a giant in Fangmire: fill neighbouring beds with one kind and let two of them join' },
      { objective: { kind: 'trade', what: 'fed@slime', count: 1 }, hint: 'Feed it up: keep a fat grub in a Grub Jar (Crafting 48) and give it to a growing plant here' },
      {
        objective: {
          kind: 'deliver', npc: 'fang-tamsin', item: 'good:leaf4', count: 10, lines: [
            'Leaves to dress it with, good. She\'s got a ruff, has Mab. There. Brass plate on. Stand back. Squint.',
            'Oh, that\'s horrible. That\'s her to the life. Right, old girl. Pins out. Off you go. Quietly.',
            'She didn\'t look back. Forty years, and not a look. I\'d have looked back. Oh, no. He\'s got up from his chair.',
          ],
        },
        hint: 'Bring Tamsin at the Milking Shed 10 Duskleaf',
      },
      {
        objective: {
          kind: 'duel', area: 'fang',
          foe: {
            id: 'fang-q-old-yoke-duel',
            court: 'fang',
            name: 'Milked Out',
            foeName: 'Shed-Overseer Hask Tallyhook',
            foeElement: 'metal',
            difficulty: 4,
            hpMult: 0.95,
            gimmick: '',
            at: { x: 1780, y: 1420 },
            look: { body: 0xb0a090, accent: 0x5a5a54, hat: 'plague', traits: ['tool', 'apron', 'eyepatch'], size: 1.2, eye: 0xd0d0c8 },
            challenge: [
              'I count thirty heads, and every one has teeth. So tell me what I just saw go into the FEN.',
              'Every drop she had left was the Matriarch\'s. You owe the still a serpent\'s worth. I\'ll take it out of you.',
            ],
            beaten: ['…Thirty heads. Thirty. I shall count them from the chair, where it is comfortable. Thirty.'],
            coins: 90,
          },
        },
        hint: 'Face Shed-Overseer Hask Tallyhook before he raises the shed',
      },
    ],
    complete: [
      'He milked it this morning. He got nine jars. NINE. He patted it on the nose and said "good old girl".',
      'Mab\'s in the fen. Something took a boat last night, and I\'d know that temper anywhere.',
      'Here, my jar-money, and a Vile Potion off my own shelf. I\'m going slower now. The lily makes up the numbers.',
    ],
    reward: { orbs: 11, coins: 60, potions: ['vile:b'], also: ['seed:fanglily:3', 'stone:yield:1', 'good:websilk:6', 'marks:10', 'xp:gardening:2600'] },
  },

  {
    id: 'fang-s-milking-hall', area: 'fang', name: 'The Milking Hall', giver: 'fang-scutch',
    requires: { courtReady: 'fang' },
    offer: [
      'All five of his hands, beaten. He watched from under the hood. He has asked for his milking gloves.',
      'He has not slept a whole night since he was a year old. He will fight you as he is, and I should not like that.',
      'Granny Hesp on the fen bank nursed him. She used to give him something, at the new moon. It worked. Ask her.',
    ],
    accept: [
      'Hesp, then whatever she asks. Then the Hall. I will have the doors open.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'fang-hesp', lines: [
            'Venin? The Matriarch hatched him and put him in my arms. I nursed him on goat\'s milk and the Draught.',
            'At a year old they took him to the shed and put him in a yoke, to see what he\'d give. He gave a lot.',
            'He was so proud. He showed me the jars. I have never been so sad in my life as I was being proud of him.',
            'After that he\'d only sleep on nightshade tea. One leaf. I sang, and we sat under the Weeping Fang till it took.',
          ],
        },
        hint: 'Ask Granny Hesp on the fen bank about the Prince',
      },
      { objective: { kind: 'trade', what: 'harvest:nightshade', count: 2 }, hint: 'Grow and pick 2 Nightshade (a dusk plant: visit the Grave Court\'s garden first)' },
      {
        objective: {
          kind: 'deliver', npc: 'fang-hesp', item: 'good:leaf4', count: 6, lines: [
            'One leaf to the cup, and the rest to send me off as well. There. That\'s the smell. That\'s him at three.',
            'I can\'t go up there. Not with these hands. Give it to the Steward, and say it\'s from Nan-nan. He\'ll know.',
          ],
        },
        hint: 'Bring Granny Hesp 6 Duskleaf for the tea',
      },
      {
        objective: {
          kind: 'talk', npc: 'fang-scutch', lines: [
            'From... I see. Nan-nan. He has asked for a Nan-nan in his sleep for thirty years. I looked in the staff lists.',
            'He has smelt it. He has sat down. No, he has got up again. He is holding the cup, and he has one glove on.',
            'He says he will fight you first and drink it after. I believe that is the most hopeful thing he has ever said.',
          ],
        },
        hint: 'Take the tea to Steward Scutch at the Milking Hall',
      },
      { objective: { kind: 'prince', prince: 'venin' }, hint: 'Face Prince Venin at the Milking Hall' },
    ],
    complete: [
      'He has taken the other glove off. He drank it cold. He is asleep on the Hall steps, and nobody will walk past him.',
      'Before he went he asked who is on the passed-over list. All of them. By name. I read till he dropped off.',
      'Take the Hall\'s purse. He says the jars are to go where they are needed, and so is the coin.',
    ],
    reward: { orbs: 14, coins: 150, also: ['seed:silkspinner:2', 'good:leaf4:12', 'keep:lureleaf:4', 'stone:fast:1', 'xp:gardening:2000'] },
  },
];
