import type Phaser from 'phaser';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb, shadeDark, shadeLight, TAU } from '../elements/kits/ElementVisuals';
import type { Fx, LabFight, Shot } from './LabFight';
import { type Minion, MINION } from './LabMinions';
import type { Look } from './Skill';

/** Everything a lab champion puts on the field, in the light of its own power dye. */
type G = Phaser.GameObjects.Graphics;
const rnd = (n: number): number => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
const poly = (g: G, p: readonly (readonly [number, number])[], c: number, a: number): void => { g.fillStyle(c, a); g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); g.closePath(); g.fillPath(); };
const star = (g: G, x: number, y: number, r: number, turn: number, c: number, a: number, points = 5): void => { const p: [number, number][] = []; for (let i = 0; i < points * 2; i++) { const q = turn + (i / (points * 2)) * TAU, d = i % 2 ? r * 0.44 : r; p.push([x + Math.cos(q) * d, y + Math.sin(q) * d]); } poly(g, p, c, a); };
const bolt = (g: G, x0: number, y0: number, x1: number, y1: number, w: number, c: number, a: number, seed: number, jag = 12): void => {
  const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 24)), nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny) || 1; let px = x0, py = y0; g.lineStyle(w, c, a);
  for (let i = 1; i <= n; i++) { const k = i / n, o = i === n ? 0 : (rnd(seed + i * 7.3) - 0.5) * 2 * jag, qx = x0 + (x1 - x0) * k + (nx / l) * o, qy = y0 + (y1 - y0) * k + (ny / l) * o; g.lineBetween(px, py, qx, qy); px = qx; py = qy; }
};
/** The colour a look insists on, mixed with the champion's own. */
const hueOf = (look: Look, c: number): number => (look === 'fire' ? 0xff7a20 : look === 'frost' ? 0x8ae0ff : look === 'thorn' ? 0x58a83a : look === 'spike' ? 0x9a7a52 : c);

