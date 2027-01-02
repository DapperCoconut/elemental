import Phaser from 'phaser';
import { Sfx } from '../audio';
import { TownWalker } from '../campaign/town/TownWalker';
import { findElementDef } from '../data/ElementRoster';
import type { DamageOpts, Fighter } from '../entities/Fighter';
import type { HubArenaApi } from '../hub/HubArenaKit';
import type { HubReturn } from '../hub/HubDuel';
import { slowOf } from '../hub/MineFoes';
import { Hub, HubListener } from '../hub/HubNet';
import { BallAway } from './BallAway';
import { BallBots } from './BallBots';
import { BallSim, force, homeOf, Man, meet, roll } from './BallSim';
import { payBall } from './BallRewards';
import { BallStage } from './BallStage';
import { BALL_R, BallEvent, BallHub, BallMsg, cleanBall, isBallMsg, KICK, PITCH, packWorld, SPOT, Team, TEAM_NAME, teamOf, unpackWorld, World } from './BallTypes';

/**
 * A football match, run inside ArenaScene like Perfect Void. The ball is a real enemy body in the npc seat, so every kit can
 * already aim at it: damage becomes a kick, and slows, stuns and shoves work on it as they are. Nobody else on the pitch has a
 * body at all, which is why nobody can be hurt. The host keeps the match (`BallSim`); each machine plays its own player and
 * says what they did to the ball.
 */

const BLANK = 'hub-blank', BODY_HP = 400;
const STALE_MS = 6000, SEND_MS = 80, HIT_MS = 45;
/** Hits run together for this long, so a stream of small ones is worth one of the same size. */
const MERGE_MS = 350, DOT = 0.35;
/** After its first use in a shootout an ability goes on working this long: enough for a burst or a second press. */
const ONCE_MS = 900;
const KEYS = ['Click', 'E', 'R', 'F', 'Q'];
/** Elements whose own abilities do no damage at all: whatever they cast is a kick, at a ball in front of them. */
const GENTLE = new Set(['gluttony', 'death', 'immortality']), GENTLE_REACH = 190;

export class BallKit {
  readonly men: Man[];
  readonly sim: BallSim;
  private bots: BallBots;
  private away: BallAway;
  private stage: BallStage;
  private me: Man | undefined;
  private host: string;
  private walkers = new Map<number, TownWalker>();
  private to = new Map<number, { x: number; y: number }>();
  /** By this match's own clock, which stands still while the tab is hidden: nobody is gone because I was away. */
  private heard = new Map<number, number>();
  /** Took the match over from somebody. */
  private heir = false;
  /** Where the ball's body was left, to see what has been done to it since. */
  private left = { x: 0, y: 0 };
  private opts: DamageOpts | undefined;
  private heat = 0;
  /** Not told to the host yet. */
  private owed = [0, 0, 0, 0, 0];
  private hitIn = 0;
  private sendIn = 0;
  private kickedAt = -9999;
  private clock = 0;
  private spent = new Map<string, number>();
  private locked = new Set<string>();
  private saidSpent = false;
  private result: (HubReturn & { at: number }) | null = null;
  private escAt = 0;
  private gone = false;
  private actAt = 0;
  private key: Phaser.Input.Keyboard.Key | undefined;

