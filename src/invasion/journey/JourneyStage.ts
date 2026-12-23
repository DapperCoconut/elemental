import Phaser from 'phaser';
import { getArea } from '../../isles/IslesRegistry';
import { dim, hashStr, mixC, mulberry, type G } from '../../isles/art/IsleArt';
import { drawNpc } from '../../isles/world/NpcArt';
import type { Cond } from '../../isles/IslesTypes';
import type { Fighter } from '../../entities/Fighter';
import type { Husk } from '../Husk';
import { isleHusk, type HuskRole, type Paint, type Rule, type View } from './JourneyScript';
import type { JourneyNav } from './JourneyNav';
import { NAV_H, NAV_W, PLAY } from './JourneyNav';
import { bombsAt, BOMB_WARN, frontRect, jetPhase } from './JourneyHazards';
import {
  flame, paintBarricade, paintBlocker, paintCannon, paintCrate, paintDecor, paintItem, paintLiveDecor, paintNote, paintStation, paintWagon, wheel,
} from './JourneyProps';
import {
  T_CARRIED, T_DELIVERED, T_DONE, T_GROUND, T_LIVE, type DecorDef, type JourneyDef, type LayerId, type NetJourneyState, type NpcLook, type Pt, type Rect, type ScreenDef, type StepDef,
} from './JourneyTypes';

const W = NAV_W, H = NAV_H;
/** Brandmark's handcar was drawn for a smaller room: it sits in the middle of this one. */
const TX = (W - 960) / 2, TY = (H - 640) / 2;
/** The game draws at twice its logical size; the bake matches it. */
const K = 2;

/** The isle as it stood: nobody has done any quests here, and nobody is going to. */
function cold(c: Cond): boolean {
  if ('not' in c) return !cold(c.not);
  if ('all' in c) return c.all.every(cold);
  if ('any' in c) return c.any.some(cold);
  return 'fall' in c ? !c.fall : false;
}

export interface StageView {
  st: NetJourneyState;
  step: StepDef | null;
  nav: JourneyNav;
  /** Every rule in play, in order. */
  layers: { l: LayerId; rule: Rule; view: View }[];
  player: Fighter;
  /** Where a carrier is, by id (a player's slot, or 10 + a bot's index). */
  carrier(id: number): Pt | null;
  husks: Husk[];
  time: number;
  delta: number;
}

interface Cover { img: Phaser.GameObjects.RenderTexture; rect: Rect; a: number }
interface Flash { kind: 'boom' | 'pot' | 'pool'; x: number; y: number; x2: number; y2: number; r: number; c: number; t: number; ms: number }

/**
 * Everything you see of a journey that isn't a fighter. Host and guest both run one, off the same
 * `NetJourneyState`, so neither has to be told what the other is looking at.
 */
export class JourneyStage {
  private baked: Phaser.GameObjects.RenderTexture | null = null;
  private covers: Cover[] = [];
  /** Under fighters / over them / over the covers and everything else. */
  private low: G;
  private high: G;
  private air: G;
  private darkTex: Phaser.Textures.CanvasTexture | null = null;
  private darkImg: Phaser.GameObjects.Image | null = null;
  private words: Phaser.GameObjects.Text[] = [];
  private def: ScreenDef | null = null;
  private flashes: Flash[] = [];
  private ash: { x: number; y: number; v: number; s: number; hot: boolean }[] = [];
  private lastBomb = -1;
  private heat = 0;
  private scroll = 0;
  private journey: JourneyDef | null = null;
  private roles = new Map<string, HuskRole>();
  private effects: { t: number; ms: number; paint(p: Paint, k: number): void }[] = [];
  private labels = new Map<string, { o: Phaser.GameObjects.Text; seen: boolean }>();
  onBombLanded: ((x: number, y: number, r: number) => void) | null = null;

  constructor(private scene: Phaser.Scene) {
    this.low = scene.add.graphics().setDepth(2);
    this.high = scene.add.graphics().setDepth(8.2);
    this.air = scene.add.graphics().setDepth(11);
    const key = 'journey-dark';
    if (scene.textures.exists(key)) scene.textures.remove(key);
    this.darkTex = scene.textures.createCanvas(key, W / 4, H / 4);
    this.darkImg = scene.add.image(0, 0, key).setOrigin(0).setScale(4).setDepth(10.5).setVisible(false);
    for (let i = 0; i < 100; i++) this.ash.push({ x: Math.random() * W, y: Math.random() * H, v: 12 + Math.random() * 34, s: 0.8 + Math.random() * 1.9, hot: Math.random() < 0.22 });
  }

  destroy(): void {
    this.clear();
    this.low.destroy(); this.high.destroy(); this.air.destroy();
    this.darkImg?.destroy(); this.darkImg = null;
    if (this.darkTex) this.scene.textures.remove('journey-dark');
    this.darkTex = null;
  }

  private clear(): void {
    this.baked?.destroy(); this.baked = null;
    for (const c of this.covers) c.img.destroy();
    this.covers = [];
    for (const w of this.words) w.destroy();
    this.words = [];
    for (const l of this.labels.values()) l.o.destroy();
    this.labels.clear();
    this.effects = [];
    this.flashes = [];
    this.lastBomb = -1;
  }

  /** What an isle's own husk is; undefined for everybody else's. */
  roleOf(variant: string): HuskRole | undefined { return this.roles.get(variant); }
  addFx(ms: number, paint: (p: Paint, k: number) => void): void { this.effects.push({ t: 0, ms, paint }); }

  // ── Building a screen ──────────────────────────────────────────────

  /** `heat` 0–1: how far down the mountain you are, which is how red the sky has gone. */
  show(def: ScreenDef, journey: JourneyDef, heat: number): void {
    this.clear();
    this.def = def;
    if (this.journey !== journey) { this.journey = journey; this.roles = new Map(Object.entries(journey.husks ?? {}).map(([id, q]) => [isleHusk(journey.isle, id), q])); }
    this.heat = heat;
    const scene = this.scene;
    const rt = scene.add.renderTexture(0, 0, W * K, H * K).setOrigin(0).setScale(1 / K).setDepth(-90);
    this.baked = rt;
    const tint = def.tint ?? 0xffffff;
    const area = def.backdrop ? undefined : getArea(def.area);
    if (def.backdrop === 'tube') {
      this.bake(rt, (g) => paintTubeWalls(g), 0, 0);
    } else if (typeof def.backdrop === 'function') {
      const paint = def.backdrop;
      this.bake(rt, (g) => paint(g), 0, 0);
    } else if (area && def.at) {
      const { x: ox, y: oy } = def.at;
      this.bake(rt, (g) => { g.fillStyle(area.bg, 1); g.fillRect(0, 0, W, H); }, 0, 0);
      this.bake(rt, (g) => area.painter.ground(g, mulberry(hashStr(`${area.id}:ground`))), ox, oy);
      // One rng runs through every piece in order, so all of them are drawn even when off screen.
      const r = mulberry(hashStr(`${area.id}:pieces`));
      const drawn = (area.painter.pieces ?? []).map((p) => {
        const g = scene.make.graphics({}, false);
        try { p.draw(g, r); } catch (e) { console.error('[journey] piece failed', area.id, e); }
        return { p, g };
      });
      for (const { p, g } of [...drawn].sort((a, b) => a.p.y - b.p.y)) {
        const box: Rect = { x: p.x - p.w / 2 - 24 - ox, y: p.y - p.h - 24 - oy, w: p.w + 48, h: p.h + 60 };
        const seen = box.x < W && box.y < H && box.x + box.w > 0 && box.y + box.h > 0;
        if (seen && (!p.when || cold(p.when))) {
          g.setScale(K);
          rt.draw(g, -ox * K, -oy * K);
          if (p.h > 74) this.cover(g, box, ox, oy, p.y - oy, tint);
        }
        g.destroy();
      }
    }
    // The night it all came down.
    this.bake(rt, (g) => this.ruin(g, def), 0, 0);
    this.bake(rt, (g) => {
      for (const d of def.decor ?? []) {
        const own = journey.decor?.[d.k];
        if (!own) paintDecor(g, d); else if (!own.live) own.paint(g, d, mulberry(hashStr(`${d.k}${d.x},${d.y}`)), 0);
      }
      this.den(g, def);
    }, 0, 0);
    rt.setTint(tint);
    for (const d of def.decor ?? []) {
      if (d.k !== 'chalk' || !d.text) continue;
      this.words.push(scene.add.text(d.x, d.y, d.text, { fontSize: '11px', fontFamily: '"Comic Sans MS", "Segoe Print", cursive', color: '#e8e2d4' })
        .setOrigin(0.5).setAlpha(0.72).setAngle(((hashStr(d.text) % 9) - 4)).setDepth(-80));
    }
    this.darkImg?.setVisible(!!def.dark);
  }

