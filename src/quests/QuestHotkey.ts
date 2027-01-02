import Phaser from 'phaser';
import { Net } from '../network/NetworkManager';
import { showToast } from '../ui/Text';
import { hasNews, nextNews } from './Quests';
import * as IslesSave from '../isles/IslesSave';
import type { LogTab } from '../scenes/QuestLogScene';
import type { BagPlace } from '../ui/bag/Bag';
import type { SplashHand } from '../potions/SplashHand';

/**
 * The two things about quests that belong to no scene: TAB opens the log over whatever is on, and progress is told on
 * the next menu that will hold still for it.
 */

/** In the Ten Isles J opens the log on its quests. */
export const ISLES = ['IsleWorldScene', 'IslesMapScene', 'IslesGeneScene', 'IslesResultScene', 'OblivionScene', 'IslandScene'];
const NEVER = ['BootScene', 'IslesCutsceneScene', 'PotionBenchScene', 'RespiteScene', 'NightScene', 'HauntOfficeScene', 'HauntMapScene', 'HighLabScene', 'MountainScene', 'MountainBattleScene', 'GroveScene', 'KiriEndScene'];
/** Fights say nothing about quests until they are over. */
export const QUIET = [...NEVER, 'ArenaScene', 'OblivionScene', 'IslandScene', 'StrongholdScene', 'PauseMenuScene', 'QuestLogScene', 'CrateScene', 'PotionBenchScene', 'AudioSettingsScene'];

type Held = Phaser.Scene & { pausedAt?: number; gameEnded?: boolean; isOnline?: boolean; ownsTab?(): boolean; close?(): void; splashHand?: SplashHand | null };

const running = (game: Phaser.Game): Held[] => game.scene.getScenes(true) as Held[];

/** Stops these scenes for an overlay. Call what it returns when the overlay has shut. */
export function holdScenes(game: Phaser.Game, live: readonly Phaser.Scene[], after?: () => void): () => void {
  for (const s of live) s.scene.pause();
  // A frame late: the ESC that shut the overlay is still in the queue, and would open whatever ESC opens down there.
  return () => game.events.once(Phaser.Core.Events.POST_STEP, () => {
    for (const s of live) if (s.sys.isPaused()) { s.input.keyboard?.resetKeys(); s.sys.resume(); }
    after?.();
  });
}

/** Open the log over what is running, or do nothing when it cannot wait. */
export function openQuestLog(game: Phaser.Game, tab: LogTab = 'inventory'): boolean {
  const live = running(game), top = live[live.length - 1];
  if (!top || live.some((s) => NEVER.includes(s.scene.key) || s.scene.key === 'QuestLogScene')) return false;
  // Another person is waiting on the other end: no holding the game, and no menu over a live fight.
  const isles = ISLES.includes(top.scene.key);
  if ((Net.connected && !isles) || live.some((s) => s.isOnline && s.scene.key === 'ArenaScene')) return false;
  if (live.some((s) => (s.scene.key === 'ArenaScene' && s.gameEnded) || s.ownsTab?.())) return false;
  // The arena's cooldowns run on the wall clock; its own pause menu sets this too.
  for (const s of live) if (s.scene.key === 'ArenaScene') s.pausedAt = Date.now();
  const has = (k: string): boolean => live.some((s) => s.scene.key === k), hub = has('HubScene');
  const place: BagPlace = has('ArenaScene') || has('StrongholdScene') ? 'fight' : isles ? 'campaign' : hub ? 'hub' : 'menu';
  const campaign = (isles || hub) && IslesSave.hasActive(), was = campaign ? IslesSave.S().element : '';
  top.scene.launch('QuestLogScene', {
    tab, place, campaign, splash: live.find((s) => s.splashHand)?.splashHand ?? null,
    onClosed: holdScenes(game, live, () => {
      // Somebody else walks out of the menu: the isle is built again around them. (At sea there is only the ship to see.)
      if (isles && campaign && IslesSave.S().element !== was && !has('OblivionScene')) { const s = IslesSave.S(); game.scene.getScene('IsleWorldScene').scene.restart({ area: s.area, pos: s.pos }); }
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
    if (e.code === 'KeyJ' && !inIsles) return;
    if (openQuestLog(game, e.code === 'KeyJ' ? 'campaign' : 'inventory') || e.code === 'Tab') { if (!live.some((s) => s.ownsTab?.())) e.preventDefault(); }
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
