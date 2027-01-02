import { Brush, grain, type MasterLook } from './Brush';

/** The mastered characters, part one. Each is somebody new, not the old one with more on. Brush: y down, body radius 22. */

const P = Math.PI, TAU = P * 2;

/** A phoenix: burning wings, a hooked beak, a crest gone so hot it is blue. */
export const fireMaster: MasterLook = {
  hands: [0xffb02e, 0xd9480f, 0xfff0a8], eye: 0xfff8d8, pupil: 0x5a1204,
  under(b) {
    b.ground();
    const flap = b.wave(3.2) * 0.13;
    b.both((s) => {
      for (const [k, c] of [[1, 0xb3260a], [0.84, 0xff6a13], [0.62, 0xffb52e], [0.36, 0xfff2b0]] as const)
        for (let i = 0; i < 6; i++) b.leaf(c, 11, -1 + i * 2, -1.25 + i * 0.34 + flap * (1.6 - i * 0.2), (45 - Math.abs(i - 1.4) * 5 + b.wave(7, i * 2) * 1.6) * k, 6.4 * k, -0.55 + i * 0.1, s);
    });
    for (const i of [-1, 0, 1]) { b.leaf(0xb3260a, i * 5, 14, P / 2 - i * 0.42, 29, 5, b.wave(3, i) * 0.4); b.leaf(0xffa02a, i * 5, 14, P / 2 - i * 0.42, 22, 3, b.wave(3, i) * 0.4); b.dot(0x8fe8ff, i * 14, 37 - Math.abs(i) * 4, 1.8); }
  },
  body(b) {
    b.orb([0xb3260a, 0xff7a18, 0xffb52e, 0xfff2b0]);
    for (let r = 0; r < 2; r++) for (let i = -2 + r; i <= 2 - r; i++) b.leaf(r ? 0xfff2b0 : 0xe85a10, (i + r * 0.5 - (r ? 0.5 : 0)) * 7, 6 + r * 4, P / 2, 9, 3.4, 0, 1, 0.9);
  },
  over(b) {
    for (const [i, l] of [[-2, 15], [-1, 21], [0, 25], [1, 21], [2, 15]] as const) {
      const a = -P / 2 + i * 0.3 - b.side * 0.3;
      b.leaf(0xff6a13, i * 4, -15, a, l + b.wave(8, i) * 1.5, 4.6, -b.side * 0.7).leaf(0xffe08a, i * 4, -15, a, l * 0.8, 2.8, -b.side * 0.7).leaf(0x7fe0ff, i * 4, -15, a, l * 0.5, 1.9, -b.side * 0.7);
    }
    b.face(() => {
      b.both((s) => b.poly(0x7a1606, [1, -1, 6, -8.4, 15, -13, 25, -17, 17, -7.6, 12.6, -8.6, 7, -6.4, 3, 1], s));
      b.poly(0x4a1206, [-5.4, -1, 0, -6, 5.4, -1, 4, 6, b.side * 2, 13, -4, 6]).poly(0xffc53d, [-3.8, -1, 0, -4.6, 3.8, -1, 2.6, 5, b.side * 1.6, 10, -2.6, 5]).line(0x8a3a08, 1, [-3.2, 3, 3.2, 3]);
    });
  },
};

/** A leviathan from the deep: webbed frills, a grin of needles, its own cold lights. */
export const waterMaster: MasterLook = {
  hands: [0x1fd6ff, 0x06243f, 0x2aa7c9], eye: 0xf6ff8a, pupil: 0x02101c,
  under(b) {
    b.ground(44);
    const sw = b.wave(2.4) * 0.35;
    const ta = P / 2 + 0.5 * b.side, tb = sw + b.side * 1.1, [tx, ty, tt] = b.tip(0, 12, ta, 30, tb);
    b.horn(0x052038, 0, 12, ta, 36, 11, tb).horn(0x0e5f86, 0, 12, ta, 32, 5, tb);
    b.push(tx, ty, tt).both((s) => b.push(0, 0).leaf(0x052038, -2, 0, s * 0.75, 19, 5.4, -s * 0.5).leaf(0x1f9cc4, 0, 0, s * 0.75, 15, 2.6, -s * 0.5).pop()).pop();
    b.both((s) => {
      const a = b.wave(2, s) * 0.08, tip = (i: number): [number, number] => { const q = -1.05 + i * 0.5 + a * (i + 1), l = 29 - Math.abs(i - 1.2) * 3.5; return [13 + Math.cos(q) * l, -4 + Math.sin(q) * l]; };
      const web = [13, -12]; for (let i = 0; i < 4; i++) { const [x, y] = tip(i); web.push(x, y); if (i < 3) { const [u, v] = tip(i + 0.5); web.push(13 + (u - 13) * 0.72, -4 + (v + 4) * 0.72); } } web.push(13, 11);
      b.poly(0x0e5f86, web, s, 0.95); for (let i = 0; i < 4; i++) { const [x, y] = tip(i); b.line(0x052038, 2.6, [13, -4, x, y], s).line(0x37e0ff, 1, [13, -4, x, y], s); }
    });
  },
  body(b) {
    b.orb([0x020f1f, 0x062c4d, 0x0a4470, 0x12658f]);
    for (let i = 0; i < 3; i++) b.arc(0x3a9dbd, 1.8, 0, 4 - i * 2, 13 - i * 1.5, 15 - i, P * 0.2, P * 0.8, 0.5);
    for (let i = 0; i < 9; i++) { const a = P * 0.92 + i * 0.16 * P, r = 17 + (i % 2) * 2; b.dot(0x37f0ff, Math.cos(a) * r, Math.sin(a) * r, 2.6, 0.25).dot(0xb8fbff, Math.cos(a) * r, Math.sin(a) * r, 1.1, 0.5 + 0.5 * b.wave(3, i)); }
  },
  over(b) {
    b.poly(0x0e5f86, [-4, -18, -9 * b.side, -30, -2 * b.side, -27, 2 * b.side, -38, 5 * b.side, -26, 11 * b.side, -29, 7, -17]).line(0x37e0ff, 1.2, [0, -18, 2 * b.side, -37]);
    b.face(() => {
      b.glare(0x031526, 1, 4.4);
      b.poly(0x010812, [-15, 2, -7, 5, 0, 5.6, 7, 5, 15, 2, 11, 11, 5, 14.5, -5, 14.5, -11, 11]);
      b.teeth(0xe9fdff, -13, 13, 3, 6, 9, 2.6).teeth(0xbfeef5, -9, 9, 12, -4.6, 6, 2);
    });
    // The lure.
    const x = b.fx * 3 + b.side * 13, y = -27 + b.wave(2) * 2;
    b.line(0x0e5f86, 1.8, [b.side * 4, -20, b.side * 9, -31, x, y]).dot(0x37f0ff, x, y, 6, 0.3).dot(0xe9ffff, x, y, 2.8);
  },
};