  private bake(rt: Phaser.GameObjects.RenderTexture, paint: (g: G) => void, ox: number, oy: number): void {
    const g = this.scene.make.graphics({}, false);
    try { paint(g); } catch (e) { console.error('[journey] bake failed', this.def?.id, e); }
    g.setScale(K);
    rt.draw(g, -ox * K, -oy * K);
    g.destroy();
  }

  /** The part of a tall building that stands above its footprint, kept over anyone who walks behind it. */
  private cover(g: G, box: Rect, ox: number, oy: number, base: number, tint: number): void {
    const x = Math.max(0, box.x), y = Math.max(0, box.y);
    const w = Math.min(W, box.x + box.w) - x, h = Math.min(H, base - 26) - y;
    if (w < 20 || h < 24) return;
    const img = this.scene.add.renderTexture(x, y, w * K, h * K).setOrigin(0).setScale(1 / K).setDepth(9.4).setTint(tint);
    img.draw(g, -(ox + x) * K, -(oy + y) * K);
    this.covers.push({ img, rect: { x, y, w, h }, a: 1 });
  }

  /** Where they come up: clawed earth, and something green a long way down. */
  private den(g: G, def: ScreenDef): void {
    if (def.backdrop === 'tube') return;
    const { x, y } = def.den, r = mulberry(hashStr(`den${def.id}`));
    for (let i = 5; i > 0; i--) { g.fillStyle(0x060a06, 0.13); g.fillEllipse(x, y + 8, 70 + i * 34, 40 + i * 20); }
    for (const [dx, dy] of [[0, 0], [-52, -14], [50, -18], [-26, 36], [32, 34]] as const) {
      const hx = x + dx, hy = y + dy + 8;
      for (let i = 0; i < 9; i++) { const a = r() * 6.28; g.fillStyle(mixC(0x3a3028, 0x1a1612, r()), 0.95); g.fillEllipse(hx + Math.cos(a) * 21, hy + Math.sin(a) * 11, 8 + r() * 9, 5 + r() * 5); }
      g.fillStyle(0x040604, 1); g.fillEllipse(hx, hy, 34, 17); g.fillStyle(0x2a7a34, 0.35); g.fillEllipse(hx, hy + 2, 22, 9);
      for (let i = 0; i < 3; i++) { const a = r() * 6.28; g.lineStyle(2, 0x0a0806, 0.7); g.lineBetween(hx + Math.cos(a) * 16, hy + Math.sin(a) * 8, hx + Math.cos(a) * 34, hy + Math.sin(a) * 18); }
    }
  }

  /** Soot, cracks and cinders over the whole place, seeded by the screen. */
  private ruin(g: G, def: ScreenDef): void {
    const r = mulberry(hashStr(def.id)), soot = this.journey?.mood?.soot ?? 1, fleck = this.journey?.mood?.motes?.[1] ?? 0xd8662a;
    for (let i = 0; i < 16; i++) { g.fillStyle(0x0c0806, (0.05 + r() * 0.09) * soot); g.fillEllipse(r() * W, r() * H, 120 + r() * 240, 50 + r() * 110); }
    for (let i = 0; i < 11; i++) {
      let x = r() * W, y = PLAY.y + r() * PLAY.h, a = r() * 6.28;
      g.lineStyle(1.4 + r() * 1.6, 0x0a0606, 0.4); g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { a += (r() - 0.5) * 1.3; x += Math.cos(a) * (12 + r() * 20); y += Math.sin(a) * (8 + r() * 12); g.lineTo(x, y); }
      g.strokePath();
    }
    for (let i = 0; i < 90; i++) { g.fillStyle(r() < 0.25 ? fleck : r() < 0.5 ? 0x8a827c : 0x1a1412, 0.5 + r() * 0.4); g.fillCircle(r() * W, r() * H, 0.8 + r() * 1.8); }
    // Old blood where people ran, which is always toward the way out.
    const a = Math.atan2(def.exit.y - def.enter.y, def.exit.x - def.enter.x);
    for (let i = 0; i < 7; i++) {
      const u = r(), x = def.enter.x + (def.exit.x - def.enter.x) * u + (r() - 0.5) * 190, y = def.enter.y + (def.exit.y - def.enter.y) * u + (r() - 0.5) * 150;
      g.fillStyle(0x4a0c10, 0.38);
      for (let k = 0; k < 5; k++) g.fillEllipse(x + Math.cos(a) * k * 15, y + Math.sin(a) * k * 15 + (r() - 0.5) * 5, 13 - k * 2, 7 - k);
    }
  }

  // ── Every frame ────────────────────────────────────────────────────

  update(v: StageView): void {
    const def = this.def;
    if (!def) return;
    const g = this.low, hi = this.high, air = this.air, t = v.time / 1000;
    g.clear(); hi.clear(); air.clear();
    if (def.backdrop === 'tube') this.tube(g, v, t);

    for (const l of this.labels.values()) l.seen = false;
    for (const d of def.decor ?? []) { const own = this.journey?.decor?.[d.k]; if (!own) paintLiveDecor(g, air, d, t); else if (own.live) own.paint(g, d, mulberry(hashStr(`${d.k}${d.x},${d.y}`)), t); }
    this.circles(g, air, v, t);
    this.front(g, air, v, t);
    this.hazards(g, air, v, t);
    (def.crates ?? []).forEach((c, i) => paintCrate(g, c.x, c.y, !!(v.st.m[0] & (1 << i)), t));
    (def.blockers ?? []).forEach((b, i) => { if (v.st.m[1] & (1 << i)) return; if (b.kind === 'custom') b.paint?.(this.painter(v.layers[0]?.view ?? null, v, t), b.rect); else paintBlocker(g, b, t); });
    (def.barricades ?? []).forEach((b, i) => paintBarricade(g, b.rect, (v.st.br[i] ?? 0) / 1000, t));
    if (def.cannon) {
      paintCannon(g, def.cannon.x, def.cannon.y, v.st.cn / 100, t);
      if (v.st.cn < 100) bar(g, def.cannon.x, def.cannon.y + 28, 40, v.st.cn / 100, 0xc8d0dc);
    }
    for (const n of def.notes ?? []) paintNote(g, n.x, n.y, t);
    for (const q of v.layers) q.rule.paint?.(this.painter(q.view, v, t));
    this.runEffects(v, t);
    this.step(g, hi, v, t);
    this.exit(g, v, t);
    this.gear(hi, v, t);
    this.paintFlashes(g, air, v.delta);
    for (const [k, l] of this.labels) if (!l.seen) { l.o.destroy(); this.labels.delete(k); }
    this.weather(air, v.delta);
    this.updateCovers(v);
    this.ship(g, v, t);
    let dark = def.dark ?? 0;
    for (const q of v.layers) dark = q.rule.dark?.(q.view) ?? dark;
    this.darkImg?.setVisible(dark > 0.02);
    if (dark > 0.02) this.darkness(v, t, dark);
  }

