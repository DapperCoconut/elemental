import type { AbilityCharges } from '../../data/AbilityTags';
import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import type { ArmHold } from './ElementVisuals';
import { TAU } from './ElementVisuals';
import type { KitBot, Owner } from './KitModule';
import type { Bubble, TimeKit } from './TimeKit';
import { TIME_ID, type TimeEraId } from '../../data/TimeEras';
import {
  drawCannonball, drawCrack, drawDrone, drawEraWeapon, drawField, drawGrenade, drawHammerArc, drawHorse,
  drawKeg, drawLightning, drawRock, drawRomanGuard, drawRocket, drawScythe, drawShot, drawShuriken, drawSmokeCloud,
  drawSpear, drawTank, drawThrust, drawTracer, drawWandBolt, eraTones,
} from './TimeEraVisuals';

const BOTH: Owner[] = ['player', 'npc'];

// ── Tribal ────────────────────────────────────────────────────────────────────
const SPEAR_CD = 550;
const SPEAR_SPEED = 900;
const SPEAR_PASS_DMG = 8;
const SPEAR_DIRECT_DMG = 24;
const SPEAR_MIN = 80;
const SPEAR_MAX = 540;
const ROCKS = 9;
const ROCK_SPREAD = 0.45;
const ROCK_DMG = 6;
const ROCK_RANGE = 340;

// ── Farmer ────────────────────────────────────────────────────────────────────
const SCYTHE_OUT_SPEED = 700;
const SCYTHE_BACK_SPEED = 820;
const SCYTHE_SPIN_R = 46;
const SCYTHE_SPIN_DMG = 5;
const SCYTHE_SPIN_MS = 250;
const SCYTHE_FLY_DMG = 8;
const SCYTHE_MAX_MS = 8000;
const SCYTHE_CD = 300;
const SWEEP_MS = 4000;
const SWEEP_R = 90;
const SWEEP_DMG = 6;
const SWEEP_TICK = 300;

// ── Medieval ──────────────────────────────────────────────────────────────────
const WAND_CD = 450;
const WAND_SPEED = 560;
const WAND_DMG = 9;
const WAND_RANGE = 620;
const WAND_AMP = 14;
const HEX_MS = 4000;
const BUBBLE_GROW = 12;

// ── Viking ────────────────────────────────────────────────────────────────────
const HAMMER_CD = 650;
const HAMMER_FULL_MS = 1200;
const HAMMER_REACH = 86;
const HAMMER_ARC = 1.1;
const CRACK_MS = 1600;
const CRACK_SPEED = 420;
const CRACK_DMG = 10;
const CRACK_STUN = 800;
const CRACK_BIG_STUN = 3000;
const CRACK_LINGER = 1200;

// ── Roman ─────────────────────────────────────────────────────────────────────
const THRUST_CD = 500;
const THRUST_FAST_CD = 250;
const THRUST_REACH = 96;
const THRUST_DMG = 8;
const THRUST_TIP_DMG = 20;
const SHIELD_HITS = 3;
const SHIELD_BACK_MS = 10000;
const HELMET_HITS = 3;
const HELMET_BACK_MS = 15000;
const HORSE_HP = 50;
const HORSE_SPEED = 380;
const HORSE_ROLL_MS = 1400;
const HORSE_PARK_MS = 3000;
const HORSE_BUMP = 8;
const HORSE_BURST_DMG = 22;
const HORSE_BURST_R = 120;
const FAST_SPEAR_MS = 4000;

// ── Dynasty ───────────────────────────────────────────────────────────────────
const SHURIKEN_CD = 700;
const SHURIKEN_GAP = 90;
const SHURIKEN_SPEED = 820;
const SHURIKEN_RANGE = 520;
const SHURIKEN_DMG = [6, 9, 13];
const SMOKE_MS = 3000;
const ORBIT_MS = 6000;
const ORBIT_R = 48;
const ORBIT_DMG = 5;
const ORBIT_ICD = 400;

// ── Renaissance ───────────────────────────────────────────────────────────────
const BOLT_CD = 650;
const BOLT_RANGE = 380;
const BOLT_DMG = 14;
const CHAIN_R = 170;
const CHAIN_JUMPS = 3;
const CHAIN_FALLOFF = 0.7;
const TANK_HP = 50;
const TANK_LIFE = 15000;
const TANK_SPEED = 35;
const TANK_SHOT_MS = 2200;
const TANK_SPIN_MS = 3000;
const TANK_SPIN_SHOT = 350;
const BALL_DMG = 8;
const BALL_SPEED = 420;

// ── Cowboy ────────────────────────────────────────────────────────────────────
const FOCUS_CLICK = 10;
const FOCUS_FIRE = 50;
const FOCUS_DECAY = 20;
const RIFLE_DMG = 34;
const CLICK_GAP = 110;
const KEG_SPEED = 340;
const KEG_FOCUS = 25;
const KEG_DMG = 18;
const KEG_R = 120;
const KEG_LIFE = 6000;

// ── World War ─────────────────────────────────────────────────────────────────
const MG_SPIN_MS = 900;
const MG_ROUNDS = 14;
const MG_GAP = 85;
const MG_DMG = 3.5;
const MG_SPREAD = 0.25;
const MG_SPEED = 900;
const MG_RANGE = 560;
const MG_SLOW = 0.55;
const MG_REST = 400;
const ROCKET_WIND = 450;
const ROCKET_SPEED = 950;
const ROCKET_DMG = 26;
const ROCKET_CARRY = 700;
const ROCKET_STUN = 1800;
const ROCKET_WALL_DMG = 12;

// ── Modern ────────────────────────────────────────────────────────────────────
const DRONE_SPEED = 380;
const DRONE_TURN = 3;
const DRONE_CONE = 0.5;
const DRONE_RANGE = 300;
const DRONE_GAP = 350;
const DRONE_DMG = 4;
const DRONE_GUARD_R = 90;
const DRONE_GUARD = 0.75;
const POD_ROCKETS = 8;
const POD_GAP = 70;
const POD_DMG = 6;
const POD_SPREAD = 0.35;

// ── Future ────────────────────────────────────────────────────────────────────
const LASER_CHARGES = 3;
const LASER_RELOAD = 3000;
const LASER_CD = 220;
const LASER_DMG = 16;
const LASER_RANGE = 700;
const PURPLE_MS = 5000;
const NADE_FLIGHT = 600;
const NADE_DMG = 10;
const FIELD_R = 120;
const FIELD_MS = 4000;
const RED_MS = 1500;

type ShotKind = 'spear' | 'rock' | 'bolt' | 'shuriken' | 'ball' | 'mg' | 'drone' | 'pod' | 'rocket';
interface Shot {
  owner: Owner; kind: ShotKind; x: number; y: number; ang: number; speed: number; r: number; dmg: number;
  travelled: number; range: number; hit: Set<Fighter>; live: boolean; born: number; pierce: boolean;
  /** Helix phase (wand bolts), volley index (shuriken). */
  phase: number; volley: Volley | null; idx: number;
  /** World War rocket: the body being carried to the wall. */
  carry: Fighter | null; grownBubbles: Set<number>; stuckUntil: number;
}
interface Volley { hits: boolean[] }
interface Scythe { phase: 'out' | 'spin' | 'back'; x: number; y: number; tx: number; ty: number; born: number; nextTick: number; flyHit: Set<Fighter> }
interface Crack { owner: Owner; pts: { x: number; y: number }[]; tipX: number; tipY: number; until: number; born: number; aimX: number; aimY: number; contact: Map<Fighter, { on: boolean; passes: number }> }
interface Horse { phase: 'roll' | 'park'; ang: number; hp: number; rollUntil: number; parkUntil: number; bumped: Set<Fighter> }
interface Tank { owner: Owner; x: number; y: number; hp: number; until: number; ang: number; spinUntil: number; nextShot: number; born: number }
interface Keg { owner: Owner; x: number; y: number; vx: number; vy: number; focus: number; born: number; spin: number }
interface Drone { x: number; y: number; tx: number; ty: number; parked: boolean; ang: number; nextShot: number }
interface Nade { owner: Owner; sx: number; sy: number; tx: number; ty: number; born: number }
interface Field { owner: Owner; x: number; y: number; until: number; born: number }
interface Fx { kind: 'thrust' | 'hammer' | 'bolt' | 'tracer' | 'laser' | 'smoke' | 'burst'; owner: Owner; x: number; y: number; ang: number; born: number; ms: number; pts?: { x: number; y: number }[]; k?: number; x2?: number; y2?: number }

interface Side {
  readyAt: number;
  scythe: Scythe | null;
  sweepUntil: number;
  sweepNext: number;
  hammerStart: number | null;
  pendingCharge: number | null;
  botHammerRelease: number;
  shield: number; shieldBackAt: number;
  helmet: number; helmetBackAt: number;
  horse: Horse | null;
  fastSpearUntil: number;
  hiddenUntil: number;
  orbitUntil: number;
  orbitHits: Map<Fighter, number>;
  shurikenQueue: { at: number; ang: number; idx: number; volley: Volley }[];
  focus: Map<Fighter, number>;
  lastClickAt: number;
  mg: { phase: 'spin' | 'fire'; start: number; spinMs: number; left: number; nextShot: number } | null;
  rocketAt: number | null; rocketAng: number;
  drone: Drone | null;
  podQueue: { at: number; ang: number }[];
  charges: number; chargeAt: number;
  crackAimSent: number;
}
function makeSide(): Side {
  return {
    readyAt: 0, scythe: null, sweepUntil: 0, sweepNext: 0, hammerStart: null, pendingCharge: null, botHammerRelease: 0,
    shield: SHIELD_HITS, shieldBackAt: 0, helmet: HELMET_HITS, helmetBackAt: 0, horse: null, fastSpearUntil: 0,
    hiddenUntil: 0, orbitUntil: 0, orbitHits: new Map(), shurikenQueue: [], focus: new Map(), lastClickAt: 0,
    mg: null, rocketAt: null, rocketAng: 0, drone: null, podQueue: [], charges: LASER_CHARGES, chargeAt: 0, crackAimSent: 0,
  };
}

/**
 * Time's per-era arsenal: the Click (Time Strike) and E (Bad Time) of all eleven eras, and the
 * kit each era carries (Roman scutum and galea, the Modern drone, the Future charges). Owned by
 * `TimeKit`, which hands it its helpers (`hurt`, `stun`, bubbles…). Online relays are `tmx-a*`:
 * `avc:c` (Viking charge, before the cast), `avk:x:y` (crack aim), `ahd` (burst out of the horse),
 * `arf:x:y` (the Cowboy rifle fired at x,y), `akx:x:y` (keg blew), `adm:x:y` (drone sent).
 */
