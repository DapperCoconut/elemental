import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * The Masquerade Court's four side quests, which all start from the Masquerade Stairs, where crews are signed on.
 *
 * The sea is where this court puts what it does not want looked at: masks nobody painted a Part on (Pippo), every mirror the Prince
 * once pulled a face in (Bepi, and then Ventaglio), and the one place on the isle where the Organ can be heard over the fireworks
 * (Scintilla). Each is somebody wanting to be seen, or heard, as themselves.
 */

const BIACCA: EncounterDef = {
  id: 'masque-q-blank-face-duel',
  court: 'masque',
  name: 'The Part-Painter',
  foeName: 'Part-Painter Biacca',
  foeElement: 'chalk',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 600, y: 1062 },
  look: { body: 0xe8dcc8, accent: 0xcfa046, hat: 'veil', traits: ['tool', 'apron', 'glasses'], size: 1.05, eye: 0xcfa046 },
  challenge: [
    'A mask with a bare brow is a face. A face in this court is noise. I paint the noise out.',
    'I have been saving that boy a low G since he was in his cradle. I have the brass ready. It\'s a lovely brass.',
    'Hold still. This won\'t hurt. It never hurts. It just never comes off.',
  ],
  beaten: ['…My brush. You\'ve broken my brush. I shall have to send up the hill for a new one. It takes weeks.'],
  coins: 125,
};
const SBIRRO: EncounterDef = {
  id: 'masque-q-corner-mirrors-duel',
  court: 'masque',
  name: 'Signalling Is Noise',
  foeName: 'Canal Warden Sbirro',
  foeElement: 'justice',
  difficulty: 5,
  hpMult: 1,
  gimmick: 'masque-hall-of-mirrors',
  at: { x: 1380, y: 1215 },
  look: { body: 0xb8c4b0, accent: 0x1f4a4c, hat: 'tricorn', traits: ['mask', 'cane'], size: 1.15, eye: 0x3f7f78 },
  challenge: [
    'A mirror on a corner shows one boat to another. That is a message. Messages are noise.',
    'I fine the crash. Both boats. It is the cleanest little fine in the court. You\'ve ruined it.',
    'You like mirrors? Let\'s see how you like them pointed at you.',
  ],
  beaten: ['…Fine. FINE. A mirror is not a message. I shall write that down. I shall hate writing it down.'],
  coins: 125,
};
const RAZZO: EncounterDef = {
  id: 'masque-q-quiet-compline-duel',
  court: 'masque',
  name: 'The Show Goes Up',
  foeName: 'Barge-Master Razzo',
  foeElement: 'fire',
  difficulty: 5,
  hpMult: 1,
  gimmick: 'masque-fireworks-barge',
  at: { x: 1750, y: 420 },
  look: { body: 0xc8906e, accent: 0xff5a4a, hat: 'souwester', traits: ['beard', 'lantern', 'bandage'], size: 1.25, eye: 0xffb04a },
  challenge: [
    'No powder boat tonight. Remo\'s sat on the slip, crying on an oar. Was that you? That was you.',
    'No matter. I keep one barrel back. The show goes up at Compline, every Compline, by order.',
    'Nobody in this court is going to listen tonight. Stand there, then. You\'ll see a face in every shell.',
  ],
  beaten: ['…Lantern\'s out. Fuse is wet. Show\'s off. Tell the Prince the weather did it. He\'ll believe weather.'],
  coins: 125,
};

