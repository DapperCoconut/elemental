import type { Pt, QuestDef } from '../../../../IslesTypes';
import { ENC_BAD_DREAM } from './encounters';
import { GLUMM, GRIMSBY, MUMM, PHIAL } from './foes';

/**
 * The Slumber Court's side stories: a child who wants a proper pillow for her becalmed mother; a lamplighter who
 * notices that the Dimming Order does not say beans; an old angler whose trees have caught the lake's nightmares;
 * and, once Reverie is down, a bellringer who wants to ring the lullaby bell the other way, just once.
 */

export const NPC = {
  eiderdown: 'slumber-eiderdown',
  pip: 'slumber-pip',
  wick: 'slumber-wick',
  fennick: 'slumber-fennick',
  lull: 'slumber-lull',
  coverlet: 'slumber-coverlet',
  tolly: 'slumber-tolly',
  abelard: 'slumber-abelard',
} as const;

export const Q_BREATHS = 'slumber-s-breaths';
export const Q_LAMPS = 'slumber-s-lamps';
export const Q_PIKE = 'slumber-s-pike';
export const Q_BELL = 'slumber-s-bell';

export const LAMPLESS_LAMPS: Pt[] = [{ x: 1845, y: 930 }, { x: 2030, y: 1116 }, { x: 2240, y: 1306 }, { x: 2276, y: 1528 }];