/** A carnivorous flower: blood petals, thorned vines feeling about, and a mouth that closes. */
export const lifeMaster: MasterLook = {
  hands: [0xff3d6e, 0x1e5a22, 0xe02850], eye: 0xffef6a, pupil: 0x2a0412,
  under(b) {
    b.ground();
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1, a = -0.5 + Math.floor(i / 2) * 0.75, w = b.wave(1.9, i * 1.3) * 0.35;
      b.horn(0x123a16, 14, 2 + i, a, 36, 4, w - 0.9 + i * 0.3, s);
      for (let j = 1; j < 4; j++) { const q = a + (w - 0.9 + i * 0.3) * j * 0.12; b.horn(0x9fce4a, 14 + Math.cos(q) * j * 9, 2 + i + Math.sin(q) * j * 9, a - 1.3, 5, 1.7, 0, s); }
    }
    for (const [n, l, c, c2, o] of [[9, 20, 0x6e0c28, 0xa8143a, 0], [9, 15, 0xc41f4a, 0xff5c84, 0.35]] as const) for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + o + b.wave(1.3, i) * 0.04; b.leaf(c, Math.cos(a) * 16, Math.sin(a) * 16, a, l, 9, 0.2).leaf(c2, Math.cos(a) * 16, Math.sin(a) * 16, a, l * 0.72, 5, 0.2);
    }
  },
  body(b) {
    b.orb([0x0b2410, 0x1d4f1f, 0x2f7a2c, 0x6bb23c], 21.5);
    for (let i = 0; i < 8; i++) b.dot(0xd8345e, (grain(4, i) - 0.5) * 34, -13 + grain(9, i) * 9, 1.1 + grain(2, i), 0.8);
  },
  over(b) {
    b.both((s) => b.leaf(0x1d4f1f, 5, -17, -1.0, 23, 5, -0.9, s).leaf(0x7cc445, 5, -17, -1.0, 18, 2.4, -0.9, s));
    b.leaf(0xff5c84, 0, -16, -P / 2, 15, 5.5, b.wave(2) * 0.3).leaf(0xffd0da, 0, -16, -P / 2, 10, 2, b.wave(2) * 0.3);
    b.face(() => {
      b.glare(0x0f3314, 0.6);
      const o = 1 + b.wave(1.7) * 0.14;
      b.ell(0x1a4a1c, 0, 9, 32, 17 * o).ell(0x7a0f33, 0, 9.4, 27, 12.5 * o).ell(0xff4f7c, 0, 11.5, 17, 5.5).ell(0x2b0313, 0, 8.5, 15, 5 * o);
      for (let i = -4; i <= 4; i++) { const y = Math.sqrt(1 - (i / 5) ** 2); b.horn(0xeaffb0, i * 3.1, 9 - 6.4 * y * o, P / 2, 5.4, 1.2).horn(0xeaffb0, i * 3.1, 9 + 6.6 * y * o, -P / 2, 4.6, 1.2); }
    });
  },
};

/** An idol out of a drowned temple: carved stone, jade light, a step pyramid for a crown and trees on its shoulders. */
export const earthMaster: MasterLook = {
  hands: [0x3dffa0, 0x46524b, 0x8a978c], ownEyes: true,
  under(b) {
    b.ground(50);
    b.both((s) => {
      b.poly(0x29332e, [12, -6, 30, -9, 34, 3, 30, 15, 14, 16], s).poly(0x5c6b62, [14, -4, 28, -7, 31, 2, 16, 4], s).poly(0x3c8f3a, [12, -7, 30, -10, 33, -5, 26, -3, 20, -6, 14, -2], s);
      b.line(0x4a3420, 2.4, [25, -8, 25 + b.wave(1.4), -17], s);
      for (const [x, y, r] of [[25, -21, 6], [20.5, -18, 4], [30, -18, 4.2]]) b.dot(0x1f5c27, x * s, y + 1, r).dot(0x57b447, x * s - 1, y - 0.6, r * 0.72);
    });
  },
  body(b) {
    b.poly(0x222b27, [-20, -18, 20, -18, 25, -6, 24, 13, 17, 23, -17, 23, -24, 13, -25, -6]).poly(0x56645b, [-18, -16, 18, -16, 22, -5, 21, 12, 15, 20, -15, 20, -21, 12, -22, -5]).poly(0x74847a, [-18, -16, 18, -16, 14, -11, -14, -11]);
    b.both((s) => { b.dot(0x222b27, 21 * s, 2, 5.6).dot(0x23c07a, 21 * s, 2, 4).dot(0xa8ffd6, 20 * s, 0.8, 1.3); b.line(0x35403a, 1.4, [20, -11, 14, -8, 16, -3], s); });
    b.line(0x35403a, 1.2, [-9, 20, -7, 14, -11, 10]).line(0x35403a, 1.2, [13, 19, 12, 15]);
  },
  over(b) {
    const glow = 0.75 + 0.25 * b.wave(2.4);
    for (const [w, y, c, h] of [[17, -17, 0x3a4640, 6], [12.5, -23, 0x4c5a52, 6], [8, -29, 0x5f6f65, 5]] as const) b.poly(0x222b27, [-w - 1.2, y + 1, w + 1.2, y + 1, w, y - h, -w, y - h]).poly(c, [-w, y, w, y, w - 1.2, y - h + 1, -w + 1.2, y - h + 1]);
    b.poly(0x23c07a, [-3, -33, 0, -38, 3, -33, 0, -29], 1, glow).poly(0xd6ffec, [-1, -33, 0, -36, 1, -33, 0, -31]);
    b.poly(0x49a03c, [-18, -18, -13, -18, -12, -11, -14, -7, -16, -12, -18, -9]).poly(0x6cc651, [12, -24, 16, -18, 18, -18, 17, -6, 15, -12, 13, -14]);
    b.face(() => {
      b.poly(0x2a342f, [-16, -11, 16, -11, 15, -6, 5, -6.5, 4, 4, -4, 4, -5, -6.5, -15, -6]).poly(0x8a9a8f, [-15, -11, 15, -11, 14, -8.6, -14, -8.6]).poly(0x66766c, [-3, -8, 3, -8, 4.6, 4.4, -4.6, 4.4]);
      b.both((s) => b.poly(0x0c1f17, [5, -6, 14, -6, 13, 0, 6, 0], s).poly(0x3dffa0, [6, -5, 13, -5, 12, -1, 7, -1], s, glow).poly(0xe2fff2, [8 + b.fx * s * 0.6, -4.4, 11 + b.fx * s * 0.6, -4.4, 10.6 + b.fx * s * 0.6, -1.8, 8.4 + b.fx * s * 0.6, -1.8], s));
      b.poly(0x171f1b, [-11, 7, 11, 7, 9.5, 15.5, -9.5, 15.5]);
      for (let i = -2; i <= 2; i++) b.poly(0xa9b8ad, [i * 4 - 1.7, 8, i * 4 + 1.7, 8, i * 4 + 1.5, 11, i * 4 - 1.5, 11]).poly(0x8fa095, [i * 4 - 1.6, 12, i * 4 + 1.6, 12, i * 4 + 1.5, 14.8, i * 4 - 1.5, 14.8]);
    });
  },
};

