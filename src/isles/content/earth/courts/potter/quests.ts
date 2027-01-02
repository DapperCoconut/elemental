import type { EncounterDef, QuestDef } from '../../../../IslesTypes';
import { SHARD_RUCK } from './area';

/**
 * The Potter's Court's four side quests, and what they teach of the pot garden: every plant in it stands in a pot, so every plant in it can
 * be lifted out and set down next to the one you want it beside.
 *
 * Soup nobody is allowed to grow, a soldier with a crack in it, a song that wanted somewhere to live, and the Prince's own first pot. Each is
 * somebody making something whole again.
 */

const DUNT: EncounterDef = {
  id: 'potter-q-ringing-duel',
  court: 'potter',
  name: 'A Fraud on the Tithe',
  foeName: 'Rank-Warden Ferric Dunt',
  foeElement: 'metal',
  difficulty: 3,
  hpMult: 0.95,
  gimmick: 'potter-army',
  at: { x: 1660, y: 1050 },
  look: { body: 0xb8a898, accent: 0x3c3a3c, hat: 'helmet', traits: ['tool', 'beard'], size: 1.25, eye: 0xd0d0d8 },
  challenge: [
    'A soldier is fired whole or it is short. Whole. Grog in a crack is a lie told in clay.',
    'I have tapped four thousand soldiers. I know a mend by the ring. It rings too sweetly.',
    'Stand aside, stranger, or stand in the ranks. They\'ll have you either way.',
  ],
  beaten: ['…It rang. I tapped it eleven times and it rang every time. Write it down, then. Write it down.'],
  coins: 80,
};
const TEEM: EncounterDef = {
  id: 'potter-q-loach-duel',
  court: 'potter',
  name: 'Soup Is Slip',
  foeName: 'Slip-Reeve Marlow Teem',
  foeElement: 'water',
  difficulty: 3,
  hpMult: 0.9,
  gimmick: '',
  at: { x: 560, y: 1080 },
  look: { body: 0xc4a888, accent: 0x5e3e2a, hat: 'souwester', traits: ['satchel', 'book'], size: 1.1, eye: 0xdcb48e },
  challenge: [
    'Every drop of slip in this court runs from the Prince\'s pits. What drinks the Prince\'s slip is slip.',
    'Three gourds unaccounted. That\'s three gourds owed. Owed gourds go on a household\'s tally.',
    'Shall I put them on the boys\'? Or on yours?',
  ],
  beaten: ['…Gourds are not strictly slip. I may have been wrong about gourds. Is there any left?'],
  coins: 80,
};
const MUTE: EncounterDef = {
  id: 'potter-q-songs-duel',
  court: 'potter',
  name: 'Hush',
  foeName: 'Hushwarden Ossory Mute',
  foeElement: 'silence',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1940, y: 420 },
  look: { body: 0xc8c0b4, accent: 0x463834, hat: 'hood', traits: ['satchel', 'mask'], size: 1.15, eye: 0xb8b0a8 },
  challenge: [
    'Pretty lines. Lines in rows. Rows that scan. I know a verse when I see one, scratched or sung.',
    'By order of the Regent, what is sung is buried, and what is buried is not sung.',
    'Give me the jars. I have a sack, and the Sepulchre is very deep.',
  ],
  beaten: ['…Hm-hm. Hm-hm-hm. …I didn\'t hum that. You didn\'t hear me hum that.'],
  coins: 80,
};

