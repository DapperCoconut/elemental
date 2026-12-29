import Phaser from 'phaser';
import { Sfx } from '../../audio';
import * as PlayerData from '../../data/PlayerData';
import { findRecipe } from '../../data/Recipes';
import { SpreadSection, newLedger, type Ledger } from '../../entities/BodySection';
import type { Fighter } from '../../entities/Fighter';
import { drawAmbience, drawFallen, drawMorsel, drawSlug, paintBasement, type Pose, type Seg } from './VenomArt';
import { VenomField, type BossOutcome, type VenomArenaApi } from './VenomField';
import { line, mix, poly } from './VenomShapes';
import { BASE_STRAINS, FUSED_STRAINS, PLAIN } from './VenomStrains';
import { ABSTRACT_FUSED, ABSTRACT_STRAINS, FLESH, UNSTABLE } from './VenomStrainsHard';
import { FLOOR, TAU, TRACK, type Beam, type Pal, type Strain } from './VenomTypes';

export type { BossOutcome, VenomArenaApi };

/**
 * Venom, under his own quest counter: a slug the length of the room that runs its walls. Four bodies in a row. The second
 * takes in an element, the third another (and fights as the two of them fused), the last one too many. The hard fight does
 * the same with the abstract five, and ends with him on the floor and a choice.
 *
 * His head is the arena's `npc`, so every kit already aims at it; the rest of him is `SpreadSection`s that pass on what hits them.
 */

const HP = [520, 560, 600, 620], HP_HARD = [700, 760, 820, 900];
const PARTS = 11, GAP = 29, HEAD_R = 40;
const INTRO = 2600, ABSORB = 4300, RESUME = 1700;
/** What the last body loses on its own, a second. */
const DECAY = 4;
const ULT_EVERY = 17000;
const RAGE = { burst: 6, down: 5200 };
/** The way round the room. */
const W1 = TRACK.r - TRACK.l, H1 = TRACK.b - TRACK.t, LOOP = 2 * (W1 + H1);

type Mode = 'intro' | 'slither' | 'windup' | 'dash' | 'hold' | 'return' | 'spent' | 'absorb' | 'dying' | 'fallen' | 'done';
type Move = 'bubbles' | 'laser' | 'cone' | 'charge' | 'barrage' | 'ult';

export interface VenomResume { phaseIdx: number; hp: number; /** What he has eaten, in order. */ eaten?: string[] }

const FONT = '"Arial Black", "Segoe UI Black", Impact, sans-serif';
const clamp = Phaser.Math.Clamp, wrap = (a: number): number => Phaser.Math.Angle.Wrap(a);
const track = (s: number): { x: number; y: number } => { const q = ((s % LOOP) + LOOP) % LOOP; return q < W1 ? { x: TRACK.l + q, y: TRACK.t } : q < W1 + H1 ? { x: TRACK.r, y: TRACK.t + q - W1 } : q < 2 * W1 + H1 ? { x: TRACK.r - (q - W1 - H1), y: TRACK.b } : { x: TRACK.l, y: TRACK.b - (q - 2 * W1 - H1) }; };
const fused = (a: string, b: string): string => findRecipe(a, b)?.result ?? a;
const mixPal = (a: Pal, b: Pal, k: number): Pal => ({ dark: mix(a.dark, b.dark, k), hide: mix(a.hide, b.hide, k), lit: mix(a.lit, b.lit, k), glow: mix(a.glow, b.glow, k), hot: mix(a.hot, b.hot, k) });

export class VenomKit extends VenomField {
  private worn: Strain = PLAIN;
  private phase = 0;
  private eaten: string[] = [];
  private mode: Mode = 'intro';
  private modeAt = 0;
  private x = 480; private y = 300; private a = 0;
  private s = 0; private dir: 1 | -1 = 1;
  private trail: { x: number; y: number }[] = [];
  private parts: SpreadSection[] = [];
  private ledger: Ledger = newLedger();
  private nextMove = 0; private last: Move | null = null; private ultAt = 0; private burst = 0;
  private lookAt: number | null = null;
  private dash: { a: number; dashes: number; hit: boolean; go: number; prey: boolean } | null = null;
  private open = 0; private claws = 0; private charge = 0; private hurtAt = -999; private grown = 0;
  private openTo = 0; private clawsTo = 0; private chargeTo = 0;
  private morsels: Strain[] = []; private pick = 0; private from: Pal = PLAIN.pal;
  private regenAt = 0; private decayAt = 0; private healerAt = 0; private listenersOn: Fighter | null = null;
  private outcome: BossOutcome | null = null;

  private gRoom!: Phaser.GameObjects.Graphics; private gAir!: Phaser.GameObjects.Graphics; private gBody!: Phaser.GameObjects.Graphics; private gBar!: Phaser.GameObjects.Graphics;
  private barName!: Phaser.GameObjects.Text; private barPerk!: Phaser.GameObjects.Text;
  private bits: Phaser.GameObjects.GameObject[] = []; private choice: Phaser.GameObjects.GameObject[] = [];

  constructor(api: VenomArenaApi) { super(api); }

  get strain(): Strain { return this.worn; }
  get hx(): number { return this.x; }
  get hy(): number { return this.y; }
  get ha(): number { return this.a; }
  get isFinished(): boolean { return this.mode === 'done'; }
  private get last4(): boolean { return this.phase === 3; }

  // ── Start ────────────────────────────────────────────────────────────

