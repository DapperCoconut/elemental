import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * Four stories on the plateau, most of them out of the Glass Pool. Each is about the light: who gets it, who was burned by it, and the one
 * thing the captive sun took that nobody can meter back, which is night.
 */

export const Q_MIRROR = 'corona-s-mirror';
export const Q_COLOUR = 'corona-s-colour';
export const Q_LABEL = 'corona-s-label';
export const Q_NIGHT = 'corona-s-night';

// ── Who stands in the way ──────────────────────────────────────────────

const GRELL: EncounterDef = {
  id: 'corona-cold-mirror-duel',
  court: 'corona',
  name: 'Cracked Face',
  foeName: 'Assessor Grell',
  foeElement: 'metal',
  difficulty: 3,
  gimmick: '',
  at: { x: 900, y: 1400 },
  look: { body: 0x8a8a96, accent: 0x2a2630, hat: 'tophat', traits: ['book', 'tool'], eye: 0xd8d8e0 },
  challenge: [
    'A correction? Signed by Dimm? Dimm signs what I put in front of him.',
    'Household sixty-one is cold. I cracked that mirror myself, and I brought the hammer back for the new one.',
  ],
  beaten: ['Fine. Sixty-one is warm. I will need a new form for that. I will need a lie-down.'],
  coins: 55,
};

const FACET: EncounterDef = {
  id: 'corona-blind-hesper-duel',
  court: 'corona',
  name: 'Metered Catch',
  foeName: 'Pool-Clerk Facet',
  foeElement: 'crystal',
  difficulty: 3,
  gimmick: '',
  at: { x: 840, y: 1300 },
  look: { body: 0xc8e8f0, accent: 0x3d5a58, hat: 'cap', traits: ['book', 'glasses'], eye: 0xf4fff8 },
  challenge: [
    'A Photon Tetra holds three days of light. Light is metered. That fish belongs in my ledger, not your pocket.',
    'Ampere let you near the pool. He did not let you leave with it.',
  ],
  beaten: ['Keep the fish. I will write it down as "lost to evaporation". Everyone does.'],
  coins: 55,
};

const LUNE: EncounterDef = {
  id: 'corona-bright-bait-duel', court: 'corona', name: 'Exhibit', foeName: 'Exhibit-Keeper Lune',
  foeElement: 'glass', difficulty: 3, gimmick: '',
  at: { x: 1000, y: 1300 },
  look: { body: 0xe0e8f0, accent: 0x4a5a7a, hat: 'tophat', traits: ['glasses', 'book'], size: 1.05, eye: 0xbfe8ff },
  challenge: [
    'A living lamprey! In a bucket! It belongs in a case, with a label, and a small entry fee.',
    'I shall need the bucket. And somebody to stand in the next case.',
  ],
  beaten: ['The case is broken. The label is still very good. Would you like the label?'],
  coins: 55,
};

const HUSH: EncounterDef = {
  id: 'corona-q7-duel',
  court: 'corona',
  name: 'Under the Label',
  foeName: 'Vault-Warden Hush',
  foeElement: 'silence',
  difficulty: 4,
  gimmick: '',
  at: { x: 620, y: 560 },
  look: { body: 0x4a4458, accent: 0x1a1226, hat: 'veil', traits: ['lantern', 'brand'], eye: 0xb36bff },
  challenge: [
    'You peeled the label. The Prince keeps two labels for a reason. One is for people like you.',
    'Quentin Seward walked off the rim. That is what is written. You will not be carrying a different name to Fenwick.',
  ],
  beaten: ['Say the name, then. Say it loud. I was only ever paid to keep it quiet.'],
  coins: 55,
};

const MORROW: EncounterDef = {
  id: 'corona-first-night-duel',
  court: 'corona',
  name: 'The Last Hour',
  foeName: 'Hour-Keeper Morrow',
  foeElement: 'sand',
  difficulty: 4,
  gimmick: '',
  at: { x: 1680, y: 1030 },
  look: { body: 0xd8b890, accent: 0x7a2a10, hat: 'tophat', traits: ['cane', 'glasses'], eye: 0xfff0b0 },
  challenge: [
    'It is two o\'clock in the afternoon. It has been two o\'clock for thirty years. I keep the hours.',
    'Step aside. I am winding the day back. The children are out past their meter.',
  ],
  beaten: ['My clock says night. I have never seen it say that. ...Go on. Let them look.'],
  coins: 55,
};

