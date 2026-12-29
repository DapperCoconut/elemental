import type Phaser from 'phaser';
import { SpreadSection, newLedger, type Ledger } from '../../entities/BodySection';
import { FONT_DISPLAY, FONT_UI } from '../../ui';
import { BROKEN_FLOOR, COURSES, FLOOR_Y, SOUND_FLOOR, STAND, W, mirrored, type Course } from './GlassCourses';
import { GlassKnight, type Anchors, type KnightLook, type PoseName, type Shard } from './GlassKnight';
import { FEET, paneAt, type Pane } from './GlassMove';
import { paintFloor, paintHall } from './GlassRooms';
import type { GlassStage } from './GlassStage';
import { COST, drawStrike, endOf, spent, strikes, type Strike } from './GlassStrikes';
import { GOLD, LEAD, hash, poly, pool, splinter, type G } from './GlassTiles';
import { MOSAIC } from '../../elements/kits/GlassVisuals';
import { drawHazard, drawPane } from './GlassWorks';

/**
 * The fight. Nothing touches them until you have climbed the course that is up and come down on their head: that alone does
 * `SMASH`, and leaves them open for `STUN` seconds. What the element does in that time counts for less the more it has already
 * done, and never for more than `OPEN`, so it takes six landings with the strongest kit and nine with the weakest.
 */
const HP = 2400, SMASH = 268, OPEN = 172, STUN = 8;
/** Given back for a landing, as a part of full health. */
const MEND = 0.1;
const HEAD_W = 62;
const FORM = 2.6, SHAKE = 1.25, TURN = 2.5, DIE = 3.9;

type Mode = 'form' | 'fight' | 'stun' | 'shake' | 'turn' | 'dying' | 'done';
type Move = 'swing' | 'slam' | 'volley' | 'fan' | 'rain' | 'storm';
interface Debris extends Shard { vx: number; vy: number; r: number; spin: number }

export class GlassDuel {
  readonly knight = new GlassKnight();
  mode: Mode = 'form';
  phase = 0;
  /** Landings so far. */
  smashes = 0;
  private modeAt: number;
  /** Which end they stand at. */
  side: 1 | -1 = 1;
  course: Course | null = null; private courseAt = 0; private courseEnd = 0; private used = 0;
  strikes: Strike[] = [];
  private jobs: { at: number; run: () => void }[] = [];
  private nextMove = 0; private last: Move | null = null;
  private sheen = 0; private flash = 0; private openAt = HP; private ward = HP;
  private ghostAt = -9; private ghost = new GlassKnight(); private ghostPose: PoseName = 'back';
  private debris: Debris[] = [];
  private readonly parts: SpreadSection[] = []; private readonly ledger: Ledger = newLedger();
  private readonly room: Phaser.GameObjects.RenderTexture; private readonly gFloor: G;
  private readonly open: Phaser.GameObjects.Text; private hint: Phaser.GameObjects.Text | null;
  private readonly onHurt: () => void;

