import type { EncounterDef, QuestDef } from '../../../../IslesTypes';
import { GRINDING_WHEEL } from './area';

/**
 * The Geode Court's four side quests, and what they teach of the Chiming Caves: strike a crystal and its own colour answers, and what comes
 * out uncut can be cut at a bench.
 *
 * The light the Cutting-House tithes away, the scratch every stone was graded through, the song the crystal kept, and the boy Facet was
 * before you face the man. Each is somebody refusing to be graded.
 */

const VELL: EncounterDef = {
  id: 'geode-q-scratched-loupe-duel',
  court: 'geode',
  name: 'Graded as Found',
  foeName: 'Grading-Sergeant Corundum Vell',
  foeElement: 'justice',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 560, y: 790 },
  look: { body: 0xc8bcb0, accent: 0xc8a050, hat: 'helmet', traits: ['book', 'glasses'], size: 1.2, eye: 0xf0d8a0 },
  challenge: [
    'The great loupe is the Prince\'s glass. To say it is scratched is to say His Highness is wrong.',
    'Every stone graded through it is graded. Graded is graded. There is no un-grading.',
    'Put that amber down, and step away from the table.',
  ],
  beaten: ['…Three pieces, and not a line in any. I shall have to report a scratch. Up. To him.'],
  coins: 90,
};
const HALITE: EncounterDef = {
  id: 'geode-q-lamplight-duel',
  court: 'geode',
  name: 'All Light Is Tithed',
  foeName: 'Light-Warden Halite Rime',
  foeElement: 'ice',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: 'geode-refraction',
  at: { x: 1500, y: 1110 },
  look: { body: 0xd8e4ec, accent: 0x9aaabb, hat: 'veil', traits: ['lantern', 'book'], size: 1.05, eye: 0xc8f0ff },
  challenge: [
    'Oil, tallow, crystal. Anything that gives light in the Geode Court gives it first to the Cutting-House.',
    'A stone in a jar is a lamp. A lamp is tithed. These are three unpaid lamps.',
    'Come stand in the light, then. All of it. Let us see how you like it.',
  ],
  beaten: ['…Stones in jars are not on the schedule. Strictly. I will have to write a schedule. Keep them dim.'],
  coins: 90,
};
const NACRE: EncounterDef = {
  id: 'geode-q-buried-song-duel',
  court: 'geode',
  name: 'A Song Heard',
  foeName: 'Hush-Cutter Nacre Sable',
  foeElement: 'shadow',
  difficulty: 5,
  hpMult: 0.9,
  gimmick: 'geode-resonance',
  at: { x: 2120, y: 1250 },
  look: { body: 0xb8b0c0, accent: 0x2e1650, hat: 'hood', traits: ['tool', 'mask'], size: 1.05, eye: 0xd8c8ff },
  challenge: [
    'That rod is singing. I can hear the words from here. Words are buried, stranger. By decree.',
    'I grind the singing ones. A little dust, and the garden is quiet again. That is all I do.',
    'Step aside from it. Or I grind you both.',
  ],
  beaten: ['…Let it sing, then. I never heard the end of one before. It ends well. I didn\'t know.'],
  coins: 90,
};

