import { FLOOR, TAU, type BroodSpec, type FloorSpec, type Pal, type ShotSpec, type Strain, type Venom } from './VenomTypes';

/** What Venom is before he eats anything, what the five starting elements make of him, and what each pair of them does. */

export const pal = (dark: number, hide: number, lit: number, glow: number, hot: number): Pal => ({ dark, hide, lit, glow, hot });
export const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
/** `n` turns, evenly round, from a random start. */
export const round = (n: number, fn: (a: number, i: number) => void, from = Math.random() * TAU): void => { for (let i = 0; i < n; i++) fn(from + (i / n) * TAU, i); };
export const shot = (look: ShotSpec['look'], v: number, r: number, dmg: number, n: number, every: number, spread: number, more: Partial<Strain['shot']> = {}): Strain['shot'] => ({ look, v, r, dmg, n, every, spread, ...more });
export const floor = (look: FloorSpec['look'], r: number, ms: number, dps: number, more: Partial<FloorSpec> = {}): FloorSpec => ({ look, r, ms, dps, ...more });
export const brood = (look: string, beh: BroodSpec['beh'], hp: number, v: number, dmg: number, r: number, n: number): BroodSpec => ({ look, beh, hp, v, dmg, r, n });
/** Somewhere near the player, but never right on top of them. */
export const around = (v: Venom, lo: number, hi: number): { x: number; y: number } => { const a = rnd(0, TAU), d = rnd(lo, hi); return v.floorAt(v.player.x + Math.cos(a) * d, v.player.y + Math.sin(a) * d); };
export const midX = (FLOOR.l + FLOOR.r) / 2, midY = (FLOOR.t + FLOOR.b) / 2;

export const PLAIN: Strain = {
  id: 'plain', title: 'VENOM', perk: '', pal: pal(0x0c1f0c, 0x2f6b22, 0x66cc44, 0x9cff4a, 0xe6ffb0),
  speed: 1, dmg: 1, rate: 1, taken: 1,
  shot: shot('glob', 270, 9, 14, 16, 95, 0.55),
  floor: floor('acid', 40, 7000, 9),
  beam: { look: 'acid', w: 58 },
  bubble: { look: 'acid', r: 21 },
  brood: brood('spider', 'chase', 26, 128, 13, 12, 2),
};

const FIRE: Strain = {
  id: 'fire', title: 'VENOM, ABLAZE', perk: 'Hits 25% harder', pal: pal(0x2a0a04, 0x8a2410, 0xff6a1a, 0xffb02a, 0xfff0b0),
  speed: 1.05, dmg: 1.25, rate: 1, taken: 1,
  // Lobbed fire: it comes down and the floor burns where it does.
  shot: shot('flame', 300, 10, 14, 12, 120, 0.6, { land: 1500 }),
  floor: floor('fire', 40, 5200, 12),
  beam: { look: 'fire', w: 60, trail: true },
  bubble: { look: 'blister', r: 22, burst: (v, b) => { round(6, (a) => v.shot(b.x, b.y, a, { v: 190, r: 7, dmg: 10, land: undefined, life: 900 })); v.pool(b.x, b.y, { r: 46 }); } },
  brood: brood('ember', 'bomb', 20, 172, 20, 12, 3),
  dash: { trail: true },
  ult: { name: 'METEOR SHOWER', ms: 4600, run: (v) => {
    for (let i = 0; i < 13; i++) v.after(i * 300, () => { const p = i % 3 === 0 ? v.floorAt(v.player.x, v.player.y) : around(v, 70, 330); v.blast(p.x, p.y, 66, 1150, 26, { look: 'rock', then: () => v.pool(p.x, p.y, { r: 40, ms: 3200 }) }); });
  } },
};

