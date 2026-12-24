import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { SignalCanvas } from './SignalCanvas';
import { CHANNELS, CHANNEL_COLORS, CHANNEL_NAMES, ChannelId, ITEMS, SCREEN_H, SCREEN_W, Side } from './SignalDefs';
import { GameHost, TvGame, makeGame } from './SignalGames';
import { OVER_MS, OverShow } from './SignalOver';
import { SG, SignalAvatar, drawFlyingFace, drawItem, drawPropTv, drawStatic, drawTvCasing } from './SignalVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const SIGNAL_ELEMENT_ID = 'signal';
export const SIG_ID = { click: 'sig-broadcast', e: 'sig-appraise', r: 'sig-channel', f: 'sig-rig', q: 'sig-over' };

// ── Passive: the TV strip ──────────────────────────────────────────────────
/** The strip's height above the arena, in screen-logical px before the zoom. */
const TV_STRIP = 180;
/** The zoom that fits the strip: the arena plus the strip in the old height. */
const TV_ZOOM = 640 / (640 + TV_STRIP);
/** Where the TV's screen sits in screen-logical space (it ends a little above the arena). */
const TV_X = 96;
const TV_Y = -SCREEN_H - 16;

// ── Click: Broadcast ───────────────────────────────────────────────────────
const CLICK_CD = 900;
const BC_RANGE = 460;
const BC_DELAY = 260;
const FACE_SPEED = 950;
const FACE_DMG = 14;
const FACE_R = 22;
const TV_LIFE = 2000;

// ── E: Appraisal ───────────────────────────────────────────────────────────
const CYCLE_MS = 180;
const HOLD_MAX = 6000;
const E_CD = 5000;
const THROW_SPEED = 560;
const THROW_LIFE = 1.3;
const TAG_MS = 1500;

// ── R / F ──────────────────────────────────────────────────────────────────
const R_CD = 2500;
const F_CD = 12000;

// Focuses
/** Reruns: standing TVs send the face home again with every new Broadcast. */
const RERUN_LIFE = 6000;
const RERUN_TVS = 3;
const RERUN_DMG = 7;
const RERUN_E_CD = 8000;
const RERUN_F_CD = 16000;
/** Appraiser: a readable cycle, and good throws chain. */
const APPRAISE_CYCLE = 260;
const APPRAISE_SPEED = 1.3;
const APPRAISE_FROM = 3;
const APPRAISE_BACK = 1500;
const APPRAISE_FACE = 8;
/** Prime Time: the fight is on the TV. */
const PRIME_MULT = 1.5;
const PRIME_F_CD = 7000;
const PRIME_E_CD = 8000;
const PRIME_FACE = 9;

interface Pt { x: number; y: number }
interface Hold { item: number; nextAt: number; start: number; botThrowAt: number }
interface SideState {
  readyAt: Record<string, number>;
  hold: Hold | null;
  tag: { item: number; until: number } | null;
  lastThrowAt: number;
  overSeenAt: number;
}
const makeSide = (): SideState => ({ readyAt: {}, hold: null, tag: null, lastThrowAt: -1e9, overSeenAt: -1e9 });

interface Bc { owner: Owner; tx: number; ty: number; born: number; fx: number; fy: number; state: 'wait' | 'fly' | 'home'; hit: Set<Fighter>; dmg: number }
interface Throw { owner: Owner; x: number; y: number; vx: number; vy: number; item: number; rot: number; life: number }
interface Float { x: number; y: number; text: string; color: number; born: number }
interface Channel { id: ChannelId; game: TvGame; owner: Side; at: number; net: number }

/**
 * Signal (element id `signal`) — a gameshow host who lives in a TV.
 *
 * Passive, Endless Film: while a Signal is in the fight the camera zooms out about the bottom
 * edge (HUD and arena together) and a studio TV fills the strip this opens above the arena. Its
 * channels are minigames both fighters play (`SignalGames`): press R to change channel, F to Rig
 * it. A press on the TV plays the minigame and never fires (`capturesPointer`); the arrow keys drive
 * the Game channel's 8-bit fighter. Overstimulate (Q, `SignalOver`) freezes the arena and floods the
 * screen with five quick head-to-head rounds.
 *
 * Online: each machine applies its own side's outcomes (see `SignalGames`); the remote's play
 * arrives as relays, all `sgn-`: `ch:<idx>:<seed>` channel, `ap:<item>:<x>:<y>` an Appraisal throw,
 * `q:<seed>` Overstimulate, `g:<ch>:…` a channel game's messages, `o:…` Overstimulate's.
 */
export class SignalKit implements KitModule {
  readonly id = SIGNAL_ELEMENT_ID;
  private api: KitArenaApi;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private tagTexts: Phaser.GameObjects.Text[] = [];
  private tv: SignalCanvas | null = null;
  private overCv: SignalCanvas | null = null;

