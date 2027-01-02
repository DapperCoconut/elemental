import { grain, type Brush, type MasterLook } from './Brush';

/** The mastered characters, part three. Each is somebody new, not the old one with more on. Brush: y down, body radius 22. */

const P = Math.PI, TAU = P * 2;

/** The Jester of Two Faces: comedy on one side, tragedy on the other, and no telling which is talking. */
export const illusionMaster: MasterLook = {
  hands: [0xff4ad0, 0x1a0e38, 0x5af0ff], ownEyes: true,
  under(b) {
    b.ground(48);
    // A ruff of blades.
    for (let i = 0; i < 13; i++) { const a = P * 0.04 + i * P * 0.92 / 12; b.leaf(0x0e0722, Math.cos(a) * 12, 5 + Math.sin(a) * 10, a, 26, 6.4).leaf(i % 2 ? 0xff4ad0 : 0x38d8f0, Math.cos(a) * 12, 5 + Math.sin(a) * 10, a, 23, 4.2); }
    for (let i = 0; i < 4; i++) { const a = b.t * 0.8 + i * P / 2, x = Math.cos(a) * 41, y = Math.sin(a) * 30 - 2, w = Math.cos(b.t * 2.4 + i * 1.3) * 5.5; b.push(x, y, Math.sin(a) * 0.3).poly(0x0e0722, [-w * 1.2, -8.6, w * 1.2, -8.6, w * 1.2, 8.6, -w * 1.2, 8.6]).poly(w > 0 ? 0xf6f0ff : 0x7a2ae0, [-w, -7.4, w, -7.4, w, 7.4, -w, 7.4]).poly(w > 0 ? 0xff4ad0 : 0x38d8f0, [0, -4, w * 0.6, 0, 0, 4, -w * 0.6, 0]).pop(); }
  },
  body(b) {
    b.dot(0x0e0722, 0, 0, 23); const h = (s: number): number[] => { const p: number[] = []; for (let i = 0; i <= 14; i++) { const a = -P / 2 + i * P / 14; p.push(Math.cos(a) * 21.4 * s, Math.sin(a) * 21.4); } return p; };
    b.poly(0x5a1ab0, h(-1)).poly(0x0f7a94, h(1));
    for (let y = -2; y < 3; y++) for (let x = 1; x < 3; x++) { const q = x * 8 - 4, w = y * 9 + 4.5; if (Math.hypot(q, w) < 16) b.poly(0xff4ad0, [-q, w - 4.5, -q + 4, w, -q, w + 4.5, -q - 4, w]).poly(0x5af0ff, [q, w - 4.5, q + 4, w, q, w + 4.5, q - 4, w]); }
  },
  over(b) {
    b.face(() => {
      // The mask, split white and black.
      b.poly(0x0e0722, [-15, -14, 0, -16, 15, -14, 16, 0, 10, 11, 0, 18, -10, 11, -16, 0]).poly(0xfbf6ff, [-13, -12, 0, -14, 0, 15.4, -8.6, 9.6, -14, 0]).poly(0x241046, [13, -12, 0, -14, 0, 15.4, 8.6, 9.6, 14, 0]);
      b.poly(0x0e0722, [-12, -2, -8, -8.6, -3, -2, -7.5, -4.6]).dot(0xff4ad0, -7.4 + b.fx * 0.4, -3.4, 1.5).poly(0xffffff, [12, -7.4, 7.6, -2.6, 3, -5.4, 7.4, -0.2]).dot(0x5af0ff, 7.6 + b.fx * 0.4, -3, 1.5);
      b.poly(0xff4ad0, [-7.4, -9.4, -5.8, -12.6, -7.4, -14, -9, -12.6]).poly(0x5af0ff, [7.4, 0.4, 9, 5, 7.4, 8, 5.8, 5]);
      b.poly(0xc2186a, [-10, 2, -5, 7, 0, 7.6, 0, 11.6, -6, 10.4]).poly(0x5af0ff, [9, 11, 5, 7.6, 0, 7, 0, 9.4, 5, 10.4]); b.teeth(0xffffff, -8, 0, 7, 3, 2.4, 1.4);
      // Three horns on the cap, each with its bell.
      const sw = b.wave(2) * 0.12;
      for (const [x, a, l, c, c2, d] of [[-7, -2.5 + sw, 31, 0x6a20d0, 0xff4ad0, -1.5], [7, -0.64 + sw, 31, 0x0f8aa6, 0x5af0ff, 1.5], [0, -P / 2 - sw, 27, 0x2a1458, 0xffd24a, 0.9 * b.side]]) { b.horn(0x0e0722, x, -12, a, l, 9.4, d).horn(c, x, -12, a, l - 2.5, 7.4, d).horn(c2, x - 1, -13, a, l - 9, 2, d, 1, 0.8); const [ex, ey] = b.tip(x, -12, a, l, d); b.dot(0x0e0722, ex, ey, 4.5).dot(0xffc62a, ex, ey, 3.4).dot(0xfff6c8, ex - 1, ey - 1, 1.1).line(0x7a4a08, 1, [ex - 2, ey + 1, ex + 2, ey + 1]); }
      b.poly(0x0e0722, [-16, -15, 0, -19, 16, -15, 15, -10.6, 0, -14, -15, -10.6]).poly(0xffc62a, [-14, -14.4, 0, -17.4, 14, -14.4, 13.4, -12, 0, -15, -13.4, -12]);
    });
  },
};

/** The Scrapyard Colossus: rust and rebar round a furnace, saws for shoulders, still coming. */
export const ruinMaster: MasterLook = {
  hands: [0xff5a1a, 0x4a2418, 0xffb04a], ownEyes: true,
  under(b) {
    b.ground(54);
    b.both((s) => {
      for (const [l, a] of [[24, -1.15], [18, -0.8]]) b.line(0x1a0e0a, 7.4, [18, -4, 18 + Math.cos(a) * l, -4 + Math.sin(a) * l], s).line(0x6a3020, 4.6, [18, -4, 18 + Math.cos(a) * l, -4 + Math.sin(a) * l], s).dot(0xff7a1a, s * (18 + Math.cos(a) * l), -4 + Math.sin(a) * l, 2.4, 0.6 + 0.4 * b.wave(7, l));
      b.push(28 * s, 3, b.t * 4 * s); const p: number[] = []; for (let i = 0; i < 11; i++) { const a = i * TAU / 11; p.push(Math.cos(a) * 14.5, Math.sin(a) * 14.5, Math.cos(a + 0.42) * 9.6, Math.sin(a + 0.42) * 9.6); } b.poly(0x1a0e0a, p).push(0, 0, 0, 0.84).poly(0xa8a096, p).pop().dot(0x8a3a1c, 0, 0, 6.4).dot(0x1a0e0a, 0, 0, 2.6).pop();
    });
  },
  body(b) {
    const o = [-15, -21, 15, -21, 24, -8, 22, 13, 12, 23, -12, 23, -22, 13, -24, -8]; b.poly(0x1a0e0a, o).push(0, 0, 0, 0.91).poly(0x5c2a1a, o).pop();
    b.poly(0x8a4222, [-14, -18, 2, -19, 0, -6, -20, -7]).poly(0x6e6660, [3, -19, 13, -18, 20, -8, 4, -6]).poly(0x3e1a10, [-19, 2, -8, 2, -7, 19, -11, 20, -19, 11]).poly(0x8e857c, [9, 3, 19, 1, 19, 11, 11, 19]);
    for (const [x, y] of [[-17, -7], [-11, -16], [6, -16], [17, -8], [16, 3], [12, 15], [-16, 5], [-11, 16]]) b.dot(0x1a0e0a, x, y, 1.7).dot(0xd88a4a, x - 0.3, y - 0.4, 0.8);
    b.line(0x1a0e0a, 1.4, [-4, -18, -6, -12, -3, -8]).line(0xff7a1a, 0.9 + b.k, [13, 4, 15, 8, 12, 11, 14, 15], 1, 0.5 + b.k * 0.5);
  },
  over(b) {
    b.face(() => {
      // The furnace mouth.
      const h = 0.75 + 0.25 * b.wave(6);
      b.poly(0x1a0e0a, [-12, 4, 12, 4, 10, 18, -10, 18]).poly(0xe8360e, [-10, 5.6, 10, 5.6, 8.6, 16.4, -8.6, 16.4], 1, h); for (let i = -2; i <= 2; i++) b.leaf(0xffc23a, i * 3.8, 16, -P / 2, 7 + 3 * b.wave(9, i * 2), 2, 0.1); for (let i = -2; i <= 2; i++) b.line(0x1a0e0a, 1.9, [i * 4, 4, i * 3.6, 18]);
      // One eye, one hole.
      b.poly(0x1a0e0a, [-15, -9, -3, -6, -4, 1, -13, 0]).dot(0xff5a1a, -8.6, -3.4, 4.6 + b.k, 0.4).dot(0xff7a1a, -8.6 + b.fx * 0.5, -3.4, 3).dot(0xfff0b0, -8.6 + b.fx * 0.5, -3.4, 1.4);
      b.poly(0x0c0604, [3, -6, 15, -9, 14, 1, 5, 1]).line(0xa8a096, 1.3, [6, -4, 12, -1]).line(0xa8a096, 1.3, [12, -5, 6, 0]);
      b.poly(0x1a0e0a, [-18, -13, 0, -8, 18, -13, 17, -7.6, 0, -3.6, -17, -7.6]).poly(0xb05a2a, [-16, -11.6, 0, -7, 0, -5, -15.6, -8.4]).poly(0x8e857c, [16, -11.6, 0, -7, 0, -5, 15.6, -8.4]);
    });
    // Rebar, bent by whatever tried last.
    for (const [x, l, a, d] of [[-14, 18, -2.0, -0.5], [-7, 24, -1.75, 0.4], [0, 20, -1.5, -0.3], [7, 26, -1.4, 0.5], [14, 17, -1.1, -0.5]]) { const p: number[] = []; let q = x, y = -17, e = a; p.push(q, y); for (let i = 0; i < 6; i++) { e += d / 6 * 2; q += Math.cos(e) * l / 6; y += Math.sin(e) * l / 6; p.push(q, y); } b.line(0x1a0e0a, 4.6, p).line(0xa04a22, 2.6, p).dot(0xff8a2a, q, y, 1.5 + b.k * 1.2); }
    for (let i = 0; i < 4; i++) { const u = (b.t * 0.7 + i / 4) % 1; b.dot(0xffb04a, (grain(4, i) - 0.5) * 50, 14 - u * 46, 1.5 * (1 - u), 1 - u); }
  },
};

/** The Buried King: a gold death mask in a striped nemes, cracked, with the blue thing that wears it looking out. */
export const sandMaster: MasterLook = {
  hands: [0x3ae8d8, 0xd8a032, 0xd8fff8], ownEyes: true,
  under(b) { b.both((s) => b.poly(0x4a2c08, [8, -16, 25, -6, 29, 16, 20, 25, 8, 14], s).poly(0xe0a62e, [8, -14, 23, -5, 27, 15, 20, 22.4, 8, 12], s)).both((s) => { for (let i = 0; i < 4; i++) b.line(0x1f4f9c, 2.6, [12 + i, 1 + i * 5, 26 + i * 0.3, 0 + i * 5.4], s); }); },
  body(b) {
    b.dot(0x4a2c08, 0, 0, 23).dot(0xc98a1e, 0, 0, 21.4); // A collar of broad beads.
    for (const [r, c] of [[20, 0x1f4f9c], [16.6, 0xf6d06a], [13.4, 0xb8321e]]) b.arc(c, 3, 0, 1, r, r, P * 0.12, P * 0.88);
  },
  over(b) {
    b.push(0, -2);
    b.face(() => {
      // The nemes.
      const o = [-12, -24, 0, -27, 12, -24, 21, -12, 24, 6, 14, 8, -14, 8, -24, 6, -21, -12]; b.poly(0x4a2c08, o).push(0, -1, 0, 0.92).poly(0xf0b838, o).pop();
      b.both((s) => { for (let i = 0; i < 5; i++) b.line(0x1f4f9c, 2.5, [13.4 + i * 0.4, -16 + i * 5.2, 17 + i * 1.3, -17 + i * 5.2], s); for (let i = 0; i < 3; i++) b.line(0x1f4f9c, 2.5, [4 + i * 4, -18.6 + i * 0.6, 3 + i * 3.4, -23.6 + i * 1.6], s); });
      // The mask.
      b.poly(0x4a2c08, [-13, -13, 13, -13, 14, 1, 9, 12, 0, 16.6, -9, 12, -14, 1]).poly(0xffd45a, [-11.4, -11.6, 11.4, -11.6, 12.2, 1, 7.8, 10.6, 0, 14.6, -7.8, 10.6, -12.2, 1]).poly(0xfff0a8, [-11.4, -11.6, 0, -11.6, -1, 2, -4, 8, -11, 1], 1, 0.6);
      b.both((s) => b.poly(0x1b3f86, [2, -2.4, 7, -6.6, 12.6, -4.6, 17, -5.6, 12, -0.6, 7, 0.6], s).ell(0x08201e, 7.4 * s, -3, 8, 5).dot(0x3ae8d8, 7.4 * s + b.fx * 0.6, -3 + Math.sin(b.look) * 0.8, 2.3).dot(0xffffff, 7.4 * s + b.fx * 0.6, -3 + Math.sin(b.look) * 0.8, 1).line(0x1b3f86, 1.8, [3, -8, 8, -9.6, 12, -7.6], s));
      b.poly(0xc98a1e, [-1.4, -3, 1.4, -3, 2.4, 3.6, -2.4, 3.6]).line(0x8a4a10, 1.6, [-4, 7, 0, 7.8, 4, 7]);
      // Cracked, with soul light in the crack.
      b.line(0x08201e, 2.4, [12, 2, 7, 3, 8, 7, 3, 10, 4, 14]).line(0x3ae8d8, 1.3, [12, 2, 7, 3, 8, 7, 3, 10, 4, 14], 1, 0.7 + 0.3 * b.wave(3)); for (let i = 0; i < 3; i++) { const u = (b.t * 0.8 + i / 3) % 1; b.leaf(0x3ae8d8, 7 + Math.sin(u * 6 + i) * 2, 5 - u * 15, -P / 2, 6 * (1 - u), 2 * (1 - u), 0.3, 1, 0.8 * (1 - u)); }
      b.poly(0x4a2c08, [-3, 13, 3, 13, 2.6, 25, 0, 27, -2.6, 25]).poly(0x1f4f9c, [-1.8, 14, 1.8, 14, 1.4, 24, -1.4, 24]).line(0xf0b838, 1, [-1.8, 17, 1.8, 17]).line(0xf0b838, 1, [-1.8, 20.6, 1.8, 20.6]);
      // The cobra, awake.
      const w = b.wave(2.4) * 1.5; b.line(0x4a2c08, 5.4, [0, -13, w * 0.3, -20, w, -28]).line(0xf0b838, 3.2, [0, -13, w * 0.3, -20, w, -28]).poly(0x4a2c08, [w - 7, -26, w - 5, -34, w, -37, w + 5, -34, w + 7, -26, w, -21]).poly(0xffd45a, [w - 5.2, -26, w - 3.8, -32.6, w, -35, w + 3.8, -32.6, w + 5.2, -26, w, -23]).poly(0x1f4f9c, [w - 2.4, -26, w, -29, w + 2.4, -26, w, -23.6]); b.both((s) => b.dot(0x3ae8d8, w + 1.9 * s, -31.6, 1));
    });
    b.pop();
  },
};

