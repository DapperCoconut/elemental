// The original seventeen mutations (and the boss mutations that share their state): applied to the
// enemy at match start, then ticked every frame. Later mutations live in MutationKit.

import Phaser from 'phaser';
import { NpcOpponent } from '../../entities/NpcOpponent';
import { SummonerKit } from '../../elements/kits/SummonerKit';
import { MutationKit } from '../../mutations/MutationKit';
import { Projectile } from '../../combat/Projectile';
import * as UI from '../../ui';
import type { ArenaScene } from '../ArenaScene';

/**
 * What the four boss mutations are meant to feel like: a big healthy thing that
 * takes its time. Every one of them walks at ~2/3 pace, so the pressure comes from
 * what it *does* — beams, tridents, hordes, the dark — rather than from a heavy
 * body that also outruns you.
 */
const BOSS_MUTATION_SPEED_MULT = 0.66;

export function applyMutationsToNpc(arena: ArenaScene): void {
  if (arena.mutations.has('molten')) {
    const starred = arena.starredMutations.has('molten');
    arena.npc.setTint(starred ? 0xff5511 : 0xff8844);
    arena.player.incomingDamageMultiplier *= starred ? 2 : 1.5;
    arena.moltenLastNpcX = arena.npc.x;
    arena.moltenLastNpcY = arena.npc.y;
  }
  if (arena.mutations.has('blustery')) {
    const starred = arena.starredMutations.has('blustery');
    arena.npc.setTint(starred ? 0xeeffff : 0xddddff);
    arena.npc.speed *= starred ? 1.5 : 1.25;
    arena.blusteryDodgeChanceTarget = starred ? 0.35 : 0.20;
    arena.npc.dodgeChance = arena.blusteryDodgeChanceTarget;
  }
  if (arena.mutations.has('titanic')) {
    const starred = arena.starredMutations.has('titanic');
    arena.npc.setTint(starred ? 0x884422 : 0xaa6644);
    const scale = starred ? 1.75 : 1.5;
    arena.npc.setScale(scale);
    if (starred) {
      (arena.npc.body as Phaser.Physics.Arcade.Body).setCircle(38, -14, -14);
    } else {
      (arena.npc.body as Phaser.Physics.Arcade.Body).setCircle(33, -9, -9);
    }
    const hpMult = starred ? 3 : 2;
    arena.npc.maxHp = Math.round(arena.npc.maxHp * hpMult);
    arena.npc.hp = arena.npc.maxHp;
    arena.npc.speed = Math.round(arena.npc.speed * (starred ? 0.25 : 0.5));
    const count = starred ? 2 : 1;
    for (let i = 0; i < count; i++) {
      // Invisible: it stays the position and the projectile-eating radius, and
      // LegacyMutationArt paints the aegis on top of it every frame.
      const spr = arena.add.circle(arena.npc.x, arena.npc.y, 18, 0x88aaff, 0.85)
        .setDepth(6).setStrokeStyle(2, 0xffffff, 0.5).setVisible(false);
      arena.titanicShields.push({ sprite: spr });
    }
  }
  if (arena.mutations.has('parasitic')) {
    const starred = arena.starredMutations.has('parasitic');
    arena.npc.setTint(starred ? 0xaa44aa : 0x884488);
    arena.parasiticLastPlayerHp = arena.player.hp;
    if (starred) {
      arena.player.healStopUntil = Number.MAX_SAFE_INTEGER;
    }
  }
  if (arena.mutations.has('chaos')) {
    const starred = arena.starredMutations.has('chaos');
    arena.npc.setTint(starred ? 0xff66cc : 0xff3399);
    const scale = starred ? 0.3 : 0.5;
    arena.npc.setScale(scale);
    if (starred) {
      (arena.npc.body as Phaser.Physics.Arcade.Body).setCircle(7, 17, 17);
    } else {
      (arena.npc.body as Phaser.Physics.Arcade.Body).setCircle(11, 13, 13);
    }
    if (starred) arena.npc.speed = Math.round(arena.npc.speed * 1.3);
  }
  if (arena.mutations.has('order')) {
    const starred = arena.starredMutations.has('order');
    arena.npc.setTint(starred ? 0x66aaff : 0x4488ff);
    (arena.npc as any).difficulty.aimOffsetDeg = starred ? 0 : 2;
  }
  if (arena.mutations.has('abyss')) {
    const starred = arena.starredMutations.has('abyss');
    arena.npc.setTint(starred ? 0x110033 : 0x222244);
    if (starred) {
      arena.abyssInvincibleUntil = Number.MAX_SAFE_INTEGER;
      arena.npc.setAlpha(0);
    } else {
      arena.abyssNextActivateAt = arena.time.now + 10000;
    }
  }
  if (arena.mutations.has('tinker')) {
    arena.tinkerSpawnAccum = 0;
  }
  if (arena.mutations.has('phantom')) {
    const starred = arena.starredMutations.has('phantom');
    void starred;
    arena.phantomNextTeleportAt = arena.time.now + 6000;
    arena.phantomInvisibleUntil = 0;
  }
  if (arena.mutations.has('pain')) {
    arena.painTriggered = false;
    arena.painInvincUntil = 0;
  }
  if (arena.mutations.has('clot')) {
    const starred = arena.starredMutations.has('clot');
    const wb = arena.physics.world.bounds;
    const tx = wb.x + wb.width / 2;
    const ty = wb.y + 56;
    const maxHp = starred ? 100 : 50;
    arena.spawnClotTree(tx, ty, maxHp);
    arena.npc.isInvincible = true;
    arena.clotLink = arena.add.graphics().setDepth(4);
    arena.clotBurstAccum = 0;
  }
  if (arena.mutations.has('encroach')) {
    const starred = arena.starredMutations.has('encroach');
    if (starred) arena.applyEncroachShrink();
    for (let i = 0; i < 5; i++) arena.spawnEncroachMine();
    arena.encroachLastPlayerHp = arena.player.hp;
  }
  if (arena.mutations.has('empyreon')) {
    arena.npc.setTint(0xfff4a8);
    arena.npc.setScale(1.5);
    (arena.npc.body as Phaser.Physics.Arcade.Body).setCircle(33, -9, -9);
    arena.npc.maxHp = Math.round(arena.npc.maxHp * 1.5);
    arena.npc.hp = arena.npc.maxHp;
    arena.npc.speed = Math.round(arena.npc.speed * BOSS_MUTATION_SPEED_MULT);
    arena.empyreonNextBeamAt = arena.time.now + 10000;
    arena.empyreonBeamOrientation = 'h';
    arena.empyreonPhase2 = false;
  }
  if (arena.mutations.has('archfiend')) {
    arena.npc.setTint(0xff3311);
    arena.npc.setScale(1.5);
    (arena.npc.body as Phaser.Physics.Arcade.Body).setCircle(33, -9, -9);
    arena.npc.maxHp = Math.round(arena.npc.maxHp * 1.5);
    arena.npc.hp = arena.npc.maxHp;
    arena.npc.outgoingDamageMult *= 1.1;
    arena.npc.speed = Math.round(arena.npc.speed * BOSS_MUTATION_SPEED_MULT);
    arena.archfiendNextBarrageAt = arena.time.now + 14000;
    arena.archfiendPhase2 = false;
  }
  if (arena.mutations.has('summoner')) {
    arena.npc.setTint(0x55cc44);
    arena.npc.setScale(1.5);
    (arena.npc.body as Phaser.Physics.Arcade.Body).setCircle(33, -9, -9);
    arena.npc.maxHp = Math.round(arena.npc.maxHp * 1.5);
    arena.npc.hp = arena.npc.maxHp;
    arena.npc.incomingDamageMultiplier *= 0.92;
    arena.npc.speed = Math.round(arena.npc.speed * BOSS_MUTATION_SPEED_MULT);
    arena.summonerKit.begin(arena.time.now);
  }
  if (arena.mutations.has('nuclear')) {
    const starred = arena.starredMutations.has('nuclear');
    arena.nuclearDurationMs = starred ? 30_000 : 60_000;
    arena.nuclearStartedAt = arena.time.now;
    arena.nuclearDetonated = false;
    arena.nuclearText = arena.add.text(arena.npc.x, arena.npc.y - 40, '60', {
      fontSize: '16px', fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif',
      color: '#ffaa00', stroke: '#220000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(20);
  }
  if (arena.mutations.has('amber')) {
    const starred = arena.starredMutations.has('amber');
    const maxHp = starred ? 100 : 50;
    const speed = starred ? 240 : 160;
    // Both are hidden: the ring and the body are still the mount's position and
    // its 22px reach, but the dinosaur itself is painted by LegacyMutationArt.
    arena.amberMountRing = arena.add.circle(arena.npc.x, arena.npc.y, 32, 0x33cc55, 0)
      .setStrokeStyle(3, 0x33cc55, 0.9).setDepth(6).setVisible(false);
    const sprite = arena.add.circle(arena.npc.x, arena.npc.y + 14, 22, 0x2a8a3a, 0.9)
      .setStrokeStyle(2, 0x114d20).setDepth(5).setVisible(false);
    const hpBg = arena.add.rectangle(arena.npc.x, arena.npc.y + 38, 44, 5, 0x440000).setDepth(7);
    const hpBar = arena.add.rectangle(arena.npc.x - 22, arena.npc.y + 38, 44, 5, 0x33cc55)
      .setOrigin(0, 0.5).setDepth(8);
    const hpLabel = arena.add.text(arena.npc.x, arena.npc.y + 48, `${maxHp}`, {
      fontSize: '11px', fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif',
      color: '#dfffd0', stroke: '#000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(8);
    arena.amberDino = { sprite, hpBg, hpBar, hpLabel, hp: maxHp, maxHp, speed };
    arena.amberAttackKind = 0;
  }
  if (arena.mutations.has('apprehension')) {
    arena.npc.setTint(0x6644aa);
    arena.npc.setScale(0.75);
    (arena.npc.body as Phaser.Physics.Arcade.Body).setCircle(16, 8, 8);
    arena.npc.maxHp = Math.round(arena.npc.maxHp * 1.10);
    arena.npc.hp = arena.npc.maxHp;
    arena.npc.speed = Math.round(arena.npc.speed * BOSS_MUTATION_SPEED_MULT);
    arena.spawnApprehensionMaze();
    arena.initApprehensionFog();
    arena.apprehensionPhase2 = false;
    arena.apprehensionNextTeleportAt = arena.time.now + 7000;
  }
  if (arena.mutations.has('wither')) {
    arena.npc.setTint(0x88ee44);
    if (arena.starredMutations.has('wither')) {
      arena.player.healStopUntil = Number.MAX_SAFE_INTEGER;
    }
  }
  if (arena.mutations.has('honor')) {
    arena.player.setHealthBarVisible(false);
    arena.npc.setHealthBarVisible(false);
    arena.spawnHonorTallyHud();
    if (arena.starredMutations.has('honor')) {
      arena.npc.speed = Math.round(arena.npc.speed * 1.5);
    }
  }
  if (arena.mutations.has('golf')) {
    (arena.npc as NpcOpponent).stationary = true;
    arena.npc.damageAbsorber = (_amt) => true;
    arena.spawnGolfBall(arena.starredMutations.has('golf'));
  }
  // Everything added after the original seventeen lives in MutationKit; it picks
  // out the ids it owns and ignores the rest.
  arena.mutationKit.apply(arena.mutations, arena.starredMutations);
}

export function updateMutationEffects(arena: ArenaScene, time: number, delta: number): void {
  if (arena.gameEnded) return;

  // Recompute player incoming damage multiplier when Order adds a distance component
  if (arena.mutations.has('order') && arena.npc.active && arena.player.active) {
    let _damageMult = 1;
    if (arena.mutations.has('molten')) _damageMult *= arena.starredMutations.has('molten') ? 2 : 1.5;
    const dist = Phaser.Math.Distance.Between(arena.npc.x, arena.npc.y, arena.player.x, arena.player.y);
    const t = Math.min(dist / 600, 1);
    const cap = arena.starredMutations.has('order') ? 2.0 : 1.5;
    _damageMult *= 1 + (cap - 1) * t;
    arena.player.incomingDamageMultiplier = _damageMult;
  }

  if (arena.mutations.has('molten') && arena.npc.active) {
    const starred = arena.starredMutations.has('molten');
    arena.npc.setTint(starred ? 0xff5511 : 0xff8844);

    arena.moltenSpawnAccum += delta;
    if (arena.moltenSpawnAccum >= 1500) {
      arena.moltenSpawnAccum -= 1500;
      if (Phaser.Math.Distance.Between(arena.npc.x, arena.npc.y, arena.moltenLastNpcX, arena.moltenLastNpcY) > 4) {
        arena.spawnLavaPuddle(arena.npc.x, arena.npc.y, starred);
      }
      arena.moltenLastNpcX = arena.npc.x;
      arena.moltenLastNpcY = arena.npc.y;
    }
  }

  if (arena.mutations.has('blustery') && arena.npc.active) {
    const starred = arena.starredMutations.has('blustery');
    arena.npc.setTint(starred ? 0xeeffff : 0xddddff);
    arena.npc.dodgeChance = arena.blusteryDodgeChanceTarget;

    if (starred && arena.blusteryBonusSpeedMult > 1) {
      arena.npcSpeedMult *= arena.blusteryBonusSpeedMult;
    }

    const distToPlayer = Phaser.Math.Distance.Between(arena.player.x, arena.player.y, arena.npc.x, arena.npc.y);
    if (distToPlayer < 130) {
      arena.blusteryProximityAccum += delta;
      if (arena.blusteryProximityAccum >= 2000) {
        arena.blusteryProximityAccum = 0;
        arena.doBlusteryTeleport(starred);
      }
    } else {
      arena.blusteryProximityAccum = Math.max(0, arena.blusteryProximityAccum - delta * 0.5);
    }
  }

  if (arena.mutations.has('titanic') && arena.npc.active) {
    const starred = arena.starredMutations.has('titanic');
    arena.npc.setTint(starred ? 0x884422 : 0xaa6644);
    const count = starred ? 2 : 1;
    const orbitR = starred ? 75 : 60;
    arena.titanicOrbitAngle += delta * 0.0025;
    for (let i = 0; i < arena.titanicShields.length && i < count; i++) {
      const ang = arena.titanicOrbitAngle + i * (Math.PI * 2 / count);
      arena.titanicShields[i].sprite.setPosition(
        arena.npc.x + Math.cos(ang) * orbitR,
        arena.npc.y + Math.sin(ang) * orbitR,
      );
    }
  }

  if (arena.mutations.has('parasitic') && arena.npc.active) {
    const starred = arena.starredMutations.has('parasitic');
    arena.npc.setTint(starred ? 0xaa44aa : 0x884488);
    arena.parasiticRegenAccum += delta;
    while (arena.parasiticRegenAccum >= 1000) {
      arena.parasiticRegenAccum -= 1000;
      arena.npc.heal(starred ? 5 : 2);
    }
    if (arena.player.active) {
      const dmg = arena.parasiticLastPlayerHp - arena.player.hp;
      if (dmg > 0) arena.npc.heal(Math.round(dmg * (starred ? 0.25 : 0.10)));
      arena.parasiticLastPlayerHp = arena.player.hp;
    }
  }

  if (arena.mutations.has('chaos') && arena.npc.active) {
    const starred = arena.starredMutations.has('chaos');
    arena.npc.setTint(starred ? 0xff66cc : 0xff3399);
    if (arena.player.active) {
      const dx = arena.player.x - arena.npc.x;
      const dy = arena.player.y - arena.npc.y;
      const len = Math.hypot(dx, dy) || 1;
      const spd = arena.npc.speed * arena.npcSpeedMult;
      (arena.npc.body as Phaser.Physics.Arcade.Body).setVelocity((dx / len) * spd, (dy / len) * spd);
    }
    arena.chaosExplodeAccum += delta;
    if (arena.chaosExplodeAccum >= 3000) {
      arena.chaosExplodeAccum -= 3000;
      const radius = starred ? 200 : 140;
      const ring = arena.add.circle(arena.npc.x, arena.npc.y, radius, 0xff3399, 0.45).setDepth(8);
      arena.tweens.add({ targets: ring, scaleX: 1.5, scaleY: 1.5, alpha: 0, duration: 500, onComplete: () => ring.destroy() });
      arena.npc.takeDamage(starred ? 10 : 20);
      arena.showFloatingText(arena.npc.x, arena.npc.y - 30, '💥 CHAOS', '#ff3399');
      if (arena.player.active && Phaser.Math.Distance.Between(arena.npc.x, arena.npc.y, arena.player.x, arena.player.y) <= radius) {
        arena.player.takeDamage(starred ? 30 : 20);
        arena.spawnHitFlash(arena.player.x, arena.player.y, 0xff3399);
      }
    }
  }

  if (arena.mutations.has('order') && arena.npc.active && arena.player.active) {
    const starred = arena.starredMutations.has('order');
    arena.npc.setTint(starred ? 0x66aaff : 0x4488ff);
    const dist = Phaser.Math.Distance.Between(arena.npc.x, arena.npc.y, arena.player.x, arena.player.y);
    if (dist < 380) {
      const dx = arena.npc.x - arena.player.x;
      const dy = arena.npc.y - arena.player.y;
      const len = Math.hypot(dx, dy) || 1;
      const spd = arena.npc.speed * arena.npcSpeedMult;
      (arena.npc.body as Phaser.Physics.Arcade.Body).setVelocity((dx / len) * spd, (dy / len) * spd);
    } else {
      const body = arena.npc.body as Phaser.Physics.Arcade.Body;
      body.setVelocity(body.velocity.x * 0.1, body.velocity.y * 0.1);
    }
    if (starred) {
      for (const go of arena.projectiles.getChildren() as Projectile[]) {
        if (!go.active || go.isFromPlayer || (go as any)._orderSpeedApplied) continue;
        (go as any)._orderSpeedApplied = true;
        const pb = go.body as Phaser.Physics.Arcade.Body;
        pb.setVelocity(pb.velocity.x * 3, pb.velocity.y * 3);
      }
    }
  }

  if (arena.mutations.has('abyss') && arena.npc.active) {
    const starred = arena.starredMutations.has('abyss');
    arena.npc.setTint(starred ? 0x110033 : 0x222244);
    if (starred) {
      arena.npc.setAlpha(0);
    } else {
      if (time >= arena.abyssNextActivateAt && arena.abyssInvincibleUntil <= time) {
        arena.abyssInvincibleUntil = time + 7000;
        arena.abyssNextActivateAt = time + 17000;
        arena.showFloatingText(arena.npc.x, arena.npc.y - 30, '🌑 ABYSS', '#8866ff');
      }
      arena.npc.setAlpha(time < arena.abyssInvincibleUntil ? 0.4 : 1.0);
    }
    if (time < arena.abyssInvincibleUntil) {
      arena.abyssTrailSpawnAccum += delta;
      if (arena.abyssTrailSpawnAccum >= 120) {
        arena.abyssTrailSpawnAccum -= 120;
        arena.spawnAbyssTrail(arena.npc.x, arena.npc.y);
      }
    }
  }

  // ── Tinker ─────────────────────────────────────────────────────────
  if (arena.mutations.has('tinker') && arena.npc.active) {
    const starred = arena.starredMutations.has('tinker');
    arena.tinkerSpawnAccum += delta;
    if (arena.tinkerSpawnAccum >= 5000) {
      arena.tinkerSpawnAccum -= 5000;
      arena.spawnTinkerBuilding(starred);
    }
    arena.updateTinkerBuildings(time, delta);
  }

  // ── Phantom ────────────────────────────────────────────────────────
  if (arena.mutations.has('phantom') && arena.npc.active && arena.player.active) {
    const starred = arena.starredMutations.has('phantom');
    // Teleport timer
    if (time >= arena.phantomNextTeleportAt) {
      arena.phantomNextTeleportAt = time + 6000;
      arena.doPhantomTeleport(starred);
    }
    // Invisibility: keep alpha at 0 during window; restore after
    if (time < arena.phantomInvisibleUntil) {
      arena.npc.setAlpha(0);
      arena.npc.forceInvisible = true;
    } else if (arena.npc.forceInvisible) {
      arena.npc.forceInvisible = false;
      arena.npc.setAlpha(1);
    }
  }

  // ── Pain ───────────────────────────────────────────────────────────
  if (arena.mutations.has('pain') && arena.npc.active) {
    const starred = arena.starredMutations.has('pain');
    const t = Math.max(0, 1 - arena.npc.hp / arena.npc.maxHp);
    // Damage + speed ramp (applied each frame; use base values scaled by t)
    arena.npc.outgoingDamageMult = 1 + t;
    arena.npcSpeedMult *= (1 + 0.5 * t);
    // Trigger 1-HP invincibility
    if (arena.npc.hp <= 1 && !arena.painTriggered) {
      arena.painTriggered = true;
      const duration = starred ? 5000 : 3000;
      arena.painInvincUntil = time + duration;
      if (starred) {
        // Starred: redirect all damage back to player via absorber
        arena.npc.damageAbsorber = (amt) => {
          if (!arena.player.active) return true;
          arena.player.takeDamage(amt);
          arena.spawnHitFlash(arena.player.x, arena.player.y, 0xff3344);
          arena.showFloatingText(arena.player.x, arena.player.y - 28, '↩ REFLECTED', '#ff6677');
          return true;
        };
      } else {
        arena.npc.isInvincible = true;
      }
      // Floating label pinned to NPC
      if (arena.painLabel) arena.painLabel.destroy();
      arena.painLabel = arena.add.text(arena.npc.x, arena.npc.y - 50, 'I WONT DIE', {
        fontSize: '18px', fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif',
        color: '#ff3344', stroke: '#000000', strokeThickness: 5,
      }).setOrigin(0.5).setDepth(25);
      arena.showFloatingText(arena.npc.x, arena.npc.y - 30, '😣 PAIN', '#ff3344');
    }
    // During window: pin label, keep NPC at 1 HP
    if (time < arena.painInvincUntil) {
      arena.npc.hp = 1;
      if (arena.painLabel) arena.painLabel.setPosition(arena.npc.x, arena.npc.y - 50);
    } else if (arena.painTriggered && arena.painInvincUntil > 0 && time >= arena.painInvincUntil) {
      // Expire window once
      arena.painInvincUntil = 0;
      arena.npc.isInvincible = false;
      arena.npc.damageAbsorber = null;
      if (arena.painLabel) { arena.painLabel.destroy(); arena.painLabel = null; }
    }
  }

  if (arena.mutations.has('clot') && arena.npc.active) {
    arena.updateClotTree(time, delta);
  }

  if (arena.mutations.has('encroach') && arena.npc.active) {
    arena.updateEncroachMines(time);
    arena.updateEncroachSlow(time);
  }

  // ── Empyreon boss mutation ────────────────────────────────────────
  if (arena.mutations.has('empyreon') && arena.npc.active) {
    // Phase 2 latch at 50% HP
    if (!arena.empyreonPhase2 && arena.npc.hp <= arena.npc.maxHp * 0.5) {
      arena.empyreonPhase2 = true;
      arena.npc.speed = Math.round(arena.npc.speed * 1.25);
      arena.empyreonNextTeleportAt = time + 7000;
      arena.showFloatingText(arena.npc.x, arena.npc.y - 40, '☀️ PHASE 2', '#fff4a8');
    }
    // Phase 2 teleport
    if (arena.empyreonPhase2 && time >= arena.empyreonNextTeleportAt) {
      arena.empyreonNextTeleportAt = time + 7000;
      const wb = arena.physics.world.bounds;
      const tx = Phaser.Math.Between(wb.x + 70, wb.x + wb.width - 70);
      const ty = Phaser.Math.Between(wb.y + 70, wb.y + wb.height - 70);
      const fromX = arena.npc.x;
      const fromY = arena.npc.y;
      for (const [rx, ry] of [[fromX, fromY], [tx, ty]] as [number, number][]) {
        const ring = arena.add.circle(rx, ry, 28, 0xfff4a8, 0.7).setDepth(9);
        arena.tweens.add({ targets: ring, scaleX: 3, scaleY: 3, alpha: 0, duration: 600, onComplete: () => ring.destroy() });
      }
      (arena.npc.body as Phaser.Physics.Arcade.Body).reset(tx, ty);
      arena.showFloatingText(tx, ty - 30, '☀️ TELEPORT', '#fff4a8');
    }
    // Beam attack
    const beamCooldown = arena.empyreonPhase2 ? 7000 : 10000;
    if (time >= arena.empyreonNextBeamAt) {
      arena.empyreonNextBeamAt = time + beamCooldown;
      const wb = arena.physics.world.bounds;
      // Six bars with 11px of half-thickness leave a gap you can stand in without
      // pixel-perfect placement; eight fat ones did not, which made the sweep a
      // damage tax rather than something to dodge.
      const count = 6;
      const orientation = arena.empyreonBeamOrientation;
      arena.empyreonBeamOrientation = orientation === 'h' ? 'v' : 'h';
      const halfThick = 11;
      const beamDuration = 1400;
      for (let i = 0; i < count; i++) {
        let bx: number, by: number, bw: number, bh: number;
        const isH = orientation === 'h';
        if (isH) {
          const spacing = wb.height / (count + 1);
          bx = wb.x + wb.width / 2;
          by = wb.y + spacing * (i + 1);
          bw = wb.width;
          bh = halfThick * 2;
        } else {
          const spacing = wb.width / (count + 1);
          bx = wb.x + spacing * (i + 1);
          by = wb.y + wb.height / 2;
          bw = halfThick * 2;
          bh = wb.height;
        }
        const spr = arena.add.rectangle(bx, by, bw, bh, 0xfff4a8, 0.1).setDepth(5);
        arena.tweens.add({ targets: spr, fillAlpha: 0.65, duration: 400 });
        arena.empyreonBeams.push({ sprite: spr, expiresAt: time + beamDuration, lastTickAt: 0, isH, fixedCoord: isH ? by : bx, halfThick });
      }
      arena.showFloatingText(arena.npc.x, arena.npc.y - 50, '☀️ LIGHT BEAMS', '#fff4a8');
    }
    // Tick beam damage + expire
    for (let i = arena.empyreonBeams.length - 1; i >= 0; i--) {
      const b = arena.empyreonBeams[i];
      if (time > b.expiresAt) {
        arena.tweens.add({ targets: b.sprite, fillAlpha: 0, duration: 300, onComplete: () => b.sprite.destroy() });
        arena.empyreonBeams.splice(i, 1);
        continue;
      }
      if (!arena.player.active) continue;
      const inBeam = b.isH
        ? Math.abs(arena.player.y - b.fixedCoord) <= b.halfThick
        : Math.abs(arena.player.x - b.fixedCoord) <= b.halfThick;
      if (inBeam && time - b.lastTickAt >= 300) {
        b.lastTickAt = time;
        arena.player.takeDamage(6);
        arena.spawnHitFlash(arena.player.x, arena.player.y, 0xfff4a8);
      }
    }
  }

  // ── Archfiend boss mutation ───────────────────────────────────────
  if (arena.mutations.has('archfiend') && arena.npc.active) {
    // Phase 2 latch
    if (!arena.archfiendPhase2 && arena.npc.hp <= arena.npc.maxHp * 0.5) {
      arena.archfiendPhase2 = true;
      arena.npc.outgoingDamageMult *= 1.1;
      arena.archfiendFirePoolAccum = 0;
      arena.showFloatingText(arena.npc.x, arena.npc.y - 40, '🔱 PHASE 2', '#ff4422');
    }
    // Trident barrage
    const tridentCooldown = arena.archfiendPhase2 ? 12000 : 14000;
    if (time >= arena.archfiendNextBarrageAt) {
      arena.archfiendNextBarrageAt = time + tridentCooldown;
      const count = 4;
      const spreadRad = Math.PI / 3;
      const baseAngle = Math.atan2(arena.player.y - arena.npc.y, arena.player.x - arena.npc.x);
      for (let i = 0; i < count; i++) {
        const angle = baseAngle + spreadRad * (i / (count - 1) - 0.5);
        const speed = 320;
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;
        // Invisible carrier: position and rotation only — the trident is painted.
        const spr = arena.add.rectangle(arena.npc.x, arena.npc.y, 28, 8, 0xcc4422, 1)
          .setDepth(5).setRotation(angle).setVisible(false);
        arena.archfiendTridents.push({ sprite: spr, vx, vy, stuck: false, returnsAt: time + 3000 });
      }
      arena.showFloatingText(arena.npc.x, arena.npc.y - 50, '🔱 TRIDENTS', '#ff4422');
    }
    // Update tridents
    const wb2 = arena.physics.world.bounds;
    for (let i = arena.archfiendTridents.length - 1; i >= 0; i--) {
      const t = arena.archfiendTridents[i];
      if (time >= t.returnsAt) {
        // Returning toward npc
        const dx = arena.npc.x - t.sprite.x;
        const dy = arena.npc.y - t.sprite.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 22) {
          arena.npc.hp = Math.min(arena.npc.maxHp, arena.npc.hp + 2);
          arena.showFloatingText(arena.npc.x, arena.npc.y - 28, '+2', '#ff8866');
          t.sprite.destroy();
          arena.archfiendTridents.splice(i, 1);
          continue;
        }
        const returnSpeed = 420;
        t.vx = (dx / dist) * returnSpeed;
        t.vy = (dy / dist) * returnSpeed;
        t.sprite.x += t.vx * (delta / 1000);
        t.sprite.y += t.vy * (delta / 1000);
        t.sprite.setRotation(Math.atan2(t.vy, t.vx));
        // Damage player if returning trident hits
        if (arena.player.active && Phaser.Math.Distance.Between(t.sprite.x, t.sprite.y, arena.player.x, arena.player.y) < 20) {
          arena.player.takeDamage(Math.round(7 * arena.npc.outgoingDamageMult));
          arena.spawnHitFlash(arena.player.x, arena.player.y, 0xcc4422);
          arena.showFloatingText(arena.player.x, arena.player.y - 28, '🔱 TRIDENT', '#ff4422');
          t.sprite.destroy();
          arena.archfiendTridents.splice(i, 1);
        }
      } else if (!t.stuck) {
        // Flying outward
        t.sprite.x += t.vx * (delta / 1000);
        t.sprite.y += t.vy * (delta / 1000);
        // Stick to wall
        if (t.sprite.x < wb2.x + 14 || t.sprite.x > wb2.x + wb2.width - 14 ||
            t.sprite.y < wb2.y + 14 || t.sprite.y > wb2.y + wb2.height - 14) {
          t.sprite.x = Phaser.Math.Clamp(t.sprite.x, wb2.x + 14, wb2.x + wb2.width - 14);
          t.sprite.y = Phaser.Math.Clamp(t.sprite.y, wb2.y + 14, wb2.y + wb2.height - 14);
          t.stuck = true;
        }
        // Damage player on contact
        if (arena.player.active && Phaser.Math.Distance.Between(t.sprite.x, t.sprite.y, arena.player.x, arena.player.y) < 20) {
          arena.player.takeDamage(Math.round(7 * arena.npc.outgoingDamageMult));
          arena.spawnHitFlash(arena.player.x, arena.player.y, 0xcc4422);
          arena.showFloatingText(arena.player.x, arena.player.y - 28, '🔱 TRIDENT', '#ff4422');
          t.sprite.destroy();
          arena.archfiendTridents.splice(i, 1);
        }
      }
    }
    // Phase 2: fire pools around the arena
    if (arena.archfiendPhase2) {
      arena.archfiendFirePoolAccum += delta;
      // One pool every 3s living 4s means at most two burning at once — at the old
      // 1.5s/6s the floor filled up faster than it drained and phase 2 became a
      // room with no clean tiles left in it.
      if (arena.archfiendFirePoolAccum >= 3000) {
        arena.archfiendFirePoolAccum -= 3000;
        const wb3 = arena.physics.world.bounds;
        const px = Phaser.Math.Between(wb3.x + 40, wb3.x + wb3.width - 40);
        const py = Phaser.Math.Between(wb3.y + 40, wb3.y + wb3.height - 40);
        const spr = arena.add.circle(px, py, 30, 0xff4422, 0.55).setDepth(2)
          .setStrokeStyle(1, 0xff8844, 0.6);
        arena.tweens.add({ targets: spr, fillAlpha: 0.3, yoyo: true, repeat: -1, duration: 800 });
        arena.puddles.push({ sprite: spr, expiresAt: time + 4000, x: px, y: py, radius: 30, tickAccum: 0, owner: 'npc', kind: 'lava' });
      }
    }
  }

  // ── Summoner boss mutation ────────────────────────────────────────
  // The horde is real invasion husks registered in `enemies`, so every player
  // damage path reaches it for free — SummonerKit owns all of it.
  if (arena.mutations.has('summoner')) arena.summonerKit.update(time, delta);

  // ── Nuclear mutation ─────────────────────────────────────────────
  if (arena.mutations.has('nuclear') && !arena.nuclearDetonated && arena.nuclearText && arena.npc.active) {
    arena.nuclearText.setPosition(arena.npc.x, arena.npc.y - 40);
    const elapsed = time - arena.nuclearStartedAt;
    const remainMs = Math.max(0, arena.nuclearDurationMs - elapsed);
    const secs = Math.ceil(remainMs / 1000);
    arena.nuclearText.setText(`☢ ${secs}`);
    if (remainMs <= 5000) arena.nuclearText.setColor('#ff3333');
    else if (remainMs <= 15000) arena.nuclearText.setColor('#ffcc33');
    else arena.nuclearText.setColor('#ffaa00');
    if (remainMs <= 0) {
      arena.nuclearDetonated = true;
      arena.nuclearText.setText('');
      const blast = arena.add.circle(arena.npc.x, arena.npc.y, 40, 0xffffff, 0.9).setDepth(30);
      arena.tweens.add({ targets: blast, scale: 30, alpha: 0, duration: 700, onComplete: () => blast.destroy() });
      arena.cameras.main.flash(400, 255, 240, 200);
      arena.cameras.main.shake(400, 0.02);
      arena.showFloatingText(arena.npc.x, arena.npc.y - 60, '☢️ MELTDOWN', '#ffffff');
      arena.player.applySelfDamage(99999);
    }
  }

  // ── Amber mutation ───────────────────────────────────────────────
  if (arena.mutations.has('amber')) {
    // Dino movement + NPC position pin
    if (arena.amberDino && arena.npc.active) {
      const dino = arena.amberDino;
      const starred = arena.starredMutations.has('amber');
      const dx = arena.player.x - dino.sprite.x;
      const dy = arena.player.y - dino.sprite.y;
      const dist = Math.hypot(dx, dy) || 1;
      dino.sprite.x += (dx / dist) * dino.speed * (delta / 1000);
      dino.sprite.y += (dy / dist) * dino.speed * (delta / 1000);
      const wb = arena.physics.world.bounds;
      dino.sprite.x = Phaser.Math.Clamp(dino.sprite.x, wb.x + 22, wb.x + wb.width - 22);
      dino.sprite.y = Phaser.Math.Clamp(dino.sprite.y, wb.y + 22, wb.y + wb.height - 22);
      (arena.npc.body as Phaser.Physics.Arcade.Body).reset(dino.sprite.x, dino.sprite.y - 14);
      arena.amberMountRing!.setPosition(arena.npc.x, arena.npc.y);
      dino.hpBg.setPosition(dino.sprite.x, dino.sprite.y + 26);
      dino.hpBar.setPosition(dino.sprite.x - 22, dino.sprite.y + 26);
      dino.hpLabel.setPosition(dino.sprite.x, dino.sprite.y + 36)
        .setText(`${Math.max(0, Math.round(dino.hp))}`);
      arena.amberAttackAccum += delta;
      if (arena.amberAttackAccum >= 1800 && dist < 48 && arena.player.active) {
        arena.amberAttackAccum = 0;
        arena.executeAmberAttack(time, starred);
      }
      // Breath visual and tick
      if (arena.amberBreathActive) {
        if (time < arena.amberBreathEndAt) {
          if (!arena.amberBreathGfx) arena.amberBreathGfx = arena.add.graphics().setDepth(9);
          const aimDx = arena.player.x - dino.sprite.x;
          const aimDy = arena.player.y - dino.sprite.y;
          const aimAngle = Math.atan2(aimDy, aimDx);
          const half = Phaser.Math.DegToRad(28);
          arena.amberBreathGfx.clear();
          arena.amberBreathGfx.fillStyle(0xff6600, 0.35);
          arena.amberBreathGfx.beginPath();
          arena.amberBreathGfx.moveTo(dino.sprite.x, dino.sprite.y);
          arena.amberBreathGfx.arc(dino.sprite.x, dino.sprite.y, 110, aimAngle - half, aimAngle + half, false);
          arena.amberBreathGfx.closePath();
          arena.amberBreathGfx.fillPath();
          arena.amberBreathTickAccum += delta;
          if (arena.amberBreathTickAccum >= 200) {
            arena.amberBreathTickAccum -= 200;
            const pAngle = Math.atan2(arena.player.y - dino.sprite.y, arena.player.x - dino.sprite.x);
            const angleDiff = Phaser.Math.Angle.Wrap(pAngle - aimAngle);
            if (Math.abs(angleDiff) <= half && dist < 110 && arena.player.active) {
              arena.player.applySelfDamage(4);
              arena.spawnHitFlash(arena.player.x, arena.player.y, 0xff6600);
              if (arena.playerBurningUntil < time + 3000) {
                arena.playerBurningUntil = time + 3000;
              }
            }
          }
        } else {
          arena.amberBreathActive = false;
          if (arena.amberBreathGfx) arena.amberBreathGfx.clear();
        }
      }
    } else {
      // Dino gone — clear breath gfx
      if (arena.amberBreathGfx) arena.amberBreathGfx.clear();
    }
    // Claw slow stacks (apply regardless of dino state)
    arena.amberSlowStacks = arena.amberSlowStacks.filter((t) => t > time);
    if (arena.amberSlowStacks.length > 0) {
      arena.playerSpeedMult *= Math.pow(0.9, arena.amberSlowStacks.length);
    }
    // Bleed DOT tick (applies regardless of dino state)
    if (arena.amberPlayerBleedUntil > time && arena.player.active) {
      arena.amberPlayerBleedTickAccum += delta;
      if (arena.amberPlayerBleedTickAccum >= 500) {
        arena.amberPlayerBleedTickAccum -= 500;
        arena.player.applySelfDamage(3);
        arena.spawnHitFlash(arena.player.x, arena.player.y, 0xcc0000);
      }
    } else {
      arena.amberPlayerBleedTickAccum = 0;
    }
  }

  // ── Apprehension boss mutation ───────────────────────────────────
  if (arena.mutations.has('apprehension') && arena.npc.active) {
    arena.updateApprehensionFog();
    // Phase 2 latch
    if (!arena.apprehensionPhase2 && arena.npc.hp <= arena.npc.maxHp * 0.5) {
      arena.apprehensionPhase2 = true;
      for (const w of arena.apprehensionMazeWalls) w.rect.destroy();
      arena.apprehensionMazeWalls = [];
      arena.npc.setTint(0x111111);
      arena.apprehensionEyeSprite = arena.add.circle(arena.npc.x, arena.npc.y, 7, 0xffffff, 1).setDepth(11);
      // Triple speed on something you can only hurt while it is lit was unplayable —
      // it crossed the arena faster than the flashlight could follow it.
      arena.npc.speed = Math.round(arena.npc.speed * 1.7);
      arena.npc.outgoingDamageMult *= 1.2;
      arena.apprehensionNextTeleportAt = time + 7000;
      arena.showFloatingText(arena.npc.x, arena.npc.y - 44, '👁️ AWAKENED', '#ff5577');
      arena.cameras.main.shake(300, 0.015);
      arena.npc.cooldownMult = 1;
    }
    // Phase 1: restrict NPC to near-player + LOS attacks only
    if (!arena.apprehensionPhase2) {
      const distToPlayer = Phaser.Math.Distance.Between(
        arena.npc.x, arena.npc.y, arena.player.x, arena.player.y,
      );
      const losClear = !arena.apprehensionLosBlocked(
        arena.npc.x, arena.npc.y, arena.player.x, arena.player.y,
      );
      if (distToPlayer < 200 && losClear) arena.npc.cooldownMult = 1;
      else arena.npc.cooldownMult = 999;
      // Maze wall push-out and projectile blocking (phase 1 only)
      const allProjApp = arena.projectiles.getChildren() as Projectile[];
      for (const mw of arena.apprehensionMazeWalls) {
        // Block all projectiles (both sides)
        for (const proj of allProjApp) {
          if (!proj.active) continue;
          if (Math.abs(proj.x - mw.x) <= mw.w / 2 && Math.abs(proj.y - mw.y) <= mw.h / 2) {
            proj.setActive(false).setVisible(false);
            (proj.body as Phaser.Physics.Arcade.Body).stop();
          }
        }
        // Push both fighters out of walls
        arena.pushFighterOutOfRect(arena.player.body as Phaser.Physics.Arcade.Body, mw.x, mw.y, mw.w, mw.h);
        arena.pushFighterOutOfRect(arena.npc.body as Phaser.Physics.Arcade.Body, mw.x, mw.y, mw.w, mw.h);
      }
    }
    // Phase 2: check flashlight + eye sprite + border teleport
    if (arena.apprehensionPhase2) {
      arena.apprehensionNpcLitByFlashlight = arena.isInPlayerFlashlightCone(arena.npc.x, arena.npc.y);
      if (arena.apprehensionEyeSprite) {
        arena.apprehensionEyeSprite.setPosition(arena.npc.x, arena.npc.y);
      }
      if (time >= arena.apprehensionNextTeleportAt) {
        arena.apprehensionNextTeleportAt = time + 7000;
        arena.doApprehensionBorderTeleport();
      }
    }
  }

  // Wither: tick DOT proportional to stacks
  if (arena.mutations.has('wither') && arena.playerWitherStacks > 0 && arena.player.active) {
    if (!arena.playerWitherAura) {
      arena.playerWitherAura = arena.add.circle(arena.player.x, arena.player.y, 28, 0x44bb22, 0.25).setDepth(7);
    }
    arena.playerWitherAura.setPosition(arena.player.x, arena.player.y);
    arena.playerWitherTickAccum += delta;
    const interval = arena.starredMutations.has('wither') ? 1000 : 2000;
    if (arena.playerWitherTickAccum >= interval) {
      arena.playerWitherTickAccum -= interval;
      arena.witherTickInProgress = true;
      arena.player.applySelfDamage(arena.playerWitherStacks);
      arena.witherTickInProgress = false;
      arena.spawnHitFlash(arena.player.x, arena.player.y, 0x44bb22);
      arena.spawnDamageNumber(arena.player.x, arena.player.y - 20, arena.playerWitherStacks);
    }
  } else if (arena.playerWitherAura && arena.playerWitherStacks === 0) {
    arena.playerWitherAura.destroy();
    arena.playerWitherAura = null;
  }

  // Honor: update tally HUD positions + starred parry check
  if (arena.mutations.has('honor')) {
    arena.updateHonorTallyPositions();
    if (arena.starredMutations.has('honor') && arena.npc.active) {
      arena.checkHonorParry(time);
    }
  }

  // Golf: update ball physics + player projectile kicks + enemy collision
  if (arena.mutations.has('golf') && arena.golfBall) {
    arena.updateGolfBall(time, delta);
  }
}
