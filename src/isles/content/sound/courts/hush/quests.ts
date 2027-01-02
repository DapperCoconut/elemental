import type { EncounterDef, QuestDef } from '../../../../IslesTypes';
import { Q_CLAPPER, Q_HOUSE, Q_SIGN, Q_TABLE } from './npcs';

/**
 * The Hush Court's four side quests, all of them in or beside the Hush Mere, the one place in the court where being quiet is good for
 * something.
 *
 * They go down into it in order: a trap and a soft cast for the muted's supper (Hettie), the things that take your fish off the line
 * and what else they have swallowed (Agnes), the spirit fish that come to a lantern (Tobin), and the note that got away on the night
 * of the first Compline (Lintel). Each is somebody making a noise on purpose, or remembering one.
 */

const PENNYWHISPER: EncounterDef = {
  id: 'hush-q-quiet-table-duel',
  court: 'hush',
  name: 'Clatter of Spoons',
  foeName: 'Fine-Collector Pennywhisper',
  foeElement: 'fortune',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1150, y: 1380 },
  look: { body: 0xc8b8a4, accent: 0x2c3352, hat: 'earmuffs', traits: ['book', 'satchel', 'glasses'], size: 1.08, eye: 0xd0ae72 },
  challenge: [
    '(whispering) Fishing the mere. I heard nothing at all. That is how I know you were doing it.',
    '(whispering) Soup at the Quiet Table, stirred with an unwrapped spoon. I heard THAT from the road.',
    '(whispering) Pay up, or the pot is the Prince\'s. Coins on the ledger, please. Quietly.',
  ],
  beaten: ['(whispering) …I shall write "paid in full". I shall not say by whom. Is there a bowl going?'],
  coins: 130,
};
const LIMEWASH: EncounterDef = {
  id: 'hush-q-sign-name-duel',
  court: 'hush',
  name: 'Scrubbed White',
  foeName: 'Whitewasher Lyle Limewash',
  foeElement: 'chalk',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'hush-sign-language',
  at: { x: 2040, y: 1050 },
  look: { body: 0xe0d8cc, accent: 0xd8d0c2, hat: 'cap', traits: ['tool', 'apron'], size: 1.12, eye: 0xffffff },
  challenge: [
    '(whispering) There\'s a light on the mere, and it\'s in a shape. It isn\'t one of the four. I counted them twice.',
    '(whispering) I scrub what isn\'t one of the four. Walls, posts, slates, the backs of hands. I\'ve never done a lake.',
    '(whispering) Let\'s see you stand on the four, then. Every child in Hush learns to in the end.',
  ],
  beaten: ['(he looks at his bucket, and the white on his hands, and very slowly makes the little bird)'],
  coins: 130,
};

