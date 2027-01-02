import Phaser from 'phaser';
import { Music, Sfx } from '../audio';
import type { SecretApi, SecretBoss, SecretReturn } from '../boss/secret/SecretBoss';
import { ELEMENT_DATA_MAP } from '../data/ElementRoster';
import { FONT_DISPLAY } from '../ui';
import { glow, poly } from '../boss/venom/VenomShapes';
import { blade, slice } from './Blades';
import { Chunks, STROKES } from './Chunks';
import { Cutter, type Cut } from './CutFx';
import { Field, PI, ROOM, abs, clamp, cos, ease, floor, hypot, max, min, pick, random, shuffled, sin, type G, type Pt } from './Field';
import { paintGrove, show, still } from './Paint';
import { lead, persist, run } from './Run';
import { INK, Petals, ROSE, SEAM, drawGrave, drawShield, drawSlit, drawSplice, type Hold } from './SpliceArt';

/**
 * Splice for real. Two lifebars with a sword, then a third part with none: he cuts the world up and hides behind a shield
 * while he goes through five stolen elements, and all there is to do is live. What he has lost stays lost when one of the
 * five falls and another walks in (`duel`).
 */
const HP = [1400, 1700];
/** Whose ultimates he goes through at the end, and how long each is given. An older kit that draws its own body (Paper's) leaves it behind when he moves on, so not those. */
export const ULTS: Record<string, number> = { nature: 7, electricity: 7, corrosion: 5.5, steel: 6, amber: 4.5, stone: 4, water: 3.5 };
export const duel = { phase: 1 as 1 | 2 | 3, hp: 1, used: [] as string[], shielded: [] as number[], met: false };
export function freshDuel(): void { Object.assign(duel, { phase: 1, hp: 1, used: [], shielded: [], met: false }); }

interface Grave { x: number; y: number; seed: number; color: number; up: number; lit: number; gone: number }
interface Ghost { x: number; y: number; a: number; hold: Hold; k: number; at: number; c: number }
type Mode = 'enter' | 'fight' | 'stagger' | 'turn' | 'shatter' | 'last' | 'fall' | 'over';

export class SpliceFight implements SecretBoss {
  readonly f: Field; mode: Mode = 'enter'; private at = 0; private t = 0; x = 480; y = 190; private a = PI / 2; private hold: Hold = 'idle'; private holdAt = 0; private holdSec = 1;
  private low: G; private high: G; private top: G; private hud: G; private name: Phaser.GameObjects.Text; private light_: Phaser.GameObjects.Image; private dark: Phaser.GameObjects.Image; private bits: Phaser.GameObjects.GameObject[] = [];
  private petals = new Petals(40); private cutter: Cutter; graves: Grave[] = []; private ghosts: Ghost[] = []; private bag: string[] = []; private nextAt = 0; private busy = false; private to: Pt = { x: 480, y: 200 }; private struck = -9; shield = false; private crack = 0; private part = 0; private chain = 0;
  private chunks: Chunks | null = null; private airFor = 0; private seam = SEAM; private blink = 0; private moves = 0; private closing = false; private flash = 0; private world: Cut[] = []; private strokes = 0; private fellAt = 0; private bar = 0;
  private onHurt = (n: number): void => { if (n > 0) this.struck = this.t; }; private onDown = (): void => this.down();

