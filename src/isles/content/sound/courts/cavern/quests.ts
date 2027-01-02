import type { EncounterDef, QuestDef } from '../../../../IslesTypes';
import { BRIDGES, DEAD_SPOT, GALLERY } from './spots';

/**
 * The Cavern Court's four side quests, and what they teach of the Long Echo: it is dark from the first floor, and every rock that breaks
 * rings out and shows what the walls are hiding.
 *
 * Between them they show what the Repeat costs: a widow listening for the last bars her husband sang (Maud), a ropewright whose bridges
 * keep being cut (Hamish), a girl who has never heard her own voice (Wren), and the man the Prince was before he stopped saying
 * anything new (Coda). Each one is somebody wanting a thing to be heard once, as it was meant.
 */

const DIAPASON: EncounterDef = {
  id: 'cavern-q-fading-voice-duel',
  court: 'cavern',
  name: 'Re-Singing',
  foeName: 'Tuner Diapason',
  foeElement: 'sound',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: 'cavern-whispering-gallery',
  at: { x: GALLERY.x + 90, y: GALLERY.y + 30 },
  look: { body: 0xd0c8c0, accent: 0xb8843e, hat: 'bandmaster', traits: ['tool', 'satchel'], size: 1.1, eye: 0xeac070 },
  challenge: [
    'This wall was re-sung on Tuesday. I did it myself. And now somebody has leaned a great gold dish against it.',
    'A voice that sang out of turn does not get to go on singing in the rock. That is what muting is FOR.',
    'Stand on a plate if you like. The gallery carries my blows as well as yours.',
  ],
  beaten: ['…Keep it, then. I will write that the gallery was re-sung. Nobody comes down here to check.'],
  coins: 115,
};
const SHALE: EncounterDef = {
  id: 'cavern-q-handropes-duel',
  court: 'cavern',
  name: 'Clean Through',
  foeName: 'Quarryman Shale',
  foeElement: 'earth',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'cavern-stalactite-chimes',
  at: { x: BRIDGES[1].x1 + 60, y: BRIDGES[1].y + 30 },
  look: { body: 0xa89a8a, accent: 0x5a5a62, hat: 'miner', traits: ['tool', 'beard'], size: 1.3, eye: 0xd8c8a8 },
  challenge: [
    'His Highness says a bridge to the gallery is a road for gossip. I cut roads for gossip.',
    'Clean through, both ropes, with this chisel. And now it won\'t. Look at that. Three chisels, I\'ve had off it.',
    'So I thought, I\'ll start with whoever dug it up. Mind the roof.',
  ],
  beaten: ['…Chain it, then. I\'ll tell him the chisel broke. It nearly did, on your head.'],
  coins: 115,
};
const FELTING: EncounterDef = {
  id: 'cavern-q-a-rest-duel',
  court: 'cavern',
  name: 'Noise Is Fined',
  foeName: 'Hush-Warden Felting',
  foeElement: 'silence',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: '',
  at: { x: DEAD_SPOT.x + 80, y: DEAD_SPOT.y - 20 },
  look: { body: 0xd8d8e0, accent: 0x8a8a9a, hat: 'earmuffs', traits: ['lantern', 'scarf'], size: 1.15, eye: 0xd8e0ff },
  challenge: [
    '(barely a breath) This is a quiet place, visitor. It is meant to stay quiet. No one is to sing here.',
    'A place where a voice comes back as itself is a dangerous place. People get ideas about themselves.',
    'I will fine you the only way the Hush fines. Hold still.',
  ],
  beaten: ['(a breath) …Let the child come, then. I will sit at the far end. I have very bad hearing today.'],
  coins: 115,
};