  reset(hard: boolean, resume: VenomResume | null): void {
    this.forget(); this.hard = hard; this.now = 0; this.truce = true;
    for (const b of this.bits) b.destroy(); for (const b of this.choice) b.destroy();
    this.bits = []; this.choice = []; this.said = null; this.parts = []; this.ledger = newLedger();
    const { scene, npc, width: W, height: H } = this.api, layer = (d: number): Phaser.GameObjects.Graphics => { const g = scene.add.graphics().setDepth(d); this.bits.push(g); return g; };
    this.gRoom = layer(-50); this.gAir = layer(-40); this.gFloor = layer(2); this.gWarn = layer(4); this.gMid = layer(6); this.gBody = layer(7); this.gDark = layer(16); this.gTop = layer(17); this.gBar = layer(25);
    paintBasement(this.gRoom, W, H, hard);
    const text = (x: number, size: number, o: number): Phaser.GameObjects.Text => { const t = scene.add.text(x, H - 91, '', { fontFamily: FONT, fontSize: `${size}px`, color: '#e8ffd8', stroke: '#060806', strokeThickness: 4 }).setOrigin(o, 0.5).setDepth(26); this.bits.push(t); return t; };
    this.barName = text(W / 2 - 250, 14, 0); this.barPerk = text(W / 2 + 250, 12, 1);

    this.phase = resume ? resume.phaseIdx : 0; this.eaten = [...(resume?.eaten ?? [])]; this.worn = this.strainFor(this.phase);
    this.mode = 'intro'; this.modeAt = 0; this.x = W / 2; this.y = 300; this.a = Math.PI / 2; this.s = 0; this.dir = Math.random() < 0.5 ? 1 : -1;
    this.trail = [{ x: this.x, y: this.y }]; this.last = null; this.burst = 0; this.lookAt = null; this.dash = null; this.outcome = null; this.ultAt = 9000;
    this.open = this.claws = this.charge = this.openTo = this.clawsTo = this.chargeTo = 0; this.grown = 0; this.hurtAt = -999; this.healerAt = 0; this.regenAt = this.decayAt = 0;

    npc.setMaxHp(this.pool0(this.phase)); if (resume) npc.hp = clamp(resume.hp, 1, npc.maxHp);
    npc.isInvincible = true; npc.sizeMult = 1; npc.setScale(1); npc.setAlpha(0); npc.forceInvisible = true; npc.hideHealthBar(); npc.setActive(true).setVisible(false);
    const body = npc.body as Phaser.Physics.Arcade.Body;
    body.enable = true; body.setCollideWorldBounds(false); body.setImmovable(true); body.moves = false; body.setCircle(HEAD_R, 24 - HEAD_R, 24 - HEAD_R); body.reset(this.x, this.y);
    if (this.listenersOn !== npc) {
      this.listenersOn = npc;
      npc.on('damaged', (n: number) => { if (n > 0) this.hurtAt = this.now; if (!this.ledger.busy) { this.ledger.at = scene.time.now; this.ledger.body = true; } });
      npc.on('defeated', () => this.bodyDown());
    }
    for (let i = 1; i < PARTS; i++) { const s = new SpreadSection(scene, npc, this.rOf(i), this.ledger); s.onStruck = () => { this.hurtAt = this.now; }; s.place(this.x, this.y); this.parts.push(s); this.api.addEnemy(s); }
    this.banner(resume ? this.worn.title : hard ? 'VENOM, BEHIND THE LAST DOOR' : 'VENOM', this.worn.pal); scene.cameras.main.shake(600, 0.006); Sfx.playAt('boss-intro', this.x);
  }

  private pool0(i: number): number { return (this.hard ? HP_HARD : HP)[i]; }
  private strainFor(i: number): Strain {
    const base = this.hard ? ABSTRACT_STRAINS : BASE_STRAINS, two = this.hard ? ABSTRACT_FUSED : FUSED_STRAINS, [a, b] = this.eaten;
    if (i === 0) return PLAIN;
    if (i === 1) return base.find((s) => s.id === a) ?? base[0];
    if (i === 2) { const id = fused(a, b); return two.find((s) => s.id === id) ?? two[0]; }
    return this.hard ? FLESH : UNSTABLE;
  }
  private rOf(i: number): number { const u = i / (PARTS - 1), big = this.last4 && this.hard ? 1.1 : 1; return (i === 0 ? HEAD_R : (39 - 25 * u ** 1.35) + (i > 2 && i < 6 ? 3 : 0)) * big; }

  /** What the next element of the tag team walks into. */
  getResumeState(): VenomResume | null {
    if (this.mode === 'dying' || this.mode === 'fallen' || this.mode === 'done') return null;
    // While he eats, the body to come has not been touched yet, and `phase` is already its own.
    return { phaseIdx: this.phase, hp: this.mode === 'absorb' ? this.pool0(this.phase) : Math.max(1, Math.round(this.api.npc.hp)), eaten: [...this.eaten] };
  }

  protected bodyWithin(x: number, y: number, r: number): boolean { return Math.hypot(this.x - x, this.y - y) < r + HEAD_R * 0.7 || this.parts.some((s, i) => Math.hypot(s.x - x, s.y - y) < r + this.rOf(i + 1) * 0.7); }
  protected scald(n: number, x: number, y: number): void { const { npc } = this.api; if (npc.isInvincible || npc.hp <= 0) return; this.spark(x, y, 60, 0xffffff); npc.takeDamage(this.last4 ? n + 8 : n); }
  /** One of a hard brood feeds him, and only ever one. */
  protected healerDue(): boolean { if (!this.hard || this.now < this.healerAt || this.minions.some((m) => m.healer && !m.dead)) return false; this.healerAt = this.now + 9000; return true; }

