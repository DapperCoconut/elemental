import type { QuestDef } from '../../../../IslesTypes';

/**
 * Four stories about people who decline to be buried yet, and the garden that helps them do it.
 *
 * A hole with something alive in it is a bed, by Rule Nine, and may not be used for anything else. Corwen gets out of the Register that
 * way, Gammer Toller is found by the mushrooms leaning over her, Tobit meets his quota with holes that walked off by themselves, and
 * Mother Hessel sends flowers in with you to ring the Keeper down.
 */
export const GRAVE_QUESTS: QuestDef[] = [
  {
    id: 'grave-s-not-yet', area: 'grave', name: 'Not Yet', giver: 'grave-corwen',
    offer: [
      'They\'ve dug my grave. In Tobit\'s yard, west of the road. My name\'s on the cross already. In paint.',
      'And it\'s in the Register. Corwen Peat, passed over, and a space left for the day. They\'re only waiting.',
      'I\'m not asking for a cure. Nobody gets a cure. I\'m asking to be crossed out. Until I\'m actually done.',
      'The Verger keeps the book. He won\'t break a rule for a stranger. But he might know one.',
    ],
    accept: [
      'Bless you. Quillon, inside the lych-gate. Tell him I waved.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'grave-quillon', lines: [
            'Corwen Peat. Page four hundred and nine. Not dead? I know he isn\'t dead. He waves at me. I wave back.',
            'I can\'t strike a name for not being dead. Half the book would want it. But there is Rule Nine.',
            '"A plot with something living in it is a bed, and may not be buried in." Nobody has used it. Nobody gardens here.',
            'Plant something that wants to be in a grave. A Bloodrose would do. They drink fights, not water.',
          ],
        },
        hint: 'Ask Verger Quillon at the Register about Corwen\'s name',
      },
      {
        objective: {
          kind: 'talk', npc: 'grave-tobit', lines: [
            'Plots one to six, across the road. I dug them early, so I did. Ready for anyone. Nobody\'s in them. Yet.',
            'Stall\'s beside them. A Bloodrose doesn\'t care what day it is. Win a fight, any fight, and it has a drink.',
            'And this is grave peat. It drinks double here. Six fights, where you\'d want twelve. I don\'t ask why. I dig.',
          ],
        },
        hint: 'Ask Tobit Sump in the digger\'s yard for a plot',
      },
      { objective: { kind: 'trade', what: 'harvest:bloodrose', count: 1 }, hint: 'Plant a Bloodrose in the Grave Court\'s garden, win 6 fights of any kind, and pick it' },
      {
        objective: {
          kind: 'talk', npc: 'grave-quillon', lines: [
            'In bloom? In plot five? Then plot five is a bed. And if Corwen Peat\'s plot is a bed, he has no plot.',
            'And a man with no plot can\'t be in the Register. There\'s nowhere to put him. Oh, that\'s lovely. That\'s very tidy.',
            'I only need the good pen. The Tally-Warden has the good pen. She\'s standing behind you with it.',
          ],
        },
        hint: 'Tell Verger Quillon the rose has bloomed',
      },
      {
        objective: {
          kind: 'duel', area: 'grave',
          foe: {
            id: 'grave-q-not-yet-duel',
            court: 'grave',
            name: 'Ruled Through',
            foeName: 'Tally-Warden Druce Vell',
            foeElement: 'ink',
            difficulty: 5,
            hpMult: 0.95,
            gimmick: '',
            at: { x: 1200, y: 1560 },
            look: { body: 0xb0a8b8, accent: 0x9ae04a, hat: 'tricorn', traits: ['book', 'glasses'], size: 1.05, eye: 0x9ae04a },
            challenge: [
              'A name in the Register is a promise to Her Grace. The Register does not break promises. Neither do I.',
              'Peat, Corwen. He\'ll be done by the dark of the moon. I\'ve already blotted the space.',
              'A rose? I wrote Rule Nine. It was about TURNIPS. Stand still, stranger, while I enter you.',
            ],
            beaten: ['...Strike it, then. One line. If he dies anyway I shall write it back in, very small.'],
            coins: 120,
          },
        },
        hint: 'Take the pen off Tally-Warden Druce Vell by the lych-gate',
      },
    ],
    complete: [
      'Ruled through! Quillon came up the field to tell me himself. One line, he said. His best line.',
      'I went to see the rose. It snapped at me. I\'m told that means it knows I\'m alive. Good enough for me.',
      'I\'m going to sit on this porch and not be dead at everybody who goes past. Here. It\'s all I have.',
    ],
    reward: { orbs: 11, coins: 80, also: ['seed:bloodrose:1', 'seed:mourncap:3', 'seed:gravewillow:1', 'xp:gardening:1000'] },
  },

  {
    id: 'grave-s-muffled', area: 'grave', name: 'Muffled', giver: 'grave-wick',
    offer: [
      'My Gammer\'s bell rang last night. I KNOW it did. I felt it in my teeth.',
      'But the Hush-Warden tied rag round every clapper in the field, by order. So it rang quiet.',
      'If she\'s ringing she\'s pulling the cord. If she\'s pulling the cord she\'s, she isn\'t, she\'s...',
      'They all rang. They all ring when it\'s windy. I don\'t know which post is hers. They moved the numbers.',
    ],
    accept: [
      'Tobit would dig. I know he would. But he can\'t dig up three hundred people to see who\'s cross.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'grave-tobit', lines: [
            'Ringing, was she? Right. Don\'t say another word. Stand there and look like a mourner.',
            'You want Mourncaps. They come up in a ring and lean in. Know what they lean at? Warm. They can\'t help it.',
            'Grow me two in the garden. They like it dim. Put them beside a Grave Willow, or in the pots by the bench.',
            'Then I\'ll walk them down the rows on a tray, and we\'ll see who they bow to.',
          ],
        },
        hint: 'Ask Tobit Sump how to find one warm grave in three hundred',
      },
      { objective: { kind: 'trade', what: 'harvest:mourncap', count: 2 }, hint: 'Grow and pick 2 Mourncaps (4 hours here). They need shade: beside a Grave Willow, or in a flower pot' },
      {
        objective: {
          kind: 'talk', npc: 'grave-wick', lines: [
            'They\'re leaning. They\'re all leaning! Third post! It WAS the third post! Tobit! TOBIT! Dig UP!',
            'That\'s wood. That\'s elm. And that\'s knocking. That\'s her knocking, she always knocks like she\'s owed money.',
            'Oh no. That\'s the Hush-Warden on the path. She heard the spade. She can hear a spade being thought about.',
          ],
        },
        hint: 'Take the Mourncaps down the rows with Wick Toller',
      },
      {
        objective: {
          kind: 'duel', area: 'grave',
          foe: {
            id: 'grave-q-muffled-duel',
            court: 'grave',
            name: 'Ring Quiet',
            foeName: 'Hush-Warden Lisle Muffet',
            foeElement: 'silence',
            difficulty: 5,
            hpMult: 0.95,
            gimmick: '',
            at: { x: 1820, y: 1395 },
            look: { body: 0xc4c0cc, accent: 0x17151b, hat: 'veil', traits: ['satchel', 'scarf'], size: 1, eye: 0xc9cfd3 },
            challenge: [
              'A bell in the night frightens the town, and a frightened town asks for more Draught. So I muffle them.',
              'Now the Ward is awake, and a child is shouting, and somebody is DIGGING. Stop that.',
              'Hush, now. Everything hushes for me, in the end.',
            ],
            beaten: ['...Let them ring. Let them ring. I\'m going to go and sit somewhere with my fingers in my ears.'],
            coins: 120,
          },
        },
        hint: 'Stand off Hush-Warden Lisle Muffet in the bell field',
      },
      {
        objective: {
          kind: 'deliver', npc: 'grave-hessel', item: 'good:leaf4', count: 6, lines: [
            'Alive? I KNEW she was warm. I said so to the sheets. Give me the leaves, I\'ll have a broth on in no time.',
            'The colour\'s coming. She\'s called me a slattern. Oh, that\'s a good sign, that\'s a very good sign.',
            'Bother. It\'s the cold-house keeper. He\'s got a docket for her. He says anything cold in this court is his.',
          ],
        },
        hint: 'Bring Mother Hessel 6 Duskleaf for a broth to warm Gammer',
      },
      {
        objective: {
          kind: 'duel', area: 'grave',
          foe: {
            id: 'grave-q-wake-bread-duel',
            court: 'grave',
            name: 'Kept Cold',
            foeName: 'Coldhouse-Keeper Rime Gallow',
            foeElement: 'ice',
            difficulty: 5,
            hpMult: 0.9,
            gimmick: '',
            at: { x: 1460, y: 1040 },
            look: { body: 0xc8d4dc, accent: 0x6aa898, hat: 'hood', traits: ['apron', 'tool'], size: 1.15, eye: 0xc9eef8 },
            challenge: [
              'The cold-house keeps the greyed till the holes are dug. Toller, one, elm. Signed in on Tuesday. She is mine.',
              'I hear she\'s been given SOUP. Next you\'ll want them all warm. It doesn\'t do. Hand over the old lady.',
            ],
            beaten: ['Keep her, then. She bit me. I\'ve never been bitten by stock. ...Is there any of that soup left?'],
            coins: 120,
          },
        },
        hint: 'See off Coldhouse-Keeper Rime Gallow by the Lych Pool',
      },
    ],
    complete: [
      'She\'s ALIVE. She\'s in the Ward with a blanket telling everybody off. She told ME off. For the rags!',
      'They were halfway through her wake. Nan Brindle was keening. Gammer walked in and asked who\'d died.',
      'Sexton Toll says this is mine to give. It was under her grave-post, all nailed up. She wants you to have it.',
    ],
    reward: { orbs: 13, coins: 110, crate: 'item-common', also: ['seed:mourncap:4', 'good:compost:12', 'keep:feed:4', 'xp:gardening:1500'] },
  },

  {
    id: 'grave-s-dig-slow', area: 'grave', name: 'Twelve a Day', giver: 'grave-tobit', requires: { questDone: 'grave-s-not-yet' }, skill: { id: 'gardening', at: 72 },
    offer: [
      'Here\'s a thing I\'ve never said aloud. Tansy Rue comes through the yard at night with her kettle.',
      'Bootleg Draught. She leaves the vials with me. Nine doses a moon, for a Ward with thirty cots.',
      'But Delve wants twelve holes a day, and while I\'m digging I can\'t carry. And a hole doesn\'t stay empty here.',
      'So I want holes. Dozens. Big ones, in the book, that nobody dug and nobody can ever be put in.',
    ],
    accept: [
      'You\'ve grown giants? You\'ll have seen one get up, then. Well. What does it leave behind it?',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'giant@slime', count: 2 }, hint: 'Grow 2 giants in Fangmire. Two neighbours of one kind may join, and some of them get up and leave' },
      {
        objective: {
          kind: 'talk', npc: 'grave-quillon', lines: [
            'The quota counts holes. It has never once said who dug them, or that there should be a person at the end of it.',
            'Six foot by four, roots torn, and a trail going off into the mire. I shall enter it as "dug, departed".',
            'Two already. That\'s more than Barrow does in a morning. Does it want a name? I\'ll put "Turnip, Mrs".',
          ],
        },
        hint: 'Have Verger Quillon enter the holes in the Register',
      },
      {
        objective: {
          kind: 'deliver', npc: 'grave-lathe', item: 'good:gravewood', count: 6, lines: [
            'Gravewood! Cut from a willow, not a door. Look how it bends. It leans on your hand, doesn\'t it? Feel.',
            'One coffin, then, with a floor that lifts. Vials below, a few stones on top so it sounds occupied.',
            'I\'ve waited thirty years for somebody to order one of these. I drew it up the first week. Don\'t tell my daughter.',
          ],
        },
        hint: 'Bring Ossian Lathe 6 Gravewood (from a Grave Willow) for a coffin with a false floor',
      },
      {
        objective: {
          kind: 'talk', npc: 'grave-corwen', lines: [
            'They\'ve delivered a coffin to the WARD? That\'s in very poor taste, that is, we\'re all sitting up in... Oh.',
            'Oh, it clinks. Here, give them here, quick, before the nurse turns round. To the ones with colour left first.',
            'Look down the field. That\'s Delve. He\'s counting holes. His lips are moving. He\'s found Mrs Turnip.',
          ],
        },
        hint: 'See the coffin up to Corwen Peat on the Quiet Ward porch',
      },
      {
        objective: {
          kind: 'duel', area: 'grave',
          foe: {
            id: 'grave-q-dig-slow-duel',
            court: 'grave',
            name: 'Twelve a Day',
            foeName: 'Quota-Master Spurge Delve',
            foeElement: 'earth',
            difficulty: 5,
            hpMult: 1,
            gimmick: '',
            at: { x: 400, y: 1240 },
            look: { body: 0x8a7c66, accent: 0x9ae04a, hat: 'helmet', traits: ['book', 'tool'], size: 1.25, eye: 0x9ae04a },
            challenge: [
              'Twelve holes a day. Sump digs four. Today there are nineteen, and two of them have FOOTPRINTS coming OUT.',
              'I don\'t know what you\'ve done. But every thief gets a hole, and I\'ve a great many spare. Get in one.',
            ],
            beaten: ['...Nineteen. I\'ll put nineteen. They\'ll make me Warden for nineteen. Please don\'t tell me how.'],
            coins: 120,
          },
        },
        hint: 'Face Quota-Master Spurge Delve on the Bier Road by the digger\'s yard',
      },
    ],
    complete: [
      'Nine doses down the Ward, and Delve\'s had a letter from the Prince saying well done. He\'s framed it.',
      'I saw one of your giants last night, out by the mire. It was sitting with its feet in. It looked happy.',
      'Tansy left a Heal Potion in the last stone, a big one. For whoever grew the holes, she says. That\'s you.',
    ],
    reward: { orbs: 11, coins: 110, potions: ['heal:g'], also: ['good:gravewood:8', 'stone:yield:1', 'marks:12', 'xp:gardening:2800'] },
  },

  {
    id: 'grave-s-last-bell', area: 'grave', name: 'The Last Bell', giver: 'grave-hessel',
    requires: { courtReady: 'grave' },
    offer: [
      'Forty years I\'ve laid out the greyed. I put two pennies on every pair of eyes. The Keeper pays for them.',
      'I\'ve never asked a thing of him. I\'m asking now, through you. Go up to the Lych House and ring him down.',
      'Talk to Quillon first. He\'s kept that Register thirty years. He\'ll want to give you something to carry.',
    ],
    accept: [
      'Go on. He\'s gentle, the Keeper. That\'s the worst of him. Don\'t let it fool you.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'grave-quillon', lines: [
            'Hessel sent you. Here. This is page one of the Register. The first name I ever wrote. My own mother.',
            'She had a garden. It was where the Lych House is now. They built it on her beans. She never got a flower.',
            'None of them did. Four thousand names, and I don\'t believe there\'s been one flower. Would you see to that?',
          ],
        },
        hint: 'Talk to Verger Quillon at the Register',
      },
      { objective: { kind: 'trade', what: 'harvest@slime', count: 4 }, hint: 'Grow and pick 4 plants in the Grave Court\'s garden. Any kind. Nobody here is proud' },
      {
        objective: {
          kind: 'deliver', npc: 'grave-hessel', item: 'good:leaf4', count: 8, lines: [
            'Flowers on my table. I\'ve had everything on that table but flowers. No, I\'m all right. It\'s the copper. It steams.',
            'I\'ve wound them in a sheet, the way I do. Page one\'s on top. Take it up to him and put it in his arms.',
            'He\'s carried every one of them to the hole himself, you know. He\'s never once been given anything to hold.',
          ],
        },
        hint: 'Bring Mother Hessel 8 Duskleaf to bind the flowers',
      },
      {
        objective: {
          kind: 'talk', npc: 'grave-wick', lines: [
            'You\'re going up? Then I\'m pulling the rags off. All of them. I don\'t care who\'s on the path.',
            'When you go in, I\'ll ring. Third post first, that\'s Gammer\'s. Then all of them, as loud as they go.',
            'So if it goes badly you\'ll know somebody\'s listening. That\'s what bells are FOR. I\'ve always said so.',
          ],
        },
        hint: 'Tell Wick Toller in the bell field that you are going up',
      },
      { objective: { kind: 'prince', prince: 'mortis' }, hint: 'Ring down Prince Mortis in the Lych House' },
    ],
    complete: [
      'He came out with the flowers and asked Quillon to read him the names. All of them. He\'s still out there.',
      'He puts one down for each. We\'re running out. Everyone\'s gone to the garden for more. Everyone.',
      'I\'ll put the pennies in a jar. Spend them on something warm. Take these too, they\'re yours by rights.',
    ],
    reward: { orbs: 14, coins: 150, also: ['seed:bloodrose:2', 'good:gravewood:6', 'stone:luck:1', 'xp:gardening:2000'] },
  },
];
