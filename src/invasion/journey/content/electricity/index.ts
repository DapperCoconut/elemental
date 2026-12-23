import { shadow } from '../../../../isles/art/IsleArt';
import { isleHusk } from '../../JourneyScript';
import type { JourneyDef, Mob, ScreenDef } from '../../JourneyTypes';
import { fillPts } from '../kit';
import { ELECTRICITY_DEAD } from './dead';
import { board, FENCE, LAMP, WORK, type GridData } from './grid';
import { ball, potato, rods, SHIELD } from './pile';
import { ferry, foreman, pin } from './quay';
import { CAGE, cageRoom, chain, lift } from './tower';
import { dynamo, keys, polarity } from './works';

const READER = isleHusk('electricity', 'reader'), LINEMAN = isleHusk('electricity', 'lineman'), EARTHED = isleHusk('electricity', 'earthed');
const mob = (every: number, cap: number, burst: number, mix: Record<string, number> = {}): Mob => ({ every, cap, burst, mix: { 'jrn-runner': 1, [EARTHED]: 3, ...mix } });
const power = (d: GridData): Record<string, unknown> => d as unknown as Record<string, unknown>;
const WREN = 'Wren Filament';

// ── The Crown Coil ───────────────────────────────────────────────────

const cage: ScreenDef = {
  id: 'volt-lift', area: 'crowncoil', backdrop: cageRoom, title: 'GOING DOWN',
  enter: { x: 880, y: 440 }, exit: { x: 980, y: 420, dir: 'e', r: 60 }, den: { x: 320, y: 410 },
  walls: [{ kind: 'rect', x: 0, y: 0, w: 1200, h: CAGE.y }, { kind: 'rect', x: 0, y: CAGE.y + CAGE.h, w: 1200, h: 800 - CAGE.y - CAGE.h }, { kind: 'rect', x: 0, y: 0, w: CAGE.x, h: 800 }, { kind: 'rect', x: CAGE.x + CAGE.w, y: 0, w: 1200 - CAGE.x - CAGE.w, h: 800 }],
  data: power({
    board: [{ id: 'lift', name: 'LIFT', x: 660, y: 342, color: WORK, secs: 21, wire: [{ x: 660, y: 318 }, { x: 660, y: 236 }, { x: 978, y: 236 }] }, { id: 'fence', name: 'FENCE', x: 724, y: 342, color: FENCE, secs: 24, wire: [{ x: 724, y: 318 }, { x: 724, y: 250 }, { x: 448, y: 250 }] }],
    fence: [[{ x: 448, y: 246 }, { x: 448, y: 410 }, { x: 448, y: 580 }]], start: 1,
  }),
  intro: [{ text: 'The Empress is dead and the Grid is dying with her. There is enough current left for one thing at a time.' }, { who: WREN, text: 'I have spent my whole life up lamp-posts and this is still too high. Down, please.' }],
  steps: [{
    kind: 'script', script: lift, goal: 'Power the LIFT to go down, the FENCE to stay alive',
    say: [{ text: 'Two switches. The lift only moves on power. The fence only bites on power. Not both.' }, { who: WREN, text: 'And leave one on too long and the breaker goes. Watch the little bar!' }],
    mob: mob(1250, 10, 3), after: { say: [{ who: WREN, text: 'Ground! Well. Not ground. The bit above ground. It is a start.' }] },
  }],
  crates: [{ x: 560, y: 520 }],
};

const jars: ScreenDef = {
  id: 'volt-jars', area: 'crowncoil', at: { x: 300, y: 1000 }, title: 'THE CAPACITOR BANKS',
  enter: { x: 600, y: 690 }, exit: { x: 600, y: 104, dir: 'n' }, den: { x: 1050, y: 450 },
  data: power({
    board: [{ id: 'jars', name: 'JARS', x: 376, y: 424, color: WORK, secs: 22, wire: [{ x: 376, y: 404 }, { x: 440, y: 404 }, { x: 440, y: 262 }] }, { id: 'fence', name: 'FENCE', x: 376, y: 548, color: FENCE, secs: 26, wire: [{ x: 376, y: 530 }, { x: 440, y: 530 }, { x: 440, y: 640 }, { x: 936, y: 640 }, { x: 936, y: 620 }] }],
    fence: [[{ x: 1166, y: 296 }, { x: 936, y: 296 }], [{ x: 936, y: 296 }, { x: 936, y: 620 }], [{ x: 936, y: 620 }, { x: 1166, y: 620 }]], start: 1,
  }),
  steps: [{
    kind: 'script', script: chain, goal: 'Stand in a line from the jar to the lock',
    say: [{ who: WREN, text: 'There is no wire left. But it will jump from one body to the next, if you stand close. I have seen it done for bets.' }, { text: 'Fill the gap: you, your friends, the copper men. Then power to the JARS. It will tickle.' }],
    mob: mob(1250, 10, 2), after: { open: ['seal'], say: [{ who: WREN, text: 'Three bolts! Your hair looks wonderful. Out, out, out!' }] },
  }],
  blockers: [{ id: 'seal', kind: 'gate', rect: { x: 505, y: 52, w: 190, h: 28 } }],
  decor: [{ k: 'glass', x: 560, y: 420 }, { k: 'glass', x: 820, y: 330 }, { k: 'scorchstar', x: 640, y: 320 }, { k: 'coilwire', x: 200, y: 280 }, { k: 'bodies', x: 820, y: 660 }],
  notes: [{ x: 860, y: 200, title: 'Overseer\'s day-book', text: 'Mon: copper man took 900 volts, no complaint. Tue: 1200, no complaint. Wed: apprentice took 40. Complained at length.' }],
  crates: [{ x: 160, y: 660 }],
};

