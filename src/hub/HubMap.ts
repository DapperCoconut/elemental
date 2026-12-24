/** Where everything in the Hub stands. Pure geometry: the scene draws from it, and bots walk by it. */

export interface Pt { x: number; y: number }

export const WORLD = { w: 2720, h: 1560 };
/** How far the ground reaches above y = 0: the glade with the fishing pool, north of the market. */
export const NORTH = 460;
/** The fishing pool, and the one beside it who sells rods. */
export const POOL = { x: 1050, y: -110, rx: 250, ry: 104 };
export const ANGLER: Pt = { x: 1378, y: -40 };
const GLADE = 420;
export const PLAZA = { x: 1050, y: 640, rx: 640, ry: 330 };
export const FOUNTAIN = { x: 1050, y: 640, r: 74 };
export const SPAWN: Pt = { x: 1050, y: 770 };
/** The way out, back to the title. */
export const EXIT: Pt = { x: 236, y: 640 };
/** Where an elemental shard becomes an element. The point is the front edge of its platform. */
export const SHRINE: Pt = { x: 262, y: 440 };
/** The mine: a pit below the market with steps going down into it. The point is the last step. */
export const CAVE: Pt = { x: 1050, y: 1316 };
export const PIT = { x: 1050, y: 1336, rx: 168, ry: 84 };
export const RING = { x: 2170, y: 650, rx: 330, ry: 226, wall: 86, gate: 58 };

/** Stall plots: the foot of each counter. Two rows across the market, and two at its west end. */
export const PLOT_AT: readonly Pt[] = [
  { x: 610, y: 440 }, { x: 790, y: 408 }, { x: 945, y: 392 }, { x: 1155, y: 392 }, { x: 1310, y: 408 }, { x: 1490, y: 440 },
  { x: 610, y: 896 }, { x: 790, y: 928 }, { x: 1310, y: 928 }, { x: 1490, y: 896 },
  { x: 470, y: 560 }, { x: 470, y: 770 },
];
export const STALL_W = 118;
/** Plots the bot traders keep. */
export const BOT_PLOTS = [1, 4, 6];
export const isBotPlot = (i: number): boolean => BOT_PLOTS.includes(i);

export const LAMPS: readonly Pt[] = [
  { x: 700, y: 560 }, { x: 1400, y: 560 }, { x: 700, y: 760 }, { x: 1400, y: 760 }, { x: 960, y: 1010 }, { x: 1140, y: 1010 },
  { x: 960, y: 1180 }, { x: 1140, y: 1180 }, { x: 1690, y: 575 }, { x: 1690, y: 715 }, { x: 350, y: 575 }, { x: 350, y: 705 },
];
export const BENCHES: readonly Pt[] = [{ x: 880, y: 560 }, { x: 1220, y: 560 }, { x: 880, y: 745 }, { x: 1220, y: 745 }];
export const POND = { x: 520, y: 1130, rx: 190, ry: 88 };

/** Trees and rocks round the edges: [x, y, size]. */
export const TREES: readonly [number, number, number][] = [
  [120, 250, 1.2], [250, 180, 1], [380, 260, 1.1], [540, 190, 1.2], [700, 150, 1], [860, 190, 1.15], [1235, 185, 1], [1400, 150, 1.15],
  [1560, 210, 1.2], [1700, 330, 1], [1690, 160, 1.1], [120, 440, 1.1], [90, 850, 1.2], [200, 980, 1], [130, 1140, 1.2], [280, 1200, 1.1], [330, 930, 1],
  [760, 1200, 1.1], [820, 1070, 1], [1330, 1090, 1.05], [1460, 1200, 1.2], [1610, 1080, 1], [1720, 960, 1.1], [1760, 1200, 1.15], [1930, 1120, 1],
  [2090, 1190, 1.2], [2280, 1120, 1.05], [2440, 1200, 1.1], [2600, 1060, 1.2], [2640, 880, 1], [2660, 420, 1.15], [2590, 230, 1.2], [2400, 160, 1], [2160, 140, 1.1], [1900, 170, 1.2],
  [420, 1360, 1.2], [600, 1450, 1.1], [760, 1400, 1.15], [1340, 1410, 1.2], [1500, 1350, 1], [1680, 1440, 1.2], [1900, 1340, 1.1], [2120, 1430, 1.2], [2350, 1360, 1.05], [2560, 1430, 1.2], [230, 1440, 1.1],
  [590, 40, 1.1], [560, -90, 1.2], [600, -230, 1.05], [700, -330, 1.2], [860, -345, 1.1], [1040, -350, 1.25], [1230, -345, 1.1], [1400, -330, 1.2], [1510, -220, 1.1], [1540, -70, 1.2], [1500, 60, 1],
  [410, 60, 1.2], [380, -130, 1.1], [430, -300, 1.2], [1690, 20, 1.15], [1720, -160, 1.1], [1660, -310, 1.2], [200, -40, 1.1], [180, -260, 1.2], [1900, -80, 1.2], [1950, -280, 1.1], [2150, -30, 1.1], [2240, -230, 1.2], [2480, -60, 1.2], [2560, -270, 1.1],
];

