import Phaser from 'phaser';
import { Sfx } from '../../audio';
import { Fighter } from '../../entities/Fighter';
import { beatOn, drawBeam, drawBlast, drawBubble, drawLane, drawLifeline, drawMinion, drawOrb, drawPool, drawRing, drawShot, drawTide } from './VenomLooks';
import { FLOOR, TAU, type Beam, type Blast, type Bubble, type FloorSpec, type G, type Lane, type Minion, type Orb, type Pal, type Pool, type Ring, type Shot, type ShotSpec, type Strain, type Tide, type Venom } from './VenomTypes';

/** What the fight needs from the arena. */
export interface VenomArenaApi {
  get scene(): Phaser.Scene;
  get player(): Fighter;
  /** Venom's head is the arena's `npc`, so every kit already aims at him. */
  get npc(): Fighter;
  get width(): number;
  get height(): number;
  addEnemy(f: Fighter): void;
  removeEnemy(f: Fighter): void;
  spawnHitFlash(x: number, y: number, color: number): void;
  bossVictory(outcome?: BossOutcome): void;
  /** Keeps a click on one of the two endings from firing the click ability too. */
  setPointerLatched(latched: boolean): void;
}
export type BossOutcome = 'spare' | 'kill';

const PR = 14, MINION_CAP = 8, BUBBLE_HP = 20, BLAST_R = 78;
const clamp = Phaser.Math.Clamp;
const wrap = (a: number): number => Phaser.Math.Angle.Wrap(a);

/**
 * Everything of Venom's that is not Venom: shots, puddles, marks, beams, bubbles and brood, and what each does to the player.
 * Strains reach it through the `Venom` interface; `VenomKit` adds the boss himself.
 */
export abstract class VenomField implements Venom {
  now = 0;
  hard = false;
  mem: Record<string, number> = {};
  bubbles: Bubble[] = [];
  minions: Minion[] = [];
  pools: Pool[] = [];
  shots: Shot[] = [];
  protected orbs: Orb[] = [];
  protected blasts: Blast[] = [];
  protected beams: Beam[] = [];
  protected rings: Ring[] = [];
  protected tides: Tide[] = [];
  protected lanes: Lane[] = [];
  private pulls: { x: number; y: number; force: number; until: number }[] = [];
  private tasks: { at: number; fn: () => void }[] = [];
  private sparks: { x: number; y: number; r: number; color: number; born: number }[] = [];
  private slowMult = 1; private slowUntil = 0;
  private darkTo = 0; private darkUntil = 0; private darkNow = 0;
  private slideX = 0; private slideY = 0;
  private shotN = 0;
  /** Nothing of his lands while this is up: between phases, and at the end. */
  protected truce = true;

  protected gFloor!: G; protected gWarn!: G; protected gMid!: G; protected gDark!: G; protected gTop!: G;

  constructor(protected api: VenomArenaApi) {}

  abstract get strain(): Strain;
  abstract get hx(): number;
  abstract get hy(): number;
  abstract get ha(): number;
  /** The nearest bit of him within `r` of a point. */
  protected abstract bodyWithin(x: number, y: number, r: number): boolean;
  /** One of his own bubbles got him. */
  protected abstract scald(amount: number, x: number, y: number): void;
  protected abstract healerDue(): boolean;

  get player(): Fighter { return this.api.player; }

  // ── What strains call ────────────────────────────────────────────────

  after(ms: number, fn: () => void): void { this.tasks.push({ at: this.now + ms, fn }); }
  aim(x = this.hx, y = this.hy): number { return Math.atan2(this.player.y - y, this.player.x - x); }
  floorAt(x: number, y: number): { x: number; y: number } { return { x: clamp(x, FLOOR.l + 24, FLOOR.r - 24), y: clamp(y, FLOOR.t + 24, FLOOR.b - 24) }; }
  sound(name: string): void { Sfx.playAt(name, this.hx); }
  shake(ms: number, force: number): void { this.api.scene.cameras.main.shake(ms, force); }
  spark(x: number, y: number, r: number, color: number): void { this.sparks.push({ x, y, r, color, born: this.now }); }
  heal(n: number): void { if (!this.truce) this.api.npc.heal(n); }
  pull(x: number, y: number, force: number, ms: number): void { this.pulls.push({ x, y, force, until: this.now + ms }); }
  slow(mult: number, ms: number): void { if (this.now > this.slowUntil || mult <= this.slowMult) { this.slowMult = mult; this.slowUntil = this.now + ms; } }
  dark(strength: number, ms: number): void { if (this.now > this.darkUntil || strength >= this.darkTo) { this.darkTo = strength; this.darkUntil = this.now + ms; } }
  getPlayerSpeedMult(): number { return this.now < this.slowUntil ? this.slowMult : 1; }