const WATER: Strain = {
  id: 'water', title: 'VENOM, FLOODED', perk: 'Moves 30% faster', pal: pal(0x041830, 0x114a86, 0x2a9aff, 0x7ad8ff, 0xe8fbff),
  speed: 1.3, dmg: 1, rate: 1, taken: 1,
  shot: shot('drop', 250, 10, 12, 18, 90, 0.5, { wave: [46, 1.1] }),
  floor: floor('water', 54, 8000, 5, { slow: 0.62 }),
  beam: { look: 'water', w: 64, push: 210 },
  // Real bubbles: they drift, and what is left of one shoves you off.
  bubble: { look: 'water', r: 25, tick: (v, b, dt) => { b.x += Math.cos(v.now / 1300 + b.seed) * 26 * dt; b.y += Math.sin(v.now / 1000 + b.seed * 2) * 22 * dt; }, burst: (v, b) => { if (Math.hypot(v.player.x - b.x, v.player.y - b.y) < 130) v.pull(b.x, b.y, -330, 340); v.pool(b.x, b.y); } },
  brood: brood('jelly', 'shoot', 24, 84, 10, 13, 2),
  ult: { name: 'SPRING TIDE', ms: 5200, run: (v) => {
    // Three walls of water, each with one way through, never far from the last.
    const down = Math.random() < 0.5; let gap = down ? v.player.x : v.player.y;
    for (let i = 0; i < 3; i++) { gap += rnd(110, 190) * (Math.random() < 0.5 ? -1 : 1); const lo = down ? 150 : 140, hi = down ? 810 : 460; if (gap < lo || gap > hi) gap = Math.max(lo, Math.min(hi, gap < lo ? lo + 80 : hi - 80)); v.tide({ axis: down ? 'y' : 'x', dir: i % 2 ? -1 : 1, gap, half: 74, thick: 44, v: 215, dmg: 30, look: 'water', warn: 1000 + i * 1500 }); }
  } },
};

const LIFE: Strain = {
  id: 'life', title: 'VENOM, OVERGROWN', perk: 'Slowly heals himself', pal: pal(0x10240a, 0x2f7a1e, 0x5ad83a, 0xffa0d8, 0xf4ffd0),
  speed: 0.95, dmg: 1, rate: 1, taken: 1, regen: 2.2,
  // Thorns that stick in the floor and grow.
  shot: shot('thorn', 330, 8, 12, 12, 130, 0.45, { land: 1250 }),
  floor: floor('thorns', 30, 9000, 9, { fx: 'root' }),
  beam: { look: 'vine', w: 54, trail: true },
  bubble: { look: 'pod', r: 23, tick: (v, b) => { if (v.now - b.lands > 9000 && !b.mem) { b.mem = 1; v.heal(18); v.spark(b.x, b.y, 40, 0xffa0d8); } }, burst: (v, b) => round(5, (a) => v.pool(b.x + Math.cos(a) * 52, b.y + Math.sin(a) * 52, { r: 24, ms: 5000 })) },
  brood: brood('bud', 'leech', 28, 122, 10, 12, 2),
  ult: { name: 'BRIAR HEART', ms: 4800, run: (v) => {
    // Roots come up in rings round wherever you are standing, one after another: walk out through them.
    for (let k = 0; k < 4; k++) v.after(k * 1050, () => { const p = v.floorAt(v.player.x, v.player.y), open = rnd(0, TAU); v.blast(p.x, p.y, 44, 900, 24, { look: 'spike' }); round(9, (a, i) => { if (i < 2) return; const q = v.floorAt(p.x + Math.cos(a) * 118, p.y + Math.sin(a) * 118); v.blast(q.x, q.y, 34, 1000, 22, { look: 'spike', then: () => v.pool(q.x, q.y, { r: 22, ms: 2600 }) }); }, open); });
  } },
};

