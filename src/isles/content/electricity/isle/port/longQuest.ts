import type { QuestDef } from '../../../../IslesTypes';

/**
 * Voltreach's long quest. Every ninth night a lamp out at sea answers Fenna's, in a code nobody knows. It turns out to be saying stop: the
 * Breakers are a mile east of where every chart on the isle draws them, and it is her own good light that has been bringing boats in on top
 * of them. It reads the same before and after the Empress's fall.
 */
export const VOLTREACH_LONG: QuestDef = {
  id: 'electricity-long', long: 'electricity', area: 'terminus', name: 'The Ninth Night', giver: 'terminus-keeper',
  requires: { questDone: 'terminus-fishlight' }, skill: { id: 'mining', at: 54 },
  offer: [
    'Can I show you something? You will think I have been up here too long. Everybody does.',
    'Every ninth night, somebody answers me. Out past the Breakers, where there is nothing. Nine blinks, and a stop.',
    'Nobody has ever said a word to me about this light. And there is somebody out there saying SOMETHING.',
  ],
  accept: [
    'Rhosyn Splice knows every code on the water. Ask her. Do not tell her I cried about it. I only cried a bit.',
  ],
  stages: [
    {
      objective: {
        kind: 'talk', npc: 'terminus-captain', lines: [
          'Nine and a stop? That is cable code. Old cable code. My first captain used it. Nine is "look at your chart".',
          'I have looked. There is nothing out there. That is why I go round it, and why I still have a ship.',
          'Three boats this year did not go round it. They are still out there. Go and see if they have anything to say.',
        ],
      },
      hint: 'Ask Captain Splice, at the gangway of the Long Patience, what nine blinks mean',
    },
    { objective: { kind: 'trade', what: 'wreck@electricity', count: 2 }, hint: 'Sail from the Lodestar Pier and strip 2 wrecks off Voltreach. Their charts are still in them' },
    {
      objective: {
        kind: 'talk', npc: 'lodestar-cobalt', lines: [
          'Lay them side by side. Now my needle. Oh. Oh dear. Whoever drew these drew them up here, by the stone.',
          'The stone pulled the compass, so the whole chart leans. The Breakers aren\'t where it says. They\'re a mile east.',
          'And where it says "safe water, steer for the lighthouse"… that\'s the reef, dear. That\'s the middle of the reef.',
          'Your friend\'s lamp hasn\'t been saving those boats. It\'s been calling them in. How do you tell a person that?',
        ],
      },
      hint: 'Show the drowned charts to Ottilie Cobalt at the Lodestar Court',
    },
    {
      objective: {
        kind: 'talk', npc: 'terminus-keeper', lines: [
          '…The Tansy. That was the week I got it burning properly. I was so pleased. I waved.',
          'No. Do not say it was the chart. I know it was the chart. Let me sit here a minute.',
          'Right. Put it out and they hit something else. So it has to say "not here". It has to turn, and be red.',
          'A lens, cut from geode. Springvine berries, to stain it red. And oil, a lot of oil, because it is never going out again.',
        ],
      },
      hint: 'Tell Fenna Rook at the lighthouse. She ought to hear it from you',
    },
    { objective: { kind: 'trade', what: 'mined:geode', count: 4 }, hint: 'Dig 4 Geodes in the Understreet Line at the Circuit Court, for the lens (Mining 54)' },
    { objective: { kind: 'trade', what: 'harvest:springvine', count: 2 }, hint: 'Grow and harvest 2 Springvines (seeds at the Bounce Court stall, ripe in 15 minutes). The berries boil down red' },
    { objective: { kind: 'trade', what: 'caught:dynamo-race', count: 6 }, hint: 'Catch 6 fish in the mill race at the Dynamo Court, for lamp oil' },
    { objective: { kind: 'defeat', encounter: 'lodestar-compass-rose' }, hint: 'No chart changes until the Navigator signs it. Beat Navigator Bearing (Compass Rose) at the Lodestar Court' },
    {
      objective: {
        kind: 'deliver', npc: 'terminus-keeper', item: 'potion-overclock', count: 1, lines: [
          'Two drops on the clockwork. It has not turned since my mother\'s day. …Look at it. Red, red, dark. Red, red, dark.',
          'Now we wait. It is the ninth night. I have made tea. I have made too much tea.',
          'There! Out past the reef! One… two… and it has gone on. It is just on. It is not blinking any more.',
          'It is coming in. Somebody is rowing it in. …It is a little old man in a boat with a lantern, and he is waving.',
          'He drew the chart, forty years ago. He found out it was wrong, and nobody would sign, so he went and stood on it.',
        ],
      },
      hint: 'Bring Fenna Rook 1 Overclock Potion to start the lamp turning (workbench, Crafting 50: 4 Red Copper, 1 Geode)',
    },
  ],
  complete: [
    'His name is Isaak Tern. He could only get oil enough for one night in nine. So he rowed out on the ninth.',
    'I said, why did you never come and tell me? He said, "I did. I told you nine times a night." I suppose he did.',
    'He sleeps in the lamp room now. He snores in cable code. Rhosyn says it is mostly swearing.',
    'I went to the Tansy\'s people and told them all of it. They gave me a pie. I do not understand people. Here.',
  ],
  reward: { orbs: 18, coins: 120, crate: 'treasure-epic', also: ['marks:8', 'stone:luck:2', 'good:relic:3'] },
};