  constructor(private s: GlassStage) {
    const { scene, npc } = s.api, text = (x: number, y: number, size: number, o: number): Phaser.GameObjects.Text => s.keep(scene.add.text(x, y, '', { fontFamily: FONT_DISPLAY, fontSize: `${size}px`, color: '#f4ffff', stroke: '#05070c', strokeThickness: 4 }).setOrigin(o, 0.5).setDepth(26));
    this.room = s.keep(paintHall(scene)); this.gFloor = s.layer(-44); text(480 - 226, 50, 12, 0).setText('GLASS'); this.open = text(480, 78, 11, 0.5);
    this.hint = s.keep(scene.add.text(480, 112, 'Attacks do nothing to them until you land on their head', { fontFamily: FONT_UI, fontSize: '15px', color: '#f4ffff', stroke: '#05070c', strokeThickness: 4 }).setOrigin(0.5).setDepth(18));
    this.modeAt = s.t; this.floor(SOUND_FLOOR); s.hazards = []; s.home = { x: 140, y: FLOOR_Y - FEET }; s.runner.put(140, FLOOR_Y - FEET); s.spare(2);

    npc.setMaxHp(HP); npc.hp = HP; npc.sizeMult = 1; npc.setScale(1).setActive(true).setVisible(false).setAlpha(0); npc.forceInvisible = true; npc.hideHealthBar(); npc.isInvincible = false; npc.minHpFloor = HP;
    const pb = npc.body as Phaser.Physics.Arcade.Body; pb.enable = true; pb.setCollideWorldBounds(false); pb.setImmovable(true); pb.moves = false; pb.setCircle(58, 24 - 58, 24 - 58);
    npc.damageAbsorber = () => { if (this.mode === 'stun') return false; this.clink(); return true; };
    this.onHurt = () => { if (this.mode === 'stun') this.flash = 1; else this.clink(); if (!this.ledger.busy) { this.ledger.at = scene.time.now; this.ledger.body = true; } };
    npc.on('damaged', this.onHurt);
    for (const r of [44, 46, 40]) { const p = new SpreadSection(scene, npc, r, this.ledger); this.parts.push(p); s.api.addEnemy(p); }
    this.knight.pose('form'); s.sound('boss-intro'); this.follow();
  }

  owns(f: unknown): boolean { return this.parts.includes(f as SpreadSection); }
  /** The scene is on its way out and takes the bodies with it. */
  close(): void { const { npc } = this.s.api; npc.off('damaged', this.onHurt); npc.damageAbsorber = null; npc.minHpFloor = 0; this.parts.length = 0; }

  get x(): number { return this.side > 0 ? STAND : W - STAND; }
  get age(): number { return this.s.t - this.modeAt; }
  private get dir(): 1 | -1 { return this.side > 0 ? -1 : 1; }
  private set(m: Mode): void { this.mode = m; this.modeAt = this.s.t; }
  private after(sec: number, run: () => void): void { this.jobs.push({ at: this.s.t + sec, run }); }

  private look(): KnightLook {
    const { api, t } = this.s, b = this.s.runner.b;
    return { x: this.x, floor: FLOOR_Y, dir: this.dir, t, broken: 1 - Math.max(0, api.npc.hp - 1) / HP, sheen: this.sheen, flash: this.flash, stunned: this.mode === 'stun' || this.mode === 'dying', lookX: b.x, lookY: b.y, formed: this.mode === 'form' ? Math.min(1, this.age / 1.9) : this.mode === 'turn' ? Math.min(1, Math.max(0, (this.age - 1) / 1.1)) : 1 };
  }
  anchors(): Anchors { return this.knight.anchors(this.look()); }

  // ── What attacks do to them ──────────────────────────────────────────

  /** It rings off them. */
  private clink(): void { if (this.mode === 'done' || this.mode === 'dying' || this.sheen > 0.75) return; this.sheen = 1; const a = this.anchors(); this.s.sound('shield-block', a.chest[0], 0.22); this.s.burst(a.chest[0] + this.dir * 40, a.chest[1] + (Math.random() - 0.5) * 120, 3, 160, [0xffffff, 0xdffaff], 9); }

  /** Whatever a kit does to health behind the back of a hit is put right here too. */
  private keepHealth(): void {
    const { npc } = this.s.api;
    if (this.mode === 'stun') {
      const lost = this.openAt - npc.hp; npc.minHpFloor = Math.max(1, this.openAt - OPEN); npc.hp = Math.min(this.ward, Math.max(npc.hp, npc.minHpFloor)); this.ward = npc.hp;
      npc.incomingDamageMultiplier = Math.max(0.06, 1 - lost / OPEN);
    } else { npc.incomingDamageMultiplier = 1; npc.minHpFloor = this.ward; npc.hp = this.ward; }
    npc.isInvincible = this.mode === 'dying' || this.mode === 'done';
  }

  // ── The course ───────────────────────────────────────────────────────

  private floor(f: Pane[]): void { this.base = this.side > 0 ? f : mirrored({ name: '', panes: f, hazards: [], way: [] }).panes; paintFloor(this.gFloor, this.base); this.s.ground = { panes: [...this.base], landed: new Map() }; }
  private base: Pane[] = [];

