import type { QuestDef } from '../../../../IslesTypes';

/**
 * Four quests from the bottom of the trench: a lamplighter whose row is going dark, a bone-carver who will not let Old Grey
 * be sold, a girl writing letters to a father who is asleep in the Undertow, and the Breathwarden who has counted
 * everyone's air for eleven years and would like, finally, to stop.
 *
 * The trench teaches line weights (Fishing 30), and the letters need them: that is how you get a bottle past the hook.
 */
export const ABYSSAL_QUESTS: QuestDef[] = [
  // ── 1. The Lamps Go Out: the trench, and what lives in it ────────────
  {
    id: 'abyssal-s-lamps', area: 'abyssal', name: 'The Lamps Go Out', giver: 'abyssal-nell',
    offer: [
      'My row is going dark. Those are real anglers in those lamps, and they have stopped eating.',
      'They\'ll only take scraps out of a Fangtooth\'s mouth. I don\'t know why. I don\'t get to pick what lamps like.',
      'Snuffer Pike had the Fangtooth line cut. He says a house behind on its tithe has no right to a lit door.',
      'Dark doors are the ones the prince\'s lure finds at night. Would you fish for me? I get dizzy at the edge.',
    ],
    accept: ['Dorrit Gulpwell has the jetty by the trench. If you fall in, she says, shout on the way past.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'abyssal-dorrit',
          lines: [
            'Trench fishing\'s not like anywhere else. Your line goes down past where the light gives up.',
            'The shallows, up by my jetty, anybody can fish. The deep you have to earn. You want a weighted line for that.',
            'Fangtooth come up to the edge to sulk. Looks like a boot full of needles. Don\'t unhook it with your hand.',
          ],
        },
        hint: 'Ask Dorrit Gulpwell, at the trench on the east side, about Fangtooth',
      },
      { objective: { kind: 'trade', what: 'caught:abyssal-trench', count: 5 }, hint: 'Land 5 fish of any kind in the Abyssal Trench, to get the feel of it' },
      {
        objective: {
          kind: 'deliver', npc: 'abyssal-nell', item: 'fish-fangtooth', count: 3,
          lines: [
            'Oh, look at that horrible face. Hold it over the jar. Open wide. There, hear that click? That\'s swallowing.',
            'One by one. There. There. Mrs Dunlin\'s door, the Cobb twins\', Gilly\'s mum\'s.',
            'The glass is filthy, though. They\'re glowing at the inside of a chimney. I need oil to cut it.',
          ],
        },
        hint: 'Catch 3 Fangtooth in the Abyssal Trench and bring them to Nell on lamplighters\' row',
      },
      {
        objective: {
          kind: 'deliver', npc: 'abyssal-nell', item: 'good:oil1', count: 8,
          lines: [
            'That\'s the stuff. Rub in circles. Not that one, he bites. That one.',
            'Here he comes. Pike. He has his pole out. Stand by my lamps, would you? Just stand there.',
          ],
        },
        hint: 'Bring 8 Sweet Oil to Nell for the lamp glass. Every fish you land gives some',
      },
      {
        objective: { kind: 'duel', area: 'abyssal', foe: {
          id: 'abyssal-lamps-duel',
          court: 'abyssal',
          name: 'Dark Doors',
          foeName: 'Snuffer Pike',
          foeElement: 'water',
          difficulty: 4,
          gimmick: '',
          at: { x: 1040, y: 1560 },
          look: { body: 0x4a5a66, accent: 0x1a2430, hand: 0x2e3a44, hat: 'tophat', traits: ['cane', 'book'], size: 1.15, eye: 0xbfe8ff },
          challenge: [
            'Every lamp on this row belongs to a house in arrears. A lit door is a lie. I put lies out.',
            'Stand away from the jars, diver. Or I will snuff you first and the lamps after.',
          ],
          beaten: ['Keep them lit, then. The lure will find them dark or bright. It always has.'],
          coins: 80,
        } },
        hint: 'Stop Snuffer Pike putting out the lamps on lamplighters\' row',
      },
    ],
    complete: [
      'Pike ran off with his pole between his legs, and every lamp still lit! I could kiss you. Fish hands, though.',
      'The row\'s whipped up a collection. It\'s mostly coins and one very nice button. Take it all.',
    ],
    reward: { orbs: 4, coins: 80, also: ['good:oil1:8', 'xp:fishing:160'] },
  },

  // ── 2. Old Grey's Ribs: two thieves and a whale ──────────────────────
  {
    id: 'abyssal-s-ribs', area: 'abyssal', name: 'Old Grey\'s Ribs', giver: 'abyssal-coddle',
    skill: { id: 'fishing', at: 12 },
    offer: [
      'Old Grey has held this city up for sixty years. Every arch, every post. Her bones are our bones.',
      'And the prince wants the long ribs for his throne room. Orla\'s picking them loose for him, a bit a day.',
      'And the hagfish are going. They kept her clean, and now there\'s hardly one left. Who steals a hagfish?',
    ],
    accept: ['Orla first. Then ask Dorrit about the other thing. She knows every thief in the water. She\'s related to two.'],
    stages: [
      { objective: { kind: 'defeat', encounter: 'abyssal-whale-fall' }, hint: 'Beat Bonepicker Orla at the whale fall (Whale Fall)' },
      {
        objective: {
          kind: 'talk', npc: 'abyssal-dorrit',
          lines: [
            'The hagfish? That\'s Volta. She drops wired pots off my jetty and shocks up anything with a spine.',
            'She sells it to the Gape\'s kitchen by weight. She thinks I don\'t know. I\'ve been moving her pots a yard a night.',
            'There\'s a Snatcher fat on what she spills. Land that, and she\'ll come to you. It\'s got half her week in it.',
          ],
        },
        hint: 'Ask Dorrit Gulpwell at the trench who is stealing the hagfish',
      },
      { objective: { kind: 'trade', what: 'snatcher@water', count: 1 }, hint: 'Land a Snatcher in the trench, or any water of the Reach: let it take your catch, then reel it in' },
      {
        objective: { kind: 'duel', area: 'abyssal', foe: {
          id: 'abyssal-gulper-duel',
          court: 'abyssal',
          name: 'Live Wire',
          foeName: 'Eel-Poacher Volta',
          foeElement: 'electricity',
          difficulty: 4,
          gimmick: '',
          at: { x: 1560, y: 1000 },
          look: { body: 0x6a7a5a, accent: 0x2a3424, hand: 0xd8e858, hat: 'goggles', traits: ['tool', 'pack'], size: 1.0, eye: 0xf0ff8a },
          challenge: [
            'A Snatcher on a line! Do you know what the Gape\'s kitchen pays for what\'s in one of those? I do. I filled it.',
            'It swam right past my pots and onto your hook. Seems only fair I take it back.',
          ],
          beaten: ['All right, all right! I\'ll pull the pots. My hair\'s going to stand up for a week.'],
          coins: 80,
        } },
        hint: 'Eel-Poacher Volta wants her week back. She is on the east road',
      },
      {
        objective: {
          kind: 'deliver', npc: 'abyssal-coddle', item: 'fish-eel', count: 4,
          lines: [
            'Eels. They\'ll do till the hagfish breed back. Same trade, better manners. In you go, loves. Under the jaw.',
            'Hold on. Under the jaw. There are marks here. Chisel marks, in a row. These aren\'t Orla\'s. Orla only picks.',
            'That\'s a scrimshander\'s hand. That\'s Vey. And he\'s on the west road with his apron on.',
          ],
        },
        hint: 'Bring 4 Eels to Coddle Ribwright, to keep Old Grey\'s bones clean',
      },
      {
        objective: { kind: 'duel', area: 'abyssal', foe: {
          id: 'abyssal-ribs-duel',
          court: 'abyssal',
          name: 'Ivory for the Crown',
          foeName: 'Scrimshander Vey',
          foeElement: 'crystal',
          difficulty: 4,
          gimmick: '',
          at: { x: 860, y: 1040 },
          look: { body: 0xc8c0b0, accent: 0x3a4a6a, hand: 0xe8e0d0, hat: 'cap', traits: ['tool', 'glasses', 'apron'], size: 0.95, eye: 0xdffaff },
          challenge: [
            'Those are my chisel marks on the skull, yes. The prince\'s throne wants a whale\'s jaw for its back.',
            'Orla only picks. I carve. And you are standing between me and a very good commission.',
          ],
          beaten: ['Fine. Grey keeps her jaw. I suppose a throne can have a plain back. Most do.'],
          coins: 80,
        } },
        hint: 'Scrimshander Vey is coming for the skull. Stop him on the west road',
      },
    ],
    complete: [
      'Vey\'s chisels are in the trench? Good. Orla\'s gone home? Better. Volta\'s hair? Ha! Best.',
      'I\'ll fill the marks with silver, so the prince sees where he nearly took her. Take this, from Grey and me.',
    ],
    reward: { orbs: 5, coins: 90, potions: ['angler:b'], also: ['good:pearl:3', 'xp:fishing:260'] },
  },

  // ── 3. Letters Through the Wall: line weights ────────────────────────
  {
    id: 'abyssal-s-letters', area: 'abyssal', name: 'Letters Through the Wall', giver: 'abyssal-mira',
    skill: { id: 'fishing', at: 30 },
    offer: [
      'I push letters to my Da through the bubble wall, in bottles. He\'s asleep in the Undertow. Ballast, they say.',
      'But the current brings them back. Forty-one so far. They\'re not even opened.',
      'They float, that\'s the trouble. But Dorrit says you can make a line go down and STAY down.',
    ],
    accept: ['They\'re green bottles with red string round the neck. I always use red string. Da likes red.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'abyssal-dorrit',
          lines: [
            'So you can sink a cast. Good. Hold it, don\'t throw it. Hold it, hold it, and then let the dark have it.',
            'Every fish down there is bigger and every one of them is furious. Get used to the weight before you try bottles.',
            'And send the big ones up to Quell. He\'s the only one who carries things down. He hasn\'t had supper since March.',
          ],
        },
        hint: 'Ask Dorrit Gulpwell at the trench how to fish the deep',
      },
      { objective: { kind: 'trade', what: 'caught:abyssal-trench', count: 8 }, hint: 'Land 8 fish in the Abyssal Trench. Hold the cast to sink it: deep fish are bigger' },
      { objective: { kind: 'trade', what: 'grade:silver@water', count: 4 }, hint: 'Land 4 silver fish (or better) in the Reach. The deep of the trench is the place for it' },
      {
        objective: {
          kind: 'deliver', npc: 'abyssal-quell', item: 'fish-pike', count: 2,
          lines: [
            'Supper. For the ferryman. Nobody has ever brought the ferryman supper.',
            'Letters? For a sleeper. I carry everything else down. I may as well carry something that is not a person.',
            'How many? Forty-one. I will need a bigger pocket. And mind Tallyhook Grell. He reads what floats. All of it.',
          ],
        },
        hint: 'Bring 2 Pike to Ferryman Quell at the maelstrom stair, north',
      },
      {
        objective: { kind: 'duel', area: 'abyssal', foe: {
          id: 'abyssal-letters-duel',
          court: 'abyssal',
          name: 'Return to Sender',
          foeName: 'Tallyhook Grell',
          foeElement: 'soul',
          difficulty: 4,
          gimmick: '',
          at: { x: 1340, y: 300 },
          look: { body: 0x5a6a72, accent: 0x1e2a30, hand: 0x8aa0aa, hat: 'souwester', traits: ['rod', 'satchel', 'eyepatch'], size: 1.1, eye: 0x9fe4ff },
          challenge: [
            '"Dear Da, the lamps are on and I miss you." The prince likes to hear what the left-behind say. It is useful.',
            'Every word that goes down that stair goes through my hook first. Hand over the bottles.',
          ],
          beaten: ['Take them down, then. The sleepers cannot read. ...Can they? Nobody ever told me they could not.'],
          coins: 80,
        } },
        hint: 'Tallyhook Grell wants the bottles. Beat him by the stair',
      },
    ],
    complete: [
      'Quell took them? All of them? In his COAT? And Grell\'s hook got bent in HALF?',
      'I\'m writing another one tonight. A long one. I\'m going to tell him about you. I\'ll say you smell of eels.',
      'Here. I saved this crate for when somebody helped. And this is off Dorrit. She says it\'s a loan. She\'s crying.',
    ],
    reward: { orbs: 6, coins: 90, crate: 'item-common', also: ['rod:rod-whalebone', 'xp:fishing:520'] },
  },

  // ── 4. Open the Valves: Prince Lanternjaw ────────────────────────────
  {
    id: 'abyssal-s-valves', area: 'abyssal', name: 'Open the Valves', giver: 'abyssal-ilse',
    requires: { courtReady: 'abyssal' },
    offer: [
      'You have beaten every champion in the city. Even Varn. Even the shadow.',
      'I have counted every breath in this city for eleven years. Every household. Every valve turned down.',
      'I would like to stop counting. But forty-one wheels have not been opened since I was hired. They have seized.',
      'So: oil first. Then you go into the Gape and put his lamp out. I will be here, with my hands on the wheels.',
    ],
    accept: ['Any fish oil will do. I have been told it smells. I have not smelled anything fresh in eleven years.'],
    stages: [
      {
        objective: {
          kind: 'deliver', npc: 'abyssal-ilse', item: 'good:oil1', count: 12,
          lines: [
            'Twelve measures. One wheel, a quarter turn. Listen to it. I had forgotten that they squeak.',
            'They will all turn now. I have not turned them. If I do it before he is down, he will only send Rusk.',
            'Ask Quell how the lure works. He has walked past it twice a day, and he still has his own mind.',
          ],
        },
        hint: 'Bring 12 Sweet Oil to Ilse at the Breathworks, for the seized valves',
      },
      {
        objective: {
          kind: 'talk', npc: 'abyssal-quell',
          lines: [
            'The lure. He shows you the thing you would most like to walk towards. I have seen mine. It was a chair.',
            'You do not fight it. You look at your own feet. Feet are never what anybody most wants.',
            'And hit him hard, and early. He is very old, and nobody ever has.',
          ],
        },
        hint: 'Ask Ferryman Quell at the maelstrom stair about the lure',
      },
      { objective: { kind: 'trade', what: 'craft:damage', count: 1 }, hint: 'Make a Damage Potion at the workbench (4 Sweet Oil will do), so you can hit him early' },
      { objective: { kind: 'prince', prince: 'lanternjaw' }, hint: 'Defeat Prince Lanternjaw in the Gape' },
      {
        objective: { kind: 'duel', area: 'abyssal', foe: {
          id: 'abyssal-lanternjaw-duel',
          court: 'abyssal',
          name: 'Arrears',
          foeName: 'Bellows-Master Rusk',
          foeElement: 'air',
          difficulty: 4,
          hpMult: 1.1,
          gimmick: '',
          at: { x: 1020, y: 800 },
          look: { body: 0x7a6656, accent: 0x3a2a1e, hand: 0x5a4a3e, hat: 'helmet', traits: ['tool', 'beard', 'apron'], size: 1.3, eye: 0xffc27a },
          challenge: [
            'Prince or no prince, the bellows don\'t pump for free. Forty-one houses in arrears. I have the list.',
            'Somebody has to turn the valves down. It has always been me. Step away from my Breathworks.',
          ],
          beaten: ['...It\'s just air, isn\'t it. I don\'t know why I ever thought it was mine to sell.'],
          coins: 80,
        } },
        hint: 'Bellows-Master Rusk is turning the valves down. Stop him at the Breathworks',
      },
    ],
    complete: [
      'The lure is out and Rusk is sitting on the step with his head in his hands. Watch this.',
      'There. And there. And, listen. The whole city just breathed in. All at once. Like a sigh.',
      'There is one way left out of here, and it goes down. Quell is at the stair. I do not envy you it.',
    ],
    reward: { orbs: 9, coins: 140, also: ['keep:groundbait:8', 'stone:yield:1', 'marks:15'] },
  },
];
