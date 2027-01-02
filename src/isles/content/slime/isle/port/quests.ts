import type { QuestDef } from '../../../../IslesTypes';
import { SPOTS } from './stilthaven';

/**
 * Stilthaven's five quests, and the isle's long one. The first is the isle's welcome in disguise — you land on Draught Night,
 * unmarked, and the Markwarden comes down the walk to fix that. The second is a potion for
 * a passed-over grandmother, with contraband honey in it. The rest are small stories about a town that lives one dose at a time:
 * a tannery a skin short of its tithe, a child who wants a black line rubbed off a board, and a
 * lighthouse keeper who wants a lantern for the people the mire took.
 *
 * The long one (*The Second Tooth*) sends you round five courts to make a fang with nothing in it, for a baby who is six days old.
 *
 * Every short quest ends in a fight with one of the Matriarch's servants in the port. Their elements are all
 * different: venom, memory, oil, ink, depths.
 */
export const STILTHAVEN_QUESTS: QuestDef[] = [
  // ── 1. New Moon ───────────────────────────────────────────────────
  {
    id: 'stilthaven-new-moon', area: 'stilthaven', name: 'New Moon', giver: 'stilthaven-dock',
    offer: [
      'New moon tonight. You have come in on Draught Night — the one night every soul in Stilthaven queues.',
      'And there is no Draught for strangers. You are not Marked. The Markwarden fixes that, at the rope.',
      'Go and look at the queue before she looks at you. Clerk Vellum keeps the board. She is kinder than it.',
    ],
    accept: [
      'The Draught House is up the spine, on the big deck east of it. Green dome. Smells of almonds.',
      'Keep your sleeve down. Everybody looks at a wrist first, here, and a face second.',
    ],
    stages: [
      {
        objective: { kind: 'visit', area: 'stilthaven', at: SPOTS.queue, r: 120, label: 'The Draught queue' },
        hint: 'Walk up the spine to the queue on the Draught House deck',
      },
      {
        objective: {
          kind: 'talk', npc: 'stilthaven-clerk',
          lines: [
            'Name? — No. You have no name in my book. No Mark, no name, no dose. It is not cruelty. It is arithmetic.',
            'Every child is bitten at a week old. Her venom sleeps as long as the Draught comes. One dose a moon.',
            'And the Markwarden saw you come up the walk. Here she comes, with the fang. Strangers get Marked here.',
          ],
        },
        hint: 'Read the ration board with Clerk Agatha Vellum',
      },
      {
        objective: {
          kind: 'duel', area: 'stilthaven',
          foe: {
            id: 'stilthaven-new-moon-duel', court: 'stilthaven', name: 'Strangers Are Marked',
            foeName: 'Markwarden Sallow Fenn', foeElement: 'slime', difficulty: 3, hpMult: 0.95,
            gimmick: '', at: { x: 1580, y: 752 }, coins: 70,
            look: { body: 0x9aa08a, accent: 0x3e5a24, hat: 'plague', traits: ['satchel', 'tool'], size: 1.1, eye: 0xd0f070 },
            challenge: [
              'A stranger on the walk at new moon, and not a mark on that wrist. Hold your arm out. It is quick.',
              'Two little holes. Then you are hers like the rest of us, and the Draught keeps you. That is mercy.',
              'Unmarked, you are contraband. And contraband goes in the mire. Arm out, stranger, or I take it.',
            ],
            beaten: ['Put — put the fang down, it is full. ...Keep your wrist. Somebody on this isle may as well.'],
          },
        },
        hint: 'Markwarden Sallow Fenn has come down the High Stilts to Mark you — refuse her',
      },
    ],
    complete: [
      'You sent the Markwarden back up the Fen Road with her fang in her boot? On your first night? Ha!',
      'That is the Mark, then. Everybody here has two little scars, and one dose a moon between them and grey.',
      'Six broodlings hold the courts up those roads. North is the Fang Court. Here — landing money, from the box, and a Heal Potion.',
    ],
    reward: { orbs: 8, coins: 60, potions: ['heal:b'] },
  },

  // ── 2. Honey on the Tongue ────────────────────────────────────────
  {
    id: 'stilthaven-grey-day-buns', area: 'stilthaven', name: 'Honey on the Tongue', giver: 'stilthaven-baker',
    offer: [
      'Old Ottilie Pell has been passed over. Third moon running. Her fingertips are going grey — it creeps.',
      'I send her a bun every new moon. Honey on it. And a drop of something in the honey that is not on the board.',
      'A bun is not enough now. She wants a Heal Potion, with my honey in it. Three perch, and Saul will brew one.',
    ],
    accept: [
      'The Gaff is the thin pier at the west end of the Mooring Walk. Press E at the water and wait for the tug.',
      'Take the perch to Saul Mudgett at the Bitten Hook. Here is a thimble of my honey. Stir it in where nobody looks.',
    ],
    stages: [
      {
        objective: { kind: 'fish', fish: 'fish-perch', count: 3 },
        hint: 'Catch 3 Perch off the Gaff or the Landing Pier',
      },
      {
        objective: { kind: 'brew', potion: 'heal' },
        hint: 'Have Saul Mudgett at the Bitten Hook brew a Heal Potion (3 Perch)',
      },
      {
        objective: {
          kind: 'deliver', npc: 'stilthaven-gran', item: 'potion-heal', count: 1,
          lines: [
            'A Heal Potion. From Hetty. ...It tastes of almonds under the honey. She has put something in it again.',
            'Look. My fingertip. It was grey this morning to the knuckle. It is pink at the end. Look at it.',
            '— Hide the bottle. There is a man on the walk who never forgets a face. Quill. He is looking at my hand.',
          ],
        },
        hint: 'Take a Heal Potion to Ottilie Pell at her door on the Mooring Walk',
      },
      {
        objective: {
          kind: 'duel', area: 'stilthaven',
          foe: {
            id: 'stilthaven-grey-day-duel', court: 'stilthaven', name: 'Never Forgets',
            foeName: 'Remembrancer Quill', foeElement: 'memory', difficulty: 3, hpMult: 0.95,
            gimmick: '', at: { x: 820, y: 1240 }, coins: 70,
            look: { body: 0xa8a090, accent: 0x2a2430, hat: 'cowl', traits: ['book', 'scarf'], size: 1.0, eye: 0xd8e070 },
            challenge: [
              'Ottilie Pell. Passed over at the dark of the moon. Grey to the knuckle on Tuesday. Pink today. Interesting.',
              'I remember every face in that queue, and every finger. And I remember the baker smells of almonds.',
              'Every name I bring the Draught House is a dose for me. Hers will do nicely. Unless you make me forget.',
            ],
            beaten: ['I... the baker. The baker who? A bottle? — I do not remember why I came. Do not let me remember.'],
          },
        },
        hint: 'Remembrancer Quill is on the Mooring Walk — make him forget what he saw',
      },
    ],
    complete: [
      'Quill went up the Dark Walk asking people what his own name was. Good. Let him queue for that.',
      'Ottilie is pink to the second knuckle. A drop a moon does not cure her. It keeps the cold back.',
      'Tansy Rue brews it. You did not hear that from me. Take this. And mind how you go. Honey keeps. So do secrets.',
    ],
    reward: { orbs: 8, coins: 55 },
  },

  // ── 3. The Moult-Tithe ────────────────────────────────────────────
  {
    id: 'stilthaven-moult-tithe', area: 'stilthaven', name: 'The Moult-Tithe', giver: 'stilthaven-tanner',
    offer: [
      'The Moult-Tithe is due at the dark of the moon. Forty whole skins from this tannery, cured, for Her.',
      'Forty! The mire went cold this spring and the snakes have not shed. I have thirty-five and a patched one.',
      'They need something rough to rub on. Sea timber, all barnacles. There is none left on this shore. I have burned it.',
    ],
    accept: [
      'The mangroves have gone smooth, from all the rubbing. They want a good scratch, poor loves. So would you.',
      'Whole skins, mind. A shed skin has the eye-caps in it. That is how the Reeve tells. He tells by lamp.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'wreck@slime', count: 1 }, hint: 'Strip a wreck in the sea off Fangmire. The timber is all barnacles' },
      {
        objective: {
          kind: 'deliver', npc: 'stilthaven-tanner', item: 'good:driftwood', count: 8,
          lines: [
            'Oh, that is horrible. That is like a cheese grater. They will love it. Stand it up there, in the warm.',
            'Look. LOOK at them. They are queueing. That one has its eyes shut. Thirty-eight. Thirty-nine. Good girl. FORTY.',
            'Oh no. He is early. That is Tithe-Reeve Tallowby, and he has brought his oil can. That is not for skins.',
          ],
        },
        hint: 'Bring Scutch Varley at the tannery 8 Driftwood for the snakes to rub on',
      },
      {
        objective: {
          kind: 'duel', area: 'stilthaven',
          foe: {
            id: 'stilthaven-moult-tithe-duel', court: 'stilthaven', name: 'Counted by Lamplight',
            foeName: 'Tithe-Reeve Tallowby', foeElement: 'oil', difficulty: 4, hpMult: 0.95,
            gimmick: '', at: { x: 300, y: 752 }, coins: 75,
            look: { body: 0xb09a7a, accent: 0x3a2a1a, hat: 'tophat', traits: ['lantern', 'glasses', 'apron'], size: 1.2, eye: 0xffd880 },
            challenge: [
              'Forty skins, the tanner says. I will count them myself. By lamp. One at a time. Very near the lamp.',
              'Oh dear, that one caught. And that one. Thirty-eight. Short. What a pity. The tannery is passed over.',
              'You object? Then you can be skin forty-one. Hold still, now. I oil everything before I count it.',
            ],
            beaten: ['My can — it is empty. Forty. It is forty. I counted forty. Do not tell her I counted honestly.'],
          },
        },
        hint: 'Tithe-Reeve Tallowby is on the High Stilts with a lamp and an oil can — stop him burning the count',
      },
    ],
    complete: [
      'Forty skins, signed for in the Reeve\'s own hand. His hand was shaking. I did not say anything about it.',
      'Eleven of us drink this moon. Eleven! Here — orbs I took in trade, and my thanks, which are not much.',
    ],
    reward: { orbs: 10, coins: 70 },
  },

  // ── 4. Struck Through ─────────────────────────────────────────────
  {
    id: 'stilthaven-struck-names', area: 'stilthaven', name: 'Struck Through', giver: 'stilthaven-wren',
    requires: { questDone: 'stilthaven-new-moon' },
    offer: [
      'Gran is on the board with a line through her. A black line. Clerk Vellum says she did not choose it.',
      'Somebody pays to have names struck. They get the dose for it. Gran says there is a box you post names in.',
      'I got one out of the box with a fork. It is PURPLE. Who has purple paper? I asked at the Coil and Candle. She went quiet.',
    ],
    accept: [
      'Ask her again. She goes quiet when it is me, because I am eight. You are big. Here is the slip. Mind the fork holes.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'stilthaven-store',
          lines: [
            '(low) I do not sell it. I have never sold it. It comes in on a boat, by the ream, and somebody signs for it.',
            'Who signs is in the harbour book. Morrow will not show you. Morrow shows nobody. Except a carrier, checking a cargo.',
            'So carry a cargo. Land it. Lick your thumb, turn to P for paper, and do not move your lips.',
          ],
        },
        hint: 'Ask Pennywort Dace at the Coil & Candle about purple paper',
      },
      { objective: { kind: 'trade', what: 'cargo', count: 1 }, hint: 'Carry a cargo out of any dock and land it, and read the harbour book while you sign (Seafaring 3)' },
      {
        objective: {
          kind: 'talk', npc: 'stilthaven-clerk',
          lines: [
            'Purple paper, eleven reams, signed for by I. Marsh. That is the Ration-Scribe. Show me the slip. ...Show me the book.',
            'The same hand. He writes the slips himself. Then he posts them. Then he opens the box, reads them, and strikes the name.',
            'He draws the struck doses and sells them up the roads. — And there he is, with his black quill.',
          ],
        },
        hint: 'Tell Clerk Vellum at the ration board who signs for the paper',
      },
      {
        objective: {
          kind: 'duel', area: 'stilthaven',
          foe: {
            id: 'stilthaven-struck-names-duel', court: 'stilthaven', name: 'Struck Through',
            foeName: 'Ration-Scribe Inkle Marsh', foeElement: 'ink', difficulty: 4, hpMult: 1,
            gimmick: '', at: { x: 1780, y: 676 }, coins: 75,
            look: { body: 0x9a9080, accent: 0x1a1a24, hat: 'tophat', traits: ['book', 'glasses', 'scarf'], size: 1.05, eye: 0xc8d0e0 },
            challenge: [
              'Ah. My slip, with holes in it. My signature, read by a carrier. You have been looking at my handwriting.',
              'The Matriarch reads every slip. She likes a town that tells on itself. I give her plenty to read.',
              'One stroke of this quill and you are passed over too, stranger. You do not even have a Mark. Easy.',
            ],
            beaten: ['My nib is split. — Fine! Un-strike her. Un-strike them all. Ink is cheap. I will write more.'],
          },
        },
        hint: 'Ration-Scribe Inkle Marsh is at the ration board — break his quill',
      },
    ],
    complete: [
      'Gran is on the board with no line! Clerk Vellum rubbed it out with her thumb. Her thumb went black.',
      'Gran says she is getting her dose this moon and I can stop reading the board. Here — I saved these. They glow.',
    ],
    reward: { orbs: 10, coins: 65 },
  },

  // ── 5. Lanterns for the Lowered ───────────────────────────────────
  {
    id: 'stilthaven-lowered', area: 'stilthaven', name: 'Lanterns for the Lowered', giver: 'stilthaven-keeper',
    requires: { princesOfIsle: 'slime', count: 2 },
    offer: [
      'The greyed who die before the boat can take them to the Grave Court are Lowered. Off the stage, west end.',
      'A stone at the feet, and the mire takes them. It has no bottom. No lantern either: to mourn is disloyal.',
      'My brother went off that stage. I want a lantern lit for him, and for all of them. Viper-eel oil burns clean.',
    ],
    accept: [
      'Two viper eels, they lie in the weed off the piers. And the old lanterns were thrown in, years back. All of them.',
      'They are tin. They sit on the bottom with their doors open. Do you know what likes a tin box with a door? Crabs.',
    ],
    stages: [
      {
        objective: { kind: 'fish', fish: 'fish-viper-eel', count: 2 },
        hint: 'Catch 2 Viper Eels off the piers (for the lantern oil)',
      },
      { objective: { kind: 'trade', what: 'trap@slime', count: 2 }, hint: 'Empty 2 crab traps in Fangmire\'s waters. The crabs come up with their houses on' },
      {
        objective: { kind: 'visit', area: 'stilthaven', at: SPOTS.stage, r: 90, label: 'The Lowering Stage' },
        hint: 'Set the lanterns out on the Lowering Stage at the west end of the Mooring Walk',
      },
      {
        objective: {
          kind: 'duel', area: 'stilthaven',
          foe: {
            id: 'stilthaven-lowered-duel', court: 'stilthaven', name: 'No Lanterns',
            foeName: 'Dredgemaster Silt', foeElement: 'depths', difficulty: 4, hpMult: 1.05,
            gimmick: '', at: { x: 270, y: 1242 }, coins: 95,
            look: { body: 0x7a8278, accent: 0x1a2a2a, hat: 'diving', traits: ['tool', 'bandage'], size: 1.3, eye: 0xa8e0c0 },
            challenge: [
              'Lanterns. On the Lowering Stage. Lit. Do you know how far a light shows across the mire at night?',
              'All the way up the Fen Road. To the Fang Court. To her. The Lowered are lowered so nobody looks for them.',
              'I keep the stage clean. I drag back up what floats. Lanterns go down. So do the people who light them.',
            ],
            beaten: ['Leave them burning, then. ...I lowered your brother, keeper. I did it gently. I always did it gently.'],
          },
        },
        hint: 'Dredgemaster Silt has come down the Mooring Walk to sink the lanterns — stand in his way',
      },
    ],
    complete: [
      'Forty lanterns on the stage tonight. Forty. Half the town came down the walk and nobody said a word.',
      'I lit my brother\'s first. Then I went up and lit the big lamp with honest oil. Let her see that from the nest.',
      'Take this crate. The mire gave it back to the light, years ago, and nobody ever came for it. You came.',
    ],
    reward: { orbs: 11, coins: 120, crate: 'treasure-rare' },
  },

  // ── The long one ──────────────────────────────────────────────────
  {
    id: 'slime-long', area: 'stilthaven', name: 'The Second Tooth', giver: 'stilthaven-baker', long: 'slime', requires: { questDone: 'stilthaven-new-moon' },
    offer: [
      'My sister\'s girl had a baby on Tuesday. She has no name yet. You do not get one until you have been bitten.',
      'At a week old the Markwarden comes round with the fang. And you cannot hide a baby. They heard this one in the Web Court.',
      'So the fang has to come, and it has to bite, and there have to be two little holes. I have been lying awake.',
      'And I thought: nobody ever said there had to be anything IN it. If there were a second tooth. Just like hers. Empty.',
    ],
    accept: [
      'Start with the gold cap. Everybody looks at the cap. There is a smith in the Shackle Court who can keep her mouth shut.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'mined:duskgold', count: 10 }, hint: 'Dig 10 Duskgold in the Chained Deep, in the Shackle Court' },
      {
        objective: {
          kind: 'deliver', npc: 'shackle-rivet', item: 'good:duskgold', count: 10, lines: [
            'A cap for a fang. The Markwarden\'s got one. What\'s she want with two? ...Don\'t tell me. I\'ve gone deaf. It\'s the hammer.',
            'There. Same rim, same little snake. I\'ve put a dent in it where hers has a dent. She dropped it at a christening.',
            'It wants to leave a proper mark, mind. Two dots and a bruise. Old Hesp Wickerly in the Fang Court knows about bites.',
          ],
        },
        hint: 'Bring Gammer Rivet in the Shackle Court 10 Duskgold for the cap',
      },
      { objective: { kind: 'trade', what: 'harvest:fanglily', count: 1 }, hint: 'Grow and pick a Fanglily (Gardening 60). Dusk plants are learned in the Grave Court\'s garden' },
      {
        objective: {
          kind: 'deliver', npc: 'fang-hesp', item: 'good:leaf4', count: 5, lines: [
            'Two dots that look like they go all the way in. Lily sap does that. It\'s what we used on my sister. ...Did I say that aloud?',
            'It stains for a year, then it fades, then you do it again. Every year. She\'s sixty. She\'s got a lovely wrist.',
            'Now it has to hurt a bit. I\'m sorry, but it does. The Markwarden listens for the yell. You want something bitter.',
          ],
        },
        hint: 'Bring Granny Hesp Wickerly in the Fang Court 5 Duskleaf, and the lily, for the sap',
      },
      {
        objective: {
          kind: 'deliver', npc: 'umbral-perrin', item: 'good:oil4', count: 6, lines: [
            'For a baby? One drop, on the tongue, just as the tooth goes on. I\'ve had a grown dockman burst into tears.',
            'It does no harm. It\'s only fish. It\'s just very, very disappointing. I\'ve put it in a thimble with a cork.',
            'You\'ve the cap, the sap and the yell. What you haven\'t got is a tooth. You\'ll not find one lying about. Not on land.',
          ],
        },
        hint: 'Bring Perrin Gloam at the Shadow Mere 6 of the oil night fish give',
      },
      { objective: { kind: 'trade', what: 'wreck@slime', count: 2 }, hint: 'Strip 2 wrecks in the sea off Fangmire. Ships carried whale ivory' },
      {
        objective: {
          kind: 'deliver', npc: 'grave-lathe', item: 'good:gravewood', count: 4, lines: [
            'Ivory, a cap, and gravewood for the case. You want it hollow, and you want it blunt at the tip. I know. I know you do.',
            'I\'ve made one before. Forty years back. A young woman came in the night with a bundle. She couldn\'t stop shaking.',
            'I carved it by one candle. It was the best thing I ever did and I never told a soul. Fenn, she was called. Mother Fenn.',
            '...Yes. That Fenn. It was for her little girl. Sallow. I often wonder what became of her. I make coffins. I don\'t get out.',
          ],
        },
        hint: 'Bring Ossian Lathe in the Grave Court 4 Gravewood (from a Grave Willow), and the ivory',
      },
      { objective: { kind: 'defeat', encounter: 'cloak-informer' }, hint: 'Beat Snitch Tattle (Informer) in the Cloak Court. Tattle has seen the box, and is halfway through a sentence' },
      {
        objective: {
          kind: 'talk', npc: 'stilthaven-clerk', lines: [
            'I changed them over while she was signing the book. My hands were quite steady. I have been wanting to do something for years.',
            'She picked it up. And she stopped. She weighed it. She turned it over, and looked at the tip, and went white as a plate.',
            'I said a carpenter in the Grave Court does them. She said, "He always did leave it a little blunt." Then she sat down.',
            'She has lived forty years afraid that somebody would look at her wrist. She has bitten every child in this town, so that nobody would.',
            'She did the baby herself. One drop, two dots, a yell they heard in the Web Court. Then she put HERS in the mire. And kept yours.',
          ],
        },
        hint: 'Ask Clerk Vellum at the ration board how the Marking went',
      },
    ],
    complete: [
      'She kept it? She is going to USE it? On all of them? ...Every baby from now on. Oh. Oh, I have to sit on the flour.',
      'I have called that woman things I would not put in a pie. I am going to have to send her a bun. What do I write on it?',
      'They have named the baby. You have to say it before the bruise goes. They have called her Tuesday. It was all anyone could think of.',
      'This was put by for her doses, all her life\'s worth. She will not be needing it. You have it. Mind, there is honey on the lid.',
    ],
    reward: { orbs: 20, coins: 170, crate: 'treasure-epic', also: ['stone:luck:2', 'good:veinheart:1', 'good:bigfin:3', 'marks:24'] },
  },
];
