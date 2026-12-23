import Phaser from 'phaser';
import { Music, Sfx } from '../audio';
import { findElementDef } from '../data/ElementRoster';
import { paintSky, star, themeOf } from '../legends/LegendsArt';
import * as L from '../legends/LegendsRun';
import * as Save from '../legends/LegendsSave';
import { STAR_SIGNS, StarSign } from '../legends/StarSigns';
import { addPosterButton, addPosterHeader, addPosterPanel, C, ElementPanels, FONT_UI, leanSpan, PosterHeader, posterText, renderElementGrid } from '../ui';

const TAU = Math.PI * 2;

/** The door to Legends: three climbs side by side under the sky every finished one is written into. */
export class LegendsScene extends Phaser.Scene {
  private phase: 'slots' | 'element' | 'tier' = 'slots';
  private slot = 0;
  private element = 'fire';
  private tier = 0;
  private page = 0;
  private objs: { destroy(): void }[] = [];
  private skyG: Phaser.GameObjects.Graphics | null = null;
  private panels!: ElementPanels;
  private header!: PosterHeader;
  private sure = -1;
  private look: StarSign | null = null;
  private tip: Phaser.GameObjects.Text | null = null;

  constructor() { super({ key: 'LegendsScene' }); }

  init(): void { this.phase = 'slots'; this.objs = []; this.sure = -1; this.look = null; this.skyG = null; this.tip = null; this.page = 0; }

  create(): void {
    Music.play('title');
    paintSky(this.add.graphics().setDepth(-100), this.scale.width, this.scale.height, 12, 1.2);
    this.panels = new ElementPanels(this, () => this.render());
    this.header = addPosterHeader(this, { title: 'LEGENDS', color: 0xb8860b, depth: 24, onBack: () => this.back() });
    this.input.keyboard?.on('keydown-ESC', () => this.back());
    this.render();
  }

  private back(): void {
    if (this.phase === 'slots') { this.scene.start('TitleScene'); return; }
    this.phase = this.phase === 'tier' ? 'element' : 'slots';
    this.render();
  }

  private add_<V extends { destroy(): void }>(v: V): V { this.objs.push(v); return v; }
  private render(): void {
    for (const o of this.objs) o.destroy();
    this.objs = []; this.skyG = null; this.tip = null;
    if (this.phase === 'slots') this.renderSlots();
    else if (this.phase === 'element') this.renderElements();
    else this.renderTier();
  }

  // ── The sky ──────────────────────────────────────────────────────────

  private signAt(i: number): { x: number; y: number } { return { x: 90 + (i % 6) * 156, y: 142 + Math.floor(i / 6) * 128 + Math.sin(i * 2.1) * 8 }; }

  override update(time: number): void {
    const g = this.skyG;
    if (!g) return;
    g.clear();
    const sky = Save.inscriptions();
    STAR_SIGNS.forEach((s, i) => {
      const { x, y } = this.signAt(i), n = sky.filter((q) => q.sign === s.id), lit = n.length > 0, hot = this.look === s;
      const col = lit ? s.color : 0x8a93c8, a = lit ? 0.95 : hot ? 0.5 : 0.24;
      if (lit) { g.fillStyle(s.color, 0.07 + Math.sin(time / 900 + i) * 0.02); g.fillCircle(x, y, 60); }
      g.lineStyle(lit ? 2 : 1, col, a * 0.8);
      for (const [p, q] of s.lines) g.lineBetween(x + s.stars[p][0], y + s.stars[p][1], x + s.stars[q][0], y + s.stars[q][1]);
      s.stars.forEach(([sx, sy], k) => (lit ? star(g, x + sx, y + sy, 5 + Math.sin(time / 420 + k * 1.9) * 1.2, col, a) : (g.fillStyle(col, a), g.fillCircle(x + sx, y + sy, 1.7))));
      // Whoever was written here, as small lights in their own colours, going round it.
      n.slice(-10).forEach((q, k) => { const t = k / Math.min(10, n.length) * TAU + time / 6000; star(g, x + Math.cos(t) * 58, y + Math.sin(t) * 58, 5.5, findElementDef(q.element)?.color ?? 0xffffff, 1); });
    });
  }

  private tell(s: StarSign | null): void {
    this.look = s;
    if (!this.tip) return;
    if (!s) { const n = Save.inscriptions().length, b = Save.bestDepth(); this.tip.setText(n ? `${n} legend${n === 1 ? '' : 's'} written${b ? `   ·   ${b} squares past the last star` : ''}` : 'Climb three maps, beat the sky, and be written into it.'); return; }
    const all = Save.inscriptions().filter((q) => q.sign === s.id);
    this.tip.setText(all.length ? `${s.name}:  ${all.slice(-4).map((q) => `${findElementDef(q.element)?.name ?? q.element}${q.tier ? ` (tier ${q.tier})` : ''}, ${new Date(q.at).toLocaleDateString()}`).join('   ·   ')}` : `${s.name}. Nobody is written here yet.`);
  }

  // ── Slots ────────────────────────────────────────────────────────────

