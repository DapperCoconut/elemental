import type { QuestDef } from '../../../../IslesTypes';
import { ENC_FULL_SAIL, ENC_LOOM } from './encounters';

/**
 * The Sailmaker's four quests, most of them at sea. Each is a small life under the Yardage, a yard of sailcloth owed per
 * head per day: a girl whose family is one yard short; a shipwright secretly building a boat for the families whose houses
 * were left under; the weavers bound to the great loom; and, once Hem is down, a widow who sews the drowned into their
 * shrouds properly, last stitch and all.
 */

export const NPC = {
  selvedge: 'sailmaker-selvedge',
  oakum: 'sailmaker-oakum',
  linnet: 'sailmaker-linnet',
  ludda: 'sailmaker-ludda',
  purl: 'sailmaker-purl',
  kell: 'sailmaker-kell',
  tam: 'sailmaker-tam',
  bight: 'sailmaker-bight',
  bodkin: 'sailmaker-bodkin',
} as const;

export const Q_YARD = 'sailmaker-s-a-yard-a-head';
export const Q_BOLT = 'sailmaker-s-bound-to-the-bolt';
export const Q_BOAT = 'sailmaker-s-second-chance';
export const Q_SHROUD = 'sailmaker-s-the-last-stitch';

/** The Warp family's cottage (Linnet's): the area paints a chalked tally on its door. */
export const WARP_COTTAGE = { x: 1400, y: 300 };