  constructor(private api: SecretApi) {
    const { scene, npc, player } = api, k = 1.5; this.f = new Field(scene, () => api.player); this.cutter = new Cutter(scene); const layer = (d: number): G => { const g = scene.add.graphics().setDepth(d); this.bits.push(g); return g; };
    const floor_ = (key: string, dark: boolean): Phaser.GameObjects.Image => { const i = show(scene, still(scene, key, 960, 640, k, (c) => paintGrove(c, dark)), 0, 0, k, dark ? -49 : -50); this.bits.push(i); return i; };
    this.light_ = floor_('mountain-grove', false); this.dark = floor_('mountain-grove-dark', true).setAlpha(duel.phase > 1 ? 1 : 0); this.low = layer(2); this.high = layer(8); this.top = layer(17); this.hud = layer(25);
    this.name = scene.add.text(222, 541, 'SPLICE', { fontFamily: FONT_DISPLAY, fontSize: '14px', color: '#ffe6ef', stroke: '#1a0814', strokeThickness: 5 }).setOrigin(1, 0.5).setDepth(26); this.bits.push(this.name);
    npc.isInvincible = true; npc.setAlpha(0); npc.forceInvisible = true; npc.hideHealthBar(); npc.setVisible(false); const body = npc.body as Phaser.Physics.Arcade.Body; body.enable = true; body.setCollideWorldBounds(false); body.setImmovable(true); body.moves = false; body.setCircle(33, npc.width / 2 - 33, npc.height / 2 - 33); body.reset(this.x, this.y);
    npc.on('damaged', this.onHurt); npc.on('defeated', this.onDown); this.life(duel.phase, duel.hp);
    const me = lead(); player.hp = Math.max(1, Math.round(player.maxHp * me.hp)); player.ultCharge = me.ult; (player.body as Phaser.Physics.Arcade.Body).reset(480, 440);
    // Everybody who has fallen here so far has a stone of their own.
    run().team.filter((m) => m.hp <= 0).forEach((m) => this.bury(ELEMENT_DATA_MAP[m.id]?.color ?? ROSE)); while (this.graves.length < 7) this.bury(); for (const g of this.graves) g.up = -2;
    if (duel.phase === 3) { this.fallApart(); this.set('last'); this.nextAt = 1.6; this.shield = true; this.y = 170; } Music.play('splice', { intensity: duel.phase > 1 ? 0.8 : 0.5 });
  }
  private failed: string[] = []; private heard: string | null = null; private hadHp = 0;
  private life(phase: number, hp: number): void { const { npc } = this.api, m = HP[min(phase, 2) - 1]; npc.setMaxHp(m); npc.hp = max(1, Math.round(m * hp)); }
  private set(m: Mode): void { this.mode = m; this.at = this.t; }
  private get age(): number { return this.t - this.at; }
  private pose(h: Hold, sec = 1): void { this.hold = h; this.holdAt = this.t; this.holdSec = sec; }
  private get hard(): number { const k = 1 - this.api.npc.hp / this.api.npc.maxHp; return duel.phase === 1 ? 0.2 + k * 0.4 : 0.6 + k * 0.4; }

  // ── Graves ───────────────────────────────────────────────────────────

  private bury(color?: number): void { let q = { x: 480, y: 300 }; for (let i = 0; i < 40; i++) { q = { x: ROOM.l + 60 + random() * (ROOM.r - ROOM.l - 120), y: ROOM.t + 80 + random() * (ROOM.b - ROOM.t - 110) }; if (hypot(q.x - this.f.p.x, q.y - this.f.p.y) > 90 && this.graves.every((g) => hypot(g.x - q.x, g.y - q.y) > 145)) break; } const all = Object.values(ELEMENT_DATA_MAP); this.graves.push({ ...q, seed: random() * 99, color: color ?? all[floor(random() * all.length)].color, up: this.t, lit: 0, gone: 0 }); }
  /** The blade goes through one: what lies there comes up, and a moment later it goes off. */
  private wake(g: Grave): void { if (g.lit || g.gone) return; g.lit = this.t; this.f.sound('ghost-wail', g.x, { volume: 0.5, rate: 1.3 }); }
  private stepGraves(): void {
    const { f } = this; for (const g of this.graves) if (g.lit && !g.gone && this.t - g.lit > 0.62) {
      g.gone = this.t; f.sound('explosion-medium', g.x, { rate: 1.2 }); f.shake(170, 0.008); f.burst(g.x, g.y - 14, 18, 320, g.color, 7, 0.6); f.burst(g.x, g.y - 14, 8, 200, 0xffffff, 5); if (f.near(g.x, g.y, 108)) f.hurt(12);
      if (this.mode === 'fight' && !this.shield && hypot(g.x - this.x, g.y - this.y) < 138) { this.api.npc.takeDamage(95); this.part = 1; f.burst(this.x, this.y, 12, 260, g.color, 6); }
    }
    this.graves = this.graves.filter((g) => !g.gone || this.t - g.gone < 5); if (this.mode === 'fight' && this.graves.filter((g) => !g.gone).length < 6) this.bury();
  }

