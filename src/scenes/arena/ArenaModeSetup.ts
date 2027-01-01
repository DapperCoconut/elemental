// Match-start setup of the mode kits — Invasion, Venom the boss, World Sovereigns, Reality,
// and the standing arena rules (campaign formats, gimmicks, secret modes) — split out of create().

import Phaser from 'phaser';
import type { WoodKit } from '../../elements/kits/WoodKit';
import { Fighter } from '../../entities/Fighter';
import { Husk } from '../../invasion/Husk';
import { InvasionKit, InvasionArenaApi, getInvasionDifficulty } from '../../invasion/InvasionKit';
import { InvasionCoopKit, InvasionCoopArenaApi } from '../../invasion/InvasionCoopKit';
import { makeSecretBoss } from '../../boss/secret/SecretBoss';
import { VenomKit, type VenomArenaApi } from '../../boss/venom/VenomKit';
import { WorldBossKit, WorldBossArenaApi } from '../../boss/framework/WorldBossKit';
import { getWorldBossDef } from '../../boss/bosses';
import { IslesFightKit } from '../../isles/fight/IslesFightKit';
import { SecretMapKit, SecretMapArenaApi } from '../../elements/kits/SecretMapKit';
import { DuoKit, DuoArenaApi } from '../../elements/kits/DuoKit';
import { PairKit } from '../../elements/kits/PairKit';
import { isPledgeFight } from '../../data/FightFormats';
import { RealityDungeonKit, RealityDungeonArenaApi } from '../../reality/RealityDungeonKit';
import { RealityBossKit, RealityBossArenaApi } from '../../reality/RealityBossKit';
import { Net } from '../../network/NetworkManager';
import { waterElement } from '../../elements/water';
import { shotsNear } from '../../combat/ShotHandles';
import { HubArenaKit } from '../../hub/HubArenaKit';
import { LegendsKit } from '../../legends/LegendsKit';
import { GuideKit } from '../../guide/GuideKit';
import { AnomalyKit } from '../../elements/kits/AnomalyKit';
// Registers the sky's own boss with the resolver.
import '../../legends/Zodiac';
import { ELEMENT_MAP } from '../../elements/ElementRegistry';
import { replayNpcMastery } from '../arena/NpcMasteryReplay';
import { ELEMENT_TEXTURES } from './arenaConstants';
import type { DifficultyConfig, NpcOpponent } from '../../entities/NpcOpponent';
import type { ArenaScene, ArenaSceneData } from '../ArenaScene';

