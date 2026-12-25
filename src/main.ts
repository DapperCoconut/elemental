import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { MenuScene } from './scenes/MenuScene';
import { ShopScene } from './scenes/ShopScene';
import { LabScene } from './scenes/LabScene';
import { ArenaScene } from './scenes/ArenaScene';
import { GameOverScene } from './scenes/GameOverScene';
import { LegendsScene } from './scenes/LegendsScene';
import { LegendsMapScene } from './scenes/LegendsMapScene';
import { PauseMenuScene } from './scenes/PauseMenuScene';
import { RealityPickScene } from './scenes/RealityPickScene';
import { CrateScene } from './scenes/CrateScene';
import { installCrateOpener } from './potions/CrateOpener';
import { RespiteScene } from './scenes/RespiteScene';
import { IslesSlotScene } from './isles/scenes/IslesSlotScene';
import { IslesJoinScene } from './isles/scenes/IslesJoinScene';
import { IsleWorldScene } from './isles/world/IsleWorldScene';
import { ShipyardScene } from './isles/sea/ShipyardScene';
import { OblivionScene } from './isles/sea/OblivionScene';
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
import { installPotionStrip } from './ui/bag/PotionStrip';
import { installQuestHotkey } from './quests/QuestHotkey';
import { HubScene } from './scenes/HubScene';
import { HubUiScene } from './scenes/HubUiScene';
import { HubPickScene } from './scenes/HubPickScene';
import { EncounterScene } from './scenes/EncounterScene';
import { installFastGraphics } from './render/FastGraphics';
import { installSceneWipe } from './ui/SceneWipe';
import { installSuperSampling, maskLogicalSize, LOGICAL_WIDTH, LOGICAL_HEIGHT, RENDER_SCALE } from './render/SuperSample';

installSuperSampling();
installFastGraphics();
installSceneWipe();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: LOGICAL_WIDTH * RENDER_SCALE,
  height: LOGICAL_HEIGHT * RENDER_SCALE,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  backgroundColor: '#0d0d1a',
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scene: [BootScene, TitleScene, MenuScene, ShopScene, LabScene, ArenaScene, GameOverScene, LegendsScene, LegendsMapScene, PauseMenuScene, RealityPickScene, CrateScene, RespiteScene, PotionBenchScene, OnlineLobbyScene, AchievementsScene, DisgracedLabScene, QuantumLabScene, AudioSettingsScene, StrongholdSetupScene, StrongholdScene, StrongholdJournalScene, RankedScene, RankedBanScene, RankedSelectScene, RankedIntermissionScene, EncounterScene, IslesSlotScene, IslesJoinScene, IsleWorldScene, ShipyardScene, OblivionScene, IslesResultScene, IslesGeneScene, IslesMapScene, IslesCutsceneScene, CrestScene, HubScene, HubUiScene, HubPickScene, QuestScene, QuestLogScene, JournalPreviewScene],
};

const game = new Phaser.Game(config);
maskLogicalSize(game.scale);
installQuestHotkey(game);
installPotionStrip(game);
installCrateOpener(game);

// Audio boots before the first scene so saved volumes are in place, but the
// browser will not actually start playback until the player's first click or
// keypress — `Sfx.init` installs the listeners that unlock it.
import { Sfx } from './audio';
Sfx.init();

// Debug handles for the browser console (and automated smoke tests)
import { Net } from './network/NetworkManager';
(window as unknown as { game: Phaser.Game; net: typeof Net }).game = game;
(window as unknown as { game: Phaser.Game; net: typeof Net }).net = Net;

document.addEventListener('contextmenu', (e) => e.preventDefault());

