import type { QuestDef } from '../../../../IslesTypes';
import { FOOLS_GOLD, LOT_REGISTER, SHORT_WEIGHT } from './foes';
import { Q_FOOLS, Q_REGISTER, Q_STANDARD, Q_WEIGHT } from './npcs';

/**
 * The Treasury Court's four stories, dug out of the Undervault beside the Great Vault. The House weighs, lends, locks up and laughs,
 * and everything it has ever taken goes down one shaft: a true pound (Agnes), a wedding ring (Jory), a roomful of red marks
 * (Clemency) and the first coin a small boy ever struck (Vane). The mine pays more the longer you stay down in it, which is how the
 * House got like this, and the people at the top of the shaft know it.
 */
export const TREASURY_QUESTS: QuestDef[] = [
  {
    id: Q_WEIGHT, area: 'treasury', name: 'Short Weight', giver: 'treasury-agnes',
    offer: [
      'Nine weeks drawn, nine weeks short. A little short, always. My stake\'s honest. It\'s their weights.',
      'Last week I weighed my cat on their scales. She came out at two ounces. She\'s an enormous cat.',
      'Nell Hammerly at the mint used to keep a true pound. If that went on the pan, the whole queue would see.',
      'I can\'t ask. I\'m drawn. They watch the drawn. Will you?',
    ],
    accept: ['She\'s in the mint yard, by the end press. She\'ll grumble. Let her grumble.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'treasury-nell', lines: [
            'The true pound? They had it off me in the spring. "For cleaning." It came back with a hole in it. I cried.',
            'I could cast another. Not from what they send up here, that\'s half tin. It wants Duskgold, straight from the rock.',
            'There\'s a mine by the big vault door. Ask for Digby Fathom, and don\'t let him tell you about his knees.',
          ],
        },
        hint: 'Ask Nell Hammerly in the mint yard for the true pound',
      },
      {
        objective: {
          kind: 'talk', npc: 'treasury-digby', lines: [
            'Duskgold! Plenty. Now here\'s the one thing to know. Every floor you go down, the rock gives you a bit more.',
            'But only while you STAY down. Come up for a sandwich and it forgets you. So take the sandwich with you.',
            'Ever so like gambling, except you get something. Mind the toad. My knees? Oh, they\'re shocking. Sit down.',
          ],
        },
        hint: 'Ask Digby Fathom at the mine beside the Great Vault how it works',
      },
      { objective: { kind: 'trade', what: 'mined:duskgold', count: 14 }, hint: 'Dig 14 Duskgold in the Undervault. Each floor deeper in one trip gives more' },
      {
        objective: {
          kind: 'deliver', npc: 'treasury-nell', item: 'good:duskgold', count: 10, lines: [
            'Lovely. Lovely! Pour it, strike it, file it. …That is exactly a pound. I can feel it being right.',
            'I\'ve put Agnes\'s name on the bottom, so they can\'t say it\'s theirs. And a picture of the cat.',
            'Set it in the empty pan with the House\'s pound in the other. Do it loudly.',
          ],
        },
        hint: 'Bring Nell Hammerly 10 Duskgold for a true pound',
      },
      {
        objective: {
          kind: 'talk', npc: 'treasury-4017', lines: [
            '(he takes the true pound in both hands, looks at the cat, and sets it on the pan as if it were an egg)',
            '(the beam goes over with a CLANG. A pigeon leaves. The whole queue looks at the House\'s pound, up in the air)',
            '(he may not speak. He points at it. He points at it with both arms. He is having a wonderful day)',
          ],
        },
        hint: 'Give the true pound to No. 4017 by the Scales of Tribute',
      },
      { objective: { kind: 'duel', area: 'treasury', foe: SHORT_WEIGHT }, hint: 'Face Tare-Clerk Ozias Thumb at the Scales before he takes the pound' },
    ],
    complete: [
      'The whole queue saw it. Old Pell the cooper took his cap off and threw it in the air. It\'s on the beam now.',
      'They\'ve paid me back nine weeks of "short". In coin! Here, some of it\'s yours. Most of it\'s yours.',
      'And I\'ve had the cat done again. Fourteen pounds! I always said. She\'s been unbearable.',
    ],
    reward: { orbs: 12, coins: 90, also: ['keep:keg:4', 'good:onyx:3', 'xp:mining:1100'] },
  },

  {
    id: Q_FOOLS, area: 'treasury', name: 'Fool\'s Gold', giver: 'treasury-jory',
    offer: [
      'Ma owes Compound two shillings a day on the re-draw stake. She makes one. You can see the trouble.',
      'She used to have a ring. Da\'s ring. They said she was short, and took it "in kind". It\'s in the vault.',
      'Only it isn\'t! It fell through the floor. Everything heavy does, in the end. And I know who\'s got it.',
      'He\'s called Gerald. He lives down the mine. He\'s a toad. He\'s as big as a shop.',
    ],
    accept: ['He eats shiny things. He\'s not BAD. Could you hit him sort of gently?'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'treasury-digby', lines: [
            'The Vault Toad? He\'s on the third floor, asleep on the way down. And the sixth. And the ninth. We don\'t ask.',
            'He swallows gold. Beat him and he coughs, so stand to one side. I\'ve had a candlestick.',
            'Gerald, is it? …Nobody ever asked him his name. Forty years. Well, I feel dreadful now.',
          ],
        },
        hint: 'Ask Digby Fathom at the mine about the toad',
      },
      { objective: { kind: 'trade', what: 'vein@fate', count: 2 }, hint: 'Clear out 2 whole veins in the Undervault, so he smells gold and sits up' },
      { objective: { kind: 'trade', what: 'guard:treasury:3', count: 1 }, hint: 'Beat the Vault Toad on the third floor of the Undervault. Gently, if you can' },
      { objective: { kind: 'trade', what: 'mined:duskgold', count: 16 }, hint: 'He coughed up a candlestick, a ring, and the way to some good rock. Dig 16 Duskgold' },
      {
        objective: {
          kind: 'deliver', npc: 'treasury-bess', item: 'good:duskgold', count: 12, lines: [
            'That\'s the interest. That\'s the interest for the MONTH. Where did you — you let him talk you into a mine?',
            'What\'s this on top? It\'s a bit sticky. It\'s… (She looks at the inside of it.) "To Bess. Mind the step."',
            'I fell on the step, you see. That\'s how we met. I was carrying a goose. …That\'s the Pool-Reeve at the corner.',
          ],
        },
        hint: 'Bring Bess Farthing on Counting-House Row 12 Duskgold, and what was in the toad',
      },
      { objective: { kind: 'duel', area: 'treasury', foe: FOOLS_GOLD }, hint: 'See off Pool-Reeve Dredgewell Pike on Counting-House Row' },
    ],
    complete: [
      'Ma paid Compound the month, and he weighed it twice and couldn\'t find a fault in it. He had to sit down.',
      'She\'s wearing the ring. She says she isn\'t crying, it\'s the starch. It\'s NOT the starch.',
      'Compound was so upset he left his Economy Potion on our step. You have it. I\'m saving up for a spoon for Gerald.',
    ],
    reward: { orbs: 13, coins: 90, potions: ['economy:l'], also: ['good:duskgold:8', 'keep:keg:4', 'xp:mining:1500'] },
  },

  {
    id: Q_REGISTER, area: 'treasury', name: 'The Lot Register', giver: 'treasury-clemency', skill: { id: 'mining', at: 78 },
    offer: [
      'I copy the Lot Register. The red marks beside some numbers mean "verified", I was told. I checked.',
      'Every red-marked Lot belongs to a favourite of the House, and not one of them has ever been drawn. Not ONE.',
      'The Register\'s too heavy to steal. It\'s in the vault, on a lectern, chained, and there\'s a guard on the door.',
      'But there isn\'t one on the floor. And you\'re the only person I know who\'s been underneath it.',
    ],
    accept: ['I\'ve drawn you a plan. The square is the vault. The cross is the Register. The little man is you. He\'s smiling.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'treasury-dobbin', lines: [
            'A book how big? It could go in the cart, under the grain. Round to the printers in Tosswater, no trouble.',
            'The trouble\'s Levy. He puts a stick through the sacks. He\'s found a cheese, two hams, and my cousin.',
            'If somebody sat Levy down for a bit I\'d be over that bridge like a lady. Clover can gallop. She did it once.',
          ],
        },
        hint: 'Ask Dobbin Haypenny, over the toll bridge, to carry something heavy',
      },
      { objective: { kind: 'defeat', encounter: 'treasury-toll-bridge' }, hint: 'Beat Tollman Levy (Toll Bridge) at the tollbooth, so the cart can cross' },
      { objective: { kind: 'trade', what: 'blast3@fate', count: 3 }, hint: 'Learn to drop a roof neatly: break 3 or more ores with one keg, 3 times, in the Undervault' },
      { objective: { kind: 'trade', what: 'guard:treasury:6', count: 1 }, hint: 'Beat Gerald the Vault Toad on the 6th floor. The vault\'s own floor is the ceiling there' },
      { objective: { kind: 'trade', what: 'mined:onyx', count: 10 }, hint: 'Dig 10 Onyx on the deep floors. A keg set off in a vein follows it, rock to rock (Mining 78)' },
      {
        objective: {
          kind: 'deliver', npc: 'treasury-clemency', item: 'good:onyx', count: 8, lines: [
            'Black ink. Proper black. The green they give us fades in a year. I always wondered why. I don\'t wonder now.',
            'It came down lectern and all? Was the Warden standing on — oh. Is he all right? Did he say anything?',
            '"Mind the book." That\'s what he said, on the way through the floor. I feel rather sorry for him.',
            'He\'s back up. He\'s coming across the forecourt. He\'s still got some lectern.',
          ],
        },
        hint: 'Bring Clemency Sterling by the vault 8 Onyx, to ink a thousand copies',
      },
      { objective: { kind: 'duel', area: 'treasury', foe: LOT_REGISTER }, hint: 'Beat Vault-Warden Hasp Ironside before he takes the Register back' },
    ],
    complete: [
      'They\'re with the printer. A thousand copies by morning. The Draw on Thursday is going to be very quiet.',
      'Dobbin galloped! He lost his hat. He says he\'s never going to look for it, it\'s a better story without.',
      'I\'m sacked, of course. Here\'s my month\'s wages, and a crate nobody has claimed. It may be the cousin.',
    ],
    reward: { orbs: 15, coins: 135, crate: 'treasure-common', also: ['stone:yield:1', 'keep:keg:6', 'good:crossore:2', 'marks:15'] },
  },

  {
    id: Q_STANDARD, area: 'treasury', name: 'The Gold Standard', giver: 'treasury-vane', requires: { courtReady: 'treasury' },
    offer: [
      'All five of his officers. His Highness watched from the dome. He has asked for more gilt.',
      'He is weighed every morning, and every morning he is worth a little more. He had a very small breakfast today.',
      'Before you go in, talk to Nell Hammerly at the mint. She knew him as a boy. Ask about the first coin he struck.',
    ],
    accept: ['Nell first. Then the Exchequer. I shall have the doors opened. I shall not have them polished.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'treasury-nell', lines: [
            'Bullion? He came down to the yard when he was seven. Asked to strike a coin. I let him. It came out all thumbs.',
            'He\'d put a duck on it. He ran and showed the King. "What\'s it worth?" And the King laughed, and laughed.',
            'Nothing, he said, and dropped it down the shaft. And had the boy weighed, in gold, to show him what worth was.',
            'He\'s been weighed every day since. I can still hear it going down. Tink. Tink. Tink. It\'s a very deep shaft.',
          ],
        },
        hint: 'Ask Nell Hammerly about the Prince as a boy',
      },
      {
        objective: {
          kind: 'talk', npc: 'treasury-digby', lines: [
            'Dropped down the shaft? Then it\'s on the sixth or it\'s in the toad. Everything\'s on the sixth or in the toad.',
            'Third time you\'ve been to see him. He\'ll think you\'re courting.',
          ],
        },
        hint: 'Ask Digby Fathom where a coin would land',
      },
      { objective: { kind: 'trade', what: 'guard:treasury:6', count: 1 }, hint: 'Beat Gerald the Vault Toad on the 6th floor, and see what he kept' },
      { objective: { kind: 'trade', what: 'mined@fate', count: 24 }, hint: 'It was under his tongue. Dig 24 of any ore in the Undervault on the way up, for a box to put it in' },
      {
        objective: {
          kind: 'deliver', npc: 'treasury-nell', item: 'good:duskgold', count: 8, lines: [
            'There it is. That\'s his duck. Look at its silly feet. Even the toad wouldn\'t swallow it. He was minding it.',
            'I\'ll not clean it. I\'ll put a chain on it, to go round a neck. There\'s one from the House there already.',
            'Don\'t tell him what it\'s worth. If he asks. You tell him I said it\'s the best duck I ever saw.',
          ],
        },
        hint: 'Bring Nell Hammerly 8 Duskgold, to set the Prince\'s first coin on a chain',
      },
      { objective: { kind: 'prince', prince: 'bullion' }, hint: 'Face Prince Bullion at the Exchequer' },
    ],
    complete: [
      'He came out onto the steps and sat down and started chiselling the gilt off. With his own hands.',
      'He has the duck on. He showed the doorman. He showed the door. He asked me what I thought of its feet.',
      'He asked me what he weighed, without the gold. I said I didn\'t know. He said: good. Then nobody does.',
      'Take the Exchequer\'s purse. He says it was never his, so it may as well be yours.',
    ],
    reward: { orbs: 13, coins: 170, also: ['stone:luck:1', 'good:duskgold:12', 'marks:12'] },
  },
];