  private up(i: number): number { const u = Math.min(1, Math.max(0, (this.s.t - this.courseAt - 0.35 - i * 0.16) / 0.5)), d = this.courseEnd ? Math.min(1, Math.max(0, (this.s.t - this.courseEnd) / 0.3)) : 0; return (1 - (1 - u) ** 3) * (1 - d); }
  private raise(): void {
    const three = COURSES[this.phase], c = three[this.used++ % three.length]; this.course = this.side > 0 ? c : mirrored(c); this.courseAt = this.s.t; this.courseEnd = 0;
    const at = new Map(this.course.panes.map((p, i) => [p, i])); this.s.ground = { panes: [...this.base, ...this.course.panes], landed: new Map(), gone: (p) => { const i = at.get(p); return i !== undefined && this.up(i) < 0.85; } };
    this.s.hazards = this.course.hazards; this.s.sound('crystal-chime'); this.s.sound('stone-rise');
    this.course.panes.forEach((p, i) => this.after(0.35 + i * 0.16, () => this.s.burst(p.x + p.w / 2, p.y + 20, 5, 150)));
  }
  private lower(): void { if (!this.course || this.courseEnd) return; this.courseEnd = this.s.t; this.s.sound('ice-shatter'); for (const p of this.course.panes) { const a = paneAt(p, this.s.t); this.s.burst(a.x + p.w / 2, a.y, 9, 230); } }

  // ── The round ────────────────────────────────────────────────────────

  update(dt: number): void {
    const { s } = this, { api, t } = s, b = s.runner.b, { age } = this;
    for (const j of this.jobs.filter((q) => q.at <= t)) j.run(); this.jobs = this.jobs.filter((q) => q.at > t);
    this.sheen = Math.max(0, this.sheen - dt * 2.4); this.flash = Math.max(0, this.flash - dt * 6);
    if (this.hint && t - this.hintFrom > 9) { this.hint.destroy(); this.hint = null; }
    s.runner.held = (this.mode === 'form' && age < 1.2) || this.mode === 'done';
    s.live = this.mode === 'fight' && t - this.courseAt > 1.2;
    switch (this.mode) {
      case 'form': if (age > 0.1 && this.knight.posed === 'form' && age > 1.7) { this.knight.pose('spread', 5); s.sound('judgement'); this.shake(400, 0.006); } if (age > FORM) this.fight(1.4); break;
      case 'fight': this.think(); this.landing(); break;
      case 'stun': if (age >= STUN) this.wake(); break;
      case 'shake': if (age > SHAKE) { const p = api.npc.hp <= HP / 3 ? 2 : api.npc.hp <= (HP * 2) / 3 ? 1 : 0; if (p !== this.phase) this.turn(p); else this.fight(1); } break;
      case 'turn': if (age > TURN) this.fight(1.2); break;
      case 'dying': if (age > DIE) { this.set('done'); if (!api.gameEnded()) api.victory(); } break;
    }
    // Nobody gets past them, and nobody stands inside them.
    const top = this.anchors().top, wide = this.mode === 'stun' ? 74 : 66, clear = b.y + FEET < top + 14, inner = this.x + this.dir * wide, solid = this.mode !== 'done' && this.mode !== 'dying' && !(this.mode === 'turn' && age < 2) && !clear;
    s.runner.min = this.side < 0 ? (solid ? inner : W - STAND - 60) : 38; s.runner.max = this.side > 0 ? (solid ? inner : STAND + 60) : W - 38;
    this.keepHealth(); this.follow(); this.settle(dt); this.draw(dt);
  }
  private readonly hintFrom = this.s.t;

  private shake(ms: number, k: number): void { this.s.api.scene.cameras.main.shake(ms, k); }

  private fight(wait: number): void { this.set('fight'); this.knight.pose('idle', 6); this.raise(); this.nextMove = this.s.t + wait; }

