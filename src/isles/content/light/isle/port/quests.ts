import type { QuestDef } from '../../../../IslesTypes';

/**
 * Meridian Quay's five quests, and the isle's long one (the rest of the lighthouse lens, for a boy whose father is out in the glare).
 * The first is the isle's welcome in disguise: you are emptied out on the Customs table like everyone else, and shown what a lid costs. The second sends you out on the
 * Stair to fish up a Heal Potion for an old man in the Dusk-house queue. The rest are small stories about a town that is not
 * allowed the dark: a boy and a dead lamp, a seamstress and her bleached brother, and finally the
 * mirror-buoys that watch the quay for the hill.
 *
 * Each of the five ends in a fight with one of the Despot's servants on the quay. Their elements are all
 * different: justice, sand (Time), fire, crystal, light.
 */
export const MERIDIAN_QUESTS: QuestDef[] = [
  // ── 1. Declared in Full ───────────────────────────────────────────
  {
    id: 'meridian-declared', area: 'meridian', name: 'Declared in Full', giver: 'meridian-dock',
    offer: [
      'First thing on Solmara, everybody goes through Customs. Bags on the table, open, in the sun. You too.',
      'Tamsin is on the table today. She is decent. The Inspector is not — Glaze. Lucius Glaze. Lids are his thing.',
      'Go and be declared. And ask Tamsin about Nell Gully\'s barrels while you are there. Nobody else will.',
    ],
    accept: [
      'The Customs of Clarity is the columns east of the Stair. You cannot miss it; it has no front wall.',
      'Do not hide anything in your boots. He checks boots. He once checked a horse.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'meridian-customs',
          lines: [
            'Arrival. One. Bags — fine, fine, I can see it all. Declared in full. Welcome to Solmara. Squint a lot.',
            'Nell\'s barrels? Twelve of them, salt herring. Glaze ruled the lids a hiding place. Lids off, in the sun.',
            'Salt herring in the noon for a week. You can smell it from here. She is in the glass market, west.',
          ],
        },
        hint: 'Be declared by Tamsin Lowe at the Customs of Clarity',
      },
      {
        objective: {
          kind: 'talk', npc: 'meridian-nell',
          lines: [
            'You have been to Customs. Then you know. A lid is a hiding place. A barrel with a lid is twelve.',
            'They are going off on the slab. Twelve barrels of my winter, cooking. There is no winter. You know.',
            'And here he comes. The Inspector. With his crowbar and little mirror. He wants to see inside the fish now.',
          ],
        },
        hint: 'Find Nell Gully at the glass-roofed fish market',
      },
      {
        objective: {
          kind: 'duel', area: 'meridian',
          foe: {
            id: 'meridian-declared-duel', court: 'meridian', name: 'Lids Off',
            foeName: 'Inspector Lucius Glaze', foeElement: 'justice', difficulty: 4, hpMult: 1,
            gimmick: '', at: { x: 640, y: 1190 }, coins: 70,
            look: { body: 0xe8d8c0, accent: 0xf4f0e4, hat: 'tophat', traits: ['glasses', 'book', 'tool'], size: 1.15, eye: 0x9ac8f0 },
            challenge: [
              'Gully. Twelve barrels, twelve lids, twelve hiding places. I have brought a crowbar for the lids.',
              'And a mirror on a stick for inside the fish. One cannot be too clear. One is never too clear.',
              'The visitor, declared this morning. Stand aside, or I declare you again. All of you. On the table.',
            ],
            beaten: ['My mirror — cracked. ...Lids on, then. Lids on. I will write it up as "seen enough". It is not a lie.'],
          },
        },
        hint: 'Inspector Glaze has come for Nell\'s barrel lids — stop him',
      },
    ],
    complete: [
      'Glaze went up the hill holding half a mirror! The whole quay watched. Nell gave the Stair a free herring each.',
      'That is Clarity, then. Now you know what a lid costs here. Six Radiances hold it up those three roads.',
      'North up the Noon Steps is the Noon Court — start there. Here. For a stranger who stood in front of a crowbar.',
    ],
    reward: { orbs: 10, coins: 70 },
  },

  // ── 2. Bread for the Queue ────────────────────────────────────────
  {
    id: 'meridian-queue-bread', area: 'meridian', name: 'Bread for the Queue', giver: 'meridian-baker',
    offer: [
      'People faint in the Dusk-house queue. Old Ezekiel Hobb has gone down twice this week. He is seventy-nine.',
      'I send him a loaf every noon. Bread is not enough. He needs a Heal Potion to wash it down with.',
      'Halloran brews them out of perch, three to a bottle. Only I cannot leave the oven. Would you catch them?',
    ],
    accept: [
      'Fish off the Meridian Stair, or either mole. Press E at the water and wait for the tug. Eyes half shut.',
      'Then Wren Halloran, at the kiosk east by the lighthouse. And take this loaf along with you. Under your coat.',
    ],
    stages: [
      {
        objective: { kind: 'fish', fish: 'fish-perch', count: 3 },
        hint: 'Catch 3 Perch off the Meridian Stair or the moles',
      },
      {
        objective: { kind: 'brew', potion: 'heal' },
        hint: 'Have Wren Halloran brew a Heal Potion (3 Perch) at the kiosk by the lighthouse',
      },
      {
        objective: {
          kind: 'deliver', npc: 'meridian-hobb', item: 'potion-heal', count: 1,
          lines: [
            'For me? From Dorrit? A Heal Potion, and a loaf. Still warm — well. Everything is. But warm from the oven.',
            '(he drinks it off) Oh, that is better. My knees have stopped arguing. Now the loaf. I will eat it standing.',
            '...Oh. Oh, no. The watch has stopped ticking. That means the clerk is looking at me. He is coming out.',
          ],
        },
        hint: 'Bring the Heal Potion to Ezekiel Hobb in the Dusk-house queue',
      },
      {
        objective: {
          kind: 'duel', area: 'meridian',
          foe: {
            id: 'meridian-queue-bread-duel', court: 'meridian', name: 'Eating in the Queue',
            foeName: 'Dusk-Clerk Minim Tick', foeElement: 'sand', difficulty: 4, hpMult: 1,
            gimmick: '', at: { x: 1910, y: 760 }, coins: 75,
            look: { body: 0xb8b0a8, accent: 0x3a6a4a, hat: 'visor', traits: ['glasses', 'book'], size: 0.9, eye: 0xd8f0c8 },
            challenge: [
              'Hobb, E. Household of one. Eating in the queue. That is a breach. Breaches cost minutes.',
              'Crumbs in a queue are an obstruction. An obstruction is a delay. Delay is shade stolen from the line.',
              'Ten minutes docked. Twenty if he finishes the crust. Stand aside, visitor, or I start timing you.',
            ],
            beaten: ['My watch — my watch has stopped. ...He may keep his hour. All of it. I did not see a thing.'],
          },
        },
        hint: 'The Dusk-Clerk is docking Ezekiel\'s minutes for eating in line — stop him',
      },
    ],
    complete: [
      'He stood the whole queue and kept his whole hour! He came and told me himself, with crumbs in his beard.',
      'A baker\'s thanks and a fisher\'s pay. I will send twelve loaves to the line every day now. Let them dock me.',
    ],
    reward: { orbs: 11, coins: 80 },
  },

  // ── 3. The Lamp Room ──────────────────────────────────────────────
  {
    id: 'meridian-lamp-room', area: 'meridian', name: 'The Lamp Room', giver: 'meridian-jory',
    requires: { questDone: 'meridian-declared' },
    offer: [
      'Mrs Merrow kept the lighthouse before. When the noon came they broke the lens and threw it off the gallery.',
      'Bits went everywhere. Onto the rocks, and into the sea. They are glass prisms, like a fan, all curved.',
      'I want to put it back. Not to light. Just so it is there. So it is ready. Will you help me find the bits?',
    ],
    accept: [
      'I got all the bits on the rocks. The rest went in the sea, and a fish will eat anything that flashes. So. Fish.',
    ],
    stages: [
      {
        objective: { kind: 'trade', what: 'caught:meridian-sea', count: 4 },
        hint: 'Catch 4 fish off the Meridian Stair or the moles. Fish swallow anything that flashes, and they have had the lens',
      },
      {
        objective: {
          kind: 'talk', npc: 'meridian-jory',
          lines: [
            'Four bits! One in each of them! That is the whole bottom ring! They fit like a puzzle. It is a sort of glass flower.',
            'I am going to carry them up to the lamp room. The door is nailed open but the stairs are fine. Mostly.',
            'Oh. That is the Lampwarden. He keeps the light dark. He has a big iron snuffer and he never smiles.',
          ],
        },
        hint: 'Bring the lens prisms to Jory by the lighthouse',
      },
      {
        objective: {
          kind: 'duel', area: 'meridian',
          foe: {
            id: 'meridian-lamp-room-duel', court: 'meridian', name: 'A Lamp Implies a Night',
            foeName: 'Lampwarden Corvin Strake', foeElement: 'fire', difficulty: 5, hpMult: 0.95,
            gimmick: '', at: { x: 2300, y: 1150 }, coins: 80,
            look: { body: 0x9a7a6a, accent: 0x2a2a34, hat: 'helmet', traits: ['tool', 'lantern', 'mask'], size: 1.25, eye: 0xffc070 },
            challenge: [
              'Lens prisms. In the hands of a child. On the stairs of a decommissioned light.',
              'A lamp implies a night, boy. A lit lamp is a lie told to ships. I keep this one honest. I keep it dead.',
              'Hand them over to be ground for the Heliostat — or I will melt them in your hands. Glass runs, visitor.',
            ],
            beaten: ['My snuffer... is bent. Fine. Keep your glass flower. It will never be lit. ...Will it?'],
          },
        },
        hint: 'The Lampwarden wants the lens melted down for the Heliostat — stop him',
      },
    ],
    complete: [
      'We put it back! The bottom ring, and a gap where the rest goes. It is still the best thing on the isle.',
      'Mrs Merrow stood in the lamp room and touched it. I could see the glass through her hand. She did not mind.',
      'Here — her last wage, from the keeper\'s drawer, and the crate under it. She says it is for whoever helps.',
    ],
    reward: { orbs: 12, coins: 90, crate: 'treasure-common' },
  },

  // ── 4. Lined with Night ───────────────────────────────────────────
  {
    id: 'meridian-lined-with-night', area: 'meridian', name: 'Lined with Night', giver: 'meridian-rosamund',
    requires: { questDone: 'meridian-declared' },
    offer: [
      'My brother Tobiah is a Clear. A Clear\'s colour comes back only in the dark, and there is no dark here.',
      'So I am going to make some. A hood. Black, lined, close-stitched, for his hour in the Dusk-house.',
      'Black dye is contraband. But the old street lamps still have the last night\'s soot in them. I have scraped four.',
    ],
    accept: [
      'Soot will not hold in linen by itself. It wants dye under it. Any colour. By the time I have finished it will not matter.',
    ],
    stages: [
      {
        objective: {
          kind: 'deliver', npc: 'meridian-rosamund', item: 'good:dye', count: 4, lines: [
            'Four colours. Nobody searches you for colours. In they all go, with the soot, and watch what it does to them.',
            'Twenty-two years old, that soot. The last night anyone had. It goes into the linen like it was waiting.',
            'There. A hood, black as a well, lined twice. Do not look at it too long out here. It draws the eye.',
            'Take it to Tobiah on the Stair. I cannot. If I walk out there with it they will know whose it is.',
          ],
        },
        hint: 'Bring Rosamund Vell 4 Dye to fix the soot. Reedquill bears it, in the Mural Court\'s garden or any other',
      },
      {
        objective: {
          kind: 'talk', npc: 'meridian-tobiah',
          lines: [
            'From Rosamund? A — oh. Oh, it is black. It is the blackest thing I have seen in nine years.',
            'I put it on and it is dark. Inside, it is properly dark. I can feel my face. I can feel it warm up.',
            '...And there is a mirror flashing at us from the street. Ashcombe. The Mirror-Sergeant. He has seen it.',
          ],
        },
        hint: 'Take the black hood to Tobiah, the Clear on the Meridian Stair',
      },
      {
        objective: {
          kind: 'duel', area: 'meridian',
          foe: {
            id: 'meridian-lined-with-night-duel', court: 'meridian', name: 'A Shadow in Linen',
            foeName: 'Mirror-Sergeant Gleam Ashcombe', foeElement: 'crystal', difficulty: 5, hpMult: 1,
            gimmick: '', at: { x: 1300, y: 1080 }, coins: 85,
            look: { body: 0xd8c8b8, accent: 0x8ab8d8, hat: 'shako', traits: ['tool', 'glasses'], size: 1.1, eye: 0xe0f8ff },
            challenge: [
              'A hood. A black hood. On a Clear, on the Stair, at noon. Do you know what a hood is, visitor?',
              'A shadow you wear. A shade-theft with sleeves. My mirror caught it from two terraces up.',
              'The Clear will be re-bleached and the seamstress tried. Step out of my light or be tried beside her.',
            ],
            beaten: ['My mirror is facets. Little facets. ...I saw nothing. A trick of the glare. It happens. It happens a lot.'],
          },
        },
        hint: 'The Mirror-Sergeant has spotted the hood — keep him off Tobiah',
      },
    ],
    complete: [
      'He sat in my kitchen in the hood and laughed. Laughed! I have not heard him laugh in nine years.',
      'In his hour, under it, his cheek went pink. A Clear, going pink. It is the soot. The night in it.',
      'Take this — my mother\'s sewing purse. Spend it on something that casts a shadow. Anything at all.',
    ],
    reward: { orbs: 12, coins: 85 },
  },

  // ── 5. Face-Down ──────────────────────────────────────────────────
  {
    id: 'meridian-face-down', area: 'meridian', name: 'Face-Down', giver: 'meridian-tackle',
    requires: { princesOfIsle: 'light', count: 2 },
    offer: [
      'You have been wondering about the buoys. Mirrors on floats, off every mole. They are not for ships.',
      'They are heliographs. They flash the quay up the hill to the Noon: every shadow, every hood, every blanket.',
      'My father was flashed in for sleeping under a skiff. Two courts are down. I think it is time they looked away.',
    ],
    accept: [
      'Take a boat out past the moles. The current goes by every one. Tip each mirror on its pin, face to the float. Quietly.',
      'Somebody up the hill will notice. That is all right. I want them to come down here and ask me why.',
    ],
    stages: [
      {
        objective: { kind: 'trade', what: 'current@light', count: 1 },
        hint: 'Sail from the Meridian Stair and ride a current through its rings. It runs past every buoy, and you can tip each as you go by',
      },
      {
        objective: {
          kind: 'talk', npc: 'meridian-tackle',
          lines: [
            'Look up the hill. The mirrors on the Noon terrace are flashing at nothing. Flashing and flashing. Blind.',
            'Nobody on this quay is being watched. Not one of us. For the first time in twenty-two years.',
            'And there — on the Stair. Gold coat, brass glass at his eye. The Signal-Master. He has come down himself.',
          ],
        },
        hint: 'Go back to Wren Halloran at the kiosk by the lighthouse',
      },
      {
        objective: {
          kind: 'duel', area: 'meridian',
          foe: {
            id: 'meridian-face-down-duel', court: 'meridian', name: 'Seen Is Safe',
            foeName: 'Signal-Master Aurelian Flint', foeElement: 'light', difficulty: 5, hpMult: 1.05,
            gimmick: '', at: { x: 1300, y: 1330 }, coins: 110,
            look: { body: 0xe8d0a8, accent: 0xe8c050, hat: 'plume', traits: ['glasses', 'tool', 'cane'], size: 1.25, eye: 0xfff4c0 },
            challenge: [
              'Four buoys dark. Four! The Noon has been looking at a blank quay for an hour. Do you know what that is?',
              'A blind spot. The only one on Solmara. A place where anyone could do anything at all, unseen.',
              'Seen is safe, visitor. I will turn every mirror up again, and the first thing they will see is you.',
            ],
            beaten: ['The glare — I cannot see. ...So this is what it is like, not to see. It is quiet. I had not known.'],
          },
        },
        hint: 'Signal-Master Flint has come down to turn the buoys back — stop him on the Stair',
      },
    ],
    complete: [
      'He went up the Noon Steps with his eyeglass in his pocket, and the buoys are still face-down.',
      'My father would have laughed. He laughed at the buoy the day it flashed him. I never understood. I do now.',
      'Take this. Divine Respite, my own brewing. If a fight kills you, drink it, and get up again. He never could.',
    ],
    reward: { orbs: 15, coins: 130, potions: ['respite:b'] },
  },

  // ── The long one: the rest of the lens ─────────────────────────────
  {
    id: 'light-long', area: 'meridian', name: 'Steer for the Light', giver: 'meridian-jory', long: 'light', requires: { questDone: 'meridian-lamp-room' },
    offer: [
      'I said the lens was just so it is there. That was not all of it. I did not say, because Mum was listening.',
      'My dad took the boat out for herring two winters ago. He used to say, if you cannot see home, steer for the light.',
      'There is no light. There is only all this. It is the same everywhere you look. So how would he know which bit is us?',
      'There are three more rings. I have got a drawing. It is a good drawing. I am nine, I cannot go and get glass.',
    ],
    accept: [
      'A man at the Workshop ground the first one. It is scratched on the brass: W. PASK, BENCH 4. He might remember.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'workshop-pask', lines: [
            'The Meridian light. I was nineteen. First thing they ever let me grind by myself. I cut my name in it, for a joke.',
            'Then they had me grind four hundred mirrors to put it out. …Three rings, he wants? Who wants? How old?',
            'Glass from here is no good. It\'s seen too much. I want glass out of a fire. Brandmark\'s. The Powder Lode, the black seam.',
          ],
        },
        hint: 'Show Jory\'s drawing to Wendel Pask, the old grinder at bench four in the Workshop Court',
      },
      { objective: { kind: 'trade', what: 'mined:cinderglass@fire', count: 12 }, hint: 'Go back to Brandmark and dig 12 Cinderglass in the Powder Lode' },
      {
        objective: {
          kind: 'deliver', npc: 'workshop-pask', item: 'good:prism', count: 5, lines: [
            'Cinderglass for the rings, and Prism for the heart of it. I never had Prism for the first one. We couldn\'t afford it.',
            'Listen to that on the wheel. It sings. That\'s my own eyes doing that, too, not the goggles. I can feel where it\'s true.',
            'Take it wrapped up. In something proper. If the sun gets in the back of it on the road, it\'ll have your hat off.',
          ],
        },
        hint: 'Bring Wendel Pask 5 Prism as well, from below the 25th floor of the Long Dig, or from Resonance\'s mines',
      },
      {
        objective: {
          kind: 'deliver', npc: 'noon-linnet', item: 'good:dawnweave', count: 6, lines: [
            'For a LENS? I thought you were going to say a baby. …It\'s the lighthouse. Oh. It\'s the Penrose boy, isn\'t it.',
            'I made his father\'s last oilskin. I sewed a pocket in it for the boy\'s letters. I\'ve never told them that.',
            'There. Six layers. You could carry the sun about in that and nobody\'d know. Go on. Don\'t drop it.',
          ],
        },
        hint: 'Bring Linnet Hemway in the Noon Court 6 Dawnweave to wrap it in. A Dawnweaver takes 6 hours in the garden there (Gardening 80)',
      },
      {
        objective: {
          kind: 'deliver', npc: 'lantern-tobias', item: 'fish-wickfish', count: 3, lines: [
            'What does a lighthouse burn? Wickfish oil. It never smokes. But there\'s no wick here to put it on, is there. Nor flame.',
            'Penrose. There\'s no Penrose. I\'d know. Every soul that\'s died on this isle in forty years has gone up past me.',
            'I have eight hundred lanterns to trim and he isn\'t in one of them. You might tell the boy that. Or you might wait.',
          ],
        },
        hint: 'Catch 3 Wickfish in the Lantern Lake (Fishing 78), and bring them to Tobias Wick for the lamp\'s oil',
      },
      { objective: { kind: 'trade', what: 'wreck@light', count: 1 }, hint: 'The crown of the lens went down with the boat that was taking it away. Search a wreck in Solmara\'s sea' },
      {
        objective: {
          kind: 'talk', npc: 'arcane-corvina', lines: [
            'This is the brass crown, and this is not. This is a logbook, and it is still wet on the last page. It is from this month.',
            '"Sighted smoke. Steered for it. Glare. Lost it." And the day after, the same. And the day after. Look at his bearings.',
            'He is going round the isle, child. Close in. He has been going round it for two winters, and he cannot see it for the light.',
            'He doesn\'t want a lamp. A lamp would be one more brightness. He wants one that moves. And you have a lens, and a sun that doesn\'t.',
          ],
        },
        hint: 'A logbook came up with the crown. Take it to Corvina Vell in the Arcane Court, who can read a bearing',
      },
      { objective: { kind: 'defeat', encounter: 'noon-heliograph' }, hint: 'The signal mirrors on the Noon terrace dazzle the whole south sea. Beat Signaller Flash (Heliograph) and turn them down' },
      {
        objective: {
          kind: 'talk', npc: 'meridian-jory', lines: [
            'It is in. Three rings and the crown. There is no lamp in it, I did what Miss Vell said. I just took the cloth off the back.',
            'And it DRANK it. All the noon. And it comes out of the front in one long piece, like a stick, and when I push it, it goes round!',
            'Round and round over the water. I have been pushing it since the bell. My arms hurt. I am not stopping.',
            '…There is a boat. There is a boat, and it is not going past. It is not going PAST.',
          ],
        },
        hint: 'Bring the crown of the lens to Jory at the lighthouse',
      },
    ],
    complete: [
      'He has got a beard. He did not know me, I am taller. Then he did. He said "who lit it?" and I said nobody did.',
      'He has still got my letters. They are in the pocket. He had read them so many times that you cannot read them.',
      'Mrs Merrow says it does not count as lit. She says that one day it will be lit, and then I will see something.',
      'Mum says you are to have this. It was going to be for a stone with his name on. We do not need one. We have got HIM.',
    ],
    reward: { orbs: 28, coins: 200, crate: 'treasure-legend', also: ['stone:luck:3', 'good:prismpetal:1', 'good:kingsgold:1', 'good:dawnweave:6', 'marks:30'] },
  },
];
