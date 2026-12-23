import Phaser from 'phaser';
import { Music, Sfx } from '../audio';
import { getCharm } from '../data/charms/CharmDefs';
import { grantCharm, ownsCharm } from '../data/charms/CharmSave';
import { describeCharm } from '../data/charms/CharmTypes';
import { findElementDef } from '../data/ElementRoster';
import { getBindableEnhancements, MASTERY_SLOTS } from '../data/Mastery';
import { mutationLevel } from '../data/MutationTree';
import { DIFFICULTY_PRESETS } from '../entities/NpcOpponent';
import { drawGlyph, KIND_INFO, paintMap, star, themeOf } from '../legends/LegendsArt';
import { addBuildSheet, addCard, fit } from '../legends/LegendsCards';
import { getEvent, EVENTS, nameOfCard } from '../legends/LegendsEvents';
import { pick, sample } from '../legends/LegendsFoes';
import * as L from '../legends/LegendsRun';
import * as Save from '../legends/LegendsSave';
import { getSign, starCharm } from '../legends/StarSigns';
import type { Card, MapNode, Run } from '../legends/LegendsTypes';
import { addButton, addPanel, C, ElementPortrait, FONT_DISPLAY, FONT_UI, hex, lighten, showToast, UiButton } from '../ui';
import { revealCharm } from '../ui/charms/CharmReveal';
import { drawRune, drawSocketHole } from '../ui/charms/RuneArt';
import { CATEGORY_COLOR } from '../ui/charms/Strokes';
import { sharpBody } from '../render/BodyArt';
import { elementBodyTexture } from '../elements/kits/ElementAvatars';

type G = Phaser.GameObjects.Graphics;
type Obj = Phaser.GameObjects.GameObject;

const ROW_H = 98, MAP_W = 676, D = { hud: 40, layer: 100 };
const TAU = Math.PI * 2;

/** The climb: one map, the squares on it, and everything that happens on a square that is not a fight. */
export class LegendsMapScene extends Phaser.Scene {
  private slot = 0;
  private result: L.FightResult | null = null;
  private run!: Run;
  private world!: Phaser.GameObjects.Container;
  private liveG!: G;
  private mapH = 0;
  private scroll = 0;
  private drag: { y: number; from: number; moved: boolean } | null = null;
  private layer: { destroy(): void }[] = [];
  private hud: { destroy(): void }[] = [];
  private tip!: Phaser.GameObjects.Text;
  private tipHead!: Phaser.GameObjects.Text;
  private hoverId: string | null = null;

  constructor() { super({ key: 'LegendsMapScene' }); }

  init(d: { slot?: number; result?: L.FightResult | null }): void {
    this.slot = d.slot ?? 0;
    this.result = d.result ?? null;
    this.layer = []; this.hud = []; this.drag = null; this.hoverId = null;
  }