const AIR: Strain = {
  id: 'air', title: 'VENOM, WINDBORNE', perk: 'Attacks 30% more often', pal: pal(0x1c2c3c, 0x5a86a8, 0xaadcff, 0xe4f8ff, 0xffffff),
  speed: 1.15, dmg: 0.95, rate: 1.3, taken: 1,
  shot: shot('gust', 350, 12, 12, 14, 100, 0.8, { curve: 0.75 }),
  floor: floor('wind', 46, 6000, 5, { fx: 'drift' }),
  beam: { look: 'wind', w: 50, push: 300, quick: true },
  bubble: { look: 'puff', r: 23, tick: (v, b, dt) => { const a = v.aim(b.x, b.y); b.x += Math.cos(a) * 30 * dt; b.y += Math.sin(a) * 30 * dt; }, burst: (v, b) => { round(8, (a) => v.shot(b.x, b.y, a, { v: 230, r: 9, dmg: 9, life: 1000 })); } },
  brood: brood('moth', 'dart', 18, 150, 12, 11, 3),
  dash: { twice: true },
  ult: { name: 'TWIN CYCLONES', ms: 5600, run: (v) => {
    // Two columns of wind walk the floor and draw you in.
    for (let k = 0; k < 6; k++) v.after(k * 850, () => { const side = k % 2 === 0, y = rnd(130, 470), x = side ? FLOOR.l : FLOOR.r; v.lane(x, y, Math.atan2(v.player.y - y, v.player.x - x), { len: 940, w: 82, ms: 1900, warn: 750, dmg: 24, look: 'tornado' }); });
    v.pull(midX, midY, 55, 5200);
  } },
};

const EARTH: Strain = {
  id: 'earth', title: 'VENOM, STONECLAD', perk: 'Takes 25% less damage', pal: pal(0x1e1610, 0x5c4630, 0x9c7c50, 0xe0b060, 0xffeac0),
  speed: 0.85, dmg: 1.15, rate: 0.95, taken: 0.75,
  shot: shot('rock', 230, 15, 20, 8, 200, 0.5, { split: [1050, 5] }),
  floor: floor('rubble', 42, 8000, 6, { slow: 0.55 }),
  beam: { look: 'stone', w: 70 },
  bubble: { look: 'geode', r: 24, burst: (v, b) => round(9, (a) => v.shot(b.x, b.y, a, { v: 260, r: 7, dmg: 10, split: undefined, life: 700 })) },
  brood: brood('beetle', 'chase', 62, 74, 20, 16, 1),
  dash: { wall: (v, x, y) => v.ring(x, y, { v: 250, max: 330, band: 26, dmg: 18, gap: v.aim(x, y) + (Math.random() < 0.5 ? 0.9 : -0.9), half: 0.55 }) },
  ult: { name: 'GOLEM FISTS', ms: 6200, run: (v) => {
    // Two stone arms grow out of him and come down where you stand, left, right, then both.
    const smack = (at: number, side: number, r: number, off = 0): void => v.after(at, () => { const p = v.floorAt(v.player.x + off, v.player.y); v.blast(p.x, p.y, r, 1250, 40, { look: 'arm', side, then: () => { v.shake(260, 0.012); round(6, (a) => v.shot(p.x, p.y, a, { v: 210, r: 8, dmg: 9, split: undefined, life: 620 })); } }); });
    smack(0, -1, 92); smack(1350, 1, 92); smack(2700, -1, 92); smack(4200, -1, 100, -90); smack(4200, 1, 100, 90);
  } },
};

// ── Two of them at once ────────────────────────────────────────────────