  // ── Moves ────────────────────────────────────────────────────────────

  private dash(left: number): void {
    const { f } = this, hard = this.hard, warn = (left === this.chain ? 0.68 : 0.46) - hard * 0.1, a = this.a = f.aim(this.x, this.y), x0 = this.x, y0 = this.y; let L = clamp(hypot(f.p.x - x0, f.p.y - y0) + 165, 320, 800);
    while (L > 120) { const q = { x: x0 + cos(a) * L, y: y0 + sin(a) * L }; if (q.x > ROOM.l + 20 && q.x < ROOM.r - 20 && q.y > ROOM.t + 20 && q.y < ROOM.b - 20) break; L -= 14; }
    const along = (g: Grave): number => (g.x - x0) * cos(a) + (g.y - y0) * sin(a), off = (g: Grave): number => abs((g.y - y0) * cos(a) - (g.x - x0) * sin(a)), hit = (): Grave[] => this.graves.filter((g) => !g.gone && !g.lit && along(g) > -10 && along(g) < L + 46 && off(g) < 48).sort((p, q) => along(p) - along(q));
    this.pose('sheathe', warn); this.busy = true; f.sound('stab', x0, { rate: 0.7 });
    f.lane(x0, y0, a, L, 52, warn, 0.34, 18, (g, k) => drawSlit(g, x0, y0, x0 + cos(a) * L, y0 + sin(a) * L, k, 54, ROSE), () => {
      const stones = hit(), stop = this.shield && stones.length ? max(40, along(stones[0]) - 6) : L; f.sound('space-slash', f.p.x, { rate: 0.9 }); f.sound('dash', x0); f.shake(130, 0.007); this.pose('dash', 0.2); let k = 0;
      f.add({ step: (dt) => { const was = k; k = min(1, k + dt / 0.12); const d = stop * ease.out(k); this.x = x0 + cos(a) * d; this.y = y0 + sin(a) * d; for (let i = ceil(was * 6); i < ceil(k * 6); i++) this.ghosts.push({ x: x0 + cos(a) * stop * ease.out(i / 6), y: y0 + sin(a) * stop * ease.out(i / 6), a, hold: 'dash', k: 1, at: this.t, c: i % 2 ? ROSE : 0x7a2a5a }); return k < 1; } });
      f.after(0.13, () => {
        if (this.shield && stones.length) { this.breakShield(stones[0]); return; } for (const g of stones) this.wake(g); this.pose('swing', 0.3);
        if (duel.phase === 2 && left <= 1 && random() < 0.6) this.echoes();
        if (left > 1) f.after(0.3 - hard * 0.1, () => this.dash(left - 1)); else f.after(0.72, () => this.rest(0.35));
      });
    }, true);
  }
  /** What was left of him goes again, from the sides. */
  private echoes(): void { const { f } = this; for (const s of [-1, 1]) f.after(0.18 + (s > 0 ? 0.24 : 0), () => { const a = f.aim(480, 300) + s * 1.1 + random() * 0.5, x = clamp(f.p.x - cos(a) * 300, ROOM.l - 10, ROOM.r + 10), y = clamp(f.p.y - sin(a) * 300, ROOM.t - 10, ROOM.b + 10), b = f.aim(x, y), L = 560; let age = 0; f.add({ step: (dt) => (age += dt) < 0.72, high: (g) => { const d = L * ease.out(clamp((age - 0.58) / 0.13, 0, 1)); drawSplice(g, { x: x + cos(b) * d, y: y + sin(b) * d, a: b, t: this.t, hold: age < 0.58 ? 'sheathe' : 'dash', k: 1, flat: 0x6a1a48, alpha: age < 0.58 ? 0.75 : 0.75 * (1 - (age - 0.58) / 0.14), air: true }); } }); f.lane(x, y, b, L, 44, 0.58, 0.3, 14, (g, k) => drawSlit(g, x, y, x + cos(b) * L, y + sin(b) * L, k, 40, 0xb0407a), () => f.sound('slash', x, { rate: 0.8 }), true); }); }
  private breakShield(g: Grave): void { const { f } = this; this.wake(g); g.lit = this.t - 0.5; this.shield = false; this.crack = 0; f.hazards = []; f.sound('shield-break', this.x); f.sound('crystal-shatter', this.x); f.shake(420, 0.014); this.flash = 0.7; for (let i = 0; i < 4; i++) f.burst(this.x, this.y, 12, 260 + i * 70, [SEAM, 0xffffff][i % 2], 8, 0.8); this.part = 1.6; this.pose('kneel', 1); this.set('stagger'); }
  private rest(sec: number): void { this.busy = false; this.nextAt = this.t + sec; this.to = this.spot(); if (this.hold !== 'swing') this.pose('idle'); }
  private spot(): Pt { const { p } = this.f; let q = { x: 480, y: 200 }; for (let i = 0; i < 12; i++) { q = { x: ROOM.l + 90 + random() * (ROOM.r - ROOM.l - 180), y: ROOM.t + 70 + random() * (ROOM.b - ROOM.t - 170) }; const d = hypot(q.x - p.x, q.y - p.y); if (d > 190 && d < 380) break; } return q; }