export const POTTER_QUESTS: QuestDef[] = [
  // ── 1. The pot garden for the first time ─────────────────────────────
  {
    id: 'potter-s-stew',
    area: 'potter',
    name: 'Soup for the Placers',
    giver: 'potter-elwin',
    offer: [
      'The placer boys on Kiln Row go twelve hours in the kilns on firing days. Twelve hours. Saggars on their heads.',
      'They get bread and water, and the water\'s warm. I could do them soup. Kettle Gourds. They cook themselves.',
      'But the Slip-Reeve writes down every bed I\'ve got, every morning.',
      'Anything in a bed is the Prince\'s. It\'s very thorough.',
      'So I grow in pots, and before he comes round I move them.',
      'He\'s been counting this garden for a year. He\'s had four numbers.',
    ],
    accept: ['Ask young Jory how many he wants it for. He\'s on Kiln Row. He\'s the one under the saggar.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'potter-jory',
          lines: [
            'SOUP? For how many? For all of us!',
            'That\'s me, and Big Tam, and the other Tam, and the one we don\'t know his name.',
            'We haven\'t got bowls. They counted the bowls.',
            'But a Kettle Gourd\'s a bowl, isn\'t it? You eat the inside and then it\'s a bowl!',
            'They\'re ready when they whistle. Three\'d do it.',
            'Three big ones. Big Tam says four, but Big Tam always says four.',
          ],
        },
        hint: 'Ask Jory Placer on Kiln Row how many he needs to feed',
      },
      { objective: { kind: 'trade', what: 'harvest:kettlegourd', count: 3 }, hint: 'Grow and pick 3 Kettle Gourds in the pot garden. They take 12 minutes, and the seed stall sells them' },
      { objective: { kind: 'trade', what: 'fed', count: 2 }, hint: 'Gourds leave feed behind. Plant anything you like, and dig feed into it twice while it grows' },
      {
        objective: {
          kind: 'deliver', npc: 'potter-jory', item: 'good:leaf3', count: 3,
          lines: [
            'It\'s GREEN. Is it meant to be green? It\'s fizzing. My tongue\'s gone funny. It\'s brilliant.',
            'Big Tam\'s crying. He says it\'s the steam. He said that when his dog had puppies, too.',
            'Uh-oh. Slip-Reeve. He\'s on the pond road, and he\'s got his tally stick, and he\'s SNIFFING.',
          ],
        },
        hint: 'Take 3 Stormleaf to Jory, to put the strength in it',
      },
      { objective: { kind: 'duel', area: 'potter', foe: TEEM }, hint: 'See off Slip-Reeve Marlow Teem on the pond road' },
    ],
    complete: [
      'Fed the lot of them, Jory says. Black faces and full bellies. That\'s a good day on Kiln Row.',
      'And the Reeve\'s written the whole garden down as "one pot, large".',
      'I can live with that. So can he, if he keeps out of it.',
      'Here. This came up out of the slip when I dug the beds, and nobody\'s ever counted it.',
    ],
    reward: { orbs: 7, coins: 70, crate: 'treasure-common', also: ['seed:stormsage:2', 'keep:feed:4', 'xp:gardening:300'] },
  },

  // ── 2. A slower plant, and a donkey ──────────────────────────────────
  {
    id: 'potter-s-rings',
    area: 'potter',
    name: 'Rings True',
    giver: 'potter-nan',
    offer: [
      'Davey\'s soldier dunted. Three days to muster, and there\'s a hairline up its chest that\'ll ring false.',
      'You can pack a crack. Everybody knows that.',
      'But whatever you pack it with was fired in a kiln, and it shrinks, and they hear it.',
      'What you want is clay that never saw a kiln and never shrank.',
      'I don\'t think there is any. But Elwin Slipper grows pots.',
      'I mean it, love. He GROWS them. Would you go and ask him? He can\'t hear me. He\'s got a hat.',
    ],
    accept: ['Down the pond road, in the garden. If he tells you it\'s impossible, ask him again. He likes to be asked twice.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'potter-elwin',
          lines: [
            'Clay that never saw a kiln. That\'s a Clay Pitcher, that is.',
            'The plant makes its own jugs. I don\'t know how. I\'ve never liked to ask.',
            'Five hours, near enough. You don\'t stand there, mind.',
            'It does it whether you\'re looking or not. Dig feed in, if you\'re in a hurry.',
            'If it\'s in your way, lift it. Everything here lifts, pot and all.',
            'Set it down in another bed and it never notices.',
          ],
        },
        hint: 'Ask Elwin Slipper in the pot garden for clay that never saw a kiln',
      },
      { objective: { kind: 'trade', what: 'harvest:claypitcher', count: 1 }, hint: 'Grow and pick a Clay Pitcher. 5 hours, less with feed, and it grows while you are away' },
      {
        objective: {
          kind: 'talk', npc: 'potter-tobiah',
          lines: [
            'Pitcher clay. Well, I\'ll be wedged. That\'ll want milling. And I\'ve a mill. What I haven\'t got is a donkey.',
            'They took Biscuit. Requisitioned.',
            'She\'s on Thrower Wenna\'s great wheel, in the Square, walking round and round for soldiers.',
            'Wenna doesn\'t talk. Wenna throws. If you go and ask for my donkey, ask from behind something.',
          ],
        },
        hint: 'Ask Tobiah Pugg, by the clay pits, to mill the pitcher clay',
      },
      { objective: { kind: 'defeat', encounter: 'potter-wheel' }, hint: 'Have it out with Thrower Wenna (Potter\'s Wheel) on Wheel Square' },
      {
        objective: {
          kind: 'deliver', npc: 'potter-tobiah', item: 'good:leaf3', count: 4,
          lines: [
            'BISCUIT. Oh, look at you. Oh, she\'s thin. She isn\'t thin. She\'s exactly the same. I\'m just glad, that\'s all.',
            'She won\'t walk for hay any more. She\'s been in the Square.',
            'She\'s got used to better. Is that stormleaf? Watch her ears.',
            'There she goes! Eleven years, and I\'ve never seen her trot.',
            'That\'s your clay. That\'s the smoothest clay I ever saw.',
          ],
        },
        hint: 'Bring Tobiah 4 Stormleaf. Biscuit has come home with opinions about hay',
      },
      {
        objective: {
          kind: 'talk', npc: 'potter-tallis',
          lines: [
            'The Fettle soldier. With a mend in it. I ought to say I can\'t see a mend.',
            'I honestly can\'t see a mend. Hold still, soldier.',
            'It rings. It RINGS. And there\'s a bit of a leaf noise at the end.',
            'Third rank, file three: true. I\'m writing that in ink.',
            'Oh. Oh, no. The Rank-Warden\'s coming down the aisle. He heard it. He\'s got the iron hammer.',
          ],
        },
        hint: 'Have Tallis Marl at the Muster House tap Davey\'s mended soldier',
      },
      { objective: { kind: 'duel', area: 'potter', foe: DUNT }, hint: 'Stop Rank-Warden Ferric Dunt before he breaks Davey\'s soldier' },
    ],
    complete: [
      'Rang true. Tallis wrote it in INK. Davey\'s soldier is standing in the ranks, mended, and Davey\'s home.',
      'It\'s put out a shoot, mind. By the left boot.',
      'Nobody\'s said anything. We\'re all just walking past it very quietly.',
      'I\'ve nothing but this. It was for next season\'s clay. There\'ll be clay. Take it.',
    ],
    reward: { orbs: 8, coins: 120, also: ['seed:claypitcher:2', 'seed:ironoak:1', 'stone:yield:1', 'marks:10'] },
  },

  // ── 3. Crosses, and a giant ──────────────────────────────────────────
  {
    id: 'potter-s-songs',
    area: 'potter',
    name: 'Songs Under the Glaze',
    giver: 'potter-granny',
    skill: { id: 'gardening', at: 52 },
    offer: [
      'The Regent buried the songs, dear. Took the books, took the singers.',
      'So I scratch them round jars, under the glaze.',
      'But now the Hushwarden\'s learnt to read a jar. He\'s had eleven off the racks.',
      'He holds them up to the light and moves his lips.',
      'Nobody searches a flowerbed. If a plant would grow the jar, with the song already in it, and drop seeds…',
      'He could smash one a day for the rest of his life. He\'d be gardening, dear. That\'s all he\'d be doing.',
    ],
    accept: ['Ask Wren at the glaze house what would grow it. She reads seed packets for fun. She\'s a lonely girl.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'potter-wren',
          lines: [
            'A jar that hums by itself? A Storm Pitcher. There\'s weather in it.',
            'Nobody sells it, because nobody\'s ever sold one and stayed dry.',
            'You cross it. A Stormsage one side, a Clay Pitcher the other, and an empty bed in between. Then you wait.',
            'It\'s a nuisance anywhere else. But you can just LIFT them here.',
            'If they\'re in the wrong beds, pick them up and put them in the right ones.',
          ],
        },
        hint: 'Ask Wren Saltglaze at the glaze house what sort of plant grows a jar that hums',
      },
      { objective: { kind: 'trade', what: 'harvest:stormpitcher', count: 1 }, hint: 'Set a Stormsage and a Clay Pitcher with an empty bed between them, and pick the Storm Pitcher that comes up' },
      { objective: { kind: 'trade', what: 'giant@earth', count: 1 }, hint: 'The Quarry Song has forty verses. Grow a giant to fit it: one plant in two beds side by side' },
      {
        objective: {
          kind: 'deliver', npc: 'potter-wren', item: 'good:leaf3', count: 8,
          lines: [
            'For the glaze. You burn it down and the ash comes out celadon.',
            'HIS green. I\'m putting a buried song in the Prince\'s own colour.',
            'Granny\'s scratched the giant all the way round. She had to walk.',
            'Listen, put your ear on it. It\'s humming the second verse!',
            'It\'s rather loud. Is it meant to be so loud? Oh dear.',
            'The Hushwarden is coming up the terrace lane, and he\'s running.',
          ],
        },
        hint: 'Bring Wren Saltglaze 8 Stormleaf to burn for the glaze',
      },
      { objective: { kind: 'duel', area: 'potter', foe: MUTE }, hint: 'Stop Hushwarden Ossory Mute on the terrace lane' },
    ],
    complete: [
      'There are four coming up by the saggar wall already, dear. One of them\'s doing the harmony.',
      'And he\'s been back, you know. The Hushwarden.',
      'With a watering can. He said it looked dry. I said nothing at all.',
      'Take this. And hum something on your way out. Something you\'re not supposed to know.',
    ],
    reward: { orbs: 10, coins: 110, crate: 'item-rare', also: ['seed:stormpitcher:1', 'good:giantsap:2', 'stone:luck:2', 'marks:16'] },
  },

  // ── 4. The Prince who can't abide a crack ────────────────────────────
  {
    id: 'potter-s-glost',
    area: 'potter',
    name: 'The Glost Firing',
    giver: 'potter-sherd',
    requires: { courtReady: 'potter' },
    offer: [
      'All five of them. His Highness heard every one from the Glost House. He has ordered the great kiln lit.',
      'Before you go in, you should know who he is. Granny Sgraffito knew him as a boy. Ask her.',
      'And go and stand at the Ruck. Everyone in this court has stood at the Ruck once.',
    ],
    accept: ['Granny, then the Ruck. Then the Glost House door. Mind the step. It is mended.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'potter-granny',
          lines: [
            'Glaze? He threw his first pot at six. A bowl. Lopsided, thick as a boot, and he was so proud of it.',
            'His father tapped it. It rang false. Of course it did, it was a child\'s bowl. He threw it on the Ruck.',
            'The boy climbed the Ruck that night and dug out every piece. He mended it in gold. He still has it.',
          ],
        },
        hint: 'Ask Granny Sgraffito about the Prince as a boy',
      },
      {
        objective: { kind: 'visit', area: 'potter', at: { x: SHARD_RUCK.x - 80, y: SHARD_RUCK.y + 70 }, r: 80, label: 'The Shard Ruck' },
        hint: 'Stand at the foot of the Shard Ruck',
      },
      { objective: { kind: 'trade', what: 'harvest:kettlegourd', count: 1 }, hint: 'Grow one Kettle Gourd in the pot garden: a bowl nobody made, and nobody can tap' },
      {
        objective: {
          kind: 'deliver', npc: 'potter-wren', item: 'good:leaf3', count: 2,
          lines: [
            'You\'ve brought me a gourd. It\'s terribly lopsided. Oh. OH. I see. Give me the leaf, it makes the gold stick.',
            'There. One gold line, round the wobbliest bit. I didn\'t hide it. I made it the best bit.',
            'He\'ll tap it. He can\'t help himself. And it\'ll go "thup". I\'d give a week\'s cobalt to see his face.',
          ],
        },
        hint: 'Take it to Wren Saltglaze for gilding, with 2 Stormleaf to hold the gold',
      },
      { objective: { kind: 'prince', prince: 'glaze' }, hint: 'Face Prince Glaze at the Glost House' },
    ],
    complete: [
      'He tapped it. It went "thup". He tapped it again. Then he filled it with soup. I have never seen him eat soup.',
      'He has let the great kiln go out.',
      'He is in the forecourt, with the gold, and a soldier off the Ruck. He says he will mend them all.',
      'He asked me to give you this. I have never been asked to give anything away.',
      'Here. Is that right? Do I let go of it now?',
    ],
    reward: { orbs: 9, coins: 160, also: ['good:leaf3:8', 'seed:glowgourd:1', 'marks:12'] },
  },
];