  private renderSlots(): void {
    const W = this.scale.width, H = this.scale.height;
    this.header.set('LEGENDS', '');
    this.skyG = this.add_(this.add.graphics().setDepth(1));
    this.tip = this.add_(this.add.text(W / 2, 366, '', { fontStyle: 'bold', fontSize: '15px', fontFamily: FONT_UI, color: '#ffe9a0', align: 'center' }).setOrigin(0.5).setDepth(20));
    STAR_SIGNS.forEach((s, i) => { const p = this.signAt(i); this.add_(this.add.circle(p.x, p.y, 60, 0, 0).setDepth(2).setInteractive().on('pointerover', () => this.tell(s)).on('pointerout', () => this.tell(null))); });
    this.tell(null);
    for (let i = 0; i < Save.SLOTS; i++) {
      const run = Save.getRun(i), el = run ? findElementDef(run.element) : undefined, box = leanSpan(i === 0 ? -60 : i * 320 + 3, i === 2 ? W + 60 : (i + 1) * 320 - 3, 386, H + 6);
      const mid = (i === 0 ? 184 : 160 + i * 320) + (H / 2 - box.y) * 0.17;
      const start = (): void => { if (run) { this.scene.start('LegendsMapScene', { slot: i }); return; } this.slot = i; this.phase = 'element'; this.render(); };
      const panel = this.add_(addPosterPanel(this, {
        ...box, color: el?.color ?? 0x4b4fa0, label: run ? '' : `LEGEND ${i + 1}`, sub: run ? undefined : 'Not started', size: 32, depth: 10,
        textAt: { x: mid - box.x, y: -56, ox: 0.5 }, textW: 260, onClick: start,
        fighters: run ? [{ id: run.element, mastered: run.build.masteryOn, scale: 1.75, dx: mid - box.x - 78, dy: -62 }] : [],
      }));
      if (!run) { this.add_(addPosterButton(this, { x: mid - 12, y: 566, w: 260, h: 64, label: 'NEW LEGEND', size: 26, color: 0xb8860b, depth: 18, onClick: start }).container); continue; }
      const row = L.nodeOf(run, run.at)?.row ?? 0, tx = mid - box.x - 4;
      panel.add([
        posterText(this, tx, -100, (el?.name ?? run.element).toUpperCase(), { size: 25, ox: 0, max: 146 }),
        this.add.text(tx - 2, -82, `${themeOf(run.map.index).name}\n${run.endless ? `${L.depthPast(run)} squares past the last star` : `Map ${run.map.index + 1} of 3, square ${row} of ${run.map.rows}`}\n${run.lives} ${run.lives === 1 ? 'life' : 'lives'}, ${run.dust} dust${run.tier ? `, tier ${run.tier}` : ''}`,
          { fontSize: '13px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#ffffff', lineSpacing: 2, wordWrap: { width: 150 } }).setShadow(0, 1, '#000000', 3, false, true),
      ]);
      this.add_(addPosterButton(this, { x: mid - 12, y: 554, w: 262, h: 58, label: 'CLIMB', size: 28, color: 0x16a34a, depth: 18, onClick: start }).container);
      this.add_(addPosterButton(this, { x: mid - 20, y: 608, w: 262, h: 32, label: this.sure === i ? 'REALLY ABANDON IT?' : 'ABANDON', color: this.sure === i ? C.blood : 0x4a4a66, size: 14, depth: 18, onClick: () => { if (this.sure === i) { Save.setRun(i, null); this.sure = -1; } else this.sure = i; this.render(); } }).container);
    }
  }

  // ── A new one ────────────────────────────────────────────────────────

  private renderElements(): void {
    this.header.set('WHO IS IT ABOUT?', 'You start bare: no upgrades, no mastery. The rest is found on the way.');
    for (const o of renderElementGrid(this, {
      other: null, page: this.page, panels: this.panels, accent: C.gold, showCustomize: false,
      onPageChange: (p) => { this.page = p; this.render(); },
      lockedLabel: (e) => (L.canClimb(e.id) ? null : 'CANNOT CLIMB'),
      onSelect: (id) => { this.element = id; this.tier = 0; if (Save.topTier() > 0) { this.tier = Save.topTier(); this.phase = 'tier'; this.render(); } else this.begin(); },
    })) this.add_(o);
  }

  private renderTier(): void {
    const W = this.scale.width, el = findElementDef(this.element), t = this.tier;
    this.header.set('HOW HARD A CLIMB?', '');
    const left = leanSpan(-60, 440, 74, this.scale.height + 6);
    this.add_(addPosterPanel(this, {
      ...left, color: el?.color ?? C.gold, label: (el?.name ?? this.element).toUpperCase(), size: 56, depth: 10, textAt: { x: 26 - left.x, y: left.h / 2 - 60, ox: 0 }, textW: 340,
      fighters: [{ id: this.element, scale: 5, dx: 24, dy: -50, look: 'right' }],
    }));
    const mid = (W + 470) / 2;
    this.add_(posterText(this, mid + 8, 190, t ? `TIER ${t}` : 'FIRST TIER', { size: 50, max: 270, depth: 14 }));
    this.add_(this.add.text(mid, 330, t ? `Foes start as if you were ${t * 3} squares higher.\nThey have ${t * 12}% more health and hit ${t * 6}% harder.\nThe Zodiac has ${t * 25}% more health.\nEvery win pays ${t * 20}% more shards.` : 'The legend as it was first told.', { fontSize: '17px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#ffffff', align: 'center', lineSpacing: 7 }).setOrigin(0.5).setDepth(14));
    for (const s of [-1, 1]) this.add_(addPosterButton(this, { x: mid + 8 + s * 180, y: 190, w: 62, h: 58, label: s < 0 ? '−' : '+', color: 0xb8860b, size: 32, disabled: t + s < 0 || t + s > Save.topTier(), depth: 16, onClick: () => { this.tier += s; this.render(); } }).container);
    this.add_(addPosterButton(this, { x: mid - 20, y: 510, w: 420, h: 84, label: 'BEGIN', size: 42, color: 0x16a34a, depth: 16, onClick: () => this.begin() }).container);
  }

  private begin(): void {
    L.newRun(this.slot, this.element, this.tier);
    Sfx.play('level-up');
    this.scene.start('LegendsMapScene', { slot: this.slot });
  }
}