  constructor(private api: HubArenaApi, private hub: BallHub) {
    const { scene, player, npc } = api;
    if (!scene.textures.exists(BLANK)) scene.textures.createCanvas(BLANK, 64, 64);
    this.men = hub.slots.map((slot, i) => ({ i, slot, team: teamOf(i), mine: !slot.bot && slot.who === Hub.uid, ...homeOf(i), vx: 0, vy: 0, face: teamOf(i) ? Math.PI : 0, moving: false, slow: 1, held: 0 }));
    this.me = this.men.find((m) => m.mine);
    this.host = hub.id.split('-')[0];
    this.sim = new BallSim({ men: this.men, emit: (a, v) => this.emit(a, v) });
    this.bots = new BallBots({ sim: this.sim, men: this.men, act: (m, a, x, y) => this.act(m.i, a, x, y) });
    this.stage = new BallStage(scene);
    this.away = new BallAway((id) => api.kit(id));
    player.minHpFloor = 1; player.isInvincible = false;
    this.wire(npc);
    Hub.listeners.add(this.listener);
    for (const m of this.men) this.heard.set(m.i, 0);
    player.on('cast', this.cast);
    this.key = api.keys.e;
    this.lineUp();
    this.stage.tip(this.me ? `You are on the ${TEAM_NAME[this.me.team].toLowerCase()} side. Knock the ball into the goal on the ${this.me.team ? 'left' : 'right'}. Your attacks move it and hurt nobody.` : '', 9000);
    Sfx.play('countdown-tick');
  }

  get w(): World { return this.sim.w; }
  get isHost(): boolean { return this.host === Hub.uid; }
  private get others(): Man[] { return this.men.filter((m) => !m.mine && !m.slot.bot); }
  /** It is this player's turn in a shootout. */
  private get myTurn(): boolean { const { shoot: s, stage } = this.w; return stage === 'shoot' && !!s && !!this.me && s.who[s.turn] === this.me.i; }

  close(): void {
    if (this.gone) return;
    this.gone = true;
    Hub.listeners.delete(this.listener);
    this.api.player.off('cast', this.cast);
  }

  finish(): HubReturn { return this.result ?? { from: 'ball' }; }
  /** Lining up, watching somebody else's shootout, or done. */
  holdsPlayer(): boolean { const { w } = this; return !this.me || w.stage === 'kickoff' || w.stage === 'over' || (w.stage === 'shoot' && !(this.myTurn && w.shoot!.st !== 'set')); }

  /** Pausing would stop the match for everybody, so with company ESC twice leaves instead. */
  noPause(): boolean {
    if (this.result) { this.leave(); return true; }
    if (!this.others.length) return false;
    if (Date.now() < this.escAt) { this.leave(); return true; }
    this.escAt = Date.now() + 2500;
    this.stage.say('ESC AGAIN TO LEAVE', '#ffe9a6', 1800);
    return true;
  }

  private leave(): void { if (!this.gone) this.api.leave(this.finish()); }

  // ── The ball's body ──────────────────────────────────────────────────

  private wire(f: Fighter): void {
    f.setTexture(BLANK);
    f.setMaxHp(BODY_HP);
    f.minHpFloor = 1;
    f.hideHealthBar();
    (f.body as Phaser.Physics.Arcade.Body).setCircle(BALL_R, 32 - BALL_R, 32 - BALL_R);
    f.immortalityHitFilter = (n: number, o?: DamageOpts) => { this.opts = o; return this.me && this.sim.takes(this.me.i) ? n : 0; };
    f.on('damaged', (n: number) => { const o = this.opts; this.opts = undefined; this.struck(n, o); });
  }

  /** Damage is a kick, away from wherever it came from. */
  private struck(n: number, o?: DamageOpts): void {
    const { player } = this.api, b = this.w.ball, dot = !!(o?.dot || o?.fireDot);
    if (!(n > 0) || !this.me) return;
    let dx = 0, dy = 0;
    if (!dot && o?.sourceX !== undefined && o.sourceY !== undefined) { dx = b.x - o.sourceX; dy = b.y - o.sourceY; }
    if (Math.hypot(dx, dy) < 5) { dx = b.x - player.x; dy = b.y - player.y; }
    if (Math.hypot(dx, dy) < 5) { const p = this.api.scene.input.activePointer; dx = p.worldX - player.x; dy = p.worldY - player.y; }
    const d = Math.hypot(dx, dy) || 1, v = force(this.heat + n) - force(this.heat), k = (v * (dot ? DOT : 1)) / d;
    this.heat += n;
    this.push(dx * k, dy * k);
  }

