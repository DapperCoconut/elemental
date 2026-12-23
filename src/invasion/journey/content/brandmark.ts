import type { HazardDef, JourneyDef, NpcLook, ScreenDef } from '../JourneyTypes';

/**
 * BRANDMARK — the mountain is coming down behind you.
 *
 * Every hearth on the isle burned in the King's name for forty years, and everything he took went
 * into the Kiln. The night the tithe-fires went out, what was in the Kiln got up. You start in its
 * cages and come down the mountain ahead of the lava: over the crater, through a lava tube on a
 * handcar, across the melting candle town, the sun-lamp, the street a captain held, the steamworks
 * and the powder magazine, to a pier with one ship.
 *
 * What makes it Brandmark: lava follows you onto nearly every screen once the way out is open, and
 * the mountain throws rocks. You are never allowed to stay.
 */

const WREN: NpcLook = { body: 0xa07a5a, accent: 0x5c7a96, hand: 0x7a5a42, hat: 'cap', traits: ['satchel', 'brand'], size: 0.72 };
const EMBRY: NpcLook = { body: 0x7c8460, accent: 0x5a1f12, hand: 0x4a5038, hat: 'helmet', traits: ['brand', 'lantern', 'beard'], size: 2, eye: 0xffa040 };
const NAN: NpcLook = { body: 0xc89a78, accent: 0x7a4a2a, hat: 'coif', traits: ['apron', 'tool'], size: 1.05 };

const jetRow = (y: number, offset: number): HazardDef[] => [70, 360, 650].map((x, i) => ({
  kind: 'jet' as const, rect: { x, y, w: 240, h: 26 }, period: 3600, on: 1300, offset: offset + i * 1200, color: 0xff7a2a,
}));

// ── The Kiln ─────────────────────────────────────────────────────────

const cages: ScreenDef = {
  id: 'fire-cages', area: 'kiln', at: { x: 420, y: 1180 }, title: 'THE TITHE CAGES',
  enter: { x: 480, y: 330 }, exit: { x: 480, y: 520, dir: 's' },
  spawns: [{ x: 50, y: 160 }, { x: 910, y: 160 }, { x: 50, y: 470 }, { x: 910, y: 470 }, { x: 480, y: 92 }],
  tint: 0xd8b8a8,
  intro: [
    { text: 'The furnaces were never supposed to go out.' },
    { text: 'When they did, the ones who had been fed to them climbed back down.' },
  ],
  steps: [
    {
      kind: 'clear', n: 13, goal: 'The ash is moving. Put them down',
      mob: { every: 1000, cap: 12, rise: [{ x: 300, y: 230 }, { x: 660, y: 240 }, { x: 240, y: 420 }, { x: 720, y: 430 }] },
    },
    {
      kind: 'work', station: 'damper', secs: 4, at: [{ x: 140, y: 150 }, { x: 820, y: 150 }, { x: 480, y: 240 }],
      goal: 'Shut the furnace dampers to free the gate',
      say: [{ text: 'Hold E at a damper to turn it. The gate chain runs off all three.' }],
      mob: { every: 1100, cap: 14, burst: 3, mix: { 'jrn-runner': 3 } }, after: { open: ['gate'] },
    },
  ],
  blockers: [{ id: 'gate', kind: 'gate', rect: { x: 400, y: 556, w: 160, h: 26 } }],
  decor: [
    { k: 'brokencage', x: 480, y: 350, s: 1.3 }, { k: 'bodies', x: 250, y: 330 }, { k: 'bodies', x: 700, y: 330, s: 0.9 },
    { k: 'ashdrift', x: 160, y: 460, s: 1.5 }, { k: 'ashdrift', x: 800, y: 470, s: 1.7 }, { k: 'chalk', x: 640, y: 160, text: 'IIII IIII IIII II' },
    { k: 'toy', x: 566, y: 372 }, { k: 'lavacrack', x: 340, y: 130 }, { k: 'lavacrack', x: 760, y: 380, s: 1.2 },
  ],
  notes: [{ x: 600, y: 380, title: 'Scratched in the cage bars', text: 'Forty days. The boy next to me is seven. He asked if ash can feel things.' }],
  crates: [{ x: 90, y: 250 }],
};

const grate: ScreenDef = {
  id: 'fire-grate', area: 'kiln', at: { x: 420, y: 1900 }, title: 'THE GREAT GRATE',
  enter: { x: 480, y: 120 }, exit: { x: 480, y: 530, dir: 's' },
  spawns: [{ x: 60, y: 110 }, { x: 900, y: 110 }, { x: 60, y: 430 }, { x: 900, y: 430 }, { x: 60, y: 550 }, { x: 900, y: 550 }],
  steps: [
    {
      kind: 'work', station: 'winch', secs: 17, at: [{ x: 700, y: 510 }], goal: 'Cross the burners and winch up the Kiln door',
      say: [{ text: 'The burners still fire in turn. Watch the row in front of you, then go.' }, { text: 'The dead will walk straight through them. Let them.' }],
      mob: { every: 900, cap: 16, burst: 6, mix: { 'jrn-runner': 3 } }, after: { open: ['door'] },
    },
  ],
  hazards: [...jetRow(200, 0), ...jetRow(280, 1800), ...jetRow(360, 600)],
  blockers: [{ id: 'door', kind: 'gate', rect: { x: 380, y: 556, w: 200, h: 26 } }],
  decor: [
    { k: 'bodies', x: 330, y: 470 }, { k: 'bodies', x: 800, y: 440 }, { k: 'luggage', x: 230, y: 530 }, { k: 'luggage', x: 268, y: 548, s: 0.8 },
    { k: 'smoke', x: 90, y: 330 }, { k: 'smoke', x: 880, y: 300 }, { k: 'chair', x: 780, y: 530 },
  ],
  notes: [{ x: 250, y: 505, title: 'A shift ledger, singed', text: 'Fuel in: 212. Fuel out: 0. Somebody has crossed out FUEL each time and written the names.' }],
  crates: [{ x: 120, y: 540 }],
  front: { from: 'n', speed: 26, onExit: true, reach: 420 },
};

