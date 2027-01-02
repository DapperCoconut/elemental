import type { QuestDef } from '../../../../IslesTypes';

/**
 * Tosswater's five quests, and the isle's long one. The first is the isle's welcome in disguise: your berth is drawn by lot like
 * everyone's, and it comes up the one number nobody draws. The second sends you out on the piers to fish a supper, and a Heal Potion
 * to hide in it, for a woman who may take neither. The rest are small stories about a town where everything is a draw: a baby's
 * number, a lighthouse somebody is betting against, and at last the drum itself, which weighs light. The long one is Nell's: half a
 * tune, carried round four courts until somebody has the other half.
 *
 * Each of the five ends in a fight with one of the House's people in the port. Their elements are all different: water, bind, metal,
 * subterfuge, illusion.
 */
export const TOSSWATER_QUESTS: QuestDef[] = [
  // ── 1. The Berth Lottery ──────────────────────────────────────────
  {
    id: 'tosswater-berth-lottery', area: 'tosswater', name: 'The Berth Lottery', giver: 'tosswater-dock',
    offer: [
      'You came in over the Outer Sea and tied up on my landing jetty. Bless you. You cannot stay there.',
      'Every hull in Tosswater has its berth drawn by lot, weekly, at the kiosk on the quay. Yours too.',
      'Go and draw with Lottie. Red is a quay berth, black is a pier. Then come back and I will tie you up.',
    ],
    accept: [
      'The striped kiosk east of the landing, with the little wheel on its roof. Lottie wears a green visor.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'tosswater-kiosk',
          lines: [
            'A visitor! Spin, love. Round she goes, round she goes... and she lands on — oh. Oh dear. Green.',
            'Green is nought. Nought is the House\'s berth. It sits empty for the King\'s yacht, which never comes.',
            'Nobody draws nought. It is not on the wheel, really. It is painted on. I have never seen it come up.',
            'It goes straight up on the board in the Draw Square. There. That was the gasp. You had better tell Barnaby.',
          ],
        },
        hint: 'Draw your berth at Lottie Spindle\'s kiosk on the quay',
      },
      {
        objective: {
          kind: 'talk', npc: 'tosswater-dock',
          lines: [
            'Nought. Up on the board in red, under BERTH, beside your boat\'s name. I heard the gasp from here.',
            'A hull in the House\'s berth is "presumed adrift". The berth-warden tows it out and sinks it. Law.',
            'And there he is. Capstan, with his chain and his hook. He has never once lost a tow.',
          ],
        },
        hint: 'Tell Barnaby Gunwale at the slip what the wheel said',
      },
      {
        objective: {
          kind: 'duel', area: 'tosswater',
          foe: {
            id: 'tosswater-berth-lottery-duel', court: 'tosswater', name: 'Presumed Adrift',
            foeName: 'Berth-Warden Capstan', foeElement: 'water', difficulty: 3, hpMult: 0.95,
            gimmick: '', at: { x: 760, y: 1232 }, coins: 60,
            look: { body: 0x7a8a96, accent: 0x1c1a22, hat: 'souwester', traits: ['tool', 'beard', 'eyepatch'], size: 1.3, eye: 0x9ae0e8 },
            challenge: [
              'Berth nought. The House\'s berth. A hull in it is adrift by law, and adrift hulls go to the bottom.',
              'I do not make the law. I tow it. Forty hulls I have towed out past the top and opened their seacocks.',
              'Stand off my hook, visitor. Or I will tow you out with your boat and see which of you floats.',
            ],
            beaten: ['My chain\'s slipped. ...Keep your berth. Let the King\'s yacht tie up in the sea when it comes.'],
          },
        },
        hint: 'Berth-Warden Capstan has come to tow your boat out and sink it — stop him',
      },
    ],
    complete: [
      'He went up the north road dripping and swearing! On your first day! The whole quay saw it. Ha!',
      'So now you know: the House draws everything. Berths, bread, children. Six princes keep the drum turning.',
      'North to the Card Court is gentlest. Here — the dockmaster\'s cut, and a better number than nought.',
    ],
    reward: { orbs: 9, coins: 60 },
  },

  // ── 2. A Supper for the Busted ────────────────────────────────────
  {
    id: 'tosswater-black-chip-supper', area: 'tosswater', name: 'A Supper for the Busted', giver: 'tosswater-baker',
    offer: [
      'You have seen her. On the Hall steps, sweeping. Four-Four-One-Seven. She was my apprentice, once.',
      'She wagered a re-draw at the House for her brother and lost. Lost everything. Even her name.',
      'The busted eat gruel, and she is coughing. I want to hide a Heal Potion in a wishbone pie. Will you fish for me?',
    ],
    accept: [
      'Two Lotfish first, for the filling. Off either pier, or the quay. Press E at the water and wait for the tug.',
      'Lotfish bite at anything shiny. No rod? Silas has them, next door but one. Bring the fish to my counter.',
    ],
    stages: [
      {
        objective: { kind: 'fish', fish: 'fish-lotfish', count: 2 },
        hint: 'Catch 2 Lotfish off the quay or the piers',
      },
      {
        objective: {
          kind: 'deliver', npc: 'tosswater-baker', item: 'fish-lotfish', count: 2,
          lines: [
            'Lovely fat ones. In they go. I will crimp the lid with my thumb and leave a gap in it for the bottle.',
            'Now the potion. Silas brews a Heal Potion from three Perch. Perch take any hook, off either pier.',
            'There, it is out of the oven. Take it with you. Slip the bottle in under the lid when you have it.',
          ],
        },
        hint: 'Bring the 2 Lotfish to Hetty Wishbone at the Lucky Loaf',
      },
      {
        objective: { kind: 'brew', potion: 'heal' },
        hint: 'Have Silas at the Long Shot brew a Heal Potion (a Basic one takes 3 Perch)',
      },
      {
        objective: {
          kind: 'deliver', npc: 'tosswater-busted', item: 'potion-heal', count: 1,
          lines: [
            'Four-Four-One-Seven may not take gifts. The busted belong to the House. So does what they hold.',
            '...It is still warm. Hetty always crimped it like that. With her thumb. Four-Four-One-Seven remembers.',
            'There is a bottle under the lid. Green. It is for the cough. She will drink it. — Oh. The chip-warden. He has seen.',
          ],
        },
        hint: 'Bring the Heal Potion, hidden in the pie, to Four-Four-One-Seven on the Draw Hall steps',
      },
      {
        objective: {
          kind: 'duel', area: 'tosswater',
          foe: {
            id: 'tosswater-black-chip-supper-duel', court: 'tosswater', name: 'The Busted Eat Gruel',
            foeName: 'Chip-Warden Marrow', foeElement: 'bind', difficulty: 4, hpMult: 0.95,
            gimmick: '', at: { x: 1150, y: 770 }, coins: 65,
            look: { body: 0x8a8088, accent: 0x121016, hat: 'tophat', traits: ['book', 'cane', 'glasses'], size: 1.1, eye: 0xc8c0d8 },
            challenge: [
              'Four-Four-One-Seven. You are holding a pie. The busted hold nothing. That is the whole of the rule.',
              'Gifts are wagers, visitor. A gift to the busted is a stake against the House. The House takes stakes.',
              'Hand it over. Or be chained to the steps beside her and sweep them till the Draw calls your number.',
            ],
            beaten: ['My chains — slack. ...Let her eat it, then. She will be hungrier tomorrow. They always are.'],
          },
        },
        hint: 'Chip-Warden Marrow has come to take the pie — stand between them',
      },
    ],
    complete: [
      'She ate it, and drank the bottle. On the steps, in front of the Hall. She said "thank you, Hetty". My name. Not hers.',
      'One day she will have her own name back, and I will bake her a cake with it written on in icing.',
      'Take this. Fisher\'s pay, and a baker\'s thanks. And a Heal Potion I had put by. She made me promise.',
    ],
    reward: { orbs: 9, coins: 60, potions: ['heal:b'] },
  },

  // ── 3. A Lucky Number ─────────────────────────────────────────────
  {
    id: 'tosswater-lucky-number', area: 'tosswater', name: 'A Lucky Number', giver: 'tosswater-nell',
    requires: { questDone: 'tosswater-berth-lottery' },
    offer: [
      'Winnie gets her Lot tomorrow. The Lot-Smith stamps one for every baby at the Hall. A number for life.',
      'Everybody knows the favourites are never drawn. Everybody knows. And nobody can say how the drum knows them.',
      'Favourites drop theirs off the pier and buy another. And there are fish out there that will steal anything shiny.',
    ],
    accept: [
      'Snatchers. They take the fish right off your line. Hang on to one and see what is in it. We want a gilt edge.',
      'Two will do. Agatha at the pawnshop has a loupe. She will see what I cannot. If there is anything to see.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'snatcher@fate', count: 2 }, hint: 'Land 2 Snatchers on Lotterhaven, and see what they have swallowed. One goes for the fish on your line' },
      {
        objective: {
          kind: 'talk', npc: 'tosswater-pawn',
          lines: [
            'Gilt-edged. Favourites\' brass. Let me — loupe. Light. ...Hm. Hm! Look here, at the rim. See it?',
            'A notch. A hair-thin notch, cut into the edge, under the gilt. Both of them. Same place.',
            'A notched Lot would catch on something. A comb, say. A comb in a drum that lets the notched ones through.',
            'It is not proof. A notch is a notch. But I have been in this trade forty years. Tell Nell. Quickly.',
          ],
        },
        hint: 'Show the Lots to Agatha Pledge under the three gold balls',
      },
      {
        objective: {
          kind: 'talk', npc: 'tosswater-nell',
          lines: [
            'A notch. The favourites are notched. And Winnie will get a plain one, and drop through with the rest.',
            'Good. Do you hear me? Good. I do not want her bought. I want her drawn like everybody, until it stops.',
            'And there is the Lot-Smith now, with his punch and his little anvil. Early. He heard. They always hear.',
          ],
        },
        hint: 'Tell Nell Scrabble what Agatha found',
      },
      {
        objective: {
          kind: 'duel', area: 'tosswater',
          foe: {
            id: 'tosswater-lucky-number-duel', court: 'tosswater', name: 'Stamped for Life',
            foeName: 'Lot-Smith Brannick Punch', foeElement: 'metal', difficulty: 4, hpMult: 1,
            gimmick: '', at: { x: 2000, y: 772 }, coins: 70,
            look: { body: 0x9a8070, accent: 0x7a5a1e, hat: 'coif', traits: ['tool', 'apron', 'beard'], size: 1.25, eye: 0xf0cc70 },
            challenge: [
              'Mistress Scrabble. Your girl\'s brass, as the law asks. And two favourites\' Lots, that came out of the sea.',
              'A Lot is stamped once and worn for ever. What is cut into its rim is the smith\'s business. Only mine.',
              'Give back what you have found, visitor. Or I will stamp a number on you, and it will not be a lucky one.',
            ],
            beaten: ['My punch. ...Here. A plain Lot. No notch. Let her drop through the comb with the rest, then.'],
          },
        },
        hint: 'Lot-Smith Brannick Punch is on the east road — make him stamp Winnie an honest Lot',
      },
    ],
    complete: [
      'Plain brass, honest number. Six-Six-Oh-Two. Look at it. Nobody will ever buy her out of anything.',
      'Agatha has the notched ones in her safe. Nobody can prove a thing. But four people know. Then five. Then all.',
      'Take this. It was put by for a re-draw. We will not be wagering against the House. Not this family.',
    ],
    reward: { orbs: 11, coins: 70, also: ['keep:groundbait:5', 'good:bigfin:1'] },
  },

  // ── 4. The Wrecker's Light ────────────────────────────────────────
  {
    id: 'tosswater-wreckers-light', area: 'tosswater', name: 'The Wrecker\'s Light', giver: 'tosswater-keeper',
    requires: { questDone: 'tosswater-berth-lottery' },
    offer: [
      'Three boats on the Needle rocks this season, all on foggy nights, all when my top was spinning. I whipped it.',
      'And in the morning the whip-cord is frayed through. Cut, I would say, by someone who knows cord.',
      'I need new cord, tarred. The last boat that struck had a hold full of it. Then I will sit up and watch.',
    ],
    accept: [
      'Tarred whip-cord. Black, sticky, smells of pine. It will be floating. It is the one thing that always floats.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'wreck@fate', count: 1 }, hint: 'Cast off from Tosswater and search a wreck off Lotterhaven for tarred cord' },
      {
        objective: {
          kind: 'talk', npc: 'tosswater-keeper',
          lines: [
            'Lovely. Tarred properly. Now — whip! — and round she goes. Look at the beam swing. Good girl.',
            'But he will only show himself for a boat. So we want a boat. A full one, going slowly. You see where I\'m going.',
            'Steer by MY light. Not the other one. There will be another one. I shall be up here writing down where it is.',
          ],
        },
        hint: 'Bring the cord to Wynn Topsy at the spinning-top lighthouse',
      },
      { objective: { kind: 'trade', what: 'cargo@fate', count: 1 }, hint: 'Be the bait. Take a cargo past the Needle rocks and land it, while Wynn watches who lights what' },
      {
        objective: {
          kind: 'duel', area: 'tosswater',
          foe: {
            id: 'tosswater-wreckers-light-duel', court: 'tosswater', name: 'Odds on the Rocks',
            foeName: 'Bookmaker Wrackham Slate', foeElement: 'subterfuge', difficulty: 4, hpMult: 1,
            gimmick: '', at: { x: 765, y: 1360 }, coins: 70,
            look: { body: 0x8a8a7a, accent: 0x2a2a30, hat: 'tophat', traits: ['book', 'lantern', 'scarf'], size: 1.05, eye: 0xe8d070 },
            challenge: [
              'Ah. You found my lantern. A light here, the top\'s light there, and a boat between them has to choose.',
              'I only make the book. Seven to one the Merrowmaid finds the Needle tonight. The House holds the stakes.',
              'Put out my lantern and you cost a lot of people their wager. Starting with me. Shall we lay odds on you?',
            ],
            beaten: ['My book! In the harbour! ...All bets off. All of them. The House will want that money back.'],
          },
        },
        hint: 'Bookmaker Wrackham Slate is at the end of the Kiosk Pier with his false lantern. Put it out',
      },
    ],
    complete: [
      'The Merrowmaid came in on the beam an hour ago. Eleven souls, a hold of salt, and not a scratch on her.',
      'Slate took bets on wrecks and cut my cord to make them come up. The House paid out. Of course it did.',
      'Take my whip-hand\'s glove — no, take coin, you will not want my glove. And my thanks. All night, she spins.',
    ],
    reward: { orbs: 11, coins: 75, also: ['keep:patch:3', 'keep:chum:3'] },
  },

  // ── 5. The Drum Weighs Light ──────────────────────────────────────
  {
    id: 'tosswater-light-drum', area: 'tosswater', name: 'The Drum Weighs Light', giver: 'tosswater-caller',
    requires: { princesOfIsle: 'fate', count: 2 },
    offer: [
      'Twenty-two years I have turned that drum. I know its weight in my arm the way you know a child\'s.',
      'It weighs light. Four thousand souls in Tosswater, four thousand Lots in, and it turns as if it held fewer.',
      'I want to weigh it against something honest. Something straight out of the ground that nobody has stamped.',
    ],
    accept: [
      'There is a mine in the Treasury Court, the Undervault. Duskgold never lies about its weight.',
      'Quietly. The Drum-Keeper comes down from the House on Draw-eve. She watches me. She watches everybody.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'mined@fate', count: 24 }, hint: 'Dig 24 of any ore in the Undervault, in the Treasury Court, and bring the Duskgold home' },
      {
        objective: {
          kind: 'deliver', npc: 'tosswater-caller', item: 'good:duskgold', count: 12,
          lines: [
            'Twelve. That is four thousand Lots, to the ounce, I worked it out on my cuff. Tie it on the end of the rope.',
            'Now let go of the drum. Gently. …It has gone UP. Look at it, it is up by the clock. It thinks it is a balloon.',
            'Forty Lots short. I keep my tallies under my hat, and there are forty numbers I have never once called.',
            'The House says chance is streaky. Chance is not that streaky. Go and ask Four-Four-One-Seven. She was inside.',
          ],
        },
        hint: 'Bring Felix Tumble at the great drum 12 Duskgold, to weigh it against',
      },
      {
        objective: {
          kind: 'talk', npc: 'tosswater-busted',
          lines: [
            'Four-Four-One-Seven was a croupier in the drum-room at the House before they sent her to sweep steps.',
            'She may not say what she saw. She may say what is under the drum, because it is furniture. A drawer.',
            'There is a drawer under the drum. That is all. Four-Four-One-Seven is sweeping now. The Keeper is coming.',
          ],
        },
        hint: 'Ask Four-Four-One-Seven what she saw inside the House',
      },
      {
        objective: {
          kind: 'duel', area: 'tosswater',
          foe: {
            id: 'tosswater-light-drum-duel', court: 'tosswater', name: 'The Drum Chooses',
            foeName: 'Drum-Keeper Vellum Spin', foeElement: 'illusion', difficulty: 5, hpMult: 1,
            gimmick: '', at: { x: 1420, y: 922 }, coins: 90,
            look: { body: 0xc8b8a8, accent: 0x1e5a32, hat: 'visor', traits: ['mask', 'cane', 'scarf'], size: 1.15, eye: 0x5ad07e },
            challenge: [
              'Caller. You have been counting. Callers do not count. Callers turn the handle and read the number.',
              'And you, visitor, have been asking a busted woman about furniture. The busted may not discuss furniture.',
              'The drum chooses. Say it. The drum chooses. Say it, or I will show you what the drum chooses for you.',
            ],
            beaten: ['...The drum chooses. It does. It is only that someone chooses the drum. Do not say I said so.'],
          },
        },
        hint: 'Drum-Keeper Vellum Spin has come down from the House — face her at the drum',
      },
    ],
    complete: [
      'She has gone back up to the House without her keys. Here — the key to the drum-room. I cannot use it yet.',
      'Not proof. A drawer, a notch, twenty-two years of tallies. But it is a shape, and the shape is a lie.',
      'And take this crate. It was in the Keeper\'s cart with no number on it. If it was never counted, it is yours.',
    ],
    reward: { orbs: 13, coins: 140, crate: 'treasure-rare' },
  },

  // ── The long one: half a tune, four courts ────────────────────────
  {
    id: 'fate-long', area: 'tosswater', name: 'The Second Half', giver: 'tosswater-nell', long: 'fate', requires: { questDone: 'tosswater-lucky-number' },
    offer: [
      'Jem used to whistle. Washing up, mostly. One tune, always the same one. It drove me up the wall.',
      'I\'ve been trying to do it for Winnie, so she\'ll know it when he comes home. And I can\'t. I can only do half.',
      'It goes along, and it goes up, and then there\'s a great hole in it. I lie awake and fall in.',
      'I want to put it in a music box. Before I lose the front end too. I can\'t carry her round six courts. Will you?',
    ],
    accept: [
      'Start with the comb, that\'s the bit that sings. Nell Hammerly at the mint can cut one. The other Nell. Say hello.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'mined:duskgold', count: 20 }, hint: 'Dig 20 Duskgold in the Undervault, in the Treasury Court. Brass would rust by the sea' },
      {
        objective: {
          kind: 'deliver', npc: 'treasury-nell', item: 'good:duskgold', count: 16, lines: [
            'Hello back. A music box comb? Four hundred coins an hour for forty years, and nobody\'s ever asked for a NOTE.',
            'Whistle it me, then. …Is that it? It\'s like a stair that isn\'t there. I nearly fell off my stool.',
            'I\'ve cut seven teeth and left the rest blank, for when you find out. Plumb in the Clockwork Court does works.',
          ],
        },
        hint: 'Bring Nell Hammerly in the mint yard 16 Duskgold, and whistle',
      },
      { objective: { kind: 'trade', what: 'harvest:cogweed@fate', count: 6 }, hint: 'Grow Cogweed on Lotterhaven and harvest 6 beds. It is the only oil the Clockwork Court trusts' },
      {
        objective: {
          kind: 'deliver', npc: 'clockwork-plumb', item: 'good:leaf4', count: 14, lines: [
            'A drum, a spring, a little brass key. Wind it. …Oh, that\'s pretty. Oh. Is it broken? Have I broken it?',
            'There\'s the hole. I can\'t make a hole go, you know. I have put pins in as far as there is a tune to pin.',
            'If she\'s forgotten it, it\'ll be in the Lethe. Everything this hill forgets is in there, with the fish.',
          ],
        },
        hint: 'Bring Mendel Plumb at the watch shop 14 Duskleaf, off the Cogweed',
      },
      { objective: { kind: 'trade', what: 'caught:remembrance-lethe', count: 8 }, hint: 'Catch 8 fish in the Lethe, in the Remembrance Court. One of them may have the tune' },
      {
        objective: {
          kind: 'deliver', npc: 'remembrance-sudds', item: 'good:oil4', count: 8, lines: [
            '(She wrings it out and puts her ear to the drips.) There\'s a kitchen. There\'s a big lad with a tea towel.',
            'Up it goes, and then… that\'s the second half. Hm. There it is again, and it\'s different. And different again.',
            'He didn\'t KNOW the second half, love. He just whistled whatever she was doing. That one\'s her dropping a pan.',
            'She hasn\'t forgotten it. There\'s nothing to forget. It was a new one every night.',
          ],
        },
        hint: 'Bring Mother Sudds on the bank of the Lethe 8 Night Oil, to get the memory out',
      },
      { objective: { kind: 'trade', what: 'wreck@fate', count: 3 }, hint: 'If anyone has the rest, it is Jem, up on the hill. Strip 3 wrecks for the War Dock, and they will let you up at lights out' },
      {
        objective: {
          kind: 'talk', npc: 'war-kit', lines: [
            'Jem Scrabble? Third lines, top bunk. He whistles at lights out. It\'s not allowed. Everybody goes quiet for it.',
            'It had no end for AGES. Then he got a letter. "It\'s a girl. She has your ears. Sorry." And he sat up all night.',
            'Now it\'s got an end. Along, and up, and then: WIN-i-fred, WIN-i-fred, and a hiccup. I wrote it down for you.',
            'Pennon took the page off me. He says whistling is a kind of desertion. It\'s on his flagpole, as a warning.',
          ],
        },
        hint: 'Find Kit Rattle by the barracks in the War Court, and ask about a man who whistles',
      },
      { objective: { kind: 'defeat', encounter: 'war-standard' }, hint: 'Beat Standard-Bearer Pennon (The Standard) in the War Court, and take the page down' },
      {
        objective: {
          kind: 'deliver', npc: 'tosswater-nell', item: 'good:driftwood', count: 8, lines: [
            'You\'ve put it in a box made out of boats. That\'s just right. Shh, Winnie. Shh, shh. I\'ll wind it.',
            '…along, and up, and… (She doesn\'t say anything for a while.) That\'s her name. That\'s her hiccup.',
            'She\'s stopped. Look at her. She only ever stops at… what time is it? It\'s nine. It\'s lights out.',
            'Every night she goes quiet at nine, and I never knew why. Open the window. Listen. …It comes down the hill.',
          ],
        },
        hint: 'Take the music box to Nell Scrabble in Tosswater, with 8 Driftwood for its case',
      },
    ],
    complete: [
      'She\'s known him the whole time. I\'ve been lying awake to teach her something she was already listening to.',
      'I\'m going to sit here with the window open and the box going. She\'ll think there are two of him.',
      'I can\'t pay for that. Nobody could. But the whole quay put something in. They could hear it too.',
    ],
    reward: { orbs: 14, coins: 160, crate: 'treasure-epic', also: ['stone:luck:2', 'good:veinheart:1', 'good:pearl:3', 'marks:20'] },
  },
];
