import type { Solid } from '../../../../isles/IslesTypes';
import { shadow } from '../../../../isles/art/IsleArt';
import { isleHusk } from '../../JourneyScript';
import type { JourneyDef, Mob, ScreenDef } from '../../JourneyTypes';
import { post, rope, wobble, fillPts } from '../kit';
import { WATER_DEAD } from './dead';
import { DECK, light, oars, seaRoom } from './harbour';
import { bell, lifeline, sluices } from './palace';
import { iceSaw, lanternjaw, slick } from './reach';
import { tide, type TideData } from './tide';
import { causeway, heave, presses } from './town';

const DIVER = isleHusk('water', 'diver'), WRECKER = isleHusk('water', 'wrecker');
const mob = (every: number, cap: number, burst: number, mix: Record<string, number> = {}): Mob => ({ every, cap, burst, mix: { 'jrn-runner': 2, ...mix } });
const low = (d: TideData): Record<string, unknown> => d as Record<string, unknown>;
const ODO = 'Odo Fathomsby';

// ── The Undertow ─────────────────────────────────────────────────────

const basin: ScreenDef = {
  id: 'water-basin', area: 'undertow', at: { x: 300, y: 1000 }, title: 'THE FLOODED HALL',
  enter: { x: 600, y: 110 }, exit: { x: 600, y: 710, dir: 's' }, den: { x: 320, y: 630 },
  data: low({ low: [{ x: 130, y: 350, rx: 215, ry: 165 }, { x: 1070, y: 350, rx: 215, ry: 165 }], from: 2 }),
  intro: [{ text: 'The Queen is dead and the sluices have jammed. The palace is filling from the bottom.' }, { who: ODO, text: 'Twenty years I have wanted to see the inside of this place. I would like to stop now.' }],
  steps: [{
    kind: 'script', script: sluices, goal: 'Hold BOTH sluice wheels open, together',
    say: [{ who: ODO, text: 'Two wheels, one at each end. One on its own just makes the other one angry!' }, { text: 'Watch the tide, top left. The wheels are on low ground: when it comes in, you wade.' }],
    mob: mob(1150, 11, 3), after: { open: ['drain'], say: [{ who: ODO, text: 'Listen to that! That is a hall going down a plughole. Follow it!' }] },
  }],
  blockers: [{ id: 'drain', kind: 'gate', rect: { x: 505, y: 688, w: 190, h: 26 } }],
  decor: [{ k: 'bubble', x: 520, y: 560 }, { k: 'bubble', x: 800, y: 520 }, { k: 'bubble', x: 900, y: 640 }, { k: 'pearls', x: 700, y: 180 }, { k: 'weed', x: 60, y: 580 }, { k: 'weed', x: 1140, y: 600 }, { k: 'weed', x: 760, y: 660 }, { k: 'luggage', x: 450, y: 200 }],
  notes: [{ x: 740, y: 200, title: 'The Ballast Roll', text: 'A list of everyone kept asleep under the palace, by weight. The Queen has written "do not wake, it alters the trim" beside a family of five.' }],
  crates: [{ x: 880, y: 560 }],
};

const currents: ScreenDef = {
  id: 'water-currents', area: 'undertow', at: { x: 300, y: 1800 }, title: 'THREE CURRENTS',
  enter: { x: 600, y: 92 }, exit: { x: 600, y: 690, dir: 's' }, den: { x: 380, y: 640 },
  data: low({ still: true, from: 6 }),
  steps: [{
    kind: 'script', script: lifeline, goal: 'Carry the rope across, post to post',
    say: [{ text: 'Step in bare-handed and it takes you to the mouths in the wall. Keep a hand on the rope.' }, { who: ODO, text: 'One goes out with the end. One stays and braces. That is how nobody drowns.' }],
    mob: mob(1300, 10, 3), after: { say: [{ who: ODO, text: 'The bell! My bell! She is still on her chain, down in the Abyssal. She will have us out.' }] },
  }],
  decor: [{ k: 'weed', x: 130, y: 540 }, { k: 'weed', x: 1080, y: 520 }, { k: 'bubble', x: 820, y: 600 }, { k: 'pearls', x: 330, y: 540 }, { k: 'bodies', x: 740, y: 640 }],
  notes: [{ x: 860, y: 560, title: 'Scratched in the wall', text: 'HOLD THE ROPE is cut in the stone, very old. Under it, newer: WHAT ROPE' }],
  crates: [{ x: 760, y: 540 }],
};

