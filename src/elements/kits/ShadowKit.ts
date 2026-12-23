import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import { FONT_DISPLAY } from '../../ui/Theme';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { shadowElement } from '../shadow';
import { SHADOW, ShadowAvatar, ShadowFx } from './ShadowVisuals';
import {
  MINE_NUMBER_COLORS, drawBlightBomb, drawBombRing, drawBuildRing, drawCaltrop, drawClaw, drawCloudTile, drawDart, drawDarkBolt,
  drawLantern, drawLivingShadow, drawMine, drawMist, drawOpenTile, drawPrimeCharge, drawPullTether, drawPurpleFlames, drawRedShade,
  drawShadowBar, drawShadowCloud, drawSickness, drawSnapShut, drawTrap, drawTrapDial, drawVenomDrip, drawWire, type TrapKind,
} from './ShadowTrapVisuals';

const BOTH: Owner[] = ['player', 'npc'];
type ColorFn = (base: number) => number;

export const SHADOW_ELEMENT_ID = 'shadow';
export const SHADOW_ID = {
  click: 'shd-claw',
  e: 'shd-trap',
  r: 'shd-blight',
  f: 'shd-lantern',
  q: 'shd-dark',
};

/** What `ArenaScene.registerKits()` lays on top of the shared adapter for this kit. */
export interface ShadowExtras {
  unlockAchievement(id: string): void;
}

/** Achievement — Unkillable: soak this much (before multipliers) in one fight as Shadow and still stand. */
const UNKILLABLE_DAMAGE = 400;

// ── Passive: the shadow bar (stored on `Fighter.hopelessness`, 0–100) ─────────
const SHADOW_MAX = 100;
const DECAY_PER_S = 3;
const DECAY_GRACE_MS = 1200;
/** At a full bar: half damage dealt, twice the hit radius, stuns held twice as long. */
const DMG_CUT_PER_POINT = 0.005;
const DMG_CUT_CAP = 0.5;
const HITBOX_AT_MAX = 2;
const STUN_AT_MAX = 2;

// ── The living shadow ─────────────────────────────────────────────────────────
const LIVING_DELAY_MS = 700;
const LIVING_DELAY_STEP_MS = 160;
const LIVING_SPEED = 280;
const LIVING_R = 18;
const LIVING_REACH = 50;
const LIVING_HIT = 64;
const LIVING_WINDUP_MS = 350;
const LIVING_CD_MS = 1300;
const LIVING_DMG = 14;
const HIST_MS = 1500;

// ── Click: Abyss Claw ─────────────────────────────────────────────────────────
const CLAW_SPEED = 640;
const CLAW_RANGE = 440;
const CLAW_DMG = 12;
const CLAW_SHADOW = 12;
const PULL_MS = 900;
const PULL_SPEED = 120;

// ── E: Construct Trap ─────────────────────────────────────────────────────────
const BUILD_MS = 1000;
const BUILD_DRIFT = 8;
const TRAP_MAX = 4;
const TRAP_LIFE_MS = 30000;
const TRAP_ARM_MS = 400;
const TRAP_R: Record<TrapKind, number> = { snap: 24, plume: 26, venom: 42, tripwire: 16, shot: 20, shrapnel: 26 };
/** Shadow-sick foes take this much more from every trap (and every Q mine). */
const SICK_TRAP_MULT = 2;
const SNAP_DMG = 22;
const SNAP_STUN_MS = 1800;
const SNAP_SHADOW = 15;
const PLUME_R = 85;
const PLUME_DMG = 16;
const MIST_R = 75;
const MIST_MS = 5000;
const MIST_SHADOW_PER_S = 8;
const VENOM_BITE = 6;
const VENOM_MS = 6000;
const VENOM_DPS = 3;
const VENOM_SHADOW_PER_S = 7;
const BASE_KINDS: TrapKind[] = ['snap', 'plume', 'venom'];
/** E+ adds three traps to the dial. */
const ALL_KINDS: TrapKind[] = ['snap', 'plume', 'venom', 'tripwire', 'shot', 'shrapnel'];
const TRAP_NAMES: Record<TrapKind, string> = {
  snap: 'Snap Trap', plume: 'Plume Trap', venom: 'Venom Trap', tripwire: 'Tripwire', shot: 'Shot Trap', shrapnel: 'Shrapnel Trap',
};
/** E+: every trap is this much bigger. */
const BIG_TRAP = 1.25;
// Tripwire: a post wired to the next trap built. Crossing the wire tangles.
const WIRE_W = 5;
const TANGLE_MS = 2500;
const TANGLE_SLOW = 0.6;
const TANGLE_VULN = 0.25;
// Shot Trap: points the way it was built; a foe in front draws a dart. Stepping on it breaks it.
const SHOT_RANGE = 320;
const SHOT_HALF_W = 24;
const SHOT_CD_MS = 1600;
const DART_SPEED = 720;
const DART_DMG = 4;
const DART_SHADOW = 30;
const DART_MS = 3000;
// Shrapnel Trap: a small pop that seeds caltrops.
const SHRAP_DMG = 6;
const CALTROP_N = 9;
const CALTROP_SPREAD = 90;
const CALTROP_MS = 9000;
const CALTROP_R = 9;
const CALTROP_DMG = 4;
const CALTROP_SLOW = 0.6;
const CALTROP_SLOW_MS = 1500;

// ── Click+: the claw drags your traps ─────────────────────────────────────────
const DRAG_SPEED = 300;
const DRAG_MS = 1800;
const DRAG_GRAB = 14;
const DRAG_RELAY_MS = 120;

// ── R: Blight Bomb ────────────────────────────────────────────────────────────
const BOMB_SPEED = 600;
const BOMB_RANGE = 480;
const BOMB_FUSE_MS = 5000;
const BOMB_R = 70;
const BOMB_DMG = 16;
const BOMB_SHADOW = 10;
const SICK_MS = 3000;
/** R+: the recast winds a ring in; a third press as it lands is on the beat. */
const ARM_MS = 1400;
const BEAT_TOL_MS = 180;
const RING_START_R = 64;
const RING_END_R = 10;
const BEAT_STUN_MS = 1200;
const BEAT_TRAP_R = 340;

// ── F: Dark Lantern ───────────────────────────────────────────────────────────
const LANTERN_MAX = 2;
const LANTERN_MS = 8000;
const LANTERN_R = 140;
const LANTERN_REACH = 260;
const LANTERN_TICK_MS = 500;
const LANTERN_SHADOW_PER_TICK = 3;
const BURN_FROM = 50;
/** F+ Lunar Primer: a trap in your lantern's light charges to full over this long. */
const PRIME_MS = 6000;
/** At full charge: effects ×2, size ×1.5. */
const PRIME_POWER = 1;
const PRIME_GROW = 0.5;

// ── Q: We die in the dark ─────────────────────────────────────────────────────
const BOARD_MS = 10000;
const TILE = 40;
const MINE_FRACTION = 0.05;
const MINE_MIN = 10;
const MINE_MAX = 24;
const MINE_DMG = 30;
const MINE_R = 48;
const MINE_SHADOW = 25;
/** Q+ Stifling Shade: the red, horned shadow. */
const RED_MS = 20000;
const RED_R = 21;
const RED_DELAY_MS = 380;
const RED_SPEED = 340;
const RED_DMG = 22;
const RED_SHADOW = 12;
const RED_CD_MS = 1100;
const FLAME_MS = 3000;
const FLAME_DPS = 4;
/** Every other shadow on its victim: faster, quicker to rake, closer behind. */
const BOOST_SPEED = 1.5;
const BOOST_CD = 0.6;
const BOOST_DELAY = 0.6;

interface Pt { x: number; y: number }
interface Trap {
  owner: Owner; kind: TrapKind; x: number; y: number; born: number; seed: number;
  /** Same on both sims: each side counts its builds (the casts replay in order). */
  id: number;
  /** Shot Trap: the way it points. */
  ang: number;
  /** F+: 0 … 1. */
  charge: number;
  /** Tripwire: the trap built right after it. */
  wire: Trap | null;
  nextShotAt: number;
}
interface Drag { owner: Owner; trap: Trap; until: number; relayAt: number }
interface Dart { owner: Owner; x: number; y: number; vx: number; vy: number; travelled: number; power: number }
interface Caltrop { owner: Owner; x: number; y: number; born: number; power: number; seed: number }
interface Mist { owner: Owner; x: number; y: number; born: number; tick: number; seed: number; power: number; r: number }
type DotKind = 'venom' | 'dart' | 'flame';
interface Dot { owner: Owner; victim: Fighter; until: number; tick: number; kind: DotKind; dps: number; sps: number }
interface Lantern { owner: Owner; x: number; y: number; born: number; tick: number }
interface Living {
  owner: Owner; victim: Fighter; x: number; y: number; ang: number; delay: number; cdUntil: number; windupAt: number; slashAt: number;
  /** Q+: the red, horned shade (gone at `until`). */
  red?: boolean; until?: number;
}
interface Claw { owner: Owner; x: number; y: number; vx: number; vy: number; travelled: number; born: number }
interface Pull { owner: Owner; victim: Fighter; until: number; fixed: Pt | null }
interface Bomb {
  owner: Owner; x: number; y: number; vx: number; vy: number; travelled: number; stuck: Fighter | null; landed: boolean; until: number;
  /** R+: when the timing ring started closing (0 = not wound). */
  armedAt: number;
}
interface Board {
  owner: Owner; cols: number; rows: number; x0: number; y0: number; until: number; born: number;
  mines: Set<number>; open: Uint8Array; counts: Int8Array; texts: Map<number, Phaser.GameObjects.Text>;
  /** A remote board waits for its mines over the wire. */
  armed: boolean;
}
interface Fx { kind: 'snap' | 'boom' | 'slash' | 'bolt'; owner: Owner; x: number; y: number; r: number; born: number; ms: number; x2?: number; y2?: number }
interface Side {
  trap: TrapKind;
  dialRot: number;
  build: { x: number; y: number; start: number } | null;
  bomb: Bomb | null;
  ptrWasDown: boolean;
  /** The Shot Trap's facing for the next build (a remote side's arrives with `shd-tk`). */
  trapAng: number;
  trapSeq: number;
}
function makeSide(): Side { return { trap: 'snap', dialRot: 0, build: null, bomb: null, ptrWasDown: false, trapAng: 0, trapSeq: 0 }; }

/**
 * Shadow (element id `shadow`) — remade 2026-12-18 onto the kit registry. The old caltrops /
 * tentacle / snap trap / Tentacle Wall / Black Hole kit, Grim Gloom, its shop upgrades, perks and
 * mastery are gone.
 *
 * - Passive, the shadow bar: everything Shadow does fills a purple bar on the victim (held on
 *   `Fighter.hopelessness`). A shadowed fighter swells into a dark cloud (a bigger hitbox, up to
 *   2×), deals less (half at a full bar, through the attacker-side `hopelessIncomingMult`) and is
 *   held twice as long by any stun. A full bar empties and wakes their shadow: it follows them on a
 *   delay forever, raking them when it catches up. The bar trickles down when left alone.
 * - Click, Abyss Claw: a thrown shadow hand; a hit hauls the victim slowly toward the cursor.
 * - E, Construct Trap: stand still 1s to build the trap picked on the dial (bottom right; scroll or
 *   click it to turn) — Snap (big hit + stun), Plume (blast + shadow mist) or Venom (wide; a poison
 *   that pours in shadow). Enemies never see traps.
 * - R, Blight Bomb: a bomb that sticks to whoever it hits; R again sets it off. Shadow sickness
 *   (3s): the bar does not fall, shadow gained is doubled and traps hit twice as hard.
 * - F, Dark Lantern: an iron post whose black-light feeds shadow; over half a bar, its light burns.
 * - Q, We die in the dark: the floor goes under purple cloud — a minesweeper board for the enemy.
 *   Their steps uncover tiles and the numbers say how many mines touch each; the caster sees the
 *   mines. A mine blasts for heavy damage and a big gulp of shadow.
 *
 * Online: the Shadow's own sim decides every hit, bar change and wake (the bar itself mirrors as
 * the `hope` numeric, sickness as `shadow-sick`). Relays, all `shd-`: `tk:kind` (dial), `tx:x:y`
 * (a trap went off), `pl:x:y` (a claw pull — the victim's sim hauls itself), `ls` (a shadow woke
 * on you), `bs` (the bomb stuck to you), `bd` (detonate), `qb:c.r,…` (the board's mines).
 */
