import { grain, type Brush, type MasterLook } from './Brush';

/** The mastered characters, part two. Each is somebody new, not the old one with more on. Brush: y down, body radius 22. */

const P = Math.PI, TAU = P * 2;

/** A junkyard titan: everything the magnet ever pulled in, bolted round one glass eye under a great crackling horseshoe. */
export const magnetMaster: MasterLook = {
  hands: [0xff4a4a, 0x59636c, 0x4aa0ff], ownEyes: true,
  under(b) {
    b.ground(50);
    for (let i = 0; i < 9; i++) { const a = b.t * 0.45 + i * 0.7, r = 33 + (i % 3) * 4, x = Math.cos(a) * r, y = Math.sin(a) * r * 0.8; b.push(x, y, b.t * 1.2 + i * 2); if (i % 3 === 0) b.poly(0x8b959e, [-4, -2, 4, -2, 4, 2, -4, 2]).dot(0x3d454c, 2, 0, 1); else if (i % 3 === 1) b.dot(0x9a6a3a, 0, 0, 3.2).dot(0x3d2a18, 0, 0, 1.4); else b.horn(0xaab4bc, -5, 0, 0, 11, 1.8); b.pop(); }
    b.both((s) => b.poly(0x23282d, [14, -8, 32, -10, 35, 0, 29, 11, 15, 10], s).poly(s < 0 ? 0xa82230 : 0x2456b0, [16, -6, 30, -8, 32, -1, 16, 1], s).line(0xc9d2d9, 1.3, [18, -4, 28, -5.4], s, 0.7).dot(0xc9d2d9, 30 * s, 4, 1.7));
  },
  body(b) {
    b.blob(0x1b2024, 0, 1, 24.5, 24, 13, 0.05, 3);
    b.poly(0x59636c, [-20, -8, -8, -18, 2, -10, -4, 4, -19, 6]).poly(0x7d8993, [2, -18, 16, -14, 21, 0, 8, 2, 3, -8]).poly(0x8a5a34, [-19, 8, -5, 6, -1, 20, -12, 19]).poly(0x454e56, [1, 6, 20, 4, 16, 16, 2, 21]).poly(0xa87a48, [-17, 9, -6, 8, -5, 11, -16, 12]);
    for (const [x, y] of [[-16, -6], [-9, -14], [6, -14], [17, -2], [-14, 15], [5, 17], [14, 12], [17, 6]]) b.dot(0x15191c, x, y, 1.5).dot(0xc9d2d9, x - 0.3, y - 0.4, 0.8);
    b.line(0x2f353a, 2, [6, 7, 9, 10, 7, 13, 10, 16]);
  },
  over(b) {
    // The horseshoe, poles up.
    b.arc(0x15191c, 13, 0, -17, 15, 13, 0, P).arc(0xd9283a, 9.4, 0, -17, 15, 13, P * 0.5, P).arc(0x2f6fe0, 9.4, 0, -17, 15, 13, 0, P * 0.5).arc(0xffffff, 1.5, 0, -17, 17.6, 15, P * 0.15, P * 0.85, 0.45);
    b.both((s) => b.poly(0x15191c, [8.6, -19, 21.4, -19, 21.4, -36, 8.6, -36], s).poly(s < 0 ? 0xd9283a : 0x2f6fe0, [10.4, -17, 19.6, -17, 19.6, -28, 10.4, -28], s).poly(0xe3e9ee, [10.4, -28, 19.6, -28, 19.6, -34.4, 10.4, -34.4], s));
    b.bolt(0x9fd0ff, 1.3, -10, -32, 10, -32, 1, 5); if (Math.floor(b.t * 7) % 3) b.bolt(0xff8a9a, 1, -10, -29, 10, -34, 4, 6);
    b.face(() => {
      b.dot(0x15191c, 0, -1, 10.6).dot(0x9aa5ae, 0, -1, 9.2).dot(0x15191c, 0, -1, 7.2).dot(0xffb020, 0, -1, 5.8).dot(0xfff0b0, b.fx * 0.9, -1 + Math.sin(b.look) * 2, 3).dot(0x3a1400, b.fx * 0.9, -1 + Math.sin(b.look) * 2, 1.5);
      for (let i = 0; i < 6; i++) b.dot(0x3d454c, Math.cos(i * TAU / 6) * 8.2, -1 + Math.sin(i * TAU / 6) * 8.2, 0.9);
      b.poly(0x15191c, [-10, 11, 10, 11, 8, 18, -8, 18]); for (let i = -2; i <= 2; i++) b.poly(0xc9d2d9, [i * 3.7 - 1.3, 12, i * 3.7 + 1.3, 12, i * 3.7 + 1.3, 16.6, i * 3.7 - 1.3, 16.6]);
    });
  },
};

/** The Blood Count: a black demon suit, bat wings for a cape, and a fanged visor with the lights on inside. */
export const metalMaster: MasterLook = {
  ownEyes: true,
  under(b) {
    b.ground(50);
    if (b.k > 0) b.dot(0xff2a44, 0, 0, 38 + b.wave(6) * 2, 0.2 + b.k * 0.15);
    const f = b.wave(2.2) * 0.1;
    b.both((s) => {
      b.push(10 * s, -6, f * s);
      b.poly(0x07060a, [0, 0, 12, -17, 30, -25, 42, -14, 37, -6, 40, 5, 31, 6, 31, 19, 21, 14, 15, 26, 8, 15, 0, 20], s).poly(0x7a0f1e, [2, 2, 13, -12, 28, -20, 37, -12, 32, -6, 34, 3, 27, 3, 26, 14, 19, 10, 13, 20, 8, 11, 2, 15], s);
      for (const [x, y] of [[42, -14], [39, 5], [30, 18], [15, 25]]) b.line(0x07060a, 1.8, [0, 2, 12, -14, x, y], s);
      b.horn(0xe8dcc8, 29, -23, -1.2, 8, 1.8, 0.3, s); b.pop();
    });
  },
  body(b) {
    b.orb([0x050507, 0x1a1a22, 0x2c2d39, 0x50525f], 23);
    b.poly(0x0a0a0e, [0, 4, 11, 7, 9, 18, 0, 23, -9, 18, -11, 7]).poly(0xa8142a, [0, 7, 4.5, 13, 0, 20, -4.5, 13]).poly(0xff6a7a, [0, 9, 1.8, 13, 0, 15, -1.8, 13]);
    b.both((s) => { for (let i = 0; i < 3; i++) b.poly(0x08080b, [12 + i, 4 + i * 5, 28 - i * 3, -1 + i * 6, 22 - i * 2, 9 + i * 5, 13, 9 + i * 5], s).poly(i % 2 ? 0x3b3d4a : 0x62111e, [14 + i, 5 + i * 5, 25 - i * 3, 1 + i * 6, 20 - i * 2, 7.6 + i * 5, 14, 8 + i * 5], s); });
  },
  over(b) {
    // Bloodsteel turns the whole helm red for as long as it holds.
    const steel = b.k > 0 ? 0x8a1426 : 0x3b3d4a, lit = b.k > 0 ? 0xe0485c : 0x686b7c;
    b.face(() => {
      b.both((s) => b.horn(0x07060a, 9, -16, -0.85, 30, 6, -0.9, s).horn(0xb01c30, 10, -16.4, -0.85, 26, 3.4, -0.9, s).poly(0x07060a, [14, -10, 24, -16, 18, -2], s));
      b.poly(0x07060a, [-16, -12, -8, -21, 0, -25, 8, -21, 16, -12, 17, 2, 9, 12, 0, 17, -9, 12, -17, 2]).poly(steel, [-14, -11, -7, -19, 0, -22, 7, -19, 14, -11, 15, 1, 8, 10, 0, 14, -8, 10, -15, 1]).poly(lit, [-14, -11, -7, -19, 0, -22, 0, -9, -12, -7]).poly(0x1a1a22, [0, -22, 2.4, -9, 0, 4, -2.4, -9]);
      b.both((s) => b.poly(0x07060a, [2, -3, 13.4, -9.4, 13, -2, 7, 1.6], s).poly(0xff2438, [4, -3, 12.2, -7.4, 11.8, -3, 7, 0], s).dot(0xffffff, 8 * s + b.fx * 0.5, -3.6, 1.3));
      b.poly(0x120306, [-11, 3.4, -4, 5, 0, 7.4, 4, 5, 11, 3.4, 7, 10, 0, 13.4, -7, 10]).teeth(0xe8dcc8, -9, 9, 4.4, 5, 6, 1.8);
    });
  },
};