// ── The Abyssal Court ────────────────────────────────────────────────

const bellWalk: ScreenDef = {
  id: 'water-bell', area: 'abyssal', at: { x: 600, y: 700 }, title: 'THE BUBBLE HAS BURST',
  enter: { x: 250, y: 220 }, exit: { x: 600, y: 700, dir: 's' }, den: { x: 1010, y: 300 },
  data: low({ still: true }), tint: 0x9ac0d8,
  intro: [{ text: 'The court lived in one great bubble. It has a hole in it now.' }],
  steps: [{
    kind: 'script', script: bell, goal: 'Walk the bell to the trench. Stay in its air',
    say: [{ who: ODO, text: 'Stay close and she will roll. The more of us shove, the faster. And somebody PUMP!' }, { text: 'Hold E at the bell to pump. Outside its air you are breathing sea.' }],
    mob: mob(1250, 10, 3), after: { say: [{ who: ODO, text: 'Shh. Lamps down. That is not a street light.' }] },
  }],
  decor: [{ k: 'bubble', x: 180, y: 520 }, { k: 'weed', x: 420, y: 620 }, { k: 'weed', x: 960, y: 620 }, { k: 'bodies', x: 480, y: 600 }, { k: 'luggage', x: 850, y: 330 }],
  notes: [{ x: 760, y: 560, title: 'A lamplighter\'s glove', text: 'Stitched inside the cuff: COUNT THE LAMPS GOING OUT AND COUNT THEM COMING BACK. IF THERE IS ONE MORE, RUN.' }],
};

const ribs: ScreenDef = {
  id: 'water-jaw', area: 'abyssal', at: { x: 60, y: 900 }, title: 'ONE LAMP TOO MANY',
  enter: { x: 1100, y: 320 }, exit: { x: 1150, y: 560, dir: 'e' }, den: { x: 700, y: 640 },
  data: low({ still: true }), dark: 0.5,
  steps: [{
    kind: 'script', script: lanternjaw, goal: 'Bait it in under the whale ribs, then drop them on it',
    say: [{ who: ODO, text: 'The Lanternjaw. Hide like a harbour wall. But it cannot leave a glowing fish alone, and THOSE ribs are only on ropes…' }, { text: 'Hang a fish under the ribs. When it comes to eat, let go the rope.' }],
    mob: mob(2300, 6, 0), after: { say: [{ who: ODO, text: 'Ha! Under a whale! Oh, I shall be telling that one for years. Up, up, to the harbour!' }] },
  }],
  decor: [{ k: 'weed', x: 110, y: 420 }, { k: 'weed', x: 860, y: 660 }, { k: 'bubble', x: 820, y: 460 }, { k: 'bodies', x: 1040, y: 440 }, { k: 'bodies', x: 160, y: 560 }],
  crates: [{ x: 1000, y: 420 }, { x: 130, y: 500 }],
};

// ── The Rimefast Court ───────────────────────────────────────────────

const ice: ScreenDef = {
  id: 'water-ice', area: 'rimefast', at: { x: 880, y: 560 }, title: 'LOCKED IN',
  enter: { x: 110, y: 420 }, exit: { x: 1150, y: 500, dir: 'e' }, den: { x: 960, y: 440 },
  data: low({ still: true }),
  intro: [{ text: 'Every hull in Rimefast is frozen to the keel. One of them is small enough to cut out.' }],
  steps: [{
    kind: 'script', script: iceSaw, goal: 'Cut the boat out of the ice. One on each end of the saw',
    say: [{ who: ODO, text: 'It is a two-man saw. I have checked. Twice. It will not be talked round.' }, { text: 'The ice cracks where you stand still. When it goes white, move.' }],
    mob: mob(1200, 11, 3, { [WRECKER]: 2 }), after: { say: [{ who: ODO, text: 'She floats! I will scull her round to Brinehollow. You take the road. I am sorry about the road.' }] },
  }],
  decor: [{ k: 'snowdrift', x: 200, y: 620 }, { k: 'snowdrift', x: 960, y: 210, s: 1.3 }, { k: 'snowdrift', x: 330, y: 230 }, { k: 'bodies', x: 300, y: 400 }, { k: 'luggage', x: 860, y: 240 }, { k: 'chair', x: 370, y: 580 }],
  notes: [{ x: 300, y: 560, title: 'A skate, one only', text: 'The label says LEFT. Somebody has drawn an unhappy face on it, and somebody else, in a different pencil, has drawn it a friend.' }],
  crates: [{ x: 240, y: 300 }],
};

