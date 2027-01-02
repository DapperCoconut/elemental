import type { QuestDef } from '../../../../IslesTypes';
import { CORKWELL, FERRULE, HAZE, QUIRE, RIME } from './foes';

/** Starfall mines what falls on it. Each of these wants something out of the crater, and then wants it defended. */
export const STARFALL_QUESTS: QuestDef[] = [
  {
    id: 'starfall-s-paid', area: 'starfall', name: 'Paid in Full', giver: 'starfall-brightwell',
    offer: [
      'Corvin paid his breath to the last puff. Here\'s the stub. And still his star was inked and he was corked.',
      'Registrar Dimm keeps the Ledger. He\'s not cruel. Just tired. He might listen to someone with breath to spare.',
      'Will you ask him? I\'d go, but every word up here costs, and I\'ve hardly any left.',
    ],
    accept: ['The Registry\'s west of the plaza, all columns. Dimm will be at his desk. He\'s always at his desk.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'starfall-dimm',
          lines: [
            'Brightwell. Inked on the ninth. "In arrears." Paid receipts go on the spike, so let me see.',
            '...The spike is empty. It\'s never empty. Quire empties it. Into the... oh. Oh, no. There is a shaft.',
          ],
        },
        hint: 'Ask Registrar Dimm at the Registry of Stars why Corvin Brightwell\'s star was inked',
      },
      {
        objective: {
          kind: 'talk', npc: 'starfall-halloran',
          lines: [
            'Receipts? So THAT is what it is. Comes down my shaft every Friday like snow. I thought it was the almanac.',
            'I kept them. They light a pipe lovely. Brightwell, Brightwell... here. Paid. Stamped. A little bit singed.',
            'And have him a plate that won\'t take ink. Boneiron. Nothing sticks to it. I\'ve tried jam.',
          ],
        },
        hint: 'Ask Halloran Tail at the Crater Works about receipts down the shaft',
      },
      { objective: { kind: 'trade', what: 'mined:boneiron', count: 10 }, hint: 'Dig 10 Boneiron. The Crater Works has plenty' },
      {
        objective: {
          kind: 'talk', npc: 'starfall-dimm',
          lines: [
            'The receipt. And a new plaque. BRIGHTWELL, C. I shall cut the letters myself. I used to be good at letters.',
            'Look at that. I spilled a whole pot on it and it ran straight off onto my shoes. Wonderful. Oh. Here is Quire.',
          ],
        },
        hint: 'Bring the receipt and the boneiron to Registrar Dimm',
      },
      { objective: { kind: 'duel', area: 'starfall', foe: QUIRE }, hint: 'Clerk Quire has seen the plaque. Face him by the Registry steps' },
    ],
    complete: [
      'Dimm came himself. He screwed it to our wall and polished it with his own sleeve. Corvin\'s star is shining.',
      'They say his bottle\'s still up in the Lung. But the debt\'s gone. Here. It\'s the breath-money I\'d been saving.',
    ],
    reward: { orbs: 6, coins: 80, also: ['good:boneiron:5', 'keep:keg:3'] },
  },
  {
    id: 'starfall-s-poles', area: 'starfall', name: 'Sixteen Poles', giver: 'starfall-sconce',
    offer: [
      'Sixteen lanterns, every night, up and down the ladders. And the motes I catch are the size of a crumb now.',
      'So I climb twice. And the meter-house reads me like a racehorse. I\'m one bad reading from becalmed.',
      'Something is eating the light, and something is wrong with that glass. I haven\'t the breath to chase both.',
    ],
    accept: ['Halloran sees everything that falls. If there\'s less light about, he\'ll know where it went.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'starfall-halloran',
          lines: [
            'It runs into the Starpool, same as ever, and then it runs out again up a copper pipe. Lamp-Office.',
            'You can\'t pull that copper bare-handed. I did, once. I was three inches taller for a week.',
            'Amber. The current won\'t go through amber. Get enough to line a pair of gloves.',
          ],
        },
        hint: 'Ask Halloran Tail at the Crater Works where the light is going',
      },
      { objective: { kind: 'trade', what: 'mined:amber', count: 4 }, hint: 'Dig 4 Amber to line the gloves' },
      { objective: { kind: 'duel', area: 'starfall', foe: FERRULE }, hint: 'Pull the copper, and face Lampwright Ferrule at the siphon, on the Starpool\'s east rim' },
      { objective: { kind: 'trade', what: 'guard:starfall:3', count: 1 }, hint: 'The brightest stars are under a snail. Beat the Misplaced Comet on floor 3 of the Crater Works' },
      {
        objective: {
          kind: 'talk', npc: 'starfall-hobb',
          lines: [
            'Sconce\'s reading? Here, on the frost-glass. You breathe on it, the fog spreads, I read off the rings.',
            'Hm. That\'s a lot of fog for one small woman. That\'s... that\'s a big man\'s fog. A big, cold man\'s.',
            'The Assessor reads the glass before I do. Every morning. Breathing very close to it. Oh, Rime, you devil.',
          ],
        },
        hint: 'Ask Ansel Hobb at the Cloud Line meter-house to show you Ottoline\'s reading',
      },
      { objective: { kind: 'duel', area: 'starfall', foe: RIME }, hint: 'Catch Frost-Assessor Rime at his glass, by the meter-house' },
    ],
    complete: [
      'My true reading. Half what I\'ve been paying. HALF. I\'ve been breathing for that man for three years.',
      'Sixteen poles lit, one climb each. If you see me running up a ladder after this, it\'s just for joy.',
    ],
    reward: { orbs: 8, coins: 110, also: ['good:moonrock:6', 'good:amber:3'] },
  },
  {
    id: 'starfall-s-newstar', area: 'starfall', name: 'Ashwick\'s Star', giver: 'starfall-dot', skill: { id: 'mining', at: 36 },
    offer: [
      'I found a new star and nobody will believe me because I\'m nine. Grandad\'s scope isn\'t big enough to PROVE it.',
      'The Great Telescope could. But Galilee won\'t let anyone near the big lens. He says it\'s the Prince\'s.',
      'And Mum says the Court Astrologer is going to "register" it. With a horoscope. A BAD one. About us.',
    ],
    accept: ['New stars shed bits. That\'s science. Get a bit, then show it to Professor Sextant. She believes in bits.'],
    stages: [
      { objective: { kind: 'trade', what: 'mined:starmetal', count: 3 }, hint: 'Collect 3 Star Metal: break the stars that fall into the Crater Works. Hot ones give more' },
      {
        objective: {
          kind: 'talk', npc: 'starfall-sextant',
          lines: [
            'Give me that. Ow. Good. Green at the edges. Nothing in my forty years of plates is green at the edges.',
            'So it is new. But a court wants a picture, not an old woman\'s thumb. You need the big lens.',
          ],
        },
        hint: 'Show the star metal to Professor Sextant by the Eclipse Terrace road',
      },
      { objective: { kind: 'defeat', encounter: 'starfall-telescope' }, hint: 'Beat Astronomer Galilee (Telescope) at the Great Telescope' },
      {
        objective: {
          kind: 'talk', npc: 'starfall-sextant',
          lines: [
            'Past the Kite\'s tail... There. Oh, there it is. A nova. A real one. I need to sit down. I am sitting down.',
            'And here\'s the Registry\'s draft: "Ill Wind over the Ashwicks, a portent of debt." Signed Mirabel Haze.',
            'A bad omen raises a house\'s rate. So let everyone see it first. Stardust, thrown up, draws the sky as it is.',
          ],
        },
        hint: 'Take the plate back to Professor Sextant',
      },
      { objective: { kind: 'trade', what: 'craft:stardust', count: 1 }, hint: 'Make a Stardust Potion at any workbench (Crafting 36: 1 Star Metal, 4 Moonrock)' },
      { objective: { kind: 'duel', area: 'starfall', foe: HAZE }, hint: 'Court Astrologer Mirabel Haze is posting the false horoscope on the plaza. Stop her' },
    ],
    complete: [
      'IT\'S MINE. Well, it\'s the sky\'s. But I get to name it. I\'m calling it Ashwick\'s Star. After all of us.',
      'Here. My pocket money. And Grandad says have his Angler Potion. He only ever falls asleep.',
    ],
    reward: { orbs: 7, coins: 90, potions: ['angler:b'], also: ['good:starmetal:2', 'stone:luck:1', 'marks:3'] },
  },
  {
    id: 'starfall-s-nova', area: 'starfall', name: 'The Evening Star', giver: 'starfall-keel', requires: { courtReady: 'starfall' },
    offer: [
      'Every champion on the summit beaten. The Ledger\'s quiet. The Prince hasn\'t inked a star in three nights.',
      'Put him out and somebody will come down from the Lung to see why it is dark. They come down MY stair.',
      'So before you go up his tower, I want a bar on my gate. I have asked for one for twenty years. In writing.',
    ],
    accept: ['Boneiron. Anything less and they will walk through it. I have seen what they make the corks out of.'],
    stages: [
      { objective: { kind: 'trade', what: 'mined:boneiron', count: 12 }, hint: 'Dig 12 Boneiron for the bar on the Last Stair' },
      {
        objective: {
          kind: 'talk', npc: 'starfall-keel',
          lines: [
            'Lovely. Listen to that. CLANG. I have waited twenty years to make that noise.',
            'Now go and see Dimm. He has found something in the Ledger and he has gone a funny colour.',
          ],
        },
        hint: 'Bring the boneiron to Warden Keel at the Last Stair',
      },
      {
        objective: {
          kind: 'talk', npc: 'starfall-dimm',
          lines: [
            'Everybody has a star in here. Everybody. So I thought, where is his? And I went back to the first page.',
            'There. "Nova." He has never paid a breath in his life. Nine hundred and four thousand in arrears.',
            'By his own law I should ink it. But I have given up ink. Would you mind seeing to it some other way?',
          ],
        },
        hint: 'See what Registrar Dimm has found in the Ledger of Stars',
      },
      { objective: { kind: 'prince', prince: 'nova' }, hint: 'Defeat Prince Nova at the Zenith Tower, on the north-west spur' },
      {
        objective: {
          kind: 'talk', npc: 'starfall-keel',
          lines: [
            'It is dark and it is quiet. And now there is somebody knocking on my bar. Politely. That is the worst kind.',
            'That will be Corkwell. Shall I open it? I am going to open it. I want to watch this.',
          ],
        },
        hint: 'Go back to Warden Keel at the Last Stair',
      },
      { objective: { kind: 'duel', area: 'starfall', foe: CORKWELL }, hint: 'Bottler-General Corkwell has come to cork the summit. Stop him on the Last Stair' },
    ],
    complete: [
      'The Evening Star is set, and Corkwell\'s crates are rolling down the Cloudstair, empty. Listen to them clatter.',
      'One cork on the Lung\'s door has popped. His. Take this, all of it. I\'ve nothing to spend it on but lamp-oil.',
      'When all six corks pop, the Lung will open. I\'ll be here. I have a bar to polish.',
    ],
    reward: { orbs: 9, coins: 150, crate: 'treasure-rare' },
  },
];