// ── The Dynamo Court ─────────────────────────────────────────────────

const wheels: ScreenDef = {
  id: 'volt-wheels', area: 'dynamo', at: { x: 0, y: 500 }, title: 'THE DRAW',
  enter: { x: 510, y: 110 }, exit: { x: 500, y: 712, dir: 's' }, den: { x: 1064, y: 350 },
  data: power({
    board: [{ id: 'bridge', name: 'BRIDGE', x: 478, y: 400, color: WORK, secs: 24, wire: [{ x: 478, y: 380 }, { x: 440, y: 420 }, { x: 440, y: 560 }, { x: 500, y: 612 }] }, { id: 'fence', name: 'FENCE', x: 542, y: 400, color: FENCE, secs: 26, wire: [{ x: 542, y: 380 }, { x: 600, y: 438 }, { x: 930, y: 438 }] }],
    fence: [[{ x: 930, y: 160 }, { x: 930, y: 438 }], [{ x: 930, y: 438 }, { x: 930, y: 652 }]], start: 0,
  }),
  intro: [{ text: 'Every house on Voltreach owed the Draw: so much current a day, cranked by hand. These are the hands.' }],
  steps: [{
    kind: 'script', script: dynamo, goal: 'Run in the wheels to charge the drawbridge',
    say: [{ who: WREN, text: 'No engine. There never was an engine. It was always us. In you get, and RUN!' }, { text: 'No runner, no power at all. When somebody\'s legs go, take their place.' }],
    mob: mob(1200, 11, 3, { [LINEMAN]: 1.5 }), after: { open: ['race'], say: [{ who: WREN, text: 'Bridge is down! I owe this court eleven years of the Draw. I am not going to pay it.' }] },
  }],
  blockers: [{ id: 'race', kind: 'gate', rect: { x: 462, y: 640, w: 76, h: 26 } }],
  decor: [{ k: 'coilwire', x: 760, y: 590 }, { k: 'luggage', x: 700, y: 480 }, { k: 'bodies', x: 340, y: 480 }, { k: 'scorchstar', x: 640, y: 540 }, { k: 'meter', x: 200, y: 470 }],
  notes: [{ x: 250, y: 580, title: 'A child\'s sum, in chalk', text: 'If Mam cranks 40 and Da cranks 60 and the Draw is 120, how much do I crank? Working: 20. Under it, in red: CORRECT.' }],
  crates: [{ x: 800, y: 600 }],
};

// ── The Circuit Court ────────────────────────────────────────────────

const clock: ScreenDef = {
  id: 'volt-keys', area: 'circuit', at: { x: 600, y: 560 }, title: 'AFTER YOU. NO, AFTER YOU',
  enter: { x: 460, y: 170 }, exit: { x: 600, y: 712, dir: 's' }, den: { x: 1060, y: 660 },
  walls: [{ kind: 'rect', x: 580, y: 60, w: 40, h: 360 }], clear: [{ x: 1100, y: 415 }],
  data: power({
    board: [{ id: 'keys', name: 'KEYS', x: 330, y: 330, color: 0x8affe0, secs: 25, wire: [{ x: 330, y: 306 }, { x: 330, y: 400 }, { x: 560, y: 420 }] }, { id: 'lamps', name: 'LAMPS', x: 394, y: 330, color: LAMP, secs: 26, wire: [{ x: 394, y: 306 }, { x: 430, y: 380 }, { x: 440, y: 540 }] }],
    lamps: [{ x: 440, y: 556 }, { x: 800, y: 560 }, { x: 250, y: 200 }, { x: 960, y: 230 }], gloom: 0.52, start: 1,
  }),
  steps: [{
    kind: 'script', script: keys, goal: 'Turn BOTH keys as the pulse arrives',
    say: [{ text: 'Two keys, two consoles, and a wall of valves between. Neither can see the other. That was the idea.' }, { who: WREN, text: 'Never mind each other. Watch the pulse! It gets to both of you at the same time.' }],
    mob: mob(1250, 10, 3, { [READER]: 1.5 }), after: { open: ['trap'], say: [{ text: 'Five tumblers. PROCEED, says the machine, and then its whole face goes out.' }] },
  }],
  blockers: [{ id: 'trap', kind: 'gate', rect: { x: 530, y: 668, w: 140, h: 26 } }],
  decor: [{ k: 'valvewall', x: 600, y: 420 }, { k: 'punchcards', x: 260, y: 600 }, { k: 'punchcards', x: 720, y: 330 }, { k: 'punchcards', x: 500, y: 620 }, { k: 'bodies', x: 700, y: 560 }, { k: 'coilwire', x: 900, y: 600 }],
  notes: [{ x: 200, y: 600, title: 'Punched card, bent', text: 'HOUSE 40: BEHIND. HOUSE 41: BEHIND. HOUSE 42: BEHIND. Somebody has punched extra holes in it, by hand, to make a small duck.' }],
  crates: [{ x: 820, y: 330 }],
};

// ── The Lodestar Court ───────────────────────────────────────────────

