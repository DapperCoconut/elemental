import type { QuestDef } from '../../../../IslesTypes';

/**
 * Mossgate's five quests, and the isle's long one. The first is the isle's welcome in disguise — you are weighed on the
 * tithe-scales and shown what a pound short costs. The second sends you out on the Crook to fish up a
 * bride's cup. The rest are small stories about a town that weighs everything: a shoot, two children,
 * and the weights themselves. The long one, A Pair of Boots, goes round five of the six courts.
 *
 * Every quest ends in a fight with one of the Empress's servants in the port. Their elements are all
 * different: metal, venom, wax, paper, justice.
 */
export const MOSSGATE_QUESTS: QuestDef[] = [
  // ── 1. Short Weight ───────────────────────────────────────────────
  {
    id: 'mossgate-short-weight', area: 'mossgate', name: 'Short Weight', giver: 'mossgate-dock',
    offer: [
      'Weighing Day, and you walk off a boat into the middle of it. Every house carries its tithe to the scales.',
      'Visitors get weighed too. Against an acorn. It is a joke the Empress likes; nobody else laughs at it.',
      'Go and be weighed before Plumb\'s men weigh you for me. Agnes reads the beam. Then go and see the Hollins.',
    ],
    accept: [
      'The scales are on the quay, east of the Taproot — you cannot miss them, they are the size of a house.',
      'Stand in front of the pan, not on it. People do. It goes very badly for them.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'mossgate-weigher',
          lines: [
            'One visitor. Against one acorn. — Even. You are even. That is the whole of your tithe; you may go.',
            'Not everyone was even this morning. The Hollins tipped short. A pound and a quarter. Honey and turnips.',
            'The pruning cart goes up to their log at the second bell. West, out of the Westknot. I only read the beam.',
          ],
        },
        hint: 'Be weighed by Agnes Tare at the tithe-scales on the quay',
      },
      {
        objective: { kind: 'visit', area: 'mossgate', at: { x: 300, y: 640 }, r: 120, label: 'The Hollin log' },
        hint: 'Go out through the Westknot to the Hollin log in the Leaflitter',
      },
      {
        objective: {
          kind: 'talk', npc: 'mossgate-hollin',
          lines: [
            'You have come from the scales. Then you know. A pound and a quarter, and it was a wet spring.',
            'Tobias went last spring for the same. Now it is Fennel. He is nine. He is hiding in the turnip clamp.',
            'And there — that is Hask, with the cart and the long shears. He has come to prune my house.',
          ],
        },
        hint: 'Speak to Maud Hollin at her door',
      },
      {
        objective: {
          kind: 'duel', area: 'mossgate',
          foe: {
            id: 'mossgate-short-weight-duel', court: 'mossgate', name: 'The Pruning Cart',
            foeName: 'Pruner Hask', foeElement: 'metal', difficulty: 2, hpMult: 0.95,
            gimmick: '', at: { x: 470, y: 704 }, coins: 50,
            look: { body: 0x8a7a68, accent: 0x24602a, hat: 'helmet', traits: ['tool', 'apron', 'mask'], size: 1.3, eye: 0xc8f0a8 },
            challenge: [
              'Hollin. A pound and a quarter short. One cutting from the house, by the Empress\'s leave.',
              'It is a clean cut. They do not feel it. They go up the road and they flower. It is an honour, really.',
              'The visitor. Weighed even this morning. Be even somewhere else, or I will see what you are short of.',
            ],
            beaten: ['My shear-arm. You have — fine. The cart goes back empty. Let the Glasshouse wait for its cutting.'],
          },
        },
        hint: 'Pruner Hask has brought the cart for the Hollin boy — stop him',
      },
    ],
    complete: [
      'The cart went back up the north road EMPTY? On your first day? Ha! I heard Hask swearing from the slip.',
      'That is the Bloom Tithe, then. Now you know what a pound costs. Six princes keep it up those three roads.',
      'North through the trunk to the Bloom Court is gentlest. Here — for the acorn you were weighed against.',
    ],
    reward: { orbs: 4, coins: 45 },
  },

  // ── 2. The Sweetest Tenth ─────────────────────────────────────────
  {
    id: 'mossgate-wedding', area: 'mossgate', name: 'The Sweetest Tenth', giver: 'mossgate-tackle',
    offer: [
      'My Elspeth is to be wed under the root-arches. A Mossgate bride drinks a Heal Potion first, for luck.',
      'I could brew one in my sleep, if I had the perch. But I am stuck at this counter on Weighing Day, selling hooks.',
      'Catch me three perch and I will brew the cup. Dorcas sets it by the pie, and the first sip goes to the bride.',
    ],
    accept: [
      'Fish off the Crook — the bent root running out under the last arch. Press E at the water and wait for the tug.',
      'Land two mossback mullet first, to get the feel of it. Then the perch. They are spiny; mind your fingers.',
    ],
    stages: [
      {
        objective: { kind: 'fish', fish: 'fish-mossback-mullet', count: 2 },
        hint: 'Catch 2 Mossback Mullet in the Rootwater, off the Crook or the Taproot',
      },
      {
        objective: { kind: 'fish', fish: 'fish-perch', count: 3 },
        hint: 'Catch 3 Perch in the Rootwater',
      },
      {
        objective: { kind: 'brew', potion: 'heal' },
        hint: 'Have Ezra Reedbottom at the Hook & Bramble brew a Heal Potion (3 Perch)',
      },
      {
        objective: {
          kind: 'deliver', npc: 'mossgate-baker', item: 'potion-heal', count: 1,
          lines: [
            'The bride\'s cup! Set it here, by the pie. Green as a new leaf. Elspeth will cry. I am crying. Ignore me.',
            '...Oh no. Look down the quay. Silver cup on a chain. That is Taster Vetch.',
            'The Empress takes the first tenth of every feast. The sweetest tenth, she calls it. Vetch comes to collect.',
          ],
        },
        hint: 'Bring a Heal Potion to Dorcas Thistlewaite at the Crumb & Thistle',
      },
      {
        objective: {
          kind: 'duel', area: 'mossgate',
          foe: {
            id: 'mossgate-wedding-duel', court: 'mossgate', name: 'The First Sip',
            foeName: 'Taster Vetch', foeElement: 'slime', difficulty: 3, hpMult: 0.95,
            gimmick: '', at: { x: 2120, y: 1236 }, coins: 55,
            look: { body: 0xa8b088, accent: 0x5a2a5a, hat: 'tophat', traits: ['glasses', 'satchel'], size: 0.95, eye: 0xd8f070 },
            challenge: [
              'A wedding! And a bride\'s cup, fresh brewed. The first tenth is the Empress\'s. I carry it to her table.',
              'I taste everything first, of course. For poison. Nothing has ever poisoned me. I am mostly poison.',
              'Pour me my sip. Off the top. The top is always sweetest. Or stand in my way and be tasted yourself.',
            ],
            beaten: ['My cup! — Keep yours. I have tasted enough of Mossgate. It is bitter all the way down.'],
          },
        },
        hint: 'Taster Vetch is on the quay to claim the first sip — keep the bride\'s cup safe',
      },
    ],
    complete: [
      'Vetch went off up the north road with no cup and no sip! The first one went to my girl. As it should.',
      'Fisher\'s pay, a bottle from my own shelf, and a father\'s thanks. Come to the wedding. The scales are invited.',
    ],
    reward: { orbs: 4, coins: 45, potions: ['heal:b'] },
  },

  {
    id: 'mossgate-green-shoot', area: 'mossgate', name: 'The Last Green Shoot', giver: 'mossgate-sorrel', requires: { questDone: 'mossgate-short-weight' },
    offer: [
      'The Elder has been dead a hundred years. All but this. One shoot, out of the heartwood. Still green.',
      'The Empress\'s grafter has written. He is coming to take it as a cutting for her hedges. A "rare stock".',
      'And it is starving. It has been eating the same dead log since before my mother. My knees do not garden.',
    ],
    accept: [
      'Compost. Good and rotten. Bloom and Spore both have a plot, and any workbench will turn flax and leaf into it.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'bloom-dibble', lines: [
            'The Shoot? In Mossgate? Is it still… Well. Flax, turned in with a bit of leaf. Nothing rich. It\'s been ill.',
            'I sell flax seed. Six minutes to grow. I\'ve customers who\'ve waited longer than that for their change.',
          ],
        },
        hint: 'Ask Hesketh Dibble in the Bloom Court what an old tree eats',
      },
      {
        objective: {
          kind: 'deliver', npc: 'mossgate-sorrel', item: 'good:compost', count: 4, lines: [
            'Round the root, slowly. There. Look at it. Look at it lift its leaf. Like a child putting up its hand.',
            'A hundred years and it still wants to grow. Do you know how rare that is on this isle? Wanting to?',
            'And here he is. Grafter Cerewick, with his wax pot and his little hooked knife. He has seen it lift.',
          ],
        },
        hint: 'Bring Old Mother Sorrel 4 Compost: make it at a workbench, or grow Puffling for it',
      },
      {
        objective: {
          kind: 'duel', area: 'mossgate',
          foe: {
            id: 'mossgate-green-shoot-duel', court: 'mossgate', name: 'Rare Stock',
            foeName: 'Grafter Cerewick', foeElement: 'wax', difficulty: 3, hpMult: 0.95,
            gimmick: '', at: { x: 1210, y: 336 }, coins: 55,
            look: { body: 0xc0a88a, accent: 0x6a4a1e, hat: 'wizard', traits: ['tool', 'lantern', 'apron'], size: 1.0, eye: 0xffd88a },
            challenge: [
              'Elder-stock! A living shoot off a hundred-year corpse. The Empress has nothing like it in all her hedges.',
              'One clean cut, a dab of wax, a bandage of bast, and it grows on her wall for ever. Grafting is a kindness.',
              'Out of the way, visitor. Or I will wax you to the floor and graft the shoot through your hat.',
            ],
            beaten: ['My wax has gone cold. ...Keep your shoot. It would not have taken. Elder-stock never does. It is too stubborn.'],
          },
        },
        hint: 'Drive off Grafter Cerewick, who has come for the shoot',
      },
    ],
    complete: [
      'He went off up the north road dripping wax and muttering about stubborn stock. Stubborn! Ha! Good.',
      'While it is green, Mossgate is its own. I said it to my mother and she said it to hers. Now I say it to you.',
      'Take this, the last of my mother\'s tithe purse. She would want it spent on the one who fed it.',
    ],
    reward: { orbs: 4, coins: 40, also: ['seed:silkbriar:2', 'seed:flax:4'] },
  },

  {
    id: 'mossgate-seedlings', area: 'mossgate', name: 'Seedlings', giver: 'mossgate-linnet', requires: { questDone: 'mossgate-short-weight' },
    offer: [
      'My twins are seedlings in the Seed Ledger. Every season Registrar Quire measures them at the notch-post.',
      'A seedling that has not grown a finger since last season is "stunted", and a stunted child is owed for.',
      'It was a hungry winter. They have not grown a hair. Tansy Knott says she has an idea. Tansy always does.',
    ],
    accept: [
      'Tansy keeps the Knothole Emporium, inside the trunk on the east side. She will want paying in something.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'mossgate-store', lines: [
            'Ah, the Ashby twins. Quire measures the head, never the feet. Never once looked at a child\'s feet.',
            'Insoles. A finger thick. But they have to be light, or the twins will clump, and Quire has ears like a bat.',
            'Driftwood. When the sea has had a plank long enough there is hardly any plank left. Every wreck is full of it.',
            'Four good pieces, and I cut them to fit. Free. Do not tell anyone it was free. It ruins me.',
          ],
        },
        hint: 'Ask Tansy Knott at the Knothole Emporium for help',
      },
      {
        objective: {
          kind: 'deliver', npc: 'mossgate-store', item: 'good:driftwood', count: 4, lines: [
            'Feel that. Like holding a biscuit. Left foot, left foot, right… have they got three left feet between them?',
            'There. Take them over. Tell Linnet they squeak for the first hour. Tell the twins it is them.',
          ],
        },
        hint: 'Bring Tansy Knott 4 Driftwood. Ships cast off from here or the Heartwood Slips, and wrecks are full of it',
      },
      {
        objective: {
          kind: 'talk', npc: 'mossgate-linnet', lines: [
            'Burdock, stand up. Bryony, stand up. Oh, look at you. You are a finger taller, the pair of you!',
            'They walk like ducks on a deck. Never mind. Ducks on a deck pass the notch.',
            'There is Quire now, at the notch-post, with his tape and his ledger. He measures everyone twice.',
          ],
        },
        hint: 'Take the insoles to Linnet Ashby',
      },
      {
        objective: {
          kind: 'duel', area: 'mossgate',
          foe: {
            id: 'mossgate-seedlings-duel', court: 'mossgate', name: 'The Seed Ledger',
            foeName: 'Registrar Pellam Quire', foeElement: 'paper', difficulty: 3, hpMult: 1,
            gimmick: '', at: { x: 1430, y: 800 }, coins: 55,
            look: { body: 0xb8a48c, accent: 0x3a4a2a, hat: 'tophat', traits: ['book', 'glasses', 'scarf'], size: 1.05, eye: 0xc8f0a8 },
            challenge: [
              'Ashby, B. and Ashby, B. Twins. Seedlings, third season. Grown a finger, the both of them, overnight.',
              'Children do not grow a finger overnight. Weeds do. I should know; I have a column for weeds.',
              'Stand aside, visitor. I am going to measure them again. Properly. From the floor up. With their shoes off.',
            ],
            beaten: ['My ledger — my pages! ...Fine. "Ashby, twins. Thriving." There. I have written it. Go away.'],
          },
        },
        hint: 'Keep Registrar Quire, at the notch-post by the Knot Well, from measuring the twins again',
      },
    ],
    complete: [
      'He wrote THRIVING. In ink. In the Empress\'s own ledger. I watched him do it. Then I stole the page.',
      'They can take the insoles off at home. They can be exactly as tall as they are. That is all I ever wanted.',
      'Take this. It was put by for the stunted-fee. We will not be needing a stunted-fee.',
    ],
    reward: { orbs: 4, coins: 40, also: ['keep:patch:3', 'good:driftwood:6'] },
  },

  {
    id: 'mossgate-thumb-on-the-scale', area: 'mossgate', name: 'A Thumb on the Scale', giver: 'mossgate-weigher', requires: { princesOfIsle: 'life', count: 2 },
    offer: [
      'Twenty years I have read the beam. And for five of them, it has tipped short for more houses every season.',
      'Last night I weighed my own bread against the Empress\'s acorns. My bread. I came up short. I baked it.',
      'Before the acorns, Mossgate weighed with pounds of boneiron. They were melted down. For tidiness.',
    ],
    accept: [
      'Abelard Knell, in the Ossuary. His grandfather cut the old town pounds. Carvers keep their patterns. Ask him.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'ossuary-knell', lines: [
            'Mossgate pounds? I\'ve the pattern on that nail. Granddad set it by a baby. Everybody knew what that weighed.',
            'He\'d never have trusted brass. You can hide anything in brass. Boneiron\'s the same all the way through.',
            'Dig me some. The Underbones, north side. I\'ll cut you four, and I\'ll not sign them, if it\'s all the same.',
          ],
        },
        hint: 'Ask Abelard Knell, the bone-carver in the Ossuary Court, about the old town pounds',
      },
      {
        objective: {
          kind: 'deliver', npc: 'ossuary-knell', item: 'good:boneiron', count: 10, lines: [
            '*scrape… scrape…* One. Two. *scrape* Three. There\'s a bit over on four. No there isn\'t. Four.',
            'Put them in your pack at the bottom. If anybody asks, they\'re doorstops. They would be good doorstops.',
          ],
        },
        hint: 'Bring Abelard Knell 10 Boneiron from the Underbones',
      },
      {
        objective: {
          kind: 'talk', npc: 'mossgate-weigher', lines: [
            'One pound in this pan. One brass acorn in that. Look at the beam. Look at it go.',
            'Heavier. Every acorn is heavier than the pound it says it is. Hollow brass, full of lead. Five years.',
            'Every house I read short. Every cart. And there is Master Plumb, coming to see why I stopped.',
          ],
        },
        hint: 'Bring the four pounds to Agnes Tare at the scales',
      },
      {
        objective: {
          kind: 'duel', area: 'mossgate',
          foe: {
            id: 'mossgate-thumb-on-the-scale-duel', court: 'mossgate', name: 'Weighed and Found Wanting',
            foeName: 'Master of Scales Brannock Plumb', foeElement: 'justice', difficulty: 4, coins: 70,
            gimmick: '', at: { x: 1770, y: 1150 },
            look: { body: 0x9a8670, accent: 0xc9a44a, hat: 'mitre', traits: ['book', 'cane', 'beard'], size: 1.25, eye: 0xd8f070 },
            challenge: [
              'Mistress Tare. Your beam has stopped. And there is iron in my pan. Honest iron. Very illegal.',
              'The Empress\'s pound is what the Empress says a pound is. The garden needs more cuttings. The acorns grew.',
              'That is not a lie, visitor. That is the law, weighed. Step off my quay, or be weighed against it.',
            ],
            beaten: ['The beam is level. ...It was never level. I know. I always knew. I only brought the weights.'],
          },
        },
        hint: 'Make Master of Scales Brannock Plumb answer for the false weights, on the quay',
      },
    ],
    complete: [
      'His acorns are at the bottom of the harbour and four honest pounds are in the pan. I read them myself.',
      'Half of Mossgate weighed true this morning. Half. I counted the carts that did not go. I will always count.',
      'And this crate was behind the scales, under Plumb\'s seal. His thumb\'s worth, five years of it. Carry it off.',
    ],
    reward: { orbs: 7, coins: 110, crate: 'treasure-rare', also: ['good:amber:6', 'marks:8'] },
  },

  // ── The long one: one pair of boots, five courts ───────────────────
  {
    id: 'life-long', area: 'mossgate', name: 'A Pair of Boots', giver: 'mossgate-hollin', long: 'life', requires: { questDone: 'mossgate-short-weight' },
    offer: [
      'They took Tobias barefoot. He was asleep. He stood in that cart in his nightshirt and told me not to fuss.',
      'He is a hedge now. They say a hedge forgets. First names, then faces, and at the end it forgets it had feet.',
      'So I am going to make him boots. The best anybody made. You cannot look at your own boots and think "hedge".',
      'I have a pound and a quarter less than nothing, and a boy to hide. I cannot go round the courts. You can.',
    ],
    accept: [
      'Start with thread. Everything starts with thread. Tansy Knott at the Emporium will cut them out.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'harvest:silkbriar@life', count: 3 }, hint: 'Grow Silk Briar on Thornwild and harvest 3 beds (Gardening 9). The Bloom and Spore Courts have gardens' },
      {
        objective: {
          kind: 'deliver', npc: 'mossgate-store', item: 'good:briarsilk', count: 9, lines: [
            'Briarsilk! You could tow a boat with that. What size is he? Maud says "large". Thank you, Maud.',
            'I\'ll cut the uppers. You want nails for the soles, and heels, and something to keep the rain out.',
            'Knell in the Ossuary for nails. Ottilie at the sawmill has the only lathe. And for rain, ask a fisherman.',
          ],
        },
        hint: 'Bring Tansy Knott at the Knothole Emporium 9 Briarsilk',
      },
      {
        objective: {
          kind: 'deliver', npc: 'ossuary-knell', item: 'good:boneiron', count: 12, lines: [
            'Hobnails. For a hedge. …No, I\'m not laughing. Mostly what I make is for people who won\'t be needing it.',
            'Forty nails. I\'ve cut a letter on each. They read all round the sole. He\'ll leave his own name in the mud.',
            'Then if he ever forgets it he\'s only to look behind him.',
          ],
        },
        hint: 'Bring Abelard Knell 12 Boneiron from the Underbones, for hobnails',
      },
      {
        objective: {
          kind: 'deliver', npc: 'confection-jack', item: 'good:oil2', count: 8, lines: [
            'Two coats, and work it in with your thumb. I did it for forty winters. Still got the boots. Not the knees.',
            'I knew a Tobias Hollin. Came over for sugar. He\'d pay for two and say he\'d only had the one. Same one?',
            'Tell his missus he still owes me an argument about turnips.',
          ],
        },
        hint: 'Bring Licorice Jack at the Treacle Pool 8 Amber Oil, off Thornwild fish',
      },
      { objective: { kind: 'trade', what: 'wreck@life', count: 1 }, hint: 'Search a wreck in Thornwild\'s water. Ships\' boxes are full of leather' },
      {
        objective: {
          kind: 'deliver', npc: 'heartwood-ottilie', item: 'good:heartwood', count: 4, lines: [
            'I won\'t start the mill. But I\'ve a foot-lathe, and my own foot. Heels. Two. Hear how they knock?',
            'That\'s the last of it, then. Tansy can nail those on. And after that, who\'s going to carry them in?',
            'There\'s only one person goes through that glass door and comes back. You won\'t like her. Nobody does.',
          ],
        },
        hint: 'Bring Ottilie Spurwheel at the sawmill 4 Heartwood from an island, for the heels',
      },
      {
        objective: {
          kind: 'talk', npc: 'heartwood-espalier', lines: [
            'Boots. For the fourth hedge on the left. You had better come round here, out of the wind, where he cannot see.',
            'I take their shoes off them at this door. The order says burn them. …That cupboard is not full of brooms.',
            'A hundred and ninety pairs. I know whose each one is. I polish them on Sundays. I said they\'d get them back.',
            'Hollin, T. came without. I have had an empty peg for him since last spring. I have not liked looking at it.',
            'I can hold them up to the glass where he\'ll see. Not with Russet on the bough, though. He tells the Prince.',
          ],
        },
        hint: 'Take the boots to Sister Espalier, at the Glasshouse door in the crown of the Heartwood',
      },
      { objective: { kind: 'defeat', encounter: 'heartwood-leaf-fall' }, hint: 'Beat Autumn-Keeper Russet on the west bough, so nobody sees the boots go in' },
    ],
    complete: [
      'She held them up? And he moved? In no wind? Which way? …Down. He looked down. He looked at his feet.',
      'And she has hung them on his peg. He had a peg. All this time there was somebody in there keeping him a peg.',
      'I have been hating that woman for a year. I shall have to send her some honey. We\'re short. She can have it.',
      'This is for you. It was going to be for the pruners. Fennel wants a pair now. He is nine. He says "large".',
    ],
    reward: { orbs: 14, coins: 160, crate: 'treasure-epic', also: ['stone:luck:2', 'good:giantsap:1', 'good:fossil:1', 'marks:20'] },
  },
];
