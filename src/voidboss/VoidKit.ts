import Phaser from 'phaser';
import { Sfx } from '../audio';
import { TownWalker } from '../campaign/town/TownWalker';
import { findElementDef } from '../data/ElementRoster';
import { BaseAvatar } from '../elements/kits/ElementVisuals';
import type { EarthKit } from '../elements/kits/EarthKit';
import type { ElectricityKit } from '../elements/kits/ElectricityKit';
import type { SubterfugeKit } from '../elements/kits/SubterfugeKit';
import type { WoodGift, WoodKit } from '../elements/kits/WoodKit';
import type { DamageOpts, Fighter } from '../entities/Fighter';
import { DIFFICULTY_PRESETS, NpcOpponent } from '../entities/NpcOpponent';
import type { HubArenaApi } from '../hub/HubArenaKit';
import type { HubReturn } from '../hub/HubDuel';
import { slowOf } from '../hub/MineFoes';
import { Hub, HubListener } from '../hub/HubNet';
import { ACT, powerOf, VoidBots } from './VoidBots';
import { setVoidFight } from './VoidHooks';
import { fallAt, fallCount, handPose, hits, isMove, lasts, Move, newMove, STOMP_MS } from './VoidMoves';
import { payVoid } from './VoidRewards';
import { Mate, VoidSim } from './VoidSim';
import { Ally, VoidStage } from './VoidStage';
import {
  Blow, BRIDGE, BUTTON, cleanVoid, EMPOWER_MS, FACE, FLOOR, FOES, GUARD_R, isVoidMsg, JUMP_MS, PHASE_HURT, PHASE_NAME, packWorld, RUNE, RUNE_COST, unpackWorld, VoidAsk, VoidEl, VoidEvent, VoidMsg, VoidSlot, World,
} from './VoidTypes';

/**
 * Perfect Void, run inside ArenaScene like the mine: everything that can be hit is an ordinary fighter's body with its
 * health worked out elsewhere (`VoidSim`, on the host). Each machine plays its own player with their real kit, decides what
 * hits them, and hears the rest over the Hub.
 */

const BLANK = 'hub-blank', BODY_HP = 400;
const REVIVE_MS = 2800, REVIVE_R = 74, STALE_MS = 6000, PUPPET_FULL = 90;
export interface VoidHub { mode: 'void'; id: string; slots: VoidSlot[] }
interface Body { f: Fighter; what: number; id: number; r: number; seen: boolean }

export class VoidKit {
  readonly mates: Mate[];
  readonly moves: Move[] = [];
  readonly sim: VoidSim;
  private bots: VoidBots;
  private stage: VoidStage;
  private me: Mate | undefined;
  private host: string;
  private ep = 0;
  private bodies = new Map<string, Body>();
  private pool: Fighter[] = [];
  private present = new Set<Fighter>();
  private walkers = new Map<number, TownWalker>();
  private blows: Blow[] = [];
  private rocky = false;
  private sendIn = 0;
  private heard = new Map<number, number>();
  /** Per ball, when it next shocks. */
  private zaps = new Map<number, number>();
  /** Shocks a bot Lightning is holding: when each goes off. */
  private soaking: number[] = [];
  /** A bot Earth's shield: what is left, and when it is whole again. */
  private plate = { hp: PUPPET_FULL, back: 0 };
  private runeFill = 0;
  private hold = 0;
  private empoweredFor = 0;
  private result: (HubReturn & { at: number }) | null = null;
  private jumpWas = false;
  private escAt = 0;
  private gone = false;
  private fallen = 0;
  private broken = -1;
  private hurtFace = 0;
  private bridgeSeen = false;
  private clock = 0;

  constructor(private api: HubArenaApi, private hub: VoidHub) {
    const { scene, player } = api;
    if (!scene.textures.exists(BLANK)) scene.textures.createCanvas(BLANK, 64, 64);
    this.mates = hub.slots.map((slot, i) => {
      const mine = !slot.bot && slot.who === Hub.uid, f = mine ? player : this.puppet(), x = 390 + i * 140, y = 560;
      (f.body as Phaser.Physics.Arcade.Body).reset(x, y);
      if (mine) { player.minHpFloor = 1; player.isInvincible = false; }
      return { i, slot, f, x, y, face: -Math.PI / 2, moving: false, hp: f.hp, max: f.maxHp, down: false, rev: 0, air: 0, sh: 0, aura: 0, out: 0, mine };
    });
    this.me = this.mates.find((m) => m.mine);
    // Whoever stepped off the platforms first runs it; the fight carries their name.
    this.host = hub.id.split('-')[0];
    this.sim = new VoidSim({ mates: this.mates, moves: this.moves, emit: (a, v) => this.emit(a, v) });
    this.bots = new VoidBots({
      sim: this.sim, mates: this.mates, act: (m, a, x, y) => this.act(m.i, a, x, y), heal: (m, n) => this.healMate(m, n), raise: (m) => this.reviveSlot(m.i), anyHuman: () => this.mates.some((m) => !m.slot.bot && !m.out),
    });
    this.stage = new VoidStage(scene);
    this.wire(api.npc);
    this.present.add(api.npc);
    Hub.listeners.add(this.listener);
    for (const m of this.mates) this.heard.set(m.i, Date.now());
    BaseAvatar.rigLifts.add(this.lift);
    const kit = this;
    setVoidFight({
      bottom: 742,
      power: () => powerOf(this.me?.aura ?? 0),
      absorbed: () => { if (this.me) { this.me.aura++; Sfx.playAt('plasma-arc', this.me.x, { rate: 1.4, volume: 0.5 }); this.stage.burst(this.me.x, this.me.y, 0xb44dff, 14, 190); } },
      summonOrb: (x, y, p) => this.ask('orb', [Math.round(x), Math.round(y), p]),
      asRock: (hit) => { this.rocky = true; try { hit(); } finally { this.rocky = false; } },
      empower: () => { this.empoweredFor = EMPOWER_MS; Sfx.play('golem-ritual', { volume: 0.7 }); this.stage.burst(player.x, player.y, 0xa94dff, 40, 300); },
      empowered: () => kit.empoweredFor > 0,
      bribe: () => { if (this.empoweredFor > 0) this.ask('bribe', []); },
      horde: (x, y) => this.ask('horde', [Math.round(x), Math.round(y)]),
    });
    player.on('cast', this.cast);
    scene.input.keyboard?.on('keydown', this.mash);
    this.stage.say('PERFECT VOID', '#e0b0ff', 3000);
    Sfx.play('boss-intro');
  }