// ── The Caldera ──────────────────────────────────────────────────────

const steps: ScreenDef = {
  id: 'fire-steps', area: 'caldera', at: { x: 720, y: 330 }, title: 'THE KILN STEPS',
  enter: { x: 480, y: 140 }, exit: { x: 485, y: 530, dir: 's' },
  spawns: [{ x: 50, y: 180 }, { x: 50, y: 480 }, { x: 860, y: 460 }, { x: 820, y: 560 }, { x: 160, y: 560 }],
  tint: 0xe0b8a0,
  intro: [{ text: 'Outside. The peak has split, and the sky is coming down in pieces.' }],
  steps: [
    {
      kind: 'fetch', item: 'person', look: WREN, from: [{ x: 770, y: 240 }], to: { x: 485, y: 510, r: 70 }, goal: 'Someone is alive over there. Carry them to the road',
      say: [{ who: 'Wren Pumicefoot', text: 'Here! Under the cart! My leg went. I run water for the miners. I know a way down!' }],
      mob: { every: 900, cap: 16, burst: 6, mix: { 'jrn-runner': 3 } },
      after: { say: [{ who: 'Wren Pumicefoot', text: 'The road south is under lava. But the miners cut into a tube, west of the camp. It goes all the way to Candlewick.' }] },
    },
    { kind: 'clear', n: 8, goal: 'Clear the road', mob: { every: 900, cap: 14, burst: 5, mix: { 'jrn-runner': 3, 'jrn-lantern': 1 } } },
  ],
  hazards: [{ kind: 'bombs', every: 2300, r: 62, color: 0xff6a2a }],
  decor: [
    { k: 'cart', x: 800, y: 222, s: 1.1 }, { k: 'bodies', x: 380, y: 260 }, { k: 'bodies', x: 560, y: 320 }, { k: 'helmet', x: 420, y: 200 },
    { k: 'fire', x: 150, y: 260 }, { k: 'fire', x: 700, y: 520, s: 1.2 }, { k: 'smoke', x: 640, y: 140, s: 1.4 }, { k: 'lavacrack', x: 180, y: 480, s: 1.4 },
    { k: 'lavacrack', x: 720, y: 360 }, { k: 'rubble', x: 380, y: 450 }, { k: 'cross', x: 130, y: 400 },
  ],
  notes: [{ x: 420, y: 230, title: "Doorwarden's helmet", text: 'Inside the rim: ASHLOCK. FORTY YEARS. NEVER ONCE OPENED IT FROM THE INSIDE. The door behind you is open from the inside.' }],
  crates: [{ x: 560, y: 210 }],
  front: { from: 'n', speed: 30, onExit: true, reach: 400 },
};

const camp: ScreenDef = {
  id: 'fire-camp', area: 'caldera', at: { x: 240, y: 1080 }, title: "THE MINERS' CAMP",
  enter: { x: 880, y: 390 }, exit: { x: 120, y: 420, dir: 'w' },
  spawns: [{ x: 900, y: 280 }, { x: 900, y: 540 }, { x: 640, y: 550 }, { x: 420, y: 560 }, { x: 460, y: 200 }],
  tint: 0xe0c0a8,
  steps: [
    {
      kind: 'fetch', item: 'keg', from: [{ x: 330, y: 510 }, { x: 740, y: 280 }, { x: 160, y: 300 }], to: { x: 175, y: 420 }, goal: 'Carry blasting kegs from the tents to the sealed tube',
      say: [{ who: 'Wren Pumicefoot', text: 'They walled it up when the husks started coming out. Good thing miners never tidy away their powder.' }],
      mob: { every: 1150, cap: 14, burst: 3, mix: { 'jrn-runner': 2, 'jrn-lantern': 2 } },
    },
    { kind: 'work', station: 'fuse', secs: 3, at: [{ x: 215, y: 420 }], goal: 'Light the fuse', mob: { every: 1000, cap: 14 } },
    {
      kind: 'hold', secs: 9, goal: 'Get back from the wall', mob: { every: 700, cap: 18, burst: 4 },
      after: { blast: { x: 80, y: 420, r: 170 }, open: ['wall'], say: [{ who: 'Wren Pumicefoot', text: 'Into the tube! There is a handcar on the rails!' }] },
    },
  ],
  blockers: [{ id: 'wall', kind: 'rubble', rect: { x: 32, y: 350, w: 52, h: 140 } }],
  decor: [
    { k: 'bodies', x: 600, y: 390 }, { k: 'helmet', x: 640, y: 400 }, { k: 'fire', x: 470, y: 420, s: 0.8 }, { k: 'fire', x: 830, y: 470 }, { k: 'smoke', x: 600, y: 330 },
    { k: 'luggage', x: 380, y: 480 }, { k: 'cross', x: 740, y: 520 }, { k: 'cross', x: 772, y: 528 }, { k: 'cross', x: 804, y: 520 }, { k: 'chalk', x: 122, y: 520, text: 'DO NOT OPEN' }, { k: 'lavacrack', x: 700, y: 180, s: 1.2 },
  ],
  notes: [
    { x: 772, y: 545, title: 'Three graves, one shovel', text: 'Two are filled in. The third has a man sitting beside it with the shovel, and nobody left to do his.' },
    { x: 390, y: 460, title: "A miner's pay slip", text: 'WAGES: 9 embers. LESS LAMP: 2. LESS AIR: 3. LESS TITHE: 4. OWED TO CROWN: 0. "I broke even!" is written on the back, underlined twice.' },
  ],
  crates: [{ x: 560, y: 560 }],
  hazards: [{ kind: 'bombs', every: 4200, r: 56, color: 0xff6a2a }],
  front: { from: 'e', speed: 34, onExit: true, reach: 640 },
};

