import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import type { CastContext } from '../Ability';
import { Sfx } from '../../audio';
import { BaseAvatar, TAU } from './ElementVisuals';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { makeSkinAvatar } from './skins/SkinAvatars';
import { Course, Slab, laySection, layGauntlet, packSection, unpackSection } from './SandCourse';
import { SandParkour } from './SandParkour';
import { SND, SandAvatar, drawSlab, drawWall, flameJet, laserSpinner, refugeBubble, sandLift, coin } from './SandVisuals';
import {
  SandMagicFx, SellCoin, WareId, ankh, curseBullet, djinnEye, sandBomb, sandShield, sandTentacle, scarab, sellout, smuggleWheel, soulBar, tombFloor, wareIcon, wheelAngle,
} from './SandMagicVisuals';

export const SAND_ID = { striker: 'dune-striker', adventure: 'dune-adventure', sellout: 'dune-sellout', smuggle: 'dune-smuggle', scry: 'dune-scry', gauntlet: 'dune-gauntlet' } as const;

export const RELOAD_MS = 2000, SHOT_DMG = 30, PLATFORM_DMG = 10, AIR_DMG = 5;
export const DJINN_COST = 15, DJINN_MULT = 2;
export const COURSE_MS = 20000, MAX_SECTIONS = 7;
export const SELL_MS = 1500, SOUL_PER_GOLD = 3, SOUL_MAX = 120, SOUL_START = 20;
export const PRICES: Record<WareId, number> = { bomb: 25, whip: 20, tomb: 35, shield: 30, boots: 15, ankh: 55 };
const WARE_NAMES: Record<WareId, [string, string]> = {
  bomb: ['Sand Bomb', 'A big blast that throws you up'], whip: ['Sand Whip', 'A wide, deadly lash'], tomb: ['Sand Tomb', 'Slows, then blasts the ground'],
  shield: ['Sand Shield', '50 shield health'], boots: ['Winged Boots', 'Your next fall flies you back'], ankh: ['Assault Ankh', 'Circles you for good'],
};
export const BOMB_DMG = 34, BOMB_R = 120, BOMB_RANGE = 300, BOMB_MS = 260, BOMB_THROW_V = 620, BOMB_SELF_R = 170;
export const WHIP_DMG = 32, WHIP_REACH = 235, WHIP_HALF = 0.78;
export const TOMB_DMG = 9, TOMB_R = 95, TOMB_MS = 3200, TOMB_BLASTS = 8, TOMB_RANGE = 440, TOMB_SLOW = 0.55;
export const SHIELD_HP = 50;
export const ANKH_DMG = 3, ANKH_MS = 1600, ANKH_RANGE = 330, ANKH_ORBIT = 62, ANKH_MAX = 6;
export const SCARABS = 12, SCARAB_DMG = 5, SCARAB_R = 70, SCARAB_GAP_MS = 55, SCARAB_FLY_MS = 560, HIGH_MAX = 1.5, HIGH_PER = 200;
export const CURSE_MS = 12000, CURSE_DMG = 2, CURSE_SHOTS = 3, CURSE_GATE_MS = 900;
const REFUGE_HEAL = 4;
export const GAUNTLET_MS = 50000, GAUNTLET_CD_MS = 50000, GAUNTLET_GOLD = 100;
const WING_SOUL = 2.5, WING_BLAST = 10, WING_BLAST_R = 90, WING_BLAST_MS = 500, WING_DR = 0.35;
/** Flying Favor: what each piece of gold is worth to the stat it lands on, and where each stat stops. */
const FAVOR = 0.005, FAVOR_MAX = 0.3;
const FAVOR_KEYS = ['damage', 'speed', 'reload', 'armour', 'prices'] as const;
const FAVOR_LOOK: Record<(typeof FAVOR_KEYS)[number], [string, string, string]> = {
  damage: ['Djinn\'s Might', '⚔️', 'damage dealt'], speed: ['Djinn\'s Haste', '💨', 'walking speed'], reload: ['Djinn\'s Hands', '🔫', 'faster reload'],
  armour: ['Djinn\'s Ward', '🛡️', 'less damage taken'], prices: ['Djinn\'s Bargain', '💰', 'off every price'],
};
const WHEEL_TAP_MS = 220;
const BOTH: Owner[] = ['player', 'npc'];
const clamp = Phaser.Math.Clamp;

interface Bug { at: number; dir: number; sway: number; seed: number; ox: number; oy: number; x: number; y: number; ang: number; power: number }
interface Ankh { ang: number; next: number; charge: number }
interface Side {
  aimX: number; aimY: number;
  gold: number; soul: number;
  sell: { at: number; coins: SellCoin[]; gain: number; paid: number } | null;
  soulShot: boolean; shotAt: number;
  pick: WareId | null; hand: WareId | null;
  shield: boolean; boots: boolean; ankhs: Ankh[];
  bugs: Bug[];
  curses: Map<Fighter, number>; curseAt: number;
  wings: boolean; wingAt: number; gauntletAt: number;
  favor: Record<(typeof FAVOR_KEYS)[number], number>;
  flash: number; refugeHeal: number; denyAt: number;
  /** Bot: when to fire after leaving the ground, and when Scarab Scry first could have gone. */
  botShotAt: number; scryReadyAt: number;
}
const makeSide = (): Side => ({
  aimX: 0, aimY: 0, gold: 0, soul: SOUL_START, sell: null, soulShot: false, shotAt: -1e9, pick: null, hand: null, shield: false, boots: false, ankhs: [], bugs: [],
  curses: new Map(), curseAt: 0, wings: false, wingAt: 0, gauntletAt: -1e9, favor: { damage: 0, speed: 0, reload: 0, armour: 0, prices: 0 }, flash: 0, refugeHeal: 0, denyAt: 0, botShotAt: 0, scryReadyAt: 0,
});
interface Bomb { owner: Owner; x0: number; y0: number; x: number; y: number; at: number }
interface Tomb { owner: Owner; x: number; y: number; r: number; bornAt: number; until: number; left: number; nextAt: number }
interface Bullet { owner: Owner; x: number; y: number; ang: number; at: number; to: Fighter }

export interface SandArenaApi extends KitArenaApi {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
  stripTop(): number;
}

/**
 * Sand (id `dune`; `sand` is Time). Climb a course you raise round the enemy, sell the gold you find to the djinn for
 * soul sand, and spend that on a smuggler's wares. Movement is `SandParkour`, courses are laid by `SandCourse`, the
 * art is in `SandVisuals` and `SandMagicVisuals`.
 */
export class SandKit implements KitModule {
  readonly id = 'dune';
  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  readonly feet: SandParkour;
  private bombs: Bomb[] = [];
  private tombs: Tomb[] = [];
  private bullets: Bullet[] = [];
  private nextId = 1;
  private t = 0;
  private avatars: Record<Owner, BaseAvatar | null> = { player: null, npc: null };
  private fxs: Record<Owner, SandMagicFx>;
  private cols: Record<Owner, (c: number) => number>;
  private ground: Phaser.GameObjects.Graphics | null = null;
  private air: Phaser.GameObjects.Graphics | null = null;
  private hud: Phaser.GameObjects.Graphics | null = null;
  private goldText: Phaser.GameObjects.Text | null = null;
  private wheelTexts: Phaser.GameObjects.Text[] = [];
  private wheel: { at: number; held: boolean } | null = null;
  private wheelK = 0;
  private rmbWas = false;
  /** The click that closed the wheel or used a ware must not also fire. */
  private lmbSpent = false;
  private slowed = new Set<Fighter>();
  private thinned = new WeakSet<object>();
  private netAt = 0; private netLast = '';

