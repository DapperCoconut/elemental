import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import type { CastContext } from '../Ability';
import type { SummonPurgeTarget } from '../../combat/SummonPurge';
import type { SummonGraftTarget } from '../../combat/SummonGraft';
import type { FormRevertTarget } from '../../combat/FormRevert';
import type { CustomStatus } from './StatusHudKit';
import type { AbilityCharges } from '../../data/AbilityTags';

/**
 * The kit registry — how an element kit plugs into ArenaScene and NpcOpponent without either
 * file learning its name. A kit implements `KitModule`, gets its adapter from
 * `ArenaScene.kitApi(id)` (the shared `KitArenaApi`, plus any extras the kit declares), and is
 * registered with one line in `ArenaScene.registerKits()`. Every hook below is optional; the
 * registry calls the ones a kit has. Abilities reach their kit with `ctx.kit<FooKit>('foo')`
 * and `ownerOf(ctx)`, so no per-element `CastContext` methods are needed.
 *
 * Pilot and template: `FearKit` (element id `silence`). Older kits are still wired by hand.
 */

export type Owner = 'player' | 'npc';

/** Where `npcObjective` sends a bot. `standoff`: a ranged bot shoots it from this far instead of walking onto it. */
export interface KitObjective { x: number; y: number; standoff?: number }

/** The adapter every registered kit gets. Getters stay live across match restarts. */
export interface KitArenaApi {
  get scene(): Phaser.Scene;
  get player(): Fighter;
  get npc(): Fighter;
  /** The player's enemies: `[npc]` in a duel, the husks in an Invasion. */
  get enemies(): Fighter[];
  get projectiles(): Phaser.Physics.Arcade.Group;
  /** Ability keys, routed for Quantum (a carried kit gets inert stand-ins). */
  get eKey(): Phaser.Input.Keyboard.Key;
  get rKey(): Phaser.Input.Keyboard.Key;
  get fKey(): Phaser.Input.Keyboard.Key;
  get qKey(): Phaser.Input.Keyboard.Key;
  /** The mastery ability's own key. */
  get masteryKey(): Phaser.Input.Keyboard.Key;
  get wKey(): Phaser.Input.Keyboard.Key;
  get aKey(): Phaser.Input.Keyboard.Key;
  get sKey(): Phaser.Input.Keyboard.Key;
  get dKey(): Phaser.Input.Keyboard.Key;
  /** Space, routed for Quantum. Only a kit that `claimsSpace()` should act on it. */
  get spaceKey(): Phaser.Input.Keyboard.Key;
  get pointer(): Phaser.Input.Pointer;
  /** The player's live element as this kit sees it (Quantum reports a carried kit as itself). */
  get elementId(): string;
  get npcElementId(): string;
  get bounds(): Phaser.Geom.Rectangle;
  get isOnline(): boolean;
  /** Invasion: the npc slot is a placeholder or a co-op *ally*, never an enemy. */
  get isInvasion(): boolean;
  get width(): number;
  get height(): number;
  /** 0 (flawless) … ~0.5 (easy): the bot's `castSkipChance`. */
  get npcSlack(): number;
  /** Bot difficulty level, 0–4 (3 when unknown). */
  get npcLevel(): number;
  get abilityBars(): Array<{ abilityId: string; lbl?: Phaser.GameObjects.Text; desc?: Phaser.GameObjects.Text; drain?: number; fill?: Phaser.GameObjects.Rectangle; maxWidth?: number }>;
  isTargetable(f: Fighter): boolean;
  /** A duellist's movement multiplier this frame, every slow and haste included (1 for anyone else). */
  speedMultOf(f: Fighter): number;
  /** A colour through the owner's equipped skin (identity without one). */
  color(owner: Owner, base: number): number;
  skinId(owner: Owner): string | null;
  /** Shop upgrade owned for this kit's element (`click` / `e` / `r` / `f` / `q`). */
  hasUpgrade(owner: Owner, slot: string): boolean;
  /** That side fights with this focus (data/Focuses.ts); its plain numbers are already applied. */
  hasFocus(owner: Owner, focusId: string): boolean;
  /** The ability id the player's mastery binds over this slot, or null. */
  masteryBind(slot: string): string | null;
  buildPlayerContext(x: number, y: number): CastContext;
  /** The npc's cast context — for a kit that makes the bot (or the remote's replica) use an ability. */
  buildNpcContext(x: number, y: number): CastContext;
  /** Tell every registered kit's field objects about an AoE (see `KitModule.notifyAoeDamage`). */
  notifyAoe(x: number, y: number, radius: number, attacker: Owner, damage: number): void;
  /** Online: relay something only the owner's sim decides as a pseudo-cast (comes back via `replayNet`). */
  broadcast(id: string): void;
  /**
   * Interrupt `f`: end every form they transformed into (the FormRevert contract) and cancel every
   * charge-up or wind-up they are holding (`KitModule.cancelCharges`). Returns the names of what ended.
   * Only the machine that owns `f` should call it online.
   */
  interruptBody(f: Fighter): string[];
  /**
   * Show (or with `null`, clear) a kit effect on the local player in the top-right status tray.
   * Call every frame while it lasts. Player-side only: never register the npc's copy.
   */
  setStatusIndicator(id: string, status: CustomStatus | null): void;
}

