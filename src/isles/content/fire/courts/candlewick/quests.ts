import type { EncounterDef, QuestDef } from '../../../../IslesTypes';
import { ENC_HIVE, ENC_VIGIL } from './encounters';

/**
 * Candlewick's quests, out of the wax beds and the two wild hives: a wick and its wax, a queen who will not go home, a candle for a thousand
 * people, and (once Tallow is out) a flower for each name the old sexton kept.
 */

export const NPC = {
  cerelle: 'candlewick-cerelle',
  bettony: 'candlewick-bettony',
  pip: 'candlewick-pip',
  wenna: 'candlewick-wenna',
  hob: 'candlewick-hob',
  marisol: 'candlewick-marisol',
  snuff: 'candlewick-snuff',
  jack: 'candlewick-gutterjack',
  plum: 'candlewick-plum',
} as const;

export const Q_WICK = 'candlewick-s-wick';
export const Q_HIVE = 'candlewick-s-hive';
export const Q_NAVE = 'candlewick-s-nave';
export const Q_LEDGER = 'candlewick-s-ledger';

/** Where Pip's family candle stands on Wick Street: the area paints this house. */
export const PIP_HOUSE = { x: 470, y: 640 };

// ── Who stands in the way ──────────────────────────────────────────────

const RULE: EncounterDef = {
  id: 'candlewick-inch-tax-duel', court: 'candlewick', name: 'Short Measure',
  foeName: 'Inchwarden Rule', foeElement: 'justice', difficulty: 3, gimmick: '',
  at: { x: 560, y: 742 },
  look: { body: 0xf0e0c0, accent: 0x8a1a22, hat: 'tophat', traits: ['cane', 'book'], size: 1.1 },
  challenge: [
    'Tallowby house. Guttered at the last bell — I wrote it down. A relit wick is a new wick, and new wicks are taxed.',
    'Unlicensed braid, unpaid inch. The family walks up the hill at dawn. Stand aside, or be measured too.',
  ],
  beaten: ['Fine. Burning... within tolerance. I will amend the ledger. Do not tell the Prince I can be amended.'],
  coins: 50,
};

const SECK: EncounterDef = {
  id: 'candlewick-what-the-pond-keeps-duel', court: 'candlewick', name: 'Hot Iron',
  foeName: 'Brander Seck', foeElement: 'metal', difficulty: 3, gimmick: '',
  at: { x: 862, y: 1214 },
  look: { body: 0x9a8a7a, accent: 0x3a3a44, hat: 'helmet', traits: ['brand', 'tool'], size: 1.15 },
  challenge: [
    'Fresh tallow, and no grey in it. I can smell unbranded wax from Drip Square.',
    'Give it here. Every candle in Candlewick wears the King\'s mark, and I\'m the one who puts it there.',
  ],
  beaten: ['Iron\'s gone cold. Keep your white wax. I never smelled it.'],
  coins: 50,
};

const PANE: EncounterDef = {
  id: 'candlewick-smaller-hive-duel', court: 'candlewick', name: 'Bell Jar',
  foeName: 'Glasswarden Pane', foeElement: 'crystal', difficulty: 3, gimmick: 'candlewick-hive',
  at: { x: 2290, y: 1100 },
  look: { body: 0xd8ecf4, accent: 0x6a8aa8, hat: 'goggles', traits: ['apron', 'tool'], size: 1.05, eye: 0x9ad8ff },
  challenge: [
    'Royal queens, royal glass, royal wax. Every pane on this rack is signed for. So is every bee.',
    'The beekeeper wants them back? He can file with the palace. You can file with me.',
  ],
  beaten: ['My panes! Listen to them go. That sound will be in my ears all winter.'],
  coins: 50,
};

const FUMEL: EncounterDef = {
  id: 'candlewick-long-live-duel', court: 'candlewick', name: 'Smoked Out', foeName: 'Smoker-Sergeant Fumel',
  foeElement: 'gas', difficulty: 3, gimmick: '',
  at: { x: 1900, y: 660 },
  look: { body: 0x8a8a7a, accent: 0x3a3a2a, hat: 'hood', traits: ['mask', 'tool'], size: 1.1 },
  challenge: [
    'A loose queen, out of palace glass, and nobody\'s smoked her yet. Untidy.',
    'I\'ve a full can and a quiet afternoon. You first.',
  ],
  beaten: ['Can\'s empty. And there\'s one in my hood. Get it out. Get it OUT.'],
  coins: 50,
};

