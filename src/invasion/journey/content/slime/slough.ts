import { dim } from '../../../../isles/art/IsleArt';
import type { NpcLook } from '../../../../isles/IslesTypes';
import { clamp01, dist, isleHusk, type Host, type Job, type Script } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { spray } from '../kit';
import { GOLD, VENOM, VENOM_DEEP, egg, shell, snakeEyes, tube } from './art';
import { dose } from './venom';

export const TANSY: NpcLook = { body: 0xc89a72, accent: 0x5a7a3a, hat: 'hood', traits: ['satchel'] };
/** Near ones first, for somebody choosing between jobs of equal worth. */
export const nearFirst = (p: Pt, jobs: Job[]): Job[] => jobs.sort((a, b) => dist(a, p) - dist(b, p));
const HATCH = isleHusk('slime', 'hatchling');

// ── 1. The clutch ────────────────────────────────────────────────────

const EGGS: Pt[] = [{ x: 400, y: 315 }, { x: 800, y: 315 }, { x: 460, y: 575 }, { x: 740, y: 575 }, { x: 180, y: 315 }, { x: 1020, y: 315 }, { x: 260, y: 575 }, { x: 940, y: 575 }];
const STILL: Pt = { x: 1085, y: 500 }, THUMP = 13;
const awake = (h: Host): number => (h.party === 1 ? 4 : h.party < 4 ? 6 : 8);
/** v: [the flask 0–1, seconds to the next thump, Tansy startled (s), then eight eggs: restless 0–1, 2 hatched, −1 cold]. */
export const clutch: Script = {
  name: 'hum the clutch back to sleep',
  crew: 2,
  begin: (h) => { h.v.push(0, 9, 0); EGGS.forEach((_, i) => h.v.push(i < awake(h) ? 0.1 + ((i * 7) % 5) * 0.06 : -1)); },
  tick: (h) => {
    const v = h.v, was = v[0];
    v[2] = Math.max(0, v[2] - h.dt);
    if (v[2] <= 0) v[0] = Math.min(1, v[0] + h.dt / (h.party === 1 ? 44 : 52));
    // Something very long is going by on the other side of the skin.
    v[1] -= h.dt;
    if (v[1] <= 0) { v[1] = THUMP - 3 * v[0]; h.fx('pass', h.rnd() < 0.5 ? 0 : 1); h.sfx('quake', 0.6); EGGS.forEach((_, i) => { if (v[3 + i] >= 0 && v[3 + i] < 1) v[3 + i] = Math.min(0.97, v[3 + i] + 0.17); }); }
    EGGS.forEach((e, i) => {
      const k = 3 + i; if (v[k] < 0 || v[k] >= 2) return;
      v[k] += h.dt / (17 + ((i * 5) % 7) * 1.6) * (1 + 0.45 * v[0]) * (h.party === 1 ? 0.95 : 1);
      if (v[k] < 1) return;
      v[k] = 2; v[2] = 2.5; h.fx('hatch', e.x, e.y); h.sfx('crystal-shatter', 0.8); for (let n = 0; n < (h.party === 1 ? 2 : 3); n++) h.summon(HATCH, e.x + (n - 1) * 30, e.y + 40, 500);
      h.say(['Oh, now it is awake. Now they will all want to be.', 'Another! Hum LOUDER. Not you. The nice voice.', 'I dropped the spoon. I dropped the good spoon!'][i % 3], 'Tansy Rue');
    });
    if (was < 0.5 && v[0] >= 0.5) { h.say('Half a flask! Whatever that is outside, it has stopped to listen.', 'Tansy Rue'); h.summon(isleHusk('slime', 'hollow')); if (h.party > 2) h.summon(isleHusk('slime', 'hollow')); }
    h.progress(v[0]);
    if (v[0] >= 1) { h.sfx('craft-complete', 0.8); h.done(); }
  },
  focus: (v, _who, see) => EGGS.forEach((e, i) => { const k = v.v[3 + i]; if (k > 0.02 && k < 2) see(i, e.x, e.y + 18, 'Hum to it', 1 - k, 74); }),
  use: (h, i, p) => { const k = 3 + i; if (h.v[k] >= 1) return; h.v[k] = Math.max(0, h.v[k] - (h.dt / 1.25) * p.rate); if (h.rnd() < h.dt * 1.6) h.sfx('dream-chime', 0.25); if (h.v[k] === 0) h.fx('hush', EGGS[i].x, EGGS[i].y); },
  jobs: (h, p) => {
    const want = (e: Pt, i: number): number => { const k = h.v[3 + i]; if (k <= 0.02 || k >= 2) return -1; const near = dist(p, { x: e.x, y: e.y + 42 }); return near < 60 && k > 0.06 && p.hold ? 9 : k > 0.26 ? k * 2 - near / 900 : -1; };
    return EGGS.map((e, i) => ({ e, i, w: want(e, i) })).filter((q) => q.w > 0).sort((a, b) => b.w - a.w).map(({ e, i }) => ({ key: `egg${i}`, x: e.x, y: e.y + 42, work: true, near: 18 }));
  },
  anchor: () => ({ x: 600, y: 440, r: 220 }),
  goal: (v) => { const n = v.v.slice(3).filter((k) => k > 0.66 && k < 1).length; return n > 1 ? `${n} of them are waking. Hum to them!` : n ? 'One is waking. Go and hum to it!' : null; },
  paint: ({ g, hi, v, t, ring, arrow, bar, npc }) => {
    EGGS.forEach((e, i) => {
      const k = v.v[3 + i];
      if (k >= 2) { shell(hi, e.x, e.y); return; }
      egg(hi, e.x, e.y, Math.max(0, k), t, i * 2.1);
      if (k < 0) return;
      const hot = k > 0.66; bar(e.x, e.y - 98, 54, k, hot ? 0xff7a4a : k > 0.35 ? GOLD : 0x9ad8a0);
      if (k > 0.35) ring(e.x, e.y + 14, 40, hot ? 0xff7a4a : GOLD); if (hot) arrow(e.x, e.y - 118 + Math.sin(t * 9) * 6, Math.PI / 2, 0xff7a4a);
      // Notes, over whoever is humming.
      if (v.everyone().some((p) => Math.hypot(p.x - e.x, p.y - e.y - 30) < 60) && k > 0.02) for (let n = 0; n < 3; n++) { const u = (t * 0.6 + n / 3) % 1, nx = e.x + 34 + Math.sin(u * 6 + n) * 9, ny = e.y - 10 - u * 60; hi.fillStyle(0xfff0c0, 1 - u); hi.fillCircle(nx, ny, 4.5); hi.lineStyle(2.4, 0xfff0c0, 1 - u); hi.lineBetween(nx + 4, ny, nx + 4, ny - 13); hi.lineBetween(nx + 4, ny - 13, nx + 10, ny - 9); }
    });
    // The Matriarch's still, and what Tansy is stealing out of it.
    const x = STILL.x + 60, y = STILL.y + 6, f = v.v[0];
    g.fillStyle(0x05080a, 0.4); g.fillEllipse(x, y + 10, 110, 28); g.fillStyle(0x241206, 1); g.fillEllipse(x, y - 32, 80, 84); g.fillStyle(0xb8642e, 1); g.fillEllipse(x, y - 32, 72, 76); g.fillStyle(0xe89a5c, 1); g.fillEllipse(x - 14, y - 46, 28, 30); g.fillStyle(0x241206, 1); g.fillRect(x - 12, y - 92, 24, 26); g.fillStyle(0xd8884a, 1); g.fillRect(x - 8, y - 90, 16, 24);
    g.lineStyle(9, 0x241206, 1); g.beginPath(); g.moveTo(x, y - 90); g.lineTo(x - 40, y - 96); g.lineTo(x - 56, y - 56); g.strokePath(); g.lineStyle(5, 0xd8884a, 1); g.beginPath(); g.moveTo(x, y - 90); g.lineTo(x - 40, y - 96); g.lineTo(x - 56, y - 56); g.strokePath();
    for (let i = 0; i < 6; i++) { const fl = 14 + Math.sin(t * 10 + i * 2) * 6; g.fillStyle(i % 2 ? 0xffc83a : 0xe8580c, 0.95); g.fillTriangle(x - 24 + i * 9 - 6, y + 10, x - 24 + i * 9 + 6, y + 10, x - 24 + i * 9, y + 10 - fl); }
    const fx = STILL.x + 4, fy = STILL.y - 30; hi.fillStyle(0x241c10, 1); hi.fillCircle(fx, fy, 21); hi.fillRect(fx - 7, fy - 33, 14, 18); hi.fillStyle(0xf4ecd8, 0.95); hi.fillCircle(fx, fy, 17.5); hi.fillRect(fx - 4, fy - 31, 8, 18); hi.fillStyle(GOLD, 1); hi.slice(fx, fy, 17, Math.PI / 2 - Math.PI * f, Math.PI / 2 + Math.PI * f); hi.fillPath(); hi.fillStyle(0xffffff, 0.9); hi.fillEllipse(fx - 6, fy - 6, 5, 9); if (v.v[2] <= 0) { hi.fillStyle(GOLD, 1); hi.fillCircle(fx, fy - 40 + ((t * 40) % 24), 3); }
    npc(TANSY, STILL.x - 26, STILL.y + 10, { look: 0, cower: v.v[2] > 0, talking: v.v[2] <= 0 });
  },
  onFx: (kind, n) => kind === 'hatch' ? { ms: 700, paint: ({ hi }, k) => { spray(hi, n[0], n[1] - 30, k, 110, 16, 0xe8e2c8); spray(hi, n[0], n[1] - 30, k, 70, 10, VENOM); } }
    : kind === 'hush' ? { ms: 800, paint: ({ hi }, k) => { hi.lineStyle(4 * (1 - k), 0xbff0c0, 1 - k); hi.strokeEllipse(n[0], n[1] - 36, 60 + k * 70, 90 + k * 60); } }
      : { ms: 2600, paint: ({ g, air }, k) => { // A shadow, wall to wall, going past.
        const s = n[0] ? 1 : -1, pts: Pt[] = []; for (let i = 0; i < 16; i++) pts.push({ x: 600 + s * ((k * 2.6 - 1.3) * 1100 - i * 62), y: 230 + Math.sin(i * 0.7 + k * 9) * 46 + i * 6 });
        for (let i = 0; i < pts.length; i++) { g.fillStyle(0x060c08, 0.34 * Math.sin(k * Math.PI)); g.fillCircle(pts[i].x, pts[i].y, 74 - i * 3.4); }
        for (let i = 0; i < 20; i++) { const u = (k * 2 + i * 0.17) % 1; air.fillStyle(0xd8d0a8, 0.6 * (1 - u) * Math.sin(k * Math.PI)); air.fillCircle(90 + ((i * 137) % 1040), 90 + u * 330, 3); }
      } },
};