  get w(): World { return this.sim.w; }
  get isHost(): boolean { return this.host === Hub.uid; }
  private get others(): VoidSlot[] { return this.mates.filter((m) => !m.mine && !m.slot.bot).map((m) => m.slot); }
  private get possessed(): boolean { return !!this.me && this.w.husk?.slot === this.me.i; }

  close(): void {
    if (this.gone) return;
    this.gone = true;
    Hub.listeners.delete(this.listener);
    BaseAvatar.rigLifts.delete(this.lift);
    setVoidFight(null);
    this.api.player.off('cast', this.cast);
    this.api.scene.input.keyboard?.off('keydown', this.mash);
  }

  finish(): HubReturn { return this.result ?? { from: 'void' }; }
  owns(f: Fighter): boolean { return [...this.bodies.values()].some((b) => b.f === f) || this.mates.some((m) => !m.mine && m.f === f); }
  /** Down, on the button, over the bridge, or not themselves. */
  holdsPlayer(): boolean { const m = this.me; return !!m && (m.down || !!m.out || this.possessed || this.w.button === m.i || this.w.stage === 'over'); }

  /** Pausing would stop the fight for everybody, so with company ESC twice leaves instead. */
  noPause(): boolean {
    if (!this.others.length) return false;
    if (Date.now() < this.escAt) { this.leave(); return true; }
    this.escAt = Date.now() + 2500;
    this.stage.say('ESC AGAIN TO LEAVE', '#ffd27a', 1800);
    return true;
  }

  private leave(): void { if (!this.gone) this.api.leave(this.finish()); }

  // ── Bodies ───────────────────────────────────────────────────────────

  private puppet(): Fighter {
    const f = new NpcOpponent(this.api.scene, -300, -300, this.api.element, BLANK, DIFFICULTY_PRESETS[0]);
    f.setMaxHp(this.api.player.maxHp);
    f.minHpFloor = 1; f.knockbackImmune = true;
    f.hideHealthBar();
    (f.body as Phaser.Physics.Arcade.Body).moves = false;
    return f;
  }

  private wire(f: Fighter): void {
    f.setTexture(BLANK);
    f.setMaxHp(BODY_HP);
    f.minHpFloor = 1;
    f.knockbackImmune = true;
    f.hideHealthBar();
    f.immortalityHitFilter = (n: number, _o?: DamageOpts) => (this.takes(f) ? n : 0);
    f.on('damaged', (n: number) => this.struck(f, n));
  }

  private bodyOf(f: Fighter): Body | undefined { for (const b of this.bodies.values()) if (b.f === f) return b; return undefined; }

  /** Whether a blow on this body does anything just now. */
  private takes(f: Fighter): boolean {
    const b = this.bodyOf(f), { w } = this;
    if (!b || w.stage === 'intro' || w.stage === 'turn' || w.stage === 'over') return false;
    if (b.what === 0) {
      if (this.rocky || this.sim.open) return true;
      if (this.hurtFace < 0.05) this.stage.ward();
      return false;
    }
    if (b.what === 1) return !w.orbs.find((o) => o.id === b.id)?.fly;
    return true;
  }

  private struck(f: Fighter, n: number): void {
    const b = this.bodyOf(f);
    if (!b || !(n > 0)) return;
    const power = b.what === 1 ? (this.me?.slot.el === 'electricity' ? powerOf(this.me.aura) * 100 : 100) : +this.rocky, blow: Blow = [b.what, b.id, Math.round(n * 10) / 10, Math.round(power), Math.round(slowOf(f) * 100) / 100];
    if (b.what === 0) this.hurtFace = 1;
    if (b.what === 1) { const o = this.w.orbs.find((q) => q.id === b.id); if (o && !o.fly && !this.isHost) o.fly = 1; Sfx.playAt('zap', f.x, { rate: 0.7 }); }
    if (b.what === 2) this.stage.flinch(b.id);
    if (this.isHost) this.sim.strike(blow); else this.blows.push(blow);
  }

