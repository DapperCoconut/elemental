import { dim, lit, mulberry, type G } from '../../../../isles/art/IsleArt';
import type { NpcLook, Solid } from '../../../../isles/IslesTypes';
import { along, clamp01, dist, isleHusk, type Job, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_DELIVERED, T_GROUND, type Pt, type Rect } from '../../JourneyTypes';
import { fillPts, post, rope, spray, wobble } from '../kit';
import { GOLD, SILK, fang, snakeEyes, tube } from './art';
import { TANSY, nearFirst } from './slough';
import { dose, seat } from './venom';

const HOLLOW = isleHusk('slime', 'hollow'), GREY = isleHusk('slime', 'greyling'), TURNKEY = isleHusk('slime', 'turnkey');

// ── 10. The snake-charmer ────────────────────────────────────────────

/** Three serpents lying across the way. How far each one's arch wanders about the road, and how wide it is. */
const BANDS = [{ y: 240, amp: 215, hw: 60, c: 0x3f8a5c }, { y: 322, amp: 120, hw: 58, c: 0x8a6a3a }, { y: 404, amp: 20, hw: 50, c: 0x5a5a9a }];
const MATS: Pt[] = [{ x: 500, y: 168 }, { x: 806, y: 170 }, { x: 770, y: 474 }], CART: Pt = { x: 760, y: 596 };
const STACK: Pt[] = [{ x: 640, y: 140 }, { x: 690, y: 140 }, { x: 590, y: 130 }, { x: 740, y: 130 }, { x: 640, y: 176 }, { x: 690, y: 176 }, { x: 740, y: 172 }, { x: 590, y: 170 }, { x: 710, y: 106 }];
const THICK = 19, FAR = 440;
const archX = (v: number[], i: number): number => 660 + BANDS[i].amp * Math.sin(v[0] * (1 - i * 0.13) + i * 1.4);
const tuned = (v: number[]): boolean => v[1] > 0;
/** Which of them is lying at this spot: the last one is only as long as the gate is wide. */
const bandAt = (x: number, y: number, pad = THICK): number => BANDS.findIndex((b, i) => Math.abs(y - b.y) < pad && (i < 2 || (x > 596 && x < 724)));
const under = (v: View, x: number, y: number): boolean => { const i = bandAt(x, y); return i >= 0 && !(tuned(v.v) && Math.abs(x - archX(v.v, i)) < BANDS[i].hw - 6); };
/** Next step of a walk through all three: wait at an arch, then go. */
function through(v: number[], p: Pt, dir: 1 | -1): Pt {
  const order = dir > 0 ? [0, 1, 2] : [2, 1, 0], i = order.find((n) => (dir > 0 ? p.y < BANDS[n].y + 12 : p.y > BANDS[n].y - 12)); if (i === undefined) return { x: 660, y: dir > 0 ? 480 : 160 };
  const b = BANDS[i], ax = archX(v, i), go = tuned(v) && Math.abs(p.x - ax) < b.hw - 22; return { x: ax, y: b.y + (go ? dir * 42 : -dir * 41) };
}
/** v: [where they are in their swaying, tune still in the air (s), three reeds' breath (0–1, below 0 dry), crates over, who is piping (id + 1), for how much longer (s), who was last on the far side (bits), everybody shut in between them (s)]. th: the crates. */
export const charmer: Script = {
  name: 'pipe the serpents up and walk under',
  crew: 4,
  begin: (h) => { h.v.push(0.4, 0, 1, 1, 1, 0, 0, 0, 0, 0); const n = [6, 5, 8, 9][h.party - 1]; for (let i = 0; i < n; i++) h.th.push([STACK[i].x, STACK[i].y, T_GROUND, 0]); h.tally(0, n); },
  tick: (h) => {
    const v = h.v, was = tuned(v), n = h.th.length;
    v[1] = Math.max(0, v[1] - h.dt); v[7] = Math.max(0, v[7] - h.dt); if (v[7] <= 0) v[6] = 0;
    for (const p of h.people) { const b = 1 << seat(p.id); if (p.y > FAR) v[8] |= b; else if (p.y < BANDS[0].y - THICK - 8) v[8] &= ~b; }
    // All of you between two snakes and nobody at a pipe. Tansy knows four bars of something.
    v[9] = !tuned(v) && h.people.length && h.people.every((p) => p.y > BANDS[0].y - 8 && p.y < BANDS[2].y + 8) ? v[9] + h.dt : 0;
    if (v[9] > 2.4) { v[9] = 0; v[1] = 5.5; h.sfx('whistle', 0.7); h.fx('note', CART.x + 84, CART.y); h.say(['Who is PLAYING? Nobody? Oh, for… I will whistle. GO!', 'I only know the four bars! GO, go, go!', 'One of you has to stay on a MAT!'][Math.floor(h.rnd() * 3)], 'Tansy Rue'); }
    if (tuned(v)) v[0] += h.dt * (v[5] >= n / 2 ? 0.74 : 0.52);
    const at = v[6] ? h.person(v[6] - 1) : undefined; for (let i = 0; i < 3; i++) if (!(at && dist(at, MATS[i]) < 64)) { const dry = v[2 + i] <= 0; v[2 + i] = Math.min(1, v[2 + i] + h.dt / (dry ? 4 : 7)); if (dry && v[2 + i] > 0) v[2 + i] = 1; } // Once dry, it wants to dry right out.
    if (was && !tuned(v)) { // Down they come.
      h.sfx('stone-slam', 0.9); h.fx('down', 0); for (const p of h.people) { const i = bandAt(p.x, p.y, THICK + 8); if (i < 0) continue; h.hurt(p.id, 14); dose(h, p.id, 0.08); h.shove(p.id, 0, p.y < BANDS[i].y ? -260 : 260); h.sfx('claw', 0.8); }
    }
    // Dropped among them, it gets nosed back to where it came from.
    h.th.forEach((q, i) => { if (q[2] === T_GROUND && q[1] > 200 && q[1] < 440) h.th[i] = [STACK[i].x, STACK[i].y, T_GROUND, 0]; });
    h.th.forEach((q, i) => {
      if (q[2] !== T_CARRIED || dist({ x: q[0], y: q[1] }, CART) > 58) return; h.th[i] = [CART.x, CART.y, T_DELIVERED, 0]; v[5]++; h.tally(v[5], n); h.shards(1); h.sfx('ui-drop', 0.9);
      if (v[5] === Math.ceil(n / 2) && n > 2) { h.say('Half of it is over! Oh. Oh dear. They like this bit. They are speeding up.', 'Tansy Rue'); h.summon(null); h.summon(HOLLOW); }
      if (v[5] === n) h.say('That is all of it! Now whoever is still over there, and mind your heads!', 'Tansy Rue');
    });
    const over = h.people.filter((p) => p.y > FAR).length; h.progress((v[5] + (v[5] >= n ? over / Math.max(1, h.people.length) : 0)) / (n + 1));
    if (v[5] >= n && over >= h.people.length) h.done();
  },
  focus: (v, who, see) => { if (v.carrying(who) < 0) { v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(10 + i, q[0], q[1], 'Take a crate of the cure', 0, 46); }); } MATS.forEach((m, i) => see(i, m.x, m.y, v.v[2 + i] > 0 ? 'Play the pipe' : 'The reed is dry. Let it be', Math.max(0, v.v[2 + i]), 54)); },
  use: (h, k, p) => {
    const v = h.v; if (k >= 10) { h.take(k - 10, p.id); return; } if (v[2 + k] <= 0) return;
    // One tune at a time. But when it has all gone over, whoever is on the far side takes it up, and lets the last piper go.
    if (v[6] && v[6] !== p.id + 1 && !(k === 2 && !h.th.some((q) => q[2] === T_GROUND) && (h.person(v[6] - 1)?.y ?? 999) < FAR)) return;
    if (!tuned(v)) h.fx('note', MATS[k].x, MATS[k].y); v[6] = p.id + 1; v[7] = 0.35; v[1] = h.party === 1 ? 13 : h.party === 2 ? 3.2 : 1.6; v[2 + k] -= h.dt / 10; if (v[2 + k] <= 0) { v[2 + k] = -1; if (h.party > 1) h.say('That reed is done. Swap pipes, quick!'); }
    if (Math.floor(h.age / 0.55) !== Math.floor((h.age - h.dt) / 0.55)) h.sfx('whistle', 0.32);
  },
  jobs: (h, p) => {
    const v = h.v, far = p.y > FAR, c = h.carrying(p.id) >= 0, left = h.th.filter((q) => q[2] === T_GROUND && q[1] < 215), out: Job[] = [];
    const walk = (dir: 1 | -1): Job => ({ key: dir > 0 ? 'cross' : 'back', ...through(v, p, dir), near: 7, all: true });
    const between = p.y > BANDS[0].y - THICK - 8 && !far, mine = v[6] === p.id + 1, piper = v[6] ? h.person(v[6] - 1) : undefined, pipedFar = !!piper && piper.y > FAR;
    const mat = (i: number): Job => ({ key: far ? 'pipe-far' : 'pipe', x: MATS[i].x, y: MATS[i].y + 4, work: v[2 + i] > 0, near: 14 }), best = far ? 2 : dist(p, MATS[0]) < 40 && v[2] > 0 ? 0 : dist(p, MATS[1]) < 40 && v[3] > 0 ? 1 : v[2] >= v[3] ? 0 : 1;
    if (h.party === 1) { // Play until it hangs in the air, then run for it.
      if (between) return [walk(c || !left.length || !(v[8] & (1 << seat(p.id))) ? 1 : -1)];
      const at = dist(p, MATS[best]) < 30; if (c && far) return [{ key: 'cart', x: CART.x, y: CART.y, near: 20 }]; if (!far && !c && left.length) return [{ key: 'crate', x: left[0][0], y: left[0][1], work: true, near: 20 }];
      if (far && !left.length && !h.th.some((q) => q[2] === T_GROUND)) return []; return [v[1] < (at ? 12.5 : 7.5) ? mat(best) : walk(far ? -1 : 1)];
    }
    if (c) return [far ? { key: `cart${p.id}`, x: CART.x, y: CART.y, near: 20, all: true } : walk(1)];
    if (between) return [walk(left.length && v[8] & (1 << seat(p.id)) ? -1 : 1)];
    // Somebody has to stay and play. Once there is nothing left over there, it is somebody on this side.
    const want = mine || !v[6] || (far && !left.length);
    if (want && (mine || !v[6] || (far && !pipedFar && !left.length)) && !(mine && !far && !left.length && pipedFar)) out.push(mat(best));
    const loose = nearFirst(p, h.th.flatMap((q, i): Job[] => (q[2] === T_GROUND && (q[1] > 420) === far ? [{ key: `crate${i}`, x: q[0], y: q[1], work: true, near: 18 }] : []))); out.push(...loose);
    if (far && left.length) out.push(walk(-1)); if (!far && !left.length) out.push(walk(1)); return out;
  },
  anchor: (h) => ({ x: 660, y: h.v[5] >= h.th.length ? 540 : 160, r: 190 }),
  drift: (v, x, y, who) => { if (who < 0 || !under(v, x, y)) return null; const b = BANDS[bandAt(x, y)]; return { x: 0, y: y < b.y ? -120 : 120 }; },
  harm: (v, x, y) => (under(v, x, y) ? 6 : 0),
  sparesDead: true,
  danger: (v, x, y) => under(v, x, y),
  speed: (v, who) => (who >= 0 && v.carrying(who) >= 0 ? 0.74 : 1),
  goal: (v) => { if (!tuned(v.v)) return 'They are DOWN. Somebody play the pipe!'; return v.v[5] >= v.th.length ? 'Everybody over. Then play for whoever is last' : null; },
  paint: ({ g, hi, v, t, ring, arrow, npc }) => {
    const s = v.v, on = tuned(s), fade = clamp01(s[1] / 1.2);
    BANDS.forEach((b, i) => {
      const ax = archX(s, i), x0 = i === 2 ? 596 : 40, x1 = i === 2 ? 724 : 1160, pts: Pt[] = [], h = on ? 42 + 32 * fade : 0;
      for (let x = x0; x <= x1; x += 14) { const d = Math.abs(x - ax) / (b.hw + 26), up = d < 1 ? Math.cos(d * Math.PI * 0.5) ** 0.55 * h : 0; pts.push({ x, y: b.y + Math.sin(x * 0.035 + s[0] * 1.6 + i * 2) * (on ? 5 : 2.5) - up }); }
      const lo = pts.filter((p) => Math.abs(p.x - ax) > b.hw || !on), hiP = pts.filter((p) => on && Math.abs(p.x - ax) <= b.hw + 16);
      const L = lo.filter((p) => p.x < ax), R = lo.filter((p) => p.x >= ax); for (const q of [L, R]) if (q.length > 1) { for (const p of q) { g.fillStyle(0x04080a, 0.35); g.fillEllipse(p.x, p.y + 15, 34, 14); } tube(g, q, 30, 30, b.c, dim(b.c, 0.32), 0xd8d49a); }
      if (hiP.length > 1) { g.fillStyle(0x04080a, 0.32); g.fillEllipse(ax, b.y + 6, b.hw * 1.7, 22); g.fillStyle(0x8affb0, 0.2 * fade); g.fillRect(ax - b.hw + 8, b.y - THICK, b.hw * 2 - 16, THICK * 2); for (const q of [-1, 1]) { g.fillStyle(0x8affb0, 0.8 * fade); g.fillRect(ax + q * (b.hw - 8) - 1.5, b.y - THICK, 3, THICK * 2); } tube(hi, hiP, 31, 31, b.c, dim(b.c, 0.32), 0xd8d49a); }
      // Its head, at the end of the road, listening or not.
      const hx = i === 2 ? 588 : i ? 1144 : 56, hy = b.y - (on ? 26 + Math.sin(t * 2.4 + i) * 8 : 2); if (i !== 2) { tube(g, [{ x: i ? 1130 : 70, y: b.y }, { x: hx, y: hy + 8 }], 30, 32, b.c, dim(b.c, 0.32)); }
      hi.fillStyle(dim(b.c, 0.8), 1); hi.fillCircle(hx, hy, 25); hi.fillStyle(lit(b.c, 0.08), 1); hi.fillCircle(hx, hy, 22); hi.fillStyle(lit(b.c, 0.4), 0.6); hi.fillEllipse(hx - 7, hy - 13, 18, 8); snakeEyes(hi, hx, hy - 2, 10, 7.5, Math.PI / 2, on ? 0xffe8a0 : 0xff6a4a, on ? 0.62 + 0.1 * Math.sin(t * 2) : 0, dim(b.c, 0.15));
      if (!on) { hi.fillStyle(0xffffff, 1); for (const q of [-1, 1]) hi.fillTriangle(hx + q * 7 - 3, hy + 12, hx + q * 7 + 3, hy + 12, hx + q * 7, hy + 23); }
    });
    MATS.forEach((m, i) => {
      const br = s[2 + i], play = !!s[6] && (() => { const p = v.whereIs(s[6] - 1); return !!p && dist(p, m) < 66; })(); g.fillStyle(0x140e10, 1); g.fillEllipse(m.x, m.y + 12, 84, 42); g.fillStyle([0xa83a4a, 0x3a6aa8, 0xb8862a][i], 1); g.fillEllipse(m.x, m.y + 11, 77, 36); g.fillStyle(0xf0dca0, 1); g.fillEllipse(m.x, m.y + 11, 56, 25); g.fillStyle([0xa83a4a, 0x3a6aa8, 0xb8862a][i], 1); g.fillEllipse(m.x, m.y + 11, 46, 19); for (let n = 0; n < 12; n++) { const a = n * 0.524; g.fillStyle(0xf0dca0, 1); g.fillCircle(m.x + Math.cos(a) * 41, m.y + 12 + Math.sin(a) * 20, 2.6); }
      const px = m.x + 32, py = m.y - 16 - (play ? 10 : 0); hi.lineStyle(8, 0x140e08, 1); hi.lineBetween(px, py - 16, px, py + 20); hi.lineStyle(4.5, 0xc89a5a, 1); hi.lineBetween(px, py - 16, px, py + 20); hi.fillStyle(0x140e08, 1); hi.fillCircle(px, py + 2, 10.5); hi.fillStyle(br > 0 ? 0xe0a04a : 0x7a6a5a, 1); hi.fillCircle(px, py + 2, 8); hi.fillStyle(0xffffff, 0.5); hi.fillCircle(px - 3, py - 1, 2.4);
      hi.fillStyle(0x0a0608, 0.8); hi.fillRoundedRect(m.x - 32, m.y + 34, 64, 8, 3); hi.fillStyle(br > 0.3 ? 0x9ad8ff : 0xff7a5a, 1); hi.fillRect(m.x - 30, m.y + 36, 60 * clamp01(br > 0 ? br : 1 + br), 4);
      const need = !on && br > 0 && (i === 2 ? v.me.y > FAR : v.me.y < 230); ring(m.x, m.y + 11, 42, play ? 0x8affb0 : need ? GOLD : 0x7a7a70); if (need) arrow(m.x, m.y - 48 + Math.sin(t * 6) * 5, Math.PI / 2, GOLD);
      if (play) for (let n = 0; n < 6; n++) { const u = (t * 0.45 + n / 6) % 1, nx = m.x + (660 - m.x) * u + Math.sin(u * 9 + n) * 18, ny = m.y - 30 + (320 - m.y) * u * 0.7; hi.fillStyle([0xffe08a, 0xa8e8ff, 0xffb0d0][n % 3], 1 - u); hi.fillCircle(nx, ny, 5.5); hi.lineStyle(2.6, [0xffe08a, 0xa8e8ff, 0xffb0d0][n % 3], 1 - u); hi.lineBetween(nx + 5, ny, nx + 5, ny - 15); hi.lineBetween(nx + 5, ny - 15, nx + 12, ny - 10); }
    });
    // Tansy's handcart, filling up.
    g.fillStyle(0x05060a, 0.45); g.fillEllipse(CART.x, CART.y + 26, 128, 30); g.fillStyle(0x140e08, 1); g.fillRoundedRect(CART.x - 52, CART.y - 14, 104, 34, 5); g.fillStyle(0x8a6238, 1); g.fillRoundedRect(CART.x - 49, CART.y - 11, 98, 28, 4); for (let n = 0; n < 4; n++) { g.fillStyle(0x6a4626, 1); g.fillRect(CART.x - 46, CART.y - 5 + n * 6, 92, 2); } for (const q of [-1, 1]) { g.fillStyle(0x140e08, 1); g.fillCircle(CART.x + q * 34, CART.y + 20, 14); g.fillStyle(0xb8905a, 1); g.fillCircle(CART.x + q * 34, CART.y + 20, 10); g.fillStyle(0x140e08, 1); g.fillCircle(CART.x + q * 34, CART.y + 20, 3.5); } g.lineStyle(6, 0x140e08, 1); g.lineBetween(CART.x + 50, CART.y - 4, CART.x + 78, CART.y - 16);
    for (let n = 0; n < s[5]; n++) cure(g, CART.x - 34 + (n % 4) * 22, CART.y - 20 - Math.floor(n / 4) * 20, 0.72); npc(TANSY, CART.x + 84, CART.y + 6, { look: Math.PI, talking: !on });
    for (const q of v.th) if (q[2] !== T_DELIVERED) { const up = q[2] === T_CARRIED; cure(up ? hi : g, q[0], q[1] - (up ? 46 : 4), 1); if (!up) ring(q[0], q[1] + 6, 24, GOLD); }
    if (v.carrying(v.mySlot) >= 0) { ring(CART.x, CART.y + 10, 58, 0x8affb0); arrow(CART.x, CART.y - 62 + Math.sin(t * 5) * 5, Math.PI / 2, 0x8affb0); }
  },
  onFx: (kind, [x, y]) => kind === 'down' ? { ms: 600, paint: ({ hi }, k) => { for (const b of BANDS) for (let i = 0; i < 9; i++) { const px = (b.y > 380 ? 610 : 80) + i * (b.y > 380 ? 12 : 128); hi.fillStyle(0x8a8a5a, 0.7 * (1 - k)); hi.fillCircle(px, b.y + 14 - Math.sin(k * 3.1) * 16, 9 * (1 - k * 0.6)); } } } : { ms: 700, paint: ({ hi }, k) => { hi.lineStyle(4 * (1 - k), 0xffe08a, 1 - k); hi.strokeCircle(x, y, 26 + k * 190); } },
};
/** A crate of six gold phials. */
function cure(g: G, x: number, y: number, s: number): void {
  g.fillStyle(0x140e08, 1); g.fillRoundedRect(x - 17 * s, y - 12 * s, 34 * s, 25 * s, 3); for (let i = 0; i < 3; i++) { g.fillStyle(0xfff0cc, 1); g.fillRoundedRect(x - 12 * s + i * 9 * s, y - 17 * s, 7 * s, 16 * s, 3); g.fillStyle(GOLD, 1); g.fillRect(x - 12 * s + i * 9 * s, y - 11 * s, 7 * s, 10 * s); g.fillStyle(0x8a5a34, 1); g.fillRect(x - 11 * s + i * 9 * s, y - 20 * s, 5 * s, 4 * s); } g.fillStyle(0xa87c4a, 1); g.fillRoundedRect(x - 15 * s, y - 4 * s, 30 * s, 15 * s, 2); g.fillStyle(0x7a5630, 1); g.fillRect(x - 15 * s, y + 2 * s, 30 * s, 2 * s); g.fillStyle(0xffffff, 1); g.fillRect(x - 1.6 * s, y - 2 * s, 3.4 * s, 11 * s); g.fillRect(x - 5 * s, y + 1.6 * s, 10 * s, 3.4 * s);
}

