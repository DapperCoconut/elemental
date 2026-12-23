import { mixC, shadow, stroke } from '../../../../isles/art/IsleArt';
import { isleHusk } from '../../JourneyScript';
import type { JourneyDef, Mob, ScreenDef } from '../../JourneyTypes';
import { fillPts } from '../kit';
import { block, flags, INK, slabOf, STONE } from './art';
import { golem, shoring, tune } from './courts';
import { EARTH_DEAD } from './dead';
import { pour, roped, tugOfWar } from './hills';
import { crane, fuses, sexton } from './quarry';
import { roof, type RoofData } from './roof';
import { diggingChain, gateHall, HALL_WALLS, knocking, slab } from './tomb';

const BEARER = isleHusk('earth', 'bearer'), KNOCKER = isleHusk('earth', 'knocker'), MOLE = isleHusk('earth', 'mole');
const mob = (every: number, cap: number, burst: number, mix: Record<string, number> = {}): Mob => ({ every, cap, burst, mix: { 'jrn-runner': 2, ...mix } });
const over = (d: RoofData & { crane?: boolean }): Record<string, unknown> => d as Record<string, unknown>;
const GIDEON = 'Gideon Flint';

// ── The Sepulchre ────────────────────────────────────────────────────

const gallery: ScreenDef = {
  id: 'earth-dig', area: 'sepulchre', at: { x: 300, y: 330 }, title: 'WALLED IN',
  enter: { x: 492, y: 122 }, exit: { x: 600, y: 705, dir: 's' }, den: { x: 1085, y: 312 },
  data: over({ secs: 52, from: 0.1, jacks: [{ x: 712, y: 318 }], spare: [{ x: 600, y: 580, r: 90 }] }), dark: 0.42, lights: [{ x: 600, y: 560, r: 190 }, { x: 240, y: 330, r: 130 }],
  intro: [{ text: 'The Regent walled up everybody who owed him a stone. This morning he fell off his own tomb. It is still coming down.' }, { who: GIDEON, text: 'I dug out of here once with a spoon. This time I have got YOU. That is better. Slightly.' }],
  steps: [{
    kind: 'script', script: diggingChain, goal: 'Dig out the door. Somebody carry the spoil away',
    say: [{ who: GIDEON, text: 'One digs, one hauls. If the heap gets behind you there is no room to swing, and that is how you get buried twice.' }, { text: 'Dust falls before stone does. The jack holds the roof up, if somebody winds it.' }],
    mob: mob(1250, 9, 2), after: { open: ['spoil'], say: [{ who: GIDEON, text: 'After you. No, really. After you. I will watch the ceiling.' }] },
  }],
  blockers: [{ id: 'spoil', kind: 'custom', rect: { x: 520, y: 604, w: 160, h: 60 } }],
  decor: [{ k: 'pit', x: 188, y: 318 }, { k: 'cell', x: 270, y: 116 }, { k: 'cell', x: 1130, y: 116 }, { k: 'tools', x: 800, y: 580 }, { k: 'candles', x: 385, y: 400 }, { k: 'candles', x: 815, y: 400 }, { k: 'bodies', x: 470, y: 250 }, { k: 'rubble', x: 90, y: 570 }, { k: 'rubble', x: 1120, y: 580 }, { k: 'tithe', x: 1090, y: 480 }],
  notes: [{ x: 300, y: 250, title: 'Scratched on a lid', text: 'DAY 1: They will come back for me. DAY 2: They will. DAY 211: I have named the spider. DAY 212: The spider has moved out.' }],
  crates: [{ x: 480, y: 490 }],
};

const cells: ScreenDef = {
  id: 'earth-knock', area: 'sepulchre', at: { x: 300, y: 900 }, title: 'SOMEBODY IS KNOCKING',
  enter: { x: 600, y: 118 }, exit: { x: 600, y: 705, dir: 's' }, den: { x: 1100, y: 420 },
  walls: [{ kind: 'rect', x: 140, y: 300, w: 400, h: 60 }], clear: [{ x: 800, y: 330 }],
  data: over({ secs: 64, from: 0.15, jacks: [{ x: 660, y: 450 }], loose: 9 }), dark: 0.4, lights: [{ x: 600, y: 640, r: 150 }],
  steps: [{
    kind: 'script', script: knocking, goal: 'Tap a cell, listen, and dig where the answer is loudest',
    say: [{ who: GIDEON, text: 'Shh. There are people in these walls. Knock, and they will knock back. Louder means nearer. Dig the wrong one and you will meet the neighbours.' }],
    mob: mob(1300, 9, 2, { [KNOCKER]: 1.5 }), after: { say: [{ who: GIDEON, text: 'That is everybody who is knocking. I counted. I always count.' }] },
  }],
  decor: [{ k: 'fallenwall', x: 870, y: 330 }, { k: 'candles', x: 560, y: 480 }, { k: 'candles', x: 80, y: 480 }, { k: 'bodies', x: 700, y: 210 }, { k: 'luggage', x: 60, y: 660 }, { k: 'rubble', x: 1130, y: 640 }, { k: 'tools', x: 900, y: 650 }, { k: 'canary', x: 226, y: 640 }],
  notes: [{ x: 1010, y: 640, title: 'The Interment Book', text: 'Short by one stone: one year. Short by two: two years. Short by three: "see Mortar". Under Mortar it says "see Cell".' }],
  crates: [{ x: 850, y: 220 }],
};