const inEllipse = (x: number, y: number, e: { x: number; y: number; rx: number; ry: number }, grow = 0): boolean => {
  const dx = (x - e.x) / (e.rx + grow), dy = (y - e.y) / (e.ry + grow);
  return dx * dx + dy * dy < 1;
};

/** On the bank of the fishing pool. */
export const byPool = (x: number, y: number): boolean => inEllipse(x, y, POOL, 56);

/** Standing on the coliseum's sand, where a challenge can be made. */
export const inRing = (x: number, y: number): boolean => inEllipse(x, y, RING, 6);

/** Can a walker's feet be here? `stalls`: plots with something built on them. */
export function walkable(x: number, y: number, stalls: ReadonlySet<number>): boolean {
  if (x < 70 || x > WORLD.w - 60 || y > WORLD.h - 60) return false;
  if (y < 230 && (Math.abs(x - POOL.x) > GLADE || y < POOL.y - POOL.ry - 80)) return false;
  if (inEllipse(x, y, POOL, 10) || (Math.abs(x - ANGLER.x) < 26 && Math.abs(y - ANGLER.y) < 14)) return false;
  // The pit, but for its steps.
  if (inEllipse(x, y, PIT, 10) && !(Math.abs(x - CAVE.x) < 34 && y < CAVE.y + 10)) return false;
  if (inEllipse(x, y, { x: FOUNTAIN.x, y: FOUNTAIN.y, rx: FOUNTAIN.r + 14, ry: FOUNTAIN.r * 0.62 + 10 })) return false;
  if (inEllipse(x, y, POND, 8)) return false;
  if (inEllipse(x, y, { x: SHRINE.x, y: SHRINE.y - 30, rx: 112, ry: 34 })) return false;
  // The coliseum's wall, open at its west gate.
  if ((inEllipse(x, y, RING, RING.wall) || inEllipse(x, y - 44, RING, RING.wall)) && !inEllipse(x, y, RING, -4) && !(x < RING.x && Math.abs(y - RING.y) < RING.gate - 10)) return false;
  for (const i of stalls) { const p = PLOT_AT[i]; if (Math.abs(x - p.x) < STALL_W / 2 + 6 && y > p.y - 22 && y < p.y + 8) return false; }
  for (const t of TREES) if (Math.abs(x - t[0]) < 15 && Math.abs(y - t[1]) < 9) return false;
  for (const l of LAMPS) if (Math.abs(x - l.x) < 8 && Math.abs(y - l.y) < 6) return false;
  return true;
}

/**
 * Where a fight's arena coordinates fall on the sand. The coliseum has three lanes, so several bouts can be watched
 * at once: the bots keep the first.
 */
export function ringPoint(lane: number, x: number, y: number): Pt {
  return { x: RING.x + (x - 480) * 0.46, y: RING.y + (lane === 0 ? -118 : lane === 1 ? 8 : 128) + (y - 320) * 0.17 };
}

/** The nearest place to `p` that can be stood on. */
export function nearestWalkable(p: Pt, stalls: ReadonlySet<number>): Pt {
  for (let r = 0; r < 300; r += 12) for (let a = 0; a < 12; a++) {
    const x = p.x + Math.cos(a * 0.524) * r, y = p.y + Math.sin(a * 0.524) * r;
    if (walkable(x, y, stalls)) return { x, y };
  }
  return SPAWN;
}
