// Match-start construction and reset of the hand-wired (legacy) element kits, split out of
// ArenaScene.create(). Each kit is built once with its adapter and reset on every later match.
// The three functions run back to back from create(), in this order — order matters
// (upgrades and mastery binds are settled mid-way, before the kits that read them).

import Phaser from 'phaser';
import { Fighter } from '../../entities/Fighter';
import { Husk } from '../../invasion/Husk';
import { SummonerKit, SummonerArenaApi } from '../../elements/kits/SummonerKit';
import { MutationKit, MutationArenaApi } from '../../mutations/MutationKit';
import { Net } from '../../network/NetworkManager';
import { withAltUlt } from '../../elements/AltUltimates';
import { MagnetKit, MagnetArenaApi } from '../../elements/kits/MagnetKit';
import { LightKit, LightArenaApi } from '../../elements/kits/LightKit';
import { IceKit, IceArenaApi } from '../../elements/kits/IceKit';
import { CrystalKit, CrystalArenaApi } from '../../elements/kits/CrystalKit';
import { EarthKit, EarthArenaApi } from '../../elements/kits/EarthKit';
import { ShadowKit, ShadowArenaApi } from '../../elements/kits/ShadowKit';
import { ElectricityKit, ElectricityArenaApi } from '../../elements/kits/ElectricityKit';
import { TechnologyKit, TechArenaApi } from '../../elements/kits/TechnologyKit';
import { SlimeKit, SlimeArenaApi } from '../../elements/kits/SlimeKit';
import { WaterKit, WaterArenaApi } from '../../elements/kits/WaterKit';
import { LifeKit, LifeArenaApi } from '../../elements/kits/LifeKit';
import { GrowthKit, GrowthArenaApi } from '../../elements/kits/GrowthKit';
import { EchoKit, EchoArenaApi } from '../../elements/kits/EchoKit';
import { ELEMENT_MAP } from '../../elements/ElementRegistry';
import { QuantumKit, QuantumArenaApi } from '../../elements/kits/QuantumKit';
import { upgradesFor } from '../../data/QuantumLoadout';
import { QuantumCoreKit, QuantumCoreArenaApi } from '../../elements/kits/QuantumCoreKit';
import { SubterfugeKit, SubterfugeArenaApi } from '../../elements/kits/SubterfugeKit';
import { OilKit, OilArenaApi } from '../../elements/kits/OilKit';
import { FateKit, FateArenaApi } from '../../elements/kits/FateKit';
import { SoundKit, SoundArenaApi } from '../../elements/kits/SoundKit';
import { RubberKit, RubberArenaApi } from '../../elements/kits/RubberKit';
import { FireKit, FireArenaApi } from '../../elements/kits/FireKit';
import { AirKit, AirArenaApi } from '../../elements/kits/AirKit';
import { GunpowderKit, GunpowderArenaApi } from '../../elements/kits/GunpowderKit';
import { HuntKit, HuntArenaApi } from '../../elements/kits/HuntKit';
import { JusticeKit, JusticeArenaApi } from '../../elements/kits/JusticeKit';
import { DreamKit, DreamArenaApi } from '../../elements/kits/DreamKit';
import { PaintKit, PaintArenaApi } from '../../elements/kits/PaintKit';
import { WaxKit, WaxArenaApi } from '../../elements/kits/WaxKit';
import { ClayKit, ClayArenaApi } from '../../elements/kits/ClayKit';
import { MagmaKit, MagmaArenaApi } from '../../elements/kits/MagmaKit';
import { IllusionKit, IllusionArenaApi } from '../../elements/kits/IllusionKit';
import { DepthsKit, DepthsArenaApi } from '../../elements/kits/DepthsKit';
import { PassionKit, PassionArenaApi } from '../../elements/kits/PassionKit';
import { EmotionKit, EmotionArenaApi } from '../../elements/kits/EmotionKit';
import { RuinKit, RuinArenaApi } from '../../elements/kits/RuinKit';
import { SandKit, SandArenaApi } from '../../elements/kits/SandKit';
import { PaperKit, PaperArenaApi } from '../../elements/kits/PaperKit';
import { DeathKit, DeathArenaApi } from '../../elements/kits/DeathKit';
import { FortuneKit, FortuneArenaApi } from '../../elements/kits/FortuneKit';
import { ClothKit, ClothArenaApi } from '../../elements/kits/ClothKit';
import { MarrowKit, MarrowArenaApi } from '../../elements/kits/MarrowKit';
import { TempestKit, TempestArenaApi } from '../../elements/kits/TempestKit';
import { MythKit, MythArenaApi } from '../../elements/kits/MythKit';
import { PsychicKit, PsychicArenaApi } from '../../elements/kits/PsychicKit';
import { RadiationKit, RadiationArenaApi } from '../../elements/kits/RadiationKit';
import { BindKit, BindArenaApi } from '../../elements/kits/BindKit';
import { SavorKit, SavorArenaApi } from '../../elements/kits/SavorKit';
import { GluttonyKit, GluttonyArenaApi } from '../../elements/kits/GluttonyKit';
import { PressureKit, PressureArenaApi } from '../../elements/kits/PressureKit';
import { AstraKit, AstraArenaApi } from '../../elements/kits/AstraKit';
import { MemoryKit, MemoryArenaApi } from '../../elements/kits/MemoryKit';
import { StringKit, StringArenaApi } from '../../elements/kits/StringKit';
import { InkKit, InkArenaApi } from '../../elements/kits/InkKit';
import { MathKit, MathArenaApi } from '../../elements/kits/MathKit';
import { TimeKit, TimeArenaApi } from '../../elements/kits/TimeKit';
import { PlasmaKit, PlasmaArenaApi } from '../../elements/kits/PlasmaKit';
import { MetalKit, MetalArenaApi } from '../../elements/kits/MetalKit';
import { GravityKit, GravityArenaApi } from '../../elements/kits/GravityKit';
import { CreationKit, CreationArenaApi } from '../../elements/kits/CreationKit';
import { SoulKit, SoulArenaApi } from '../../elements/kits/SoulKit';
import { SkinsKit, SkinsArenaApi } from '../../elements/kits/SkinsKit';
import { StatusHudKit, StatusHudArenaApi } from '../../elements/kits/StatusHudKit';
import * as PlayerData from '../../data/PlayerData';
import type { ArenaScene, ArenaSceneData } from '../ArenaScene';

