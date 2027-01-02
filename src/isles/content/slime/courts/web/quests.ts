import type { QuestDef } from '../../../../IslesTypes';
import { Q_KNOTS, Q_LOFT, Q_MAUD, Q_STRAND } from './npcs';

/**
 * Four stories about threads somebody wants untied, and the pool under the town where the cut ends finish up.
 *
 * Hank's false cords are at the bottom of it, old Maud will spin gold for a fish out of it and hang a widow's bridge, a listener's lines
 * run through it, and Prince Weft, who has heard every supper in the court, has never been asked to one.
 */
export const WEB_QUESTS: QuestDef[] = [
  {
    id: Q_KNOTS, area: 'web', name: 'The Thief\'s Knot', giver: 'web-flax',
    offer: [
      'Grey to the knuckle, and it\'s the tally\'s fault. Hank\'s knots say eight skeins. I spun twelve.',
      'I asked to see the cords. All my weeks are on those cords. "Lost," he says. Forty cords, lost, in a town made of string.',
      'Dorcas at the racks reads knots better than anybody living. If there\'s one cord left, she\'d know it for mine.',
    ],
    accept: [
      'Ask her where a man would lose forty cords. My fingers won\'t untie a thing any more, or I\'d go.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'web-dorcas', lines: [
            'Lost. Well, there\'s one place things get lost here. Straight down. And under the south bridge, straight down is the pool.',
            'You\'ll not find a cord with a hook. But the silk loach would. They line their nests. They\'re terrible magpies for string.',
            'Fish it a while and see what comes up wrapped round what. Throw a net, if you\'ve the knack. G, they say, at the rail.',
          ],
        },
        hint: 'Ask Dorcas Reel at the drying racks where forty cords could go',
      },
      { objective: { kind: 'trade', what: 'caught:web-pool', count: 6 }, hint: 'Land 6 fish from the Silk Pool, on a line or with a thrown net' },
      {
        objective: {
          kind: 'deliver', npc: 'web-dorcas', item: 'fish-silk-loach', count: 2, lines: [
            'Look at this one. It\'s wearing it like a scarf. Hold still, madam. ...Flax\'s week. Twelve knots, his own loop.',
            'And here, and here. Re-tied. Looks like a reef. It\'s a thief\'s knot. Four skeins knotted away, and then drowned.',
            'Hank ties those. Oh, and here he is, coming down the bridge with his tally-hook out. Somebody\'s told him we\'re reading.',
          ],
        },
        hint: 'Bring Dorcas Reel 2 Silk Loach, and whatever they are wearing',
      },
      {
        objective: {
          kind: 'duel', area: 'web',
          foe: {
            id: 'web-q-thief-knot-duel',
            court: 'web',
            name: 'Twelve Knots, Eight Skeins',
            foeName: 'Tallyman Pennyroyal Hank',
            foeElement: 'fortune',
            difficulty: 4,
            hpMult: 0.95,
            gimmick: '',
            at: { x: 390, y: 660 },
            look: { body: 0xc8a888, accent: 0xc9a248, hat: 'tophat', traits: ['book', 'glasses', 'satchel'], size: 1.1, eye: 0xe2c25c },
            challenge: [
              'A tally is a tally. Once it\'s knotted, it\'s true. That\'s what a knot is FOR.',
              'Four skeins off a grey man\'s week. Who\'s it hurting? He\'s grey already. The doses buy themselves.',
              'Hand me that fish and we\'ll say no more about it.',
            ],
            beaten: ['...Re-tie it, then. Twelve. Twelve skeins. I\'ll tie it honest. I know how. I just stopped.'],
            coins: 100,
          },
        },
        hint: 'Face Tallyman Pennyroyal Hank before he takes the cords back',
      },
      {
        objective: {
          kind: 'talk', npc: 'web-dorcas', lines: [
            'He\'s re-tied it. I stood over him. Twelve, with his own hand shaking. I read it out at the Reel in my carrying voice.',
            'There were thirty-nine other cords in that pool. I\'ve asked the loach for them back. We\'re negotiating.',
          ],
        },
        hint: 'Ask Dorcas Reel if the tally is mended',
      },
    ],
    complete: [
      'Twelve! Dorcas called it out at the Reel in front of everybody. Twelve skeins, Flax, third frame.',
      'Back on the roll. A dose at the new moon. Here. The mill paid me my back wages. Take half. Take it.',
    ],
    reward: { orbs: 10, coins: 100, also: ['keep:lureleaf:3', 'good:oil3:6', 'xp:fishing:1000'] },
  },

  {
    id: Q_MAUD, area: 'web', name: 'Old Maud\'s Bridge', giver: 'web-lisle', skill: { id: 'fishing', at: 64 },
    offer: [
      'Maud\'s stopped spinning. The Pen-Warden says she\'s spent, and spent spiders go to the brood pens.',
      'As FOOD. For the little ones. She\'s older than my gran! She was spinning before the Loft was built!',
      'She\'s not spent. She\'s FUSSY. They give her scraps. Gran said she used to get the best fish in the pool, on a plate.',
    ],
    accept: [
      'Not small ones. She can tell. She looks at you.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'grade:silver', count: 3 }, hint: 'Catch 3 silver grade fish. Maud can tell' },
      {
        objective: {
          kind: 'deliver', npc: 'web-lisle', item: 'fish-silk-loach', count: 3, lines: [
            'On a PLATE. I borrowed a plate. Maud, MAUD, look! ...She\'s eating. She\'s eating all three. She\'s tucked her leg under.',
            'She\'s going up the web, she\'s spinning, it\'s GOLD. Look at it. Gold thread. Nobody\'s spun gold in years.',
            'Oh no. That\'s the Pen-Warden\'s goad clacking on the bridge. He\'s seen the light off it.',
          ],
        },
        hint: 'Bring 3 Silk Loach to Lisle at the end pen',
      },
      {
        objective: {
          kind: 'duel', area: 'web',
          foe: {
            id: 'web-q-old-maud-duel',
            court: 'web',
            name: 'Spent',
            foeName: 'Pen-Warden Goad Mortlake',
            foeElement: 'hunt',
            difficulty: 4,
            hpMult: 0.95,
            gimmick: 'web-brood',
            at: { x: 2140, y: 640 },
            look: { body: 0xb49a80, accent: 0x261f2c, hat: 'helmet', traits: ['tool', 'beard', 'pack'], size: 1.25, eye: 0xd8402e },
            challenge: [
              'Gold thread off a spent spider. That\'s a spider somebody\'s been feeding off the books.',
              'A spider that spins gold is a spider that\'s been hiding it. She owes the Tithe the lot.',
              'Stand aside. The brood pens are hungry, and so am I.',
            ],
            beaten: ['...Fine. Fine! If she\'s working she can stay. But working means a JOB. Show me a job by sundown, or it\'s the brood.'],
            coins: 100,
          },
        },
        hint: 'Stop Pen-Warden Goad Mortlake taking Maud to the brood pens',
      },
      {
        objective: {
          kind: 'talk', npc: 'web-lacewing', lines: [
            'A job? For a spider that spins gold rope? I\'ve hung bridges forty years off hemp and hope, and you ask me if I\'ve a JOB?',
            'Widow Teasel\'s. Her bridge. I cut it, a month back. Orders. I haven\'t slept since. I want it back up, and I want it to hold.',
            'But Snare wired that approach the day I cut it. His wires go through rope like cheese. Not through gold, mind. Not hers.',
          ],
        },
        hint: 'Ask Hemp Lacewing the bridgewright if he has work for a spider',
      },
      { objective: { kind: 'defeat', encounter: 'web-tripwire' }, hint: 'Clear the wires: beat Trapper Snare (Tripwire) on the Long Strand' },
      {
        objective: {
          kind: 'talk', npc: 'web-teasel', lines: [
            'There\'s a spider on my step the size of a hay cart, and she\'s tied a bow round my post. A bow. In gold.',
            'I said good morning. She waited. She put one leg out, like you\'d offer an arm. And we walked over. All of it. Together.',
            'I\'d kept the old end of it tied here, you know. In case. I\'ve given it to her. She\'s put it in with the rest.',
          ],
        },
        hint: 'See the new bridge with Widow Teasel on the west pod',
      },
    ],
    complete: [
      'She\'s in the pen book! "Maud. Bridges." He wrote it himself. Nobody can eat a spider that\'s got a TRADE.',
      'She dropped this for you, all wrapped in gold. It\'s a Damage Potion. It\'s the Pen-Warden\'s. I don\'t think he\'s noticed.',
      'And this is off Mister Lacewing. It\'s his money for the last nine cuts. He says he never wants to see it again.',
    ],
    reward: { orbs: 14, coins: 170, potions: ['damage:b'], also: ['good:grubsilk:2', 'keep:bloodbait:3', 'xp:fishing:2200'] },
  },

  {
    id: Q_STRAND, area: 'web', name: 'Cut the Strand', giver: 'web-tatting', skill: { id: 'fishing', at: 72 },
    offer: [
      'I tie the tags on the Spymaster\'s Web. Today I tied one on my sister. Netty. She said the Draught was thin.',
      'It came up a new line. A clever one. It doesn\'t run through the air where people look. It runs through the water.',
      'You can hear the whole south bridge from down there. I can\'t touch it. The Web knows my hands. Yours, it doesn\'t.',
    ],
    accept: [
      'If the line\'s cut, her tag has nothing to hang from. No tag, no name. No name, she gets her dose.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'web-noll', lines: [
            'A water line? I wouldn\'t know. Gall\'s got one. I didn\'t say that. He\'s so proud of it. Little brass trumpets, all down it.',
            'Trouble is, something swallowed the end. Gall was telling everybody. He\'s been getting nothing but chewing since Tuesday.',
            'It\'s a big something. It takes the fish right off your hook. So there. That\'s worth a dose, that is. No? Worth asking.',
          ],
        },
        hint: 'Ask Eavesdrop Noll on the plaza about lines under the water',
      },
      { objective: { kind: 'trade', what: 'snatcher', count: 3 }, hint: 'Land 3 Snatchers. One of them has a brass trumpet in it' },
      {
        objective: {
          kind: 'duel', area: 'web',
          foe: {
            id: 'web-q-cut-strand-duel',
            court: 'web',
            name: 'Somebody Was Listening',
            foeName: 'Listener Gall',
            foeElement: 'subterfuge',
            difficulty: 5,
            hpMult: 0.95,
            gimmick: '',
            at: { x: 1090, y: 920 },
            look: { body: 0x9a9286, accent: 0x2c2238, hat: 'cowl', traits: ['mask', 'satchel'], size: 1.0, eye: 0xe2c25c },
            challenge: [
              'My line went quiet. Then I heard a fish be LANDED. From the INSIDE. Do you know what that\'s like, in both ears?',
              'And then a voice said "got it". A good clear voice. Yours. I\'ll have a dose for that voice.',
              'I don\'t need a trumpet to hear you, stranger. You breathe like a liar.',
            ],
            beaten: ['...I never liked Netty\'s tag anyway. She gave me soup once. I put that in the report too.'],
            coins: 100,
          },
        },
        hint: 'Deal with Listener Gall on the plaza before he strings a new line',
      },
      { objective: { kind: 'trade', what: 'caught:web-pool', count: 10 }, hint: 'Land 10 fish from the Silk Pool, and clear the rest of the line out of it' },
      {
        objective: {
          kind: 'deliver', npc: 'web-tatting', item: 'fish-silk-loach', count: 4, lines: [
            'All the trumpets? I\'ll tell the book they were lost to fish. It has the merit of being so.',
            'And these four, in the crate, going back in the pool tonight. They eat string. They eat ALL string. Oh, I am a wicked woman.',
            'Look. Look up. Her tag. It\'s just... turning round. There\'s nothing holding it. There it goes.',
          ],
        },
        hint: 'Bring Tatting Moss 4 Silk Loach, to keep the pool clear of string',
      },
    ],
    complete: [
      'Her tag fell off the Web on its own. Nobody can read a name that isn\'t there.',
      'Netty doesn\'t know. I\'ll never tell her. Here. My wages for the moon. Knotter\'s pay is good. And dirty.',
    ],
    reward: { orbs: 11, coins: 95, also: ['good:bigfin:3', 'good:oil4:8', 'marks:12', 'xp:fishing:2900'] },
  },

  {
    id: Q_LOFT, area: 'web', name: 'Up to the Loft', giver: 'web-skein',
    requires: { courtReady: 'web' },
    offer: [
      'All five of his champions. His Highness felt each one fall along his threads, one by one.',
      'He will see you. Before you go up, ask Madam Twill what he was like as a boy. She made his first coat.',
      'He is not well, I think. He has sent back his tray every night this week. He says he can hear other people eating.',
    ],
    accept: [
      'Twill first. Then the Loft. Come up the main ladder. He will know which rung you are on.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'web-bobbin', lines: [
            'Weft? I made his first coat. Grey. He wouldn\'t wear any colour. Said colour was loud.',
            'Runt of her clutch. She gave the others courts. She gave him a thread and said tell me what it says.',
            'He hears every supper in this town. Every spoon. And do you know, in thirty years, not one of us thought to ask him down.',
          ],
        },
        hint: 'Ask Madam Bobbin Twill what Prince Weft was like as a boy',
      },
      { objective: { kind: 'trade', what: 'fish@slime', count: 10 }, hint: 'Catch 10 fish in Fangmire. It is going to be a large supper' },
      {
        objective: {
          kind: 'deliver', npc: 'web-noll', item: 'fish-silk-loach', count: 3, lines: [
            'Supper? On the plaza? For everyone? And you want me to tell people? OUT LOUD? I\'ve never told anybody anything out loud.',
            'Give it here. I\'ll fry it. I\'m a good fryer. Nobody knows that. I know everything about everyone, and nobody knows that.',
            'I sold him one little tag this morning, mind. Yours. So he knows you\'re coming. He doesn\'t know you\'re bringing a chair.',
          ],
        },
        hint: 'Bring Eavesdrop Noll on the plaza 3 Silk Loach, and ask him to spread the word',
      },
      { objective: { kind: 'prince', prince: 'weft' }, hint: 'Go up to Prince Weft at the Loft, and ask him down to supper' },
    ],
    complete: [
      'He came down. He sat on the end. Nobody spoke, and then somebody asked him to pass the salt.',
      'He has asked me four times since whether that was a code. He is cutting the threads now. I count them as they go.',
      'He said to give you the Loft\'s purse. He said: tell them I heard every word, and that I am sorry.',
    ],
    reward: { orbs: 12, coins: 140, also: ['good:oil4:10', 'stone:luck:1', 'keep:lureleaf:4', 'xp:fishing:2000'] },
  },
];