const gate: ScreenDef = {
  id: 'earth-slab', area: 'sepulchre', backdrop: gateHall, title: 'THE LAST DOOR BUT ONE', walls: HALL_WALLS,
  enter: { x: 600, y: 112 }, exit: { x: 600, y: 705, dir: 's' }, den: { x: 1050, y: 190 },
  data: over({ secs: 74, from: 0.2, jacks: [{ x: 330, y: 230 }], loose: 10, spare: [{ x: 600, y: 390, r: 150 }] }), dark: 0.36, lights: [{ x: 600, y: 330, r: 220 }, { x: 600, y: 690, r: 200 }, { x: 830, y: 610, r: 110 }, { x: 380, y: 630, r: 110 }],
  steps: [{
    kind: 'script', script: slab, goal: 'Two hold the slab up. The rest wedge it with stone',
    say: [{ who: GIDEON, text: 'Two of you, backs under it, both sides, and LIFT. The rest run through and fetch those blocks. Set them under it. Do not dawdle in the middle.' }, { text: 'Backs give out. Swap before they do.' }],
    mob: mob(1350, 9, 2, { [KNOCKER]: 1 }), after: { say: [{ who: GIDEON, text: 'Fresh air! That is not fresh. That is the old city. But it is AIR.' }] },
  }],
  decor: [{ k: 'candles', x: 440, y: 300 }, { k: 'candles', x: 760, y: 300 }, { k: 'tithe', x: 90, y: 250 }, { k: 'bodies', x: 850, y: 260 }, { k: 'idol', x: 440, y: 500 }, { k: 'rubble', x: 80, y: 520 }],
  notes: [{ x: 480, y: 200, title: 'Pinned to the jamb', text: 'TO WHOM IT MAY CONCERN: I have gone for a walk. Back soon. Do not let the steward sit in my chair. It is dated forty years ago and signed with a crown.' }],
  crates: [{ x: 230, y: 620 }],
};

// ── The Rubble Court ─────────────────────────────────────────────────

const hall: ScreenDef = {
  id: 'earth-prop', area: 'rubble', at: { x: 100, y: 960 }, title: 'THE CITY UNDER THE CITY',
  enter: { x: 1095, y: 112 }, exit: { x: 108, y: 640, dir: 'w' }, den: { x: 160, y: 330 },
  data: over({ secs: 96, from: 0.1, loose: 0 }), dark: 0.34, tint: 0xc8bcae,
  intro: [{ text: 'The Regent buried the old capital because people kept saying it was nicer. He put a ceiling on it. The ceiling is tired.' }],
  steps: [{
    kind: 'script', script: shoring, goal: 'Get a prop under every groan before it gives',
    say: [{ who: GIDEON, text: 'Hear that groan? That is the roof telling you WHERE. Timber, run, wedge. In that order. The ring shows how long you have got.' }],
    mob: mob(1250, 10, 3, { [MOLE]: 1 }), after: { say: [{ who: GIDEON, text: 'Listen. Nothing! Duchess has started singing. We have about a minute.' }] },
  }],
  decor: [{ k: 'idol', x: 640, y: 616 }, { k: 'pots', x: 520, y: 650 }, { k: 'rubble', x: 600, y: 130 }, { k: 'bodies', x: 760, y: 440 }, { k: 'cart', x: 960, y: 200 }, { k: 'chair', x: 300, y: 330 }, { k: 'candles', x: 500, y: 200 }, { k: 'candles', x: 820, y: 200 }],
  notes: [{ x: 600, y: 210, title: 'A street sign, painted over', text: 'It says STREET 9. Under the paint it says LAVENDER HILL. Under that, a child has written "I live here" with an arrow.' }],
  crates: [{ x: 970, y: 640 }, { x: 330, y: 610 }],
};

// ── The Potter's Court ───────────────────────────────────────────────

const kilns: ScreenDef = {
  id: 'earth-golem', area: 'potter', at: { x: 0, y: 300 }, title: 'SOME ASSEMBLY REQUIRED',
  enter: { x: 560, y: 700 }, exit: { x: 1150, y: 630, dir: 'e' }, den: { x: 1040, y: 322 },
  data: over({ name: 'THE MESA', secs: 80, from: 0.1, loose: 9, spare: [{ x: 800, y: 420, r: 130 }] }), tint: 0xe8d4c4,
  intro: [{ who: 'Wenna the thrower', text: 'The road is blocked and I have a golem. In bits. Raw bits. Do you want him or not?' }],
  steps: [{
    kind: 'script', script: golem, goal: 'Fire his limbs till they glow, not till they crack',
    say: [{ who: 'Wenna the thrower', text: 'Clay from my bench, into a kiln. Out when the needle is in the GREEN. Too soon and he sags. Too late and you are sweeping him up.' }],
    mob: mob(1250, 10, 3, { [BEARER]: 0.7 }), after: { open: ['wall'], say: [{ who: 'Wenna the thrower', text: 'He says you are welcome. He did not, he cannot talk, I forgot the mouth. But he would.' }] },
  }],
  blockers: [{ id: 'wall', kind: 'custom', rect: { x: 1084, y: 552, w: 34, h: 108 }, paint: ({ g }, r) => { for (let y = 0; y < 5; y++) block(g, r.x + 17 + (y % 2) * 5, r.y + 28 + y * 21, 58, 40, 0xa8907a, y === 2); slabOf(g, r.x - 14, r.y + 108, 15, 3, 0x9a826c); slabOf(g, r.x + 50, r.y + 104, 18, 8, 0x9a826c); } }],
  decor: [{ k: 'warrior', x: 960, y: 160 }, { k: 'warrior', x: 1010, y: 160 }, { k: 'warrior', x: 1060, y: 160 }, { k: 'pots', x: 470, y: 330 }, { k: 'pots', x: 300, y: 620 }, { k: 'smoke', x: 180, y: 90 }, { k: 'smoke', x: 580, y: 90 }, { k: 'bodies', x: 520, y: 560 }],
  notes: [{ x: 430, y: 520, title: 'Order form, one army', text: '400 soldiers, clay, life size, NOT SMILING. A later hand: "Batch 9 are smiling." A later hand: "Leave them. I like them."' }],
  crates: [{ x: 640, y: 330 }],
};