/** Containment failed: the black shell hangs in pieces round a bare star that is trying to get out. */
export const plasmaMaster: MasterLook = {
  hands: [0xff5ae8, 0x1a1026, 0xffffff], eye: 0xffffff, pupil: 0x6a00c8,
  under(b) {
    b.dot(0x8a1aff, 0, 0, 37 + b.wave(5) * 2, 0.22).dot(0xff3ad0, 0, 0, 30, 0.3);
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + Math.floor(b.t * 5 + i) * 1.3, r = 34 + grain(i, Math.floor(b.t * 5)) * 12; b.bolt(i % 2 ? 0xff5ae8 : 0x9a5aff, 1.5, Math.cos(a) * 17, Math.sin(a) * 17, Math.cos(a + 0.2) * r, Math.sin(a + 0.2) * r, i, 6); }
  },
  body(b) {
    b.dot(0xa012e0, 0, 0, 23).dot(0xff3ad0, 0, 0, 20.4).dot(0xff9af0, 0, 1, 16.6).dot(0xffe8ff, 0, 2, 12 + b.wave(9) * 0.9);
    for (let i = 0; i < 4; i++) { const a = b.t * 1.1 + i * P / 2; b.arc(0xffffff, 1.4, Math.cos(a) * 4, Math.sin(a) * 4, 14, 14, a, a + 1.5, 0.6); }
  },
  over(b) {
    const plates: [number, number, number][] = [[-2.6, 1, 0], [-1.57, 1.1, 1], [-0.5, 1, 2], [0.45, 0.9, 3], [1.57, 1.05, 4], [2.7, 0.9, 5]];
    for (const [a, w, i] of plates) {
      const d = 4.5 + b.wave(2.4, i * 1.7) * 2 + (b.wave(0.9, i) > 0.9 ? 3 : 0), turn = b.wave(1.3, i * 2) * 0.1, p: number[] = [], q: number[] = [], lit: number[] = [];
      for (let j = 0; j <= 5; j++) { const u = a + (j / 5 - 0.5) * w; p.push(Math.cos(u) * 23, Math.sin(u) * 23); const r = 14.5 + (j % 2) * 2.6; q.unshift(Math.cos(u) * r, Math.sin(u) * r); lit.push(Math.cos(u) * 21, Math.sin(u) * 21); }
      b.push(Math.cos(a) * d, Math.sin(a) * d, turn).poly(0x0c0714, [...p, ...q]).line(0xff5ae8, 1.5, q).line(0x6e5a94, 1.6, lit).line(0xffb020, 2.2, [Math.cos(a - 0.1) * 21, Math.sin(a - 0.1) * 21, Math.cos(a - 0.1) * 17.6, Math.sin(a - 0.1) * 17.6]).line(0xffb020, 2.2, [Math.cos(a + 0.1) * 21, Math.sin(a + 0.1) * 21, Math.cos(a + 0.1) * 17.6, Math.sin(a + 0.1) * 17.6]).pop();
    }
    b.face(() => b.glare(0x3a0060, 1, 3).poly(0x6a00c8, [-8, 6, -4, 4.6, 0, 6.4, 4, 4.6, 8, 6, 5, 11.5, 0, 9.4, -5, 11.5]));
  },
};

/** Old Saltpetre: a grenadier marshal with lit fuses plaited into his beard and a battery of rockets on his back. */
export const gunpowderMaster: MasterLook = {
  hands: [0xff8a2a, 0xe8e0cc, 0x8a1a22], eye: 0xffd070, pupil: 0x2a0a04,
  under(b) {
    b.ground(48);
    for (const [x, a, h, c, c2] of [[-17, -0.42, 41, 0xc22236, 0xff7a7a], [-9, -0.2, 47, 0x2a4fae, 0x8fb4ff], [9, 0.2, 47, 0xd99a1c, 0xffe28a], [17, 0.42, 41, 0x2a8a4a, 0x8ff0a8]]) {
      b.push(x, 4, a).line(0x6e4a26, 2, [0, 10, 0, -h + 8]).poly(0x120c10, [-5.4, -h + 20, 5.4, -h + 20, 5.4, -h, -5.4, -h]).poly(c, [-4.2, -h + 19, 4.2, -h + 19, 4.2, -h + 1, -4.2, -h + 1]).poly(c2, [-4.2, -h + 14, 4.2, -h + 10, 4.2, -h + 6, -4.2, -h + 10]).poly(0x120c10, [-7, -h + 1, 7, -h + 1, 0, -h - 9]).poly(c, [-4.4, -h, 4.4, -h, 0, -h - 6.4]).pop();
    }
  },
  body(b) {
    b.orb([0x150a14, 0x40161f, 0x7a1a26, 0xb03038], 22.8);
    b.both((s) => { b.line(0xf0e8d4, 4, [18, -4, 2, 19], s); b.poly(0xc9952a, [14, 2, 27, -1, 28, 5, 15, 9], s); for (let i = 0; i < 4; i++) b.line(0xf2cf6a, 1.7, [17 + i * 3, 6 - i * 0.4, 17.5 + i * 3 + b.wave(3, i) * 0.6, 13 - i * 0.5], s); });
    b.dot(0xc9952a, 0, 17, 4).dot(0xfff0b8, -0.8, 16, 1.4);
  },
  over(b) {
    b.face(() => {
      // Moustache and plaits, each with its fuse lit.
      b.glare(0x1c1418, 0.6, 3.6);
      for (let i = -2; i <= 2; i++) {
        const l = 21 - Math.abs(i) * 3.4, sw = b.wave(2, i) * 1.4, x = i * 5.2;
        b.line(0x0c080a, 6.4, [x * 0.8, 6, x, 6 + l * 0.5, x + sw, 6 + l]).line(0x3a2c30, 3.6, [x * 0.8, 6, x, 6 + l * 0.5, x + sw, 6 + l]); for (let j = 1; j < 4; j++) b.line(0x0c080a, 1.1, [x - 2.4, 5 + j * l * 0.25, x + 2.4, 7 + j * l * 0.25]);
        const y = 7 + l + b.wave(13, i) * 0.6; b.dot(0xff6a1a, x + sw, y, 4, 0.35).dot(0xffc040, x + sw, y, 2).dot(0xffffff, x + sw, y, 1); const u = (b.t * 0.9 + i * 0.3 + 2) % 1; b.dot(0x9a9098, x + sw + Math.sin(u * 5 + i) * 2, y - u * 14, 1.5 + u * 3, 0.35 * (1 - u));
      }
      b.both((s) => b.leaf(0x0c080a, 0, 3, 0.15, 18, 5, -0.9, s).leaf(0x56444a, 1, 2.6, 0.15, 15, 2.4, -0.9, s));
      // The bearskin.
      b.push(0, -11, b.side * 0.05);
      b.poly(0x09070a, [-16, 2, -18, -12, -12, -25, 0, -29, 12, -25, 18, -12, 16, 2]); for (let i = 0; i < 13; i++) b.leaf(i % 2 ? 0x09070a : 0x2c242c, -15 + i * 2.5, -4 - grain(3, i) * 16, -P / 2 + (i - 6) * 0.16, 12, 2.5, 0.2);
      b.poly(0x8a5f14, [-9, 1, -8, -13, 0, -19, 8, -13, 9, 1]).poly(0xe8b83e, [-7.4, 0, -6.6, -12, 0, -16.6, 6.6, -12, 7.4, 0]);
      b.dot(0x120c10, 0, -8.4, 4.4).poly(0x120c10, [-2.6, -6, 2.6, -6, 2.2, -1.6, -2.2, -1.6]); b.both((s) => b.dot(0xff8a2a, 1.7 * s, -8.4, 1.2)).poly(0xc22236, [13, -14, 20, -34, 23, -31, 18, -12], b.side).pop();
    });
  },
};

