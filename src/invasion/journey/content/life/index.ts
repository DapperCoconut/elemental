import { mixC, shadow } from '../../../../isles/art/IsleArt';
import { isleHusk } from '../../JourneyScript';
import type { JourneyDef, Mob, ScreenDef } from '../../JourneyTypes';
import { bee, INK, leaf, LEAF, rose, tangle, vine, creep } from './art';
import { GARDENER, LIFE_DEAD } from './dead';
import { burnLine, graft, mother, queen } from './gardens';
import { maze, prune } from './palace';
import { boneGate, sugar } from './roads';
import { BURR, root, type RootData } from './root';
import { hare, mouths, timber } from './wilds';

const HOUND = isleHusk('life', 'hound');
const mob = (every: number, cap: number, burst: number, mix: Record<string, number> = {}): Mob => ({ every, cap, burst, mix: { 'jrn-runner': 2, [BURR]: 2, ...mix } });
/** Where the smudge-pots stand. */
const smoke = (...pots: [number, number][]): Record<string, unknown> => ({ pots: pots.map(([x, y]) => ({ x, y })) }) satisfies RootData as Record<string, unknown>;
const WEN = 'Wendeline Burrows';

// ── The Glasshouse ───────────────────────────────────────────────────

const nursery: ScreenDef = {
  id: 'life-nursery', area: 'glasshouse', at: { x: 300, y: 330 }, title: 'THE NURSERY',
  enter: { x: 600, y: 110 }, exit: { x: 600, y: 700, dir: 's' }, den: { x: 1080, y: 600 },
  data: smoke([170, 600]),
  intro: [{ text: 'The Empress is dead, and nobody has pruned anything since. It has noticed.' }, { who: WEN, text: 'Hello, dears. Burrows. I keep bees. If one of those things bites you, mind, it PLANTS something.' }],
  steps: [{
    kind: 'script', script: prune, goal: 'Cut every root before the first one grows back',
    say: [{ who: WEN, text: 'It drinks through its roots. One cut and it just knits. Cut the lot together and it starves.' }, { text: 'Seeds: top left. Stand in the smoke to burn them back. Fill up, and you take root.' }],
    mob: mob(1250, 10, 3), after: { open: ['heart'], say: [{ who: WEN, text: 'There. Wilted like a lettuce. I have wanted to do that for thirty years.' }] },
  }],
  blockers: [{ id: 'heart', kind: 'custom', rect: { x: 516, y: 664, w: 168, h: 48 }, paint: () => { /* `prune` draws it. */ } }],
  decor: [{ k: 'pots', x: 90, y: 150 }, { k: 'pots', x: 1110, y: 140 }, { k: 'thicket', x: 70, y: 420 }, { k: 'thicket', x: 1140, y: 440 }, { k: 'petals', x: 430, y: 230 }, { k: 'petals', x: 780, y: 610 }, { k: 'bodies', x: 960, y: 200 }],
  notes: [{ x: 740, y: 170, title: 'The Pruning List', text: 'Forty names, each with a shape beside it. Swan. Swan. Urn. Swan. The last is only "Tuesday\'s", and a drawing of somebody waving.' }],
  crates: [{ x: 1080, y: 230 }],
};