  private act(): void {
    const { f } = this, { npc } = this.api, k = npc.hp / npc.maxHp, ph = duel.phase;
    if (!this.shield && k < (ph === 1 ? 0.5 : 0.62) && !duel.shielded.includes(ph)) { duel.shielded.push(ph); this.shield = true; this.pose('guard', 0.8); f.sound('shield-up', this.x); f.sound('status-invincible', this.x); this.nextAt = this.t + 1.1; this.moves = 0; f.burst(this.x, this.y, 20, 240, SEAM, 6); return; }
    // Behind the shield it is mostly the blade: that is what has to be led into a stone.
    if (!this.bag.length) this.bag = ph === 1 ? shuffled(['dash', 'rows', 'dash', 'stars', 'ring', 'dash', 'sweep', 'halves']) : shuffled(['dash', 'cuts', 'roar', 'dash', 'tunnel', 'ring', 'dash', 'sweep', 'halves', 'stars', 'rows']);
    let id = this.bag.pop()!; if (this.shield && this.moves % 3 !== 2) id = 'dash'; if (this.moves === 0 && !this.shield && ph === 1 && k > 0.95) id = 'dash'; this.moves++;
    if (id === 'dash') { this.chain = this.shield ? 1 : 1 + floor(random() * (ph === 1 ? 1.4 + this.hard * 2 : 3.2)); this.dash(this.chain); return; }
    const b = blade(id); this.busy = true; this.a = f.aim(this.x, this.y); if (id === 'roar' || id === 'sweep') { this.to = { x: clamp(this.x, 300, 660), y: clamp(this.y, 200, 380) }; this.x = this.to.x; this.y = this.to.y; } this.pose(id === 'roar' ? 'roar' : id === 'sweep' ? 'sheathe' : 'raise', 0.8);
    b.cast(f, { x: this.x, y: this.y }, this.hard); if (id === 'sweep') f.after(0.95, () => this.pose('swing', 0.5)); if (ph === 2 && (id === 'ring' || id === 'rows')) f.after(1.5, () => blade('stars').cast(f, this, 0.3));
    f.after(b.sec * (ph === 2 ? 0.86 : 0.97), () => this.rest(0.5 - this.hard * 0.25));
  }

