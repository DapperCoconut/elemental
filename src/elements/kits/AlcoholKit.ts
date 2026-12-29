import type { AbilityCharges } from '../../data/AbilityTags';
import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  AlcoholAvatar, AlcoholColorFn,
  drawDrunkMeter, drawDrunkPip, drawDrunkScreen, drawLandingMark, drawLob, drawPoisonClock,
  drawPuddle, drawSplash, drawTipsy, drawWhip, drawWineGlass,
} from './AlcoholVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const ALCOHOL_ELEMENT_ID = 'alcohol';
export const ALCOHOL_ID = {
  flask: 'alcohol-flask',
  molotov: 'alcohol-molotov',
  brewery: 'alcohol-brewery',
  rage: 'alcohol-rage',
  toast: 'alcohol-toast',
};

// ── High on Life (passive) ────────────────────────────────────────────────────
export const DRUNK_MAX = 100;
/** Drunkenness drains on its own this fast, for everyone. */
const DRUNK_DECAY_PER_S = 4;
/** The Alcohol user's damage reduction at full drunkenness, plain / brewing. */
const DR_PLAIN = 0.25;
const DR_BREWING = 0.45;
const DR_RAGE = 0.2;
const DR_CAP = 0.6;
/** Husks have no cursor: their shots go up to this many degrees wide at full drunkenness. */
const HUSK_AIM_DEG = 22;
/** Stumbling: a sideways sway (px/s at full) and, past halfway, lurches. */
const SWAY_PX_S = 46;
const LURCH_FROM = 0.5;
const LURCH_PX = 46;
const LURCH_MS = 260;
const DRUNK_SYNC_MS = 300;

// ── Flask (Click) ─────────────────────────────────────────────────────────────
const FLASK_RANGE = 460;
const FLASK_MIN_MS = 380;
const FLASK_MS_PER_PX = 0.8;
const FLASK_R = 58;
const FLASK_DMG = 11;
const FLASK_DRUNK = 14;
/** The thrower caught in his own splash: drunker, never hurt. */
const FLASK_SELF_DRUNK = 10;
const PUDDLE_R = 34;
const PUDDLE_MS = 6500;
const PUDDLE_FADE_MS = 900;
const PUDDLE_DRUNK_PER_S = 10;
const MAX_PUDDLES = 24;

// ── Molotov (E) ───────────────────────────────────────────────────────────────
const MOLOTOV_CHARGES = 2;
const MOLOTOV_RECHARGE_MS = 6500;
const MOLOTOV_RANGE = 520;
const MOLOTOV_MIN_MS = 480;
const MOLOTOV_MS_PER_PX = 0.8;
const MOLOTOV_R = 105;
const MOLOTOV_DMG = 8;
const MOLOTOV_DRUNK = 22;
const FIRE_MS = 5000;
/** Puddles a burning one touches catch this long after. */
const SPREAD_MS = 260;
const BURN_TICK_MS = 250;
const BURN_PER_TICK = 3;

// ── Drunken Rage (F) ──────────────────────────────────────────────────────────
const RAGE_MIN_DRUNK = 15;
const RAGE_DRAIN_PER_S = 15;
const RAGE_SPEED = 1.4;
const WHIP_RANGE = 150;
const WHIP_HALF_W = 20;
const WHIP_DMG = 13;
const WHIP_DRUNK = 6;
const WHIP_MS = 260;
/** The whip comes round faster than a flask: the flask's cooldown is cut back to this. */
const WHIP_COOLDOWN_MS = 380;

// ── Auto-brewery (R) ──────────────────────────────────────────────────────────
const BREW_PER_S = 9;

// ── Till Death Do We Drink (Q) ────────────────────────────────────────────────
const TOAST_HP = 100;
const TOAST_MS = 12000;
const TOAST_GLASS_MS = 900;

// Focuses
/** Flambé: another Molotov, longer fires, and a puddle flares as it catches. */
const FLAMBE_CHARGES = 3;
const FLAMBE_FIRE_MS = 8000;
const FLAMBE_FLARE = 10;
const FLAMBE_FLARE_GAP_MS = 500;
const FLAMBE_FLASK_DMG = 7;
const FLAMBE_BREW = 5;
/** Bender: a longer whip that pours some of the fight back in. */
const BENDER_RANGE = 200;
const BENDER_HALF_W = 28;
const BENDER_SIP = 4;
const BENDER_CHARGES = 1;
const BENDER_FLASK_DMG = 8;
/** Open Bar: big lasting puddles, and flasks that hit the drunk harder. */
const BAR_PUDDLE = 1.4;
const BAR_PUDDLE_MS = 10000;
const BAR_WHIP_DMG = 8;
const BAR_DR = 0.5;

interface Lob {
  owner: Owner; molotov: boolean;
  sx: number; sy: number; tx: number; ty: number; born: number; ms: number; h: number; spin: number;
}

interface Puddle {
  owner: Owner; x: number; y: number; r: number; born: number; until: number; seed: number;
  /** When it caught fire (0 = not burning); `igniteAt` when it will. */
  burnAt: number; igniteAt: number;
}

interface Fx { kind: 'splash' | 'fire' | 'whip'; x: number; y: number; r: number; ang: number; born: number; ms: number; seed: number }

interface Toast { foe: Fighter; until: number; born: number }

