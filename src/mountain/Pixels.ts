import Phaser from 'phaser';
import { findElementDef } from '../data/ElementRoster';
import { ElementPortrait } from '../ui/ElementPortrait';

/**
 * The small screen: 240×160 real pixels shown four times their size. Everything on it is painted into one canvas a frame
 * with the few calls below, so nothing on it can ever be smooth, tilted or half a pixel off.
 */
export const PW = 240, PH = 160, PX = 4;
export type Pen = CanvasRenderingContext2D;

// ── Lettering ──────────────────────────────────────────────────────────

/** 5×7, one byte a column, from the space to the z. */
const GLYPHS = '0000000000' + '00005F0000' + '0007000700' + '147F147F14' + '242A7F2A12' + '2313086462' + '3649562050' + '0008070300' + '001C224100' + '0041221C00' + '2A1C7F1C2A' + '08083E0808'
  + '0080703000' + '0808080808' + '0000606000' + '2010080402' + '3E5149453E' + '00427F4000' + '7249494946' + '2141494D33' + '1814127F10' + '2745454539' + '3C4A494931' + '4121110907' + '3649494936' + '464949291E'
  + '0000140000' + '0040340000' + '0008142241' + '1414141414' + '0041221408' + '0201590906' + '3E415D594E' + '7C1211127C' + '7F49494936' + '3E41414122' + '7F4141413E' + '7F49494941' + '7F09090901' + '3E41415173'
  + '7F0808087F' + '00417F4100' + '2040413F01' + '7F08142241' + '7F40404040' + '7F021C027F' + '7F0408107F' + '3E4141413E' + '7F09090906' + '3E4151215E' + '7F09192946' + '2649494932' + '03017F0103' + '3F4040403F'
  + '1F2040201F' + '3F4038403F' + '6314081463' + '0304780403' + '6159494D43' + '007F414141' + '0204081020' + '004141417F' + '0402010204' + '4040404040' + '0003070800' + '2054547840' + '7F28444438' + '3844444428'
  + '384444287F' + '3854545418' + '00087E0902' + '18A4A49C78' + '7F08040478' + '00447D4000' + '2040403D00' + '7F10284400' + '00417F4000' + '7C04780478' + '7C08040478' + '3844444438' + 'FC18242418' + '18242418FC'
  + '7C08040408' + '4854545424' + '04043F4424' + '3C4040207C' + '1C2040201C' + '3C4030403C' + '4428102844' + '4C9090907C' + '4464544C44';
const font = new Map<string, number[]>();
for (let i = 0; i * 10 < GLYPHS.length; i++) {
  const cols = [0, 1, 2, 3, 4].map((c) => parseInt(GLYPHS.substr(i * 10 + c * 2, 2), 16)), ch = String.fromCharCode(32 + i);
  while (cols.length > 1 && !cols[cols.length - 1]) cols.pop();
  while (cols.length > 1 && !cols[0]) cols.shift();
  font.set(ch, ch === ' ' ? [0, 0] : cols);
}
export const textWidth = (s: string): number => [...s].reduce((n, c) => n + (font.get(c) ?? [0, 0]).length + 1, -1);
/** One line. `o.shadow` puts a second colour a pixel down and right. */
export function text(c: Pen, s: string, x: number, y: number, color = '#fff', o: { shadow?: string; align?: 'left' | 'center' | 'right'; size?: number } = {}): void {
  const k = o.size ?? 1, w = textWidth(s) * k; let at = Math.round(o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x); y = Math.round(y);
  for (const ch of s) {
    const cols = font.get(ch) ?? [0, 0];
    for (const [col, d] of (o.shadow ? [[o.shadow, k], [color, 0]] : [[color, 0]]) as [string, number][]) { c.fillStyle = col; cols.forEach((bits, i) => { for (let r = 0; r < 8; r++) if (bits >> r & 1) c.fillRect(at + i * k + d, y + r * k + d, k, k); }); }
    at += (cols.length + 1) * k;
  }
}
export function wrap(s: string, w: number): string[] {
  const out: string[] = []; let line = '';
  for (const word of s.split(' ')) { const next = line ? `${line} ${word}` : word; if (textWidth(next) > w && line) { out.push(line); line = word; } else line = next; }
  return line ? [...out, line] : out;
}

// ── Boxes ──────────────────────────────────────────────────────────────

