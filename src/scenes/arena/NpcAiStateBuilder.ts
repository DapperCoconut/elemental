// The per-frame NpcAiState snapshot handed to NpcOpponent.doAI(): every kit's read on what
// the bot may do and which synergies are live this frame.

import { NpcAiState } from '../../entities/NpcOpponent';
import type { ArenaScene } from '../ArenaScene';

export function buildNpcAiState(arena: ArenaScene, time: number): NpcAiState {
  return {
    isLocked: arena.npcNukeChanneling || arena.npc.frozenUntil > time || (arena.npc.magicChainBound && time < arena.npc.magicChainBoundEnd) || arena.kits.locksNpc(time) || time < arena.emotionKit.getNpcYankUntil() || arena.airKit.locksNpc() || (arena.npcElement.id === 'rubber' && arena.rubberKit.isBounceFormActive('npc')) || arena.waterKit.isNpcSplit() || arena.npc.chickenUntil > Date.now() || arena.techKit.isNpcDragged() || arena.crystalKit.isCarried(arena.npc) || arena.justiceKit.isLocked('npc') || arena.justiceKit.isOnTrial(arena.npc) || arena.justiceKit.isBeingKicked(arena.npc) || arena.dreamKit.locksNpcAi() || arena.sandKit.locksNpcAbilities() || arena.fireKit.isSupernovaActive('npc') || arena.marrowKit.locksNpc() || arena.mythKit.isTrapped(arena.npc),
    hasActiveGeyser: arena.geysers.some((g) => g.owner === 'npc'),
    flameBodyActive: arena.fireKit.isNpcFlameBodyActive(),
    // Fire: a charge that would light the bot's own booze around its target (Alcohol → R),
    // and Blaze + Melt leaving it no click to fall back on.
    npcFireBoozeBombAt: arena.npcElement.id === 'fire' ? arena.fireKit.npcBoozeBombTarget() ?? undefined : undefined,
    npcFireNoClick: arena.hasPerk('npc', 'fire-blaze') && arena.hasPerk('npc', 'fire-melt'),
    projectiles: arena.projectiles,
    plantCount: arena.lifeKit.getPlantCount('npc'),
    thornDragActive: false,
    enemyNearPlant: arena.lifeKit.getPlantCount('npc') > 0,
    // Life: the kit's planting plan (seed + spot), a ripe lotus orb worth walking to, a
    // cluster worth Fertilizing and a plant under pressure worth Root Shielding.
    ...(arena.npcElement.id === 'life' ? {
      npcLifePlantAt: arena.lifeKit.npcPlantPlan() ?? undefined,
      lifeSeekPoint: arena.lifeKit.npcLotusOrb() ?? undefined,
      npcLifeFertilize: arena.lifeKit.npcFertilizeReady(),
      npcLifeShieldAt: arena.lifeKit.npcShieldTarget() ?? undefined,
    } : {}),
    npcAirBusy: arena.airKit.npcAirBusy(),
    npcAirPierceReach: arena.airKit.npcAirPierceReach(),
    npcAirBigStab: arena.airKit.npcAirBigStab(),
    npcAirBackstab: arena.airKit.npcAirBackstab(),
    npcAirTargetWinded: arena.airKit.npcAirTargetWinded(),
    npcAirCoverPays: arena.airKit.npcAirCoverPays(),
    npcAirFieldLive: arena.airKit.npcAirFieldLive(),
    npcAirComboLive: arena.airKit.npcAirComboLive(),
    earthShieldHp: arena.earthKit.getNpcShieldHp(),
    npcEarthRocksActive: arena.earthKit.getNpcRocksActive(),
    // Biome Builder: the target standing on the bot's own mountain turns a Quake into a rockfall,
    // a spike inside the plate's reach turns a Bash into a 30-damage shot, and Symbiosis is
    // only ever paid for standing in the weather — three synergies the kit computes owner-side.
    npcEarthBiomes: arena.earthKit.getNpcBiomeCount(),
    earthMountainQuakePoint: arena.earthKit.npcMountainQuakePoint() ?? undefined,
    npcEarthSpikeReady: arena.earthKit.npcSpikeReady(),
    earthBiomePoint: arena.earthKit.npcBiomePoint() ?? undefined,
    oilDroneCount: arena.oilKit.getNpcDroneCount(),
    npcOilArmLaserReady: arena.oilKit.npcOilArmLaserReady(),
    shadowPlayerSnared: arena.shadowKit.isPlayerSnared(time),
    npcShadowGloomCaltropAim: arena.shadowKit.npcGloomCaltropAim(),
    npcWaterBubbleSplash: arena.waterKit.npcBubbleSplashReady(),
    playerFrostStacks: arena.iceKit.getPlayerFrostStacks(),
    iceBlockActive: arena.iceKit.isNpcBlockUpActive(),
    npcIceBombSlot: arena.iceKit.npcBombSlot(),
    npcIceBombAim: arena.iceKit.npcBombShotAim(),
    npcCrystalShredderSlot: arena.crystalKit.npcShredderSlot(),
    npcGrowthDna: arena.growthKit.getDna('npc'),
    npcGrowthHasNestOrClone: arena.growthKit.hasNest('npc') || arena.growthKit.hasClone('npc'),
    crystalNodeCount: arena.crystalKit.getNpcCrystalNodeCount(),
    npcSoulCorpseCount: arena.soulKit.corpseCount('npc'),
    npcSoulAmalgamCount: arena.soulKit.amalgamCount('npc'),
    npcSoulGraveCount: arena.soulKit.graveCount('npc'),
    npcSoulLanternTarget: arena.soulKit.npcLanternTarget(),
    npcSoulBeamAim: arena.soulKit.npcBeamAim(),
    npcSoulTurnValue: arena.soulKit.npcTurnValue(),
    npcHuntBeastForm: arena.huntKit.isBeastForm('npc'),
    npcHuntTrailActive: arena.huntKit.isTrailActive('npc'),
    npcHuntBlastCharges: arena.huntKit.getBlastCharges('npc'),
    playerBleeding: arena.playerBleeding,
    npcTimeRemainActive: arena.timeKit.isNpcRemainActive(),
    npcTimeHaltActive: arena.timeKit.isNpcBountyAuraActive(),
    npcTimeBountyAuraActive: arena.timeKit.isNpcBountyAuraActive(),
    npcTimeBounty: arena.timeKit.getNpcBounty(),
    npcTimeTimelessReady: arena.timeKit.getNpcTimelessCharge() >= 10000,
    // Fate
    fateNpcHandTypes: arena.npcElement.id === 'fate' ? arena.fateKit.getNpcHandTypes() : undefined,
    fateNpcHints: arena.npcElement.id === 'fate' ? arena.fateKit.getNpcAiHints() : undefined,
    npcMetalHasFlail: arena.metalKit.hasFlail('npc'),
    npcMetalFlailSwinging: arena.metalKit.isFlailSwinging('npc'),
    npcMetalBlood: arena.metalKit.getBlood('npc'),
    npcGunpowderArsenalSize: arena.gunpowderKit.getArsenalSize('npc'),
    // Radiation Mastery — X-Ray Vision: a radiologist bot sees an outline whether or not there is a body.
    targetInvisible: !arena.radiationKit.seesInvisible('npc') && (
      arena.kits.npcBlinded()
      || (arena.playerIs('technology') && (arena.techKit.isPlayerSheltered() || arena.techKit.isPlayerAdminInvisible()))
      || arena.depthsKit.isCamoFull('player')
      // Air — Cloud Cover: wrapped in rain, there is nothing to see.
      || arena.airKit.isCloaked('player')
      // Paper Mastery — Restructure: there is no body there at all, only shards.
      || (arena.playerIs('paper') && arena.paperKit.isTorn('player'))
      // Wax Mastery — Smoke-out: in the smoke, or behind it.
      || arena.waxKit.hidesFrom('player', arena.npc)
      // Myth Mastery — gone through the bot's own Wormhole.
      || arena.mythKit.isTrapped(arena.player)),
    objective: arena.kits.npcObjective(),
    kitBot: arena.kits.get(arena.npcElement.id),
    echoAttachActive: arena.npcElement.id === 'echo' ? arena.echoKit.isNpcBatAttaching() : false,
    subMoney: arena.npcElement.id === 'subterfuge' ? arena.subterfugeKit.getNpcMoney() : 0,
    subBullets: arena.npcElement.id === 'subterfuge' ? arena.subterfugeKit.getNpcBullets() : 0,
    subLackeys: arena.npcElement.id === 'subterfuge' ? arena.subterfugeKit.getNpcLackeyCount() : 0,
    subCanRecruit: arena.npcElement.id === 'subterfuge' && arena.subterfugeKit.getNpcCanRecruit(),
    subBribeAim: arena.npcElement.id === 'subterfuge' ? arena.subterfugeKit.getNpcBribeAim() : null,
    npcJusticeWill: arena.justiceKit.getWill('npc'),
    npcJusticeFlying: arena.justiceKit.getForm('npc') === 'flight',
    npcJusticeSheer: arena.justiceKit.isSheerWillActive('npc'),
    npcJusticeAnchored: arena.justiceKit.hasAnchor('npc'),
    justicePillarX: arena.justiceKit.getHostilePillarX(arena.npc) ?? undefined,
    justicePillarHalfWidth: arena.justiceKit.pillarAvoidHalfWidth,
    npcDream: arena.dreamKit.npcAiInfo(),
    dreamSeekPoint: arena.dreamKit.npcSeekPoint(),
    // Wax: the whole kit is an economy of things it placed — candles to stand in, hives to
    // feed and cash in, bombs that want a second press. Every one of those is a synergy the
    // kit computes owner-side; see `NpcAiState`.
    // Clay: a golem on the target is a Slam that lands, shots in the air are a Clot worth
    // drawing, a nearly-spent fused body is a split worth six shards a layer — see `NpcAiState`.
    npcClayFused: arena.clayKit.isFused('npc'),
    npcClayFusing: arena.clayKit.isFusing('npc'),
    npcClayFuseHits: arena.clayKit.fuseHitsLeft('npc'),
    npcClaySlinking: arena.clayKit.isSlinking('npc'),
    npcClaySlinkBursts: arena.clayKit.slinkBurstsLeft('npc'),
    npcClayShieldPieces: arena.clayKit.shieldPieces('npc'),
    npcClayGolemOnTarget: arena.clayKit.golemOnTarget('npc'),
    npcClayShotsIncoming: arena.clayKit.shotsIncoming('npc'),
    npcClayGiveLifeSlot: arena.clayKit.npcGiveLifeSlot() ?? undefined,
    npcWaxCandles: arena.waxKit.candleCount('npc'),
    npcWaxInCandle: arena.waxKit.inCandle('npc'),
    waxCandlePoint: arena.waxKit.candlePoint('npc') ?? undefined,
    npcWaxHives: arena.waxKit.hiveCount('npc'),
    waxHiveFeedPoint: arena.waxKit.hiveFeedPoint('npc') ?? undefined,
    waxHiveRedeemPoint: arena.waxKit.hiveRedeemPoint('npc') ?? undefined,
    npcWaxBombsOut: arena.waxKit.bombsOut('npc'),
    npcWaxBombLaneBlocked: arena.waxKit.bombLaneBlocked('npc'),
    npcWaxSelfBombs: arena.waxKit.hasStrappedBombs('npc'),
    npcWaxTargetPoisoned: arena.waxKit.targetPoisoned('npc'),
    npcWaxSmokeSlot: arena.waxKit.npcSmokeSlot(),
    waxSmokePoint: arena.waxKit.smokePoint('npc') ?? undefined,
    npcWaxRangedClick: arena.hasNpcUpgrade('click'),
    npcPaintBusy: arena.chalkKit.isBusy('npc'),
    npcPaintMasterpiece: arena.chalkKit.isMasterpieceActive('npc'),
    npcPaintTargetStilled: arena.npcElement.id === 'chalk' && arena.chalkKit.npcTargetStilled(),
    npcPaintShotsIncoming: arena.npcElement.id === 'chalk' ? arena.chalkKit.npcShotsIncoming() : 0,
    npcPaintYinYangSlot: arena.chalkKit.npcYinYangSlot(),
    npcIllusionDancing: arena.illusionKit.isDancing('npc'),
    npcIllusionHasVeil: arena.illusionKit.hasVeil('npc'),
    npcIllusionGuised: arena.illusionKit.isGuised('npc'),
    npcIllusionRetrick: arena.illusionKit.npcRetrickReady(),
    illusionSeekPoint: arena.illusionKit.npcVeilWalkPoint() ?? undefined,
    npcIllusionDanceBombs: arena.illusionKit.npcDanceRelocateReady(),
    // The player's Guise: their shots are invisible, so there is nothing for a bot to dodge.
    playerShotsUnseen: arena.playerIs('illusion') && arena.illusionKit.isGuised('player'),
    npcIllusionMaskSlot: arena.illusionKit.npcMaskSlot(),
    // Math: the kit owns the graph and the ring; these are its reads of what each key would do.
    npcMathBusy: arena.mathKit.npcMathBusy(),
    npcMathPillars: arena.mathKit.npcMathPillars(),
    npcMathVolleyAim: arena.mathKit.npcMathVolleyAim() ?? undefined,
    npcMathRateCovers: arena.mathKit.npcMathRateCovers(),
    npcMathRateActive: arena.mathKit.npcMathRateActive(),
    npcMathIntegrateCovers: arena.mathKit.npcMathIntegrateCovers(),
    npcMathDeriveHits: arena.mathKit.npcMathDeriveHits(),
    npcMathDeriveCovers: arena.mathKit.npcMathDeriveCovers(),
    npcMathExamRunning: arena.mathKit.npcMathExamRunning(),
    npcLightTrickRamp: arena.npcElement.id === 'light' && arena.lightKit.npcTrickRampReady(),
    npcLightNovaReady: arena.npcElement.id === 'light' && arena.lightKit.npcNovaReady(),
    // Magma: the kit's reads of its own synergies — a core still holding (damage now cracks
    // it), a gun worth lighting and the deck beside it, and the anchor lined up on the player.
    npcMagmaBusy: arena.magmaKit.npcBusy(),
    npcMagmaBlunderCharges: arena.magmaKit.npcBlunderCharges(),
    npcMagmaHotRounds: arena.magmaKit.npcHotRounds(),
    npcMagmaNumb: arena.magmaKit.npcNumb(),
    npcMagmaCoreHolding: arena.magmaKit.npcCoreHolding(),
    npcMagmaCoreInReach: arena.magmaKit.npcCoreInReach(),
    npcMagmaShip: arena.magmaKit.npcHasShip(),
    npcMagmaCannonAim: arena.magmaKit.npcCannonAim() ?? undefined,
    npcMagmaSeekPoint: arena.npcElement.id === 'magma' ? arena.magmaKit.npcSeekPoint() ?? undefined : undefined,
    npcMagmaAnchorAim: arena.magmaKit.npcAnchorAim() ?? undefined,
    // Depths: the seek point is the only one of these that moves the body, and it is
    // deliberately live for a Depths *player* too — the lure exists to be walked into.
    depthsSeekPoint: arena.depthsKit.npcSeekPoint() ?? undefined,
    npcDepthsFishing: arena.depthsKit.isFishing('npc'),
    npcDepthsHasFish: arena.depthsKit.hasFish('npc'),
    npcDepthsSharkOut: arena.depthsKit.isSharkOut('npc'),
    npcDepthsTargetLatches: arena.depthsKit.latchCount(arena.player),
    npcDepthsDrowning: arena.depthsKit.isDrowning(arena.npc),
    npcDepthsKrakenSlot: arena.depthsKit.npcKrakenSlot() ?? undefined,
    npcDepthsKrakenStun: arena.depthsKit.npcKrakenStunTarget() ?? undefined,
    npcDepthsSkeleMeal: arena.depthsKit.npcSkeleMeal() ?? undefined,
    npcDepthsCamoed: arena.depthsKit.isCamoFull('npc'),
    // Wood: the seek point walks the bot to its apples (F+) or onto its sprouts while its
    // Digest aura can feed them (R+).
    woodSeekPoint: arena.gluttonyKit.npcSeekPoint(),
    npcWoodRecarve: arena.gluttonyKit.npcRecarveReady(),
    npcWoodCanExecute: arena.gluttonyKit.npcCanExecute(),
    npcWoodExecuteNeedsSap: arena.gluttonyKit.npcExecuteNeedsSap(),
    npcWoodDigestValue: arena.gluttonyKit.npcDigestValue(),
    npcWoodCooking: arena.gluttonyKit.npcCooking(),
    npcWoodTreeAim: arena.gluttonyKit.npcTreeAim(),
    npcWoodPruneAim: arena.gluttonyKit.npcPruneAim(),
    // Pressure: the kit holds the bot's keys for it, so the rotation only needs to know when its
    // hands are full, and the synergies — a pinned target to wind up on, a vent worth spending,
    // its own orb to walk into (R+), and when Exceed is worth the crash.
    npcPressureCharging: arena.pressureKit.npcCharging(),
    npcPressureTargetPinned: arena.pressureKit.npcTargetPinned(),
    npcPressureVentShot: arena.pressureKit.npcVentShot(),
    pressureCompressPoint: arena.pressureKit.npcCompressPoint() ?? undefined,
    npcPressureExceedReady: arena.pressureKit.npcExceedReady(),
    // Astra: busy hands, where to walk (a comet to catch, dust to gather), and the synergies —
    // mass worth throwing, a furnace with something in it, a comet to call, a full bar to collapse.
    npcAstraBusy: arena.astraKit.npcAstraBusy(),
    astraSeekPoint: arena.astraKit.astraSeekPoint() ?? undefined,
    npcAstraNovaShot: arena.astraKit.npcAstraNovaShot(),
    npcAstraFusionShot: arena.astraKit.npcAstraFusionShot(),
    npcAstraCometShot: arena.astraKit.npcAstraCometShot(),
    npcAstraSingReady: arena.astraKit.npcAstraSingReady(),
    // Memory: busy hands, and the synergies — Snatch on a target sitting on ready abilities,
    // Trauma's window over a burst (the beam, the copy's replay, a deep Guilt).
    npcMemoryBusy: arena.memoryKit.npcMemoryBusy(),
    npcMemorySnatchShot: arena.memoryKit.npcMemorySnatchShot(),
    npcMemoryRebirthWorth: arena.memoryKit.npcMemoryRebirthWorth(),
    npcMemoryRepressReady: arena.memoryKit.npcMemoryRepressReady(),
    npcMemoryTraumaReady: arena.memoryKit.npcMemoryTraumaReady(),
    npcMemoryInTrauma: arena.memoryKit.npcMemoryInTrauma(),
    npcStringSpiderReady: arena.stringKit.npcStringSpiderReady(),
    npcStringHexShot: arena.stringKit.npcStringHexShot(),
    npcStringPuppetShot: arena.stringKit.npcStringPuppetShot(),
    npcStringTombReady: arena.stringKit.npcStringTombReady(),
    npcStringSpooling: arena.stringKit.npcStringSpooling(),
    npcStringPuppetPlay: arena.stringKit.npcStringPuppetPlay(),
    // Ink: busy hands, a helpless target to wind a long bounce or the anvil on, a peel lane,
    // where to walk (the hungry anvil, or out through the foam), and when Foux World is worth it.
    npcInkBusy: arena.inkKit.npcBusy(),
    npcInkTargetHelpless: arena.inkKit.npcTargetHelpless(),
    npcInkPeelLane: arena.inkKit.npcPeelLane(),
    inkSeekPoint: arena.inkKit.npcSeekPoint(),
    npcInkFouxReady: arena.inkKit.npcFouxReady(),
    npcInkGunReady: arena.inkKit.npcGunReady(),
    // Venom: the kit surfaces and sheds for the bot; the rotation reads where acid helps.
    npcAcidBurrowed: arena.slimeKit.npcBurrowed(),
    npcAcidBurrowReady: arena.slimeKit.npcBurrowReady(),
    acidSeekPoint: arena.slimeKit.npcAcidSeekPoint() ?? undefined,
    npcAcidApocalypseReady: arena.slimeKit.npcApocalypseReady(),
    npcAcidInjectReady: arena.slimeKit.npcInjectReady(),
    npcAcidBombShot: arena.slimeKit.npcBombShotAim() ?? undefined,
    npcAcidPoisonWorth: arena.slimeKit.npcPoisonWorth(),
    npcAcidBombWorth: arena.slimeKit.npcBombWorth(),
    npcAcidShedSlot: arena.slimeKit.npcShedSlot(),
    // Emotion: the kit plays the army; these are what the bot's own casts hang on.
    npcEmotionBusy: arena.emotionKit.npcEmotionBusy(),
    npcEmotionStance: arena.emotionKit.npcEmotionStance(),
    npcEmotionTroops: arena.emotionKit.npcEmotionTroops(),
    npcEmotionEcstasyCount: arena.emotionKit.npcEmotionEcstasyCount(),
    npcEmotionRallyCount: arena.emotionKit.npcEmotionRallyCount(),
    npcEmotionDepressEdge: arena.emotionKit.npcEmotionDepressEdge(),
    // Sound: the kit keeps the bot's metronome and baton itself; the rotation reads whether the
    // Fermata detonation is worth pressing, the song it wants, and whether it is on stage.
    npcSoundDetonate: arena.soundKit.npcDetonateReady(),
    npcSoundWantedSong: arena.soundKit.npcWantedSong(),
    npcSoundSong: arena.soundKit.npcSong(),
    npcSoundSoloing: arena.soundKit.npcSoloing(),
    npcSoundHarmonyReady: arena.soundKit.npcHarmonyReady(),
    npcSoundHarmonyRelease: arena.soundKit.npcHarmonyRelease(),
    npcSoundDeaf: arena.soundKit.npcDeaf(),
    npcSoundVictimDancing: arena.soundKit.npcVictimDancing(),
    npcSoundPianoSlot: arena.soundKit.npcPianoSlot(),
    npcSoundDoubleStack: arena.soundKit.npcWantsDoubleStack(),
    // Devotion: faith decides everything, and the kit computes every synergy cast point.
    npcDevotionFaith: arena.passionKit.faithRatio(arena.player),
    npcDevotionRiding: arena.passionKit.isRiding('npc'),
    npcDevotionWaterCharges: arena.passionKit.npcWaterCharges(),
    npcDevotion: arena.npcElement.id === 'passion' ? arena.passionKit.npcOpportunities() : undefined,
    npcDevotionArkSlot: arena.passionKit.npcArkSlot(),
    // Ruin: three of its five refuse to be cast twice, so the bot is told what is already out.
    npcRuinRingUp: arena.ruinKit.hasRing('npc'),
    npcRuinSkewerOut: arena.ruinKit.hasSkewer('npc'),
    npcRuinDecayStacks: arena.ruinKit.decayStacks('npc'),
    npcRuinCanLock: arena.ruinKit.canLock(arena.player),
    npcRuinSteelSlot: arena.ruinKit.npcSteelSlot(),
    // Paper: which book is open decides what the click and the Q even are, so the bot has to
    // be told rather than guessing — and the Alien book refuses the click on its own clocks.
    npcPaperBook: arena.paperKit.getBook('npc'),
    npcPaperLaserBusy: arena.paperKit.isLaserBusy('npc'),
    npcPaperRiding: arena.paperKit.isRiding('npc'),
    npcPaperMaches: arena.paperKit.macheCount('npc'),
    // Mastery: a bot in pieces has no hands, and the key it gave up for Restructure no longer
    // holds the ability underneath it.
    npcPaperTorn: arena.paperKit.isTorn('npc'),
    npcPaperRestructureSlot: arena.paperKit.npcRestructureSlot(),
    // Sand: a course in progress owns the body, and three of its five live behind kit state
    // (a reloading gun, a worm already in the sand, an idol already awake) that no cooldown
    // could tell the bot about.
    npcDuneOnCourse: arena.sandKit.isOnCourse('npc'),
    npcDuneReloaded: arena.sandKit.isReloaded('npc'),
    npcDuneTrailUp: arena.sandKit.isTrailActive(),
    npcDunePyramidAwake: arena.sandKit.isPyramidAwake('npc'),
    // Death: three of its five refuse to be cast twice, and the handshake takes the body away
    // entirely — none of which the bot can see from where it stands.
    npcDeathBusy: arena.deathKit.isBusy('npc'),
    npcDeathGuarding: arena.deathKit.isGuarding('npc'),
    npcDeathDealing: arena.deathKit.isDealing('npc'),
    npcDeathLimbsTaken: arena.deathKit.limbsTaken(arena.player),
    npcDeathTargetStyx: arena.deathKit.markStacks('npc', arena.player),
    npcDeathClock: arena.deathKit.clockSeconds('npc'),
    // Mastery: the slot Delay The Inevitable was dropped on. The kit presses the delay itself,
    // so all the AI needs is to stop pressing the ability that is no longer under that key.
    npcDeathDelaySlot: arena.deathKit.npcDelaySlot(),
    // Disarmed by the Death upgrade: its weapon is on the floor and none of its keys work
    // until it walks over it, so fetching the thing outranks fighting entirely.
    deathWeaponPoint: arena.deathKit.weaponPointFor(arena.npc),

    // Magnet: every opportunity the kit can see — coins to fire, a nail to rip out and re-fire,
    // a spike to ride to and launch, where to hang the next spike, when to hold the coins.
    // Creation: the player is standing in the blast of something the bot built — push the button.
    npcCreationDetonate: arena.npcElement.id === 'creation' && arena.creationKit.npcSelfDestructReady(),

    npcMagnetBusy: arena.magnetKit.npcBusy(),
    npcMagnetRepulseAt: arena.magnetKit.npcRepulseAt(),
    npcMagnetRecall: arena.magnetKit.npcRecallNow(),
    npcMagnetZipTo: arena.magnetKit.npcZipTo(),
    npcMagnetSpikeAt: arena.magnetKit.npcSpikeAt(),
    npcMagnetCoinAim: arena.magnetKit.npcCoinAim(),
    npcMagnetHover: arena.magnetKit.npcWantsHover(),
    npcMagnetMagLevSlot: arena.magnetKit.npcMagLevSlot(),

    // Gold: the purse, and every synergy the kit can see — a hearted target to plume, a curse
    // laying floor to stand on, loot to collect, and a gravity-corrected aim for the grass.
    npcGoldCoins: arena.fortuneKit.coinsOf('npc'),
    npcGoldCanAdvance: arena.fortuneKit.npcCanAdvance(),
    npcGoldLunging: arena.fortuneKit.npcLunging(),
    npcGoldHeartLive: arena.fortuneKit.npcHeartLive(),
    npcGoldCanRebirth: arena.fortuneKit.npcCanRebirth(),
    npcGoldCueOut: arena.fortuneKit.npcCueOut(),
    npcGoldFrayAim: arena.fortuneKit.npcFrayAim(),
    goldSeekPoint: arena.fortuneKit.npcSeekPoint(),
    npcGoldPainSlot: arena.fortuneKit.npcPainSlot(),

    // Cloth: bind then throw, cushion then punch, burn then needle. The kit owns the reach and
    // the geometry, so the AI is handed each opportunity rather than left to re-derive it.
    npcClothNeedles: arena.clothKit.npcNeedlesReady(),
    npcClothTargetWrapped: arena.clothKit.npcTargetWrapped(),
    npcClothCushionPunch: arena.clothKit.npcCushionPunch(),
    npcClothHasCushion: arena.clothKit.npcHasCushion(),
    npcClothBurning: arena.clothKit.npcBurning(),

    // Marrow: every decision the bot makes is about the five sockets and the fever, and it
    // can see both only because the kit publishes them here.
    npcMarrowCells: arena.marrowKit.summonCount('npc'),
    npcMarrowMasts: arena.marrowKit.mastCount('npc'),
    npcMarrowInflammation: arena.marrowKit.inflammationOf('npc'),
    npcMarrowTcellArmed: arena.marrowKit.isTcellArmed('npc'),
    npcMarrowBrainstemSlot: arena.marrowKit.npcBrainstemSlot(),

    // Tempest: altitude, charges and every combination worth flying for are the kit's to
    // know, so the bot is handed them rather than left to re-derive the geometry.
    npcTempestAirborne: arena.tempestKit.isAirborne('npc'),
    npcTempestCharges: arena.tempestKit.galeCharges('npc'),
    npcTempestFronts: arena.tempestKit.frontCount('npc'),
    npcTempestCanSlam: arena.tempestKit.canFrontSlam('npc'),
    npcTempestLandingSoon: arena.tempestKit.landingSoon('npc'),
    npcTempestGrabbing: arena.tempestKit.isGrabbing('npc'),
    npcTempestEyeLive: arena.tempestKit.eyeLive('npc'),
    tempestCurrentPoint: arena.tempestKit.currentSeek('npc') ?? undefined,
    npcTempestWallShot: arena.tempestKit.wallShot('npc') ?? undefined,
    tempestFloatPoint: arena.tempestKit.floatPoint('npc') ?? undefined,
    npcTempestCloudShot: arena.tempestKit.cloudShot('npc'),
    npcTempestCycloneReady: arena.tempestKit.cycloneReady('npc'),
    npcTempestUppercutSlot: arena.tempestKit.npcUppercutSlot(),
    tempestJuggleShot: arena.tempestKit.juggleShot('npc') ?? undefined,

    // Technology: an open console, a ban that would land, a file to haul, a target that cannot leave.
    npcTechConsoleOpen: arena.techKit.npcConsoleOpen(),
    npcTechBanLive: arena.techKit.npcBanLive(),
    npcTechZipAdrift: arena.techKit.npcZipAdrift(),
    npcTechTargetPinned: arena.techKit.npcTargetPinned(),

    // Myth: the shards, every open window, and where to stand to be run over by its own beast.
    npcMythShards: arena.mythKit.shardsOf('npc'),
    npcMythTipStunLive: arena.mythKit.tipStunLive('npc'),
    npcMythTruthWindow: arena.mythKit.truthWindowOpen('npc'),
    npcMythIndomitable: arena.mythKit.indomitable('npc'),
    npcMythParrying: arena.mythKit.parrying('npc'),
    npcMythParryCue: arena.mythKit.is('npc') ? arena.mythKit.parryCue('npc') : false,
    npcMythBeastLive: arena.mythKit.beastLive('npc'),
    npcMythDestiny: arena.mythKit.destinyLive('npc'),
    npcMythCheerClose: arena.mythKit.cheerClose('npc'),
    npcMythVulnStacks: arena.mythKit.vulnStacksOn(arena.player),
    mythFlipPoint: arena.mythKit.flipPoint('npc') ?? undefined,
    npcMythWormSlot: arena.mythKit.npcWormSlot(),
    npcMythLastStand: arena.mythKit.standLive('npc'),
    mythPortalPoint: arena.mythKit.portalPoint('npc') ?? undefined,

    // Psychic: the board is the kit's. It plans which piece to move where and where to stand
    // the next one, so the AI never has to know how a bishop moves.
    npcPsychicMove: arena.psychicKit.npcMove(),
    npcPsychicQueen: arena.psychicKit.npcIsQueen(),
    npcPsychicPieces: arena.psychicKit.npcPieceCount(),
    npcPsychicBishopAt: arena.psychicKit.npcPlaceFor('bishop'),
    npcPsychicKnightAt: arena.psychicKit.npcPlaceFor('knight'),
    npcPsychicRookAt: arena.psychicKit.npcPlaceFor('rook'),
    npcPsychicMasterySlot: arena.psychicKit.npcMasterySlot(),
    npcPsychicCheckmate: arena.psychicKit.npcCheckmateSetup(),

    // Radiation: two chains the arena cannot see (tracers planted, flare gun out), the Barrage
    // channel, and the three synergies the kit computes: a dosed target (rod stuns, Barrage hits
    // for 8), a stunned one (a lock it cannot walk out of), and an airdrop the bunker can eat.
    npcRadiationTracers: arena.radiationKit.tracersOn('npc'),
    npcRadiationFlares: arena.radiationKit.flaresOut('npc'),
    npcRadiationBarraging: arena.radiationKit.isBarraging('npc'),
    npcRadiationTargetDosed: arena.radiationKit.targetIrradiated('npc'),
    npcRadiationTargetStunned: arena.radiationKit.targetStunned('npc'),
    npcRadiationNeedsCover: arena.radiationKit.needsCover('npc'),
    npcRadiationSheltered: arena.radiationKit.isSheltered('npc'),
    npcRadiationFlickReady: arena.radiationKit.flickReady('npc'),
    npcRadiationWantsDose: arena.radiationKit.wantsDose('npc'),
    npcRadiationKeepDose: arena.radiationKit.keepDose('npc'),
    npcRadiationDummySlot: arena.radiationKit.npcDummySlot(),
    npcRadiationDummyCoverReady: arena.radiationKit.npcDummyCoverReady(),

    // Bind: souls to walk to and chain, what to drink, and how much the ritual would be paid.
    npcBindEyesOpen: arena.bindKit.npcEyesOpen(),
    npcBindSiphoning: arena.bindKit.npcSiphoning(),
    npcBindSouls: arena.bindKit.npcSoulCount(),
    npcBindOffering: arena.bindKit.npcOffering(),
    npcBindRevenants: arena.bindKit.npcRevenants(),
    npcBindSeek: arena.bindKit.npcSoulSeek() ?? undefined,
    npcBindChainAim: arena.bindKit.npcBindAim() ?? undefined,
    npcBindSiphonAim: arena.bindKit.npcSiphonAim() ?? undefined,
    npcBindIdolSlot: arena.bindKit.npcIdolSlot() ?? undefined,
    // Slime: the bot's whole decision surface is what its one hand is currently able to do.
    npcSavorForm: arena.savorKit.npcForm(),
    npcSavorAiming: arena.savorKit.npcAiming(),
    npcSavorRacing: arena.savorKit.npcRacing(),
    npcSavorLoanLive: arena.savorKit.npcLoanLive(),
    npcSavorWound: arena.savorKit.npcWound(),
    npcSavorStacks: arena.savorKit.npcStacks(),
    npcSavorCandies: arena.savorKit.npcCandiesOut(),
    npcSavorTargetDrained: arena.savorKit.npcTargetDrained(),
  };
}
