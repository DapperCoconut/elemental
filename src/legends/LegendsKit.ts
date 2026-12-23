import Phaser from 'phaser';
import { Sfx } from '../audio';
import { BossToolkit } from '../boss/framework/BossToolkit';
import type { LibMoveId, SignatureMove } from '../boss/framework/BossDefs';
import { LIB_MOVES } from '../boss/framework/AttackLibrary';
import { getWorldBossDef } from '../boss/bosses';
import { shotsNear } from '../combat/ShotHandles';
import type { ProjectileRegistry } from '../combat/ProjectileRegistry';
import { ELEMENT_DATA_MAP } from '../data/ElementRoster';
import { Fighter } from '../entities/Fighter';
import { ArtifactsKit } from '../elements/kits/ArtifactsKit';
import { BaseAvatar } from '../elements/kits/ElementVisuals';
import { ItemsKit } from '../elements/kits/ItemsKit';
import { getItemScript } from '../isles/IslesRegistry';
import type { ItemScript, ItemScriptCtx } from '../isles/IslesTypes';
import { darken, lighten } from '../ui/Theme';
import type { Build, LegendsFight } from './LegendsTypes';
import { getRelic, isVaultArtifact } from './Relics';

type Side = 'player' | 'npc';
type G = Phaser.GameObjects.Graphics;

export interface LegendsArenaApi {
  readonly scene: Phaser.Scene;
  readonly player: Fighter;
  readonly npc: Fighter;
  readonly width: number;
  readonly height: number;
  readonly projectiles: Phaser.Physics.Arcade.Group;
  readonly projectileRegistry: ProjectileRegistry;
  gameEnded(): boolean;
  addEnemy(f: Fighter): void;
  removeEnemy(f: Fighter): void;
  spawnHitFlash(x: number, y: number, color: number): void;
  /** Multiply one side's walking speed, for as long as nothing divides it back out. */
  speed(side: Side, f: number): void;
}

const PAD = 40, TOP = 96;
/** A champion rises when its health falls past this. */
const ASCEND_AT = 0.6;
/** Between a risen champion's own attacks. */
const MOVE_EVERY = 5600;

/**
 * The half of a legend's fight that is not numbers: the relics each fighter is wearing, and a champion's second
 * wind. The numbers (charms, boons, relic stats, mutations) were already handed to the two `CharmsKit`s.
 *
 * Relics were written for a player to wear, so each side gets a host that hands its scripts "the wearer" as
 * `player` and "the other one" as `npc`; nothing in a script can tell which side it is on.
 */
export class LegendsKit {
  private fight: LegendsFight | null = null;
  private hosts: RelicHost[] = [];
  private champion: Champion | null = null;
  private ground: G | null = null;
  private air: G | null = null;

  constructor(private api: LegendsArenaApi) {}

  reset(fight: LegendsFight | null): void {
    for (const h of this.hosts) h.destroy();
    this.champion?.destroy();
    this.hosts = [];
    this.champion = null;
    // A scene restart has already taken the old layers with it.
    this.ground = this.air = null;
    this.fight = fight;
    const { player, npc, scene } = this.api;
    if (!fight) return;
    this.ground = scene.add.graphics().setDepth(2);
    this.air = scene.add.graphics().setDepth(30);
    this.hosts = [new RelicHost(this.api, 'player', fight.you), new RelicHost(this.api, 'npc', fight.foe)];
    if (fight.foe.rank === 'boss') this.champion = new Champion(this.api, fight);
    player.islesIncomingMult = npc.islesIncomingMult = 1;
    // A finished foe's bonuses multiply into the thousands. Nobody should die to one hit, least of all to a relic's.
    player.blowLimit = { blow: 0.6, effect: 0.25 };
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.champion?.destroy(); this.champion = null; for (const h of this.hosts) h.destroy(); });
  }

  update(time: number, delta: number): void {
    if (!this.fight || this.api.gameEnded()) return;
    const { player, npc } = this.api, [mine, theirs] = this.hosts;
    for (const h of this.hosts) h.update(time, delta);
    this.champion?.update(time, delta);
    // What one deals, the other takes. A foe's artifacts raise `cardOutgoingDamageMult`, which only a player's shots read.
    npc.islesIncomingMult = Phaser.Math.Clamp(mine.damageMult(time), 0.2, 4);
    player.islesIncomingMult = Phaser.Math.Clamp(theirs.damageMult(time) * npc.cardOutgoingDamageMult * this.fight.foe.dmgMult, 0.2, 5);
    const g = this.ground, a = this.air;
    if (!g || !a) return;
    g.clear(); a.clear();
    this.champion?.drawGround(g, time);
    for (const h of this.hosts) h.draw(g, a, time);
    this.champion?.drawAir(a, time);
  }
}