const OIL: Strain = {
  id: 'oil', title: 'VENOM, CRUDE', perk: 'Slicks burn once lit', pal: pal(0x050403, 0x1c1610, 0x4a3a20, 0xff8a1a, 0xffe08a),
  speed: 1.1, dmg: 1.15, rate: 1.1, taken: 1,
  shot: shot('tar', 260, 12, 11, 13, 110, 0.7, { land: 1100 }),
  floor: floor('oil', 52, 14000, 0, { slow: 0.5, fx: 'fuse' }),
  beam: { look: 'fire', w: 60 },
  bubble: { look: 'drum', r: 23, burst: (v, b) => { round(3, (a) => v.pool(b.x + Math.cos(a) * 44, b.y + Math.sin(a) * 44)); ignite(v, b.x, b.y, 90); } },
  brood: brood('derrick', 'bomb', 30, 118, 22, 13, 2),
  dash: { trail: true },
  ult: { name: 'GUSHER', ms: 6000, run: (v) => {
    for (let i = 0; i < 12; i++) v.after(i * 130, () => { const p = around(v, 20, 300); v.pool(p.x, p.y, { r: 56 }); });
    // Then a match. It runs from slick to slick, so the way out is where the floor is bare.
    v.after(2700, () => { v.sound('flame-burst'); round(3, (a) => v.shot(v.hx, v.hy, v.ha + (a % 0.7) - 0.35, { look: 'flame', v: 340, land: undefined, life: 1600, dmg: 14 })); });
    v.after(3600, () => { for (const p of v.pools) if (p.spec.fx === 'fuse') p.litAt ??= v.now + Math.hypot(p.x - v.hx, p.y - v.hy) * 1.6; });
  } },
};
/** Put a light to every slick within reach. */
export function ignite(v: Venom, x: number, y: number, reach: number): void { for (const p of v.pools) if (p.spec.fx === 'fuse' && p.litAt === undefined && Math.hypot(p.x - x, p.y - y) < p.r + reach) p.litAt = v.now + 260; }

const SHADOW: Strain = {
  id: 'shadow', title: 'VENOM, UNSEEN', perk: 'Puts the lights out', pal: pal(0x05030a, 0x1c1230, 0x4a2a78, 0xb060ff, 0xffd0ff),
  speed: 1.2, dmg: 1.1, rate: 1.1, taken: 1,
  shot: shot('shade', 240, 11, 13, 14, 120, 1.1, { home: 0.75, life: 3200 }),
  floor: floor('shade', 46, 8000, 9, { slow: 0.75 }),
  beam: { look: 'shade', w: 60 },
  bubble: { look: 'eyeball', r: 22, burst: (v) => v.dark(0.6, 2600) },
  brood: brood('shade', 'blink', 24, 118, 14, 12, 3),
  tick: (v) => v.dark(0.42, 200),
  ult: { name: 'FOUR OF HIM', ms: 5600, run: (v) => {
    v.dark(0.82, 5400);
    // Copies of him rush out of the dark. Their eyes open first.
    for (let i = 0; i < 6; i++) v.after(400 + i * 780, () => { const a = rnd(0, TAU), x = v.player.x + Math.cos(a) * 560, y = v.player.y + Math.sin(a) * 560; v.lane(x, y, a + Math.PI, { len: 1160, w: 78, ms: 620, warn: 820, dmg: 26, look: 'slug' }); });
  } },
};

const ICE: Strain = {
  id: 'ice', title: 'VENOM, FROSTBITTEN', perk: 'Freezes the floor', pal: pal(0x0e2a40, 0x3a7aa8, 0x8ad4ff, 0xd8f6ff, 0xffffff),
  speed: 1.1, dmg: 1.1, rate: 1, taken: 0.95,
  // Icicles that stand in the floor a moment, then burst.
  shot: shot('icicle', 380, 9, 13, 12, 130, 0.7, { split: [720, 4] }),
  floor: floor('ice', 58, 10000, 0, { fx: 'slip' }),
  beam: { look: 'ice', w: 58, trail: true },
  bubble: { look: 'snowglobe', r: 23, burst: (v, b) => { v.pool(b.x, b.y, { r: 74 }); if (Math.hypot(v.player.x - b.x, v.player.y - b.y) < 100) v.slow(0.45, 1300); } },
  brood: brood('mite', 'cling', 22, 138, 6, 11, 3),
  ult: { name: 'WHITEOUT', ms: 5200, run: (v) => {
    for (let i = 0; i < 3; i++) v.after(i * 1250, () => { const gap = v.aim() + rnd(-0.7, 0.7); v.ring(v.hx, v.hy, { v: 270, max: 980, band: 30, dmg: 24, gap, half: 0.42, look: 'ice' }); });
    for (let i = 0; i < 14; i++) v.after(300 + i * 300, () => { const p = around(v, 0, 260); v.blast(p.x, p.y, 40, 900, 18, { look: 'spike' }); });
  } },
};

