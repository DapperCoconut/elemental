import Phaser from 'phaser';
import { drawBottle } from '../../potions/PotionArt';
import { bottleKey, getPotion } from '../../potions/PotionDefs';
import * as Potions from '../../potions/PotionSave';

/**
 * The potions you have drunk, top left on every screen until the fights they are for are fought, with the timed ones
 * counting down beside them. It is a small canvas laid over the game's, because it belongs to no scene; it also runs
 * the timed potions' clock, which only moves while something is being played.
 */

/** Nothing to do with potions, or nothing may lie over them. */
const HIDDEN = ['BootScene', 'IslesCutsceneScene', 'QuestLogScene', 'CrateScene', 'PotionBenchScene', 'RankedScene', 'RankedBanScene', 'RankedSelectScene', 'RankedIntermissionScene',
  'StrongholdScene', 'StrongholdSetupScene', 'StrongholdJournalScene', 'LegendsMapScene', 'OnlineLobbyScene', 'LabScene', 'DisgracedLabScene', 'CrestScene', 'IslesSlotScene', 'MountainPickScene', 'MountainScene', 'MountainBattleScene', 'GroveScene', 'KiriEndScene', 'ShipyardScene'];
/** Menus hold the clock. */
const HELD = ['BootScene', 'PauseMenuScene', 'QuestLogScene', 'CrateScene', 'AudioSettingsScene', 'JournalPreviewScene'];
/** Where the strip hangs. The corner itself is the BACK button's almost everywhere. */
const TOP: Record<string, number> = { ArenaScene: 74, IsleWorldScene: 104, OblivionScene: 104, HubScene: 104 };

const W = 330, H = 46, R = 13, STEP = 34;

/** The few Graphics calls `drawBottle` makes, on a 2D canvas. */
class Pen {
  private fill = ''; private stroke = ''; private w = 1;
  constructor(private readonly c: CanvasRenderingContext2D) {}
  private static css(col: number, a: number): string { return `rgba(${(col >> 16) & 255},${(col >> 8) & 255},${col & 255},${a})`; }
  fillStyle(col: number, a = 1): void { this.fill = Pen.css(col, a); }
  lineStyle(w: number, col: number, a = 1): void { this.w = w; this.stroke = Pen.css(col, a); }
  beginPath(): void { this.c.beginPath(); }
  fillPath(): void { this.c.fillStyle = this.fill; this.c.fill(); }
  strokePath(): void { this.c.strokeStyle = this.stroke; this.c.lineWidth = this.w; this.c.stroke(); }
  arc(x: number, y: number, r: number, a: number, b: number, back = false): void { this.c.arc(x, y, r, a, b, back); }
  slice(x: number, y: number, r: number, a: number, b: number, back = false): void { this.c.beginPath(); this.c.moveTo(x, y); this.c.arc(x, y, r, a, b, back); this.c.closePath(); }
  fillRect(x: number, y: number, w: number, h: number): void { this.c.fillStyle = this.fill; this.c.fillRect(x, y, w, h); }
  private shape(pts: number[], line = false): void {
    this.c.beginPath(); this.c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) this.c.lineTo(pts[i], pts[i + 1]);
    if (line) this.strokePath(); else { this.c.closePath(); this.fillPath(); }
  }
  fillTriangle(...p: number[]): void { this.shape(p); }
  lineBetween(...p: number[]): void { this.shape(p, true); }
  fillPoints(p: { x: number; y: number }[]): void { this.shape(p.flatMap((v) => [v.x, v.y])); }
  fillCircle(x: number, y: number, r: number): void { this.fillEllipse(x, y, r * 2, r * 2); }
  strokeCircle(x: number, y: number, r: number): void { this.strokeEllipse(x, y, r * 2, r * 2); }
  fillEllipse(x: number, y: number, w: number, h: number): void { this.c.beginPath(); this.c.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2); this.fillPath(); }
  strokeEllipse(x: number, y: number, w: number, h: number): void { this.c.beginPath(); this.c.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2); this.strokePath(); }
  fillRoundedRect(x: number, y: number, w: number, h: number, r: number | { tl: number; tr: number; bl: number; br: number }): void {
    const most = Math.min(w, h) / 2, c = typeof r === 'number' ? [r, r, r, r] : [r.tl, r.tr, r.br, r.bl];
    this.c.beginPath(); this.c.roundRect(x, y, w, h, c.map((v) => Math.min(v, most))); this.fillPath();
  }
}

const clock = (ms: number): string => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