const iron: ScreenDef = {
  id: 'volt-iron', area: 'lodestar', at: { x: 620, y: 800 }, title: 'FOUR TONS, HANGING',
  enter: { x: 600, y: 104 }, exit: { x: 590, y: 714, dir: 's' }, den: { x: 1080, y: 190 },
  data: power({
    board: [
      { id: 'w', name: 'WEST', x: 108, y: 560, color: 0xff7a6a, wire: [{ x: 108, y: 536 }, { x: 180, y: 470 }, { x: 250, y: 446 }] }, { id: 'e', name: 'EAST', x: 172, y: 560, color: 0xff7a6a, wire: [{ x: 172, y: 536 }, { x: 230, y: 640 }, { x: 960, y: 640 }, { x: 976, y: 470 }] },
      { id: 'n', name: 'NORTH', x: 1030, y: 560, color: 0x7aa0ff, wire: [{ x: 1030, y: 536 }, { x: 1010, y: 230 }, { x: 640, y: 180 }] }, { id: 's', name: 'SOUTH', x: 1094, y: 560, color: 0x7aa0ff, wire: [{ x: 1094, y: 536 }, { x: 1050, y: 676 }, { x: 640, y: 680 }] }],
    sprung: true,
  }),
  steps: [{
    kind: 'script', script: polarity, goal: 'Float the iron onto each copper plate',
    say: [{ text: 'East and west on one board, north and south on the other. Lean on a switch and that magnet pulls.' }, { who: WREN, text: 'It does not STOP when you let go. It thinks about stopping. Mind your heads!' }],
    mob: mob(1250, 10, 3, { [LINEMAN]: 1.5 }), after: { open: ['road'], say: [{ who: WREN, text: 'I said open the gate, not post it to the next court! Oh well. After it!' }] },
  }],
  blockers: [{ id: 'road', kind: 'gate', rect: { x: 515, y: 672, w: 150, h: 26 } }],
  decor: [{ k: 'filings', x: 460, y: 300 }, { k: 'filings', x: 720, y: 600 }, { k: 'filings', x: 960, y: 300 }, { k: 'bodies', x: 330, y: 660 }, { k: 'meter', x: 330, y: 250 }],
  notes: [{ x: 250, y: 300, title: 'A pocket compass', text: 'The needle just spins. Scratched on the back: IF FOUND, I AM LOST. SO IS THIS.' }],
  crates: [{ x: 960, y: 620 }],
};

// ── The Halflife Court ───────────────────────────────────────────────

const pile: ScreenDef = {
  id: 'volt-rods', area: 'halflife', at: { x: 1200, y: 360 }, clear: [{ x: 810, y: 470 }], title: 'IT IS PROBABLY FINE',
  enter: { x: 110, y: 560 }, exit: { x: 1130, y: 600, dir: 'e' }, den: { x: 1070, y: 196 },
  data: power({
    board: [{ id: 'pumps', name: 'PUMPS', x: 236, y: 420, color: 0x7ae8ff, secs: 22, wire: [{ x: 236, y: 396 }, { x: 300, y: 460 }, { x: 520, y: 460 }, { x: 520, y: 420 }] }, { id: 'fence', name: 'FENCE', x: 300, y: 420, color: FENCE, secs: 26, wire: [{ x: 300, y: 396 }, { x: 350, y: 500 }, { x: 900, y: 510 }, { x: 962, y: 300 }] }],
    fence: [[{ x: 962, y: 86 }, { x: 962, y: 300 }], [{ x: 962, y: 300 }, { x: 1166, y: 300 }]], start: 0,
  }),
  intro: [{ text: 'The reactor men have gone. Their coats are still on the pegs, which is not a good sign, because of what the coats are for.' }],
  steps: [{
    kind: 'script', script: rods, goal: 'Push down every rod that glows until the pile sleeps',
    say: [{ who: WREN, text: 'I do lamps! I do not do THIS! ...All right. If it glows, push it. That is the opposite of my job.' }, { text: 'The PUMPS slow them all. The dial only turns while none is red.' }],
    mob: mob(1250, 10, 3), after: { say: [{ text: 'The pile ticks, slower, and slower, like something settling down for the night.' }] },
  }],
  decor: [{ k: 'leadcoats', x: 330, y: 640 }, { k: 'mushrooms', x: 470, y: 620 }, { k: 'mushrooms', x: 1090, y: 480 }, { k: 'bodies', x: 640, y: 580 }, { k: 'scorchstar', x: 930, y: 560 }],
  notes: [{ x: 200, y: 560, title: 'SAFETY NOTICE', text: 'IN THE EVENT OF A BLUE FLASH, DO NOT RUN. Underneath, three different people have written "why not", and none of them has had an answer.' }],
  crates: [{ x: 170, y: 640 }],
};