  private stand(key: string, what: number, id: number, r: number, x: number, y: number): void {
    let b = this.bodies.get(key);
    if (!b) {
      const seat = what === 3 || (what === 0 && id === 0);
      let f = seat ? this.api.npc : this.pool.pop();
      if (!f) { f = new NpcOpponent(this.api.scene, -200, -200, this.api.element, BLANK, DIFFICULTY_PRESETS[0]); this.wire(f); }
      b = { f, what, id, r, seen: true };
      this.bodies.set(key, b);
      f.setActive(true).setVisible(true);
      if (!this.present.has(f)) { this.present.add(f); this.api.addEnemy(f); }
      const q = f.body as Phaser.Physics.Arcade.Body;
      q.enable = true; q.setCircle(r, 32 - r, 32 - r); q.moves = false;
      f.heartShockStacks = 0;
      f.hideHealthBar();
    }
    b.seen = true;
    b.f.hp = b.f.maxHp = BODY_HP; b.f.scorchedHp = 0; b.f.shieldHp = 0;
    // On him it is one count for his whole body, kept by the host.
    if (what === 0) b.f.heartShockStacks = 0;
    b.f.setPosition(x, y);
    const q = b.f.body as Phaser.Physics.Arcade.Body;
    q.reset(x, y); q.moves = false;
  }

  private lie(key: string, b: Body): void {
    const { f } = b;
    this.bodies.delete(key);
    f.burningUntil = 0; f.toxicUntil = 0; f.bleeding = false; f.frozenUntil = 0; f.earthStunnedUntil = 0; f.stunnedUntil = 0; f.heartShockStacks = 0;
    f.burnAura?.destroy(); f.burnAura = null; f.toxicAura?.destroy(); f.toxicAura = null; f.bleedVisual?.destroy(); f.bleedVisual = null;
    if (this.present.delete(f)) this.api.removeEnemy(f);
    (f.body as Phaser.Physics.Arcade.Body).enable = false;
    f.setActive(false).setVisible(false).setPosition(-400, -400);
    if (f !== this.api.npc) this.pool.push(f);
  }

  private layBodies(hands: { x: number; y: number; up: number }[]): void {
    const { w } = this;
    for (const b of this.bodies.values()) b.seen = false;
    if (w.phase < 5 && w.stage !== 'turn') {
      this.stand('b0', 0, 0, 84, FACE.x, FACE.y + 16);
      hands.forEach((h, i) => { if (h.up < 40) this.stand(`b${i + 1}`, 0, i + 1, 44, h.x, h.y); });
    }
    for (const o of w.orbs) if (!o.fly) this.stand(`o${o.id}`, 1, o.id, o.big ? 34 : 27, o.x, o.y);
    for (const f of w.foes) this.stand(`f${f.id}`, 2, f.id, Math.min(31, FOES[f.kind].r + 5), f.x, f.y);
    if (w.husk && !this.possessed) this.stand('h', 3, 0, 25, w.husk.x, w.husk.y);
    for (const [k, b] of [...this.bodies]) if (!b.seen) this.lie(k, b);
  }

  // ── Wood's view of the party ─────────────────────────────────────────

  private friend(m: Mate): boolean { return !m.mine && !m.out && this.w.husk?.slot !== m.i; }
  /** Friends whose health is kept somewhere else. */
  woodMates(down: boolean): { fighter: Fighter; slot: number }[] { return this.mates.filter((m) => this.friend(m) && !this.here(m) && m.down === down).map((m) => ({ fighter: m.f, slot: m.i })); }
  woodBots(): Fighter[] { return this.mates.filter((m) => this.friend(m) && this.here(m)).map((m) => m.f); }
  /** Decided on this machine. */
  private here(m: Mate): boolean { return m.mine || (m.slot.bot && this.isHost); }
  reviveBody(f: Fighter): void { const m = this.mates.find((x) => x.f === f); if (m) this.reviveSlot(m.i); }

  sendGift(slot: number, g: WoodGift): void { this.toOwner(this.mates[slot], { k: 'vd-g', id: this.hub.id, to: slot, g }); }
  reviveSlot(slot: number): void { const m = this.mates[slot]; if (!m) return; if (this.here(m)) this.raise(m, 0.6); else this.toOwner(m, { k: 'vd-rv', id: this.hub.id, to: slot }); }
  private healMate(m: Mate, n: number): void { if (this.here(m)) m.f.heal(n); else this.sendGift(m.i, { m: n, src: 'mend' }); }

  private raise(m: Mate, frac: number): void {
    if (!m.down) return;
    m.down = false; m.rev = 0; m.f.downed = false;
    m.f.hp = Math.max(1, Math.round(m.f.maxHp * frac));
    m.f.isInvincible = true;
    this.api.scene.time.delayedCall(1300, () => { m.f.isInvincible = false; });
    this.emitAll('revive', [m.x, m.y]);
  }

  // ── Getting hurt ─────────────────────────────────────────────────────

  private hurt(m: Mate, n: number): void {
    const e = this.mates.find((x) => x.slot.el === 'earth' && x !== m && !x.down && !x.out && x.sh > 0.02 && this.w.husk?.slot !== x.i && Math.hypot(x.x - m.x, x.y - m.y) < GUARD_R);
    if (e) {
      this.stage.guard(m.x, m.y);
      n = e.mine ? this.earth()?.guardAlly(n) ?? n : this.here(e) ? this.wearPlate(n) : (this.toOwner(e, { k: 'vd-gd', id: this.hub.id, n: Math.round(n) }), 0);
    } else if (!m.mine && m.slot.el === 'earth') n = this.wearPlate(n);
    if (n <= 0) return;
    m.f.takeDamage(Math.round(n));
    this.stage.burst(m.x, m.y, 0xff4a6a, 6, 140);
    if (m.mine) this.api.scene.cameras.main.shake(120, 0.005);
    if (m.f.hp > 1 || m.down) return;
    m.down = true; m.rev = 0; m.air = 0; m.f.downed = true; m.f.hp = 1;
    Sfx.play('defeat', { volume: m.mine ? 0.8 : 0.35 });
    if (m.mine) this.stage.say('YOU ARE DOWN', '#ff8a8a', 1800);
  }