export function setUpModeKits(arena: ArenaScene, data: ArenaSceneData, difficultyConfig: DifficultyConfig, W: number, cy: number): void {
  // ── Invasion mode setup ────────────────────────────────────────
  if (arena.isInvasion) {
    const invasionDifficulty = getInvasionDifficulty(data.invasionDifficulty);

    // InvasionKit itself is cheap to construct (no side effects until
    // reset()/update() run), so it's always built — an invasion co-op guest
    // never resets/updates it, but still needs it for onProjectileHitHusk().
    if (!arena.invasionKit) {
      const invasionApi: InvasionArenaApi = {
        get scene() { return arena as Phaser.Scene; },
        get player() { return arena.player; },
        get enemies() { return arena.enemies; },
        addEnemy: (h) => { arena.enemies.push(h); arena.enemyGroup.add(h, true); },
        removeEnemy: (h) => {
          arena.enemies = arena.enemies.filter((e) => e !== h);
          arena.enemyGroup.remove(h, false, false);
        },
        showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
        spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
        spawnDamageNumber: (x, y, a) => arena.spawnDamageNumber(x, y, a),
        endRun: () => { if (arena.isOnline) arena.invasionCoopKit?.leaveRun(); else arena.endGame(false); },
        plantTargets: () => arena.lifeKit.getPlantTargets('player'),
        hasUpgrade: (slot) => arena.hasUpgrade(slot),
        get elementId() { return arena.elementId; },
        unlockAchievement: (id) => arena.unlockAchievement(id),
        addFrostStackTo: (t) => arena.iceKit.addFrostStackTo(t),
        applyBleedVisual: (t) => arena.applyBleedVisualTo(t),
        isSilencePlayerHidden: () => false,
        silenceStalkerHunt: () => false,
        tryHitSilenceStalker: () => false,
        huskTargetsView: (list, husk) => arena.emotionKit.huskDespairView(husk) ?? arena.slimeKit.huskTargetsView(arena.radiationKit.huskTargetsView(arena.illusionKit.huskTargetsView(list))),
        absorbDecoyHit: (t, amount) => arena.illusionKit.absorbDecoyHit(t, amount)
          || arena.radiationKit.absorbDecoyHit(t, amount) || arena.slimeKit.absorbDecoyHit(t),
        tryHitIllusionClone: (x, y, r, damage) => arena.illusionKit.tryHitClone(x, y, r, damage),
        notifyHuskDefeated: (h) => { if (arena.playerIs('soul')) arena.soulKit.onRealHuskKilled(h); },
        aim: () => {
          // Myth's Final Destiny aims down the first-person facing; the cursor is captured.
          const fps = arena.mythKit?.netAim();
          if (fps) return fps;
          const p = arena.input.activePointer;
          return { x: p.worldX, y: p.worldY };
        },
        get cityLoadout() { return arena.cityRun ? arena.cityLoadout() : null; },
        latchPointer: () => {
          arena.pointerInputLatched = true;
          arena.input.once('pointerup', () => { arena.pointerInputLatched = false; });
        },
        get projectiles() { return arena.projectiles; },
      };
      arena.invasionKit = new InvasionKit(invasionApi);
    }

    if (arena.isOnline) {
      // Co-op: the ally replica lives in the 1v1 `npc` slot (parked in solo
      // invasion), kept active here and driven by InvasionCoopKit.
      if (!arena.invasionCoopKit) {
        const coopApi: InvasionCoopArenaApi = {
          get scene() { return arena as Phaser.Scene; },
          get player() { return arena.player; },
          get npc() { return arena.npc; },
          get enemies() { return arena.enemies; },
          get invasionKit() { return arena.invasionKit; },
          addEnemy: (h) => { arena.enemies.push(h); arena.enemyGroup.add(h, true); },
          removeEnemy: (h) => {
            arena.enemies = arena.enemies.filter((e) => e !== h);
            arena.enemyGroup.remove(h, false, false);
          },
          buildNpcContext: (tx, ty) => arena.buildNpcContext(tx, ty),
          aim: () => {
            const p = arena.input.activePointer;
            return { x: p.worldX, y: p.worldY };
          },
          spawnDamageNumber: (x, y, a) => arena.spawnDamageNumber(x, y, a),
          showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
          spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
          endCoopRun: (waves, shards, journey) => arena.endCoopRun(waves, shards, journey),
          get cityLoadout() { return arena.cityRun ? arena.cityLoadout() : null; },
          onWoodGift: (g) => (arena.kits.get('gluttony') as WoodKit | undefined)?.receiveGift(g),
          replayNpcMastery: (enhId, tx, ty) => arena.replayNpcMastery(enhId, tx, ty),
          latchPointer: () => {
            arena.pointerInputLatched = true;
            arena.input.once('pointerup', () => { arena.pointerInputLatched = false; });
          },
        };
        arena.invasionCoopKit = new InvasionCoopKit(coopApi);
      }
      arena.invasionCoopKit.reset(Net.isHost, invasionDifficulty,
        arena.cityRun ? { partySize: data.invasionParty ?? 2 } : null,
        { npcSlot: data.online?.npcSlot ?? (Net.isHost ? 1 : 0), extras: data.online?.extraAllies ?? [] },
        arena.journeyIsle ? { isle: arena.journeyIsle, partySize: data.invasionParty ?? 4 } : null);
      arena.events.once(Phaser.Scenes.Events.SHUTDOWN, () => arena.invasionCoopKit?.detach());
    } else {
      // Solo: park the unused 1v1 opponent — invasion enemies are wave-spawned husks.
      arena.npc.setHealthBarVisible(false);
      arena.npc.setActive(false).setVisible(false);
      (arena.npc.body as Phaser.Physics.Arcade.Body).enable = false;
      // Island journeys are the mode; the City and the mansion are unlisted.
      arena.invasionKit.reset(invasionDifficulty, null, null,
        data.invasionMap === 'city' ? { partySize: data.invasionParty ?? 2 } : null,
        arena.journeyIsle ? { isle: arena.journeyIsle, partySize: data.invasionParty ?? 4 } : null);
    }
    // The props, the book, the sky and the fog all hold display objects.
    arena.events.once(Phaser.Scenes.Events.SHUTDOWN, () => arena.invasionKit?.destroyContents());

    // Husks shove each other and the player instead of stacking. Bodies in
    // different mansion rooms share screen coordinates, so the process
    // callbacks keep a kitchen husk from invisibly body-blocking the cellar.
    arena.physics.add.collider(arena.enemyGroup, arena.enemyGroup, undefined, (a, b) => {
      const ha = a as Fighter;
      const hb = b as Fighter;
      if (ha instanceof Husk && hb instanceof Husk) return ha.roomIndex === hb.roomIndex;
      return true;
    });
    arena.physics.add.collider(arena.player, arena.enemyGroup, undefined, (_p, e) => {
      const husk = e as Fighter;
      if (arena.player.soulWalking) return false;
      return !(husk instanceof Husk) || arena.invasionKit.isHuskTargetable(husk);
    });
  }

  // ── Venom setup ────────────────────────────────────────────────
  // Sits after the npc is built, since the fight takes that body over.
  if (arena.isBossFight) {
    if (!arena.bossKit) {
      const bossApi: VenomArenaApi = {
        get scene() { return arena as Phaser.Scene; },
        get player() { return arena.player; },
        get npc() { return arena.npc; },
        get width() { return arena.scale.width; },
        get height() { return arena.scale.height; },
        addEnemy: (f) => { arena.enemies.push(f); arena.enemyGroup.add(f, true); },
        removeEnemy: (f) => {
          arena.enemies = arena.enemies.filter((e) => e !== f);
          arena.enemyGroup.remove(f, false, false);
        },
        spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
        bossVictory: (outcome) => {
          // The hard ending decides which element is granted; the kit has
          // already written the unlock, this only carries it to the results.
          arena.bossOutcome = outcome ?? null;
          arena.endGame(true);
        },
        setPointerLatched: (latched) => { arena.pointerInputLatched = latched; },
      };
      arena.bossKit = new VenomKit(bossApi);
    }
    // A tag-team switch hands the fight on: he resumes in the body, at the
    // health, and with the elements the one that just fell left him.
    arena.bossKit.reset(arena.isBossHard, arena.tagTeam?.bossResume ?? null);
  }

  // ── The campaign's secret bosses ───────────────────────────────
  arena.secretBoss?.close();
  arena.secretBoss = null;
  if (arena.secretRun) {
    const boss = arena.secretBoss = makeSecretBoss(arena.secretRun.id, {
      get scene() { return arena as Phaser.Scene; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get element() { return arena.npcElement; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get keys() { return arena.secretKeys(); },
      gameEnded: () => arena.gameEnded,
      addEnemy: (f) => arena.addMapEnemy(f),
      removeEnemy: (f) => arena.removeMapEnemy(f),
      victory: () => arena.endGame(true),
      defeat: () => arena.endGame(false),
      kit: (id) => arena.kits.get(id),
    });
    arena.events.once('shutdown', () => { boss.close(); if (arena.secretBoss === boss) arena.secretBoss = null; });
  }

  // ── World Sovereign setup ──────────────────────────────────────
  // Same npc-slot takeover as the King, driven by a WorldBossDef. Hard mode
  // is the campaign's own Hard Mode toggle rather than a separate flag.
  if (arena.worldBossId) {
    const bossDef = getWorldBossDef(arena.worldBossId);
    if (bossDef) {
      if (!arena.worldBossKit) {
        const api: WorldBossArenaApi = {
          get scene() { return arena as Phaser.Scene; },
          get player() { return arena.player; },
          get npc() { return arena.npc; },
          get width() { return arena.scale.width; },
          get height() { return arena.scale.height; },
          addEnemy: (f) => { arena.enemies.push(f); arena.enemyGroup.add(f, true); },
          removeEnemy: (f) => {
            arena.enemies = arena.enemies.filter((e) => e !== f);
            arena.enemyGroup.remove(f, false, false);
          },
          showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
          spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
          bossVictory: () => arena.endGame(true),
          shotsNear: (x, y, r) => shotsNear(arena.projectiles, arena.techProjReg, x, y, r),
        };
        arena.worldBossKit = new WorldBossKit(api);
      }
      // A pledge fight hands the body on: the Sovereign resumes on the phase and at the
      // HP the last element left it, rather than standing back up whole.
      arena.worldBossKit.reset(
        bossDef, arena.isles?.hard === true, arena.tagTeam?.bossResume ?? null,
      );
    }
  }

  // ── Reality setup ──────────────────────────────────────────────
  // The dungeon's trials in one kit, the chapel fight in the other — both in
  // the boss mould: constructed once, reset every match, updated last.
  if (arena.reality) {
    if (arena.reality.kind === 'trials') {
      if (!arena.realityDungeonKit) {
        const api: RealityDungeonArenaApi = {
          get scene() { return arena as Phaser.Scene; },
          get player() { return arena.player; },
          get npc() { return arena.npc; },
          get width() { return arena.scale.width; },
          get height() { return arena.scale.height; },
          spaceDown: () => arena.spaceKey.isDown,
          addEnemy: (f) => { arena.enemies.push(f); arena.enemyGroup.add(f, true); },
          removeEnemy: (f) => {
            arena.enemies = arena.enemies.filter((e) => e !== f);
            arena.enemyGroup.remove(f, false, false);
          },
          showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
          spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
          setPointerLatched: (latched) => { arena.pointerInputLatched = latched; },
          restartTrials: () => arena.realityTrialsFailed(),
          enterBoss: () => arena.realityEnterBoss(),
          leave: () => arena.realityLeave(),
          setNpcElement: (id) => {
            // Same machinery as a Quantum bond swap, plus the body texture —
            // the kits re-derive "is the npc X" from npcElement every frame.
            arena.applyNpcElement(id);
            arena.npc.setTexture(ELEMENT_TEXTURES[id] ?? 'elem-water');
          },
        };
        arena.realityDungeonKit = new RealityDungeonKit(api);
      }
      arena.realityDungeonKit.reset(arena.reality.roomIdx ?? 0, arena.reality.mirrorId ?? null);
    } else {
      if (!arena.realityBossKit) {
        const api: RealityBossArenaApi = {
          get scene() { return arena as Phaser.Scene; },
          get player() { return arena.player; },
          get npc() { return arena.npc; },
          get width() { return arena.scale.width; },
          get height() { return arena.scale.height; },
          addEnemy: (f) => { arena.enemies.push(f); arena.enemyGroup.add(f, true); },
          removeEnemy: (f) => {
            arena.enemies = arena.enemies.filter((e) => e !== f);
            arena.enemyGroup.remove(f, false, false);
          },
          showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
          spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
          setPointerLatched: (latched) => { arena.pointerInputLatched = latched; },
          elementId: () => arena.selectedElementId,
          elementColor: () => arena.playerElement.color,
          fakeDeathRepick: () => arena.realityTagSwapOut(false),
          bossVictory: () => arena.endGame(true),
          leave: () => arena.realityLeave(),
        };
        arena.realityBossKit = new RealityBossKit(api);
      }
      arena.realityBossKit.reset(arena.tagTeam ?? null);
    }
  }

  // ── Standing arena rules ──────
  // World Shift's map kit and Duo's second opponent are built here too — they
  // are the same shape of thing: a rule the whole arena is playing under.
  {
    // ── Ten Isles ────────────────────────────────────────────────
    if (!arena.islesKit) {
      arena.islesKit = new IslesFightKit({
        get scene() { return arena as Phaser.Scene; },
        get player() { return arena.player; },
        get npc() { return arena.npc; },
        get width() { return arena.scale.width; },
        get height() { return arena.scale.height; },
        get elementId() { return arena.elementId; },
        get projectiles() { return arena.projectiles; },
        get projectileRegistry() { return arena.techProjReg; },
        gameEnded: () => arena.gameEnded,
        addEnemy: (f) => { arena.enemies.push(f); arena.enemyGroup.add(f, true); },
        removeEnemy: (f) => {
          arena.enemies = arena.enemies.filter((e) => e !== f);
          arena.enemyGroup.remove(f, false, false);
        },
        showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
        spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
        victory: () => arena.endGame(true),
        defeat: () => arena.endGame(false),
        woodGift: (g) => (arena.kits.get('gluttony') as WoodKit | undefined)?.receiveGift(g),
      });
    }
    arena.islesKit.reset(arena.isles);

    // ── The Hub: its cave, its boss and its pitch ────────────────
    arena.hubKit ??= new HubArenaKit({
      get scene() { return arena as Phaser.Scene; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get element() { return arena.npcElement; },
      gameEnded: () => arena.gameEnded,
      rivalGone: () => arena.endOnlineMatch(true, 'Opponent disconnected'),
      leave: (back) => { if (arena.gameEnded) return; arena.gameEnded = true; arena.scene.start('HubScene', back); },
      kit: (id) => arena.kits.get(id),
      get sub() { return arena.subterfugeKit; },
      npcSpeed: () => arena.npcSpeedMult,
      npcHeld: () => arena.npcLocked,
      get keys() { return { space: arena.spaceKey, e: arena.eKey, q: arena.qKey }; },
      addEnemy: (f) => arena.addMapEnemy(f),
      removeEnemy: (f) => arena.removeMapEnemy(f),
    });
    arena.hubKit.reset(arena.hub);

    // ── Legends ──────────────────────────────────────────────────
    arena.legendsKit ??= new LegendsKit({
      get scene() { return arena as Phaser.Scene; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get projectiles() { return arena.projectiles; },
      get projectileRegistry() { return arena.techProjReg; },
      gameEnded: () => arena.gameEnded,
      addEnemy: (f) => { arena.enemies.push(f); arena.enemyGroup.add(f, true); },
      removeEnemy: (f) => {
        arena.enemies = arena.enemies.filter((e) => e !== f);
        arena.enemyGroup.remove(f, false, false);
      },
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      speed: (side, f) => { if (side === 'player') arena.gauntletSpeedMult *= f; else arena.npcBuildSpeedMult *= f; },
    });
    arena.legendsKit.reset(arena.legends);

    // ── World Shift ──────────────────────────────────────────────
    // The kit is built against a roster rather than against the npc slot, so
    // the same five arenas can later be handed a co-op team or an invasion
    // run without anything in SecretMapKit changing. Nothing does that today.
    if (!arena.secretMapKit) {
      const api: SecretMapArenaApi = {
        get scene() { return arena as Phaser.Scene; },
        get width() { return arena.scale.width; },
        get height() { return arena.scale.height; },
        get allies() { return [arena.player as Fighter]; },
        get foes() {
          const second = arena.duoKit?.second;
          return second && second.active && second.hp > 0 ? [arena.npc, second] : [arena.npc];
        },
        get projectiles() { return arena.projectiles; },
        addEnemy: (f) => arena.addMapEnemy(f),
        removeEnemy: (f) => arena.removeMapEnemy(f),
        showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
        spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
        get aimX() { return arena.input.activePointer.worldX; },
        get aimY() { return arena.input.activePointer.worldY; },
        get playerDashing() { return arena.isDodging; },
      };
      arena.secretMapKit = new SecretMapKit(api);
    }
    arena.secretMapKit.reset(data.secretMap ?? null);

    // ── Duo ──────────────────────────────────────────────────────
    if (!arena.duoKit) {
      const api: DuoArenaApi = {
        get scene() { return arena as Phaser.Scene; },
        get player() { return arena.player as Fighter; },
        get projectiles() { return arena.projectiles; },
        get width() { return arena.scale.width; },
        get height() { return arena.scale.height; },
        get gameEnded() { return arena.gameEnded; },
        addEnemy: (f) => arena.addMapEnemy(f),
        removeEnemy: (f) => arena.removeMapEnemy(f),
        showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
        withNpcSlot: (f, el, fn) => arena.withNpcSlot(f, el, fn),
        buildNpcContext: (tx, ty) => arena.buildNpcContext(tx, ty),
        mapSeekPointFor: (f) => arena.secretMapKit.seekPointFor(f),
      };
      arena.duoKit = new DuoKit(api);
    }
    arena.duoKit.reset();
    arena.duoKit.destroyNameplate();
    if (arena.secretMode === 'duo' && data.duoEnemyElementId) {
      const secondEl = ELEMENT_MAP[data.duoEnemyElementId] ?? waterElement;
      const secondTex = ELEMENT_TEXTURES[data.duoEnemyElementId] ?? 'elem-water';
      const second = arena.duoKit.spawn(secondEl, secondTex, difficultyConfig, W - 180, cy + 120);
      second.onHeal = (amt) => { arena.npcHealNumAccum += amt; };
      // Both of them have to go down; the first one falling is not the bout.
      second.once('defeated', () => {
        arena.duoKit.destroyNameplate();
        if (!arena.npc.active || arena.npc.hp <= 0) arena.endGame(true);
        else arena.showFloatingText(second.x, second.y - 50, '☠ ONE DOWN', '#ffd27a');
      });
    }

    // ── 2V2 ──────────────────────────────────────────────────────
    arena.pairKit ??= new PairKit({
      get scene() { return arena as Phaser.Scene; },
      get player() { return arena.player as Fighter; },
      get npc() { return arena.npc; },
      get projectiles() { return arena.projectiles; },
      addEnemy: (f) => arena.addMapEnemy(f),
      removeEnemy: (f) => arena.removeMapEnemy(f),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      spawnDamageNumber: (x, y, n) => arena.spawnDamageNumber(x, y, n),
      spawnHealNumber: (x, y, n) => arena.spawnHealNumber(x, y, n),
      clearNpc: () => {
        arena.revertFormsOn(arena.npc);
        arena.kits.cancelCharges(arena.npc);
        arena.purgeSummonsInCircle(arena.scale.width / 2, arena.scale.height / 2, 2000, 'player');
      },
      win: () => arena.endGame(true),
    });
    arena.pairKit.reset(data.pair ?? null, difficultyConfig, cy);

    // ── The guided first fight ────────────────────────────────────
    arena.guideKit?.destroy();
    arena.guideKit = data.guide ? new GuideKit(arena) : null;

    // ── Anomalies: a rune in the wall of a plain bot duel ─────────
    arena.anomalyKit ??= new AnomalyKit({
      get scene() { return arena as Phaser.Scene; },
      get player() { return arena.player as Fighter; },
      get npc() { return arena.npc as NpcOpponent; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get duo() { return arena.duoKit; },
      get npcElement() { return arena.npcElement; },
      get npcDifficulty() { return arena.npcDifficulty; },
      get npcSpeedMult() { return arena.npcSpeedMult; },
      gameEnded: () => arena.gameEnded,
      addEnemy: (f) => arena.addMapEnemy(f),
      removeEnemy: (f) => arena.removeMapEnemy(f),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      becomeElement: (id) => {
        // Its gear is by slot and comes along; a mastery belongs to the element it was learned on.
        arena.applyNpcElement(id, { upgrades: arena.npcUpgrades, masteryBinds: {}, masteryOn: false, skin: null });
        arena.npc.setTexture(ELEMENT_TEXTURES[id] ?? 'elem-water');
      },
      tickDormant: (ids, time, delta) => arena.quantumKit.tickLeftBehind(ids.filter((id) => !arena.playerIs(id)), time, delta),
      win: () => arena.endGame(true),
    });
    arena.anomalyKit.reset(!arena.isOnline && !arena.isInvasion && !arena.isBossFight && !arena.worldBossId && !arena.reality && !arena.isles
      && !arena.legends && !arena.rankedSeries && !arena.hub && !arena.secretRun && !arena.secretMode && !data.secretMap && !arena.secretTag && !arena.tagTeam && !data.stabilize && !data.pair && !data.guide);

    // A tag-team enemy carries its wounds across the player's element swap. A boss does
    // too, but through its own kit — its HP is a per-phase pool, not one bar.
    if (arena.tagTeam?.enemyHp != null && !arena.worldBossId && !arena.isBossFight && !arena.reality) {
      arena.npc.hp = Math.max(1, Math.min(arena.npc.maxHp, arena.tagTeam.enemyHp));
    }
    // Reality's roster-wide lives get their own standing readout from the
    // kit — fifty pips is a smear, not a display.
    if (isPledgeFight(arena.tagTeam) && !arena.reality) {
      // Every burned element cost exactly one pledge, so the two numbers rebuild the
      // original count without carrying it around.
      const left = arena.tagTeam!.pledgesLeft ?? 0;
      const pips = `${'●'.repeat(left)}${'○'.repeat(arena.tagTeam!.usedElements.length)}`;
      // Same machinery, two names: the Sovereigns pledge, the King is a tag team.
      const label = arena.isBossFight ? '⟳ TAGS' : '🛡 PLEDGES';
      arena.showFloatingText(W / 2, 172, `${label}  ${pips}`, '#8ad2ff');
      // …and a standing readout, because how many Sovereigns are left is a decision the
      // player makes all fight, not an announcement they hear once. Only changes on a
      // scene restart, so it never needs a per-frame update.
      arena.add.text(24, 46, `${arena.isBossFight ? '⟳' : '🛡'} ${pips}`, {
        fontSize: '15px', color: '#8ad2ff', stroke: '#0a0510', strokeThickness: 3,
        letterSpacing: 2,
      }).setOrigin(0, 0.5).setDepth(21);
    }
  }

}