  private sides: Record<Owner, SideState> = { player: makeSide(), npc: makeSide() };
  private bcs: Bc[] = [];
  private throws: Throw[] = [];
  private floats: Float[] = [];
  private channel: Channel | null = null;
  private chanIdx = -1;
  private over: OverShow | null = null;
  private overCaster: Side = 'player';
  private overEndsAt = 0;
  private pausedPhysics = false;

  private camRef: Phaser.Cameras.Scene2D.Camera | null = null;
  private camZoomF = 1;
  private keyScene: Phaser.Scene | null = null;
  private keys: { up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key; left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key } | null = null;

  private tvDown = false;
  private pressOnTv = false;
  private lDown = false;
  private botChanAt = 0;
  private t = 0;
  private readonly host: GameHost;

  constructor(api: KitArenaApi) {
    this.api = api;
    const kit = this;
    this.host = {
      get now() { return kit.now; },
      ctrl: (s) => kit.ctrl(s),
      get skill() { return kit.skill; },
      get authority() { return !kit.online || (kit.channel?.owner ?? 'player') === 'player'; },
      fast: false,
      hit: (att, dmg) => kit.hostHit(att, dmg),
      self: (side, dmg) => kit.hostSelf(side, dmg),
      heal: (side, amt) => kit.hostHeal(side, amt),
      send: (msg) => { if (kit.channel) kit.send(`sgn-g:${kit.channel.id}:${msg}`); },
      sfx: (n, r = 1, v = 0.5) => Sfx.play(n, { rate: r, volume: v }),
      keys: () => kit.arrowState(),
      float: (x, y, text, color) => kit.floats.push({ x, y, text, color, born: kit.now }),
    };
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): SideState { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }
  private col(owner: Owner): (c: number) => number { return (c) => this.api.color(owner, c); }

  isSignal(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === SIGNAL_ELEMENT_ID : this.api.npcElementId === SIGNAL_ELEMENT_ID;
  }

  /** The TV is up while any Signal is in the fight. */
  private tvWanted(): boolean { return this.isSignal('player') || this.isSignal('npc'); }

  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  /** Who plays a side of the minigames: you, the bot (or an Invasion's husks), or the remote. */
  private ctrl(s: Side): 'local' | 'bot' | 'remote' {
    if (s === 'player') return 'local';
    return this.online ? 'remote' : 'bot';
  }