export interface Skin { edge: string; line: string; fill: string; ink: string; dim: string }
export const PAPER: Skin = { edge: '#27313b', line: '#8fd0a0', fill: '#f8fbef', ink: '#27313b', dim: '#98a79a' };
export const PINK_PAPER: Skin = { edge: '#3a2238', line: '#f29ac0', fill: '#fff5f7', ink: '#3a2238', dim: '#b79aa9' };
export const NIGHT: Skin = { edge: '#05070a', line: '#5dff8a', fill: '#10121c', ink: '#eafff0', dim: '#6c7a84' };
/** A window with its corners knocked off: dark edge, coloured line, page. */
export function box(c: Pen, x: number, y: number, w: number, h: number, s: Skin = PAPER): void {
  const r = (col: string, i: number): void => { c.fillStyle = col; c.fillRect(x + i + 1, y + i, w - i * 2 - 2, h - i * 2); c.fillRect(x + i, y + i + 1, w - i * 2, h - i * 2 - 2); };
  r(s.edge, 0); r(s.line, 1); r(s.fill, 3);
}
/** A health bar `w` wide that goes green, yellow, red. */
export function bar(c: Pen, x: number, y: number, w: number, k: number, was = k): void {
  c.fillStyle = '#27313b'; c.fillRect(x - 1, y - 1, w + 2, 5); c.fillStyle = '#56646a'; c.fillRect(x, y, w, 3);
  c.fillStyle = '#fff'; c.fillRect(x, y, Math.ceil(w * was), 3);
  const [a, b] = k > 0.5 ? ['#58d868', '#a8f8a0'] : k > 0.2 ? ['#f0b830', '#f8e070'] : ['#e84848', '#f89888'], n = Math.ceil(w * k); c.fillStyle = a; c.fillRect(x, y, n, 3); c.fillStyle = b; c.fillRect(x, y, n, 1);
}
/** The little hand that points at a choice. */
export function cursor(c: Pen, x: number, y: number, t: number, col = '#27313b'): void { const o = Math.floor(t * 4) % 2; c.fillStyle = col; for (let i = 0; i < 4; i++) c.fillRect(x + o + i, y + i, 1, 7 - i * 2); }

// ── The screen ─────────────────────────────────────────────────────────

export class Screen {
  readonly pen: Pen; readonly image: Phaser.GameObjects.Image; private readonly tex: Phaser.Textures.CanvasTexture;
  constructor(scene: Phaser.Scene, key: string, depth = 0) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    this.tex = scene.textures.createCanvas(key, PW, PH)!; this.tex.setFilter(Phaser.Textures.FilterMode.NEAREST); this.pen = this.tex.getContext(); this.pen.imageSmoothingEnabled = false;
    this.image = scene.add.image(0, 0, key).setOrigin(0).setScale(PX).setDepth(depth);
    scene.events.once('shutdown', () => { if (scene.textures.exists(key)) scene.textures.remove(key); });
  }
  show(): void { this.tex.refresh(); }
}

export const canvas = (w: number, h: number): [HTMLCanvasElement, Pen] => { const el = document.createElement('canvas'); el.width = w; el.height = h; const c = el.getContext('2d', { willReadFrequently: true })!; c.imageSmoothingEnabled = false; return [el, c]; };
/** A picture painted once and kept under `key`. */
const kept = new Map<string, HTMLCanvasElement>();
export function once(key: string, w: number, h: number, paint: (c: Pen) => void): HTMLCanvasElement { let el = kept.get(key); if (!el) { const [e, c] = canvas(w, h); paint(c); kept.set(key, el = e); } return el; }

