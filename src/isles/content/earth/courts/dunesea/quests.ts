import type { EncounterDef, QuestDef } from '../../../../IslesTypes';
import { KITE_DUNE } from './area';

/**
 * The Dunesea Court's four side quests, and what they teach of fishing in sand: there are no shadows to cast at, only ripples, and what
 * makes them is long, dry and in no hurry.
 *
 * A pit the dune is coming for, a camp that has eaten nothing but dates, a library that went to sea a card at a time, and the boy with the
 * kite who grew up to be the wind. Each is somebody refusing to be buried.
 */

const ORUZ: EncounterDef = {
  id: 'dunesea-q-skipper-soup-duel',
  court: 'dunesea',
  name: 'The Hour Is Up',
  foeName: 'Glass-Timer Oruz Clepsy',
  foeElement: 'sand',
  difficulty: 3,
  hpMult: 0.95,
  gimmick: 'dunesea-quicksand',
  at: { x: 560, y: 1440 },
  look: { body: 0xc8b8a4, accent: 0xd0a040, hat: 'tophat', traits: ['glasses', 'book', 'cane'], size: 1.1, eye: 0xf4d68a },
  challenge: [
    'This glass holds one season of a tent\'s life. I turn it at the door. It runs. When it\'s through, so are they.',
    'Two fish is a part-payment. A part-payment stops nothing. Look — the last grains are going.',
    'Your hour is up too, I\'m afraid. Everyone\'s is, eventually. I simply keep the count.',
  ],
  beaten: ['…The glass is broken. I don\'t know how long anything has left. How does anyone live like this?'],
  coins: 80,
};
const HOLLIN: EncounterDef = {
  id: 'dunesea-q-drowned-library-duel',
  court: 'dunesea',
  name: 'A Weight the Hold Can\'t Carry',
  foeName: 'Sealer Dusk Hollin',
  foeElement: 'ruin',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 450, y: 690 },
  look: { body: 0x9a9088, accent: 0x5a5048, hat: 'hood', traits: ['tool', 'mask', 'satchel'], size: 1.2, eye: 0xd8d0c8 },
  challenge: [
    'I seal doors. A cell door in the Sepulchre, a library door in Hamra. It is the same trowel.',
    'Books are a weight the Hold can\'t carry. Every word is a stone somebody has to lift. I spare them.',
    'Put the cards down. They go under with the rest.',
  ],
  beaten: ['…I never read one. Not once in thirty years. Is that strange? I suppose that is strange.'],
  coins: 80,
};
const HASP: EncounterDef = {
  id: 'dunesea-q-last-sail-duel',
  court: 'dunesea',
  name: 'Chained to the Strand',
  foeName: 'Anchor-Master Hasp Ironside',
  foeElement: 'metal',
  difficulty: 4,
  hpMult: 1,
  gimmick: 'dunesea-sand-ships',
  at: { x: 1000, y: 905 },
  look: { body: 0xa8988a, accent: 0x4a4a50, hat: 'helmet', traits: ['beard', 'tool', 'apron'], size: 1.3, eye: 0xd8dade },
  challenge: [
    'You\'re looking at her sail. I\'ve chained ships forty years. I know when a man\'s looking at a sail.',
    'Every hull on the Strand is the Regent\'s ballast with a sail on it. A ballast stone doesn\'t go for a sail.',
    'You want it loose? The key\'s on my belt. Come and take it off me, out on the lanes.',
  ],
  beaten: ['…Take the key. Take her out. If anyone asks, the chain rusted. Chains do, out here.'],
  coins: 80,
};

