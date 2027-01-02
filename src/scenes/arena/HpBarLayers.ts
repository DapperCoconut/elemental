import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';

/**
 * Layers on the big top-of-screen health bar — the one place to customise it.
 *
 * The bar's own parts are the health fill and the blue shield (ArenaScene
 * owns those, and the gauge frames them). Everything else an element hangs on a fighter's health
 * is a layer here: add an entry to `HP_BAR_LAYERS` (or call `registerHpBarLayer` from a kit) and
 * the top bar draws it, clips it to the bar, makes room for it before the shield and appends its
 * label to the readout. Nothing in ArenaScene changes.
 *
 * The overhead bar (`combat/HealthBar.ts`) is drawn separately; mirror a new layer's colours there
 * if it should show over the fighter's head as well.
 */

/** Where a layer sits on the bar, left to right. */
export type HpBarPlace =
  /** Health that is gone for good, from the bar's right end inwards. Painted first, so anything else lies over it. */
  | 'lost'
  /** Part of your health: painted over the right end of the health fill (Atom's frail health). */
  | 'inside'
  /** A second pool counted with your health: rides right after the fill, before the shield (sap, gold, bloodsteel, tempered). */
  | 'pool'
  /** Temporary extra past the shield (weak hp). */
  | 'bonus';

export interface HpBarLayer {
  /** Unique; `registerHpBarLayer` replaces a layer with the same id. */
  id: string;
  place: HpBarPlace;
  /** How much hp the layer covers on this fighter right now; 0 (or less) hides it. */
  amount(f: Fighter): number;
  /**
   * Paint the layer's span. `x,y` is its top-left, `w,h` its size; `joined` is true when something
   * sits immediately to its left (draw a seam if you want one).
   */
  paint(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, joined: boolean): void;
  /** Readout suffix, e.g. `  💔12`. Omit for no label. */
  label?(amount: number): string;
}

/** Fill with a top highlight, an optional foot line and an optional left seam. */
function band(
  g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number,
  fill: number, top: number, seam: number | null, foot?: number,
): void {
  g.fillStyle(fill, 1).fillRect(x, y, w, h);
  g.fillStyle(top, 0.9).fillRect(x, y, w, Math.max(2, h * 0.12));
  if (foot !== undefined) g.fillStyle(foot, 1).fillRect(x, y + h - Math.max(1.5, h * 0.08), w, Math.max(1.5, h * 0.08));
  if (seam !== null) g.fillStyle(seam, 1).fillRect(x, y, 1.5, h);
}

