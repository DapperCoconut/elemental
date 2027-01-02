import type { QuestDef } from '../../../../IslesTypes';

/**
 * Four quests from the frozen harbour, each about getting something to move that the Prince has made stand still: a door, a
 * war, a pair of scales, and a ship. The fishing holes ask for a good arm (Fishing 24), so the first two are fished
 * elsewhere and only the third goes down through the ice.
 */
export const RIMEFAST_QUESTS: QuestDef[] = [
  // ── 1. Iced Shut: what fish oil is for ───────────────────────────────
  {
    id: 'rimefast-s-iced-shut', area: 'rimefast', name: 'Iced Shut', giver: 'rimefast-tallis',
    offer: [
      'See my door? Under the ice, with the red tag nailed through it. A week behind on the Thaw Tithe.',
      'People say salt. I\'ve tried salt. What you want is shiner oil. It won\'t freeze, and it creeps under anything.',
      'The holes here are licensed, and they\'d throw you back. But a Rainbow Shiner is the same fish in any warm pool.',
    ],
    accept: ['Ask Burgoo for a pan to warm it in. Mind the Collector. He re-seals doors for sport.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'rimefast-burgoo',
          lines: [
            'Shiner oil on a sealed door? I\'ve been waiting three winters for somebody to ask.',
            'Tidewater has shiners. So have the piers at Brinehollow. Four will do it, and whatever oil comes off them.',
            'You\'ll have a pan. You\'ll have my second best pan. The best one has soup in it.',
          ],
        },
        hint: 'Ask Chowder Burgoo on the quay how to thaw a door',
      },
      { objective: { kind: 'fish', fish: 'fish-rainbow-shiner', count: 4 }, hint: 'Catch 4 Rainbow Shiners in any water of the Reach. The Tide Pools are easiest' },
      {
        objective: {
          kind: 'deliver', npc: 'rimefast-burgoo', item: 'good:oil1', count: 6,
          lines: [
            'Sweet Oil, six measures. Stand back, it spits. There. Smells like a holiday, doesn\'t it?',
            'Every kind of fish gives some. People sell the fish and throw that away. People are idiots, bless them.',
          ],
        },
        hint: 'Bring 6 Sweet Oil to Chowder Burgoo. It comes with every fish you land',
      },
      {
        objective: {
          kind: 'talk', npc: 'rimefast-tallis',
          lines: [
            'Slowly. Down the seam. Listen to it tick. That\'s the ice letting go.',
            'Oh no. He\'s smelled it. That\'s Cinderby, with his blowlamp. He\'s coming up the quay.',
          ],
        },
        hint: 'Take the warm oil to Widow Firth\'s door, north-west',
      },
      {
        objective: { kind: 'duel', area: 'rimefast', foe: {
          id: 'rimefast-iced-shut-duel',
          court: 'rimefast',
          name: 'Re-Sealed',
          foeName: 'Thaw-Collector Cinderby',
          foeElement: 'plasma',
          difficulty: 3,
          gimmick: '',
          at: { x: 330, y: 470 },
          look: { body: 0xd8c0a8, accent: 0x1f6a70, hat: 'goggles', traits: ['satchel', 'tool'], size: 1.05 },
          challenge: [
            'Hot water on a sealed door? That\'s thawing without a licence. That\'s a coin, and a coin, and a coin.',
            'My blowlamp can thaw anything, friend. It can also do the opposite. Watch.',
          ],
          beaten: ['My lamp\'s out. My ledger\'s wet. …I never saw that door. I never see any doors.'],
          coins: 60,
        } },
        hint: 'Stop Thaw-Collector Cinderby before he re-seals the door',
      },
    ],
    complete: [
      '*click*. Do you hear that? That\'s my latch. My own latch.',
      'Arn hung that door. I couldn\'t stand outside it one more morning.',
      'Take this. It\'s what the tithe would have been. It looks much nicer in your hand than in theirs.',
    ],
    reward: { orbs: 4, coins: 50, also: ['good:oil1:6', 'xp:fishing:120'] },
  },

  // ── 2. Fort Rimeling: shoals ─────────────────────────────────────────
  {
    id: 'rimefast-s-fort-rimeling', area: 'rimefast', name: 'Fort Rimeling', giver: 'rimefast-pip',
    skill: { id: 'fishing', at: 5 },
    offer: [
      'The snow forts by the south quay are OURS. We built them. Every block. With our own mittens.',
      'Then the Quartermaster took them for "training". Now we have nowhere to have the war.',
      'Can you win them back? You\'re big. Not as big as him. But big.',
    ],
    accept: ['YES. He\'s in the big fort. The one with the flag. That\'s my scarf, the flag.'],
    stages: [
      { objective: { kind: 'defeat', encounter: 'rimefast-snow-forts' }, hint: 'Beat Quartermaster Drift at the snow forts, south-east' },
      {
        objective: {
          kind: 'talk', npc: 'rimefast-pip',
          lines: [
            'WE HAVE FORTS. Now we need an army. There\'s me, and my brother, and he\'s asleep. He\'s one.',
            'An army marches on its stomach. I don\'t know what that means but I think it means fish.',
            'Loads of fish. From a shoal. The silver rings on the water? If you stay in the ring, they keep coming.',
          ],
        },
        hint: 'Tell Pip the forts are won',
      },
      { objective: { kind: 'trade', what: 'chain@water', count: 2 }, hint: 'Finish 2 shoal chains in the Reach: cast inside a silver ring and land 3 running' },
      {
        objective: {
          kind: 'deliver', npc: 'rimefast-pip', item: 'fish-perch', count: 4,
          lines: [
            'FOUR PERCH. That\'s one each and one for the prisoner. We haven\'t got a prisoner. We will.',
            'And here\'s the plan. You drink something fast, and you run round and round, and he falls over.',
          ],
        },
        hint: 'Bring 4 Perch to Pip for the army\'s dinner (any water, and shoals are full of them)',
      },
      { objective: { kind: 'trade', what: 'craft:speed', count: 1 }, hint: 'Make a Speed Potion at the workbench in the south-west, by the braziers (4 Sweet Oil will do)' },
      {
        objective: { kind: 'duel', area: 'rimefast', foe: {
          id: 'rimefast-forts-duel',
          court: 'rimefast',
          name: 'Meltwater',
          foeName: 'Corporal Slush',
          foeElement: 'water',
          difficulty: 3,
          gimmick: '',
          at: { x: 1790, y: 1240 },
          look: { body: 0xb8c8d0, accent: 0x1f6a70, hat: 'helmet', traits: ['satchel'], size: 1.0 },
          challenge: [
            'The Quartermaster lost the forts? Then nobody has them. Orders. I\'m melting them down.',
            'One good bucket of meltwater in each and they\'re puddles by teatime. Stand aside.',
          ],
          beaten: ['I\'m soaked. I\'m freezing. I\'m going home. …The forts can stay. I liked them, actually.'],
          coins: 60,
        } },
        hint: 'Stop Corporal Slush from flooding the forts, just south of them',
      },
    ],
    complete: [
      'He ran off SQUELCHING. You could hear him all the way to the customs house. Squelch. Squelch. Squelch.',
      'You\'re an honorary Rimeling now. That means you get our two best bottles, and you\'re on our side forever.',
    ],
    reward: { orbs: 5, coins: 50, potions: ['speed:l', 'damage:l'], crate: 'item-common', also: ['keep:groundbait:4', 'xp:fishing:200'] },
  },

  // ── 3. Short Weight: the holes themselves ────────────────────────────
  {
    id: 'rimefast-s-short-weight', area: 'rimefast', name: 'Short Weight', giver: 'rimefast-augur',
    skill: { id: 'fishing', at: 25 },
    offer: [
      'Every fish out of these holes goes over the Prince\'s scales, and a tenth goes to the palace kitchens.',
      'Only Weighmaster Tare\'s tenth is more like a third. His scales lie. I can\'t prove it. He does the weighing.',
      'But there\'s one fish he can\'t lie about. Frost Char. They come up so cold they weigh the same on anything.',
      'You\'ve the arms for the ice now. I wouldn\'t have said so to most. I haven\'t said so to most.',
    ],
    accept: [
      'Mind the gauge down there. The ice closes in on it while you reel, so be quick and be gentle. Both.',
      'I know that\'s no help. It was no help when my father said it.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'caught:rimefast-holes', count: 5 }, hint: 'Land 5 fish through the Rimefast Holes. The ice closes the gauge, so do not dawdle' },
      {
        objective: {
          kind: 'deliver', npc: 'rimefast-augur', item: 'fish-frost-char', count: 3,
          lines: [
            'Look at the bellies on them. Like three little sunsets. Now, on my scale: nine pounds and a bit.',
            'And on Tare\'s, while he\'s at his lunch... six. He calls it six. With a red pencil.',
            'That\'s three. A court wants a case. Get me the sort of fish he\'d have to write down in ink.',
          ],
        },
        hint: 'Catch 3 Frost Char in the Rimefast Holes and bring them to Old Tom Augur',
      },
      { objective: { kind: 'trade', what: 'grade:silver@water', count: 4 }, hint: 'Land 4 silver fish (or better) in the Reach, big enough that nobody can argue' },
      {
        objective: {
          kind: 'talk', npc: 'rimefast-gimlet',
          lines: [
            'Tom wants his weights checked? By me? I run a shop. I know EXACTLY what things weigh. It\'s the whole job.',
            'These are honest. And this one\'s Tare\'s. Hollow. Look, it floats. He\'s been weighing fish with a cork.',
          ],
        },
        hint: 'Have Gimlet at the shop check both sets of weights',
      },
      {
        objective: { kind: 'duel', area: 'rimefast', foe: {
          id: 'rimefast-short-weight-duel',
          court: 'rimefast',
          name: 'Thumb on the Scale',
          foeName: 'Weighmaster Tare',
          foeElement: 'justice',
          difficulty: 3,
          gimmick: '',
          at: { x: 1640, y: 960 },
          look: { body: 0xd0b8a0, accent: 0x5a5a6a, hat: 'tophat', traits: ['glasses', 'book'], size: 1.15 },
          challenge: [
            'Comparing weights is an offence against the Prince\'s measure. Which is the only measure.',
            'I find you guilty. I find everyone guilty. It saves on paperwork.',
          ],
          beaten: ['The scales… the scales are in the hole. Number three. Well. I suppose that\'s the true weight of them.'],
          coins: 60,
        } },
        hint: 'Settle with Weighmaster Tare by the fishing holes',
      },
    ],
    complete: [
      'His scales are at the bottom of hole number three, and the cork came back up. It\'s on my mantelpiece.',
      'Honest weight. Do you know what that\'s worth in a place like this? About this much. I weighed it.',
    ],
    reward: { orbs: 6, coins: 70, also: ['good:pearl:3', 'keep:groundbait:4', 'xp:fishing:480'] },
  },

  // ── 4. The Tithe Hole: the ship, the names, and Prince Hoarfrost ─────
  {
    id: 'rimefast-s-tithe-hole', area: 'rimefast', name: 'The Tithe Hole', giver: 'rimefast-flurry',
    requires: { questDone: 'rimefast-s-iced-shut' },
    offer: [
      'Below the palace steps there\'s a hole the Prince keeps open. Households that still can\'t pay go down it.',
      '"To the Queen\'s keeping." He watches from the window. He says nothing. He just watches, so tidily.',
      'When he falls, the harbour thaws, and somebody should sail after them. We have one ship. She is frozen in.',
      'So: names first. Then the ship. Then him. I made a list. I make a lot of lists.',
    ],
    accept: ['Ask Widow Firth. She has a name for me. She always has the same name.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'rimefast-tallis',
          lines: [
            'Arn Firth. Net-mender. Went down the hole the second winter, when we were two weeks short.',
            'Write him down as Arn. Not "the Firth household". And say he always paid, before.',
          ],
        },
        hint: 'Ask Widow Firth for the name she gives',
      },
      { objective: { kind: 'defeat', encounter: 'rimefast-icebreaker' }, hint: 'Beat Captain Floe, so his Rimebiter cannot plough the Promise under' },
      {
        objective: {
          kind: 'talk', npc: 'rimefast-hackle',
          lines: [
            'Cut her collar? I\'ve been aching to. Three winters looking at that hull, wanting to.',
            'I can saw her round in a day. But a saw sticks in cold ice. I want oil on the blade, and a lot of it.',
          ],
        },
        hint: 'Talk to Hackle the ice-sawyer by the Merrow\'s Promise',
      },
      {
        objective: {
          kind: 'deliver', npc: 'rimefast-merrow', item: 'good:oil1', count: 10,
          lines: [
            'Ten measures. Half for the saw and half for her rudder pins. She\'ll want to turn left, the first morning.',
            'Hear that? That groan? That\'s not the ice. That\'s her. She\'s stretching.',
            'She can carry sixty. Tell Flurry to keep writing names until it comes to sixty. And then keep writing.',
          ],
        },
        hint: 'Bring 10 Sweet Oil to Captain Merrow aboard the Promise',
      },
      { objective: { kind: 'visit', area: 'rimefast', at: { x: 1760, y: 600 }, r: 80, label: 'The Tithe Hole' }, hint: 'Stand at the Tithe Hole below the palace, where he can see you' },
      { objective: { kind: 'prince', prince: 'hoarfrost' }, hint: 'Climb the palace steps and bring down Prince Hoarfrost' },
    ],
    complete: [
      'I read him every name. Arn first. He listened to all of them. He didn\'t say a word.',
      'Then he asked me to open the window. Thank you.',
      'This crate was left at the palace by people who could pay. Use what is in it.',
    ],
    reward: { orbs: 7, coins: 90, crate: 'treasure-rare', also: ['stone:xp:1', 'marks:10'] },
  },
];