// ── The Geode Court ──────────────────────────────────────────────────

const chimes: ScreenDef = {
  id: 'earth-tune', area: 'geode', at: { x: 600, y: 500 }, title: 'IT WANTS ITS TUNE BACK',
  enter: { x: 60, y: 320 }, exit: { x: 600, y: 700, dir: 's' }, den: { x: 1050, y: 590 },
  data: over({ name: 'THE GEODE', secs: 58, from: 0.2, loose: 9, jacks: [{ x: 180, y: 400 }, { x: 1010, y: 410 }], spare: [{ x: 600, y: 470, r: 70 }] }), dark: 0.28,
  steps: [{
    kind: 'script', script: tune, goal: 'Watch the crystal play. Then play it back',
    say: [{ who: GIDEON, text: 'The gate here opens to a tune, and nobody alive knows it. IT knows it. Watch, and give it back. Every shape is a note.' }],
    mob: mob(1350, 10, 3, { [KNOCKER]: 1.5 }), after: { say: [{ who: GIDEON, text: 'Duchess has gone quite pink. She used to be yellow. It is the light. It is probably the light.' }] },
  }],
  decor: [{ k: 'shards', x: 80, y: 560 }, { k: 'shards', x: 1130, y: 560 }, { k: 'shards', x: 1040, y: 160 }, { k: 'bodies', x: 700, y: 560 }, { k: 'luggage', x: 340, y: 590 }, { k: 'canary', x: 690, y: 330 }],
  notes: [{ x: 480, y: 560, title: 'Lesson card, grade one', text: 'Strike gently. Do not hum along, it finds that rude. If it repeats itself, so must you. If it sighs, go home.' }],
  crates: [{ x: 960, y: 200 }],
};

// ── The Forge Court ──────────────────────────────────────────────────

const foundry: ScreenDef = {
  id: 'earth-pour', area: 'forge', at: { x: 400, y: 700 }, title: 'ONE LAST CASTING',
  enter: { x: 800, y: 112 }, exit: { x: 280, y: 700, dir: 's' }, den: { x: 450, y: 180 },
  data: over({ name: 'THE MESA', secs: 70, from: 0.15, loose: 9, jacks: [{ x: 300, y: 300 }], spare: [{ x: 420, y: 505, r: 110 }] }), dark: 0.3, tint: 0xd8c0b4,
  intro: [{ who: 'Brannoc, pourmaster', text: 'The big crane at Quarrymouth has lost its hook. No hook, no loading. No loading, no boat. So: we make a hook.' }],
  steps: [{
    kind: 'script', script: pour, goal: 'Turn the gates so the metal reaches the mould',
    say: [{ who: 'Brannoc, pourmaster', text: 'Black slugs block the runners. Set the gates for the way that is clear, THEN knock out my tap. It does not wait for you to think.' }],
    mob: mob(1250, 10, 3, { [MOLE]: 1, [BEARER]: 0.6 }), after: { say: [{ who: 'Brannoc, pourmaster', text: 'I will send her on by the ore road, she weighs more than all of you. Go by the sand. Hold hands.' }] },
  }],
  decor: [{ k: 'tools', x: 600, y: 250 }, { k: 'smoke', x: 1150, y: 200, s: 1.3 }, { k: 'smoke', x: 420, y: 60 }, { k: 'bodies', x: 640, y: 420 }, { k: 'rubble', x: 1100, y: 160 }, { k: 'scorch', x: 700, y: 640 }],
  notes: [{ x: 640, y: 210, title: 'Safety notice', text: 'DAYS SINCE SOMEBODY LEANED ON THE CRUCIBLE. The number is a hook, and there is no card on it, and the hook has melted.' }],
  crates: [{ x: 640, y: 660 }],
};

// ── The Dunesea Court ────────────────────────────────────────────────

const storm: ScreenDef = {
  id: 'earth-rope', area: 'dunesea', at: { x: 600, y: 0 }, title: 'HOLD HANDS',
  enter: { x: 600, y: 140 }, exit: { x: 600, y: 705, dir: 's' }, den: { x: 1070, y: 330 },
  data: over({ still: true }), tint: 0xe8c890,
  intro: [{ text: 'Nothing overhead at last. Just the desert, going sideways.' }],
  steps: [{
    kind: 'script', script: roped, goal: 'Follow the compass, cairn to cairn. Stay on the rope',
    say: [{ who: GIDEON, text: 'One compass. Whoever has it leads. Everybody else hangs on to them. Let go in a gust and I will see you in the spring.' }, { text: 'Hold E when it gusts.' }],
    mob: mob(1500, 8, 2, { [MOLE]: 1.6 }), after: { say: [{ who: GIDEON, text: 'Everybody here? Count off. I will be one. Duchess is two. Good. I have sand in my collar till I die.' }] },
  }],
  decor: [{ k: 'idol', x: 240, y: 480 }, { k: 'bones', x: 1010, y: 640 }, { k: 'bones', x: 400, y: 250 }, { k: 'pots', x: 660, y: 420 }, { k: 'wreck', x: 1100, y: 220 }],
  notes: [{ x: 690, y: 560, title: 'A postcard, bleached', text: 'Weather lovely. Saw a mirage of a bakery. Went in. Bought a roll. Still not sure about any of it. Wish you were here, or that I was.' }],
  crates: [{ x: 640, y: 320 }],
};

