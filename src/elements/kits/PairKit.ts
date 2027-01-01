import Phaser from 'phaser';
import { Fighter } from '../../entities/Fighter';
import type { DifficultyConfig } from '../../entities/NpcOpponent';
import type { Projectile } from '../../combat/Projectile';
import { Companion, CompanionKit, REVIVE_RADIUS, STYLE_RANGE, type CompanionFoe, type CompanionWorld } from '../../invasion/city/Companions';
import { CITY_MAIN } from '../../invasion/city/CityMap';
import type { PairSetup } from '../../data/DuelFormats';

/**
 * 2V2: a second body on each side of a plain duel.
 *
 * The arena has one player and one npc, and every element kit is written against those two. So the lead foe is the
 * npc, playing its whole kit as in any duel, and the second of each side is a `Companion` (the Invasion's bots):
 * its element's body, fighting with simple attacks. That works the same for every element.
 *
 * Both foes have to go down. On your side, each of you can be picked up once by the other; when you go down with
 * nobody to pick you up, it is lost.
 */

export interface PairArenaApi {
  readonly scene: Phaser.Scene;
  readonly player: Fighter;
  readonly npc: Fighter;
  readonly projectiles: Phaser.Physics.Arcade.Group;
  addEnemy(f: Fighter): void;
  removeEnemy(f: Fighter): void;
  spawnHitFlash(x: number, y: number, color: number): void;
  spawnDamageNumber(x: number, y: number, amount: number): void;
  spawnHealNumber(x: number, y: number, amount: number): void;
  /** End everything the fallen lead foe still has running. */
  clearNpc(): void;
  win(): void;
}

/** By difficulty: how hard a companion hits (its Invasion damage is 1), how much of it, and what a lead foe's miss still costs an ally. */
const HIT = [0.4, 0.5, 0.6, 0.7, 0.8], TIER = [1, 2, 2, 3, 3], PRESS = [8, 10, 13, 16, 20];
const HP_SHARE = 0.6;
const PRESS_MS = 450, PRESS_REACH = 360;
const ALLY_REVIVE_MS = 2600, PLAYER_REVIVE_MS = 2200;
const ALLY_RING = 0x4fd6ff, FOE_RING = 0xff5a5a;
/** Where a fallen lead foe is kept: kits still read its position, so it has to be out of everything's reach. */
const AWAY = -900;

/** A fighter, as the companions' attacks see one. */
class Mark implements CompanionFoe {
  readonly roomIndex = CITY_MAIN;
  readonly possessing = null;
  effectSpeedMult = 1;
  effectHasteUntil = 0;
  constructor(private f: Fighter, private hit: (f: Fighter, n: number) => void) {}
  get x(): number { return this.f.x; }
  get y(): number { return this.f.y; }
  get sizeMult(): number { return this.f.sizeMult; }
  takeForeignDamage(n: number): void { if (standing(this.f)) this.hit(this.f, n); }
}

const standing = (f: Fighter | null | undefined): f is Fighter => !!f && f.active && f.hp > 0 && !f.downed;

/** One side's second body. `world.player` is whoever it fights beside. */
class Second extends CompanionKit {
  private strafe = 1;
  private strafeFlipAt = 0;
  /** Each of the two can be picked up once. */
  playerSaved = false;
  allySaved = false;

  constructor(world: CompanionWorld, private pick: string, private foeSide: boolean) { super(world); }

  get body(): Companion | null { return this.list[0] ?? null; }

  protected pickElements(): string[] { return [this.pick]; }
  protected assignPosts(): void { /* One floor, nowhere else to be. */ }
  protected readonly ultCrowd: number = 1;

  protected tagOf(c: Companion): string {
    const n = c.element.name.toUpperCase();
    return !c.downed ? n : this.allySaved ? `${n} IS OUT` : `${n} IS DOWN`;
  }

  protected friendsIn(): Fighter[] {
    return [...this.list.filter((c) => c.active), this.world.player].filter((f) => f.active && (f.hp > 0 || f.downed));
  }