/** A gunship: two rotors, rocket pods, and one red lens that never blinks. */
export const oilMaster: MasterLook = {
  hands: [0xff3a22, 0x15181b, 0xffa400], ownEyes: true,
  under(b) {
    b.ell(0x000000, 0, 27, 38, 9, 0.3);
    b.both((s) => {
      b.poly(0x0d0f11, [12, -10, 33, -17, 34, -13, 14, 2], s).poly(0x3b4248, [14, -9, 32, -15.6, 32, -14, 14, -5], s);
      b.poly(0x14171a, [15, 6, 31, 5, 34, 10, 31, 15, 16, 16], s).poly(0x394148, [16, 7, 30, 6.4, 32, 10, 17, 10], s);
      for (const y of [8, 12.6]) b.dot(0x0a0b0c, 31.6 * s, y, 2.3).dot(0xff5a22, 31.9 * s, y, 1.4);
    });
  },
  body(b) {
    b.poly(0x08090a, [-15, -20, 15, -20, 24, -8, 23, 8, 13, 23, -13, 23, -23, 8, -24, -8]).poly(0x262b30, [-13, -18, 13, -18, 21, -7, 20, 7, 11, 20, -11, 20, -20, 7, -21, -7]).poly(0x3d454c, [-13, -18, 13, -18, 17, -12, -17, -12]);
    b.poly(0x15181b, [-12, 11, 12, 11, 8, 19, -8, 19]); for (let i = -2; i <= 2; i++) b.poly(0xffa400, [i * 5 - 1.6, 12, i * 5 + 1, 12, i * 5 - 0.6, 17, i * 5 - 3, 17]);
    b.both((s) => b.line(0x0d0f11, 1.3, [20, -6, 13, -2, 13, 8, 18, 10], s).dot(0x7c8890, 16 * s, 3, 1.2).poly(0x060708, [13, 15, 17, 14, 16 + b.wave(2, s), 27 + b.wave(1.6, s) * 3, 14.4, 25], s, 0.95));
  },
  over(b) {
    b.both((s) => {
      b.dot(0x0d0f11, 33 * s, -16, 3.2).dot(0xffa400, 33 * s, -16.4, 1.5);
      const r = b.t * 34 * s; for (const o of [0, P / 2]) b.line(0xbfcad2, 1.8, [33 * s - Math.cos(r + o) * 15, -18 - Math.sin(r + o) * 3.4, 33 * s + Math.cos(r + o) * 15, -18 + Math.sin(r + o) * 3.4], 1, 0.75);
      b.ell(0xdfe8ee, 33 * s, -18, 31, 7.4, 0.13);
      b.poly(0x1b1f23, [7, -18, 12, -18, 16, -31, 13, -32], s).dot(b.wave(6, s) > 0 ? 0xff3a22 : 0x4a120a, 14.4 * s, -32, 1.6);
    });
    b.push(b.fx, b.fy * 0.6).poly(0x050506, [-18, -11, 18, -11, 20, -4, 14, 3, -14, 3, -20, -4]).poly(0x2a0906, [-16, -9.4, 16, -9.4, 17.6, -4, 13, 1.4, -13, 1.4, -17.6, -4]);
    const ex = Math.cos(b.look) * 8 + b.wave(1.1) * 3;
    b.line(0xff3a22, 1.2, [-15, -4, 15, -4], 1, 0.5).dot(0xff3a22, ex, -4, 8, 0.28).dot(0xff3a22, ex, -4, 4.8).dot(0xffb199, ex, -4, 2.4).dot(0xffffff, ex - 1, -5, 0.9);
    b.pop().poly(0x0a0b0c, [-4, 5, 4, 5, 3, 11, -3, 11]).dot(0x3d454c, 0, 9, 3).dot(0x000000, 0, 9, 1.7);
  },
};

/** A yeti king: white fur, a hard blue face, curled horns of ice and a beard of icicles. */
export const iceMaster: MasterLook = {
  hands: [0xbfeaff, 0xe9f6ff, 0x6fb7ea], eye: 0xd6ffff, pupil: 0x0a2c5c,
  under(b) {
    b.ground(46);
    for (const [n, r, l, c] of [[20, 18, 17, 0x9cc4e2], [20, 16, 15, 0xe6f4ff]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + (c & 1) * 0.15; b.leaf(c, Math.cos(a) * r, Math.sin(a) * r, a + 0.25 + b.wave(1.6, i) * 0.08, l, 5.4, 0.5); }
  },
  body(b) {
    b.blob(0xd6ebfb, 0, 0, 23.5, 23.5, 26, 0.08, 3);
    b.poly(0x17407c, [-15, -12, 0, -15, 15, -12, 17, 0, 12, 12, 0, 16, -12, 12, -17, 0]).poly(0x2f6fbe, [-13, -10, 0, -13, 13, -10, 14, 0, 9, 9, -9, 9, -14, 0]).poly(0x74b4ee, [-6, -12, 6, -12, 4, -1, -4, -1], 1, 0.5);
  },
  over(b) {
    b.both((s) => {
      b.horn(0x2f74b8, 11, -15, -0.75, 48, 7.5, 3.7, s).horn(0x9adcff, 12, -15.5, -0.75, 43, 4.4, 3.7, s);
      for (let i = 0; i < 4; i++) { const q = -0.75 + i * 0.52; b.line(0x2f74b8, 1.2, [14 + i * 3.4 - i * i * 0.3, -21 - i * 1.5 + i * i * 1.1, 17 + i * 3.6 - i * i * 0.3, -16 - i * 1.4 + Math.sin(q)], s, 0.6); }
    });
    b.face(() => {
      for (let i = -3; i <= 3; i++) b.leaf(i % 2 ? 0xcfe6f8 : 0xffffff, i * 4, -12, P / 2 + i * 0.34 - (i === 0 ? 0 : Math.sign(i) * 0.5), 9 - Math.abs(Math.abs(i) - 2), 4);
      b.dot(0x17407c, 0, 1.5, 3).poly(0x081d3f, [-10, 6, 10, 6, 7, 10, -7, 10]);
      b.both((s) => b.horn(0xffffff, 8, 10.5, -1.45, 10, 2.1, 0.2, s));
    });
    for (let i = -4; i <= 4; i++) { const l = 21 - Math.abs(i) * 3 + (i % 2) * 2; b.shard([0x5aa6e0, 0xc6efff, 0xffffff], b.fx * 0.7 + i * 4, 11 - Math.abs(i) * 0.7, P / 2 - i * 0.06, l, 2.5); }
  },
};

/** A virus come to life: a ring of spike proteins round a raw, sweating membrane, and far too many eyes. */
export const growthMaster: MasterLook = {
  hands: [0xc8ff2e, 0x7a1040, 0xff5a86], eye: 0xe6ff6a, pupil: 0x33031a,
  under(b) {
    b.ground(44);
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * TAU + b.wave(1.1, i) * 0.07, l = 33 + b.wave(2.3, i * 2.1) * 2.5, x = Math.cos(a), y = Math.sin(a);
      b.line(0x5a0c30, 4.4, [x * 18, y * 18, x * l, y * l]).line(0xc22a5c, 2, [x * 18, y * 18, x * l, y * l]);
      b.push(x * l, y * l, a).both((s) => b.leaf(0x9ad61e, 0, 0, s * 0.95, 8, 3)); b.leaf(0xe2ff5a, 0, 0, 0, 8, 3).pop();
    }
  },
  body(b) {
    b.blob(0x4a0826, 0, 0, 24, 24, 18, 0.07, 5).blob(0x95194a, 0, 0, 21.5, 21.5, 18, 0.07, 5).ell(0xd63a68, -1, 4, 30, 26).ell(0xff7f9d, 0, 9, 22, 11, 0.5);
    for (const [x, y, r] of [[-16, 6, 4], [15, 9, 5], [17, -9, 3], [-10, 16, 3.4]]) b.dot(0x5a0c30, x, y, r + 1.2).dot(0xb7ee2c, x, y, r + b.wave(2.6, x) * 0.5).dot(0xf8ffc0, x - r * 0.3, y - r * 0.3, r * 0.35);
    for (const s of [-1, 1]) b.line(0x5a0c30, 1.3, [20, 0, 14, 3, 12, 9, 7, 12], s).line(0x5a0c30, 1.2, [10, -19, 8, -13, 12, -10], s);
  },
  over(b) {
    b.face(() => {
      for (const [x, y, r] of [[0, -13, 3.6], [-8, -14.5, 2.3], [8.5, -13.5, 2.7], [14.5, -2, 2]]) b.dot(0x4a0826, x, y, r + 1.1).dot(0xe6ff6a, x, y, r).dot(0x33031a, x + b.fx * 0.35, y + Math.sin(b.look) * 0.8, r * 0.5);
      b.glare(0x5a0c30, 0.4, 2.6);
      b.poly(0x26020f, [-11, 4, -4, 6, 4, 5, 11, 3, 9, 11, 3, 15, -4, 14.5, -9, 11]).teeth(0xfff4d8, -9, 9, 4.6, 5.5, 8, 0.8).teeth(0xffe0c0, -7, 7, 13.5, -4, 6, 0.6);
      const d = (b.t * 0.7) % 1; b.line(0xb7ee2c, 2, [-6, 12, -6, 15 + d * 7]).dot(0xb7ee2c, -6, 15.5 + d * 7, 1.9);
    });
  },
};