  private wearPlate(n: number): number { const k = Math.min(n, this.plate.hp); this.plate.hp -= k; if (this.plate.hp <= 0 && !this.plate.back) this.plate.back = 9000; Sfx.playAt('shield-absorb', 600, { volume: 0.4 }); return n - k; }

  private kit<T>(id: string): T | undefined { return this.api.kit(id) as T | undefined; }
  private earth(): EarthKit | undefined { return this.me?.slot.el === 'earth' ? this.kit<EarthKit>('earth') : undefined; }

  // ── The line ─────────────────────────────────────────────────────────

  private tell(m: VoidMsg): void { for (const s of this.others) Hub.sendTo(s.who, m); }
  private toOwner(m: Mate | undefined, msg: VoidMsg): void { if (!m) return; const to = m.slot.bot ? this.host : m.slot.who; if (to !== Hub.uid) Hub.sendTo(to, msg); }

  /** The host says it happened. */
  private emit(a: VoidEvent, v: number[]): void { const c = v.map((n) => Math.round(n * 100) / 100); this.tell({ k: 'vd-e', id: this.hub.id, a, v: c }); this.play(a, c); }
  /** Something anybody may say. */
  private emitAll(a: VoidEvent, v: number[]): void { this.emit(a, v); }
  private ask(a: VoidAsk, v: number[]): void { if (!this.me) return; if (this.isHost) this.sim.ask(this.me.i, a, v); else Hub.sendTo(this.host, { k: 'vd-q', id: this.hub.id, a, v }); }
  private act(s: number, a: number, x: number, y: number): void { this.stage.act(this.mates[s], a, x, y); this.tell({ k: 'vd-a', id: this.hub.id, s, a, x: Math.round(x), y: Math.round(y) }); }

  private actAt = 0;
  private cast = (id: string): void => {
    const m = this.me;
    if (!m || this.clock < this.actAt) return;
    this.actAt = this.clock + 160;
    const p = this.api.scene.input.activePointer, acts: Record<VoidEl, number> = { electricity: ACT.arc, earth: ACT.rock, subterfuge: ACT.shot, gluttony: ACT.mend };
    if (this.others.length) this.tell({ k: 'vd-a', id: this.hub.id, s: m.i, a: id === 'electricity-e' ? ACT.orb : acts[m.slot.el], x: Math.round(p.worldX), y: Math.round(p.worldY) });
  };
  private mash = (e: KeyboardEvent): void => { if (this.possessed && !e.repeat) this.ask('mash', []); };

  private listener: HubListener = {
    onGone: (uid) => this.lost(uid),
    onDirect: (from, raw) => {
      if (!isVoidMsg(raw)) return;
      const m = cleanVoid(raw), i = this.mates.findIndex((x) => !x.slot.bot && x.slot.who === from);
      if (!m || m.id !== this.hub.id || i < 0) return;
      this.heard.set(i, Date.now());
      this.hear(m, i, from);
    },
  };

  private hear(m: VoidMsg, i: number, from: string): void {
    switch (m.k) {
      case 'vd-s': if (from === this.host && !this.isHost) { unpackWorld(this.w, m); this.readBots(m.b); } return;
      case 'vd-e': if (from === this.host || m.a === 'revive') this.play(m.a, m.v); return;
      case 'vd-m': this.readMate(this.mates[i], m.m); return;
      case 'vd-a': { const s = this.mates[m.s]; if (s && !s.mine && (s.i === i || (s.slot.bot && from === this.host))) this.stage.act(s, m.a, m.x, m.y); return; }
      case 'vd-h': if (this.isHost) for (let k = 0; k + 5 <= m.h.length; k += 5) this.sim.strike(m.h.slice(k, k + 5) as Blow); return;
      case 'vd-q': if (this.isHost) this.sim.ask(i, m.a, m.v); return;
      case 'vd-gd': this.earth()?.guardAlly(m.n) ?? (this.isHost && this.wearPlate(m.n)); return;
      case 'vd-rv': { const t = this.mates[m.to]; if (t && this.here(t)) this.raise(t, 0.6); return; }
      case 'vd-g': {
        const t = this.mates[m.to];
        if (!t || !this.here(t) || t.down) return;
        // Teleports only onto the floor, and nothing beyond what a real cup holds.
        const g = m.g; if (g.m) g.m = Math.max(0, Math.min(1200, g.m)); if (g.rg) g.rg = Math.max(0, Math.min(40, g.rg));
        const wood = this.kit<WoodKit>('gluttony');
        if (t.mine) wood?.receiveGift(g); else wood?.giveTo(t.f, g);
        return;
      }
      default: return;
    }
  }

  private readMate(t: Mate, [x, y, face, moving, hp, max, down, rev, air, sh, aura, out]: number[]): void {
    if (!t || t.mine) return;
    Object.assign(t, { tx: x, ty: y, face, moving: !!moving, hp, max: Math.max(1, max), down: !!down, rev, air: Math.max(t.air, air), sh, aura, out });
    this.at.set(t.i, { x, y });
    t.f.maxHp = t.max; t.f.hp = Math.max(1, hp); t.f.downed = t.down;
  }
  private at = new Map<number, { x: number; y: number }>();
  private nums(t: Mate): number[] { const r = (n: number, k = 1): number => Math.round(n * k) / k; return [r(t.x), r(t.y), r(t.face, 100), +t.moving, r(t.hp), r(t.max), +t.down, r(t.rev, 100), r(t.air), r(t.sh, 100), t.aura, t.out]; }
  private readBots(b: number[]): void { for (let i = 0; i + 13 <= b.length; i += 13) { const t = this.mates[b[i]]; if (t?.slot.bot) this.readMate(t, b.slice(i + 1, i + 13)); } }