const tube: ScreenDef = {
  id: 'fire-tube', area: 'caldera', backdrop: 'tube', title: 'THE LAVA TUBE',
  enter: { x: 480, y: 335 }, exit: { x: 480, y: 335, dir: 'e', r: 900 },
  spawns: [{ x: 270, y: 272 }, { x: 420, y: 272 }, { x: 580, y: 272 }, { x: 270, y: 398 }, { x: 420, y: 398 }, { x: 580, y: 398 }],
  walls: [
    { kind: 'rect', x: 0, y: 0, w: 960, h: 248 }, { kind: 'rect', x: 0, y: 422, w: 960, h: 218 },
    { kind: 'rect', x: 0, y: 0, w: 226, h: 640 }, { kind: 'rect', x: 764, y: 0, w: 196, h: 640 },
  ],
  steps: [
    {
      kind: 'ride', metres: 620, pump: { x: 700, y: 335 }, goal: 'Pump the handcar. Outrun the lava',
      say: [{ who: 'Wren Pumicefoot', text: 'Somebody pump! It is right behind us!' }, { text: 'Hold E at the pump. If the car slows, the lava takes the back of it.' }],
      mob: { every: 800, cap: 13, burst: 2, mix: { 'jrn-runner': 5 } },
      after: { say: [{ who: 'Wren Pumicefoot', text: 'Daylight! Hold on to something!' }] },
    },
  ],
  hazards: [{ kind: 'bombs', every: 2600, r: 46, color: 0x9a8a80 }],
  dark: 0.42, lights: [{ x: 700, y: 335, r: 190 }, { x: 300, y: 335, r: 150 }],
};

// ── Candlewick ───────────────────────────────────────────────────────

const vigil: ScreenDef = {
  id: 'fire-vigil', area: 'candlewick', at: { x: 720, y: 500 }, title: 'CANDLEWICK, AFTER THE LIGHTS',
  enter: { x: 480, y: 530 }, exit: { x: 480, y: 120, dir: 'n' },
  spawns: [{ x: 50, y: 330 }, { x: 910, y: 420 }, { x: 60, y: 540 }, { x: 900, y: 540 }, { x: 320, y: 95 }, { x: 760, y: 110 }],
  tint: 0x9a86a0, dark: 0.8, lights: [{ x: 480, y: 330, r: 150 }],
  intro: [{ text: 'A town that was one enormous vigil. Somebody has blown it out.' }],
  steps: [
    {
      kind: 'relay', item: 'flame', station: 'taper', source: { x: 480, y: 400 },
      at: [{ x: 210, y: 270 }, { x: 790, y: 370 }, { x: 230, y: 480 }, { x: 680, y: 190 }], goal: 'Carry flame from the Great Candle to the tapers',
      say: [{ who: 'Mother Cerelle', text: 'You, with the legs! The dead slow down in candlelight. They remember it. Take a light off the big one. Do not let them put it out!' }],
      mob: { every: 1150, cap: 14, mix: { 'jrn-runner': 3, 'jrn-lantern': 1 } },
    },
    { kind: 'hold', secs: 24, goal: 'Keep the vigil until the wagon is loaded', mob: { every: 750, cap: 19, burst: 6, mix: { 'jrn-runner': 3, 'jrn-lantern': 2 } } },
  ],
  decor: [
    { k: 'candles', x: 330, y: 330 }, { k: 'candles', x: 620, y: 420, s: 1.1 }, { k: 'candles', x: 560, y: 150 }, { k: 'bodies', x: 340, y: 220 }, { k: 'bodies', x: 700, y: 480 },
    { k: 'luggage', x: 420, y: 480 }, { k: 'toy', x: 590, y: 300 }, { k: 'chair', x: 150, y: 420 }, { k: 'chalk', x: 640, y: 330, text: 'COME HOME  WE WAITED' },
  ],
  notes: [{ x: 335, y: 350, title: 'Forty small candles', text: 'One for each child taken up the mountain. Four are lit. Somebody has been relighting them, and the wax is still warm.' }],
  crates: [{ x: 860, y: 480 }],
  front: { from: 's', speed: 22, onExit: true, reach: 330 },
};

const wagon: ScreenDef = {
  id: 'fire-wagon', area: 'candlewick', at: { x: 720, y: 0 }, title: 'THE NORTH ROAD',
  enter: { x: 480, y: 545 }, exit: { x: 480, y: 115, dir: 'n' },
  spawns: [{ x: 60, y: 200 }, { x: 60, y: 540 }, { x: 900, y: 160 }, { x: 900, y: 450 }, { x: 740, y: 95 }, { x: 240, y: 95 }],
  tint: 0xb89a98,
  steps: [
    {
      kind: 'push', path: [{ x: 480, y: 480 }, { x: 480, y: 170 }], speed: 11, goal: "Push the children's wagon up the road",
      say: [{ who: 'Mother Cerelle', text: 'Eleven children and one mule, and the mule has died. Shoulders to it!' }, { text: 'It rolls while somebody stands with it, and stops when the dead reach it.' }],
      mob: { every: 800, cap: 18, burst: 4, mix: { 'jrn-runner': 4, 'jrn-lantern': 1, 'jrn-bomber': 1 } },
      after: { say: [{ who: 'Mother Cerelle', text: 'There is a downhill from here. I will take them round by the shore. Get the sun-lamp lit, and we might even see where we are going.' }] },
    },
  ],
  decor: [
    { k: 'fire', x: 330, y: 270, s: 1.2 }, { k: 'smoke', x: 320, y: 230, s: 1.2 }, { k: 'fire', x: 640, y: 300 }, { k: 'cart', x: 300, y: 440 }, { k: 'bodies', x: 560, y: 430 }, { k: 'bodies', x: 410, y: 250 },
    { k: 'luggage', x: 560, y: 220 }, { k: 'luggage', x: 390, y: 380 }, { k: 'toy', x: 430, y: 300 }, { k: 'rubble', x: 720, y: 430 }, { k: 'wreck', x: 800, y: 380 },
  ],
  notes: [{ x: 395, y: 400, title: 'A suitcase, packed in a hurry', text: 'One nightdress. One spoon. Nine candles wrapped in a letter: "for wherever we get to".' }],
  crates: [{ x: 730, y: 220 }],
  front: { from: 's', speed: 26, onExit: true, reach: 420 },
};

