import type { QuestDef } from '../../../../IslesTypes';

/**
 * The Confection Court's four stories, sweet on top, salt underneath, and every one of them comes out of the Treacle Pool: the lead
 * the Weighmaster throws in it at night; the eels that wake a child who has been dosed to smile; a boy of sugar-glass, mended
 * with fish glue and carried home on ice; and, once Saccharo is down, the thing in the tithe vault that will only come out for
 * something sweeter than what it has. Every duel foe of the court stands in one of them, and no element fights twice here.
 */

export const NPC = {
  marzipan: 'confection-marzipan',
  demerara: 'confection-demerara',
  fondant: 'confection-fondant',
  humbug: 'confection-humbug',
  candymae: 'confection-candymae',
  jack: 'confection-jack',
  saltash: 'confection-saltash',
  florentine: 'confection-florentine',
} as const;

export const Q_SCALE = 'confection-s-thumb-on-the-scale';
export const Q_LULLABY = 'confection-s-lullaby-syrup';
export const Q_GLASS = 'confection-s-glass-children';
export const Q_CAVITY = 'confection-s-the-cavity';

/** Where the last quest starts, shared with the area painter. */
export const VAULT_DOOR = { x: 1000, y: 652 };

const POOL = 'caught:confection-syrup', TENCH = 'fish-toffee-tench';