  private nudge(key: string): void {
    const { player } = this.api, b = this.w.ball, p = this.api.scene.input.activePointer, d = Math.hypot(b.x - player.x, b.y - player.y);
    const a = Math.atan2(p.worldY - player.y, p.worldX - player.x), off = Phaser.Math.Angle.Wrap(Math.atan2(b.y - player.y, b.x - player.x) - a);
    if (d < GENTLE_REACH && (Math.abs(off) < 0.6 || d < 60)) this.struck(key === 'Q' ? 70 : key === 'Click' ? 14 : 28, { sourceX: b.x - Math.cos(a) * 40, sourceY: b.y - Math.sin(a) * 40 });
  }

  /** `dx, dy`: speed. `mx, my`: carried there. */
  private push(dx: number, dy: number, mx = 0, my = 0): void {
    if (!this.me || !this.sim.takes(this.me.i)) return;
    const hard = Math.hypot(dx, dy);
    if (hard > 60) { this.kickedAt = this.clock; if (hard > 150) { Sfx.playAt('hit-medium', this.w.ball.x, { rate: hard > 600 ? 0.7 : 1.15, volume: Math.min(1, 0.35 + hard / 900) }); this.stage.burst(this.w.ball.x, this.w.ball.y, findElementDef(this.me.slot.el)?.color ?? 0xffffff, hard > 600 ? 22 : 9, 120 + hard * 0.25); if (hard > 700) this.api.scene.cameras.main.shake(130, 0.005); } }
    this.sim.kick(this.me.i, dx, dy, mx, my);
    if (!this.isHost) { this.owed[0] += dx; this.owed[1] += dy; this.owed[2] += mx; this.owed[3] += my; }
  }

  /** What a kit has done to the body by hand since last frame: a shove, a pull, a grab. */
  private feel(dt: number): void {
    const f = this.api.npc, body = f.body as Phaser.Physics.Arcade.Body, b = this.w.ball, { x: vx, y: vy } = body.velocity, v = Math.hypot(vx, vy);
    let mx = f.x - this.left.x, my = f.y - this.left.y;
    const d = Math.hypot(mx, my);
    let ux = 0, uy = 0, speed = 0;
    if (v > 10) { ux = vx / v; uy = vy / v; speed = Math.min(620, v); if (d < v * dt * 1.8 + 1) mx = my = 0; } else if (d > 0.4 && d < 90) { ux = mx / d; uy = my / d; speed = Math.min(480, d / Math.max(0.008, dt)); }
    // Sent clean off the pitch, or anything that far at once from off it: it has not gone anywhere.
    const x = b.x + mx, y = b.y + my;
    if (d > 320 || x < PITCH.l - 60 || x > PITCH.r + 60 || y < PITCH.t - 40 || y > PITCH.b + 40) mx = my = 0;
    const have = b.vx * ux + b.vy * uy, add = speed > 12 && have < speed ? speed - Math.max(0, have) : 0;
    if (add || mx || my) this.push(ux * add, uy * add, mx, my);
  }