const CUSTARD: EncounterDef = {
  id: 'candlewick-honeyed-wick-duel', court: 'candlewick', name: 'Bake-Off', foeName: 'Pastry-Knight Custard',
  foeElement: 'gum', difficulty: 3, gimmick: '',
  at: { x: 1720, y: 880 },
  look: { body: 0xf4dca0, accent: 0xc05a5a, hat: 'helmet', traits: ['apron', 'tool'], size: 1.2 },
  challenge: [
    'The palace bakes with sugar. Honey is for people who cannot afford sugar.',
    'If the street smells that loaf, nobody will buy a palace bun again. Surrender the comb.',
  ],
  beaten: ['May I... may I have a slice? A small one. Tell nobody.'],
  coins: 50,
};

const SMOTHER: EncounterDef = {
  id: 'candlewick-smoke-in-the-nave-duel', court: 'candlewick', name: 'Snuffer\'s Hood',
  foeName: 'Acolyte Smother', foeElement: 'shadow', difficulty: 3, gimmick: '',
  at: { x: 1080, y: 522 },
  look: { body: 0x4a4250, accent: 0x1a1a22, hat: 'hood', traits: ['lantern'], size: 0.95, eye: 0xc8b8ff },
  challenge: [
    'That candle is for the King\'s enemies. It goes in the ash-pit, not in the nave.',
    'Old Snuff has gone soft. I have not. Stand away from the wick, or I put you out too.',
  ],
  beaten: ['The snuffer is... heavier than he said. Light it. I will not stop counting either, now.'],
  coins: 50,
};

const QUIRE: EncounterDef = {
  id: 'candlewick-ledger-of-wicks-duel', court: 'candlewick', name: 'Struck from the Rolls',
  foeName: 'Tallyman Quire', foeElement: 'paper', difficulty: 3, gimmick: '',
  at: { x: 880, y: 508 },
  look: { body: 0xf2ead6, accent: 0x3a2a1a, hat: 'cap', traits: ['glasses', 'book'], size: 1 },
  challenge: [
    'Every knot is a name, and every name is a line in my rolls with my seal beside it.',
    'The Prince is gone. My handwriting is not. Those knots go in the fire before anyone reads them aloud.',
  ],
  beaten: ['Read them, then. Read my name too. I suppose it belongs up there with theirs.'],
  coins: 50,
};