/** A geode split open: a rough black shell, and the blaze of amethyst that was inside it all along. */
export const crystalMaster: MasterLook = {
  hands: [0xd07bff, 0x2c2636, 0xff8df0], eye: 0xffffff, pupil: 0x3c0b66,
  under(b) {
    b.ground(44);
    const A = [0x5b1fa8, 0xa65cff, 0xf0d8ff] as const, B = [0xa01f8f, 0xff6fd8, 0xffe2f8] as const, C = [0x1f5fa8, 0x62d0ff, 0xeaffff] as const;
    for (const [x, a, l, w, c] of [[-9, -2.75, 31, 5, C], [9, -0.4, 31, 5, C], [-9, -2.35, 41, 6.4, B], [9, -0.8, 39, 6.4, A], [-5, -1.95, 45, 7, A], [6, -1.2, 47, 7, B], [0, -1.56, 41, 7.4, C], [-12, 2.8, 25, 4.5, A], [12, 0.3, 26, 4.5, B]] as const) b.shard(c, x, -3, a, l, w);
  },
  body(b) {
    b.blob(0x131018, 0, 0, 24.5, 24.5, 15, 0.1, 8).blob(0x332c3f, -0.6, -0.8, 22, 22, 15, 0.1, 8);
    for (let i = 0; i < 9; i++) { const a = i * 0.72; b.poly(i % 2 ? 0x4b4259 : 0x221d2b, [Math.cos(a) * 22, Math.sin(a) * 22, Math.cos(a + 0.5) * 21, Math.sin(a + 0.5) * 21, Math.cos(a + 0.2) * 16, Math.sin(a + 0.2) * 16]); }
    const hole = [-17, -8, -9, -14, -2, -11, 6, -15, 14, -10, 18, -2, 13, 6, 15, 12, 6, 16, -2, 13, -9, 17, -13, 8, -18, 3];
    b.poly(0xf6ecff, hole).push(0, 0.3, 0, 0.9).poly(0x8a3fe0, hole).pop().push(0, 0.6, 0, 0.74).poly(0xc07cff, hole).pop().push(0, 2, 0, 0.5).poly(0xffc8ff, hole, 1, 0.6 + 0.25 * b.wave(2)).pop();
  },
  over(b) {
    const A = [0x6a24b8, 0xc992ff, 0xffffff] as const, B = [0xb02f9d, 0xff9be6, 0xffffff] as const;
    for (const [x, y, a, l, c] of [[-13, 13, -1.2, 10, A], [-7, 16, -1.5, 9, B], [0, 14.5, -1.6, 10, A], [7, 16, -1.7, 9, B], [13, 11, -2.1, 10, A], [-15, -9, 0.75, 7, B], [14, -10, 2.4, 7, A], [0, -12, P / 2, 6, B]] as const) b.shard(c, x, y, a, l, 2.5);
    const f = (b.t * 0.6) % 1, i = Math.floor(b.t * 0.6) % 4, [x, y] = [[-16, -33], [17, -32], [2, -38], [-27, -14]][i], r = Math.sin(f * P) * 7;
    b.line(0xffffff, 1.3, [x - r, y, x + r, y]).line(0xffffff, 1.3, [x, y - r, x, y + r]);
  },
};

/** The Corpse Prince: a bare skull in a tall bent crown and a collar of grave cloth, violet fire for eyes. */
export const soulMaster: MasterLook = {
  hands: [0xb56bff, 0xe6dfcf, 0x8a3ff0], ownEyes: true,
  under(b) {
    b.ground(46);
    for (let i = 0; i < 9; i++) { const x = -20 + i * 5; b.leaf(0x7a2fe0, x, 14, -P / 2 + (i - 4) * 0.13, 40 + b.wave(5, i * 1.9) * 6 - Math.abs(i - 4) * 3, 6, b.wave(3, i) * 0.4, 1, 0.4); }
    b.both((s) => b.poly(0x150a24, [4, 20, 20, 16, 31, -4, 30, -22, 19, -12, 10, -6], s).poly(0x56189e, [8, 16, 19, 12, 27, -4, 27.6, -16, 19, -7], s).line(0xc9a24a, 1.5, [30, -22, 31, -4, 20, 16], s));
    const hem: number[] = [-20, 8]; for (let i = 0; i <= 8; i++) hem.push(-24 + i * 6, (i % 2 ? 26 : 35) + b.wave(3, i) * 1.5); b.poly(0x1c0d33, [...hem, 20, 8]);
  },
  body(b) {
    b.dot(0x150a24, 0, 0, 23);
    b.face(() => {
      b.poly(0x8f8672, [-17, -12, -9, -20, 9, -20, 17, -12, 18, 0, 12, 7, 10, 17, -10, 17, -12, 7, -18, 0]).poly(0xe9e2d0, [-15, -12, -8, -18, 8, -18, 15, -12, 16, -1, 10, 6, 8.6, 15, -8.6, 15, -10, 6, -16, -1]).poly(0xfffdf2, [-11, -14, -6, -17, 4, -17, -2, -11, -10, -9]);
      b.line(0x6a624f, 1.1, [9, -18, 6, -13, 9, -11, 7, -8]);
      b.both((s) => b.poly(0x1a0b2c, [2.4, -4, 7, -8, 13, -6.6, 13, 1, 8, 3.6, 3, 1.4], s));
      b.poly(0x1a0b2c, [0, 2.6, 2.4, 7, 0, 6, -2.4, 7]);
      b.poly(0x1a0b2c, [-8, 9, 8, 9, 7, 14, -7, 14]); for (let i = -3; i <= 3; i++) b.poly(0xe9e2d0, [i * 2.2 - 0.85, 9, i * 2.2 + 0.85, 9, i * 2.2 + 0.7, 11.2, i * 2.2 - 0.7, 11.2]).poly(0xd6ccb4, [i * 2.1 - 0.8, 12, i * 2.1 + 0.8, 12, i * 2.1 + 0.7, 14.4, i * 2.1 - 0.7, 14.4]);
    });
  },
  over(b) {
    b.face(() => {
      b.both((s) => { const x = 8 * s + b.fx * 0.4, y = -2.4 + Math.sin(b.look) * 0.8; b.leaf(0x9a4dff, x, y + 2.5, -P / 2, 15 + b.wave(9, s) * 2, 4.4, s * 0.4, 1, 0.8).leaf(0xe5c8ff, x, y + 2, -P / 2, 9, 2.4, s * 0.3).dot(0xffffff, x, y, 1.5); });
      b.push(3, -17, 0.16);
      b.poly(0x5c4310, [-15, 2, -18, -15, -10, -8, -7, -20, 0, -9, 7, -22, 9, -8, 17, -14, 14, 2]).poly(0xc9a24a, [-13, 0, -15.4, -10, -9, -5, -6.6, -15, 0, -6, 6.4, -17, 8.4, -5, 14.6, -9.6, 12.4, 0]).poly(0xf6dc8a, [-13, 0, -14, -5, -3, -3, -3, 0]);
      b.poly(0x8a3ff0, [0, -5, 2.6, -2, 0, 1, -2.6, -2]).dot(0xe5c8ff, -0.7, -2.8, 0.8).pop();
    });
  },
};