interface Side {
  /** −1 until the first frame fills it: the cap depends on the focus. */
  charges: number;
  rechargeAt: number;
  brewing: boolean;
  raging: boolean;
  lobs: Lob[];
  fx: Fx[];
  toast: Toast | null;
  flash: number;
  syncAt: number;
  synced: number;
}

const makeSide = (): Side => ({
  charges: -1, rechargeAt: 0, brewing: false, raging: false,
  lobs: [], fx: [], toast: null, flash: 0, syncAt: 0, synced: -1,
});

/** Phaser's camera carries its rotation at runtime; the typings only expose the setter. */
const camRotation = (cam: Phaser.Cameras.Scene2D.Camera): number => (cam as unknown as { rotation: number }).rotation ?? 0;

interface Stumble { seed: number; lurchAt: number; lurch: { dx: number; dy: number; born: number; done: number } | null }

/**
 * Alcohol — a purple Greek god of wine. See `src/elements/alcohol.ts` for the keys.
 *
 * - **Drunkenness** (`Fighter.drunkenness`, 0…100) is for everyone: flasks, Molotovs and puddles
 *   give it, the Alcohol user's own splash and Auto-brewery give it to him. It drains 4/s. It scatters
 *   aim (`ArenaScene.scatterAim`; husks via `aimOffsetBonusDeg`), makes the body sway and, past
 *   halfway, lurch, and swims the local player's screen (overlay, then a tilting, breathing camera).
 * - **High on Life** — the Alcohol user takes up to 25% less damage drunk (45% brewing, +20% raging),
 *   through `Fighter.alcoholIncomingMult`.
 * - **Flask** — a lob that lands at the cursor and bursts: damage + drunkenness, a puddle left behind.
 *   Puddles make whoever stands in them drunker (the thrower too). In Drunken Rage the click is a
 *   flask whip instead: a quick mid-range lash.
 * - **Molotov** — two charges. A big drunk splash and burning puddles; fire spreads to every alcohol
 *   puddle it touches and burns the thrower's foes standing in it.
 * - **Auto-brewery** — toggle: +9 drunkenness a second and the stronger damage reduction.
 * - **Drunken Rage** — needs 15 drunkenness. Drains 15/s (brewing slows that), ends dry. Faster, tougher.
 * - **Till Death Do We Drink** — both drinkers to 100 HP (and held there); in 12s the Alcohol user drops
 *   dead, so he loses unless he wins first. Invasion: the nearest husk drinks, and dies when the clock
 *   runs out; the Alcohol user is left on 1 HP.
 *
 * Online the owner's sim decides every hit, drunk and fire. `alc-d:n` keeps the Alcohol user's own
 * drunkenness honest on the other machine (his damage reduction is computed there, on the replica);
 * `alc-q` tells the victim's machine to drop its own fighter to 100 and start the clock.
 */
/** The extra the kit takes from the arena: where the drunk meter sits, under the top health bar. */
export interface AlcoholExtras { stripTop: () => number }

export class AlcoholKit implements KitModule {
  readonly id = ALCOHOL_ELEMENT_ID;
  private api: KitArenaApi & AlcoholExtras;
  private readonly pcol: AlcoholColorFn;
  private readonly ncol: AlcoholColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;
  private screenGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private puddles: Puddle[] = [];
  private flaredAt = new Map<Fighter, number>();
  private stumbles = new Map<Fighter, Stumble>();
  private burnTickAt = 0;
  private screenShown = 0;
  private camRot = 0;
  private camZoomF = 1;
  private camRef: Phaser.Cameras.Scene2D.Camera | null = null;
  private t = 0;

