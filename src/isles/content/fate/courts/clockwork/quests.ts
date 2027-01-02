import type { QuestDef } from '../../../../IslesTypes';
import { AFTERNOON, OIL, THIRTEENTH } from './foes';
import { Q_AFTERNOON, Q_OIL, Q_REGULATOR, Q_STROKE } from './npcs';

/**
 * The Clockwork Court's four stories, grown in the plot by the watch shop. They show how the hours are taken: the oil that keeps the
 * Row's clocks honest (Gus), the slip and the window (Hettie), the boys swung as counterweights and the bell that rings the week's
 * hours up the tube (Wren), and where all those hours go (Marguerite). A garden that looks after itself is what this court is for:
 * everybody here has had their afternoons taken, and somebody has to do the watering.
 */
export const CLOCKWORK_QUESTS: QuestDef[] = [
  {
    id: Q_OIL, area: 'clockwork', name: 'Oil for Number Four', giver: 'clockwork-gus',
    offer: [
      'Old Ottilie at number four, Cuckoo Row. Her gable clock\'s dry. Losing a minute a day.',
      'A minute slow on the Row is an hour fined. She\'s paid three hundred hours this year, and she\'s no time left.',
      'I used to slip her an eel out of the sump. All oil, an eel. But I\'ve had the last one. He\'d gone stringy.',
      'There\'s a garden up by the watch shop. Florian says he\'s got a weed that\'s nine parts clock oil. Ask him.',
    ],
    accept: ['Don\'t let Gallon see you carry it. He\'s got a nose. It\'s the whole of his qualifications.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'clockwork-florian', lines: [
            'Cogweed! Everybody pulls it up. I\'m the only man who puts it back. Quarter of an hour, seed to pick.',
            'Squeeze the leaves, there\'s your oil. It leaves feed behind, too. Dig that into the next lot and up it comes.',
            'So it pays for itself, and then it pays for its friends. I wish my brother-in-law were a Cogweed.',
          ],
        },
        hint: 'Ask Florian Tick in the garden by the watch shop about clock oil',
      },
      { objective: { kind: 'trade', what: 'harvest:cogweed', count: 3 }, hint: 'Grow Cogweed and harvest 3 beds of it. It takes 15 minutes' },
      { objective: { kind: 'trade', what: 'fed@fate', count: 2 }, hint: 'Plant some more, and dig feed into a growing plant on Lotterhaven twice' },
      {
        objective: {
          kind: 'deliver', npc: 'clockwork-pennywhistle', item: 'good:leaf4', count: 6, lines: [
            'One squeeze on the pallets, one on the pivots. Listen. LISTEN to her! She\'s caught up already!',
            'Mrs Hob at number six heard that. She\'s opened her window. Hers has been dry since the spring.',
            'And now they\'ve all opened their windows. Oh dear. I don\'t suppose Gus said anything about the whole Row?',
          ],
        },
        hint: 'Bring Ottilie Pennywhistle at No. 4, Cuckoo Row 6 Duskleaf, off the Cogweed',
      },
      { objective: { kind: 'trade', what: 'harvest@fate', count: 6 }, hint: 'The whole Row is dry. Harvest 6 more beds on Lotterhaven, of anything with a leaf' },
      {
        objective: {
          kind: 'deliver', npc: 'clockwork-gus', item: 'good:leaf4', count: 8, lines: [
            'I\'ll do them from the ladder, two drops each. …Hear that? Forty clocks agreeing. I\'ve come over peculiar.',
            'And there\'s boots on the setts. I know those boots. He oils them. He\'s the only man here who can afford to.',
          ],
        },
        hint: 'Bring Gus Sumpwell by the oil sump 8 Duskleaf for the other clocks',
      },
      { objective: { kind: 'duel', area: 'clockwork', foe: OIL }, hint: 'See off Oil-Warden Gallon on Cuckoo Row' },
    ],
    complete: [
      'All forty, on the second. Ottilie cried. Then all the cuckoos came out at once and she screamed.',
      'Nobody was fined this morning. The fines man walked up and down twice and then he asked somebody the time.',
      'Here, a Clock Potion. I make it in the pump-house. Nobody\'s ever asked what I do in there.',
    ],
    reward: { orbs: 12, coins: 100, potions: ['clock:b'], also: ['seed:cogweed:5', 'keep:feed:6', 'xp:gardening:1000'] },
  },

  {
    id: Q_AFTERNOON, area: 'clockwork', name: 'An Afternoon in the Queue', giver: 'clockwork-hettie',
    offer: [
      'Lot four-four-seven-one. Four hours due tomorrow. The afternoon. Posy\'s seventh birthday afternoon.',
      'I\'ve missed two of her birthdays already, sat on that bench with my eyes shut, being paid.',
      'She\'s stopped asking if I\'ll be there. She just sets the plate, and puts a saucer over the top.',
      'Ida at the fourth window knows how the slips work. Will you ask her? Quietly. The Collector walks the queue.',
    ],
    accept: ['Fourth window. Green visor. Tell her Hettie sent you. Tell her it\'s for Posy.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'clockwork-ida', lines: [
            'Larkwell. Four hours due. I have the ledger open. I can\'t close it. I\'m a clerk.',
            'But. "Hours to be paid whole, in any fit vessel." That\'s the rule. It means a person. It doesn\'t SAY a person.',
            'If somebody put four hours on this counter that hadn\'t come out of anybody, I would have to stamp them.',
            'I didn\'t say any of that. I coughed. Good afternoon.',
          ],
        },
        hint: 'Ask Ida Quarterly at the fourth window of the Hour Office',
      },
      {
        objective: {
          kind: 'talk', npc: 'clockwork-florian', lines: [
            'Hours that haven\'t come out of anybody? I grow those. There. Hourflower. It opens on the hour, all on its own.',
            'Press it and you get a good Clock Potion. Two hours to the bottle. It\'s only weather and patience.',
            'It wants six hours. You needn\'t sit with it. That\'s the thing about this garden, it gets on without you.',
          ],
        },
        hint: 'Ask Florian Tick in the garden where hours come from',
      },
      { objective: { kind: 'trade', what: 'harvest:hourflower', count: 2 }, hint: 'Grow Hourflowers and harvest 2. They take 6 hours, less if you feed them' },
      { objective: { kind: 'trade', what: 'harvest@fate', count: 6 }, hint: 'Posy is having nine friends and a goat. Harvest 6 beds of anything on Lotterhaven for the table' },
      {
        objective: {
          kind: 'deliver', npc: 'clockwork-ida', item: 'potion-clock', count: 2, lines: [
            'Two bottles. Four hours. No person attached. …They\'re rather beautiful, aren\'t they? Ours are always grey.',
            'Stamped. Larkwell, H., paid in full. Twenty years of this, and I never enjoyed a stamp before.',
            'You should go now. The Collector is holding a bottle up to the light, and he\'s smiling. He doesn\'t do that.',
          ],
        },
        hint: 'Put 2 Clock Potions on Ida Quarterly\'s counter. Hourflowers leave them, and so does a workbench',
      },
      { objective: { kind: 'duel', area: 'clockwork', foe: AFTERNOON }, hint: 'Face Collector Ledgerwind by the queue rail' },
    ],
    complete: [
      'I lifted the saucer off my own plate. She didn\'t say anything. She just budged up.',
      'She blew out all seven and I SAW it. She spits a bit. Nobody told me that. Nobody thought to mention it.',
      'The goat ate the tablecloth. Here. It was the money for the re-draw. I won\'t need it now.',
    ],
    reward: { orbs: 13, coins: 140, also: ['seed:hourflower:2', 'keep:feed:4', 'xp:gardening:1400'] },
  },

  {
    id: Q_STROKE, area: 'clockwork', name: 'The Thirteenth Stroke', giver: 'clockwork-wren', skill: { id: 'gardening', at: 72 },
    offer: [
      'The great clock strikes thirteen on Draw day. The thirteenth rings every hour that\'s owed up the tube.',
      'I want to stop it. I\'ve got a plan. It\'s got a picture. That\'s the bell, and that\'s me, and that\'s a sock.',
      'But the bell\'s driven off the big bobs, over the Cut. And there are boys tied on those. For weights.',
      'If it jams with them on it they\'ll all go round. So the boys come off first. I\'ve no picture of that bit.',
    ],
    accept: ['Ask Wick Ashby on the west road. One of them\'s his. He looks about ninety. He\'s thirty-one. Don\'t say.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'clockwork-wick', lines: [
            'My nephew Jory. Eleven. Bob books it as hours paid, an hour a swing. He\'s got grey hair already.',
            'You can\'t just cut them down. The bob goes light, the hill loses a second, and Bob\'s on you with a wrench.',
            'They want something the same weight as a boy. That\'ll hang still and not complain. I said, try the Prince.',
          ],
        },
        hint: 'Ask Wick Ashby on the west road about the boys on the bobs',
      },
      { objective: { kind: 'trade', what: 'giant@fate', count: 2 }, hint: 'Harvest 2 giants on Lotterhaven, each as heavy as a boy. Some try to walk off: hold them down (Gardening 65)' },
      { objective: { kind: 'defeat', encounter: 'clockwork-pendulum' }, hint: 'Beat Swinger Bob (Pendulum) under the gantries, and swap the boys for vegetables' },
      {
        objective: {
          kind: 'talk', npc: 'clockwork-wren', lines: [
            'They\'re down! Jory\'s been sick in a flowerbed. He says it\'s the best he\'s ever felt. And look at the bobs!',
            'Nobody\'s noticed! There\'s a marrow up there keeping the time for the entire isle!',
            'Now the bell. I tried the sock. It rang right through it. It wants stuffing. Leaf. Great wads of it.',
          ],
        },
        hint: 'Go back to Wren Tolley at the great clock',
      },
      {
        objective: {
          kind: 'deliver', npc: 'clockwork-wren', item: 'good:leaf4', count: 16, lines: [
            'Sixteen! In it all goes. I\'m inside the bell. Can you hear me? I can hear me. I\'m ENORMOUS in here.',
            'It\'s one minute to. Put your fingers in your teeth. That\'s what Reprise says, for Draws. …Ten. Eleven. Twelve.',
            'THUP. It went THUP! …Oh. That\'s Clangor. He cast it. He\'s taken his hat off. I think that\'s worse.',
          ],
        },
        hint: 'Bring Wren Tolley 16 Duskleaf to stuff the bell with',
      },
      { objective: { kind: 'duel', area: 'clockwork', foe: THIRTEENTH }, hint: 'Stand up to Bellfounder Clangor at the foot of the great clock' },
    ],
    complete: [
      'Not one hour went up the tube! The Hour Office stood there with their hands out. Ida said they looked like cats.',
      'They\'ll fix it. But for one week nobody on the hill paid an hour. Wick slept right through it.',
      'And Jory\'s hair is staying grey. He says he looks like a sea captain. He\'s got a pipe. It\'s liquorice.',
      'I\'d saved this. It was for a bigger sock.',
    ],
    reward: { orbs: 15, coins: 185, also: ['stone:fast:1', 'good:giantsap:3', 'seed:hourflower:2', 'marks:15'] },
  },

  {
    id: Q_REGULATOR, area: 'clockwork', name: 'The Regulator', giver: 'clockwork-fusee', requires: { courtReady: 'clockwork' },
    offer: [
      'All five. The Prince will have felt every one of them in his spring. He will be counting the seconds.',
      'I built that spring. He was a boy who hated being late. I have been making it worse for sixty-four years.',
      'If you simply beat him it will all let go at once. I saw a spring do that. We found the clock in two counties.',
      'It wants letting down slowly. And he wants something to look at. It is not comfortable, growing up.',
    ],
    accept: ['Start at the fourth window. Ask Ida where the hours go. Not the rule. Where they actually go.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'clockwork-ida', lines: [
            'Where do they go? Up the tube. To the spring. He winds himself on them, every Draw. That\'s why he never ages.',
            'We all know. We stamp it anyway.',
            'Once a vial came back down. Mine, from when I was twenty. I drank it. It was a picnic. There were wasps.',
            'I\'d forgotten I ever liked anybody that much. Tell him that\'s what he\'s got up there. Wasps and all.',
          ],
        },
        hint: 'Ask Ida Quarterly where the paid hours really go',
      },
      {
        objective: {
          kind: 'deliver', npc: 'clockwork-plumb', item: 'good:duskgold', count: 8, lines: [
            'A let-down key? For the REGULATOR? I\'ve only seen a drawing. Gold, it must be, so it won\'t spark.',
            'There. Turn it left. Forty times, and count, and don\'t let go in the middle for anything. Not a sneeze.',
            'I\'ve put a ribbon on it. I don\'t know why. It seemed a bit bare, for what it\'s for.',
          ],
        },
        hint: 'Bring Mendel Plumb at the watch shop 8 Duskgold from the Undervault, for a let-down key',
      },
      { objective: { kind: 'trade', what: 'harvest:cogweed', count: 4 }, hint: 'Harvest 4 Cogweed. The key wants oiling, and so will he' },
      { objective: { kind: 'trade', what: 'harvest:hourflower', count: 1 }, hint: 'Grow an Hourflower and pick it, for his window. He has never seen anything take its time' },
      {
        objective: {
          kind: 'talk', npc: 'clockwork-fusee', lines: [
            'The flower on the sill. So. And the key in your left hand. He thinks that if he stops, he stops.',
            'He asked me once, when he was eight, if a clock minds being wound. I said no. I never asked him.',
            'Go on. You\'re four minutes late. I\'ve told him so. It\'ll be doing him good.',
          ],
        },
        hint: 'Show Marguerite Fusee the key and the flower, by the Regulator',
      },
      { objective: { kind: 'prince', prince: 'tock' }, hint: 'Face Prince Tock at the Regulator' },
    ],
    complete: [
      'Forty turns. I counted from here. You can hear it: the Regulator, ticking like an ordinary clock.',
      'He watched that flower the whole way down. It opened at ten past. He said, "It\'s LATE." He was delighted.',
      'He asked me to wind his watch for him. Just a watch. I have not been asked that since he was eight.',
      'Take what was in the hopper. He said to give it to whoever made him late.',
    ],
    reward: { orbs: 13, coins: 200, also: ['stone:yield:1', 'seed:hourflower:2', 'marks:12'] },
  },
];