export const CANDLEWICK_QUESTS: QuestDef[] = [
  // ── 1. One wick and its wax ─────────────────────────────────────────
  {
    id: Q_WICK, area: 'candlewick', name: 'The Inch-Tax', giver: NPC.pip,
    offer: [
      'Our house is guttering. The wick\'s drowned in its own wax and Mum can\'t get it to take.',
      'The Inchwardens come round at dawn with their rods. A house that\'s gone out gets marched up the hill.',
      'We can\'t buy a wick, they\'re all measured. But you could GROW one! Nobody measures flax!',
    ],
    accept: [
      'The seed stall\'s right by the beds. Blue flowers! Then Mother Cerelle braids it, if you ask her rudely enough.',
      'And hurry. Inchwarden Rule does our street first, and he never comes late.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'harvest:flax', count: 2 }, hint: 'Grow and pick 2 Flax in the wax beds by the apiary' },
      {
        objective: {
          kind: 'deliver', npc: NPC.cerelle, item: 'good:flax', count: 4, lines: [
            'Home-grown, is it? Somebody has been gardening without a measure. Give it here.',
            'Tallowby boy\'s house. Hm. Hold still while I braid. Three strands, a twist for luck.',
            'A wick\'s no good dry, mind. It wants dipping. Two combs from Hob\'s wild hives, and take them to Marisol.',
          ],
        },
        hint: 'Bring 4 Flax to Mother Cerelle at the chandlery',
      },
      { objective: { kind: 'trade', what: 'comb', count: 3 }, hint: 'Cut 3 combs from the hives by the wax beds. Stop when they hum' },
      {
        objective: {
          kind: 'deliver', npc: NPC.marisol, item: 'good:comb', count: 2, lines: [
            'Wild comb. Look how white. Nobody has ever put an iron on these bees.',
            'The King\'s wax goes grey where the brand goes in. This won\'t. So this one never has to answer to him.',
            'It also smells lovely for about half a mile. I should have mentioned that first. Here he comes.',
          ],
        },
        hint: 'Take 2 Brand Comb to Marisol at the wax pond',
      },
      { objective: { kind: 'duel', area: 'candlewick', foe: SECK }, hint: 'Keep Brander Seck\'s iron off the white wick, east of the wax pond' },
      { objective: { kind: 'duel', area: 'candlewick', foe: RULE }, hint: 'Stop Inchwarden Rule on Wick Street, by the leaning house' },
    ],
    complete: [
      'It took! And you saw off Inchwarden Rule! Mum watched from the window. She\'s crying, but the good kind.',
      'It\'s burning WHITE. He came and looked at it and he couldn\'t find anything to write down.',
      'He can come back with his rod all he likes now. We\'re burning just exactly right.',
    ],
    reward: { orbs: 5, coins: 60, also: ['seed:candlelily:2', 'good:comb:2'] },
  },

  // ── 2. The queens ───────────────────────────────────────────────────
  {
    id: Q_HIVE, area: 'candlewick', name: 'Queen of a Smaller Hive', giver: NPC.hob,
    offer: [
      'Listen to my towers. Hear that pitch? That\'s a hive without a queen.',
      'The Prince wanted royal wax. So his apiarist took the queens. All of them. Behind the palace, in glass boxes.',
      'Hum\'s guarding the yard for him. Nobody gets round the back while Hum\'s on their feet.',
    ],
    accept: [
      'Hum knows bees better than I do. Don\'t stand still near the skeps and you\'ll be all right.',
    ],
    stages: [
      { objective: { kind: 'defeat', encounter: ENC_HIVE }, hint: 'Defeat Apiarist Hum in the apiary' },
      {
        objective: {
          kind: 'deliver', npc: NPC.hob, item: 'potion-heal', count: 1, lines: [
            'I got a look over the wall while you two were at it. Oh, my girls. Months without a flower.',
            'A drop of this in every feeding dish. They\'ll be strong enough to fly by the time somebody breaks the glass.',
            'The palace keeps a Glasswarden on that rack. Pane, she\'s called. She won\'t open it for asking.',
          ],
        },
        hint: 'Bring Hob a Heal Potion for the queens (any workbench makes one, or Mother Cerelle sells them)',
      },
      { objective: { kind: 'duel', area: 'candlewick', foe: PANE }, hint: 'Break Glasswarden Pane\'s hold on the queens, behind the palace' },
      { objective: { kind: 'trade', what: 'harvest', count: 4 }, hint: 'Grow and pick any 4 plants in the wax beds, so they have flowers to come home to' },
      {
        objective: {
          kind: 'talk', npc: NPC.hob, lines: [
            'Four came home. The fifth went next door. She\'s moved into the wild hives and thrown the old lot out.',
            'She\'s not cruel. She\'s just been in a box. Keep cutting after they hum and she\'ll come out and discuss it.',
            'Tell her she\'s safe now. She\'ll be hitting you, so say it loudly.',
          ],
        },
        hint: 'Go back to Hob by the hives',
      },
      { objective: { kind: 'trade', what: 'queen', count: 1 }, hint: 'Cut comb through a hum until the queen comes out, and beat her' },
      { objective: { kind: 'duel', area: 'candlewick', foe: FUMEL }, hint: 'Drive Smoker-Sergeant Fumel off the wild hives' },
    ],
    complete: [
      'She came by after. Sat on my hat a while. I think we understand each other.',
      'Hear that? Right pitch. Every tower. I\'d forgotten it was that low.',
      'Here. A big one, stirred up with jelly from the queens themselves. It\'ll mend nearly anything.',
    ],
    reward: { orbs: 7, coins: 70, potions: ['heal:g'], crate: 'treasure-common', also: ['good:jelly:1', 'seed:honeywick:1'] },
  },

  // ── 3. The great candle ─────────────────────────────────────────────
  {
    id: Q_NAVE, area: 'candlewick', name: 'Smoke in the Nave', giver: NPC.wenna,
    requires: { questDone: Q_WICK }, skill: { id: 'gardening', at: 14 },
    offer: [
      'The Taper Cathedral used to hold a thousand flames. Each one somebody\'s prayer.',
      'Now the Vigil-Keeper walks the nave at night and pinches out every taper not lit for the King.',
      'One taper can be pinched. So I thought, one candle. As wide as the nave. Let her try to pinch that.',
      'I am told you are good with bees.',
    ],
    accept: [
      'She keeps her vigil on the steps. Be gentle with her, if you can. She was not always like this.',
    ],
    stages: [
      { objective: { kind: 'defeat', encounter: ENC_VIGIL }, hint: 'Defeat Vigil-Keeper Amonet on the cathedral steps' },
      { objective: { kind: 'trade', what: 'bees', count: 3 }, hint: 'Lead a swarm out of a hive, and walk it past 3 growing plants. Do not run' },
      { objective: { kind: 'trade', what: 'comb', count: 8 }, hint: 'Cut 8 combs (the hives refill, and faster while a Candle Lily grows here)' },
      { objective: { kind: 'duel', area: 'candlewick', foe: CUSTARD }, hint: 'See off Pastry-Knight Custard, who wants the comb, on the Gilt Road' },
      {
        objective: {
          kind: 'deliver', npc: NPC.marisol, item: 'good:comb', count: 6, lines: [
            'For the nave? All of this is ONE candle? I\'m going to need to use the pond.',
            'I\'ll pour it tonight. It\'ll have half the street\'s old candle ends in it. That\'s the point, isn\'t it.',
            'Ask old Snuff where the nave drains. He knows that floor better than anybody living.',
          ],
        },
        hint: 'Bring 6 Brand Comb to Marisol at the wax pond',
      },
      {
        objective: {
          kind: 'talk', npc: NPC.snuff, lines: [
            'A great candle. For the ones who were snuffed. Amonet gave the order. It was me who snuffed them.',
            'Forty years I have carried a snuffer in this nave. Tell the Canoness I am sorry. Tell her I kept count.',
            'But mind my acolyte, Smother. I taught him the snuffer. He still thinks the order stands.',
          ],
        },
        hint: 'Ask Old Snuff, the sexton, about the nave',
      },
      { objective: { kind: 'duel', area: 'candlewick', foe: SMOTHER }, hint: 'Keep Acolyte Smother off the great candle, on Taper Row by the cathedral' },
    ],
    complete: [
      'Snuff? Old Snuff did it? Oh, the poor old fool.',
      'It took eleven of us to light it. It is lopsided and enormous, and the smoke is gold.',
      'He kept count, you say. Then perhaps one day he can read us the names.',
    ],
    reward: { orbs: 7, coins: 80, potions: ['mead:l'], also: ['seed:everwick:1', 'marks:3'] },
  },

  // ── 4. The names ────────────────────────────────────────────────────
  {
    id: Q_LEDGER, area: 'candlewick', name: 'The Ledger of Wicks', giver: NPC.snuff,
    requires: { prince: 'tallow' }, skill: { id: 'gardening', at: 18 },
    offer: [
      'For every candle I snuffed, I kept the wick. Tied a knot in it for the name. I have them all in this coat.',
      'Now the Prince is out, I would like the Canoness to have them. Every name.',
      'But not bare string. They ought to have something growing with them. Something that is still lit.',
    ],
    accept: [
      'My wife grew it. Ash outside, flame in the middle. No stall sells it. It comes up between two others.',
      'Ashbloom on one side, Candle Lily on the other, an empty bed in between. Then you wait, and hope.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: NPC.wenna, lines: [
            'Ember Lilies? He told you about those? He has not said her name to anyone in twenty years.',
            'Leave a bed empty between the two. And lead the bees to one of them, if you can. It helps. She always did.',
          ],
        },
        hint: 'Ask Canoness Wenna about the flower',
      },
      { objective: { kind: 'trade', what: 'harvest:emberlily', count: 1 }, hint: 'Cross an Ashbloom and a Candle Lily with an empty bed between them, and pick the Ember Lily' },
      {
        objective: {
          kind: 'deliver', npc: NPC.snuff, item: 'potion-mead', count: 1, lines: [
            'Mead. Good. I have counted for forty years sober, and I cannot say them out loud sober.',
            'Agnes. That was the first one. Agnes Tallowby. ...There. Pour me another and write this down.',
          ],
        },
        hint: 'Bring Old Snuff a Mead Potion (4 Brand Comb at any workbench, Crafting 15)',
      },
      { objective: { kind: 'trade', what: 'comb', count: 10 }, hint: 'Cut 10 combs, for a taper under every knot' },
      {
        objective: {
          kind: 'talk', npc: NPC.wenna, lines: [
            'Hundreds of knots, and he has said every one of them. We will hang them from the nave with a taper under each.',
            'Not for the King. For them. And her lily in the middle.',
            'But someone else kept count too. Tallyman Quire wrote the tax rolls. He is on the steps now.',
          ],
        },
        hint: 'Give the knots to Canoness Wenna',
      },
      { objective: { kind: 'duel', area: 'candlewick', foe: QUIRE }, hint: 'Stop Tallyman Quire from burning the knotted wicks (cathedral steps)' },
    ],
    complete: [
      'You stopped Quire on the steps? Good. Let him hear every name read out.',
      'She is hanging them now. I can hear her reading the knots like beads.',
      'Forty years of counting. I think I may sleep tonight.',
    ],
    reward: { orbs: 9, coins: 120, crate: 'treasure-rare', also: ['stone:yield:1', 'good:jelly:1', 'marks:5'] },
  },
];