  constructor(api: KitArenaApi & AlcoholExtras) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): AlcoholColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private focus(owner: Owner, name: 'flambe' | 'bender' | 'openbar'): boolean {
    return this.api.hasFocus(owner, `alcohol-${name}`);
  }
  private maxCharges(owner: Owner): number {
    return this.focus(owner, 'flambe') ? FLAMBE_CHARGES : this.focus(owner, 'bender') ? BENDER_CHARGES : MOLOTOV_CHARGES;
  }
  private fireMs(owner: Owner): number { return this.focus(owner, 'flambe') ? FLAMBE_FIRE_MS : FIRE_MS; }
  private whipRange(owner: Owner): number { return this.focus(owner, 'bender') ? BENDER_RANGE : WHIP_RANGE; }
  private flaskDmg(owner: Owner, t: Fighter): number {
    if (this.focus(owner, 'flambe')) return FLAMBE_FLASK_DMG;
    if (this.focus(owner, 'bender')) return BENDER_FLASK_DMG;
    return FLASK_DMG * (this.focus(owner, 'openbar') ? 1 + t.drunkenness / DRUNK_MAX : 1);
  }

  private isAlcohol(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === ALCOHOL_ELEMENT_ID : this.api.npcElementId === ALCOHOL_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent or co-op ally is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private clampIn(x: number, y: number, pad: number): { x: number; y: number } {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private flare(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof AlcoholAvatar) av.flare = 1;
  }

  /** Make a body drunker (only on the sim that decides `owner`'s hits). */
  private intoxicate(owner: Owner, f: Fighter, amount: number): void {
    if (!this.simulates(owner) || !this.alive(f) || amount <= 0) return;
    f.drunkenness = Math.min(DRUNK_MAX, f.drunkenness + amount);
  }

  private hit(owner: Owner, t: Fighter, dmg: number, x: number, y: number, dot = false): void {
    if (!this.simulates(owner) || dmg <= 0) return;
    t.takeDamage(Math.round(dmg), { source: this.fighter(owner), sourceX: x, sourceY: y, dot });
  }

  isRaging(owner: Owner): boolean { return this.side(owner).raging; }
  isBrewing(owner: Owner): boolean { return this.side(owner).brewing; }
  chargesOf(owner: Owner): number { return this.side(owner).charges; }

  // ── Puddles ────────────────────────────────────────────────────────────────

  private addPuddle(owner: Owner, x: number, y: number, r: number, burning: boolean): void {
    const p = this.clampIn(x, y, 8);
    const now = this.now;
    const mine = this.puddles.filter((q) => q.owner === owner);
    if (mine.length >= MAX_PUDDLES) this.puddles.splice(this.puddles.indexOf(mine[0]), 1);
    this.puddles.push({
      owner, x: p.x, y: p.y, r: splashOf(this.fighter(owner), r), born: now, seed: Math.random() * 10,
      until: now + (burning ? this.fireMs(owner) : this.focus(owner, 'openbar') ? BAR_PUDDLE_MS : PUDDLE_MS), burnAt: burning ? now : 0, igniteAt: 0,
    });
  }

  private puddleFade(p: Puddle): number {
    const now = this.now;
    return Math.max(0, Math.min(1, (now - p.born) / 200, (p.until - now) / PUDDLE_FADE_MS));
  }

  private inPuddle(p: Puddle, f: Fighter): boolean {
    const dx = f.x - p.x;
    const dy = (f.y - p.y) / 0.62;
    return Math.hypot(dx, dy) < p.r + this.bodyR(f) * 0.4;
  }

  private ignite(p: Puddle): void {
    if (p.burnAt) return;
    const now = this.now;
    p.burnAt = now;
    p.igniteAt = 0;
    p.until = now + this.fireMs(p.owner) * 0.8;
    if (this.focus(p.owner, 'flambe')) this.flash(p);
    this.sfx(p.owner, 'flame-burst', p.x, 1.2, 0.25);
  }

  /** Flambé: the burst of flame as a puddle catches. Once a body per half second, however many go up. */
  private flash(p: Puddle): void {
    const now = this.now;
    this.side(p.owner).fx.push({ kind: 'fire', x: p.x, y: p.y, r: p.r, ang: 0, born: now, ms: 420, seed: p.seed });
    if (!this.simulates(p.owner)) return;
    for (const t of this.targetsOf(p.owner)) {
      if (!this.inPuddle(p, t) || now < (this.flaredAt.get(t) ?? 0)) continue;
      this.flaredAt.set(t, now + FLAMBE_FLARE_GAP_MS);
      this.hit(p.owner, t, FLAMBE_FLARE, p.x, p.y);
    }
  }

  private tickPuddles(dt: number): void {
    const now = this.now;
    // Fire spreads to every puddle (anyone's) a burning one touches.
    for (const p of this.puddles) {
      if (p.igniteAt && now >= p.igniteAt) this.ignite(p);
    }
    for (const b of this.puddles) {
      if (!b.burnAt) continue;
      for (const o of this.puddles) {
        if (o.burnAt || o.igniteAt) continue;
        if (Math.hypot(o.x - b.x, (o.y - b.y) / 0.62) < b.r + o.r) o.igniteAt = now + SPREAD_MS;
      }
    }
    // Standing in alcohol makes you drunk — the thrower included.
    for (const p of this.puddles) {
      if (this.puddleFade(p) < 0.4) continue;
      const owner = p.owner;
      const who = [...this.targetsOf(owner)];
      if (this.isAlcohol(owner) && this.alive(this.fighter(owner))) who.push(this.fighter(owner));
      for (const f of who) if (this.inPuddle(p, f)) this.intoxicate(owner, f, PUDDLE_DRUNK_PER_S * dt);
    }
    // The fire bites the thrower's foes (once a tick, however many puddles they stand in).
    if (now >= this.burnTickAt) {
      this.burnTickAt = now + BURN_TICK_MS;
      for (const owner of BOTH) {
        if (!this.simulates(owner)) continue;
        for (const t of this.targetsOf(owner)) {
          const p = this.puddles.find((q) => q.owner === owner && q.burnAt && this.inPuddle(q, t));
          if (p) this.hit(owner, t, BURN_PER_TICK, p.x, p.y, true);
        }
      }
    }
    this.puddles = this.puddles.filter((p) => now < p.until);
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  private lob(owner: Owner, tx: number, ty: number, molotov: boolean): void {
    const f = this.fighter(owner);
    const range = molotov ? MOLOTOV_RANGE : FLASK_RANGE;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const d = Math.min(range, Math.hypot(tx - f.x, ty - f.y));
    const p = this.clampIn(f.x + Math.cos(ang) * d, f.y + Math.sin(ang) * d, 6);
    this.side(owner).lobs.push({
      owner, molotov, sx: f.x, sy: f.y - 8, tx: p.x, ty: p.y, born: this.now,
      ms: (molotov ? MOLOTOV_MIN_MS : FLASK_MIN_MS) + d * (molotov ? MOLOTOV_MS_PER_PX : FLASK_MS_PER_PX),
      h: 50 + d * 0.2, spin: (Math.random() < 0.5 ? -1 : 1) * (9 + Math.random() * 4),
    });
    this.avatar(owner)?.play('punch', ang);
    this.flare(owner);
    this.sfx(owner, 'whoosh', f.x, molotov ? 1.1 : 1.5, 0.3);
  }

  /** Click: a flask lobbed at the cursor — or, raging, the flask whip. */
  doFlask(owner: Owner, tx: number, ty: number): void {
    if (this.side(owner).raging) { this.whip(owner, tx, ty); return; }
    this.lob(owner, tx, ty, false);
  }

  /** E: a Molotov (the charge was checked at the press; a replay just throws). */
  doMolotov(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    if (s.charges >= this.maxCharges(owner)) s.rechargeAt = this.now + MOLOTOV_RECHARGE_MS;
    s.charges = Math.max(0, s.charges - 1);
    this.lob(owner, tx, ty, true);
    this.sfx(owner, 'status-burn', this.fighter(owner).x, 1.4, 0.3);
  }

  /** R: Auto-brewery on/off. */
  doBrewery(owner: Owner): void {
    const s = this.side(owner);
    s.brewing = !s.brewing;
    this.avatar(owner)?.play('flex');
    this.sfx(owner, s.brewing ? 'bubble' : 'ui-toggle-off', this.fighter(owner).x, s.brewing ? 0.8 : 1.2, 0.4);
  }

  /** F: Drunken Rage. */
  doRage(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (this.simulates(owner) && f.drunkenness < RAGE_MIN_DRUNK) return;
    s.raging = true;
    this.avatar(owner)?.play('flex');
    this.flare(owner);
    this.sfx(owner, 'roar', f.x, 1.2, 0.5);
    this.api.scene.cameras.main.shake(140, 0.004);
  }

  /** Q: the poisoned toast. */
  doToast(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'crystal-chime', f.x, 0.9, 0.6);
    if (!this.simulates(owner)) return; // `alc-q` from the owner starts the clock here
    let foe: Fighter | null = null;
    let bd = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d < bd) { bd = d; foe = t; }
    }
    if (!foe) return;
    this.startToast(owner, foe);
    if (foe === this.api.npc) this.relay(owner, 'alc-q');
  }

  private startToast(owner: Owner, foe: Fighter): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.toast = { foe, born: this.now, until: this.now + TOAST_MS };
    for (const b of [f, foe]) {
      if (!this.alive(b)) continue;
      if (!b.netGhost && b.hp > TOAST_HP) b.hp = TOAST_HP;
    }
    this.sfx(owner, 'potion-drink', f.x, 0.8, 0.6);
  }

  private tickToast(owner: Owner): void {
    const s = this.side(owner);
    const toast = s.toast;
    if (!toast) return;
    const f = this.fighter(owner);
    if (!this.alive(f) || !this.alive(toast.foe)) { s.toast = null; return; }
    // Both held at 100 for as long as the poison works.
    for (const b of [f, toast.foe]) if (!b.netGhost && b.hp > TOAST_HP) b.hp = TOAST_HP;
    if (this.now < toast.until) return;
    s.toast = null;
    if (!this.simulates(owner)) return;
    this.sfx(owner, 'curse-cast', f.x, 1, 0.7);
    if (this.api.isInvasion) {
      // No duel to award: the husk that drank dies, the god is left on his last breath.
      toast.foe.takeDamage(toast.foe.hp + 9999, { trueDamage: true, source: f });
      if (f.hp > 1) f.hp = 1;
      return;
    }
    // A duel: they both drank, and the Alcohol user goes down — the enemy takes the bout.
    toast.foe.drunkenness = DRUNK_MAX;
    f.takeDamage(f.hp + 9999, { trueDamage: true, selfInflicted: true });
  }

  /** Drunken Rage's click: the flask whipped forward along the aim. */
  private whip(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const range = this.whipRange(owner);
    const halfW = this.focus(owner, 'bender') ? BENDER_HALF_W : WHIP_HALF_W;
    s.fx.push({ kind: 'whip', x: f.x, y: f.y, r: range, ang, born: this.now, ms: WHIP_MS, seed: Math.random() * 10 });
    this.avatar(owner)?.play('sweep', ang);
    this.sfx(owner, 'whip', f.x, 1.1, 0.5);
    const cd = f.getCooldownRatio(ALCOHOL_ID.flask);
    if (cd < 1) f.reduceCooldown(ALCOHOL_ID.flask, Math.max(0, 650 - WHIP_COOLDOWN_MS));
    if (!this.simulates(owner)) return;
    const cx = Math.cos(ang);
    const cy = Math.sin(ang);
    let landed = false;
    for (const t of this.targetsOf(owner)) {
      const dx = t.x - f.x;
      const dy = t.y - f.y;
      const along = dx * cx + dy * cy;
      const across = Math.abs(-dx * cy + dy * cx);
      if (along < -10 || along > range + this.bodyR(t) || across > halfW + this.bodyR(t)) continue;
      this.hit(owner, t, this.focus(owner, 'openbar') ? BAR_WHIP_DMG : WHIP_DMG, f.x, f.y);
      this.intoxicate(owner, t, WHIP_DRUNK);
      landed = true;
    }
    if (landed && this.focus(owner, 'bender')) this.intoxicate(owner, f, BENDER_SIP);
  }

  /** A lob lands. */
  private burst(l: Lob): void {
    const owner = l.owner;
    const s = this.side(owner);
    const r = splashOf(this.fighter(owner), l.molotov ? MOLOTOV_R : FLASK_R);
    s.fx.push({ kind: l.molotov ? 'fire' : 'splash', x: l.tx, y: l.ty, r, ang: 0, born: this.now, ms: l.molotov ? 620 : 480, seed: Math.random() * 10 });
    this.sfx(owner, 'crystal-shatter', l.tx, l.molotov ? 0.85 : 1.15, 0.5);
    if (l.molotov) {
      this.sfx(owner, 'flame-burst', l.tx, 0.8, 0.55);
      this.api.scene.cameras.main.shake(120, 0.004);
    } else {
      this.sfx(owner, 'splash', l.tx, 1.2, 0.4);
    }
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - l.tx, t.y - l.ty) > r + this.bodyR(t)) continue;
      this.hit(owner, t, l.molotov ? MOLOTOV_DMG : this.flaskDmg(owner, t), l.tx, l.ty);
      this.intoxicate(owner, t, l.molotov ? MOLOTOV_DRUNK : FLASK_DRUNK);
    }
    // His own flask catches him: drunker, never hurt.
    const me = this.fighter(owner);
    if (!l.molotov && this.isAlcohol(owner) && this.alive(me) && Math.hypot(me.x - l.tx, me.y - l.ty) < r + this.bodyR(me)) {
      this.intoxicate(owner, me, FLASK_SELF_DRUNK);
    }
    if (l.molotov) {
      this.addPuddle(owner, l.tx, l.ty, 44, true);
      for (let i = 0; i < 3; i++) {
        const a = i * (Math.PI * 2 / 3) + Math.random() * 0.6;
        this.addPuddle(owner, l.tx + Math.cos(a) * 48, l.ty + Math.sin(a) * 30, 28, true);
      }
    } else {
      this.addPuddle(owner, l.tx, l.ty, PUDDLE_R * (this.focus(owner, 'openbar') ? BAR_PUDDLE : 1), false);
    }
  }

  private tickLobs(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    for (const l of [...s.lobs]) {
      if (now - l.born < l.ms) continue;
      s.lobs.splice(s.lobs.indexOf(l), 1);
      this.burst(l);
    }
  }

  // ── Drunkenness ────────────────────────────────────────────────────────────

  /** Every body this machine moves: its own fighter, an offline bot, the husks. */
  private ownedBodies(): Fighter[] {
    const out: Fighter[] = [];
    const p = this.api.player;
    if (p) out.push(p);
    if (!this.api.isOnline && !this.api.isInvasion && this.api.npc) out.push(this.api.npc);
    if (this.api.isInvasion && !this.api.isOnline) for (const e of this.api.enemies) out.push(e);
    return out;
  }

  /** Every body that could be drunk right now (drawn, decayed). */
  private allBodies(): Fighter[] {
    const out = new Set<Fighter>();
    if (this.api.player) out.add(this.api.player);
    if (this.api.npc && !this.api.isInvasion) out.add(this.api.npc);
    if (this.api.isInvasion) for (const e of this.api.enemies) out.add(e);
    return [...out];
  }

  private tickDrunk(dt: number): void {
    for (const f of this.allBodies()) {
      if (!f || f.drunkenness <= 0) continue;
      f.drunkenness = Math.max(0, f.drunkenness - DRUNK_DECAY_PER_S * dt);
      // Husks have no cursor to scatter: their shots go wide instead.
      if (f !== this.api.player && f !== this.api.npc && f.drunkenness > 5) {
        const deg = HUSK_AIM_DEG * (f.drunkenness / DRUNK_MAX);
        if (this.now >= f.aimOffsetBonusUntil || f.aimOffsetBonusDeg <= deg) {
          f.aimOffsetBonusDeg = deg;
          f.aimOffsetBonusUntil = this.now + 300;
        }
      }
    }
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!this.isAlcohol(owner) || !this.alive(f)) {
        s.brewing = false; s.raging = false;
        if (f) f.alcoholIncomingMult = 1;
        continue;
      }
      if (this.simulates(owner)) {
        if (s.brewing) f.drunkenness = Math.min(DRUNK_MAX, f.drunkenness + (this.focus(owner, 'flambe') ? FLAMBE_BREW : BREW_PER_S) * dt);
        if (s.raging) {
          f.drunkenness = Math.max(0, f.drunkenness - (RAGE_DRAIN_PER_S - DRUNK_DECAY_PER_S) * dt);
          if (f.drunkenness <= 0.01) this.endRage(owner);
        }
        if (owner === 'player' && this.api.isOnline && !this.api.isInvasion && this.now >= s.syncAt && Math.abs(f.drunkenness - s.synced) >= 2) {
          s.syncAt = this.now + DRUNK_SYNC_MS;
          s.synced = f.drunkenness;
          this.relay(owner, `alc-d:${Math.round(f.drunkenness)}`);
        }
      } else if (s.raging && f.drunkenness <= 0.5) {
        s.raging = false;
      }
      const d = f.drunkenness / DRUNK_MAX;
      const dr = Math.min(DR_CAP, d * (s.brewing ? DR_BREWING : DR_PLAIN) * (this.focus(owner, 'openbar') ? BAR_DR : 1) + (s.raging ? DR_RAGE : 0));
      f.alcoholIncomingMult = 1 - dr;
    }
  }

  private endRage(owner: Owner): void {
    const s = this.side(owner);
    if (!s.raging) return;
    s.raging = false;
    s.flash = 1;
    this.sfx(owner, 'ui-toggle-off', this.fighter(owner).x, 0.7, 0.4);
    this.relay(owner, 'alc-r:0');
  }

  /** Drunk bodies sway, and past halfway lurch about. Only bodies this machine owns. */
  private tickStumble(dt: number): void {
    const now = this.now;
    const owned = this.ownedBodies();
    for (const f of [...this.stumbles.keys()]) if (!owned.includes(f) || !f.active) this.stumbles.delete(f);
    for (const f of owned) {
      if (!this.alive(f) || f.netGhost || f.drunkenness < 4) continue;
      let st = this.stumbles.get(f);
      if (!st) { st = { seed: Math.random() * 100, lurchAt: now + 1500, lurch: null }; this.stumbles.set(f, st); }
      if (f.knockbackImmune || f.unstoppable) continue;
      const d = f.drunkenness / DRUNK_MAX;
      const amp = SWAY_PX_S * Math.pow(d, 1.2);
      const tt = this.t + st.seed;
      let dx = (Math.sin(tt * 1.3) + 0.5 * Math.sin(tt * 3.1)) * amp * dt;
      let dy = (Math.cos(tt * 1.1) + 0.5 * Math.sin(tt * 2.7)) * amp * 0.7 * dt;
      if (d >= LURCH_FROM && now >= st.lurchAt && !st.lurch) {
        const a = Math.random() * Math.PI * 2;
        const px = LURCH_PX * (0.6 + (d - LURCH_FROM) * 1.6);
        st.lurch = { dx: Math.cos(a) * px, dy: Math.sin(a) * px, born: now, done: 0 };
        st.lurchAt = now + 2600 - d * 1500 + Math.random() * 900;
      }
      if (st.lurch) {
        const k = Math.min(1, (now - st.lurch.born) / LURCH_MS);
        const e = Phaser.Math.Easing.Quadratic.Out(k);
        dx += st.lurch.dx * (e - st.lurch.done);
        dy += st.lurch.dy * (e - st.lurch.done);
        st.lurch.done = e;
        if (k >= 1) st.lurch = null;
      }
      const q = this.clampIn(f.x + dx, f.y + dy, 24);
      f.setPosition(q.x, q.y);
    }
  }

  // ── The local player's swimming view ───────────────────────────────────────

  private updateCamera(delta: number): void {
    const cam = this.api.scene.cameras?.main;
    if (!cam) return;
    if (this.camRef !== cam) { this.camRef = cam; this.camRot = 0; this.camZoomF = 1; }
    const p = this.api.player;
    const d = this.alive(p) ? p.drunkenness / DRUNK_MAX : 0;
    const e = Math.max(0, (d - 0.55) / 0.45);
    const t = this.t;
    let goalRot = 0;
    let goalZoom = 1;
    if (e > 0) {
      goalRot = (Math.sin(t * 0.7) * 0.045 + Math.sin(t * 1.9) * 0.015) * e;
      // Properly gone: the whole room leans over and comes back.
      if (d > 0.85) goalRot += Math.sin(t * 0.33) * 0.07 * ((d - 0.85) / 0.15);
      goalZoom = 1 + 0.035 * e * Math.sin(t * 1.1);
    }
    if (goalRot === 0 && goalZoom === 1 && this.camRot === 0 && this.camZoomF === 1) return;
    const k = 1 - Math.exp(-(delta / 1000) * 6);
    let rot = this.camRot + (goalRot - this.camRot) * k;
    let zf = this.camZoomF + (goalZoom - this.camZoomF) * k;
    if (goalRot === 0 && Math.abs(rot) < 0.0005) rot = 0;
    if (goalZoom === 1 && Math.abs(zf - 1) < 0.0005) zf = 1;
    // Applied as a delta on whatever else has the camera (Illusion's turn, Fear's tilt).
    cam.setRotation(camRotation(cam) - this.camRot + rot);
    cam.setZoom((cam.zoom / this.camZoomF) * zf);
    this.camRot = rot;
    this.camZoomF = zf;
  }

  private restoreCamera(): void {
    const cam = this.api.scene.cameras?.main;
    if (cam && cam === this.camRef && (this.camRot !== 0 || this.camZoomF !== 1)) {
      cam.setRotation(camRotation(cam) - this.camRot);
      cam.setZoom(cam.zoom / this.camZoomF);
    }
    this.camRot = 0;
    this.camZoomF = 1;
    this.camRef = null;
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    this.restoreCamera();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.puddles = [];
    this.stumbles.clear();
    this.flaredAt.clear();
    this.burnTickAt = 0;
    this.screenShown = 0;
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx, this.hudGfx, this.screenGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.hudGfx = this.screenGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(2.6);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.6);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(22).setScrollFactor(0);
    if (!this.screenGfx) this.screenGfx = scene.add.graphics().setDepth(21).setScrollFactor(0);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new AlcoholAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isAlcohol('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isAlcohol('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isAlcohol('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isAlcohol('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isAlcohol('player') || this.isAlcohol('npc')) return false;
    if (this.puddles.length || this.playerAvatar || this.npcAvatar) return false;
    if (this.screenShown > 0.01 || this.camRot !== 0 || this.camZoomF !== 1) return false;
    if (this.allBodies().some((f) => f && f.drunkenness > 0)) return false;
    return !BOTH.some((o) => {
      const s = this.side(o);
      return s.lobs.length || s.fx.length || s.toast;
    });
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
    for (const owner of BOTH) {
      const s = this.side(owner);
      s.flash = Math.max(0, s.flash - dt * 2.5);
      // Molotov charges come back one at a time.
      const cap = this.maxCharges(owner);
      if (s.charges < 0) s.charges = cap;
      if (s.charges < cap && this.now >= s.rechargeAt) {
        s.charges++;
        if (s.charges < cap) s.rechargeAt = this.now + MOLOTOV_RECHARGE_MS;
      }
      this.tickLobs(owner);
      this.tickToast(owner);
      s.fx = s.fx.filter((e) => this.now - e.born < e.ms);
    }
    this.tickPuddles(dt);
    this.tickDrunk(dt);
    this.tickStumble(dt);
    this.updateCamera(delta);
    this.draw(dt);
    this.updateAvatars(delta);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(dt: number): void {
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    const hg = this.hudGfx!;
    const sg = this.screenGfx!;
    gg.clear(); ag.clear(); hg.clear(); sg.clear();
    const now = this.now;
    const t = this.t;

    for (const p of this.puddles) {
      const burn = p.burnAt ? Math.min(1, (now - p.burnAt) / 200, (p.until - now) / 600) : 0;
      drawPuddle(gg, this.col(p.owner), p.x, p.y, p.r, p.seed, t, this.puddleFade(p), Math.max(0, burn));
    }

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      for (const l of s.lobs) {
        const k = Math.min(1, (now - l.born) / l.ms);
        drawLandingMark(gg, col, l.tx, l.ty, splashOf(this.fighter(owner), l.molotov ? MOLOTOV_R : FLASK_R), k, l.molotov);
        const x = l.sx + (l.tx - l.sx) * k;
        const y = l.sy + (l.ty - l.sy) * k;
        drawLob(ag, col, x, y, Math.sin(k * Math.PI) * l.h, k * l.spin, t, l.molotov);
      }
      for (const e of s.fx) {
        const k = (now - e.born) / e.ms;
        if (e.kind === 'whip') {
          const f = this.fighter(owner);
          drawWhip(ag, col, f?.x ?? e.x, f?.y ?? e.y, e.ang, e.r, k, e.seed);
        } else {
          drawSplash(ag, col, e.x, e.y, e.r, k, e.seed, e.kind === 'fire');
        }
      }
      // The poisoned glasses over both drinkers' heads while they drink, then the clock.
      if (s.toast) {
        const f = this.fighter(owner);
        const left = s.toast.until - now;
        const sip = Math.min(1, (now - s.toast.born) / TOAST_GLASS_MS);
        const fill = 1 - sip * 0.7 - 0.3 * (1 - left / TOAST_MS);
        for (const b of [f, s.toast.foe]) {
          if (this.alive(b) && b.visible) drawWineGlass(ag, col, b.x + 16, b.y - this.bodyR(b) - 14, 1, fill, t, 1);
        }
        drawPoisonClock(hg, col, this.api.width / 2, 92, left, TOAST_MS, t);
      }
      const f = this.fighter(owner);
      if (owner === 'npc' && this.isAlcohol('npc') && this.alive(f) && f.visible) {
        drawDrunkPip(ag, col, f.x, f.y - this.bodyR(f) - 16, f.drunkenness / DRUNK_MAX);
      }
    }

    // Bubbles over every drunk head.
    for (const f of this.allBodies()) {
      if (!this.alive(f) || !f.visible || f.drunkenness < 5) continue;
      drawTipsy(ag, f.x, f.y - this.bodyR(f) - 22, t, f.drunkenness / DRUNK_MAX, (f.x * 0.01) % 1);
    }

    // The player's meter under the top health bar.
    const me = this.api.player;
    if (this.isAlcohol('player') && this.alive(me)) {
      const s = this.sides.player;
      drawDrunkMeter(hg, this.pcol, this.api.width / 2, this.api.stripTop(), 200, me.drunkenness / DRUNK_MAX, t, s.brewing, s.raging, s.flash);
    }

    // Our own swimming screen.
    const target = this.alive(me) ? me.drunkenness / DRUNK_MAX : 0;
    this.screenShown += (target - this.screenShown) * Math.min(1, dt * 3);
    if (this.screenShown > 0.08) drawDrunkScreen(sg, this.api.width, this.api.height, t, this.screenShown);
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      const ang = this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(false);
      av.setHold(null, ang);
      if (av instanceof AlcoholAvatar) {
        av.drunk = f.drunkenness / DRUNK_MAX;
        av.brewing = s.brewing;
        av.raging = s.raging;
      }
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return Math.atan2(p.worldY - f.y, p.worldX - f.x);
    }
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d < bd) { bd = d; best = t; }
    }
    return best ? Math.atan2(best.y - f.y, best.x - f.x) : f.facingAngle;
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isAlcohol('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const s = this.sides.player;

    if (pointer.leftButtonDown()) p.castAbility(ALCOHOL_ID.flask, ctx());
    if (just(eKey)) {
      if (s.charges > 0) p.castAbility(ALCOHOL_ID.molotov, ctx());
      else s.flash = 1;
    }
    if (just(rKey)) p.castAbility(ALCOHOL_ID.brewery, ctx());
    if (just(fKey) && !s.raging) {
      if (p.drunkenness >= RAGE_MIN_DRUNK) p.castAbility(ALCOHOL_ID.rage, ctx());
      else s.flash = 1;
    }
    if (just(qKey) && !s.toast && this.targetsOf('player').length) p.castAbility(ALCOHOL_ID.toast, ctx());
  }

  getPlayerSpeedMult(): number {
    return this.isAlcohol('player') && this.sides.player.raging ? RAGE_SPEED : 1;
  }

  getNpcSpeedMult(): number {
    return this.isAlcohol('npc') && this.sides.npc.raging ? RAGE_SPEED : 1;
  }

  getCharges(abilityId: string): AbilityCharges | null {
    if (abilityId !== ALCOHOL_ID.molotov) return null;
    const s = this.sides.player;
    const max = this.maxCharges('player');
    const have = s.charges < 0 ? max : s.charges;
    return { have, max, next: have < max ? 1 - Math.max(0, s.rechargeAt - this.now) / MOLOTOV_RECHARGE_MS : 0 };
  }

  getBarRatio(abilityId: string): number | null {
    if (!this.isAlcohol('player')) return null;
    const s = this.sides.player;
    const me = this.api.player;
    if (abilityId === ALCOHOL_ID.molotov && s.charges <= 0) {
      return 1 - Math.max(0, s.rechargeAt - this.now) / MOLOTOV_RECHARGE_MS;
    }
    if (abilityId === ALCOHOL_ID.rage && s.raging) return me.drunkenness / DRUNK_MAX;
    if (abilityId === ALCOHOL_ID.toast && s.toast) return Math.max(0, s.toast.until - this.now) / TOAST_MS;
    return null;
  }

  /** Online pseudo-casts: anything `alc-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('alc-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const npc = this.api.npc;
    switch (parts[0]) {
      case 'alc-d':
        if (npc) npc.drunkenness = Phaser.Math.Clamp(n(1), 0, DRUNK_MAX);
        break;
      case 'alc-r':
        this.sides.npc.raging = false;
        break;
      case 'alc-q': {
        // Their toast: our machine owns our body, so we drop to 100 here and watch the clock.
        const me = this.api.player;
        if (this.alive(me)) this.startToast('npc', me);
        break;
      }
      default:
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Flask puddles → Molotov: fire spreads through alcohol, so the Molotov goes at the puddle nearest
  //     the target when one sits under them (`npcIgnitePoint`), not just at the target.
  //   Drunk → High on Life + Drunken Rage: drunkenness is armour and the rage's fuel. The bot brews when
  //     it is about to fight, rages only with fuel in the tank, and keeps brewing through the rage.
  //   Own flask → self-drunk: up close, the flask lands between the two so it catches both.
  //   Till Death → a race: toasted only when it evens a losing fight (target well above 100, the bot
  //     low), then it rages and presses until one of them drops.

  /** An own unlit puddle the target is standing in or right beside, for the Molotov to light. */
  npcIgnitePoint(t: Fighter): { x: number; y: number } | null {
    const n = this.api.npc;
    let best: Puddle | null = null;
    let bd = Infinity;
    for (const p of this.puddles) {
      if (p.owner !== 'npc' || p.burnAt || p.igniteAt || this.puddleFade(p) < 0.5) continue;
      const d = Math.hypot(p.x - t.x, p.y - t.y);
      if (d > p.r + 70 || Math.hypot(p.x - n.x, p.y - n.y) > MOLOTOV_RANGE) continue;
      if (d < bd) { bd = d; best = p; }
    }
    // Aim between the puddle and the target, so the splash covers both.
    return best ? { x: (best.x + t.x) / 2, y: (best.y + t.y) / 2 } : null;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const s = this.sides.npc;
    const self = b.self;
    const drunk = self.drunkenness;

    if (!b.skipSpecials) {
      // Till death: evens a fight the bot is losing.
      if (!s.toast && self.hp < 70 && t.hp > 140) { const c = cast(ALCOHOL_ID.toast); if (c) return c; }
      // Light the puddles they're standing in.
      const ignite = s.charges > 0 ? this.npcIgnitePoint(t) : null;
      if (ignite) { const c = cast(ALCOHOL_ID.molotov, ignite.x, ignite.y); if (c) return c; }
      // Rage only with fuel, and when the whip can reach.
      if (!s.raging && drunk >= 55 && b.dist < 300) { const c = cast(ALCOHOL_ID.rage); if (c) return c; }
      // Brew while sober-ish or raging (it stretches the rage); stop when full and calm.
      if (!s.brewing && (drunk < 60 || s.raging || s.toast)) { const c = cast(ALCOHOL_ID.brewery); if (c) return c; }
      if (s.brewing && drunk > 92 && !s.raging) { const c = cast(ALCOHOL_ID.brewery); if (c) return c; }
      // A Molotov on them with both charges up anyway.
      if (s.charges >= this.maxCharges('npc') && b.dist < MOLOTOV_RANGE) { const c = cast(ALCOHOL_ID.molotov); if (c) return c; }
    }

    if (s.raging || s.toast) {
      // Press in: whip range.
      const reach = this.whipRange('npc');
      if (b.dist > reach * 0.8) b.moveToward(t.x, t.y, reach * 0.7);
      if (s.raging && b.dist < reach + 20) return cast(ALCOHOL_ID.flask);
    } else if (b.dist > 320) {
      b.moveToward(t.x, t.y, 280);
    }
    if (b.dist <= FLASK_RANGE) {
      // Up close the flask lands between the two, so it catches the bot too.
      if (b.dist < 110 && drunk < 80) return cast(ALCOHOL_ID.flask, (self.x + t.x) / 2, (self.y + t.y) / 2);
      return cast(ALCOHOL_ID.flask);
    }
    return null;
  }
}
