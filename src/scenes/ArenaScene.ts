import { setArenaCameras, setArenaSize } from '../invasion/journey/JourneyView';
import Phaser from 'phaser';
import { Fighter, splashOf } from '../entities/Fighter';
import { Player } from '../entities/Player';
import { NpcOpponent, NpcAiState, DIFFICULTY_PRESETS, DifficultyConfig } from '../entities/NpcOpponent';
import { Husk } from '../invasion/Husk';
import { InvasionKit, InvasionArenaApi, getInvasionDifficulty } from '../invasion/InvasionKit';
import { InvasionCoopKit, InvasionCoopArenaApi, CoopAllySpec, isCoopRelayId } from '../invasion/InvasionCoopKit';
import { DisgracedKingKit, DisgracedKingArenaApi, BossOutcome } from '../boss/DisgracedKingKit';
import { WorldBossKit, WorldBossArenaApi } from '../boss/framework/WorldBossKit';
import { getWorldBossDef } from '../boss/bosses';
import { CampaignFormatKit, CampaignFormatArenaApi } from '../elements/kits/CampaignFormatKit';
import { GimmickKit, GimmickArenaApi } from '../elements/kits/GimmickKit';
import { IslesFightKit, paintIslesFloor } from '../isles/fight/IslesFightKit';
import type { IslesFightPayload } from '../isles/IslesTypes';
import { SecretMapKit, SecretMapArenaApi } from '../elements/kits/SecretMapKit';
import { MutationKit } from '../mutations/MutationKit';
import { DuoKit, DuoArenaApi } from '../elements/kits/DuoKit';
import { HubArenaKit } from '../hub/HubArenaKit';
import { SecretTagState } from '../data/SecretModes';
import { setProgressLocked } from '../data/ProgressLock';
import { TagTeamState, isPledgeFight, freshRealityTagTeam } from '../data/FightFormats';
import { RealityRunPayload } from '../reality/RealityTypes';
import { RealityDungeonKit, RealityDungeonArenaApi } from '../reality/RealityDungeonKit';
import { RealityBossKit, RealityBossArenaApi } from '../reality/RealityBossKit';
import { allSelectableElements, findElementDef } from '../data/ElementRoster';
import { getEffectiveFightDef } from '../data/CampaignFightsHard';
import { Projectile } from '../combat/Projectile';
import { OnlineKit, OnlineArenaApi } from '../network/OnlineKit';
import { Net } from '../network/NetworkManager';
import { clearDebuffs, remainingMs } from '../combat/StatusEffects';
import { Ability, CastContext } from '../elements/Ability';
import { Element } from '../elements/Element';
import { HealthBar } from '../combat/HealthBar';
import { fireElement } from '../elements/fire';
import { withAltUlt } from '../elements/AltUltimates';
import { ALT_ULT_SLOT } from '../data/AltUlts';
import type { CityLoadoutApi } from '../invasion/city/CityDraft';
import { waterElement } from '../elements/water';
import { lifeElement } from '../elements/life';
import { airElement } from '../elements/air';
import { earthElement } from '../elements/earth';
import { oilElement } from '../elements/oil';
import { shadowElement } from '../elements/shadow';
import { iceElement } from '../elements/ice';
import { growthElement } from '../elements/growth';
import { crystalElement } from '../elements/crystal';
import { soulElement } from '../elements/soul';
import { huntElement } from '../elements/hunt';
import { sandElement } from '../elements/sand';
import { gravityElement } from '../elements/gravity';
import { electricityElement } from '../elements/electricity';
import { slimeElement } from '../elements/slime';
import { fateElement } from '../elements/fate';
import { soundElement } from '../elements/sound';
import { lightElement } from '../elements/light';
import { magnetElement } from '../elements/magnet';
import { MagnetKit, MagnetArenaApi } from '../elements/kits/MagnetKit';
import { LightKit, LightArenaApi } from '../elements/kits/LightKit';
import { IceKit, IceArenaApi } from '../elements/kits/IceKit';
import { CrystalKit, CrystalArenaApi } from '../elements/kits/CrystalKit';
import { EarthKit } from '../elements/kits/EarthKit';
import { ShadowKit } from '../elements/kits/ShadowKit';
import { ElectricityKit } from '../elements/kits/ElectricityKit';
import { TechnologyKit, TechArenaApi } from '../elements/kits/TechnologyKit';
import { ProjectileRegistry } from '../combat/ProjectileRegistry';
import { isStrikeTarget, strikeTargetHit } from '../boss/framework/StrikeTargets';
import { BodySection } from '../entities/BodySection';
import { shotsNear } from '../combat/ShotHandles';
import { SummonPurgeTarget } from '../combat/SummonPurge';
import { FormRevertTarget } from '../combat/FormRevert';
import { SlimeKit, SlimeArenaApi } from '../elements/kits/SlimeKit';
import { WaterKit, WaterArenaApi, Geyser } from '../elements/kits/WaterKit';
import { LifeKit, LifeArenaApi } from '../elements/kits/LifeKit';
import { GrowthKit, GrowthArenaApi } from '../elements/kits/GrowthKit';
import { metalElement } from '../elements/metal';
import { plasmaElement } from '../elements/plasma';
import { gunpowderElement } from '../elements/gunpowder';
import { rubberElement } from '../elements/rubber';
import { magicElement } from '../elements/magic';
import { technologyElement } from '../elements/technology';
import { silenceElement } from '../elements/silence';
import { echoElement } from '../elements/echo';
import { EchoKit, EchoArenaApi } from '../elements/kits/EchoKit';
import { subterfugeElement } from '../elements/subterfuge';
import { quantumElement } from '../elements/quantum';
import { ELEMENT_MAP } from '../elements/ElementRegistry';
import * as QuantumBonds from '../data/QuantumBonds';
import { QuantumKit, QuantumArenaApi, DormantTicks, QuantumLiveSlot } from '../elements/kits/QuantumKit';
import {
  getQuantumLoadout, slotAbility, QUANTUM_SLOTS, QuantumLoadout, SIXTH_SLOT_KEY, carriedElements, upgradesFor,
} from '../data/QuantumLoadout';
import { BaseAvatar } from '../elements/kits/ElementVisuals';
import { QuantumAvatar } from '../elements/kits/QuantumAvatar';
import { SpliceKit } from '../elements/kits/SpliceKit';
import type { SummonGraftTarget } from '../combat/SummonGraft';
import { SubterfugeKit, SubterfugeArenaApi } from '../elements/kits/SubterfugeKit';
import { OilKit, OilArenaApi } from '../elements/kits/OilKit';
import { FateKit, FateArenaApi } from '../elements/kits/FateKit';
import { SoundKit, SoundArenaApi } from '../elements/kits/SoundKit';
import { RubberKit, RubberArenaApi } from '../elements/kits/RubberKit';
import { FearKit } from '../elements/kits/FearKit';
import { SnowKit } from '../elements/kits/SnowKit';
import { SpaceKit } from '../elements/kits/SpaceKit';
import { JovialityKit } from '../elements/kits/JovialityKit';
import { LeatherKit } from '../elements/kits/LeatherKit';
import { RomanceKit } from '../elements/kits/RomanceKit';
import { StoneKit } from '../elements/kits/StoneKit';
import { FrictionKit } from '../elements/kits/FrictionKit';
import { GooKit } from '../elements/kits/GooKit';
import { SavorKit } from '../elements/kits/SavorKit';
import { SilenceKit } from '../elements/kits/SilenceKit';
import { FlintKit } from '../elements/kits/FlintKit';
import { LaserKit } from '../elements/kits/LaserKit';
import { SteelKit } from '../elements/kits/SteelKit';
import { AuthorityKit } from '../elements/kits/AuthorityKit';
import { GasKit } from '../elements/kits/GasKit';
import { LeadKit } from '../elements/kits/LeadKit';
import { AlcoholKit } from '../elements/kits/AlcoholKit';
import { MiracleKit } from '../elements/kits/MiracleKit';
import { DebtKit } from '../elements/kits/DebtKit';
import { AmberKit } from '../elements/kits/AmberKit';
import { NatureKit } from '../elements/kits/NatureKit';
import { ArcanaKit } from '../elements/kits/ArcanaKit';
import { ObsidianKit } from '../elements/kits/ObsidianKit';
import { SporeKit } from '../elements/kits/SporeKit';
import { VoidKit } from '../elements/kits/VoidKit';
import { CorrosionKit } from '../elements/kits/CorrosionKit';
import { EclipseKit } from '../elements/kits/EclipseKit';
import { CopperKit } from '../elements/kits/CopperKit';
import { GlassKit } from '../elements/kits/GlassKit';
import { AtomKit } from '../elements/kits/AtomKit';
import { MirrorKit } from '../elements/kits/MirrorKit';
import { CodeKit } from '../elements/kits/CodeKit';
import { SignalKit } from '../elements/kits/SignalKit';
import { MercuryKit } from '../elements/kits/MercuryKit';
import { EconomyKit } from '../elements/kits/EconomyKit';
import { noteFoeBeaten } from './arena/ArenaQuests';
import { updateMoneyHpBar } from './arena/MoneyHpBar';
import { drawHpBarLayers } from './arena/HpBarLayers';
import { updateSwarmHpBar } from './arena/SwarmHpBar';
import { PainKit } from '../elements/kits/PainKit';
import { floorHazards } from '../combat/FloorHazards';
import { AdrenalineKit } from '../elements/kits/AdrenalineKit';
import { AlkalineKit } from '../elements/kits/AlkalineKit';
import { ForsakeKit } from '../elements/kits/ForsakeKit';
import { HarvestKit } from '../elements/kits/HarvestKit';
import { ImmortalityKit } from '../elements/kits/ImmortalityKit';
import { KitRegistry, KitArenaApi, NOOP_KIT } from '../elements/kits/KitModule';
import { FireKit, FireArenaApi } from '../elements/kits/FireKit';
import { AirKit, AirArenaApi } from '../elements/kits/AirKit';
import { GunpowderKit } from '../elements/kits/GunpowderKit';
import { WoodKit } from '../elements/kits/WoodKit';
import { HuntKit, HuntArenaApi } from '../elements/kits/HuntKit';
import { HuntFx } from '../elements/kits/HuntVisuals';
import { JusticeKit, JusticeArenaApi, JusticeForm } from '../elements/kits/JusticeKit';
import { DreamKit, DreamArenaApi } from '../elements/kits/DreamKit';
import { PaintKit, PaintArenaApi } from '../elements/kits/PaintKit';
import { WaxKit } from '../elements/kits/WaxKit';
import { ClayKit, ClayArenaApi } from '../elements/kits/ClayKit';
import { MagmaKit, MagmaArenaApi } from '../elements/kits/MagmaKit';
import { IllusionKit, IllusionArenaApi } from '../elements/kits/IllusionKit';
import { DepthsKit } from '../elements/kits/DepthsKit';
import { PassionKit, PassionArenaApi, ARK_ID } from '../elements/kits/PassionKit';
import { EmotionKit, EmotionArenaApi } from '../elements/kits/EmotionKit';
import { RuinKit, RuinArenaApi } from '../elements/kits/RuinKit';
import { SandKit, SandArenaApi } from '../elements/kits/SandKit';
import { PaperKit, PaperArenaApi } from '../elements/kits/PaperKit';
import { DeathKit, DeathArenaApi } from '../elements/kits/DeathKit';
import { FortuneKit, FortuneArenaApi } from '../elements/kits/FortuneKit';
import { ClothKit, ClothArenaApi } from '../elements/kits/ClothKit';
import { MarrowKit, MarrowArenaApi } from '../elements/kits/MarrowKit';
import { TempestKit, TempestArenaApi } from '../elements/kits/TempestKit';
import { MythKit, MythArenaApi } from '../elements/kits/MythKit';
import { PsychicKit, PsychicArenaApi } from '../elements/kits/PsychicKit';
import { RadiationKit, RadiationArenaApi } from '../elements/kits/RadiationKit';
import { BindKit, BindArenaApi } from '../elements/kits/BindKit';
import { PressureKit, PressureArenaApi } from '../elements/kits/PressureKit';
import { AstraKit, AstraArenaApi } from '../elements/kits/AstraKit';
import { MemoryKit, MemoryArenaApi } from '../elements/kits/MemoryKit';
import { StringKit, StringArenaApi } from '../elements/kits/StringKit';
import { InkKit, InkArenaApi, InkHudCard } from '../elements/kits/InkKit';
import { MathKit, MathArenaApi } from '../elements/kits/MathKit';
import { TimeKit } from '../elements/kits/TimeKit';
import { PlasmaKit, PlasmaArenaApi } from '../elements/kits/PlasmaKit';
import { MetalKit, MetalArenaApi } from '../elements/kits/MetalKit';
import { GravityKit } from '../elements/kits/GravityKit';
import { CreationKit } from '../elements/kits/CreationKit';
import { SoulKit, SoulArenaApi } from '../elements/kits/SoulKit';
import { SkinsKit, SkinsArenaApi } from '../elements/kits/SkinsKit';
import { StatusHudKit, StatusHudArenaApi, CustomStatus } from '../elements/kits/StatusHudKit';
import { getAchievementDef } from '../data/Achievements';
import { getSkinDef } from '../data/Skins';
import { kingElement } from '../elements/king';
import { justiceElement } from '../elements/justice';
import { dreamElement } from '../elements/dream';
import { chalkElement } from '../elements/chalk';
import { magmaElement } from '../elements/magma';
import { illusionElement } from '../elements/illusion';
import { depthsElement } from '../elements/depths';
import { conquestElement } from '../elements/conquest';
import { passionElement } from '../elements/passion';
import { ruinElement } from '../elements/ruin';
import { duneElement } from '../elements/dune';
import { paperElement } from '../elements/paper';
import { deathElement } from '../elements/death';
import { fortuneElement } from '../elements/fortune';
import { clothElement } from '../elements/cloth';
import { psychicElement } from '../elements/psychic';
import { radiationElement } from '../elements/radiation';
import { bindElement } from '../elements/bind';
import { gumElement } from '../elements/gum';
import { gluttonyElement } from '../elements/gluttony';
import { recordJournalResult } from '../data/PaperJournal';
import * as PlayerData from '../data/PlayerData';
import { getEnhancement, isMasteryComplete } from '../data/Mastery';
import { mutationCapstones, mutationEffects, mutationLevel, mutationRewardMult, sortedBuild } from '../data/MutationTree';
import { consumedItemIds, clearConsumedItems } from '../data/Items';
import { armedArtifactIds, clearArmedArtifacts } from '../data/Artifacts';
import { HP_SCALE } from '../data/Balance';
import { ItemsKit } from '../elements/kits/ItemsKit';
import { FocusKit } from '../elements/kits/FocusKit';
import { LegendsKit } from '../legends/LegendsKit';
import type { LegendsFight } from '../legends/LegendsTypes';
import { buildEffects, settleFight } from '../legends/LegendsRun';
import { paintLegendsFloor } from '../legends/LegendsArt';
import { CharmsKit, releaseCharms } from '../elements/kits/CharmsKit';
import { crestEffects } from '../data/charms/CharmSave';
import { ArtifactsKit } from '../elements/kits/ArtifactsKit';
import { computeCurseShardMult } from '../data/GauntletBoosts';
import { GauntletState, getEffectiveStacks } from '../data/GauntletData';
import { drawCampaignBackground } from './CampaignBackground';
import * as UI from '../ui';
import { abilityTags } from '../data/AbilityTags';
import { Sfx, Music } from '../audio';
import { setUpCoreKits, resetMutations, setUpLaterKits } from './arena/ArenaKitSetup';
import { buildPlayerCastContext, buildNpcCastContext, buildRaidCastContext } from './arena/ArenaCastContexts';
import { createArenaHud } from './arena/ArenaHud';
import { replayNpcMastery } from './arena/NpcMasteryReplay';
import { updateArenaHud } from './arena/ArenaHudUpdate';
import { buildNpcAiState } from './arena/NpcAiStateBuilder';
import { computeSpeedMults } from './arena/ArenaSpeedMults';
import { DUMMY_COMBO_WINDOW_MS, ELEMENT_TEXTURES } from './arena/arenaConstants';
import { setUpModeKits } from './arena/ArenaModeSetup';
import { wireCombatEvents } from './arena/ArenaCombatEvents';

/** `DIFFICULTY_PRESETS[3]` — the "Expert" rung, named for the achievements that gate on it. */
const EXPERT_DIFFICULTY_LEVEL = 4;

/**
 * Apprehension's flashlight. The fog cut-out and the "is the boss lit?" test must
 * agree exactly — a boss standing in visible light but still counting as unlit is
 * the single most unfair thing this mutation can do — so both read these.
 */
const APPREHENSION_LIGHT_RANGE = 280;
const APPREHENSION_LIGHT_HALF_DEG = 45;

export interface AbilityBarEntry {
  fill: Phaser.GameObjects.Rectangle;
  abilityId: string;
  maxWidth: number;
  lbl?: Phaser.GameObjects.Text;
  /** Sub-label under the name — kits that swap the whole bar (Earth's Titan Form) rewrite it too. */
  desc?: Phaser.GameObjects.Text;
  baseFillColor?: number;
  lockedIcon?: Phaser.GameObjects.Text;
  /** Quantum: the card's own ability def, for a cooldown read while another element is live. */
  ability?: Ability;
  /** The visible words on the card — `lbl`/`desc` are hidden text the kits write and it reads. */
  face?: UI.AbilityCardFace;
}

interface Puddle {
  sprite: Phaser.GameObjects.Arc | Phaser.GameObjects.Graphics;
  expiresAt: number;
  x: number;
  y: number;
  radius: number;
  tickAccum: number;
  owner: 'player' | 'npc';
  kind?: 'puddle' | 'stalagmite' | 'poison' | 'toxic';
  lavaFinal?: boolean;
}

interface PainRainShadow {
  sprite: Phaser.GameObjects.Arc | Phaser.GameObjects.Graphics;
  fireAt: number;
  x: number;
  y: number;
  fired: boolean;
  owner: 'player' | 'npc';
  damage: number;
  hitRadius: number;
  color: number;
}

interface GarlicTrap {
  sprite: Phaser.GameObjects.Arc;
  x: number; y: number;
  owner: 'player' | 'npc';
  nextPulseAt: number;
  expiresAt: number;
}

interface TimePuddle {
  sprite: Phaser.GameObjects.Arc;
  expiresAt: number;
  x: number;
  y: number;
  radius: number;
  owner: 'player' | 'npc';
}

interface PosSnapshot {
  x: number;
  y: number;
  t: number;
}

// MagnetRod, MagnetNail, MagnetShieldOrb, MagnetAtomSmasher imported from MagnetKit

// Subterfuge and Fate interfaces are defined in their respective kit files


/**
 * What a bot Quantum rotates through. It has no save to build a loadout from, so it is handed
 * three of these at random, in a random order — the first is what it opens as.
 */
const BOT_QUANTUM_POOL = ['fire', 'water', 'life', 'air', 'earth', 'ice', 'electricity', 'shadow', 'metal', 'plasma'];

/** What a scene start hands ArenaScene: the elements, the mode and everything each mode carries. */
export type ArenaSceneData = { elementId: string; enemyElementId?: string; difficulty?: number; mutations?: string[]; playerMutations?: string[]; mode?: string; invasionDifficulty?: string; invasionMap?: import('../network/NetworkManager').InvasionMapId; invasionParty?: number; invasionIsle?: string; gauntlet?: import('../data/GauntletData').GauntletState; playerFocus?: string | null; npcFocus?: string | null; npcLoadout?: import('../data/NpcLoadout').NpcLoadout; campaign?: { slot: 0 | 1 | 2; worldId: string; fightId: string; isChallenge: boolean; hardMode?: boolean }; npcQuantumForms?: string[]; hpMult?: number; npcOutgoingDamageMult?: number; legends?: import('../legends/LegendsTypes').LegendsFight; encounter?: import('../data/Encounters').EncounterFight; bounty?: { key: string; reward: number }; bossHard?: boolean; bossId?: string; isles?: IslesFightPayload; tagTeam?: TagTeamState; secretMode?: string; secretMap?: string; duoEnemyElementId?: string; secretTag?: SecretTagState; stabilize?: { result: string }; reality?: RealityRunPayload; online?: { isHost: boolean; npcUpgrades?: string[]; npcMasteryBinds?: Record<string, string>; npcMasteryOn?: boolean; npcSkin?: string | null; mySlot?: number; npcSlot?: number; extraAllies?: CoopAllySpec[] }; ranked?: import('../data/RankedData').RankedSeries; npcDifficulty?: DifficultyConfig; hub?: import('../hub/HubDuel').HubArena };

export class ArenaScene extends Phaser.Scene {
  player!: Player;
  npc!: Fighter;
  projectiles!: Phaser.Physics.Arcade.Group;
  /** Kit-local projectiles shared for cross-cutting effects (goose bullet theft). */
  techProjReg = new ProjectileRegistry();
  playerElement!: Element;
  npcElement!: Element;
  /**
   * The element the player is *being* right now. For everything except Quantum this is
   * simply what they picked; for Quantum it is whichever half of the bond is live, which
   * is why it is not readonly and why `applyPlayerElement` exists. Every per-element gate
   * in this file keys off it, so re-pointing it is the whole of a Quantum swap.
   */
  elementId = 'fire';
  /** What the player actually chose at the menu — `'quantum'` when they picked Quantum. */
  selectedElementId = 'fire';
  npcElementId = 'water';
  /** The same distinction on the npc side. */
  npcSelectedElementId = 'water';
  npcDifficulty!: DifficultyConfig;
  isInvasion = false;
  /** The Disgraced King fight. Drives the npc slot itself — see DisgracedKingKit. */
  isBossFight = false;
  /** Hard mode: the Devourer of Kings behind the King. */
  isBossHard = false;
  /** Which ending the player took, once the Devourer offers the choice. */
  bossOutcome: BossOutcome | null = null;
  bossKit: DisgracedKingKit | null = null;
  /** A campaign world's Sovereign (mode 'worldboss') — the world id doubles as the boss id. */
  worldBossId: string | null = null;
  worldBossKit: WorldBossKit | null = null;
  /** The Reality dungeon/boss mode — null everywhere else. See src/reality/. */
  reality: RealityRunPayload | null = null;
  realityDungeonKit: RealityDungeonKit | null = null;
  realityBossKit: RealityBossKit | null = null;
  /** Campaign fight formats (horde/survival/flood) — see CampaignFormatKit. */
  formatKit: CampaignFormatKit | null = null;
  /** The campaign world's standing arena rule — see GimmickKit. */
  gimmickKit: GimmickKit | null = null;
  /** Ten Isles: the court rule, charm scripts and genome for an `isles` fight. */
  islesKit: IslesFightKit | null = null;
  /** A Legends run's fight: both builds, and the kit that runs their relics. */
  legends: LegendsFight | null = null;
  legendsKit: LegendsKit | null = null;
  isles: IslesFightPayload | null = null;
  /** The duel menu's FIGHT: a rolled foe, kept whole for its charms and for the rematch. */
  encounter: import('../data/Encounters').EncounterFight | null = null;
  /** Come from the Hub: its cave, or a duel in its coliseum. */
  hub: import('../hub/HubDuel').HubArena | null = null;
  hubKit!: HubArenaKit;
  /** Tag-team bout state; non-null only mid-run. */
  tagTeam: TagTeamState | null = null;
  /** The create() payload, kept for tag-team scene restarts. */
  private bootData: Record<string, unknown> = {};
  /** Bounty contract this fight is settling, if any. Paid out by GameOverScene. */
  private bounty: { key: string; reward: number } | null = null;

  // ── Online multiplayer ─────────────────────────────────────────
  isOnline = false;
  private onlineKit: OnlineKit | null = null;
  private onlineEndReason: string | null = null;
  private onlineForfeitArmedUntil = 0;
  private onlinePingText: Phaser.GameObjects.Text | null = null;
  campaign: { slot: 0 | 1 | 2; worldId: string; fightId: string; isChallenge: boolean; hardMode?: boolean } | null = null;
  enemies: Fighter[] = [];
  enemyGroup!: Phaser.Physics.Arcade.Group;
  /** Extra hit bodies of the player's own (String's abdomen): npc shots overlap these too. */
  playerParts!: Phaser.Physics.Arcade.Group;
  invasionKit!: InvasionKit;
  invasionCoopKit: InvasionCoopKit | null = null;
  /**
   * City invasion (solo): the run starts bare — Click and E only, no upgrades, perk or
   * mastery — and the wave-end draft builds it back up through `cityLoadout()`.
   */
  cityRun = false;
  /** An island journey: the isle it is on. */
  journeyIsle: string | null = null;
  private cityMasteryOn = false;
  private cityLockedKeys = new Set<string>();


  // Dummy mode keys (arrow keys move the target, P fires, O wakes its abilities up)
  dummyUpKey!: Phaser.Input.Keyboard.Key;
  dummyDownKey!: Phaser.Input.Keyboard.Key;
  dummyLeftKey!: Phaser.Input.Keyboard.Key;
  dummyRightKey!: Phaser.Input.Keyboard.Key;
  private dummyFireKey!: Phaser.Input.Keyboard.Key;
  private dummyToggleKey!: Phaser.Input.Keyboard.Key;
  private dummyBackBtn: Phaser.GameObjects.Text | null = null;

  // ── Secret modes ───────────────────────────────────────────────────
  /** Which secret mode this bout is, if any. See `src/data/SecretModes.ts`. */
  secretMode: string | null = null;
  /**
   * Dummy mode. The opponent is the real element the player picked, standing
   * still and unable to die, with a five-second damage tally over its head.
   */
  dummyPractice = false;
  /** O toggles the target's abilities back on. It still never moves on its own. */
  private dummyAttacksOn = false;
  dummyComboDamage = 0;
  dummyComboResetAt = 0;
  private dummyComboText: Phaser.GameObjects.Text | null = null;
  private dummyBestCombo = 0;
  private dummyHudTexts: Phaser.GameObjects.Text[] = [];
  private dummyHudPlate: Phaser.GameObjects.Graphics | null = null;
  /** Tag Team: three of yours against three of theirs. */
  secretTag: SecretTagState | null = null;
  /** Set when this tag chain is settling an unstable forge — see the Disgraced Lab's second tier. */
  private stabilize: { result: string } | null = null;
  /** World Shift's five arenas. Idle (mapId null) in every other mode. */
  secretMapKit!: SecretMapKit;
  /** Duo's second opponent. */
  duoKit!: DuoKit;

  // Input keys
  wKey!: Phaser.Input.Keyboard.Key;
  aKey!: Phaser.Input.Keyboard.Key;
  sKey!: Phaser.Input.Keyboard.Key;
  dKey!: Phaser.Input.Keyboard.Key;
  qKey!: Phaser.Input.Keyboard.Key;
  eKey!: Phaser.Input.Keyboard.Key;
  rKey!: Phaser.Input.Keyboard.Key;
  fKey!: Phaser.Input.Keyboard.Key;
  /** Quantum Mastery's sixth slot. Unused by any kit directly — see `keyFor`, which hands it over as a kit's R/F/Q. */
  private gKey!: Phaser.Input.Keyboard.Key;
  spaceKey!: Phaser.Input.Keyboard.Key;
  /** slot ('e'/'r'/'f'/'q') -> mastery enhancement id bound over that ability this match. */
  masterySlotBinds: Record<string, string> = {};
  pausedAt = 0;

  // Shared state — reset in create()
  abilityBars: AbilityBarEntry[] = [];
  // Top-of-screen player health bar
  private hpBarFill?: Phaser.GameObjects.Rectangle;
  private hpBarShield?: Phaser.GameObjects.Rectangle;
  private hpBarClotted?: Phaser.GameObjects.Rectangle;
  private hpBarText?: Phaser.GameObjects.Text;
  /** Economy: the bill ticks and million pips over the top bar (made on first need). */
  private hpBarMoney?: Phaser.GameObjects.Graphics;
  private hpBarSwarm?: Phaser.GameObjects.Graphics;
  /** Painted layers from `arena/HpBarLayers.ts` (frail, sap, gold, tempered, weak…). */
  private hpBarLayers?: Phaser.GameObjects.Graphics;
  readonly hpBarY = 18;
  private hpGauge?: UI.PlayerHpGauge;
  trayFx?: UI.AbilityTrayFx;
  readonly hpBarW = 420;
  readonly hpBarH = 24;
  private dodgeOnCooldown = false;
  isDodging = false;
  /** `time.now` of the player's last dodge. Magma's Blunderblast only kicks straight out of one. */
  lastDodgeAt = -99999;
  private echoHypersenseNextDodgeAt = 0; // Echo Q+ Hypersense: internal auto-dodge throttle
  gameEnded = false;
  playerSpeedMult = 1;
  gauntletState: import('../data/GauntletData').GauntletState | null = null;
  /** Ranked best-of-3 series in flight — scored by RankedIntermissionScene, not here. */
  private rankedSeries: import('../data/RankedData').RankedSeries | null = null;
  gauntletSpeedMult = 1;
  // Card-system state (reset each match start)
  cardCrippleActive = false;
  cardCrippleSlowUntil = 0;
  private cardSluggishDisableDodge = false;
  private cardDodgeLengthMult = 1;
  private cardDodgeCdMult = 1;
  private cardPsychoActive = false;
  private cardBomberStacks = 0;

  // (Player fire state moved to FireKit)
  pointerWasDown = false;
  rightPointerWasDown = false;
  // Set true at match start if the mouse button that clicked the MenuScene
  // difficulty/start button is still physically held. While set, all pointer-down
  // input is suppressed until the button is released once, so no click-bound
  // ability auto-fires on the opening frames. Cleared by a one-shot pointerup.
  pointerInputLatched = false;
  // Held-click auto-fire: a plain click ability (no HOLD tag) re-casts for as long as the left
  // button stays down. Every kit reads its own press edge off the pointer, so rather than
  // teaching each one, the frame the ability comes off cooldown masks the button up for one
  // update — every kit then sees a fresh press on the next. `armed` is set while the ability
  // is cooling and spent by the pulse, so a kit that declines the cast is not pulsed again
  // until the next real cast; `pulsed` remembers to put the button back after dispatch.
  private clickAutoFireArmed = false;
  private clickAutoFirePulsed = false;
  nukeChanneling = false;
  nukeChannelEnd = 0;
  nukeLockStartTime = 0;

  // WaterKit
  waterKit!: WaterKit;
  lifeKit!: LifeKit;

  // Player water-specific state (Splash's downpour window lives in WaterKit)
  playerGeyserBuffUntil = 0;

  // Life state lives in LifeKit — see src/elements/kits/LifeKit.ts

  // Air keeps nothing in this scene: the assassin's clouds, abilities and world objects all
  // live in AirKit — see src/elements/kits/AirKit.ts.

  // NPC mirror state
  npcSpeedMult = 1;
  // (NPC fire state moved to FireKit)
  npcNukeChanneling = false;
  npcNukeChannelEnd = 0;
  npcGeyserBuffUntil = 0;

  // SoundKit (manages all sound state)
  soundKit!: SoundKit;

  // Earth kit — a registered kit since the 2026-12 rework; kept as a getter for the Quake perk and Dark Treachery.
  get earthKit(): EarthKit { return this.kits.get('earth') as EarthKit; }
  /** Registered since the 2026-12 rework; read by Memory's Rebirth drain. */
  get electricityKit(): ElectricityKit { return this.kits.get('electricity') as ElectricityKit; }

  /** Mutation node ids (`data/MutationTree.ts`) each duellist carries. The capstones live in `MutationKit`. */
  mutations: Set<string> = new Set();
  playerMutations: Set<string> = new Set();
  /** False when the thing in the npc slot owns its own body (a boss, the practice dummy). */
  mutationsLive = false;
  /** How long this foe has been fought, pauses left out. */
  fightMs = 0;
  mutationKit!: MutationKit;

