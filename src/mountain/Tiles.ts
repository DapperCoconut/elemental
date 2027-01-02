import { hash } from '../boss/venom/VenomShapes';
import { AIR, COLS, MAP, ROWS, TILE, height, tileAt } from './Map';
import { blend, once, type Pen } from './Pixels';

/** The mountain in sixteen-pixel tiles. Everything that does not move is painted onto one long picture, once. */
const px = (c: Pen, x: number, y: number, w: number, h: number, col: string): void => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
/** How far the grass has turned, at a row. */
const pinkAt = (r: number): number => Math.max(0, Math.min(1, (height(r) - 0.56) / 0.3));
export const grass = (r: number): { base: string; dark: string; lit: string } => { const k = pinkAt(r); return { base: blend('#6cc24a', '#f0a4bc', k, 12), dark: blend('#46983c', '#d2789c', k, 12), lit: blend('#a4e06a', '#ffd0dc', k, 12) }; };
export const skyAt = (h: number): [string, string] => [blend('#6ab8f0', '#f0a0c0', Math.max(0, h * 1.5 - 0.5), 12), blend('#d8f4ff', '#ffe8dc', Math.max(0, h * 1.5 - 0.5), 12)];

export const pineTile = (): HTMLCanvasElement => once('t:pine', 18, 28, (c) => { px(c, 7, 23, 4, 5, '#5a3820'); px(c, 7, 23, 1, 5, '#3c2414'); for (const [y, w] of [[0, 2], [2, 4], [4, 6], [6, 8], [8, 6], [10, 10], [12, 12], [14, 10], [16, 14], [18, 16], [20, 18], [22, 16]]) { px(c, 9 - w / 2, y, w, 3, '#14503a'); px(c, 9 - w / 2 + 1, y, Math.max(1, w - 4), 2, '#2c8a4c'); px(c, 9 - w / 2 + 1, y, Math.max(1, Math.floor(w / 3)), 1, '#74c860'); } });
export const cherryTile = (): HTMLCanvasElement => once('t:cherry', 20, 28, (c) => { px(c, 8, 18, 4, 10, '#5c3040'); px(c, 8, 18, 1, 10, '#3a1c2c'); px(c, 5, 16, 3, 2, '#5c3040'); px(c, 12, 15, 3, 2, '#5c3040'); const rows = [[6, 8], [3, 14], [1, 18], [0, 20], [0, 20], [1, 19], [2, 16], [4, 12]]; rows.forEach(([x, w], i) => { px(c, x, i * 2.4, w, 3, '#c05c88'); px(c, x + 1, i * 2.4, w - 3, 2, '#f096b8'); }); for (let i = 0; i < 20; i++) px(c, 2 + hash(i) * 14, 1 + hash(i * 3) * 14, 2, 1, i % 3 ? '#ffc8dc' : '#fff0f4'); for (let i = 0; i < 9; i++) px(c, 3 + hash(i * 5) * 14, 8 + hash(i * 7) * 9, 2, 1, '#a04470'); });

