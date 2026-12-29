import type Phaser from 'phaser';
import { Sfx } from '../../audio';
import type { SecretApi } from '../secret/SecretBoss';
import { FEET, cuts, type Ground, type Hazard, type Pane } from './GlassMove';
import { GlassRunner } from './GlassRunner';
import { splinter, type G } from './GlassTiles';
import { MOSAIC } from '../../elements/kits/GlassVisuals';

/** What a touch of the course costs, as a part of full health. */
const CUT = 0.08, FALL = 0.08;
/** Nothing of theirs hurts again for this long after it has. */
const MERCY = 1.05;

interface Bit { x: number; y: number; vx: number; vy: number; a: number; spin: number; len: number; c: number; born: number; life: number }

/** What the climb and the fight share: the clock, the player's body, the course they are on, what it costs to touch it, and the splinters. */
export class GlassStage {
  /** Seconds. Everything here runs on this and nothing else. */
  t = 0;
  readonly runner: GlassRunner;
  readonly gBack: G; readonly gCourse: G; readonly gBody: G; readonly gFront: G; readonly gTop: G; readonly gBar: G;
  ground: Ground = { panes: [], landed: new Map() };
  hazards: Hazard[] = [];
  /** Off while the course is only scenery. */
  live = true;
  private mercy = 0;
  private bits: Bit[] = [];
  private made: Phaser.GameObjects.GameObject[] = [];
  private heard = new Map<string, number>();

  constructor(readonly api: SecretApi) {
    this.runner = new GlassRunner(api);
    this.gBack = this.layer(-45); this.gCourse = this.layer(3); this.gBody = this.layer(4); this.gFront = this.layer(9); this.gTop = this.layer(17); this.gBar = this.layer(25);
  }

  keep<T extends Phaser.GameObjects.GameObject>(o: T): T { this.made.push(o); return o; }
  layer(depth: number): G { return this.keep(this.api.scene.add.graphics().setDepth(depth)); }
  close(): void { this.runner.close(); for (const o of this.made.splice(0)) o.destroy(); this.bits = []; }

  /** A sound, at most once in `gap` seconds. */
  sound(name: string, x = 480, gap = 0.08): void { if (this.t - (this.heard.get(name) ?? -9) < gap) return; this.heard.set(name, this.t); Sfx.playAt(name, x); }

  // ── The player ───────────────────────────────────────────────────────

  spare(seconds: number): void { this.mercy = Math.max(this.mercy, this.t + seconds); }
  get spared(): boolean { return this.t < this.mercy; }

  /** True when it landed. A dodge or a shield of the element's own works as it does anywhere. */
  hurt(part: number, from: number, up = 270): boolean {
    const { player } = this.api, b = this.runner.b;
    if (this.spared || this.api.gameEnded() || this.runner.held || player.isInvincible) return false;
    this.spare(MERCY); player.takeDamage(Math.max(1, Math.round(player.maxHp * part)));
    const way = Math.sign(b.x - from) || 1; this.runner.knock(way * 250, -up, 0.2);
    this.burst(b.x, b.y, 7, 190); this.sound('crystal-shatter', b.x); this.api.scene.cameras.main.shake(130, 0.004);
    return true;
  }

  private drop(): void {
    const { player } = this.api, r = this.runner, held = this.ground.panes.some((p) => Math.abs(p.y - FEET - r.safe.y) < 2 && r.safe.x >= p.x && r.safe.x <= p.x + p.w && !this.ground.gone?.(p, this.t)), to = held ? r.safe : this.home;
    this.burst(r.b.x, 600, 10, 260); this.sound('crystal-shatter', r.b.x);
    if (!this.spared && !this.api.gameEnded()) player.takeDamage(Math.max(1, Math.round(player.maxHp * FALL)));
    r.put(to.x, to.y); r.b.dazed = 0.25; this.spare(1.2);
  }
  /** Where a fall ends when the last footing has gone too. */
  home = { x: 100, y: 500 };

  /** Before the physics of a frame. */
  before(dt: number): void {
    this.t += dt; const r = this.runner; r.step(dt, this.t, this.ground);
    if (r.did === 'jump') this.sound('jump', r.b.x); else if (r.did === 'bounce') { this.sound('boing', r.b.x); } else if (r.did === 'land') { this.sound('land', r.b.x, 0.2); if (r.b.on?.kind === 'crack') this.sound('crystal-chime', r.b.x, 0.3); }
    if (this.api.gameEnded() || r.held) return;
    if (r.b.y > 632) { this.drop(); return; }
    if (this.live && !this.spared) for (const h of this.hazards) if (cuts(h, r.b.x, r.b.y, this.t)) { this.hurt(CUT, h.kind === 'spitter' || h.kind === 'beam' ? r.b.x + (h.kind === 'spitter' ? -Math.cos(h.a) : r.b.vx || 1) : h.x); break; }
  }

  // ── Splinters ────────────────────────────────────────────────────────

  burst(x: number, y: number, n: number, speed: number, pal: readonly number[] = MOSAIC, len = 11): void {
    for (let i = 0; i < n && this.bits.length < 260; i++) { const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.8); this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, a, spin: (Math.random() - 0.5) * 14, len: len * (0.6 + Math.random() * 0.8), c: pal[Math.floor(Math.random() * pal.length)], born: this.t, life: 0.5 + Math.random() * 0.5 }); }
  }

  drawBits(g: G, dt: number): void {
    this.bits = this.bits.filter((b) => this.t - b.born < b.life);
    for (const b of this.bits) { b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt; splinter(g, b.x, b.y, b.a, b.len, b.c, Math.min(1, 2.2 * (1 - (this.t - b.born) / b.life))); }
  }

  /** The blink of somebody just hurt, and a shadow on whatever is under them. */
  drawPlayer(): void {
    const b = this.runner.b, g = this.gCourse; let best: Pane | null = null, y = 700;
    for (const p of this.ground.panes) if (p.y >= b.y + FEET - 4 && p.y < y && b.x > p.x && b.x < p.x + p.w && !p.glide) { best = p; y = p.y; }
    if (best) { const k = Math.max(0, 1 - (y - b.y - FEET) / 260); g.fillStyle(0x05070c, 0.4 * k); g.fillEllipse(b.x, y + 2, 34 * (0.5 + k * 0.5), 6); }
    if (this.spared && this.mercy - this.t < MERCY) { this.gFront.lineStyle(2, 0xffffff, 0.35 + Math.sin(this.t * 40) * 0.3); this.gFront.strokeCircle(b.x, b.y, 23); }
  }
}