/** Be Not Afraid: wheels inside wheels, six wings, and far more eyes than a face has any use for. */
export const devotionMaster: MasterLook = {
  hands: [0xffe08a, 0xfff6de, 0xffc23a], ownEyes: true,
  under(b) {
    const g = b.k; b.dot(0xffe9a0, 0, 0, 36 + g * 6, 0.22 + g * 0.15);
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + b.t * 0.15, l = 42 + (i % 2) * 6 + g * 8; b.line(0xffe9a0, 1.4, [Math.cos(a) * 30, Math.sin(a) * 30, Math.cos(a) * l, Math.sin(a) * l], 1, 0.4 + g * 0.5); }
    const f = b.wave(1.9) * 0.09;
    b.both((s) => { for (const [a, l, n] of [[-1.05, 46, 0], [-0.1, 42, 1], [0.85, 37, 2]]) { const q = a + f * (n - 1 || 1);
      for (let i = 0; i < 4; i++) b.leaf(0xb98a3a, 8, 0, q + i * 0.13 - 0.2, l - i * 4, 7, 0.15, s).leaf(i % 2 ? 0xfffdf4 : 0xffeec0, 8, 0, q + i * 0.13 - 0.2, l - 2 - i * 4, 5, 0.15, s);
      const r = l * 0.66, x = 8 + Math.cos(q) * r, y = Math.sin(q) * r, o = b.wave(1.3, n * 2 + s) > -0.85 ? 1 : 0.1; b.ell(0x7a4a14, x * s, y, 9, 7.4 * o + 1).ell(0xffffff, x * s, y, 7.2, 5.6 * o).dot(0x2a8ad8, x * s + b.fx * 0.8, y, 2 * o).dot(0x0a1a30, x * s + b.fx * 0.8, y, 1 * o); } });
  },
  body(b) {
    b.orb([0x8a5a18, 0xd8a03a, 0xffdc8a, 0xfff6de], 22);
    for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.35, x = Math.cos(a) * 16.4, y = Math.sin(a) * 16.4, o = b.wave(1.1, i * 1.9) > -0.8 ? 1 : 0.12; b.push(x, y, a + P / 2).ell(0x8a5a18, 0, 0, 8.4, 6 * o + 1).ell(0xffffff, 0, 0, 6.6, 4.6 * o).pop().dot(0xc2451c, x + b.fx * 0.7, y + Math.sin(b.look) * 0.5, 1.5 * o); }
  },
  over(b) {
    b.push(b.fx * 1.4, -1 + Math.sin(b.look) * 1.2);
    b.poly(0x8a5a18, [-14, 0, -6, -9, 0, -10.6, 6, -9, 14, 0, 6, 9, 0, 10.6, -6, 9]).poly(0xffffff, [-12, 0, -5, -7.4, 0, -8.8, 5, -7.4, 12, 0, 5, 7.4, 0, 8.8, -5, 7.4]).dot(0x1a5aa8, b.fx * 1.3, Math.sin(b.look) * 1.6, 7).dot(0x4ab8ff, b.fx * 1.3, Math.sin(b.look) * 1.6, 5.4);
    for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + b.t * 0.3; b.line(0xd8f4ff, 0.9, [b.fx * 1.3 + Math.cos(a) * 3, Math.sin(b.look) * 1.6 + Math.sin(a) * 3, b.fx * 1.3 + Math.cos(a) * 5.2, Math.sin(b.look) * 1.6 + Math.sin(a) * 5.2]); } b.dot(0x08121e, b.fx * 1.3, Math.sin(b.look) * 1.6, 2.7).dot(0xffffff, b.fx * 1.3 - 1.6, -2.4, 1.3).pop();
    // The wheels. They are also looking.
    for (const [rx, ry, rot, sp] of [[33, 9, 0.5, 0.9], [33, 9, -0.5, -0.7]]) { b.push(0, 0, rot).arc(0x7a4a14, 4.4, 0, 0, rx, ry, P * 0.03, P * 0.97).arc(0xffd45a, 2.4, 0, 0, rx, ry, P * 0.03, P * 0.97); for (let i = 0; i < 5; i++) { const a = ((b.t * sp * 0.4 + i / 5) % 1 + 1) % 1 * P; b.dot(0x7a4a14, Math.cos(a) * rx, Math.sin(a) * ry, 3.1).dot(0xffffff, Math.cos(a) * rx, Math.sin(a) * ry, 2.2).dot(0xc2451c, Math.cos(a) * rx, Math.sin(a) * ry, 1); } b.pop(); }
    for (let i = 0; i < 3; i++) b.leaf(0xff9a2a, (i - 1) * 7, -19, -P / 2 + (i - 1) * 0.2, 15 - Math.abs(i - 1) * 4 + b.wave(8, i) * 2, 4, 0.2).leaf(0xfff6c8, (i - 1) * 7, -19, -P / 2 + (i - 1) * 0.2, 9 - Math.abs(i - 1) * 2, 2, 0.2);
  },
};

/** Senbazuru: ten thousand folds that stood up as a crane, printed all over, edged in the colour of the open book. */
export const paperMaster: MasterLook = {
  hands: [0xffffff, 0xd8d2c0, 0xffffff], ownEyes: true,
  under(b) {
    const c = b.accent || 0xd8453a, f = b.wave(2) * 0.1; b.ground(48);
    b.both((s) => {
      b.push(6 * s, -2, f * s);
      b.poly(0x2a2824, [0, -9, 18, -30, 45, -38, 38, -20, 46, -9, 32, -3, 34, 12, 17, 10, 0, 13], s).poly(0xfffdf4, [2, -7, 19, -28, 42, -35, 27, -14, 4, 0], s).poly(0xd9d3c2, [4, 0, 27, -14, 36, -19, 42, -9, 20, 0], s).poly(0xbdb6a2, [4, 2, 20, 0, 31, -3, 31.6, 10, 17, 8.4, 3, 10], s).poly(c, [19, -28, 42, -35, 38.6, -29, 21, -23], s).line(0x8d8674, 1, [4, 0, 42, -35], s).line(0x8d8674, 1, [4, 1, 42, -9], s);
      for (let i = 0; i < 4; i++) b.line(0x8d8674, 0.9, [15 + i * 4, -15 - i * 2.4 + 2, 22 + i * 3, -21 - i * 2.2 + 2], s, 0.8); b.pop();
    });
    b.push(0, 12, -b.side * 0.35).poly(0x2a2824, [-7, 0, 0, 29, 7, 0]).poly(0xfffdf4, [-5, 0, 0, 25, 0, 0]).poly(0xbdb6a2, [5, 0, 0, 25, 0, 0]).pop();
  },
  body(b) {
    const o = [0, -23, 14, -16, 23, 0, 13, 15, 0, 23, -13, 15, -23, 0, -14, -16]; b.poly(0x2a2824, o).push(0, 0, 0, 0.92).poly(0xefe9d8, o).pop();
    b.poly(0xfffdf4, [0, -21, -13, -14.6, -21, 0, 0, 4]).poly(0xd9d3c2, [0, -21, 13, -14.6, 21, 0, 0, 4]).poly(0xbdb6a2, [21, 0, 12, 14, 0, 21, 0, 4]).line(0x8d8674, 1, [-21, 0, 0, 4, 21, 0]).line(0x8d8674, 1, [0, 4, 0, 21]);
    for (let i = 0; i < 4; i++) b.line(0x77705f, 1, [-15 + i * 1.8, 5 + i * 3.4, -3, 7 + i * 3.4], 1, 0.75);
  },
  over(b) {
    const c = b.accent || 0xd8453a, s = b.side;
    // The neck comes up, over and forward, and ends in a blade of a beak.
    b.push(0, 0, b.wave(1.6) * 0.03).poly(0x2a2824, [-9, -6, 9, -6, 6 * s, -25, 15 * s, -37, 9 * s, -42, -6 * s, -32]).poly(0xfffdf4, [-7, -7, 1 * s, -7, 1 * s, -25, 9 * s, -39.4, -4 * s, -31]).poly(0xd9d3c2, [1 * s, -7, 7, -7, 4 * s, -25.4, 12.4 * s, -37, 9 * s, -39.4, 1 * s, -25]);
    b.poly(0x2a2824, [5 * s, -43, 19 * s, -39, 38 * s, -27, 14 * s, -29, 5 * s, -33]).poly(0xfffdf4, [7 * s, -41, 18 * s, -37.4, 20 * s, -33, 8 * s, -35]).poly(c, [18 * s, -37.4, 34 * s, -28, 15 * s, -31, 20 * s, -33]).poly(0x2a2824, [10.4 * s, -37.6, 16 * s, -35.6, 11 * s, -34.4]).poly(c, [6 * s, -41, -9 * s, -44 + b.wave(3) * 2, 4 * s, -36]).pop();
    // A paper mask on the body.
    b.face(() => b.both((q) => b.poly(0x2a2824, [2.6, -3, 14, -8.4, 12, 0.4, 6, 2], q).poly(c, [5, -2.8, 12, -6, 10.8, -0.6, 7, 0.6], q).dot(0xffffff, 8.6 * q + b.fx * 0.5, -2.9, 1.3)).poly(0x2a2824, [-3, 6, 3, 6, 0, 11]).poly(c, [-1.5, 6.8, 1.5, 6.8, 0, 9.4]));
    for (let i = 0; i < 3; i++) { const u = (b.t * 0.25 + i / 3) % 1, a = b.t * 0.9 + i * TAU / 3; b.push(Math.cos(a) * 38, 4 + Math.sin(a) * 24, Math.sin(b.t * 2 + i) * 0.5, 0.5 + b.k * 0.2).poly(0x2a2824, [-8, -6, 8, -6, 8, 6, -8, 6]).poly(i % 2 ? c : 0xfffdf4, [-6.6, -4.6, 6.6, -4.6, 6.6, 4.6, -6.6, 4.6]).line(0x77705f, 1.3, [-4, -1.6, 4, -1.6]).line(0x77705f, 1.3, [-4, 1.6, 2, 1.6]).pop(); void u; }
  },
};

/** The Ferryman himself. The hood is empty except for a skull, and the skull is on fire. */
export const deathMaster: MasterLook = {
  hands: [0x3af0c8, 0xd8d0bc, 0x0c2a2a], ownEyes: true,
  under(b) {
    const c = b.accent || 0x3af0c8; b.dot(c, 0, 4, 33, 0.14 + b.k * 0.12);
    const w = (i: number): number => b.wave(1.8, i) * 2.5;
    b.poly(0x05080c, [-17, -10, -29, 12, -37 + w(0), 34, -27, 27, -20 + w(1), 41, -11, 29, 0 + w(2), 42, 10, 29, 20 + w(3), 41, 27, 27, 37 + w(4), 34, 29, 12, 17, -10]).poly(0x17222c, [-13, -8, -24, 12, -30 + w(0), 27, -19, 22, -10, 30, 0, 24, 10, 30, 19, 22, 30 + w(4), 27, 24, 12, 13, -8]);
    for (let i = 0; i < 5; i++) { const u = (b.t * 0.5 + i / 5) % 1; b.leaf(c, (i - 2) * 12 + w(i), 34 - u * 14, -P / 2, 11 * (1 - u), 3, 0.5, 1, 0.6 * (1 - u)); }
  },
  body(b) {
    b.dot(0x05080c, 0, 0, 23).dot(0x17222c, 0, 1, 20); // Ribs in the dark, under the robe's parting.
    b.poly(0x05080c, [-8, 8, 8, 8, 5, 23, -5, 23]); b.both((s) => { for (let i = 0; i < 3; i++) b.arc(0xd8d0bc, 1.7, 2.6 * s, 12 + i * 3.6, 4.4 - i * 0.6, 2, s > 0 ? -P * 0.5 : P * 0.5, s > 0 ? P * 0.4 : P * 1.5); });
  },
  over(b) {
    const c = b.accent || 0x3af0c8;
    b.face(() => {
      // The cowl, peaked like a wave about to break.
      b.poly(0x05080c, [-21, 9, -22, -9, -14, -24, -2 * b.side, -33, -15 * b.side, -43, 10 * b.side, -35, 17, -20, 22, -8, 21, 9, 12, 16, -12, 16]).poly(0x24343f, [-18.6, 7, -19.4, -8, -12, -21.4, 1 * b.side, -30.6, -7 * b.side, -38, 8 * b.side, -32.6, 14.4, -18.6, 19.4, -7, 18.6, 7, 12, 12, -12, 12]).poly(0x020406, [-15, 8, -15.6, -8, -9, -17.6, 0, -21, 9, -17.6, 15.6, -8, 15, 8, 9, 15, -9, 15]);
      // The skull, long and tired.
      b.poly(0x6a6658, [-11, -10, -6, -15.4, 6, -15.4, 11, -10, 11.4, -1, 7, 3, 6, 13, -6, 13, -7, 3, -11.4, -1]).poly(0xf0ead6, [-10, -9.4, -5.4, -14, 5.4, -14, 10, -9.4, 10.2, -1.6, 6, 2.4, 5, 11.4, -5, 11.4, -6, 2.4, -10.2, -1.6]);
      b.both((s) => { b.poly(0x05080c, [1.8, -4, 5, -8, 9.4, -5.4, 8.6, -0.4, 3.6, 0], s); for (const [k, l] of [[c, 11], [0xffffff, 5]] as const) b.leaf(k, 5.6 + b.fx * 0.4 * s, -1.4, -P / 2 + 0.35, l + b.wave(8, s) * 1.6, l * 0.22, 0.3, s); });
      b.poly(0x05080c, [0, 0, 1.9, 4, -1.9, 4]).line(0x05080c, 1.5, [-5, 7.4, 5, 7.4]); for (let i = -2; i <= 2; i++) b.line(0x05080c, 1, [i * 1.9, 5.6, i * 1.9, 9.6]); b.line(0x6a6658, 1, [-4, -14, -2, -10, -4.4, -8]);
    });
    b.both((s) => { for (let i = 0; i < 2; i++) b.horn(0xd8d0bc, 19, 5 + i * 5, -0.9 + i * 0.5, 13 - i * 2, 2.5, -0.5, s); });
  },
};

/** Midas as he became: a dragon the colour of the hoard, sitting on it. */
export const goldMaster: MasterLook = {
  hands: [0xffd24a, 0xc98a14, 0xff3a4a], ownEyes: true,
  under(b) {
    b.ground(52, 25);
    const f = b.wave(1.8) * 0.08;
    b.both((s) => { b.push(8 * s, -4, f * s).poly(0x4a2c04, [0, -6, 14, -28, 40, -37, 43, -20, 36, -10, 38, 3, 25, 2, 22, 13, 0, 10], s).poly(0xa8281e, [3, -5, 16, -25, 37, -33, 39, -20, 32, -11, 33, 0, 22, -1, 19, 9, 2, 7], s); for (const [x, y] of [[40, -37], [37, 2], [22, 12]]) b.line(0x4a2c04, 4.4, [2, -3, 15, -24, x, y], s).line(0xffc62a, 2.4, [2, -3, 15, -24, x, y], s); b.pop(); });
    for (let i = 0; i < 13; i++) { const x = -30 + i * 5, y = 24 + grain(2, i) * 6 - (1 - Math.abs(i - 6) / 6) * 3; b.ell(0x4a2c04, x, y, 11, 6.4).ell(i % 3 ? 0xffc62a : 0xffe27a, x, y - 0.6, 9, 4.6); }
  },
  body(b) {
    b.orb([0x4a2c04, 0xb87810, 0xf0b020, 0xffd65a], 22.6);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - r; i++) b.arc(0x8a5808, 1.3, (i - (5 - r) / 2) * 6.6, 4 + r * 4.8, 3.3, 3.4, 0, P); b.poly(0x4a2c04, [-6, 13, 6, 13, 0, 23]).poly(0xff3a4a, [-4, 14, 4, 14, 0, 20]).poly(0xffb0b0, [-2, 14.6, 1, 14.6, -0.4, 17.4]);
  },
  over(b) {
    b.face(() => {
      b.both((s) => {
        b.horn(0x4a2c04, 9, -15, -0.95, 33, 6.4, -0.7, s).horn(0xffe9a0, 9.6, -15.4, -0.95, 29.5, 4.2, -0.7, s); for (let i = 1; i < 4; i++) { const [x, y] = b.tip(9.6, -15.4, -0.95, i * 7.4, -0.7 * i / 4); b.line(0xa87010, 1.3, [x - 2.5, y - 1.6, x + 2.5, y + 1.6], s); }
        for (let i = 0; i < 3; i++) b.horn(0x4a2c04, 15, -5 + i * 5, -0.35 + i * 0.35, 15 - i * 2, 4.2, 0.1, s).horn(0xffc62a, 15, -5 + i * 5, -0.35 + i * 0.35, 12.4 - i * 2, 2.6, 0.1, s);
      });
      // The long face.
      b.poly(0x4a2c04, [-14, -14, 0, -18, 14, -14, 15, -2, 9, 5, 9.6, 15, 4, 20, -4, 20, -9.6, 15, -9, 5, -15, -2]).poly(0xf0b020, [-12, -12.6, 0, -16, 12, -12.6, 13, -2.6, 7.4, 4.4, 8, 14, 3.4, 18, -3.4, 18, -8, 14, -7.4, 4.4, -13, -2.6]).poly(0xffe27a, [-4, -14, 0, -15.6, 4, -14, 3, 4, 4.4, 11, -4.4, 11, -3, 4]);
      b.both((s) => b.poly(0x4a2c04, [3.6, -2.6, 13, -9, 12.6, -1, 7, 1], s).poly(0xff2a3a, [5.6, -2.8, 11.8, -6.6, 11.4, -1.8, 7.4, -0.4], s).line(0x2a0004, 1.6, [8.8 + b.fx * s * 0.5, -5, 8.6 + b.fx * s * 0.5, -1], s).ell(0x4a2c04, 3.6 * s, 11.4, 2.8, 1.8).horn(0xfffaf0, 6.4, 13.4, P / 2, 6.4, 1.6, 0, s));
      b.line(0x4a2c04, 1.6, [-7.6, 13, 0, 15.4, 7.6, 13]);
      // Whiskers, and a crown because nobody can say no.
      b.both((s) => b.line(0xffe27a, 1.7, [7, 10, 16, 11 + b.wave(2, s) * 1.5, 23, 6 + b.wave(2, s) * 3, 29, 10 + b.wave(2, s) * 4], s));
      b.poly(0x4a2c04, [-9, -15, -10.6, -27, -5, -22, 0, -31, 5, -22, 10.6, -27, 9, -15]).poly(0xffe27a, [-7.4, -16.4, -8.6, -24, -4.4, -19.4, 0, -27.4, 4.4, -19.4, 8.6, -24, 7.4, -16.4]).dot(0xff3a4a, 0, -19.4, 2.2).dot(0x3ad0ff, -5, -18.4, 1.3).dot(0x3ad0ff, 5, -18.4, 1.3);
    });
    for (let i = 0; i < 2; i++) { const u = (b.t * 0.7 + i / 2) % 1; b.both((s) => b.dot(0xff8a2a, s * (4 + u * 9) + b.fx * 2, 12 - u * 12, 1.5 + u * 2.5, 0.5 * (1 - u))); }
    const k = Math.max(0, b.wave(1.7)); b.push(13, -13, b.t).poly(0xffffff, [0, -6 * k, 1, -1, 6 * k, 0, 1, 1, 0, 6 * k, -1, 1, -6 * k, 0, -1, -1]).pop();
  },
};