  private down(): void {
    if (this.mode !== 'fight' && this.mode !== 'stagger') return; const { f, api } = this; api.npc.hp = 1; api.npc.isInvincible = true; this.shield = false; this.busy = false; f.clear(); f.truce = true; this.flash = 1; f.shake(600, 0.016); this.part = 2; for (const g of this.graves) { g.lit = 0; } Sfx.play('boss-phase');
    if (duel.phase === 1) { duel.phase = 2; duel.hp = 1; this.bag = []; this.pose('kneel'); this.set('turn'); } else { duel.phase = 3; duel.hp = 1; duel.used = []; this.pose('kneel'); this.set('shatter'); Music.stop(1.2); }
  }
  /** Between the first bar and the second: he gets up, and the light goes. */
  private turn(dt: number): void {
    const { f, api } = this, t = this.age; this.dark.setAlpha(clamp((t - 1.2) / 0.5, 0, 1)); if (t > 1.2 && t - dt <= 1.2) { this.pose('roar', 1.6); f.sound('roar', this.x, { rate: 0.6 }); f.shake(1300, 0.012); this.flash = 1; Music.setIntensity(0.9); f.truce = true; for (let i = 0; i < 3; i++) f.after(0.15 + i * 0.22, () => slice(f, 480, 300, 0.5 + i * 1.05, 0.12, 0)); }
    if (t > 0.9) api.npc.hp = max(1, Math.round(HP[1] * clamp((t - 0.9) / 1.5, 0, 1))); if (t > 0.9 && t - dt <= 0.9) { api.npc.setMaxHp(HP[1]); api.npc.hp = 1; }
    if (t > 3) { api.npc.hp = HP[1]; f.truce = false; this.set('fight'); this.rest(0.6); }
  }
  /** After the second: one breath, four strokes nobody sees, and the sword goes home. */
  private shatter(dt: number): void {
    const { f } = this, t = this.age, at = (s: number): boolean => t >= s && t - dt < s; this.a = PI / 2;
    if (at(1)) { this.pose('sheathe', 1); this.x = 480; this.y = 300; this.ghosts.push({ x: this.x, y: this.y, a: 0, hold: 'kneel', k: 1, at: this.t, c: ROSE }); f.sound('hush', 480); this.part = 0; }
    STROKES.forEach((s, i) => { if (at(1.9 + i * 0.13)) { this.strokes = i + 1; f.sound('slash', s.x, { rate: 1.9 - i * 0.15 }); f.shake(60, 0.006); } }); if (at(2.5)) this.pose('sheathe', 0.9); if (at(3.4)) { f.sound('clang', 480, { rate: 1.9 }); this.pose('guard'); }
    const open = clamp((t - 3.5) / 0.95, 0, 1); this.world = STROKES.slice(0, this.strokes).map((s, i) => ({ ...s, slide: (i % 2 ? 1 : -1) * 54 * ease.in(open), gap: (this.strokes ? 1.3 : 0) + 120 * ease.in(open) })); if (at(3.5)) { f.sound('explosion-large', 480, { rate: 0.6 }); f.sound('quake', 480); f.shake(1100, 0.014); }
    if (t > 4.45) { this.world = []; this.flash = 1.4; this.fallApart(); this.shield = true; f.truce = false; f.spare(1); this.set('last'); this.nextAt = this.t + 1.5; this.hop(); f.sound('shield-up', 480); Music.play('splice', { intensity: 1 }); }
  }
  private fallApart(): void { this.chunks = new Chunks(this.api.scene); this.light_.setVisible(false); this.dark.setVisible(false); this.graves = []; const { player } = this.api; if (!this.chunks.holds(player.x, player.y)) { const q = this.chunks.nearest(player.x, player.y); (player.body as Phaser.Physics.Arcade.Body).reset(q.x, q.y); } for (let i = 0; i < min(4, duel.used.length); i++) this.chunks.drop(); }
  private hop(): void { const { f } = this; this.ghosts.push({ x: this.x, y: this.y, a: this.a, hold: 'guard', k: 1, at: this.t, c: this.seam }); f.burst(this.x, this.y, 9, 220, this.seam, 5); const q = pick([{ x: 200, y: 130 }, { x: 480, y: 118 }, { x: 760, y: 130 }, { x: 150, y: 330 }, { x: 810, y: 330 }, { x: 480, y: 300 }].filter((p) => hypot(p.x - this.x, p.y - this.y) > 120 && hypot(p.x - f.p.x, p.y - f.p.y) > 170)); this.x = q.x; this.y = q.y; this.blink = this.t; f.sound('blink', q.x); f.burst(q.x, q.y, 9, 220, this.seam, 5); }
  /** Five elements that are not his, one after another. */
  private last(): void {
    const { f } = this; if (this.t < this.nextAt) return;
    if (duel.used.length >= 5) { if (f.busy && this.t < this.nextAt + 3.5) return; f.truce = true; f.clear(); this.set('fall'); this.pose('kneel'); Music.stop(1.4); f.sound('shield-break', this.x); f.sound('crystal-shatter', this.x, { rate: 0.7 }); this.shield = false; this.flash = 1; f.shake(500, 0.014); f.burst(this.x, this.y, 40, 420, SEAM, 9, 1); return; }
    const id = pick(Object.keys(ULTS).filter((k) => !duel.used.includes(k) && !this.failed.includes(k))); if (!id) return; duel.used.push(id); this.seam = ELEMENT_DATA_MAP[id]?.color ?? SEAM; this.hop(); this.pose('cast', 0.55); f.sound('chaos', this.x, { volume: 0.6 }); if (duel.used.length > 1) this.chunks?.drop();
    // The real thing: he wears the element and casts its ultimate. He stays where he cast it, since some of them come out of him.
    this.api.wear(id); this.hadHp = f.p.hp; this.nextAt = this.t + 0.6 + ULTS[id]; f.after(0.55, () => { if (this.mode !== 'last' || this.fellAt) return; this.pose('raise', ULTS[id] * 0.6); this.heard = this.api.castUlt(f.p.x, f.p.y); if (!this.heard) { this.failed.push(id); duel.used.pop(); this.nextAt = this.t + 0.2; } });
  }
  private offEdge(dt: number): void {
    const { player } = this.api, c = this.chunks; if (!c || this.mode !== 'last') return; if (this.fellAt) return; if (c.holds(player.x, player.y)) { this.airFor = 0; return; } this.airFor += dt; if (this.airFor < 0.26) return;
    this.airFor = 0; this.f.sound('whoosh', player.x, { rate: 0.6 }); this.f.burst(player.x, player.y, 14, 200, 0xffffff, 5); const q = c.nearest(player.x, player.y); this.f.hurt(24); if (player.hp > 0) { (player.body as Phaser.Physics.Arcade.Body).reset(q.x, q.y); this.f.burst(q.x, q.y, 14, 200, 0xffffff, 5); this.f.spare(1); }
  }