/** Vulcan: a fire-belching war tyre, studs and tread, with a grin moulded into the hub. */
export const rubberMaster: MasterLook = {
  hands: [0xff7a1a, 0x17171a, 0xff4a2a], eye: 0xffd23a, pupil: 0x1a0a00,
  under(b) {
    b.ground(50);
    b.both((s) => { // Exhausts.
      b.line(0x0c0c0e, 8, [13, 9, 26, 0, 27, -18], s).line(0x8d969e, 5, [13, 9, 26, 0, 27, -18], s).line(0xe6ecf0, 1.3, [25, 0, 26, -17], s).ell(0x0c0c0e, 27 * s, -19, 8, 3.6);
      for (const [c, l, w] of [[0xe8361a, 19, 5], [0xff9a1a, 14, 3.6], [0xfff0a0, 8, 2]]) b.leaf(c, 27, -19, -P / 2 + 0.12, l + b.wave(13, s) * 3, w, 0.3, s);
    });
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + b.t * 0.7, x = Math.cos(a), y = Math.sin(a); b.push(x * 23, y * 23, a).poly(0x0c0c0e, [-3, -4, 5.5, -3, 5.5, 2, -3, 4]).pop(); if (i % 2) b.horn(0xd6dde2, x * 26, y * 26, a, 8, 2.5); }
  },
  body(b) {
    b.dot(0x0c0c0e, 0, 0, 25).dot(0x26262b, 0, 0, 23.4).dot(0x17171a, 0, 0, 20.5);
    b.arc(0xff6a1a, 2, 0, 0, 20.4, 20.4, b.t * 0.7, b.t * 0.7 + 2.4).arc(0xff6a1a, 2, 0, 0, 20.4, 20.4, b.t * 0.7 + P, b.t * 0.7 + P + 2.4);
    b.dot(0x4a0f0a, 0, 0, 17.6).dot(0xc8281e, 0, 0, 16).dot(0xff5636, 0, 2, 12).ell(0xff9a72, -5, -9, 12, 5, 0.7);
  },
  over(b) {
    b.face(() => {
      b.glare(0x0c0c0e, 0.4, 5.4).poly(0x120404, [-11, 4, 11, 4, 9, 12, 4, 15, -4, 15, -9, 12]);
      for (let i = -3; i <= 3; i++) b.poly(0xe6ecf0, [i * 2.8 - 1.15, 5, i * 2.8 + 1.15, 5, i * 2.8 + 1, 9, i * 2.8 - 1, 9]); for (let i = -2; i <= 2; i++) b.poly(0xbcc6cd, [i * 3 - 1.2, 10, i * 3 + 1.2, 10, i * 3 + 1, 13.6, i * 3 - 1, 13.6]);
    });
    // A mohawk of springs, coiled and ready.
    for (const i of [-1, 0, 1]) { const p: number[] = [], h = 20 - Math.abs(i) * 5 + b.wave(6, i) * 1.5; for (let j = 0; j <= 16; j++) p.push(i * 9 + Math.sin(j * P / 2) * 3.6, -18 - j * h / 16 + Math.abs(i) * 2); b.line(0x0c0c0e, 4, p).line(0xff7a1a, 2, p).dot(0x0c0c0e, i * 9, -19 - h + Math.abs(i) * 2, 3.6).dot(0xffd23a, i * 9, -19 - h + Math.abs(i) * 2, 2.4); }
  },
};

/** The Theorem: not a professor any more but a solid, turning, drawn in light on nothing at all. */
export const mathMaster: MasterLook = {
  hands: [0x7affd0, 0x04211d, 0xf4fff8], ownEyes: true,
  under(b) {
    // A curve through everything, and its axes.
    b.line(0x2fae8c, 1, [-44, 0, 44, 0], 1, 0.5).line(0x2fae8c, 1, [0, -44, 0, 40], 1, 0.5);
    const p: number[] = []; for (let i = 0; i <= 40; i++) { const x = -44 + i * 2.2; p.push(x, Math.sin(x * 0.16 + b.t * 1.5) * (22 + b.k * 10) * Math.exp(-x * x / 1500)); } b.line(0xffe27a, 2, p);
    for (let i = 0; i < 4; i++) { const a = b.t * 0.3 + i * P / 2, r = 37; b.push(Math.cos(a) * r, Math.sin(a) * r, -b.t * (i % 2 ? 0.8 : -0.8)); const n = 3 + i, q: number[] = []; for (let j = 0; j < n; j++) q.push(Math.cos(j * TAU / n) * 5.5, Math.sin(j * TAU / n) * 5.5); b.poly(0x04211d, q).line([0xff7ab0, 0xffe27a, 0x7ad0ff, 0xb89aff][i], 1.6, q, 1, 1, true).pop(); }
  },
  body(b) {
    b.dot(0x020f0d, 0, 0, 22.4);
    const f = (1 + Math.sqrt(5)) / 2, V: number[][] = []; for (const s of [-1, 1]) for (const u of [-1, 1]) V.push([0, s, u * f], [s, u * f, 0], [u * f, 0, s]);
    const A = b.t * 0.5, B = 0.5 + b.t * 0.23, W = V.map(([x, y, z]) => { const X = x * Math.cos(A) + z * Math.sin(A), Z = -x * Math.sin(A) + z * Math.cos(A); return [X * 13.6, (y * Math.cos(B) - Z * Math.sin(B)) * 13.6, y * Math.sin(B) + Z * Math.cos(B)]; });
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let l = j + 1; l < 12; l++) {
      const near = (m: number, n: number): boolean => Math.hypot(V[m][0] - V[n][0], V[m][1] - V[n][1], V[m][2] - V[n][2]) < 2.1; if (!near(i, j) || !near(j, l) || !near(i, l)) continue;
      const z = (W[i][2] + W[j][2] + W[l][2]) / 3; if (z < 0) continue; const q = [W[i][0], W[i][1], W[j][0], W[j][1], W[l][0], W[l][1]];
      b.poly(z > 1.15 ? 0x1c7a64 : z > 0.75 ? 0x11574a : 0x0a3b33, q).line(0xbfffe6, 1.3, q, 1, 0.9, true);
    }
  },
  over(b) {
    b.face(() => {
      b.poly(0x020f0d, [-16, -10, 16, -10, 14, 2, 4, 1, 0, -2, -4, 1, -14, 2], 1, 0.9);
      b.both((s) => b.ell(0x7affd0, 7.4 * s, -4, 12, 8.6, 0.3).poly(0xf4fff8, [2.6, -4, 7.4, -8, 12.4, -4, 7.4, -0.4], s).dot(0x020f0d, 7.4 * s + b.fx * 0.7, -4 + Math.sin(b.look), 1.9));
    });
    // A shattered mortarboard, still hovering in formation.
    const h = -24 + b.wave(1.8) * 1.5; b.push(0, h, 0.04 * b.side);
    b.poly(0x020f0d, [-24, 0, -3, -8, -1, 0, -8, 4]).poly(0x0f4a3f, [-21, 0, -4, -6.4, -3, 0, -8, 2.6]).poly(0x020f0d, [1, -9, 23, -2, 9, 5, 2, 0]).poly(0x1c7a64, [2.4, -7, 20, -1.8, 9, 3.4, 3.4, 0]).poly(0x020f0d, [-6, 6, 0, 2, 7, 6, 1, 10]).poly(0x0f4a3f, [-4, 6, 0, 3.6, 5, 6, 1, 8.4]);
    b.line(0xffe27a, 1.5, [0, -2, 21 * b.side, 0, 23 * b.side + b.wave(2) * 2, 13]).leaf(0xffe27a, 23 * b.side + b.wave(2) * 2, 12, P / 2, 8, 2.4).pop();
  },
};

