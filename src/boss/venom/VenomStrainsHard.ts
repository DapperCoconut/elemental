import type Phaser from 'phaser';
import { FLOOR, TAU, type Strain } from './VenomTypes';
import { around, brood, floor, midX, midY, pal, rnd, round, shot } from './VenomStrains';

/** The hard fight's strains: the five abstract elements, every pair of them, and what he is at the end of each fight. */

const ELECTRICITY: Strain = {
  id: 'electricity', title: 'VENOM, LIVE', perk: 'Current runs between his bubbles', pal: pal(0x14143a, 0x3a3f9a, 0xffe14a, 0x9adfff, 0xffffff),
  speed: 1.3, dmg: 1.1, rate: 1.2, taken: 1,
  shot: shot('bolt', 420, 9, 13, 14, 110, 0.7, { wave: [30, 2.6] }),
  floor: floor('volt', 48, 8000, 13, { fx: 'shock' }),
  beam: { look: 'volt', w: 54, quick: true },
  bubble: { look: 'cell', r: 22, tick: (v, b) => {
    // Every couple of seconds it finds the nearest other one. Do not be standing between them.
    if (v.now < b.mem) return; b.mem = v.now + 2600 + rnd(0, 900);
    const o = v.bubbles.filter((c) => c !== b && !c.dead && v.now > c.lands).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))[0];
    if (o && Math.hypot(o.x - b.x, o.y - b.y) < 420) v.beam({ x: b.x, y: b.y, a: Math.atan2(o.y - b.y, o.x - b.x), mouth: false, len: Math.hypot(o.x - b.x, o.y - b.y), w: 16, warn: 750, ms: 260, dmg: 15, look: 'volt' });
  }, burst: (v, b) => round(5, (a) => v.shot(b.x, b.y, a, { v: 330, life: 700, dmg: 10 })) },
  brood: brood('spark', 'dart', 26, 185, 14, 11, 2),
  ult: { name: 'THUNDERHEAD', ms: 5200, run: (v) => {
    for (let k = 0; k < 5; k++) v.after(k * 850, () => { const p = v.floorAt(v.player.x, v.player.y); v.blast(p.x, p.y, 58, 800, 28, { look: 'bolt' }); round(5, (a) => { const q = v.floorAt(p.x + Math.cos(a) * 165, p.y + Math.sin(a) * 165); v.blast(q.x, q.y, 46, 950, 22, { look: 'bolt', then: () => v.pool(q.x, q.y, { ms: 2400, r: 34 }) }); }); });
  } },
};

const VENOM: Strain = {
  id: 'slime', title: 'VENOM, CONCENTRATED', perk: 'His acid stays twice as long', pal: pal(0x0a1c06, 0x2e7a12, 0x88ff33, 0xe8ff3a, 0xffffff),
  speed: 1.05, dmg: 1.2, rate: 1.1, taken: 0.95, regen: 1.5,
  shot: shot('vial', 280, 11, 14, 12, 130, 0.7, { land: 1200 }),
  floor: floor('toxin', 50, 14000, 12, { slow: 0.85 }),
  beam: { look: 'acid', w: 70, trail: true },
  bubble: { look: 'flask', r: 24, burst: (v, b) => round(4, (a) => v.pool(b.x + Math.cos(a) * 54, b.y + Math.sin(a) * 54, { ms: 6000 })) },
  brood: brood('rat', 'chase', 40, 146, 15, 13, 2),
  ult: { name: 'THE FLOOD', ms: 6200, run: (v) => {
    // The whole floor goes under but for three dry stones. They are marked first.
    const dry = [0, 1, 2].map((i) => { const a = Math.atan2(v.player.y - midY, v.player.x - midX) + (i / 3) * TAU + rnd(-0.3, 0.3); return { x: midX + Math.cos(a) * 250, y: midY + Math.sin(a) * 145 }; });
    for (let x = 70; x < FLOOR.r; x += 74) for (let y = 74; y < FLOOR.b; y += 74) if (dry.every((d) => Math.hypot(d.x - x, d.y - y) > 104)) v.blast(x, y, 52, 2400 + (x + y) * 0.3, 0, { look: undefined, then: () => v.pool(x, y, { r: 50, ms: 2300, dps: 9 }) });
  } },
};

