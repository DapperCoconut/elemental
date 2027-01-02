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
/** The workbench, on the near side of the mine's steps. */
export const WORKBENCH: Pt = { x: 806, y: 1290 };
export const byWorkbench = (x: number, y: number): boolean => Math.abs(x - WORKBENCH.x) < 76 && y > WORKBENCH.y - 20 && y < WORKBENCH.y + 62;
/** The football pitch: its middle and size inside the lines, and the foot of the stand on its far side. */
export const FIELD = { x: 2170, y: 670, w: 640, h: 340, stand: { y: 448, w: 520 } };

/** The garden, south of the pitch: a fence with a gate in its west side, twelve beds, and the gardener by their bench. */
export const GARDEN = { l: 1980, t: 1140, r: 2576, b: 1426, gate: 1290, half: 38, bench: { x: 2064, y: 1196 } };
export const GARDENER: Pt = { x: 2086, y: 1230 };
/** Beds in the order they are cleared: the row by the gate's path first. */
export const BED_AT: readonly Pt[] = [1290, 1212, 1368].flatMap((y) => [2212, 2312, 2412, 2512].map((x) => ({ x, y })));

/** The Nexus, a great computer between the pitch and the garden. The point is the middle of its front edge. */
export const NEXUS = { x: 1862, y: 968, w: 188, d: 46 };
export const byNexus = (x: number, y: number): boolean => Math.abs(x - NEXUS.x) < NEXUS.w / 2 + 16 && y > NEXUS.y - 14 && y < NEXUS.y + 66;

/** Perfect Void's four platforms round the shrine, in the order of `VOID_ELS`: money, tree, mountain, bolt. Nothing blocks them. */
export const VOID_PADS: readonly Pt[] = [{ x: 122, y: 352 }, { x: 404, y: 352 }, { x: 122, y: 552 }, { x: 402, y: 476 }];

/** The auction block, south-east of the market. The point is the middle of its front edge; the crowd stands below it. */
export const BLOCK = { x: 1490, y: 1210, w: 290, d: 84 };
/** Where the regulars stand to bid, nearest the middle first. A seller stands at the block's left end. */
export const CROWD_AT: readonly Pt[] = [[-46, 58], [58, 62], [-128, 66], [140, 60], [8, 104], [-88, 112], [98, 110]].map(([dx, dy]) => ({ x: BLOCK.x + dx, y: BLOCK.y + dy }));
export const SELLER_AT: Pt = { x: BLOCK.x - BLOCK.w / 2 - 30, y: BLOCK.y + 12 };
export const byBlock = (x: number, y: number): boolean => Math.abs(x - BLOCK.x) < BLOCK.w / 2 + 50 && y > BLOCK.y - 20 && y < BLOCK.y + 66;
/** Places worth standing about in. */
export const HAUNTS: readonly Pt[] = [
  { x: 950, y: 720 }, { x: 1160, y: 700 }, { x: 1050, y: 560 }, { x: 830, y: 640 }, { x: 1290, y: 650 }, { x: 790, y: 470 }, { x: 1310, y: 470 }, { x: 620, y: 850 }, { x: 1100, y: 850 }, { x: 420, y: 660 },
  { x: 330, y: 500 }, { x: 1640, y: 660 }, { x: 1040, y: 60 }, { x: 860, y: 40 }, { x: 1250, y: 20 }, { x: 1050, y: 1060 }, { x: 720, y: 1040 }, { x: 1240, y: 1170 }, { x: 1560, y: 1290 }, { x: 1860, y: 1210 }, { x: 1800, y: 1012 }, { x: 1916, y: 1016 },
];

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
  { x: 1950, y: 1240 }, { x: 1950, y: 1342 },
];
export const BENCHES: readonly Pt[] = [{ x: 880, y: 560 }, { x: 1220, y: 560 }, { x: 880, y: 745 }, { x: 1220, y: 745 }];
export const POND = { x: 520, y: 1130, rx: 190, ry: 88 };