// ── The Stonehold Court ──────────────────────────────────────────────

const pull: ScreenDef = {
  id: 'earth-tug', area: 'stonehold', at: { x: 600, y: 500 }, title: 'A STONE IN THE ROAD',
  enter: { x: 600, y: 120 }, exit: { x: 1150, y: 345, dir: 'e' }, den: { x: 960, y: 600 },
  data: over({ name: 'THE MESA', secs: 78, from: 0.15, loose: 10, spare: [{ x: 330, y: 360, r: 60 }] }),
  intro: [{ who: 'Cobb, road-master', text: 'That is Prince Bould\'s rolling stone. It rolled as far as the only road out and it stopped. I have a rope on it. So have THEY.' }],
  steps: [{
    kind: 'script', script: tugOfWar, goal: 'Out-pull them! Bodies on your end, fewer on theirs',
    say: [{ who: 'Cobb, road-master', text: 'Hands on, and PULL! It is only counting: more of us than of them. If there are more of them, go and make there be fewer.' }],
    mob: mob(1200, 10, 3, { [KNOCKER]: 0.6 }), after: { open: ['stone'], say: [{ who: 'Cobb, road-master', text: 'It rolls! Look at it go! …That was my house. Still. Look at it go.' }] },
  }],
  blockers: [{ id: 'stone', kind: 'custom', rect: { x: 1076, y: 296, w: 60, h: 100 } }],
  decor: [{ k: 'tithe', x: 170, y: 560 }, { k: 'bodies', x: 620, y: 520 }, { k: 'rubble', x: 1130, y: 450 }, { k: 'cart', x: 180, y: 170 }, { k: 'tools', x: 560, y: 620 }, { k: 'flagpole', x: 1060, y: 170 }],
  notes: [{ x: 330, y: 200, title: 'Road rules, Stonehold', text: '1. The stone has right of way. 2. The stone does not signal. 3. If you can read this you are in the road.' }],
  crates: [{ x: 640, y: 180 }, { x: 330, y: 600 }],
};

const graves: ScreenDef = {
  id: 'earth-sexton', area: 'stonehold', at: { x: 500, y: 900 }, title: 'THE SEXTON',
  enter: { x: 660, y: 112 }, exit: { x: 660, y: 700, dir: 's' }, den: { x: 780, y: 540 },
  walls: [{ kind: 'rect', x: 1130, y: 220, w: 70, h: 330 }],
  data: over({ still: true }), dark: 0.24, tint: 0xb8b0c0,
  steps: [{
    kind: 'script', script: sexton, goal: 'Get him to charge into one of his own graves',
    say: [{ who: GIDEON, text: 'That is the Sexton. He dug for the Regent. He dug MY hole. He will dig one for you, right where you are standing.' }, { text: 'Stand so an open grave is between you, and let him come.' }],
    mob: mob(2300, 6, 0), after: { say: [{ who: GIDEON, text: 'HERE LIES THE SEXTON. That will do. No date. He was always bad with dates.' }] },
  }],
  decor: [{ k: 'stones', x: 420, y: 200 }, { k: 'stones', x: 1020, y: 180 }, { k: 'stones', x: 400, y: 640 }, { k: 'candles', x: 560, y: 180 }, { k: 'candles', x: 800, y: 660 }, { k: 'cross', x: 860, y: 170 }, { k: 'tools', x: 1050, y: 640 }],
  crates: [{ x: 420, y: 480 }, { x: 860, y: 400 }],
};

// ── Quarrymouth ──────────────────────────────────────────────────────

const face: ScreenDef = {
  id: 'earth-fuse', area: 'quarrymouth', at: { x: 700, y: 200 }, title: 'THREE FUSES, ONE BANG',
  enter: { x: 600, y: 172 }, exit: { x: 600, y: 712, dir: 's' }, den: { x: 1010, y: 260 },
  data: over({ name: 'THE CLIFF', secs: 88, from: 0.15, loose: 9, spare: [{ x: 600, y: 600, r: 80 }] }),
  intro: [{ text: 'The steps down to the quay are under half the quarry. Luckily this is a quarry. There is a shed for that.' }],
  steps: [{
    kind: 'script', script: fuses, goal: 'Pack three holes, then make them all go at ONCE',
    say: [{ who: GIDEON, text: 'Three kegs, three holes. The fuses are all different lengths, because I cut them, and I was in a hurry.' }, { text: 'Longest first. When it is burnt down to the length of the next, light that one.' }],
    mob: mob(1250, 10, 3, { [BEARER]: 0.8, [MOLE]: 0.8 }), after: { open: ['fall'], say: [{ who: GIDEON, text: 'Now THAT is a door. Is that the sea? It is bigger than I remember.' }] },
  }],
  blockers: [{ id: 'fall', kind: 'custom', rect: { x: 536, y: 656, w: 128, h: 72 } }],
  decor: [{ k: 'tithe', x: 1100, y: 480 }, { k: 'tools', x: 190, y: 300 }, { k: 'rubble', x: 80, y: 600 }, { k: 'bodies', x: 740, y: 440 }, { k: 'cart', x: 880, y: 330 }, { k: 'rubble', x: 1120, y: 620 }],
  notes: [{ x: 410, y: 400, title: 'Blasting log', text: 'Mon: bang. Tue: bang. Wed: no bang. Thu: went to see why there was no bang. Fri: (different handwriting) bang.' }],
  crates: [{ x: 720, y: 220 }, { x: 330, y: 440 }],
};