  /** Everything that would hide it, kill it, or carry it out of the match is undone; what slows and holds it is read. */
  private settle(time: number): void {
    const f = this.api.npc, { me } = this, now = Date.now();
    f.hp = f.maxHp = BODY_HP; f.scorchedHp = 0; f.shieldHp = 0; f.shieldCharges = 0;
    f.glassAway = f.atomInside = f.mercuryGhost = f.painGhost = f.immortalityGhost = f.forsakeHell = f.woodTreeForm = false; f.atomSwallowedBy = null;
    f.isInvincible = false; f.knockbackImmune = false; f.unstoppable = false; f.dodgeChance = 0;
    if (!f.active || !f.visible) f.setActive(true).setVisible(true);
    (f.body as Phaser.Physics.Arcade.Body).enable = true;
    if (!me) return;
    if (!this.sim.takes(me.i)) {
      f.frozenUntil = f.earthStunnedUntil = f.stunnedUntil = f.deepFrozenUntil = f.burningUntil = f.toxicUntil = f.chickenUntil = 0; f.magicChainBound = false; f.bleeding = false;
      me.slow = 1; me.held = 0; this.heat = 0;
      return;
    }
    const walk = this.api.npcSpeed(), held = Math.max(f.frozenUntil - time, f.earthStunnedUntil - time, f.stunnedUntil - now, f.deepFrozenUntil - time, f.chickenUntil - now, f.magicChainBound ? f.magicChainBoundEnd - time : 0, this.api.npcHeld() || walk < 0.02 ? 120 : 0);
    me.slow = Phaser.Math.Clamp(walk * f.walkSpeedMult * slowOf(f), 0.35, 1);
    me.held = Phaser.Math.Clamp(held, 0, 2500);
    if (!this.isHost && me.held > 0) this.sim.stop(me.held);
  }

  private laid(): void {
    const f = this.api.npc, { x, y } = this.w.ball;
    const body = f.body as Phaser.Physics.Arcade.Body;
    body.reset(x, y); body.updateFromGameObject(); body.prev.copy(body.position); body.prevFrame.copy(body.position);
    this.left = { x: f.x, y: f.y };
  }

  // ── Places ───────────────────────────────────────────────────────────

  private here(m: Man): boolean { return m.mine || (m.slot.bot && this.isHost); }
  private place(m: Man, x: number, y: number): void {
    m.x = x; m.y = y; m.vx = m.vy = 0;
    this.to.set(m.i, { x, y });
    if (m.mine) (this.api.player.body as Phaser.Physics.Arcade.Body).reset(x, y);
  }
  private lineUp(): void {
    for (const m of this.men) { const h = homeOf(m.i); this.place(m, h.x, h.y); m.face = m.team ? Math.PI : 0; }
    // Some abilities are paid for in health, and nothing here gives it back.
    const { player } = this.api; player.scorchedHp = 0; player.hp = player.maxHp;
    this.laid();
  }
  /** One steps up; the rest wait along the halfway line. */
  private stepUp(turn: Team): void {
    const s = this.w.shoot!, up = s.who[turn];
    let n = 0;
    for (const m of this.men) { if (m.i === up) this.place(m, SPOT.from, SPOT.y); else { this.place(m, 330 + (n % 3) * 62, m.team ? 560 + (n > 2 ? 44 : 0) : 300 + (n > 2 ? 44 : 0)); n++; } m.face = 0; }
    this.unlock();
    if (this.isHost) this.bots.arm(up);
    const m = this.men[up];
    if (m.mine) {
      const { player } = this.api;
      player.scorchedHp = 0; player.hp = player.maxHp; player.clearAllCooldowns(); player.ultCharge = 9999;
      this.stage.tip('Each ability works once. Score as many as you can before they run out.', 5000);
    }
    this.stage.say(m.mine ? 'YOUR TURN' : `${m.slot.name.toUpperCase()} SHOOTS`, '#ffffff', 1500);
    this.laid();
  }

  // ── Each ability once ────────────────────────────────────────────────

  private unlock(): void { const { player } = this.api; for (const id of this.locked) player.unlockAbility(id); this.locked.clear(); this.spent.clear(); this.saidSpent = false; }

  private once(): void {
    if (!this.myTurn || this.w.shoot!.st === 'set') return;
    const { player } = this.api;
    // A card can change its ability with the kit's form, so it is the key that is spent, whatever is on it.
    for (const a of player.element.abilities) if (this.clock - (this.spent.get(a.displayKey) ?? Infinity) > ONCE_MS) this.lock(a.id);
    for (const [id, at] of this.spent) if (!KEYS.includes(id) && this.clock - at > ONCE_MS) this.lock(id);
    if (this.saidSpent || !KEYS.every((k) => this.clock - (this.spent.get(k) ?? Infinity) > ONCE_MS)) return;
    this.saidSpent = true;
    if (this.isHost) this.sim.spent(this.me!.i); else Hub.sendTo(this.host, { k: 'fb-d', id: this.hub.id });
  }
  private lock(id: string): void { this.api.player.lockAbility(id, 60_000); this.locked.add(id); }