interface Window { mult: number; until: number }

/** One fighter's relics. */
class RelicHost {
  private scripts: ItemScript[] = [];
  private items: ItemsKit;
  private vault: ArtifactsKit | null = null;
  private dmg: Window[] = [];
  private spd: Window[] = [];
  private spdApplied = 1;
  private holds = new Map<Fighter, number>();
  private slots = new Map<string, string>();
  private live = true;

  constructor(private api: LegendsArenaApi, private side: Side, build: Build) {
    const { scene } = api, self = this.self, foe = this.foe;
    for (const el of [ELEMENT_DATA_MAP[self.element.id], ...Object.values(ELEMENT_DATA_MAP)]) {
      for (const a of el?.abilities ?? []) if (!this.slots.has(a.id)) this.slots.set(a.id, a.displayKey.toLowerCase());
    }
    const relics = [...build.items, ...build.artifacts].map(getRelic).filter((r) => !!r);

    this.items = new ItemsKit({
      get scene() { return scene; },
      get player() { return self; },
      get npc() { return foe; },
      applySelfDamage: (n) => self.applySelfDamage(n),
      applyPlayerSpeedMult: (f) => api.speed(side, f),
      showFloatingText: () => {},
      slowFoe: (mult, ms) => {
        const other: Side = side === 'player' ? 'npc' : 'player';
        api.speed(other, mult);
        scene.time.delayedCall(ms, () => api.speed(other, 1 / mult));
      },
    });
    this.items.reset();
    this.items.applyBehaviors(relics.flatMap((r) => r.behaviors.map((b) => ({ b, emoji: r.emoji }))));

    const vault = build.artifacts.filter(isVaultArtifact);
    if (vault.length) {
      this.vault = new ArtifactsKit({
        side,
        get scene() { return scene; },
        get player() { return self; },
        get npc() { return foe; },
        get projectiles() { return api.projectiles; },
        applyPlayerSpeedMult: (f) => api.speed(side, f),
        showFloatingText: () => {},
        stun: (f, ms) => this.stun(f, ms),
      });
      this.vault.reset();
      this.vault.arm(new Set(vault));
    }

    const ctx = this.ctx();
    for (const r of relics) {
      const make = r.script ? getItemScript(r.script) : undefined;
      if (!make) continue;
      try { this.scripts.push(make(r.potency > 1 ? this.potent(ctx, r.potency) : ctx)); } catch (e) { console.error('[legends] relic failed to start', r.id, e); }
    }
    if (!this.scripts.length) return;

    // Hooks are chained, never replaced.
    const cast = (id: string): void => { if (this.live) this.each((s) => s.onCast?.(id, this.slots.get(id) ?? null)); };
    const prevCast = self.onCastStamp;
    self.onCastStamp = (id, aim) => {
      prevCast?.(id, aim);
      // A cast its kit refused hands the cooldown straight back; look again a beat later before paying out for it.
      scene.time.delayedCall(90, () => { if (!self.wasRefunded(id)) cast(id); });
    };
    const prevKit = self.onKitCast;
    self.onKitCast = (id) => { prevKit?.(id); cast(id); };
    const prevTaken = self.onDamaged;
    self.onDamaged = (n) => { prevTaken?.(n); if (this.live && n > 0 && !Fighter.effectHit) this.each((s) => s.onHitTaken?.(Math.min(n, self.maxHp))); };
    const prevDealt = foe.onDamaged;
    foe.onDamaged = (n) => { prevDealt?.(n); if (this.live && n > 0 && !Fighter.effectHit) this.each((s) => s.onHitDealt?.(Math.min(n, foe.maxHp))); };
  }