  /** What a rule paints with. */
  private painter(view: View | null, v: StageView, t: number): Paint {
    const g = this.low, hi = this.high, me = this;
    return {
      g, hi, air: this.air, v: view!, t, delta: v.delta,
      ring: (x, y, r, c) => ring(g, x, y, r, c, t), bar: (x, y, w, k, c) => bar(hi, x, y, w, k, c), arrow: (x, y, a, c, al) => arrow(hi, x, y, a, c, al),
      npc: (look: NpcLook, x, y, q = {}) => drawNpc(q.over ? hi : g, look, { x, y: y + 16, t, look: q.look ?? Math.PI / 2, moving: !!q.moving, cower: !!q.cower, talking: !!q.talking }),
      text: (key, x, y, s, size = 14, color = '#ffffff', alpha = 1) => {
        let l = me.labels.get(key);
        if (!l) me.labels.set(key, l = { o: me.scene.add.text(x, y, s, { fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif', stroke: '#0a0608', strokeThickness: 4, align: 'center' }).setOrigin(0.5).setDepth(11.5), seen: true });
        l.seen = true;
        if (l.o.text !== s) l.o.setText(s);
        if (l.o.style.fontSize !== `${size}px`) l.o.setFontSize(size);
        if (l.o.style.color !== color) l.o.setColor(color);
        l.o.setPosition(x, y).setAlpha(alpha);
      },
    };
  }

  private runEffects(v: StageView, t: number): void {
    const p = this.painter(v.layers[0]?.view ?? null, v, t);
    this.effects = this.effects.filter((e) => { e.t += v.delta; if (e.t >= e.ms) return false; e.paint(p, e.t / e.ms); return true; });
  }

  /** Green, filling: something is about to stand up there. */
  private circles(g: G, air: G, v: StageView, t: number): void {
    const d = this.def!.den;
    if (this.def!.backdrop !== 'tube') for (let i = 0; i < 3; i++) { const k = (t * 0.35 + i / 3) % 1; air.fillStyle(0x7aff8a, 0.3 * Math.sin(k * Math.PI)); air.fillCircle(d.x + Math.sin(t + i * 2.1) * 44, d.y + 10 - k * 40, 2.4 - k); }
    for (const [x, y, q] of v.st.sp ?? []) {
      const k = Math.min(1, q / 100), r = 26;
      g.fillStyle(0x0c3a14, 0.55); g.fillEllipse(x, y + 8, r * 2.3, r * 1.5);
      g.fillStyle(0x3aff5a, 0.2 + 0.35 * k); g.fillEllipse(x, y + 8, r * 2 * k, r * 1.3 * k);
      g.lineStyle(3.5, 0x5aff7a, 0.75 + 0.25 * Math.sin(t * 16)); g.strokeEllipse(x, y + 8, r * 2.2, r * 1.42);
      if (k > 0.55) for (const s of [-1, 1]) { // Fingers first.
        const h = (k - 0.55) * 34;
        g.fillStyle(0x2a4a24, 1); g.fillCircle(x + s * 11, y + 10 - h, 6); g.fillStyle(0x6a9a4a, 1); g.fillCircle(x + s * 11, y + 9 - h, 4.6);
      }
      for (let i = 0; i < 4; i++) { const u = (t * 1.6 + i / 4 + x) % 1; air.fillStyle(0x9affaa, (1 - u) * k); air.fillCircle(x + Math.sin(i * 2.6 + x) * 20, y + 8 - u * 38, 2); }
    }
  }

  private step(g: G, hi: G, v: StageView, t: number): void {
    const s = v.step, th = v.st.th;
    if (!s) return;
    const carried = (i: number, kind: Parameters<typeof paintItem>[1], look?: Parameters<typeof paintItem>[6]): void => {
      const [x, y, state, p] = th[i];
      if (state === T_GROUND) { ring(g, x, y + 8, 22, 0xffd060, t); paintItem(g, kind, x, y + Math.sin(t * 3 + i) * 1.5, t, 1, look); }
      else if (state === T_CARRIED) { const c = v.carrier(Math.floor(p / 1000)); if (c) paintItem(hi, kind, c.x, c.y - 40, t, (p % 1000) / 100, look); }
    };
    switch (s.kind) {
      case 'work':
        th.forEach(([x, y, state, p]) => {
          if (state === T_LIVE) ring(g, x, y + 8, 30, 0xffd060, t);
          paintStation(g, s.station, x, y, p / 100, state === T_LIVE, state === T_DONE, t);
          if (p > 0 && state !== T_DONE) bar(g, x, y + 27, 44, p / 100, 0xffc040);
        });
        break;
      case 'fetch': {
        const r = s.to.r ?? 46;
        g.lineStyle(3, 0x7adf7a, 0.5 + 0.25 * Math.sin(t * 4)); g.strokeEllipse(s.to.x, s.to.y + 4, r * 2, r * 1.25);
        g.fillStyle(0x7adf7a, 0.09); g.fillEllipse(s.to.x, s.to.y + 4, r * 2, r * 1.25);
        arrow(g, s.to.x, s.to.y - 34 + Math.sin(t * 5) * 5, Math.PI / 2, 0x9aff9a);
        th.forEach((q, i) => {
          if (q[2] === T_DELIVERED && s.item !== 'person') paintItem(g, s.item, s.to.x + ((i % 3) - 1) * 25, s.to.y + 16 + Math.floor(i / 3) * 10, 0);
          else if (q[2] === T_DELIVERED) paintItem(g, s.item, s.to.x, s.to.y, t, 1, s.look);
          else carried(i, s.item, s.look);
        });
        break;
      }
      case 'relay':
        ring(g, s.source.x, s.source.y + 6, 26, 0xffb040, t); flame(g, s.source.x, s.source.y, 8, t);
        th.forEach((q, i) => {
          if (i < s.at.length) { if (q[2] === T_LIVE) ring(g, q[0], q[1] + 8, 26, 0xffd060, t); paintStation(g, s.station, q[0], q[1], q[3] / 100, q[2] === T_LIVE, q[2] === T_DONE, t); }
          else carried(i, s.item);
        });
        break;
      case 'push': {
        g.lineStyle(3, 0xffe0a0, 0.22);
        for (let i = 1; i < s.path.length; i++) g.lineBetween(s.path[i - 1].x, s.path[i - 1].y, s.path[i].x, s.path[i].y);
        const q = th[0]; if (!q) break;
        g.lineStyle(2.5, q[2] === T_WAIT_BLOCKED ? 0xff6a4a : 0xffd060, 0.5 + 0.25 * Math.sin(t * 4)); g.strokeEllipse(q[0], q[1] + 6, 150, 116);
        paintWagon(g, q[0], q[1], q[3] * 6, t);
        break;
      }
      case 'nests': break; // Drawn over their husks, in `gear`.
      case 'search':
        th.forEach(([x, y, state, p]) => {
          if (state === T_DONE) { g.fillStyle(0x050304, 1); g.fillRect(x - 13, y - 30, 26, 32); g.fillStyle(0x4a2e18, 1); g.fillRect(x + 13, y - 30, 7, 34); return; }
          g.fillStyle(0xffd060, 0.14 + 0.1 * Math.sin(t * 3 + x)); g.fillRect(x - 17, y - 34, 34, 38);
          arrow(g, x, y - 46 + Math.sin(t * 5) * 4, Math.PI / 2, 0xffd060);
          if (p > 0) bar(g, x, y + 12, 40, p / 100, 0xffc040);
        });
        break;
      case 'hold': if (s.at) {
        g.lineStyle(3, 0xffc040, 0.55 + 0.25 * Math.sin(t * 4)); g.strokeEllipse(s.at.x, s.at.y, s.at.r * 2, s.at.r * 1.5); g.fillStyle(0xffb040, 0.07); g.fillEllipse(s.at.x, s.at.y, s.at.r * 2, s.at.r * 1.5);
        // Green, as asked.
        for (let i = 0; i < 7; i++) { const h = 40 + 30 * Math.sin(t * (5 + i) + i); hi.fillStyle(i % 2 ? 0x5aff7a : 0xc8ff9a, 0.55); hi.fillTriangle(s.at.x - 22 + i * 6, s.at.y - 12, s.at.x - 12 + i * 6, s.at.y - 12, s.at.x - 17 + i * 6, s.at.y - 24 - h); }
      } break;
      case 'guard': {
        const n = v.st.npc; if (!n) break;
        const down = n[2] <= 0;
        g.lineStyle(2.5, down ? 0xff5a4a : 0x7adf7a, 0.5); g.strokeEllipse(n[0], n[1] + 14, 60, 26);
        drawNpc(g, s.look, { x: n[0], y: n[1] + 16, t, look: 0, moving: !down, talking: !down, cower: down });
        if (!down) for (let i = 0; i < 3; i++) { g.fillStyle(0xffe080, 1); g.fillCircle(n[0] + 26 + Math.random() * 20, n[1] - 4 + Math.random() * 18, 1.6); }
        bar(g, n[0], n[1] - 42, 58, n[2] / Math.max(1, n[3]), down ? 0xff5a4a : 0x6adf7a);
        break;
      }
      case 'ride': {
        const p = th[0]?.[3] ?? 0;
        paintPump(g, s.pump.x, s.pump.y, this.scroll, p / 100, t); ring(g, s.pump.x, s.pump.y + 14, 30, 0xffd060, t);
        break;
      }
      default: break;
    }
  }

  private exit(g: G, v: StageView, t: number): void {
    const e = this.def!.exit;
    if (v.st.ex === 0 || (e.r ?? 0) > 400) return;
    const a = { n: -Math.PI / 2, s: Math.PI / 2, e: 0, w: Math.PI }[e.dir], r = e.r ?? 60;
    g.fillStyle(0x6aff9a, 0.1 + 0.06 * Math.sin(t * 4)); g.fillEllipse(e.x, e.y, r * 2, r * 1.4);
    g.lineStyle(3, 0x8affb0, 0.8); g.strokeEllipse(e.x, e.y, r * 2, r * 1.4);
    for (let i = 0; i < 3; i++) { const k = (t * 1.1 + i / 3) % 1; arrow(g, e.x + Math.cos(a) * (k * 44 - 22), e.y + Math.sin(a) * (k * 44 - 22), a, 0xb0ffc8, Math.sin(k * Math.PI)); }
    // And from where you are, which way that is.
    const p = v.player, d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d > 150) { const q = Math.atan2(e.y - p.y, e.x - p.x); arrow(g, p.x + Math.cos(q) * 48, p.y + Math.sin(q) * 48, q, 0x8affb0, 0.8); }
  }

  private front(g: G, air: G, v: StageView, t: number): void {
    const def = this.def!, r = frontRect(def, v.st.fr);
    if (!r || !def.front) return;
    const { from } = def.front, side = from === 'e' || from === 'w', len = side ? H : W;
    const edge = from === 'n' ? r.y + r.h : from === 's' ? r.y : from === 'w' ? r.x + r.w : r.x;
    const out = from === 'n' || from === 'w' ? 1 : -1, back = from === 'n' || from === 'w' ? -20 : side ? W + 20 : H + 20;
    const wob = (u: number, k: number): number => Math.sin(u * 0.021 + t * 0.9 + k) * 11 + Math.sin(u * 0.057 - t * 1.3 + k * 2) * 6;
    for (const [off, c, a, k] of [[17, 0x1c0a06, 0.55, 0], [6, 0x5a1206, 1, 0], [-5, 0xd8400a, 1, 0.3], [-24, 0xff7a18, 1, 0.8], [-58, 0xe0500c, 1, 1.4]] as const) {
      const pts: Phaser.Math.Vector2[] = [];
      for (let u = -10; u <= len + 10; u += 20) { const e = edge + out * (off + wob(u, k)); pts.push(new Phaser.Math.Vector2(side ? e : u, side ? u : e)); }
      pts.push(new Phaser.Math.Vector2(side ? back : len + 10, side ? len + 10 : back), new Phaser.Math.Vector2(side ? back : -10, side ? -10 : back));
      g.fillStyle(c, a); g.fillPoints(pts, true);
    }
    // Crust riding on it, moving with it.
    const q = mulberry(hashStr(def.id)), depth = v.st.fr;
    for (let i = 0; i < 46; i++) {
      const u = q() * len, back2 = 20 + q() * 460, w = 20 + q() * 38, h = 9 + q() * 15;
      if (back2 > depth + 70) continue;
      const e = edge - out * (back2 + wob(u, 1)), x = side ? e : u, y = side ? u : e;
      g.fillStyle(0x3a1008, 0.9); g.fillEllipse(x, y, w, h); g.fillStyle(0x1c0c0a, 0.9); g.fillEllipse(x, y - 1, w * 0.78, h * 0.7);
    }
    for (let i = 0; i < 12; i++) { const k = (t * 0.6 + i / 12) % 1, u = ((i * 197.3) % 1) * len + ((i * 83 + Math.floor(t * 0.6 + i / 12) * 131) % len), e = edge - out * 14; air.fillStyle(0xffb050, 1 - k); air.fillCircle(side ? e + Math.sin(k * 7 + i) * 12 : u, (side ? u : e) - k * 70, 2.2); }
  }

  private hazards(g: G, air: G, v: StageView, t: number): void {
    const def = this.def!;
    (def.hazards ?? []).forEach((h) => {
      if (h.kind === 'jet') {
        const done = h.until !== undefined && v.st.k > h.until || v.st.ex > 0 && h.until !== undefined;
        const ph = done ? 'off' : jetPhase(h, v.st.c), r = h.rect, tall = r.h > r.w, len = tall ? r.h : r.w, c = h.color ?? 0xff7a2a;
        for (let i = 0; i < len / 24; i++) {
          const x = tall ? r.x + r.w / 2 : r.x + 12 + i * 24, y = tall ? r.y + 12 + i * 24 : r.y + r.h / 2;
          g.fillStyle(0x0a0808, 0.9); g.fillEllipse(x, y, 17, 10);
          if (ph === 'warn') { g.fillStyle(c, 0.45 + 0.4 * Math.sin(t * 24)); g.fillEllipse(x, y, 13, 7); }
          else if (ph === 'on') {
            const f = 0.7 + 0.3 * Math.sin(t * 27 + i * 2), hh = (h.color === 0xe8f0f4 ? 62 : 50) * f;
            air.fillStyle(c, 0.5); air.fillTriangle(x - 13, y + 4, x + 13, y + 4, x + Math.sin(t * 19 + i) * 7, y - hh);
            air.fillStyle(mixC(c, 0xffffff, 0.6), 0.65); air.fillTriangle(x - 7, y + 4, x + 7, y + 4, x + Math.sin(t * 19 + i) * 4, y - hh * 0.6);
          }
        }
        if (ph !== 'off') { g.lineStyle(2, ph === 'on' ? 0xff4a2a : 0xffc040, 0.55); g.strokeRoundedRect(r.x, r.y, r.w, r.h, 6); }
      } else if (h.kind === 'mines') {
        h.at.forEach((m, i) => {
          if (v.st.m[2] & (1 << i)) { g.fillStyle(0x120c08, 0.8); g.fillEllipse(m.x, m.y, 46, 26); g.fillStyle(0x2a1c12, 0.8); g.fillEllipse(m.x, m.y + 2, 30, 16); return; }
          g.fillStyle(0x3a2a1a, 0.95); g.fillEllipse(m.x, m.y, 25, 14); g.fillStyle(0x5a4228, 1); g.fillEllipse(m.x, m.y - 1.5, 20, 9);
          g.fillStyle(0xff4a2a, 0.5 + 0.5 * Math.sin(t * 4 + i)); g.fillCircle(m.x - 4, m.y - 2, 1.8);
          g.lineStyle(1.6, 0x2a2018, 1); g.lineBetween(m.x + 9, m.y, m.x + 10, m.y - 23); g.fillStyle(0xd02a22, 1); g.fillTriangle(m.x + 10, m.y - 23, m.x + 21 + Math.sin(t * 5 + i) * 2, m.y - 19, m.x + 10, m.y - 15);
        });
      }
    });
    for (const b of bombsAt(def, v.nav, v.st.ex === 99 ? -1 : v.st.c)) {
      if (b.left > 0) {
        g.fillStyle(0xff3a1a, 0.1 + b.k * 0.16); g.fillCircle(b.x, b.y, b.r); g.lineStyle(2.5, 0xff6a3a, 0.8); g.strokeCircle(b.x, b.y, b.r); g.lineStyle(2, 0xffd080, 0.9); g.strokeCircle(b.x, b.y, b.r * (1 - b.k * 0.9));
        const h = (b.left / BOMB_WARN) * 560, x = b.x + h * 0.35, y = b.y - h, tube = def.backdrop === 'tube';
        for (let i = 5; i > 0; i--) { air.fillStyle(tube ? 0x4a4444 : mixC(0xff9a30, 0x3a2420, i / 5), 0.5 - i * 0.07); air.fillCircle(x + i * 7, y - i * 19, 12 - i); }
        air.fillStyle(0x1c100c, 1); air.fillCircle(x, y, 14); air.fillStyle(b.color, 1); air.fillCircle(x - 2, y + 3, 9); air.fillStyle(dim(b.color, 0.5), 1); air.fillCircle(x + 4, y - 3, 5);
      } else if (b.id > this.lastBomb) {
        this.lastBomb = b.id;
        this.boom(b.x, b.y, b.r, b.color);
        this.onBombLanded?.(b.x, b.y, b.r);
      }
    }
  }

  /** What the special dead carry, and the two that are drawn whole. */
  private gear(g: G, v: StageView, t: number): void {
    for (const h of v.husks) {
      if (!h.active || !h.visible || !h.variant.id.startsWith('jrn-')) continue;
      const role = this.roles.get(h.variant.id);
      if (role) { if (role.bodiless) h.setAlpha(0.001); role.paint?.(this.painter((h.variant.isBoss ? v.layers.find((q) => q.l === 'v') : v.layers[0])?.view ?? null, v, t), h); continue; }
      const { x, y } = h, s = h.variant.sizeMult, a = h.alpha;
      switch (h.variant.id) {
        case 'jrn-runner': g.fillStyle(0xb02a22, 0.9 * a); { const b = Math.sin(t * 13 + x) * 4; const q = h.facingAngle || 0; g.fillTriangle(x - 13, y + 7, x + 13, y + 7, x - Math.cos(q) * 6, y + 14); g.fillTriangle(x - 10, y + 7, x - 6, y + 13, x - 27, y + 5 + b); } break;
        case 'jrn-bomber': {
          const lit2 = h.effectRageUntil > v.time || h.tintTopLeft !== 0xffffff;
          paintItem(g, 'keg', x, y + 3, t); const f = lit2 ? 1 : 0.35;
          for (let i = 0; i < 4; i++) { g.fillStyle(i % 2 ? 0xffe080 : 0xff7a20, f); g.fillCircle(x + 5 + (Math.random() - 0.5) * 9 * (1 + f), y - 15 + (Math.random() - 0.5) * 9 * (1 + f), 1.8 + f); }
          break;
        }
        case 'jrn-lantern': g.lineStyle(3, 0x3a2412, a); g.lineBetween(x + 14, y + 8, x + 25, y - 26); g.lineStyle(1.5, 0x2a2a2a, a); g.lineBetween(x + 25, y - 26, x + 28, y - 18);
          g.fillStyle(0xff9a30, 0.2 * a); g.fillCircle(x + 28, y - 11, 19 + Math.sin(t * 9) * 2); g.fillStyle(0x2a2018, a); g.fillRoundedRect(x + 22, y - 18, 12, 15, 2); g.fillStyle(0xffc050, a); g.fillRect(x + 24.5, y - 15, 7, 9); break;
        case 'jrn-sapper': g.lineStyle(4.5, 0x3a2412, a); g.lineBetween(x - 20, y + 15, x + 21, y - 20); g.fillStyle(0x1a1c20, a); g.fillTriangle(x + 11, y - 27, x + 32, y - 21, x + 23, y - 4); g.fillStyle(0xa0a8b4, a); g.fillTriangle(x + 14, y - 25, x + 29, y - 20, x + 22, y - 8);
          g.fillStyle(0x4a5a3a, a); g.fillEllipse(x, y - 17 * s, 31, 11); g.fillStyle(0x6a7a50, a); g.fillEllipse(x, y - 19 * s, 21, 10); break;
        case 'jrn-armour': g.fillStyle(0x16181c, a); g.fillEllipse(x, y + 8, 36 * s, 23 * s); g.fillStyle(h.shieldHp > 0 ? 0x9aa2ae : 0x5a5048, a); g.fillEllipse(x, y + 7, 32 * s, 19 * s); g.fillStyle(0xd0d6de, 0.8 * a); g.fillEllipse(x - 7, y + 3, 9, 6); g.lineStyle(2, 0x4a505a, a); g.lineBetween(x, y - 1, x, y + 17);
          g.fillStyle(0x16181c, a); g.fillRoundedRect(x - 17, y - 25 * s, 34, 12, 5); g.fillStyle(0x8a929e, a); g.fillRoundedRect(x - 15, y - 24 * s, 30, 9, 4); g.fillStyle(0xb02a22, a); g.fillTriangle(x - 3, y - 24 * s, x + 3, y - 24 * s, x + 9, y - 37 * s); break;
        case 'jrn-nest': {
          h.setAlpha(0.001);
          const k = h.hp / h.maxHp, b = 1 + Math.sin(t * 3 + x) * 0.04;
          g.fillStyle(0x000000, 0.35); g.fillEllipse(x, y + 26, 104, 32);
          const q = mulberry(hashStr(`n${Math.round(h.netId)}`));
          for (let i = 0; i < 16; i++) { const an = q() * 6.28, d = q() * 34, r = (12 + q() * 15) * b; const c = mixC(0x3a2e2c, 0x6a5650, q()); g.fillStyle(0x100a0a, 1); g.fillCircle(x + Math.cos(an) * d, y + 6 + Math.sin(an) * d * 0.6, r + 2); g.fillStyle(c, 1); g.fillCircle(x + Math.cos(an) * d, y + 5 + Math.sin(an) * d * 0.6, r); }
          for (let i = 0; i < 4; i++) { const hx = x - 26 + i * 17, hy = y + 2 + (i % 2) * 11; g.fillStyle(0x0c0606, 1); g.fillEllipse(hx, hy, 17, 13); g.fillStyle(0xff7a20, 0.55 + 0.35 * Math.sin(t * 5 + i)); g.fillEllipse(hx, hy + 2, 10, 6); }
          if (k < 0.7) { g.lineStyle(3, 0xffb040, 0.8); g.lineBetween(x - 20, y - 18, x + 4, y + 8); if (k < 0.35) g.lineBetween(x + 22, y - 20, x - 2, y + 20); }
          break;
        }
        case 'jrn-captain': {
          h.setAlpha(0.001);
          const s2 = v.step?.kind === 'boss' ? v.step.look : null, b = h.body as Phaser.Physics.Arcade.Body | null, sp = b ? Math.hypot(b.velocity.x, b.velocity.y) : 0;
          if (!s2) break;
          const near = v.player, lk = Math.atan2(near.y - y, near.x - x), side = Math.cos(lk) < 0 ? -1 : 1;
          drawNpc(g, s2, { x, y: y + 34, t, look: lk, moving: sp > 12 });
          // The sabre he never put down.
          const sw = sp > 220 ? -0.2 : -0.9 + Math.sin(t * 2) * 0.1, hx = x + side * 34, hy = y + 6;
          g.lineStyle(7, 0x14161a, 1); g.lineBetween(hx, hy, hx + side * Math.cos(sw) * 58, hy + Math.sin(sw) * 58); g.lineStyle(4, 0xc8d0dc, 1); g.lineBetween(hx, hy, hx + side * Math.cos(sw) * 56, hy + Math.sin(sw) * 56); g.fillStyle(0xc89a3a, 1); g.fillCircle(hx, hy, 6);
          break;
        }
        default: break;
      }
    }
  }

  // ── One-shots ──────────────────────────────────────────────────────

  boom(x: number, y: number, r: number, c: number): void {
    this.flashes.push({ kind: 'boom', x, y, x2: x, y2: y, r, c, t: 0, ms: 620 });
    this.scene.cameras.main.shake(140 + r, Math.min(0.011, 0.002 + r * 0.00003));
  }

  /** A fire pot in the air, then the pool it leaves. */
  pot(x: number, y: number, x2: number, y2: number, ms: number): void {
    this.flashes.push({ kind: 'pot', x, y, x2, y2, r: 9, c: 0xff8a2a, t: 0, ms });
    this.flashes.push({ kind: 'pool', x: x2, y: y2, x2, y2, r: 44, c: 0xff6a1a, t: -ms, ms: 3600 });
  }

  private paintFlashes(g: G, air: G, delta: number): void {
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.t += delta;
      if (f.t >= f.ms) { this.flashes.splice(i, 1); continue; }
      if (f.t < 0) { g.lineStyle(2, 0xff8a3a, 0.6); g.strokeEllipse(f.x, f.y, f.r * 2, f.r * 1.3); continue; }
      const k = f.t / f.ms;
      if (f.kind === 'boom') {
        const q = mulberry(Math.floor(f.x * 7 + f.y));
        g.fillStyle(0x0c0806, 0.35 * (1 - k)); g.fillEllipse(f.x, f.y, f.r * 1.9, f.r * 1.2);
        air.fillStyle(0xfff4c8, Math.max(0, 0.9 - k * 3)); air.fillCircle(f.x, f.y, f.r * (0.4 + k));
        for (let n = 0; n < 12; n++) { const a = q() * 6.28, d = f.r * (0.2 + q() * 0.75) * Math.min(1, k * 2.4), s = f.r * (0.16 + q() * 0.2) * (1 - k * 0.6); air.fillStyle(k < 0.35 ? mixC(0xffd060, f.c, k * 2.8) : mixC(f.c, 0x2a2222, (k - 0.35) * 1.5), 0.85 * (1 - k)); air.fillCircle(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d * 0.7 - k * 34, s); }
        air.lineStyle(4 * (1 - k), 0xffe0a0, 1 - k); air.strokeEllipse(f.x, f.y, f.r * 2 * (0.3 + k * 0.8), f.r * 1.4 * (0.3 + k * 0.8));
      } else if (f.kind === 'pot') {
        const x = f.x + (f.x2 - f.x) * k, y = f.y + (f.y2 - f.y) * k - Math.sin(k * Math.PI) * 90;
        air.fillStyle(0xff9a30, 0.25); air.fillCircle(x, y, 15); air.fillStyle(0x3a2018, 1); air.fillCircle(x, y, 7); flame(air, x, y - 5, 4, f.t / 90);
      } else {
        const a = k > 0.8 ? (1 - k) * 5 : 1;
        g.fillStyle(0x2a0c04, 0.6 * a); g.fillEllipse(f.x, f.y, f.r * 2.1, f.r * 1.35); g.fillStyle(f.c, 0.5 * a); g.fillEllipse(f.x, f.y, f.r * 1.8, f.r * 1.1);
        for (let n = 0; n < 7; n++) flame(g, f.x + Math.cos(n * 2.4) * f.r * 0.62, f.y + Math.sin(n * 2.4) * f.r * 0.36, 5.5 * a, f.t / 110 + n);
      }
    }
  }

  private weather(g: G, delta: number): void {
    const dt = delta / 1000, tube = this.def?.backdrop === 'tube', mood = this.journey?.mood, [cool, hot] = mood?.motes ?? [0xb8aeaa, 0xff8a3a], fall = mood?.fall ?? 1, sway = mood?.sway ?? 14;
    for (const [i, p] of this.ash.entries()) {
      if (i >= (mood?.count ?? 100)) break;
      p.y += p.v * dt * (tube ? 0.4 : fall); p.x -= (tube ? 260 : sway) * dt * (0.5 + p.s * 0.5);
      if (p.y > H) { p.y = -4; p.x = Math.random() * (W + 60); } else if (p.y < -6) { p.y = H + 2; p.x = Math.random() * W; }
      if (p.x < -6) { p.x = W + 4; p.y = Math.random() * H; } else if (p.x > W + 60) { p.x = -4; p.y = Math.random() * H; }
      g.fillStyle(p.hot ? hot : cool, p.hot ? 0.85 : 0.45); g.fillCircle(p.x, p.y, p.s);
    }
    // The sky's colour, closing in from the edges as the mountain goes.
    const c = mixC(...(mood?.edge ?? [0x1a0c10, 0x6a1408]), this.heat);
    for (let i = 0; i < 5; i++) { g.fillStyle(c, 0.09); const q = 12 + i * 15; g.fillRect(0, 0, W, q + 22); g.fillRect(0, H - q, W, q); g.fillRect(0, 0, q, H); g.fillRect(W - q, 0, q, H); }
  }

  private updateCovers(v: StageView): void {
    const inside = (r: Rect, x: number, y: number): boolean => x > r.x - 8 && x < r.x + r.w + 8 && y > r.y && y < r.y + r.h + 20;
    for (const c of this.covers) {
      const mine = inside(c.rect, v.player.x, v.player.y), any = mine || v.husks.some((h) => h.visible && inside(c.rect, h.x, h.y));
      const want = mine ? 0.35 : any ? 0.62 : 1;
      c.a += (want - c.a) * Math.min(1, v.delta / 130);
      c.img.setAlpha(c.a);
    }
  }

  private darkness(v: StageView, t: number, dark: number): void {
    const tex = this.darkTex, def = this.def!;
    if (!tex) return;
    const ctx = tex.getContext(), w = W / 4, h = H / 4;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = `rgba(10,6,20,${dark})`; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-out';
    const hole = (x: number, y: number, r: number, a = 1): void => {
      const q = r * (1 + Math.sin(t * 5 + x) * 0.02) / 4, gr = ctx.createRadialGradient(x / 4, y / 4, q * 0.15, x / 4, y / 4, q);
      gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.55, `rgba(0,0,0,${a * 0.6})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.fillRect(x / 4 - q, y / 4 - q, q * 2, q * 2);
    };
    hole(v.player.x, v.player.y, 165);
    for (let i = 0; i < 24; i++) { const c = i < 4 ? v.carrier(i) : i >= 10 && i < 14 ? v.carrier(i) : null; if (c) hole(c.x, c.y, 115, 0.8); }
    for (const l of def.lights ?? []) hole(l.x, l.y, l.r);
    for (const q of v.layers) for (const l of q.rule.lights?.(q.view) ?? []) hole(l.x, l.y, l.r, l.a ?? 1);
    for (const [x, y] of v.st.sp ?? []) hole(x, y, 60, 0.7);
    hole(def.den.x, def.den.y, 110, 0.5);
    for (const d of def.decor ?? []) if (d.k === 'fire') hole(d.x, d.y, 150); else if (d.k === 'candles') hole(d.x, d.y, 80, 0.7);
    if (v.step?.kind !== 'script') v.st.th.forEach((q) => {
      if (q[2] === T_DONE) hole(q[0], q[1] - 20, 215);
      else if (q[2] === T_LIVE) hole(q[0], q[1] - 20, 62, 0.75);
      else if (q[2] === T_CARRIED) { const c = v.carrier(Math.floor(q[3] / 1000)); if (c) hole(c.x, c.y - 20, 130 + (q[3] % 1000)); }
    });
    for (const n of v.husks) if (n.variant.id === 'jrn-lantern') hole(n.x + 20, n.y - 10, 95, 0.8);
    if (v.st.ex) hole(def.exit.x, def.exit.y, 130);
    const fr = frontRect(def, v.st.fr);
    if (fr) for (let u = 0; u <= W; u += 120) { if (def.front!.from === 's' || def.front!.from === 'n') hole(u, def.front!.from === 's' ? fr.y : fr.y + fr.h, 170, 0.9); else hole(def.front!.from === 'e' ? fr.x : fr.x + fr.w, u, 170, 0.9); }
    tex.refresh();
  }

  // ── Set pieces ─────────────────────────────────────────────────────

  private tube(g: G, v: StageView, t: number): void {
    g.save(); g.translateCanvas(TX, TY);
    this.tubeCar(g, v, t);
    g.restore();
  }
  private tubeCar(g: G, v: StageView, t: number): void {
    const st = v.st, speed = (st.th[0]?.[3] ?? 0) / 100;
    this.scroll += v.delta * (0.12 + speed * 0.62);
    const o = this.scroll;
    // Rock going by, ribs and sleepers, then the rails.
    for (let i = 0; i < 12; i++) {
      const x = ((i * 120 - o * 0.9) % 1440 + 1440) % 1440 - 220, h = 30 + ((i * 53) % 40);
      g.fillStyle(0x241a20, 1); g.fillTriangle(x, 150, x + 92, 150, x + 44, 150 + h); g.fillStyle(0x1a1216, 1); g.fillTriangle(x + 30, 520, x + 128, 520, x + 74, 520 - h);
      g.fillStyle(0x5a2a1a, 0.6); g.fillEllipse(x + 60, 176 + h * 0.4, 7, 22);
    }
    for (let i = 0; i < 27; i++) { const x = ((i * 48 - o) % 1296 + 1296) % 1296 - 170; g.fillStyle(0x20140e, 1); g.fillRect(x, 238, 17, 194); g.fillStyle(0x4a3220, 1); g.fillRect(x + 2, 240, 12, 190); }
    for (const y of [262, 402]) { g.fillStyle(0x16181c, 1); g.fillRect(-130, y - 4, 1230, 11); g.fillStyle(0x8a8e98, 1); g.fillRect(-130, y - 3, 1230, 4); }
    // The lava, filling the tunnel behind.
    const lx = 226 + st.fr - 60;
    for (const [off, c] of [[26, 0x4a1006], [10, 0xd8400a], [-14, 0xff8a20], [-60, 0xffb848]] as const) {
      const pts: Phaser.Math.Vector2[] = [new Phaser.Math.Vector2(-140, 132)];
      for (let y = 132; y <= 540; y += 17) pts.push(new Phaser.Math.Vector2(lx + off + Math.sin(y * 0.05 + t * 4) * 11 + Math.sin(y * 0.13 - t * 6) * 6, y));
      pts.push(new Phaser.Math.Vector2(-140, 540)); g.fillStyle(c, 1); g.fillPoints(pts, true);
    }
    for (let i = 0; i < 16; i++) { const k = (t * 1.2 + i / 16) % 1; g.fillStyle(0xffd070, 1 - k); g.fillCircle(lx + k * 130, 160 + ((i * 97) % 340) - Math.sin(k * 3) * 34, 3 - k * 2); }
    // The car.
    const j = Math.sin(o * 0.08) * 1.4 * speed;
    g.fillStyle(0x000000, 0.45); g.fillRect(232, 254, 536, 176);
    for (const x of [286, 430, 574, 718]) for (const y of [257, 409]) { g.fillStyle(0x121418, 1); g.fillCircle(x, y + j, 15); wheel(g, x, y + j, 9, 4, o * 0.05, 0x8a8e98); }
    g.fillStyle(0x20140a, 1); g.fillRoundedRect(224, 246 + j, 542, 178, 6);
    for (let i = 0; i < 18; i++) { g.fillStyle(mixC(0x7a5430, 0x5a3c20, ((i * 37) % 10) / 10), 1); g.fillRect(229 + i * 29.6, 251 + j, 27.6, 168); g.fillStyle(0x2a1a0c, 1); g.fillCircle(243 + i * 29.6, 259 + j, 1.6); g.fillCircle(243 + i * 29.6, 410 + j, 1.6); }
    if (st.fr > 60) { g.fillStyle(0x140806, 0.55); g.fillRect(229, 251 + j, Math.max(0, st.fr - 34), 168); }
    g.lineStyle(4, 0x3a2614, 1); g.strokeRoundedRect(226, 248 + j, 538, 174, 6);
    for (const y of [286, 384]) { g.fillStyle(0xffc860, 0.1); g.fillTriangle(756, y, 960, y - 70, 960, y + 70); g.fillStyle(0xffe0a0, 1); g.fillCircle(758, y, 6); }
  }

  private ship(g: G, v: StageView, t: number): void {
    const s = this.def?.ship;
    if (!s) return;
    const total = v.step?.kind === 'stand' ? v.step.secs : 0;
    const k = v.st.ex > 0 || !total ? 1 : Math.max(0, 1 - Math.max(0, v.st.t) / total), e = 1 - (1 - k) ** 2;
    const x = s.from.x + (s.to.x - s.from.x) * e, y = s.from.y + (s.to.y - s.from.y) * e + Math.sin(t * 1.3) * 3;
    paintShip(g, x, y, t);
    if (k >= 1) { g.fillStyle(0x3a2412, 1); g.fillRect(526, y - 8, 70, 17); g.fillStyle(0x9a6c3c, 1); for (let i = 0; i < 6; i++) g.fillRect(528 + i * 11.4, y - 6, 9.6, 13); }
  }
}

/** A cart held up shows its ring red. */
export const T_WAIT_BLOCKED = 0;

function ring(g: G, x: number, y: number, r: number, c: number, t: number): void {
  g.lineStyle(2.5, c, 0.45 + 0.3 * Math.sin(t * 4.5)); g.strokeEllipse(x, y, r * 2 + Math.sin(t * 4.5) * 3, r * 1.1 + Math.sin(t * 4.5) * 2);
}
function bar(g: G, x: number, y: number, w: number, k: number, c: number): void {
  g.fillStyle(0x000000, 0.75); g.fillRoundedRect(x - w / 2 - 1.5, y - 4.5, w + 3, 9, 3); g.fillStyle(c, 1); g.fillRect(x - w / 2, y - 3, w * Math.max(0, Math.min(1, k)), 6);
}
function arrow(g: G, x: number, y: number, a: number, c: number, al = 1): void {
  const p = (d: number, q: number): [number, number] => [x + Math.cos(a + q) * d, y + Math.sin(a + q) * d];
  for (const [k, col] of [[1.35, 0x0a0a0a], [1, c]] as const) { const A = p(12 * k, 0), B = p(11 * k, 2.3), C = p(5 * k, Math.PI), D = p(11 * k, -2.3); g.fillStyle(col, al); g.fillTriangle(A[0], A[1], B[0], B[1], C[0], C[1]); g.fillTriangle(A[0], A[1], C[0], C[1], D[0], D[1]); }
}

function paintTubeWalls(g: G): void {
  const r = mulberry(77);
  g.fillStyle(0x0c0709, 1); g.fillRect(0, 0, W, H);
  g.translateCanvas(0, TY);
  g.fillStyle(0x2a1e22, 1); g.fillRect(0, 130, W, 412);
  for (let i = 0; i < 90; i++) { g.fillStyle(mixC(0x34262a, 0x1c1216, r()), 0.7); g.fillEllipse(r() * W, 140 + r() * 390, 60 + r() * 150, 16 + r() * 36); }
  for (let i = 0; i < 50; i++) { const x = i * 25, h = 22 + r() * 48; g.fillStyle(mixC(0x1c1418, 0x100a0c, r()), 1); g.fillTriangle(x - 24, 126, x + 40, 126, x + 8, 126 + h); g.fillTriangle(x - 24, 546, x + 40, 546, x + 8, 546 - h * 0.8); }
}

/** The see-saw pump, worked by `speed`. */
function paintPump(g: G, x: number, y: number, roll: number, speed: number, t: number): void {
  const a = Math.sin(roll * 0.022) * 0.42 * Math.min(1, speed + 0.1);
  g.fillStyle(0x000000, 0.35); g.fillEllipse(x, y + 18, 66, 20);
  g.fillStyle(0x1c1e24, 1); g.fillRect(x - 11, y - 14, 22, 32); g.fillStyle(0x6a707c, 1); g.fillRect(x - 8, y - 14, 16, 29);
  const ex = Math.cos(a) * 34, ey = Math.sin(a) * 34;
  g.lineStyle(9, 0x16181c, 1); g.lineBetween(x - ex, y - 16 - ey, x + ex, y - 16 + ey); g.lineStyle(5, 0xc8963a, 1); g.lineBetween(x - ex, y - 16 - ey, x + ex, y - 16 + ey);
  for (const q of [-1, 1]) { g.lineStyle(6, 0x3a2412, 1); g.lineBetween(x + q * ex, y - 27 + q * ey, x + q * ex, y - 5 + q * ey); }
  g.fillStyle(0xe8c070, 1); g.fillCircle(x, y - 16, 5);
  if (speed > 0.7) for (let i = 0; i < 3; i++) { g.fillStyle(0xffffff, 0.2); g.fillCircle(x + Math.sin(t * 7 + i * 2) * 16, y - 34 - ((t * 40 + i * 9) % 26), 5); }
}

/** The Second Helping: a fat little coaster, rails already lined. Drawn bow-left, alongside the pier. */
function paintShip(g: G, x: number, y: number, t: number): void {
  g.fillStyle(0xd8f0ff, 0.25); g.fillEllipse(x, y + 44, 300, 26);
  g.fillStyle(0x120c0a, 1); g.fillPoints([[-134, -10], [132, -20], [118, 40], [-92, 44]].map(([a, b]) => new Phaser.Math.Vector2(x + a, y + b)), true);
  g.fillStyle(0x7a2a1e, 1); g.fillPoints([[-126, -7], [127, -16], [114, 36], [-89, 40]].map(([a, b]) => new Phaser.Math.Vector2(x + a, y + b)), true);
  g.fillStyle(0x3a1810, 1); g.fillPoints([[-103, 24], [119, 20], [114, 36], [-89, 40]].map(([a, b]) => new Phaser.Math.Vector2(x + a, y + b)), true);
  g.fillStyle(0xe8d8b0, 1); g.fillPoints([[-130, -10], [130, -20], [129, -14], [-125, -4]].map(([a, b]) => new Phaser.Math.Vector2(x + a, y + b)), true);
  g.fillStyle(0x9a6c3c, 1); g.fillPoints([[-120, -12], [120, -21], [110, -34], [-96, -27]].map(([a, b]) => new Phaser.Math.Vector2(x + a, y + b)), true);
  g.fillStyle(0x1c1410, 1); g.fillRect(x + 28, y - 78, 66, 52); g.fillStyle(0xe8dcc0, 1); g.fillRect(x + 31, y - 75, 60, 47); g.fillStyle(0x8a3a22, 1); g.fillRect(x + 24, y - 83, 74, 9);
  for (let i = 0; i < 3; i++) { g.fillStyle(0x2a2018, 1); g.fillRect(x + 37 + i * 18, y - 66, 13, 14); g.fillStyle(0xffd070, 1); g.fillRect(x + 39 + i * 18, y - 64, 9, 10); }
  g.fillStyle(0x16181c, 1); g.fillRect(x + 50, y - 120, 23, 39); g.fillStyle(0xb8442a, 1); g.fillRect(x + 52, y - 118, 19, 35); g.fillStyle(0xf0e6d0, 1); g.fillRect(x + 52, y - 108, 19, 8);
  for (let i = 0; i < 5; i++) { const k = (t * 0.3 + i / 5) % 1; g.fillStyle(0x6a6262, 0.4 * (1 - k)); g.fillCircle(x + 61 + k * 46, y - 122 - k * 60, 8 + k * 17); }
  const cs = [0xe0b48a, 0x8a6048, 0xc89a78, 0xa87a58, 0xd8a888, 0x7a5a44, 0xc08a68];
  for (let i = 0; i < 7; i++) { const px = x - 92 + i * 17, py = y - 30 + Math.sin(t * 3 + i * 1.7) * 2 - i * 0.6; g.fillStyle(0x1c1410, 1); g.fillCircle(px, py, 8.5); g.fillStyle(cs[i], 1); g.fillCircle(px, py, 7.2); for (const e of [-1, 1]) { g.fillStyle(0xffffff, 1); g.fillCircle(px - 1 + e * 2.7, py, 2); g.fillStyle(0x101010, 1); g.fillCircle(px - 1.7 + e * 2.7, py + 0.3, 1); } }
}