export class ShadowKit implements KitModule {
  readonly id = SHADOW_ELEMENT_ID;
  private api: KitArenaApi & ShadowExtras;
  private unkillableDone = false;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;
  private fxBy: Record<Owner, ShadowFx | null> = { player: null, npc: null };

  private boardGfx: Phaser.GameObjects.Graphics | null = null;
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private bodyGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private uiGfx: Phaser.GameObjects.Graphics | null = null;
  private dialText: Phaser.GameObjects.Text | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private traps: Trap[] = [];
  private mists: Mist[] = [];
  private dots: Dot[] = [];
  private lanterns: Lantern[] = [];
  private livings: Living[] = [];
  private claws: Claw[] = [];
  private pulls: Pull[] = [];
  private boards: Board[] = [];
  private fx: Fx[] = [];
  private drags: Drag[] = [];
  private darts: Dart[] = [];
  private caltrops: Caltrop[] = [];
  /** Slows (caltrops) and tangles (tripwire) — decided on every sim, so a victim's own legs feel them. */
  private slows = new Map<Fighter, { until: number; mult: number }>();
  private tangles = new Map<Fighter, { until: number; owner: Owner; vuln: number }>();
  private slowed = new Set<Fighter>();
  /** `scene.time.now` of each fighter's last shadow gain (the bar holds a moment before it falls). */
  private lastGain = new Map<Fighter, number>();
  /** The last `stunnedUntil` seen on each fighter, so a fresh stun can be stretched once. */
  private stunSeen = new Map<Fighter, number>();
  /** Recent positions of every hunted fighter, for the living shadows' delay. */
  private hist = new Map<Fighter, Array<{ x: number; y: number; t: number }>>();
  /** Fighters whose hitbox / damage mults we wrote. */
  private sized = new Set<Fighter>();
  private cut = new Set<Fighter>();
  private wheelBound = false;
  private dialDown = false;
  private t = 0;

  constructor(api: KitArenaApi & ShadowExtras) {
    this.api = api;
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 22; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }
  private col(owner: Owner): ColorFn { return (base) => this.api.color(owner, base); }
  private up(owner: Owner, slot: string): boolean { return this.api.hasUpgrade(owner, slot); }
  /** The dial: E+ adds Tripwire, Shot and Shrapnel. */
  private focus(owner: Owner, id: string): boolean { return this.api.hasFocus(owner, id); }
  private buildMs(owner: Owner): number { return BUILD_MS * (this.focus(owner, 'shadow-trapper') ? TRAPPER_BUILD : 1); }
  private lanternR(owner: Owner): number {
    return splashOf(this.fighter(owner), LANTERN_R) * (this.focus(owner, 'shadow-blacklight') ? BLACKLIGHT_R : 1);
  }
  private burnFrom(owner: Owner): number { return this.focus(owner, 'shadow-blacklight') ? BLACKLIGHT_BURN_FROM : BURN_FROM; }
  private kindsOf(owner: Owner): TrapKind[] { return this.up(owner, 'e') ? ALL_KINDS : BASE_KINDS; }
  /** F+: a primed trap hits up to twice as hard. */
  private power(tr: Trap): number {
    const focus = this.focus(tr.owner, 'shadow-trapper') ? TRAPPER_POWER : this.focus(tr.owner, 'shadow-blacklight') ? BLACKLIGHT_TRAPS : 1;
    return (1 + PRIME_POWER * tr.charge) * focus;
  }
  /** E+ makes every trap bigger; F+ charge grows it further. */
  private sizeMult(tr: Trap): number { return (this.up(tr.owner, 'e') ? BIG_TRAP : 1) * (1 + PRIME_GROW * tr.charge); }
  private trapR(tr: Trap): number { return TRAP_R[tr.kind] * this.sizeMult(tr); }

  isShadow(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === SHADOW_ELEMENT_ID : this.api.npcElementId === SHADOW_ELEMENT_ID;
  }

