import { mixC, stroke, type G } from '../../../../isles/art/IsleArt';
import type { NpcLook } from '../../../../isles/IslesTypes';
import { along, clamp01, dist, isleHusk, toSegment, type Host, type Job, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_DELIVERED, T_GROUND, T_LIVE, type Pt } from '../../JourneyTypes';
import { handWheel, spray } from '../kit';
import { nearFirst, puffs } from './wind';

const COLLECTOR = isleHusk('air', 'collector');

// ── 1. The lung breathes ─────────────────────────────────────────────

/** The windpipe, from the mouth down through three galleries. Air goes this way out, and comes back the same way in. */
const PIPE: Pt[] = [{ x: 600, y: 150 }, { x: 140, y: 178 }, { x: 140, y: 372 }, { x: 1060, y: 374 }, { x: 1060, y: 590 }, { x: 60, y: 600 }];
const PLEN = PIPE.slice(1).reduce((n, p, i) => n + dist(p, PIPE[i]), 0);
const CORDS: Pt[] = [{ x: 380, y: 176 }, { x: 290, y: 372 }, { x: 570, y: 372 }, { x: 860, y: 372 }, { x: 830, y: 596 }, { x: 330, y: 596 }];
const RAILS: Pt[] = [{ x: 262, y: 214 }, { x: 500, y: 214 }, { x: 180, y: 350 }, { x: 430, y: 330 }, { x: 740, y: 330 }, { x: 1020, y: 350 }, { x: 690, y: 548 }, { x: 460, y: 650 }, { x: 200, y: 548 }];
const VALVE: Pt = { x: 660, y: 420 }, MOUTH: Pt = { x: 600, y: 106 };
/** Seconds of each part of a breath: out, still, in, still. */
const PARTS = [4.4, 2.6, 3.8, 2.8], BREATH = PARTS.reduce((a, b) => a + b, 0);
interface Air { part: number; left: number; k: number }
function air(v: View): Air { let t = v.v[0]; for (let i = 0; i < 4; i++) { if (t < PARTS[i] || i === 3) { const q = t / PARTS[i], up = clamp01(Math.min(q * 5, (1 - q) * 5)); return { part: i, left: PARTS[i] - t, k: i === 0 ? up : i === 2 ? -up : 0 }; } t -= PARTS[i]; } return { part: 0, left: 1, k: 0 }; }
/** How far down the pipe a point is, and which way the pipe runs there. */
function pipeAt(p: Pt): { at: number; ux: number; uy: number } {
  let best = { d: 1e9, at: 0, ux: -1, uy: 0 }, gone = 0;
  for (let i = 1; i < PIPE.length; i++) { const a = PIPE[i - 1], b = PIPE[i], l = dist(a, b), q = toSegment(p, a, b); if (q.d < best.d) best = { d: q.d, at: gone + q.k * l, ux: (b.x - a.x) / l, uy: (b.y - a.y) / l }; gone += l; }
  return best;
}
const holding = (v: View, id: number): boolean => !!(v.v[3] & (1 << id));
const cut = (v: View, i: number): boolean => !!(v.v[4] & (1 << i));
/** v: [seconds into this breath, bleed valve (s), it has coughed, who is holding on (bits), cords cut (bits), then how far through each of the six]. */
export const breathing: Script = {
  name: 'cut the lung loose between breaths',
  crew: 2,
  begin: (h) => { h.v.push(1.2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); h.tally(0, 6); },
  tick: (h) => {
    const v = h.v, was = air(h), rate = v[2] ? 1.2 : 1;
    v[0] = (v[0] + h.dt * rate) % BREATH; v[1] = Math.max(0, v[1] - h.dt);
    const now = air(h);
    if (now.part !== was.part) h.sfx(now.part === 0 ? 'gust' : now.part === 2 ? 'fear-breath' : 'hush', now.part % 2 ? 0.4 : 0.9);
    // Anybody with both hands round something stays where they are.
    v[3] = 0;
    for (const p of h.people) if (p.hold && (RAILS.some((r) => dist(r, p) < 60) || (now.part !== 2 && CORDS.some((c, i) => !cut(h, i) && dist(c, p) < 60)))) v[3] |= 1 << p.id;
    // What it does with what it breathes in.
    if (now.k < -0.4) {
      for (const p of h.people) if (dist(p, MOUTH) < 92 && !holding(h, p.id)) { h.hurt(p.id, 30); h.shove(p.id, p.x < 600 ? -520 : 520, 700); h.fx('chew', p.x, p.y); h.sfx('claw', 0.8); }
      for (const k of h.husks) if (dist(k, MOUTH) < 96) { h.fx('chew', k.x, k.y); k.takeForeignDamage(260 * h.dt + 6); }
    }
    const n = CORDS.filter((_, i) => cut(h, i)).length;
    h.progress((n + CORDS.reduce((s, _, i) => s + (cut(h, i) ? 0 : v[5 + i]), 0)) / 6);
    if (n >= 6) { h.sfx('stretch', 1); h.sfx('gust', 1); h.fx('sigh', 600, 100); h.done(); }
  },
  focus: (v, _who, see) => {
    const a = air(v);
    RAILS.forEach((r, i) => see(20 + i, r.x, r.y, a.part === 2 ? 'HOLD ON' : 'Hold the rail', 0, 62));
    if (a.part !== 2) CORDS.forEach((c, i) => { if (!cut(v, i)) see(i, c.x, c.y, 'Saw through the cord', v.v[5 + i], 62); });
    see(40, VALVE.x, VALVE.y, 'Bleed the valve: it draws in softer', 0, 60);
  },
  use: (h, key, p) => {
    const v = h.v, a = air(h);
    if (key === 40) { v[1] = h.party === 1 ? 6 : 0.5; if (h.rnd() < h.dt * 2) h.sfx('gear-turn', 0.35); return; }
    if (key >= 20 || cut(h, key)) return;
    v[5 + key] += (h.dt / (h.party === 1 ? 2.3 : 3.8)) * p.rate * (a.part === 0 ? 0.65 : 1);
    if (h.rnd() < h.dt * 3) h.sfx('slash', 0.25);
    if (v[5 + key] < 1) return;
    v[4] |= 1 << key; h.fx('snap', CORDS[key].x, CORDS[key].y); h.sfx('snap-back', 0.9); h.shards(1);
    const n = CORDS.filter((_, i) => cut(h, i)).length; h.tally(n, 6);
    if (n === 3) { // It notices.
      v[2] = 1; v[0] = 0; h.sfx('roar', 0.8); h.fx('cough', 600, 100); h.say('It coughed. It is breathing quicker now. I do not think it likes us.');
      for (const q of h.people) if (!holding(h, q.id)) { const d = pipeAt(q); h.shove(q.id, d.ux * 620, d.uy * 620); }
      h.summon(COLLECTOR); h.summon(null);
    } else if (n === 5) h.say('One cord left. The whole ceiling is leaning on it.');
    else if (n < 6) h.say(['There. One. It did not even wake up.', 'Two. Mind the ends, they whip.', '', 'Four! It is wheezing.'][n - 1]);
  },
  jobs: (h, p) => {
    const a = air(h), here = pipeAt(p).at, far = (q: Pt): number => Math.abs(pipeAt(q).at - here) + dist(p, q) * 0.1, drawing = a.part === 2 || (a.part === 1 && a.left < 1.15) || (a.part === 2 && a.left > 0.2);
    if (drawing) {
      const r = RAILS.map((q, i) => ({ q, i })).sort((x, y) => far(x.q) - far(y.q))[0];
      const out: Job[] = [{ key: `rail${r.i}`, ...r.q, work: true, many: true, all: true, near: 30 }];
      if (p.bot && Math.abs(here - pipeAt(VALVE).at) < 330 && !h.people.some((q) => q.id !== p.id && q.hold && dist(q, VALVE) < 56)) out.unshift({ key: 'valve', ...VALVE, work: true });
      return out;
    }
    return CORDS.map((c, i) => ({ c, i })).filter((q) => !cut(h, q.i)).sort((x, y) => far(x.c) - far(y.c)).map(({ c, i }): Job => ({ key: `cord${i}`, ...c, work: true, near: 30 }));
  },
  drift: (v, x, y, who) => {
    const a = air(v); if (!a.k || (who >= 0 && holding(v, who))) return null;
    const d = pipeAt({ x, y }), f = a.k > 0 ? 165 : (v.v[2] ? 320 : 275) * (v.v[1] > 0 ? 0.36 : 1);
    return { x: d.ux * a.k * f, y: d.uy * a.k * f };
  },
  danger: (v, x, y) => air(v).k < 0 && Math.hypot(x - MOUTH.x, y - MOUTH.y) < 120,
  goal: (v) => { const a = air(v); return a.part === 2 ? 'It is drawing in. Hold on to a rail!' : a.part === 0 ? 'It is breathing out. Run with it' : a.part === 1 && a.left < 1.2 ? 'Rail! Now!' : 'It is still. Cut the cords!'; },
  gauge: (v) => { const a = air(v), s = Math.ceil(a.left); return a.part === 0 ? { label: `BREATHING OUT ${s}s`, k: a.left / PARTS[0], color: 0x9ae0ff } : a.part === 1 ? { label: `IT DRAWS IN ${s}s`, k: 1 - a.left / PARTS[1], color: 0xffc85a, urgent: a.left < 1.4 } : a.part === 2 ? { label: `HOLD ON ${s}s`, k: a.left / PARTS[2], color: 0xff6a5a, urgent: true } : { label: `STILL ${s}s`, k: a.left / PARTS[3], color: 0x8ae0a0 }; },
  paint: ({ g, hi, air: over, v, t, ring, arrow, bar }) => {
    const a = air(v), n = CORDS.filter((_, i) => cut(v, i)).length, dead = n >= 6, full = dead ? 0 : a.part === 0 ? a.left / PARTS[0] : a.part === 1 ? 0.04 : a.part === 2 ? 1 - a.left / PARTS[2] : 1;
    // The bellows over the door: folds of old leather, brass at every seam, and a throat.
    const w = 330, sag = n * 5, deep = 20 + full * 34;
    for (let i = 4; i >= 0; i--) { const q = i / 4, ww = w * (1 - q * 0.22), y = 62 + deep * (1 - q) + sag * (1 - q); g.fillStyle(0x140a08, 1); g.fillEllipse(600, y, ww + 14, 74 - i * 5); g.fillStyle(mixC(0x7a3e2c, 0xb8684a, 1 - q), 1); g.fillEllipse(600, y - 2, ww, 64 - i * 5); g.fillStyle(0xe8a878, 0.35); g.fillEllipse(600, y - 16, ww * 0.8, 14); for (let s = -5; s <= 5; s++) { g.fillStyle(0xe8b84a, 1); g.fillCircle(600 + s * ww * 0.088, y + 17 - Math.abs(s) * 1.6, 2.6); } }
    const my = 78 + deep + sag, gape = dead ? 8 : 24 + Math.abs(a.k) * 22;
    g.fillStyle(0x140a08, 1); g.fillEllipse(600, my, 156, gape + 18); g.fillStyle(0xc89a3a, 1); g.fillEllipse(600, my, 146, gape + 10); g.fillStyle(0x0a0406, 1); g.fillEllipse(600, my, 128, gape);
    const snap = a.k < 0 ? Math.abs(Math.sin(t * 9)) : 0.5; for (let i = -4; i <= 4; i++) { const x = 600 + i * 13, e = Math.sqrt(1 - (i / 5) ** 2) * gape * 0.5; g.fillStyle(0xe8dcc0, 1); g.fillTriangle(x - 5, my - e, x + 5, my - e, x, my - e + 13 * snap); g.fillTriangle(x - 5, my + e, x + 5, my + e, x, my + e - 13 * snap); }
    // The air itself.
    if (a.k) for (let i = 0; i < 44; i++) {
      const dir = Math.sign(a.k), u = (((i * 0.0617 + dir * t * (a.k > 0 ? 0.16 : 0.26)) % 1) + 1) % 1, p = along(PIPE, u), d = pipeAt(p), off = (((i * 53) % 120) - 60) * (Math.abs(d.uy) > 0.5 ? 0.6 : 1), l = 26 + (i % 4) * 14, x = p.x - d.uy * off, y = p.y + d.ux * off;
      over.lineStyle(2 + (i % 3), a.k > 0 ? 0xd8f4ff : 0xffd8c8, 0.55 * Math.abs(a.k)); over.lineBetween(x, y, x - d.ux * dir * l, y - d.uy * dir * l); over.lineBetween(x, y, x - d.ux * dir * 9 - d.uy * 5, y - d.uy * dir * 9 + d.ux * 5);
    }
    if (a.part === 1 && a.left < 1.6) for (let i = 0; i < 9; i++) { const p = along(PIPE, 0.04 + i * 0.11), d = pipeAt(p); arrow(p.x, p.y, Math.atan2(-d.uy, -d.ux), 0xff8a5a, 0.4 + 0.5 * Math.abs(Math.sin(t * 8))); }
    const grab = a.part === 2 || (a.part === 1 && a.left < 1.6);
    RAILS.forEach((r) => {
      g.fillStyle(0x080606, 0.45); g.fillEllipse(r.x, r.y + 4, 84, 16);
      for (const s of [-1, 1]) { g.fillStyle(0x1a120a, 1); g.fillRoundedRect(r.x + s * 31 - 6, r.y - 27, 12, 32, 4); g.fillStyle(0xb8842c, 1); g.fillRoundedRect(r.x + s * 31 - 4, r.y - 25, 8, 28, 3); g.fillStyle(0xffe08a, 1); g.fillCircle(r.x + s * 31, r.y - 27, 5); }
      g.lineStyle(10, 0x1a120a, 1); g.lineBetween(r.x - 34, r.y - 18, r.x + 34, r.y - 18); g.lineStyle(6, 0xe8b84a, 1); g.lineBetween(r.x - 34, r.y - 18, r.x + 34, r.y - 18); g.lineStyle(2, 0xfff0b8, 1); g.lineBetween(r.x - 32, r.y - 20, r.x + 32, r.y - 20);
      if (grab) ring(r.x, r.y, 38, 0xffc85a);
    });
    CORDS.forEach((c, i) => {
      const k = v.v[5 + i], hot = !grab && !cut(v, i);
      g.fillStyle(0x080606, 0.5); g.fillEllipse(c.x, c.y + 4, 52, 18); g.lineStyle(9, 0x1a120a, 1); g.strokeEllipse(c.x, c.y + 1, 32, 14); g.lineStyle(5, 0xc89a3a, 1); g.strokeEllipse(c.x, c.y, 32, 14);
      if (cut(v, i)) { stroke(g, [{ x: c.x, y: c.y - 2 }, { x: c.x + 16, y: c.y - 18 }, { x: c.x + 36, y: c.y - 6 }, { x: c.x + 48, y: c.y + 6 }], 9, 0x1a0c0a); stroke(g, [{ x: c.x, y: c.y - 2 }, { x: c.x + 16, y: c.y - 18 }, { x: c.x + 36, y: c.y - 6 }, { x: c.x + 48, y: c.y + 6 }], 6, 0xa84a3a); for (let q = -1; q <= 1; q++) { g.lineStyle(2, 0xe8a07a, 1); g.lineBetween(c.x + 48, c.y + 6, c.x + 57, c.y + 6 + q * 5); } return; }
      const taut = a.part === 2 ? 1 : 0.5 + 0.3 * full, wob = a.part === 2 ? Math.sin(t * 46) * 3 : Math.sin(t * 2 + i) * (1 - taut) * 12, pts: Pt[] = []; for (let q = 0; q <= 8; q++) pts.push({ x: c.x + Math.sin((q / 8) * Math.PI) * wob, y: c.y - (q / 8) * 104 });
      stroke(hi, pts, 18 - k * 6, 0x1a0c0a); stroke(hi, pts, 13 - k * 5, a.part === 2 ? 0xe86a4a : 0xa84a3a); stroke(hi, pts.map((q) => ({ x: q.x - 3, y: q.y })), 3, 0xe8a07a);
      for (let q = 1; q < 8; q++) { hi.lineStyle(2, 0x5a1c18, 0.9); hi.lineBetween(pts[q].x - 6, pts[q].y + 3, pts[q].x + 6, pts[q].y - 3); }
      hi.fillStyle(0x1a120a, 1); hi.fillRoundedRect(c.x - 17, c.y - 116, 34, 16, 4); hi.fillStyle(0xc89a3a, 1); hi.fillRoundedRect(c.x - 14, c.y - 113, 28, 10, 3);
      if (hot) { ring(c.x, c.y, 36, 0x8affb0); if (k <= 0.01) arrow(c.x + 34, c.y - 62 + Math.sin(t * 4 + i) * 5, Math.PI * 0.75, 0x8affb0); }
      if (k > 0.01) bar(c.x, c.y - 128, 60, k, 0x8affb0);
    });
    // The bleed valve, whistling when it is open.
    const on = v.v[1] > 0; handWheel(g, VALVE.x, VALVE.y - 8, 19, on ? t * 4 : 0, 0x3a8ab8); if (grab && !on) ring(VALVE.x, VALVE.y + 6, 32, 0x6ac8ff);
    if (on) for (let i = 0; i < 5; i++) { const u = (t * 1.5 + i / 5) % 1; hi.fillStyle(0xe8f8ff, 0.7 * (1 - u)); hi.fillCircle(VALVE.x + 20 + u * 52, VALVE.y - 18 - u * 22 + Math.sin(i * 5) * 8, 5 + u * 11); }
  },
  onFx: (kind, [x, y]) => (kind === 'chew' ? { ms: 380, paint: ({ hi }, k) => spray(hi, x, y, k, 60, 9, 0xffe0c0) } : kind === 'snap' ? { ms: 520, paint: ({ hi }, k) => { spray(hi, x, y - 50, k, 90, 12, 0xe8a07a); hi.lineStyle(8 * (1 - k), 0xa84a3a, 1); hi.lineBetween(x, y - 104, x + Math.sin(k * 14) * 50, y - 60 - k * 60); } }
    : { ms: kind === 'sigh' ? 2600 : 1200, paint: ({ air: over }, k) => { for (let i = 0; i < 26; i++) { const q = clamp01(k * 1.5 - i * 0.012), p = along(PIPE, q * (0.3 + (i % 9) / 12)); over.fillStyle(0xffffff, 0.4 * (1 - k)); over.fillCircle(p.x + ((i * 37) % 90) - 45, p.y + ((i * 23) % 70) - 35, 16 + k * 30); } } }),
};