export const CONFECTION_QUESTS: QuestDef[] = [
  {
    id: Q_SCALE, area: 'confection', name: 'A Thumb on the Scale', giver: NPC.fondant,
    offer: [
      'I write down what the scales say. That\'s all I do. Forty families short this season. Forty.',
      'I weighed a loaf on Mam\'s kitchen scale: a full pound. On the Sweet-Tax pans? Fourteen ounces.',
      'There\'s lead in the pans. Lozenges of it, iced like humbugs. Weighmaster Troy tips them out at night.',
      'He tips them in the Treacle Pool. You can\'t dive in that. But the fish on the bottom eat anything striped.',
    ],
    accept: ['Licorice Jack fishes there. Ask him how you get the bottom ones up. I was never here.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: NPC.jack, lines: [
            'The bottom ones? You bait for those, or you wait till you\'re my age. Press B and throw a handful in.',
            'Everywhere else that\'s one cast\'s worth. This is syrup. It stays where you put it. Three casts, easy.',
            'It\'s slow water. Slow fish, slow bite. There\'s no need to hurry anything here except leaving.',
          ],
        },
        hint: 'Ask Licorice Jack at the Treacle Pool how to fish the bottom',
      },
      { objective: { kind: 'trade', what: POOL, count: 6 }, hint: 'Catch 6 fish in the Treacle Pool. Groundbait (B) brings them over' },
      {
        objective: {
          kind: 'deliver', npc: NPC.demerara, item: TENCH, count: 2, lines: [
            'Put it on the scale. Hm. Too heavy for a tench by half. Hold the bucket, love, and don\'t look.',
            'There. Lead, under fondant as thick as my thumb. Four in a pan and every loaf in Confection is short.',
            'Troy will say the Empress\'s pans are true. Go and make him say it to you, with a fish in your hand.',
          ],
        },
        hint: 'Bring Dame Demerara at The Sugar Loaf 2 Toffee Tench from the pool',
      },
      {
        objective: {
          kind: 'talk', npc: NPC.fondant, lines: [
            'Nine lozenges? Out of two fish? He must have been at it for years. They rattle.',
            'I\'ve copied out the real weights. It took all night. My hand shook, but the numbers didn\'t.',
            'He\'s on the square now. I\'ll stand behind you. Quite a long way behind you.',
          ],
        },
        hint: 'Take the lozenges to Weigher Fondant at the Sweet-Tax House',
      },
      {
        objective: {
          kind: 'duel', area: 'confection',
          foe: {
            id: 'confection-thumb-on-the-scale-duel', court: 'confection', name: 'Weighed and Found Wanting',
            foeName: 'Weighmaster Troy', foeElement: 'justice', difficulty: 3, gimmick: '',
            at: { x: 1172, y: 690 },
            look: { body: 0xd8c8b8, accent: 0x3f9a7c, hat: 'tophat', traits: ['glasses', 'book'], size: 1.15 },
            challenge: [
              'Those are the Empress\'s weights, stranger. Her pans, her pounds. A pound is whatever the Gardener says it is.',
              'Forty households short. Forty households pruned. The scales do not lie — and neither do I. Put those down.',
            ],
            beaten: ['...Fourteen ounces. It was always fourteen ounces. I only ever pressed with one thumb. I swear it was one.'],
            coins: 65,
          },
        },
        hint: 'Face Weighmaster Troy at the Sweet-Tax scales',
      },
    ],
    complete: [
      'He\'s re-weighing. All forty, out loud, in the square, with my Mam\'s scale next to his!',
      'Thirty-one were full weight all along. Thirty-one families who don\'t go up the hill. I wrote it down.',
    ],
    reward: { orbs: 5, coins: 50, also: ['keep:groundbait:6', 'good:oil1:4', 'xp:fishing:200'] },
  },

  {
    id: Q_LULLABY, area: 'confection', name: 'Lullaby Syrup', giver: NPC.jack,
    offer: [
      'My girl Candy Mae works the cube press. Twelve-hour shifts. And she comes home happy. That\'s the trouble.',
      'Nanny Sugarplum spoons her lullaby syrup into every mill child at the gate. They work, they smile, they forget.',
      'Anglers\' cure for a sweet head is a Clock Potion. One sip and you know the hour, and how many you\'ve lost.',
      'And two eels to settle the stomach after. My hands shake too much now to land one.',
    ],
    accept: ['The eels are in the dark by the outflow. They don\'t care for groundbait. They\'re snobs. Sweet bait.'],
    stages: [
      { objective: { kind: 'trade', what: 'craft:sweetbait', count: 1 }, hint: 'Make Sweet Bait at a workbench (Fishing 20). There is one on the square' },
      { objective: { kind: 'trade', what: 'fish:fish-eel', count: 2 }, hint: 'Catch 2 Eels' },
      {
        objective: {
          kind: 'deliver', npc: NPC.jack, item: 'fish-eel', count: 2, lines: [
            'Lovely. Look at them sulk. I\'ll have those in the pot by the time she\'s off shift.',
            'The potion\'s easy these days. Any workbench will brew you one, out of more or less anything.',
          ],
        },
        hint: 'Bring Licorice Jack 2 Eels',
      },
      { objective: { kind: 'trade', what: 'chain@life', count: 1 }, hint: 'Land a full chain of 5 fish from one shoal. Twenty mill children are about to wake up hungry' },
      {
        objective: {
          kind: 'deliver', npc: NPC.candymae, item: 'potion-clock', count: 1, lines: [
            'Bleh! That\'s SOUR! It ticks all the way down! Why would you... oh. Oh. How long have I been on the press?',
            'My hands hurt. They\'ve been hurting for months, haven\'t they. Why didn\'t they hurt before?',
            'Nanny\'s coming. She always comes when one of us stops smiling.',
          ],
        },
        hint: 'Brew a Clock Potion at a workbench, and give it to Candy Mae in the mill yard',
      },
      {
        objective: {
          kind: 'duel', area: 'confection',
          foe: {
            id: 'confection-lullaby-syrup-duel', court: 'confection', name: 'Hush Now',
            foeName: 'Nanny Sugarplum', foeElement: 'dream', difficulty: 3, gimmick: '',
            at: { x: 640, y: 612 },
            look: { body: 0xe8d0e8, accent: 0x9a6ad0, hat: 'hood', traits: ['apron', 'satchel'], size: 1.1, eye: 0xd8b8ff },
            challenge: [
              'There, there. Who\'s woken my little cube-presser? Little girls who wake up start to count their hours.',
              'One spoon for her, and one for you, dearie. Visions of sugarplums. You won\'t remember a thing.',
            ],
            beaten: ['Wide awake... all of them, waking up, all at once. They\'ll cry for a week. They\'ll remember everything.'],
            coins: 65,
          },
        },
        hint: 'Drive off Nanny Sugarplum before she doses Candy Mae again',
      },
    ],
    complete: [
      'She slept last night. Properly. Cried half of it, mind. That\'s all right. Crying\'s awake.',
      'Twenty mill children went home sour-faced and full of fish. Best sight I\'ve seen in this town.',
    ],
    reward: { orbs: 6, coins: 50, also: ['keep:sweetbait:5', 'good:oil2:8', 'stone:fast:1'] },
  },

  {
    id: Q_GLASS, area: 'confection', name: 'The Glass Children', giver: NPC.humbug, skill: { id: 'fishing', at: 26 },
    offer: [
      'My grandson Barley went up to the Glasshouse last spring. Short half a loaf. Eleven years old.',
      'The Prince keeps a figure in sugar-glass of every child that goes. On the Glass Walk, behind his palace.',
      '"To remember them sweetly," he says. Mill hands aren\'t let up the drive. I\'ve never seen it.',
      'If Barley\'s there, I\'d like him home. I\'ve kept a window clear. I\'ve kept it clear since the spring.',
    ],
    accept: ['Florentine works the palace kitchens. She says good morning to us. Ask her. Don\'t touch the glass.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: NPC.florentine, lines: [
            'Barley Humbug is third from the fountain, with his sleeves rolled up. And he\'s cracked, right through the arm.',
            'Pick him up like that and he\'s gravel. He needs glue, and sugar only takes one kind. It\'s made from fish.',
            'Good fish. Clear as a window. Silver ones, nothing less. I\'ll boil it down in the palace\'s own pans.',
          ],
        },
        hint: 'Ask Florentine, the palace pastry cook, about Barley\'s figure',
      },
      { objective: { kind: 'trade', what: 'grade:silver@life', count: 2 }, hint: 'Land 2 fish of Silver grade or better on this isle (Fishing 25)' },
      {
        objective: {
          kind: 'deliver', npc: NPC.florentine, item: TENCH, count: 3, lines: [
            'In they go. It smells like a harbour and it sets like a promise. There. You can\'t see the join.',
            'Now he has to be carried down the hill in August. Glass sweats. He\'ll run like a candle by the bridge.',
            'Ice would do it, with salt on. Salt makes cold colder. The Saltcellar will know. They know all about salt.',
          ],
        },
        hint: 'Bring Florentine 3 Toffee Tench to boil for glue',
      },
      {
        objective: {
          kind: 'talk', npc: NPC.saltash, lines: [
            'Salt for a child to ride home on? You can have the best two sacks I\'ve got. They were promised to the palace.',
            'For the sorbet. Paid in nothing, same as always. Well, the palace can have its sorbet as soup.',
            'Here he comes. Feel that? The cold walks ahead of him. He never comes down the Steps unless he\'s angry.',
          ],
        },
        hint: 'Ask Granny Saltash in the Saltcellar for salt to pack the ice',
      },
      {
        objective: {
          kind: 'duel', area: 'confection',
          foe: {
            id: 'confection-salt-on-the-ice-duel', court: 'confection', name: 'Cold Colder',
            foeName: 'Sorbetier Frappé', foeElement: 'ice', difficulty: 3, gimmick: '',
            at: { x: 960, y: 1432 },
            look: { body: 0xe0ecf4, accent: 0xa8d8f0, hat: 'chef', traits: ['scarf', 'apron'], size: 1.05, eye: 0xd0f4ff },
            challenge: [
              'Two sacks short at the ice-house. The Empress arrives in nine days and the sorbet will not set.',
              'Do you know what melts first in a hot room, salt-rat? Everything that isn\'t kept cold. Hand it over.',
            ],
            beaten: ['The salt... got damp. On the cart. That is what I will say. The Prince believes anything about the Saltcellar.'],
            coins: 65,
          },
        },
        hint: 'Stand with Granny Saltash against Sorbetier Frappé',
      },
      {
        objective: {
          kind: 'duel', area: 'confection',
          foe: {
            id: 'confection-glass-children-duel', court: 'confection', name: 'A Likeness',
            foeName: 'Sugarblower Glacé', foeElement: 'crystal', difficulty: 3, gimmick: '',
            at: { x: 2250, y: 486 },
            look: { body: 0xe8f0f8, accent: 0x9ad8f0, hat: 'goggles', traits: ['tool', 'apron'], size: 1.0, eye: 0xc8f0ff },
            challenge: [
              'Mind the walk. Two hundred and twelve children, every one blown from life. My best work is the ones who cried.',
              'The Cane girl is half done. Her nose is wrong. Stand aside and let me get her nose right.',
            ],
            beaten: ['You\'ve cracked my pipe. She\'ll have no nose at all now. Without a likeness... they can\'t send her. Oh.'],
            coins: 65,
          },
        },
        hint: 'Stop Sugarblower Glacé on the Glass Walk. He is making Candy Mae\'s figure',
      },
    ],
    complete: [
      'Florentine brought him down on a tray of ice, in her apron. He\'s taller than I remember. That\'s my lad.',
      'I\'ve stood him in the mill window. The sun comes through him in the mornings. I can bear it, like that.',
      'Two hundred and eleven more up there, and now everybody knows about the glue. Jack\'s sold out of tench.',
    ],
    reward: { orbs: 7, coins: 65, potions: ['damage:b'], also: ['good:oil1:6', 'good:oil2:8', 'good:bigfin:2', 'marks:8'] },
  },

  {
    id: Q_CAVITY, area: 'confection', name: 'The Cavity', giver: NPC.demerara, skill: { id: 'fishing', at: 32 },
    requires: { prince: 'saccharo' },
    offer: [
      'With the Prince gone the Sweet-Tax House is shut. Forty years of tithe, locked in the vault underneath it.',
      'Sugar keeps, they say. Not stacked to the rafters in the dark. It\'s going over. I smell it from my ovens.',
      'Every loaf in there was weighed out of a family. I\'d like to give it back, what\'s still good.',
      'But something is living in it. It\'s eaten two locksmiths\' hats. Have a look at the door, and be polite.',
    ],
    accept: ['West side of the Sweet-Tax House. Put your ear to it. If it asks you in, come back here.'],
    stages: [
      { objective: { kind: 'visit', area: 'confection', at: VAULT_DOOR, r: 60, label: 'The Sweet-Tax Vault' }, hint: 'Listen at the Sweet-Tax vault door' },
      {
        objective: {
          kind: 'talk', npc: NPC.jack, lines: [
            'Chewing? That\'s a Toothrot. We get small ones in the boats. You don\'t go in after those. It likes the dark.',
            'You bring it out. It\'s had nothing but sugar for forty years, so it wants something sweeter than sugar.',
            'There\'s one thing. Amber Carp. They come up gold, and taste of every summer you ever had. They\'re rare.',
          ],
        },
        hint: 'Ask Licorice Jack what sort of thing chews like that',
      },
      { objective: { kind: 'trade', what: 'craft:sweetbait', count: 2 }, hint: 'Make Sweet Bait twice at a workbench. It calls the rare fish' },
      { objective: { kind: 'trade', what: POOL, count: 8 }, hint: 'Fish the Treacle Pool with Sweet Bait: 8 fish' },
      {
        objective: {
          kind: 'deliver', npc: NPC.demerara, item: 'fish-amber-carp', count: 1, lines: [
            'Oh, that\'s a beauty. It\'s a crime to cook it. Butter, salt, ten minutes. Open all my windows.',
            'Now carry it past the vault door, slowly. Don\'t run till you hear the hinges.',
          ],
        },
        hint: 'Bring Dame Demerara an Amber Carp. Sweet Bait calls them, in any water of this isle',
      },
      {
        objective: {
          kind: 'duel', area: 'confection',
          foe: {
            id: 'confection-the-cavity-duel', court: 'confection', name: 'The Cavity',
            foeName: 'Toothrot', foeElement: 'slime', difficulty: 4, gimmick: '',
            at: { x: 930, y: 664 },
            look: { body: 0x8a9a5a, accent: 0x3a3a22, hat: 'none', traits: ['mask'], size: 1.3, eye: 0xd8ff6a },
            challenge: [
              '...forty years of sweet... in the dark... nobody came to eat it but me...',
              'Mine now. Every loaf, every name. Sugar goes bad and bad things grow fat. Open wide.',
            ],
            beaten: ['...sour... so sour... take it then... it was always theirs...'],
            coins: 80,
          },
        },
        hint: 'Fight the thing that has come out of the Sweet-Tax vault',
      },
    ],
    complete: [
      'Two hundred and six families. Their sugar, back in their own cupboards, with their own names on it.',
      'What\'s rotten we\'re burning in the square tonight. The whole town will smell of toffee. Come and stand by it.',
      'There was a crate at the back with nobody\'s name on it. I looked twice. So it\'s yours.',
    ],
    reward: { orbs: 8, coins: 90, crate: 'treasure-common', also: ['keep:sweetbait:6', 'fish:fish-amber-carp:1', 'stone:luck:1', 'marks:12'] },
  },
];