// ── Corona ───────────────────────────────────────────────────────────

const sunlamp: ScreenDef = {
  id: 'fire-sunlamp', area: 'corona', at: { x: 820, y: 500 }, title: 'THE SUN-LAMP',
  enter: { x: 440, y: 540 }, exit: { x: 90, y: 275, dir: 'w' },
  spawns: [{ x: 60, y: 480 }, { x: 900, y: 180 }, { x: 910, y: 500 }, { x: 680, y: 560 }, { x: 160, y: 120 }],
  tint: 0x8a7a90, dark: 0.55, lights: [{ x: 480, y: 335, r: 130 }],
  steps: [
    {
      kind: 'work', station: 'pylon', ordered: true, secs: 4, at: [{ x: 200, y: 430 }, { x: 480, y: 205 }, { x: 780, y: 400 }, { x: 330, y: 480 }],
      goal: 'Charge the pylons in the order they spark',
      say: [{ text: 'The lamp is dead, but the coils still remember the sequence. Follow the spark.' }],
      mob: { every: 1000, cap: 15, burst: 4, mix: { 'jrn-runner': 3, 'jrn-bomber': 2 } },
      after: { blast: { x: 480, y: 335, r: 420, friendly: true }, say: [{ text: 'For one second it is noon on Brandmark. Everything dead in the square simply stops.' }] },
    },
    { kind: 'clear', n: 10, goal: 'Cut through to the west road', mob: { every: 700, cap: 16, burst: 5, mix: { 'jrn-runner': 3, 'jrn-armour': 1 } } },
  ],
  decor: [
    { k: 'bodies', x: 560, y: 250 }, { k: 'bodies', x: 380, y: 300 }, { k: 'wreck', x: 650, y: 500 }, { k: 'chair', x: 590, y: 200 }, { k: 'lavacrack', x: 720, y: 280 }, { k: 'fire', x: 840, y: 300 }, { k: 'scorch', x: 480, y: 335, s: 2 },
  ],
  notes: [{ x: 590, y: 225, title: "Doctor Fenwick's last entry", text: 'They stop in strong light. Not from pain. They look up. I think they are checking whether it is morning.' }],
  crates: [{ x: 700, y: 200 }],
  front: { from: 'e', speed: 34, onExit: true, reach: 640 },
};

const wombs: ScreenDef = {
  id: 'fire-wombs', area: 'corona', at: { x: 0, y: 400 }, title: 'THE GLASS FIELD',
  enter: { x: 880, y: 390 }, exit: { x: 90, y: 395, dir: 'w' },
  spawns: [{ x: 60, y: 250 }, { x: 60, y: 540 }, { x: 910, y: 540 }, { x: 910, y: 200 }],
  tint: 0xb898a0,
  steps: [
    {
      kind: 'nests', at: [{ x: 250, y: 190 }, { x: 590, y: 500 }, { x: 540, y: 180 }], goal: 'Break the clinker nests',
      say: [{ text: 'Slag, bone and tithe-ash, baked into a shell. More of them crawl out while it stands.' }],
      mob: { every: 1050, cap: 17, burst: 4, mix: { 'jrn-runner': 2, 'jrn-lantern': 2, 'jrn-bomber': 1 } },
    },
  ],
  decor: [
    { k: 'bodies', x: 400, y: 370 }, { k: 'rubble', x: 740, y: 330 }, { k: 'rubble', x: 160, y: 480 }, { k: 'fire', x: 760, y: 500 }, { k: 'smoke', x: 250, y: 130 }, { k: 'lavacrack', x: 440, y: 280, s: 1.3 }, { k: 'flagpole', x: 330, y: 430 },
  ],
  notes: [{ x: 340, y: 450, title: 'A survey flag', text: 'EVACUATION POINT C. WAIT HERE FOR THE CARTS. The grass is worn flat in a circle. They waited a long time.' }],
  crates: [{ x: 820, y: 260 }],
  hazards: [{ kind: 'bombs', every: 3200, r: 62, color: 0xff6a2a }],
  front: { from: 'e', speed: 30, onExit: true, reach: 640 },
};

// ── The Hearth ───────────────────────────────────────────────────────

