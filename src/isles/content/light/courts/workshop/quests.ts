import type { EncounterDef, QuestDef } from '../../../../IslesTypes';

/**
 * The Workshop Court's four stories. The Workshop makes the mirrors, and the basin is where it makes the other thing it is known for:
 * the one great power a ship may have. In order: a cargo and some black glass (Pask), supper out of a net (Sprue), a cloud with a
 * leviathan's tooth in it (Vane), and a pawl that might slip (Grue, which ends at the Prince).
 */

const CANDOUR: EncounterDef = {
  id: 'workshop-q-smoked-glass-duel',
  court: 'workshop',
  name: 'Held Up to the Sun',
  foeName: 'Assessor Plumb Candour',
  foeElement: 'justice',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'workshop-glassblowing',
  at: { x: 600, y: 1250 },
  look: { body: 0xe0d0bc, accent: 0xf2c84a, hat: 'wig', traits: ['glasses', 'book', 'cane'], size: 1.1, eye: 0xfff4c0 },
  challenge: [
    'Glass that cannot be seen through is not glass. It is a wall. Walls are shade. Shade is an offence.',
    'I hold every pane on this terrace up to the noon. That one is black. Hand it to the Assessor.',
    'Or the Burning Glass can hold you up to the noon instead.',
  ],
  beaten: ['…I see nothing through them. Very well. I shall record that I saw nothing. That is technically true.'],
  coins: 130,
};
const BURNISH: EncounterDef = {
  id: 'workshop-q-quench-supper-duel',
  court: 'workshop',
  name: 'Counting the Bites',
  foeName: 'Overseer Burnish',
  foeElement: 'metal',
  difficulty: 5,
  gimmick: '',
  at: { x: 1180, y: 710 },
  look: { body: 0xc8b8a8, accent: 0x4a4744, hat: 'tophat', traits: ['cane', 'glasses'], size: 1.2, eye: 0xd8dade },
  challenge: [
    'One ration, in the sun, at the bell. A Clear that eats behind a trough is a Clear that hides.',
    'I can see that fish inside her, stranger. Everybody can. That\'s rather the point of a Clear.',
    'Step away from my polishers.',
  ],
  beaten: ['Let them eat, then. Behind the trough. I shall be looking at the wall. For some time.'],
  coins: 130,
};
const LUMLEY: EncounterDef = {
  id: 'workshop-q-cloud-engine-duel',
  court: 'workshop',
  name: 'Device for the Manufacture of Shade',
  foeName: 'Examiner Facette Lumley',
  foeElement: 'crystal',
  difficulty: 5,
  hpMult: 1.05,
  gimmick: 'workshop-blueprint',
  at: { x: 520, y: 480 },
  look: { body: 0xe4d8cc, accent: 0x8ae6ff, hat: 'cap', traits: ['glasses', 'book', 'satchel'], size: 1, eye: 0xd8f8ff },
  challenge: [
    'That is a refused engine. I know the drawings. I stamped the drawings. And it is raining on my BOOK.',
    'I examined that engine myself. A cold coil, a fan, and malice. It makes shade on purpose.',
    'If you want it so badly, draw your way past me.',
  ],
  beaten: ['Keep it. Keep it. I always thought the fan was rather well designed, actually.'],
  coins: 130,
};