  shot(x: number, y: number, a: number, over: Partial<ShotSpec> = {}): Shot {
    const { n: _n, every: _e, spread: _s, fan: _f, ...base } = this.strain.shot;
    const s: Shot = { ...base, ...over, x, y, a, born: this.now, pal: this.strain.pal, n: this.shotN++ };
    this.shots.push(s); return s;
  }
  pool(x: number, y: number, over: Partial<FloorSpec> = {}): Pool {
    const spec = { ...this.strain.floor, ...over }, p: Pool = { x, y, r: spec.r, spec, pal: this.strain.pal, born: this.now, dies: this.now + spec.ms, hitAt: this.now + 300, seed: Math.random() };
    // The floor is never allowed to fill up with what lasts.
    if (spec.ms > 3000) { const old = this.pools.filter((o) => o.spec.ms > 3000 && o.dies > this.now + 700); if (old.length > 24) old[0].dies = this.now + 650; }
    this.pools.push(p); return p;
  }
  blast(x: number, y: number, r: number, warn: number, dmg: number, over: Partial<Blast> = {}): void { this.blasts.push({ x, y, r, born: this.now, at: this.now + warn, dmg, pal: this.strain.pal, ...over }); }
  beam(over: Partial<Beam> & { warn: number; ms: number }): Beam {
    const { warn, ms, ...o } = over;
    const b: Beam = { x: this.hx, y: this.hy, a: this.ha, mouth: true, off: 0, w: 50, len: 1200, born: this.now, fires: this.now + warn, ends: this.now + warn + ms, dmg: 22, spin: 0, hitAt: 0, pal: this.strain.pal, look: this.strain.beam.look, ...o };
    this.beams.push(b); return b;
  }
  ring(x: number, y: number, over: Partial<Ring> = {}): void { this.rings.push({ x, y, r: 20, v: 260, max: 600, band: 26, dmg: 20, gap: 0, half: 0.45, hit: false, pal: this.strain.pal, born: this.now, ...over }); }
  tide(over: Partial<Tide> & { warn: number }): void {
    const { warn, ...o } = over, axis = o.axis ?? 'x', dir = o.dir ?? 1;
    this.tides.push({ axis, dir, pos: axis === 'x' ? (dir > 0 ? FLOOR.l : FLOOR.r) : (dir > 0 ? FLOOR.t : FLOOR.b), v: 220, gap: 300, half: 70, thick: 30, dmg: 24, hit: false, at: this.now + warn, pal: this.strain.pal, look: 'water', ...o });
  }
  lane(x: number, y: number, a: number, over: Partial<Lane> & { warn?: number } = {}): void { const { warn = 850, ...o } = over; this.lanes.push({ x, y, a, len: 900, w: 60, born: this.now, at: this.now + warn, ms: 700, dmg: 24, hit: false, pal: this.strain.pal, look: 'slug', ...o }); }

  hurt(amount: number, x: number, y: number): void {
    const p = this.player;
    if (this.truce || amount <= 0 || !p.active || p.hp <= 0) return;
    p.takeDamage(Math.max(1, Math.round(amount * this.strain.dmg * (this.hard ? 1.12 : 1))));
    this.api.spawnHitFlash(x, y, this.strain.pal.glow);
  }

  // ── Bodies ───────────────────────────────────────────────────────────

  /** An unseen fighter the player can shoot. */
  private flesh(x: number, y: number, r: number, hp: number, name: string): Fighter {
    const f = new Fighter(this.api.scene, x, y, 'elem-venom-beast', { id: 'venom-spawn', name, color: this.strain.pal.lit, emoji: '', abilities: [] }, hp, 0);
    f.setAlpha(0); f.forceInvisible = true; f.hideHealthBar();
    const b = f.body as Phaser.Physics.Arcade.Body;
    b.setCircle(r, f.width / 2 - r, f.height / 2 - r); b.setCollideWorldBounds(false); b.setImmovable(true); b.moves = false;
    this.api.addEnemy(f); return f;
  }
  private drop(f: Fighter): void { this.api.removeEnemy(f); f.removeAllListeners('defeated'); if (f.active) f.destroy(); }
  private put(f: Fighter, x: number, y: number): void { if (!f.active) return; f.setPosition(x, y); (f.body as Phaser.Physics.Arcade.Body | null)?.reset(x, y); }
  ownsEnemy(f: Fighter): boolean { return this.bubbles.some((b) => b.body === f) || this.minions.some((m) => m.body === f) || this.orbs.some((o) => o.body === f); }