/** A headhunter inside the wolf he killed: its jaws for a hood, its fur for a mantle, ash and blood on his face. */
export const huntMaster: MasterLook = {
  hands: [0xff4a1f, 0x2a211c, 0xe8dcc0], eye: 0xff6a2a, pupil: 0x1a0502,
  under(b) {
    b.ground(48);
    b.both((s) => b.line(0x5a4630, 2.2, [-4, 14, 24, -30], s).poly(0xe8dcc0, [22, -27, 27, -38, 27, -28], s).line(0xc23a1c, 1.6, [20, -24, 23, -22], s));
    for (const [c, l] of [[0x15110f, 19], [0x3d342e, 14], [0x6e6157, 8]] as const) for (let i = 0; i < 15; i++) { const a = -0.25 + (i / 14) * (P + 0.5); b.leaf(c, Math.cos(a) * 15, 1 + Math.sin(a) * 13, a + b.wave(2, i) * 0.07, l + (i % 3) * 2.4, 5, 0.3); }
  },
  body(b) {
    b.orb([0x1d0d08, 0x4a2013, 0x7a3319, 0xb0552a]);
    b.face(() => { b.both((s) => b.poly(0xe8dcc0, [3, -10, 14, -9, 13, 2, 8, 4, 3, 0], s, 0.9).poly(0x140806, [3.6, -7, 12, -8, 11.6, 0, 6, 1.4], s).line(0xc22212, 2, [9, 5, 11, 14], s).line(0xc22212, 1.6, [13, 3, 15, 10], s)); b.line(0xe8dcc0, 1.4, [-6, 9, 6, 9]); for (let i = -2; i <= 2; i++) b.line(0xe8dcc0, 1.3, [i * 2.6, 7, i * 2.6, 11.4]); });
  },
  over(b) {
    const w = b.side;
    b.push(b.fx * 0.8, -16 + b.fy * 0.4);
    b.both((s) => b.poly(0x15110f, [8, -6, 19, -21, 20, 0], s).poly(0x6b2a22, [12, -6, 17.6, -15, 17.4, -2], s));
    b.poly(0x15110f, [-22, 12, -20, -2, -11, -12, 0, -15, 11, -12, 20, -2, 22, 12, 16, 6, 8, 4, 0, 6, -8, 4, -16, 6]).poly(0x463b34, [-18, 3, -16, -3, -9, -10, 0, -12.6, 9, -10, 16, -3, 18, 3, 8, 1, 0, 3, -8, 1]).poly(0x7b6d62, [-5, -11, 5, -11, 6, 0, 0, 3, -6, 0]);
    b.both((s) => b.poly(0x0c0908, [5, -6, 13, -5, 11, -1.4, 6, -2], s).dot(0xff3b1a, 9 * s, -3.8, 1.8).dot(0xffc08a, 9 * s + w * 0.4, -4, 0.7));
    b.ell(0x0c0908, w, 1.6, 7, 4); b.pop();
    for (const [x, l] of [[-14, 9], [-9.5, 6], [9.5, 6], [14, 9]]) b.horn(0xf4ecd6, x + b.fx * 0.8, -11.5 + b.fy * 0.4, P / 2, l, 1.9, x < 0 ? -0.3 : 0.3);
  },
};

/** Time itself, out of its case: a cracked dial for a face, wheels turning in the break, clock hands for wings. */
export const timeMaster: MasterLook = {
  hands: [0xffd76a, 0xa8742a, 0xfff2c8], eye: 0x1c1408, pupil: 0xffd76a,
  under(b) {
    b.ground(44);
    const cog = (x: number, y: number, r: number, n: number, c: number, c2: number, sp: number): void => { const p: number[] = []; for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * TAU + b.t * sp, d = i % 4 < 2 ? r : r * 0.8; p.push(x + Math.cos(a) * d, y + Math.sin(a) * d); } b.poly(c, p).dot(c2, x, y, r * 0.6).dot(c, x, y, r * 0.24); };
    cog(-21, -12, 15, 10, 0x6b4518, 0xa8742a, 0.5); cog(23, 8, 13, 9, 0x8a5c20, 0x4a2f10, -0.6);
    b.both((s) => { for (let i = 0; i < 4; i++) { const a = -1.15 + i * 0.42 + b.wave(1.7) * 0.06 * (4 - i), l = 46 - i * 6; b.push(0, 0); b.line(0x1c1408, 4, [10 + Math.cos(a) * 4, Math.sin(a) * 4, 10 + Math.cos(a) * l, Math.sin(a) * l], s).line(0xffe39a, 1.9, [10, 0, 10 + Math.cos(a) * l, Math.sin(a) * l], s).leaf(0x1c1408, 10 + Math.cos(a) * (l - 17), Math.sin(a) * (l - 17), a, 20, 5, 0, s).leaf(0xf2b73a, 10 + Math.cos(a) * (l - 15), Math.sin(a) * (l - 15), a, 16, 3, 0, s).pop(); } });
  },
  body(b) {
    b.dot(0x3a240c, 0, 0, 23.6).dot(0xd99a34, 0, 0, 22.2).dot(0x6b4518, 0, 0, 19.6).dot(0xf6ead0, 0, 0, 18.6).ell(0xfffaf0, -4, -6, 20, 14, 0.7);
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; b.line(0x3a240c, i % 3 ? 1.1 : 2.4, [Math.cos(a) * 17.6, Math.sin(a) * 17.6, Math.cos(a) * (i % 3 ? 15.4 : 13.6), Math.sin(a) * (i % 3 ? 15.4 : 13.6)]); }
    b.poly(0x1c1408, [2, 8, 8, 5, 11, 9, 17, 8, 15, 15, 9, 17, 7, 13, 3, 14]); for (let i = 0; i < 6; i++) { const a = b.t * 1.4 + i * TAU / 6; b.line(0xd99a34, 2.4, [10, 11, 10 + Math.cos(a) * 4, 11 + Math.sin(a) * 3.4]); } b.dot(0xffe39a, 10, 11, 1.7);
    b.line(0x3a240c, 1.1, [2, 8, -2, 11, -6, 9, -11, 13]).line(0x3a240c, 1, [8, 5, 11, 0, 16, -2]).line(0x3a240c, 1, [7, 14, 4, 18]);
    for (const [sp, l, w] of [[0.35, 10, 2.4], [2.1, 15, 1.5]]) b.line(0x8a1f14, w, [0, 2, Math.sin(b.t * sp) * l, 2 - Math.cos(b.t * sp) * l], 1, 0.85);
    b.dot(0x3a240c, 0, 2, 2.2);
  },
};