const FATE: Strain = {
  id: 'fate', title: 'VENOM, ALL IN', perk: 'Never the same bubble twice', pal: pal(0x0a2420, 0x1f6a58, 0x88eecc, 0xffd24a, 0xffffff),
  speed: 1.1, dmg: 1.1, rate: 1.15, taken: 1,
  shot: shot('card', 320, 11, 14, 15, 100, 1.0, { curve: 0.9 }),
  floor: floor('felt', 46, 9000, 10),
  beam: { look: 'gold', w: 56 },
  // A die. What it does is on its face from the moment it lands.
  bubble: { look: 'die', r: 21, tick: (_v, b) => { if (!b.mem) b.mem = 1 + Math.floor(Math.random() * 6); }, burst: (v, b) => { const n = b.mem || 1; if (n === 6) v.hatch(b.x, b.y, 2); else if (n === 1) v.pull(b.x, b.y, 200, 500); else round(n * 3, (a) => v.shot(b.x, b.y, a, { v: 230, life: 1300, dmg: 10 })); } },
  brood: brood('jester', 'blink', 30, 126, 14, 13, 2),
  ult: { name: 'PICK A CARD', ms: 5600, run: (v) => {
    // Eight cards fall. One has a gold back, and only that one is empty.
    for (let k = 0; k < 2; k++) v.after(k * 2700, () => { const lucky = Math.floor(rnd(0, 8)); for (let i = 0; i < 8; i++) { const x = 150 + (i % 4) * 220, y = 175 + Math.floor(i / 4) * 250; if (i === lucky) v.blast(x, y, 118, 2200, 0, { look: 'card', side: 1 }); else v.blast(x, y, 142, 2200, 38, { look: 'card', side: 0 }); } });
  } },
};

const SOUND: Strain = {
  id: 'sound', title: 'VENOM, DEAFENING', perk: 'His bubbles keep time', pal: pal(0x24060e, 0x7a1c34, 0xe84a6a, 0xffb0c8, 0xffffff),
  speed: 1.1, dmg: 1.1, rate: 1.15, taken: 1,
  shot: shot('note', 265, 10, 13, 16, 150, 1.0, { wave: [40, 1.4] }),
  floor: floor('sound', 48, 8000, 12, { fx: 'shock' }),
  beam: { look: 'sound', w: 64, push: 260 },
  bubble: { look: 'drum2', r: 23, tick: (v, b) => { const beat = Math.floor(v.now / 2200); if (beat === b.mem || v.now < b.lands + 600) return; b.mem = beat; v.ring(b.x, b.y, { v: 170, max: 120, band: 16, dmg: 11, half: 0 }); } },
  brood: brood('speaker', 'shoot', 34, 92, 12, 13, 2),
  ult: { name: 'CRESCENDO', ms: 6000, run: (v) => {
    // Rings in time, the way through stepping round one beat after another.
    let gap = v.aim(); const way = Math.random() < 0.5 ? -1 : 1;
    for (let i = 0; i < 6; i++) v.after(300 + i * 720, () => { v.sound('drum-hit'); v.ring(v.hx, v.hy, { v: 285, max: 1000, band: 26, dmg: 22, gap, half: 0.46, look: 'note' }); gap += 0.34 * way; });
  } },
};

const LIGHT: Strain = {
  id: 'light', title: 'VENOM, RADIANT', perk: 'His laser is wider', pal: pal(0x5a4a1a, 0xc8a84a, 0xfff0a0, 0xffffff, 0xffffff),
  speed: 1.15, dmg: 1.15, rate: 1.1, taken: 1,
  shot: shot('ray', 540, 7, 13, 12, 170, 0.35),
  floor: floor('light', 46, 7000, 13),
  beam: { look: 'light', w: 88 },
  bubble: { look: 'sun', r: 22, burst: (v, b) => round(4, (a) => v.beam({ x: b.x, y: b.y, a, mouth: false, w: 22, len: 260, warn: 420, ms: 220, dmg: 14, look: 'light' }), Math.PI / 4) },
  brood: brood('firefly', 'shoot', 26, 122, 12, 11, 3),
  ult: { name: 'SEVEN PILLARS', ms: 5800, run: (v) => {
    // Light falls in columns, first the odd ones, then the even ones, then odd again.
    for (let k = 0; k < 4; k++) v.after(k * 1300, () => { for (let i = k % 2; i < 9; i += 2) v.beam({ x: 74 + i * 101, y: 20, a: Math.PI / 2, mouth: false, w: 88, len: 560, warn: 1050, ms: 380, dmg: 26, look: 'light' }); });
  } },
};