  private get self(): Fighter { return this.side === 'player' ? this.api.player : this.api.npc; }
  private get foe(): Fighter { return this.side === 'player' ? this.api.npc : this.api.player; }

  /** One bad script is dropped, not allowed to take the fight with it. */
  private each(fn: (s: ItemScript) => void): void {
    for (const s of [...this.scripts]) {
      try { fn(s); } catch (e) { console.error('[legends] relic failed', e); this.scripts = this.scripts.filter((x) => x !== s); }
    }
  }

  private hit = (f: Fighter, n: number, x?: number, y?: number): void => {
    if (this.api.gameEnded() || !f.active || f.hp <= 0 || n <= 0) return;
    if (f === this.foe) f.lastDamageOwner = this.side;
    Fighter.dealEffect(f, Math.max(1, Math.round(n)));
    this.api.spawnHitFlash(x ?? f.x, y ?? f.y, 0xffb347);
  };

  private stun = (f: Fighter, ms: number): void => {
    if (this.api.gameEnded() || !f.active || f.hp <= 0 || ms <= 0 || f.unstoppable) return;
    // The player's hands are their own: a foe's relic holds them for less time than it would hold a bot.
    if (f === this.api.player) ms = Math.min(700, ms * 0.6);
    f.applyDisarm(ms);
    f.stunnedUntil = Math.max(f.stunnedUntil, Date.now() + ms);
    const until = this.api.scene.time.now + ms;
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, until);
    this.holds.set(f, Math.max(this.holds.get(f) ?? 0, until));
  };

  private nudge = (f: Fighter, dx: number, dy: number): void => {
    if (!f.active || f.hp <= 0) return;
    f.x = Phaser.Math.Clamp(f.x + dx, PAD, this.api.width - PAD);
    f.y = Phaser.Math.Clamp(f.y + dy, TOP, this.api.height - PAD);
  };

  private facing = (f: Fighter): number => {
    const p = this.api.scene.input?.activePointer;
    if (f === this.api.player && p) return Math.atan2(p.worldY - f.y, p.worldX - f.x);
    const o = f === this.api.player ? this.api.npc : this.api.player;
    return Math.atan2(o.y - f.y, o.x - f.x);
  };

  private ctx(): ItemScriptCtx {
    const { api } = this, host = this;
    return {
      scene: api.scene, W: api.width, H: api.height,
      get player() { return host.self; },
      get npc() { return host.foe; },
      rng: Math.random,
      hit: this.hit,
      heal: (f, n) => { if (!api.gameEnded() && f.active && f.hp > 0 && n > 0) f.heal(Math.round(n)); },
      float: () => {},
      flash: (x, y, c) => api.spawnHitFlash(x, y, c),
      sfx: (n) => Sfx.playAt(n, host.self.x),
      slotOf: (id) => host.slots.get(id) ?? null,
      refund: (id, ms) => host.self.reduceCooldown(id, ms),
      boostDamage: (mult, ms) => { host.dmg.push({ mult, until: api.scene.time.now + ms }); },
      boostSpeed: (mult, ms) => { host.spd.push({ mult, until: api.scene.time.now + ms }); },
      nudge: this.nudge,
      stun: this.stun,
      facing: this.facing,
    };
  }

  /** Shop items land harder than their written numbers, as they do in the isles. Built on the context, so its getters stay live. */
  private potent(ctx: ItemScriptCtx, k: number): ItemScriptCtx {
    const push = (m: number): number => 1 + (m - 1) * (m > 1 ? k : 1);
    return Object.create(ctx, {
      hit: { value: (f: Fighter, n: number, x?: number, y?: number) => ctx.hit(f, f === this.self ? n : n * k, x, y) },
      heal: { value: (f: Fighter, n: number) => ctx.heal(f, f === this.self ? n * k : n) },
      boostDamage: { value: (m: number, ms: number) => ctx.boostDamage(push(m), ms) },
      boostSpeed: { value: (m: number, ms: number) => ctx.boostSpeed(push(m), ms) },
    }) as ItemScriptCtx;
  }

  damageMult(time: number): number {
    this.dmg = this.dmg.filter((w) => w.until > time);
    return this.dmg.reduce((m, w) => m * w.mult, 1);
  }

  update(time: number, delta: number): void {
    this.items.update(delta);
    this.vault?.update(delta);
    this.each((s) => s.update?.(time, delta / 1000));
    this.spd = this.spd.filter((w) => w.until > time);
    const want = Phaser.Math.Clamp(this.spd.reduce((m, w) => m * w.mult, 1), 0.3, 2);
    if (Math.abs(want - this.spdApplied) > 0.001) { this.api.speed(this.side, want / this.spdApplied); this.spdApplied = want; }
    for (const [f, until] of this.holds) {
      if (until <= time || !f.active || f.hp <= 0) { this.holds.delete(f); continue; }
      (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
    }
  }

  draw(g: G, a: G, time: number): void { this.each((s) => { s.drawGround?.(g, time); s.drawAir?.(a, time); }); }
  destroy(): void { this.live = false; this.scripts = []; }
}

