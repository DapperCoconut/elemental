import type { QuestDef } from '../../../../IslesTypes';

/**
 * Four stories that go down into the Underbones and come up with something the Empress's tidiness took: honest iron, a dead man's
 * ring, a hymnbook's worth of names, and the strings the Prince's dancers hang from. They teach the seam, the guardian's nest,
 * the fossils this mine is best for, and kegs.
 */
export const OSSUARY_QUESTS: QuestDef[] = [
  {
    id: 'ossuary-s-deep-well', area: 'ossuary', name: 'What the Well Keeps', giver: 'ossuary-brandt',
    offer: [
      'I used to wind water out of this well. Then it was marrow. Now it\'s ore, off the Underbones, by the bucket.',
      'Half of every bucket goes up the hill. The Leech-Warden sees to it. He takes the half, then bleeds the rest.',
      'Sets his leeches on the boneiron and sells what they suck out of it as "tonic". The rest snaps like biscuit.',
      'Cut me a tubful he hasn\'t been at. I\'ll weigh it in front of him and we\'ll see whose it is.',
    ],
    accept: [
      'Hollin Mattock sank that shaft. Ask him how it likes to be dug. It has opinions.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'ossuary-mattock', lines: [
            'The mine? North side, past the keep. The hill put it there. I only dug where it was already hollow.',
            'Boneiron\'s the white seam. Strike when the mark\'s in the bright part. And take your time with the old things.',
            'There\'s creatures pressed in that rock that nobody buried. Good ones, whole. Best digging for them anywhere.',
          ],
        },
        hint: 'Ask Sexton Hollin Mattock on the Lily Road about the Underbones',
      },
      { objective: { kind: 'trade', what: 'mined:boneiron', count: 12 }, hint: 'Dig 12 Boneiron in the Underbones' },
      { objective: { kind: 'trade', what: 'vein', count: 1 }, hint: 'Clear out a whole vein (Mining 5)' },
      {
        objective: {
          kind: 'deliver', npc: 'ossuary-brandt', item: 'good:boneiron', count: 8, lines: [
            'Hear that? Ring it. Like a bell with a cold. That\'s iron that\'s still got its marrow in.',
            'That\'s ours. All of it. Not half, not a leech\'s worth. All.',
            'And there\'s Sallow coming down the steps with his jar. Stand by me, would you?',
          ],
        },
        hint: 'Bring Old Brandt at the Deep Well 8 Boneiron',
      },
      {
        objective: {
          kind: 'duel', area: 'ossuary',
          foe: {
            id: 'ossuary-deep-well-duel',
            court: 'ossuary',
            name: 'Bled Dry',
            foeName: 'Leech-Warden Sallow',
            foeElement: 'slime',
            difficulty: 4,
            gimmick: '',
            at: { x: 1960, y: 1150 },
            look: { body: 0xc8c0a8, accent: 0x4a5a3a, hat: 'tophat', traits: ['satchel', 'glasses'], size: 1.05 },
            challenge: [
              'A whole tub kept back from the tithe? That\'s an irregularity, and irregularities need bleeding.',
              'My leeches are very hungry. They are always very hungry. Hold still for them.',
            ],
            beaten: ['My jars. My lovely jars. ...Fine. The well\'s yours. Half of it. All of it. Stop hitting me.'],
            coins: 70,
          },
        },
        hint: 'Drive Leech-Warden Sallow off the Deep Well',
      },
    ],
    complete: [
      'Sallow\'s leeches are in the marrow where they belong, and he\'s gone up the hill without his jars.',
      'Every bucket out of this well is honest weight from today. Take a share of the first one.',
    ],
    reward: { orbs: 5, coins: 50, also: ['good:saltpetre:4', 'good:clinker:4', 'xp:mining:200'] },
  },

  {
    id: 'ossuary-s-ewan', area: 'ossuary', name: 'Bed Nine', giver: 'ossuary-nell', skill: { id: 'mining', at: 12 },
    offer: [
      'My Ewan came down the hill in the summer, dead of the hedges. They put him in the beds without his name.',
      'I want something of him back. His ring. I don\'t mind what else. They\'d have put it in the ground with him.',
      'The Registrar knows which bed. Will you ask him for me? I can\'t go in there. I\'ve tried.',
    ],
    accept: [
      'Thank you. Be gentle with Pallid. He writes things down because it is the only thing he is allowed to do.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'ossuary-pallid', lines: [
            'Ashby. Ewan. Entered the third of Fallow. Nine stone four, much reduced. Bed nine, row two, the Long Beds.',
            'I have his name in the margin. Here. You see? Very small. I am sorry it is so small.',
            'But rings do not stay where they are put. Small heavy things sink. They go through the beds, into the mine.',
            'Ribsworth has a nest down there, on the third floor. Mattock says it glitters. Nobody has asked for it back.',
          ],
        },
        hint: 'Ask Registrar Pallid which bed Ewan Ashby went into',
      },
      { objective: { kind: 'trade', what: 'guard:ossuary:3', count: 1 }, hint: 'Beat Ribsworth on the third floor of the Underbones' },
      {
        objective: {
          kind: 'deliver', npc: 'ossuary-knell', item: 'good:amber', count: 3, lines: [
            'Found in the nest, was it? E.A., inside the band. That\'s him. The stone\'s gone. She\'d see that first thing.',
            'Amber, that was. His eyes weren\'t good, he liked a stone you could find in the dark. Hold it up.',
            'There\'s something in it. A bee. Ewan kept bees, didn\'t he? Three pounds short on the honey. Look at that.',
          ],
        },
        hint: 'Bring Abelard Knell 3 Amber from the Underbones, to mend the ring',
      },
      {
        objective: {
          kind: 'talk', npc: 'ossuary-mattock', lines: [
            'That\'s Ewan\'s. He waved to me with that hand every market day. Listen, Grubb turns row two.',
            'He says what\'s in the beds is his. He heard a ring came up. He\'s stood in bed nine with a fork, waiting.',
          ],
        },
        hint: 'Show the ring to Sexton Hollin Mattock',
      },
      {
        objective: {
          kind: 'duel', area: 'ossuary',
          foe: {
            id: 'ossuary-ewan-duel',
            court: 'ossuary',
            name: 'Turned Under',
            foeName: 'Turner Grubb',
            foeElement: 'death',
            difficulty: 4,
            gimmick: '',
            at: { x: 1920, y: 1390 },
            look: { body: 0xa08a70, accent: 0x3a2a20, hat: 'hood', traits: ['tool', 'bandage'], size: 1.3 },
            challenge: [
              'Them\'s mine. What the fork turns up, the turner keeps. Rule of the beds, older than you.',
              'Rings, buttons, teeth. Nobody misses \'em. Nobody\'s allowed to. Put them back in the loam.',
            ],
            beaten: ['Take the trinkets. Take \'em. ...I kept a jar of them. Hundreds. I\'ll give them to Pallid. He can work out whose.'],
            coins: 70,
          },
        },
        hint: 'Turner Grubb wants Ewan\'s ring. Stand your ground in the Long Beds',
      },
    ],
    complete: [
      'His ring. Oh, it\'s been in the ground and it still shines. He polished it every Sunday on his sleeve.',
      'That isn\'t the old stone. …It\'s got a bee in it. Who thought of that? Who would think of that?',
      'Take this. It was the honey money. The three pounds. I don\'t want it in the house.',
    ],
    reward: { orbs: 6, coins: 65, also: ['good:amber:6', 'keep:keg:2', 'stone:luck:1'] },
  },

  {
    id: 'ossuary-s-book-of-lights', area: 'ossuary', name: 'The Book of Lights', giver: 'ossuary-wilfrida', skill: { id: 'mining', at: 25 },
    offer: [
      'The Book of Lights is our hymnbook. Every hymn in it has the names of the rendered hidden in its verses.',
      'Choirmaster Hushwell took it "for revision". He wants a court with no hymns, no names, only quiet.',
      'I know most of it by heart. But I\'m sixty-eight, and my heart is where I keep my keys as well.',
      'I want those names on something he can\'t tear.',
    ],
    accept: [
      'Ask Tobiah at the Rattling Jaw first. That boy sees everything that comes along the Lily Road.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'ossuary-tobiah', lines: [
            'The Choirmaster? He burnt it. In the Jaw\'s own grate, a page at a time, and then he asked for the bill.',
            'Coccyx read them over his shoulder as they went in. He\'s got a memory like a drain. He wrote them on the wall.',
            'So we\'ve GOT the names. We\'ve just got them behind the barrels. Somebody should put them somewhere proper.',
          ],
        },
        hint: 'Ask Tobiah at the Rattling Jaw which way the Choirmaster went',
      },
      { objective: { kind: 'trade', what: 'mined:fossil', count: 2 }, hint: 'Dig 2 Fossils out of the Underbones. Finish them by hand (Mining 25)' },
      {
        objective: {
          kind: 'deliver', npc: 'ossuary-knell', item: 'good:fossil', count: 2, lines: [
            'Look at this fellow. Nobody wrote him down, nobody said he could stay, and there he is. Every rib.',
            'I\'ll cut the names round the edge. It\'s the one stone in this hill that\'s already good at remembering.',
            'It should go up on the Pruned\'s Wall. Not under it. ON it. Ask little Lily where. She knows every stone of it.',
          ],
        },
        hint: 'Bring Abelard Knell 2 Fossils to carve',
      },
      {
        objective: {
          kind: 'talk', npc: 'ossuary-lily', lines: [
            'Next to Tam! He\'s only a hedge, but he\'d like the company. I put lilies there and the Gardener cuts them.',
            'He\'ll take yours down too. For tidiness. You\'d have to make him stop. I\'ve tried. I\'m only up to his knee.',
          ],
        },
        hint: 'Ask Lily Quill in the Long Beds where on the Wall it should go',
      },
      { objective: { kind: 'defeat', encounter: 'ossuary-bone-garden' }, hint: 'Beat Gardener Sternum in the Bone Garden so the Wall is left alone' },
      {
        objective: {
          kind: 'duel', area: 'ossuary',
          foe: {
            id: 'ossuary-hymnbook-duel',
            court: 'ossuary',
            name: 'Vespers',
            foeName: 'Choirmaster Hushwell',
            foeElement: 'silence',
            difficulty: 4,
            gimmick: '',
            at: { x: 900, y: 530 },
            look: { body: 0xe8dcd0, accent: 0x1a1418, hat: 'mitre', traits: ['book', 'mask'], size: 1.1 },
            challenge: [
              '…',
              'Shh. The names are untidy. The hymns are untidy. A court that sings is a court that remembers.',
              'Give me the stone. Then nobody will have to say anything ever again.',
            ],
            beaten: ['...Fine. Sing, then. Sing all of them. I suppose I always knew the words.'],
            coins: 70,
          },
        },
        hint: 'Face Choirmaster Hushwell outside the chapel',
      },
    ],
    complete: [
      'It\'s up. Every name, round the edge of a thing that\'s been dead ten thousand years and looks very well on it.',
      'Lily\'s put flowers under it. Sternum walked past and looked at them, and then he went and got a vase.',
      'Tonight we sing every one of them, as loud as we like. This is from the collection plate. I asked the saints.',
    ],
    reward: { orbs: 7, coins: 80, potions: ['clock:b'], also: ['good:fossil:1', 'good:boneiron:10', 'marks:10'] },
  },

  {
    id: 'ossuary-s-unstrung', area: 'ossuary', name: 'Cut the Strings', giver: 'ossuary-mattock', skill: { id: 'mining', at: 32 }, requires: { questDone: 'ossuary-s-ewan' },
    offer: [
      'You heard the clicking? That\'s the nave. The Prince keeps the best bones and strings them up as dancers.',
      'Hundreds of them, hanging from the Rood, for his mother\'s festivals. Ewan Ashby\'s up there. I know his knee.',
      'I\'ve followed the strings down. Through the floor, and the crypt, and the hill. They\'re tied off in my mine.',
      'Sixth floor, round a rock the size of a cottage. You can\'t cut that string. But I think you could do the rock.',
    ],
    accept: [
      'Saltpetre and clinker, at a bench. Make more kegs than you want. You always want more than you want.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'craft:keg', count: 1 }, hint: 'Make Powder Kegs at a workbench (2 Saltpetre and 2 Clinker)' },
      { objective: { kind: 'trade', what: 'blast3', count: 2 }, hint: 'Break 3 or more ores with one keg, twice. Hollin wants to see you can aim one' },
      {
        objective: {
          kind: 'deliver', npc: 'ossuary-mattock', item: 'good:boneiron', count: 20, lines: [
            'That\'ll hold the roof. I\'ve put a chair in there. For if he wants to come and see what he was holding.',
            'Ribsworth sleeps against that rock. Go and wake him politely, and then set your kegs where he was lying.',
          ],
        },
        hint: 'Bring Sexton Mattock 20 Boneiron to prop the sixth floor',
      },
      { objective: { kind: 'trade', what: 'guard:ossuary:6', count: 1 }, hint: 'Beat Ribsworth on the sixth floor of the Underbones, where the strings are tied off' },
      {
        objective: {
          kind: 'talk', npc: 'ossuary-pallid', lines: [
            'All of them. In one go. It sounded like applause. I was under my desk, and then I had my pen out.',
            'I have counted them twice. I have a name for every one. In the column. I am using the large nib.',
            'He is in there with the ends of the strings in his hands. I do not think anybody has told him what to do next.',
          ],
        },
        hint: 'Ask Registrar Pallid what came down in the nave',
      },
      { objective: { kind: 'prince', prince: 'sinew' }, hint: 'Go into the Ossuary Throne and bring down Prince Sinew' },
    ],
    complete: [
      'No more clicking. I keep waking up to listen to it not happening.',
      'I\'ll bury them properly, each in their own bed, with their names off Pallid\'s columns.',
      'This was in the Prince\'s offering-box. He told me to give it to you. He said "thank you". Strange lad.',
    ],
    reward: { orbs: 6, coins: 95, also: ['good:fossil:2', 'good:amber:8', 'keep:keg:4', 'marks:14'] },
  },
];