const doors: ScreenDef = {
  id: 'fire-doors', area: 'hearth', at: { x: 1200, y: 440 }, title: 'GRATE STREET',
  enter: { x: 880, y: 400 }, exit: { x: 125, y: 410, dir: 'w' },
  spawns: [{ x: 910, y: 420 }, { x: 500, y: 100 }, { x: 60, y: 200 }, { x: 910, y: 200 }],
  tint: 0xb89890,
  steps: [
    {
      kind: 'search', at: [{ x: 280, y: 346 }, { x: 659, y: 346 }, { x: 849, y: 346 }, { x: 486, y: 480 }], find: 0, loot: ['dead', 'dead', 'supplies', 'dead'],
      goal: 'The street gate is locked. Try the doors for a key',
      say: [{ text: 'Knock first. Some of these houses are still lived in.' }],
      mob: { every: 1200, cap: 14, burst: 3, mix: { 'jrn-runner': 3, 'jrn-sapper': 1 } },
      after: { open: ['gate'], say: [{ who: 'Pim Flewitt', text: 'I was up the chimney! I have the gate key. The captain gave it me. He said go up and do not come down until it was quiet. It got quiet yesterday.' }] },
    },
    { kind: 'hold', secs: 18, goal: 'The noise has brought the street. Hold', mob: { every: 550, cap: 20, burst: 7, mix: { 'jrn-runner': 4, 'jrn-bomber': 1 } } },
  ],
  blockers: [{ id: 'gate', kind: 'gate', rect: { x: 36, y: 336, w: 26, h: 130 } }],
  decor: [
    { k: 'chalk', x: 280, y: 372, text: 'X' }, { k: 'chalk', x: 659, y: 372, text: 'ALL WELL' }, { k: 'chalk', x: 849, y: 372, text: '3 INSIDE' },
    { k: 'bodies', x: 560, y: 410 }, { k: 'luggage', x: 700, y: 420 }, { k: 'cart', x: 390, y: 420 }, { k: 'fire', x: 760, y: 260, s: 1.1 }, { k: 'smoke', x: 760, y: 210, s: 1.3 }, { k: 'toy', x: 230, y: 420 }, { k: 'chair', x: 600, y: 440 },
  ],
  notes: [{ x: 730, y: 440, title: 'Nailed to a lamp post', text: 'BY ORDER: HOUSEHOLDS WILL REMAIN INDOORS. FIRES WILL BE KEPT. Below it, in another hand: the fires are what is waking them.' }],
  crates: [{ x: 500, y: 190 }],
  front: { from: 'e', speed: 34, onExit: true, reach: 600 },
};

const captain: ScreenDef = {
  id: 'fire-captain', area: 'hearth', at: { x: 100, y: 440 }, title: "THE CAPTAIN'S LINE",
  enter: { x: 890, y: 400 }, exit: { x: 90, y: 405, dir: 'w' },
  spawns: [{ x: 420, y: 100 }, { x: 910, y: 330 }, { x: 910, y: 480 }, { x: 60, y: 460 }],
  tint: 0xb09088,
  intro: [{ text: 'Sandbags. Spent shot. A line held across the whole street, facing the way you came.' }],
  steps: [
    { kind: 'clear', n: 9, goal: 'The Tithe Watch still holds the street', mob: { every: 900, cap: 12, rise: [{ x: 420, y: 370 }, { x: 480, y: 430 }, { x: 560, y: 380 }], mix: { 'jrn-armour': 3 } } },
    {
      kind: 'boss', variant: 'jrn-captain', name: 'CAPTAIN EMBRY, RELIEVED OF DUTY', look: EMBRY, at: { x: 260, y: 400 }, goal: 'Relieve the captain',
      mob: { every: 1700, cap: 12, mix: { 'jrn-armour': 1 } },
      after: { say: [{ text: 'He goes down facing the mountain. Behind him, the road he was guarding is empty. They all got out.' }] },
    },
  ],
  decor: [
    { k: 'sandbags', x: 330, y: 350 }, { k: 'sandbags', x: 330, y: 460 }, { k: 'bodies', x: 640, y: 390 }, { k: 'bodies', x: 720, y: 440 }, { k: 'bodies', x: 560, y: 450, s: 0.9 }, { k: 'helmet', x: 370, y: 400 }, { k: 'helmet', x: 400, y: 430 },
    { k: 'fire', x: 160, y: 250 }, { k: 'smoke', x: 160, y: 200, s: 1.2 }, { k: 'flagpole', x: 300, y: 390 }, { k: 'scorch', x: 600, y: 400, s: 1.4 },
  ],
  notes: [
    { x: 380, y: 480, title: "The watch's order book", text: '"Night 3. Nine of us. Civilians through the west gate: 412. Night 4. Five of us. 503. Night 5. Me. 611. I have started taking the bodies\' names, in case anyone asks."' },
  ],
  crates: [{ x: 830, y: 480 }],
  front: { from: 'e', speed: 32, onExit: true, reach: 620 },
};

// ── The Boilerworks ──────────────────────────────────────────────────

const steamJet = (x: number, y: number, w: number, h: number, offset: number): HazardDef => ({ kind: 'jet', rect: { x, y, w, h }, period: 3000, on: 1500, offset, color: 0xe8f0f4, until: 0 });