const quay: ScreenDef = {
  id: 'earth-crane', area: 'quarrymouth', at: { x: 600, y: 700 }, title: 'EMPTY, SHE ROLLS OVER',
  enter: { x: 700, y: 248 }, exit: { x: 540, y: 556, dir: 's', r: 56 }, den: { x: 190, y: 300 },
  walls: [{ kind: 'circle', x: 620, y: 470, r: 24 }],
  data: over({ name: 'THE CLIFF', secs: 95, from: 0.1, loose: 11, crane: true, spare: [{ x: 620, y: 470, r: 150 }] }),
  intro: [{ who: 'Marl, bargewoman', text: 'I can take the lot of you. But the Heavy Heart was built to carry stone. Empty, she rolls over. So: stone first, THEN people.' }],
  steps: [{
    kind: 'script', script: crane, goal: 'Swing stone onto the barge. Both ends, evenly',
    say: [{ who: 'Marl, bargewoman', text: 'Take the tail-rope and WALK her round. One of you on the hook, one on the brake. Bow, stern, bow, stern!' }, { who: GIDEON, text: 'And if something big turns up: you are holding a large stone.' }],
    mob: mob(1250, 11, 3, { [KNOCKER]: 1, [MOLE]: 1 }),
    after: { say: [{ who: 'Marl, bargewoman', text: 'She sits! She SITS! All aboard, find a stone, sit on it!' }, { who: GIDEON, text: 'Come on, Duchess. No. You go first. I want to look at the sky a minute.' }] },
  }],
  decor: [{ k: 'tithe', x: 1080, y: 340 }, { k: 'tithe', x: 330, y: 250 }, { k: 'bodies', x: 480, y: 260 }, { k: 'canary', x: 800, y: 560 }, { k: 'luggage', x: 420, y: 560 }, { k: 'rubble', x: 80, y: 260 }],
  crates: [{ x: 560, y: 270 }, { x: 860, y: 560 }],
};

