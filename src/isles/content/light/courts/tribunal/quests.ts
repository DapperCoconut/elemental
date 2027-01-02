import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * The Tribunal Court's four stories, all of them down the Long Dig, which has thirty floors and every isle's metal in it, one under the
 * other. In order: brass for a seal (Linnet), a perch, which is a measure of stone (Mott), thread spun where the light has never been
 * (Orla), and something honest to weigh against a shadow (Marrable, which ends at the Prince).
 */

const ABSOLUTE: EncounterDef = {
  id: 'tribunal-q-under-the-cart-duel',
  court: 'tribunal',
  name: 'The Crown Will Show',
  foeName: 'Prosecutor Glare Absolute',
  foeElement: 'light',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'tribunal-objection',
  at: { x: 700, y: 1290 },
  look: { body: 0xf4f0e6, accent: 0xffe680, hat: 'wig', traits: ['book', 'glasses'], size: 1.15, eye: 0xfffbe0 },
  challenge: [
    'Statements? For the defence? Under a CART? The defence is not a thing this court provides.',
    'The Crown will show that the accused lay in shade. The Crown will show that shade is guilt. QED.',
    'And the Crown will show you, stranger, what an objection costs.',
  ],
  beaten: ['…The statements will be read. Into the record. Where no one reads. But they will be READ.'],
  coins: 145,
};
const IRONSWORN: EncounterDef = {
  id: 'tribunal-q-bail-in-barbels-duel',
  court: 'tribunal',
  name: 'Bail Revoked',
  foeName: 'Bailiff Clasp Ironsworn',
  foeElement: 'metal',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'tribunal-contempt',
  at: { x: 1470, y: 900 },
  look: { body: 0x8a8278, accent: 0x3a3634, hat: 'helmet', traits: ['brand', 'cane'], size: 1.3, eye: 0xd8dade },
  challenge: [
    'Stone cut at the shady bottom of a hole is shade-stone. Shade-stone is not tender. Bail revoked.',
    'I have a key for every cell and a law for every key. Stand inside the bounds while I find yours.',
  ],
  beaten: ['…Bail stands. The bottom of the Dig is, for legal purposes, bright. I shall write that down.'],
  coins: 145,
};
const ASHLAR: EncounterDef = {
  id: 'tribunal-q-blanket-duel',
  court: 'tribunal',
  name: 'Contraband Dark',
  foeName: 'Informer Peep Ashlar',
  foeElement: 'subterfuge',
  difficulty: 5,
  hpMult: 0.9,
  gimmick: '',
  at: { x: 2050, y: 1250 },
  look: { body: 0xcfc6b4, accent: 0x6a7088, hat: 'hood', traits: ['glasses', 'satchel'], size: 0.9, eye: 0xb8c4d8 },
  challenge: [
    'Eight lumps of dark, carried across the plaza in a pocket. I counted. I always count.',
    'An Informer sees what the mirrors miss. I get a Dusk Ticket for every thief. I sleep VERY well.',
    'Turn out your pockets, stranger, and come quietly into the light.',
  ],
  beaten: ['…I didn\'t see anything. I didn\'t see anything. Please don\'t tell them I didn\'t see anything.'],
  coins: 145,
};

