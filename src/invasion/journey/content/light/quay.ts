import { mixC, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, isleHusk, type Host, type Job, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_DELIVERED, T_GROUND, T_WAIT, type Pt } from '../../JourneyTypes';
import { fillPts, spray, wobble } from '../kit';
import { clearOne, inShade, minding, moth, nearFirst } from './noon';

// ── 11. Give them back their shadows ─────────────────────────────────

const OWNERS: Pt[] = [{ x: 330, y: 320 }, { x: 490, y: 360 }, { x: 600, y: 440 }, { x: 710, y: 340 }, { x: 880, y: 320 }];
const LAIRS: Pt[] = [{ x: 170, y: 400 }, { x: 1080, y: 470 }, { x: 300, y: 610 }, { x: 800, y: 590 }, { x: 520, y: 630 }];
const SABLE: Pt = { x: 600, y: 310 }, LONG_AT: [Pt, Pt] = [{ x: 420, y: 640 }, { x: 740, y: 640 }];
const TONES = [0x5a7ad8, 0xd86a8a, 0x5ab07a, 0xc88a3a, 0x9a6ad0];
const UP = 8;
const orderOf = (h: Host): number => (h.party === 1 ? 4 : 5);
/** v: [given back, stage 0–1, how many small ones, then whose shadow each one is ×5, then how far each has been pulled up off the floor ×7]. th: five small shadows, then both ends of the long one. */
const shadowsRaw: Script = {
  name: 'stitch the stolen shadows back on their owners',
  crew: 2,
  begin: (h) => {
    const n = orderOf(h), ids = [0, 1, 2, 3, 4].slice(0, n); for (let i = n - 1; i > 0; i--) { const j = Math.floor(h.rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    h.v.push(0, 0, n, ...ids, ...Array<number>(5 - n).fill(-1), ...Array<number>(7).fill(0)); for (let i = 0; i < 5; i++) h.th.push([LAIRS[i].x, LAIRS[i].y, i < 2 ? T_GROUND : T_WAIT, 0]); for (const e of LONG_AT) h.th.push([e.x, e.y, T_WAIT, 0]); h.tally(0, n + 1);
  },
  tick: (h) => {
    const v = h.v, n = v[2];
    for (let i = 0; i < 7; i++) if (!h.people.some((p) => p.hold && Math.hypot(p.x - h.th[i][0], p.y - h.th[i][1]) < 76)) v[UP + i] = Math.max(0, v[UP + i] - h.dt * 0.6);
    // They come up out of the paving a couple at a time.
    for (let i = 0; i < n; i++) if (h.th[i][2] === T_WAIT && h.th.slice(0, n).filter((q) => q[2] === T_GROUND || q[2] === T_CARRIED).length < 2) { h.th[i] = [LAIRS[i].x, LAIRS[i].y, T_GROUND, 0]; h.fx('whole', LAIRS[i].x, LAIRS[i].y, 5); h.sfx('fear-giggle', 0.4); }
    // Loose shadows cannot keep still.
    for (let i = 0; i < n; i++) { const q = h.th[i]; if (q[2] !== T_GROUND || v[UP + i] > 0) continue; const to = { x: LAIRS[i].x + Math.cos(h.age * 0.7 + i * 2) * 48, y: LAIRS[i].y + Math.sin(h.age * 0.9 + i) * 26 }, d = dist({ x: q[0], y: q[1] }, to), s = Math.min(1, (h.dt * (d > 80 ? 150 : 60)) / (d || 1)); q[0] += (to.x - q[0]) * s; q[1] += (to.y - q[1]) * s; }
    if (!v[1] && v[0] >= n) { v[1] = 1; for (let i = 0; i < 2; i++) h.th[5 + i] = [LONG_AT[i].x, LONG_AT[i].y, T_GROUND, 0]; h.say('There is one more, right across the quay. It is as long as a lighthouse.'); h.say('"Oh," says Sable Merrow. "That is mine. It has got out of hand."', 'Sable Merrow'); h.summon(isleHusk('light', 'censor')); h.summon(null); h.sfx('dream-chime', 0.8); }
    h.progress((v[0] + (v[1] ? h.th.slice(5).filter((q) => q[2] === T_DELIVERED).length * 0.5 : 0)) / (n + 1));
    if (v[1] && h.th[5][2] === T_DELIVERED && h.th[6][2] === T_DELIVERED) { h.tally(n + 1, n + 1); h.fx('whole', SABLE.x, SABLE.y, 5); h.sfx('holy-chord', 0.8); h.done(); }
  },
  focus: (v, who, see) => {
    const c = v.carrying(who);
    if (c < 0) { v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(i, q[0], q[1], i < 5 ? 'Pull it up by the hem' : 'Pull up this end', v.v[UP + i]); }); return; }
    if (c >= 5) { see(30, SABLE.x, SABLE.y, 'Stitch it on', 0, 84); return; }
    OWNERS.slice(0, 5).forEach((o, i) => { if (v.v.slice(3, 3 + v.v[2]).includes(i) && v.th[v.v.slice(3, 8).indexOf(i)]?.[2] !== T_DELIVERED) see(20 + i, o.x, o.y + 14, `Is this ${WHOSE[i]}?`, 0, 56); });
  },
  use: (h, key, p) => {
    const v = h.v, c = h.carrying(p.id);
    if (key < 10) { if (c >= 0) return; v[UP + key] += (h.dt / (key < 5 ? 1.5 : 2)) * (0.4 + 0.6 * p.rate); if (v[UP + key] >= 1) { v[UP + key] = 0; h.take(key, p.id); h.sfx('whoosh', 0.4); } return; }
    if (!(p.tap || p.bot)) return;
    if (c < 0) return;
    if (key === 30) { h.th[c] = [SABLE.x + (c === 5 ? -30 : 30), SABLE.y + 20, T_DELIVERED, 0]; h.sfx('ui-equip', 0.8); return; }
    const i = key - 20;
    if (v[3 + c] === i) { h.th[c] = [OWNERS[i].x, OWNERS[i].y, T_DELIVERED, 0]; v[0]++; h.tally(v[0], v[2] + 1); h.shards(1); h.fx('whole', OWNERS[i].x, OWNERS[i].y, i); h.sfx('heal', 0.7); if (v[0] === 2) { h.say('They come back in colour. Nobody here had thought of that.'); h.summon(isleHusk('light', 'usher')); h.summon(null); } } else {
      // It knows its own feet.
      h.th[c] = [p.x, p.y, T_GROUND, 0]; h.sfx('fear-giggle', 0.6); h.say(`That is not ${WHOSE[i]}. It has slipped off again. Look at the shape of it.`);
    }
  },
  jobs: (h, p) => {
    const v = h.v, c = h.carrying(p.id);
    if (c >= 5) return [{ key: `long${c}`, x: SABLE.x + (c === 5 ? -44 : 44), y: SABLE.y + 26, work: true, near: 22 }];
    if (c >= 0) { const o = OWNERS[v[3 + c]]; return [{ key: `give${c}`, x: o.x, y: o.y + 26, work: dist(p, { x: o.x, y: o.y + 26 }) < 20, near: 12 }]; }
    return nearFirst(p, h.th.flatMap((q, i): Job[] => (q[2] === T_GROUND ? [{ key: `sh${i}`, x: q[0], y: q[1], work: true, near: 26 }] : [])));
  },
  anchor: () => ({ x: 600, y: 440, r: 200 }),
  // It would rather go the other way. Two of you on the long one, and it comes like a lamb.
  speed: (v, who) => { const c = who < 0 ? -1 : v.carrying(who); return c < 0 ? 1 : c < 5 ? 0.58 : v.th[5][2] === T_CARRIED && v.th[6][2] === T_CARRIED ? 0.6 : 0.42; },
  drift: (v, x, y, who) => { const c = who < 0 ? -1 : v.carrying(who); if (c < 0 || c > 4) return null; const l = LAIRS[c], d = Math.hypot(l.x - x, l.y - y) || 1, k = Math.max(0, Math.sin(v.clock / 620 + c)) * 74; return { x: ((l.x - x) / d) * k, y: ((l.y - y) / d) * k }; },
  goal: (v) => { const c = v.carrying(v.mySlot); return c >= 5 ? 'Bring it to Sable, by the statue' : c >= 0 ? 'Whose is it? Match the shape' : v.v[1] ? 'The long one: somebody on each end' : null; },
  paint: ({ g, hi, air, v, t, ring, arrow, bar, text }) => {
    const mine = v.carrying(v.mySlot), n = v.v[2], ids = v.v.slice(3, 3 + n);
    OWNERS.forEach((o, i) => {
      if (!ids.includes(i)) return; const got = v.th[ids.indexOf(i)]?.[2] === T_DELIVERED;
      if (got) flat(g, i, o.x + 20, o.y + 24, 1, 0.72, t); else { g.lineStyle(2.5, 0x4a4288, 0.5 + 0.25 * Math.sin(t * 3 + i)); g.strokeEllipse(o.x, o.y + 18, 44, 14); }
      clearOne(hi, o.x, o.y - (got ? Math.abs(Math.sin(t * 5 + i)) * 5 : 0), t + i, 1, got ? 1 : 0.06, TONES[i], got ? 0 : Math.sin(t * 0.7 + i)); trim(hi, i, o.x, o.y - (got ? Math.abs(Math.sin(t * 5 + i)) * 5 : 0), got ? 1 : 0.55, false, t);
      if (mine >= 0 && mine < 5 && !got) { ring(o.x, o.y + 18, 32, 0xffffff); arrow(o.x, o.y - 66 + Math.sin(t * 5 + i) * 4, Math.PI / 2, 0xffffff, 0.8); }
    });
    // Sable, and her moth.
    const whole = v.th[5]?.[2] === T_DELIVERED && v.th[6]?.[2] === T_DELIVERED; clearOne(hi, SABLE.x, SABLE.y, t, 1.12, whole ? 0.75 : 0.05, 0x3a5a7a, 0); hi.fillStyle(0x4a6a80, 0.9); hi.fillTriangle(SABLE.x - 22, SABLE.y - 13, SABLE.x + 22, SABLE.y - 13, SABLE.x, SABLE.y - 38); hi.fillStyle(whole ? 0xe8b83a : 0xf0f8ff, 0.8); hi.fillTriangle(SABLE.x - 18, SABLE.y - 15, SABLE.x + 18, SABLE.y - 15, SABLE.x, SABLE.y - 34); moth(air, SABLE.x + 24 + Math.sin(t * 0.8) * 5, SABLE.y - 26 + Math.sin(t * 1.7) * 4, t * 7, 1.2); text('sable', SABLE.x, SABLE.y + 38, 'SABLE', 12, '#d8f4ff');
    if (whole) flat(g, 5, SABLE.x + 30, SABLE.y + 26, 1.5, 0.75, t);
    v.th.slice(0, 5).forEach((q, i) => {
      if (q[2] !== T_GROUND && q[2] !== T_CARRIED) return; const held = q[2] === T_CARRIED, id = v.v[3 + i], cool = inShade(v, q[0], q[1]);
      const w = Math.sin(t * 6 + i) * 4; flat(g, id, q[0] + (held ? 20 : 0), q[1] + (held ? 24 : 0), 1.25, cool ? 0.95 : 0.8, t + i, held ? Math.sin(t * 9) * 0.2 : w * 0.02);
      if (!held) { for (const d of [-1, 1]) { hi.fillStyle(0xffffff, 0.95); hi.fillCircle(q[0] + d * 6, q[1] - 4, 4.2); hi.fillStyle(0x14101c, 1); hi.fillCircle(q[0] + d * 6 + Math.sin(t * 1.4 + i) * 1.6, q[1] - 4, 2); } ring(q[0], q[1] + 2, 44, 0xb0a0ff); if (v.v[UP + i] > 0) { bar(q[0], q[1] - 62, 56, v.v[UP + i], 0xb0a0ff); for (let k = 0; k < 5; k++) { hi.lineStyle(3, 0x1a1440, 0.8); hi.lineBetween(q[0] - 16 + k * 8, q[1], q[0] - 10 + k * 5 + Math.sin(t * 14 + k) * 3, q[1] - 34 * v.v[UP + i]); } } arrow(q[0], q[1] - 40 + Math.sin(t * 5 + i) * 5, Math.PI / 2, 0xb0a0ff); }
    });
    if (v.v[1] && !whole) { // The long one, stretched between whoever has it.
      const a = v.th[5], b = v.th[6], pts: Pt[] = [], m = 16; for (const s of [-1, 1]) for (let k = 0; k <= m; k++) { const u = s < 0 ? k / m : 1 - k / m, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, wv = Math.sin(t * 4 + u * 9) * 6, w = (14 + 26 * u + (u > 0.8 ? 10 : 0)) * Math.min(1, u * 9 + 0.1, (1 - u) * 9 + 0.1) ** 0.6; pts.push({ x, y: y + 12 + s * w * 0.6 + wv }); } fillPts(g, pts, 0x5a4a8a, 0.3); fillPts(g, pts, 0x1a1440, 0.82);
      for (const [q, i] of [[a, 0], [b, 1]] as const) if (q[2] === T_GROUND) { ring(q[0], q[1] + 8, 42, 0xffd070); arrow(q[0], q[1] - 44 + Math.sin(t * 5 + i) * 5, Math.PI / 2, 0xffd070); } if (mine >= 5) { ring(SABLE.x, SABLE.y + 18, 46, 0x8affb0); arrow(SABLE.x, SABLE.y - 62 + Math.sin(t * 6) * 5, Math.PI / 2, 0x8affb0); }
    }
  },
  onFx: (_k, [x, y, i]) => ({ ms: 800, paint: ({ hi }, k) => { spray(hi, x, y, k, 90, 16, TONES[i] ?? 0xb8d8ff); hi.lineStyle(5 * (1 - k), 0xffffff, 1 - k); hi.strokeEllipse(x, y + 12, 130 * k, 60 * k); } }),
};
export const shadows = minding(shadowsRaw);
const WHOSE = ['the gentleman\'s', 'the parasol lady\'s', 'the kite child\'s', 'the baker\'s', 'the ladder man\'s'];
/** What each of them is never seen without. `dark`: as a shadow. */
function trim(g: G, i: number, x: number, y: number, a: number, dark: boolean, t: number): void {
  const c = (n: number) => (dark ? 0x1a1440 : mixC(0xe0f4fa, n, a > 0.9 ? 1 : 0.12)), o = dark ? 0x1a1440 : 0x4a6a80;
  if (i === 0) { g.fillStyle(o, a); g.fillEllipse(x, y - 17, 50, 11); g.fillRoundedRect(x - 15, y - 50, 30, 34, 3); if (!dark) { g.fillStyle(c(0x2a2a4a), a); g.fillRoundedRect(x - 12, y - 47, 24, 29, 2); g.fillStyle(c(0xc83048), a); g.fillRect(x - 12, y - 25, 24, 5); } }
  else if (i === 1) { g.lineStyle(4, o, a); g.lineBetween(x + 20, y + 6, x + 20, y - 40); g.fillStyle(o, a); g.slice(x + 20, y - 36, 34, Math.PI, 0); g.fillPath(); if (!dark) for (let n = 0; n < 4; n++) { g.fillStyle(c(n % 2 ? 0xf8d8e0 : 0xe05a80), a); g.slice(x + 20, y - 37, 31, Math.PI + n * 0.785, Math.PI + (n + 1) * 0.785); g.fillPath(); } }
  else if (i === 2) { const kx = x + 30 + Math.sin(t * 1.3) * 4, ky = y - 46 + Math.sin(t * 1.9) * 4; g.lineStyle(2, o, a); g.lineBetween(x + 17, y + 2, kx, ky + 14); g.fillStyle(o, a); g.fillTriangle(kx - 16, ky, kx + 16, ky, kx, ky - 20); g.fillTriangle(kx - 16, ky, kx + 16, ky, kx, ky + 24); if (!dark) { g.fillStyle(c(0xf0c040), a); g.fillTriangle(kx - 12, ky - 1, kx, ky - 1, kx, ky - 16); g.fillTriangle(kx + 12, ky + 1, kx, ky + 1, kx, ky + 19); g.fillStyle(c(0xe05a4a), a); g.fillTriangle(kx + 12, ky - 1, kx, ky - 1, kx, ky - 16); g.fillTriangle(kx - 12, ky + 1, kx, ky + 1, kx, ky + 19); } }
  else if (i === 3) { g.fillStyle(o, a); g.fillRoundedRect(x - 14, y - 32, 28, 18, 3); g.fillCircle(x - 12, y - 34, 11); g.fillCircle(x + 12, y - 34, 11); g.fillCircle(x, y - 40, 13); if (!dark) { g.fillStyle(c(0xffffff), a); g.fillCircle(x - 12, y - 34, 8.6); g.fillCircle(x + 12, y - 34, 8.6); g.fillCircle(x, y - 40, 10.6); g.fillRect(x - 11.5, y - 30, 23, 14); } g.lineStyle(9, o, a); g.lineBetween(x - 34, y - 2, x - 20, y + 10); if (!dark) { g.lineStyle(5, c(0xe0a050), a); g.lineBetween(x - 34, y - 2, x - 20, y + 10); } }
  else if (i === 4) { for (const d of [-7, 7]) { g.lineStyle(5, o, a); g.lineBetween(x - 25 + d, y + 18, x - 25 + d, y - 56); if (!dark) { g.lineStyle(2.4, c(0xc88a4a), a); g.lineBetween(x - 25 + d, y + 18, x - 25 + d, y - 56); } } for (let n = 0; n < 6; n++) { g.lineStyle(4, o, a); g.lineBetween(x - 32, y + 10 - n * 12, x - 18, y + 10 - n * 12); } }
}
/** The same shape, lying down. */
function flat(g: G, i: number, x: number, y: number, s: number, a: number, t: number, lean = 0): void {
  g.save(); g.translateCanvas(x, y); g.rotateCanvas(-0.16 + lean); g.scaleCanvas(s * 1.05, s * 0.74);
  g.fillStyle(0x1a1440, a); if (i === 5) { g.fillTriangle(-14, 0, 14, 0, 120, -20); g.fillTriangle(-20, -14, 20, -14, 0, -40); }
  g.fillCircle(0, 0, 19); for (const d of [-1, 1]) { g.fillEllipse(d * 8, 17, 13, 9); g.fillCircle(d * 19, 5, 6); } if (i < 5) trim(g, i, 0, 0, a, true, t); g.restore();
}