  constructor(private api: SandArenaApi) {
    this.cols = { player: (c) => api.color('player', c), npc: (c) => api.color('npc', c) };
    this.fxs = { player: new SandMagicFx(api.scene, this.cols.player), npc: new SandMagicFx(api.scene, this.cols.npc) };
    const kit = this;
    this.feet = new SandParkour({
      get scene() { return api.scene; }, get now() { return kit.now; }, get bounds() { return api.bounds; }, get npcLevel() { return api.npcLevel; },
      fighter: (o) => this.fighter(o), live: (o) => this.isSand(o) && this.alive(this.fighter(o)), simulates: (o) => this.simulates(o),
      fx: (o) => this.fxs[o], sfx: (o, n, r, v) => this.sfx(o, n, r, v),
      spaceHeld: () => api.spaceKey.isDown, keys: () => this.keys(),
      dashesMax: (o) => 1 + (this.mastered(o) ? 1 : 0) + (this.focus(o, 'airborne') ? 1 : 0),
      jumpMult: (o) => (this.sides[o].wings ? 1.18 : 1), fallMult: (o) => (this.sides[o].wings ? 0.5 : 1), white: (o) => this.mastered(o),
      caught: (o) => this.bootsCatch(o), jumped: (o) => this.onJump(o), dashed: (o, a) => this.relay(o, `sdx-d:${a.toFixed(2)}`),
      landed: (o, s, c, hard) => this.onLand(o, s, c, hard),
      spent: (o, c, i, ms) => { this.fxs[o].collapse(c.slabs[i], c.gauntlet); this.relay(o, `sdx-b:${c.id}:${i}:${ms}`); },
    });
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private fighter(o: Owner): Fighter { return o === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private isSand(o: Owner): boolean { return (o === 'player' ? this.api.elementId : this.api.npcElementId) === 'dune'; }
  /** Whether this machine decides what that side does; an online opponent or ally is only drawn here. */
  private simulates(o: Owner): boolean { return o === 'player' || (!this.api.isOnline && !this.api.isInvasion); }
  private up(o: Owner, slot: string): boolean { return this.isSand(o) && this.api.hasUpgrade(o, slot); }
  private mastered(o: Owner): boolean { return this.isSand(o) && (o === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn()); }
  private hasGauntlet(o: Owner): boolean { return this.mastered(o) && (o === 'player' ? this.api.masteryBind('shift') : this.api.npcMasteryBind('shift')) === SAND_ID.gauntlet; }
  private focus(o: Owner, name: 'airborne' | 'pharaoh' | 'caravan'): boolean { return this.isSand(o) && this.api.hasFocus(o, `dune-${name}`); }
  private stat(o: Owner, key: string, n = 1): void { if (o === 'player' && this.isSand('player')) this.api.addMasteryStat(key, n); }
  private relay(o: Owner, id: string): void { if (o === 'player' && this.api.isOnline) this.api.broadcast(id); }
  private sfx(o: Owner, name: string, rate = 1, volume = 0.6): void { Sfx.playAt(name, this.fighter(o).x, { rate, volume: o === 'player' ? volume : volume * 0.7 }); }
  private keys(): { x: number; y: number } {
    const a = this.api, x = (a.dKey.isDown ? 1 : 0) - (a.aKey.isDown ? 1 : 0), y = (a.sKey.isDown ? 1 : 0) - (a.wKey.isDown ? 1 : 0), d = Math.hypot(x, y) || 1;
    return { x: x / d, y: y / d };
  }
  private canMove(f: Fighter): boolean { const n = this.now; return n >= Math.max(f.frozenUntil, f.highGravityUntil, f.mobilityBlockedUntil) && Date.now() >= Math.max(f.stunnedUntil, f.chickenUntil); }
  private canAct(f: Fighter): boolean { const w = Date.now(); return w >= Math.max(f.disarmedUntil, f.stunnedUntil, f.chickenUntil, f.silencedUntil); }
  private targetsOf(o: Owner): Fighter[] {
    if (o === 'npc' && this.api.isInvasion) return [];
    return (o === 'player' ? this.api.enemies : this.api.player.bodies()).filter((f) => this.alive(f) && this.api.isTargetable(f));
  }
  private nearest(o: Owner, x: number, y: number, within = Infinity): Fighter | null {
    let best: Fighter | null = null, bd = within;
    for (const f of this.targetsOf(o)) { const d = Math.hypot(f.x - x, f.y - y); if (d < bd) { bd = d; best = f; } }
    return best;
  }
  private bodyR(f: Fighter): number { return 20 * f.sizeMult * f.hitboxMult; }
  /** Every Sand hit goes through here, and only on the machine that decides it. */
  private hurt(o: Owner, t: Fighter, dmg: number, x: number, y: number, opts: { aoe?: boolean; dot?: boolean } = {}): void {
    if (!this.simulates(o) || !this.alive(t)) return;
    t.takeDamage(Math.max(1, Math.round(dmg * (1 + this.sides[o].favor.damage))), { source: this.fighter(o), sourceX: x, sourceY: y, ...opts });
  }
  private blast(o: Owner, x: number, y: number, r: number, dmg: number): Fighter[] {
    const R = splashOf(this.fighter(o), r), hit: Fighter[] = [];
    if (this.simulates(o)) this.api.notifyAoe(x, y, R, o, dmg);
    for (const t of this.targetsOf(o)) if (Math.hypot(t.x - x, t.y - y) <= R + this.bodyR(t)) { hit.push(t); this.hurt(o, t, dmg, x, y, { aoe: true }); }
    return hit;
  }
  private deny(o: Owner): void { const s = this.sides[o]; if (o !== 'player' || this.now - s.denyAt < 400) return; s.denyAt = this.now; Sfx.play('ui-denied', { volume: 0.35 }); }
  private soulMax(o: Owner): number { return SOUL_MAX + (this.focus(o, 'caravan') ? 60 : 0); }
  private addSoul(o: Owner, n: number): void { const s = this.sides[o]; s.soul = clamp(s.soul + n, 0, this.soulMax(o)); }
  price(o: Owner, id: WareId): number { return Math.round(PRICES[id] * (1 - this.sides[o].favor.prices) * (this.focus(o, 'caravan') ? 0.75 : 1)); }
  private wares(o: Owner): WareId[] { return this.up(o, 'f') ? ['bomb', 'whip', 'tomb', 'shield', 'boots', 'ankh'] : ['bomb', 'whip', 'tomb', 'shield']; }
  private raised(o: Owner): boolean { return this.feet.airborne(o) || !!this.feet.m[o].standing || !!this.feet.m[o].wall; }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    this.feet.reset();
    for (const o of BOTH) { this.avatars[o]?.destroy(); this.avatars[o] = null; const f = this.fighter(o) as Fighter | null; if (f) { f.duneIncomingMult = 1; f.duneSlowMult = 1; f.sandRefuge = null; } }
    for (const f of this.slowed) f.duneSlowMult = 1;
    this.slowed.clear(); this.sides = { player: makeSide(), npc: makeSide() }; this.bombs = []; this.tombs = []; this.bullets = [];
    this.wheel = null; this.wheelK = 0; this.rmbWas = false; this.lmbSpent = false; this.netLast = ''; this.netAt = 0;
    this.ground?.destroy(); this.air?.destroy(); this.hud?.destroy(); this.goldText?.destroy(); this.wheelTexts.forEach((w) => w.destroy());
    this.ground = this.air = this.hud = null; this.goldText = null; this.wheelTexts = [];
    for (const k of ['soulshot', 'shield', 'boots', 'ankh', 'refuge', 'wings', 'curse', 'tomb', ...FAVOR_KEYS]) this.api.setStatusIndicator(`sand-${k}`, null);
  }

  private idle(): boolean {
    return !this.isSand('player') && !this.isSand('npc') && !this.avatars.player && !this.avatars.npc && !this.bombs.length && !this.tombs.length && !this.bullets.length && !this.slowed.size
      && BOTH.every((o) => !this.feet.courses[o].length && !this.sides[o].bugs.length && !this.sides[o].curses.size);
  }

  // ── Input ──────────────────────────────────────────────────────────────────

  claimsSpace(): boolean { return this.isSand('player'); }
  playerVelocity(speed: number): { vx: number; vy: number } | null { return this.feet.velocity(speed); }

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mx: number, my: number): void {
    const K = Phaser.Input.Keyboard, a = this.api, p = a.player, s = this.sides.player;
    s.aimX = mx; s.aimY = my;
    const left = pointer.leftButtonDown(), right = pointer.rightButtonDown(), rightHit = right && !this.rmbWas;
    this.rmbWas = right;
    if (!left) this.lmbSpent = false;
    const space = K.JustDown(a.spaceKey), e = K.JustDown(a.eKey), r = K.JustDown(a.rKey), f = K.JustDown(a.fKey), q = K.JustDown(a.qKey), c = this.hasGauntlet('player') && K.JustDown(a.masteryKey);
    if (!this.alive(p)) { this.wheel = null; return; }
    if (space && this.canMove(p)) this.feet.press('player', this.keys(), Math.atan2(my - p.y, mx - p.x));
    const ctx = (): CastContext => a.buildPlayerContext(mx, my);

    if (this.wheel) {
      const over = this.overSlot(mx, my), held = this.now - this.wheel.at > WHEEL_TAP_MS;
      if (this.wheel.held && !a.fKey.isDown) { this.wheel.held = false; if (held) { this.buyAt(over, ctx); this.wheel = null; } }
      if (this.wheel && left && !this.lmbSpent) { this.lmbSpent = true; if (over < 0 || this.buyAt(over, ctx)) this.wheel = null; }
      if (this.wheel && (f || rightHit)) this.wheel = null;
      if (left) this.lmbSpent = true;
    } else if (f) { this.wheel = { at: this.now, held: true }; Sfx.play('ui-open', { volume: 0.5, rate: 0.9 }); }
    else if (rightHit) { if (s.hand) { this.refund(); } else this.armDjinn('player'); }

    if (!this.wheel && left && !this.lmbSpent) {
      if (s.hand) { this.lmbSpent = true; if (this.canAct(p)) this.useWare('player', mx, my); else this.deny('player'); }
      else p.castAbility(SAND_ID.striker, ctx());
    }
    if (e) p.castAbility(SAND_ID.adventure, ctx());
    if (r) { if (s.gold > 0 && !s.sell) p.castAbility(SAND_ID.sellout, ctx()); else this.deny('player'); }
    if (q) p.castAbility(SAND_ID.scry, ctx());
    if (c && (!this.canAct(p) || !this.doGauntlet('player'))) this.deny('player');
  }

