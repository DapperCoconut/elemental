import Phaser from 'phaser';
import { Net } from '../network/NetworkManager';
import { showToast } from '../ui/Text';
import { hasNews, nextNews } from './Quests';

/**
 * The two things about quests that belong to no scene: TAB opens the log over whatever is on, and progress is told on
 * the next menu that will hold still for it.
 */

/** The Ten Isles use TAB for the bag, so there the log is J (and a button in the bar). */
const ISLES = ['IsleWorldScene', 'IslesInventoryScene', 'IslesMapScene', 'IslesGeneScene', 'IslesResultScene'];
const NEVER = ['BootScene', 'IslesCutsceneScene', 'DialogueScene'];
/** Fights say nothing about quests until they are over. */
const QUIET = [...NEVER, 'ArenaScene', 'StrongholdScene', 'PauseMenuScene', 'QuestLogScene', 'AudioSettingsScene'];

type Held = Phaser.Scene & { pausedAt?: number; gameEnded?: boolean; isOnline?: boolean; ownsTab?(): boolean; close?(): void };

const running = (game: Phaser.Game): Held[] => game.scene.getScenes(true) as Held[];

/** Open the log over what is running, or do nothing when it cannot wait. */
export function openQuestLog(game: Phaser.Game): boolean {
  const live = running(game), top = live[live.length - 1];
  if (!top || live.some((s) => NEVER.includes(s.scene.key) || s.scene.key === 'QuestLogScene')) return false;
  // Another person is waiting on the other end: no holding the game, and no menu over a live fight.
  const isles = ISLES.includes(top.scene.key);
  if ((Net.connected && !isles) || live.some((s) => s.isOnline && s.scene.key === 'ArenaScene')) return false;
  if (live.some((s) => (s.scene.key === 'ArenaScene' && s.gameEnded) || s.ownsTab?.())) return false;
  for (const s of live) {
    // The arena's cooldowns run on the wall clock; its own pause menu sets this too.
    if (s.scene.key === 'ArenaScene') s.pausedAt = Date.now();
    s.scene.pause();
  }
  top.scene.launch('QuestLogScene', {
    // A frame late: the ESC that shut the log is still in the queue, and would open whatever ESC opens down there.
    onClosed: () => game.events.once(Phaser.Core.Events.POST_STEP, () => {
      for (const s of live) if (s.sys.isPaused()) { s.input.keyboard?.resetKeys(); s.sys.resume(); }
    }),
  });
  game.scene.bringToTop('QuestLogScene');
  return true;
}

export function installQuestHotkey(game: Phaser.Game): void {
  window.addEventListener('keydown', (e) => {
    if ((e.code !== 'Tab' && e.code !== 'KeyJ') || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    const focus = document.activeElement;
    if (focus instanceof HTMLInputElement || focus instanceof HTMLTextAreaElement) return;
    const live = running(game), log = live.find((s) => s.scene.key === 'QuestLogScene');
    const inIsles = [...live, ...(log ? game.scene.getScenes(false) as Held[] : [])].some((s) => ISLES.includes(s.scene.key) && (s.sys.isActive() || s.sys.isPaused()));
    if (log) { if (e.code === 'Tab' || inIsles) { e.preventDefault(); log.close?.(); } return; }
    if ((e.code === 'KeyJ') !== inIsles) { if (e.code === 'Tab' && !inIsles) e.preventDefault(); return; }
    if (openQuestLog(game) || e.code === 'Tab') { if (!live.some((s) => s.ownsTab?.())) e.preventDefault(); }
  }, true);

  // One line at a time, on a scene that has been up for at least a beat.
  let seen = '', quietUntil = 0;
  window.setInterval(() => {
    if (!hasNews()) return;
    const live = running(game), top = live[live.length - 1], key = top?.scene.key ?? '';
    if (!top || live.some((s) => QUIET.includes(s.scene.key))) { seen = ''; return; }
    if (key !== seen) { seen = key; return; }
    if (Date.now() < quietUntil) return;
    const n = nextNews()!;
    showToast(top, n.text, { accent: n.accent, y: 84, holdMs: 2800 }).setScrollFactor(0);
    quietUntil = Date.now() + 3300;
  }, 500);
}