  // ── Between bodies ───────────────────────────────────────────────────

  private setMode(m: Mode): void { this.mode = m; this.modeAt = this.now; }

  private bodyDown(): void {
    const { npc } = this.api;
    if (this.truce) return;
    npc.isInvincible = true; this.truce = true; this.clearField(); this.dash = null; this.openTo = this.chargeTo = 0; this.clawsTo = 0;
    this.shake(500, 0.012); Sfx.playAt('boss-phase', this.x);
    if (this.phase === 3) { this.setMode('dying'); this.player.isInvincible = true; for (let i = 0; i < 12; i++) this.after(i * 210, () => { const p = this.parts[this.parts.length - 1 - Math.min(i, this.parts.length - 1)]; this.spark(p.x, p.y, 74, i % 2 ? this.worn.pal.glow : this.worn.pal.hot); Sfx.playAt('explosion-medium', p.x); }); return; }
    // Anything he has not had yet, so the two he has always make a third.
    const menu = (this.hard ? ABSTRACT_STRAINS : BASE_STRAINS).filter((s) => !this.eaten.includes(s.id));
    this.morsels = menu; this.pick = Math.floor(Math.random() * menu.length); this.eaten.push(menu[this.pick].id); this.from = this.worn.pal;
    this.phase++; this.setMode('absorb');
    // His next body is already dealt, so a fall while he eats hands it on whole.
    npc.setMaxHp(this.pool0(this.phase)); npc.hp = npc.maxHp;
  }

  private become(): void {
    const { npc } = this.api;
    this.worn = this.strainFor(this.phase); this.mem = {}; this.morsels = [];
    npc.setMaxHp(this.pool0(this.phase)); npc.hp = npc.maxHp; npc.isInvincible = false; this.truce = false;
    this.spark(this.x, this.y, 260, this.worn.pal.glow); this.spark(this.x, this.y, 150, this.worn.pal.hot); this.shake(600, 0.014); this.sound('roar');
    this.banner(this.worn.title, this.worn.pal);
    this.setMode('return'); this.nextMove = this.now + 900; this.ultAt = this.now + (this.last4 ? 9000 : 6000); this.burst = 0; this.last = null;
  }

  // ── Every frame ──────────────────────────────────────────────────────

  update(_time: number, delta: number): void {
    if (this.mode === 'done' || !this.gBody?.active) return;
    const dt = Math.min(0.05, delta / 1000), { npc } = this.api;
    this.now += dt * 1000;
    const age = this.now - this.modeAt;
    npc.incomingDamageMultiplier = this.worn.taken * (this.mode === 'spent' ? 1.25 : 1);
    this.runTasks();
    const speed = 118 * this.worn.speed * (this.hard ? 1.08 : 1);
    switch (this.mode) {
      case 'intro': this.grown = Math.min(1, age / 1700); this.openTo = age > 900 && age < 2100 ? 1 : 0; this.steer(track(this.s), 150, dt); if (age > 1000 && age - dt * 1000 <= 1000) this.sound('roar'); if (age > (this.eaten.length ? RESUME : INTRO)) { this.truce = false; npc.isInvincible = false; this.joinWall(); this.nextMove = this.now + 700; } break;
      case 'slither': this.slither(speed, dt); this.think(); break;
      case 'return': { const p = track(this.s); this.steer(p, speed * 1.7, dt); if (Math.hypot(p.x - this.x, p.y - this.y) < 30 || age > 5000) this.setMode('slither'); break; }
      case 'windup': case 'hold': this.a += clamp(wrap((this.lookAt ?? this.aim()) - this.a), -3.4 * dt, 3.4 * dt); break;
      case 'dash': this.rush(dt); break;
      case 'spent': if (age > RAGE.down) { this.burst = 0; this.joinWall(); this.nextMove = this.now + 300; this.sound('roar'); } break;
      case 'absorb': this.absorb(age, dt); break;
      case 'dying': this.open = 1; this.x += Math.sin(this.now / 23) * 1.6; this.y += Math.cos(this.now / 19) * 1.6; if (age > 2700) this.finish(); break;
      case 'fallen': break;
    }
    if (!this.truce) {
      if (this.worn.regen && this.now > this.regenAt) { this.regenAt = this.now + 1500; this.heal(Math.round(this.worn.regen * 1.5)); }
      if (this.last4 && this.now > this.decayAt) { this.decayAt = this.now + 1000; if (npc.hp > DECAY + 1) { npc.hp -= DECAY; this.spark(this.x, this.y, 26, this.worn.pal.hot); } else { npc.takeDamage(9999); if (this.truce) { this.follow(); this.draw(); return; } } }
      this.worn.tick?.(this, dt);
    }
    this.follow(); this.updateField(dt); this.touch();
    const ease = Math.min(1, dt * 9); this.open += (this.openTo - this.open) * ease; this.claws += (this.clawsTo - this.claws) * ease; this.charge += (this.chargeTo - this.charge) * Math.min(1, dt * 5);
    this.draw();
  }