/** Set dressing only this isle has. */
const decor: NonNullable<JourneyDef['decor']> = {
  cell: { live: true, paint: (g, d, _r, t) => { // Somebody still in. They are fine. They have been looking at that wall for years.
    const { x, y } = d; g.fillStyle(INK, 1); g.fillRoundedRect(x - 34, y - 42, 68, 50, 3); for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) { const x0 = Math.max(x - 31, x - 31 + k * 21 - (r % 2 ? 7 : 0)), x1 = Math.min(x + 31, x - 11 + k * 21 - (r % 2 ? 7 : 0)); g.fillStyle((r + k) % 2 ? 0x8a7c68 : 0x988a74, 1); g.fillRect(x0, y - 39 + r * 11.5, x1 - x0, 10); }
    g.fillStyle(0x060403, 1); g.fillRoundedRect(x - 15, y - 30, 30, 12, 3); const b = Math.sin(t * 1.7 + x) > 0.95 ? 0.15 : 1, l = Math.sin(t * 0.6 + x) * 2.5; for (const q of [-6, 6]) { g.fillStyle(0xf4e8c8, 1); g.fillEllipse(x + q, y - 24, 9, 9 * b); g.fillStyle(0x14100c, 1); g.fillCircle(x + q + l, y - 24, 2.2 * b); }
    g.fillStyle(0x8a2a1a, 1); g.fillCircle(x + 22, y - 2, 4); g.lineStyle(1.5, 0x3a322a, 0.8); for (let i = 0; i < 9; i++) g.lineBetween(x - 28 + i * 4, y - 6, x - 28 + i * 4, y + 2);
  } },
  pit: { paint: (g, d, r) => { for (let i = 0; i < 12; i++) { const a = i * 0.524; slabOf(g, d.x + Math.cos(a) * 45, d.y + Math.sin(a) * 24, 10 + r() * 5, i, 0x8a7a64); } g.fillStyle(INK, 1); g.fillEllipse(d.x, d.y, 82, 40); g.fillStyle(0x3a2e24, 1); g.fillEllipse(d.x, d.y - 1, 76, 35); g.fillStyle(0x040302, 1); g.fillEllipse(d.x, d.y + 4, 66, 26); stroke(g, [{ x: d.x - 30, y: d.y - 26 }, { x: d.x - 24, y: d.y + 8 }], 4, 0x8a6238); stroke(g, [{ x: d.x - 16, y: d.y - 28 }, { x: d.x - 10, y: d.y + 9 }], 4, 0x8a6238); for (let i = 0; i < 3; i++) stroke(g, [{ x: d.x - 28 + i * 2, y: d.y - 18 + i * 9 }, { x: d.x - 14 + i * 2, y: d.y - 19 + i * 9 }], 3, 0xb88a54); } },
  tithe: { paint: (g, d, r) => { shadow(g, d.x, d.y + 6, 60); for (const [dx, dy] of [[-28, 0], [22, 2], [-4, -24]]) block(g, d.x + dx, d.y + dy + 6, 46, 34, mixC(0xb0a08a, 0x000000, r() * 0.12)); stroke(g, [{ x: d.x - 26, y: d.y - 50 }, { x: d.x + 20, y: d.y - 50 }, { x: d.x + 24, y: d.y - 24 }], 3, 0x8a6a40); g.fillStyle(0xf0e4c4, 1); g.fillRect(d.x + 14, d.y - 26, 18, 13); g.lineStyle(1.5, 0x8a2a1a, 1); g.lineBetween(d.x + 17, d.y - 22, d.x + 29, d.y - 22); g.lineBetween(d.x + 17, d.y - 18, d.x + 25, d.y - 18); } },
  tools: { paint: (g, d) => { const { x, y } = d; g.fillStyle(0x0a0604, 0.35); g.fillEllipse(x, y + 6, 78, 20); stroke(g, [{ x: x - 32, y: y + 6 }, { x: x + 14, y: y - 14 }], 8, INK); stroke(g, [{ x: x - 32, y: y + 6 }, { x: x + 14, y: y - 14 }], 4.5, 0xa87846); stroke(g, [{ x: x + 2, y: y - 30 }, { x: x + 17, y: y - 15 }, { x: x + 25, y: y + 4 }], 10, INK); stroke(g, [{ x: x + 2, y: y - 30 }, { x: x + 17, y: y - 15 }, { x: x + 25, y: y + 4 }], 5.5, 0x9aa0a8); stroke(g, [{ x: x + 34, y: y - 22 }, { x: x - 4, y: y + 10 }], 7, INK); stroke(g, [{ x: x + 34, y: y - 22 }, { x: x - 4, y: y + 10 }], 4, 0xb88a54); fillPts(g, [{ x: x - 2, y: y + 2 }, { x: x + 8, y: y + 14 }, { x: x - 12, y: y + 24 }, { x: x - 18, y: y + 14 }], INK, 1); fillPts(g, [{ x: x - 3, y: y + 5 }, { x: x + 4, y: y + 13 }, { x: x - 11, y: y + 20 }, { x: x - 14, y: y + 14 }], 0x9aa0a8, 1); } },
  canary: { live: true, paint: (g, d, _r, t) => { // The Duchess, on watch.
    const x = d.x, y = d.y, hop = Math.max(0, Math.sin(t * 2.3 + x)) * 4, look = Math.sin(t * 0.9 + x) > 0 ? 1 : -1; shadow(g, x, y + 4, 26); g.fillStyle(INK, 1); g.fillRoundedRect(x - 18, y - 4, 36, 9, 3); g.fillStyle(0xc89a40, 1); g.fillRoundedRect(x - 16, y - 3, 32, 5, 2);
    g.fillStyle(INK, 1); g.fillCircle(x, y - 15 - hop, 10); g.fillStyle(0xffd83a, 1); g.fillCircle(x, y - 15 - hop, 8); g.fillStyle(0xfff0a0, 1); g.fillEllipse(x - 2, y - 18 - hop, 7, 5); g.fillStyle(0xf08a2a, 1); g.fillTriangle(x + look * 7, y - 18 - hop, x + look * 7, y - 13 - hop, x + look * 13, y - 15 - hop); g.fillStyle(0xffffff, 1); g.fillCircle(x + look * 3, y - 17 - hop, 3); g.fillStyle(0x14100c, 1); g.fillCircle(x + look * 3.8, y - 17 - hop, 1.6); g.fillStyle(0xe0b020, 1); g.fillEllipse(x - look * 5, y - 13 - hop, 8, 6);
    g.lineStyle(2, 0xe8b850, 1); for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x + i * 7.5, y - 3); g.lineTo(x + i * 7.5, y - 28); g.lineTo(x + i * 2, y - 39); g.strokePath(); } g.strokeEllipse(x, y - 28, 31, 7); g.strokeCircle(x, y - 43, 4);
  } },
  fallenwall: { paint: (g, d, r) => { // The gallery's middle wall, lying down.
    flags(g, d.x - 330, d.y - 42, 660, 84, 0x6a604e, r, 88, 42); for (let i = 0; i < 34; i++) { const x = d.x - 322 + r() * 636, y = d.y - 30 + r() * 62, w = 20 + r() * 20; g.fillStyle(0x0c0806, 0.35); g.fillEllipse(x, y + 7, w * 1.4, 10); if (r() < 0.6) { g.fillStyle(INK, 1); g.fillRect(x - w / 2 - 2, y - 8, w + 4, 15); g.fillStyle(mixC(0x8e806a, 0x000000, r() * 0.2), 1); g.fillRect(x - w / 2, y - 6, w, 11); g.fillStyle(0xb4a68c, 0.8); g.fillRect(x - w / 2, y - 6, w, 3); } else slabOf(g, x, y, 7 + r() * 5, i, 0x8a7c66); }
    for (const dy of [-46, 44]) for (let i = 0; i < 12; i++) slabOf(g, d.x - 320 + i * 58 + r() * 20, d.y + dy + r() * 8, 8 + r() * 7, i + dy, 0x7a6e5a);
  } },
  pots: { paint: (g, d, r) => { for (const [dx, dy, s, c] of [[-26, 0, 1, 0xc8683c], [4, -10, 1.25, 0x5a8a8a], [30, 4, 0.85, 0xd89a5a]] as const) { const x = d.x + dx, y = d.y + dy; shadow(g, x, y + 14 * s, 22 * s); g.fillStyle(INK, 1); g.fillEllipse(x, y, 34 * s, 38 * s); g.fillRoundedRect(x - 11 * s, y - 27 * s, 22 * s, 14 * s, 3); g.fillStyle(mixC(c, 0x000000, 0.2), 1); g.fillEllipse(x, y, 28 * s, 32 * s); g.fillStyle(c, 1); g.fillEllipse(x - 2 * s, y - 2 * s, 22 * s, 26 * s); g.fillRoundedRect(x - 8 * s, y - 24 * s, 16 * s, 10 * s, 2); g.fillStyle(0x14100c, 1); g.fillEllipse(x, y - 24 * s, 15 * s, 5 * s); g.fillStyle(mixC(c, 0xffffff, 0.45), 0.9); g.fillEllipse(x - 7 * s, y - 6 * s, 5 * s, 13 * s); g.lineStyle(2, mixC(c, 0xffffff, 0.35), 1); g.lineBetween(x - 11 * s, y + 5 * s, x + 11 * s, y + 5 * s); if (r() < 0.45) { g.fillStyle(0x2a1a12, 1); g.fillCircle(x - 4 * s, y - 1, 2); g.fillCircle(x + 5 * s, y - 1, 2); g.lineStyle(1.5, 0x2a1a12, 1); g.beginPath(); g.arc(x + 0.5, y + 2, 4, 0.3, 2.8); g.strokePath(); } } } },
  warrior: { paint: (g, d) => { // Batch 9.
    const x = d.x, y = d.y, c = 0xc07a54, lo = 0x8a4e34; shadow(g, x, y + 20, 34); for (const s of [-1, 1]) { g.fillStyle(INK, 1); g.fillCircle(x + s * 8, y + 16, 8); g.fillStyle(lo, 1); g.fillCircle(x + s * 8, y + 16, 5.5); } g.fillStyle(INK, 1); g.fillCircle(x, y, 20); g.fillStyle(lo, 1); g.fillCircle(x, y, 17.5); g.fillStyle(c, 1); g.fillCircle(x - 1, y - 2, 15); g.fillStyle(0xe0a07a, 1); g.fillEllipse(x - 5, y - 9, 14, 8); for (let i = -2; i <= 2; i++) { g.fillStyle(lo, 1); g.fillRect(x + i * 6 - 2, y + 5, 4, 8); }
    g.fillStyle(INK, 1); g.fillEllipse(x, y - 19, 18, 12); g.fillStyle(c, 1); g.fillEllipse(x, y - 19, 13, 8); for (const s of [-6, 6]) { g.fillStyle(INK, 1); g.fillCircle(x + s, y - 3, 3.4); } g.lineStyle(2, INK, 1); g.beginPath(); g.arc(x, y + 1, 6, 0.3, 2.8); g.strokePath(); stroke(g, [{ x: x + 23, y: y + 20 }, { x: x + 23, y: y - 34 }], 5, INK); stroke(g, [{ x: x + 23, y: y + 20 }, { x: x + 23, y: y - 34 }], 2.5, c); g.fillStyle(INK, 1); g.fillTriangle(x + 16, y - 32, x + 30, y - 32, x + 23, y - 50); g.fillStyle(0xe0a07a, 1); g.fillTriangle(x + 19, y - 34, x + 27, y - 34, x + 23, y - 45); g.fillStyle(INK, 1); g.fillCircle(x + 22, y + 2, 7); g.fillStyle(c, 1); g.fillCircle(x + 22, y + 2, 4.5);
  } },
  shards: { live: true, paint: (g, d, _r, t) => { const C = [0xc88aff, 0xff8ac8, 0x8ac8ff, 0xa87aff]; shadow(g, d.x, d.y + 6, 56); for (let i = 0; i < 6; i++) { const x = d.x + (i - 2.5) * 13, h = 22 + ((i * 37 + d.x) % 34), l = (i - 2.5) * 5, w = 8, c = C[i % 4], k = Math.max(0, Math.sin(t * 1.6 + i * 1.3 + d.x)); fillPts(g, [{ x: x - w - 2, y: d.y + 8 }, { x: x - w + l - 1, y: d.y - h + 8 }, { x: x + l, y: d.y - h - 6 }, { x: x + w + l + 2, y: d.y - h + 8 }, { x: x + w + 2, y: d.y + 8 }], 0x160c20, 1); fillPts(g, [{ x: x - w, y: d.y + 6 }, { x: x - w + l, y: d.y - h + 9 }, { x: x + l, y: d.y - h - 2 }, { x: x + w + l, y: d.y - h + 9 }, { x: x + w, y: d.y + 6 }], mixC(c, 0x201030, 0.25), 1); fillPts(g, [{ x: x - w + 2, y: d.y + 4 }, { x: x - w + l + 2, y: d.y - h + 10 }, { x: x + l - 1, y: d.y - h + 1 }, { x: x - 1, y: d.y + 4 }], mixC(c, 0xffffff, 0.35 + k * 0.4), 0.9); } } },
  idol: { paint: (g, d) => { // The Old King, to the eyebrows in his own capital.
    const { x, y } = d; shadow(g, x, y + 16, 90); g.fillStyle(INK, 1); g.fillEllipse(x, y - 6, 100, 76); g.fillStyle(0x7e725e, 1); g.fillEllipse(x, y - 7, 93, 69); g.fillStyle(0x9c8e76, 1); g.fillEllipse(x - 7, y - 14, 74, 48); for (const s of [-19, 19]) { g.fillStyle(INK, 1); g.fillEllipse(x + s, y - 12, 25, 21); g.fillStyle(0xb8aa90, 1); g.fillEllipse(x + s, y - 11, 19, 15); g.fillStyle(0x3a3226, 1); g.fillCircle(x + s + 2, y - 10, 5); stroke(g, [{ x: x + s - 14, y: y - 25 }, { x: x + s + 12, y: y - 27 }], 5, 0x5a5040); } fillPts(g, [{ x: x - 44, y: y - 30 }, { x: x - 38, y: y - 58 }, { x: x - 22, y: y - 41 }, { x: x - 2, y: y - 64 }, { x: x + 16, y: y - 42 }, { x: x + 28, y: y - 50 }, { x: x + 42, y: y - 28 }, { x: x, y: y - 42 }], INK, 1); fillPts(g, [{ x: x - 40, y: y - 34 }, { x: x - 36, y: y - 52 }, { x: x - 22, y: y - 37 }, { x: x - 2, y: y - 58 }, { x: x + 15, y: y - 38 }, { x: x + 27, y: y - 45 }, { x: x + 37, y: y - 32 }, { x, y: y - 45 }], 0xb09a5a, 1); g.lineStyle(2.5, 0x3a3226, 0.8); g.lineBetween(x + 20, y - 38, x + 8, y - 20); g.lineBetween(x + 8, y - 20, x + 14, y - 4); for (let i = 0; i < 9; i++) slabOf(g, x - 52 + i * 13, y + 16 + Math.sin(i * 2) * 6, 10 + (i % 3) * 3, i, STONE);
  } },
  bones: { paint: (g, d) => { const { x, y } = d; shadow(g, x, y + 8, 74); for (let i = 0; i < 5; i++) { const q = x - 40 + i * 19; g.lineStyle(9, INK, 1); g.beginPath(); g.arc(q, y + 8, 27 - i * 2, 3.5, 5.6); g.strokePath(); g.lineStyle(5, 0xe8dcc0, 1); g.beginPath(); g.arc(q, y + 8, 27 - i * 2, 3.5, 5.6); g.strokePath(); } g.fillStyle(INK, 1); g.fillEllipse(x + 58, y, 42, 32); g.fillStyle(0xf0e6cc, 1); g.fillEllipse(x + 58, y - 1, 36, 26); g.fillStyle(0x2a1e14, 1); g.fillCircle(x + 54, y - 4, 5); g.fillCircle(x + 68, y - 3, 4); for (let i = 0; i < 4; i++) { g.fillStyle(0xffffff, 1); g.fillRect(x + 48 + i * 7, y + 8, 4, 6); } } },
  stones: { paint: (g, d, r) => { // Nobody has been to see these.
    for (const [dx, dy, h, a] of [[-40, 0, 40, -4], [2, -8, 50, 3], [42, 4, 34, 6]]) { const x = d.x + dx, y = d.y + dy; g.fillStyle(0x0a0604, 0.4); g.fillEllipse(x, y + 4, 46, 14); g.fillStyle(0x5a4630, 1); g.fillEllipse(x, y + 14, 38, 20); fillPts(g, [{ x: x - 17, y: y + 4 }, { x: x - 17 + a, y: y - h + 10 }, { x: x - 9 + a, y: y - h }, { x: x + 9 + a, y: y - h }, { x: x + 17 + a, y: y - h + 10 }, { x: x + 17, y: y + 4 }], INK, 1); fillPts(g, [{ x: x - 14, y: y + 2 }, { x: x - 14 + a, y: y - h + 11 }, { x: x - 8 + a, y: y - h + 3 }, { x: x + 8 + a, y: y - h + 3 }, { x: x + 14 + a, y: y - h + 11 }, { x: x + 14, y: y + 2 }], 0x86827a, 1); fillPts(g, [{ x: x - 11, y: y }, { x: x - 11 + a, y: y - h + 12 }, { x: x - 6 + a, y: y - h + 6 }, { x: x - 5, y }], 0xb0aca2, 1); g.lineStyle(2, 0x3e3a34, 1); g.lineBetween(x - 4 + a * 0.6, y - h * 0.62, x + 9 + a * 0.6, y - h * 0.62); g.lineBetween(x - 4 + a * 0.4, y - h * 0.42, x + 7 + a * 0.4, y - h * 0.42); if (r() < 0.6) { g.fillStyle(0xe87a5a, 1); g.fillCircle(x + 10, y + 7, 3); g.fillStyle(0xf0d060, 1); g.fillCircle(x + 15, y + 9, 3); } }
  } },
};