export function paintMap(): HTMLCanvasElement {
  return once('t:map', COLS * TILE, ROWS * TILE, (c) => {
    for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
      const t = tileAt(q, r), x = q * TILE, y = r * TILE, g = grass(r), s = q * 7.3 + r * 13.1; if (t === AIR || t === '~') continue;
      const turf = (): void => { px(c, x, y, 16, 16, g.base); for (let i = 0; i < 4; i++) { const a = x + Math.floor(hash(s + i) * 14), b = y + Math.floor(hash(s + i * 3) * 13); px(c, a, b + 1, 1, 2, g.dark); px(c, a + 1, b, 1, 2, i % 2 ? g.dark : g.lit); } }, stone = (a = '#b8bcc8', b = '#8c90a4', l = '#dce0ea'): void => { px(c, x, y, 16, 16, a); px(c, x, y + 15, 16, 1, b); px(c, x + 15, y, 1, 16, b); px(c, x, y, 15, 1, l); px(c, x + 3 + Math.floor(hash(s) * 8), y + 4 + Math.floor(hash(s + 1) * 7), 3, 1, b); };
      switch (t) {
        case '#': { px(c, x, y, 16, 16, '#7c6a68'); px(c, x, y, 16, 3, g.dark); px(c, x, y, 16, 2, g.base); for (let i = 0; i < 4; i++) { const a = Math.floor(hash(s + i) * 11), b = 4 + Math.floor(hash(s + i * 5) * 9); px(c, x + a, y + b, 5, 2, '#a09088'); px(c, x + a, y + b + 2, 5, 1, '#544650'); } break; }
        case 's': { for (let i = 0; i < 4; i++) { px(c, x, y + i * 4, 16, 2, '#dce0ea'); px(c, x, y + i * 4 + 2, 16, 1, '#a8acbc'); px(c, x, y + i * 4 + 3, 16, 1, '#6c7088'); } break; }
        case 'v': { px(c, x, y, 16, 16, '#544650'); px(c, x + 2, y + 2, 12, 14, '#1c1828'); px(c, x + 4, y, 8, 2, '#a09088'); break; }
        case 'b': { px(c, x, y, 16, 16, '#6a4428'); for (let i = 0; i < 4; i++) { px(c, x, y + i * 4, 16, 3, '#b8824c'); px(c, x, y + i * 4, 16, 1, '#dcae74'); } px(c, x + 2, y, 1, 16, '#6a4428'); px(c, x + 13, y, 1, 16, '#6a4428'); break; }
        case '_': case 'w': case 'j': case '^': { if (t === '^') turf(); else stone(); break; }
        case 'x': break;
        case 'G': { turf(); break; }
        case '=': { px(c, x, y, 16, 16, '#e4cc94'); for (let i = 0; i < 3; i++) px(c, x + Math.floor(hash(s + i) * 13), y + Math.floor(hash(s + i * 7) * 14), 3, 1, i % 2 ? '#c8a86c' : '#f8ecc4'); for (const [dx, side] of [[-1, 0], [1, 14]]) if (!'=sb@Gx'.includes(tileAt(q + dx, r)) && !/\d/.test(tileAt(q + dx, r))) { px(c, x + side, y, 2, 16, g.dark); px(c, x + side + (side ? -1 : 2), y + Math.floor(hash(s) * 12), 1, 3, g.base); } break; }
        default: {
          if (/\d|@/.test(t)) { px(c, x, y, 16, 16, '#e4cc94'); break; }
          turf(); if (t === ',') for (let i = 0; i < 5; i++) { const a = x + 1 + i * 3, b = y + 4 + Math.floor(hash(s + i) * 6); px(c, a, b, 1, 6, g.dark); px(c, a + 1, b - 2, 1, 7, g.lit); px(c, a + 2, b + 1, 1, 5, g.dark); }
          if (t === 'f') for (let i = 0; i < 3; i++) { const a = x + 2 + Math.floor(hash(s + i) * 9), b = y + 2 + Math.floor(hash(s + i * 9) * 9), k = ['#fff8f0', '#ffd84a', '#ff88b8', '#b8a0ff'][Math.floor(hash(s + i * 2) * 4)]; px(c, a + 1, b, 1, 3, k); px(c, a, b + 1, 3, 1, k); px(c, a + 1, b + 1, 1, 1, '#f09020'); px(c, a + 1, b + 3, 1, 2, g.dark); }
          if (t === 'o') { px(c, x + 2, y + 4, 12, 11, '#4c5060'); px(c, x + 1, y + 7, 14, 7, '#4c5060'); px(c, x + 3, y + 4, 10, 8, '#9098a8'); px(c, x + 2, y + 7, 11, 5, '#9098a8'); px(c, x + 4, y + 5, 5, 2, '#d0d8e0'); px(c, x + 4, y + 3, 7, 2, g.base); }
        }
      }
      // Ground that ends in the air shows its side.
      if ('_wb=.s'.includes(t) || /\d/.test(t)) { if (tileAt(q, r + 1) === AIR) { px(c, x, y + 16, 16, 3, '#6c6478'); px(c, x, y + 19, 16, 4, '#4c4460'); px(c, x + 2 + Math.floor(hash(s) * 6), y + 23, 7, 4, '#4c4460'); } if (tileAt(q, r + 1) === '~') px(c, x, y + 16, 16, 3, '#4c6080'); }
    }
    // The trees stand over the row behind them.
    for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) { const t = MAP[r][q]; if (t === 'T') c.drawImage(pineTile(), q * TILE - 1, r * TILE - 12); if (t === 'C') c.drawImage(cherryTile(), q * TILE - 2, r * TILE - 12); }
  });
}