const topiary: ScreenDef = {
  id: 'life-maze', area: 'glasshouse', at: { x: 300, y: 1000 }, title: 'THE TOPIARY WALK',
  enter: { x: 110, y: 170 }, exit: { x: 600, y: 700, dir: 's' }, den: { x: 480, y: 160 },
  data: smoke([900, 170], [470, 380]),
  walls: [{ kind: 'rect', x: 540, y: 260, w: 120, h: 40 }, { kind: 'rect', x: 540, y: 460, w: 120, h: 40 }],
  steps: [{
    kind: 'script', script: maze, goal: 'Hold each hedge open until everybody is through',
    say: [{ who: WEN, text: 'The hedge only opens while somebody hangs on the bell-rope. There is a rope each side. Think about that.' }, { text: 'Hold the near rope. The others go through. Then somebody holds the far one for you.' }],
    mob: mob(1350, 9, 2), after: { say: [{ who: WEN, text: 'Those were people, you know. They leaned out of our way. Did you see? They leaned.' }] },
  }],
  decor: [{ k: 'petals', x: 250, y: 200 }, { k: 'petals', x: 960, y: 370 }, { k: 'pots', x: 1130, y: 600 }, { k: 'petals', x: 760, y: 600 }, { k: 'thicket', x: 1010, y: 610 }],
  notes: [{ x: 440, y: 600, title: 'A bell-puller\'s card', text: 'ONE RING: EAST. TWO RINGS: FURTHER EAST. Under it, in pencil: they know the tune by now. They like the slow one.' }],
  crates: [{ x: 790, y: 380 }, { x: 860, y: 600 }],
};

// ── The Spore Court ──────────────────────────────────────────────────

const spore: ScreenDef = {
  id: 'life-mouths', area: 'spore', at: { x: 620, y: 480 }, title: 'THE BREATHING LAWN',
  enter: { x: 110, y: 420 }, exit: { x: 600, y: 700, dir: 's' }, den: { x: 1070, y: 300 },
  data: smoke([240, 440], [985, 452]), tint: 0xd8e0c8,
  intro: [{ text: 'The whole court is one mushroom, underneath. It used to breathe out once a year. For a party.' }],
  steps: [{
    kind: 'script', script: mouths, goal: 'Stop the mouths. Drop the dead down them',
    say: [{ who: WEN, text: 'You will not stop that with a plank. It wants something about the size of a person. Well! We have some.' }, { text: 'Shout down a mouth and it breathes in. Anything that falls on it then is swallowed.' }],
    mob: mob(1000, 12, 4), after: { say: [{ who: WEN, text: 'It has hiccups. I do not think we should be here when they stop.' }] },
  }],
  decor: [{ k: 'shrooms', x: 80, y: 250 }, { k: 'shrooms', x: 1130, y: 440 }, { k: 'shrooms', x: 180, y: 690, s: 0.8 }, { k: 'shrooms', x: 960, y: 640 }, { k: 'bodies', x: 1020, y: 200 }],
  notes: [{ x: 150, y: 340, title: 'An invitation', text: 'PRINCE MYCEL REQUESTS YOUR PRESENCE AT THE BREATHING. Come hungry. Stand well back. Do not wear black, it shows.' }],
  crates: [{ x: 900, y: 600 }],
};

// ── The Heartwood Court ──────────────────────────────────────────────

const heartwood: ScreenDef = {
  id: 'life-timber', area: 'heartwood', at: { x: 600, y: 1000 }, title: 'THE ROOT GULLY',
  enter: { x: 600, y: 130 }, exit: { x: 600, y: 712, dir: 's' }, den: { x: 1080, y: 200 },
  data: smoke([170, 440]),
  steps: [{
    kind: 'script', script: timber, goal: 'Two axes. Stroke, and stroke about, till she falls',
    say: [{ who: 'Tapper Resinia', text: 'Bridge is gone. That birch will reach. Two axes, one each side: one swings, then the OTHER swings. Never both!' }, { text: 'When your side lights green, press E. Out of turn, and the axe sticks.' }],
    mob: mob(1200, 11, 3), after: { say: [{ who: 'Tapper Resinia', text: 'Three hundred years old. She would have wanted to be useful. Go on, she will hold.' }] },
  }],
  decor: [{ k: 'stump', x: 120, y: 300 }, { k: 'stump', x: 1090, y: 480 }, { k: 'thicket', x: 60, y: 540 }, { k: 'petals', x: 780, y: 230 }, { k: 'luggage', x: 420, y: 180 }],
  notes: [{ x: 780, y: 160, title: 'Carved in the bark', text: 'W.B. + somebody. The somebody has grown over. Under it, neat and recent: STILL COUNTS.' }],
  crates: [{ x: 1000, y: 420 }],
};