// ── The Slickharbor Court ────────────────────────────────────────────

const oil: ScreenDef = {
  id: 'water-slick', area: 'slickharbor', at: { x: 640, y: 180 }, title: 'BLACK ROAD',
  enter: { x: 760, y: 660 }, exit: { x: 1150, y: 640, dir: 'e' }, den: { x: 110, y: 310 },
  data: low({ still: true }),
  steps: [{
    kind: 'script', script: slick, goal: 'Pour oil on the road, let them wade in, then light it',
    say: [{ text: 'They are coming down the boardwalk from the west. All of them.' }, { who: 'A docker', text: 'Tap still runs! Pour it across the road and WAIT. Wait till they are in it!' }],
    mob: mob(780, 17, 5), after: { say: [{ who: 'A docker', text: 'Forty years I told them this place was a fire risk.' }] },
  }],
  decor: [{ k: 'fire', x: 470, y: 160, s: 0.8 }, { k: 'smoke', x: 470, y: 130 }, { k: 'smoke', x: 1000, y: 250, s: 1.3 }, { k: 'rubble', x: 780, y: 400 }, { k: 'bodies', x: 460, y: 620 }, { k: 'cart', x: 1000, y: 580 }],
  notes: [{ x: 480, y: 660, title: 'NO NAKED FLAMES', text: 'A tin sign, bent. On the back, in chalk: DAYS WITHOUT INCIDENT, and a very small number, and today\'s date.' }],
  crates: [{ x: 780, y: 440 }],
};

// ── The Inkwell Court ────────────────────────────────────────────────

const ink: ScreenDef = {
  id: 'water-press', area: 'inkwell', at: { x: 600, y: 420 }, title: 'THE CENSOR\'S LOCK',
  enter: { x: 220, y: 430 }, exit: { x: 600, y: 700, dir: 's' }, den: { x: 960, y: 470 },
  data: low({ low: [{ x: 250, y: 560, rx: 210, ry: 62 }, { x: 960, y: 590, rx: 200, ry: 60 }], from: 4 }),
  steps: [{
    kind: 'script', script: presses, goal: 'Somebody read the page aloud',
    say: [{ text: 'The bridge is locked by decree. Press the decree again, letter by letter, and it has to open.' }, { text: 'The page is too wet to leave. One of you holds it up and reads; the rest press what they hear.' }],
    mob: mob(1200, 11, 3, { [WRECKER]: 2 }), after: { open: ['lock'], say: [{ text: 'PASSAGE IS PERMITTED, says the bridge, in her own handwriting.' }] },
  }],
  blockers: [{ id: 'lock', kind: 'gate', rect: { x: 545, y: 596, w: 110, h: 24 } }],
  decor: [{ k: 'papers', x: 480, y: 210 }, { k: 'papers', x: 720, y: 300 }, { k: 'papers', x: 330, y: 340 }, { k: 'papers', x: 900, y: 350 }, { k: 'bodies', x: 250, y: 260 }, { k: 'chair', x: 520, y: 380 }, { k: 'luggage', x: 700, y: 540 }],
  notes: [{ x: 460, y: 500, title: 'A letter, mostly black bars', text: 'My dearest ███, today I ███ and thought of your ███. The weather is ███. Please send ███ as we have none. Love to the ███. Yours, ███.' }],
  crates: [{ x: 960, y: 330 }],
};

// ── The Sailmaker's Court ────────────────────────────────────────────

