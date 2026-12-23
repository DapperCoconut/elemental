import { mixC, mulberry, stroke, type G } from '../../../../isles/art/IsleArt';
import type { NpcLook, Solid } from '../../../../isles/IslesTypes';
import { clamp01, dist, isleHusk, type Job, type Script, type View } from '../../JourneyScript';
import type { Pt, Rect } from '../../JourneyTypes';
import { handWheel, post, rope, spray } from '../kit';
import { callGust, gustAngle, gustK, nearFirst, puffs, untilGust, WARN } from './wind';

const KITE = isleHusk('air', 'kite'), BOOTS = isleHusk('air', 'boots');
export const BARNABY: NpcLook = { body: 0xe0a878, accent: 0xb8503a, hat: 'goggles', traits: ['pack', 'scarf'] };

// ── 10. The long drop ────────────────────────────────────────────────

export const LIFT: Rect = { x: 220, y: 190, w: 760, h: 440 };
export const liftWalls: Solid[] = [{ kind: 'rect', x: 0, y: 0, w: 1200, h: LIFT.y }, { kind: 'rect', x: 0, y: LIFT.y + LIFT.h, w: 1200, h: 800 - LIFT.y - LIFT.h }, { kind: 'rect', x: 0, y: 0, w: LIFT.x, h: 800 }, { kind: 'rect', x: LIFT.x + LIFT.w, y: 0, w: 1200 - LIFT.x - LIFT.w, h: 800 }];
const BRAKES: Pt[] = [{ x: 292, y: 262 }, { x: 908, y: 262 }, { x: 292, y: 574 }, { x: 908, y: 574 }];
/** Where the old props stick out into the shaft, 0 top to 1 bottom. */
const PROPS = [0.13, 0.26, 0.39, 0.55, 0.69, 0.8, 0.91], SAFE = 0.78, LOOK = 5;
const gripped = (v: View, i: number): boolean => v.v[3 + i] > 0;
const nextProp = (v: View): number => PROPS.find((q) => q > v.v[0]) ?? 2;
/** Seconds to the next prop at this rate. */
const eta = (v: View): number => ((nextProp(v) - v.v[0]) * 50) / Math.max(0.3, v.v[1]);
/** v: [how far down 0–1, speed (1 is brisk), the cable 0–1, four brakes: seconds they are still gripping, four heats 0–1 (over 1: burning, counts down to 1), which one has come off (−1 none)]. */
export const lift: Script = {
  name: 'brake the falling lift past the broken props',
  crew: 3,
  begin: (h) => { h.v.push(0, 0.5, 1, 0, 0, 0, 0, 0, 0, 0, 0, -1); },
  tick: (h) => {
    const v = h.v, alone = h.party === 1; let on = 0;
    for (let i = 0; i < 4; i++) {
      const by = v[7 + i] < 1 && v[11] !== i ? h.people.find((p) => p.hold && dist(p, BRAKES[i]) < 64) : undefined;
      if (by) v[3 + i] = alone ? 4.5 : 0.3; else v[3 + i] = Math.max(0, v[3 + i] - h.dt);
      if (v[7 + i] >= 1) { v[7 + i] += h.dt; v[3 + i] = 0; if (v[7 + i] > 5) { v[7 + i] = 0.45; h.sfx('sizzle', 0.4); } continue; }
      v[7 + i] = Math.max(0, v[7 + i] + (gripped(h, i) ? h.dt * 0.085 * (0.6 + v[1]) : -h.dt * 0.13));
      if (gripped(h, i)) on++;
      if (v[7 + i] >= 1) { v[7 + i] = 1; h.sfx('flame-burst', 0.6); h.fx('hot', BRAKES[i].x, BRAKES[i].y); h.say('That brake is on FIRE. Leave it be a minute. Use another one!'); }
    }
    const want = Math.max(0.2, 1.62 - on * (alone ? 0.95 : v[11] >= 0 ? 0.54 : 0.44)); v[1] += (want - v[1]) * Math.min(1, h.dt * (want < v[1] ? 1.15 : 0.55));
    const was = v[0]; v[0] = Math.min(1, v[0] + (h.dt * v[1]) / 50);
    // Too fast for too long, and the drum starts to eat the cable.
    if (v[1] > 1.42) { v[2] -= h.dt * 0.018; if (h.rnd() < h.dt * 3) h.sfx('chain', 0.3); }
    const prop = PROPS.find((q) => q > was && q <= v[0]);
    if (prop !== undefined) {
      if (v[1] > SAFE) { const bad = clamp01((v[1] - SAFE) / 0.7); v[2] -= 0.13 + 0.12 * bad; h.sfx('quake', 1); h.sfx('explosion-small', 0.7); h.fx('smash', 600, 400); for (const p of h.people) { h.hurt(p.id, 16 + 16 * bad); h.shove(p.id, (h.rnd() - 0.5) * 700, (h.rnd() - 0.5) * 500); } for (const k of h.husks) k.takeForeignDamage(120); h.say(['TOO FAST! Brakes BEFORE the prop!', 'That was the good railing. All hands on the brakes next time!'][Math.floor(h.rnd() * 2)]); v[1] = 0.5; }
      else { h.sfx('whoosh', 0.6); h.fx('past', 600, 400); h.shards(1); h.summon(null); }
    }
    if (was < 0.47 && v[0] >= 0.47) { const i = h.rnd() < 0.5 ? 1 : 2; v[11] = i; v[3 + i] = 0; h.sfx('snap-back', 1); h.sfx('quake', 0.7); h.fx('off', BRAKES[i].x, BRAKES[i].y); h.say('A brake has come off in my HAND! Three left. Lean on them!', 'Barnaby Tuft'); h.summon(KITE); h.summon(KITE); }
    h.progress(v[0]);
    if (v[2] <= 0) { h.lose('The cable let go. The lift did not stop to ask.'); return; }
    if (v[0] >= 1) { h.sfx('stone-slam', 1); h.done(); }
  },
  focus: (v, _who, see) => BRAKES.forEach((b, i) => { if (v.v[11] === i) return; if (v.v[7 + i] >= 1) see(10 + i, b.x, b.y, 'Too hot to touch', 0, 60); else see(i, b.x, b.y, 'Lean on the brake', v.v[7 + i], 66); }),
  use: () => { /* `tick` counts whoever is leaning */ },
  jobs: (h, p) => {
    const v = h.v, s = eta(h), fast = v[1] > 1.46, need = s < 4.6 && nextProp(h) < 2, alone = h.party === 1, all = BRAKES.map((b, i) => ({ b, i })).filter((q) => v[11] !== q.i && v[7 + q.i] < 1);
    if (!need && !fast) return [];
    const on = all.filter((q) => gripped(h, q.i)).length; if (alone && on >= 1 && v[3 + (all.find((q) => gripped(h, q.i))?.i ?? 0)] > Math.min(4, s + 0.3)) return [];
    if (!need) { if (on && !all.some((q) => dist(q.b, p) < 64 && p.hold)) return []; const q = all.filter((o) => v[7 + o.i] < 0.5).sort((x, y) => dist(x.b, p) - dist(y.b, p))[0]; return q ? [{ key: 'ease', x: q.b.x + (q.b.x < 600 ? 22 : -22), y: q.b.y + 14, work: true, near: 34 }] : []; }
    return nearFirst(p, all.filter((q) => v[7 + q.i] < 0.9).map(({ b, i }): Job => ({ key: `brake${i}`, x: b.x + (b.x < 600 ? 22 : -22), y: b.y + 14, work: true, near: 34 })));
  },
  anchor: () => ({ x: 600, y: 410, r: 190 }),
  drift: (v, x, y, who) => { const i = v.v[11]; if (i < 0 || (who >= 0 && BRAKES.some((b) => Math.hypot(x - b.x, y - b.y) < 64))) return null; const b = BRAKES[i]; return { x: Math.sign(b.x - 600) * 20, y: Math.sign(b.y - 418) * 12 }; },
  goal: (v) => { const s = eta(v); return nextProp(v) > 1 ? 'Nearly down. Ease her in' : s < LOOK ? (v.v[1] > SAFE ? 'PROP COMING! ALL HANDS ON THE BRAKES!' : 'Slow enough. Hold it there…') : v.v[1] > 1.42 ? 'Too fast, it is chewing the cable. Touch a brake' : 'Clear run. Let her drop, let the brakes cool'; },
  gauge: (v) => { const s = eta(v), k = v.v[1] / 1.65, soon = s < LOOK && nextProp(v) < 2; return { label: soon ? `PROP IN ${Math.max(1, Math.ceil(s))}s` : 'SPEED', k, color: v.v[1] <= SAFE ? 0x8ae0a0 : soon ? 0xff5a4a : v.v[1] > 1.42 ? 0xffa04a : 0xb8e4ff, urgent: soon && v.v[1] > SAFE }; },
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const [down, sp, cable] = v.v, px = down * 9000, s = eta(v), soon = s < LOOK && nextProp(v) < 2, off = v.v[11], jig = sp > 1.3 ? Math.sin(t * 50) * 1.6 : 0;
    // The rock going up past, both sides, and the gap in front and behind.
    for (const side of [0, 1]) for (let i = 0; i < 8; i++) {
      const y = 860 - ((((i * 118 + px) % 944) + 944) % 944), r = mulberry(i * 13 + side * 7 + 3), w = 86 + r() * 58, x = side ? 1200 - w : 0; g.fillStyle(0x1a161c, 1); g.fillRoundedRect(side ? x - 5 : -20, y - 5, w + 25, 128, 16); g.fillStyle(mixC(0x6a5e68, 0x8a7a80, r()), 1); g.fillRoundedRect(side ? x : -20, y, w + 20, 118, 14); g.fillStyle(0xa89a9c, 0.6); g.fillRoundedRect(side ? x + 6 : 4, y + 5, w - 14, 12, 6); g.lineStyle(3, 0x3a3038, 0.8); g.lineBetween(side ? x + 20 : 14, y + 40, side ? x + 52 : 56, y + 74);
      if (i % 3 === 0) { const lx = side ? x - 10 : w + 8; g.fillStyle(0x1a161c, 1); g.fillRect(lx - (side ? 0 : 14), y + 48, 16, 7); g.fillStyle(0x1a161c, 1); g.fillRoundedRect(lx - 9, y + 50, 18, 24, 5); g.fillStyle(0xffd88a, 1); g.fillRoundedRect(lx - 6, y + 54, 12, 16, 3); air.fillStyle(0xffd88a, 0.11); air.fillCircle(lx, y + 62, 46); }
      if (i % 4 === 1) { g.fillStyle(0x4a7a4a, 1); for (let n = 0; n < 4; n++) g.fillEllipse((side ? x + 8 : w - 6) + (n - 1.5) * 11, y + 90 + (n % 2) * 6, 22, 11); }
    }
    for (const x of [176, 1024]) { g.fillStyle(0x1a161c, 1); g.fillRect(x - 9, -20, 18, 860); g.fillStyle(0x6a7484, 1); g.fillRect(x - 5, -20, 10, 860); for (let i = 0; i < 12; i++) { const y = 820 - ((((i * 80 + px) % 960) + 960) % 960); g.fillStyle(0x3a424e, 1); g.fillRect(x - 9, y, 18, 9); } }
    for (let i = 0; i < 16 * Math.min(1.5, sp); i++) { const u = (t * sp * 1.1 + i * 0.123) % 1, x = i % 2 ? 158 - (i * 13) % 40 : 1042 + (i * 17) % 40; g.lineStyle(2.5, 0xffffff, 0.35 * Math.max(0, sp - 0.5)); g.lineBetween(x, 780 - u * 760, x, 780 - u * 760 + 60 * sp); }
    // The next prop: an old beam, right across, with a lamp on it if anybody remembered.
    const q = nextProp(v); if (q < 2 && s < LOOK + 1) { const y = 400 + (q - down) * 50 * 105; for (const [x, w] of [[-20, 232], [988, 232]]) { if (y > 860) break; hi.fillStyle(0x140e0a, 1); hi.fillRect(x, y - 20, w, 40); hi.fillStyle(0x8a5a30, 1); hi.fillRect(x, y - 16, w, 32); hi.fillStyle(0xc08a50, 1); hi.fillRect(x, y - 16, w, 7); for (let n = 0; n < 6; n++) { hi.fillStyle(n % 2 ? 0x1a1410 : 0xffc83a, 1); hi.fillRect(x + (x < 0 ? w - 60 : 0) + n * 10, y - 4, 10, 14); } } }
    if (soon) for (const x of [600]) { const c = sp > SAFE ? 0xff5a4a : 0x8affb0, k = 0.5 + 0.5 * Math.sin(t * 12); hi.fillStyle(0x140e0a, 1); hi.fillRoundedRect(x - 52, 196, 104, 38, 9); hi.fillStyle(mixC(0x2a1a18, c, k), 1); hi.fillRoundedRect(x - 47, 201, 94, 28, 7); for (let i = 0; i < 5; i++) { hi.fillStyle(i < Math.ceil(s) ? 0xffffff : 0x3a2a28, 1); hi.fillCircle(x - 34 + i * 17, 215, 5); } }
    // Cable, coming down to a ring over the deck.
    for (const [w, c] of [[13, 0x140e0a], [8, 0x8a94a4], [3, 0xd8e0ea]] as const) { air.lineStyle(w, c, 0.92); air.lineBetween(600 + jig, -20, 600, 118); } for (let i = 0; i < 9; i++) { const y = 110 - ((i * 16 + px * 0.5) % 140); air.lineStyle(2, 0x3a424e, 1); air.lineBetween(595, y, 605, y + 7); } for (let i = 0; i < (1 - cable) * 14; i++) { const y = 14 + ((i * 31) % 92); air.lineStyle(2, 0xd8e0ea, 1); air.lineBetween(603, y, 614 + (i % 3) * 5, y + (i % 2 ? 9 : -9)); }
    for (const [cx, cy] of [[LIFT.x + 14, LIFT.y + 14], [LIFT.x + LIFT.w - 14, LIFT.y + 14]]) { air.lineStyle(7, 0x140e0a, 0.8); air.lineBetween(600, 118, cx, cy); air.lineStyle(3.5, 0x9aa4b4, 0.9); air.lineBetween(600, 118, cx, cy); } air.lineStyle(9, 0x140e0a, 1); air.strokeCircle(600, 122, 12); air.lineStyle(5, 0xc8d0dc, 1); air.strokeCircle(600, 122, 12); bar(600, 156, 130, cable, cable < 0.4 ? 0xff5a4a : 0xc8d0dc);
    BRAKES.forEach((b, i) => {
      const heat = v.v[7 + i], fire = heat >= 1, on = gripped(v, i), sd = b.x < 600 ? 1 : -1;
      if (off === i) { g.fillStyle(0x080608, 0.6); g.fillEllipse(b.x, b.y + 6, 60, 24); g.lineStyle(7, 0x140e0a, 1); g.lineBetween(b.x - 18, b.y + 6, b.x + 6, b.y - 10); g.lineStyle(4, 0x7a7068, 1); g.lineBetween(b.x - 18, b.y + 6, b.x + 6, b.y - 10); for (let n = 0; n < 2; n++) { const u = (t * 2 + n / 2) % 1; hi.fillStyle(0xffd08a, 1 - u); hi.fillCircle(b.x + u * 24 * sd, b.y - u * 22, 3 * (1 - u)); } return; }
      const c = mixC(0x7a8494, 0xff5a1a, clamp01(fire ? 1 : heat)); g.fillStyle(0x080608, 0.5); g.fillEllipse(b.x, b.y + 12, 76, 26); g.fillStyle(0x140e0a, 1); g.fillCircle(b.x - sd * 12, b.y - 6, 27); g.fillStyle(c, 1); g.fillCircle(b.x - sd * 12, b.y - 6, 23); g.fillStyle(mixC(c, 0x000000, 0.4), 1); g.fillCircle(b.x - sd * 12, b.y - 6, 11); for (let n = 0; n < 5; n++) { const a = px * 0.03 * (on ? 0.4 : 1) + n * 1.257; g.fillStyle(0x140e0a, 1); g.fillCircle(b.x - sd * 12 + Math.cos(a) * 17, b.y - 6 + Math.sin(a) * 17, 3); }
      const la = on ? 0.15 : -0.75, lx = b.x + sd * Math.cos(la) * 40, ly = b.y - 6 + Math.sin(la) * 40; for (const [w, k] of [[12, 0x140e0a], [7, 0xb8763a]] as const) { hi.lineStyle(w, k, 1); hi.lineBetween(b.x - sd * 8, b.y - 6, lx, ly); } hi.fillStyle(0x140e0a, 1); hi.fillCircle(lx, ly, 9); hi.fillStyle(on ? 0x8affb0 : 0xe04a3a, 1); hi.fillCircle(lx, ly, 6.5);
      if (on) for (let n = 0; n < 5; n++) { const u = (t * 3 + n / 5) % 1; hi.fillStyle(n % 2 ? 0xffe08a : 0xff9a3a, 1 - u); hi.fillCircle(b.x - sd * 30 - sd * u * 26, b.y - 14 - u * (18 + n * 6), 3.4 * (1 - u)); }
      if (fire) for (let n = 0; n < 4; n++) { const h = 26 + Math.sin(t * 11 + n) * 8; hi.fillStyle(n % 2 ? 0xffb03a : 0xe8481a, 0.9); hi.fillTriangle(b.x - sd * 12 - 16 + n * 9, b.y, b.x - sd * 12 - 2 + n * 9, b.y, b.x - sd * 12 - 9 + n * 9 + Math.sin(t * 8 + n) * 4, b.y - h); }
      if (heat > 0.05 && !fire) bar(b.x, b.y - 48, 52, heat, heat > 0.7 ? 0xff6a3a : 0xffc85a);
      if (soon && sp > SAFE && !fire && !on) { ring(b.x, b.y + 8, 42, 0xffd070); arrow(b.x, b.y - 66 + Math.sin(t * 9) * 6, Math.PI / 2, 0xffd070); }
    });
    if (v.st.dn) { g.fillStyle(0x140e0a, 1); g.fillRect(546, LIFT.y + LIFT.h - 8, 108, 180); for (let y = LIFT.y + LIFT.h - 6; y < 800; y += 15) { g.fillStyle(y % 2 ? 0x9a7248 : 0x8a6440, 1); g.fillRect(550, y, 100, 13); } }
  },
  onFx: (kind, [x, y]) => (kind === 'smash' ? { ms: 700, paint: ({ air }, k) => { for (let i = 0; i < 26; i++) { const l = i % 2 ? 1 : -1, u = k * (0.6 + (i % 5) / 7), px = 600 + l * (400 - u * 300), py = 180 + ((i * 67) % 440) - Math.sin(u * 3.1) * 80; air.fillStyle(0x140e0a, 1 - k); air.fillRect(px - 13, py - 4, 26, 9); air.fillStyle(0xb8804a, 1 - k); air.fillRect(px - 11, py - 2, 22, 5); } } }
    : kind === 'past' ? { ms: 400, paint: ({ air }, k) => { air.lineStyle(6 * (1 - k), 0x8affb0, 0.8 * (1 - k)); air.strokeRoundedRect(LIFT.x - 10 * k, LIFT.y - 10 * k, LIFT.w + 20 * k, LIFT.h + 20 * k, 14); } } : { ms: 600, paint: ({ hi }, k) => { spray(hi, x, y, k, 90, 16, 0xffb04a); puffs(hi, x, y, k, 60, 8, 0x4a4048); } }),
};
/** Painted once: the shaft, and the great cargo cage in it. */
export function shaftRoom(g: G): void {
  g.fillStyle(0x241e2a, 1); g.fillRect(-20, -20, 1240, 860); const r = mulberry(77); for (let i = 0; i < 90; i++) { g.fillStyle(mixC(0x2a2430, 0x3c3440, r()), 0.9); g.fillEllipse(r() * 1200, r() * 800, 40 + r() * 110, 22 + r() * 50); }
  const { x, y, w, h } = LIFT; g.fillStyle(0x0c080a, 0.7); g.fillRoundedRect(x - 18, y - 4, w + 36, h + 52, 14); g.fillStyle(0x140e0a, 1); g.fillRoundedRect(x - 15, y - 15, w + 30, h + 44, 10); g.fillStyle(0x5a4028, 1); g.fillRect(x - 9, y + h, w + 18, 22); g.fillStyle(0x8a94a4, 1); for (let i = 0; i < 24; i++) g.fillCircle(x + 6 + i * 32.6, y + h + 12, 4);
  for (let i = 0; i < 11; i++) { const yy = y + i * (h / 11), c = mixC(0x8a6238, 0xa87a48, r()); g.fillStyle(0x3a2818, 1); g.fillRect(x, yy, w, h / 11 + 1); g.fillStyle(c, 1); g.fillRect(x, yy + 2, w, h / 11 - 3); g.fillStyle(mixC(c, 0xffffff, 0.18), 1); g.fillRect(x, yy + 2, w, 4); let s = x + r() * 130; while (s < x + w - 20) { g.fillStyle(0x3a2818, 1); g.fillRect(s, yy, 3, h / 11); g.fillStyle(0x2a1c10, 0.9); g.fillCircle(s - 8, yy + 12, 2.2); g.fillCircle(s + 10, yy + 12, 2.2); s += 110 + r() * 130; } for (let n = 0; n < 9; n++) { g.lineStyle(1.5, 0x5a3c20, 0.55); const q = x + r() * (w - 70), v = yy + 9 + r() * 25; g.lineBetween(q, v, q + 24 + r() * 50, v + 1); } }
  // The Queen's tariff, painted on the boards: how much of you is freight.
  g.lineStyle(6, 0xe8d8b0, 0.4); g.strokeCircle(600, 410, 82); g.lineStyle(3, 0xe8d8b0, 0.4); g.strokeCircle(600, 410, 70); g.fillStyle(0xe8d8b0, 0.32); g.fillTriangle(600, 356, 574, 426, 626, 426); g.fillRect(560, 432, 80, 11);
  for (const [a, b, c, d] of [[x - 12, y - 12, w + 24, 13], [x - 12, y, 13, h], [x + w - 1, y, 13, h]]) { g.fillStyle(0x140e0a, 1); g.fillRect(a - 2, b - 2, c + 4, d + 4); g.fillStyle(0x6a7484, 1); g.fillRect(a, b, c, d); } for (let i = 0; i <= 12; i++) { const q = x + (i * w) / 12; g.fillStyle(0x140e0a, 1); g.fillRect(q - 4, y - 36, 8, 34); g.fillStyle(0x9aa4b4, 1); g.fillRect(q - 2, y - 34, 4, 30); } g.fillStyle(0x140e0a, 1); g.fillRect(x - 10, y - 41, w + 20, 10); g.fillStyle(0xb8c2d0, 1); g.fillRect(x - 8, y - 39, w + 16, 5);
  for (const [cx, cy, s] of [[470, 238, 1], [520, 226, 0.7], [700, 590, 0.9]]) { g.fillStyle(0x0c080a, 0.4); g.fillEllipse(cx, cy + 14 * s, 58 * s, 16 * s); g.fillStyle(0x140e0a, 1); g.fillRoundedRect(cx - 24 * s, cy - 20 * s, 48 * s, 36 * s, 10); g.fillStyle(0xb89a6a, 1); g.fillRoundedRect(cx - 21 * s, cy - 17 * s, 42 * s, 30 * s, 9); g.lineStyle(2.5, 0x6a4a28, 1); g.lineBetween(cx, cy - 17 * s, cx, cy + 13 * s); g.lineBetween(cx - 21 * s, cy, cx + 21 * s, cy); }
}