const CRYSTAL: Strain = {
  id: 'crystal', title: 'VENOM, FACETED', perk: 'His bubbles bend his laser', pal: pal(0x141a3a, 0x4a5ab8, 0x8ab0ff, 0xf0a8ff, 0xffffff),
  speed: 0.95, dmg: 1.1, rate: 1.05, taken: 0.85,
  shot: shot('gem', 290, 9, 12, 12, 130, 0.9, { bounce: 2, life: 4600 }),
  floor: floor('crystal', 34, 9000, 11, { slow: 0.7 }),
  beam: { look: 'prism', w: 48, refract: true },
  bubble: { look: 'prism', r: 22, burst: (v, b) => round(6, (a) => v.shot(b.x, b.y, a, { v: 300, r: 7, dmg: 10, bounce: 1, life: 1600 })) },
  brood: brood('crab', 'shoot', 40, 66, 12, 14, 2),
  ult: { name: 'KALEIDOSCOPE', ms: 6000, run: (v) => {
    // Six thin beams turn slowly round the middle of the room: walk with them.
    const way = Math.random() < 0.5 ? -1 : 1, from = Math.atan2(v.player.y - midY, v.player.x - midX) + 0.5;
    round(6, (a) => v.beam({ x: midX, y: midY, a, mouth: false, w: 20, len: 620, warn: 1300, ms: 3900, spin: 0.3 * way, dmg: 14, look: 'prism' }), from);
  } },
};

const GROWTH: Strain = {
  id: 'growth', title: 'VENOM, INFECTED', perk: 'Everything he leaves spreads', pal: pal(0x1c2408, 0x5a6a18, 0xa8c030, 0xe07ac0, 0xf8ffb0),
  speed: 0.95, dmg: 1, rate: 1.05, taken: 1, regen: 1.6,
  shot: shot('spore', 170, 11, 11, 18, 90, 1.5, { wave: [30, 0.7], life: 4600 }),
  floor: floor('mould', 30, 12000, 9, { fx: 'grow' }),
  beam: { look: 'spore', w: 58, trail: true },
  // Swells while it is left alone, and the bigger it is the worse it goes off.
  bubble: { look: 'cyst', r: 19, tick: (_v, b, dt) => { b.size = Math.min(1.9, b.size + dt * 0.075); }, burst: (v, b) => { round(Math.round(4 * b.size), (a) => v.pool(b.x + Math.cos(a) * 46 * b.size, b.y + Math.sin(a) * 46 * b.size, { ms: 6500 })); } },
  brood: brood('germ', 'split', 28, 108, 11, 14, 2),
  ult: { name: 'PANDEMIC', ms: 5200, run: (v) => {
    round(4, (a) => { const p = v.floorAt(midX + Math.cos(a) * 250, midY + Math.sin(a) * 160); v.bubble(p.x, p.y); });
    for (let k = 0; k < 4; k++) v.after(700 + k * 900, () => round(16, (a) => v.shot(v.hx, v.hy, a, { v: 150, curve: k % 2 ? 0.22 : -0.22, wave: undefined }), k * 0.2));
  } },
};

