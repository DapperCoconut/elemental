import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * The Brass Court's four side quests, all of them down the Buried Organ, where the ore runs in pipes.
 *
 * In order they teach a vein: follow one to its Heart (Nell), get there by hand and before the Eaters do (Bertha and Tam), take a whole
 * floor of them with Vein Charges and find where two cross (Tilly), and last, go deep enough to hear the Great Organ through the rock
 * (Crook). Each is somebody keeping a note of their own.
 */

const SHARPE: EncounterDef = {
  id: 'brass-q-wrong-reed-duel',
  court: 'brass',
  name: 'Sharp, Not Flat',
  foeName: 'Tuner Vernier Sharpe',
  foeElement: 'metal',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: 'brass-tuning-forks',
  at: { x: 1250, y: 1560 },
  look: { body: 0xd0d4dc, accent: 0x8a92a0, hat: 'tophat', traits: ['glasses', 'book'], size: 1.1, eye: 0xc8e8ff },
  challenge: [
    'Brass with no number on it, out of the ground, in a stranger\'s pocket. For a child marked down as faltering.',
    'A Part is not altered to fit a voice. A voice is altered to fit the Part. Or it is taken.',
    'Hand me the reed. And then hold still while I find out what note you are.',
  ],
  beaten: ['...She sang the E. It matched. I heard it match. I shall... cross her name out. In pencil.'],
  coins: 105,
};
const PUFFINGTON: EncounterDef = {
  id: 'brass-q-wind-for-wheezy-duel',
  court: 'brass',
  name: 'Aiding a Falter',
  foeName: 'Lung-Warden Gale Puffington',
  foeElement: 'pressure',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: 'brass-sousaphone',
  at: { x: 2300, y: 1250 },
  look: { body: 0xd8c4b0, accent: 0x5aa894, hat: 'bandmaster', traits: ['satchel', 'glasses'], size: 1.15, eye: 0xb8f0e0 },
  challenge: [
    'A bandsman\'s breath is the Maestro\'s breath, lent to him for the Score. If it runs short, it is returned.',
    'Hiding a spare lung in a tuba so he lasts another Hour is aiding a falter. There is a fine for that.',
    'The fine is wind. Let\'s see how much of yours there is.',
  ],
  beaten: ['...He has wind enough for Vespers, I suppose. I shall measure him again. Next year. Perhaps.'],
  coins: 105,
};
const DAMPER: EncounterDef = {
  id: 'brass-q-own-tune-duel',
  court: 'brass',
  name: 'Noise Is Fined',
  foeName: 'Hush-Warden Felton Damper',
  foeElement: 'silence',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1000, y: 1080 },
  look: { body: 0xe0d8d0, accent: 0xc4cede, hat: 'earmuffs', traits: ['lantern', 'scarf'], size: 1.1, eye: 0xd8e4ff },
  challenge: [
    '(very quietly) Five bars of metal with notes in them that are not the Score. That is noise, waiting to happen.',
    'I tore this tune up once. Into four. It is very rude of it to come back as something I cannot tear.',
    'Shh. Shh. I will be quick, and you will be quiet.',
  ],
  beaten: ['(barely a breath) ...Warming up. A cornet warming up. That\'s... not noise. Strictly.'],
  coins: 105,
};