const sail: ScreenDef = {
  id: 'water-sail', area: 'sailmaker', at: { x: 900, y: 500 }, title: 'THE LAST GOOD SAIL',
  enter: { x: 110, y: 420 }, exit: { x: 640, y: 700, dir: 's' }, den: { x: 1070, y: 350 },
  data: low({ still: true }),
  intro: [{ text: 'The ship outside Brinehollow has no canvas left. The cliff has one sail, and the ship can see the cliff.' }],
  steps: [{
    kind: 'script', script: heave, goal: 'Heave the mainsail up. Pull ON the beat',
    say: [{ who: 'Seamstress Tuck', text: 'All together! Press when the marks meet! HEAVE! And when it blows, you do not pull, you HANG ON!' }],
    mob: mob(1150, 11, 3), after: { say: [{ who: 'Seamstress Tuck', text: 'She has seen it! Look, she is answering! Take it down with you, she will want it!' }] },
  }],
  decor: [{ k: 'ropecoil', x: 330, y: 520 }, { k: 'ropecoil', x: 760, y: 420 }, { k: 'bodies', x: 260, y: 360 }, { k: 'luggage', x: 540, y: 600 }, { k: 'rubble', x: 250, y: 640 }],
  notes: [{ x: 560, y: 560, title: 'A half-sewn flag', text: 'It was going to be the Queen\'s. Somebody has unpicked the crown and started, not very well, on a fish.' }],
  crates: [{ x: 230, y: 560 }],
};

// ── The Tidewater Court ──────────────────────────────────────────────

const road: ScreenDef = {
  id: 'water-causeway', area: 'tidewater', at: { x: 600, y: 900 }, title: 'THE LONG WET ROAD',
  enter: { x: 380, y: 110 }, exit: { x: 600, y: 712, dir: 's' }, den: { x: 960, y: 480 },
  data: low({ low: [{ x: 600, y: 430, rx: 560, ry: 300 }], pull: { x: 0, y: 46 }, cycle: 32, from: 1 }),
  intro: [{ text: 'Eight people are stood at the top of the causeway. It is only a road for half a minute at a time.' }],
  steps: [{
    kind: 'script', script: causeway, goal: 'Ring them on, ring them to a halt, and get all eight over',
    say: [{ who: 'The road warden', text: 'They will do what the bell says! ON when it is out, HALT before it turns. Three dry rocks. Do not get it wrong!' }, { text: 'They freeze if the dead are near them. Keep the road clear.' }],
    mob: mob(1350, 10, 2), after: { say: [{ who: 'The road warden', text: 'Eight. Eight! I have never once got all eight.' }] },
  }],
  decor: [{ k: 'weed', x: 300, y: 560 }, { k: 'weed', x: 880, y: 600 }, { k: 'cart', x: 290, y: 330 }, { k: 'bodies', x: 820, y: 340 }, { k: 'toy', x: 430, y: 300 }],
  notes: [{ x: 420, y: 320, title: 'Tide table, hand-copied', text: 'The last column is headed IF YOU ARE LATE. Every row says the same thing: "wait". One row says "wait, Petra. PLEASE."' }],
  crates: [{ x: 420, y: 560 }],
};

// ── Brinehollow ──────────────────────────────────────────────────────

const boatWalls: Solid[] = [
  { kind: 'rect', x: 0, y: 0, w: 1200, h: DECK.y }, { kind: 'rect', x: 0, y: DECK.y + DECK.h, w: 1200, h: 800 - DECK.y - DECK.h },
  { kind: 'rect', x: 0, y: 0, w: DECK.x, h: 800 }, { kind: 'rect', x: DECK.x + DECK.w, y: 0, w: 1200 - DECK.x - DECK.w, h: 800 },
];
const crossing: ScreenDef = {
  id: 'water-oars', area: 'brinehollow', backdrop: seaRoom, title: 'TWO OARS',
  enter: { x: 800, y: 400 }, exit: { x: 840, y: 400, dir: 'e', r: 60 }, den: { x: 395, y: 400 }, walls: boatWalls,
  data: low({ still: true }),
  intro: [{ who: ODO, text: 'Here she is! All aboard! The lighthouse has gone dark and there is a ship out there looking for it.' }],
  steps: [{
    kind: 'script', script: oars, goal: 'Row to the lighthouse. Both oars go straight, one oar turns',
    say: [{ who: ODO, text: 'Port oar swings her to starboard, starboard to port. I did not invent it.' }, { text: 'They will come up over the stern. If she is holed, somebody bail.' }],
    mob: mob(1700, 7, 2), after: { say: [{ who: ODO, text: 'Mind the step. There is no step.' }] },
  }],
  crates: [{ x: 700, y: 400 }],
};

