import { drawCritterBall } from '../../elements/kits/ElementVisuals';
import { card, zap } from '../venom/VenomShapes';
import { missing } from './VirusArt';
import { CYAN, FLOOR, GREEN, PINK, TAU, WARN, clamp, cos, floor, hypot, mix, random, sin, torn, type G, type VirusField } from './VirusField';
import { ball, brick, chakram, cow, drone, fireball, fist, funnel, ghost, ray, scrap, shard, statue } from './VirusShapes';

/**
 * What the Virus throws: other elements' attacks, each gone wrong in a way of its own. One entry each; `cast` puts it in the
 * field and is done, `ms` is how long the Virus is busy with it. `hard` is 0 to 1, how far the fight has got.
 * Every one can be walked out of: 200 px a second against its warning.
 */
export interface Attack { id: string; /** Whose attack it was. */ from: string; ms: number; cast(f: VirusField, hard: number): void }

const W = FLOOR.r - FLOOR.l, H = FLOOR.b - FLOOR.t, pick = <T>(l: readonly T[]): T => l[floor(random() * l.length)];
const shuffled = <T>(l: readonly T[]): T[] => l.map((v) => [random(), v] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

export const ATTACKS: readonly Attack[] = [
  { id: 'flames', from: 'Fire', ms: 1700, cast(f, h) {
    // They fly, stop to load, and go on at wherever you are by then.
    const n = 5 + Math.round(h * 3), a0 = f.aim(); f.sound('fireball', f.bx);
    for (let i = 0; i < n; i++) { let stuck = false, sent = false; const wait = 0.45 + (i % 2) * 0.12; f.shot({ x: f.bx, y: f.by, a: a0 + (i - (n - 1) / 2) * 0.34, v: 330, r: 11, dmg: 16, life: 5, art: fireball(11, () => stuck), tick: (s) => { if (s.age > wait && s.age < wait + 0.85) { stuck = true; s.v = 0; s.a = f.aim(s.x, s.y); } else if (s.age >= wait + 0.85 && !sent) { sent = true; stuck = false; s.v = 300; s.a = f.aim(s.x, s.y); if (!i) f.sound('flame-burst', s.x, { rate: 0.7 }); } } }); }
  } },
  { id: 'tide', from: 'Water', ms: 1500, cast(f, h) {
    const wave = (dir: number, gap: number, v: number, delay: number): void => {
      let x = dir > 0 ? FLOOR.l - 20 : FLOOR.r + 20, age = -delay; const half = 74, key = `tide${f.now}${dir}${delay}`;
      f.add({
        step: (dt) => { age += dt; if (age > 0.9) { if (age - dt <= 0.9) f.sound('water-jet', 480, { rate: 0.6 }); x += dir * v * dt; } if (age > 0.9 && Math.abs(f.p.x - x) < 24 && Math.abs(f.p.y - gap) > half - 8) f.hurt(20, key, 9e9); return x > FLOOR.l - 60 && x < FLOOR.r + 60; },
        draw: (g) => { if (age < 0) return; if (age < 0.9) { const k = age / 0.9, x0 = dir > 0 ? FLOOR.l : FLOOR.r - 60; for (const [y, hh] of [[FLOOR.t, gap - half - FLOOR.t], [gap + half, FLOOR.b - gap - half]]) if (hh > 0) f.strip(g, x0, y + hh / 2, 0, 60, hh, k); } g.fillStyle(GREEN, 0.1); g.fillRect(FLOOR.l, gap - half, W, half * 2); },
        air: (g) => { if (age < 0.9) return; torn(f.t, 6, (dx, c) => { for (let y = FLOOR.t - 8; y < FLOOR.b + 8; y += 22) { if (y + 11 > gap - half && y + 11 < gap + half) continue; const slip = floor(sin(y * 7.1 + floor(f.t * 9)) * 3) * 4, w = 24 + sin(f.t * 8 + y * 0.05) * 6; g.fillStyle(c(0x1c5ab8), 0.92); g.fillRect(x - w + dx + slip, y, w * 2, 23); g.fillStyle(c(0x4aa4f0), 0.95); g.fillRect(x - w * 0.4 + dx + slip, y, w * 1.2 * dir, 23); g.fillStyle(c(0xe8fbff), 1); g.fillRect(x + dir * w + dx + slip - 3, y + 2, 8, 9); g.fillCircle(x + dir * (w + 4) + dx + slip, y + 15, 7); } }); },
      });
    };
    const y0 = clamp(f.p.y + (random() - 0.5) * 260, FLOOR.t + 90, FLOOR.b - 90); wave(f.p.x > 480 ? 1 : -1, y0, 210 + h * 40, 0); if (h > 0.3) wave(f.p.x > 480 ? 1 : -1, clamp(y0 + (random() < 0.5 ? -150 : 150), FLOOR.t + 90, FLOOR.b - 90), 210 + h * 40, 1.1);
  } },
  { id: 'statues', from: 'Ice', ms: 1600, cast(f, h) {
    // You, saved to disc in every place you have just been.
    const col = 0xd8e4f0, n = 4 + Math.round(h * 2); for (let i = 0; i < n; i++) f.after(i * 330, () => {
      const q = f.inside(f.p.x + (random() - 0.5) * 60, f.p.y + (random() - 0.5) * 60); f.sound('ice-wall', q.x, { rate: 1.3 }); f.blast(q.x, q.y, 58, 1150, 16, { hold: (g, k) => torn(f.t, 2, (dx, c) => statue(g, q.x + dx, q.y, 19 * Math.min(1, k * 5), col, c, k)), hit: () => { f.sound('ice-shatter', q.x); const a = random() * TAU; for (let j = 0; j < 6; j++) f.shot({ x: q.x, y: q.y, a: a + (j / 6) * TAU, v: 230, r: 8, dmg: 9, life: 1.7, art: shard(17, 0x9ae4ff) }); } });
    });
  } },
  { id: 'scan', from: 'Light', ms: 2300, cast(f, h) {
    // A picture being scanned, line by line, first one way and then the other.
    const sets = h > 0.45 ? 3 : 2; for (let s = 0; s < sets; s++) f.after(s * 850, () => {
      const flat = s % 2 === 0, gap = flat ? 128 : 168, at = flat ? f.p.y : f.p.x, lo = flat ? FLOOR.t : FLOOR.l, hi = flat ? FLOOR.b : FLOOR.r; f.sound('beam-charge', 480, { rate: 1.4, volume: 0.6 });
      for (let v = at - 6 * gap; v < hi; v += gap) { if (v < lo + 8) continue; const art = (g: G, k: number, c: (n: number) => number, dx: number): void => { const al = 1 - k * 0.8, w = 40 * (1 - k * 0.5); for (const [ww, col, aa] of [[w, 0xffe89a, 0.5], [w * 0.5, 0xfff6d0, 1], [w * 0.2, 0xffffff, 1]] as const) { g.fillStyle(c(col), al * aa); if (flat) g.fillRect(FLOOR.l - 14, v - ww / 2 + dx, W + 28, ww); else g.fillRect(v - ww / 2 + dx, FLOOR.t - 14, ww, H + 28); } }; f.lane(flat ? FLOOR.l : v, flat ? v : FLOOR.t, flat ? 0 : Math.PI / 2, flat ? W : H, 44, 900, 300, 19, art); }
      f.after(900, () => f.sound('beam-fire', 480, { rate: 1.5 }));
    });
  } },
  { id: 'ghosts', from: 'Soul', ms: 1500, cast(f, h) {
    const n = 4 + Math.round(h * 3); f.sound('ghost-wail', f.bx);
    for (let i = 0; i < n; i++) f.after(i * 160, () => { const e = random() * 4, u = random(), x = e < 1 ? FLOOR.l : e < 2 ? FLOOR.r : FLOOR.l + u * W, y = e < 2 ? FLOOR.t + u * H : e < 3 ? FLOOR.t : FLOOR.b, a = f.aim(x, y); let far = hypot(f.p.x - x, f.p.y - y) > 170; const b = far ? { x, y } : { x: 960 - x, y: 600 - y }; far = true; f.shot({ ...b, a, v: 0, r: 14, dmg: 15, life: 6.2, turn: 1.5, art: ghost(14), tick: (s) => { s.v = s.age < 0.7 ? 0 : 132 + s.age * 9; } }); });
  } },
  { id: 'hole', from: 'Gravity', ms: 2200, cast(f, h) {
    const q = f.inside(480 + (random() - 0.5) * 420, 300 + (random() - 0.5) * 200, 90); let age = 0; const live = 4.2; f.sound('black-hole', q.x);
    f.add({
      step: (dt) => { age += dt; const d = hypot(q.x - f.p.x, q.y - f.p.y) || 1; if (age > 0.9) { const k = 88 + h * 18; f.pull(((q.x - f.p.x) / d) * k, ((q.y - f.p.y) / d) * k); if (d < 52) f.hurt(12, 'hole', 420); } return age < live; },
      draw: (g) => { const k = Math.min(1, age / 0.9); f.mark(g, q.x, q.y, 48, k); g.lineStyle(2, PINK, 0.4); for (let i = 0; i < 3; i++) g.strokeCircle(q.x, q.y, 60 + ((1 - ((f.t * 0.8 + i / 3) % 1)) * 190) * k); },
      air: (g) => { const k = Math.min(1, age / 0.9) * Math.min(1, (live - age) * 3); torn(f.t, 6, (dx, c) => { for (let i = 0; i < 26; i++) { const a = i * 0.7 - f.t * 3.6, r = (22 + i * 2.7) * k, w = 11 - i * 0.2; g.fillStyle(c([0x8a4aff, 0xffb45a, 0x3a1a7a][i % 3]), 0.85); g.fillRect(q.x + cos(a) * r + dx - w / 2, q.y + sin(a) * r * 0.62 - w / 2, w, w); } g.fillStyle(c(0x05020a), 1); g.fillRect(q.x - 21 * k + dx, q.y - 21 * k, 42 * k, 42 * k); }); },
    });
    for (let i = 0; i < 3; i++) f.after(1300 + i * 750, () => { f.sound('space-slash', f.bx); for (const d of [-0.22, 0.22]) f.shot({ x: f.bx, y: f.by, a: f.aim() + d, v: 250, r: 9, dmg: 13, art: shard(16, 0xa06aff) }); });
  } },
  { id: 'volley', from: 'Gunpowder', ms: 2300, cast(f, h) {
    // The line fires, and the half of it that lagged fires after.
    const n = 8, w = H / n, left = f.p.x > 480, x = left ? FLOOR.l : FLOOR.r, first = floor(random() * 2), warn = 1000 - h * 120; let age = 0;
    const shotAt = [warn, warn + 950]; f.sound('reload', x);
    f.add({ step: (dt) => { age += dt * 1000; return age < 2350; }, air: (g) => torn(f.t, 2, (dx, c) => { for (let i = 0; i < n; i++) { const y = FLOOR.t + (i + 0.5) * w, d = left ? 1 : -1, kick = Math.max(0, 1 - Math.abs(age - shotAt[(i + first) % 2]) / 160) * 8, up = Math.min(1, age / 260) * Math.min(1, (2350 - age) / 200), bx = x - d * (26 - 22 * up) - d * kick + dx; g.fillStyle(c(0x2c3e6a), 1); g.fillRect(bx - 9, y + 4, 18, 15); drawCritterBall(g, bx, y, 10, c(0xf0d0b0), up); g.fillStyle(c(0x14181f), 1); g.fillRect(bx - 11, y - 11, 22, 6); g.fillRect(bx - 7, y - 20, 14, 10); g.fillStyle(c(0xff2a6a), 1); g.fillCircle(bx + d * 4, y - 1, 2.2); brick(g, bx + d * 18, y + 6, 0, 34, 4, c(0x6a4a30)); brick(g, bx + d * 34, y + 5, 0, 12, 3, c(0xb8c0cc)); } }) });
    for (let i = 0; i < n; i++) { const y = FLOOR.t + (i + 0.5) * w, late = (i + first) % 2, fire = (): void => f.lane(x, y, left ? 0 : Math.PI, W, w * 0.84, late ? 850 : shotAt[0], 240, 19, (g, k, c, dx) => { g.fillStyle(c(0xffe0a0), 1 - k); g.fillRect(FLOOR.l, y - 3 + dx, W, 6 * (1 - k)); g.fillStyle(c(0xd8d8e0), 0.7 * (1 - k)); for (let j = 0; j < 5; j++) g.fillCircle(x + (left ? 1 : -1) * (30 + j * 14 * (0.5 + k)) + dx, y, 14 * (1 - j * 0.12)); }); if (late) f.after(shotAt[1] - 850, fire); else fire(); }
    for (const t of shotAt) f.after(t, () => { f.sound('musket', x, { volume: 1.1 }); f.shake(130, 0.004); });
  } },
  { id: 'fullstop', from: 'Time', ms: 2500, cast(f, h) {
    // A ring of hands stopped round you, let go one at a time.
    const n = 12 + Math.round(h * 4), cx = f.p.x, cy = f.p.y, a0 = random() * TAU, R = 178; f.sound('time-halt', cx);
    for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU, go = 1.05 + i * (0.115 - h * 0.02); let sent = false; f.shot({ x: cx + cos(a) * R, y: cy + sin(a) * R, a: a + Math.PI, v: 0, r: 9, dmg: 14, life: go + 2.2, art: (g, x, y, q, t, c) => { if (!sent) { g.lineStyle(2, c(0xffe08a), 0.5); g.strokeCircle(x, y, 15); g.lineBetween(x, y, x + cos(t * 7) * 12, y + sin(t * 7) * 12); } shard(21, sent ? 0xffc44a : 0xc8b070)(g, x, y, q, t, c); }, tick: (s) => { if (s.age < go) s.a = f.aim(s.x, s.y); else if (!sent) { sent = true; s.v = 330; f.sound('clock-tick', s.x, { volume: 0.7 }); } } }); }
  } },
  { id: 'stampede', from: 'Nature', ms: 2000, cast(f, h) {
    const rows = 7, w = H / rows, left = random() < 0.5, open = shuffled([0, 1, 2, 3, 4, 5, 6]).slice(0, h > 0.5 ? 2 : 3); f.sound('beast-transform', 480, { rate: 1.6 });
    for (let i = 0; i < rows; i++) { if (open.includes(i)) continue; const y = FLOOR.t + (i + 0.5) * w; let age = 0; f.add({ step: (dt) => { age += dt; return age < 1; }, draw: (g) => f.strip(g, FLOOR.l, y, 0, W, w * 0.8, age) }); f.after(950 + random() * 250, () => { f.sound('footstep', left ? 100 : 860, { rate: 0.6 }); for (let j = 0; j < 2; j++) f.shot({ x: (left ? FLOOR.l : FLOOR.r) - (left ? 1 : -1) * j * 58, y, a: left ? 0 : Math.PI, v: 390 + h * 60, r: 21, dmg: 19, life: 4, pierce: true, art: cow(20), tick: (s) => { if (f.near(s.x, s.y, 15)) f.hurt(19, 'cow', 700); s.dmg = 0; } }); }); }
  } },
  { id: 'fists', from: 'Clay', ms: 2600, cast(f, h) {
    const n = 5 + Math.round(h * 2); for (let i = 0; i < n; i++) f.after(i * 400, () => { const q = f.inside(f.p.x + (i % 2 ? (random() - 0.5) * 130 : 0), f.p.y + (i % 2 ? (random() - 0.5) * 130 : 0)); f.blast(q.x, q.y, 60, 780, 21, { ms: 420, hold: (g, k) => { if (k > 0.62) { const u = (k - 0.62) / 0.38; torn(f.t, 4, (dx, c) => fist(g, q.x + dx, q.y - (1 - u * u) * 330, 40, c)); } }, bang: (g, k) => { torn(f.t, 4, (dx, c) => fist(g, q.x + dx, q.y - k * k * 60, 40 * (1 - k * 0.5), c)); g.lineStyle(4 * (1 - k), 0xb06a3c, 1); g.strokeCircle(q.x, q.y, 60 + k * 24); }, hit: () => { f.sound('stone-slam', q.x); f.shake(120, 0.006); } }); });
  } },
  { id: 'drones', from: 'Oil', ms: 1900, cast(f, h) {
    const n = 3 + Math.round(h), rows = shuffled([0.12, 0.31, 0.5, 0.69, 0.88]).slice(0, n); f.sound('drone-buzz', 480);
    rows.forEach((u, i) => { const y = FLOOR.t + u * H, dir = i % 2 ? -1 : 1; let x = dir > 0 ? -30 - i * 60 : 990 + i * 60, next = 0; f.add({ step: (dt) => { x += dir * 270 * dt; const k = floor((x - FLOOR.l) / 96); if (k !== next && x > FLOOR.l + 20 && x < FLOOR.r - 20) { next = k; const bx = x, by = clamp(y + (random() - 0.5) * 60, FLOOR.t + 30, FLOOR.b - 30); f.blast(bx, by, 44, 900, 16, { hold: (g, q) => { torn(f.t, 2, (dx, c) => { drawCritterBall(g, bx + dx, by - (1 - q) * 46, 9, c(0x1c1820), 1); g.fillStyle(c(0xffb03a), sin(q * 40) > 0 ? 1 : 0.2); g.fillCircle(bx + dx, by - (1 - q) * 46 - 9, 3); }); }, bang: (g, q) => torn(f.t, 5, (dx, c) => { for (let j = 0; j < 9; j++) { const a = j * 0.7, d = 40 * q; g.fillStyle(c(j % 3 ? 0xff8a2a : 0x2a2028), 1 - q); g.fillRect(bx + cos(a) * d + dx - 8, by + sin(a) * d - 8, 17 * (1 - q * 0.5), 17 * (1 - q * 0.5)); } }), hit: () => f.sound('explosion-small', bx, { volume: 0.7 }) }); } return dir > 0 ? x < 1000 : x > -40; }, air: (g) => torn(f.t + i, 3, (dx, c) => drone(g, x + dx, y - 34, 17, f.t, c)) }); });
  } },
  { id: 'recall', from: 'Magnet', ms: 2600, cast(f, h) {
    // Thrown out harmless. It is the coming back that hurts.
    const n = 9 + Math.round(h * 4), at = 1500; f.sound('clang', f.bx); f.after(at - 250, () => f.sound('magnet-pull', f.bx));
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + random() * 0.4, d = 210 + random() * 260, to = f.inside(f.bx + cos(a) * d, f.by + sin(a) * d), sx = f.bx, sy = f.by; let age = 0; f.add({ step: (dt) => { age += dt * 1000; if (age >= at) f.shot({ x: to.x, y: to.y, a: Math.atan2(f.by - to.y, f.bx - to.x), v: 420, r: 11, dmg: 16, life: 2, art: scrap(11, i), tick: (s) => { if (hypot(s.x - f.bx, s.y - f.by) < 34) s.dead = true; else s.a = Math.atan2(f.by - s.y, f.bx - s.x); } }); return age < at; },
      draw: (g) => { if (age > 520) { const k = (age - 520) / (at - 520); g.lineStyle(20, WARN, 0.1 + k * 0.14); g.lineBetween(to.x, to.y, f.bx, f.by); g.lineStyle(2, WARN, 0.85); g.lineBetween(to.x, to.y, to.x + (f.bx - to.x) * k, to.y + (f.by - to.y) * k); } }, air: (g) => { const k = Math.min(1, age / 480), e = 1 - (1 - k) ** 2, x = sx + (to.x - sx) * e, y = sy + (to.y - sy) * e - sin(k * Math.PI) * 60; torn(f.t + i, 2, (dx, c) => scrap(11, i)(g, x + dx + (age > 1100 ? sin(age) * 2 : 0), y, k * 9, 0, c)); } }); }
  } },
  { id: 'nodes', from: 'Electricity', ms: 2700, cast(f, h) {
    const n = 5 + Math.round(h), pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + random() * 0.5; return f.inside(480 + cos(a) * (190 + random() * 210), 300 + sin(a) * (110 + random() * 120)); }); let age = 0; const links = [pts.map((_, i) => [i, (i + 1) % n]), pts.map((_, i) => [i, (i + 2) % n])], T = [1000, 2250], S = 480;
    f.sound('electric-charge'); for (const t of T) f.after(t, () => { f.sound('zap'); f.shake(100, 0.003); });
    const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => { const dx = b.x - a.x, dy = b.y - a.y, u = clamp(((f.p.x - a.x) * dx + (f.p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1); return hypot(f.p.x - a.x - dx * u, f.p.y - a.y - dy * u); };
    f.add({ step: (dt) => { age += dt * 1000; T.forEach((t, i) => { if (age > t && age < t + S && links[i].some(([a, b]) => dist(pts[a], pts[b]) < 20)) f.hurt(17, `node${i}`, 700); }); return age < T[1] + S; },
      draw: (g) => T.forEach((t, i) => { if (age < t && age > t - 1000) for (const [a, b] of links[i]) { g.lineStyle(22, WARN, 0.1 + 0.12 * (1 - (t - age) / 1000)); g.lineBetween(pts[a].x, pts[a].y, pts[b].x, pts[b].y); g.lineStyle(2, WARN, 0.9); g.lineBetween(pts[a].x, pts[a].y, pts[b].x, pts[b].y); } }),
      air: (g) => { T.forEach((t, i) => { if (age > t && age < t + S) for (const [a, b] of links[i]) torn(f.t, 4, (dx, c) => zap(g, pts[a].x + dx, pts[a].y, pts[b].x + dx, pts[b].y, f.t, c(0xffe04a), 5)); }); for (const q of pts) torn(f.t, 2, (dx, c) => { brick(g, q.x + dx, q.y + 8, 0, 20, 12, c(0x7a5a2a)); drawCritterBall(g, q.x + dx, q.y - 5, 10, c(0xffd23a), 1); g.fillStyle(c(0xffffff), 1); g.fillRect(q.x + dx - 2, q.y - 9, 4, 8); }); } });
  } },
  { id: 'unload', from: 'Paint', ms: 2500, cast(f, h) {
    // The floor's own picture is dropped, half the squares and then the other half.
    const s = 128, first = floor(random() * 2); let age = 0; const T = [1050, 2150 - h * 150], S = 620, cols = Math.ceil(W / s), rows = Math.ceil(H / s), cell = (i: number, j: number): [number, number, number, number] => { const x = FLOOR.l + i * s, y = FLOOR.t + j * s; return [x, y, Math.min(s, FLOOR.r - x), Math.min(s, FLOOR.b - y)]; };
    f.sound('error-popup'); for (const t of T) f.after(t, () => f.sound('glitch', 480, { rate: 0.7 }));
    f.add({ step: (dt) => { age += dt * 1000; T.forEach((t, q) => { const i = floor((f.p.x - FLOOR.l) / s), j = floor((f.p.y - FLOOR.t) / s); if (age > t && age < t + S && (i + j + first + q) % 2 === 0) f.hurt(18, `tile${q}`, 9e9); }); if (age >= T[1] + S) f.clearKey('tile0', 'tile1'); return age < T[1] + S; },
      draw: (g) => T.forEach((t, q) => { for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { if ((i + j + first + q) % 2) continue; const [x, y, w, hh] = cell(i, j); if (age < t && age > t - 1050) { const k = 1 - (t - age) / 1050; g.fillStyle(WARN, 0.12 + k * 0.16); g.fillRect(x + 3, y + 3, w - 6, hh - 6); g.lineStyle(2.5, WARN, 0.9); g.strokeRect(x + 4, y + 4, w - 8, hh - 8); g.fillStyle(WARN, 0.8); g.fillRect(x + 8, y + hh - 14, (w - 16) * k, 5); } else if (age >= t && age < t + S) { const k = (age - t) / S; missing(g, x, y, w, hh, 16, 1, 1 - k * 0.5); g.fillStyle([0xe0457b, 0xffc93a, 0x2f7bff][(i + j * 2) % 3], 0.35 * (1 - k)); g.fillRect(x, y, w, hh); } } }) });
  } },
  { id: 'chakram', from: 'Metal', ms: 1500, cast(f, h) {
    f.sound('slash', f.bx); const n = 2 + Math.round(h); for (let i = 0; i < n; i++) { const a = f.aim() + (i - (n - 1) / 2) * 0.62; f.shot({ x: f.bx, y: f.by, a, v: 470, r: 19, dmg: 0, life: 3.4, pierce: true, art: chakram(17), tick: (s, dt) => { if (s.age < 1.05) s.v -= 420 * dt; else { s.v = Math.min(430, s.v + 380 * dt); s.a = Math.atan2(f.by - s.y, f.bx - s.x); if (hypot(f.bx - s.x, f.by - s.y) < 30) s.dead = true; } if (f.near(s.x, s.y, 15)) f.hurt(17, `chak${i}`, 700); } }); }
  } },
  { id: 'cards', from: 'Fate', ms: 3300, cast(f) {
    // Three cards over three parts of the floor. One of them is a good one.
    const w = W / 3, here = clamp(floor((f.p.x - FLOOR.l) / w), 0, 2), good = pick([0, 1, 2].filter((i) => Math.abs(i - here) < 2)), warn = 2500; let age = 0; f.sound('card-shuffle');  f.after(620, () => f.sound('card-throw'));
    f.add({ step: (dt) => { const was = age; age += dt * 1000; if (was < warn && age >= warn) { f.sound('explosion-medium'); f.shake(220, 0.008); if (clamp(floor((f.p.x - FLOOR.l) / w), 0, 2) !== good) f.hurt(28); } return age < warn + 420; },
      draw: (g) => { for (let i = 0; i < 3; i++) { const x = FLOOR.l + i * w; if (age < warn) { if (age < 620) continue; const k = (age - 620) / (warn - 620); if (i === good) { g.fillStyle(GREEN, 0.12); g.fillRect(x + 4, FLOOR.t, w - 8, H); g.lineStyle(3, GREEN, 0.9); g.strokeRect(x + 5, FLOOR.t + 2, w - 10, H - 4); } else { g.fillStyle(WARN, 0.1 + 0.16 * k); g.fillRect(x + 4, FLOOR.t, w - 8, H); g.fillStyle(WARN, 0.12); g.fillRect(x + 4, FLOOR.b - H * k, w - 8, H * k); } } else if (i !== good) { const k = (age - warn) / 420; g.fillStyle(0xffffff, 0.7 * (1 - k)); g.fillRect(x, FLOOR.t, w, H); } } },
      air: (g) => { if (age > warn) return; for (let i = 0; i < 3; i++) { const x = FLOOR.l + (i + 0.5) * w, drop = Math.min(1, age / 380), y = 120 - (1 - drop) * 220, up = age > 620, turn = clamp((age - 480) / 280, 0, 1), sq = Math.abs(cos(turn * Math.PI)); torn(f.t + i, 3, (dx, c) => { g.fillStyle(c(0x14100c), 1); g.fillRect(x - 31 * sq - 2 + dx, y - 44, 62 * sq + 4, 88); g.fillStyle(c(up ? 0xfaf4e2 : 0x5a2a8a), 1); g.fillRect(x - 31 * sq + dx, y - 42, 62 * sq, 84); if (!up) { for (let j = 0; j < 4; j++) { g.fillStyle(c(0xffc94a), 0.8); g.fillRect(x - 20 * sq + dx, y - 30 + j * 17, 40 * sq, 4); } return; } if (i === good) { card(g, x + dx, y, -1.57, 34, c(0x2fae5a), 0); g.fillStyle(c(0x2fae5a), 1); for (const [a, b] of [[0, -9], [-9, 4], [9, 4]]) g.fillCircle(x + a + dx, y + b, 9); g.fillRect(x - 2 + dx, y + 4, 4, 20); } else { g.fillStyle(c(0xc01a3a), 1); g.fillCircle(x + dx, y - 6, 17); g.fillRect(x - 9 + dx, y + 6, 18, 13); g.fillStyle(c(0xfaf4e2), 1); for (const s of [-1, 1]) g.fillCircle(x + s * 7 + dx, y - 6, 4.6); for (const s of [-1, 0, 1]) g.fillRect(x + s * 5 - 1 + dx, y + 12, 2, 7); } }); } } });
  } },
  { id: 'rings', from: 'Sound', ms: 2100, cast(f, h) {
    const n = 3 + Math.round(h), turn = random() < 0.5 ? 0.75 : -0.75, a0 = f.aim() + (random() - 0.5) * 1.2; for (let i = 0; i < n; i++) f.after(i * 620, () => { const x = f.bx, y = f.by, gap = a0 + i * turn, half = 0.52; let r = 30, hit = false; f.sound('sonic-pulse', x);
      f.add({ step: (dt) => { r += 205 * dt; const d = hypot(f.p.x - x, f.p.y - y); if (!hit && Math.abs(d - r) < 15) { const q = Math.abs(((f.aim(x, y) - gap + Math.PI * 3) % TAU) - Math.PI); if (q > half) { hit = true; f.hurt(17); } } return r < 900; }, air: (g) => torn(f.t, 5, (dx, c) => { const m = 34; for (let j = 0; j < m; j++) { const a = gap + half + ((j + 0.5) / m) * (TAU - half * 2), k = (0.6 + 0.8 * Math.abs(sin(j * 1.9 + f.t * 14))) * 13; brick(g, x + cos(a) * r + dx, y + sin(a) * r, a, k, Math.max(4, (r * (TAU - half * 2)) / m * 0.62), c(j % 5 ? 0x4ae0b0 : 0xffffff), 0.92); } }) }); });
  } },
  { id: 'tornado', from: 'Air', ms: 1500, cast(f, h) {
    const n = h > 0.4 ? 3 : 2; f.sound('tornado'); for (let i = 0; i < n; i++) { let x = f.bx, y = f.by, age = 0, a = f.aim() + (i - (n - 1) / 2) * 1.5; const w = i % 2 ? 1 : -1; f.add({ step: (dt) => { age += dt; const v = 165 * Math.min(1, age); a += clamp(((f.aim(x, y) - a + Math.PI * 3) % TAU) - Math.PI, -0.85 * dt, 0.85 * dt); x += cos(a + sin(age * 2.4) * 0.9 * w) * v * dt; y += sin(a + sin(age * 2.4) * 0.9 * w) * v * dt; const q = f.inside(x, y, 20); if (q.x !== x) { a = Math.PI - a; x = q.x; } if (q.y !== y) { a = -a; y = q.y; } const d = hypot(f.p.x - x, f.p.y - y); if (d < 125 && d > 1) f.pull(((x - f.p.x) / d) * 58, ((y - f.p.y) / d) * 58); if (age > 0.6 && d < 40) f.hurt(14, `tor${i}`, 650); return age < 6.2; }, draw: (g) => { g.fillStyle(WARN, 0.18); g.fillCircle(x, y, 32); g.lineStyle(2.4, WARN, 0.85); g.strokeCircle(x, y, 32); g.lineStyle(1.5, CYAN, 0.25); g.strokeCircle(x, y, 125); }, air: (g) => torn(f.t + i, 5, (dx, c) => funnel(g, x + dx, y - 6, 34 * Math.min(1, age * 2) * Math.min(1, (6.3 - age) * 3), f.t, c)) }); }
  } },
];

/** Two at a time, once it has the hang of it: pairs that ask for different things, never two that close the same way out. */
export const PAIRS: readonly (readonly [string, string])[] = [['flames', 'nodes'], ['hole', 'fullstop'], ['ghosts', 'scan'], ['rings', 'fists'], ['tornado', 'flames'], ['recall', 'ghosts'], ['drones', 'chakram'], ['statues', 'tornado'], ['fists', 'flames'], ['volley', 'statues']];
export const attackOf = (id: string): Attack => ATTACKS.find((a) => a.id === id)!;
export { mix, pick, ray, ball, shuffled };