const steam: ScreenDef = {
  id: 'fire-steam', area: 'boilerworks', at: { x: 1440, y: 480 }, title: 'THE STEAM ROAD',
  enter: { x: 880, y: 330 }, exit: { x: 90, y: 310, dir: 'w' },
  spawns: [{ x: 910, y: 180 }, { x: 910, y: 500 }, { x: 420, y: 560 }, { x: 60, y: 160 }, { x: 60, y: 420 }],
  tint: 0xc0aca8,
  steps: [
    {
      kind: 'work', station: 'valve', secs: 5, at: [{ x: 700, y: 210 }, { x: 440, y: 430 }, { x: 190, y: 190 }], goal: 'Bleed the steam mains',
      say: [{ text: 'Every pipe on this road has burst. Three valves shut it down. The steam cooks them as well as it cooks you.' }],
      mob: { every: 850, cap: 17, burst: 4, mix: { 'jrn-runner': 3, 'jrn-bomber': 2, 'jrn-armour': 1 } },
    },
    { kind: 'clear', n: 8, goal: 'Finish the shift', mob: { every: 700, cap: 16, burst: 5, mix: { 'jrn-armour': 2, 'jrn-runner': 2 } } },
  ],
  hazards: [steamJet(760, 250, 44, 150, 0), steamJet(560, 250, 44, 150, 1000), steamJet(330, 230, 44, 160, 2000), steamJet(150, 240, 44, 150, 500)],
  decor: [
    { k: 'bodies', x: 640, y: 330 }, { k: 'bodies', x: 270, y: 360 }, { k: 'wreck', x: 480, y: 250 }, { k: 'rubble', x: 820, y: 440 }, { k: 'helmet', x: 660, y: 360 }, { k: 'smoke', x: 740, y: 120, s: 1.4 }, { k: 'fire', x: 250, y: 500 }, { k: 'chalk', x: 600, y: 540, text: 'SHIFT ENDS WHEN THE BELL RINGS' },
  ],
  notes: [{ x: 600, y: 545, title: 'The time clock', text: 'Forty-one cards punched in. None punched out. The bell-rope has been cut, neatly, from the top.' }],
  crates: [{ x: 810, y: 190 }],
  front: { from: 'e', speed: 32, onExit: true, reach: 620 },
};

const engine: ScreenDef = {
  id: 'fire-engine', area: 'boilerworks', at: { x: 720, y: 900 }, title: "RIVET'S YARD",
  enter: { x: 480, y: 120 }, exit: { x: 500, y: 540, dir: 's' },
  spawns: [{ x: 60, y: 150 }, { x: 60, y: 420 }, { x: 910, y: 160 }, { x: 910, y: 430 }, { x: 760, y: 560 }, { x: 420, y: 95 }],
  tint: 0xc0aca4,
  steps: [
    {
      kind: 'fetch', item: 'gear', from: [{ x: 190, y: 370 }, { x: 860, y: 330 }], to: { x: 610, y: 370 }, goal: 'Find two drive gears for the road-engine',
      say: [{ who: 'Nan Rivet', text: 'Living people! Marvellous. Hold a spanner. No? Then fetch. Two gears, about so big, and mind your fingers.' }],
      mob: { every: 1000, cap: 14, burst: 3, mix: { 'jrn-runner': 2, 'jrn-sapper': 2 } },
    },
    {
      kind: 'guard', who: 'Nan Rivet', look: NAN, at: { x: 600, y: 340 }, secs: 46, hp: 540, goal: 'Keep Nan Rivet alive while she works',
      mob: { every: 960, cap: 15, burst: 4, mix: { 'jrn-runner': 3, 'jrn-bomber': 1, 'jrn-sapper': 2 } },
      after: { say: [{ who: 'Nan Rivet', text: 'She runs! I will take her down to the harbour the long way and see who needs a lift. You get to the powder. No powder, no signal. No signal, no ship.' }] },
    },
  ],
  barricades: [{ rect: { x: 520, y: 250, w: 150, h: 20 }, hp: 260 }, { rect: { x: 500, y: 290, w: 20, h: 110 }, hp: 260 }, { rect: { x: 760, y: 290, w: 20, h: 120 }, hp: 260 }],
  decor: [
    { k: 'wreck', x: 680, y: 345, s: 1.5 }, { k: 'bodies', x: 380, y: 260 }, { k: 'bodies', x: 820, y: 480 }, { k: 'fire', x: 160, y: 480 }, { k: 'smoke', x: 690, y: 300 }, { k: 'rubble', x: 420, y: 420 }, { k: 'luggage', x: 560, y: 480 },
  ],
  notes: [{ x: 420, y: 330, title: 'Painted on a boiler plate', text: 'IF YOU ARE READING THIS I AM EITHER FIXING IT OR DEAD. IF DEAD, IT IS THE BIG VALVE. IT IS ALWAYS THE BIG VALVE. — N. RIVET' }],
  crates: [{ x: 300, y: 390 }],
  front: { from: 'n', speed: 30, onExit: true, reach: 420 },
};

// ── The Powder Court ─────────────────────────────────────────────────

const gate: ScreenDef = {
  id: 'fire-gate', area: 'powder', at: { x: 720, y: 0 }, title: 'THE NORTH GATE',
  enter: { x: 480, y: 210 }, exit: { x: 480, y: 540, dir: 's' },
  spawns: [{ x: 440, y: 96 }, { x: 480, y: 92 }, { x: 520, y: 96 }, { x: 180, y: 480 }, { x: 910, y: 330 }],
  tint: 0xb8a898,
  intro: [{ text: 'Everything you outran is still behind you, and the gate has no doors left.' }],
  steps: [
    {
      kind: 'fetch', item: 'shot', from: [{ x: 640, y: 310 }, { x: 790, y: 310 }, { x: 220, y: 240 }], to: { x: 480, y: 390 }, goal: 'Load the gate gun: powder, wad, shot',
      say: [{ who: 'Old Gunner Brisket', text: 'WHAT? Speak up! There is ONE gun that points IN, and I have been saving it for the tax man. LOAD HER!' }],
      mob: { every: 700, cap: 18, burst: 5, mix: { 'jrn-runner': 4, 'jrn-armour': 1 } },
    },
    {
      kind: 'work', station: 'cannon', secs: 3, at: [{ x: 480, y: 390 }], goal: 'Bring the gatehouse down on them',
      mob: { every: 400, cap: 24, burst: 8, mix: { 'jrn-runner': 3 } },
      after: { blast: { x: 480, y: 130, r: 260, friendly: true }, say: [{ who: 'Old Gunner Brisket', text: 'HA! Forty years a gunner and my best shot is my own front door. Road is shut. Go on, east. I have tea on.' }] },
    },
    { kind: 'clear', n: 7, goal: 'Finish the ones who got through', mob: { every: 1300, cap: 12, mix: { 'jrn-armour': 2 } } },
  ],
  decor: [
    { k: 'sandbags', x: 380, y: 300 }, { k: 'sandbags', x: 580, y: 330 }, { k: 'bodies', x: 440, y: 220 }, { k: 'bodies', x: 540, y: 250 }, { k: 'bodies', x: 400, y: 440 }, { k: 'fire', x: 300, y: 200 }, { k: 'smoke', x: 300, y: 160, s: 1.2 }, { k: 'scorch', x: 480, y: 180, s: 1.8 }, { k: 'flagpole', x: 560, y: 440 }, { k: 'helmet', x: 420, y: 330 },
  ],
  notes: [{ x: 270, y: 420, title: 'A teapot on an ammunition box', text: 'Two cups set out. One has gone cold and been topped up, and gone cold again. He has been expecting Corporal Hask since Tuesday.' }],
  crates: [{ x: 850, y: 400 }],
};