  private overSlot(mx: number, my: number): number {
    const p = this.api.player, n = this.wares('player').length, dx = mx - p.x, dy = my - (p.y - p.drawnLift);
    if (Math.hypot(dx, dy) < 34) return -1;
    return Math.round((((Math.atan2(dy, dx) + Math.PI / 2) % TAU) + TAU) % TAU / (TAU / n)) % n;
  }
  private buyAt(i: number, ctx: () => CastContext): boolean {
    const id = this.wares('player')[i], s = this.sides.player;
    if (!id) return false;
    if (s.soul < this.price('player', id)) { this.deny('player'); return false; }
    s.pick = id;
    const ok = this.api.player.castAbility(SAND_ID.smuggle, ctx()); s.pick = null;
    return ok;
  }
  /** Right click puts a ware you are holding back. */
  private refund(): void { const s = this.sides.player; if (!s.hand) return; this.addSoul('player', this.price('player', s.hand)); s.hand = null; Sfx.play('ui-close', { volume: 0.5 }); }

  // ── Click: Sand Striker ────────────────────────────────────────────────────

  /** Djinn Strike: soul sand down the barrel. */
  armDjinn(o: Owner): boolean {
    const s = this.sides[o];
    if (!this.up(o, 'click') || s.soulShot || s.soul < DJINN_COST) { if (this.up(o, 'click')) this.deny(o); return false; }
    s.soul -= DJINN_COST; s.soulShot = true;
    const av = this.avatars[o]; if (av instanceof SandAvatar) { av.aim(700); const m = av.muzzle(); this.fxs[o].puff(m.x, m.y, 16, 14, 380, SND.soul); }
    this.sfx(o, 'reload', 1.3); this.sfx(o, 'sparkle', 0.8, 0.5);
    return true;
  }