  bubble(x: number, y: number, fromX = this.hx, fromY = this.hy): void {
    const p = this.floorAt(x, y), spec = this.strain.bubble, body = this.flesh(p.x, p.y, spec.r, BUBBLE_HP, 'Bubble');
    const b: Bubble = { body, spec, pal: this.strain.pal, x: p.x, y: p.y, fx: fromX, fy: fromY, born: this.now, lands: this.now + 650, seed: Math.random() * TAU, dead: false, hatchAt: this.now + 3800 + Math.random() * 1500, mem: 0, size: 1 };
    body.isInvincible = true; body.once('defeated', () => this.pop(b)); this.bubbles.push(b);
  }
  /** It goes off, and does not care who is stood by it. */
  protected pop(b: Bubble): void {
    if (b.dead) return;
    b.dead = true; this.drop(b.body);
    const r = BLAST_R * b.size;
    this.sound('slime-splat'); this.spark(b.x, b.y, r, b.pal.glow); this.spark(b.x, b.y, r * 0.6, b.pal.hot);
    if (this.truce) return;
    if (Math.hypot(this.player.x - b.x, this.player.y - b.y) < r + PR * 0.5) this.hurt(20, this.player.x, this.player.y);
    if (this.bodyWithin(b.x, b.y, r)) this.scald(30, b.x, b.y);
    for (const p of this.pools) if (p.spec.fx === 'fuse' && p.litAt === undefined && Math.hypot(p.x - b.x, p.y - b.y) < r + p.r) p.litAt = this.now + 200;
    this.strain.bubble.burst?.(this, b);
  }
  /** The laser went through it: no bang, but something was in there. */
  protected crack(b: Bubble): void { if (b.dead) return; b.dead = true; this.drop(b.body); this.sound('bubble'); this.spark(b.x, b.y, 46, b.pal.hot); this.hatch(b.x, b.y, this.brood().n); }
  private brood(): Strain['brood'] { const s = this.strain; return s.broods ? s.broods[Math.floor(Math.random() * s.broods.length)] : s.brood; }
  hatch(x: number, y: number, n = 1, only?: Strain['brood'], runt = false): void {
    for (let i = 0; i < n && this.minions.length < MINION_CAP; i++) {
      const base = only ?? this.brood(), healer = !runt && this.healerDue(), spec = runt ? { ...base, hp: base.hp * 0.45, r: base.r * 0.72, v: base.v * 1.2, dmg: base.dmg * 0.6 } : healer ? { ...base, hp: base.hp * 1.4, beh: 'shoot' as const } : base;
      const a = Math.random() * TAU, q = this.floorAt(x + Math.cos(a) * 16, y + Math.sin(a) * 16), body = this.flesh(q.x, q.y, spec.r * 1.15, Math.round(spec.hp), 'Spawn');
      const m: Minion = { body, spec, pal: this.strain.pal, x: q.x, y: q.y, a, born: this.now, biteAt: this.now + 600, actAt: this.now + 700 + Math.random() * 900, seed: Math.random() * TAU, dead: false, mode: 0, aux: a, used: runt, healer, vx: Math.cos(a) * spec.v, vy: Math.sin(a) * spec.v };
      if (healer) this.sound('heal');
      body.once('defeated', () => this.slay(m)); this.minions.push(m);
    }
  }
  private slay(m: Minion): void {
    if (m.dead) return; m.dead = true; this.drop(m.body); this.spark(m.x, m.y, m.spec.r * 2.2, m.pal.glow); this.sound('slime-splat');
    if (this.truce) return;
    if (m.spec.beh === 'split' && !m.used) this.after(1, () => this.hatch(m.x, m.y, 2, m.spec, true));
    // Whatever you kill of these gets up once more, half alive.
    if (m.spec.beh === 'rise' && !m.used) this.after(1300, () => this.hatch(m.x, m.y, 1, m.spec, true));
    if (m.spec.beh === 'bomb') { this.spark(m.x, m.y, 60, m.pal.hot); if (Math.hypot(this.player.x - m.x, this.player.y - m.y) < 60) this.hurt(m.spec.dmg * 0.7, this.player.x, this.player.y); }
  }
  /** A slow one, for the hard fight. */
  protected orb(a: number): void { const body = this.flesh(this.hx, this.hy, 24, 10, 'Venom'), o: Orb = { body, x: this.hx, y: this.hy, a, born: this.now, dead: false, pal: this.strain.pal }; body.once('defeated', () => { if (o.dead) return; o.dead = true; this.drop(body); this.spark(o.x, o.y, 40, o.pal.glow); this.sound('bubble'); }); this.orbs.push(o); }