  /** Down on their head from above. */
  private landing(): void {
    const { s } = this, b = s.runner.b, a = this.anchors(), feet = b.y + FEET;
    if (b.vy < 40 || Math.abs(b.x - a.head[0]) > HEAD_W || feet < a.top - 4 || feet > a.top + 30) return;
    this.smash();
  }

  smash(): void {
    const { s } = this, { npc, player } = s.api, a = this.anchors(), b = s.runner.b;
    this.smashes++; this.jobs = []; this.strikes = []; this.set('stun'); this.knight.pose('reel', 16); this.after(0.22, () => { if (this.mode === 'stun') { this.knight.pose('stun', 9); s.sound('piano-crash', this.x); this.shake(260, 0.008); } });
    s.runner.knock(this.dir * 150, -430, 0.22); s.spare(0.8);
    this.ward -= SMASH; npc.minHpFloor = 0; npc.hp = Math.max(1, this.ward); this.ward = this.openAt = npc.hp; npc.isInvincible = false; npc.incomingDamageMultiplier = 1; npc.emit('damaged', SMASH); this.flash = 1;
    s.sound('crystal-shatter', a.head[0], 0); s.sound('gravity-slam', a.head[0]); this.shake(420, 0.014); s.burst(a.head[0], a.top, 34, 420); s.burst(a.chest[0], a.chest[1], 16, 300, [0xffffff, 0xffd98a]);
    this.ghostAt = -9; if (player.hp < player.maxHp) player.heal(Math.round(player.maxHp * MEND));
    // The course is only something to stand on now.
    if (npc.hp <= 1) this.die();
  }

  private wake(): void {
    const { s } = this, b = s.runner.b; if (this.s.api.npc.hp <= 1) { this.die(); return; }
    this.ward = this.s.api.npc.hp; this.set('shake'); this.knight.pose('spread', 12); s.sound('sonic-pulse', this.x); this.shake(350, 0.008); this.lower();
    // Thrown clear, not hurt.
    const near = 1 - Math.min(1, Math.abs(b.x - this.x) / 640); s.runner.knock(this.dir * (260 + near * 420), -300 - near * 160, 0.35); s.spare(1.2); s.burst(this.x, FLOOR_Y - 190, 26, 460);
  }

  /** They come apart, the hall changes, and they come together at the other end. */
  private turn(p: number): void {
    const { s } = this; this.set('turn'); this.wreck(260); s.sound('boss-phase'); s.sound('crystal-shatter', this.x, 0); this.phase = p; this.used = 0; this.course = null; this.jobs = [];
    this.after(0.9, () => { this.side = this.side > 0 ? -1 : 1; this.knight.pose('form', 99); const f = p === 2 ? BROKEN_FLOOR : SOUND_FLOOR; if (p === 2) { this.shake(700, 0.012); s.sound('quake'); for (let i = 0; i < 9; i++) s.burst(270 + i * 50, FLOOR_Y, 6, 300); }
      const { b } = s.runner; this.floor(f); s.home = { x: this.side > 0 ? 120 : W - 120, y: FLOOR_Y - FEET }; if (Math.abs(b.x - this.x) < 170) s.runner.knock(this.dir * 520, -340, 0.5); s.spare(1.4); });
    this.after(1.9, () => { this.knight.pose('spread', 7); s.sound('judgement', this.x); });
  }

  private die(): void {
    const { s } = this; s.api.npc.hp = 1; this.ward = 1; this.set('dying'); this.jobs = []; this.strikes = []; s.live = false; this.knight.pose('reel', 5); s.spare(99);
    for (let i = 0; i < 9; i++) this.after(0.15 + i * 0.2, () => { const a = this.anchors(), p = [a.head, a.chest, a.hips][i % 3]; s.burst(p[0] + (hash(i) - 0.5) * 90, p[1] + (hash(i + 4) - 0.5) * 60, 10, 300, [0xffffff, ...MOSAIC]); s.sound('ice-shatter', p[0], 0); this.flash = 1; this.shake(120, 0.004 + i * 0.001); });
    this.after(2, () => { this.wreck(620); this.gone = true; this.lower(); s.sound('crystal-shatter', this.x, 0); s.sound('explosion-large', this.x); s.sound('holy-chord'); this.shake(900, 0.018); s.api.scene.cameras.main.flash(320, 255, 250, 235); s.burst(this.x, FLOOR_Y - 200, 70, 640); });
  }
  gone = false;

