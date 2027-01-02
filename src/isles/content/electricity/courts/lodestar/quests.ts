import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * The Lodestar Court's quests. Everything up here is pulled toward the one big stone, and the pier is the way to somewhere it cannot reach. From
 * the sea come ship's iron for an honest meter, glass that shines with no wire to it, pins for the rocks over Underhill, and a brass compass
 * the size of a plum.
 */

export const Q_METER = 'lodestar-s-reading-short';
export const Q_LIGHT = 'lodestar-s-cold-light';
export const Q_CHAINS = 'lodestar-s-keeper-chains';
export const Q_NORTH = 'lodestar-s-true-north';

// ── Who stands in the way ──────────────────────────────────────────────

const HASK: EncounterDef = {
  id: 'lodestar-q-short-meter-duel',
  court: 'lodestar',
  name: 'The Needle Is the Grid\'s',
  foeName: 'Meter-Reader Hask',
  foeElement: 'ice',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 640, y: 1310 },
  look: { body: 0xc4ccd4, accent: 0x3a6ee0, hat: 'tophat', traits: ['book', 'glasses', 'scarf'], size: 1.1, eye: 0xcfe4f0 },
  challenge: [
    'A sleeve on a meter. That is a theft from the Grid, and a lie told to a needle.',
    'I read what the needle says. I have read what it says for nineteen years. It has never once been warm.',
    'Step away from the dial. I am going to read it as it was.',
  ],
  beaten: ['…Full. It reads full. It has always read… no. I shall read what it says. That is all I ever did.'],
  coins: 100,
};

const GLINT: EncounterDef = {
  id: 'lodestar-q-cold-light-duel',
  court: 'lodestar',
  name: 'The Sky in the Glass',
  foeName: 'Lens-Warden Quartzby Glint',
  foeElement: 'crystal',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: 'lodestar-aurora',
  at: { x: 760, y: 1320 },
  look: { body: 0xe0e4ec, accent: 0x7fd0c0, hat: 'goggles', traits: ['glasses', 'book'], size: 1, eye: 0xcfeff0 },
  challenge: [
    'Storm Glass. Lightning struck the sea and the sea kept it. His Highness grinds it into lenses. Not windows.',
    'Five pieces on a windowsill, where anybody might enjoy them. That is waste. Waste is short.',
    'Hand them over. I will put the light where it belongs: in a telescope, pointed at something important.',
  ],
  beaten: ['…Keep them, then. I have more sky than I can read. I only wanted to be the one reading it.'],
  coins: 100,
};

const PLUMB: EncounterDef = {
  id: 'lodestar-q-keeper-chains-duel',
  court: 'lodestar',
  name: 'Near, Not Against',
  foeName: 'Quarry Foreman Plumb',
  foeElement: 'gravity',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'lodestar-lodestone',
  at: { x: 2040, y: 1460 },
  look: { body: 0xb0a090, accent: 0x262a3a, hat: 'miner', traits: ['tool', 'beard'], size: 1.3, eye: 0x8a4228 },
  challenge: [
    'A short house wants reminding what\'s over its head. I remind it. Gently. With a rock.',
    'Pins back in, are they? Then I\'ll show you what a stone does when it\'s let go. Come on the floor.',
  ],
  beaten: ['…Fine. Pinned they stay. Gaussen can float the cut round the long way. It\'s only a walk.'],
  coins: 100,
};