  /** Every other wall unit of him comes along behind, down the path his head took. */
  private follow(): void {
    const t = this.trail, h = t[0], d = Math.hypot(this.x - h.x, this.y - h.y);
    if (d > 4) { t.unshift({ x: this.x, y: this.y }); if (t.length > 160) t.length = 160; }
    let px = this.x, py = this.y, i = 0, need = GAP * 0.95;
    for (const s of this.parts) {
      let left = need;
      while (i < t.length) { const q = t[i], e = Math.hypot(q.x - px, q.y - py); if (e >= left) { px += ((q.x - px) / e) * left; py += ((q.y - py) / e) * left; left = 0; break; } left -= e; px = q.x; py = q.y; i++; }
      s.place(px, py); need = GAP * (s === this.parts[0] ? 1 : 0.94);
    }
    const { npc } = this.api; (npc.body as Phaser.Physics.Arcade.Body | null)?.reset(this.x, this.y); if (npc.scaleX !== 1) npc.setScale(1);
  }

  /** He is not nice to lean on. */
  private touch(): void {
    const p = this.player; if (this.truce || this.mode === 'spent' || this.now < (this.mem.leanAt ?? 0)) return;
    if (this.bodyWithin(p.x, p.y, 8)) { this.mem.leanAt = this.now + 800; this.hurt(9, p.x, p.y); }
  }

  private joinWall(): void {
    let best = 0, bd = Infinity;
    for (let s = 0; s < LOOP; s += 24) { const q = track(s), d = Math.hypot(q.x - this.x, q.y - this.y); if (d < bd) { bd = d; best = s; } }
    if (Math.random() < 0.35) this.dir = this.dir > 0 ? -1 : 1;
    this.s = best + this.dir * 60; this.lookAt = null; this.dash = null; this.openTo = this.chargeTo = this.clawsTo = 0; this.setMode('return');
  }
  private steer(to: { x: number; y: number }, v: number, dt: number): void {
    const want = Math.atan2(to.y - this.y, to.x - this.x); this.a += clamp(wrap(want - this.a), -5.2 * dt, 5.2 * dt);
    const k = 0.35 + 0.65 * Math.max(0, Math.cos(wrap(want - this.a))); this.x += Math.cos(this.a) * v * k * dt; this.y += Math.sin(this.a) * v * k * dt;
    this.x = clamp(this.x, 50, 910); this.y = clamp(this.y, 50, 548);
  }
  private slither(v: number, dt: number): void { this.s += this.dir * v * dt; const w = Math.sin(this.now / 420) * 15, p = track(this.s + this.dir * 46); this.steer({ x: p.x + (p.x < 480 ? w : -w) * 0.8, y: p.y + (p.y < 300 ? w : -w) }, v * 1.12, dt); }

  // ── What he does next ────────────────────────────────────────────────

  private rest(): number { return (this.last4 && this.hard ? 330 : 1250 - this.phase * 110) / Math.sqrt(this.worn.rate) * (this.hard ? 0.9 : 1); }

  private think(): void {
    if (this.now < this.nextMove) return;
    if (this.last4 && this.hard && this.burst >= RAGE.burst) { this.setMode('spent'); this.sound('torment'); this.openTo = 0.5; return; }
    this.burst++;
    const live = this.bubbles.filter((b) => !b.dead).length;
    let move: Move;
    if (this.worn.ult && this.now > this.ultAt) move = 'ult';
    else {
      const w: [Move, number][] = [['bubbles', live < 2 ? 5 : live < 6 ? 2 : 0], ['laser', live > 1 ? 3.4 : 1.6], ['cone', 2.4], ['charge', this.last4 ? 5 : 2.4], ['barrage', 2.8]];
      const pool = w.filter(([m]) => m !== this.last); let n = Math.random() * pool.reduce((k, [, v]) => k + v, 0);
      move = pool[pool.length - 1][0]; for (const [m, v] of pool) { n -= v; if (n <= 0) { move = m; break; } }
    }
    this.last = move; this.moves[move]();
  }
  /** Back to the walls after `ms`, and the next thing a breath after that. */
  private then(ms: number): void { this.after(ms, () => { this.joinWall(); this.nextMove = this.now + this.rest(); }); }

  private spit(n: number): void { for (let i = 0; i < n; i++) this.after(i * 170, () => { const a = Math.random() * TAU, d = 90 + Math.random() * 190, c = i === 0 ? this.player : { x: 480, y: 300 }; this.bubble(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d * 0.75); this.sound('acid-spray'); }); }
  private readonly moves: Record<Move, () => void> = {
    // Spat over his shoulder: he does not stop for it.
    bubbles: () => { this.openTo = 1; this.after(280, () => this.spit(this.phase > 1 ? 4 : 3)); this.after(900, () => { this.openTo = 0; }); this.nextMove = this.now + 900 + this.rest(); },
    laser: () => this.laser(),
    cone: () => this.coneOf(),
    charge: () => this.chargeAt(),
    barrage: () => this.barrageOf(),
    ult: () => {
      const u = this.worn.ult!; this.ultAt = this.now + ULT_EVERY / Math.sqrt(this.worn.rate); this.setMode('hold'); this.lookAt = null; this.openTo = 1; this.clawsTo = 1; this.chargeTo = 0.9;
      this.banner(u.name, this.worn.pal, 26); this.sound('roar'); this.shake(450, 0.007);
      this.after(700, () => { this.clawsTo = 0; this.chargeTo = 0.3; u.run(this); }); this.then(700 + u.ms * 0.72);
    },
  };