/** Slumber is a gardeners' court, and its garden is good at trees: things that are allowed to lie about. */
export const SLUMBER_QUESTS: QuestDef[] = [
  {
    id: Q_BREATHS, area: 'slumber', name: 'Counting Breaths', giver: NPC.pip,
    offer: [
      'My mam\'s on bed nine. Becalmed since the thaw. I count her breaths every night, on my slate.',
      'At first it was eleven a minute. Last week, nine. Tonight it was seven. I counted three times.',
      'Sister Coverlet says it\'s her pillow. They all get a court pillow, and a court pillow is a folded sack.',
      'Mother Eiderdown makes good ones. I asked what they cost. I\'d rather not say what she said. She was very kind.',
    ],
    accept: ['Ask her what goes in one. If we bring what goes in one, it\'s only sewing.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: NPC.eiderdown,
          lines: [
            'For bed nine? Oh, bless her. I can\'t give them away. The meter-man counts my stock. He can\'t count yours.',
            'Briar-silk for the case. The bush grows in the court garden, up behind the Belfry. The stall sells the seed.',
            'Beans first, though. A cinder bean is done in ten minutes and it gives you feed, and feed hurries a briar on.',
          ],
        },
        hint: 'Ask Mother Eiderdown what goes into a proper pillow',
      },
      { objective: { kind: 'trade', what: 'harvest:cinderbean', count: 2 }, hint: 'Grow and harvest 2 Cinder Beans in the garden behind the Belfry' },
      { objective: { kind: 'trade', what: 'fed', count: 1 }, hint: 'Give feed to a growing plant' },
      { objective: { kind: 'trade', what: 'harvest:silkbriar', count: 2 }, hint: 'Grow and harvest 2 Silk Briars' },
      {
        objective: {
          kind: 'talk', npc: NPC.eiderdown,
          lines: [
            'Look at that, it spins itself. Give me a minute. There. I\'ve put her name on it, so nobody can requisition it.',
            'Tuck it under her and step back. People on a good pillow tend to sigh.',
          ],
        },
        hint: 'Bring the briar-silk to Mother Eiderdown',
      },
      {
        objective: {
          kind: 'talk', npc: NPC.pip,
          lines: [
            'She sighed! Eleven. ELEVEN a minute. And then he came round with his cart, and he looked at the needle.',
            'He said, "More to spare, then," and he corked THREE. Her debt\'s been paid since Lady Day. It\'s on the slate.',
            'So I took them off his cart. All three. I am hiding behind you now. Is that all right?',
          ],
        },
        hint: 'See how Pip\'s mother sleeps on it',
      },
      { objective: { kind: 'duel', area: 'slumber', foe: PHIAL }, hint: 'Have it out with Night-Collector Phial on Hushing Way' },
    ],
    complete: [
      'I uncorked them at her bedside, one at a time, right under her nose like smelling salts.',
      'Fourteen a minute. FOURTEEN. She said my name. In her sleep, but she said it. I wrote it down.',
    ],
    reward: { orbs: 6, coins: 60, also: ['seed:silkbriar:3', 'keep:feed:3'] },
  },
  {
    id: Q_LAMPS, area: 'slumber', name: 'Lights Low', giver: NPC.wick,
    offer: [
      'The Dimming Order, by the Prince\'s seal: every lamp in the court hooded to a hair. A lit lamp wakes a sleeper.',
      'And now Lampless Row is to go out altogether. People breathe least of all in the pitch dark.',
      'My mother sleeps on that row. She has been afraid of the dark since she was four.',
      'But I have read the order through, and it says lamps. It says lamps eleven times. It does not say beans.',
    ],
    accept: ['Cinder beans. A ripe one glows like the end of a poker till morning. I want the row hung with them.'],
    stages: [
      { objective: { kind: 'trade', what: 'harvest:cinderbean', count: 4 }, hint: 'Grow and harvest 4 Cinder Beans to hang on Lampless Row' },
      {
        objective: {
          kind: 'talk', npc: NPC.coverlet,
          lines: [
            'You did that? Every needle on the row came up off the red at once. I watched it from here.',
            'Old Mrs Wick turned over. She has not turned over in two years. She was smiling at a vegetable.',
            'The Snuffer has heard. He is coming down the row with his cap on his pole, looking for the lamp.',
          ],
        },
        hint: 'Ask Sister Coverlet on the Long Ward how the sleepers took it',
      },
      { objective: { kind: 'duel', area: 'slumber', foe: GRIMSBY }, hint: 'Stop Snuffer Grimsby at the bottom of Lampless Row' },
      {
        objective: {
          kind: 'talk', npc: NPC.lull,
          lines: [
            'You have lit the row, so now we can all see who walks it. A woman with a black glass lantern. Every night.',
            'Mara. She sells the Prince nightmares by the yard. A frightened sleeper breathes small, and that suits him.',
            'Pillow poplar over the bed keeps a bad dream off. Grow me one. Then go and break that lantern.',
          ],
        },
        hint: 'Talk to Dreamwright Lull at the booth by the Long Ward',
      },
      { objective: { kind: 'trade', what: 'harvest:pillowpoplar', count: 1 }, hint: 'Grow and harvest a Pillow Poplar. Trees grow a third faster here' },
      { objective: { kind: 'defeat', encounter: ENC_BAD_DREAM }, hint: 'Beat Dreadmonger Mara on Lampless Row (Bad Dream)' },
    ],
    complete: [
      'A whole street lit by beans. I am to be reprimanded. I am going to frame the reprimand.',
      'Mother sleeps with her hand out of the covers now. Toward the light. Like a cat in a sunbeam.',
    ],
    reward: { orbs: 8, coins: 75, also: ['seed:pillowpoplar:1', 'good:heartwood:3'] },
  },
  {
    id: Q_PIKE, area: 'slumber', name: 'What the Pike Ate', giver: NPC.fennick, skill: { id: 'gardening', at: 30 },
    offer: [
      'Forty years I fished that lake. Then I planted trees, because a man is supposed to fall asleep under a tree.',
      'But they drink from the lake, and dreams roll down into it. The carp eat the sweet ones. The pike eat the bad.',
      'Something down there is leaking nightmares faster than any pike can eat. And now my trees have them.',
      'The little oak screamed on Tuesday. In oak. It goes on for about an hour.',
    ],
    accept: ['Fetch Lull\'s opinion. Lull can read a dream off anything that sleeps. I see no reason that stops at people.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: NPC.lull,
          lines: [
            'I have never put the trumpet to a tree. Hush... oh. Oh, that is not the tree\'s dream at all.',
            'A man at the bottom of the lake with a split sack of corked dreams round his neck. A collector. Glumm.',
            'Drowsebell to settle the roots. And squash any grubs. In this town, that is what a nightmare hatches into.',
          ],
        },
        hint: 'Ask Dreamwright Lull what the trees are dreaming',
      },
      { objective: { kind: 'trade', what: 'harvest:drowsebell', count: 1 }, hint: 'Grow and harvest a Drowsebell' },
      { objective: { kind: 'trade', what: 'grub', count: 2 }, hint: 'Squash 2 Greedy Grubs in any garden. Lure Leaf brings them' },
      { objective: { kind: 'trade', what: 'harvest:dreamrose', count: 1 }, hint: 'Harvest a Dreamrose: it may come up between Drowsebell and Silk Briar' },
      {
        objective: {
          kind: 'talk', npc: NPC.fennick,
          lines: [
            'A dreamrose. I have only ever seen the one, and I don\'t remember it. Scatter the petals on the water. So.',
            'There. Something has stopped leaking. And something else has sat up. South shore. He looks very put out.',
          ],
        },
        hint: 'Bring the Dreamrose to Old Fennick',
      },
      { objective: { kind: 'duel', area: 'slumber', foe: GLUMM }, hint: 'Face Glumm the Lake-Sleeper on the south shore of the Lake of Nod' },
    ],
    complete: [
      'The whole lake is fizzing! Dreams going home, uphill, all the way to the beds. I have never seen the like.',
      'And the little oak slept right through. I sat up with it. I know that is silly. Here, for your trouble.',
    ],
    reward: { orbs: 8, coins: 60, also: ['keep:lureleaf:3', 'seed:drowsebell:2', 'stone:yield:1'] },
  },
  {
    id: Q_BELL, area: 'slumber', name: 'The Waking Bell', giver: NPC.tolly, requires: { prince: 'reverie' },
    offer: [
      'Nine years I have rung that bell in a felt jacket. It doesn\'t ring, it hums. Dong-hmm. It sings them down.',
      'But a bell rung true reaches into dreams. They\'ll dream the bell, and dream they\'re getting up. It\'s a start.',
      'Only, the clapper\'s gone. The Feltmaker burned it. So we hang a new one, made of something that wants to wake.',
    ],
    accept: ['Ask Old Fennick which tree sleeps lightest. He sits up with them. Don\'t laugh. Well, laugh outside.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: NPC.fennick,
          lines: [
            'Heart oak. Cut it right down and it starts again the same afternoon. You will not find a worse sleeper.',
            'Grow your own, mind. Nobody is touching mine. We have been through a lot together, that oak and I.',
          ],
        },
        hint: 'Ask Old Fennick in the garden which wood to use',
      },
      { objective: { kind: 'trade', what: 'harvest:heartoak', count: 1 }, hint: 'Grow and harvest a Heart Oak' },
      {
        objective: {
          kind: 'talk', npc: 'galeward-corvin',
          lines: [
            'A clapper? In heartwood? It wants a brass shoe, or it will knock like a door. Hold it there. Mind the sparks.',
            'I made that shoe out of a vane pin. It spent nine years holding something still. It owes somebody a noise.',
          ],
        },
        hint: 'Have Corvin Brass in the Galeward Court put a brass shoe on it',
      },
      {
        objective: {
          kind: 'talk', npc: NPC.tolly,
          lines: [
            'Oh, the weight of that. Lovely. Give me a leg up. I\'ll cut the jacket off and you hold the ladder.',
            'Stop. Shh. Padded feet on padded steps. That is Mumm, and he has brought another nine yards.',
          ],
        },
        hint: 'Bring the clapper to Bellringer Tolly',
      },
      { objective: { kind: 'duel', area: 'slumber', foe: MUMM }, hint: 'Get past Feltmaker Mumm at the foot of the Belfry' },
    ],
    complete: [
      'I cut the jacket off with my mother\'s shears and I rang it. Just once. DONNNG. The whole court heard it.',
      'Every sleeper on the Long Ward turned over at once. Six hundred of them. Like a field of wheat in a wind.',
      'Not awake. Not yet. But dreaming of getting up. Take this crate. It was Mumm\'s, up in the felt. It rattles.',
    ],
    reward: { orbs: 9, coins: 70, crate: 'treasure-common', also: ['seed:heartoak:1'] },
  },
];