  doStriker(o: Owner, tx: number, ty: number): void {
    const s = this.sides[o], f = this.fighter(o), av = this.avatars[o];
    if (!this.alive(f)) return;
    s.aimX = tx; s.aimY = ty;
    const aim = Math.atan2(ty - f.y, tx - f.x), white = s.soulShot; s.soulShot = false; s.shotAt = this.now;
    if (av) { av.setFacing(aim); if (av instanceof SandAvatar) av.fireRecoil(); else av.play('punch', aim); }
    // The gun is drawn up with the body; the shot is judged from where they really are, and always crosses the cursor.
    const lift = this.feet.m[o].lift, m = av instanceof SandAvatar ? av.muzzle() : { x: f.x + Math.cos(aim) * 40, y: f.y + Math.sin(aim) * 40 - lift };
    const mx = m.x, my = m.y + lift, ang = Math.hypot(tx - mx, ty - my) > 14 ? Math.atan2(ty - my, tx - mx) : aim;
    let best = Infinity, hit: Fighter | null = null;
    for (const t of this.targetsOf(o)) { const d = this.ray(mx, my, ang, t.x, t.y, this.bodyR(t) + 4); if (d !== null && d < best) { best = d; hit = t; } }
    // Point blank, the barrel is already past them.
    if (!hit) { const t = this.nearest(o, f.x, f.y, 46); if (t && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - f.y, t.x - f.x) - ang)) < 0.6) { hit = t; best = 1; } }
    const reach = hit ? best : Math.hypot(this.api.width, this.api.height), ex = mx + Math.cos(ang) * reach, ey = my + Math.sin(ang) * reach, fx = this.fxs[o];
    fx.shot(m.x, m.y, ex, ey, white);
    this.sfx(o, 'musket', white ? 0.75 : 0.95, 0.75); if (white) this.sfx(o, 'holy-chord', 1.6, 0.35);
    const airborne = this.feet.airborne(o), high = this.raised(o) && (this.feet.m[o].from !== null || !!this.feet.m[o].standing || !!this.feet.m[o].wall);
    f.reduceCooldown(SAND_ID.striker, RELOAD_MS * s.favor.reload);
    if (!hit) { fx.puff(ex, ey, 6, 10, 300); return; }
    fx.ping(ex, ey, white ? 34 : 22, white ? SND.soul : SND.sand);
    const air = this.focus(o, 'airborne');
    let dmg = SHOT_DMG + (high ? PLATFORM_DMG : 0) + (airborne || this.feet.m[o].wall ? AIR_DMG + (air ? 10 : 0) : 0);
    if (air && !this.raised(o)) dmg = 18;
    this.hurt(o, hit, dmg * (white ? DJINN_MULT : 1) * (this.focus(o, 'pharaoh') ? 0.7 : 1), mx, my);
    if (airborne) { this.stat(o, 'duneAirShots'); if (air) f.reduceCooldown(SAND_ID.striker, RELOAD_MS * 0.4); }
  }
  private ray(x: number, y: number, ang: number, cx: number, cy: number, r: number): number | null {
    const dx = cx - x, dy = cy - y, u = dx * Math.cos(ang) + dy * Math.sin(ang), v = Math.abs(-dx * Math.sin(ang) + dy * Math.cos(ang));
    return u < 0 || v > r ? null : Math.max(0, u - Math.sqrt(r * r - v * v));
  }

  // ── E: Adventure ───────────────────────────────────────────────────────────

  private adventure(o: Owner): Course | undefined { return this.feet.courses[o].find((c) => !c.gauntlet); }

  doAdventure(o: Owner): void {
    const f = this.fighter(o), now = this.now;
    this.avatars[o]?.play('raise');
    if (!this.alive(f) || !this.simulates(o)) return;
    const foe = this.nearest(o, f.x, f.y), around = foe ?? { x: this.api.bounds.centerX, y: this.api.bounds.centerY };
    let c = this.adventure(o);
    const on = this.feet.onTop(o), fresh = !c || on?.course !== c;
    if (c && fresh) { this.feet.collapse(o, c); this.relay(o, `sdx-k:${c.id}`); c = undefined; }
    if (!c) { c = this.newCourse(false); this.feet.courses[o].push(c); }
    c.until = now + COURSE_MS;
    if (c.sections >= MAX_SECTIONS) { this.sfx(o, 'sand'); this.relay(o, `sdx-e:${c.id}`); return; }
    const from = c.slabs.length, made = laySection(c, f, around, this.api.bounds, now, this.up(o, 'e'));
    if (this.focus(o, 'caravan')) for (const s of made.slabs) s.gold = Math.ceil(s.gold * 1.5);
    this.raiseFx(o, made.slabs);
    this.relay(o, `sdx-c:${c.id}:${from}:0:${packSection(made.slabs, made.walls)}`);
    // Keep the arena readable: the bottom of a long climb crumbles behind you.
    const old = from + made.slabs.length - 14;
    for (let i = 0; i < old; i++) { const s = c.slabs[i]; if (s.goneUntil < 1e12 && s !== this.feet.m[o].standing) { s.goneUntil = 1e13; this.fxs[o].collapse(s, false); this.relay(o, `sdx-b:${c.id}:${i}:1e12`); } }
  }
  private newCourse(gauntlet: boolean): Course {
    return { id: this.nextId++, gauntlet, slabs: [], walls: [], sections: 0, until: 0, reached: -1, check: -1, turn: Math.random() < 0.5 ? 1 : -1, heading: 0 };
  }
  private raiseFx(o: Owner, slabs: Slab[]): void {
    slabs.slice(0, 6).forEach((s, i) => this.api.scene.time.delayedCall(i * 65, () => { if (this.isSand(o)) { this.fxs[o].puff(s.x, s.y + 16, 12, s.r, 420); this.sfx(o, 'stone-rise', 1 + i * 0.09, 0.4); } }));
  }

  private onLand(o: Owner, slab: Slab | null, course: Course | null, hard: boolean): void {
    const s = this.sides[o], av = this.avatars[o];
    if (av instanceof SandAvatar) av.bounce(-1);
    if (slab && course) {
      const i = course.slabs.indexOf(slab);
      if (slab.loot !== 'none') {
        s.gold += slab.gold; this.stat(o, 'duneGold', slab.gold); this.fxs[o].riches(slab.x, slab.y - 8, Math.min(12, 3 + slab.gold)); slab.loot = 'none'; slab.gold = 0;
        this.sfx(o, 'money', 1, 0.6); this.relay(o, `sdx-t:${course.id}:${i}`);
      }
      if (slab.goal) this.favour(o, course);
    }
    if (s.wings && hard && this.now >= s.wingAt) {
      const f = this.fighter(o); s.wingAt = this.now + WING_BLAST_MS;
      this.fxs[o].fireLanding(f.x, f.y + 8, WING_BLAST_R); this.sfx(o, 'flame-burst', 1.1, 0.5); this.relay(o, `sdx-p:${Math.round(f.x)}:${Math.round(f.y)}`);
      this.blast(o, f.x, f.y, WING_BLAST_R, WING_BLAST);
    }
  }
  private bootsCatch(o: Owner): boolean {
    const s = this.sides[o];
    if (!s.boots) return false;
    s.boots = false; const f = this.fighter(o); this.fxs[o].puff(f.x, f.y, 22, 26, 500, SND.soul); this.sfx(o, 'wings', 1, 0.7);
    return true;
  }

  // ── R: Sellout ─────────────────────────────────────────────────────────────

  doSellout(o: Owner): void {
    const s = this.sides[o];
    this.avatars[o]?.play('raise', undefined, 1100);
    if (!this.simulates(o)) return;
    const room = Math.max(0, this.soulMax(o) - s.soul), favor = this.up(o, 'r'), gold = favor ? s.gold : Math.min(s.gold, Math.max(1, Math.ceil(room / SOUL_PER_GOLD)));
    if (gold <= 0) return;
    s.gold -= gold; this.stat(o, 'duneSold', gold);
    if (favor) for (let i = 0; i < gold; i++) { const open = FAVOR_KEYS.filter((k) => s.favor[k] < FAVOR_MAX - 1e-6); if (!open.length) break; const k = open[Math.floor(Math.random() * open.length)]; s.favor[k] = Math.min(FAVOR_MAX, s.favor[k] + FAVOR); }
    this.startSell(o, gold); this.relay(o, `sdx-s:${gold}`);
  }
  private startSell(o: Owner, gold: number): void {
    const n = clamp(gold, 5, 26);
    this.sides[o].sell = { at: this.now, gain: gold * SOUL_PER_GOLD, paid: 0, coins: Array.from({ length: n }, (_, i) => ({ a: (i / n) * TAU + Math.random() * 0.4, d: 60 + Math.random() * 44, spin: Math.random() * 6, delay: i / n })) };
    this.sfx(o, 'dark-drain', 0.8, 0.6); this.api.scene.time.delayedCall(520, () => { if (this.isSand(o)) this.sfx(o, 'money', 0.8, 0.6); });
  }
  private updateSell(o: Owner): void {
    const s = this.sides[o], q = s.sell;
    if (!q) return;
    const k = (this.now - q.at) / SELL_MS, due = q.gain * clamp((k - 0.3) / 0.5, 0, 1);
    if (due > q.paid) { this.addSoul(o, due - q.paid); q.paid = due; s.flash = 1; }
    if (k >= 1) s.sell = null;
  }

  // ── F: Smuggle ─────────────────────────────────────────────────────────────

  doSmuggle(o: Owner): void {
    const s = this.sides[o], id = s.pick, f = this.fighter(o);
    s.pick = null;
    if (!id || !this.simulates(o)) return;
    const cost = this.price(o, id);
    if (s.soul < cost) return;
    // Swapping what is in your hand gives the first one back.
    if (s.hand && (id === 'bomb' || id === 'whip' || id === 'tomb')) this.addSoul(o, this.price(o, s.hand));
    s.soul -= cost; this.stat(o, 'duneWares');
    this.sfx(o, 'ui-purchase', 1, 0.6);
    if (id === 'shield') { f.shieldHp += s.shield ? Math.max(0, SHIELD_HP - f.shieldHp) : SHIELD_HP; s.shield = true; this.sfx(o, 'shield-up', 0.9); this.fxs[o].puff(f.x, f.y, 26, 34, 480, SND.sand); }
    else if (id === 'boots') { s.boots = true; this.sfx(o, 'wings', 1.3, 0.5); }
    else if (id === 'ankh') { if (s.ankhs.length < ANKH_MAX) s.ankhs.push({ ang: 0, next: this.now + 500, charge: 0 }); this.sfx(o, 'holy-chord', 1.2, 0.5); }
    else s.hand = id;
  }

  /** The ware in hand, used at a point. */
  useWare(o: Owner, tx: number, ty: number): boolean {
    const s = this.sides[o], id = s.hand;
    if (!id) return false;
    s.hand = null; this.fireWare(o, id, tx, ty); this.relay(o, `sdx-w:${id}:${Math.round(tx)}:${Math.round(ty)}`);
    return true;
  }
  private reachTo(f: Fighter, tx: number, ty: number, range: number): { x: number; y: number } {
    const d = Math.hypot(tx - f.x, ty - f.y), k = d > range ? range / d : 1, b = this.api.bounds;
    return { x: clamp(f.x + (tx - f.x) * k, b.left, b.right), y: clamp(f.y + (ty - f.y) * k, b.top, b.bottom) };
  }
  private fireWare(o: Owner, id: WareId, tx: number, ty: number): void {
    const f = this.fighter(o), ang = Math.atan2(ty - f.y, tx - f.x), av = this.avatars[o];
    if (id === 'bomb') { const p = this.reachTo(f, tx, ty, BOMB_RANGE); this.bombs.push({ owner: o, x0: f.x, y0: f.y - f.drawnLift, x: p.x, y: p.y, at: this.now }); av?.play('punch', ang); this.sfx(o, 'grenade-throw'); }
    else if (id === 'whip') {
      av?.play('sweep', ang); this.fxs[o].whip(f.x, f.y - f.drawnLift, ang, WHIP_REACH, WHIP_HALF); this.sfx(o, 'whip', 0.85, 0.8); this.sfx(o, 'sand', 1.3);
      for (const t of this.targetsOf(o)) { const d = Math.hypot(t.x - f.x, t.y - f.y), r = this.bodyR(t); if (d <= WHIP_REACH + r && (d < r + 24 || Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - f.y, t.x - f.x) - ang)) <= WHIP_HALF + Math.asin(Math.min(1, r / d)))) { this.hurt(o, t, WHIP_DMG, f.x, f.y); this.fxs[o].ping(t.x, t.y, 30); } }
    } else if (id === 'tomb') {
      const p = this.reachTo(f, tx, ty, TOMB_RANGE), ms = TOMB_MS * (this.focus(o, 'pharaoh') ? 1.5 : 1);
      this.tombs.push({ owner: o, x: p.x, y: p.y, r: splashOf(f, TOMB_R), bornAt: this.now, until: this.now + ms, left: Math.round(TOMB_BLASTS * ms / TOMB_MS), nextAt: this.now + 450 }); av?.play('slam', ang); this.sfx(o, 'quake', 1.2);
    }
  }

  private updateWares(dt: number): void {
    const now = this.now;
    this.bombs = this.bombs.filter((b) => {
      if (now - b.at < BOMB_MS) return true;
      this.fxs[b.owner].blast(b.x, b.y, splashOf(this.fighter(b.owner), BOMB_R)); this.sfx(b.owner, 'explosion-large', 1.1, 0.7); this.api.scene.cameras.main.shake(130, 0.005);
      this.blast(b.owner, b.x, b.y, BOMB_R, BOMB_DMG);
      const f = this.fighter(b.owner);
      if (this.simulates(b.owner) && this.isSand(b.owner) && this.alive(f) && Math.hypot(f.x - b.x, f.y - b.y) < BOMB_SELF_R) { this.feet.launch(b.owner, BOMB_THROW_V); const av = this.avatars[b.owner]; if (av instanceof SandAvatar) av.bounce(1); }
      return false;
    });
    const caught = new Set<Fighter>();
    this.tombs = this.tombs.filter((z) => {
      if (now >= z.until) return false;
      for (const t of this.targetsOf(z.owner)) if (Math.hypot(t.x - z.x, t.y - z.y) < z.r + 12) caught.add(t);
      if (now >= z.nextAt && z.left > 0) {
        const gap = (z.until - now) / (z.left + 0.2); z.left--; z.nextAt = now + gap;
        // Each blast is aimed a little at whoever is inside, and always covers a good part of the ring.
        const t = this.targetsOf(z.owner).find((q) => caught.has(q)), a = Math.random() * TAU, d = t ? 18 : Math.random() * z.r * 0.6;
        const x = (t?.x ?? z.x) + Math.cos(a) * d, y = (t?.y ?? z.y) + Math.sin(a) * d;
        this.fxs[z.owner].tombSpike(x, y, 46); this.sfx(z.owner, 'stone-slam', 1.3, 0.4);
        if (this.simulates(z.owner)) for (const q of this.targetsOf(z.owner)) if (Math.hypot(q.x - z.x, q.y - z.y) < z.r + 14) this.hurt(z.owner, q, TOMB_DMG, x, y, { aoe: true });
        if (this.simulates(z.owner)) this.api.notifyAoe(z.x, z.y, z.r, z.owner, TOMB_DMG);
      }
      return true;
    });
    for (const f of this.slowed) if (!caught.has(f)) { f.duneSlowMult = 1; this.slowed.delete(f); }
    for (const f of caught) { f.duneSlowMult = f.unstoppable ? 1 : TOMB_SLOW; this.slowed.add(f); }
    for (const o of BOTH) this.updateAnkhs(o, dt);
  }

  private ankhAt(o: Owner, i: number): { x: number; y: number } {
    const f = this.fighter(o), n = this.sides[o].ankhs.length, a = this.t * 1.5 + (i / n) * TAU;
    return { x: f.x + Math.cos(a) * ANKH_ORBIT, y: f.y + Math.sin(a) * ANKH_ORBIT * 0.86 };
  }
  private updateAnkhs(o: Owner, dt: number): void {
    const s = this.sides[o], f = this.fighter(o), now = this.now;
    if (!s.ankhs.length || !this.alive(f) || !this.isSand(o)) return;
    s.ankhs.forEach((k, i) => {
      const p = this.ankhAt(o, i), t = this.nearest(o, p.x, p.y, ANKH_RANGE);
      k.charge = clamp(k.charge + (t ? dt : -dt) * 1000 / ANKH_MS, 0, 1);
      if (t && now >= k.next) { k.next = now + ANKH_MS; k.charge = 0; this.fxs[o].zap(p.x, p.y - f.drawnLift, t.x, t.y); this.sfx(o, 'zap', 1.5, 0.25); this.hurt(o, t, ANKH_DMG, p.x, p.y, { dot: true }); }
      // Runs for both sides on both machines: a shot belongs to whoever fired it.
      for (const q of this.api.projectiles.getChildren() as Projectile[]) {
        if (!q.active || q.isHeal || q.isFromPlayer === (o === 'player') || this.thinned.has(q) || Math.hypot(q.x - p.x, q.y - p.y) > 26) continue;
        this.thinned.add(q); q.damage *= 0.5; q.setScale(q.scaleX * 0.72, q.scaleY * 0.72); q.setAlpha(q.alpha * 0.7); this.fxs[o].ping(q.x, q.y, 14, SND.emerald);
      }
    });
  }

  // ── Q: Scarab Scry ─────────────────────────────────────────────────────────

  private power(o: Owner): number { return Math.min(HIGH_MAX, this.feet.m[o].z / HIGH_PER) * (this.focus(o, 'pharaoh') ? 1.5 : 1); }

  doScry(o: Owner, tx: number, ty: number): void {
    const s = this.sides[o], f = this.fighter(o), n = SCARABS + (this.focus(o, 'pharaoh') ? 5 : 0);
    if (!this.alive(f)) return;
    s.aimX = tx; s.aimY = ty; s.scryReadyAt = 0;
    const power = this.power(o), aim = Math.atan2(ty - f.y, tx - f.x);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, a = Math.random() * TAU, r = i === 0 ? 0 : 14 + Math.random() * 40;
      s.bugs.push({ at: this.now + i * SCARAB_GAP_MS, dir: aim + side * (0.7 + Math.random() * 1.9), sway: side * (24 + Math.random() * 44), seed: Math.random() * 99, ox: Math.cos(a) * r, oy: Math.sin(a) * r, x: f.x, y: f.y, ang: aim, power });
    }
    this.avatars[o]?.play('raise', aim, 1100); this.fxs[o].riches(f.x, f.y - f.drawnLift, 10); this.fxs[o].blast(f.x, f.y - f.drawnLift, 46, SND.gold);
    this.sfx(o, 'incantation', 0.9, 0.7); this.sfx(o, 'sand', 0.8);
  }

  private updateBugs(o: Owner): void {
    const s = this.sides[o], f = this.fighter(o), now = this.now;
    if (!s.bugs.length) return;
    const y0 = f.y - f.drawnLift;
    s.bugs = s.bugs.filter((b) => {
      const k = (now - b.at) / SCARAB_FLY_MS;
      if (k < 0) return true;
      const tx = s.aimX + b.ox, ty = s.aimY + b.oy, e = Math.min(1, k) ** 1.5, cx = f.x + Math.cos(b.dir) * 190, cy = y0 + Math.sin(b.dir) * 190;
      const px = b.x, py = b.y; b.x = (1 - e) ** 2 * f.x + 2 * e * (1 - e) * cx + e * e * tx; b.y = (1 - e) ** 2 * y0 + 2 * e * (1 - e) * cy + e * e * ty;
      if (Math.hypot(b.x - px, b.y - py) > 0.4) b.ang = Math.atan2(b.y - py, b.x - px);
      if (k < 1) return true;
      this.fxs[o].scry(tx, ty, SCARAB_R, b.power); this.fxs[o].tentacleFade(f.x, y0, tx, ty, b.sway, b.seed); this.sfx(o, 'explosion-small', 1.1 + Math.random() * 0.5, 0.4);
      if (b.seed < 25) this.sfx(o, 'crystal-chime', 1.2, 0.3);
      for (const t of this.blast(o, tx, ty, SCARAB_R, SCARAB_DMG * (1 + b.power) * (this.focus(o, 'airborne') ? 0.7 : 1))) if (this.up(o, 'q') && this.simulates(o)) this.curse(o, t);
      return false;
    });
  }

  // ── Q+: Thief's Demise ─────────────────────────────────────────────────────

  private curse(o: Owner, t: Fighter): void {
    const ms = CURSE_MS * t.statusDurMult, fresh = (this.sides[o].curses.get(t) ?? 0) < this.now;
    this.sides[o].curses.set(t, this.now + ms);
    if (fresh) { this.sfx(o, 'curse-cast', 0.9, 0.5); if (t === this.api.npc) this.relay(o, `sdx-u:${Math.round(ms)}`); }
  }
  private eyeAt(t: Fighter): { x: number; y: number } { const a = this.t * 0.9; return { x: t.x + Math.cos(a) * 54, y: t.y - 30 + Math.sin(a * 1.7) * 16 }; }
  private onJump(o: Owner): void {
    const s = this.sides[o], av = this.avatars[o];
    if (av instanceof SandAvatar) av.bounce(1);
    if (!this.simulates(o)) return;
    s.botShotAt = this.now + 260;
    if (this.now < s.curseAt) return;
    let any = false;
    for (const [t, until] of s.curses) { if (until < this.now || !this.alive(t)) continue; any = true; this.curseVolley(o, t); if (t === this.api.npc) this.relay(o, 'sdx-j'); }
    if (any) s.curseAt = this.now + CURSE_GATE_MS;
  }
  private curseVolley(o: Owner, t: Fighter): void {
    const e = this.eyeAt(t), a = Math.atan2(t.y - e.y, t.x - e.x);
    for (let i = 0; i < CURSE_SHOTS; i++) this.bullets.push({ owner: o, x: e.x, y: e.y, ang: a + Math.PI + (i - 1) * 0.8, at: this.now + i * 70, to: t });
    this.sfx(o, 'space-slash', 1.5, 0.3);
  }
  private updateBullets(dt: number): void {
    const now = this.now;
    this.bullets = this.bullets.filter((b) => {
      if (now < b.at) return true;
      if (!this.alive(b.to) || now - b.at > 2200) return false;
      const want = Math.atan2(b.to.y - b.y, b.to.x - b.x), age = (now - b.at) / 1000;
      b.ang += clamp(Phaser.Math.Angle.Wrap(want - b.ang), -1, 1) * Math.min(1, dt * (5 + age * 26)); const v = 190 + age * 620;
      b.x += Math.cos(b.ang) * v * dt; b.y += Math.sin(b.ang) * v * dt;
      if (Math.hypot(b.to.x - b.x, b.to.y - b.y) > this.bodyR(b.to) + 5) return true;
      this.fxs[b.owner].ping(b.x, b.y, 12, SND.djinn); this.hurt(b.owner, b.to, CURSE_DMG, b.x, b.y, { dot: true });
      return false;
    });
    for (const o of BOTH) for (const [t, until] of this.sides[o].curses) if (until < now || !t.active || t.hp <= 0) this.sides[o].curses.delete(t);
  }

  // ── E+: Temple Refuge ──────────────────────────────────────────────────────

  private refugeOf(o: Owner): { slab: Slab; course: Course; i: number } | null {
    const f = this.fighter(o), z = this.feet.m[o].z;
    for (const course of this.feet.courses[o]) for (let i = 0; i < course.slabs.length; i++) { const s = course.slabs[i]; if (s.refuge > 0 && this.feet.solid(s) && Math.abs(z - s.z) < 62 && Math.hypot(f.x - s.x, f.y - s.y) < s.r + 20) return { slab: s, course, i }; }
    return null;
  }
  private updateRefuge(o: Owner, dt: number): void {
    const f = this.fighter(o), s = this.sides[o];
    const live = this.isSand(o) && this.simulates(o);
    f.sandRefuge = live && this.up(o, 'e') ? (amount) => this.soak(o, amount) : null;
    if (!live || !this.refugeOf(o)) return;
    s.refugeHeal += REFUGE_HEAL * dt;
    if (s.refugeHeal >= 1) { s.refugeHeal -= 1; if (f.hp < f.maxHp) f.heal(1); }
  }
  /** What is left of a hit after the bubble has had it. */
  private soak(o: Owner, amount: number): number {
    const r = this.refugeOf(o);
    if (!r) return amount;
    const took = Math.min(amount, r.slab.refuge); r.slab.refuge -= took;
    this.fxs[o].ping(this.fighter(o).x, this.fighter(o).y, 30, SND.rune); this.sfx(o, 'shield-absorb', 1.2, 0.5);
    if (r.slab.refuge <= 0) { this.fxs[o].shatter(r.slab.x, r.slab.y, r.slab.r + 20, SND.rune); this.sfx(o, 'crystal-shatter', 1.1, 0.6); }
    this.relay(o, `sdx-f:${r.course.id}:${r.i}:${Math.round(r.slab.refuge)}`);
    return amount - took;
  }

  // ── C: Gauntlet ────────────────────────────────────────────────────────────

  doGauntlet(o: Owner): boolean {
    const s = this.sides[o], f = this.fighter(o), now = this.now;
    if (!this.hasGauntlet(o) || s.wings || now < s.gauntletAt || !this.alive(f)) return false;
    s.gauntletAt = now + GAUNTLET_MS + GAUNTLET_CD_MS;
    const c = this.newCourse(true); c.until = now + GAUNTLET_MS;
    layGauntlet(c, f, this.api.bounds, now, this.up(o, 'e'));
    this.feet.courses[o].push(c); this.relay(o, `sdx-c:${c.id}:0:1:${packSection(c.slabs, c.walls)}`);
    this.gauntletFx(o, c); this.stat(o, 'duneGauntlets');
    return true;
  }
  private gauntletFx(o: Owner, c: Course): void { this.avatars[o]?.play('raise', undefined, 1200); this.sfx(o, 'golem-ritual', 0.8, 0.8); this.sfx(o, 'quake', 0.8, 0.6); this.api.scene.cameras.main.shake(700, 0.004); this.raiseFx(o, c.slabs); }

  /** The end of the Gauntlet: a god's favour. */
  private favour(o: Owner, c: Course): void {
    const s = this.sides[o];
    s.wings = true; s.gold += GAUNTLET_GOLD; this.stat(o, 'duneGold', GAUNTLET_GOLD); this.favourFx(o); this.relay(o, 'sdx-v');
    // The shrine stands a little longer, so finishing is not also being dropped.
    c.until = Math.min(c.until, this.now + 5000); s.gauntletAt = Infinity;
  }
  private favourFx(o: Owner): void { const f = this.fighter(o), y = f.y - f.drawnLift; this.fxs[o].riches(f.x, y, 40); this.fxs[o].fireLanding(f.x, y, 130); this.sfx(o, 'judgement', 1.1, 0.7); this.sfx(o, 'reward-big', 1, 0.6); this.avatars[o]?.play('raise', undefined, 1500); }

  // ── Every frame ────────────────────────────────────────────────────────────

  update(_time: number, delta: number): void {
    if (this.idle()) { if (this.ground) this.reset(); return; }
    const dt = Math.min(0.05, delta / 1000), now = this.now;
    this.t += dt; this.ensure();
    for (const o of BOTH) {
      const s = this.sides[o], f = this.fighter(o);
      if (!this.isSand(o)) { for (const c of [...this.feet.courses[o]]) this.feet.collapse(o, c); if (o === 'player') this.wheel = null; f.sandRefuge = null; if (f.duneIncomingMult !== 1) f.duneIncomingMult = 1; continue; }
      for (const c of [...this.feet.courses[o]]) if (this.simulates(o) && now >= c.until) { this.feet.collapse(o, c); this.sfx(o, 'rock-throw', 0.7); this.relay(o, `sdx-k:${c.id}`); }
      if (s.wings && this.simulates(o)) this.addSoul(o, WING_SOUL * dt);
      if (s.shield && f.shieldHp <= 0) { s.shield = false; this.fxs[o].shatter(f.x, f.y - f.drawnLift, 34, SND.sand); }
      s.flash = Math.max(0, s.flash - dt * 3);
      this.updateSell(o); this.updateRefuge(o, dt);
      if (this.simulates(o)) f.duneIncomingMult = (1 - s.favor.armour) * (s.wings ? 1 - WING_DR * clamp(this.feet.m[o].z / 260, 0, 1) : 1);
    }
    if (this.isSand('npc') && this.simulates('npc') && this.alive(this.api.npc) && this.canMove(this.api.npc)) this.feet.pilot('npc', [900, 760, 620, 500, 400][clamp(this.api.npcLevel, 0, 4)]);
    this.feet.update(dt);
    for (const o of BOTH) this.updateBugs(o);
    this.updateWares(dt); this.updateBullets(dt); this.sendState();
    this.draw(); this.updateAvatars(delta); this.drawHud(dt); this.showStatus();
  }

  private ensure(): void {
    const { scene } = this.api;
    // Over the painted floors, under the rigs' own shadows and every fighter.
    this.ground ??= scene.add.graphics().setDepth(2.9); this.air ??= scene.add.graphics().setDepth(8.2); this.hud ??= scene.add.graphics().setScrollFactor(0).setDepth(29);
    for (const o of BOTH) {
      if (this.isSand(o)) this.avatars[o] ??= makeSkinAvatar(this.api.skinId(o), scene) ?? new SandAvatar(scene, this.cols[o]);
      else if (this.avatars[o]) { this.avatars[o]?.destroy(); this.avatars[o] = null; }
    }
  }

  private updateAvatars(delta: number): void {
    for (const o of BOTH) {
      const av = this.avatars[o], f = this.fighter(o), s = this.sides[o], m = this.feet.m[o];
      if (!av) continue;
      av.setFacing(Math.atan2(s.aimY - f.y, s.aimX - f.x)); av.setMastered(this.mastered(o));
      if (av instanceof SandAvatar) {
        av.setHeight(m.z, this.feet.drop(o)); av.setDashes(m.dashes, 1 + (this.mastered(o) || this.focus(o, 'airborne') ? 1 : 0)); av.setBag(s.gold); av.setSoulShot(s.soulShot); av.setWings(s.wings); av.setBoots(s.boots);
        av.setCling(m.wall ? 1 : 0); if (o === 'player' && this.api.pointer.leftButtonDown() && !s.hand && !this.wheel) av.aim(500);
      }
      av.update(delta, f.x, f.y, this.alive(f) ? f.alpha : 0);
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const g = this.ground as Phaser.GameObjects.Graphics, a = this.air as Phaser.GameObjects.Graphics, now = this.now, t = this.t;
    g.clear(); a.clear();
    for (const z of this.tombs) tombFloor(g, this.cols[z.owner], z.x, z.y, z.r, t, Math.min(1, (now - z.bornAt) / 250, (z.until - now) / 300));
    for (const o of BOTH) this.drawCourses(o, g, a);
    for (const b of this.bombs) { const k = (now - b.at) / BOMB_MS; g.lineStyle(2, this.cols[b.owner](SND.flame), 0.6); g.strokeCircle(b.x, b.y, splashOf(this.fighter(b.owner), BOMB_R) * k); sandBomb(a, this.cols[b.owner], b.x0 + (b.x - b.x0) * k, b.y0 + (b.y - b.y0) * k - Math.sin(k * Math.PI) * 50, 12, t, 1); }
    for (const o of BOTH) {
      const s = this.sides[o], f = this.fighter(o), c = this.cols[o], x = f.x, y = f.y - f.drawnLift, al = f.alpha;
      for (const b of s.bugs) if (now >= b.at) { const k = (now - b.at) / SCARAB_FLY_MS; sandTentacle(a, c, x, y, b.x, b.y, b.sway * Math.sin(Math.min(1, k) * Math.PI), 6, t, 0, b.seed); scarab(a, c, b.x, b.y, b.ang, 1.25, t, 1); }
      if (!this.isSand(o)) continue;
      if (s.sell) sellout(a, c, x, y, s.sell.coins, clamp((now - s.sell.at) / SELL_MS, 0, 1), t);
      if (s.shield && f.shieldHp > 0) sandShield(a, c, x, y, clamp(f.shieldHp / SHIELD_HP, 0, 1), t, al);
      s.ankhs.forEach((k, i) => { const p = this.ankhAt(o, i); ankh(a, c, p.x, p.y - f.drawnLift, 15, Math.sin(t * 2 + i) * 0.16, t, al, k.charge); });
      for (const q of s.curses.keys()) { const e = this.eyeAt(q); djinnEye(a, c, e.x, e.y - q.drawnLift, 19, 0.7 + 0.3 * Math.sin(t * 2.2), Math.atan2(q.y - e.y, q.x - e.x), t, 0.92); }
    }
    for (const b of this.bullets) if (now >= b.at) curseBullet(a, this.cols[b.owner], b.x, b.y, b.ang, t, 1);
    this.drawHand(a);
  }

  private drawCourses(o: Owner, g: Phaser.GameObjects.Graphics, a: Phaser.GameObjects.Graphics): void {
    const c = this.cols[o], now = this.now, m = this.feet.m[o], at = this.feet.onTop(o), faint = o === 'npc' ? 0.82 : 1, t = now / 1000;
    for (const q of this.feet.courses[o]) {
      const left = q.until ? clamp((q.until - now) / 3000, 0, 1) : 1, ni = at?.course === q ? at.i + 1 : m.standing ? -1 : q.reached + 1 < q.slabs.length && !this.feet.grounded(o) ? q.reached + 1 : q.check >= 0 ? -1 : 0;
      const walls = q.walls.map((w) => ({ y: w.y, draw: () => drawWall(g, c, w, now, { temple: q.gauntlet, held: m.wall === w ? (now - m.grabAt) / 1400 : 0, left }) }));
      const slabs = q.slabs.map((s, i) => ({ y: s.y, draw: () => {
        const back = s.goneUntil - now;
        if (back > 0) { if (back < 700) { g.lineStyle(1.5, c(SND.sand), (1 - back / 700) * 0.7); g.strokeRect(s.x - s.r, s.y - s.r * 0.82, s.r * 2, s.r * 1.64); } return; }
        drawSlab(g, c, s, now, { first: i === 0 && !q.gauntlet, temple: q.gauntlet, lit: m.standing === s ? 1 : 0, next: o === 'player' && i === ni, left, crumble: s.kind === 'sand' && s.stoodAt ? clamp((now - s.stoodAt) / 950, 0, 1) : 0, alpha: faint });
        if (now < s.bornAt + 340) return;
        if (s.kind === 'spin') laserSpinner(g, c, s.x, s.y, s.r, this.feet.spinAngle(s), s.seed % 2 < 1 ? 1 : -1, t, faint);
        if (s.kind === 'flame') { const f = this.feet.flame(s); flameJet(g, c, s.x - s.r - 4, s.y, s.x + s.r + 4, s.y, 13, f.on, f.warm, t, faint, { seed: s.seed }); }
        if (s.refuge > 0) refugeBubble(a, c, s.x, s.y - 4, s.r + 20, s.refuge / s.refugeMax, t, 0.9 * faint);
      } }));
      for (const d of [...walls, ...slabs].sort((p, r) => p.y - r.y)) d.draw();
      const s = q.slabs[q.check];
      if (s && o === 'player' && this.feet.solid(s) && this.feet.grounded(o) && !m.standing) { const f = this.feet.foot(s); sandLift(g, c, f.x, f.y, s.y, t, 0.95, true); }
    }
  }

  /** What the player is about to use, shown where it will land. */
  private drawHand(g: Phaser.GameObjects.Graphics): void {
    const s = this.sides.player, id = s.hand, p = this.api.player;
    if (!id || !this.isSand('player') || !this.alive(p)) return;
    const c = this.cols.player, y = p.y - p.drawnLift, t = this.t;
    if (id === 'whip') { const a = Math.atan2(s.aimY - p.y, s.aimX - p.x); g.fillStyle(c(SND.sand), 0.1); g.slice(p.x, p.y, WHIP_REACH, a - WHIP_HALF, a + WHIP_HALF); g.fillPath(); g.lineStyle(2, c(SND.stoneWarmLit), 0.6); g.beginPath(); g.arc(p.x, p.y, WHIP_REACH, a - WHIP_HALF, a + WHIP_HALF); g.strokePath(); }
    else {
      const q = this.reachTo(p, s.aimX, s.aimY, id === 'bomb' ? BOMB_RANGE : TOMB_RANGE), r = splashOf(p, id === 'bomb' ? BOMB_R : TOMB_R);
      g.lineStyle(2, c(id === 'bomb' ? SND.flame : SND.gold), 0.75); for (let i = 0; i < 20; i += 2) { const a = (i / 20) * TAU + t * 0.5; g.beginPath(); g.arc(q.x, q.y, r, a, a + TAU / 20); g.strokePath(); }
      // Inside this ring the bomb throws you as well.
      if (id === 'bomb' && Math.hypot(q.x - p.x, q.y - p.y) < BOMB_SELF_R) { const u = (t * 1.4) % 1; g.lineStyle(3, c(SND.goldHot), 1 - u); g.lineBetween(p.x - 9, y - 34 - u * 16, p.x, y - 44 - u * 16); g.lineBetween(p.x + 9, y - 34 - u * 16, p.x, y - 44 - u * 16); }
    }
    wareIcon(g, c, id, p.x + 30, y - 34 + Math.sin(t * 4) * 2, t, 1, 0.9);
  }

  private drawHud(dt: number): void {
    const g = this.hud as Phaser.GameObjects.Graphics, s = this.sides.player, on = this.isSand('player') && this.alive(this.api.player), c = this.cols.player;
    g.clear(); this.goldText?.setVisible(on);
    this.wheelK = clamp(this.wheelK + (this.wheel && on ? dt : -dt) * 9, 0, 1);
    if (!on) { this.wheelTexts.forEach((w) => w.setVisible(false)); return; }
    const w = 220, x = this.api.width / 2 - w / 2, y = this.api.stripTop() + 4;
    soulBar(g, c, x, y, w, 11, s.soul, this.soulMax('player'), this.t, s.flash, this.wares('player').map((id) => this.price('player', id)));
    coin(g, c, x + w + 24, y + 5, 7, this.t * 1.6, 1);
    this.goldText ??= this.api.scene.add.text(0, 0, '', { fontFamily: 'Arial', fontSize: '14px', fontStyle: 'bold', color: '#ffe48a', stroke: '#1a0f04', strokeThickness: 3 }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(29);
    this.goldText.setPosition(x + w + 36, y + 6).setText(String(s.gold));

    const list = this.wares('player'), p = this.api.player, px = p.x, py = p.y - p.drawnLift, k = this.wheelK;
    while (this.wheelTexts.length < 8) this.wheelTexts.push(this.api.scene.add.text(0, 0, '', { fontFamily: 'Arial', fontSize: this.wheelTexts.length < 6 ? '13px' : this.wheelTexts.length === 6 ? '15px' : '12px', fontStyle: 'bold', color: '#ffffff', stroke: '#120818', strokeThickness: 4, align: 'center' }).setOrigin(0.5).setDepth(31));
    const over = this.wheel ? this.overSlot(s.aimX, s.aimY) : -1;
    if (k > 0.01) smuggleWheel(this.air as Phaser.GameObjects.Graphics, c, px, py, list.map((id) => ({ id, cost: this.price('player', id), afford: s.soul >= this.price('player', id) })), over, k, this.t);
    this.wheelTexts.forEach((q, i) => {
      if (k < 0.5 || (i < 6 && !list[i])) { q.setVisible(false); return; }
      q.setVisible(true).setAlpha(k);
      if (i < 6) { const a = wheelAngle(i, list.length), cost = this.price('player', list[i]); q.setPosition(px + Math.cos(a) * 92, py + Math.sin(a) * 92 + 18).setText(String(cost)).setColor(s.soul >= cost ? '#ffffff' : '#8a8078'); }
      else { const id = list[over], b = this.api.bounds, up = py - 176 < b.top; q.setPosition(clamp(px, b.left + 110, b.right - 110), (up ? py + 152 : py - 172) + (i - 6) * 18).setText(id ? WARE_NAMES[id][i - 6] : i === 6 ? 'Smuggle' : 'Click what you want'); }
    });
  }

  private showStatus(): void {
    const s = this.sides.player, me = this.isSand('player'), set = (id: string, on: boolean, name: string, emoji: string, color: number, description: string, extra: { until?: number; count?: number; suffix?: string } = {}): void => this.api.setStatusIndicator(`sand-${id}`, on ? { name, emoji, color, description, ...extra } : null);
    set('soulshot', me && s.soulShot, 'Djinn Strike', '🤍', SND.soulMid, 'Soul sand in the barrel: your next shot does double damage.');
    set('boots', me && s.boots, 'Winged Boots', '🥾', SND.gold, 'Your next fall flies you back to where you fell from.');
    set('ankh', me && s.ankhs.length > 0, 'Assault Ankh', '☥', SND.emerald, 'Zaps enemies and halves the damage of shots that touch it.', { count: s.ankhs.length });
    set('refuge', me && !!this.refugeOf('player'), 'Temple Refuge', '🫧', SND.rune, 'Healing, and the bubble takes the hits until it shatters.', { count: Math.ceil(this.refugeOf('player')?.slab.refuge ?? 0) });
    set('wings', me && s.wings, 'A God\'s Favour', '🪽', SND.flame, 'Higher jumps, soul sand over time, fiery landings, and less damage taken the higher you are.');
    for (const k of FAVOR_KEYS) set(k, me && s.favor[k] > 0, FAVOR_LOOK[k][0], FAVOR_LOOK[k][1], SND.djinnLit, `+${(s.favor[k] * 100).toFixed(1)}% ${FAVOR_LOOK[k][2]}, from gold sold.`, { count: Math.round(s.favor[k] * 100), suffix: '%' });
    const cursed = this.sides.npc.curses.get(this.api.player);
    set('curse', !!cursed, 'Thief\'s Demise', '👁️', SND.djinn, 'The djinn is watching you: every jump Sand makes sends purple bullets at you.', { until: cursed });
    set('tomb', this.slowed.has(this.api.player), 'Sand Tomb', '⚱️', SND.deep, 'Slowed by 45%, and the ground is about to erupt.');
  }

  // ── What the arena asks ────────────────────────────────────────────────────

  private speedOf(o: Owner): number { const f = this.fighter(o) as Fighter | null; return (f?.duneSlowMult ?? 1) * (this.isSand(o) ? 1 + this.sides[o].favor.speed : 1); }
  getPlayerSpeedMult(): number { return this.speedOf('player'); }
  getNpcSpeedMult(): number { return this.speedOf('npc'); }

  getBarRatio(id: string): number | null {
    if (!this.isSand('player')) return null;
    const s = this.sides.player;
    if (id === SAND_ID.gauntlet) return s.wings ? 0 : clamp(1 - (s.gauntletAt - this.now) / (GAUNTLET_MS + GAUNTLET_CD_MS), 0, 1);
    if (id === SAND_ID.sellout && s.gold <= 0) return 0;
    if (id === SAND_ID.smuggle) return clamp(s.soul / Math.min(...this.wares('player').map((w) => this.price('player', w))), 0, 1);
    return null;
  }

  /** Ruin's spikes knock a course down block by block. */
  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    for (const o of BOTH) {
      if (o === exceptOwner) continue;
      for (const c of this.feet.courses[o]) c.slabs.forEach((s, i) => { if (!this.feet.solid(s) || Math.hypot(s.x - x, s.y - y) > radius + s.r) return; s.goneUntil = 1e13; if (this.feet.m[o].standing === s) this.feet.m[o].mercy = true; this.fxs[o].collapse(s, c.gauntlet); this.relay(o, `sdx-b:${c.id}:${i}:1e12`); report?.(s.x, s.y); n++; });
      const k = this.sides[o].ankhs.length, f = this.fighter(o);
      if (k && Math.hypot(f.x - x, f.y - y) < radius) { this.sides[o].ankhs = []; n += k; report?.(f.x, f.y); }
    }
    return n;
  }

  // ── Online ─────────────────────────────────────────────────────────────────

  /** Height, aim and everything worn, twelve times a second and only when it changed. */
  private sendState(): void {
    if (!this.api.isOnline || !this.isSand('player') || this.now < this.netAt) return;
    this.netAt = this.now + 80;
    const s = this.sides.player, m = this.feet.m.player, flags = (s.wings ? 1 : 0) | (s.boots ? 2 : 0) | (s.soulShot ? 4 : 0) | (m.wall ? 8 : 0) | (s.shield ? 16 : 0);
    const id = `sdx-h:${Math.round(m.z)}:${Math.round(this.feet.surface('player'))}:${m.dashes}:${s.gold}:${flags}:${s.ankhs.length}:${Math.round(s.aimX)}:${Math.round(s.aimY)}`;
    if (id === this.netLast) return;
    this.netLast = id; this.api.broadcast(id);
  }

  replayNet(id: string): boolean {
    if (!id.startsWith('sdx-')) return false;
    const [head, ...p] = id.split(':'), v = p.map(Number), s = this.sides.npc, f = this.api.npc, co = this.api.isInvasion, mx = (x: number): number => (co ? x : this.api.width - x);
    const course = (n: number): Course | undefined => this.feet.courses.npc.find((c) => c.id === n), ok = (...n: number[]): boolean => n.every(Number.isFinite);
    if (head === 'sdx-h' && ok(...v) && v.length >= 8) {
      const m = this.feet.m.npc; m.netZ = clamp(v[0], 0, 2000); m.netSurf = clamp(v[1], 0, 2000); m.dashes = v[2]; s.gold = clamp(v[3], 0, 9999);
      s.wings = !!(v[4] & 1); s.boots = !!(v[4] & 2); s.soulShot = !!(v[4] & 4); s.shield = !!(v[4] & 16);
      const n = clamp(v[5], 0, ANKH_MAX); while (s.ankhs.length < n) s.ankhs.push({ ang: 0, next: this.now + ANKH_MS, charge: 0 }); s.ankhs.length = n;
      s.aimX = mx(v[6]); s.aimY = v[7];
      // Standing or hanging: an empty stand-in keeps the picture from treating it as a hop.
      m.vz = m.netZ > m.netSurf + 2 ? 1 : 0;
    } else if (head === 'sdx-c') {
      const made = unpackSection(p.slice(3).join(':'), co ? 0 : this.api.width, this.now), from = clamp(v[1] || 0, 0, 200);
      if (co) { for (const q of made.slabs) { q.x = -q.x; q.x0 = q.x; q.dx = -q.dx; } for (const q of made.walls) { q.x = -q.x; q.ang = Math.PI - q.ang; } }
      let c = course(v[0]);
      if (!c) { c = this.newCourse(v[2] === 1); c.id = v[0]; c.sections = 1; this.feet.courses.npc.push(c); if (c.gauntlet) this.gauntletFx('npc', c); }
      c.slabs.length = Math.min(c.slabs.length, from); c.slabs.push(...made.slabs); c.walls.push(...made.walls); c.until = this.now + (c.gauntlet ? GAUNTLET_MS : COURSE_MS) + 4000; this.raiseFx('npc', made.slabs);
    } else if (head === 'sdx-e') { const c = course(v[0]); if (c) c.until = this.now + COURSE_MS + 4000; }
    else if (head === 'sdx-k') { const c = course(v[0]); if (c) this.feet.collapse('npc', c); }
    else if (head === 'sdx-b') { const c = course(v[0]), q = c?.slabs[v[1]]; if (c && q && ok(v[2])) { q.goneUntil = this.now + v[2]; this.fxs.npc.collapse(q, c.gauntlet); } }
    else if (head === 'sdx-t') { const q = course(v[0])?.slabs[v[1]]; if (q) { q.loot = 'none'; this.fxs.npc.riches(q.x, q.y, 6); } }
    else if (head === 'sdx-f') { const q = course(v[0])?.slabs[v[1]]; if (q && ok(v[2])) { q.refuge = v[2]; if (v[2] <= 0) this.fxs.npc.shatter(q.x, q.y, q.r + 20, SND.rune); } }
    else if (head === 'sdx-d' && ok(v[0])) { const a = co ? v[0] : Math.PI - v[0]; this.fxs.npc.dash(f.x, f.y - f.drawnLift, a, this.mastered('npc')); this.sfx('npc', 'dash', 1.25, 0.6); }
    else if (head === 'sdx-s') { this.startSell('npc', clamp(v[0] || 1, 1, 999)); const q = s.sell; if (q) q.gain = 0; }
    else if (head === 'sdx-w' && ok(v[1], v[2]) && p[0] in PRICES) this.fireWare('npc', p[0] as WareId, mx(v[1]), v[2]);
    else if (head === 'sdx-p' && ok(v[0], v[1])) { this.fxs.npc.fireLanding(mx(v[0]), v[1] + 8, WING_BLAST_R); this.sfx('npc', 'flame-burst', 1.1, 0.5); }
    else if (head === 'sdx-u' && ok(v[0]) && !co) s.curses.set(this.api.player, this.now + clamp(v[0], 0, 60000));
    else if (head === 'sdx-j' && !co) this.curseVolley('npc', this.api.player);
    else if (head === 'sdx-v') this.favourFx('npc');
    return true;
  }

  // ── The bot ────────────────────────────────────────────────────────────────

  /**
   * What feeds what: a course gives gold and height; gold gives soul sand; soul sand gives wares, and a doubled shot;
   * height makes the scarabs and the gun hit harder; a cursed enemy is shot every time it jumps.
   */
  bot(b: KitBot): string | null {
    const o: Owner = 'npc', s = this.sides.npc, me = b.self, m = this.feet.m.npc, now = this.now, top = this.feet.botAtTop(o), lvl = this.api.npcLevel;
    s.aimX = b.aimX; s.aimY = b.aimY;
    if (s.hand) {
      const reach = s.hand === 'whip' ? WHIP_REACH - 10 : s.hand === 'bomb' ? BOMB_RANGE + 60 : TOMB_RANGE;
      if (b.dist < reach) { this.useWare(o, s.hand === 'tomb' ? b.target.x : b.aimX, s.hand === 'tomb' ? b.target.y : b.aimY); return SAND_ID.smuggle; }
    }
    if (!b.skipSpecials && this.doGauntlet(o)) return SAND_ID.gauntlet;
    // Sell a worthwhile bag, or any bag when there is nothing left to spend.
    const want = this.up(o, 'r') ? 8 : 12;
    if (s.gold >= (s.soul < 20 ? 4 : want) && !s.sell && (this.up(o, 'r') || s.soul < this.soulMax(o) - 20) && b.cast(SAND_ID.sellout)) return SAND_ID.sellout;
    // The higher the better, but not for ever.
    if (me.getCooldownRatio(SAND_ID.scry) >= 1) {
      s.scryReadyAt ||= now;
      const wait = now - s.scryReadyAt;
      if ((m.z >= 190 || (m.z >= 90 && wait > 5000) || wait > 11000 || b.hpRatio < 0.3) && !b.skipSpecials && b.cast(SAND_ID.scry, b.target.x, b.target.y)) return SAND_ID.scry;
    }
    const buy = this.botShops(b);
    if (buy) { s.pick = buy; const ok = b.cast(SAND_ID.smuggle); s.pick = null; if (ok) return SAND_ID.smuggle; }
    const c = this.adventure(o), gaunt = this.feet.courses.npc.some((q) => q.gauntlet);
    if (!gaunt && (!c || (top && c.sections < MAX_SECTIONS && lvl >= 1)) && !b.skipSpecials && b.cast(SAND_ID.adventure)) return SAND_ID.adventure;
    // At the top with nothing to build: hop on the spot, for the air shot and to wake the curse.
    const ready = me.getCooldownRatio(SAND_ID.striker) >= 1, grounded = this.feet.grounded(o);
    if (ready && !s.soulShot && s.soul >= (lvl >= 3 ? 35 : 55)) this.armDjinn(o);
    if (lvl >= 2 && grounded && this.canMove(me) && (top || (!c && !gaunt)) && (ready || (s.curses.size > 0 && now >= s.curseAt))) { this.feet.jump(o); return null; }
    if (ready && (lvl < 2 || this.feet.airborne(o) ? now >= s.botShotAt : !top || !!m.wall) && b.cast(SAND_ID.striker)) return SAND_ID.striker;
    return null;
  }
  private botShops(b: KitBot): WareId | null {
    const s = this.sides.npc, can = (id: WareId, spare = 0): boolean => this.wares('npc').includes(id) && s.soul >= this.price('npc', id) + spare;
    if (s.hand || b.skipSpecials) return null;
    if (b.hpRatio < 0.55 && !s.shield && can('shield')) return 'shield';
    if (!s.boots && this.feet.courses.npc.length && this.feet.m.npc.z > 120 && can('boots')) return 'boots';
    if (s.ankhs.length < 3 && can('ankh')) return 'ankh';
    // Saving for an ankh, unless there is plenty.
    const spare = this.up('npc', 'f') && s.ankhs.length < 3 && b.hpRatio > 0.5 ? 30 : 0;
    if (b.dist < WHIP_REACH - 30 && can('whip', spare)) return 'whip';
    if (b.dist < TOMB_RANGE - 20 && can('tomb', spare)) return 'tomb';
    if (b.dist < BOMB_RANGE && can('bomb', spare)) return 'bomb';
    return null;
  }
}