/** Fatal exception: the picture is coming apart, and the thing wearing it has stopped pretending to be a program. */
export const technologyMaster: MasterLook = {
  hands: [0xff2a6a, 0x0a0c14, 0x2affe0], ownEyes: true,
  under(b) {
    const f = Math.floor(b.t * 8);
    for (let i = 0; i < 12; i++) { const x = (grain(f >> 1, i) - 0.5) * 80, y = (grain(f >> 1, i + 20) - 0.5) * 74, w = 3 + grain(i, 3) * 13; b.poly([0xff2a6a, 0x2affe0, 0xf6ff3a, 0x10131f][i % 4], [x, y, x + w, y, x + w, y + 3, x, y + 3], 1, 0.85); }
    for (const [c, o] of [[0xff2a6a, -5], [0x2affe0, 5]]) b.poly(c, [-22 + o, -19, 22 + o, -19, 22 + o, 20, -22 + o, 20], 1, 0.75);
    b.both((s) => b.line(0x10131f, 4, [13, 17, 18, 27, 25, 29], s).line(0x59617a, 1.6, [13, 17, 18, 27, 25, 29], s));
  },
  body(b) {
    b.poly(0x080a12, [-24, -21, 24, -21, 24, 21, -24, 21]).poly(0x2a3045, [-22, -19, 22, -19, 22, 19, -22, 19]).poly(0x05060c, [-19, -16, 19, -16, 19, 13, -19, 13]).poly(0x0c2b3c, [-17.5, -14.5, 17.5, -14.5, 17.5, 11.5, -17.5, 11.5]);
    for (let y = -13; y < 11; y += 3) b.line(0x1f6a80, 0.9, [-17, y, 17, y], 1, 0.5);
    for (let i = 0; i < 3; i++) b.dot([0xff2a6a, 0xf6ff3a, 0x2affe0][i], 9 + i * 4.4, 16, 1.4); b.line(0x59617a, 1.6, [-18, 16, 0, 16]);
  },
  over(b) {
    const f = Math.floor(b.t * 9), tear = (i: number): number => (grain(f, i) > 0.72 ? (grain(f, i + 9) - 0.5) * 16 : 0);
    const ink = (c: number, o: number, al: number): void => { b.push(b.fx * 0.9 + o, b.fy * 0.7);
      b.both((s) => { const t = tear(s + 2); b.line(c, 3.2, [s * 7.6 - 4.4 + t, -9, s * 7.6 + 4.4 + t, -0.6], 1, al).line(c, 3.2, [s * 7.6 + 4.4 + t, -9, s * 7.6 - 4.4 + t, -0.6], 1, al); });
      const m: number[] = []; for (let i = 0; i <= 9; i++) m.push(-12 + i * 2.7 + tear(7) * 0.4, 6.4 + (i % 2 ? 3 : -1.4) + b.wave(9, i) * 0.7); b.line(c, 2.2, m, 1, al); b.pop(); };
    ink(0xff2a6a, -2, 0.9); ink(0x2affe0, 2, 0.9); ink(0xffffff, 0, 1);
    for (let i = 0; i < 3; i++) if (grain(f, i + 30) > 0.5) { const y = -14 + grain(f, i + 40) * 24, x = (grain(f, i + 50) - 0.5) * 16; b.poly([0x2affe0, 0xff2a6a, 0x0c2b3c][i], [-24 + x, y, 24 + x, y, 24 + x, y + 2.6, -24 + x, y + 2.6], 1, 0.8); }
    // The corner that has already gone, and the aerials.
    b.poly(0x05060c, [24, -21, 24, -8, 18, -8, 18, -14, 12, -14, 12, -21]); for (const [x, y] of [[25, -23], [20, -27], [28, -16], [31, -25]]) { const j = b.wave(3, x) * 1.5; b.poly(0x2affe0, [x + j, y, x + 4 + j, y, x + 4 + j, y + 4, x + j, y + 4]); }
    b.line(0x59617a, 1.8, [-8, -20, -14, -33, -9, -30, -19, -41]).line(0x59617a, 1.8, [-4, -20, 2, -35]).dot(0xff2a6a, 2, -35, 2.6).dot(0xf6ff3a, -19, -41, 2.2);
    if (b.k > 0.05) b.poly(0x2affe0, [-24, -21, 24, -21, 24, 21, -24, 21], 1, 0.12 * b.k);
  },
};

/** What the mask was for. It has split down the middle, and there are teeth all the way in. (The rig draws the limbs.) */
export const fearMaster: MasterLook = {
  ownEyes: true,
  body() { /* `FearAvatar.drawLive` paints this body: it is already made of something else. */ },
  over(b) {
    const p = 0.5 + 0.5 * b.wave(2.1);
    b.face(() => {
      // The split, wider the closer it is to screaming, and the mouth that was behind it.
      const w = 1 + b.k * 1.3, W = (q: number[]): number[] => q.map((v, n) => (n % 2 ? v : v * w));
      b.poly(0x08040e, W([1, -21, 5, -11, 2, -4, 7, 3, 4, 10, 5, 19, -1, 20, -4, 12, -2, 4, -6, -2, -1, -11])).poly(0x8a1aff, W([1, -16, 3, -9, 0.6, -3, 4.6, 3, 2, 10, 2.4, 16, -1, 16, -2, 10, 0, 4, -3.6, -2, 0.6, -9]), 1, 0.5 + 0.5 * p).poly(0x1c0030, W([1, -12, 1.6, -3, 2.6, 3, 0.6, 12, 0, 4, -1.6, -2]));
      for (let i = 0; i < 6; i++) { const y = -12 + i * 5; b.horn(0xf4ecff, (-3.8 + (i % 2)) * w, y, 0.15, 5.6, 1.3).horn(0xf4ecff, (5.4 - (i % 2)) * w, y + 2.4, P - 0.15, 5.6, 1.3); }
      b.both((s) => b.dot(0xc07aff, 9 * s, -4, 5, 0.3 + 0.3 * p).dot(0xffffff, 9 * s + b.fx * 0.4, -4, 1.5));
    });
    // Antlers of shadow, each tine ending in an open eye.
    b.both((s) => {
      b.horn(0x0a0610, 8, -17, -1.15, 33, 5, -0.6 + b.wave(1.4, s) * 0.12, s).horn(0x0a0610, 14, -25, -0.3, 17, 3, -0.7, s).horn(0x0a0610, 12, -31, -2.0, 11, 2.2, 0.5, s).line(0x6a35a8, 1, [9, -19, 14, -30, 16, -40], s, 0.7);
      for (const [x, y, r] of [[28, -33, 3.3], [17, -42, 2.5]]) { const o = b.wave(1.6, x + s) > -0.8 ? 1 : 0.15; b.dot(0x0a0610, x * s, y, r + 1.6).ell(0xe6d4ff, x * s, y, r * 2, r * 2 * o).dot(0x6a00c8, x * s + b.fx * 0.4, y, r * 0.5 * o); }
    });
  },
};

/** Nosferatu of the deep caves: blind, enormous in the ear, wrapped in his own wings. */
export const echoMaster: MasterLook = {
  hands: [0x6affd8, 0x1a1830, 0x9fb0e8], ownEyes: true,
  under(b) {
    b.ground(52);
    const f = b.wave(2.1) * 0.09;
    b.both((s) => {
      b.push(8 * s, 0, f * s);
      const tips = [[29, -34], [42, -14], [41, 9], [30, 26], [13, 33]], web = [0, -12]; tips.forEach(([x, y], i) => { web.push(x, y); const n = tips[i + 1]; if (n) web.push((x + n[0]) * 0.42, (y + n[1]) * 0.42); }); web.push(0, 20);
      b.poly(0x0d0c1c, web, s).push(3 * s, 1, 0, 0.84).poly(0x3b3670, web, s).pop(); for (const [x, y] of tips) b.line(0x0d0c1c, 2.6, [6, -12, 17, -20, x, y], s).line(0x7d78c8, 1, [6, -12, 17, -20, x, y], s);
      b.horn(0xe8e4ff, 28, -33, -1.1, 8, 1.9, 0.5, s).pop();
    });
  },
  body(b) {
    b.orb([0x0d0c1c, 0x2a2850, 0x443f7e, 0x6a66ae], 22.6);
    for (let i = 0; i < 7; i++) b.leaf(0xb9b6e6, -12 + i * 4, 10 + Math.abs(i - 3) * -1, P / 2 + (i - 3) * -0.1, 13 - Math.abs(i - 3), 3, 0, 1, 0.85);
  },
  over(b) {
    b.both((s) => {
      const tw = b.wave(1.9, s * 2) * 0.05; b.push(9 * s, -12, tw);
      b.poly(0x0d0c1c, [-5, 4, 0, -15, 11, -33, 19, -21, 18, -5, 9, 8], s).poly(0x443f7e, [-3, 3, 2, -13, 11, -28, 16.6, -19, 15.6, -5, 8, 5], s).poly(0x6affd8, [1, 0, 4.6, -11, 11, -23, 13.6, -16, 12, -5, 7, 2], s, 0.35 + 0.35 * Math.max(0, b.wave(4)));
      for (let i = 0; i < 3; i++) b.line(0x0d0c1c, 1.2, [4, -3 - i * 6, 13 - i * 0.4, -6 - i * 5.4], s, 0.8); b.pop();
    });
    b.face(() => {
      // Sealed eyes, each a scar with a gleam under it.
      b.both((s) => b.ell(0x1a1830, 7.6 * s, -4, 11, 7.6).arc(0x6affd8, 1.5, 7.6 * s, -6, 4.6, 3.6, P * 0.15, P * 0.85, 0.9).line(0x0d0c1c, 1.3, [5, -5, 5, -1], s).line(0x0d0c1c, 1.3, [7.6, -4, 7.6, 0], s).line(0x0d0c1c, 1.3, [10.2, -5, 10.2, -1], s));
      b.leaf(0x0d0c1c, 0, 4, -P / 2, 15, 4.4).leaf(0x8d88d8, 0, 3.4, -P / 2, 11, 2.4).both((s) => b.leaf(0x0d0c1c, 0, 3, -0.7, 8, 2.6, 0.4, s));
      b.poly(0x08060f, [-10, 6, 0, 8, 10, 6, 6, 14, 0, 16, -6, 14]); b.both((s) => b.horn(0xffffff, 5, 6.8, P / 2, 10, 2, -0.1, s).horn(0xffffff, 1.6, 7.6, P / 2, 4, 1.2, 0, s).horn(0xe8e4ff, 3.4, 15, -P / 2, 4.6, 1.3, 0, s));
    });
    for (let i = 0; i < 2; i++) { const u = (b.t * 0.8 + i / 2) % 1, r = 16 + u * 30; b.arc(0x6affd8, 2.4 * (1 - u), b.fx * 2, 4, r, r, b.look - 0.5, b.look + 0.5, 0.8 * (1 - u)); }
  },
};