/**
 * What a kit's bot gets each decision tick (the reaction cadence is already applied). Movement
 * has run; the bot only picks what to press, and may steer. The kit reads its own state for
 * every synergy check (the bot synergy contract): no `NpcAiState` fields needed.
 */
export interface KitBot {
  readonly self: Fighter;
  readonly target: Fighter;
  readonly time: number;
  readonly dist: number;
  readonly hpRatio: number;
  /** Aim with the difficulty's angular error already applied. */
  readonly aimX: number;
  readonly aimY: number;
  /** True this tick when the difficulty's `castSkipChance` says to hold specials back. */
  readonly skipSpecials: boolean;
  /** Cast if off cooldown; aims at (aimX, aimY) unless given a point. */
  cast(id: string, x?: number, y?: number): boolean;
  /**
   * Walk straight at a point at full speed, every frame until the next decision (dodges and hazards still win). Within
   * `within` px it stands still there; given the target's own position it follows the target, and hands back to the
   * bot's normal footwork (strafing, giving ground) once that close.
   */
  moveToward(x: number, y: number, within?: number): void;
  /** Stand still until the next decision. For bracing or lining up a shot; to just fight on from here, steer nowhere. */
  stop(): void;
}

export interface KitModule {
  /** The element id this kit runs (note the id traps: Fear is `silence`). */
  readonly id: string;
  /** Every match start. */
  reset(): void;
  /** Every frame, unconditionally — idle yourself when nobody is playing the element. */
  update(time: number, delta: number): void;
  /** Only while this is the player's live element. */
  handleInput?(time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void;
  /** Multiplied in while the player or the npc is this element (return 1 when no effect). */
  getPlayerSpeedMult?(): number;
  getNpcSpeedMult?(): number;
  /**
   * The player's velocity while the kit is driving the body (a ridden vehicle), or null to walk.
   * `speed` is the player's speed with every movement multiplier already applied.
   */
  playerVelocity?(speed: number): { vx: number; vy: number } | null;
  /** Tray fill for an ability card, or null to leave the card to the cooldown. */
  getBarRatio?(abilityId: string, time: number): number | null;
  /** An ability that stores charges (or has a magazine): the tray draws its card in cells. */
  getCharges?(abilityId: string, time: number): AbilityCharges | null;
  /** The player's WASD/dodge are taken away (e.g. dragged, feared). */
  isPlayerControlLost?(): boolean;
  /** The player runs through a horde's bodies instead of being stopped by them (a dash that cuts). */
  passesBodies?(): boolean;
  /** Space belongs to this kit right now (Alkaline's form swap): the dodge is not offered it. */
  claimsSpace?(): boolean;
  /** The bot may not act at all this frame. */
  locksNpc?(time: number): boolean;
  /** The bot cannot see its target: it wanders. */
  npcBlinded?(): boolean;
  /** Somewhere the bot must go and break, overriding everything (Fear's rune). */
  npcObjective?(): KitObjective | null;
  /** Any AoE anywhere — for destructible field objects. */
  notifyAoeDamage?(x: number, y: number, radius: number, attacker: Owner, damage: number): void;
  /**
   * A blast dealt straight through a cast context, which `notifyAoeDamage` never hears of. Only for something that
   * stands in a blast's way (Wood's root wall): destructible field objects have always gone by the other hook.
   */
  noteBlast?(x: number, y: number, radius: number, attacker: Owner, damage: number): void;
  /**
   * A shared-group projectile is touching a body. Return true if a kit barrier (Authority's riot
   * shield) stopped it first — the kit deals with the shot; the hit is skipped. Runs inside the
   * physics overlap, so it beats the hit that would otherwise land the same step.
   */
  blocksProjectile?(proj: Projectile): boolean;
  purgeSummons?: SummonPurgeTarget['purgeSummons'];
  /** Splice's Graft: enemy summons in the circle change sides, the caster's own get stronger (see `SummonGraft`). */
  graftSummons?: SummonGraftTarget['graftSummons'];
  /**
   * The player just dodged: return a point to teleport there instead of dashing (Splice inside
   * its domination zone), or null to dash as normal.
   */
  dodgeTeleport?(mouseX: number, mouseY: number): { x: number; y: number } | null;
  revertForms?: FormRevertTarget['revertForms'];
  /**
   * Cancel any charge-up / wind-up / held cast `f` is in the middle of in this kit (Code's Force
   * Quit). Only touch `f`'s side; end it as the kit's own cancel path does, with nothing fired.
   * Return the display name of each one cancelled.
   */
  cancelCharges?(f: Fighter): string[];
  /** Online pseudo-cast from `api.broadcast`; return true if it was this kit's. */
  replayNet?(id: string): boolean;
  /**
   * Every frame, before any element's input runs, with the unmasked pointer: return true to keep
   * this frame's left button from every element's abilities (a press on Signal's TV plays the
   * minigame, it never fires). Runs whatever the player's element is.
   */
  capturesPointer?(pointer: Phaser.Input.Pointer): boolean;
  /**
   * Every frame, before the player's live element is chosen for input and the cast context is
   * built (where Quantum routes its keys), whatever the player's element is. A kit that re-keys
   * the player onto a borrowed element (Mirror's Copycat) does it here, so the kit that owns the
   * press is the one that sees it.
   */
  routeInput?(pointer: Phaser.Input.Pointer): void;
  /** The bot's ability choice when the npc is this element. Return the cast id, or null. */
  bot?(b: KitBot): string | null;
}

/** The caster's side, for kit calls from `cast()`. */
export function ownerOf(ctx: CastContext): Owner {
  return ctx.isPlayerCaster ? 'player' : 'npc';
}

/** Stand-in for `ctx.kit()` where no kit runs (raid casters): every method is a no-op. */
export const NOOP_KIT: unknown = new Proxy({}, { get: () => () => undefined });

export class KitRegistry {
  readonly all: KitModule[] = [];
  private readonly byId = new Map<string, KitModule>();

