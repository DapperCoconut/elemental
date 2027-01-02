import type { QuestDef } from '../../../../IslesTypes';
import { FERRO, RIME, SHACKLE, VERGE } from './foes';

/** Orbit is a miners' court: a piece of moon that came down, chained to the islet so that it can be dug before it leaves. */
export const ORBIT_QUESTS: QuestDef[] = [
  {
    id: 'orbit-s-links', area: 'orbit', name: 'Three Links Short', giver: 'orbit-agnes',
    offer: [
      'The Orbels\' chain has lost three links this winter. Three missed payments, and the house swings in.',
      'One more, and their islet passes so near the moon that little Pim cannot breathe without the meter ticking.',
      'The Bailiff has the links he cut. He is welcome to them. I am a chainwife. I can make a link.',
    ],
    accept: ['Ask Pim which three they were. The child has counted that chain more often than I have.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'orbit-pim',
          lines: [
            'Number nine, number ten and number thirty-one! Nine was my favourite. It had a face in it.',
            'You need boneiron. It is the white stuff in the Loose Moon. You can hear it. It goes dink and not donk.',
          ],
        },
        hint: 'Ask Pim Orbel about the chain, on the south side of the Ring-Street',
      },
      { objective: { kind: 'trade', what: 'mined:boneiron', count: 8 }, hint: 'Dig 8 Boneiron. The Loose Moon has it, on the west side of the Ring-Street' },
      {
        objective: {
          kind: 'talk', npc: 'orbit-agnes',
          lines: [
            'Dink. Good. That is the right stuff. But my fire will not touch it. Boneiron sneers at coal.',
            'Clinker burns hotter. Bring me a little of that, and keep out of the way of anything down there with a mouth.',
          ],
        },
        hint: 'Bring the boneiron to Agnes Link on Tether Quay',
      },
      { objective: { kind: 'trade', what: 'mined:clinker', count: 4 }, hint: 'Dig 4 Clinker for the forge' },
      {
        objective: {
          kind: 'talk', npc: 'orbit-agnes',
          lines: [
            'Nine, ten, thirty-one. I have put a face in nine. They are still hot, so hold them by the middle.',
            'Take them to the Orbels\' bollard, south-west of the Ring-Street. And if it jingles at you, hit it.',
          ],
        },
        hint: 'Bring the clinker to Agnes Link',
      },
      { objective: { kind: 'duel', area: 'orbit', foe: SHACKLE }, hint: 'Stop Chain-Bailiff Shackle at the Orbels\' bollard, south-west of the Ring-Street' },
    ],
    complete: [
      'Three links, back on the Orbels\' chain, and riveted hot. Listen. The whole islet is creaking outward.',
      'Pim says the moon looks like a marble now. Good. That is how small a moon ought to look from a house.',
    ],
    reward: { orbs: 6, coins: 60, also: ['good:boneiron:4', 'keep:keg:2'] },
  },
  {
    id: 'orbit-s-clocks', area: 'orbit', name: 'Ten Minutes Fast', giver: 'orbit-wick',
    offer: [
      'Every clock in the court runs ten minutes fast a day, and the Breath Tax falls due on clock-time.',
      'So everyone is always a little late, and late means a link. It is the bearings. Somebody files the bearings.',
      'You cannot file amber. Well, you can. But it screams. I have tried to tell Master Tycho about the screaming.',
    ],
    accept: ['Three good pieces, and I can cut four bearings. The fourth will be small. It can go in the small clock.'],
    stages: [
      { objective: { kind: 'trade', what: 'mined:amber', count: 3 }, hint: 'Dig 3 Amber. The Loose Moon has some' },
      {
        objective: {
          kind: 'talk', npc: 'orbit-wick',
          lines: [
            'In, in, in and in. Now they all strike together. Oh. OH. So that is what it is meant to sound like.',
            'And that, by the north houses, is a man with a file who has just heard it as well.',
          ],
        },
        hint: 'Bring the amber to Wick Escapement',
      },
      { objective: { kind: 'duel', area: 'orbit', foe: VERGE }, hint: 'Catch Timekeeper Verge by the houses north of the Great Orrery' },
      {
        objective: {
          kind: 'talk', npc: 'orbit-ottoline',
          lines: [
            'True clocks? Then for the first time in nine years I can check my tables. Hold the other end of this chart.',
            'Oh, that is not astronomy. Selene swings the little moon past whoever owes the most. To the minute.',
            'She has a counterweight. It is in the Loose Moon, on the third floor. It has wings. It is called Perigee.',
          ],
        },
        hint: 'Take the true time to Ottoline at the Brass Almanac',
      },
      { objective: { kind: 'trade', what: 'guard:orbit:3', count: 1 }, hint: 'Beat Perigee, the guardian on floor 3 of the Loose Moon' },
      { objective: { kind: 'defeat', encounter: 'orbit-tidal-lock' }, hint: 'Beat Moonkeeper Selene (Tidal Lock) at the moon\'s foot' },
    ],
    complete: [
      'The clocks are right, and the little moon goes where a moon goes. I keep checking. It keeps being there.',
      'Master Tycho says I may wind the Great Orrery on my own now. Not the Ledger Arm. Never the Ledger Arm.',
    ],
    reward: { orbs: 7, coins: 80, also: ['good:amber:3', 'keep:keg:3'] },
  },
  {
    id: 'orbit-s-low', area: 'orbit', name: 'The Low Orbit', giver: 'orbit-hollis', skill: { id: 'mining', at: 32 },
    offer: [
      'My Tobin is hung asleep on the moon\'s flank with the other becalmed, turning on a chain like a satellite.',
      'They went up by crane, and then they took the crane away. That was four winters ago.',
      'But that lump of moon on the chains has wanted to go home since the day it fell. Ask Hobb. He digs it.',
    ],
    accept: ['I only need to get up there. Coming down I can do. I have been practising off the wardrobe.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'orbit-hobb',
          lines: [
            'Up? Easy. Moonrock wants to go up. It is only ever down here because there is so much iron sat on it.',
            'Knock the loose pieces into each other. Two that stick are worth more than both. And pull harder than both.',
            'I want a good bootful. Left and right. Do NOT bring me a left only. I had a cousin.',
          ],
        },
        hint: 'Ask Ferrule Hobb at the Loose Moon how to get up there',
      },
      { objective: { kind: 'trade', what: 'mined:moonrock', count: 12 }, hint: 'Dig 12 Moonrock out of the Loose Moon' },
      { objective: { kind: 'trade', what: 'vein@air', count: 1 }, hint: 'Crack a vein in one of Highspire\'s mines. It is the piece that pulls hardest' },
      {
        objective: {
          kind: 'talk', npc: 'orbit-agnes',
          lines: [
            'Soles, is it? I have shod horses. Hold on to the anvil. No, hold on to it with both hands. Look down. See?',
            'You go up like a cork and you steer like a wardrobe. Lofty can teach you. He will want to win first.',
          ],
        },
        hint: 'Have Agnes Link rivet the moonrock to a pair of boots',
      },
      { objective: { kind: 'defeat', encounter: 'orbit-zero-g' }, hint: 'Beat Spacer Lofty (Zero-G) in his yard and learn to steer' },
      { objective: { kind: 'duel', area: 'orbit', foe: FERRO }, hint: 'Face Lodewarden Ferro under the Low Orbit, by the Ring-Street, and open Tobin\'s lock' },
    ],
    complete: [
      'He is so light. Like carrying a coat. He is still asleep. His breath is in a bottle somewhere up in the Lung.',
      'But he is home, in his own bed, and I can hear him. Barely. Barely is a great deal more than nothing.',
    ],
    reward: { orbs: 8, coins: 90, also: ['good:moonrock:6', 'stone:yield:1', 'marks:3'] },
  },
  {
    id: 'orbit-s-ledger', area: 'orbit', name: 'The Chain Ledger', giver: 'orbit-quill', requires: { encounter: 'orbit-event-horizon' },
    offer: [
      'You beat Null at the edge of his own hole. Then you have seen what falls. Now see who decided it should.',
      'The Chain Ledger: every link ever shortened in this court, and on whose word. It is kept frozen, in the vault.',
      'Plumbline the Assessor reads every needle that goes into it. Ask him how it is kept. He likes to explain.',
    ],
    accept: ['Plumbline paces the north road, by the Ring-Street. Do not breathe on his dial. He hates that.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'orbit-plumbline',
          lines: [
            'The ledger? Kept at aphelion, the cold end of the vault. The ink is frozen, so that nobody can correct it.',
            'To thaw it you would want clinker, and a good deal of it. I am not telling you that. I am merely weighing it.',
            'Keeper Rime minds it. She answers to the Prince alone. While he stands, she will not open it for anybody.',
          ],
        },
        hint: 'Ask Assessor Plumbline how the Chain Ledger is kept',
      },
      { objective: { kind: 'trade', what: 'mined:clinker', count: 6 }, hint: 'Dig 6 Clinker to thaw the ledger' },
      {
        objective: {
          kind: 'talk', npc: 'orbit-quill',
          lines: [
            'Give it here. I will file it under C, for Coming Shortly. Nobody ever looks under C.',
            'The vault has one door and the door has one master. He is at home. The Periapsis, north of the Ring-Street.',
          ],
        },
        hint: 'Bring the clinker to Quill Aphelion on the south street',
      },
      { objective: { kind: 'prince', prince: 'perigee' }, hint: 'Defeat Prince Perigee at the Periapsis' },
      { objective: { kind: 'duel', area: 'orbit', foe: RIME }, hint: 'Take the Chain Ledger from Keeper Rime on the south street' },
    ],
    complete: [
      'The Chain Ledger, thawed and dripping. Every link, every name, every "by order of the Prince Perigee".',
      'We will read it out on the Ring-Street, and every family whose chain was shortened will forge one link back.',
      'There was a crate frozen in beside it. Nobody in the ledger has a claim on it. I checked. It is yours.',
    ],
    reward: { orbs: 9, coins: 130, crate: 'treasure-rare' },
  },
];
