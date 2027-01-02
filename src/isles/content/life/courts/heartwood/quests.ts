import type { QuestDef } from '../../../../IslesTypes';

/**
 * Four stories from the trunk and the slips under it, where the root pool runs out to sea: a pipe that is drinking the harbour, a
 * sawmill that must never turn, a widow ringed for pruning, and what the Rootwarden has not told anybody for forty years. They
 * teach wrecks and currents, charting and cargo, kelp, and the Gulper.
 *
 * Duel foes: metal, chalk (Paint), water, slime (Venom), fire. None of them is a champion's element.
 */
export const HEARTWOOD_QUESTS: QuestDef[] = [
  {
    id: 'heartwood-s-drinking-pipe', area: 'heartwood', name: 'The Drinking Pipe', giver: 'heartwood-mossjaw',
    offer: [
      'This pool goes down, and then it goes out. Under the roots, into the sea. That\'s how we ship timber.',
      'See the moss line on that root? That was the water a month ago. Ships don\'t float on moss.',
      'The Glasshouse sank an iron pipe in my slips to water her hedges. The hedges that used to be people.',
      'I want to stop it up. But it\'s ship\'s iron, that pipe. It only minds other ship\'s iron.',
    ],
    accept: [
      'There\'s wrecks off the port with nothing better to do. Bring me back a piece of one.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'heartwood-ottilie', lines: [
            'A pipe that size? Oak, a good lot of it, and something iron through the middle so it can\'t be drawn.',
            'Driftwood\'s best. It\'s been wet so long it\'s stopped minding. Cast off from the slips and look for a mast.',
            'Hull gets a knock, patch it. Mind the gulls. And ride a current if you find one, it\'s less rowing.',
          ],
        },
        hint: 'Ask Ottilie Spurwheel at the sawmill what would stop an iron pipe',
      },
      { objective: { kind: 'trade', what: 'current', count: 1 }, hint: 'Cast off from the Heartwood Slips and ride a current (Seafaring 5)' },
      { objective: { kind: 'trade', what: 'wreck', count: 1 }, hint: 'Search a wreck. The first is always in sight of the port' },
      {
        objective: {
          kind: 'deliver', npc: 'heartwood-mossjaw', item: 'good:driftwood', count: 10, lines: [
            'Lovely stuff. Look at that grain. And there\'s a rudder-pin in it still. That\'s our iron. Hold this. Hold that.',
            'In she goes. Hear it? It\'s trying to drink and it can\'t. I had an uncle made that noise.',
            'Ah. And that\'ll be Mudge, come to see why the Empress\'s hedges have gone quiet.',
          ],
        },
        hint: 'Bring Gaffer Mossjaw 10 Driftwood to plug the pipe',
      },
      {
        objective: {
          kind: 'duel', area: 'heartwood',
          foe: {
            id: 'heartwood-pool-duel',
            court: 'heartwood',
            name: 'Water Rights',
            foeName: 'Sluice-Reeve Mudge',
            foeElement: 'water',
            difficulty: 4,
            gimmick: '',
            at: { x: 770, y: 1690 },
            look: { body: 0x6a7a72, accent: 0x2a5a4c, hand: 0x4f9e86, hat: 'souwester', traits: ['tool', 'book'], size: 1.15, eye: 0xbfe6dc },
            challenge: [
              'That valve is Glasshouse property, and so is every drop it drinks. The hedges are very thirsty this season.',
              'Hands off my pipe. The Empress\'s topiary doesn\'t water itself — though some of it tries.',
            ],
            beaten: ['The valve\'s bent. I can\'t open it. I\'ll... report that it\'s bent. In a week or so.'],
            coins: 90,
          },
        },
        hint: 'Stop Sluice-Reeve Mudge at the root pool',
      },
    ],
    complete: [
      'Valve bent shut! And the slips are coming up. I floated a boat this morning that\'s been sulking a year.',
      'You want the foresters, if you\'re going out again. Once a day they\'ll mark you an island nobody\'s on.',
      'Here. Old timber money. I\'ve nothing to spend it on but string.',
    ],
    reward: { orbs: 6, coins: 70, also: ['keep:patch:4', 'good:driftwood:8', 'xp:seafaring:200'] },
  },

  {
    id: 'heartwood-s-mill', area: 'heartwood', name: 'The Mill Must Not Run', giver: 'heartwood-ottilie', skill: { id: 'seafaring', at: 10 },
    offer: [
      'Every night I knock four oak wedges into the arbor so that blade can\'t turn. Every morning I check them.',
      'This morning they were gone. Pulled, and planed into pencils. Kerf left me one. It says "Mill" on it.',
      'I want wedges he can\'t pull. Red heartwood. It swells when it\'s hit. But I won\'t cut it off this tree.',
      'There\'s other trees. On islands. Nobody lives in those. I\'d want somebody to check that nobody lives in those.',
    ],
    accept: [
      'Twig\'s been up every branch of this one and says you can see land. Ask, and then ask at the slips.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'heartwood-twig', lines: [
            'I can see LOADS. There\'s a green one, and one like a loom, and one that\'s just a hill with a hole in it.',
            'The hill\'s got a red tree. I waved at it. It\'s the only tree I ever waved at that didn\'t have a face.',
            'The foresters do a mark on your chart at the slips, once a day. They won\'t tell you it\'s because of me.',
          ],
        },
        hint: 'Ask Twig Ashlock, on the trunk, about islands',
      },
      { objective: { kind: 'trade', what: 'island', count: 1 }, hint: 'Find a new island. The foresters at the slips mark one on your chart each day (CHARTING)' },
      {
        objective: {
          kind: 'deliver', npc: 'heartwood-ottilie', item: 'good:heartwood', count: 5, lines: [
            'No door in it? No spile? You\'re sure? Good. Then it\'s only wood. Tap, tap. Tap. Hear it grip?',
            'Now this. The spare teeth for the blade, packed as soap. I want them a long way from here. Anywhere.',
          ],
        },
        hint: 'Bring Ottilie Spurwheel 5 Heartwood from an island',
      },
      { objective: { kind: 'trade', what: 'cargo', count: 1 }, hint: 'Deliver a cargo from the slips, with the saw\'s teeth under it' },
      {
        objective: {
          kind: 'duel', area: 'heartwood',
          foe: {
            id: 'heartwood-mill-duel',
            court: 'heartwood',
            name: 'First Cut',
            foeName: 'Sawyer-Foreman Kerf',
            foeElement: 'metal',
            difficulty: 4,
            gimmick: '',
            at: { x: 1700, y: 1640 },
            look: { body: 0x7a6a5a, accent: 0x2c2f31, hand: 0x585e60, hat: 'helmet', traits: ['tool', 'book', 'apron'], size: 1.25, eye: 0xd8dce0 },
            challenge: [
              'Order of the prince: one bough, short of tithe, to be milled. The Larchmere bough. It\'s on the paper.',
              'A mill that never runs is a mill that\'s been wasted. Step away from the chain. I\'ve waited years for this.',
            ],
            beaten: ['Fine. FINE. The paper can wait. Papers always wait. ...My crowbar\'s bent. That was my good crowbar.'],
            coins: 90,
          },
        },
        hint: 'Stop Sawyer-Foreman Kerf pulling the wedges again',
      },
    ],
    complete: [
      'Kerf bent a crowbar on them, and then he bent himself. The blade hasn\'t moved a hair. You did that.',
      'A letter came about the teeth. Some harbour I\'ve never heard of says the soap is sharp and they\'ll take more.',
      'Here, the mill fund. And there\'s a chest behind the mill. It was Kerf\'s pencils. It isn\'t now.',
    ],
    reward: { orbs: 7, coins: 80, also: ['good:heartwood:6', 'keep:patch:4', 'stone:fast:1'] },
  },

  {
    id: 'heartwood-s-short-measure', area: 'heartwood', name: 'Short Measure', giver: 'heartwood-larchmere', skill: { id: 'seafaring', at: 20 },
    offer: [
      'My spile was full on Sunday. Monday it was dry, and the bark round it scraped. Someone tapped me out.',
      'Two days to the season\'s turn. Short households get pruned. They\'ve already painted my ring.',
      'Resinia taps the lower terrace for the prince. If anyone knows where my sap went, she does.',
    ],
    accept: [
      'I\'m eighty-one. I\'ve had my spile sixty years. It never ran dry till there were berries over it.',
    ],
    stages: [
      { objective: { kind: 'defeat', encounter: 'heartwood-sap-tap' }, hint: 'Beat Tapper Resinia at the taps on the lower terrace (Sap Tap)' },
      {
        objective: {
          kind: 'talk', npc: 'heartwood-bryony', lines: [
            'Mistletoe. Resinia only took what it left. It drinks the sap before the spile can. It never grew here.',
            'Salt kills it, but salt kills bark too. Kelpglass, now. That\'s salt with manners. Grows round islands.',
            'You\'ll want a keel cutter to get through a kelp bed. Bring me four good pieces and I\'ll grind them.',
          ],
        },
        hint: 'Ask Herbwife Bryony Catkin about berries over the low knots',
      },
      {
        objective: {
          kind: 'deliver', npc: 'heartwood-bryony', item: 'good:sea2', count: 4, lines: [
            'Beautiful. You can see the sea in it. There. A pinch on each clump. Listen to them. They HATE it.',
            'That\'s the clumps. Now who planted them? Birds don\'t pick only the poor. Ask a climber. They see everything.',
          ],
        },
        hint: 'Bring Bryony 4 Kelpglass, cut from a kelp bed with a Keel Cutter (Seafaring 16)',
      },
      {
        objective: {
          kind: 'talk', npc: 'heartwood-twig', lines: [
            'The berry-lady! She comes up the scar at night with a basket. She squishes berries into the bark. I SAW.',
            'She said if I told anyone she\'d squish one on our knot. Our knot\'s already empty, so I don\'t care.',
          ],
        },
        hint: 'Ask Twig the climber who has been planting mistletoe',
      },
      {
        objective: {
          kind: 'duel', area: 'heartwood',
          foe: {
            id: 'heartwood-mistletoe-duel',
            court: 'heartwood',
            name: 'Parasite',
            foeName: 'Mab Viscum, the Berry-Woman',
            foeElement: 'slime',
            difficulty: 4,
            gimmick: '',
            at: { x: 1440, y: 700 },
            look: { body: 0x9aa88a, accent: 0x3e5523, hand: 0xf6f3ea, hat: 'hood', traits: ['satchel', 'mask'], size: 0.95, eye: 0xdff0b0 },
            challenge: [
              'The prince pays by the household. One clump, one short tithe, one pruning. It\'s honest work. It\'s growing work.',
              'You\'ve been salting my little darlings. They only want somewhere to drink. Like everyone.',
            ],
            beaten: ['Take the basket. Burn it. Don\'t breathe the smoke. ...I said don\'t breathe it, not hold your breath at me.'],
            coins: 90,
          },
        },
        hint: 'Catch Mab Viscum planting mistletoe up by the catwalks',
      },
      {
        objective: {
          kind: 'deliver', npc: 'heartwood-pollard', item: 'good:amber', count: 4, lines: [
            'Amber. For the Larchmere measure. Amber is sap that has had time to think. It is quite in order.',
            '…It weighs rather more than it should. I must be leaning on the beam. I do lean, at my age.',
            'Full measure, Larchmere. I\'ll write it in. Whitlow won\'t like it. He has already been sent with his brush.',
          ],
        },
        hint: 'Give Weigher Pollard 4 Amber for the Larchmere measure. The Underbones has it',
      },
      {
        objective: {
          kind: 'duel', area: 'heartwood',
          foe: {
            id: 'heartwood-tithe-duel',
            court: 'heartwood',
            name: 'The White Ring',
            foeName: 'Ringmarker Whitlow',
            foeElement: 'chalk',
            difficulty: 4,
            gimmick: '',
            at: { x: 840, y: 1200 },
            look: { body: 0xd8d0c0, accent: 0xf6f3ea, hand: 0xf6f3ea, hat: 'beanie', traits: ['tool', 'apron', 'pack'], size: 1.0, eye: 0xffffff },
            challenge: [
              'Pollard writes what he likes. I paint what I\'m told. The prince told me white, round the Larchmere knot.',
              'One more coat and the bark takes it for good. Then it heals over the door. Out of my light, climber.',
            ],
            beaten: ['All right. I\'ll scrub it. Whitewash comes off with vinegar, you know. Everyone thinks it\'s forever.'],
            coins: 90,
          },
        },
        hint: 'Stop Ringmarker Whitlow giving the Larchmere ring its last coat',
      },
    ],
    complete: [
      'The ring\'s coming off. Look, that\'s my bark under there. A bit pale. It hasn\'t seen the sun in a season.',
      'Bryony salted every clump on the terrace. The Pinewicks\' spile ran over. They had to fetch a hat.',
      'I put a potion by for when the pruners came. I\'ve looked at it every night for a month. You have it.',
    ],
    reward: { orbs: 7, coins: 90, potions: ['heal:b', 'growth:b'], also: ['good:sea2:4', 'marks:10'] },
  },

  {
    id: 'heartwood-s-grown-shut', area: 'heartwood', name: 'Grown Shut', giver: 'heartwood-hazel', skill: { id: 'seafaring', at: 28 }, requires: { courtReady: 'heartwood' },
    offer: [
      'Twenty-two doors on this tree the prince has had the bark grow shut over. Families behind every one, gone up.',
      'I tell everyone that none ever came down. Forty years I\'ve said it. It\'s what you say, with him listening.',
      'Eleven came down. At night, in my coat, one at a time. Mossjaw took them out through the slips.',
      'I don\'t know if one of them lived. I never could ask. Before you go up to him, I\'d like to know.',
    ],
    accept: [
      'Ask Mossjaw where he left them. He\'ll deny it. Tell him I\'ve still got the coat.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'heartwood-mossjaw', lines: [
            'What night boats? …She kept the coat. Well. I put them off on whatever was nearest. I couldn\'t stay out long.',
            'Small places. No names. I never drew a chart, in case somebody read it. You\'d have to go and look.',
            'And there\'s a Gulper on that run. It had a boat of mine. An empty one. I\'ve told myself it was the empty one.',
          ],
        },
        hint: 'Ask Gaffer Mossjaw about the night boats',
      },
      { objective: { kind: 'trade', what: 'island', count: 2 }, hint: 'Find 2 new islands. The foresters at the slips mark one each day (CHARTING)' },
      { objective: { kind: 'trade', what: 'gulper', count: 1 }, hint: 'Beat a Gulper. Chum brings one up' },
      {
        objective: {
          kind: 'talk', npc: 'heartwood-hazel', lines: [
            'Smoke? From a chimney? And washing. What sort of washing? Small. …Small washing. There weren\'t any small ones.',
            'Then somebody\'s had a… give me a moment. No, I\'m all right. I\'m sweeping. Look. I\'m sweeping.',
            'And that beast had nothing in it but an oar. Right. Go up there and bring him down. Then the knots open.',
          ],
        },
        hint: 'Tell Rootwarden Hazel what was on the islands',
      },
      { objective: { kind: 'prince', prince: 'birchbark' }, hint: 'Defeat Prince Birchbark in the Heartroom on the west bough' },
      {
        objective: {
          kind: 'duel', area: 'heartwood',
          foe: {
            id: 'heartwood-birchbark-duel',
            court: 'heartwood',
            name: 'Reprisal',
            foeName: 'Stump-Burner Cinderby',
            foeElement: 'fire',
            difficulty: 5,
            hpMult: 1.1,
            gimmick: '',
            at: { x: 1120, y: 1460 },
            look: { body: 0x5a4a3e, accent: 0x2a2420, hand: 0xff8a3a, hat: 'hood', traits: ['lantern', 'mask', 'tool'], size: 1.2, eye: 0xffb060 },
            challenge: [
              'Sent down from the Glasshouse. A tree that throws down its prince is a tree that needs clearing. Root first.',
              'The stairs burn quick, being roots. Step aside, Rootwarden\'s friend. The Empress\'s gardener has spoken.',
            ],
            beaten: ['My torch... in the pool. Hissing. The roots are too wet to take. They\'re always too wet.'],
            coins: 90,
          },
        },
        hint: 'Stop Stump-Burner Cinderby burning the root stairs',
      },
    ],
    complete: [
      'The prince down and the stairs whole. Listen. Can you hear it? Bark, cracking open, all up the trunk.',
      'Twenty-two doors. And Mossjaw\'s gone out in daylight, in my coat. Eleven to fetch, he says.',
      'Fourteen, now. Take this. Take all of it. When the last bud\'s open, the Glasshouse. Bring me the rest.',
    ],
    reward: { orbs: 7, coins: 130, crate: 'treasure-rare', also: ['good:heartwood:10', 'good:ambergris:1', 'stone:luck:1', 'marks:14'] },
  },
];