/** `#rrggbb` a share of the way from one to another, in the steps an old palette would have. */
export function blend(a: string, b: string, k: number, steps = 6): string {
  const q = Math.round(Math.min(1, Math.max(0, k)) * steps) / steps, v = (s: string, i: number): number => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(v(a, i) + (v(b, i) - v(a, i)) * q).toString(16).padStart(2, '0')).join('')}`;
}

// ── Fighters ───────────────────────────────────────────────────────────

/** Read back a photograph of the real character. Null where there is no WebGL to read from. */
function readPhoto(scene: Phaser.Scene, key: string): { data: Uint8Array; w: number; h: number } | null {
  const r = scene.game.renderer, tex = scene.textures.get(key) as Phaser.Textures.DynamicTexture;
  if (!(r instanceof Phaser.Renderer.WebGL.WebGLRenderer) || !tex.renderTarget) return null;
  const { gl } = r, w = tex.width, h = tex.height, data = new Uint8Array(w * h * 4); r.flush();
  const was = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null;
  gl.bindFramebuffer(gl.FRAMEBUFFER, tex.renderTarget.framebuffer.webGLFramebuffer); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.bindFramebuffer(gl.FRAMEBUFFER, was);
  return { data, w, h };
}

type Shot = { data: Uint8Array; w: number; h: number };
/** A photograph brought down to `size` pixels and an old palette, with a dark outline round it. */
function pixelate(c: Pen, { data, w, h }: Shot, size: number): void {
  const out = c.createImageData(size + 2, size + 2), at = (x: number, y: number): number => (y * (size + 2) + x) * 4, k = w / size, five = (v: number): number => Math.min(255, Math.round(v / 36) * 36);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    // Each pixel is the mean of the patch it stands for, and is there or is not.
    let r = 0, g = 0, b = 0, a = 0, n = 0; for (let j = Math.floor(y * k); j < (y + 1) * k && j < h; j++) for (let i = Math.floor(x * k); i < (x + 1) * k; i++) { const q = (j * w + i) * 4, al = data[q + 3]; r += data[q]; g += data[q + 1]; b += data[q + 2]; a += al; n++; }
    if (a / n < 110) continue; const u = 255 / a, p = at(x + 1, y + 1); out.data[p] = five(r * u); out.data[p + 1] = five(g * u); out.data[p + 2] = five(b * u); out.data[p + 3] = 255;
  }
  const solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < size + 2 && y < size + 2 && out.data[at(x, y) + 3] === 255, line: number[] = [];
  for (let y = 0; y < size + 2; y++) for (let x = 0; x < size + 2; x++) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) line.push(at(x, y));
  for (const p of line) { out.data[p] = 0x1c; out.data[p + 1] = 0x18; out.data[p + 2] = 0x28; out.data[p + 3] = 255; }
  c.putImageData(out, 0, 0);
}

/**
 * The fighter of `id` as a sprite `size` pixels across: their real rig, photographed and brought down. So whoever the
 * player brings has a sprite, and it is them.
 */
export function sprite(scene: Phaser.Scene, id: string, size: number, look: 'left' | 'right' = 'right'): HTMLCanvasElement {
  return once(`spr:${id}:${size}:${look}`, size + 2, size + 2, (c) => {
    let shot: Shot | null = null; const key = `mountain-photo-${id}-${look}`;
    try { ElementPortrait.bake(scene, key, { elementId: id, mastered: false, w: 96, h: 96, scale: 1.15, skinId: null, look, foot: 0.56 }); shot = readPhoto(scene, key); scene.textures.remove(key); } catch (e) { console.warn(`no sprite of ${id}`, e); }
    if (shot) { pixelate(c, shot, size); return; }
    for (const [r, col] of [[0.38, '#1c1828'], [0.34, `#${(findElementDef(id)?.color ?? 0xffffff).toString(16).padStart(6, '0')}`]] as const) { c.fillStyle = col; c.beginPath(); c.arc(size / 2 + 1, size / 2 + 1, size * r, 0, 7); c.fill(); }
  });
}
/** Anything drawn with Graphics, as a sprite: `draw` has a square `box` across to fill. */
export function spriteOf(scene: Phaser.Scene, name: string, size: number, box: number, draw: (g: Phaser.GameObjects.Graphics) => void): HTMLCanvasElement {
  return once(`gfx:${name}:${size}`, size + 2, size + 2, (c) => {
    const key = `mountain-photo-${name}`, g = scene.make.graphics({}, false), t = scene.textures.addDynamicTexture(key, box, box); draw(g); t?.draw(g, 0, 0); g.destroy();
    const shot = t ? readPhoto(scene, key) : null; scene.textures.remove(key); if (shot) pixelate(c, shot, size);
  });
}
/** The same sprite in one flat colour: a hit, or somebody going. */
export function flat(of: HTMLCanvasElement, color: string): HTMLCanvasElement { const [el, c] = canvas(of.width, of.height); c.drawImage(of, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = color; c.fillRect(0, 0, of.width, of.height); return el; }

/** The screen shut by blocks: `k` 0 is open, 1 is all one colour. They close in from the edges. */
export function blocks(c: Pen, k: number, color: string, clear = false): void {
  if (k <= 0) return; const n = 10, cols = PW / n, rows = PH / n; c.fillStyle = color;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const d = Math.hypot((x + 0.5 - cols / 2) / cols, (y + 0.5 - rows / 2) / rows) / 0.71, j = ((x * 7 + y * 13) % 5) * 0.05; if (clear ? d + j < k * 1.25 : 1 - d + j < k * 1.25) { if (clear) c.clearRect(x * n, y * n, n, n); else c.fillRect(x * n, y * n, n, n); } }
}