/**
 * The champion at the top of a map: one element's fighter, half again as large, carrying everything. Hurt it enough and it
 * rises, and from then on throws its element's Sovereign's own attacks between its ordinary ones.
 */
class Champion {
  private risen = false;
  private riseAt = 0;
  private nextAt = 0;
  private turn = 0;
  private tk: BossToolkit;
  private moves: SignatureMove[] = [];
  private color: number;
  private slowApplied = 1;
  private readonly scaler = (x: number, y: number): number => {
    const n = this.api.npc;
    return n.active && Math.abs(x - n.x) < 3 && Math.abs(y - n.y) < 3 ? this.size : 1;
  };
  private size = 1.42;

  constructor(private api: LegendsArenaApi, fight: LegendsFight) {
    const { npc } = api, el = ELEMENT_DATA_MAP[fight.foe.elementId];
    this.color = el?.color ?? 0xffb02e;
    BaseAvatar.rigScalers.add(this.scaler);
    npc.sizeMult *= 1.3;
    npc.applySizeMult();
    this.tk = new BossToolkit({
      scene: api.scene, W: api.width, H: api.height,
      player: () => api.player, bossX: () => npc.x, bossY: () => npc.y,
      setBossPos: (x, y) => { npc.setPosition(x, y); },
      stopped: () => api.gameEnded(),
      addEnemy: (f) => api.addEnemy(f), removeEnemy: (f) => api.removeEnemy(f),
      healBoss: (n) => npc.heal(n),
      spawnHitFlash: (x, y, c) => api.spawnHitFlash(x, y, c),
      showFloatingText: () => {},
      shotsNear: (x, y, r) => shotsNear(api.projectiles, api.projectileRegistry, x, y, r),
    }, { main: this.color, lit: lighten(this.color, 0.45), dark: darken(this.color, 0.7), accent: 0xffe08a }, false);
    this.tk.damageScale = 0.8;
    // The world a Sovereign rules is named after its element.
    const sigs = Object.values(getWorldBossDef(fight.foe.elementId)?.signatures ?? {});
    for (const make of sigs) { try { const m = make(this.tk); if (!m.locksBody) this.moves.push(m); } catch (e) { console.error('[legends] champion move', e); } }
    const lib = (id: LibMoveId): SignatureMove => { const m: SignatureMove = { durationMs: 1800, cast: (t) => { m.durationMs = LIB_MOVES[id](this.tk, t, {}); } }; return m; };
    this.moves.push(lib('quake'), lib('barrage'), lib('radial'));
    if (sigs.length < 2) this.moves.push(lib('lanes'), lib('homing'));
  }

