import Phaser from 'phaser';
import { Sfx } from '../../audio';
import { FONT_DISPLAY, FONT_UI, addPosterButton, posterText } from '../../ui';
import { portrait } from '../NightArt';
import type { Night } from '../Night';
import { NightScene, type NightData } from '../NightScene';
import { theFive } from '../entities';
import { artReady, bakeAhead } from './HauntArt';
import type { HauntDuel } from './HauntDuel';

/**
 * The chair, for whoever Fear has haunted: the night game itself, over a fight that has stopped. No briefing to sit
 * through and no losing it: what gets in lunges, hurts, and goes home, and the night goes on to six.
 */
const INTRO_S = 6;
const SHORT = [
  ['Eyes in a doorway', 'shut that door till they go'], ['A shriek and a red lamp', 'shut that door now'], ['Scrabbling in a grate', 'its heater: 1, 2 or 3'],
  ['One in each doorway', 'light them, shut the one with a shadow'], ['A moth at the desk', 'lamp off, sit in the dark'],
];

export class HauntOfficeScene extends NightScene {
  private duel!: HauntDuel; private intro = 0; private count: Phaser.GameObjects.Text | null = null;
  constructor() { super('HauntOfficeScene'); this.scareS = 0.8; }
  init(d: NightData & { duel?: HauntDuel }): void { this.duel = d.duel!; this.hard = false; this.back = undefined; this.won = undefined; }
  create(): void { this.open(); this.intro = INTRO_S; Sfx.play('fear-door', { rate: 0.6 }); this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.setDefaultCursor('default')); }

  protected bake(): Generator<void, void> { const scene = this; return (function* () { while ((scene.ready = artReady()) < 1) { bakeAhead(scene, 0); yield; } })(); }
  protected rules(): Night { return this.duel.night!; }
  /** Nothing here is ever left early: Fear is on the other side of it. */
  leave(): void { /* It ends at six. */ }
  protected lost(): void { this.mode = 'play'; this.grain.setDepth(6).setAlpha(0.045); for (const l of this.lunge) l.destroy(); this.lunge = []; this.cameras.main.fadeIn(350, 40, 0, 0); }
  protected dawn(): void { /* The kit shuts the scene. */ }
  protected tell(): void { /* The card before the clock said it. */ }

  protected brief(): void {
    const c = this.card = this.add.container(0, 0).setDepth(60), g = this.add.graphics(); c.add(g); g.fillStyle(0x06040a, 1); g.fillRect(0, 0, 960, 640);
    const txt = (x: number, y: number, s: string, size: number, color: string, font = FONT_UI): Phaser.GameObjects.Text => { const t = this.add.text(x, y, s, { fontFamily: font, fontSize: `${size}px`, color }).setOrigin(0.5); c.add(t); return t; };
    c.add(posterText(this, 480, 74, 'KEEP THEM OUT UNTIL 6 AM', { size: 42, max: 880 }));
    txt(480, 124, 'Fear is choosing where they go. Whatever gets in hurts you.', 17, '#c9b8e8');
    theFive().forEach((e, i) => {
      const x = 108 + i * 186, key = `night-face-${e.id}`; g.fillStyle(0x15111d, 1); g.fillRoundedRect(x - 86, 162, 172, 236, 8); g.lineStyle(1.5, 0x4a3c66, 1); g.strokeRoundedRect(x - 86, 162, 172, 236, 8);
      portrait(this, key, e, { longlegs: 'stand', sprinter: 'sitting', skitter: 'crouch', twins: 'real', lightsout: 'open' }[e.id], 84, 70, { longlegs: 2.9, sprinter: 1.45, skitter: 0.95, twins: 1.15, lightsout: 2.3 }[e.id]); c.add(this.add.image(x, 214, key).setScale(1.25));
      txt(x, 280, e.name.replace(/^the /, 'The '), 18, '#e8e2d4', FONT_DISPLAY); for (const [y, s, col] of [[316, SHORT[i][0], '#a49cb4'], [360, SHORT[i][1], '#cfe8d4']] as const) txt(x, y, s, 14, col).setWordWrapWidth(156).setAlign('center');
    });
    ([['A   D', 'doors'], ['Q   E', 'hold: door lights'], ['1  2  3', 'heaters'], ['L', 'lamp'], ['SPACE', 'monitor'], ['MOUSE', 'look round']] as const).forEach(([k, s], i) => { const x = 105 + i * 150; g.fillStyle(0x2c2440, 1); g.fillRoundedRect(x - 44, 430, 88, 34, 6); txt(x, 447, k, 16, '#ffffff', FONT_DISPLAY); txt(x, 482, s, 14, '#b8b2c2'); });
    txt(480, 522, 'All of it drains the battery. At 0% the doors open.', 15, '#b8b2c2');
    this.count = txt(480, 574, '', 24, '#ffd46a', FONT_DISPLAY); this.bar = this.add.rectangle(280, 606, 1, 5, 0x8a5ac8).setOrigin(0, 0.5); c.add(this.bar);
  }
  begin(): void {
    if (this.mode !== 'bake' || this.ready < 1 || this.duel.started) return;
    // Somebody else is waiting on the other machine, so nobody may dawdle; a bot can be started at once.
    super.begin(); this.later = null; this.duel.started = true;
  }
  protected pause(on: boolean): void {
    // Only against a bot, and only to stop: there is no way out but six o'clock.
    if (this.duel.o.remote) return; this.paused = on; this.card?.destroy(); this.card = null; if (!on) return;
    const c = this.card = this.add.container(0, 0).setDepth(80); c.add(this.add.rectangle(480, 320, 960, 640, 0x040308, 0.82).setInteractive()); c.add(posterText(this, 480, 230, 'PAUSED', { size: 46 }));
    c.add(addPosterButton(this, { x: 480, y: 340, w: 260, h: 54, label: 'RESUME', color: 0x4a6a5a, depth: 81, onClick: () => this.pause(false) }).container);
  }

  update(t: number, delta: number): void {
    if (this.duel.closed) return; const dt = Math.min(0.05, delta / 1000);
    if (this.mode === 'bake') {
      super.update(t, delta); this.duel.wait(dt); this.intro -= dt; if (this.bar) this.bar.width = 400 * Math.min(1, 1 - Math.max(0, this.intro) / INTRO_S, this.ready);
      this.count?.setText(this.ready < 1 ? 'The lights are coming on...' : this.duel.o.remote ? `${Math.max(1, Math.ceil(this.intro))}` : `${Math.max(1, Math.ceil(this.intro))}     SPACE to start now`);
      if (this.intro <= 0) this.begin(); return;
    }
    bakeAhead(this, 4);
    if (this.mode !== 'play' || this.paused) { super.update(t, delta); return; }
    const had = this.duel.bitten.length; this.duel.think(dt); super.update(t, delta); const over = this.night.won; this.duel.settle(dt);
    if (!over && !this.duel.closed && this.duel.bitten.length > had) this.caught(this.duel.bitten[this.duel.bitten.length - 1]);
  }
  protected key(e: KeyboardEvent): void {
    if (this.mode === 'bake' && this.duel.o.remote) return;
    super.key(e);
  }
}
