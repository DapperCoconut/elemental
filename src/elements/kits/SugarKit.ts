import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { FONT_DISPLAY } from '../../ui/Theme';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { sugarElement } from '../sugar';
import { SG, SugarAvatar, drawBlast, drawBolt, drawLump, drawPatch, drawRedX, drawVortex, rainbow } from './SugarVisuals';

const BOTH: Owner[] = ['player', 'npc'];
type ColorFn = (base: number) => number;
type Slot = 'click' | 'e' | 'r' | 'f';
type GritSlot = 'e' | 'r' | 'f';
const GRIT_SLOTS: GritSlot[] = ['e', 'r', 'f'];
const ALL_SLOTS: Slot[] = ['click', 'e', 'r', 'f'];

export const SUGAR_ELEMENT_ID = 'sugar';
export const SUGAR_ID = {
  click: 'sugar-brawl',
  e: 'sugar-whirlwind',
  r: 'sugar-siphon',
  f: 'sugar-dunk',
  q: 'sugar-unceasing',
};

// ── Passive: Undying ──────────────────────────────────────────────────────────
const RUSH_HP = 200;
const REBIRTH_MS = 1900;
const REBIRTH_TEXT = 'I won\'t give up...';
/** What each ability costs out of the RUSH bar (there are no cooldowns in RUSH). */
const RUSH_COST: Record<Slot | 'q', number> = { click: 2, e: 16, r: 12, f: 20, q: 40 };
/** In RUSH the only wait between two casts of one ability. */
const RUSH_GAP = 300;
/** A sugar lump picked up in RUSH puts this much back on the bar. */
const RUSH_LUMP = 10;

// ── Passive: Grit ─────────────────────────────────────────────────────────────
const GRIT_MAX = 0.5;
/** Time sitting ready to charge from nothing to the full 50%. */
const GRIT_FILL_MS = 6000;

// ── Click: Brawl ──────────────────────────────────────────────────────────────
const PUNCH_RANGE = 54;
const PUNCH_ARC = 0.95;
const PUNCH_DMG = [5, 6, 9];
const CHAIN_STEP = 0.2;
const CHAIN_MAX = 8;
const COMBO_GAP = 230;
const COMBO_END = 520;
const COMBO_RESET = 950;
const LAUNCH_MS = 1000;
const LAUNCH_SLOW = 0.15;

// ── E: Whirlwind Kick ─────────────────────────────────────────────────────────
const E_CD = 7000;
const SPIN_MS = 1300;
const SPIN_R = 72;
const SPIN_TICK = 220;
const SPIN_DMG = 4;
const SPIN_FLY_MULT = 1.75;
const SPIN_CDR = 2000;
const SPIN_SPEED = 0.85;

// ── R: Sugar Siphon ───────────────────────────────────────────────────────────
const R_CD = 6000;
const CHARGE_MS = 1200;
const CHARGE_SPEED = 0.6;
const VORTEX_SPEED = 520;
const VORTEX_RANGE = 200;
const VORTEX_RANGE_MAX = 600;
const VORTEX_R = 14;
const VORTEX_DMG = 5;
const SIPHON_SLOW = 0.55;
const SIPHON_SLOW_MS = 2500;
const BLAST_R_MIN = 50;
const BLAST_R_MAX = 100;
const BLAST_DMG_MIN = 4;
const BLAST_DMG_MAX = 18;
const LUMP_MS = 9000;
const LUMP_PICK = 30;

// ── F: Dunking Slam ───────────────────────────────────────────────────────────
const F_CD = 9000;
const WIND_MS = 2000;
const WIND_SPEED = 0.35;
const DASH_MS = 280;
const DASH_DIST = 280;
const GRAB_R = 30;
const PASS_DMG = 6;
const SLAM_DMG = 20;
const SLAM_R = 64;
const SLAM_AOE_DMG = 6;

// ── Q: Unceasing ──────────────────────────────────────────────────────────────
const UNC_MS = 8000;
const UNC_EXTEND = 2000;
const BLAST_EVERY = 320;
const BLAST_FLIGHT = 600;
const BLAST_HIT_R = 30;
const BLAST_HIT_DMG = 3;
const PATCH_R = 56;
const PATCH_MS = 4000;
const MAX_PATCHES = 14;
const PATCH_SPEED = 1.3;
/** Inside a patch cooldowns run this much faster again (1.6× in all). */
const PATCH_CD_RATE = 0.6;
const X_MS = 650;

interface Pt { x: number; y: number }
interface Vortex { owner: Owner; x: number; y: number; vx: number; vy: number; travelled: number; range: number; charge: number; t: number }
interface Lump { owner: Owner; x: number; y: number; born: number }
interface Blast { owner: Owner; x0: number; y0: number; x: number; y: number; born: number }
interface Patch { owner: Owner; x: number; y: number; born: number; seed: number }
interface Dunk {
  phase: 'wind' | 'dash';
  start: number;
  ang: number;
  vx: number;
  vy: number;
  until: number;
  grabbed: Fighter | null;
  hit: Set<Fighter>;
}
interface Side {
  readyAt: Record<Slot, number>;
  cdLen: Record<Slot, number>;
  grit: Record<GritSlot, number>;
  step: number;
  chain: number;
  lastPunch: number;
  forceUpper: boolean;
  spin: { until: number; nextTick: number; landed: boolean } | null;
  charge: { start: number } | null;
  pendingCharge: number;
  dunk: Dunk | null;
  rush: boolean;
  used: boolean;
  rebirth: { start: number } | null;
  unc: { until: number; landed: Set<Slot>; nextBlast: number; resets: number } | null;
  xAt: number;
  rWasDown: boolean;
}
function makeSide(): Side {
  return {
    readyAt: { click: 0, e: 0, r: 0, f: 0 },
    cdLen: { click: COMBO_END, e: E_CD, r: R_CD, f: F_CD },
    grit: { e: 0, r: 0, f: 0 },
    step: 0, chain: 0, lastPunch: -99999, forceUpper: false,
    spin: null, charge: null, pendingCharge: 0, dunk: null,
    rush: false, used: false, rebirth: null, unc: null, xAt: -99999, rWasDown: false,
  };
}
interface Fx {
  kind: 'impact' | 'upper' | 'ring' | 'slam' | 'burst';
  owner: Owner; x: number; y: number; ang: number; r: number; born: number; ms: number;
}
interface Yank { vx: number; vy: number; until: number }

/**
 * Sugar (element id `sugar`) — a combo street brawler: wrapped fists, a red headband and four
 * stalks of sugar cane on his back.
 *
 * Undying: the first death is refused. A red-lightning rebirth ("I won't give up...") puts him on
 * a rainbow RUSH bar of 200 (`Fighter.rushBar` draws it): it is his health, and every ability is
 * paid out of it instead of waiting on a cooldown. Grit: E/R/F charge while they sit ready, up
 * to 50% off their next cooldown. All cooldowns are kit-owned (`readyAt`), the abilities are 100ms
 * stubs; Q is a charged ultimate (paid in RUSH once reborn).
 *
 * Online: the Sugar's own sim decides every hit. Relays, all `sgr-`: `rb:x:y` (rebirth),
 * `up` (an uppercut launched you), `sl:ms` (Siphon slowed you), `gr:x:y:ms` (Dunking Slam grabbed
 * you: your sim carries your body to x,y), `ch` (Siphon charging), `rc:c` (the throw's charge,
 * sent before the cast), `vh:x:y:lump` (the vortex landed on someone), `fd:ang` (the dunk dash),
 * `sm:x:y` (the slam), `x` (Unceasing reset), `pt:x:y` (a sugar blast).
 */
export class SugarKit implements KitModule {
  readonly id = SUGAR_ELEMENT_ID;
  private api: KitArenaApi;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private bodyGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private uiGfx: Phaser.GameObjects.Graphics | null = null;
  private texts: Record<Owner, Phaser.GameObjects.Text | null> = { player: null, npc: null };

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private vortices: Vortex[] = [];
  private lumps: Lump[] = [];
  private blasts: Blast[] = [];
  private patches: Patch[] = [];
  private fx: Fx[] = [];
  /** Uppercut victims: in the air until `until`. */
  private launched = new Map<Fighter, { start: number; until: number }>();
  /** Siphon victims. */
  private slows = new Map<Fighter, number>();
  private yanks = new Map<Fighter, Yank>();
  private husked = new Set<Fighter>();
  private ghosts = new Set<Fighter>();
  private barred = new Set<Fighter>();
  private defiers = new Map<Fighter, () => boolean>();
  private scaler: ((x: number, y: number) => number) | null = null;
  private barsMode = '';
  private t = 0;

  constructor(api: KitArenaApi) {
    this.api = api;
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }

  isSugar(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === SUGAR_ELEMENT_ID : this.api.npcElementId === SUGAR_ELEMENT_ID;
  }

  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private avatar(owner: Owner): SugarAvatar | null {
    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    return av instanceof SugarAvatar ? av : null;
  }

  private gesture(owner: Owner, g: 'punch' | 'dash' | 'slam' | 'raise' | 'sweep' | 'flex', ang?: number, ms?: number): void {
    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    av?.play(g, ang, ms);
  }

  private aimPoint(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }
  private aimAngle(owner: Owner): number {
    const f = this.fighter(owner);
    const p = this.aimPoint(owner);
    return Math.atan2(p.y - f.y, p.x - f.x);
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

  private clamp(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private addFx(kind: Fx['kind'], owner: Owner, x: number, y: number, o: Partial<Fx> = {}): void {
    this.fx.push({ kind, owner, x, y, ang: 0, r: 30, born: this.now, ms: 300, ...o });
  }

  private col(owner: Owner): ColorFn { return (base) => this.api.color(owner, base); }

  private segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const u = l2 > 0 ? Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
    return Math.hypot(px - (ax + dx * u), py - (ay + dy * u));
  }

  /** Up off the floor: launched by an uppercut, or flying of its own accord. */
  isFlying(f: Fighter): boolean {
    const l = this.launched.get(f);
    return (!!l && this.now < l.until) || f.airborne;
  }

  // ── Cooldowns, RUSH and Grit ───────────────────────────────────────────────

  private ready(owner: Owner, slot: Slot): boolean {
    const s = this.side(owner);
    if (this.now < s.readyAt[slot]) return false;
    if (s.rush) return this.fighter(owner).hp > RUSH_COST[slot];
    return true;
  }

  /** Pay for a cast: RUSH out of the bar, or a cooldown shortened by the slot's grit. */
  private spend(owner: Owner, slot: Slot, ms: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.rush) {
      if (this.owns(f) && this.simulates(owner)) f.hp = Math.max(1, f.hp - RUSH_COST[slot]);
      s.readyAt[slot] = this.now + Math.min(ms, RUSH_GAP);
      s.cdLen[slot] = Math.min(ms, RUSH_GAP);
      return;
    }
    let len = ms;
    if (slot !== 'click') {
      len = ms * (1 - s.grit[slot]);
      s.grit[slot] = 0;
    }
    s.readyAt[slot] = this.now + len;
    s.cdLen[slot] = Math.max(1, len);
  }