export const GEODE_QUESTS: QuestDef[] = [
  // ── 1. The Chiming Caves for the first time ──────────────────────────
  {
    id: 'geode-s-lamplight',
    area: 'geode',
    name: 'Lamplight',
    giver: 'geode-corwen',
    offer: [
      'The Cutting-House takes the lamp oil, for the chandeliers. After the crack goes dark, so does the Row.',
      'Little ones can\'t sleep in the dark in here.',
      'The walls creak, and the points look like teeth. They are teeth, near enough.',
      'But geode glows. Only if it\'s cracked by its neighbour, mind.',
      'Hit it with a pick and it sulks. Ring it, and it lights up for days.',
      'The Chiming Caves are full of it. Ask Ilse at the lamp-house how many she wants. She knows who\'s awake.',
    ],
    accept: ['Ilse is at the lamp-house, past the square. She\'ll have a list. She\'s always had a list.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'geode-ilse',
          lines: [
            'Three. The Mullions\' boy, he counts the creaks. The little Seam.',
            'And the twins at the end, who share, but not peacefully.',
            'In the caves, look at the colours first.',
            'Strike a violet and every violet near it cracks halfway. Then they want one tap each.',
            'That\'s the trick of it. You don\'t break the crystals. You start an argument, and wait.',
          ],
        },
        hint: 'Ask Ilse at the lamp-house how many lights she needs',
      },
      { objective: { kind: 'trade', what: 'mined:geode', count: 10 }, hint: 'Dig 10 Geode in the Chiming Caves. Break a crystal, and every one of its colour near it cracks' },
      { objective: { kind: 'trade', what: 'guard:geode:3', count: 1 }, hint: 'The brightest grow on a hedgehog. Beat Facet on the 3rd floor of the caves' },
      {
        objective: {
          kind: 'deliver', npc: 'geode-ilse', item: 'good:geode', count: 3,
          lines: [
            'Oh, look at them. One in the jar, one in the other jar, one in the thing I\'m calling a jar.',
            'You met him, then? The miners named him after His Highness.',
            'It\'s the spines. It\'s also the attitude. Nobody has told His Highness.',
            'Don\'t turn round. The Light-Warden is at the gate. Light is tithed, she\'ll say. All light.',
          ],
        },
        hint: 'Bring 3 Geode to Ilse at the lamp-house',
      },
      { objective: { kind: 'duel', area: 'geode', foe: HALITE }, hint: 'See off Light-Warden Halite Rime at the lamp-house' },
    ],
    complete: [
      'Three windows on the Row are violet tonight.',
      'Three children asleep before the fourth bell. Four, if you count the Warden\'s own.',
      'She came back for one. She didn\'t say who it was for.',
      'She said, "For inspection," and she put it under her coat.',
    ],
    reward: { orbs: 8, coins: 70, potions: ['damage:b'], also: ['good:geode:2', 'good:amber:4', 'xp:mining:300'] },
  },

  // ── 2. Amber, the workbench, and an honest glass ─────────────────────
  {
    id: 'geode-s-loupe',
    area: 'geode',
    name: 'A Scratched Loupe',
    giver: 'geode-agate',
    offer: [
      'Eleven stones this season, all graded flawed.',
      'Clean as water at the crack in the roof. But through the great loupe, a line.',
      'The same line, in the same place, in every stone. I think the flaw is in the glass.',
      'I said that to my husband and he shut the window. So I\'m saying it to you.',
      'Will you look through Beryl\'s loupe? Only look. And then tell me I\'m not mad, or tell me I am, but quickly.',
    ],
    accept: ['Beryl\'s at the Loupe Table, by the road in. She\'s honest. That\'s why it\'ll hurt.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'geode-beryl',
          lines: [
            'You want to look through the great loupe? Stand on the step. Hold this stone up. There. You see the line.',
            'Now move the stone. Move it again. The line stays where it is.',
            'It does not move with the stone. Oh. Oh, heavens.',
            'I can\'t call it on my word. I\'d want another glass beside it.',
            'Amber, cut true. It\'s the only clear thing down there nobody grades.',
            'And I\'d want it cut by somebody who has never cut a stone for this table. Have you got steady hands?',
          ],
        },
        hint: 'Look through the great loupe with Beryl Sounding at the Loupe Table',
      },
      { objective: { kind: 'trade', what: 'mined:amber', count: 8 }, hint: 'Dig 8 Amber in the Chiming Caves' },
      { objective: { kind: 'trade', what: 'craft:sockets', count: 1 }, hint: 'Cut a Socket Stone at a workbench: 3 Amber and one thing more (Crafting 15)' },
      {
        objective: {
          kind: 'talk', npc: 'geode-tamsin',
          lines: [
            'Clean light, at the Loupe Table? At noon?',
            'I can put the sun on a button from up here. What I can\'t do is get it past Prism.',
            'He swings his beams across the crack every noon. His light, he says. Knock him off it for one minute.',
            'And I get the first flash. It isn\'t for you.',
            'My brother\'s at the Forge, two years now, and no letters. I just want to ask if he\'s there.',
          ],
        },
        hint: 'Ask Tamsin Heliograph, under the crack, for a minute of clean sunlight',
      },
      { objective: { kind: 'defeat', encounter: 'geode-refraction' }, hint: 'Get Lapidary Prism (Refraction) off the noon light, in Prism Square' },
      {
        objective: {
          kind: 'deliver', npc: 'geode-beryl', item: 'good:amber', count: 3,
          lines: [
            'Hold them there. Now the light. Good girl, Tamsin. No line. No line. No line. And through mine, there it is.',
            'Nineteen years. I have sent a hillside to that Wheel, for a scratch the width of a hair.',
            'Somebody cleaned this with a brick.',
            'Stand still. That\'s the Sergeant behind you. I want him to look through it too. I want everyone to.',
          ],
        },
        hint: 'Set 3 Amber beside the great loupe, for Beryl to compare',
      },
      { objective: { kind: 'duel', area: 'geode', foe: VELL }, hint: 'Face Grading-Sergeant Corundum Vell at the Loupe Table' },
    ],
    complete: [
      'She graded them again. Eleven flawless. ELEVEN.',
      'My husband has opened the window and is telling the whole street he said so.',
      'And did you see the crack, at noon? Three short and a long.',
      'That\'s "alive". Tamsin cried so hard she fell off the ledge.',
      'We make weight. My boy stays. Take this. It\'s the Tithe we don\'t have to pay.',
    ],
    reward: { orbs: 10, coins: 90, potions: ['clock:b'], also: ['stone:luck:1', 'stone:fast:1', 'good:geode:3', 'marks:10'] },
  },

  // ── 3. The deep caves, and a crystal that was listening ──────────────
  {
    id: 'geode-s-song',
    area: 'geode',
    name: 'The Buried Song',
    giver: 'geode-wren',
    skill: { id: 'mining', at: 52 },
    offer: [
      'Grandad sang his song into a chime rod before they buried the songs. Crystal keeps things.',
      'And then the lady from the Cutting-House ground the top off it. So now it goes "ting", and that\'s ALL it goes.',
      'I never heard it. He went down to the Sepulchre first. I don\'t even know how it starts.',
      'Brother Ostrum said "unless". And then he looked at me and stopped. Will you go and ask him unless WHAT?',
    ],
    accept: ['He\'s by the big chimes, being quiet. He jumps at loud notes. I\'m usually the loud notes.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'geode-ostrum',
          lines: [
            'Unless the other half heard. That is what I did not say. I did not want to send a child down there.',
            'Every rod is half a stone.',
            'We split the great geodes, and we left the other halves in the deep, where they grew.',
            'Strike one crystal and its own colour answers. You have done it with a pick.',
            'He sang to the one up here. Something down there was listening.',
            'Violet, going to blue. Below the ninth floor. There is a hedgehog. I am sorry about the hedgehog.',
          ],
        },
        hint: 'Ask Brother Ostrum in the Chime Garden what he meant by "unless"',
      },
      { objective: { kind: 'trade', what: 'guard:geode:9', count: 1 }, hint: 'Beat Facet on the 9th floor of the Chiming Caves. Beat him on the 6th first, and the deep floors open' },
      { objective: { kind: 'trade', what: 'mined:geode', count: 16 }, hint: 'Dig 16 Geode, and listen to each. Deep floors grow big ones, worth several' },
      { objective: { kind: 'trade', what: 'craft:sockets', count: 1 }, hint: 'Cut a Socket Stone at a workbench, to find the grain. At Crafting 50, 3 Geode make a fine one' },
      {
        objective: {
          kind: 'deliver', npc: 'geode-ostrum', item: 'good:geode', count: 3,
          lines: [
            'Set them round the rod. So. Now I strike it, low, near the fork, and we hold our breath.',
            'There he is. Forty years since I heard that voice. He is flat.',
            'He was always flat. Oh, how lovely. Listen to how flat he is.',
            'Wren, come here. No, loudly is fine. And you, go and stand by the path, please.',
            'The Hush-Cutter will have heard that in her teeth.',
          ],
        },
        hint: 'Bring 3 Geode to Brother Ostrum, to set round the ground-down rod',
      },
      { objective: { kind: 'duel', area: 'geode', foe: NACRE }, hint: 'Stop Hush-Cutter Nacre Sable from grinding the rod again' },
    ],
    complete: [
      'It sang the whole song! Twice! I sang it back the second time.',
      'It\'s about a goat. I thought it\'d be about freedom.',
      'Ostrum says it IS about freedom. The goat gets out.',
      'I\'ve been singing it to everybody. The Hush-Cutter knows the chorus.',
      'This was in the middle of the last one when it opened. Grandad would want you to have it. It\'s still going.',
    ],
    reward: { orbs: 11, coins: 90, crate: 'item-rare', also: ['good:veinheart:1', 'stone:xp:2', 'good:onyx:2', 'marks:16'] },
  },

  // ── 4. The Prince who won't turn round ───────────────────────────────
  {
    id: 'geode-s-back',
    area: 'geode',
    name: 'The Back of the Stone',
    giver: 'geode-sard',
    requires: { courtReady: 'geode' },
    offer: [
      'All five of his craftsmen. His Highness has polished his crown stone twice in the hour.',
      'Before you go in, ask Assayer Beryl what she found when he was nine. She graded him, you see.',
      'Then stand at the Grinding Wheel. Everyone in this court has stood there once, waiting to hear.',
    ],
    accept: ['Beryl, then the Wheel. Do not walk behind him, when it comes to it. He will not let you anyway.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'geode-beryl',
          lines: [
            'The Regent brought him to this table at nine. "Grade him," he said. "Let us see what I have made."',
            'I found it under the loupe. A hairline, down the back. The kind that never heals. I had to say it.',
            'The Regent said: "Flawed stones go to the Wheel." He was joking. I think he was joking.',
            'The boy has never let anyone stand behind him since. Not his steward. Not his mother. Nobody.',
          ],
        },
        hint: 'Ask Assayer Beryl what she found when she graded the Prince',
      },
      {
        objective: { kind: 'visit', area: 'geode', at: GRINDING_WHEEL, r: 80, label: 'The Grinding Wheel' },
        hint: 'Stand at the Grinding Wheel below the Cutting-House',
      },
      {
        objective: {
          kind: 'deliver', npc: 'geode-grist', item: 'good:geode', count: 4,
          lines: [
            'A mirror? For HIM? He has nine. Oh. To see behind. Give me those, and hold the door shut.',
            'Split flat, polished, set in brass. Geode makes a kind sort of mirror.',
            'It gives you everything, but it gives it in violet.',
            'I\'ve put a handle on it. He\'ll have to hold it himself. I think that\'s rather the point.',
          ],
        },
        hint: 'Bring Opaline Grist 4 Geode, to make a mirror that shows your own back',
      },
      {
        objective: {
          kind: 'talk', npc: 'geode-ostrum',
          lines: [
            'The Prince? His mother sang, you know. In this garden. She put one in a rod and asked us never to say which.',
            'She said, "He will ask for it when he can stand to have somebody behind him."',
            'So we have waited. It is that one, with the chip.',
            'If he asks you, tell him it is there. If he does not ask, hit him, and then tell him.',
          ],
        },
        hint: 'Ask Brother Ostrum whether any of the rods is the Prince\'s',
      },
      { objective: { kind: 'prince', prince: 'facet' }, hint: 'Face Prince Facet at the Cutting-House' },
    ],
    complete: [
      'He held the mirror up over his shoulder. He looked a long time. Then he said: "It is only a crack."',
      'He has gone down to the garden. By himself. With the door open.',
      'I could see his whole back, all the way down the steps.',
      'Nineteen years I have served him. Take the steward\'s purse. I find I don\'t want to be anywhere else.',
    ],
    reward: { orbs: 9, coins: 150, also: ['stone:yield:2', 'good:geode:4', 'marks:12'] },
  },
];