const HUNT: Strain = {
  id: 'hunt', title: 'VENOM, FERAL', perk: 'Charges twice, and faster', pal: pal(0x240c06, 0x6a2a14, 0xc85a24, 0xffc03a, 0xfff0d0),
  speed: 1.35, dmg: 1.2, rate: 1.1, taken: 1,
  shot: shot('fang', 440, 8, 13, 9, 210, 0.14),
  floor: floor('blood', 36, 7000, 8, { slow: 0.7 }),
  beam: { look: 'howl', w: 62 },
  bubble: { look: 'trap', r: 22, burst: (v, b) => { if (Math.hypot(v.player.x - b.x, v.player.y - b.y) < 80) v.slow(0.15, 900); } },
  brood: brood('hound', 'dart', 26, 158, 14, 13, 3),
  dash: { twice: true },
  ult: { name: 'THE PACK', ms: 5000, run: (v) => {
    v.sound('roar');
    // Three abreast, again and again, each time from the next side round.
    for (let k = 0; k < 4; k++) v.after(300 + k * 1080, () => { const a = (k % 4) * (Math.PI / 2) + rnd(-0.25, 0.25), nx = -Math.sin(a), ny = Math.cos(a); for (const o of [-1, 0, 1]) v.lane(v.player.x - Math.cos(a) * 560 + nx * o * 112, v.player.y - Math.sin(a) * 560 + ny * o * 112, a, { len: 1160, w: 52, ms: 640, warn: 850, dmg: 22, look: 'hound' }); });
  } },
};

const TIME: Strain = {
  id: 'sand', title: 'VENOM, OUT OF TIME', perk: 'His laser fires twice', pal: pal(0x2a2008, 0x8a6a1e, 0xe8c44a, 0xfff0a0, 0xffffff),
  speed: 1, dmg: 1, rate: 1.2, taken: 1,
  // They stop in the air, look at you again, and come on.
  shot: shot('grain', 330, 9, 13, 14, 100, 1.3, { stall: [480, 850], life: 4200 }),
  floor: floor('sand', 52, 8000, 5, { slow: 0.5 }),
  beam: { look: 'time', w: 56, echo: 1250 },
  bubble: { look: 'hourglass', r: 23, burst: (v, b) => v.after(1100, () => v.blast(b.x, b.y, 78, 500, 20)) },
  brood: brood('cricket', 'rise', 26, 122, 13, 12, 2),
  ult: { name: 'FULL STOP', ms: 5600, run: (v) => {
    // The room fills with shots that are not moving yet.
    for (let k = 0; k < 4; k++) v.after(k * 420, () => round(9, (a) => { const x = midX + Math.cos(a) * (150 + k * 75), y = midY + Math.sin(a) * (90 + k * 48); if (Math.hypot(x - v.player.x, y - v.player.y) > 85) v.shot(x, y, a, { stall: [0, 3300 - k * 420 + 260 * (k % 4)], v: 250, wave: undefined, life: 6500 }); }, k * 0.35));
    v.after(300, () => v.slow(0.7, 2600));
  } },
};

const GRAVITY: Strain = {
  id: 'gravity', title: 'VENOM, COLLAPSED', perk: 'Everything leans toward him', pal: pal(0x0c0618, 0x34205a, 0x7a4ac8, 0xc89aff, 0xffffff),
  speed: 0.95, dmg: 1.15, rate: 1, taken: 0.9,
  shot: shot('moon', 215, 13, 15, 12, 160, 1.0, { curve: 0.5, accel: 90, life: 4200 }),
  floor: floor('well', 40, 8000, 8, { fx: 'pull' }),
  beam: { look: 'void', w: 62, push: -190 },
  bubble: { look: 'planet', r: 23, tick: (v, b, dt) => { const d = Math.hypot(v.player.x - b.x, v.player.y - b.y); if (d < 190 && d > 26) { v.player.x += ((b.x - v.player.x) / d) * 34 * dt; v.player.y += ((b.y - v.player.y) / d) * 34 * dt; } }, burst: (v, b) => v.pull(b.x, b.y, 230, 500) },
  brood: brood('moonlet', 'dart', 30, 128, 13, 12, 2),
  ult: { name: 'EVENT HORIZON', ms: 6000, run: (v) => {
    v.pull(midX, midY, 105, 5000);
    v.blast(midX, midY, 96, 4900, 46);
    for (let k = 0; k < 10; k++) v.after(500 + k * 430, () => { const a = k * 1.1; v.shot(midX + Math.cos(a) * 470, midY + Math.sin(a) * 290, a + Math.PI + 0.5, { v: 120, curve: -0.12, accel: 60, r: 16 }); });
  } },
};

