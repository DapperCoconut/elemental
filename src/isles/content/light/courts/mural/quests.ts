import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * The Mural Court's four stories, all of them about which colours are allowed. In order: every colour there is, stirred together
 * (Tobiah), soot off burnt paper (Ochre), a blue that no catalogue has (Wren), and what was under the whitewash the whole time
 * (Lustre, which ends at the Prince). The beds stand well south of the Great Mural, out of the way of the art.
 */

const ALBESCENT: EncounterDef = {
  id: 'mural-q-umber-duel',
  court: 'mural',
  name: 'Under the Heel',
  foeName: 'Inspector Glaze Albescent',
  foeElement: 'light',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'mural-whitewash',
  at: { x: 960, y: 470 },
  look: { body: 0xf4f0e4, accent: 0xe8b830, hat: 'tophat', traits: ['glasses', 'book'], size: 1.1, eye: 0xfff0a0 },
  challenge: [
    'I inspect the Mural every hour, by the light. There is a dark mark under His Radiance\'s heel.',
    'A mark that dark is a shadow. A shadow is a hiding place. Who is hiding under His heel, painter?',
    'Stand aside, stranger. The rollers are on their way.',
  ],
  beaten: ['…It is very small. Smaller than regulation. I will write it down as a scuff. Regulation scuff.'],
  coins: 120,
};
const PUMICE: EncounterDef = {
  id: 'mural-q-lampblack-duel',
  court: 'mural',
  name: 'Rinsed Clean',
  foeName: 'Sergeant Rinse Pumice',
  foeElement: 'water',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 700, y: 640 },
  look: { body: 0xe8ece8, accent: 0x8ab0c0, hat: 'helmet', traits: ['tool', 'apron'], size: 1.2, eye: 0x6a8cff },
  challenge: [
    'Soot on your sleeve, stranger. Black soot. There is no lamp in this court that burns black.',
    'I hose the river sluices clean twice a day. I can hose a stranger clean once.',
    'Hold still. This won\'t take long. It never does.',
  ],
  beaten: ['…The hose is empty. My boots are full. I am going to report this as a successful rinse.'],
  coins: 120,
};
const PROWSE: EncounterDef = {
  id: 'mural-q-chalk-shadows-duel',
  court: 'mural',
  name: 'Posted Over',
  foeName: 'Bill-Sticker Placard Prowse',
  foeElement: 'paper',
  difficulty: 5,
  hpMult: 0.9,
  gimmick: 'mural-paint-by-numbers',
  at: { x: 1290, y: 1070 },
  look: { body: 0xe0c8a8, accent: 0xf2ead8, hat: 'cap', traits: ['pack', 'tool'], size: 1.05, eye: 0x8a8478 },
  challenge: [
    'Every shadow that child draws, I paste His Radiance over. Paste, poster, brush. Paste, poster, brush.',
    'Fourteen posters this week. FOURTEEN. Do you know what paste costs? He doesn\'t pay for paste.',
    'And now they\'re BLUE. Stand still. I\'ll paper you over too.',
  ],
  beaten: ['…Out of paste. Out of posters. Out of puff. Let her draw. I\'ll post a notice about it. Later.'],
  coins: 120,
};