  private wreck(speed: number): void {
    const cy = FLOOR_Y - 190; for (const p of this.knight.shards({ ...this.look(), formed: 1 })) { const a = Math.atan2(p.y - cy, p.x - this.x) + (Math.random() - 0.5) * 0.5, v = speed * (0.4 + Math.random() * 0.8); this.debris.push({ ...p, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.55, r: 0, spin: (Math.random() - 0.5) * 11 }); }
  }
  private settle(dt: number): void {
    for (const d of this.debris) { d.vy += 820 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.r += d.spin * dt; if (d.y > FLOOR_Y - 4 && d.vy > 0 && this.base.some((p) => d.x > p.x && d.x < p.x + p.w)) { if (d.vy > 150) this.s.sound('crystal-chime', d.x, 0.07); d.y = FLOOR_Y - 4; d.vy *= -0.32; d.vx *= 0.6; d.spin *= 0.5; } }
    this.debris = this.mode === 'turn' ? (this.age > 1 ? [] : this.debris) : this.mode === 'dying' || this.mode === 'done' ? this.debris : [];
  }

  // ── What they do ─────────────────────────────────────────────────────

  private think(): void {
    const { s } = this, { t } = s, b = s.runner.b;
    for (const q of this.strikes) if (t >= q.at && !s.spared && strikes(q, b.x, b.y, t)) { s.hurt(COST[q.kind], q.kind === 'wave' ? b.x - q.dir : q.kind === 'shot' ? b.x - Math.cos(q.a) : q.x, q.kind === 'wave' ? 330 : 240); break; }
    this.strikes = this.strikes.filter((q) => { if (!spent(q, t)) return true; if (q.kind !== 'wave' || !q.big) s.burst(...endOf(q, t), q.kind === 'rain' ? 9 : 4, 170); if (q.kind === 'rain') s.sound('ice-shatter', q.x, 0.12); return false; });
    if (t < this.nextMove) return;
    const low = b.y > FLOOR_Y - 90, pool: [Move, number][] = [['swing', low ? 5 : 1.2], ['slam', 3], ['volley', low ? 2 : 3.2], ['fan', this.phase > 0 ? 2.4 : 1.2], ['rain', this.phase > 0 ? 2.6 : 1.6], ['storm', this.phase > 1 ? 3 : 0]], from = pool.filter(([m, w]) => w > 0 && m !== this.last);
    let n = Math.random() * from.reduce((k, [, w]) => k + w, 0), move = from[0][0]; for (const [m, w] of from) { n -= w; if (n <= 0) { move = m; break; } }
    this.strike(move);
  }

