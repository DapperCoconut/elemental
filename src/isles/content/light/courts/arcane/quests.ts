import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * The Arcane Court's four stories. Everything in the Font comes up twice, and only one of the two is real, which is most of what this
 * court has forgotten how to tell. In order: the word on a guppy's side (Corvina), what an eel is black with (Wren), the best catch
 * there is, for four cats (Pennyroyal), and a voice that has to be put back the right way round (Grumbold, which ends at the Prince).
 */

const HOLT: EncounterDef = {
  id: 'arcane-q-last-night-duel',
  court: 'arcane',
  name: 'The Only Star',
  foeName: 'Astrologer Royal Meridia Holt',
  foeElement: 'astra',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'arcane-wild-magic',
  at: { x: 700, y: 540 },
  look: { body: 0xe8d8c8, accent: 0xe8c050, hat: 'crown', traits: ['book', 'glasses'], size: 1.1, eye: 0xfff0a8 },
  challenge: [
    'I am the Astrologer Royal. I cast the Despot\'s horoscope every noon. It is the same every noon.',
    'There is one star in the sky of Solmara, and it is overhead, and it is his. That chart is a lie in ink.',
    'Hand it over to be bleached. Or come out on the lawn and let us see whose stars are wilder.',
  ],
  beaten: ['…Keep it. Keep your lie in ink. I remember it too. I was there. I wish I wasn\'t.'],
  coins: 135,
};
const STRAKE: EncounterDef = {
  id: 'arcane-q-dark-ink-duel',
  court: 'arcane',
  name: 'Smudged',
  foeName: 'Proctor Vellum Strake',
  foeElement: 'ink',
  difficulty: 5,
  gimmick: 'arcane-counterspell',
  at: { x: 1060, y: 560 },
  look: { body: 0xd0c4b8, accent: 0x1c1c28, hat: 'mitre', traits: ['book', 'tool', 'glasses'], size: 1.1, eye: 0x9ef0ff },
  challenge: [
    'I am the Proctor of Inks. Every pot of ink in this Academy is measured. One is missing. I smell it.',
    'And there, on the rim of the Anchor, a SHADOW. Drawn on purpose. In the Prince\'s own circle.',
    'I will scrub it out with my own sleeve. After I have scrubbed out you.',
  ],
  beaten: ['…It\'s still there. I can\'t scrub it. It isn\'t on the stone. It\'s on the light. How did she…'],
  coins: 135,
};
const TRINE: EncounterDef = {
  id: 'arcane-q-black-cats-duel',
  court: 'arcane',
  name: 'Licensed and Stamped',
  foeName: 'Licenser Ocular Trine',
  foeElement: 'psychic',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'arcane-familiars',
  at: { x: 760, y: 1290 },
  look: { body: 0xd8d0c8, accent: 0x7a52c8, hat: 'tophat', traits: ['glasses', 'book', 'mask'], size: 1.05, eye: 0xf07ad0 },
  challenge: [
    'I can hear four small black thoughts in that basket. They are thinking about fish, and about darkness.',
    'Every familiar in this market is licensed and stamped. These are neither. They are a walking shadow.',
    'The cats to the Glass. And you, stranger, to the Tribunal, for harbouring shade.',
  ],
  beaten: ['…I can\'t hear them any more. They\'ve gone to sleep. In the dark of a basket. Go away.'],
  coins: 135,
};