function shotArt(g: G, floor: G, q: Shot, now: number, t: number): void {
  const { look, boom } = q.c.s, c = hueOf(look, q.c.color), lit = shadeLight(c, 0.5), dark = shadeDark(c, 0.45), a = Math.atan2(q.vy, q.vx), co = Math.cos(a), si = Math.sin(a), k = q.k < 1 ? 0.7 : 1, r = q.r * k; let { x, y } = q;
  const at = (u: number, v: number): [number, number] => [x + co * u - si * v, y + si * u + co * v], tail = (len: number, w: number, col = c, al = 0.4): void => poly(g, [at(0, -w), at(-len, 0), at(0, w)], col, al);
  if (q.lob) { const f = Math.min(1, (now - q.born) / q.lob.ms); floor.fillStyle(0x000000, 0.3); floor.fillEllipse(x, y + 4, r * 2.2, r * 1.1); floor.lineStyle(1.5, c, 0.35 + 0.4 * f); floor.strokeCircle(q.lob.x, q.lob.y, Math.max(20, boom) * (1.25 - 0.25 * f)); y -= Math.sin(f * Math.PI) * 74; }
  switch (look) {
    case 'bolt': tail(38, r * 0.8); poly(g, [at(r * 1.7, 0), at(0, -r * 0.8), at(-r * 1.4, 0), at(0, r * 0.8)], c, 1); poly(g, [at(r * 1.3, 0), at(0, -r * 0.35), at(-r * 0.7, 0), at(0, r * 0.35)], 0xffffff, 0.95); bolt(g, ...at(-8, -4), ...at(-40, 5), 1.5, lit, 0.8, Math.floor(now / 50), 6); break;
    case 'arrow': { const l = 22 * k; g.lineStyle(2.4, 0x7a5228, 1); g.lineBetween(...at(-l, 0), ...at(4, 0)); poly(g, [at(11, 0), at(2, -4), at(4, 0), at(2, 4)], shadeLight(c, 0.2), 1); for (const v of [-1, 1]) poly(g, [at(-l, 0), at(-l - 5, v * 4.4), at(-l + 5, v * 3.4), at(-l + 8, 0)], c, 1); if (q.gone > 260) tail(40, 2.4, lit, 0.35); break; }
    case 'bullet': case 'needle': tail(look === 'needle' ? 26 : 20, r * 0.8, c, 0.55); g.fillStyle(lit, 1); g.fillEllipse(x, y, r * 1.6, r * 1.6); g.fillStyle(0xffffff, 1); g.fillCircle(...at(r * 0.4, 0), r * 0.42); break;
    case 'shell': tail(30, r, c, 0.4); drawCritterOrb(g, x, y, r, c, 1); poly(g, [at(r * 1.5, 0), at(r * 0.3, -r * 0.8), at(r * 0.3, r * 0.8)], lit, 1); break;
    case 'crescent': { for (let i = 3; i > 0; i--) { g.lineStyle(3, c, 0.16 * i); g.beginPath(); g.arc(...at(-r * 0.6 - i * 7, 0), r, a - 1.05, a + 1.05); g.strokePath(); } g.lineStyle(7, c, 0.9); g.beginPath(); g.arc(...at(-r * 0.6, 0), r, a - 1.2, a + 1.2); g.strokePath(); g.lineStyle(2.4, 0xffffff, 1); g.beginPath(); g.arc(...at(-r * 0.52, 0), r, a - 1, a + 1); g.strokePath(); break; }
    case 'disc': { const s = t * 16; g.fillStyle(c, 0.22); g.fillCircle(x, y, r * 1.6); for (let i = 0; i < 6; i++) { const n = s + (i / 6) * TAU; poly(g, [[x + Math.cos(n) * r * 0.8, y + Math.sin(n) * r * 0.8], [x + Math.cos(n + 0.25) * r * 1.5, y + Math.sin(n + 0.25) * r * 1.5], [x + Math.cos(n + 0.6) * r * 0.8, y + Math.sin(n + 0.6) * r * 0.8]], lit, 1); } g.lineStyle(r * 0.42, c, 1); g.strokeCircle(x, y, r * 0.78); g.lineStyle(1.4, dark, 1); g.strokeCircle(x, y, r * 0.52); break; }
    case 'bomb': drawCritterOrb(g, x, y, r + 2, 0x35323e, 1); g.lineStyle(3, c, 1); g.beginPath(); g.arc(x, y, r + 1, a + 0.9, a + 2.2); g.strokePath(); drawCritterGlint(g, x, y, r + 2, 1); { const fx = x + 5, fy = y - r - 5 - Math.sin(t * 20); g.lineStyle(2, 0x8a6a3a, 1); g.lineBetween(x, y - r, fx, fy); star(g, fx, fy, 5 + Math.sin(t * 40) * 2, t * 9, 0xffd860, 1, 4); } break;
    case 'star': tail(24, r * 0.8, c, 0.45); star(g, x, y, r * 1.9, t * 7 + q.phase, c, 1); star(g, x, y, r, t * 7 + q.phase, 0xffffff, 0.9); break;
    case 'hook': { const f = q.c.owner; void f; for (let i = 1; i < 9; i++) { g.lineStyle(2, i % 2 ? 0x8a929e : 0xc8d0dc, 1); g.lineBetween(...at(-i * 7, 0), ...at(-i * 7 - 5, 0)); } g.lineStyle(3.4, lit, 1); g.beginPath(); g.arc(...at(2, 0), r, a - 2.2, a + 1.2); g.strokePath(); poly(g, [at(r * 1.7, 2), at(r * 0.4, -5), at(r * 0.2, 5)], c, 1); break; }
    case 'thorn': case 'spike': tail(20, r * 0.7); poly(g, [at(r * 2, 0), at(-r, -r * 0.8), at(-r * 0.4, 0), at(-r, r * 0.8)], c, 1); break;
    default: { for (let i = 4; i > 0; i--) { g.fillStyle(c, 0.12 * (5 - i)); g.fillCircle(...at(-i * r * 0.7, Math.sin(t * 14 + i) * 2), r * (1 - i * 0.16)); } g.fillStyle(c, 0.3); g.fillCircle(x, y, r * 1.6); drawCritterOrb(g, x, y, r, c, 1); g.fillStyle(0xffffff, 0.9); g.fillCircle(x - r * 0.2, y - r * 0.24, r * 0.4); }
  }
}

