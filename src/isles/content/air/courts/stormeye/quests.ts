import type { QuestDef } from '../../../../IslesTypes';
import { BELLWEATHER, DREDGE, HASK, MERCURIO } from './foes';

/** Stormeye's ships go out on rainwater. What the gale takes from the town comes down in the cloud sea, and has to be fetched. */
export const STORMEYE_QUESTS: QuestDef[] = [
  {
    id: 'stormeye-s-row', area: 'stormeye', name: 'Torn Row: Weather', giver: 'stormeye-tamsin',
    offer: [
      'Three weeks behind, and the forecast said "Torn Row: weather". That night they knocked our wall down.',
      'The gale came over and took my Hob\'s things out the window. His barometer, his pipe, the old kettle.',
      'The clerk at the Meter Office knows where things go. Would you ask? I shouted at him last time.',
    ],
    accept: ['Thank you. Mind the gutters by the Row. They run like rivers when it comes over.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'stormeye-crane',
          lines: [
            'Furrow, Torn Row. Three weeks. Named for weather on the ninth. ...I wrote that. I have nice handwriting.',
            'What goes over the wall comes down in the cloud sea and lands on whatever is floating. Wrecks, mostly.',
            'The sluice is open at the Moorings, east of here. Go out with the water and haul up a wreck. A kettle floats.',
          ],
        },
        hint: 'Ask Tally-Clerk Crane at the Meter Office where the Torn Row\'s things went',
      },
      { objective: { kind: 'trade', what: 'wreck@air', count: 1 }, hint: 'Cast off from the Stormeye Moorings and strip a wreck off Highspire' },
      {
        objective: {
          kind: 'talk', npc: 'stormeye-tamsin',
          lines: [
            'The kettle! And his pipe. And the barometer, stuck at STORMY. Hob called it the only honest thing in Stormeye.',
            'Orrin would put the wall back if there was mortar. Nobody sends us mortar. It isn\'t metered, so it gets lost.',
          ],
        },
        hint: 'Take Hob\'s things back to Tamsin Furrow on the Torn Row',
      },
      { objective: { kind: 'trade', what: 'cargo@air', count: 1 }, hint: 'Land one cargo on Highspire: take it on at another isle\'s quay, CARGO' },
      { objective: { kind: 'duel', area: 'stormeye', foe: HASK }, hint: 'Wallwarden Hask wants the kettle, as salvage. Face him by the Torn Row' },
    ],
    complete: [
      'The kettle\'s dented. It looks braver dented. Like the rest of us.',
      'Orrin\'s got his mortar and he\'s singing. He can\'t sing. Take this. It was for the calm-rent.',
    ],
    reward: { orbs: 6, coins: 70, also: ['good:oil2:3', 'marks:1'] },
  },
  {
    id: 'stormeye-s-breath', area: 'stormeye', name: 'Bottle Four-Four-Seven-One', giver: 'stormeye-ozias',
    offer: [
      'Every night I light the way for the tax-carts. And one night it was my Elsie\'s breath on the cart.',
      'She\'s asleep in our back room. Becalmed. Eleven years old. Her breath\'s in a bottle with a number on it.',
      'If it goes up to the Lung, I\'ll never get it back. Ask Crane which bottle. He\'ll know. He numbers everything.',
    ],
    accept: ['Bless you. I\'ll leave the cart-lamps unlit tonight. Let them find the road in the dark.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'stormeye-crane',
          lines: [
            'Wick, Elsie. Four-four-seven-one. Blue seal. The blue are children. It went by water. The cart was full.',
            'The bottle boat rides the long currents round the needle. It has no engine. They were saving money.',
            'Get into a current and stay in it, and you will be where it was. That is not advice. That is geography.',
          ],
        },
        hint: 'Ask Tally-Clerk Crane which bottle holds Elsie Wick\'s breath',
      },
      { objective: { kind: 'trade', what: 'current@air', count: 2 }, hint: 'Ride 2 currents to the end off Highspire (Seafaring 5)' },
      { objective: { kind: 'trade', what: 'gulper@air', count: 1 }, hint: 'Something swallowed the bottle boat. Burst a Gulper off Highspire (Seafaring 8)' },
      {
        objective: {
          kind: 'talk', npc: 'stormeye-ozias',
          lines: [
            'Blue seal. That\'s her writing on the tag. They make them write their own number. She dotted the sevens.',
            'And two more blues, in the same belly. That\'s somebody\'s. I know every door in this town. I light them all.',
            'Bellweather corks them himself, and he counts them at dusk. He\'ll have smelled the fish by now.',
          ],
        },
        hint: 'Take the bottles to Ozias Wick on the main street',
      },
      { objective: { kind: 'duel', area: 'stormeye', foe: BELLWEATHER }, hint: 'Corker Bellweather wants his bottles back. Stop him in the Meter Office yard' },
    ],
    complete: [
      'I won\'t uncork it. They say it\'s dangerous before the King goes. But I\'ll keep it where she can hear it.',
      'I took the other two home. One of the mothers hit me with a broom first. Then she saw what I was holding.',
    ],
    reward: { orbs: 7, coins: 70, also: ['good:oil2:4', 'good:sea2:3'] },
  },
  {
    id: 'stormeye-s-rain', area: 'stormeye', name: 'Rain Belongs to Everybody', giver: 'stormeye-nan', skill: { id: 'seafaring', at: 26 },
    offer: [
      'I feed the becalmed. Broth, mostly. You can\'t chew asleep. Broth is water, and the water\'s right there.',
      'But Sluicewarden Dredge says the rain is the Prince\'s, so it\'s permits. I said show me where. He did.',
      'So I read the rest of the page. "The water is held by whoever last won the Cup." It\'s a boat race, love.',
    ],
    accept: ['Nobody\'s raced him in nine years, so he\'s been winning by himself. Ask Orrin. He built the sluice.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'stormeye-orrin',
          lines: [
            'The Cup? It\'s a bucket. I made it. Round the red buoys in order. The quicker you are, the better the bucket.',
            'Get your sails right before you go. And don\'t look at the wall on the first turn. Everybody looks at the wall.',
          ],
        },
        hint: 'Ask Orrin Stack, by the Torn Row, about the Stormeye Cup',
      },
      { objective: { kind: 'trade', what: 'race@air', count: 1 }, hint: 'Win a medal in a race off Highspire: sail to the red buoys outside the Moorings (Seafaring 26)' },
      {
        objective: {
          kind: 'talk', npc: 'stormeye-nan',
          lines: [
            'A bucket! I\'ve put it on the shelf. Now he says once could be luck. It has to be twice.',
            'And I want something in the broth besides winning. Whatever\'s in the nets, or in the cloud off Galeward.',
          ],
        },
        hint: 'Bring the bucket to Nan Drizzle beside the Great Cistern',
      },
      { objective: { kind: 'trade', what: 'fish@air', count: 4 }, hint: 'Catch 4 fish on Highspire for the pot' },
      { objective: { kind: 'trade', what: 'race@air', count: 1 }, hint: 'Medal in one more race off Highspire' },
      { objective: { kind: 'duel', area: 'stormeye', foe: DREDGE }, hint: 'Sluicewarden Dredge has come for Nan\'s pot. Face him by the sluice' },
    ],
    complete: [
      'Two buckets. I ladle out of one and I sit on the other. Broth every Thursday, permit or no permit.',
      'Take a Heal Potion for your trouble. It\'s only perch with the bones out. Fen in Windlass has the knack.',
    ],
    reward: { orbs: 7, coins: 80, potions: ['heal:b'], also: ['part:mast:2', 'marks:3'] },
  },
  {
    id: 'stormeye-s-eye', area: 'stormeye', name: 'The Calm Was Never His', giver: 'stormeye-orrin', requires: { questDone: 'stormeye-s-row' },
    offer: [
      'I built that wall, and I built the tower before it. I know what\'s under the gallery floor: storm-anchors.',
      'Three iron chains, out through the sluice and down. He holds the calm open with them, or shrinks it.',
      'Cut them, and the eye\'s held by nothing but the weather. But will the weather hold it? Ask Maud.',
    ],
    accept: ['If Maud says the calm will stand by itself, we cut. If she says it won\'t, forget I spoke, and buy a helmet.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'stormeye-maud',
          lines: [
            'I\'ve read this weather fifty years, and the great dial on the Tower hasn\'t told the truth for twenty.',
            'His Glass-Reader sets the needle by the arrears book. STORMY over the poor streets. FAIR over the Tower.',
            'So I can\'t tell you from in here. Take my glass out past the wall, on the long currents, and read it there.',
          ],
        },
        hint: 'Ask Maud Isobar, north of the main street, if the calm will hold',
      },
      { objective: { kind: 'trade', what: 'current@air', count: 2 }, hint: 'Ride 2 currents off Highspire and read Maud\'s glass out there' },
      {
        objective: {
          kind: 'talk', npc: 'stormeye-maud',
          lines: [
            'Steady. Steady. Steady. Look at that. It doesn\'t need holding at all. Storms just HAVE a middle.',
            'Twenty years we\'ve paid rent on a hole in the weather. I\'m going to chalk this on the Tower. Cover your ears.',
          ],
        },
        hint: 'Bring the readings back to Maud Isobar',
      },
      { objective: { kind: 'duel', area: 'stormeye', foe: MERCURIO }, hint: 'Glass-Reader Mercurio has read the chalk. Face him under the great dial' },
      { objective: { kind: 'trade', what: 'wreck@air', count: 2 }, hint: 'The chains are made fast to drowned hulls. Strip 2 wrecks off Highspire to slip them' },
      { objective: { kind: 'prince', prince: 'squall' }, hint: 'Climb the Barometer Tower and bring down Prince Squall' },
    ],
    complete: [
      'The eye\'s holding on its own. Turns out the storm keeps a calm because storms do.',
      'I\'m relaying every wall he knocked down. Nobody will point the gale at a street again. Not while I\'ve hands.',
      'This crate was in his forecast-box, under a stack of tomorrows. Spend it on something without a roof.',
    ],
    reward: { orbs: 10, coins: 100, crate: 'treasure-rare' },
  },
];