/** The Ossuary Ram: a great horned skull on a stack of other people's ribs, red marrow lit in every seam. */
export const marrowMaster: MasterLook = {
  hands: [0xff3a2a, 0xf0e6d0, 0xff7a5a], ownEyes: true,
  under(b) {
    b.ground(50);
    for (let i = 0; i < 4; i++) b.both((s) => { const y = 2 + i * 6, w = 31 - i * 3.4; b.horn(0x3a1c14, 6, y, 0.05 + i * 0.1, w, 4.4, 1.5, s).horn(0xe8dcc0, 6, y, 0.05 + i * 0.1, w - 2, 2.8, 1.5, s); });
    b.both((s) => { b.shard([0x3a1c14, 0xc2b494, 0xfff8e6], 14, -6, -0.35, 24, 4.6, s).shard([0x3a1c14, 0xc2b494, 0xfff8e6], 13, -10, -0.8, 21, 4, s); });
  },
  body(b) {
    b.dot(0x3a1c14, 0, 0, 22.6).dot(0x7a1410, 0, 0, 20.6).dot(0xe0301c, 0, 4, 14, 0.7 + 0.3 * b.wave(2.4)).dot(0xff8a4a, 0, 8, 7, 0.6 + b.k * 0.4);
    for (let i = 0; i < 3; i++) b.both((s) => b.line(0x3a1c14, 5.4, [1, 9 + i * 4.6, 9, 7.6 + i * 4.4, 16 - i * 2, 10 + i * 3.6], s).line(0xf0e6d0, 3.4, [1, 9 + i * 4.6, 9, 7.6 + i * 4.4, 16 - i * 2, 10 + i * 3.6], s)); b.line(0x3a1c14, 5, [0, 6, 0, 21]).line(0xfff8e6, 2.8, [0, 6, 0, 20]);
  },
  over(b) {
    b.face(() => {
      b.both((s) => { // Ram's horns: out, down, and round again.
        b.horn(0x3a1c14, 8, -14, -0.75, 62, 9.6, 4.7, s).horn(0xb8a47c, 8.4, -14, -0.75, 58, 7.2, 4.7, s).horn(0xf0e0b4, 8.4, -15, -0.75, 50, 2.6, 4.5, s);
        for (let i = 1; i < 8; i++) { const [x, y, a] = b.tip(8.4, -14, -0.75, i * 6.4, 4.7 * i * 6.4 / 58), w = 6 - i * 0.55; b.line(0x6a5434, 1.3, [x - Math.sin(a) * w, y + Math.cos(a) * w, x + Math.sin(a) * w, y - Math.cos(a) * w], s); }
      });
      b.poly(0x3a1c14, [-13, -15, -5, -19, 5, -19, 13, -15, 14, -4, 8, 3, 6, 17, 0, 21, -6, 17, -8, 3, -14, -4]).poly(0xf6eeda, [-11.4, -14, -4.6, -17, 4.6, -17, 11.4, -14, 12, -4.6, 6.4, 2.4, 4.4, 15.4, 0, 18.6, -4.4, 15.4, -6.4, 2.4, -12, -4.6]).poly(0xffffff, [-4, -15.6, 2, -15.6, 1, 2, -2, 8]);
      const h = 0.7 + 0.3 * b.wave(3.2); b.both((s) => b.poly(0x1e0806, [3, -3, 6, -9, 11.4, -7.6, 10, -1, 5.4, 1], s).dot(0xff3a1a, 7.2 * s + b.fx * 0.5, -4, 3.5 + b.k, 0.5 * h).dot(0xff5a2a, 7.2 * s + b.fx * 0.5, -4, 2).dot(0xffe0a0, 7.2 * s + b.fx * 0.5, -4, 0.9).leaf(0x1e0806, 1.6, 13.4, -P / 2 + 0.2, 7.4, 1.5, 0, s));
      b.line(0xff4a2a, 1.3, [0, -17, 1.6, -12, -1, -8, 1, -4], 1, h).line(0x3a1c14, 1, [-4, 17, 0, 15.6, 4, 17]);
      b.horn(0x3a1c14, 0, -16, -P / 2, 19, 5).horn(0xf0e6d0, 0, -16, -P / 2, 16, 3.2);
    });
  },
};

/** The Thunderhead: the whole storm in one place, with a brow, and lightning where a beard should be. */
export const tempestMaster: MasterLook = {
  hands: [0xffe84a, 0x3a4a6e, 0xe8f6ff], ownEyes: true,
  under(b) {
    b.ground(50);
    // A funnel where his legs would be.
    for (let i = 0; i < 5; i++) { const y = 17 + i * 5.4, w = 36 - i * 6.4, o = Math.sin(b.t * 4 + i * 0.9) * (1 + i); b.ell(0x1c2740, o, y, w + 3, 8).ell(i % 2 ? 0x8aa4cc : 0x5c74a0, o, y, w, 5.6).arc(0xe8f6ff, 1.2, o, y, w / 2, 2.6, b.t * 5 + i, b.t * 5 + i + 1.6, 0.8); }
    for (const [x, y, r] of [[-27, -5, 11], [27, -5, 11], [-31, 6, 8], [31, 6, 8], [-21, -17, 11], [21, -17, 11]]) b.dot(0x141c30, x + b.wave(1, x) * 1.2, y, r).dot(0x33456c, x + b.wave(1, x) * 1.2, y - 1.4, r - 2);
  },
  body(b) {
    b.blob(0x141c30, 0, 0, 24.5, 24, 11, 0.06, 2).dot(0x2c3c60, 0, -1, 21.4).dot(0x40568a, 0, -4, 16);
    for (const [x, y, r] of [[-14, 8, 8], [14, 8, 8], [0, 14, 9]]) b.dot(0x22304f, x, y, r).dot(0x33456c, x, y - 1.6, r - 2);
    if (Math.floor(b.t * 3) % 4 === 0) b.dot(0xd8ecff, 0, -2, 18, 0.28);
  },
  over(b) {
    // Cloud for hair.
    for (const [x, y, r] of [[-20, -15, 8], [20, -15, 8], [-12, -23, 10], [12, -23, 10], [0, -28, 11.4]]) b.dot(0x141c30, x + b.wave(1.1, x) * 1, y, r);
    for (const [x, y, r] of [[-20, -16, 6], [20, -16, 6], [-12, -24.6, 7.8], [12, -24.6, 7.8], [0, -29.6, 9]]) b.dot(0x9ab0d4, x + b.wave(1.1, x) * 1, y, r).dot(0xe4eefc, x + b.wave(1.1, x) * 1 - 1.4, y - 2, r * 0.6);
    b.face(() => {
      // The beard.
      for (let i = -3; i <= 3; i++) { const l = 25 - Math.abs(i) * 4 + b.k * 5; b.bolt(0xffd21a, 2.6, i * 4.4, 7, i * 6.4 + b.fx, 7 + l, i * 3, 4).bolt(0xffffff, 1, i * 4.4, 7, i * 6.4 + b.fx, 7 + l, i * 3, 4); }
      b.both((s) => b.leaf(0x141c30, 0, 4, 0.1, 18, 4.8, -0.7, s).leaf(0xe4eefc, 0, 4, 0.1, 15, 3, -0.7, s));
      b.poly(0x0a1020, [-5, 7.6, 5, 7.6, 3, 11.4, -3, 11.4]); b.both((s) => b.poly(0x0a1020, [1.6, -5, 13.4, -9, 12.4, 0, 5, 1.6], s).dot(0xffe84a, 7.6 * s, -3, 4 + b.k * 2, 0.35).poly(0xffe84a, [3.6, -3.8, 11.8, -6.6, 11, -0.8, 5.8, 0.2], s).dot(0x0a1020, 8 * s + b.fx * 0.8, -3, 1.3));
      b.both((s) => b.poly(0x141c30, [0.6, -5, 15, -15, 18, -8, 4, -2.6], s).poly(0xe4eefc, [2.4, -5.8, 14.6, -13, 15.6, -9.4, 4.4, -4.4], s));
    });
    b.both((s) => b.bolt(0xffe84a, 1.6, 27 * s, -2, 42 * s, 9 + b.wave(3, s) * 6, 2 + s, 4));
  },
};

/** The Weigher of Hearts: a jackal made of night sky, in gold, with the stars still moving in him. */
export const mythMaster: MasterLook = {
  hands: [0xffd24a, 0x1a1550, 0xfff0b0], ownEyes: true,
  under(b) {
    b.ground(48);
    b.both((s) => { b.poly(0x5a3a08, [10, -14, 24, -6, 29, 18, 22, 28, 11, 18], s).poly(0xffc83a, [10, -12, 22, -5, 26.6, 17, 21.4, 25, 11, 16], s); for (let i = 0; i < 5; i++) b.line(0x1c3a9c, 2.5, [13 + i * 0.6, -2 + i * 5, 24 + i * 0.7, -3 + i * 5.3], s); });
  },
  body(b) {
    b.dot(0x080620, 0, 0, 23).dot(0x17124a, 0, 0, 21).dot(0x3a2a96, -4, -4, 13, 0.55);
    for (let i = 0; i < 14; i++) b.dot(i % 4 ? 0xffffff : 0xffd24a, (grain(21, i) - 0.5) * 36, (grain(22, i) - 0.5) * 34, 0.6 + grain(23, i) * 0.8, 0.5 + 0.5 * b.wave(2, i * 2));
    for (const [r, c] of [[20, 0xffc83a], [16.4, 0x1c3a9c], [13, 0xffe9a0]]) b.arc(c, 2.8, 0, 1, r, r, P * 0.16, P * 0.84); b.dot(0x5a3a08, 0, 19, 4.6).dot(0x3ae0d0, 0, 19, 3.2).dot(0xffffff, -1, 18, 1);
  },
  over(b) {
    b.face(() => {
      // Ears first: tall, and always turning to something.
      b.both((s) => { const tw = b.wave(1.3, s * 2) * 0.05; b.push(8 * s, -13, tw * s).poly(0x080620, [-6, 3, -3.6, -20, 2, -33, 8.6, -18, 7.6, 4], s).poly(0x2a2078, [-3.8, 2, -2, -18, 2, -28, 6.4, -17, 5.4, 3], s).poly(0xffc83a, [-0.4, 0, 0.4, -14, 2.2, -22, 4, -14, 3, 1], s).pop(); });
      b.poly(0x080620, [-15, -10, -8, -18, 8, -18, 15, -10, 13, 1, 6, 6, 5, 18, 0, 21, -5, 18, -6, 6, -13, 1]).poly(0x221a68, [-13, -9.4, -7, -16, 7, -16, 13, -9.4, 11, 0, 4.6, 5, 3.6, 16.6, 0, 19, -3.6, 16.6, -4.6, 5, -11, 0]).poly(0x4a3cb8, [-3, -15, 3, -15, 1.8, 4, 2, 12, -2, 12, -1.8, 4]);
      b.poly(0x080620, [-3.6, 13, 3.6, 13, 1.6, 17, -1.6, 17]).line(0xffc83a, 1, [0, 17, 0, 19]);
      b.both((s) => b.poly(0xffc83a, [2, -2.4, 7, -7.6, 13, -6, 18.4, -8, 12.6, -1, 7, 1], s).poly(0x080620, [4, -2.6, 7.4, -5.8, 11.4, -4.4, 8, -0.8], s).dot(0xffffff, 7.8 * s + b.fx * 0.5, -3.3, 1.6).line(0xffc83a, 1.7, [7.4, 0, 6.4, 5, 9.6, 7.6], s));
      // The nemes band with the sun on it.
      b.poly(0x5a3a08, [-15, -11, -9, -19.6, 9, -19.6, 15, -11, 9, -14, -9, -14]).poly(0xffc83a, [-12.4, -12.4, -8, -18, 8, -18, 12.4, -12.4, 8, -15.4, -8, -15.4]).dot(0x5a3a08, 0, -20.6, 6).dot(0xff7a2a, 0, -20.6, 4.5).dot(0xffe9a0, -1, -21.6, 1.8);
    });
    for (let i = 0; i < 4; i++) { const a = b.t * 0.6 + i * P / 2, x = Math.cos(a) * 37, y = -6 + Math.sin(a) * 27, r = 4.4 + b.wave(3, i); b.push(x, y, b.t).poly(i % 2 ? 0xffd24a : 0xcfe0ff, [0, -r, r * 0.25, -r * 0.25, r, 0, r * 0.25, r * 0.25, 0, r, -r * 0.25, r * 0.25, -r, 0, -r * 0.25, -r * 0.25]).pop(); }
  },
};

/** The Black Knight: ebony horse off somebody's board, with a mane of violet fire and the whole game already played out. */
export const psychicMaster: MasterLook = {
  hands: [0xb05aff, 0xf4ecd8, 0x2a1440], ownEyes: true,
  under(b) {
    b.ground(50, 27); b.dot(0x8a3aff, 0, -2, 34, 0.14 + b.k * 0.14);
    const s = -b.side; // The mane, streaming off the back of the neck.
    for (let i = 0; i < 7; i++) { const a = -1.9 + i * 0.36, l = 31 - Math.abs(i - 2.5) * 2 + b.wave(5, i) * 3 + b.k * 5; b.leaf(0x4a12a0, 5, -16 + i * 5, s > 0 ? P - a - P : a, l, 6, 0.3, s).leaf(0xb05aff, 5, -16 + i * 5, s > 0 ? P - a - P : a, l - 6, 3.8, 0.3, s).leaf(0xf0d8ff, 5, -16 + i * 5, s > 0 ? P - a - P : a, l - 14, 1.8, 0.3, s); }
    b.ell(0x0c0814, 0, 26, 50, 13).ell(0x3a2c50, 0, 24.6, 46, 9).ell(0xd8b04a, 0, 22, 41, 7.4).ell(0x1c1428, 0, 20.4, 38, 7.4);
  },
  body(b) {
    b.orb([0x0c0814, 0x1e162c, 0x342848, 0x52426e], 22.4);
    for (let y = 0; y < 3; y++) for (let x = -3; x < 3; x++) if ((x + y) % 2 === 0) b.poly(0xf4ecd8, [x * 5.4, 7 + y * 4.6, x * 5.4 + 5.4, 7 + y * 4.6, x * 5 + 5, 11.6 + y * 4.6, x * 5, 11.6 + y * 4.6], 1, 0.9 - y * 0.15);
  },
  over(b) {
    const s = b.side; // Carved in profile, so he always faces his target.
    b.poly(0x0c0814, [-15, 8, -19, -8, -15, -23, -7, -32, -8, -42, 1, -34, 7, -41, 9, -30, 17, -20, 29, -8, 31, 0, 25, 6, 17, 3, 10, 3, 15, 9, 10, 13, -8, 13], s);
    b.poly(0x3a2c50, [-12.6, 7, -16, -8, -12.6, -21.6, -5, -30, -5.6, -37, 0.6, -31, 5.6, -36, 7, -29, 15, -18.6, 26.4, -7, 28, -1, 24, 3, 17.6, 0.4, 6, 0.6, 11, 8.4, 8, 10.6, -6, 10.6], s).poly(0x6a5490, [-4, -29, 0, -29, 6, -27, 14, -17, 24, -7, 14, -9, 4, -14, -2, -22], s).poly(0x1c1428, [-12, 5, -14.6, -8, -11, -20, -7, -25, -9, -12, -6, 0, 0, 9, -5, 9], s);
    const o = 2.2 + b.k * 1.4; b.poly(0x0c0814, [2, -19, 9, -22, 15, -14.6, 7, -13], s).dot(0xb05aff, 8.8 * s, -17, 4.6, 0.45).poly(0xe8c8ff, [4.4, -17.6, 8.6, -17.6 - o, 12.6, -15.4, 8, -15.4 + o * 0.4], s).dot(0x4a12a0, 9 * s, -16.8, 1.2).ell(0x0c0814, 25.4 * s, -3.4, 2.8, 1.9).line(0x0c0814, 1.6, [28, 1, 21, -1.4, 17, -0.6], s).teeth(0xf4ecd8, 17, 24, 0.4, 4, 2.2, 0);
    // Bridle, and a third eye set in the brow of it.
    b.line(0xd8b04a, 2, [15, -18, 18, -9, 17, 0], s).line(0xd8b04a, 2, [-13, -10, 2, -9, 17, -6], s).dot(0xd8b04a, 2 * s, -9, 2.4);
    b.push(1 * s, -26.6, 0.5 * s).ell(0xd8b04a, 0, 0, 10.4, 8).ell(0xffffff, 0, 0, 7.6, 3.4 + b.k * 2.4).dot(0xff3ad0, b.fx * 0.8, 0, 1.9).pop();
    for (let i = 0; i < 3; i++) { const a = b.t * 0.7 + i * TAU / 3, x = Math.cos(a) * 39, y = 3 + Math.sin(a) * 20; b.push(x, y, 0, 0.9).poly(0x0c0814, [-5, 8, 5, 8, 2.6, 2, 2.6, -1, -2.6, -1, -2.6, 2]).dot(0x0c0814, 0, -4, 4.6).poly(0xf4ecd8, [-3.4, 6.8, 3.4, 6.8, 1.5, 2, 1.5, -1, -1.5, -1, -1.5, 2]).dot(0xf4ecd8, 0, -4, 3.2).pop(); }
  },
};