// ── 11. The *Needle's Eye* ───────────────────────────────────────────

const BASKET: Pt = { x: 600, y: 410 }, BURNER: Pt = { x: 560, y: 452 }, PUMP: Pt = { x: 648, y: 450 };
const PEGS: Pt[] = [{ x: 390, y: 312 }, { x: 800, y: 322 }, { x: 300, y: 500 }, { x: 812, y: 470 }, { x: 460, y: 610 }, { x: 730, y: 610 }];
/** Six lines are a lot of lines, for two. */
const few = (h: { party: number }): number => [0.45, 0.45, 0.45, 0.75, 0.9][h.party] ?? 0.9;
const loose = (v: View): number => PEGS.filter((_, i) => v.v[1 + i] <= 0).length;
const cutBit = (v: View, i: number): boolean => !!(v.v[9] & (1 << i));
const pull = (v: View, i: number): number => { const a = gustAngle(v), d = { x: BASKET.x - PEGS[i].x, y: BASKET.y - PEGS[i].y }, l = Math.hypot(d.x, d.y); return Math.max(0, (d.x * Math.cos(a) + d.y * Math.sin(a)) / l) * gustK(v); };
/** v: [how full 0–1, six lines: how sound 0–1 (0 = parted), burner lit (s), cutting: 0 no / 1 yes, lines cut (bits), seconds left to cut the rest (−1 not started), six axes or splices under way 0–1, seconds she can hang on with half her lines gone, what Barnaby has said]. */
export const balloon: Script = {
  name: 'fill the balloon, hold her down, then cut every line at once',
  finale: true, crew: 3,
  begin: (h) => { h.v.push(0, 1, 1, 1, 1, 1, 1, 0, 0, 0, -1, 0, 0, 0, 0, 0, 0, 9, 0); },
  tick: (h) => {
    const v = h.v, alone = h.party === 1, held = (p: Pt): boolean => h.people.some((q) => q.hold && dist(q, p) < 60);
    v[7] = held(BURNER) ? (alone ? 15 : h.party === 2 ? 8 : 0.4) : Math.max(0, v[7] - h.dt);
    const squeeze = held(PUMP), was = v[0];
    if (!v[8]) {
      v[0] = clamp01(v[0] + (v[7] > 0 ? h.dt / (alone ? 84 : 122) : -h.dt / 260) * (squeeze && v[7] > 0 ? 1.35 : 1));
      if (v[7] > 0 && h.rnd() < h.dt * 0.9) h.sfx('flame-burst', 0.16);
      // She wants to be off. The fuller, the more so.
      for (let i = 0; i < 6; i++) {
        const kept = h.people.some((p) => p.hold && dist(p, PEGS[i]) < 62), eaten = h.husks.some((k) => k.variant.id === KITE && dist(k, PEGS[i]) < 52);
        if (v[1 + i] > 0 && !kept) { v[1 + i] -= h.dt * ((0.007 + 0.013 * v[0] + pull(h, i) * 0.075 * (0.35 + v[0])) * few(h) + (eaten ? 0.075 * few(h) : 0)); if (v[1 + i] <= 0) { v[1 + i] = 0; v[11 + i] = 0; h.sfx('snap-back', 1); h.fx('part', PEGS[i].x, PEGS[i].y); h.say(loose(h) >= 3 ? 'She is GOING! Get those lines, she is GOING!' : 'A line has parted! Somebody catch the end of it!', 'Barnaby Tuft'); } }
      }
      const gone = loose(h); if (gone >= 3) { v[17] -= h.dt; if (h.rnd() < h.dt * 2) h.sfx('stretch', 0.6); if (v[17] <= 0) { h.lose('She tore loose, and went up without anybody.'); return; } } else v[17] = Math.min(9, v[17] + h.dt * 0.5);
      if (was < 0.22 && v[0] >= 0.22) { h.say('Look at her stand up! Mind the lines. Every gust, the windward ones take the strain.', 'Barnaby Tuft'); h.summon(KITE); h.summon(KITE); }
      if (was < 0.5 && v[0] >= 0.5) { h.say('Half full! …Old Needle says there is weather coming. Old Needle is always right, the little beast.', 'Barnaby Tuft'); callGust(h, gustAngle(h) + Math.PI); h.summon(BOOTS); h.summon(KITE); h.summon(KITE); h.sfx('tornado', 0.6); }
      if (was < 0.78 && v[0] >= 0.78) { h.say('Nearly! She is lifting the ballast! Hold her, HOLD her!', 'Barnaby Tuft'); h.summon(KITE); h.summon(null); h.summon(null); }
      h.progress(v[0] * 0.88);
      if (v[0] >= 1) { v[8] = 1; v[10] = -1; for (let i = 0; i < 6; i++) { v[11 + i] = 0; if (v[1 + i] <= 0) v[9] |= 1 << i; } h.sfx('train-horn', 0.7); h.say(alone ? 'She is FULL! Cut the lines, all of them, quick as you can!' : 'She is FULL! A line each! Cut them ALL AT ONCE or she will tip us out!', 'Barnaby Tuft'); h.summon(null); h.summon(null); }
      return;
    }
    const n = PEGS.filter((_, i) => cutBit(h, i)).length;
    if (v[10] > 0) {
      v[10] -= h.dt; h.timer(Math.max(0, v[10]));
      if (v[10] <= 0 && n < 6) { // Hung up by the ones that are left.
        v[10] = -1; v[9] = 0; h.timer(-1); for (let i = 0; i < 6; i++) v[11 + i] = 0; h.sfx('quake', 0.9); h.fx('tip', BASKET.x, BASKET.y); for (const p of h.people) if (dist(p, BASKET) < 260) { h.hurt(p.id, 18); h.shove(p.id, (p.x < 600 ? -1 : 1) * 460, 260); } h.say('She has swung round and caught! Tie her off, breathe, and again. TOGETHER this time!', 'Barnaby Tuft');
      }
    }
    h.progress(0.88 + 0.02 * n); h.tally(n, 6);
    if (n >= 6) { h.timer(-1); h.sfx('victory', 0.7); h.sfx('gust', 1); h.done(); }
  },
  focus: (v, _who, see) => {
    if (v.v[8]) { PEGS.forEach((p, i) => { if (!cutBit(v, i)) see(20 + i, p.x, p.y, 'CUT IT', v.v[11 + i], 66); }); return; }
    see(0, BURNER.x, BURNER.y, 'Keep the burner roaring', v.v[0], 46); see(1, PUMP.x, PUMP.y, 'Squeeze the bellows: she fills faster', 0, 44);
    PEGS.forEach((p, i) => { const s = v.v[1 + i]; if (s <= 0) see(10 + i, p.x, p.y, 'Catch the line and splice it', v.v[11 + i], 66); else if (s < 0.93) see(10 + i, p.x, p.y, 'Take a fresh turn round the peg', s, 62); });
  },
  use: (h, key, p) => {
    const v = h.v, i = key >= 20 ? key - 20 : key - 10; if (key < 10) return;
    if (key >= 20) { if (cutBit(h, i)) return; v[11 + i] += (h.dt / 1.1) * p.rate; if (v[11 + i] >= 1) { v[9] |= 1 << i; h.sfx('slash', 0.9); h.fx('cut', PEGS[i].x, PEGS[i].y); if (v[10] < 0) { v[10] = h.party === 1 ? 24 : h.party === 2 ? 14 : 9; h.say('First one is away! NOW, the rest, NOW!', 'Barnaby Tuft'); } } return; }
    if (v[1 + i] > 0) { v[1 + i] = Math.min(1, v[1 + i] + (h.dt / (h.party < 3 ? 1.2 : 2)) * p.rate); if (h.rnd() < h.dt * 2) h.sfx('stretch', 0.25); return; }
    v[11 + i] += (h.dt / 2) * p.rate; if (v[11 + i] >= 1) { v[11 + i] = 0; v[1 + i] = 0.7; h.sfx('grapple', 0.8); h.fx('tied', PEGS[i].x, PEGS[i].y); }
  },
  jobs: (h, p) => {
    const v = h.v, out: Job[] = [], at = (i: number, d = 26): Pt => ({ x: PEGS[i].x + (PEGS[i].x < 600 ? d : -d), y: PEGS[i].y + 10 });
    if (v[8]) {
      const left = PEGS.map((_, i) => i).filter((i) => !cutBit(h, i)).sort((a, b) => dist(PEGS[a], p) - dist(PEGS[b], p)), human = h.people.some((q) => !q.bot);
      // Bots stand ready at a peg, and wait for somebody to say go.
      return left.map((i): Job => ({ key: `cut${i}`, ...at(i), work: !p.bot || v[10] > 0 || !human, near: 32, all: true }));
    }
    const lit = h.people.some((q) => q.id !== p.id && q.hold && dist(q, BURNER) < 56), fire: Job = { key: 'burn', x: BURNER.x, y: BURNER.y + 16, work: true, near: 22 };
    const poor = PEGS.map((_, i) => ({ i, s: v[1 + i] })).filter((q) => q.s < (dist(p, PEGS[q.i]) < 64 && p.hold ? 0.96 : h.party === 1 ? 0.42 : 0.6)).sort((a, b) => a.s - b.s);
    if (h.party === 2 && !p.bot && v[7] < (dist(p, BURNER) < 56 ? 7.6 : 2.5)) return [fire];
    if (h.party === 2 && v[7] > 1 && poor.length) return poor.map((q): Job => ({ key: `peg${q.i}`, ...at(q.i), work: true, near: 32 }));
    if (h.party === 1) { if (poor.some((q) => q.s < 0.3) || (v[7] > 3 && poor.length && !(dist(p, BURNER) < 56 && v[7] < 14.5))) { const q = poor[0]; return [{ key: `peg${q.i}`, ...at(q.i), work: true, near: 32 }]; } return v[7] < 5 || dist(p, BURNER) < 60 ? [fire] : []; }
    if (poor.some((q) => q.s <= 0)) out.push(...poor.filter((q) => q.s <= 0).map((q): Job => ({ key: `peg${q.i}`, ...at(q.i), work: true, near: 32 })));
    if (!lit) { if (p.bot || h.people.filter((q) => q.bot).length === 0 || dist(p, BURNER) < 200) out.unshift(fire); else out.push(fire); }
    out.push(...poor.filter((q) => q.s > 0).map((q): Job => ({ key: `peg${q.i}`, ...at(q.i), work: true, near: 32 })), { key: 'pump', x: PUMP.x, y: PUMP.y + 16, work: true, near: 22 });
    return out;
  },
  // Whoever is under a kite wants the ropes, not you.
  lure: (h, k) => { if (k.variant.id !== KITE || h.v[8] || h.nearest(k.x, k.y, 86)) return null; const i = PEGS.map((q, n) => ({ n, d: dist(q, k) })).filter((q) => h.v[1 + q.n] > 0).sort((a, b) => a.d - b.d)[0]; return i ? { x: PEGS[i.n].x, y: PEGS[i.n].y + 14 } : null; },
  anchor: () => ({ x: 600, y: 460, r: 260 }),
  drift: (v, x, y, who) => { const k = gustK(v); if (!k || who < 0 || ![...PEGS, BURNER, PUMP].some((q) => Math.hypot(q.x - x, q.y - y) < 58)) return null; const a = gustAngle(v); return { x: -Math.cos(a) * k * 100, y: -Math.sin(a) * k * 100 }; },
  goal: (v) => { const n = loose(v); if (v.v[8]) return v.v[10] > 0 ? 'CUT THE REST! NOW!' : 'A line each. Cut them all at once!'; return n >= 3 ? 'SHE IS GOING! Splice the parted lines!' : n ? 'A line has parted. Splice it!' : v.v[7] <= 0 ? 'The burner is out. Get it roaring!' : untilGust(v) < WARN || gustK(v) > 0 ? 'Gust! Watch the lines on the windward side' : null; },
  paint: (p) => {
    const { g, hi, air, v, t, ring, arrow, bar, npc } = p, full = v.v[0], cutting = !!v.v[8], done = !!v.st.dn, k = gustK(v), a = gustAngle(v), { x, y } = BASKET, gone = loose(v), sway = Math.sin(t * 1.3) * 5 * full + Math.cos(a) * k * 30 * full, jolt = gone >= 3 && !cutting ? Math.sin(t * 30) * 4 : 0;
    const lift = done ? 16 : full * 9, rr = 52 + 96 * full, cx = x + sway + jolt, cy = y - 96 - full * 112 - lift, flat = 0.34 + 0.72 * Math.min(1, full * 1.7);
    // Six lines to six pegs.
    PEGS.forEach((q, i) => {
      const s = v.v[1 + i], out = cutting ? cutBit(v, i) : s <= 0, windward = pull(v, i), warn = untilGust(v) < WARN && untilGust(v) > 0 && Math.cos(a) * (x - q.x) + Math.sin(a) * (y - q.y) > 60;
      post(g, q.x, q.y, 30, 0x7a5632, !out); g.fillStyle(0x9a8c84, 1); for (const d of [-14, 13]) { g.fillStyle(0x140e0a, 1); g.fillEllipse(q.x + d, q.y + 5, 19, 12); g.fillStyle(0x9a8c84, 1); g.fillEllipse(q.x + d, q.y + 4, 15, 9); }
      if (!out) { const taut = 0.45 + 0.5 * full, w = s < 0.35 ? Math.sin(t * 40 + i) * 2.4 : 0; rope(hi, { x: q.x, y: q.y - 20 }, { x: x + Math.sign(q.x - x) * 34 + sway * 0.4, y: y - 26 - lift + w }, s < 0.35 ? 0xff8a5a : s < 0.6 ? 0xe8b878 : 0xf0dca8, 4.5, taut, t); if (s < 0.6) for (let n = 0; n < 4; n++) { const u = 0.35 + n * 0.09, px = q.x + (x - q.x) * u, py = q.y - 20 + (y - 26 - q.y + 20) * u; hi.lineStyle(2, 0xf0dca8, 1); hi.lineBetween(px, py, px + Math.cos(n * 2.4 + t * 5) * 9, py + Math.sin(n * 2.4) * 9); } }
      else { const e = [0, 1, 2, 3].map((n) => ({ x: q.x + Math.sin(t * 9 + i + n) * n * 9 + n * Math.sign(x - q.x) * 6, y: q.y - 16 - n * 13 })); stroke(hi, e, 6, 0x140e0a); stroke(hi, e, 4, 0xf0dca8); }
      if (done) return;
      if (cutting) { if (!out) { ring(q.x, q.y, 40, 0xff7a5a); arrow(q.x, q.y - 72 + Math.sin(t * 9 + i) * 6, Math.PI / 2, 0xff7a5a); if (v.v[11 + i] > 0) bar(q.x, q.y - 48, 56, v.v[11 + i], 0xff7a5a); } else { hi.fillStyle(0x8affb0, 1); hi.fillCircle(q.x, q.y - 40, 7); } return; }
      if (s <= 0) { ring(q.x, q.y, 42, 0xff5a4a); arrow(q.x, q.y - 80 + Math.sin(t * 9) * 6, Math.PI / 2, 0xff5a4a); if (v.v[11 + i] > 0) bar(q.x, q.y - 50, 56, v.v[11 + i], 0xffd070); } else if (s < 0.93) bar(q.x, q.y - 46, 54, s, s < 0.35 ? 0xff5a4a : s < 0.6 ? 0xffb04a : 0x8ae0a0); if (s > 0 && s < 0.4) ring(q.x, q.y, 38, 0xffb04a); if (warn || windward > 0.3) { g.lineStyle(4, 0xffc85a, 0.6 + 0.4 * Math.sin(t * 10)); g.strokeEllipse(q.x, q.y + 2, 66, 34); }
    });
    // The basket, the burner, and a man with his bag already packed.
    g.fillStyle(0x080a08, 0.45); g.fillEllipse(x, y + 26, 150 + full * 60, 44); const by = y - lift; g.fillStyle(0x140e0a, 1); g.fillRoundedRect(x - 52, by - 26, 104, 52, 12); g.fillStyle(0xa8713c, 1); g.fillRoundedRect(x - 48, by - 22, 96, 44, 10); for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) { g.fillStyle((i + j) % 2 ? 0xc89050 : 0x8a5a2c, 1); g.fillRoundedRect(x - 46 + j * 10.4, by - 18 + i * 10, 9, 8, 2); } g.fillStyle(0x140e0a, 1); g.fillRoundedRect(x - 56, by - 32, 112, 13, 6); g.fillStyle(0xd8a860, 1); g.fillRoundedRect(x - 53, by - 30, 106, 8, 4); for (let i = 0; i < 4; i++) { const sx = x - 40 + i * 26; g.fillStyle(0x140e0a, 1); g.fillEllipse(sx, by + 10, 21, 25); g.fillStyle(0xd8c8a0, 1); g.fillEllipse(sx, by + 10, 16, 20); }
    npc(BARNABY, x, by - 44, { talking: v.v[8] > 0, look: Math.PI / 2 }); // Leaning out.
    // Burner and bellows, on the near side.
    g.fillStyle(0x140e0a, 1); g.fillRoundedRect(BURNER.x - 19, BURNER.y - 22, 38, 33, 7); g.fillStyle(0xb8763a, 1); g.fillRoundedRect(BURNER.x - 16, BURNER.y - 19, 32, 27, 6); g.fillStyle(0xf0c080, 1); g.fillRect(BURNER.x - 13, BURNER.y - 17, 26, 4); const roar = v.v[7] > 0; g.fillStyle(0x140e0a, 1); g.fillCircle(BURNER.x, BURNER.y - 4, 8.5); g.fillStyle(roar ? 0xffd45a : 0x4a2a1a, 1); g.fillCircle(BURNER.x, BURNER.y - 4, 6);
    const sq = Math.sin(t * 4) * 0.5 + 0.5; g.fillStyle(0x140e0a, 1); g.fillEllipse(PUMP.x, PUMP.y - 6, 52, 24 + sq * 12); g.fillStyle(0x7a3a3a, 1); g.fillEllipse(PUMP.x, PUMP.y - 6, 46, 18 + sq * 12); g.fillStyle(0xc8885a, 1); g.fillEllipse(PUMP.x, PUMP.y - 11 - sq * 4, 44, 12); handWheel(hi, PUMP.x + 28, PUMP.y - 12, 8, t * 2, 0x8a94a4);
    if (!done && !cutting) { if (!roar) { ring(BURNER.x, BURNER.y + 10, 32, 0xffb04a); arrow(BURNER.x, BURNER.y - 64 + Math.sin(t * 6) * 5, Math.PI / 2, 0xffb04a); } bar(x, by + 40, 124, full, 0xffb04a); }
    // Her. Patched out of everybody's washing.
    const cols = [0xd8483a, 0xf4e4c0, 0x3a7ab8, 0xf0b03a, 0x5aa86a, 0xf4e4c0, 0xa85a9a], al = 0.9; for (const s of [-1, 1]) for (const d of [16, 44]) { air.lineStyle(4, 0x140e0a, 0.8); air.lineBetween(x + s * d, by - 30, cx + s * d * 0.75, cy + rr * flat * 0.86); air.lineStyle(2, 0xe8d8b0, 1); air.lineBetween(x + s * d, by - 30, cx + s * d * 0.75, cy + rr * flat * 0.86); }
    if (roar) for (let i = 0; i < 3; i++) { const h = (44 + full * 30) * (1 - i * 0.26) + Math.sin(t * 21 + i) * 8; air.fillStyle([0xff7a2a, 0xffc84a, 0xffffff][i], 0.85); air.fillTriangle(x - 11 + i * 3, by - 62, x + 11 - i * 3, by - 62, x + Math.sin(t * 17) * 4, by - 62 - h); }
    const slump = (1 - Math.min(1, full * 1.7)), P = (q: number, s: number): Pt => { const e = Math.pow(Math.sin(q * Math.PI), q < 0.5 ? 0.6 : 0.92), taper = q > 0.62 ? 1 - (q - 0.62) * 1.15 : 1; return { x: cx + s * rr * e * taper + slump * Math.sin(q * 8 + s * 3 + t * 1.4) * 9, y: cy - rr * flat + q * rr * flat * 2 + slump * Math.sin(s * 5 + t) * 8 }; };
    const strip = (s0: number, s1: number, c: number, grow = 0): void => { air.fillStyle(c, al); air.beginPath(); for (let n = 0; n <= 14; n++) { const q = P(n / 14, s0), o = grow * Math.sign(s0); if (n) air.lineTo(q.x + o, q.y); else air.moveTo(q.x + o, q.y - grow); } for (let n = 14; n >= 0; n--) { const q = P(n / 14, s1); air.lineTo(q.x + grow * Math.sign(s1), q.y); } air.closePath(); air.fillPath(); };
    strip(-1.04, 1.04, 0x140e0a, 4); const edges = [-1, -0.8, -0.5, -0.17, 0.17, 0.5, 0.8, 1]; cols.forEach((c, i) => strip(edges[i], edges[i + 1], roar ? mixC(c, 0xffd88a, 0.14 + 0.06 * Math.sin(t * 13)) : c)); air.fillStyle(0xffffff, 0.22); air.fillEllipse(cx - rr * 0.38, cy - rr * flat * 0.42, rr * 0.5, rr * flat * 0.5); for (let i = 0; i < 6; i++) { const q = P(0.25 + (i % 3) * 0.2, -0.6 + i * 0.24), z = 8 + full * 8; air.fillStyle([0x3a7ab8, 0xf0b03a, 0xd8483a][i % 3], al); air.fillRect(q.x - z / 2, q.y - z / 2, z, z); air.lineStyle(1.5, 0x140e0a, 0.8); air.strokeRect(q.x - z / 2, q.y - z / 2, z, z); }
    const m0 = P(0.98, -1), m1 = P(0.98, 1); air.lineStyle(7, 0x140e0a, 1); air.lineBetween(m0.x - 9, m0.y, m1.x + 9, m1.y); air.lineStyle(3.5, 0xd8a860, 1); air.lineBetween(m0.x - 9, m0.y, m1.x + 9, m1.y);
  },
  onFx: (kind, [x, y]) => ({ ms: 650, paint: ({ hi }, k) => { spray(hi, x, y - 10, k, kind === 'tip' ? 190 : 80, 14, kind === 'cut' || kind === 'tied' ? 0xc8ffd8 : 0xf0dca8); if (kind === 'part' || kind === 'cut') { hi.lineStyle(5 * (1 - k), 0xf0dca8, 1); hi.beginPath(); hi.moveTo(x, y - 20); for (let i = 1; i < 7; i++) hi.lineTo(x + (600 - x) * (i / 7) * k + Math.sin(i + k * 14) * 22, y - 20 - i * 12 * (1 + k)); hi.strokePath(); } } }),
};
