import type { QuestDef } from '../../../../IslesTypes';

/**
 * The Bloom Court's four stories, all grown in the one plot with no number on its stake. In order they teach the garden: a bed and
 * its neighbours (Tansy), a giant (Aldous), a full plot in a hurry (Burdock, which ends at the Prince), and the cross this court
 * is known for (Pip). Each is somebody refusing to be tidied.
 */
export const BLOOM_QUESTS: QuestDef[] = [
  {
    id: 'bloom-s-measure', area: 'bloom', name: 'A Measure Short', giver: 'bloom-tansy',
    offer: [
      'Six days to the turn and my stripe\'s a measure short. Blight. Black on the roots. Nothing to be done.',
      'Short is pruned. They\'d take my grandson. He\'s the one whose hand is on the stripe this year.',
      'But the plot behind the orangery has no number on its stake. Whatever comes up there belongs to nobody.',
      'So nobody could give it away, could they? I can\'t bend so far any more. You\'ve got knees.',
    ],
    accept: [
      'Hesketh sells the seed and he\'ll tell you what likes what. Don\'t let him start on marigolds.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'bloom-dibble', lines: [
            'The unnumbered plot? I rake it, for the look of it. Silk Briar, then. Quarter of an hour, and it\'s heavy.',
            'Seed goes on a bed, and you come back when it stands up. Put two of a kind side by side and they go faster.',
            'Put two DIFFERENT kinds side by side, and now and then something comes up that\'s in none of my drawers.',
            'Happens here twice as often as anywhere. The Prince calls it disorder. I call it Tuesday.',
          ],
        },
        hint: 'Ask Hesketh Dibble by the Tithe Beds about planting',
      },
      { objective: { kind: 'trade', what: 'harvest:silkbriar', count: 2 }, hint: 'Grow Silk Briar in the Bloom garden and harvest 2 beds of it (Gardening 9)' },
      { objective: { kind: 'trade', what: 'harvest', count: 5 }, hint: 'Keep the beds busy: harvest 5 more of anything' },
      {
        objective: {
          kind: 'deliver', npc: 'bloom-amaranth', item: 'good:briarsilk', count: 6, lines: [
            'Weatherby, stripe six. Basket on the pan, please. …Four measures and three quarters. And the silk…',
            'Full measure. Full and a bit. I\'ll write it in.',
            'Oh. Oh dear. The Weigh-Warden saw you carry it. She says a measure is grown by the hand that pays it.',
            'I asked whose hand grew it, on a plot with no number. She is coming over to find out. With her rule.',
          ],
        },
        hint: 'Bring Clerk Amaranth 6 Briarsilk, for the tithe balance',
      },
      {
        objective: {
          kind: 'duel', area: 'bloom',
          foe: {
            id: 'bloom-q-measure-short-duel',
            court: 'bloom',
            name: 'Grown by the Hand That Pays',
            foeName: 'Weigh-Warden Crane Assize',
            foeElement: 'justice',
            difficulty: 2,
            hpMult: 0.95,
            gimmick: '',
            at: { x: 1290, y: 1460 },
            look: { body: 0xc8b8a4, accent: 0x24665c, hat: 'mitre', traits: ['book', 'cane', 'glasses'], size: 1.15, eye: 0x7fd6c6 },
            challenge: [
              'A measure is grown by the hand that pays it. That is the whole of the law, and the whole of its beauty.',
              'Silk off a plot with no number is a theft from nobody, which is worse. I tied that ribbon on myself.',
              'Put the silk on the pan for the Crown, and step away from the scales.',
            ],
            beaten: ['…Full measure. Let the book say full measure. I will find the law about nobody later. There is one.'],
            coins: 55,
          },
        },
        hint: 'Face Weigh-Warden Crane Assize at the tithe balance',
      },
    ],
    complete: [
      'Full measure. FULL. Amaranth wrote it in her best hand and blotted it twice.',
      'And this morning there were five marigolds at the foot of my stake. From the neighbours. Even Pelham.',
      'I shall have to be nice to Pelham now. Take this. And keep that plot going. Somebody else will be short.',
    ],
    reward: { orbs: 5, coins: 50, also: ['seed:silkbriar:4', 'good:leaf2:4', 'xp:gardening:200'] },
  },

  {
    id: 'bloom-s-soup', area: 'bloom', name: 'Soup for the Thin Stripes', giver: 'bloom-aldous',
    offer: [
      'The families with thin stripes stop eating near the turn. They give the beds their water. It never helps.',
      'Sister Nettle cooks them a pot when she can. It used to be perch, till the Bailiff netted my pond over.',
      'So it wants to be beans. And one thing bigger than beans. You can\'t hide a small dinner from a hungry street.',
    ],
    accept: [
      'Cinder Beans first. Then something too big to carry. I\'ll see to the water. Don\'t ask about the water.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'harvest:cinderbean', count: 3 }, hint: 'Grow Cinder Beans and harvest 3 beds (Gardening 5)' },
      {
        objective: {
          kind: 'talk', npc: 'bloom-nettle', lines: [
            'Beans! Good. Now, thickening. Have you ever seen three plants decide to be one plant?',
            'Same kind in beds side by side, all ripe together, and left alone. Leaving alone is the part people can\'t do.',
            'It comes up as tall as a shed. One feeds a street, and it isn\'t on any list, because nobody believes it.',
          ],
        },
        hint: 'Ask Sister Nettle what else the pot needs',
      },
      { objective: { kind: 'trade', what: 'giant', count: 1 }, hint: 'Grow a giant: fill neighbouring beds with one kind of plant, let them ripen, and wait' },
      {
        objective: {
          kind: 'deliver', npc: 'bloom-nettle', item: 'good:leaf1', count: 5, lines: [
            'In it all goes. Aldous opened the sluice an inch last night, so there\'s even water. I\'m not to know that.',
            'Oh. No. That\'s the Pond-Bailiff on the path. She\'ll say the soup is the Prince\'s. She says everything wet is.',
          ],
        },
        hint: 'Bring Sister Nettle 5 Hearthleaf off the beans for the pot',
      },
      {
        objective: {
          kind: 'duel', area: 'bloom',
          foe: {
            id: 'bloom-q-thin-soup-duel',
            court: 'bloom',
            name: 'Everything Wet',
            foeName: 'Pond-Bailiff Ottoline Reed',
            foeElement: 'water',
            difficulty: 2,
            hpMult: 0.9,
            gimmick: '',
            at: { x: 1600, y: 1130 },
            look: { body: 0xb8c4b0, accent: 0x274f58, hat: 'souwester', traits: ['rod', 'satchel'], size: 1.1 },
            challenge: [
              'Every drop of water in this court belongs to His Highness. The pond. The fountain. The soup.',
              'Uncounted soup is unpaid tithe. Unpaid tithe goes on somebody\'s stripe. Shall it go on yours?',
              'Hand over the ladle.',
            ],
            beaten: ['…Soup is not on the list. Strictly. I shall have to write a list. Is there any of it left?'],
            coins: 55,
          },
        },
        hint: 'See off Pond-Bailiff Ottoline Reed on the pond path',
      },
    ],
    complete: [
      'Nettle says the pot fed forty. Forty! They had to stir it with a rake. Somebody\'s baby asked for more.',
      'And the Bailiff had a bowl. Stood up, at the back, facing the wall. We\'ve agreed nobody saw.',
      'Here, a Speed Potion. For when she\'s feeling better. Don\'t tell anybody, and don\'t tell the koi.',
    ],
    reward: { orbs: 6, coins: 60, potions: ['speed:b'], also: ['keep:feed:4', 'good:compost:6', 'seed:cinderbean:3'] },
  },

  {
    id: 'bloom-s-prune-list', area: 'bloom', name: 'The Prune List', giver: 'bloom-burdock', skill: { id: 'gardening', at: 28 },
    offer: [
      'The list for this turn is posted. Twelve names. The Hollyocks\' baby is one of them. It can\'t even sit up.',
      'The crew don\'t read. They look for ribbons. A red ribbon on the stake, over a bare stripe, and that\'s you.',
      'So no bare stripes. Twelve of them, and six days. Fill them with anything that\'s in flower. Weeds would do.',
      'I can\'t walk out in the open. Sabine would see me. I\'m her best shears. I was.',
    ],
    accept: [
      'Ten beds ought to cover twelve. Plants spread. And if you can lay hands on compost, they\'d hurry.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'craft:compost', count: 1 }, hint: 'Make Compost at a workbench (3 Flax and 1 Hearthleaf). Gardening 10' },
      { objective: { kind: 'trade', what: 'harvest', count: 10 }, hint: 'Harvest 10 beds, to fill the bare stripes before the cart comes' },
      {
        objective: {
          kind: 'talk', npc: 'bloom-burdock', lines: [
            'I went along them at night. Twelve stripes, all in bloom. I couldn\'t have told you which had the ribbons.',
            'I took the ribbons as well. That\'s only tidying. She walks the beds at dusk, and she\'ll know it was somebody.',
          ],
        },
        hint: 'Tell Burdock behind the potting sheds that the stripes are full',
      },
      { objective: { kind: 'defeat', encounter: 'bloom-deadheading' }, hint: 'Face Pruner Sabine (Deadheading) in the Tithe Beds' },
      {
        objective: {
          kind: 'talk', npc: 'bloom-nettle', lines: [
            'Petalis. He was a sweet boy. He cried for a week when his first rose fell, and his mother came to see why.',
            'She told him what falls is what did not try. Then she had the gardener who grew it pruned. For not trying.',
            'He has never let a petal fall since. Not one. You can\'t imagine how tired he must be.',
          ],
        },
        hint: 'Ask Sister Nettle why the Prince wants a list at all',
      },
      {
        objective: {
          kind: 'talk', npc: 'bloom-quince', lines: [
            'Twelve bare stripes in flower. He watched it from the dome. He thought they had done it by trying. He wept.',
            'I did not correct him. When his five keepers are beaten he will see you. He has asked for his good gloves.',
          ],
        },
        hint: 'Speak to Quince, the steward, at the orangery',
      },
      { objective: { kind: 'prince', prince: 'petalis' }, hint: 'Face Prince Petalis at the orangery' },
    ],
    complete: [
      'He tore it up himself. In four, and then in eight. Then he picked all the bits up, because he\'s still him.',
      'No list, no names. No names, no cart. I walked down the Great Walk today. The middle of it.',
      'Here. My last wages as a pruner. They were never clean money. Put them in the ground. See what comes up.',
    ],
    reward: { orbs: 8, coins: 120, also: ['seed:thornmint:3', 'good:compost:10', 'marks:10'] },
  },

  {
    id: 'bloom-s-under-glass', area: 'bloom', name: 'Under Glass', giver: 'bloom-pip', skill: { id: 'gardening', at: 40 },
    offer: [
      'That\'s my Da, under the big bell. The Weigh-Warden called our stripe leggy and he told her she was wrong.',
      'So they put him under glass. To bring him on, they said. Like a lettuce. You can\'t lift it. It\'s locked.',
      'But he used to sing, in the bath, and one note made the window buzz. Da says all glass has a note.',
      'He\'s been trying. It isn\'t a note a person can do. I think it\'s a note a flower can do.',
    ],
    accept: [
      'Shout. The glass is thick. Tell him I\'ve been brave. I have, mostly.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'bloom-hob', lines: [
            '(through the glass) Who\'s that? Is Pip all right? Good. GOOD. Tell her it\'s cosy in here.',
            '(muffled) It\'s a cold note. High. The Bellroses nearly have it, when the wind\'s right. They\'re too warm.',
            '(muffled) You want a Bellrose that\'s been stood next to something cold. Mint, say. Something that bites.',
          ],
        },
        hint: 'Shout through the glass to Hob Larkspur on the forcing lawn',
      },
      { objective: { kind: 'trade', what: 'harvest:bellrose', count: 1 }, hint: 'Grow a Bellrose in the Bloom garden and harvest it (Gardening 40)' },
      { objective: { kind: 'trade', what: 'cross', count: 1 }, hint: 'Leave a Thornmint and a Bellrose side by side with an empty bed beside them, until something new comes up' },
      { objective: { kind: 'trade', what: 'harvest:mintbell', count: 1 }, hint: 'Harvest the Mintbell' },
      {
        objective: {
          kind: 'talk', npc: 'bloom-hob', lines: [
            '(through the glass) That\'s it. THAT\'S the one. Hold it closer. Oh, I can feel that in my teeth.',
            '(through a crack) Stand back. Further. Tell Pip to cover her ears. I\'m going to sing the other half.',
          ],
        },
        hint: 'Hold the Mintbell against the glass',
      },
      {
        objective: {
          kind: 'duel', area: 'bloom',
          foe: {
            id: 'bloom-q-under-glass-duel',
            court: 'bloom',
            name: 'Brought On',
            foeName: 'Cloche-Warden Vitrine Hale',
            foeElement: 'crystal',
            difficulty: 3,
            hpMult: 0.95,
            gimmick: 'bloom-sundial',
            at: { x: 760, y: 800 },
            look: { body: 0xd8e4e4, accent: 0x8fb9bb, hat: 'goggles', traits: ['glasses', 'tool'], size: 1.05, eye: 0xcfeff0 },
            challenge: [
              'That was my best bell. I blew it myself, at noon, when the glass is hottest. It brought them on.',
              'A man under glass learns to flower. This one has learnt to sing. Another week and he\'d have learnt quiet.',
              'Out on the dial with you. We\'ll see how you do in the sun.',
            ],
            beaten: ['…Sweep it up, then. Glass is for lettuces. I may have forgotten that.'],
            coins: 55,
          },
        },
        hint: 'Beat Cloche-Warden Vitrine Hale, who heard her best bell break',
      },
    ],
    complete: [
      'DA! He\'s red as a radish and he smells like a greenhouse, and he picked me UP.',
      'It went in about a million pieces. He\'s keeping one. He says it\'s the only bit of glass he\'ll ever like.',
      'He says to give you these. We planted the Mintbell by our stake. When it rings, all the cloches go quiet.',
    ],
    reward: { orbs: 7, coins: 80, crate: 'item-rare', also: ['seed:bellrose:2', 'stone:yield:1', 'good:giantsap:1', 'marks:12'] },
  },
];