/** El Don de los Muertos: a sugar skull in a bone-white suit, roses in his hat, and he is always smiling. */
export const subterfugeMaster: MasterLook = {
  hands: [0xffd24a, 0xf4f0e6, 0xd61f3c], ownEyes: true,
  under(b) {
    b.ground(50);
    const sw = b.wave(1.8) * 2; b.poly(0x14101a, [-18, -8, -34 + sw, 25, -24 + sw, 31, -8 + sw, 27, 8 + sw, 31, 24 + sw, 27, 34 + sw, 24, 18, -8]).poly(0xb3142e, [-14, 0, -26 + sw, 23, -20 + sw, 27, -8 + sw, 23, 8 + sw, 27, 20 + sw, 23, 27 + sw, 21, 14, 0]);
    for (let i = 0; i < 5; i++) { const u = (b.t * 0.35 + i / 5) % 1; b.push((grain(5, i) - 0.5) * 68 + Math.sin(u * 7 + i) * 5, -24 + u * 58, Math.sin(u * 9 + i)); b.poly(0x1d5c38, [-5, -2.8, 5, -2.8, 5, 2.8, -5, 2.8], 1, 1 - u).poly(0x7fd19a, [-4, -1.9, 4, -1.9, 4, 1.9, -4, 1.9], 1, 1 - u).pop(); }
  },
  body(b) {
    b.dot(0x8f897c, 0, 0, 23).dot(0xf4f0e6, 0, 0, 21.6); for (let i = -4; i <= 4; i++) b.line(0xc9c3b4, 1, [i * 4.6, 6, i * 4, 21]);
    b.poly(0x14101a, [-8, 7, 8, 7, 0, 23]).poly(0xffffff, [-5, 7, 5, 7, 0, 17]).poly(0xd61f3c, [-2, 9, 2, 9, 3, 17, 0, 21, -3, 17]).both((s) => b.poly(0xffffff, [6, 6, 17, 5, 9, 19, 2, 22], s).line(0xa9a294, 1, [17, 5, 9, 19, 2, 22], s));
  },
  over(b) {
    b.face(() => {
      b.poly(0x14101a, [-15, -14, 15, -14, 17, -2, 11, 5, 9, 13, -9, 13, -11, 5, -17, -2]).poly(0xfffaf0, [-13, -13, 13, -13, 15, -2, 9.4, 4, 7.6, 11.4, -7.6, 11.4, -9.4, 4, -15, -2]);
      b.both((s) => { const x = 7 * s; for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.2; b.dot(i % 2 ? 0xd61f3c : 0xffb020, x + Math.cos(a) * 5.2, -4 + Math.sin(a) * 5, 1.7); } b.dot(0x14101a, x, -4, 4.4).dot(0xffd24a, x + b.fx * 0.5, -4 + Math.sin(b.look), 1.7).dot(0xffffff, x + b.fx * 0.5 - 0.5, -4.6 + Math.sin(b.look), 0.6); b.arc(0x1e9aa0, 1.3, 11.6 * s, 3, 2.6, 2.6, s > 0 ? P * 0.6 : -P * 0.6, s > 0 ? P * 1.9 : P * 0.4); });
      b.poly(0x14101a, [0, -1, 2.2, 3.4, 0, 2.6, -2.2, 3.4]).arc(0x14101a, 1.5, 0, 3, 9, 5, P * 0.06, P * 0.94); for (let i = -3; i <= 3; i++) b.line(0x14101a, 1.1, [i * 2.2, 5.6, i * 2.2, 9.4 - Math.abs(i) * 0.6]); b.poly(0xffc42e, [2.5, 6, 4.5, 6, 4.5, 8.6, 2.5, 8.8]);
      b.push(0, -13, b.side * 0.1);
      b.ell(0x08060a, 0, 1, 47, 10).ell(0x2c2433, 0, 0, 44, 7.4).poly(0x08060a, [-14, 0, -13, -14, -6, -18, 0, -14, 6, -18, 13, -14, 14, 0]).poly(0x2c2433, [-11, -4, -10.6, -13, -6, -15.4, -5, -5]).poly(0xd61f3c, [-14, 0, -13.7, -4, 13.7, -4, 14, 0]);
      for (const [x, y, r, c, d] of [[10, -3, 5.4, 0xd61f3c, 0x7a0c1e], [17, 0, 4, 0xffb020, 0xa85a08], [3.6, 0, 3.6, 0xff6a9a, 0xa02050]]) { const q = x * b.side; b.leaf(0x1d5c38, q, y + 1, b.side > 0 ? 0.5 : P - 0.5, r * 2, 2); for (let i = 0; i < 6; i++) b.dot(d, q + Math.cos(i * TAU / 6) * r * 0.6, y + Math.sin(i * TAU / 6) * r * 0.6, r * 0.58); for (let i = 0; i < 5; i++) b.dot(c, q + Math.cos(i * TAU / 5 + 0.5) * r * 0.45, y + Math.sin(i * TAU / 5 + 0.5) * r * 0.45, r * 0.46); b.dot(d, q, y, r * 0.24); }
      b.pop();
    });
  },
};

/** Two halves of two different people, cut down the middle and not quite lined up, laced together by their own code. */
export const spliceMaster: MasterLook = {
  hands: [0xff4ad8, 0x0a1a2a, 0x4af0ff], ownEyes: true,
  under(b) {
    b.ground(44);
    const d = 5 + b.wave(1.6) * 1.5;
    for (let i = 0; i < 5; i++) b.horn(0x0f6a80, -12 - d, -8 + i * 5, P + (i - 2) * 0.28, 24 + b.wave(4, i) * 2, 4.4, (i - 2) * 0.25).horn(0x4af0ff, -12 - d, -8 + i * 5, P + (i - 2) * 0.28, 17, 2, (i - 2) * 0.25);
    for (let i = 0; i < 4; i++) { const a = -0.85 + i * 0.55; b.shard([0x7a1470, 0xff4ad8, 0xffd0f6], 12 + d, 0, a, 25 - Math.abs(i - 1.5) * 3, 5); }
  },
  body(b) {
    const d = 4.4 + b.wave(1.6) * 1.5, L: number[] = [], R: number[] = [], cut = [[0, 22], [3, 15], [-3, 8], [3, 1], [-3, -6], [3, -13], [0, -22]];
    for (let i = 0; i <= 12; i++) { const a = P / 2 + (i / 12) * P; L.push(Math.cos(a) * 23, Math.sin(a) * 23); R.push(-Math.cos(a) * 23, Math.sin(a) * 23); }
    const l = [...L, ...[...cut].reverse().flat()], r = [...R, ...[...cut].reverse().flat()];
    b.dot(0x05060f, 0, 0, 22.4);
    for (let i = 0; i < 7; i++) { const y = -18 + i * 6, o = Math.sin(b.t * 3 + i) * 2; b.line(i % 2 ? 0xffffff : 0xf6ff6a, 1.6, [-8, y + o, 8, y - o], 1, 0.95); }
    b.push(-d, 2.4).poly(0x062a36, l).push(-1.6, 0, 0, 0.88).poly(0x0f6a80, l).pop().push(-3, 2, 0, 0.64).poly(0x28b8d0, l).pop().line(0xbffaff, 1.5, cut.flat()).pop();
    b.push(d, -2.4).poly(0x32082e, r).push(1.6, 0, 0, 0.88).poly(0x8c1a80, r).pop().push(3, 2, 0, 0.64).poly(0xe03cc0, r).pop().line(0xffe0fa, 1.5, cut.flat()).pop();
  },
  over(b) {
    const d = 4.4 + b.wave(1.6) * 1.5;
    b.face(() => {
      // Left: round, wide and lidless. Right: a slit.
      b.push(-d, 2.4).dot(0x062a36, -7, -5, 7).dot(0xf2ffff, -7, -5, 5.6).dot(0x0f6a80, -7 + b.fx * 0.8, -5 + Math.sin(b.look) * 1.5, 3).dot(0x020a10, -7 + b.fx * 0.8, -5 + Math.sin(b.look) * 1.5, 1.5).arc(0x062a36, 2, -3, 4, 8, 5, P * 0.2, P * 0.95).pop();
      b.push(d, -2.4); b.ember(0xffe03a, 0x32082e, 1, 8, -3, 12, 6, -0.4); b.poly(0x32082e, [1, 7, 13, 2, 9, 11, 2, 12]).teeth(0xffffff, 3, 11.5, 6, 4, 4, 0).pop();
    });
    // The helix holding the two together.
    for (let i = 0; i < 9; i++) { const u = b.t * 2.2 + i * 0.75, y = -33 + i * 3; if (y > -17) break; const q = Math.sin(u) * 8; b.line(0xffffff, 1.2, [-q, y, q, y], 1, 0.7).dot(0x4af0ff, -q, y, 2.3).dot(0xff4ad8, q, y, 2.3); }
  },
};