export const ARCANE_QUESTS: QuestDef[] = [
  {
    id: 'arcane-s-last-night', area: 'arcane', name: 'A Chart of the Last Night', giver: 'arcane-corvina',
    offer: [
      'The night before the Noon came, I charted the whole sky. Every star over Solmara, in starlight ink.',
      'The Bureau called it a picture of darkness, and drowned it in the Font. The paper went to soup in an hour.',
      'But that was good ink, and ink has to go somewhere. Look at the guppies. They had nothing on their sides, before.',
    ],
    accept: ['Ask young Wren about the Font. She fell in it once. Both of her climbed out, she says.'],
    stages: [
      { objective: { kind: 'talk', npc: 'arcane-wren', lines: [
        'Everything in the Font is there twice. One\'s the fish and one\'s only the Font remembering a fish. They look the same.',
        'Except the real one breathes. So: bubbles. Cast at the one with bubbles. The other just comes up as water and embarrassment.',
        'And keep your distance. It\'s as quiet as the lantern people\'s lake. Plop one on their heads and they\'re both gone.',
      ] }, hint: 'Ask Wren Quillfeather, at her scribing table, how to fish the Mana Font' },
      { objective: { kind: 'trade', what: 'caught:arcane-font', count: 4 }, hint: 'Catch 4 fish in the Mana Font. Each shadow is there twice: the real one leaves bubbles (Fishing 46)' },
      { objective: { kind: 'fish', fish: 'fish-rune-guppy', count: 3 }, hint: 'Catch 3 Rune Guppies in the Mana Font, and read what is on them' },
      { objective: { kind: 'deliver', npc: 'arcane-tamsin', item: 'fish-rune-guppy', count: 3, lines: [
        'This one says "Corvus". This one says "left of". This one says "Lyra". They\'re not spells. They\'re DIRECTIONS.',
        'It\'s all still in there, isn\'t it? The whole sky, swimming about in bits. I thought she meant there were twenty.',
        'Oh. Oh no. That\'s the Astrologer Royal on the lawn. She\'s seen me writing it down. She\'s coming for it.',
      ] }, hint: 'Bring the 3 Rune Guppies to Tamsin Glass on the stargazers\' lawn' },
      { objective: { kind: 'duel', area: 'arcane', foe: HOLT }, hint: 'Face Astrologer Royal Meridia Holt on the stargazers\' lawn' },
    ],
    complete: [
      'Corvus, left of Lyra. She has put three stars on a sheet of paper, and they are in the right places.',
      'There are four thousand to go. She has bought herself a rod. Take this, it\'s the Academy stipend I never spent.',
    ],
    reward: { orbs: 14, coins: 170, also: ['good:oil5:4', 'keep:nightbait:4', 'xp:fishing:900'] },
  },
  {
    id: 'arcane-s-dark-ink', area: 'arcane', name: 'Ink That Drinks the Light', giver: 'arcane-wren',
    offer: [
      'I chalked a sigil backwards by accident, at the edge of the Anchor Circle. It cast a shadow. Then it faded.',
      'Chalk isn\'t dark enough to hold a night. But a Clock Potion has dregs, and the dregs are BLACK. Time goes off, you see.',
      'Bring me one? Then I\'ll draw it again, properly. A little night, on purpose. For everyone.',
    ],
    accept: ['And eels. The dregs want something to hang on to. Eel does it. I don\'t know why eel does it. Nobody asks eel.'],
    stages: [
      { objective: { kind: 'fish', fish: 'fish-eel', count: 3 }, hint: 'Catch 3 Eels. They lie at the bottom of the Mana Font' },
      { objective: { kind: 'brew', potion: 'clock' }, hint: 'Brew a Clock Potion of any size at a workbench' },
      { objective: { kind: 'deliver', npc: 'arcane-wren', item: 'potion-clock', count: 1, lines: [
        'A Clock Potion! Don\'t shake it. Orange on top, pour that off, and there, at the bottom. Look. LOOK.',
        'Ink as black as the inside of a shut eye. Eels in. Stir. It\'s stopped reflecting the spoon. That\'s good. Is that good?',
        'Ask Lector Pell if it\'s safe. Don\'t say it\'s me. Say it\'s a friend who writes backwards.',
      ] }, hint: 'Bring the Clock Potion to Wren at her scribing table' },
      { objective: { kind: 'talk', npc: 'arcane-isadora', lines: [
        'A friend who writes backwards. I see. I have exactly one of those, and she still owes me an essay.',
        'Every circle we teach holds a light in. Draw it the other way and it holds the light out. Of course it is safe.',
        'It is the safest thing anybody has drawn here in twenty-two years. That is why it is forbidden.',
        'And the Proctor of Inks measures every pot at noon. So he has just finished measuring. Run.',
      ] }, hint: 'Ask Lector Isadora Pell, on the Academy steps, whether the sigil is safe' },
      { objective: { kind: 'duel', area: 'arcane', foe: STRAKE }, hint: 'Stop Proctor Vellum Strake scrubbing out Wren\'s shadow at the Anchor Circle' },
    ],
    complete: [
      'It held. A shadow the size of a plate, on the rim of the Anchor, with nothing at all casting it.',
      'People are queueing to stand in it. One at a time. Nobody\'s timing them. Take everything in my purse.',
    ],
    reward: { orbs: 15, coins: 150, also: ['good:dye:8', 'keep:bloodbait:2', 'marks:10', 'xp:crafting:600'] },
  },
  {
    id: 'arcane-s-walking-shadows', area: 'arcane', name: 'Walking Shadows', giver: 'arcane-pennyroyal', skill: { id: 'fishing', at: 92 },
    offer: [
      'The Familiar Licenser came by with his list. Black coats. A walking shadow, he says, and a cat can\'t help it.',
      'Four of mine were for the Glass. Sootling, Ember, Inkpot and Grave. So I opened the cages. Quietly.',
      'That was a week ago. They won\'t come when I call. Would you? They want a reason. Cats do.',
    ],
    accept: ['Ask Grumbold. He says the dome\'s got mice. The dome\'s glass, my dear. Where would a mouse put itself?'],
    stages: [
      { objective: { kind: 'talk', npc: 'arcane-grumbold', lines: [
        'Mice. Yes. Four very large mice, with yellow eyes, under the boiler. I put a saucer down for them. For the mice.',
        'They have turned up their noses at perch, at herring, and at my own lunch. They go and sit by the Font and look at it.',
        'I believe they want the real thing. I believe they can tell. A cat is never taken in by a copy of a fish.',
      ] }, hint: 'Ask Grumbold Ash, at the Academy doors, about the mice' },
      { objective: { kind: 'trade', what: 'craft:goldbait', count: 1 }, hint: 'Make Gilded Bait at a workbench (Crafting 68). A cat can tell what a fish has been eating' },
      { objective: { kind: 'trade', what: 'grade:diamond@light', count: 1 }, hint: 'Land a diamond catch on Solmara: never let the fish out of the band' },
      { objective: { kind: 'deliver', npc: 'arcane-grumbold', item: 'fish-rune-guppy', count: 4, lines: [
        'One each. Put them down, and look the other way. They don\'t like to be seen wanting something. Nor do I.',
        'There. All four, in the basket, and the lid shut. In the dark. Listen to that. I had forgotten that noise.',
        'You had better take the market road. And quickly. The Licenser hears thoughts, and those are four loud ones.',
      ] }, hint: 'Bring Grumbold 4 Rune Guppies from the Mana Font, one for each of the mice' },
      { objective: { kind: 'duel', area: 'arcane', foe: TRINE }, hint: 'See off Licenser Ocular Trine in the familiar market' },
    ],
    complete: [
      'Sootling! Ember! Inkpot! Grave! Every one, and every one cross. That\'s how I know they\'re mine.',
      'And fat! What have you been GIVING them? They\'ll never look at a herring again. You\'ve ruined them. Bless you.',
      'Here. It\'s the licensing fee I\'d saved to pay for them. I shan\'t be paying it now.',
    ],
    reward: { orbs: 16, coins: 170, also: ['keep:goldbait:3', 'good:spiritscale:2', 'stone:yield:2', 'marks:15', 'xp:fishing:3000'] },
  },
  {
    id: 'arcane-s-anchor', area: 'arcane', name: 'The Anchor', giver: 'arcane-grumbold',
    offer: [
      'The Prince has stopped taking questions. He used to like them. There was a boy asked one nine days ago, and look at him.',
      'Young Hale. At the lectern, with the slate. He asked what a night was. They took his voice away for it.',
      'You will be going in there, I think. They all do, with that look. Do the boy first. He has been very patient.',
    ],
    accept: ['Read the slate. Take your time. He has to rub it out to write the next bit.'],
    stages: [
      { objective: { kind: 'talk', npc: 'arcane-ambrose', lines: [
        '(Ambrose writes on his slate:) I ASKED WHAT A NIGHT IS. THE ABJURER WARDED MY VOICE. NINE DAYS NOW.',
        '(He rubs it out:) LECTOR PELL KNOWS HOW TO BREAK IT. SHE WON\'T SAY IT TO ME. SHE MIGHT TO YOU.',
      ] }, hint: 'Read what Ambrose Hale has written, at his lectern' },
      { objective: { kind: 'talk', npc: 'arcane-isadora', lines: [
        'Null took the word, and wrote it the wrong way round. That is all a ward is. A word nobody can say, facing the wall.',
        'So you would want the same word, the right way round, and hold it up in front of him. Like a mirror, but honest.',
        'The Font has every word there is in it, on one fish or another. Twice. Do be sure to bring him the real one.',
        'I did not tell you that. And when it breaks, Null will feel it. He will come to the Sigil Gate to see who.',
      ] }, hint: 'Ask Lector Isadora Pell, on the Academy steps, how a ward on the voice is broken' },
      { objective: { kind: 'deliver', npc: 'arcane-ambrose', item: 'fish-rune-guppy', count: 2, lines: [
        '(He holds the first one up to the light, and shakes his head. He holds up the second. He goes very still.)',
        'N… ni… nnnight. NIGHT! It\'s "night"! It\'s written on a FISH! Oh, my voice has gone all scratchy.',
        'Night, night, night. Somebody\'s coming up the north road. Good. I\'ve got a question for him.',
      ] }, hint: 'Bring Ambrose 2 Rune Guppies from the Mana Font' },
      { objective: { kind: 'defeat', encounter: 'arcane-counterspell' }, hint: 'Beat Abjurer Null (Counterspell) at the Sigil Gate, who felt his ward break' },
      { objective: { kind: 'talk', npc: 'arcane-cassius', lines: [
        'Sigil? He was the best of us. He drew circles you could walk into and hear sing. I loved his lectures.',
        'He drew the Anchor Circle for the Despot in one sitting. Twenty-two years ago. It hasn\'t needed a line since.',
        'Then he drew the circle that bleached me. He never looked up. Go on. Look at him for me when you beat him.',
      ] }, hint: 'Ask Cassius the Clear, by the Anchor Circle, about Prince Sigil' },
      { objective: { kind: 'prince', prince: 'sigil' }, hint: 'Face Prince Sigil in the Academy\'s lecture dome' },
    ],
    complete: [
      'He\'s on the steps with my coat over his head. The boy went and sat by him, and asked him what a night was.',
      'And he told him. It took an hour. He asked me to tell you the Anchor is loose. Only one line.',
      'He rubbed it out with his thumb on the way past. Take the Academy\'s purse. And a crate from the stores.',
    ],
    reward: { orbs: 16, coins: 200, crate: 'item-rare', also: ['good:oil5:6', 'good:pearl:4', 'marks:12', 'xp:fishing:1200'] },
  },
];