/** Exposure: everything else has burned away, and what is left is the X-ray, walking about inside its own glow. */
export const radiationMaster: MasterLook = {
  hands: [0x8aff2a, 0x0a1e0c, 0xe8ffb0], ownEyes: true,
  under(b) {
    b.dot(0x5aff1a, 0, 0, 38 + b.wave(3) * 2, 0.12 + b.k * 0.12).dot(0x8aff2a, 0, 0, 30, 0.16);
    b.push(0, 0, b.t * 0.5); for (let i = 0; i < 3; i++) { const a = i * TAU / 3, p: number[] = []; for (let j = 0; j <= 6; j++) { const u = a - 0.5 + j / 6; p.push(Math.cos(u) * 44, Math.sin(u) * 44); } for (let j = 6; j >= 0; j--) { const u = a - 0.5 + j / 6; p.push(Math.cos(u) * 27, Math.sin(u) * 27); } b.poly(0x081208, p).push(Math.cos(a) * 1.6, Math.sin(a) * 1.6, 0, 0.94).poly(0xd8f01a, p).pop(); } b.pop();
  },
  body(b) {
    b.dot(0x1f5a10, 0, 0, 24).dot(0x061008, 0, 0, 22.6).dot(0x0e2c10, 0, 2, 17);
    // The chest on the film.
    b.line(0xc8ff8a, 2.4, [0, 6, 0, 21]); for (let i = 0; i < 4; i++) b.both((s) => b.arc(0x9aff4a, 1.8, 0, 8 + i * 3.6, 14 - i * 1.8, 4, s > 0 ? P * 0.02 : P * 0.62, s > 0 ? P * 0.38 : P * 0.98, 0.9)); b.dot(0xf6ff3a, -5, 12, 3.4 + b.wave(5) * 0.9, 0.9);
  },
  over(b) {
    const j = Math.floor(b.t * 12) % 9 === 0 ? 2 : 0;
    b.face(() => {
      b.push(j, 0);
      b.poly(0x061008, [-15, -8, -12, -20, 0, -25, 12, -20, 15, -8, 12, 1, 8, 4, 7, 13, -7, 13, -8, 4, -12, 1]).poly(0x7adc2a, [-13, -8, -10.4, -18, 0, -22.4, 10.4, -18, 13, -8, 10.4, 0, 6.4, 3, 5.6, 11.4, -5.6, 11.4, -6.4, 3, -10.4, 0]).poly(0xd8ffa0, [-10, -9, -8, -16.4, 0, -20, 7, -17, 4, -10, -6, -8]);
      b.both((s) => b.poly(0x061008, [2, -4, 5, -9, 11, -7.4, 10.6, -1, 5.6, 1], s).dot(0xf6ff3a, 7 * s + b.fx * 0.5, -3.8, 3.4 + b.k * 1.4, 0.5).dot(0xffffff, 7 * s + b.fx * 0.5, -3.8, 1.6)).poly(0x061008, [0, 0, 2, 4, -2, 4]);
      for (let i = -2; i <= 2; i++) b.line(0x061008, 1.1, [i * 2.1, 5.4, i * 2.1, 10.4]); b.line(0x061008, 1.3, [-5.6, 8, 5.6, 8]).line(0x061008, 1.2, [3, -22, 5, -16, 2, -13, 4, -10]);
      // Something has started growing.
      b.horn(0x1f5a10, -8, -17, -2.1, 17, 5, 0.9).horn(0xb8ff4a, -8, -17, -2.1, 14, 3, 0.9).horn(0x1f5a10, 9, -17, -0.9, 23, 5.4, -0.9).horn(0xb8ff4a, 9, -17, -0.9, 20, 3.2, -0.9).horn(0x1f5a10, 1, -21, -1.5, 13, 4, 0.5).horn(0xb8ff4a, 1, -21, -1.5, 10, 2.4, 0.5); b.pop();
    });
    for (let i = 0; i < 6; i++) { const u = (b.t * 0.6 + i / 6) % 1; b.dot(0xc8ff5a, Math.sin(i * 2.4 + u * 4) * 20, 16 - u * 50, 2.2 * (1 - u) + 0.5, 0.8 * (1 - u)); }
  },
};

/** What the chains were for: a prison door for a face, one huge eye behind the bars, and nobody holding the key. */
export const bindMaster: MasterLook = {
  hands: [0xc03aff, 0x3a3644, 0xffd24a], ownEyes: true,
  under(b) {
    b.ground(50);
    for (const [a, l] of [[-2.55, 46], [-0.6, 46], [2.7, 43], [0.42, 43]]) { const q = a + b.wave(1.4, a) * 0.06; for (let i = 0; i < 6; i++) { const r = 18 + i * (l - 18) / 5; b.push(Math.cos(q) * r, Math.sin(q) * r + Math.sin(i * 0.7) * 3, q).ell(0x0e0c14, 0, 0, 10, i % 2 ? 3 : 7.4); if (i % 2) b.ell(0x9a92ac, 0, 0, 8, 1.6); else b.ell(0x9a92ac, 0, 0, 8, 5.4).ell(0x0e0c14, 0, 0, 4.4, 2); b.pop(); } const r = l + 3; b.push(Math.cos(q) * r, Math.sin(q) * r, q).horn(0x0e0c14, -3, 0, 0.5, 13, 3.6, -2.2).horn(0xd8d2e4, -2, 0, 0.5, 11, 2, -2.2).pop(); }
  },
  body(b) {
    b.orb([0x0e0c14, 0x2c2838, 0x45405a, 0x625c7c], 23.4);
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + 0.26; b.dot(0x0e0c14, Math.cos(a) * 20, Math.sin(a) * 20, 2.4).dot(0xffd24a, Math.cos(a) * 20, Math.sin(a) * 20, 1.4); }
  },
  over(b) {
    b.face(() => {
      // The eye, upright like a keyhole.
      const o = Math.max(0.3, 0.85 + b.k * 0.25 + b.wave(1.1) * 0.06), hot = b.k > 0.55 ? 0xff3a4a : 0xc03aff;
      b.ell(0x0e0c14, 0, 0, 29, 35).ell(hot, 0, 0, 25 * o, 31).ell(0xf2e0ff, 0, 0, 20 * o, 27).dot(hot, b.fx * 1.6, Math.sin(b.look) * 3, 8.4).dot(0x4a0a7a, b.fx * 1.6, Math.sin(b.look) * 3, 6).leaf(0x08040e, b.fx * 1.6, -8 + Math.sin(b.look) * 3, P / 2, 16, 2.4 + b.k).dot(0xffffff, b.fx * 1.6 - 2.6, -3.4 + Math.sin(b.look) * 3, 1.6);
      for (let i = 0; i < 4; i++) b.both((s) => b.line(hot, 0.9, [9.6, -7 + i * 4.6, 6.4, -4.6 + i * 3], s, 0.8));
      // The bars, and the lock across them.
      for (const x of [-9, 9]) b.line(0x0e0c14, 5, [x, -17, x, 17]).line(0x9a92ac, 2.8, [x, -17, x, 17]).line(0xe8e4f0, 0.9, [x - 0.8, -16, x - 0.8, 16]);
      b.line(0x0e0c14, 6, [-16, 13, 16, 13]).line(0x9a92ac, 3.6, [-16, 13, 16, 13]).arc(0x0e0c14, 4, 0, 13, 5, 6, P, TAU).arc(0xe8e4f0, 2, 0, 13, 5, 6, P, TAU).poly(0x0e0c14, [-8, 12, 8, 12, 7, 24, -7, 24]).poly(0xffc62a, [-6.4, 13.4, 6.4, 13.4, 5.6, 22.4, -5.6, 22.4]).dot(0x0e0c14, 0, 17, 1.8).poly(0x0e0c14, [-1, 17, 1, 17, 1.6, 21, -1.6, 21]);
    });
    // Nails, driven in from above.
    for (let i = -3; i <= 3; i++) { const a = -P / 2 + i * 0.29, l = 15 - Math.abs(i) * 1.6, x = Math.cos(a) * 20, y = Math.sin(a) * 20, ex = Math.cos(a) * (20 + l), ey = Math.sin(a) * (20 + l); b.line(0x0e0c14, 4, [x, y, ex, ey]).line(0xd8d2e4, 2, [x, y, ex, ey]).push(ex, ey, a).poly(0x0e0c14, [-2, -4.6, 2, -4.6, 2, 4.6, -2, 4.6]).poly(0xffd24a, [-1, -3.4, 1, -3.4, 1, 3.4, -1, 3.4]).pop(); }
  },
};

/** The Elder Oak: old enough to have a face, a whole autumn on his head, and somebody living in the hollow. */
export const woodMaster: MasterLook = {
  hands: [0xffb03a, 0x5a3a1e, 0x9ad84a], ownEyes: true,
  under(b) {
    b.ground(56);
    b.both((s) => { for (const [a, l] of [[0.35, 33], [0.85, 33], [1.3, 27]]) b.horn(0x24140a, 8, 9, a, l, 8, -0.7, s).horn(0x6a4422, 8, 9, a, l - 3, 5.4, -0.7, s);
      b.horn(0x24140a, 11, -13, -0.85, 31, 6.4, -0.6, s).horn(0x6a4422, 11, -13, -0.85, 28, 4, -0.6, s).horn(0x24140a, 21, -21, -0.15, 17, 4, -0.5, s).horn(0x6a4422, 21, -21, -0.15, 15, 2.4, -0.5, s); });
  },
  body(b) {
    const o = [-13, -22, 13, -22, 20, -12, 21, 4, 25, 17, 14, 23, 0, 21, -14, 23, -25, 17, -21, 4, -20, -12]; b.dot(0x24140a, 0, 0, 23).poly(0x24140a, o).push(0, 0, 0, 0.91).poly(0x6a4422, o).pop();
    b.both((s) => b.line(0x3c2410, 1.8, [16, -14, 14, -4, 17, 6, 15, 18], s).line(0x9a6a38, 1.4, [18, -9, 17, 0, 19.6, 8], s).line(0x3c2410, 1.5, [9, 14, 10, 21], s)); b.line(0x9a6a38, 1.3, [-4, -20, -5, -14]).line(0x9a6a38, 1.3, [4, -20, 3, -15]);
    b.both((s) => b.ell(0x24140a, 18 * s, 12, 12, 5).ell(0xffa83a, 18 * s, 11, 10, 3.4));
  },
  over(b) {
    // The crown of leaves, in three coats.
    const L: number[][] = [[-27, -24, 9], [27, -24, 9], [-17, -33, 11], [17, -33, 11], [0, -37, 12], [-9, -25, 10], [9, -25, 10]];
    for (const [x, y, r] of L) b.blob(0x5a1c08, x + b.wave(1.2, x) * 1.2, y, r + 2, r + 1.6, 11, 0.18, x); for (const [x, y, r] of L) b.blob(x % 2 ? 0xd8501a : 0xe87a1a, x + b.wave(1.2, x) * 1.2, y - 1, r, r - 0.6, 11, 0.16, x); for (const [x, y, r] of L) b.blob(0xffc23a, x + b.wave(1.2, x) * 1.2 - 2, y - 3, r * 0.55, r * 0.45, 9, 0.2, x);
    b.face(() => {
      // Brow, nose and a hollow for a mouth.
      b.both((s) => b.ell(0x1a0c04, 7.6 * s, -4, 12, 10).dot(0xffb83a, 7.6 * s + b.fx * 0.8, -3.6 + Math.sin(b.look), 3.6).dot(0xfff6c0, 7.6 * s + b.fx * 0.8, -3.6 + Math.sin(b.look), 1.7).poly(0x24140a, [1, -7, 15, -14, 18, -8, 4, -4.4], s).poly(0x8a5c30, [3, -7.8, 14.4, -12.4, 15.6, -9.4, 5, -6], s));
      b.leaf(0x24140a, 0, -5, P / 2, 15, 4.6).leaf(0x9a6a38, -0.4, -4, P / 2, 12, 2.6);
      b.blob(0x1a0c04, 0, 13.4, 8.6, 5, 9, 0.12, 2); b.both((s) => b.dot(0xffe27a, 2.4 * s, 13.4, b.wave(0.9) > -0.9 ? 1.3 : 0.2));
      // A beard of moss, longer with every ring.
      for (let i = -4; i <= 4; i++) { const l = 9 + b.k * 9 - Math.abs(i) * 0.9; b.leaf(0x2c4a14, i * 3.2, 17, P / 2 - i * 0.07, l + 2.4, 2.8, b.wave(1.6, i) * 0.25).leaf(0x7aa83a, i * 3.2, 17, P / 2 - i * 0.07, l, 1.6, b.wave(1.6, i) * 0.25); }
    });
    for (let i = 0; i < 4; i++) { const u = (b.t * 0.22 + i / 4) % 1; b.leaf(i % 2 ? 0xffc23a : 0xe8601a, (grain(9, i) - 0.5) * 62 + Math.sin(u * 9 + i) * 6, -24 + u * 54, u * 9 + i, 7, 2.3, 0.4, 1, 1 - u * u); }
  },
};