  protected think(c: Companion, foes: CompanionFoe[], time: number): void {
    const body = c.body as Phaser.Physics.Arcade.Body;
    if (c.frozenUntil > time || c.earthStunnedUntil > time || c.skeweredUntil > time || (c.magicChainBound && time < c.magicChainBoundEnd)) {
      body.setVelocity(0, 0);
      return;
    }
    const target = this.huskNearest(c.x, c.y, foes);
    if (target) this.attack(c, target, foes, time);
    if (this.playerDowned) {
      const p = this.world.player;
      if (Phaser.Math.Distance.Between(c.x, c.y, p.x, p.y) > REVIVE_RADIUS * 0.6) this.steer(c, p.x, p.y, 1.1); else body.setVelocity(0, 0);
    } else if (target) {
      const d = Phaser.Math.Distance.Between(c.x, c.y, target.x, target.y), range = STYLE_RANGE[c.style];
      if (d > range) this.steer(c, target.x, target.y, 1);
      else if (d < range * 0.55 && c.style !== 'cleave' && c.style !== 'nova') this.steer(c, target.x, target.y, -0.8);
      else {
        // In range: sidestep rather than stand and be shot.
        if (time > this.strafeFlipAt) { this.strafe *= -1; this.strafeFlipAt = time + Phaser.Math.Between(900, 2000); }
        const a = Math.atan2(target.y - c.y, target.x - c.x) + (Math.PI / 2) * this.strafe, v = c.speed * c.woodSpeedMult * 0.5;
        body.setVelocity(Math.cos(a) * v, Math.sin(a) * v);
      }
    } else body.setVelocity(0, 0);
    body.velocity.scale(c.statusSpeedMult());
  }

  /** Every enemy step stays on the floor. */
  clamp(): void {
    const c = this.body, wb = this.world.scene.physics.world.bounds;
    if (!c?.active) return;
    const x = Phaser.Math.Clamp(c.x, wb.x, wb.right), y = Phaser.Math.Clamp(c.y, wb.y, wb.bottom);
    if (x !== c.x || y !== c.y) (c.body as Phaser.Physics.Arcade.Body).reset(x, y);
  }

  down(): void { this.playerSaved = true; this.downPlayer(); }

  /** Back up some other way (a Potion of Respite), health already seen to. */
  stoodUp(): void {
    this.playerDowned = false;
    this.world.player.downed = false;
    this.world.player.setAlpha(1);
    this.downedLabel?.setVisible(false);
  }

  protected tickRevives(delta: number): void {
    if (this.foeSide) return;
    const c = this.body, p = this.world.player;
    if (!c) return;
    const close = Phaser.Math.Distance.Between(p.x, p.y, c.x, c.y) <= REVIVE_RADIUS;
    let hint = '';
    if (this.playerDowned) {
      this.playerReviveProgress = close && standing(c) ? this.playerReviveProgress + delta : Math.max(0, this.playerReviveProgress - delta * 0.5);
      const n = c.element.name.toUpperCase(), k = Math.min(99, Math.round((this.playerReviveProgress / ALLY_REVIVE_MS) * 100));
      this.downedLabel?.setVisible(true).setText(`DOWN\n${close ? `${n} HAS YOU   ${k}%` : `${n} IS COMING`}`);
      if (this.playerReviveProgress >= ALLY_REVIVE_MS) {
        this.revivePlayer(0.5);
        p.isInvincible = true;
        this.world.scene.time.delayedCall(1200, () => { if (p.active) p.isInvincible = false; });
      }
    } else if (c.downed && !this.allySaved) {
      c.reviveProgress = close ? c.reviveProgress + delta : 0;
      if (close) hint = `PICKING UP ${c.element.name.toUpperCase()}   ${Math.min(99, Math.round((c.reviveProgress / PLAYER_REVIVE_MS) * 100))}%`;
      if (c.reviveProgress >= PLAYER_REVIVE_MS) { this.allySaved = true; this.reviveCompanion(c, 0.5); }
    }
    this.reviveHint?.setText(hint);
  }
}

export class PairKit {
  private ally: Second | null = null;
  private foe: Second | null = null;
  private rings: Phaser.GameObjects.Graphics | null = null;
  private level = 3;
  /** True while a companion's blow is landing: it charges nobody's ultimate but the victim's, and sets off no charm. */
  striking = false;
  /** The lead foe is down and its second fights on. */
  leadOut = false;
  private eyeOnAlly = false;
  private lookAgainAt = 0;
  /** Healing not shown yet, in batches like the duellists' own. */
  private healed = new Map<Companion, number>();
  private healShownAt = 0;
  private press: { at: number; hp: number } | null = null;

  constructor(private api: PairArenaApi) {}