export const MURAL_QUESTS: QuestDef[] = [
  {
    id: 'mural-s-umber', area: 'mural', name: 'A Drop of Umber', giver: 'mural-tobiah',
    offer: [
      'Forty thousand left eyes, and not one shadow. Not one. I want to paint one, stranger. Just one. A small one.',
      'Under his heel, on the Mural. Where nobody looks. But there\'s no umber in the court. Not a grain. Brown\'s too near.',
      'They\'ll sell you every other colour there is. That\'s what makes it hard to bear. It\'s a very bright sort of poor.',
    ],
    accept: ['Ask Indigo, up at the dye works. Tell him it\'s for a picture. Everything\'s for a picture.'],
    stages: [
      { objective: { kind: 'talk', npc: 'mural-indigo', lines: [
        'Brown? I couldn\'t sell you brown. I couldn\'t tell you where there IS brown. I could tell you about the garden.',
        'Six beds, by the market. Reedquill, for dye. Things come up golden in that soil, now and then, and bear three times over.',
        'And if you had some of every colour, and you were clumsy, and you dropped them all in the one pot… Ask Ochre.',
      ] }, hint: 'Ask Indigo Crabbe at the dye works where there is any brown' },
      { objective: { kind: 'trade', what: 'harvest:reedquill', count: 4 }, hint: 'Harvest 4 beds of Reedquill for dye (14 minutes). In the Mural garden a plant may come up golden, for three times as much' },
      { objective: { kind: 'deliver', npc: 'mural-ochre', item: 'good:dye', count: 5, lines: [
        'Red, yellow, green, blue, rose. All legal. All stamped. Now look away, dear, while I trip over this step.',
        'Whoops. All in together. And what do you get, if you put every colour the Despot loves into the one bowl?',
        'MUD. Beautiful. That\'s umber, near enough. It was in there all along. It only wanted them to mix.',
      ] }, hint: 'Bring Mother Ochre, at the south mill over the bridge, 5 Dye' },
      { objective: { kind: 'talk', npc: 'mural-tobiah', lines: [
        'That\'s it. That\'s the colour. I\'d forgotten. I\'d actually forgotten.',
        'I\'m going up. Stand at the foot of the scaffold and whistle if a censor comes. One thumbnail. That\'s all.',
        '…There. Did you whistle? I thought somebody whistled. Oh dear. That wasn\'t you.',
      ] }, hint: 'Take the umber to Tobiah Fresco at the scaffold' },
      { objective: { kind: 'duel', area: 'mural', foe: ALBESCENT }, hint: 'Stop Inspector Glaze Albescent from liming Tobiah\'s shadow' },
    ],
    complete: [
      'It\'s up there. A thumbnail of umber under his heel. I did it with my little finger. My hand shook.',
      'Twenty-two years of left eyes and that\'s the best thing I ever painted. Take my wages. I\'ll be up all night.',
    ],
    reward: { orbs: 14, coins: 140, also: ['seed:paintbrush:2', 'good:compost:10', 'xp:gardening:900'] },
  },
  {
    id: 'mural-s-lampblack', area: 'mural', name: 'Lamp-Black', giver: 'mural-ochre',
    offer: [
      'Lamp-black, dear. The darkest thing there is. I had four sacks hid. The Sergeant hosed all four of them into the river.',
      'Indigo could dye a whole bolt with it. Black cloth. One room in this court, with one curtain. One hour nobody licensed.',
      'You can\'t get soot off a lamp any more. There are no lamps. But anything burns. Paper burns black as your hat.',
    ],
    accept: ['Papyra. It\'s paper that hasn\'t been told yet. I\'ll have the small kiln hot. For "ochre".'],
    stages: [
      { objective: { kind: 'trade', what: 'harvest:papyra', count: 4 }, hint: 'Harvest 4 beds of Papyra to burn (15 minutes), and plant a Paintbrush while you are there' },
      { objective: { kind: 'deliver', npc: 'mural-ochre', item: 'good:leaf5', count: 6, lines: [
        'In it goes. Mind your eyebrows. Look at that. Look at the SMOKE. I shall say it was my dinner.',
        'Four sacks\' worth, if you scrape the flue. It won\'t stay in the cloth by itself, though. It wants something stubborn.',
        'Paintbrush. You can\'t get that out of anything. I have an apron from before the Noon that\'s still wet.',
      ] }, hint: 'Bring Mother Ochre 6 Sunleaf to burn in the small kiln' },
      { objective: { kind: 'trade', what: 'harvest:paintbrush', count: 1 }, hint: 'Harvest a Paintbrush (6 hours). Its dye never comes out' },
      { objective: { kind: 'deliver', npc: 'mural-indigo', item: 'good:dye', count: 5, lines: [
        'That\'ll hold it. Into the indigo vat, under the blue, where the censors only ever stir. A bolt by tomorrow.',
        'Oh. Don\'t turn round. The Sergeant\'s at the sluice with his hose. He smells soot like a dog smells fear.',
      ] }, hint: 'Bring Indigo Crabbe 5 Dye, off the Paintbrush, at the dye works' },
      { objective: { kind: 'duel', area: 'mural', foe: PUMICE }, hint: 'See off Sergeant Rinse Pumice at the dye works' },
    ],
    complete: [
      'Indigo\'s got it in the vat. Black under the blue. One bolt. One curtain. One room with a night in it.',
      'We\'ll draw lots for it. Everyone\'s put their name in. Even Agnes Whitlow, and she\'s a CENSOR. I let her.',
      'Here, my grinding money. I shan\'t need it now.',
    ],
    reward: { orbs: 15, coins: 140, also: ['seed:papyra:6', 'good:dye:6', 'marks:10', 'xp:gardening:800'] },
  },
  {
    id: 'mural-s-chalk-shadows', area: 'mural', name: 'Chalk Shadows', giver: 'mural-wren', skill: { id: 'gardening', at: 88 },
    offer: [
      'The bill-sticker pasted a poster of His Radiance over every shadow I drew this week. Every single one.',
      'It\'s because I do them in charcoal. They look for black. But they\'re WRONG. I looked. I looked for a whole day.',
      'I lay down and looked at the bottom of a wall until my eyes watered. Shadows aren\'t black at all. Guess what they are.',
    ],
    accept: ['Ask Tobiah! Don\'t tell him I said. Just ask him what colour a shadow is and watch his face.'],
    stages: [
      { objective: { kind: 'talk', npc: 'mural-tobiah', lines: [
        'What colour is a… Black. No. Wait. Snow. I painted snow, once, when there was snow. And the shadow on it was…',
        'BLUE. They\'re blue! Who told you that? I taught for eleven years and no one ever… was it the CHILD?',
        'It isn\'t a blue you could buy. There\'s no stamp for it. You would have to cross it yourself. Flax and Inkbell, first.',
        'Then put what you get beside Silk Briar. My mother had one on the back step. I haven\'t thought of it in thirty years.',
      ] }, hint: 'Ask Tobiah Fresco, at the scaffold, what colour a shadow is' },
      { objective: { kind: 'trade', what: 'harvest:tideflax', count: 2 }, hint: 'Plant Flax and Inkbell with an empty bed beside both, and a cross may come up in it. Harvest 2 Tideflax (Gardening 7)' },
      { objective: { kind: 'trade', what: 'harvest:bluebriar', count: 1 }, hint: 'Do the same with Tideflax and Silk Briar, a cross of crosses, and harvest a Blue Briar (Gardening 30)' },
      { objective: { kind: 'deliver', npc: 'mural-wren', item: 'good:dye', count: 8, lines: [
        'THAT one. That\'s IT. That\'s what\'s under everything. Hold still. No, hold stiller. I\'m doing yours.',
        'There. See, it\'s just like you, only lying down. And the censor walked right past! He was looking for BLACK!',
        'Oh. But HE wasn\'t. The bill-sticker. He\'s looking straight at it. He\'s getting his big brush out.',
      ] }, hint: 'Bring Wren Gesso 8 Dye, off the Blue Briar' },
      { objective: { kind: 'duel', area: 'mural', foe: PROWSE }, hint: 'Stop Bill-Sticker Placard Prowse papering over Wren\'s shadows' },
    ],
    complete: [
      'I did one under the bill-sticker while he was lying down. A big one. He said "is that me?" He said it was quite good!',
      'And Tobiah came down off his scaffold and did one TOO. We did the whole of North Street. Nobody can see what\'s different.',
      'They just keep stopping, and looking, and then going home a bit slower. Here. I was saving for a Dusk Ticket. I don\'t need one.',
    ],
    reward: { orbs: 15, coins: 130, also: ['seed:bluebriar:3', 'seed:choirbell:2', 'stone:luck:2', 'marks:15', 'xp:gardening:2500'] },
  },
  {
    id: 'mural-s-empty-frame', area: 'mural', name: 'The Empty Frame', giver: 'mural-lustre',
    offer: [
      'You have been looking at the frame by my steps. Everybody does. It\'s empty. He will not have it filled, or moved.',
      'I am a curator. I am supposed to know what every frame is for. I have been too frightened to ask him for twenty-two years.',
      'There is a lady on Atelier Row who might tell you. She won\'t tell me. I am the one who took her canvas down.',
    ],
    accept: ['Signora Vell. You will see the easel through her. Say that I asked after the canvas. Don\'t say that I\'m sorry. I\'ll say it.'],
    stages: [
      { objective: { kind: 'talk', npc: 'mural-ombretta', lines: [
        'So he asks. After twenty years. I painted my daughter Liesl at six, with her shadow on the floor beside her.',
        'They took me for it, and the canvas went along the Row to Likeness, to be corrected. The shadow limed out.',
        'Lime comes off, you know. Madder used to sell a soap for it. Sunleaf and spit. He\'ll say he never did.',
      ] }, hint: 'Ask Signora Ombretta Vell, on Atelier Row, about her canvas' },
      { objective: { kind: 'deliver', npc: 'mural-madder', item: 'good:leaf5', count: 8, lines: [
        'I have never sold a soap that takes off lime. It is four parts Sunleaf, and I have never stirred it clockwise.',
        'Here is a tin of something else entirely. Use it gently. What is under there has not seen anybody in twenty years.',
      ] }, hint: 'Bring Ottavio Madder, at the colour shop, 8 Sunleaf for a soap he has never sold' },
      { objective: { kind: 'defeat', encounter: 'mural-still-life' }, hint: 'Beat Portraitist Likeness (Still Life) on Atelier Row for Ombretta\'s canvas' },
      { objective: { kind: 'talk', npc: 'mural-ombretta', lines: [
        'Liesl. Six years old. And… oh. There isn\'t any lime. He never touched it. Twenty years, and he never dared to touch it.',
        'But look. Beside her shadow. There is another one, in chalk, holding its hand. That isn\'t mine. I know whose that is.',
        'Little Hue, with chalk on his knees. He drew it on the flags the day I painted her, so her shadow would have a friend.',
        'Then the Gallery took him. He came back a prince, and said he had never met me. He walked straight through me.',
      ] }, hint: 'Bring Signora Vell her canvas' },
      { objective: { kind: 'deliver', npc: 'mural-lustre', item: 'good:dye', count: 6, lines: [
        'In CHALK? Beside hers? Then the frame is for… it\'s child-sized. It has been child-sized all this time. I measured it!',
        'Colours. Yes. Give them here. I shall put them where he will see them. And a stool. He used to sit on the floor.',
        'When his five are beaten he will see you. I\'d have the glare turned down, but I cannot. Nobody can. Good luck.',
      ] }, hint: 'Tell Curator Lustre Abbot, at the Gallery steps, and bring him 6 Dye for whoever the frame is for' },
      { objective: { kind: 'prince', prince: 'hue' }, hint: 'Face Prince Hue in the Shadowless Gallery' },
    ],
    complete: [
      'He has asked me for a lamp. He is in the back room, turning the canvases round. Every one has a shadow.',
      'He put a chalk drawing in the empty frame. Two shadows, holding hands. He signed it with his first name.',
      'I said I was sorry. Signora Vell said "yes". I believe that is more than I was owed. Take the purse, and the crate.',
    ],
    reward: { orbs: 17, coins: 200, crate: 'item-common', also: ['seed:rosewindow:2', 'good:leaf5:8', 'marks:12', 'xp:gardening:1200'] },
  },
];