function fxArt(g: G, floor: G, e: Fx, now: number): void {
  const k = Math.min(1, (now - e.born) / e.ms), a = 1 - k, c = hueOf(e.look, e.color), lit = shadeLight(c, 0.5), { x, y, r } = e;
  switch (e.kind) {
    case 'arc': {
      const full = e.fan > 6, head = e.ang + e.dir * (-e.fan / 2 + e.fan * Math.min(1, k * 1.5)), len = Math.min(e.fan, full ? 4.4 : 1.7) * (full ? 1 : Math.min(1, k * 3)), n = 9, metal = e.look === 'steel' ? shadeLight(c, 0.25) : c;
      for (let i = 0; i < n; i++) { const q0 = head - e.dir * len * (i / n), q1 = head - e.dir * len * ((i + 1) / n), w = (1 - i / n) * r * 0.36, f = (1 - i / n) * a; poly(g, [[x + Math.cos(q0) * r, y + Math.sin(q0) * r], [x + Math.cos(q1) * r, y + Math.sin(q1) * r], [x + Math.cos(q1) * (r - w * 0.86), y + Math.sin(q1) * (r - w * 0.86)], [x + Math.cos(q0) * (r - w), y + Math.sin(q0) * (r - w)]], metal, 0.75 * f); }
      g.lineStyle(2.6, 0xffffff, 0.95 * a); g.beginPath(); g.arc(x, y, r * 0.985, Math.min(head, head - e.dir * len * 0.8), Math.max(head, head - e.dir * len * 0.8)); g.strokePath(); star(g, x + Math.cos(head) * r, y + Math.sin(head) * r, 6 * a, e.born, lit, a, 4); break;
    }
    case 'ring': g.lineStyle(5 * a + 1, c, 0.8 * a); g.strokeCircle(x, y, r * (0.3 + 0.7 * k)); g.lineStyle(1.6, 0xffffff, a); g.strokeCircle(x, y, r * (0.24 + 0.7 * k)); break;
    case 'beam': {
      const { x2, y2 } = e, held = e.look === 'steel' || e.look === 'thorn', dx = Math.cos(e.ang), dy = Math.sin(e.ang), nx = -dy, ny = dx;
      if (e.look === 'thorn') { const n = 14; let px = x, py = y; for (let i = 1; i <= n; i++) { const f = (i / n) * Math.min(1, k * 2.6), o = Math.sin(f * 9 - k * 14) * 16 * f * a, qx = x + (x2 - x) * f + nx * o, qy = y + (y2 - y) * f + ny * o; g.lineStyle(6 - i * 0.3, shadeDark(c, 0.3), a); g.lineBetween(px, py, qx, qy); g.lineStyle(2, lit, a); g.lineBetween(px, py, qx, qy); px = qx; py = qy; } star(g, px, py, 8 * a, e.born, lit, a, 4); break; }
      if (held) { const f = Math.sin(Math.min(1, k * 1.7) * Math.PI * 0.5), l = Math.hypot(x2 - x, y2 - y) * f; poly(g, [[x + nx * r * 0.55, y + ny * r * 0.55], [x + dx * l * 0.8 + nx * r * 0.7, y + dy * l * 0.8 + ny * r * 0.7], [x + dx * l, y + dy * l], [x + dx * l * 0.8 - nx * r * 0.7, y + dy * l * 0.8 - ny * r * 0.7], [x - nx * r * 0.55, y - ny * r * 0.55]], c, 0.5 * a); poly(g, [[x + nx * 2, y + ny * 2], [x + dx * l, y + dy * l], [x - nx * 2, y - ny * 2]], 0xffffff, a); for (const s of [-1, 1]) { g.lineStyle(1.5, lit, 0.7 * a); g.lineBetween(x + dx * l * 0.3 + nx * s * r, y + dy * l * 0.3 + ny * s * r, x + dx * l * 0.9 + nx * s * r, y + dy * l * 0.9 + ny * s * r); } break; }
      const w = r * 2 * (0.35 + 0.65 * a); g.lineStyle(w * 1.7, c, 0.18 * a); g.lineBetween(x, y, x2, y2); g.lineStyle(w, c, 0.65 * a); g.lineBetween(x, y, x2, y2); g.lineStyle(Math.max(1.4, w * 0.45), 0xffffff, a); g.lineBetween(x, y, x2, y2);
      if (e.look === 'bolt') { bolt(g, x, y, x2, y2, 2, lit, a, Math.floor(now / 40) + e.born, 10 + r); } else for (let i = 0; i < 9; i++) { const f = rnd(e.born + i), o = (rnd(e.born + i * 3) - 0.5) * (r * 3 + 30 * k); g.fillStyle(lit, a); g.fillCircle(x + (x2 - x) * f + nx * o, y + (y2 - y) * f + ny * o, 2.2 * a); }
      g.fillStyle(0xffffff, a); g.fillCircle(x, y, r * 1.1 * a + 2); break;
    }
    case 'burst': {
      const f = 1 - (1 - k) * (1 - k); floor.fillStyle(e.look === 'frost' ? 0xbcefff : 0x1c1420, 0.32 * a); floor.fillCircle(x, y, r * 0.9);
      g.fillStyle(c, 0.4 * a); g.fillCircle(x, y, r * f); g.fillStyle(0xffffff, 0.75 * a * a); g.fillCircle(x, y, r * 0.55 * f); g.lineStyle(4 * a + 1, lit, a); g.strokeCircle(x, y, r * f);
      const n = 10 + Math.round(r / 12);
      for (let i = 0; i < n; i++) {
        const q = (i / n) * TAU + rnd(e.born + i), d = r * f * (0.7 + 0.45 * rnd(i + e.born * 2)), px = x + Math.cos(q) * d, py = y + Math.sin(q) * d, s = r * 0.13 * a + 2;
        if (e.look === 'spike') poly(g, [[px - s, py + s * 0.6], [px, py - s * 3.2], [px + s, py + s * 0.6]], i % 2 ? c : lit, a); else if (e.look === 'frost') poly(g, [[x + Math.cos(q) * d * 0.6, y + Math.sin(q) * d * 0.6], [px - Math.sin(q) * s, py + Math.cos(q) * s], [x + Math.cos(q) * d * 1.2, y + Math.sin(q) * d * 1.2], [px + Math.sin(q) * s, py - Math.cos(q) * s]], i % 2 ? c : 0xffffff, 0.9 * a);
        else if (e.look === 'star' || e.look === 'holy') star(g, px, py, s * 1.2, q + k * 5, i % 2 ? lit : 0xffffff, a, 4); else { g.fillStyle(e.look === 'fire' || e.look === 'bomb' ? [0xffd040, 0xff7a20, 0x5a4a48][i % 3] : i % 2 ? c : lit, 0.8 * a); g.fillCircle(px, py - (e.look === 'fire' ? k * 14 : 0), s * 1.3); }
      }
      if (e.look === 'void') for (let i = 0; i < 3; i++) { g.lineStyle(3, 0x1a0830, a); g.beginPath(); g.arc(x, y, r * f * (0.4 + i * 0.2), k * 6 + i * 2, k * 6 + i * 2 + 2.2); g.strokePath(); } break;
    }
    case 'spark': for (let i = 0; i < 6; i++) { const q = (i / 6) * TAU + e.born; g.lineStyle(2.4 * a + 0.5, i % 2 ? c : 0xffffff, a); g.lineBetween(x + Math.cos(q) * r * k * 0.5, y + Math.sin(q) * r * k * 0.5, x + Math.cos(q) * r * (0.35 + 0.65 * k), y + Math.sin(q) * r * (0.35 + 0.65 * k)); } break;
    case 'zap': bolt(g, x, y, e.x2, e.y2, 5, c, 0.4 * a, Math.floor(now / 45), 13); bolt(g, x, y, e.x2, e.y2, 2, 0xffffff, a, Math.floor(now / 45), 13); break;
    case 'puff': for (let i = 0; i < 8; i++) { const q = (i / 8) * TAU + e.born, d = r * k; g.fillStyle(i % 2 ? c : lit, 0.6 * a); g.fillCircle(x + Math.cos(q) * d, y + Math.sin(q) * d - (e.look === 'fire' ? k * 12 : 0), r * 0.26 * a + 1); } break;
    case 'gain': for (let i = 0; i < 8; i++) { const f = (k + rnd(i)) % 1, px = x + (rnd(i + 9) - 0.5) * r * 1.9; g.fillStyle(i % 2 ? c : 0xffffff, a); g.fillRect(px - 1.2, y + r * 0.7 - f * r * 2, 2.4, 9); } g.lineStyle(3 * a, c, a); g.strokeEllipse(x, y + r * 0.6 - k * r * 1.4, r * 1.7, r * 0.55); break;
    case 'dodge': g.lineStyle(2, 0xffffff, a); g.strokeCircle(x, y, 20 + 14 * k); break;
    case 'ghost': floor.fillStyle(e.color, 0.34 * a); floor.fillCircle(x, y, r * (1 - 0.15 * k)); break;
    case 'charge': break;
  }
}