export const BRASS_QUESTS: QuestDef[] = [
  // ── 1. One pipe, followed to its Heart ───────────────────────────────
  {
    id: 'brass-s-reed', area: 'brass', name: 'A Reed Stamped Wrong', giver: 'brass-nell',
    offer: [
      '(whispering) My reed says F, but my voice came in an E. A little low. It always comes out E.',
      'Tuner Sharpe wrote my name down at Matins. If he hears it again, they\'ll take my voice for the Organ.',
      'If my reed said E I\'d be in tune. I\'d be RIGHT. Mister Ingot at the foundry stamps the reeds.',
      'Would you ask him? Please? Quietly.',
    ],
    accept: ['Thank you! He\'s by the foundry, by the big lathe. He\'s grumpy but he\'s kind.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'brass-ingot', lines: [
            'Pennywhistle? F. I remember. A tiny thing, she was. Voice came in low, did it? It happens.',
            'Restamp it? Every blank in here is counted. But there\'s an organ under this hill that nobody counted.',
            'Older than the big one. The ore in it runs in pipes. Break one piece and the next one glints. That\'s a vein.',
            'Never mind what else shines. Stay with the one pipe, glint to glint, and at the end of it is the Heart.',
            'The Heart\'s what it was tuned to. Bring me plain brass, and then go and hit an E for me.',
          ],
        },
        hint: 'Ask Gaffer Ingot at the Horn-Foundry about Nell\'s reed',
      },
      { objective: { kind: 'trade', what: 'mined:brasslode@sound', count: 14 }, hint: 'Dig 14 Brasslode in the Buried Organ, by the Fanfare Gate' },
      { objective: { kind: 'trade', what: 'vein@sound', count: 1 }, hint: 'Follow one vein in the Buried Organ, glint to glint, and break the Heart at its end' },
      {
        objective: {
          kind: 'deliver', npc: 'brass-ingot', item: 'good:brasslode', count: 8, lines: [
            'And you got to the end of a pipe? What did it say? ...Mmmmm. That\'s an E, all right. Hold that in your head.',
            '(tap, tap) There. One reed, no number. Cut to your E and not to the Tuners\' F. It took me four minutes.',
            'Forty years I\'ve been stamping them the other way about.',
            'Mind how you go back. Sharpe\'s on the Parade with that fork of his, and you\'re humming.',
          ],
        },
        hint: 'Bring Gaffer Ingot 8 Brasslode for the new reed',
      },
      { objective: { kind: 'duel', area: 'brass', foe: SHARPE }, hint: 'Face Tuner Vernier Sharpe on the Parade before he takes the reed' },
    ],
    complete: [
      'E! It says E! Mister Ingot stamped it and pinned it on and I sang it and it MATCHED.',
      'He says the brass came out of a pipe that\'s been playing an E down there since before there were people.',
      'So it isn\'t a wrong note. It\'s just an old one. Here, it\'s my pocket money. Mum says refusing it is rude.',
    ],
    reward: { orbs: 11, coins: 70, also: ['keep:keg:6', 'good:sunsteel:3', 'xp:mining:500'] },
  },

  // ── 2. Hearts by hand, and what else is after them ───────────────────
  {
    id: 'brass-s-back-row', area: 'brass', name: 'The Back Row', giver: 'brass-bunce',
    offer: [
      'I feed the whole band, love, so I know who\'s on the Drum-Major\'s list. It\'s the oldest and the youngest.',
      'Wheezy Bellows ran short of breath at Compline. Fifty-one years on the tuba. The Lung-Warden marked him.',
      'And little Tam rushed half a beat at Vespers. Strut slit his drum with that mace. He\'s NINE.',
      'They both stand in the back row. If nobody mends them by the next Hour there won\'t be a back row.',
    ],
    accept: ['Tam first. He\'s by the drill square, tapping his knees. Take him a bun. Don\'t tell him it\'s from me.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'brass-tam', lines: [
            'It needs a new skin. Calf won\'t do, calf splits. Ingot says there\'s only one hide that never does.',
            'Ore Eaters! They come up the veins with their noses, after the Hearts. They eat and eat and they don\'t pop.',
            'You have to get to the Heart before it does. Or let it have a few and THEN hit it. You get it all back.',
            'I\'m not allowed down. I\'m only allowed to know about it.',
          ],
        },
        hint: 'Ask Tam Rattle by the drill square what his drum needs',
      },
      { objective: { kind: 'trade', what: 'eater@sound', count: 1 }, hint: 'Beat an Ore Eater in the Buried Organ. They follow the veins (drop ore with B to call one)' },
      {
        objective: {
          kind: 'deliver', npc: 'brass-tam', item: 'good:eaterhide', count: 1, lines: [
            '(He pulls it over the hoop with his teeth.) Listen. LISTEN. Bom. It\'s got a whole stomach of bom in it.',
            'I did a roll and it came out early, but it came out early REALLY LOUD.',
          ],
        },
        hint: 'Bring Tam Rattle an Eater Hide',
      },
      { objective: { kind: 'trade', what: 'vein@sound', count: 2 }, hint: 'Play 2 more pipes to their Hearts. Break the Heart by hand: a keg ruins half of it' },
      {
        objective: {
          kind: 'deliver', npc: 'brass-wheezy', item: 'good:veinheart', count: 1, lines: [
            '(wheeze) That\'s out of a low pipe. Feel it? In, and out. The old miners called them second winds.',
            'Down the bell of the tuba with it. Now when I run short, she doesn\'t. She\'ll hold the note till I catch up.',
            '(A long, long B flat.) ...Oh. I\'d forgotten it had an end that far away.',
            'Uh-oh. The Lung-Warden\'s on the lawn. He heard that. Everybody heard that.',
          ],
        },
        hint: 'Bring Wheezy Bellows at the east bandstand a Vein Heart',
      },
      { objective: { kind: 'duel', area: 'brass', foe: PUFFINGTON }, hint: 'See off Lung-Warden Gale Puffington on the east lawn' },
      { objective: { kind: 'defeat', encounter: 'brass-marching-band' }, hint: 'Break step in front of Drum-Major Strut (Marching Band) on the drill square' },
    ],
    complete: [
      'Vespers! Did you hear it? One B flat as long as the street, and half a beat in front of it, bom.',
      'Strut had his mace up. He looked at the back row. He said "as you were". I nearly dropped a tray.',
      'They want to do it again. Here. Heal Potions, for your own wind, and Wheezy\'s sent down the tip box.',
    ],
    reward: { orbs: 14, coins: 90, potions: ['heal:b', 'heal:b'], also: ['good:smallheart:3', 'good:eatertooth:1', 'marks:8'] },
  },

  // ── 3. A whole floor of them, and the place two cross ────────────────
  {
    id: 'brass-s-own-tune', area: 'brass', name: 'His Own Tune', giver: 'brass-tilly', skill: { id: 'mining', at: 88 },
    offer: [
      '(She signs, slowly: her husband Ned played a cornet. One Vespers he played a tune of his own.)',
      '(She signs: the Tuners took his voice for it. She sang out when they did. They took hers too.)',
      '(She signs: she wrote it down from memory. The Hush tore it up. She wrote it again. They tore it again.)',
      '(She signs: paper tears. She points at the hill, then hits one fist on the other, and raises her eyebrows.)',
    ],
    accept: ['(She signs: ask Hazel, his pupil, at the Great Bandstand. Hazel knows how many notes. She touches her heart.)'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'brass-hazel', lines: [
            'Ned\'s tune? It\'s five notes, and then the same five notes as if he\'d thought better of it. I\'d know it anywhere.',
            'In metal. Chime bars! You can\'t tear a chime bar. Brass won\'t do, though. Brass only ever says one thing.',
            'Where two pipes cross down there, the ores have run together. It sings two notes and you can\'t hear the join.',
            'You\'ll want Vein Charges. One keg runs up the whole pipe and stops short of the Heart, like a good cornet.',
          ],
        },
        hint: 'Ask Hazel Flugel at the Great Bandstand about Ned\'s tune',
      },
      { objective: { kind: 'trade', what: 'blast3@sound', count: 3 }, hint: 'Open 3 pipes with Vein Charges in the Buried Organ (V changes the keg, G throws it). Kegs are made at a workbench' },
      { objective: { kind: 'trade', what: 'mined:crossore', count: 2 }, hint: 'Dig 2 Crossed Ore. It lies where two veins cross' },
      { objective: { kind: 'trade', what: 'vein@sound', count: 4 }, hint: 'Play 4 more pipes to their Hearts. Clear every one on a floor and a Heart chamber opens' },
      {
        objective: {
          kind: 'deliver', npc: 'brass-ingot', item: 'good:crossore', count: 2, lines: [
            'Crossed Ore. Two metals that met in the dark. I can\'t part them. I\'ve a furnace that parts anything.',
            'Five bars. Number three came out cracked and I kept it. Ned always cracked on number three. Everybody knew.',
            'Hazel\'s waiting at the stand with the beaters in felt. And so\'s somebody in earmuffs. I\'d walk fast.',
          ],
        },
        hint: 'Bring Gaffer Ingot 2 Crossed Ore, to cast Ned\'s five notes',
      },
      { objective: { kind: 'duel', area: 'brass', foe: DAMPER }, hint: 'Silence Hush-Warden Felton Damper before he takes the chime bars' },
    ],
    complete: [
      '(Hazel played it at dusk, soft as a cornet warming up. All five, and then all five again, as if she thought better of it.)',
      '(At the third note Tilly laughed out loud, or would have. She signs: he ALWAYS cracked that one.)',
      '(She signs: two metals, and no join. She holds up her ring finger. Then she pushes Ned\'s old crate at you.)',
    ],
    reward: { orbs: 17, coins: 105, crate: 'treasure-epic', also: ['good:crossore:1', 'good:veinheart:2', 'keep:keg:6', 'xp:mining:1600'] },
  },

  // ── 4. The Prince ────────────────────────────────────────────────────
  {
    id: 'brass-s-bandhall', area: 'brass', name: 'The Bandhall Doors', giver: 'brass-crook', requires: { courtReady: 'brass' },
    offer: [
      'All five of them. His Highness heard every one of those fights from the Bandhall. He played louder.',
      'He practises every hour there isn\'t an Hour. I used to think it was pride. Ask Wheezy Bellows, who taught him.',
      'And then go and find the one place on this terrace that trumpet does not reach. I should like to know what it\'s for.',
    ],
    accept: ['Wheezy. Then down. Then the Bandhall doors. I\'ll have them open.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'brass-wheezy', lines: [
            'Toby Blare. Second cornet, aged ten. Fine little player. His mam sang at Vespers in her own key.',
            'She just liked it better. The Tuners took her voice that night. Up the hill, into the Organ.',
            'Next Hour, he played so loud you couldn\'t hear the Organ at all. He\'s played that loud ever since.',
            'But pipes talk to pipes. Get down past the sixth floor of the old one, and it hums along with the big one.',
            'The miners used to hear their own in it. He\'s never been down. He has never once let himself listen.',
          ],
        },
        hint: 'Ask Wheezy Bellows about the Prince as a boy',
      },
      { objective: { kind: 'trade', what: 'guard:brass:6', count: 1 }, hint: 'Go down the Buried Organ and quiet Diapason on the 6th floor, where the Great Organ can be heard' },
      {
        objective: {
          kind: 'deliver', npc: 'brass-crook', item: 'good:veinheart', count: 1, lines: [
            'It\'s still humming. One voice in all that, and a good way off. In... is that her own key?',
            'Thirty years I have stood outside that door with cotton in my ears. I thought he was keeping us awake.',
            'He was keeping her out. Put it in my hand. I shall set it on the step, and then you go in, and get him to stop.',
          ],
        },
        hint: 'Bring Mistress Crook a Vein Heart from the Buried Organ, still humming',
      },
      { objective: { kind: 'prince', prince: 'fanfare' }, hint: 'Face Prince Fanfare at the Bandhall' },
    ],
    complete: [
      'He\'s on the Bandhall step with the trumpet across his knees, and that Heart held up to his ear.',
      'He said: "Which one is she?" I told him I thought the high one, a bit to the left. He\'s still listening.',
      'The steward\'s purse. And his spare mute. Silver, never used. He says somebody ought to find out what it does.',
    ],
    reward: { orbs: 16, coins: 120, crate: 'treasure-rare', also: ['stone:yield:2', 'good:sunsteel:8', 'marks:12', 'xp:mining:900'] },
  },
];