// ── 11. Drop the bridges ─────────────────────────────────────────────

/** Five stagings on stilts and the four spans between them, out to where a ship can lie. */
const DECKS: Rect[] = [{ x: 40, y: 84, w: 290, h: 316 }, { x: 460, y: 84, w: 280, h: 316 }, { x: 870, y: 84, w: 290, h: 316 }, { x: 840, y: 480, w: 320, h: 160 }, { x: 330, y: 480, w: 370, h: 160 }];
const SPANS: { r: Rect; d0: number; d1: number; near: Pt; far: Pt; posts: [Pt, Pt]; up?: boolean }[] = [
  { r: { x: 330, y: 206, w: 130, h: 88 }, d0: 204, d1: 334, near: { x: 292, y: 250 }, far: { x: 540, y: 250 }, posts: [{ x: 494, y: 186 }, { x: 494, y: 314 }] },
  { r: { x: 740, y: 206, w: 130, h: 88 }, d0: 614, d1: 744, near: { x: 702, y: 250 }, far: { x: 950, y: 250 }, posts: [{ x: 904, y: 186 }, { x: 904, y: 314 }] },
  { r: { x: 971, y: 400, w: 88, h: 80 }, d0: 1039, d1: 1119, near: { x: 1015, y: 362 }, far: { x: 1000, y: 570 }, posts: [{ x: 942, y: 514 }, { x: 1066, y: 512 }], up: true },
  { r: { x: 700, y: 510, w: 140, h: 88 }, d0: 1355, d1: 1495, near: { x: 878, y: 554 }, far: { x: 600, y: 554 }, posts: [{ x: 668, y: 502 }, { x: 668, y: 606 }] },
];
const WAY: Pt[] = [{ x: 155, y: 172 }, { x: 250, y: 250 }, { x: 600, y: 250 }, { x: 1015, y: 250 }, { x: 1015, y: 440 }, { x: 1000, y: 555 }, { x: 520, y: 552 }, { x: 345, y: 552 }];
const WALK = WAY.slice(1).reduce((n, p, i) => n + dist(p, WAY[i]), 0), DOORS = [0, 474, 889, 1195], AHEAD = [560, 975, 1225, 1590, 1700];
const BITTS: Pt[] = [{ x: 392, y: 506 }, { x: 392, y: 612 }], FOLK = 12;
const LOOKS: NpcLook[] = [
  { body: 0xc8b0a0, accent: 0x6a7a4a, hat: 'hood' }, { body: 0xe0b890, accent: 0x9a4a3a, hat: 'cap', size: 0.78 }, { body: 0xb08060, accent: 0x4a5a7a, hat: 'straw', traits: ['cane'] }, { body: 0xd8a888, accent: 0x7a4a7a, hat: 'bandana', traits: ['satchel'] },
  { body: 0x9a7050, accent: 0xb89a4a, hat: 'none', traits: ['beard'] }, { body: 0xe8c8a8, accent: 0x4a8a7a, hat: 'beanie', size: 0.72 },
];
const fills = (h: { party: number }, i: number): number => (h.party === 1 ? 2 : [3, 3, 4, 5][i]);
export const deckOf = (p: Pt): number => (p.y < 440 ? (p.x < 395 ? 0 : p.x < 805 ? 1 : 2) : p.x > 770 ? 3 : 4);
const inR = (r: Rect, x: number, y: number, pad = 0): boolean => x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad;
/** Where somebody `d` along the way is; the first few steps are from their own front door. */
const walker = (d: number, i: number): Pt => { const p = along(WAY, d / WALK), s = Math.floor(i / 3), k = clamp01((d - DOORS[s]) / 80); return s === 0 ? p : s < 3 ? { x: p.x, y: p.y - 84 * (1 - k) } : { x: p.x + 108 * (1 - k), y: p.y }; };
const coming = (v: number[], i: number): boolean => [0, 1, 2].some((n) => { const d = v[11 + i * 3 + n]; return d > -2 && d < SPANS[i].d1; });
const hole = (v: View, x: number, y: number): number => SPANS.findIndex((s, i) => v.v[3 + i] >= 0 && v.v[3 + i] < v.v[25 + i] && inR(s.r, x, y));
/** v: [stage, two ropes cut 0–1, four gaps (−1 whole, else how many of them are in it), seconds into the stage, ship in 0–1, aboard, haulers, twelve folk (how far; −1 indoors, −2 left behind, 9999 aboard), Tansy's way, her health 0–1, how many each gap takes]. */
export const bridges: Script = {
  name: 'drop the bridges behind you',
  finale: true,
  crew: 2,
  begin: (h) => { h.v.push(0, 0, 0, -1, -1, -1, -1, 0, 0, 0, 0); for (let i = 0; i < FOLK; i++) h.v.push(-1); h.v.push(420, 1); for (let i = 0; i < 4; i++) h.v.push(fills(h, i)); h.tally(0, FOLK); },
  tick: (h) => {
    const v = h.v, s = v[0]; v[7] += h.dt;
    // Whoever tries the gap, goes in the gap. After enough of them it is not a gap.
    for (const k of h.husks) { const i = hole(h, k.x, k.y); if (i < 0) continue; h.fx('sink', k.x, k.y); h.sfx('splash', 0.6); k.takeForeignDamage(1e6); v[3 + i]++; if (v[3 + i] >= v[25 + i]) { h.sfx('bone', 0.8); if (i === s - 1) h.say(['They have filled it. With themselves. Here they come.', 'They are walking over each other now.', 'That is the gap full.', 'They are on the quay! Haul!'][i]); } }
    if (s < 4) for (let n = 0; n < 3; n++) { const i = 11 + s * 3 + n; if (v[i] === -1 && v[7] > 2 + n * (h.party === 1 ? 3.6 : 4.8)) { v[i] = DOORS[s]; h.sfx('fear-door', 0.5); } }
    for (let i = 0; i < FOLK; i++) { const d = v[11 + i]; if (d < 0 || d > 9000) continue; const p = walker(d, i), afraid = h.husks.some((k) => dist(k, p) < 58); v[11 + i] = d + (afraid ? 8 : 74) * h.dt; if (v[11 + i] >= WALK - 6) { v[11 + i] = 9999; v[9]++; h.tally(v[9], FOLK); h.shards(1); h.sfx('heal', 0.35); } }
    // Tansy keeps one staging ahead, with the last kettle in her arms. They would like it.
    const to = AHEAD[s]; v[23] += Math.max(-90 * h.dt, Math.min(90 * h.dt, to - v[23])); const at = along(WAY, v[23] / WALK), w = h.ward(1, at.x, at.y - 26, 900); v[24] = clamp01(w.hp / 900);
    if (w.hp <= 0) { h.lose('They broke the kettle. There was only the one.'); return; }
    if (s < 4 && v[1] >= 1 && v[2] >= 1) {
      const q = SPANS[s]; h.fx('fall', s); h.sfx('quake', 1); h.sfx('splash', 1); for (const k of h.husks) if (inR(q.r, k.x, k.y, 6)) k.takeForeignDamage(1e6);
      for (let n = 0; n < 3; n++) { const i = 11 + s * 3 + n; if (v[i] > -2 && v[i] < q.d1) v[i] = -2; } v[3 + s] = 0; v[0]++; v[1] = v[2] = 0; v[7] = 0; h.shards(3);
      h.say(['Down! Next staging! There are people in that hut!', 'Two gone! Keep going, keep GOING!', 'They are swimming! No. No, they are not swimming.', 'That is the last one! Haul her in, haul her IN!'][s], s === 3 ? 'Tansy Rue' : undefined);
      h.summon(s % 2 ? GREY : TURNKEY); for (let i = 0; i < (h.party === 1 ? 1 : 2); i++) h.summon(null); if (s === 3) { h.sfx('train-horn', 0.8); for (let i = 0; i < (h.party === 1 ? 2 : 5); i++) h.summon(i % 2 ? HOLLOW : null); }
    }
    if (v[0] === 4) {
      v[10] = BITTS.filter((b) => h.people.some((p) => p.hold && dist(p, b) < 62)).length; const rate = (1 + v[10] * (h.party === 1 ? 0.9 : 0.45)) / 42; v[8] = Math.min(1, v[8] + rate * h.dt); h.timer((1 - v[8]) / rate); if (v[10] && h.rnd() < h.dt * 2) h.sfx('stretch', 0.3);
      if (v[8] >= 1) { h.sfx('train-horn', 1); h.done(); }
    }
    h.progress((v[0] + (v[0] === 4 ? v[8] : (v[1] + v[2]) / 2)) / 5);
  },
  focus: (v, _who, see) => {
    const s = v.v[0]; if (s === 4) { BITTS.forEach((b, i) => see(10 + i, b.x, b.y, 'Haul her in', v.v[8], 62)); return; } if (s > 4) return;
    const behind = v.everyone().some((p) => deckOf(p) <= s || inR(SPANS[s].r, p.x, p.y)); SPANS[s].posts.forEach((p, i) => { if (v.v[1 + i] < 1) see(i, p.x, p.y, behind ? 'Not yet: one of you is still over there' : coming(v.v, s) ? 'Cut it now (there are folk still coming)' : 'Cut the rope', v.v[1 + i], 58); });
  },
  use: (h, k, p) => {
    const v = h.v, s = v[0]; if (k >= 10 || s > 3) return; if (h.people.some((q) => deckOf(q) <= s || inR(SPANS[s].r, q.x, q.y)) || (p.bot && coming(v, s))) return;
    v[1 + k] = Math.min(1, v[1 + k] + (h.dt / 2.5) * p.rate); if (h.rnd() < h.dt * 3) h.sfx('slash', 0.35); if (v[1 + k] >= 1) { h.sfx('snap-back', 0.9); h.fx('rope', SPANS[s].posts[k].x, SPANS[s].posts[k].y); }
  },
  jobs: (h, p) => {
    const v = h.v, s = v[0]; if (s === 4) return nearFirst(p, BITTS.map((b, i): Job => ({ key: `bitt${i}`, x: b.x, y: b.y, work: true, near: 20 }))); if (s > 4) return [];
    const q = SPANS[s], back = deckOf(p) <= s || inR(q.r, p.x, p.y), late = v[7] > 34;
    if (coming(v, s) && !late) return p.bot ? [] : [{ key: 'hold', ...q.near, near: 40 }];
    if (back) return [{ key: 'over', ...q.far, near: 34, all: true }];
    return nearFirst(p, [0, 1].filter((i) => v[1 + i] < 1).map((i): Job => ({ key: `rope${s}${i}`, ...q.posts[i], work: true, near: 18 })));
  },
  anchor: (h) => { const s = h.v[0]; if (s >= 4) return { x: 560, y: 560, r: 130 }; const q = SPANS[s]; return coming(h.v, s) && h.v[7] <= 34 ? { ...q.near, r: 120 } : { ...q.far, r: 90 }; },
  harm: (v, x, y) => (hole(v, x, y) >= 0 ? 8 : 0),
  danger: (v, x, y) => hole(v, x, y) >= 0,
  sparesDead: true,
  speed: (v, who, x, y) => (hole(v, x, y) >= 0 ? (who < 0 ? 1 : 0.5) : who < 0 && SPANS.some((s, i) => v.v[3 + i] >= 0 && inR(s.r, x, y)) ? 0.6 : 1),
  goal: (v) => { const s = v.v[0]; if (v.v[24] < 0.4) return 'They are at the kettle! Get them off Tansy!'; if (s >= 4) return 'Hold the quay and haul the ship in'; if (coming(v.v, s)) return `Hold this end. Folk still to cross: ${[0, 1, 2].filter((n) => v.v[11 + s * 3 + n] > -2 && v.v[11 + s * 3 + n] < SPANS[s].d1).length}`; return v.everyone().some((p) => deckOf(p) <= s) ? 'They are over. Now YOU. Get across!' : 'Cut both ropes!'; },
  paint: ({ g, hi, air, v, t, ring, arrow, bar, npc }) => {
    const s = v.v, st = s[0];
    // The mire breathing, between the stagings.
    for (let i = 0; i < 30; i++) { const x = (i * 197 + 60) % 1200, y = (i * 131 + 40) % 800; if (DECKS.some((q) => inR(q, x, y, 14)) || SPANS.some((q) => inR(q.r, x, y, 10))) continue; const u = (t * 0.35 + i * 0.37) % 1; g.lineStyle(2, 0x7aa85a, 0.45 * (1 - u)); g.strokeEllipse(x, y, 8 + u * 34, 3 + u * 13); if (i % 3 === 0) { g.fillStyle(0x5a7a34, 0.8 * (1 - u)); g.fillCircle(x, y - 2, 5 * Math.sin(u * 3)); } }
    vessel(g, 168 - (1 - s[8]) * (1 - s[8]) * 430 - (st < 4 ? 40 : 0), 560, t, s[9]);
    SPANS.forEach((q, i) => {
      const n = s[3 + i]; if (n < 0) { const live = i === st, c0 = live ? s[1] : 0, c1 = live ? s[2] : 0; span(g, hi, q, c0, c1, t); return; }
      const { r } = q, N = s[25 + i]; // What is left of it.
      for (const e of [0, 1]) for (let k = 0; k < 4; k++) { const px = q.up ? r.x + 10 + k * 20 : e ? r.x + r.w - 8 : r.x + 8, py = q.up ? (e ? r.y + r.h - 6 : r.y + 6) : r.y + 10 + k * 20; g.fillStyle(0x120d08, 1); g.fillRect(px - 9, py - 7, 20, 14); g.fillStyle(0x6a4e30, 1); g.fillRect(px - 7, py - 5, q.up ? 14 : 10 + k * 3, q.up ? 8 + k * 2 : 9); }
      for (let k = 0; k < Math.min(N, n) * 3; k++) { const px = r.x + 16 + ((k * 47) % (r.w - 30)), py = r.y + 14 + ((k * 31) % (r.h - 24)), b = Math.sin(t * 1.6 + k) * 1.5; g.fillStyle(0x0c1008, 1); g.fillEllipse(px, py + b, 34, 25); g.fillStyle([0x6a7a5a, 0x7a6a62, 0x5a6a6a][k % 3], 1); g.fillEllipse(px, py - 1 + b, 29, 20); if (k % 2) { for (const e of [-1, 1]) { g.fillStyle(0x0c1008, 1); g.fillCircle(px + e * 5, py - 2 + b, 2.6); } } else { g.fillStyle(0x9aa88a, 1); g.fillCircle(px + 13, py - 7 + b, 5); } }
      if (n < N) { hi.fillStyle(0x0a0608, 0.8); hi.fillRoundedRect(r.x + r.w / 2 - 28, r.y + r.h / 2 - 7, 56, 14, 5); for (let k = 0; k < N; k++) { hi.fillStyle(k < n ? 0xff7a5a : 0x5a5a50, 1); hi.fillCircle(r.x + r.w / 2 - (N - 1) * 5 + k * 10, r.y + r.h / 2, 3.6); } }
    });
    for (let i = 0; i < FOLK; i++) { const d = s[11 + i]; if (d < 0 || d > 9000) continue; const p = walker(d, i), afraid = v.husks.some((k) => dist(k, p) < 58), a = along(WAY, Math.min(1, (d + 14) / WALK)), b = along(WAY, d / WALK); npc(LOOKS[i % LOOKS.length], p.x, p.y, { moving: !afraid, cower: afraid, look: Math.atan2(a.y - b.y, a.x - b.x) }); }
    const at = along(WAY, s[23] / WALK); npc(TANSY, at.x, at.y - 26, { moving: st < 5 && Math.abs(AHEAD[Math.min(4, st)] - s[23]) > 6, cower: s[24] < 0.3 }); // The kettle.
    const ky = at.y - 62 + Math.sin(t * 5) * 1.5; hi.fillStyle(0x241206, 1); hi.fillEllipse(at.x, ky, 32, 27); hi.fillStyle(0xd8803e, 1); hi.fillEllipse(at.x, ky, 27, 22); hi.fillStyle(0xffc89a, 1); hi.fillEllipse(at.x - 5, ky - 5, 10, 7); hi.fillStyle(GOLD, 1); hi.fillEllipse(at.x, ky - 11, 17, 5); air.fillStyle(GOLD, 0.1); air.fillCircle(at.x, ky, 26); if (s[24] < 0.98) bar(at.x, ky - 26, 52, s[24], s[24] < 0.4 ? 0xff5a3a : GOLD);
    if (st < 4) {
      const q = SPANS[st], back = v.everyone().some((p) => deckOf(p) <= st || inR(q.r, p.x, p.y)), wait = coming(s, st), mineBack = deckOf(v.me) <= st;
      q.posts.forEach((p, i) => { axe(hi, p.x, p.y, s[1 + i] > 0 && s[1 + i] < 1 ? Math.sin(t * 14) * 0.5 : 0); if (s[1 + i] >= 1) return; const c = back ? 0x8a8a80 : wait ? 0xc8a05a : 0xff8a4a; ring(p.x, p.y + 6, 30, c); if (!back && !wait) arrow(p.x, p.y - 62 + Math.sin(t * 7 + i) * 6, Math.PI / 2, c); if (s[1 + i] > 0) bar(p.x, p.y - 56, 54, s[1 + i], 0xff9a5a); });
      if (wait) { ring(q.near.x, q.near.y, 54, GOLD); } else if (mineBack) { ring(q.far.x, q.far.y, 50, 0x8affb0); arrow(q.r.x + q.r.w / 2, q.r.y + q.r.h / 2, q.up ? Math.PI / 2 : st === 3 ? Math.PI : 0, 0x8affb0, 0.6 + 0.4 * Math.sin(t * 7)); }
    } else if (st === 4) BITTS.forEach((b, i) => { const on = v.everyone().some((p) => dist(p, b) < 50); rope(hi, { x: b.x - 4, y: b.y - 22 }, { x: 262 - (1 - s[8]) * (1 - s[8]) * 430, y: 540 + i * 40 }, 0xd8b880, 5, on ? 0.97 : 0.7, t); ring(b.x, b.y + 6, 32, on ? 0x8affb0 : GOLD); if (!on) arrow(b.x, b.y - 52 + Math.sin(t * 6) * 5, Math.PI / 2, GOLD); });
    BITTS.forEach((b) => post(g, b.x, b.y, 26, 0x5a4a3a, true));
  },
  onFx: (kind, n) => {
    if (kind === 'fall') { const q = SPANS[n[0]], c = { x: q.r.x + q.r.w / 2, y: q.r.y + q.r.h / 2 }; return { ms: 1200, paint: ({ g, hi }, k) => { for (let i = 0; i < 12; i++) { const u = i / 11 - 0.5, x = q.up ? q.r.x + 6 : q.r.x + 6 + i * (q.r.w / 12), y = q.up ? q.r.y + 4 + i * (q.r.h / 12) : q.r.y + 4, a = 1 - k; g.fillStyle(0x120d08, a); g.fillRect(x, y + k * 40 + Math.abs(u) * -20 * k, q.up ? q.r.w - 12 : 9, q.up ? 6 : q.r.h - 8); g.fillStyle(0x7a5a38, a); g.fillRect(x + 1.5, y + 1 + k * 40 + Math.abs(u) * -20 * k, q.up ? q.r.w - 15 : 6, q.up ? 4 : q.r.h - 11); } spray(hi, c.x, c.y, clamp01(k * 1.3 - 0.2), 170, 26, 0xa8c88a); } }; }
    return { ms: kind === 'sink' ? 800 : 500, paint: ({ hi, g }, k) => { spray(hi, n[0], n[1], k, kind === 'sink' ? 80 : 50, 12, kind === 'sink' ? 0x9ab87a : 0xd8b880); if (kind === 'sink') { g.fillStyle(0xb8c8a0, 1 - k); g.fillCircle(n[0] + 8, n[1] - 14 + k * 30, 6); } } };
  },
};
/** One span: planks between two hand-ropes, sagging on whichever side has been cut. */
function span(g: G, hi: G, q: (typeof SPANS)[number], c0: number, c1: number, t: number): void {
  const { r } = q, n = q.up ? 8 : 11; g.fillStyle(0x040804, 0.4); g.fillRect(r.x, r.y + 10, r.w, r.h);
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n, sag = Math.sin(k * Math.PI) * 5, sw = Math.sin(t * 1.7 + i * 0.6) * 1.2;
    if (q.up) { const y = r.y + k * r.h, a = r.y ? sag * 0.4 + sw : 0; g.fillStyle(0x120d08, 1); g.fillRect(r.x + 2 + c0 * 9, y - 5 + a, r.w - 4 - (c0 + c1) * 9, 10); g.fillStyle(i % 2 ? 0x8a6a44 : 0x7a5a38, 1); g.fillRect(r.x + 4 + c0 * 9, y - 3.6 + a, r.w - 8 - (c0 + c1) * 9, 7); }
    else { const x = r.x + k * r.w, y0 = r.y + 2 + sag + sw + (c0 > 0.98 ? 13 : c0 * 5), y1 = r.y + r.h - 2 + sag + sw + (c1 > 0.98 ? 16 : c1 * 5); g.fillStyle(0x120d08, 1); g.fillRect(x - 6, y0, 12, y1 - y0); g.fillStyle(i % 2 ? 0x8a6a44 : 0x7a5a38, 1); g.fillRect(x - 4.4, y0 + 2, 8.6, y1 - y0 - 4); g.fillStyle(0xb8966a, 0.6); g.fillRect(x - 4, y0 + 3, 2, y1 - y0 - 6); }
  }
  const [a, b] = q.up ? [[{ x: r.x + 2, y: r.y - 4 }, { x: r.x + 2, y: r.y + r.h + 8 }], [{ x: r.x + r.w - 2, y: r.y - 4 }, { x: r.x + r.w - 2, y: r.y + r.h + 8 }]] : [[{ x: r.x - 6, y: r.y - 14 }, { x: r.x + r.w + 6, y: r.y - 14 }], [{ x: r.x - 6, y: r.y + r.h - 14 }, { x: r.x + r.w + 6, y: r.y + r.h - 14 }]];
  if (c0 < 1) rope(hi, a[0], a[1], c0 > 0 ? 0xff9a6a : 0xc8a874, 5 - c0 * 2, 0.7, t); if (c1 < 1) rope(hi, b[0], b[1], c1 > 0 ? 0xff9a6a : 0xc8a874, 5 - c1 * 2, 0.7, t);
}
function axe(g: G, x: number, y: number, a: number): void {
  post(g, x, y, 40, 0x7a5a3a, true); const q = -0.7 + a, hx = x + 4 + Math.cos(q) * 30, hy = y - 32 + Math.sin(q) * 30; g.lineStyle(7, 0x120d08, 1); g.lineBetween(x + 2, y - 30, hx, hy); g.lineStyle(3.5, 0xc89a62, 1); g.lineBetween(x + 2, y - 30, hx, hy); g.fillStyle(0x120d08, 1); g.fillTriangle(x - 10, y - 40, x + 9, y - 43, x + 3, y - 20); g.fillStyle(0xc8d0d8, 1); g.fillTriangle(x - 7, y - 38, x + 6, y - 40, x + 2, y - 24);
}
/** The Second Opinion. Hospital ship, of a sort. */
function vessel(g: G, x: number, y: number, t: number, aboard: number): void {
  if (x < -240) return; const b = Math.sin(t * 1.5) * 3; y += b; const poly = (c: number, q: [number, number][], a = 1): void => fillPts(g, q.map(([dx, dy]) => ({ x: x + dx, y: y + dy })), c, a);
  g.fillStyle(0xb8d89a, 0.3); g.fillEllipse(x, y + 74, 320, 40); poly(0x0e0a08, [[-166, -26], [150, -34], [118, 78], [-124, 78]]); poly(0x2a5a5a, [[-160, -22], [143, -29], [114, 73], [-120, 73]]); poly(0x3a7a74, [[-160, -22], [143, -29], [139, -10], [-154, -3]]); poly(0xf0e4c0, [[-154, -3], [139, -10], [137, -3], [-152, 4]]);
  for (let i = 0; i < 5; i++) { g.lineStyle(1.6, 0x1c3f3f, 0.8); g.lineBetween(x - 142 + i * 6, y + 18 + i * 12, x + 130 - i * 5, y + 12 + i * 12); } for (let i = 0; i < 6; i++) { g.fillStyle(0x0e0a08, 1); g.fillCircle(x - 112 + i * 42, y + 24, 9); g.fillStyle(0xffd88a, 1); g.fillCircle(x - 112 + i * 42, y + 24, 6); }
  poly(0x0e0a08, [[-96, -86], [-14, -86], [-10, -22], [-100, -20]]); poly(0xe8dcc0, [[-92, -82], [-18, -82], [-14, -26], [-96, -24]]); poly(0x8a3a3a, [[-104, -96], [-6, -96], [-12, -82], [-98, -82]]); g.fillStyle(0xffffff, 1); g.fillCircle(x - 55, y - 54, 17); g.fillStyle(0xb83a4a, 1); g.fillRect(x - 59, y - 66, 8, 24); g.fillRect(x - 67, y - 58, 24, 8);
  g.fillStyle(0x0e0a08, 1); g.fillRect(x + 40, y - 236, 12, 212); g.fillStyle(0x8a6238, 1); g.fillRect(x + 42, y - 234, 7, 210); const f = Math.sin(t * 2) * 6; poly(0x0e0a08, [[-24, -216], [134, -220], [128 + f, -70], [-10 + f, -64]]); poly(0xe8e0c8, [[-19, -211], [129, -215], [123 + f, -75], [-6 + f, -69]]); poly(0xc8bfa0, [[55, -213], [129, -215], [123 + f, -75], [58 + f, -72]]); g.fillStyle(0x3a7a4a, 1); g.fillEllipse(x + 52 + f * 0.5, y - 142, 40, 40); g.fillStyle(0xe8e0c8, 1); g.fillEllipse(x + 52 + f * 0.5, y - 142, 28, 28); g.fillStyle(0x3a7a4a, 1); g.fillRect(x + 48 + f * 0.5, y - 176, 8, 72);
  for (let i = 0; i < Math.min(9, aboard); i++) { const hx = x + 4 + i * 14, hy = y - 40 + (i % 2) * 5 + Math.sin(t * 5 + i) * 2; g.fillStyle(0x0e0a08, 1); g.fillCircle(hx, hy, 9.5); g.fillStyle([0xe0b890, 0xb08060, 0xd8a888][i % 3], 1); g.fillCircle(hx, hy, 8); g.fillStyle(0x0e0a08, 1); g.fillCircle(hx - 3, hy - 1, 1.6); g.fillCircle(hx + 3, hy - 1, 1.6); }
}
export const stiltWalls: Solid[] = ([[0, 84, 40, 716], [330, 0, 130, 206], [330, 294, 130, 186], [740, 0, 130, 206], [740, 294, 130, 186], [0, 400, 971, 80], [1059, 400, 141, 80], [0, 480, 330, 320], [700, 480, 140, 30], [700, 598, 140, 202], [0, 640, 1200, 160], [1160, 0, 40, 800],
  [98, 84, 114, 66], [540, 84, 120, 66], [955, 84, 120, 66], [1096, 486, 64, 58]] as const).map(([x, y, w, h]) => ({ kind: 'rect' as const, x, y, w, h }));