  private laser(): void {
    const look = this.worn.beam, warn = (this.last4 ? 1050 : 1350) / (look.quick ? 1.25 : 1), ms = look.sweep ? 1150 : 750, lock = 420;
    this.setMode('hold'); this.lookAt = null; this.openTo = 1; this.chargeTo = 1; this.sound('beam-charge');
    const fire = (w: number, f: number, m: number): Beam[] => (this.hard ? [0, -Math.PI / 6, Math.PI / 6] : [0]).map((off) => this.beam({ off, w: look.w * (off ? 0.72 : 1), warn: w, ms: m, dmg: 24 * f, main: true, spin: 0, push: look.push, trail: look.trail && !off }));
    const bs = fire(warn, 1, ms), side = look.sweep ? Math.sign(wrap(this.aim() - this.a)) || 1 : 0;
    this.after(warn - lock, () => {
      // He settles, and leans toward whichever bubbles are nearly in line.
      const base = this.aim(); let best = base, most = -1;
      for (const k of [0, -0.06, 0.06, -0.12, 0.12]) { const a = base + k - (look.sweep ? 0.3 * side : 0), n = this.bubbles.filter((b) => !b.dead && Math.abs(wrap(Math.atan2(b.y - this.y, b.x - this.x) - a)) < 0.12).length; if (n > most) { most = n; best = a; } }
      this.lookAt = best; for (const b of bs) b.locked = true;
    });
    this.after(warn, () => { this.sound('beam-fire'); this.shake(260, 0.007); this.chargeTo = 0.7; if (look.sweep) for (const b of bs) b.spin = Math.abs(look.sweep) * side; });
    if (look.echo) this.after(warn + ms * 0.4, () => { for (const o of bs) this.beam({ x: o.x, y: o.y, a: o.a, mouth: false, w: o.w * 0.85, warn: look.echo!, ms: 420, dmg: 18 }); });
    this.after(warn + ms, () => { this.openTo = 0; this.chargeTo = 0; });
    this.then(warn + ms + 160);
  }

  /** Thrown up in a cone: it comes down in rows, and stays. */
  private coneOf(): void {
    const half = this.hard ? 0.78 : 0.48, reach = this.hard ? 500 : 400, n = this.hard ? 21 : 13, warn = 720;
    this.setMode('hold'); this.lookAt = this.aim(); this.openTo = 0.8; this.chargeTo = 0.4; this.mem.coneAt = this.now; this.mem.coneFor = warn; this.mem.coneHalf = half; this.mem.coneReach = reach;
    this.after(warn, () => {
      this.sound('acid-spray'); this.openTo = 1; const a0 = this.a;
      for (let i = 0; i < n; i++) { const d = 80 + (reach - 80) * Math.sqrt((i + 0.6) / n), a = a0 + (((i * 0.618) % 1) * 2 - 1) * half, x = this.x + Math.cos(a) * d, y = this.y + Math.sin(a) * d; if (x < FLOOR.l || x > FLOOR.r || y < FLOOR.t || y > FLOOR.b) continue; const fall = 480 + d * 0.9, r = this.hard ? 37 : 31; this.lobs.push({ x0: this.x + Math.cos(a0) * 40, y0: this.y + Math.sin(a0) * 40, x, y, born: this.now, at: this.now + fall }); this.blast(x, y, r, fall, this.hard ? 20 : 15, { then: () => this.pool(x, y, { r: this.worn.floor.r * 0.82 }) }); }
    });
    this.after(warn + 420, () => { this.openTo = 0; this.chargeTo = 0; });
    this.then(warn + 640);
  }
  private lobs: { x0: number; y0: number; x: number; y: number; born: number; at: number }[] = [];

  private barrageOf(): void {
    const s = this.worn.shot;
    if (this.hard && !this.last4) { this.openTo = 1; const n = 3 + this.phase; for (let i = 0; i < n; i++) this.after(300 + i * 420, () => { this.orb(this.aim() + (i - (n - 1) / 2) * 0.5); this.sound('acid-spray'); }); this.after(400 + n * 420, () => { this.openTo = 0; }); this.nextMove = this.now + 600 + n * 420 + this.rest(); return; }
    // The first beat is him rearing up; after that he keeps moving, or stands for a fan.
    this.openTo = 1; const from = (): [number, number] => [this.x + Math.cos(this.aim()) * 36, this.y + Math.sin(this.aim()) * 36];
    if (s.fan) for (let i = 0; i < s.n; i++) this.after(420 + i * s.every, () => { const a = this.aim(), k = s.look === 'digit' ? 5 : 7, [x, y] = from(); for (let j = 0; j < k; j++) this.shot(x, y, a + ((j - (k - 1) / 2) / k) * s.spread * 2); this.sound('acid-spray'); });
    else for (let i = 0; i < s.n; i++) this.after(420 + i * s.every, () => { const [x, y] = from(); this.shot(x, y, this.aim() + Math.sin(i * 1.9) * s.spread); if (i % 3 === 0) this.sound('acid-spray'); });
    const len = 420 + s.n * s.every; this.after(len, () => { this.openTo = 0; }); this.nextMove = this.now + len + this.rest();
  }

  // ── The charge ───────────────────────────────────────────────────────

