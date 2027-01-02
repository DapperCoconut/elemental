import type { QuestDef } from '../../../../IslesTypes';
import { Q_CANDLE, Q_GREY, Q_LANTERN, Q_SHADOW } from './npcs';

/**
 * Four stories about what the dark costs, and the black water that turns out to be full of light.
 *
 * Ember dips candles out of fish fat, a small boy's shadow goes for a swim and comes back thicker, Hesper Gloam is kept from going grey by
 * the bitterest liver on the isle, and the last light is made of oil from a mere where nothing casts a shadow.
 */
export const UMBRAL_QUESTS: QuestDef[] = [
  {
    id: Q_CANDLE, area: 'umbral', name: 'A Light Under a Bushel', giver: 'umbral-ember',
    offer: [
      'The Tarrow boy by the dial. Wick. Six years old and he has never once seen a flame that wasn\'t black.',
      'His mother came to my shutter and asked for a candle. You don\'t ask. They put you on the grey cart for asking.',
      'I\'ve the wick. I\'ve no tallow. They count the sheep here. They count the GEESE. Nobody counts what\'s in a fish.',
    ],
    accept: [
      'Perrin Gloam, up at the mere. Say you want something greasy. Don\'t say what for. He\'ll know what for.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'umbral-perrin', lines: [
            'Greasy. Right. And it\'s for frying. Of course it\'s for frying. I never asked, and you never said.',
            'Leave a pot on the south bank and the mere fills it. Crabs, mostly. All fat and bad temper.',
            'If you\'re rowing in and out of Stilthaven anyway, the oily ones in the harbour do as well. Anything that shines.',
          ],
        },
        hint: 'Ask Perrin Gloam on the mere for something greasy',
      },
      { objective: { kind: 'trade', what: 'trap', count: 2 }, hint: 'Empty 2 crab traps. There is a good place for one on the south bank of the Shadow Mere' },
      { objective: { kind: 'trade', what: 'fish@slime', count: 8 }, hint: 'Catch 8 fish in Fangmire, in the harbour or the mere, for their fat' },
      {
        objective: {
          kind: 'talk', npc: 'umbral-wick', lines: [
            '(you cup the little candle and strike it) Oh. Oh. It\'s... it\'s YELLOW. It\'s warm. It\'s warm on my face.',
            'Look, my hand\'s got a colour. Mum! MUM! Come and see my hand! It smells of crabs! I love it!',
            'Someone\'s coming down the road with a snuffer. A big one. He\'s sniffing. He smelt it.',
          ],
        },
        hint: 'Take Ember\'s candle to Wick Tarrow by the night-dial',
      },
      {
        objective: {
          kind: 'duel', area: 'umbral',
          foe: {
            id: 'umbral-q-candle-duel',
            court: 'umbral',
            name: 'Snuffed',
            foeName: 'Snuffer Corvin Dimm',
            foeElement: 'oil',
            difficulty: 4,
            hpMult: 0.95,
            gimmick: '',
            at: { x: 1400, y: 1080 },
            look: { body: 0xa8988c, accent: 0x14081c, hat: 'plague', traits: ['tool', 'lantern'], size: 1.25, eye: 0x6a3a9a },
            challenge: [
              'Tallow. CRAB tallow. I can smell it from the Bole steps. Yellow light, on the Prince\'s road, in front of a child.',
              'Hand it here. One pinch and it\'s out. Then we\'ll talk about the household that asked for it.',
              'I\'ve a whole cask of black oil for people who argue.',
            ],
            beaten: ['...Fine. I smelt supper. I\'ll smell supper for a week. Keep it shaded, for pity\'s sake.'],
            coins: 115,
          },
        },
        hint: 'Stop Snuffer Corvin Dimm before he pinches out Wick\'s candle',
      },
    ],
    complete: [
      'He slept. Wick slept the whole night with the candle on the sill. His mother says he smiled in his sleep.',
      'Take this. It\'s what the Tarrows had. They insisted. I couldn\'t stop them pressing it on me, so. You.',
    ],
    reward: { orbs: 11, coins: 100, also: ['keep:nightbait:6', 'good:oil3:6', 'xp:fishing:1000'] },
  },

  {
    id: Q_SHADOW, area: 'umbral', name: 'The Boy Whose Shadow Walked Off', giver: 'umbral-wick',
    requires: { questDone: Q_CANDLE }, skill: { id: 'fishing', at: 62 },
    offer: [
      'When the candle was lit, my shadow saw it. Shadows here have never seen proper light.',
      'It got up off the floor. It looked at me. And then it RAN. It ran down to the mere and it jumped IN.',
      'I shouted for it. It can\'t swim! I can\'t swim. So it can\'t either. That\'s how it works.',
    ],
    accept: [
      'It\'s got a hat on. My hat. The shadow of it. Please find it before the cart comes round.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'umbral-perrin', lines: [
            'A shadow went in? Ah. That\'d be why the tench are all over on this side, looking smug.',
            'Nothing in that water has a shadow of its own. So if one drops in, they squabble over it. They take turns.',
            'You want the tench with a hat on. I\'m not being funny. Look down the side of it, before you put it in the basket.',
          ],
        },
        hint: 'Ask Perrin Gloam what lives in the mere',
      },
      { objective: { kind: 'trade', what: 'caught:umbral-mere', count: 8 }, hint: 'Land 8 fish from the Shadow Mere. Stay out of the light (Fishing 58)' },
      {
        objective: {
          kind: 'deliver', npc: 'umbral-sable', item: 'fish-umbra-tench', count: 2, lines: [
            'This tench has a bobble hat. ...So that\'s where his edge went. Hold still, fish. Snip. There. Thank you, fish.',
            'I can sew this to the rest of it. But the rest of it has to be HERE. And it is. It\'s dripping on my warp.',
            'It\'s hiding in the looms. It\'s frightened. Frightened things bite. Catch it for me.',
          ],
        },
        hint: 'Bring Sable Thrum at the looms 2 Umbra Tench, one of them wearing a hat',
      },
      {
        objective: {
          kind: 'duel', area: 'umbral',
          foe: {
            id: 'umbral-q-shadow-duel',
            court: 'umbral',
            name: 'The Runaway Shadow',
            foeName: 'Wick\'s Shadow',
            foeElement: 'shadow',
            difficulty: 4,
            hpMult: 0.85,
            gimmick: 'umbral-shade-step',
            at: { x: 760, y: 1330 },
            look: { body: 0x1a1420, accent: 0x05030a, hat: 'beanie', traits: ['scarf'], size: 0.78, eye: 0xc8d8ff },
            challenge: [
              '(it is the shape of a small boy, flat and black and wet, and it is shaking)',
              '(it points at the light on your face, and backs into the shade under the loom)',
            ],
            beaten: ['(it sits down on the floor in a heap, and lets Sable thread a needle through its heel)'],
            coins: 115,
          },
        },
        hint: 'Catch Wick\'s shadow in the weavers\' yard',
      },
      {
        objective: {
          kind: 'talk', npc: 'umbral-sable', lines: [
            'Feel that. Go on. That\'s a shadow that has seen a candle. I\'ve never had one so thick. It\'s like good felt.',
            'We\'re three bolts short of the Tithe, and it won\'t come off my loom. It\'s put its foot on the treadle. Look at it go.',
            'Three bolts. FOUR. Oh, that\'s done it. The shade\'s gone cold behind the door. That\'s Grim. He comes for the cloth himself.',
          ],
        },
        hint: 'Talk to Sable Thrum while she sews',
      },
      { objective: { kind: 'defeat', encounter: 'umbral-shade-step' }, hint: 'Face Stalker Grim (Shade Step) when he comes up out of the shade for the cloth, and the shadow' },
    ],
    complete: [
      'IT\'S ON! It does what I do! Look! (he waves; a beat later, it waves) It\'s a bit slow on the left foot.',
      'Sable says it made the whole yard\'s cloth. MY shadow. It\'s got a job. It\'s had a job before me.',
      'Here. It\'s my best thing. A crate, from the mere. I never opened it. I was scared it was dark inside.',
    ],
    reward: { orbs: 13, coins: 140, crate: 'treasure-common', also: ['good:oil4:6', 'keep:nightbait:6', 'xp:fishing:1900'] },
  },

  {
    id: Q_GREY, area: 'umbral', name: 'Bitter Liver', giver: 'umbral-perrin', skill: { id: 'fishing', at: 70 },
    offer: [
      'My Hesper\'s going grey. Fingertips first, then the knuckles. Late with the cloth, so they passed us over.',
      'Old wives say a tench\'s liver slows it. Bitter as sin. It has to be a great one, mind. An old one, black right through.',
      'I\'ve had three on the line this month. Three. And each time something comes up from under and takes it. Off the HOOK.',
    ],
    accept: [
      'Something down there is eating my wife\'s medicine. I\'d have words with it, if I could hold a rod steady.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'snatcher', count: 2 }, hint: 'Land 2 Snatchers. Let one take your fish, then reel it in' },
      { objective: { kind: 'trade', what: 'grade:gold', count: 3 }, hint: 'Catch 3 gold grade fish. The best livers are in the finest fish' },
      {
        objective: {
          kind: 'deliver', npc: 'umbral-hesper', item: 'fish-umbra-tench', count: 4, lines: [
            'Four! Oh, he sent you. He shouldn\'t have. Give them here, I\'ll have the livers out while you look at the wall.',
            '(she eats one raw, and makes a face) Bitter. Bitter. Good. Bitter means it works, my mother said. Oh, that\'s vile.',
            'Oh no. That\'s the Dosemaster at the gate. They count the fish that come out of the mere. Someone told.',
          ],
        },
        hint: 'Take 4 Umbra Tench to Hesper Gloam, south of the mere',
      },
      {
        objective: {
          kind: 'duel', area: 'umbral',
          foe: {
            id: 'umbral-q-grey-duel',
            court: 'umbral',
            name: 'Contraband Remedy',
            foeName: 'Dosemaster Pall',
            foeElement: 'psychic',
            difficulty: 5,
            hpMult: 0.95,
            gimmick: 'umbral-sundown',
            at: { x: 1820, y: 1490 },
            look: { body: 0xc0c0c8, accent: 0x3a6a22, hat: 'plague', traits: ['book', 'glasses'], size: 1.1, eye: 0x7ad84a },
            challenge: [
              'A remedy not from Her hand is a Draught not from Her hand. The law does not care that it is a fish.',
              'I knew what you\'d caught before you landed it. Someone here tells me everything, for doses.',
              'The household goes in the book. The stranger goes in the mere.',
            ],
            beaten: ['...The book can say it was a perch. Perches are not remedies. I shall be very sure it was a perch.'],
            coins: 115,
          },
        },
        hint: 'Face Dosemaster Pall outside the Gloams\' door',
      },
      {
        objective: {
          kind: 'talk', npc: 'umbral-hesper', lines: [
            'Press my thumb. Go on, press it. It went white, and then it went PINK. It hasn\'t done that since the spring.',
            'I\'ve put the other three in a jar. I offered one next door. She smelled it and said she\'d rather go grey.',
            'She came back an hour later with a spoon. Tell Perrin to come in. Tell him to bring bread. A great deal of bread.',
          ],
        },
        hint: 'See how Hesper Gloam is doing',
      },
    ],
    complete: [
      'She\'s asleep. First time in a week. Her fingertips are no greyer than this morning. That\'s a good day now.',
      'Take my second-best rod money. No, take it. A man with shaking hands has no use for a second-best rod.',
    ],
    reward: { orbs: 11, coins: 90, also: ['good:bigfin:2', 'keep:bloodbait:4', 'marks:10', 'xp:fishing:2800'] },
  },

  {
    id: Q_LANTERN, area: 'umbral', name: 'The Lantern in the Bole', giver: 'umbral-vesper',
    requires: { courtReady: 'umbral' },
    offer: [
      'His Highness will see you. He asked me whether you carry a light. I said no. He seemed disappointed.',
      'I have served him twenty years and I have never known him want one. Ask Oriel. Oriel lit the nursery lamp.',
    ],
    accept: [
      'I will tell him you are coming. I will not tell him what you bring. I shall be looking the other way.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'umbral-oriel', lines: [
            'Little Dusk. He screamed in the dark. Every night. I sat with a yellow lamp by his bed till he slept.',
            'Then his mother came to see why the nursery was lit. She said if he feared the dark he should own it.',
            'She gave him all of it. Closed the canopy. Made me trim every lamp black. He never cried again. Never.',
            'I\'ve still got the lamp. I\'ve never had the oil. It wants night oil, off black water. It burns the brightest of any.',
          ],
        },
        hint: 'Ask Lampwarden Oriel about the Prince as a boy',
      },
      { objective: { kind: 'trade', what: 'caught:umbral-mere', count: 5 }, hint: 'Land 5 fish from the Shadow Mere, and press the oil from them' },
      {
        objective: {
          kind: 'deliver', npc: 'umbral-ember', item: 'good:oil4', count: 6, lines: [
            'Night oil! Look how black it is. Now watch. (she touches a match to one drop, and the whole room is there)',
            'Forty years they\'ve burned mould-oil to keep this town dark, and THIS was in the pond. It was in the pond the whole time.',
            'I\'ve filled Oriel\'s lamp. I\'ve trimmed it low. He\'ll want it low, at first. Put it where he can reach it.',
          ],
        },
        hint: 'Bring Ember Hush 6 of the oil that night fish give, for the nursery lamp',
      },
      {
        objective: {
          kind: 'talk', npc: 'umbral-wick', lines: [
            'Is that for the Prince? Is he scared of the dark too? But he\'s OLD.',
            'Tell him you look at the corner first. Then you look at it with the light on. And it\'s the same corner. That\'s the trick.',
            'And tell him his shadow might run off. It\'s all right. They come back. They get hungry.',
          ],
        },
        hint: 'Ask Wick Tarrow, who knows about this, what to say',
      },
      { objective: { kind: 'prince', prince: 'dusk' }, hint: 'Carry the lamp to Prince Dusk at the Umbral Bole' },
    ],
    complete: [
      'The lamp is in the door. He put it there himself. He stood back, and he looked at the corner for some time.',
      'Three people came with lamps of their own. They had kept them hidden for years. I have never seen the ceiling before.',
      'Take the Bole\'s purse. It is yours.',
    ],
    reward: { orbs: 12, coins: 160, also: ['good:oil4:10', 'stone:luck:1', 'keep:nightbait:8', 'xp:fishing:2000'] },
  },
];