const MAGNET: Strain = {
  id: 'magnet', title: 'VENOM, POLARISED', perk: 'His bubbles drag you to them', pal: pal(0x240810, 0x8a1c34, 0xe8405a, 0x7ab8ff, 0xffffff),
  speed: 1.05, dmg: 1.15, rate: 1.1, taken: 0.9,
  shot: shot('magnet', 230, 12, 15, 12, 150, 1.6, { home: 1.35, accel: 70, life: 3000 }),
  floor: floor('poles', 44, 8000, 9, { fx: 'pull' }),
  beam: { look: 'magnet', w: 58, push: -260 },
  bubble: { look: 'horseshoe', r: 23, tick: (v, b) => { if (v.now < b.mem) return; b.mem = v.now + 3400 + rnd(0, 1200); if (Math.hypot(v.player.x - b.x, v.player.y - b.y) < 240) v.pull(b.x, b.y, 115, 900); }, burst: (v, b) => v.pull(b.x, b.y, -360, 320) },
  brood: brood('nailbug', 'cling', 34, 146, 8, 12, 2),
  ult: { name: 'SCRAPYARD', ms: 5600, run: (v) => {
    // Iron comes off both walls at once, to where you are. Leave late.
    for (let k = 0; k < 4; k++) v.after(k * 1150, () => { v.pull(midX, v.player.y < midY ? FLOOR.t : FLOOR.b, 70, 900); const y = v.player.y; for (const s of [-1, 1]) for (const o of [-62, 0, 62]) v.lane(s < 0 ? 20 : 940, y + o, s < 0 ? 0 : Math.PI, { len: 470, w: 46, ms: 520, warn: 900, dmg: 20, look: 'saw' }); });
  } },
};

const METAL: Strain = {
  id: 'metal', title: 'VENOM, BLOODSTEEL', perk: 'Takes 35% less damage', pal: pal(0x14161c, 0x4a525e, 0x9aa6b4, 0xd8303a, 0xffffff),
  speed: 0.95, dmg: 1.3, rate: 1.05, taken: 0.65,
  shot: shot('blade', 360, 11, 17, 9, 230, 0.3, { bounce: 1, life: 3200 }),
  floor: floor('iron', 40, 9000, 12, { slow: 0.7 }),
  beam: { look: 'steel', w: 60 },
  bubble: { look: 'maiden', r: 23, burst: (v, b) => round(10, (a) => v.shot(b.x, b.y, a, { look: 'bullet', v: 320, r: 6, dmg: 11, bounce: 0, life: 700 })) },
  brood: brood('knight', 'chase', 74, 92, 22, 15, 1),
  dash: { wall: (v, x, y) => round(7, (a) => v.shot(x, y, a, { v: 260, dmg: 12 })) },
  ult: { name: 'BUZZSAWS', ms: 5600, run: (v) => {
    for (let k = 0; k < 7; k++) v.after(k * 640, () => { const flat = k % 2 === 0, p = flat ? v.player.y : v.player.x, s = k % 4 < 2; v.lane(flat ? (s ? 20 : 940) : p, flat ? p : (s ? 20 : 580), flat ? (s ? 0 : Math.PI) : (s ? Math.PI / 2 : -Math.PI / 2), { len: flat ? 920 : 560, w: 74, ms: 900, warn: 900, dmg: 28, look: 'saw' }); });
  } },
};