  get active(): boolean { return this.ally !== null; }
  /** The player's second, for whoever can heal or raise it (Wood). Null outside a 2V2. */
  get allies(): Companion[] | null { return this.ally?.list ?? null; }
  /** The lead foe's second, for the same. */
  get foes(): Companion[] | null { return this.foe?.list ?? null; }
  get playerDowned(): boolean { return this.ally?.isPlayerDowned ?? false; }
  owns(f: Fighter): boolean { return !!this.foe?.owns(f); }
  revive(f: Fighter, frac: number): void { this.ally?.revive(f, frac); }

  /** Match start. The last match's bodies went with the scene. */
  reset(setup: PairSetup | null, difficulty: DifficultyConfig, cy: number): void {
    this.ally = this.foe = null;
    this.rings = null;
    this.press = null;
    this.healed.clear();
    this.healShownAt = 0;
    this.striking = this.leadOut = this.eyeOnAlly = false;
    this.lookAgainAt = 0;
    if (!setup) return;
    this.level = Phaser.Math.Clamp(difficulty.level, 1, 5);
    const { api } = this, W = api.scene.scale.width;
    this.rings = api.scene.add.graphics().setDepth(1.5);
    this.ally = this.stand(setup.ally, false, 180, cy + 120, difficulty.hp);
    this.foe = this.stand(setup.foe, true, W - 180, cy + 120, difficulty.hp);

    const a = this.ally.body!, f = this.foe.body!;
    // Only foes ever hurt the ally: the credit is always theirs.
    a.lastDamageOwner = 'npc';
    api.addEnemy(f);
    for (const c of [a, f]) c.onHeal = (n) => this.healed.set(c, (this.healed.get(c) ?? 0) + n);
    for (const c of [a, f]) c.on('damaged', (n: number) => { if (n > 0 && c.active) api.spawnDamageNumber(c.x, c.y - 34, n); });
    api.scene.physics.add.overlap(a, api.projectiles, (_a, b) => this.shotAtAlly(b as Projectile));
  }

  private stand(id: string, foeSide: boolean, x: number, y: number, hp: number): Second {
    const kit = this, { api } = this;
    const against = (): Fighter[] => (foeSide ? [api.player, this.ally?.body] : [this.leadOut ? null : api.npc, this.foe?.body]).filter(standing);
    const marks = new Map<Fighter, Mark>();
    const markOf = (f: Fighter): Mark => { let m = marks.get(f); if (!m) marks.set(f, m = new Mark(f, (v, n) => kit.strike(v, n))); return m; };
    const s = new Second({
      scene: api.scene, core: null, elementId: '', wave: 0,
      get player() { return foeSide ? api.npc : api.player; },
      // `reset` stands the first bot 90 left of and 120 below this point.
      map: { currentRoom: CITY_MAIN, allElementPos: () => ({ x: x + 90, y: y - 120 }) } as unknown as CompanionWorld['map'],
      livingHusks: () => against().map(markOf),
      showFloatingText: () => { /* no words over the fight */ },
    }, id, foeSide);
    s.reset(1, false);
    const c = s.body!;
    c.setMaxHp(Math.round(hp * HP_SHARE));
    c.hp = c.maxHp;
    c.tier = TIER[this.level - 1];
    c.dmgMult = HIT[this.level - 1];
    c.facingAngle = foeSide ? Math.PI : 0;
    c.nameTag.setColor(foeSide ? '#ffb3b3' : '#b3ecff');
    return s;
  }

  private strike(f: Fighter, n: number): void {
    this.striking = true;
    // On the lead foe it is an effect, so nothing the player owns answers a blow that was not theirs.
    try { if (f === this.api.npc) Fighter.dealEffect(f, n); else f.takeDamage(n); } finally { this.striking = false; }
  }

  // ── The lead foe against the ally ──────────────────────────────────

  /** Who the lead foe is after, when it is not simply the player. */
  leadTarget(time: number): Fighter | null {
    const c = this.ally?.body;
    if (!standing(c)) return null;
    if (this.playerDowned) return c;
    if (time >= this.lookAgainAt) {
      const { npc, player } = this.api, d = (f: Fighter): number => Phaser.Math.Distance.Between(npc.x, npc.y, f.x, f.y);
      this.lookAgainAt = time + Phaser.Math.Between(2600, 4200);
      this.eyeOnAlly = Math.random() < (d(c) + 80 < d(player) ? 0.5 : 0.25);
    }
    return this.eyeOnAlly ? c : null;
  }