  create(): void {
    if (this.result?.over) { this.showOver(this.result.over); return; }
    const run = Save.getRun(this.slot);
    if (!run) { this.scene.start('LegendsScene'); return; }
    this.run = run;
    Music.play('campaign');
    this.buildMap();
    this.buildHud();
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => { if (!this.layer.length) this.scrollTo(this.scroll - dy * 0.6); });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.drag = this.layer.length || p.worldX > MAP_W ? null : { y: p.worldY, from: this.scroll, moved: false }; });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.drag || !p.isDown) return;
      if (Math.abs(p.worldY - this.drag.y) > 7) this.drag.moved = true;
      if (this.drag.moved) this.scrollTo(this.drag.from + p.worldY - this.drag.y);
    });
    this.input.keyboard?.on('keydown-ESC', () => { if (!this.layer.length) this.scene.start('LegendsScene'); });
    if (this.result) this.announce(this.result);
    this.next();
  }

  override update(time: number): void { if (this.run && this.liveG?.active) this.drawLive(time); }

  // ── The map ──────────────────────────────────────────────────────────

  private pos(n: MapNode): { x: number; y: number } { return { x: 48 + n.x * (MAP_W - 96), y: this.mapH - 92 - n.row * ROW_H }; }

  private buildMap(): void {
    const { run } = this, W = this.scale.width, H = this.scale.height, t = themeOf(run.map.index);
    this.mapH = 92 + run.map.rows * ROW_H + 150;
    const pts = run.map.nodes.map((n) => this.pos(n));
    const segs = run.map.nodes.flatMap((n) => n.next.map((id) => [this.pos(n), this.pos(L.nodeOf(run, id)!)]));
    const busy = (x: number, y: number): boolean => pts.some((p) => Math.hypot(p.x - x, p.y - y) < 52)
      || segs.some(([a, b]) => { const k = Phaser.Math.Clamp(((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2), 0, 1); return Math.hypot(a.x + (b.x - a.x) * k - x, a.y + (b.y - a.y) * k - y) < 24; });
    this.world = this.add.container(0, 0);
    const bg = this.add.graphics();
    paintMap(bg, run.map.index, W, this.mapH, run.seed, busy);
    // Trails: walked ones are solid, open ones bright, the rest faint.
    for (const n of run.map.nodes) for (const id of n.next) {
      const a = this.pos(n), b = this.pos(L.nodeOf(run, id)!), walked = run.done.includes(n.id) && (run.done.includes(id) || run.at === id);
      const steps = Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 12);
      for (let i = 3; i < steps - 2; i++) {
        const k = i / steps, x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * 5;
        bg.fillStyle(0x000000, 0.35); bg.fillEllipse(x, y + 2, walked ? 9 : 6, walked ? 6 : 4);
        bg.fillStyle(walked ? t.accent : t.ink, walked ? 0.95 : 0.4); bg.fillEllipse(x, y, walked ? 8 : 5, walked ? 5 : 3.4);
      }
    }
    this.liveG = this.add.graphics();
    this.world.add([bg, this.liveG]);
    for (const n of run.map.nodes) this.world.add(this.buildNode(n));
    this.scrollTo(H * 0.62 - this.pos(L.nodeOf(run, run.at)!).y);
    // Name plate, over the map.
    this.add.text(20, 16, t.name.toUpperCase(), { fontSize: '24px', fontFamily: FONT_DISPLAY, color: hex(t.ink), stroke: '#000000', strokeThickness: 5 }).setDepth(D.hud);
    this.add.text(21, 46, `${run.map.index <= 2 ? `Map ${run.map.index + 1} of 3` : `Map ${run.map.index + 1}`}${run.tier ? `   ·   Tier ${run.tier}` : ''}`, { fontSize: '14px', fontFamily: FONT_UI, color: hex(t.ink), stroke: '#000000', strokeThickness: 4 }).setDepth(D.hud);
  }

  private buildNode(n: MapNode): Phaser.GameObjects.Container {
    const { run } = this, p = this.pos(n), info = KIND_INFO[n.kind], big = n.kind === 'boss' || n.kind === 'final', r = big ? 40 : n.kind === 'elite' || n.kind === 'trial' ? 29 : 25;
    const box = this.add.container(p.x, p.y), g = this.add.graphics(), top = this.add.graphics();
    const done = run.done.includes(n.id), el = n.foe ? findElementDef(n.foe.elementId) : undefined;
    const paint = (hot: boolean): void => {
      g.clear();
      g.fillStyle(0x000000, 0.4); g.fillEllipse(0, r * 0.75, r * 2.2, r * 0.9);
      if (hot) { g.fillStyle(info.color, 0.35); g.fillCircle(0, 0, r + 8); }
      g.fillStyle(Phaser.Display.Color.ValueToColor(info.color).darken(55).color, 1); g.fillCircle(0, 0, r + 3);
      g.fillStyle(0x14111e, 1); g.fillCircle(0, 0, r);
      g.lineStyle(hot ? 4 : 2.6, lighten(info.color, hot ? 0.45 : 0.05), 1); g.strokeCircle(0, 0, r + 1);
      if (n.foe && n.kind !== 'final') { g.fillStyle(el?.color ?? 0x888888, 0.28); g.fillCircle(0, 0, r - 2); }
    };
    paint(false);
    box.add(g);
    if (n.foe && n.kind !== 'final') {
      const key = elementBodyTexture(this, n.foe.elementId);
      if (key) box.add(this.add.image(0, 1, sharpBody(this, key, (r * 1.5) / 48).key).setDisplaySize(r * 1.5, r * 1.5));
      const e = r / 25;
      for (const d of [-5, 5]) { top.fillStyle(0xffffff, 1); top.fillCircle(d * e, 0, 4.3 * e); top.fillStyle(0x14111e, 1); top.fillCircle(d * e + 0.8, 0.8, 2.2 * e); }
      top.fillStyle(info.color, 1);
      if (n.kind === 'elite') for (const s of [-1, 1]) top.fillTriangle(s * 9, -r + 5, s * 20, -r + 9, s * 19, -r - 11);
      if (n.kind === 'trial') star(top, 0, -r - 1, 10, 0xffd23f, 1);
      if (n.kind === 'boss') { top.fillPoints([[-22, -30], [-24, -52], [-11, -40], [0, -58], [11, -40], [24, -52], [22, -30]].map(([x, y]) => new Phaser.Math.Vector2(x, y)), true); top.fillStyle(0xffe08a, 1); top.fillCircle(0, -38, 4); top.fillCircle(-14, -36, 2.6); top.fillCircle(14, -36, 2.6); }
    } else drawGlyph(top, n.kind, 0, 0, big ? 1.7 : 1);
    box.add(top);
    if (done && n.kind !== 'start') {
      box.setAlpha(0.62);
      const c = this.add.graphics(); c.lineStyle(6, 0x0c0a14, 1); c.lineBetween(r * 0.4, r * 0.55, r * 0.62, r * 0.8); c.lineBetween(r * 0.62, r * 0.8, r * 1.1, r * 0.25);
      c.lineStyle(3.4, 0x7dffa8, 1); c.lineBetween(r * 0.4, r * 0.55, r * 0.62, r * 0.8); c.lineBetween(r * 0.62, r * 0.8, r * 1.1, r * 0.25); box.add(c);
    }
    const hit = this.add.circle(0, 0, r + 6, 0, 0).setInteractive({ useHandCursor: true });
    box.add(hit);
    hit.on('pointerover', () => { if (this.layer.length) return; paint(true); this.hoverId = n.id; this.describe(n); Sfx.play('ui-hover'); });
    hit.on('pointerout', () => { paint(false); if (this.hoverId === n.id) { this.hoverId = null; this.describe(null); } });
    hit.on('pointerup', () => { if (this.drag && !this.drag.moved && !this.layer.length) this.press(n); });
    return box;
  }

  private scrollTo(y: number): void {
    this.scroll = Phaser.Math.Clamp(y, this.scale.height - this.mapH, 0);
    this.world.y = this.scroll;
  }

  private drawLive(time: number): void {
    const g = this.liveG, { run } = this, t = themeOf(run.map.index);
    g.clear();
    const here = this.pos(L.nodeOf(run, run.at)!);
    for (const id of L.reachable(run)) {
      const n = L.nodeOf(run, id)!, p = this.pos(n), r = n.kind === 'boss' || n.kind === 'final' ? 46 : 33, k = (time / 1100) % 1;
      g.lineStyle(3, t.accent, 1 - k); g.strokeCircle(p.x, p.y, r + k * 15);
      g.fillStyle(t.accent, 0.16 + Math.sin(time / 260) * 0.06); g.fillCircle(p.x, p.y, r + 5);
      if (id === run.at) continue;
      for (let i = 0; i < 3; i++) { const q = (time / 1500 + i / 3) % 1; g.fillStyle(0xffffff, Math.sin(q * Math.PI)); g.fillCircle(here.x + (p.x - here.x) * q, here.y + (p.y - here.y) * q + Math.sin(q * Math.PI) * 5, 2.6); }
    }
    // Where you are: a marker that hangs over the square and bobs.
    const y = here.y - 46 + Math.sin(time / 300) * 4;
    g.fillStyle(0x0c0a14, 1); g.fillTriangle(here.x - 12, y - 11, here.x + 12, y - 11, here.x, y + 8);
    g.fillStyle(findElementDef(run.element)?.color ?? t.accent, 1); g.fillTriangle(here.x - 9, y - 9, here.x + 9, y - 9, here.x, y + 5);
  }

  // ── The plate beside it ──────────────────────────────────────────────

  private buildHud(): void {
    for (const o of this.hud) o.destroy();
    this.hud = [];
    const { run } = this, W = this.scale.width, H = this.scale.height, x = (MAP_W + W) / 2, w = W - MAP_W - 16, el = findElementDef(run.element);
    const panel = addPanel(this, { x, y: H / 2, w, h: H - 20, accent: el?.color ?? C.gold, depth: D.hud, alpha: 0.94 });
    const add = <V extends { destroy(): void }>(v: V): V => { this.hud.push(v); return v; };
    for (const o of panel.objects) add(o);
    add(new ElementPortrait(this, { x, y: 88, w: 150, h: 116, elementId: run.element, mastered: run.build.masteryOn, depth: D.hud + 2, scale: 0.95 }));
    const text = (y: number, s: string, size: number, color: string, font = FONT_UI) => add(this.add.text(x, y, s, { fontSize: `${size}px`, fontFamily: font, color, align: 'center', wordWrap: { width: w - 28 } }).setOrigin(0.5, 0).setDepth(D.hud + 2));
    text(150, (el?.name ?? run.element).toUpperCase(), 20, '#ffffff', FONT_DISPLAY);
    // Lives, as hearts; past seven, a number.
    const g = add(this.add.graphics().setDepth(D.hud + 2)), n = Math.min(run.lives, 7);
    for (let i = 0; i < n; i++) { const hx = x + (i - (n - 1) / 2) * 27, hy = 193; g.fillStyle(0xff4d6d, 1); g.fillCircle(hx - 5, hy - 3, 6.3); g.fillCircle(hx + 5, hy - 3, 6.3); g.fillTriangle(hx - 11, hy - 0.5, hx + 11, hy - 0.5, hx, hy + 12); g.fillStyle(0xffffff, 0.6); g.fillCircle(hx - 6, hy - 5, 2); }
    text(212, `${run.lives} ${run.lives === 1 ? 'life' : 'lives'}`, 13, '#ffb3c0');
    text(234, `✨ ${run.dust}`, 22, '#ffd970', FONT_DISPLAY);
    text(262, 'stardust', 12, '#b9a878');
    const b = run.build;
    text(286, `${b.upgrades.length}/5 upgrades${b.masteryOn ? '  ·  mastered' : ''}\n${b.items.length} items  ·  ${b.artifacts.length} artifacts\n${b.boons.length} boons  ·  ${b.charms.length} charms\nmutation level ${mutationLevel(b.mutations)}`, 13, '#c8c8e4').setLineSpacing(3);
    add(addButton(this, { x, y: 386, w: w - 30, h: 42, label: 'YOUR BUILD', accent: el?.color ?? C.gold, depth: D.hud + 3, onClick: () => { if (!this.layer.length) this.openBuild(); } }));
    this.tipHead = text(424, '', 16, '#ffffff', FONT_DISPLAY);
    this.tip = text(448, '', 13, '#c8c8e4');
    add(addButton(this, { x, y: H - 42, w: w - 30, h: 36, label: 'SAVE AND LEAVE', variant: 'quiet', accent: C.steel, fontSize: 13, depth: D.hud + 3, onClick: () => { if (!this.layer.length) this.scene.start('LegendsScene'); } }));
    this.describe(null);
  }

  private describe(n: MapNode | null): void {
    if (!n) {
      this.tipHead.setText('').setColor('#ffffff');
      const open = L.reachable(this.run).length;
      this.tip.setText(open ? `${this.run.omen ? `What you did is catching up: the next foe has ${this.run.omen} more mutation levels.\n\n` : ''}Pick a lit square. Any fight can be clicked to see what is waiting there.` : '');
      return;
    }
    const i = KIND_INFO[n.kind], el = n.foe && n.kind !== 'final' ? findElementDef(n.foe.elementId)?.name : undefined;
    this.tipHead.setText(el ? `${el} ${n.kind === 'fight' ? '' : i.name}`.trim() : i.name).setColor(hex(lighten(i.color, 0.2)));
    this.tip.setText(i.blurb);
  }

  // ── Layers ───────────────────────────────────────────────────────────

  private clear(): void { for (const o of this.layer) o.destroy(); this.layer = []; }

  /** A screen over the map: the night let in, a title, and whatever the caller puts on it. */
  private open(title: string, color: number, sub = ''): { add: <V extends { destroy(): void }>(v: V) => V; W: number; H: number; d: number } {
    this.clear();
    const W = this.scale.width, H = this.scale.height, d = D.layer;
    const add = <V extends { destroy(): void }>(v: V): V => { this.layer.push(v); return v; };
    add(this.add.rectangle(W / 2, H / 2, W, H, 0x05040b, 0.88).setDepth(d).setInteractive());
    const g = add(this.add.graphics().setDepth(d));
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; g.fillStyle(color, 0.035); g.fillTriangle(W / 2, H * 0.55, W / 2 + Math.cos(a) * 760, H * 0.55 + Math.sin(a) * 760, W / 2 + Math.cos(a + 0.12) * 760, H * 0.55 + Math.sin(a + 0.12) * 760); }
    add(this.add.text(W / 2, 40, title, { fontSize: '30px', fontFamily: FONT_DISPLAY, color: hex(lighten(color, 0.45)), stroke: '#000000', strokeThickness: 6 }).setOrigin(0.5).setDepth(d + 1));
    if (sub) add(this.add.text(W / 2, 76, sub, { fontSize: '16px', fontFamily: FONT_UI, color: '#c8c8e4', align: 'center', wordWrap: { width: 720 } }).setOrigin(0.5, 0).setDepth(d + 1));
    return { add, W, H, d };
  }

  /** Whatever is owed next: a crown, a hand of cards, the square you are on, or the road up. */
  private next(): void {
    const { run } = this;
    this.clear();
    Save.persist();
    if (run.crowning) { this.showCrowning(run.crowning); return; }
    if (run.offers.length) { this.showOffer(); return; }
    if (run.open) { this.showSquare(L.nodeOf(run, run.open)!); return; }
    const at = L.nodeOf(run, run.at)!;
    if (at.next.length === 0 && run.done.includes(at.id)) { this.showSummit(at); return; }
    this.buildHud();
  }

  private finish(): void {
    const { run } = this;
    if (run.open && !run.done.includes(run.open)) run.done.push(run.open);
    run.open = null; run.shop = null;
    delete run.camp; delete run.event;
    Save.persist();
    this.scene.restart({ slot: this.slot });
  }

  private press(n: MapNode): void {
    const { run } = this, can = L.reachable(run).includes(n.id);
    if (n.foe) { Sfx.play('ui-open'); this.openFoe(n, can); return; }
    if (!can) { Sfx.play('ui-denied'); return; }
    run.at = n.id;
    run.open = n.id;
    const rng = L.dice(run, n.kind);
    if (n.kind === 'shop') run.shop = L.stockShop(run);
    else if (n.kind === 'event') run.event = pick(EVENTS, rng).id;
    else if (n.kind === 'treasure') run.offers.push({ title: 'Take one', cards: this.distinct([L.relicCard(run, 'item', 'rare', rng), L.relicCard(run, 'item', 'epic', rng), L.relicCard(run, 'artifact', 'legendary', rng)]) });
    else if (n.kind === 'focus') run.offers.push({ title: run.build.focus ? 'Take another focus, or keep yours' : 'Take a focus', cards: L.focusCards(run), skip: run.build.focus ? 15 : undefined });
    else if (n.kind === 'altar') {
      const had = L.sealedSockets(run).length;
      L.takeCard(run, { kind: 'socket' });
      run.offers.push({ title: had ? 'A socket opens. Take a charm' : 'Take a charm', cards: L.charmCards(run, 3, rng, 0.2 + run.map.index * 0.2) });
    }
    Sfx.play('ui-open');
    this.next();
  }
  private distinct(cards: Card[]): Card[] { const seen = new Set<string>(); return cards.filter((c) => { const k = JSON.stringify(c); if (seen.has(k)) return false; seen.add(k); return true; }); }

  // ── Cards ────────────────────────────────────────────────────────────

  private charmNote(c: Card): string | undefined {
    if (c.kind !== 'charm') return undefined;
    const cat = getCharm(c.id)?.category, cats = L.socketCategories(this.run);
    return cats.some((s, i) => s === cat && this.run.sockets[i] === '') ? undefined : `(no empty ${cat} socket yet)`;
  }

  private showOffer(): void {
    const { run } = this, offer = run.offers[0], col = themeOf(run.map.index).accent;
    const { add, W, H, d } = this.open(offer.title, col);
    const n = offer.cards.length, w = n > 3 ? 188 : 212, gap = n > 3 ? 14 : 28;
    const done = (): void => { run.offers.shift(); if (!run.offers.length && run.open && !['shop', 'campfire', 'event', 'forge', 'mutagen'].includes(L.nodeOf(run, run.open)!.kind)) { this.finish(); return; } this.next(); };
    offer.cards.forEach((c, i) => add(addCard(this, run, c, {
      x: W / 2 + (i - (n - 1) / 2) * (w + gap), y: H / 2 + 8, w, h: 348, depth: d + 2, delay: 80 + i * 110, note: this.charmNote(c),
      onTake: () => { L.takeCard(run, c); done(); },
    })));
    const buttons: { label: string; go: () => void; off?: boolean }[] = [];
    if (offer.reroll !== undefined && offer.from) buttons.push({ label: `DEAL AGAIN   ✨ ${offer.reroll}`, off: run.dust < offer.reroll, go: () => { run.dust -= offer.reroll!; offer.cards = L.dealHand(run, offer.from!, n, L.dice(run, 'deal')); offer.reroll = Math.round(offer.reroll! * 1.8); this.next(); } });
    if (offer.skip) buttons.push({ label: `LEAVE THEM   +✨ ${offer.skip}`, go: () => { L.takeCard(run, { kind: 'dust', n: offer.skip! }); done(); } });
    buttons.forEach((b, i) => add(addButton(this, { x: W / 2 + (i - (buttons.length - 1) / 2) * 250, y: H - 62, w: 230, h: 42, label: b.label, fontSize: 14, accent: C.gold, variant: 'ghost', disabled: b.off, depth: d + 3, onClick: b.go })));
    add(this.add.text(W / 2, H - 22, `✨ ${run.dust} stardust`, { fontSize: '14px', fontFamily: FONT_UI, color: '#ffd970' }).setOrigin(0.5).setDepth(d + 2));
  }

  private showShop(): void {
    const { run } = this, shop = run.shop ??= L.stockShop(run);
    const { add, W, H, d } = this.open('SHOP', KIND_INFO.shop.color, `✨ ${run.dust} stardust`);
    shop.stock.forEach((s, i) => add(addCard(this, run, s.card, {
      x: W / 2 + (i % 4 - 1.5) * 214, y: 206 + Math.floor(i / 4) * 236, w: 200, h: 192, depth: d + 2, price: s.price, sold: s.sold, broke: run.dust < s.price, note: this.charmNote(s.card),
      onTake: () => { run.dust -= s.price; s.sold = true; L.takeCard(run, s.card); Sfx.play('ui-purchase'); this.next(); },
    })));
    add(addButton(this, { x: W / 2 - 130, y: H - 32, w: 240, h: 40, label: `NEW STOCK   ✨ ${shop.reroll}`, fontSize: 14, accent: C.gold, variant: 'ghost', disabled: run.dust < shop.reroll, depth: d + 3, onClick: () => { run.dust -= shop.reroll; const cost = Math.round(shop.reroll * 1.7); run.shop = { ...L.stockShop(run), reroll: cost }; this.next(); } }));
    add(addButton(this, { x: W / 2 + 130, y: H - 32, w: 240, h: 40, label: 'MOVE ON', fontSize: 15, accent: C.verdant, depth: d + 3, onClick: () => this.finish() }));
  }

  private showSquare(n: MapNode): void {
    const { run } = this;
    switch (n.kind) {
      case 'shop': this.showShop(); return;
      case 'campfire': this.showCamp(); return;
      case 'event': this.showEvent(); return;
      case 'mutagen': this.showChoices('MUTAGEN POOL', KIND_INFO.mutagen.color, 'It is warm, and it is looking back.', 'mutagen', [
        { label: 'One mouthful', cost: 'Grow one mutation, from three.', go: () => { this.mutagen(1); } },
        { label: 'Drink deep', cost: 'Grow two. Your next foe has 5 more mutation levels.', go: () => { run.omen += 5; this.mutagen(2); } },
      ]); return;
      case 'forge': {
        const missing = L.missingUpgrades(run), dull = run.build.charms.filter((c) => c.form === 'base'), boons = [...new Set(run.build.boons)];
        const deal = (title: string, cards: Card[]) => (): void => { run.offers.push({ title, cards }); this.closeSquare(); };
        this.showChoices('THE FORGE', KIND_INFO.forge.color, 'One thing, done properly.', 'forge', [
          { label: 'Forge an upgrade', cost: missing.length ? 'Pick one of the upgrades you lack.' : 'You have all five.', off: !missing.length, go: deal('Forge one', missing.map((slot): Card => ({ kind: 'upgrade', slot }))) },
          { label: 'Temper a charm', cost: dull.length ? 'Pick a charm to make greater.' : 'You have no charm to temper.', off: !dull.length, go: () => deal('Temper one', sample(dull, 4, L.dice(run, 'temper')).map((c): Card => ({ kind: 'temper', id: c.id })))() },
          { label: 'Double a boon', cost: boons.length ? 'Pick one of your boons and take a second copy.' : 'You have no boon to double.', off: !boons.length, go: () => deal('Double one', sample(boons, 4, L.dice(run, 'double')).map((id): Card => ({ kind: 'boon', id })))() },
          ...(!missing.length && !dull.length && !boons.length ? [{ label: 'Sweep the floor', cost: '+25 stardust.', go: () => { L.takeCard(run, { kind: 'dust', n: 25 }); this.finish(); } }] : []),
        ]);
        return;
      }
      default: this.finish();
    }
  }
  /** The square is used up, but its cards are still to be taken. */
  private closeSquare(): void { const { run } = this; if (run.open) run.done.push(run.open); run.open = null; this.next(); }

  private mutagen(n: number): void {
    const { run } = this, rng = L.dice(run, 'mutagen');
    const all = L.growable(run);
    if (!all.length) run.offers.push({ title: 'There is nothing left to grow', cards: L.dealHand(run, 'elite', 3, rng) });
    // Two hands are dealt from different nodes, so the second never offers what the first already grew.
    else { const hand = sample(all, n * 3, rng); for (let i = 0; i < n; i++) { const cards = hand.slice(i * 3, i * 3 + 3).map((id): Card => ({ kind: 'mutation', id })); if (cards.length) run.offers.push({ title: 'Grow one', cards }); } }
    this.closeSquare();
  }

  private showChoices(title: string, color: number, prose: string, glyph: MapNode['kind'], list: { label: string; cost: string; off?: boolean; go: () => void }[]): void {
    const { add, W, d } = this.open(title, color);
    const g = add(this.add.graphics().setDepth(d + 1));
    g.fillStyle(color, 0.12); g.fillCircle(W / 2, 150, 66); g.fillStyle(0x14111e, 1); g.fillCircle(W / 2, 150, 52); g.lineStyle(3, color, 0.9); g.strokeCircle(W / 2, 150, 52);
    drawGlyph(g, glyph, W / 2, 150, 2.1);
    add(this.add.text(W / 2, 226, prose, { fontSize: '18px', fontFamily: FONT_UI, fontStyle: 'italic', color: '#e8e2f6', align: 'center', wordWrap: { width: 620 } }).setOrigin(0.5, 0).setDepth(d + 1));
    list.forEach((c, i) => add(addButton(this, { x: W / 2, y: 338 + i * 80, w: 560, h: 66, label: c.label, sublabel: c.cost, accent: color, variant: 'ghost', fontSize: 18, disabled: c.off, depth: d + 2, onClick: c.go })));
  }

  private showEvent(): void {
    const { run } = this, e = getEvent(run.event ?? '') ?? EVENTS[0];
    this.showChoices(e.name.toUpperCase(), KIND_INFO.event.color, e.text, 'event', e.choices.map((c) => ({
      label: c.label, cost: c.cost, off: c.can ? !c.can(run) : false,
      go: () => {
        const r = c.go(run, L.dice(run, 'event'));
        const names = (r.got ?? []).map((x) => nameOfCard(run, x));
        for (const x of r.got ?? []) L.takeCard(run, x);
        if (r.offer?.length) run.offers.push({ title: 'Take one', cards: r.offer });
        // Used up before the outcome is read, so it cannot be done twice.
        if (run.open) run.done.push(run.open);
        run.open = null; delete run.event;
        Save.persist();
        Sfx.play(names.length ? 'reward-big' : 'ui-page');
        const { add, W, H, d } = this.open(e.name.toUpperCase(), KIND_INFO.event.color);
        add(this.add.text(W / 2, 150, r.text, { fontSize: '21px', fontFamily: FONT_UI, fontStyle: 'italic', color: '#f2eefc', align: 'center', wordWrap: { width: 640 } }).setOrigin(0.5).setDepth(d + 1));
        (r.got ?? []).forEach((x, i, a) => add(addCard(this, run, x, { x: W / 2 + (i - (a.length - 1) / 2) * 232, y: 358, w: 206, h: 310, depth: d + 2, delay: 100 + i * 110 })));
        add(addButton(this, { x: W / 2, y: H - 60, w: 240, h: 46, label: 'GO ON', accent: KIND_INFO.event.color, depth: d + 3, onClick: () => { if (run.offers.length) this.next(); else this.finish(); } }));
      },
    })));
  }

  private static readonly STOKE = [1, 0.7, 0.5, 0.35, 0.25];
  private showCamp(): void {
    const { run } = this, col = KIND_INFO.campfire.color;
    if (!run.camp) {
      const ids = [...new Set(run.build.boons)];
      if (!ids.length) { run.offers.push({ title: 'Someone left these by the fire', cards: L.dealHand(run, 'elite', 3, L.dice(run, 'camp')).slice(0, 3) }); this.closeSquare(); return; }
      const { add, W, H, d } = this.open('CAMPFIRE', col, 'Put a boon in the fire. Every time it is stoked it comes back with one more copy, until it burns.');
      const show = ids.slice(-8), rows = show.length > 4 ? 2 : 1;
      show.forEach((id, i) => { const row = Math.floor(i / 4), inRow = Math.min(4, show.length - row * 4); add(addCard(this, run, { kind: 'boon', id }, { x: W / 2 + (i % 4 - (inRow - 1) / 2) * 214, y: rows === 1 ? 330 : 232 + row * 214, w: 200, h: 192, depth: d + 2, onTake: () => { run.camp = { boon: id, n: 0 }; this.next(); } })); });
      add(addButton(this, { x: W / 2, y: H - 36, w: 240, h: 40, label: 'JUST REST   +✨ 15', variant: 'quiet', accent: C.steel, fontSize: 14, depth: d + 3, onClick: () => { L.takeCard(run, { kind: 'dust', n: 15 }); this.finish(); } }));
      return;
    }
    const { boon, n } = run.camp, odds = LegendsMapScene.STOKE[Math.min(n, LegendsMapScene.STOKE.length - 1)];
    const { add, W, H, d } = this.open('CAMPFIRE', col, n ? `${n} more cop${n === 1 ? 'y' : 'ies'} waiting in the fire.` : 'It has caught.');
    const g = add(this.add.graphics().setDepth(d + 1)), t0 = this.time.now;
    const flicker = this.time.addEvent({ delay: 40, loop: true, callback: () => {
      const t = (this.time.now - t0) / 1000; g.clear();
      for (const [k, c, a] of [[1.25, 0xff3d1f, 0.35], [1, col, 0.85], [0.66, 0xffd23f, 0.9], [0.34, 0xfff6d0, 1]] as const) for (let i = -3; i <= 3; i++) {
        const x = W / 2 + i * 40 * k, h = (150 + n * 34) * k * (1 - Math.abs(i) * 0.17) * (0.82 + Math.sin(t * 7 + i * 2 + k * 5) * 0.16), b = H - 128;
        g.fillStyle(c, a); g.fillTriangle(x - 34 * k, b, x + 34 * k, b, x + Math.sin(t * 5 + i) * 12, b - h);
      }
    } });
    add({ destroy: () => flicker.remove() });
    add(addCard(this, run, { kind: 'boon', id: boon }, { x: W / 2, y: 262, w: 206, h: 280, depth: d + 2 }));
    add(addButton(this, { x: W / 2 - 150, y: H - 66, w: 280, h: 58, label: 'STOKE IT', sublabel: odds === 1 ? 'Certain to work the first time' : `${Math.round(odds * 100)}% to work. If it burns, you lose one`, accent: col, fontSize: 18, depth: d + 3, onClick: () => {
      if (L.dice(run, 'stoke')() < odds) { run.camp!.n++; Sfx.play('flame-burst'); this.next(); return; }
      const i = run.build.boons.indexOf(boon); if (i >= 0) run.build.boons.splice(i, 1);
      Sfx.play('explosion-medium'); this.cameras.main.shake(260, 0.01);
      showToast(this, 'IT BURNED', { accent: C.blood });
      this.finish();
    } }));
    add(addButton(this, { x: W / 2 + 150, y: H - 66, w: 280, h: 58, label: 'TAKE IT OUT', sublabel: n ? `Keep ${n} more cop${n === 1 ? 'y' : 'ies'}` : 'Nothing gained', accent: C.verdant, fontSize: 18, disabled: !n, depth: d + 3, onClick: () => { for (let i = 0; i < n; i++) run.build.boons.push(boon); Sfx.play('reward-big'); this.finish(); } }));
  }

  // ── Foes ─────────────────────────────────────────────────────────────

  private openFoe(n: MapNode, can: boolean): void {
    const { run } = this, f = L.foeAt(run, n), info = KIND_INFO[n.kind], el = findElementDef(f.elementId), done = run.done.includes(n.id), final = n.kind === 'final';
    const { add, W, H, d } = this.open(final ? 'THE ZODIAC' : `${(el?.name ?? f.elementId).toUpperCase()}${n.kind === 'fight' ? '' : `  ·  ${info.name.toUpperCase()}`}`, final ? info.color : el?.color ?? info.color, final ? 'What the Legends Are Written On' : info.blurb);
    const lx = 176, side = (y: number, s: string, size: number, color: string, font = FONT_UI) => add(this.add.text(lx, y, s, { fontSize: `${size}px`, fontFamily: font, color, align: 'center', lineSpacing: 4, wordWrap: { width: 280 } }).setOrigin(0.5, 0).setDepth(d + 2));
    if (final) {
      const g = add(this.add.graphics().setDepth(d + 1)), signs = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'].map((x) => getSign(x)!);
      signs.forEach((s, i) => {
        const x = W / 2 + (i % 6 - 2.5) * 142, y = 200 + Math.floor(i / 6) * 160;
        g.lineStyle(1.6, s.color, 0.6); for (const [a, b] of s.lines) g.lineBetween(x + s.stars[a][0], y + s.stars[a][1], x + s.stars[b][0], y + s.stars[b][1]);
        for (const [a, b] of s.stars) star(g, x + a, y + b, 4.5, s.color, 1);
        add(this.add.text(x, y + 62, s.name, { fontSize: '14px', fontFamily: FONT_UI, color: hex(lighten(s.color, 0.3)) }).setOrigin(0.5).setDepth(d + 1));
      });
      add(this.add.text(W / 2, 462, 'It wears nothing and has no element. It fights as each of the twelve signs in turn, three to a season,\nand at the end as all of them. Beat it and one of its stars is yours to keep.', { fontSize: '16px', fontFamily: FONT_UI, color: '#d8d4ec', align: 'center', lineSpacing: 4 }).setOrigin(0.5, 0).setDepth(d + 1));
    } else {
      add(new ElementPortrait(this, { x: lx, y: 206, w: 230, h: 168, elementId: f.elementId, mastered: f.masteryOn, depth: d + 2, scale: n.kind === 'boss' ? 1.7 : 1.35, skinId: null }));
      side(300, DIFFICULTY_PRESETS[f.difficulty - 1]?.label ?? '', 22, '#ffffff', FONT_DISPLAY);
      side(332, `Health ×${f.hpMult}\nDamage ×${f.dmgMult}\nMutation level ${mutationLevel(f.mutations)}`, 16, '#c8c8e4');
      side(412, `Pays ✨ ${L.dustFor(run, f)}`, 15, '#ffd970');
      for (const o of addBuildSheet(this, f.elementId, f, { x: 346, y: 106, w: W - 346 - 30, h: H - 124, depth: d + 2 }).objects) add(o);
    }
    const y = H - 62, bx = final ? W / 2 : lx;
    if (can) add(addButton(this, { x: final ? bx + 120 : bx, y: final ? y + 8 : y - 56, w: final ? 220 : 250, h: 54, label: 'FIGHT', accent: C.blood, fontSize: 22, depth: d + 3, onClick: () => this.fight(n) }));
    else side(H - 134, done ? 'Beaten.' : 'You cannot reach this square from here.', 14, '#8a8ab0');
    add(addButton(this, { x: final ? bx - (can ? 120 : 0) : bx, y: final ? y + 8 : y + 6, w: final ? 220 : 250, h: 40, label: 'BACK', variant: 'quiet', accent: C.steel, depth: d + 3, onClick: () => this.next() }));
  }

  private fight(n: MapNode): void {
    const { run } = this, legends = L.fightPayload(this.slot, run, n), { you, foe } = legends;
    Save.persist();
    this.scene.start('ArenaScene', {
      elementId: run.element, enemyElementId: foe.elementId, difficulty: foe.difficulty, legends,
      playerMutations: you.mutations, mutations: foe.mutations, playerFocus: you.focus, npcFocus: foe.focus,
      npcLoadout: { upgrades: foe.upgrades, masteryOn: foe.masteryOn, masteryBinds: foe.binds }, hpMult: foe.hpMult,
      ...(n.kind === 'final' ? { mode: 'worldboss', bossId: `legends:zodiac:${run.tier}` } : {}),
    });
  }

  // ── Your build ───────────────────────────────────────────────────────

  private openBuild(): void {
    const { run } = this, el = findElementDef(run.element), color = el?.color ?? C.gold;
    const { add, W, H, d } = this.open('YOUR BUILD', color);
    const lx = 176, cats = L.socketCategories(run), worn = new Set(Object.values(run.sockets));
    const label = (y: number, s: string): void => { add(this.add.text(36, y, s, { fontSize: '11px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#9c96b4', letterSpacing: 1.5 }).setDepth(d + 2)); };
    add(new ElementPortrait(this, { x: lx, y: 142, w: 220, h: 120, elementId: run.element, mastered: run.build.masteryOn, depth: d + 2, scale: 1.05 }));
    label(214, 'CREST');
    const g = add(this.add.graphics().setDepth(d + 2));
    cats.forEach((cat, i) => {
      const x = 62 + (i % 5) * 57, y = 256 + Math.floor(i / 5) * 56, id = run.sockets[i];
      if (id === undefined) { g.fillStyle(0x1c1a28, 1); g.fillCircle(x, y, 20); g.lineStyle(2, 0x3c394e, 1); g.strokeCircle(x, y, 20); g.lineBetween(x - 7, y - 7, x + 7, y + 7); g.lineBetween(x + 7, y - 7, x - 7, y + 7); return; }
      drawSocketHole(g, cat, x, y, 20, CATEGORY_COLOR[cat]);
      const c = id ? getCharm(id) : undefined;
      if (!c) { g.lineStyle(2, CATEGORY_COLOR[cat], 0.7); g.strokeCircle(x, y, 23); return; }
      drawRune(g, c, x, y, 20);
      add(this.add.circle(x, y, 23, 0, 0).setDepth(d + 3).setInteractive({ useHandCursor: true }).on('pointerdown', () => { run.sockets[i] = ''; Sfx.play('charm-pull'); this.openBuild(); }));
    });
    const below = 256 + Math.ceil(cats.length / 5) * 56 - 22;
    add(this.add.text(36, below, 'Click a charm to set it or pull it.', { fontSize: '12px', fontFamily: FONT_UI, color: '#8a8ab0' }).setDepth(d + 2));
    if (run.build.masteryOn) {
      label(below + 24, 'MASTERY KEYS');
      getBindableEnhancements(run.element).slice(0, 4).forEach((e, i) => {
        const y = below + 58 + i * 36;
        const t = add(this.add.text(36, y, e.name, { fontSize: '14px', fontFamily: FONT_UI, color: '#ffffff', wordWrap: { width: 140 } }).setOrigin(0, 0.5).setDepth(d + 2));
        fit(t, 34, 14);
        MASTERY_SLOTS.forEach((s, k) => {
          const on = run.build.binds[s] === e.id;
          add(addButton(this, { x: 200 + k * 50, y, w: 44, h: 30, label: s.toUpperCase(), accent: color, variant: on ? 'solid' : 'quiet', fontSize: 14, disabled: e.excludeSlots?.includes(s), depth: d + 3, onClick: () => { L.bindMastery(run, e.id, s); this.openBuild(); } }));
        });
      });
    }
    for (const o of addBuildSheet(this, run.element, run.build, {
      x: 346, y: 84, w: W - 346 - 30, h: H - 102, depth: d + 2, dim: (c) => c.kind === 'charm' && !worn.has(c.id),
      onPick: (c) => {
        if (c.kind !== 'charm') return;
        const at = Object.keys(run.sockets).find((k) => run.sockets[k] === c.id);
        if (at !== undefined) { run.sockets[at] = ''; Sfx.play('charm-pull'); this.openBuild(); return; }
        const cat = getCharm(c.id)?.category, open = cats.map((_, i) => i).filter((i) => cats[i] === cat && i in run.sockets), to = open.find((i) => !run.sockets[i]) ?? open[0];
        if (to === undefined || !L.setCharm(run, c.id, to)) { Sfx.play('ui-denied'); showToast(this, `No ${cat} socket is open`, { accent: C.blood }); return; }
        Sfx.play('charm-slam'); this.openBuild();
      },
    }).objects) add(o);
    add(addButton(this, { x: lx, y: H - 38, w: 250, h: 40, label: 'BACK', variant: 'quiet', accent: C.steel, depth: d + 3, onClick: () => this.next() }));
  }

  // ── Winning, losing, the top ─────────────────────────────────────────

  private announce(r: L.FightResult): void {
    if (!r.won) { showToast(this, `DEFEATED   ·   ${this.run.lives} ${this.run.lives === 1 ? 'LIFE' : 'LIVES'} LEFT\nStand up and try again`, { accent: C.blood }); return; }
    const lines = [`+${r.dust} stardust   ·   +${r.shards} shards`];
    if (r.rank === 'boss') lines.unshift('CHAMPION BEATEN   ·   +1 LIFE');
    if (r.unlocked) { lines.push(`${(findElementDef(r.unlocked)?.name ?? r.unlocked).toUpperCase()} UNLOCKED`); Sfx.play('unlock'); }
    showToast(this, lines.join('\n'), { accent: r.unlocked ? C.arcane : C.gold });
  }

  private showSummit(n: MapNode): void {
    const { run } = this, final = n.kind === 'final', to = themeOf(run.map.index + 1);
    const { add, W, H, d } = this.open(final ? 'YOUR LEGEND IS WRITTEN' : 'THE WAY UP IS CLEAR', to.accent, final ? 'You can stop here, with your name in the sky. Or keep what you have built and see how far up it goes.' : `${to.name}. ${to.blurb}`);
    const g = add(this.add.graphics().setDepth(d + 1));
    for (let i = 0; i < 9; i++) { const y = 470 - i * 34, w = 250 - i * 21; g.fillStyle(0x000000, 0.4); g.fillRect(W / 2 - w / 2, y + 6, w, 16); g.fillStyle(to.plate, 1); g.fillRect(W / 2 - w / 2, y, w, 20); g.fillStyle(to.accent, 0.25 + i * 0.08); g.fillRect(W / 2 - w / 2, y, w, 4); }
    star(g, W / 2, 158, 22, to.accent, 1);
    add(addButton(this, { x: W / 2 + (final || run.endless ? 150 : 0), y: H - 66, w: 270, h: 56, label: 'CLIMB ON', sublabel: run.map.index >= 2 ? 'No end to it. Everything grows.' : undefined, accent: to.accent, fontSize: 21, depth: d + 3, onClick: () => { L.climbOn(this.slot, run); Sfx.play('level-up'); this.scene.restart({ slot: this.slot }); } }));
    if (final || run.endless) add(addButton(this, { x: W / 2 - 150, y: H - 66, w: 270, h: 56, label: 'END THE LEGEND', sublabel: 'Frees this save', variant: 'ghost', accent: C.gold, fontSize: 18, depth: d + 3, onClick: () => { Save.noteDepth(L.depthPast(run)); Save.setRun(this.slot, null); this.scene.start('LegendsScene', { sky: true }); } }));
  }

  private showCrowning(signs: string[]): void {
    const { run } = this;
    const { add, W, H, d } = this.open('TAKE YOUR PLACE IN THE STARS', 0xffe9a0, 'Your legend is written under the sign you choose, and its charm is yours to wear everywhere.');
    Music.play('title');
    signs.forEach((id, i) => {
      const s = getSign(id)!, charm = starCharm(id), x = W / 2 + (i - (signs.length - 1) / 2) * 290, y = 326;
      const box = add(this.add.container(x, y).setDepth(d + 2)), g = this.add.graphics();
      box.add(g);
      const paint = (hot: boolean): void => {
        g.clear();
        g.fillStyle(0x080a24, 1); g.fillRoundedRect(-132, -196, 264, 392, 16); g.lineStyle(hot ? 4 : 2, hot ? 0xffffff : s.color, 1); g.strokeRoundedRect(-132, -196, 264, 392, 16);
        g.fillStyle(s.color, hot ? 0.2 : 0.09); g.fillCircle(0, -92, 88);
        g.lineStyle(hot ? 3 : 2, s.color, 0.85); for (const [a, b] of s.lines) g.lineBetween(s.stars[a][0] * 1.4, -92 + s.stars[a][1] * 1.4, s.stars[b][0] * 1.4, -92 + s.stars[b][1] * 1.4);
        for (const [a, b] of s.stars) star(g, a * 1.4, -92 + b * 1.4, hot ? 8 : 6.5, s.color, 1);
        if (charm) drawRune(g, charm, 0, 76, 32);
      };
      paint(false);
      box.add(this.add.text(0, 14, s.name.toUpperCase(), { fontSize: '24px', fontFamily: FONT_DISPLAY, color: hex(lighten(s.color, 0.3)) }).setOrigin(0.5));
      const body = this.add.text(0, 116, charm ? describeCharm(charm.base).join('\n') : '', { fontSize: '15px', fontFamily: FONT_UI, color: '#e8e4f8', align: 'center', wordWrap: { width: 236 } }).setOrigin(0.5, 0);
      fit(body, 74, 15); box.add(body);
      const hit = this.add.rectangle(0, 0, 264, 392, 0, 0).setInteractive({ useHandCursor: true });
      box.add(hit);
      hit.on('pointerover', () => { paint(true); Sfx.play('star'); }); hit.on('pointerout', () => paint(false));
      hit.on('pointerdown', () => {
        if (!run.crowning) return;
        delete run.crowning;
        const fresh = charm && !ownsCharm(charm.id);
        if (charm) grantCharm(charm.id);
        Save.inscribe({ element: run.element, sign: id, tier: run.tier, at: Date.now(), wins: run.stats.wins });
        Save.persist();
        this.next();
        if (charm && fresh) revealCharm(this, charm);
      });
    });
    add(this.add.text(W / 2, H - 46, run.tier < Save.MAX_TIER ? `Tier ${run.tier + 1} opens for new legends.` : 'There is no harder tier than this one.', { fontSize: '16px', fontFamily: FONT_UI, color: '#ffd970' }).setOrigin(0.5).setDepth(d + 2));
  }

  private showOver(run: Run): void {
    this.run = run;
    const { add, W, H, d } = this.open('THE LEGEND ENDS HERE', C.blood, `${themeOf(run.map.index).name}, ${run.map.rows - (L.nodeOf(run, run.at)?.row ?? 0)} squares from the top.`);
    add(new ElementPortrait(this, { x: 176, y: 210, w: 230, h: 170, elementId: run.element, mastered: run.build.masteryOn, depth: d + 2, scale: 1.35 }));
    add(this.add.text(176, 306, `${run.stats.wins} fights won\n${run.stats.elites} elites, ${run.stats.bosses} bosses\n✨ ${run.stats.earned} stardust found`, { fontSize: '16px', fontFamily: FONT_UI, color: '#c8c8e4', align: 'center', lineSpacing: 5 }).setOrigin(0.5, 0).setDepth(d + 2));
    for (const o of addBuildSheet(this, run.element, run.build, { x: 346, y: 112, w: W - 376, h: H - 130, depth: d + 2 }).objects) add(o as Obj);
    const again: UiButton = addButton(this, { x: 176, y: H - 72, w: 250, h: 54, label: 'BACK TO THE SKY', accent: C.gold, fontSize: 18, depth: d + 3, onClick: () => this.scene.start('LegendsScene') });
    add(again);
  }
}
