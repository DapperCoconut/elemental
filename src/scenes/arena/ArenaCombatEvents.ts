// Match-start combat wiring: the projectile-vs-fighter overlaps and the defeat/damage event
// listeners every mode shares, split out of ArenaScene.create().

import Phaser from 'phaser';
import { Fighter } from '../../entities/Fighter';
import { Husk } from '../../invasion/Husk';
import { InvasionKit } from '../../invasion/InvasionKit';
import { InvasionCoopKit } from '../../invasion/InvasionCoopKit';
import { isPledgeFight } from '../../data/FightFormats';
import { findElementDef } from '../../data/ElementRoster';
import { Projectile } from '../../combat/Projectile';
import { Element } from '../../elements/Element';
import { isStrikeTarget, strikeTargetHit } from '../../boss/framework/StrikeTargets';
import { BodySection } from '../../entities/BodySection';
import { AirKit } from '../../elements/kits/AirKit';
import { TimeKit } from '../../elements/kits/TimeKit';
import * as PlayerData from '../../data/PlayerData';
import { DUMMY_COMBO_WINDOW_MS } from './arenaConstants';
import type { ArenaScene } from '../ArenaScene';

export function wireCombatEvents(arena: ArenaScene): void {
  // ── Unified player-projectile vs enemy overlap ─────────────────
  arena.physics.add.overlap(
    arena.projectiles,
    arena.enemyGroup,
    (a, b) => {
      // `a` is always the this.projectiles member and `b` the enemyGroup member —
      // Phaser's overlap(group1, group2, cb) always calls back as (group1Member, group2Member).
      // (Projectiles obtained via group.get() are plain ArcadeSprites, not `instanceof Projectile`,
      // so an instanceof-based swap here would silently misidentify proj/target and eat the hit.)
      const proj = a as Projectile;
      const target = b as Fighter;
      if (!proj.active || !target.active || target.hp <= 0) return;
      if (arena.kits.blocksProjectile(proj)) return;
      if (isStrikeTarget(target)) {
        // A lever, prism or pylon an Isles rule put on the floor: it reports the blow and
        // never takes damage. Either side's shots count.
        if (strikeTargetHit(target, proj, proj.isFromPlayer ? 'player' : 'npc')) {
          proj.setActive(false).setVisible(false);
          (proj.body as Phaser.Physics.Arcade.Body).stop();
        }
        return;
      }
      if (!proj.isFromPlayer) {
        // An npc-owned shot normally only ever looks for the player. On a map
        // that puts a third party on the field, it can also hit that — which
        // is what lets a bot earn its own runic charge in the Graveyard.
        if (!arena.secretMapKit.ownsBody(target)) return;
        if (target.projectilePhase) return;
        target.lastDamageOwner = 'npc';
        target.takeDamage(proj.damage);
        arena.spawnHitFlash(proj.x, proj.y, 0xff6655);
        arena.spawnDamageNumber(proj.x, proj.y - 20, proj.damage);
        proj.setActive(false).setVisible(false);
        (proj.body as Phaser.Physics.Arcade.Body).stop();
        return;
      }
      // Illusion Dance: shots go straight through. Deliberately before every on-hit rider
      // below, so a phased hit applies nothing at all rather than landing its side effects.
      if (target.projectilePhase) return;
      if (target instanceof Husk) {
        // A possessing demon is untouchable — shots pass straight through it.
        if (target.possessing) return;
        // Mansion invasion: a husk gnawing on another room is out of sight
        // and out of reach — shots only land in the room you're standing in.
        if (arena.isInvasion && !arena.invasionKit.isHuskTargetable(target)) return;
        if (target.netGhost) {
          // Co-op guest: replicas never simulate — report damage/statuses to the host.
          arena.invasionKit.onProjectileHitHusk(proj, target);
        } else {
          // Solo / co-op host: full on-hit pipeline, same as hitting the 1v1 npc.
          arena.applyProjectileToEnemy(proj, target);
        }
      } else if (arena.bossKit?.ownsEnemy(target) || arena.realityBossKit?.ownsEnemy(target)) {
        // Boss-owned hitboxes (the King's destructible dark orbs, Chaos in
        // Reality's split phase). Without this the fall-through below would
        // send the shot into the boss instead.
        arena.applyProjectileToEnemy(proj, target);
      } else if (arena.duoKit.owns(target) || arena.secretMapKit.ownsBody(target) || arena.emotionKit.ownsBody(target)) {
        // Duo's second opponent and the Graveyard's risen have bodies of their
        // own. Without this they would fall through to the `this.npc` route
        // below and quietly damage the front bot instead of themselves.
        arena.applyProjectileToEnemy(proj, target);
      } else if (target instanceof BodySection) {
        // A lobe of the npc's own body (String's abdomen): hit as itself, so a shot that
        // passes through bodies bills each one, and the section multiplies what it forwards.
        arena.applyProjectileToEnemy(proj, target);
      } else if (arena.clotTree && target === arena.clotTree.hitbox) {
        if (!proj.isHeal) {
          target.setIncomingCritContext(arena.player.critChance, arena.player.critMult);
          target.takeDamage(Math.round(proj.damage * arena.player.cardOutgoingDamageMult));
          proj.setActive(false).setVisible(false);
          (proj.body as Phaser.Physics.Arcade.Body).stop();
        }
      } else {
        if (arena.growthKit.trySporeBlock('npc', proj)) return;
        // Note: deliberately this.npc, not `target` — preserves the original
        // routing where any non-husk, non-clot overlap applied to the npc.
        arena.applyProjectileToEnemy(proj, arena.npc);
      }
    },
    undefined,
    arena,
  );

  // `partMult` — the shot landed on one of the player's extra bodies (String's abdomen) rather
  // than on the player: same hit, same riders, multiplied by what that section takes.
  const npcShotHitsPlayer = (proj: Projectile, partMult = 1): void => {
      if (!proj.active || proj.isFromPlayer) return;
      if (arena.kits.blocksProjectile(proj)) return;
      // Illusion Dance — see the twin check in the enemy overlap above.
      if (arena.player.projectilePhase) return;
      // Invasion co-op: every npc-owned projectile here came out of an ally's
      // replayed cast (husks fire their own shots, not Projectiles). Ignoring it
      // whole stops the on-hit riders — burns, poisons, frost, stuns — as well as
      // the damage, which the block in Fighter.takeDamage alone wouldn't.
      if (arena.player.allyDamageBlocked) return;
      if (proj.hitOverride?.(arena.player)) return;
      if (arena.growthKit.trySporeBlock('player', proj)) return;
      // Time lasso orb (NPC fires): route to TimeKit
      if (proj.texture.key === 'proj-time-lasso-orb') {
        arena.timeKit.onLassoHitPlayer(proj);
        return;
      }
      // Diamond Shard (crystal kite) that rebounded off a moving mirror: pierces enemies
      if (proj.texture.key === 'proj-crystal-kite' && (proj as any).kitePierce) {
        arena.crystalKit.onKiteHitEnemy(proj, arena.player);
        return; // proj NOT deactivated — keeps flying through
      }
      // E+ shadow consume: immune to damage while consuming
      if (arena.playerIs('shadow') && arena.shadowKit.isConsumeActive()) {
        proj.setActive(false).setVisible(false);
        (proj.body as Phaser.Physics.Arcade.Body).stop();
        return;
      }
      // Air's stealth dodge is not checked here: it is installed as the fighter's damage
      // absorber by AirKit, so it covers area and tick damage too rather than projectiles
      // alone. A dodged projectile is stopped below when takeDamage reports nothing landed.
      // Gravity Mastery — Gravity Aura: 20% chance to catch the projectile instead of taking the hit.
      if (arena.playerIs('gravity') && arena.gravityKit.tryCatchProjectile(proj)) {
        return;
      }
      // Fighter.dodgeChance roll (stacks from Light upgrades and other sources)
      if (arena.player.rollDodge()) {
        arena.spawnDamageNumber(arena.player.x, arena.player.y - 34, -1); // DODGED
        proj.setActive(false).setVisible(false);
        (proj.body as Phaser.Physics.Arcade.Body).stop();
        return;
      }
      // Illusion Click+ — see the twin check in the enemy overlap above, dodge roll included.
      if (proj.texture.key === 'proj-illusion-crack' && arena.illusionKit.onCrackShotHit(proj, arena.player)) {
        return; // proj NOT deactivated — keeps flying through
      }
      // Ruin Click+: see the twin check in applyProjectileToEnemy.
      if (proj.ruinRusted && arena.ruinKit.applyRustedHit(proj, arena.player)) return;
      // Apply attacker's crit context before damage
      arena.player.setIncomingCritContext(arena.npc.critChance, arena.npc.critMult);
      let _playerDmg = Math.round(proj.damage * arena.npc.outgoingDamageMult * partMult);
      // Paint's Still Life F+: a shot landing on a painted-red part of you hits harder.
      if (arena.player.paintZoneMult) _playerDmg = Math.round(_playerDmg * arena.player.paintZoneMult(proj.x, proj.y));
      // Phantom: back-hit multiplier (2× base, 3× starred)
      if (arena.mutations.has('phantom')) {
        const ptr = arena.input.activePointer;
        const facingAngle = Math.atan2(ptr.worldY - arena.player.y, ptr.worldX - arena.player.x);
        const npcAngle = Math.atan2(arena.npc.y - arena.player.y, arena.npc.x - arena.player.x);
        const angDiff = Math.abs(Phaser.Math.Angle.ShortestBetween(
          Phaser.Math.RadToDeg(npcAngle), Phaser.Math.RadToDeg(facingAngle),
        ));
        if (angDiff > 90) {
          const mult = arena.starredMutations.has('phantom') ? 3 : 2;
          _playerDmg = Math.round(_playerDmg * mult);
          arena.showFloatingText(arena.player.x, arena.player.y - 38, `👻 BACK HIT ×${mult}`, '#ccccff');
        }
      }
      // Water: the opponent's dehydration (Siphon / Dehydration upgrade) amplifies the hit online.
      if (arena.npcElement.id === 'water') {
        _playerDmg = Math.round(_playerDmg * arena.waterKit.computeOutgoingMultiplier(arena.player, 'npc'));
      }
      // An opponent's Blaze fireball: bonus on a burning target, molten fire with their Click+.
      if (proj.texture.key === 'proj-fire' && (proj as Projectile & { fireBlaze?: boolean }).fireBlaze) {
        _playerDmg = arena.fireKit.onFireballHit(proj, arena.player, _playerDmg, arena.hasNpcUpgrade('click'));
      }
      arena.player.takeDamage(_playerDmg);
      arena.spawnHitFlash(proj.x, proj.y, 0x00aaff);
      // An opponent's Water Cut: Splashy's splash and Poseidon's shove.
      if (proj.texture.key === 'proj-water' && arena.npcElement.id === 'water') arena.waterKit.onWaterCutHit(arena.player, 'npc', proj);
      // Fate Infect: applies the poison DOT on top of the direct hit above
      if ((proj as any).fateInfectDps) {
        arena.fateKit.applyPoison(arena.player, (proj as any).fateInfectDps, arena.time.now, (proj as any).fateInfectDurMs ?? 3000);
      }
      // Honor parry: if this was a parried player projectile, force-tally
      arena.applyHonorParriedHit(proj);
      // Molten★: 20% chance to apply Fire DOT on hit
      if (arena.mutations.has('molten') && arena.starredMutations.has('molten') && Math.random() < 0.20) {
        arena.playerBurningUntil = Math.max(arena.playerBurningUntil, arena.time.now + 3000);
      }
      // Ice spike: frost stacks + unfreeze bonus
      if (proj.texture.key === 'proj-ice') {
        arena.iceKit.onIceSpikeHitPlayer(arena.time.now);
      }
      // Venom: a Shed Skin dart lays toxin; an Inject shot lays toxin, its poison and a puddle.
      if (proj.texture.key === 'proj-acid-whip') arena.slimeKit.onWhipHit(arena.player, proj);
      if (proj.texture.key === 'proj-venom-blob') {
        arena.slimeKit.onInjectHit(arena.player, proj);
      }
      // Gunpowder Corruption perk: an npc musket ball leaves rot in the player
      if ((proj as any).isMusketShot && arena.npcElementId === 'gunpowder') {
        arena.gunpowderKit.onNpcMusketHitPlayer(arena.player);
      }
      proj.setActive(false).setVisible(false);
      (proj.body as Phaser.Physics.Arcade.Body).stop();
  };
  // Unlike the group-vs-group overlaps, Phaser's dispatcher swaps argument order when one side
  // is a single body instead of a group: since `this.player` is a lone sprite it internally
  // calls collideSpriteVsGroup(this.player, this.projectiles, ...), so the callback always
  // receives (this.player, projectileMember) — `b` is the projectile here.
  arena.physics.add.overlap(arena.projectiles, arena.player, (_a, b) => npcShotHitsPlayer(b as Projectile));
  arena.physics.add.overlap(arena.projectiles, arena.playerParts, (a, b) => {
    const part = b as BodySection;
    if (part.active && part.hp > 0) npcShotHitsPlayer(a as Projectile, part.damageMult);
  });

  // ── Defeat + damage events ────────────────────────────────────
  arena.player.once('defeated', () => {
    // Reality's mirror: every real loss is filed under the element that dealt
    // it. Only roster elements count — husk waves, kings and dungeon hazards
    // have no one element to blame (`findElementDef` is the roster test).
    if (!arena.isInvasion && !arena.isBossFight && !arena.reality
        && findElementDef(arena.npcSelectedElementId)) {
      PlayerData.recordDeathToElement(arena.npcSelectedElementId);
    }
    // Invasion co-op: dying doesn't end the run — InvasionCoopKit handles downed/revive.
    if (arena.isInvasion && arena.isOnline) return;
    // City invasion: the bots (or the plinth) pick you back up; only the All-Element can lose the run.
    if (arena.isInvasion && arena.invasionKit.isCity) return;
    // Reality: trials restart at the first room; the chapel burns an element
    // and re-picks — unless the kit owns this death (the scripted opening).
    if (arena.reality) {
      if (arena.reality.kind === 'trials') {
        arena.realityTrialsFailed();
      } else {
        if (arena.realityBossKit?.interceptPlayerDeath()) return;
        arena.realityTagSwapOut(true);
      }
      return;
    }
    // The King is a tag team too, but it is not a campaign fight — it is
    // loaded out at the door, so it goes back there rather than to the
    // campaign's element picker.
    if (arena.isBossFight && isPledgeFight(arena.tagTeam)) {
      arena.bossTagSwapOut();
      return;
    }
    // Tag-team: falling burns this element and offers a fresh one. The
    // opponent keeps every scratch it took.
    if (arena.tagTeam && arena.campaign) {
      arena.tagTeamSwapOut();
      return;
    }
    // Secret Tag Team: the bench was picked up front, so there is nobody to
    // ask — the next element simply walks on.
    if (arena.secretTag) {
      arena.secretTagSwapIn();
      return;
    }
    arena.endGame(false);
  });

  // Electricity: gain kinetic power on any damage; overcharge/auto-restart prevents death
  arena.player.on('damaged', (amount: number) => {
    if (!arena.playerIs('electricity') || amount <= 0) return;
    arena.electricityKit.onDamageReceived(amount, arena.time.now);
  });
  // Time: accrue bounty when player takes damage (NPC is the time element)
  arena.player.on('damaged', (amount: number) => {
    if (amount <= 0) return;
    arena.timeKit.onDamageReceived('player', amount);
  });
  // Time: accrue bounty when NPC takes damage (player is the time element)
  arena.npc.on('damaged', (amount: number) => {
    if (amount <= 0) return;
    arena.timeKit.onDamageReceived('npc', amount);
  });

  // Practice range: the five-second tally. Reading the `damaged` event rather
  // than `onDamaged` on purpose — that callback already belongs to other
  // systems, and a combo counter has no business evicting one.
  if (arena.dummyPractice) {
    arena.npc.on('damaged', (amount: number) => {
      if (amount <= 0) return;
      // The first hit of a window starts its clock, so a tally always measures
      // five seconds of *fighting* rather than five seconds of standing still.
      if (arena.dummyComboDamage === 0) arena.dummyComboResetAt = arena.time.now + DUMMY_COMBO_WINDOW_MS;
      arena.dummyComboDamage += amount;
    });
  }

  // Wither + Honor: react to player taking damage from enemy
  arena.player.on('damaged', (amount: number) => {
    if (amount <= 0) return;
    if (arena.mutations.has('wither') && !arena.witherTickInProgress) {
      arena.playerWitherStacks += 1;
      arena.showFloatingText(arena.player.x, arena.player.y - 30, `Wither x${arena.playerWitherStacks}`, '#88ee44');
    }
    if (arena.mutations.has('honor') && !arena.witherTickInProgress && arena.time.now >= arena.honorNpcCdUntil) {
      arena.addHonorTally('npc');
      arena.honorNpcCdUntil = arena.time.now + 2000;
    }
  });
  // Honor: react to NPC taking damage from player
  arena.npc.on('damaged', (amount: number) => {
    if (amount <= 0) return;
    if (arena.mutations.has('honor') && arena.time.now >= arena.honorPlayerCdUntil) {
      arena.addHonorTally('player');
      arena.honorPlayerCdUntil = arena.time.now + 2000;
    }
  });

  // Card — Thorns: reflect fraction of damage taken back to enemy
  arena.player.on('damaged', (amount: number) => {
    if (amount <= 0 || arena.player.reflectFraction <= 0) return;
    if (!arena.npc.active || arena.npc.hp <= 0) return;
    const reflected = Math.max(1, Math.round(amount * arena.player.reflectFraction));
    arena.npc.takeDamage(reflected);
    arena.showFloatingText(arena.npc.x, arena.npc.y - 20, `🌵 ${reflected}`, '#88cc44');
  });
  // Card — Cripple: slow NPC for 2s on any hit dealt by player
  arena.npc.on('damaged', (amount: number) => {
    if (amount <= 0 || !arena.cardCrippleActive) return;
    arena.cardCrippleSlowUntil = arena.time.now + 2000;
  });

  // Subterfuge Mastery — Smoke Break: every hit taken burns a second off the cigarette
  arena.player.on('damaged', (amount: number) => {
    arena.subterfugeKit.onDamageReceived('player', amount);
  });
  arena.npc.on('damaged', (amount: number) => {
    arena.subterfugeKit.onDamageReceived('npc', amount);
  });

  // Plasma Mastery — Unstable Orbital: damage dealt shoves the caster's orbital back out.
  // A hit landing on the NPC is damage the player dealt, and vice versa.
  arena.npc.on('damaged', (amount: number) => {
    if (arena.npc.damageWasSelfInflicted) return;
    arena.plasmaKit.onDamageDealt('player', amount);
  });
  arena.player.on('damaged', (amount: number) => {
    if (arena.player.damageWasSelfInflicted) return;
    arena.plasmaKit.onDamageDealt('npc', amount);
  });

  // Metal: passive blood puddle every 50 damage dealt
  arena.npc.on('damaged', (amount: number) => {
    if (!arena.playerIs('metal') || amount <= 0) return;
    arena.metalKit.onDamageDealt('player', amount);
  });
  arena.player.on('damaged', (amount: number) => {
    if (arena.npcElement.id !== 'metal' || amount <= 0) return;
    arena.metalKit.onDamageDealt('npc', amount);
  });

  // Reality decides for itself what an npc death means: the trials' fifth
  // room opens its door, and a chapel body down is a phase, not the fight.
  // `.on`, not `.once` — `defeated` fires on every hit at 0 HP and the boss
  // body dies once per phase; the kit is idempotent about both.
  if (arena.reality) {
    arena.npc.on('defeated', () => {
      if (arena.reality!.kind === 'trials') arena.realityDungeonKit?.onDuelWon();
      else arena.realityBossKit?.onBodyDefeated();
    });
  }

  // Invasion husks manage their own defeat handlers in the InvasionKit; skip here.
  // Bosses also skip it — their first "death" is only the end of a phase, so
  // the boss kit decides when the fight is actually over (bossVictory()).
  if (!arena.isInvasion && !arena.isBossFight && !arena.worldBossId && !arena.reality) {
    arena.npc.once('defeated', () => {
      // Tag-team: this was one head of the hydra, not the bout.
      if (arena.tagTeam && arena.tagTeam.index + 1 < arena.tagTeam.enemies.length) {
        arena.tagTeamNextEnemy();
        return;
      }
      // Secret Tag Team: same idea, its own chain — see `secretTagNextEnemy`.
      if (arena.secretTag && arena.secretTag.enemyIndex + 1 < arena.secretTag.enemies.length) {
        arena.secretTagNextEnemy();
        return;
      }
      // Duo: the other one is still standing, so this is not the bout either.
      if (arena.duoKit.isActive) {
        arena.showFloatingText(arena.npc.x, arena.npc.y - 50, '☠ ONE DOWN', '#ffd27a');
        return;
      }
      arena.endGame(true);
    });
  }
  arena.npc.once('defeated', () => { arena.waterKit.onFighterDefeated(arena.npc); });

}