  /** One of theirs, now. The next waits for the end of it and a breath. */
  strike(move: Move): void {
    const { s } = this, { t } = s, { x, dir, phase } = this, b = s.runner.b, quick = 1 - phase * 0.12; this.last = move; let len = 1;
    const rest = (): void => { if (this.mode === 'fight') this.knight.pose('idle', 6); };
    switch (move) {
      case 'swing': {
        const warn = 1 * quick, end = dir > 0 ? W + 40 : -40; this.knight.pose('back', 8); s.sound('time-warp', x);
        this.strikes.push({ kind: 'wave', born: t, at: t + warn, x: x + dir * 70, dir, speed: 760, end, h: 48, w: 62, big: true });
        this.after(warn - 0.06, () => { this.knight.pose('sweep', 20); s.sound('slash', x); this.shake(120, 0.004); }); this.after(warn + 0.5, rest); len = warn + 0.8;
        if (phase > 0) {
          // The reflection does the same, late, from the other end.
          const late = warn + 1.05 * quick; this.ghostAt = t + 0.3; this.ghostPose = 'back'; this.strikes.push({ kind: 'wave', born: t + warn * 0.5, at: t + late, x: W - x - dir * 70, dir: -dir as 1 | -1, speed: 700, end: x + dir * 60, h: 48, w: 62, big: true, ghost: true });
          this.after(late - 0.06, () => { this.ghostPose = 'sweep'; s.sound('slash', W - x); }); len = late + 0.7;
        }
        break;
      }
      case 'slam': {
        const warn = 1.05 * quick, times = phase > 1 ? 2 : 1; s.sound('beam-charge', x);
        for (let i = 0; i < times; i++) this.after(i * (warn + 0.25), () => {
          this.knight.pose('raise', 9); const now = s.t, q: Strike = { kind: 'fall', born: now, at: now + warn, x: b.x, w: 66 }; this.strikes.push(q);
          // It follows for the first half and holds for the second.
          for (let k = 1; k < 9; k++) this.after((warn * 0.5 * k) / 8, () => { q.x = Math.max(50, Math.min(W - 50, b.x)); });
          this.after(warn, () => {
            this.knight.pose('down', 20); this.shake(240, 0.009); s.sound('stone-slam', q.x); s.sound('crystal-shatter', q.x); s.burst(q.x, FLOOR_Y - 8, 16, 330);
            const on = this.base.find((p) => q.x >= p.x && q.x <= p.x + p.w); if (!on) return;
            for (const d of [-1, 1] as const) this.strikes.push({ kind: 'wave', born: s.t, at: s.t + 0.12, x: q.x + d * 34, dir: d, speed: 310, end: d > 0 ? Math.min(on.x + on.w, x > q.x ? x - 60 : W) : Math.max(on.x, x < q.x ? x + 60 : 0), h: 36, w: 40, big: false });
          }); this.after(warn + 0.45, rest);
        }); len = times * (warn + 0.3) + 0.5; break;
      }
      case 'volley': {
        const n = 3 + phase; this.knight.pose('point', 8);
        for (let i = 0; i < n; i++) this.after(0.35 + i * 0.36, () => { const [ox, oy] = this.anchors().off; s.sound('crystal-chime', ox, 0); this.strikes.push({ kind: 'shot', born: s.t, at: s.t + 0.5, x: ox + dir * 14, y: oy, a: Math.atan2(b.y - oy, b.x - ox), speed: 330 }); this.after(0.5, () => s.sound('ice-shard', ox)); });
        len = 0.35 + n * 0.36 + 0.5; this.after(len, rest); break;
      }
      case 'fan': {
        const n = 5 + phase * 2, warn = 0.8 * quick; this.knight.pose('point', 8);
        this.after(0.3, () => { const [ox, oy] = this.anchors().off, aim = Math.atan2(b.y - oy, b.x - ox); for (let i = 0; i < n; i++) this.strikes.push({ kind: 'shot', born: s.t, at: s.t + warn, x: ox + dir * 14, y: oy, a: aim + (i - (n - 1) / 2) * 0.235, speed: 240 }); s.sound('prism', ox); this.after(warn, () => { s.sound('ice-shard', ox); s.sound('whoosh', ox); }); });
        len = 0.5 + warn; this.after(len, rest); break;
      }
      case 'rain': {
        const n = 6 + phase, gap = (W - 250) / n, warn = 0.95 * quick, x0 = this.side > 0 ? 50 : 200, off = Math.random() * gap; this.knight.pose('raise', 8); s.sound('wings', x);
        for (let i = 0; i < n; i++) { const px = x0 + ((i * gap + off) % (n * gap)), at = t + warn + ((i * 5) % n) * 0.17; this.strikes.push({ kind: 'rain', born: at - warn, at, x: px, speed: 430, end: this.under(px, at) }); }
        len = warn + n * 0.17 + 0.5; this.after(len, rest); break;
      }
      case 'storm': {
        const n = 13, warn = 0.95, a0 = Math.random() * Math.PI; this.knight.pose('spread', 8); s.sound('beam-charge', x);
        this.after(0.35, () => { const [ox, oy] = this.anchors().chest; for (let i = 0; i < n; i++) this.strikes.push({ kind: 'shot', born: s.t, at: s.t + warn - 0.35, x: ox, y: oy, a: a0 + (i / n) * Math.PI * 2, speed: 205 }); }); this.after(warn, () => { s.sound('explosion-small', x); this.shake(150, 0.005); }); len = warn + 0.7; this.after(len, rest); break;
      }
    }
    this.nextMove = t + len + [1.25, 0.95, 0.7][phase];
  }