/** Trees and rocks round the edges: [x, y, size]. */
export const TREES: readonly [number, number, number][] = [
  [120, 250, 1.2], [250, 180, 1], [380, 260, 1.1], [540, 190, 1.2], [700, 150, 1], [860, 190, 1.15], [1235, 185, 1], [1400, 150, 1.15],
  [1560, 210, 1.2], [1700, 330, 1], [1690, 160, 1.1], [34, 318, 1.1], [90, 850, 1.2], [200, 980, 1], [130, 1140, 1.2], [280, 1200, 1.1], [330, 930, 1],
  [760, 1200, 1.1], [820, 1070, 1], [1262, 1075, 1.05], [1735, 1330, 1.2], [1700, 1090, 1], [1640, 985, 1.1], [1752, 1155, 1.15], [1930, 1120, 1],
  [2070, 1098, 1.2], [2200, 1106, 1.05], [2500, 1100, 1.1], [2600, 1060, 1.2], [2640, 880, 1], [2660, 420, 1.15], [2590, 230, 1.2], [2400, 160, 1], [2160, 140, 1.1], [1900, 170, 1.2],
  [420, 1360, 1.2], [600, 1450, 1.1], [760, 1400, 1.15], [1340, 1410, 1.2], [1500, 1450, 1], [1680, 1440, 1.2], [1880, 1390, 1.1], [2060, 1520, 1.2], [2330, 1530, 1.05], [2640, 1420, 1.2], [230, 1440, 1.1],
  [590, 40, 1.1], [560, -90, 1.2], [600, -230, 1.05], [700, -330, 1.2], [860, -345, 1.1], [1040, -350, 1.25], [1230, -345, 1.1], [1400, -330, 1.2], [1510, -220, 1.1], [1540, -70, 1.2], [1500, 60, 1],
  [410, 60, 1.2], [380, -130, 1.1], [430, -300, 1.2], [1690, 20, 1.15], [1720, -160, 1.1], [1660, -310, 1.2], [200, -40, 1.1], [180, -260, 1.2], [1900, -80, 1.2], [1950, -280, 1.1], [2150, -30, 1.1], [2240, -230, 1.2], [2480, -60, 1.2], [2560, -270, 1.1],
];

const inEllipse = (x: number, y: number, e: { x: number; y: number; rx: number; ry: number }, grow = 0): boolean => {
  const dx = (x - e.x) / (e.rx + grow), dy = (y - e.y) / (e.ry + grow);
  return dx * dx + dy * dy < 1;
};

/** On the bank of the fishing pool. */
export const byPool = (x: number, y: number): boolean => inEllipse(x, y, POOL, 56);

/** On the football pitch's grass, where a match is waited for. */
export const onField = (x: number, y: number): boolean => Math.abs(x - FIELD.x) < FIELD.w / 2 + 14 && Math.abs(y - FIELD.y) < FIELD.h / 2 + 10;

/** The bed you are standing at, or -1. */
export function bedNear(x: number, y: number): number {
  let best = -1, bd = 1;
  BED_AT.forEach((p, i) => { const d = Math.hypot((x - p.x) / 62, (y - p.y) / 42); if (d < bd) { bd = d; best = i; } });
  return best;
}

function gardenBlocks(x: number, y: number): boolean {
  const { l, t, r, b, gate, half, bench } = GARDEN;
  if (x < l - 10 || x > r + 10 || y < t - 10 || y > b + 10) return false;
  if (y < t + 10 || y > b - 10 || x > r - 10 || (x < l + 10 && Math.abs(y - gate) > half - 8)) return true;
  if ((Math.abs(x - bench.x) < 56 && y > bench.y - 18 && y < bench.y + 8) || (Math.abs(x - GARDENER.x) < 26 && Math.abs(y - GARDENER.y) < 14)) return true;
  return BED_AT.some((p) => Math.abs(x - p.x) < 40 && Math.abs(y - p.y) < 17);
}