const PLASMA: Strain = {
  id: 'plasma', title: 'VENOM, IONISED', perk: 'His shots never stop bouncing', pal: pal(0x1c0630, 0x5a1c9a, 0xc04aff, 0x7afff0, 0xffffff),
  speed: 1.2, dmg: 1.1, rate: 1.15, taken: 1,
  shot: shot('plasma', 300, 11, 13, 9, 170, 1.2, { bounce: 5, life: 6500 }),
  floor: floor('plasma', 44, 6500, 13, { fx: 'drift' }),
  beam: { look: 'plasma', w: 50, sweep: 0.42 },
  bubble: { look: 'globe', r: 23, burst: (v, b) => round(3, (a) => v.shot(b.x, b.y, a, { bounce: 3, life: 3600 })) },
  brood: brood('ion', 'bounce', 28, 210, 13, 11, 3),
  ult: { name: 'CONTAINMENT FAILURE', ms: 6000, run: (v) => {
    // He is the middle of a turning cross.
    const way = Math.random() < 0.5 ? -1 : 1;
    round(4, (a) => v.beam({ x: v.hx, y: v.hy, a, mouth: false, w: 30, len: 1100, warn: 1200, ms: 3800, spin: 0.36 * way, dmg: 16, look: 'plasma' }), v.aim() + Math.PI / 4);
    for (let k = 0; k < 4; k++) v.after(1400 + k * 800, () => round(6, (a) => v.shot(v.hx, v.hy, a, { v: 180, bounce: 0, life: 4500 })));
  } },
};

const GUNPOWDER: Strain = {
  id: 'gunpowder', title: 'VENOM, PRIMED', perk: 'One keg sets off the next', pal: pal(0x120a14, 0x44304a, 0x8a7a8a, 0xff8a2a, 0xfff0c0),
  speed: 1, dmg: 1.25, rate: 1.1, taken: 0.95,
  shot: shot('bullet', 460, 7, 12, 4, 520, 0.7, { fan: true }),
  floor: floor('powder', 50, 11000, 0, { fx: 'fuse' }),
  beam: { look: 'fire', w: 60 },
  bubble: { look: 'keg', r: 23, burst: (v, b) => { v.blast(b.x, b.y, 118, 330, 24); for (const o of v.bubbles) if (o !== b && !o.dead && Math.hypot(o.x - b.x, o.y - b.y) < 190) v.after(300, () => { if (!o.dead) o.body.takeDamage(99); }); } },
  brood: brood('musketeer', 'shoot', 34, 82, 15, 13, 2),
  ult: { name: 'BROADSIDE', ms: 6000, run: (v) => {
    // Cannon along one wall, then the other. Every volley leaves the same two lanes shut as the last left open.
    for (let k = 0; k < 4; k++) v.after(k * 1300, () => { for (let i = 0; i < 6; i++) if ((i + k) % 2 === 0) v.lane(k % 2 ? 940 : 20, 90 + i * 82, k % 2 ? Math.PI : 0, { len: 920, w: 66, ms: 560, warn: 950, dmg: 28, look: 'ball' }); });
  } },
};

const ECHO: Strain = {
  id: 'echo', title: 'VENOM, REPEATED', perk: 'Everything he throws comes again', pal: pal(0x12122c, 0x3e4080, 0xb8c0ff, 0xffe9a0, 0xffffff),
  speed: 1.1, dmg: 1, rate: 1.1, taken: 1,
  shot: shot('ring', 260, 13, 12, 12, 130, 0.8),
  floor: floor('echo', 46, 8000, 10),
  beam: { look: 'echo', w: 54, echo: 1000 },
  bubble: { look: 'bell', r: 23, burst: (v, b) => { v.ring(b.x, b.y, { v: 190, max: 170, band: 18, dmg: 12, half: 0 }); v.after(900, () => v.ring(b.x, b.y, { v: 190, max: 170, band: 18, dmg: 12, half: 0 })); } },
  brood: brood('bat', 'dart', 24, 172, 13, 12, 3),
  tick: (v) => { if (v.now > (v.mem.at ?? 0)) { v.mem.at = v.now + 3600; const x = v.player.x, y = v.player.y; v.after(700, () => v.blast(x, y, 58, 750, 16)); } },
  ult: { name: 'CALL AND ANSWER', ms: 6200, run: (v) => {
    v.dark(0.6, 5600);
    // A colony crosses, and a beat later its echo crosses the same way.
    for (let k = 0; k < 3; k++) { const at = k * 1500; v.after(at, () => { const a = v.aim() + rnd(-0.3, 0.3), x = v.hx, y = v.hy; const go = (): void => { for (let i = -4; i <= 4; i++) v.shot(x, y, a + i * 0.17, { look: 'bat', v: 300, r: 11 }); }; go(); v.after(1100, go); }); }
  } },
};