  get size(): number { return this.all.length; }

  add<T extends KitModule>(kit: T): T {
    if (this.byId.has(kit.id)) throw new Error(`kit '${kit.id}' registered twice`);
    this.byId.set(kit.id, kit);
    this.all.push(kit);
    return kit;
  }

  has(id: string): boolean { return this.byId.has(id); }
  get(id: string): KitModule | undefined { return this.byId.get(id); }

  resetAll(): void { for (const k of this.all) k.reset(); }
  updateAll(time: number, delta: number): void { for (const k of this.all) k.update(time, delta); }

  barRatio(abilityId: string, time: number): number | null {
    for (const k of this.all) {
      const r = k.getBarRatio?.(abilityId, time);
      if (r !== undefined && r !== null) return r;
    }
    return null;
  }

  charges(abilityId: string, time: number): AbilityCharges | null {
    for (const k of this.all) {
      const c = k.getCharges?.(abilityId, time);
      if (c) return c;
    }
    return null;
  }

  playerVelocity(speed: number): { vx: number; vy: number } | null {
    for (const k of this.all) {
      const v = k.playerVelocity?.(speed);
      if (v) return v;
    }
    return null;
  }

  playerControlLost(): boolean { return this.all.some((k) => k.isPlayerControlLost?.() ?? false); }
  passesBodies(): boolean { return this.all.some((k) => k.passesBodies?.() ?? false); }
  claimsSpace(): boolean { return this.all.some((k) => k.claimsSpace?.() ?? false); }
  locksNpc(time: number): boolean { return this.all.some((k) => k.locksNpc?.(time) ?? false); }
  npcBlinded(): boolean { return this.all.some((k) => k.npcBlinded?.() ?? false); }

  npcObjective(): KitObjective | undefined {
    for (const k of this.all) {
      const o = k.npcObjective?.();
      if (o) return o;
    }
    return undefined;
  }

  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    for (const k of this.all) k.notifyAoeDamage?.(x, y, radius, attacker, damage);
  }

  noteBlast(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    for (const k of this.all) k.noteBlast?.(x, y, radius, attacker, damage);
  }

  replayNet(id: string): boolean { return this.all.some((k) => k.replayNet?.(id) ?? false); }

  capturesPointer(pointer: Phaser.Input.Pointer): boolean {
    let any = false;
    for (const k of this.all) if (k.capturesPointer?.(pointer)) any = true;
    return any;
  }

  routeInput(pointer: Phaser.Input.Pointer): void { for (const k of this.all) k.routeInput?.(pointer); }

  blocksProjectile(proj: Projectile): boolean { return this.all.some((k) => k.blocksProjectile?.(proj) ?? false); }

  purgeTargets(): SummonPurgeTarget[] {
    return this.all.filter((k): k is KitModule & SummonPurgeTarget => !!k.purgeSummons);
  }

  graftTargets(): SummonGraftTarget[] {
    return this.all.filter((k): k is KitModule & SummonGraftTarget => !!k.graftSummons);
  }

  dodgeTeleport(mouseX: number, mouseY: number): { x: number; y: number } | null {
    for (const k of this.all) {
      const p = k.dodgeTeleport?.(mouseX, mouseY);
      if (p) return p;
    }
    return null;
  }

  cancelCharges(f: Fighter): string[] {
    const out: string[] = [];
    for (const k of this.all) out.push(...(k.cancelCharges?.(f) ?? []));
    return out;
  }

  revertTargets(): FormRevertTarget[] {
    return this.all.filter((k): k is KitModule & FormRevertTarget => !!k.revertForms);
  }
}