  /** This sim decides `owner`'s hits: always our own; the npc's only when it is a local bot. */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  /** Who `owner` is hunting, whatever this sim decides — for the pictures. */
  private foesOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    return (owner === 'player' ? this.api.enemies : [this.api.player]).filter((f) => this.alive(f));
  }

  private gfx(owner: Owner): ShadowFx {
    let fx = this.fxBy[owner];
    if (!fx) { fx = new ShadowFx(this.api.scene, this.col(owner)); this.fxBy[owner] = fx; }
    return fx;
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private aimPoint(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  private nearest<T extends Pt>(list: T[], x: number, y: number, max = Infinity): T | null {
    let best: T | null = null;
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

  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, aoe = false, dot = false): number {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return 0;
    t.lastDamageOwner = owner;
    t.lastIncomingDamage = 0;
    t.takeDamage(Math.max(1, Math.round(base)), { source: this.fighter(owner), sourceX: x, sourceY: y, aoe, dot });
    return Math.max(0, t.lastIncomingDamage);
  }

  // ── The shadow bar ─────────────────────────────────────────────────────────

  /** 0 … 1. */
  shadowOf(f: Fighter): number { return Phaser.Math.Clamp(f.hopelessness / SHADOW_MAX, 0, 1); }
  isSick(f: Fighter): boolean { return f.shadowSickUntil > Date.now(); }
  private stunMult(f: Fighter): number { return 1 + (STUN_AT_MAX - 1) * this.shadowOf(f); }

  /** Pour shadow into `t` (doubled while sick). A full bar wakes their shadow. */
  private addShadow(owner: Owner, t: Fighter, amount: number): void {
    if (!this.simulates(owner) || !this.alive(t) || amount <= 0) return;
    if (t.passivesSealed?.()) return;
    const gain = amount * (this.isSick(t) ? 2 : 1) * (this.focus(owner, 'shadow-haunting') ? HAUNT_POUR : 1);
    t.hopelessness = Math.min(SHADOW_MAX, t.hopelessness + gain);
    this.lastGain.set(t, this.now);
    if (t.hopelessness >= SHADOW_MAX - 0.001) this.wake(owner, t);
  }

  private wake(owner: Owner, t: Fighter, relay = true): void {
    t.hopelessness = 0;
    const n = this.livings.filter((l) => l.victim === t).length;
    const a = Math.random() * TAU;
    this.livings.push({
      owner, victim: t, x: t.x + Math.cos(a) * 30, y: t.y + Math.sin(a) * 30, ang: a + Math.PI,
      delay: LIVING_DELAY_MS + n * LIVING_DELAY_STEP_MS, cdUntil: this.now + 900, windupAt: 0, slashAt: 0,
    });
    const fx = this.gfx(owner);
    fx.implosion(t.x, t.y, 60);
    fx.wisps(t.x, t.y + 14, 14, { speed: 120, size: 3.5, life: 700, depth: 8 });
    this.sfx(owner, 'black-hole', t.x, 1.4, 0.55);
    if (relay && owner === 'player' && t.netGhost) this.send('shd-ls');
  }

  private stun(t: Fighter, ms: number): void {
    if (t.unstoppable) return;
    const m = ms * this.stunMult(t);
    t.stunnedUntil = Math.max(t.stunnedUntil, Date.now() + m);
    t.applyDisarm(m);
    if (t !== this.api.player) t.earthStunnedUntil = Math.max(t.earthStunnedUntil, this.now + m);
    this.stunSeen.set(t, t.stunnedUntil);
  }

  private sickTrapMult(t: Fighter): number { return this.isSick(t) ? SICK_TRAP_MULT : 1; }

  /** Every fighter some Shadow on this sim is hunting. */
  private hunted(): Fighter[] {
    const out = new Set<Fighter>();
    for (const o of BOTH) if (this.isShadow(o)) for (const f of this.foesOf(o)) out.add(f);
    return [...out];
  }

  private tickBars(dt: number): void {
    const now = this.now;
    const wall = Date.now();
    for (const o of BOTH) {
      if (!this.isShadow(o) || !this.simulates(o)) continue;
      for (const f of this.targetsOf(o)) {
        // Decay where the bar is decided; a remote bar arrives over the wire.
        if (f.hopelessness > 0 && !this.isSick(f) && now - (this.lastGain.get(f) ?? -1e9) > DECAY_GRACE_MS) {
          f.hopelessness = Math.max(0, f.hopelessness - DECAY_PER_S * (this.focus(o, 'shadow-haunting') ? HAUNT_DECAY : 1) * dt);
        }
        // Any fresh stun on a shadowed foe is stretched by their bar (once per stun).
        const seen = this.stunSeen.get(f) ?? 0;
        if (f.stunnedUntil > seen + 5 && f.stunnedUntil > wall) {
          const k = this.stunMult(f) - 1;
          if (k > 0.01 && !f.unstoppable) {
            const ext = (f.stunnedUntil - Math.max(seen, wall)) * k;
            f.stunnedUntil += ext;
            if (f !== this.api.player && f.earthStunnedUntil > now) f.earthStunnedUntil += ext;
          }
          this.stunSeen.set(f, f.stunnedUntil);
        }
      }
    }
  }

  /** The swollen hitboxes and the damage cut, on every sim, from the bars it has. */
  private applyMults(): void {
    const want = new Set(this.hunted());
    for (const f of this.sized) {
      if (want.has(f) && f.active) continue;
      if (f.shadowHitboxMult !== 1) { f.shadowHitboxMult = 1; if (f.active) f.applySizeMult(); }
      this.sized.delete(f);
    }
    for (const f of want) {
      const m = 1 + (HITBOX_AT_MAX - 1) * this.shadowOf(f);
      if (Math.abs(m - f.shadowHitboxMult) > 0.04 || (m === 1 && f.shadowHitboxMult !== 1)) {
        f.shadowHitboxMult = m;
        f.applySizeMult();
      }
      this.sized.add(f);
    }
    // A shadowed fighter deals less: carried on the *Shadow's* incoming multiplier.
    for (const f of this.cut) f.hopelessIncomingMult = 1;
    this.cut.clear();
    for (const o of BOTH) {
      if (!this.isShadow(o)) continue;
      const me = this.fighter(o);
      let worst = 0;
      for (const f of this.foesOf(o)) worst = Math.max(worst, f.hopelessness);
      me.hopelessIncomingMult = me.passivesSealed?.() ? 1 : 1 - Math.min(DMG_CUT_CAP, worst * DMG_CUT_PER_POINT);
      this.cut.add(me);
    }
  }

  // ── The living shadows ─────────────────────────────────────────────────────

  private tickHistory(): void {
    const now = this.now;
    const live = new Set(this.livings.map((l) => l.victim));
    for (const f of [...this.hist.keys()]) if (!live.has(f)) this.hist.delete(f);
    for (const f of live) {
      let h = this.hist.get(f);
      if (!h) { h = []; this.hist.set(f, h); }
      h.push({ x: f.x, y: f.y, t: now });
      while (h.length > 2 && now - h[0].t > HIST_MS) h.shift();
    }
  }

  private delayedPos(f: Fighter, delay: number): Pt {
    const h = this.hist.get(f);
    if (!h || !h.length) return { x: f.x, y: f.y };
    const at = this.now - delay;
    for (let i = h.length - 1; i >= 0; i--) if (h[i].t <= at) return h[i];
    return h[0];
  }

  /** Q+: a red shade on this victim speeds up every other shadow chasing them. */
  private boosted(l: Living): boolean {
    return !l.red && this.livings.some((x) => x.red && x.victim === l.victim && x.owner === l.owner);
  }

  private tickLivings(dt: number): void {
    const now = this.now;
    this.livings = this.livings.filter((l) => {
      const v = l.victim;
      if (!this.alive(v)) return false;
      if (l.red && now >= (l.until ?? 0)) {
        this.gfx(l.owner).wisps(l.x, l.y, 14, { speed: 90, size: 3.5, life: 600, depth: 8 });
        return false;
      }
      const boost = this.boosted(l);
      const haunting = this.focus(l.owner, 'shadow-haunting');
      const speed = l.red ? RED_SPEED : LIVING_SPEED * (boost ? BOOST_SPEED : 1);
      let goal = this.delayedPos(v, l.delay * (boost ? BOOST_DELAY : 1));
      // It stops a step short of them rather than vanishing under their body.
      const keep = this.bodyR(v) + (l.red ? RED_R : LIVING_R) - 2;
      const gv = Math.hypot(goal.x - v.x, goal.y - v.y);
      if (gv < keep) {
        const a = gv > 0.5 ? Math.atan2(goal.y - v.y, goal.x - v.x) : Math.atan2(l.y - v.y, l.x - v.x);
        goal = { x: v.x + Math.cos(a) * keep, y: v.y + Math.sin(a) * keep };
      }
      const dx = goal.x - l.x, dy = goal.y - l.y;
      const d = Math.hypot(dx, dy);
      const step = Math.min(d, speed * dt);
      if (d > 0.5) { l.x += (dx / d) * step; l.y += (dy / d) * step; }
      l.ang = Math.atan2(v.y - l.y, v.x - l.x);
      const reach = Math.hypot(v.x - l.x, v.y - l.y);
      const r = this.bodyR(v);
      if (!l.windupAt && now >= l.cdUntil && reach < LIVING_REACH + r * 0.5) l.windupAt = now;
      if (l.windupAt && now - l.windupAt >= LIVING_WINDUP_MS) {
        l.windupAt = 0;
        l.slashAt = now;
        l.cdUntil = now + (l.red ? RED_CD_MS : LIVING_CD_MS * (boost ? BOOST_CD : 1)) * (haunting ? HAUNT_SLASH_CD : 1);
        this.sfx(l.owner, 'slash', l.x, l.red ? 0.6 : 0.75, 0.5);
        if (reach < LIVING_HIT + r * 0.5) {
          this.gfx(l.owner).lash(v.x, v.y, l.ang, l.red ? 44 : 34);
          if (l.red) this.redRake(l.owner, v, l.x, l.y);
          else this.hurt(l.owner, v, LIVING_DMG * (haunting ? HAUNT_SLASH : 1), l.x, l.y);
        }
      }
      return true;
    });
  }

  /** The red shade's rake: heavier, pours in shadow and sets them alight in shadow flame. */
  private redRake(owner: Owner, v: Fighter, x: number, y: number): void {
    if (!this.simulates(owner)) return;
    this.hurt(owner, v, RED_DMG * (this.focus(owner, 'shadow-haunting') ? HAUNT_SLASH : 1), x, y);
    this.addShadow(owner, v, RED_SHADOW);
    this.dots = this.dots.filter((d) => !(d.victim === v && d.owner === owner && d.kind === 'flame'));
    this.dots.push({ owner, victim: v, until: this.now + FLAME_MS * v.statusDurMult, tick: 0, kind: 'flame', dps: FLAME_DPS, sps: 0 });
  }

  /** Q+ Stifling Shade: a red, horned shadow on the nearest foe (every sim lays it from the cast). */
  private summonRed(owner: Owner): void {
    const f = this.fighter(owner);
    const v = this.nearest(this.foesOf(owner), f.x, f.y);
    if (!v) return;
    const a = Math.atan2(f.y - v.y, f.x - v.x);
    this.livings = this.livings.filter((l) => !(l.red && l.owner === owner));
    this.livings.push({
      owner, victim: v, x: v.x + Math.cos(a) * 60, y: v.y + Math.sin(a) * 60, ang: a + Math.PI,
      delay: RED_DELAY_MS, cdUntil: this.now + 700, windupAt: 0, slashAt: 0, red: true, until: this.now + RED_MS,
    });
    const fx = this.gfx(owner);
    fx.implosion(v.x + Math.cos(a) * 60, v.y + Math.sin(a) * 60, 50);
    fx.wisps(v.x + Math.cos(a) * 60, v.y + Math.sin(a) * 60, 16, { speed: 130, size: 3.5, life: 650, depth: 8 });
  }

  // ── Click: Abyss Claw ──────────────────────────────────────────────────────

  doClaw(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const a = Math.atan2(ty - f.y, tx - f.x);
    this.claws.push({
      owner, x: f.x + Math.cos(a) * 20, y: f.y + Math.sin(a) * 20,
      vx: Math.cos(a) * CLAW_SPEED, vy: Math.sin(a) * CLAW_SPEED, travelled: 0, born: this.now,
    });
    this.avatarOf(owner)?.play('punch', a);
    this.sfx(owner, 'claw', f.x, 1.1, 0.5);
  }

  private tickClaws(dt: number): void {
    this.claws = this.claws.filter((c) => {
      const sx = c.vx * dt, sy = c.vy * dt;
      c.x += sx; c.y += sy;
      c.travelled += Math.hypot(sx, sy);
      const b = this.api.bounds;
      if (c.travelled >= CLAW_RANGE || !b.contains(c.x, c.y)) {
        this.gfx(c.owner).wisps(c.x, c.y, 5, { speed: 50, size: 2.5, life: 380 });
        return false;
      }
      if (!this.simulates(c.owner)) return true;
      for (const t of this.targetsOf(c.owner)) {
        if (Math.hypot(t.x - c.x, t.y - c.y) > this.bodyR(t) + 10) continue;
        this.clawHit(c.owner, t, c.x, c.y);
        return false;
      }
      // Click+: the hand closes on one of our own traps and drags it.
      if (c.travelled > 30 && this.up(c.owner, 'click')) {
        const tr = this.traps.find((x) => x.owner === c.owner && Math.hypot(x.x - c.x, x.y - c.y) <= this.trapR(x) + DRAG_GRAB);
        if (tr) { this.grabTrap(c.owner, tr); return false; }
      }
      return true;
    });
  }

  private grabTrap(owner: Owner, tr: Trap): void {
    this.drags = this.drags.filter((d) => d.owner !== owner && d.trap !== tr);
    this.drags.push({ owner, trap: tr, until: this.now + DRAG_MS, relayAt: 0 });
    this.gfx(owner).bloom(tr.x, tr.y, 14, 6);
    this.sfx(owner, 'tentacle', tr.x, 1.4, 0.4);
  }

  /** Where `owner` drags a trap: the player's cursor (while Click is held); a bot's target. */
  private dragGoal(owner: Owner): Pt | null {
    if (owner === 'player') return this.api.pointer.leftButtonDown() ? { x: this.api.pointer.worldX, y: this.api.pointer.worldY } : null;
    const tg = this.nearest(this.targetsOf(owner), this.api.npc.x, this.api.npc.y);
    return tg ? { x: tg.x, y: tg.y } : null;
  }

  private tickDrags(dt: number): void {
    const now = this.now;
    this.drags = this.drags.filter((d) => {
      const tr = d.trap;
      const goal = this.dragGoal(d.owner);
      const done = !goal || now >= d.until || !this.traps.includes(tr);
      if (!done) {
        const dx = goal.x - tr.x, dy = goal.y - tr.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 3) {
          const step = Math.min(dist, DRAG_SPEED * dt);
          const c = this.clamp(tr.x + (dx / dist) * step, tr.y + (dy / dist) * step, 16);
          tr.x = c.x; tr.y = c.y;
        }
      }
      if (d.owner === 'player' && this.traps.includes(tr) && (done || now >= d.relayAt)) {
        d.relayAt = now + DRAG_RELAY_MS;
        this.send(`shd-tm:${tr.id}:${Math.round(this.mx(tr.x))}:${Math.round(tr.y)}`);
      }
      return !done;
    });
  }

  private clawHit(owner: Owner, t: Fighter, x: number, y: number): void {
    this.hurt(owner, t, CLAW_DMG * (this.focus(owner, 'shadow-trapper') ? 0.6 : this.focus(owner, 'shadow-blacklight') ? 0.7 : 1), x, y);
    this.addShadow(owner, t, CLAW_SHADOW);
    this.gfx(owner).bloom(x, y, 22, 8);
    this.sfx(owner, 'tentacle', x, 1.2, 0.45);
    if (t.unstoppable || t.knockbackImmune) return;
    this.pulls = this.pulls.filter((p) => p.victim !== t);
    if (t.netGhost) {
      // Our replica of the remote's body is their stream: their own sim hauls it.
      const p = this.pullPoint(owner, t);
      this.send(`shd-pl:${Math.round(this.mx(p.x))}:${Math.round(p.y)}`);
      this.pulls.push({ owner, victim: t, until: this.now + PULL_MS, fixed: p });
      return;
    }
    this.pulls.push({ owner, victim: t, until: this.now + PULL_MS, fixed: null });
  }

  /** Where `owner` drags a clawed victim: the player's cursor; the bot's best trap (or itself). */
  private pullPoint(owner: Owner, v: Fighter): Pt {
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    return this.npcPullPoint(v);
  }

  private tickPulls(dt: number): void {
    const now = this.now;
    this.pulls = this.pulls.filter((p) => {
      const v = p.victim;
      if (now >= p.until || !this.alive(v)) return false;
      if (v.netGhost) return true; // picture only
      const goal = p.fixed ?? this.pullPoint(p.owner, v);
      const dx = goal.x - v.x, dy = goal.y - v.y;
      const d = Math.hypot(dx, dy);
      if (d < 6) return true;
      const step = Math.min(d, PULL_SPEED * dt);
      const c = this.clamp(v.x + (dx / d) * step, v.y + (dy / d) * step, this.bodyR(v));
      v.setPosition(c.x, c.y);
      return true;
    });
  }

  // ── E: Construct Trap ──────────────────────────────────────────────────────

  trapKindOf(owner: Owner): TrapKind { return this.side(owner).trap; }

  setTrapKind(owner: Owner, kind: TrapKind, relay = true): void {
    const s = this.side(owner);
    if (s.trap === kind) return;
    s.trap = kind;
    if (relay && owner === 'player') this.send(`shd-tk:${kind}`);
  }

  private turnDial(dir: number): void {
    const s = this.side('player');
    const kinds = this.kindsOf('player');
    const i = (Math.max(0, kinds.indexOf(s.trap)) + dir + kinds.length) % kinds.length;
    this.setTrapKind('player', kinds[i]);
    Sfx.play('ui-click', { volume: 0.25, rate: 0.8 });
  }

  /** Begin the 1s build where `owner` stands (the cast lands when it completes). */
  private startBuild(owner: Owner): void {
    const f = this.fighter(owner);
    this.side(owner).build = { x: f.x, y: f.y, start: this.now };
    this.avatarOf(owner)?.setHold('sow');
    this.sfx(owner, 'trap-set', f.x, 0.7, 0.3);
  }

  private stopBuild(owner: Owner): void {
    this.side(owner).build = null;
    this.avatarOf(owner)?.setHold(null);
  }

  /** The build: held still for a second, or broken by a step. Returns true the frame it completes. */
  private tickBuild(owner: Owner): boolean {
    const s = this.side(owner);
    const b = s.build;
    if (!b) return false;
    const f = this.fighter(owner);
    if (!this.alive(f) || Math.hypot(f.x - b.x, f.y - b.y) > BUILD_DRIFT) {
      this.stopBuild(owner);
      if (owner === 'player') Sfx.play('ui-denied', { volume: 0.25 });
      return false;
    }
    if (this.now - b.start < this.buildMs(owner)) return false;
    this.stopBuild(owner);
    return true;
  }

  isBuilding(owner: Owner): boolean { return !!this.side(owner).build; }

  /** The cast: the trap appears at the caster's feet. */
  doTrap(owner: Owner, x: number, y: number): void {
    const s = this.side(owner);
    let kind = s.trap;
    if (!this.kindsOf(owner).includes(kind)) kind = 'snap';
    const p = this.clamp(x, y, 16);
    const mine = this.traps.filter((t) => t.owner === owner);
    if (mine.length >= (this.focus(owner, 'shadow-trapper') ? TRAPPER_MAX : TRAP_MAX)) { this.traps.splice(this.traps.indexOf(mine[0]), 1); mine.shift(); }
    // The Shot Trap points the way you face: our cursor, a local bot's target, a remote's word.
    let ang = s.trapAng;
    if (this.simulates(owner)) {
      const f = this.fighter(owner);
      const a = this.aimPoint(owner);
      ang = Math.atan2(a.y - f.y, a.x - f.x);
    }
    const tr: Trap = {
      owner, kind, x: p.x, y: p.y + 14, born: this.now, seed: Math.random() * 10,
      id: ++s.trapSeq, ang, charge: 0, wire: null, nextShotAt: 0,
    };
    // A Tripwire waits for the next trap you build, and strings itself to it.
    const last = mine[mine.length - 1];
    if (last && last.kind === 'tripwire' && !last.wire) last.wire = tr;
    this.traps.push(tr);
    if (owner === 'player') {
      this.gfx(owner).stain(p.x, p.y + 14, this.trapR(tr));
      this.sfx(owner, 'trap-set', p.x, 1, 0.5);
    }
    this.avatarOf(owner)?.play('slam', Math.PI / 2);
  }

  private tickTraps(dt: number): void {
    const now = this.now;
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const tr = this.traps[i];
      if (now - tr.born > TRAP_LIFE_MS || !this.isShadow(tr.owner)) { this.traps.splice(i, 1); continue; }
      this.tickPrime(tr, dt);
      if (now - tr.born < TRAP_ARM_MS) continue;
      // A Shot Trap fires on every sim (the darts' damage is still decided by its owner's).
      if (tr.kind === 'shot') this.tickShot(tr);
      // A Tripwire post is only an anchor: its wire does the work.
      if (tr.kind === 'tripwire' || !this.simulates(tr.owner)) continue;
      const r = this.trapR(tr);
      const hit = this.targetsOf(tr.owner).find((t) => Math.hypot(t.x - tr.x, t.y - tr.y) <= r + this.bodyR(t) * 0.5);
      if (!hit) continue;
      this.traps.splice(i, 1);
      this.spring(tr, hit);
      if (tr.owner === 'player') this.send(`shd-tx:${tr.id}:${Math.round(this.mx(tr.x))}:${Math.round(tr.y)}`);
    }
    this.tickWires();
  }

  /** F+ Lunar Primer: a trap in its owner's lantern light charges up (and keeps the charge). */
  private tickPrime(tr: Trap, dt: number): void {
    if (tr.charge >= 1 || !this.up(tr.owner, 'f')) return;
    const lit = this.lanterns.some((l) => l.owner === tr.owner && Math.hypot(tr.x - l.x, tr.y - l.y) <= this.lanternR(l.owner));
    if (lit) tr.charge = Math.min(1, tr.charge + (dt * 1000) / PRIME_MS);
  }

  /** The Shot Trap: whoever stands in its line draws a dart. */
  private tickShot(tr: Trap): void {
    if (this.now < tr.nextShotAt) return;
    const cx = Math.cos(tr.ang), cy = Math.sin(tr.ang);
    const range = SHOT_RANGE * this.sizeMult(tr);
    const inLine = this.targetsOf(tr.owner).some((t) => {
      const dx = t.x - tr.x, dy = t.y - tr.y;
      const along = dx * cx + dy * cy;
      return along > 0 && along < range && Math.abs(dx * cy - dy * cx) < SHOT_HALF_W + this.bodyR(t) * 0.5;
    });
    if (!inLine) return;
    tr.nextShotAt = this.now + SHOT_CD_MS;
    this.darts.push({
      owner: tr.owner, x: tr.x + cx * 12, y: tr.y + cy * 12, vx: cx * DART_SPEED, vy: cy * DART_SPEED, travelled: 0, power: this.power(tr),
    });
    this.sfx(tr.owner, 'whoosh', tr.x, 1.8, 0.35);
  }

  private tickDarts(dt: number): void {
    this.darts = this.darts.filter((d) => {
      const sx = d.vx * dt, sy = d.vy * dt;
      d.x += sx; d.y += sy;
      d.travelled += Math.hypot(sx, sy);
      if (d.travelled > SHOT_RANGE * 1.8 || !this.api.bounds.contains(d.x, d.y)) return false;
      const t = this.targetsOf(d.owner).find((f) => Math.hypot(f.x - d.x, f.y - d.y) <= this.bodyR(f) + 4);
      if (!t) return true;
      this.dartHit(d.owner, t, d.x, d.y, d.power);
      return false;
    });
  }

  /** A dart: a scratch, then a long pour of shadow. */
  private dartHit(owner: Owner, t: Fighter, x: number, y: number, power: number): void {
    this.gfx(owner).bloom(x, y, 10, 5);
    this.sfx(owner, 'tentacle', x, 1.8, 0.35);
    if (!this.simulates(owner)) return;
    this.hurt(owner, t, DART_DMG * power * this.sickTrapMult(t), x, y);
    this.dots = this.dots.filter((d) => !(d.victim === t && d.owner === owner && d.kind === 'dart'));
    this.dots.push({ owner, victim: t, until: this.now + DART_MS, tick: 0, kind: 'dart', dps: 0, sps: (DART_SHADOW * power) / (DART_MS / 1000) });
  }

  /** Tripwires: a foe on a live wire is tangled (every sim — a victim's own legs feel it). */
  private tickWires(): void {
    for (const tr of this.traps) {
      const w = tr.wire;
      if (tr.kind !== 'tripwire' || !w) continue;
      if (!this.traps.includes(w)) { tr.wire = null; continue; }
      if (this.now - w.born < TRAP_ARM_MS) continue;
      const p = Math.max(this.power(tr), this.power(w));
      for (const t of this.targetsOf(tr.owner)) {
        if (this.segDist(t.x, t.y, tr.x, tr.y, w.x, w.y) > WIRE_W * this.sizeMult(tr) + this.bodyR(t) * 0.5) continue;
        this.tangle(tr.owner, t, p);
      }
    }
  }

  private segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const k = l2 > 0 ? Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
    return Math.hypot(px - (ax + dx * k), py - (ay + dy * k));
  }

  private tangle(owner: Owner, t: Fighter, power: number): void {
    const was = this.tangles.get(t);
    if (!was || was.until < this.now) {
      this.gfx(owner).wisps(t.x, t.y + 12, 8, { speed: 60, size: 2.5, life: 450 });
      this.sfx(owner, 'snap-back', t.x, 1.6, 0.35);
    }
    this.tangles.set(t, { until: this.now + TANGLE_MS * power, owner, vuln: TANGLE_VULN * power });
  }

  private slow(t: Fighter, mult: number, ms: number): void {
    const was = this.slows.get(t);
    const until = this.now + ms;
    this.slows.set(t, { until: Math.max(until, was?.until ?? 0), mult: Math.min(mult, was && was.until > this.now ? was.mult : 1) });
  }

  /** Writes `shadowSlowMult` (every sim) and `shadowIncomingMult` (only where its owner's hits are decided). */
  private applySlows(): void {
    for (const f of this.slowed) { f.shadowSlowMult = 1; f.shadowIncomingMult = 1; }
    this.slowed.clear();
    const now = this.now;
    for (const [f, s] of this.slows) {
      if (now >= s.until || !f.active) { this.slows.delete(f); continue; }
      f.shadowSlowMult = Math.min(f.shadowSlowMult, s.mult);
      this.slowed.add(f);
    }
    for (const [f, tg] of this.tangles) {
      if (now >= tg.until || !f.active) { this.tangles.delete(f); continue; }
      f.shadowSlowMult = Math.min(f.shadowSlowMult, TANGLE_SLOW);
      if (this.simulates(tg.owner)) f.shadowIncomingMult = 1 + tg.vuln;
      this.slowed.add(f);
    }
  }

  private tickCaltrops(): void {
    const now = this.now;
    this.caltrops = this.caltrops.filter((c) => {
      if (now - c.born > CALTROP_MS || !this.isShadow(c.owner)) return false;
      const t = this.targetsOf(c.owner).find((f) => Math.hypot(f.x - c.x, f.y - c.y) <= CALTROP_R + this.bodyR(f) * 0.5);
      if (!t) return true;
      this.slow(t, CALTROP_SLOW, CALTROP_SLOW_MS * c.power);
      this.hurt(c.owner, t, CALTROP_DMG * c.power * this.sickTrapMult(t), c.x, c.y);
      this.gfx(c.owner).wisps(c.x, c.y, 4, { speed: 50, size: 2, life: 300 });
      return false;
    });
  }

  /**
   * A trap goes off. `victim` is null when this is a remote trap's picture. `forced`: the trap was
   * thrown onto its victim (R+), so a Shot Trap hits point-blank and a Tripwire tangles outright.
   */
  private spring(tr: Trap, victim: Fighter | null, forced = false): void {
    const o = tr.owner;
    const fx = this.gfx(o);
    const p = this.power(tr);
    const k = this.sizeMult(tr);
    const sick = (t: Fighter): number => this.sickTrapMult(t) * p;
    if (tr.kind === 'snap') {
      this.fx.push({ kind: 'snap', owner: o, x: tr.x, y: tr.y, r: this.trapR(tr), born: this.now, ms: 450 });
      this.sfx(o, 'trap-snap', tr.x, 1, 0.75);
      if (victim) {
        this.hurt(o, victim, SNAP_DMG * sick(victim), tr.x, tr.y);
        if (this.simulates(o)) this.stun(victim, SNAP_STUN_MS * (1 + 0.5 * tr.charge));
        this.addShadow(o, victim, SNAP_SHADOW * p);
      }
    } else if (tr.kind === 'plume') {
      const r = splashOf(this.fighter(o), PLUME_R * k);
      this.fx.push({ kind: 'boom', owner: o, x: tr.x, y: tr.y, r, born: this.now, ms: 420 });
      fx.ring(tr.x, tr.y, 10, r * 1.2, this.api.color(o, SHADOW.lilac), 380, 4, 7);
      fx.wisps(tr.x, tr.y, 16, { speed: 150, size: 4, life: 600, depth: 8 });
      this.sfx(o, 'explosion-medium', tr.x, 0.8, 0.6);
      this.api.scene.cameras.main.shake(140, 0.005);
      if (this.simulates(o)) {
        for (const t of this.targetsOf(o)) {
          if (Math.hypot(t.x - tr.x, t.y - tr.y) > r + this.bodyR(t) * 0.5) continue;
          this.hurt(o, t, PLUME_DMG * sick(t), tr.x, tr.y, true);
        }
        this.api.notifyAoe(tr.x, tr.y, r, o, PLUME_DMG * p);
      }
      this.mists.push({ owner: o, x: tr.x, y: tr.y, born: this.now, tick: 0, seed: Math.random() * 10, power: p, r: splashOf(this.fighter(o), MIST_R * k) });
    } else if (tr.kind === 'venom') {
      fx.bloom(tr.x, tr.y, this.trapR(tr), 12);
      this.sfx(o, 'status-poison', tr.x, 0.9, 0.6);
      if (victim && this.simulates(o)) {
        this.hurt(o, victim, VENOM_BITE * sick(victim), tr.x, tr.y);
        this.dots = this.dots.filter((d) => !(d.victim === victim && d.owner === o && d.kind === 'venom'));
        this.dots.push({ owner: o, victim, until: this.now + VENOM_MS * victim.statusDurMult, tick: 0, kind: 'venom', dps: VENOM_DPS * p, sps: VENOM_SHADOW_PER_S * p });
      }
    } else if (tr.kind === 'shot') {
      if (forced && victim) { this.dartHit(o, victim, victim.x, victim.y, p); return; }
      // Stepped on: it breaks, harmlessly.
      fx.wisps(tr.x, tr.y, 8, { speed: 70, size: 2.5, life: 400 });
      this.sfx(o, 'ui-denied', tr.x, 0.7, 0.3);
    } else if (tr.kind === 'tripwire') {
      fx.wisps(tr.x, tr.y, 6, { speed: 60, size: 2, life: 350 });
      if (victim) this.tangle(o, victim, p);
    } else {
      // Shrapnel: a small pop, and caltrops everywhere. The layout is fixed so both sims agree.
      this.fx.push({ kind: 'boom', owner: o, x: tr.x, y: tr.y, r: this.trapR(tr) * 1.4, born: this.now, ms: 320 });
      fx.wisps(tr.x, tr.y, 10, { speed: 140, size: 2.5, life: 450, depth: 8 });
      this.sfx(o, 'explosion-small', tr.x, 1.1, 0.55);
      if (victim) this.hurt(o, victim, SHRAP_DMG * sick(victim), tr.x, tr.y);
      const n = CALTROP_N + Math.round(4 * tr.charge);
      const spread = CALTROP_SPREAD * k;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + (i % 2) * 0.4;
        const d = spread * (0.35 + 0.65 * (((i * 7) % n) / n));
        const c = this.clamp(tr.x + Math.cos(a) * d, tr.y + Math.sin(a) * d, 10);
        this.caltrops.push({ owner: o, x: c.x, y: c.y, born: this.now, power: p, seed: i * 1.7 });
      }
    }
  }

  private tickMists(dt: number): void {
    const now = this.now;
    this.mists = this.mists.filter((m) => {
      if (now - m.born > MIST_MS) return false;
      m.tick += dt;
      if (m.tick >= 0.25) {
        m.tick -= 0.25;
        for (const t of this.targetsOf(m.owner)) {
          if (Math.hypot(t.x - m.x, t.y - m.y) <= m.r + this.bodyR(t) * 0.4) this.addShadow(m.owner, t, MIST_SHADOW_PER_S * 0.25 * m.power);
        }
      }
      return true;
    });
  }

  private tickDots(dt: number): void {
    const now = this.now;
    this.dots = this.dots.filter((d) => {
      if (now >= d.until || !this.alive(d.victim)) return false;
      d.tick += dt;
      if (d.tick >= 0.5) {
        d.tick -= 0.5;
        if (d.dps > 0) {
          // Venom is a trap's (sickness doubles it); the red shade's flame burns hotter on a fuller bar.
          const dps = d.kind === 'venom' ? d.dps * this.sickTrapMult(d.victim) : d.kind === 'flame' ? d.dps * (1 + this.shadowOf(d.victim)) : d.dps;
          this.hurt(d.owner, d.victim, Math.max(1, dps * 0.5), d.victim.x, d.victim.y, false, true);
        }
        if (d.sps > 0) this.addShadow(d.owner, d.victim, d.sps * 0.5);
      }
      return true;
    });
  }

  // ── R: Blight Bomb ─────────────────────────────────────────────────────────

  bombOut(owner: Owner): boolean { return !!this.side(owner).bomb; }

  doBlight(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    if (s.bomb) { this.pressBomb(owner); return; }
    const f = this.fighter(owner);
    const a = Math.atan2(ty - f.y, tx - f.x);
    s.bomb = {
      owner, x: f.x + Math.cos(a) * 20, y: f.y + Math.sin(a) * 20, vx: Math.cos(a) * BOMB_SPEED, vy: Math.sin(a) * BOMB_SPEED,
      travelled: 0, stuck: null, landed: false, until: this.now + BOMB_FUSE_MS, armedAt: 0,
    };
    this.avatarOf(owner)?.play('punch', a);
    this.sfx(owner, 'whoosh', f.x, 0.8, 0.45);
  }

  private tickBombs(dt: number): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const b = s.bomb;
      if (!b) continue;
      if (!this.isShadow(owner)) { s.bomb = null; continue; }
      if (b.stuck) {
        if (!this.alive(b.stuck)) { b.stuck = null; b.landed = true; }
        else { b.x = b.stuck.x + 10; b.y = b.stuck.y - 6; }
      } else if (!b.landed) {
        const sx = b.vx * dt, sy = b.vy * dt;
        b.x += sx; b.y += sy;
        b.travelled += Math.hypot(sx, sy);
        if (b.travelled >= BOMB_RANGE || !this.api.bounds.contains(b.x, b.y)) {
          const c = this.clamp(b.x, b.y, 10);
          b.x = c.x; b.y = c.y; b.landed = true;
        } else if (this.simulates(owner)) {
          for (const t of this.targetsOf(owner)) {
            if (Math.hypot(t.x - b.x, t.y - b.y) > this.bodyR(t) + 8) continue;
            b.stuck = t;
            this.sfx(owner, 'snap-back', t.x, 1.4, 0.45);
            if (owner === 'player' && t.netGhost) this.send('shd-bs');
            break;
          }
        }
      }
      // An unattended bomb goes off on its own; a remote one waits for its owner's word.
      // A wound one (R+) goes off as its ring lands, unless the beat is struck first.
      const wound = b.armedAt > 0 && this.now >= b.armedAt + ARM_MS + BEAT_TOL_MS;
      if ((wound || (!b.armedAt && this.now >= b.until)) && this.simulates(owner)) this.detonate(owner);
    }
  }

  /** The recast: set it off — or, with R+, wind the timing ring first. */
  private pressBomb(owner: Owner): void {
    const b = this.side(owner).bomb;
    if (!b) return;
    if (!this.up(owner, 'r')) { this.detonate(owner); return; }
    if (!b.armedAt) { this.armBomb(owner); return; }
    this.detonate(owner, true, this.onBeat(b));
  }

  private armBomb(owner: Owner, relay = true): void {
    const b = this.side(owner).bomb;
    if (!b || b.armedAt) return;
    b.armedAt = this.now;
    this.gfx(owner).ring(b.x, b.y, RING_START_R, RING_START_R + 16, this.api.color(owner, SHADOW.pale), 240, 2, 9);
    this.sfx(owner, 'clock-tick', b.x, 1.2, 0.6);
    if (relay && owner === 'player') this.send('shd-ba');
  }

  /** 0 … 1 as the R+ ring closes. */
  private ringK(b: Bomb): number { return Phaser.Math.Clamp((this.now - b.armedAt) / ARM_MS, 0, 1); }
  private onBeat(b: Bomb): boolean { return b.armedAt > 0 && Math.abs(this.now - (b.armedAt + ARM_MS)) <= BEAT_TOL_MS; }

  private detonate(owner: Owner, relay = true, beat = false): void {
    const s = this.side(owner);
    const b = s.bomb;
    if (!b) return;
    s.bomb = null;
    const fx = this.gfx(owner);
    this.fx.push({ kind: 'boom', owner, x: b.x, y: b.y, r: splashOf(this.fighter(owner), BOMB_R), born: this.now, ms: 420 });
    fx.ring(b.x, b.y, 8, splashOf(this.fighter(owner), BOMB_R) * 1.3, this.api.color(owner, SHADOW.amethyst), 420, 5, 8);
    fx.wisps(b.x, b.y, 18, { speed: 160, size: 4, life: 650, depth: 8 });
    this.sfx(owner, 'explosion-medium', b.x, 0.7, 0.65);
    if (beat) {
      fx.ring(b.x, b.y, 12, BEAT_TRAP_R, this.api.color(owner, SHADOW.pale), 520, 3, 9);
      fx.implosion(b.x, b.y, 70);
      this.sfx(owner, 'black-hole', b.x, 1.6, 0.6);
      this.api.scene.cameras.main.shake(180, 0.007);
    }
    if (relay && owner === 'player') this.send(beat ? 'shd-bd:1' : 'shd-bd');
    if (!this.simulates(owner)) return;
    const hit = new Set<Fighter>();
    if (b.stuck && this.alive(b.stuck)) hit.add(b.stuck);
    for (const t of this.targetsOf(owner)) if (Math.hypot(t.x - b.x, t.y - b.y) <= splashOf(this.fighter(owner), BOMB_R) + this.bodyR(t) * 0.5) hit.add(t);
    for (const t of hit) {
      this.hurt(owner, t, BOMB_DMG, b.x, b.y, true);
      t.shadowSickUntil = Math.max(t.shadowSickUntil, Date.now() + SICK_MS);
      this.addShadow(owner, t, BOMB_SHADOW);
      if (beat) this.stun(t, BEAT_STUN_MS);
    }
    this.api.notifyAoe(b.x, b.y, splashOf(this.fighter(owner), BOMB_R), owner, BOMB_DMG);
    if (beat && hit.size) this.pullTrapsOnto(owner, b, [...hit]);
  }

  /** R+ on the beat: dark energy throws every nearby trap of ours onto the nearest victim, and they all go off. */
  private pullTrapsOnto(owner: Owner, b: Pt, victims: Fighter[]): void {
    const mine = this.traps.filter((tr) => tr.owner === owner && Math.hypot(tr.x - b.x, tr.y - b.y) <= BEAT_TRAP_R);
    for (const tr of mine) {
      const v = this.nearest(victims.filter((f) => this.alive(f)), tr.x, tr.y);
      if (!v) break;
      this.fx.push({ kind: 'bolt', owner, x: tr.x, y: tr.y, x2: v.x, y2: v.y, r: 0, born: this.now, ms: 380 });
      this.traps.splice(this.traps.indexOf(tr), 1);
      tr.x = v.x; tr.y = v.y;
      this.spring(tr, v, true);
      if (owner === 'player') this.send(`shd-tx:${tr.id}:${Math.round(this.mx(tr.x))}:${Math.round(tr.y)}`);
    }
  }

  // ── F: Dark Lantern ────────────────────────────────────────────────────────

  doLantern(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const d = Math.hypot(tx - f.x, ty - f.y);
    const k = d > LANTERN_REACH ? LANTERN_REACH / d : 1;
    const p = this.clamp(f.x + (tx - f.x) * k, f.y + (ty - f.y) * k, 20);
    const mine = this.lanterns.filter((l) => l.owner === owner);
    if (mine.length >= LANTERN_MAX + (this.focus(owner, 'shadow-blacklight') ? 1 : 0)) this.lanterns.splice(this.lanterns.indexOf(mine[0]), 1);
    this.lanterns.push({ owner, x: p.x, y: p.y, born: this.now, tick: 0 });
    this.gfx(owner).stain(p.x, p.y, 20);
    this.avatarOf(owner)?.play('slam', Math.atan2(p.y - f.y, p.x - f.x));
    this.sfx(owner, 'lantern', p.x, 0.7, 0.5);
  }

  /** Burn per lantern tick at `shadow` (0–100): nothing under half, 1 → 4 over the top half. */
  private burnAt(owner: Owner, shadow: number): number {
    const from = this.burnFrom(owner);
    if (shadow < from) return 0;
    const burn = 1 + 3 * Phaser.Math.Clamp((shadow - from) / (SHADOW_MAX - from), 0, 1);
    return burn * (this.focus(owner, 'shadow-blacklight') ? BLACKLIGHT_BURN : 1);
  }

  private tickLanterns(dt: number): void {
    const now = this.now;
    this.lanterns = this.lanterns.filter((l) => {
      if (now - l.born > LANTERN_MS || !this.isShadow(l.owner)) {
        this.gfx(l.owner).wisps(l.x, l.y - 30, 8, { speed: 40, size: 3, life: 500 });
        return false;
      }
      l.tick += dt * 1000;
      if (l.tick < LANTERN_TICK_MS) return true;
      l.tick -= LANTERN_TICK_MS;
      for (const t of this.targetsOf(l.owner)) {
        if (Math.hypot(t.x - l.x, t.y - l.y) > this.lanternR(l.owner) + this.bodyR(t) * 0.4) continue;
        const burn = this.burnAt(l.owner, t.hopelessness);
        if (burn > 0) this.hurt(l.owner, t, burn, l.x, l.y, false, true);
        this.addShadow(l.owner, t, LANTERN_SHADOW_PER_TICK);
      }
      return true;
    });
  }

  private inLantern(f: Fighter, owner?: Owner): boolean {
    return this.lanterns.some((l) => (!owner || l.owner === owner) && Math.hypot(f.x - l.x, f.y - l.y) <= this.lanternR(l.owner) + this.bodyR(f) * 0.4);
  }

  // ── Q: We die in the dark ──────────────────────────────────────────────────

  private boardOf(owner: Owner): Board | undefined { return this.boards.find((b) => b.owner === owner); }

  private makeBoard(owner: Owner): Board {
    const old = this.boardOf(owner);
    if (old) this.endBoard(old);
    const bd = this.api.bounds;
    const cols = Math.max(4, Math.floor(bd.width / TILE)), rows = Math.max(4, Math.floor(bd.height / TILE));
    const b: Board = {
      owner, cols, rows,
      x0: bd.left + (bd.width - cols * TILE) / 2, y0: bd.top + (bd.height - rows * TILE) / 2,
      until: this.now + BOARD_MS, born: this.now, mines: new Set(), open: new Uint8Array(cols * rows),
      counts: new Int8Array(cols * rows), texts: new Map(), armed: false,
    };
    this.boards.push(b);
    return b;
  }

  private cellOf(b: Board, x: number, y: number): number {
    const c = Math.floor((x - b.x0) / TILE), r = Math.floor((y - b.y0) / TILE);
    if (c < 0 || r < 0 || c >= b.cols || r >= b.rows) return -1;
    return r * b.cols + c;
  }

  private cellCenter(b: Board, i: number): Pt {
    return { x: b.x0 + (i % b.cols + 0.5) * TILE, y: b.y0 + (Math.floor(i / b.cols) + 0.5) * TILE };
  }

  private setMines(b: Board, mines: number[]): void {
    b.mines = new Set(mines.filter((i) => i >= 0 && i < b.cols * b.rows));
    for (let i = 0; i < b.cols * b.rows; i++) {
      const c = i % b.cols, r = Math.floor(i / b.cols);
      let n = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const cc = c + dc, rr = r + dr;
        if (cc >= 0 && rr >= 0 && cc < b.cols && rr < b.rows && b.mines.has(rr * b.cols + cc)) n++;
      }
      b.counts[i] = n;
    }
    b.armed = true;
  }

  doDark(owner: Owner): void {
    const b = this.makeBoard(owner);
    const f = this.fighter(owner);
    this.avatarOf(owner)?.play('raise');
    this.sfx(owner, 'black-hole', f.x, 0.55, 0.7);
    this.api.scene.cameras.main.flash(260, 30, 0, 50);
    if (this.up(owner, 'q')) this.summonRed(owner);
    // A remote board is laid by its owner; its mines arrive as `shd-qb`.
    if (!this.simulates(owner)) return;
    const n = Phaser.Math.Clamp(Math.round(b.cols * b.rows * MINE_FRACTION), MINE_MIN, MINE_MAX);
    // Never under (or right next to) anyone it is laid for.
    const safe = new Set<number>();
    for (const t of this.foesOf(owner)) {
      const ci = this.cellOf(b, t.x, t.y);
      if (ci < 0) continue;
      const c = ci % b.cols, r = Math.floor(ci / b.cols);
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) safe.add((r + dr) * b.cols + (c + dc));
    }
    const pool: number[] = [];
    for (let i = 0; i < b.cols * b.rows; i++) if (!safe.has(i)) pool.push(i);
    Phaser.Utils.Array.Shuffle(pool);
    this.setMines(b, pool.slice(0, n));
    if (owner === 'player') {
      const enc = [...b.mines].map((i) => `${b.cols - 1 - (i % b.cols)}.${Math.floor(i / b.cols)}`).join(',');
      this.send(`shd-qb:${enc}`);
    }
  }

  private tickBoards(): void {
    const now = this.now;
    for (const b of [...this.boards]) {
      if (now >= b.until || !this.isShadow(b.owner)) { this.endBoard(b); continue; }
      if (!b.armed) continue;
      for (const t of this.foesOf(b.owner)) {
        const i = this.cellOf(b, t.x, t.y);
        if (i < 0 || b.open[i]) continue;
        if (b.mines.has(i)) {
          b.open[i] = 1;
          b.mines.delete(i);
          this.blowMine(b, i);
        } else {
          b.open[i] = 1;
        }
      }
    }
  }

  private blowMine(b: Board, i: number): void {
    const o = b.owner;
    const p = this.cellCenter(b, i);
    const fx = this.gfx(o);
    this.fx.push({ kind: 'boom', owner: o, x: p.x, y: p.y, r: splashOf(this.fighter(o), MINE_R), born: this.now, ms: 460 });
    fx.ring(p.x, p.y, 6, splashOf(this.fighter(o), MINE_R) * 1.5, this.api.color(o, SHADOW.lilac), 420, 5, 8);
    fx.wisps(p.x, p.y, 14, { speed: 170, size: 4, life: 620, depth: 8 });
    this.sfx(o, 'explosion-large', p.x, 0.9, 0.6);
    this.api.scene.cameras.main.shake(200, 0.008);
    if (!this.simulates(o)) return;
    for (const t of this.targetsOf(o)) {
      if (Math.hypot(t.x - p.x, t.y - p.y) > splashOf(this.fighter(o), MINE_R) + this.bodyR(t) * 0.5) continue;
      this.hurt(o, t, MINE_DMG * this.sickTrapMult(t), p.x, p.y, true);
      this.addShadow(o, t, MINE_SHADOW);
    }
    this.api.notifyAoe(p.x, p.y, splashOf(this.fighter(o), MINE_R), o, MINE_DMG);
  }

  private endBoard(b: Board): void {
    for (const tx of b.texts.values()) tx.destroy();
    b.texts.clear();
    this.boards = this.boards.filter((x) => x !== b);
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.sized) { f.shadowHitboxMult = 1; if (f.active) f.applySizeMult(); }
    for (const f of this.cut) f.hopelessIncomingMult = 1;
    this.sized.clear();
    this.cut.clear();
    for (const b of [...this.boards]) this.endBoard(b);
    this.sides = { player: makeSide(), npc: makeSide() };
    this.traps = [];
    this.mists = [];
    this.dots = [];
    this.lanterns = [];
    this.livings = [];
    this.claws = [];
    this.pulls = [];
    this.boards = [];
    this.fx = [];
    this.drags = [];
    this.darts = [];
    this.caltrops = [];
    for (const f of this.slowed) { f.shadowSlowMult = 1; f.shadowIncomingMult = 1; }
    this.slowed.clear();
    this.slows.clear();
    this.tangles.clear();
    this.lastGain.clear();
    this.stunSeen.clear();
    this.hist.clear();
    this.dialDown = false;
    this.unkillableDone = false;
    this.t = 0;
    this.fxBy = { player: null, npc: null };
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.api.scene.input?.off('wheel', this.onWheel);
    this.wheelBound = false;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.boardGfx, this.groundGfx, this.bodyGfx, this.airGfx, this.uiGfx]) g?.destroy();
    this.boardGfx = this.groundGfx = this.bodyGfx = this.airGfx = this.uiGfx = null;
    this.dialText?.destroy(); this.dialText = null;
  }

  private onWheel = (_p: unknown, _o: unknown, _dx: number, dy: number): void => {
    if (!this.isShadow('player') || !this.alive(this.api.player)) return;
    this.turnDial(dy > 0 ? 1 : -1);
  };

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.boardGfx) this.boardGfx = scene.add.graphics().setDepth(2.55);
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(2.7);
    if (!this.bodyGfx) this.bodyGfx = scene.add.graphics().setDepth(4.9);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(9.6);
    if (!this.uiGfx) this.uiGfx = scene.add.graphics().setDepth(22).setScrollFactor(0);
    if (!this.wheelBound && this.isShadow('player')) {
      scene.input.on('wheel', this.onWheel);
      this.wheelBound = true;
    }
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new ShadowAvatar(this.api.scene, this.col(owner));
  }

  private avatarOf(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }

  private updateAvatars(delta: number): void {
    if (this.isShadow('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isShadow('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isShadow('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isShadow('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
    for (const owner of BOTH) {
      const av = this.avatarOf(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      const p = this.aimPoint(owner);
      av.setFacing(Math.atan2(p.y - f.y, p.x - f.x));
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : this.alive(f) ? f.alpha : 0);
    }
  }

  private anyShadow(): boolean { return BOTH.some((o) => this.isShadow(o)); }

  private idle(): boolean {
    if (this.anyShadow() || this.playerAvatar || this.npcAvatar) return false;
    return !(this.traps.length || this.mists.length || this.dots.length || this.lanterns.length || this.livings.length
      || this.claws.length || this.pulls.length || this.boards.length || this.fx.length || this.sized.size || this.cut.size
      || this.sides.player.bomb || this.sides.npc.bomb || this.darts.length || this.caltrops.length || this.slowed.size);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    // A local bot's build completes here (the player's in handleInput, where its cast context is).
    if (this.simulates('npc') && this.isShadow('npc') && this.tickBuild('npc')) {
      const n = this.api.npc;
      n.castAbility(SHADOW_ID.e, this.api.buildNpcContext(n.x, n.y));
    }
    this.tickClaws(dt);
    this.tickPulls(dt);
    this.tickDrags(dt);
    this.tickTraps(dt);
    this.tickDarts(dt);
    this.tickCaltrops();
    this.tickMists(dt);
    this.tickDots(dt);
    this.tickBombs(dt);
    this.tickLanterns(dt);
    this.tickBoards();
    this.tickHistory();
    this.tickLivings(dt);
    this.tickBars(dt);
    this.applyMults();
    this.applySlows();
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.statusTray();
    const me = this.api.player;
    if (!this.unkillableDone && this.isShadow('player') && this.alive(me) && me.rawDamageTaken >= UNKILLABLE_DAMAGE) {
      this.unkillableDone = true;
      this.api.unlockAchievement('unkillable');
    }
    this.draw();
    this.updateAvatars(delta);
  }

  private statusTray(): void {
    const p = this.api.player;
    const tg = this.tangles.get(p);
    const sl = this.slows.get(p);
    const tangled = !!tg && tg.until > this.now;
    const slowed = !!sl && sl.until > this.now;
    this.api.setStatusIndicator('shadow-tangle', (tangled || slowed) && this.alive(p) ? {
      name: tangled ? 'Tangled' : 'Caltrops', emoji: '🕸️', color: 0x8800cc,
      description: tangled
        ? 'Caught on a tripwire: slowed, and every hit lands harder for a moment.'
        : 'Stepped on a caltrop: slowed for a moment.',
    } : null);
    const n = this.livings.filter((l) => l.victim === p).length;
    this.api.setStatusIndicator('shadow-living', n > 0 && this.alive(p) ? {
      name: 'Hunted', emoji: '👤', color: 0x6600aa, count: n,
      description: `Your shadow${n === 1 ? ' has' : 's have'} come alive. ${n === 1 ? 'It follows' : 'They follow'} a step behind and rake you if you let them catch up — keep moving.`,
    } : null);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const bg = this.boardGfx, gg = this.groundGfx, yg = this.bodyGfx, ag = this.airGfx, ug = this.uiGfx;
    if (!bg || !gg || !yg || !ag || !ug) return;
    bg.clear(); gg.clear(); yg.clear(); ag.clear(); ug.clear();
    const now = this.now;
    const t = this.t;

    // The board, under everything.
    for (const b of this.boards) this.drawBoard(bg, b, t);

    // The lanterns' light, the mists.
    for (const l of this.lanterns) {
      const life = 1 - (now - l.born) / LANTERN_MS;
      drawLantern(gg, this.col(l.owner), l.x, l.y, this.lanternR(l.owner), t, life, Phaser.Math.Clamp((now - l.born) / 250, 0, 1));
    }
    for (const m of this.mists) drawMist(gg, this.col(m.owner), m.x, m.y, m.r, 1 - (now - m.born) / MIST_MS, t, m.seed);
    // Traps: only their owner ever sees them.
    for (const tr of this.traps) {
      if (tr.owner !== 'player' || tr.kind !== 'tripwire' || !tr.wire) continue;
      drawWire(gg, this.col('player'), tr.x, tr.y, tr.wire.x, tr.wire.y, t, 0.8);
    }
    for (const tr of this.traps) {
      if (tr.owner !== 'player') continue;
      const build = Phaser.Math.Clamp((now - tr.born) / TRAP_ARM_MS, 0, 1);
      const sickNear = this.foesOf('player').some((f) => this.isSick(f) && Math.hypot(f.x - tr.x, f.y - tr.y) < 220);
      const r = this.trapR(tr);
      drawPrimeCharge(gg, this.col('player'), tr.x, tr.y, r, tr.charge, t);
      drawTrap(gg, this.col('player'), tr.kind, tr.x, tr.y, r, t + tr.seed, build, 0.75, sickNear, tr.ang);
    }
    // Caltrops lie in the open: everyone sees them.
    for (const c of this.caltrops) drawCaltrop(gg, this.col(c.owner), c.x, c.y, CALTROP_R, c.seed, 1 - (now - c.born) / CALTROP_MS);
    for (const owner of BOTH) {
      const b = this.side(owner).build;
      if (!b || !this.isShadow(owner)) continue;
      const f = this.fighter(owner);
      drawBuildRing(gg, this.col(owner), f.x, f.y, Phaser.Math.Clamp((now - b.start) / this.buildMs(owner), 0, 1), t);
    }

    // On the shadowed: the cloud, sickness, flames, venom.
    for (const f of this.hunted()) {
      if (f.forceInvisible) continue;
      const k = this.shadowOf(f);
      const owner: Owner = f === this.api.player ? 'npc' : 'player';
      const r = this.bodyR(f);
      drawShadowCloud(yg, this.col(owner), f.x, f.y, r, k, t, (f.x * 0.01) % 3);
      if (this.isSick(f)) drawSickness(ag, this.col(owner), f.x, f.y, 22 * Math.max(1, f.scaleX), t);
      if (this.inLantern(f) && f.hopelessness >= this.burnFrom(owner)) {
        drawPurpleFlames(ag, this.col(owner), f.x, f.y, 20, this.burnAt(owner, f.hopelessness) / 4, t);
      }
      if (this.dots.some((d) => d.victim === f && d.kind !== 'flame')) drawVenomDrip(ag, f.x, f.y, 20, t);
      if (this.dots.some((d) => d.victim === f && d.kind === 'flame') && !this.inLantern(f)) {
        drawPurpleFlames(ag, this.col(owner), f.x, f.y, 20, 0.5 + 0.5 * this.shadowOf(f), t);
      }
      const tg = this.tangles.get(f);
      if (tg && tg.until > now) {
        ag.lineStyle(1.2, this.api.color(tg.owner, SHADOW.lilac), 0.7);
        for (let i = 0; i < 3; i++) ag.strokeEllipse(f.x, f.y + 14 - i * 4, 34 - i * 6, 10 - i * 2);
      }
      if (k > 0.005) drawShadowBar(ag, this.col(owner), f.x, f.y - 30, 44, k, this.isSick(f), t);
    }

    // The living shadows.
    for (const l of this.livings) {
      const windup = l.windupAt ? Phaser.Math.Clamp((now - l.windupAt) / LIVING_WINDUP_MS, 0, 1) : 0;
      const slash = l.slashAt && now - l.slashAt < 260 ? Math.max(0.01, (now - l.slashAt) / 260) : 0;
      if (l.red) drawRedShade(yg, this.col(l.owner), l.x, l.y, RED_R, l.ang, t, windup, slash);
      else drawLivingShadow(yg, this.col(l.owner), l.x, l.y, LIVING_R, l.ang, t, windup, slash);
    }

    // In the air: claws, tethers, bombs, blasts.
    for (const c of this.claws) drawClaw(ag, this.col(c.owner), c.x, c.y, Math.atan2(c.vy, c.vx), t, Phaser.Math.Clamp(c.travelled / CLAW_RANGE, 0, 1));
    for (const p of this.pulls) {
      const goal = p.fixed ?? this.pullPoint(p.owner, p.victim);
      drawPullTether(ag, this.col(p.owner), p.victim.x, p.victim.y, goal.x, goal.y, t, Phaser.Math.Clamp((p.until - now) / 200, 0, 1));
    }
    for (const owner of BOTH) {
      const b = this.side(owner).bomb;
      if (!b) continue;
      drawBlightBomb(ag, this.col(owner), b.x, b.y, t, !!b.stuck);
      if (b.armedAt) drawBombRing(ag, this.col(owner), b.x, b.y, RING_START_R + (RING_END_R - RING_START_R) * this.ringK(b), t, this.onBeat(b));
    }
    for (const d of this.darts) drawDart(ag, this.col(d.owner), d.x, d.y, Math.atan2(d.vy, d.vx));
    for (const d of this.drags) {
      const f = this.fighter(d.owner);
      drawPullTether(ag, this.col(d.owner), d.trap.x, d.trap.y, f.x, f.y, t, 0.6);
    }
    for (const e of this.fx) {
      const k = (now - e.born) / e.ms;
      if (e.kind === 'snap') drawSnapShut(ag, this.col(e.owner), e.x, e.y, e.r, k);
      else if (e.kind === 'bolt') drawDarkBolt(ag, this.col(e.owner), e.x, e.y, e.x2 ?? e.x, e.y2 ?? e.y, k);
      else {
        ag.fillStyle(this.api.color(e.owner, SHADOW.orchid), 0.4 * (1 - k));
        ag.fillCircle(e.x, e.y, e.r * (0.5 + k * 0.5));
        ag.fillStyle(this.api.color(e.owner, SHADOW.pale), 0.7 * (1 - k));
        ag.fillCircle(e.x, e.y, e.r * (0.2 + k * 0.2));
      }
    }

    // The trap dial, bottom right.
    if (this.isShadow('player')) {
      const s = this.side('player');
      const kinds = this.kindsOf('player');
      const target = -(Math.max(0, kinds.indexOf(s.trap)) / kinds.length) * TAU;
      let d = target - s.dialRot;
      while (d > Math.PI) d -= TAU;
      while (d < -Math.PI) d += TAU;
      s.dialRot += d * 0.25;
      const c = this.dialCenter();
      drawTrapDial(ug, this.col('player'), c.x, c.y, DIAL_R, s.dialRot, s.trap, t, kinds);
      if (!this.dialText) {
        this.dialText = this.api.scene.add.text(0, 0, '', {
          fontFamily: FONT_DISPLAY, fontSize: '12px', color: '#e6ccff', stroke: '#120020', strokeThickness: 4,
        }).setOrigin(0.5, 0).setDepth(22.1).setScrollFactor(0);
      }
      this.dialText.setText(TRAP_NAMES[s.trap]).setPosition(c.x, c.y + DIAL_R + 6).setVisible(true);
    } else if (this.dialText) {
      this.dialText.setVisible(false);
    }
  }

  private drawBoard(g: Phaser.GameObjects.Graphics, b: Board, t: number): void {
    const col = this.col(b.owner);
    const fade = Phaser.Math.Clamp((this.now - b.born) / 400, 0, 1) * Phaser.Math.Clamp((b.until - this.now) / 500, 0, 1);
    const seeMines = b.owner === 'player';
    for (let i = 0; i < b.cols * b.rows; i++) {
      const p = this.cellCenter(b, i);
      if (!b.open[i]) {
        drawCloudTile(g, col, p.x, p.y, TILE, t, i, fade);
        if (seeMines && b.mines.has(i)) drawMine(g, col, p.x, p.y, TILE, t);
        continue;
      }
      drawOpenTile(g, col, p.x, p.y, TILE, fade);
      const n = b.counts[i];
      if (n > 0 && !b.texts.has(i)) {
        b.texts.set(i, this.api.scene.add.text(p.x, p.y, String(n), {
          fontFamily: FONT_DISPLAY, fontSize: '20px', color: MINE_NUMBER_COLORS[Math.min(7, n - 1)], stroke: '#120020', strokeThickness: 4,
        }).setOrigin(0.5).setDepth(2.6));
      }
    }
    for (const tx of b.texts.values()) tx.setAlpha(fade);
  }

  private dialCenter(): Pt { return { x: this.api.width - 62, y: this.api.height - 168 }; }

  // ── Input ──────────────────────────────────────────────────────────────────

  /** A press on the dial turns it and never throws a claw. */
  capturesPointer(pointer: Phaser.Input.Pointer): boolean {
    if (!this.isShadow('player') || !this.alive(this.api.player)) { this.dialDown = false; return false; }
    const down = pointer.leftButtonDown();
    const cam = this.api.scene.cameras.main;
    const sx = pointer.worldX - (cam?.scrollX ?? 0), sy = pointer.worldY - (cam?.scrollY ?? 0);
    const c = this.dialCenter();
    const over = Math.hypot(sx - c.x, sy - c.y) <= DIAL_R + 6;
    if (down && !this.dialDown && over) this.turnDial(1);
    if (!down) this.dialDown = false;
    else if (over) this.dialDown = true;
    return this.dialDown;
  }

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isShadow('player')) return;
    const p = this.api.player;
    const s = this.side('player');
    const down = pointer.leftButtonDown();
    s.ptrWasDown = down;
    if (!this.alive(p)) return;
    const ctx = () => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const denied = (): void => Sfx.play('ui-denied', { volume: 0.3 });

    if (down && !this.dialDown) p.castAbility(SHADOW_ID.click, ctx());
    if (just(eKey)) {
      if (s.build) this.stopBuild('player');
      else if (p.getCooldownRatio(SHADOW_ID.e) >= 1) this.startBuild('player');
      else denied();
    }
    if (this.tickBuild('player')) {
      const aim = Math.atan2(this.api.pointer.worldY - p.y, this.api.pointer.worldX - p.x);
      this.send(`shd-tk:${s.trap}:${(Math.PI - aim).toFixed(3)}`);
      if (!p.castAbility(SHADOW_ID.e, this.api.buildPlayerContext(p.x, p.y))) denied();
    }
    if (just(rKey)) {
      if (s.bomb) this.pressBomb('player');
      else if (!p.castAbility(SHADOW_ID.r, ctx())) denied();
    }
    if (just(fKey) && !p.castAbility(SHADOW_ID.f, ctx())) denied();
    if (just(qKey) && !p.castAbility(SHADOW_ID.q, ctx())) denied();
  }

  /** Held by a stun while a Shadow is on the other side (the stun itself is just a timer). */
  isPlayerControlLost(): boolean {
    const p = this.api.player;
    if (!p || !this.isShadow('npc')) return false;
    return p.stunnedUntil > Date.now() && !p.unstoppable;
  }

  /** Building a trap roots you; tripwires and caltrops slow whoever they catch. */
  getPlayerSpeedMult(): number {
    const p = this.api.player;
    if (!p) return 1;
    return (this.isShadow('player') && this.side('player').build ? 0 : 1) * p.shadowSlowMult;
  }

  getNpcSpeedMult(): number {
    const n = this.api.npc;
    if (!n || this.api.isInvasion) return 1;
    return n.shadowSlowMult;
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    return !!n && !n.netGhost && this.isShadow('npc') && this.isBuilding('npc');
  }

  getBarRatio(abilityId: string, time: number): number | null {
    if (!this.isShadow('player')) return null;
    const s = this.side('player');
    if (abilityId === SHADOW_ID.e && s.build) return Phaser.Math.Clamp((time - s.build.start) / this.buildMs('player'), 0, 1);
    if (abilityId === SHADOW_ID.r && s.bomb) return s.bomb.armedAt ? 1 - this.ringK(s.bomb) : 1;
    return null;
  }

  cancelCharges(f: Fighter): string[] {
    const out: string[] = [];
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f || !this.side(owner).build) continue;
      this.stopBuild(owner);
      out.push('Construct Trap');
    }
    return out;
  }

  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    const hit = (o: Owner, px: number, py: number): boolean => {
      if (o === exceptOwner || Math.hypot(px - x, py - y) > radius) return false;
      report?.(px, py);
      n++;
      return true;
    };
    this.lanterns = this.lanterns.filter((l) => !hit(l.owner, l.x, l.y));
    this.traps = this.traps.filter((tr) => !hit(tr.owner, tr.x, tr.y));
    this.caltrops = this.caltrops.filter((c) => !hit(c.owner, c.x, c.y));
    this.livings = this.livings.filter((l) => !hit(l.owner, l.x, l.y));
    return n;
  }

  /** Online pseudo-casts, all `shd-`. Coordinates arrive in the sender's frame (mirrored here). */
  replayNet(id: string): boolean {
    if (!id.startsWith('shd-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const me = this.api.player;
    switch (head) {
      case 'shd-tk': {
        const k = rest[0] as TrapKind;
        if (ALL_KINDS.includes(k)) this.setTrapKind('npc', k, false);
        if (rest[1] !== undefined) this.side('npc').trapAng = n(1);
        break;
      }
      case 'shd-tx': {
        // `id:x:y` — where it went off (an R+ beat throws it onto its victim first).
        const x = this.mx(n(1)), y = n(2);
        const theirs = this.traps.filter((t) => t.owner === 'npc');
        const tr = theirs.find((t) => t.id === n(0)) ?? this.nearest(theirs, x, y, 60);
        if (tr) {
          this.traps.splice(this.traps.indexOf(tr), 1);
          if (Math.hypot(tr.x - x, tr.y - y) > 30) this.fx.push({ kind: 'bolt', owner: 'npc', x: tr.x, y: tr.y, x2: x, y2: y, r: 0, born: this.now, ms: 380 });
          tr.x = x; tr.y = y;
          this.spring(tr, null);
        }
        break;
      }
      case 'shd-tm': {
        this.claws = this.claws.filter((c) => c.owner !== 'npc');
        const tr = this.traps.find((t) => t.owner === 'npc' && t.id === n(0));
        if (tr) { tr.x = this.mx(n(1)); tr.y = n(2); }
        break;
      }
      case 'shd-ba': this.armBomb('npc', false); break;
      case 'shd-pl': {
        this.claws = this.claws.filter((c) => c.owner !== 'npc');
        if (this.alive(me) && !me.unstoppable && !me.knockbackImmune) {
          this.pulls = this.pulls.filter((p) => p.victim !== me);
          this.pulls.push({ owner: 'npc', victim: me, until: this.now + PULL_MS, fixed: { x: this.mx(n(0)), y: n(1) } });
        }
        break;
      }
      case 'shd-ls': if (this.alive(me)) this.wake('npc', me, false); break;
      case 'shd-bs': {
        const b = this.side('npc').bomb;
        if (b && this.alive(me)) b.stuck = me;
        break;
      }
      case 'shd-bd': this.detonate('npc', false, rest[0] === '1'); break;
      case 'shd-qb': {
        const b = this.boardOf('npc') ?? this.makeBoard('npc');
        const mines = (rest[0] ?? '').split(',').filter(Boolean).map((s) => {
          const [c, r] = s.split('.').map(Number);
          return r * b.cols + c;
        });
        this.setMines(b, mines);
        break;
      }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every geometry check kit-side:
  //   Claw → trap: a clawed target is hauled onto our nearest trap (`npcPullPoint`).
  //   Blight Bomb → traps / lantern / board: the stuck bomb is set off when the target is about
  //     to walk into something of ours, so sickness doubles it (`npcDetonateNow`).
  //   Lantern → burn: a lantern goes down on a target already near half a bar (`npcLanternSpot`).
  //   Traps on the path: a trap is built (standing still) when the target is far off — Snap on a
  //     sick or near-full target, Venom to pile shadow on, Plume otherwise.
  //   We die in the dark → bomb: Q is opened on a sick or shadowed target, so its mines hit harder.
  //   Upgrades:
  //   Click+ → traps: the claw is thrown at a trap of ours near the target, dragging it under them (`npcTrapDragShot`).
  //   E+ → Tripwire: a lone tripwire is always followed by another trap, so its wire is strung (`npcTrapPick`).
  //   R+ → traps: the bomb is wound when traps are in reach, and set off on the beat to throw them (`npcBeatNow`).
  //   F+ → traps: a lantern goes over our own traps to prime them (`npcPrimerSpot`).
  //   Q+ → living shadows: Q is opened on a target already hunted, so the red shade boosts the hunt.

  /** Where a clawed victim should be hauled: onto our nearest trap, or else to us. Side-effect free. */
  npcPullPoint(v: Fighter): Pt {
    const tr = this.nearest(this.traps.filter((x) => x.owner === 'npc'), v.x, v.y, 260);
    if (tr) return { x: tr.x, y: tr.y };
    const n = this.api.npc;
    return { x: n.x, y: n.y };
  }

  /** The stuck (or landed) bomb would catch the target right as it pays off. Side-effect free. */
  npcDetonateNow(target: Fighter): boolean {
    const b = this.side('npc').bomb;
    if (!b) return false;
    const onTarget = b.stuck === target || Math.hypot(b.x - target.x, b.y - target.y) <= BOMB_R;
    if (!onTarget) return false;
    if (b.until - this.now < 900) return true;
    if (this.up('npc', 'r') && this.traps.some((x) => x.owner === 'npc' && Math.hypot(x.x - b.x, x.y - b.y) <= BEAT_TRAP_R)) return true;
    const nearTrap = this.traps.some((x) => x.owner === 'npc' && Math.hypot(x.x - target.x, x.y - target.y) < 140);
    return nearTrap || this.inLantern(target, 'npc') || !!this.boardOf('npc') || target.hopelessness >= 60;
  }

  /** A lantern spot over a target already well into its bar, or null. Side-effect free. */
  npcLanternSpot(target: Fighter): Pt | null {
    if (target.hopelessness < this.burnFrom('npc') - 15 || this.inLantern(target, 'npc')) return null;
    return { x: target.x, y: target.y };
  }

  /** R+: the wound ring is landing — strike the beat now. Side-effect free. */
  npcBeatNow(): boolean {
    const b = this.side('npc').bomb;
    return !!b && this.onBeat(b);
  }

  /** Click+: a trap of ours near the target (not under them) and in claw reach, to drag onto them. Side-effect free. */
  npcTrapDragShot(target: Fighter): Pt | null {
    if (!this.up('npc', 'click') || this.drags.some((d) => d.owner === 'npc')) return null;
    const n = this.api.npc;
    let best: Pt | null = null;
    let bd = Infinity;
    for (const tr of this.traps) {
      if (tr.owner !== 'npc' || tr.kind === 'shot' || tr.kind === 'tripwire') continue;
      const dT = Math.hypot(tr.x - target.x, tr.y - target.y);
      if (dT <= this.trapR(tr) + this.bodyR(target) || dT > 300) continue;
      const dN = Math.hypot(tr.x - n.x, tr.y - n.y);
      if (dN < 50 || dN > CLAW_RANGE - 20) continue;
      if (dT < bd) { bd = dT; best = { x: tr.x, y: tr.y }; }
    }
    return best;
  }

  /** F+: a lantern spot over our unprimed traps, in reach. Side-effect free. */
  npcPrimerSpot(): Pt | null {
    if (!this.up('npc', 'f')) return null;
    const n = this.api.npc;
    const raw = this.traps.filter((tr) => tr.owner === 'npc' && tr.charge < 0.9 && Math.hypot(tr.x - n.x, tr.y - n.y) <= LANTERN_REACH
      && !this.lanterns.some((l) => l.owner === 'npc' && Math.hypot(tr.x - l.x, tr.y - l.y) <= this.lanternR(l.owner)));
    if (!raw.length) return null;
    const cx = raw.reduce((a, tr) => a + tr.x, 0) / raw.length, cy = raw.reduce((a, tr) => a + tr.y, 0) / raw.length;
    return { x: cx, y: cy };
  }

  private npcTrapPick(target: Fighter): TrapKind {
    const mine = this.traps.filter((x) => x.owner === 'npc');
    const count = (k: TrapKind): number => mine.filter((x) => x.kind === k).length;
    const last = mine[mine.length - 1];
    if (this.isSick(target) || target.hopelessness >= 70) return 'snap';
    if (this.up('npc', 'e')) {
      // A lone tripwire is strung to whatever comes next: make it a snap at the far end.
      if (last && last.kind === 'tripwire' && !last.wire) return 'snap';
      if (!count('tripwire')) return 'tripwire';
      if (!count('shot')) return 'shot';
      if (!count('shrapnel')) return 'shrapnel';
    }
    return count('venom') < 2 ? 'venom' : 'plume';
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc');
    const tgt = b.target;
    if (s.build) return null;
    const ready = (id: string): boolean => b.self.getCooldownRatio(id) >= 1;

    if (s.bomb) {
      if (s.bomb.armedAt) {
        // A sloppier bot sometimes jumps the beat.
        if (this.npcBeatNow() || Math.random() < this.api.npcSlack * 0.04) { this.pressBomb('npc'); return null; }
      } else if (this.npcDetonateNow(tgt)) { this.pressBomb('npc'); return null; }
    }

    if (!b.skipSpecials) {
      const hunted = this.up('npc', 'q') && this.livings.some((l) => l.victim === tgt && l.owner === 'npc' && !l.red);
      if (ready(SHADOW_ID.q) && b.dist < 600 && (this.isSick(tgt) || tgt.hopelessness >= 40 || hunted)) {
        const c = cast(SHADOW_ID.q); if (c) return c;
      }
      if (!s.bomb && ready(SHADOW_ID.r) && b.dist < BOMB_RANGE) {
        const body = tgt.body as Phaser.Physics.Arcade.Body | null;
        const lead = b.dist / BOMB_SPEED;
        const c = cast(SHADOW_ID.r, b.aimX + (body?.velocity.x ?? 0) * lead, b.aimY + (body?.velocity.y ?? 0) * lead);
        if (c) return c;
      }
      const spot = this.npcLanternSpot(tgt);
      if (spot && ready(SHADOW_ID.f) && b.dist < LANTERN_REACH + 60) { const c = cast(SHADOW_ID.f, spot.x, spot.y); if (c) return c; }
      const prime = this.npcPrimerSpot();
      if (prime && ready(SHADOW_ID.f)) { const c = cast(SHADOW_ID.f, prime.x, prime.y); if (c) return c; }
      if (ready(SHADOW_ID.e) && b.dist > 240 && this.simulates('npc')) {
        this.setTrapKind('npc', this.npcTrapPick(tgt), false);
        this.startBuild('npc');
        b.stop();
        return null;
      }
      if (ready(SHADOW_ID.f) && b.dist < 220) { const c = cast(SHADOW_ID.f, tgt.x, tgt.y); if (c) return c; }
    }

    const drag = this.npcTrapDragShot(tgt);
    if (drag && ready(SHADOW_ID.click)) { const c = cast(SHADOW_ID.click, drag.x, drag.y); if (c) return c; }
    if (ready(SHADOW_ID.click) && b.dist < CLAW_RANGE) {
      const body = tgt.body as Phaser.Physics.Arcade.Body | null;
      const lead = b.dist / CLAW_SPEED;
      return cast(SHADOW_ID.click, b.aimX + (body?.velocity.x ?? 0) * lead, b.aimY + (body?.velocity.y ?? 0) * lead);
    }
    return null;
  }
}

const DIAL_R = 34;

// ── Focuses ──
/** Trapper: how fast a trap is built, how many stand at once, and how hard each one hits. */
const TRAPPER_BUILD = 0.5;
const TRAPPER_MAX = 6;
const TRAPPER_POWER = 1.3;
/** Haunting: shadow poured and lost, and the living shadows' slash (the focus's own hit penalty undone first). */
const HAUNT_POUR = 1.35;
const HAUNT_DECAY = 0.4;
const HAUNT_SLASH = 1.5 / 0.65;
const HAUNT_SLASH_CD = 0.7;
/** Blacklight: a wider light, one more post, a hotter burn that catches sooner; weaker traps. */
const BLACKLIGHT_R = 1.3;
const BLACKLIGHT_BURN = 1.6;
const BLACKLIGHT_BURN_FROM = 30;
const BLACKLIGHT_TRAPS = 0.7;