  /** What a pane let go at `x` meets first: a still piece of the course, or the floor. */
  private under(x: number, at: number): number { const c = this.course?.panes ?? [], ys = c.filter((p) => !p.glide && at > this.courseAt + 1 && x > p.x - 14 && x < p.x + p.w + 14).map((p) => p.y - 14); return Math.min(this.base.some((p) => x > p.x && x < p.x + p.w) ? FLOOR_Y - 14 : 640, ...ys); }

  // ── Their body, and the look of it ───────────────────────────────────

  private follow(): void {
    const { npc } = this.s.api, away = this.gone || (this.mode === 'turn' && this.age > 0.05 && this.age < 1.7), a = this.anchors(), pb = npc.body as Phaser.Physics.Arcade.Body | null, at = (y: number): number => (away ? -400 : y);
    if (npc.scaleX !== 1) npc.setScale(1); if (npc.visible) npc.setVisible(false); if (pb) { pb.moves = false; pb.reset(this.x + this.dir * 8, at(a.chest[1] + 26)); }
    const [head, legs, side] = this.parts; head?.place(a.head[0], at(a.head[1] + 4)); legs?.place(this.x, at(Math.min(FLOOR_Y - 46, a.hips[1] + 62))); side?.place(this.x + this.dir * 26, at(Math.min(FLOOR_Y - 34, a.hips[1] + 10)));
  }

  private draw(dt: number): void {
    const { s } = this, { t } = s, back = s.gBack, g = s.gCourse, body = s.gBody, front = s.gFront, top = s.gTop;
    back.clear(); g.clear(); body.clear(); front.clear(); top.clear();
    // The rose window burns, and dims while they are down.
    const glow = this.mode === 'stun' ? 0.05 : 0.12 + Math.sin(t * 1.3) * 0.03; pool(back, 480, 282, 220, 220, [0xfff0d0, 0xcfe0ff, 0xffb0a0][this.phase], glow);
    for (let i = 0; i < 16; i++) { const a = t * 0.06 + (i / 16) * Math.PI * 2; back.lineStyle(14, MOSAIC[i % 7], 0.035); back.lineBetween(480, 282, 480 + Math.cos(a) * 620, 282 + Math.sin(a) * 620); }
    if (this.course) this.course.panes.forEach((p, i) => { const u = this.up(i); drawPane(g, p, s.ground, t, u); if (p.y < FLOOR_Y && u > 0 && u < 0.9) { g.lineStyle(3, 0xdffaff, (1 - u) * 0.6); g.lineBetween(p.x + p.w / 2, FLOOR_Y, p.x + p.w / 2, p.y + 12); } });
    s.drawPlayer();
    this.knight.update(dt);
    if (this.mode === 'fight' && t > this.ghostAt && t < this.ghostAt + 2.6) { const u = Math.min(1, (t - this.ghostAt) * 3, (this.ghostAt + 2.6 - t) * 3); this.ghost.pose(this.ghostPose, this.ghostPose === 'sweep' ? 20 : 9); this.ghost.update(dt); this.ghost.draw(g, { ...this.look(), x: W - this.x, dir: -this.dir as 1 | -1, ghost: 0.42 * u, sheen: 0, flash: 0 }); }
    if (!this.gone && !(this.mode === 'turn' && this.age < 1)) this.knight.draw(body, this.look());
    for (const d of this.debris) { const c = Math.cos(d.r), n = Math.sin(d.r), pts = d.pts.map(([x, y]) => [d.x + x * c - y * n, d.y + x * n + y * c] as [number, number]); body.fillStyle(d.c, 0.95); poly(body, pts); body.lineStyle(1.4, LEAD, 0.9); body.strokePoints(pts.map(([x, y]) => ({ x, y })) as Phaser.Math.Vector2[], true, true); body.fillStyle(0xffffff, 0.25); poly(body, [pts[0], pts[1], [d.x, d.y]]); }
    // Ringing off them: a shell of light that is only there when something meets it.
    if (this.sheen > 0 && !this.gone) { const a = this.anchors(), k = this.sheen; for (let i = 0; i < 3; i++) { const r = 1 + (1 - k) * 0.12 + i * 0.05; body.lineStyle(3 - i, i ? 0xbff4ff : 0xffffff, k * (0.9 - i * 0.25)); body.strokeEllipse(this.x + this.dir * 4, (a.top + FLOOR_Y) / 2, 178 * r, (FLOOR_Y - a.top + 30) * r); } }
    if (this.mode === 'fight' && this.course && t - this.courseAt > 1.4) this.mark(top);
    if (this.courseAt && !this.courseEnd && this.mode === 'fight') for (const h of s.hazards) drawHazard(front, h, t, Math.min(1, (t - this.courseAt) / 1.2));
    for (const q of this.strikes) if (t >= q.born) drawStrike(front, q, t);
    s.drawBits(top, dt); this.bar();
  }