export const chest = (open: boolean): HTMLCanvasElement => once(`t:chest${open}`, 16, 16, (c) => { px(c, 1, 4, 14, 11, '#3a2010'); px(c, 2, 8, 12, 6, '#a86430'); px(c, 2, 8, 12, 1, '#d89850'); if (open) { px(c, 1, 1, 14, 5, '#3a2010'); px(c, 2, 2, 12, 3, '#7c4420'); px(c, 2, 6, 12, 2, '#1c1010'); } else { px(c, 2, 5, 12, 3, '#c07c3c'); px(c, 3, 5, 9, 1, '#f0b868'); px(c, 7, 7, 3, 4, '#f8d848'); px(c, 8, 9, 1, 1, '#3a2010'); } });
export const signPost = (): HTMLCanvasElement => once('t:sign', 16, 16, (c) => { px(c, 7, 9, 3, 7, '#5a3820'); px(c, 1, 2, 14, 9, '#3a2010'); px(c, 2, 3, 12, 7, '#c89858'); px(c, 2, 3, 12, 1, '#ecc888'); px(c, 4, 5, 8, 1, '#6a4428'); px(c, 4, 7, 6, 1, '#6a4428'); });
export const torii = (lit: boolean): HTMLCanvasElement => once(`t:torii${lit}`, 36, 32, (c) => { const a = lit ? '#e83c38' : '#a84848', b = lit ? '#8c1c28' : '#6a2c38', l = lit ? '#ff8c74' : '#c87870'; px(c, 5, 8, 5, 24, b); px(c, 6, 8, 3, 23, a); px(c, 26, 8, 5, 24, b); px(c, 27, 8, 3, 23, a); px(c, 4, 13, 28, 4, b); px(c, 4, 13, 28, 3, a); px(c, 0, 3, 36, 5, '#2c2030'); px(c, 1, 5, 34, 4, b); px(c, 1, 5, 34, 2, a); px(c, 1, 5, 34, 1, l); px(c, 0, 1, 3, 4, '#2c2030'); px(c, 33, 1, 3, 4, '#2c2030'); px(c, 16, 9, 4, 5, lit ? '#ffd84a' : '#6a5c50'); px(c, 5, 29, 5, 3, '#2c2030'); px(c, 26, 29, 5, 3, '#2c2030'); });
export const boulder = (turn: number): HTMLCanvasElement => once(`t:boulder${turn}`, 24, 24, (c) => { for (let y = 0; y < 24; y++) { const w = Math.round(Math.sqrt(Math.max(0, 144 - (y - 11.5) ** 2))); px(c, 12 - w, y, w * 2, 1, '#3c3844'); if (w > 2) px(c, 13 - w, y, w * 2 - 2, 1, y < 9 ? '#a8a0a4' : y < 16 ? '#8c848c' : '#6c6474'); } for (let i = 0; i < 6; i++) { const y = (Math.floor(hash(i) * 24) + turn * 6) % 24, x = 4 + Math.floor(hash(i * 5) * 13); if (Math.hypot(x - 12, y - 12) < 9) { px(c, x, y, 4, 2, '#544c58'); px(c, x, y - 1, 3, 1, '#c8c0c0'); } } });
