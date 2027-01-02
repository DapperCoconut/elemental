import { onMountain, type SecretRun } from '../boss/secret/SecretBoss';
import { shutBattle } from '../mountain/Battle';
import Phaser from 'phaser';
import { DEPTH, addPosterButton, addScrim, leanPoints, posterText } from '../ui';
import type { IslesFightPayload } from '../isles/IslesTypes';
import type { HubArena } from '../hub/HubDuel';
import type { HubArenaKit } from '../hub/HubArenaKit';
import type { LegendsFight } from '../legends/LegendsTypes';
import { spendPotionRound } from './arena/ArenaPotions';
import { settleFight } from '../legends/LegendsRun';

export class PauseMenuScene extends Phaser.Scene {
  private parentSceneKey = 'ArenaScene';

  constructor() {
    super({ key: 'PauseMenuScene' });
  }

  init(data: { parentSceneKey: string }): void {
    this.parentSceneKey = data.parentSceneKey ?? 'ArenaScene';
  }

  create(): void {
    const { width, height } = this.scale;

    const resume = () => {
      this.scene.resume(this.parentSceneKey);
      this.scene.stop();
    };

    // Walking out of a legend's fight is losing it.
    const legends = (this.scene.get(this.parentSceneKey) as unknown as { legends?: LegendsFight | null }).legends;

    const inHub = !!(this.scene.get(this.parentSceneKey) as unknown as { hub?: HubArena | null }).hub;
    const inDig = (this.scene.get(this.parentSceneKey) as unknown as { hub?: HubArena | null }).hub?.mode === 'dig';

    const exitToMenu = () => {
      // Walking out costs the round the fight would have.
      if (this.parentSceneKey === 'ArenaScene') spendPotionRound(this.scene.get('ArenaScene') as unknown as { potionRound: boolean });
      // A Ten Isles fight retreats to where you stood in the world rather than the duel menu.
      const isles = (this.scene.get(this.parentSceneKey) as unknown as { isles?: IslesFightPayload | null }).isles;
      const secret = (this.scene.get(this.parentSceneKey) as unknown as { secretRun?: SecretRun | null }).secretRun;
      const dug = (this.scene.get(this.parentSceneKey) as unknown as { hubKit?: HubArenaKit }).hubKit?.dig?.finishRun(false);
      this.scene.stop(this.parentSceneKey);
      this.scene.stop();
      if (dug) { this.scene.start('HaulScene', dug); return; }
      if (onMountain(secret)) { this.scene.stop('MountainBattleScene'); shutBattle(); this.scene.start('MountainScene', { at: secret!.id === 'mountain' ? 'left' : 'shrine' }); return; }
      if (secret) { this.scene.start('IsleWorldScene', { area: secret.area, pos: secret.pos }); return; }
      if (legends) {
        this.scene.start('LegendsMapScene', { slot: legends.slot, result: settleFight(legends, false) });
        return;
      }
      const hub = (this.scene.get(this.parentSceneKey) as unknown as { hub?: HubArena | null }).hub;
      if (hub) {
        this.scene.start('HubScene', { from: hub.mode === 'mine' ? 'mine' : hub.mode === 'void' || hub.mode === 'ball' ? hub.mode : 'duel' });
        return;
      }
      if (isles) {
        this.scene.start('IsleWorldScene', { area: isles.area, pos: isles.pos });
        return;
      }
      // Phaser only overwrites scene.settings.data when a truthy object is passed —
      // an empty object here (not omitted) clears any stale { mode: 'invasion' }
      // left over from a previous MenuScene launch.
      this.scene.start('MenuScene', {});
    };

    // The scrim is interactive, so nothing leaks through to the paused arena.
    addScrim(this, 0.62, DEPTH.modal);
    const g = this.add.graphics().setDepth(DEPTH.modal + 1), depth = DEPTH.modalContent;
    g.fillStyle(0x05040a, 0.86); g.fillPoints(leanPoints({ x: 210, y: height / 2, w: 640, h: height + 20 }), true, true);
    g.fillStyle(0xe8213c, 1); g.fillPoints(leanPoints({ x: 538, y: height / 2, w: 14, h: height + 20 }), true, true);
    g.fillStyle(0xffd24a, 1); g.fillPoints(leanPoints({ x: 554, y: height / 2, w: 6, h: height + 20 }), true, true);
    const title = posterText(this, 70, 150, 'PAUSED', { size: 88, ox: 0, stroke: 13, depth });
    const at = (y: number): number => 252 + (height / 2 - y) * 0.17;
    const buttons = [
      addPosterButton(this, { x: at(270), y: 270, w: 400, h: 86, label: 'RESUME', sub: 'ESC', size: 38, color: 0x16a34a, depth, onClick: resume }),
      addPosterButton(this, {
        x: at(368), y: 368, w: 400, h: 70, label: 'AUDIO', icon: 'speaker', size: 28, color: 0x0f9f86, depth,
        // Pausing this scene too keeps the pause menu on screen behind the panel
        // while stopping it from eating the panel's clicks.
        onClick: () => {
          this.scene.pause();
          this.scene.launch('AudioSettingsScene', { parentSceneKey: this.scene.key });
        },
      }),
      addPosterButton(this, { x: at(458), y: 458, w: 400, h: 70, label: legends ? 'GIVE UP (−1 LIFE)' : inDig ? 'GIVE UP (KEEP HALF)' : inHub ? 'BACK TO THE HUB' : 'EXIT TO MENU', icon: 'door', size: 26, color: 0xe8213c, depth, onClick: exitToMenu }),
    ];
    [title, ...buttons.map((b) => b.container)].forEach((o, i) => {
      const home = o.x;
      o.x = home - width;
      this.tweens.add({ targets: o, x: home, duration: 200, delay: i * 35, ease: 'Cubic.easeOut' });
    });

    this.input.keyboard!.on('keydown-ESC', resume);
  }
}