const SOUL: Strain = {
  id: 'soul', title: 'VENOM, HAUNTED', perk: 'What you kill gets up again', pal: pal(0x141428, 0x3e4a78, 0x9ab0f0, 0xc8fff4, 0xffffff),
  speed: 1.1, dmg: 1, rate: 1.1, taken: 1,
  shot: shot('wisp', 190, 11, 13, 11, 170, 1.8, { home: 0.95, life: 4200 }),
  floor: floor('soul', 42, 8000, 9),
  beam: { look: 'soul', w: 58 },
  bubble: { look: 'lantern', r: 22, tick: (v, b, dt) => { b.y -= Math.cos(v.now / 700 + b.seed) * 12 * dt; }, burst: (v, b) => { v.after(260, () => round(3, (a) => v.shot(b.x, b.y, a, { v: 150 }))); } },
  brood: brood('ghost', 'rise', 24, 112, 12, 13, 3),
  ult: { name: 'THE PROCESSION', ms: 6200, run: (v) => {
    // Rows of the dead cross the floor. There is one empty place in each.
    let gap = v.player.y;
    for (let i = 0; i < 4; i++) { gap = Math.max(130, Math.min(470, gap + rnd(75, 125) * (Math.random() < 0.5 ? -1 : 1))); v.tide({ axis: 'x', dir: i % 2 ? -1 : 1, gap, half: 58, thick: 34, v: 225, dmg: 24, look: 'ghost', warn: 900 + i * 1150 }); }
  } },
};

const CREATION: Strain = {
  id: 'creation', title: 'VENOM, FORGED', perk: 'His brood are machines', pal: pal(0x20140c, 0x6a4428, 0xd08038, 0xffc060, 0xfff6d8),
  speed: 0.95, dmg: 1.15, rate: 1.1, taken: 0.85,
  shot: shot('cog', 280, 12, 15, 10, 160, 0.8, { bounce: 1, curve: 0.35, life: 3800 }),
  floor: floor('slag', 40, 7000, 12),
  beam: { look: 'forge', w: 62, trail: true },
  bubble: { look: 'boiler', r: 23, burst: (v, b) => round(4, (a) => v.shot(b.x, b.y, a, { v: 240, dmg: 12, life: 1500 })) },
  brood: brood('robot', 'turret', 42, 0, 11, 14, 2),
  ult: { name: 'DROP FORGE', ms: 5400, run: (v) => {
    // Hammers come down in rows, one square of the floor at a time, and always leave the next row clear.
    const across = Math.random() < 0.5;
    for (let k = 0; k < 6; k++) for (let i = 0; i < 6; i++) v.after(k * 620, () => { const along = 110 + i * 148 + (k % 2) * 74, row = 115 + ((k * 2) % 5) * 92; const x = across ? along : 120 + ((k * 2) % 5) * 180, y = across ? row : 70 + i * 86 + (k % 2) * 43; if (x < FLOOR.r && y < FLOOR.b) v.blast(x, y, across ? 54 : 46, 1000, 26, { look: 'hammer' }); });
  } },
};

export const BASE_STRAINS: Strain[] = [FIRE, WATER, LIFE, AIR, EARTH];
export const FUSED_STRAINS: Strain[] = [OIL, SHADOW, ICE, CRYSTAL, GROWTH, HUNT, TIME, GRAVITY, SOUL, CREATION];