const core: ScreenDef = {
  id: 'volt-core', area: 'halflife', at: { x: 700, y: 800 }, title: 'NOT IT',
  enter: { x: 440, y: 110 }, exit: { x: 860, y: 712, dir: 's' }, den: { x: 1080, y: 160 },
  walls: [{ kind: 'rect', x: SHIELD.x, y: 60, w: SHIELD.w, h: SHIELD.y0 - 60 }, { kind: 'rect', x: SHIELD.x, y: SHIELD.y1, w: SHIELD.w, h: 760 - SHIELD.y1 }, { kind: 'rect', x: 36, y: 344, w: 104, h: 122 }],
  data: power({
    board: [{ id: 'shutter', name: 'SHUTTER', x: 374, y: 172, color: WORK, secs: 26, wire: [{ x: 374, y: 150 }, { x: 420, y: 190 }, { x: 452, y: 372 }] }, { id: 'lamps', name: 'LAMPS', x: 438, y: 172, color: LAMP, secs: 26, wire: [{ x: 438, y: 150 }, { x: 424, y: 240 }, { x: 424, y: 350 }, { x: 330, y: 350 }] }],
    lamps: [{ x: 310, y: 372 }, { x: 620, y: 350 }, { x: 800, y: 560 }, { x: 830, y: 290 }], gloom: 0.46, start: 1,
  }),
  steps: [{
    kind: 'script', script: potato, goal: 'Carry the hot cores to the pool. Pass them on!',
    say: [{ text: 'Five cores left in the oven. It burns whoever holds it, more and more. So do not hold it.' }, { who: WREN, text: 'Hand it ON! And the lead shutter wants power, or you will be stood there holding it like a lemon!' }],
    mob: mob(1300, 10, 2, { [LINEMAN]: 1.5 }), after: { say: [{ who: WREN, text: 'All five in the bath. Show me your hands. ...Put them away again.' }] },
  }],
  decor: [{ k: 'mushrooms', x: 620, y: 620 }, { k: 'mushrooms', x: 210, y: 620 }, { k: 'bodies', x: 700, y: 640 }, { k: 'leadcoats', x: 560, y: 200 }],
  notes: [{ x: 640, y: 190, title: 'Shift rota', text: 'Mon: Uran. Tue: Uran. Wed: Uran (glowing, sent home). Thu: Uran. Fri: Uran. Sat: the whole street can see Uran.' }],
  crates: [{ x: 760, y: 250 }],
};

// ── The Bounce Court ─────────────────────────────────────────────────

const pitch: ScreenDef = {
  id: 'volt-ball', area: 'bounce', at: { x: 600, y: 430 }, title: 'NO BALL GAMES',
  enter: { x: 600, y: 104 }, exit: { x: 590, y: 712, dir: 's' }, den: { x: 1060, y: 620 },
  data: power({
    board: [{ id: 'springs', name: 'SPRINGS', x: 330, y: 606, color: WORK, secs: 24, wire: [{ x: 330, y: 584 }, { x: 372, y: 530 }, { x: 440, y: 500 }] }, { id: 'fence', name: 'FENCE', x: 394, y: 606, color: FENCE, secs: 26, wire: [{ x: 394, y: 584 }, { x: 450, y: 620 }, { x: 900, y: 640 }, { x: 944, y: 560 }] }],
    fence: [[{ x: 944, y: 700 }, { x: 944, y: 516 }], [{ x: 944, y: 516 }, { x: 1166, y: 516 }]], start: 0,
  }),
  intro: [{ text: 'Everything in the Bounce Court is made of rubber. The breakers are not. They want hitting, hard.' }],
  steps: [{
    kind: 'script', script: ball, goal: 'Kick the ball into the breaker that is lit',
    say: [{ who: WREN, text: 'Get behind it and give it some boot! With the SPRINGS on, the whole square kicks with you.' }, { text: 'It bounces. It bowls the dead over. It will also bowl you over.' }],
    mob: mob(1250, 10, 3), after: { open: ['goal'], say: [{ who: WREN, text: 'GOAL! ...I do not even follow it. GOAL!' }] },
  }],
  blockers: [{ id: 'goal', kind: 'gate', rect: { x: 500, y: 716, w: 180, h: 20 } }],
  decor: [{ k: 'toybox', x: 220, y: 200 }, { k: 'balloons', x: 1000, y: 190 }, { k: 'balloons', x: 180, y: 520 }, { k: 'toy', x: 900, y: 240 }, { k: 'bodies', x: 700, y: 500 }],
  notes: [{ x: 540, y: 150, title: 'NO BALL GAMES', text: 'By order. There are forty-one ball marks on the sign. Somebody has numbered them.' }],
  crates: [{ x: 130, y: 620 }],
};

// ── The Superposition Court ──────────────────────────────────────────

const door: ScreenDef = {
  id: 'volt-door', area: 'superposition', at: { x: 600, y: 620 }, title: 'THE DOOR IS NOT THERE',
  enter: { x: 600, y: 108 }, exit: { x: 600, y: 712, dir: 's' }, den: { x: 1080, y: 560 },
  data: power({
    board: [{ id: 'lamps', name: 'LAMPS', x: 420, y: 270, color: LAMP, secs: 28, wire: [{ x: 420, y: 246 }, { x: 360, y: 290 }, { x: 330, y: 330 }] }, { id: 'lock', name: 'LOCK', x: 484, y: 270, color: 0xc8a0ff, secs: 24, wire: [{ x: 484, y: 246 }, { x: 470, y: 420 }, { x: 560, y: 520 }] }],
    lamps: [{ x: 326, y: 344 }, { x: 890, y: 400 }, { x: 440, y: 500 }, { x: 730, y: 230 }], gloom: 0.5, start: 0,
  }),
  intro: [{ text: 'Three doorways, one door. It is in whichever one you are not looking at.' }],
  steps: [{
    kind: 'script', script: pin, goal: 'Watch two doorways, so the door must be in the third',
    say: [{ who: WREN, text: 'So stare at two of them! Then it has nowhere else to go! ...That cannot be how it works. Is that how it works?' }, { text: 'The cat will watch one, if you put it down in front. Cats are always looking at something.' }],
    mob: mob(1250, 10, 3, { [READER]: 1.5 }), after: { open: ['way'], say: [{ text: 'It opens. It has always been open. It was never shut. Go through before it settles on something.' }] },
  }],
  blockers: [{ id: 'way', kind: 'gate', rect: { x: 520, y: 690, w: 160, h: 24 } }],
  decor: [{ k: 'boxes', x: 120, y: 560 }, { k: 'boxes', x: 700, y: 660 }, { k: 'bodies', x: 300, y: 620 }, { k: 'coilwire', x: 960, y: 480 }],
  notes: [{ x: 420, y: 180, title: 'A lost poster, twice', text: 'LOST: ONE CAT. Pasted on top of it: FOUND: ONE CAT. Same cat. Same day. Same handwriting.' }],
  crates: [{ x: 160, y: 480 }],
};