  /** Somebody has gone: a bot fights on in their place, and if they were the host the next of us takes over. */
  private lost(uid: string): void {
    const m = this.mates.find((x) => !x.slot.bot && x.slot.who === uid && !x.mine);
    if (!m || this.result) return;
    m.slot = { ...m.slot, bot: true };
    this.stage.say(`${m.slot.name.toUpperCase()} HAS GONE`, '#ffb0a0', 1800);
    if (this.host !== uid) return;
    this.host = this.mates.find((x) => !x.slot.bot)?.slot.who ?? Hub.uid;
    if (this.isHost) { this.ep++; this.sim.adopt(); }
  }

  private talk(delta: number): void {
    this.sendIn -= delta;
    if (this.sendIn > 0) return;
    this.sendIn = 100;
    if (!this.others.length) return;
    const id = this.hub.id;
    if (this.me) this.tell({ k: 'vd-m', id, m: this.nums(this.me) });
    if (this.isHost) this.tell({ k: 'vd-s', id, ep: this.ep, ...packWorld(this.w), b: this.mates.filter((m) => m.slot.bot).flatMap((m) => [m.i, ...this.nums(m)]) });
    else if (this.blows.length) { Hub.sendTo(this.host, { k: 'vd-h', id, h: this.blows.slice(0, 40).flat() }); this.blows = []; }
    for (const m of this.mates) if (!m.mine && !m.slot.bot && Date.now() - (this.heard.get(m.i) ?? 0) > STALE_MS) this.lost(m.slot.who);
  }

  // ── What happened ────────────────────────────────────────────────────

  private play(a: VoidEvent, v: number[]): void {
    const { stage, w } = this, cam = this.api.scene.cameras.main;
    if (isMove(a)) { this.moves.push(newMove(a, v)); return; }
    switch (a) {
      case 'phase':
        this.standUp(v[0] > 1 ? 0.5 : 0);
        stage.say(v[0] === 1 ? 'FIGHT' : PHASE_NAME[v[0]] ?? '', '#e0b0ff', 2400);
        stage.phaseTip(v[0], this.me?.slot.el);
        Sfx.play('boss-intro', { rate: 1.15 });
        if (v[0] === 4 && this.me) stage.say('ULTIMATES RETURN', '#ffd27a', 2600, 1700);
        return;
      case 'open': stage.say(w.phase === 3 ? 'HIS SHIELD IS DOWN' : 'HE IS TIRED', '#ffd27a', 1600); Sfx.play('shield-break', { rate: 0.7 }); return;
      case 'shut': stage.say('HIS SHIELD IS BACK', '#c99bff', 1400); Sfx.play('shield-absorb', { rate: 0.6 }); return;
      case 'hit': this.hurtFace = 1; stage.burst(v[0], v[1], 0xb44dff, v[3] ? 46 : 30, 340); Sfx.playAt('explosion-small', v[0], { rate: v[2] ? 0.7 : 1 }); cam.shake(v[2] ? 260 : 150, v[2] ? 0.011 : 0.006); return;
      case 'pop': stage.burst(v[0], v[1], 0x7c22e0, 24, 230); Sfx.playAt('crystal-shatter', v[0], { rate: 0.8, volume: 0.5 }); return;
      case 'die': this.moves.length = 0; stage.burst(v[0], v[1], 0xc77dff, 90, 460); cam.shake(900, 0.014); Sfx.play('golem-ritual'); if (v[2] >= 4) stage.say('HE FALLS', '#ffffff', 2600); return;
      case 'wipe': this.moves.length = 0; this.standUp(1); stage.say(v[0] >= 2 ? 'ONE LAST TRY' : 'AGAIN', '#ff9a8a', 2200); return;
      case 'take': {
        const m = this.mates[v[0]];
        if (!m) return;
        m.down = false; m.f.downed = false; m.aura = m.aura;
        stage.say(m.mine ? 'HIS HEART HAS YOU' : `HIS HEART HAS ${m.slot.name.toUpperCase()}`, '#ff8aff', 3200);
        if (m.mine) stage.tip('Mash the keyboard to trip yourself up.', 9000);
        Sfx.play('fear-jumpscare');
        return;
      }
      case 'freed': {
        const m = this.mates[v[0]];
        this.moves.length = 0;
        stage.burst(v[1], v[2], 0xffffff, 80, 420); cam.shake(500, 0.012); Sfx.play('crystal-shatter'); Sfx.play('level-up');
        if (m) { m.x = v[1]; m.y = v[2]; if (this.here(m)) { this.place(m, v[1], v[2]); m.f.hp = Math.round(m.f.maxHp / 2); } }
        this.standUp(0.5);
        stage.say('THE HEART IS BROKEN', '#ffffff', 2800);
        stage.tip('The button raises a bridge to the way out. Whoever holds it down stays behind.', 12_000);
        return;
      }
      case 'pressed': { const m = this.mates[v[0]]; stage.tip('', 0); stage.say(m?.mine ? 'YOU HOLD THE BRIDGE' : `${m?.slot.name.toUpperCase()} HOLDS THE BRIDGE`, '#ffd27a', 2400); Sfx.play('stone-rise'); if (m) { m.x = BUTTON.x; m.y = BUTTON.y - 12; if (this.here(m)) this.place(m, m.x, m.y); } return; }
      case 'upgrade': stage.burst(RUNE.x, RUNE.y, 0xd58cff, 40, 260); Sfx.playAt('unlock', RUNE.x); return;
      case 'horde': stage.horde(v[0], v[1]); Sfx.playAt('fear-door', v[0]); return;
      case 'revive': stage.burst(v[0], v[1], 0xa8ffb8, 26, 200); Sfx.playAt('heal', v[0]); return;
      case 'end': this.over(v[0], v[1]); return;
      default: return;
    }
  }