  private chargeAt(again = 0): void {
    const warn = again ? 620 : 900, prey = this.last4 ? this.bubbles.filter((b) => !b.dead && this.now > b.lands).sort((p, q) => Math.hypot(p.x - this.x, p.y - this.y) - Math.hypot(q.x - this.x, q.y - this.y))[0] : undefined;
    // Out of his mind, he goes for whatever is in the way, and half the time that is his own bubble.
    const at = prey && Math.random() < 0.6 ? prey : null;
    this.setMode('windup'); this.lookAt = null; this.clawsTo = 1; this.openTo = 0.7; this.dash = { a: 0, dashes: again, hit: false, go: this.now + warn, prey: !!at }; this.sound(again ? 'dash' : 'claw');
    if (at) this.lookAt = Math.atan2(at.y - this.y, at.x - this.x);
    this.after(warn - 430, () => { if (this.lookAt === null) this.lookAt = this.aim(); });
    this.after(warn, () => { if (!this.dash) return; this.dash.a = this.a = this.lookAt ?? this.a; this.setMode('dash'); this.sound('whip'); });
  }
  private rush(dt: number): void {
    const d = this.dash; if (!d) { this.joinWall(); return; }
    const v = (this.last4 ? 820 : 690) * Math.min(1.25, 0.6 + this.worn.speed * 0.45), p = this.player;
    this.x += Math.cos(d.a) * v * dt; this.y += Math.sin(d.a) * v * dt;
    if (!d.hit && Math.hypot(p.x - this.x, p.y - this.y) < 62) { d.hit = true; this.hurt(30, p.x, p.y); this.sound('slash'); this.pull(this.x, this.y, -340, 260); }
    if (this.worn.dash?.trail && this.now > (this.mem.dashAt ?? 0)) { this.mem.dashAt = this.now + 75; this.pool(this.x, this.y, { ms: 3000, r: this.worn.floor.r * 0.8 }); }
    // The last body is too far gone to miss them.
    if (this.last4) for (const b of [...this.bubbles]) if (!b.dead && Math.hypot(b.x - this.x, b.y - this.y) < 56) { this.pop(b); this.shake(200, 0.01); }
    if (this.mode !== 'dash') return;
    if (this.x > 58 && this.x < 902 && this.y > 58 && this.y < 540) return;
    this.x = clamp(this.x, 58, 902); this.y = clamp(this.y, 58, 540); this.wall(d.dashes);
  }
  private wall(dashes: number): void {
    this.shake(320, 0.013); this.sound('stone-slam'); this.spark(this.x, this.y, 90, 0xffffff); this.worn.dash?.wall?.(this, this.x, this.y);
    if (this.hard) for (let i = 0; i < (this.last4 ? 6 : 8); i++) this.after(i * 130, () => { const q = i % 3 === 0 ? this.floorAt(this.player.x, this.player.y) : this.floorAt(80 + Math.random() * 800, 80 + Math.random() * 440); this.boulder(q.x, q.y); });
    this.clawsTo = 0; this.openTo = 0.3;
    if (dashes < 1 && this.worn.dash?.twice) { this.setMode('hold'); this.after(260, () => this.chargeAt(1)); return; }
    this.setMode('hold'); this.lookAt = this.a + Math.PI; this.then(this.last4 ? 380 : 820);
  }
  /** Out of the ceiling, not out of him: plain stone whatever he is wearing. */
  private boulder(x: number, y: number): void { this.blast(x, y, 58, 1050, 26, { look: 'rock', pal: { dark: 0x141210, hide: 0x4a443c, lit: 0x8a8274, glow: 0xd8d0c0, hot: 0xffffff }, then: () => { this.shake(120, 0.005); for (let i = 0; i < 6; i++) this.spark(x + Math.cos(i) * 34, y + Math.sin(i) * 26, 16, 0x8a8274); } }); }

  // ── Eating ───────────────────────────────────────────────────────────

  private absorb(age: number, dt: number): void {
    this.steer({ x: 480 + Math.sin(this.now / 300) * 60, y: 300 + Math.cos(this.now / 300) * 44 }, 230, dt);
    if (age > 2500) { this.openTo = 1; this.chargeTo = (age - 2500) / 1200; }
    if (Math.floor(age / 190) !== Math.floor((age - dt * 1000) / 190) && age < 2300) Sfx.playAt('bubble', this.x);
    if (age > ABSORB) this.become();
    else if (age > 3500 && age - dt * 1000 <= 3500) { this.sound(this.phase === 3 ? 'torment' : 'beam-charge'); this.shake(800, this.phase === 3 ? 0.014 : 0.006); }
  }

  // ── The end ──────────────────────────────────────────────────────────

  private finish(): void {
    const { scene } = this.api; this.spark(this.x, this.y, 330, 0xffffff); this.spark(this.x, this.y, 220, this.worn.pal.glow); this.shake(900, 0.018); Sfx.playAt('explosion-large', this.x);
    for (const s of this.parts) { this.api.removeEnemy(s); s.destroy(); } this.parts = [];
    if (!this.hard) { this.setMode('fallen'); this.grown = 0; this.banner('VENOM IS BEATEN', PLAIN.pal); this.after(1900, () => { this.setMode('done'); this.api.bossVictory(); }); return; }
    this.setMode('fallen'); this.grown = 0; this.x = 480; this.y = 285; scene.cameras.main.flash(900, 60, 0, 8); this.after(2300, () => this.offer());
  }