const mines: ScreenDef = {
  id: 'fire-mines', area: 'powder', at: { x: 1400, y: 500 }, title: 'THE PROVING GROUND',
  enter: { x: 90, y: 300 }, exit: { x: 860, y: 305, dir: 'e' },
  spawns: [{ x: 50, y: 160 }, { x: 50, y: 450 }, { x: 500, y: 95 }, { x: 840, y: 100 }, { x: 860, y: 540 }],
  tint: 0xb8a898,
  steps: [
    {
      kind: 'fetch', item: 'keg', from: [{ x: 230, y: 440 }, { x: 520, y: 520 }, { x: 420, y: 150 }], to: { x: 800, y: 305 }, goal: 'Bring signal powder across the minefield',
      say: [{ text: 'Each red pennant is a charge under the dirt. The dead cannot read flags.' }, { text: 'Green powder. The harbour will see it for thirty miles.' }],
      mob: { every: 900, cap: 16, burst: 4, mix: { 'jrn-runner': 4, 'jrn-lantern': 1, 'jrn-armour': 1 } },
    },
    { kind: 'clear', n: 8, goal: 'Clear the harbour gate', mob: { every: 700, cap: 17, burst: 5, mix: { 'jrn-runner': 3, 'jrn-bomber': 2 } } },
  ],
  hazards: [{ kind: 'mines', at: [
    { x: 300, y: 240 }, { x: 370, y: 330 }, { x: 460, y: 265 }, { x: 530, y: 350 }, { x: 640, y: 300 }, { x: 710, y: 350 }, { x: 290, y: 390 }, { x: 420, y: 420 },
    { x: 560, y: 440 }, { x: 350, y: 160 }, { x: 500, y: 185 }, { x: 640, y: 450 }, { x: 760, y: 200 }, { x: 180, y: 220 },
  ] }],
  decor: [
    { k: 'bodies', x: 330, y: 290 }, { k: 'bodies', x: 600, y: 390 }, { k: 'scorch', x: 420, y: 310 }, { k: 'scorch', x: 590, y: 260 }, { k: 'scorch', x: 250, y: 320 }, { k: 'cart', x: 830, y: 250 }, { k: 'helmet', x: 350, y: 300 }, { k: 'smoke', x: 590, y: 240 },
  ],
  notes: [{ x: 120, y: 380, title: 'A range card', text: 'TARGETS HIT TODAY: 0. TARGETS WALKING TOWARD US: see over. The other side is black with pencil marks.' }],
  crates: [{ x: 640, y: 150 }],
  front: { from: 'w', speed: 32, onExit: true, reach: 620 },
};

// ── Emberport ────────────────────────────────────────────────────────

const signal: ScreenDef = {
  id: 'fire-signal', area: 'emberport', at: { x: 640, y: 440 }, title: 'THE LAST TITHE FIRE',
  enter: { x: 90, y: 310 }, exit: { x: 665, y: 535, dir: 's' },
  spawns: [{ x: 60, y: 250 }, { x: 60, y: 480 }, { x: 910, y: 300 }, { x: 910, y: 200 }, { x: 660, y: 95 }, { x: 540, y: 95 }],
  tint: 0xb89a94,
  steps: [
    {
      kind: 'fetch', item: 'plank', need: 4, from: [{ x: 250, y: 250 }, { x: 330, y: 520 }, { x: 860, y: 420 }, { x: 440, y: 180 }], to: { x: 660, y: 370 }, goal: 'Break up the market and feed the brazier',
      say: [{ who: 'Odile Brack', text: 'Harbourmaster. There is one hull still riding out past the mole, and she will not come in blind. Burn it green. Burn it high.' }],
      mob: { every: 1100, cap: 14, burst: 3, mix: { 'jrn-runner': 3, 'jrn-sapper': 1, 'jrn-lantern': 1 } },
    },
    {
      kind: 'hold', secs: 27, at: { x: 660, y: 345, r: 130 }, goal: 'Stay by the fire until the ship answers', mob: { every: 920, cap: 16, burst: 5, mix: { 'jrn-runner': 4, 'jrn-bomber': 2, 'jrn-armour': 1 } },
      after: { say: [{ who: 'Odile Brack', text: 'There! Two long, one short. That is the Second Helping. She is coming in. THE PIER, all of you, MOVE!' }] },
    },
  ],
  decor: [
    { k: 'fire', x: 250, y: 130, s: 1.3 }, { k: 'smoke', x: 250, y: 90, s: 1.5 }, { k: 'fire', x: 880, y: 500, s: 1.2 }, { k: 'bodies', x: 480, y: 310 }, { k: 'bodies', x: 780, y: 260 }, { k: 'luggage', x: 580, y: 500 }, { k: 'luggage', x: 610, y: 516, s: 0.8 }, { k: 'luggage', x: 720, y: 500 },
    { k: 'cart', x: 380, y: 330 }, { k: 'toy', x: 640, y: 480 }, { k: 'chalk', x: 560, y: 250, text: 'NAMES OF THE MISSING' }, { k: 'lavacrack', x: 180, y: 420, s: 1.3 },
  ],
  notes: [{ x: 570, y: 275, title: 'Chalked on the square', text: 'Six hundred and eleven names, in a watchman\'s neat hand. Beside most of them, in other hands: HERE. HERE. HERE.' }],
  crates: [{ x: 850, y: 190 }],
  hazards: [{ kind: 'bombs', every: 3400, r: 60, color: 0xff6a2a }],
  front: { from: 'w', speed: 30, onExit: true, reach: 470 },
};

