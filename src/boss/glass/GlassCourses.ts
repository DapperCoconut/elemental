import type { Hazard, Pane } from './GlassMove';

/**
 * Every course there is: the four floors of the climb, and the nine that rise out of the floor in the fight. Written with the
 * way up going right to left for the climb and toward somebody standing on the right for the fight; `mirrored` turns one round.
 * `.verify-glass.mjs courses` and `climb` find a way up each of them, so run those after touching a number here.
 */

export const W = 960;
/** The hall's floor, clear of the ability tray. */
export const FLOOR_Y = 562;
export const LEFT = 24, RIGHT = 936;

export interface Course { name: string; panes: Pane[]; hazards: Hazard[]; /** The order they are meant to be climbed in. */ way: number[] }
export interface Storey extends Course { start: { x: number; y: number }; door: { x: number; y: number }; lantern: { x: number; y: number } }

const slab = (x: number, r: number, y: number): Pane => ({ x, y, w: r - x, kind: 'slab' });
const pane = (x: number, r: number, y: number): Pane => ({ x, y, w: r - x, kind: 'pane' });
const crack = (x: number, r: number, y: number): Pane => ({ x, y, w: r - x, kind: 'crack' });
const bounce = (x: number, r: number, y: number): Pane => ({ x, y, w: r - x, kind: 'bounce' });
const slide = (x: number, r: number, y: number, dx: number, dy: number, period: number, phase = 0): Pane => ({ x, y, w: r - x, kind: 'pane', glide: { dx, dy, period, phase } });
const beam = (x: number, y: number, a0: number, a1: number, period: number, len: number, on: number, every: number, phase = 0): Hazard => ({ kind: 'beam', x, y, a0, a1, period, len, on, every, phase });
const rad = (d: number): number => (d * Math.PI) / 180;
const upTo = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

const mirrorPane = (p: Pane): Pane => ({ ...p, x: W - p.x - p.w, glide: p.glide && { ...p.glide, dx: -p.glide.dx } });
const mirrorHazard = (h: Hazard): Hazard => {
  switch (h.kind) {
    case 'blade': return { ...h, x: W - h.x, glide: h.glide && { ...h.glide, dx: -h.glide.dx } };
    case 'beam': return { ...h, x: W - h.x, a0: Math.PI - h.a0, a1: Math.PI - h.a1 };
    case 'spitter': return { ...h, x: W - h.x, a: Math.PI - h.a };
    case 'spikes': return { ...h, x: W - h.x - h.w };
  }
};
export const mirrored = (c: Course): Course => ({ ...c, panes: c.panes.map(mirrorPane), hazards: c.hazards.map(mirrorHazard) });
const turned = (s: Storey): Storey => { const at = (p: { x: number; y: number }): { x: number; y: number } => ({ x: W - p.x, y: p.y }); return { ...s, ...mirrored(s), start: at(s.start), door: at(s.door), lantern: at(s.lantern) }; };

// ── The climb ──────────────────────────────────────────────────────────

export const STOREYS: Storey[] = [
  {
    name: 'The Buried Hall', start: { x: 74, y: 522 }, door: { x: 66, y: 124 }, lantern: { x: 132, y: 540 },
    panes: [
      slab(24, 190, 540), pane(250, 345, 496), pane(410, 500, 440), crack(566, 650, 396), crack(716, 800, 350), slab(846, 936, 300),
      slide(724, 814, 246, -170, 0, 5), slab(396, 506, 214), slab(176, 296, 186), slab(24, 112, 124),
    ],
    hazards: [{ kind: 'blade', x: 348, y: 96, r: 21, glide: { dx: 0, dy: 190, period: 2.8 } }],
    way: upTo(10),
  },
  turned({
    name: 'The Lightwell', start: { x: 74, y: 522 }, door: { x: 66, y: 130 }, lantern: { x: 128, y: 540 },
    panes: [
      slab(24, 172, 540), pane(226, 326, 484), pane(396, 496, 484), pane(566, 666, 484), slab(752, 862, 440), bounce(876, 936, 452),
      slab(716, 836, 214), slide(560, 646, 206, -120, 0, 4.4), crack(296, 384, 182), slab(180, 254, 160), slab(24, 120, 130),
    ],
    hazards: [beam(446, 250, rad(38), rad(142), 6.4, 275, 1.8, 3.2), beam(412, 58, rad(90), rad(90), 1, 190, 1.2, 2.9, 0.4)],
    way: upTo(11),
  }),
  {
    name: 'The Splinter Works', start: { x: 74, y: 522 }, door: { x: 62, y: 128 }, lantern: { x: 118, y: 540 },
    panes: [
      slab(24, 156, 540), pane(212, 312, 498), crack(372, 454, 456), pane(516, 622, 414), slab(690, 796, 376),
      slide(846, 930, 372, 0, -176, 5), slab(690, 800, 190), crack(556, 634, 190), crack(424, 502, 176), pane(280, 372, 186), slab(24, 178, 128),
    ],
    hazards: [
      { kind: 'spitter', x: 936, y: 394, a: Math.PI, speed: 235, every: 2.7, range: 470 },
      { kind: 'spitter', x: 936, y: 478, a: Math.PI, speed: 235, every: 3.1, range: 780, phase: 0.5 },
      { kind: 'spitter', x: 180, y: 162, a: 0, speed: 225, every: 3.2, range: 640 },
    ],
    way: upTo(11),
  },
  turned({
    name: 'The Crown', start: { x: 74, y: 522 }, door: { x: 214, y: 134 }, lantern: { x: 124, y: 540 },
    panes: [
      slab(24, 150, 540), bounce(208, 280, 548), slab(336, 430, 336), slide(480, 566, 332, 90, 0, 4.4), slab(754, 850, 334), bounce(872, 936, 392),
      slab(752, 838, 158), crack(626, 700, 154), crack(500, 574, 144), crack(376, 450, 152), slab(148, 312, 134),
    ],
    hazards: [
      { kind: 'blade', x: 322, y: 432, r: 18, orbit: 40, period: 3 },
      beam(702, 58, rad(90), rad(90), 1, 330, 1.1, 2.9),
      { kind: 'spitter', x: 316, y: 132, a: 0, speed: 215, every: 3.4, range: 470 },
      { kind: 'blade', x: 600, y: 60, r: 17, glide: { dx: 0, dy: 76, period: 2.4 } },
    ],
    way: upTo(11),
  }),
];

