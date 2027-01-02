import type { QuestDef } from '../../../../IslesTypes';

/**
 * Four stories about what gets said in Cloak, and what goes out of it with a cloth over.
 *
 * There is a landing behind the Pay Office that everybody denies. Wenna uses it to unsay a letter, Orrin to bring Lise's Draught in
 * past the man who remembers every face, Thessaly to find the post a Gulper ate, and Clerk Penhallow to smuggle his prince the one thing
 * the Hall has never stocked: paper with nothing on it.
 */
export const CLOAK_QUESTS: QuestDef[] = [
  {
    id: 'cloak-s-top-letter', area: 'cloak', name: 'The Top Letter', giver: 'cloak-wenna',
    offer: [
      'A man paid me two coppers this morning to write a letter. Sealed it himself. Pressed his thumb in the wax.',
      'He spelled the name for me. ASHBY. Green door. "Keeps a bootleg vial," he said. Tansy Rue\'s brew.',
      'I wrote it. I always write it. Then I watched him post it in the Asp\'s Mouth, and I was sick in the gutter.',
      'The Collector empties the Mouth at the dusk bell. Somebody ought to tell them. I can\'t. I\'m the handwriting.',
    ],
    accept: [
      'The green door, south of the square. Please don\'t say who sent you. No. Do say.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'cloak-ashby', lines: [
            'Wenna sent you? ...Named. Us. Over a vial my daughter got from a woman under the mangroves.',
            'It\'s for the baby. Born with her Mark gone bad. One drop at night or she won\'t stop shaking.',
            '(very low) They\'ll search. They\'ll find a vial. Unless it\'s one of forty vials, in a crate, with a bill of lading.',
            'My cousin would buy a crate of lamp oil off me. If I had one. If it came in honest, off a boat, with a stamp.',
          ],
        },
        hint: 'Warn Mother Ashby at the green door by the Mask Market',
      },
      { objective: { kind: 'trade', what: 'cargo', count: 1 }, hint: 'Take a cargo from the Cloak Landing, behind the Pay Office, and land it (Seafaring 3)' },
      {
        objective: {
          kind: 'talk', npc: 'cloak-wenna', lines: [
            'Landed, signed and stamped? Then you\'re in the harbour book. You\'re a trader. You\'ve a reason to have crates.',
            'I can write a bill with that. "Lamp oil, forty, one short." My best hand. Nobody has ever paid me to tell a kind one.',
            'Oh no. It\'s not dusk. He\'s early. That\'s Hasp at the Mouth, and he\'s got his arm in to the shoulder.',
          ],
        },
        hint: 'Bring Wenna Quill your landing stamp, so she can write a bill of lading',
      },
      {
        objective: {
          kind: 'duel', area: 'cloak',
          foe: {
            id: 'cloak-q-asps-mouth-duel',
            court: 'cloak',
            name: 'Hand in the Mouth',
            foeName: 'Collector Hasp',
            foeElement: 'bind',
            difficulty: 4,
            hpMult: 0.95,
            gimmick: 'cloak-dead-drop',
            at: { x: 1160, y: 775 },
            look: { body: 0xb0a090, accent: 0x2a2a30, hat: 'helmet', traits: ['satchel', 'tool'], size: 1.2, eye: 0xd0d0e0 },
            challenge: [
              'The top letter? You want the TOP letter? Do you know what the Asp does to people who want the top letter?',
              'I hold the only key. I carry the post to the Hall on a chain, so nobody drops a letter on the way.',
              'Nobody has ever asked me for one back. Stand there, and I\'ll chain you up with the rest of it.',
            ],
            beaten: ['...The chain\'s gone slack. I\'ll say the Mouth was light tonight. It happens. It never happens.'],
            coins: 110,
          },
        },
        hint: 'Get the letter back from Collector Hasp at the Asp\'s Mouth',
      },
      {
        objective: {
          kind: 'talk', npc: 'cloak-ashby', lines: [
            'They came anyway. Two of them. They opened the cupboard, and there was a crate of oil, and a bill for it.',
            'One of them read it twice. "One short," he says. "Breakage," I says. He wrote down BREAKAGE and went away.',
            'She slept through it. The whole thing. Not a shake. Go and tell Wenna she\'s got lovely handwriting.',
          ],
        },
        hint: 'See how Mother Ashby\'s household got on',
      },
    ],
    complete: [
      'She said that? Lovely? I\'ve been called legible.',
      'I burned the letter in my lamp and watched every word go. I kept the bill. I\'m going to frame the bill.',
      'Here. What the man paid me, and what I\'ve saved besides. It\'s the cleanest money I\'ll ever earn.',
    ],
    reward: { orbs: 10, coins: 90, also: ['good:driftwood:10', 'good:scrapiron:6', 'xp:seafaring:900'] },
  },

  {
    id: 'cloak-s-grey-fingertips', area: 'cloak', name: 'Grey at the Fingertips', giver: 'cloak-orrin', skill: { id: 'seafaring', at: 62 },
    offer: [
      'I\'m named. Passed over, three moons. My wife Lise is grey to the wrist and the Draught House won\'t see us.',
      'I thought of stealing chits. Every chit\'s a name somebody sold. Lise said if I brought one home she\'d eat it.',
      'But there\'s Draught at sea. Crates of it, going to ports that don\'t ask for a name. It goes out from behind THERE.',
      'I can\'t run it. The Paymaster\'s window looks up the lane, and he has never once forgotten a face.',
    ],
    accept: [
      'Talk to Lise first. She\'s on Hush Street by our door. If she says no, it\'s no.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'cloak-lise', lines: [
            'Orrin sent you to steal for me. Of course he did. He\'s a good man and a terrible thief.',
            'Not steal? Bought, at sea, off somebody who wanted to sell it? And nobody named for it? Not one person?',
            '(looking at her hands a long while) Then bring enough for the street. I\'m not being cured on my own. It\'s rude.',
          ],
        },
        hint: 'Talk to Lise Fathom on Hush Street',
      },
      {
        objective: {
          kind: 'deliver', npc: 'cloak-pim', item: 'good:driftwood', count: 6, lines: [
            'A face the Paymaster\'s never seen? That\'s ALL my faces. That\'s what they\'re for. What\'s it made of? Yours, now.',
            'Driftwood\'s good. It\'s been nobody\'s for ages. I\'ll give it a big chin. People look at a chin.',
            'Done. Don\'t smile in it. And if a patrol\'s lamp comes round out there, keep OUT of the light.',
          ],
        },
        hint: 'Bring Pim in the Mask Market 6 Driftwood for a face nobody has ever seen',
      },
      { objective: { kind: 'trade', what: 'smuggle', count: 2 }, hint: 'Run 2 smuggled cargoes from the Cloak Landing (Seafaring 60). Stay out of the patrols\' lamps' },
      { objective: { kind: 'defeat', encounter: 'cloak-masquerade' }, hint: 'Face Maskmaker Visage (Masquerade) in the Mask Market. She knows her own gold leaf when she sees it' },
      {
        objective: {
          kind: 'duel', area: 'cloak',
          foe: {
            id: 'cloak-q-grey-fingertips-duel',
            court: 'cloak',
            name: 'Paid in Draught',
            foeName: 'Paymaster Rote',
            foeElement: 'memory',
            difficulty: 5,
            gimmick: 'cloak-poisoned-cup',
            at: { x: 380, y: 610 },
            look: { body: 0xc8bca8, accent: 0x2a5a2a, hat: 'tophat', traits: ['glasses', 'book', 'apron'], size: 1.1, eye: 0xb8f070 },
            challenge: [
              'I remember every face that has gone up that lane. Four thousand and nine. Yours has a very large chin.',
              'And I don\'t know it. I DON\'T KNOW IT. Do you understand what that does to a man? I haven\'t slept.',
              'Have a drink, and take that off, and tell me who you are. I\'ve poured two.',
            ],
            beaten: ['...Keep the crate. Keep the face. Only tell me its name. ...Nobody? Nobody. Oh, thank goodness. Nobody.'],
            coins: 110,
          },
        },
        hint: 'Get the crate past Paymaster Rote at the Pay Office',
      },
      {
        objective: {
          kind: 'talk', npc: 'cloak-lise', lines: [
            'That\'s it? It smells of pond. ...Oh. Oh, that\'s warm. That\'s warm all the way down to here.',
            'It\'s stopped. Look. Right at the knuckle, like a tide line. Give the next one to the Morrows, they\'ve three little ones.',
            'And tell Orrin to come in off the step. He\'s been standing there holding his hat since you left.',
          ],
        },
        hint: 'Take the Draught to Lise Fathom',
      },
    ],
    complete: [
      'The grey stopped at her knuckles. It STOPPED. Nineteen doors on that street and every one got a vial.',
      'And nobody was sold for it. I keep going over it, looking for the name. There isn\'t one.',
      'I\'ve nothing worth giving you. I\'m giving you it anyway. And my name, if you ever need a man to say yours.',
    ],
    reward: { orbs: 13, coins: 130, also: ['good:sea4:6', 'keep:patch:2', 'marks:8', 'xp:seafaring:1800'] },
  },

  {
    id: 'cloak-s-post-boat', area: 'cloak', name: 'Seven for the Collector', giver: 'cloak-thessaly', skill: { id: 'seafaring', at: 70 },
    offer: [
      'YOU! YES, YOU. COME HERE. NOBODY WHISPERS ROUND ME, SO I KNOW EVERYTHING. I READ LIPS!',
      'THE HALL\'S POST BOAT WENT OUT AT DAWN WITH A LIST. "SEVEN FOR THE COLLECTOR." SEVEN HOUSEHOLDS!',
      'IT NEVER GOT THERE. YOU KNOW WHY? SOMETHING ATE IT! BOAT, BAG, LIST AND ALL! HA! HA HA! ...THE CREW SWAM.',
      'BUT THE HALL WILL ONLY WRITE IT OUT AGAIN. SO GET IT BACK FIRST, AND LET THE SEVEN KNOW THEY\'RE ON IT.',
    ],
    accept: [
      'BIG ROUND FISH. HITS LIKE A DOOR. IT\'LL SPIT OUT WHATEVER IT\'S HAD WHEN IT BURSTS.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'gulper@slime', count: 2 }, hint: 'Sink 2 Gulpers in the sea off Fangmire. One of them has had the post' },
      {
        objective: {
          kind: 'deliver', npc: 'cloak-cobb', item: 'good:sea4', count: 4, lines: [
            'This has been IN something. ...Ah. But the wax held. My own cipher. I\'d know it in the dark.',
            'Ghost salt, good, rub it here. It lifts the slime and leaves the ink. Seven names. I know four of them to nod to.',
            'Telling them is no use on its own. Where would they go? They need a ship. You have a ship. I\'ll fetch my coat.',
          ],
        },
        hint: 'Bring Brother Cobb the list, and 4 Ghost Salt to clean it with',
      },
      {
        objective: {
          kind: 'duel', area: 'cloak',
          foe: {
            id: 'cloak-q-fish-that-read-duel',
            court: 'cloak',
            name: 'Blot and Blot',
            foeName: 'Inkwarden Sepia',
            foeElement: 'ink',
            difficulty: 5,
            hpMult: 0.95,
            gimmick: '',
            at: { x: 1600, y: 1110 },
            look: { body: 0xb8b0c0, accent: 0x15111d, hat: 'plague', traits: ['book', 'satchel'], size: 1.05, eye: 0x9a8aff },
            challenge: [
              'The boat was the Hall\'s boat. The letter is the Hall\'s letter. I have decided the fish is the Hall\'s fish.',
              'You needn\'t have troubled. I copy it out again, you know. I remember every line I\'ve ever copied.',
              'I will remember you, too. In blot and blot and blot.',
            ],
            beaten: ['...I can\'t remember the seven names. I CAN\'T. That\'s never happened. Is this what forgetting is? It\'s so quiet.'],
            coins: 110,
          },
        },
        hint: 'Stop Inkwarden Sepia by the cistern before they write the list again',
      },
      { objective: { kind: 'trade', what: 'smuggle@slime', count: 3 }, hint: 'Run 3 smuggled cargoes into a Fangmire port. There are two or three people under each cloth' },
      {
        objective: {
          kind: 'talk', npc: 'cloak-cobb', lines: [
            'All seven households. I counted them off the boat myself. Nineteen people, a goat, and a clock they wouldn\'t leave.',
            'I read each one their own line of the list, aloud, and then they tore it. It took all night. Nobody minded.',
            'I put a comma in the wrong place once, and it cost a family. That\'s seven. I\'m going to keep count now.',
          ],
        },
        hint: 'Ask Brother Cobb if everybody got ashore',
      },
    ],
    complete: [
      'COBB SAYS ALL SEVEN! SEVEN! AND A GOAT! HA! THE HALL\'S LOOKING FOR ITS BOAT IN MY CISTERN! IN MY CISTERN!',
      'TAKE THIS BOTTLE. CLOCK POTION! CAME UP INSIDE THE FISH, STILL CORKED! THEY EAT EVERYTHING!',
    ],
    reward: { orbs: 11, coins: 90, potions: ['clock:b'], also: ['good:ambergris:1', 'good:sea4:8', 'keep:chum:2', 'xp:seafaring:2800'] },
  },

  {
    id: 'cloak-s-last-letter', area: 'cloak', name: 'The Last Letter', giver: 'cloak-penhallow',
    requires: { courtReady: 'cloak' },
    offer: [
      'All five of his listeners, beaten. He heard every one of those fights through the horns. Every blow.',
      'He has asked for you. Not summoned. Asked. I did not know he knew the word.',
      'And he has asked for paper. We have none. I mean it. Every sheet in this building already has somebody on it.',
    ],
    accept: [
      'Speak to Nanny Velour on the forecourt first. She nursed him. She will know what he wants it for.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'cloak-velour', lines: [
            'Paper? He wants to write. He never learned to say things. He only learned to hear them.',
            'In the nest his brothers shrieked and his mother struck at them all. He learned to make no sound.',
            'She never once struck the quiet one. She never once looked at him either. Get him his paper, love.',
          ],
        },
        hint: 'Talk to Nanny Velour on the Hall forecourt',
      },
      { objective: { kind: 'trade', what: 'cargo@slime', count: 2 }, hint: 'Land 2 cargoes in a Fangmire port. Blank paper is not on the list of permitted goods, so look innocent' },
      {
        objective: {
          kind: 'talk', npc: 'cloak-wenna', lines: [
            'A whole ream, with nothing on it! Let me just hold it. Forty years, and I\'ve never had a clean sheet to myself.',
            'He\'ll want to know how to start. Everybody does. Tell him what I tell them. You put who it\'s to, and then you stop.',
            'Then you wait until it\'s true. Nobody can see you waiting. It\'s only paper.',
          ],
        },
        hint: 'Ask Wenna Quill how a person starts a letter',
      },
      { objective: { kind: 'prince', prince: 'whisper' }, hint: 'Take it to Prince Whisper at the Hall of Letters. He will hear you coming' },
    ],
    complete: [
      'He is sitting at my desk with the ream of plain paper. He has written "Mother" at the top.',
      'Nothing else yet. He has looked at it for an hour. I asked if he was stuck. He said, out loud, "I am waiting."',
      'Take the Hall\'s purse. The Hall is closed.',
    ],
    reward: { orbs: 14, coins: 150, also: ['good:sea4:10', 'stone:luck:1', 'keep:chum:3', 'xp:seafaring:2200'] },
  },
];