  /** The bot's minigame skill from the difficulty. */
  private get skill(): number {
    return Phaser.Math.Clamp((this.api.npcLevel / 4) * 0.75 + (0.5 - this.api.npcSlack) * 0.45, 0.05, 1);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private nearest(list: Fighter[], x: number, y: number, max = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bd = max;
    for (const f of list) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  /** The one a minigame's damage lands on: the other duellist, or the husk nearest you. */
  private foeOf(owner: Owner): Fighter | null {
    const f = this.fighter(owner);
    return this.nearest(this.targetsOf(owner), f.x, f.y);
  }

  private ready(owner: Owner, key: string): boolean { return this.now >= (this.side(owner).readyAt[key] ?? 0); }
  private spend(owner: Owner, key: string, ms: number): void { this.side(owner).readyAt[key] = this.now + ms; }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private focus(owner: Owner, name: 'reruns' | 'appraiser' | 'primetime'): boolean { return this.api.hasFocus(owner, `signal-${name}`); }
  private tvLife(owner: Owner): number { return this.focus(owner, 'reruns') ? RERUN_LIFE : TV_LIFE; }
  private faceDmg(owner: Owner): number { return this.focus(owner, 'appraiser') ? APPRAISE_FACE : this.focus(owner, 'primetime') ? PRIME_FACE : FACE_DMG; }
  private cycleMs(owner: Owner): number { return this.focus(owner, 'appraiser') ? APPRAISE_CYCLE : CYCLE_MS; }
  private appraiseCd(owner: Owner): number { return this.focus(owner, 'reruns') ? RERUN_E_CD : this.focus(owner, 'primetime') ? PRIME_E_CD : E_CD; }
  private rigCd(owner: Owner): number { return this.focus(owner, 'reruns') ? RERUN_F_CD : this.focus(owner, 'primetime') ? PRIME_F_CD : F_CD; }
  /** What `side`'s good moments on the TV are worth. */
  private tvMult(side: Side): number { return this.focus(side, 'primetime') ? PRIME_MULT : 1; }

  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private sigAvatar(owner: Owner): SignalAvatar | null { const a = this.avatar(owner); return a instanceof SignalAvatar ? a : null; }
  private flare(owner: Owner): void { const a = this.sigAvatar(owner); if (a) a.flare = 1; }

  private aimPoint(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  private clamp(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  // ── Damage ─────────────────────────────────────────────────────────────────

  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number): void {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return;
    t.lastDamageOwner = owner;
    t.takeDamage(Math.max(1, Math.round(base)), { source: this.fighter(owner), sourceX: x, sourceY: y });
  }

  private selfHurt(f: Fighter, dmg: number): void {
    if (f.netGhost || !this.alive(f) || dmg <= 0) return;
    f.takeDamage(Math.round(dmg), { selfInflicted: true });
  }

  /** A minigame score: `att`'s play damages the other side's fighter. */
  private hostHit(att: Side, base: number): void {
    const dmg = base * this.tvMult(att);
    if (att === 'player') {
      const t = this.foeOf('player');
      if (t) this.hurt('player', t, dmg, t.x, t.y);
      return;
    }
    if (this.online) return; // the remote's own machine deals its hits
    const p = this.api.player;
    if (this.api.isInvasion) this.selfHurt(p, dmg);
    else this.hurt('npc', p, dmg, p.x, p.y);
  }

  /** A minigame own goal: `side` hurts itself. */
  private hostSelf(side: Side, base: number): void {
    const dmg = base * this.tvMult(side === 'player' ? 'npc' : 'player');
    if (side === 'player') { this.selfHurt(this.api.player, dmg); return; }
    if (this.online) return;
    const t = this.foeOf('player');
    if (t) this.hurt('player', t, dmg, t.x, t.y);
  }

  private hostHeal(side: Side, amt: number): void {
    const f = side === 'player' ? this.api.player : this.online || this.api.isInvasion ? null : this.api.npc;
    if (f && this.alive(f) && !f.netGhost) f.heal(amt * this.tvMult(side));
  }

  private arrowState(): { up: boolean; down: boolean; left: boolean; right: boolean } {
    const k = this.keys;
    if (!k || this.keyScene !== this.api.scene) return { up: false, down: false, left: false, right: false };
    return { up: k.up.isDown, down: k.down.isDown, left: k.left.isDown, right: k.right.isDown };
  }

  private ensureKeys(): void {
    const scene = this.api.scene;
    if (this.keyScene === scene && this.keys) return;
    const kb = scene.input.keyboard;
    if (!kb) return;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = { up: kb.addKey(K.UP), down: kb.addKey(K.DOWN), left: kb.addKey(K.LEFT), right: kb.addKey(K.RIGHT) };
    this.keyScene = scene;
  }

  // ── Click: Broadcast ───────────────────────────────────────────────────────

  clickReady(owner: Owner): boolean { return this.ready(owner, 'click') && !this.over; }

  doClick(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    if (this.simulates(owner) && !this.clickReady(owner)) return;
    this.spend(owner, 'click', CLICK_CD);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const d = Math.min(BC_RANGE, Math.hypot(tx - f.x, ty - f.y));
    const p = this.clamp(f.x + Math.cos(ang) * Math.max(60, d), f.y + Math.sin(ang) * Math.max(60, d), 30);
    if (this.focus(owner, 'reruns')) {
      // Every TV still on replays: the face flies home from there too.
      for (const b of this.bcs) if (b.owner === owner && b.state === 'home') Object.assign(b, { state: 'fly', fx: b.tx, fy: b.ty, hit: new Set(), dmg: RERUN_DMG });
      const mine = this.bcs.filter((b) => b.owner === owner);
      if (mine.length >= RERUN_TVS) this.bcs.splice(this.bcs.indexOf(mine[0]), 1);
    }
    this.bcs.push({ owner, tx: p.x, ty: p.y, born: this.now, fx: p.x, fy: p.y, state: 'wait', hit: new Set(), dmg: this.faceDmg(owner) });
    this.avatar(owner)?.play('punch', ang);
    this.flare(owner);
    this.sfx(owner, 'digital-beep', p.x, 1.1, 0.5);
  }

  private tickBroadcasts(dt: number): void {
    const now = this.now;
    for (const b of this.bcs) {
      const f = this.fighter(b.owner);
      if (b.state === 'wait' && now - b.born >= BC_DELAY) {
        b.state = 'fly';
        this.sfx(b.owner, 'whoosh', b.tx, 1.3, 0.45);
      }
      if (b.state !== 'fly') continue;
      if (!this.alive(f)) { b.state = 'home'; continue; }
      const dx = f.x - b.fx, dy = f.y - b.fy;
      const d = Math.hypot(dx, dy);
      const step = FACE_SPEED * dt;
      if (d <= step + 14) { b.state = 'home'; this.flare(b.owner); continue; }
      b.fx += (dx / d) * step;
      b.fy += (dy / d) * step;
      for (const t of this.targetsOf(b.owner)) {
        if (b.hit.has(t) || Math.hypot(t.x - b.fx, t.y - b.fy) > FACE_R + this.bodyR(t)) continue;
        b.hit.add(t);
        this.hurt(b.owner, t, b.dmg, b.fx, b.fy);
        this.sfx(b.owner, 'hit-medium', t.x, 1.2, 0.5);
      }
    }
    this.bcs = this.bcs.filter((b) => now - b.born < this.tvLife(b.owner) + 250);
    for (const owner of BOTH) {
      const a = this.sigAvatar(owner);
      if (a) a.faceAway = this.bcs.some((b) => b.owner === owner && b.state !== 'home');
    }
  }

  // ── E: Appraisal ───────────────────────────────────────────────────────────

  eReady(owner: Owner): boolean { return (this.ready(owner, 'e') || !!this.side(owner).hold) && !this.over; }

  doE(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    if (s.hold) {
      // The remote's throw comes as its own relay (it knows which valuable was up).
      if (this.simulates(owner)) this.throwItem(owner, s.hold.item, tx, ty);
      return;
    }
    if (this.simulates(owner) && !this.ready(owner, 'e')) return;
    if (!this.simulates(owner) && this.now - s.lastThrowAt < 400) return;
    s.hold = { item: Math.floor(Math.random() * ITEMS.length), nextAt: this.now + this.cycleMs(owner), start: this.now, botThrowAt: 0 };
    this.sfx(owner, 'card-shuffle', f.x, 1.2, 0.45);
  }

  private throwItem(owner: Owner, item: number, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    s.hold = null;
    s.lastThrowAt = this.now;
    s.tag = { item, until: this.now + TAG_MS };
    if (this.simulates(owner)) this.spend(owner, 'e', this.appraiseCd(owner));
    if (!this.alive(f)) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const sp = THROW_SPEED * (this.focus(owner, 'appraiser') ? APPRAISE_SPEED : 1);
    this.throws.push({ owner, x: f.x + Math.cos(ang) * 18, y: f.y + Math.sin(ang) * 18, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, item, rot: 0, life: THROW_LIFE });
    this.avatar(owner)?.play('punch', ang);
    this.flare(owner);
    this.sfx(owner, item >= 4 ? 'jackpot' : 'card-throw', f.x, 1, 0.55);
    if (owner === 'player') this.send(`sgn-ap:${item}:${Math.round(this.mx(tx))}:${Math.round(ty)}`);
  }

  private tickAppraisal(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const h = s.hold;
      if (!h) continue;
      if (!this.isSignal(owner) || !this.alive(this.fighter(owner))) { s.hold = null; continue; }
      if (now >= h.nextAt) {
        let next = Math.floor(Math.random() * (ITEMS.length - 1));
        if (next >= h.item) next++;
        h.item = next;
        h.nextAt = now + this.cycleMs(owner);
        // The bot reacts to a pricey one — a beat late, like anyone.
        if (owner === 'npc' && this.simulates('npc') && !h.botThrowAt) {
          const want = this.skill > 0.7 ? 4 : this.skill > 0.35 ? 3 : 2;
          if (h.item >= want && Math.random() < 0.55 + this.skill * 0.4) h.botThrowAt = now + 300 - this.skill * 170;
        }
      }
      if (owner === 'npc' && this.simulates('npc') && h.botThrowAt && now >= h.botThrowAt) {
        const p = this.aimPoint('npc');
        this.throwItem('npc', h.item, p.x, p.y);
        continue;
      }
      if (this.simulates(owner) && now - h.start > HOLD_MAX) {
        const p = this.aimPoint(owner);
        this.throwItem(owner, h.item, p.x, p.y);
      }
    }
    for (const th of this.throws) {
      th.x += th.vx * dt;
      th.y += th.vy * dt;
      th.rot += dt * 12;
      th.life -= dt;
      for (const t of this.targetsOf(th.owner)) {
        if (Math.hypot(t.x - th.x, t.y - th.y) > this.bodyR(t) + 12) continue;
        this.hurt(th.owner, t, ITEMS[th.item].dmg, th.x, th.y);
        if (th.item >= APPRAISE_FROM && this.focus(th.owner, 'appraiser')) {
          const at = this.side(th.owner).readyAt;
          at.e = Math.min(at.e ?? 0, now + APPRAISE_BACK);
        }
        this.sfx(th.owner, th.item >= 3 ? 'hit-heavy' : 'hit-medium', t.x, 1, 0.55);
        th.life = 0;
        break;
      }
      const b = this.api.bounds;
      if (th.x < b.left - 20 || th.x > b.right + 20 || th.y < b.top - 20 || th.y > b.bottom + 20) th.life = 0;
    }
    this.throws = this.throws.filter((th) => th.life > 0);
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (s.tag && now > s.tag.until) s.tag = null;
      const a = this.sigAvatar(owner);
      if (a) a.holding = s.hold ? ITEMS[s.hold.item].id : null;
    }
  }

  // ── R: Change Channels ─────────────────────────────────────────────────────

  rReady(owner: Owner): boolean { return this.ready(owner, 'r') && !this.over; }

  doR(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const a = this.sigAvatar(owner);
    if (a) a.remoteAt = a.clock;
    // The remote's channel arrives as its own relay, seed and all.
    if (!this.simulates(owner)) return;
    if (!this.rReady(owner)) return;
    this.spend(owner, 'r', R_CD);
    const idx = (this.chanIdx + 1) % CHANNELS.length;
    const seed = Math.floor(Math.random() * 1e9);
    this.setChannel(idx, owner, seed);
    if (owner === 'player') this.send(`sgn-ch:${idx}:${seed}`);
  }

  private setChannel(idx: number, owner: Side, seed: number): void {
    this.chanIdx = idx;
    const id = CHANNELS[idx];
    const at = this.now;
    // `owner` must be set before the game is built: the host's authority reads it.
    this.channel = { id, game: null as unknown as TvGame, owner, at, net: 0 };
    this.channel.game = makeGame(id, this.host, seed);
    this.floats = [];
    Sfx.play('ui-tab', { volume: 0.5 });
  }

  // ── F: Rig ─────────────────────────────────────────────────────────────────

  fReady(owner: Owner): boolean { return this.ready(owner, 'f') && !!this.channel && !this.over; }

  doF(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    this.flare(owner);
    // The remote's Rig shows up through the channel's own relays.
    if (!this.simulates(owner) || !this.channel) return;
    if (!this.ready(owner, 'f')) return;
    if (this.channel.game.rig(owner)) {
      this.spend(owner, 'f', this.rigCd(owner));
      this.sfx(owner, 'glitch', f.x, 1, 0.55);
      this.host.float(SCREEN_W / 2, 22, 'RIGGED!', SG.pink);
    } else if (owner === 'player') Sfx.play('ui-denied', { volume: 0.3 });
  }

  // ── Q: Overstimulate ───────────────────────────────────────────────────────

  doQ(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f) || this.over) return;
    if (!this.simulates(owner)) return; // the relay carries the seed
    const seed = Math.floor(Math.random() * 1e9);
    this.startOver(owner, seed);
    if (owner === 'player') this.send(`sgn-q:${seed}`);
  }

  private startOver(caster: Side, seed: number): void {
    this.overCaster = caster;
    const kit = this;
    this.over = new OverShow({
      base: this.host,
      get caster() { return !kit.online || kit.overCaster === 'player'; },
      send: (msg) => kit.send(`sgn-o:${msg}`),
    }, seed);
    this.overEndsAt = this.now + OVER_MS + 400;
    this.floats = [];
    const world = this.api.scene.physics?.world;
    if (world && !world.isPaused) { world.pause(); this.pausedPhysics = true; }
    this.flare(caster);
    Sfx.play('countdown-go', { volume: 0.7 });
  }

  private endOver(): void {
    this.over = null;
    this.floats = [];
    if (this.pausedPhysics) {
      this.api.scene.physics?.world?.resume();
      this.pausedPhysics = false;
    }
  }

  private tickOver(dt: number): void {
    const o = this.over;
    if (!o) return;
    // Both duellists are frozen: no casting while the show is on.
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (this.alive(f) && !f.netGhost) f.applyDisarm(250);
    }
    o.update(dt);
    if (o.over || this.now >= this.overEndsAt) this.endOver();
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    if (this.pausedPhysics) {
      this.api.scene.physics?.world?.resume();
      this.pausedPhysics = false;
    }
    this.restoreCamera();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.bcs = [];
    this.throws = [];
    this.floats = [];
    this.channel = null;
    this.chanIdx = -1;
    this.over = null;
    this.tvDown = this.pressOnTv = this.lDown = false;
    this.botChanAt = 0;
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    this.airGfx?.destroy(); this.airGfx = null;
    for (const t of this.tagTexts) t.destroy();
    this.tagTexts = [];
    this.tv?.destroy(); this.tv = null;
    this.overCv?.destroy(); this.overCv = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.4);
    if (!this.tagTexts.length) {
      for (let i = 0; i < 2; i++) {
        this.tagTexts.push(scene.add.text(0, 0, '', { fontFamily: 'Arial Black', fontSize: '12px', color: '#2a1a00' }).setOrigin(0.5).setDepth(6.6).setVisible(false));
      }
    }
    if (!this.tv) this.tv = new SignalCanvas(scene, 30);
    if (!this.overCv) this.overCv = new SignalCanvas(scene, 5000);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new SignalAvatar(this.api.scene, (c) => this.api.color(owner, c));
  }

  private ensureAvatars(): void {
    if (this.isSignal('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isSignal('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isSignal('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isSignal('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      const p = this.aimPoint(owner);
      av.setFacing(Math.atan2(p.y - f.y, p.x - f.x));
      av.setMastered(false);
      av.update(delta, f?.x ?? 0, f?.y ?? 0, this.alive(f) ? (f.forceInvisible ? 0 : f.alpha) : 0);
    }
  }

  private idle(): boolean {
    if (this.tvWanted() || this.playerAvatar || this.npcAvatar) return false;
    return !(this.bcs.length || this.throws.length || this.over || this.camZoomF !== 1);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.airGfx) this.destroyLayers();
      if (this.channel) this.channel = null;
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();
    this.ensureKeys();
    this.updateCamera(delta);
    if (!this.tvWanted()) { this.channel = null; if (this.over) this.endOver(); }
    if (this.over) this.tickOver(dt);
    else if (this.channel) this.channel.game.update(dt);
    this.tickBroadcasts(dt);
    this.tickAppraisal(dt);
    this.floats = this.floats.filter((fl) => this.now - fl.born < 1100);
    this.drawWorld();
    this.drawTv();
    this.drawOver();
    this.updateAvatars(delta);
  }

  // ── Camera: the zoom that makes room for the TV ────────────────────────────

  private updateCamera(delta: number): void {
    const cam = this.api.scene.cameras.main;
    if (!cam) return;
    if (this.camRef !== cam) { this.camRef = cam; this.camZoomF = 1; }
    const goal = this.tvWanted() ? TV_ZOOM : 1;
    if (this.camZoomF === goal) return;
    const k = 1 - Math.exp(-(delta / 1000) * 5);
    let zf = this.camZoomF + (goal - this.camZoomF) * k;
    if (Math.abs(goal - zf) < 0.002) zf = goal;
    // Zoom about the bottom edge: the arena and the HUD shrink together and the room opens on top.
    cam.setOrigin(0.5, zf === 1 ? 0.5 : 1);
    cam.setZoom((cam.zoom / this.camZoomF) * zf);
    this.camZoomF = zf;
    this.api.scene.input.activePointer.updateWorldPoint(cam);
  }

  private restoreCamera(): void {
    const cam = this.api.scene.cameras?.main;
    if (cam && cam === this.camRef && this.camZoomF !== 1) {
      cam.setZoom(cam.zoom / this.camZoomF);
      cam.setOrigin(0.5, 0.5);
    }
    this.camZoomF = 1;
    this.camRef = null;
  }

  /** The visible screen in screen-logical coordinates (what `setScrollFactor(0)` objects use). */
  private viewRect(): { x: number; y: number; w: number; h: number } {
    const cam = this.api.scene.cameras.main;
    const W = this.api.width, H = this.api.height;
    const z = cam?.zoom || 1;
    const ox = W * (cam?.originX ?? 0.5), oy = H * (cam?.originY ?? 0.5);
    const x0 = ox - ox / z, y0 = oy - oy / z;
    return { x: x0, y: y0, w: W / z, h: H / z };
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private drawWorld(): void {
    const g = this.airGfx!;
    g.clear();
    const now = this.now;
    for (const b of this.bcs) {
      const age = now - b.born;
      const on = Math.min(1, age / 150) * Math.min(1, (this.tvLife(b.owner) - age) / 220);
      const col = this.col(b.owner);
      drawPropTv(g, b.tx, b.ty, Math.max(0, on), b.state === 'wait', this.t + b.born, col);
      if (b.state === 'fly') {
        const f = this.fighter(b.owner);
        const ang = Math.atan2(f.y - b.fy, f.x - b.fx);
        g.lineStyle(2, col(SG.glow), 0.3);
        g.lineBetween(b.tx, b.ty, b.fx, b.fy);
        drawFlyingFace(g, b.fx, b.fy, ang, col);
      }
    }
    for (const th of this.throws) {
      g.fillStyle(SG.gold, 0.2);
      g.fillCircle(th.x, th.y, 13);
      drawItem(g, ITEMS[th.item].id, th.x, th.y, 20, th.rot);
    }
    // Price tags over the Signal that just threw.
    for (let i = 0; i < 2; i++) {
      const owner = BOTH[i];
      const s = this.side(owner);
      const txt = this.tagTexts[i];
      const f = this.fighter(owner);
      if (!s.tag || !this.alive(f)) { txt?.setVisible(false); continue; }
      const k = (s.tag.until - now) / TAG_MS;
      const rise = (1 - k) * 10;
      const label = ITEMS[s.tag.item].price;
      const w = 18 + label.length * 8.5, h = 20;
      const x = f.x, y = f.y - 52 - rise;
      const a = Math.min(1, k * 4);
      g.fillStyle(SG.gold, a);
      g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 5);
      g.fillStyle(SG.goldDark, a);
      g.fillCircle(x - w / 2 + 6, y, 2.5);
      g.lineStyle(1.5, SG.goldDark, a);
      g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 5);
      g.lineBetween(x - w / 2 + 6, y, x - w / 2 - 4, y + 10);
      if (txt) txt.setText(label).setPosition(x + 3, y).setAlpha(a).setVisible(true);
    }
  }

  private drawTv(): void {
    const c = this.tv!;
    c.begin();
    if (!this.tvWanted() && this.camZoomF === 1) { c.end(); return; }
    const v = this.viewRect();
    const raw = c.raw;
    if (this.over) { c.end(); return; }
    // Studio wall over the strip and down both sides of the arena.
    raw.fillGradientStyle(0x1a0d2e, 0x1a0d2e, 0x2a1645, 0x2a1645, 1);
    raw.fillRect(v.x, v.y, v.w, -v.y + 1);
    raw.fillStyle(0x12091f, 1);
    if (v.x < 0) { raw.fillRect(v.x, 0, -v.x, this.api.height); raw.fillRect(this.api.width, 0, v.x + v.w - this.api.width, this.api.height); }
    for (let x = Math.floor(v.x / 40) * 40; x < v.x + v.w; x += 40) {
      raw.fillStyle(0x000000, 0.18);
      raw.fillRect(x, v.y, 14, -v.y);
    }
    const id = this.channel?.id;
    const glowCol = id ? CHANNEL_COLORS[id] : 0x8899aa;
    drawTvCasing(raw, TV_X, TV_Y, SCREEN_W, SCREEN_H, this.t, true, (k) => k, glowCol);
    // The channel LED in the control column.
    const cx = TV_X + SCREEN_W + 14 + 30;
    const ledY = TV_Y + SCREEN_H + 16 - 48 + 9;
    c.rawText(cx, ledY, id ? `CH ${this.chanIdx + 1}` : '--', { size: 10, bold: true, color: 0xff3344, ox: 0.5, oy: 0.5, font: 'Courier New' });
    // Side panels: the channel guide on the left, the show's name on the right.
    const lx = Math.max(v.x + 8, TV_X - 14 - 190);
    if (TV_X - 14 - (v.x + 8) > 80) {
      c.rawText(lx, TV_Y - 4, 'CHANNELS', { size: 10, bold: true, color: SG.pinkLit });
      for (let i = 0; i < CHANNELS.length; i++) {
        const live = this.chanIdx === i && !!this.channel;
        c.rawText(lx, TV_Y + 14 + i * 22, `${i + 1}  ${CHANNEL_NAMES[CHANNELS[i]]}`, { size: 11, bold: live, color: live ? CHANNEL_COLORS[CHANNELS[i]] : 0x8a7aa8, maxW: TV_X - 30 - lx });
      }
    }
    // The picture.
    c.setView(TV_X, TV_Y, 1);
    const interactive = true;
    if (this.channel) this.channel.game.draw(c, this.t, interactive);
    else {
      drawStatic(c.g, 0, 0, SCREEN_W, SCREEN_H, this.t, 1, 4);
      c.text(SCREEN_W / 2, SCREEN_H / 2, this.isSignal('player') ? 'NO SIGNAL — press R' : 'NO SIGNAL', { size: 22, bold: true, color: 0xffffff, ox: 0.5, oy: 0.5, font: 'Courier New' });
    }
    this.drawFloats(c);
    // Scanlines over everything on the glass.
    for (let y = 0; y < SCREEN_H; y += 3) {
      c.g.fillStyle(0x000000, 0.08);
      c.g.fillRect(0, y, SCREEN_W, 1);
    }
    c.end();
  }

  private drawFloats(c: SignalCanvas): void {
    for (const fl of this.floats) {
      const k = (this.now - fl.born) / 1100;
      c.text(fl.x, fl.y - k * 16, fl.text, { size: 11, bold: true, color: fl.color, alpha: 1 - k * k, ox: 0.5, oy: 0.5 });
    }
  }

  private drawOver(): void {
    const c = this.overCv!;
    c.begin();
    if (this.over) {
      this.over.draw(c, this.t, this.viewRect(), true);
      this.drawFloats(c);
    }
    c.end();
  }

  // ── Input ──────────────────────────────────────────────────────────────────

  /** The TV takes presses on it (and everything while Overstimulate runs), for whoever you are. */
  capturesPointer(pointer: Phaser.Input.Pointer): boolean {
    if (!this.tvWanted() || !this.tv || !this.alive(this.api.player)) { this.tvDown = this.pressOnTv = false; return false; }
    const down = pointer.leftButtonDown();
    const pressed = down && !this.tvDown;
    const released = !down && this.tvDown;
    this.tvDown = down;
    const cam = this.api.scene.cameras.main;
    const sx = pointer.worldX - (cam?.scrollX ?? 0), sy = pointer.worldY - (cam?.scrollY ?? 0);
    const cv = this.over ? this.overCv : this.tv;
    const game = this.over ? this.over.current : this.channel?.game ?? null;
    if (!cv) return false;
    const local = cv.toLocal(sx, sy);
    if (pressed) {
      // The Game channel's 8-bit fighter fires on every click, wherever it lands.
      game?.fire?.('player');
      this.pressOnTv = !!this.over || cv.inFrame(sx, sy, SCREEN_W, SCREEN_H, 4);
      if (this.pressOnTv && game) {
        cv.hit(local.x, local.y)?.act();
        game.press?.(local.x, local.y);
      }
    }
    if (this.pressOnTv && down && game) game.move?.(local.x, local.y);
    if (released) {
      if (this.pressOnTv && game) game.release?.(local.x, local.y);
      const was = this.pressOnTv;
      this.pressOnTv = false;
      return was || !!this.over;
    }
    return this.pressOnTv || !!this.over;
  }

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isSignal('player')) return;
    const p = this.api.player;
    if (!this.alive(p) || this.over) return;
    const down = pointer.leftButtonDown();
    this.lDown = down;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const deny = (): void => { Sfx.play('ui-denied', { volume: 0.3 }); };
    if (down && this.clickReady('player')) p.castAbility(SIG_ID.click, ctx());
    const { eKey, rKey, fKey, qKey } = this.api;
    if (just(eKey)) { if (this.eReady('player')) p.castAbility(SIG_ID.e, ctx()); else deny(); }
    if (just(rKey)) { if (this.rReady('player')) p.castAbility(SIG_ID.r, ctx()); else deny(); }
    if (just(fKey)) { if (this.fReady('player')) p.castAbility(SIG_ID.f, ctx()); else deny(); }
    if (just(qKey)) p.castAbility(SIG_ID.q, ctx());
  }

  // ── Movement ───────────────────────────────────────────────────────────────

  playerVelocity(): { vx: number; vy: number } | null {
    return this.over ? { vx: 0, vy: 0 } : null;
  }

  isPlayerControlLost(): boolean { return !!this.over; }

  locksNpc(): boolean { return !!this.over; }

  getBarRatio(abilityId: string, time: number): number | null {
    if (!this.isSignal('player')) return null;
    const s = this.side('player');
    const r = (key: string, ms: number): number => Phaser.Math.Clamp(1 - ((s.readyAt[key] ?? 0) - time) / ms, 0, 1);
    switch (abilityId) {
      case SIG_ID.click: return r('click', CLICK_CD);
      case SIG_ID.e: return s.hold ? 1 : r('e', this.appraiseCd('player'));
      case SIG_ID.r: return r('r', R_CD);
      case SIG_ID.f: return this.channel ? r('f', this.rigCd('player')) : 0;
      case SIG_ID.q: return this.over ? Math.max(0, this.overEndsAt - time) / OVER_MS : null;
    }
    return null;
  }

  // ── Online ─────────────────────────────────────────────────────────────────

  replayNet(id: string): boolean {
    if (!id.startsWith('sgn-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    switch (head) {
      case 'sgn-ch':
        this.setChannel(Phaser.Math.Clamp(Math.round(n(0)), 0, CHANNELS.length - 1), 'npc', Math.round(n(1)));
        break;
      case 'sgn-ap': {
        const s = this.side('npc');
        s.hold = null;
        this.throwItem('npc', Phaser.Math.Clamp(Math.round(n(0)), 0, ITEMS.length - 1), this.mx(n(1)), n(2));
        break;
      }
      case 'sgn-q':
        if (!this.over) this.startOver('npc', Math.round(n(0)));
        break;
      case 'sgn-g':
        if (this.channel && this.channel.id === rest[0]) this.channel.game.net(rest.slice(1));
        break;
      case 'sgn-o':
        this.over?.net(rest);
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every read kit-side and side-effect free:
  //   Broadcast → the face flies *back*: the bot drops the TV past the target so the return run
  //     goes through them (`npcBroadcastPoint`).
  //   Rig → the channel on the TV: pressed only when the live channel's Rig pays now
  //     (`npcRigValue`: an open question, a dish on the stove, lined up in the 8-bit lane, before
  //     the draw, while penguins are being aimed).
  //   Change Channels → a channel that is going badly for it gets switched (`npcWantsNewChannel`).
  //   Appraisal → it watches the cycle and throws on a pricey one (in `tickAppraisal`).

  /** Where the bot puts its Broadcast TV: behind the target, so the face's run home hits them. */
  npcBroadcastPoint(self: Fighter, target: Fighter): Pt {
    const a = Math.atan2(target.y - self.y, target.x - self.x);
    const d = Math.min(BC_RANGE, Math.hypot(target.x - self.x, target.y - self.y) + 80);
    return this.clamp(self.x + Math.cos(a) * d, self.y + Math.sin(a) * d, 30);
  }

  npcRigValue(): boolean { return !!this.channel && this.channel.game.rigValue('npc'); }

  npcWantsNewChannel(): boolean {
    const ch = this.channel;
    if (!ch) return true;
    const age = this.now - ch.at;
    return age > 24000 || (age > 9000 && this.npcLosingChannel());
  }

  /** The bot's own health trend since the channel came on is worse than its foe's. */
  private npcLosingChannel(): boolean {
    const n = this.api.npc, p = this.api.player;
    return !!n && !!p && n.hp / n.maxHp < p.hp / p.maxHp - 0.15;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    if (this.over) return null;
    const tgt = b.target;
    const s = this.side('npc');

    if (!b.skipSpecials) {
      if (b.self.getCooldownRatio(SIG_ID.q) >= 1 && this.channel) { const c = cast(SIG_ID.q); if (c) return c; }
      if (this.rReady('npc') && this.now >= this.botChanAt && this.npcWantsNewChannel()) {
        this.botChanAt = this.now + 4000;
        const c = cast(SIG_ID.r);
        if (c) return c;
      }
      if (this.fReady('npc') && this.npcRigValue()) { const c = cast(SIG_ID.f); if (c) return c; }
      if (!s.hold && this.ready('npc', 'e') && b.dist < 520) { const c = cast(SIG_ID.e); if (c) return c; }
    }

    if (b.dist < 180) {
      const a = Math.atan2(b.self.y - tgt.y, b.self.x - tgt.x);
      b.moveToward(b.self.x + Math.cos(a) * 120, b.self.y + Math.sin(a) * 120, 10);
    } else if (b.dist > 360) b.moveToward(tgt.x, tgt.y, 300);
    else b.stop();

    if (this.clickReady('npc') && b.dist < BC_RANGE + 40) {
      const p = this.npcBroadcastPoint(b.self, tgt);
      return cast(SIG_ID.click, p.x, p.y);
    }
    return null;
  }
}