// ── 2. Give it back ──────────────────────────────────────────────────

/** Four marks, so nobody has to go by colour. */
export const INKS = [0xff6a5a, 0x4aa8ff, 0xffc83a, 0x5ad07a];
export function mark(g: G, kind: number, x: number, y: number, s: number, c = INKS[kind]): void {
  g.fillStyle(c, 1);
  if (kind === 0) g.fillCircle(x, y, s * 0.62);
  else if (kind === 1) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? s * 0.36 : s * 0.82; if (i) g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fillPath(); } else if (kind === 2) { g.beginPath(); for (let i = 0; i <= 12; i++) { const a = -1.9 + (i / 12) * 3.8; g.lineTo(x + Math.cos(a) * s * 0.7, y + Math.sin(a) * s * 0.7); } for (let i = 12; i >= 0; i--) { const a = -1.25 + (i / 12) * 2.5; g.lineTo(x - s * 0.26 + Math.cos(a) * s * 0.62, y + Math.sin(a) * s * 0.7); } g.closePath(); g.fillPath(); } else { g.fillTriangle(x, y - s * 0.85, x + s * 0.6, y - s * 0.1, x - s * 0.6, y - s * 0.1); g.fillTriangle(x - s * 0.6, y - s * 0.1, x + s * 0.6, y - s * 0.1, x, y + s * 0.85); }
}
/** A corked breath: something in there goes round and round. */
export function bottle(g: G, x: number, y: number, s: number, kind: number, life: number, t: number): void {
  const wob = life < 0.35 ? Math.sin(t * 34) * 2 : 0; x += wob;
  g.fillStyle(0x0c1420, 1); g.fillRoundedRect(x - 15 * s, y - 16 * s, 30 * s, 35 * s, 11 * s); g.fillRect(x - 8 * s, y - 27 * s, 16 * s, 14 * s);
  g.fillStyle(0xd0ecf8, 1); g.fillRoundedRect(x - 12 * s, y - 13 * s, 24 * s, 29 * s, 9 * s); g.fillRect(x - 5 * s, y - 24 * s, 10 * s, 12 * s);
  const h = 25 * s * clamp01(life); g.fillStyle(mixC(INKS[kind], 0xffffff, 0.35), 0.75); g.fillRoundedRect(x - 10 * s, y + 14 * s - h, 20 * s, h, Math.min(7 * s, h / 2));
  for (let i = 0; i < 3; i++) { const a = t * 3 + i * 2.1; g.fillStyle(0xffffff, 0.8); g.fillCircle(x + Math.cos(a) * 6 * s, y + 3 * s + Math.sin(a) * 7 * s * life, 2.2 * s); }
  g.fillStyle(0x2a1a10, 1); g.fillRoundedRect(x - 6.5 * s, y - 33 * s, 13 * s, 11 * s, 3); g.fillStyle(0xc89860, 1); g.fillRoundedRect(x - 5 * s, y - 31.5 * s, 10 * s, 8 * s, 2);
  g.fillStyle(0xfff8e8, 1); g.fillCircle(x, y + 3 * s, 9 * s); mark(g, kind, x, y + 3 * s, 8.5 * s); g.fillStyle(0xffffff, 0.85); g.fillEllipse(x - 7 * s, y - 6 * s, 4 * s, 10 * s);
}
const BEDS: (Pt & { kind: number })[] = [{ x: 126, y: 340, kind: 0 }, { x: 276, y: 340, kind: 1 }, { x: 126, y: 510, kind: 2 }, { x: 276, y: 540, kind: 3 }, { x: 876, y: 340, kind: 1 }, { x: 1030, y: 340, kind: 0 }, { x: 876, y: 540, kind: 3 }, { x: 1050, y: 510, kind: 2 }];
const SLEEPERS: NpcLook[] = [
  { body: 0xe0a878, accent: 0xff6a5a, hat: 'beanie' }, { body: 0xb87a50, accent: 0x4aa8ff, hat: 'none', traits: ['beard'] }, { body: 0xf0c8a0, accent: 0xffc83a, hat: 'none', size: 0.76 }, { body: 0x9a6a4a, accent: 0x5ad07a, hat: 'bandana' },
  { body: 0xd8986a, accent: 0x4aa8ff, hat: 'cap', traits: ['glasses'] }, { body: 0xe8b890, accent: 0xff6a5a, hat: 'none', size: 0.8 }, { body: 0xc88a60, accent: 0x5ad07a, hat: 'tophat', traits: ['cane'] }, { body: 0xf0d0b0, accent: 0xffc83a, hat: 'hood' },
];
const BELT = 206, CRANK: Pt = { x: 170, y: 262 }, CHUTE: Pt = { x: 1112, y: 262 }, SLOTS = 7, LEAK = 15;
const ROB = 4 + SLOTS * 2, upAt = (b: Pt): Pt => ({ x: b.x + (b.x < 600 ? 62 : -62), y: b.y + 6 });
const awake = (v: View, i: number): boolean => !!(v.v[0] & (1 << i));
const wakes = (h: { party: number }): number => (h.party === 1 ? 7 : 8);
const bedFor = (v: View, kind: number): number => BEDS.findIndex((b, i) => b.kind === kind && !awake(v, i));
/** v: [who is awake (bits), belt running (s), pixels to the next bottle, how far the belt has gone, then each bottle's mark, then each one's breath 0–1, then which bed is being robbed (−1 none) and how far 0–1]. th: the bottles. DELIVERED: not there. */
export const bottling: Script = {
  name: 'give the sleepers their own breath back',
  crew: 2,
  begin: (h) => { h.v.push(0, 0, 40, 0); for (let i = 0; i < SLOTS * 2; i++) h.v.push(0); h.v.push(-1, 0); for (let i = 0; i < SLOTS; i++) h.th.push([-90, BELT, T_DELIVERED, 0]); h.tally(0, wakes(h)); },
  tick: (h) => {
    const v = h.v, n = BEDS.filter((_, i) => awake(h, i)).length, go = v[1] > 0 ? (n >= 4 ? 88 : 66) * h.dt : 0;
    v[1] = Math.max(0, v[1] - h.dt); v[3] = (v[3] + go) % 60; v[2] -= go;
    if (go && h.rnd() < h.dt * 1.6) h.sfx('gear-turn', 0.2);
    h.th.forEach((q, i) => {
      if (q[2] === T_LIVE) { q[0] += go; if (q[0] > 1130) { q[2] = T_DELIVERED; h.fx('crush', 1140, BELT, v[4 + i]); h.sfx('crystal-shatter', 0.45); } } else if (q[2] !== T_DELIVERED) {
        v[4 + SLOTS + i] -= h.dt / LEAK;
        if (v[4 + SLOTS + i] <= 0) { h.fx('pop', q[0], q[1] - 20, v[4 + i]); h.sfx('bubble', 0.7); q[2] = T_DELIVERED; q[0] = -90; }
      }
    });
    if (v[2] <= 0) {
      const i = h.th.findIndex((q) => q[2] === T_DELIVERED);
      v[2] = 138;
      if (i >= 0) {
        const about = h.th.flatMap((q, j) => (q[2] === T_DELIVERED || q[0] > 1000 ? [] : [v[4 + j]])), want = [0, 1, 2, 3].filter((k) => bedFor(h, k) >= 0 && !about.includes(k)), any = [0, 1, 2, 3].filter((k) => bedFor(h, k) >= 0);
        v[4 + i] = want.length ? want[Math.floor(h.rnd() * want.length)] : h.rnd() < 0.5 && any.length ? any[Math.floor(h.rnd() * any.length)] : Math.floor(h.rnd() * 4);
        v[4 + SLOTS + i] = 1; h.th[i] = [64, BELT, T_LIVE, 0];
      }
    }
    // From half way they come to collect it again.
    const at = v[ROB], thief = n >= 4 ? h.husks.map((k) => ({ i: BEDS.findIndex((b, q) => awake(h, q) && dist(k, upAt(b)) < 58), k })).find((q) => q.k.variant.id === COLLECTOR && q.i >= 0) : undefined;
    if (!thief) { v[ROB + 1] = Math.max(0, v[ROB + 1] - h.dt * 0.8); if (v[ROB + 1] <= 0) v[ROB] = -1; } else {
      if (at !== thief.i) { v[ROB] = thief.i; v[ROB + 1] = 0; h.sfx('fear-breath', 0.7); }
      v[ROB + 1] += h.dt / 4.2; if (v[ROB + 1] >= 1) { v[0] &= ~(1 << thief.i); v[ROB] = -1; v[ROB + 1] = 0; h.sfx('error-popup', 0.7); h.fx('robbed', BEDS[thief.i].x, BEDS[thief.i].y); h.tally(n - 1, wakes(h)); h.say('A Collector has had it straight back out of them! Keep them away from the ones who are up!'); }
    }
    h.progress(n / wakes(h));
    if (n >= wakes(h)) h.done();
  },
  focus: (v, who, see) => {
    const c = v.carrying(who);
    if (c >= 0) { BEDS.forEach((b, i) => { if (!awake(v, i) && b.kind === v.v[4 + c]) see(20 + i, b.x, b.y, 'Uncork it for them', 0, 74); }); see(40, CHUTE.x, CHUTE.y, 'Throw it away', 0, 50); return; }
    v.th.forEach((q, i) => { if (q[2] === T_LIVE || q[2] === T_GROUND) see(i, q[0], q[2] === T_LIVE ? q[1] + 34 : q[1], 'Take the bottle', 0, 66); });
    see(41, CRANK.x, CRANK.y, 'Crank the belt', 0, 58);
  },
  use: (h, key, p) => {
    const v = h.v, c = h.carrying(p.id);
    if (key === 41) { v[1] = h.party === 1 ? 7 : 0.45; return; }
    if (key < 20) { const q = h.th[key]; if (c < 0 && (q[2] === T_LIVE || q[2] === T_GROUND)) h.take(key, p.id); return; }
    if (c < 0) return;
    const i = key - 20; h.th[c] = [-90, BELT, T_DELIVERED, 0];
    if (key === 40) { h.sfx('crystal-shatter', 0.4); h.fx('crush', 1140, BELT, v[4 + c]); return; }
    v[0] |= 1 << i; h.fx('wake', BEDS[i].x, BEDS[i].y, i); h.sfx('dream-chime', 0.7); h.sfx('air-snipe', 0.35); h.shards(1);
    const n = BEDS.filter((_, j) => awake(h, j)).length; h.tally(n, wakes(h));
    if (n === 1) h.say('…Is it morning? Which one?', 'A debtor'); else if (n === 4 && n < wakes(h)) { h.say('Somebody has noticed the takings are down. Collectors! And the belt is running fast!'); h.sfx('error-popup', 0.7); h.summon(COLLECTOR); h.summon(COLLECTOR); } else if (n === 6) h.say('I have been asleep eleven years. Has anybody fed my dog?', 'A debtor');
  },
  jobs: (h, p) => {
    const v = h.v, c = h.carrying(p.id), out: Job[] = [];
    if (c >= 0) { const b = bedFor(h, v[4 + c]); return [b >= 0 ? { key: `bed${b}`, x: BEDS[b].x + (BEDS[b].x < 600 ? 44 : -44), y: BEDS[b].y + 14, work: true, near: 30 } : { key: 'bin', ...CHUTE, work: true }]; }
    const crank: Job = { key: 'crank', x: CRANK.x, y: CRANK.y + 8, work: true }, manned = h.people.some((q) => q.id !== p.id && q.hold && dist(q, CRANK) < 56);
    const spare = [0, 1, 2, 3].filter((k) => BEDS.filter((b, i) => b.kind === k && !awake(h, i)).length > h.th.filter((q, i) => q[2] === T_CARRIED && v[4 + i] === k).length);
    const picks = h.th.flatMap((q, i): Job[] => ((q[2] === T_GROUND || (q[2] === T_LIVE && q[0] > 90 && q[0] < 1040)) && spare.includes(v[4 + i]) ? [{ key: `b${i}`, x: Math.min(1080, q[0] + (q[2] === T_LIVE ? 26 : 0)), y: q[2] === T_LIVE ? BELT + 52 : q[1], work: true, near: 34 }] : []));
    if (h.party === 1) { if (v[1] < 0.7 && !picks.length || (dist(p, CRANK) < 56 && v[1] < 6)) out.push(crank); } else if (!manned) out.push(crank);
    out.push(...nearFirst(p, picks)); return out;
  },
  anchor: (h) => { const i = h.v[ROB]; return i >= 0 ? { ...upAt(BEDS[i]), r: 120 } : { x: 600, y: 400, r: 230 }; },
  // Collectors do not want you. They want what you gave away.
  lure: (h, k) => { if (k.variant.id !== COLLECTOR || BEDS.filter((_, i) => awake(h, i)).length < 4 || h.nearest(k.x, k.y, 78)) return null; const b = BEDS.filter((_, i) => awake(h, i)).sort((a, c) => dist(a, k) - dist(c, k))[0]; return b ? upAt(b) : null; },
  speed: (v, who) => (who >= 0 && v.carrying(who) >= 0 ? 0.92 : 1),
  goal: (v) => { const c = v.carrying(v.mySlot); return v.v[ROB] >= 0 ? 'A Collector is robbing somebody. Get it OFF them!' : c >= 0 ? 'Find the bed with the same mark, before it leaks away' : v.v[1] > 0 ? null : 'Somebody crank the belt!'; },
  paint: ({ g, hi, v, t, ring, arrow, bar, npc }) => {
    // The belt.
    g.fillStyle(0x0a0e14, 1); g.fillRect(-20, 166, 1240, 78); g.fillStyle(0x3a4654, 1); g.fillRect(-20, 172, 1240, 64); g.fillStyle(0x4c5a6a, 1); g.fillRect(-20, 176, 1240, 8);
    for (let x = -40; x < 1240; x += 60) { const q = x + v.v[3]; g.fillStyle(0x222c38, 1); g.fillRect(q, 174, 5, 60); g.fillStyle(0x6a7a8c, 0.8); g.fillRect(q + 5, 174, 2, 60); } for (let x = 10; x < 1200; x += 90) { g.fillStyle(0x0a0e14, 1); g.fillCircle(x, 243, 8); g.fillStyle(0x8a9aac, 1); g.fillCircle(x, 242, 5.5); g.lineStyle(2, 0x222c38, 1); const a = v.v[3] * 0.1; g.lineBetween(x - Math.cos(a) * 5, 242 - Math.sin(a) * 5, x + Math.cos(a) * 5, 242 + Math.sin(a) * 5); }
    // Where they come from, and where they go.
    for (const [x, s] of [[26, 1], [1156, -1]] as const) { hi.fillStyle(0x0a0e14, 1); hi.fillRoundedRect(x - 50, 132, 100, 128, 10); hi.fillStyle(0xb8842c, 1); hi.fillRoundedRect(x - 45, 137, 90, 118, 8); hi.fillStyle(0xe8b84a, 1); hi.fillRect(x - 38, 142, 76, 8); hi.fillStyle(0x0a0a10, 1); hi.fillRoundedRect(x - (s > 0 ? 12 : 36), 160, 48, 78, 5); for (let i = 0; i < 4; i++) { hi.fillStyle(0xfff0b0, 1); hi.fillCircle(x - 36 + i * 24, 249, 3); } }
    const run = v.v[1] > 0, bite = run ? Math.abs(Math.sin(t * 5)) * 24 : 8; for (let i = 0; i < 4; i++) { hi.fillStyle(0xc8d4e0, 1); hi.fillTriangle(1122 + i * 11, 162, 1132 + i * 11, 162, 1127 + i * 11, 174 + bite); hi.fillTriangle(1122 + i * 11, 236, 1132 + i * 11, 236, 1127 + i * 11, 224 - bite); }
    // The crank.
    const ca = run ? t * 6 : 0.6; g.fillStyle(0x080a0e, 0.45); g.fillEllipse(CRANK.x, CRANK.y + 10, 70, 22); g.fillStyle(0x0a0e14, 1); g.fillRoundedRect(CRANK.x - 21, CRANK.y - 34, 42, 46, 6); g.fillStyle(0x5a6a7c, 1); g.fillRoundedRect(CRANK.x - 17, CRANK.y - 30, 34, 38, 5); hi.lineStyle(9, 0x0a0e14, 1); hi.lineBetween(CRANK.x, CRANK.y - 12, CRANK.x + Math.cos(ca) * 25, CRANK.y - 12 + Math.sin(ca) * 25); hi.lineStyle(5, 0xd8dce4, 1); hi.lineBetween(CRANK.x, CRANK.y - 12, CRANK.x + Math.cos(ca) * 25, CRANK.y - 12 + Math.sin(ca) * 25); hi.fillStyle(0xc83a2a, 1); hi.fillCircle(CRANK.x + Math.cos(ca) * 25, CRANK.y - 12 + Math.sin(ca) * 25, 7);
    if (!run) { ring(CRANK.x, CRANK.y + 6, 38, 0xffd070); arrow(CRANK.x, CRANK.y - 58 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070); }
    const mine = v.carrying(v.mySlot), kind = mine >= 0 ? v.v[4 + mine] : -1;
    BEDS.forEach((b, i) => {
      const up = awake(v, i), x = b.x, y = b.y, c = INKS[b.kind], br = up ? 0 : Math.sin(t * 0.9 + i) * 1.5;
      g.fillStyle(0x0a1420, 0.35); g.fillEllipse(x, y + 32, 116, 26); g.fillStyle(0x141a24, 1); g.fillRoundedRect(x - 43, y - 56, 86, 94, 9);
      g.fillStyle(0xb8842c, 1); g.fillRoundedRect(x - 40, y - 53, 80, 24, 7); g.fillStyle(0xfff4dc, 1); g.fillCircle(x, y - 42, 12); mark(g, b.kind, x, y - 42, 12);
      g.fillStyle(0xf0f4fa, 1); g.fillRoundedRect(x - 37, y - 29, 74, 64, 6); g.fillStyle(0xd4dcec, 1); g.fillEllipse(x, y - 16, 52, 20);
      if (!up) { npc({ ...SLEEPERS[i], hat: 'none' }, x, y - 30, { look: Math.PI / 2, cower: true }); g.fillStyle(0x0a1420, 1); g.fillRect(x - 9, y - 16, 7, 2.5); g.fillRect(x + 3, y - 16, 7, 2.5); }
      g.fillStyle(0x141a24, 1); g.fillRoundedRect(x - 38, y - 3 - br, 76, 40 + br, 7); g.fillStyle(up ? mixC(c, 0x8090a0, 0.5) : c, 1); g.fillRoundedRect(x - 35, y - br, 70, 35 + br, 6); g.fillStyle(mixC(c, 0xffffff, 0.45), 1); g.fillRect(x - 35, y + 3 - br, 70, 5); for (let q = 0; q < 4; q++) { g.fillStyle(0xffffff, 0.3); g.fillRect(x - 28 + q * 17, y + 12, 8, 20); }
      if (up) { const q = upAt(b), robbed = v.v[ROB] === i; npc(SLEEPERS[i], q.x, q.y, { talking: !robbed, cower: robbed, look: x < 600 ? 0 : Math.PI }); if (robbed) { ring(q.x, q.y + 6, 40, 0xff5a4a); arrow(q.x, q.y - 66 + Math.sin(t * 9) * 5, Math.PI / 2, 0xff5a4a); bar(q.x, q.y - 42, 56, 1 - v.v[ROB + 1], 0xff5a4a); for (let n = 0; n < 4; n++) { const u = (t * 1.2 + n / 4) % 1; hi.fillStyle(c, 1 - u); hi.fillCircle(q.x + Math.sin(n * 3) * 8 + u * 26, q.y - 8 - u * 30, 5 * (1 - u)); } } }
      else { // The becalmed breathe about four times a minute.
        const u = (t * 0.22 + i * 0.21) % 1; hi.fillStyle(0xffffff, 0.55 * Math.sin(u * Math.PI)); hi.fillCircle(x + 12 + u * 14, y - 34 - u * 26, 3 + u * 5);
        if (kind === b.kind) { ring(x, y + 8, 56, c); arrow(x, y - 76 + Math.sin(t * 6) * 6, Math.PI / 2, c); }
      }
    });
    h_th(g, hi, v, t);   },
  onFx: (kind, n) => (kind === 'wake' ? { ms: 1100, paint: ({ hi }, k) => { const b = BEDS[n[2]]; puffs(hi, n[0], n[1] - 24, k, 80, 12); for (let i = 0; i < 8; i++) mark(hi, b.kind, n[0] + Math.sin(i * 2.4 + k * 5) * 40, n[1] - 20 - k * (60 + i * 9), 8 * (1 - k)); } }
    : { ms: 420, paint: ({ hi }, k) => spray(hi, n[0], n[1], k, 54, 10, mixC(INKS[n[2] ?? 0], 0xffffff, 0.5)) }),
};
function h_th(g: G, hi: G, v: View, t: number): void {
  v.th.forEach((q, i) => { if (q[2] === T_DELIVERED) return; const up = q[2] === T_CARRIED, l = up || q[2] === T_LIVE ? hi : g; if (q[2] === T_GROUND) { g.fillStyle(0xffffff, 0.25); g.fillEllipse(q[0], q[1] + 8, 60, 24); } bottle(l, q[0], q[1] - (up ? 50 : 4) + Math.sin(t * 3 + i) * 1.5, up ? 1.05 : 1, v.v[4 + i], v.v[4 + SLOTS + i], t); });
}