  /** Everybody decided here is up again, and at least this well. */
  private standUp(frac: number): void { for (const m of this.mates) if (this.here(m)) { this.raise(m, Math.max(0.3, frac)); if (frac) m.f.hp = Math.max(m.f.hp, Math.round(m.f.maxHp * frac)); } }

  private place(m: Mate, x: number, y: number): void { m.x = x; m.y = y; (m.f.body as Phaser.Physics.Arcade.Body).reset(x, y); this.at.set(m.i, { x, y }); }

  /** 0: over the bridge. 1: let go of. 2: beaten. */
  private over(how: number, slot: number): void {
    if (this.result) return;
    const m = this.me, traitor = how === 1 && m?.i === slot, safe = how === 0 || (how === 1 && (traitor || m?.out === 1));
    if (how === 1) { this.broken = 0; Sfx.play('stone-slam'); this.api.scene.cameras.main.shake(700, 0.014); for (const x of this.mates) if (x.i !== slot && x.out !== 1) x.out = 2; }
    this.result = { from: 'void', at: this.clock, won: safe && !!m, ...(safe && m ? payVoid(m.slot.el, traitor) : {}), note: how === 2 ? 'Perfect Void has beaten you.' : traitor ? 'You let them fall.' : how === 1 && !safe ? `${this.mates[slot]?.slot.name ?? 'Somebody'} let you fall.` : undefined };
    const r = this.result, prize = r.unlocked ? `${findElementDef(r.unlocked)?.name.toUpperCase()} IS YOURS` : r.crate ? 'EPIC TREASURE CRATE' : '';
    this.stage.say(how === 2 ? 'PERFECT VOID WINS' : traitor ? 'YOU LET THEM FALL' : safe ? 'YOU MADE IT OUT' : 'THEY LET YOU FALL', safe ? '#fff0c0' : '#ff8a8a', 5200);
    if (prize) { this.stage.say(prize, '#ffd27a', 4600, 900); Sfx.play('reward-big'); } else Sfx.play('defeat');
  }

  // ── Every frame ──────────────────────────────────────────────────────

  update(time: number, rawDelta: number): void {
    if (this.gone) return;
    const delta = Math.min(60, rawDelta), { api, w, me } = this, { player } = api;
    this.clock += delta;
    Hub.setPos({ z: 'void', x: Math.round(player.x), y: Math.round(player.y), f: 0, m: false });
    if (this.isHost) { this.sim.update(delta); this.bots.update(delta); } else this.follow(delta);
    if (me) this.mine(me, delta);
    this.tickMoves(delta);
    this.tickParty(delta);
    this.tickLightning(delta);

    const hands = ([0, 1] as const).map((h) => handPose(h, this.moves, +(w.tired > 0), time));
    this.layBodies(hands);
    this.hurtFace = Math.max(0, this.hurtFace - delta / 280);
    if (this.broken >= 0) this.broken = Math.min(1, this.broken + delta / 900);
    this.draw(time, delta, hands);
    this.talk(delta);
    if (this.result && this.clock - this.result.at > 5600) this.leave();
  }

  /** A guest's world between one word from the host and the next. */
  private follow(delta: number): void {
    const { w } = this, k = Math.min(1, delta / 90), s = delta / 1000;
    w.at += delta;
    w.tired = Math.max(0, w.tired - delta);
    for (const o of w.orbs) { o.age += delta; if (o.fly) { const d = Math.hypot(FACE.x - o.x, FACE.y - o.y) || 1; o.x += ((FACE.x - o.x) / d) * Math.min(d, 680 * s); o.y += ((FACE.y - o.y) / d) * Math.min(d, 680 * s); } else { o.x += (o.vx - o.x) * k; o.y += (o.vy - o.y) * k; } }
    for (const f of w.foes) { f.x += (f.tx - f.x) * k; f.y += (f.ty - f.y) * k; }
    if (w.stage === 'bridge') w.bridge = Math.min(1, w.bridge + delta / 1600);
  }