/** A black hole with a stare. Light bends over its crown; worlds come apart in the disc. */
export const gravityMaster: MasterLook = {
  hands: [0xb07bff, 0x07030f, 0xffe9c4], ownEyes: true,
  under(b) {
    b.dot(0x3b1470, 0, 0, 36, 0.25).push(0, 3, -0.3);
    for (const [r, c, w] of [[42, 0x4a1a9c, 5], [38, 0x9b3df0, 5], [34, 0xff6ab8, 4], [30, 0xffd08a, 3.5], [27, 0xffffff, 2]] as const) b.arc(c, w, 0, 0, r, r * 0.27, P, TAU, 0.95);
    b.pop();
    for (const [r, c, w, a] of [[29, 0x9b3df0, 4, 0.5], [26.6, 0xff9ad0, 3, 0.8], [24.6, 0xfff0d0, 2.4, 1]]) b.arc(c, w, 0, 0, r, r, P * 0.98, P * 2.02, a);
  },
  body(b) { b.dot(0x000000, 0, 0, 23).arc(0xffe9c4, 1.6, 0, 0, 22.4, 22.4, 0, TAU, 0.95).arc(0x7b36e0, 3, 0, 0, 19, 19, P * 0.15, P * 0.85, 0.35); },
  over(b) {
    b.push(0, 3, -0.3);
    for (const [r, c, w] of [[42, 0x6a25c8, 5], [38, 0xb14dff, 5], [34, 0xff7ac0, 4.4], [30, 0xffd08a, 4], [27, 0xffffff, 2.6]] as const) b.arc(c, w, 0, 1, r, r * 0.27, 0, P, 0.96);
    for (let i = 0; i < 9; i++) { const a = (b.t * (1.3 + (i % 3) * 0.3) + i * 0.7) % TAU, r = 31 + (i % 4) * 3.6; if (Math.sin(a) > 0) b.line(0xffffff, 1.3, [Math.cos(a) * r, 1 + Math.sin(a) * r * 0.27, Math.cos(a - 0.22) * r, 1 + Math.sin(a - 0.22) * r * 0.27], 1, 0.85); }
    b.pop();
    b.both((s) => b.face(() => b.ember(0xd9b8ff, 0xffffff, s, 7.6, -6, 12, 5.6, -0.3)));
    for (const [r, o, z, c, c2] of [[35, 0, 5, 0x2f6a8c, 0x8fd0e0], [40, 2.4, 3.6, 0x8c3a2a, 0xe89a6a], [37, 4.3, 2.8, 0x6a6478, 0xc8c0d8]] as const) { const a = b.t * 0.5 + o, x = Math.cos(a) * r, y = -4 + Math.sin(a) * r * 0.75; if (Math.abs(x) < 20 && Math.abs(y) < 22) continue; b.blob(c, x, y, z, z, 8, 0.22, z).ell(c2, x - z * 0.25, y - z * 0.3, z, z * 0.7); for (let j = 1; j < 4; j++) b.dot(c2, x - x * 0.07 * j + grain(j, z) * 3, y - y * 0.07 * j, 1.1 - j * 0.2); }
  },
};

/** The bull at the end of the thread: a golden minotaur with the storm standing between his horns. */
export const electricityMaster: MasterLook = {
  hands: [0xfff06a, 0xb8801a, 0xfff6c0], ownEyes: true,
  under(b) {
    b.ground(48);
    for (let i = 0; i < 9; i++) b.poly(i % 2 ? 0x7a4c0e : 0xc98f22, [-19 + i * 4.3, 15, -15 + i * 4.3, 15, -14.4 + i * 4.3 + b.wave(3, i) * 0.6, 30 - Math.abs(i - 4), -19 + i * 4.3, 30 - Math.abs(i - 4)]);
    for (let i = 0; i < 11; i++) { const a = -P * 0.95 + (i / 10) * P * 0.9; b.leaf(0x3a1c08, Math.cos(a) * 17, Math.sin(a) * 17, a, 13 + b.wave(6, i) * 1.5, 5, 0.3).leaf(0xffe24a, Math.cos(a) * 17, Math.sin(a) * 17, a, 8 + b.wave(6, i) * 1.5, 2, 0.3); }
  },
  body(b) { b.orb([0x3a1c08, 0x8a5812, 0xd09a28, 0xffd75a], 23); b.bolt(0xffef6a, 1, -18, 9, 17, 14, 1, 4); },
  over(b) {
    b.both((s) => {
      b.horn(0x3a1c08, 12, -13, -0.25, 47, 9, -1.75, s).horn(0xfff0c8, 13, -13.4, -0.25, 44, 7, -1.75, s).horn(0xd8a63a, 13, -13, -0.25, 15, 7.4, -0.35, s);
      b.leaf(0x8a5812, 16, -7, 0.35, 15, 4.6, 0.3, s).leaf(0xffb08a, 17, -7, 0.35, 11, 2, 0.3, s);
    });
    b.bolt(0xffef3a, 1.5, -31, -40, 31, -40, 3, 6); b.bolt(0xffd000, 1, -29, -36, 29, -38, 5, 8, 0.7);
    b.face(() => {
      b.poly(0x3a1c08, [-15, -17, 15, -17, 17, -6, 11, 4, 12, 13, 6, 18, -6, 18, -12, 13, -11, 4, -17, -6]).poly(0xe2ab30, [-13, -15, 13, -15, 15, -6, 9, 4, 9, 9, -9, 9, -9, 4, -15, -6]).poly(0xffe68a, [-4, -15, 4, -15, 3.4, 6, -3.4, 6]).poly(0xa86f16, [-10, 7, 10, 7, 10, 13, 5, 16, -5, 16, -10, 13]);
      b.both((s) => { b.poly(0x2a1204, [3.6, -3, 12.6, -8, 13, -3, 7, 0.4], s).poly(0xfffbd0, [5.4, -2.9, 11.6, -6, 11.6, -3.6, 7.2, -1], s); b.ell(0x2a1204, 5 * s, 10.5, 4.4, 3); const d = (b.t * 0.8 + (s > 0 ? 0.5 : 0)) % 1; b.dot(0xfff6c0, (6 + d * 10) * s, 11 + d * 4, 1.5 + d * 3, 0.5 * (1 - d)); });
      b.arc(0xffffff, 2.2, 0, 15.5, 4.4, 4.6, P * 0.05, P * 0.95).arc(0xd8a63a, 1, 0, 15.5, 4.4, 4.6, P * 0.05, P * 0.95);
      b.poly(0xffef6a, [1, -15, -2.6, -9, 0.4, -9, -1, -4, 3.4, -10.5, 0.6, -10.5, 3, -15]);
    });
  },
};