/** The Raven Lord: a cloak of glass feathers, a beak like an axe, and violet light wherever the glass is thin. */
export const obsidianMaster: MasterLook = {
  hands: [0x9a5aff, 0x120c1c, 0xe4d4ff], ownEyes: true,
  under(b) {
    b.ground(44, 23);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const a = -0.35 + i * (P + 0.7) / 8 + b.wave(1.6, i) * 0.03, l = (r ? 25 : 32) - Math.abs(i - 4) * 0.6; b.shard(r ? [0x08050e, 0x2a1f42, 0x8a6ad0] : [0x08050e, 0x171024, 0x4a3a78], Math.cos(a) * 9, 1 + Math.sin(a) * 8, a + (r ? 0.1 : 0), l, r ? 4.6 : 5.6); }
  },
  body(b) {
    b.orb([0x08050e, 0x171024, 0x241a3a, 0x3a2c5c], 22.4);
    b.poly(0x4a3a78, [-15, 5, -6, 8, -9, 17]).poly(0x8a6ad0, [-15, 5, -6, 8, -11, 9]).poly(0x35285a, [4, 9, 15, 5, 9, 17]).poly(0xb89aff, [13, 5.6, 15, 5, 9.4, 15]); b.dot(0x08050e, 0, 17, 4).dot(0x2ad0c0, 0, 17, 2.8).dot(0xd8fff8, -0.8, 16.2, 0.9);
  },
  over(b) {
    b.face(() => {
      // Swept crest.
      const k = -b.side; for (const [x, a, l] of [[-8, -2.3, 20], [-3, -2.0, 27], [3, -1.75, 31], [8, -1.5, 25], [12, -1.2, 18]]) b.shard([0x08050e, 0x2a1f42, 0x8a6ad0], x * -k, -14, k > 0 ? -P - a : a, l, 4.4);
      b.poly(0x08050e, [-17, -10, -9, -20, 9, -20, 17, -10, 15, 0, 6, 5, -6, 5, -15, 0]).poly(0x2a1f42, [-15, -9.6, -8, -18, 8, -18, 15, -9.6, 13, -1, 5, 3, -5, 3, -13, -1]).poly(0x5a4690, [-8, -18, 8, -18, 2, -10, -2, -10]);
      const h = 2 + b.k * 1.4; b.both((s) => b.poly(0x08050e, [3, -3, 7, -9, 16, -10.4, 13, -2.6, 8, 0], s).dot(0x9a5aff, 9.4 * s, -5.4, 4.4 + b.k * 2, 0.35 + b.k * 0.3).poly(0xc89aff, [5.4, -4, 8, -7.6, 13.6, -8.4, 11.6, -4, 8, -2.4], s).dot(0xffffff, 9.4 * s + b.fx * 0.5, -5.4, h * 0.75));
    });
    // The beak: two facets and an edge, out over everything.
    b.push(b.fx * 2.2, -1, (b.side * 0.55)).poly(0x08050e, [-6.6, -5, 6.6, -5, 5, 8, 0.6 * b.side, 27, -5, 8]).poly(0x4a3a78, [-5, -4, 0, -5, 0.4 * b.side, 23, -3.6, 7.4]).poly(0xb89aff, [5, -4, 0, -5, 0.4 * b.side, 23, 3.6, 7.4]).line(0xffffff, 1, [0, -4, 0.3 * b.side, 20]).pop();
    b.both((s) => b.shard([0x08050e, 0x35285a, 0xb89aff], 15, 1, 0.1, 17, 4.6, s).shard([0x08050e, 0x2a1f42, 0x8a6ad0], 14, 6, 0.55, 17, 4.4, s));
  },
};

/** The Verdigris Automaton: a green cathedral statue wired to the mains. (Its head is a pylon; the rig draws that.) */
export const copperMaster: MasterLook = {
  hands: [0x5ae8ff, 0x2f8a78, 0xffb06a], ownEyes: true,
  under(b) {
    b.ground(50);
    b.both((s) => {
      b.poly(0x0c2620, [13, -9, 27, -13, 36, -5, 35, 8, 24, 13, 14, 9], s).poly(0x3aa890, [15, -7, 27, -10.6, 33, -4, 32, 0, 15, 1], s).poly(0x1f6a5a, [15, 2, 32, 1, 32, 6.6, 24, 10.6, 15, 8], s);
      for (let i = 0; i < 4; i++) b.ell(0x4a2008, 27 * s, -14 - i * 4.4, 15 - i * 2.4, 5.4).ell(0xe08a4a, 27 * s, -14.6 - i * 4.4, 12.6 - i * 2.4, 3); b.dot(0x0c2620, 27 * s, -33, 4.6).dot(0xffb06a, 27 * s, -33, 3.4).dot(0xffffff, 26 * s, -34, 1.1);
      b.bolt(0x5ae8ff, 1.3 + b.k, 27 * s, -35, 13 * s, -41 + b.wave(5, s) * 3, 3 + s, 4);
    });
  },
  body(b) {
    b.dot(0x0c2620, 0, 0, 23.2).dot(0x1f6a5a, 0, 0, 21.4).dot(0x3aa890, -1, -2, 18).ell(0x8adcc4, -7, -11, 12, 5, 0.7);
    // Where the green has worn through.
    b.blob(0xa85a24, 12, -9, 6, 5, 8, 0.2, 3).blob(0xe08a4a, 12.6, -9.4, 4, 3, 7, 0.2, 5).blob(0xa85a24, -14, 9, 5, 4, 8, 0.2, 6).blob(0xe08a4a, -14, 8.6, 3, 2.4, 7, 0.2, 8);
    b.push(0, 4);
    // The coil in its chest.
    b.dot(0x0c2620, 0, 13, 8).dot(0xa85a24, 0, 13, 6.6).dot(0x0c2620, 0, 13, 5).dot(0x5ae8ff, 0, 13, 3.4 + b.k * 1.2).dot(0xffffff, 0, 13, 1.7); for (let i = 0; i < 6; i++) b.dot(0xffd0a0, Math.cos(i * TAU / 6) * 5.8, 13 + Math.sin(i * TAU / 6) * 5.8, 0.8); b.pop();
  },
  over(b) {
    b.face(() => {
      // A bronze-age face, sternly cast, low enough to clear the pylon's foot.
      b.push(0, 5.4);
      b.poly(0x0c2620, [-14, -10, 14, -10, 14, 0, 8, 7, -8, 7, -14, 0]).poly(0x2a8472, [-12.4, -8.6, 12.4, -8.6, 12.4, -0.6, 7, 5.4, -7, 5.4, -12.4, -0.6]).poly(0x8adcc4, [-14, -11, 0, -8.4, 14, -11, 13, -6.4, 0, -5, -13, -6.4]).poly(0x8adcc4, [-1.8, -7, 1.8, -7, 2.6, 2, -2.6, 2]);
      b.both((s) => b.poly(0x061410, [3.6, -4.6, 12, -5.4, 11, 0, 4.6, 0], s).poly(0x5ae8ff, [5, -3.6, 10.6, -4.2, 10, -1, 5.6, -1], s).dot(0xffffff, 7.8 * s + b.fx * 0.5, -2.4, 1.2));
      b.poly(0x061410, [-6, 3.2, 6, 3.2, 5, 5.4, -5, 5.4]); for (let i = -2; i <= 2; i++) b.line(0x8adcc4, 0.9, [i * 2.2, 3, i * 2.2, 5.6]); b.pop();
    });
    if (b.k > 0.1) for (let i = 0; i < 3; i++) { const a = i * 2.1 + Math.floor(b.t * 9); b.bolt(0xd8f8ff, 1.2, Math.cos(a) * 19, Math.sin(a) * 19, Math.cos(a + 1.1) * 21, Math.sin(a + 1.1) * 21, i, 4); }
  },
};

/** The Last Round: nothing left to hurt. Skin split to the light underneath, an iron jaw, and hair gone white-hot. */
export const painMaster: MasterLook = {
  hands: [0xff3a2a, 0x8a0e18, 0xffd0a0], ownEyes: true,
  under(b) {
    b.ground(48); b.dot(0xff2a1a, 0, 0, 32, 0.14 + b.k * 0.2);
    // Blades nobody ever pulled out.
    for (const [x, y, a, l] of [[-12, -4, -2.75, 33], [13, 3, -0.15, 31], [-13, 8, 2.75, 28]]) { const [ex, ey] = b.tip(x, y, a, l); b.line(0x1a0a0e, 5.4, [x, y, ex, ey]).line(0xcad2da, 3, [x, y, ex, ey]).push(ex, ey, a).poly(0x1a0a0e, [-2, -7, 2, -7, 2, 7, -2, 7]).poly(0xc9952a, [-1, -6, 1, -6, 1, 6, -1, 6]).line(0x1a0a0e, 5, [1, 0, 11, 0]).line(0x6a3a1e, 2.8, [1, 0, 10, 0]).pop(); }
  },
  body(b) {
    b.orb([0x2a060c, 0x6a0c18, 0x96141e, 0xb82a2a], 22.4); const h = 0.7 + 0.3 * b.wave(4);
    for (const q of [[-20, -8, -13, -5, -15, 1, -8, 6], [20, -5, 14, 2, 16, 8, 9, 13], [-15, 15, -8, 12, -4, 18, 2, 15], [5, 21, 6, 15, 12, 14]]) b.line(0x2a060c, 4.2 + b.k, q).line(0xff6a1a, 2.4 + b.k, q, 1, h).line(0xfff0b0, 1, q, 1, h);
    b.line(0xf0e6dc, 2.2, [-19, 5, -9, 11], 1, 0.9).line(0xf0e6dc, 2.2, [-18, 9, -10, 14], 1, 0.9);
  },
  over(b) {
    b.face(() => {
      // Hair, straight up and burning.
      for (const [c, r, w] of [[0x2a060c, 1.1, 5.4], [0xff7a1a, 1, 4.2], [0xfff6d8, 0.72, 2.6]]) for (let i = 0; i < 9; i++) { const a = -P / 2 + (i - 4) * 0.27, l = (25 - Math.abs(i - 4) * 1.6 + grain(5, i) * 6 + b.wave(11, i * 2) * 2) * (1 + b.k * 0.3); b.horn(c, (i - 4) * 3.5, -14 + Math.abs(i - 4) * 0.9, a, l * r, w, 0.35 * -b.side); }
      // Brow, one good eye and the one that went.
      b.ember(0xffd24a, 0x1a0206, 1, 7.6, -4, 12 + b.k * 3, 8 + b.k * 2, 0.4); b.line(0x2a060c, 5, [-12, -10, -4, 3]).line(0xffa08a, 2, [-12.6, -11, -3.6, 4]); b.glare(0x2a060c, 1, 4.6);
      // The jaw, bolted on.
      b.poly(0x14090c, [-16, 3, -11, 5, 0, 7, 11, 5, 16, 3, 14, 14, 7, 20, -7, 20, -14, 14]).poly(0x6c747e, [-14, 5.4, -10, 7, 0, 8.8, 10, 7, 14, 5.4, 12, 13, 6, 18, -6, 18, -12, 13]).poly(0xb4bec8, [-14, 5.4, -10, 7, 0, 8.8, 10, 7, 14, 5.4, 13.4, 8, 0, 11, -13.4, 8]);
      for (let i = -3; i <= 3; i++) b.horn(0xe8eef4, i * 3.3, 9.4 - Math.abs(i) * 0.5, -P / 2, 6.8 + (i % 2 ? 0 : 2), 1.8).horn(0x14090c, i * 3.3, 15.6, P / 2, 2.4, 1); b.both((s) => b.dot(0x14090c, 11.6 * s, 11, 2).dot(0xff6a1a, 11.6 * s, 11, 1));
    });
  },
};

/** The Derby Demon: an iron jammer in a cracked flint helmet, a mohawk that burns as high as it is fast, and a chain for a tail. */
export const frictionMaster: MasterLook = {
  hands: [0xff6a1e, 0x17181c, 0xffd25a], ownEyes: true,
  under(b) {
    b.ground(46); b.dot(0xff3a10, 0, 2, 30, 0.08 + b.k * 0.2);
    // The chain whips behind, a flint hook on its end.
    const back = b.look + P, r = 15; let x = Math.cos(back) * r, y = Math.sin(back) * r * 0.7 + 7, a = back;
    for (let i = 0; i < 9; i++) { a = back + Math.sin(b.t * (5 + b.k * 7) - i * 0.75) * 0.16 * i * 0.6; x += Math.cos(a) * 5.4; y += Math.sin(a) * 4.6; b.push(x, y, a).ell(0x17181c, 0, 0, 9.4, i % 2 ? 4 : 7).ell(i % 2 ? 0x9a7a1e : 0xe8c24a, 0, 0, 7.2, i % 2 ? 2 : 4.8).pop(); }
    b.push(x, y, a).poly(0x17181c, [0, -5, 14, -8, 20, 0, 14, 8, 0, 5]).poly(0x7d8494, [2, -3.4, 13, -6, 17, 0, 2, 0]).poly(0xb9c0cc, [13, -6, 17, 0, 13, 6, 10, 0]).pop();
    // Shoulder pads, spiked.
    b.both((s) => { for (const [px, py, an, l] of [[21, 0, -0.75, 16], [24, 6, -0.1, 15], [19, -5, -1.3, 13]]) b.horn(0x17181c, px, py, an, l, 5, 0.1, s).horn(0xb9c0cc, px, py, an, l - 3, 3, 0.1, s); b.ell(0x17181c, 20 * s, 6, 20, 17).ell(0xa01c22, 20 * s, 5, 16, 13).ell(0xe84a3a, 19 * s, 2, 9, 4.6); });
  },
  body(b) {
    b.orb([0x17181c, 0x2c2d33, 0x3d4250, 0x565c6c], 23);
    // The jammer's star on the chest.
    const p: number[] = []; for (let i = 0; i < 10; i++) { const a = -P / 2 + i * P / 5, r = i % 2 ? 3.4 : 7.6; p.push(Math.cos(a) * r, 15 + Math.sin(a) * r * 0.8); } b.push(0, 0).poly(0x17181c, p.map((v, i) => (i % 2 ? 15 + (v - 15) * 1.4 : v * 1.35))).poly(0xffd25a, p).pop();
  },
  over(b) {
    b.face(() => {
      // The mohawk: a blade of fire, front to back.
      for (const [c, z, w] of [[0x4a0a04, 1.14, 8], [0xff4b14, 1, 6.6], [0xff9a1e, 0.76, 4.8], [0xfff6d0, 0.46, 2.8]]) for (let i = 0; i < 6; i++) { const u = (i - 2.5) * 4.6 * b.side, l = (19 + b.k * 22 - Math.abs(i - 2) * 2.4 + grain(4, i) * 6 + b.wave(13, i * 1.9) * 2.5) * z; b.horn(c, -u, -17 + Math.abs(u) * 0.22, -P / 2 - b.side * (0.14 + i * 0.05 + b.k * 0.3), l, w, -b.side * (0.35 + b.k * 0.3)); }
      // The helmet, knapped out of flint and split.
      const dome = (r: number, y: number): number[] => { const q: number[] = []; for (let i = 0; i <= 12; i++) { const a = P + i * P / 12; q.push(Math.cos(a) * r, y + Math.sin(a) * r * 0.86); } return q; };
      b.poly(0x17181c, [...dome(23, -3), 21, 3, -21, 3]).poly(0x5a6172, [...dome(20.6, -4), 18, 0, -18, 0]).poly(0x8a92a4, [-17, -12, -6, -21, -3, -12, -11, -5]).poly(0x3d4250, [6, -20, 17, -11, 15, -4, 5, -10]).poly(0xb9c0cc, [-5, -21, 3, -21, 1, -13, -3, -12]);
      b.line(0x17181c, 3, [9, -21, 6, -14, 11, -10, 8, -4]).line(0xff6a1e, 1.3, [9, -21, 6, -14, 11, -10, 8, -4], 1, 0.6 + b.k * 0.4);
      b.poly(0x17181c, [-22, -4, 22, -4, 21, 1.6, -21, 1.6]).poly(0xc8282d, [-20.5, -2.8, 20.5, -2.8, 20, 0.2, -20, 0.2]); for (const x of [-15, -5, 5, 15]) b.dot(0xffd25a, x, -1.3, 1.1);
      // Eyes in the dark under it, and a mouthguard full of teeth.
      b.poly(0x0a0a0d, [-17, 1, 17, 1, 14, 11, 0, 13, -14, 11]); b.both((s) => b.ember(0xff5a14, 0xfff6d0, s, 7.4, 5.4, 11 + b.k * 2, 6 + b.k * 1.5, 0.3));
      b.poly(0x17181c, [-13, 10.5, 13, 10.5, 9, 20, -9, 20]).poly(0xa01c22, [-11, 11.6, 11, 11.6, 8, 18.6, -8, 18.6]); b.teeth(0xf4efe6, -10, 10, 12, 3.4, 7).teeth(0xf4efe6, -7.6, 7.6, 18.4, -2.8, 6);
      b.both((s) => b.line(0x17181c, 2.6, [19, 1, 12, 15], s).line(0xe9e2d2, 1.2, [19, 1, 12, 15], s));
    });
  },
};

