import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * The Noon Court's four stories, all out of the sun garden on the east terrace, where a sun crop takes half the time. In order: a quick
 * bed of leaves (Mirela), a tree that spins (Linnet), what will grow in the one bit of shade that tree throws (Halloran), and curtains
 * for somebody who has not asked for any (Candela, which ends at the Prince).
 */

const SECOND: EncounterDef = {
  id: 'noon-q-an-hour-duel',
  court: 'noon',
  name: 'Time Is Kept by the Clerk',
  foeName: 'Dusk-Clerk Horace Second',
  foeElement: 'sand',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: 'noon-high-noon',
  at: { x: 565, y: 1212 },
  look: { body: 0xd8c0a8, accent: 0x3c3850, hat: 'visor', traits: ['glasses', 'book'], size: 0.95, eye: 0xc89a3e },
  challenge: [
    'The watch is the watch. An hour is what the watch says. If the watch says she had it, she had it.',
    'Show you the winding key? There is no key. And if there were a key, it would be licensed.',
    'Step away from the hatch. You\'re casting a shadow on my ledger. That\'s a fine in itself.',
  ],
  beaten: [
    '…There. The key. Take it. It runs true unwound. Mrs Ashby may have her hour. Her full hour. By the watch.',
  ],
  coins: 110,
};
const MUSLIN: EncounterDef = {
  id: 'noon-q-cradle-curtain-duel',
  court: 'noon',
  name: 'Evidence',
  foeName: 'Draper-Confiscator Muslin',
  foeElement: 'cloth',
  difficulty: 5,
  hpMult: 0.9,
  gimmick: 'noon-awnings',
  at: { x: 2030, y: 1210 },
  look: { body: 0xd8c4b0, accent: 0x1e1c2a, hat: 'tophat', traits: ['tool', 'satchel', 'scarf'], size: 1.15, eye: 0xefe2c4 },
  challenge: [
    'That is an exhibit. My fifth. Lightproof, close-woven, hemmed to fit a cradle. Premeditated shade.',
    'I wear what I confiscate, stranger. Every curtain on this terrace is somewhere on my coat.',
    'Give it here. We will settle it under the awnings, where it is licensed.',
  ],
  beaten: ['…Keep it. The baby may have the curtain. I may have a lie-down. I may have a very long lie-down.'],
  coins: 110,
};
const PLAIN: EncounterDef = {
  id: 'noon-q-something-dark-duel',
  court: 'noon',
  name: 'Concealed Darkness',
  foeName: 'Inspector Vitrea Plain',
  foeElement: 'crystal',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1790, y: 1120 },
  look: { body: 0xe4ecf0, accent: 0x8fb8cc, hat: 'tophat', traits: ['glasses', 'book', 'cane'], size: 1.1, eye: 0xdcf2fb },
  challenge: [
    'A bed of dark things, kept under a tree, gazed at for pleasure. That is concealment, sir.',
    'Darkness is where lies live. Three darknesses are three lies. I am obliged to bleach them.',
    'And you, stranger, planted them. Accessory. Hold still while I take your particulars.',
  ],
  beaten: ['…They are mushrooms. I shall write that they are mushrooms. Mushrooms are not, strictly, darkness. Strictly.'],
  coins: 110,
};