export const DUNESEA_QUESTS: QuestDef[] = [
  // ── 1. Fish oil, before the sand will have you ───────────────────────
  {
    id: 'dunesea-s-pit-nine',
    area: 'dunesea',
    name: 'Before the Dune',
    giver: 'dunesea-nadia',
    offer: [
      'The dune over pit nine leans a hand\'s width more every night. Two nights left. Maybe one.',
      'If it covers the pit, the stone\'s forfeit. "The wind decided." Then they come for my brother.',
      'My grandmother had a trick. She greased the dune. I\'m not joking. She never told anybody what with.',
    ],
    accept: ['Ask Ezra, on the Strand. He greases runners for a living. If a ship slides on it, so will a dune.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'dunesea-ezra',
          lines: [
            'Grease a DUNE? Ha! Old Hazim\'s trick. I thought she was mad. Her pit was open fifty years.',
            'Fish oil. Storm Oil, out of this isle\'s own fish. It\'s what I put on the runners. Sand can\'t get a grip on it.',
            'Don\'t cast in the Sand Sea, mind. Not yet.',
            'It\'s all ripples, and it\'ll make a fool of you. Start in the harbour.',
          ],
        },
        hint: 'Ask Ezra Dunewright at the shipyard what would grease a dune',
      },
      { objective: { kind: 'trade', what: 'caught:quarrymouth-sea', count: 6 }, hint: 'Catch 6 fish in the harbour at Quarrymouth. Every one gives some Storm Oil' },
      {
        objective: {
          kind: 'deliver', npc: 'dunesea-nadia', item: 'good:oil3', count: 6,
          lines: [
            'It smells like a cat\'s opinion. All along the foot of it, then. Stand back. No. Further back than that.',
            'Look at it go! It\'s sliding! It\'s going round the pit like a fat man round a table!',
            'The stone\'s clear. Get down to Ezra and tell him to warp a ship in, before somebody notices.',
          ],
        },
        hint: 'Bring Nadia Hazim 6 Storm Oil at pit nine',
      },
      {
        objective: {
          kind: 'talk', npc: 'dunesea-ezra',
          lines: [
            'She\'s alongside. Hand it up. One, two, three, four. That\'s the Hazims\' weight and a bit. She sails tonight.',
            'Ah. Look who\'s coming up the south road with a shovel over her shoulder. Petra.',
            'She\'ll say it\'s treasure trove. Anything that comes up out of Old Hamra belongs to the Palace.',
            'Don\'t let her. Not this stone. This stone is a boy staying home.',
          ],
        },
        hint: 'Tell Ezra the stone is clear and ready to load',
      },
      { objective: { kind: 'defeat', encounter: 'dunesea-buried-treasure' }, hint: 'Beat Digger Petra (Buried Treasure) at the open dig before she claims the stone' },
    ],
    complete: [
      'Petra went home with sand in her shovel and nothing else. Ezra sailed at dusk. Pit nine paid.',
      'My brother came and sat on the lip all night and watched the dune.',
      'It didn\'t fall. It can\'t. It\'s too slippery.',
      'Take this. Please. It was going to be his digging money.',
    ],
    reward: { orbs: 8, coins: 80, also: ['keep:groundbait:4', 'good:pearl:2', 'xp:fishing:300'] },
  },

  // ── 2. The sand itself ───────────────────────────────────────────────
  {
    id: 'dunesea-s-soup',
    area: 'dunesea',
    name: 'Sandswimmer Soup',
    giver: 'dunesea-yusuf',
    skill: { id: 'fishing', at: 40 },
    offer: [
      'The camp\'s had dates for nine days. Just dates. I counted. I\'ve started to look like one.',
      'There\'s fish in the sand. Long ones. Sandswimmers. Only they won\'t bite for me. My rod\'s a stick with a nail.',
      'You\'ve got a real one. Gran knows how you do it. She won\'t show me. She says I talk too much.',
    ],
    accept: ['She\'s by the fire in the camp. Don\'t tell her I said she\'s old. I didn\'t say it. I just thought it.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'dunesea-sefa',
          lines: [
            'Sit. So. In water you look for the shadow. Sand has no shadows in it. Sand has manners. It only ripples.',
            'A ring on the sand, where there is no wind to make one.',
            'That is a back going under. Cast at the ring. Be quick.',
            'And be quiet. Yusuf could not be quiet for a fish if it was wearing a crown.',
          ],
        },
        hint: 'Ask Grandmother Sefa in the Sanded Camp how to fish in sand',
      },
      { objective: { kind: 'trade', what: 'caught:dunesea-sands', count: 5 }, hint: 'Catch 5 fish in the Sand Sea. Cast where the sand ripples' },
      {
        objective: {
          kind: 'deliver', npc: 'dunesea-sefa', item: 'fish-sandswimmer', count: 2,
          lines: [
            'Two! And look at the length of them. You boil them twice. Once for the sand, and once for the soup.',
            'Oh, no. Here comes the Glass-Timer with his hourglass under his arm. He turns it at every tent.',
            'When the sand\'s through, a tent that hasn\'t paid is taken down. He says fish are payment. In kind.',
          ],
        },
        hint: 'Bring 2 Sandswimmers to Grandmother Sefa. They live in the Sand Sea and nowhere else',
      },
      { objective: { kind: 'duel', area: 'dunesea', foe: ORUZ }, hint: 'Stop Glass-Timer Oruz before his hourglass runs out over the camp' },
      { objective: { kind: 'trade', what: 'grade:silver@earth', count: 1 }, hint: 'Yusuf has told the whole camp you will land a big one. Catch a fish of silver grade or better' },
    ],
    complete: [
      'IT WAS THIS BIG. I told everyone it was THIS big, and then it WAS. That has never happened to me before.',
      'Gran burned the hourglass frame under the pot. It burned blue!',
      'And there\'s no more sand in the soup than usual.',
      'She says give you this. She was saving it to outrun the wind. She says you need it more, and also she\'s old.',
    ],
    reward: { orbs: 8, coins: 80, potions: ['speed:b'], also: ['keep:sweetbait:4', 'good:oil3:8', 'marks:8'] },
  },

  // ── 3. What eats the things that eat the cards ───────────────────────
  {
    id: 'dunesea-s-library',
    area: 'dunesea',
    name: 'The Drowned Library',
    giver: 'dunesea-sabil',
    skill: { id: 'fishing', at: 50 },
    offer: [
      'The Library had a catalogue. One card for every book, and on the card, where in the sand the book lies.',
      'Nine thousand cards, in good goatskin.',
      'When the Sealer filled the door, he tipped the drawers into the Sand Sea.',
      'I thought: well, that is that. And then young Yusuf came and asked me what "Poets, L to N" means.',
      'He had it out of a fish. The fish have been eating my catalogue. In a sense, they are the catalogue.',
    ],
    accept: ['Start with the small ones. I shall sharpen a pencil. I have not sharpened a pencil in eleven years.'],
    stages: [
      { objective: { kind: 'trade', what: 'caught:dunesea-sands', count: 10 }, hint: 'Catch 10 fish in the Sand Sea, and keep the cards that fall out of them' },
      { objective: { kind: 'trade', what: 'grade:gold@earth', count: 1 }, hint: 'The oldest fish have eaten the most. Land one of gold grade or better anywhere in Bedrock Hold' },
      {
        objective: {
          kind: 'talk', npc: 'dunesea-sefa',
          lines: [
            'Sabil sent you? Show me. "Atlases, room six." "Camels, stories about." Half of them I told him myself.',
            'There are no cards here from rooms eight and nine.',
            'So nothing you have caught has been near rooms eight and nine.',
            'There is a thing that follows the fish. It eats them off your line. I would think that it is very well read.',
          ],
        },
        hint: 'Take the cards to Grandmother Sefa, who knows what is missing',
      },
      { objective: { kind: 'trade', what: 'snatcher@earth', count: 1 }, hint: 'Land a Snatcher in the isle\'s waters. Let it take the fish off your line, then reel it in instead' },
      {
        objective: {
          kind: 'deliver', npc: 'dunesea-sabil', item: 'good:oil3', count: 10,
          lines: [
            'The whole of room nine! In one fish! And it had put them in ORDER. I have worked with people who could not.',
            'A little oil between each, or they stick. There. Nine thousand. I know where every book in Hamra is.',
            'There is a man in grey on the bell-tower road. He has a trowel. Would you go and stand in front of him?',
          ],
        },
        hint: 'Bring Brother Sabil 10 Storm Oil, to unstick the cards',
      },
      { objective: { kind: 'duel', area: 'dunesea', foe: HOLLIN }, hint: 'Face Sealer Dusk Hollin under the bell-tower before he takes the catalogue' },
    ],
    complete: [
      'I dug where the card said. An arm\'s length down. "Islands With No Names, a List." It is a very long list.',
      'Hollin came by after. He asked if there was anything on trowels. Room two. I lent it to him. He signed for it.',
      'Take these. The crate was under the atlases. And the bait is my own recipe. I have had time to think about it.',
    ],
    reward: { orbs: 10, coins: 100, crate: 'treasure-common', also: ['keep:bloodbait:3', 'good:spiritscale:2', 'stone:luck:2', 'marks:16'] },
  },

  // ── 4. The boy with the kite ─────────────────────────────────────────
  {
    id: 'dunesea-s-kite',
    area: 'dunesea',
    name: 'Where the Wind Goes',
    giver: 'dunesea-qadira',
    requires: { courtReady: 'dunesea' },
    offer: [
      'All five of his. He\'s on the windward gallery, and the vanes are spinning in a circle. That means him.',
      'You should know who you\'re fighting. Ask Sefa in the camp about the boy with the kite. She was there.',
      'Then go and stand on the kite dune, south of the oasis. I will not tell you what to do after that.',
    ],
    accept: ['Sefa, then the kite dune. The wind will be against you all the way. It always is.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'dunesea-sefa',
          lines: [
            'Sirocco. He was a quiet boy. He made a kite out of a tent-wrap and flew it off the dunes. It flew so well.',
            'His father saw it over the Palace and called it a thing that went where it was not told. He buried it.',
            'The kite, the string, the dune he flew it from. The boy watched. Then he decided he would be the wind.',
          ],
        },
        hint: 'Ask Grandmother Sefa about the boy with the kite',
      },
      {
        objective: { kind: 'visit', area: 'dunesea', at: { x: KITE_DUNE.x, y: KITE_DUNE.y + 10 }, r: 70, label: 'The kite dune' },
        hint: 'Stand on the kite dune south of the oasis',
      },
      {
        objective: {
          kind: 'talk', npc: 'dunesea-ezra',
          lines: [
            'A kite. For HIM. I ought to throw you off the Strand. …It wants sailcloth, a kite. Good, old, soft sailcloth.',
            'The Sabra\'s got the best in the yard.',
            'First hull I ever built, forty-one years old. They\'re breaking her up for ballast.',
            'She\'s chained to the post, and the sail\'s chained to her. The Anchor-Master has the key. He chains everything.',
          ],
        },
        hint: 'Ask Ezra Dunewright what a kite could be made of',
      },
      { objective: { kind: 'duel', area: 'dunesea', foe: HASP }, hint: 'Take the chain key off Anchor-Master Hasp on the Strand' },
      {
        objective: {
          kind: 'deliver', npc: 'dunesea-ezra', item: 'good:oil3', count: 3,
          lines: [
            'Oil for the cloth, or the sand will eat it in a week. Rub it in. Gently. She\'s an old lady.',
            'Before I cut her, I ran her down the Strand and back. Sail full. Nobody stopped me. That was her last one.',
            'There\'s your kite. It\'s the same red as a tent-wrap. I don\'t know if he\'ll remember. I would.',
          ],
        },
        hint: 'Bring Ezra 3 Storm Oil to proof the sailcloth. Any fish on this isle has some',
      },
      { objective: { kind: 'prince', prince: 'sirocco' }, hint: 'Face Prince Sirocco at the Palace of Winds' },
    ],
    complete: [
      'He climbed my tower last night with a kite under his arm, and asked what the weather would be.',
      'I told him: still.',
      'He asked whether a kite would fly in still air. I said no. He said good, then he would have to run with it.',
      'He ran for an hour. He fell over twice. I have watched the wind for thirty years, and never seen it laugh.',
      'Take the Palace\'s wind-money. He says he won\'t be needing to buy any more wind.',
    ],
    reward: { orbs: 10, coins: 160, also: ['good:rubbercloth:6', 'good:oil3:10', 'stone:fast:1', 'marks:12'] },
  },
];