/** Stilthaven's last stagings, at night, with the mire under them. */
export function stiltRoom(g: G): void {
  const r = mulberry(41); g.fillStyle(0x0c1410, 1); g.fillRect(0, 0, 1200, 800); for (let i = 0; i < 160; i++) { const x = r() * 1200, y = r() * 800, w = 50 + r() * 150; g.fillStyle([0x122018, 0x0f1a16, 0x16281c, 0x101e22][i % 4], 0.7); g.fillEllipse(x, y, w, w * 0.32); }
  for (let i = 0; i < 46; i++) { const x = r() * 1200, y = r() * 800; g.fillStyle(0x3a5a2a, 0.55); g.fillEllipse(x, y, 22 + r() * 26, 9 + r() * 7); g.fillStyle(0x5a7a3a, 0.5); g.fillEllipse(x - 3, y - 2, 12, 5); if (i % 6 === 0) { g.fillStyle(0xe8b8d8, 0.9); for (let n = 0; n < 5; n++) g.fillCircle(x + Math.cos(n * 1.256) * 4, y - 5 + Math.sin(n * 1.256) * 3, 3); } }
  for (const [x, y, h] of [[395, 380, 150], [806, 170, 110], [60, 470, 90], [770, 474, 80], [1140, 470, 70], [440, 720, 100], [900, 740, 120], [1110, 770, 90], [620, 760, 70]]) { fillPts(g, wobble(x, y + 4, h * 0.6, h * 0.2, 0, x, 0.06), 0x9ab88a, 0.16); fang(g, x, y, h, (x % 3) * 8 - 8); }
  DECKS.forEach((d) => {
    for (let n = 0; n <= Math.floor(d.w / 58); n++) { const x = d.x + 12 + n * 58; g.fillStyle(0x080604, 1); g.fillRect(x - 7, d.y + d.h - 4, 14, 44); g.fillStyle(0x3e2c1c, 1); g.fillRect(x - 4, d.y + d.h - 4, 8, 40); g.lineStyle(2, 0x9ab88a, 0.4); g.strokeEllipse(x, d.y + d.h + 40, 26, 8); }
    g.fillStyle(0x080604, 1); g.fillRect(d.x - 5, d.y - 5, d.w + 10, d.h + 16); g.fillStyle(0x46321e, 1); g.fillRect(d.x - 1, d.y + d.h - 2, d.w + 2, 9); for (let y = d.y; y < d.y + d.h - 2; y += 15) { let x = d.x - 1; while (x < d.x + d.w) { const w = Math.min(d.x + d.w + 1 - x, 60 + r() * 90); g.fillStyle([0x6a5034, 0x5e462c, 0x745a3a, 0x654a2e][Math.floor(r() * 4)], 1); g.fillRect(x, y, w - 1.6, 13.4); g.fillStyle(0x8a6c48, 0.45); g.fillRect(x, y, w - 1.6, 2); g.fillStyle(0x2a1c10, 0.8); g.fillCircle(x + 5, y + 7, 1.4); g.fillCircle(x + w - 7, y + 7, 1.4); if (r() < 0.12) { g.fillStyle(0x3e5a2a, 0.5); g.fillEllipse(x + w / 2, y + 7, 30, 9); } x += w; } }
  });
  // Huts, back to the weather. The doors have been knocked on.
  const hut = (x: number, y: number, w: number, c: number, roof: number): void => { g.fillStyle(0x05060a, 0.4); g.fillEllipse(x, y + 4, w * 1.14, 18); g.fillStyle(0x0e0a06, 1); g.fillRect(x - w / 2 - 3, y - 66, w + 6, 68); g.fillStyle(c, 1); g.fillRect(x - w / 2, y - 63, w, 62); for (let n = 1; n < w / 13; n++) { g.fillStyle(dim(c, 0.3), 1); g.fillRect(x - w / 2 + n * 13, y - 63, 1.8, 62); } g.fillStyle(0x0e0a06, 1); g.fillRoundedRect(x - 15, y - 45, 30, 46, { tl: 12, tr: 12, bl: 0, br: 0 }); g.fillStyle(0x2a1a10, 1); g.fillRoundedRect(x - 12, y - 42, 24, 42, { tl: 10, tr: 10, bl: 0, br: 0 }); for (const s of [-1, 1]) if (w > 90) { g.fillStyle(0x0e0a06, 1); g.fillCircle(x + s * w * 0.33, y - 34, 10); g.fillStyle(0xffd88a, 1); g.fillCircle(x + s * w * 0.33, y - 34, 7.4); g.fillStyle(0x0e0a06, 1); g.fillRect(x + s * w * 0.33 - 1, y - 42, 2, 16); } g.fillStyle(0x0e0a06, 1); g.fillTriangle(x - w / 2 - 15, y - 58, x + w / 2 + 15, y - 58, x, y - 108); g.fillStyle(roof, 1); g.fillTriangle(x - w / 2 - 9, y - 61, x + w / 2 + 9, y - 61, x, y - 102); for (let n = 0; n < 5; n++) { g.lineStyle(2, dim(roof, 0.4), 0.8); g.lineBetween(x, y - 101, x - w / 2 + n * (w / 4), y - 62); } };
  hut(155, 150, 112, 0x5a4a3a, 0x7a8a4a); hut(600, 150, 116, 0x6a4a3a, 0x8a5a3a); hut(1015, 150, 116, 0x4a5a5a, 0x5a7a5a); hut(1128, 546, 62, 0x6a5a4a, 0x8a7a3a);
  for (const [x, y] of [[312, 180], [476, 384], [724, 180], [886, 384], [1144, 180], [856, 626], [684, 626]]) { g.fillStyle(0x0e0a06, 1); g.fillRect(x - 3.5, y - 48, 7, 50); g.fillStyle(0x0e0a06, 1); g.fillRoundedRect(x - 9, y - 66, 18, 21, 4); g.fillStyle(0xffd88a, 1); g.fillRoundedRect(x - 6, y - 63, 12, 15, 3); for (let i = 3; i > 0; i--) { g.fillStyle(0xffc46a, 0.05); g.fillCircle(x, y - 54, i * 28); } }
  for (const [a, b] of [[{ x: 212, y: 96 }, { x: 322, y: 140 }], [{ x: 660, y: 96 }, { x: 738, y: 150 }], [{ x: 872, y: 150 }, { x: 955, y: 96 }]]) { rope(g, a, b, SILK, 2, 0.7); for (let i = 1; i < 4; i++) { const k = i / 4; g.fillStyle([0xa83a4a, 0xe8dcc0, 0x4a6a8a][i - 1], 1); g.fillRect(a.x + (b.x - a.x) * k - 7, a.y + (b.y - a.y) * k + 6, 14, 19); } }
}