/** The Commissioner: a mountain in a navy greatcoat, collar up and cap pulled down, and only two eyes between them. */
export const authorityMaster: MasterLook = {
  hands: [0x9a1420, 0xe9e6dc, 0xffffff], ownEyes: true,
  under(b) {
    b.ground(60);
    // The coat hangs off his shoulders like a cape, its lining showing red as it swings.
    const sway = b.wave(1.9) * 2.6 - Math.cos(b.look) * 4, hem = (i: number): number => b.wave(2.4, i * 1.3) * 1.8;
    b.poly(0x05070f, [-31, -5, -37 + sway, 20, -33 + sway, 34 + hem(0), -16 + sway, 30 + hem(1), 0 + sway, 36 + hem(2), 16 + sway, 30 + hem(3), 33 + sway, 34 + hem(4), 37 + sway, 20, 31, -5]);
    b.poly(0x8e1220, [-28, 0, -33 + sway, 20, -30 + sway, 31 + hem(0), -16 + sway, 27 + hem(1), 0 + sway, 33 + hem(2), 16 + sway, 27 + hem(3), 30 + sway, 31 + hem(4), 33 + sway, 20, 28, 0]);
    b.poly(0xd4283a, [-28, 2, -32 + sway, 20, -28 + sway, 28 + hem(0), -24, 6], 1, 0.5 + b.k * 0.5).poly(0xd4283a, [28, 2, 32 + sway, 20, 28 + sway, 28 + hem(4), 24, 6], 1, 0.5 + b.k * 0.5);
    b.poly(0x111a3a, [-30, -7, -33 + sway * 0.7, 18, -20 + sway * 0.6, 27 + hem(1), -8, 20, 8, 20, 20 + sway * 0.6, 27 + hem(3), 33 + sway * 0.7, 18, 30, -7]);
  },
  body(b) {
    b.orb([0x070b1c, 0x121c40, 0x1c2b5e, 0x2c4184], 23.4);
    // Buttoned across: two rows of gold, and the sash of office.
    b.poly(0x0c1430, [-9, 4, 9, 4, 7, 22, -7, 22]).line(0x2c4184, 1.1, [-9, 4, -7, 22]).line(0x2c4184, 1.1, [9, 4, 7, 22]);
    b.both((s) => { for (let i = 0; i < 3; i++) b.dot(0x6b4a0c, 5 * s, 10 + i * 4.4, 1.9).dot(0xffd45a, 5 * s - 0.3, 9.7 + i * 4.4, 1.3); });
    // A chest of medals.
    for (const [i, c] of [0xd4283a, 0x4aa0ff, 0xf2f4f8].entries()) { const x = -18 + i * 4.3; b.poly(0x05070f, [x - 2, 6.6, x + 2, 6.6, x + 2, 11.4, x - 2, 11.4]).poly(c, [x - 1.5, 7, x + 1.5, 7, x + 1.5, 11, x - 1.5, 11]).dot(0x6b4a0c, x, 13.2, 2.3).dot(0xffd45a, x, 13, 1.6); }
    // Epaulettes, fringed in gold.
    b.both((s) => {
      for (let i = 0; i < 6; i++) b.line(0xc08a1e, 2.2, [(16 + i * 2.9) * s, 0, (16.6 + i * 3.1) * s, 6.4 + b.wave(4, i + s) * 0.8 - i * 0.35]);
      b.ell(0x05070f, 23 * s, -2.6, 22, 10.6).ell(0xb07c18, 23 * s, -3, 19, 8).ell(0xffd45a, 22 * s, -4.2, 13, 3.8).dot(0xfff6d6, 23 * s, -3.6, 1.5);
    });
  },
  over(b) {
    const hot = b.k > 0.02;
    b.face(() => {
      // Nothing between the collar and the cap but the dark and two eyes.
      b.poly(0x04060c, [-19, -12, 19, -12, 20, 2, 12, 9, -12, 9, -20, 2]);
      b.both((s) => b.ember(hot ? 0xff2a1e : 0x58b4ff, 0xffffff, s, 7.6, -3, 11 + b.k * 3, 5.2 + b.k * 1.6, 0.26));
      // The collar, turned up.
      b.both((s) => b.poly(0x05070f, [24, -9, 21, 10, 8, 17, 0, 11, 0, 4, 9, 6, 17, 0], s).poly(0x24376e, [22, -6, 19.4, 8.6, 8, 14.8, 1.4, 10, 1.4, 6, 9.6, 8, 18.4, 1.6], s).line(0xffd45a, 1.2, [22, -6, 18.4, 1.6, 9.6, 8, 1.4, 6], s));
      // The cap: a great crown raked back, black peak low over the eyes.
      b.poly(0x05070f, [-23, -11, -33, -25, -28, -33, -11, -40, 11, -40, 28, -33, 33, -25, 23, -11]);
      b.poly(0x18264f, [-21, -13, -30, -25, -26, -31, -10, -37.6, 10, -37.6, 26, -31, 30, -25, 21, -13]);
      b.poly(0x2f4788, [-26, -31, -10, -37.6, 10, -37.6, 17, -34.8, -4, -31, -27.4, -27.6]);
      b.poly(0x9a1420, [-22.4, -18.4, 22.4, -18.4, 22, -12, -22, -12]).line(0xffd45a, 1.3, [-22.4, -18.4, 22.4, -18.4]).line(0xffd45a, 1.3, [-22, -12.4, 22, -12.4]);
      b.poly(0x030409, [-23, -12.4, 23, -12.4, 18, -7.4, 9, -5.6, 0, -5, -9, -5.6, -18, -7.4]).line(0x8ea4d8, 1.3, [-16, -9.4, -8, -8, 1, -7.6], 1, 0.8);
      b.both((s) => b.leaf(0xffd45a, 7.4, -9.6, -0.16, 6, 1.5, 0, s).leaf(0xffd45a, 12.4, -10.4, -0.2, 5.4, 1.4, 0, s));
      // His star.
      const p = (r: number): number[] => Array.from({ length: 20 }, (_, i) => { const a = -P / 2 + Math.floor(i / 2) * P / 5, q = Math.floor(i / 2) % 2 ? r * 0.46 : r; return i % 2 ? -24.6 + Math.sin(a) * q : Math.cos(a) * q; });
      b.poly(0x4a3206, p(11.4)).poly(0xffd45a, p(9)).poly(0xfff3c0, p(4.6)).dot(hot ? 0xff2a1e : 0x2a5bd7, 0, -24.6, 2.1);
    });
  },
};

/**
 * Authority under Martial Law: the same Commissioner, dressed for it. The coat is black and plated, a gas mask fills the dark
 * under the cap, and the cap keeps its red band and star so nobody takes him for one of his own SWAT men.
 */
export const authorityMasterLaw: MasterLook = {
  hands: [0x9a1420, 0x15181f, 0x4a5260], ownEyes: true,
  under(b) {
    b.ground(66);
    const sway = b.wave(1.9) * 2.6 - Math.cos(b.look) * 4, hem = (i: number): number => b.wave(2.4, i * 1.3) * 1.8;
    // The radio on his back, its light turning over from red to blue.
    b.line(0x05070f, 2.6, [-19, -8, -25, -46]).line(0x4a5260, 1.2, [-19, -8, -25, -46]);
    const on = b.wave(7) > 0 ? 0xff2a1e : 0x3a8cff;
    b.dot(on, -25, -47, 6, 0.28).dot(on, -25, -47, 2.6).dot(0xffffff, -25.6, -47.6, 0.9);
    // The coat, torn at the hem, red inside.
    b.poly(0x020305, [-33, -6, -41 + sway, 20, -37 + sway, 37 + hem(0), -27 + sway, 30 + hem(1), -18 + sway, 38 + hem(2), -8 + sway, 31 + hem(3), 0 + sway, 40 + hem(4), 8 + sway, 31 + hem(5), 18 + sway, 38 + hem(6), 27 + sway, 30 + hem(7), 37 + sway, 37 + hem(8), 41 + sway, 20, 33, -6]);
    b.poly(0xa81526, [-29, 0, -37 + sway, 20, -34 + sway, 32 + hem(0), -27 + sway, 26 + hem(1), -18 + sway, 34 + hem(2), -8 + sway, 27 + hem(3), 0 + sway, 36 + hem(4), 8 + sway, 27 + hem(5), 18 + sway, 34 + hem(6), 27 + sway, 26 + hem(7), 34 + sway, 32 + hem(8), 37 + sway, 20, 29, 0]);
    b.poly(0xe8344a, [-29, 2, -36 + sway, 20, -32 + sway, 28 + hem(0), -25, 6], 1, 0.5 + b.k * 0.5).poly(0xe8344a, [29, 2, 36 + sway, 20, 32 + sway, 28 + hem(8), 25, 6], 1, 0.5 + b.k * 0.5);
    b.poly(0x14171e, [-32, -8, -36 + sway * 0.7, 18, -22 + sway * 0.6, 26 + hem(1), -8, 20, 8, 20, 22 + sway * 0.6, 26 + hem(7), 36 + sway * 0.7, 18, 32, -8]);
  },
  body(b) {
    b.orb([0x020305, 0x0e1116, 0x1a1e26, 0x2a303b], 23.4);
    // Breastplate in two halves, edged in gold, with a belt of gas grenades under it.
    b.both((s) => b.poly(0x05070b, [0.4, 2, 17, 2, 19, 9, 14, 16.4, 0.4, 17.4], s).poly(0x39414e, [1.2, 3, 16, 3, 17.6, 8.6, 13, 15, 1.2, 16], s).poly(0x566070, [1.2, 3, 16, 3, 16.6, 5.4, 1.2, 6.4], s).line(0xffd45a, 1, [16, 3, 17.6, 8.6, 13, 15, 1.2, 16], s));
    b.poly(0x05070b, [-17, 16, 17, 16, 13, 21.6, -13, 21.6]);
    for (const x of [-9, -3, 3, 9]) b.poly(0x6d7a52, [x - 1.9, 16.6, x + 1.9, 16.6, x + 1.9, 21, x - 1.9, 21]).line(0xd8dcc8, 1, [x - 1.9, 18, x + 1.9, 18]);
    // Steel pauldrons where the epaulettes were, the gold kept along the rim.
    b.both((s) => {
      b.poly(0x05070b, [12, -9, 24, -14, 35, -8, 37, 3, 29, 7, 14, 4], s).poly(0x39414e, [14, -7.4, 24, -12, 33.4, -6.8, 35, 2, 28.4, 5, 15.6, 2.4], s);
      b.poly(0x6b7788, [14, -7.4, 24, -12, 33.4, -6.8, 24.6, -7.6], s).line(0xffd45a, 1.5, [35, 2, 28.4, 5, 15.6, 2.4], s).line(0x05070b, 1.2, [17, -3, 25, -4.4, 34, -2], s);
      b.dot(0x05070b, 29 * s, 1, 1.5).dot(0xffd45a, 29 * s, 0.8, 0.9);
    });
  },
  over(b) {
    const hot = b.k > 0.02, lens = hot ? 0xff2a1e : 0x58b4ff;
    b.face(() => {
      // The mask: rubber, two round lenses, and a filter either side of the snout.
      b.poly(0x030406, [-20, -12, 20, -12, 21, 1, 14, 10, 6, 15, -6, 15, -14, 10, -21, 1]).poly(0x1c2129, [-18, -11, 18, -11, 19, 0, 12.6, 8.4, 5, 13, -5, 13, -12.6, 8.4, -19, 0]);
      b.both((s) => {
        b.dot(0x05070b, 12 * s, 9.6, 6).dot(0x39414e, 12 * s, 9.4, 4.8).dot(0x6b7788, 12 * s, 9.2, 3.2).dot(0x14171e, 12 * s, 9.2, 2);
        b.dot(lens, 8 * s, -2.6, 9.4 + b.k * 2, 0.22).dot(0x05070b, 8 * s, -2.6, 7.2).dot(0x6b7788, 8 * s, -2.6, 6.2).dot(hot ? 0x6a0a08 : 0x123a66, 8 * s, -2.6, 5.1);
        // Narrowed behind the glass.
        b.ember(lens, 0xffffff, s, 8, -2.6, 9, 4.6 + b.k, 0.3);
        b.line(0xffffff, 1.1, [5 * s, -5.6, 7 * s, -6.6], 1, 0.7);
      });
      b.poly(0x05070b, [-4.6, 5, 4.6, 5, 5.4, 12, 0, 15, -5.4, 12]).poly(0x39414e, [-3.4, 6, 3.4, 6, 4, 11.4, 0, 13.6, -4, 11.4]);
      for (let i = 0; i < 3; i++) b.line(0x05070b, 1, [-2.8, 7.6 + i * 1.9, 2.8, 7.6 + i * 1.9]);
      // The cap in black, plated along the crown.
      b.poly(0x020305, [-23, -11, -34, -25, -29, -34, -11, -41, 11, -41, 29, -34, 34, -25, 23, -11]);
      b.poly(0x191d25, [-21, -13, -31, -25, -27, -32, -10, -38.6, 10, -38.6, 27, -32, 31, -25, 21, -13]);
      b.poly(0x39414e, [-27, -32, -10, -38.6, 10, -38.6, 27, -32, 28.6, -28.8, 10, -34.6, -10, -34.6, -28.6, -28.8]).line(0x8b97a8, 1.1, [-26, -32.2, -10, -38, 6, -38], 1, 0.9);
      b.poly(0xb81a2a, [-22.4, -18.4, 22.4, -18.4, 22, -12, -22, -12]).line(0xffd45a, 1.3, [-22.4, -18.4, 22.4, -18.4]).line(0xffd45a, 1.3, [-22, -12.4, 22, -12.4]);
      b.poly(0x020305, [-23, -12.4, 23, -12.4, 18, -7.8, 9, -6.4, 0, -6, -9, -6.4, -18, -7.8]).line(0x8b97a8, 1.3, [-16, -9.6, -8, -8.6, 1, -8.2], 1, 0.9);
      const p = (r: number): number[] => Array.from({ length: 20 }, (_, i) => { const a = -P / 2 + Math.floor(i / 2) * P / 5, q = Math.floor(i / 2) % 2 ? r * 0.46 : r; return i % 2 ? -24.6 + Math.sin(a) * q : Math.cos(a) * q; });
      b.poly(0x4a3206, p(11.4)).poly(0xffd45a, p(9)).poly(0xfff3c0, p(4.6)).dot(hot ? 0xff2a1e : 0x2a5bd7, 0, -24.6, 2.1);
    });
  },
};