  /** Grit: an ability sitting ready charges toward 50% off its next cooldown. */
  private tickGrit(dt: number): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!this.isSugar(owner) || s.rush) { for (const k of GRIT_SLOTS) s.grit[k] = 0; continue; }
      const busy: Record<GritSlot, boolean> = { e: !!s.spin, r: !!s.charge, f: !!s.dunk };
      for (const k of GRIT_SLOTS) {
        if (this.now < s.readyAt[k] || busy[k]) continue;
        s.grit[k] = Math.min(GRIT_MAX, s.grit[k] + (dt * 1000 / GRIT_FILL_MS) * GRIT_MAX);
      }
    }
  }

  maxGrit(owner: Owner): number {
    const g = this.side(owner).grit;
    return Math.max(g.e, g.r, g.f);
  }

  /** Every cooldown but Q off at once (Unceasing). */
  private resetSlots(owner: Owner): void {
    const s = this.side(owner);
    for (const k of ALL_SLOTS) s.readyAt[k] = 0;
  }

  /** A hit with this slot landed: Unceasing counts it, and resets everything once all four have. */
  private land(owner: Owner, slot: Slot): void {
    const s = this.side(owner);
    if (!s.unc || !this.simulates(owner)) return;
    s.unc.landed.add(slot);
    if (s.unc.landed.size < ALL_SLOTS.length) return;
    s.unc.landed.clear();
    s.unc.resets++;
    s.unc.until += UNC_EXTEND;
    this.resetSlots(owner);
    this.flashX(owner);
    if (owner === 'player') this.send('sgr-x');
  }

  private flashX(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.xAt = this.now;
    this.sfx(owner, 'slash', f.x, 0.8, 0.8);
    this.sfx(owner, 'zap', f.x, 0.7, 0.5);
  }

  // ── Damage + victim states ─────────────────────────────────────────────────

  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, aoe = false): number {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return 0;
    const dmg = Math.max(1, Math.round(base));
    t.lastDamageOwner = owner;
    t.lastIncomingDamage = 0;
    t.takeDamage(dmg, { source: this.fighter(owner), sourceX: x, sourceY: y, aoe });
    const av = this.avatar(owner);
    if (av) av.punch = 1;
    return Math.max(0, t.lastIncomingDamage);
  }

  /** Knock `t` into the air (uppercut). The victim's own sim applies it online. */
  private launch(owner: Owner, t: Fighter, relay = true): void {
    this.launched.set(t, { start: this.now, until: this.now + LAUNCH_MS });
    this.addFx('upper', owner, t.x, t.y, { ms: 420 });
    this.sfx(owner, 'whoosh', t.x, 1.3, 0.6);
    if (relay && owner === 'player' && t === this.api.npc) this.send('sgr-up');
  }

  private slow(owner: Owner, t: Fighter, ms: number, relay = true): void {
    this.slows.set(t, Math.max(this.slows.get(t) ?? 0, this.now + ms));
    if (relay && owner === 'player' && t === this.api.npc) this.send(`sgr-sl:${ms}`);
  }

  /** Husks take the slows through `Fighter.sugarSlowMult` (duellists get the kit's speed mults). */
  private writeSlows(): void {
    const now = this.now;
    for (const [f, l] of this.launched) if (now >= l.until || !f.active) this.launched.delete(f);
    for (const [f, u] of this.slows) if (now >= u || !f.active) this.slows.delete(f);
    const next = new Set<Fighter>();
    const duel = (f: Fighter): boolean => f === this.api.player || f === this.api.npc;
    for (const f of [...this.launched.keys(), ...this.slows.keys()]) {
      if (duel(f) || !this.owns(f)) continue;
      f.sugarSlowMult = this.victimMult(f);
      next.add(f);
    }
    for (const f of this.husked) if (!next.has(f)) f.sugarSlowMult = 1;
    this.husked = next;
  }

  private victimMult(f: Fighter): number {
    let m = 1;
    if (this.isFlying(f) && this.launched.has(f)) m *= LAUNCH_SLOW;
    if (this.now < (this.slows.get(f) ?? 0)) m *= SIPHON_SLOW;
    return m;
  }

  // ── Passive: Undying ───────────────────────────────────────────────────────

  private defierFor(f: Fighter, owner: Owner): () => boolean {
    let d = this.defiers.get(f);
    if (!d) {
      d = () => {
        const s = this.side(owner);
        if (!this.isSugar(owner) || this.fighter(owner) !== f) return false;
        if (s.rebirth) { f.hp = 1; return true; }
        if (s.used) return false;
        this.reborn(owner);
        return true;
      };
      this.defiers.set(f, d);
    }
    return d;
  }

  private installDefiers(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!f) continue;
      const mine = this.defierFor(f, owner);
      if (this.isSugar(owner) && this.owns(f)) {
        if (f.deathDefier !== mine) f.deathDefier = mine;
      } else if (f.deathDefier === mine) {
        f.deathDefier = null;
      }
    }
  }

  /** Death refused: red lightning, "I won't give up...", and a rainbow RUSH bar of 200. */
  private reborn(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.used = true;
    s.rush = true;
    s.rebirth = { start: this.now };
    s.spin = null;
    s.charge = null;
    s.dunk = null;
    s.step = 0;
    s.chain = 0;
    for (const k of GRIT_SLOTS) s.grit[k] = 0;
    if (this.owns(f)) f.setMaxHp(RUSH_HP);
    this.sfx(owner, 'thunder', f.x, 0.8, 1);
    this.sfx(owner, 'roar', f.x, 1.2, 0.5);
    const cam = this.api.scene.cameras.main;
    if (owner === 'player' || !this.online) {
      cam.shake(420, 0.012);
      cam.flash(260, 255, 30, 30);
    }
    this.showText(owner);
    if (owner === 'player') this.send(`sgr-rb:${Math.round(this.mx(f.x))}:${Math.round(f.y)}`);
  }

  private showText(owner: Owner): void {
    this.texts[owner]?.destroy();
    const f = this.fighter(owner);
    const tx = this.api.scene.add.text(f.x, f.y - 62, '', {
      fontFamily: FONT_DISPLAY,
      fontSize: '22px',
      fontStyle: 'italic',
      color: '#ff3a3a',
      stroke: '#1a0000',
      strokeThickness: 5,
    }).setOrigin(0.5).setDepth(9.4);
    this.texts[owner] = tx;
  }

  private tickRebirth(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const tx = this.texts[owner];
      if (!s.rebirth) {
        if (tx) { tx.destroy(); this.texts[owner] = null; }
        continue;
      }
      const f = this.fighter(owner);
      const p = (now - s.rebirth.start) / REBIRTH_MS;
      if (p >= 1 || !f?.active) {
        s.rebirth = null;
        this.addFx('burst', owner, f?.x ?? 0, f?.y ?? 0, { r: 90, ms: 600 });
        this.sfx(owner, 'status-buff', f?.x ?? 0, 0.9, 0.8);
        continue;
      }
      if (tx) {
        const typed = Math.min(REBIRTH_TEXT.length, Math.floor((p / 0.5) * REBIRTH_TEXT.length));
        tx.setText(REBIRTH_TEXT.slice(0, typed));
        tx.setPosition(f.x + (Math.random() - 0.5) * 3, f.y - 62 + (Math.random() - 0.5) * 3);
        tx.setAlpha(p < 0.8 ? 1 : 1 - (p - 0.8) / 0.2);
        tx.setScale(1 + Math.max(0, 0.15 - p * 0.3));
      }
    }
  }

  /** Untouchable while reborn; the rainbow bar while in RUSH. One place, every frame. */
  private applyBodyStates(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!f) continue;
      const sugar = this.isSugar(owner);
      const ghost = sugar && !!s.rebirth;
      if (ghost && !this.ghosts.has(f)) { this.ghosts.add(f); f.sugarGhost = true; }
      else if (!ghost && this.ghosts.has(f)) { this.ghosts.delete(f); f.sugarGhost = false; }
      const bar = sugar && s.rush;
      if (bar && !this.barred.has(f)) { this.barred.add(f); f.rushBar = true; }
      else if (!bar && this.barred.has(f)) { this.barred.delete(f); f.rushBar = false; }
    }
  }

  // ── Click: Brawl ───────────────────────────────────────────────────────────

  private busy(owner: Owner): boolean {
    const s = this.side(owner);
    return !!s.rebirth || !!s.dunk || !!s.spin;
  }

  clickReady(owner: Owner): boolean { return !this.busy(owner) && this.ready(owner, 'click'); }

  doClick(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || this.busy(owner)) return;
    if (this.simulates(owner) && !this.ready(owner, 'click')) return;
    if (this.now - s.lastPunch > COMBO_RESET) { s.step = 0; s.chain = 0; }
    const upper = s.forceUpper || s.step === 2;
    const idx = upper ? 2 : s.step;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.spend(owner, 'click', upper ? COMBO_END : COMBO_GAP);
    s.lastPunch = this.now;
    s.forceUpper = false;
    s.step = upper ? 0 : s.step + 1;
    if (upper) this.gesture(owner, 'raise', ang, 300);
    else this.gesture(owner, 'punch', ang, 200);
    const reach = PUNCH_RANGE;
    const hx = f.x + Math.cos(ang) * 30, hy = f.y + Math.sin(ang) * 30;
    this.sfx(owner, 'whoosh', f.x, upper ? 0.9 : 1.5, 0.35);
    if (!this.simulates(owner)) {
      this.addFx(upper ? 'upper' : 'impact', owner, hx, hy, { ang, r: upper ? 22 : 14, ms: 200 });
      return;
    }
    // The nearest enemy in front, inside the reach.
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d > reach + this.bodyR(t) + this.bodyR(f) * 0.5) continue;
      const da = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - f.y, t.x - f.x) - ang));
      if (da > PUNCH_ARC && d > this.bodyR(t) + 6) continue;
      if (d < bd) { bd = d; best = t; }
    }
    if (!best) {
      s.chain = 0;
      this.addFx('impact', owner, hx, hy, { ang, r: 8, ms: 160 });
      return;
    }
    const base = PUNCH_DMG[idx];
    const dmg = base * (1 + CHAIN_STEP * Math.min(s.chain, CHAIN_MAX));
    s.chain++;
    this.hurt(owner, best, dmg, f.x, f.y);
    this.land(owner, 'click');
    this.addFx(upper ? 'upper' : 'impact', owner, best.x - Math.cos(ang) * 10, best.y - Math.sin(ang) * 10, { ang, r: 16 + Math.min(s.chain, CHAIN_MAX) * 1.5, ms: 240 });
    this.sfx(owner, upper ? 'hit-heavy' : 'hit-light', best.x, 1 + Math.min(s.chain, CHAIN_MAX) * 0.04, 0.6);
    if (upper) this.launch(owner, best);
  }

  /** The combo's running multiplier, for the HUD and the bot. */
  chainOf(owner: Owner): number {
    const s = this.side(owner);
    return this.now - s.lastPunch > COMBO_RESET ? 0 : s.chain;
  }

  // ── E: Whirlwind Kick ──────────────────────────────────────────────────────

  eReady(owner: Owner): boolean {
    const s = this.side(owner);
    return !s.rebirth && !s.dunk && !s.spin && this.ready(owner, 'e');
  }

  doE(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || s.rebirth || s.dunk || s.spin) return;
    if (this.simulates(owner) && !this.ready(owner, 'e')) return;
    this.spend(owner, 'e', E_CD);
    s.spin = { until: this.now + SPIN_MS, nextTick: this.now + 60, landed: false };
    this.sfx(owner, 'whoosh', f.x, 0.8, 0.7);
  }

  private tickSpins(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.spin) continue;
      const f = this.fighter(owner);
      if (!this.isSugar(owner) || !this.alive(f) || now >= s.spin.until) { s.spin = null; continue; }
      if (now < s.spin.nextTick) continue;
      s.spin.nextTick = now + SPIN_TICK;
      this.sfx(owner, 'whoosh', f.x, 1.6, 0.25);
      if (!this.simulates(owner)) continue;
      let any = false;
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(t.x - f.x, t.y - f.y) > SPIN_R + this.bodyR(t)) continue;
        const fly = this.isFlying(t);
        this.hurt(owner, t, SPIN_DMG * (fly ? SPIN_FLY_MULT : 1), f.x, f.y, true);
        this.addFx('impact', owner, t.x, t.y, { r: fly ? 18 : 12, ms: 180, ang: Math.atan2(t.y - f.y, t.x - f.x) });
        any = true;
      }
      if (any && !s.spin.landed) {
        s.spin.landed = true;
        this.land(owner, 'e');
        // The first hit takes 2s off every other cooldown (Q's charge included).
        for (const k of ['click', 'r', 'f'] as Slot[]) s.readyAt[k] = Math.max(0, s.readyAt[k] - SPIN_CDR);
        if (this.owns(f)) f.reduceCooldown(SUGAR_ID.q, SPIN_CDR);
        this.sfx(owner, 'zap', f.x, 1.3, 0.4);
      }
    }
  }

  // ── R: Sugar Siphon ────────────────────────────────────────────────────────

  rReady(owner: Owner): boolean {
    const s = this.side(owner);
    return !this.busy(owner) && !s.charge && this.ready(owner, 'r');
  }

  /** Start holding the vortex (input or bot). */
  startCharge(owner: Owner): void {
    const s = this.side(owner);
    s.charge = { start: this.now };
    this.sfx(owner, 'beam-charge', this.fighter(owner).x, 1.3, 0.4);
    if (owner === 'player') this.send('sgr-ch');
  }

  chargeOf(owner: Owner): number {
    const c = this.side(owner).charge;
    return c ? Phaser.Math.Clamp((this.now - c.start) / CHARGE_MS, 0, 1) : 0;
  }

  /** Release: remember the charge (the replica hears it first), then cast. */
  releaseCharge(owner: Owner): number {
    const s = this.side(owner);
    const c = this.chargeOf(owner);
    s.charge = null;
    s.pendingCharge = c;
    if (owner === 'player') this.send(`sgr-rc:${c.toFixed(2)}`);
    return c;
  }

  doR(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.charge = null;
    if (!this.alive(f) || this.busy(owner)) return;
    if (this.simulates(owner) && !this.ready(owner, 'r')) return;
    this.spend(owner, 'r', R_CD);
    const c = s.pendingCharge;
    s.pendingCharge = 0;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.vortices.push({
      owner, x: f.x + Math.cos(ang) * 20, y: f.y + Math.sin(ang) * 20,
      vx: Math.cos(ang) * VORTEX_SPEED, vy: Math.sin(ang) * VORTEX_SPEED,
      travelled: 0, range: VORTEX_RANGE + (VORTEX_RANGE_MAX - VORTEX_RANGE) * c, charge: c, t: 0,
    });
    this.gesture(owner, 'sweep', ang);
    this.sfx(owner, 'spear-throw', f.x, 1.2, 0.6);
  }

  private tickVortices(dt: number): void {
    for (let i = this.vortices.length - 1; i >= 0; i--) {
      const v = this.vortices[i];
      v.t += dt;
      const step = VORTEX_SPEED * dt;
      v.x += v.vx * dt;
      v.y += v.vy * dt;
      v.travelled += step;
      const b = this.api.bounds;
      const out = v.x < b.left || v.x > b.right || v.y < b.top || v.y > b.bottom;
      if (this.simulates(v.owner)) {
        const hit = this.targetsOf(v.owner).find((t) => Math.hypot(t.x - v.x, t.y - v.y) < VORTEX_R + this.bodyR(t));
        if (hit) {
          this.vortices.splice(i, 1);
          this.hurt(v.owner, hit, VORTEX_DMG, v.x, v.y);
          this.slow(v.owner, hit, SIPHON_SLOW_MS);
          this.land(v.owner, 'r');
          this.addFx('impact', v.owner, hit.x, hit.y, { r: 20, ms: 260 });
          this.sfx(v.owner, 'dark-drain', hit.x, 1.4, 0.6);
          this.explode(v.owner, hit.x, hit.y, v.charge, true);
          if (v.owner === 'player') this.send(`sgr-vh:${Math.round(this.mx(hit.x))}:${Math.round(hit.y)}:${v.charge.toFixed(2)}`);
          continue;
        }
      }
      if (v.travelled >= v.range || out) {
        this.vortices.splice(i, 1);
        const p = this.clamp(v.x, v.y, 8);
        this.explode(v.owner, p.x, p.y, v.charge, false);
      }
    }
  }

  /** The vortex lands: a blast that grows with the charge; a lump if it struck someone. */
  private explode(owner: Owner, x: number, y: number, charge: number, lump: boolean): void {
    const r = BLAST_R_MIN + (BLAST_R_MAX - BLAST_R_MIN) * charge;
    const dmg = BLAST_DMG_MIN + (BLAST_DMG_MAX - BLAST_DMG_MIN) * charge;
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) <= r + this.bodyR(t) * 0.5) this.hurt(owner, t, dmg, x, y, true);
    }
    if (this.simulates(owner)) this.api.notifyAoe(x, y, r, owner, dmg);
    this.addFx('ring', owner, x, y, { r, ms: 420 });
    this.sfx(owner, 'explosion-small', x, 1.4, 0.5);
    if (lump) {
      const p = this.clamp(x, y, 20);
      this.lumps.push({ owner, x: p.x, y: p.y, born: this.now });
    }
  }

  private tickLumps(): void {
    const now = this.now;
    for (let i = this.lumps.length - 1; i >= 0; i--) {
      const l = this.lumps[i];
      if (now - l.born > LUMP_MS || !this.isSugar(l.owner)) { this.lumps.splice(i, 1); continue; }
      const f = this.fighter(l.owner);
      if (!this.alive(f) || Math.hypot(f.x - l.x, f.y - l.y) > LUMP_PICK + this.bodyR(f) * 0.5) continue;
      this.lumps.splice(i, 1);
      const s = this.side(l.owner);
      // Whirlwind Kick comes off cooldown at once (in RUSH: a little bar back).
      s.readyAt.e = 0;
      if (s.rush && this.owns(f)) f.hp = Math.min(f.maxHp, f.hp + RUSH_LUMP);
      this.addFx('burst', l.owner, l.x, l.y, { r: 30, ms: 320 });
      this.sfx(l.owner, 'sparkle', l.x, 1.2, 0.7);
    }
  }

  // ── F: Dunking Slam ────────────────────────────────────────────────────────

  fReady(owner: Owner): boolean {
    const s = this.side(owner);
    return !this.busy(owner) && !s.charge && this.ready(owner, 'f');
  }

  doF(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || this.busy(owner)) return;
    if (this.simulates(owner) && !this.ready(owner, 'f')) return;
    this.spend(owner, 'f', F_CD);
    s.dunk = { phase: 'wind', start: this.now, ang: this.aimAngle(owner), vx: 0, vy: 0, until: 0, grabbed: null, hit: new Set() };
    this.sfx(owner, 'beam-charge', f.x, 0.7, 0.5);
  }

  private startDash(owner: Owner, ang: number): void {
    const s = this.side(owner);
    const d = s.dunk;
    if (!d) return;
    const speed = DASH_DIST / (DASH_MS / 1000);
    d.phase = 'dash';
    d.ang = ang;
    d.vx = Math.cos(ang) * speed;
    d.vy = Math.sin(ang) * speed;
    d.until = this.now + DASH_MS;
    this.gesture(owner, 'dash', ang);
    this.sfx(owner, 'dash', this.fighter(owner).x, 1, 0.6);
  }

  private tickDunks(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const d = s.dunk;
      if (!d) continue;
      const f = this.fighter(owner);
      if (!this.isSugar(owner) || !this.alive(f)) { s.dunk = null; continue; }
      if (d.phase === 'wind') {
        d.ang = this.aimAngle(owner);
        if (now - d.start < WIND_MS) continue;
        if (this.simulates(owner)) {
          this.startDash(owner, d.ang);
          if (owner === 'player') this.send(`sgr-fd:${(Math.PI - d.ang).toFixed(3)}`);
        } else if (now - d.start > WIND_MS + 700) {
          s.dunk = null; // the relay never came
        }
        continue;
      }
      // Dashing. The bot (or offline npc) moves its own body; the player rides playerVelocity.
      if (owner === 'npc' && this.owns(f)) {
        const p = this.clamp(f.x + d.vx * dt, f.y + d.vy * dt, 20);
        f.setPosition(p.x, p.y);
      }
      if (this.simulates(owner)) {
        for (const t of this.targetsOf(owner)) {
          if (t === d.grabbed || d.hit.has(t)) continue;
          if (Math.hypot(t.x - f.x, t.y - f.y) > GRAB_R + this.bodyR(t)) continue;
          if (!d.grabbed) {
            d.grabbed = t;
            const left = Math.max(0, d.until - now);
            const ex = f.x + d.vx * (left / 1000) + Math.cos(d.ang) * 28;
            const ey = f.y + d.vy * (left / 1000) + Math.sin(d.ang) * 28;
            const p = this.clamp(ex, ey, 20);
            if (owner === 'player' && t === this.api.npc) this.send(`sgr-gr:${Math.round(this.mx(p.x))}:${Math.round(p.y)}:${Math.round(left)}`);
            this.sfx(owner, 'chain', t.x, 1.3, 0.5);
          } else {
            d.hit.add(t);
            this.hurt(owner, t, PASS_DMG, f.x, f.y);
          }
        }
        // Carry the grabbed body (where this machine owns it).
        const g = d.grabbed;
        if (g && this.alive(g) && this.owns(g) && !this.yanks.has(g)) {
          const p = this.clamp(f.x + Math.cos(d.ang) * 28, f.y + Math.sin(d.ang) * 28, 20);
          g.setPosition(p.x, p.y);
        }
      }
      if (now >= d.until) {
        s.dunk = null;
        if (this.simulates(owner) && d.grabbed && this.alive(d.grabbed)) this.slam(owner, d.grabbed);
      }
    }
  }

  private slam(owner: Owner, t: Fighter): void {
    const s = this.side(owner);
    const x = t.x, y = t.y;
    this.hurt(owner, t, SLAM_DMG, x, y);
    for (const o of this.targetsOf(owner)) {
      if (o === t) continue;
      if (Math.hypot(o.x - x, o.y - y) <= SLAM_R + this.bodyR(o) * 0.5) this.hurt(owner, o, SLAM_AOE_DMG, x, y, true);
    }
    this.api.notifyAoe(x, y, SLAM_R, owner, SLAM_AOE_DMG);
    s.forceUpper = true;
    this.land(owner, 'f');
    this.slamFx(owner, x, y);
    if (owner === 'player') this.send(`sgr-sm:${Math.round(this.mx(x))}:${Math.round(y)}`);
  }

  private slamFx(owner: Owner, x: number, y: number): void {
    this.addFx('slam', owner, x, y, { r: SLAM_R, ms: 520 });
    this.gesture(owner, 'slam');
    this.sfx(owner, 'stone-slam', x, 1.1, 0.9);
    if (owner === 'player' || !this.online) this.api.scene.cameras.main.shake(160, 0.006);
  }

  private tickYanks(dt: number): void {
    const now = this.now;
    for (const [f, y] of this.yanks) {
      if (now >= y.until || !this.alive(f)) { this.yanks.delete(f); continue; }
      if (f === this.api.player || !this.owns(f)) continue;
      const p = this.clamp(f.x + y.vx * dt, f.y + y.vy * dt, 20);
      f.setPosition(p.x, p.y);
    }
  }

  // ── Q: Unceasing ───────────────────────────────────────────────────────────

  qReady(owner: Owner): boolean {
    const s = this.side(owner);
    if (s.rebirth || s.unc) return false;
    const f = this.fighter(owner);
    if (s.rush) return f.hp > RUSH_COST.q;
    return f.getCooldownRatio(SUGAR_ID.q) >= 1;
  }

  /** In RUSH the ultimate is paid from the bar: hand the Fighter its charge back first. */
  prepQ(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.rush && f.hp > RUSH_COST.q) f.resetCooldown(SUGAR_ID.q);
  }

  doQ(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || s.rebirth) return;
    if (s.rush && this.owns(f) && this.simulates(owner)) f.hp = Math.max(1, f.hp - RUSH_COST.q);
    s.unc = { until: this.now + UNC_MS, landed: new Set(), nextBlast: this.now + 200, resets: 0 };
    this.resetSlots(owner);
    this.flashX(owner);
    this.gesture(owner, 'raise');
    this.sfx(owner, 'thunder', f.x, 1.1, 0.6);
  }

  private tickUnceasing(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!s.unc) continue;
      if (!this.isSugar(owner) || !this.alive(f) || now >= s.unc.until) { s.unc = null; continue; }
      if (this.simulates(owner) && now >= s.unc.nextBlast) {
        s.unc.nextBlast = now + BLAST_EVERY;
        const b = this.api.bounds;
        const x = b.left + 40 + Math.random() * (b.width - 80);
        const y = b.top + 40 + Math.random() * (b.height - 80);
        this.fireBlast(owner, x, y);
        if (owner === 'player') this.send(`sgr-pt:${Math.round(this.mx(x))}:${Math.round(y)}`);
      }
      // Standing in your own sugar: cooldowns run faster.
      if (!s.rush && this.inPatch(owner)) {
        for (const k of ALL_SLOTS) if (s.readyAt[k] > now) s.readyAt[k] -= dt * 1000 * PATCH_CD_RATE;
      }
    }
  }

  private fireBlast(owner: Owner, x: number, y: number): void {
    const f = this.fighter(owner);
    const k = Math.floor(Math.random() * 4) - 1.5;
    this.blasts.push({ owner, x0: f.x + k * 5, y0: f.y - 36, x, y, born: this.now });
    if (Math.random() < 0.5) this.sfx(owner, 'musket', f.x, 1.8, 0.25);
  }

  private tickBlasts(): void {
    const now = this.now;
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const b = this.blasts[i];
      if (now - b.born < BLAST_FLIGHT) continue;
      this.blasts.splice(i, 1);
      for (const t of this.targetsOf(b.owner)) {
        if (Math.hypot(t.x - b.x, t.y - b.y) <= BLAST_HIT_R + this.bodyR(t) * 0.5) this.hurt(b.owner, t, BLAST_HIT_DMG, b.x, b.y, true);
      }
      this.patches.push({ owner: b.owner, x: b.x, y: b.y, born: now, seed: Math.random() * 10 });
      const mine = this.patches.filter((p) => p.owner === b.owner);
      if (mine.length > MAX_PATCHES) this.patches.splice(this.patches.indexOf(mine[0]), 1);
      this.addFx('burst', b.owner, b.x, b.y, { r: 26, ms: 260 });
    }
    this.patches = this.patches.filter((p) => now - p.born < PATCH_MS);
  }

  inPatch(owner: Owner): boolean {
    const f = this.fighter(owner);
    if (!f) return false;
    return this.patches.some((p) => p.owner === owner && Math.hypot(f.x - p.x, (f.y - p.y) * 1.33) < PATCH_R);
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.husked) f.sugarSlowMult = 1;
    for (const f of this.ghosts) f.sugarGhost = false;
    for (const f of this.barred) f.rushBar = false;
    for (const [f, d] of this.defiers) if (f.deathDefier === d) f.deathDefier = null;
    for (const owner of BOTH) {
      const f = this.fighter(owner) as Fighter | undefined;
      if (f) { f.sugarGhost = false; f.sugarSlowMult = 1; f.rushBar = false; }
    }
    this.sides = { player: makeSide(), npc: makeSide() };
    this.vortices = [];
    this.lumps = [];
    this.blasts = [];
    this.patches = [];
    this.fx = [];
    this.launched.clear();
    this.slows.clear();
    this.yanks.clear();
    this.husked.clear();
    this.ghosts.clear();
    this.barred.clear();
    this.defiers.clear();
    this.barsMode = '';
    this.t = 0;
    for (const o of BOTH) { this.texts[o]?.destroy(); this.texts[o] = null; }
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.bodyGfx, this.airGfx, this.uiGfx]) g?.destroy();
    this.groundGfx = this.bodyGfx = this.airGfx = this.uiGfx = null;
    if (this.scaler) { BaseAvatar.rigScalers.delete(this.scaler); this.scaler = null; }
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(2.6);
    if (!this.bodyGfx) this.bodyGfx = scene.add.graphics().setDepth(4.9);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.4);
    if (!this.uiGfx) this.uiGfx = scene.add.graphics().setDepth(9.2);
    if (!this.scaler) {
      // A launched body's rig swells as it rises toward the camera and shrinks as it falls.
      this.scaler = (x: number, y: number): number => {
        for (const [f, l] of this.launched) {
          if (Math.abs(f.x - x) > 6 || Math.abs(f.y - y) > 6) continue;
          const p = Phaser.Math.Clamp((this.now - l.start) / (l.until - l.start), 0, 1);
          return 1 + 0.22 * Math.sin(Math.PI * p);
        }
        return 1;
      };
      BaseAvatar.rigScalers.add(this.scaler);
    }
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new SugarAvatar(this.api.scene, (c) => this.api.color(owner, c));
  }

  private ensureAvatars(): void {
    if (this.isSugar('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isSugar('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isSugar('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isSugar('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
      if (!av) continue;
      const f = this.fighter(owner);
      const s = this.side(owner);
      if (av instanceof SugarAvatar) {
        av.grit = this.maxGrit(owner);
        av.rush = s.rush;
        av.firing = !!s.unc;
        av.spin = s.spin ? 1 : 0;
      }
      const ang = s.dunk ? s.dunk.ang : this.aimAngle(owner);
      av.setFacing(ang);
      av.setMastered(false);
      if (s.dunk?.phase === 'wind') av.setHold('draw', ang);
      else if (s.charge) av.setHold('charge', ang);
      else if (s.spin) av.setHold('ride');
      else if (s.rebirth) av.setHold('brace', ang);
      else av.setHold(null);
      av.update(delta, f?.x ?? 0, f?.y ?? 0, this.alive(f) ? 1 : 0);
    }
  }

  private anySugar(): boolean { return BOTH.some((o) => this.isSugar(o)); }

  private idle(): boolean {
    if (this.anySugar()) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return !(this.vortices.length || this.lumps.length || this.blasts.length || this.patches.length || this.fx.length
      || this.launched.size || this.slows.size || this.yanks.size || this.husked.size || this.ghosts.size || this.barred.size);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();
    this.installDefiers();
    this.tickRebirth();
    this.applyBodyStates();
    this.tickGrit(dt);
    this.tickSpins();
    this.tickVortices(dt);
    this.tickLumps();
    this.tickDunks(dt);
    this.tickYanks(dt);
    this.tickUnceasing(dt);
    this.tickBlasts();
    this.writeSlows();
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.relabelBars();
    this.statusTray();
    this.draw();
    this.updateAvatars(delta);
  }

  /** The tray: RUSH costs on the cards once reborn. */
  private relabelBars(): void {
    const mode = this.isSugar('player') ? (this.side('player').rush ? 'rush' : 'normal') : '';
    if (mode === this.barsMode) return;
    this.barsMode = mode;
    if (!mode) return;
    const slotOf: Record<string, Slot | 'q'> = {
      [SUGAR_ID.click]: 'click', [SUGAR_ID.e]: 'e', [SUGAR_ID.r]: 'r', [SUGAR_ID.f]: 'f', [SUGAR_ID.q]: 'q',
    };
    this.api.abilityBars.forEach((bar) => {
      const ab = sugarElement.abilities.find((a) => a.id === bar.abilityId);
      if (!ab) return;
      const cost = mode === 'rush' ? `  (${RUSH_COST[slotOf[ab.id]]} RUSH)` : '';
      bar.lbl?.setText(`${ab.displayKey}  ${ab.name}${cost}`);
    });
  }

  private statusTray(): void {
    const s = this.side('player');
    const p = this.api.player;
    const mine = this.isSugar('player');
    const g = mine && !s.rush ? this.maxGrit('player') : 0;
    this.api.setStatusIndicator('sugar-grit', g >= 0.05 ? {
      name: 'Grit', emoji: '⚡', color: SG.spark, count: Math.round(g * 100), suffix: '%',
      description: 'Abilities sitting ready charge up: their next cooldown is shorter (up to 50%).',
    } : null);
    this.api.setStatusIndicator('sugar-unceasing', mine && s.unc ? {
      name: 'Unceasing', emoji: '❌', color: SG.red, until: s.unc.until, count: s.unc.landed.size, suffix: '/4',
      description: 'Land a hit with Brawl, Whirlwind Kick, Sugar Siphon and Dunking Slam to reset every cooldown again.',
    } : null);
    const flying = !!p && this.launched.has(p) && this.isFlying(p);
    this.api.setStatusIndicator('sugar-launched', flying ? {
      name: 'Launched', emoji: '🥊', color: SG.band, until: this.launched.get(p)?.until,
      description: 'Uppercut into the air: you can barely move until you land.',
    } : null);
    const sl = p ? this.slows.get(p) ?? 0 : 0;
    this.api.setStatusIndicator('sugar-siphoned', sl > this.now ? {
      name: 'Siphoned', emoji: '🍬', color: SG.pink, until: sl,
      description: 'Sugar drawn out of you: slowed.',
    } : null);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx, bg = this.bodyGfx, ag = this.airGfx, ug = this.uiGfx;
    if (!gg || !bg || !ag || !ug) return;
    gg.clear(); bg.clear(); ag.clear(); ug.clear();
    const now = this.now;
    const t = this.t;

    for (const p of this.patches) {
      const age = (now - p.born) / PATCH_MS;
      const a = age < 0.1 ? age / 0.1 : age > 0.8 ? (1 - age) / 0.2 : 1;
      drawPatch(gg, this.col(p.owner), p.x, p.y, PATCH_R, p.seed, t, a);
    }
    for (const l of this.lumps) {
      const left = LUMP_MS - (now - l.born);
      const blink = left < 2000 && Math.floor(now / 120) % 2 === 0 ? 0.4 : 1;
      drawLump(gg, this.col(l.owner), l.x, l.y, t + l.born * 0.001, blink);
    }

    // Launched bodies: a shrinking shadow under them, speed lines streaming down.
    for (const [f, l] of this.launched) {
      if (!f.active) continue;
      const p = Phaser.Math.Clamp((now - l.start) / (l.until - l.start), 0, 1);
      const h = Math.sin(Math.PI * p);
      gg.fillStyle(0x000000, 0.35 - h * 0.15);
      gg.fillEllipse(f.x, f.y + 22, 34 * (1 - h * 0.4), 9 * (1 - h * 0.4));
      if (p < 0.5) {
        ag.lineStyle(2, 0xffffff, 0.5 * (1 - p * 2));
        for (let k = -1; k <= 1; k++) ag.lineBetween(f.x + k * 9, f.y + 26, f.x + k * 9, f.y + 40 + h * 10);
      }
    }

    for (const v of this.vortices) drawVortex(bg, this.col(v.owner), v.x, v.y, VORTEX_R * (1 + v.charge * 0.5), v.t);

    for (const b of this.blasts) {
      const p = Phaser.Math.Clamp((now - b.born) / BLAST_FLIGHT, 0, 1);
      const x = b.x0 + (b.x - b.x0) * p;
      const y = b.y0 + (b.y - b.y0) * p - Math.sin(Math.PI * p) * 90;
      const pp = Math.max(0, p - 0.08);
      const tx = b.x0 + (b.x - b.x0) * pp;
      const ty = b.y0 + (b.y - b.y0) * pp - Math.sin(Math.PI * pp) * 90;
      drawBlast(ag, this.col(b.owner), x, y, tx, ty);
      // Where it will land.
      gg.lineStyle(1.5, this.col(b.owner)(SG.pink), 0.5 * p);
      gg.strokeCircle(b.x, b.y, BLAST_HIT_R * (1.4 - p * 0.4));
    }

    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!this.isSugar(owner) || !f?.active) continue;
      const col = this.col(owner);
      // Siphon held: a sugar vortex spinning up in the hands, a dashed aim line out to its reach.
      if (s.charge) {
        const c = this.chargeOf(owner);
        const ang = this.aimAngle(owner);
        drawVortex(bg, col, f.x + Math.cos(ang) * 22, f.y + Math.sin(ang) * 22, 6 + c * 10, t * 1.5, 0.9);
        if (owner === 'player') {
          const reach = VORTEX_RANGE + (VORTEX_RANGE_MAX - VORTEX_RANGE) * c;
          ug.lineStyle(1.5, col(SG.pink), 0.4);
          for (let d = 30; d < reach; d += 18) {
            ug.lineBetween(f.x + Math.cos(ang) * d, f.y + Math.sin(ang) * d, f.x + Math.cos(ang) * (d + 8), f.y + Math.sin(ang) * (d + 8));
          }
          ug.strokeCircle(f.x + Math.cos(ang) * reach, f.y + Math.sin(ang) * reach, BLAST_R_MIN + (BLAST_R_MAX - BLAST_R_MIN) * c);
        }
      }
      // Dunk wind-up: a ring filling round him and a lane where he will dash.
      if (s.dunk?.phase === 'wind') {
        const p = Phaser.Math.Clamp((now - s.dunk.start) / WIND_MS, 0, 1);
        ug.lineStyle(3, col(SG.band), 0.85);
        ug.beginPath();
        ug.arc(f.x, f.y, 28, -Math.PI / 2, -Math.PI / 2 + TAU * p, false);
        ug.strokePath();
        const a = s.dunk.ang;
        gg.fillStyle(col(SG.band), 0.12 + p * 0.12);
        const nx = -Math.sin(a) * GRAB_R, ny = Math.cos(a) * GRAB_R;
        const ex = f.x + Math.cos(a) * DASH_DIST, ey = f.y + Math.sin(a) * DASH_DIST;
        gg.fillTriangle(f.x + nx, f.y + ny, f.x - nx, f.y - ny, ex + nx, ey + ny);
        gg.fillTriangle(f.x - nx, f.y - ny, ex - nx, ey - ny, ex + nx, ey + ny);
      }
      if (s.dunk?.phase === 'dash') {
        ag.lineStyle(6, col(SG.band), 0.35);
        ag.lineBetween(f.x - s.dunk.vx * 0.08, f.y - s.dunk.vy * 0.08, f.x, f.y);
      }
      // Whirlwind: a pink kick-ring at its reach.
      if (s.spin) {
        const a = t * 22;
        gg.lineStyle(2, col(SG.pink), 0.35);
        gg.strokeCircle(f.x, f.y, SPIN_R);
        ag.lineStyle(3, col(SG.pink), 0.5);
        ag.beginPath();
        ag.arc(f.x, f.y, SPIN_R - 6, a + Math.PI, a + Math.PI + 1.4, false);
        ag.strokePath();
      }
      // The red X of Unceasing.
      const xp = (now - s.xAt) / X_MS;
      if (xp >= 0 && xp < 1) drawRedX(ag, f.x, f.y, xp);
      // The rebirth: red lightning everywhere, a darkening screen.
      if (s.rebirth) this.drawRebirth(ug, ag, owner, f, (now - s.rebirth.start) / REBIRTH_MS);
    }

    for (const e of this.fx) {
      const p = (now - e.born) / e.ms;
      const a = 1 - p;
      const col = this.col(e.owner);
      switch (e.kind) {
        case 'impact': {
          ag.fillStyle(0xffffff, 0.9 * a);
          ag.fillCircle(e.x, e.y, e.r * 0.35 * (1 + p));
          ag.lineStyle(2.5, col(SG.pink), a);
          for (let k = 0; k < 6; k++) {
            const ang = e.ang + k * (TAU / 6);
            const r0 = e.r * 0.4 * (1 + p), r1 = e.r * (1 + p * 0.6);
            ag.lineBetween(e.x + Math.cos(ang) * r0, e.y + Math.sin(ang) * r0, e.x + Math.cos(ang) * r1, e.y + Math.sin(ang) * r1);
          }
          break;
        }
        case 'upper': {
          ag.fillStyle(col(SG.pink), 0.5 * a);
          ag.fillTriangle(e.x - 12, e.y + 10, e.x + 12, e.y + 10, e.x, e.y - 60 * (0.5 + p));
          ag.fillStyle(0xffffff, 0.8 * a);
          ag.fillTriangle(e.x - 5, e.y + 6, e.x + 5, e.y + 6, e.x, e.y - 46 * (0.5 + p));
          break;
        }
        case 'ring': {
          bg.fillStyle(col(SG.pink), 0.2 * a);
          bg.fillCircle(e.x, e.y, e.r * (0.6 + p * 0.4));
          bg.lineStyle(3, 0xffffff, 0.8 * a);
          bg.strokeCircle(e.x, e.y, e.r * (0.6 + p * 0.4));
          for (let k = 0; k < 10; k++) {
            const ang = k * (TAU / 10) + e.born;
            const d = e.r * (0.3 + p * 0.8);
            bg.fillStyle(0xffffff, a);
            bg.fillRect(e.x + Math.cos(ang) * d - 1.5, e.y + Math.sin(ang) * d - 1.5, 3, 3);
          }
          break;
        }
        case 'slam': {
          gg.fillStyle(0x2a1a10, 0.4 * a);
          gg.fillEllipse(e.x, e.y + 8, e.r * 1.6, e.r * 0.9);
          gg.lineStyle(2, 0x1a0f08, 0.8 * a);
          for (let k = 0; k < 7; k++) {
            const ang = k * (TAU / 7) + 0.3;
            gg.lineBetween(e.x, e.y + 8, e.x + Math.cos(ang) * e.r * 0.8, e.y + 8 + Math.sin(ang) * e.r * 0.45);
          }
          ag.lineStyle(4, col(SG.band), a);
          ag.strokeEllipse(e.x, e.y + 8, e.r * 2 * (0.5 + p), e.r * (0.5 + p));
          break;
        }
        case 'burst': {
          for (let k = 0; k < 8; k++) {
            const ang = k * (TAU / 8);
            ag.fillStyle(rainbow(k / 8 + t * 0.5), a);
            ag.fillCircle(e.x + Math.cos(ang) * e.r * p, e.y + Math.sin(ang) * e.r * p, 3 * a + 1);
          }
          ag.lineStyle(2, 0xffffff, 0.7 * a);
          ag.strokeCircle(e.x, e.y, e.r * p);
          break;
        }
      }
    }
  }

  private drawRebirth(ug: Phaser.GameObjects.Graphics, ag: Phaser.GameObjects.Graphics, owner: Owner, f: Fighter, p: number): void {
    const fade = p < 0.15 ? p / 0.15 : p > 0.75 ? (1 - p) / 0.25 : 1;
    if (owner === 'player' || !this.online) {
      ug.fillStyle(0x200000, 0.35 * fade);
      ug.fillRect(0, 0, this.api.width, this.api.height);
    }
    // A red heart of light on the body.
    ag.fillStyle(SG.red, 0.25 * fade);
    ag.fillCircle(f.x, f.y, 40 + Math.sin(this.t * 30) * 4);
    ag.fillStyle(SG.redLit, 0.35 * fade);
    ag.fillCircle(f.x, f.y, 22);
    // Crackling bolts out of the body.
    const n = 7;
    for (let k = 0; k < n; k++) {
      if (Math.random() < 0.35) continue;
      const a = Math.random() * TAU;
      const r = 40 + Math.random() * 70 * (0.4 + p);
      const ex = f.x + Math.cos(a) * r, ey = f.y + Math.sin(a) * r;
      drawBolt(ag, f.x, f.y, ex, ey, SG.red, 4, 0.35 * fade, 10);
      drawBolt(ag, f.x, f.y, ex, ey, SG.red, 2, 0.95 * fade, 10);
      drawBolt(ag, f.x, f.y, ex, ey, 0xffffff, 0.8, 0.8 * fade, 6);
    }
    // Strikes from the sky early on.
    if (p < 0.4 && Math.random() < 0.5) {
      const sx = f.x + (Math.random() - 0.5) * 60;
      drawBolt(ag, sx, f.y - 260, f.x, f.y, SG.red, 3, 0.9 * fade, 16);
      drawBolt(ag, sx, f.y - 260, f.x, f.y, 0xffffff, 1, 0.9 * fade, 12);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isSugar('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const s = this.side('player');
    if (s.rebirth) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;

    if (pointer.leftButtonDown() && !s.charge && this.clickReady('player')) p.castAbility(SUGAR_ID.click, ctx());

    if (just(eKey)) {
      if (this.eReady('player')) p.castAbility(SUGAR_ID.e, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
    // Siphon: hold R to charge, release to throw.
    const rDown = rKey.isDown;
    if (rDown && !s.rWasDown) {
      if (this.rReady('player')) this.startCharge('player');
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
    if (!rDown && s.rWasDown && s.charge) {
      this.releaseCharge('player');
      if (!p.castAbility(SUGAR_ID.r, ctx())) s.pendingCharge = 0;
    }
    s.rWasDown = rDown;

    if (just(fKey)) {
      if (this.fReady('player')) p.castAbility(SUGAR_ID.f, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
    if (just(qKey)) {
      if (this.qReady('player')) { this.prepQ('player'); p.castAbility(SUGAR_ID.q, ctx()); }
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
  }

  private speedMult(who: Owner): number {
    const f = this.fighter(who);
    if (!this.alive(f)) return 1;
    let m = this.victimMult(f);
    if (this.isSugar(who)) {
      const s = this.side(who);
      if (s.spin) m *= SPIN_SPEED;
      if (s.charge) m *= CHARGE_SPEED;
      if (s.dunk?.phase === 'wind') m *= WIND_SPEED;
      if (s.unc && this.inPatch(who)) m *= PATCH_SPEED;
    }
    return m;
  }

  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  /** Who is carrying `f` in a dunk right now, if anyone. */
  private carrier(f: Fighter): Dunk | null {
    for (const o of BOTH) {
      const d = this.side(o).dunk;
      if (d?.phase === 'dash' && d.grabbed === f) return d;
    }
    return null;
  }

  playerVelocity(_speed: number): { vx: number; vy: number } | null {
    const p = this.api.player;
    if (!this.alive(p)) return null;
    const y = this.yanks.get(p);
    if (y) return { vx: y.vx, vy: y.vy };
    if (this.carrier(p)) return { vx: 0, vy: 0 };
    if (!this.isSugar('player')) return null;
    const s = this.side('player');
    if (s.rebirth) return { vx: 0, vy: 0 };
    if (s.dunk?.phase === 'dash') return { vx: s.dunk.vx, vy: s.dunk.vy };
    return null;
  }

  isPlayerControlLost(): boolean {
    const p = this.api.player;
    if (!p) return false;
    if (this.yanks.has(p) || this.carrier(p)) return true;
    return this.isSugar('player') && !!this.side('player').rebirth;
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    if (!n || !this.owns(n)) return false;
    if (this.yanks.has(n) || this.carrier(n)) return true;
    if (!this.isSugar('npc')) return false;
    const s = this.side('npc');
    return !!s.rebirth || s.dunk?.phase === 'dash';
  }

  /** Whirlwind Kick knocks back any projectile that reaches the spinning body. */
  blocksProjectile(proj: Projectile): boolean {
    if (!proj.active || proj.isHeal) return false;
    const holder: Owner = proj.isFromPlayer ? 'npc' : 'player';
    if (!this.isSugar(holder) || !this.side(holder).spin) return false;
    const f = this.fighter(holder);
    if (!this.alive(f) || Math.hypot(proj.x - f.x, proj.y - f.y) > SPIN_R) return false;
    const body = proj.body as Phaser.Physics.Arcade.Body | null;
    const vx = body?.velocity.x ?? 0, vy = body?.velocity.y ?? 0;
    proj.setActive(false).setVisible(false);
    body?.stop();
    this.addFx('impact', holder, proj.x, proj.y, { r: 16, ms: 200 });
    this.sfx(holder, 'clang', proj.x, 1.3, 0.5);
    // Only the machine that owns the spinning body sends a shot back (the other copy is a picture).
    if (this.simulates(holder) && (vx || vy)) {
      const back = new Projectile(this.api.scene, proj.x, proj.y, proj.texture.key, proj.damage, holder === 'player');
      this.api.projectiles.add(back);
      back.launch(-vx, -vy);
      back.setRotation(Math.atan2(-vy, -vx));
    }
    return true;
  }

  cancelCharges(f: Fighter): string[] {
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f) continue;
      const s = this.side(owner);
      const out: string[] = [];
      if (s.charge) { s.charge = null; this.spend(owner, 'r', R_CD); out.push('Sugar Siphon'); }
      if (s.dunk?.phase === 'wind') { s.dunk = null; out.push('Dunking Slam'); }
      return out;
    }
    return [];
  }

  getBarRatio(abilityId: string, time: number): number | null {
    if (!this.isSugar('player')) return null;
    const s = this.side('player');
    const hp = this.api.player?.hp ?? 0;
    const r = (k: Slot): number => {
      if (s.rush) return time >= s.readyAt[k] && hp > RUSH_COST[k] ? 1 : 0;
      return Phaser.Math.Clamp(1 - (s.readyAt[k] - time) / s.cdLen[k], 0, 1);
    };
    switch (abilityId) {
      case SUGAR_ID.click: return r('click');
      case SUGAR_ID.e: return s.spin ? Math.max(0, s.spin.until - time) / SPIN_MS : r('e');
      case SUGAR_ID.r: return s.charge ? this.chargeOf('player') : r('r');
      case SUGAR_ID.f: return s.dunk?.phase === 'wind' ? Phaser.Math.Clamp((time - s.dunk.start) / WIND_MS, 0, 1) : r('f');
      case SUGAR_ID.q:
        if (s.unc) return Math.max(0, s.unc.until - time) / (UNC_MS + UNC_EXTEND * s.unc.resets);
        if (s.rush) return hp > RUSH_COST.q ? 1 : 0;
        return null;
    }
    return null;
  }

  /** Online pseudo-casts, all `sgr-`. They describe the sender's Sugar (our npc) or our own body. */
  replayNet(id: string): boolean {
    if (!id.startsWith('sgr-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const s = this.side('npc');
    const me = this.api.player;
    switch (head) {
      case 'sgr-rb':
        if (!s.used) this.reborn('npc');
        break;
      case 'sgr-up':
        if (this.alive(me)) this.launch('npc', me, false);
        break;
      case 'sgr-sl':
        if (this.alive(me)) this.slow('npc', me, n(0), false);
        break;
      case 'sgr-gr': {
        if (!this.alive(me)) break;
        const ms = Math.max(60, n(2));
        const x = this.mx(n(0)), y = n(1);
        this.yanks.set(me, { vx: (x - me.x) / (ms / 1000), vy: (y - me.y) / (ms / 1000), until: this.now + ms });
        break;
      }
      case 'sgr-ch':
        s.charge = { start: this.now };
        break;
      case 'sgr-rc':
        s.charge = null;
        s.pendingCharge = Phaser.Math.Clamp(n(0), 0, 1);
        break;
      case 'sgr-vh': {
        // The vortex struck: end our copy of it there.
        const x = this.mx(n(0)), y = n(1);
        const i = this.vortices.findIndex((v) => v.owner === 'npc');
        if (i >= 0) this.vortices.splice(i, 1);
        this.addFx('impact', 'npc', x, y, { r: 20, ms: 260 });
        this.explode('npc', x, y, Phaser.Math.Clamp(n(2), 0, 1), true);
        break;
      }
      case 'sgr-fd':
        if (s.dunk) this.startDash('npc', n(0));
        break;
      case 'sgr-sm':
        s.dunk = null;
        s.forceUpper = true;
        this.slamFx('npc', this.mx(n(0)), n(1));
        break;
      case 'sgr-x':
        if (s.unc) { s.unc.landed.clear(); s.unc.resets++; s.unc.until += UNC_EXTEND; }
        this.resetSlots('npc');
        this.flashX('npc');
        break;
      case 'sgr-pt':
        this.fireBlast('npc', this.mx(n(0)), n(1));
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every check kit-side:
  //   Uppercut → Whirlwind Kick: a launched target is "flying", and the kick hurts flying bodies
  //     more, so the bot spins while its target is in the air and in reach (`npcLaunchedInReach`).
  //   Dunking Slam → uppercut: a landed slam makes the next click an uppercut; the bot is in fist
  //     range after the slam and its click rotation spends it, which launches into the kick above.
  //   Sugar Siphon → lump → Whirlwind Kick: after a siphon hit it walks onto its own lump while the
  //     kick is cooling (`npcLumpSpot`), getting the kick straight back.
  //   Whirlwind Kick reflects: it spins when an enemy shot is about to reach it (`npcShotIncoming`).
  //   Grit: it holds Siphon and Slam back until they would land, so they bank grit meanwhile.
  //   Unceasing: it ults when most of its kit is cooling (`npcResetValue`), then works through the
  //     slots it has not landed yet (`npcUnlanded`) and fights from inside its own sugar (`npcPatchSpot`).
  //   RUSH: reborn, it keeps a reserve on the bar before spending (costs are health).

  npcLaunchedInReach(target: Fighter): boolean {
    const f = this.fighter('npc');
    return this.isFlying(target) && Math.hypot(target.x - f.x, target.y - f.y) < SPIN_R + this.bodyR(target);
  }

  npcLumpSpot(): Pt | null {
    const f = this.fighter('npc');
    let best: Lump | null = null;
    let bd = 360;
    for (const l of this.lumps) {
      if (l.owner !== 'npc') continue;
      const d = Math.hypot(l.x - f.x, l.y - f.y);
      if (d < bd) { bd = d; best = l; }
    }
    return best ? { x: best.x, y: best.y } : null;
  }

  npcShotIncoming(): boolean {
    const f = this.fighter('npc');
    for (const obj of this.api.projectiles.getChildren()) {
      const p = obj as Projectile;
      if (!p.active || !p.isFromPlayer || p.isHeal) continue;
      const b = p.body as Phaser.Physics.Arcade.Body | null;
      if (!b) continue;
      const d = Math.hypot(p.x - f.x, p.y - f.y);
      if (d > 140) continue;
      if ((f.x - p.x) * b.velocity.x + (f.y - p.y) * b.velocity.y > 0) return true;
    }
    return false;
  }

  npcResetValue(): number {
    const s = this.side('npc');
    return GRIT_SLOTS.filter((k) => this.now < s.readyAt[k]).length;
  }

  npcUnlanded(): Slot[] {
    const u = this.side('npc').unc;
    return u ? ALL_SLOTS.filter((k) => !u.landed.has(k)) : [];
  }

  npcPatchSpot(): Pt | null {
    const f = this.fighter('npc');
    if (this.inPatch('npc')) return null;
    let best: Patch | null = null;
    let bd = 200;
    for (const p of this.patches) {
      if (p.owner !== 'npc') continue;
      const d = Math.hypot(p.x - f.x, p.y - f.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best ? { x: best.x, y: best.y } : null;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc');
    const tgt = b.target;
    if (s.rebirth || s.dunk?.phase === 'dash') return null;
    if (s.dunk) { b.moveToward(tgt.x, tgt.y, 120); return null; }
    const reserve = (k: Slot | 'q'): boolean => !s.rush || b.self.hp > RUSH_COST[k] + 30;

    if (s.charge) {
      // Charge just enough to reach the target, then throw.
      const want = Phaser.Math.Clamp((b.dist - VORTEX_RANGE + 30) / (VORTEX_RANGE_MAX - VORTEX_RANGE), 0, 1);
      if (this.chargeOf('npc') >= want || b.dist < 120) {
        this.releaseCharge('npc');
        const c = cast(SUGAR_ID.r, b.aimX, b.aimY);
        if (!c) s.pendingCharge = 0;
        return c;
      }
      return null;
    }

    if (!b.skipSpecials) {
      const unl = this.npcUnlanded();
      if (this.qReady('npc') && reserve('q') && b.dist < 280 && (this.npcResetValue() >= 2 || (s.rush && b.hpRatio < 0.5))) {
        this.prepQ('npc');
        const c = cast(SUGAR_ID.q); if (c) return c;
      }
      if (this.eReady('npc') && reserve('e')) {
        const inReach = b.dist < SPIN_R + 20;
        if (this.npcLaunchedInReach(tgt) || this.npcShotIncoming() || (inReach && (unl.includes('e') || s.unc))) {
          const c = cast(SUGAR_ID.e); if (c) return c;
        }
      }
      if (this.fReady('npc') && reserve('f') && b.dist > 90 && b.dist < DASH_DIST - 20 && !this.isFlying(tgt)
        && (this.speedMult('npc') < 1.01 || unl.includes('f'))) {
        const c = cast(SUGAR_ID.f, tgt.x, tgt.y); if (c) return c;
      }
      if (this.rReady('npc') && reserve('r') && b.dist > 150 && b.dist < VORTEX_RANGE_MAX + 40) {
        this.startCharge('npc');
        b.stop();
        return null;
      }
    }

    const lump = !this.eReady('npc') ? this.npcLumpSpot() : null;
    const patch = s.unc ? this.npcPatchSpot() : null;
    if (lump) b.moveToward(lump.x, lump.y, 4);
    else if (patch && b.dist > 140) b.moveToward(patch.x, patch.y, 10);
    else b.moveToward(tgt.x, tgt.y, 34);

    if (b.dist < PUNCH_RANGE + this.bodyR(tgt) + 14 && this.clickReady('npc') && reserve('click')) {
      return cast(SUGAR_ID.click, tgt.x, tgt.y);
    }
    return null;
  }
}