  // ── Every frame ──────────────────────────────────────────────────────

  protected runTasks(): void { const due = this.tasks.filter((t) => t.at <= this.now); if (!due.length) return; this.tasks = this.tasks.filter((t) => t.at > this.now); for (const t of due) t.fn(); }

  protected updateField(dt: number): void {
    const p = this.player, now = this.now, near = (x: number, y: number, r: number): boolean => Math.hypot(p.x - x, p.y - y) < r + PR;
    let mx = 0, my = 0;
    // Shots.
    for (const s of this.shots) {
      const age = now - s.born; s.stalled = !!s.stall && age >= s.stall[0] && age < s.stall[0] + s.stall[1];
      if (s.stalled) { s.a = this.aim(s.x, s.y); }
      else {
        if (s.home) s.a += clamp(wrap(this.aim(s.x, s.y) - s.a), -s.home * dt, s.home * dt);
        if (s.curve) s.a += s.curve * (s.n % 2 ? 1 : -1) * dt;
        if (s.accel) s.v += s.accel * dt;
        const w = s.wave ? Math.cos((age / 1000) * s.wave[1] * TAU + s.n) * s.wave[0] * s.wave[1] * TAU * 0.5 : 0;
        s.x += (Math.cos(s.a) * s.v - Math.sin(s.a) * w) * dt; s.y += (Math.sin(s.a) * s.v + Math.cos(s.a) * w) * dt;
      }
      if (near(s.x, s.y, s.r * 0.85)) { this.hurt(s.dmg, s.x, s.y); s.done = true; continue; }
      if (s.look === 'flame') for (const q of this.pools) if (q.spec.fx === 'fuse' && q.litAt === undefined && Math.hypot(q.x - s.x, q.y - s.y) < q.r) q.litAt = now + 150;
      if (s.land && age > s.land) { s.done = true; this.spark(s.x, s.y, s.r * 2, s.pal.glow); if (s.x > FLOOR.l && s.x < FLOOR.r && s.y > FLOOR.t && s.y < FLOOR.b) this.pool(s.x, s.y, { ms: Math.min(this.strain.floor.ms, 5500) }); continue; }
      if (s.split && age > s.split[0]) { s.done = true; this.spark(s.x, s.y, s.r * 2, s.pal.glow); const n = s.split[1], k = Math.random() * TAU; for (let i = 0; i < n; i++) this.shot(s.x, s.y, k + (i / n) * TAU, { ...s, v: 250, r: s.r * 0.6, dmg: s.dmg * 0.6, split: undefined, life: 750 }); continue; }
      if (s.bounce) { let hit = false; if (s.x < FLOOR.l || s.x > FLOOR.r) { s.a = Math.PI - s.a; s.x = clamp(s.x, FLOOR.l, FLOOR.r); hit = true; } if (s.y < FLOOR.t || s.y > FLOOR.b) { s.a = -s.a; s.y = clamp(s.y, FLOOR.t, FLOOR.b); hit = true; } if (hit) s.bounce--; }
      if (age > (s.life ?? 7000) || s.x < -20 || s.x > this.api.width + 20 || s.y < -20 || s.y > this.api.height - 30) s.done = true;
    }
    this.shots = this.shots.filter((s) => !s.done);
    // The big slow ones.
    for (const o of this.orbs) {
      if (o.dead) continue;
      o.a += clamp(wrap(this.aim(o.x, o.y) - o.a), -1.5 * dt, 1.5 * dt); const v = 92 + (now - o.born) * 0.008; o.x += Math.cos(o.a) * v * dt; o.y += Math.sin(o.a) * v * dt; this.put(o.body, o.x, o.y);
      if (near(o.x, o.y, 20) || now - o.born > 6500) { o.dead = true; this.drop(o.body); if (near(o.x, o.y, 20)) this.hurt(20, o.x, o.y); this.spark(o.x, o.y, 54, o.pal.hot); this.sound('acid-spray'); const k = Math.random() * TAU; for (let i = 0; i < 8; i++) this.shot(o.x, o.y, k + (i / 8) * TAU, { v: 260, r: 7, dmg: 9, life: 1100, land: undefined, split: undefined, stall: undefined }); }
    }
    this.orbs = this.orbs.filter((o) => !o.dead);
    // Floors.
    let slip = false;
    for (const o of this.pools) {
      const f = o.spec, age = now - o.born;
      if (f.fx === 'grow') o.r = Math.min(f.r * 2, f.r + age * 0.006);
      if (f.fx === 'drift') { o.x += Math.cos(o.seed * 40 + age / 1700) * 34 * dt; o.y += Math.sin(o.seed * 40 + age / 1700) * 34 * dt; }
      if (o.litAt !== undefined && now > o.litAt && !o.held) { o.held = true; o.dies = now + 2600; this.sound('flame-burst'); for (const q of this.pools) if (q !== o && q.spec.fx === 'fuse' && q.litAt === undefined && Math.hypot(q.x - o.x, q.y - o.y) < q.r + o.r + 6) q.litAt = now + 260; }
      if (this.truce || age < 260 || o.dies - now < 350 || Math.hypot((p.x - o.x) / o.r, (p.y + 6 - o.y) / (o.r * 0.84)) > 0.94) continue;
      if (f.slow) this.slow(f.slow, 120);
      if (f.fx === 'slip') slip = true;
      if (f.fx === 'pull') { const d = Math.hypot(o.x - p.x, o.y - p.y) || 1; mx += ((o.x - p.x) / d) * 60 * dt; my += ((o.y - p.y) / d) * 60 * dt; }
      if (f.fx === 'bounce' && now > o.hitAt) { o.hitAt = now + 500; this.pull(o.x, o.y, -300, 220); }
      if (f.fx === 'root') { this.slow(0.12, 480); this.hurt(f.dps * 1.6, p.x, p.y); o.dies = Math.min(o.dies, now + 300); continue; }
      const burn = f.fx === 'fuse' ? (o.held ? 13 : 0) : f.fx === 'shock' && !beatOn(o, now) ? 0 : f.dps;
      if (burn && now > o.hitAt) { this.hurt(burn, p.x, p.y); for (const q of this.pools) q.hitAt = Math.max(q.hitAt, now + 500); }
    }
    this.pools = this.pools.filter((o) => o.dies > now);
    // Marks.
    for (const b of this.blasts) if (now >= b.at) { if (b.dmg > 0) { this.spark(b.x, b.y, b.r, b.pal.glow); this.sound(b.look === 'bolt' ? 'zap' : b.look === 'arm' || b.look === 'hammer' ? 'stone-slam' : 'explosion-small'); if (near(b.x, b.y, b.r - 8)) this.hurt(b.dmg, p.x, p.y); } b.then?.(); }
    this.blasts = this.blasts.filter((b) => now < b.at);
    // Beams.
    for (const b of this.beams) {
      if (b.mouth) { b.x = this.hx + Math.cos(this.ha) * 34; b.y = this.hy + Math.sin(this.ha) * 34; if (now < b.fires) b.a = this.ha + b.off; }
      if (now < b.fires) continue;
      b.a += b.spin * dt;
      const c = Math.cos(b.a), s = Math.sin(b.a), u = (p.x - b.x) * c + (p.y - b.y) * s, v = Math.abs(-(p.x - b.x) * s + (p.y - b.y) * c), on = u > 0 && u < b.len && v < b.w / 2 + PR * 0.7;
      if (on && now > b.hitAt) { b.hitAt = now + 260; this.hurt(b.dmg, p.x, p.y); }
      if (on && b.push) { mx += c * b.push * dt; my += s * b.push * dt; }
      if (!b.main) continue;
      for (const q of this.bubbles) if (!q.dead && now > q.lands) { const qu = (q.x - b.x) * c + (q.y - b.y) * s, qv = Math.abs(-(q.x - b.x) * s + (q.y - b.y) * c); if (qu > 0 && qv < b.w / 2 + q.spec.r * 0.7) { if (this.strain.beam.refract) for (const k of [-0.75, 0.75]) this.beam({ x: q.x, y: q.y, a: b.a + k, mouth: false, w: 20, warn: 420, ms: 420, dmg: 15 }); this.crack(q); } }
      if (['fire', 'forge'].includes(b.look)) for (const q of this.pools) if (q.spec.fx === 'fuse' && q.litAt === undefined && Math.abs(-(q.x - b.x) * s + (q.y - b.y) * c) < b.w / 2 + q.r * 0.6) q.litAt = now + 100;
      if (b.trail && now > (b.trailAt ?? 0)) { b.trailAt = now + 115; const d = 70 + Math.random() * 760, x = b.x + c * d, y = b.y + s * d; if (x > FLOOR.l && x < FLOOR.r && y > FLOOR.t && y < FLOOR.b) this.pool(x, y, { ms: 4200, r: this.strain.floor.r * 0.8 }); }
    }
    this.beams = this.beams.filter((b) => now < b.ends);
    for (const o of this.rings) { o.r += o.v * dt; const d = Math.hypot(p.x - o.x, p.y - o.y); if (!o.hit && Math.abs(d - o.r) < o.band / 2 + PR * 0.6 && Math.abs(wrap(Math.atan2(p.y - o.y, p.x - o.x) - o.gap)) > o.half) { o.hit = true; this.hurt(o.dmg, p.x, p.y); } }
    this.rings = this.rings.filter((o) => o.r < o.max);
    for (const o of this.tides) { if (now < o.at) continue; o.pos += o.dir * o.v * dt; const u = o.axis === 'x' ? p.x : p.y, v = o.axis === 'x' ? p.y : p.x; if (!o.hit && Math.abs(u - o.pos) < o.thick / 2 + PR * 0.7 && Math.abs(v - o.gap) > o.half - PR * 0.3) { o.hit = true; this.hurt(o.dmg, p.x, p.y); if (o.look === 'water') this.pull(p.x - (o.axis === 'x' ? o.dir * 10 : 0), p.y - (o.axis === 'y' ? o.dir * 10 : 0), -260, 300); } }
    this.tides = this.tides.filter((o) => (o.axis === 'x' ? o.pos > FLOOR.l - 60 && o.pos < FLOOR.r + 60 : o.pos > FLOOR.t - 60 && o.pos < FLOOR.b + 60));
    for (const o of this.lanes) { if (now < o.at || o.hit) continue; const u = Math.min(1, (now - o.at) / o.ms) * o.len; if (near(o.x + Math.cos(o.a) * u, o.y + Math.sin(o.a) * u, o.w / 2 - 6)) { o.hit = true; this.hurt(o.dmg, p.x, p.y); } }
    this.lanes = this.lanes.filter((o) => now < o.at + o.ms);
    this.updateBubbles(dt); this.updateBrood(dt);
    // What moves the player without their say.
    for (const q of this.pulls) { const d = Math.hypot(q.x - p.x, q.y - p.y) || 1; if (d < 18 && q.force > 0) continue; mx += ((q.x - p.x) / d) * q.force * dt; my += ((q.y - p.y) / d) * q.force * dt; }
    this.pulls = this.pulls.filter((q) => q.until > now);
    const vb = p.body as Phaser.Physics.Arcade.Body | null, vx = vb?.velocity.x ?? 0, vy = vb?.velocity.y ?? 0;
    const k = slip ? Math.min(1, dt * 1.5) : 1; this.slideX += (vx - this.slideX) * k; this.slideY += (vy - this.slideY) * k;
    if (slip) { mx += (this.slideX - vx) * 0.85 * dt; my += (this.slideY - vy) * 0.85 * dt; }
    if (!this.truce) { p.x += mx; p.y += my; }
    p.x = clamp(p.x, FLOOR.l - 6, FLOOR.r + 6); p.y = clamp(p.y, FLOOR.t - 4, FLOOR.b + 8);
    this.darkNow += ((now < this.darkUntil ? this.darkTo : 0) - this.darkNow) * Math.min(1, dt * 4);
    this.sparks = this.sparks.filter((s) => now - s.born < 420);
  }

