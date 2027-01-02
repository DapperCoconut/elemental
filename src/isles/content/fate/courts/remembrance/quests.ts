import type { QuestDef } from '../../../../IslesTypes';
import { ELSIE, FLUKES, FORTY_ONE } from './foes';
import { Q_ARCHIVE, Q_ELSIE, Q_FLUKES, Q_NAME } from './npcs';

/**
 * The Remembrance Court's four stories. Each is somebody getting one thing back: a widower's lapsed pledge (Tobiah), what the Lethe
 * did with a tune (Mother Sudds), a name and then a face (Forty-One), and the Prince, who has been looking through the wrong end of
 * things for years (Steward Lisle). The water is night water, and it teaches letting go: a fish put back comes round again bigger.
 */
export const REMEMBRANCE_QUESTS: QuestDef[] = [
  {
    id: Q_ELSIE, area: 'remembrance', name: 'Elsie\'s Face', giver: 'remembrance-tobiah',
    offer: [
      'They took my wife\'s face for the pledge. Elsie. Two Draws back. The ticket lapses at tomorrow\'s Draw.',
      'I can\'t pay the fee. Nobody can. But a lapsed bottle sits on the Unclaimed Shelves till it\'s poured.',
      'I did go and look at her. Through the crate. They make you stand behind a rope. I said good morning.',
      'If somebody just… carried it out of the court before the crate went down. Would you ask Tally where?',
    ],
    accept: [
      'Number 2207. Blue bottle, yellow ribbon. Tally\'s, two doors up Pawn Row. Bless you.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'remembrance-tally', lines: [
            '2207. Wren. I drew that one myself. She was laughing in it. He kept laughing after, poor man, at nothing.',
            'The Appraiser does those shelves every hour. She doesn\'t read the numbers. She counts by the colour.',
            'So you can\'t leave a gap. But you could leave a different blue bottle. I\'ve an empty. It wants a glow in it.',
            'Pearl, ground fine. And something to float it in. I\'m a respectable pawnbroker and I never said that.',
          ],
        },
        hint: 'Ask Miriam Tally on Pawn Row where pledge 2207 is shelved',
      },
      { objective: { kind: 'trade', what: 'trap@fate', count: 2 }, hint: 'Empty 2 crab traps on Lotterhaven, for pearls. One can be set on the Lethe\'s south bank' },
      {
        objective: {
          kind: 'deliver', npc: 'remembrance-agatha', item: 'good:pearl', count: 2, lines: [
            'Ground fine? Give me five minutes and the pepper mill. …There. Don\'t have pepper here tonight.',
            'And yellow ribbon, if it\'s to pass for hers. I sell string, for remembering things with. I do have yellow.',
            'He bought a yard of this from me every spring for thirty years. I did wonder why he\'d stopped.',
          ],
        },
        hint: 'Bring Agatha Keepsake 2 Pearls to grind, on Pawn Row',
      },
      {
        objective: {
          kind: 'deliver', npc: 'remembrance-tally', item: 'good:oil4', count: 6, lines: [
            'Night Oil. It burns dark, so the pearl shows. Shake it. Oh, that\'s good. That\'s somebody\'s birthday, that is.',
            'I\'ve forged a memory. Forty years in the trade and it took me four minutes. I feel quite unwell.',
            'Put it where hers is. Take hers. And walk. People who run past shelves are always carrying something.',
          ],
        },
        hint: 'Bring Miriam Tally 6 Night Oil, off Lotterhaven\'s fish, to float the pearl in',
      },
      { objective: { kind: 'fish', fish: 'fish-lotfish', count: 4 }, hint: 'The Appraiser is at the shelves. Catch 4 Lotfish while you wait, and look like somebody who only came to fish' },
      { objective: { kind: 'duel', area: 'remembrance', foe: ELSIE }, hint: 'She counted again. See off Appraiser Sorrel Dimm at the Unclaimed Shelves' },
    ],
    complete: [
      'Oh. Oh, look at her. She had a gap in her teeth. I forgot that. Of course she did.',
      'I said good morning. She doesn\'t answer, she\'s a memory. But her head\'s on one side. She always did that.',
      'Here. It\'s the money for the fee. I\'d never have had enough. And I\'ve four fish, she\'d have liked that. Four!',
    ],
    reward: { orbs: 11, coins: 170, also: ['keep:nightbait:3', 'good:pearl:2', 'xp:fishing:1000'] },
  },

  {
    id: Q_FLUKES, area: 'remembrance', name: 'What the Water Took', giver: 'remembrance-sudds', skill: { id: 'fishing', at: 62 },
    offer: [
      'My Ned pawned his mother at nine for the pledge. It lapsed. I poured it in myself. My own daughter.',
      'The fish in the Lethe feed on what we pour. Some say a belly keeps a little, if it\'s fresh.',
      'He won\'t sleep without a noise on. He can\'t say what noise. I tried the mangle. It wasn\'t the mangle.',
    ],
    accept: [
      'You\'ll not catch them how you catch others. Ask Ephraim Lull on the east bank. Ask him twice, he forgets.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'remembrance-lull', lines: [
            'The pale ones? They see your line in the light. There\'s a glow goes round on the water. Cast where it isn\'t.',
            'And they shoal, here, where somebody\'s tune went in. They go round and round it. I expect it\'s nice.',
            'Is that your rod or mine? It\'s yours. I can tell, because I\'m holding mine.',
          ],
        },
        hint: 'Ask Ephraim Lull on the Lethe\'s east bank how to fish night water',
      },
      { objective: { kind: 'trade', what: 'caught:remembrance-lethe', count: 6 }, hint: 'Catch 6 fish in the Lethe. Cast where the light is not (Fishing 58)' },
      {
        objective: {
          kind: 'deliver', npc: 'remembrance-sudds', item: 'fish-lotfish', count: 4, lines: [
            'Hold the bowl. …Somebody\'s lost their keys, in this one. Somebody\'s first pint. And this is all just Tuesday.',
            'Wait. Hear it? No, it\'s gone. It was three notes. That\'s a bit off the edge of her. She\'s in there.',
            'The rest\'ll be where the shoal is. They keep a tune between them, each one carries a bar. Get me the lot.',
          ],
        },
        hint: 'Bring 4 Lotfish to Mother Sudds at the washhouse',
      },
      { objective: { kind: 'trade', what: 'chain@fate', count: 1 }, hint: 'Cast inside a shoal\'s ring on Lotterhaven and keep landing fish from it till the chain is full' },
      {
        objective: {
          kind: 'deliver', npc: 'remembrance-sudds', item: 'good:oil4', count: 8, lines: [
            'In the copper with it, and keep it off the boil. It comes up on the oil like cream. There. There it is.',
            'That\'s her. That\'s her humming, in my kitchen, with her back to me. I thought it was the mangle.',
            'Blast. Lethe-Warden on the west bank. She walks it for exactly this. Don\'t let her near the bowl.',
          ],
        },
        hint: 'Bring Mother Sudds 8 Night Oil off the shoal',
      },
      { objective: { kind: 'duel', area: 'remembrance', foe: FLUKES }, hint: 'Drive off Lethe-Warden Pell Grey on the Lethe\'s west bank' },
    ],
    complete: [
      'He held the bottle to his ear like a shell. Then he said "she hummed when she cooked". Then he said "badly".',
      'And then he was asleep. On the ironing. I\'ve put a blanket on him. I\'ll iron tomorrow.',
      'Here. A Heal Potion, a Greater one. It\'ll keep you standing. Take it, love, before I start.',
    ],
    reward: { orbs: 13, coins: 150, potions: ['heal:g'], also: ['keep:nightbait:3', 'good:oil4:6', 'xp:fishing:1600'] },
  },

  {
    id: Q_NAME, area: 'remembrance', name: 'A Name in the Ledger', giver: 'remembrance-forty-one', skill: { id: 'fishing', at: 72 },
    offer: [
      'A busted man may not speak his name. After eleven years I couldn\'t if I were allowed. It\'s gone.',
      'It\'s in the Ledger Office. Every name that was busted is in there, struck through. Not to be read.',
      'I had a daughter too. I know that, because I wagered for her. I don\'t know what she looks like.',
      'You\'d think you\'d know that. You\'d think that would be the last thing to go.',
    ],
    accept: [
      'Quill keeps the books. He\'s not unkind. Just afraid. I sweep his step last, so he\'s someone to say goodnight to.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'remembrance-quill', lines: [
            'The busted ledger? Struck names are not to be read. …Forty-One? The man who does my step? Eleven years?',
            'I\'d have held it to the window for him. But the Censor went over that page again. It\'s a slab. It\'s like tar.',
            'Ink like that won\'t scrape. Night Oil would float it off. Not that I have thought about it. Every night.',
          ],
        },
        hint: 'Ask Absalom Quill in the Ledger Office about Forty-One\'s struck name',
      },
      {
        objective: {
          kind: 'deliver', npc: 'remembrance-quill', item: 'good:oil4', count: 10, lines: [
            'Gently. Blot. Blot. It\'s lifting. "M. Mabbott. Hollis Mabbott. Wagered for the re-draw of his daughter, Clem."',
            'I said it out loud. Did you hear me? I said a name. In MY office. The book hardly creaked at all.',
            'Oh, no. She heard. The Censor hears everything that creaks. She\'s on the lane, and she\'s brought the big pen.',
          ],
        },
        hint: 'Bring Absalom Quill 10 Night Oil to float the ink off the page',
      },
      { objective: { kind: 'duel', area: 'remembrance', foe: FORTY_ONE }, hint: 'Stop Censor Blotte Ruling outside the Ledger Office' },
      {
        objective: {
          kind: 'talk', npc: 'remembrance-oriel', lines: [
            'Clem Mabbott! I painted her. Second row, by the door. She\'d not sit still, I had to do her hands from memory.',
            'It\'s blank now. He pawned her face to pay for the wager. Then he lost it. …He won\'t know that. Don\'t say.',
            'It was poured years ago. A fish has it. You can\'t cut it out, it comes out grey. I tried, with my mother\'s.',
            'But they grow. Let one go and it comes back half as big again, with more of the face on. So let it go. And again.',
          ],
        },
        hint: 'Ask Oriel Fenn by the gallery whether she ever painted Clem Mabbott',
      },
      { objective: { kind: 'trade', what: 'freed@fate', count: 4 }, hint: 'With a fish landed on Lotterhaven, press R to let it go. Do it 4 times (Fishing 70)' },
      {
        objective: {
          kind: 'deliver', npc: 'remembrance-oriel', item: 'fish-lotfish', count: 6, lines: [
            'Hold him still, he\'s enormous. Look at his side! That\'s an EAR. That\'s how she wore her hair! Quick, umber!',
            'There\'s two in here. That\'s Clem. And that chin\'s my mother\'s. They\'ve been going round together.',
            'I\'ve done them both. He can go back in. I\'ll hang them myself. The Curator is on the forecourt. She always is.',
          ],
        },
        hint: 'Bring Oriel Fenn 6 Lotfish, grown big enough to have a face in them',
      },
      { objective: { kind: 'defeat', encounter: 'remembrance-portrait-gallery' }, hint: 'Beat Curator Likeness (Portrait Gallery) on the gallery forecourt, so the two portraits can hang' },
    ],
    complete: [
      'Hollis. HOLLIS Mabbott. And that\'s her. Second row, by the door. She\'s got my nose. Oh, the poor girl.',
      'I stood there so long a lady asked me to move. I said "that\'s my daughter". She said "I can see". I CAN SEE.',
      'She\'s twenty now. Quill\'s writing to her for me. He\'ll put my name at the bottom. In his best ink. Unstruck.',
      'Here. Eleven years of sweeping wages. I never had anything to buy. I want a stamp. Keep the rest.',
    ],
    reward: { orbs: 16, coins: 230, also: ['stone:yield:1', 'good:spiritscale:3', 'keep:goldbait:2', 'marks:15'] },
  },

  {
    id: Q_ARCHIVE, area: 'remembrance', name: 'Through the Wrong End', giver: 'remembrance-lisle', requires: { courtReady: 'remembrance' },
    offer: [
      'All five. His Highness watched every one through the glass. He has asked for the reading room swept.',
      'You have seen the glass. On the roof. It is the wrong way round. I have dusted it for twenty years.',
      'I have never mentioned it. One waits for a good moment. I think I may have waited past several.',
    ],
    accept: [
      'His old nurse lives on the Quiet Street. Rosamund Beck. She put it up there. She can tell you why.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'remembrance-beck', lines: [
            'Little Hindsight. He watched the Draws from the nursery window and cried for every number called.',
            'I only turned it round for the one night. So they\'d look a long way off. So he\'d sleep. And he did.',
            'And nobody ever turned it back. And then he was a Prince, and it was the only way he knew to look at people.',
            'It was me that did it. I think about that. It\'s most of what I think about. Turn it round for him, would you?',
          ],
        },
        hint: 'Hear Rosamund Beck on the Quiet Street',
      },
      {
        objective: {
          kind: 'deliver', npc: 'remembrance-tally', item: 'good:pearl', count: 3, lines: [
            'A new lens? For THAT glass? I grind my own. You need pearl dust for the polish. It gets the faces clear.',
            'The old one\'s gone yellow. Everybody he\'s looked at for twenty years has been small, upside down, and yellow.',
            'Well, no WONDER.',
          ],
        },
        hint: 'Bring Miriam Tally 3 Pearls from crab traps, to polish a new lens',
      },
      { objective: { kind: 'fish', fish: 'fish-eel', count: 4 }, hint: 'Catch 4 Eels in any water. The mount has rusted solid, and eels are mostly grease' },
      {
        objective: {
          kind: 'deliver', npc: 'remembrance-lisle', item: 'good:oil4', count: 8, lines: [
            'On the screw. And the collar. And… on my cuffs. Never mind my cuffs. Now. If you would take the other end.',
            'It is turning. I can hear it turning. I expect he can, too. He will be looking up at the ceiling.',
            'It is done. He is at the eyepiece. He is looking at the Quiet Street. Oh, sir. He has sat down.',
            'He says everybody is very close. He says they have been close all this time. He would like a word with you.',
          ],
        },
        hint: 'Bring Steward Lisle 8 Night Oil for the spyglass\'s mount',
      },
      { objective: { kind: 'prince', prince: 'hindsight' }, hint: 'Face Prince Hindsight at the Archive' },
    ],
    complete: [
      'He has opened the reading room. He is reading tickets aloud and handing bottles back by number.',
      'He went down to the Quiet Street before he started. He scraped one window. Hers. He did it with his own nails.',
      'The steward\'s purse, with his thanks. He asked me to say he is sorry it took him so long to look ahead.',
      'I said, "It was round the wrong way, sir." Twenty years. It came out quite easily, in the end.',
    ],
    reward: { orbs: 14, coins: 250, also: ['stone:luck:1', 'good:spiritscale:2', 'marks:15'] },
  },
];