interface Shown { key: string; label: string; warn?: boolean }

/** Everything working right now: what is drunk for coming fights, then what is on the clock. */
function working(): Shown[] {
  const over = Potions.drunk().length > Potions.potionLimit();
  const out: Shown[] = Potions.drunk().map((d) => ({ key: bottleKey(d.gamble ? ['gamble'] : d.parts, d.x ? 'x' : 'b'), label: `×${d.left}`, warn: over }));
  for (const [id, r] of Object.entries(Potions.timed())) if (getPotion(id)) out.push({ key: bottleKey([id], r.k > 1 ? 'x' : 'b'), label: clock(r.ms) });
  const pool = Potions.poolIsle();
  if (pool) out.push({ key: bottleKey(['sea'], 'b', pool), label: clock(Potions.poolMs()) });
  return out;
}

/** One side's canvas: yours hangs from the left edge, a rival's from the right. */
class Strip {
  private readonly el = document.createElement('canvas');
  private readonly c = this.el.getContext('2d')!;
  private readonly pen = new Pen(this.c);
  private was = '';

  constructor(private readonly right: boolean) {
    this.el.style.cssText = 'position:fixed;pointer-events:none;z-index:20;display:none';
    document.body.append(this.el);
  }

  show(list: Shown[], canvas: HTMLCanvasElement, top: number): void {
    const { el, c } = this;
    if (!list.length) { el.style.display = 'none'; this.was = ''; return; }
    const box = canvas.getBoundingClientRect(), k = box.width / 960, dpr = window.devicePixelRatio || 1;
    const sig = `${list.map((s) => s.key + s.label + s.warn).join()}|${k}|${dpr}|${box.left}|${box.top}|${top}`;
    el.style.display = 'block';
    if (sig === this.was) return;
    this.was = sig;
    el.style.left = `${box.left + (this.right ? 948 - W : 12) * k}px`; el.style.top = `${box.top + top * k}px`;
    el.style.width = `${W * k}px`; el.style.height = `${H * k}px`;
    el.width = Math.ceil(W * k * dpr); el.height = Math.ceil(H * k * dpr);
    c.scale(k * dpr, k * dpr);
    const step = Math.min(STEP, (W - 34) / Math.max(1, list.length - 1));
    list.forEach((s, i) => {
      const x = this.right ? W - 17 - i * step : 17 + i * step;
      drawBottle(this.pen as unknown as Phaser.GameObjects.Graphics, s.key, x, 17, R);
      if (!s.label) return;
      c.font = '700 10px "Trebuchet MS", "Segoe UI", Tahoma, sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round';
      c.lineWidth = 3; c.strokeStyle = 'rgba(8,6,14,0.9)'; c.strokeText(s.label, x, 42);
      c.fillStyle = s.warn ? '#ff7a8a' : '#f4f0ff'; c.fillText(s.label, x, 42);
    });
  }
}

type Fight = Phaser.Scene & { potionRound?: boolean; legends?: { you: { potions: string[] } } | null; foePotions?: string[] };

export function installPotionStrip(game: Phaser.Game): void {
  const mine = new Strip(false), theirs = new Strip(true), plain = (keys: string[] = []): Shown[] => keys.map((key) => ({ key, label: '' }));
  let last = performance.now();
  window.setInterval(() => {
    const live = game.scene.getScenes(true), keys = live.map((s) => s.scene.key);
    // A second at a time at most: a tab that was asleep has not been playing.
    const now = performance.now(), dt = Math.min(1000, now - last);
    last = now;
    if (keys.length && !document.hidden && !keys.some((k) => HELD.includes(k))) Potions.tickTimed(dt);

    const arena = live.find((s) => s.scene.key === 'ArenaScene') as Fight | undefined;
    // The Hub's counters and cards cover the corner.
    const covered = live.some((s) => s.scene.key === 'HubUiScene' && (s as Phaser.Scene & { isOpen?: boolean }).isOpen);
    // In the arena it shows only where potions count: `potionRound` is up from the start of such a fight to its end.
    const hide = !keys.length || covered || keys.some((k) => HIDDEN.includes(k)) || (!!arena && !arena.legends && !arena.potionRound);
    const top = Math.max(76, ...keys.map((key) => TOP[key] ?? 0));
    mine.show(hide ? [] : arena?.legends ? plain(arena.legends.you.potions) : working(), game.canvas, top);
    theirs.show(hide ? [] : plain(arena?.foePotions), game.canvas, top);
  }, 250);
}
