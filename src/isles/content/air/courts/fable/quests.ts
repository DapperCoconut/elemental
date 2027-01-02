import type { QuestDef } from '../../../../IslesTypes';
import { BLOTWELL, MARIONNE, TREACLE, TWELVE } from './foes';
import {
  NPC_ANSEL, NPC_BRAMWELL, NPC_CORWIN, NPC_ELLA, NPC_LACEY, NPC_PELL, NPC_QUIRE, NPC_TOBIAH, NPC_WICK, NPC_YARROW,
  Q_CHAPTER, Q_CRUMBS, Q_PAGE, Q_STRINGS,
} from './npcs';

/** Fable is a gardeners' court, and its garden is where a beanstalk is worth climbing. */

const AREA = 'fable';

export const FABLE_QUESTS: QuestDef[] = [
  {
    id: Q_PAGE, area: AREA, name: 'The Unburnt Page', giver: NPC_YARROW,
    offer: [
      'They burned my book this morning. I know it by heart, every word, and I can\'t afford to say a line of it.',
      'But writing costs no breath. I could write it all down again by Friday. Only, paper is licensed too.',
      'So I asked Quire what paper is, when nobody is licensing it. It\'s flax, dear. It\'s only flax.',
    ],
    accept: ['There\'s a garden past the three little houses. Flax is up in minutes. I\'ll sharpen something.'],
    stages: [
      { objective: { kind: 'trade', what: 'harvest:flax', count: 3 }, hint: 'Grow and harvest 3 Flax in the garden past the three little houses' },
      {
        objective: {
          kind: 'talk', npc: NPC_QUIRE,
          lines: [
            'Flax! I have not pulped my own sheets since I was an apprentice. Forty leaves, and not a watermark on them.',
            'They want sewing. Thread out of a shop is numbered. Silk briar out of a garden is just a bush with opinions.',
          ],
        },
        hint: 'Take the flax to Quire Hollowell at The Last Page',
      },
      { objective: { kind: 'trade', what: 'harvest:silkbriar', count: 2 }, hint: 'Grow and harvest 2 Silk Briars for thread' },
      {
        objective: {
          kind: 'talk', npc: NPC_QUIRE,
          lines: [
            'Sewn. Plain boards. And on the spine, "Drains: Their Care and Upkeep". Nobody ever burned a book on drains.',
            'Take her the pages. I will be in here, licensing things, in a loud voice.',
          ],
        },
        hint: 'Bring the thread to Quire Hollowell',
      },
      {
        objective: {
          kind: 'talk', npc: NPC_YARROW,
          lines: [
            'Hush now, I\'m writing. "There was once a girl who walked down through the clouds." There. That\'s her out.',
            'Two hundred pages, and my hand\'s like a claw. Is that man sniffing? He is. He can smell wet ink, that one.',
          ],
        },
        hint: 'Bring the blank book to Granny Yarrow on the square',
      },
      { objective: { kind: 'duel', area: AREA, foe: BLOTWELL }, hint: 'Stop Censor Blotwell at the bonfire before he burns the book again' },
    ],
    complete: [
      'The girl who walked down through the clouds. I can feel it through the cover. It isn\'t even dry.',
      'I\'ll never read it aloud. I\'ll lend it, though. One reader at a time, under a shawl. Take this, dear.',
    ],
    reward: { orbs: 6, coins: 45, also: ['seed:silkbriar:2', 'seed:flax:4'] },
  },
  {
    id: Q_CRUMBS, area: AREA, name: 'Breadcrumbs', giver: NPC_ANSEL, skill: { id: 'gardening', at: 26 },
    offer: [
      'Somebody lays a trail of sugar crumbs down into the wood every night, and the children follow it.',
      'At the end is Mother Treacle\'s tollhouse. A sweet for a breath, she says. They don\'t know what that costs.',
      'My twins are in her larder. I\'ve walked round it forty times with my axe. The door won\'t open for a grown man.',
      'But it has a chimney. Every one of these stories has a chimney.',
    ],
    accept: ['First we spoil the trail. Cinder beans are warm. Put those down, and no child will look twice at a crumb.'],
    stages: [
      { objective: { kind: 'trade', what: 'harvest:cinderbean', count: 3 }, hint: 'Grow and harvest 3 Cinder Beans to lay over the sugar trail' },
      {
        objective: {
          kind: 'talk', npc: NPC_LACEY,
          lines: [
            'Ansel wants to get over a roof? Well, you don\'t want a ladder. She hears ladders. You want a beanstalk.',
            'It has somebody living on every leaf, and they are not pleased to be visited. But nobody hears it come.',
            'Mine came down with a boot on the end of it. That\'s the only thing I\'d watch for.',
          ],
        },
        hint: 'Ask Mother Lacey at the boot how to get onto a roof quietly',
      },
      { objective: { kind: 'trade', what: 'harvest:beanstalk', count: 1 }, hint: 'Grow a Beanstalk, and harvest it. Somebody lives on every leaf' },
      {
        objective: {
          kind: 'talk', npc: NPC_ANSEL,
          lines: [
            'Up over the roof and down the chimney with it. I called, and two little hands took hold. Then two more.',
            'They\'re down! They\'re behind the woodpile. Gretl has brought the doorknob. It\'s barley sugar.',
            'And now there\'s a lady on her doorstep with no doorknob. Would you? I\'ll hold the twins.',
          ],
        },
        hint: 'Bring the beanstalk to Ansel Fell by the wood',
      },
      { objective: { kind: 'duel', area: AREA, foe: TREACLE }, hint: 'Face Mother Treacle at her tollhouse door' },
    ],
    complete: [
      'Sticky to the elbows, the both of them. Gretl said "Papa, I owe a lady nine breaths."',
      'I said you don\'t, love. You don\'t owe anyone anything. Here. It\'s from the woodpile money. Take it.',
    ],
    reward: { orbs: 8, coins: 50, also: ['seed:beanstalk:1', 'keep:lureleaf:2'] },
  },
  {
    id: Q_STRINGS, area: AREA, name: 'No Strings', giver: NPC_TOBIAH, skill: { id: 'gardening', at: 30 },
    offer: [
      'They\'ve strung my Pinchbeck up on nine lines from the fly-loft. He plays the squire. Three shows a day.',
      'I asked to buy him back. Marionne laughed. "A boy who never breathes? He\'s worth more than the castle."',
      'He\'s only off the stage between the last show and the first. The castle clock sees to it there\'s no between.',
    ],
    accept: ['Wick the stagehand is a good lad. Ask him how the loft is rigged. Please hurry. The six o\'clock is next.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: NPC_WICK,
          lines: [
            'Nine lines, one cleat, round the back. Easy. But she feels it through her fingers the second he\'s off it.',
            'You\'d need something his weight to hang there instead. And you\'d need an hour when nobody\'s looking.',
            'There isn\'t one. Curtain comes down on the stroke, goes up on the stroke. Ask Ella. She sweeps the clock.',
          ],
        },
        hint: 'Ask Wick Flint how the Playhouse fly-loft is rigged',
      },
      {
        objective: {
          kind: 'talk', npc: NPC_ELLA,
          lines: [
            'An extra hour? Oh, I\'d love one of those. At midnight he strikes the debts, and we\'re three breaths short.',
            'I do sweep the clock. I suppose I could sweep something INTO it. What makes a thing go slow?',
            'Drowsebell. Yes. It nods, and then everything near it nods. I\'ll put it right in among the cogs.',
          ],
        },
        hint: 'Ask Ella Hearthstone on the castle road about the clock',
      },
      { objective: { kind: 'trade', what: 'harvest:drowsebell', count: 1 }, hint: 'Grow and harvest a Drowsebell' },
      { objective: { kind: 'duel', area: AREA, foe: TWELVE }, hint: 'Stop Clockwarden Twelve on the castle road before he winds the clock' },
      { objective: { kind: 'trade', what: 'giant', count: 1 }, hint: 'Harvest a giant, as heavy as a boy. Plant two of a kind side by side' },
      {
        objective: {
          kind: 'talk', npc: NPC_WICK,
          lines: [
            'That\'s him to the ounce. Hup. One off, one on. Nobody in the stalls has noticed. It\'s getting applause.',
            'It\'s getting MORE applause. Oh, she\'s seen. She\'s coming down the ladder. I\'m going to go and be elsewhere.',
          ],
        },
        hint: 'Bring the giant to Wick Flint at the Playhouse',
      },
      { objective: { kind: 'duel', area: AREA, foe: MARIONNE }, hint: 'Face Puppetmaster Marionne in front of the Playhouse stage' },
    ],
    complete: [
      'He walked in on his own two feet. Lime-wood feet. He said "Father, I missed the end of the play."',
      'I said you can make up your own end now. He hasn\'t stopped since. The vegetable is still on. It has a fan.',
    ],
    reward: { orbs: 9, coins: 65, also: ['seed:drowsebell:2', 'keep:lureleaf:3', 'marks:3'] },
  },
  {
    id: Q_CHAPTER, area: AREA, name: 'The Last Chapter', giver: NPC_CORWIN, requires: { questDone: Q_PAGE },
    offer: [
      'Granny Yarrow\'s book is back. Good. Now there\'s one story left that nobody in Fable is allowed to finish.',
      'The Prince\'s own. The Legend of Legend. Every licensed copy stops at "and he was given the pen."',
      'There was an ending once, and it had a tune. I have got all of it but the last note.',
    ],
    accept: ['Pell was on the drawbridge the night it was sung. He\'ll know. He hums when he skims.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: NPC_PELL,
          lines: [
            'The last note? It went low. Very low. It wasn\'t sung, it was rung. She had a flower in her hair. A bellrose.',
            'They ring when they\'re ready. Every one the same note. They tore them all out the morning after.',
          ],
        },
        hint: 'Ask Pell Dabney at the moat how the old tune ended',
      },
      { objective: { kind: 'trade', what: 'harvest:bellrose', count: 1 }, hint: 'Grow and harvest a Bellrose. It rings when it is ready' },
      {
        objective: {
          kind: 'talk', npc: NPC_CORWIN,
          lines: [
            'Give it a flick. Dmmm. That\'s it. That is IT. It goes down. I\'ve been finishing it on the up, like an idiot.',
            'Now for the words. They chained the only one who ever told them. Go to Bramwell. He reads to her.',
          ],
        },
        hint: 'Bring the Bellrose to Corwin Lark on Once Street',
      },
      {
        objective: {
          kind: 'talk', npc: NPC_BRAMWELL,
          lines: [
            'The ending? She told it once, on the square, forty years ago. They chained her by nightfall.',
            '"And the boy was given the pen, and wrote himself a hero, and wrote the rest of us as his crowd."',
            '"And the crowd closed its books, one by one, and the hero was left all alone on his page." That\'s it.',
            'Go and read it to him. He\'s never once heard it. He\'s up in Evermore, waiting for applause.',
          ],
        },
        hint: 'Ask Bramwell Oakes at the dragon\'s tower for the old ending',
      },
      { objective: { kind: 'prince', prince: 'legend' }, hint: 'Tell Prince Legend the end of his story at Castle Evermore' },
    ],
    complete: [
      'You read him his ending and he couldn\'t argue with it. A hero, alone on a page. Nobody clapping.',
      'I\'ve put it in a song. Seven verses, sung in the open. Here, this is a crate the crowd threw. At me, I think.',
    ],
    reward: { orbs: 9, coins: 90, crate: 'treasure-rare' },
  },
];