const pier: ScreenDef = {
  id: 'fire-pier', area: 'emberport', at: { x: 820, y: 830 }, title: 'THE LONG PIER',
  enter: { x: 480, y: 220 }, exit: { x: 480, y: 530, dir: 's', r: 56 },
  spawns: [{ x: 480, y: 92 }, { x: 380, y: 95 }, { x: 570, y: 95 }, { x: 50, y: 110 }, { x: 910, y: 110 }, { x: 45, y: 330 }, { x: 915, y: 330 }],
  tint: 0xb090a0,
  intro: [{ who: 'Odile Brack', text: 'Two minutes to bring her alongside. Boards at the barricades, shot by the gun. Nobody gets past us and nobody gets left.' }],
  steps: [
    {
      kind: 'stand', secs: 125, goal: 'HOLD THE PIER',
      say: [{ text: 'E at a barricade mends it. E at the gun fires it up the road.' }],
      mob: { every: 760, cap: 20, burst: 5, mix: { 'jrn-runner': 4, 'jrn-bomber': 2, 'jrn-lantern': 2, 'jrn-sapper': 3, 'jrn-armour': 2 } },
      after: { say: [{ who: 'Odile Brack', text: 'She is alongside! GO! GO! GO!' }] },
    },
  ],
  barricades: [
    { rect: { x: 310, y: 176, w: 120, h: 22 }, hp: 420 }, { rect: { x: 430, y: 176, w: 100, h: 22 }, hp: 420 }, { rect: { x: 530, y: 176, w: 92, h: 22 }, hp: 420 },
    { rect: { x: 176, y: 178, w: 40, h: 22 }, hp: 320 }, { rect: { x: 150, y: 290, w: 22, h: 140 }, hp: 360 }, { rect: { x: 800, y: 290, w: 22, h: 140 }, hp: 360 },
  ],
  cannon: { x: 480, y: 262 },
  decor: [
    { k: 'luggage', x: 400, y: 400 }, { k: 'luggage', x: 560, y: 390 }, { k: 'luggage', x: 590, y: 402, s: 0.8 }, { k: 'bodies', x: 340, y: 130 }, { k: 'bodies', x: 620, y: 120 }, { k: 'fire', x: 700, y: 110, s: 1.5 }, { k: 'smoke', x: 700, y: 90, s: 1.8 },
    { k: 'fire', x: 230, y: 110, s: 1.4 }, { k: 'smoke', x: 230, y: 90, s: 1.6 }, { k: 'sandbags', x: 400, y: 330 }, { k: 'sandbags', x: 570, y: 330 }, { k: 'toy', x: 446, y: 460 },
  ],
  notes: [{ x: 446, y: 440, title: 'A tin soldier, standing guard', text: 'Someone has set it at the head of the pier facing the town, very carefully, so it can see.' }],
  crates: [{ x: 340, y: 380 }, { x: 620, y: 380 }],
  hazards: [{ kind: 'bombs', every: 5200, r: 58, color: 0xff6a2a }],
  front: { from: 'n', speed: 46, onExit: true, reach: 300 },
  ship: { from: { x: 1240, y: 520 }, to: { x: 690, y: 505 } },
};

export const BRANDMARK_JOURNEY: JourneyDef = {
  isle: 'fire',
  name: 'Brandmark',
  tagline: 'Down the mountain, ahead of the lava',
  threat: 'THE ERUPTION: once the way out opens, lava comes in behind you',
  rating: 2,
  color: 0xff6a1a,
  prologue: [
    'King Ashgrave burned what he took. For forty years it all went up the mountain.',
    'Five nights ago the tithe-fires went out. Last night the mountain opened.',
    'There is one ship left. It is at the bottom.',
  ],
  epilogue: [
    'The Second Helping turns for open water with her rails full.',
    'Behind you Brandmark goes under its own fire, court by court, until only the lighthouse is showing.',
    'Someone at the stern is reading six hundred and eleven names. People keep answering.',
  ],
  sections: [
    { id: 'kiln', name: 'The Kiln', element: 'fire', screens: [cages, grate] },
    { id: 'caldera', name: 'The Caldera', element: 'magma', screens: [steps, camp, tube] },
    { id: 'candlewick', name: 'Candlewick', element: 'wax', screens: [vigil, wagon] },
    { id: 'corona', name: 'The Corona', element: 'plasma', screens: [sunlamp, wombs] },
    { id: 'hearth', name: 'The Hearth', element: 'fire', screens: [doors, captain] },
    { id: 'boilerworks', name: 'The Boilerworks', element: 'pressure', screens: [steam, engine] },
    { id: 'powder', name: 'The Powder Court', element: 'gunpowder', screens: [gate, mines] },
    { id: 'emberport', name: 'Emberport', element: 'fire', screens: [signal, pier] },
  ],
};