// ── 2. Milk the fangs ────────────────────────────────────────────────

const VIPERS: Pt[] = [{ x: 200, y: 236 }, { x: 940, y: 236 }, { x: 600, y: 376 }];
const jaw = (n: number, s: number): Pt => ({ x: VIPERS[n].x + s * 84, y: VIPERS[n].y + 8 }), lip = (n: number): Pt => ({ x: VIPERS[n].x, y: VIPERS[n].y + 80 });
const WARN = 1.35;
/** How long a jaw stays up with nobody on it: a wedge, for the short-handed. */
const wedge = (h: Host): number => (h.party === 1 ? 9 : h.party < 3 ? 4.5 : 0.35);
/** v: [phials filled, this one 0–1, left jaw (s), right jaw (s), phial held (s), seconds until it snaps, mouth open 0–1]. */
export const milk: Script = {
  name: 'milk the fangs',
  crew: 2,
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 7, 0); h.tally(0, 3); },
  tick: (h) => {
    const v = h.v, n = v[0]; if (n >= 3) return;
    for (const i of [2, 3, 4]) v[i] = Math.max(0, v[i] - h.dt);
    const both = v[2] > 0 && v[3] > 0, was = v[5];
    v[6] += ((both ? 1 : v[2] > 0 || v[3] > 0 ? 0.35 : 0) - v[6]) * Math.min(1, h.dt * 7);
    if (v[2] > 0 || v[3] > 0 || v[5] <= WARN) v[5] -= h.dt;
    if (was > WARN && v[5] <= WARN) h.sfx('screech', 0.55);
    if (both && v[4] > 0 && v[5] > 0.2) { v[1] += h.dt / (h.party === 1 ? 5 : 7.5); if (h.rnd() < h.dt * 2) h.sfx('bubble', 0.35); }
    if (v[5] <= 0) { // It shuts. Anybody still holding on finds out.
      const held = h.people.filter((p) => p.hold && [jaw(n, -1), jaw(n, 1), lip(n)].some((q) => dist(p, q) < 62));
      for (const p of held) { h.hurt(p.id, 22); dose(h, p.id, 0.25); const d = dist(p, VIPERS[n]) || 1; h.shove(p.id, ((p.x - VIPERS[n].x) / d) * 460, ((p.y - VIPERS[n].y) / d) * 460); }
      if (held.length) { v[1] = Math.max(0, v[1] - 0.12); h.say(['When it hisses, let GO.', 'That is the hiss. The hiss is the warning. Ow.', 'Fingers! Count them!'][Math.floor(h.rnd() * 3)]); }
      v[2] = v[3] = v[4] = 0; v[5] = (h.party === 1 ? 11 : n === 2 ? 4.4 : 5.8) + h.rnd() * 1.4; h.sfx('trap-snap', 0.9); h.fx('snap', VIPERS[n].x, VIPERS[n].y + 40);
    }
    if (v[1] >= 1) {
      v[1] = 0; v[0]++; v[2] = v[3] = v[4] = 0; v[5] = 5.5; h.tally(v[0], 3); h.shards(1); h.sfx('craft-complete', 0.6);
      if (v[0] >= 3) { h.done(); return; }
      if (v[0] === 1) { h.say('One. She was the sweet-natured one.', 'Tansy Rue'); h.summon(null); h.summon(HATCH); } else { h.say('Two! Mind the old girl in the middle. She does not hiss for long.', 'Tansy Rue'); h.summon(isleHusk('slime', 'turnkey')); }
    }
    h.progress((v[0] + v[1]) / 3);
  },
  focus: (v, _who, see) => { const n = v.v[0]; if (n >= 3) return; for (const s of [-1, 1]) { const q = jaw(n, s); see(s < 0 ? 0 : 1, q.x, q.y, v.v[5] < WARN ? 'LET GO!' : 'Hold the jaw open', 0, 58); } const l = lip(n); see(2, l.x, l.y, v.v[5] < WARN ? 'LET GO!' : 'Hold the phial', v.v[1], 58); },
  use: (h, k) => { h.v[2 + k] = k === 2 ? 0.35 : wedge(h); },
  jobs: (h, p) => {
    const v = h.v, n = v[0], ok = v[5] > WARN + 0.12; if (n >= 3) return [];
    const at: Job[] = [{ key: 'left', ...jaw(n, -1), work: ok, near: 14 }, { key: 'right', ...jaw(n, 1), work: ok, near: 14 }, { key: 'phial', ...lip(n), work: ok, near: 14 }];
    if (h.party >= 3) return nearFirst(p, at);
    // Short of hands: wedge one, wedge the other, then the phial, and round again before they slip.
    const low = h.party === 1 ? 0.2 : 1.2, need = v[2] <= low ? at[0] : v[3] <= low ? at[1] : at[2];
    return h.party === 2 && p.bot ? [v[2] <= v[3] ? at[0] : at[1], at[2]] : [h.party === 2 ? at[2] : need];
  },
  anchor: (h) => ({ x: VIPERS[Math.min(2, h.v[0])].x, y: VIPERS[Math.min(2, h.v[0])].y + 90, r: 170 }),
  goal: (v) => (v.v[5] < WARN ? 'IT IS HISSING. LET GO!' : v.v[0] < 3 && (v.v[2] > 0) !== (v.v[3] > 0) ? 'Two on the jaws, one on the phial' : null),
  paint: ({ g, hi, v, t, ring, arrow, bar }) => {
    VIPERS.forEach((q, n) => {
      const on = v.v[0] === n, done = v.v[0] > n, open = on ? v.v[6] : done ? 0 : 0.1, warn = on && v.v[5] < WARN, c = [0x4a9a5a, 0x3a7a8a, 0x8a5a3a][n], sh = warn ? Math.sin(t * 60) * 3 : 0, x = q.x + sh, y = q.y;
      // Duckboards, and her neck coming down out of the frame.
      for (let i = 0; i < 7; i++) { g.fillStyle(0x16100a, 1); g.fillRect(q.x - 70 + i * 20, y + 24, 19, 86); g.fillStyle(i % 2 ? 0x7a5c3a : 0x6a4e30, 1); g.fillRect(q.x - 69 + i * 20, y + 26, 16, 82); g.fillStyle(0xb09060, 0.5); g.fillRect(q.x - 67 + i * 20, y + 26, 3, 82); }
      g.fillStyle(0x05080a, 0.4); g.fillEllipse(q.x, y + 20, 190, 40);
      tube(g, [{ x: q.x + 60, y: y - 96 }, { x: q.x + 8, y: y - 104 }, { x: q.x - 46, y: y - 82 }, { x: q.x - 20, y: y - 52 }, { x, y: y - 16 }], 34, 50, c, dim(c, 0.3), 0xe0dca0);
      for (const s of [-1, 1]) { g.fillStyle(0x16100a, 1); g.fillRect(q.x + s * 58 - 6, y - 72, 12, 92); g.fillStyle(0x8a6a44, 1); g.fillRect(q.x + s * 58 - 4, y - 70, 8, 88); } g.fillStyle(0x16100a, 1); g.fillRect(q.x - 68, y - 60, 136, 12); g.fillStyle(0xa8845a, 1); g.fillRect(q.x - 66, y - 58, 132, 8); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.fillStyle(0xd8b880, 1); g.fillRect(q.x + s * 58 - 8, y - 64 + i * 6, 16, 3); }
      // The mouth: upper and lower jaw, and as much of a gap as you have made.
      const up = open * 17, dn = open * 30;
      hi.fillStyle(0x0a0f0a, 1); hi.fillEllipse(x, y + 20 + dn, 92, 40); hi.fillStyle(dim(c, 0.12), 1); hi.fillEllipse(x, y + 20 + dn, 85, 33);
      if (open > 0.08) { hi.fillStyle(0x3a0a1a, 1); hi.fillEllipse(x, y + 14 + dn * 0.4, 78, 26 + dn); hi.fillStyle(0xc04a6a, 1); hi.fillEllipse(x, y + 24 + dn * 0.7, 52, 16 + dn * 0.4); }
      hi.fillStyle(0x0a0f0a, 1); hi.fillEllipse(x, y - 8 - up, 112, 66); hi.fillStyle(c, 1); hi.fillEllipse(x, y - 9 - up, 104, 58); hi.fillStyle(dim(c, 0.55), 1); for (const s of [-1, 1]) hi.fillEllipse(x + s * 12, y + 12 - up, 6, 4); hi.fillStyle(0xffffff, 0.22); hi.fillEllipse(x - 14, y - 26 - up, 50, 15);
      for (let i = 0; i < 7; i++) { hi.fillStyle(dim(c, 0.32), 0.8); hi.fillEllipse(x - 33 + i * 11, y - 27 - up + Math.abs(i - 3) * 3, 8, 6); }
      snakeEyes(hi, x, y - 14 - up, 31, 11, v.me.x < x ? 2.4 : 0.7, warn ? 0xff5a3a : done ? 0x9a9a7a : 0xffe06a, done ? 0.8 : on ? 0 : 0.45, dim(c, 0.1));
      for (const s of [-1, 1]) { const fy = y + 14 - up; hi.fillStyle(0x0a0f0a, 1); hi.fillTriangle(x + s * 24 - 8, fy, x + s * 24 + 8, fy, x + s * 22, fy + 18 + open * 20); hi.fillStyle(0xfffbe8, 1); hi.fillTriangle(x + s * 24 - 5, fy, x + s * 24 + 5, fy, x + s * 22, fy + 14 + open * 18); if (on && v.v[2] > 0 && v.v[3] > 0) for (let i = 0; i < 3; i++) { const u = (t * 1.8 + i / 3 + s * 0.2) % 1; hi.fillStyle(VENOM, 1 - u * 0.4); hi.fillCircle(x + s * 22 * (1 - u), fy + 30 + u * 34, 4); } }
      if (done) { hi.fillStyle(VENOM_DEEP, 1); hi.fillRoundedRect(q.x + 88, y + 60, 16, 26, 5); hi.fillStyle(VENOM, 1); hi.fillRoundedRect(q.x + 90, y + 64, 12, 20, 4); return; }
      if (!on) return;
      const l = lip(n); hi.fillStyle(0x0f160a, 1); hi.fillRoundedRect(l.x - 13, l.y - 26, 26, 38, 8); hi.fillStyle(0xeaf6e0, 0.95); hi.fillRoundedRect(l.x - 10, l.y - 23, 20, 32, 6); hi.fillStyle(VENOM, 1); hi.fillRoundedRect(l.x - 10, l.y + 9 - 32 * v.v[1], 20, 32 * v.v[1], 6);
      const col = warn ? 0xff5a3a : GOLD; [[jaw(n, -1), v.v[2]], [jaw(n, 1), v.v[3]], [l, v.v[4]]].forEach(([p, s], i) => { const a = p as Pt; ring(a.x, a.y + 10, 31, warn ? col : (s as number) > 0 ? 0x8affb0 : col); if ((s as number) <= 0 && !warn) arrow(a.x, a.y - (i === 2 ? 48 : 40) + Math.sin(t * 5 + i) * 5, Math.PI / 2, col); if (i < 2) { g.lineStyle(7, 0x16100a, 1); g.lineBetween(a.x - (i ? 22 : -22), a.y - 4, a.x, a.y - 10 - up); g.lineStyle(4, 0xb0b0b8, 1); g.lineBetween(a.x - (i ? 22 : -22), a.y - 4, a.x, a.y - 10 - up); } });
      bar(q.x, y - 78, 90, v.v[1], VENOM);
      if (warn) { hi.fillStyle(0x0a0608, 0.9); hi.fillCircle(x, y - 108, 21); hi.lineStyle(4, 0xff5a3a, 1); hi.strokeCircle(x, y - 108, 18 * clamp01(v.v[5] / WARN) + 3); hi.fillStyle(0xff5a3a, 1); hi.fillRect(x - 3, y - 120, 6, 15); hi.fillRect(x - 3, y - 102, 6, 6); }
    });
  },
  onFx: (_k, [x, y]) => ({ ms: 450, paint: ({ hi }, k) => { spray(hi, x, y, k, 90, 14, VENOM); hi.lineStyle(6 * (1 - k), 0xffffff, 1 - k); hi.strokeEllipse(x, y, 90 + 90 * k, 40 + 50 * k); } }),
};