  /** This machine's own player. */
  private mine(m: Mate, delta: number): void {
    const { api, w } = this, { player, keys } = api, p = api.scene.input.activePointer, body = player.body as Phaser.Physics.Arcade.Body;
    this.empoweredFor = Math.max(0, this.empoweredFor - delta);
    // No ultimates until he is truly angry, and slower ones then.
    player.ultGainMult = w.phase >= 4 ? 0.5 : 0;
    if (w.phase < 4) player.ultCharge = 0;
    player.hp = Math.max(1, player.hp);
    m.face = Math.atan2(p.worldY - player.y, p.worldX - player.x);
    m.moving = body.speed > 20;

    const hidden = this.possessed || m.out > 0;
    if (hidden !== player.glassAway) { player.glassAway = hidden; player.forceInvisible = hidden; player.setAlpha(hidden ? 0 : 1); }
    if (this.possessed) { const h = w.husk!; body.reset(h.x, h.y); m.x = h.x; m.y = h.y; m.air = 0; return; }
    if (w.button === m.i) body.reset(BUTTON.x, BUTTON.y - 12);

    // Kept on the floor, but for the bridge.
    const onBridge = w.stage === 'bridge' && w.bridge >= 1 && Math.abs(player.x - BRIDGE.x) < BRIDGE.w;
    let x = Phaser.Math.Clamp(player.x, FLOOR.l, FLOOR.r), y = Phaser.Math.Clamp(player.y, onBridge ? BRIDGE.top - 20 : FLOOR.t, FLOOR.b);
    if (player.y < FLOOR.t - 4 && onBridge) x = Phaser.Math.Clamp(x, BRIDGE.x - BRIDGE.w + 16, BRIDGE.x + BRIDGE.w - 16);
    if (x !== player.x || y !== player.y) player.setPosition(x, y);
    m.x = player.x; m.y = player.y;
    if (onBridge && y < BRIDGE.top + 8 && !m.out) { m.out = 1; this.stage.burst(x, y, 0x8fe6ff, 40, 260); Sfx.play('level-up'); }

    // SPACE: over the shockwaves.
    const space = keys.space.isDown, free = !this.holdsPlayer();
    if (space && !this.jumpWas && free && m.air <= 0) { m.air = JUMP_MS; Sfx.play('dodge', { volume: 0.5 }); }
    this.jumpWas = space;
    m.air = Math.max(0, m.air - delta);
    const up = this.height(m);
    player.setOrigin(0.5, 0.5 + up / Math.max(1, player.displayHeight));

    const sub = m.slot.el === 'subterfuge' ? api.sub : null;
    if (sub && free && w.phase < 5 && w.stage !== 'turn' && w.rune < RUNE_COST.length && sub.shards >= 1 && Math.hypot(m.x - RUNE.x, m.y - RUNE.y) < RUNE.r) {
      this.runeFill += delta / 850;
      if (this.runeFill >= 1) { this.runeFill = 0; if (sub.payShard(1)) { this.ask('pay', []); Sfx.play('ui-purchase', { volume: 0.5 }); if (!this.isHost) w.paid++; } }
    } else this.runeFill = 0;
    const earth = this.earth();
    if (earth) {
      m.sh = earth.shieldHp('player') / earth.shieldFull();
      const r = free ? w.rocks.find((k) => Math.hypot(k.x - m.x, k.y - m.y) < 56) : undefined;
      if (r && earth.takeBigRock(r.x, r.y - 14)) { this.ask('rock', [r.id]); w.rocks = w.rocks.filter((k) => k !== r); }
    }
    this.buttons(m, delta);
  }

  private buttons(m: Mate, delta: number): void {
    const { w, stage } = this, { keys } = this.api, near = Math.hypot(m.x - BUTTON.x, m.y - BUTTON.y) < BUTTON.r + 14;
    if (w.stage === 'button' && near && !m.down) {
      this.hold = keys.e.isDown ? this.hold + delta / 700 : 0;
      stage.prompt('HOLD E    STAY BEHIND AND RAISE THE BRIDGE', this.hold);
      if (this.hold >= 1) { this.hold = 0; this.ask('press', []); }
    } else if (w.stage === 'bridge' && w.button === m.i && w.bridge >= 1 && this.mates.some((x) => x !== m && !x.out)) {
      this.hold = keys.q.isDown ? this.hold + delta / 1100 : 0;
      stage.prompt('HOLD Q    LET GO AND DROP THEM', this.hold);
      if (this.hold >= 1) { this.hold = 0; this.ask('drop', []); }
    } else { this.hold = 0; stage.prompt(null, 0); }
  }

  private height(m: Mate): number { return m.air > 0 ? Math.sin((m.air / JUMP_MS) * Math.PI) * 44 : 0; }
  private lift = (x: number, y: number): number => { const m = this.me; return m && m.air > 0 && Math.abs(x - m.f.x) < 4 && Math.abs(y - m.f.y) < 4 ? this.height(m) : 0; };

  private tickMoves(delta: number): void {
    const cam = this.api.scene.cameras.main, live = this.w.stage !== 'over' && this.w.stage !== 'turn';
    for (const m of this.moves) {
      const was = m.t, crossed = (at: number): boolean => was < at && m.t >= at;
      m.t += delta;
      const boom = (x: number, y: number, n: number, k: number): void => { this.stage.burst(x, y, 0x9a8fb0, n, 230); Sfx.playAt('stone-slam', x, { rate: k > 0.008 ? 0.75 : 1.1, volume: k > 0.008 ? 1 : 0.55 }); cam.shake(k > 0.008 ? 260 : 110, k); };
      if (m.k === 'punch' && crossed(m.v[3])) boom(m.v[1], m.v[2], 34, 0.012);
      else if (m.k === 'slam' && crossed(m.v[0])) { boom(330, 296, 30, 0.014); boom(870, 296, 30, 0.014); }
      else if (m.k === 'sweep' && crossed(m.v[2])) Sfx.playAt('stone-rise', 600, { rate: 1.4 });
      else if (m.k === 'stomp' && crossed(STOMP_MS)) boom(m.v[0], m.v[1], 16, 0.007);
      else if (m.k === 'laser' && crossed(1000)) { Sfx.playAt('plasma-arc', m.v[0], { rate: 0.6 }); cam.shake(160, 0.004); }
      else if (m.k === 'fall') for (let i = 0; i < fallCount(m); i++) { const f = fallAt(m, i); if (crossed(f.at)) boom(f.x, f.y, m.v[1] ? 20 : 9, m.v[1] ? 0.007 : 0.003); }
      if (!live) continue;
      for (const t of this.mates) if (this.here(t) && !t.down && !t.out && this.w.husk?.slot !== t.i) { const n = hits(m, t.i, t.x, t.y, t.air > 60 && t.air < JUMP_MS - 40); if (n) this.hurt(t, n * PHASE_HURT[this.w.phase]); }
    }
    for (let i = this.moves.length - 1; i >= 0; i--) if (this.moves[i].t > lasts(this.moves[i])) this.moves.splice(i, 1);
  }