  // Growth — managed by GrowthKit
  growthKit!: GrowthKit;
  // Generic toxic DOT status applied to the player (used by Death/Life kits)
  playerToxicUntil = 0;
  playerToxicDps = 0;
  playerToxicTickAccum = 0;
  playerToxicAura: Phaser.GameObjects.Arc | null = null;

  /**
   * Hunt's HUD only. Everything else about the element — all three forms, their abilities and
   * every world object they leave behind — lives in HuntKit; the scene keeps the three card
   * sets because the ability tray is its own furniture.
   */
  huntNormalHudCards: Phaser.GameObjects.GameObject[] = [];
  huntBeastHudCards: Phaser.GameObjects.GameObject[] = [];
  huntHybridHudCards: Phaser.GameObjects.GameObject[] = [];
  huntNormalFills: AbilityBarEntry[] = [];
  huntBeastFills: AbilityBarEntry[] = [];
  huntHybridFills: AbilityBarEntry[] = [];

  /**
   * Justice — managed by JusticeKit. Same deal as Hunt: two stances, so two card rows,
   * and the scene owns nothing else about the element.
   */
  justiceKit!: JusticeKit;
  /** Dream — managed by DreamKit. Drowsiness, the Sandmen and their recoil, and Delve's dreams. */
  dreamKit!: DreamKit;

  /** Paint (element id `chalk`) — managed by PaintKit. Canvases, painted floor, walls and Still Lifes. */
  chalkKit!: PaintKit;
  /** Clay (test element) — managed by ClayKit. The golem, the drawn shield, the wall run and the fused body. */
  clayKit!: ClayKit;
  /** Magma — managed by MagmaKit. The blunderbuss, the flintlocks, the drink, the core and the ship. */
  magmaKit!: MagmaKit;
  /** Illusion (test element) — managed by IllusionKit. Panes, folds, corner-hops and the crack. */
  illusionKit!: IllusionKit;
  /** Pressure (test element) — managed by PressureKit. Held charges, the gauntlet, orbs, vents and the floor. */
  pressureKit!: PressureKit;
  /** Astra (test element) — managed by AstraKit. Mass from space dust, antimatter, the comet, the Singularity. */
  astraKit!: AstraKit;
  /** Memory (test element) — managed by MemoryKit. Guilt, the shards' static, the snatch, Rebirth, the copy, the wounds. */
  memoryKit!: MemoryKit;
  /** String (test element) — managed by StringKit. The strings, the spiders, the hex strand, the puppet, the tomb. */
  stringKit!: StringKit;
  /** Ink (test element) — managed by InkKit. Finger guns, peels, the bounce, the anvil and Foux World. */
  inkKit!: InkKit;
  /** The player's tray cards, for Ink's Fourth Wall (Q+) to throw. Built only when the player is Ink. */
  inkHudCards: InkHudCard[] = [];
  /** The real E/R/F/Q keys while an Ink anvil has shuffled them. Null when they are in place. */
  private inkKeyBase: Phaser.Input.Keyboard.Key[] | null = null;
  /** Emotion (element id `conquest`) — managed by EmotionKit: the flag, the army and what it is feeling. */
  emotionKit!: EmotionKit;
  /** Passion (test element) — managed by PassionKit. The love bars, the pistol, the rose and the pose. */
  passionKit!: PassionKit;
  /** Ruin (test element) — managed by RuinKit. The wedge, the locks, the skewer, the spikes and the rot. */
  ruinKit!: RuinKit;
  /** Sand (test element, id `dune`) — managed by SandKit. The jump, the obbies, the storm and the worm. */
  sandKit!: SandKit;
  /** Paper (test element) — managed by PaperKit. The three storybooks, and the Journal behind them. */
  paperKit!: PaperKit;
  /** Death (test element) — managed by DeathKit. The doomsday clock, the katana and the deal. */
  deathKit!: DeathKit;
  /** Gold (element id `fortune`, test element) — managed by FortuneKit. */
  fortuneKit!: FortuneKit;
  /** Cloth (test element) — managed by ClothKit. The scarf, the pins and the loom. */
  clothKit!: ClothKit;
  /** Marrow (test element) — managed by MarrowKit. The bone bar, the fever and the cells. */
  marrowKit!: MarrowKit;
  /** Tempest (test element) — managed by TempestKit. The wind, the walls and the second axis. */
  tempestKit!: TempestKit;
  /** Myth (test element) — managed by MythKit. The crowd, the shards, the beast and Final Destiny. */
  mythKit!: MythKit;
  /** Psychic (test element) — managed by PsychicKit. Foreknowledge, stress and the whip. */
  psychicKit!: PsychicKit;
  /** Radiation (test element) — managed by RadiationKit. The tracer chain, the cone and the bunker. */
  radiationKit!: RadiationKit;
  /** Bind (test element) — managed by BindKit. The patron, its anger, and everything it charges. */
  bindKit!: BindKit;
  justiceGroundHudCards: Phaser.GameObjects.GameObject[] = [];
  justiceFlightHudCards: Phaser.GameObjects.GameObject[] = [];
  justiceGroundFills: AbilityBarEntry[] = [];
  justiceFlightFills: AbilityBarEntry[] = [];

  /** Registered kits (`kits/KitModule.ts`) — Fear and every element after it. See `registerKits()`. */
  readonly kits = new KitRegistry();
  fearPlayerYankUntil = 0; // read by movement lock, written by kit via api
  /** Bleed is a generic status (Amber mutation, husk statuses) — Hunt no longer applies it. */
  playerBleeding = false;
  playerBleedingUntil = 0;
  playerBleedAura: Phaser.GameObjects.Arc | null = null;

  // Time kit (replaces all inline sand/Time state)

  // Player upgrade state
  activeUpgrades: string[] = [];
  /** Online: the remote player's owned upgrade slots (from the lobby handshake). */
  npcUpgrades: string[] = [];
  /** Online: the remote player's mastery slot binds (from the lobby handshake). */
  private npcMasteryBinds: Record<string, string> = {};
  /** Online: whether the remote player has Element Mastery enabled. */
  npcMasteryOn = false;
  // Mastered Flameshredder — player burns from NPC fireballs
  playerBurningUntil = 0;
  playerBurnTickAccum = 0;
  playerBurnAura: Phaser.GameObjects.Arc | null = null;
  playerIntoxicationBar: Phaser.GameObjects.Rectangle | null = null;
  // (Pressure Charge / Flame Body / Flame Charge state moved to FireKit)
  fKeyHeldSince = 0;
  fKeyWasDown = false;


  lightKit!: LightKit;
  iceKit!: IceKit;
  crystalKit!: CrystalKit;
  techKit!: TechnologyKit;
  // Shared NPC cast ID field — set each frame after doAI() returns
  npcCastId: string | null = null;

  // Slime kit
  slimeKit!: SlimeKit;

  // (Fate state is now managed by FateKit)


  // ── Magnet (electricity + slime abstract combined) ───────────────────
  magnetKit!: MagnetKit;

  // ── Metal (electricity + fate abstract combined) — managed by MetalKit ─
  metalKit!: MetalKit;

  // ── Soul — managed by SoulKit ─────────────────────────────────────────
  soulKit!: SoulKit;

  // ── Plasma (electricity + light abstract combined) — managed by PlasmaKit ─
  plasmaKit!: PlasmaKit;

  /**
   * Hunt Mastery only (Weak Points + Beastling). Base Hunt is still inline above —
   * the kit reads the state it needs through its adapter.
   */
  huntKit!: HuntKit;
  huntMasteryOn = false;

  // ── Rubber — managed by RubberKit ────────────────────────────────
  rubberKit!: RubberKit;

  // ── Math (element id `magic`, abstract combined: slime + light) — managed by MathKit ──
  mathKit!: MathKit;


  // ── Echo (abstract combined: fate + light) kit ───────────────────────
  echoKit!: EchoKit;

  // ── Quantum (bonds two elements; the dodge key swaps between them) kit ─
  quantumKit!: QuantumKit;
  /** Non-null only when the player picked Quantum: the five-slot loadout. */
  playerLoadout: QuantumLoadout | null = null;
  /**
   * Quantum: every element the loadout carries. `playerIs(id)` is true for all of them, so a
   * carried element's forms, auras, passives and mastery keep running while another is live.
   * Empty for anyone else, which makes `playerIs` an exact `elementId` compare.
   */
  private loadoutSet = new Set<string>();
  /** Quantum: each carried element's active upgrade slots, so a carried kit reads its own. */
  private loadoutUpgrades = new Map<string, string[]>();
  /**
   * Quantum: the key the live element was reached through. The sixth slot's mastery ability is
   * only "bound" and its element's mastery only on while this is `'x6'` — see `masteryOnFor`,
   * `quantumBindFor` and `keyFor`.
   */
  private quantumLiveSlot: QuantumLiveSlot = 'click';
  /**
   * Mirror's borrowed kits (see `borrowElement`): the element that is doing the borrowing, set
   * the first time it borrows and null otherwise. While set, `loadoutSet` holds the elements
   * carried, and a borrowed element brings none of the player's own save for it.
   */
  private borrowHost: string | null = null;
  /** The borrowing element's own upgrades, restored whenever it is live again. */
  private borrowHostUpgrades: string[] = [];
  /** Mirror's Copycat: the key field swapped with E while a borrowed R/F ability rides on E. */
  private borrowKeySwap: 'r' | 'f' | null = null;
  /** Inert stand-ins handed to carried-but-not-live kits — see `keyFor` / `pointerFor`. */
  private inertKeys = new Map<Phaser.Input.Keyboard.Key, Phaser.Input.Keyboard.Key>();
  private inertPointer: Phaser.Input.Pointer | null = null;
  /** Non-null only when the npc side is Quantum: the elements it rotates through, first = start. */
  npcQuantumForms: string[] | null = null;
  /** Kept so a mid-match re-key can re-issue skin loadouts without losing the npc's. */
  npcSkinId: string | null = null;

  /** Splice: the two-row tray's card rects (Splice's own row, the loadout's row), for the kit's mode overlay. */
  spliceTrayRows: { splice: Phaser.Geom.Rectangle[]; loadout: Phaser.Geom.Rectangle[] } | null = null;

  // ── Subterfuge (abstract combined: slime + fate) kit ──────────────────
  subterfugeKit!: SubterfugeKit;
  /** True while Dark Treachery replays a foreign element's Q — hasUpgrade() reports
   * false so copied ultimates never pick up Q+/upgrade behavior. */
  foreignCastSuppress = false;

  // ── Oil kit ───────────────────────────────────────────────────────────
  oilKit!: OilKit;

  // ── Fire kit ──────────────────────────────────────────────────────────
  fireKit!: FireKit;
  skinsKit!: SkinsKit;
  /** Top-right status effect tray. Reads the local player's Fighter, so it works in every mode. */
  statusHudKit!: StatusHudKit;
  fireMasteryOn = false;
  fireBurstWindow: { time: number; dmg: number }[] = [];
  fireMasteryTrackedEnemies = new WeakSet<Fighter>();

  // ── Water mastery ─────────────────────────────────────────────────────
  waterMasteryOn = false;
  /** Rolling kill timestamps for the Riptide challenge (5 kills inside 3s). */
  waterKillWindow: number[] = [];
  waterMasteryTrackedEnemies = new WeakSet<Fighter>();

  // ── Air kit (mastery only — base air abilities still live in this scene) ──
  airKit!: AirKit;

  // ── Oil mastery ───────────────────────────────────────────────────────
  oilMasteryOn = false;
  /** Pain (id `sugar`). */
  private painMasteryOn = false;

  // ── Earth mastery ─────────────────────────────────────────────────────
  earthMasteryOn = false;
  gravityMasteryOn = false;
  // ── Metal mastery ─────────────────────────────────────────────────────
  metalMasteryOn = false;
  // ── Acid (slime) mastery ──────────────────────────────────────────────
  slimeMasteryOn = false;
  // ── Magnet mastery ────────────────────────────────────────────────────
  // ── Time (sand) mastery ───────────────────────────────────────────────
  timeMasteryOn = false;
  // ── Echo mastery ──────────────────────────────────────────────────────
  echoMasteryOn = false;
  // ── Soul mastery ──────────────────────────────────────────────────────
  soulMasteryOn = false;
  // ── Light mastery ─────────────────────────────────────────────────────
  lightMasteryOn = false;

  iceMasteryOn = false;

  // ── Crystal mastery ──────────────────────────────────────────────────
  crystalMasteryOn = false;

  // ── Electricity mastery ────────────────────────────────────────────────
  electricityMasteryOn = false;

  // ── Life mastery ──────────────────────────────────────────────────────
  lifeMasteryOn = false;

  // ── Creation mastery ──────────────────────────────────────────────────
  rubberMasteryOn = false;
  technologyMasteryOn = false;
  gunpowderMasteryOn = false;
  growthMasteryOn = false;
  subterfugeMasteryOn = false;
  plasmaMasteryOn = false;
  soundMasteryOn = false;
  illusionMasteryOn = false;
  duneMasteryOn = false;
  passionMasteryOn = false;
  magmaMasteryOn = false;
  bindMasteryOn = false;
  deathMasteryOn = false;
  chalkMasteryOn = false;
  psychicMasteryOn = false;
  ruinMasteryOn = false;
  marrowMasteryOn = false;
  waxMasteryOn = false;
  dreamMasteryOn = false;
  tempestMasteryOn = false;
  mythMasteryOn = false;
  clayMasteryOn = false;
  fortuneMasteryOn = false;
  magnetMasteryOn = false;
  radiationMasteryOn = false;
  paperMasteryOn = false;
  justiceMasteryOn = false;

  // ── Items kit ─────────────────────────────────────────────────────────
  private itemsKit!: ItemsKit;
  /** The player's crest: see CharmsKit. */
  charmsKit!: CharmsKit;
  /** The same engine for the opponent: its mutations, and in Legends its charms, boons and gear. */
  npcCharmsKit!: CharmsKit;
  /** Walking speed the opponent's stat effects are worth, folded into `npcSpeedMult` each frame. */
  npcBuildSpeedMult = 1;
  /** Both sides' focus for this match. */
  focusKit!: FocusKit;
  private artifactsKit!: ArtifactsKit;

  // ── Fate kit ──────────────────────────────────────────────────────────
  fateKit!: FateKit;
  fateMasteryOn = false;

  // Shared world effects (owner-aware)
  puddles: Puddle[] = [];
  geysers: Geyser[] = [];
  private painRainShadows: PainRainShadow[] = [];

  // ── Perk state ───────────────────────────────────────────────
  // Purge perk (Time/sand): save prior cooldownMult before halving it
  private purgePriorCooldownMult = 1;
  private purgePulseTween: Phaser.Tweens.Tween | null = null;
  // Rage perk (Hunt): rage meter
  playerHuntRage = 0;
  private npcHuntRage    = 0;
  private playerHuntRageBar: Phaser.GameObjects.Rectangle | null = null;
  private npcHuntRageBar: Phaser.GameObjects.Rectangle | null = null;
  playerHuntRageTriggeredBeast = false;
  private npcHuntRageTriggeredBeast    = false;

  constructor() {
    super({ key: 'ArenaScene' });
  }

  create(data: ArenaSceneData): void {
    setArenaSize(this, data.mode === 'invasion' && data.invasionMap === 'journey'); // Before anything asks how big the arena is.
    this.selectedElementId = data.elementId ?? 'fire';
    // ── Secret modes ────────────────────────────────────────────────
    this.secretMode = data.secretMode ?? null;
    this.dummyPractice = this.secretMode === 'dummy';
    this.secretTag = data.secretTag ?? null;
    // A tag chain that is settling an unstable forge. Carried, not acted on:
    // the fight plays out as an ordinary three-on-three and the results screen
    // is what grants (or burns) the element.
    this.stabilize = data.stabilize ?? null;
    this.dummyAttacksOn = false;
    this.dummyComboDamage = 0;
    this.dummyBestCombo = 0;
    this.dummyComboResetAt = 0;
    // Nothing in a practice bout is written to the save. Set on every entry,
    // both ways, so a mode change can never leave the lock stuck on.
    this.hub = data.hub ?? null;
    // Gems do not fight back either, so nothing done to them counts toward anything but shards.
    setProgressLocked(this.dummyPractice || this.hub?.mode === 'mine');
    // Quantum is several elements wearing one body: resolve the loadout up front and run the
    // whole of create() as Click's element, so every downstream read (upgrades, mastery binds,
    // the skin, the ability tray, every per-element gate) keys off a real kit rather than off
    // Quantum, which has none. `applyPlayerElement` does the same job for mid-match shifts.
    this.playerLoadout = this.selectedElementId === 'quantum' ? getQuantumLoadout() : null;
    // Splice opens on its own five abilities (element `quantum`); right click flips to the loadout's.
    this.elementId = this.playerLoadout ? 'quantum' : this.selectedElementId;
    // What each carried element brings is Quantum's call, not the element's own page: upgrades
    // only through Third State's per-slot switches, no perks, and mastery only through Quantum's
    // own (the borrowed passive and the sixth key) — see `QuantumLoadout.ts`.
    const lo = this.playerLoadout;
    // Splice's own kit (`quantum`) is always carried: its zone, passive and casts outlive a flip to the loadout.
    this.loadoutSet = new Set(lo ? ['quantum', ...carriedElements(lo)] : []);
    this.loadoutUpgrades = new Map(lo ? [...this.loadoutSet].map((id) => [id, upgradesFor(lo, id)]) : []);
    this.quantumLiveSlot = 'click';
    this.borrowHost = null;
    this.borrowHostUpgrades = [];
    // Every carried kit stands its own rig up on the one body; none of them may show — a
    // Quantum wears QuantumKit's own character all fight, whatever is live. Read lazily, as the
    // npc's element is only settled further down. Cleared on the way out (it is global).
    const nearQuantum = (f: Fighter | undefined, x: number, y: number): boolean =>
      !!f?.active && Math.abs(x - f.x) <= 3 && Math.abs(y - f.y) <= 48;
    BaseAvatar.rigFilter = (avatar, x, y) => {
      // Invasion co-op: an ally in another room takes their whole character with them, not
      // just the sprite. Rooms share coordinates, so our own rig standing on the same spot wins.
      if (this.invasionCoopKit?.isNpcAllyHidden() && this.isOnline && this.isInvasion
        && nearQuantum(this.npc, x, y) && !nearQuantum(this.player, x, y)) return false;
      if (avatar instanceof QuantumAvatar) return true;
      // Mirror wears its own glass body whatever kit it has borrowed.
      if (this.hub?.mode === 'mine' && nearQuantum(this.npc, x, y) && !nearQuantum(this.player, x, y)) return false;
      const mirrorRig = this.kits.get('mirror') as MirrorKit | undefined;
      const mv = mirrorRig?.rigVeto(avatar, x, y);
      if (mv !== undefined && mv !== null) return mv;
      if (this.playerLoadout && nearQuantum(this.player, x, y)) return false;
      return !(this.npcSelectedElementId === 'quantum' && nearQuantum(this.npc, x, y));
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { BaseAvatar.rigFilter = null; Fighter.creditUltDamage = null; releaseCharms(); Fighter.focusHit = null; });
    this.isInvasion = data.mode === 'invasion';
    this.isBossFight = data.mode === 'boss';
    this.isBossHard = this.isBossFight && data.bossHard === true;
    this.worldBossId = data.mode === 'worldboss' ? (data.bossId ?? null) : null;
    this.reality = data.reality ?? null;
    this.tagTeam = data.tagTeam ?? null;
    this.bootData = data as unknown as Record<string, unknown>;
    this.bossOutcome = null;
    this.bounty = data.bounty ?? null;
    this.isOnline = !!data.online;
    this.cityRun = this.isInvasion && data.invasionMap === 'city';
    this.journeyIsle = this.isInvasion && data.invasionMap === 'journey' ? (data.invasionIsle ?? 'fire') : null;
    this.cityMasteryOn = false;
    // One set of fields, two suppliers: the online handshake describes what the remote
    // player owns; the solo loadout describes what a Hard+ bot fights with. Everything
    // downstream (hasNpcUpgrade, npcMasteryActive, the kits) reads only these fields.
    this.npcUpgrades = data.online?.npcUpgrades ?? data.npcLoadout?.upgrades ?? [];
    this.npcMasteryBinds = data.online?.npcMasteryBinds ?? data.npcLoadout?.masteryBinds ?? {};
    this.npcMasteryOn = data.online?.npcMasteryOn ?? data.npcLoadout?.masteryOn ?? false;
    // A City co-op ally starts bare too, so their replica must not carry their saved loadout.
    if (this.isInvasion && data.invasionMap === 'city') { this.npcUpgrades = []; this.npcMasteryBinds = {}; this.npcMasteryOn = false; }
    this.onlineEndReason = null;
    this.onlineForfeitArmedUntil = 0;
    this.campaign = data.campaign ?? null;
    this.isles = data.isles ?? null;
    this.legends = data.legends ?? null;
    this.encounter = data.encounter ?? null;
    this.npcSelectedElementId = data.enemyElementId ?? (this.playerIs('fire') ? 'water' : 'fire');
    this.npcQuantumForms = this.npcSelectedElementId === 'quantum'
      ? ['quantum', ...(data.npcQuantumForms ?? Phaser.Utils.Array.Shuffle([...BOT_QUANTUM_POOL]).slice(0, 3))]
        .filter((id, i, a) => a.indexOf(id) === i)
      : null;
    const enemyElementId = this.npcQuantumForms ? this.npcQuantumForms[0] : this.npcSelectedElementId;
    this.npcElementId = enemyElementId;
    // A City run starts bare and Quantum carries abilities, not focuses.
    const focusArena = this;
    this.focusKit ??= new FocusKit({
      get player() { return focusArena.player; },
      get npc() { return focusArena.npc; },
      get enemies() { return focusArena.reachableEnemies; },
      get now() { return focusArena.time.now; },
      get isOnline() { return focusArena.isOnline; },
      isElement: (owner, id) => (owner === 'player' ? focusArena.elementId : focusArena.npcElementId) === id,
      get playerBurningUntil() { return focusArena.playerBurningUntil; },
      ignitePlayer: (until) => { focusArena.playerBurningUntil = Math.max(focusArena.playerBurningUntil, until); },
    });
    this.focusKit.begin(
      this.cityRun || this.playerLoadout ? null : (data.playerFocus ?? null),
      this.cityRun || this.npcQuantumForms ? null : (data.npcFocus ?? null),
    );
    const difficultyLevel = Math.max(1, Math.min(5, data.difficulty ?? 3));
    // Online: the "NPC" is a remote human replica — neutral stats matching a Player, no AI fuzz.
    const difficultyConfig: DifficultyConfig = this.isOnline
      ? { level: 3, label: 'PvP', hp: 200 * HP_SCALE, speed: 200, aimOffsetDeg: 0, dodgeRange: 0, castSkipChance: 0 }
      : (data.npcDifficulty ?? DIFFICULTY_PRESETS[difficultyLevel - 1]);
    this.npcDifficulty = difficultyConfig;
    // Ranked: a best-of-3 series rides through untouched and is handed back at the end.
    this.rankedSeries = data.ranked ?? null;

    this.playerElement = ELEMENT_MAP[this.elementId] ?? fireElement;
    // An alternate ultimate rides in the upgrade list (ALT_ULT_SLOT); the npc's list is already
    // known here, the player's is re-applied once activeUpgrades is read further down.
    this.npcElement    = withAltUlt(ELEMENT_MAP[enemyElementId] ?? waterElement, this.npcUpgrades);

    // Reset all mutable state
    this.techProjReg.clear();
    this.gameEnded = false;
    this.fightMs = 0;
    this.dodgeOnCooldown = false;
    this.isDodging = false;
    this.echoHypersenseNextDodgeAt = 0;
    this.abilityBars = [];
    this.inkHudCards = [];
    this.hpBarFill = undefined;
    this.hpBarShield = undefined;
    this.hpBarClotted = undefined;
    this.hpBarLayers = undefined;
    this.hpBarText = undefined;
    this.hpGauge = undefined;
    this.trayFx = undefined;
    // Reset perk-specific state
    this.purgePriorCooldownMult = 1;
    if (this.purgePulseTween) { this.purgePulseTween.stop(); this.purgePulseTween = null; }

    this.playerHuntRage = 0; this.npcHuntRage = 0;
    this.playerHuntRageBar?.destroy(); this.playerHuntRageBar = null;
    this.npcHuntRageBar?.destroy();    this.npcHuntRageBar = null;
    this.playerHuntRageTriggeredBeast = false;
    this.npcHuntRageTriggeredBeast    = false;
    this.playerSpeedMult = 1;
    this.gauntletState = data.gauntlet ?? null;
    this.gauntletSpeedMult = 1;
    this.npcBuildSpeedMult = 1;
    this.cardCrippleActive = false;
    this.cardCrippleSlowUntil = 0;
    this.cardSluggishDisableDodge = false;
    this.cardDodgeLengthMult = 1;
    this.cardDodgeCdMult = 1;
    this.cardPsychoActive = false;
    this.cardBomberStacks = 0;
    // Seed from the real pointer state rather than hardcoding false: the mouse button used to
    // click the difficulty/start button in MenuScene can still be physically down on the very
    // first Arena frame, and a hardcoded false reads that as a fresh click — instantly firing a
    // click-bound ability (e.g. Musket Shot) the moment the match starts.
    this.pointerWasDown = this.input.activePointer.isDown;
    this.rightPointerWasDown = this.input.activePointer.rightButtonDown();
    // If the mouse button is still down from clicking the difficulty/start button,
    // latch it out until released so continuous-fire click abilities (which check a
    // bare pointer.isDown / leftButtonDown() with no just-pressed guard) don't
    // auto-cast on the opening frames. Cleared by the first pointerup.
    this.pointerInputLatched = this.input.activePointer.leftButtonDown();
    if (this.pointerInputLatched) {
      this.input.once('pointerup', () => { this.pointerInputLatched = false; });
    }
    this.clickAutoFireArmed = false;
    this.clickAutoFirePulsed = false;
    this.nukeChanneling = false;
    this.nukeChannelEnd = 0;

    this.playerGeyserBuffUntil = 0;

    this.npcSpeedMult = 1;
    this.npcNukeChanneling = false;
    this.npcNukeChannelEnd = 0;
    this.npcGeyserBuffUntil = 0;

    this.npcCastId = null;

    setUpCoreKits(this, data);
    resetMutations(this);
    setUpLaterKits(this);
    this.puddles = [];
    this.geysers = [];
    this.painRainShadows = [];

    const screenW = this.scale.width;
    const screenH = this.scale.height;
    const W = screenW;
    const H = screenH;
    const cx = W / 2;
    const cy = H / 2;
    const pad = 32;

    // ── Background ────────────────────────────────────────────────
    if (this.isles) {
      paintIslesFloor(this, this.isles, W, H);
    } else if (this.legends) {
      paintLegendsFloor(this, this.legends.mapIndex, W, H);
    } else if (this.hub?.mode === 'mine') {
      // MineKit paints each floor as you come to it.
    } else if (this.campaign?.worldId) {
      drawCampaignBackground(this, this.campaign.worldId, W, H).setDepth(-100);
    } else if (this.isBossFight) {
      // The Disgraced King fights in his own throne room — DisgracedKingKit
      // paints it. Drawing the default grid here would sit on top of it.
    } else if (this.journeyIsle) {
      // The isle itself: JourneyStage bakes each screen of it.
    } else if (this.reality) {
      // The dungeon and the chapel are painted by their kits, same rule.
    } else {
      this.add.rectangle(cx, cy, W, H, 0x0d0d1a);
      this.add.rectangle(cx, cy, W - pad * 2, H - pad * 2, 0x181828);

      const grid = this.add.graphics();
      grid.lineStyle(1, 0x202038, 1);
      for (let x = pad; x < W - pad; x += 80) grid.lineBetween(x, pad, x, H - pad);
      for (let y = pad; y < H - pad; y += 80) grid.lineBetween(pad, y, W - pad, y);
    }

    const border = this.add.graphics();
    border.lineStyle(3, 0x3a3a5a, 1);
    if (!this.journeyIsle && this.hub?.mode !== 'mine') border.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

    // ── Physics ───────────────────────────────────────────────────
    this.physics.world.setBounds(pad, pad, W - pad * 2, H - pad * 2);

    this.projectiles = this.physics.add.group();

    // ── Fighters — texture driven by element choice ────────────────
    const playerTexture = ELEMENT_TEXTURES[this.elementId] ?? 'elem-fire';
    const npcTexture    = ELEMENT_TEXTURES[enemyElementId]  ?? 'elem-water';
    this.player = new Player(this, 180, cy, this.playerElement, playerTexture);
    // Bond research counts casts. A fresh Player is built every match, so this never stacks.
    // `elementId` is read at cast time, not now, so a Quantum's casts land on whichever half
    // actually cast them — which is the only reading that makes sense.
    this.player.on('cast', (abilityId: string) => QuantumBonds.noteCast(this.elementId, abilityId));
    this.player.incomingDamageMultiplier = 1;
    this.playerHealNumAccum = 0; this.npcHealNumAccum = 0;
    this.playerHealNumTimer = 0; this.npcHealNumTimer = 0;
    this.player.onHeal = (amt) => {
      this.playerHealNumAccum += amt;
      if (this.playerIs('life')) PlayerData.addMasteryStat('life', 'selfHealed', Math.round(amt));
      // Paper Mastery — "heal 150 by any means". Deliberately every heal in the game and not
      // just the element's own lotus, which is what "by any means" has to mean to be true.
      if (this.playerIs('paper')) PlayerData.addMasteryStat('paper', 'healedHp', Math.round(amt));
    };
    this.player.onDamaged = (amt) => {
      // Rubber Mastery — Vulcanization cures off damage soaked.
      if (this.playerIs('rubber')) this.rubberKit.onPlayerDamaged(amt);
    };
    this.npc = new NpcOpponent(this, W - 180, cy, this.npcElement, npcTexture, difficultyConfig);
    this.npc.onHeal = (amt) => { this.npcHealNumAccum += amt; };
    // Ultimates are charged by fighting rather than by waiting — see `Fighter.ultCharge`. An
    // online opponent is a replica whose casts its owner already paid for.
    this.player.ultChargeEnabled = true;
    this.npc.ultChargeEnabled = !this.isOnline;
    Fighter.creditUltDamage = (victim, amount) => this.creditUltDamage(victim, amount);
    // True Nightmare: it dashes out of the way, and one cast in four goes twice.
    (this.npc as NpcOpponent).trueNightmare = this.secretMode === 'truenightmare';
    // In 1v1 the single opponent is tracked in enemies; invasion starts empty and fills via the InvasionKit
    this.enemies = this.isInvasion ? [] : [this.npc];

    // ── Apply mutations ──────────────────────────────────────────────
    this.mutationsLive = false;
    this.mutations = new Set(data.mutations ?? []);
    this.playerMutations = new Set(data.playerMutations ?? []);

    // The boss owns its own body outright (HP, position, invincibility windows),
    // so mutations must not touch it. Reality's trials keep the normal path —
    // their room-five duel is a standard expert bot — but the chapel body is
    // kit-owned like every other boss.
    if (!this.isInvasion && !this.isBossFight && !this.worldBossId && this.reality?.kind !== 'boss') {
      if (this.dummyPractice) {
        // The practice range: a real element, immortal in the literal sense
        // rather than the "very large number" sense.
        this.npc.immortal = true;
        this.npc.hideHealthBar();
      } else {
        this.mutationsLive = true;
      }
    }

    // Tag Team: the foe on the floor keeps whatever the last element left it at.
    if (this.secretTag && this.secretTag.enemyHp !== null) {
      this.npc.hp = Math.max(1, Math.min(this.npc.maxHp, this.secretTag.enemyHp));
    }

    // ── Practice range furniture ─────────────────────────────────────
    // Nothing in here can be won, so the only way out is a button.
    if (this.dummyPractice) {
      this.dummyBackBtn = this.add.text(14, 14, '◀ BACK', {
        fontSize: '15px',
        fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif',
        color: '#aaaaaa',
        backgroundColor: '#222222',
        padding: { x: 8, y: 4 },
      }).setDepth(30).setInteractive({ useHandCursor: true });
      this.dummyBackBtn
        .on('pointerover', () => this.dummyBackBtn!.setColor('#ffffff'))
        .on('pointerout',  () => this.dummyBackBtn!.setColor('#aaaaaa'))
        // Explicit {} (not omitted) — Phaser only overwrites scene data when the
        // argument is truthy, so omitting it here would leak a stale { mode: 'invasion' }.
        .on('pointerdown', () => {
          // The lock is per-bout; leaving has to lower it or the whole profile
          // stays frozen until the next fight starts.
          setProgressLocked(false);
          this.scene.start('MenuScene', {});
        });
    } else {
      this.dummyBackBtn = null;
    }

    if (this.dummyPractice) this.buildDummyHud();

    // ── Unified enemy physics group ────────────────────────────────
    this.enemyGroup = this.physics.add.group();
    this.playerParts = this.physics.add.group();
    if (!this.isInvasion) {
      this.enemyGroup.add(this.npc, true);
    }
    this.showMutationLabel(cx, pad + 14);

    // ── Gauntlet boosts ───────────────────────────────────────────────
    if (this.gauntletState) {
      this.applyGauntletBoosts(this.gauntletState);
    }

    // ── Item buffs ────────────────────────────────────────────────────
    {
      const arena = this;
      if (this.itemsKit) {
        this.itemsKit.reset();
      } else {
        this.itemsKit = new ItemsKit({
          get scene() { return arena; },
          get player() { return arena.player; },
          get npc() { return arena.npc; },
          applySelfDamage: (n) => arena.player.applySelfDamage(n),
          applyPlayerSpeedMult: (f) => { arena.gauntletSpeedMult *= f; },
          showFloatingText: (x, y, t, c) => arena.spawnFloatingText(x, y, t, c),
        });
      }
      // Nothing packed for another mode comes into a legend, and nothing is spent by one.
      if (!this.legends) { this.itemsKit.applyConsumed(consumedItemIds); clearConsumedItems(); }

      // The crest. In the Ten Isles every charm you own works; everywhere else only an ascended one does.
      this.charmsKit ??= new CharmsKit({
        side: 'player',
        get player() { return arena.player; },
        get enemies() { return arena.reachableEnemies; },
        applySpeedMult: (f) => { arena.gauntletSpeedMult *= f; },
      });
      this.npcCharmsKit ??= new CharmsKit({
        side: 'npc',
        get player() { return arena.npc; },
        get enemies() { return [arena.player]; },
        applySpeedMult: (f) => { arena.npcBuildSpeedMult *= f; },
      });
      const foeMutations = this.mutationsLive ? this.mutations : new Set<string>();
      this.charmsKit.reset([
        ...(this.legends ? buildEffects(this.legends.you) : crestEffects(this.elementId, this.isles ? 'campaign' : 'other')), ...mutationEffects(this.playerMutations),
      ], this.playerMutations.size > 0 || foeMutations.size > 0);
      const foeBuild = this.legends?.foe ?? this.encounter?.foe ?? (this.hub?.mode === 'duel' ? this.hub.build : undefined);
      this.npcCharmsKit.reset([...(foeBuild ? buildEffects(foeBuild) : []), ...mutationEffects(foeMutations)], this.playerMutations.size > 0 || foeMutations.size > 0);
      this.mutationKit.arm('player', this.playerMutations);
      this.mutationKit.arm('npc', foeMutations);

      // Vault artifacts ride the same arming step but are their own kit — see ArtifactsKit
      // for why a rule-changing relic cannot be expressed as an ItemEffect.
      if (this.artifactsKit) {
        this.artifactsKit.reset();
      } else {
        this.artifactsKit = new ArtifactsKit({
          get scene() { return arena; },
          get player() { return arena.player; },
          get npc() { return arena.npc; },
          get projectiles() { return arena.projectiles; },
          applyPlayerSpeedMult: (f) => { arena.gauntletSpeedMult *= f; },
          showFloatingText: (x, y, t, c) => arena.spawnFloatingText(x, y, t, c),
        });
      }
      if (!this.legends) { this.artifactsKit.arm(armedArtifactIds); clearArmedArtifacts(); }
    }

    this.focusKit.arm();

    // ── Infinity scaling — apply after boosts and mutations ──────────
    if (data.hpMult && data.hpMult > 1) {
      this.npc.setMaxHp(Math.round(this.npc.maxHp * data.hpMult));
    }
    if (data.npcOutgoingDamageMult && data.npcOutgoingDamageMult > 1) {
      this.npc.outgoingDamageMult *= data.npcOutgoingDamageMult;
    }

    wireCombatEvents(this);
    // ── Online multiplayer wiring ─────────────────────────────────
    // PvP uses OnlineKit; invasion co-op uses InvasionCoopKit (wired further
    // below, alongside the rest of the invasion mode setup).
    if (this.isOnline && !this.isInvasion) {
      if (!this.onlineKit) {
        const arena = this;
        const api: OnlineArenaApi = {
          get player() { return arena.player; },
          get npc() { return arena.npc; },
          get worldW() { return arena.scale.width; },
          buildNpcContext: (tx, ty) => arena.buildNpcContext(tx, ty),
          aim: () => {
            // Myth's Final Destiny aims down the first-person facing; the cursor is captured.
            const fps = arena.mythKit?.netAim();
            if (fps) return fps;
            const p = arena.input.activePointer;
            return { x: p.worldX, y: p.worldY };
          },
          spawnDamageNumber: (x, y, a) => arena.spawnDamageNumber(x, y, a),
          showFloatingText: (x, y, t, c) => arena.showFloatingText(x, y, t, c),
          endOnlineMatch: (won, reason) => arena.endOnlineMatch(won, reason),
          isPlayerInvisible: () => (arena.playerIs('technology') && (arena.techKit.isPlayerSheltered() || arena.techKit.isPlayerAdminInvisible()))
            // Devotion: carried off by the chariot.
            || (arena.playerIs('passion') && arena.passionKit.isRiding('player'))
            // Fear: creeping.
            || ((arena.kits.get('silence') as FearKit | undefined)?.isPlayerHidden() ?? false)
            // Illusion: shrunk and hidden behind a Guise clone.
            || (arena.playerIs('illusion') && arena.illusionKit.isGuised('player')),
          playerStealth: () => 0,
          setRemoteStealth: () => {},
          onTechMsg: (msg) => arena.techKit.handleNetMsg(msg),
          onSilenceMsg: () => {},
          onIllusionMsg: (msg) => arena.illusionKit.handleNetMsg(msg),
        onPsychicMsg: (msg) => arena.psychicKit.handleNetMsg(msg),
        onPaintMsg: (msg) => arena.chalkKit.handleNetMsg(msg),
          replayNpcMastery: (enhId, tx, ty) => arena.replayNpcMastery(enhId, tx, ty),
          onNpcQuantumSwap: (elementId, upgrades, masteryBinds, masteryOn, skin) => {
            arena.applyNpcElement(elementId, { upgrades, masteryBinds, masteryOn, skin });
            // A Mirror borrowing a kit rides the same message; only a real Quantum keeps forms.
            if (arena.npcSelectedElementId === 'quantum') arena.quantumKit.noteNpcSwapped(elementId);
          },
          npcSpeedMult: () => arena.npcSpeedMult,
          gameNow: () => arena.time.now,
        };
        this.onlineKit = new OnlineKit(api);
      }
      this.onlineKit.reset();
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.onlineKit?.detach());
    }
    if (this.isOnline) {
      this.onlinePingText = this.add.text(this.scale.width - 12, 40, '', {
        fontSize: '12px', fontFamily: '"Trebuchet MS", "Segoe UI", Tahoma, sans-serif', color: '#88ccbb',
      }).setOrigin(1, 0).setDepth(30);
      this.time.addEvent({
        delay: 1000,
        loop: true,
        callback: () => {
          if (this.onlinePingText?.active) this.onlinePingText.setText(`📶 ${Net.latencyMs} ms`);
        },
      });
    }

