import type { EncounterDef, QuestDef } from '../../../../IslesTypes';
import { GREAT_HEARTH } from './area';

/**
 * The Hearth Court's quests, all out of the ash beds: the first teaches planting, feeding and the bellows, the second lives on them, the third
 * wants a giant, and the last goes up to the Prince.
 */

// ── Who stands in the way ──────────────────────────────────────────────

const TANSY: EncounterDef = {
  id: 'hearth-q-green-duel', court: 'hearth', name: 'Weeding', foeName: 'Weed-Reeve Tansy',
  foeElement: 'nature', difficulty: 1, gimmick: '',
  at: { x: 1690, y: 1448 },
  look: { body: 0x9aa86a, accent: 0x3a4a22, hand: 0xc8b088, hat: 'straw', traits: ['tool', 'satchel'], size: 1.05 },
  challenge: [
    'Flowers, on tithe land, without a flower licence. That makes them weeds.',
    'And I pull weeds. Stand off the bed.',
  ],
  beaten: ['They\'re only flowers. ...They\'re rather nice, aren\'t they.'],
  coins: 30,
};

const GREST: EncounterDef = {
  id: 'hearth-q-cold-hearth-duel',
  court: 'hearth',
  name: 'Counted Coal',
  foeName: 'Coal-Tally Grest',
  foeElement: 'gunpowder',
  difficulty: 1,
  hpMult: 0.9,
  gimmick: '',
  at: { x: 560, y: 1370 },
  look: { body: 0x8a7d74, accent: 0x231f1d, hat: 'cap', traits: ['satchel', 'book', 'brand'], size: 1.1 },
  challenge: [
    'Number Nine has had its last lump. I wrote it down. And here\'s smoke out of Number Nine\'s pot. Funny, that.',
    'If it burns, it\'s the Prince\'s coal. I\'ll have it back out of her grate, lit or not.',
    'Stand aside or go up with it. Coal dust burns lovely when you know how.',
  ],
  beaten: ['Beans. Mark it... "beans". There isn\'t a column for beans. There isn\'t a COLUMN for it.'],
  coins: 30,
};

const SLUICE: EncounterDef = {
  id: 'hearth-q-cistern-duel',
  court: 'hearth',
  name: 'Soaking Fee',
  foeName: 'Water-Bailiff Sluice',
  foeElement: 'water',
  difficulty: 1,
  hpMult: 0.9,
  gimmick: '',
  at: { x: 1330, y: 1340 },
  look: { body: 0x7f8f96, accent: 0x2b3a44, hat: 'tricorn', traits: ['rod', 'satchel', 'brand'], size: 1.15 },
  challenge: [
    'You\'ve put weeds in the Prince\'s cistern. That\'s a soaking fee, and the fee is everything.',
    'Dunmore can\'t pay it? Lovely. Then you can pay for him. Turn out your pockets.',
  ],
  beaten: ['Fine. Fine! Soak what you like. I\'ll say the weeds fell in on their own.'],
  coins: 30,
};