// ── Terminus ─────────────────────────────────────────────────────────

const meter: ScreenDef = {
  id: 'volt-foreman', area: 'terminus', at: { x: 500, y: 480 }, title: 'THE METER HOUSE',
  enter: { x: 820, y: 110 }, exit: { x: 1150, y: 300, dir: 'e' }, den: { x: 130, y: 200 },
  data: power({
    board: [{ id: 'red', name: 'RED LINE', x: 390, y: 176, color: 0xff5a4a, secs: 0, wire: [{ x: 390, y: 152 }, { x: 300, y: 260 }, { x: 150, y: 440 }, { x: 150, y: 540 }] }, { id: 'white', name: 'WHITE LINE', x: 470, y: 176, color: 0xf4f0e4, secs: 0, wire: [{ x: 470, y: 152 }, { x: 520, y: 330 }, { x: 860, y: 590 }, { x: 1020, y: 604 }] }, { id: 'blue', name: 'BLUE LINE', x: 550, y: 176, color: 0x5a9aff, secs: 0, wire: [{ x: 550, y: 152 }, { x: 620, y: 226 }, { x: 960, y: 226 }, { x: 1030, y: 176 }] }],
    start: 0,
  }),
  steps: [{
    kind: 'script', script: foreman, goal: 'Cut him off. Make him walk',
    say: [{ who: 'The Foreman', text: 'Who... is off... their WHEEL?' }, { who: WREN, text: 'He runs off the same board as everything else! Give the power to another line and he has to WALK to it!' }, { text: 'Plugged in, you will barely scratch him. Walking, he is only a man. The switches stick, so pick the far one.' }],
    mob: mob(2300, 6, 0), after: { say: [{ who: WREN, text: 'Clocked off. Forty years late. Goodnight, you horrible man.' }] },
  }],
  decor: [{ k: 'meter', x: 800, y: 470 }, { k: 'bodies', x: 380, y: 520 }, { k: 'bodies', x: 860, y: 380 }, { k: 'luggage', x: 420, y: 600 }, { k: 'coilwire', x: 700, y: 620 }],
  notes: [{ x: 720, y: 540, title: 'The slate', text: 'WHO OWES: everybody. Then a line through that, and in lamp-black, in Wren\'s hand: WHO OWES: her.' }],
  crates: [{ x: 300, y: 620 }, { x: 900, y: 500 }],
};

const quay: ScreenDef = {
  id: 'volt-ferry', area: 'terminus', at: { x: 1200, y: 700 }, title: 'LAST FERRY CHARGING',
  enter: { x: 1110, y: 150 }, exit: { x: 745, y: 572, dir: 's', r: 60 }, den: { x: 150, y: 370 },
  walls: [{ kind: 'rect', x: 0, y: 596, w: 1200, h: 220 }],
  data: power({
    board: [{ id: 'ship', name: 'SHIP', x: 660, y: 490, color: WORK, secs: 0, wire: [{ x: 660, y: 466 }, { x: 620, y: 520 }, { x: 592, y: 572 }] }, { id: 'fence', name: 'FENCE', x: 724, y: 490, color: FENCE, secs: 0, wire: [{ x: 724, y: 466 }, { x: 724, y: 320 }, { x: 330, y: 320 }] }, { id: 'lamps', name: 'LAMPS', x: 788, y: 490, color: LAMP, secs: 0, wire: [{ x: 788, y: 466 }, { x: 836, y: 430 }, { x: 990, y: 520 }] }],
    fence: [[{ x: 330, y: 90 }, { x: 330, y: 330 }], [{ x: 330, y: 330 }, { x: 330, y: 588 }]], lamps: [{ x: 400, y: 560 }, { x: 836, y: 440 }, { x: 1000, y: 540 }, { x: 560, y: 220 }], gloom: 0.42, start: 0,
  }),
  intro: [{ who: 'Skipper Joule', text: 'Evening! Last ferry! She runs on current, and I have none. You have a board, and two cranks!' }],
  steps: [{
    kind: 'script', script: ferry, goal: 'SHIP, FENCE, LAMPS: one at a time. Crank!',
    say: [{ who: 'Skipper Joule', text: 'SHIP fills her. FENCE holds them. And I need the LAMPS now and then, or I drift off my berth!' }, { who: WREN, text: 'One at a time. It is always one at a time. Somebody get on those cranks!' }],
    mob: mob(1100, 13, 4, { [READER]: 2, [LINEMAN]: 2 }),
    after: { say: [{ who: 'Skipper Joule', text: 'She is FULL! All aboard! Mind the gap, it is getting bigger!' }, { who: WREN, text: 'Go on, get on. I am just going to see to the lamps.' }] },
  }],
  decor: [{ k: 'bodies', x: 440, y: 240 }, { k: 'luggage', x: 1060, y: 480 }, { k: 'luggage', x: 700, y: 220 }, { k: 'coilwire', x: 560, y: 320 }],
  crates: [{ x: 1090, y: 550 }, { x: 460, y: 330 }],
};