    this.player.on('damaged', (n: number) => {
      // Illusion Mastery — Masquerade: a masked opponent's bonus is taken back out of the
      // number before it is drawn, and only out of the number. Every other listener on this
      // event, and the health bar itself, still sees the real hit — the mask lies to the
      // player's eyes, not to the simulation.
      this.spawnDamageNumber(this.player.x, this.player.y - 34, this.illusionKit.maskDisplayDamage(n));
    });
    // Growth: Auxiliary Growth clone — inhabit it instead of dying
    this.player.on('damaged', (amount: number) => {
      if (!this.playerIs('growth') || amount <= 0) return;
      this.growthKit.onPlayerDamaged();
    });
    this.npc.on('damaged', (n: number) => {
      this.spawnDamageNumber(this.npc.x, this.npc.y - 34, n);
    });
    this.npc.on('damaged', (amount: number) => {
      if (this.npcElement.id !== 'growth' || amount <= 0) return;
      this.growthKit.onNpcDamaged();
    });

    // ── Crit event listeners ───────────────────────────────────────
    this.npc.on('damaged-crit', (n: number) => {
      this.showFloatingText(this.npc.x, this.npc.y - 42, `CRIT! ${n}`, '#ffcc00');
    });
    this.player.on('damaged-crit', (n: number) => {
      this.showFloatingText(this.player.x, this.player.y - 42, `CRIT! ${n}`, '#ff6666');
    });

    // ── Input ──────────────────────────────────────────────────────
    const kb = this.input.keyboard!;
    this.wKey     = kb.addKey(Phaser.Input.Keyboard.KeyCodes.W);
    this.aKey     = kb.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.sKey     = kb.addKey(Phaser.Input.Keyboard.KeyCodes.S);
    this.dKey     = kb.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.qKey     = kb.addKey(Phaser.Input.Keyboard.KeyCodes.Q);
    this.eKey     = kb.addKey(Phaser.Input.Keyboard.KeyCodes.E);
    this.rKey     = kb.addKey(Phaser.Input.Keyboard.KeyCodes.R);
    this.fKey     = kb.addKey(Phaser.Input.Keyboard.KeyCodes.F);
    this.inkKeyBase = null;
    this.borrowKeySwap = null;
    this.gKey     = kb.addKey(Phaser.Input.Keyboard.KeyCodes.G);
    this.spaceKey = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    // Key objects outlive a scene restart; a City run seals R/F/Q, so every match unseals first.
    this.qKey.enabled = this.rKey.enabled = this.fKey.enabled = true;
    this.cityLockedKeys.clear();
    if (this.cityRun) {
      for (const k of ['R', 'F', 'Q']) {
        if (!this.playerElement.abilities.some((a) => a.displayKey === k)) continue;
        this.cityLockedKeys.add(k);
        this.cityKey(k).enabled = false;
      }
    }

