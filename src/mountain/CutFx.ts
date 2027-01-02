import Phaser from 'phaser';
import { LOGICAL_HEIGHT as H, LOGICAL_WIDTH as W } from '../render/SuperSample';

/**
 * Cutting the picture itself. A cut is a line across the screen; the picture on either side of it slides along the line and
 * draws apart from it, and whatever lies under the scene shows through the gap. Up to eight at once, each cutting what the
 * ones before it left. Put on a camera with `cutCamera`; without WebGL there is no handle, and callers do without.
 */
export const MAX_CUTS = 8;
export interface Cut { /** A point on the line, in screen units. */ x: number; y: number; /** Direction of the line. */ a: number; /** How far the two sides have slid past each other, and how far apart they are. */ slide: number; gap: number }

const FRAG = `
precision highp float;
uniform sampler2D uMainSampler;
uniform vec4 uCut[${MAX_CUTS}];
uniform vec2 uSlip[${MAX_CUTS}];
uniform float uCount;
uniform float uGhost;
uniform float uInk;
uniform vec3 uEdge;
varying vec2 outTexCoord;
void main() {
  vec2 p = vec2(outTexCoord.x * ${W}.0, (1.0 - outTexCoord.y) * ${H}.0);
  float edge = 0.0, open = 0.0;
  for (int i = ${MAX_CUTS - 1}; i >= 0; i--) {
    if (float(i) >= uCount) continue;
    vec2 d = uCut[i].zw, n = vec2(-d.y, d.x);
    float side = dot(p - uCut[i].xy, n), g = uSlip[i].y, s = side < 0.0 ? -1.0 : 1.0;
    if (abs(side) < g) { open = 1.0; }
    edge = max(edge, (1.0 - smoothstep(0.0, 2.6, abs(abs(side) - g))) * step(0.02, g + abs(uSlip[i].x)));
    p -= n * s * g + d * s * uSlip[i].x;
  }
  vec2 uv = vec2(p.x / ${W}.0, 1.0 - p.y / ${H}.0);
  vec4 c = texture2D(uMainSampler, uv);
  if (uGhost > 0.0) { vec2 o = vec2(uGhost / ${W}.0, 0.0); c.r = texture2D(uMainSampler, uv + o).r; c.b = texture2D(uMainSampler, uv - o).b; }
  if (uInk > 0.0) { float l = dot(c.rgb, vec3(0.3, 0.55, 0.15)); c.rgb = mix(c.rgb, vec3(smoothstep(0.42, 0.5, l)) * vec3(1.0, 0.9, 0.95), uInk); }
  if (open > 0.5 || uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) c = vec4(0.0);
  c.rgb += uEdge * edge; c.a = max(c.a, edge * 0.9);
  gl_FragColor = c;
}`;

const KEY = 'MountainCut';

export class CutPipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  cuts: Cut[] = [];
  /** Red and blue drawn this far apart. */
  ghost = 0;
  /** 1 turns the picture to two flat tones, for the instant of a blow. */
  ink = 0;
  edge: [number, number, number] = [1, 1, 1];
  private readonly a = new Float32Array(MAX_CUTS * 4); private readonly b = new Float32Array(MAX_CUTS * 2);
  constructor(game: Phaser.Game) { super({ game, name: KEY, fragShader: FRAG }); }
  onPreRender(): void {
    const n = Math.min(MAX_CUTS, this.cuts.length);
    for (let i = 0; i < n; i++) { const c = this.cuts[i]; this.a.set([c.x, c.y, Math.cos(c.a), Math.sin(c.a)], i * 4); this.b.set([c.slide, c.gap], i * 2); }
    this.set4fv('uCut', this.a); this.set2fv('uSlip', this.b); this.set1f('uCount', n); this.set1f('uGhost', this.ghost); this.set1f('uInk', this.ink); this.set3f('uEdge', ...this.edge);
  }
}

/** The cutting of one scene's camera. It costs nothing while nothing is cut: the pass is only on when there is something to show. */
export class Cutter {
  private pipe: CutPipeline | null = null;
  constructor(private scene: Phaser.Scene) {
    const r = scene.game.renderer;
    if (!(r instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return;
    if (!r.pipelines.getPostPipeline(KEY)) r.pipelines.addPostPipeline(KEY, CutPipeline);
    const cam = scene.cameras.main; cam.setPostPipeline(KEY);
    const got = cam.getPostPipeline(KEY); this.pipe = (Array.isArray(got) ? got[got.length - 1] : got) as CutPipeline; this.idle(true);
  }
  get works(): boolean { return !!this.pipe; }
  private idle(off: boolean): void { if (this.pipe) this.pipe.active = !off; }
  /** What the picture looks like from here on. */
  set(cuts: Cut[], o: { ghost?: number; ink?: number; edge?: [number, number, number] } = {}): void {
    if (!this.pipe) return;
    this.pipe.cuts = cuts; this.pipe.ghost = o.ghost ?? 0; this.pipe.ink = o.ink ?? 0; this.pipe.edge = o.edge ?? [1, 1, 1];
    this.idle(!cuts.length && !this.pipe.ghost && !this.pipe.ink);
  }
  close(): void { if (this.pipe) { this.scene.cameras.main?.removePostPipeline(KEY); this.pipe = null; } }
}
