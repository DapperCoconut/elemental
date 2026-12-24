import Phaser from 'phaser';
import { type Fighter, splashOf } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  MiracleAvatar, MiracleColorFn,
  drawBlessedGlow, drawCombustBlast, drawCombustGlow, drawFortuneBurst, drawHailBeam, drawLightning,
  drawPiece, drawRaceBar, drawRaceEye, drawRaceWash, drawRecombine, drawTunnelAura, drawTunnelFlash, drawWanderMark,
} from './MiracleVisuals';

const BOTH: Owner[] = ['player', 'npc'];
const other = (o: Owner): Owner => (o === 'player' ? 'npc' : 'player');

export const MIRACLE_ELEMENT_ID = 'miracle';
export const MIRACLE_ID = {
  fortune: 'miracle-fortune',
  twice: 'miracle-twice',
  tunnel: 'miracle-tunnel',
  combust: 'miracle-combust',
  hail: 'miracle-hailmary',
};

// ── Undeniable Fortune (Click) ────────────────────────────────────────────────
const FORTUNE_R = 120;
const FORTUNE_MS = 420;
/** How long the burst keeps blessing shots that fly into it. */
const FORTUNE_BLESS_MS = 260;

// ── Blessed shots ─────────────────────────────────────────────────────────────
const BLESS_MIN_SPEED = 240;
/** A glowing shot that vanished this close to a wall it was flying at counts as reaching the wall. */
const WALL_SNAP = 26;
const HOME_SPEED = 520;
const HOME_ACCEL = 900;
const HOME_MAX_MS = 5000;
const BLESS_MIN_DMG = 4;

// ── Never Twice (E) ───────────────────────────────────────────────────────────
const STRIKE_DELAY_MS = 2000;
const STRIKE_R = 52;
const STRIKE_DMG = 26;
const WANDER_X = 62;
const WANDER_Y = 46;
const BOLT_MS = 520;

// ── Quantum Tunnel (R) ────────────────────────────────────────────────────────
const TUNNEL_DIST = 230;
const TUNNEL_AURA_MS = 5000;
const TUNNEL_HALF_W = 18;
const TUNNEL_FLASH_MS = 360;

// ── Spontaneous Combustion (F) ────────────────────────────────────────────────
const COMBUST_QUIET_MS = 3000;
const COMBUST_GLOW_MS = 900;
const COMBUST_DMG = 20;
const COMBUST_BLAST_R = 70;
const SHATTER_MS = 2800;
const SHATTER_RETURN_MS = 900;
const SHATTER_OUT_MS = 260;
const PIECE_COUNT = 7;
const PIECE_R = 12;
/** What a piece caught in an area hit passes on to the body (a shot that hits a piece passes on all of it). */
const PIECE_SHARE = 0.6;

// ── Hail Mary (Q) ─────────────────────────────────────────────────────────────
export const HAIL_HP = 50;
const RACE_MS = 5000;
const RACE_LIVE = 2;
const EYE_R = 22;
const CONSUME_TICKS = 40;
const CONSUME_DMG = 2;
const CONSUME_TICK_MS = 50;
const DESCEND_MS = 650;
const TOP_PAD = 56;
const SCORE_WAIT_MS = 900;

// Focuses
/** Karma: a wider burst, and a glowing shot comes off the wall as two. */
const KARMA_FORTUNE_R = 160;
const KARMA_AURA_MS = 9000;
const KARMA_STRIKE_DMG = 18;
/** How far apart Karma's twins leave the wall, px. */
const KARMA_GAP = 14;
/** Third Strike: quicker lightning, and a third bolt after the second. */
const THIRD_DELAY_MS = 1500;
const THIRD_COMBUST_DMG = 12;
/** Smithereens: in pieces for longer, and they blow up again as they meet. */
const SMITHER_MS = 4200;
const SMITHER_QUIET_MS = 1500;
const SMITHER_REJOIN_DMG = 15;
const SMITHER_HAIL_HP = 30;

interface FxBurst { owner: Owner; x: number; y: number; born: number; seed: number }
interface BlessZone { owner: Owner; line: boolean; x1: number; y1: number; x2: number; y2: number; r: number; until: number }

/** A real enemy shot that is glowing: still in play (it can still hit the Miracle user) until it reaches a wall. */
interface Glowing {
  owner: Owner;
  x: number; y: number; vx: number; vy: number;
  dmg: number; size: number;
  key: string; frame: string | number; scaleX: number; scaleY: number;
}

/** A glowing shot that reached a wall: the kit's own copy, homing on the enemy. */
interface Blessed {
  owner: Owner;
  img: Phaser.GameObjects.Image;
  x: number; y: number; vx: number; vy: number;
  size: number; dmg: number; born: number;
  homing: boolean; homeAt: number; speed: number;
}

interface Strike {
  owner: Owner;
  sx: number; sy: number; x: number; y: number;
  seed: number; born: number; at: number; r: number;
  /** 1 for the first bolt, 2 for the one it calls, 3 for Third Strike's last. */
  tier: number; mirror: number;
}

interface Bolt { owner: Owner; x: number; y: number; r: number; born: number; seed: number }

interface Tunnel { owner: Owner; x1: number; y1: number; x2: number; y2: number; born: number; until: number; seed: number }
interface Flash { owner: Owner; x: number; y: number; born: number; arriving: boolean }

interface Piece { ang: number; dist: number; rot: number; spin: number; x: number; y: number; flash: number }

interface Shatter {
  owner: Owner;
  victim: Fighter;
  born: number;
  blastAt: number;
  until: number;
  cx: number; cy: number;
  blasted: boolean;
  pieces: Piece[];
  mirror: number;
  bodyColor: number;
  ownsInvincible: boolean;
  ownsInvisible: boolean;
}

interface Eye { x: number; y: number; born: number; dx: number; dy: number }

interface Hail {
  owner: Owner;
  victim: Fighter;
  phase: 'race' | 'consume' | 'descend';
  born: number;
  until: number;
  localSide: 'caster' | 'victim' | null;
  botSide: 'caster' | 'victim' | null;
  botRate: number;
  botAcc: number;
  casterScore: number;
  enemyScore: number;
  eyes: Eye[];
  awaitingUntil: number;
  remoteScore: number | null;
  resolved: boolean;
  homeX: number; homeY: number; topX: number; topY: number;
  ticksLeft: number;
  nextTickAt: number;
  consumeUntil: number;
  descendAt: number;
  ownsInvincible: boolean;
}

interface Side { lastHurtAt: number; prevHp: number; flash: number }
const makeSide = (): Side => ({ lastHurtAt: -1e9, prevHp: -1, flash: 0 });