export const HUSH_QUESTS: QuestDef[] = [
  // ── 1. Learning to be quiet enough ───────────────────────────────────
  {
    id: Q_TABLE, area: 'hush', name: 'Soup Without a Sound', giver: 'hush-hettie',
    offer: [
      '(whispering) The pot\'s empty. The fine book says the Quiet Table owes for "clatter of spoons". Again.',
      '(whispering) They took the barley. Barley! I can make soup out of anything, but I can\'t make it out of air.',
      '(whispering) The mere\'s full of Velvet Tench. Nobody can catch them. They\'ve lived here longer than the rules have.',
      '(whispering) Gaffer Hollin can. He won\'t say how. He won\'t say anything. Will you ask him very softly?',
    ],
    accept: ['(whispering) He\'s on the boardwalk. Mind the boards. I\'ll get the onion out. I\'ve been saving it since Advent.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'hush-hollin', lines: [
            '(whispering) Tench. Aye. Drop your float near them and there\'s not a fish in this mere for the next five minutes.',
            '(whispering) Cast PAST them. Long way past. Then let it sit. They come to have a look. They can\'t help it.',
            '(whispering) There\'s a trap of mine on the far bank. Set it. A trap makes no noise and doesn\'t get bored.',
            '(whispering) That\'s all I know. It took me forty years, and you\'ve had it in a minute. Don\'t tell people.',
          ],
        },
        hint: 'Ask Gaffer Hollin, on the mere boardwalk, how he catches them',
      },
      { objective: { kind: 'trade', what: 'trap@sound', count: 1 }, hint: 'Set the trap on the bank of the Hush Mere, come back when it has filled, and empty it' },
      { objective: { kind: 'fish', fish: 'fish-velvet-tench', count: 3 }, hint: 'Catch 3 Velvet Tench in the Hush Mere. Cast well past the fish: one that lands close scares them all' },
      {
        objective: {
          kind: 'deliver', npc: 'hush-hettie', item: 'fish-velvet-tench', count: 2, lines: [
            '(whispering) Oh, look at them. Like a pair of good cushions. In the pot with you, my lovelies.',
            '(whispering) Oh, no. Pennywhisper. The fine-collector. She can smell soup from the Quiet House.',
          ],
        },
        hint: 'Bring 2 Velvet Tench to Hettie Muff at the Quiet Table',
      },
      { objective: { kind: 'duel', area: 'hush', foe: PENNYWHISPER }, hint: 'See off Fine-Collector Pennywhisper on the road by the Quiet Table' },
    ],
    complete: [
      '(whispering) Tench soup for thirty. Thirty! Nobody\'s eaten hot on a Vespers night in a month.',
      '(whispering) And it\'s the quietest soup I\'ve ever made. You can\'t hear them eat it. They can\'t hear them eat it.',
      '(whispering) Take this. It\'s a Clock Potion, somebody\'s thank-you. And Pennywhisper\'s dropped coins.',
    ],
    reward: { orbs: 13, coins: 80, potions: ['clock:b'], also: ['keep:nightbait:4', 'good:oil5:2', 'xp:fishing:500'] },
  },

  // ── 2. What else it has swallowed ────────────────────────────────────
  {
    id: Q_CLAPPER, area: 'hush', name: 'The True E', giver: 'hush-agnes',
    offer: [
      '(whispering) When they drew the clapper, they gave it to my husband to melt. He was the bellfounder.',
      '(whispering) He didn\'t melt it. He rowed out on the mere one night and dropped it in. It went in like a duck.',
      '(whispering) He died with the Organ playing his voice. He told me with his hands, at the end. He did the duck.',
      '(whispering) A bell ought to be able to say its own name. Will you get it up for me?',
    ],
    accept: ['(whispering) Hollin was in the other end of the boat. Ask him. He\'s never mentioned it. He thinks I don\'t know.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'hush-hollin', lines: [
            '(whispering) …She knows? …How long\'s she known? (he smokes for a while) Oh, that\'s thirty years of chat I\'ve wasted.',
            '(whispering) It isn\'t on the bottom. I dragged for it. There\'s a thing in there that takes fish off your line.',
            '(whispering) Takes anything. It had my other boot. Keep catching, and it\'ll come. Then it\'s you and it.',
            '(whispering) And if you let it have five, it gets ideas. Comes right out of the water. Ring, it does, when it walks.',
          ],
        },
        hint: 'Ask Gaffer Hollin where the clapper went',
      },
      { objective: { kind: 'trade', what: 'snatcher@sound', count: 2 }, hint: 'Beat 2 Snatchers on Choirholm. Each takes a fish off your line: hook it and bring it in' },
      { objective: { kind: 'trade', what: 'gorger@sound', count: 1 }, hint: 'Let a Snatcher get away with 5 fish. It comes out of the water as a Gorger: beat it' },
      {
        objective: {
          kind: 'deliver', npc: 'hush-agnes', item: 'good:oil5', count: 2, lines: [
            '(she wipes it down in her lap, ball, shank and flight, with hands that do not shake at all)',
            '(whispering) Whole. Thirty years in a fish and not a spot of rust. He oiled it first. Of course he did.',
            '(whispering) Oh. Oh, no. Toll\'s seen. He\'s coming off the frame with that look. Stand in front of me?',
          ],
        },
        hint: 'Bring Agnes Bellamy the clapper on Bell Green, with 2 Abyssal Oil to clean it',
      },
      { objective: { kind: 'defeat', encounter: 'hush-clapperless-bell' }, hint: 'Beat Sexton Toll (The Clapperless Bell) under the Hush Bell' },
    ],
    complete: [
      'He went and sat on the sill beam and covered his ears. And then he uncovered them. I saw him.',
      'It goes back on its hook the day the Prince falls. Hollin\'s coming to supper. He\'s going to do the duck.',
      'Here. My husband\'s last wages. He\'d want them rung.',
    ],
    reward: { orbs: 14, coins: 100, also: ['keep:bloodbait:4', 'good:pearl:3', 'good:bigfin:1', 'marks:8'] },
  },

  // ── 3. Light on the water ────────────────────────────────────────────
  {
    id: Q_SIGN, area: 'hush', name: 'A Fifth Shape', giver: 'hush-tobin', skill: { id: 'fishing', at: 90 },
    offer: [
      '(whispering) Mam had a name for me, in sign. Before they took her voice. She can\'t teach it to me now.',
      '(whispering) It\'s not one of the four shapes. If she makes it where a warden sees, that\'s noise.',
      '(whispering) She lives over the mere. I can see her, but it\'s too far to see her fingers. I\'ve tried squinting.',
      '(whispering) Will you ask her what it was? I\'m not allowed out past the school.',
    ],
    accept: ['(whispering) It\'s the cottage with the ribbon. Tell her I\'ve got taller. Do it like this. (he stands on his toes)'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'hush-wren', lines: [
            '(she looks at how tall you say he is. She puts her hand there, in the air, and leaves it there for a while)',
            '(she points at the boards, and a warden\'s ear, and shakes her head. Not with hands. They watch her hands)',
            '(she draws a lantern in the snow, and the mere, and fish made of light coming up to look at it)',
            '(she draws them making a shape, all together, as big as the water. She rubs it out before you can read it)',
          ],
        },
        hint: 'Ask Wren Ashby, at her cottage across the mere, for Tobin\'s name',
      },
      {
        objective: {
          kind: 'talk', npc: 'hush-cordwain', lines: [
            '(whispering) You\'ll never get a light out on that water with Tiptoe about. He walks those boards all night.',
            '(whispering) I ought to know. I sewed his soles. Three layers, and a quilt between. My best work, God help me.',
            '(whispering) But I\'ll tell you something about felt. Get it wet, and it squelches. Meet him near the edge.',
          ],
        },
        hint: 'Ask Cordwain Soft, at the top of Lantern Lane, about the warden on the boards',
      },
      { objective: { kind: 'defeat', encounter: 'hush-creaking-boards' }, hint: 'Beat Sneak Tiptoe (Creaking Boards) on the mere boardwalk' },
      {
        objective: {
          kind: 'deliver', npc: 'hush-wren', item: 'good:spiritscale', count: 3, lines: [
            '(she threads them on a line. Each one is a light with nothing behind it. She breathes on them and they swim)',
            '(she looks at the water, and then at you, and opens both hands: these know the way. The rest must be let go)',
          ],
        },
        hint: 'Bring Wren 3 Spirit Scale. Spirit fish come to a lantern in any water: light it and wait',
      },
      { objective: { kind: 'trade', what: 'freed@sound', count: 3 }, hint: 'Set 3 big fish free on Choirholm, and let them carry the lights out' },
      { objective: { kind: 'duel', area: 'hush', foe: LIMEWASH }, hint: 'Stop Whitewasher Lyle Limewash by the mere. He has seen the light on the water' },
    ],
    complete: [
      '(he makes it: a bird on the palm, and then it flies off. He laughs out loud, and slaps both hands over his mouth)',
      '(whispering) It was as big as the whole MERE. Miss saw. Everybody saw. She let us stand on the desks.',
      '(whispering) The wardens wrote it down as "moonlight". Even the one who was crying. Take this. It\'s Mam\'s.',
    ],
    reward: { orbs: 16, coins: 130, crate: 'treasure-epic', also: ['keep:lureleaf:4', 'good:spiritscale:2', 'keep:goldbait:2', 'stone:luck:2', 'xp:fishing:1700'] },
  },

  // ── 4. The Prince ────────────────────────────────────────────────────
  {
    id: Q_HOUSE, area: 'hush', name: 'The Register', giver: 'hush-lintel', requires: { courtReady: 'hush' },
    offer: [
      '(whispering) All five of his wardens. He watched from the bell-cote. Now he is sitting with the register.',
      '(whispering) It has eleven hundred and four names. Beside each, I write the note that was taken. It is a rule.',
      '(whispering) Line one has a name and no note. I asked him once. He turned the page. Hask may know. He was there.',
    ],
    accept: ['(whispering) He is at the West Gate. He will fine you first. Let him. It settles him.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'hush-hask', lines: [
            '(whispering) Line one? I was on this gate the night of the first Compline. Thirty years back.',
            '(whispering) A choirboy sang a descant over the Score. His own. Pretty thing. Floated right up over it.',
            '(whispering) The Maestro took the voice before the last note. But the last note had already gone. Out of the window.',
            '(whispering) Came down in the mere. I saw the ring. And one or two of the Chimefish have rung queer ever since.',
          ],
        },
        hint: 'Ask Warden Hask at the West Gate about the register\'s first line',
      },
      { objective: { kind: 'fish', fish: 'fish-chimefish', count: 4 }, hint: 'Catch 4 Chimefish off Choirholm, and listen to each one as it lands' },
      {
        objective: {
          kind: 'deliver', npc: 'hush-agnes', item: 'fish-chimefish', count: 1, lines: [
            '(she holds it up to her ear, like a watch) No… that\'s the Score, that one\'s only flat… Oh. Hush. Hold on.',
            '(whispering) That\'s a third over my E. A G sharp. He wasn\'t singing over the Score. He was singing to my BELL.',
            '(whispering) I heard that. I was on the green. I thought it was the nicest thing anybody ever said to her.',
          ],
        },
        hint: 'Bring Agnes Bellamy 1 Chimefish on Bell Green. She has the best ear in Hush',
      },
      {
        objective: {
          kind: 'talk', npc: 'hush-lintel', lines: [
            '(she turns back eleven hundred and three lines. She uncaps the pen. She writes it, and blots it, and looks at it)',
            '(whispering) G sharp. It looks very well there. He will see it when he reads tonight. He reads every line.',
            '(whispering) He is coming to the door. He has the book with him. He is holding it open at the front.',
          ],
        },
        hint: 'Tell Sister Lintel the note, outside the Quiet House',
      },
      { objective: { kind: 'prince', prince: 'mute' }, hint: 'Face Prince Mute at the Quiet House' },
    ],
    complete: [
      '(whispering, then aloud, as if testing it) He is on the step, untying the ribbons, one at a time.',
      'He hands me each one and I read the name, and the note. He mouths it after me. He did line one twice.',
      'Take the house purse, and the crate by the door. Buy something loud.',
    ],
    reward: { orbs: 16, coins: 140, crate: 'treasure-rare', also: ['keep:sweetbait:5', 'good:spiritscale:1', 'marks:12', 'xp:fishing:900'] },
  },
];