export const SAILMAKER_QUESTS: QuestDef[] = [
  // ── 1. A Yard a Head: cast off, and haul up a wreck ──────────────────
  {
    id: Q_YARD, area: 'sailmaker', name: 'A Yard a Head', giver: NPC.linnet,
    offer: [
      'There\'s four of us in our house. That\'s four yards a day at the Yardstick. Mam sews, Da sews, I sew.',
      'We made three. Three and a bit. The Measurers don\'t take bits.',
      'If we\'re short tomorrow they bind somebody to the bolt. They always pick the littlest. That\'s Pip.',
      'Every wreck out there has a sail in it. Nobody\'s using them. I can\'t sail. I\'m not allowed past the jetty.',
    ],
    accept: [
      'Granny Purl\'s on the jetty. She\'ll tell you about the quay. She tells everyone about the quay.',
      'Measurer Bodkin calls the Yardage at dusk. We\'ve got till then. I think.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: NPC.purl,
          lines: [
            'Canvas, is it? The quay\'s up top, west end, past the stair. They\'ll lend you a hull if you haven\'t one.',
            'Look for spars sticking up. That\'s a wreck. Come alongside, hold on to the winch, and don\'t pull like a fool.',
            'The lines snap if you\'re greedy. Ask my Albert. You can\'t. That\'s what I mean.',
          ],
        },
        hint: 'Ask Granny Purl on the Lowstitch jetty how to get canvas out of a wreck',
      },
      { objective: { kind: 'trade', what: 'wreck@water', count: 2 }, hint: 'Cast off from the quay in the west of the court, and haul up 2 wrecks in the sea off the Reach' },
      {
        objective: {
          kind: 'deliver', npc: NPC.oakum, item: 'good:driftwood', count: 4,
          lines: [
            'Sail out of a drowned brig, and the spar still in it. Number two duck. They don\'t make it now. They make tithe.',
            'Saw the spar up and I\'ll stretch it on that. Flat seam, two rows, sixty stitches to the foot.',
            'There. A yard and a hand over. If Bodkin finds that short, I\'ll eat my palm.',
          ],
        },
        hint: 'Bring 4 Driftwood off the wrecks to Loftmaster Oakum on Loft Row, with the sail',
      },
      { objective: { kind: 'visit', area: 'sailmaker', at: { x: 1300, y: 856 }, r: 60, label: 'The Yardstick' }, hint: 'Take the yard to the Yardstick to be measured' },
      {
        objective: { kind: 'duel', area: 'sailmaker', foe: {
          id: 'sailmaker-yard-a-head-duel', court: 'sailmaker', name: 'Short Measure',
          foeName: 'Tithe-Clerk Ell', foeElement: 'paper', difficulty: 2, gimmick: '',
          at: { x: 1384, y: 756 },
          look: { body: 0xe8e0d0, accent: 0x2a8a88, hat: 'tophat', traits: ['book', 'glasses'], size: 1.0 },
          challenge: [
            'A yard is thirty-six inches. An ell is forty-five. The Prince measures the Yardage in ells. Did nobody say?',
            'So this is short. The Warp household is short. Somebody walks to the Loom House at dawn. Stand aside.',
          ],
          beaten: ['Fine. FINE. A yard is... a yard. I shall amend the ledger. Amending is not the same as being wrong.'],
          coins: 55,
        } },
        hint: 'Stand up to Tithe-Clerk Ell at the Yardstick',
      },
    ],
    complete: [
      'You did it! Ell wrote "PAID" in the book and his hand shook the whole time!',
      'Pip doesn\'t know. Pip thinks he\'s just going to bed. That\'s the best bit.',
    ],
    reward: { orbs: 4, coins: 50, also: ['good:driftwood:6', 'keep:patch:3', 'xp:seafaring:120'] },
  },

  // ── 2. The Second Chance: cargo, and a mast ──────────────────────────
  {
    id: Q_BOAT, area: 'sailmaker', name: 'The Second Chance', giver: NPC.kell,
    skill: { id: 'seafaring', at: 4 },
    offer: [
      'Three hulls on the ways for the Queen. And one more you can\'t see. It\'s in my head, and in the offcut pile.',
      'A boat. A proper one, to get the Lowstitch families off this cliff. I\'ve been building her out of scraps.',
      'She\'s got a hull. She\'s got a name. What she hasn\'t got is a mast, a sail, or anywhere that\'s said yes.',
    ],
    accept: [
      'Mast first. Use the workbench north of the square, not the yard at the quay. The yard writes things down.',
      'And if Snip comes round with his shears, she\'s a shed.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'craft:mast', count: 1 }, hint: 'Build a mast at the workbench north of the square (5 Driftwood, 2 Barnacle Salt, both off wrecks)' },
      { objective: { kind: 'defeat', encounter: ENC_FULL_SAIL }, hint: 'Win Sailwright Gale\'s test sail on Wind Bluff' },
      {
        objective: {
          kind: 'talk', npc: NPC.tam,
          lines: [
            'Kell\'s boat? The secret one? I KNEW it was a boat. Nobody hides a shed that big for nothing.',
            'Gale\'s sail! That\'s a lot of canvas. I can rig that. I can rig anything. Give me till dark.',
            'They need somewhere to go, though. People don\'t like strangers. They like strangers who bring things.',
          ],
        },
        hint: 'Ask Tops\'l Tam to rig the Second Chance',
      },
      { objective: { kind: 'trade', what: 'cargo', count: 2 }, hint: 'Take 2 cargoes to other docks from the CARGO page of the quay, and make the Lowstitch families some friends' },
      {
        objective: {
          kind: 'talk', npc: NPC.kell,
          lines: [
            'They said yes? Both of them? "If they can sew, send them." If they can SEW. Ha!',
            'I told the Mallows. Old Mallow went and packed. He\'s only got a chair. He packed the chair.',
            'Oh, hell. Shears. I can hear shears. She\'s a shed. She\'s a shed, she\'s a shed.',
          ],
        },
        hint: 'Tell Kell Treenail on the slipways that there is somewhere to go',
      },
      {
        objective: { kind: 'duel', area: 'sailmaker', foe: {
          id: 'sailmaker-second-chance-duel', court: 'sailmaker', name: 'Unlicensed Yardage',
          foeName: 'Shearmaster Snip', foeElement: 'metal', difficulty: 3, gimmick: 'sailmaker-drying-lines',
          at: { x: 1906, y: 1212 },
          look: { body: 0xb8b0a8, accent: 0x5a5a62, hat: 'cap', traits: ['tool', 'apron'], size: 1.05 },
          challenge: [
            'Eight yards of tanned canvas, unaccounted for. On a hull that isn\'t on the Prince\'s books.',
            'I cut the rations of anyone who wastes the Queen\'s cloth. I can cut a sail off a mast just as fast.',
          ],
          beaten: ['My shears... notched. On a peg-line. I\'ll put it down to wind damage. Nobody checks wind damage.'],
          coins: 55,
        } },
        hint: 'Keep Shearmaster Snip off the Second Chance',
      },
    ],
    complete: [
      'She\'s rigged. She\'s ready. Fourteen families, if they squeeze, and they will.',
      'Not yet. When the tide\'s right. But she\'s ready, and there\'s a light on for them.',
      'Take this crate. It won\'t fit, not with the chair.',
    ],
    reward: { orbs: 5, coins: 60, crate: 'treasure-common', also: ['good:sea1:6', 'marks:5', 'xp:seafaring:240'] },
  },

  // ── 3. Bound to the Bolt: Gulpers ────────────────────────────────────
  {
    id: Q_BOLT, area: 'sailmaker', name: 'Bound to the Bolt', giver: NPC.ludda,
    skill: { id: 'seafaring', at: 12 },
    offer: [
      'Every weaver bound to that loom has an indenture. You know where they keep them? Wound on spindles.',
      'Your debt, in thread, on a spindle. Snap the spindle and you\'re free. So I went for them, last spring.',
      'I got four out of the rack. And then I had to throw them in the sea, with the Bond-Warden right behind me.',
      'I\'ve looked for them every low water since. I don\'t sleep, much.',
    ],
    accept: ['Shuttle guards the loom. She built it. Get past her, and look at the rack. Tell me if they\'ve wound new ones.'],
    stages: [
      { objective: { kind: 'defeat', encounter: ENC_LOOM }, hint: 'Defeat Weaver Shuttle at the Loom House' },
      {
        objective: {
          kind: 'talk', npc: NPC.purl,
          lines: [
            'The rack\'s empty? Then it\'s still those four. And I know what\'s got them, dear. I\'ve watched it feed.',
            'It\'s a Gulper. It eats what floats. Barrels, gulls, somebody\'s hat. Bobbins, I should think. Like sweets.',
            'You\'ll not reason with it. Put a shot in its side and keep putting them. It gives everything back at the end.',
          ],
        },
        hint: 'The rack is empty. Ask Granny Purl on the jetty what eats spindles',
      },
      { objective: { kind: 'trade', what: 'craft:chum', count: 1 }, hint: 'Make Chum at the workbench (3 Barnacle Salt, scraped off wrecks). B throws it over the side' },
      { objective: { kind: 'trade', what: 'gulper@water', count: 1 }, hint: 'Gun down a Gulper in the sea off the Reach. Chum brings one to your guns' },
      {
        objective: {
          kind: 'talk', npc: NPC.ludda,
          lines: [
            'Four. Chewed, but four. Give them here. There. Hear that? That\'s a debt snapping. That\'s the Pruetts\'.',
            'The Bond-Warden will have heard it too. Gyve. He\'ll come for whoever snapped them.',
            'That\'s me. But it\'s you he\'ll find first, standing there looking pleased with yourself.',
          ],
        },
        hint: 'Bring the spindles to Ludda Breakshuttle',
      },
      {
        objective: { kind: 'duel', area: 'sailmaker', foe: {
          id: 'sailmaker-bound-to-the-bolt-duel', court: 'sailmaker', name: 'The Bond-Warden',
          foeName: 'Bond-Warden Gyve', foeElement: 'bind', difficulty: 3, gimmick: '',
          at: { x: 1900, y: 664 },
          look: { body: 0x9a9aa8, accent: 0x2a2a3a, hat: 'helmet', traits: ['cane', 'eyepatch'], size: 1.2 },
          challenge: [
            'Someone has been snapping spindles. Indentures are not thread, stranger. They are law.',
            'Every bound weaver on this cliff signed with their own hand. I will bind yours to the bolt as well.',
          ],
          beaten: ['The bonds are... loose. All of them. I can feel it. I have never felt that before.'],
          coins: 55,
        } },
        hint: 'Face Bond-Warden Gyve outside the Loom House',
      },
    ],
    complete: [
      'Four families walked out of the Loom House this evening and nobody stopped them. Nobody!',
      'Shuttle watched them go. Didn\'t say a word. I think she counted them. I think she was glad.',
      'I slept. Nine hours. I woke up and I didn\'t know what to do with my hands.',
    ],
    reward: { orbs: 6, coins: 65, also: ['keep:chum:4', 'stone:luck:1', 'xp:seafaring:460'] },
  },

  // ── 4. The Last Stitch: currents, after Prince Hem ───────────────────
  {
    id: Q_SHROUD, area: 'sailmaker', name: 'The Last Stitch', giver: NPC.bight,
    requires: { prince: 'hem' }, skill: { id: 'seafaring', at: 8 },
    offer: [
      'When a sailor dies at sea, his mates sew him into his hammock. The last stitch goes through the nose.',
      'It\'s to be sure. And it\'s so he stays down. Hem\'s men sewed the cove\'s drowned without it, for the Queen.',
      'She wanted them sleeping, not dead. Ballast, she calls them. Now he\'s gone, the shrouds come up. Stirring.',
      'The current has them. It goes round and round out there. I\'ll finish them properly, if somebody brings them in.',
    ],
    accept: ['Borrow Oakum\'s palm for me. I\'d go myself, but he proposed to me once and we\'re both still embarrassed.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: NPC.oakum,
          lines: [
            'My palm. She\'s right to ask. It\'s the oldest on the cliff. Thirty men I sewed with that, and never skipped one.',
            'They\'ll be in the ring current. It starts right off our quay. Follow the bright water, and don\'t leave it.',
            'Did she say anything about me? No. No, quite right. Here. Tarred, three-ply.',
          ],
        },
        hint: 'Borrow Loftmaster Oakum\'s old palm and twine',
      },
      { objective: { kind: 'trade', what: 'current@water', count: 2 }, hint: 'Ride 2 currents to their last ring in the sea off the Reach. One starts at the Sailmaker\'s quay' },
      {
        objective: {
          kind: 'talk', npc: NPC.bight,
          lines: [
            'Eleven. I know that one. Jem Mallow. I knew him by his big daft feet. Lay him there, by the wall.',
            'Somebody\'s rowing in. It\'s Sluice. He still wants a coin a head for Lowstitch. Even for these heads.',
          ],
        },
        hint: 'Bring the shrouds to Widow Bight',
      },
      {
        objective: { kind: 'duel', area: 'sailmaker', foe: {
          id: 'sailmaker-lowstitch-duel', court: 'sailmaker', name: 'The Dry Tithe',
          foeName: 'Tithe-Boatman Sluice', foeElement: 'water', difficulty: 3, gimmick: '',
          at: { x: 526, y: 1296 },
          look: { body: 0x7a9aa8, accent: 0x13484a, hat: 'souwester', traits: ['rod', 'satchel'], size: 1.15 },
          challenge: [
            'Lowstitch is behind on its Dry Tithe. Forty houses. A coin a head. The Queen is very patient.',
            'Eleven more heads on the sand, I see. That\'s eleven coins. I\'ll take you as part payment.',
          ],
          beaten: ['Keep your coin. The tide can collect its own tithe. I\'m rowing home.'],
          coins: 55,
        } },
        hint: 'See Tithe-Boatman Sluice off the beach',
      },
      {
        objective: {
          kind: 'deliver', npc: NPC.bight, item: 'good:sea1', count: 6,
          lines: [
            'Salt, for their eyes. It\'s what you do. One each, and the spare goes over your shoulder.',
            'Ten done. Ten quiet. The last one is moving. Stand with me. Don\'t talk. Here it comes.',
          ],
        },
        hint: 'Bring 6 Barnacle Salt, scraped off wrecks, to Widow Bight',
      },
      {
        objective: { kind: 'duel', area: 'sailmaker', foe: {
          id: 'sailmaker-last-stitch-duel', court: 'sailmaker', name: 'Unshrouded',
          foeName: 'The Unshrouded', foeElement: 'soul', difficulty: 3, gimmick: '',
          at: { x: 604, y: 1292 },
          look: { body: 0xd8d8e0, accent: 0xc9bc98, hat: 'hood', traits: ['bandage'], size: 1.1, eye: 0x9ad8e8 },
          challenge: [
            '...cold. So cold, under the roofs. She said we were only resting. She said the tithe would buy us back.',
            'Do not sew me shut. I have not finished being drowned. I have not FINISHED.',
          ],
          beaten: ['...oh. It is done, then. Tell the widow it was a neat stitch. Tell her... thank you.'],
          coins: 55,
        } },
        hint: 'Stand by Widow Bight while she sews the last shroud, on the beach',
      },
    ],
    complete: [
      'There. Every one of them sewn, nose and all. They\'ll lie quiet now. Truly quiet.',
      'The Queen\'s still got thousands more under the maelstrom. But not these. Not ours.',
      'I took the palm back myself. We had tea. He burned it. I didn\'t know you could burn tea.',
    ],
    reward: { orbs: 9, coins: 90, also: ['part:mast:1', 'marks:15', 'xp:seafaring:300'] },
  },
];