/** Set dressing only this isle has. */
const decor: NonNullable<JourneyDef['decor']> = {
  glass: { paint: (g, d, r) => { for (let i = 0; i < 16; i++) { const x = d.x + (r() - 0.5) * 100, y = d.y + (r() - 0.5) * 50, s = 4 + r() * 9, a = r() * 6; g.fillStyle(0x06060a, 0.4); g.fillEllipse(x, y + 3, s * 1.6, 3); g.fillStyle([0xa8dce8, 0xd8f4ff, 0x7ab0c0][i % 3], 0.85); g.fillTriangle(x + Math.cos(a) * s, y + Math.sin(a) * s, x + Math.cos(a + 2.3) * s, y + Math.sin(a + 2.3) * s * 0.7, x + Math.cos(a + 4) * s * 0.6, y + Math.sin(a + 4) * s * 0.6); } } },
  scorchstar: { paint: (g, d, r) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + r() * 0.4, l = 26 + r() * 46; let x = d.x, y = d.y; for (let n = 1; n < 5; n++) { const nx = d.x + Math.cos(a) * l * (n / 4) + (r() - 0.5) * 12, ny = d.y + Math.sin(a) * l * (n / 4) * 0.6 + (r() - 0.5) * 7; g.lineStyle(5 - n, 0x08060a, 0.6); g.lineBetween(x, y, nx, ny); x = nx; y = ny; } } g.fillStyle(0x08060a, 0.55); g.fillEllipse(d.x, d.y, 44, 24); g.fillStyle(0x5a3a4a, 0.4); g.fillEllipse(d.x, d.y, 22, 11); } },
  coilwire: { paint: (g, d) => { shadow(g, d.x, d.y + 12, 58); for (let i = 0; i < 5; i++) { g.lineStyle(8, 0x120a08, 1); g.strokeEllipse(d.x, d.y - i * 5, 50, 22); g.lineStyle(5, i % 2 ? 0xc87a3c : 0xe09a54, 1); g.strokeEllipse(d.x, d.y - i * 5, 50, 22); } g.lineStyle(7, 0x120a08, 1); g.beginPath(); g.moveTo(d.x + 24, d.y); g.lineTo(d.x + 46, d.y + 12); g.lineTo(d.x + 72, d.y + 6); g.strokePath(); g.lineStyle(4, 0xe09a54, 1); g.beginPath(); g.moveTo(d.x + 24, d.y); g.lineTo(d.x + 46, d.y + 12); g.lineTo(d.x + 72, d.y + 6); g.strokePath(); } },
  meter: { live: true, paint: (g, d, _r, t) => { // Still counting.
    shadow(g, d.x, d.y + 18, 40); g.fillStyle(0x0c0a10, 1); g.fillRect(d.x - 5, d.y - 14, 10, 32); g.fillStyle(0x6a4a30, 1); g.fillRect(d.x - 3, d.y - 13, 6, 30); g.fillStyle(0x0c0a10, 1); g.fillCircle(d.x, d.y - 32, 23); g.fillStyle(0xb8823c, 1); g.fillCircle(d.x, d.y - 32, 20.5); g.fillStyle(0xf4ecd4, 1); g.fillCircle(d.x, d.y - 32, 16.5); for (let i = 0; i < 9; i++) { const a = Math.PI * (0.8 + i * 0.175); g.lineStyle(1.8, i > 6 ? 0xd03a2a : 0x2a2430, 1); g.lineBetween(d.x + Math.cos(a) * 12, d.y - 32 + Math.sin(a) * 12, d.x + Math.cos(a) * 15, d.y - 32 + Math.sin(a) * 15); } const n = Math.PI * (0.95 + 0.12 * Math.sin(t * 1.7 + d.x) + 0.05 * Math.sin(t * 23)); g.lineStyle(2.6, 0xd03a2a, 1); g.lineBetween(d.x, d.y - 32, d.x + Math.cos(n) * 13, d.y - 32 + Math.sin(n) * 13); g.fillStyle(0x2a2430, 1); g.fillCircle(d.x, d.y - 32, 2.8); } },
  punchcards: { paint: (g, d, r) => { for (let i = 0; i < 8; i++) { const x = d.x + (r() - 0.5) * 96, y = d.y + (r() - 0.5) * 48, a = (r() - 0.5) * 0.7, c = Math.cos(a), s = Math.sin(a), P = (u: number, w: number) => ({ x: x + u * c - w * s, y: y + u * s + w * c }), q = [P(-14, -8), P(14, -8), P(14, 8), P(-14, 8)]; fillPts(g, q.map((e) => ({ x: e.x + 1, y: e.y + 3 })), 0x06060a, 0.5); fillPts(g, q, i % 3 ? 0xf0e2b8 : 0xe0cc98, 1); for (let n = 0; n < 9; n++) { const e = P(-10 + (n % 5) * 5, -4 + Math.floor(n / 5) * 5); if (r() < 0.7) { g.fillStyle(0x2a2430, 1); g.fillRect(e.x, e.y, 2.4, 3.4); } } } } },
  valvewall: { live: true, paint: (g, d, _r, t) => { // d.y is its foot; it goes up out of sight.
    const y0 = 60, h = d.y - y0; g.fillStyle(0x040408, 0.5); g.fillRect(d.x - 26, y0, 62, h + 8); g.fillStyle(0x0c0a10, 1); g.fillRect(d.x - 25, y0, 50, h + 3); g.fillStyle(0x2a3040, 1); g.fillRect(d.x - 21, y0, 42, h - 1); g.fillStyle(0x4a5468, 1); g.fillRect(d.x - 21, y0, 4, h - 1);
    for (let i = 0; i * 34 < h - 30; i++) for (const s of [-1, 1]) { const x = d.x + s * 9 + 1, y = y0 + 24 + i * 34, b = 0.5 + 0.5 * Math.sin(t * (2 + ((i * 7 + s) % 4)) + i * 1.9 + s); g.fillStyle(0x0c0a10, 1); g.fillRoundedRect(x - 7, y - 11, 14, 24, 6); g.fillStyle(0x6a5a50, 1); g.fillRoundedRect(x - 5.4, y - 9, 11, 17, 5); g.fillStyle(0xff9a3a, 0.35 + 0.6 * b); g.fillEllipse(x, y, 7, 12); g.fillStyle(0xfff0c0, b); g.fillEllipse(x, y + 1, 3, 6); g.fillStyle(0xb8823c, 1); g.fillRect(x - 6, y + 8, 12, 4); }
    g.fillStyle(0xb8823c, 1); g.fillRect(d.x - 25, d.y - 6, 50, 7); } },
  filings: { live: true, paint: (g, d, r, t) => { for (let i = 0; i < 34; i++) { const a = r() * 6.283, q = 12 + r() * 48, x = d.x + Math.cos(a) * q, y = d.y + Math.sin(a) * q * 0.6, b = Math.atan2(440 - y, 615 - x) + Math.sin(t * 1.5 + i) * 0.35, l = 5 + r() * 5; g.lineStyle(2.2, i % 3 ? 0x8a94a8 : 0xc8d0e0, 0.85); g.lineBetween(x - Math.cos(b) * l, y - Math.sin(b) * l, x + Math.cos(b) * l, y + Math.sin(b) * l); } } },
  leadcoats: { paint: (g, d) => { g.fillStyle(0x0c0a10, 1); g.fillRect(d.x - 62, d.y - 62, 124, 7); g.fillStyle(0x7a4e2e, 1); g.fillRect(d.x - 60, d.y - 60, 120, 4); for (const s of [-60, 60]) { g.fillStyle(0x0c0a10, 1); g.fillRect(d.x + s - 3, d.y - 62, 6, 72); } for (let i = 0; i < 4; i++) { const x = d.x - 42 + i * 28; if (i === 2) { g.lineStyle(3, 0xb8b8c0, 1); g.lineBetween(x, d.y - 56, x, d.y - 48); continue; } g.fillStyle(0x0c0a10, 1); g.fillRoundedRect(x - 13, d.y - 54, 26, 50, 7); g.fillStyle(0x5a6472, 1); g.fillRoundedRect(x - 11, d.y - 52, 22, 46, 6); g.fillStyle(0x7e8a9a, 1); g.fillRect(x - 9, d.y - 50, 4, 40); g.fillStyle(0xe8b02a, 1); g.fillCircle(x + 2, d.y - 34, 5); g.fillStyle(0x14120c, 1); g.fillCircle(x + 2, d.y - 34, 1.7); } } },
  mushrooms: { live: true, paint: (g, d, r, t) => { for (let i = 0; i < 6; i++) { const x = d.x + (r() - 0.5) * 74, y = d.y + (r() - 0.5) * 32, s = 0.7 + r() * 0.7, b = 0.6 + 0.4 * Math.sin(t * 1.6 + i * 2); g.fillStyle(0x4affc0, 0.1 * b); g.fillCircle(x, y - 8 * s, 24 * s); g.fillStyle(0x0a1612, 1); g.fillRoundedRect(x - 4 * s, y - 9 * s, 8 * s, 13 * s, 3); g.fillStyle(0xb8f0dc, 1); g.fillRoundedRect(x - 2.6 * s, y - 9 * s, 5.2 * s, 12 * s, 2); g.fillStyle(0x0a1612, 1); g.fillEllipse(x, y - 11 * s, 24 * s, 15 * s); g.fillStyle(0x3ad8a0, 1); g.fillEllipse(x, y - 12 * s, 20 * s, 11 * s); g.fillStyle(0xd8fff0, b); for (const o of [-5, 1, 6]) g.fillCircle(x + o * s, y - (13 + (o % 2)) * s, 1.7 * s); } } },
  toybox: { live: true, paint: (g, d, _r, t) => { const b = Math.sin(t * 2.2) * 4; shadow(g, d.x, d.y + 22, 58); g.fillStyle(0x140a0c, 1); g.fillRoundedRect(d.x - 28, d.y - 16, 56, 40, 4); g.fillStyle(0x3a72d8, 1); g.fillRoundedRect(d.x - 25, d.y - 13, 50, 34, 3); g.fillStyle(0xf0c850, 1); g.fillTriangle(d.x - 11, d.y + 14, d.x + 11, d.y + 14, d.x, d.y - 7); for (const [w, c] of [[8, 0x140a0c], [4.4, 0xd8d0c8]] as const) { g.lineStyle(w, c, 1); g.beginPath(); g.moveTo(d.x, d.y - 14); for (let i = 1; i < 7; i++) g.lineTo(d.x + (i % 2 ? 9 : -9) + b * i * 0.2, d.y - 14 - i * 6); g.strokePath(); } const x = d.x + b * 1.4, y = d.y - 64; g.fillStyle(0x140a0c, 1); g.fillCircle(x, y, 18); g.fillStyle(0xf4d8b8, 1); g.fillCircle(x, y, 15.6); for (const s of [-1, 1]) { g.fillStyle(0x140a0c, 1); g.fillTriangle(x, y - 12, x + s * 26, y - 22, x + s * 14, y - 3); g.fillStyle(s > 0 ? 0xd8403a : 0x3ab86a, 1); g.fillTriangle(x + s * 2, y - 12, x + s * 23, y - 20, x + s * 13, y - 5); g.fillStyle(0xf0c850, 1); g.fillCircle(x + s * 25, y - 21, 4); g.fillStyle(0xffffff, 1); g.fillCircle(x + s * 6, y - 1, 4.4); g.fillStyle(0x140a0c, 1); g.fillCircle(x + s * 6 + 1, y - 1, 2); } g.fillStyle(0xe85a4a, 1); g.fillCircle(x, y + 5, 3.4); } },
  balloons: { live: true, paint: (g, d, _r, t) => { g.fillStyle(0x140a0c, 1); g.fillEllipse(d.x, d.y + 6, 24, 10); g.fillStyle(0x6a7484, 1); g.fillEllipse(d.x, d.y + 4, 19, 6); for (let i = 0; i < 4; i++) { const x = d.x + (i - 1.5) * 24 + Math.sin(t * 1.1 + i) * 6, y = d.y - 74 - (i % 2) * 22 + Math.sin(t * 1.4 + i * 2) * 4, c = [0xe85a4a, 0xf0c850, 0x4a9ae8, 0x5ac87a][i]; g.lineStyle(1.6, 0xc8c0b8, 0.8); g.lineBetween(d.x, d.y + 2, x, y + 20); g.fillStyle(0x140a0c, 1); g.fillEllipse(x, y, 32, 38); g.fillStyle(c, 1); g.fillEllipse(x, y, 28, 34); g.fillStyle(0xffffff, 0.55); g.fillEllipse(x - 6, y - 8, 8, 12); g.fillStyle(0x140a0c, 1); g.fillTriangle(x - 4, y + 22, x + 4, y + 22, x, y + 16); } } },
  boxes: { live: true, paint: (g, d, _r, t) => { const o = Math.floor(t * 0.7 + d.x) % 5 === 0; shadow(g, d.x, d.y + 22, 62); for (const [x, y, w] of [[-20, 0, 40], [22, 4, 36], [0, -34, 36]]) { g.fillStyle(0x140e0a, 1); g.fillRect(d.x + x - w / 2 - 2, d.y + y - 16, w + 4, 36); g.fillStyle(0xb88a54, 1); g.fillRect(d.x + x - w / 2, d.y + y - 14, w, 32); g.fillStyle(0xd8ac74, 1); g.fillRect(d.x + x - w / 2, d.y + y - 14, w, 5); g.fillStyle(0xe8dcc0, 1); g.fillRect(d.x + x - 4, d.y + y - 14, 8, 32); } if (o) for (const s of [-1, 1]) { g.fillStyle(0xe8ff8a, 1); g.fillCircle(d.x + s * 6, d.y - 36, 4); g.fillStyle(0x140e0a, 1); g.fillEllipse(d.x + s * 6, d.y - 36, 2, 6); } } },
};

