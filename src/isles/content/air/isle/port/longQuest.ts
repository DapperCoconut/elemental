import type { QuestDef } from '../../../../IslesTypes';

/**
 * Highspire's long quest. The Breath Tax began as a kindness: a nurse made a clock that ticked for each breath, so that a
 * sick boy who was afraid of stopping in the night could hear that he hadn't. The boy was Aerion. It reads the same before and after his fall.
 */
export const AIR_LONG: QuestDef = {
  id: 'air-long', long: 'air', area: 'windlass', name: 'Meter Number One', giver: 'windlass-fitter',
  requires: { questDone: 'windlass-below-the-line' }, skill: { id: 'fishing', at: 34 },
  offer: [
    'Every meter has a number under the strap. Saul\'s is 11,306. Yours is 41,207. The House book starts at two.',
    'I asked about that when I was an apprentice. I was told to sweep. So I have been wondering for nineteen years.',
    'Somebody strapped number one on somebody. I would like to know who. And what for.',
  ],
  accept: [
    'Try Saul. The old wheel-men knew everything that went up or down. He will cough. Let him.',
    'It was a Bellweather who signed the first page of that book. I have never told anybody that. You can see why.',
  ],
  stages: [
    {
      objective: {
        kind: 'talk', npc: 'windlass-saul',
        lines: [
          'Number one? *cough* My gran hauled the wheel that night. It did not go up, it came down. In a woman\'s apron.',
          'She had broken it in pieces. The dial she gave to the chainmen, and they dropped it down the Loose Moon.',
          'The little bellows she threw off the Cloudbank. And the strap went in with the flowers at Slumber. Like a pet.',
          'Gran asked her why. She said, "So that he cannot find it." She would not say who. *cough* She was crying.',
        ],
      },
      hint: 'Ask Old Saul Pellow, at his door on the west cliff foot, about the first meter',
    },
    { objective: { kind: 'trade', what: 'guard:orbit:6', count: 1 }, hint: 'The dial is under Perigee. Beat the guardian on floor 6 of the Loose Moon, at the Orbit Court' },
    { objective: { kind: 'trade', what: 'caught:galeward-cloudbank', count: 4 }, hint: 'Catch 4 fish at the Cloudbank, at the Galeward Court, until the bellows comes up (Fishing 34)' },
    { objective: { kind: 'trade', what: 'harvest@air', count: 5 }, hint: 'Harvest 5 plants in the garden at the Slumber Court. The strap is in one of the beds' },
    {
      objective: {
        kind: 'talk', npc: 'slumber-coverlet',
        lines: [
          'Where did you find this? No, look at it. There is no place for a cork. This never took a breath off anybody.',
          'It is a sick-room thing. It is in the old night book. "Sister Isolde Bellweather sits with the boy again."',
          '"He stops breathing when he sleeps. He knows it. He will not shut his eyes." And then the page is cut.',
          'She left by sea, the week they built the Meter House. The ship never got past the needle. Her trunk was on it.',
        ],
      },
      hint: 'Show the pieces to Sister Coverlet, in the Long Ward at the Slumber Court',
    },
    { objective: { kind: 'trade', what: 'wreck@air', count: 2 }, hint: 'Cast off from the Stormeye Moorings and strip 2 wrecks off Highspire. One is hers' },
    { objective: { kind: 'defeat', encounter: 'stormeye-thunderclap' }, hint: 'The bell out of the meter hangs on the Thunder Stage. Beat Clapper Boom (Thunderclap) at Stormeye for it' },
    {
      objective: {
        kind: 'deliver', npc: 'windlass-fitter', item: 'potion-featherfall', count: 1,
        lines: [
          'One drop on the pivot. It is the only thing thin enough. She wrote that in the margin. Now hush. ...Tick.',
          'It goes by itself. And here is the page. "Aerion, aged six. Eleven thousand breaths, and not one missed."',
          '"I told him, as long as it ticks, you are here. He slept. Now he wants one for everybody, so nobody stops."',
          'He was not counting what we owed him. He was frightened for us. Then somebody showed him it could be a bill.',
          'I have put that fear on forty thousand people and called it snug. ...Set it going on the summit.',
        ],
      },
      hint: 'Bring Ada a Featherfall Potion for the pivot (any workbench, Crafting 34: 5 Amber Oil, 3 Kelpglass)',
    },
    { objective: { kind: 'defeat', encounter: 'starfall-eclipse' }, hint: 'Nothing is allowed to tick on the summit without a licence. Beat Umbra (Eclipse) at the Starfall Court' },
  ],
  complete: [
    'It is ticking up there now. Warden Keel winds it. You can hear it in the Lung, when the sails are quiet.',
    'I have started the House book again. Number one: "Isolde Bellweather, for a boy who was afraid to sleep."',
    'I made a second one. No cork. It is for Saul\'s bedside. He says it is the worst present he ever had.',
    'He has not let go of it since. Here. Take all of this. And tonight, breathe as loud as you like.',
  ],
  reward: { orbs: 18, coins: 120, crate: 'treasure-epic', also: ['marks:8', 'good:starmetal:3', 'stone:xp:2'] },
};