export class TimeArsenal {
  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private shots: Shot[] = [];
  private cracks: Crack[] = [];
  private tanks: Tank[] = [];
  private kegs: Keg[] = [];
  private nades: Nade[] = [];
  private fields: Field[] = [];
  private fx: Fx[] = [];
  private absorbers = new Map<Fighter, (amount: number) => boolean>();

  constructor(private k: TimeKit) {}

  private side(o: Owner): Side { return this.sides[o]; }
  private era(o: Owner): TimeEraId { return this.k.eraOf(o); }
  private get now(): number { return this.k.now; }
  private on(o: Owner, era: TimeEraId): boolean { return this.k.isTime(o) && this.era(o) === era; }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    for (const [f, a] of this.absorbers) if (f.damageAbsorber === a) f.damageAbsorber = null;
    this.absorbers.clear();
    for (const o of BOTH) {
      const f = this.k.fighter(o);
      if (f && this.side(o).hiddenUntil > 0) f.forceInvisible = false;
      if (f) f.timeIncomingMult = 1;
    }
    this.sides = { player: makeSide(), npc: makeSide() };
    this.shots = [];
    this.cracks = [];
    this.tanks = [];
    this.kegs = [];
    this.nades = [];
    this.fields = [];
    this.fx = [];
  }

  active(): boolean {
    return !!(this.shots.length || this.cracks.length || this.tanks.length || this.kegs.length || this.nades.length
      || this.fields.length || this.fx.length);
  }

  /** The old era's equipment comes off. */
  leaveEra(o: Owner): void {
    const s = this.side(o);
    const f = this.k.fighter(o);
    s.scythe = null;
    s.sweepUntil = 0;
    s.hammerStart = null;
    if (s.horse) this.endHorse(o, false);
    if (s.hiddenUntil > this.now && f) f.forceInvisible = false;
    s.hiddenUntil = 0;
    s.orbitUntil = 0;
    s.shurikenQueue = [];
    s.focus.clear();
    s.mg = null;
    s.rocketAt = null;
    s.drone = null;
    s.podQueue = [];
    if (f) f.timeIncomingMult = 1;
  }

  enterEra(o: Owner): void {
    const s = this.side(o);
    const f = this.k.fighter(o);
    s.shield = SHIELD_HITS; s.helmet = HELMET_HITS;
    s.charges = LASER_CHARGES; s.chargeAt = 0;
    if (this.era(o) === 'modern' && f) s.drone = { x: f.x, y: f.y - 40, tx: f.x, ty: f.y, parked: false, ang: 0, nextShot: 0 };
  }

  busy(o: Owner): boolean {
    const s = this.side(o);
    return !!(s.horse || s.mg || s.rocketAt !== null || s.hammerStart !== null || s.hiddenUntil > this.now);
  }

  hidden(o: Owner): boolean { return this.k.isTime(o) && this.side(o).hiddenUntil > this.now; }

  hold(o: Owner): ArmHold {
    const s = this.side(o);
    if (s.hammerStart !== null || s.rocketAt !== null) return 'brace';
    if (s.mg) return s.mg.phase === 'fire' ? 'spray' : 'charge';
    if (s.horse) return 'ride';
    switch (this.era(o)) {
      case 'medieval': case 'renaissance': case 'cowboy': case 'worldwar': case 'future': return 'gun';
      default: return null;
    }
  }

  label(o: Owner): string | null {
    const s = this.side(o);
    if (s.horse) return 'Burst Out!';
    if (this.era(o) === 'future' && s.charges < 2) return 'Arc Grenade (2 charges)';
    return null;
  }

  locksAbilities(o: Owner): boolean { return !!this.side(o).mg; }

  speedMult(o: Owner): number {
    const s = this.side(o);
    let m = 1;
    if (s.mg) m *= MG_SLOW;
    if (s.hammerStart !== null) m *= 0.7;
    return m;
  }

  moveOf(o: Owner): { vx: number; vy: number; until: number } | 'held' | null {
    const s = this.side(o);
    if (s.horse) {
      if (s.horse.phase === 'park') return 'held';
      return { vx: Math.cos(s.horse.ang) * HORSE_SPEED, vy: Math.sin(s.horse.ang) * HORSE_SPEED, until: s.horse.rollUntil };
    }
    if (s.rocketAt !== null) return 'held';
    return null;
  }

  /** The Future laser's cells. */
  chargesOf(o: Owner): AbilityCharges | null {
    if (this.era(o) !== 'future') return null;
    const s = this.side(o);
    return { have: s.charges, max: LASER_CHARGES, next: s.charges < LASER_CHARGES ? Phaser.Math.Clamp((this.now - s.chargeAt) / LASER_RELOAD, 0, 1) : 0 };
  }

  barRatio(o: Owner, abilityId: string): number | null {
    const s = this.side(o);
    const now = this.now;
    if (abilityId === TIME_ID.click) {
      switch (this.era(o)) {
        case 'future': return Math.min(1, (s.charges + (s.charges < LASER_CHARGES ? Phaser.Math.Clamp((now - s.chargeAt) / LASER_RELOAD, 0, 1) : 0)) / LASER_CHARGES);
        case 'cowboy': {
          let best = 0;
          for (const v of s.focus.values()) best = Math.max(best, v);
          return best / FOCUS_FIRE;
        }
        case 'viking': return s.hammerStart !== null ? Phaser.Math.Clamp((now - s.hammerStart) / HAMMER_FULL_MS, 0, 1) : null;
        case 'worldwar': return s.mg ? (s.mg.phase === 'spin' ? Phaser.Math.Clamp((now - s.mg.start) / s.mg.spinMs, 0, 1) : s.mg.left / MG_ROUNDS) : null;
        default: return null;
      }
    }
    if (abilityId === TIME_ID.e && s.horse) return 1;
    return null;
  }

  cancel(o: Owner): string[] {
    const s = this.side(o);
    const out: string[] = [];
    if (s.hammerStart !== null) { s.hammerStart = null; out.push('War Hammer'); }
    if (s.mg) { s.mg = null; out.push('Machine Gun'); }
    if (s.rocketAt !== null) { s.rocketAt = null; out.push('Rocket Launcher'); }
    return out;
  }

  // ── Input ──────────────────────────────────────────────────────────────────

  pointer(o: Owner, down: boolean, pressed: boolean, released: boolean, ctx: () => CastContext, _mx: number, _my: number): void {
    const s = this.side(o);
    const f = this.k.fighter(o);
    if (this.k.stoppedOut(o)) { s.hammerStart = null; return; }
    if (this.era(o) === 'viking') {
      if (pressed && s.hammerStart === null && this.now >= s.readyAt) s.hammerStart = this.now;
      if (released && s.hammerStart !== null) {
        const c = Phaser.Math.Clamp((this.now - s.hammerStart) / HAMMER_FULL_MS, 0, 1);
        this.k.send(`tmx-avc:${c.toFixed(2)}`);
        s.pendingCharge = c;
        s.hammerStart = null;
        f.castAbility(TIME_ID.click, ctx());
      }
      return;
    }
    if (pressed) f.castAbility(TIME_ID.click, ctx());
    void down;
  }

  /** E while a recastable E is out (the horse). Returns true if it took the press. */
  recastE(o: Owner, _mx: number, _my: number): boolean {
    const s = this.side(o);
    if (s.horse) { this.burstHorse(o); return true; }
    return false;
  }

  // ── Click ──────────────────────────────────────────────────────────────────

  click(o: Owner, tx: number, ty: number): void {
    const s = this.side(o);
    const f = this.k.fighter(o);
    const sim = this.k.simulates(o);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const gate = (): boolean => sim && this.now < s.readyAt;
    switch (this.era(o)) {
      case 'tribal': {
        if (gate()) return;
        s.readyAt = this.now + SPEAR_CD;
        const d = Phaser.Math.Clamp(Math.hypot(tx - f.x, ty - f.y), SPEAR_MIN, SPEAR_MAX);
        this.spawn(o, 'spear', f.x, f.y, ang, SPEAR_SPEED, 6, SPEAR_PASS_DMG, d, true);
        this.k.sfx(o, 'spear-throw', f.x, 1.1, 0.6);
        this.k.avatarOf(o)?.play('punch', ang);
        break;
      }
      case 'farmer': {
        if (s.scythe) {
          if (s.scythe.phase !== 'back') { s.scythe.phase = 'back'; s.scythe.flyHit.clear(); this.k.sfx(o, 'whoosh', f.x, 0.9, 0.5); }
          return;
        }
        if (gate()) return;
        const d = Phaser.Math.Clamp(Math.hypot(tx - f.x, ty - f.y), 60, 520);
        const p = this.k.clamp(f.x + Math.cos(ang) * d, f.y + Math.sin(ang) * d, 20);
        s.scythe = { phase: 'out', x: f.x, y: f.y, tx: p.x, ty: p.y, born: this.now, nextTick: 0, flyHit: new Set() };
        this.k.sfx(o, 'slash', f.x, 0.9, 0.6);
        this.k.avatarOf(o)?.play('sweep', ang);
        break;
      }
      case 'medieval': {
        if (gate()) return;
        s.readyAt = this.now + WAND_CD;
        for (const ph of [0, Math.PI]) {
          const sh = this.spawn(o, 'bolt', f.x, f.y, ang, WAND_SPEED, 6, WAND_DMG, WAND_RANGE, false);
          sh.phase = ph;
        }
        this.k.sfx(o, 'incantation', f.x, 1.3, 0.45);
        this.k.avatarOf(o)?.play('punch', ang);
        break;
      }
      case 'viking': {
        if (gate()) return;
        const c = s.pendingCharge ?? 0;
        s.pendingCharge = null;
        s.readyAt = this.now + HAMMER_CD;
        this.swingHammer(o, ang, c);
        break;
      }
      case 'roman': {
        if (gate()) return;
        s.readyAt = this.now + (this.now < s.fastSpearUntil ? THRUST_FAST_CD : THRUST_CD);
        this.thrust(o, ang);
        break;
      }
      case 'dynasty': {
        if (gate()) return;
        s.readyAt = this.now + SHURIKEN_CD;
        const volley: Volley = { hits: [false, false, false] };
        for (let i = 0; i < 3; i++) s.shurikenQueue.push({ at: this.now + i * SHURIKEN_GAP, ang, idx: i, volley });
        this.k.avatarOf(o)?.play('punch', ang);
        break;
      }
      case 'renaissance': {
        if (gate()) return;
        s.readyAt = this.now + BOLT_CD;
        this.lightning(o, ang);
        break;
      }
      case 'cowboy': {
        if (sim && this.now - s.lastClickAt < CLICK_GAP) return;
        s.lastClickAt = this.now;
        this.cowboyClick(o, tx, ty);
        break;
      }
      case 'worldwar': {
        if (s.mg || gate()) return;
        const spin = MG_SPIN_MS * (this.k.inOwnYellow(o) ? 0.5 : 1);
        s.mg = { phase: 'spin', start: this.now, spinMs: spin, left: MG_ROUNDS, nextShot: 0 };
        this.k.sfx(o, 'engine', f.x, 1.6, 0.4);
        break;
      }
      case 'modern': {
        if (!s.drone) this.enterEra(o);
        const d = s.drone!;
        const p = this.k.clamp(tx, ty, 20);
        d.tx = p.x; d.ty = p.y; d.parked = true;
        this.k.sfx(o, 'drone-buzz', p.x, 1.2, 0.4);
        break;
      }
      case 'future': {
        if (gate()) return;
        if (sim && s.charges < 1) { Sfx.play('ui-denied', { volume: 0.25 }); return; }
        s.readyAt = this.now + LASER_CD;
        if (s.charges === LASER_CHARGES) s.chargeAt = this.now;
        s.charges = Math.max(0, s.charges - 1);
        this.laserShot(o, ang);
        break;
      }
    }
  }

  // ── E ──────────────────────────────────────────────────────────────────────

  heavy(o: Owner, tx: number, ty: number): void {
    const s = this.side(o);
    const f = this.k.fighter(o);
    const sim = this.k.simulates(o);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const scale = (ms: number): void => { if (sim) f.scaleStampedCooldown(TIME_ID.e, ms / 10000); };
    switch (this.era(o)) {
      case 'tribal': {
        scale(7000);
        for (let i = 0; i < ROCKS; i++) {
          const a = ang + (i / (ROCKS - 1) - 0.5) * 2 * ROCK_SPREAD + (Math.random() - 0.5) * 0.08;
          this.spawn(o, 'rock', f.x, f.y, a, 680 + Math.random() * 80, 5, ROCK_DMG, ROCK_RANGE * (0.85 + Math.random() * 0.2), false);
        }
        this.k.sfx(o, 'whip', f.x, 1.2, 0.6);
        this.k.avatarOf(o)?.play('dash', ang);
        break;
      }
      case 'farmer': {
        scale(9000);
        s.sweepUntil = this.now + SWEEP_MS;
        s.sweepNext = this.now;
        this.k.sfx(o, 'flail-swing', f.x, 0.8, 0.6);
        this.k.avatarOf(o)?.play('sweep', ang);
        break;
      }
      case 'medieval': {
        scale(8000);
        const mine = this.k.bubbles.filter((b) => b.owner === o);
        if (mine.length === 0) {
          if (sim) { f.resetCooldown(TIME_ID.e); if (o === 'player') Sfx.play('ui-denied', { volume: 0.3 }); }
          return;
        }
        let best = mine[0];
        for (const b of mine) if (Math.hypot(b.x - f.x, b.y - f.y) < Math.hypot(best.x - f.x, best.y - f.y)) best = b;
        if (sim) this.k.moveBubble(best, tx, ty);
        this.k.giveAura(o, best.kind);
        this.k.sfx(o, 'portal', tx, 1.2, 0.5);
        this.k.avatarOf(o)?.play('raise');
        break;
      }
      case 'viking': {
        scale(10000);
        this.cracks.push({
          owner: o, pts: [{ x: f.x, y: f.y }], tipX: f.x, tipY: f.y, until: this.now + CRACK_MS, born: this.now,
          aimX: tx, aimY: ty, contact: new Map(),
        });
        this.k.sfx(o, 'quake', f.x, 1, 0.7);
        this.k.shake(o, 160, 0.007);
        this.k.avatarOf(o)?.play('slam', ang);
        break;
      }
      case 'roman': {
        scale(12000);
        s.horse = { phase: 'roll', ang, hp: HORSE_HP, rollUntil: this.now + HORSE_ROLL_MS, parkUntil: 0, bumped: new Set() };
        this.installAbsorber(o);
        this.k.sfx(o, 'craft-complete', f.x, 0.8, 0.5);
        break;
      }
      case 'dynasty': {
        scale(12000);
        s.hiddenUntil = this.now + SMOKE_MS;
        f.forceInvisible = true;
        f.setAlpha(0);
        this.fx.push({ kind: 'smoke', owner: o, x: f.x, y: f.y, ang: 0, born: this.now, ms: 1400 });
        this.k.sfx(o, 'smoke', f.x, 1, 0.7);
        break;
      }
      case 'renaissance': {
        scale(14000);
        for (let i = this.tanks.length - 1; i >= 0; i--) if (this.tanks[i].owner === o) this.tanks.splice(i, 1);
        const p = this.k.clamp(tx, ty, 34);
        this.tanks.push({ owner: o, x: p.x, y: p.y, hp: TANK_HP, until: this.now + TANK_LIFE, ang, spinUntil: 0, nextShot: this.now + 900, born: this.now });
        this.k.sfx(o, 'gear-turn', p.x, 0.8, 0.7);
        this.k.avatarOf(o)?.play('flex');
        break;
      }
      case 'cowboy': {
        scale(9000);
        this.kegs.push({ owner: o, x: f.x + Math.cos(ang) * 26, y: f.y + Math.sin(ang) * 26, vx: Math.cos(ang) * KEG_SPEED, vy: Math.sin(ang) * KEG_SPEED, focus: 0, born: this.now, spin: 0 });
        this.k.sfx(o, 'whoosh', f.x, 0.7, 0.6);
        this.k.avatarOf(o)?.play('punch', ang);
        break;
      }
      case 'worldwar': {
        scale(12000);
        s.rocketAt = this.now + ROCKET_WIND;
        s.rocketAng = ang;
        this.k.sfx(o, 'reload', f.x, 0.8, 0.6);
        break;
      }
      case 'modern': {
        scale(10000);
        if (!s.drone) this.enterEra(o);
        for (let i = 0; i < POD_ROCKETS; i++) {
          s.podQueue.push({ at: this.now + i * POD_GAP, ang: Math.atan2(ty - s.drone!.y, tx - s.drone!.x) + (Math.random() - 0.5) * 2 * POD_SPREAD });
        }
        break;
      }
      case 'future': {
        scale(8000);
        if (sim && s.charges < 2) { f.resetCooldown(TIME_ID.e); if (o === 'player') Sfx.play('ui-denied', { volume: 0.3 }); return; }
        if (s.charges === LASER_CHARGES) s.chargeAt = this.now;
        s.charges = Math.max(0, s.charges - 2);
        const p = this.k.clamp(tx, ty, 20);
        this.nades.push({ owner: o, sx: f.x, sy: f.y, tx: p.x, ty: p.y, born: this.now });
        this.k.sfx(o, 'grenade-throw', f.x, 1.2, 0.6);
        this.k.avatarOf(o)?.play('punch', ang);
        break;
      }
    }
  }

  // ── Shots ──────────────────────────────────────────────────────────────────

  private spawn(o: Owner, kind: ShotKind, x: number, y: number, ang: number, speed: number, r: number, dmg: number, range: number, pierce: boolean): Shot {
    const sh: Shot = {
      owner: o, kind, x: x + Math.cos(ang) * 22, y: y + Math.sin(ang) * 22, ang, speed, r, dmg, travelled: 0, range,
      hit: new Set(), live: this.k.simulates(o), born: this.now, pierce, phase: 0, volley: null, idx: 0, carry: null,
      grownBubbles: new Set(), stuckUntil: 0,
    };
    this.shots.push(sh);
    return sh;
  }

  private tickShots(dt: number): void {
    const b = this.k.api.bounds;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const sh = this.shots[i];
      if (sh.stuckUntil > 0) { if (this.now >= sh.stuckUntil) this.shots.splice(i, 1); continue; }
      if (this.k.frozen()) continue;
      const m = this.k.projMult(sh.owner, sh.x, sh.y);
      const step = sh.speed * m * dt;
      const ox = sh.x, oy = sh.y;
      // The rocket with a passenger: carry it to the wall.
      if (sh.kind === 'rocket' && sh.carry) {
        const t = sh.carry;
        sh.x += Math.cos(sh.ang) * ROCKET_CARRY * dt;
        sh.y += Math.sin(sh.ang) * ROCKET_CARRY * dt;
        const r = this.k.alive(t) ? this.k.bodyR(t) : 16;
        if (sh.x - r <= b.left || sh.x + r >= b.right || sh.y - r <= b.top || sh.y + r >= b.bottom) {
          if (sh.live && this.k.alive(t)) this.k.stun(t, ROCKET_STUN, sh.owner);
          this.k.weaponBlast(sh.owner, sh.x, sh.y, this.k.splash(sh.owner, 70), ROCKET_WALL_DMG, t);
          const fx = this.k.gfx(sh.owner);
          fx.detonate(sh.x, sh.y, this.k.splash(sh.owner, 70), { tones: this.k.tones(sh.owner), shells: 2, smoke: 2, duration: 420 });
          this.k.sfx(sh.owner, 'explosion-medium', sh.x, 1, 0.7);
          this.k.shake(sh.owner, 200, 0.008);
          this.shots.splice(i, 1);
        }
        continue;
      }
      sh.x += Math.cos(sh.ang) * step;
      sh.y += Math.sin(sh.ang) * step;
      sh.travelled += step;
      // Helix bolts weave across the line of flight.
      let hx = sh.x, hy = sh.y;
      if (sh.kind === 'bolt') {
        const w = Math.sin(sh.travelled / 26 + sh.phase) * WAND_AMP;
        hx += Math.cos(sh.ang + Math.PI / 2) * w;
        hy += Math.sin(sh.ang + Math.PI / 2) * w;
        if (sh.live) {
          for (const bub of this.k.bubbles) {
            if (bub.owner !== sh.owner || sh.grownBubbles.has(bub.id) || !this.k.inside(hx, hy, bub)) continue;
            sh.grownBubbles.add(bub.id);
            this.k.growBubble(bub, BUBBLE_GROW);
          }
        }
      }
      let dead = !b.contains(sh.x, sh.y) || sh.travelled >= sh.range;
      for (const t of this.k.targetsOf(sh.owner)) {
        if (sh.hit.has(t)) continue;
        const reach = this.k.bodyR(t) + sh.r;
        const touch = sh.kind === 'bolt' ? Math.hypot(t.x - hx, t.y - hy) <= reach : this.k.segDist(t.x, t.y, ox, oy, sh.x, sh.y) <= reach;
        if (!touch) continue;
        sh.hit.add(t);
        this.shotHit(sh, t);
        if (!sh.pierce) { dead = true; break; }
      }
      if (!dead && sh.kind === 'rocket' && sh.carry) continue;
      // Renaissance: cannonballs and nothing else hurt their own tank? No — shots only hit foes.
      if (dead) {
        if (sh.kind === 'spear') this.spearLands(sh, i);
        else if (sh.kind === 'pod') {
          this.k.weaponBlast(sh.owner, sh.x, sh.y, this.k.splash(sh.owner, 40), sh.hit.size ? 0 : POD_DMG * 0.5);
          this.k.gfx(sh.owner).flash(sh.x, sh.y, 20, 9, this.k.tones(sh.owner));
          this.shots.splice(i, 1);
        } else if (sh.kind === 'rocket' && sh.carry) {
          // keep flying with its passenger
        } else {
          this.shots.splice(i, 1);
        }
      }
    }
  }

  private shotHit(sh: Shot, t: Fighter): void {
    const fx = this.k.gfx(sh.owner);
    fx.flash(t.x, t.y, sh.kind === 'rocket' ? 26 : 12, 9, this.k.tones(sh.owner));
    if (!sh.live) {
      if (sh.kind === 'rocket') sh.carry = t;
      return;
    }
    switch (sh.kind) {
      case 'bolt':
        this.k.weaponHurt(sh.owner, t, sh.dmg, t.x, t.y);
        this.k.hex(t, sh.owner, HEX_MS);
        break;
      case 'shuriken': {
        const v = sh.volley;
        let dmg = SHURIKEN_DMG[0];
        if (v) {
          if (sh.idx === 1 && v.hits[0]) dmg = SHURIKEN_DMG[1];
          if (sh.idx === 2 && v.hits[0] && v.hits[1]) dmg = SHURIKEN_DMG[2];
          v.hits[sh.idx] = true;
        }
        this.k.weaponHurt(sh.owner, t, dmg, t.x, t.y);
        break;
      }
      case 'rocket':
        this.k.weaponHurt(sh.owner, t, sh.dmg, t.x, t.y);
        sh.carry = t;
        sh.x = t.x; sh.y = t.y;
        this.k.knock(t, Math.cos(sh.ang) * ROCKET_CARRY, Math.sin(sh.ang) * ROCKET_CARRY, this.msToWall(t.x, t.y, sh.ang, ROCKET_CARRY), sh.owner);
        this.k.sfx(sh.owner, 'hit-heavy', t.x, 0.8, 0.7);
        break;
      case 'pod':
        this.k.weaponHurt(sh.owner, t, sh.dmg, t.x, t.y);
        this.k.weaponBlast(sh.owner, sh.x, sh.y, this.k.splash(sh.owner, 40), POD_DMG * 0.5, t);
        break;
      default:
        this.k.weaponHurt(sh.owner, t, sh.dmg, t.x, t.y);
    }
  }

  /** How long a body carried along `ang` at `speed` takes to reach the arena wall. */
  private msToWall(x: number, y: number, ang: number, speed: number): number {
    const b = this.k.api.bounds;
    const c = Math.cos(ang), s = Math.sin(ang);
    let d = Infinity;
    if (c > 0.01) d = Math.min(d, (b.right - x) / c);
    if (c < -0.01) d = Math.min(d, (b.left - x) / c);
    if (s > 0.01) d = Math.min(d, (b.bottom - y) / s);
    if (s < -0.01) d = Math.min(d, (b.top - y) / s);
    return Phaser.Math.Clamp((d / speed) * 1000 + 60, 60, 2500);
  }

  /** The spear ends its flight: a direct hit if it lands inside someone. */
  private spearLands(sh: Shot, i: number): void {
    const t = this.k.nearest(this.k.targetsOf(sh.owner), sh.x, sh.y, 999);
    if (t && Math.hypot(t.x - sh.x, t.y - sh.y) <= this.k.bodyR(t) + 8) {
      if (sh.live) this.k.weaponHurt(sh.owner, t, sh.hit.has(t) ? SPEAR_DIRECT_DMG - SPEAR_PASS_DMG : SPEAR_DIRECT_DMG, t.x, t.y);
      this.k.gfx(sh.owner).flash(t.x, t.y, 22, 9, this.k.tones(sh.owner));
      this.k.sfx(sh.owner, 'hit-heavy', t.x, 1.1, 0.6);
      this.shots.splice(i, 1);
      return;
    }
    sh.stuckUntil = this.now + 1500;
  }

  private tickQueues(): void {
    const now = this.now;
    for (const o of BOTH) {
      const s = this.side(o);
      const f = this.k.fighter(o);
      if (!this.k.alive(f)) { s.shurikenQueue = []; s.podQueue = []; continue; }
      while (s.shurikenQueue.length && now >= s.shurikenQueue[0].at) {
        const q = s.shurikenQueue.shift()!;
        const sh = this.spawn(o, 'shuriken', f.x, f.y, q.ang, SHURIKEN_SPEED, 7, SHURIKEN_DMG[0], SHURIKEN_RANGE, false);
        sh.volley = q.volley; sh.idx = q.idx;
        this.k.sfx(o, 'card-throw', f.x, 1.3 + q.idx * 0.1, 0.45);
      }
      while (s.podQueue.length && now >= s.podQueue[0].at) {
        const q = s.podQueue.shift()!;
        const d = s.drone;
        if (!d) continue;
        const sh = this.spawn(o, 'pod', d.x - Math.cos(q.ang) * 22, d.y - Math.sin(q.ang) * 22, q.ang, 600, 6, POD_DMG, 520, false);
        void sh;
        this.k.sfx(o, 'mortar-launch', d.x, 1.6, 0.35);
      }
    }
  }

  // ── Farmer ─────────────────────────────────────────────────────────────────

  private tickScythes(dt: number): void {
    const now = this.now;
    for (const o of BOTH) {
      const s = this.side(o);
      const sc = s.scythe;
      const f = this.k.fighter(o);
      if (sc && !this.k.frozen()) {
        if (!this.k.alive(f)) { s.scythe = null; continue; }
        if (now - sc.born > SCYTHE_MAX_MS && sc.phase !== 'back') { sc.phase = 'back'; sc.flyHit.clear(); }
        const m = this.k.projMult(o, sc.x, sc.y);
        if (sc.phase === 'out' || sc.phase === 'back') {
          const tx = sc.phase === 'out' ? sc.tx : f.x, ty = sc.phase === 'out' ? sc.ty : f.y;
          const sp = (sc.phase === 'out' ? SCYTHE_OUT_SPEED : SCYTHE_BACK_SPEED) * m * dt;
          const d = Math.hypot(tx - sc.x, ty - sc.y);
          const ox = sc.x, oy = sc.y;
          if (d <= sp) { sc.x = tx; sc.y = ty; } else { sc.x += ((tx - sc.x) / d) * sp; sc.y += ((ty - sc.y) / d) * sp; }
          for (const t of this.k.targetsOf(o)) {
            if (sc.flyHit.has(t)) continue;
            if (this.k.segDist(t.x, t.y, ox, oy, sc.x, sc.y) > this.k.bodyR(t) + 22) continue;
            sc.flyHit.add(t);
            this.k.weaponHurt(o, t, SCYTHE_FLY_DMG, t.x, t.y);
            this.k.gfx(o).flash(t.x, t.y, 12, 9, this.k.tones(o));
          }
          if (d <= sp) {
            if (sc.phase === 'out') { sc.phase = 'spin'; sc.nextTick = now; }
            else { s.scythe = null; s.readyAt = now + SCYTHE_CD; continue; }
          }
        } else if (now >= sc.nextTick) {
          sc.nextTick = now + SCYTHE_SPIN_MS / Math.max(1, m);
          for (const t of this.k.targetsOf(o)) {
            if (Math.hypot(t.x - sc.x, t.y - sc.y) > SCYTHE_SPIN_R + this.k.bodyR(t)) continue;
            this.k.weaponHurt(o, t, SCYTHE_SPIN_DMG, sc.x, sc.y);
          }
        }
      }
      // The reaping sweep: around the scythe if it is out, else around you.
      if (now < s.sweepUntil && this.k.alive(f) && !this.k.frozen() && now >= s.sweepNext) {
        s.sweepNext = now + SWEEP_TICK;
        const cx = s.scythe ? s.scythe.x : f.x, cy = s.scythe ? s.scythe.y : f.y;
        let healed = 0;
        for (const t of this.k.targetsOf(o)) {
          if (Math.hypot(t.x - cx, t.y - cy) > SWEEP_R + this.k.bodyR(t) * 0.5) continue;
          healed += this.k.weaponHurt(o, t, SWEEP_DMG, cx, cy);
        }
        if (healed > 0 && this.k.owns(f) && this.k.simulates(o)) f.heal(Math.max(1, Math.round(healed * 0.5)));
      }
    }
  }

  // ── Viking ─────────────────────────────────────────────────────────────────

  private swingHammer(o: Owner, ang: number, c: number): void {
    const f = this.k.fighter(o);
    const dmg = 10 + 18 * c;
    const stun = 400 + 1000 * c;
    const reach = HAMMER_REACH + 20 * c;
    for (const t of this.k.targetsOf(o)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d > reach + this.k.bodyR(t)) continue;
      if (Math.abs(this.k.angDiff(Math.atan2(t.y - f.y, t.x - f.x), ang)) > HAMMER_ARC && d > this.k.bodyR(t) + 10) continue;
      if (this.k.simulates(o)) {
        this.k.weaponHurt(o, t, dmg, t.x, t.y);
        this.k.stun(t, stun, o);
        const a = Math.atan2(t.y - f.y, t.x - f.x);
        this.k.knock(t, Math.cos(a) * 260, Math.sin(a) * 260, 160, o);
      }
      this.k.gfx(o).flash(t.x, t.y, 18 + 10 * c, 9, this.k.tones(o));
    }
    this.fx.push({ kind: 'hammer', owner: o, x: f.x, y: f.y, ang, born: this.now, ms: 260, k: c });
    this.k.sfx(o, 'stone-slam', f.x, 1.2 - 0.3 * c, 0.6 + 0.3 * c);
    this.k.shake(o, 90 + 120 * c, 0.004 + 0.006 * c);
    this.k.avatarOf(o)?.play('sweep', ang, 300);
  }

  private tickCracks(dt: number): void {
    const now = this.now;
    for (let i = this.cracks.length - 1; i >= 0; i--) {
      const c = this.cracks[i];
      if (now >= c.until + CRACK_LINGER) { this.cracks.splice(i, 1); continue; }
      if (now >= c.until || this.k.frozen()) continue;
      // The tip chases the live cursor (the bot's target; a replica's relayed aim).
      if (this.k.simulates(c.owner) && c.owner === 'player') {
        const p = this.k.aimPoint('player');
        c.aimX = p.x; c.aimY = p.y;
        const s = this.side('player');
        if (now >= s.crackAimSent) { s.crackAimSent = now + 150; this.k.send(`tmx-avk:${Math.round(this.k.mx(p.x))}:${Math.round(p.y)}`); }
      } else if (this.k.simulates(c.owner)) {
        const tg = this.k.nearest(this.k.targetsOf(c.owner), c.tipX, c.tipY);
        if (tg) { c.aimX = tg.x; c.aimY = tg.y; }
      }
      const d = Math.hypot(c.aimX - c.tipX, c.aimY - c.tipY);
      const step = CRACK_SPEED * dt;
      if (d > 4) {
        c.tipX += ((c.aimX - c.tipX) / d) * Math.min(step, d);
        c.tipY += ((c.aimY - c.tipY) / d) * Math.min(step, d);
        const last = c.pts[c.pts.length - 1];
        if (Math.hypot(c.tipX - last.x, c.tipY - last.y) >= 12) c.pts.push({ x: c.tipX, y: c.tipY });
      }
      for (const t of this.k.targetsOf(c.owner)) {
        const st = c.contact.get(t) ?? { on: false, passes: 0 };
        const dt2 = Math.hypot(t.x - c.tipX, t.y - c.tipY);
        if (!st.on && dt2 <= this.k.bodyR(t) + 18) {
          st.on = true;
          st.passes++;
          if (this.k.simulates(c.owner)) {
            this.k.weaponHurt(c.owner, t, CRACK_DMG, t.x, t.y);
            this.k.stun(t, st.passes >= 2 ? CRACK_BIG_STUN : CRACK_STUN, c.owner);
          }
          this.k.gfx(c.owner).flash(t.x, t.y, st.passes >= 2 ? 30 : 16, 9, this.k.tones(c.owner));
          this.k.sfx(c.owner, st.passes >= 2 ? 'status-stun' : 'rock-throw', t.x, 1, 0.6);
        } else if (st.on && dt2 > this.k.bodyR(t) + 44) {
          st.on = false;
        }
        c.contact.set(t, st);
      }
    }
  }

  // ── Roman ──────────────────────────────────────────────────────────────────

  private thrust(o: Owner, ang: number): void {
    const f = this.k.fighter(o);
    const c = Math.cos(ang), sn = Math.sin(ang);
    const ax = f.x + c * 18, ay = f.y + sn * 18;
    const bx = ax + c * THRUST_REACH, by = ay + sn * THRUST_REACH;
    for (const t of this.k.targetsOf(o)) {
      if (this.k.segDist(t.x, t.y, ax, ay, bx, by) > this.k.bodyR(t) + 10) continue;
      const along = (t.x - ax) * c + (t.y - ay) * sn;
      const tip = along >= THRUST_REACH * 0.62;
      this.k.weaponHurt(o, t, tip ? THRUST_TIP_DMG : THRUST_DMG, t.x, t.y);
      this.k.gfx(o).flash(t.x, t.y, tip ? 18 : 10, 9, this.k.tones(o));
    }
    this.fx.push({ kind: 'thrust', owner: o, x: f.x, y: f.y, ang, born: this.now, ms: 200 });
    this.k.sfx(o, 'stab', f.x, 1.1, 0.55);
    this.k.avatarOf(o)?.play('punch', ang, 220);
  }

  /** Scutum (front, 3 shots) then galea (any side, 3 shots) — shared-group projectiles only. */
  blocksProjectile(proj: Projectile): boolean {
    if (!proj.active || proj.isHeal) return false;
    const holder: Owner = proj.isFromPlayer ? 'npc' : 'player';
    if (!this.on(holder, 'roman')) return false;
    const f = this.k.fighter(holder);
    if (!this.k.alive(f)) return false;
    const s = this.side(holder);
    const facing = this.k.aimAngle(holder);
    const a = Math.atan2(proj.y - f.y, proj.x - f.x);
    let blocked = false;
    if (s.shield > 0 && Math.abs(this.k.angDiff(a, facing)) <= 1.2) {
      s.shield--;
      if (s.shield === 0) { s.shieldBackAt = this.now + SHIELD_BACK_MS; this.k.sfx(holder, 'shield-break', f.x, 1, 0.7); }
      else this.k.sfx(holder, 'shield-block', f.x, 1, 0.5);
      blocked = true;
    } else if (s.helmet > 0) {
      s.helmet--;
      if (s.helmet === 0) { s.helmetBackAt = this.now + HELMET_BACK_MS; this.k.sfx(holder, 'shield-break', f.x, 1.3, 0.6); }
      else this.k.sfx(holder, 'clang', f.x, 1.2, 0.5);
      blocked = true;
    }
    if (!blocked) return false;
    this.k.gfx(holder).flash(proj.x, proj.y, 12, 9, this.k.tones(holder));
    proj.setActive(false).setVisible(false);
    (proj.body as Phaser.Physics.Arcade.Body | null)?.stop();
    return true;
  }

  private installAbsorber(o: Owner): void {
    const f = this.k.fighter(o);
    if (!f || !this.k.owns(f)) return;
    let a = this.absorbers.get(f);
    if (!a) {
      a = (amount: number): boolean => {
        const h = this.side(o).horse;
        if (!h || this.k.fighter(o) !== f) return false;
        h.hp -= amount;
        this.k.gfx(o).flash(f.x, f.y - 6, 14, 9, this.k.tones(o));
        if (h.hp <= 0) this.endHorse(o, false);
        return true;
      };
      this.absorbers.set(f, a);
    }
    f.damageAbsorber = a;
  }

  private tickHorses(dt: number): void {
    const now = this.now;
    for (const o of BOTH) {
      const s = this.side(o);
      const h = s.horse;
      const f = this.k.fighter(o);
      if (!h) {
        if (s.shield === 0 && now >= s.shieldBackAt) s.shield = SHIELD_HITS;
        if (s.helmet === 0 && now >= s.helmetBackAt) s.helmet = HELMET_HITS;
        continue;
      }
      if (!this.k.alive(f)) { this.endHorse(o, false); continue; }
      if (h.phase === 'roll') {
        if (o === 'npc' && this.k.owns(f) && !this.k.frozen()) {
          const p = this.k.clamp(f.x + Math.cos(h.ang) * HORSE_SPEED * dt, f.y + Math.sin(h.ang) * HORSE_SPEED * dt, this.k.bodyR(f));
          f.setPosition(p.x, p.y);
        }
        for (const t of this.k.targetsOf(o)) {
          if (h.bumped.has(t) || Math.hypot(t.x - f.x, t.y - f.y) > this.k.bodyR(t) + 34) continue;
          h.bumped.add(t);
          if (this.k.simulates(o)) {
            this.k.weaponHurt(o, t, HORSE_BUMP, t.x, t.y);
            this.k.knock(t, Math.cos(h.ang) * 320, Math.sin(h.ang) * 320, 180, o);
          }
          this.k.sfx(o, 'hit-medium', t.x, 0.8, 0.6);
        }
        if (now >= h.rollUntil) { h.phase = 'park'; h.parkUntil = now + HORSE_PARK_MS; }
      } else if (now >= h.parkUntil && this.k.simulates(o)) {
        this.burstHorse(o);
      }
    }
  }

  private burstHorse(o: Owner, relay = true): void {
    const s = this.side(o);
    const f = this.k.fighter(o);
    if (!s.horse) return;
    this.endHorse(o, true);
    if (!f) return;
    this.k.weaponBlast(o, f.x, f.y, this.k.splash(o, HORSE_BURST_R), HORSE_BURST_DMG);
    s.fastSpearUntil = this.now + FAST_SPEAR_MS;
    const fx = this.k.gfx(o);
    fx.detonate(f.x, f.y, this.k.splash(o, HORSE_BURST_R) * 0.8, { tones: this.k.tones(o), shells: 4, smoke: 2, duration: 460 });
    this.fx.push({ kind: 'burst', owner: o, x: f.x, y: f.y, ang: 0, born: this.now, ms: 700 });
    this.k.sfx(o, 'explosion-small', f.x, 0.9, 0.8);
    this.k.shake(o, 180, 0.008);
    this.k.avatarOf(o)?.play('raise');
    if (relay && o === 'player') this.k.send('tmx-ahd');
  }

  private endHorse(o: Owner, _burst: boolean): void {
    const s = this.side(o);
    const f = this.k.fighter(o);
    if (s.horse && f && !_burst) {
      this.fx.push({ kind: 'burst', owner: o, x: f.x, y: f.y, ang: 0, born: this.now, ms: 700 });
      this.k.sfx(o, 'shield-break', f.x, 0.7, 0.7);
    }
    s.horse = null;
    if (f) {
      const a = this.absorbers.get(f);
      if (a && f.damageAbsorber === a) f.damageAbsorber = null;
    }
  }

  // ── Dynasty ────────────────────────────────────────────────────────────────

  private tickDynasty(dt: number): void {
    const now = this.now;
    for (const o of BOTH) {
      const s = this.side(o);
      const f = this.k.fighter(o);
      if (s.hiddenUntil > 0 && now >= s.hiddenUntil) {
        s.hiddenUntil = 0;
        if (f) {
          f.forceInvisible = false;
          f.setAlpha(1);
          s.orbitUntil = now + ORBIT_MS;
          s.orbitHits.clear();
          this.fx.push({ kind: 'smoke', owner: o, x: f.x, y: f.y, ang: 0, born: now, ms: 900 });
          this.k.sfx(o, 'blink', f.x, 1, 0.6);
        }
      }
      if (s.hiddenUntil > now && f) { f.forceInvisible = true; f.setAlpha(0); }
      if (now < s.orbitUntil && this.k.alive(f) && !this.k.frozen()) {
        const spin = this.orbitAngle(o);
        void dt;
        for (let i = 0; i < 3; i++) {
          const a = spin + (i / 3) * TAU;
          const bx = f.x + Math.cos(a) * ORBIT_R, by = f.y + Math.sin(a) * ORBIT_R;
          for (const t of this.k.targetsOf(o)) {
            if (Math.hypot(t.x - bx, t.y - by) > this.k.bodyR(t) + 9) continue;
            if (now < (s.orbitHits.get(t) ?? 0)) continue;
            s.orbitHits.set(t, now + ORBIT_ICD);
            this.k.weaponHurt(o, t, ORBIT_DMG, bx, by);
            this.k.gfx(o).flash(bx, by, 10, 9, this.k.tones(o));
          }
        }
      }
    }
  }

  private orbitAngle(o: Owner): number {
    return this.k.t * 5 * (this.k.inOwnYellow(o) ? 2 : 1) * (o === 'player' ? 1 : -1);
  }

  // ── Renaissance ────────────────────────────────────────────────────────────

  private lightning(o: Owner, ang: number): void {
    const f = this.k.fighter(o);
    const c = Math.cos(ang), sn = Math.sin(ang);
    const ex = f.x + c * BOLT_RANGE, ey = f.y + sn * BOLT_RANGE;
    type Node = { x: number; y: number; body: Fighter | null; tank: Tank | null };
    const cands: Node[] = [
      ...this.k.targetsOf(o).map((t) => ({ x: t.x, y: t.y, body: t, tank: null })),
      ...this.tanks.filter((t) => t.owner === o).map((t) => ({ x: t.x, y: t.y, body: null, tank: t })),
    ];
    let first: Node | null = null;
    let bestAlong = Infinity;
    for (const n of cands) {
      const r = n.body ? this.k.bodyR(n.body) + 10 : 26;
      if (this.k.segDist(n.x, n.y, f.x, f.y, ex, ey) > r) continue;
      const along = (n.x - f.x) * c + (n.y - f.y) * sn;
      if (along > 0 && along < bestAlong) { bestAlong = along; first = n; }
    }
    const pts: { x: number; y: number }[] = [{ x: f.x + c * 20, y: f.y + sn * 20 }];
    if (!first) {
      pts.push({ x: ex, y: ey });
    } else {
      const visited = new Set<Node>();
      let cur: Node | null = first;
      let dmg = BOLT_DMG;
      for (let j = 0; cur && j <= CHAIN_JUMPS; j++) {
        visited.add(cur);
        pts.push({ x: cur.x, y: cur.y });
        if (cur.body) this.k.weaponHurt(o, cur.body, dmg, cur.x, cur.y);
        if (cur.tank) this.shockTank(cur.tank);
        dmg *= CHAIN_FALLOFF;
        let next: Node | null = null;
        let nd = CHAIN_R;
        for (const n of cands) {
          if (visited.has(n)) continue;
          const d = Math.hypot(n.x - cur.x, n.y - cur.y);
          if (d < nd) { nd = d; next = n; }
        }
        cur = next;
      }
    }
    this.fx.push({ kind: 'bolt', owner: o, x: f.x, y: f.y, ang, born: this.now, ms: 220, pts });
    this.k.sfx(o, 'zap', f.x, 1.1, 0.6);
    this.k.avatarOf(o)?.play('punch', ang);
  }

  private shockTank(t: Tank): void {
    t.spinUntil = this.now + TANK_SPIN_MS;
    t.nextShot = this.now;
    this.k.sfx(t.owner, 'electric-charge', t.x, 1, 0.6);
  }

  private tickTanks(dt: number): void {
    const now = this.now;
    for (let i = this.tanks.length - 1; i >= 0; i--) {
      const tk = this.tanks[i];
      if (now >= tk.until || tk.hp <= 0 || !this.k.isTime(tk.owner)) {
        this.k.gfx(tk.owner).detonate(tk.x, tk.y, 50, { tones: this.k.tones(tk.owner), shells: 2, smoke: 3, duration: 420 });
        this.k.sfx(tk.owner, 'explosion-small', tk.x, 1.1, 0.5);
        this.tanks.splice(i, 1);
        continue;
      }
      if (this.k.frozen()) continue;
      // Shots of the other side break on it.
      for (const child of this.k.api.projectiles.getChildren()) {
        const p = child as Projectile;
        if (!p.active || p.isHeal) continue;
        if ((p.isFromPlayer ? 'player' : 'npc') === tk.owner) continue;
        if (Math.hypot(p.x - tk.x, p.y - tk.y) > 28) continue;
        tk.hp -= Math.max(1, p.damage || 5);
        p.setActive(false).setVisible(false);
        (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
        this.k.gfx(tk.owner).flash(p.x, p.y, 10, 9, this.k.tones(tk.owner));
      }
      const tg = this.k.nearest(this.k.targetsOf(tk.owner), tk.x, tk.y);
      const spinning = now < tk.spinUntil;
      if (spinning) {
        tk.ang += dt * 7;
        if (now >= tk.nextShot) {
          tk.nextShot = now + TANK_SPIN_SHOT;
          for (let j = 0; j < 8; j++) this.spawn(tk.owner, 'ball', tk.x, tk.y, tk.ang + (j / 8) * TAU, BALL_SPEED, 7, BALL_DMG, 420, false);
          this.k.sfx(tk.owner, 'mortar-launch', tk.x, 1.3, 0.35);
        }
      } else if (tg) {
        const want = Math.atan2(tg.y - tk.y, tg.x - tk.x);
        tk.ang += Phaser.Math.Clamp(this.k.angDiff(want, tk.ang), -dt * 2, dt * 2);
        const d = Math.hypot(tg.x - tk.x, tg.y - tk.y);
        if (d > 160) {
          const p = this.k.clamp(tk.x + Math.cos(tk.ang) * TANK_SPEED * dt, tk.y + Math.sin(tk.ang) * TANK_SPEED * dt, 34);
          tk.x = p.x; tk.y = p.y;
        }
        if (now >= tk.nextShot && Math.abs(this.k.angDiff(want, tk.ang)) < 0.3) {
          tk.nextShot = now + TANK_SHOT_MS;
          this.spawn(tk.owner, 'ball', tk.x, tk.y, tk.ang, BALL_SPEED, 7, BALL_DMG, 480, false);
          this.k.sfx(tk.owner, 'mortar-launch', tk.x, 1.1, 0.4);
        }
      }
    }
  }

  notifyAoe(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    for (const tk of this.tanks) {
      if (tk.owner === attacker) continue;
      if (Math.hypot(tk.x - x, tk.y - y) <= radius + 26) tk.hp -= damage;
    }
  }

  // ── Cowboy ─────────────────────────────────────────────────────────────────

  private cowboyClick(o: Owner, tx: number, ty: number): void {
    const s = this.side(o);
    const f = this.k.fighter(o);
    this.k.avatarOf(o)?.play('punch', Math.atan2(ty - f.y, tx - f.x), 140);
    if (!this.k.simulates(o)) return;
    const t = this.k.targetsOf(o).find((e) => Math.hypot(e.x - tx, e.y - ty) <= this.k.bodyR(e) + 14);
    if (t) { this.addFocus(o, t, FOCUS_CLICK); this.k.sfx(o, 'clock-tick', t.x, 1.5, 0.4); return; }
    const keg = this.kegs.find((g) => g.owner === o && Math.hypot(g.x - tx, g.y - ty) <= 26);
    if (keg) {
      keg.focus += FOCUS_CLICK;
      this.k.sfx(o, 'clock-tick', keg.x, 1.3, 0.4);
      if (keg.focus >= KEG_FOCUS) this.blowKeg(keg);
      return;
    }
    const bub = this.k.bubbles.find((b) => b.owner === o && this.k.inside(tx, ty, b));
    if (bub) this.focusBubble(bub, FOCUS_CLICK);
  }

  private addFocus(o: Owner, t: Fighter, n: number): void {
    const s = this.side(o);
    const v = (s.focus.get(t) ?? 0) + n;
    if (v >= FOCUS_FIRE) { s.focus.delete(t); this.fireRifle(o, t); }
    else s.focus.set(t, v);
  }

  private focusBubble(b: Bubble, n: number): void {
    b.focus += n;
    this.k.sfx(b.owner, 'clock-tick', b.x, 1.2, 0.35);
    if (b.focus >= FOCUS_FIRE) this.k.burstBubble(b);
  }

  private fireRifle(o: Owner, t: Fighter, relay = true): void {
    const f = this.k.fighter(o);
    if (!f) return;
    this.k.weaponHurt(o, t, RIFLE_DMG, t.x, t.y);
    this.fx.push({ kind: 'tracer', owner: o, x: f.x, y: f.y, ang: 0, born: this.now, ms: 240, x2: t.x, y2: t.y });
    this.k.gfx(o).muzzleFire(f.x + Math.cos(this.k.aimAngle(o)) * 26, f.y + Math.sin(this.k.aimAngle(o)) * 26, Math.atan2(t.y - f.y, t.x - f.x), 1.2, 9, this.k.tones(o));
    this.k.sfx(o, 'musket', f.x, 1.2, 0.8);
    this.k.shake(o, 90, 0.004);
    if (relay && o === 'player') this.k.send(`tmx-arf:${Math.round(this.k.mx(t.x))}:${Math.round(t.y)}`);
  }

  private tickFocus(dt: number): void {
    for (const o of BOTH) {
      const s = this.side(o);
      if (s.focus.size === 0) continue;
      if (!this.on(o, 'cowboy')) { s.focus.clear(); continue; }
      const aim = this.k.aimPoint(o);
      for (const [t, v] of s.focus) {
        if (!this.k.alive(t)) { s.focus.delete(t); continue; }
        if (Math.hypot(t.x - aim.x, t.y - aim.y) <= this.k.bodyR(t) + 14) continue;
        const slow = this.k.inBubble(t, null, 'blue') ? 0.33 : 1;
        const nv = v - FOCUS_DECAY * slow * dt;
        if (nv <= 0) s.focus.delete(t); else s.focus.set(t, nv);
      }
    }
  }

  private tickKegs(dt: number): void {
    const b = this.k.api.bounds;
    for (let i = this.kegs.length - 1; i >= 0; i--) {
      const g = this.kegs[i];
      if (this.k.frozen()) continue;
      const m = this.k.projMult(g.owner, g.x, g.y);
      g.x += g.vx * m * dt; g.y += g.vy * m * dt;
      g.spin += dt * 9;
      const wall = g.x <= b.left + 14 || g.x >= b.right - 14 || g.y <= b.top + 14 || g.y >= b.bottom - 14;
      if (wall || this.now - g.born > KEG_LIFE) this.blowKeg(g);
    }
  }

  private blowKeg(g: Keg, relay = true): void {
    const i = this.kegs.indexOf(g);
    if (i < 0) return;
    this.kegs.splice(i, 1);
    const hit = this.k.weaponBlast(g.owner, g.x, g.y, this.k.splash(g.owner, KEG_R), KEG_DMG);
    if (this.k.simulates(g.owner)) {
      for (const t of hit) this.addFocus(g.owner, t, FOCUS_FIRE);
      for (const b of [...this.k.bubbles]) {
        if (b.owner === g.owner && Math.hypot(b.x - g.x, b.y - g.y) <= this.k.splash(g.owner, KEG_R) + b.r * 0.5) this.focusBubble(b, FOCUS_FIRE);
      }
    }
    this.k.gfx(g.owner).detonate(g.x, g.y, this.k.splash(g.owner, KEG_R), { tones: this.k.tones(g.owner), shells: 4, smoke: 3, duration: 520 });
    this.k.sfx(g.owner, 'explosion-large', g.x, 1.1, 0.7);
    this.k.shake(g.owner, 220, 0.009);
    if (relay && g.owner === 'player') this.k.send(`tmx-akx:${Math.round(this.k.mx(g.x))}:${Math.round(g.y)}`);
  }

  // ── World War ──────────────────────────────────────────────────────────────

  private tickWorldWar(): void {
    const now = this.now;
    for (const o of BOTH) {
      const s = this.side(o);
      const f = this.k.fighter(o);
      if (!this.k.alive(f)) { s.mg = null; s.rocketAt = null; continue; }
      const mg = s.mg;
      if (mg && !this.k.frozen()) {
        if (mg.phase === 'spin' && now - mg.start >= mg.spinMs) { mg.phase = 'fire'; mg.nextShot = now; }
        if (mg.phase === 'fire' && now >= mg.nextShot) {
          mg.nextShot = now + MG_GAP;
          mg.left--;
          const a = this.k.aimAngle(o) + (Math.random() - 0.5) * 2 * MG_SPREAD;
          this.spawn(o, 'mg', f.x, f.y, a, MG_SPEED, 4, MG_DMG, MG_RANGE, false);
          this.k.gfx(o).muzzleFire(f.x + Math.cos(a) * 30, f.y + Math.sin(a) * 30, a, 0.6, 9, this.k.tones(o));
          this.k.sfx(o, 'musket', f.x, 2.2, 0.25);
          if (mg.left <= 0) { s.mg = null; s.readyAt = now + MG_REST; }
        }
      }
      if (s.rocketAt !== null && now >= s.rocketAt && !this.k.frozen()) {
        s.rocketAt = null;
        this.spawn(o, 'rocket', f.x, f.y, s.rocketAng, ROCKET_SPEED, 10, ROCKET_DMG, 1200, false);
        this.k.gfx(o).muzzleFire(f.x + Math.cos(s.rocketAng) * 30, f.y + Math.sin(s.rocketAng) * 30, s.rocketAng, 1.6, 9, this.k.tones(o));
        this.k.sfx(o, 'mortar-launch', f.x, 0.8, 0.8);
        this.k.shake(o, 120, 0.006);
      }
    }
  }

  // ── Modern ─────────────────────────────────────────────────────────────────

  private tickDrones(dt: number): void {
    const now = this.now;
    for (const o of BOTH) {
      const s = this.side(o);
      const f = this.k.fighter(o);
      if (!this.on(o, 'modern')) {
        if (s.drone && o === 'player') this.k.api.setStatusIndicator('time-drone', null);
        s.drone = null;
        if (f && f.timeIncomingMult !== 1 && this.k.owns(f)) f.timeIncomingMult = 1;
        continue;
      }
      if (!s.drone && f) this.enterEra(o);
      const d = s.drone;
      if (!d || !f) continue;
      if (!d.parked) {
        const back = this.k.aimAngle(o) + Math.PI;
        d.tx = f.x + Math.cos(back) * 46; d.ty = f.y + Math.sin(back) * 46 - 18;
      }
      if (!this.k.frozen()) {
        const dist = Math.hypot(d.tx - d.x, d.ty - d.y);
        const step = DRONE_SPEED * dt;
        if (dist <= step) { d.x = d.tx; d.y = d.ty; } else { d.x += ((d.tx - d.x) / dist) * step; d.y += ((d.ty - d.y) / dist) * step; }
        const tg = this.k.nearest(this.k.targetsOf(o), d.x, d.y);
        if (tg) {
          const want = Math.atan2(tg.y - d.y, tg.x - d.x);
          d.ang += Phaser.Math.Clamp(this.k.angDiff(want, d.ang), -DRONE_TURN * dt, DRONE_TURN * dt);
          const inCone = Math.abs(this.k.angDiff(want, d.ang)) <= DRONE_CONE && Math.hypot(tg.x - d.x, tg.y - d.y) <= DRONE_RANGE;
          if (inCone && now >= d.nextShot) {
            d.nextShot = now + DRONE_GAP;
            this.spawn(o, 'drone', d.x, d.y, d.ang + (Math.random() - 0.5) * 0.08, 800, 3, DRONE_DMG, DRONE_RANGE + 40, false);
            this.k.sfx(o, 'digital-beep', d.x, 1.6, 0.2);
          }
        }
      }
      if (this.k.owns(f)) f.timeIncomingMult = Math.hypot(f.x - d.x, f.y - d.y) <= DRONE_GUARD_R ? DRONE_GUARD : 1;
      if (o === 'player') {
        const guard = f.timeIncomingMult < 1;
        this.k.api.setStatusIndicator('time-drone', guard ? {
          name: 'Drone Cover', emoji: '🛡️', color: 0x39ffd0, priority: 112,
          description: 'Standing next to your drone: you take 25% less damage.',
        } : null);
      }
    }
  }

  // ── Future ─────────────────────────────────────────────────────────────────

  private laserShot(o: Owner, ang: number): void {
    const f = this.k.fighter(o);
    const c = Math.cos(ang), sn = Math.sin(ang);
    const ex = f.x + c * LASER_RANGE, ey = f.y + sn * LASER_RANGE;
    let first: Fighter | null = null;
    let best = Infinity;
    for (const t of this.k.targetsOf(o)) {
      if (this.k.segDist(t.x, t.y, f.x, f.y, ex, ey) > this.k.bodyR(t) + 6) continue;
      const along = (t.x - f.x) * c + (t.y - f.y) * sn;
      if (along > 0 && along < best) { best = along; first = t; }
    }
    const end = first ? { x: first.x, y: first.y } : { x: ex, y: ey };
    if (first) {
      this.k.weaponHurt(o, first, LASER_DMG, first.x, first.y);
      if (this.k.simulates(o)) this.k.laser(first, o, 'purple', PURPLE_MS);
    }
    this.fx.push({ kind: 'laser', owner: o, x: f.x + c * 24, y: f.y + sn * 24, ang, born: this.now, ms: 180, x2: end.x, y2: end.y });
    this.k.sfx(o, 'beam-fire', f.x, 1.5, 0.45);
  }

  private tickFuture(): void {
    const now = this.now;
    for (const o of BOTH) {
      const s = this.side(o);
      if (s.charges < LASER_CHARGES && now - s.chargeAt >= LASER_RELOAD) {
        s.charges++;
        s.chargeAt = now;
      }
    }
    for (let i = this.nades.length - 1; i >= 0; i--) {
      const n = this.nades[i];
      if (this.k.frozen()) { n.born += 16; continue; }
      if (now - n.born < NADE_FLIGHT) continue;
      this.nades.splice(i, 1);
      this.k.weaponBlast(n.owner, n.tx, n.ty, this.k.splash(n.owner, FIELD_R), NADE_DMG);
      this.fields.push({ owner: n.owner, x: n.tx, y: n.ty, until: now + FIELD_MS, born: now });
      this.k.gfx(n.owner).ring(n.tx, n.ty, 10, this.k.splash(n.owner, FIELD_R), 0xff3355, 360, 4, 8);
      this.k.sfx(n.owner, 'thunder', n.tx, 1.4, 0.6);
    }
    for (let i = this.fields.length - 1; i >= 0; i--) {
      const fl = this.fields[i];
      if (now >= fl.until) { this.fields.splice(i, 1); continue; }
      if (!this.k.simulates(fl.owner)) continue;
      for (const t of this.k.targetsOf(fl.owner)) {
        if (Math.hypot(t.x - fl.x, t.y - fl.y) <= this.k.splash(fl.owner, FIELD_R) + this.k.bodyR(t) * 0.5) this.k.laser(t, fl.owner, 'red', RED_MS);
      }
    }
  }

  // ── Tick + draw ────────────────────────────────────────────────────────────

  tick(dt: number): void {
    this.tickQueues();
    this.tickShots(dt);
    this.tickScythes(dt);
    this.tickCracks(dt);
    this.tickHorses(dt);
    this.tickDynasty(dt);
    this.tickTanks(dt);
    this.tickFocus(dt);
    this.tickKegs(dt);
    this.tickWorldWar();
    this.tickDrones(dt);
    this.tickFuture();
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
  }

  draw(gg: Phaser.GameObjects.Graphics, bg: Phaser.GameObjects.Graphics, ag: Phaser.GameObjects.Graphics, ug: Phaser.GameObjects.Graphics): void {
    const now = this.now;
    const t = this.k.t;
    const col = (o: Owner) => this.k.col(o);

    for (const fl of this.fields) drawField(gg, fl.x, fl.y, this.k.splash(fl.owner, FIELD_R), t, Phaser.Math.Clamp((fl.until - now) / 500, 0, 1));
    for (const c of this.cracks) {
      const fade = Phaser.Math.Clamp(1 - (now - c.until) / CRACK_LINGER, 0, 1);
      drawCrack(gg, col(c.owner), eraTones(this.k.side(c.owner).era), c.pts, fade, t);
    }
    for (const tk of this.tanks) drawTank(bg, col(tk.owner), tk.x, tk.y, tk.ang, tk.hp / TANK_HP, now < tk.spinUntil, t);
    for (const g of this.kegs) drawKeg(bg, col(g.owner), g.x, g.y, g.spin, g.focus / KEG_FOCUS, t);

    for (const o of BOTH) {
      const s = this.side(o);
      const f = this.k.fighter(o);
      if (!this.k.isTime(o) || !this.k.alive(f)) continue;
      const tones = eraTones(this.k.side(o).era);
      const era = this.era(o);
      const av = this.k.avatarOf(o);
      const hand = av ? av.handPos(1) : { x: f.x, y: f.y };
      const off = av ? av.handPos(0) : { x: f.x, y: f.y };
      const ang = this.k.aimAngle(o);
      const hidden = this.hidden(o);
      if (s.horse) drawHorse(bg, col(o), f.x, f.y, s.horse.ang, s.horse.hp / HORSE_HP, t, s.horse.phase === 'roll');
      if (!hidden && !s.horse) {
        const charge = s.hammerStart !== null ? Phaser.Math.Clamp((now - s.hammerStart) / HAMMER_FULL_MS, 0, 1) : 0;
        const state = era === 'worldwar' && s.mg ? (s.mg.phase === 'fire' ? 2 : 1) : era === 'future' ? s.charges / LASER_CHARGES : charge;
        drawEraWeapon(ag, col(o), tones, era, hand.x, hand.y, ang, state, t, !!s.scythe, s.rocketAt !== null);
        if (era === 'roman') drawRomanGuard(ag, col(o), tones, f.x, f.y, off.x, off.y, ang, s.shield, s.helmet, t);
      }
      if (now < s.orbitUntil && !hidden) {
        const spin = this.orbitAngle(o);
        for (let i = 0; i < 3; i++) {
          const a = spin + (i / 3) * TAU;
          drawShuriken(ag, col(o), tones, f.x + Math.cos(a) * ORBIT_R, f.y + Math.sin(a) * ORBIT_R, t * 14, 1);
        }
      }
      if (s.sweepUntil > now) {
        const cx = s.scythe ? s.scythe.x : f.x, cy = s.scythe ? s.scythe.y : f.y;
        gg.lineStyle(6, 0xdd2233, 0.35 * Phaser.Math.Clamp((s.sweepUntil - now) / 400, 0, 1));
        gg.beginPath();
        gg.arc(cx, cy, SWEEP_R, t * 6, t * 6 + 4.2);
        gg.strokePath();
        gg.lineStyle(2, 0xff6677, 0.6);
        gg.beginPath();
        gg.arc(cx, cy, SWEEP_R - 6, t * 6 + 0.3, t * 6 + 3.6);
        gg.strokePath();
        gg.fillStyle(0xdd2233, 0.08);
        gg.fillCircle(cx, cy, SWEEP_R);
      }
      if (s.scythe) drawScythe(ag, col(o), tones, s.scythe.x, s.scythe.y, s.scythe.phase === 'spin' ? t * 16 : t * 22, true);
      if (s.drone) {
        drawDrone(ag, col(o), tones, s.drone.x, s.drone.y, s.drone.ang, DRONE_CONE, DRONE_RANGE, t, o === 'player');
        if (o === 'player' && f.timeIncomingMult < 1) {
          gg.lineStyle(1.5, 0x39ffd0, 0.3);
          gg.strokeCircle(s.drone.x, s.drone.y, DRONE_GUARD_R);
        }
      }
      if (era === 'cowboy' && o === 'player') {
        for (const [tg, v] of s.focus) {
          if (!this.k.alive(tg)) continue;
          const k = v / FOCUS_FIRE;
          ug.lineStyle(2, 0xffdd44, 0.8);
          ug.beginPath();
          ug.arc(tg.x, tg.y, this.k.bodyR(tg) + 12, -Math.PI / 2, -Math.PI / 2 + TAU * k);
          ug.strokePath();
          ug.lineStyle(1, 0xffffff, 0.5);
          const r = this.k.bodyR(tg) + 18 - 6 * k;
          for (let j = 0; j < 4; j++) {
            const a = (j / 4) * TAU + Math.PI / 4;
            ug.lineBetween(tg.x + Math.cos(a) * r, tg.y + Math.sin(a) * r, tg.x + Math.cos(a) * (r + 7), tg.y + Math.sin(a) * (r + 7));
          }
        }
      }
    }

    for (const sh of this.shots) {
      const tones = eraTones(this.k.side(sh.owner).era);
      const c = col(sh.owner);
      switch (sh.kind) {
        case 'spear': drawSpear(ag, c, tones, sh.x, sh.y, sh.ang, sh.stuckUntil > 0 ? Phaser.Math.Clamp((sh.stuckUntil - now) / 400, 0, 1) : 1); break;
        case 'rock': drawRock(ag, c, sh.x, sh.y, sh.born); break;
        case 'bolt': {
          const w = Math.sin(sh.travelled / 26 + sh.phase) * WAND_AMP;
          drawWandBolt(ag, c, tones, sh.x + Math.cos(sh.ang + Math.PI / 2) * w, sh.y + Math.sin(sh.ang + Math.PI / 2) * w, t);
          break;
        }
        case 'shuriken': drawShuriken(ag, c, tones, sh.x, sh.y, t * 20, 0.9 + sh.idx * 0.12); break;
        case 'ball': drawCannonball(ag, c, sh.x, sh.y); break;
        case 'rocket': drawRocket(ag, c, sh.x, sh.y, sh.ang, t, 1.4); break;
        case 'pod': drawRocket(ag, c, sh.x, sh.y, sh.ang, t, 0.7); break;
        default: drawShot(ag, c, tones, sh.x, sh.y, sh.ang, sh.kind === 'drone' ? 0x39ffd0 : tones.hot);
      }
    }
    for (const n of this.nades) {
      const k = Phaser.Math.Clamp((now - n.born) / NADE_FLIGHT, 0, 1);
      drawGrenade(ag, n.sx + (n.tx - n.sx) * k, n.sy + (n.ty - n.sy) * k - Math.sin(k * Math.PI) * 70, t);
    }
    for (const e of this.fx) {
      const k = (now - e.born) / e.ms;
      const c = col(e.owner);
      const tones = eraTones(this.k.side(e.owner).era);
      switch (e.kind) {
        case 'thrust': drawThrust(ag, c, tones, e.x, e.y, e.ang, THRUST_REACH, k); break;
        case 'hammer': drawHammerArc(ag, c, tones, e.x, e.y, e.ang, HAMMER_REACH + 20 * (e.k ?? 0), HAMMER_ARC, k); break;
        case 'bolt': if (e.pts) drawLightning(ag, e.pts, 1 - k, t); break;
        case 'tracer': drawTracer(ag, e.x, e.y, e.x2 ?? e.x, e.y2 ?? e.y, 1 - k, 0xffdd88); break;
        case 'laser': drawTracer(ag, e.x, e.y, e.x2 ?? e.x, e.y2 ?? e.y, 1 - k, 0xc060ff, 4); break;
        case 'smoke': drawSmokeCloud(ag, e.x, e.y, k, t); break;
        case 'burst': drawHorse(ag, c, e.x, e.y, 0, 0, t, false, k); break;
      }
    }
  }

  // ── Online ─────────────────────────────────────────────────────────────────

  replayNet(id: string): boolean {
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    switch (head) {
      case 'tmx-avc': this.side('npc').pendingCharge = n(0); break;
      case 'tmx-avk': {
        const c = [...this.cracks].reverse().find((x) => x.owner === 'npc');
        if (c) { c.aimX = this.k.mx(n(0)); c.aimY = n(1); }
        break;
      }
      case 'tmx-ahd': this.burstHorse('npc', false); break;
      case 'tmx-arf': {
        const f = this.k.fighter('npc');
        if (f) {
          this.fx.push({ kind: 'tracer', owner: 'npc', x: f.x, y: f.y, ang: 0, born: this.now, ms: 240, x2: this.k.mx(n(0)), y2: n(1) });
          this.k.sfx('npc', 'musket', f.x, 1.2, 0.8);
        }
        break;
      }
      case 'tmx-akx': {
        const g = this.kegs.find((x) => x.owner === 'npc');
        if (g) { g.x = this.k.mx(n(0)); g.y = n(1); this.blowKeg(g, false); }
        break;
      }
    }
    return true;
  }

  // ── Bot (the era half; TimeKit.bot runs R/F/Q first) ──────────────────────

  bot(o: Owner, b: KitBot, limited: boolean): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side(o);
    const tgt = b.target;
    const now = this.now;
    const eReady = b.self.getCooldownRatio(TIME_ID.e) >= 1 && !limited && !b.skipSpecials;
    const era = this.era(o);

    // Viking: a held hammer releases on schedule.
    if (era === 'viking' && s.hammerStart !== null) {
      if (now >= s.botHammerRelease) {
        s.pendingCharge = Phaser.Math.Clamp((now - s.hammerStart) / HAMMER_FULL_MS, 0, 1);
        s.hammerStart = null;
        return cast(TIME_ID.click, tgt.x, tgt.y);
      }
      b.moveToward(tgt.x, tgt.y, 60);
      return null;
    }
    if (s.horse) {
      if (s.horse.phase === 'park' || b.dist < 70) { this.burstHorse(o); }
      return null;
    }

    if (eReady) {
      let c: string | null = null;
      switch (era) {
        case 'tribal': if (b.dist < 260) c = cast(TIME_ID.e, tgt.x, tgt.y); break;
        case 'farmer': {
          const sc = s.scythe;
          const near = sc ? Math.hypot(sc.x - tgt.x, sc.y - tgt.y) < 90 : b.dist < 110;
          if (near) c = cast(TIME_ID.e, tgt.x, tgt.y);
          break;
        }
        case 'medieval': {
          const has = this.k.bubbles.some((x) => x.owner === o);
          const onThem = this.k.bubbles.some((x) => x.owner === o && this.k.inside(tgt.x, tgt.y, x, this.k.bodyR(tgt)));
          if (has && !onThem && (this.k.isHexedBy(tgt, o) || b.dist < 400)) c = cast(TIME_ID.e, tgt.x, tgt.y);
          break;
        }
        case 'viking': if (b.dist < 380) c = cast(TIME_ID.e, tgt.x, tgt.y); break;
        case 'roman': if (b.dist > 140 && b.dist < 420) c = cast(TIME_ID.e, tgt.x, tgt.y); break;
        case 'dynasty': if (b.hpRatio < 0.55 || b.dist < 120) c = cast(TIME_ID.e, tgt.x, tgt.y); break;
        case 'renaissance': if (b.dist < 520 && !this.tanks.some((x) => x.owner === o)) c = cast(TIME_ID.e, tgt.x, tgt.y); break;
        case 'cowboy': if (b.dist < 420) c = cast(TIME_ID.e, tgt.x, tgt.y); break;
        case 'worldwar': if (b.dist < 560) c = cast(TIME_ID.e, tgt.x, tgt.y); break;
        case 'modern': if (b.dist < 520) c = cast(TIME_ID.e, tgt.x, tgt.y); break;
        case 'future': if (s.charges >= 2 && b.dist < 480) c = cast(TIME_ID.e, tgt.x, tgt.y); break;
      }
      if (c) return c;
    }

    // Era clicks.
    switch (era) {
      case 'tribal': if (b.dist < SPEAR_MAX) return cast(TIME_ID.click, tgt.x, tgt.y); break;
      case 'farmer': {
        const sc = s.scythe;
        if (!sc) { if (b.dist < 500) return cast(TIME_ID.click, tgt.x, tgt.y); }
        else if (sc.phase === 'spin' && Math.hypot(sc.x - tgt.x, sc.y - tgt.y) > SCYTHE_SPIN_R + 60) return cast(TIME_ID.click, tgt.x, tgt.y);
        break;
      }
      case 'medieval': if (b.dist < WAND_RANGE) return cast(TIME_ID.click, b.aimX, b.aimY); break;
      case 'viking': {
        if (b.dist < 200 && now >= s.readyAt) {
          s.hammerStart = now;
          s.botHammerRelease = now + (this.k.isStunned(tgt) ? HAMMER_FULL_MS : 150 + Math.random() * 700);
          return null;
        }
        b.moveToward(tgt.x, tgt.y, 60);
        break;
      }
      case 'roman': {
        if (b.dist < THRUST_REACH + 20) return cast(TIME_ID.click, tgt.x, tgt.y);
        b.moveToward(tgt.x, tgt.y, THRUST_REACH - 10);
        break;
      }
      case 'dynasty': if (b.dist < SHURIKEN_RANGE) return cast(TIME_ID.click, b.aimX, b.aimY); break;
      case 'renaissance': if (b.dist < BOLT_RANGE) return cast(TIME_ID.click, tgt.x, tgt.y); break;
      case 'cowboy': if (b.dist < 700) return cast(TIME_ID.click, tgt.x, tgt.y); break;
      case 'worldwar': if (!s.mg && b.dist < MG_RANGE) return cast(TIME_ID.click, tgt.x, tgt.y); break;
      case 'modern': {
        const d = s.drone;
        const f = b.self;
        if (d) {
          // Hurt: park the drone on yourself for the cover; otherwise just off the target.
          const want = b.hpRatio < 0.4 ? { x: f.x, y: f.y - 30 } : { x: tgt.x + (f.x - tgt.x) * 0.45, y: tgt.y + (f.y - tgt.y) * 0.45 };
          if (Math.hypot(d.tx - want.x, d.ty - want.y) > 120) return cast(TIME_ID.click, want.x, want.y);
        }
        break;
      }
      case 'future': if (s.charges >= (eReady ? 3 : 1) && b.dist < LASER_RANGE) return cast(TIME_ID.click, b.aimX, b.aimY); break;
    }
    return null;
  }
}