function minionArt(g: G, m: Minion, now: number, t: number): void {
  const st = MINION[m.kind], c = m.c.color, lit = shadeLight(c, 0.45), rise = Math.min(1, (now - m.born) / 380), r = st.r * (0.3 + 0.7 * rise), al = rise, f = m.facing, swing = Math.max(0, 1 - (now - m.swung) / 220), wind = m.strike > 0 ? 1 - Math.max(0, m.strike - now) / st.wind : 0;
  const { x } = m, y = m.y - Math.abs(Math.sin(m.march)) * 3, step = Math.sin(m.march) * r * 0.35, co = Math.cos(f), si = Math.sin(f);
  g.fillStyle(0x000000, 0.26 * al); g.fillEllipse(x, m.y + r * 1.15, r * 2, r * 0.6);
  if (m.kind === 'turret') {
    for (const s of [-1, 0, 1]) { g.lineStyle(4, 0x3a3844, al); g.lineBetween(x, y, x + s * r * 0.95, y + r * 1.1 - Math.abs(s) * 2); } drawCritterOrb(g, x, y - 2, r, shadeDark(c, 0.15), al); g.lineStyle(8, 0x34323e, al); g.lineBetween(x + co * r * 0.5, y - 2 + si * r * 0.5, x + co * (r + 11 - swing * 6), y - 2 + si * (r + 11 - swing * 6)); g.lineStyle(2, lit, al); g.lineBetween(x + co * r * 0.5, y - 4 + si * r * 0.5, x + co * (r + 9 - swing * 6), y - 4 + si * (r + 9 - swing * 6)); drawCritterEyes(g, x, y - 3, r * 0.8, f, al); if (swing > 0.6) star(g, x + co * (r + 16), y + si * (r + 16), 7, t * 9, 0xffe080, 1, 4);
  } else if (m.kind === 'wolf') {
    for (const [dx, dy] of [[-0.7, step], [0.7, -step]] as const) drawCritterBall(g, x + dx * r, y + r * 0.9 + dy * 0.6, r * 0.32, shadeDark(c, 0.3), al); poly(g, [[x - co * r * 0.8, y - si * r * 0.8], [x - co * r * 2.1, y - si * r * 1.4 - 4 + Math.sin(t * 9) * 3], [x - co * r * 0.6, y - si * r * 0.6 + r * 0.6]], lit, al);
    drawCritterOrb(g, x, y, r, c, al); for (const s of [-1, 1]) poly(g, [[x + s * r * 0.25, y - r * 0.8], [x + s * r * 0.72, y - r * 1.65], [x + s * r * 0.92, y - r * 0.5]], shadeDark(c, 0.2), al); drawCritterOrb(g, x + co * r * 0.75, y + r * 0.22 + si * r * 0.45, r * 0.42, lit, al); g.fillStyle(0x1a1418, al); g.fillCircle(x + co * r * 1.05, y + r * 0.12 + si * r * 0.6, r * 0.14); drawCritterEyes(g, x, y - r * 0.12, r * 0.85, f, al, { brow: 1 });
  } else {
    for (const s of [-1, 1]) drawCritterBall(g, x + s * r * 0.5, y + r * 0.95 + s * step * 0.5, r * 0.32, shadeDark(c, 0.45), al);
    if (m.kind === 'bomber') { const hot = wind > 0 && Math.sin(t * 40) > 0; drawCritterOrb(g, x, y, r * (1 + wind * 0.3), hot ? 0xff5030 : 0x3c3846, al); g.lineStyle(3, c, al); g.beginPath(); g.arc(x, y, r * 0.92, 0.3, Math.PI - 0.3); g.strokePath(); drawCritterEyes(g, x, y, r, f, al, { brow: 1 }); g.lineStyle(2, 0x9a7a4a, al); g.lineBetween(x, y - r, x + 4, y - r - 6); star(g, x + 4, y - r - 7, 5 + Math.sin(t * 40) * 1.5, t * 8, 0xffd860, al, 4); }
    else {
      drawCritterOrb(g, x, y, r, c, al); drawCritterEyes(g, x, y, r, f, al);
      if (m.kind === 'squire') { g.fillStyle(0xb8c0cc, al); g.beginPath(); g.arc(x, y - r * 0.1, r * 1.04, Math.PI + 0.35, -0.35); g.closePath(); g.fillPath(); poly(g, [[x - 2, y - r], [x + Math.sin(t * 5) * 2, y - r * 1.9], [x + 3, y - r]], lit, al); const a = f + (swing > 0 ? 1.4 - swing * 2.8 : -0.7 - wind * 0.9), hx = x + Math.cos(f + 0.9) * r * 1.2, hy = y + Math.sin(f + 0.9) * r * 1.2; g.lineStyle(4, 0x8a92a0, al); g.lineBetween(hx, hy, hx + Math.cos(a) * 19, hy + Math.sin(a) * 19); g.lineStyle(1.4, 0xffffff, al); g.lineBetween(hx, hy, hx + Math.cos(a) * 18, hy + Math.sin(a) * 18); drawCritterBall(g, hx, hy, r * 0.36, c, al); drawCritterOrb(g, x + Math.cos(f - 1) * r * 1.2, y + Math.sin(f - 1) * r * 1.2, r * 0.56, 0xa8b0bc, al); }
      else { poly(g, [[x - r * 0.95, y - r * 0.2], [x, y - r * 1.8], [x + r * 0.95, y - r * 0.2]], shadeDark(c, 0.35), al); const bx = x + co * r * 1.3, by = y + si * r * 1.3; g.lineStyle(2.8, 0x7a5228, al); g.beginPath(); g.arc(bx - co * 7, by - si * 7, 12, f - 1.1, f + 1.1); g.strokePath(); const p = -wind * 7, sx = bx - co * 1.5, sy = by - si * 1.5; g.lineStyle(1, 0xffffff, 0.8 * al); g.lineBetween(sx - si * 10.6, sy + co * 10.6, sx + co * p, sy + si * p); g.lineBetween(sx + si * 10.6, sy - co * 10.6, sx + co * p, sy + si * p); drawCritterBall(g, bx, by, r * 0.32, c, al); }
    }
  }
  const hp = m.body.hp / Math.max(1, m.body.maxHp); if (hp < 1) { g.fillStyle(0x000000, 0.6); g.fillRect(x - 12, m.y - r * 2 - 5, 24, 4); g.fillStyle(m.owner === 'player' ? 0x60e070 : 0xf05040, 1); g.fillRect(x - 11, m.y - r * 2 - 4, 22 * Math.max(0, hp), 2); }
}