  /** An arrow over the head once you are high enough to use it. */
  private mark(g: G): void { const a = this.anchors(), b = this.s.runner.b; if (b.y > a.top + 90) return; const y = a.top - 34 + Math.sin(this.s.t * 6) * 5; for (let i = 0; i < 2; i++) { g.lineStyle(6 - i * 3, i ? 0xffe08a : LEAD, 0.95); g.lineBetween(a.head[0] - 13, y - 9, a.head[0], y + 3); g.lineBetween(a.head[0], y + 3, a.head[0] + 13, y - 9); } }

  private bar(): void {
    const g = this.s.gBar, { npc } = this.s.api, w = 452, x = 480 - w / 2, y = 59, k = Math.max(0, npc.hp <= 1 ? 0 : npc.hp / HP); g.clear();
    const on = Math.min(1, this.mode === 'form' ? this.age / 1.5 : 1);
    g.fillStyle(LEAD, 0.95); poly(g, [[x - 9, y + 5], [x - 3, y - 3], [x + w + 3, y - 3], [x + w + 9, y + 5], [x + w + 3, y + 13], [x - 3, y + 13]]); g.fillStyle(0x2a3448, 1); g.fillRect(x, y, w, 10);
    // Filled with panes, one shade each.
    for (let i = 0; i < 24; i++) { const a = i / 24, e = Math.min(k * on, (i + 1) / 24); if (e <= a) break; g.fillStyle([0x4fb3e8, 0x48d6c8, 0xa86fe0, 0xf07ab8][i % 4], 1); g.fillRect(x + a * w, y, (e - a) * w - 1, 10); } g.fillStyle(0xffffff, 0.35); g.fillRect(x, y, w * k * on, 3);
    for (const u of [1 / 3, 2 / 3]) { g.fillStyle(LEAD, 1); g.fillRect(x + w * u - 2, y - 3, 4, 16); g.fillStyle(GOLD, 1); g.fillRect(x + w * u - 1, y - 2, 2, 14); }
    for (let i = 0; i < 3; i++) splinter(g, x + w - 8 - i * 17, y - 9, -Math.PI / 2, 15, i < 3 - this.phase ? 0xf2b33d : 0x3a4458, 1);
    const left = this.mode === 'stun' ? Math.max(0, STUN - this.age) : 0;
    if (left > 0) { g.fillStyle(LEAD, 0.95); g.fillRect(480 - 122, y + 14, 244, 10); g.fillStyle(0x5a3a10, 1); g.fillRect(480 - 120, y + 16, 240, 6); g.fillStyle(left < 2 ? 0xe8504a : 0xffc860, 1); g.fillRect(480 - 120, y + 16, (240 * left) / STUN, 6); }
    const said = left > 0 ? `STUNNED  ${left.toFixed(1)}` : ''; if (this.open.text !== said) this.open.setText(said); this.open.setPosition(480, y + 32);
  }
}
