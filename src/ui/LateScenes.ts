import Phaser from 'phaser';
import { islesReady, loadIsles } from '../isles/IslesLoad';

/**
 * The game arrives in three downloads, so the title screen does not wait for all of it: what the title needs, the rest
 * of the game (`src/game.ts`, fetched while the title is up), and the isles (`src/isles/content/all.ts`, fetched the first
 * time something needs them). `scene.start` and `scene.launch` hold a screen here until what it needs has come.
 */

let game: Promise<void> | null = null;
let installed = false;

/** Fetch the game behind the title screen, and add its scenes. Done once. */
export function gameReady(g: Phaser.Game): Promise<void> {
  game ??= import('../game').then((m) => { m.installGame(g); installed = true; });
  return game;
}

/** Screens that read the isles' content (`IslesRegistry`). Online play is here so both machines enter a run at the same moment. */
const ISLES = ['IslesSlotScene', 'IslesJoinScene', 'IsleWorldScene', 'ShipyardScene', 'OblivionScene', 'IslandScene', 'IslesResultScene', 'IslesGeneScene',
  'IslesMapScene', 'IslesCutsceneScene', 'HubScene', 'OnlineLobbyScene'];

function needsIsles(key: string, data: object | undefined): boolean {
  const d = (data ?? {}) as { mode?: string; isles?: unknown; hub?: unknown; secret?: unknown; bossId?: string };
  if (key === 'MenuScene') return d.mode === 'invasion';
  if (key === 'ArenaScene') return d.mode === 'invasion' || !!d.isles || !!d.hub || (!!d.secret && !['mountain', 'splice'].includes((d.secret as { id: string }).id)) || !!d.bossId?.startsWith('isle:');
  return ISLES.includes(key);
}

/** A plate over the canvas, shown only once the wait is long enough to notice. */
function cover(canvas: HTMLCanvasElement): { failed(): void; done(): void } {
  const box = canvas.getBoundingClientRect(), el = document.createElement('div');
  el.style.cssText = `position:fixed;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px;z-index:60;display:flex;`
    + 'align-items:center;justify-content:center;text-align:center;background:rgba(10,8,18,.86);color:#fff;'
    + `font:italic 900 ${Math.round(box.height * 0.05)}px "Arial Black",Impact,sans-serif;opacity:0;transition:opacity .15s`;
  el.textContent = 'LOADING';
  document.body.append(el);
  const show = window.setTimeout(() => { el.style.opacity = '1'; }, 150);
  return {
    // A browser remembers a download that failed, and an update to the site takes the old files away; a reload cures both.
    failed: () => {
      window.clearTimeout(show);
      el.textContent = 'COULD NOT LOAD. CLICK TO RELOAD';
      el.style.opacity = '1'; el.style.cursor = 'pointer';
      el.addEventListener('click', () => window.location.reload());
    },
    done: () => { window.clearTimeout(show); el.remove(); },
  };
}

let waiting = false;

/** Call once, after `installSceneWipe` and before the game is made. */
export function installLateScenes(): void {
  type Plugin = Phaser.Scenes.ScenePlugin;
  const proto = Phaser.Scenes.ScenePlugin.prototype;
  for (const how of ['start', 'launch'] as const) {
    const go = proto[how];
    proto[how] = function (this: Plugin, key?: string | Phaser.Scene, data?: object): Plugin {
      const to = typeof key === 'string' ? key : key?.scene.key;
      const isles = !!to && !islesReady() && needsIsles(to, data);
      const late = !!to && !installed && !(to in this.systems.game.scene.keys);
      if (!isles && !late) return go.call(this, key as string, data);
      // Already on the way somewhere; the first choice stands.
      if (waiting) return this;
      waiting = true;
      const { input } = this.scene, plate = cover(this.systems.game.canvas);
      input.enabled = false;
      void Promise.all([gameReady(this.systems.game), isles ? loadIsles() : null]).then(() => {
        waiting = false;
        plate.done();
        input.enabled = true;
        if (this.systems.settings.status < Phaser.Scenes.SHUTDOWN) go.call(this, key as string, data);
      }, (e: unknown) => { console.error('[load]', e); plate.failed(); });
      return this;
    };
  }
}
