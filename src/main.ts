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
import { GauntletIntermediaryScene } from './scenes/GauntletIntermediaryScene';
import { PauseMenuScene } from './scenes/PauseMenuScene';
import { CampaignSlotSelectScene } from './scenes/CampaignSlotSelectScene';
import { CampaignWorldMapScene } from './scenes/CampaignWorldMapScene';
import { CampaignWorldScene } from './scenes/CampaignWorldScene';
import { CampaignFightMenuScene } from './scenes/CampaignFightMenuScene';
import { CampaignShopScene } from './scenes/CampaignShopScene';
import { CampaignPortalScene } from './scenes/CampaignPortalScene';
import { CampaignElementSelectScene } from './scenes/CampaignElementSelectScene';
import { IslesSlotScene } from './isles/scenes/IslesSlotScene';
import { IslesJoinScene } from './isles/scenes/IslesJoinScene';
import { IsleWorldScene } from './isles/world/IsleWorldScene';
import { IslesResultScene } from './isles/scenes/IslesResultScene';
import { IslesInventoryScene } from './isles/scenes/IslesInventoryScene';
import { CrestScene } from './scenes/CrestScene';
import { IslesGeneScene } from './isles/scenes/IslesGeneScene';
import { IslesMapScene } from './isles/scenes/IslesMapScene';
import { IslesCutsceneScene } from './isles/scenes/IslesCutsceneScene';
import { InventoryScene } from './scenes/InventoryScene';
import { VaultScene } from './scenes/VaultScene';
import { OnlineLobbyScene } from './scenes/OnlineLobbyScene';
import { AchievementsScene } from './scenes/AchievementsScene';
import { DisgracedLabScene } from './scenes/DisgracedLabScene';
import { QuantumLabScene } from './scenes/QuantumLabScene';
import { AudioSettingsScene } from './scenes/AudioSettingsScene';
import { DialogueScene } from './scenes/DialogueScene';
import { StrongholdSetupScene } from './scenes/StrongholdSetupScene';
import { StrongholdScene } from './scenes/StrongholdScene';
import { StrongholdJournalScene } from './scenes/StrongholdJournalScene';
import { RankedScene } from './scenes/RankedScene';
import { RankedBanScene } from './scenes/RankedBanScene';
import { RankedSelectScene } from './scenes/RankedSelectScene';
import { RankedIntermissionScene } from './scenes/RankedIntermissionScene';
import { QuestScene } from './scenes/QuestScene';
import { QuestLogScene } from './scenes/QuestLogScene';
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
  scene: [BootScene, TitleScene, MenuScene, ShopScene, LabScene, ArenaScene, GameOverScene, LegendsScene, LegendsMapScene, GauntletIntermediaryScene, PauseMenuScene, CampaignSlotSelectScene, CampaignWorldMapScene, CampaignWorldScene, CampaignFightMenuScene, CampaignShopScene, CampaignPortalScene, CampaignElementSelectScene, InventoryScene, VaultScene, OnlineLobbyScene, AchievementsScene, DisgracedLabScene, QuantumLabScene, AudioSettingsScene, DialogueScene, StrongholdSetupScene, StrongholdScene, StrongholdJournalScene, RankedScene, RankedBanScene, RankedSelectScene, RankedIntermissionScene, EncounterScene, IslesSlotScene, IslesJoinScene, IsleWorldScene, IslesResultScene, IslesInventoryScene, IslesGeneScene, IslesMapScene, IslesCutsceneScene, CrestScene, HubScene, HubUiScene, HubPickScene, QuestScene, QuestLogScene],
};

const game = new Phaser.Game(config);
maskLogicalSize(game.scale);
installQuestHotkey(game);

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

