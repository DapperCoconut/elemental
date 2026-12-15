/**
 * Time's evolution (element id `sand`, revamp 2026-12-14). Time walks forward through eleven eras;
 * damage dealt as Time (any mode, banked between battles in `PlayerData.timeEvolution`) unlocks the
 * next one, and Space steps back through any era already reached. Each era changes the Click
 * (Time Strike) and the E (Bad Time); R, F and Q are the same in every era.
 */

/** Time's five ability ids (element `sand`). */
export const TIME_ID = {
  click: 'time-strike',
  e: 'time-bad-time',
  r: 'time-bubble',
  f: 'time-anomaly',
  q: 'time-full-stop',
};

export type TimeEraId =
  | 'tribal' | 'farmer' | 'medieval' | 'viking' | 'roman' | 'dynasty'
  | 'renaissance' | 'cowboy' | 'worldwar' | 'modern' | 'future';

export interface TimeEraDef {
  id: TimeEraId;
  name: string;
  /** Damage (cumulative from the era before) needed to unlock this era. Tribal is free. */
  cost: number;
  /** The tray names for Click and E in this era. */
  click: string;
  e: string;
  /** One line each for the info panel. */
  clickText: string;
  eText: string;
  /** The era's colour — body orb tones, dark to bright, plus an accent. */
  tones: { rim: number; shell: number; body: number; mid: number; light: number; accent: number };
}