  private offer(): void {
    const { scene, width: W } = this.api, y = 452; this.api.setPointerLatched(true); this.said?.destroy();
    const head = scene.add.text(W / 2, 150, 'VENOM IS DOWN', { fontFamily: FONT, fontSize: '32px', color: '#ffffff', stroke: '#0a0406', strokeThickness: 7 }).setOrigin(0.5).setDepth(28); this.choice.push(head);
    for (const o of [{ c: 'spare' as const, x: W / 2 - 180, label: 'SPARE', sub: 'Gives Dream', col: 0xe8ecfa, hex: '#e8ecfa' }, { c: 'kill' as const, x: W / 2 + 180, label: 'KILL', sub: 'Gives Justice', col: 0xe04050, hex: '#ff6a74' }]) {
      const g = scene.add.graphics().setDepth(27), paint = (hot: boolean): void => { g.clear(); poly(g, o.x, y, 0, [[-138, 40], [-118, -40], [138, -40], [118, 40]], 0x0a0608, 0.95); poly(g, o.x, y, 0, [[-138, 40], [-118, -40], [138, -40], [118, 40]], o.col, hot ? 0.3 : 0.1); line(g, [[o.x - 138, y + 40], [o.x - 118, y - 40], [o.x + 138, y - 40], [o.x + 118, y + 40], [o.x - 138, y + 40]], hot ? 5 : 3, o.col); };
      paint(false);
      const t1 = scene.add.text(o.x, y - 10, o.label, { fontFamily: FONT, fontSize: '28px', color: o.hex, stroke: '#0a0406', strokeThickness: 5 }).setOrigin(0.5).setDepth(28), t2 = scene.add.text(o.x, y + 22, o.sub, { fontFamily: FONT, fontSize: '13px', color: '#d8ccd0' }).setOrigin(0.5).setDepth(28);
      const hit = scene.add.rectangle(o.x, y, 262, 80, 0xffffff, 0).setDepth(29).setInteractive({ useHandCursor: true }).on('pointerover', () => paint(true)).on('pointerout', () => paint(false)).on('pointerdown', () => this.decide(o.c));
      this.choice.push(g, t1, t2, hit);
    }
  }
  private decide(c: BossOutcome): void {
    if (this.outcome) return; this.outcome = c; this.modeAt = this.now;
    for (const o of this.choice) o.destroy(); this.choice = []; this.api.setPointerLatched(false);
    // Saved the moment it is chosen, whatever happens to the results screen.
    PlayerData.unlockElement(c === 'kill' ? 'justice' : 'dream');
    if (c === 'kill') { this.sound('slash'); this.api.scene.cameras.main.flash(400, 255, 255, 255); this.shake(600, 0.016); this.after(260, () => { this.spark(480, 285, 200, 0xc42a3a); this.sound('explosion-medium'); }); }
    else { this.sound('heal'); this.api.scene.cameras.main.flash(1100, 220, 230, 255); this.spark(480, 285, 240, 0xffffff); }
    this.after(2700, () => { this.setMode('done'); this.api.bossVictory(c); });
  }

  // ── Drawing ──────────────────────────────────────────────────────────

  private said: Phaser.GameObjects.Text | null = null;
  private banner(text: string, p: Pal, size = 34): void {
    const { scene, width: W } = this.api, t = scene.add.text(W / 2, 128, text, { fontFamily: FONT, fontSize: `${size}px`, color: `#${p.hot.toString(16).padStart(6, '0')}`, stroke: `#${p.dark.toString(16).padStart(6, '0')}`, strokeThickness: 9 }).setOrigin(0.5).setDepth(27).setAlpha(0).setScale(1.25);
    this.said?.destroy(); this.said = t; this.bits.push(t); scene.tweens.add({ targets: t, alpha: 1, scale: 1, duration: 200, ease: 'Back.Out' }); scene.tweens.add({ targets: t, alpha: 0, delay: 1500, duration: 450 });
  }