  // ── The line ─────────────────────────────────────────────────────────

  private tell(m: BallMsg): void { for (const o of this.others) Hub.sendTo(o.slot.who, m); }
  private emit(a: BallEvent, v: number[]): void { if (!this.isHost) return; const c = v.map((n) => Math.round(n)); this.tell({ k: 'fb-e', id: this.hub.id, a, v: c }); this.play(a, c); }
  private act(s: number, a: number, x: number, y: number): void { this.stage.act(this.men[s], a, x, y); Sfx.playAt('cast-click', this.men[s].x, { volume: 0.3 }); this.tell({ k: 'fb-a', id: this.hub.id, s, a, x: Math.round(x), y: Math.round(y) }); }

  private cast = (id: string): void => {
    const m = this.me;
    if (!m) return;
    const a = this.api.player.element.abilities.find((q) => q.id === id), key = a?.displayKey ?? id;
    if (this.myTurn && this.w.shoot!.st === 'aim' && !this.spent.has(key)) this.spent.set(key, this.clock);
    if (GENTLE.has(m.slot.el)) this.nudge(key);
    if (this.clock < this.actAt || !this.others.length) return;
    this.actAt = this.clock + 160;
    const p = this.api.scene.input.activePointer;
    this.tell({ k: 'fb-a', id: this.hub.id, s: m.i, a: key === 'Q' ? KICK.big : KICK.shot, x: Math.round(p.worldX), y: Math.round(p.worldY) });
  };

  private listener: HubListener = {
    onGone: (uid) => this.lost(uid),
    onDirect: (from, raw) => {
      if (!isBallMsg(raw)) return;
      const m = cleanBall(raw), i = this.men.findIndex((x) => x.slot.who === from);
      if (!m || i < 0 || !('id' in m) || m.id !== this.hub.id) return;
      this.heard.set(i, this.clock);
      // Back from a hidden tab: their place is theirs again, but not the match if somebody has it now.
      if (this.men[i].slot.bot) this.men[i].slot = { ...this.men[i].slot, bot: false };
      if (m.k === 'fb-s' && this.isHost && !this.heir) this.host = from;
      this.hear(m, i, from);
    },
  };

  private hear(m: BallMsg, i: number, from: string): void {
    const boss = from === this.host && !this.isHost;
    switch (m.k) {
      case 'fb-s': if (boss) { this.ease(m.w); for (let k = 0; k + 7 <= m.b.length; k += 7) { const o = this.men[m.b[k]]; if (o?.slot.bot) this.readMan(o, m.b.slice(k + 1, k + 7)); } } return;
      case 'fb-m': this.readMan(this.men[i], m.m); return;
      case 'fb-h': if (this.isHost) { const [dx, dy, mx, my] = m.h, n = Math.hypot(dx, dy), k = n > 1300 ? 1300 / n : 1, d = Math.hypot(mx, my), j = d > 200 ? 200 / d : 1; this.sim.kick(i, dx * k, dy * k, mx * j, my * j); } return;
      case 'fb-d': if (this.isHost) this.sim.spent(i); return;
      case 'fb-e': if (boss) this.play(m.a, m.v); return;
      case 'fb-a': { const s = this.men[m.s]; if (s && !s.mine && (s.i === i || (s.slot.bot && from === this.host))) this.stage.act(s, m.a, m.x, m.y); return; }
      default: return;
    }
  }