export const EARTH_JOURNEY: JourneyDef = {
  isle: 'earth',
  name: 'Bedrock Hold',
  tagline: 'Dig out of the tomb, before it finishes falling in',
  threat: 'THE ROOF: every bang and every minute brings it nearer. Dust falls first. Then the rest of it',
  rating: 3,
  color: 0xb88a4a,
  kin: ['earth', 'crystal', 'clay', 'dune', 'metal', 'ruin'],
  rule: roof,
  husks: EARTH_DEAD,
  decor,
  leave: 'FIND A STONE AND SIT ON IT',
  mood: { motes: [0xe0c89a, 0xb09870], fall: 1.4, sway: 34, count: 64, edge: [0x140c08, 0x3a2614], soot: 0.4 },
  prologue: [
    'Regent Gravane buried everything he could not rule. Books. Streets. You.',
    'Then somebody pulled the wrong stone out of the Regent.',
    'There is a barge at Quarrymouth. You are eleven floors under it, and so is the ceiling.',
  ],
  epilogue: [
    'The Heavy Heart goes out so low that the gulls walk aboard.',
    'Behind her the Hold sits down, slowly, like somebody who has been on their feet for forty years.',
    'Gideon has let the Duchess out of her cage. She flew once round the mast, and got back in, and shut the door.',
  ],
  sections: [
    { id: 'sepulchre', name: 'The Sepulchre', element: 'earth', screens: [gallery, cells, gate] },
    { id: 'rubble', name: 'The Rubble Court', element: 'ruin', screens: [hall] },
    { id: 'potter', name: "The Potter's Court", element: 'clay', screens: [kilns] },
    { id: 'geode', name: 'The Geode Court', element: 'crystal', screens: [chimes] },
    { id: 'forge', name: 'The Forge Court', element: 'metal', screens: [foundry] },
    { id: 'dunesea', name: 'The Dunesea Court', element: 'dune', screens: [storm] },
    { id: 'stonehold', name: 'The Stonehold Court', element: 'earth', screens: [pull, graves] },
    { id: 'quarrymouth', name: 'Quarrymouth', element: 'earth', screens: [face, quay] },
  ],
};
