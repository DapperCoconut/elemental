import type { QuestDef } from '../../../../IslesTypes';
import { DRAUGHT, RODD, STOPPLE } from './foes';
import { NPC, Q_CORKED, Q_HOUSE, Q_LOAVES, Q_NORTH } from './npcs';

/** Galeward is the fishers' court. Its first two quests fish off Windlass, since the cloud itself asks Fishing 34. */
export const GALEWARD_QUESTS: QuestDef[] = [
  {
    id: Q_LOAVES, area: 'galeward', name: 'Bread for the Becalmed', giver: NPC.skeet,
    offer: [
      'The families at the cots go hungry. Every copper they have goes on the debt.',
      'Quern bakes sprat baps for them when he has the sprats. I had the sprats. Then I had this wrist.',
      'I would send you off this edge, but cloud fish laugh at a new hand. I have heard them.',
      'Go down to the South Quay in Windlass. The sprats that fall out of the cloud end up in the sea there.',
    ],
    accept: ['Any rod, off the quay. Look for the shadows and drop it in front of one, not on its head.'],
    stages: [
      { objective: { kind: 'fish', fish: 'fish-cirrus-sprat', count: 4 }, hint: 'Catch 4 Cirrus Sprat in the sea at Windlass' },
      {
        objective: {
          kind: 'deliver', npc: NPC.quern, item: 'fish-cirrus-sprat', count: 4,
          lines: [
            'Skeet\'s sprats? Bless him. Flour, a hot stone, and there. Sprat baps. Four of them, for nineteen cots.',
            'Hm. I can hear you counting. I need something with more to it. Anything out of the sea will do.',
          ],
        },
        hint: 'Take 4 Cirrus Sprat to Dusty Quern at the Millstone',
      },
      { objective: { kind: 'trade', what: 'caught:windlass-sea', count: 6 }, hint: 'Catch 6 fish of any kind in the sea at Windlass' },
      {
        objective: {
          kind: 'talk', npc: NPC.quern,
          lines: [
            'Now THAT is a tray. Every loaf\'s rise is taxed, you know. Air in the crumb. I let these ones rise.',
            'Run ahead and tell the girl at the cots. And if you meet a woman with a ruler, you never saw a bap.',
          ],
        },
        hint: 'Bring the catch to Dusty Quern',
      },
      {
        objective: {
          kind: 'talk', npc: NPC.wren,
          lines: [
            'Baps? Still warm? I will break them up small, so everybody gets to chew for a while.',
            'Oh. Don\'t look now. That is the Assessor. She weighs bread. She says the rise in it is breath.',
          ],
        },
        hint: 'Tell Wren at the cots that the baps are coming',
      },
      { objective: { kind: 'duel', area: 'galeward', foe: DRAUGHT }, hint: 'See off Assessor Penny Draught on Vane Street' },
    ],
    complete: [
      'Every cot had a bite. Quern is leaving the bread to rise now. On purpose. In the window.',
      'This is off me. A Swift-Skip Potion. My cousin Fen makes them out of sprats, down in Windlass.',
    ],
    reward: { orbs: 6, coins: 45, potions: ['swift:b'], also: ['keep:groundbait:3'] },
  },
  {
    id: Q_CORKED, area: 'galeward', name: 'Corked', giver: NPC.wren, requires: { questDone: Q_LOAVES }, skill: { id: 'fishing', at: 25 },
    offer: [
      'Ma\'s breath is in a bottle on that rack. Third row. At dusk it goes up the lift to the Lung, and she with it.',
      'I could lift it down. I have practised on jam. But the Corkwarden counts the rack every hour. Seventy-two.',
      'So I need a seventy-second bottle with something breathing in it. I thought about it. Fish breathe.',
    ],
    accept: ['A carp, Skeet says. They breathe slowly and they don\'t fidget. Get two, in case one is shy.'],
    stages: [
      { objective: { kind: 'fish', fish: 'fish-carp', count: 2 }, hint: 'Catch 2 Carp. They bite in any port' },
      {
        objective: {
          kind: 'talk', npc: NPC.skeet,
          lines: [
            'A carp in a bottle. I have been fishing fifty years and nobody has ever asked me to put one IN.',
            'That one is too thin. The Corkwarden holds them to the light. It wants to be a fish with presence.',
            'Silver or better. Keep the mark in the middle of the gauge the whole way up, and it comes out a silver.',
          ],
        },
        hint: 'Ask Skeet Halyard on the Cloudbank which carp would do',
      },
      { objective: { kind: 'trade', what: 'grade:silver', count: 2 }, hint: 'Land 2 fish of silver grade or better' },
      {
        objective: {
          kind: 'talk', npc: NPC.wren,
          lines: [
            'Look at it. In, out, in, out. It even looks worried. That is exactly how people look in there.',
            'Up it goes, down comes Ma. Hold it under her nose and pull the cork. Gently. She breathed. She BREATHED.',
            'Oh no. He is counting. He has got to seventy-two. He is looking at seventy-two. It blew him a bubble.',
          ],
        },
        hint: 'Bring the fish to Wren at the cots',
      },
      { objective: { kind: 'duel', area: 'galeward', foe: STOPPLE }, hint: 'Stand off Corkwarden Ambrose Stopple at the toll' },
    ],
    complete: [
      'She is sitting up. She is telling the meter-man what she thinks of him. You can hear it from the square.',
      'We kept the carp. He lives by the bench on the bakery road. Ma calls him Seventy-Two.',
      'This is what was left of the tax money. Ma says she is not paying it now, on principle.',
    ],
    reward: { orbs: 7, coins: 65, also: ['keep:sweetbait:3', 'good:oil2:2'] },
  },
  {
    id: Q_NORTH, area: 'galeward', name: 'True North', giver: NPC.corvin, skill: { id: 'fishing', at: 34 },
    offer: [
      'I made every vane in Galeward, and the Prince had every one of them pinned. They point at the toll.',
      'A miller who can\'t see a gust coming grinds short. Short is debt. So I pulled the pins. All of them.',
      'They will not move. They have been still so long that they have rusted to the collar.',
      'Cloud fish have an oil in them that never sets, or they could not swim in it. I need a bucket of that.',
    ],
    accept: ['Ask Skeet how it is done. He can sit on that edge for an hour without falling off. I last a minute.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: NPC.skeet,
          lines: [
            'They bite on the gust. Only on the gust. The rest of the time they are holding on, same as us.',
            'So cast in the lull and wait. When it blows, you strike, and then it lifts your line as well. Lean on it.',
          ],
        },
        hint: 'Ask Skeet Halyard how to fish a cloud',
      },
      { objective: { kind: 'trade', what: 'caught:galeward-cloudbank', count: 6 }, hint: 'Land 6 fish from the Cloudbank. They bite on the gust' },
      {
        objective: {
          kind: 'talk', npc: NPC.corvin,
          lines: [
            'Smell that! Horrible. One drop in each collar. There she goes. West. West. West by a bit. Honest as new.',
            'Ah. That is the Vane-Warden on the east road with a pocket full of new pins. He has brought a hammer.',
          ],
        },
        hint: 'Bring the oil to Corvin Brass',
      },
      { objective: { kind: 'duel', area: 'galeward', foe: RODD }, hint: 'Beat Vane-Warden Sparrow Rodd before he pins the vanes again' },
      {
        objective: {
          kind: 'talk', npc: NPC.tuck,
          lines: [
            'You\'re the one who did the vanes! I flew the Kite Mail by them. First time in a year I could tell the wind.',
            'Then Oriel cut the line and all the letters went in the cloud. And a ray ATE them. I saw it. Flap, gulp.',
            'One is from the Hollins to their boy on the cots. Can you get it back? He won\'t mind if it\'s a bit chewed.',
          ],
        },
        hint: 'See what Tuck Tailwind is shouting about by the gorge bridge',
      },
      { objective: { kind: 'fish', fish: 'fish-kite-ray', count: 1 }, hint: 'Catch the Kite Ray that ate the letters, off the Cloudbank' },
      { objective: { kind: 'defeat', encounter: 'galeward-kite-fight' }, hint: 'Face Kiteflyer Oriel (Kite Fight) on the Kite Field. She wants the letters' },
    ],
    complete: [
      'The Grindstone ran all night on the westerly. Thresh sent me a sack of flour. A whole sack. Untaxed.',
      'And the Hollins boy got his letter. It smells of ray. He sleeps with it under his pillow anyway.',
      'The pins are melted down. This is what they were worth, and a smith\'s thanks on top.',
    ],
    reward: { orbs: 9, coins: 95, also: ['good:oil2:4', 'stone:fast:1', 'marks:3'] },
  },
  {
    id: Q_HOUSE, area: 'galeward', name: 'The Weather House', giver: NPC.aurelia, requires: { courtReady: 'galeward' },
    offer: [
      'All five. His Highness has asked for his flying coat. He has not worn it since he was twelve.',
      'Before you go up, you should understand who you are going up to. Nan Brisk on the square knew him as a boy.',
    ],
    accept: ['Nan first. Then the Weather House door. I shall leave it open.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: NPC.nan,
          lines: [
            'Zephyr? Best kite-flyer this shoulder ever saw. Four years old, and he could hold a red kite in a gale.',
            'His father came down from the Lung to watch him once. Watched for an hour. Then he cut the line.',
            'I have the kite. I never had the heart to put a new line on it. It wants eelskin. Nothing else holds him.',
          ],
        },
        hint: 'Ask Nan Brisk on Weathercock Square about the Prince as a boy',
      },
      { objective: { kind: 'fish', fish: 'fish-eel', count: 2 }, hint: 'Catch 2 Eels for the kite line. They bite in any port' },
      {
        objective: {
          kind: 'deliver', npc: NPC.lanyard, item: 'fish-eel', count: 2,
          lines: [
            'Eelskin line. I have not twisted one of those since... well. Since a small boy came in with his own money.',
            'There. Forty yards, and it will hold anything you can love. I have not written it in the ledger.',
          ],
        },
        hint: 'Take 2 Eels to Hesper Lanyard at the Ropewalk',
      },
      {
        objective: {
          kind: 'talk', npc: NPC.nan,
          lines: [
            'That is the one. Feel that. It hums. Now it is a kite again, and not a thing I keep under the bed.',
            'You go up and have your fight. He will need it. And when he has lost, tell him it is down here. Waiting.',
          ],
        },
        hint: 'Bring the eelskin line to Nan Brisk',
      },
      { objective: { kind: 'prince', prince: 'zephyr' }, hint: 'Face Prince Zephyr at the Weather House' },
    ],
    complete: [
      'He has unpinned the cock on the cupola with his own hands. It is spinning. He is watching it spin.',
      'He asked me if I knew where the wind was from. I said no, Highness. He said, "Good. Neither do I."',
      'He has gone down to the square. Without his coat. I believe there is a kite involved.',
    ],
    reward: { orbs: 8, coins: 140 },
  },
];