  private readMan(o: Man, [x, y, face, moving, slow, held]: number[]): void {
    if (o.mine) return;
    this.to.set(o.i, { x: Phaser.Math.Clamp(x, 0, 1200), y: Phaser.Math.Clamp(y, 100, 800) });
    o.face = face; o.moving = !!moving; o.slow = Phaser.Math.Clamp(slow, 0.35, 1); o.held = Phaser.Math.Clamp(held, 0, 2500);
  }

  /** The host's match, taken as said; the ball eased towards, and hardly at all just after a kick of ours it has not heard of yet. */
  private ease(v: number[]): void {
    const { w } = this, was = { ...w.ball }, b = unpackWorld(w, v);
    if (!b) return;
    const off = Math.hypot(b.x - was.x, b.y - was.y), fresh = this.clock - this.kickedAt < 260, k = off > 230 && !fresh ? 1 : fresh ? 0.06 : 0.4, q = fresh ? 0.06 : 0.75;
    w.ball = { ...b, x: was.x + (b.x - was.x) * k, y: was.y + (b.y - was.y) * k, vx: was.vx + (b.vx - was.vx) * q, vy: was.vy + (b.vy - was.vy) * q };
  }

  /** Somebody has gone: a regular plays on for them, and if they kept the match the next of us does. */
  private lost(uid: string): void {
    const m = this.men.find((x) => !x.slot.bot && x.slot.who === uid && !x.mine);
    if (!m || this.result) return;
    m.slot = { ...m.slot, bot: true };
    m.slow = 1; m.held = 0;
    this.stage.say(`${m.slot.name.toUpperCase()} HAS GONE`, '#ffb0a0', 1600);
    if (this.host === uid) { this.host = this.men.find((x) => !x.slot.bot)?.slot.who ?? Hub.uid; if (this.isHost) { this.heir = true; this.sim.adopt(); } }
    if (this.isHost && this.w.shoot?.who[this.w.shoot.turn] === m.i) this.bots.arm(m.i);
  }

  private nums(m: Man): number[] { return [Math.round(m.x), Math.round(m.y), Math.round(m.face * 100) / 100, +m.moving, Math.round(m.slow * 100) / 100, Math.round(m.held)]; }

  private talk(delta: number): void {
    this.sendIn -= delta; this.hitIn -= delta;
    if (!this.others.length) return;
    const id = this.hub.id;
    if (!this.isHost && this.hitIn <= 0 && this.owed.some((n) => Math.abs(n) > 0.5)) { this.hitIn = HIT_MS; Hub.sendTo(this.host, { k: 'fb-h', id, h: this.owed.map((n) => Math.round(n * 10) / 10) }); this.owed = [0, 0, 0, 0, 0]; }
    if (this.sendIn > 0) return;
    this.sendIn = SEND_MS;
    if (this.me) this.tell({ k: 'fb-m', id, m: this.nums(this.me) });
    if (this.isHost) this.tell({ k: 'fb-s', id, w: packWorld(this.w), b: this.men.filter((m) => m.slot.bot).flatMap((m) => [m.i, ...this.nums(m)]) });
    for (const m of this.others) if (this.clock - (this.heard.get(m.i) ?? 0) > STALE_MS) this.lost(m.slot.who);
  }

  // ── What happened ────────────────────────────────────────────────────