export const CORONA_QUESTS: QuestDef[] = [
  // ── 1. Silver for a mirror ──────────────────────────────────────────
  {
    id: Q_MIRROR, area: 'corona', name: 'Cold Hearth, Cold Mirror', giver: 'corona-calla',
    offer: [
      'The clerks turned my mirror to the ground when my hearth went cold. Then they cracked the face, to be sure.',
      'Glass I can get. Everything here is glass. It is the silver on the back that nobody will sell me.',
      'Tam used to do it with sprat scales. The little bright ones, out of the sea at Emberport. He smelled all week.',
    ],
    accept: [
      'Any rod will do for sprats. Drop the line beside a shadow, not on top of it.',
      'Not our pool, not yet. That water bites, and it would have your line off you. Down at the port.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'caught:emberport-sea', count: 6 }, hint: 'Catch 6 fish of any kind off the piers in Emberport' },
      {
        objective: {
          kind: 'deliver', npc: 'corona-ottoline', item: 'fish-cinder-sprat', count: 3, lines: [
            'Scales! Real ones! Do you know what the Prince charges me for silver? I have been using spoons.',
            'Scrape, simmer, pour it on thin. There. One face, no cracks. Mind your thumb. Your thumb is in it forever now.',
            'It wants oil on the back, or the glare will lift it by Tuesday. Fish oil. You smell as though you have some.',
          ],
        },
        hint: 'Take 3 Cinder Sprats to Ottoline at Brightwell\'s Lenses',
      },
      {
        objective: {
          kind: 'deliver', npc: 'corona-calla', item: 'good:oil1', count: 3, lines: [
            'That is how he smelled. Exactly that. Give me a moment.',
            'There. Sealed. It will hang today. But the clerk has to sign it, or they will only turn it down again.',
            'Dimm will not sign. Somebody will have to stand there until he does.',
          ],
        },
        hint: 'Bring Calla 3 Sweet Oil, which the sea fish leave when you catch them',
      },
      {
        objective: {
          kind: 'talk', npc: 'corona-dimm', lines: [
            'A correction? For household sixty-one? Her hearth is cold. It is written down. It is...',
            'She lost her husband and the clerks cracked her mirror for it. Is that written down?',
            'No. No, it is not. Give me the pen. Before I think about it.',
          ],
        },
        hint: 'Make Meter-Clerk Dimm sign the correction on the plaza',
      },
      { objective: { kind: 'duel', area: 'corona', foe: GRELL }, hint: 'Stop Assessor Grell from cracking Calla\'s new mirror (lower lane, west of her cottage)' },
    ],
    complete: [
      'Dimm signed, and Grell went home with his hammer in two pieces? ...Help me turn it. There.',
      'Oh. Oh, that is warm. I had forgotten the kitchen could be this colour.',
      'These were Tam\'s. He would want them to get wet.',
    ],
    reward: { orbs: 4, coins: 40, also: ['keep:groundbait:4', 'good:pearl:1'] },
  },

  // ── 2. The pool ─────────────────────────────────────────────────────
  {
    id: Q_COLOUR, area: 'corona', name: 'Colour on the Palm', giver: 'corona-hesper',
    requires: { questDone: Q_MIRROR }, skill: { id: 'fishing', at: 18 },
    offer: [
      'There is a fish in the glass pool that holds the light for days. A Photon Tetra. Small as a finger.',
      'If I held one, I think I would feel what colour it is. I would like to know one colour again.',
      'The pool is charged. The pylons drain into it. Ask young Pip how not to be killed. Pip is an expert.',
    ],
    accept: ['Pip lives on the north bank. Follow the sound of somebody being told to get down from there.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'corona-pip', lines: [
            'So the line HUMS. And then you let go! Let go, let go! And it goes BANG down the copper and not down you!',
            'Then you grab it again really fast, before the fish notices you were scared.',
            'A clerk didn\'t let go once. His hair never came down. They had to get him a taller hat.',
          ],
        },
        hint: 'Ask Pip Glaze, by the Glass Pool, how to fish it',
      },
      { objective: { kind: 'trade', what: 'surge', count: 3 }, hint: 'Fish the Glass Pool, and let go of the line for 3 discharges' },
      {
        objective: {
          kind: 'deliver', npc: 'corona-hesper', item: 'fish-photon-tetra', count: 1, lines: [
            'Oh, it is so small. And warm all through. Let me, hush, let me hold it.',
            'Gold. Not yellow. Gold, with red at the gills. I remember. I remember gold.',
            'But it is shaking, poor thing. Ampere has the pylons dumping into that pool. He calls it a schedule.',
          ],
        },
        hint: 'Bring Old Hesper a Photon Tetra from the Glass Pool',
      },
      { objective: { kind: 'defeat', encounter: 'corona-arc-pylons' }, hint: 'Talk Pylon-Keeper Ampere out of his schedule' },
      { objective: { kind: 'duel', area: 'corona', foe: FACET }, hint: 'Get past Pool-Clerk Facet, who wants the tetra back (east bank of the pool)' },
      { objective: { kind: 'trade', what: 'fish:fish-arc-lamprey', count: 1 }, hint: 'Pip has never seen an Arc Lamprey. Catch 1 in the Glass Pool' },
      { objective: { kind: 'duel', area: 'corona', foe: LUNE }, hint: 'Get the lamprey past Exhibit-Keeper Lune, east of the pool' },
    ],
    complete: [
      'I heard Pip from here. "It\'s SO ugly, I love it." I think they heard that in the Hearth.',
      'Forty years of charting, and the last colour I will ever see is a fish. I find that I do not mind at all.',
      'Take these. Orbs, the old astronomers called them. Little captured suns. They suit you better than me.',
    ],
    reward: { orbs: 6, coins: 60, potions: ['sunspill:l'], also: ['stone:fast:1', 'keep:sweetbait:2'] },
  },

  // ── 3. Under the label ──────────────────────────────────────────────
  {
    id: Q_LABEL, area: 'corona', name: 'Specimen Q-7', giver: 'corona-fenwick',
    skill: { id: 'fishing', at: 25 },
    offer: [
      'Q-7 breached again. It does that when it is frightened. It is frightened when it is... awake.',
      'I need it calmed, and then I need it fed. It will not take current. It will not take soup.',
      'There is a label on the tank. Under the label there is another label. I have never had the nerve to peel it.',
    ],
    accept: ['Drive it onto the brass plates when it gets bright. The plates drink the nova. I designed them. Badly.'],
    stages: [
      { objective: { kind: 'defeat', encounter: 'corona-containment-breach' }, hint: 'Calm Specimen Q-7 outside the containment vault' },
      { objective: { kind: 'trade', what: 'fish:fish-arc-lamprey', count: 2 }, hint: 'Catch 2 Arc Lampreys in the Glass Pool. They are full of current, and alive' },
      {
        objective: {
          kind: 'deliver', npc: 'corona-fenwick', item: 'fish-arc-lamprey', count: 1, lines: [
            'It took it. It held it. It did not eat it, it HELD it. It turned it round to look at the light.',
            'And it said something. I wrote it down. "Too dim for the top step." What does that mean? What top step?',
            'It wanted a brighter one. A good one. I am a scientist and I have been asked for a better fish.',
          ],
        },
        hint: 'Bring an Arc Lamprey to Doctor Fenwick',
      },
      { objective: { kind: 'trade', what: 'grade:silver@fire', count: 1 }, hint: 'Land a fish of silver grade or better on Brandmark. Keep it in the band all the way up' },
      {
        objective: {
          kind: 'talk', npc: 'corona-hesper', lines: [
            '"Too dim for the top step." Say that again. ...Quentin Seward used to say that. Every evening.',
            'He lit my observatory lamps for twenty years. The summer the sun was caged, he was gone. Off the rim, they said.',
            'Go and peel it. I already know what it says. Mind the path, someone has been standing on it, very quiet.',
          ],
        },
        hint: 'Ask Old Hesper what "too dim for the top step" means',
      },
      { objective: { kind: 'duel', area: 'corona', foe: HUSH }, hint: 'Get past Vault-Warden Hush on the path to Doctor Fenwick' },
    ],
    complete: [
      '"Q. Seward, Lamplighter." The Prince wanted someone who understood light.',
      'I helped. I helped.',
      'I am going to open the tank. Properly. Tonight, or whatever passes for tonight here. Thank you. Truly.',
    ],
    reward: { orbs: 6, coins: 50, also: ['good:pearl:3', 'stone:luck:1', 'marks:4'] },
  },

  // ── 4. Night ────────────────────────────────────────────────────────
  {
    id: Q_NIGHT, area: 'corona', name: 'The First Night', giver: 'corona-umbrel',
    requires: { encounter: 'corona-flare-weather' },
    offer: [
      'There are children in this town who have never seen a night. Not one. They think stars are a story I tell.',
      'The cage that holds the sun opens from the inside. Only the Prince has the key. Only the Prince ever will.',
      'Helia walks a cutting of that sun about on a leash. While it is out, there is no dark. Begin with her.',
    ],
    accept: ['Quietly, friend. We have kept the dark a long time. We can keep it a little longer.'],
    stages: [
      { objective: { kind: 'defeat', encounter: 'corona-captive-sun' }, hint: 'Beat Sunwarden Helia in the Captive Sun' },
      {
        objective: {
          kind: 'deliver', npc: 'corona-umbrel', item: 'good:oil1', count: 5, lines: [
            'Lamp oil, and it stinks of sprat. Good. A small dark lantern for each child, so nobody falls off the rim.',
            'They have asked me what to look at first. I have not seen it myself in eleven years. Hesper will know.',
          ],
        },
        hint: 'Bring Brother Umbrel 5 Sweet Oil for the children\'s lanterns (any sea fish gives some)',
      },
      {
        objective: {
          kind: 'talk', npc: 'corona-hesper', lines: [
            'The first star? Give me your hand. Here is the rim, here is the keep, and there, above your thumb. The Kettle.',
            'Seven of them. Tell the children to find the Kettle first, and the rest will follow.',
          ],
        },
        hint: 'Ask Old Hesper which stars come first',
      },
      { objective: { kind: 'prince', prince: 'flux' }, hint: 'Defeat Prince Flux and open the sun cage' },
      { objective: { kind: 'duel', area: 'corona', foe: MORROW }, hint: 'Stop Hour-Keeper Morrow from winding the day back (walkway west of the stone circle)' },
    ],
    complete: [
      'Morrow\'s clock has stopped, and the dark has held. Look at them all lying on the glass. Nobody is speaking.',
      'That is the Kettle, little one. Seven stars. Yes. It was always there. We just could not see it.',
    ],
    reward: { orbs: 8, coins: 80, crate: 'treasure-rare', also: ['marks:5'] },
  },
];