  update(time: number, delta: number): void {
    const { npc, scene } = this.api;
    if (!this.risen && npc.hp > 0 && npc.hp <= npc.maxHp * ASCEND_AT) {
      this.risen = true;
      this.riseAt = time;
      this.nextAt = time + 1900;
      this.size = 1.6;
      npc.shieldHp += Math.round(npc.maxHp * 0.12);
      Sfx.play('boss-intro');
      scene.cameras.main.shake(600, 0.007);
      const c = Phaser.Display.Color.IntegerToColor(this.color);
      scene.cameras.main.flash(420, c.red, c.green, c.blue);
      this.tk.boom(npc.x, npc.y, 150, this.color);
    }
    if (!this.risen) return;
    if (time >= this.nextAt && npc.active && npc.hp > 0) {
      const m = this.moves[this.turn++ % this.moves.length];
      m.cast(time);
      this.nextAt = time + m.durationMs + MOVE_EVERY * (0.6 + 0.4 * npc.hp / npc.maxHp);
    }
    this.tk.update(time, delta);
    for (const m of this.moves) m.update?.(time, delta / 1000);
    npc.bossSigIncomingMult = this.moves.reduce((k, m) => k * (m.takenMult?.() ?? 1), 1);
    const slow = this.tk.getPlayerSpeedMult();
    if (Math.abs(slow - this.slowApplied) > 0.001) { this.api.speed('player', slow / this.slowApplied); this.slowApplied = slow; }
  }

  drawGround(g: G, time: number): void {
    const { npc } = this.api;
    if (!npc.active || npc.hp <= 0) return;
    // Its standing: a slow wheel of light in its own colour, brighter once it has risen.
    const r = 52 + Math.sin(time / 500) * 3, heat = this.risen ? 1 : 0.45;
    g.fillStyle(this.color, 0.1 * heat); g.fillCircle(npc.x, npc.y, r + 14);
    g.lineStyle(3, this.color, 0.75 * heat); g.strokeCircle(npc.x, npc.y, r);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 + time / (this.risen ? 1400 : 3200), long = i % 3 === 0 ? 16 : 7;
      g.lineStyle(i % 3 === 0 ? 3 : 1.5, lighten(this.color, 0.4), 0.8 * heat);
      g.lineBetween(npc.x + Math.cos(a) * r, npc.y + Math.sin(a) * r, npc.x + Math.cos(a) * (r + long), npc.y + Math.sin(a) * (r + long));
    }
    if (!this.risen) return;
    this.tk.drawGround(g, time);
    for (const m of this.moves) m.drawGround?.(g, time);
  }

  drawAir(g: G, time: number): void {
    const { npc } = this.api;
    if (!this.risen || !npc.active) return;
    this.tk.drawAir(g, time);
    for (const m of this.moves) m.drawAir?.(g, time);
    // A crown of loose points hanging over it, lifting in as it rises.
    const k = Phaser.Math.Clamp((time - this.riseAt) / 700, 0, 1), y = npc.y - 62 - (1 - k) * 40;
    for (let i = -2; i <= 2; i++) {
      const x = npc.x + i * 13, h = i === 0 ? 17 : Math.abs(i) === 1 ? 12 : 8, bob = Math.sin(time / 260 + i) * 2;
      g.fillStyle(0x140a04, k); g.fillTriangle(x - 7, y + 7 + bob, x + 7, y + 7 + bob, x, y - h - 3 + bob);
      g.fillStyle(this.color, k); g.fillTriangle(x - 5, y + 5 + bob, x + 5, y + 5 + bob, x, y - h + bob);
      g.fillStyle(0xfff2c8, 0.85 * k); g.fillTriangle(x - 2, y + 4 + bob, x + 1, y + 4 + bob, x, y - h + 4 + bob);
    }
  }

  destroy(): void {
    BaseAvatar.rigScalers.delete(this.scaler);
    this.tk.destroy();
    this.api.npc.bossSigIncomingMult = 1;
  }
}