// ── The Wildhunt Court ───────────────────────────────────────────────

const hunt: ScreenDef = {
  id: 'life-hare', area: 'wildhunt', at: { x: 462, y: 800 }, title: 'THE DEER PARK',
  enter: { x: 800, y: 110 }, exit: { x: 1150, y: 200, dir: 'e' }, den: { x: 430, y: 230 },
  data: smoke([900, 250]), tint: 0xe8dcc8,
  intro: [{ text: 'Prince Fang hunted here on Thursdays. His hounds were not told that he had stopped.' }],
  steps: [{
    kind: 'script', script: hare, goal: 'Lead the hounds over the snares',
    say: [{ who: WEN, text: 'They are all bramble inside, dear, shooting only cheers them up. Snares! A hound runs at one thing. Who has got the ears?' }, { text: 'Whoever wears the ears is hunted. Run them round the ring. Everybody else: set the snares again.' }],
    mob: mob(1500, 9, 2, { [HOUND]: 0 }), after: { say: [{ who: WEN, text: 'Good dogs. No, they were, once. Somebody taught them this.' }] },
  }],
  decor: [{ k: 'thicket', x: 80, y: 480 }, { k: 'thicket', x: 1120, y: 500 }, { k: 'stump', x: 1060, y: 660 }, { k: 'petals', x: 980, y: 340 }, { k: 'bodies', x: 150, y: 620 }],
  notes: [{ x: 1010, y: 330, title: 'A collar tag', text: 'BRAMBLE. IF FOUND, STAY VERY STILL. On the back, a child\'s writing: she likes her ears done.' }],
  crates: [{ x: 1080, y: 380 }],
};

// ── The Ossuary Court ────────────────────────────────────────────────

const ossuary: ScreenDef = {
  id: 'life-bones', area: 'ossuary', at: { x: 1140, y: 480 }, title: 'THE BONE GATE',
  enter: { x: 80, y: 350 }, exit: { x: 640, y: 118, dir: 'n' }, den: { x: 1080, y: 620 },
  data: smoke([250, 400]), dark: 0.18,
  walls: [{ kind: 'rect', x: 0, y: 200, w: 402, h: 52 }, { kind: 'rect', x: 878, y: 200, w: 322, h: 52 }],
  intro: [{ who: WEN, text: 'Prince Sinew never lost a guest. He had a place for every single one of them.' }],
  steps: [{
    kind: 'script', script: boneGate, goal: 'Dig up the bones. Each fits one hole',
    say: [{ text: 'Six holes, six bones, and it will not take the wrong one kindly.' }, { who: WEN, text: 'Look at the hole first, dear. Then the bone. Like a jigsaw, if a jigsaw bit.' }],
    mob: mob(1200, 11, 3), after: { open: ['bonegate'], say: [{ who: WEN, text: 'It said thank you. Did it say thank you? I am going to say it said thank you.' }] },
  }],
  blockers: [{ id: 'bonegate', kind: 'custom', rect: { x: 402, y: 166, w: 476, h: 86 }, paint: () => { /* `boneGate` draws it. */ } }],
  decor: [{ k: 'bonewall', x: 200, y: 226, s: 404 }, { k: 'bonewall', x: 1040, y: 226, s: 324 }, { k: 'candles', x: 400, y: 330 }, { k: 'candles', x: 1010, y: 330 }, { k: 'thicket', x: 1140, y: 540 }],
  notes: [{ x: 300, y: 330, title: 'The Bone Book, p. 812', text: 'Left hand of a baker. Seven fingers, he says he was born with them. I have written "seven" and he has asked me to write it larger.' }],
  crates: [{ x: 1000, y: 540 }],
};

// ── The Confection Court ─────────────────────────────────────────────