  private play(a: BallEvent, v: number[]): void {
    const { stage, w } = this, cam = this.api.scene.cameras.main, name = (i: number): string => (i < 0 ? '' : this.men[i]?.mine ? 'YOU' : this.men[i]?.slot.name.toUpperCase() ?? '');
    switch (a) {
      case 'kickoff': this.lineUp(); Sfx.play('countdown-tick'); return;
      case 'touch': if (v[2] > 260) { Sfx.playAt('hit-light', v[0], { rate: 0.8, volume: Math.min(0.8, v[2] / 1100) }); stage.burst(v[0], v[1], 0xdff0d0, Math.min(12, v[2] / 70), 110); } return;
      case 'post': Sfx.playAt(v[3] ? 'clang' : 'stone-slam', v[0], { rate: v[3] ? 1.3 : 1.7, volume: Math.min(0.7, v[2] / 1000) }); if (v[3]) stage.burst(v[0], v[1], 0xffffff, 8, 160); return;
      case 'save': stage.burst(w.ball.x, w.ball.y, 0xffffff, 12, 170); return;
      case 'goal': {
        const [team, by, help, own] = v, t = (team ? 1 : 0) as Team;
        stage.net(t ? 0 : 1, w.ball.y); stage.cheer(t, w.ball.x, w.ball.y); cam.shake(320, 0.008);
        Sfx.play('explosion-medium', { rate: 1.2, volume: 0.6 }); Sfx.play(this.me && this.me.team !== t ? 'gust' : 'level-up');
        stage.say(own >= 0 ? 'OWN GOAL' : 'GOAL', t ? '#ff9a90' : '#9accff', 1900);
        stage.tip(own >= 0 ? `Off ${this.men[own].slot.name}` : `${this.men[by]?.slot.name ?? TEAM_NAME[t]}${help >= 0 ? `, from ${this.men[help].slot.name}` : ''}`, 2200);
        return;
      }
      case 'shoot': stage.say('SHOOTOUT', '#ffe9a6', 1600); stage.tip(`${name(v[0])} against ${name(v[1])}`, 3000); Sfx.play('boss-intro', { rate: 1.3 }); return;
      case 'turn': if (w.shoot) { w.shoot.turn = v[0] ? 1 : 0; w.shoot.st = 'set'; w.shoot.at = 0; w.ball = { ...w.ball, x: SPOT.x, y: SPOT.y, vx: 0, vy: 0, spin: 0, held: 0 }; this.stepUp(w.shoot.turn); } return;
      case 'net': stage.net(1, w.ball.y); stage.cheer(v[0] ? 1 : 0, w.ball.x, w.ball.y); Sfx.play('level-up'); stage.say('GOAL', '#ffe9a6', 900); return;
      case 'spent': this.unlock(); return;
      case 'over': this.over(v[0] ? 1 : 0, v[1]); return;
      default: return;
    }
  }

  private over(winner: Team, mvp: number): void {
    if (this.result) return;
    const { me, w } = this, won = !!me && me.team === winner, best = won && mvp === me!.i;
    w.stage = 'over'; w.winner = winner; w.mvp = mvp;
    this.unlock();
    this.result = { from: 'ball', at: this.clock, won, ...(me ? payBall(won, best) : {}) };
    this.stage.table(w, this.men, me, won ? ['Common Treasure Crate', ...(best ? ['Adrenaline Shard'] : [])] : []);
    Sfx.play(won ? (best ? 'reward-big' : 'victory') : 'defeat');
  }

  // ── Every frame ──────────────────────────────────────────────────────

  update(time: number, rawDelta: number): void {
    if (this.gone) return;
    const delta = Math.min(60, rawDelta), dt = delta / 1000, { me } = this;
    this.clock += delta;
    this.heat *= Math.exp(-delta / MERGE_MS);
    this.feel(dt);
    this.settle(time);
    if (me) this.mine(me, dt);
    this.walk(dt);
    if (this.isHost) { this.sim.update(delta); this.bots.update(delta); } else this.follow(delta);
    this.away.update(delta);
    this.once();
    this.laid();
    this.report();
    this.draw(time, delta);
    this.talk(delta);
    if (this.result && this.clock - this.result.at > (this.key?.isDown && this.clock - this.result.at > 900 ? 0 : 14_000)) this.leave();
  }

