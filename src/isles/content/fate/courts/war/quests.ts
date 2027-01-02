import type { QuestDef } from '../../../../IslesTypes';
import { CADENCE, CALLED_UP, TRENCH_STEW } from './foes';
import { Q_CADENCE, Q_CALLED, Q_ONE, Q_STEW } from './npcs';

/**
 * The War Court's four stories, fought from the dock the sappers cut in the side of the hill. The last court before the House, so
 * they show what the Draw costs at the end of the line: letters that never arrive (Nan), a drum that tells the crank which ball to
 * palm (Kit), six hundred lads who have not had a hot dinner since the spring (Dunne), and the boy whose number never comes up
 * (Aubade). The House sends everything it would rather forget out to sea, and this court pays a bounty on whatever swallowed it.
 */
export const WAR_QUESTS: QuestDef[] = [
  {
    id: Q_CALLED, area: 'war', name: 'Called Up', giver: 'war-nan',
    offer: [
      'My Tam. 0917. Drawn three Sundays running and marched up here, and he hasn\'t written once.',
      'He PROMISED. Every day, he said. I\'ve stood at that post box so long a bird\'s been at my hat.',
      'He\'s in the line past the trench. They won\'t let mothers over the crossings. They\'d let you.',
    ],
    accept: [
      'The west crossing. Look for a boy with my chin and his father\'s ears. Thank you. Go.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'war-tam', lines: [
            'Not WRITTEN? I\'ve written every day! Thirty-one letters! I did a drawing of the trench! It\'s got labels!',
            'They go in the sack, and the sack goes down the dock, and the post boat takes it. And it\'s never come back.',
            'Nobody\'s had a letter. Nobody in the whole line. We all thought our mums were cross with us.',
          ],
        },
        hint: 'Find Tam Pellow in the line north of the trench, by the west crossing',
      },
      {
        objective: {
          kind: 'talk', npc: 'war-wade', lines: [
            'The post boat? Swallowed. Gulper. Big round thing, all mouth. It had the boat, the sack, and Dennis.',
            'Dennis got out. He won\'t say how. The letters are still in there, and there\'s a bounty.',
            'This court pays for every Gulper you burst. Stand off and let it have your broadside. Don\'t let it kiss you.',
          ],
        },
        hint: 'Ask Ishbel Wade at the War Dock, west of the barracks, about the post boat',
      },
      { objective: { kind: 'trade', what: 'gulper@fate', count: 1 }, hint: 'Cast off from the dock and burst a Gulper in Lotterhaven\'s water (Seafaring 8)' },
      {
        objective: {
          kind: 'talk', npc: 'war-nan', lines: [
            '(She opens them one at a time and lays them along the board to dry.) "Dear Ma, I\'m fine." "Dear Ma, I\'m fine."',
            '"Dear Ma, I\'m fine, this is the trench, that\'s me, that\'s a rat, he is called Ma after you, no offence."',
            'Thirty-one. He did. He did write. …The last one\'s not to me. It says "Dear anybody, can I please come home."',
          ],
        },
        hint: 'Take the wet sack of letters to Nan Pellow by the Draw board',
      },
      { objective: { kind: 'trade', what: 'cargo@fate', count: 1 }, hint: 'Every mother on the hill wants to write back. Take a cargo from the dock and land it, with the post on top' },
      { objective: { kind: 'duel', area: 'war', foe: CALLED_UP }, hint: 'The Provost-Marshal has Tam\'s Lot on his belt. Take it back, by the west crossing' },
    ],
    complete: [
      'He came down the Muster Road with his coat open and no Lot at his throat, and nobody stopped him.',
      'He\'s nobody\'s number now. My boy. Nobody\'s. He\'s brought the rat. We\'re getting on very well, considering.',
      'Here. It\'s what we saved for the re-draw. Never needed it. And there\'s one letter left over. It\'s for Dennis.',
    ],
    reward: { orbs: 12, coins: 120, also: ['keep:chum:4', 'keep:patch:3', 'xp:seafaring:1000'] },
  },

  {
    id: Q_CADENCE, area: 'war', name: 'The Draw Cadence', giver: 'war-kit',
    offer: [
      'The Drum-Major writes a new cadence for the Draw every week. Every Monday he throws the old one in the sea.',
      'In a drum. With a cannonball in. He salutes it. I said why, and he said "tradition", and I said since when.',
      'The crank-man never looks at the Wheel, see. He watches my sticks. When I play a double, he slows the crank.',
      'I think it spells numbers. But I only ever get the one page, and then it\'s gone. I want to see them together.',
    ],
    accept: [
      'Ask Ishbel at the dock where things go when you throw them in. She knows. She throws in a LOT.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'war-wade', lines: [
            'Tattoo\'s drums? They don\'t sink. He thinks they sink. I\'ve watched nine years of them bob off round the point.',
            'The current has them. Ride it ring to ring and you\'ll go where they go, quick, and feel like a king.',
            'They fetch up on wrecks. Everything does. And take some Ghost Salt off one, it\'ll bring up the ink.',
          ],
        },
        hint: 'Ask Ishbel Wade at the War Dock where a thrown drum goes',
      },
      { objective: { kind: 'trade', what: 'current@fate', count: 2 }, hint: 'Ride 2 currents off Lotterhaven, ring to ring, the way the drums went (Seafaring 5)' },
      { objective: { kind: 'trade', what: 'wreck@fate', count: 3 }, hint: 'Search 3 wrecks in Lotterhaven\'s water for the Drum-Major\'s drums' },
      {
        objective: {
          kind: 'deliver', npc: 'war-quill', item: 'good:sea4', count: 6, lines: [
            'A pinch on the page… and up it comes. Oh, how nice. Oh, I do like ink. Now lay them side by side.',
            'The doubles all fall on the same beats. Every week. That is a number. That is a number. That is the Mayor.',
            'Nine years of Sundays, and it\'s the same forty Lots being let slip. Drummed. In front of everyone. To a tune!',
            'This is proof. I have never held any before. It is heavier than I expected. …He has seen us.',
          ],
        },
        hint: 'Bring Quill Tally at the Drafting stage 6 Ghost Salt off the wrecks, for the faded ink',
      },
      { objective: { kind: 'duel', area: 'war', foe: CADENCE }, hint: 'Beat Drum-Major Tattoo at the Drafting Wheel before he takes the pages back' },
    ],
    complete: [
      'Tally copied them three times and locked the copies in three places. Proof! Real proof, in ink!',
      'I\'m going to play a new cadence on Sunday. My own. If you write it down it spells BUM. Tally checked.',
      'Here. Tally paid me for the pages. And for the drums. He\'s got all nine years of them in his bedroom.',
    ],
    reward: { orbs: 13, coins: 125, also: ['good:sea4:6', 'keep:chum:5', 'xp:seafaring:1400'] },
  },

  {
    id: Q_STEW, area: 'war', name: 'Trench Stew', giver: 'war-dunne', skill: { id: 'seafaring', at: 75 },
    offer: [
      'The line eats hard tack and the busted eat what the House leaves. Six hundred of us. Nothing hot since spring.',
      'I asked for meat. Captain Moil says meat comes out of stores, and stores belongs to the House. That\'s that.',
      'But I\'ve been sat here looking at the sea, and I thought: that\'s not stores.',
      'And there\'s one thing in it that\'d do six hundred. I\'ve seen its back go by. It took ten minutes.',
    ],
    accept: [
      'Ask Old Hask at the House step. He was a cook before he was a number. He\'ll want to know what sort of pot.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'war-hask', lines: [
            'A Leviathan. You want me to cook a LEVIATHAN. …How long is it? No. Don\'t show me with your arms.',
            'I\'d want salt. I\'d want stock, a great deal. And there\'s not a pot on this isle that\'d take it lying down.',
            'Except. Hang on. What\'s long, and thin, and full of water already, and got a fire-step all down one side?',
            'We cook it in the TRENCH.',
          ],
        },
        hint: 'Ask Old Hask on the House step how you would cook one',
      },
      { objective: { kind: 'trade', what: 'gulper@fate', count: 2 }, hint: 'Burst 2 Gulpers off Lotterhaven for the stock. Throw Chum over the side to fetch one (Seafaring 22)' },
      {
        objective: {
          kind: 'deliver', npc: 'war-hask', item: 'good:sea4', count: 8, lines: [
            'Salt. Real salt. …Sorry. Give me a minute. You forget there\'s such a thing as a bit of salt.',
            'The sap\'s on. We\'ve got the fires lit right along the step. Don\'t let anybody get in, it\'s lovely.',
            'Now how are you going to get a sea monster up a hill? Ask Maud. She\'s got horses. She\'s got one good one.',
          ],
        },
        hint: 'Bring Old Hask 8 Ghost Salt, off wrecks and ghost ships',
      },
      {
        objective: {
          kind: 'talk', npc: 'war-maud', lines: [
            'I\'ll not have Nutmeg pull it. She\'s nineteen. Her number\'s up every Sunday and she\'s never once been let off.',
            'You can have the other six, if Lance lets go of them. He won\'t. He\'s got a tournament. He\'s ALWAYS got one.',
            'So knock him off. And while he\'s lying there, get him to sign this. It says Nutmeg\'s retired. I\'ve done the dots.',
          ],
        },
        hint: 'Ask Maud Farrow at the tilt yard stable about horses',
      },
      { objective: { kind: 'defeat', encounter: 'war-tilt-yard' }, hint: 'Unhorse Jouster Lance (Tilt Yard), and get his signature' },
      { objective: { kind: 'trade', what: 'leviathan@fate', count: 1 }, hint: 'Sink a Leviathan in Lotterhaven\'s water (Seafaring 75). Enough Chum brings one up. The court\'s guns take half the iron to build' },
      { objective: { kind: 'duel', area: 'war', foe: TRENCH_STEW }, hint: 'Captain Moil has smelt it. Meet him on the House step' },
    ],
    complete: [
      'Six hundred bowls, and the busted had theirs passed over the wall on a pike. They sent the bowls back washed.',
      'The lads sang. Quietly. You don\'t sing loud in a trench. Then Moil joined in. He did the low bit.',
      'Nutmeg had the first carrot. She\'s in the end stall with no shoes on, signed and dotted. She leant on me.',
      'The crate came up out of the sap when we drained it. It had Hask\'s whistle in the lid. He\'s kept that.',
    ],
    reward: { orbs: 15, coins: 170, potions: ['speed:g'], crate: 'item-common', also: ['stone:yield:1', 'good:ambergris:1', 'keep:chum:6', 'marks:15'] },
  },

  {
    id: Q_ONE, area: 'war', name: 'Number One', giver: 'war-aubade', requires: { courtReady: 'war' },
    offer: [
      'All five drill-masters. His Highness has called for his sabre and his good boots.',
      'He will not come out yet. He is at the window that looks on the sea. He stands there every evening. He won\'t say why.',
      'I am a herald. I should know what people are called for. Philippa sewed his first banner. Perhaps she knows.',
    ],
    accept: [
      'Philippa Hem, by the parade ground. Then the carpet. You may stand on it, this once.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'war-philippa', lines: [
            'He wanted to be drawn. When he was eight he sat by the Wheel every Sunday waiting for No. 1. It never came.',
            'He asked his father why. The King laughed and said, "The Wheel loves you, little one." It wasn\'t a comfort.',
            'So he made a boat. He put my swallowtail on it, and a note. "I am Number One. Please call me." Off it went.',
            'He\'s been watching for it ever since. I never had the heart to say. It was made out of a cigar box.',
          ],
        },
        hint: 'Ask Philippa Hem, the banner-maker, about the Prince as a boy',
      },
      { objective: { kind: 'trade', what: 'current@fate', count: 1 }, hint: 'Ride a current off Lotterhaven, the way a cigar box would go' },
      { objective: { kind: 'trade', what: 'wreck@fate', count: 3 }, hint: 'Search 3 wrecks off Lotterhaven for a very small one' },
      {
        objective: {
          kind: 'deliver', npc: 'war-philippa', item: 'good:driftwood', count: 6, lines: [
            'That\'s it. That\'s my stitching. I was dreadful. And he\'s drawn a little man at the front. With a hat.',
            'Twelve years, and it only ever got as far as the point. It was stuck. It wasn\'t that nobody wanted him.',
            'I\'ll give it a new mast. And then somebody ought to answer the note, don\'t you think? Properly. On a form.',
          ],
        },
        hint: 'Bring Philippa Hem 6 Driftwood, to mend the smallest wreck on the sea',
      },
      {
        objective: {
          kind: 'talk', npc: 'war-quill', lines: [
            'I have the form. I have had it nine years. "No. 1. Called." I only ever needed somebody to hand it in.',
            'There. Entered. My hand is quite steady. I\'ve written the name as well. It took ages.',
            'You will have to be the one who calls him. That is how it works. You go up there, and you say his number.',
          ],
        },
        hint: 'Take the note to Registrar Quill Tally at the Drafting stage',
      },
      { objective: { kind: 'prince', prince: 'banneret' }, hint: 'Call Number One. Face Prince Banneret at his pavilion' },
    ],
    complete: [
      'He has taken his Lot off. It is on the map table. The boat is beside it. He has given the little man a name.',
      'He said: "Number One was called." He said it to me, and smiled, and I have never seen him smile.',
      'The marshal\'s purse. He says the Muster is stood down, and a marshal with no muster needs no purse.',
    ],
    reward: { orbs: 14, coins: 200, also: ['stone:luck:1', 'good:sea4:8', 'marks:12'] },
  },
];