export const MASQUE_QUESTS: QuestDef[] = [
  // ── 1. The first trip out from the Stairs ────────────────────────────
  {
    id: 'masque-s-blank-brow', area: 'masque', name: 'A Blank Brow', giver: 'masque-pippo',
    offer: [
      'Sunday I\'m seven. The Part-Painter comes with her little brush and paints low G on my mask. Forever.',
      'But Ottavia says there WERE masks with nothing on the brow. A whole crate. From when she was little.',
      'They put it on a boat and it never came back. It\'s in the sea! I\'m not allowed in the sea. I\'m six.',
      'I\'m not allowed in the calli either. I\'m not allowed in most things.',
    ],
    accept: ['There\'s a man on the quay who knows about boats! He\'s got two masks on. He says one\'s for work.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'masque-ciurma', lines: [
            'A crate of blanks. Twenty-two years back. The Tuners had it rowed out past the bell roads and lost it. On purpose.',
            'You don\'t find a thing like that by looking. You find the current it went on, and you let it take you.',
            'And take hands with you. This is where crews sign on, and here they\'re half what they ask anywhere else.',
            'A Winchman, to begin with. He winds while you steer. You\'d be amazed how many captains try to do both.',
          ],
        },
        hint: 'Ask Tonio Ciurma on the Masquerade Stairs about the lost crate. He signs crews for half price',
      },
      { objective: { kind: 'trade', what: 'current@sound', count: 2 }, hint: 'Cast off from the Masquerade Stairs and ride 2 currents off Choirholm, ring to ring' },
      { objective: { kind: 'trade', what: 'wreck@sound', count: 1 }, hint: 'Strip a wreck off Choirholm. A Winchman mans the winch while you steer' },
      {
        objective: {
          kind: 'talk', npc: 'masque-ottavia', lines: [
            '(She gets the lid off with a palette knife. Straw. Then a face, and nothing on it. Then another.)',
            'These are Papa\'s. That\'s his thumb, in the plaster, look, by the ear. Twelve of them. Not one note.',
            'The smallest will do for Pippo. Oh. Oh, no. That\'s Biacca at the end of the fondamenta. She smells bare plaster.',
          ],
        },
        hint: 'Bring the crate to Ottavia Gesso at her mask shop',
      },
      { objective: { kind: 'duel', area: 'masque', foe: BIACCA }, hint: 'Stop Part-Painter Biacca on the fondamenta, before her brush reaches the mask' },
    ],
    complete: [
      'Nothing on it! Nothing on the brow! When I sing behind this, nobody knows which note is meant to come out!',
      'Not even me! I did four just now and they were all a surprise!',
      'Mamma says to give you this. It\'s from my birthday money. I don\'t need it. I have a FACE.',
    ],
    reward: { orbs: 12, coins: 110, also: ['keep:chum:3', 'good:sea5:3', 'xp:seafaring:500'] },
  },

  // ── 2. Glass off the bottom ──────────────────────────────────────────
  {
    id: 'masque-s-corner-mirrors', area: 'masque', name: 'Mirrors for the Corners', giver: 'masque-bepi',
    offer: [
      'Every blind corner on the canals, we used to call "Oe, premi!" Now calling is noise. So we crash.',
      'I had an idea, lying awake. A mirror on the corner. You look in it, you see the other boat. No calling.',
      'Only there\'s no glass to be had. The Hall of Mirrors took the lot, and it counts them. In the mirrors.',
      'Nane\'s seventy-one. He remembers where the old glass went. Ask him, will you? I\'ve a splint on.',
    ],
    accept: ['He\'s always somewhere on the riva. Look up. He\'ll be at the top of something.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'masque-nane', lines: [
            'The old glass? In the sea, signore. By the barge-load. When the Prince got his mask they threw out the mirrors.',
            'Everything he\'d ever looked in. Shaving glasses. Spoons, nearly. I lit the lamps for it. I\'m not proud.',
            'It\'s been down there twenty-two years, and the deep gets into glass. It\'ll show you round a corner in the dark, now.',
          ],
        },
        hint: 'Ask Nane Ferro the lamplighter, on the riva, where the old glass went',
      },
      { objective: { kind: 'trade', what: 'wreck@sound', count: 2 }, hint: 'Strip 2 wrecks off Choirholm, for the glass' },
      {
        objective: {
          kind: 'deliver', npc: 'masque-nane', item: 'good:sea5', count: 5, lines: [
            'Ha! Look at that. You can see right round me. I\'ve a bald patch. Nobody said.',
            'One on the Rio corner, one at the bridge, and one for the lagoon mouth. That\'s where the big one is.',
            'The big what? The big mouth. It\'s been eating our lamps. I thought you knew. It eats about a boat a month.',
          ],
        },
        hint: 'Bring Nane 5 Deepglass, out of the wrecks',
      },
      { objective: { kind: 'trade', what: 'gulper@sound', count: 1 }, hint: 'Burst a Gulper off Choirholm: shoot when the mouth opens. Chum over the side brings one' },
      { objective: { kind: 'duel', area: 'masque', foe: SBIRRO }, hint: 'Beat Canal Warden Sbirro by the Rio before he takes the mirrors down' },
    ],
    complete: [
      'Not one crash. A whole week. The boys look in Nane\'s mirrors and wave to each other. WAVE.',
      'And there\'s eleven lamps come up on the tide, and one of them was still lit. Nane won\'t discuss it.',
      'Here. That\'s the fines I\'d have paid. And a Speed Potion. I\'m in no hurry now.',
    ],
    reward: { orbs: 14, coins: 130, potions: ['speed:b'], also: ['keep:chum:3', 'keep:patch:3', 'good:ambergris:1', 'marks:8'] },
  },

  // ── 3. Out where it can be heard ─────────────────────────────────────
  {
    id: 'masque-s-quiet-compline', area: 'masque', name: 'A Quiet Compline', giver: 'masque-scintilla', skill: { id: 'seafaring', at: 90 },
    offer: [
      'My mother sang flat at Vespers last spring. They took her the same night. She\'s in the Organ now.',
      'At Compline you can hear them, the ones in the pipes. That\'s why we let the fireworks off. So you can\'t.',
      'I want ONE quiet Compline. One. So I can listen for her. But I don\'t even know what I\'d be listening for.',
      'Lucia knows about voices. She hasn\'t got one. She says that\'s how you get to know about them.',
    ],
    accept: ['She makes lace, over the Rio. I light the fuses. I light them every night. Don\'t tell her that. She knows.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'masque-lucia', lines: [
            '(She listens. Her hands go still. Then she writes in the dust: EVERY VOICE HAS A HABIT. LISTEN FOR THE HABIT.)',
            '(She draws the Organ, and a line from it, out over the roofs and the barges, a long way, to the open sea.)',
            '(She writes: IT CARRIES. OUT THERE SOMETHING LISTENS EVERY NIGHT. She draws it. She runs out of dust.)',
            '(She writes, small, round the edge of it: IT SINGS BACK. VERY LOUD. YOU WILL NOT HEAR HER OVER IT.)',
          ],
        },
        hint: 'Ask Lucia Merletti, over the Rio, how to find one voice among the Organ\'s thousand',
      },
      { objective: { kind: 'trade', what: 'leviathan@sound', count: 1 }, hint: 'Something sings over the Organ, far off Choirholm. Let the Leviathan swallow the ship, and quiet it' },
      { objective: { kind: 'trade', what: 'wreck@sound', count: 2 }, hint: 'It has sunk every boat that came out to listen. Strip 2 wrecks off Choirholm' },
      {
        objective: {
          kind: 'talk', npc: 'masque-zanetta', lines: [
            'The sea\'s gone quiet. I heard it from here. I put my plane down. Then those wretched rockets went up.',
            'You want to know how the powder gets to the barges? Same way the muted get up the hill. My night boats. Remo.',
            'I built them. I had to. So I\'ll tell you this: he never lets go of the oar. Get him talking about the boat.',
          ],
        },
        hint: 'Ask Zanetta Squerariol at the Squero who brings the powder',
      },
      { objective: { kind: 'defeat', encounter: 'masque-gondola' }, hint: 'Beat Gondolier Remo (Gondola) at the Squero. No night boat, no powder' },
      { objective: { kind: 'duel', area: 'masque', foe: RAZZO }, hint: 'Beat Barge-Master Razzo on the fireworks quay. He has kept a barrel back' },
    ],
    complete: [
      'Compline came and nothing went up. And there it was. The Organ. A thousand voices, and the sea not saying a word.',
      'And one of them skipped the third bar. She ALWAYS skipped the third bar. She said it was a boring bar. Mamma.',
      'Everybody had come out to look for the fireworks. Nobody went in. They were all stood there, listening for a habit.',
    ],
    reward: { orbs: 17, coins: 170, crate: 'treasure-epic', also: ['good:levitooth:1', 'good:sea5:5', 'keep:patch:4', 'stone:fast:2', 'xp:seafaring:1700'] },
  },

  // ── 4. The Prince ────────────────────────────────────────────────────
  {
    id: 'masque-s-his-own-face', area: 'masque', name: 'His Own Face', giver: 'masque-ventaglio', requires: { courtReady: 'masque' },
    offer: [
      'You have beaten all five. His Highness will receive you. Before he does, you should know who he was.',
      'Go and ask Ottavia Gesso, the mask-maker. She knew him before the mask. She is the only one.',
      'I have served him nineteen years. I would not know him if I passed him in the street. I have thought about that.',
    ],
    accept: ['Ottavia, on the fondamenta. I will be on the steps. I have been on these steps for nineteen years.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'masque-ottavia', lines: [
            'He\'s my brother. Amadeo. He couldn\'t keep a thing off his face. He pulled them all day, in Mamma\'s looking glass.',
            'He laughed out loud at Vespers once, at a dog. The Maestro was passing. He thought it was charming.',
            'He gave Amadeo a porcelain mask that never comes off, and made him Prince of a court with no faces.',
            'And the glass went on the barge with the rest. It had a chip out of it, top left. That was him as well. A turnip.',
          ],
        },
        hint: 'Ask Ottavia Gesso who the Prince was before the mask',
      },
      { objective: { kind: 'trade', what: 'wreck@sound', count: 2 }, hint: 'The mirror barge went down off Choirholm. Strip 2 wrecks for a glass with a chip at the top left' },
      {
        objective: {
          kind: 'deliver', npc: 'masque-ottavia', item: 'good:sea5', count: 2, lines: [
            'That\'s it. That\'s the chip. (She has to sit down, and then she cannot find a cloth, and uses her sleeve.)',
            'The silver\'s gone. I\'ll back it with the sea glass. It won\'t show him how he looks. It\'ll show him what\'s there.',
          ],
        },
        hint: 'Bring Ottavia 2 Deepglass, to silver the old mirror again',
      },
      {
        objective: {
          kind: 'talk', npc: 'masque-ventaglio', lines: [
            'A small one. With a chip. I will hang it in the hall where he has to pass, and I will be looking at the ceiling.',
            '…He has stopped. He is standing in front of it. He has put his hand up to the corner. To the chip.',
            'He asked me whether it was a turnip. I said I understood so, Highness. He will see you now.',
          ],
        },
        hint: 'Take the glass to Ser Ventaglio on the steps of the Palazzo Facciata',
      },
      { objective: { kind: 'prince', prince: 'facade' }, hint: 'Face Prince Facade at the Palazzo Facciata' },
    ],
    complete: [
      'He came down the stairs with the mask in his hand. He did not look at me. He looked at the street.',
      'Then he asked me whether his face would do. Me. I said it would do very well. He pulled one. I was not prepared.',
      'Take the household purse. And a crate. I have written "sundries".',
    ],
    reward: { orbs: 16, coins: 170, crate: 'treasure-rare', also: ['keep:chum:4', 'good:sea5:4', 'marks:12', 'xp:seafaring:900'] },
  },
];