export const TIME_ERAS: readonly TimeEraDef[] = [
  {
    id: 'tribal', name: 'Tribal', cost: 0, click: 'Spear Throw', e: 'Slingshot',
    clickText: 'Throw a spear to the cursor: 8 to anyone it passes through, 24 if it lands in them.',
    eText: 'A slingshot load of 9 rocks in a wide shotgun cone, 6 each.',
    tones: { rim: 0x4a2410, shell: 0x7a3c1a, body: 0xa8582a, mid: 0xc8743a, light: 0xf0b070, accent: 0xf2e2c0 },
  },
  {
    id: 'farmer', name: 'Farmer', cost: 300, click: 'Scythe', e: 'Reaping Sweep',
    clickText: 'Throw the scythe to the cursor; it spins in place (5 every 0.25s). Click again to call it back.',
    eText: 'A red sweep round the scythe for 4s: 6 every 0.3s, and you heal half of it.',
    tones: { rim: 0x24380e, shell: 0x3e5e18, body: 0x5c8a26, mid: 0x7fae3e, light: 0xc8e07a, accent: 0xf0d878 },
  },
  {
    id: 'medieval', name: 'Medieval', cost: 500, click: 'Helix Wand', e: 'Bubble Call',
    clickText: 'Two helix bolts (9 each) that hex for 4s — bubbles hit a hexed foe harder. Bolts grow the bubbles they pass. Your bubbles are stronger in this era.',
    eText: 'Move your nearest bubble to the cursor and wrap yourself in a small copy of it.',
    tones: { rim: 0x22124a, shell: 0x3c2478, body: 0x5a38a8, mid: 0x7a4fd0, light: 0xbca0ff, accent: 0xffe08a },
  },
  {
    id: 'viking', name: 'Viking', cost: 750, click: 'War Hammer', e: 'Earth Crack',
    clickText: 'Swing the hammer in a wide arc: 10 and a 0.4s stun, charged up to 28 and 1.4s.',
    eText: 'Slam a crack that follows your cursor: 10 and a 0.8s stun. Cross a foe twice for a 3s stun.',
    tones: { rim: 0x14263a, shell: 0x24425e, body: 0x3a6488, mid: 0x5c8fc0, light: 0xa8d0f0, accent: 0xe8e8f0 },
  },
  {
    id: 'roman', name: 'Roman', cost: 1000, click: 'Legion Spear', e: 'Trojan Horse',
    clickText: 'Thrust the spear: 8, or 20 at the tip. You carry a scutum (blocks 3 shots in front) and a galea (soaks 3 shots).',
    eText: 'Roll forward inside a 50 HP wooden horse. Recast to burst out: 22 around you and a fast spear for 4s.',
    tones: { rim: 0x3e0a0a, shell: 0x6a1414, body: 0x962020, mid: 0xc0302a, light: 0xf07a6a, accent: 0xf0c850 },
  },
  {
    id: 'dynasty', name: 'Dynasty', cost: 1300, click: 'Shuriken Fan', e: 'Smoke Bomb',
    clickText: 'Three shuriken in a row: 6, then 9, then 13 — each one only grows if the one before it hit.',
    eText: 'Vanish in smoke for 3s, then return with 3 shuriken orbiting you (faster in a yellow bubble).',
    tones: { rim: 0x0a2a1e, shell: 0x124a34, body: 0x1c7050, mid: 0x2fa37a, light: 0x8ae0b8, accent: 0xe84040 },
  },
  {
    id: 'renaissance', name: 'Renaissance', cost: 1600, click: 'Volta Pistol', e: 'Da Vinci Tank',
    clickText: 'A lightning bolt (14) that chains to nearby foes — and to your tank.',
    eText: 'A 50 HP Da Vinci tank at the cursor. Shock it and it spins, firing cannonballs every way.',
    tones: { rim: 0x0c2e36, shell: 0x14505e, body: 0x1f7486, mid: 0x2a9db0, light: 0x8ae0ec, accent: 0xf0c060 },
  },
  {
    id: 'cowboy', name: 'Cowboy', cost: 2000, click: 'Lock-On Rifle', e: 'Keg Throw',
    clickText: 'Click a foe to build focus (10 a click); at 50 the rifle fires for 34. Focus fades off target. Click a bubble 5 times to pop it.',
    eText: 'Roll a powder keg forward. It blows on a wall, or after 25 focus: 18 and 50 focus to all it hits.',
    tones: { rim: 0x3e2410, shell: 0x6a4020, body: 0x9a6a34, mid: 0xd09a4a, light: 0xf6d090, accent: 0xb8862b },
  },
  {
    id: 'worldwar', name: 'World War', cost: 2400, click: 'Machine Gun', e: 'Rocket Launcher',
    clickText: 'Spin up (0.9s, faster in a yellow bubble), then a 14-round spray at 3.5 each. Slowed and locked out while it runs.',
    eText: 'A rocket (26) that carries the foe to the wall and stuns them 1.8s there.',
    tones: { rim: 0x1e220e, shell: 0x343c18, body: 0x4c5824, mid: 0x6b7a3a, light: 0xb0c07a, accent: 0xc8a860 },
  },
  {
    id: 'modern', name: 'Modern', cost: 2700, click: 'Combat Drone', e: 'Rocket Pod',
    clickText: 'Your drone fires at foes inside its cone (4 a shot). Click to send it to the cursor. Stand near it for 25% less damage.',
    eText: 'The drone fires 8 rockets toward the cursor, 6 each.',
    tones: { rim: 0x0a2236, shell: 0x123a5a, body: 0x1c5e8e, mid: 0x2f8ad0, light: 0x8ccaff, accent: 0x39ffd0 },
  },
  {
    id: 'future', name: 'Future', cost: 3000, click: 'Laser Rifle', e: 'Arc Grenade',
    clickText: '3 charges (one back every 3s): a laser (16) that marks purple for 5s — damage over time on them stops running out.',
    eText: 'Spend 2 charges on a grenade: 10, then a field that marks red — their damage over time hits 50% harder and never runs out.',
    tones: { rim: 0x2c0a3e, shell: 0x4a1468, body: 0x7020a0, mid: 0xa040e0, light: 0xe0a0ff, accent: 0x40f0ff },
  },
];

export const TIME_ERA_COUNT = TIME_ERAS.length;

/** Total damage needed to have unlocked era `i`. */
export function eraThreshold(i: number): number {
  let sum = 0;
  for (let k = 1; k <= i && k < TIME_ERAS.length; k++) sum += TIME_ERAS[k].cost;
  return sum;
}

/** How many eras `xp` lifetime damage has unlocked (at least one). */
export function erasUnlocked(xp: number): number {
  let n = 1;
  while (n < TIME_ERAS.length && xp >= eraThreshold(n)) n++;
  return n;
}

/** 0–1 progress toward the next era (1 once everything is unlocked). */
export function eraProgress(xp: number): number {
  const n = erasUnlocked(xp);
  if (n >= TIME_ERAS.length) return 1;
  const lo = eraThreshold(n - 1), hi = eraThreshold(n);
  return Math.max(0, Math.min(1, (xp - lo) / (hi - lo)));
}