/** The Archon: blind Justice in white and gold plate, a blue banner behind her, the scales hung off her shoulders. */
export const justiceMaster: MasterLook = {
  hands: [0x6ab0ff, 0xd8a838, 0xffffff], ownEyes: true,
  under(b) {
    b.ground(48);
    const sw = b.wave(1.9) * 2.4; b.poly(0x0e1f4a, [-16, -12, -31 + sw, 28, -18 + sw, 36, 0 + sw, 29, 18 + sw, 36, 31 + sw, 28, 16, -12]).poly(0x2a58c0, [-13, -8, -26 + sw, 25, -17 + sw, 31, 0 + sw, 25, 17 + sw, 31, 26 + sw, 25, 13, -8]).line(0xffd76a, 1.8, [-29 + sw, 25, -18 + sw, 33, 0 + sw, 26.4, 18 + sw, 33, 29 + sw, 25]);
    // The scales: they tip and settle.
    const tip = b.wave(0.9) * 4; b.both((s) => { const x = 33, y = 2 + tip * s; b.line(0x8a641a, 1.2, [x, -12 + tip * s * 0.5, x - 6.4, y], s).line(0x8a641a, 1.2, [x, -12 + tip * s * 0.5, x + 6.4, y], s).poly(0x8a641a, [x - 8, y, x + 8, y, x + 5, y + 5.6, x - 5, y + 5.6], s).poly(0xffd76a, [x - 6, y + 0.8, x + 6, y + 0.8, x + 4, y + 3.6, x - 4, y + 3.6], s); });
    b.line(0x8a641a, 4, [-33, -13 - tip * 0.5, 0, -11, 33, -13 + tip * 0.5]).line(0xffd76a, 1.8, [-33, -13 - tip * 0.5, 0, -11, 33, -13 + tip * 0.5]);
  },
  body(b) {
    b.orb([0x7a5814, 0xdfe4f0, 0xffffff, 0xffffff], 23);
    b.poly(0xd8a838, [0, 4, 13, 8, 10, 18, 0, 23, -10, 18, -13, 8]).poly(0xfff0b8, [0, 6.6, 10, 9.6, 8, 16.6, 0, 20, -8, 16.6, -10, 9.6]).line(0x8a641a, 1.5, [0, 8, 0, 18]).line(0x8a641a, 1.5, [-5, 11, 5, 11]).both((s) => b.arc(0x8a641a, 1.3, 5 * s, 12.5, 2.4, 2, 0, P));
  },
  over(b) {
    b.both((s) => { for (const [c, k] of [[0x8a641a, 1], [0xffffff, 0.84]] as const) for (let i = 0; i < 4; i++) b.leaf(c, 15, -12 + i * 2, -1.35 + i * 0.3, (29 - i * 4) * k, 5 * k, 0.45, s); b.line(0x9ac8ff, 1.2, [17, -16, 24, -33], s, 0.8); });
    b.face(() => {
      b.poly(0x7a5814, [-16, -9, -13, -18, 0, -23, 13, -18, 16, -9, 15, 4, 9, 9, 8, -3, -8, -3, -9, 9, -15, 4]).poly(0xffffff, [-14, -9, -11.6, -16.4, 0, -20.6, 11.6, -16.4, 14, -9, 13, 2.6, 10, 5, 9.6, -5, -9.6, -5, -10, 5, -13, 2.6]).poly(0xd8a838, [-2, -26, 2, -26, 2.6, -8, 0, -5, -2.6, -8]).poly(0x3f8cff, [0, -16, 2.4, -12.4, 0, -9, -2.4, -12.4]);
      // The blindfold. Light gets out of it anyway.
      b.poly(0x14306e, [-15, -6.6, 15, -6.6, 14.4, 0.4, -14.4, 0.4]).poly(0x3f78e8, [-14, -5.6, 14, -5.6, 13.6, -2.6, -13.6, -2.6]); b.both((s) => b.ell(0xd8ecff, 7.2 * s + b.fx * 0.5, -3, 8, 2.6, 0.75 + 0.25 * b.wave(3)));
      const k = -b.side, w = b.wave(4) * 3; b.poly(0x14306e, [14 * k, -5, 27 * k, -2 + w, 31 * k, 3 + w, 24 * k, 2 + w, 14 * k, -1]).poly(0x3f78e8, [14 * k, -2, 24 * k, 6 + w, 27 * k, 12 + w, 20 * k, 7 + w, 13 * k, 0.4]);
      b.line(0x8a641a, 1.5, [-3.6, 7, 3.6, 7]);
    });
  },
};

/** The Man in the Moon, out late: a great yellow crescent with a face in the night it holds, and a long, long cap. */
export const dreamMaster: MasterLook = {
  hands: [0xffe27a, 0x1a1650, 0xfff6c8], eye: 0xfff6c8, pupil: 0x120c3a,
  under(b) {
    b.dot(0x3a2aa0, 0, 0, 34, 0.25);
    for (const [x, y, w] of [[-20, 24, 20], [19, 26, 22], [0, 29, 26]]) { const o = b.wave(0.8, x) * 2; b.ell(0x4a3cb0, x + o, y + 2, w * 1.25, 12).ell(0x8f84ea, x + o, y, w, 9).dot(0xc9c2ff, x + o - w * 0.2, y - 3, w * 0.24); }
  },
  body(b) {
    b.dot(0x0a0728, 0, 0, 22.6).dot(0x1a1456, 0, 0, 20.4).dot(0x2b2282, 2, 3, 15, 0.8);
    for (let i = 0; i < 12; i++) b.dot(0xffffff, (grain(7, i) - 0.5) * 34, (grain(8, i) - 0.5) * 32, 0.7 + grain(9, i) * 0.7, 0.5 + 0.5 * b.wave(2.5, i * 2));
  },
  over(b) {
    const s = -b.side, M = (k: number, hx: number): number[] => { const p: number[] = []; for (let i = 0; i <= 18; i++) { const a = -P * 0.66 + (i / 18) * P * 1.32; p.push(Math.cos(a) * 26 * k, Math.sin(a) * 26 * k); } for (let i = 18; i >= 0; i--) { const a = -P * 0.66 + (i / 18) * P * 1.32; p.push(Math.cos(a) * 21 * k - hx, Math.sin(a) * 25.4 * k); } return p; };
    b.poly(0x8a5a10, M(1.03, 11), s).poly(0xffd23e, M(0.95, 9.6), s).poly(0xfff3b0, M(0.88, 4), s, 0.75);
    for (const [x, y, r] of [[20, -6, 2.7], [18, 7, 3.6], [11, 18, 2.2], [13, -16, 2]]) b.dot(0xe0a01c, x * s, y, r).dot(0xffe680, x * s + 0.5, y + 0.6, r * 0.65);
    b.face(() => {
      b.both((q) => b.line(0x0a0728, 2.6, [3, -10.6, 12, -8.4], q).line(0xffe27a, 1.3, [7, 3.6, 7, 6.4], q, 0.6)); b.arc(0xffe27a, 1.8, 0, 5, 6, 4, P * 0.1, P * 0.9);
      // The cap, drooping behind and ending in a caged star.
      const k = s, d = b.wave(1.5) * 3;
      b.poly(0x120c3a, [-15, -13, 15, -13, 11 + 0, -27, 15 * k, -36, 30 * k, -33 + d, 37 * k, -19 + d, 30 * k, -23 + d, 18 * k, -26, -11, -22]).poly(0x6a4ae0, [-12, -15, 12, -15, 9, -25, 15 * k, -33, 28 * k, -30.6 + d, 33 * k, -23 + d, 27 * k, -26.6 + d, 15 * k, -28, -8, -21]).poly(0xffffff, [-17, -16, 17, -16, 17, -10.6, -17, -10.6]).line(0xc9c2ff, 1, [-16, -12, 16, -12]);
      for (const [x, y] of [[-4, -19.6], [5, -23], [15 * k, -30.4]]) b.push(x, y, b.t * 0.3).poly(0xffe27a, [0, -3, 0.9, -0.9, 3, 0, 0.9, 0.9, 0, 3, -0.9, 0.9, -3, 0, -0.9, -0.9]).pop();
      b.push(37 * k, -13 + d, b.t * 0.8); b.dot(0xffe27a, 0, 0, 9, 0.3); const st: number[] = []; for (let i = 0; i < 10; i++) { const a = i * P / 5, r = i % 2 ? 3 : 7.4; st.push(Math.cos(a) * r, Math.sin(a) * r); } b.poly(0xffffff, st).push(0, 0, 0, 0.7).poly(0xffe27a, st).pop().pop();
    });
  },
};