  private tickParty(delta: number): void {
    const k = Math.min(1, delta / 100);
    if (this.isHost && this.plate.back > 0 && (this.plate.back -= delta) <= 0) this.plate = { hp: PUPPET_FULL, back: 0 };
    for (const m of this.mates) {
      if (!m.mine) {
        if (this.here(m)) { if (m.slot.el === 'earth') m.sh = this.plate.hp / PUPPET_FULL; } else {
          m.air = Math.max(0, m.air - delta);
          const to = this.at.get(m.i); if (to) { m.x += (to.x - m.x) * k; m.y += (to.y - m.y) * k; }
        }
        (m.f.body as Phaser.Physics.Arcade.Body).reset(m.x, m.y);
      }
      if (!this.here(m)) continue;
      m.hp = m.f.hp; m.max = m.f.maxHp;
      if (!m.down) continue;
      const helped = this.mates.some((o) => o !== m && !o.down && !o.out && this.w.husk?.slot !== o.i && Math.hypot(o.x - m.x, o.y - m.y) < REVIVE_R);
      m.rev = Phaser.Math.Clamp(m.rev + (helped ? delta / REVIVE_MS : -delta / 6000), 0, 1);
      if (m.rev >= 1) this.raise(m, 0.45);
    }
  }

  /** His balls crackle into Lightning, whoever is playing it. */
  private tickLightning(delta: number): void {
    const l = this.mates.find((m) => m.slot.el === 'electricity'), { w } = this;
    if (!l || l.out || w.husk?.slot === l.i) return;
    for (const o of w.orbs) {
      if (o.fly || o.age < 600) continue;
      const due = (this.zaps.get(o.id) ?? 0) - delta;
      this.zaps.set(o.id, due);
      if (due > 0) continue;
      this.zaps.set(o.id, 300);
      if (l.mine) { if (this.kit<ElectricityKit>('electricity')?.voidZap(o.x, o.y, o.big ? 215 : 180)) this.zaps.set(o.id, o.big ? 1100 : 1500); continue; }
      if (l.down || Math.hypot(l.x - o.x, l.y - o.y) > 180) continue;
      this.zaps.set(o.id, 1500);
      this.stage.arc(o.x, o.y, l.x, l.y);
      if (this.here(l) && this.soaking.length < 4) this.soaking.push(3000);
    }
    if (this.zaps.size > 60) this.zaps.clear();
    if (!this.here(l) || l.mine) return;
    this.soaking = this.soaking.map((t) => t - delta).filter((t) => { if (t > 0) return true; l.aura++; this.stage.burst(l.x, l.y, 0xb44dff, 10, 170); return false; });
  }

  // ── Drawing ──────────────────────────────────────────────────────────

  private draw(time: number, delta: number, hands: { x: number; y: number; fist: number; up: number }[]): void {
    const { w, mates, scene } = { w: this.w, mates: this.mates, scene: this.api.scene };
    if (this.broken > 0 && this.me?.out === 2) this.fallen = Math.min(1, this.fallen + delta / 1300);
    const allies: Ally[] = [];
    for (const m of mates) {
      const husk = w.husk?.slot === m.i ? w.husk : null;
      let k = this.walkers.get(m.i);
      const show = husk ? true : !m.mine && m.out !== 1;
      if (!k && show) { k = new TownWalker(scene, m.slot.el, m.x, m.y, m.mine ? {} : { bare: true, skin: m.slot.skin, mastered: false }); k.container.setScale(1); this.walkers.set(m.i, k); }
      if (k) {
        k.container.setVisible(show);
        const x = husk?.x ?? m.x, y = husk?.y ?? m.y, drop = m.out === 2 ? this.broken * this.broken * 420 : 0;
        if (show) { k.update(delta, x, y - this.height(m) + drop, husk ? husk.stun <= 0 : m.moving, husk?.face ?? m.face); k.container.setDepth(husk ? 6 : 5).setAlpha(m.down && !husk ? 0.45 : m.out === 2 ? Math.max(0, 1 - this.broken) : 1); }
      }
      allies.push({ m, x: husk?.x ?? m.x, y: husk?.y ?? m.y, husk: !!husk, lift: this.height(m), empowered: m.mine ? this.empoweredFor / EMPOWER_MS : 0 });
    }
    if (w.stage === 'bridge' && !this.bridgeSeen) this.bridgeSeen = true;
    this.stage.draw({ time, delta, w, moves: this.moves, hands, allies, me: this.me, hurt: this.hurtFace, runeFill: this.runeFill, broken: Math.max(0, this.broken), open: this.sim.open });
  }
}