export const HP_BAR_LAYERS: HpBarLayer[] = [
  {
    // Flint's Supreme Scorch: burned away, and nothing heals it. Charcoal, cracked with embers.
    id: 'scorched',
    place: 'lost',
    amount: (f) => f.scorchedHp,
    paint: (g, x, y, w, h) => {
      g.fillStyle(0x050302, 1).fillRect(x, y, w, h);
      g.fillStyle(0x241a16, 1).fillRect(x, y, w, Math.max(2, h * 0.14));
      let k = 0;
      for (let sx = x + 7; sx < x + w - 2; sx += 13, k++) {
        const mid = y + h * (k % 2 ? 0.38 : 0.62);
        g.lineStyle(1.4, 0x6a2410, 0.9);
        g.beginPath(); g.moveTo(sx, y + 1); g.lineTo(sx + 3, mid); g.lineTo(sx - 2, y + h - 1); g.strokePath();
        g.fillStyle(0xff5a14, 0.85).fillCircle(sx + 3, mid, 1.1);
      }
      g.fillStyle(0xff5a14, 1).fillRect(x, y, Math.min(w, 2), h);
      g.fillStyle(0xffb43a, 0.7).fillRect(x + 2, y, Math.min(Math.max(0, w - 2), 1.5), h);
    },
    label: (n) => `  🖤${Math.ceil(n)}`,
  },
  {
    // Atom's Muscle Tear: this much of the fighter's health takes extra damage. Blood red.
    id: 'atom-frail',
    place: 'inside',
    amount: (f) => f.atomFrailHp,
    paint: (g, x, y, w, h) => {
      band(g, x, y, w, h, 0x8a0010, 0xd8283c, 0x3a0006, 0x4a0008);
      // Torn-fibre hatching so it reads as damaged muscle, not just a colour.
      g.lineStyle(1, 0xd8283c, 0.45);
      for (let sx = x + 4; sx < x + w - 1; sx += 7) {
        g.beginPath(); g.moveTo(sx, y + h - 2); g.lineTo(Math.min(x + w - 1, sx + 4), y + 3); g.strokePath();
      }
    },
    label: (n) => `  💔${Math.ceil(n)}`,
  },
  {
    id: 'sap',
    place: 'pool',
    amount: (f) => f.sapHp,
    paint: (g, x, y, w, h, joined) => band(g, x, y, w, h, 0xd98a1c, 0xffe08a, joined ? 0x5a3206 : null),
    label: (n) => `  🍯${Math.ceil(n)}`,
  },
  {
    id: 'gold',
    place: 'pool',
    amount: (f) => f.goldHp,
    paint: (g, x, y, w, h, joined) => {
      band(g, x, y, w, h, 0xf0c33c, 0xfffbe6, null, 0xa8791e);
      g.fillStyle(0xa8791e, 1);
      for (let sx = x + (joined ? 0 : 8); sx < x + w - 0.5; sx += 8) g.fillRect(sx, y, 1, h);
    },
    label: (n) => `  🪙${Math.ceil(n)}`,
  },
  {
    // Metal's Bloodsteel: red plate, riveted.
    id: 'bloodsteel',
    place: 'pool',
    amount: (f) => f.bloodHp,
    paint: (g, x, y, w, h, joined) => {
      band(g, x, y, w, h, 0xa3122a, 0xff6a7e, joined ? 0x3a0008 : null, 0x3a0008);
      for (let sx = x + 14; sx < x + w - 2; sx += 14) {
        g.fillStyle(0x3a0008, 0.8).fillRect(sx, y, 1.2, h);
        g.fillStyle(0xffb3bd, 0.9).fillCircle(sx - 4, y + h * 0.5, 1.4);
      }
    },
    label: (n) => `  🩸${Math.ceil(n)}`,
  },
  {
    id: 'tempered',
    place: 'pool',
    amount: (f) => f.temperedHp,
    paint: (g, x, y, w, h, joined) => band(g, x, y, w, h, 0x7fd8d0, 0xeafffb, joined ? 0x1f5e5a : null, 0x2e8a86),
    label: (n) => `  🔷${Math.ceil(n)}`,
  },
  {
    // Ice's brittle health: healing parked for 30s. Shattered ice — a pale pane split into shards
    // by dark cracks, with a lit chip on every other shard.
    id: 'brittle',
    place: 'pool',
    amount: (f) => (f.brittleChunks.length > 0 ? f.brittleHp : 0),
    paint: (g, x, y, w, h, joined) => {
      band(g, x, y, w, h, 0x9fdcff, 0xf2fbff, joined ? 0x1d4f73 : null, 0x5aa6d6);
      g.lineStyle(1.2, 0x1d4f73, 0.85);
      let k = 0;
      for (let sx = x + 6; sx < x + w - 2; sx += 11, k++) {
        const mid = y + h * (k % 2 ? 0.35 : 0.6);
        g.beginPath(); g.moveTo(sx, y); g.lineTo(sx + 3, mid); g.lineTo(sx - 1, y + h); g.strokePath();
        g.beginPath(); g.moveTo(sx + 3, mid); g.lineTo(Math.min(x + w - 1, sx + 8), mid + (k % 2 ? 3 : -3)); g.strokePath();
        if (k % 2 === 0) g.fillStyle(0xffffff, 0.7).fillTriangle(sx + 4, y + 2, sx + 8, y + 2, sx + 5, y + h * 0.4);
      }
    },
    label: (n) => `  🧊${Math.ceil(n)}`,
  },
  {
    id: 'weak',
    place: 'bonus',
    amount: (f) => f.weakHp,
    paint: (g, x, y, w, h) => { g.fillStyle(0x999999, 0.85).fillRect(x, y, w, h); },
    label: (n) => `  ░${Math.ceil(n)}`,
  },
];

/** Add (or replace, by id) a layer at runtime — e.g. from a kit's constructor. */
export function registerHpBarLayer(layer: HpBarLayer): void {
  const i = HP_BAR_LAYERS.findIndex((l) => l.id === layer.id);
  if (i >= 0) HP_BAR_LAYERS[i] = layer;
  else HP_BAR_LAYERS.push(layer);
}

export interface HpBarFrame {
  g: Phaser.GameObjects.Graphics;
  f: Fighter;
  /** Left edge and vertical centre of the bar, its width and height. */
  left: number;
  cy: number;
  w: number;
  h: number;
  maxHp: number;
}

/**
 * Draw every layer of one place, starting at `start` (a 0–1 fraction of the bar). `inside` layers
 * (and `lost`, from the bar's end) stack leftwards from `start` and never pass the bar's left edge;
 * the others stack rightwards and stop at the bar's end. Returns the fraction where the place
 * ended (for `inside`, the leftmost point painted) and the labels of the layers it drew.
 */
export function drawHpBarLayers(frame: HpBarFrame, place: HpBarPlace, start: number): { end: number; labels: string } {
  const { g, f, left, cy, w, h, maxHp } = frame;
  const top = cy - h / 2;
  let cursor = start;
  let labels = '';
  for (const layer of HP_BAR_LAYERS) {
    if (layer.place !== place) continue;
    const amt = layer.amount(f);
    if (!(amt > 0)) continue;
    if (layer.label) labels += layer.label(amt);
    const room = place === 'inside' || place === 'lost' ? cursor : 1 - cursor;
    const r = Math.min(amt / maxHp, room);
    if (r <= 0) continue;
    const pw = w * r;
    if (pw < 0.5) continue;
    if (place === 'inside' || place === 'lost') {
      cursor -= r;
      layer.paint(g, left + w * cursor, top, pw, h, cursor > 0.001);
    } else {
      layer.paint(g, left + w * cursor, top, pw, h, cursor > 0.001);
      cursor += r;
    }
  }
  return { end: cursor, labels };
}