    // Dummy mode: arrow keys move the dummy; P fires its fireball
    this.dummyUpKey    = kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP);
    this.dummyDownKey  = kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN);
    this.dummyLeftKey  = kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT);
    this.dummyRightKey = kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT);
    this.dummyFireKey  = kb.addKey(Phaser.Input.Keyboard.KeyCodes.P);
    // Practice range only: wakes the target's abilities back up (it still never walks).
    this.dummyToggleKey = kb.addKey(Phaser.Input.Keyboard.KeyCodes.O);

    // Pause menu: Esc opens PauseMenuScene overlay.
    // Online: pausing would desync the peers, so ESC-ESC forfeits instead.
    kb.on('keydown-ESC', () => {
      if (this.isOnline) {
        if (this.gameEnded) return;
        if (this.time.now < this.onlineForfeitArmedUntil) {
          if (this.isInvasion) this.invasionCoopKit?.leaveRun();
          else this.onlineKit?.forfeit();
        } else {
          this.onlineForfeitArmedUntil = this.time.now + 2000;
          this.showFloatingText(this.player.x, this.player.y - 46, 'Press ESC again to leave', '#ffcc00');
        }
        return;
      }
      this.openPauseMenu();
    });
    this.events.on(Phaser.Scenes.Events.RESUME, () => {
      // Shift Date.now()-based cooldowns forward by pause duration so HUD bars stay accurate
      const shift = Date.now() - this.pausedAt;
      this.player.shiftCooldowns(shift);
      this.npc.shiftCooldowns(shift);
    });

    // ── HUD ────────────────────────────────────────────────────────
    this.createHUD(screenW, screenH);

    setUpModeKits(this, data, difficultyConfig, W, cy);
    if (this.journeyIsle) setArenaCameras(this);
    // ── Arena labels ───────────────────────────────────────────────
    if (!this.isInvasion && !this.isBossFight && !this.worldBossId && !this.reality && this.isles?.kind !== 'voyage' && this.hub?.mode !== 'mine') {
      this.add.text(180, 20, `${this.playerElement.emoji} YOU`, {
        fontSize: '14px', color: '#ffffff',
      }).setOrigin(0.5).setDepth(20);
      this.add.text(screenW - 180, 20, `ENEMY ${this.npcElement.emoji}`, {
        fontSize: '14px', color: '#aaaaaa',
      }).setOrigin(0.5).setDepth(20);
    }

    // Soul: corpse-queue HUD is built lazily by SoulKit itself.
    // Time element: charge bar rendered per-frame above player; no separate HUD text needed
    // Metal: arsenal HUD bar
    if (this.playerIs('metal')) {
      this.metalKit.initHud();
    }

    // ── Audio ──────────────────────────────────────────────────────
    // The fight opens with a stinger and the groove that matches the mode; the
    // arena track then thickens on its own as the fight turns (see `update`).
    this.startFightAudio();
  }

  /**
   * Picks the music for this fight and plays the opening sting. Boss fights get
   * their own low, slow track and a longer intro so the sting has room.
   */
  private startFightAudio(): void {
    // Scene restarts wipe the timer along with everything else, so this is
    // re-armed per match rather than guarded against double-registration.
    this.time.addEvent({ delay: 250, loop: true, callback: () => this.updateMusicIntensity() });

    if (this.isBossFight || this.worldBossId) {
      Sfx.play('boss-intro');
      Music.play('boss', { intensity: 0.55 });
      return;
    }

    Sfx.play('countdown-go');
    if (this.isInvasion) Music.play('invasion', { intensity: 0.4 });
    else if (this.isOnline) Music.play('online', { intensity: 0.45 });
    else if (this.legends) Music.play(this.legends.foe.rank === 'fight' ? 'gauntlet' : 'boss', { intensity: 0.5 });
    else if (this.gauntletState) Music.play('gauntlet', { intensity: 0.45 });
    else Music.play('arena', { intensity: 0.35 });
  }

  /**
   * Drives the music mix from how the fight is actually going: how hurt the
   * player is, how close the opponent is to dying, and how long it has run.
   * Called on a timer rather than every frame — the engine eases toward the
   * value anyway, so sampling it four times a second is plenty.
   */
  private updateMusicIntensity(): void {
    if (this.gameEnded) return;
    const playerHurt = 1 - Math.max(0, this.player.hp) / Math.max(1, this.player.maxHp);
    const foeHurt = this.npc?.active
      ? 1 - Math.max(0, this.npc.hp) / Math.max(1, this.npc.maxHp)
      : 0;
    // Weighted toward the player's own danger — a fight you are losing should
    // sound more urgent than one you are winning.
    const base = (this.isBossFight || this.worldBossId) ? 0.5 : 0.3;
    Music.setIntensity(Math.min(1, base + playerHurt * 0.5 + foeHurt * 0.2));

    // A separate heartbeat under 25% HP, so low health is felt and not just seen.
    if (this.player.active && playerHurt > 0.75) Sfx.play('low-health');
  }

  /**
   * Show (or with `null`, clear) an element-specific effect in the top-right status tray.
   * Only for effects with no generic `Fighter` field behind them — anything in
   * `STATUS_DESCRIPTORS` already appears automatically. Player-side only; the tray shows
   * what is on you, so kits must not register the npc's copy of an effect.
   */
  setStatusIndicator(id: string, status: CustomStatus | null): void {
    this.statusHudKit?.setCustom(id, status);
  }

  /**
   * Strip every discrete debuff off a fighter, and report how many came off.
   *
   * `clearDebuffs` does the work off the status-descriptor table, which is the honest list. The
   * extra lines here are the older, duplicated copies of three of the *player's* own DOT timers
   * that ArenaScene still keeps alongside the ones on `Fighter` — a cleanse that missed them would
   * leave a burn ticking with no burn showing in the tray.
   */
  purgeDebuffs(f: Fighter): number {
    let n = clearDebuffs(f);
    if (f === this.player) {
      if (this.playerBurningUntil > this.time.now) { this.playerBurningUntil = 0; n++; }
      if (this.playerToxicUntil > this.time.now) { this.playerToxicUntil = 0; n++; }
      if (this.playerBleeding) { this.playerBleeding = false; this.playerBleedingUntil = 0; n++; }
    }
    return n;
  }

  /**
   * Rename one ability card in place, keeping its key cap.
   *
   * For a slot whose ability changes identity *mid-match*, which the tray cannot be built already
   * knowing about — Bind's mastery, where the god takes a slot for its ultimate and hands back a
   * Pathetic Stab in the hole it left.
   */
  setAbilityCardLabel(abilityId: string, name: string, description: string): void {
    const ab = this.player?.element.abilities.find((a) => a.id === abilityId);
    for (const entry of this.abilityBars) {
      if (entry.abilityId !== abilityId) continue;
      // A mastery card's id is not one of the element's abilities; keep the key cap it was built with.
      const key = ab?.displayKey ?? entry.lbl?.text.split('  ')[0] ?? '';
      entry.lbl?.setText(`${key}  ${name}`);
      entry.desc?.setText(description);
    }
  }


  /**
   * Every element's mastery flag, from the save — or, for Quantum, from its loadout: a carried
   * element's mastery is never its own page's call there (see `masteryOnFor`). Re-run on every
   * routed key press in a Quantum fight, because the sixth slot's element is only mastered
   * while it is the element reached through G.
   */
  applyMasteryFlags(): void {
    this.fireMasteryOn = this.masteryOnFor('fire');
    this.waterMasteryOn = this.masteryOnFor('water');
    this.oilMasteryOn = this.masteryOnFor('oil');
    this.painMasteryOn = this.masteryOnFor('sugar');
    this.lifeMasteryOn = this.masteryOnFor('life');
    this.earthMasteryOn = this.masteryOnFor('earth');
    this.gravityMasteryOn = this.masteryOnFor('gravity') && this.masteryEarned('gravity');
    this.metalMasteryOn = this.masteryOnFor('metal');
    this.slimeMasteryOn = this.masteryOnFor('slime');
    this.timeMasteryOn = this.masteryOnFor('sand');
    this.echoMasteryOn = this.masteryOnFor('echo');
    this.soulMasteryOn = this.masteryOnFor('soul');
    this.lightMasteryOn = this.masteryOnFor('light');
    this.iceMasteryOn = this.masteryOnFor('ice');
    this.crystalMasteryOn = this.masteryOnFor('crystal');
    this.electricityMasteryOn = this.masteryOnFor('electricity');
    this.fateMasteryOn = this.masteryOnFor('fate');
    this.rubberMasteryOn = this.masteryOnFor('rubber');
    this.technologyMasteryOn = this.masteryOnFor('technology');
    this.gunpowderMasteryOn = this.masteryOnFor('gunpowder');
    this.growthMasteryOn = this.masteryOnFor('growth');
    this.subterfugeMasteryOn = this.masteryOnFor('subterfuge');
    this.plasmaMasteryOn = this.masteryOnFor('plasma');
    this.huntMasteryOn = this.masteryOnFor('hunt');
    // Sound's old mastery (Audience Participation) may have left the flag on; the drum major's must be earned.
    this.soundMasteryOn = this.masteryOnFor('sound') && this.masteryEarned('sound');
    this.illusionMasteryOn = this.masteryOnFor('illusion');
    this.duneMasteryOn = this.masteryOnFor('dune');
    // The charmer's old mastery may have left the flag on; only the priest's completes it now.
    this.passionMasteryOn = this.masteryOnFor('passion') && this.masteryEarned('passion');
    this.magmaMasteryOn = this.masteryOnFor('magma');
    this.bindMasteryOn = this.masteryOnFor('bind');
    this.deathMasteryOn = this.masteryOnFor('death');
    this.chalkMasteryOn = this.masteryOnFor('chalk');
    // Psychic's mastery was redone after the chess rework; the old one may have left the flag on.
    this.psychicMasteryOn = this.masteryOnFor('psychic') && this.masteryEarned('psychic');
    this.ruinMasteryOn = this.masteryOnFor('ruin');
    this.marrowMasteryOn = this.masteryOnFor('marrow');
    this.waxMasteryOn = this.masteryOnFor('wax');
    // Dream's old Dream Duel mastery may have left the flag on; the sandman's has to be earned.
    this.dreamMasteryOn = this.masteryOnFor('dream') && this.masteryEarned('dream');
    this.tempestMasteryOn = this.masteryOnFor('tempest');
    this.mythMasteryOn = this.masteryOnFor('myth');
    this.clayMasteryOn = this.masteryOnFor('clay');
    // has its own requirements, so it also has to be earned.
    // Same for Gold: the retired shopkeeper's Battle Pass mastery may have left `fortune` switched on.
    this.fortuneMasteryOn = this.masteryOnFor('fortune') && this.masteryEarned('fortune');
    // And Magnet: the retired Metal Detector mastery may have left `magnet` switched on.
    this.magnetMasteryOn = this.masteryOnFor('magnet') && this.masteryEarned('magnet');
    // And Radiation: the retired Sniper's Instinct mastery may have left `radiation` switched on.
    this.radiationMasteryOn = this.masteryOnFor('radiation') && this.masteryEarned('radiation');
    this.paperMasteryOn = this.masteryOnFor('paper');
    this.justiceMasteryOn = this.masteryOnFor('justice');
  }

  /**
   * Whether an element's mastery is on for the player. Plain fights read the save. Quantum
   * carries no element's mastery as such: the borrowed passive's element is always mastered,
   * and the sixth key's element only while it is live *through* that key — kits gate both their
   * passive and the cast of their bindable on one `masteryActive`, so this is as narrow as the
   * borrowed ability can be made without touching fifty kits.
   */
  private masteryOnFor(elementId: string): boolean {
    // A legend starts bare: its own cards say what is mastered, never the save.
    if (this.legends) return this.legends.you.masteryOn && elementId === (this.borrowHost ?? this.legendElement);
    const lo = this.playerLoadout;
    // A borrowed kit is the enemy's, not the player's: their own mastery of it never comes along.
    if (!lo) return (!this.borrowHost || elementId === this.borrowHost) && PlayerData.isMasteryEnabled(elementId);
    if (!lo.mastered) return false;
    if (lo.passive === elementId) return true;
    return lo.sixth?.elementId === elementId && this.quantumLiveSlot === 'x6';
  }

  private masteryEarned(id: string): boolean { return !!this.legends || isMasteryComplete(id); }
  private get legendElement(): string { return (this.bootData as { elementId?: string } | null)?.elementId ?? this.elementId; }

  /** QuantumKit reports which key the live element was reached through — see `quantumLiveSlot`. */
  setQuantumLiveSlot(slot: QuantumLiveSlot): void {
    if (slot === this.quantumLiveSlot) return;
    this.quantumLiveSlot = slot;
    this.applyMasteryFlags();
  }

  /**
   * Quantum's one mastery bind: the sixth key's ability, reported to its element's kit as bound
   * over `sixth.over`. Static when that element does not also sit on that slot, so a kit that
   * caches its bound slot still finds it; when it does — Fire on F and Fire's mastery ability
   * on G — only while G is what the player pressed, so F still casts Fire's own F.
   */
  private quantumBindFor(elementId: string, slot: string): string | null {
    const lo = this.playerLoadout;
    const six = lo?.sixth;
    if (!lo || !six || six.elementId !== elementId || six.over !== slot) return null;
    if (lo.slots[slot as keyof typeof lo.slots] === elementId && this.quantumLiveSlot !== 'x6') return null;
    return six.enhId;
  }

  /** The mastery enhancement id bound over the given ability slot this match, or null. */
  masteryBindFor(slot: string): string | null {
    if (slot === 'e') return null; // E is never replaceable, like Click
    if (this.playerLoadout) return this.quantumBindFor(this.elementId, slot);
    return this.masterySlotBinds[slot] ?? null;
  }

  /** The mastery enhancement the opponent (remote player or Nightmare bot) bound over the given slot, or null. */
  npcMasteryBindFor(slot: string): string | null {
    if (!this.npcMasteryOn || slot === 'e') return null;
    return this.npcMasteryBinds[slot] ?? null;
  }

  /** Whether the opponent (remote player or Nightmare bot) has Element Mastery on (drives their passives). */
  get npcMasteryActive(): boolean {
    return this.npcMasteryOn;
  }

  /**
   * Broadcast a bindable mastery ability the local player just cast, so the peer's
   * sim can replay it (see {@link replayNpcMastery}). Kits call this on cast.
   */
  broadcastMasteryCast(enhId: string): void {
    if (!this.isOnline) return;
    if (!this.isInvasion) this.onlineKit?.sendMasteryCast(enhId);
    else if (isCoopRelayId(enhId)) this.invasionCoopKit?.sendMasteryCast(enhId);
  }

  /**
   * Online: replay a bindable mastery ability the opponent just cast. Their cast is
   * broadcast as a normal `{t:'cast', id}` with the enhancement id; OnlineKit routes
   * ids it can't find in `element.abilities` here, and we dispatch to the owning kit's
   * NPC-side handler so the effect resolves on this (victim) sim. Unimplemented
   * masteries are a harmless no-op.
   */
  /**
   * Memory's Rebirth, the victim's half: the side that was struck loses part of whatever its
   * element has snowballed — weapons, money, kills, crowns, meters, stacks. Always run on the sim
   * that owns that body (a relayed `memory-reborn` lands here for our own player). Returns short
   * labels of what was taken, for the floating text.
   */
  memoryRebirthDrain(owner: 'player' | 'npc'): string[] {
    const out: string[] = [];
    // MEMORY-DRAINS (one dispatch per element; the kits own the numbers)
    const is = (id: string): boolean => (owner === 'player' ? this.playerIs(id) : this.npcElement.id === id);
    const drains: [string, { rebirthDrain(o: 'player' | 'npc'): string | null } | undefined][] = [
      ['fortune', this.fortuneKit], ['subterfuge', this.subterfugeKit],
      ['sound', this.soundKit], ['soul', this.soulKit], ['conquest', this.emotionKit],
      ['metal', this.metalKit], ['electricity', this.electricityKit], ['light', this.lightKit],
      ['growth', this.growthKit], ['marrow', this.marrowKit], ['justice', this.justiceKit],
      ['pressure', this.pressureKit], ['astra', this.astraKit], ['bind', this.bindKit],
      ['magnet', this.magnetKit], ['myth', this.mythKit],
    ];
    for (const [id, kit] of drains) {
      if (!kit || !is(id)) continue;
      const label = kit.rebirthDrain(owner);
      if (label) out.push(label);
    }
    return out;
  }

  replayNpcMastery(enhId: string, tx: number, ty: number): void {
    replayNpcMastery(this, enhId, tx, ty);
  }

  /**
   * Ultimate charge for a hit that landed: whoever took it banks the damage, and so does
   * whoever dealt it. The npc slot holds an ally in co-op, which never earns off the player.
   */
  private creditUltDamage(victim: Fighter, amount: number): void {
    // Striking a lever is not fighting anyone.
    if (isStrikeTarget(victim)) return;
    const npcHostile = !this.npc?.allyDamageBlocked;
    if (victim === this.player) {
      this.player.addUltCharge(amount);
      if (npcHostile) { this.npc?.addUltCharge(amount); this.npcCharmsKit?.onDealt(victim, amount); }
    } else if (victim === this.npc) {
      this.npc.addUltCharge(amount);
      if (npcHostile) { this.player?.addUltCharge(amount); this.charmsKit?.onDealt(victim, amount); }
    } else if (victim.lastDamageOwner === 'npc') {
      this.npc?.addUltCharge(amount);
    } else {
      this.player?.addUltCharge(amount);
      this.charmsKit?.onDealt(victim, amount);
    }
  }

  // ── HUD ─────────────────────────────────────────────────────────

  private createHUD(W: number, H: number): void {
    createArenaHud(this, W, H);
  }

  /** Large player health bar pinned to the top-centre of the screen, with a numeric HP readout. */
  createPlayerHpBar(W: number): void {
    const barY = this.hpBarY;
    const left = W / 2 - this.hpBarW / 2;
    this.hpBarMoney = undefined;
    this.hpBarSwarm = undefined;

    // Housing, crest, damage ghost, gloss and low-health pulse all live in the gauge;
    // the fills below stay plain rectangles this scene sizes every frame.
    this.hpGauge = new UI.PlayerHpGauge(this, left, barY, this.hpBarW, this.hpBarH,
      ELEMENT_MAP[this.elementId]?.color ?? UI.C.frost);

    this.hpBarFill = this.add
      .rectangle(left, barY, this.hpBarW, this.hpBarH, 0x22dd55, 1)
      .setOrigin(0, 0.5)
      .setDepth(21);

    this.hpBarShield = this.add
      .rectangle(left + this.hpBarW, barY, 0, this.hpBarH, 0x4488ff, 0.9)
      .setOrigin(0, 0.5)
      .setDepth(21);

    // Clotted HP (Metal R+): dark-red layer riding past the shield.
    this.hpBarClotted = this.add
      .rectangle(left + this.hpBarW, barY, 0, this.hpBarH, 0x770011, 0.95)
      .setOrigin(0, 0.5)
      .setDepth(21);

    // Every other layer (frail, sap, gold, tempered, weak…) — see arena/HpBarLayers.ts.
    this.hpBarLayers = this.add.graphics().setDepth(21.4).setScrollFactor(this.hpBarFill.scrollFactorX);

    this.hpBarText = this.add
      .text(W / 2, barY, '', {
        fontSize: '14px',
        fontFamily: UI.FONT_DISPLAY,
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 3,
        letterSpacing: 1,
      })
      .setOrigin(0.5)
      .setDepth(22);

    this.updatePlayerHpBar();
  }

  /** Refresh the top health bar's width, colour, shield overlay and numeric readout. */
  updatePlayerHpBar(): void {
    if (!this.hpBarFill || !this.hpBarShield || !this.hpBarClotted || !this.hpBarText) return;

    const maxHp = Math.max(1, this.player.maxHp);
    const hp = Math.max(0, this.player.hp);
    this.hpBarLayers?.clear();
    if (this.player.moneyPerHp > 0 || this.hpBarMoney?.visible) {
      if (!this.hpBarMoney) this.hpBarMoney = this.add.graphics().setDepth(21.5).setScrollFactor(this.hpBarFill.scrollFactorX);
      if (updateMoneyHpBar(this, {
        fill: this.hpBarFill, under: this.hpBarClotted, shield: this.hpBarShield, text: this.hpBarText,
        marks: this.hpBarMoney, gauge: this.hpGauge, w: this.hpBarW, h: this.hpBarH,
      })) return;
    }
    if (this.player.waxCells || this.hpBarSwarm?.visible) {
      if (!this.hpBarSwarm) this.hpBarSwarm = this.add.graphics().setDepth(21.5).setScrollFactor(this.hpBarFill.scrollFactorX);
      if (updateSwarmHpBar(this, {
        fill: this.hpBarFill, under: this.hpBarClotted, shield: this.hpBarShield, text: this.hpBarText,
        marks: this.hpBarSwarm, gauge: this.hpGauge, w: this.hpBarW, h: this.hpBarH,
      })) return;
    }
    const ratio = Math.min(1, hp / maxHp);

    this.hpBarFill.setSize(this.hpBarW * ratio, this.hpBarH);
    const hpColor = ratio > 0.5 ? 0x2fd65c : ratio > 0.25 ? 0xffc23d : 0xff3b2f;
    this.hpBarFill.setFillStyle(hpColor, 1);

    // Clotted HP (Metal R+) turns the right slice of the health fill dark red —
    // it's part of your health total, so it sits right after the green fill.
    const clottedHp = this.player.clottedHp;
    const clottedRatio = clottedHp > 0 ? Math.min(clottedHp / maxHp, 1 - ratio) : 0;
    this.hpBarClotted!.x = this.hpBarFill.x + this.hpBarW * ratio;
    this.hpBarClotted!.setSize(this.hpBarW * clottedRatio, this.hpBarH);

    // Layers (arena/HpBarLayers.ts): `inside` over the fill's end, `pool` before the shield,
    // `bonus` after it.
    const frame = this.hpBarLayers && {
      g: this.hpBarLayers, f: this.player, left: this.hpBarFill.x, cy: this.hpBarFill.y,
      w: this.hpBarW, h: this.hpBarH, maxHp,
    };
    const inside = frame ? drawHpBarLayers(frame, 'inside', ratio) : { end: ratio, labels: '' };
    const pools = frame ? drawHpBarLayers(frame, 'pool', ratio + clottedRatio) : { end: ratio + clottedRatio, labels: '' };

    // Shield rides just past the health total (green + clotted + pools), bonus HP.
    const shieldHp = this.player.shieldHp;
    const shieldRatio = shieldHp > 0 ? Math.min(shieldHp / maxHp, 1 - pools.end) : 0;
    this.hpBarShield.x = this.hpBarFill.x + this.hpBarW * pools.end;
    this.hpBarShield.setSize(this.hpBarW * shieldRatio, this.hpBarH);
    const bonus = frame ? drawHpBarLayers(frame, 'bonus', pools.end + shieldRatio) : { end: pools.end + shieldRatio, labels: '' };
    this.hpGauge?.update(this.time.now, ratio, pools.end - ratio, bonus.end - pools.end, hpColor);

    const shieldLabel = shieldHp > 0 ? `  +${Math.ceil(shieldHp)} 🛡` : '';
    const clottedLabel = clottedHp > 0 ? `  🩸${Math.ceil(clottedHp)}` : '';
    const chargeLabel = this.player.shieldCharges > 0 ? `  ✦${this.player.shieldCharges}` : '';
    this.hpBarText.setText(`${Math.ceil(hp)} / ${Math.ceil(maxHp)}${inside.labels}${shieldLabel}${clottedLabel}${pools.labels}${bonus.labels}${chargeLabel}`);
  }

  // ── Context builders ────────────────────────────────────────────

  /** Fire Mastery — Nuclear Cleansing: same AoE as dealAoeDamage, but tracks the best single-detonation husk kill count. */
  dealFlameNukeDamage(cx: number, cy: number, radius: number, damage: number): void {
    let kills = 0;
    for (const t of this.reachableEnemies) {
      if (!t.active || t.hp <= 0) continue;
      if (Phaser.Math.Distance.Between(cx, cy, t.x, t.y) <= radius) {
        t.takeDamage(damage);
        this.spawnHitFlash(t.x, t.y, this.skinsKit.fireColor('player', 0xff6600));
        if (t.hp <= 0) kills++;
      }
    }
    if (this.isInvasion && this.playerIs('fire') && kills > 0) {
      PlayerData.recordMasteryBest('fire', 'nukeZombieBest', kills);
    }
  }

  /**
   * Psychic's Migraine, applied at the one place in the game every ability takes its aim from.
   *
   * `CastContext.targetX/targetY` is the single point that all ~240 abilities across every
   * element agree on, so rotating it about the caster here is the only way to make "they miss
   * many of their shots" true for a bot, a boss, an online replica and the player alike without
   * touching any of them. Two casts in three go 20–35° wide; the rest land honestly, because a
   * debuff that misses *everything* stops reading as distress and starts reading as a stun.
   */
  scatterAim(caster: Fighter, tx: number, ty: number): { x: number; y: number } {
    // Silence's Stalk and Air's Knock: a Stalked or winded fighter can only cast down the way they are slowly turning,
    // whatever the cursor says. The distance to the cursor is kept so ground-targeted casts
    // still land as far out as asked.
    if (caster && (Date.now() < caster.stalkedUntil || Date.now() < caster.airWindedUntil)) {
      const d = Phaser.Math.Distance.Between(caster.x, caster.y, tx, ty);
      tx = caster.x + Math.cos(caster.facingAngle) * d;
      ty = caster.y + Math.sin(caster.facingAngle) * d;
    }
    // Alcohol: a drunk fighter's aim wanders — up to 18° off at full drunkenness.
    if (caster && caster.drunkenness > 5) {
      const d = Phaser.Math.Distance.Between(caster.x, caster.y, tx, ty);
      const a = Phaser.Math.Angle.Between(caster.x, caster.y, tx, ty)
        + (Math.random() * 2 - 1) * Phaser.Math.DegToRad(18 * (caster.drunkenness / 100));
      tx = caster.x + Math.cos(a) * d;
      ty = caster.y + Math.sin(a) * d;
    }
    // Gas: a fighter who breathed too much of it casts a few degrees off, every time.
    if (caster && Date.now() < caster.gasHazeUntil) {
      const d = Phaser.Math.Distance.Between(caster.x, caster.y, tx, ty);
      const a = Phaser.Math.Angle.Between(caster.x, caster.y, tx, ty)
        + (Math.random() < 0.5 ? -1 : 1) * Phaser.Math.DegToRad(3 + Math.random() * 4);
      tx = caster.x + Math.cos(a) * d;
      ty = caster.y + Math.sin(a) * d;
    }
    // Memory's Forget: a bot carrying a shard cannot quite see the Memory it is aiming at.
    if (caster && caster !== this.player && !caster.netGhost && this.playerIs('memory')
        && caster.memoryShardCount() >= 1 && Math.random() < 0.4) {
      const d = Phaser.Math.Distance.Between(caster.x, caster.y, tx, ty);
      const a = Phaser.Math.Angle.Between(caster.x, caster.y, tx, ty)
        + (Math.random() < 0.5 ? -1 : 1) * Phaser.Math.DegToRad(16 + Math.random() * 16);
      return { x: caster.x + Math.cos(a) * d, y: caster.y + Math.sin(a) * d };
    }
    if (!caster || Date.now() >= caster.aimScatterUntil) return { x: tx, y: ty };
    if (Math.random() < 0.34) return { x: tx, y: ty };
    const dist = Phaser.Math.Distance.Between(caster.x, caster.y, tx, ty);
    if (dist < 1) return { x: tx, y: ty };
    const off = (Math.random() < 0.5 ? -1 : 1) * Phaser.Math.DegToRad(20 + Math.random() * 15);
    const ang = Phaser.Math.Angle.Between(caster.x, caster.y, tx, ty) + off;
    return { x: caster.x + Math.cos(ang) * dist, y: caster.y + Math.sin(ang) * dist };
  }

  buildPlayerContext(targetX: number, targetY: number): CastContext {
    return buildPlayerCastContext(this, targetX, targetY);
  }

  buildNpcContext(targetX: number, targetY: number): CastContext {
    return buildNpcCastContext(this, targetX, targetY);
  }

  private buildRaidContext(raidNpc: NpcOpponent, projGroup: Phaser.Physics.Arcade.Group, targetX: number, targetY: number): CastContext {
    return buildRaidCastContext(this, raidNpc, projGroup, targetX, targetY);
  }

  // ── World effect helpers ─────────────────────────────────────────

  createGeyser(x: number, y: number, owner: 'player' | 'npc'): void {
    const ownerIsWater = (owner === 'player' && this.playerIs('water')) ||
                         (owner === 'npc' && this.npcElement.id === 'water');
    // Water geysers are always permanent; cap at 2, remove oldest when placing a 3rd
    if (ownerIsWater) {
      const mine = this.geysers.filter(g => g.owner === owner);
      if (mine.length >= 2) {
        const oldest = mine[0];
        oldest.sprite.destroy();
        this.geysers.splice(this.geysers.indexOf(oldest), 1);
      }
    }
    // Empty to start — WaterKit repaints it as a live spring every frame.
    const sprite = this.add.graphics().setDepth(2);
    const expiresAt = ownerIsWater ? Infinity : this.time.now + 5000;
    const g: Geyser = { sprite, expiresAt, x, y, radius: 40, owner };
    this.geysers.push(g);
    if (ownerIsWater) {
      this.waterKit.registerGeyser(g);
    }
  }

  createPainRain(
    owner: 'player' | 'npc',
    count = 100,
    minDelay = 50,
    maxDelay = 800,
    damage = 5,
    color = 0x001155,
    shadowRadius = 14,
    hitRadius = 55,
  ): void {
    const wb = this.physics.world.bounds;
    const caster = owner === 'player' ? this.player : this.npc;
    shadowRadius = splashOf(caster, shadowRadius);
    hitRadius = splashOf(caster, hitRadius);
    for (let i = 0; i < count; i++) {
      const sx = Phaser.Math.Between(wb.x, wb.right);
      const sy = Phaser.Math.Between(wb.y, wb.bottom);
      const fireAt = this.time.now + Phaser.Math.Between(minDelay, maxDelay);
      const shadow = this.waterKit.createRainMarker(sx, sy, shadowRadius, owner);
      this.painRainShadows.push({ sprite: shadow, fireAt, x: sx, y: sy, fired: false, owner, damage, hitRadius, color });
    }
  }

  private startPurgePulse(): void {
    if (this.purgePulseTween) { this.purgePulseTween.stop(); this.purgePulseTween = null; }
    for (const bar of this.abilityBars) bar.fill.setFillStyle(0xff2222, 0.55);
    this.purgePulseTween = this.tweens.add({
      targets: this.abilityBars.map((b) => b.fill),
      alpha: 0.25, yoyo: true, repeat: -1, duration: 350,
    });
  }

  private stopPurgePulse(): void {
    if (this.purgePulseTween) { this.purgePulseTween.stop(); this.purgePulseTween = null; }
    for (const bar of this.abilityBars) {
      bar.fill.setAlpha(1);
      bar.fill.setFillStyle(bar.baseFillColor ?? 0x4466aa, 0.45);
    }
  }

  // ── Game over ────────────────────────────────────────────────────

  hasUpgrade(slot: string): boolean {
    if (this.foreignCastSuppress) return false;
    return this.activeUpgrades.includes(slot);
  }

  /**
   * `hasUpgrade` for a kit that knows which element it is. The same as `hasUpgrade` for the
   * live element; for one of Quantum's *carried* elements it reads that element's own list,
   * because a carried kit's passives keep running while another element is live.
   */
  hasUpgradeFor(elementId: string, slot: string): boolean {
    if (this.foreignCastSuppress) return false;
    if (elementId === this.elementId || this.cityRun) return this.activeUpgrades.includes(slot);
    return (this.loadoutUpgrades.get(elementId) ?? []).includes(slot);
  }

  /**
   * Whether the player *is* this element, for every per-element gate in this file and every
   * kit adapter. An exact `elementId` compare for anyone but Quantum, whose loadout makes it
   * true for every element carried — that is what keeps a carried element's forms, auras,
   * passives and mastery running while another one is live. The two places that must know the
   * *live* element — the input dispatch and the speed-multiplier chain — read `elementId`.
   */
  playerIs(elementId: string): boolean {
    return this.elementId === elementId || this.loadoutSet.has(elementId);
  }

  /**
   * Every registered kit, one line each: `this.kits.add(new FooKit(this.kitApi('foo')))`. Extras
   * beyond `KitArenaApi` go in `kitApi`'s second argument — keep them few; widen `KitArenaApi`
   * instead when more than one kit would want the same thing.
   */
  registerKits(): void {
    this.kits.add(new FearKit(this.kitApi('silence', {
      setPlayerYankUntil: (t: number) => { this.fearPlayerYankUntil = Math.max(this.fearPlayerYankUntil, t); },
    })));
    this.kits.add(new SnowKit(this.kitApi('snow')));
    this.kits.add(new SpaceKit(this.kitApi('space')));
    this.kits.add(new JovialityKit(this.kitApi('joviality')));
    this.kits.add(new LeatherKit(this.kitApi('leather')));
    this.kits.add(new RomanceKit(this.kitApi('romance')));
    this.kits.add(new StoneKit(this.kitApi('stone')));
    this.kits.add(new FrictionKit(this.kitApi('friction', {
      setPlayerYankUntil: (t: number) => { this.fearPlayerYankUntil = Math.max(this.fearPlayerYankUntil, t); },
    })));
    this.kits.add(new SavorKit(this.kitApi('gum')));
    this.kits.add(new GooKit(this.kitApi('goo', { stripTop: () => this.hpBarY + this.hpBarH / 2 + 8 })));
    this.kits.add(new SilenceKit(this.kitApi('mute')));
    this.kits.add(new FlintKit(this.kitApi('flint')));
    this.kits.add(new LaserKit(this.kitApi('laser')));
    this.kits.add(new SteelKit(this.kitApi('steel')));
    this.kits.add(new AuthorityKit(this.kitApi('authority')));
    this.kits.add(new GasKit(this.kitApi('gas', { stripTop: () => this.hpBarY + this.hpBarH / 2 + 8 })));
    this.kits.add(new LeadKit(this.kitApi('lead')));
    this.kits.add(new AlcoholKit(this.kitApi('alcohol', { stripTop: () => this.hpBarY + this.hpBarH / 2 + 8 })));
    this.kits.add(new MiracleKit(this.kitApi('miracle')));
    this.kits.add(new DebtKit(this.kitApi('debt')));
    this.kits.add(new AmberKit(this.kitApi('amber', { stripTop: () => this.hpBarY + this.hpBarH / 2 + 8 })));
    this.kits.add(new NatureKit(this.kitApi('nature')));
    this.kits.add(new ArcanaKit(this.kitApi('arcana')));
    this.kits.add(new ObsidianKit(this.kitApi('obsidian')));
    this.kits.add(new SporeKit(this.kitApi('spore')));
    this.kits.add(new VoidKit(this.kitApi('void')));
    this.kits.add(new CorrosionKit(this.kitApi('corrosion', { stripTop: () => this.hpBarY + this.hpBarH / 2 + 8 })));
    this.kits.add(new EclipseKit(this.kitApi('eclipse')));
    this.kits.add(new CopperKit(this.kitApi('copper')));
    this.kits.add(new GlassKit(this.kitApi('glass')));
    this.kits.add(new AtomKit(this.kitApi('atom')));
    this.kits.add(new MirrorKit(this.kitApi('mirror', {
      borrowElement: (id: string, carry: string[], upgrades: Record<string, string[]>) => this.borrowElement(id, carry, upgrades),
      setBorrowKeySwap: (slot: 'r' | 'f' | null) => this.setBorrowKeySwap(slot),
      applyNpcElement: (id: string) => this.applyNpcElement(id),
      playerSelected: () => this.selectedElementId,
      playerLive: () => this.elementId,
      npcSelected: () => this.npcSelectedElementId,
      npcUpgrades: () => this.npcUpgrades,
      stripTop: () => this.hpBarY + this.hpBarH / 2 + 8,
    })));
    this.kits.add(new SpliceKit(this.kitApi('quantum', {
      playerIsSplice: () => !!this.playerLoadout,
      npcIsSplice: () => this.npcSelectedElementId === 'quantum' && !this.isInvasion,
      spliceMode: () => this.quantumKit.isPlayerSpliceMode(),
      trayRows: () => this.spliceTrayRows,
      purgeSummons: (x: number, y: number, r: number, except: 'player' | 'npc') => this.purgeSummonsInCircle(x, y, r, except),
      graftSummons: (x: number, y: number, r: number, caster: 'player' | 'npc', report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean) =>
        this.graftSummonsInCircle(x, y, r, caster, report, dryRun),
    })));
    this.kits.add(new CodeKit(this.kitApi('code')));
    this.kits.add(new SignalKit(this.kitApi('signal')));
    this.kits.add(new MercuryKit(this.kitApi('mercury')));
    this.kits.add(new EconomyKit(this.kitApi('economy')));
    this.kits.add(new HarvestKit(this.kitApi('harvest')));
    this.kits.add(new ImmortalityKit(this.kitApi('immortality')));
    this.kits.add(new PainKit(this.kitApi('sugar', {
      masteryOn: () => this.painMasteryOn && this.playerIs('sugar'),
      npcMasteryOn: () => this.npcMasteryOn && this.npcElement.id === 'sugar',
      npcMasteryBind: (slot: string) => this.npcMasteryBindFor(slot),
      addMasteryStat: (key: string, amount: number) => {
        if (this.playerIs('sugar')) PlayerData.addMasteryStat('sugar', key, amount);
      },
      floorHazards: (owner: 'player' | 'npc') => floorHazards(this, owner),
    })));
    this.kits.add(new AdrenalineKit(this.kitApi('adrenaline', {
      stripTop: () => this.hpBarY + this.hpBarH / 2 + 8,
      lastDodgeAt: () => this.lastDodgeAt,
    })));
    this.kits.add(new ForsakeKit(this.kitApi('forsake')));
    this.kits.add(new AlkalineKit(this.kitApi('alkaline', {
      stripTop: () => this.hpBarY + this.hpBarH / 2 + 8,
    })));
    this.kits.add(new TimeKit(this.kitApi('sand', {
      masteryOn: () => this.timeMasteryOn && this.playerIs('sand'),
      npcMasteryOn: () => this.npcMasteryOn && this.npcElement.id === 'sand',
      addMasteryStat: (key: string, amount: number) => {
        if (this.playerIs('sand')) PlayerData.addMasteryStat('sand', key, amount);
      },
      npcMasteryBind: (slot: string) => this.npcMasteryBindFor(slot),
    })));
    this.kits.add(new WoodKit(this.kitApi('gluttony', {
      coopTeammates: () => (this.isInvasion && this.isOnline ? this.invasionCoopKit?.teammates() ?? [] : []),
      coopDowned: () => (this.isInvasion && this.isOnline ? this.invasionCoopKit?.downedTeammates() ?? [] : []),
      sendGift: (slot: number, g: import('../elements/kits/WoodKit').WoodGift) => this.invasionCoopKit?.sendWoodGift(slot, g),
      reviveCoop: (slot: number) => this.invasionCoopKit?.reviveTeammate(slot),
      companions: () => this.invasionKit?.journeyDirector?.party.list ?? this.invasionKit?.cityDirector?.companionsHere() ?? [],
      reviveCompanion: (f: Fighter, frac: number) => (this.invasionKit?.journeyDirector?.party ?? this.invasionKit?.cityDirector?.companions)?.revive(f, frac),
      purgeDebuffs: (f: Fighter) => this.purgeDebuffs(f),
      carriedRoots: () => this.tagTeam?.woodRoots ?? [],
      stripTop: () => this.hpBarY + this.hpBarH / 2 + 8,
    })));
    this.kits.add(new WaxKit(this.kitApi('wax', {
      masteryOn: () => this.waxMasteryOn && this.playerIs('wax'),
      npcMasteryOn: () => this.npcMasteryOn && this.npcElement.id === 'wax',
      addMasteryStat: (key: string, amount: number) => {
        if (this.playerIs('wax')) PlayerData.addMasteryStat('wax', key, amount);
      },
      addEnemyBody: (f: Fighter) => this.addMapEnemy(f),
      removeEnemyBody: (f: Fighter) => this.removeMapEnemy(f),
      addPlayerPart: (f: Fighter) => this.playerParts.add(f),
      removePlayerPart: (f: Fighter) => this.playerParts.remove(f, false, false),
    })));
    this.kits.add(new DepthsKit(this.kitApi('depths')));
    this.kits.add(new ShadowKit(this.kitApi('shadow', {
      unlockAchievement: (id: string) => this.unlockAchievement(id),
    })));
    this.kits.add(new CreationKit(this.kitApi('creation', {
      stripTop: () => this.hpBarY + this.hpBarH / 2 + 8,
      hasPerk: (owner: 'player' | 'npc', perkId: string) => this.hasPerk(owner, perkId),
    })));
    this.kits.add(new GravityKit(this.kitApi('gravity', {
      stripTop: () => this.hpBarY + this.hpBarH / 2 + 8,
      hasPerk: (owner: 'player' | 'npc', perkId: string) => this.hasPerk(owner, perkId),
      spawnQuakeWave: (owner: 'player' | 'npc', x: number, y: number) => this.earthKit.spawnQuakeWave(owner, x, y),
      carried: () => !!this.playerLoadout || !!this.borrowHost,
      masteryOn: () => this.gravityMasteryOn && this.playerIs('gravity'),
      npcMasteryOn: () => this.npcMasteryOn && this.npcElement.id === 'gravity',
      npcMasteryBind: (slot: string) => this.npcMasteryBindFor(slot),
      addMasteryStat: (key: string, amount: number) => {
        if (this.playerIs('gravity')) PlayerData.addMasteryStat('gravity', key, amount);
      },
      purgeSummons: (x: number, y: number, r: number, except: 'player' | 'npc', report: (px: number, py: number) => void) =>
        this.purgeSummonsInCircle(x, y, r, except, report),
      graftSummons: (x: number, y: number, r: number, caster: 'player' | 'npc', report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean) =>
        this.graftSummonsInCircle(x, y, r, caster, report, dryRun),
    })));
    this.kits.add(new ElectricityKit(this.kitApi('electricity', {
      masteryOn: () => this.electricityMasteryOn && this.playerIs('electricity'),
      npcMasteryOn: () => this.npcMasteryOn && this.npcElement.id === 'electricity',
      addMasteryStat: (key: string, amount: number) => {
        if (this.playerIs('electricity')) PlayerData.addMasteryStat('electricity', key, amount);
      },
      npcMasteryBind: (slot: string) => this.npcMasteryBindFor(slot),
    })));
    this.kits.add(new EarthKit(this.kitApi('earth', {
      masteryOn: () => this.earthMasteryOn && this.playerIs('earth'),
      npcMasteryOn: () => this.npcMasteryOn && this.npcElement.id === 'earth',
      addMasteryStat: (key: string, amount: number) => {
        if (this.playerIs('earth')) PlayerData.addMasteryStat('earth', key, amount);
      },
      npcMasteryBind: (slot: string) => this.npcMasteryBindFor(slot),
      hasPerk: (owner: 'player' | 'npc', perkId: string) => this.hasPerk(owner, perkId),
      playerAbilities: () => this.playerElement.abilities,
    })));
    this.kits.add(new GunpowderKit(this.kitApi('gunpowder', {
      masteryOn: () => this.gunpowderMasteryOn && this.playerIs('gunpowder'),
      npcMasteryOn: () => this.npcMasteryOn && this.npcElement.id === 'gunpowder',
      addMasteryStat: (key: string, amount: number) => {
        if (this.playerIs('gunpowder')) PlayerData.addMasteryStat('gunpowder', key, amount);
      },
    })));
  }

  /** The shared kit adapter for element `id` (live getters), with a kit's own extras laid on top. */
  private kitApi<E extends object = object>(id: string, extras?: E): KitArenaApi & E {
    const arena = this;
    const api: KitArenaApi = {
      get scene(): Phaser.Scene { return arena; },
      get player() { return arena.player; },
      get npc() { return arena.npc; },
      get enemies() { return arena.reachableEnemies; },
      get projectiles() { return arena.projectiles; },
      get eKey() { return arena.keyFor(id, arena.eKey); },
      get rKey() { return arena.keyFor(id, arena.rKey); },
      get fKey() { return arena.keyFor(id, arena.fKey); },
      get qKey() { return arena.keyFor(id, arena.qKey); },
      get wKey() { return arena.wKey; },
      get aKey() { return arena.aKey; },
      get sKey() { return arena.sKey; },
      get dKey() { return arena.dKey; },
      get spaceKey() { return arena.keyFor(id, arena.spaceKey); },
      get pointer() { return arena.pointerFor(id); },
      get elementId() { return arena.liveElementFor(id); },
      get npcElementId() { return arena.npcElement.id; },
      get bounds() { return arena.physics.world.bounds; },
      get isOnline() { return arena.isOnline; },
      get isInvasion() { return arena.isInvasion; },
      get width() { return arena.scale.width; },
      get height() { return arena.scale.height; },
      get npcSlack() { return arena.npcDifficulty?.castSkipChance ?? 0; },
      get npcLevel() { return arena.npcDifficulty?.level ?? 3; },
      get abilityBars() { return arena.abilityBars; },
      isTargetable: (f) => !arena.isInvasion || !(f instanceof Husk) || arena.invasionKit.isHuskTargetable(f),
      speedMultOf: (f) => (f === arena.player ? arena.playerSpeedMult : f === arena.npc ? arena.npcSpeedMult : 1),
      color: (owner, base) => arena.skinsKit.colorFor(owner, base),
      skinId: (owner) => arena.skinsKit.skinId(owner),
      hasUpgrade: (owner, slot) => (owner === 'player' ? arena.hasUpgradeFor(id, slot) : arena.hasNpcUpgrade(slot)),
      hasFocus: (owner, focusId) => arena.focusKit.has(owner, focusId),
      masteryBind: (slot) => arena.masteryBindForElement(id, slot),
      buildPlayerContext: (x, y) => arena.buildPlayerContext(x, y),
      buildNpcContext: (x, y) => arena.buildNpcContext(x, y),
      notifyAoe: (x, y, r, attacker, dmg) => arena.kits.notifyAoeDamage(x, y, r, attacker, dmg),
      broadcast: (enhId) => arena.broadcastMasteryCast(enhId),
      interruptBody: (f) => [...arena.revertFormsOn(f), ...arena.kits.cancelCharges(f)],
      setStatusIndicator: (sid, status) => arena.setStatusIndicator(sid, status),
    };
    if (extras) Object.defineProperties(api, Object.getOwnPropertyDescriptors(extras));
    return api as KitArenaApi & E;
  }

  /** What a kit's `elementId` getter reports: its own id while carried, else the live element. */
  liveElementFor(elementId: string): string {
    return this.loadoutSet.has(elementId) ? elementId : this.elementId;
  }

  /** `masteryBindFor` for a kit that knows which element it is — a carried kit reads its own binds. */
  masteryBindForElement(elementId: string, slot: string): string | null {
    if (slot === 'e') return null;
    if (this.playerLoadout) return this.quantumBindFor(elementId, slot);
    if (this.borrowHost && elementId !== this.borrowHost) return null;
    return this.masteryBindFor(slot);
  }

  /**
   * The key a kit may read. The live element's kit gets the real key; one of Quantum's
   * *carried* kits gets an inert stand-in that is never down, so a press meant for another
   * slot's element cannot also drive a held or charged ability in a kit that reads keys from
   * `update()` rather than `handleInput()`. Writes to the just-pressed flags are swallowed, so a
   * `JustDown` against the stand-in cannot consume the real key's press either. Not a Quantum
   * fight: always the real key.
   */
  /**
   * Ink's anvil shuffles a flattened player's ability keys: `order[i]` is which physical key now
   * drives the i-th ability (E, R, F, Q). Swapping the key fields themselves reaches every element
   * and kit at once, since they all read the keys through these fields. Null puts them back.
   */
  setInkKeyShuffle(order: number[] | null): void {
    if (!order) {
      if (this.inkKeyBase) [this.eKey, this.rKey, this.fKey, this.qKey] = this.inkKeyBase;
      this.inkKeyBase = null;
      return;
    }
    const base = this.inkKeyBase ?? [this.eKey, this.rKey, this.fKey, this.qKey];
    this.inkKeyBase = base;
    [this.eKey, this.rKey, this.fKey, this.qKey] = [base[order[0]], base[order[1]], base[order[2]], base[order[3]]];
  }

  keyFor(elementId: string, key: Phaser.Input.Keyboard.Key): Phaser.Input.Keyboard.Key {
    const lo = this.playerLoadout;
    // Mirror's borrowed kits use the same live/carried split as a Quantum loadout.
    if (!lo && !this.loadoutSet.size) return key;
    if (elementId === this.elementId) {
      // The sixth slot: while its element is live through G, the kit is handed G in place of
      // the key its mastery ability is "bound" over, so the one press reads as that key.
      const six = lo?.sixth;
      if (six && this.quantumLiveSlot === 'x6' && six.elementId === elementId && key === this.slotKey(six.over)) {
        return this.gKey;
      }
      return key;
    }
    let inert = this.inertKeys.get(key);
    if (!inert) {
      const dead: Record<string, unknown> = {
        isDown: false, isUp: true, _justDown: false, _justUp: false, duration: 0, repeats: 0,
        getDuration: () => 0,
      };
      inert = new Proxy(key, {
        get: (t, k) => {
          if (typeof k === 'string' && k in dead) return dead[k];
          const v = Reflect.get(t, k);
          return typeof v === 'function' ? v.bind(t) : v;
        },
        set: (t, k, v) => (typeof k === 'string' && k in dead) ? true : Reflect.set(t, k, v),
      });
      this.inertKeys.set(key, inert);
    }
    return inert;
  }

  /** The real key object for a slot name. */
  private slotKey(slot: 'r' | 'f' | 'q' | 'e'): Phaser.Input.Keyboard.Key {
    return slot === 'r' ? this.rKey : slot === 'f' ? this.fKey : slot === 'q' ? this.qKey : this.eKey;
  }

  /** The pointer a kit may read — see `keyFor`. The stand-in still aims (worldX/worldY) but no button is ever down. */
  pointerFor(elementId: string): Phaser.Input.Pointer {
    const real = this.input.activePointer;
    if ((!this.playerLoadout && !this.loadoutSet.size) || elementId === this.elementId) return real;
    if (!this.inertPointer) {
      const dead: Record<string, unknown> = {
        isDown: false, primaryDown: false, buttons: 0,
        leftButtonDown: () => false, rightButtonDown: () => false, middleButtonDown: () => false,
        backButtonDown: () => false, forwardButtonDown: () => false, noButtonDown: () => true,
        getDuration: () => 0,
      };
      this.inertPointer = new Proxy(real, {
        get: (t, k) => {
          if (typeof k === 'string' && k in dead) return dead[k];
          const v = Reflect.get(t, k);
          return typeof v === 'function' ? v.bind(t) : v;
        },
      });
    }
    return this.inertPointer;
  }

  /**
   * True when the opponent has the given upgrade slot equipped — a remote player's
   * handshake loadout online, or a Hard+ bot's difficulty loadout in solo 1v1. Kits call
   * this from their NPC paths (do*Abilities / npcCastId handlers) so the opponent's
   * upgraded abilities resolve correctly on this sim. Empty outside those two cases.
   */
  hasNpcUpgrade(slot: string): boolean {
    return this.npcUpgrades.includes(slot);
  }

  /** Perks were retired for focuses (2026-12-22): nobody has one. The kits' old perk branches still ask. */
  hasPerk(_owner: 'player' | 'npc', _perkId: string): boolean {
    return false;
  }

  /**
   * Idempotent achievement unlock + in-arena popup. Purely local, so it works
   * identically in solo, invasion, and online play.
   */
  unlockAchievement(id: string): void {
    if (!PlayerData.unlockAchievement(id)) return;
    const def = getAchievementDef(id);
    if (!def) return;
    this.showFloatingText(this.player.x, this.player.y - 52, `🏆 Achievement: ${def.name}!`, '#ffcc44');
    Sfx.play('achievement');
    const reward = def.skinReward ? getSkinDef(def.skinReward) : undefined;
    if (reward) {
      this.showFloatingText(this.player.x, this.player.y - 74, `🎁 Skin unlocked: ${reward.name}`, '#ffee88');
      Sfx.play('unlock', { delay: 0.5 });
    }
  }

  /**
   * Performs the Space-dodge dash in the given normalized direction. Extracted from
   * the update loop so Echo's Q+ Hypersense can trigger it automatically. When
   * `bypassCooldown` is true the 1s dodge cooldown is skipped — Hypersense gates
   * itself with its own shorter timer (`echoHypersenseNextDodgeAt`).
   */
  private executeDodge(dx: number, dy: number, bypassCooldown = false): void {
    if (!bypassCooldown) this.dodgeOnCooldown = true;
    this.isDodging = true;
    this.lastDodgeAt = this.time.now;
    this.player.isInvincible = true;
    const playerBody = this.player.body as Phaser.Physics.Arcade.Body;
    const mouseX = this.input.activePointer.worldX;
    const mouseY = this.input.activePointer.worldY;
    // Clay Mastery — Bedrock: a fused Space is a leap to the cursor ending in a stunning crash.
    const bedrockLeap = this.playerIs('clay') && this.clayKit.startBedrockLeap('player', mouseX, mouseY);

    // A teleport and a dash are different moves and should not share a sound.
    Sfx.playAt(this.cardPsychoActive ? 'teleport' : 'dash', this.player.x);

    // Death Mastery — Delay The Inevitable: three times as far for the eight seconds.
    const deathDash = this.playerIs('death') ? this.deathKit.getDodgeLengthMult() : 1;
    // Water — Poseidon: the dodge is a wave you ride, longer and a touch faster.
    const waveRide = this.playerIs('water') && !bedrockLeap && !this.cardPsychoActive ? this.waterKit.startWaveRide() : null;

    // Splice: inside its domination zone (or during Death by a Million Cuts) a dodge is a teleport.
    const kitTp = bedrockLeap ? null : this.kits.dodgeTeleport(mouseX, mouseY);

    // Card — Psycho: teleport to cursor; Card — Technique: extended dash length.
    if (bedrockLeap) {
      playerBody.stop();
    } else if (kitTp) {
      playerBody.reset(kitTp.x, kitTp.y);
      playerBody.setVelocity(0, 0);
    } else if (this.cardPsychoActive) {
      const { width, height } = this.scale;
      const pad = 44;
      playerBody.reset(Math.max(pad, Math.min(width - pad, mouseX)), Math.max(pad, Math.min(height - pad, mouseY)));
      playerBody.setVelocity(0, 0);
    } else {
      const len = 520 * this.cardDodgeLengthMult * deathDash * (waveRide?.speedMult ?? 1);
      playerBody.setVelocity(dx * len, dy * len);
    }

    // Echo light trail on dodge (consumes a psychic eye if one is orbiting)
    if (this.playerIs('echo') && this.echoKit) {
      this.echoKit.tryConsumeEyeForDodge(this.player.x, this.player.y, dx, dy);
    }

    // Card — Bomber: AoE explosion at dodge origin
    if (this.cardBomberStacks > 0) {
      const bx = this.player.x;
      const by = this.player.y;
      const boomR = splashOf(this.player, 70);
      this.dealAoeDamageFromOwner(bx, by, boomR, Math.round(20 * this.cardBomberStacks * this.player.cardOutgoingDamageMult), 'player');
      const boom = this.add.circle(bx, by, boomR / 7, 0xff8800, 0.8).setDepth(9);
      this.tweens.add({ targets: boom, scaleX: 8, scaleY: 8, alpha: 0, duration: 300, onComplete: () => boom.destroy() });
      this.showFloatingText(bx, by - 20, `💥 ${20 * this.cardBomberStacks}`, '#ffaa44');
    }

    const trail = this.add.circle(this.player.x, this.player.y, 18, 0x8844ff, 0.4).setDepth(4);
    this.tweens.add({ targets: trail, alpha: 0, scaleX: 0.5, scaleY: 0.5, duration: 300, onComplete: () => trail.destroy() });

    this.time.delayedCall(280, () => {
      if (this.player.active) {
        this.player.isInvincible = false;
        // The i-frames stay 280ms; a Poseidon ride keeps the momentum going past them.
        if (!waveRide) this.isDodging = false;
      }
    });
    if (waveRide) this.time.delayedCall(waveRide.ms, () => { if (this.player.active) this.isDodging = false; });
    if (!bypassCooldown) {
      const clayCd = this.playerIs('clay') ? this.clayKit.getDodgeCooldownMult('player') : 1;
      this.time.delayedCall(Math.round(1000 * this.cardDodgeCdMult * clayCd), () => { this.dodgeOnCooldown = false; });
    }
  }

  /**
   * Echo Hypersense: find an imminent incoming attack and return a normalized
   * sidestep/away direction to dodge it, or null if nothing threatens the player.
   * Prioritises enemy projectiles on a collision course, then a closing melee enemy.
   */
  private findHypersenseThreat(): { dx: number; dy: number } | null {
    const px = this.player.x, py = this.player.y;
    // 1) Nearest enemy projectile heading toward us within ~150px.
    let best: Projectile | null = null;
    let bestDist = 150;
    for (const obj of this.projectiles.getChildren() as Projectile[]) {
      if (!obj.active || obj.isFromPlayer) continue;
      const body = obj.body as Phaser.Physics.Arcade.Body | null;
      if (!body) continue;
      const toPx = px - obj.x, toPy = py - obj.y;
      const dist = Math.sqrt(toPx * toPx + toPy * toPy);
      if (dist > bestDist) continue;
      if (body.velocity.x * toPx + body.velocity.y * toPy <= 0) continue; // not closing in
      bestDist = dist;
      best = obj;
    }
    if (best) {
      const body = best.body as Phaser.Physics.Arcade.Body;
      let perpX = -body.velocity.y, perpY = body.velocity.x;
      const plen = Math.sqrt(perpX * perpX + perpY * perpY) || 1;
      perpX /= plen; perpY /= plen;
      // Sidestep to whichever perpendicular side moves us further from the shot's path.
      if ((px - best.x) * perpX + (py - best.y) * perpY < 0) { perpX = -perpX; perpY = -perpY; }
      return { dx: perpX, dy: perpY };
    }
    // 2) Melee: a live enemy pressed right up against us — dash straight away.
    const edist = Phaser.Math.Distance.Between(px, py, this.npc.x, this.npc.y);
    if (edist <= 58 && this.npc.hp > 0) {
      const ang = Math.atan2(py - this.npc.y, px - this.npc.x);
      return { dx: Math.cos(ang), dy: Math.sin(ang) };
    }
    return null;
  }

  /** What the opponent has grown, along the top of the arena. */
  private showMutationLabel(x: number, y: number): void {
    if (!this.mutationsLive || this.mutations.size === 0) return;
    const caps = sortedBuild(this.mutations).filter((n) => n.capstone);
    this.add.text(x, y, [`🧬 LEVEL ${mutationLevel(this.mutations)}`, ...caps.map((n) => `${n.emoji} ${n.name.toUpperCase()}`)].join('   '), {
      fontSize: caps.length > 2 ? '12px' : '14px', fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif',
      color: '#ffd98a', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(20);
  }

  private applyGauntletBoosts(gs: GauntletState): void {
    const b = gs.boosts;
    const sac = b.sacrificeActive;

    // ── Cards ───────────────────────────────────────────────────────
    // Every per-stack figure below is twice what it originally was: a full run of
    // picks used to leave the fight feeling exactly the same as fight one. Curses
    // are deliberately left at their old strength — they are what the shard bonus
    // is paying for, and doubling both sides would just cancel out.
    const quick = getEffectiveStacks(b, 'quick');
    if (quick > 0) this.gauntletSpeedMult *= Math.pow(1.30, quick);

    const dodgy = getEffectiveStacks(b, 'dodgy');
    if (dodgy > 0) this.player.dodgeChance += 0.20 * dodgy;

    const deadly = getEffectiveStacks(b, 'deadly');
    if (deadly > 0) this.player.cardOutgoingDamageMult *= Math.pow(1.30, deadly);

    const healthy = getEffectiveStacks(b, 'healthy');
    if (healthy > 0) this.player.setMaxHp(this.player.maxHp + 40 * healthy);

    const regenerative = getEffectiveStacks(b, 'regenerative');
    if (regenerative > 0) this.player.regenPerSecond += 6 * regenerative;

    const aggressive = getEffectiveStacks(b, 'aggressive');
    if (aggressive > 0) this.player.cooldownMult *= Math.pow(0.8, aggressive);

    const technique = getEffectiveStacks(b, 'technique');
    if (technique > 0) this.cardDodgeLengthMult = Math.pow(1.60, technique);

    const protected_ = getEffectiveStacks(b, 'protected');
    if (protected_ > 0) this.player.cardDamageTakenMult *= Math.pow(0.8, protected_);

    const thorns = getEffectiveStacks(b, 'thorns');
    if (thorns > 0) this.player.reflectFraction = 1 - Math.pow(0.90, thorns);

    const bomber = getEffectiveStacks(b, 'bomber');
    if (bomber > 0) this.cardBomberStacks = bomber;

    const painful = getEffectiveStacks(b, 'painful');
    if (painful > 0) {
      this.npc.statusDurMult *= Math.pow(1.30, painful);
      this.npc.statusDmgMult *= Math.pow(1.30, painful);
    }

    // Rare cards
    const finality = getEffectiveStacks(b, 'finality');
    if (finality > 0) this.player.ultimateCooldownMult *= Math.pow(0.25, finality);

    const cripple = getEffectiveStacks(b, 'cripple');
    if (cripple > 0) this.cardCrippleActive = true;

    const psycho = getEffectiveStacks(b, 'psycho');
    if (psycho >= 1) {
      this.cardPsychoActive = true;
      if (psycho > 1) this.cardDodgeCdMult *= Math.pow(0.70, psycho - 1);
    }

    // ── Curses ──────────────────────────────────────────────────────
    const sluggish = getEffectiveStacks(b, 'sluggish');
    if (sluggish > 0) {
      if (sac) {
        this.gauntletSpeedMult *= Math.pow(1.20, sluggish);
      } else {
        this.gauntletSpeedMult *= Math.pow(0.80, sluggish);
        this.cardSluggishDisableDodge = true;
      }
    }

    const pathetic = getEffectiveStacks(b, 'pathetic');
    if (pathetic > 0) {
      if (sac) {
        this.player.cardOutgoingDamageMult *= Math.pow(1.25, pathetic);
      } else {
        this.player.cardOutgoingDamageMult *= Math.pow(0.75, pathetic);
      }
    }

    const weak = getEffectiveStacks(b, 'weak');
    if (weak > 0) {
      if (sac) {
        this.player.setMaxHp(this.player.maxHp + 25 * weak);
      } else {
        this.player.setMaxHp(Math.max(10, this.player.maxHp - 25 * weak));
      }
    }

    const unfortunate = getEffectiveStacks(b, 'unfortunate');
    if (unfortunate > 0) {
      if (sac) {
        this.player.critChance = (this.player.critChance ?? 0) + 0.10 * unfortunate;
        this.player.critMult = 2;
      } else {
        this.npc.critChance = (this.npc.critChance ?? 0) + 0.10 * unfortunate;
        this.npc.critMult = 2;
      }
    }

    const fat = getEffectiveStacks(b, 'fat');
    if (fat > 0) {
      if (sac) {
        this.player.sizeMult *= Math.pow(0.85, fat);
      } else {
        this.player.sizeMult *= Math.pow(1.15, fat);
      }
      this.player.applySizeMult();
    }
    // 'petri' is handled at fight-launch time in GauntletIntermediaryScene
  }

  /** Online: end the match locally (death, forfeit, or opponent disconnect). */
  endOnlineMatch(playerWon: boolean, reason?: string): void {
    if (this.gameEnded) return;
    this.onlineEndReason = reason ?? null;
    this.endGame(playerWon);
  }

  /** Invasion co-op: end the run locally (team wipe, a leave, or a disconnect) and show results. */
  endCoopRun(wavesCompleted: number, shardsEarned: number, journey?: import('../invasion/journey/JourneyTypes').JourneyResult): void {
    if (this.gameEnded) return;
    this.gameEnded = true;
    this.invasionCoopKit?.onMatchEnded();
    Music.stop(0.5);
    Sfx.play(journey?.escaped ? 'victory' : 'defeat');
    if (shardsEarned > 0) PlayerData.addCorruptShards(shardsEarned);

    this.cameras.main.flash(350, 0, 80, 255);
    this.time.delayedCall(700, () => {
      this.scene.start('GameOverScene', {
        playerElementId: this.selectedElementId,
        playerWon: !!journey?.escaped,
        journey,
        invasionDifficulty: this.bootData.invasionDifficulty,
        difficulty: 0,
        mode: 'invasion',
        online: true,
        wavesCompleted,
        corruptShardsEarned: shardsEarned,
      });
    });
  }

  /** Who fought, for the results screen's winner. */
  private fighterIds(): { playerElementId: string; enemyElementId: string } {
    return { playerElementId: this.selectedElementId, enemyElementId: this.npcSelectedElementId };
  }

  // ── Tag-team transitions ──────────────────────────────────────────

  /** The current foe fell but the chain continues — restart into the next one. */
  /** Wood's Cycle of Life: every root circle this bout's Woods left, for the next element. */
  woodRootsForCarry(): { x: number; y: number }[] {
    return (this.kits.get('gluttony') as WoodKit | undefined)?.rootsForCarry() ?? [];
  }

  tagTeamNextEnemy(): void {
    if (this.gameEnded || !this.tagTeam) return;
    this.gameEnded = true;
    noteFoeBeaten(this);
    const next = this.tagTeam.enemies[this.tagTeam.index + 1];
    Sfx.play('victory');
    this.cameras.main.flash(300, 255, 200, 60);
    this.showFloatingText(this.scale.width / 2, this.scale.height / 2 - 40,
      '⚔ NEXT CHALLENGER', '#ffd27a');
    this.time.delayedCall(1300, () => {
      this.scene.restart({
        ...this.bootData,
        enemyElementId: next,
        tagTeam: { ...this.tagTeam!, index: this.tagTeam!.index + 1, enemyHp: null, woodRoots: this.woodRootsForCarry() },
      });
    });
  }

  /**
   * The player fell mid-chain: burn this element and send them back to the
   * element picker. The foe keeps its current HP — progress is never wasted,
   * which is what makes the format generous rather than punishing.
   */
  tagTeamSwapOut(): void {
    if (this.gameEnded || !this.tagTeam || !this.campaign) return;

    // A pledge fight is a bounded number of falls, not the whole roster: when the last
    // Sovereign has already taken the floor, this death is the bout.
    const pledge = isPledgeFight(this.tagTeam);
    if (pledge && (this.tagTeam.pledgesLeft ?? 0) <= 0) {
      this.endGame(false);
      return;
    }

    this.gameEnded = true;
    Music.stop(0.5);
    Sfx.play('defeat');
    this.cameras.main.flash(350, 120, 40, 60);
    this.showFloatingText(this.scale.width / 2, this.scale.height / 2 - 40,
      pledge ? '🛡 A SOVEREIGN ANSWERS' : '⟳ TAG IN A NEW ELEMENT', '#8ad2ff');
    const c = this.campaign;
    const carried: TagTeamState = {
      ...this.tagTeam,
      woodRoots: this.woodRootsForCarry(),
      enemyHp: Math.max(1, this.npc.hp),
      usedElements: [...this.tagTeam.usedElements, this.elementId],
      ...(pledge ? {
        pledgesLeft: (this.tagTeam.pledgesLeft ?? 0) - 1,
        // The Sovereign is left exactly as wounded as this element left it.
        bossResume: this.worldBossKit?.getResumeState() ?? this.tagTeam.bossResume ?? null,
      } : {}),
    };
    this.time.delayedCall(1500, () => {
      this.scene.start('CampaignElementSelectScene', {
        worldId: c.worldId,
        nodeId: c.fightId,
        isChallenge: c.isChallenge,
        kind: 'fight',
        slotIdx: c.slot,
        hardMode: c.hardMode ?? false,
        enemyElementId: this.tagTeam!.enemies[this.tagTeam!.index],
        difficulty: this.npcDifficulty.level,
        mutations: [...this.mutations],
        tagTeam: carried,
      });
    });
  }

  /**
   * The player fell to the Disgraced King with a switch still in hand: burn this
   * element, take the fight's body and health with us, and go back to the door
   * to tag in another.
   *
   * The campaign's pledge fights do the same thing through
   * `CampaignElementSelectScene`; the Disgraced fights are loaded out in
   * MenuScene, so that is where this returns to. The resume state is read *now*
   * rather than inside the delayed call — the fight keeps running underneath the
   * defeat sting, and by the time the scene changes the King has moved on.
   */
  bossTagSwapOut(): void {
    if (this.gameEnded || !this.tagTeam) return;
    const left = this.tagTeam.pledgesLeft ?? 0;
    if (left <= 0) {
      this.endGame(false);
      return;
    }

    this.gameEnded = true;
    Music.stop(0.5);
    Sfx.play('defeat');
    this.cameras.main.flash(350, 120, 40, 60);
    this.showFloatingText(this.scale.width / 2, this.scale.height / 2 - 40,
      '⟳ TAG IN A NEW ELEMENT', '#8ad2ff');

    const carried: TagTeamState = {
      ...this.tagTeam,
      woodRoots: this.woodRootsForCarry(),
      enemyHp: null,
      usedElements: [...this.tagTeam.usedElements, this.elementId],
      pledgesLeft: left - 1,
      bossResume: this.bossKit?.getResumeState() ?? this.tagTeam.bossResume ?? null,
    };
    this.time.delayedCall(1500, () => {
      this.scene.start('MenuScene', {
        mode: 'boss',
        hard: this.isBossHard,
        tagTeam: carried,
      });
    });
  }

  // ── Reality (the crack behind the title screen) ────────────────────

  /** A trial killed the run: same element, back to the first room. */
  realityTrialsFailed(): void {
    if (this.gameEnded) return;
    this.gameEnded = true;
    Music.stop(0.5);
    Sfx.play('defeat');
    this.cameras.main.flash(350, 40, 60, 160);
    this.showFloatingText(this.scale.width / 2, this.scale.height / 2 - 40,
      '⌫ THE DUNGEON REJECTS YOU', '#9fc2ff');
    this.time.delayedCall(1500, () => {
      this.scene.restart({
        ...this.bootData,
        reality: { kind: 'trials', roomIdx: 0, mirrorId: this.reality?.mirrorId },
      });
    });
  }

  /**
   * The LEAVE button, trials or chapel: no defeat screen, no reward — the
   * fountain flag is the only thing a walk-out keeps.
   */
  realityLeave(): void {
    if (this.gameEnded) return;
    this.gameEnded = true;
    Music.stop(0.4);
    this.cameras.main.fadeOut(450, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('TitleScene');
    });
  }

  /** Through the fountain's arch: the chapel, with the whole roster as lives. */
  realityEnterBoss(): void {
    this.gameEnded = true;
    const rosterSize = allSelectableElements().length;
    this.scene.start('ArenaScene', {
      elementId: this.selectedElementId,
      enemyElementId: 'reality',
      difficulty: 5,
      reality: { kind: 'boss' },
      tagTeam: freshRealityTagTeam(rosterSize),
      playerFocus: PlayerData.getEquippedFocus(this.selectedElementId),
    });
  }

  /**
   * A fall in the chapel. `burnLife` is the difference between a real death
   * (element burned, pledge spent) and the scripted opening kill (the fake
   * death screen's re-pick, which costs nothing). Out of lives, the attempt
   * ends and the fountain holds the player's place for the next one.
   */
  realityTagSwapOut(burnLife: boolean): void {
    if (this.gameEnded || !this.tagTeam) return;
    const left = this.tagTeam.pledgesLeft ?? 0;
    if (burnLife && left <= 0) {
      this.endGame(false);
      return;
    }

    this.gameEnded = true;
    Music.stop(0.5);
    if (burnLife) {
      Sfx.play('defeat');
      this.cameras.main.flash(350, 120, 40, 60);
      this.showFloatingText(this.scale.width / 2, this.scale.height / 2 - 40,
        '◈ ANOTHER VESSEL ANSWERS', '#8ad2ff');
    }

    // Read the fight's state now — it keeps running under the defeat sting.
    const carried: TagTeamState = {
      ...this.tagTeam,
      woodRoots: this.woodRootsForCarry(),
      enemyHp: null,
      usedElements: burnLife
        ? [...this.tagTeam.usedElements, this.selectedElementId]
        : this.tagTeam.usedElements,
      pledgesLeft: burnLife ? left - 1 : left,
      realityResume: this.realityBossKit?.getResumeState() ?? this.tagTeam.realityResume ?? null,
    };
    this.time.delayedCall(burnLife ? 1500 : 200, () => {
      this.scene.start('CampaignElementSelectScene', {
        reality: { kind: 'boss' },
        tagTeam: carried,
        // Campaign furniture the scene's init expects; the reality flag
        // overrides everything it would drive.
        worldId: 'fire', nodeId: 'reality', isChallenge: false, kind: 'fight',
        slotIdx: 0, hardMode: false, enemyElementId: 'reality', difficulty: 5,
      });
    });
  }

  // ── Dummy mode (the practice range under the Easy plate) ───────────

  /**
   * The tally over the target's head and the control legend under the arena.
   *
   * Deliberately loud: the whole mode is a measuring instrument, and a combo
   * number you have to hunt for is not one.
   */
  private buildDummyHud(): void {
    for (const t of this.dummyHudTexts) t.destroy();
    this.dummyHudTexts = [];
    this.dummyHudPlate?.destroy();
    this.dummyHudPlate = null;

    this.dummyComboText = this.add.text(this.npc.x, this.npc.y - 62, '0', {
      fontSize: '26px', fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif',
      color: '#ffd27a', stroke: '#1a1005', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(23);
    this.dummyHudTexts.push(this.dummyComboText);

    // "∞" where the health bar used to be — the bar itself is hidden, and an
    // empty space over an enemy reads as a bug rather than as a rule.
    const inf = this.add.text(this.npc.x, this.npc.y - 38, '∞ HP', {
      fontSize: '12px', fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif',
      color: '#8ad2ff', stroke: '#04101a', strokeThickness: 3, letterSpacing: 1,
    }).setOrigin(0.5).setDepth(22);
    this.dummyHudTexts.push(inf);
    inf.setData('follow', true);

    // The legend lives *above* the ability tray, not inside it. `createHUD` puts
    // the tray band at H-56 and its five cards fill it to the bottom edge, so
    // anything drawn down there is printed straight over the cooldown fills.
    const W = this.scale.width;
    const TRAY_TOP = this.scale.height - 56;
    const stateY  = TRAY_TOP - 20;
    const legendY = TRAY_TOP - 38;

    const legend = this.add.text(W / 2, legendY,
      '🎯 PRACTICE RANGE  ·  ARROWS move  ·  P shoots  ·  O toggles abilities  ·  nothing is recorded', {
      fontSize: '11px', fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif',
      color: '#9aa2b8', letterSpacing: 1,
    }).setOrigin(0.5).setDepth(22);
    this.dummyHudTexts.push(legend);

    const state = this.add.text(W / 2, stateY, '', {
      fontSize: '12px', fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif',
      color: '#7ad48f', letterSpacing: 1,
    }).setOrigin(0.5).setDepth(22);
    state.setData('role', 'state');
    this.dummyHudTexts.push(state);

    // A plate underneath, sized off the legend, so two lines of pale text over the
    // arena floor read as instrumentation rather than as debris.
    const plateW = legend.width + 28;
    const plateH = 48;
    const plateX = W / 2 - plateW / 2;
    const plateY = legendY - 15;
    const plate = this.add.graphics().setDepth(21);
    UI.fillNotchedGradient(plate, plateX, plateY, plateW, plateH,
      UI.mix(UI.C.void_, UI.C.arcane, 0.12), UI.C.void_, 0.88, 8, UI.ALL_CORNERS, 10);
    UI.strokeNotched(plate, plateX, plateY, plateW, plateH, UI.C.arcane, 0.35, 1.5, 8, UI.ALL_CORNERS);
    this.dummyHudPlate = plate;
  }

  /**
   * The practice range, per frame: drive the target, roll the five-second tally
   * over, and keep the readouts glued to the body.
   */
  private updateDummyPractice(time: number, delta: number): void {
    void delta;
    const dummyBody = this.npc.body as Phaser.Physics.Arcade.Body;

    // The target never walks on its own — in either state. `O` buys its
    // abilities back, not its feet.
    const dSpeed = 220;
    let dvx = 0, dvy = 0;
    if (this.dummyUpKey.isDown)    dvy -= dSpeed;
    if (this.dummyDownKey.isDown)  dvy += dSpeed;
    if (this.dummyLeftKey.isDown)  dvx -= dSpeed;
    if (this.dummyRightKey.isDown) dvx += dSpeed;
    dummyBody.setVelocity(dvx, dvy);

    if (Phaser.Input.Keyboard.JustDown(this.dummyToggleKey)) {
      this.dummyAttacksOn = !this.dummyAttacksOn;
      this.showFloatingText(this.npc.x, this.npc.y - 80,
        this.dummyAttacksOn ? '⚔ ABILITIES ON' : '🛑 ABILITIES OFF',
        this.dummyAttacksOn ? '#ff9a66' : '#7ad48f');
    }

    // P: a plain shot at the player, so the range can be used to practise
    // dodging as well as hitting.
    if (Phaser.Input.Keyboard.JustDown(this.dummyFireKey)) {
      const proj = new Projectile(this, this.npc.x, this.npc.y, 'proj-fire', 10, false);
      this.projectiles.add(proj);
      const a = Math.atan2(this.player.y - this.npc.y, this.player.x - this.npc.x);
      proj.launch(Math.cos(a) * 500, Math.sin(a) * 500);
      this.showFloatingText(this.npc.x, this.npc.y - 20, '🔥 PEW!', '#ff8800');
    }

    // ── The tally ──────────────────────────────────────────────────
    if (this.dummyComboDamage > 0 && time >= this.dummyComboResetAt) {
      if (this.dummyComboDamage > this.dummyBestCombo) {
        this.dummyBestCombo = this.dummyComboDamage;
        this.showFloatingText(this.npc.x, this.npc.y - 96, `★ BEST ${this.dummyBestCombo}`, '#ffd27a');
      }
      this.dummyComboDamage = 0;
      this.dummyComboResetAt = 0;
    }

    if (this.dummyComboText?.active) {
      const left = this.dummyComboResetAt > 0 ? Math.max(0, (this.dummyComboResetAt - time) / 1000) : 0;
      this.dummyComboText
        .setText(this.dummyComboDamage > 0 ? `${this.dummyComboDamage}  ·  ${left.toFixed(1)}s` : '0')
        .setPosition(this.npc.x, this.npc.y - 62)
        .setColor(this.dummyComboDamage > 0 && this.dummyComboDamage >= this.dummyBestCombo ? '#ffe9a8' : '#ffd27a');
    }
    for (const t of this.dummyHudTexts) {
      if (t.getData('follow')) t.setPosition(this.npc.x, this.npc.y - 38);
      if (t.getData('role') === 'state') {
        t.setText(this.dummyAttacksOn
          ? `⚔ ABILITIES ON  ·  BEST 5s: ${this.dummyBestCombo}`
          : `🛑 ABILITIES OFF  ·  BEST 5s: ${this.dummyBestCombo}`)
          .setColor(this.dummyAttacksOn ? '#ff9a66' : '#7ad48f');
      }
    }
  }

  // ── Secret Tag Team transitions ───────────────────────────────────

  /**
   * A foe fell and there are more of them. Straight into the next one — this
   * chain was chosen up front, so unlike the campaign's tag team there is no
   * picker to go back to.
   */
  secretTagNextEnemy(): void {
    if (this.gameEnded || !this.secretTag) return;
    this.gameEnded = true;
    noteFoeBeaten(this);
    const tag = this.secretTag;
    const nextIdx = tag.enemyIndex + 1;
    Sfx.play('victory');
    this.cameras.main.flash(300, 255, 200, 60);
    this.showFloatingText(this.scale.width / 2, this.scale.height / 2 - 40,
      `⚔ ${tag.enemies.length - nextIdx} LEFT`, '#ffd27a');
    this.time.delayedCall(1300, () => {
      this.scene.restart({
        ...this.bootData,
        elementId: tag.playerTeam[tag.playerIndex],
        enemyElementId: tag.enemies[nextIdx],
        // A fresh foe arrives whole; only a foe you were mid-way through keeps its wounds.
        secretTag: { ...tag, enemyIndex: nextIdx, enemyHp: null },
      });
    });
  }

  /**
   * You fell. The next element on your bench takes the floor and the foe keeps
   * every wound you put in it. Run out of bench and the bout is lost.
   */
  secretTagSwapIn(): void {
    if (this.gameEnded || !this.secretTag) return;
    const tag = this.secretTag;
    const nextIdx = tag.playerIndex + 1;
    if (nextIdx >= tag.playerTeam.length) {
      this.endGame(false);
      return;
    }

    this.gameEnded = true;
    Music.stop(0.5);
    Sfx.play('defeat');
    this.cameras.main.flash(350, 120, 40, 60);
    const next = ELEMENT_MAP[tag.playerTeam[nextIdx]];
    this.showFloatingText(this.scale.width / 2, this.scale.height / 2 - 40,
      `🔁 ${next ? next.name.toUpperCase() : 'NEXT ELEMENT'} STEPS UP`, '#8ad2ff');

    const carriedHp = Math.max(1, this.npc.hp);
    this.time.delayedCall(1500, () => {
      this.scene.restart({
        ...this.bootData,
        elementId: tag.playerTeam[nextIdx],
        enemyElementId: tag.enemies[tag.enemyIndex],
        playerFocus: PlayerData.getEquippedFocus(tag.playerTeam[nextIdx]),
        secretTag: { ...tag, playerIndex: nextIdx, enemyHp: carriedHp },
      });
    });
  }

  endGame(playerWon: boolean): void {
    if (this.gameEnded) return;
    this.gameEnded = true;
    if (this.isOnline) this.onlineKit?.onMatchEnded();
    if (playerWon) noteFoeBeaten(this);
    // Written down the moment it is decided: closing the game now changes nothing.
    const result = this.legends ? settleFight(this.legends, playerWon) : null;

    // The fight music drops out under the sting so the result lands cleanly.
    Music.stop(0.5);
    Sfx.play(playerWon || this.invasionKit?.journeyResult?.escaped ? 'victory' : 'defeat');

    // Paper's Journal: write the fight up. Only as Paper, and only where there is one enemy
    // element to learn about — Invasion is mixed-element husk waves, so there is nothing to file
    // it under. Everything else counts, including online: a human Fire teaches you about Fire.
    // `recordJournalResult` ignores anything it has no entries for (the King, a dummy husk), so
    // the mode check is the only gate that has to live here.
    if (this.playerIs('paper') && !this.isInvasion) {
      const learned = recordJournalResult(this.npcElement.id, playerWon);
      learned.forEach((entry, i) => {
        this.time.delayedCall(220 + i * 420, () => {
          this.showFloatingText(this.player.x, this.player.y - 60 - i * 18,
            `📖 ${entry.name.toUpperCase()}`, '#e8c65c');
        });
      });
    }

    // Achievement — Swoon: put down an Expert Life bot while playing Metal. Bots only, so a
    // human opponent who happens to be Life can't hand it over.
    if (playerWon && !this.isOnline && !this.isInvasion
        && this.playerIs('metal') && this.npcElement.id === 'life'
        && this.npcDifficulty.level === EXPERT_DIFFICULTY_LEVEL) {
      this.unlockAchievement('swoon');
    }

    // Bond research: a win over a named element. Invasion has no single opponent element to
    // credit, and online wins are over a human rather than the element being studied.
    // Quantum's own mastery grind: wins, and wins where every slot was pressed.
    if (playerWon && this.playerLoadout) {
      PlayerData.addMasteryStat('quantum', 'wins', 1);
      if (this.quantumKit.playerSlotsUsed() >= QUANTUM_SLOTS.length) PlayerData.addMasteryStat('quantum', 'spreadWins', 1);
    }
    if (playerWon && !this.isInvasion && !this.isOnline) {
      QuantumBonds.noteWin(this.elementId, this.npcElement.id);
      // Fired here rather than from the results screen, which is where the clear is *recorded*:
      // this is the only place that knows which element was carrying it.
      if (this.campaign?.isChallenge) {
        QuantumBonds.noteChallengeCleared(this.elementId, this.campaign.worldId);
      }
    }

    this.cameras.main.flash(
      350,
      playerWon ? 255 : 0,
      playerWon ? 140 : 80,
      playerWon ? 0 : 255,
    );

    const hubBack = this.hub ? this.hubKit.finish(playerWon) : null;
    this.time.delayedCall(700, () => {
      if (hubBack) {
        this.scene.start('HubScene', hubBack);
      } else if (this.isOnline) {
        this.scene.start('GameOverScene', {
          playerWon,
          ...this.fighterIds(),
          difficulty: this.npcDifficulty.level,
          online: true,
          onlineReason: this.onlineEndReason ?? undefined,
        });
      } else if (this.rankedSeries) {
        this.scene.start('RankedIntermissionScene', { ranked: this.rankedSeries, playerWon });
      } else if (this.gauntletState) {
        const gs = this.gauntletState;
        if (playerWon) {
          this.scene.start('GauntletIntermediaryScene', { gauntlet: gs });
        } else {
          this.scene.start('GameOverScene', {
            playerWon: false,
            ...this.fighterIds(),
            difficulty: this.npcDifficulty.level,
            isGauntlet: true,
            curseShardMult: computeCurseShardMult(gs.boosts),
            gauntletId: gs.gauntletElement,
            hardMode: gs.hardMode,
            campaign: gs.campaignContext ? { slot: gs.campaignContext.slot, worldId: gs.campaignContext.worldId, fightId: gs.gauntletElement, isChallenge: false } : undefined,
          });
        }
      } else if (this.legends) {
        this.scene.start('LegendsMapScene', { slot: this.legends.slot, result });
      } else if (this.isles) {
        this.scene.start('IslesResultScene', { payload: this.isles, won: playerWon, element: this.elementId });
      } else if (this.isBossFight) {
        this.scene.start('GameOverScene', {
          playerWon,
          playerElementId: this.selectedElementId,
          difficulty: this.npcDifficulty.level,
          mode: 'boss',
          bossHard: this.isBossHard,
          devourerChoice: this.bossOutcome ?? undefined,
        });
      } else if (this.isInvasion) {
        PlayerData.addCorruptShards(this.invasionKit.shardsEarned);
        this.scene.start('GameOverScene', {
          playerElementId: this.selectedElementId,
          playerWon: !!this.invasionKit.journeyResult?.escaped,
          journey: this.invasionKit.journeyResult ?? undefined,
          invasionDifficulty: this.bootData.invasionDifficulty,
          relaunch: this.journeyIsle ? this.bootData : undefined,
          difficulty: 0,
          mode: 'invasion',
          wavesCompleted: this.invasionKit.wavesCompleted,
          corruptShardsEarned: this.invasionKit.shardsEarned,
          // Present only when launched from a campaign world's invasion node — it
          // sends the results screen back to that world instead of the title.
          campaign: this.campaign ?? undefined,
        });
      } else {
        this.scene.start('GameOverScene', {
          playerWon,
          ...this.fighterIds(),
          difficulty: this.npcDifficulty.level,
          rewardMult: playerWon ? mutationRewardMult(this.mutations) * this.astraKit.rewardMult() : undefined,
          campaign: this.campaign ?? undefined,
          bounty: this.bounty ?? undefined,
          // A secret mode pays its own flat purse instead of the difficulty table's.
          secretMode: this.secretMode ?? undefined,
          // An unstable forge is settled on the results screen, win or lose.
          stabilize: this.stabilize ?? undefined,
          encounter: this.encounter ?? undefined,
        });
      }
    });
  }

  // ── Visual helpers ───────────────────────────────────────────────

  spawnHitFlash(x: number, y: number, color: number): void {
    const flash = this.add.circle(x, y, 8, color, 0.9).setDepth(4);
    this.tweens.add({
      targets: flash,
      scaleX: 3,
      scaleY: 3,
      alpha: 0,
      duration: 200,
      onComplete: () => flash.destroy(),
    });
  }

  private openPauseMenu(): void {
    if (this.gameEnded) return;
    if (this.scene.isPaused()) return;
    this.pausedAt = Date.now();
    this.scene.launch('PauseMenuScene', { parentSceneKey: this.scene.key });
    this.scene.pause();
  }

  /**
   * Disabled: the ~700 ability/status flavour pop-ups were cluttering the screen.
   * Kept as a no-op so every existing call site still compiles.
   */
  showFloatingText(_x: number, _y: number, _text: string, _color: string): void {
    /* intentionally empty */
  }

  /** amount=0 → nothing (blocked), amount=-1 → DODGED, amount>0 → damage */
  // Heal numbers are batched per fighter so smooth (per-frame) healing shows
  // as a few readouts rather than a flood of tiny "+0"s.
  private playerHealNumAccum = 0;
  npcHealNumAccum = 0;
  private playerHealNumTimer = 0;
  private npcHealNumTimer = 0;

  /** Green heal number, styled like spawnDamageNumber but floating straight up. */
  private spawnHealNumber(x: number, y: number, amount: number): void {
    const angle = Math.random() * Math.PI * 2;
    const spawnRadius = 14 + Math.random() * 14;
    const sx = x + Math.cos(angle) * spawnRadius;
    const sy = y + Math.sin(angle) * spawnRadius;

    const txt = this.add.text(sx, sy, `+${amount}`, {
      fontSize: `${Math.min(20, 12 + Math.floor(amount / 10))}px`,
      fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif',
      color: '#55ff66',
      stroke: '#0a3a12',
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(30);

    this.tweens.add({
      targets: txt,
      x: sx + Math.cos(angle) * 16,
      y: sy - 42,
      alpha: 0,
      duration: 750,
      ease: 'Power1',
      onComplete: () => txt.destroy(),
    });
  }

  /** Flush batched healing into green heal numbers (~3 per second per fighter). */
  private updateHealNumbers(delta: number): void {
    this.playerHealNumTimer += delta;
    if (this.playerHealNumTimer >= 300) {
      this.playerHealNumTimer = 0;
      if (this.playerHealNumAccum >= 1) {
        this.spawnHealNumber(this.player.x, this.player.y - 20, Math.round(this.playerHealNumAccum));
        this.playerHealNumAccum = 0;
      }
    }
    this.npcHealNumTimer += delta;
    if (this.npcHealNumTimer >= 300) {
      this.npcHealNumTimer = 0;
      if (this.npcHealNumAccum >= 1) {
        this.spawnHealNumber(this.npc.x, this.npc.y - 20, Math.round(this.npcHealNumAccum));
        this.npcHealNumAccum = 0;
      }
    }
  }

  spawnDamageNumber(x: number, y: number, amount: number): void {
    // A blocked (0) hit shows nothing at all.
    if (amount === 0) return;
    const isBlocked = false;
    const isDodged = amount === -1;
    const isReflected = amount === -2;
    const label = isReflected ? 'REFLECTED' : isBlocked ? 'BLOCKED' : isDodged ? 'DODGED' : `-${amount}`;
    const color = isReflected ? '#ff66ff' : isBlocked ? '#66ddff' : isDodged ? '#aaeeff' : '#ffffff';
    const stroke = isReflected ? '#660066' : isBlocked ? '#003344' : isDodged ? '#002244' : '#880000';

    // Scatter around the target's circle so stacked hits don't overlap in one spot
    const angle = Math.random() * Math.PI * 2;
    const spawnRadius = 14 + Math.random() * 14;
    const sx = x + Math.cos(angle) * spawnRadius;
    const sy = y + Math.sin(angle) * spawnRadius;

    const txt = this.add.text(sx, sy, label, {
      fontSize: (isBlocked || isDodged || isReflected) ? '13px' : `${Math.min(20, 12 + Math.floor(amount / 10))}px`,
      fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif',
      color,
      stroke,
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(30);

    this.tweens.add({
      targets: txt,
      x: sx + Math.cos(angle) * 26,
      y: sy + Math.sin(angle) * 14 - 34,
      alpha: 0,
      duration: 700,
      ease: 'Power1',
      onComplete: () => txt.destroy(),
    });
  }

  pushFighterOutOfRect(body: Phaser.Physics.Arcade.Body, bx: number, by: number, bw: number, bh: number): void {
    // Bind's Blackened Eyes: a body walking as its inner soul goes straight through.
    if ((body.gameObject as Fighter | undefined)?.soulWalking) return;
    const cx = body.x + body.width / 2;
    const cy = body.y + body.height / 2;
    const dx = cx - bx;
    const dy = cy - by;
    const halfW = bw / 2 + body.width / 2;
    const halfH = bh / 2 + body.height / 2;
    if (Math.abs(dx) >= halfW || Math.abs(dy) >= halfH) return;
    const ox = halfW - Math.abs(dx);
    const oy = halfH - Math.abs(dy);
    if (ox < oy) body.x += (dx < 0 ? -ox : ox);
    else body.y += (dy < 0 ? -oy : oy);
  }

  pointToSegmentDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return Phaser.Math.Distance.Between(px, py, ax, ay);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
    return Phaser.Math.Distance.Between(px, py, ax + t * dx, ay + t * dy);
  }

  // ── Hunt helpers ─────────────────────────────────────────────

  /** Swap the ability tray to whichever of Hunt's three forms the player is wearing. */
  huntSetHudForm(form: 'human' | 'beast' | 'hybrid'): void {
    const show = (objs: Phaser.GameObjects.GameObject[], on: boolean) => {
      for (const o of objs) (o as unknown as { setVisible: (v: boolean) => void }).setVisible(on);
    };
    show(this.huntNormalHudCards, form === 'human');
    show(this.huntBeastHudCards, form === 'beast');
    show(this.huntHybridHudCards, form === 'hybrid');
    this.abilityBars = form === 'beast' ? this.huntBeastFills
      : form === 'hybrid' ? this.huntHybridFills : this.huntNormalFills;
  }

  // ── Justice helpers ──────────────────────────────────────────

  /** Swap the ability tray between Justice's ground and flight stances. */
  justiceSetHudForm(form: JusticeForm): void {
    const show = (objs: Phaser.GameObjects.GameObject[], on: boolean) => {
      for (const o of objs) (o as unknown as { setVisible: (v: boolean) => void }).setVisible(on);
    };
    show(this.justiceGroundHudCards, form === 'ground');
    show(this.justiceFlightHudCards, form === 'flight');
    this.abilityBars = form === 'flight' ? this.justiceFlightFills : this.justiceGroundFills;
  }

  // ── Dream helpers ────────────────────────────────────────────

  /**
   * Rename one of the player's tray cards in place. Dream's dream turns four of its keys into
   * something else for as long as it lasts; the cooldown fills underneath are untouched, since
   * every dream version shares its waking key's cooldown.
   */
  relabelAbilityCard(abilityId: string, name: string, desc: string): void {
    const entry = this.abilityBars.find((e) => e.abilityId === abilityId);
    const ab = this.playerElement.abilities.find((a) => a.id === abilityId);
    if (!entry || !ab) return;
    entry.lbl?.setText(`${ab.displayKey}  ${name}`);
    entry.desc?.setText(desc);
  }

  // ── Quantum helpers ──────────────────────────────────────────

  /**
   * The per-frame tick for a bonded half that is *not* currently being played, keyed by
   * element id. Built once and handed to {@link QuantumKit}, which calls at most one entry
   * per side per frame.
   *
   * A dormant half still has things in the world — pools, turrets, summons, projectiles —
   * and they have to keep running, but its character rig and its HUD must stay torn down or
   * the player would be wearing two faces at once. Kits that already take an `isPlayerX`
   * flag do exactly that when it is false, so their entry is just a normal update with the
   * flag forced off.
   *
   * Two kinds of element are deliberately absent:
   *  - those whose main dispatch is unconditional (Illusion, Paper, Death, Fortune, Amber,
   *    Psychic, Radiation, Bind, Slime, Crystal, Life) — already ticking every frame;
   *  - those with no `isPlayerX` split yet, which freeze while dormant. Splitting the
   *    remainder is its own pass.
   *
   * Every entry guards on the npc's element: if the opponent is already that element the
   * main dispatch ran the kit this frame, and running it again would double-speed
   * everything owner-agnostic inside it.
   */
  /**
   * The per-frame tick for a bonded half that is *not* currently being played, keyed by
   * element id. Built once and handed to {@link QuantumKit}, which calls at most one entry
   * per side per frame.
   *
   * A dormant half still has things in the world — pools, turrets, summons, projectiles —
   * and they have to keep running. Its character rig and its HUD must not, and they do not:
   * every kit re-derives "am I the player's element" from `elementId` (directly, or through
   * an adapter getter that reads it), and during a dormant tick `elementId` points at the
   * *other* half. So a dormant kit tears its own rig down and skips its own player HUD
   * without being told to, and a dormant tick is simply that kit's ordinary update.
   *
   * This is the same state those kits already run in whenever the opponent is that element
   * and the player is not, so it is a well-worn path rather than a new one.
   *
   * Absent on purpose: elements whose main dispatch is unconditional (Illusion, Paper, Death,
   * Fortune, Amber, Psychic, Radiation, Bind, Savor-as-`gum`, Crystal, Life). They are
   * already ticking every frame, and a second call would double-advance them.
   *
   * Every entry skips when the opponent is that element: the main dispatch already ran the
   * kit this frame, and running it again would double-speed everything owner-agnostic inside
   * it. The one gap that leaves is Electricity and Acid, whose dispatch splits into a
   * narrower `updateNpc` — if the opponent is one of those, a dormant half of the same
   * element pauses until it is swapped back in.
   */
  buildDormantTicks(): DormantTicks {
    // Already ticked by the main dispatch when the npc wears it — or when the player carries it.
    const skip = (id: string): boolean => this.npcElement.id === id || this.playerIs(id);
    return {
      fire: (t, d) => { if (!skip('fire')) this.fireKit.update(t, d, false, false); },
      light: (t, d) => { if (!skip('light')) this.lightKit.update(t, d, false, false); },
      ice: (t, d) => { if (!skip('ice')) this.iceKit.update(t, d, false, false); },
      sound: (t, d) => { if (!skip('sound')) this.soundKit.update(t, d, false, false); },
      magnet: (t, d) => { if (!skip('magnet')) this.magnetKit.update(t, d, false, false); },
      echo: (t, d) => { if (!skip('echo')) this.echoKit.update(t, d, false, false); },
      fate: (t, d) => { if (!skip('fate')) this.fateKit.update(t, d, false, false); },
      oil: (t, d) => {
        if (skip('oil')) return;
        const ptr = this.input.activePointer;
        this.oilKit.update(t, d, false, false, ptr.worldX, ptr.worldY);
      },
      water: (t, d) => { if (!skip('water')) this.waterKit.update(t, d); },
      air: (t, d) => { if (!skip('air')) this.airKit.update(t, d); },
      magic: (t, d) => { if (!skip('magic')) this.mathKit.update(t, d); },
      soul: (t, d) => { if (!skip('soul')) this.soulKit.update(t, d); },
      hunt: (t, d) => { if (!skip('hunt')) this.huntKit.update(t, d); },
      metal: (t, d) => { if (!skip('metal')) this.metalKit.update(t, d); },
      plasma: (t, d) => { if (!skip('plasma')) this.plasmaKit.update(t, d); },
      justice: (t, d) => { if (!skip('justice')) this.justiceKit.update(t, d); },
      dream: (t, d) => { if (!skip('dream')) this.dreamKit.update(t, d); },
      chalk: (t, d) => { if (!skip('chalk')) this.chalkKit.update(t, d); },
      magma: (t, d) => { if (!skip('magma')) this.magmaKit.update(t, d); },
      ruin: (t, d) => { if (!skip('ruin')) this.ruinKit.update(t, d); },
      dune: (t, d) => { if (!skip('dune')) this.sandKit.update(t, d); },
      passion: (t, d) => { if (!skip('passion')) this.passionKit.update(t, d); },
      growth: (t, d) => { if (!skip('growth')) this.growthKit.update(t, d); },
      rubber: (t, d) => { if (!skip('rubber')) this.rubberKit.update(t, d); },
      technology: (t, d) => { if (!skip('technology')) this.techKit.update(t, d); },
      subterfuge: (t, d) => { if (!skip('subterfuge')) this.subterfugeKit.update(t, d); },
    };
  }

  // ── City invasion: the drafted loadout ─────────────────────────────

  private cityKey(k: string): Phaser.Input.Keyboard.Key {
    return k === 'R' ? this.rKey : k === 'F' ? this.fKey : this.qKey;
  }

  /** Flip the local player's own mastery flag (every one is `<id>MasteryOn`, Time's is `time…`). */
  setOwnMastery(on: boolean): void {
    const field = `${this.playerIs('sand') ? 'time' : this.elementId}MasteryOn`;
    if (field in this) (this as unknown as Record<string, boolean>)[field] = on;
  }

  /** Re-label one tray card after the draft changed what sits on its key (alt ult, mastery bind). */
  private cityRefreshTrayCard(key: string): void {
    const row = this.playerElement.abilities.slice(0, 5);
    const idx = row.findIndex((a) => a.displayKey === key);
    const bar = this.abilityBars[idx];
    if (idx < 0 || !bar) return;
    const ab = row[idx];
    const enh = getEnhancement(this.elementId, this.masteryBindFor(key.toLowerCase()) ?? '');
    bar.abilityId = enh ? enh.id : ab.id;
    bar.lbl?.setText(`${ab.displayKey}  ${enh ? enh.name : ab.name}`);
    bar.desc?.setText(enh ? (enh.hudDescription ?? enh.description) : ab.description);
  }

  cityLoadout(): CityLoadoutApi {
    const arena = this;
    return {
      get elementId() { return arena.elementId; },
      abilityKeys: () => ['R', 'F', 'Q'].flatMap((key) => {
        const row = arena.playerElement.abilities.slice(0, 5);
        const ab = row.find((a) => a.displayKey === key);
        return ab ? [{ key, name: ab.name, description: ab.description, locked: arena.cityLockedKeys.has(key) }] : [];
      }),
      unlockKey: (key) => {
        arena.cityLockedKeys.delete(key);
        arena.cityKey(key).enabled = true;
      },
      activeUpgrades: () => arena.activeUpgrades,
      addUpgrade: (slot) => {
        if (arena.activeUpgrades.includes(slot)) return;
        arena.activeUpgrades = [...arena.activeUpgrades, slot];
        if (slot !== ALT_ULT_SLOT) return;
        arena.playerElement = withAltUlt(ELEMENT_MAP[arena.elementId] ?? fireElement, arena.activeUpgrades);
        arena.player.element = arena.playerElement;
        arena.cityRefreshTrayCard('Q');
      },
      focusId: () => arena.focusKit.id('player'),
      setFocus: (id) => arena.focusKit.equip('player', id),
      masteryOn: () => arena.cityMasteryOn,
      enableMastery: () => {
        arena.cityMasteryOn = true;
        arena.setOwnMastery(true);
        arena.masterySlotBinds = PlayerData.getMasteryBinds(arena.elementId);
        for (const k of ['R', 'F', 'Q']) arena.cityRefreshTrayCard(k);
      },
    };
  }

  /**
   * Re-keys the entire player side onto another element. This is the whole of a Quantum
   * swap: every per-element gate in this file reads `elementId`, every kit adapter reads it
   * through a getter, and the four things that are *cached* off it rather than read live are
   * refreshed here. Nothing about the Fighter itself changes — same body, same HP, same
   * shields, same status effects, same cooldown timestamps.
   */
  applyPlayerElement(id: string): void {
    const lo = this.playerLoadout;
    this.elementId = id;
    // What the element brings is the loadout's call: only the upgrades switched on for the
    // slots it sits on, the one mastery bind Quantum grants, and no focus at all.
    this.activeUpgrades = lo ? upgradesFor(lo, id) : this.legends ? [...this.legends.you.upgrades] : PlayerData.getActiveUpgrades(id);
    this.playerElement = withAltUlt(ELEMENT_MAP[id] ?? fireElement, this.activeUpgrades);
    this.player.element = this.playerElement;
    this.masterySlotBinds = {};
    this.focusKit.equip('player', null);
    this.skinsKit.setLoadouts(PlayerData.getEquippedSkin(id), this.npcSkinId);
    this.applyMasteryFlags();
    // Online: the peer's sim has a replica of us that has to become the same thing, and it
    // cannot derive any of this — our upgrades and binds live in our save, not on the wire.
    if (this.isOnline) {
      const six = lo?.sixth;
      const binds: Record<string, string> = six && six.elementId === id ? { [six.over]: six.enhId } : {};
      this.onlineKit?.sendQuantumSwap(
        id, this.activeUpgrades, binds, this.masteryOnFor(id), PlayerData.getEquippedSkin(id),
      );
    }
  }

  /**
   * Mirror's borrowed kits: re-key the player onto `id` exactly as a Quantum swap does, with every
   * element in `carry` kept live for forms, passives and held casts (`playerIs`, `keyFor`). The
   * borrowing element (the one picked at the menu) gets its own upgrades back whenever it is live
   * again; a borrowed one brings `upgrades[id]` (the enemy's) and nothing from the player's save —
   * no upgrades, binds, perks or mastery of theirs for it. The perk and skin stay the host's.
   * Same id: only the carry list changes.
   */
  borrowElement(id: string, carry: string[], upgrades: Record<string, string[]>): void {
    if (this.playerLoadout || !ELEMENT_MAP[id]) return;
    const host = this.selectedElementId;
    if (!this.borrowHost) { this.borrowHost = host; this.borrowHostUpgrades = this.activeUpgrades; }
    this.loadoutSet = new Set(carry);
    this.loadoutUpgrades = new Map(Object.entries(upgrades));
    this.loadoutUpgrades.set(host, this.borrowHostUpgrades);
    if (id === this.elementId) { this.applyMasteryFlags(); return; }
    this.elementId = id;
    this.activeUpgrades = id === host ? this.borrowHostUpgrades : upgrades[id] ?? [];
    this.playerElement = withAltUlt(ELEMENT_MAP[id], this.activeUpgrades);
    this.player.element = this.playerElement;
    this.applyMasteryFlags();
    // Online: the peer's replica of us becomes the same thing, as for a Quantum collapse.
    if (this.isOnline) this.onlineKit?.sendQuantumSwap(id, this.activeUpgrades, {}, false, PlayerData.getEquippedSkin(host));
  }

  /**
   * Mirror's Copycat: while a borrowed R or F ability rides on E, the E key field and that slot's
   * field trade places, so the borrowed kit reads the E press as its own key (`setInkKeyShuffle`
   * works the same way). Null swaps back.
   */
  setBorrowKeySwap(slot: 'r' | 'f' | null): void {
    if (slot === this.borrowKeySwap) return;
    const swap = (k: 'r' | 'f'): void => {
      if (k === 'r') [this.eKey, this.rKey] = [this.rKey, this.eKey];
      else [this.eKey, this.fKey] = [this.fKey, this.eKey];
    };
    if (this.borrowKeySwap) swap(this.borrowKeySwap);
    this.borrowKeySwap = slot;
    if (slot) swap(slot);
  }

  /**
   * The npc-side equivalent. `loadout` is present only for an online opponent's collapse: a
   * local npc has no save to read upgrades or a skin out of, so it simply changes element.
   */
  applyNpcElement(
    id: string,
    loadout?: { upgrades: string[]; masteryBinds: Record<string, string>; masteryOn: boolean; skin: string | null },
  ): void {
    this.npcElementId = id;
    this.npcElement = withAltUlt(ELEMENT_MAP[id] ?? waterElement, loadout?.upgrades ?? []);
    this.npc.element = this.npcElement;
    if (!loadout) return;
    this.npcUpgrades = loadout.upgrades;
    this.npcMasteryBinds = loadout.masteryBinds;
    this.npcMasteryOn = loadout.masteryOn;
    this.npcSkinId = loadout.skin;
    this.skinsKit.setLoadouts(PlayerData.getEquippedSkin(this.elementId), this.npcSkinId);
  }

  /** Bleed aura + drips on any enemy Fighter. The per-frame loop repositions and expires it. */
  applyBleedVisualTo(t: Fighter): void {
    if (!t.bleedVisual) {
      t.bleedVisual = this.add.circle(t.x, t.y, 26, 0xcc0000, 0.3)
        .setStrokeStyle(2, 0xff2222, 0.5).setDepth(3);
      this.tweens.add({ targets: t.bleedVisual, alpha: 0.1, yoyo: true, repeat: -1, duration: 600 });
    }
    // The wound opening: a rake on the body and blood thrown off it.
    this.huntKit.fxWeakPoint(t.x, t.y, Math.random() * Math.PI * 2);
    this.showFloatingText(t.x, t.y - 28, '🩸 Bleeding!', '#ff2222');
  }

  private applyPlayerBleedVisual(): void {
    if (!this.playerBleedAura) {
      this.playerBleedAura = this.add.circle(this.player.x, this.player.y, 26, 0xcc0000, 0.3)
        .setStrokeStyle(2, 0xff2222, 0.5).setDepth(3);
      this.tweens.add({ targets: this.playerBleedAura, alpha: 0.1, yoyo: true, repeat: -1, duration: 600 });
    }
    this.huntKit.fxWeakPoint(this.player.x, this.player.y, Math.random() * Math.PI * 2);
    this.showFloatingText(this.player.x, this.player.y - 28, '🩸 Bleeding!', '#ff2222');
  }

  /**
   * Held-click auto-fire. While the left button is down and the live element's click ability
   * carries no HOLD tag, the frame its cooldown completes masks the button up for one update;
   * `update()` restores it after dispatch, so every kit — whichever way it tracks its press
   * edge — reads the next frame as a new click and casts again. Armed only once the ability
   * has actually gone on cooldown under the held button, so a click the kit refuses (a form
   * that has no click, a channel in progress) is not pulsed every other frame.
   */
  private clickAutoFireMask(pointer: Phaser.Input.Pointer): void {
    if (!pointer.isDown || !pointer.leftButtonDown()) {
      this.clickAutoFireArmed = false;
      return;
    }
    const click = this.playerElement.abilities.find((a) => a.displayKey === 'Click');
    // Clicks whose button is also a drag (press picks up, release drops) must never see a
    // fake release: Emotion's soldiers, Technology's Web Drag while it is on, and String's
    // Metal Spool (a held click winds the spool; a pulsed release would throw plain strings).
    const dragClick = !click || click.id === 'emotion-stab'
      || (this.elementId === 'technology' && this.techKit.isPlayerDragMode())
      || (this.elementId === 'string' && this.hasUpgradeFor('string', 'click'));
    if (dragClick || abilityTags(click.id).includes('hold')) {
      this.clickAutoFireArmed = false;
      return;
    }
    if (this.player.getCooldownRatio(click.id, click) < 1) {
      this.clickAutoFireArmed = true;
      return;
    }
    // Ready. A real press this frame (button up last frame) is the kit's to handle; a button
    // that was already held gets the one-frame gap.
    if (!this.clickAutoFireArmed || !this.pointerWasDown) return;
    this.clickAutoFireArmed = false;
    this.clickAutoFirePulsed = true;
    pointer.isDown = false;
    pointer.buttons &= ~1;
  }

  // ── Update loop ──────────────────────────────────────────────────

  update(time: number, delta: number): void {
    if (this.gameEnded) return;

    const pointer = this.input.activePointer;
    pointer.updateWorldPoint(this.cameras.main);
    // Devotion Mastery: a devout player's aim is drawn toward the enemy priest's Ark.
    const gazed = this.player.bendGazePoint(pointer.worldX, pointer.worldY);
    const mouseX = gazed.x;
    const mouseY = gazed.y;

    // Phaser sets `isDown` for any button, so a right-click would otherwise
    // also fire the basic click attack — mask it out for this frame.
    if (pointer.rightButtonDown() && !pointer.leftButtonDown()) pointer.isDown = false;

    // The button held from the MenuScene difficulty click is latched out until it
    // is released once (see create()). Suppress both isDown and the left-button bit
    // so neither `pointer.isDown` nor `pointer.leftButtonDown()` abilities fire.
    if (this.pointerInputLatched) {
      pointer.isDown = false;
      pointer.buttons &= ~1;
    }

    // Invasion: the journal and the telescope are full-screen overlays you click
    // around in. Mask the pointer the same way, so paging the bestiary doesn't
    // also swing at the bookshelf behind it.
    if (this.isInvasion && this.invasionKit?.isOverlayOpen()) {
      pointer.isDown = false;
      pointer.buttons &= ~1;
    }

    // A kit's own screen (Signal's TV) takes the press before any ability can.
    if (this.kits.capturesPointer(pointer)) {
      pointer.isDown = false;
      pointer.buttons &= ~1;
    }

    // Holding the left button re-casts a plain click ability each time it is ready.
    this.clickAutoFireMask(pointer);

    // Online: broadcast our state and interpolate the remote replica
    if (this.isOnline) this.onlineKit?.update();

    this.updateHealNumbers(delta);
    this.fightMs += delta;

    // ── Channel expiry ────────────────────────────────────────────
    if (this.nukeChanneling && time >= this.nukeChannelEnd) { this.nukeChanneling = false; this.player.chargeRatio = 0; }
    if (this.npcNukeChanneling && time >= this.npcNukeChannelEnd) this.npcNukeChanneling = false;

    // Standard nuke charge bar
    if (this.nukeChanneling) {
      const lockDur = this.nukeChannelEnd - this.nukeLockStartTime;
      this.player.chargeRatio = lockDur > 0 ? Math.min(1, (time - this.nukeLockStartTime) / lockDur) : 1;
    }

    // ── Fire per-frame ────────────────────────────────────────────
    if (this.playerIs('fire') || this.npcElement.id === 'fire') {
      this.fireKit.update(time, delta, this.playerIs('fire'), this.npcElement.id === 'fire');
    }
    this.skinsKit.update();

    // ── Fire Mastery progress tracking (accrues even before unlock) ──
    if (this.playerIs('fire')) {
      for (const t of this.enemies) {
        if (!t.active || this.fireMasteryTrackedEnemies.has(t)) continue;
        this.fireMasteryTrackedEnemies.add(t);
        t.on('damaged', (amount: number) => {
          if (amount <= 0) return;
          const now = this.time.now;
          this.fireBurstWindow.push({ time: now, dmg: amount });
          while (this.fireBurstWindow.length && now - this.fireBurstWindow[0].time > 3000) this.fireBurstWindow.shift();
          const sum = this.fireBurstWindow.reduce((s, e) => s + e.dmg, 0);
          if (sum >= 200) {
            PlayerData.addMasteryStat('fire', 'burstBursts', 1);
            this.fireBurstWindow = [];
          }
        });
        t.once('defeated', () => {
          if (this.fireKit.isFlameBodyActive() || this.fireKit.isEnhancedFlameBody()) {
            PlayerData.addMasteryStat('fire', 'flameBodyKills', 1);
          }
        });
      }
    }

    // ── Water Mastery progress tracking (accrues even before unlock) ──
    if (this.playerIs('water')) {
      for (const t of this.enemies) {
        if (!t.active || this.waterMasteryTrackedEnemies.has(t)) continue;
        this.waterMasteryTrackedEnemies.add(t);
        t.once('defeated', () => {
          const now = this.time.now;
          this.waterKillWindow.push(now);
          while (this.waterKillWindow.length && now - this.waterKillWindow[0] > 3000) this.waterKillWindow.shift();
          if (this.waterKillWindow.length >= 5) {
            PlayerData.addMasteryStat('water', 'killSprees', 1);
            this.waterKillWindow = [];
          }
        });
      }
    }


    // ── Venom (id `slime`) per-frame: owner-aware, so it runs for either side, or neither. ──
    this.slimeKit.update(time, delta);

    // ── Burning DOT (Flameshredder upgrade / Fire Mastery stoke) ──
    for (const t of this.enemies) {
      if (!t.active) continue;
      if (t.burningUntil > time) {
        const stoked = t.fireStokeBonus > 0;
        const auraColor = this.skinsKit.fireColor('player', stoked ? 0xcc1100 : 0xff4400);
        if (!t.burnAura) {
          t.burnAura = this.add.circle(t.x, t.y, 26, auraColor, 0.3).setDepth(7);
        } else {
          t.burnAura.setFillStyle(auraColor, 0.3);
        }
        t.burnAura.setPosition(t.x, t.y);
        t.burnTickAccum += delta;
        if (t.burnTickAccum >= 500) {
          t.burnTickAccum -= 500;
          t.takeDamage(Math.round(3 + t.fireStokeBonus), { fireDot: true }); this.spawnHitFlash(t.x, t.y, auraColor);
        }
      } else {
        t.burnTickAccum = 0;
        t.fireStokeBonus = 0;
        if (t.burnAura) { t.burnAura.destroy(); t.burnAura = null; }
      }
    }

    // ── Card — Regenerative: passive HP regen per second ─────────
    if (this.player.regenPerSecond > 0) {
      this.player.regenAccumMs += delta;
      const regenTick = 1000 / this.player.regenPerSecond;
      while (this.player.regenAccumMs >= regenTick) {
        this.player.regenAccumMs -= regenTick;
        this.player.heal(1);
      }
    }

    // ── Burning DOT on player (Mastered Flameshredder) ────────────
    if (this.playerBurningUntil > time) {
      if (!this.playerBurnAura) {
        this.playerBurnAura = this.add.circle(this.player.x, this.player.y, 26, 0xff4400, 0.3).setDepth(7);
      }
      this.playerBurnAura.setPosition(this.player.x, this.player.y);
      this.playerBurnTickAccum += delta;
      if (this.playerBurnTickAccum >= 500) {
        this.playerBurnTickAccum -= 500;
        this.player.applySelfDamage(3 + this.focusKit.burnStoke(true)); this.spawnHitFlash(this.player.x, this.player.y, 0xff4400);
      }
    } else {
      this.focusKit.burnStoke(false);
      this.playerBurnTickAccum = 0;
      if (this.playerBurnAura) { this.playerBurnAura.destroy(); this.playerBurnAura = null; }
    }

    // ── Alcohol intoxication bar (brown, below player) ───────────
    if (this.player.intoxicatedUntil > time) {
      const ratio = Math.min(1, (this.player.intoxicatedUntil - time) / 6000);
      const barW = 44;
      if (!this.playerIntoxicationBar) {
        this.playerIntoxicationBar = this.add.rectangle(0, 0, barW, 7, 0xc97a3a, 1).setDepth(9);
      }
      // anchor left edge fixed, shrink from right
      this.playerIntoxicationBar.setPosition(this.player.x - barW / 2 + (barW * ratio) / 2, this.player.y + 32);
      this.playerIntoxicationBar.setSize(barW * ratio, 7);
    } else {
      if (this.playerIntoxicationBar) { this.playerIntoxicationBar.destroy(); this.playerIntoxicationBar = null; }
    }

    // ── Geyser buff checks ────────────────────────────────────────
    // Water geysers: entry events + charge depletion handled by WaterKit.update()
    if (!this.playerIs('water')) {
      for (const g of this.geysers) {
        if (g.owner === 'player') {
          if (Phaser.Math.Distance.Between(g.x, g.y, this.player.x, this.player.y) <= g.radius) {
            this.playerGeyserBuffUntil = time + 2000;
          }
        } else {
          if (Phaser.Math.Distance.Between(g.x, g.y, this.npc.x, this.npc.y) <= g.radius) {
            this.npcGeyserBuffUntil = time + 2000;
          }
        }
      }
    }

    computeSpeedMults(this, time, delta);

    // ── Player movement ─────────────────────────────────────────
    const playerBody = this.player.body as Phaser.Physics.Arcade.Body;
    const kitDrive = this.isDodging ? null : this.kits.playerVelocity(this.player.speed * this.playerSpeedMult
      * this.gauntletSpeedMult * (this.isInvasion ? this.invasionKit.playerHazardSpeedMult(time) : 1));

    if (this.elementId === 'cloth' && !this.isDodging) {
      // Cloth walks on its scarf. WASD does nothing at all; ClothKit sets the velocity from the
      // hand's grip in its own update, which runs later this frame and therefore wins.
      playerBody.setVelocity(0, 0);
    } else if (this.playerIs('rubber') && this.rubberKit.isSlingActive() && !this.isDodging) {
      this.rubberKit.applySlingMovement(mouseX, mouseY);
    } else if (this.nukeChanneling &&
               !(this.playerIs('water') && this.waterKit.isDaggerCharging())) {
      // Standard nuke: fully locked
      playerBody.setVelocity(0, 0);
    } else if (this.justiceKit.isLocked('player') || this.justiceKit.isOnTrial(this.player)) {
      // Judgement Day and the Seraph are scenes. Whether you are holding the scales or
      // hanging in them, WASD is not part of it.
      playerBody.setVelocity(0, 0);
    } else if (this.dreamKit.isPlayerLocked()) {
      // Asleep on the floor or resting in the oasis — neither is a state you walk out of.
      playerBody.setVelocity(0, 0);
    } else if (time < this.fearPlayerYankUntil) {
      // Fear has the body (fleeing, frozen, lunging, down the hole) — keep its velocity, block WASD
    } else if (this.mythKit.ownsPlayerMovement() && !this.isDodging) {
      // Final Destiny: WASD is forward/back/strafe relative to where the first-person camera looks.
      const moveMult = this.playerSpeedMult * this.gauntletSpeedMult
        * (this.isInvasion ? this.invasionKit.playerHazardSpeedMult(time) : 1);
      const v = this.mythKit.playerVelocity(this.player.speed * moveMult);
      playerBody.setVelocity(v.vx, v.vy);
    } else if (kitDrive) {
      // A registered kit is driving the body (Snow's snowblower).
      playerBody.setVelocity(kitDrive.vx, kitDrive.vy);
    } else if (!this.isDodging) {
      let vx = 0;
      let vy = 0;
      if (this.aKey.isDown) vx -= this.player.speed;
      if (this.dKey.isDown) vx += this.player.speed;
      if (this.wKey.isDown) vy -= this.player.speed;
      if (this.sKey.isDown) vy += this.player.speed;

      if (vx !== 0 && vy !== 0) { vx *= 0.7071; vy *= 0.7071; }

      // Fate Mastery — Confusing curse: every direction key does the opposite.
      if (this.player.invertedControlsUntil > time) { vx = -vx; vy = -vy; }

      const moveMult = this.playerSpeedMult * this.gauntletSpeedMult
        * (this.isInvasion ? this.invasionKit.playerHazardSpeedMult(time) : 1);

      playerBody.setVelocity(vx * moveMult, vy * moveMult);
    }

    // ── Online PvP: relayed knockbacks, pulls and hard control ────
    // Runs after WASD so a shove the opponent's sim applied to their replica of us
    // actually moves us, instead of being erased by the next movement frame.
    if (this.isOnline && !this.isInvasion && !this.isDodging) {
      const nowWall = Date.now();
      const rooted = remainingMs(this.player.frozenUntil, nowWall, time) > 0
        || (this.player.magicChainBound && remainingMs(this.player.magicChainBoundEnd, nowWall, time) > 0);
      // A shove outranks a root: being dragged out of place is the whole point of a
      // pull, and it lasts a handful of frames either way.
      if (time < this.player.netShoveUntil) {
        playerBody.setVelocity(this.player.netShoveVx, this.player.netShoveVy);
      } else if (rooted) {
        playerBody.setVelocity(0, 0);
      }
    }

    // ── Frozen player ─────────────────────────────────────────────
    if (this.iceKit.getPlayerFrozenUntil() > time && !this.isDodging) {
      playerBody.setVelocity(0, 0);
    }

    // ── Sound: locked on stage for the Call of the Void solo ──
    if (this.playerIs('sound') && this.soundKit.isPerforming() && !this.isDodging) {
      playerBody.setVelocity(0, 0);
    }

    // ── Invasion co-op: downed, awaiting revive ────────────────────
    const invasionDowned = !!this.invasionCoopKit?.isPlayerDowned()
      || (this.isInvasion && this.invasionKit.isPlayerDowned());
    if (invasionDowned) {
      playerBody.setVelocity(0, 0);
    }

    // ── Invasion: the mansion's own props ────────────────────────
    // Runs before the element sees the keyboard, and consumes E's JustDown when
    // it claims the frame — otherwise reading the Study journal would also cast
    // your E ability into the bookshelves.
    const invasionProp = this.isInvasion && this.invasionKit
      ? this.invasionKit.handleInteractInput(this.eKey, delta)
      : false;
    // The journal and the telescope are full-screen: they also hold you still.
    if (this.isInvasion && this.invasionKit?.isOverlayOpen()) playerBody.setVelocity(0, 0);

    // Paint's Splotch canvas is a menu too (the kit owns its 5% guard).
    if (this.elementId === 'chalk' && this.chalkKit.holdsPlayerStill()) playerBody.setVelocity(0, 0);

    // ── Player abilities ─────────────────────────────────────────
    // Quantum: a fresh key press re-keys the player onto that slot's element *before* the
    // context is built and the keys are dispatched, so the kit that owns the ability is the
    // one that sees the press.
    if (this.playerLoadout && !invasionDowned && !invasionProp && !this.mythKit.ownsPlayerInput()) {
      this.quantumKit.routeInput({ e: this.eKey, r: this.rKey, f: this.fKey, q: this.qKey, x6: this.gKey }, pointer.isDown,
        pointer.rightButtonDown());
    }
    if (!invasionDowned && !invasionProp && !this.mythKit.ownsPlayerInput()) this.kits.routeInput(pointer);
    const playerCtx = this.buildPlayerContext(mouseX, mouseY);

    if (invasionDowned || invasionProp) {
      // Downed, or the frame's input belonged to a mansion prop.
    } else if (this.mythKit.ownsPlayerInput()) {
      // Myth Mastery: taken through a Wormhole. The keys and the mouse belong to the realm.
      this.mythKit.handleTrappedInput(pointer, mouseX, mouseY);
    } else if (this.elementId === 'fire') {
      this.fireKit.handleInput(time, delta, pointer, mouseX, mouseY);


    } else if (this.elementId === 'slime') {
      this.slimeKit.handleInput(time, pointer, mouseX, mouseY);

    } else if (this.elementId === 'water') {
      this.waterKit.handleInput(time, delta, pointer, mouseX, mouseY);

    } else if (this.elementId === 'life') {
      // The seed bar swallows the pointer before it becomes an attack.
      this.lifeKit.handleInput(pointer, mouseX, mouseY);

      // ── Click: Petal Shotgun (or Sakura Shots upgrade) ───────────
      if (pointer.isDown && !this.lifeKit.consumedPointer()) {
        this.lifeKit.doPetalShotgun(mouseX, mouseY);
      }

      // A slot bound to Reap is handled by LifeKit.handleInput above — the
      // normal ability there is displaced, so its cast must be skipped here.
      // ── E: plant the selected seed ───────────────────────────────
      if (this.masteryBindFor('e') !== 'reap' && Phaser.Input.Keyboard.JustDown(this.eKey)) {
        if (this.lifeKit.isPlantCooldownFree('player')) {
          // Mycology drops the cooldown; createPlant charges 15 HP instead.
          this.lifeKit.createPlant(mouseX, mouseY, 'player');
        } else {
          this.player.castAbility('plant', playerCtx);
        }
      }

      // ── R: Fertilize ─────────────────────────────────────────────
      if (this.masteryBindFor('r') !== 'reap' && Phaser.Input.Keyboard.JustDown(this.rKey)) {
        this.player.castAbility('grow', playerCtx);
      }

      // ── F: Vine Swing ────────────────────────────────────────────
      if (this.masteryBindFor('f') !== 'reap' && Phaser.Input.Keyboard.JustDown(this.fKey)) {
        this.player.castAbility('thorns', playerCtx);
      }

      // ── Q: Thrive! ───────────────────────────────────────────────
      if (this.masteryBindFor('q') !== 'reap' && Phaser.Input.Keyboard.JustDown(this.qKey)) {
        this.player.castAbility('thorn-drag', playerCtx);
      }

    } else if (this.elementId === 'fate') {
      this.fateKit.handleInput(time, pointer, mouseX, mouseY);
      if (Phaser.Input.Keyboard.JustDown(this.eKey)) this.fateKit.onEKey();
      if (Phaser.Input.Keyboard.JustDown(this.rKey)) this.fateKit.onRKey();

    } else if (this.elementId === 'air') {
      this.airKit.handleInput(time, pointer, mouseX, mouseY);

    } else if (this.elementId === 'sound') {
      this.soundKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'magnet') {
      this.magnetKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'metal') {
      this.metalKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'plasma') {
      this.plasmaKit.handleInput(time, delta, pointer, mouseX, mouseY);
    } else if (this.elementId === 'rubber') {
      this.rubberKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'magic') {
      this.mathKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'technology') {
      this.techKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'echo') {
      this.echoKit.handleInput(time, delta, pointer, mouseX, mouseY);
    } else if (this.elementId === 'subterfuge') {
      this.subterfugeKit.handleInput(time, delta, pointer);
    } else if (this.elementId === 'light') {
      this.lightKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'oil') {
      this.oilKit.handleInput(time, delta, pointer, mouseX, mouseY);
    } else if (this.elementId === 'ice') {
      this.iceKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'crystal') {
      this.crystalKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'growth') {
      this.growthKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'soul') {
      this.soulKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'hunt') {
      this.huntKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'justice') {
      this.justiceKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'dream') {
      this.dreamKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'clay') {
      this.clayKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'chalk') {
      this.chalkKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'magma') {
      this.magmaKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'illusion') {
      this.illusionKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'pressure') {
      this.pressureKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'astra') {
      this.astraKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'memory') {
      this.memoryKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'string') {
      this.stringKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'ink') {
      this.inkKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'ruin') {
      this.ruinKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'dune' || this.sandKit.ownsPlayerInput()) {
      // Also when a Sand NPC has dragged the player into a Final Trail: they are on a parkour
      // course and need Space to be a jump, whatever element they actually brought.
      this.sandKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'paper') {
      this.paperKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'death') {
      this.deathKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'cloth') {
      this.clothKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'marrow') {
      this.marrowKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'tempest') {
      this.tempestKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'myth') {
      this.mythKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'psychic') {
      this.psychicKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'radiation') {
      this.radiationKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'bind') {
      this.bindKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'conquest') {
      this.emotionKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.elementId === 'passion') {
      this.passionKit.handleInput(time, pointer, mouseX, mouseY);
    } else if (this.kits.has(this.elementId)) {
      this.kits.get(this.elementId)!.handleInput?.(time, pointer, mouseX, mouseY);
    }
    // Gold (id `fortune`) sits outside the chain for historical reasons; it early-returns itself.
    this.fortuneKit.handleInput(time, this.pointerFor('fortune'), mouseX, mouseY);
    this.pointerWasDown = pointer.isDown;
    this.rightPointerWasDown = pointer.rightButtonDown();
    // The auto-fire pulse masked a button that is really still down: put it back now that
    // `pointerWasDown` has recorded the gap, so the next frame reads as a fresh press.
    if (this.clickAutoFirePulsed) {
      this.clickAutoFirePulsed = false;
      pointer.isDown = true;
      pointer.buttons |= 1;
    }

    // ── Water world effects (rig, pools, springs, Splash downpour) ───
    if (this.playerIs('water') || this.npcElement.id === 'water') {
      this.waterKit.update(time, delta);
    }

    // ── Shared puddle ticks + expiry ──────────────────────────────
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const p = this.puddles[i];
      if (time > p.expiresAt) {
        p.sprite.destroy();
        this.puddles.splice(i, 1);
        continue;
      }
      if (p.kind === 'stalagmite') {
        // Stalagmite: check for own water click projectile passing through
        for (const go of (this.projectiles.getChildren() as Projectile[])) {
          if (!go.active) continue;
          const projIsOwn = p.owner === 'player' ? go.isFromPlayer : !go.isFromPlayer;
          if (!projIsOwn || go.texture.key !== 'proj-water') continue;
          if (Phaser.Math.Distance.Between(go.x, go.y, p.x, p.y) <= p.radius * 0.6) {
            const pb2 = go.body as Phaser.Physics.Arcade.Body;
            const vx2 = pb2.velocity.x, vy2 = pb2.velocity.y;
            const vlen = Math.hypot(vx2, vy2) || 1;
            go.setActive(false).setVisible(false);
            pb2.stop();
            const launchDmg = p.lavaFinal ? 11 : 7;
            const projTex = p.lavaFinal ? 'perk-stalagmite-lava' : 'perk-stalagmite';
            const lProj = new Projectile(this, p.x, p.y, projTex, launchDmg, p.owner === 'player');
            this.projectiles.add(lProj);
            lProj.launch((vx2 / vlen) * 500, (vy2 / vlen) * 500);
            p.sprite.destroy();
            this.puddles.splice(i, 1);
            this.showFloatingText(p.x, p.y - 20, '⛰️ LAUNCH!', p.lavaFinal ? '#ff6600' : '#55ddff');
            break;
          }
        }
        continue; // skip normal slow/DoT
      }
      const _puddleTargets = (p.owner === 'player' ? this.reachableEnemies : this.player.bodies())
        .filter(t => t.active && t.hp > 0 && Phaser.Math.Distance.Between(p.x, p.y, t.x, t.y) <= p.radius);
      if (_puddleTargets.length > 0) {
        p.tickAccum += delta;
        if (p.tickAccum >= 250) {
          p.tickAccum -= 250;
          const dmg = p.kind === 'poison' ? 4 : p.kind === 'toxic' ? 4 : 2;
          const flashColor = p.kind === 'poison' ? 0x66cc22 : p.kind === 'toxic' ? 0x33cc22 : 0x0099ff;
          this.waterKit.notifyAoe(p.x, p.y, p.radius, dmg, p.owner);
          for (const target of _puddleTargets) {
            target.takeDamage(dmg, { source: p, sourceX: p.x, sourceY: p.y, dot: true }); this.spawnHitFlash(target.x, target.y, flashColor);
          }
        }
      }
      // NPC heals double when standing in its own puddles (skip for toxic — owned by npc, don't self-heal)
      if (p.owner === 'npc' && p.kind !== 'toxic' && Phaser.Math.Distance.Between(p.x, p.y, this.npc.x, this.npc.y) <= p.radius) {
        this.npc.heal(4 * delta / 250);
      }
    }

    // ── Geyser expiry ─────────────────────────────────────────────
    for (let i = this.geysers.length - 1; i >= 0; i--) {
      if (time > this.geysers[i].expiresAt) {
        this.geysers[i].sprite.destroy();
        this.geysers.splice(i, 1);
      }
    }

    // ── Life plants (LifeKit owns all plant state and rendering) ──
    this.lifeKit.update(time, delta);

    const allActiveProj = this.projectiles.getChildren() as Projectile[];

    // Heal projectiles: heal the friendly caster on contact
    for (const go of allActiveProj) {
      const proj = go as Projectile;
      if (!proj.active || !proj.isHeal) continue;
      const target = proj.isFromPlayer ? this.player : this.npc;
      if (Phaser.Math.Distance.Between(proj.x, proj.y, target.x, target.y) <= 25) {
        target.heal(10);
        this.showFloatingText(target.x, target.y - 20, '+10 🍄', '#aaffaa');
        (proj.body as Phaser.Physics.Arcade.Body).stop();
        proj.setActive(false).setVisible(false);
      }
    }

    // ── Lingering Air Beams ───────────────────────────────────────

    // ── Pain Rain drops ───────────────────────────────────────────
    for (let i = this.painRainShadows.length - 1; i >= 0; i--) {
      const s = this.painRainShadows[i];
      if (!s.fired && time >= s.fireAt) {
        s.fired = true;
        s.sprite.destroy();
        this.waterKit.rainImpact(s.x, s.y, s.hitRadius * 0.5, s.owner);

        if (s.owner === 'player') {
          // Water Mastery — Downpour: snapshot who this drop could kill, then count who died to it.
          const inBlast = this.playerIs('water')
            ? this.reachableEnemies.filter((t) => t.active && t.hp > 0
                && Phaser.Math.Distance.Between(s.x, s.y, t.x, t.y) <= s.hitRadius)
            : [];
          this.damagePlayerTargets(s.x, s.y, s.hitRadius, s.damage, s.color);
          const rainKills = inBlast.filter((t) => t.hp <= 0).length;
          if (rainKills > 0) PlayerData.addMasteryStat('water', 'painRainKills', rainKills);
          // Squall Splashes upgrade: 25% chance to leave a tidal puddle on impact
          if (this.hasUpgrade('q') && Math.random() < 0.25) {
            this.waterKit.spawnSquallPool(s.x, s.y);
          }
        } else {
          if (Phaser.Math.Distance.Between(s.x, s.y, this.player.x, this.player.y) <= s.hitRadius) {
            this.player.takeDamage(s.damage);
            this.spawnHitFlash(this.player.x, this.player.y, s.color);
          }
        }
      }
      if (s.fired) this.painRainShadows.splice(i, 1);
    }


    // ── Dodge (Space) ────────────────────────────────────────────
    // Sand has no dodge: Space is its vertical jump, and SandKit reads the key itself. Gated
    // here rather than inside the kit so one press can never be both a hop and a roll. The same
    // applies to anyone Sand has pulled onto a Final Trail course, whatever element they are.
    if (!this.playerIs('dune') && !this.sandKit.isTrailActive()
      // Psychic's Queen has no legs — she only moves the way a queen moves.
      && !this.psychicKit.suppressesDodge()
      // Sound's Big Finish: Space speeds the solo up instead.
      && !this.soundKit.suppressesDodge()
      // Subterfuge's Hijack: Space is the car door while you are in a ride or beside one.
      && !this.subterfugeKit.claimsSpace()
      // Ice: Space drops you off a piton.
      && !this.iceKit.claimsSpace()
      // Alkaline: Space swaps forms.
      && !this.kits.claimsSpace()
      && !(this.reality?.kind === 'trials' && this.realityDungeonKit?.claimsSpace())
      && Phaser.Input.Keyboard.JustDown(this.spaceKey)
      // Clay's Slipstream (F+) banks dashes: a stored charge is the gate rather than the cooldown.
      && ((this.playerIs('clay') && this.hasUpgrade('f')) ? this.clayKit.hasSlipstreamCharge('player') : !this.dodgeOnCooldown)
      && !this.isDodging && !this.clayKit.isLeaping('player') && !this.nukeChanneling && !this.cardSluggishDisableDodge && !this.kits.playerControlLost() && time >= this.player.highGravityUntil
      && time >= this.player.mobilityBlockedUntil) {
      let dx = (this.dKey.isDown ? 1 : 0) - (this.aKey.isDown ? 1 : 0);
      let dy = (this.sKey.isDown ? 1 : 0) - (this.wKey.isDown ? 1 : 0);
      if (dx === 0 && dy === 0) {
        const angle = Phaser.Math.Angle.Between(this.player.x, this.player.y, mouseX, mouseY);
        dx = Math.cos(angle);
        dy = Math.sin(angle);
      } else {
        const len = Math.sqrt(dx * dx + dy * dy);
        dx /= len;
        dy /= len;
      }
      this.executeDodge(dx, dy, this.clayKit.consumeSlipstreamCharge('player'));
    }

    // ── Echo Q+ Hypersense: auto-dodge incoming attacks during the 4s reveal ──
    if (this.playerIs('echo') && this.echoKit.isHypersenseActive() && !this.isDodging
        && !this.nukeChanneling && !this.cardSluggishDisableDodge && !this.kits.playerControlLost()
        && time >= this.echoHypersenseNextDodgeAt) {
      const threat = this.findHypersenseThreat();
      if (threat) {
        this.executeDodge(threat.dx, threat.dy, true);
        this.echoHypersenseNextDodgeAt = time + 350;
        PlayerData.addMasteryStat('echo', 'hypersenseDodges', 1);
      }
    }

    // ── NPC AI ───────────────────────────────────────────────────
    const aiState = buildNpcAiState(this, time);

    // ── World Shift steering ──────────────────────────────────────
    // The map is allowed to override where the bot walks (a campfire it is about
    // to die without, a potion worth crossing for) and to tell it which side of
    // a lava river it belongs on. Written here, one line before the decision, so
    // it is always this frame's answer.
    if (this.secretMapKit.mapId) {
      aiState.mapSeekPoint = this.secretMapKit.seekPointFor(this.npc) ?? this.islesKit?.npcSeekPoint() ?? null;
      const band = this.secretMapKit.avoidBand();
      if (band) {
        aiState.mapAvoidBandX = band.x;
        aiState.mapAvoidBandHalfWidth = band.halfWidth;
        aiState.mapCrossBand = this.secretMapKit.shouldCrossBand(this.npc, this.player);
      }
    }
    // The Graveyard is a three-way fight; the bot is allowed to turn on whatever
    // climbed out of the ground and is currently biting it.
    // Illusion's Guise outranks both: a bot fooled by the clone is the ability working.
    // Radiation's Test Dummy is the same trick: bots switch to beating on the dummy.
    const npcTarget = this.illusionKit.npcDecoyTarget()
      ?? this.radiationKit.npcDecoyTarget()
      ?? this.secretMapKit.aiTargetOverride(this.npc, this.player) ?? this.player;

    const npcPreDashX = this.npc.x;
    const npcPreDashY = this.npc.y;
    const npcCastId = this.isOnline
      ? (this.isInvasion ? (this.invasionCoopKit?.consumeNpcCast() ?? null) : (this.onlineKit?.consumeNpcCast() ?? null))
      // The boss never runs the NPC state machine — DisgracedKingKit drives its
      // body and every attack it makes.
      // The practice range is the other body that never decides for itself: the
      // player drives it, and `O` is the only thing that hands it back its kit.
      : (this.isInvasion || this.isBossFight || !!this.worldBossId || this.isles?.kind === 'voyage' || this.reality?.kind === 'boss' || (this.reality?.kind === 'trials' && this.realityDungeonKit?.npcDormant() === true) || (this.dummyPractice && !this.dummyAttacksOn) || this.hub?.mode === 'mine') ? null : (this.npc as NpcOpponent).doAI(
        npcTarget,
        (tx: number, ty: number) => this.buildNpcContext(tx, ty),
        time,
        aiState,
      );
    this.npcCastId = npcCastId;

    // ── Invasion mode update ──────────────────────────────────────
    if (this.isInvasion) {
      if (this.isOnline) this.invasionCoopKit?.update(time, delta);
      else this.invasionKit.update(time, delta);
    }

    // ── Duo: the second opponent takes its turn ───────────────────
    // Immediately after the front bot's, and inside its own borrowed slot —
    // see DuoKit for why the slot is borrowed rather than widened.
    if (this.duoKit.isActive) {
      this.duoKit.update(time, delta);
      this.duoKit.clampToArena();
      this.duoKit.drawNameplate();
    }

    // ── World Shift: the arena's own rules ────────────────────────
    this.secretMapKit.update(time, delta);


    // Light kit update (after npcCastId is known).
    // A Supernova borrowed by Subterfuge keeps the kit awake with no Light in the match.
    if (this.playerIs('light') || this.npcElement.id === 'light' || this.lightKit.hasActiveNova()) {
      this.lightKit.update(time, delta, this.playerIs('light'), this.npcElement.id === 'light');
    }

    // React to NPC casts that need ArenaScene state
    this.fireKit.handleNpcCastId(npcCastId, time);
    this.waterKit.handleNpcCastId(npcCastId, time);
    this.lifeKit.handleNpcCastId(npcCastId);
    this.airKit.handleNpcCastId(npcCastId);
    this.oilKit.handleNpcCastId(npcCastId);
    // ── Ice per-frame ─────────────────────────────────────────────
    if (this.playerIs('ice') || this.npcElement.id === 'ice') {
      this.iceKit.update(time, delta, this.playerIs('ice'), this.npcElement.id === 'ice');
    }

    // ── Frozen NPC override (ice element) ────────────────────────
    if (this.npc.frozenUntil > time) {
      (this.npc.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    }
    // ── Magic thorn bind / prison (player cast) ──────────────────
    if (this.npc.magicChainBound && time < this.npc.magicChainBoundEnd) {
      (this.npc.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    }
    // ── Earth stun override ───────────────────────────────────────
    if (this.npc.earthStunnedUntil > time) {
      (this.npc.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    }

    // ── Practice range ────────────────────────────────────────────
    // After the AI block, so the velocity written here is the last word even
    // once the target's abilities have been switched back on.
    if (this.dummyPractice) this.updateDummyPractice(time, delta);
    if (this.hub) this.hubKit.update(time, delta);

    // ── Generic toxic DOT (Death / Life kits) ──────────────
    for (const t of this.enemies) {
      if (!t.active) continue;
      if (t.toxicUntil > time) {
        if (!t.toxicAura) {
          t.toxicAura = this.add.circle(t.x, t.y, 26, 0x88bb22, 0.3).setDepth(7);
        }
        t.toxicAura.setPosition(t.x, t.y);
        t.toxicTickAccum += delta;
        if (t.toxicTickAccum >= 1000) {
          t.toxicTickAccum -= 1000;
          t.takeDamage(Math.round(t.toxicDps), { dot: true }); this.spawnHitFlash(t.x, t.y, 0x88bb22);
        }
      } else {
        t.toxicTickAccum = 0;
        if (t.toxicAura) { t.toxicAura.destroy(); t.toxicAura = null; }
      }
    }
    if (this.playerToxicUntil > time) {
      if (!this.playerToxicAura) {
        this.playerToxicAura = this.add.circle(this.player.x, this.player.y, 26, 0x88bb22, 0.3).setDepth(7);
      }
      this.playerToxicAura.setPosition(this.player.x, this.player.y);
      this.playerToxicTickAccum += delta;
      if (this.playerToxicTickAccum >= 1000) {
        this.playerToxicTickAccum -= 1000;
        this.player.applySelfDamage(this.playerToxicDps); this.spawnHitFlash(this.player.x, this.player.y, 0x88bb22);
      }
    } else {
      this.playerToxicTickAccum = 0;
      if (this.playerToxicAura) { this.playerToxicAura.destroy(); this.playerToxicAura = null; }
    }

    // ── Crystal per-frame ─────────────────────────────────────────
    this.crystalKit.update(time, delta, mouseX, mouseY);

    // ── Soul per-frame ─────────────────────────────────────────────
    if (this.playerIs('soul') || this.npcElement.id === 'soul') {
      this.soulKit.update(time, delta);
    }

    // ── Hunt per-frame ───────────────────────────────────────────
    if (this.playerIs('hunt') || this.npcElement.id === 'hunt') {
      this.huntKit.update(time, delta);
      // Rage perk: a meter above the HP bar that fills while you stand in the tracks.
      if (this.hasPerk('player', 'rage')) {
        if (!this.playerHuntRageBar) {
          this.playerHuntRageBar = this.add.rectangle(this.player.x, this.player.y - 44, 52, 4, 0xcc2233, 1).setDepth(20).setOrigin(0.5);
        }
        const barW = Math.max(0, (this.playerHuntRage / 100) * 52);
        this.playerHuntRageBar.setPosition(this.player.x - 26 + barW / 2, this.player.y - 44);
        this.playerHuntRageBar.setSize(barW, 4);
        this.playerHuntRageBar.setVisible(true);
      } else if (this.playerHuntRageBar) {
        this.playerHuntRageBar.setVisible(false);
      }
    }

    // ── Bleeding auras (Amber mutation, husk statuses) ───────────
    for (const t of this.enemies) {
      if (!t.active || !t.bleeding) continue;
      if (time > t.bleedingUntil) {
        t.bleeding = false;
        if (t.bleedVisual) { t.bleedVisual.destroy(); t.bleedVisual = null; }
      } else if (t.bleedVisual) {
        t.bleedVisual.setPosition(t.x, t.y);
      }
    }
    if (this.playerBleeding) {
      if (time > this.playerBleedingUntil) {
        this.playerBleeding = false;
        if (this.playerBleedAura) { this.playerBleedAura.destroy(); this.playerBleedAura = null; }
      } else if (this.playerBleedAura) {
        this.playerBleedAura.setPosition(this.player.x, this.player.y);
      }
    }

    // ── Registered kits per-frame (each idles itself when nobody is playing it) ──
    this.kits.updateAll(time, delta);

    // ── Mutation capstones ───────────────────────────────────────
    this.mutationKit.update(time, delta);

    // ── Item effects per-frame ────────────────────────────────────
    this.itemsKit?.update(delta);
    this.charmsKit?.update(delta);
    this.npcCharmsKit?.update(delta);
    this.focusKit.update(delta);

    // The opponent's half of the same pull. Split from the player's because the
    // two multipliers are consumed at different points in the frame.
    if (this.secretMapKit.mapId) this.npcSpeedMult *= this.secretMapKit.speedMultFor(this.npc);
    if (this.isles && this.islesKit) this.npcSpeedMult *= this.islesKit.getNpcSpeedMult();

    // ── Post-AI NPC velocity multiplier ──────────────────────────
    if (this.npcNukeChanneling) {
      (this.npc.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    } else if (this.npcSpeedMult !== 1) {
      const nb = this.npc.body as Phaser.Physics.Arcade.Body;
      nb.velocity.x *= this.npcSpeedMult;
      nb.velocity.y *= this.npcSpeedMult;
    }

    // ── Sound per-frame ──────────────────────────────────────────
    if (this.playerIs('sound') || this.npcElement.id === 'sound') {
      this.soundKit.update(time, delta, this.playerIs('sound'), this.npcElement.id === 'sound');
    }

    // ── Magnet per-frame ──────────────────────────────────────────
    if (this.playerIs('magnet') || this.npcElement.id === 'magnet') {
      this.magnetKit.update(time, delta, this.playerIs('magnet'), this.npcElement.id === 'magnet');
    }

    // ── Metal per-frame ───────────────────────────────────────────
    if (this.playerIs('metal') || this.npcElement.id === 'metal') {
      this.metalKit.update(time, delta);
    }

    // ── Plasma per-frame ─────────────────────────────────────────
    if (this.playerIs('plasma') || this.npcElement.id === 'plasma') {
      this.plasmaKit.update(time, delta);
    }

    // ── Justice per-frame ────────────────────────────────────────
    if (this.playerIs('justice') || this.npcElement.id === 'justice') {
      this.justiceKit.update(time, delta);
    }

    // ── Dream per-frame ──────────────────────────────────────────
    if (this.playerIs('dream') || this.npcElement.id === 'dream') {
      this.dreamKit.update(time, delta);
    }
    // Clay's shards and creatures likewise; the kit early-outs itself.
    this.clayKit.update(time, delta);
    if (this.playerIs('chalk') || this.npcElement.id === 'chalk') {
      this.chalkKit.update(time, delta);
    }
    if (this.playerIs('magma') || this.npcElement.id === 'magma') {
      this.magmaKit.update(time, delta);
    }
    // Unconditional: a fold outlives the Illusion fighter that applied it, so the kit has to
    // keep ticking long enough to hand a victim's own body back. It early-outs on its own.
    this.illusionKit.update(time, delta);
    // Unconditional: a grounding, a PainLock or a vent outlives the Pressure fighter that made it,
    // and the kit early-outs on its own when there is nothing left.
    this.pressureKit.update(time, delta);
    // Unconditional, for the same reason: an excited wall, a flung body or the finale outlives the
    // Astra fighter that made it.
    this.astraKit.update(time, delta);
    this.memoryKit.update(time, delta);
    // Unconditional, for the same reason: strings, spiders, a puppet or a tomb outlive the fighter
    // that made them for a frame, and the victim's own machine moves its body against the other's.
    this.stringKit.update(time, delta);
    // Unconditional, for the same reason: a peel, a flattening or an open Foux World outlives
    // the Ink fighter that made it.
    this.inkKit.update(time, delta);
    if (this.playerIs('ruin') || this.npcElement.id === 'ruin') {
      this.ruinKit.update(time, delta);
    }
    // Also while a Final Trail is up: the race outlives a stance swap, and the rival it dragged
    // in may not be a Sand fighter at all.
    if (this.playerIs('dune') || this.npcElement.id === 'dune' || this.sandKit.isTrailActive()) {
      this.sandKit.update(time, delta);
    }
    // Unconditional: a rider glued to a paper plane and the Journal's multipliers both outlive
    // being Paper, and this loop is the only thing that hands either back. It early-outs itself.
    this.paperKit.update(time, delta);
    // Unconditional for the same reason Paper is: a stun the kit is holding, a brand's
    // damage mirror and a running Deal all outlive being Death. It early-outs itself.
    this.deathKit.update(time, delta);
    this.fortuneKit.update(time, delta);
    this.clothKit.update(time, delta);
    this.marrowKit.update(time, delta);
    // After the movement pass on purpose: the kit's shoves, rolls and grapples are the last
    // word on a body's velocity, and the bot's own steering has already run.
    this.tempestKit.update(time, delta);
    // Myth, after movement for the same reason: its dash, its stuns and the beast's drag are
    // the last word on a body's velocity. Unconditional — maces, clouds and a loose beast all
    // outlive being Myth. It early-outs itself.
    this.mythKit.update(time, delta);
    // Unconditional for the same reason Paper and Death are: a queue of borrowed casts, a
    // coma and a stress pool all outlive the psychic that started them, and this loop is the
    // only thing that hands any of them back. It early-outs itself.
    this.psychicKit.update(time, delta);
    // Unconditional for the same reason Psychic is: a dose, a swollen hitbox, a permanent tithe
    // and a queue of puddles all outlive the fighter that started them, and this loop is the
    // only thing that hands any of them back. Both early-out themselves.
    this.radiationKit.update(time, delta);
    this.bindKit.update(time, delta);
    // Unconditional: soldiers, arrows and a Depressed status outlive a Quantum swap. It early-outs itself.
    this.emotionKit.update(time, delta);
    if (this.playerIs('passion') || this.npcElement.id === 'passion') {
      this.passionKit.update(time, delta);
    }

    // ── Growth per-frame ──────────────────────────────────────────
    if (this.playerIs('growth') || this.npcElement.id === 'growth') {
      this.growthKit.update(time, delta);
    }

    // ── Rubber per-frame ─────────────────────────────────────────
    if (this.playerIs('rubber') || this.npcElement.id === 'rubber') {
      this.rubberKit.update(time, delta);
    }

    // Unconditional: a pillar in flight, a fuse, an exam or a stolen 42 outlives (or never had) a
    // Math fighter, and the kit early-outs on its own when there is nothing left.
    this.mathKit.update(time, delta);

    // ── Technology per-frame ──────────────────────────────────────
    if (this.playerIs('technology') || this.npcElement.id === 'technology') {
      this.techKit.update(time, delta);
    }

    // ── Echo per-frame ────────────────────────────────────────────
    if (this.playerIs('echo') || this.npcElement.id === 'echo') {
      this.echoKit.update(time, delta,
        this.playerIs('echo'),
        this.npcElement.id === 'echo');
    }

    // ── Subterfuge per-frame ──────────────────────────────────────
    if (this.playerIs('subterfuge') || this.npcElement.id === 'subterfuge') {
      this.subterfugeKit.update(time, delta);
    }

    // ── Quantum per-frame ─────────────────────────────────────────
    // Unconditional: the kit early-outs when neither side is Quantum, and when one is it
    // owns the instability decay, the bond readout, and the dormant half's tick.
    this.quantumKit.update(time, delta);

    // ── Oil per-frame ─────────────────────────────────────────────
    if (this.playerIs('oil') || this.npcElement.id === 'oil') {
      this.oilKit.update(time, delta,
        this.playerIs('oil'),
        this.npcElement.id === 'oil',
        mouseX, mouseY);
      // Online: opponent is oil — run their replayed Turret against our local player.
      if (this.npcElement.id === 'oil') this.oilKit.updateNpcTurret(time, delta);
    }

    // ── Fate per-frame ───────────────────────────────────────────
    if (this.playerIs('fate') || this.npcElement.id === 'fate') {
      this.fateKit.update(time, delta,
        this.playerIs('fate'),
        this.npcElement.id === 'fate');
    }

    // Air's lunge, Knock's shove and the Tornado Blade all drive bodies, so the kit has to run
    // after NPC AI and husk movement have written their velocities for this frame.
    if (this.playerIs('air') || this.npcElement.id === 'air') this.airKit.update(time, delta);

    // ── Puddle slow (post-AI) ─────────────────────────────────────
    if (this.puddles.length > 0) {
      const playerInPuddle = !this.player.levitating && this.puddles.some(
        (p) => p.kind !== 'stalagmite' && p.owner === 'npc' && Phaser.Math.Distance.Between(p.x, p.y, this.player.x, this.player.y) <= p.radius,
      );
      if (playerInPuddle) {
        const pb = this.player.body as Phaser.Physics.Arcade.Body;
        pb.velocity.x *= 0.5;
        pb.velocity.y *= 0.5;
      }

      const npcInPuddle = !this.npc.levitating && this.puddles.some(
        (p) => p.kind !== 'stalagmite' && p.owner === 'player' && Phaser.Math.Distance.Between(p.x, p.y, this.npc.x, this.npc.y) <= p.radius,
      );
      if (npcInPuddle) {
        const nb = this.npc.body as Phaser.Physics.Arcade.Body;
        nb.velocity.x *= 0.5;
        nb.velocity.y *= 0.5;
      }
    }

    // ── Clean up projectiles ──────────────────────────────────────
    // Chaos Realm gets first refusal: anything it bounces back inside the arena
    // is still in play when the cull below looks at it. The Ricochet Glyph has the
    // same claim, which is why the artifact kit ticks here rather than down with the
    // item kit — a bounced shot has to be turned around before the cull sees it.
    this.artifactsKit?.update(delta);
    this.secretMapKit.reflectProjectiles();
    const wb = this.physics.world.bounds;
    const allProj = this.projectiles.getChildren().slice() as Projectile[];
    for (const p of allProj) {
      if (!p.active) {
        p.destroy(); continue;
      }
      if (p.x < wb.left - 60 || p.x > wb.right + 60 || p.y < wb.top - 60 || p.y > wb.bottom + 60) {
        p.destroy();
      }
    }

    // ── Clamp all enemies to arena bounds ────────────────────────
    {
      const wb = this.physics.world.bounds;
      // Duo's partner and the Graveyard's risen are clamped by their own kits;
      // this is still the slot body's clamp.
      const allEnemies: Fighter[] = [this.npc];
      for (const e of allEnemies) {
        if (!e.active) continue;
        let clamped = false;
        if (e.x < wb.x) { e.x = wb.x; clamped = true; }
        else if (e.x > wb.right) { e.x = wb.right; clamped = true; }
        if (e.y < wb.y) { e.y = wb.y; clamped = true; }
        else if (e.y > wb.bottom) { e.y = wb.bottom; clamped = true; }
        if (clamped) {
          const b = e.body as Phaser.Physics.Arcade.Body;
          b.reset(e.x, e.y);
        }
      }
    }

    // Campaign shop items with a per-second cost (Hot Sauce and friends).
    this.itemsKit?.update(delta);

    updateArenaHud(this, time, delta);

    // ── Disgraced King ────────────────────────────────────────────────
    // Runs last on purpose: the boss body has `moves = false` and is placed by
    // the kit, so anything that dragged or shoved it earlier this frame (a
    // grapple, a pull) is corrected before the frame is drawn.
    if (this.isBossFight) this.bossKit?.update(time, delta);
    if (this.worldBossId) this.worldBossKit?.update(time, delta);
    // Reality runs last for the boss-kit reason: its bodies are placed by the
    // kit, so anything that dragged them earlier in the frame is corrected
    // before draw.
    if (this.reality?.kind === 'trials') this.realityDungeonKit?.update(time, delta);
    if (this.reality?.kind === 'boss') this.realityBossKit?.update(time, delta);
    if (!this.gameEnded) {
      this.formatKit?.update(time, delta);
      this.gimmickKit?.update(time, delta);
      if (this.isles) this.islesKit?.update(time, delta);
      if (this.legends) this.legendsKit?.update(time, delta);
    }
  }

  /**
   * Full on-hit pipeline for a player projectile striking an enemy — the 1v1
   * npc or an invasion husk. Blocks that only make sense against the real npc
   * (mutation gates, kit mechanics that internally target `arena.npc`) are
   * gated on `isNpc` and preserve their exact 1v1 behaviour; everything else
   * applies to whichever Fighter was actually hit.
   */
  applyProjectileToEnemy(proj: Projectile, target: Fighter): void {
    const isNpc = target === this.npc || (target instanceof BodySection && target.owner === this.npc);
    if (proj.isHeal) return; // heal projectiles don't damage the enemy
    if (proj.hitOverride?.(target)) return;
    // Kill credit — see Fighter.lastDamageOwner. Stamped before any of the
    // on-hit riders below, so a shot that kills through a status still counts.
    target.lastDamageOwner = 'player';
    // Pressure Dagger: pierce through all defenses and enemies; kit owns lifetime
    if (proj.texture.key === 'proj-pressure-dagger' && proj.isFromPlayer) {
      this.waterKit.onDaggerHitNpc(proj, target);
      return; // proj NOT deactivated — kit deactivates on out-of-bounds
    }
    // Diamond Shard (crystal kite) that rebounded off a moving mirror: pierces enemies
    if (proj.texture.key === 'proj-crystal-kite' && (proj as any).kitePierce) {
      this.crystalKit.onKiteHitEnemy(proj, target);
      return; // proj NOT deactivated — keeps flying through
    }
    // Crystal Mastery: a normal (non-pierced) shard landing while bounced 2+ times
    if (proj.texture.key === 'proj-crystal-kite' && proj.isFromPlayer) {
      this.crystalKit.recordDoubleBounceHit(proj);
    }
    // Fighter.dodgeChance roll (NPC side — e.g. Fate R+ Oozing Luck)
    if (target.rollDodge()) {
      this.spawnDamageNumber(target.x, target.y - 34, -1); // DODGED
      proj.setActive(false).setVisible(false);
      (proj.body as Phaser.Physics.Arcade.Body).stop();
      return;
    }
    // Illusion Click+ (Immersion Breaker): a Crack Shot goes through a body rather than
    // stopping in it. The kit owns the whole hit, because its per-shot memory is the only
    // thing stopping one bullet from billing the same target on every frame it overlaps them.
    // Deliberately below the dodge roll — a pierce is not an answer to evasion.
    if (proj.texture.key === 'proj-illusion-crack' && this.illusionKit.onCrackShotHit(proj, target)) {
      return; // proj NOT deactivated — the kit's wall sweep still owns its end
    }
    // Ruin Click+: a shot that flew through a ruin crystal moves health into the weak pool
    // instead of dealing damage, so it never reaches the ordinary pipeline below. Deliberately
    // under every immunity and the dodge roll — rust is a different kind of hit, not a bypass.
    if (proj.ruinRusted && this.ruinKit.applyRustedHit(proj, target)) return;
    // Apply attacker's crit context before damage
    target.setIncomingCritContext(this.player.critChance, this.player.critMult);
    let _npcDmg = Math.round(proj.damage * this.player.cardOutgoingDamageMult);
    // Paint's Still Life F+: a shot landing on a painted-red part of the target hits harder.
    if (target.paintZoneMult) _npcDmg = Math.round(_npcDmg * target.paintZoneMult(proj.x, proj.y));
    // Fireball: Blaze's bonus on burning targets, and the Flameshredder (Click+) burn — molten
    // fire instead when the shot is a Blaze fireball.
    if (proj.texture.key === 'proj-fire') _npcDmg = this.fireKit.onFireballHit(proj, target, _npcDmg, this.hasUpgrade('click'));
    target.takeDamage(_npcDmg);
    if (this.playerIs('water')) this.waterKit.noteDamageDealtByPlayer(_npcDmg);
    if (this.playerIs('life')) this.lifeKit.onPlayerProjectileHit(proj, target, _npcDmg);
    this.spawnHitFlash(proj.x, proj.y, 0xff6600);
    // Water-cut hit: the splash, and Click+'s splash damage around the target
    if (proj.texture.key === 'proj-water' && proj.isFromPlayer && this.playerIs('water')) {
      this.waterKit.onWaterCutHit(target, 'player', proj);
    }
    // Ice spike: frost stacks + unfreeze bonus
    if (proj.texture.key === 'proj-ice') {
      this.iceKit.onIceSpikeHitEnemy(target, this.time.now, proj);
    }
    // Fate card ledger: book this hit against the card that fired the projectile,
    // so the Fate Mastery "Big Hand" requirement sees a card's full damage.
    if ((proj as any).fateLedgerId) {
      this.fateKit.creditCardDamage((proj as any).fateLedgerId, _npcDmg);
    }
    // Fate Infect: applies the poison DOT on top of the direct hit above
    if ((proj as any).fateInfectDps) {
      this.fateKit.applyPoison(target, (proj as any).fateInfectDps, this.time.now, (proj as any).fateInfectDurMs ?? 3000, (proj as any).fateLedgerId ?? 0);
    }
    // R+ Powerful Parry: fire DOT on NPC from rubber-reflected projectile
    // (kit-internal to the npc; reflected projectiles only exist in 1v1)
    const rubberParryFireDot = (proj as any).rubberParryFireDot as number | undefined;
    if (isNpc && rubberParryFireDot && this.playerIs('rubber')) {
      this.rubberKit.applyNpcFireDot(rubberParryFireDot);
    }
    // Demon perk dagger: pierce up to 2 additional enemies before being destroyed
    if (typeof (proj as any).demonPierceLeft === 'number' && (proj as any).demonPierceLeft > 0) {
      (proj as any).demonPierceLeft--;
      return;
    }
    // Venom: a Shed Skin dart lays toxin; an Inject shot lays toxin, its poison and a puddle.
    if (proj.texture.key === 'proj-acid-whip') {
      this.slimeKit.onWhipHit(target, proj);
    }
    if (proj.texture.key === 'proj-venom-blob') {
      this.slimeKit.onInjectHit(target, proj);
    }
    proj.setActive(false).setVisible(false);
    (proj.body as Phaser.Physics.Arcade.Body).stop();
  }

  private reachableCache: Fighter[] = [];
  private reachableFrame = -1;
  private reachableSource: Fighter[] | null = null;
  private reachableLen = -1;

  /**
   * The enemies the local player can actually touch. Everywhere but invasion that is simply
   * `enemies`. In invasion, a husk in another room shares our screen coordinates but is out of
   * sight and out of play — every kit and AoE reads this list (kit adapters' `enemies`), so an
   * aura or a blast can't reach through the wall into a room a co-op partner is fighting in.
   * Cached per frame; rebuilt if the array is swapped or grows mid-frame.
   */
  get reachableEnemies(): Fighter[] {
    if (!this.isInvasion || !this.invasionKit) return this.enemies;
    const frame = this.game.loop.frame;
    if (frame !== this.reachableFrame || this.reachableSource !== this.enemies || this.reachableLen !== this.enemies.length) {
      this.reachableFrame = frame;
      this.reachableSource = this.enemies;
      this.reachableLen = this.enemies.length;
      this.reachableCache = this.enemies.filter((e) => !(e instanceof Husk) || this.invasionKit.isHuskTargetable(e));
    }
    return this.reachableCache;
  }

  /** Returns the nearest active enemy to (fromX, fromY), or `this.npc` as a positional fallback. */
  getNearestEnemy(fromX: number, fromY: number): Fighter {
    let best: Fighter = this.npc;
    let bestDist = Infinity;
    for (const e of this.reachableEnemies) {
      // Strike targets are things on the floor, not foes — homing and auto-aim never pick one.
      if (!e.active || e.hp <= 0 || isStrikeTarget(e)) continue;
      const d = Phaser.Math.Distance.Between(fromX, fromY, e.x, e.y);
      if (d < bestDist) { bestDist = d; best = e; }
    }
    return best;
  }

  /**
   * Ruin's Spikes of Ruin: kill every structure, building and summon inside the circle that
   * doesn't belong to `exceptOwner`, and report how many died.
   *
   * The dispatch lives here because ArenaScene is the only object holding every kit, but none
   * of the *deciding* does — each kit answers `purgeSummons` for its own board, since only it
   * knows which of its objects is a thing somebody built and which is a puddle or a shot in
   * flight. Fighters are never touched by this: husks, bots and players are enemies, not
   * structures, and they take the ring's damage like anyone else.
   */
  purgeSummonsInCircle(
    cx: number, cy: number, radius: number, exceptOwner: 'player' | 'npc',
    report?: (px: number, py: number) => void,
  ): number {
    const kits: SummonPurgeTarget[] = [
      this.emotionKit, this.soulKit, this.subterfugeKit, this.huntKit,
      this.growthKit, this.oilKit, this.crystalKit,
      this.soundKit, this.magmaKit, this.lifeKit, this.techKit, this.illusionKit,
      this.paperKit, this.sandKit, this.clothKit, this.marrowKit, this.chalkKit, this.clayKit,
      this.psychicKit, this.passionKit, ...this.kits.purgeTargets(),
    ];
    let razed = 0;
    for (const kit of kits) razed += kit?.purgeSummons(cx, cy, radius, exceptOwner, report) ?? 0;
    return razed;
  }

  /**
   * Splice's Graft: every enemy summon inside the circle changes sides to `caster`, and the
   * caster's own get stronger — see `SummonGraft`. Same dispatch shape as
   * {@link purgeSummonsInCircle}. `dryRun` only counts (and reports) what would be affected —
   * the bot's read. Legacy kits are listed loosely: only the ones that implement it answer.
   */
  graftSummonsInCircle(
    cx: number, cy: number, radius: number, caster: 'player' | 'npc',
    report?: (px: number, py: number, converted: boolean) => void, dryRun = false,
  ): number {
    const legacy: unknown[] = [
      this.emotionKit, this.soulKit, this.subterfugeKit, this.huntKit,
      this.growthKit, this.oilKit, this.crystalKit,
      this.soundKit, this.magmaKit, this.lifeKit, this.techKit, this.illusionKit,
      this.paperKit, this.sandKit, this.clothKit, this.marrowKit, this.chalkKit, this.clayKit,
      this.psychicKit, this.passionKit,
    ];
    const kits: SummonGraftTarget[] = [
      ...legacy.filter((k): k is SummonGraftTarget => !!k && typeof (k as Partial<SummonGraftTarget>).graftSummons === 'function'),
      ...this.kits.graftTargets(),
    ];
    let n = 0;
    for (const kit of kits) n += kit.graftSummons(cx, cy, radius, caster, report, dryRun);
    return n;
  }

  /**
   * Put `f` back in the body they started the match in, and report the names of the forms that
   * actually ended. Built for Ruin Mastery's retired Second Skin; nothing calls it now, but every
   * kit still implements its half of the FormRevert contract.
   *
   * Same shape as {@link purgeSummonsInCircle} and for the same reason — ArenaScene is the only
   * object holding every kit, but none of the *deciding* happens here. Only the kit that built a
   * form knows how to end it without stranding a texture swap, an ability tray or a damage
   * absorber behind, so each one answers `revertForms` for its own.
   */
  revertFormsOn(f: Fighter): string[] {
    // Every kit that owns a *form* — a body a fighter transformed into, not a buff they are
    // wearing. Elements whose strongest state is a window, a stance-flavoured status or a thing
    // they built (Sound's performance bar, Chalk's Masterpiece, Death's sheath, Bind's wrath,
    // Rubber's uber, Depths' megalodon) are deliberately absent: none of those is a body.
    const kits: FormRevertTarget[] = [
      this.huntKit, this.justiceKit, this.fireKit, this.clayKit,
      this.magnetKit, this.slimeKit, this.lightKit,
      this.sandKit, this.growthKit, this.illusionKit, this.psychicKit,
      this.clothKit, ...this.kits.revertTargets(),
    ];
    const broken: string[] = [];
    for (const kit of kits) broken.push(...(kit?.revertForms(f) ?? []));
    return broken;
  }

  damagePlayerTargets(cx: number, cy: number, radius: number, damage: number, color: number): void {
    this.waterKit.notifyAoe(cx, cy, radius, damage, 'player');
    for (const t of this.reachableEnemies) {
      if (!t.active || t.hp <= 0) continue;
      if (Phaser.Math.Distance.Between(cx, cy, t.x, t.y) <= radius) {
        t.takeDamage(damage);
        this.spawnHitFlash(t.x, t.y, color);
      }
    }
  }

  /** Same AoE as damagePlayerTargets, but reports how many targets it hit and killed. */
  damagePlayerTargetsCounted(
    cx: number, cy: number, radius: number, damage: number, color: number,
  ): { hits: number; kills: number } {
    let hits = 0;
    let kills = 0;
    this.waterKit.notifyAoe(cx, cy, radius, damage, 'player');
    for (const t of this.reachableEnemies) {
      if (!t.active || t.hp <= 0) continue;
      if (Phaser.Math.Distance.Between(cx, cy, t.x, t.y) > radius) continue;
      t.takeDamage(damage);
      this.spawnHitFlash(t.x, t.y, color);
      hits++;
      if (t.hp <= 0) kills++;
    }
    return { hits, kills };
  }

  // ── Secret-mode plumbing ─────────────────────────────────────────

  /** Register a body a secret mode brought with it (map husks, Duo's partner). */
  addMapEnemy(f: Fighter): void {
    this.enemies.push(f);
    this.enemyGroup.add(f, true);
  }

  removeMapEnemy(f: Fighter): void {
    this.enemies = this.enemies.filter((e) => e !== f);
    this.enemyGroup.remove(f, false, false);
  }

  /**
   * An npc-owned toxic pool, added to the arena's shared puddle list so it ticks,
   * expires and reads exactly like every other hazard on the floor. Summoner's
   * bursting zombielings are the only thing that leaves one.
   */
  spawnToxicPuddle(x: number, y: number, radius: number, durationMs: number): void {
    const sprite = this.add.circle(x, y, radius, 0x33cc22, 0.5).setDepth(2)
      .setStrokeStyle(1, 0x77ee44, 0.5);
    this.tweens.add({ targets: sprite, fillAlpha: 0.15, duration: durationMs });
    this.puddles.push({
      sprite, expiresAt: this.time.now + durationMs, x, y, radius,
      tickAccum: 0, owner: 'npc', kind: 'toxic',
    });
  }

  /**
   * Point the arena's single npc slot at `f` for the length of `fn`, then put it
   * back exactly as it was.
   *
   * Duo's whole approach rests on this: the slot is what `buildNpcContext()` and
   * every kit's NPC mirror are written against, so the only honest way for a
   * second opponent to cast its own element is to *be* the npc while it does.
   * The window is one synchronous decision-plus-cast and never spans a frame —
   * `finally` rather than a plain restore, so a throwing ability cannot strand
   * the arena pointing at the wrong body.
   */
  public withNpcSlot<T>(f: NpcOpponent, el: Element, fn: () => T): T {
    const prevNpc = this.npc;
    const prevEl = this.npcElement;
    const prevId = this.npcElementId;
    this.npc = f;
    this.npcElement = el;
    this.npcElementId = el.id;
    try {
      return fn();
    } finally {
      this.npc = prevNpc;
      this.npcElement = prevEl;
      this.npcElementId = prevId;
    }
  }

  dealAoeDamageFromOwner(cx: number, cy: number, radius: number, damage: number, owner: 'player' | 'npc', except?: Fighter): void {
    // Any AoE can chip Fear's rune and its marble statues.
    this.kits.notifyAoeDamage(cx, cy, radius, owner, damage);
    // ...and an Illusion Guise clone, which banks the blast rather than taking it.
    this.illusionKit.notifyAoe(cx, cy, radius, damage, owner);
    // ...and a Radiation Test Dummy, which is a hit on its owner down the link.
    this.radiationKit.notifyAoe(cx, cy, radius, damage, owner);
    // ...and Bubble Barrage bubbles, which pass half of it on to whoever wears them.
    this.waterKit.notifyAoe(cx, cy, radius, damage, owner);
    // ...and Trick of the Light's mirage clones, which have real health.
    this.crystalKit.notifyAoe(cx, cy, radius, damage, owner);
    if (owner === 'player') {
      for (const t of this.reachableEnemies) {
        if (!t.active || t.hp <= 0 || t === except) continue;
        if (Phaser.Math.Distance.Between(cx, cy, t.x, t.y) <= radius) {
          // Kill credit — see Fighter.lastDamageOwner. The Graveyard's runic bars
          // are the only reader today, and they only ask about husks.
          t.lastDamageOwner = 'player';
          t.takeDamage(damage);
          this.spawnHitFlash(t.x, t.y, 0x9944ff);
          this.spawnDamageNumber(t.x, t.y - 28, damage);
        }
      }
    } else {
      // An npc-owned blast also catches the map's own bodies, which is what lets
      // a bot earn runic charge off husk kills. Deliberately limited to those:
      // the two opponents in a Duo must not splash each other.
      for (const t of this.enemies) {
        if (!t.active || t.hp <= 0 || t === except) continue;
        if (!this.secretMapKit.ownsBody(t)) continue;
        if (Phaser.Math.Distance.Between(cx, cy, t.x, t.y) <= radius) {
          t.lastDamageOwner = 'npc';
          t.takeDamage(damage);
          this.spawnHitFlash(t.x, t.y, 0x9944ff);
        }
      }
      // The player, and every extra body that is part of them (String's abdomen).
      for (const t of this.player.bodies()) {
        if (t === except || this.player === except) continue;
        if (Phaser.Math.Distance.Between(cx, cy, t.x, t.y) > radius) continue;
        t.lastDamageOwner = 'npc';
        t.takeDamage(damage);
        this.spawnHitFlash(t.x, t.y, 0x9944ff);
        this.spawnDamageNumber(t.x, t.y - 28, damage);
      }
    }
  }

  spawnFloatingText(x: number, y: number, label: string, color: string): void {
    const txt = this.add.text(x, y, label, {
      fontSize: '12px', fontFamily: 'monospace', color, stroke: '#000033', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(30);
    this.tweens.add({
      targets: txt, y: y - 36, alpha: 0, duration: 1200, ease: 'Power1',
      onComplete: () => txt.destroy(),
    });
  }

  public spawnPoisonPuddle(x: number, y: number, owner: 'player' | 'npc', dmgMult = 1): void {
    const radius = splashOf(owner === 'player' ? this.player : this.npc, Math.round(38 * dmgMult));
    const spr = this.add.circle(x, y, radius, 0x44cc44, 0.5).setDepth(3);
    this.tweens.add({ targets: spr, scaleX: 1.15, scaleY: 1.15, alpha: 0.3, duration: 600 });
    this.puddles.push({ sprite: spr, expiresAt: this.time.now + 5000, x, y, radius, tickAccum: 0, owner });
  }

  public spawnSlowPuddle(x: number, y: number, owner: 'player' | 'npc'): void {
    const radius = splashOf(owner === 'player' ? this.player : this.npc, 36);
    const spr = this.add.circle(x, y, radius, 0x8833cc, 0.45).setDepth(2);
    this.tweens.add({ targets: spr, scaleX: 1.2, scaleY: 1.2, alpha: 0.2, duration: 700 });
    this.puddles.push({ sprite: spr, expiresAt: this.time.now + 6000, x, y, radius, tickAccum: 0, owner });
  }


}