const RUBBER: Strain = {
  id: 'rubber', title: 'VENOM, ELASTIC', perk: 'He bounces, and so does the rest', pal: pal(0x2e0a18, 0xa82a50, 0xff6a92, 0xffe05a, 0xffffff),
  speed: 1.2, dmg: 1.05, rate: 1.1, taken: 1,
  shot: shot('ball', 330, 13, 13, 10, 150, 0.9, { bounce: 4, life: 5200 }),
  floor: floor('rubber', 44, 8000, 5, { fx: 'bounce' }),
  beam: { look: 'rubber', w: 56, push: 240 },
  bubble: { look: 'beachball', r: 24, tick: (v, b, dt) => { if (!b.mem) b.mem = rnd(0, TAU); b.x += Math.cos(b.mem) * 74 * dt; b.y += Math.sin(b.mem) * 74 * dt; if (b.x < 80 || b.x > 880) b.mem = Math.PI - b.mem; if (b.y < 80 || b.y > 520) b.mem = -b.mem; const p = v.floorAt(b.x, b.y); b.x = p.x; b.y = p.y; }, burst: (v, b) => { if (Math.hypot(v.player.x - b.x, v.player.y - b.y) < 130) v.pull(b.x, b.y, -420, 380); } },
  brood: brood('frog', 'bounce', 30, 190, 13, 13, 3),
  dash: { twice: true, wall: (v, x, y) => v.spark(x, y, 60, 0xff6a92) },
  ult: { name: 'BALL PIT', ms: 5600, run: (v) => {
    for (let k = 0; k < 16; k++) v.after(k * 210, () => v.shot(v.hx, v.hy, v.ha + rnd(-1.1, 1.1), { v: 260 + (k % 4) * 45, bounce: 6, life: 4400 }));
    for (let k = 0; k < 3; k++) v.after(1200 + k * 1300, () => v.lane(v.hx, v.hy, v.aim(), { len: 1000, w: 92, ms: 900, warn: 850, dmg: 26, look: 'ball' }));
  } },
};

const MATH: Strain = {
  id: 'magic', title: 'VENOM, SOLVED', perk: 'Plots every shot', pal: pal(0x082420, 0x1c6a5c, 0x3fd0ae, 0xffe86a, 0xffffff),
  speed: 1.05, dmg: 1.1, rate: 1.2, taken: 0.95,
  shot: shot('digit', 280, 10, 13, 9, 380, 0.34, { fan: true }),
  floor: floor('graph', 46, 8000, 11),
  beam: { look: 'graph', w: 56 },
  bubble: { look: 'number', r: 22, tick: (v, b) => { const left = 9 - Math.floor((v.now - b.lands) / 1100); b.mem = Math.max(1, left); if (left <= 0) b.body.takeDamage(99); }, burst: (v, b) => round(Math.max(3, b.mem || 3), (a) => v.shot(b.x, b.y, a, { v: 240, dmg: 10, life: 1500 })) },
  brood: brood('minus', 'split', 30, 116, 12, 13, 2),
  ult: { name: 'COORDINATES', ms: 6200, run: (v) => {
    // The floor is a grid. Rows, then columns, then both: one square is always left out.
    for (let k = 0; k < 3; k++) v.after(k * 1750, () => {
      const skipR = Math.floor(rnd(0, 4)), skipC = Math.floor(rnd(0, 6));
      if (k !== 1) for (let i = 0; i < 4; i++) if (i !== skipR) v.beam({ x: 30, y: 115 + i * 123, a: 0, mouth: false, w: 84, len: 900, warn: 1350, ms: 280, dmg: 26, look: 'graph' });
      if (k !== 0) for (let i = 0; i < 6; i++) if (i !== skipC) v.beam({ x: 118 + i * 145, y: 30, a: Math.PI / 2, mouth: false, w: 100, len: 540, warn: 1350, ms: 280, dmg: 26, look: 'graph' });
    });
  } },
};

