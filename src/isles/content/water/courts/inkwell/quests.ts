import type { QuestDef } from '../../../../IslesTypes';
import { TOWERS } from './layout';

/**
 * Four quests in the Inkwell, about what gets written down here and what gets blotted out. The garden under the west wall is
 * the quiet half of it: the ground there is half ink, so the town can grow a colour the Prince does not own.
 */
export const INKWELL_QUESTS: QuestDef[] = [
  // ── 1. The Missing Page: quick plants, and the ink in the ground ─────
  {
    id: 'inkwell-s-missing-page', area: 'inkwell', name: 'The Missing Page', giver: 'inkwell-vellum',
    offer: [
      'The town charter had four pages. The censors took the fourth, the one that says who the canals belong to.',
      'I read it once, when I was nine. I remember every word. I have never dared write it down.',
      'All the ink in this town is the Prince\'s. He can smell his own. So I want ink that was never his.',
      'There is a garden under the west wall. Nobody has licensed it. Nobody thinks a flower could say anything.',
    ],
    accept: ['Find Wick Ferrule, by the beds. Wick was a punter for forty years, and is now a gardener, loudly.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'inkwell-wick',
          lines: [
            'Ink that was never the Prince\'s? You\'re standing in it. They tipped the bad barrels here for sixty years.',
            'So whatever you pull out of this ground, Ink Dye comes up with it. Flax. Beans. I grew a blue potato. Ate it.',
            'Flax is up in six minutes. Reedquill\'s a bit longer, and it writes by itself. Stall\'s there. Beds are there.',
          ],
        },
        hint: 'Talk to Wick Ferrule at the garden under the west wall',
      },
      { objective: { kind: 'trade', what: 'harvest:flax', count: 3 }, hint: 'Grow and harvest 3 Flax (6 minutes). Seeds are at the stall. Her page will be linen' },
      { objective: { kind: 'trade', what: 'harvest:reedquill', count: 2 }, hint: 'Grow and harvest 2 Reedquill (14 minutes). Somebody has to hold the pen' },
      {
        objective: {
          kind: 'deliver', npc: 'inkwell-slug', item: 'good:dye', count: 4,
          lines: [
            'Smell that. It smells of nothing! Sixty years in the trade and I have never met an ink that wasn\'t frightened.',
            '"The waters of this town belong to those who live upon them, and no tithe..." Ha! Founders\' face. The old type.',
            'A thousand by morning, if the press holds. But that\'s Sheaf in my yard. He can hear a comma.',
          ],
        },
        hint: 'Bring 4 Ink Dye to Gideon Slug at the Pressworks. Every harvest in the Inkwell gives some',
      },
      {
        objective: { kind: 'duel', area: 'inkwell', foe: {
          id: 'inkwell-charter-duel',
          court: 'inkwell',
          name: 'Proof Copy',
          foeName: 'Inspector Sheaf',
          foeElement: 'paper',
          difficulty: 3,
          gimmick: '',
          at: { x: 700, y: 885 },
          look: { body: 0xf2eee3, accent: 0x7d7a72, hat: 'tophat', traits: ['book', 'glasses'], eye: 0x2b5cff },
          challenge: [
            'A forme of unlicensed type left the Pressworks today. It smelled of charter. I have a nose for charter.',
            'Every page in this town is folded, filed or pulped. Choose which, and quickly.',
          ],
          beaten: ['Fine. Fine! Let them paste it on every wall. Paper tears, you know. ...Mine does, apparently.'],
          coins: 65,
        } },
        hint: 'Stop Inspector Sheaf seizing the charter, in the press yard by the drying line',
      },
    ],
    complete: [
      'And Sheaf is sulking in the gutter? Look. Look what Gideon has pasted on my door.',
      '"The waters of this town belong to those who live upon them." Read it aloud. Louder. Let the tower hear.',
    ],
    reward: { orbs: 4, coins: 50, also: ['seed:inkbell:3', 'xp:gardening:120'] },
  },

  // ── 2. Old Gloom: a slower plant, in place of a squid ────────────────
  {
    id: 'inkwell-s-old-gloom', area: 'inkwell', name: 'Old Gloom', giver: 'inkwell-tess',
    skill: { id: 'gardening', at: 4 },
    offer: [
      'They tap Old Gloom twice a day. Needles in her mantle, ink in a bucket, the bucket to the Pressworks.',
      'Murk says she is the best stock in the Reach. She is the OLDEST, and she is tired, and she has scars.',
      'I can\'t just say stop. The Pressworks needs its bucket. If there was ink from somewhere else, as much as hers...',
    ],
    accept: ['Murk first, on the pen bank. Beat him fair and he might listen. Don\'t stand near the pens. The girls squirt.'],
    stages: [
      { objective: { kind: 'defeat', encounter: 'inkwell-squid-pens' }, hint: 'Beat Squidherder Murk at the Squid Pens' },
      {
        objective: {
          kind: 'talk', npc: 'inkwell-wick',
          lines: [
            'As much ink as a squid? That\'s an Inkbell you want. Each bell fills up, and then it tips itself out. Sulkily.',
            'Hour and a half, they take. You can\'t hurry one. You can go and do something else, though. I recommend it.',
            'And don\'t let the grubs at them. A grub full of ink is nobody\'s friend.',
          ],
        },
        hint: 'Ask Wick Ferrule in the garden what gives as much ink as a squid',
      },
      { objective: { kind: 'trade', what: 'harvest:inkbell', count: 3 }, hint: 'Grow and harvest 3 Inkbells (an hour and a half, and they will wait for you)' },
      {
        objective: {
          kind: 'deliver', npc: 'inkwell-slug', item: 'good:dye', count: 12,
          lines: [
            'Twelve jars. That\'s three days of Gloom. And it came out of a FLOWER? It\'s better. It doesn\'t look at you.',
            'Tell the girl the Pressworks takes garden ink from now on. I\'ll put it on the door. In garden ink.',
            'Somebody\'s going to be out of a job, mind. He\'ll be on the pen bank. He has his own needles.',
          ],
        },
        hint: 'Bring 12 Ink Dye to Gideon Slug at the Pressworks',
      },
      {
        objective: { kind: 'duel', area: 'inkwell', foe: {
          id: 'inkwell-old-gloom-duel',
          court: 'inkwell',
          name: 'The Tapper',
          foeName: 'Ink-Tapper Grue',
          foeElement: 'slime',
          difficulty: 3,
          gimmick: '',
          at: { x: 260, y: 880 },
          look: { body: 0x7d7a72, accent: 0x13297a, hat: 'beanie', traits: ['tool', 'apron', 'mask'], eye: 0x93b0ff },
          challenge: [
            'Those are my needles. Do you know how hard it is to find a needle that goes through squid?',
            'Murk can go soft if he likes. The Pressworks still wants its buckets, and I still get paid by the bucket.',
          ],
          beaten: ['All right! All right. No more tapping. I will... I will go and milk something that does not look at me.'],
          coins: 65,
        } },
        hint: 'Run Ink-Tapper Grue off the pen bank',
      },
    ],
    complete: [
      'No needles! And Grue went off down the towpath with his bucket on his head. Gloomy, did you see?',
      'She squirted. Right at me. That is how squids say thank you. I am almost certain.',
      'These are my savings. They\'re a bit wet. So is everything I own.',
    ],
    reward: { orbs: 5, coins: 50, also: ['good:dye:6', 'keep:feed:3', 'xp:gardening:220'] },
  },

  // ── 3. Paid in Full: crosses ─────────────────────────────────────────
  {
    id: 'inkwell-s-paid-in-full', area: 'inkwell', name: 'Paid in Full', giver: 'inkwell-mabry',
    requires: { questDone: 'inkwell-s-missing-page' }, skill: { id: 'gardening', at: 12 },
    offer: [
      'You set the charter loose. That buys you a look behind the curtain. I make Dry Tithe receipts. Fake ones.',
      'A family with a receipt on file keeps its floor at the tide. Without one, it goes under. I level the odds.',
      'But the new receipts are on blue cloth. Blue right through, not dyed. I can\'t forge a colour I can\'t buy.',
      'And the clerks check the signature. Sumi\'s brush. Beat her, and she\'ll sign your defeat. Bring me that, too.',
    ],
    accept: ['Scriptorium lane for Sumi. Then ask Wick about blue cloth. If Wick asks who wants it, you want it.'],
    stages: [
      { objective: { kind: 'defeat', encounter: 'inkwell-wet-ink' }, hint: 'Beat Calligrapher Sumi in the scriptorium lane' },
      {
        objective: {
          kind: 'talk', npc: 'inkwell-wick',
          lines: [
            'Cloth that\'s blue all the way through. That\'s Tideflax. You can\'t buy the seed. There isn\'t a seed.',
            'Put Flax in one bed and an Inkbell in the next one along, and leave the bed beside them empty.',
            'If they get on, something turns up in the middle. Like people. And you want it for...? No. Don\'t tell me.',
          ],
        },
        hint: 'Ask Wick Ferrule in the garden about blue cloth',
      },
      { objective: { kind: 'trade', what: 'cross@water', count: 1 }, hint: 'Get a cross: Flax and Inkbell growing in beds side by side, with an empty bed next to both' },
      { objective: { kind: 'trade', what: 'harvest:tideflax', count: 1 }, hint: 'Harvest 1 Tideflax, the cross of Flax and Inkbell' },
      {
        objective: {
          kind: 'deliver', npc: 'inkwell-mabry', item: 'good:flax', count: 8,
          lines: [
            'Oh, that is lovely. That is exactly as smug as the real thing. Hold the corner.',
            'One stroke, loop UNDER. She told you that? Ha. PAID IN FULL. PAID IN FULL. That\'s the whole street.',
            'Now keep your voice down. There\'s a man out there counting doors. He\'s got to ninety.',
          ],
        },
        hint: 'Bring 8 Flax to Mabry in the south alley. The blue cut will be in with it',
      },
      {
        objective: { kind: 'duel', area: 'inkwell', foe: {
          id: 'inkwell-forged-receipts-duel',
          court: 'inkwell',
          name: 'Audit',
          foeName: 'Tithe-Auditor Ledgerwick',
          foeElement: 'fortune',
          difficulty: 4,
          gimmick: '',
          at: { x: 1300, y: 1385 },
          look: { body: 0xd8d2c3, accent: 0x13297a, hat: 'tophat', traits: ['book', 'glasses', 'satchel'], eye: 0x5b84ff },
          challenge: [
            'Ninety receipts this tide from a street that has not paid in a year. Somebody is very good at S\'s.',
            'I count coins. I count heads. I count floors. Today, friend, I am counting you.',
          ],
          beaten: ['My ledger does not balance. It has never not balanced. ...I am going to need to sit in the canal for a bit.'],
          coins: 65,
        } },
        hint: 'Keep Tithe-Auditor Ledgerwick out of Mabry\'s alley, on the south street',
      },
    ],
    complete: [
      'The auditor sat in the gutter doing sums on his fingers, and he got a different answer every time. Perfect.',
      'Ninety families keep their floors tonight. And one\'s for you. I don\'t know what for. Something will come up.',
    ],
    reward: { orbs: 6, coins: 70, also: ['good:dye:8', 'marks:10', 'xp:gardening:480'] },
  },

  // ── 4. The Blotted Name: Prince Blot ─────────────────────────────────
  {
    id: 'inkwell-s-blotted-name', area: 'inkwell', name: 'The Blotted Name', giver: 'inkwell-agathe',
    requires: { encounter: 'inkwell-redaction' },
    offer: [
      'You beat Quill. Then you can go up to his tower. The censors keep the blot-orders there, in a ledger.',
      'My Teodor went under with our house. When I asked the registry for his name, there was a square black blot.',
      'If his name is in the ledger, then it was written once. And if it was written once, it can be written again.',
    ],
    accept: ['The tower door has a bar across it. Quill will not stop you now. I do not think he will stop anybody.'],
    stages: [
      {
        objective: { kind: 'visit', area: 'inkwell', at: { x: TOWERS[0].x + 30, y: TOWERS[0].y + 60 }, r: 70, label: 'The censor\'s tower door' },
        hint: 'Search Censor Quill\'s tower for the blot-order ledger',
      },
      {
        objective: {
          kind: 'talk', npc: 'inkwell-slug',
          lines: [
            'That is a blot-order. My setting. I know my own kerning. Spring, the week of the high tides.',
            'Fourth name down: Teodor Lorn. I set my own apprentice\'s name, and printed it, and gave it to the tower.',
            'The boy Ned cried that list off the lines in the square. He cannot read. Nobody ever told him what it was.',
          ],
        },
        hint: 'Show the blot-order to Gideon Slug at the Pressworks',
      },
      {
        objective: {
          kind: 'talk', npc: 'inkwell-ned',
          lines: [
            'That one? I remember that one. I cried it twice because it was short. People sat down in the road.',
            'It was NAMES? I shouted people\'s names and they... I thought it was prices.',
            'I\'m taking them down. Every line in the square. Bellow\'s coming. I don\'t care. Will you care, for me?',
          ],
        },
        hint: 'Ask Ned, the crier\'s boy in Decree Square, about the list',
      },
      {
        objective: { kind: 'duel', area: 'inkwell', foe: {
          id: 'inkwell-decrees-duel',
          court: 'inkwell',
          name: 'Hue and Cry',
          foeName: 'Town Crier Bellow',
          foeElement: 'sound',
          difficulty: 4,
          gimmick: '',
          at: { x: 1200, y: 820 },
          look: { body: 0xf2eee3, accent: 0x0e0e12, hat: 'tricorn', traits: ['scarf', 'lantern'], size: 1.25, eye: 0x13297a },
          challenge: [
            'OI! Those are DECREES. You do not take down decrees, you STAND under them and you LISTEN.',
            'Doesn\'t matter what they say. Never did. It\'s how LOUD they say it. Let me show you LOUD.',
          ],
          beaten: ['...Fine. Take the bell. My throat\'s gone anyway. Thirty years of shouting "pay" at people. Sorry, lad.'],
          coins: 65,
        } },
        hint: 'Face Town Crier Bellow on the south road below the square',
      },
      {
        objective: {
          kind: 'deliver', npc: 'inkwell-agathe', item: 'good:dye', count: 10,
          lines: [
            'Garden ink. Vellum told me. He can blot his own ink as often as he likes, and this he cannot touch.',
            'Three thousand names, she thinks. I have sharpened a great many pens. I only need the one, really.',
            'Go and open the book. I will be behind you. I am slow on the steps, so take your time with him.',
          ],
        },
        hint: 'Bring 10 Ink Dye from the garden to Agathe Lorn',
      },
      { objective: { kind: 'prince', prince: 'blot' }, hint: 'Defeat Prince Blot and open the registry' },
      {
        objective: { kind: 'duel', area: 'inkwell', foe: {
          id: 'inkwell-blotted-name-duel',
          court: 'inkwell',
          name: 'Struck From the Record',
          foeName: 'Registrar Nil',
          foeElement: 'memory',
          difficulty: 4,
          gimmick: 'inkwell-redaction',
          at: { x: 980, y: 545 },
          look: { body: 0xb9b2a1, accent: 0x0e0e12, hat: 'veil', traits: ['book', 'lantern'], eye: 0xf2eee3 },
          challenge: [
            'The Prince is down, and the registry is open. I am its keeper still. I keep it closed.',
            'A blotted name is not lost. It is forgotten, carefully, by me. Three thousand so far. I can forget one more.',
          ],
          beaten: ['Teodor Lorn. ...I remember him. I remember all of them. That was always the worst part of the job.'],
          coins: 65,
        } },
        hint: 'Get past Registrar Nil on the manor steps and into the registry',
      },
    ],
    complete: [
      'Read it to me. No, let me. "Teodor Lorn. Apprentice compositor. Aged nineteen." There. It\'s blue. It suits him.',
      'Sleeping, they say, in the Undertow. He will wake up and find himself written down.',
      'Take his box of things. He would share. He was very annoying about it.',
    ],
    reward: { orbs: 9, coins: 100, crate: 'treasure-rare', also: ['stone:xp:1', 'marks:15'] },
  },
];
