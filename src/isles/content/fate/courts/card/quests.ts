import type { QuestDef } from '../../../../IslesTypes';
import { MARKED_DECK, NO_NAME, REDRAW } from './foes';
import { Q_LAST, Q_MARKED, Q_NAME, Q_REDRAW } from './npcs';

/**
 * The Card Court's four stories, all of them landed out of the one pond. It is the first court on Lotterhaven, so between them they
 * show how the isle works: the decks are marked (Ninian), what being busted costs (Forty-One), why nobody wins a re-draw (Dorrit),
 * and who the Prince was before he was the Prince (Nan Clubb). They also teach the wager, which is what this court is known for: a
 * fish thrown back for a better one, or for nothing.
 */
export const CARD_QUESTS: QuestDef[] = [
  {
    id: Q_MARKED, area: 'card', name: 'The Marked Deck', giver: 'card-ninian',
    offer: [
      'Every deck I print has a nick in the lattice. Every fourth diamond. It comes off the House\'s own plate.',
      'If the Hall\'s sharps can read it, every hand in this court is read before it\'s played.',
      'But they varnish my sheets before they dry. Under varnish you can\'t see a nick. You can only suspect one.',
      'I\'ve been suspecting for six years. My wife says it has made me poor company.',
    ],
    accept: [
      'Corvina sells the finished decks. She\'s handled more varnish than anyone alive. Ask her what gets under it.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'card-corvina', lines: [
            'Under varnish? Night Oil. It creeps in anywhere there\'s a scratch, and dries black as a boot.',
            'I know because I once put a deck down on a wet fish. The customer said it was the best deck he\'d had.',
            'It\'s in every fish on this isle. Go and see Farthing Sprat at the pond. Do NOT let him tell you the odds.',
          ],
        },
        hint: 'Ask Corvina at Sleeve & Deck what gets under varnish',
      },
      {
        objective: {
          kind: 'talk', npc: 'card-sprat', lines: [
            'Night Oil! Any fish will do. But a good fish is worth five plain ones, for oil. And how do you get a good one?',
            'You land a bad one and you don\'t keep it. Press F, and back it goes, and up comes a better. Or nothing.',
            'Elsewhere that\'s a coin toss. In this pond it comes up two times in three. I\'ve counted. I count all night.',
            'Silver for bronze, gold for silver. Stop when you\'re happy. Nobody ever has, but you could be the first.',
          ],
        },
        hint: 'Ask Farthing Sprat on the pond walk about Night Oil',
      },
      { objective: { kind: 'fish', fish: 'fish-lotfish', count: 4 }, hint: 'Catch 4 Lotfish. The Baize Pond is full of them' },
      { objective: { kind: 'trade', what: 'grade:silver@fate', count: 2 }, hint: 'Land 2 fish of silver grade or better on Lotterhaven. F stakes a landed fish for a better one (Fishing 55)' },
      {
        objective: {
          kind: 'deliver', npc: 'card-corvina', item: 'good:oil4', count: 6, lines: [
            'A rag, a saucer, and a deck straight off my own shelf. Sealed this morning. Rub it across the back. So.',
            'Oh. Oh, look at them all come up. Every fourth diamond. Like somebody turning lamps on down a street.',
            'Twenty years I\'ve sold these. To children. To my MOTHER. Oh no. The Deck-Marshal is in the door.',
          ],
        },
        hint: 'Bring Corvina 6 Night Oil, off Lotterhaven\'s fish',
      },
      { objective: { kind: 'duel', area: 'card', foe: MARKED_DECK }, hint: 'Face Deck-Marshal Vane Marquetry on the Rail' },
    ],
    complete: [
      'She showed it to me with the oil still wet. I sat down on the floor. I\'m not mad. I\'m NOT MAD.',
      'I told my wife. She said "I know, dear, I\'ve been losing to the grocer since spring." She KNEW.',
      'I\'m cutting a new back plate tonight. Plain. Take this. It\'s the last of the House\'s fee. Spend it badly.',
    ],
    reward: { orbs: 11, coins: 90, also: ['keep:groundbait:4', 'good:oil4:4', 'xp:fishing:900'] },
  },

  {
    id: Q_NAME, area: 'card', name: 'No Name Spoken', giver: 'card-forty-one',
    offer: [
      'When they bust you, they snap your Lot on the step. Two halves. They flip them in the pond, for luck.',
      'My mother scratched something on the back of mine. I was a baby. I never read it. I never thought to.',
      'Eleven years I\'ve been Forty-One. I\'d like to know what she called me. I can\'t leave the step. You can.',
    ],
    accept: [
      'They\'ll have sunk. Or been eaten. Everything in that pond eats brass. Sorry. I\'d hoped it was a smaller pond.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'card-sprat', lines: [
            'Lots? The crabs have those. They wear them. There\'s one down there dressed like a mayor.',
            'I set traps along this bank. Bait one, leave it, come back. Empty the crab and give him a button.',
            'One half, mind. They snap in two, and the other flashes as it goes down. A crab\'s not quick enough for that.',
          ],
        },
        hint: 'Ask Farthing Sprat what happens to brass in the Baize Pond',
      },
      { objective: { kind: 'trade', what: 'trap@fate', count: 2 }, hint: 'Set a crab trap on the pond\'s bank and empty it twice' },
      {
        objective: {
          kind: 'talk', npc: 'card-bertil', lines: [
            'Half a Lot, and a crab\'s been keeping its lunch in it. Let me get my glass. There\'s a number. 3-1...',
            'And the back! Somebody scratched it with a pin. "...REY KETTLE." Rey? No. There was more in front.',
            'The other half went down flashing, did it? Then a Snatcher has it. They can\'t leave a shine alone.',
            'They take the fish off your line. Let one. Then reel HIM. I do like a thief you can turn upside down.',
          ],
        },
        hint: 'Take the half to Bertil Weight on Deuce Row, who has a glass for reading stamps',
      },
      { objective: { kind: 'trade', what: 'snatcher@fate', count: 2 }, hint: 'Land 2 Snatchers on Lotterhaven. Let one take your fish, then reel it in' },
      { objective: { kind: 'trade', what: 'caught:card-pond', count: 8 }, hint: 'Catch 8 fish in the Baize Pond, and look in every belly' },
      {
        objective: {
          kind: 'deliver', npc: 'card-bertil', item: 'good:bigfin', count: 2, lines: [
            'And out it drops! Fits like a kiss. Now. A mother\'s hand, in a hurry, by a bad light. A. U. B...',
            'Aubrey. It says Aubrey Kettle. I shall have the fins for my trouble, and I\'d have done it for nothing.',
            'Mind. That\'s the Chip-Warden on the road. The busted aren\'t to be named. It\'s his whole job, poor man.',
          ],
        },
        hint: 'Bring Bertil Weight 2 Snatcher Fins, and what was inside',
      },
      { objective: { kind: 'duel', area: 'card', foe: NO_NAME }, hint: 'See off Chip-Warden Obol Hush by the Dealing Hall' },
    ],
    complete: [
      'Aubrey. Aubrey Kettle. Say it again? …That\'s me. That\'s who I was before the step.',
      'She used to shout it out of the window at dusk. I\'d forgotten. I thought that was just a noise evenings made.',
      'I haven\'t much. Croupiers keep tips in their shoes. Here. It smells of shoe. It\'s yours.',
    ],
    reward: { orbs: 13, coins: 100, also: ['keep:sweetbait:3', 'good:pearl:2', 'xp:fishing:1200'] },
  },

  {
    id: Q_REDRAW, area: 'card', name: 'A Re-Draw', giver: 'card-dorrit', skill: { id: 'fishing', at: 70 },
    offer: [
      'Hal\'s number was called for the War Court. I\'ve bought a re-draw. Everything we own, on one hand.',
      'I know. Nobody wins one. I\'ve watched forty people buy one. I watched them walk home after, with no furniture.',
      'But somebody shuffles that deck. Somebody has to actually do it, with hands. And hands can be asked.',
    ],
    accept: [
      'Spindle Harrow keeps the mill running. He\'s a decent man. He goes red when I walk past. He must know.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'card-spindle', lines: [
            'Mrs Ashby sent you. Yes. I\'ve been waiting for somebody to. …There\'s a cam on the left drum.',
            'Re-draw decks go through the left drum, and come out how he likes. Mill-Master Crank has the only key.',
            'He\'d never sell it. He\'d LOSE it. That man has never walked past a bet. He fishes that pond on his lunch.',
            'And who reads the top card for the stake? The Seer does. She\'d have to be off her stool as well.',
          ],
        },
        hint: 'Ask Spindle Harrow at the Shuffling Mill how the re-draw decks are shuffled',
      },
      {
        objective: {
          kind: 'deliver', npc: 'card-querida', item: 'fish-lotfish', count: 5, lines: [
            'Five. Lay them there, on the cloth, in a cross. Four marks on every flank, like a number. I read the marks.',
            'The Seer took my Major Arcana. My grandmother\'s. She tells the drawn they were ALWAYS going to be drawn.',
            'It goes down easier, coming from a Tower. …Ah. This one\'s third mark runs crooked. So does hers.',
            'She never shows the Star twice in the same place. Watch the card, not her hands. Win my deck back.',
          ],
        },
        hint: 'Bring Madame Querida at the tents 5 Lotfish to read',
      },
      { objective: { kind: 'defeat', encounter: 'card-tarot' }, hint: 'Beat Seer Arcana (Tarot) among the tents, so she cannot read the re-draw' },
      {
        objective: {
          kind: 'talk', npc: 'card-sprat', lines: [
            'Crank? He\'s got one gold carp in a glass case and he shows it to people who came about something else.',
            'You want his key, you put a DIAMOND on the table. He\'s never had one. He\'ll say they don\'t exist, sweating.',
            'They come up of a gold, staked. Two in three. So that\'s one in three you walk home with a wet sleeve.',
          ],
        },
        hint: 'Ask Farthing Sprat what Mill-Master Crank could not refuse to bet against',
      },
      { objective: { kind: 'trade', what: 'grade:gold@fate', count: 3 }, hint: 'Land 3 fish of gold grade or better on Lotterhaven' },
      { objective: { kind: 'trade', what: 'grade:diamond@fate', count: 1 }, hint: 'Land a diamond fish on Lotterhaven. Stake a gold one with F (Fishing 70)' },
      { objective: { kind: 'duel', area: 'card', foe: REDRAW }, hint: 'Play Mill-Master Riffle Crank for the key to the left drum' },
    ],
    complete: [
      'They dealt it. I couldn\'t look. I looked at Spindle, and he was crying, so I thought, oh. We\'ve lost.',
      'We hadn\'t. It was only a deck of cards. It fell how it fell. Hal\'s number didn\'t come UP.',
      'They let us keep the stake. Here\'s half. Don\'t argue. I\'ve argued with the House. You\'d not stand a chance.',
      'And Spindle\'s coming to supper. He asked could he bring anything. I said a chair. We sold ours.',
    ],
    reward: { orbs: 15, coins: 130, potions: ['gamble:b'], also: ['keep:goldbait:2', 'stone:luck:1', 'marks:12'] },
  },

  {
    id: Q_LAST, area: 'card', name: 'The Last Hand', giver: 'card-nan-clubb', requires: { courtReady: 'card' },
    offer: [
      'All five of his, beaten. He\'s at the big table under the lamp, shuffling. He\'s never been nervous before.',
      'He did lose once, you know. Before he was the Prince. He was eight. It was at that pond, with a fish.',
      'I\'d like him to remember it. I think he\'s frightened that if he loses there\'ll be nobody left sitting there.',
    ],
    accept: [
      'Farthing Sprat was there. He\'ll say he wasn\'t. He\'s sixty years a bookmaker and he cried like a kettle.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'card-sprat', lines: [
            'I wasn\'t there. …He was this high. He\'d landed a carp as long as his leg. His first. Gold, it was.',
            'I said, "Stake it, son?" And he threw it back for a better one. And up came nothing. Not a bubble.',
            'And he LAUGHED. He laughed till he fell in. I\'ve seen ten thousand people lose. Only he liked it.',
            'Then the King dealt him the court, and they made sure he never lost again. What a thing to do to a boy.',
          ],
        },
        hint: 'Ask Farthing Sprat about the day the Prince lost',
      },
      { objective: { kind: 'fish', fish: 'fish-carp', count: 3 }, hint: 'Catch 3 Carp. They live in any still water, the Baize Pond too' },
      { objective: { kind: 'trade', what: 'grade:gold@fate', count: 1 }, hint: 'Land a gold fish on Lotterhaven, as good as the one he threw back' },
      {
        objective: {
          kind: 'deliver', npc: 'card-biscotta', item: 'fish-carp', count: 3, lines: [
            'For the Prince? His carp? Mother told me that story. I\'ll fry them how he had them. Too much salt.',
            'And there\'s this. She baked him a fortune for luck, the day he was crowned. He said he didn\'t need luck.',
            'It\'s been in a tin behind the flour for sixteen years. It\'s like slate. She never told me what she wrote.',
          ],
        },
        hint: 'Bring Biscotta at The Fortune Cookie 3 Carp to fry for him',
      },
      {
        objective: {
          kind: 'talk', npc: 'card-nan-clubb', lines: [
            'Oh, that smell. He\'ll know that before he sees it. …He\'s looked up. Did you see? He looked up.',
            'Go on, then. Put the plate down on the table where he can reach, and the cookie by it. And then play him.',
            'Don\'t you let him win. Everybody has always let him win.',
          ],
        },
        hint: 'Take the plate and the cookie to Nan Clubb by the Dealing Hall',
      },
      { objective: { kind: 'prince', prince: 'ante' }, hint: 'Face Prince Ante in the Dealing Hall' },
    ],
    complete: [
      'He lost, and he sat on the step, and he opened the cookie. Sixteen years. It said: you will lose, and live.',
      'And he laughed. Then he ate all three carp cold, with his fingers. He\'s going down to the pond tomorrow.',
      'Take the purse. He said to. He said: you won it. He\'s never had to say that before. He said it very nicely.',
    ],
    reward: { orbs: 14, coins: 200, also: ['stone:yield:1', 'keep:goldbait:2', 'marks:15'] },
  },
];