export const ELECTRICITY_JOURNEY: JourneyDef = {
  isle: 'electricity',
  name: 'Voltreach',
  tagline: 'Down off the Crown Coil, on what current is left',
  threat: 'ONE THING AT A TIME: every room has a board, and only one switch on it can be live. Leave it on too long and it trips',
  rating: 3,
  color: 0x5a8ad8,
  kin: ['electricity', 'technology', 'magnet', 'radiation', 'rubber', 'quantum'],
  rule: board,
  husks: ELECTRICITY_DEAD,
  decor,
  leave: 'GET ABOARD THE LAST FERRY',
  mood: { motes: [0x9ad8ff, 0xffc070], fall: -0.5, sway: 26, count: 54, edge: [0x0a0a16, 0x1c1430], soot: 0.4 },
  prologue: [
    'Empress Ohmrine caught the storm, and sent everybody the bill.',
    'Now the storm wants itself back.',
    'There is one ferry at Terminus, and it is flat. You are at the top of the tower.',
  ],
  epilogue: [
    'The last ferry hums out past the Breakwater with every porthole lit.',
    'Behind her the Grid goes off, court by court. Then, one at a time, small and yellow, the street lamps come on.',
    'Nobody threw a switch. Somebody up there has a ladder, and a box of matches.',
  ],
  sections: [
    { id: 'crowncoil', name: 'The Crown Coil', element: 'electricity', screens: [cage, jars] },
    { id: 'dynamo', name: 'The Dynamo Court', element: 'electricity', screens: [wheels] },
    { id: 'circuit', name: 'The Circuit Court', element: 'technology', screens: [clock] },
    { id: 'lodestar', name: 'The Lodestar Court', element: 'magnet', screens: [iron] },
    { id: 'halflife', name: 'The Halflife Court', element: 'radiation', screens: [pile, core] },
    { id: 'bounce', name: 'The Bounce Court', element: 'rubber', screens: [pitch] },
    { id: 'superposition', name: 'The Superposition Court', element: 'quantum', screens: [door] },
    { id: 'terminus', name: 'Terminus', element: 'electricity', screens: [meter, quay] },
  ],
};