const confection: ScreenDef = {
  id: 'life-sugar', area: 'confection', at: { x: 0, y: 340 }, title: 'THE CARAMEL RIVER',
  enter: { x: 1110, y: 330 }, exit: { x: 60, y: 350, dir: 'w' }, den: { x: 860, y: 620 },
  data: smoke([900, 330]),
  clear: [{ x: 410, y: 350 }], walls: [{ kind: 'rect', x: 358, y: 0, w: 104, h: 318 }, { kind: 'rect', x: 358, y: 382, w: 104, h: 420 }],
  steps: [{
    kind: 'script', script: sugar, goal: 'Keep the sugar at the crack, and pour a bridge',
    say: [{ who: 'Confectioner Brittle', text: 'It is glass! It is only glass with better manners. One on the bellows, one on the water, one on the spout!' }, { text: 'Keep the marker in the green. Too cool and it will not pour. Red, and it boils over.' }],
    mob: mob(1200, 11, 3), after: { open: ['river'], say: [{ who: 'Confectioner Brittle', text: 'It will hold! Do not lick it. I know you were going to.' }] },
  }],
  blockers: [{ id: 'river', kind: 'custom', rect: { x: 358, y: 318, w: 104, h: 64 }, paint: () => { /* `sugar` draws it. */ } }],
  decor: [{ k: 'sweets', x: 560, y: 560 }, { k: 'sweets', x: 1090, y: 590 }, { k: 'sweets', x: 900, y: 240 }, { k: 'bodies', x: 560, y: 480 }, { k: 'thicket', x: 220, y: 520 }],
  notes: [{ x: 520, y: 620, title: 'A recipe, scorched', text: 'Soft ball, firm ball, soft crack, hard crack, bin. He has ringed "bin" and written SATURDAYS.' }],
  crates: [{ x: 1080, y: 470 }],
};

// ── The Bloom Court ──────────────────────────────────────────────────

const orangery: ScreenDef = {
  id: 'life-queen', area: 'bloom', at: { x: 1200, y: 330 }, title: 'THE LADIES',
  enter: { x: 110, y: 460 }, exit: { x: 1150, y: 520, dir: 'e' }, den: { x: 700, y: 120 },
  data: smoke([330, 470], [960, 560]),
  intro: [{ who: WEN, text: 'Those are stranglers. Steel would only blunt itself. But they ARE flowers. And I know some ladies who are very fond of flowers.' }],
  steps: [{
    kind: 'script', script: queen, goal: 'Take the Queen to each strangler. The bees follow',
    say: [{ who: WEN, text: 'One of you carry Her Majesty. The rest of you, prise the brute open so my ladies can get in!' }, { text: 'The swarm follows her box, a little behind. It stings the dead. Carry her through smoke and you lose it.' }],
    mob: mob(1200, 11, 3), after: { say: [{ who: WEN, text: 'Home, my loves. Eleven thousand of you, and I shall count. Now. Mother is through there. I am sorry.' }] },
  }],
  decor: [{ k: 'hives', x: 90, y: 220 }, { k: 'petals', x: 480, y: 360 }, { k: 'petals', x: 900, y: 470 }, { k: 'pots', x: 1120, y: 250 }, { k: 'bodies', x: 300, y: 640 }],
  notes: [{ x: 300, y: 350, title: 'Label off a hive', text: 'No. 4. GOOD-NATURED. Crossed out: MOSTLY GOOD-NATURED. Crossed out: ASK FIRST.' }],
  crates: [{ x: 1120, y: 640 }],
};