export const LODESTAR_QUESTS: QuestDef[] = [
  // ── 1. Iron that has been somewhere else ─────────────────────────────
  {
    id: Q_METER, area: 'lodestar', name: 'Reading Short', giver: 'lodestar-ada',
    offer: [
      'Two marks on my door, love. One more short reading and they take me up the Coil.',
      'I\'m not short. I crank my quota and more. The needle reads low, that\'s all. Every needle does, up here.',
      'Hask won\'t hear it. "The needle is the Grid\'s," he says. Could you find out what\'s wrong with it?',
    ],
    accept: [
      'Ottilie Cobalt at the compass stall on the Needle Road. If anyone knows a needle, she does.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'lodestar-cobalt', lines: [
            'Ada\'s meter? The stone\'s pulling on its needle. Every meter on the crag. Hask knows. Nobody fixes it.',
            'An iron sleeve would shut the stone out. But all the iron up here belongs to the stone already. It sulks.',
            'I want ship\'s iron. Iron that\'s been to sea and minded its own business. There\'s always a wreck off Terminus.',
            'Hollin has the pier, past the quarry road. He gives every caller a treasure chart a day. Take it. It\'s free.',
          ],
        },
        hint: 'Ask Ottilie Cobalt at the compass stall what\'s wrong with Ada\'s meter',
      },
      { objective: { kind: 'trade', what: 'wreck@electricity', count: 1 }, hint: 'Cast off from the Lodestar Pier and strip 1 wreck off Voltreach. The nearest lies off Terminus' },
      {
        objective: {
          kind: 'deliver', npc: 'lodestar-cobalt', item: 'good:scrapiron', count: 4, lines: [
            'Oh, that\'s lovely. That\'s iron with no opinions. Listen, you tap it and it doesn\'t lean anywhere.',
            'Round, and round, and a rivet. One sleeve. Put it over the dial and the stone can shout all it likes.',
            'It\'s a theft from the Grid, mind. So don\'t get caught. Or do. You look like you can.',
          ],
        },
        hint: 'Bring 4 Ship\'s Iron to Ottilie Cobalt',
      },
      {
        objective: {
          kind: 'talk', npc: 'lodestar-ada', lines: [
            'It goes over the top? Like a tea cosy? …Oh. Oh, look at the needle. Look at it GO.',
            'Full. It says full. I\'ve been full this whole time. Eleven years I\'ve been saying sorry to that thing.',
            'Love, there\'s a tall hat coming down the path. That\'s Hask. It\'s only dusk. He\'s early.',
          ],
        },
        hint: 'Fit the sleeve on Ada Lodestrom\'s meter, in Underhill',
      },
      { objective: { kind: 'duel', area: 'lodestar', foe: HASK }, hint: 'Stop Meter-Reader Hask stripping the sleeve off Ada\'s meter' },
    ],
    complete: [
      'He read it full! Same cranking, same arm, same night, and full! I sat down on the step and cried.',
      'Take this, love. They say you go up the Coil with a coin in your boot. I\'ve taken my boot off.',
    ],
    reward: { orbs: 8, coins: 70, also: ['keep:patch:3', 'good:driftwood:8'] },
  },

  // ── 2. A light with no wire ──────────────────────────────────────────
  {
    id: Q_LIGHT, area: 'lodestar', name: 'Cold Light', giver: 'lodestar-hollin', requires: { questDone: Q_METER },
    offer: [
      'Ada\'s needle\'s right, and her lamps still aren\'t on. It takes the Grid a year to find the switch again.',
      'But I\'ve seen things out there. Lightning hits the water and leaves glass behind, and the glass keeps a bit.',
      'No wire, no flame, so no meter can read it. Five good lumps would light her two windows. Fancy a sail?',
    ],
    accept: [
      'Look for the bright roads in the water. They run where the storms have been. Ride one end to end.',
      'And put the net out while you\'re about it. Glass floats, if it\'s in the mood.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'current@electricity', count: 2 }, hint: 'Ride 2 currents off Voltreach from ring to ring' },
      { objective: { kind: 'trade', what: 'cargo@electricity', count: 1 }, hint: 'Deliver 1 cargo taken on at Voltreach, so the harbour book has a reason for your trip' },
      {
        objective: {
          kind: 'deliver', npc: 'lodestar-ada', item: 'good:sea3', count: 5, lines: [
            'On the sill? All five? Oh, they\'re warm. No, they\'re not warm. They look how warm feels.',
            'Blue on my own wall, and not a wire near it. Come in, mind the cat. There\'s a cat! I can SEE her!',
            'Who\'s that on the path with a brass glass in her eye? Hollin said there\'d be one.',
          ],
        },
        hint: 'Bring 5 Storm Glass to Ada Lodestrom in Underhill',
      },
      {
        objective: {
          kind: 'talk', npc: 'lodestar-tamsin', lines: [
            'That\'s Glint. Lens-Warden. She took the glass eye out of my nan\'s rocking horse. For the Observatory, she said.',
            'She\'s on the Underhill road with a sack. I\'d come along and hit her, only my arms are on hire till nine.',
          ],
        },
        hint: 'Ask Tamsin Crank, on the Needle Road, who is asking about Ada\'s windows',
      },
      { objective: { kind: 'duel', area: 'lodestar', foe: GLINT }, hint: 'Face Lens-Warden Quartzby Glint on the Underhill road before she takes the glass' },
    ],
    complete: [
      'You can see Ada\'s window from my pier. Blue, like a bit of the sky came down to visit. I steer by it now.',
      'Have a Damage Potion. It was in my coat. It isn\'t my coat. I\'ve had it nine years and nobody\'s come for it.',
    ],
    reward: { orbs: 8, coins: 90, potions: ['damage:b'], also: ['keep:chum:4', 'part:scrap:4'] },
  },

  // ── 3. Where the rocks really hang ───────────────────────────────────
  {
    id: Q_CHAINS, area: 'lodestar', name: 'Keeper Chains', giver: 'lodestar-gaussen', skill: { id: 'seafaring', at: 48 },
    offer: [
      'Three boulders floated over Underhill. Cut stone. Iron in it, held up by the field, held down by chains.',
      'Foreman Plumb pulled the keeper pins last night. A household down there was short, he says. A lesson.',
      'I\'ve wedged them with spoons. SPOONS. I need iron for new pins, and I need to know how long I\'ve got.',
    ],
    accept: [
      'Nell combs the field. She\'ll know how it\'s drifting. The smith says she\'s wrong. The smith isn\'t under it.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'lodestar-nell', lines: [
            'It\'s moved a whole yard since spring! Plumb hangs his rocks by the Prince\'s map, and the map\'s forty years old.',
            'So they\'re not hanging where he thinks. They\'re hanging over the SCHOOL. I told Smith Ferrite. He said "hm".',
            'There\'s an older survey. The ship went down and somebody buried the box. Hollin\'s charts go to boxes.',
          ],
        },
        hint: 'Ask Nell Combe, by the Needle Road, how the field is drifting',
      },
      { objective: { kind: 'trade', what: 'chart', count: 1 }, hint: 'Follow 1 treasure chart to its cross and dig it up (a free one each day at the Lodestar Pier)' },
      {
        objective: {
          kind: 'deliver', npc: 'lodestar-gaussen', item: 'good:scrapiron', count: 12, lines: [
            'Sea iron. That\'ll do, that\'ll hold. Three pins, three staples, and nine spoons back to my wife.',
            'And that\'s the old survey? Give it here. …The lass is right. To the inch. I owe her an apology and a comb.',
            'Here\'s Plumb coming up the quarry road. He\'s heard the chains sing. He\'ll have them out again if he can.',
          ],
        },
        hint: 'Bring 12 Ship\'s Iron to Odd Gaussen at the sky-quarry',
      },
      { objective: { kind: 'duel', area: 'lodestar', foe: PLUMB }, hint: 'Stop Quarry Foreman Plumb pulling the pins again' },
      {
        objective: {
          kind: 'talk', npc: 'lodestar-nell', lines: [
            'I was RIGHT? To the INCH? Say it again. No, say it over there, louder, next to the smithy.',
            'He\'s put Ma down as short because my lines don\'t match his map. He\'ll have to look now. He\'ll have to!',
          ],
        },
        hint: 'Show the survey to Nell Combe',
      },
      { objective: { kind: 'defeat', encounter: 'lodestar-filings' }, hint: 'Make Smith Ferrite (Iron Filings) look at the lines, in his own yard' },
    ],
    complete: [
      'The smith walked every yard with his eyeglass and said "hm" four times. From him that\'s a parade.',
      'Here, a week\'s wage. And the children at the school drew you. You\'re the one with no neck.',
    ],
    reward: { orbs: 11, coins: 110, also: ['part:refined:4', 'good:geode:2', 'marks:5'] },
  },

  // ── 4. The size of a plum ────────────────────────────────────────────
  {
    id: Q_NORTH, area: 'lodestar', name: 'True North', giver: 'lodestar-astrid',
    requires: { courtReady: 'lodestar' }, skill: { id: 'seafaring', at: 52 },
    offer: [
      'All five of them. His Highness turned the telescope round to watch you. He has never done that.',
      'He will fight you as a star fights. From above, and without a great deal to say. He was not always like that.',
      'Ottilie Cobalt made his first compass. I was told never to ask what became of it. So I am asking you to.',
    ],
    accept: [
      'Ottilie, then wherever she sends you, then the doors. I\'ll have the dome open. Bring a coat.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'lodestar-cobalt', lines: [
            'His first compass? Brass, the size of a plum. He was five. He asked why it pointed at the stone and not at him.',
            'I said, because the stone is bigger, dear. His mother heard. She threw it off the pier that same night.',
            '"Be the star," she told him. "Not the thing that looks for one." He\'s been trying to hold still ever since.',
            'It never sank. Hollin saw. A Gulper had it. They keep things, Gulpers. For years. Look in the ambergris.',
          ],
        },
        hint: 'Ask Ottilie Cobalt about the Prince\'s first compass',
      },
      { objective: { kind: 'trade', what: 'gulper@electricity', count: 2 }, hint: 'Beat 2 Gulpers off Voltreach. Shoot them when the mouth opens' },
      {
        objective: {
          kind: 'deliver', npc: 'lodestar-cobalt', item: 'good:ambergris', count: 1, lines: [
            'Hold it up to the lamp. There. There! That\'s my hinge. I\'d know that hinge anywhere, I did it badly.',
            'Twelve years in a Gulper and it still swings. Let me see… that\'s not the stone. That\'s not north, either.',
            'It\'s pointing at you, dear. So long in the dark, it just points at whoever\'s there. Oh, he must have it.',
          ],
        },
        hint: 'Bring 1 Ambergris to Ottilie Cobalt (Gulpers carry it, and it washes up in flotsam)',
      },
      { objective: { kind: 'trade', what: 'island', count: 1 }, hint: 'Land on 1 island you have not searched today, to try the compass away from the stone' },
      {
        objective: {
          kind: 'talk', npc: 'lodestar-astrid', lines: [
            'It points at whoever is there. …I see. I shall need a moment. I have been whoever is there for eleven years.',
            'He is under the dome with the lights off. Do not give it to him first. He would think it was a trick.',
            'Beat him, and put it in his hand, and then please stand quite still.',
          ],
        },
        hint: 'Show the compass to Astrid Vane at the Observatory',
      },
      { objective: { kind: 'prince', prince: 'polar' }, hint: 'Face Prince Polar at the Polar Observatory' },
    ],
    complete: [
      'He opened it, and it pointed at him. He turned round to see who was behind him. There was nobody behind him.',
      'I sat down beside him, and it could not make up its mind. He laughed. I had not heard that one.',
      'Take the purse. He says the telescope can point wherever it likes.',
    ],
    reward: { orbs: 14, coins: 180, crate: 'treasure-rare', also: ['stone:luck:2', 'part:refined:4', 'marks:6'] },
  },
];