const TECHNOLOGY: Strain = {
  id: 'technology', title: 'VENOM, ONLINE', perk: 'His shots lock on', pal: pal(0x06201e, 0x1c5a5a, 0x44ccaa, 0x7affe8, 0xffffff),
  speed: 1.1, dmg: 1.05, rate: 1.25, taken: 0.95,
  shot: shot('packet', 300, 9, 12, 14, 130, 1.5, { stall: [380, 350], home: 0.6, life: 3600 }),
  floor: floor('static', 46, 8000, 12, { fx: 'shock' }),
  beam: { look: 'scan', w: 50, sweep: -0.38 },
  bubble: { look: 'popup', r: 23, burst: (v, b) => { const x = v.player.x, y = v.player.y; void b; v.blast(x, y, 56, 850, 18); } },
  brood: brood('drone', 'shoot', 28, 118, 12, 12, 3),
  ult: { name: 'FULL SCAN', ms: 5800, run: (v) => {
    for (let i = 0; i < 3; i++) { const down = i % 2 === 0; v.tide({ axis: down ? 'y' : 'x', dir: i === 2 ? -1 : 1, gap: down ? rnd(200, 760) : rnd(170, 430), half: 68, thick: 22, v: 235, dmg: 26, look: 'scan', warn: 900 + i * 1450 }); }
    for (let k = 0; k < 8; k++) v.after(600 + k * 580, () => { const p = v.floorAt(v.player.x, v.player.y); v.blast(p.x, p.y, 48, 900, 18); });
  } },
};

const FEAR: Strain = {
  id: 'silence', title: 'VENOM, IN THE DARK', perk: 'His brood move when you look away', pal: pal(0x050308, 0x1a1622, 0x4a4456, 0xff3040, 0xffffff),
  speed: 1.2, dmg: 1.2, rate: 1.05, taken: 1,
  shot: shot('mask', 215, 13, 15, 11, 190, 1.6, { home: 0.8, life: 3800 }),
  floor: floor('dread', 48, 9000, 10, { slow: 0.65 }),
  beam: { look: 'dread', w: 62 },
  bubble: { look: 'doll', r: 23, burst: (v, b) => { if (Math.hypot(v.player.x - b.x, v.player.y - b.y) < 160) { v.sound('fear-giggle'); v.dark(0.85, 1800); v.slow(0.55, 900); } } },
  brood: brood('creep', 'stalk', 34, 215, 18, 13, 2),
  tick: (v) => v.dark(0.55, 200),
  ult: { name: 'BEHIND YOU', ms: 5800, run: (v) => {
    v.dark(0.9, 5400); v.sound('fear-breath');
    // He comes out of the dark behind wherever you are facing, over and over.
    for (let k = 0; k < 5; k++) v.after(500 + k * 1000, () => { const b = v.player.body as Phaser.Physics.Arcade.Body, go = Math.hypot(b.velocity.x, b.velocity.y) > 20 ? Math.atan2(b.velocity.y, b.velocity.x) : rnd(0, TAU); v.lane(v.player.x - Math.cos(go) * 480, v.player.y - Math.sin(go) * 480, go + rnd(-0.12, 0.12), { len: 1080, w: 92, ms: 640, warn: 850, dmg: 30, look: 'slug' }); });
    v.after(5000, () => v.sound('fear-scream'));
  } },
};

const SUBTERFUGE: Strain = {
  id: 'subterfuge', title: 'VENOM, MADE MAN', perk: 'Half his bubbles are fakes', pal: pal(0x12080c, 0x3a1c26, 0xcc2233, 0xffd24a, 0xffffff),
  speed: 1.15, dmg: 1.15, rate: 1.15, taken: 0.95,
  shot: shot('bullet', 520, 6, 10, 20, 70, 0.4),
  floor: floor('smoke', 56, 8000, 6, { slow: 0.8 }),
  beam: { look: 'red', w: 52, quick: true },
  bubble: { look: 'briefcase', r: 22, tick: (_v, b) => { if (!b.mem) b.mem = Math.random() < 0.5 ? 1 : 2; }, burst: (v, b) => { if (b.mem === 1) v.hatch(b.x, b.y, 1); else { v.dark(0.4, 1200); v.pool(b.x, b.y, { r: 74 }); } } },
  brood: brood('goon', 'shoot', 38, 96, 13, 13, 2),
  ult: { name: 'DRIVE-BY', ms: 5800, run: (v) => {
    // A car, and then what comes out of its windows.
    for (let k = 0; k < 3; k++) v.after(k * 1800, () => { const left = k % 2 === 0, y = v.player.y; v.sound('engine'); v.lane(left ? -40 : 1000, y, left ? 0 : Math.PI, { len: 1080, w: 88, ms: 950, warn: 950, dmg: 32, look: 'car' }); for (let i = 0; i < 6; i++) v.after(1000 + i * 140, () => { const x = left ? i * 160 : 960 - i * 160; for (const s of [-1, 1]) v.shot(x, y, (s * Math.PI) / 2 + rnd(-0.2, 0.2), { v: 300, dmg: 9 }); }); });
  } },
};

