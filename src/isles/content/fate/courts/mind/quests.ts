import type { QuestDef } from '../../../../IslesTypes';
import { MARKET, NAME, WELL } from './foes';
import { Q_MARKET, Q_MATE, Q_NAME, Q_WELL } from './npcs';

/**
 * The Mind Court's four stories, grown in the plot between the Playhouse and the north road. The readers sell what you think before
 * you have thought it, and the one thing they cannot get the better of is a Wise Cabbage, which already knows and does not mind. Wren
 * gets a name back, Hesper her son's last thought, Abel Quill floods the market with vegetables, and Caissa finds the Prince a move
 * that nobody made on purpose. The visitors who come wanting what you grow are what this court is known for.
 */
export const MIND_QUESTS: QuestDef[] = [
  {
    id: Q_NAME, area: 'mind', name: 'The Name Under the Number', giver: 'mind-wren',
    offer: [
      'My brother can\'t say his name. The Playhouse took it. Took all their names, every busted on the board.',
      'And nobody\'s allowed to tell him. I\'ve tried. I get as far as the first bit and an usher comes out of a bush.',
      'I hum it. I hum it every morning when I go past with the ribbons. He hums it back. He doesn\'t know what it is.',
      'Will you talk to him? He likes talking. He\'s good at every word but one.',
    ],
    accept: [
      'Forty-one, south edge of the board. Be kind. He tries so hard to say it his face goes red.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'mind-forty-one', lines: [
            'Forty-one. Pawn. Sorry. You know Wren? Wren. I can say HER name. Isn\'t that strange?',
            'Mine\'s in there. I can feel where it is, like a tooth. I go to say it and my mouth just goes round it.',
            'If somebody could hear what I was ABOUT to say. Just before I don\'t say it. Does anybody do that?',
          ],
        },
        hint: 'Talk to Forty-One on the south edge of the Plaza Board',
      },
      {
        objective: {
          kind: 'talk', npc: 'mind-colewort', lines: [
            'The thing you\'re about to say? That\'s a Wise Cabbage. It knows what you\'ll do. It doesn\'t tell you. It\'s a cabbage.',
            'But they blush. Sit one by him and read out names. When you get to the right one it\'ll go pink to the stalk.',
            'They want four hours. And put something quick in the next bed, for company. A lonely cabbage goes bitter.',
          ],
        },
        hint: 'Ask Dame Colewort in the garden east of the Playhouse who could hear it',
      },
      { objective: { kind: 'trade', what: 'harvest:wisecabbage', count: 2 }, hint: 'Grow Wise Cabbages and harvest 2. They take 4 hours, less if you feed them' },
      { objective: { kind: 'trade', what: 'harvest@fate', count: 4 }, hint: 'Harvest 4 more beds on Lotterhaven, for company. Cogweed takes 15 minutes' },
      {
        objective: {
          kind: 'deliver', npc: 'mind-forty-one', item: 'good:leaf4', count: 6, lines: [
            '(The cabbage is on his knee. You read down Wren\'s list.) Albert? No. Nothing. Edwin? It yawned.',
            'Timothy? …It went a bit pink. It\'s thinking about it. Is it like Timothy? Go on. Go on. Toby?',
            'Oh, look at it. LOOK at it. It\'s like a sunset. It\'s like a — oh no. There\'s an usher in that bush.',
          ],
        },
        hint: 'Bring Forty-One 6 Duskleaf, and the cabbage they came off',
      },
      { objective: { kind: 'duel', area: 'mind', foe: NAME }, hint: 'See off Usher Velvet Glamour by the Playhouse' },
    ],
    complete: [
      'I said the rest of it, and he said it back. "Tobias." Out loud. In the square. I dropped all my ribbons.',
      'He\'s kept the cabbage. He tells it things. It\'s gone the colour of a brick and I think they\'re very happy.',
      'Here. It\'s the ribbon money. All of it. Don\'t argue, he\'d want you to have it. Tobias would.',
    ],
    reward: { orbs: 11, coins: 100, also: ['seed:wisecabbage:3', 'seed:cogweed:4', 'xp:gardening:1000'] },
  },

  {
    id: Q_WELL, area: 'mind', name: 'What the Well Heard', giver: 'mind-hesper',
    offer: [
      'Pell drowned three years ago, swimming the breakwater at night. Something made him swim.',
      'His last thought is in the well. I used to get a word of it off the pike. Then the pike clammed up.',
      'It was about a drum, I think. Or a plum. I have been thinking about plums for three years.',
    ],
    accept: [
      'It wants something that listens better than a fish. Ask Dame Colewort. We don\'t speak. She\'ll know.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'mind-colewort', lines: [
            'Hesper. Hm. She told me my late husband forgave me. I hadn\'t DONE anything. …Is it about the boy?',
            'Then water a cabbage out of that well. It drinks what\'s in there, and thinks it. You\'ll see its face change.',
            'Feed it up first. A hungry cabbage only thinks about dinner. And watch for grubs. They like the clever ones.',
          ],
        },
        hint: 'Ask Dame Colewort in the garden how to get a thought out of a well',
      },
      { objective: { kind: 'trade', what: 'fed@fate', count: 3 }, hint: 'Dig feed into growing plants on Lotterhaven 3 times' },
      { objective: { kind: 'trade', what: 'harvest:wisecabbage', count: 2 }, hint: 'Grow 2 Wise Cabbages on water from the well, and harvest them' },
      { objective: { kind: 'trade', what: 'grub@fate', count: 1 }, hint: 'A grub ate the best of it. Squash a Greedy Grub on Lotterhaven and get the thought back. Lure Leaf brings one' },
      {
        objective: {
          kind: 'deliver', npc: 'mind-hesper', item: 'good:leaf4', count: 9, lines: [
            '(She holds it in her lap, eyes shut.) …The Draw Hall. Night. Pell, cleaning. The great drum, open on its side.',
            'A false bottom. Lots in it. Never in the drum. Under it. The King\'s favourites. It was a DRUM. He saw it.',
            'He swam to tell Tosswater. He was nearly there. He was thinking how pleased I\'d be. Oh, Pell.',
            'And here comes the hush. They always know when the well speaks.',
          ],
        },
        hint: 'Bring Hesper Marrow at the well 9 Duskleaf off the cabbages',
      },
      { objective: { kind: 'duel', area: 'mind', foe: WELL }, hint: 'Stand between Hesper and Hushwarden Ottoline Shade' },
    ],
    complete: [
      'The drum has a false bottom. I said it in the Row, and in the Exchange, and to Quist at his booth.',
      'Nobody can prove it yet. But everybody knows it now. And I AM pleased. I said so, down the well. Loudly.',
      'I had Colewort in for tea. We\'re neither of us sorry. Here. Pell\'s savings, and the Heal Potion off his shelf.',
    ],
    reward: { orbs: 12, coins: 130, potions: ['heal:b'], also: ['keep:lureleaf:4', 'keep:feed:5', 'xp:gardening:1400'] },
  },

  {
    id: Q_MARKET, area: 'mind', name: 'Thoughts at Market', giver: 'mind-quill', skill: { id: 'gardening', at: 78 },
    offer: [
      'Lot fourteen. "A household on the Row, thinking of the night boat before the Draw." That\'s the Marrows.',
      'Tonight at the bell it sells. Informers buy it. And then somebody\'s waiting for them on the quay.',
      'I can\'t rub it out. He counts the lots. But I\'ve been chalking prices for nine years, and I do know one thing.',
      'Nothing\'s worth a farthing if there\'s enough of it. What this market needs is a great deal of rubbish.',
    ],
    accept: [
      'Ask Quist at Booth Three what a cabbage is thinking. Write it down. I\'ll sell it. I\'ll sell the LOT.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'mind-quist', lines: [
            'Hand flat on the baize. …Not your hand. The cabbage\'s. Any leaf. Hm. Hm! That\'s perfectly legible.',
            '"It is about to rain." "You are going to sit down." I can do forty of these an hour. It\'s restful.',
            'They\'d have to be certified, to sell. Medium Ouija does that. She\'ll say they\'re vegetables. She\'s very quick.',
          ],
        },
        hint: 'Ask Dr. Quist at Booth Three whether a cabbage can be read',
      },
      { objective: { kind: 'trade', what: 'harvest:wisecabbage', count: 4 }, hint: 'Grow and harvest 4 Wise Cabbages, for Dr. Quist to read' },
      {
        objective: {
          kind: 'talk', npc: 'mind-pim', lines: [
            'My test is tonight. Ouija sits me at the board and has me read a stranger. If I pass, I get a booth.',
            'I don\'t want a booth. I don\'t want to tell the House who\'s frightened, so it only takes the losing bets.',
            'If somebody beat her on her own board she\'d have to lie down. She can\'t test anyone lying down. Or a cabbage.',
            'And I could stamp them for you. I\'m allowed a stamp. I\'m just not allowed a chair.',
          ],
        },
        hint: 'Ask Pim Vantage outside the Playhouse about Medium Ouija',
      },
      { objective: { kind: 'defeat', encounter: 'mind-mind-reader' }, hint: 'Beat Medium Ouija (Mind Reader) at her board on Séance Row' },
      { objective: { kind: 'trade', what: 'order@fate', count: 2 }, hint: 'Sell to 2 visitors who come to a garden on Lotterhaven, so the buyers go home with supper (Gardening 78)' },
      {
        objective: {
          kind: 'deliver', npc: 'mind-quill', item: 'good:leaf4', count: 20, lines: [
            'Lots fifteen to three hundred and nine! "It is about to rain!" Six crowns? Five? A penny? A button?',
            'Three hundred thoughts for a button. And lot fourteen, same price. Sold. To me. I\'ve always wanted one.',
            'I\'ve eaten it. …Margin\'s on the forecourt. He\'s opened a crate and it\'s full of cabbage. He\'s opened another.',
          ],
        },
        hint: 'Bring Abel Quill at the Thought Exchange 20 Duskleaf, each with a thought in it',
      },
      { objective: { kind: 'duel', area: 'mind', foe: MARKET }, hint: 'Beat Thought-Broker Silas Margin on the Exchange forecourt' },
    ],
    complete: [
      'The Marrows went down to Tosswater an hour ago with one bag each and a cabbage for the journey.',
      'The whole market\'s ruined. They keep asking is it vegetable. I have never been so happy.',
      'And it DID rain. And we all sat down. I\'ve kept that one back. It might be the best thing we ever sold.',
    ],
    reward: { orbs: 16, coins: 185, potions: ['speed:b'], also: ['stone:yield:1', 'seed:wisecabbage:3', 'crate:item-rare', 'marks:15'] },
  },

  {
    id: Q_MATE, area: 'mind', name: 'Checkmate', giver: 'mind-caissa', requires: { courtReady: 'mind' },
    offer: [
      'Five readers down. He watched every one from the ball on his roof. He has sent for his good board.',
      'He has never lost a game here. It is no great trick. He looks at you, and sees the move, and is there first.',
      'So I have been thinking for thirty years about a move that nobody has thought of. You see the difficulty.',
    ],
    accept: [
      'Talk to one of the pieces first. You should know who you are playing for. Then see Orsola about that ball.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'mind-forty-one', lines: [
            'He plays us with his eyes shut. He says he can see the whole board in his head. He can.',
            'But he plays the board, not us. He doesn\'t know which pawn is Wren\'s brother. It hasn\'t come up.',
            'If you beat him, make him say the pieces\' names. Just once. That\'s all I\'d ask.',
          ],
        },
        hint: 'Talk to Forty-One about the Prince\'s game',
      },
      {
        objective: {
          kind: 'deliver', npc: 'mind-orsola', item: 'good:onyx', count: 4, lines: [
            'Onyx! Now that\'s a stone that minds its own business. Ground up, and over the ball with a feather duster.',
            'He\'ll think it\'s dusk. He\'ll think it\'s dusk for hours. He\'ll go to bed twice.',
            'It won\'t blind him, dear. He\'ll still read YOU. Bring somebody in there who doesn\'t know what they\'re doing.',
          ],
        },
        hint: 'Bring Orsola Glass 4 Onyx from the Undervault, to cloud the ball on his roof',
      },
      {
        objective: {
          kind: 'talk', npc: 'mind-colewort', lines: [
            'Somebody who doesn\'t know what they\'re doing? I\'ve beds of it. Plant two kinds together and leave one empty.',
            'Something comes up in the empty one that\'s neither. I didn\'t plan it, you didn\'t, and IT certainly didn\'t.',
            'There\'s not a reader on the isle can see that coming. They stand at the fence and get headaches.',
          ],
        },
        hint: 'Ask Dame Colewort who does not know what they are doing',
      },
      { objective: { kind: 'trade', what: 'cross@fate', count: 1 }, hint: 'Get a cross on Lotterhaven: two kinds side by side, with an empty bed next to both. Cogweed and Nightshade make one' },
      {
        objective: {
          kind: 'talk', npc: 'mind-caissa', lines: [
            'What is it? …No. Don\'t tell me. He\'d have it out of my head. Put it on the king\'s square. In its pot.',
            'It isn\'t a piece. It isn\'t a move. I have looked in the rules, and there\'s nothing at all about shrubs.',
            'He has come to the window. He is looking at it. He has looked at it for four minutes. Go in NOW.',
          ],
        },
        hint: 'Show Caissa Fenwick what came up',
      },
      { objective: { kind: 'prince', prince: 'gambit' }, hint: 'Face Prince Gambit at the Deep Think' },
    ],
    complete: [
      'He resigned. Then he came down to the board and asked each piece its name. Every one. He wrote them down.',
      'He said he\'d never once lost a game he could see. He couldn\'t see you. Or the shrub. He\'s kept it.',
      'He says he sits by it and has no idea at all. Take the arbiter\'s purse. Thirty years I\'ve wanted to pay it out.',
    ],
    reward: { orbs: 14, coins: 200, also: ['stone:luck:1', 'seed:wisecabbage:3', 'marks:12'] },
  },
];