/** The Ironclad: no mechanic left, only the tank he built. A cast hull on caterpillar tracks, twin stacks smoking, one lamp behind the slit. */
export const steelMaster: MasterLook = {
  hands: [0xffb02e, 0x14170c, 0xd8dee6], ownEyes: true,
  under(b) {
    b.ground(74);
    // The stacks, and what comes out of them.
    b.both((s) => {
      for (let i = 0; i < 4; i++) { const u = (b.t * 0.55 + i / 4 + (s > 0 ? 0.13 : 0)) % 1; b.dot(0x8a8f86, 15 * s + s * u * 7 + b.wave(2, i) * 2, -36 - u * 26, 3 + u * 7, (1 - u) * 0.42); }
      b.poly(0x0a0c06, [10.6, -14, 10.6, -38, 20, -38, 20, -12], s).poly(0x4a5160, [12, -14, 12, -36, 18.6, -36, 18.6, -12], s).poly(0x8d99a8, [12, -14, 12, -36, 14, -36, 14, -13], s);
      b.ell(0x0a0c06, 15.3 * s, -37.6, 12, 4.6).ell(0xff7a1a, 15.3 * s, -37.4, 7, 2.4, 0.5 + 0.3 * b.wave(9, s) + b.k * 0.2);
    });
    // Tracks either side: cleats run down them, wheels turn inside.
    b.both((s) => {
      const o = [19, -16, 24, -21, 33, -21, 38, -15, 38, 19, 33, 26, 24, 26, 19, 21];
      b.poly(0x0a0c06, o, s);
      b.push(28.5 * s, 2.5, 0, 0.86).poly(0x2a2f28, o.map((v, i) => (i % 2 ? v - 2.5 : v - 28.5)), s).pop();
      const run = (b.t * 9) % 6.4;
      for (let y = -19; y < 24; y += 6.4) { const q = y + run; if (q < 23) b.poly(0x6c7568, [20.4, q, 36.8, q, 36.8, q + 2.8, 20.4, q + 2.8], s).line(0xb6bfae, 0.9, [20.4, q, 36.8, q], s); }
    });
  },
  body(b) {
    // The hull: sloped plates meeting on a ridge.
    const o = [-13, -23, 13, -23, 24, -11, 25, 9, 15, 23, -15, 23, -25, 9, -24, -11];
    b.poly(0x0a0c06, o).push(0, 0, 0, 0.92).poly(0x55622c, o).pop();
    b.poly(0x8b9a4e, [-11.6, -20.6, 11.6, -20.6, 20, -10, 0, -6.4, -20, -10]).poly(0x6c7a38, [-22, -9, 0, -5, 0, 8, -22.6, 7]).poly(0x3d4720, [0, 8, 22.6, 7, 13.6, 20.8, -13.6, 20.8, -22.6, 7]);
    // Camo, and a shell scar or two.
    b.blob(0x3d4720, -12, 1, 6.4, 3.8, 8, 0.3, 3).blob(0xa39f6a, 13, -2, 5, 3, 7, 0.3, 5).blob(0x5b4a2e, 8, -15, 6, 2.6, 8, 0.3, 7);
    b.dot(0x0a0c06, 16.6, 4, 2.6).dot(0x8d99a8, 16.2, 3.6, 1.5);
    // Hazard skirt along the bottom, a tow hook each side.
    b.poly(0x0a0c06, [-18, 12.4, 18, 12.4, 14, 20, -14, 20]);
    for (let i = -3; i < 3; i++) b.poly(0xffb02e, [i * 5 + 1, 13.6, i * 5 + 4, 13.6, i * 5 + 2.4, 18.8, i * 5 - 0.6, 18.8]);
    for (const [x, y] of [[-20, -7.6], [-12, -18.4], [12, -18.4], [20, -7.6], [-21.4, 5], [21.4, 5]]) b.dot(0x0a0c06, x, y, 1.9).dot(0xd8dee6, x - 0.3, y - 0.4, 1);
  },
  over(b) {
    b.face(() => {
      // The turret is his head: a cast dome, a black slit, one lamp that looks where he aims.
      b.poly(0x0a0c06, [-17, 3, -19, -7, -13, -18, 0, -21.6, 13, -18, 19, -7, 17, 3, 8, 7.6, -8, 7.6]);
      b.poly(0x6c7a38, [-15, 2, -17, -7, -11.6, -16.4, 0, -19.6, 11.6, -16.4, 17, -7, 15, 2, 7, 5.8, -7, 5.8]);
      b.poly(0xa8b76a, [-15.4, -8.6, -11, -15.6, 0, -18.6, 6, -17.2, -3, -14.4, -10, -9.4]);
      b.poly(0x050603, [-15.4, -7.4, 15.4, -7.4, 13.6, -0.6, -13.6, -0.6]);
      const ex = Math.cos(b.look) * 8, hot = b.k > 0.05 ? 0xff3a1e : 0xffb02e;
      b.dot(hot, ex, -4, 8, 0.24 + b.k * 0.2).ell(hot, ex, -4, 11 + b.k * 3, 5.4).ell(0xfff6d8, ex, -4, 5.4, 3);
      b.line(0x6c7a38, 1.6, [-5, -7.4, -4.4, -0.6]).line(0x6c7a38, 1.6, [5, -7.4, 4.4, -0.6]);
      // The gun he talks through: a stub barrel under the slit with a muzzle brake.
      const kick = b.k * 2;
      b.poly(0x0a0c06, [-5, 2.6, 5, 2.6, 5.8, 13.6 - kick, -5.8, 13.6 - kick]).poly(0x8d99a8, [-3.6, 3.4, 3.6, 3.4, 4.2, 12.4 - kick, -4.2, 12.4 - kick]).poly(0xd8dee6, [-3.6, 3.4, -1.4, 3.4, -1.8, 12.4 - kick, -4.2, 12.4 - kick]);
      b.ell(0x0a0c06, 0, 13.6 - kick, 13, 6).ell(0x050603, 0, 13.6 - kick, 7.6, 3.4);
      // The hatch, thrown open, and the old patrol goggles hung on it.
      b.ell(0x0a0c06, -3, -19.6, 17, 6.4).ell(0x3d4720, -3, -20, 13.6, 4.4).poly(0x0a0c06, [-12, -20, -14, -31, -3, -32, 3, -21]).poly(0x8b9a4e, [-10.4, -21, -12, -29.6, -3.6, -30.4, 1, -22]);
      b.line(0x1b1914, 2, [-12, -26, 0, -27]).dot(0x23272c, -8.6, -26, 3.2).dot(0x7fd0ec, -8.6, -26, 2.1).dot(0x23272c, -2.6, -26.6, 3.2).dot(0x7fd0ec, -2.6, -26.6, 2.1);
      // An aerial with a pennant.
      const w = b.wave(3) * 2;
      b.line(0x0a0c06, 2, [10, -17, 12 + w * 0.4, -40]).line(0xd8dee6, 0.9, [10, -17, 12 + w * 0.4, -40]).poly(0xe0302a, [12 + w * 0.4, -40, 25 + w, -36.4 + w * 0.5, 11.6 + w * 0.3, -32]);
    });
  },
};

/** The Iron Horse: the boiler has become a locomotive. Smokebox door for a face, a furnace behind it, a cowcatcher for a jaw, wheels that never stop. */
export const pressureMaster: MasterLook = {
  hands: [0xff5a36, 0x0c0d10, 0x3a3f47], ownEyes: true,
  under(b) {
    b.ground(78);
    // Driving wheels either side, turning faster the more it holds, with the rod between them and the hub.
    b.both((s) => {
      const turn = b.t * (2.4 + b.k * 9) * s;
      b.push(30 * s, 9, turn);
      b.dot(0x08090b, 0, 0, 16).dot(0xc3291d, 0, 0, 14).dot(0x08090b, 0, 0, 11.4);
      for (let i = 0; i < 4; i++) b.push(0, 0, i * P / 4).poly(0xe0402c, [-12, -1.4, 12, -1.4, 12, 1.4, -12, 1.4]).pop();
      b.poly(0xf0cf72, [-5, -4.6, 5, -4.6, 7.6, -11, -7.6, -11]).dot(0x08090b, 0, 0, 4.8).dot(0xf0cf72, 0, 0, 3).pop();
      const px = 30 * s + Math.cos(turn) * 7.6, py = 9 + Math.sin(turn) * 7.6;
      b.line(0x08090b, 5.4, [px, py, 15 * s, py * 0.4 + 7]).line(0xc4cad1, 2.8, [px, py, 15 * s, py * 0.4 + 7]).dot(0xf0cf72, px, py, 2.6);
    });
    // The boiler running back behind the door, banded in brass, with a dome and a bell on its shoulder.
    b.poly(0x08090b, [-25, -6, -23, -24, -12, -33, 12, -33, 23, -24, 25, -6, 24, 16, -24, 16]);
    b.poly(0x23272e, [-22.6, -6, -21, -22.6, -11, -30.6, 11, -30.6, 21, -22.6, 22.6, -6]).line(0xf0cf72, 1.8, [-22, -13, -19.6, -22, -10.6, -29, 10.6, -29, 19.6, -22, 22, -13]);
    const swing = b.wave(5) * (0.2 + b.k * 0.35);
    b.both((s) => b.line(0x08090b, 2.2, [17 * s, -27, 21 * s, -38, 27 * s, -33]));
    b.push(24 * b.side, -35, swing).poly(0x08090b, [-3, 0, 3, 0, 6.6, 10.4, -6.6, 10.4]).poly(0xe8b84a, [-2, 1, 2, 1, 5, 9, -5, 9]).dot(0x8a5a1c, 0, 10.6, 2).pop();
    // The chimney, flared at the lip, a red glow down its throat.
    b.poly(0x08090b, [-7.4, -26, -8, -43, -14, -53, 14, -53, 8, -43, 7.4, -26]).poly(0x343a43, [-5.6, -27, -6.2, -43, -11.4, -51, 11.4, -51, 6.2, -43, 5.6, -27]).poly(0x6b737e, [-5.6, -27, -6.2, -43, -11.4, -51, -6, -51, -3, -43, -2.6, -27]);
    b.line(0xf0cf72, 2, [-7, -43, 7, -43]).line(0xc3291d, 2.4, [-6.6, -33, 6.6, -33]);
    b.ell(0x08090b, 0, -53, 29, 8).ell(0xff5a36, 0, -52.8, 20, 4.6, 0.45 + b.k * 0.55).ell(0xffe0a0, 0, -52.6, 11, 2.4, b.k * 0.9);
  },
  body(b) {
    // The smokebox ring, studded, and the red buffer beam the jaw hangs from.
    b.dot(0x08090b, 0, 0, 24.6).dot(0x3a3f47, 0, 0, 23).dot(0x191c21, 0, 0, 20.4);
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16; b.dot(0x08090b, Math.cos(a) * 21.6, Math.sin(a) * 21.6, 1.7).dot(0xd9dee4, Math.cos(a) * 21.6 - 0.3, Math.sin(a) * 21.6 - 0.4, 0.95); }
    b.poly(0x08090b, [-27, 12, 27, 12, 27, 21, -27, 21]).poly(0xc3291d, [-25.4, 13.4, 25.4, 13.4, 25.4, 19.4, -25.4, 19.4]).poly(0xf0604a, [-25.4, 13.4, 25.4, 13.4, 25.4, 15, -25.4, 15]);
    b.both((s) => b.dot(0x08090b, 21 * s, 16.4, 5.6).dot(0xc4cad1, 21 * s, 16.4, 4.2).dot(0x7d848d, 21 * s, 16.8, 2.6));
    // The cowcatcher: bars splayed from the beam to a point at the floor.
    b.poly(0x08090b, [-19, 19, 19, 19, 25, 30, 0, 38, -25, 30]);
    for (let i = -4; i <= 4; i++) { const foot = i * 5.2, low = 35.4 - Math.abs(i) * 1.7; b.poly(i % 2 ? 0xc3291d : 0xe8b84a, [i * 3.8 - 1.3, 20.4, i * 3.8 + 1.3, 20.4, foot + 1.5, low, foot - 1.5, low]); }
    b.line(0x08090b, 1.6, [-21, 26, 0, 31.4, 21, 26]);
  },
  over(b) {
    b.face(() => {
      // The door swings with the aim: dished iron, hinge straps, brass rim.
      b.dot(0x08090b, 0, -1, 18).dot(0xf0cf72, 0, -1, 16.6).dot(0x08090b, 0, -1, 15).dot(0x2c3138, 0, -1, 14.2).ell(0x4b535e, -3, -7.4, 17, 8, 0.7);
      b.poly(0x08090b, [-16, -2.4, 16, -2.4, 16, 0.4, -16, 0.4]);
      // Two slots cut through to the fire, scowling, and a grate full of it underneath.
      const fire = b.k > 0.55 ? 0xffd27a : 0xff9a2e;
      b.both((s) => {
        b.dot(0xff5a36, 7 * s, -4.4, 7.6 + b.k * 3, 0.26 + b.k * 0.2);
        b.poly(0x050506, [1.4, -2.6, 2, -6, 14.4, -10.6, 13.6, -2.6, 8, 0.2], s).poly(0xff5a36, [2.8, -3.2, 3.2, -5.4, 13, -9, 12.4, -3.2, 8, -1], s).poly(fire, [4.4, -3.4, 5, -5.2, 11.6, -7.2, 11, -3.8, 8, -2], s);
        b.dot(0xfffbe8, 7.8 * s + b.fx * 0.7, -4.4 + Math.sin(b.look) * 0.9, 1.9 + b.k * 0.6);
        b.poly(0x08090b, [0.6, -5.4, 15.6, -11, 16.4, -14, 0.8, -8.6], s).line(0x8b94a0, 1.1, [2, -8, 15, -12.6], s);
      });
      b.poly(0x050506, [-10.6, 3.4, 10.6, 3.4, 8, 11.4, -8, 11.4]).poly(0xc3291d, [-9, 4.6, 9, 4.6, 6.8, 10.2, -6.8, 10.2]);
      for (let i = 0; i < 5; i++) { const h = 2.6 + b.k * 2.2 + b.wave(13, i * 1.9) * 1.1, x = -6 + i * 3; b.poly(fire, [x - 1.7, 10.2, x, 10.2 - h, x + 1.7, 10.2]); }
      for (let i = -3; i <= 3; i++) b.poly(0x08090b, [i * 2.9 - 0.7, 3.8, i * 2.9 + 0.7, 3.8, i * 2.2 + 0.7, 11, i * 2.2 - 0.7, 11]);
    });
    // The headlamp on its bracket, its beam thrown along the aim.
    const lx = Math.cos(b.look), ly = Math.sin(b.look);
    b.poly(0xfff1b8, [lx * 5 - ly * 4, -24 + ly * 5 + lx * 4, lx * 46 - ly * 17, -24 + ly * 46 + lx * 17, lx * 46 + ly * 17, -24 + ly * 46 - lx * 17, lx * 5 + ly * 4, -24 + ly * 5 - lx * 4], 1, 0.1 + b.k * 0.07);
    b.poly(0x08090b, [-5, -18, 5, -18, 4, -25, -4, -25]).dot(0x08090b, 0, -25, 9).dot(0xe8b84a, 0, -25, 7.6).dot(0x08090b, 0, -25, 6);
    b.dot(0xffdf7e, lx, -25 + ly, 5.2).dot(0xffffff, lx * 1.8, -25 + ly * 1.8, 2.9).dot(0xfff1b8, 0, -25, 13, 0.16 + b.k * 0.12);
  },
};

/** Lead's mastered gunman in one of two metals: `m` is dark, mid, light, glint; `hot` is what burns in the chambers. */
function sixShooter(m: readonly [number, number, number, number], cloth: readonly [number, number, number], band: number, hot: number, plague: boolean): Omit<MasterLook, 'hands'> {
  return {
    ownEyes: true,
    under(b) {
      b.ground(62);
      // A duster torn into strips, blowing away from where he looks.
      const sway = b.wave(1.7) * 3 - Math.cos(b.look) * 7;
      for (let i = -3; i <= 3; i++) {
        const x = i * 8, drop = 33 - Math.abs(i) * 2.4 + b.wave(2.6, i * 1.4) * 2.4, tip = x * 1.32 + sway;
        b.poly(cloth[0], [x - 7, 2, x + 7, 2, tip + 6, drop - 4, tip + 1, drop + 3, tip - 6, drop - 2]).poly(i % 2 ? cloth[1] : cloth[2], [x - 5, 3, x + 5, 3, tip + 4, drop - 6, tip + 0.6, drop, tip - 4, drop - 4]);
      }
      // Two long barrels crossed on his back, smoking.
      b.both((s) => {
        b.push(17 * s, -14, 0.62 * s);
        b.poly(0x08080c, [-4.4, -30, 4.4, -30, 4.4, 14, -4.4, 14]).poly(m[1], [-3, -28.6, 3, -28.6, 3, 13, -3, 13]).poly(m[2], [-3, -28.6, -1, -28.6, -1, 13, -3, 13]).poly(0x08080c, [-5.4, -32, 5.4, -32, 5.4, -28, -5.4, -28]).ell(hot, 0, -31, 6, 2, 0.5 + b.k * 0.5);
        for (let i = 0; i < 3; i++) { const u = (b.t * 0.5 + i / 3) % 1; b.dot(plague ? 0xb48aff : 0x9aa0aa, b.wave(2, i) * 2.4 * u, -32 - u * 18, 1.6 + u * 4, (1 - u) * 0.36); }
        b.pop();
      });
    },
    body(b) {
      b.orb([0x0a0a0e, m[0], m[1], m[2]], 23);
      // Crossed bandoliers, every loop full.
      b.both((s) => {
        b.poly(0x0a0a0e, [-20, 2, -15, -3, 15, 15, 11, 20], s).poly(0x3a2618, [-18.6, 2, -15, -1.4, 13.4, 15.2, 11, 18.4], s);
        for (let i = 0; i < 6; i++) { const x = (-14 + i * 4.8) * s, y = 1.4 + i * 2.9; b.push(x, y, 0.55 * s).poly(0x5a3c10, [-1.9, -3.4, 1.9, -3.4, 1.9, 3.4, -1.9, 3.4]).poly(plague ? hot : 0xe0b24a, [-1.3, -1, 1.3, -1, 1.3, 2.8, -1.3, 2.8]).poly(m[3], [-1.3, -1, 0, -4.4, 1.3, -1]).pop(); }
      });
      if (plague) for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + 0.3, r = 22; b.line(hot, 1.5, [Math.cos(a) * 7, Math.sin(a) * 7 + 2, Math.cos(a + 0.22) * 14, Math.sin(a + 0.22) * 14, Math.cos(a) * r, Math.sin(a) * r], 1, 0.55 + 0.35 * b.wave(3, i)); }
    },
    over(b) {
      b.face(() => {
        // His face is the front of a revolver's cylinder. It turns one chamber for every shot, so two are always up where eyes go.
        const turn = b.wave(1.3) * 0.05 + (1 - b.k) * (P / 3), cy = 3.4;
        const rim: number[] = [];
        for (let i = 0; i < 36; i++) { const a = i * TAU / 36, r = 16.4 - Math.max(0, Math.cos((a - turn - P / 6) * 6)) ** 4 * 2.6; rim.push(Math.cos(a) * r, cy + Math.sin(a) * r); }
        b.push(0, -cy * 0.08, 0, 1.08).poly(0x07070a, rim).pop().poly(m[1], rim).push(-0.6, cy * 0.1 - 0.7, 0, 0.9).poly(m[2], rim).pop().push(0, cy * 0.2, 0, 0.8).poly(m[1], rim).pop();
        for (let i = 0; i < 6; i++) {
          const a = turn + i * TAU / 6, x = Math.cos(a) * 9.6, y = cy + Math.sin(a) * 9.6;
          // The two highest chambers are his eyes: whichever they are, they look where he aims.
          const eye = y < cy - 4.6;
          b.dot(0x07070a, x, y, 4.7).dot(m[0], x, y, 4);
          if (eye) b.dot(hot, x, y, 6.6 + b.k * 2, 0.28).dot(hot, x, y, 3.6).dot(0xffffff, x + b.fx * 0.5, y + Math.sin(b.look) * 0.9, 1.7);
          else b.dot(0xb98a34, x, y, 3.1).dot(plague ? hot : m[3], x - 0.4, y - 0.5, 1.7);
        }
        b.dot(0x07070a, 0, cy, 3.6).dot(m[3], 0, cy, 2.3).dot(0x07070a, 0, cy, 1);
        // A wide hat of beaten plate, one side shot through.
        const q = b.side;
        b.push(0, -3.6);
        b.ell(0x07070a, 0, -13, 66, 15).ell(m[0], 0, -13.8, 62, 11.6).ell(m[1], -3 * q, -14.8, 50, 6.4);
        b.poly(0x07070a, [-17, -13, -14, -33, -6, -37, 0, -33.4, 6, -37, 14, -33, 17, -13]).poly(m[0], [-15, -14, -12.4, -31.6, -6, -35, 0, -31.4, 6, -35, 12.4, -31.6, 15, -14]).poly(m[1], [-15, -14, -12.4, -31.6, -6, -35, -3, -33, -6, -14]);
        b.poly(band, [-15.6, -19.6, 15.6, -19.6, 16.2, -14.4, -16.2, -14.4]);
        for (let i = -2; i <= 2; i++) b.poly(0xe0b24a, [i * 5.6 - 1.5, -19, i * 5.6 + 1.5, -19, i * 5.6 + 1.5, -15, i * 5.6 - 1.5, -15]).poly(m[3], [i * 5.6 - 1.5, -19, i * 5.6, -22.4, i * 5.6 + 1.5, -19]);
        b.dot(0x07070a, 23 * q, -14, 3).dot(hot, 23 * q, -14, 1.6, 0.8).line(0x07070a, 1, [20 * q, -15, 17 * q, -16.4]).line(0x07070a, 1, [25.6 * q, -13, 29 * q, -12]);
        b.line(m[3], 1.2, [-24, -17.4, -10, -19, 4, -19.2], 1, 0.7).pop();
      });
    },
  };
}

