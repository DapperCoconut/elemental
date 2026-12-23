// Match-start setup of the mode kits — Invasion, the Disgraced King, World Sovereigns, Reality,
// and the standing arena rules (campaign formats, gimmicks, secret modes) — split out of create().

import Phaser from 'phaser';
import type { WoodKit } from '../../elements/kits/WoodKit';
import { Fighter } from '../../entities/Fighter';
import { Husk } from '../../invasion/Husk';
import { InvasionKit, InvasionArenaApi, getInvasionDifficulty } from '../../invasion/InvasionKit';
import { InvasionCoopKit, InvasionCoopArenaApi } from '../../invasion/InvasionCoopKit';
import { DisgracedKingKit, DisgracedKingArenaApi } from '../../boss/DisgracedKingKit';
import { WorldBossKit, WorldBossArenaApi } from '../../boss/framework/WorldBossKit';
import { getWorldBossDef } from '../../boss/bosses';
import { CampaignFormatKit, CampaignFormatArenaApi } from '../../elements/kits/CampaignFormatKit';
import { GimmickKit, GimmickArenaApi } from '../../elements/kits/GimmickKit';
import { IslesFightKit } from '../../isles/fight/IslesFightKit';
import { SecretMapKit, SecretMapArenaApi } from '../../elements/kits/SecretMapKit';
import { DuoKit, DuoArenaApi } from '../../elements/kits/DuoKit';
import { isPledgeFight } from '../../data/FightFormats';
import { RealityDungeonKit, RealityDungeonArenaApi } from '../../reality/RealityDungeonKit';
import { RealityBossKit, RealityBossArenaApi } from '../../reality/RealityBossKit';
import { getEffectiveFightDef } from '../../data/CampaignFightsHard';
import { Net } from '../../network/NetworkManager';
import { waterElement } from '../../elements/water';
import { shotsNear } from '../../combat/ShotHandles';
import { HubArenaKit } from '../../hub/HubArenaKit';
import { LegendsKit } from '../../legends/LegendsKit';
// Registers the sky's own boss with the resolver.
import '../../legends/Zodiac';
import { ELEMENT_MAP } from '../../elements/ElementRegistry';
import { replayNpcMastery } from '../arena/NpcMasteryReplay';
import { ELEMENT_TEXTURES } from './arenaConstants';
import type { DifficultyConfig } from '../../entities/NpcOpponent';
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
        huskTargetsView: (list) => arena.radiationKit.huskTargetsView(arena.illusionKit.huskTargetsView(list)),
        absorbDecoyHit: (t, amount) => arena.illusionKit.absorbDecoyHit(t, amount)
          || arena.radiationKit.absorbDecoyHit(t, amount),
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
      // A campaign invasion is themed to its world: element-tinted manor,
      // kin-only elemental husks.
      // Island journeys are the mode; the City is unlisted, and the mansion is the campaign's.
      arena.invasionKit.reset(invasionDifficulty, null, data.campaign?.worldId ?? null,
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

  // ── Disgraced King setup ───────────────────────────────────────
  // Sits after the npc is built, since the fight takes that body over.
  if (arena.isBossFight) {
    if (!arena.bossKit) {
      const bossApi: DisgracedKingArenaApi = {
        get scene() { return arena as Phaser.Scene; },
        get player() { return arena.player; },
        get npc() { return arena.npc; },
        get enemies() { return arena.enemies; },
        get width() { return arena.scale.width; },
        get height() { return arena.scale.height; },
        addEnemy: (f) => { arena.enemies.push(f); arena.enemyGroup.add(f, true); },
        removeEnemy: (f) => {
          arena.enemies = arena.enemies.filter((e) => e !== f);
          arena.enemyGroup.remove(f, false, false);
        },
        showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
        spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
        spawnDamageNumber: (x, y, a) => arena.spawnDamageNumber(x, y, a),
        bossVictory: (outcome) => {
          // Hard mode's ending decides which element is granted; the kit has
          // already written the unlock, this only carries it to the results.
          arena.bossOutcome = outcome ?? null;
          arena.endGame(true);
        },
        setPointerLatched: (latched) => { arena.pointerInputLatched = latched; },
      };
      arena.bossKit = new DisgracedKingKit(bossApi);
    }
    // A tag-team switch hands the fight on: the King resumes on the body, at
    // the health, and with the set piece the element that just fell left him.
    arena.bossKit.reset(arena.isBossHard, arena.tagTeam?.bossResume ?? null);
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
        bossDef, arena.campaign?.hardMode === true || arena.isles?.hard === true, arena.tagTeam?.bossResume ?? null,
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

  // ── Standing arena rules: formats, gimmicks, secret modes ──────
  // Formats come off the fight def; the gimmick is the world's standing rule
  // and also runs under boss fights. Invasion and gauntlet nodes get neither
  // (their ids resolve to no def, and their modes carry their own machinery).
  // World Shift's map kit and Duo's second opponent are built here too — they
  // are the same shape of thing: a rule the whole arena is playing under.
  {
    if (!arena.formatKit) {
      const api: CampaignFormatArenaApi = {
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
        formatVictory: () => arena.endGame(true),
      };
      arena.formatKit = new CampaignFormatKit(api);
    }
    const fightDef = arena.campaign && !arena.isInvasion && !arena.gauntletState && !arena.worldBossId
      ? getEffectiveFightDef(arena.campaign.fightId, arena.campaign.hardMode === true)
      : undefined;
    arena.formatKit.reset(fightDef?.format ?? null, arena.npcDifficulty.level);

    if (!arena.gimmickKit) {
      const api: GimmickArenaApi = {
        get scene() { return arena as Phaser.Scene; },
        get player() { return arena.player; },
        get npc() { return arena.npc; },
        get width() { return arena.scale.width; },
        get height() { return arena.scale.height; },
        showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      };
      arena.gimmickKit = new GimmickKit(api);
    }
    arena.gimmickKit.reset(
      arena.campaign && !arena.isInvasion && !arena.gauntletState ? arena.campaign.worldId : null,
    );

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
      });
    }
    arena.islesKit.reset(arena.isles);

    // ── The Hub: its cave and its coliseum ───────────────────────
    arena.hubKit ??= new HubArenaKit({
      get scene() { return arena as Phaser.Scene; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get element() { return arena.npcElement; },
      gameEnded: () => arena.gameEnded,
      rivalGone: () => arena.endOnlineMatch(true, 'Opponent disconnected'),
      leave: (back) => { if (arena.gameEnded) return; arena.gameEnded = true; arena.scene.start('HubScene', back); },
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
    } else if (arena.tagTeam) {
      const total = arena.tagTeam.enemies.length;
      arena.showFloatingText(W / 2, 172,
        `⚔ FOE ${arena.tagTeam.index + 1} / ${total}`, '#ffd27a');
    }
  }

}