  // ── Every frame ──────────────────────────────────────────────────────

  update(_time: number, delta: number): void {
    if (this.closing || this.mode === 'over') return; const dt = min(0.05, delta / 1000), { f, api } = this, { npc, player } = api; this.t += dt; const quiet = this.mode !== 'fight' && this.mode !== 'stagger' && this.mode !== 'last';
    if (this.fellAt) { f.truce = true; f.pace = 0.35; if (this.t - this.fellAt > 1.5) { this.set('over'); api.scene.scene.start('GroveScene', { mode: run().team.some((m) => m.hp > 0) ? 'pick' : 'lost' }); return; } }
    else player.isInvincible = quiet;
    switch (this.mode) {
      case 'enter': { const len = duel.met ? 0.9 : 1.5; if (this.age > len) { duel.met = true; this.set('fight'); this.rest(0.35); } break; }
      case 'fight': if (this.fellAt) break; if (!this.busy) { const d = hypot(this.to.x - this.x, this.to.y - this.y), v = (this.shield ? 130 : 165) * dt; if (d > v) { this.x += ((this.to.x - this.x) / d) * v; this.y += ((this.to.y - this.y) / d) * v; } this.a = f.aim(this.x, this.y); if (this.t > this.nextAt) this.act(); } break;
      case 'stagger': if (this.age > 3.4) { this.set('fight'); this.rest(0.5); this.part = 0; this.pose('idle'); } break;
      case 'turn': this.turn(dt); break; case 'shatter': this.shatter(dt); break; case 'last': if (!this.fellAt) { this.last(); this.a = f.aim(this.x, this.y); } break;
      case 'fall': { const k = clamp(this.age / 2.3, 0, 1); this.part = 1 + k * 2; if (this.age > 1.2) { this.hold = 'down'; this.y += (min(330, player.y) - this.y) * 2 * dt; } this.flash = max(this.flash, clamp((this.age - 1.7) / 0.6, 0, 1) * 1.5); if (this.age > 2.5) { const me = lead(); me.hp = clamp(player.hp / player.maxHp, 0.01, 1); persist(); this.set('over'); api.scene.scene.start('KiriEndScene', {}); return; } break; }
    }
    npc.isInvincible = !(this.mode === 'stagger' || (this.mode === 'fight' && !this.shield)); npc.incomingDamageMultiplier = this.mode === 'stagger' ? 1.3 : 1; if (duel.phase < 3 && !quiet) duel.hp = clamp(npc.hp / npc.maxHp, 0.001, 1);
    // Ultimates are made for a duel, not for five in a row: they do less here, and less again once one has taken a third of a full bar.
    player.gauntletDamageTakenMult = this.mode === 'last' ? (this.hadHp - player.hp > player.maxHp * 0.33 ? 0.15 : 0.45) : 1;
    f.step(dt); this.stepGraves(); this.chunks?.step(dt); this.offEdge(dt); const still_ = this.mode === 'shatter' && this.age > 1 && this.age < 3.5; this.petals.step(still_ ? 0 : dt, this.chunks ? -20 : -34, this.chunks ? -330 : 42); this.part = max(this.mode === 'fight' ? 0 : this.part, this.part - dt * 1.6); this.flash = max(0, this.flash - dt * 1.8);
    this.cutter.set([...this.world, ...f.cuts], { ghost: f.cuts.length ? 4 : 0, ink: this.mode === 'shatter' && this.strokes && this.age < 2.45 ? 1 : 0, edge: [1, 0.6, 0.8] }); (npc.body as Phaser.Physics.Arcade.Body | null)?.reset(this.x, this.y); if (npc.scaleX !== 1) npc.setScale(1); this.paint(dt);
  }
  private paint(dt: number): void {
    const { f, low, high, top, hud, t } = this, { npc } = this.api; for (const g of [low, high, top, hud]) g.clear(); const last = this.mode === 'last' || this.mode === 'fall', hit = t - this.struck < 0.07;
    if (!this.chunks) { // The line round what he controls: short cuts of green light running along it.
      for (let i = 0; i < 46; i++) { const u = ((i / 46 + t * 0.012) % 1) * 2760, [x, y, a] = u < 880 ? [ROOM.l - 6 + u, ROOM.t - 8, 0] : u < 1380 ? [ROOM.r + 8, ROOM.t - 8 + (u - 880), PI / 2] : u < 2260 ? [ROOM.r + 6 - (u - 1380), ROOM.b + 6, PI] : [ROOM.l - 8, ROOM.b + 6 - (u - 2260), -PI / 2]; poly(low, x, y, a, [[0, 0], [18, -3], [40, 0], [18, 3]], SEAM, 0.5 + 0.35 * sin(t * 3 + i)); } } else this.chunks.draw(low);
    for (const g of this.graves) { const age = t - g.up; drawGrave(low, g.x, g.y, g.seed, g.color, t, { rise: ease.out(clamp(age / 0.5, 0, 1)), dark: duel.phase > 1, gone: g.gone }); if (g.lit && !g.gone) { const k = clamp((t - g.lit) / 0.62, 0, 1); f.warn = g.color; f.ring(low, g.x, g.y, 108, k); f.warn = 0xff2448; drawGrave(high, g.x, g.y, g.seed, g.color, t, { lit: k, dark: duel.phase > 1 }); } else if (g.gone && t - g.gone < 0.45) { const k = (t - g.gone) / 0.45; glow(high, g.x, g.y - 10, 120 * ease.out(k), g.color, 0.9 * (1 - k)); high.lineStyle(9 * (1 - k), 0xffffff, 1 - k); high.strokeCircle(g.x, g.y, 108 * ease.out(k)); } }
    this.ghosts = this.ghosts.filter((g) => t - g.at < 0.34); for (const g of this.ghosts) drawSplice(high, { ...g, t: g.at, flat: g.c, alpha: 0.55 * (1 - (t - g.at) / 0.34), air: true });
    f.draw(low, high); const show_ = clamp((t - this.blink) / 0.12, 0, 1), k = clamp((t - this.holdAt) / this.holdSec, 0, 1), enter = this.mode === 'enter' ? clamp(this.age / 0.9, 0, 1) : 1;
    drawSplice(high, { x: this.x, y: this.y, a: this.a, t, hold: this.mode === 'enter' ? (enter < 0.45 ? 'sheathe' : 'swing') : this.mode === 'stagger' ? 'kneel' : this.hold, k: this.mode === 'enter' ? clamp((enter - 0.45) * 1.8, 0, 1) : k, part: this.part * 5 + (hit ? 2 : 0), flat: hit ? 0xffffff : undefined, alpha: last ? show_ : 1, seam: last ? this.seam : SEAM, eyes: this.mode === 'stagger' ? 0.3 : 1, air: last && this.mode !== 'fall' });
    if (this.shield) { drawShield(high, this.x, this.y, t, 62 + 3 * sin(t * 4), this.crack, this.seam); }
    if (last) for (let i = 0; i < 5; i++) { const a = -PI / 2 + (i - 2) * 0.42, x = this.x + cos(a) * 88, y = this.y + sin(a) * 88, id = duel.used[i], c = id ? ELEMENT_DATA_MAP[id]?.color ?? 0xffffff : 0x2a1626; high.fillStyle(0x14080f, 0.9); high.fillCircle(x, y, 9); high.fillStyle(c, 1); high.fillCircle(x, y, 6.5); if (i === duel.used.length - 1) { high.lineStyle(2, 0xffffff, 0.9); high.strokeCircle(x, y, 10 + sin(t * 10) * 1.5); } }
    this.petals.draw(top, 0.9); if (this.flash > 0) { top.fillStyle(duel.phase === 1 ? 0xffffff : 0xffeaf2, min(1, this.flash)); top.fillRect(-10, -10, 980, 660); }
    if (this.fellAt) { top.fillStyle(INK, 0.75 * clamp((t - this.fellAt) / 1.3, 0, 1)); top.fillRect(-10, -10, 980, 660); }
    // His bar: two lengths of it, cut apart.
    this.name.setVisible(duel.phase < 3); if (duel.phase < 3) { const w = 250, want = npc.hp / npc.maxHp; this.bar += (want - this.bar) * min(1, dt * 7); for (const i of [0, 1]) { const x = 232 + i * (w + 8), y = 535, full = duel.phase === 1 ? (i === 0 ? 1 : want) : i === 0 ? want : 0, was = duel.phase === 1 ? (i === 0 ? 1 : this.bar) : i === 0 ? this.bar : 0; const box = (u: number, c: number, al = 1): void => { if (u > 0.002) hud.fillStyle(c, al), hud.fillPoints([[x, y], [x + w * u, y], [x + w * u - 7, y + 12], [x - 7, y + 12]].map(([p, q]) => new Phaser.Math.Vector2(p, q)), true); }; hud.lineStyle(4, 0x1a0814, 1); hud.strokePoints([[x, y], [x + w, y], [x + w - 7, y + 12], [x - 7, y + 12]].map(([p, q]) => new Phaser.Math.Vector2(p, q)), true, true); box(1, 0x3a1228); box(was, 0xffffff); box(full, this.shield ? SEAM : ROSE); } }
  }

  playerFell(): boolean { if (this.fellAt) return true; const me = lead(); me.hp = 0; me.ult = 0; persist(); this.fellAt = this.t || 0.001; this.f.sound('death-player', this.api.player.x); this.f.shake(400, 0.012); this.busy = true; return true; }
  close(): void { if (this.closing) return; this.closing = true; this.cutter.close(); this.chunks?.close(); this.api.npc.off('damaged', this.onHurt); this.api.npc.off('defeated', this.onDown); const { textures } = this.api.scene.game; for (const k of ['mountain-grove', 'mountain-grove-dark']) if (textures.exists(k)) textures.remove(k); }
  npcCast(): string | null { const id = this.heard; this.heard = null; return id; }
  owns(): boolean { return false; }
  holdsPlayer(): boolean { return !!this.fellAt || this.mode === 'enter' || this.mode === 'shatter' || this.mode === 'fall' || this.mode === 'over'; }
  speedMult(): number { return 1; }
  finish(): Omit<SecretReturn, 'id' | 'won'> { return {}; }
}
const { ceil } = Math;