const beacon: ScreenDef = {
  id: 'water-light', area: 'brinehollow', backdrop: seaRoom, title: 'THE LIGHT',
  enter: { x: 600, y: 690 }, exit: { x: 180, y: 410, dir: 'n', r: 60 }, den: { x: 1050, y: 630 },
  walls: [{ kind: 'rect', x: 0, y: 0, w: 1200, h: 374 }, { kind: 'rect', x: 0, y: 374, w: 124, h: 60 }, { kind: 'rect', x: 236, y: 374, w: 964, h: 60 }, { kind: 'rect', x: 528, y: 440, w: 144, h: 112 }],
  data: low({ still: true }),
  intro: [{ who: 'Pilot Merrow', text: 'Ahoy the rock! I am the Second Tide! I can take everybody you have, if I can SEE!' }],
  steps: [{
    kind: 'script', script: light, goal: 'Keep the light on the ship until she is through the reef',
    say: [{ text: 'Two cranks: left and right. Keep the beam on her, and keep the lamp fed.' }, { who: ODO, text: 'If you see a green light, that is somebody who wants her on the rocks.' }],
    mob: mob(1050, 13, 4, { [DIVER]: 1.5, [WRECKER]: 2 }),
    after: { say: [{ who: 'Pilot Merrow', text: 'Alongside! Jump, all of you! Mind the green lights!' }, { who: ODO, text: 'Somebody look on the chart table. Is there a key? A little brass one?' }] },
  }],
  crates: [{ x: 330, y: 560 }, { x: 880, y: 660 }],
};