/** Soul through Shadow, plus the upgrade/mastery/skin settlement that sits among them. */
export function setUpCoreKits(arena: ArenaScene, data: ArenaSceneData): void {
  // Soul kit construction / reset
  if (arena.soulKit) {
    arena.soulKit.reset();
  } else {
    const soulApi: SoulArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene() { return arena as Phaser.Scene; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('soul', arena.eKey); },
      get rKey() { return arena.keyFor('soul', arena.rKey); },
      get fKey() { return arena.keyFor('soul', arena.fKey); },
      get qKey() { return arena.keyFor('soul', arena.qKey); },
      get elementId() { return arena.liveElementFor('soul'); },
      get npcElementId() { return arena.npcElementId; },
      get isInvasion() { return arena.isInvasion; },
      get isAmalgamBoss() { return arena.worldBossId === 'amalgam'; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      hasUpgrade: (slot) => arena.hasUpgradeFor('soul', slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
      broadcastMasteryCast: (id) => arena.broadcastMasteryCast(id),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      soulColor: (owner, base) => arena.skinsKit.soulColor(owner, base),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      spawnDamageNumber: (x, y, a) => arena.spawnDamageNumber(x, y, a),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      dealAoeDamageFromOwner: (x, y, r, d, owner) => arena.dealAoeDamageFromOwner(x, y, r, d, owner),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      buildNpcContext: (x, y) => arena.buildNpcContext(x, y),
      get masteryActive() { return arena.soulMasteryOn && arena.playerIs('soul'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'soul'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('soul', slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('soul')) PlayerData.addMasteryStat('soul', key, amount);
      },
    };
    arena.soulKit = new SoulKit(soulApi);
  }

  arena.playerBleeding = false;
  if (arena.playerBleedAura) { arena.playerBleedAura.destroy(); arena.playerBleedAura = null; }
  arena.huntNormalHudCards = []; arena.huntBeastHudCards = []; arena.huntHybridHudCards = [];
  arena.justiceGroundHudCards = []; arena.justiceFlightHudCards = [];
  arena.savorSugarHudCards = []; arena.savorSaltHudCards = []; arena.savorSugarFills = []; arena.savorSaltFills = [];
  arena.justiceGroundFills = []; arena.justiceFlightFills = [];
  arena.huntNormalFills = []; arena.huntBeastFills = []; arena.huntHybridFills = [];

  // Hunt kit construction / reset — all three forms plus the mastery layer
  if (arena.huntKit) {
    arena.huntKit.reset();
  } else {
    const huntApi: HuntArenaApi = {
      get scene() { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get eKey() { return arena.keyFor('hunt', arena.eKey); },
      get rKey() { return arena.keyFor('hunt', arena.rKey); },
      get fKey() { return arena.keyFor('hunt', arena.fKey); },
      get qKey() { return arena.keyFor('hunt', arena.qKey); },
      get pointerWasDown() { return arena.pointerWasDown; },
      get elementId() { return arena.liveElementFor('hunt'); },
      get npcElementId() { return arena.npcElementId; },
      get isDodging() { return arena.isDodging; },
      set isDodging(v: boolean) { arena.isDodging = v; },
      get aimX() { return arena.input.activePointer.worldX; },
      get aimY() { return arena.input.activePointer.worldY; },
      huntColor: (owner, base) => arena.skinsKit.huntColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      hasUpgrade: (slot) => arena.hasUpgradeFor('hunt', slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      dealAoeDamageFromOwner: (x, y, r, d, o, ex) => arena.dealAoeDamageFromOwner(x, y, r, d, o, ex),
      getNearestEnemy: (x, y) => arena.getNearestEnemy(x, y),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setHudForm: (form) => arena.huntSetHudForm(form),
      get masteryActive() { return arena.huntMasteryOn && arena.playerIs('hunt'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'hunt'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('hunt', slot),
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('hunt')) PlayerData.addMasteryStat('hunt', key, amount);
      },
      setStatusIndicator: (id, status) => arena.setStatusIndicator(id, status),
    };
    arena.huntKit = new HuntKit(huntApi);
  }

  // Registered kits (Fear, and every element added after it): built once, reset every match.
  arena.fearPlayerYankUntil = 0;
  if (arena.kits.size) arena.kits.resetAll(); else arena.registerKits();

  // Time kit reset
  if (arena.timeKit) { arena.timeKit.reset(); }

  // Creation reset
  if (arena.creationKit) {
    arena.creationKit.reset();
  } else {
    const creationApi: CreationArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene(): Phaser.Scene { return arena; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('creation', arena.eKey); },
      get rKey() { return arena.keyFor('creation', arena.rKey); },
      get fKey() { return arena.keyFor('creation', arena.fKey); },
      get qKey() { return arena.keyFor('creation', arena.qKey); },
      get spaceKey() { return arena.keyFor('creation', arena.spaceKey); },
      get elementId() { return arena.liveElementFor('creation'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get isDodging() { return arena.isDodging; },
      get pointerWasDown() { return arena.pointerWasDown; },
      get aimX() { return arena.input.activePointer.worldX; },
      get aimY() { return arena.input.activePointer.worldY; },
      get npcSpeedMult() { return arena.npcSpeedMult; },
      set npcSpeedMult(v: number) { arena.npcSpeedMult = v; },
      hasUpgrade: (slot) => arena.hasUpgradeFor('creation', slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      getNearestEnemy: (x, y) => arena.getNearestEnemy(x, y),
      setStatusIndicator: (id, status) => arena.setStatusIndicator(id, status),
      pushFighterOutOfRect: (body, bx, by, bw, bh) => arena.pushFighterOutOfRect(body, bx, by, bw, bh),
      creationColor: (owner, base) => arena.skinsKit.creationColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      get abilityBars() { return arena.abilityBars; },
      get masteryActive() { return arena.creationMasteryOn && arena.playerIs('creation'); },
      masteryBindFor: (slot) => arena.masteryBindForElement('creation', slot),
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('creation')) PlayerData.addMasteryStat('creation', key, amount);
      },
    };
    arena.creationKit = new CreationKit(creationApi);
  }

  // Gravity reset
  if (arena.gravityKit) {
    arena.gravityKit.reset();
  } else {
    const gravityApi: GravityArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene(): Phaser.Scene { return arena; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('gravity', arena.eKey); },
      get fKey() { return arena.keyFor('gravity', arena.fKey); },
      get rKey() { return arena.keyFor('gravity', arena.rKey); },
      get qKey() { return arena.keyFor('gravity', arena.qKey); },
      get wKey() { return arena.wKey; },
      get aKey() { return arena.aKey; },
      get sKey() { return arena.sKey; },
      get dKey() { return arena.dKey; },
      get elementId() { return arena.liveElementFor('gravity'); },
      get npcElementId() { return arena.npcElementId; },
      get aimX() { return arena.input.activePointer.worldX; },
      get aimY() { return arena.input.activePointer.worldY; },
      gravityColor: (owner, base) => arena.skinsKit.gravityColor(owner, base),
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      hasUpgrade: (slot) => arena.hasUpgradeFor('gravity', slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      spawnQuakeWave: (owner, x, y) => arena.earthKit.spawnQuakeWave(owner, x, y),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      getNearestEnemy: (x, y) => arena.getNearestEnemy(x, y),
      get masteryActive() { return arena.gravityMasteryOn && arena.playerIs('gravity'); },
      masteryBindFor: (slot) => arena.masteryBindForElement('gravity', slot),
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('gravity')) PlayerData.addMasteryStat('gravity', key, amount);
      },
    };
    arena.gravityKit = new GravityKit(gravityApi);
  }

  // Growth reset
  if (arena.growthKit) {
    arena.growthKit.reset();
  } else {
    const growthApi: GrowthArenaApi = {
      skinId: (owner) => arena.skinsKit.skinId(owner),
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get scene(): Phaser.Scene { return arena; },
      get enemies() { return arena.reachableEnemies; },
      get projectiles() { return arena.projectiles; },
      get elementId() { return arena.liveElementFor('growth'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get hpBarY() { return arena.hpBarY; },
      get hpBarW() { return arena.hpBarW; },
      get hpBarH() { return arena.hpBarH; },
      get eKey() { return arena.keyFor('growth', arena.eKey); },
      get rKey() { return arena.keyFor('growth', arena.rKey); },
      get fKey() { return arena.keyFor('growth', arena.fKey); },
      get qKey() { return arena.keyFor('growth', arena.qKey); },
      get spaceKey() { return arena.keyFor('growth', arena.spaceKey); },
      get pointerWasDown() { return arena.pointerWasDown; },
      get nukeChanneling() { return arena.nukeChanneling; },
      get abilityBars() { return arena.abilityBars; },
      hasUpgrade: (slot) => arena.hasUpgradeFor('growth', slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      growthColor: (owner, base) => arena.skinsKit.growthColor(owner, base),
      getNearestEnemy: (x, y) => arena.getNearestEnemy(x, y),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      spawnDamageNumber: (x, y, a) => arena.spawnDamageNumber(x, y, a),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      buildNpcContext: (x, y) => arena.buildNpcContext(x, y),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('growth')) PlayerData.addMasteryStat('growth', key, amount);
      },
      recordMasteryBest: (key, value) => {
        if (arena.playerIs('growth')) PlayerData.recordMasteryBest('growth', key, value);
      },
      getMasteryStat: (key) => PlayerData.getMasteryStat('growth', key),
      get masteryActive() { return arena.growthMasteryOn && arena.playerIs('growth'); },
      get npcMasteryActive() { return arena.npcMasteryActive && arena.npcElement.id === 'growth'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('growth', slot),
    };
    arena.growthKit = new GrowthKit(growthApi);
  }
  arena.playerToxicUntil = 0; arena.playerToxicDps = 0; arena.playerToxicTickAccum = 0;
  if (arena.playerToxicAura) { arena.playerToxicAura.destroy(); arena.playerToxicAura = null; }

  // Each player always uses their own equipped upgrades — online too. The peer's
  // sim reproduces the opponent's upgraded abilities via the lobby handshake
  // (npcUpgrades → hasNpcUpgrade, honored in each kit's NPC replay path).
  arena.activeUpgrades = arena.cityRun ? []
    : arena.playerLoadout ? upgradesFor(arena.playerLoadout, arena.elementId)
    : PlayerData.getActiveUpgrades(arena.elementId);
  arena.playerElement = withAltUlt(arena.playerElement, arena.activeUpgrades);
  arena.playerBurningUntil = 0;
  arena.playerBurnTickAccum = 0;
  arena.playerBurnAura = null;
  arena.playerIntoxicationBar = null;
  arena.fKeyHeldSince = 0;
  arena.fKeyWasDown = false;
  // Quantum's binds are answered live by `quantumBindFor` rather than read from a table.
  arena.masterySlotBinds = PlayerData.isMasteryEnabled(arena.elementId) && !arena.cityRun && !arena.playerLoadout
    ? PlayerData.getMasteryBinds(arena.elementId)
    : {};
  arena.fireBurstWindow = [];
  arena.fireMasteryTrackedEnemies = new WeakSet<Fighter>();
  arena.applyMasteryFlags();
  if (arena.cityRun) arena.setOwnMastery(false);
  arena.waterKillWindow = [];
  arena.waterMasteryTrackedEnemies = new WeakSet<Fighter>();
  arena.shadowMasteryTrackedEnemies = new WeakSet<Fighter>();
  // FireKit adapter
  if (arena.fireKit) {
    arena.fireKit.reset();
  } else {
    const fireApi: FireArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene(): Phaser.Scene { return arena; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('fire', arena.eKey); },
      get fKey() { return arena.keyFor('fire', arena.fKey); },
      get rKey() { return arena.keyFor('fire', arena.rKey); },
      get qKey() { return arena.keyFor('fire', arena.qKey); },
      get nukeChanneling() { return arena.nukeChanneling; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get masteryActive() { return arena.fireMasteryOn && arena.playerIs('fire'); },
      get isOnline() { return arena.isOnline; },
      get playerBurning() { return arena.playerBurningUntil > arena.time.now; },
      masteryBindFor: (slot) => arena.masteryBindForElement('fire', slot),
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      lockCaster: (ms) => { arena.nukeChanneling = true; arena.nukeChannelEnd = arena.time.now + ms; (arena.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0); },
      hasUpgrade: (slot) => arena.hasUpgradeFor('fire', slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      fireColor: (owner, base) => arena.skinsKit.fireColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      unlockAchievement: (id) => arena.unlockAchievement(id),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      damagePlayerTargets: (cx, cy, r, d, col) => arena.damagePlayerTargets(cx, cy, r, d, col),
      dealFlameNukeDamage: (cx, cy, r, d) => arena.dealFlameNukeDamage(cx, cy, r, d),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('fire')) PlayerData.addMasteryStat('fire', key, amount);
      },
      setStatusIndicator: (id, status) => arena.setStatusIndicator(id, status),
      clearPlayerDots: () => {
        arena.playerBurningUntil = 0;
        arena.playerToxicUntil = 0;
        arena.playerBleeding = false;
        arena.playerBleedingUntil = 0;
      },
    };
    arena.fireKit = new FireKit(fireApi);
  }
  // SkinsKit adapter — renders each side's equipped skin
  if (arena.skinsKit) {
    arena.skinsKit.reset();
  } else {
    const skinsApi: SkinsArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get scene(): Phaser.Scene { return arena; },
      get projectiles() { return arena.projectiles; },
      bodyLocked: (owner) => owner === 'player' ? !!arena.playerLoadout : arena.npcSelectedElementId === 'quantum',
    };
    arena.skinsKit = new SkinsKit(skinsApi);
  }
  arena.npcSkinId = data.online?.npcSkin ?? null;
  arena.skinsKit.setLoadouts(PlayerData.getEquippedSkin(arena.elementId), arena.npcSkinId);
  // StatusHudKit adapter — top-left effect indicator tray
  if (arena.statusHudKit) {
    arena.statusHudKit.reset();
  } else {
    const statusHudApi: StatusHudArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get isInvasion() { return arena.isInvasion; },
    };
    arena.statusHudKit = new StatusHudKit(statusHudApi);
  }
  // WaterKit adapter
  if (arena.waterKit) {
    arena.waterKit.reset();
  } else {
    const waterApi: WaterArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene(): Phaser.Scene { return arena; },
      get projectiles() { return arena.projectiles; },
      get isInvasion() { return arena.isInvasion; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      dealAoeDamageFromOwner: (x, y, r, d, o, ex) => arena.dealAoeDamageFromOwner(x, y, r, d, o, ex),
      get eKey() { return arena.keyFor('water', arena.eKey); },
      get rKey() { return arena.keyFor('water', arena.rKey); },
      get fKey() { return arena.keyFor('water', arena.fKey); },
      get qKey() { return arena.keyFor('water', arena.qKey); },
      get geysers() { return arena.geysers; },
      get puddles() { return arena.puddles; },
      get nukeChanneling() { return arena.nukeChanneling; },
      get npcAimOffsetDeg() { return arena.npcDifficulty.aimOffsetDeg; },
      get masteryActive() { return arena.waterMasteryOn && arena.playerIs('water'); },
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      masteryBindFor: (slot) => arena.masteryBindForElement('water', slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('water')) PlayerData.addMasteryStat('water', key, amount);
      },
      isPlayerWater: () => arena.playerIs('water'),
      isNpcWater: () => arena.npcElement.id === 'water',
      waterColor: (owner, base) => arena.skinsKit.waterColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      unlockAchievement: (id) => arena.unlockAchievement(id),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      hasUpgrade: (slot) => arena.hasUpgradeFor('water', slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      lockCaster: (ms) => { arena.nukeChanneling = true; arena.nukeChannelEnd = arena.time.now + ms; (arena.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0); },
      releaseCaster: () => { arena.nukeChanneling = false; },
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      removeGeyser: (g) => {
        const idx = arena.geysers.indexOf(g);
        if (idx !== -1) { g.sprite.destroy(); arena.geysers.splice(idx, 1); }
      },
      setPlayerGeyserBuffUntil: (t) => { arena.playerGeyserBuffUntil = t; },
      setNpcGeyserBuffUntil: (t) => { arena.npcGeyserBuffUntil = t; },
    };
    arena.waterKit = new WaterKit(waterApi);
  }
  // AirKit adapter
  if (arena.airKit) {
    arena.airKit.reset();
  } else {
    const airApi: AirArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene(): Phaser.Scene { return arena; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('air', arena.eKey); },
      get rKey() { return arena.keyFor('air', arena.rKey); },
      get fKey() { return arena.keyFor('air', arena.fKey); },
      get qKey() { return arena.keyFor('air', arena.qKey); },
      get nukeChanneling() { return arena.nukeChanneling; },
      get isPlayerAir() { return arena.playerIs('air'); },
      get isNpcAir() { return arena.npcElement.id === 'air'; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      get npcSlack() { return arena.npcDifficulty?.castSkipChance ?? 0; },
      // The lunge and the Tornado Blade drive the player's body, so they have to *set* this.
      get isDodging() { return arena.isDodging; },
      set isDodging(v: boolean) { arena.isDodging = v; },
      get pointerX() { return arena.input.activePointer.worldX; },
      get pointerY() { return arena.input.activePointer.worldY; },
      get worldBounds() { return arena.physics.world.bounds; },
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      spawnDamageNumber: (x, y, amount) => arena.spawnDamageNumber(x, y, amount),
      spawnHitFlash: (x, y, color) => arena.spawnHitFlash(x, y, color),
      airColor: (owner, base) => arena.skinsKit.airColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      unlockAchievement: (id) => arena.unlockAchievement(id),
      broadcast: (id) => arena.broadcastMasteryCast(id),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
    };
    arena.airKit = new AirKit(airApi);
  }
  // LifeKit adapter
  if (arena.lifeKit) {
    arena.lifeKit.reset();
  } else {
    const lifeApi: LifeArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('life', arena.eKey); },
      get rKey() { return arena.keyFor('life', arena.rKey); },
      get fKey() { return arena.keyFor('life', arena.fKey); },
      get qKey() { return arena.keyFor('life', arena.qKey); },
      isPlayerLife: () => arena.playerIs('life'),
      isNpcLife: () => arena.npcElementId === 'life',
      get masteryActive() { return arena.lifeMasteryOn && arena.playerIs('life'); },
      masteryBindFor: (slot) => arena.masteryBindForElement('life', slot),
      lifeColor: (owner, base) => arena.skinsKit.lifeColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('life')) PlayerData.addMasteryStat('life', key, amount);
      },
      hasUpgrade: (slot) => arena.hasUpgradeFor('life', slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      spawnDamageNumber: (x, y, a) => arena.spawnDamageNumber(x, y, a),
      get isDodging() { return arena.isDodging; },
      broadcast: (id) => arena.broadcastMasteryCast(id),
      get isOnline() { return arena.isOnline; },
    };
    arena.lifeKit = new LifeKit(lifeApi);
  }
  // ElectricityKit adapter
  if (!arena.electricityKit) {
    const electricityApi: ElectricityArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene(): Phaser.Scene { return arena; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('electricity', arena.eKey); },
      get fKey() { return arena.keyFor('electricity', arena.fKey); },
      get rKey() { return arena.keyFor('electricity', arena.rKey); },
      get qKey() { return arena.keyFor('electricity', arena.qKey); },
      get elementId() { return arena.liveElementFor('electricity'); },
      get npcElementId() { return arena.npcElement.id; },
      get npcCastId() { return arena.npcCastId; },
      hasUpgrade: (slot) => arena.hasUpgradeFor('electricity', slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      electricityColor: (owner, base) => arena.skinsKit.electricityColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      get playerSpeedMult() { return arena.playerSpeedMult; },
      set playerSpeedMult(v: number) { arena.playerSpeedMult = v; },
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      getNearestEnemy: (x, y) => arena.getNearestEnemy(x, y),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      get masteryActive() { return arena.electricityMasteryOn && arena.playerIs('electricity'); },
      masteryBindFor: (slot) => arena.masteryBindForElement('electricity', slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('electricity')) PlayerData.addMasteryStat('electricity', key, amount);
      },
    };
    arena.electricityKit = new ElectricityKit(electricityApi);
  }
  arena.electricityKit.reset(arena.playerIs('electricity'));

  // SoundKit adapter
  if (arena.soundKit) {
    arena.soundKit.reset();
  } else {
    const soundApi: SoundArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene(): Phaser.Scene { return arena; },
      get eKey() { return arena.keyFor('sound', arena.eKey); },
      get rKey() { return arena.keyFor('sound', arena.rKey); },
      get fKey() { return arena.keyFor('sound', arena.fKey); },
      get qKey() { return arena.keyFor('sound', arena.qKey); },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get isOnline() { return arena.isOnline; },
      get npcLevel() { return arena.npcDifficulty?.level ?? 3; },
      get masteryActive() { return arena.soundMasteryOn && arena.playerIs('sound'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'sound'; },
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      hasUpgrade: (owner, slot) => (owner === 'player' ? arena.hasUpgradeFor('sound', slot) : arena.hasNpcUpgrade(slot)),
      isSound: (owner) => (owner === 'player' ? arena.elementId : arena.npcElement.id) === 'sound',
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      setStatusIndicator: (id, st) => arena.setStatusIndicator(id, st),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      soundColor: (owner, base) => arena.skinsKit.soundColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      broadcastMasteryCast: (id) => arena.broadcastMasteryCast(id),
      get isInvasion() { return arena.isInvasion; },
      masteryBindFor: (slot) => arena.masteryBindForElement('sound', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('sound')) PlayerData.addMasteryStat('sound', key, amount);
      },
      get hpBarY() { return arena.hpBarY; },
      get hpBarH() { return arena.hpBarH; },
    };
    arena.soundKit = new SoundKit(soundApi);
  }

  // LightKit adapter
  if (arena.lightKit) {
    arena.lightKit.reset();
  } else {
    const lightApi: LightArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get scene(): Phaser.Scene { return arena; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('light', arena.eKey); },
      get fKey() { return arena.keyFor('light', arena.fKey); },
      get rKey() { return arena.keyFor('light', arena.rKey); },
      get qKey() { return arena.keyFor('light', arena.qKey); },
      get npcCastId() { return arena.npcCastId; },
      get enemies() { return arena.reachableEnemies; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get hpBarY() { return arena.hpBarY; },
      get hpBarW() { return arena.hpBarW; },
      get hpBarH() { return arena.hpBarH; },
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      getNearestEnemy: (x, y) => arena.getNearestEnemy(x, y),
      hasUpgrade: (slot) => arena.hasUpgradeFor('light', slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      lightColor: (owner, base) => arena.skinsKit.lightColor(owner, base),
      get masteryActive() { return arena.lightMasteryOn && arena.playerIs('light'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'light'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('light', slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('light')) PlayerData.addMasteryStat('light', key, amount);
      },
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      get isOnline() { return arena.isOnline; },
      setStatusIndicator: (id, status) => arena.setStatusIndicator(id, status),
    };
    arena.lightKit = new LightKit(lightApi);
  }

  // IceKit adapter
  if (arena.iceKit) {
    arena.iceKit.reset();
  } else {
    const iceApi: IceArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene(): Phaser.Scene { return arena; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('ice', arena.eKey); },
      get fKey() { return arena.keyFor('ice', arena.fKey); },
      get rKey() { return arena.keyFor('ice', arena.rKey); },
      get qKey() { return arena.keyFor('ice', arena.qKey); },
      get pointerWasDown() { return arena.pointerWasDown; },
      get nukeChanneling() { return arena.nukeChanneling; },
      get isInvasion() { return arena.isInvasion; },
      hasUpgrade: (slot) => arena.hasUpgradeFor('ice', slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      applyNpcSpeedMult: (f) => { arena.npcSpeedMult *= f; },
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      pointToSegmentDist: (px, py, ax, ay, bx, by) => arena.pointToSegmentDist(px, py, ax, ay, bx, by),
      iceColor: (owner, base) => arena.skinsKit.iceColor(owner, base),
      get masteryActive() { return arena.iceMasteryOn && arena.playerIs('ice'); },
      masteryBindFor: (slot) => arena.masteryBindForElement('ice', slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('ice')) PlayerData.addMasteryStat('ice', key, amount);
      },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'ice'; },
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      get npcAutonomous() { return !arena.isOnline; },
    };
    arena.iceKit = new IceKit(iceApi);
  }

  // CrystalKit adapter
  if (arena.crystalKit) {
    arena.crystalKit.reset();
  } else {
    const crystalApi: CrystalArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene(): Phaser.Scene { return arena; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('crystal', arena.eKey); },
      get fKey() { return arena.keyFor('crystal', arena.fKey); },
      get rKey() { return arena.keyFor('crystal', arena.rKey); },
      get qKey() { return arena.keyFor('crystal', arena.qKey); },
      get nukeChanneling() { return arena.nukeChanneling; },
      get elementId() { return arena.liveElementFor('crystal'); },
      get npcElementId() { return arena.npcElement.id; },
      hasUpgrade: (slot) => arena.hasUpgradeFor('crystal', slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      crystalColor: (owner, base) => arena.skinsKit.crystalColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      get masteryActive() { return arena.crystalMasteryOn && arena.playerIs('crystal'); },
      masteryBindFor: (slot) => arena.masteryBindForElement('crystal', slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('crystal')) PlayerData.addMasteryStat('crystal', key, amount);
      },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'crystal'; },
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      get npcAutonomous() { return !arena.isOnline; },
    };
    arena.crystalKit = new CrystalKit(crystalApi);
  }

  // EarthKit adapter
  if (arena.earthKit) {
    arena.earthKit.reset();
  } else {
    const earthApi: EarthArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get scene(): Phaser.Scene { return arena; },
      get enemies() { return arena.reachableEnemies; },
      get eKey() { return arena.keyFor('earth', arena.eKey); },
      get fKey() { return arena.keyFor('earth', arena.fKey); },
      get rKey() { return arena.keyFor('earth', arena.rKey); },
      get qKey() { return arena.keyFor('earth', arena.qKey); },
      get npcCastId() { return arena.npcCastId; },
      get pointerWasDown() { return arena.pointerWasDown; },
      get elementId() { return arena.liveElementFor('earth'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get playerAbilities() { return arena.playerElement.abilities; },
      get abilityBars() { return arena.abilityBars; },
      get isDodging() { return arena.isDodging; },
      set isDodging(v: boolean) { arena.isDodging = v; },
      hasUpgrade: (slot) => arena.hasUpgradeFor('earth', slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      get masteryActive() { return arena.earthMasteryOn && arena.playerIs('earth'); },
      masteryBindFor: (slot) => arena.masteryBindForElement('earth', slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('earth')) PlayerData.addMasteryStat('earth', key, amount);
      },
      earthColor: (owner, base) => arena.skinsKit.earthColor(owner, base),
    };
    arena.earthKit = new EarthKit(earthApi);
    arena.earthKit.reset();
  }

  // ShadowKit adapter
  if (arena.shadowKit) {
    arena.shadowKit.reset();
  } else {
    const shadowApi: ShadowArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene(): Phaser.Scene { return arena; },
      get eKey() { return arena.keyFor('shadow', arena.eKey); },
      get fKey() { return arena.keyFor('shadow', arena.fKey); },
      get rKey() { return arena.keyFor('shadow', arena.rKey); },
      get qKey() { return arena.keyFor('shadow', arena.qKey); },
      get nukeChanneling() { return arena.nukeChanneling; },
      get pointerWasDown() { return arena.pointerWasDown; },
      get isOnline() { return arena.isOnline; },
      get elementId() { return arena.liveElementFor('shadow'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get npcSpeedMult() { return arena.npcSpeedMult; },
      get npcNukeChanneling() { return arena.npcNukeChanneling; },
      set npcNukeChanneling(v: boolean) { arena.npcNukeChanneling = v; },
      get hpBarY() { return arena.hpBarY; },
      get hpBarW() { return arena.hpBarW; },
      get hpBarH() { return arena.hpBarH; },
      hasUpgrade: (slot) => arena.hasUpgradeFor('shadow', slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      shadowColor: (owner, base) => arena.skinsKit.shadowColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      unlockAchievement: (id) => arena.unlockAchievement(id),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      get masteryActive() { return arena.shadowMasteryOn && arena.playerIs('shadow'); },
      masteryBindFor: (slot) => arena.masteryBindForElement('shadow', slot),
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('shadow')) PlayerData.addMasteryStat('shadow', key, amount);
      },
    };
    arena.shadowKit = new ShadowKit(shadowApi);
  }

  if (arena.slimeKit) {
    arena.slimeKit.reset();
  } else {
    const slimeApi: SlimeArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene(): Phaser.Scene { return arena; },
      get eKey() { return arena.keyFor('slime', arena.eKey); },
      get fKey() { return arena.keyFor('slime', arena.fKey); },
      get rKey() { return arena.keyFor('slime', arena.rKey); },
      get qKey() { return arena.keyFor('slime', arena.qKey); },
      get pointerWasDown() { return arena.pointerWasDown; },
      get projectiles() { return arena.projectiles; },
      get projectileRegistry() { return arena.techProjReg; },
      get elementId() { return arena.liveElementFor('slime'); },
      get npcElementId() { return arena.npcElement.id; },
      get bounds() { return arena.physics.world.bounds; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      get playerDodging() { return arena.isDodging; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      acidColor: (owner, base) => arena.skinsKit.acidColor(owner, base),
      hasUpgrade: (owner, slot) => (owner === 'player' ? arena.hasUpgradeFor('slime', slot) : arena.hasNpcUpgrade(slot)),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      broadcast: (id) => arena.broadcastMasteryCast(id),
      get masteryActive() { return arena.slimeMasteryOn && arena.playerIs('slime'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'slime'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('slime', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('slime')) PlayerData.addMasteryStat('slime', key, amount);
      },
      recordMasteryBest: (key, value) => {
        if (arena.playerIs('slime')) PlayerData.recordMasteryBest('slime', key, value);
      },
    };
    arena.slimeKit = new SlimeKit(slimeApi);
  }

  arena.soundKit.reset();

}

/** MutationKit, SummonerKit and the state of the original seventeen mutations. */
export function resetLegacyMutations(arena: ArenaScene): void {
  // The later mutations. Built once, reset every match like every other kit —
  // it decides for itself whether any of the twenty it owns are actually on.
  if (!arena.mutationKit) {
    const mutApi: MutationArenaApi = {
      get scene() { return arena as Phaser.Scene; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get gameEnded() { return arena.gameEnded; },
      addEnemy: (f) => { arena.enemies.push(f); arena.enemyGroup.add(f, true); },
      removeEnemy: (f) => {
        arena.enemies = arena.enemies.filter((e) => e !== f);
        arena.enemyGroup.remove(f, false, false);
      },
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      spawnDamageNumber: (x, y, a) => arena.spawnDamageNumber(x, y, a),
      setStatusIndicator: (id, st) => arena.setStatusIndicator(id, st),
    };
    arena.mutationKit = new MutationKit(mutApi);
  }
  arena.mutationKit.reset();
  // Two layers the original mutations' art is repainted onto each frame — see
  // src/mutations/LegacyMutationArt.ts for why they stopped being flat shapes.
  // Under the fighters (the enemy rides the dinosaur), and over them (the ball).
  arena.legacyMutationGfx = arena.add.graphics().setDepth(4);
  arena.legacyMutationTopGfx = arena.add.graphics().setDepth(9);

  arena.mutations = new Set();
  arena.starredMutations = new Set();
  arena.moltenSpawnAccum = 0;
  arena.moltenLastNpcX = 0;
  arena.moltenLastNpcY = 0;
  arena.blusteryProximityAccum = 0;
  arena.blusteryBonusSpeedMult = 1;
  arena.blusteryDodgeChanceTarget = 0;
  for (const sh of arena.titanicShields) sh.sprite.destroy();
  arena.titanicShields = [];
  arena.titanicOrbitAngle = 0;
  arena.parasiticRegenAccum = 0;
  arena.parasiticLastPlayerHp = 0;
  arena.chaosExplodeAccum = 0;
  arena.abyssInvincibleUntil = 0;
  arena.abyssNextActivateAt = 0;
  arena.abyssTrailSpawnAccum = 0;
  arena.tinkerSpawnAccum = 0;
  for (const b of arena.tinkerBuildings) arena.destroyTinkerBuilding(b);
  arena.tinkerBuildings = [];
  arena.phantomNextTeleportAt = 0;
  arena.phantomInvisibleUntil = 0;
  arena.painTriggered = false;
  arena.painInvincUntil = 0;
  if (arena.painLabel) { arena.painLabel.destroy(); arena.painLabel = null; }
  // Scene restart already destroyed the tree's display objects, hitbox, and
  // the old enemyGroup — just drop the stale reference (don't touch the group).
  arena.clotTree = null;
  if (arena.clotLink) { arena.clotLink.destroy(); arena.clotLink = null; }
  for (const p of arena.clotProjectiles) p.sprite.destroy();
  arena.clotProjectiles = [];
  arena.clotBurstAccum = 0;
  for (const m of arena.encroachMines) { m.sprite.destroy(); m.inner.destroy(); }
  arena.encroachMines = [];
  arena.encroachSlowStacks = [];
  arena.encroachLastPlayerHp = 0;
  if (arena.encroachWallGfx) { arena.encroachWallGfx.destroy(); arena.encroachWallGfx = null; }
  for (const b of arena.empyreonBeams) b.sprite.destroy();
  arena.empyreonBeams = [];
  arena.empyreonNextBeamAt = 0;
  arena.empyreonBeamOrientation = 'h';
  arena.empyreonPhase2 = false;
  arena.empyreonNextTeleportAt = 0;
  for (const t of arena.archfiendTridents) t.sprite.destroy();
  arena.archfiendTridents = [];
  arena.archfiendNextBarrageAt = 0;
  arena.archfiendPhase2 = false;
  arena.archfiendFirePoolAccum = 0;
  if (!arena.summonerKit) {
    const summonerApi: SummonerArenaApi = {
      get scene() { return arena as Phaser.Scene; },
      get player() { return arena.player as Fighter; },
      get npc() { return arena.npc as Fighter; },
      plantTargets: () => arena.lifeKit.getPlantTargets('player'),
      addEnemy: (f) => arena.addMapEnemy(f),
      removeEnemy: (f) => arena.removeMapEnemy(f),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      spawnDamageNumber: (x, y, a) => arena.spawnDamageNumber(x, y, a),
      spawnToxicPuddle: (x, y, r, ms) => arena.spawnToxicPuddle(x, y, r, ms),
    };
    arena.summonerKit = new SummonerKit(summonerApi);
  }
  arena.summonerKit.reset();
  if (arena.nuclearText) { arena.nuclearText.destroy(); arena.nuclearText = null; }
  arena.nuclearStartedAt = 0;
  arena.nuclearDurationMs = 0;
  arena.nuclearDetonated = false;
  if (arena.amberDino) {
    arena.amberDino.sprite.destroy();
    arena.amberDino.hpBg.destroy();
    arena.amberDino.hpBar.destroy();
    arena.amberDino.hpLabel.destroy();
    arena.amberDino = null;
  }
  if (arena.amberMountRing) { arena.amberMountRing.destroy(); arena.amberMountRing = null; }
  if (arena.amberBreathGfx) { arena.amberBreathGfx.destroy(); arena.amberBreathGfx = null; }
  arena.amberAttackAccum = 0;
  arena.amberAttackKind = 0;
  arena.amberBreathActive = false;
  arena.amberBreathEndAt = 0;
  arena.amberBreathTickAccum = 0;
  arena.amberSlowStacks = [];
  arena.amberPlayerBleedUntil = 0;
  arena.amberPlayerBleedTickAccum = 0;
  for (const w of arena.apprehensionMazeWalls) w.rect.destroy();
  arena.apprehensionMazeWalls = [];
  if (arena.apprehensionFogRT) { arena.apprehensionFogRT.destroy(); arena.apprehensionFogRT = null; }
  if (arena.apprehensionFogEraser) { arena.apprehensionFogEraser.destroy(); arena.apprehensionFogEraser = null; }
  if (arena.apprehensionEyeSprite) { arena.apprehensionEyeSprite.destroy(); arena.apprehensionEyeSprite = null; }
  arena.apprehensionPhase2 = false;
  arena.apprehensionNpcLitByFlashlight = false;
  arena.apprehensionNextTeleportAt = 0;
  // Wither mutation reset
  arena.playerWitherStacks = 0;
  arena.playerWitherTickAccum = 0;
  arena.witherTickInProgress = false;
  if (arena.playerWitherAura) { arena.playerWitherAura.destroy(); arena.playerWitherAura = null; }
  // Honor mutation reset
  arena.honorPlayerTally = 0;
  arena.honorNpcTally = 0;
  arena.honorPlayerCdUntil = 0;
  arena.honorNpcCdUntil = 0;
  for (const t of arena.honorPlayerTallyTexts) t.destroy();
  arena.honorPlayerTallyTexts = [];
  for (const t of arena.honorNpcTallyTexts) t.destroy();
  arena.honorNpcTallyTexts = [];
  // Golf mutation reset
  if (arena.golfBall) { arena.golfBall.sprite.destroy(); arena.golfBall = null; }
  if (arena.golfBallSpeedLabel) { arena.golfBallSpeedLabel.destroy(); arena.golfBallSpeedLabel = null; }

}

/** Magnet through Fate — every legacy kit after the mutations. */
export function setUpLaterKits(arena: ArenaScene): void {
  // Magnet kit
  if (arena.magnetKit) {
    arena.magnetKit.reset();
  } else {
    const magnetApi: MagnetArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene(): Phaser.Scene { return arena; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('magnet', arena.eKey); },
      get fKey() { return arena.keyFor('magnet', arena.fKey); },
      get rKey() { return arena.keyFor('magnet', arena.rKey); },
      get qKey() { return arena.keyFor('magnet', arena.qKey); },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get elementId() { return arena.liveElementFor('magnet'); },
      get npcElementId() { return arena.npcElement.id; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      get playerAbilities() { return arena.playerElement.abilities; },
      get abilityBars() { return arena.abilityBars; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      blockHuskShot: (x, y, r) => arena.isInvasion && arena.invasionKit.blockShotNear(x, y, r),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      hasUpgrade: (owner, slot) => (owner === 'player' ? arena.hasUpgradeFor('magnet', slot) : arena.hasNpcUpgrade(slot)),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      broadcast: (id) => arena.broadcastMasteryCast(id),
      magnetColor: (owner, base) => arena.skinsKit.magnetColor(owner, base),
      deflectHuskShots: (x, y, r, rad, seen) => (arena.isInvasion ? arena.invasionKit.deflectShotsNear(x, y, r, rad, seen) : 0),
      get masteryActive() { return arena.magnetMasteryOn && arena.playerIs('magnet'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'magnet'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('magnet', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('magnet')) PlayerData.addMasteryStat('magnet', key, amount);
      },
    };
    arena.magnetKit = new MagnetKit(magnetApi);
  }

  // Metal kit
  if (arena.metalKit) {
    arena.metalKit.reset();
  } else {
    const metalApi: MetalArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene(): Phaser.Scene { return arena; },
      get eKey() { return arena.keyFor('metal', arena.eKey); },
      get fKey() { return arena.keyFor('metal', arena.fKey); },
      get rKey() { return arena.keyFor('metal', arena.rKey); },
      get qKey() { return arena.keyFor('metal', arena.qKey); },
      get pointerWasDown() { return arena.pointerWasDown; },
      get elementId() { return arena.liveElementFor('metal'); },
      get npcElementId() { return arena.npcElement.id; },
      get npcCastId() { return arena.npcCastId; },
      metalColor: (owner, base) => arena.skinsKit.metalColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      hasUpgrade: (slot) => arena.hasUpgradeFor('metal', slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      spawnDamageNumber: (x, y, a) => arena.spawnDamageNumber(x, y, a),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      get projectiles() { return arena.projectiles; },
      get masteryActive() { return arena.metalMasteryOn && arena.playerIs('metal'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'metal'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('metal', slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('metal')) PlayerData.addMasteryStat('metal', key, amount);
      },
    };
    arena.metalKit = new MetalKit(metalApi);
  }

  // Plasma kit
  if (arena.plasmaKit) {
    arena.plasmaKit.reset();
  } else {
    const plasmaApi: PlasmaArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene(): Phaser.Scene { return arena; },
      get eKey() { return arena.keyFor('plasma', arena.eKey); },
      get rKey() { return arena.keyFor('plasma', arena.rKey); },
      get fKey() { return arena.keyFor('plasma', arena.fKey); },
      get qKey() { return arena.keyFor('plasma', arena.qKey); },
      get nukeChanneling() { return arena.nukeChanneling; },
      get pointerWasDown() { return arena.pointerWasDown; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get elementId() { return arena.liveElementFor('plasma'); },
      get npcElementId() { return arena.npcElement.id; },
      get npcCastId() { return arena.npcCastId; },
      plasmaColor: (owner, base) => arena.skinsKit.plasmaColor(owner, base),
      hasUpgrade: (slot) => arena.hasUpgradeFor('plasma', slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      spawnDamageNumber: (x, y, a) => arena.spawnDamageNumber(x, y, a),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (mx, my) => arena.buildPlayerContext(mx, my),
      dealAoeDamage: (cx, cy, radius, damage, owner) => arena.dealAoeDamageFromOwner(cx, cy, radius, damage, owner),
      get masteryActive() { return arena.plasmaMasteryOn && arena.playerIs('plasma'); },
      get npcMasteryActive() { return arena.npcMasteryActive && arena.npcElement.id === 'plasma'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('plasma', slot),
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('plasma')) PlayerData.addMasteryStat('plasma', key, amount);
      },
    };
    arena.plasmaKit = new PlasmaKit(plasmaApi);
  }

  // ── Gunpowder kit ─────────────────────────────────────────
  if (arena.gunpowderKit) {
    arena.gunpowderKit.reset();
  } else {
    const gunpowderApi: GunpowderArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene(): Phaser.Scene { return arena; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('gunpowder', arena.eKey); },
      get fKey() { return arena.keyFor('gunpowder', arena.fKey); },
      get rKey() { return arena.keyFor('gunpowder', arena.rKey); },
      get qKey() { return arena.keyFor('gunpowder', arena.qKey); },
      get nukeChanneling() { return arena.nukeChanneling; },
      get pointerWasDown() { return arena.pointerWasDown; },
      get elementId() { return arena.liveElementFor('gunpowder'); },
      get npcElementId() { return arena.npcElement.id; },
      get npcCastId() { return arena.npcCastId; },
      gunpowderColor: (owner, base) => arena.skinsKit.gunpowderColor(owner, base),
      get isDodging() { return arena.isDodging; },
      set isDodging(v: boolean) { arena.isDodging = v; },
      hasUpgrade: (slot) => arena.hasUpgradeFor('gunpowder', slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      applyNpcSpeedMult: (f) => { arena.npcSpeedMult *= f; },
      applyPlayerSpeedMult: (f) => { arena.playerSpeedMult *= f; },
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      spawnDamageNumber: (x, y, a) => arena.spawnDamageNumber(x, y, a),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      spawnFloatingText: (x, y, t, c) => arena.spawnFloatingText(x, y, t, c),
      dealAoeDamageFromOwner: (x, y, r, d, o, ex) => arena.dealAoeDamageFromOwner(x, y, r, d, o, ex),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      buildNpcContext: (x, y) => arena.buildNpcContext(x, y),
      get masteryActive() { return arena.gunpowderMasteryOn && arena.playerIs('gunpowder'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'gunpowder'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('gunpowder', slot),
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('gunpowder')) PlayerData.addMasteryStat('gunpowder', key, amount);
      },
      recordMasteryBestStat: (key, value) => {
        if (arena.playerIs('gunpowder')) PlayerData.recordMasteryBest('gunpowder', key, value);
      },
      getMasteryStat: (key) => PlayerData.getMasteryStat('gunpowder', key),
    };
    arena.gunpowderKit = new GunpowderKit(gunpowderApi);
  }

  // ── Justice kit ───────────────────────────────────────────
  if (arena.justiceKit) {
    arena.justiceKit.reset();
  } else {
    const justiceApi: JusticeArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('justice', arena.eKey); },
      get rKey() { return arena.keyFor('justice', arena.rKey); },
      get fKey() { return arena.keyFor('justice', arena.fKey); },
      get qKey() { return arena.keyFor('justice', arena.qKey); },
      get pointerWasDown() { return arena.pointerWasDown; },
      get elementId() { return arena.liveElementFor('justice'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      justiceColor: (owner, base) => arena.skinsKit.justiceColor(owner, base),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      dealAoeDamageFromOwner: (x, y, r, d, o, ex) => arena.dealAoeDamageFromOwner(x, y, r, d, o, ex),
      getNearestEnemy: (x, y) => arena.getNearestEnemy(x, y),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setHudForm: (form) => arena.justiceSetHudForm(form),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      hasUpgrade: (slot) => arena.hasUpgradeFor('justice', slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
      get masteryActive() { return arena.justiceMasteryOn && arena.playerIs('justice'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'justice'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('justice', slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('justice')) PlayerData.addMasteryStat('justice', key, amount);
      },
      recordMasteryBestStat: (key, value) => {
        if (arena.playerIs('justice')) PlayerData.recordMasteryBest('justice', key, value);
      },
    };
    arena.justiceKit = new JusticeKit(justiceApi);
  }

  // ── Dream kit ─────────────────────────────────────────────
  if (arena.dreamKit) {
    arena.dreamKit.reset();
  } else {
    const dreamApi: DreamArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get eKey() { return arena.keyFor('dream', arena.eKey); },
      get rKey() { return arena.keyFor('dream', arena.rKey); },
      get fKey() { return arena.keyFor('dream', arena.fKey); },
      get qKey() { return arena.keyFor('dream', arena.qKey); },
      get elementId() { return arena.liveElementFor('dream'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      dreamColor: (owner, base) => arena.skinsKit.dreamColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      broadcast: (id) => arena.broadcastMasteryCast(id),
      relabelCard: (id, name, desc) => arena.relabelAbilityCard(id, name, desc),
      hasUpgrade: (owner, slot) => (owner === 'player' ? arena.hasUpgradeFor('dream', slot) : arena.hasNpcUpgrade(slot)),
      get masteryActive() { return arena.dreamMasteryOn && arena.playerIs('dream'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'dream'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('dream', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('dream')) PlayerData.addMasteryStat('dream', key, amount);
      },
    };
    arena.dreamKit = new DreamKit(dreamApi);
  }

  // ── Paint kit (element id `chalk`) ───────────────────────
  if (arena.chalkKit) {
    arena.chalkKit.reset();
  } else {
    const chalkApi: PaintArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('chalk', arena.eKey); },
      get rKey() { return arena.keyFor('chalk', arena.rKey); },
      get fKey() { return arena.keyFor('chalk', arena.fKey); },
      get qKey() { return arena.keyFor('chalk', arena.qKey); },
      get pointerWasDown() { return arena.pointerWasDown; },
      get rightPointerWasDown() { return arena.rightPointerWasDown; },
      get elementId() { return arena.liveElementFor('chalk'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get isInvasion() { return arena.isInvasion; },
      get abilityBars() { return arena.abilityBars; },
      paintColor: (owner, base) => arena.skinsKit.chalkColor(owner, base),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      getNearestEnemy: (x, y) => arena.getNearestEnemy(x, y),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      get masteryActive() { return arena.chalkMasteryOn && arena.playerIs('chalk'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'chalk'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('chalk', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('chalk')) PlayerData.addMasteryStat('chalk', key, amount);
      },
      get isOnline() { return arena.isOnline; },
      sendPaintMsg: (msg) => Net.send(msg),
      hasUpgrade: (slot) => arena.hasUpgradeFor('chalk', slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
    };
    arena.chalkKit = new PaintKit(chalkApi);
  }

  // ── Wax kit (test element) ────────────────────────────────
  if (arena.waxKit) {
    arena.waxKit.reset();
  } else {
    const waxApi: WaxArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get eKey() { return arena.keyFor('wax', arena.eKey); },
      get rKey() { return arena.keyFor('wax', arena.rKey); },
      get fKey() { return arena.keyFor('wax', arena.fKey); },
      get qKey() { return arena.keyFor('wax', arena.qKey); },
      get pointerWasDown() { return arena.pointerWasDown; },
      get elementId() { return arena.liveElementFor('wax'); },
      get npcElementId() { return arena.npcElement.id; },
      get npcAutonomous() { return !arena.isOnline; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      waxColor: (owner, base) => arena.skinsKit.waxColor(owner, base),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      hasUpgrade: (slot) => arena.hasUpgradeFor('wax', slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
      broadcastSpecialCast: (id) => arena.broadcastMasteryCast(id),
      get masteryActive() { return arena.waxMasteryOn && arena.playerIs('wax'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'wax'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('wax', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('wax')) PlayerData.addMasteryStat('wax', key, amount);
      },
    };
    arena.waxKit = new WaxKit(waxApi);
  }

  // ── Clay kit (test element) ───────────────────────────────
  if (arena.clayKit) {
    arena.clayKit.reset();
  } else {
    const clayApi: ClayArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get projectiles() { return arena.projectiles; },
      get projectileRegistry() { return arena.techProjReg; },
      get eKey() { return arena.keyFor('clay', arena.eKey); },
      get rKey() { return arena.keyFor('clay', arena.rKey); },
      get fKey() { return arena.keyFor('clay', arena.fKey); },
      get qKey() { return arena.keyFor('clay', arena.qKey); },
      get pointerWasDown() { return arena.pointerWasDown; },
      get elementId() { return arena.liveElementFor('clay'); },
      get npcElementId() { return arena.npcElement.id; },
      get npcAutonomous() { return !arena.isOnline; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      clayColor: (owner, base) => arena.skinsKit.clayColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      purgeDebuffs: (f) => arena.purgeDebuffs(f),
      hasUpgrade: (slot) => arena.hasUpgradeFor('clay', slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
      get masteryActive() { return arena.clayMasteryOn && arena.playerIs('clay'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'clay'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('clay', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('clay')) PlayerData.addMasteryStat('clay', key, amount);
      },
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
    };
    arena.clayKit = new ClayKit(clayApi);
  }

  // ── Magma kit (test element) ──────────────────────────────
  if (arena.magmaKit) {
    arena.magmaKit.reset();
  } else {
    const magmaApi: MagmaArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get eKey() { return arena.keyFor('magma', arena.eKey); },
      get rKey() { return arena.keyFor('magma', arena.rKey); },
      get fKey() { return arena.keyFor('magma', arena.fKey); },
      get qKey() { return arena.keyFor('magma', arena.qKey); },
      get projectiles() { return arena.projectiles; },
      get lastDodgeAt() { return arena.lastDodgeAt; },
      get pointerWasDown() { return arena.pointerWasDown; },
      get elementId() { return arena.liveElementFor('magma'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      magmaColor: (owner, base) => arena.skinsKit.magmaColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      getNearestEnemy: (x, y) => arena.getNearestEnemy(x, y),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      get masteryActive() { return arena.magmaMasteryOn && arena.playerIs('magma'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'magma'; },
      barFor: (id) => arena.abilityBars.find((e) => e.abilityId === id),
    };
    arena.magmaKit = new MagmaKit(magmaApi);
  }

  // ── Illusion kit (test element) ───────────────────────────
  if (arena.illusionKit) {
    arena.illusionKit.reset();
  } else {
    const illusionApi: IllusionArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('illusion', arena.eKey); },
      get rKey() { return arena.keyFor('illusion', arena.rKey); },
      get fKey() { return arena.keyFor('illusion', arena.fKey); },
      get qKey() { return arena.keyFor('illusion', arena.qKey); },
      get pointerWasDown() { return arena.pointerWasDown; },
      get elementId() { return arena.liveElementFor('illusion'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get isOnline() { return arena.isOnline && !arena.isInvasion; },
      get isInvasion() { return arena.isInvasion; },
      illusionColor: (owner, base) => arena.skinsKit.illusionColor(owner, base),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      getNearestEnemy: (x, y) => arena.getNearestEnemy(x, y),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      sendIllusionMsg: (msg) => Net.send(msg),
      get masteryActive() { return arena.illusionMasteryOn && arena.playerIs('illusion'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'illusion'; },
      hasUpgrade: (slot) => arena.hasUpgradeFor('illusion', slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
      masteryBindFor: (slot) => arena.masteryBindForElement('illusion', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('illusion')) PlayerData.addMasteryStat('illusion', key, amount);
      },
    };
    arena.illusionKit = new IllusionKit(illusionApi);
  }

  // ── Depths kit (test element) ─────────────────────────────
  if (arena.depthsKit) {
    arena.depthsKit.reset();
  } else {
    const depthsApi: DepthsArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('depths', arena.eKey); },
      get rKey() { return arena.keyFor('depths', arena.rKey); },
      get fKey() { return arena.keyFor('depths', arena.fKey); },
      get qKey() { return arena.keyFor('depths', arena.qKey); },
      get pointerWasDown() { return arena.pointerWasDown; },
      get elementId() { return arena.liveElementFor('depths'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      depthsColor: (owner, base) => arena.skinsKit.depthsColor(owner, base),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      getNearestEnemy: (x, y) => arena.getNearestEnemy(x, y),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      get masteryActive() { return arena.depthsMasteryOn && arena.playerIs('depths'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'depths'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('depths', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('depths')) PlayerData.addMasteryStat('depths', key, amount);
      },
      hasUpgrade: (slot) => arena.hasUpgradeFor('depths', slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
    };
    arena.depthsKit = new DepthsKit(depthsApi);
  }

  // ── Wood kit (element id `gluttony`, test element) ────────
  if (arena.gluttonyKit) {
    arena.gluttonyKit.reset();
  } else {
    const gluttonyApi: GluttonyArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get eKey() { return arena.keyFor('gluttony', arena.eKey); },
      get rKey() { return arena.keyFor('gluttony', arena.rKey); },
      get fKey() { return arena.keyFor('gluttony', arena.fKey); },
      get qKey() { return arena.keyFor('gluttony', arena.qKey); },
      get elementId() { return arena.liveElementFor('gluttony'); },
      get npcElementId() { return arena.npcElement.id; },
      get bounds() { return arena.physics.world.bounds; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      get projectiles() { return arena.projectiles; },
      get projectileRegistry() { return arena.techProjReg; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      gluttonyColor: (owner, base) => arena.skinsKit.gluttonyColor(owner, base),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      broadcast: (id) => arena.broadcastMasteryCast(id),
      coopTeammates: () => (arena.isInvasion && arena.isOnline ? arena.invasionCoopKit?.teammates() ?? [] : []),
      sendWoodGift: (slot, sap, heal, brewMs) => arena.invasionCoopKit?.sendWoodGift(slot, sap, heal, brewMs),
      hasUpgrade: (owner, slot) => (owner === 'player' ? arena.hasUpgradeFor('gluttony', slot) : arena.hasNpcUpgrade(slot)),
      get masteryActive() { return arena.gluttonyMasteryOn && arena.playerIs('gluttony'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'gluttony'; },
    };
    arena.gluttonyKit = new GluttonyKit(gluttonyApi);
  }

  // ── Pressure kit (test element) ───────────────────────────
  if (arena.pressureKit) {
    arena.pressureKit.reset();
  } else {
    const pressureApi: PressureArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get eKey() { return arena.keyFor('pressure', arena.eKey); },
      get rKey() { return arena.keyFor('pressure', arena.rKey); },
      get fKey() { return arena.keyFor('pressure', arena.fKey); },
      get qKey() { return arena.keyFor('pressure', arena.qKey); },
      get elementId() { return arena.liveElementFor('pressure'); },
      get npcElementId() { return arena.npcElement.id; },
      get bounds() { return arena.physics.world.bounds; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      pressureColor: (owner, base) => arena.skinsKit.pressureColor(owner, base),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      broadcast: (id) => arena.broadcastMasteryCast(id),
      hasUpgrade: (owner, slot) => (owner === 'player' ? arena.hasUpgradeFor('pressure', slot) : arena.hasNpcUpgrade(slot)),
      // No mastery exists yet; the rig's tell is ready for one.
      get masteryActive() { return false; },
      get npcMasteryActive() { return false; },
    };
    arena.pressureKit = new PressureKit(pressureApi);
  }

  // ── Astra kit (test element) ──────────────────────────────
  if (arena.astraKit) {
    arena.astraKit.reset();
  } else {
    const astraApi: AstraArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get eKey() { return arena.keyFor('astra', arena.eKey); },
      get rKey() { return arena.keyFor('astra', arena.rKey); },
      get fKey() { return arena.keyFor('astra', arena.fKey); },
      get qKey() { return arena.keyFor('astra', arena.qKey); },
      get elementId() { return arena.liveElementFor('astra'); },
      get npcElementId() { return arena.npcElement.id; },
      get bounds() { return arena.physics.world.bounds; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      get worldW() { return arena.scale.width; },
      get projectiles() { return arena.projectiles; },
      get projectileRegistry() { return arena.techProjReg; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      purgeSummons: (x, y, r, except) => arena.purgeSummonsInCircle(x, y, r, except),
      astraColor: (owner, base) => arena.skinsKit.astraColor(owner, base),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      broadcast: (id) => arena.broadcastMasteryCast(id),
      relabelCard: (id, name, desc) => arena.relabelAbilityCard(id, name, desc),
    };
    arena.astraKit = new AstraKit(astraApi);
  }

  // ── Memory kit (test element) ─────────────────────────────
  if (arena.memoryKit) {
    arena.memoryKit.reset();
  } else {
    const memoryApi: MemoryArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get eKey() { return arena.keyFor('memory', arena.eKey); },
      get rKey() { return arena.keyFor('memory', arena.rKey); },
      get fKey() { return arena.keyFor('memory', arena.fKey); },
      get qKey() { return arena.keyFor('memory', arena.qKey); },
      get elementId() { return arena.liveElementFor('memory'); },
      get npcElementId() { return arena.npcElement.id; },
      get bounds() { return arena.physics.world.bounds; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      get worldW() { return arena.scale.width; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      memoryColor: (owner, base) => arena.skinsKit.memoryColor(owner, base),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      buildNpcContext: (x, y) => arena.buildNpcContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      broadcast: (id) => arena.broadcastMasteryCast(id),
      rebirthDrain: (owner) => arena.memoryRebirthDrain(owner),
      hasUpgrade: (owner, slot) => (owner === 'player' ? arena.hasUpgradeFor('memory', slot) : arena.hasNpcUpgrade(slot)),
      hudRects: () => ({
        hpGauge: { x: arena.scale.width / 2 - arena.hpBarW / 2, y: arena.hpBarY - arena.hpBarH / 2, w: arena.hpBarW, h: arena.hpBarH },
        cards: arena.abilityBars.filter((b) => b.fill.visible).map((b) => ({
          x: b.fill.x, y: b.fill.y - b.fill.height / 2, w: b.maxWidth, h: b.fill.height,
        })),
      }),
    };
    arena.memoryKit = new MemoryKit(memoryApi);
  }

  // ── String kit (test element) ─────────────────────────────
  if (arena.stringKit) {
    arena.stringKit.reset();
  } else {
    const stringApi: StringArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get projectiles() { return arena.projectiles; },
      get projectileRegistry() { return arena.techProjReg; },
      get eKey() { return arena.keyFor('string', arena.eKey); },
      get rKey() { return arena.keyFor('string', arena.rKey); },
      get fKey() { return arena.keyFor('string', arena.fKey); },
      get qKey() { return arena.keyFor('string', arena.qKey); },
      get upKey() { return arena.keyFor('string', arena.dummyUpKey); },
      get downKey() { return arena.keyFor('string', arena.dummyDownKey); },
      get leftKey() { return arena.keyFor('string', arena.dummyLeftKey); },
      get rightKey() { return arena.keyFor('string', arena.dummyRightKey); },
      get elementId() { return arena.liveElementFor('string'); },
      get npcElementId() { return arena.npcElement.id; },
      get bounds() { return arena.physics.world.bounds; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      get worldW() { return arena.scale.width; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      hasUpgrade: (owner, slot) => (owner === 'player' ? arena.hasUpgradeFor('string', slot) : arena.hasNpcUpgrade(slot)),
      huskShots: () => (arena.isInvasion ? arena.invasionKit.liveShots() : []),
      stringColor: (owner, base) => arena.skinsKit.stringColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      buildNpcContext: (x, y) => arena.buildNpcContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      broadcast: (id) => arena.broadcastMasteryCast(id),
      addBodySection: (owner, f) => (owner === 'npc' ? arena.addMapEnemy(f) : arena.playerParts.add(f)),
      removeBodySection: (owner, f) => (owner === 'npc' ? arena.removeMapEnemy(f) : arena.playerParts.remove(f, false, false)),
    };
    arena.stringKit = new StringKit(stringApi);
  }

  // ── Ink kit (test element) ────────────────────────────────
  if (arena.inkKit) {
    arena.inkKit.reset();
  } else {
    const inkApi: InkArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get eKey() { return arena.keyFor('ink', arena.eKey); },
      get rKey() { return arena.keyFor('ink', arena.rKey); },
      get fKey() { return arena.keyFor('ink', arena.fKey); },
      get qKey() { return arena.keyFor('ink', arena.qKey); },
      get elementId() { return arena.liveElementFor('ink'); },
      get npcElementId() { return arena.npcElement.id; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      inkColor: (owner, base) => arena.skinsKit.inkColor(owner, base),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      broadcast: (id) => arena.broadcastMasteryCast(id),
      hasUpgrade: (owner, slot) => (owner === 'player' ? arena.hasUpgradeFor('ink', slot) : arena.hasNpcUpgrade(slot)),
      // No mastery exists yet; the rig's tell is ready for one.
      get masteryActive() { return false; },
      get npcMasteryActive() { return false; },
      setKeyShuffle: (order) => arena.setInkKeyShuffle(order),
      get hudCards() { return arena.inkHudCards; },
    };
    arena.inkKit = new InkKit(inkApi);
  }

  // ── Devotion kit (id `passion`) ───────────────────────────
  if (arena.passionKit) {
    arena.passionKit.reset();
  } else {
    const passionApi: PassionArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get projectiles() { return arena.projectiles; },
      get projectileRegistry() { return arena.techProjReg; },
      get eKey() { return arena.keyFor('passion', arena.eKey); },
      get rKey() { return arena.keyFor('passion', arena.rKey); },
      get fKey() { return arena.keyFor('passion', arena.fKey); },
      get qKey() { return arena.keyFor('passion', arena.qKey); },
      get pointerWasDown() { return arena.pointerWasDown; },
      get elementId() { return arena.liveElementFor('passion'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get isOnline() { return arena.isOnline && !arena.isInvasion; },
      get isInvasion() { return arena.isInvasion; },
      get bossFight() { return arena.isBossFight || !!arena.worldBossId; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      huskShotsNear: (x, y, r) => (arena.isInvasion ? arena.invasionKit.huskShotsNear(x, y, r) : []),
      passionColor: (owner, base) => arena.skinsKit.passionColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      hasUpgrade: (owner, slot) => (owner === 'player' ? arena.hasUpgradeFor('passion', slot) : arena.hasNpcUpgrade(slot)),
      purgeDebuffs: (f) => arena.purgeDebuffs(f),
      disarmHuskShotsNear: (x, y, r, dmg, spd, color) => (arena.isInvasion
        ? arena.invasionKit.disarmShotsNear(x, y, r, dmg, spd, color) : []),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      get masteryActive() { return arena.passionMasteryOn && arena.playerIs('passion'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'passion'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('passion', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('passion')) PlayerData.addMasteryStat('passion', key, amount);
      },
      get pointer() { return { x: arena.input.activePointer.worldX, y: arena.input.activePointer.worldY }; },
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
    };
    arena.passionKit = new PassionKit(passionApi);
  }

  // ── Ruin kit (test element) ───────────────────────────────
  if (arena.ruinKit) {
    arena.ruinKit.reset();
  } else {
    const ruinApi: RuinArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('ruin', arena.eKey); },
      get rKey() { return arena.keyFor('ruin', arena.rKey); },
      get fKey() { return arena.keyFor('ruin', arena.fKey); },
      get qKey() { return arena.keyFor('ruin', arena.qKey); },
      get pointerWasDown() { return arena.pointerWasDown; },
      get elementId() { return arena.liveElementFor('ruin'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      ruinColor: (owner, base) => arena.skinsKit.ruinColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      getNearestEnemy: (x, y) => arena.getNearestEnemy(x, y),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      purgeSummons: (x, y, r, except, report) => arena.purgeSummonsInCircle(x, y, r, except, report),
      shredRegisteredProjectiles: (owner, x, y, r) => {
        const found = arena.techProjReg.within(owner, x, y, r);
        for (const p of found) arena.techProjReg.steal(p);
        return found.length;
      },
      hasUpgrade: (slot) => arena.hasUpgradeFor('ruin', slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
      get masteryActive() { return arena.ruinMasteryOn && arena.playerIs('ruin'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'ruin'; },
      get isOnline() { return arena.isOnline && !arena.isInvasion; },
      masteryBindFor: (slot) => arena.masteryBindForElement('ruin', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('ruin')) PlayerData.addMasteryStat('ruin', key, amount);
      },
      recordMasteryBestStat: (key, value) => {
        if (arena.playerIs('ruin')) PlayerData.recordMasteryBest('ruin', key, value);
      },
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      revertForms: (f) => arena.revertFormsOn(f),
    };
    arena.ruinKit = new RuinKit(ruinApi);
  }

  // ── Sand kit (test element, id `dune`) ────────────────────
  if (arena.sandKit) {
    arena.sandKit.reset();
  } else {
    const sandApi: SandArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get eKey() { return arena.keyFor('dune', arena.eKey); },
      get rKey() { return arena.keyFor('dune', arena.rKey); },
      get fKey() { return arena.keyFor('dune', arena.fKey); },
      get qKey() { return arena.keyFor('dune', arena.qKey); },
      get spaceKey() { return arena.keyFor('dune', arena.spaceKey); },
      get pointerWasDown() { return arena.pointerWasDown; },
      get elementId() { return arena.liveElementFor('dune'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      duneColor: (owner, base) => arena.skinsKit.duneColor(owner, base),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      hasUpgrade: (slot) => arena.hasUpgradeFor('dune', slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
      get masteryActive() { return arena.duneMasteryOn && arena.playerIs('dune'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'dune'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('dune', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('dune')) PlayerData.addMasteryStat('dune', key, amount);
      },
    };
    arena.sandKit = new SandKit(sandApi);
  }

  // ── Paper kit (test element) ──────────────────────────────
  if (arena.paperKit) {
    arena.paperKit.reset();
  } else {
    const paperApi: PaperArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get projectiles() { return arena.projectiles; },
      get projectileRegistry() { return arena.techProjReg; },
      get eKey() { return arena.keyFor('paper', arena.eKey); },
      get rKey() { return arena.keyFor('paper', arena.rKey); },
      get fKey() { return arena.keyFor('paper', arena.fKey); },
      get qKey() { return arena.keyFor('paper', arena.qKey); },
      get pointerWasDown() { return arena.pointerWasDown; },
      get rightPointerWasDown() { return arena.rightPointerWasDown; },
      get elementId() { return arena.liveElementFor('paper'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get isDodging() { return arena.isDodging; },
      set isDodging(v: boolean) { arena.isDodging = v; },
      paperColor: (owner, base) => arena.skinsKit.paperColor(owner, base),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      get masteryActive() { return arena.paperMasteryOn && arena.playerIs('paper'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'paper'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('paper', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('paper')) PlayerData.addMasteryStat('paper', key, amount);
      },
      recordMasteryBestStat: (key, value) => {
        if (arena.playerIs('paper')) PlayerData.recordMasteryBest('paper', key, value);
      },
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      get isOnline() { return arena.isOnline; },
      hasUpgrade: (slot) => arena.hasUpgradeFor('paper', slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
    };
    arena.paperKit = new PaperKit(paperApi);
  }

  // ── Death kit (test element) ──────────────────────────────
  if (arena.deathKit) {
    arena.deathKit.reset();
  } else {
    const deathApi: DeathArenaApi = {
      skinId: (owner) => arena.skinsKit.skinId(owner),
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get projectiles() { return arena.projectiles; },
      get projectileRegistry() { return arena.techProjReg; },
      get eKey() { return arena.keyFor('death', arena.eKey); },
      get rKey() { return arena.keyFor('death', arena.rKey); },
      get fKey() { return arena.keyFor('death', arena.fKey); },
      get qKey() { return arena.keyFor('death', arena.qKey); },
      get pointerWasDown() { return arena.pointerWasDown; },
      get elementId() { return arena.liveElementFor('death'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get isInvasion() { return arena.isInvasion; },
      get isDodging() { return arena.isDodging; },
      set isDodging(v: boolean) { arena.isDodging = v; },
      deathColor: (owner, base) => arena.skinsKit.deathColor(owner, base),
      hasUpgrade: (slot) => arena.hasUpgradeFor('death', slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
      elementColorOf: (owner) => (owner === 'player' ? arena.playerElement.color : arena.npcElement.color),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      getNearestEnemy: (x, y) => arena.getNearestEnemy(x, y),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      get masteryActive() { return arena.deathMasteryOn && arena.playerIs('death'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'death'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('death', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('death')) PlayerData.addMasteryStat('death', key, amount);
      },
    };
    arena.deathKit = new DeathKit(deathApi);
  }

  // ── Gold kit (element id `fortune`, test element) ─────────
  if (arena.fortuneKit) {
    arena.fortuneKit.reset();
  } else {
    const fortuneApi: FortuneArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get eKey() { return arena.keyFor('fortune', arena.eKey); },
      get rKey() { return arena.keyFor('fortune', arena.rKey); },
      get fKey() { return arena.keyFor('fortune', arena.fKey); },
      get qKey() { return arena.keyFor('fortune', arena.qKey); },
      get elementId() { return arena.liveElementFor('fortune'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      fortuneColor: (owner, base) => arena.skinsKit.fortuneColor(owner, base),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      spendShards: (n) => PlayerData.spendShards(n),
      get shards() { return PlayerData.getShards(); },
      hasUpgrade: (owner, slot) => (owner === 'player' ? arena.hasUpgradeFor('fortune', slot) : arena.hasNpcUpgrade(slot)),
      broadcastMasteryCast: (id) => arena.broadcastMasteryCast(id),
      get masteryActive() { return arena.fortuneMasteryOn && arena.playerIs('fortune'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'fortune'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('fortune', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('fortune')) PlayerData.addMasteryStat('fortune', key, amount);
      },
    };
    arena.fortuneKit = new FortuneKit(fortuneApi);
  }

  // ── Cloth kit (test element) ─────────────────────────────
  if (arena.clothKit) {
    arena.clothKit.reset();
  } else {
    const clothApi: ClothArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get projectiles() { return arena.projectiles; },
      get projectileRegistry() { return arena.techProjReg; },
      get eKey() { return arena.keyFor('cloth', arena.eKey); },
      get rKey() { return arena.keyFor('cloth', arena.rKey); },
      get fKey() { return arena.keyFor('cloth', arena.fKey); },
      get qKey() { return arena.keyFor('cloth', arena.qKey); },
      get upKey() { return arena.keyFor('cloth', arena.dummyUpKey); },
      get downKey() { return arena.keyFor('cloth', arena.dummyDownKey); },
      get leftKey() { return arena.keyFor('cloth', arena.dummyLeftKey); },
      get rightKey() { return arena.keyFor('cloth', arena.dummyRightKey); },
      get elementId() { return arena.liveElementFor('cloth'); },
      get npcElementId() { return arena.npcElement.id; },
      get isDodging() { return arena.isDodging; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      clothColor: (owner, base) => arena.skinsKit.clothColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      broadcast: (id) => arena.broadcastMasteryCast(id),
      hasUpgrade: (owner, slot) => (owner === 'player'
        ? arena.hasUpgradeFor('cloth', slot)
        : arena.hasNpcUpgrade(slot)),
    };
    arena.clothKit = new ClothKit(clothApi);
  }

  // ── Marrow kit (test element) ─────────────────────────────
  if (arena.marrowKit) {
    arena.marrowKit.reset();
  } else {
    const marrowApi: MarrowArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get projectiles() { return arena.projectiles; },
      get projectileRegistry() { return arena.techProjReg; },
      get eKey() { return arena.keyFor('marrow', arena.eKey); },
      get rKey() { return arena.keyFor('marrow', arena.rKey); },
      get fKey() { return arena.keyFor('marrow', arena.fKey); },
      get qKey() { return arena.keyFor('marrow', arena.qKey); },
      get wKey() { return arena.wKey; },
      get aKey() { return arena.aKey; },
      get sKey() { return arena.sKey; },
      get dKey() { return arena.dKey; },
      get isOnline() { return arena.isOnline && !arena.isInvasion; },
      get isInvasion() { return arena.isInvasion; },
      get elementId() { return arena.liveElementFor('marrow'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      marrowColor: (owner, base) => arena.skinsKit.marrowColor(owner, base),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      purgeSummons: (x, y, r, except) => arena.purgeSummonsInCircle(x, y, r, except),
      hasUpgrade: (owner, slot) => (owner === 'player'
        ? arena.hasUpgradeFor('marrow', slot)
        : arena.hasNpcUpgrade(slot)),
      get masteryActive() { return arena.marrowMasteryOn && arena.playerIs('marrow'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'marrow'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('marrow', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('marrow')) PlayerData.addMasteryStat('marrow', key, amount);
      },
      broadcast: (id) => arena.broadcastMasteryCast(id),
    };
    arena.marrowKit = new MarrowKit(marrowApi);
  }

  // ── Tempest kit (test element) ────────────────────────────
  if (arena.tempestKit) {
    arena.tempestKit.reset();
  } else {
    const tempestApi: TempestArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get projectileRegistry() { return arena.techProjReg; },
      get eKey() { return arena.keyFor('tempest', arena.eKey); },
      get rKey() { return arena.keyFor('tempest', arena.rKey); },
      get fKey() { return arena.keyFor('tempest', arena.fKey); },
      get qKey() { return arena.keyFor('tempest', arena.qKey); },
      get elementId() { return arena.liveElementFor('tempest'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get bounds() { return arena.physics.world.bounds; },
      tempestColor: (owner, base) => arena.skinsKit.tempestColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      get masteryActive() { return arena.tempestMasteryOn && arena.playerIs('tempest'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'tempest'; },
      hasUpgrade: (owner, slot) => (owner === 'player' ? arena.hasUpgradeFor('tempest', slot) : arena.hasNpcUpgrade(slot)),
      masteryBindFor: (slot) => arena.masteryBindForElement('tempest', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('tempest')) PlayerData.addMasteryStat('tempest', key, amount);
      },
      broadcast: (id) => arena.broadcastMasteryCast(id),
      get isOnline() { return arena.isOnline && !arena.isInvasion; },
    };
    arena.tempestKit = new TempestKit(tempestApi);
  }

  // ── Myth kit (test element) ───────────────────────────────
  if (arena.mythKit) {
    arena.mythKit.reset();
  } else {
    const mythApi: MythArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get projectiles() { return arena.projectiles; },
      get projectileRegistry() { return arena.techProjReg; },
      get eKey() { return arena.keyFor('myth', arena.eKey); },
      get rKey() { return arena.keyFor('myth', arena.rKey); },
      get fKey() { return arena.keyFor('myth', arena.fKey); },
      get qKey() { return arena.keyFor('myth', arena.qKey); },
      get wKey() { return arena.wKey; },
      get aKey() { return arena.aKey; },
      get sKey() { return arena.sKey; },
      get dKey() { return arena.dKey; },
      get elementId() { return arena.liveElementFor('myth'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get bounds() { return arena.physics.world.bounds; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      get playerAbilities() { return arena.playerElement.abilities; },
      get abilityBars() { return arena.abilityBars; },
      mythColor: (owner, base) => arena.skinsKit.mythColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      broadcastMasteryCast: (id) => arena.broadcastMasteryCast(id),
      hasUpgrade: (owner, slot) => (owner === 'player' ? arena.hasUpgradeFor('myth', slot) : arena.hasNpcUpgrade(slot)),
      get masteryActive() { return arena.mythMasteryOn && arena.playerIs('myth'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'myth'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('myth', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('myth')) PlayerData.addMasteryStat('myth', key, amount);
      },
    };
    arena.mythKit = new MythKit(mythApi);
  }

  // ── Psychic kit (test element) ────────────────────────────
  if (arena.psychicKit) {
    arena.psychicKit.reset();
  } else {
    const psychicApi: PsychicArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get eKey() { return arena.keyFor('psychic', arena.eKey); },
      get rKey() { return arena.keyFor('psychic', arena.rKey); },
      get fKey() { return arena.keyFor('psychic', arena.fKey); },
      get qKey() { return arena.keyFor('psychic', arena.qKey); },
      get elementId() { return arena.liveElementFor('psychic'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      psychicColor: (owner, base) => arena.skinsKit.psychicColor(owner, base),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      sendPsychicMsg: (msg) => Net.send(msg),
      hasUpgrade: (owner, slot) => (owner === 'player'
        ? arena.hasUpgradeFor('psychic', slot)
        : arena.hasNpcUpgrade(slot)),
      get masteryActive() { return arena.psychicMasteryOn && arena.playerIs('psychic'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'psychic'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('psychic', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('psychic')) PlayerData.addMasteryStat('psychic', key, amount);
      },
      get wKey() { return arena.wKey; },
      get aKey() { return arena.aKey; },
      get sKey() { return arena.sKey; },
      get dKey() { return arena.dKey; },
      get spaceKey() { return arena.keyFor('psychic', arena.spaceKey); },
      get pointer() { return arena.pointerFor('psychic'); },
    };
    arena.psychicKit = new PsychicKit(psychicApi);
  }

  // ── Radiation kit (test element) ──────────────────────────
  if (arena.radiationKit) {
    arena.radiationKit.reset();
  } else {
    const radiationApi: RadiationArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get eKey() { return arena.keyFor('radiation', arena.eKey); },
      get rKey() { return arena.keyFor('radiation', arena.rKey); },
      get fKey() { return arena.keyFor('radiation', arena.fKey); },
      get qKey() { return arena.keyFor('radiation', arena.qKey); },
      get elementId() { return arena.liveElementFor('radiation'); },
      get npcElementId() { return arena.npcElement.id; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get isOnline() { return arena.isOnline; },
      get npcAimOffsetDeg() { return arena.npcDifficulty.aimOffsetDeg; },
      get projectiles() { return arena.projectiles; },
      blockHuskShot: (x, y, r) => arena.isInvasion && arena.invasionKit.blockShotNear(x, y, r),
      radiationColor: (owner, base) => arena.skinsKit.radiationColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      hasUpgrade: (owner, slot) => (owner === 'player'
        ? arena.hasUpgradeFor('radiation', slot)
        : arena.hasNpcUpgrade(slot)),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      get isInvasion() { return arena.isInvasion; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      get masteryActive() { return arena.radiationMasteryOn && arena.playerIs('radiation'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'radiation'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('radiation', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('radiation')) PlayerData.addMasteryStat('radiation', key, amount);
      },
      broadcast: (id) => arena.broadcastMasteryCast(id),
    };
    arena.radiationKit = new RadiationKit(radiationApi);
  }

  // ── Bind kit (test element) ───────────────────────────────
  if (arena.bindKit) {
    arena.bindKit.reset();
  } else {
    const bindApi: BindArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get eKey() { return arena.keyFor('bind', arena.eKey); },
      get rKey() { return arena.keyFor('bind', arena.rKey); },
      get fKey() { return arena.keyFor('bind', arena.fKey); },
      get qKey() { return arena.keyFor('bind', arena.qKey); },
      get elementId() { return arena.liveElementFor('bind'); },
      get npcElementId() { return arena.npcElement.id; },
      get bounds() { return arena.physics.world.bounds; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      get worldW() { return arena.scale.width; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      bindColor: (owner, base) => arena.skinsKit.bindColor(owner, base),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      broadcast: (id) => arena.broadcastMasteryCast(id),
      get masteryActive() { return arena.bindMasteryOn && arena.playerIs('bind'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'bind'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('bind', slot),
      npcMasteryBindFor: (slot) => arena.npcMasteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('bind')) PlayerData.addMasteryStat('bind', key, amount);
      },
      hasUpgrade: (slot) => arena.hasUpgradeFor('bind', slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
    };
    arena.bindKit = new BindKit(bindApi);
  }

  // ── Savor kit (id `gum`) ──────────────────────────────────
  if (arena.savorKit) {
    arena.savorKit.reset();
  } else {
    const savorApi: SavorArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get eKey() { return arena.keyFor('gum', arena.eKey); },
      get rKey() { return arena.keyFor('gum', arena.rKey); },
      get fKey() { return arena.keyFor('gum', arena.fKey); },
      get qKey() { return arena.keyFor('gum', arena.qKey); },
      get elementId() { return arena.liveElementFor('gum'); },
      get npcElementId() { return arena.npcElement.id; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      get npcLevel() { return arena.npcDifficulty?.level ?? 3; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      savorColor: (owner, base) => arena.skinsKit.gumColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setStatusIndicator: (id, status) => arena.statusHudKit.setCustom(id, status),
      broadcast: (id) => arena.broadcastMasteryCast(id),
      setHudForm: (form) => arena.savorSetHudForm(form),
      drainBars: (owner) => arena.memoryRebirthDrain(owner),
    };
    arena.savorKit = new SavorKit(savorApi);
  }

  // ── Emotion kit (element id `conquest`) ───────────────────
  if (arena.emotionKit) {
    arena.emotionKit.reset();
  } else {
    const emotionApi: EmotionArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('conquest', arena.eKey); },
      get rKey() { return arena.keyFor('conquest', arena.rKey); },
      get fKey() { return arena.keyFor('conquest', arena.fKey); },
      get qKey() { return arena.keyFor('conquest', arena.qKey); },
      get elementId() { return arena.liveElementFor('conquest'); },
      get npcElementId() { return arena.npcElement.id; },
      get bounds() { return arena.physics.world.bounds; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      get width() { return arena.scale.width; },
      get npcSlack() { return arena.npcDifficulty?.castSkipChance ?? 0; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      emotionColor: (owner, base) => arena.skinsKit.conquestColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      setPlayerYankUntil: (t) => { arena.fearPlayerYankUntil = Math.max(arena.fearPlayerYankUntil, t); },
      addEnemyBody: (f) => arena.addMapEnemy(f),
      removeEnemyBody: (f) => arena.removeMapEnemy(f),
      broadcast: (id) => arena.broadcastMasteryCast(id),
    };
    arena.emotionKit = new EmotionKit(emotionApi);
  }

  // Rubber kit construction / reset
  if (arena.rubberKit) {
    arena.rubberKit.reset();
  } else {
    const rubberApi: RubberArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene() { return arena as Phaser.Scene; },
      get projectiles() { return arena.projectiles; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get pointerWasDown() { return arena.pointerWasDown; },
      get eKey() { return arena.keyFor('rubber', arena.eKey); },
      get rKey() { return arena.keyFor('rubber', arena.rKey); },
      get fKey() { return arena.keyFor('rubber', arena.fKey); },
      get qKey() { return arena.keyFor('rubber', arena.qKey); },
      setIsDodging: (v) => { arena.isDodging = v; },
      applyPlayerSpeedMult: (f) => { arena.playerSpeedMult *= f; },
      applyNpcSpeedMult: (f) => { arena.npcSpeedMult *= f; },
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      spawnDamageNumber: (x, y, a) => arena.spawnDamageNumber(x, y, a),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      buildNpcContext: (x, y) => arena.buildNpcContext(x, y),
      hasUpgrade: (slot) => arena.hasUpgradeFor('rubber', slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      get isPlayerRubber() { return arena.playerIs('rubber'); },
      get isNpcRubber() { return arena.npcElement?.id === 'rubber'; },
      rubberColor: (owner, base) => arena.skinsKit.rubberColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      get isDodging() { return arena.isDodging; },
      setStatusIndicator: (id, status) => arena.setStatusIndicator(id, status),
      get masteryActive() { return arena.rubberMasteryOn && arena.playerIs('rubber'); },
      masteryBindFor: (slot) => arena.masteryBindForElement('rubber', slot),
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('rubber')) PlayerData.addMasteryStat('rubber', key, amount);
      },
    };
    arena.rubberKit = new RubberKit(rubberApi);
  }
  // Math kit (element id `magic`)
  if (arena.mathKit) {
    arena.mathKit.reset();
  } else {
    const mathApi: MathArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get eKey() { return arena.keyFor('magic', arena.eKey); },
      get rKey() { return arena.keyFor('magic', arena.rKey); },
      get fKey() { return arena.keyFor('magic', arena.fKey); },
      get qKey() { return arena.keyFor('magic', arena.qKey); },
      get elementId() { return arena.liveElementFor('magic'); },
      get npcElementId() { return arena.npcElement.id; },
      get bounds() { return arena.physics.world.bounds; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      get worldW() { return arena.scale.width; },
      get npcSlack() { return arena.npcDifficulty?.castSkipChance ?? 0; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      mathColor: (owner, base) => arena.skinsKit.magicColor(owner, base),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      broadcast: (id) => arena.broadcastMasteryCast(id),
    };
    arena.mathKit = new MathKit(mathApi);
  }
  // Technology kit
  if (arena.techKit) {
    arena.techKit.reset();
  } else {
    const techApi: TechArenaApi = {
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene(): Phaser.Scene { return arena; },
      get elementId() { return arena.liveElementFor('technology'); },
      get npcElementId() { return arena.npcElement.id; },
      get isInvasion() { return arena.isInvasion; },
      get isOnline() { return arena.isOnline; },
      get eKey() { return arena.keyFor('technology', arena.eKey); },
      get rKey() { return arena.keyFor('technology', arena.rKey); },
      get fKey() { return arena.keyFor('technology', arena.fKey); },
      get qKey() { return arena.keyFor('technology', arena.qKey); },
      get nukeChanneling() { return arena.nukeChanneling; },
      get projReg() { return arena.techProjReg; },
      hasUpgrade: (owner, slot) => owner === 'player'
        ? arena.hasUpgradeFor('technology', slot)
        : arena.isOnline && arena.npcUpgrades.includes(slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      sendTechMsg: (msg) => { if (arena.isOnline) Net.send(msg); },
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      spawnDamageNumber: (x, y, a) => arena.spawnDamageNumber(x, y, a),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      spawnFloatingText: (x, y, t, c) => arena.spawnFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      get masteryActive() { return arena.technologyMasteryOn && arena.playerIs('technology'); },
      masteryBindFor: (slot) => arena.masteryBindForElement('technology', slot),
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('technology')) PlayerData.addMasteryStat('technology', key, amount);
      },
      recordMasteryBest: (key, value) => {
        if (arena.playerIs('technology')) PlayerData.recordMasteryBest('technology', key, value);
      },
      setStatusIndicator: (id, status) => arena.setStatusIndicator(id, status),
      technologyColor: (owner, base) => arena.skinsKit.technologyColor(owner, base),
    };
    arena.techKit = new TechnologyKit(techApi);
  }
  // Time kit
  if (!arena.timeKit) {
    const timeApi: TimeArenaApi = {
      get player() { return arena.player as Fighter; },
      get npc() { return arena.npc; },
      get scene(): Phaser.Scene { return arena; },
      get projectiles() { return arena.projectiles; },
      get elementId() { return arena.liveElementFor('sand'); },
      get npcElementId() { return arena.npcElement?.id ?? ''; },
      get eKey() { return arena.keyFor('sand', arena.eKey); },
      get rKey() { return arena.keyFor('sand', arena.rKey); },
      get fKey() { return arena.keyFor('sand', arena.fKey); },
      get qKey() { return arena.keyFor('sand', arena.qKey); },
      get nukeChanneling() { return arena.nukeChanneling; },
      get aimX() { return arena.input.activePointer.worldX; },
      get aimY() { return arena.input.activePointer.worldY; },
      hasUpgrade: (slot) => arena.hasUpgradeFor('sand', slot),
      sandColor: (owner, base) => arena.skinsKit.sandColor(owner, base),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      spawnDamageNumber: (x, y, a) => arena.spawnDamageNumber(x, y, a),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      buildNpcContext: (x, y) => arena.buildNpcContext(x, y),
      dealAoeDamageFromOwner: (x, y, r, d, o) => arena.dealAoeDamageFromOwner(x, y, r, d, o),
      get masteryActive() { return arena.timeMasteryOn && arena.playerIs('sand'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'sand'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('sand', slot),
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('sand')) PlayerData.addMasteryStat('sand', key, amount);
      },
      setStatusIndicator: (id, status) => arena.setStatusIndicator(id, status),
    };
    arena.timeKit = new TimeKit(timeApi);
  }
  // Echo kit
  if (!arena.echoKit) {
    const echoApi: EchoArenaApi = {
      get player() { return arena.player as Fighter; },
      get npc() { return arena.npc; },
      get scene(): Phaser.Scene { return arena; },
      get pointer() { return arena.pointerFor('echo'); },
      get eKey() { return arena.keyFor('echo', arena.eKey); },
      get rKey() { return arena.keyFor('echo', arena.rKey); },
      get fKey() { return arena.keyFor('echo', arena.fKey); },
      get qKey() { return arena.keyFor('echo', arena.qKey); },
      get spaceKey() { return arena.keyFor('echo', arena.spaceKey); },
      get projectiles() { return arena.projectiles; },
      get nukeChanneling() { return arena.nukeChanneling; },
      get npcElementId() { return arena.npcElement?.id ?? ''; },
      get npcCastId() { return arena.npcCastId; },
      get masteryActive() { return arena.echoMasteryOn && arena.playerIs('echo'); },
      masteryBindFor: (slot) => arena.masteryBindForElement('echo', slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('echo')) PlayerData.addMasteryStat('echo', key, amount);
      },
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      dealAoeDamageToNpc: (cx, cy, r, d) => arena.dealAoeDamageFromOwner(cx, cy, r, d, 'player'),
      dealAoeDamageToPlayer: (cx, cy, r, d) => arena.dealAoeDamageFromOwner(cx, cy, r, d, 'npc'),
      lockCaster: (owner, ms) => {
        if (owner === 'player') {
          arena.nukeChanneling = true;
          arena.nukeChannelEnd = arena.time.now + ms;
        } else {
          arena.npcNukeChanneling = true;
          arena.npcNukeChannelEnd = arena.time.now + ms;
        }
      },
      healCaster: (owner, amt) => {
        if (owner === 'player') arena.player.heal(amt);
        else arena.npc.heal(amt);
      },
      startCooldown: (owner, abilityId) => {
        if (owner === 'player') arena.player.startCooldown(abilityId);
        else arena.npc.startCooldown(abilityId);
      },
      getSceneWidth: () => arena.scale.width,
      getSceneHeight: () => arena.scale.height,
      isEclipseRevealActive: () => arena.echoKit?.isEclipseRevealActive() ?? false,
      hasUpgrade: (slot) => arena.hasUpgradeFor('echo', slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      echoColor: (owner, base) => arena.skinsKit.echoColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
    };
    arena.echoKit = new EchoKit(echoApi);
  }
  // The fog is the Echo user's own blindness — only the local player's screen goes dark.
  arena.echoKit.reset(arena.playerIs('echo'));

  // Subterfuge kit
  if (arena.subterfugeKit) {
    arena.subterfugeKit.reset();
  } else {
    /** Run a Dark Treachery copy with upgrade lookups suppressed (no Q+ effects). */
    const foreign = (fn: () => void): void => {
      arena.foreignCastSuppress = true;
      try { fn(); } finally { arena.foreignCastSuppress = false; }
    };
    const subterfugeApi: SubterfugeArenaApi = {
      get player() { return arena.player as Fighter; },
      get npc() { return arena.npc; },
      get scene(): Phaser.Scene { return arena; },
      get pointer() { return arena.pointerFor('subterfuge'); },
      get eKey() { return arena.keyFor('subterfuge', arena.eKey); },
      get rKey() { return arena.keyFor('subterfuge', arena.rKey); },
      get fKey() { return arena.keyFor('subterfuge', arena.fKey); },
      get qKey() { return arena.keyFor('subterfuge', arena.qKey); },
      get spaceKey() { return arena.keyFor('subterfuge', arena.spaceKey); },
      moveAxis: () => ({
        x: (arena.keyFor('subterfuge', arena.dKey).isDown ? 1 : 0) - (arena.keyFor('subterfuge', arena.aKey).isDown ? 1 : 0),
        y: (arena.keyFor('subterfuge', arena.sKey).isDown ? 1 : 0) - (arena.keyFor('subterfuge', arena.wKey).isDown ? 1 : 0),
      }),
      get enemies() { return arena.reachableEnemies; },
      cardRects: () => arena.abilityBars.filter((b) => b.fill.visible).map((b) => ({
        abilityId: b.abilityId, x: b.fill.x, y: b.fill.y - b.fill.height / 2, w: b.maxWidth, h: b.fill.height,
      })),
      get projectiles() { return arena.projectiles; },
      get nukeChanneling() { return arena.nukeChanneling; },
      get elementId() { return arena.liveElementFor('subterfuge'); },
      get npcElementId() { return arena.npcElement.id; },
      get sceneWidth() { return arena.scale.width; },
      get sceneHeight() { return arena.scale.height; },
      hasUpgrade: (slot) => arena.hasUpgradeFor('subterfuge', slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      dealAoeDamage: (owner, cx, cy, r, d) => arena.dealAoeDamageFromOwner(cx, cy, r, d, owner),
      castForeignQ: (elementId, owner) => {
        const el = ELEMENT_MAP[elementId];
        const q = el?.abilities.find((a) => a.isUltimate);
        if (!q) return false;
        foreign(() => {
          if (owner === 'player') {
            const ptr = arena.input.activePointer;
            q.cast(arena.buildPlayerContext(ptr.worldX, ptr.worldY));
          } else {
            q.cast(arena.buildNpcContext(arena.player.x, arena.player.y));
          }
        });
        return true;
      },
      earthBiomeBuilder: (owner) => foreign(() => arena.earthKit.castForeignBiomeBuilder(owner)),
      oilTrain: (owner) => foreign(() => arena.oilKit.doStartTrainMorph(owner)),
      iceFrozenSolidNoFrost: (owner, tx, ty) => foreign(() => {
        if (owner === 'player') arena.iceKit.doFireFrozenSolid(tx, ty, true);
        else arena.iceKit.doNpcFireFrozenSolid(tx, ty, true);
      }),
      timeAlwaysNoonForced: (owner) => foreign(() => arena.timeKit.doTimeAlwaysNoon(owner, true)),
      lightSupernova: (owner) => foreign(() => arena.lightKit.startNova(owner, arena.time.now)),
      echoEclipseDirect: (owner) => foreign(() => {
        const target = owner === 'player' ? arena.npc : arena.player;
        arena.echoKit.doEclipse(target.x, target.y, owner);
      }),
      magicNecronomicon: (owner) => foreign(() => arena.mathKit.doFortyTwo(owner)),
      crystalClonePositions: (owner) => arena.crystalKit.getClonePositions(owner === 'player'),
      get masteryActive() { return arena.subterfugeMasteryOn && arena.playerIs('subterfuge'); },
      get npcMasteryActive() { return arena.npcMasteryOn && arena.npcElement.id === 'subterfuge'; },
      masteryBindFor: (slot) => arena.masteryBindForElement('subterfuge', slot),
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('subterfuge')) PlayerData.addMasteryStat('subterfuge', key, amount);
      },
      recordMasteryBestStat: (key, value) => {
        if (arena.playerIs('subterfuge')) PlayerData.recordMasteryBest('subterfuge', key, value);
      },
      getMasteryStat: (key) => PlayerData.getMasteryStat('subterfuge', key),
      allElementIds: () => Object.keys(ELEMENT_MAP),
      setStatusIndicator: (id, status) => arena.setStatusIndicator(id, status),
      subterfugeColor: (owner, base) => arena.skinsKit.subterfugeColor(owner, base),
    };
    arena.subterfugeKit = new SubterfugeKit(subterfugeApi);
  }

  // Quantum's Third State kit. Ahead of QuantumKit because the bond's third stop is one of
  // the things the dormant-tick table below has to be able to reach.
  if (arena.quantumCoreKit) {
    arena.quantumCoreKit.reset();
  } else {
    const quantumCoreApi: QuantumCoreArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player as Fighter; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor('quantum', arena.eKey); },
      get rKey() { return arena.keyFor('quantum', arena.rKey); },
      get fKey() { return arena.keyFor('quantum', arena.fKey); },
      get qKey() { return arena.keyFor('quantum', arena.qKey); },
      get elementId() { return arena.liveElementFor('quantum'); },
      get npcElementId() { return arena.npcElementId; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      setStatusIndicator: (id, status) => arena.setStatusIndicator(id, status),
    };
    arena.quantumCoreKit = new QuantumCoreKit(quantumCoreApi);
  }

  // QuantumKit adapter. Built last of the element kits on purpose: the dormant-tick table
  // it takes references every other kit, so they all have to exist first.
  if (arena.quantumKit) {
    arena.quantumKit.reset();
  } else {
    const quantumApi: QuantumArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get elementId() { return arena.elementId; },
      get npcElementId() { return arena.npcElementId; },
      get pointer() { return arena.input.activePointer; },
      get playerIsQuantum() { return arena.selectedElementId === 'quantum'; },
      get npcIsQuantum() { return arena.npcSelectedElementId === 'quantum'; },
      get npcDifficultyLevel() { return arena.npcDifficulty?.level ?? 3; },
      get isOnline() { return arena.isOnline; },
      applyPlayerElement: (id) => arena.applyPlayerElement(id),
      applyNpcElement: (id) => arena.applyNpcElement(id),
      setLiveSlot: (slot) => arena.setQuantumLiveSlot(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.selectedElementId === 'quantum') PlayerData.addMasteryStat('quantum', key, amount);
      },
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      setStatusIndicator: (id, status) => arena.setStatusIndicator(id, status),
      elementName: (id) => ELEMENT_MAP[id]?.name ?? id,
      elementColor: (id) => ELEMENT_MAP[id]?.color ?? 0x7df9ff,
      elementEmoji: (id) => ELEMENT_MAP[id]?.emoji ?? '⚛️',
    };
    arena.quantumKit = new QuantumKit(quantumApi, arena.buildDormantTicks());
  }
  if (arena.playerLoadout) arena.quantumKit.setPlayerLoadout(arena.playerLoadout);
  if (arena.npcQuantumForms) arena.quantumKit.setNpcForms(arena.npcQuantumForms);

  // Oil kit
  if (arena.oilKit) {
    arena.oilKit.reset();
  } else {
    const oilApi: OilArenaApi = {
      get player() { return arena.player as Fighter; },
      get npc() { return arena.npc; },
      get scene(): Phaser.Scene { return arena; },
      get pointer() { return arena.pointerFor('oil'); },
      get eKey() { return arena.keyFor('oil', arena.eKey); },
      get rKey() { return arena.keyFor('oil', arena.rKey); },
      get fKey() { return arena.keyFor('oil', arena.fKey); },
      get qKey() { return arena.keyFor('oil', arena.qKey); },
      get wKey() { return arena.wKey; },
      get aKey() { return arena.aKey; },
      get sKey() { return arena.sKey; },
      get dKey() { return arena.dKey; },
      get projectiles() { return arena.projectiles; },
      get enemies() { return arena.reachableEnemies; },
      get isInvasion() { return arena.isInvasion; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      get nukeChanneling() { return arena.nukeChanneling; },
      set nukeChanneling(v: boolean) { arena.nukeChanneling = v; },
      get nukeChannelEnd() { return arena.nukeChannelEnd; },
      set nukeChannelEnd(v: number) { arena.nukeChannelEnd = v; },
      get npcNukeChanneling() { return arena.npcNukeChanneling; },
      set npcNukeChanneling(v: boolean) { arena.npcNukeChanneling = v; },
      get npcNukeChannelEnd() { return arena.npcNukeChannelEnd; },
      set npcNukeChannelEnd(v: number) { arena.npcNukeChannelEnd = v; },
      hasUpgrade: (slot) => arena.hasUpgradeFor('oil', slot),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      damagePlayerTargets: (cx, cy, r, d, color) => arena.damagePlayerTargets(cx, cy, r, d, color),
      damagePlayerTargetsCounted: (cx, cy, r, d, color) => arena.damagePlayerTargetsCounted(cx, cy, r, d, color),
      damageNpcTarget: (cx, cy, r, d) => arena.dealAoeDamageFromOwner(cx, cy, r, d, 'npc'),
      pointToSegmentDist: (px, py, ax, ay, bx, by) => arena.pointToSegmentDist(px, py, ax, ay, bx, by),
      getSceneWidth: () => arena.scale.width,
      getSceneHeight: () => arena.scale.height,
      get masteryActive() { return arena.oilMasteryOn && arena.playerIs('oil'); },
      masteryBindFor: (slot) => arena.masteryBindForElement('oil', slot),
      broadcastMasteryCast: (enhId) => arena.broadcastMasteryCast(enhId),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('oil')) PlayerData.addMasteryStat('oil', key, amount);
      },
      oilColor: (owner, base) => arena.skinsKit.oilColor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
    };
    arena.oilKit = new OilKit(oilApi);
  }

  // Fate kit
  if (arena.fateKit) {
    arena.fateKit.reset();
  } else {
    const fApi: FateArenaApi = {
      get player() { return arena.player as Fighter; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get scene(): Phaser.Scene { return arena; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.eKey; },
      get rKey() { return arena.rKey; },
      get fKey() { return arena.fKey; },
      get qKey() { return arena.qKey; },
      get nukeChanneling() { return arena.nukeChanneling; },
      get rightPointerWasDown() { return arena.rightPointerWasDown; },
      get isPlayerFate() { return arena.playerIs('fate'); },
      fateColor: (owner, base) => arena.skinsKit.fateColor(owner, base),
      hasPerk: (owner, perkId) => arena.hasPerk(owner, perkId),
      hasUpgrade: (slot) => arena.hasUpgrade(slot),
      hasNpcUpgrade: (slot) => arena.hasNpcUpgrade(slot),
      get masteryActive() { return arena.fateMasteryOn && arena.playerIs('fate'); },
      masteryBindFor: (slot) => arena.masteryBindFor(slot),
      recordMasteryStat: (key, amount) => {
        if (arena.playerIs('fate')) PlayerData.addMasteryStat('fate', key, amount);
      },
      applyPlayerSpeedMult: (f) => { arena.playerSpeedMult *= f; },
      applyNpcSpeedMult: (f) => { arena.npcSpeedMult *= f; },
      spawnHitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
      spawnDamageNumber: (x, y, a) => arena.spawnDamageNumber(x, y, a),
    };
    arena.fateKit = new FateKit(fApi);
  }
}