/**
 * Miracle — a white being with golden eyes held shut, hung about with floating golden ornaments. It
 * wins on luck alone. See `src/elements/miracle.ts` for the keys.
 *
 * - **Undeniable Fortune** — a burst of angelic energy round the caster; no damage of its own. Enemy `Projectile`s it touches
 *   begin to *glow*: the shot stays a real shot and flies on as before — it can still hit the Miracle user.
 *   If it reaches a wall instead (or a piercing one goes through and then reaches it), it is taken out
 *   of the group and the kit sends a white copy homing on the Miracle user's enemy with ever-rising
 *   speed — it cannot miss.
 * - **Never Twice** — a yellow circle at the cursor that wanders for 2s, then lightning strikes it. A hit
 *   calls a second strike on the same spot 2s later, twice as wide.
 * - **Quantum Tunnel** — a fixed-length teleport toward the cursor, through anything inside the arena. A
 *   white aura lies along the path for 5s and blesses every enemy shot that crosses it.
 * - **Spontaneous Combustion** — needs 3s without taking damage. The enemy glows, bursts, and lies in
 *   pieces for 2.8s: the body is hidden, held and untouchable, and each piece has its own hitbox (an area
 *   hit passes 60% on through every piece it catches; a shot or a rebound passes on all of it).
 * - **Hail Mary** — needs ≤50 health. The Miracle user flies to the top of the arena on angel wings,
 *   invincible and unable to attack, and a clicking race starts (Savor's Salt Crash): golden eyes for the
 *   Miracle user, red for the enemy. Win and the beam consumes the enemy, 80 damage in 2s ticks of 2;
 *   lose and the Miracle user comes back down.
 *
 * Online: the owner's sim decides every hit. Shots glow on both machines from the same zones (the
 * rebound only deals damage on the owner's sim; the shot itself hits the Miracle user the usual way). `mrc-e2` carries the second lightning strike, and
 * the Hail Mary race trades `mrc-score` / `mrc-result` the way Salt Crash does.
 */
export class MiracleKit implements KitModule {
  readonly id = MIRACLE_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: MiracleColorFn;
  private readonly ncol: MiracleColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private shotGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private bursts: FxBurst[] = [];
  private zones: BlessZone[] = [];
  private glowing = new Map<Projectile, Glowing>();
  private blessed: Blessed[] = [];
  private strikes: Strike[] = [];
  private bolts: Bolt[] = [];
  private tunnels: Tunnel[] = [];
  private flashes: Flash[] = [];
  private shatters: Shatter[] = [];
  private hail: Hail | null = null;
  private pointerWasDown = false;
  private t = 0;

  constructor(api: KitArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): MiracleColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private mx(x: number): number { return this.api.width - x; }

  private focus(owner: Owner, name: 'karma' | 'third-strike' | 'smithereens'): boolean {
    return this.api.hasFocus(owner, `miracle-${name}`);
  }
  private fortuneR(owner: Owner): number { return this.focus(owner, 'karma') ? KARMA_FORTUNE_R : FORTUNE_R; }
  private auraMs(owner: Owner): number { return this.focus(owner, 'karma') ? KARMA_AURA_MS : TUNNEL_AURA_MS; }
  private strikeDelay(owner: Owner): number { return this.focus(owner, 'third-strike') ? THIRD_DELAY_MS : STRIKE_DELAY_MS; }
  private strikeDmg(owner: Owner): number { return this.focus(owner, 'karma') ? KARMA_STRIKE_DMG : STRIKE_DMG; }
  private combustDmg(owner: Owner): number { return this.focus(owner, 'third-strike') ? THIRD_COMBUST_DMG : COMBUST_DMG; }
  private shatterMs(owner: Owner): number { return this.focus(owner, 'smithereens') ? SMITHER_MS : SHATTER_MS; }
  private quietMs(owner: Owner): number { return this.focus(owner, 'smithereens') ? SMITHER_QUIET_MS : COMBUST_QUIET_MS; }
  private hailHp(owner: Owner): number { return this.focus(owner, 'smithereens') ? SMITHER_HAIL_HP : HAIL_HP; }