export const HEARTH_QUESTS: QuestDef[] = [
  // ── 1. The ash beds, from nothing ───────────────────────────────────
  {
    id: 'hearth-s-green', area: 'hearth', name: 'Something Green', giver: 'hearth-marta',
    offer: [
      'Those ash beds by the cistern were my lad\'s. He said ash grows better than mud. Nobody\'s touched them since.',
      'Fenn snuffs lamps for the Prince now. He won\'t look at them. I can\'t stop looking at them.',
      'Would you put something in? I\'d show you how. He showed me, and then he showed me again.',
    ],
    accept: [
      'Start with Flax. You\'ve two seeds in your pocket already. Everyone has. Nobody knows why.',
      'Stand at a bed, press E, pick the seed. It wants six minutes and no conversation.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'harvest:flax', count: 3 }, hint: 'Grow and pick 3 Flax in the ash beds (the seed stall sells more)' },
      { objective: { kind: 'trade', what: 'harvest:cinderbean', count: 1 }, hint: 'Grow a Cinder Bean. The stall has the seed, and the plant bears feed' },
      { objective: { kind: 'trade', what: 'fed', count: 2 }, hint: 'Plant anything, then dig the feed into it while it grows, twice' },
      {
        objective: {
          kind: 'talk', npc: 'hearth-pim',
          lines: [
            'The bellows? That\'s my other job! Captain says the beds don\'t count as a fire so nobody has to be paid.',
            'Press when the needle\'s in the bright bit. Do it right and the whole garden hurries up at once.',
            'Plant ALL the beds first, though. I did it for one flax once. One! I was so tired.',
          ],
        },
        hint: 'Ask Pim the climbing boy, by the stair, how the bellows work',
      },
      { objective: { kind: 'trade', what: 'stoke', count: 6 }, hint: 'Land 6 good pumps on the bellows while something is growing (Gardening 3)' },
      { objective: { kind: 'duel', area: 'hearth', foe: TANSY }, hint: 'Send Weed-Reeve Tansy away from the ash beds' },
    ],
    complete: [
      'Blue ones, and beans up the sticks. He\'d have had them all named by now.',
      'I told Fenn. He said "good". Then he asked which beds. He never asks anything.',
      'Keep planting, will you? Take these. A garden eats seed.',
    ],
    reward: { orbs: 4, coins: 40, potions: ['grow:l'], also: ['seed:cinderbean:4', 'seed:ashbloom:2'] },
  },

  // ── 2. Fuel nobody counts ───────────────────────────────────────────
  {
    id: 'hearth-s-cold', area: 'hearth', name: 'A Hearth Gone Cold', giver: 'hearth-sorrel',
    offer: [
      'Oh! You\'re not a tithe-man. Thank the ash. Dear, my fire\'s down to one sulking coal.',
      'I can\'t buy more. Every lump on this isle is counted, and mine have all been counted out.',
      'But nobody counts beans. Cinder Beans, dried in the pod. My mother burned them in the bad winter.',
    ],
    accept: [
      'Three plants of them would see me past the tithe count. And a bit of Cinderleaf to start it off.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'harvest:cinderbean', count: 3 }, hint: 'Grow and pick 3 Cinder Beans in the ash beds' },
      {
        objective: {
          kind: 'deliver', npc: 'hearth-sorrel', item: 'good:leaf1', count: 4,
          lines: [
            'Oh, smell that. That\'s my mother\'s kitchen. That\'s the whole bad winter, that is.',
            'Now I need somebody who can light it from nearly nothing. There\'s only the one boy can do that.',
          ],
        },
        hint: 'Bring Sorrel 4 Cinderleaf for kindling (Cinder Beans and Ashbloom bear it)',
      },
      {
        objective: {
          kind: 'talk', npc: 'hearth-pim',
          lines: [
            'Sorrel\'s fire? Number Nine? I know that flue. It draws crooked, you have to blow from the left.',
            'BEANS? You want me to light BEANS? That\'s the best thing anyone\'s ever asked me.',
            'Only, Coal-Tally Grest\'ll see the smoke and he\'ll want to know whose coal it is. Don\'t let him in the door.',
          ],
        },
        hint: 'Ask Pim, by the stair, to light Sorrel\'s fire',
      },
      { objective: { kind: 'duel', area: 'hearth', foe: GREST }, hint: 'Stop Coal-Tally Grest at Sorrel\'s door' },
      { objective: { kind: 'trade', what: 'stoke', count: 10 }, hint: 'Cover Pim\'s shift: land 10 good pumps on the garden bellows' },
      {
        objective: {
          kind: 'talk', npc: 'hearth-pim',
          lines: [
            'You did my shift? All of it? I was on Sorrel\'s roof. It\'s brilliant up there. You can see the SEA.',
            'Captain Mottle saw me and docked four days. One for the lighting, three for the looking.',
            'Could you tell him about it? With your fists?',
          ],
        },
        hint: 'Tell Pim the bellows are done',
      },
      { objective: { kind: 'defeat', encounter: 'hearth-soot-season' }, hint: 'Beat Sweep-Captain Mottle (Soot Season) on the cross street' },
    ],
    complete: [
      'Pim came down MY chimney, the little monkey. Blew once. Look at it go.',
      'A tithe-man stopped at the window and sniffed. "Supper, madam?" he says. I said yes. I said it was beans.',
      'Pim left you something out of his secret tin. He says it makes you run fast. And these are from me.',
    ],
    reward: { orbs: 5, coins: 40, potions: ['speed:l'], also: ['keep:feed:4', 'good:leaf1:5'] },
  },

  // ── 3. A giant, for paper ───────────────────────────────────────────
  {
    id: 'hearth-s-ledger', area: 'hearth', name: 'Cooked Books', giver: 'hearth-varnaby',
    requires: { questDone: 'hearth-s-cold' }, skill: { id: 'gardening', at: 10 },
    offer: [
      'You know how to keep your mouth shut. Sorrel said so, at length. Listen. I have a confession and an errand.',
      'I have been marking cold hearths as "paid". Thirty-one of them. The receipts to prove it do not exist.',
      'The audit is soon. I can forge any hand in this town, but not paper. Crown paper is counted by the sheet.',
    ],
    accept: [
      'Flax makes paper. You grow flax. I have said nothing, and you have heard nothing. Twelve stems of it.',
      'Wick has water, a flat stone and no love for the Prince. Take it to him.',
    ],
    stages: [
      {
        objective: {
          kind: 'deliver', npc: 'hearth-wick', item: 'good:flax', count: 12,
          lines: [
            'Paper, is it? I soak it, I beat it, I lay it on the stone. My gran made sails that way. Paper\'s thin sail.',
            'Ah. Trouble. Here\'s Sluice. He\'s seen me put something in the Prince\'s water.',
          ],
        },
        hint: 'Take 12 Flax to Wick at the cistern',
      },
      { objective: { kind: 'duel', area: 'hearth', foe: SLUICE }, hint: 'Refuse Water-Bailiff Sluice his fee by the cistern' },
      { objective: { kind: 'trade', what: 'harvest:ashbloom', count: 2 }, hint: 'Grow and pick 2 Ashblooms for ink (feed and the bellows hurry them)' },
      {
        objective: {
          kind: 'talk', npc: 'hearth-varnaby',
          lines: [
            'Ashbloom brown. The very shade of a tithe receipt. I could weep. I shan\'t, it smudges.',
            'One more thing. The ledger itself. Its pages are a yard wide, and no stem of flax is a yard wide.',
            'Unless it is a big one. Put the same plant in beds side by side. Sometimes two of them become one.',
          ],
        },
        hint: 'Show Varnaby the ink at the tithe office',
      },
      { objective: { kind: 'trade', what: 'giant@fire', count: 1 }, hint: 'Grow a giant: fill beds side by side with one plant, and pick them when ripe' },
      {
        objective: {
          kind: 'talk', npc: 'hearth-hessa',
          lines: [
            'That\'s one page? I\'ve slept in smaller beds. Hold it flat while I stamp it.',
            'There. A brand on every one, and I hated each of them. Only Ostra keeps a copy of every brand she\'s issued.',
            'She counts them on a quiet evening. I\'d make sure she doesn\'t get one.',
          ],
        },
        hint: 'Have Hessa stamp the pages at her forge on the cross street',
      },
      { objective: { kind: 'defeat', encounter: 'hearth-three-brands' }, hint: 'Beat Brandwright Ostra (Three Brands) before she checks her copies' },
    ],
    complete: [
      'Ostra\'s copies? Burned in her own forge, during your... discussion. What a terrible accident.',
      'Thirty-one families. None of them will ever thank you, because none of them must ever know. I thank you.',
      'This seed was in the evidence drawer. It grows on fights. You seem to have those about you.',
    ],
    reward: { orbs: 6, coins: 50, also: ['seed:emberthirst:1', 'seed:emberpepper:2', 'marks:3'] },
  },

  // ── 4. The Prince ───────────────────────────────────────────────────
  {
    id: 'hearth-s-flame', area: 'hearth', name: 'The Kept Flame', giver: 'hearth-embry',
    requires: { courtReady: 'hearth' },
    offer: [
      'Five champions. All of them. I\'ve been watching from the stair. So has the Prince.',
      'Before you go in: the Great Hearth, on this terrace. Go and stand in front of it.',
      'It\'s the first fire the King ordered kept. Every tithe in this town comes back to that one.',
    ],
    accept: [
      'Look at it. Then come and tell me it\'s wrong to want one thing put in it that nobody was made to give.',
    ],
    stages: [
      { objective: { kind: 'visit', area: 'hearth', at: { x: GREAT_HEARTH.x, y: GREAT_HEARTH.y + 70 }, r: 90, label: 'The Great Hearth' }, hint: 'Stand before the Great Hearth on the upper terrace' },
      { objective: { kind: 'trade', what: 'harvest:ashbloom', count: 1 }, hint: 'Grow one Ashbloom in the ash beds and pick it' },
      {
        objective: {
          kind: 'deliver', npc: 'hearth-embry', item: 'good:leaf1', count: 6,
          lines: [
            'I put it in. Six leaves. It went up green for a second. I\'ve watched that fire for nineteen years.',
            'Never seen it do that. Never seen anybody GIVE it anything.',
            'Marta should hear. It was her boy\'s garden. Then the manor.',
          ],
        },
        hint: 'Bring Captain Embry 6 Cinderleaf for the Great Hearth',
      },
      {
        objective: {
          kind: 'talk', npc: 'hearth-marta',
          lines: [
            'In the Great Hearth? One of ours? Oh, he\'ll be unbearable. He\'ll be my Fenn again.',
            'You go up to that manor and you tell the Prince it burned better for being asked.',
          ],
        },
        hint: 'Tell Marta, by the ash beds, where the flower went',
      },
      { objective: { kind: 'prince', prince: 'kindle' }, hint: 'Face Prince Kindle at the manor' },
    ],
    complete: [
      'He yielded. I heard it through the door. "Then let them keep their own." That\'s what he said.',
      'The watch is yours if you ever want it. You won\'t. Take this instead. And my thanks. And my oath.',
    ],
    reward: { orbs: 6, coins: 100, crate: 'treasure-rare', also: ['seed:brandroot:1', 'stone:luck:1'] },
  },
];
