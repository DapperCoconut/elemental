import Phaser from 'phaser';

/**
 * The colour wipe between menus: three leaning bars sweep over the screen, the scene changes behind them, and they
 * sweep on off the far side.
 *
 * The bars are HTML over the canvas, moved by the browser's compositor, so a scene that takes a moment to build does not
 * make them stutter. They only answer a click or a key press: a `scene.start` the game makes by itself (or a test
 * script) happens at once, as it always has.
 */

/** Every menu, and the colour it is wiped in with. A scene that is not here is never wiped to or from. */
const MENUS: Record<string, string> = {
  TitleScene: '#ff6a1e', MenuScene: '#e8213c', EncounterScene: '#e8213c', GameOverScene: '#ffc44d', CampaignElementSelectScene: '#ff7a2f',
  RankedScene: '#d9a441', RankedBanScene: '#e8213c', RankedSelectScene: '#d9a441', RankedIntermissionScene: '#d9a441',
  OnlineLobbyScene: '#17c3a2', StrongholdSetupScene: '#3f86f0', IslesSlotScene: '#ff7a2f', CampaignSlotSelectScene: '#ff7a2f',
  LegendsScene: '#e0a92e', LegendsMapScene: '#e0a92e', CrestScene: '#ff7a2f',
  ShopScene: '#3aa9e8', LabScene: '#8a4bf0', DisgracedLabScene: '#8a4bf0', QuantumLabScene: '#8a4bf0',
  AchievementsScene: '#e0a92e', QuestScene: '#c98a45', VaultScene: '#e0a92e', HubScene: '#17c3a2',
};

const COVER_MS = 190, REVEAL_MS = 260, STAGGER_MS = 40;
/** A start this soon after a press was that press's doing. */
const ANSWERS_MS = 120;

let pending = false;
let lastPress = -Infinity;

function sweep(canvas: HTMLCanvasElement, color: string): { covered: Promise<void>; reveal(): void } {
  const box = canvas.getBoundingClientRect(), host = document.createElement('div');
  host.style.cssText = `position:fixed;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px;overflow:hidden;pointer-events:none;z-index:50`;
  // Wide enough that a leaning bar still covers both corners.
  const bars = [color, '#ffffff', '#0a0812'].map((c, i) => {
    const bar = document.createElement('div');
    bar.style.cssText = `position:absolute;top:0;left:-20%;width:140%;height:100%;background:${c};transform:translateX(-130%) skewX(-10deg)`;
    host.append(bar);
    bar.animate([{ transform: 'translateX(-130%) skewX(-10deg)' }, { transform: 'translateX(0) skewX(-10deg)' }],
      { duration: COVER_MS, delay: i * STAGGER_MS, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' });
    return bar;
  });
  document.body.append(host);
  const wait = (ms: number): Promise<void> => new Promise((r) => { window.setTimeout(r, ms); });
  return {
    covered: wait(COVER_MS + STAGGER_MS * 2),
    reveal: () => {
      [...bars].reverse().forEach((bar, i) => bar.animate([{ transform: 'translateX(0) skewX(-10deg)' }, { transform: 'translateX(130%) skewX(-10deg)' }],
        { duration: REVEAL_MS, delay: i * STAGGER_MS, easing: 'cubic-bezier(.5,0,.7,1)', fill: 'forwards' }));
      void wait(REVEAL_MS + STAGGER_MS * 3).then(() => host.remove());
    },
  };
}

/** Teach `scene.start` to wipe when a press moves the player from one menu to another. Call once, before the game is made. */
export function installSceneWipe(): void {
  const press = (): void => { lastPress = performance.now(); };
  for (const type of ['pointerdown', 'mousedown', 'touchstart', 'keydown']) window.addEventListener(type, press, true);

  type Plugin = Phaser.Scenes.ScenePlugin;
  const proto = Phaser.Scenes.ScenePlugin.prototype, start = proto.start;
  proto.start = function (this: Plugin, key?: string | Phaser.Scene, data?: object): Plugin {
    const to = typeof key === 'string' ? key : key?.scene.key, from = this.key;
    // The screen is already covered on its way somewhere; the first choice stands.
    if (pending && from in MENUS && !!to && to in MENUS) return this;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!to || to === from || !(to in MENUS) || !(from in MENUS) || still || performance.now() - lastPress > ANSWERS_MS) {
      return start.call(this, key as string, data);
    }
    pending = true;
    const { game } = this.systems, wipe = sweep(game.canvas, MENUS[to]);
    // The old menu is on its way out: it takes no more clicks.
    this.scene.input.enabled = false;
    void wipe.covered.then(() => {
      pending = false;
      this.scene.input.enabled = true;
      // Something else ended this menu while it was being covered (an online host starting the match): leave it be.
      if (this.systems.settings.status < Phaser.Scenes.SHUTDOWN) start.call(this, key as string, data);
      // One frame to queue the change, one to build the new scene and draw it.
      let frames = 0;
      const shown = (): void => { if (++frames < 3) return; game.events.off(Phaser.Core.Events.POST_RENDER, shown); wipe.reveal(); };
      game.events.on(Phaser.Core.Events.POST_RENDER, shown);
    });
    return this;
  };
}