export const NOON_QUESTS: QuestDef[] = [
  {
    id: 'noon-s-an-hour', area: 'noon', name: 'An Hour for Wren', giver: 'noon-mirela',
    offer: [
      'Gran\'s ticket was stamped spent and she never got through the door. Eighty-one. She hasn\'t slept in two days.',
      'The Clerk keeps the time on his stopwatch. His watch says she had her hour. Nobody can argue with his watch.',
      'Would you try? Ask Gran first. She was watching him the whole time. She watches everything.',
    ],
    accept: ['She\'s on the bench by the hatch. Speak up, she pretends she can\'t hear in the glare.'],
    stages: [
      { objective: { kind: 'talk', npc: 'noon-wren', lines: [
        'The Clerk does something with that watch, dear. Under the counter. But I can\'t see what, for the glare off his forehead.',
        'If I had a hat. A proper one, with a brim. Hats are allowed, if they grow. Nobody knows why. It\'s in the by-laws.',
        'They\'ve a garden on the east terrace. Things come up quickly. Sun crops in half the time, they say, and no wonder.',
      ] }, hint: 'Ask Granny Wren, on the bench by the Dusk-house, what she saw the Clerk do' },
      { objective: { kind: 'trade', what: 'harvest:papyra', count: 3 }, hint: 'Grow Papyra in the Noon garden and harvest 3 beds (15 minutes). The seed stall is beside the beds' },
      { objective: { kind: 'deliver', npc: 'noon-linnet', item: 'good:leaf5', count: 6, lines: [
        'Sunleaf! It drinks the light, this. Plait it wide, and you can hardly tell there is a person under it.',
        'If anybody asks, it isn\'t a hat. It\'s a plant that has settled on an old woman. There. That\'s a good brim.',
        'You could grow better than leaves out there, you know. Plant a Dawnweaver in a corner, and come and see me after.',
      ] }, hint: 'Bring Linnet Hemway, the seamstress, 6 Sunleaf to plait into a hat' },
      { objective: { kind: 'talk', npc: 'noon-wren', lines: [
        'Oh, that\'s lovely. That\'s like sitting under a hedge. Now then. Hush. Let me look at his hands.',
        'There. He has a little brass key. He winds the watch with it under the counter, and wound tight it runs double.',
        'Thirty minutes is an hour, by him. Half the queue go in for half an hour, and the rest go in for none, if he likes.',
      ] }, hint: 'Take Granny Wren her hat, and watch the Clerk with her' },
      { objective: { kind: 'duel', area: 'noon', foe: SECOND }, hint: 'Make Dusk-Clerk Horace Second hand over his winding key' },
    ],
    complete: [
      'Gran\'s gone in. A whole hour, by a true watch. The Clerk stood there holding the door like a footman.',
      'She wouldn\'t take the hat off. She says she might want to sit in the dark and then have a bit more dark on top.',
      'Here, it\'s Gran\'s savings, from before the Noon. Coins with the old king on. She says spend it on something dark.',
    ],
    reward: { orbs: 13, coins: 120, also: ['seed:dawnweaver:1', 'good:compost:10', 'xp:gardening:900'] },
  },
  {
    id: 'noon-s-cradle-curtain', area: 'noon', name: 'A Curtain for the Cradle', giver: 'noon-linnet',
    offer: [
      'My Bea is four months old and she has never slept more than an hour. Babies need the dark. Everyone knows.',
      'I\'ve sewn her four curtains. The Draper-Confiscator has had all four. He\'s wearing them. Linen\'s no good, he smells linen.',
      'But there\'s a tree that spins its own, and it stops the light dead. I\'ve only ever had a thread of it.',
    ],
    accept: ['Dawnweaver. Any other court, that\'s all day and half a night. Well. It\'s always half a night somewhere.'],
    stages: [
      { objective: { kind: 'trade', what: 'harvest:reedquill', count: 2 }, hint: 'Harvest 2 beds of Reedquill for black dye (14 minutes), and plant a Dawnweaver while you are there' },
      { objective: { kind: 'trade', what: 'harvest:dawnweaver', count: 1 }, hint: 'Harvest a Dawnweaver (Gardening 80). In the Noon garden it takes 6 hours and not 12, and grows back after it is cut' },
      { objective: { kind: 'deliver', npc: 'noon-linnet', item: 'good:dye', count: 2, lines: [
        'Blue-black. Good. That\'s the inside. The outside I\'ll leave white, and then it\'s only a very thick piece of sky.',
        'Have you got the cloth? Let me feel it. …Oh, that isn\'t cloth. That\'s the end of a day. Give it here, give it here.',
      ] }, hint: 'Bring Linnet 2 Dye for the lining' },
      { objective: { kind: 'deliver', npc: 'noon-linnet', item: 'good:dawnweave', count: 6, lines: [
        'Six lengths. Two for the curtain. Two for next door\'s. Two to have in the house, because I never have.',
        'Look, I\'ve hemmed the end. Put your hand behind it. Where\'s your hand? You haven\'t got one! Ha!',
        'Don\'t turn round. He\'s on the terrace. He\'s got his scissors. He\'s got my second curtain on as a WAISTCOAT.',
      ] }, hint: 'Bring Linnet 6 Dawnweave, off the Dawnweaver' },
      { objective: { kind: 'duel', area: 'noon', foe: MUSLIN }, hint: 'Draper-Confiscator Muslin has come for the curtain. Stop him' },
    ],
    complete: [
      'She slept. She SLEPT. Six hours. I sat and watched her do it. I\'d nothing else to do, I\'d sewn everything.',
      'Then she woke up and she was a different baby. Pink and furious. Perfect.',
      'Leave the tree in, won\'t you? It throws a bit of shade, now it\'s up. Nobody has noticed yet. I have.',
    ],
    reward: { orbs: 14, coins: 130, potions: ['clock:b'], also: ['good:dawnweave:3', 'good:compost:10', 'marks:10'] },
  },
  {
    id: 'noon-s-something-dark', area: 'noon', name: 'Something Dark', giver: 'noon-halloran', skill: { id: 'gardening', at: 90 },
    offer: [
      'I kept the observatory for thirty years. Twenty-two of them I have had nothing to look at.',
      'I should like to show somebody the sky before my eyes go entirely. I can\'t. There isn\'t one. But I could show them how it went.',
      'Are there things that shine by themselves, and only where it\'s dark? Small ones? I am told you know about plants.',
    ],
    accept: ['My old friend Ewan used to teach it. He would know what wants to go where. Ask him. He\'s about. Look through things.'],
    stages: [
      { objective: { kind: 'talk', npc: 'noon-ewan', lines: [
        'Stars? He wants to PLANT them? …Mooncaps. That\'s what he means. They light up, if you leave them alone in the dark.',
        'And there is no dark. Except that you have put a tree up, on the east terrace, and a tree has an other side.',
        'I walked through its shade this morning. I could see my own hand. I walked through it eleven times.',
      ] }, hint: 'Ask Ewan Glass, the Clear on the plaza, what shines in the dark' },
      { objective: { kind: 'trade', what: 'craft:compost', count: 1 }, hint: 'Make Compost at a workbench (Crafting 6 or 24), to put in the beds under the tree' },
      { objective: { kind: 'trade', what: 'harvest:mooncap', count: 2 }, hint: 'Harvest 2 Mooncaps. They only grow in shade: plant them beside a Dawnweaver or another tall plant (Gardening 34, 3 hours)' },
      { objective: { kind: 'trade', what: 'giant@light', count: 1 }, hint: 'Grow a giant on Solmara, for the moon: ripe plants of one kind side by side, left alone, join into one' },
      { objective: { kind: 'deliver', npc: 'noon-halloran', item: 'good:leaf2', count: 8, lines: [
        'The caps? No, don\'t pick any more. Leave them lit. Take me over there. …Oh. Oh, look at it.',
        'That one would be Corvus. And you have put Lyra too far left, but so did the sky, some years. And there\'s the moon.',
        'I can see it. Dark, and then a light in it. I\'d forgotten what that does to your chest.',
        'Ah. The Inspector of Clarity. She has seen me looking at the ground and smiling.',
      ] }, hint: 'Bring Old Halloran, by the pool, 8 Thornleaf off the Mooncaps' },
      { objective: { kind: 'duel', area: 'noon', foe: PLAIN }, hint: 'See off Inspector Vitrea Plain before she mows the stars' },
    ],
    complete: [
      'Eleven people came and stood by that tree today, and I told them which was which. One of them was nine.',
      'She asked me where the big one goes when it\'s day. I said, child, I have been waiting twenty-two years for that question.',
      'Take this. It was for long nights at the telescope. I believe I\'m having one.',
    ],
    reward: { orbs: 16, coins: 130, also: ['seed:sunwheel:2', 'seed:mooncap:6', 'good:giantsap:2', 'stone:yield:2', 'marks:15', 'xp:gardening:2500'] },
  },
  {
    id: 'noon-s-unshadowed', area: 'noon', name: 'The Unshadowed', giver: 'noon-candela',
    offer: [
      'I keep His Highness\'s house. Every wall of it is glass. I have washed every pane, every day, for twenty-two years.',
      'He never sits down in it. He walks up and down in the middle, where the light comes from everywhere at once.',
      'You have that look. You will be going in to him. Before you do, go down to the rope, and see what he\'s afraid of.',
    ],
    accept: ['There is a boy there, in a cap. Be quick. Kindler rings at the bell, and it is nearly the bell.'],
    stages: [
      { objective: { kind: 'talk', npc: 'noon-tam', lines: [
        'Mam goes in the Glass at the next bell. Till she\'s Clear, like the two by the gantry. You can see through them.',
        'She cleaned the Glass for six years, before. She says she knows how to make it not work. She says it quiet.',
        'She says it wants LEAVES. I can\'t go near the rope. Kindler shouts.',
      ] }, hint: 'Ask Tam Vell, the boy near the rope, what his mother knows' },
      { objective: { kind: 'deliver', npc: 'noon-orla', item: 'good:leaf5', count: 6, lines: [
        'Sunleaf. Tam told you. Good boy. Listen, quick: this stuff drinks light. It\'s all it does.',
        'I was the one who polished that lens. I\'m still on the list. They\'ll hand me the cloth themselves, before I go in.',
        'One wipe, with this in the cloth. It\'ll look clean as water, and it won\'t so much as toast a bun. Now stand back.',
      ] }, hint: 'Bring Orla Vell, at the front of the rope, 6 Sunleaf. Papyra bears it' },
      { objective: { kind: 'defeat', encounter: 'noon-burning-glass' }, hint: 'Beat Lensman Kindler (Burning Glass), whose Glass has only gone warm' },
      { objective: { kind: 'talk', npc: 'noon-ewan', lines: [
        'Lumen. He was seven when the Heliostat went up. Frightened of his own shadow. It followed him, he said.',
        'His father said a prince must fear nothing. So he had the shadow burnt off him. In the Glass. He was the first.',
        'He didn\'t go Clear. He just never cast a shadow again. He has been alone in the light ever since.',
      ] }, hint: 'Ask Ewan Glass, the Clear, about the Prince' },
      { objective: { kind: 'deliver', npc: 'noon-candela', item: 'good:flax', count: 12, lines: [
        'Flax. For… curtains? For the SOLARIUM? He has not asked for curtains. He would never ask for curtains.',
        'No. He wouldn\'t, would he. I shall hem them tonight. I mean now. I shall have them over my arm when he\'s done.',
        'When his five have been beaten, he will see you. He has asked for his prism to be polished. Twice.',
      ] }, hint: 'Bring Candela Brisk, at the Solarium, 12 Flax (6 minutes a bed). He will want curtains' },
      { objective: { kind: 'prince', prince: 'lumen' }, hint: 'Face Prince Lumen at the Solarium' },
    ],
    complete: [
      'I held them up. I didn\'t say anything. He took one end himself. He had to be shown which way round they go.',
      'He is sitting on the floor of the Solarium looking at his shadow. It has come back. It is rather a small one.',
      'He asked me if it would go away again. I told him no, Highness, they stay. He said "good". Just "good".',
      'Take the stewardship purse, and the crate he had by the door.',
    ],
    reward: { orbs: 16, coins: 170, crate: 'item-common', also: ['seed:noonfire:1', 'good:leaf5:8', 'marks:12', 'xp:gardening:1200'] },
  },
];