// ── 10. The last light ───────────────────────────────────────────────

const LAMP: Pt = { x: 600, y: 600 }, RACK: Pt = { x: 600, y: 385 }, DUSK = 42;
const POOLS: Pt[] = [{ x: 330, y: 420 }, { x: 800, y: 270 }, { x: 960, y: 520 }];
const rackAt = (i: number, n: number): Pt => ({ x: RACK.x + (i - (n - 1) / 2) * 46, y: RACK.y });
const many = (h: Host): number => (h.party === 1 ? 3 : 4);
const SAIL = 62, V0 = 6;
const night = (v: View): boolean => v.v[0] >= DUSK;
const poolR = (v: View): number => 62 - 24 * clamp01(v.v[0] / DUSK);
/** The sun slides off the quay: the pools go with it. */
const poolAt = (v: View, i: number): Pt => { const k = clamp01(v.v[0] / DUSK); return { x: POOLS[i].x + Math.sin(k * 2.4 + i * 2) * 60, y: POOLS[i].y + (i === 1 ? 1 : -1) * k * 26 }; };
/** Sable's lamp, once she has it lit: a bar of light walking the quay, every seven seconds. */
const beamX = (v: View): number => (v.v[4] > 0 ? ((v.v[4] % 7) / 7) * 1500 - 150 : -999);
/** v: [seconds gone, how far in she is, which prism is in the lamp (−1), seconds of dark, seconds since the lighthouse lit, prisms in all, then the light in each]. th: the prisms. */
export const lastLight: Script = {
  name: 'fill the prisms while there is a sun, spend them in the dark',
  finale: true,
  crew: 3,
  begin: (h) => { const n = many(h); h.v.push(0, 0, -1, 0, 0, n, ...Array<number>(n).fill(0)); for (let i = 0; i < n; i++) { const p = rackAt(i, n); h.th.push([p.x, p.y, T_GROUND, 0]); } h.tally(0, n); },
  tick: (h) => {
    const v = h.v, n = v[5], was = v[0]; v[0] += h.dt;
    if (!night(h)) {
      for (let i = 0; i < n; i++) { const q = h.th[i]; if (q[2] === T_CARRIED && v[V0 + i] < 1 && [0, 1, 2].some((k) => Math.hypot(poolAt(h, k).x - q[0], (poolAt(h, k).y - q[1]) * 1.3) < poolR(h) + 14)) { const b = v[V0 + i]; v[V0 + i] = Math.min(1, b + h.dt / 7.5); if (h.rnd() < h.dt * 2) h.sfx('crystal-chime', 0.3); if (v[V0 + i] >= 1) { h.sfx('prism', 0.8); h.shards(1); } } }
      h.tally(v.slice(V0, V0 + n).filter((k) => k > 0.95).length, n); h.timer(DUSK - v[0]); h.progress(v[0] / DUSK);
      if (was < DUSK - 14 && v[0] >= DUSK - 14) h.say('Look at that. It is touching the water. I had forgotten it was round.', 'Sable Merrow');
      if (v[0] < DUSK) return;
      h.fx('set'); h.sfx('dark-drain', 0.9); h.say('That is it. That is night. Put a light in the lamp at the end of the pier, or nobody will ever find us!', 'Sable Merrow'); for (let i = 0; i < 3; i++) h.summon(null); return;
    }
    // One in the lamp burns down, faster with the dead at it. The rest leak.
    const i = v[2], at = h.husks.filter((k) => dist(k, LAMP) < 62).length;
    for (let k = 0; k < n; k++) v[V0 + k] = Math.max(0, v[V0 + k] - h.dt / (k === i ? 19 / (1 + 0.35 * Math.min(2, at)) : 120));
    if (v[4] > 0) {
      const b0 = beamX(h); v[4] += h.dt; const b = beamX(h);
      if (b >= b0) h.th.forEach((q, k) => { if (k !== i && q[0] > b0 - 0.01 && q[0] <= b && q[1] < 580) { v[V0 + k] = Math.min(1, v[V0 + k] + 0.34); h.fx('catch', q[0], q[1]); } });
    } else if (v[0] > DUSK + 20) { v[4] = 0.01; h.sfx('light-beam', 0.9); h.say('Ha! Twenty-two years, and she lit first match! Hold your prisms up when the beam comes past!', 'Sable Merrow'); h.summon(isleHusk('light', 'censor')); }
    const lit = i >= 0 && v[V0 + i] > 0.01;
    if (lit) { const b = v[1]; v[1] = Math.min(1, v[1] + h.dt / SAIL); v[3] = 0; for (const [k, s] of [[0.1, 'I see you! One light! Keep it burning, I am coming to it!'], [0.55, 'Halfway! What have you done to the SKY? It is full of holes!'], [0.86, 'Rope ready! Do not let it go out NOW!']] as const) if (b < k && v[1] >= k) { h.say(s, 'The Evening Star'); if (k > 0.2) { h.summon(isleHusk('light', k > 0.6 ? 'usher' : 'clear')); for (let m = 0; m < 2; m++) h.summon(null); } } } else { v[3] += h.dt; if (v[3] > 6) v[1] = Math.max(0, v[1] - h.dt / 160); if (v[3] > 26) { h.lose('The pier went dark, and the ship went by.'); return; } }
    h.tally(v.slice(V0, V0 + n).filter((k) => k > 0.12).length, n); h.timer((1 - v[1]) * SAIL); h.progress(v[1]);
    if (v[1] >= 1) { h.sfx('train-horn', 0.8); h.done(); }
  },
  focus: (v, who, see) => {
    const c = v.carrying(who), n = v.v[5];
    if (c >= 0) { if (night(v)) see(20, LAMP.x, LAMP.y, 'Put it in the lamp', v.v[V0 + c], 70); see(21, RACK.x, RACK.y, 'Set it in the rack', v.v[V0 + c], 90); return; }
    v.th.forEach((q, i) => { if (q[2] === T_GROUND && i < n) see(i, q[0], q[1], v.v[V0 + i] > 0.95 ? 'Take the full prism' : 'Take the prism', v.v[V0 + i], 52); });
  },
  use: (h, key, p) => {
    if (!(p.tap || p.bot)) return; const v = h.v, c = h.carrying(p.id), n = v[5];
    if (key < 20) { if (c < 0) h.take(key, p.id); return; }
    if (c < 0) return;
    if (key === 21) { const s = rackAt(c, n); h.th[c] = [s.x, s.y, T_GROUND, 0]; h.sfx('ui-drop', 0.5); return; }
    const old = v[2]; if (old >= 0) { const s = rackAt(old, n); h.th[old] = [s.x, s.y, T_GROUND, 0]; } h.th[c] = [LAMP.x, LAMP.y, T_DELIVERED, 0]; v[2] = c; h.sfx('light-beam', 0.7); h.fx('catch', LAMP.x, LAMP.y - 60);
  },
  jobs: (h, p) => {
    const v = h.v, n = v[5], c = h.carrying(p.id), lit = (i: number) => v[V0 + i], lamp: Pt = { x: LAMP.x, y: LAMP.y - 30 }, rack = (i: number): Pt => ({ x: rackAt(i, n).x, y: RACK.y + 30 });
    if (!night(h)) {
      if (c >= 0) { if (lit(c) >= 1) { const s = rack(c); return [{ key: `rack${c}`, ...s, work: dist(p, s) < 24, near: 16 }]; } return [{ key: `fill${c}`, ...poolAt(h, c % 3), near: 16 }]; }
      return nearFirst(p, h.th.flatMap((q, i): Job[] => (q[2] === T_GROUND && lit(i) < 0.9 && v[0] < DUSK - 5 ? [{ key: `get${i}`, x: q[0], y: q[1] + 16, work: true, near: 22 }] : [])));
    }
    const on = v[2], low = on < 0 || lit(on) < 0.1;
    if (c >= 0) {
      if (lit(c) > 0.15 && (low || lit(on) < 0.4)) return [{ key: 'lamp', ...lamp, work: low && dist(p, lamp) < 34, near: 20 }];
      if (v[4] > 0 && lit(c) < 0.7) return [{ key: `beam${c}`, x: RACK.x - 80 + c * 52, y: 480, near: 24 }];
      const s = rack(c); return lit(c) > 0.15 ? [{ key: 'by', x: LAMP.x + 40, y: LAMP.y - 60, near: 26 }] : [{ key: `rack${c}`, ...s, work: dist(p, s) < 24, near: 16 }];
    }
    // One of us always has the next one ready.
    const best = h.th.flatMap((q, i) => (q[2] === T_GROUND && lit(i) > 0.15 ? [i] : [])).sort((a, b) => lit(b) - lit(a))[0];
    const ready = h.people.some((q) => { const k = h.carrying(q.id); return k >= 0 && lit(k) > 0.15; });
    return best !== undefined && !ready && (low || lit(on) < 0.55) ? [{ key: 'next', x: h.th[best][0], y: h.th[best][1] + 16, work: true, near: 22 }] : [];
  },
  anchor: (h) => (night(h) ? { x: 600, y: 520, r: 150 } : { x: 620, y: 420, r: 200 }),
  // Moths, the lot of them. They have never had to look for a light before.
  lure: (h, k) => { if (!night(h) || dist(k, h.nearest(k.x, k.y) ?? { x: 9e3, y: 0 }) < 150) return null; const i = h.v[2]; return i >= 0 && h.v[V0 + i] > 0.02 ? { x: LAMP.x, y: LAMP.y - 26 } : null; },
  speed: (v, who) => (who >= 0 && v.carrying(who) >= 0 ? 0.92 : 1),
  goal: (v) => { const i = v.v[2], c = v.carrying(v.mySlot); if (!night(v)) return c >= 0 ? (v.v[V0 + c] >= 1 ? 'Full. Set it in the rack and fill another' : 'Stand in the sun with it. Yes, IN it') : null; return i < 0 || v.v[V0 + i] <= 0.01 ? 'THE LAMP IS OUT. Put a prism in it!' : v.v[V0 + i] < 0.25 ? 'It is burning down. Bring the next one' : 'Keep the pier lamp lit until she is in'; },
  gauge: (v) => (night(v) ? { label: 'NIGHT', k: 1, color: 0x8a9aff } : { label: `SUNSET IN ${Math.ceil(DUSK - v.v[0])}s`, k: 1 - v.v[0] / DUSK, color: mixC(0xffd86a, 0xff4a2a, v.v[0] / DUSK), urgent: DUSK - v.v[0] < 8 }),
  dark: (v) => (night(v) ? Math.min(0.84, 0.34 + (v.v[0] - DUSK) * 0.25) : 0.36 * clamp01(v.v[0] / DUSK - 0.25)),
  lights: (v) => {
    const out = v.everyone().map((p) => ({ x: p.x, y: p.y, r: 92, a: 0.65 })), n = v.v[5];
    if (!night(v)) for (let i = 0; i < 3; i++) out.push({ ...poolAt(v, i), r: 150, a: 1 });
    v.th.forEach((q, i) => { const k = v.v[V0 + i] ?? 0; if (i < n && k > 0.01) out.push({ x: q[0], y: q[1] - 10, r: (i === v.v[2] ? 230 : 80) + 90 * k, a: 1 }); });
    out.push({ x: 1200 - 470 * v.v[1], y: 650, r: 130, a: 0.9 }); const b = beamX(v); if (b > -200) for (let y = 250; y < 600; y += 80) out.push({ x: b, y, r: 92, a: 1 });
    return out;
  },
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const n = v.v[5], dusk = clamp01(v.v[0] / DUSK), dark = night(v), mine = v.carrying(v.mySlot);
    // The sun, going down into the harbour, for the first time in twenty-two years.
    if (!dark) { const y = 600 + dusk * 96, c = mixC(0xffd86a, 0xff4a2a, dusk); g.fillStyle(mixC(0xffc06a, 0xc83a5a, dusk), 0.1 + 0.2 * dusk); g.fillRect(-20, -20, 1240, 840); for (const sx of [250, 960]) { void sx; } for (let i = 4; i > 0; i--) { g.fillStyle(c, 0.1); g.fillCircle(230, y, 42 + i * 17); } g.fillStyle(c, 1); g.fillCircle(230, y, 42); g.fillStyle(0xfff0c0, 0.8); g.fillCircle(224, y - 8, 27); for (let i = 0; i < 9; i++) { const w = 120 - i * 9 + Math.sin(t * 2 + i) * 14; g.fillStyle(i % 2 ? c : 0xffe0a0, 0.5); g.fillRect(230 - w / 2, 654 + i * 13, w, 5); } }
    for (let i = 0; i < 30; i++) { const x = ((i * 173 + t * 9) % 1260) - 30, y = 600 + ((i * 47) % 190); if (x > 535 && x < 665) continue; g.lineStyle(2, dark ? 0x8a9ad8 : 0xffe0b0, 0.3 + 0.2 * Math.sin(t * 1.7 + i)); g.beginPath(); g.arc(x, y, 13, Math.PI * 1.2, Math.PI * 1.8); g.strokePath(); }
    if (dark) for (let i = 0; i < 46; i++) { const k = clamp01((v.v[0] - DUSK) / 5); air.fillStyle(0xffffff, 0.75 * k * (0.5 + 0.5 * Math.sin(t * 2 + i * 1.7))); air.fillCircle((i * 197) % 1200, 24 + ((i * 89) % 170), 1.2 + (i % 4) * 0.6); }
    // Pools of what is left.
    if (!dark) for (let i = 0; i < 3; i++) { const q = poolAt(v, i), r = poolR(v), c = mixC(0xffe07a, 0xff7a3a, dusk); fillPts(g, wobble(q.x, q.y, r * 1.2, r * 0.92, t, i * 3, 0.03), c, 0.35); fillPts(g, wobble(q.x, q.y, r, r * 0.77, t, i * 3, 0.03), 0xfff2b0, 0.75); air.fillStyle(c, 0.13); air.fillTriangle(q.x - r, q.y, q.x + r, q.y, q.x - 330, -60); air.fillTriangle(q.x + r, q.y, q.x - 330, -60, q.x - 190, -60); for (let k = 0; k < 6; k++) { const u = (t * 0.35 + k / 6) % 1; air.fillStyle(0xfff6c8, 1 - u); air.fillCircle(q.x + Math.sin(k * 5 + t) * r * 0.7, q.y - u * 70, 2.4); } if (mine >= 0 && v.v[V0 + mine] < 1) { ring(q.x, q.y, r * 0.9, 0xffffff); arrow(q.x, q.y - 58 + Math.sin(t * 5 + i) * 5, Math.PI / 2, 0xffe07a); } }
    // The rack.
    g.fillStyle(0x0a0a14, 0.4); g.fillEllipse(RACK.x, RACK.y + 18, n * 46 + 40, 26); g.fillStyle(0x24140a, 1); g.fillRoundedRect(RACK.x - n * 23 - 10, RACK.y - 2, n * 46 + 20, 20, 6); g.fillStyle(0xa87440, 1); g.fillRoundedRect(RACK.x - n * 23 - 7, RACK.y + 1, n * 46 + 14, 13, 4); for (let i = 0; i < n; i++) { const s = rackAt(i, n); g.fillStyle(0x24140a, 1); g.fillEllipse(s.x, s.y + 6, 28, 10); }
    // The lamp at the end of the pier.
    const on = v.v[2], lk = on >= 0 ? v.v[V0 + on] : 0; g.fillStyle(0x0a0a14, 0.4); g.fillEllipse(LAMP.x, LAMP.y + 8, 66, 20); hi.fillStyle(0x16121c, 1); hi.fillRoundedRect(LAMP.x - 19, LAMP.y - 12, 38, 20, 5); hi.fillRect(LAMP.x - 7, LAMP.y - 62, 14, 54); hi.fillStyle(0x7a8498, 1); hi.fillRoundedRect(LAMP.x - 16, LAMP.y - 9, 32, 13, 4); hi.fillRect(LAMP.x - 4, LAMP.y - 60, 8, 50); hi.fillStyle(0x16121c, 1); hi.fillRoundedRect(LAMP.x - 25, LAMP.y - 112, 50, 54, 7); hi.fillStyle(lk > 0 ? 0xfff0b0 : 0x2a3048, 1); hi.fillRect(LAMP.x - 20, LAMP.y - 106, 40, 43); if (on >= 0) prism(hi, LAMP.x, LAMP.y - 84, lk, t, 0.92); hi.fillStyle(0x16121c, 1); for (const d of [-21, 19]) hi.fillRect(LAMP.x + d, LAMP.y - 108, 3, 48); hi.fillTriangle(LAMP.x - 31, LAMP.y - 109, LAMP.x + 31, LAMP.y - 109, LAMP.x, LAMP.y - 136); hi.fillStyle(0xc8963a, 1); hi.fillTriangle(LAMP.x - 24, LAMP.y - 112, LAMP.x + 24, LAMP.y - 112, LAMP.x, LAMP.y - 131);
    if (lk > 0) { for (let i = 5; i > 0; i--) { air.fillStyle(0xffe08a, 0.05); air.fillCircle(LAMP.x, LAMP.y - 84, i * 26 + Math.sin(t * 7) * 3); } for (let i = 0; i < 3; i++) moth(air, LAMP.x + Math.cos(t * 1.4 + i * 2.1) * (44 + i * 9), LAMP.y - 84 + Math.sin(t * 2 + i * 1.7) * 30, t * 13 + i, 0.9); }
    if (dark) { bar(LAMP.x, LAMP.y - 146, 66, lk, lk < 0.25 ? 0xff5a3a : 0xffe07a); if (lk < 0.25) { ring(LAMP.x, LAMP.y + 4, 44, 0xff6a4a); arrow(LAMP.x + 60, LAMP.y - 84, Math.PI, 0xff6a4a, 0.5 + 0.5 * Math.sin(t * 9)); } }
    v.th.forEach((q, i) => { if (i >= n || q[2] === T_DELIVERED) return; const k = v.v[V0 + i], up = q[2] === T_CARRIED, l = up ? air : hi; prism(l, q[0], q[1] - (up ? 54 : 12), k, t + i, up ? 1.1 : 1); if (up || k > 0) { l.fillStyle(0x14101c, 0.9); l.fillRoundedRect(q[0] - 17, q[1] - (up ? 82 : -14), 34, 7, 3); l.fillStyle(k >= 1 ? 0x8affb0 : 0xffd84a, 1); l.fillRect(q[0] - 15, q[1] - (up ? 80 : -16), 30 * k, 3.4); } if (!up && mine < 0 && (dark ? k > 0.15 && lk < 0.55 : k < 0.95)) ring(q[0], q[1] + 4, 24, 0xffd070); });
    // Eyes, wherever the light is not.
    if (dark) for (const k of v.husks) { if (v.th.some((q, i) => i < n && v.v[V0 + i] > 0.05 && Math.hypot(q[0] - k.x, q[1] - k.y) < (i === v.v[2] ? 200 : 80))) continue; for (const d of [-7, 7]) { air.fillStyle(0xffb03a, 0.25); air.fillCircle(k.x + d, k.y - 4, 7); air.fillStyle(0xffe0a0, 0.95); air.fillCircle(k.x + d, k.y - 4, 2.8); } }
    const b = beamX(v); if (b > -200) { for (const [w, a] of [[74, 0.1], [48, 0.12], [22, 0.16]] as const) { air.fillStyle(0xfff4c0, a); air.fillTriangle(b - w, 600, b + w, 600, 1330, -160); } fillPts(g, wobble(b, 420, 70, 170, t, 2, 0.02), 0xfff4c0, 0.32); }
    // The Evening Star, following the only light there is.
    star(hi, 1200 - 470 * v.v[1], 672 + Math.sin(t * 1.4) * 3, t, dark);
  },
  onFx: (kind, [x, y]) => kind === 'set' ? { ms: 1800, paint: ({ air }, k) => { air.fillStyle(0xff6a4a, 0.4 * (1 - k)); air.fillRect(-20, -20, 1240, 840); air.fillStyle(0x7affa0, 0.9 * Math.max(0, 1 - k * 3)); air.fillEllipse(230, 690, 260 * (1 - k), 9); } } : { ms: 600, paint: ({ air }, k) => spray(air, x, y - 14, k, 66, 14, 0xfff0a0) },
};
function prism(g: G, x: number, y: number, k: number, t: number, s: number): void {
  const c = mixC(0x7a9ab8, 0xffe07a, k); if (k > 0.02) for (let i = 3; i > 0; i--) { g.fillStyle(0xffe07a, 0.1 * k); g.fillCircle(x, y, (10 + i * 9) * s); }
  g.fillStyle(0x16121c, 1); g.fillTriangle(x - 17 * s, y + 13 * s, x + 17 * s, y + 13 * s, x, y - 20 * s); g.fillStyle(c, 1); g.fillTriangle(x - 12.5 * s, y + 10 * s, x + 12.5 * s, y + 10 * s, x, y - 14.5 * s); g.fillStyle(mixC(c, 0xffffff, 0.55), 1); g.fillTriangle(x - 10 * s, y + 9 * s, x - 1 * s, y + 9 * s, x - 0.5 * s, y - 11 * s);
  if (k > 0.5) for (let i = 0; i < 5; i++) { const a = -0.5 + i * 0.25 + Math.sin(t) * 0.1; g.lineStyle(2.4 * s, [0xff5a5a, 0xffb04a, 0xfff07a, 0x7affa0, 0x8aa0ff][i], 0.9); g.lineBetween(x + 9 * s, y + 1 * s, x + (9 + Math.cos(a) * 17) * s, y + (1 + Math.sin(a) * 17) * s); }
}
function star(g: G, x: number, y: number, t: number, dark: boolean): void {
  const d = (c: number) => mixC(c, 0x0a1230, dark ? 0.3 : 0), P = (c: number, p: [number, number][]) => fillPts(g, p.map(([a, b]) => ({ x: x + a, y: y + b })), d(c), 1);
  g.fillStyle(0xd8f0ff, 0.45); g.fillEllipse(x, y + 26, 190, 20); P(0x120c14, [[-92, -16], [96, -24], [72, 30], [-66, 30]]); P(0x3a4a8a, [[-86, -12], [89, -20], [68, 26], [-62, 26]]); P(0xf0e4c8, [[-85, -10], [88, -17], [85, -9], [-81, -2]]);
  for (const [m, h] of [[-34, 108], [26, 124]] as const) { P(0x120c14, [[m - 4, -h], [m + 4, -h], [m + 4, -12], [m - 4, -12]]); P(0x120c14, [[m - 32, -h + 6], [m + 26, -h + 6], [m + 40, -52], [m + 28, -20], [m - 34, -20]]); P(0xf4ecd8, [[m - 28, -h + 10], [m + 22, -h + 10], [m + 34, -52], [m + 24, -24], [m - 30, -24]]); P(0xd8ccb0, [[m - 29, -58], [m + 34, -52], [m + 24, -24], [m - 30, -24]]); }
  g.fillStyle(d(0x8a9aff), 1); for (let i = 0; i < 5; i++) { const a = i * 1.257 - 1.571; g.fillTriangle(x + 28 + Math.cos(a) * 15, y - 74 + Math.sin(a) * 15, x + 28 + Math.cos(a + 2.0) * 6, y - 74 + Math.sin(a + 2.0) * 6, x + 28 + Math.cos(a - 2.0) * 6, y - 74 + Math.sin(a - 2.0) * 6); }
  for (let i = -2; i <= 2; i++) { g.fillStyle(0xffe08a, 1); g.fillCircle(x + i * 26, y + 8, 4.2); } const f = Math.sin(t * 5) * 5; P(0xc83a5a, [[26, -124], [54, -118 + f], [26, -110]]);
}
