/// <reference types="vite/client" />
import Phaser from 'phaser';
import { isNewPlayer } from './data/FirstSteps';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { installFastGraphics } from './render/FastGraphics';
import { installSceneWipe } from './ui/SceneWipe';
import { gameReady, installLateScenes } from './ui/LateScenes';
import { installSuperSampling, maskLogicalSize, LOGICAL_WIDTH, LOGICAL_HEIGHT, RENDER_SCALE } from './render/SuperSample';

// Before anything writes a save of its own: a browser with no save at all is a new player's.
isNewPlayer();

installSuperSampling();
installFastGraphics();
installSceneWipe();
installLateScenes();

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
  scene: [BootScene, TitleScene],
};

const game = new Phaser.Game(config);
maskLogicalSize(game.scale);

// Audio boots before the first scene so saved volumes are in place, but the
// browser will not actually start playback until the player's first click or
// keypress — `Sfx.init` installs the listeners that unlock it.
import { Sfx } from './audio';
Sfx.init();

// The rest of the game follows while the title screen is up. The debug handle appears once everything is in, so a test
// that waits for `window.game` can start any scene; on the dev server that includes the isles.
void gameReady(game).then(async () => {
  if (import.meta.env.DEV) await (await import('./isles/IslesLoad')).loadIsles();
  (window as unknown as { game: Phaser.Game }).game = game;
}).catch((e: unknown) => console.error('[load]', e)); // The next screen the player opens says so, and offers a reload.

document.addEventListener('contextmenu', (e) => e.preventDefault());