  private draw(): void {
    const now = this.now, age = now - this.modeAt, g = this.gBody; let pal = this.worn.pal;
    this.gAir.clear(); drawAmbience(this.gAir, this.api.width, now, pal);
    this.drawField();
    const top = this.gTop, lobs = this.lobs.filter((l) => l.at > now); this.lobs = this.truce ? [] : lobs;
    for (const l of this.lobs) { const k = (now - l.born) / (l.at - l.born), x = l.x0 + (l.x - l.x0) * k, y = l.y0 + (l.y - l.y0) * k - Math.sin(k * Math.PI) * 120; top.fillStyle(pal.dark, 1); top.fillCircle(x, y, 12); top.fillStyle(pal.lit, 1); top.fillCircle(x, y, 9.5); top.fillStyle(pal.hot, 0.9); top.fillCircle(x - 3, y - 3, 3.4); }
    // The cone, before he throws it.
    if (this.mode === 'hold' && this.last === 'cone' && now - this.mem.coneAt < this.mem.coneFor) { const w = this.gWarn, k = (now - this.mem.coneAt) / this.mem.coneFor, h = this.mem.coneHalf, r = this.mem.coneReach; w.fillStyle(pal.lit, 0.12 + 0.14 * k); w.slice(this.x, this.y, r * (0.4 + 0.6 * k), this.a - h, this.a + h, false); w.fillPath(); w.lineStyle(3, pal.glow, 0.9); w.beginPath(); w.moveTo(this.x, this.y); w.arc(this.x, this.y, r, this.a - h, this.a + h); w.closePath(); w.strokePath(); }
    // Where he is about to go.
    if (this.mode === 'windup' && this.dash) { const w = this.gWarn, k = clamp(1 - (this.dash.go - now) / 900, 0, 1), c = Math.cos(this.a), s = Math.sin(this.a), at = (u: number, v: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(this.x + c * u - s * v, this.y + s * u + c * v); w.fillStyle(pal.lit, 0.12 + 0.16 * k); w.fillPoints([at(0, -60), at(1100, -60), at(1100, 60), at(0, 60)], true); w.lineStyle(3, this.lookAt !== null ? 0xffffff : pal.glow, 0.9); for (const e of [-60, 60]) { const p = at(0, e), q = at(1100, e); w.lineBetween(p.x, p.y, q.x, q.y); } for (let i = 0; i < 6; i++) { const q = at(90 + i * 130 + ((now * 0.3) % 130), 0); poly(w, q.x, q.y, this.a, [[-14, -28], [16, 0], [-14, 28], [-2, 0]], pal.glow, 0.55); } }
    if (this.mode === 'absorb') {
      const spin = this.morsels.length, land = 2300, going = clamp((age - 2700) / 900, 0, 1), k = clamp((age - 3300) / 900, 0, 1), next = this.strainFor(this.phase).pal;
      pal = mixPal(this.from, next, k); if (this.phase === 3 && age > 3400) pal = mixPal(pal, { ...next, lit: 0xffffff, hide: next.glow }, 0.4 + 0.4 * Math.sin(now / 30));
      // Round and round, slower each time, until one stops at the top.
      const lit = age < land ? Math.floor(spin * 3.4 * (1 - (1 - Math.min(1, age / land)) ** 2.4)) % spin : this.pick;
      this.morsels.forEach((m, i) => { const a = -Math.PI / 2 + ((i - this.pick) / spin) * TAU, on = i === this.pick && age >= land, out = Math.min(1, age / 500) * 175, d = on ? out * (1 - going) : out * (age > land ? 1 - clamp((age - land) / 400, 0, 1) : 1); if (!on && age > land + 400) return; drawMorsel(top, 480 + Math.cos(a) * d * 1.25, 300 + Math.sin(a) * d, (i === lit ? 31 : 24) * (on ? 1 - going * 0.7 : 1), m.pal, m.id, now, i === lit ? 1 : 0); });
    }
    g.clear();
    if (this.mode === 'fallen') {
      if (this.hard) { const since = this.outcome ? clamp(age / 1500, 0, 1) : 0; g.save(); g.translateCanvas(480, 285); g.scaleCanvas(1.7, 1.7); drawFallen(g, 0, 0, now, clamp(this.outcome ? 1 : age / 1300, 0, 1), this.outcome === 'spare' ? since : 0, this.outcome === 'kill' ? clamp(age / 500, 0, 1) : 0); g.restore(); if (this.outcome === 'kill' && age < 380) line(top, [[330, 170], [480, 290], [650, 400]], 16 * (1 - age / 380), 0xffffff); }
      this.gBar.clear(); this.barName.setText(''); this.barPerk.setText(''); return;
    }
    const segs: Seg[] = [{ x: this.x, y: this.y, a: this.a, r: this.rOf(0) }]; this.parts.forEach((s, i) => { const q = segs[i]; segs.push({ x: s.x, y: s.y, a: Math.atan2(q.y - s.y, q.x - s.x), r: this.rOf(i + 1) }); });
    const id = this.mode === 'absorb' && age > 3700 ? this.strainFor(this.phase).id : this.worn.id, low = 1 - this.api.npc.hp / this.api.npc.maxHp;
    const pose: Pose = { segs, pal, id, now, hard: this.hard, open: this.open, claws: this.claws, charge: this.charge, hurt: clamp(1 - (now - this.hurtAt) / 140, 0, 1), rot: this.last4 ? 1 : this.phase * 0.2 + low * 0.1, look: this.aim(), spent: this.mode === 'spent', grown: this.mode === 'dying' ? Math.max(0.1, 1 - age / 2700) : this.grown };
    drawSlug(g, pose); this.bar(pal);
  }

  private bar(p: Pal): void {
    const g = this.gBar, { npc, width: W, height: H } = this.api, w = 500, x = W / 2 - w / 2, y = H - 78, k = clamp(npc.hp / npc.maxHp, 0, 1);
    g.clear(); poly(g, W / 2, y + 7, 0, [[-w / 2 - 12, 11], [-w / 2 - 4, -11], [w / 2 + 12, -11], [w / 2 + 4, 11]], 0x060806, 0.95); g.fillStyle(p.dark, 1); g.fillRect(x, y, w, 14); g.fillStyle(p.lit, 1); g.fillRect(x, y, w * k, 14); g.fillStyle(p.glow, 1); g.fillRect(x, y, w * k, 5); if (this.now - this.hurtAt < 120) { g.fillStyle(0xffffff, 0.5); g.fillRect(x, y, w * k, 14); }
    // A drop for each body he has left.
    for (let i = 0; i < 4; i++) { const q = W / 2 - 33 + i * 22; g.fillStyle(0x060806, 1); g.fillCircle(q, y - 13, 8); g.fillStyle(i < this.phase ? 0x2a302a : i === this.phase ? p.hot : p.lit, 1); g.fillCircle(q, y - 13, 5.5); }
    if (this.barName.text !== this.worn.title) this.barName.setText(this.worn.title); if (this.barPerk.text !== this.worn.perk) this.barPerk.setText(this.worn.perk);
  }
}