// ── The hall ───────────────────────────────────────────────────────────

/** Where they stand, and how far each half of the floor keeps once it is broken. */
export const STAND = 800;
export const SOUND_FLOOR: Pane[] = [{ x: 0, y: FLOOR_Y, w: W, kind: 'floor' }];
export const BROKEN_FLOOR: Pane[] = [{ x: 0, y: FLOOR_Y, w: 236, kind: 'floor' }, { x: 352, y: FLOOR_Y, w: 118, kind: 'floor' }, { x: 588, y: FLOOR_Y, w: 372, kind: 'floor' }];

/** Three for each phase, in the order they come. The last pane of each looks down on their head. */
export const COURSES: Course[][] = [
  [
    { name: 'steps', panes: [pane(70, 180, 494), pane(226, 330, 410), pane(382, 478, 322), pane(528, 640, 234)], hazards: [], way: upTo(4) },
    { name: 'thin ice', panes: [pane(420, 520, 492), crack(292, 382, 408), crack(428, 512, 322), pane(546, 640, 236)], hazards: [], way: upTo(4) },
    { name: 'the lift', panes: [pane(96, 196, 494), slide(250, 340, 470, 0, -160, 4.6), pane(400, 486, 300), pane(540, 640, 228)], hazards: [{ kind: 'blade', x: 443, y: 196, r: 18, glide: { dx: 0, dy: -100, period: 2.8 } }], way: upTo(4) },
  ],
  [
    { name: 'the drum', panes: [bounce(120, 196, 543), pane(250, 346, 344), slide(392, 474, 286, 60, 0, 3.8), pane(566, 646, 222)], hazards: [{ kind: 'blade', x: 240, y: 432, r: 18, orbit: 44, period: 3.2 }], way: upTo(4) },
    { name: 'the ferries', panes: [slide(70, 170, 492, 170, 0, 4.4), slide(400, 480, 470, 0, -140, 4.2), crack(296, 372, 250), crack(430, 506, 222), pane(556, 640, 214)], hazards: [], way: upTo(5) },
    { name: 'the prism', panes: [pane(60, 156, 490), pane(226, 316, 410), crack(76, 160, 330), pane(222, 320, 250), slide(384, 470, 226, 165, 0, 4)], hazards: [beam(190, 96, rad(90), rad(52), 5.4, 330, 1.2, 3.2)], way: upTo(5) },
  ],
  [
    { name: 'falling glass', panes: [crack(120, 206, 492), crack(262, 340, 408), crack(396, 472, 324), crack(536, 622, 238)], hazards: [{ kind: 'blade', x: 366, y: 300, r: 17, orbit: 60, period: 3.4 }], way: upTo(4) },
    { name: 'the gallery', panes: [bounce(376, 446, 543), crack(270, 344, 340), pane(120, 206, 282), crack(262, 336, 222), slide(392, 470, 214, 150, 0, 3.8)], hazards: [{ kind: 'spitter', x: 24, y: 256, a: 0, speed: 215, every: 3.3, range: 420 }], way: upTo(5) },
    { name: 'the broken lift', panes: [slide(80, 164, 500, 0, -150, 4), crack(230, 308, 300), slide(366, 446, 330, 0, -110, 3.8), pane(548, 634, 222)], hazards: [beam(500, 70, rad(90), rad(90), 1, 260, 1, 2.8), { kind: 'blade', x: 269, y: 200, r: 17, glide: { dx: 0, dy: -90, period: 2.6 } }], way: upTo(4) },
  ],
];
