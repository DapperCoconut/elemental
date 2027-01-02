import type Phaser from 'phaser';
import { MenuScene } from './scenes/MenuScene';
import { ShopScene } from './scenes/ShopScene';
import { LabScene } from './scenes/LabScene';
import { ArenaScene } from './scenes/ArenaScene';
import { GameOverScene } from './scenes/GameOverScene';
import { LegendsScene } from './scenes/LegendsScene';
import { LegendsMapScene } from './scenes/LegendsMapScene';
import { PauseMenuScene } from './scenes/PauseMenuScene';
import { MountainPickScene } from './mountain/MountainPickScene';
import { MountainScene } from './mountain/MountainScene';
import { MountainBattleScene } from './mountain/MountainBattleScene';
import { GroveScene } from './mountain/GroveScene';
import { KiriEndScene } from './mountain/KiriEndScene';
import { CrateScene } from './scenes/CrateScene';
import { RespiteScene } from './scenes/RespiteScene';
import { IslesSlotScene } from './isles/scenes/IslesSlotScene';
import { IslesJoinScene } from './isles/scenes/IslesJoinScene';
import { IsleWorldScene } from './isles/world/IsleWorldScene';
import { ShipyardScene } from './isles/sea/ShipyardScene';
import { OblivionScene } from './isles/sea/OblivionScene';
import { IslandScene } from './skills/seafaring/IslandScene';
import { IslesResultScene } from './isles/scenes/IslesResultScene';
import { CrestScene } from './scenes/CrestScene';
import { IslesGeneScene } from './isles/scenes/IslesGeneScene';
import { IslesMapScene } from './isles/scenes/IslesMapScene';
import { IslesCutsceneScene } from './isles/scenes/IslesCutsceneScene';
import { OnlineLobbyScene } from './scenes/OnlineLobbyScene';
import { AchievementsScene } from './scenes/AchievementsScene';
import { DisgracedLabScene } from './scenes/DisgracedLabScene';
import { QuantumLabScene } from './scenes/QuantumLabScene';
import { AudioSettingsScene } from './scenes/AudioSettingsScene';
import { StrongholdSetupScene } from './scenes/StrongholdSetupScene';
import { StrongholdScene } from './scenes/StrongholdScene';
import { StrongholdJournalScene } from './scenes/StrongholdJournalScene';
import { RankedScene } from './scenes/RankedScene';
import { RankedBanScene } from './scenes/RankedBanScene';
import { RankedSelectScene } from './scenes/RankedSelectScene';
import { RankedIntermissionScene } from './scenes/RankedIntermissionScene';
import { QuestScene } from './scenes/QuestScene';
import { QuestLogScene } from './scenes/QuestLogScene';
import { JournalPreviewScene } from './scenes/JournalPreviewScene';
import { PotionBenchScene } from './scenes/PotionBenchScene';
import { HubScene } from './scenes/HubScene';
import { HubUiScene } from './scenes/HubUiScene';
import { HubPickScene } from './scenes/HubPickScene';
import { EncounterScene } from './scenes/EncounterScene';
import { HauntMapScene } from './night/duel/HauntMapScene';
import { HauntOfficeScene } from './night/duel/HauntOfficeScene';
import { NightScene } from './night/NightScene';
import { HighLabScene } from './highlab/HighLabScene';
import { installCrateOpener } from './potions/CrateOpener';
import { installQuestHotkey } from './quests/QuestHotkey';
import { HaulScene } from './skills/mine/HaulScene';
import { installSkillNews } from './ui/bag/SkillNews';
import { installPotionStrip } from './ui/bag/PotionStrip';
import { Net } from './network/NetworkManager';

/**
 * The whole game behind the title screen. It is a download of its own, fetched by `main.ts` while the title is up, so
 * only `BootScene`, `TitleScene` and what they import are waited for. A new scene goes in this list, never in `main.ts`.
 */

/** In drawing order: a later scene lies over an earlier one. */
const SCENES = { MenuScene, ShopScene, LabScene, GroveScene, KiriEndScene, ArenaScene, MountainScene, MountainBattleScene, HauntOfficeScene, HauntMapScene, GameOverScene, LegendsScene, LegendsMapScene, PauseMenuScene, MountainPickScene, CrateScene, RespiteScene, PotionBenchScene, OnlineLobbyScene, AchievementsScene, DisgracedLabScene, QuantumLabScene, AudioSettingsScene, StrongholdSetupScene, StrongholdScene, StrongholdJournalScene, RankedScene, RankedBanScene, RankedSelectScene, RankedIntermissionScene, EncounterScene, IslesSlotScene, IslesJoinScene, IsleWorldScene, ShipyardScene, OblivionScene, IslandScene, IslesResultScene, HaulScene, IslesGeneScene, IslesMapScene, IslesCutsceneScene, CrestScene, HubScene, HubUiScene, HubPickScene, QuestScene, NightScene, QuestLogScene, JournalPreviewScene, HighLabScene };

export function installGame(game: Phaser.Game): void {
  // Every scene's key is its class name. (Spelled as keys here: a build shortens the classes' own names.)
  for (const [key, scene] of Object.entries(SCENES)) game.scene.add(key, scene, false);
  installQuestHotkey(game);
  installPotionStrip(game);
  installSkillNews(game);
  installCrateOpener(game);
  (window as unknown as { net: typeof Net }).net = Net;
}