/** Set dressing only this isle has. */
const decor: NonNullable<JourneyDef['decor']> = {
  bubble: { // Somebody the Queen kept.
    live: true, paint: (g, d, _r, t) => {
      const y = d.y - 26 + Math.sin(t * 1.1 + d.x) * 7; shadow(g, d.x, d.y + 12, 46);
      g.fillStyle(0x9adcf4, 0.2); g.fillCircle(d.x, y, 30); g.fillStyle(0xc89a78, 1); g.fillCircle(d.x, y + 4, 15); g.fillStyle(0x3a6a8a, 1); g.fillEllipse(d.x, y + 13, 24, 10); g.lineStyle(2, 0x2a1a14, 1); for (const s of [-5, 5]) { g.beginPath(); g.arc(d.x + s, y + 3, 3, 0.3, 2.8); g.strokePath(); }
      g.lineStyle(2.5, 0xe8fbff, 0.8); g.strokeCircle(d.x, y, 30); g.fillStyle(0xffffff, 0.8); g.fillEllipse(d.x - 11, y - 15, 11, 6);
    },
  },
  weed: { live: true, paint: (g, d, r, t) => { for (let i = 0; i < 6; i++) { const x = d.x + (i - 2.5) * 11, h = 34 + r() * 34; let px = x, py = d.y; for (let n = 1; n < 6; n++) { const nx = x + Math.sin(t * 1.4 + n * 0.7 + i) * n * 3, ny = d.y - (h * n) / 5; g.lineStyle(8 - n, 0x0c2a22, 1); g.lineBetween(px, py, nx, ny); g.lineStyle(5 - n * 0.6, i % 2 ? 0x2a8a5a : 0x4aa86a, 1); g.lineBetween(px, py, nx, ny); px = nx; py = ny; } } } },
  pearls: { paint: (g, d, r) => { for (let i = 0; i < 9; i++) { const x = d.x + (r() - 0.5) * 70, y = d.y + (r() - 0.5) * 34; g.fillStyle(0x0a1014, 0.4); g.fillEllipse(x, y + 4, 11, 5); g.fillStyle(0xe8dcf0, 1); g.fillCircle(x, y, 5); g.fillStyle(0xffffff, 1); g.fillCircle(x - 1.5, y - 1.5, 1.8); } } },
  snowdrift: { paint: (g, d) => { const s = d.s ?? 1; fillPts(g, wobble(d.x, d.y + 8, 66 * s, 24 * s, 0, d.x), 0x8ab0cc, 0.6); fillPts(g, wobble(d.x, d.y, 62 * s, 22 * s, 0, d.x), 0xf4fbff, 1); fillPts(g, wobble(d.x - 10, d.y - 6, 36 * s, 10 * s, 0, d.x), 0xffffff, 1); } },
  papers: { paint: (g, d, r) => { for (let i = 0; i < 7; i++) { const x = d.x + (r() - 0.5) * 80, y = d.y + (r() - 0.5) * 44, w = 14 + r() * 8; g.fillStyle(0x08080c, 1); g.fillRect(x - 1, y - 1, w + 2, 20); g.fillStyle(0xfaf8f0, 1); g.fillRect(x, y, w, 18); for (let n = 0; n < 4; n++) { g.fillStyle(r() < 0.4 ? 0x08080c : 0x6a6a7a, 1); g.fillRect(x + 2, y + 3 + n * 4, w - 5, r() < 0.4 ? 3 : 1.4); } } } },
  ropecoil: { paint: (g, d) => { post(g, d.x + 34, d.y, 30, 0x6a4a2a, true); rope(g, { x: d.x + 30, y: d.y - 12 }, { x: d.x, y: d.y }, 0xc8a874, 4, 0.5); for (let i = 0; i < 4; i++) { g.lineStyle(7, 0x140e0a, 1); g.strokeEllipse(d.x, d.y - i * 5, 48 - i * 5, 22 - i * 2); g.lineStyle(4.5, 0xd0b07a, 1); g.strokeEllipse(d.x, d.y - i * 5, 48 - i * 5, 22 - i * 2); } } },
};

export const WATER_JOURNEY: JourneyDef = {
  isle: 'water',
  name: 'The Drowned Reach',
  tagline: 'Up from the bottom of the sea, between tides',
  threat: 'THE TIDE: low ground floods on the clock. You wade in it. They do not mind it at all',
  rating: 2,
  color: 0x2a8aff,
  kin: ['water', 'depths', 'ice', 'oil', 'ink', 'cloth'],
  rule: tide,
  husks: WATER_DEAD,
  decor,
  leave: 'GET ABOARD THE SECOND TIDE',
  mood: { motes: [0xbfe4f4, 0x6ad0ff], fall: 1.9, sway: 60, count: 70, edge: [0x06141e, 0x0a2c48], soot: 0.45 },
  prologue: [
    'Queen Undertow kept the sea outside the door, and charged for it.',
    'Nobody is minding the door now.',
    'There is a ship standing off Brinehollow. She cannot find the way in, and you are under the floor.',
  ],
  epilogue: [
    'The Second Tide goes out on the ebb with the light still turning behind her.',
    'It turned all night. Nobody has ever said who stayed to wind it.',
    'There was a key on the chart table. Odo has gone very quiet, and is breathing the air.',
  ],
  sections: [
    { id: 'undertow', name: 'The Undertow', element: 'water', screens: [basin, currents] },
    { id: 'abyssal', name: 'The Abyssal Court', element: 'depths', screens: [bellWalk, ribs] },
    { id: 'rimefast', name: 'The Rimefast Court', element: 'ice', screens: [ice] },
    { id: 'slickharbor', name: 'The Slickharbor Court', element: 'oil', screens: [oil] },
    { id: 'inkwell', name: 'The Inkwell Court', element: 'ink', screens: [ink] },
    { id: 'sailmaker', name: "The Sailmaker's Court", element: 'cloth', screens: [sail] },
    { id: 'tidewater', name: 'The Tidewater Court', element: 'water', screens: [road] },
    { id: 'brinehollow', name: 'Brinehollow', element: 'water', screens: [crossing, beacon] },
  ],
};