export const TRIBUNAL_QUESTS: QuestDef[] = [
  {
    id: 'tribunal-s-under-the-cart', area: 'tribunal', name: 'Under the Cart', giver: 'tribunal-linnet',
    offer: [
      'That\'s my gran in the mirror cage. Hesper Dimm. They caught her asleep under our vegetable cart.',
      'In the shade of it. One hour. She\'s seventy-one and she hadn\'t slept since the Dusk-house queue.',
      'Her trial\'s at noon. It\'s always noon. Will you speak to her? She won\'t tell me what she wants.',
    ],
    accept: ['Don\'t touch the glass. It\'s hot. She\'ll wave. She waves at everyone, she can see them all at once.'],
    stages: [
      { objective: { kind: 'talk', npc: 'tribunal-hesper', lines: [
        'A stranger! Through all this glass, from six sides at once. You\'re very handsome from the left.',
        'I did it, dear. I crawled under the cart and I slept. I had the loveliest dream. It was dark in it.',
        'Three people saw me, and they\'ll say so. But nothing\'s been said in this court till there\'s a brass seal on it.',
        'And there\'s no brass left up here. It\'s all been polished away. There\'s some under us, though. Ask Tallis.',
      ] }, hint: 'Speak to Hesper Dimm through the glass of her mirror cage' },
      { objective: { kind: 'talk', npc: 'tribunal-tallis', lines: [
        'The Long Dig. By the old quarry, east of this foot. Thirty floors, and it goes down through all ten isles, near enough.',
        'Brandmark\'s metal at the top, then bone-iron, then the next. Ours is at the bottom. It gets ten harder with every ten.',
        'And everything that ever guarded a mine is waiting down there in order, one on every third floor. You\'ll know them.',
        'I came off shift and went down once, to sit in the dark. I got as far as the third.',
      ] }, hint: 'Ask Gatewarden Tallis, at the Heliostat door, about the Long Dig' },
      { objective: { kind: 'trade', what: 'mined:brasslode@light', count: 16 }, hint: 'Dig 16 Brasslode in the Long Dig. It is in the first six floors' },
      { objective: { kind: 'trade', what: 'guard:tribunal:3', count: 1 }, hint: 'Beat the guardian on the 3rd floor of the Long Dig. You have met it before, in Brandmark' },
      { objective: { kind: 'deliver', npc: 'tribunal-ottilie', item: 'good:brasslode', count: 9, lines: [
        'Three statements, three seals, three times round. …That is the first brass I have sealed with in nine years. Listen to it.',
        '"I saw a cart." "I saw a cart and an old woman." "I saw nothing wrong." There. Now they have been said.',
        'The Prosecutor is in the cage yard, asking the glass who has been digging. You may have to tell him.',
      ] }, hint: 'Bring Ottilie Brief, the notary, 9 Brasslode for the seals' },
      { objective: { kind: 'duel', area: 'tribunal', foe: ABSOLUTE }, hint: 'Face Prosecutor Glare Absolute in the cage yard' },
    ],
    complete: [
      'They read them out! Three people saying they saw a cart and an old woman and nothing wrong. In COURT.',
      'Gran\'s trial is adjourned. Adjourned! Nobody\'s ever been adjourned. She\'s waving at all of us.',
      'This is from our cart\'s takings. Please. It\'s the first good thing that ever happened to it.',
    ],
    reward: { orbs: 13, coins: 120, also: ['keep:keg:12', 'good:brandsteel:6', 'xp:mining:900'] },
  },
  {
    id: 'tribunal-s-bail', area: 'tribunal', name: 'Bail in Perch', giver: 'tribunal-mott',
    offer: [
      'My boy Tam\'s in the cells for pulling his hat down over his eyes. Over his EYES. That\'s shade, they said.',
      'Bail\'s two perch. It\'s in the book. Forty years, people have been bringing that clerk fish. I\'ve SOLD them the fish.',
      'So I brought two. Lovely ones. And the Bailiff says not good enough. He says read it again.',
    ],
    accept: ['Ask Pettifer, on the courthouse steps. He\'ll have to say. He can\'t not. It\'s written down.'],
    stages: [
      { objective: { kind: 'talk', npc: 'tribunal-pettifer', lines: [
        'I looked it up. I wish I had not. "Two perch, squared." Nobody squares a fish. It isn\'t a fish. It never was a fish.',
        'A perch is a measure. Of stone. Sixteen feet long, and as thick as a wall. Forty years of fish, and nobody… oh dear.',
        'They used to cut it from the Dig. Two perch is sixty pieces, or thereabouts, and the last of it has to be bone-iron.',
      ] }, hint: 'Ask Clerk Inkle Pettifer, by the courthouse steps, what a perch is' },
      { objective: { kind: 'trade', what: 'mined@light', count: 60 }, hint: 'Dig 60 ore of any kind in the Long Dig: that is two perch. Kegs are quickest, set where the ore lies close' },
      { objective: { kind: 'trade', what: 'guard:tribunal:9', count: 1 }, hint: 'Beat the guardian on the 9th floor of the Long Dig, which sits on the bone-iron' },
      { objective: { kind: 'deliver', npc: 'tribunal-pettifer', item: 'good:boneiron', count: 12, lines: [
        'Two perch, squared, and bone-iron to finish. Bail is posted for Tam Haddle. I\'ll stamp it. Ah.',
        'Ah. The Bailiff is reading over my shoulder. He says bail is revoked if the stone was cut in the shade.',
        'It was cut in a mine. He says a mine is shady. I have to say I\'d never looked at it like that. He\'s coming.',
      ] }, hint: 'Bring Clerk Pettifer 12 Boneiron, from floors 7 to 12' },
      { objective: { kind: 'duel', area: 'tribunal', foe: IRONSWORN }, hint: 'Beat Bailiff Clasp Ironsworn before he takes Tam back down' },
    ],
    complete: [
      'Tam\'s out! He\'s got his hat in his hand, he won\'t put it on. I told him to put it on. Put it ON, Tam.',
      'And Pettifer\'s got a cellar with forty years of fish in it that was never owed. He\'s asked me what to do. I said SOUP.',
      'Here, a Heal Potion, the last I made before my hands went. I was saving it for his release.',
    ],
    reward: { orbs: 14, coins: 120, potions: ['heal:b'], also: ['keep:keg:16', 'good:smallheart:2', 'marks:10', 'xp:mining:900'] },
  },
  {
    id: 'tribunal-s-blanket', area: 'tribunal', name: 'A Blanket of the Dark', giver: 'tribunal-orla', skill: { id: 'mining', at: 92 },
    offer: [
      'I sew the white hoods the condemned wear to the Glass. Thirty years. You see the three on that bench? Three of mine.',
      'They say a Clear\'s colour comes back in the dark. I tried a black cloth over them. Nothing. They only got hot.',
      'Black cloth isn\'t dark. It\'s light with its back turned. I want the real thing. I want to sew with it.',
    ],
    accept: ['Ask old Marrable. She\'s a Clear herself. She\'ll know how dark it has to be. She\'ll have thought about it.'],
    stages: [
      { objective: { kind: 'talk', npc: 'tribunal-marrable', lines: [
        'How dark? Darker than shut eyes. There is light in shut eyes, child, when you can see through the lids.',
        'I defended a miner once. He told the court about an ore that is only there when you look at it with a lamp. It was struck out.',
        'The bottom of the Dig has never been lit. Not by the Despot, nor by anyone. That would do. That would be dark enough.',
      ] }, hint: 'Ask Defender Marrable, the Clear on the plaza, how dark it has to be' },
      { objective: { kind: 'trade', what: 'guard:tribunal:21', count: 1 }, hint: 'Beat the guardian on the 21st floor of the Long Dig, where the dark begins (Mining 90)' },
      { objective: { kind: 'trade', what: 'mined:shadowore@light', count: 8 }, hint: 'Dig 8 Shadow Ore in the Long Dig, below floor 21. Only lamplight makes it solid, and a Star Lantern doubles it' },
      { objective: { kind: 'deliver', npc: 'tribunal-orla', item: 'good:shadowore', count: 8, lines: [
        'It weighs nothing. It weighs less than nothing, it\'s pulling my hand up. Hold the lamp away. …There. Now I can thread it.',
        'I\'m sewing with my eyes shut. It\'s the only way to see what I\'m doing. Don\'t talk. It slips if you talk.',
        'Done. Where is it? It\'s here. Feel. And somebody has just stopped breathing behind that pillar. She counts, that one.',
      ] }, hint: 'Bring Orla Weft 8 Shadow Ore to spin' },
      { objective: { kind: 'duel', area: 'tribunal', foe: ASHLAR }, hint: 'Deal with Informer Peep Ashlar on the east walk before she reports it' },
    ],
    complete: [
      'They put it over their heads on the bench, the three of them, under it together. Nobody spoke.',
      'When it came off, old Wrenna\'s cheeks were pink. PINK. And she looked at me and she said "Orla Weft. You did my hood."',
      'I said yes. She said "the stitching was very good". And then she held my hand. I could see whose hand was whose.',
      'Take this. I\'ve been saving it for a miracle.',
    ],
    reward: { orbs: 15, coins: 130, also: ['good:motherheart:1', 'good:sunsteel:10', 'stone:luck:2', 'marks:15', 'xp:mining:3000'] },
  },
  {
    id: 'tribunal-s-appeal', area: 'tribunal', name: 'The Last Appeal', giver: 'tribunal-marrable',
    offer: [
      'There is a right of appeal in the old law, from the Tribunal to the scale itself. I am the last person who read it.',
      'Nobody has ever used it. You would need a juror who has changed his mind, and something honest to put in the pan.',
      'I was struck off for asking. They can\'t strike you off. You were never on.',
    ],
    accept: ['Juror Seven, by the public gallery. He voted guilty four hundred times, and cried at every one. Begin there.'],
    stages: [
      { objective: { kind: 'talk', npc: 'tribunal-tull', lines: [
        'Juror Seven. Four hundred and twelve trials. Four hundred and twelve times I said guilty. I never meant to.',
        'The Foreman looks at you, and the word is in your mouth before you\'ve thought it. He sits where your mind should.',
        'If I saw him lose. Just once. In front of the whole box. I think I might hear what I think.',
      ] }, hint: 'Ask Ambrose Tull, Juror Seven, why he always votes guilty' },
      { objective: { kind: 'defeat', encounter: 'tribunal-jury-box' }, hint: 'Beat Foreman Twelve (Jury Box) below the public gallery, in front of his jurors' },
      { objective: { kind: 'talk', npc: 'tribunal-tallis', lines: [
        'The scale? Before the Noon it weighed grain. Then Verdict had a shadow put in one pan. Just a shadow.',
        'It\'s hung low on that side ever since. He says darkness weighs more than anything. That\'s the whole of the law here.',
        'If you want to argue with it, put something in the OTHER pan. Something that\'s only what it is. Glass out of the ground.',
      ] }, hint: 'Ask Gatewarden Tallis, at the Heliostat door, what is in the great scale' },
      { objective: { kind: 'trade', what: 'mined:cinderglass@light', count: 5 }, hint: 'Dig 5 Cinderglass in the Long Dig, on the first six floors' },
      { objective: { kind: 'deliver', npc: 'tribunal-tallis', item: 'good:cinderglass', count: 5, lines: [
        'Right. I\'m only the gate. I\'m not here. One… two. It ought to be moving. Three. It isn\'t moving. Four. FIVE.',
        'It\'s stuck. It isn\'t weighing anything. Look at the beam. Look there, by the pin. Somebody\'s BENT it.',
        'Twenty-two years. Nobody got up close enough to look. You\'d better tell him. When his five are down, he\'ll hear you.',
      ] }, hint: 'Bring Gatewarden Tallis 5 Cinderglass for the other pan' },
      { objective: { kind: 'prince', prince: 'verdict' }, hint: 'Face Prince Verdict in the Courthouse of Clarity' },
    ],
    complete: [
      'He came out onto the steps with his wig in his hands. He walked to the scale and looked in the pan.',
      'It was empty, child. It was always empty. There was never a shadow in it. He asked who bent the beam. Nobody knew.',
      'He sat down in the shade of it. The only shade in the court. Nobody arrested him. The Bench\'s purse and crate are yours.',
    ],
    reward: { orbs: 17, coins: 170, crate: 'treasure-rare', also: ['keep:keg:12', 'good:veinheart:1', 'marks:12', 'xp:mining:1200'] },
  },
];