  private updateBubbles(dt: number): void {
    for (const b of this.bubbles) {
      if (b.dead) continue;
      if (this.now < b.lands) continue;
      if (b.body.isInvincible) { b.body.isInvincible = false; this.sound('bubble'); }
      b.spec.tick?.(this, b, dt); if (b.dead) continue;
      const q = this.floorAt(b.x, b.y); b.x = q.x; b.y = q.y; b.fx = q.x; b.fy = q.y; this.put(b.body, b.x, b.y);
      // In the hard fight they do not wait for the laser.
      if (this.hard && !this.truce && this.now > b.hatchAt) { b.hatchAt = this.now + 7500; this.spark(b.x, b.y, 40, b.pal.hot); this.hatch(b.x, b.y, 1); }
    }
    this.bubbles = this.bubbles.filter((b) => !b.dead);
  }

  private updateBrood(dt: number): void {
    const p = this.player, now = this.now;
    for (const m of this.minions) {
      if (m.dead) continue;
      const s = m.spec, d = Math.hypot(p.x - m.x, p.y - m.y) || 1, to = Math.atan2(p.y - m.y, p.x - m.x); let vx = 0, vy = 0;
      const go = (a: number, k = 1): void => { vx += Math.cos(a) * s.v * k; vy += Math.sin(a) * s.v * k; };
      m.a += wrap(to - m.a) * Math.min(1, dt * 9);
      const bite = (): boolean => { if (d > s.r + PR + 3 || now < m.biteAt) return false; m.biteAt = now + 900; this.hurt(s.dmg, m.x, m.y); return true; };
      if (m.healer) {
        // It wants to be behind him, out of reach, feeding him.
        go(d < 230 ? to + Math.PI : Math.atan2(this.hy - m.y, this.hx - m.x), d < 230 ? 0.75 : 0.45);
        if (now > m.biteAt) { m.biteAt = now + 1000; this.heal(8); }
      } else switch (s.beh) {
        case 'chase': case 'split': case 'rise': go(to + Math.sin(now / 300 + m.seed) * 0.35); bite(); break;
        case 'bomb':
          if (m.mode) { if (now > m.actAt) m.body.takeDamage(9999); }
          else { go(to); if (d < 58) { m.mode = 1; m.actAt = now + 480; } }
          break;
        case 'shoot': go(d > 250 ? to : d < 170 ? to + Math.PI : to + Math.PI / 2 * (m.seed > 3.1 ? 1 : -1), 0.85); if (now > m.actAt) { m.actAt = now + 2100 + Math.random() * 700; this.shot(m.x, m.y, to, { v: 235, r: 7, dmg: s.dmg, life: 2600, land: undefined, split: undefined, stall: undefined, home: undefined }); } break;
        case 'dart':
          if (m.mode === 0) { go(d > 170 ? to : to + 1.5, 0.8); if (now > m.actAt && d < 260) { m.mode = 1; m.aux = to; m.actAt = now + 420; } }
          else if (m.mode === 1) { m.a = m.aux; if (now > m.actAt) { m.mode = 2; m.actAt = now + 520; } }
          else { m.a = m.aux; go(m.aux, 3.1); bite(); if (now > m.actAt) { m.mode = 0; m.actAt = now + 1300 + Math.random() * 700; } }
          break;
        case 'leech': if (m.mode) { const h = Math.atan2(this.hy - m.y, this.hx - m.x); m.a = h; go(h, 1.15); if (Math.hypot(this.hx - m.x, this.hy - m.y) < 48) { m.mode = 0; this.heal(14); this.spark(this.hx, this.hy, 60, 0x7affa0); this.sound('heal'); } } else { go(to); if (bite()) m.mode = 1; } break;
        case 'blink': go(to, 0.9); bite(); if (now > m.actAt) { m.actAt = now + 2300 + Math.random() * 900; this.spark(m.x, m.y, 30, m.pal.lit); const a = Math.random() * TAU, q = this.floorAt(p.x + Math.cos(a) * 125, p.y + Math.sin(a) * 125); m.x = q.x; m.y = q.y; m.biteAt = now + 500; this.spark(m.x, m.y, 30, m.pal.glow); } break;
        case 'bounce': if (m.x < FLOOR.l + 14 || m.x > FLOOR.r - 14) m.vx = -Math.sign(m.x - 480) * Math.abs(m.vx!); if (m.y < FLOOR.t + 14 || m.y > FLOOR.b - 14) m.vy = -Math.sign(m.y - 300) * Math.abs(m.vy!); vx = m.vx!; vy = m.vy!; m.a = Math.atan2(vy, vx); bite(); break;
        case 'stalk': { const c = this.api.scene.input.activePointer, seen = Math.abs(wrap(Math.atan2(c.worldY - p.y, c.worldX - p.x) - to - Math.PI)) < 0.62; m.mode = seen ? 0 : 1; if (!seen) go(to); bite(); break; }
        case 'turret': if (now > m.actAt) { m.actAt = now + (m.aux++ % 3 < 2 ? 200 : 2300); this.shot(m.x + Math.cos(m.a) * 20, m.y + Math.sin(m.a) * 20, m.a, { look: 'bullet', v: 340, r: 5, dmg: s.dmg, bounce: 0, curve: undefined, life: 2400 }); } break;
        case 'cling': go(to); if (d < s.r + PR + 8) this.slow(0.68, 200); bite(); break;
      }
      // They keep out of each other's way.
      for (const o of this.minions) if (o !== m && !o.dead) { const q = Math.hypot(o.x - m.x, o.y - m.y); if (q < 30 && q > 0.1) { vx -= ((o.x - m.x) / q) * 60; vy -= ((o.y - m.y) / q) * 60; } }
      if (m.dead) continue;
      if (now - m.born > 280) { m.x += vx * dt; m.y += vy * dt; }
      const q = this.floorAt(m.x, m.y); if (s.beh !== 'bounce') { m.x = q.x; m.y = q.y; } this.put(m.body, m.x, m.y);
    }
    this.minions = this.minions.filter((m) => !m.dead);
  }