/** Can a walker's feet be here? `stalls`: plots with something built on them. */
export function walkable(x: number, y: number, stalls: ReadonlySet<number>): boolean {
  if (x < 70 || x > WORLD.w - 60 || y > WORLD.h - 60) return false;
  if (y < 230 && (Math.abs(x - POOL.x) > GLADE || y < POOL.y - POOL.ry - 80)) return false;
  if (inEllipse(x, y, POOL, 10) || (Math.abs(x - ANGLER.x) < 26 && Math.abs(y - ANGLER.y) < 14)) return false;
  if (gardenBlocks(x, y)) return false;
  if (Math.abs(x - BLOCK.x) < BLOCK.w / 2 + 14 && y > BLOCK.y - BLOCK.d - 12 && y < BLOCK.y + 12) return false;
  if (Math.abs(x - NEXUS.x) < NEXUS.w / 2 + 12 && y > NEXUS.y - NEXUS.d - 10 && y < NEXUS.y + 10) return false;
  if (Math.abs(x - WORKBENCH.x) < 58 && y > WORKBENCH.y - 30 && y < WORKBENCH.y + 8) return false;
  // The pit, but for its steps.
  if (inEllipse(x, y, PIT, 10) && !(Math.abs(x - CAVE.x) < 34 && y < CAVE.y + 10)) return false;
  if (inEllipse(x, y, { x: FOUNTAIN.x, y: FOUNTAIN.y, rx: FOUNTAIN.r + 14, ry: FOUNTAIN.r * 0.62 + 10 })) return false;
  if (inEllipse(x, y, POND, 8)) return false;
  if (inEllipse(x, y, { x: SHRINE.x, y: SHRINE.y - 30, rx: 112, ry: 34 })) return false;
  // The stand, and the two nets.
  if (Math.abs(x - FIELD.x) < FIELD.stand.w / 2 + 24 && y > FIELD.stand.y - 74 && y < FIELD.stand.y + 6) return false;
  if (Math.abs(y - FIELD.y) < 66 && Math.abs(Math.abs(x - FIELD.x) - FIELD.w / 2 - 18) < 22) return false;
  for (const i of stalls) { const p = PLOT_AT[i]; if (Math.abs(x - p.x) < STALL_W / 2 + 6 && y > p.y - 22 && y < p.y + 8) return false; }
  for (const t of TREES) if (Math.abs(x - t[0]) < 15 && Math.abs(y - t[1]) < 9) return false;
  for (const l of LAMPS) if (Math.abs(x - l.x) < 8 && Math.abs(y - l.y) < 6) return false;
  return true;
}

/** The nearest place to `p` that can be stood on. */
export function nearestWalkable(p: Pt, stalls: ReadonlySet<number>): Pt {
  for (let r = 0; r < 300; r += 12) for (let a = 0; a < 12; a++) {
    const x = p.x + Math.cos(a * 0.524) * r, y = p.y + Math.sin(a * 0.524) * r;
    if (walkable(x, y, stalls)) return { x, y };
  }
  return SPAWN;
}

// ── Finding the way ────────────────────────────────────────────────────

const CELL = 24, COLS = Math.ceil(WORLD.w / CELL), ROWS = Math.ceil((WORLD.h + NORTH) / CELL);
let grid: { sig: string; open: Uint8Array } | null = null;
const cellOf = (p: Pt): number => Math.min(ROWS - 1, Math.max(0, Math.floor((p.y + NORTH) / CELL))) * COLS + Math.min(COLS - 1, Math.max(0, Math.floor(p.x / CELL)));
const centre = (i: number): Pt => ({ x: (i % COLS + 0.5) * CELL, y: (Math.floor(i / COLS) + 0.5) * CELL - NORTH });

/** Nothing in the way between two points. */
function clear(a: Pt, b: Pt, stalls: ReadonlySet<number>): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4);
  for (let i = 1; i < n; i++) if (!walkable(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, stalls)) return false;
  return true;
}

/** Corners to walk by from `a` to `b`, ending at `b`. Empty when there is no way. */
export function route(a: Pt, b: Pt, stalls: ReadonlySet<number>): Pt[] {
  if (clear(a, b, stalls)) return [b];
  const sig = [...stalls].sort().join();
  if (grid?.sig !== sig) { const open = new Uint8Array(COLS * ROWS); for (let i = 0; i < open.length; i++) { const c = centre(i); open[i] = +[0, -8, 8].every((dy) => walkable(c.x, c.y + dy, stalls)); } grid = { sig, open }; }
  const from = cellOf(a), to = cellOf(b), { open } = grid, back = new Int32Array(open.length).fill(-1), q = [from];
  back[from] = from;
  // Straight steps first, so ties fall to them.
  for (let h = 0; h < q.length && back[to] < 0; h++) {
    const i = q[h], x = i % COLS, y = Math.floor(i / COLS), ok = (dx: number, dy: number): boolean => x + dx >= 0 && x + dx < COLS && y + dy >= 0 && y + dy < ROWS && (open[i + dx + dy * COLS] > 0 || i + dx + dy * COLS === to);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const j = i + dx + dy * COLS;
      if (!ok(dx, dy) || back[j] >= 0 || (dx && dy && !(ok(dx, 0) && ok(0, dy)))) continue;
      back[j] = i; q.push(j);
    }
  }
  if (back[to] < 0) return [];
  const path = [b];
  for (let i = back[to]; i !== from; i = back[i]) path.unshift(centre(i));
  // Cut the corners the grid put in.
  const out: Pt[] = [];
  let at = a;
  for (let i = 0; i < path.length;) { let j = path.length - 1; while (j > i && !clear(at, path[j], stalls)) j--; out.push(path[j]); at = path[j]; i = j + 1; }
  return out;
}