/** Test Subject Zero: stitched, swollen and plumbed in, with the brain let out for air. */
export const venomMaster: MasterLook = {
  hands: [0xa8ff2a, 0x5b6a4a, 0xc79ad6], eye: 0xfff7c0, pupil: 0x8a0f0f,
  under(b) {
    b.ground(48);
    b.both((s) => {
      b.poly(0x23282a, [13, -24, 28, -24, 28, 11, 13, 11], s).poly(0x0f3310, [15, -20, 26, -20, 26, 8, 15, 8], s).poly(0x7be01e, [15, -11 + b.wave(2, s) * 1.5, 26, -11 - b.wave(2, s) * 1.5, 26, 8, 15, 8], s);
      for (let i = 0; i < 3; i++) { const u = (b.t * 0.5 + i / 3) % 1; b.dot(0xe2ffa0, (18 + i * 3) * s, 7 - u * 16, 1.4, 0.9); }
      b.line(0xffffff, 1.5, [17, -18, 17, 5], s, 0.5).poly(0x8f9a9a, [12, -27, 29, -27, 29, -22, 12, -22], s).line(0x15181a, 4.4, [22, 10, 25, 20, 14, 19], s).line(0x6fae2a, 1.6, [22, 10, 25, 20, 14, 19], s);
    });
  },
  body(b) {
    b.blob(0x232b1c, 0, 1, 25, 24, 14, 0.09, 6).blob(0x5f7048, 0, 1, 22.6, 21.6, 14, 0.09, 6).ell(0x8b9c62, -4, 4, 26, 22, 0.8).ell(0x8f5c8c, 12, 7, 15, 13, 0.75);
    b.line(0x2a1a2a, 1.5, [3, -14, 5, -4, 2, 4, 6, 12, 3, 20]); for (let i = 0; i < 6; i++) b.line(0x2a1a2a, 1.3, [0.4 + (i % 2) * 2, -11 + i * 5.6, 7 + (i % 2), -12 + i * 5.6]);
    for (const s of [-1, 1]) b.line(0xa8ff2a, 1.3, [21, 2, 15, 5, 14, 11, 9, 14], s, 0.6 + 0.35 * b.wave(3, s));
  },
  over(b) {
    b.face(() => {
      const p = 1 + b.wave(3.4) * 0.04;
      b.ell(0x4a1030, 0, -17, 33, 21 * p).ell(0xe887a8, 0, -18, 30, 18 * p);
      for (let i = -3; i <= 3; i++) b.arc(0x9c3a68, 1.5, i * 4, -18 + (i % 2) * 3, 3.2, 3.6, i % 2 ? 0 : P, i % 2 ? P : TAU); b.line(0x9c3a68, 1.8, [0, -27 * p, 0.6, -18, -0.5, -10]);
      b.poly(0x798080, [-17, -12, 17, -12, 18, -8, -18, -8]).poly(0xc2caca, [-17, -12, 17, -12, 17, -10.6, -17, -10.6]); b.both((s) => b.dot(0x3a4040, 13 * s, -10, 1.5));
      b.dot(0x232b1c, 15.5, 3.5, 3.8).dot(0xfff7c0, 15.5, 3.5, 2.7).dot(0x8a0f0f, 15.8, 3.7, 1.2).dot(0x232b1c, -15, 1.5, 2.8).dot(0xa8ff2a, -15, 1.5, 1.8);
      b.poly(0x15181a, [-8, 2.5, 8, 2.5, 10, 9, 6, 16, -6, 16, -10, 9]).poly(0x3b4345, [-6, 4, 6, 4, 8, 9, 4.6, 14, -4.6, 14, -8, 9]); for (let i = -1; i <= 1; i++) b.line(0xa8ff2a, 1.4, [i * 3, 6.5, i * 3, 11.5]);
      b.both((s) => b.push(11 * s, 11.5, s * 0.5).ell(0x15181a, 0, 0, 11, 9).ell(0x6f7b7d, 0, -0.6, 8.6, 6.4).ell(0x15181a, 0, -0.6, 4.6, 3.4).pop());
    });
  },
};

/** The weaver at the middle of every outcome: a black and emerald spider strung with gold thread. */
export const fateMaster: MasterLook = {
  hands: [0xffd75a, 0x08211c, 0xffe9a0], eye: 0xffe27a, pupil: 0x3a0610,
  under(b) {
    b.ground(60);
    b.both((s) => {
      for (let i = 0; i < 4; i++) {
        const lift = b.wave(3, i * 1.6 + s) * 2.5, kx = 27 + [1, 7, 7, 0][i], ky = [-29, -18, 0, 12][i] + lift, ex = 30 + [5, 15, 16, 7][i], ey = [-15, 5, 20, 31][i] + lift * 0.3;
        b.line(0x04110f, 5, [12, -5 + i * 5, kx, ky, ex, ey], s).line(0x1a7a62, 2.2, [12, -6 + i * 5, kx, ky - 1, ex, ey], s).dot(0xffd75a, kx * s, ky, 2.3).horn(0xffd75a, ex, ey, 0.9, 5, 1.6, 0, s);
      }
    });
    b.blob(0x04110f, 0, 16, 18, 16, 16, 0.04, 2).ell(0x0f5a48, 0, 16, 28, 25).push(0, 24).both((s) => b.leaf(0xffd75a, 0, 0, -0.9, 9, 3.6, 0, s).leaf(0xffd75a, 0, 0, 0.8, 9, 3.6, 0, s)).pop();
  },
  body(b) {
    b.orb([0x03100e, 0x0b352c, 0x12594a, 0x1f8a6e], 22.8);
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.39; b.line(0xffd75a, 1, [0, 3, Math.cos(a) * 21, 3 + Math.sin(a) * 18], 1, 0.55); }
    for (const r of [8, 14, 19.5]) { const p: number[] = []; for (let i = 0; i <= 16; i++) { const a = i * TAU / 16 + 0.39, d = i % 2 ? r * 0.84 : r; p.push(Math.cos(a) * d, 3 + Math.sin(a) * d * 0.88); } b.line(0xffd75a, 1, p, 1, 0.6); }
  },
  over(b) {
    b.face(() => {
      b.glare(0x04110f, 0, 4);
      for (const [x, y, r] of [[3.4, -13, 2.4], [9.5, -14.5, 2.9], [15, -10.5, 1.9]]) b.both((s) => b.dot(0x04110f, x * s, y, r + 1).dot(0xff3d5a, x * s, y, r).dot(0xffd0d6, x * s - 0.7, y - 0.8, r * 0.35));
      b.both((s) => b.horn(0x04110f, 3, 5, 0.75, 17, 4.4, 1.5, s).horn(0xffd75a, 3.6, 5.4, 0.75, 14, 2.3, 1.5, s));
    });
    // The thread it is spinning, hung with what it has caught.
    for (const [x, l, r] of [[-25, 20, 0.2], [25, 14, -0.2]]) { const sw = b.wave(1.5, x) * 3; b.line(0xffe9a0, 1, [x, 12, x + sw, 12 + l]).push(x + sw, 17 + l, r + sw * 0.04).poly(0x04110f, [-5, -6.5, 5, -6.5, 5, 6.5, -5, 6.5]).poly(0xf7efd8, [-4, -5.5, 4, -5.5, 4, 5.5, -4, 5.5]).poly(x < 0 ? 0xc22040 : 0x0b352c, [0, -3.4, 2.4, 0, 0, 3.4, -2.4, 0]).pop(); }
  },
};