  // ── Drawing ──────────────────────────────────────────────────────────

  protected drawField(): void {
    const { gFloor: f, gWarn: w, gMid: m, gDark: d, gTop: t, now, player: p } = this;
    for (const g of [f, w, m, d, t]) g.clear();
    // Marks climb out of the dark when he puts the lights out: what can hit you is always readable.
    w.setDepth(this.darkNow > 0.2 ? 16.5 : 4);
    for (const o of this.pools) drawPool(f, o, now);
    for (const o of this.lanes) drawLane(w, t, o, now);
    for (const o of this.blasts) drawBlast(w, t, o, now, this.hx, this.hy);
    for (const o of this.tides) drawTide(t, o, now);
    for (const o of this.rings) drawRing(t, o, now);
    for (const b of this.bubbles) drawBubble(m, b, now, this.aim(b.x, b.y));
    for (const o of this.minions) { if (o.healer) drawLifeline(t, o.x, o.y, this.hx, this.hy, now, o.pal); drawMinion(m, o, now); }
    for (const b of this.beams) drawBeam(now < b.fires ? w : t, b, now);
    for (const o of this.orbs) drawOrb(t, o.x, o.y, o.a, now, o.pal, this.strain.shot.look);
    for (const s of this.shots) drawShot(t, s, now);
    for (const s of this.sparks) { const k = (now - s.born) / 420, e = 1 - (1 - k) ** 3; t.fillStyle(s.color, 0.34 * (1 - k)); t.fillCircle(s.x, s.y, s.r * e); t.lineStyle(5 * (1 - k) + 1, s.color, 1 - k); t.strokeCircle(s.x, s.y, s.r * e); for (let i = 0; i < 7; i++) { const a = i * 0.9 + s.born; t.fillStyle(s.color, 1 - k); t.fillCircle(s.x + Math.cos(a) * s.r * e * 1.15, s.y + Math.sin(a) * s.r * e * 1.15, 4 * (1 - k)); } }
    if (this.darkNow > 0.02) {
      // Five rings, one inside the next, round the player. Laid as wedges that never overlap: a fat stroke doubles up on itself and goes black.
      d.fillStyle(0x020104, 1 - (1 - this.darkNow) ** 0.2);
      for (let i = 0; i < 5; i++) for (let k = 0; k < 36; k++) { const a = (k / 36) * TAU, b = ((k + 1) / 36) * TAU, r = 112 + i * 24, x0 = p.x + Math.cos(a) * r, y0 = p.y + Math.sin(a) * r, x1 = p.x + Math.cos(b) * r, y1 = p.y + Math.sin(b) * r, x2 = p.x + Math.cos(a) * 1200, y2 = p.y + Math.sin(a) * 1200, x3 = p.x + Math.cos(b) * 1200, y3 = p.y + Math.sin(b) * 1200; d.fillTriangle(x0, y0, x1, y1, x2, y2); d.fillTriangle(x1, y1, x3, y3, x2, y2); }
    }
  }

  /** Everything he had in the air, on the floor or running about. */
  protected clearField(): void {
    for (const o of [...this.bubbles, ...this.minions, ...this.orbs]) { o.dead = true; this.drop(o.body); this.spark(o.x, o.y, 34, this.strain.pal.lit); }
    this.bubbles = []; this.minions = []; this.orbs = []; this.shots = []; this.blasts = []; this.beams = []; this.rings = []; this.tides = []; this.lanes = []; this.pulls = []; this.tasks = []; this.mem = {};
    for (const p of this.pools) p.dies = Math.min(p.dies, this.now + 500);
    this.slowUntil = 0; this.darkUntil = 0;
  }
  protected forget(): void { this.clearField(); this.pools = []; this.sparks = []; this.darkNow = 0; this.slideX = this.slideY = 0; }
}
export type { Pal };