/** The Sumi master: wet ink and bare paper chasing each other round one body, hair like a brushstroke, a red seal. */
export const paintMaster: MasterLook = {
  hands: [0xd2202e, 0x0b0b0d, 0xffffff], ownEyes: true,
  under(b) {
    b.ground(46);
    for (let i = 0; i < 7; i++) { const a = P * 0.62 + i * 0.24 + b.wave(1.6, i) * 0.08; b.horn(0x0b0b0d, -8, 2, a, 42 - Math.abs(i - 3) * 4, 6, 0.9).horn(0xf6f2e8, 8, 2, a + P, 42 - Math.abs(i - 3) * 4, 6, 0.9).line(0x0b0b0d, 1, [8 - Math.cos(a) * 12, 2 - Math.sin(a) * 12, 8 - Math.cos(a + 0.3) * 27, 2 - Math.sin(a + 0.3) * 27]); }
    for (let i = 0; i < 6; i++) { const a = i * 1.9 + 0.5, r = 31 + grain(3, i) * 12; b.dot(i % 2 ? 0x0b0b0d : 0xf6f2e8, Math.cos(a) * r, Math.sin(a) * r, 1.3 + grain(6, i) * 2); }
  },
  body(b) {
    b.dot(0x0b0b0d, 0, 0, 23).push(0, 0, b.wave(0.7) * 0.22 + 0.35);
    const h = [0, -21.4]; for (let i = 0; i <= 14; i++) { const a = -P / 2 + (i / 14) * P; h.push(Math.cos(a) * 21.4, Math.sin(a) * 21.4); } b.poly(0xf6f2e8, h).dot(0xf6f2e8, 0, -10.7, 10.7).dot(0x0b0b0d, 0, 10.7, 10.7).pop();
    b.arc(0x8a867c, 1.2, 0, 0, 19, 19, -0.6, 0.5, 0.7).arc(0x5c5c66, 1.4, 0, 0, 19, 19, P * 0.9, P * 1.25, 0.9);
  },
  over(b) {
    b.face(() => {
      // One brushstroke of a mask: each eye the other's colour.
      b.poly(0xf6f2e8, [-18, -7, -8, -10, 0, -7, 0, 1, -8, 2.6, -15, 0]).poly(0x0b0b0d, [18, -7, 8, -10, 0, -7, 0, 1, 8, 2.6, 15, 0]);
      b.poly(0x0b0b0d, [-14, -5.6, -4, -4, -7, -0.4, -11, -1]).poly(0xffffff, [14, -5.6, 4, -4, 7, -0.4, 11, -1]).dot(0xd2202e, -8.6 + b.fx * 0.4, -3, 1.4).dot(0xd2202e, 8.6 + b.fx * 0.4, -3, 1.4);
      b.leaf(0x0b0b0d, 1, 7, P - 0.35, 15, 1.9, 0.5).leaf(0x8a867c, -1, 7, 0.35, 15, 2, -0.5);
      b.poly(0xd2202e, [-3.4, -17, 3.4, -17, 3.4, -10.4, -3.4, -10.4]).line(0xffffff, 0.9, [-1.8, -15.4, 1.8, -15.4, 1.8, -12, -1.8, -12, -1.8, -15.4]).line(0xffffff, 0.9, [0, -15.4, 0, -12]);
    });
    const k = -b.side; // The topknot, thrown on in one go.
    b.poly(0x0b0b0d, [-19, -11, -11, -21, 0, -24, 11, -21, 19, -11, 8, -17, -8, -17]).dot(0x0b0b0d, 2 * k, -27, 6.4).line(0xd2202e, 2.6, [2 * k - 5, -23, 2 * k + 5, -23]);
    for (const [l, w, d, c] of [[33, 5.6, 0, 0x0b0b0d], [26, 3.6, 0.32, 0x0b0b0d], [20, 1.5, 0.1, 0xf6f2e8]]) b.leaf(c, 3, -29, -0.75 + d + b.wave(2.3, d * 9) * 0.1, l, w, 1.1, k);
    if (b.accent) b.dot(b.accent, 2 * k, -27, 2.2);
  },
};

/** The captain went down with his ship and came back up through the lava: basalt skin, and a beard of molten tentacles. */
export const magmaMaster: MasterLook = {
  hands: [0xff6a1a, 0x1c1210, 0xff9a2a], eye: 0xffd24a, pupil: 0x3a0800,
  under(b) {
    b.dot(0xff4a10, 0, 2, 32, 0.22).ground(48);
    b.both((s) => { for (let i = 0; i < 3; i++) { const a = -0.15 + i * 0.5, w = b.wave(1.9, i * 2 + s) * 0.4; b.horn(0x140b0a, 13, 4 + i * 4, a, 37 - i * 4, 6.4, w + 0.7 - i * 0.5, s).horn(0xc43a10, 13, 4 + i * 4, a, 33 - i * 4, 3.4, w + 0.7 - i * 0.5, s); } });
  },
  body(b) {
    b.dot(0xff6a1a, 0, 0, 23); const r = (i: number): number => grain(12, i);
    for (let i = 0; i < 9; i++) { const a = i * TAU / 9, e = a + TAU / 9 - 0.09; b.poly(i % 2 ? 0x1c1210 : 0x2e1d18, [Math.cos(a) * 23.4, Math.sin(a) * 23.4, Math.cos(e) * 23.4, Math.sin(e) * 23.4, Math.cos(e) * (11 + r(i) * 2), Math.sin(e) * (11 + r(i) * 2), Math.cos(a) * (12 + r(i) * 2), Math.sin(a) * (12 + r(i) * 2)]); }
    b.blob(0x2e1d18, 0, -1, 11, 11, 9, 0.12, 4); b.both((s) => b.dot(0xe0d2b4, 17 * s, 3, 2.4).dot(0x8a7a5c, 17 * s, 3, 1.1).dot(0xe0d2b4, 19 * s, 9, 1.8));
  },
  over(b) {
    b.face(() => {
      for (const i of [-3, 3, -2, 2, -1, 1, 0]) { const l = 26 - Math.abs(i) * 3, w = b.wave(2.4, i * 1.4) * 0.5; b.horn(0x140b0a, i * 3.7, 5, P / 2 - i * 0.14, l + 2, 4.6, w).horn(0xe84a12, i * 3.7, 5, P / 2 - i * 0.14, l, 3.3, w).horn(0xffc04a, i * 3.7 - 0.8, 5, P / 2 - i * 0.14, l * 0.7, 1.2, w); for (let j = 1; j < 4; j++) b.dot(0xffe08a, i * 3.7 + 1, 6 + j * l * 0.17, 0.9); }
      b.glare(0x140b0a, 0.2, 4.4); b.leaf(0x140b0a, 0, 5.5, -P / 2, 9, 3);
      // A wrecked tricorn, barnacled and burning at the edges.
      b.push(0, -13, b.side * 0.07);
      b.poly(0x0c0706, [-29, -7, -22, -15, -10, -10, -7, -20, 3, -23, 11, -18, 12, -10, 23, -16, 30, -6, 20, 1, 9, 2, 0, 5, -9, 2, -20, 1]).poly(0x3e2a24, [-25, -8, -21, -12, -9, -7, 0, -5, 10, -7, 22, -12.6, 26, -6.4, 18, -1.6, 0, 2, -18, -1.6]).line(0xff8a1a, 1.8, [-27, -6, -19, 0, -9, 1, 0, 4, 9, 1, 19, 0, 28, -5]);
      for (const [x, l] of [[-29, 9], [-16, 7], [13, 8], [30, 10]]) b.leaf(0xff5a14, x, -8, -P / 2, l + b.wave(10, x) * 2, 3, 0.2).leaf(0xffd24a, x, -8, -P / 2, l * 0.6, 1.5, 0.2);
      b.dot(0xe0d2b4, 2, -11, 4.6).poly(0xe0d2b4, [-1, -8, 5, -8, 4.4, -4.4, -0.4, -4.4]); for (const q of [0.3, 3.7]) b.dot(0xff6a1a, q, -11, 1.3); b.line(0xe0d2b4, 1.7, [-5, -6, 9, -15.4]).line(0xe0d2b4, 1.7, [9, -6, -5, -15.4]).pop();
    });
  },
};