export const WORKSHOP_QUESTS: QuestDef[] = [
  {
    id: 'workshop-s-smoked-glass', area: 'workshop', name: 'Smoked Glass', giver: 'workshop-pask',
    offer: [
      'The glare off a true blank is the sun twice over. I\'ve one eye left and it\'s going the way of the other.',
      'If a man had a pair of spectacles in dark glass… just for the bench… he could keep his eye. And his job.',
      'Dark glass is contraband. Glass is not. You see the difference? The Office doesn\'t, but I do.',
    ],
    accept: ['Mother Cullet, in the furnace yard. Don\'t say "dark". Say "a bit tired".'],
    stages: [
      { objective: { kind: 'talk', npc: 'workshop-cullet', lines: [
        'Tired glass. I know what he means, love. You can\'t MAKE it, is the trouble. Not in this light. It comes out clear.',
        'You want glass that set where there was never any sun at all. Deepglass. Comes off the sea floor, out of the Dark.',
        'There\'s the basin, now, over the road. Cargoes, currents, all that. Get a hull under you and go and look.',
      ] }, hint: 'Ask Mother Cullet, at the furnaces, about glass that is a bit tired' },
      { objective: { kind: 'trade', what: 'cargo', count: 1 }, hint: 'Take a cargo at the Workshop Basin and land it at another isle\'s dock. Quick deliveries pay more' },
      { objective: { kind: 'trade', what: 'wreck', count: 1 }, hint: 'Search a wreck with the winch. Solmara\'s are in deep water, and hold Deepglass' },
      { objective: { kind: 'deliver', npc: 'workshop-cullet', item: 'good:sea5', count: 4, lines: [
        'Look at that. Something looks back out of it, doesn\'t it? Never mind it. It\'s only the dark. It\'s quite friendly.',
        'Thin-fused, and ground to a lens. There. Two small moons in a wire frame. Look at the furnace. See? Just a glow.',
        'Oh, bother. That\'s Assessor Candour coming down the yard with his eyeglass. He holds everything to the sun.',
      ] }, hint: 'Bring Mother Cullet 4 Deepglass, from wrecks and islands in the deepest water' },
      { objective: { kind: 'duel', area: 'workshop', foe: CANDOUR }, hint: 'Face Assessor Plumb Candour in the furnace yard' },
    ],
    complete: [
      'Oh. Oh, look at that. The blank\'s just a glow. A soft glow. I can see the LINE.',
      'Cullet says there\'s enough left over for two more pair. Forty grinders. Well, you know where the sea is.',
      'Here. I\'ve been saving it for a doctor.',
    ],
    reward: { orbs: 14, coins: 110, also: ['keep:patch:6', 'good:sea5:4', 'xp:seafaring:900'] },
  },
  {
    id: 'workshop-s-quench-supper', area: 'workshop', name: 'Supper for the Polishers', giver: 'workshop-sprue',
    offer: [
      'See the Clears on the polishing wheels? They get fed once a day, out in the sun, and Burnish counts the bites.',
      'Clears don\'t need much, he says. You can see through them, so you can see how little\'s in them.',
      'I\'d give them fish, but nothing lives in my tank. I\'ve sat by it for thirty years, and nothing ever has. I just like the steam.',
    ],
    accept: ['Glint herring. They run off this isle in silver sheets. Only something\'s been eating the sheets.'],
    stages: [
      { objective: { kind: 'talk', npc: 'workshop-grue', lines: [
        'The herring? I can see them from the top of my crane. And I can see what\'s behind them. Round. Slow. Mouth like a dock.',
        'A gulper. It follows the shoals about, and there\'s half a fleet\'s cargo in it by now. Put a few shots in its belly.',
        'While you\'re out, ride the current past the point. It goes straight through where the herring turn.',
      ] }, hint: 'Ask Bosun Grue, at the foot of the crane, what is eating the herring' },
      { objective: { kind: 'trade', what: 'gulper', count: 1 }, hint: 'Burst a gulper at sea (Seafaring 8)' },
      { objective: { kind: 'trade', what: 'current', count: 1 }, hint: 'Ride a current through all its rings' },
      { objective: { kind: 'deliver', npc: 'workshop-glim', item: 'fish-glint-herring', count: 3, lines: [
        'For us? Oh, three! There are five of us on the wheels, we\'ll halve them. Quick, behind the trough.',
        'Is it showing? It must be showing. You can see it go down. Oh no. That\'s Overseer Burnish.',
      ] }, hint: 'Catch 3 Glint Herring in any water of Solmara, and bring them to Ottilie Glim at the grinding hall' },
      { objective: { kind: 'duel', area: 'workshop', foe: BURNISH }, hint: 'Face Overseer Burnish at the grinding hall' },
    ],
    complete: [
      'Ottilie came round to thank me herself. Laughing. You can watch the laugh go all the way down, you know.',
      'The herring are back, in sheets. Grue lowers a basket off the crane for them, every shift. Says he\'s testing the chain.',
      'Take this. The Workshop paid me in it, and the Workshop can spare it.',
    ],
    reward: { orbs: 15, coins: 120, also: ['keep:chum:8', 'good:ambergris:2', 'marks:10', 'xp:seafaring:900'] },
  },
  {
    id: 'workshop-s-cloud-engine', area: 'workshop', name: 'The Cloud Engine', giver: 'workshop-vane', skill: { id: 'seafaring', at: 90 },
    offer: [
      'My cloud engine makes a cloud the size of a hat. It casts a shadow the size of a hat. That\'s all it does.',
      'Refused, seized, melted. So I have built another. And this time I have asked myself, why a hat?',
      'It wants a boiler that never cools and a tooth that never wears. It wants to be as big as a ship. It wants to BE a ship.',
    ],
    accept: ['Talk to Grue. He hangs the great powers on other people\'s hulls all day long. Ask what he\'d do with weather.'],
    stages: [
      { objective: { kind: 'talk', npc: 'workshop-grue', lines: [
        'One great power to a ship. That\'s what the basin\'s for. I\'ve hung cannons on them, and sails you can\'t see.',
        'You can have yours changed here, and it costs you nothing. I like to see them come back different.',
        'I never hung a cloud on anybody. But a fan that size has to be cut from one tooth, in one piece. And there\'s only one mouth.',
      ] }, hint: 'Ask Bosun Grue, at the crane, what a cloud would need' },
      { objective: { kind: 'trade', what: 'leviathan', count: 1 }, hint: 'Sink a leviathan (Seafaring 75). They come up in the deepest water, and chum brings them' },
      { objective: { kind: 'deliver', npc: 'workshop-cullet', item: 'good:sea5', count: 8, lines: [
        'A boiler out of Deepglass. It\'s never been warm in its life, this. You could light a fire under it till it snowed.',
        'Mind how you carry it, love. And mind the Office. They\'ve a girl on those steps who can read a drawing through a coat.',
      ] }, hint: 'Bring Mother Cullet 8 Deepglass, to blow the boiler' },
      { objective: { kind: 'deliver', npc: 'workshop-vane', item: 'good:levitooth', count: 1, lines: [
        'As long as an oar! Hold the other end. Coil, fan, boiler. Coil, fan, boiler. Say it with me. Now stand under it.',
        'It\'s raining! It\'s raining on your HAT! It\'s raining on the PATENT OFFICE! Oh, they will be so…',
        'Ah. Yes. Here she comes, with a wet book.',
      ] }, hint: 'Bring Hesper Vane the Leviathan Tooth for the fan' },
      { objective: { kind: 'duel', area: 'workshop', foe: LUMLEY }, hint: 'Face Examiner Facette Lumley on the Office steps' },
    ],
    complete: [
      'It was the size of a house by the end. The whole of Patent Row came out and stood under it with their mouths open.',
      'Nobody under fifteen knew what it was. They thought the sky was broken. Then somebody\'s grandmother started to dance.',
      'I shan\'t apply for a patent. Take my filing fee. And I\'ve kept you a jar of it. It\'s mostly water. It\'s ALL water.',
    ],
    reward: { orbs: 16, coins: 130, also: ['good:levitooth:1', 'good:kingsgold:1', 'stone:luck:2', 'marks:15', 'xp:seafaring:3000'] },
  },
  {
    id: 'workshop-s-last-mirror', area: 'workshop', name: 'The Last Mirror', giver: 'workshop-grue',
    offer: [
      'That mirror on my hook is the last plate for the armature. When it\'s on, she walks, and she brings the noon.',
      'Into every cellar, every cupboard, under every blanket on Solmara. Nowhere dark left. Not one place.',
      'A pawl on a winch can slip. It happens. Mine\'s too good, though. Forty years, and it\'s never slipped. I greased it myself.',
    ],
    accept: ['Ask young Tibbet, along the row. That lad has a spring that only lets go in the dark. I\'d like to see how it\'s done.'],
    stages: [
      { objective: { kind: 'talk', npc: 'workshop-tibbet', lines: [
        'My owl\'s got a spring that only lets go when it gets dark. So it wakes up at night. Except, no night.',
        'And now Tinker Gizmo\'s taken its eyes. Its dark eyes. They\'re how it KNOWS. He says apprentices can\'t patent.',
        'If Bosun Grue wants to see how it works, he\'ll have to get the eyes back. I ground them myself. They\'re MINE.',
      ] }, hint: 'Ask Tibbet Spindle, in the automata market, about a spring that waits for the dark' },
      { objective: { kind: 'defeat', encounter: 'workshop-prototype' }, hint: 'Beat Tinker Gizmo (Prototype) in the automata market and take back the owl\'s eyes' },
      { objective: { kind: 'talk', npc: 'workshop-tibbet', lines: [
        'THE EYES! Blue-black and not a scratch. Look, they\'re in. It\'s the same as a winch, see. Here\'s the pawl.',
        'When it goes dark it goes click. So if something BIG went in front of the sun. Like a mirror. On a hook. …OH.',
        'Is he going to DO that? Tell him it needs to be rotten old iron. New iron holds. Sea iron. Off something drowned.',
      ] }, hint: 'Bring Tibbet the owl\'s eyes' },
      { objective: { kind: 'deliver', npc: 'workshop-grue', item: 'good:scrapiron', count: 10, lines: [
        'Ship\'s iron. Lovely. Rotten right through. I wouldn\'t hang my hat off that. I\'ll hang four tons of mirror off it.',
        'So. She goes up. She comes across the sun. Her own shadow falls on the drum, and it goes click. And I\'ll be at my dinner.',
        'Only, somebody ought to be talking to him when it does. Wendel knew him as a lad. Ask him what to say.',
      ] }, hint: 'Bring Bosun Grue 10 Ship\'s Iron, off any wreck' },
      { objective: { kind: 'talk', npc: 'workshop-pask', lines: [
        'Artifex? He was the apprentice at bench four before me. Ground the first Heliostat mirror right there.',
        'Happiest lad I ever saw. Never asked what it was for. Only ever asked "how". Still only asks "how".',
        'Somebody should ask him "why". When his five are beaten he\'ll open the door. Ask him loudly. With whatever you\'ve got.',
      ] }, hint: 'Ask Wendel Pask, at bench four, about the Prince' },
      { objective: { kind: 'prince', prince: 'artifex' }, hint: 'Face Prince Artifex at the atelier' },
    ],
    complete: [
      'The pawl slipped. Funny thing. I was at my dinner. Mirror went down forty feet onto the cobbles. Ten thousand pieces.',
      'He came out and looked at it for a long time and said, "Oh. That\'s what it\'s like." Then he asked me why. WHY. I told him.',
      'Take this. Crane wages, and a crate off the hook.',
    ],
    reward: { orbs: 16, coins: 150, crate: 'treasure-rare', also: ['good:sea5:6', 'keep:patch:6', 'marks:12', 'xp:seafaring:1200'] },
  },
];