  private shotAtAlly(proj: Projectile): void {
    const c = this.ally?.body;
    if (!c || !standing(c) || !proj.active || proj.isFromPlayer || proj.isHeal || !(proj.damage > 0)) return;
    c.takeDamage(Math.round(proj.damage * this.api.npc.outgoingDamageMult));
    this.api.spawnHitFlash(proj.x, proj.y, 0xff6655);
    proj.setActive(false).setVisible(false);
    (proj.body as Phaser.Physics.Arcade.Body).stop();
  }

  /** An npc's blast: the ally is standing in it too. */
  npcBlast(x: number, y: number, radius: number, damage: number): void {
    const c = this.ally?.body;
    if (standing(c) && Phaser.Math.Distance.Between(x, y, c.x, c.y) <= radius) c.takeDamage(damage);
  }

  // ── Falling ────────────────────────────────────────────────────

  /** The player is at 0. True: the ally is on the way, and the fight goes on. */
  holdsDeath(): boolean {
    const s = this.ally;
    if (!s || !standing(s.body)) return false;
    if (s.isPlayerDowned) return true;
    if (s.playerSaved) return false;
    s.down();
    return true;
  }
  stoodUp(): void { this.ally?.stoodUp(); }

  /** The lead foe is at 0. True: its second is still standing, so it is not over. */
  leadFell(): boolean {
    if (this.leadOut) return true;
    if (!standing(this.foe?.body)) return false;
    const { api } = this, { npc } = api;
    this.leadOut = true;
    this.press = null;
    api.spawnHitFlash(npc.x, npc.y, 0xffffff);
    // Not now: a blast may be half way through the list this body is on.
    api.scene.time.delayedCall(1, () => {
      api.clearNpc();
      api.removeEnemy(npc);
      npc.hideHealthBar();
      npc.setVisible(false);
      this.hold();
    });
    return true;
  }

  private hold(): void {
    const { npc } = this.api, body = npc.body as Phaser.Physics.Arcade.Body | null;
    if (body?.enable) { body.setVelocity(0, 0); body.enable = false; }
    npc.hp = 0;
    npc.setPosition(AWAY, AWAY);
  }

  // ── Every frame ────────────────────────────────────────────────

  update(time: number, delta: number, npcCastId: string | null): void {
    const { ally, foe, api } = this;
    if (!ally || !foe) return;
    if (this.leadOut) this.hold();
    else this.pressAlly(time, npcCastId);

    ally.update(time, delta);
    ally.clamp();
    foe.update(time, delta);
    foe.clamp();
    if (time >= this.healShownAt) {
      this.healShownAt = time + 300;
      for (const [c, n] of this.healed) if (n >= 1) { if (c.active) api.spawnHealNumber(c.x, c.y - 20, Math.round(n)); this.healed.delete(c); }
    }

    const f = foe.body;
    if (f && f.hp <= 0) {
      api.spawnHitFlash(f.x, f.y, f.tint);
      api.removeEnemy(f);
      foe.destroyAll();
      if (this.leadOut) { api.win(); return; }
    }
    // The ally fell while it was the only thing keeping the player in the fight.
    if (this.playerDowned && !standing(ally.body)) { api.player.hp = 0; api.player.emit('defeated'); return; }
    this.drawRings();
  }

  /**
   * Most kits hurt `player` and nobody else, so a cast at the ally can go off in its face and do nothing. If one did,
   * the ally pays a flat price for it; otherwise it would make a perfect decoy.
   */
  private pressAlly(time: number, castId: string | null): void {
    const c = this.ally?.body, { npc } = this.api;
    if (this.press && time >= this.press.at) {
      if (standing(c) && c.hp >= this.press.hp && Phaser.Math.Distance.Between(npc.x, npc.y, c.x, c.y) <= PRESS_REACH) {
        c.takeDamage(PRESS[this.level - 1]);
        this.api.spawnHitFlash(c.x, c.y, npc.element.color);
      }
      this.press = null;
    }
    if (castId && !this.press && standing(c) && (this.eyeOnAlly || this.playerDowned)) this.press = { at: time + PRESS_MS, hp: c.hp };
  }

  /** Whose side each second is on, at a glance. */
  private drawRings(): void {
    const g = this.rings;
    if (!g) return;
    g.clear();
    for (const [s, color] of [[this.ally, ALLY_RING], [this.foe, FOE_RING]] as const) {
      const c = s?.body;
      if (!standing(c)) continue;
      g.fillStyle(color, 0.16); g.fillEllipse(c.x, c.y + 20, 54, 22);
      g.lineStyle(2, color, 0.85); g.strokeEllipse(c.x, c.y + 20, 54, 22);
    }
  }
}