/** The Six-Shooter: a gunslinger whose face is the cylinder of his own revolver, two chambers lit for eyes, under a hat of beaten plate. */
export const leadMaster: MasterLook = {
  hands: [0x9a5cff, 0x17181d, 0xb9c0cc],
  ...sixShooter([0x23262d, 0x4c535f, 0x858e9c, 0xe2e7ee], [0x0b0b10, 0x2a2024, 0x3d2c2e], 0x8a1f2a, 0x9a5cff, false),
};

/** Lead plagued: the same man gone through with it, all purple metal and bright veins. */
export const leadMasterPlagued: MasterLook = {
  hands: [0xd9a8ff, 0x2a1048, 0xb07aff],
  ...sixShooter([0x2c1450, 0x5e2f9c, 0x9a62e0, 0xf0dcff], [0x12061f, 0x331458, 0x4a2180], 0x1a0a2c, 0xe08aff, true),
};

/** The Impossible Room: a cube sliced into three slabs that will not sit still on each other, one square eye looking out of it, frames of itself trailing behind. */
export const spaceMaster: MasterLook = {
  hands: [0xff3b48, 0x24060a, 0xfdf7f7], ownEyes: true,
  under(b) {
    b.ground(74);
    const ax = Math.cos(b.look), ay = Math.sin(b.look);
    // Itself, a moment ago, and a moment before that.
    for (let i = 5; i >= 1; i--) {
      const s = 23 + i * 5.4, d = i * 6.5;
      b.push(-ax * d, -ay * d * 0.7, b.t * 0.25 * (i % 2 ? 1 : -1) + i * 0.42);
      if (i === 5) b.poly(0x24060a, [-s, -s, s, -s, s, s, -s, s], 1, 0.34);
      b.line(i % 2 ? 0xe3202f : 0xfdf7f7, 3.2 - i * 0.3, [-s, -s, s, -s, s, s, -s, s], 1, 0.9 - i * 0.12, true).pop();
    }
    // Blades of cut space standing off its shoulders like the ribs of a wing.
    b.both((s) => { for (let i = 0; i < 4; i++) { const a = -1.15 + i * 0.5 + b.wave(1.6, i) * 0.06, r = 30 + b.k * 7 + b.wave(2.1, i * 1.3) * 2; b.shard(i % 2 ? [0x6e0a13, 0xe3202f, 0xffc4c8] : [0xcbb4b7, 0xfdf7f7, 0xffffff], Math.cos(a) * r, Math.sin(a) * r, a, 33 - Math.abs(i - 1) * 5, 5.4, s); } });
  },
  body(b) {
    b.dot(0x24060a, 0, 0, 24);
    // Light where the cuts are, then the slabs: a white top, a red side, a dark side.
    b.poly(0xffffff, [0, -24, 22, -12, 22, 14, 0, 26, -22, 14, -22, -12]).poly(0xff6b75, [0, -24, 22, -12, 22, 14, 0, 26, -22, 14, -22, -12], 1, 0.45 + 0.3 * b.wave(4));
    const slab = (y: number, h: number, dx: number, top: number): void => {
      const e = 25, m = 14;
      b.push(dx, y);
      b.poly(0x24060a, [0, -m - 1.6, e + 1.8, -1, e + 1.8, h + 1, 0, h + m + 1.8, -e - 1.8, h + 1, -e - 1.8, -1]);
      b.poly(top, [0, -m, e, 0, 0, m, -e, 0]).poly(0xe3202f, [-e, 0, 0, m, 0, h + m, -e, h]).poly(0x8a0f1b, [e, 0, 0, m, 0, h + m, e, h]);
      b.line(0xffc4c8, 1.3, [-e, 0, 0, m, e, 0]).line(0xff6b75, 1, [0, m, 0, h + m]).pop();
    };
    const slide = 2.6 + b.k * 3.4;
    slab(8, 6.4, b.wave(1.4, 2) * slide, 0xffc4c8);
    slab(-2.4, 6.4, b.wave(1.4, 4.1) * slide, 0xffc4c8);
    slab(-13, 6.4, b.wave(1.4) * slide, 0xfdf7f7);
    b.line(0xe3202f, 1.4, [0, -22, 12.6, -15, 0, -8, -12.6, -15], 1, 0.8, true);
  },
  over(b) {
    b.face(() => {
      // The one eye: a square hole clean through it, with a smaller square looking back.
      const r = 15.4 + b.k * 1.6, lid = b.wave(0.9) > 0.985 ? 0.15 : 1, ex = Math.cos(b.look) * 4.4, ey = Math.sin(b.look) * 3.6;
      b.push(0, -0.5, Math.PI / 4);
      b.poly(0x24060a, [-r, -r, r, -r, r, r, -r, r]).line(0xfdf7f7, 2.6, [-r, -r, r, -r, r, r, -r, r], 1, 1, true).line(0xe3202f, 1.6, [-r + 3.4, -r + 3.4, r - 3.4, -r + 3.4, r - 3.4, r - 3.4, -r + 3.4, r - 3.4], 1, 1, true);
      b.pop();
      // How far down it goes.
      for (let i = 1; i < 4; i++) { const s = 9.4 - i * 1.9; b.push(ex * i * 0.26, ey * i * 0.26 - 0.5, Math.PI / 4 + b.t * 0.5 * i).line(i % 2 ? 0xb3121f : 0xff6b75, 1.2, [-s, -s, s, -s, s, s, -s, s], 1, 0.9, true).pop(); }
      b.dot(0xff3b48, ex, ey - 0.5, 8.6, 0.35 + b.k * 0.25).push(ex, ey - 0.5, Math.PI / 4, 1);
      const p = 4.4 + b.k * 1.2;
      b.poly(0xffffff, [-p, -p * lid, p, -p * lid, p, p * lid, -p, p * lid]).poly(0xe3202f, [-p * 0.42, -p * 0.42 * lid, p * 0.42, -p * 0.42 * lid, p * 0.42, p * 0.42 * lid, -p * 0.42, p * 0.42 * lid]).pop();
    });
    // Corners that have come off and never quite left, going round like a crown.
    for (let i = 0; i < 3; i++) {
      const a = b.t * 1.1 + (i * TAU) / 3, x = Math.cos(a) * 21, y = -35 + Math.sin(a) * 5.4, s = 4.6 + Math.sin(a) * 1;
      b.push(x, y + b.wave(2.4, i) * 1.4);
      b.poly(0x24060a, [0, -s * 1.3, s * 1.3, -s * 0.6, s * 1.3, s * 0.8, 0, s * 1.5, -s * 1.3, s * 0.8, -s * 1.3, -s * 0.6]);
      b.poly(0xfdf7f7, [0, -s, s, -s * 0.5, 0, 0, -s, -s * 0.5]).poly(0xe3202f, [-s, -s * 0.5, 0, 0, 0, s * 1.15, -s, s * 0.6]).poly(0x8a0f1b, [s, -s * 0.5, 0, 0, 0, s * 1.15, s, s * 0.6]).pop();
    }
  },
};

/** Krampus: a black goat on two feet. Horns swept back past his shoulders, a long jaw full of teeth with the tongue out of it, a birch basket of switches and chains on his back. */
export const festivityMaster: MasterLook = {
  hands: [0xff7a1e, 0x17100f, 0xcbb488], ownEyes: true,
  under(b) {
    b.ground(66);
    // A tail with a barb.
    const [tx, ty, ta] = b.tip(-14 * b.side, 14, b.side < 0 ? 0.2 + b.wave(2) * 0.2 : P - 0.2 - b.wave(2) * 0.2, 34, b.side < 0 ? -1 : 1);
    b.horn(0x0c0706, -14 * b.side, 14, b.side < 0 ? 0.2 + b.wave(2) * 0.2 : P - 0.2 - b.wave(2) * 0.2, 36, 6, b.side < 0 ? -1 : 1).shard([0x5a060c, 0xb3121c, 0xff7a1e], tx, ty, ta, 11, 5);
    // The basket, and what sticks out of it: birch switches, and a small striped sock that has not been filled.
    b.push(-9 * b.side, -12, -0.22 * b.side);
    for (let i = -3; i <= 3; i++) { const a = -P / 2 + i * 0.17 + b.wave(2.2, i) * 0.03; b.horn(0x0c0706, i * 4, -12, a, 33 - Math.abs(i) * 3, 3, i * 0.08).horn(0x8a5a34, i * 4, -12, a, 31 - Math.abs(i) * 3, 1.7, i * 0.08); for (const u of [0.5, 0.75]) { const [x, y] = b.tip(i * 4, -12, a, 30 * u, i * 0.08 * u); b.line(0x8a5a34, 1.2, [x, y, x + (i < 0 ? -5 : 5), y - 6]); } }
    b.poly(0x0c0706, [-21, -14, 21, -14, 15, 20, -15, 20]).poly(0x6b4326, [-19, -12, 19, -12, 13.4, 18, -13.4, 18]);
    for (let r = 0; r < 4; r++) b.line(r % 2 ? 0xa87440 : 0x3c2312, 3, [-18 + r * 1.3, -8 + r * 7, 18 - r * 1.3, -8 + r * 7]);
    b.pop();
    // Shaggy flanks: tufts hanging off him all round, longer the more he has to carry.
    for (let i = 0; i < 17; i++) { const a = 0.15 + (i / 16) * (P - 0.3), l = 11 + grain(3, i) * 8 + b.k * 4; b.horn(0x0c0706, Math.cos(a) * 19, Math.sin(a) * 17 + 2, a + b.wave(2.4, i) * 0.1, l + 2, 6).horn(i % 2 ? 0x3a221c : 0x55342a, Math.cos(a) * 18, Math.sin(a) * 16 + 2, a + b.wave(2.4, i) * 0.1, l - 1, 4.2); }
    // Split hooves.
    b.both((s) => b.poly(0x0c0706, [3, 24, 15, 24, 18, 34, 1, 34], s).poly(0xcbb488, [5, 26, 8.6, 26, 8.4, 32.4, 3.4, 32.4], s).poly(0x6e5836, [10, 26, 13.6, 26, 15.8, 32.4, 10.2, 32.4], s));
  },
  body(b) {
    b.orb([0x0c0706, 0x24150f, 0x3a221c, 0x55342a], 23.4);
    // A chain across him, with the next ornament burning in the middle of it.
    for (let i = -5; i <= 5; i++) { const x = i * 4.2, y = 15 - (i * i) * 0.34; b.push(x, y, i % 2 ? 0.5 : -0.5).ell(0x0c0706, 0, 0, 7.4, 5).ell(0x9a8f86, 0, 0, 5.6, 3.4).ell(0x24150f, 0, 0, 2.8, 1.4).pop(); }
    b.dot(b.accent, 0, 18, 11 + b.k * 4, 0.28);
  },
  over(b) {
    b.face(() => {
      // Horns: out, back and up, ribbed all the way, glowing at the root when he is loaded.
      b.both((s) => {
        b.horn(0x0c0706, 10, -13, -0.5, 47, 9.4, -1.75, s).horn(0x6e5836, 10, -13, -0.5, 44, 7.6, -1.75, s).horn(0xcbb488, 9, -15, -0.52, 41, 4.4, -1.75, s);
        for (let i = 1; i < 7; i++) { const [x, y, a] = b.tip(10, -13, -0.5, i * 5.4, -1.75 * i * 5.4 / 44), w = 7 * (1 - i / 9); b.line(0x3b2c18, 1.5, [x - Math.sin(a) * w, y + Math.cos(a) * w, x + Math.sin(a) * w, y - Math.cos(a) * w], s); }
        b.dot(0xff7a1e, 10 * s, -13, 6, 0.1 + b.k * 0.4);
        // Ears, torn.
        b.leaf(0x0c0706, 14, -6, 0.32 + b.wave(3, s) * 0.08, 19, 6.4, 0.3, s).leaf(0x7a3a34, 15, -6, 0.34 + b.wave(3, s) * 0.08, 14, 3.4, 0.3, s).poly(0x24150f, [26, -2, 30, 3, 24, 2], s);
      });
      // The long skull, brow to jaw.
      b.poly(0x0c0706, [-15, -15, 15, -15, 15, -1, 9.6, 8, 8.6, 18, 0, 22, -8.6, 18, -9.6, 8, -15, -1]).poly(0x3a221c, [-13, -13, 13, -13, 13, -1.6, 8, 7, 7, 13, -7, 13, -8, 7, -13, -1.6]).poly(0x6b4030, [-5, -13, 5, -13, 4, 8, -4, 8]).poly(0x8a5a44, [-2, -12, 2, -12, 1.6, 4, -1.6, 4]);
      b.both((s) => b.ember(0xff7a1e, 0xffffff, s, 7.6, -4.6, 10.4 + b.k * 2, 5.8 + b.k * 1.4, -0.38).poly(0x0c0706, [1, -5.6, 14.6, -12.6, 15.6, -16, 1, -9.4], s).ell(0x0c0706, 3 * s, 8.4, 2.8, 3.8));
      // A grin all the way round the muzzle, and the tongue.
      b.poly(0x4a060a, [-8, 11.6, 8, 11.6, 6.4, 18, 0, 20.6, -6.4, 18]);
      const lick = b.wave(2.6) * 3;
      b.poly(0x0c0706, [-3.8, 14, 3.8, 14, 5.4 + lick * 0.6, 27, 1 + lick, 35, -3.4 + lick * 0.6, 27]).poly(0xc8202c, [-2.6, 14, 2.6, 14, 4 + lick * 0.6, 27, 1 + lick, 33, -2 + lick * 0.6, 27]).line(0x7c0c14, 1, [0, 16, 1 + lick * 0.6, 29]);
      b.teeth(0xf1e6cc, -7.8, 7.8, 11.2, 4.6, 6, 1).teeth(0xf1e6cc, -6, -2.8, 19, -3.6, 1).teeth(0xf1e6cc, 2.8, 6, 19, -3.6, 1);
      // A goatee, and a forelock between the horns.
      for (let i = -2; i <= 2; i++) if (i) b.horn(0x0c0706, i * 3, 19, P / 2 - i * 0.1, 12 - Math.abs(i) * 1.5, 2.8);
      for (let i = -2; i <= 2; i++) b.horn(i % 2 ? 0x24150f : 0x0c0706, i * 3.4, -12, -P / 2 + i * 0.28 + b.wave(3, i) * 0.05, 13 - Math.abs(i) * 2, 4);
    });
    // The ornament on his chain: the next one he throws.
    b.dot(0x0c0706, 0, 21, 6.6).dot(b.accent, 0, 21, 5.3).ell(0xffffff, -1.8, 19, 3, 1.8, 0.75).poly(0x0c0706, [-3.4, 20.6, -0.6, 21.6, -3, 22.6]).poly(0x0c0706, [3.4, 20.6, 0.6, 21.6, 3, 22.6]);
  },
};