/** The Phantom at his organ: half a white mask, a cape lined in red, brass pipes that rise with the music. */
export const soundMaster: MasterLook = {
  hands: [0xff2f4e, 0xf2eee6, 0xffffff], eye: 0xfff2d8, pupil: 0x50040f,
  under(b) {
    b.ground(48);
    const H = [20, 29, 37, 43, 37, 29, 20];
    H.forEach((h, i) => { const x = -24 + i * 8, l = h + b.wave(5 + b.k * 6, i * 1.1) * (1.2 + b.k * 4); b.poly(0x4a2c08, [x - 4, 8, x - 4, -l, x + 4, -l, x + 4, 8]).poly(0xcf9a35, [x - 2.9, 8, x - 2.9, -l + 1, x + 2.9, -l + 1, x + 2.9, 8]).poly(0xffe7a2, [x - 1.9, 8, x - 1.9, -l + 1, x - 0.5, -l + 1, x - 0.5, 8]).ell(0x1c0f03, x, -l, 6, 2.6).poly(0x1c0f03, [x - 2, -l + 9, x + 2, -l + 9, x, -l + 14]); });
    const sw = b.wave(2) * 2; b.poly(0x0a0507, [-17, -10, -33 + sw, 31, -20 + sw, 27, -9 + sw, 34, 0 + sw, 28, 9 + sw, 34, 20 + sw, 27, 33 + sw, 31, 17, -10]).poly(0xa30f28, [-14, -4, -26 + sw, 25, -17 + sw, 22, -9 + sw, 28, 0 + sw, 23, 9 + sw, 28, 17 + sw, 22, 26 + sw, 25, 14, -4]);
  },
  body(b) {
    b.orb([0x0a0507, 0x241318, 0x3a1c24, 0x6a2c38], 22.6);
    b.poly(0xf7f2e8, [-7, 8, 7, 8, 4, 22, -4, 22]).both((s) => b.poly(0x0a0507, [7, 7, 20, 7, 12, 21, 4, 22], s).poly(0xc4142f, [0, 12, 8, 8.6, 8, 15.4], s)); b.dot(0xff6a80, 0, 12, 2);
  },
  over(b) {
    b.face(() => {
      const s = -b.side;
      b.poly(0xb7b0a6, [0, -17, 12, -16, 19, -8, 17, 3, 9, 9.5, 3, 6, 1, 1], s).poly(0xffffff, [1, -16, 11, -15, 17, -8, 15, 2, 8.6, 8, 3.6, 5, 2, 0], s);
      b.poly(0x12070a, [3.2, -4, 8, -8.6, 13.6, -6, 11.6, -0.6, 6, 0], s).dot(0xff2f4e, 8.2 * s + b.fx * 0.4, -4, 2.3).dot(0xffffff, 8.2 * s + b.fx * 0.4, -4.4, 0.8).line(0xb7b0a6, 1, [6, -11, 13, -12], s).line(0xb7b0a6, 1, [5, 3, 9, 5], s);
      b.both((q) => b.line(0x0a0507, 2, [4, -9.4, 13, -12.4], q)); b.line(0x12070a, 1.5, [-2, 7, 3, 7.4, 8, 5], -s);
    });
    b.leaf(0x0a0507, -b.side * 15, -12, b.side > 0 ? -0.75 : -P + 0.75, 35, 9, b.side * 0.95).leaf(0x50303a, -b.side * 12, -15, b.side > 0 ? -0.6 : -P + 0.6, 26, 2.6, b.side * 0.9).both((s) => b.leaf(0x0a0507, 15, -14, 1.35, 15, 4.4, 0.3, s));
  },
};

/** A knight of the sun: white enamel, one burning slit, and blades of daylight streaming out behind at speed. */
export const lightMaster: MasterLook = {
  hands: [0xfff4b0, 0xffffff, 0xffc12e], ownEyes: true,
  under(b) {
    b.ground(40).dot(0xfff0a0, 0, 0, 33, 0.25);
    const back = b.look + P;
    for (let i = -3; i <= 3; i++) for (const [c, k] of [[0xff9d1c, 1], [0xffe45c, 0.82], [0xffffff, 0.55]] as const) { const a = back + i * (0.42 - b.k * 0.2); b.leaf(c, Math.cos(a) * 10, Math.sin(a) * 10, a, (38 + b.k * 22 - Math.abs(i) * 4 + b.wave(9, i * 2) * 2) * k, 6 * k, i * 0.1); }
  },
  body(b) {
    b.orb([0xb07a12, 0xf0e4c4, 0xffffff, 0xffffff], 23).both((s) => b.poly(0xe8a91e, [0, 21, 7, 8, 21, 3, 22, 8, 12, 18], s).poly(0xffe08a, [0, 18, 7, 10, 17, 7, 10, 15], s));
    b.poly(0xff8a1c, [0, 9, 3.6, 14, 0, 19, -3.6, 14]).dot(0xffffff, 0, 13.5, 1.5);
  },
  over(b) {
    const s = -b.side;
    for (let i = 0; i < 5; i++) { const a = -P / 2 + s * (0.35 + i * 0.28 + b.k * 0.2); b.leaf(0xe86a12, -s * 5 + s * i * 3, -17 + i * 0.6, a, 29 - i * 2 + b.k * 10, 5, s * (0.7 + b.k * 0.4) + b.wave(6, i) * 0.12).leaf(0xffd23e, -s * 5 + s * i * 3, -17 + i * 0.6, a, 21 - i * 2 + b.k * 8, 2.8, s * 0.7 + b.wave(6, i) * 0.12); }
    b.face(() => {
      b.poly(0x9a6a10, [-19, -7, -12, -18, 0, -22, 12, -18, 19, -7, 16, 6, 6, 9, 0, 16, -6, 9, -16, 6]).poly(0xffffff, [-17, -7, -11, -16, 0, -19.6, 11, -16, 17, -7, 14, 4.6, 5, 7.4, 0, 13, -5, 7.4, -14, 4.6]).poly(0xdfe3ee, [0, -19.6, 11, -16, 17, -7, 14, 4.6, 5, 7.4, 0, 13]);
      b.poly(0x2a1a04, [-15, -8, 0, -4.4, 15, -8, 14, -2.6, 0, 1, -14, -2.6]).poly(0xffb52e, [-13.6, -6.6, 0, -3, 13.6, -6.6, 13, -3.6, 0, -0.2, -13, -3.6], 1, 0.85);
      const e = b.fx * 2.6; b.dot(0xfff4b0, e, -3, 6, 0.4).ell(0xffffff, e, -3, 9, 3.4);
      b.poly(0xe8a91e, [-1.5, -21, 1.5, -21, 1.3, -6, -1.3, -6]); b.both((q) => { b.poly(0xe8a91e, [15, -8, 29, -19, 22, -5, 16, 0], q).poly(0xffe9a8, [16, -8, 26, -16, 21, -6], q); for (let i = 0; i < 3; i++) b.line(0x9a6a10, 1, [5 + i * 3, 2.6 - i * 0.6, 5 + i * 3, 5.6 - i * 0.6], q); });
    });
  },
};