export function paintFight(f: LabFight, floor: G, g: G, t: number): void {
  const now = f.now;
  for (const z of f.zones) {
    const s = z.c.s, c = hueOf(s.look, z.c.color), lit = shadeLight(c, 0.4), k = (now - z.born) / Math.max(1, z.until - z.born), r = (s.r + s.grow * k) * Math.min(1, (now - z.born) / 220), al = Math.min(1, (z.until - now) / 400); if (r < 2) continue;
    floor.fillStyle(s.look === 'void' ? 0x12061e : c, (s.look === 'void' ? 0.7 : 0.24) * al); floor.fillCircle(z.x, z.y, r); floor.lineStyle(2, c, 0.75 * al); floor.strokeCircle(z.x, z.y, r);
    if (s.look === 'fire') for (let i = 0; i < 15; i++) { const q = i * 2.4, d = r * Math.sqrt(i / 15) * 0.95, h = 10 + 9 * Math.sin(t * 8 + i * 1.9), x = z.x + Math.cos(q) * d, y = z.y + Math.sin(q) * d; poly(floor, [[x - 6, y + 3], [x + Math.sin(t * 6 + i) * 3, y - h], [x + 6, y + 3]], i % 2 ? 0xffb030 : 0xf05818, 0.8 * al); poly(floor, [[x - 2.6, y + 2], [x, y - h * 0.5], [x + 2.6, y + 2]], 0xfff0a0, 0.9 * al); }
    else if (s.look === 'frost') for (let i = 0; i < 12; i++) { const q = (i / 12) * TAU, d = r * (0.4 + 0.5 * rnd(i)), x = z.x + Math.cos(q) * d, y = z.y + Math.sin(q) * d; poly(floor, [[x - 4, y + 3], [x - 1, y - 9 - rnd(i + 5) * 9], [x + 4, y + 3]], i % 2 ? 0xe8fbff : 0x9ae4ff, 0.85 * al); floor.lineStyle(1, 0xffffff, 0.35 * al); floor.lineBetween(z.x, z.y, x, y); }
    else if (s.look === 'thorn') for (let i = 0; i < 9; i++) { const q = i * 2.4, d = r * Math.sqrt(i / 9) * 0.9, x = z.x + Math.cos(q) * d, y = z.y + Math.sin(q) * d, h = 13 + 6 * rnd(i); poly(floor, [[x - 4, y + 4], [x + (rnd(i + 3) - 0.5) * 9, y - h], [x + 4, y + 4]], i % 2 ? 0x3f7a2a : 0x6ab840, al); }
    else if (s.look === 'void') { for (let i = 0; i < 4; i++) { const q = -t * 2.6 + i * (TAU / 4); floor.lineStyle(3, i % 2 ? c : lit, 0.6 * al); floor.beginPath(); for (let j = 0; j < 12; j++) { const d = r * (1 - j / 12), a = q + j * 0.24, x = z.x + Math.cos(a) * d, y = z.y + Math.sin(a) * d; if (j) floor.lineTo(x, y); else floor.moveTo(x, y); } floor.strokePath(); } floor.fillStyle(0x000000, 0.9 * al); floor.fillCircle(z.x, z.y, r * 0.16); }
    else { for (let i = 0; i < 2; i++) { floor.lineStyle(1.6, lit, 0.7 * al); floor.strokeCircle(z.x, z.y, r * (0.72 - i * 0.24)); } for (let i = 0; i < 8; i++) { const q = t * 0.6 + (i / 8) * TAU; star(floor, z.x + Math.cos(q) * r * 0.86, z.y + Math.sin(q) * r * 0.86, 6, q, lit, 0.9 * al, 4); const u = (t * 0.7 + rnd(i)) % 1; g.fillStyle(lit, (1 - u) * 0.8 * al); g.fillRect(z.x + (rnd(i + 4) - 0.5) * r * 1.6, z.y + (rnd(i + 8) - 0.5) * r - u * 30, 2, 8); } }
  }
  for (const d of f.drops) {
    const c = hueOf(d.c.s.look, d.c.color), k = Math.max(0, Math.min(1, (now - d.born) / Math.max(1, d.at - d.born))), look = d.c.s.look, y = d.y;
    if (d.on) { g.lineStyle(3, c, 0.9); g.strokeCircle(d.x, y - 34, 11 - 4 * k); star(g, d.x, y - 34, 6 + 3 * Math.sin(t * 16 * k), t * 4, 0xffffff, 1, 4); floor.lineStyle(2, c, 0.6); floor.strokeCircle(d.x, y, d.r * (1.5 - 0.5 * k)); continue; }
    floor.fillStyle(c, 0.1 + 0.14 * k); floor.fillCircle(d.x, y, d.r * k); floor.lineStyle(2, c, 0.35 + 0.5 * k); floor.strokeCircle(d.x, y, d.r); for (let i = 0; i < 4; i++) { const q = t * 2 + i * (TAU / 4); floor.lineBetween(d.x + Math.cos(q) * d.r * 0.82, y + Math.sin(q) * d.r * 0.82, d.x + Math.cos(q) * d.r * 1.08, y + Math.sin(q) * d.r * 1.08); }
    if (look === 'spike' || look === 'steel') { floor.lineStyle(2, 0x2a1c10, 0.8 * k); for (let i = 0; i < 5; i++) { const q = i * 1.3 + d.x; floor.lineBetween(d.x, y, d.x + Math.cos(q) * d.r * k * 0.8, y + Math.sin(q) * d.r * k * 0.8); } continue; }
    if (d.dmg === d.c.s.gift && d.c.s.gift > 0) { drawCritterOrb(g, d.x, y, 10, 0x35323e, 1); star(g, d.x + 4, y - 14, 5, t * 9, Math.sin(t * 30 * k) > 0 ? 0xffffff : 0xffc040, 1, 4); continue; }
    const fall = Math.max(0, 1 - k), hx = d.x + fall * 90, hy = y - fall * 420, big = d.r * 0.24; poly(g, [[hx - big, hy], [hx + fall * 40 + 14, hy - 70 - big], [hx + big, hy]], c, 0.4 * k); if (look === 'star') star(g, hx, hy, big * 1.2 + 3, t * 6, c, 1); else drawCritterOrb(g, hx, hy, big + 4, look === 'fire' ? 0x7a4030 : c, 1); g.fillStyle(0xffffff, 0.8); g.fillCircle(hx - 2, hy - 2, big * 0.35);
  }
  for (const z of f.traps) { const c = z.c.color, on = now - z.born > 500, r = 10, b = on && Math.sin(t * 7 + z.x) > 0.3; floor.lineStyle(1, c, 0.25); floor.strokeCircle(z.x, z.y, z.c.s.r * 0.6); for (let i = 0; i < 6; i++) { const q = (i / 6) * TAU; floor.lineStyle(3, 0x2c2a34, 1); floor.lineBetween(z.x + Math.cos(q) * 7, z.y + Math.sin(q) * 7, z.x + Math.cos(q) * 14, z.y + Math.sin(q) * 14); } drawCritterOrb(floor, z.x, z.y, r, 0x4a4656, 1); floor.fillStyle(b ? 0xffffff : c, on ? 1 : 0.4); floor.fillCircle(z.x, z.y, 4); if (b) { floor.fillStyle(c, 0.35); floor.fillCircle(z.x, z.y, 9); } }
  for (const m of [...f.minions.list].sort((a, b) => a.y - b.y)) minionArt(g, m, now, t);
  for (const o of f.orbits) for (let i = 0; i < o.c.s.n; i++) { const p = f.orbitAt(o, i), q = f.host.fighter(o.c.owner), a = Math.atan2(p.y - q.y, p.x - q.x) + Math.PI / 2, c = o.c.color, co = Math.cos(a), si = Math.sin(a); for (let j = 1; j < 4; j++) { g.fillStyle(c, 0.2 - j * 0.05); g.fillCircle(p.x - co * j * 9, p.y - si * j * 9, 8 - j); } poly(g, [[p.x + co * 17, p.y + si * 17], [p.x - si * 5, p.y + co * 5], [p.x - co * 13, p.y - si * 13], [p.x + si * 5, p.y - co * 5]], shadeLight(c, 0.2), 1); g.lineStyle(1.4, 0xffffff, 0.9); g.lineBetween(p.x - co * 9, p.y - si * 9, p.x + co * 14, p.y + si * 14); }
  for (const q of f.tethers) { const a = f.host.fighter(q.c.owner), b = q.on, c = q.c.color, s = Math.floor(now / 60); if (q.c.s.look === 'bolt') { bolt(g, a.x, a.y, b.x, b.y, 6, c, 0.35, s, 15); bolt(g, a.x, a.y, b.x, b.y, 2.2, 0xffffff, 0.95, s, 15); } else { g.lineStyle(7, c, 0.25); g.lineBetween(a.x, a.y, b.x, b.y); g.lineStyle(2.4, shadeLight(c, 0.4), 0.9); g.lineBetween(a.x, a.y, b.x, b.y); for (let i = 0; i < 5; i++) { const k = (t * 1.6 + i / 5) % 1; g.fillStyle(0xffffff, 0.9); g.fillCircle(b.x + (a.x - b.x) * k, b.y + (a.y - b.y) * k + Math.sin(k * 12 + t * 6) * 4, 3); } } g.lineStyle(2, c, 0.8); g.strokeCircle(b.x, b.y, 25 + Math.sin(t * 9) * 2); }
  for (const q of f.shots) shotArt(g, floor, q, now, t);
  for (const e of f.fx) fxArt(g, floor, e, now);
  f.eachWoe((v, w) => {
    const r = f.bodyR(v); if (now < w.slowUntil) for (let i = 0; i < 4; i++) { const q = t * 1.5 + i * (TAU / 4); star(g, v.x + Math.cos(q) * r * 1.2, v.y + r * 0.8 + Math.sin(q) * r * 0.3, 4, q, 0xb8f0ff, 0.9, 3); }
    if (now < w.exposeUntil) { g.lineStyle(2, 0xff5060, 0.8); for (let i = 0; i < 4; i++) { const q = i * (TAU / 4) + t; g.beginPath(); g.arc(v.x, v.y, r * 1.4, q, q + 0.7); g.strokePath(); } }
    if (now < w.weakenUntil) { g.fillStyle(0x8a80c0, 0.9); const y = v.y - r * 1.9 + Math.sin(t * 4) * 2; g.fillTriangle(v.x + r - 5, y, v.x + r + 5, y, v.x + r, y + 7); }
  });
  for (const o of ['player', 'npc'] as const) {
    const b = f.host.body(o), p = f.host.fighter(o); if (!b || !p?.active) continue; const s = f.side(o), c = f.colorOf(o), sh = f.shieldOf(o), R = 24 * b.built.size;
    if (sh > 0) { g.fillStyle(c, 0.13); g.fillCircle(p.x, p.y, R + 9); g.lineStyle(2.4, shadeLight(c, 0.4), 0.85); for (let i = 0; i < 6; i++) { const q = t * 0.5 + (i / 6) * TAU; g.beginPath(); g.arc(p.x, p.y, R + 9, q, q + 0.8); g.strokePath(); } }
    if (now < s.ward.until) { g.lineStyle(3, 0xd0d8e4, 0.6); const q = t * 1.2; for (let i = 0; i < 3; i++) { const a = q + i * (TAU / 3); poly(g, [[p.x + Math.cos(a) * (R + 13), p.y + Math.sin(a) * (R + 13)], [p.x + Math.cos(a + 0.35) * (R + 5), p.y + Math.sin(a + 0.35) * (R + 5)], [p.x + Math.cos(a - 0.35) * (R + 5), p.y + Math.sin(a - 0.35) * (R + 5)]], 0xc8d4e4, 0.85); } }
    if (now < s.mirror.until) { g.lineStyle(3, 0xffffff, 0.5 + 0.4 * Math.sin(t * 14)); g.strokeCircle(p.x, p.y, R + 14); }
    if (now < s.might.until) for (let i = 0; i < 5; i++) { const u = (t * 1.2 + i / 5) % 1; g.fillStyle(0xff7a30, 0.8 * (1 - u)); g.fillCircle(p.x + (rnd(i) - 0.5) * R * 2, p.y + R * 0.6 - u * R * 2, 3 * (1 - u) + 1); }
    if (now < s.windUntil) { const k = 1 - (s.windUntil - now) / Math.max(1, s.windUntil - s.windFrom); g.lineStyle(3, c, 0.9); g.strokeCircle(p.x, p.y, R + 34 * (1 - k)); for (let i = 0; i < 7; i++) { const q = i * 0.9 + t * 5, d = R + 40 * (1 - ((k * 2 + i / 7) % 1)); g.fillStyle(0xffffff, 0.9); g.fillCircle(p.x + Math.cos(q) * d, p.y + Math.sin(q) * d, 2); } }
  }
}