/** The Hornet Queen: lacquer black and honey gold, comb for armour, a crown she was born with. */
export const waxMaster: MasterLook = {
  hands: [0xffc62a, 0x1a0f06, 0xffb01a], ownEyes: true,
  under(b) {
    b.ground(46);
    const f = b.wave(30) * 0.07;
    b.both((s) => { for (const [a, l, w] of [[-0.62, 47, 9], [-0.05, 39, 7.4], [0.45, 29, 5.6]]) { b.leaf(0x7a4a0a, 9, -6, a + f, l, w + 1, -0.3, s, 0.85).leaf(0xffe9a8, 9, -6, a + f, l - 2, w - 0.6, -0.3, s, 0.72); for (let i = 0; i < 3; i++) b.line(0x7a4a0a, 1, [12, -6, 12 + Math.cos(a + i * 0.1 - 0.15) * l * 0.75, -6 + Math.sin(a + i * 0.1 - 0.2) * l * 0.75], s, 0.7); } });
    for (const [y, w, c] of [[17, 29, 0x1a0f06], [22, 26, 0xffb81c], [27, 21, 0x1a0f06], [31, 15, 0xffb81c], [35, 9, 0x1a0f06]]) b.ell(c, 0, y, w, 12); b.horn(0xe8eef2, 0, 37, P / 2, 11, 2.3);
  },
  body(b) {
    b.orb([0x0f0803, 0x2e1a08, 0x4a2a0a, 0x7a4a12], 22.8);
    const hex = (x: number, y: number, r: number, c: number, c2: number): void => { const p = (k: number): number[] => Array.from({ length: 12 }, (_, i) => (i % 2 ? y + Math.sin((i >> 1) * P / 3) * r * k : x + Math.cos((i >> 1) * P / 3) * r * k)); b.poly(0x0f0803, p(1.12)).poly(c, p(0.94)).poly(c2, p(0.55)); };
    for (const [x, y, full] of [[0, 9, 1], [0, 18, 0], [8.4, 13.6, 1], [-8.4, 13.6, 0], [16.4, 9, 0], [-16.4, 9, 1], [-16, 0, 0], [16, 0, 1]]) hex(x, y, 4.9, 0xffb81c, full ? 0xffe27a : 0x8a5208);
  },
  over(b) {
    b.face(() => {
      b.both((s) => {
        b.push(8.6 * s, -5, s * 0.35).ell(0x0f0803, 0, 0, 14, 17).ell(0xa81a0e, 0, 0, 11.4, 14.4).ell(0xff5a2a, -1 * s, -2, 7.6, 9).ell(0xffd0a0, -2 * s, -4, 3, 3.6).pop();
        b.line(0x0f0803, 2.6, [4, -16, 9, -26, 19, -30 + b.wave(2, s), 24, -25 + b.wave(2, s)], s).dot(0xffb81c, 24 * s, -25 + b.wave(2, s), 2.5);
        b.horn(0x0f0803, 5, 6, 1.0, 15, 4, 1.1, s).horn(0xffb81c, 5.4, 6.6, 1.0, 12, 2, 1.1, s);
      });
      b.poly(0x0f0803, [-9, -13, -8, -27, -4, -20, 0, -33, 4, -20, 8, -27, 9, -13, 0, -9]).poly(0xffb81c, [-7.4, -14, -7, -23, -3.6, -17, 0, -29, 3.6, -17, 7, -23, 7.4, -14, 0, -11]).poly(0xfff0a8, [0, -26, 1.2, -16, 0, -13, -1.2, -16]);
    });
    for (const [x, o] of [[-13, 0], [3, 0.4], [14, 0.7]]) { const u = (b.t * 0.45 + o) % 1, y = 20 - Math.abs(x) * 0.3; b.line(0xffb81c, 2.6, [x, y, x, y + u * 8]).dot(0xffc62a, x, y + u * 9 + 1, 2.3).dot(0xfff6c8, x - 0.6, y + u * 9, 0.8); }
  },
};

/** Bedrock: a totem hauled up from under everything, a brow like a cliff and a kiln still lit behind the eyes. */
export const clayMaster: MasterLook = {
  hands: [0xff7a1a, 0x17161a, 0xff9a3a], ownEyes: true,
  under(b) {
    b.ground(54);
    b.both((s) => {
      b.blob(0x0a090c, 27 * s, 1, 13, 14, 8, 0.14, 4).blob(0x2c2a33, 26.4 * s, -0.4, 11, 11.6, 8, 0.14, 4).poly(0x45424f, [19, -8, 28, -11, 33, -5, 24, -3], s).line(0xff7a1a, 1.8, [21, 3, 26, 0, 27, 6, 33, 4], s, 0.75 + 0.25 * b.wave(2, s));
      b.shard([0x0a090c, 0x2c2a33, 0x59556a], 24, -7, -0.95, 21, 4.6, s).shard([0x0a090c, 0x2c2a33, 0x59556a], 31, -5, -0.45, 15, 3.8, s);
    });
  },
  body(b) {
    const o = [-18, -19, -5, -23, 9, -22, 19, -17, 25, -3, 22, 14, 13, 23, -12, 23, -23, 13, -25, -4];
    b.poly(0x0a090c, o).push(0, 0, 0, 0.91).poly(0x2c2a33, o).pop().poly(0x3b3844, [-16, -17, -5, -20, 8, -19, 16, -15, 10, -9, -12, -9]).poly(0x201e26, [6, 8, 19, 6, 12, 20, 2, 21]);
    const h = 0.7 + 0.3 * b.wave(1.8); b.line(0xff7a1a, 2.2, [-21, 6, -13, 9, -9, 16, -11, 21], 1, h).line(0xff7a1a, 2, [21, 3, 15, 8, 16, 15], 1, h).line(0xffd070, 0.9, [-21, 6, -13, 9, -9, 16, -11, 21], 1, h);
  },
  over(b) {
    for (const [x, l, a] of [[-12, 15, -1.9], [-4, 21, -1.66], [6, 24, -1.45], [14, 14, -1.15]]) b.shard([0x0a090c, 0x35323d, 0x6a667c], x, -16, a, l, 4.8);
    b.face(() => {
      const h = 0.8 + 0.2 * b.wave(3);
      b.both((s) => b.poly(0x080709, [3, -5, 16, -7.4, 15, 1.6, 5, 2.6], s).poly(0xff6a12, [5, -3, 14, -5, 13.2, 0, 6.4, 1.2], s, h).poly(0xffe9a0, [7.4 + b.fx * s * 0.6, -2.8, 10.6 + b.fx * s * 0.6, -3.4, 10 + b.fx * s * 0.6, -0.6, 8 + b.fx * s * 0.6, -0.2], s));
      b.poly(0x0a090c, [-20, -13, 20, -13, 19, -5.4, 4, -3, 0, -5, -4, -3, -19, -5.4]).poly(0x4b4856, [-18, -12, 18, -12, 17, -7.4, 0, -8.4, -17, -7.4]).poly(0x35323d, [-4, -6, 4, -6, 5, 5, -5, 5]);
      b.poly(0x080709, [-12, 8, 12, 8, 10, 17, -10, 17]).poly(0xff6a12, [-10, 9.4, 10, 9.4, 8.6, 15.6, -8.6, 15.6], 1, h); for (let i = -2; i <= 2; i++) b.poly(0x2c2a33, [i * 4.4 - 1.5, 8, i * 4.4 + 1.5, 8, i * 4.4 + 1.5, 12 + (i % 2) * 2, i * 4.4 - 1.5, 12.4 + (i % 2)]).poly(0x35323d, [i * 4 + 1, 17, i * 4 + 3.4, 17, i * 4 + 3, 13.6, i * 4 + 1.4, 13.6]);
    });
    // The runes that say it is alive.
    for (let i = 0; i < 3; i++) { const on = b.wave(1.5, i * 2) > -0.2; b.push((i - 1) * 7 + b.fx * 0.8, -15 + b.fy * 0.7).line(on ? 0xffb04a : 0x6a3210, 1.5, [[-2, 2, 0, -2, 2, 2], [-2, -2, 2, -2, 0, 2], [-2, 0, 0, -2, 2, 0, 0, 2]][i]).pop(); }
  },
};