const briar: ScreenDef = {
  id: 'life-briar', area: 'bloom', at: { x: 600, y: 880 }, title: 'OLD MOTHER BRIAR',
  enter: { x: 600, y: 110 }, exit: { x: 600, y: 700, dir: 's' }, den: { x: 960, y: 640 },
  data: smoke([380, 610]), tint: 0xe0d0c0,
  steps: [{
    kind: 'script', script: mother, goal: 'Burn the thorns off her, then hit her',
    say: [{ who: WEN, text: 'First thing ever planted here. She smells her own seeds. Whoever has the most of her in them, she will follow anywhere.' }, { text: 'Lead her across a heap of dry leaves. Somebody light it. Her thorns burn off, for a little while.' }],
    mob: { every: 2300, cap: 6, burst: 0, mix: { 'jrn-runner': 2, [BURR]: 4 } }, after: { say: [{ who: WEN, text: 'She used to be the prettiest thing on the whole island. I had a cutting on my windowsill. Come along.' }] },
  }],
  decor: [{ k: 'petals', x: 520, y: 450 }, { k: 'petals', x: 740, y: 460 }, { k: 'pots', x: 960, y: 200 }, { k: 'thicket', x: 1010, y: 560 }],
  crates: [{ x: 960, y: 260 }, { x: 390, y: 260 }],
};

// ── Mossgate ─────────────────────────────────────────────────────────

const trunk: ScreenDef = {
  id: 'life-graft', area: 'mossgate', at: { x: 700, y: 100 }, title: 'THE CUT HEDGE',
  enter: { x: 600, y: 110 }, exit: { x: 600, y: 706, dir: 's' }, den: { x: 210, y: 180 },
  data: smoke([330, 250], [960, 420]),
  intro: [{ text: 'The road goes through the middle of a tree. Somebody has hacked its vines apart, and the hedge has gone wild.' }],
  steps: [{
    kind: 'script', script: graft, goal: 'Bring matching ends together, and hold them',
    say: [{ who: WEN, text: 'It is not a wall, it is a wound. Feed it and it will be a door again. Same leaf to same leaf!' }, { text: 'One of you on each end. Walk them together, then both hold E until it takes.' }],
    mob: mob(1250, 10, 3), after: { open: ['hedge'], say: [{ who: WEN, text: 'There is a door in it! It GREW a door! Oh, well done, you.' }] },
  }],
  walls: [{ kind: 'rect', x: 0, y: 612, w: 514, h: 52 }, { kind: 'rect', x: 686, y: 612, w: 514, h: 52 }],
  blockers: [{ id: 'hedge', kind: 'custom', rect: { x: 514, y: 612, w: 172, h: 52 }, paint: () => { /* `graft` draws it. */ } }],
  decor: [{ k: 'petals', x: 720, y: 440 }, { k: 'shrooms', x: 1100, y: 130, s: 0.8 }, { k: 'luggage', x: 420, y: 330 }, { k: 'bodies', x: 1080, y: 560 }],
  notes: [{ x: 560, y: 260, title: 'A grafter\'s knife', text: 'Folded in a rag. Burned in the handle: CUT ONCE. BIND TWICE. SAY SORRY.' }],
  crates: [{ x: 560, y: 420 }],
};

const quay: ScreenDef = {
  id: 'life-burnline', area: 'mossgate', at: { x: 700, y: 610 }, title: 'THE BURN LINE',
  enter: { x: 120, y: 150 }, exit: { x: 600, y: 706, dir: 's' }, den: { x: 720, y: 150 },
  data: smoke([248, 522]), dark: 0.3,
  intro: [{ text: 'The harbour. One boat, a long way out, with a lamp on it. And behind you, all of Thornwild, coming to see you off.' }],
  steps: [{
    kind: 'script', script: burnLine, goal: 'Keep all five fires lit until the boat is in',
    say: [{ who: WEN, text: 'Five fires across the root gates. It will not cross a fire. Logs by the water. Where one goes out, in it comes!' }, { text: 'Take a log from a pile, put it on a fire. If a lane reaches the water, that is the end of it.' }],
    mob: mob(1050, 13, 4, { [GARDENER]: 0.6 }), after: { say: [{ who: WEN, text: 'Aboard, aboard! Mind the ladies! No, I am coming too. I have a queen in a box and nothing left to prune.' }] },
  }],
  decor: [{ k: 'shrooms', x: 1130, y: 580, s: 0.8 }, { k: 'hives', x: 90, y: 590 }, { k: 'luggage', x: 930, y: 630 }, { k: 'bodies', x: 400, y: 230 }],
  crates: [{ x: 640, y: 330 }, { x: 990, y: 610 }],
};