// ── The end of each ────────────────────────────────────────────────────

export const UNSTABLE: Strain = {
  id: 'unstable', title: 'VENOM, UNSTABLE', perk: 'Coming apart', pal: pal(0x1a0628, 0x5a1c84, 0xb84aff, 0xff8aff, 0xffffff),
  speed: 1.65, dmg: 1.2, rate: 1.7, taken: 1,
  shot: shot('rot', 330, 10, 13, 14, 80, 1.0, { wave: [22, 2.2] }),
  floor: floor('rot', 42, 5000, 10),
  beam: { look: 'unstable', w: 56, sweep: 0.3, quick: true },
  bubble: { look: 'unstable', r: 22, burst: (v, b) => round(5, (a) => v.shot(b.x, b.y, a, { v: 250, dmg: 10, life: 900 })) },
  brood: brood('rot-splitter', 'split', 28, 136, 12, 13, 2),
  broods: [brood('rot-splitter', 'split', 28, 136, 12, 13, 2), brood('rot-volatile', 'bomb', 22, 190, 20, 13, 2), brood('rot-leech', 'leech', 30, 150, 11, 13, 2)],
  dash: { twice: true, trail: true },
  ult: { name: 'MELTDOWN', ms: 4200, run: (v) => { for (let k = 0; k < 5; k++) v.after(k * 620, () => { round(10, (a) => v.shot(v.hx, v.hy, a, { v: 210 }), k * 0.31); const p = around(v, 0, 120); v.blast(p.x, p.y, 62, 850, 22, { look: 'bolt' }); }); } },
};

export const FLESH: Strain = {
  id: 'flesh', title: 'WHAT WAS VENOM', perk: 'Never stops, then has to', pal: pal(0x2a060c, 0x8a2a34, 0xd86a6a, 0xffd0a0, 0xffffff),
  speed: 1.85, dmg: 1.3, rate: 3, taken: 1,
  shot: shot('eye', 340, 11, 14, 14, 75, 1.2, { home: 0.35, life: 3000 }),
  floor: floor('gore', 46, 6000, 12, { slow: 0.75 }),
  beam: { look: 'gore', w: 62, sweep: 0.34 },
  bubble: { look: 'womb', r: 24, burst: (v, b) => round(8, (a) => v.shot(b.x, b.y, a, { v: 260, dmg: 11, life: 900 })) },
  brood: brood('gore-maw', 'chase', 40, 168, 17, 14, 2),
  broods: [brood('gore-maw', 'chase', 40, 168, 17, 14, 2), brood('gore-eye', 'shoot', 32, 120, 13, 13, 2), brood('gore-worm', 'cling', 30, 176, 8, 12, 2)],
  dash: { twice: true, trail: true, wall: (v, x, y) => round(7, (a) => v.shot(x, y, a, { v: 240, dmg: 12 })) },
  ult: { name: 'EVERY MOUTH AT ONCE', ms: 5200, run: (v) => {
    // Jaws open in the floor under you, and the walls spit.
    for (let k = 0; k < 9; k++) v.after(k * 470, () => { const p = v.floorAt(v.player.x, v.player.y); v.blast(p.x, p.y, 64, 900, 28, { look: 'jaws' }); if (k % 3 === 1) round(12, (a) => v.shot(v.hx, v.hy, a, { v: 200, home: undefined })); });
  } },
};

export const ABSTRACT_STRAINS: Strain[] = [ELECTRICITY, VENOM, FATE, SOUND, LIGHT];
export const ABSTRACT_FUSED: Strain[] = [MAGNET, METAL, PLASMA, GUNPOWDER, ECHO, RUBBER, MATH, TECHNOLOGY, FEAR, SUBTERFUGE];