export const CAVERN_QUESTS: QuestDef[] = [
  // ── 1. The first time down the Long Echo ─────────────────────────────
  {
    id: 'cavern-s-fading-voice', area: 'cavern', name: 'The Fading Voice', giver: 'cavern-maud',
    offer: [
      '(whispering) Tam\'s few bars are still in the gallery. But they\'re fainter every week. Much fainter.',
      'The Tuners come and sing the Score at the wall. All day, close up, like painting over a window.',
      'They\'re very thorough. They bring sandwiches.',
      'Agnes Lowe says there\'s metal under us that holds a note the way a cup holds water. She\'s not one to exaggerate.',
    ],
    accept: ['She\'s by the way down, past the choir stalls. She used to fish. She still sits like it.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'cavern-agnes', lines: [
            'Sunsteel. Aye. Say a thing to it and it says it back an hour on, and it never adds anything. Wish I\'d married it.',
            'It\'s dark from the first step. Take a lamp. But it\'s not your eyes you want in there.',
            'Break a rock and wait. It rings out, and whatever the walls are hiding rings back. Dig where it answers.',
            'Most folk hit a rock and go straight on to the next. That\'s how you get a bag of rocks.',
          ],
        },
        hint: 'Ask Agnes Lowe at the Long Echo about a metal that holds a note',
      },
      { objective: { kind: 'trade', what: 'mined:sunsteel@sound', count: 16 }, hint: 'Dig 16 Sunsteel in the Long Echo. Break a rock and watch the walls: what rings back was hidden' },
      { objective: { kind: 'trade', what: 'guard:cavern:3', count: 1 }, hint: 'Beat Hollow, the bat on the 3rd floor of the Long Echo. It has been sleeping on the biggest sheet' },
      {
        objective: {
          kind: 'deliver', npc: 'cavern-mabyn', item: 'good:sunsteel', count: 8, lines: [
            '(tap, tap, tap) A listening dish. Mind your fingers on the rim. It\'ll be saying that all evening now.',
            'Lean it on the wall by the far plate. It fills up with whatever\'s in the stone, and it keeps the quiet bits.',
            'The Tuner\'s in there, mind. He\'s on his second sandwich.',
          ],
        },
        hint: 'Bring Mabyn Ringwell 8 Sunsteel, to beat into a listening dish',
      },
      { objective: { kind: 'duel', area: 'cavern', foe: DIAPASON }, hint: 'Face Tuner Diapason in the Whispering Gallery' },
    ],
    complete: [
      '(whispering) Put your ear to it. There. He breathes in before the note. I\'d forgotten he did that.',
      'And then right at the bottom, when it\'s nearly stopped: "Was that all right, Maudie?" I never answered him.',
      'I\'ve answered him now. Take this. He was keeping it for the day he\'d sing in the market.',
    ],
    reward: { orbs: 11, coins: 80, also: ['keep:keg:4', 'good:prism:1', 'xp:mining:500'] },
  },

  // ── 2. Chain, and a chord ────────────────────────────────────────────
  {
    id: 'cavern-s-handropes', area: 'cavern', name: 'Handropes', giver: 'cavern-hamish',
    offer: [
      'Somebody cut the Lower Bridge\'s handropes. Again. That\'s four times I\'ve roped it and four times it\'s been cut.',
      'Folk won\'t cross without them. The chasm has no bottom. I\'ve dropped things down it to check. Good things.',
      'So nobody goes over to the gallery now but the keepers. Very convenient, if you\'re the Prince.',
      'I\'m a ropewright. My father was a ropewright. It hurts me to say this. It wants to be chain.',
    ],
    accept: ['Sunsteel for the links. And something black for the pins, that a chisel slides off. Don\'t tell my father.'],
    stages: [
      { objective: { kind: 'trade', what: 'mined:sunsteel@sound', count: 20 }, hint: 'Dig 20 Sunsteel in the Long Echo, for the links' },
      { objective: { kind: 'trade', what: 'mined:onyx@sound', count: 4 }, hint: 'Dig 4 Onyx in the Long Echo, for the pins. It is mostly in the walls: listen for it' },
      {
        objective: {
          kind: 'deliver', npc: 'cavern-hamish', item: 'good:sunsteel', count: 12, lines: [
            'Look at that. Forty fathom, both sides, and it hums when you lean on it. Forgive me, Dad.',
            '(lower) And there\'s Shale, the Prince\'s quarryman, on the far side, with his chisel out. He\'s going to be upset.',
          ],
        },
        hint: 'Bring Hamish Knott 12 Sunsteel by the upper bridge',
      },
      { objective: { kind: 'duel', area: 'cavern', foe: SHALE }, hint: 'See off Quarryman Shale at the Lower Bridge' },
      {
        objective: {
          kind: 'talk', npc: 'cavern-cantle', lines: [
            '(very low) Did you hear it? They crossed for Vespers holding the chain, and it hummed. And they hummed back at it.',
            'Twelve children, two notes each. That is a chord. It is against the law and it went right through my shoes.',
            '(lower still) The bats heard it too. They hunt voices for the Prince. If Chirrup sends them up, we are finished.',
          ],
        },
        hint: 'Brother Cantle at the choir stalls heard the bridge. Ask him about it',
      },
      { objective: { kind: 'defeat', encounter: 'cavern-sonar' }, hint: 'Beat Batkeeper Chirrup (Sonar) in the Bat Hollow before the bats report' },
    ],
    complete: [
      'The bats are sulking, the choir\'s across, and every time the wind gets up my bridge plays an A.',
      'I leaned on it last night for an hour. I thought I\'d mind. Rope never said a word to me in thirty years.',
      'Here, my bridge-toll. I\'ve never charged a toll. I\'ve been saving it for the day I\'d want to.',
    ],
    reward: { orbs: 15, coins: 95, also: ['good:onyx:3', 'good:sunsteel:6', 'keep:keg:4', 'marks:8'] },
  },

  // ── 3. Below where the Score was sung ────────────────────────────────
  {
    id: 'cavern-s-a-rest', area: 'cavern', name: 'A Rest', giver: 'cavern-wren', skill: { id: 'mining', at: 90 },
    offer: [
      'Every place in the cave sends back the Score. Every place. I\'ve tried all the ones I\'m allowed.',
      'I want to hear ME. Just once. I might be good. I might be terrible. Nobody will TELL me.',
      'Glimmer goes all over the roof with her lamp. She\'d know if there was anywhere the echo doesn\'t reach.',
      'Will you ask her? She thinks I\'m too loud. You\'re not loud. You\'re hardly anything.',
    ],
    accept: ['Glimmer\'s down past the pool road, feeding the worms. Thank you! Shh. Thank you.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'cavern-glimmer', lines: [
            'A dead spot? …There is one. Under the chasm\'s foot. But the Score\'s got into it now, like damp.',
            'What you\'d want is something to soak it up. There\'s rock down the Long Echo that nobody ever sang at.',
            'Past the ninth floor. They only had so many verses. It\'s black, and it\'s only there when there\'s a lamp on it.',
            'And it\'s never heard anything in its life. You\'d have to be very quiet near it. Or it would be cruel, wouldn\'t it?',
          ],
        },
        hint: 'Ask Glimmer Sedge, down past the pool road, where the echo can\'t reach',
      },
      { objective: { kind: 'trade', what: 'guard:cavern:9', count: 1 }, hint: 'Get past Hollow on the 9th floor of the Long Echo' },
      { objective: { kind: 'trade', what: 'mined:shadowore@sound', count: 8 }, hint: 'Dig 8 Shadow Ore in the Long Echo. Only lamplight makes it solid, and a Star Lantern doubles it' },
      { objective: { kind: 'trade', what: 'room@sound', count: 1 }, hint: 'Find a buried room: ring the rock near a wall, and a hidden door rings back' },
      {
        objective: {
          kind: 'deliver', npc: 'cavern-glimmer', item: 'good:shadowore', count: 6, lines: [
            'All round the edge, like so. There. Say something. …No, go on, say something. Hear that? Nor do I.',
            'The worms have come down to look. They\'ve never done that. I think it\'s the first night\'s sleep they\'ve had.',
            'There\'s the Hush-warden on the spot already. Sat in the middle of it with his feet up. He would be.',
          ],
        },
        hint: 'Bring Glimmer Sedge 6 Shadow Ore, to line the dead spot',
      },
      { objective: { kind: 'duel', area: 'cavern', foe: FELTING }, hint: 'Move Hush-Warden Felting off the dead spot, under the foot of the chasm' },
    ],
    complete: [
      'I went. I sang. Nothing came back, and then I heard it. Me. Just me, small, in the air. Like a bird.',
      'I sound AWFUL. I sound like a gate. I love it.',
      'The warden was there. He said, "Again, please." It was for the report. It took him four goes to spell "gate".',
    ],
    reward: { orbs: 16, coins: 105, crate: 'treasure-epic', also: ['good:shadowore:4', 'good:prism:3', 'stone:luck:2', 'xp:mining:1700'] },
  },

  // ── 4. The Prince ────────────────────────────────────────────────────
  {
    id: 'cavern-s-once', area: 'cavern', name: 'Once', giver: 'cavern-coda', requires: { courtReady: 'cavern' },
    offer: [
      'All five keepers. His Highness listened to every fight through the Shell. He has asked for silence.',
      'He says only what has been said before. It is restful. It is restful. But he was seven once, and he said something.',
      'The Maestro heard it come back off the Wall. I do not know what it was. Nobody will say it. Nobody will say it.',
      'Ansel Bourne was there. At the grotto doors. He is muted, which is why he is still at the grotto doors.',
    ],
    accept: ['Ansel, then. Then the Shell. I will hold the door. Hold the door.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'cavern-ansel', lines: [
            '(He signs, slowly: a small boy. Then a hand to the mouth, words coming out, once, and then he stops.)',
            '(He signs: the boy said a thing at the Wall. His own. After that he only ever said what had been said. Safer.)',
            '(He signs: but a wall does not forget. What comes back gets smaller, and goes DOWN. He points at his boots.)',
            '(He holds up six fingers, then mimes hitting a rock, and cups his ear.)',
          ],
        },
        hint: 'Ask Ansel Bourne, at the grotto doors, about the Prince as a boy',
      },
      { objective: { kind: 'trade', what: 'guard:cavern:6', count: 1 }, hint: 'Get past Hollow on the 6th floor of the Long Echo, where the oldest echoes are' },
      { objective: { kind: 'trade', what: 'mined:onyx@sound', count: 2 }, hint: 'Ring the rock for the oldest echo: dig 2 Onyx in the Long Echo' },
      {
        objective: {
          kind: 'deliver', npc: 'cavern-ansel', item: 'good:onyx', count: 1, lines: [
            '(He knocks on it with one knuckle and holds it between your ear and his. It takes a while to get up the stairs.)',
            '(A very small voice, seven years old, quite cross:) "Is anybody else tired of this?"',
            '(Ansel laughs until he has to sit down. He signs: YES. He signs: everybody. He signs: nobody TOLD him.)',
          ],
        },
        hint: 'Bring Ansel Bourne 1 Onyx from the Long Echo, and listen to it with him',
      },
      { objective: { kind: 'prince', prince: 'reprise' }, hint: 'Face Prince Reprise at the Sounding Shell' },
    ],
    complete: [
      'I said it to him. The thing in the stone. He looked at me for a long time and said: "And were they?"',
      'That is new. I said yes, Highness, for about thirty years. He said, "You might have mentioned it."',
      'The steward\'s purse, and a crate from behind the Shell. It is to be a room again. Just a room, with an echo.',
    ],
    reward: { orbs: 15, coins: 110, crate: 'treasure-rare', also: ['stone:xp:2', 'good:prism:2', 'marks:12', 'xp:mining:900'] },
  },
];