/** Set dressing only this isle has. */
const decor: NonNullable<JourneyDef['decor']> = {
  thicket: { live: true, paint: (g, d, r, t) => tangle(g, d.x, d.y, 50 * (d.s ?? 1), 34 * (d.s ?? 1), t * 0.7, Math.floor(r() * 90), { roses: 3, loops: 6 }) },
  petals: { paint: (g, d, r) => { for (let i = 0; i < 20; i++) { const x = d.x + (r() - 0.5) * 130, y = d.y + (r() - 0.5) * 66, c = [0xe0607c, 0xf0a0b0, 0xc83a5a][i % 3]; if (i % 6 === 0) leaf(g, x, y, r() * 6, 12, 0x6a9a3a); else { g.fillStyle(INK, 0.35); g.fillEllipse(x + 1, y + 2, 9, 6); g.fillStyle(c, 1); g.fillEllipse(x, y, 9, 5.5); g.fillStyle(mixC(c, 0xffffff, 0.5), 1); g.fillEllipse(x - 1.5, y - 1, 4, 2); } } } },
  pots: { paint: (g, d, r) => { // Seedlings, well past the seedling stage.
    for (const [i, dx, dy] of [[0, -26, -4], [1, 22, -7], [2, -2, 10]] as const) { const x = d.x + dx, y = d.y + dy; shadow(g, x, y + 12, 36); g.fillStyle(INK, 1); g.fillPoints([{ x: x - 17, y: y - 12 }, { x: x + 17, y: y - 12 }, { x: x + 12, y: y + 15 }, { x: x - 12, y: y + 15 }], true); g.fillStyle(0xb8603a, 1); g.fillPoints([{ x: x - 14, y: y - 9 }, { x: x + 14, y: y - 9 }, { x: x + 10, y: y + 12 }, { x: x - 10, y: y + 12 }], true); g.fillStyle(0xe08a5a, 1); g.fillRect(x - 11, y - 8, 5, 17); g.fillStyle(INK, 1); g.fillRoundedRect(x - 19, y - 18, 38, 9, 3); g.fillStyle(0xd07848, 1); g.fillRoundedRect(x - 17, y - 16, 34, 5, 2); vine(g, creep({ x, y: y - 16 }, { x: x + (r() - 0.5) * 40, y: y - 44 - r() * 14 }, 0, i, 9, 7), 5, 0x4a7a2e, { leaves: 2 }); if (i !== 1) rose(g, x + (r() - 0.5) * 16, y - 26, 8); } } },
  shrooms: { live: true, paint: (g, d, r, t) => { for (let i = 0; i < 5; i++) { const s = (d.s ?? 1) * (0.7 + r() * 0.8), x = d.x + (i - 2) * 23, y = d.y + (r() - 0.5) * 26, h = 24 * s, c = [0xd8503a, 0xe0a03a, 0xa870d0][i % 3], b = 1 + Math.sin(t * 1.6 + i) * 0.05; shadow(g, x, y + 3, 30 * s); g.fillStyle(INK, 1); g.fillRoundedRect(x - 7 * s, y - h, 14 * s, h + 4, 5); g.fillStyle(0xf0e6cc, 1); g.fillRoundedRect(x - 5 * s, y - h, 10 * s, h + 2, 4); g.fillStyle(INK, 1); g.fillEllipse(x, y - h, 46 * s * b, 28 * s); g.fillStyle(c, 1); g.fillEllipse(x, y - h - 1, 42 * s * b, 24 * s); g.fillStyle(mixC(c, 0xffffff, 0.35), 1); g.fillEllipse(x - 7 * s, y - h - 6 * s, 18 * s, 7 * s); g.fillStyle(0xffffff, 0.9); for (const [q, w] of [[-12, 2], [2, 5], [12, 0]] as const) g.fillCircle(x + q * s, y - h + w * s - 2, 2.8 * s); } } },
  stump: { paint: (g, d) => { shadow(g, d.x, d.y + 12, 80); for (let i = 0; i < 6; i++) { const a = 0.2 + i * 0.52; g.fillStyle(INK, 1); g.fillEllipse(d.x + Math.cos(a) * 34, d.y + 8 + Math.sin(a) * 10, 32, 15); g.fillStyle(0xc8bca8, 1); g.fillEllipse(d.x + Math.cos(a) * 34, d.y + 6 + Math.sin(a) * 10, 27, 11); } g.fillStyle(INK, 1); g.fillRect(d.x - 32, d.y - 20, 64, 30); g.fillEllipse(d.x, d.y - 20, 64, 26); g.fillStyle(0xe0d8c8, 1); g.fillRect(d.x - 29, d.y - 18, 58, 26); for (const q of [-20, -4, 13]) { g.fillStyle(0x2a2420, 0.9); g.fillRect(d.x + q, d.y - 6 + (q % 3) * 3, 10, 3); } g.fillStyle(0xf0d0a0, 1); g.fillEllipse(d.x, d.y - 20, 58, 21); g.lineStyle(1.8, 0xc0905c, 1); for (const q of [44, 29, 14]) g.strokeEllipse(d.x, d.y - 20, q, q * 0.36); leaf(g, d.x + 22, d.y - 18, -1, 14, LEAF); } },
  bonewall: { paint: (g, d, r) => { const w = d.s ?? 200, x0 = d.x - w / 2; g.fillStyle(0x000000, 0.45); g.fillRect(x0, d.y + 20, w, 14); g.fillStyle(INK, 1); g.fillRect(x0, d.y - 34, w, 62); g.fillStyle(0x5a4c44, 1); g.fillRect(x0, d.y - 31, w, 56);
    for (let row = 0; row < 3; row++) for (let i = 0; i < w / 21; i++) { const x = x0 + 10 + i * 21 + (row % 2) * 9, y = d.y - 18 + row * 17; if (x > x0 + w - 6) continue; if ((i + row) % 4 === 3) { g.lineStyle(7, INK, 1); g.lineBetween(x - 6, y, x + 6, y); g.lineStyle(4, 0xd8ccb0, 1); g.lineBetween(x - 6, y, x + 6, y); for (const s of [-1, 1]) { g.fillCircle(x + s * 7, y - 2, 3); g.fillCircle(x + s * 7, y + 2, 3); } continue; } g.fillStyle(INK, 1); g.fillCircle(x, y, 9.4); g.fillStyle(mixC(0xe8dcc0, 0xa89878, r() * 0.7), 1); g.fillCircle(x, y, 7.8); g.fillStyle(INK, 1); g.fillCircle(x - 3, y, 2); g.fillCircle(x + 3, y, 2); } g.fillStyle(0xb0a48c, 1); g.fillRect(x0, d.y - 35, w, 7); } },
  sweets: { paint: (g, d, r) => { for (let i = 0; i < 6; i++) { const x = d.x + (r() - 0.5) * 90, y = d.y + (r() - 0.5) * 44, c = [0xf06a9a, 0x6ad0c0, 0xf0c04a][i % 3], s = 7 + r() * 4; shadow(g, x, y + s, s * 2.6); for (const q of [-1, 1]) { g.fillStyle(INK, 1); g.fillTriangle(x + q * s * 0.7, y, x + q * s * 2.3, y - s, x + q * s * 2.3, y + s); g.fillStyle(mixC(c, 0xffffff, 0.4), 1); g.fillTriangle(x + q * s, y, x + q * s * 2, y - s * 0.65, x + q * s * 2, y + s * 0.65); } g.fillStyle(INK, 1); g.fillCircle(x, y, s + 2); g.fillStyle(c, 1); g.fillCircle(x, y, s); g.fillStyle(0xffffff, 0.8); g.fillCircle(x - s * 0.35, y - s * 0.4, s * 0.28); } } },
  hives: { live: true, paint: (g, d, _r, t) => { shadow(g, d.x, d.y + 22, 76); for (let i = 0; i < 3; i++) { const y = d.y + 10 - i * 21, c = [0xf0e0b0, 0xa8d0c0, 0xf0c0b0][i]; g.fillStyle(INK, 1); g.fillRoundedRect(d.x - 31, y - 12, 62, 23, 4); g.fillStyle(c, 1); g.fillRoundedRect(d.x - 28, y - 9, 56, 17, 3); g.fillStyle(mixC(c, 0xffffff, 0.5), 1); g.fillRect(d.x - 26, y - 8, 52, 3); g.fillStyle(INK, 1); g.fillRoundedRect(d.x - 7, y - 1, 14, 4, 2); } g.fillStyle(INK, 1); g.fillRoundedRect(d.x - 37, d.y - 53, 74, 11, 4); g.fillStyle(0x8a5a34, 1); g.fillRoundedRect(d.x - 34, d.y - 51, 68, 6, 3); for (let i = 0; i < 4; i++) bee(g, d.x + Math.cos(t * 1.8 + i * 1.6) * (34 + i * 5), d.y - 24 + Math.sin(t * 2.3 + i) * 28, t + i); } },
};
export const LIFE_JOURNEY: JourneyDef = {
  isle: 'life',
  name: 'Thornwild',
  tagline: 'Down through the garden, now that nobody prunes it',
  threat: 'THE SEED: every bite plants a bit more. Fill up and you take root, till somebody cuts you out. Smoke burns it back',
  rating: 3,
  color: 0x4ac84a,
  kin: ['life', 'growth', 'gluttony', 'hunt', 'marrow', 'gum'],
  rule: root,
  husks: LIFE_DEAD,
  decor,
  leave: 'GET ABOARD THE ACORN',
  mood: { motes: [0xf0a0b8, 0xd8e87a, 0x8aca5a], fall: 1.1, sway: 70, count: 56, edge: [0x0c1808, 0x1c3a14], soot: 0.35 },
  prologue: [
    'Empress Verdigra kept a very tidy garden. If you did not flower, she put you in it.',
    'She is gone, and the garden is not tidy any more.',
    'There is one boat at Mossgate. Everything between here and there has roots, and would like you to have some.',
  ],
  epilogue: [
    'The Acorn goes out under her one green sail. Behind her the forest comes down to the water, and stops.',
    'By morning it had flowered. All of it, all at once, with nobody asking it to.',
    'Wendeline counted the ladies twice. Eleven thousand and one. Nobody has owned up.',
  ],
  sections: [
    { id: 'glasshouse', name: 'The Glasshouse', element: 'life', screens: [nursery, topiary] },
    { id: 'spore', name: 'The Spore Court', element: 'growth', screens: [spore] },
    { id: 'heartwood', name: 'The Heartwood Court', element: 'gluttony', screens: [heartwood] },
    { id: 'wildhunt', name: 'The Wildhunt Court', element: 'hunt', screens: [hunt] },
    { id: 'ossuary', name: 'The Ossuary Court', element: 'marrow', screens: [ossuary] },
    { id: 'confection', name: 'The Confection Court', element: 'gum', screens: [confection] },
    { id: 'bloom', name: 'The Bloom Court', element: 'life', screens: [orangery, briar] },
    { id: 'mossgate', name: 'Mossgate', element: 'growth', screens: [trunk, quay] },
  ],
};
