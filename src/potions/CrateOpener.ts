import Phaser from 'phaser';
import * as IslesSave from '../isles/IslesSave';
import { Net } from '../network/NetworkManager';
import { holdScenes, ISLES, QUIET } from '../quests/QuestHotkey';
import { crates } from './PotionSave';

/**
 * Nobody carries crates: whatever pays one just calls `giveCrate`, and this opens it over the screen it was paid on.
 * One paid where nothing may be held (a fight, somebody talking, a fish on the line) opens as soon as that is over.
 */

type Waiting = Phaser.Scene & { crateWait?(): boolean; ownsTab?(): boolean };

/** Let the sale, the toast or the harvest be seen first, and a result be read. */
const BEAT = 500, RESULT_BEAT = 1500;
const RESULTS = ['GameOverScene', 'IslesResultScene'];
const NEVER = [...QUIET, 'JournalPreviewScene', 'OnlineLobbyScene', 'HaulScene'];

export function installCrateOpener(game: Phaser.Game): void {
  let was = '', calm = 0;
  game.events.on(Phaser.Core.Events.POST_STEP, (_now: number, dt: number) => {
    if (!Object.keys(crates()).length) { calm = 0; return; }
    const live = game.scene.getScenes(true) as Waiting[], top = live[live.length - 1], keys = live.map((s) => s.scene.key);
    const isles = !!top && ISLES.includes(top.scene.key), focus = document.activeElement;
    const wait = !top || keys.some((k) => NEVER.includes(k)) || (Net.connected && !isles) || live.some((s) => (s.crateWait ? s.crateWait() : s.ownsTab?.()))
      || focus instanceof HTMLInputElement || focus instanceof HTMLTextAreaElement;
    if (wait || keys.join() !== was) { was = wait ? '' : keys.join(); calm = 0; return; }
    calm += dt;
    if (calm < (keys.some((k) => RESULTS.includes(k)) ? RESULT_BEAT : BEAT)) return;
    was = ''; calm = 0;
    top.scene.launch('CrateScene', { campaign: isles && IslesSave.hasActive(), done: holdScenes(game, live) });
    game.scene.bringToTop('CrateScene');
  });
}