  /** A guest's match between one word from the host and the next. */
  private follow(delta: number): void {
    const { w } = this, dt = delta / 1000;
    w.at += delta;
    if (w.shoot) w.shoot.at += delta;
    if (w.stage === 'play' || w.shoot?.st === 'aim') w.left = Math.max(0, w.left - delta);
    // The word that it was over was missed.
    if (w.stage === 'over' && !this.result && w.winner >= 0) this.over(w.winner as Team, w.mvp);
    if (w.stage === 'kickoff' || w.stage === 'over') return;
    roll(w.ball, dt, w.shoot, w.stage === 'goal' || w.shoot?.st === 'show');
    if (w.stage === 'play' && this.me) meet(w.ball, this.me);
  }

  private mine(m: Man, dt: number): void {
    const { player, scene } = this.api, p = scene.input.activePointer, shooting = this.w.stage === 'shoot';
    player.hp = Math.max(1, player.hp);
    if (this.holdsPlayer()) { if (Math.hypot(player.x - m.x, player.y - m.y) > 3) (player.body as Phaser.Physics.Arcade.Body).reset(m.x, m.y); }
    // A shootout is not a walk to the goal line.
    const x = Phaser.Math.Clamp(player.x, PITCH.l - 14, shooting ? 900 : PITCH.r + 14), y = Phaser.Math.Clamp(player.y, PITCH.t - 16, PITCH.b + 14);
    if (x !== player.x || y !== player.y) player.setPosition(x, y);
    const far = Math.hypot(x - m.x, y - m.y), k = far > 60 ? 0 : 1 / Math.max(0.008, dt);
    m.vx += (Phaser.Math.Clamp((x - m.x) * k, -520, 520) - m.vx) * 0.5; m.vy += (Phaser.Math.Clamp((y - m.y) * k, -520, 520) - m.vy) * 0.5;
    m.x = x; m.y = y;
    m.face = Math.atan2(p.worldY - y, p.worldX - x);
    m.moving = Math.hypot(m.vx, m.vy) > 20;
  }

  private walk(dt: number): void {
    const k = Math.min(1, dt / 0.09);
    for (const m of this.men) {
      if (this.here(m)) continue;
      const to = this.to.get(m.i);
      if (!to) continue;
      const x = m.x + (to.x - m.x) * k, y = m.y + (to.y - m.y) * k;
      m.vx = Phaser.Math.Clamp((x - m.x) / Math.max(0.008, dt), -520, 520); m.vy = Phaser.Math.Clamp((y - m.y) / Math.max(0.008, dt), -520, 520);
      m.x = x; m.y = y;
    }
  }

  /** What the rest of the Hub sees of it on the pitch there. */
  private report(): void {
    const { player } = this.api, { w } = this;
    Hub.setPos({
      z: 'ball', x: Math.round(player.x), y: Math.round(player.y), f: 0, m: false,
      ...(this.isHost && w.stage !== 'over' ? { b: { id: this.hub.id, s: [w.shoot ? w.shoot.goals[0] : w.score[0], w.shoot ? w.shoot.goals[1] : w.score[1]], t: Math.round(w.left / 1000), x: Math.round(w.ball.x), y: Math.round(w.ball.y), p: this.men.flatMap((m) => [Math.round(m.x), Math.round(m.y)]), e: this.men.map((m) => m.slot.el) } } : {}),
    });
  }

  private draw(time: number, delta: number): void {
    const { scene } = this.api;
    for (const m of this.men) {
      if (m.mine) continue;
      let k = this.walkers.get(m.i);
      if (!k) { k = new TownWalker(scene, m.slot.el, m.x, m.y, { bare: true, skin: m.slot.skin, mastered: m.slot.mastered }); k.container.setScale(0.92); this.walkers.set(m.i, k); }
      k.update(delta, m.x, m.y + 12, m.moving, m.face);
      k.container.setDepth(5 + m.y / 100_000);
    }
    this.stage.draw({ time, delta, w: this.w, men: this.men, me: this.me, myTurn: this.myTurn, spent: [...this.spent.keys()] });
  }
}