  private isMiracle(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === MIRACLE_ELEMENT_ID : this.api.npcElementId === MIRACLE_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent or co-op ally is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  /** Whether this machine moves this body. */
  private owns(f: Fighter): boolean {
    return f === this.api.player || !this.api.isOnline;
  }

  /** Online the other duellist's world is mirrored: their x offsets run the other way here. */
  private mirrorOf(owner: Owner): number {
    return owner === 'npc' && this.api.isOnline && !this.api.isInvasion ? -1 : 1;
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
    if (av instanceof MiracleAvatar) av.flare = 1;
  }

  private shatterOf(f: Fighter): Shatter | null {
    return this.shatters.find((s) => s.victim === f && s.blasted) ?? null;
  }

  private hit(owner: Owner, t: Fighter, dmg: number, x: number, y: number, aoe = false): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: this.fighter(owner), sourceX: x, sourceY: y, aoe });
  }

  /** An area hit from `owner`: every foe in it (the burst-apart ones only through their pieces). */
  private areaHit(owner: Owner, x: number, y: number, r: number, dmg: number): boolean {
    let any = false;
    for (const t of this.targetsOf(owner)) {
      if (this.shatterOf(t)) continue;
      if (Math.hypot(t.x - x, t.y - y) > r + this.bodyR(t)) continue;
      this.hit(owner, t, dmg, x, y, true);
      any = true;
    }
    for (const sh of this.shatters) {
      if (sh.owner !== owner || !sh.blasted) continue;
      let caught = 0;
      for (const p of sh.pieces) {
        if (Math.hypot(p.x - x, p.y - y) > r + PIECE_R) continue;
        p.flash = 1;
        caught++;
      }
      if (caught) { this.hitShattered(sh, dmg * PIECE_SHARE * caught, x, y); any = true; }
    }
    return any;
  }

  /** Damage through a burst-apart body's pieces: it is untouchable to everything else. */
  private hitShattered(sh: Shatter, dmg: number, x: number, y: number): void {
    if (!this.simulates(sh.owner)) return;
    const v = sh.victim;
    if (sh.ownsInvincible) v.isInvincible = false;
    this.hit(sh.owner, v, dmg, x, y);
    if (sh.ownsInvincible && this.alive(v)) v.isInvincible = true;
  }

  canCombust(owner: Owner): boolean {
    return this.now - this.sides[owner].lastHurtAt >= this.quietMs(owner);
  }

  inHailMary(owner: Owner): boolean { return !!this.hail && this.hail.owner === owner; }

  // ── Undeniable Fortune ─────────────────────────────────────────────────────

  doFortune(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const seed = Math.random() * 10;
    this.bursts.push({ owner, x: f.x, y: f.y, born: this.now, seed });
    this.zones.push({ owner, line: false, x1: f.x, y1: f.y, x2: f.x, y2: f.y, r: splashOf(f, this.fortuneR(owner)), until: this.now + FORTUNE_BLESS_MS });
    this.avatar(owner)?.play('clap');
    this.flare(owner);
    this.sfx(owner, 'holy-chord', f.x, 1.5, 0.35);
    this.sfx(owner, 'sparkle', f.x, 1.1, 0.3);
    // No damage of its own: all it does is make enemy shots glow.
  }

  // ── Blessing shots ─────────────────────────────────────────────────────────

  private inZone(z: BlessZone, x: number, y: number, pad: number): boolean {
    if (!z.line) return Math.hypot(x - z.x1, y - z.y1) <= z.r + pad;
    const dx = z.x2 - z.x1;
    const dy = z.y2 - z.y1;
    const len2 = dx * dx + dy * dy || 1;
    const k = Phaser.Math.Clamp(((x - z.x1) * dx + (y - z.y1) * dy) / len2, 0, 1);
    return Math.hypot(x - (z.x1 + dx * k), y - (z.y1 + dy * k)) <= z.r + pad;
  }

  /** Enemy shots touching a burst or a tunnel aura begin to glow. */
  private tickBlessing(): void {
    const now = this.now;
    this.zones = this.zones.filter((z) => now < z.until);
    if (!this.zones.length) return;
    const group = this.api.projectiles;
    // Invasion: husks fire no Projectiles, and the npc slot is a co-op ally whose shots are friendly.
    if (!group || this.api.isInvasion) return;
    const toBless: { p: Projectile; owner: Owner }[] = [];
    for (const go of group.getChildren()) {
      const p = go as Projectile;
      if (!p.active || !p.visible || p.isHeal || p.damage <= 0 || this.glowing.has(p)) continue;
      const shooter: Owner = p.isFromPlayer ? 'player' : 'npc';
      const owner = other(shooter);
      const pad = Math.max(4, p.displayWidth * 0.4);
      if (this.zones.some((z) => z.owner === owner && this.inZone(z, p.x, p.y, pad))) toBless.push({ p, owner });
    }
    for (const { p, owner } of toBless) this.bless(p, owner);
  }

  /** The shot glows white and keeps flying as it was: it only turns on the enemy at a wall. */
  private bless(p: Projectile, owner: Owner): void {
    const body = p.body as Phaser.Physics.Arcade.Body | null;
    this.glowing.set(p, {
      owner, x: p.x, y: p.y, vx: body?.velocity.x ?? 0, vy: body?.velocity.y ?? 0,
      dmg: Math.max(BLESS_MIN_DMG, Math.round(p.damage * (p.perkBoost || 1))),
      size: Math.max(4, p.displayWidth * 0.5),
      key: p.texture.key, frame: p.frame.name, scaleX: p.scaleX, scaleY: p.scaleY,
    });
    p.setTintFill(0xffffff);
    this.sfx(owner, 'crystal-chime', p.x, 1.6, 0.25);
  }

  /** Whether a shot at (x, y) moving (vx, vy) is at — or about to cross — a wall, `reach` px ahead. */
  private atWall(x: number, y: number, vx: number, vy: number, reach: number): boolean {
    const b = this.api.bounds;
    return (vx < 0 && x - b.left <= reach) || (vx > 0 && b.right - x <= reach)
      || (vy < 0 && y - b.top <= reach) || (vy > 0 && b.bottom - y <= reach)
      || x < b.left || x > b.right || y < b.top || y > b.bottom;
  }

  /**
   * Glowing shots in flight. One that reaches a wall rebounds onto the enemy; one that disappears
   * anywhere else hit something (the Miracle user, most likely) and is simply spent. A piercing shot
   * that went through the Miracle user is still flying, so it can do both.
   */
  private tickGlowing(dt: number): void {
    for (const [p, g] of [...this.glowing]) {
      const live = p.active && p.visible && !!p.scene;
      if (live) {
        const body = p.body as Phaser.Physics.Arcade.Body | null;
        g.x = p.x; g.y = p.y;
        if (body) { g.vx = body.velocity.x; g.vy = body.velocity.y; }
        g.dmg = Math.max(BLESS_MIN_DMG, Math.round(p.damage * (p.perkBoost || 1)));
        const step = Math.hypot(g.vx, g.vy) * dt;
        if (Math.hypot(g.vx, g.vy) > 1 && this.atWall(g.x, g.y, g.vx, g.vy, Math.max(4, step))) {
          p.setActive(false).setVisible(false);
          body?.stop();
          this.glowing.delete(p);
          this.rebound(g);
        }
        continue;
      }
      this.glowing.delete(p);
      // It died against the wall it was flying at (the arena culled it): that still counts.
      const step = Math.hypot(g.vx, g.vy) * dt;
      if (Math.hypot(g.vx, g.vy) > 1 && this.atWall(g.x, g.y, g.vx, g.vy, WALL_SNAP + step)) this.rebound(g);
    }
  }

  /** A glowing shot reached the wall: a white copy of it comes off the wall homing on the enemy. */
  private rebound(g: Glowing): void {
    const karma = this.focus(g.owner, 'karma');
    // Karma: a twin leaves the wall either side of where the shot met it.
    const v = Math.hypot(g.vx, g.vy) || 1;
    for (const off of karma ? [-KARMA_GAP, KARMA_GAP] : [0]) this.sendBack(g, g.x - (g.vy / v) * off, g.y + (g.vx / v) * off);
    this.sfx(g.owner, 'zap', g.x, 1.8, 0.25);
  }

  private sendBack(g: Glowing, x: number, y: number): void {
    const q = this.clampIn(x, y, 4);
    const img = this.api.scene.add.image(q.x, q.y, g.key, g.frame)
      .setDepth(4.3).setScale(g.scaleX, g.scaleY).setTintFill(0xffffff).setAlpha(0.95);
    this.blessed.push({
      owner: g.owner, img, x: q.x, y: q.y, vx: -g.vx, vy: -g.vy,
      speed: Math.max(BLESS_MIN_SPEED, Math.hypot(g.vx, g.vy)),
      size: g.size, dmg: g.dmg, born: this.now, homing: true, homeAt: this.now,
    });
    this.flashes.push({ owner: g.owner, x: q.x, y: q.y, born: this.now, arriving: true });
  }

  /** The nearest thing a homing blessed shot can hit: a foe, or a piece of a burst-apart one. */
  private homeTarget(owner: Owner, x: number, y: number): { x: number; y: number; r: number; f: Fighter | null; sh: Shatter | null; piece: Piece | null } | null {
    let best: { x: number; y: number; r: number; f: Fighter | null; sh: Shatter | null; piece: Piece | null } | null = null;
    let bd = Infinity;
    for (const t of this.targetsOf(owner)) {
      const sh = this.shatterOf(t);
      if (sh) {
        for (const p of sh.pieces) {
          const d = Math.hypot(p.x - x, p.y - y);
          if (d < bd) { bd = d; best = { x: p.x, y: p.y, r: PIECE_R, f: null, sh, piece: p }; }
        }
        continue;
      }
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bd) { bd = d; best = { x: t.x, y: t.y, r: this.bodyR(t), f: t, sh: null, piece: null }; }
    }
    return best;
  }

  private tickBlessed(dt: number): void {
    const now = this.now;
    for (const s of [...this.blessed]) {
      let done = false;
      {
        const tg = this.homeTarget(s.owner, s.x, s.y);
        if (!tg || now - s.homeAt > HOME_MAX_MS) {
          done = true;
        } else {
          // Straight at it, faster every frame: it never misses.
          s.speed = Math.max(s.speed, HOME_SPEED) + HOME_ACCEL * dt;
          const a = Math.atan2(tg.y - s.y, tg.x - s.x);
          s.vx = Math.cos(a) * s.speed;
          s.vy = Math.sin(a) * s.speed;
          const step = s.speed * dt;
          const d = Math.hypot(tg.x - s.x, tg.y - s.y);
          if (d <= tg.r + s.size + step) {
            s.x = tg.x; s.y = tg.y;
            if (tg.sh && tg.piece) { tg.piece.flash = 1; this.hitShattered(tg.sh, s.dmg, s.x, s.y); }
            else if (tg.f) this.hit(s.owner, tg.f, s.dmg, s.x, s.y);
            this.bursts.push({ owner: s.owner, x: s.x, y: s.y, born: now - FORTUNE_MS * 0.55, seed: Math.random() * 10 });
            this.sfx(s.owner, 'hit-medium', s.x, 1.3, 0.4);
            done = true;
          } else {
            s.x += s.vx * dt;
            s.y += s.vy * dt;
          }
        }
      }
      if (done) {
        s.img.destroy();
        this.blessed.splice(this.blessed.indexOf(s), 1);
        continue;
      }
      s.img.setPosition(s.x, s.y);
      s.img.setRotation(Math.atan2(s.vy, s.vx));
    }
  }

  // ── Never Twice ────────────────────────────────────────────────────────────

  doTwice(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const p = this.clampIn(tx, ty, 20);
    const seed = (Math.round(p.y) % 97) * 0.37 + 1;
    this.strikes.push({
      owner, sx: p.x, sy: p.y, x: p.x, y: p.y, seed, born: this.now, at: this.now + this.strikeDelay(owner),
      r: splashOf(f, STRIKE_R), tier: 1, mirror: this.mirrorOf(owner),
    });
    this.avatar(owner)?.play('raise');
    this.flare(owner);
    this.sfx(owner, 'electric-charge', f?.x ?? p.x, 1.3, 0.3);
  }

  /** Where the wandering mark is `s` seconds in. */
  private wander(st: Strike, s: number): { x: number; y: number } {
    if (st.tier > 1) return { x: st.sx, y: st.sy };
    const k = st.seed;
    const dx = Math.sin(s * 1.9 + k) * WANDER_X * 0.65 + Math.sin(s * 3.7 + k * 2.1) * WANDER_X * 0.35;
    const dy = Math.cos(s * 1.5 + k * 1.3) * WANDER_Y * 0.65 + Math.sin(s * 4.3 + k * 0.7) * WANDER_Y * 0.35;
    // Start on the cursor: the drift grows in over the first half second.
    const grow = Math.min(1, s / 0.5);
    return this.clampIn(st.sx + dx * grow * st.mirror, st.sy + dy * grow, 12);
  }

  private tickStrikes(): void {
    const now = this.now;
    for (const st of [...this.strikes]) {
      const pos = this.wander(st, (now - st.born) / 1000);
      st.x = pos.x; st.y = pos.y;
      if (now < st.at) continue;
      this.strikes.splice(this.strikes.indexOf(st), 1);
      this.bolts.push({ owner: st.owner, x: st.x, y: st.y, r: st.r, born: now, seed: Math.random() });
      this.sfx(st.owner, 'thunder', st.x, st.tier > 1 ? 0.85 : 1.05, 0.55);
      this.api.scene.cameras.main.shake(st.tier > 1 ? 160 : 110, st.tier > 1 ? 0.006 : 0.004);
      const any = this.areaHit(st.owner, st.x, st.y, st.r, this.strikeDmg(st.owner));
      const last = this.focus(st.owner, 'third-strike') ? 3 : 2;
      if (any && st.tier < last && this.simulates(st.owner)) {
        this.addNextStrike(st.owner, st.x, st.y, st.tier + 1);
        this.relay(st.owner, `mrc-e${st.tier + 1}:${Math.round(this.mx(st.x))}:${Math.round(st.y)}`);
      }
    }
  }

  /** The same spot again: twice as wide the second time, three times the third. */
  private addNextStrike(owner: Owner, x: number, y: number, tier: number): void {
    this.strikes.push({
      owner, sx: x, sy: y, x, y, seed: 0, born: this.now, at: this.now + this.strikeDelay(owner),
      r: splashOf(this.fighter(owner), STRIKE_R * tier), tier, mirror: 1,
    });
  }

  // ── Quantum Tunnel ─────────────────────────────────────────────────────────

  doTunnel(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const x1 = f.x;
    const y1 = f.y;
    const to = this.clampIn(f.x + Math.cos(ang) * TUNNEL_DIST, f.y + Math.sin(ang) * TUNNEL_DIST, 26);
    if (this.owns(f)) {
      f.setPosition(to.x, to.y);
      (f.body as Phaser.Physics.Arcade.Body | null)?.reset(to.x, to.y);
    }
    const now = this.now;
    this.tunnels.push({ owner, x1, y1, x2: to.x, y2: to.y, born: now, until: now + this.auraMs(owner), seed: Math.random() });
    this.zones.push({ owner, line: true, x1, y1, x2: to.x, y2: to.y, r: TUNNEL_HALF_W, until: now + this.auraMs(owner) });
    this.flashes.push({ owner, x: x1, y: y1, born: now, arriving: false });
    this.flashes.push({ owner, x: to.x, y: to.y, born: now, arriving: true });
    this.flare(owner);
    this.sfx(owner, 'teleport', to.x, 1.2, 0.45);
  }

  // ── Spontaneous Combustion ─────────────────────────────────────────────────

  doCombust(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    let victim: Fighter | null = null;
    let bd = Infinity;
    for (const t of this.targetsOf(owner)) {
      if (this.shatters.some((s) => s.victim === t)) continue;
      const d = Math.hypot(t.x - tx, t.y - ty);
      if (d < bd) { bd = d; victim = t; }
    }
    if (!victim) return;
    const now = this.now;
    this.shatters.push({
      owner, victim, born: now, blastAt: now + COMBUST_GLOW_MS, until: now + COMBUST_GLOW_MS + this.shatterMs(owner),
      cx: victim.x, cy: victim.y, blasted: false, pieces: [], mirror: this.mirrorOf(owner),
      bodyColor: victim.element?.color ?? 0xffffff, ownsInvincible: false, ownsInvisible: false,
    });
    this.avatar(owner)?.play('raise');
    this.flare(owner);
    this.sfx(owner, 'holy-chord', f?.x ?? victim.x, 0.8, 0.45);
    this.sfx(owner, 'beam-charge', victim.x, 1.2, 0.4);
  }

  private blast(sh: Shatter): void {
    const v = sh.victim;
    sh.blasted = true;
    sh.cx = v.x;
    sh.cy = v.y;
    this.hit(sh.owner, v, this.combustDmg(sh.owner), v.x, v.y, true);
    this.sfx(sh.owner, 'explosion-medium', v.x, 1.2, 0.55);
    this.api.scene.cameras.main.shake(160, 0.006);
    for (let i = 0; i < PIECE_COUNT; i++) {
      sh.pieces.push({
        ang: i * (Math.PI * 2 / PIECE_COUNT) + 0.3, dist: 70 + (i % 3) * 26,
        rot: i * 1.3, spin: (i % 2 ? 1 : -1) * (2 + (i % 3)), x: v.x, y: v.y, flash: 0,
      });
    }
    // Hidden, held and untouchable until the pieces come back together. Only the sim that decides
    // the Miracle user's hits makes the body untouchable; it is the one that lets piece hits through.
    if (this.alive(v)) {
      if (!v.forceInvisible) { v.forceInvisible = true; v.setAlpha(0); sh.ownsInvisible = true; }
      if (this.simulates(sh.owner) && !v.isInvincible) { v.isInvincible = true; sh.ownsInvincible = true; }
      v.applyDisarm(this.shatterMs(sh.owner));
    }
  }

  private endShatter(sh: Shatter): void {
    const v = sh.victim;
    if (v && v.active) {
      if (sh.ownsInvisible) { v.forceInvisible = false; v.setAlpha(1); }
      if (sh.ownsInvincible) v.isInvincible = false;
    }
    if (sh.blasted) {
      this.flashes.push({ owner: sh.owner, x: sh.cx, y: sh.cy, born: this.now, arriving: true });
      this.sfx(sh.owner, 'snap-back', sh.cx, 1.1, 0.4);
    }
  }

  private tickShatters(dt: number): void {
    const now = this.now;
    for (const sh of [...this.shatters]) {
      const v = sh.victim;
      if (!this.alive(v) || now >= sh.until) {
        this.endShatter(sh);
        // Smithereens: the pieces meeting is a second blast.
        if (sh.blasted && this.alive(v) && this.focus(sh.owner, 'smithereens')) {
          this.hit(sh.owner, v, SMITHER_REJOIN_DMG, sh.cx, sh.cy, true);
          this.bursts.push({ owner: sh.owner, x: sh.cx, y: sh.cy, born: now, seed: Math.random() * 10 });
          this.sfx(sh.owner, 'explosion-medium', sh.cx, 1.4, 0.5);
        }
        this.shatters.splice(this.shatters.indexOf(sh), 1);
        continue;
      }
      if (!sh.blasted) {
        if (now >= sh.blastAt) this.blast(sh);
        continue;
      }
      // Held where it burst.
      if (this.owns(v)) {
        v.setPosition(sh.cx, sh.cy);
        (v.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
      }
      const age = now - sh.blastAt;
      const left = sh.until - now;
      const out = Phaser.Math.Easing.Back.Out(Math.min(1, age / SHATTER_OUT_MS));
      const back = left < SHATTER_RETURN_MS ? Phaser.Math.Easing.Cubic.In(1 - left / SHATTER_RETURN_MS) : 0;
      const k = out * (1 - back);
      for (const p of sh.pieces) {
        const drift = Math.sin(this.t * 1.6 + p.rot) * 6;
        p.x = sh.cx + Math.cos(p.ang) * (p.dist + drift) * k * sh.mirror;
        p.y = sh.cy + Math.sin(p.ang) * (p.dist + drift) * k;
        p.rot += p.spin * dt * (1 - back * 0.7);
        p.flash = Math.max(0, p.flash - dt * 6);
      }
      // The Miracle user's own shots (a Quantum carry, a mutation) hit pieces too.
      if (this.simulates(sh.owner)) this.shotsIntoPieces(sh);
    }
  }

  private shotsIntoPieces(sh: Shatter): void {
    const group = this.api.projectiles;
    if (!group) return;
    for (const go of group.getChildren()) {
      const p = go as Projectile;
      if (!p.active || p.isHeal || p.damage <= 0) continue;
      if ((p.isFromPlayer ? 'player' : 'npc') !== sh.owner) continue;
      const piece = sh.pieces.find((q) => Math.hypot(q.x - p.x, q.y - p.y) <= PIECE_R + Math.max(4, p.displayWidth * 0.4));
      if (!piece) continue;
      piece.flash = 1;
      this.hitShattered(sh, p.damage * (p.perkBoost || 1), p.x, p.y);
      p.setActive(false).setVisible(false);
      (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
    }
  }

  // ── Hail Mary ──────────────────────────────────────────────────────────────

  doHailMary(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f) || this.hail) return;
    let victim: Fighter | null = null;
    let bd = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d < bd) { bd = d; victim = t; }
    }
    if (!victim) return;
    const now = this.now;
    const isDuelVictim = victim === this.api.player || victim === this.api.npc;
    let localSide: Hail['localSide'] = null;
    if (owner === 'player') localSide = 'caster';
    else if (victim === this.api.player) localSide = 'victim';
    // The other contestant: the bot, a husk's fixed pace, or (online) a person.
    let botSide: Hail['botSide'] = null;
    let botRate = 0;
    if (owner === 'npc' && this.simulates('npc')) { botSide = 'caster'; botRate = this.botPressRate(); }
    else if (owner === 'player' && (!this.api.isOnline || this.api.isInvasion)) {
      botSide = 'victim';
      botRate = isDuelVictim && !this.api.isInvasion ? this.botPressRate() : 1.5;
    }
    const top = this.clampIn(f.x, this.api.bounds.top + TOP_PAD, 26);
    const hail: Hail = {
      owner, victim, phase: 'race', born: now, until: now + RACE_MS, localSide, botSide, botRate, botAcc: 0,
      casterScore: 0, enemyScore: 0, eyes: [], awaitingUntil: 0, remoteScore: null, resolved: false,
      homeX: f.x, homeY: f.y, topX: top.x, topY: top.y, ticksLeft: 0, nextTickAt: 0, consumeUntil: 0, descendAt: 0, ownsInvincible: false,
    };
    this.hail = hail;
    if (!f.isInvincible) { f.isInvincible = true; hail.ownsInvincible = true; }
    f.applyDisarm(RACE_MS + CONSUME_TICKS * CONSUME_TICK_MS + DESCEND_MS + 2000);
    victim.applyDisarm(RACE_MS + 300);
    if (this.owns(f)) {
      f.setPosition(top.x, top.y);
      (f.body as Phaser.Physics.Arcade.Body | null)?.reset(top.x, top.y);
    }
    if (localSide) for (let i = 0; i < RACE_LIVE; i++) this.spawnEye();
    this.flashes.push({ owner, x: hail.homeX, y: hail.homeY, born: now, arriving: false });
    this.flashes.push({ owner, x: top.x, y: top.y, born: now, arriving: true });
    this.avatar(owner)?.play('raise');
    this.flare(owner);
    this.sfx(owner, 'wings', top.x, 1, 0.6);
    this.sfx(owner, 'holy-chord', top.x, 0.9, 0.6);
  }

  private botPressRate(): number {
    return 0.6 + 0.4 * Math.min(6, Math.max(1, this.api.npcLevel));
  }

  private spawnEye(): void {
    const h = this.hail;
    if (!h) return;
    const W = this.api.width;
    const H = this.api.height;
    const a = Math.random() * Math.PI * 2;
    h.eyes.push({
      x: 90 + Math.random() * (W - 180), y: 110 + Math.random() * (H - 240), born: this.now,
      dx: Math.cos(a) * 40, dy: Math.sin(a) * 30,
    });
  }

  private tickHail(delta: number): void {
    const pointer = this.api.scene.input.activePointer;
    const down = !!pointer?.isDown;
    const justDown = down && !this.pointerWasDown;
    this.pointerWasDown = down;
    const h = this.hail;
    if (!h) return;
    const now = this.now;
    const dt = delta / 1000;
    const f = this.fighter(h.owner);
    const v = h.victim;
    if (!this.alive(f)) { this.endHail(); return; }
    // The Miracle user hangs at the top; the enemy is held under the beam.
    if (h.phase !== 'descend' && this.owns(f)) {
      f.setPosition(h.topX, h.topY);
      (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
    }
    if (h.phase === 'race' && this.alive(v) && this.owns(v)) (v.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);

    if (h.phase === 'race') {
      if (!h.resolved && now < h.until) {
        for (const e of h.eyes) {
          e.x = Phaser.Math.Clamp(e.x + e.dx * dt, 60, this.api.width - 60);
          e.y = Phaser.Math.Clamp(e.y + e.dy * dt, 90, this.api.height - 110);
          if (e.x <= 60 || e.x >= this.api.width - 60) e.dx = -e.dx;
          if (e.y <= 90 || e.y >= this.api.height - 110) e.dy = -e.dy;
        }
        if (h.localSide && justDown && pointer) {
          const cam = this.api.scene.cameras.main;
          const sx = pointer.worldX - cam.scrollX;
          const sy = pointer.worldY - cam.scrollY;
          const i = h.eyes.findIndex((e) => Math.hypot(sx - e.x, sy - e.y) <= EYE_R + 8);
          if (i >= 0) {
            h.eyes.splice(i, 1);
            if (h.localSide === 'caster') h.casterScore++; else h.enemyScore++;
            Sfx.playAt('crystal-chime', sx, { rate: h.localSide === 'caster' ? 1.4 : 0.9, volume: 0.45 });
            this.spawnEye();
          }
        }
        if (h.botSide) {
          h.botAcc += dt * h.botRate * (0.75 + Math.random() * 0.5);
          while (h.botAcc >= 1) {
            h.botAcc -= 1;
            if (h.botSide === 'caster') h.casterScore++; else h.enemyScore++;
          }
        }
        return;
      }
      if (h.resolved) return;
      h.eyes = [];
      // Time: settle it. Online, the caster's machine waits a beat for the other machine's presses.
      if (h.owner === 'player' && this.api.isOnline && !this.api.isInvasion && !h.botSide) {
        if (h.remoteScore === null) {
          if (!h.awaitingUntil) h.awaitingUntil = now + SCORE_WAIT_MS;
          if (now < h.awaitingUntil) return;
        }
        h.enemyScore = h.remoteScore ?? 0;
      }
      if (h.owner === 'npc' && !this.simulates('npc')) {
        // We were the victim: send our presses and wait to be told.
        if (!h.awaitingUntil) {
          h.awaitingUntil = now + SCORE_WAIT_MS * 3;
          this.api.broadcast(`mrc-score:${h.enemyScore}`);
        }
        if (now >= h.awaitingUntil) this.startDescent(h);
        return;
      }
      this.resolveHail(h.casterScore > h.enemyScore);
      return;
    }

    if (h.phase === 'consume') {
      if (this.alive(v) && this.owns(v)) (v.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
      while (h.ticksLeft > 0 && now >= h.nextTickAt) {
        h.ticksLeft--;
        h.nextTickAt += CONSUME_TICK_MS;
        if (this.alive(v)) {
          const sh = this.shatterOf(v);
          if (sh) this.hitShattered(sh, CONSUME_DMG, v.x, v.y);
          else this.hit(h.owner, v, CONSUME_DMG, v.x, v.y);
        }
        if (h.ticksLeft % 8 === 0) this.sfx(h.owner, 'beam-fire', v.x, 1.4, 0.3);
      }
      if ((h.ticksLeft <= 0 && now >= h.consumeUntil) || !this.alive(v)) this.startDescent(h);
      return;
    }

    // Descending.
    const k = Math.min(1, (now - h.descendAt) / DESCEND_MS);
    if (this.owns(f)) {
      const e = Phaser.Math.Easing.Sine.InOut(k);
      const x = h.topX + (h.homeX - h.topX) * e;
      const y = h.topY + (h.homeY - h.topY) * e;
      f.setPosition(x, y);
      (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
    }
    if (k >= 1) this.endHail();
  }

  private resolveHail(won: boolean): void {
    const h = this.hail;
    if (!h) return;
    h.resolved = true;
    h.eyes = [];
    if (h.owner === 'player') this.relay('player', `mrc-result:${won ? 1 : 0}`);
    if (won) this.startConsume(h);
    else this.startDescent(h);
  }

  private startConsume(h: Hail): void {
    h.phase = 'consume';
    h.ticksLeft = CONSUME_TICKS;
    h.nextTickAt = this.now;
    h.consumeUntil = this.now + CONSUME_TICKS * CONSUME_TICK_MS;
    if (this.alive(h.victim)) h.victim.applyDisarm(CONSUME_TICKS * CONSUME_TICK_MS + 200);
    this.sfx(h.owner, 'light-beam', h.victim.x, 0.8, 0.7);
    this.api.scene.cameras.main.shake(CONSUME_TICKS * CONSUME_TICK_MS, 0.004);
  }

  private startDescent(h: Hail): void {
    h.phase = 'descend';
    h.descendAt = this.now;
    h.eyes = [];
    const v = h.victim;
    if (v && v.active) v.disarmedUntil = Math.min(v.disarmedUntil, Date.now());
    this.sfx(h.owner, 'wings', h.topX, 0.8, 0.4);
  }

  private endHail(): void {
    const h = this.hail;
    if (!h) return;
    const f = this.fighter(h.owner);
    if (f && f.active) {
      if (h.ownsInvincible) f.isInvincible = false;
      f.disarmedUntil = Math.min(f.disarmedUntil, Date.now());
    }
    const v = h.victim;
    if (v && v.active) v.disarmedUntil = Math.min(v.disarmedUntil, Date.now());
    this.hail = null;
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const sh of this.shatters) this.endShatter(sh);
    if (this.hail) this.endHail();
    for (const b of this.blessed) b.img.destroy();
    this.glowing.clear();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.bursts = []; this.zones = []; this.blessed = []; this.strikes = []; this.bolts = [];
    this.tunnels = []; this.flashes = []; this.shatters = []; this.hail = null;
    this.pointerWasDown = false;
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.shotGfx, this.airGfx, this.hudGfx]) g?.destroy();
    this.groundGfx = this.shotGfx = this.airGfx = this.hudGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(2.6);
    if (!this.shotGfx) this.shotGfx = scene.add.graphics().setDepth(4.2);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.6);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(22).setScrollFactor(0);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new MiracleAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isMiracle('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isMiracle('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isMiracle('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isMiracle('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isMiracle('player') || this.isMiracle('npc')) return false;
    if (this.playerAvatar || this.npcAvatar || this.hail) return false;
    return !(this.bursts.length || this.zones.length || this.glowing.size || this.blessed.length || this.strikes.length || this.bolts.length
      || this.tunnels.length || this.flashes.length || this.shatters.length);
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
    const now = this.now;
    // Spontaneous Combustion's clock: the last time each side lost health.
    for (const owner of BOTH) {
      const s = this.sides[owner];
      const f = this.fighter(owner);
      s.flash = Math.max(0, s.flash - dt * 2.5);
      if (!f) continue;
      if (s.prevHp >= 0 && f.hp < s.prevHp - 0.01) s.lastHurtAt = now;
      s.prevHp = f.hp;
    }
    this.tickBlessing();
    this.tickGlowing(dt);
    this.tickBlessed(dt);
    this.tickStrikes();
    this.tickShatters(dt);
    this.tickHail(delta);
    this.bursts = this.bursts.filter((b) => now - b.born < FORTUNE_MS);
    this.bolts = this.bolts.filter((b) => now - b.born < BOLT_MS);
    this.tunnels = this.tunnels.filter((tn) => now < tn.until);
    this.flashes = this.flashes.filter((fl) => now - fl.born < TUNNEL_FLASH_MS);
    this.draw();
    this.updateAvatars(delta);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const sg = this.shotGfx!;
    const ag = this.airGfx!;
    const hg = this.hudGfx!;
    gg.clear(); sg.clear(); ag.clear(); hg.clear();
    const now = this.now;
    const t = this.t;

    for (const tn of this.tunnels) {
      drawTunnelAura(gg, this.col(tn.owner), tn.x1, tn.y1, tn.x2, tn.y2, TUNNEL_HALF_W, (tn.until - now) / this.auraMs(tn.owner), t, tn.seed);
    }
    for (const st of this.strikes) {
      const k = Phaser.Math.Clamp((now - st.born) / (st.at - st.born), 0, 1);
      drawWanderMark(gg, this.col(st.owner), st.x, st.y, st.r, k, t, st.tier > 1);
    }
    for (const [p, g] of this.glowing) {
      if (p.active && p.visible) drawBlessedGlow(sg, this.col(g.owner), p.x, p.y, g.vx, g.vy, g.size, t, false);
    }
    for (const b of this.blessed) drawBlessedGlow(sg, this.col(b.owner), b.x, b.y, b.vx, b.vy, b.size, t, b.homing);
    for (const b of this.bursts) {
      drawFortuneBurst(ag, this.col(b.owner), b.x, b.y, splashOf(this.fighter(b.owner), this.fortuneR(b.owner)), (now - b.born) / FORTUNE_MS, b.seed);
    }
    for (const b of this.bolts) {
      drawLightning(ag, this.col(b.owner), b.x, b.y, b.r, (now - b.born) / BOLT_MS, b.seed, b.y - 460);
    }
    for (const fl of this.flashes) {
      drawTunnelFlash(ag, this.col(fl.owner), fl.x, fl.y, (now - fl.born) / TUNNEL_FLASH_MS, fl.arriving);
    }
    for (const sh of this.shatters) {
      const col = this.col(sh.owner);
      const v = sh.victim;
      if (!sh.blasted) {
        if (this.alive(v) && v.visible) drawCombustGlow(ag, col, v.x, v.y, this.bodyR(v), (now - sh.born) / COMBUST_GLOW_MS, t);
        continue;
      }
      const age = now - sh.blastAt;
      if (age < 360) drawCombustBlast(ag, col, sh.cx, sh.cy, COMBUST_BLAST_R, age / 360);
      const left = sh.until - now;
      if (left < SHATTER_RETURN_MS) drawRecombine(ag, col, sh.cx, sh.cy, sh.pieces, 1 - left / SHATTER_RETURN_MS);
      for (const p of sh.pieces) drawPiece(ag, col, sh.bodyColor, p.x, p.y, PIECE_R * 0.8, p.rot, 0.5 + 0.5 * Math.sin(t * 6 + p.rot), p.flash);
    }

    const h = this.hail;
    if (h) {
      const f = this.fighter(h.owner);
      const v = h.victim;
      const col = this.col(h.owner);
      if (this.alive(f) && this.alive(v) && h.phase !== 'descend') {
        const total = Math.max(1, h.casterScore + h.enemyScore);
        const power = h.phase === 'consume' ? 1 : 0.35 + 0.65 * (h.casterScore / total);
        drawHailBeam(ag, col, f.x, f.y + 6, v.x, v.y, power, t, h.phase === 'consume');
      }
      if (h.phase === 'race' && h.localSide && !h.resolved && now < h.until) {
        const W = this.api.width;
        drawRaceWash(hg, W, this.api.height, t);
        const red = h.localSide === 'victim';
        for (const e of h.eyes) drawRaceEye(hg, e.x, e.y, EYE_R, (now - e.born) / 1000, t, red);
        const total = Math.max(1, h.casterScore + h.enemyScore);
        drawRaceBar(hg, W / 2, 68, h.casterScore / total, (h.until - now) / RACE_MS);
      }
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const ang = this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(false);
      av.setHold(null, ang);
      if (av instanceof MiracleAvatar) {
        const winged = !!this.hail && this.hail.owner === owner && this.hail.phase !== 'descend';
        av.wings += ((winged ? 1 : this.hail?.owner === owner ? 0.6 : 0) - av.wings) * Math.min(1, delta / 140);
        av.ready = this.canCombust(owner);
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
    if (!this.isMiracle('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    // Hail Mary: the clicks belong to the eyes, and the wings carry no weapons.
    if (this.hail && (this.hail.owner === 'player' || this.hail.victim === p)) return;
    if (this.shatterOf(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const s = this.sides.player;

    if (pointer.leftButtonDown()) p.castAbility(MIRACLE_ID.fortune, ctx());
    if (just(eKey)) p.castAbility(MIRACLE_ID.twice, ctx());
    if (just(rKey)) p.castAbility(MIRACLE_ID.tunnel, ctx());
    if (just(fKey)) {
      if (this.canCombust('player') && this.targetsOf('player').length) p.castAbility(MIRACLE_ID.combust, ctx());
      else { s.flash = 1; Sfx.playAt('ui-denied', p.x, { volume: 0.4 }); }
    }
    if (just(qKey)) {
      if (p.hp <= this.hailHp('player') && !this.hail && this.targetsOf('player').length) p.castAbility(MIRACLE_ID.hail, ctx());
      else { s.flash = 1; Sfx.playAt('ui-denied', p.x, { volume: 0.4 }); }
    }
  }

  getBarRatio(abilityId: string): number | null {
    if (!this.isMiracle('player')) return null;
    const p = this.api.player;
    if (abilityId === MIRACLE_ID.combust && !this.canCombust('player')) {
      const quiet = Phaser.Math.Clamp((this.now - this.sides.player.lastHurtAt) / this.quietMs('player'), 0, 1);
      return Math.min(quiet, p.getCooldownRatio(MIRACLE_ID.combust));
    }
    const h = this.hail;
    if (abilityId === MIRACLE_ID.hail && h && h.owner === 'player') {
      return h.phase === 'race' ? Math.max(0, h.until - this.now) / RACE_MS : 0;
    }
    return null;
  }

  isPlayerControlLost(): boolean {
    const p = this.api.player;
    if (!p) return false;
    if (this.shatterOf(p)) return true;
    const h = this.hail;
    return !!h && h.phase !== 'descend' && (h.owner === 'player' || (h.victim === p && h.phase === 'race'));
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    if (!n) return false;
    if (this.shatterOf(n)) return true;
    const h = this.hail;
    return !!h && (h.owner === 'npc' || (h.victim === n && h.phase !== 'descend'));
  }

  /** Online pseudo-casts: anything `mrc-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('mrc-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    this.ensureLayers();
    switch (parts[0]) {
      case 'mrc-e2':
      case 'mrc-e3':
        this.addNextStrike('npc', this.mx(n(1)), n(2), parts[0] === 'mrc-e3' ? 3 : 2);
        break;
      case 'mrc-score':
        if (this.hail && this.hail.owner === 'player') this.hail.remoteScore = n(1);
        break;
      case 'mrc-result': {
        const h = this.hail;
        if (h && h.owner === 'npc') {
          h.resolved = true;
          h.eyes = [];
          // The beam's damage comes from their machine; ours only shows it.
          if (n(1) === 1) { h.phase = 'consume'; h.ticksLeft = 0; h.consumeUntil = this.now + CONSUME_TICKS * CONSUME_TICK_MS; }
          else this.startDescent(h);
        }
        break;
      }
      default:
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Enemy shots → Fortune / Tunnel: blessed shots come back as never-missing hits, so the bot bursts when
  //     shots are inside the burst (`npcBlessable`) and lays the tunnel across incoming fire (`npcTunnelPoint`).
  //   Combustion → Never Twice: the pieces come back together where the body burst, so the lightning goes on
  //     that spot (`npcShatterPoint`) and lands as they recombine; the burst and blessed shots home on pieces.
  //   Combustion needs quiet: the bot keeps its distance until 3s untouched, then casts it.
  //   Hail Mary: only at ≤50 health — taken when the 80-damage beam could finish the target, or to escape.

  /** Enemy shots inside the burst right now. */
  npcBlessable(): boolean {
    const n = this.api.npc;
    const group = this.api.projectiles;
    if (!n || !group) return false;
    return group.getChildren().some((go) => {
      const p = go as Projectile;
      return p.active && p.visible && p.isFromPlayer && !p.isHeal && p.damage > 0 && !this.glowing.has(p) && Math.hypot(p.x - n.x, p.y - n.y) < this.fortuneR('npc') - 10;
    });
  }

  /** Shots closing in: a tunnel point sideways to them, so the aura lies across their path. */
  npcTunnelPoint(): { x: number; y: number } | null {
    const n = this.api.npc;
    const group = this.api.projectiles;
    if (!n || !group) return null;
    let sx = 0;
    let sy = 0;
    let count = 0;
    for (const go of group.getChildren()) {
      const p = go as Projectile;
      if (!p.active || !p.visible || !p.isFromPlayer || p.isHeal || p.damage <= 0) continue;
      const d = Math.hypot(p.x - n.x, p.y - n.y);
      if (d > 300 || d < this.fortuneR('npc')) continue;
      const v = (p.body as Phaser.Physics.Arcade.Body | null)?.velocity;
      if (!v || v.x * (n.x - p.x) + v.y * (n.y - p.y) <= 0) continue;
      sx += v.x; sy += v.y; count++;
    }
    if (!count) return null;
    const len = Math.hypot(sx, sy) || 1;
    // Sideways to the incoming fire, toward the middle of the arena.
    let px = -sy / len;
    let py = sx / len;
    const b = this.api.bounds;
    if (px * (b.centerX - n.x) + py * (b.centerY - n.y) < 0) { px = -px; py = -py; }
    return { x: n.x + px * 100, y: n.y + py * 100 };
  }

  /** The spot the bot's burst-apart target will come back together on, while it is coming back. */
  npcShatterPoint(): { x: number; y: number } | null {
    const sh = this.shatters.find((s) => s.owner === 'npc' && s.blasted);
    if (!sh) return null;
    return { x: sh.cx, y: sh.cy };
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const self = b.self;
    const sh = this.shatterOf(t);

    if (!b.skipSpecials) {
      // Hail Mary: finish them with the beam, or get out of a fight it is losing.
      if (self.hp <= this.hailHp('npc') && !this.hail && (t.hp <= 90 || self.hp <= 25)) { const c = cast(MIRACLE_ID.hail); if (c) return c; }
      // Lightning where the pieces will come back together.
      const sp = this.npcShatterPoint();
      if (sp) { const c = cast(MIRACLE_ID.twice, sp.x, sp.y); if (c) return c; }
      // Combustion the moment it has been left alone long enough.
      if (!sh && this.canCombust('npc') && b.dist < 560) { const c = cast(MIRACLE_ID.combust, t.x, t.y); if (c) return c; }
      // Lay the tunnel across incoming fire.
      const tp = this.npcTunnelPoint();
      if (tp) { const c = cast(MIRACLE_ID.tunnel, tp.x, tp.y); if (c) return c; }
    }

    // The burst does no damage: it is only worth it with enemy shots inside it to make glow.
    if (this.npcBlessable()) { const c = cast(MIRACLE_ID.fortune); if (c) return c; }
    // Mid range: far enough to see shots coming (and burst them), near enough for the lightning.
    if (b.dist > 340) b.moveToward(t.x, t.y, 280);
    if (!b.skipSpecials && !sh && b.dist < 600) return cast(MIRACLE_ID.twice);
    return null;
  }
}
