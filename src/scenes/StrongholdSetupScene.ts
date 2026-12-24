import Phaser from 'phaser';
import * as PlayerData from '../data/PlayerData';
import { allSelectableElements, ElementDef, lockedElements } from '../data/ElementRoster';
import { getElementProfile } from '../data/ElementProfiles';
import {
  C, T, DEPTH, FONT_UI, hex, mix, showToast, ElementPortrait, fitText,
  addPosterBackdrop, addPosterButton, addPosterHeader, addRosterPhoto, addRosterTile, bakeTiles, fitTiles,
  LEAN, leanPoints, paintLean, posterText, PosterButton, RosterTile, wireUnlockTip,
} from '../ui';
import { Music, Sfx } from '../audio';
import { TOWER_DEFS } from '../stronghold/StrongholdTowers';
import { BODY_LABEL, ROLE_LABEL } from '../stronghold/StrongholdTypes';
import { STRONGHOLD_DIFFICULTIES, StrongholdDifficultyId, recordKey } from '../stronghold/StrongholdWaves';
import { STRONGHOLD_MAPS, getStrongholdMap } from '../stronghold/StrongholdMap';

export const STRONGHOLD_ACCENT = 0x60a5fa;
export const MAX_TOWER_PICKS = 6;

/**
 * Stronghold loadout: pick a difficulty and up to six elements to bring as towers.
 *
 * Reads the same roster as every other picker (`allSelectableElements`), filtered to the
 * elements that have a tower moveset — which is every element with a character of its own.
 */
export class StrongholdSetupScene extends Phaser.Scene {
  private difficulty: StrongholdDifficultyId = 'normal';
  private mapId = 'kingsroad';
  private mapObjects: Phaser.GameObjects.GameObject[] = [];
  private picks: string[] = [];
  private tiles = new Map<string, RosterTile>();
  private detailObjects: { destroy(): void }[] = [];
  private loadoutObjects: Phaser.GameObjects.GameObject[] = [];
  private diffButtons: PosterButton[] = [];
  private diffDesc: Phaser.GameObjects.Text | null = null;
  private bestText: Phaser.GameObjects.Text | null = null;
  private startBtn: PosterButton | null = null;
  private roster: ElementDef[] = [];

  constructor() {
    super({ key: 'StrongholdSetupScene' });
  }

  init(data?: { picks?: string[]; difficulty?: StrongholdDifficultyId; map?: string }): void {
    this.picks = data?.picks ? [...data.picks] : [];
    this.difficulty = data?.difficulty ?? 'normal';
    this.mapId = getStrongholdMap(data?.map).id;
    this.tiles.clear();
    this.detailObjects = [];
    this.loadoutObjects = [];
    this.diffButtons = [];
    this.mapObjects = [];
  }

  create(): void {
    Music.play('menu');
    const { width, height } = this.scale;
    addPosterBackdrop(this, 0x2563eb, 0x16a34a);
    addPosterHeader(this, { title: 'STRONGHOLD', sub: 'Pick a map, a difficulty and up to six elements to stand as towers.', color: 0x2563eb, onBack: () => this.scene.start('TitleScene') });

    this.roster = allSelectableElements().filter((e) => !!TOWER_DEFS[e.id]);
    this.renderMaps();

    // ── Difficulty ────────────────────────────────────────────────────
    STRONGHOLD_DIFFICULTIES.forEach((d, i) => {
      this.diffButtons.push(addPosterButton(this, {
        x: 86 + i * 138, y: 214, w: 138, h: 34, label: d.label.toUpperCase(), color: d.color, size: 16,
        onClick: () => { this.difficulty = d.id; this.refreshDifficulty(); },
      }));
    });
    const line = (x: number, y: number, ox: number): Phaser.GameObjects.Text => this.add.text(x, y, '', { fontSize: '13px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#ffffff' }).setOrigin(ox, 0.5).setDepth(DEPTH.content);
    this.diffDesc = line(24, 243, 0);
    this.bestText = posterText(this, width - 22, 214, '', { size: 18, ox: 1, color: T.gold });
    this.refreshDifficulty();

    // ── Loadout strip + start ─────────────────────────────────────────
    const bar = this.add.graphics().setDepth(DEPTH.panel - 1);
    bar.fillStyle(0x05040a, 0.88); bar.fillRect(0, 474, width, height - 474);
    bar.fillStyle(0x2563eb, 1); bar.fillRect(0, 474, width, 3);
    this.startBtn = addPosterButton(this, { x: width - 156, y: height - 40, w: 288, h: 62, label: 'HOLD THE ROAD', icon: 'castle', size: 23, color: 0x16a34a, onClick: () => this.start() });

    this.renderGrid();
    this.renderLoadout();
    this.showTower(null);

    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('TitleScene'));
    this.input.keyboard?.on('keydown-J', () => this.openJournal());
    this.input.keyboard?.on('keydown-ENTER', () => this.start());
  }

  private refreshDifficulty(): void {
    STRONGHOLD_DIFFICULTIES.forEach((x, i) => this.diffButtons[i].setColor(x.id === this.difficulty ? x.color : mix(x.color, 0x0a0812, 0.68)));
    const d = STRONGHOLD_DIFFICULTIES.find((x) => x.id === this.difficulty)!;
    this.diffDesc?.setText(d.description);
    const best = PlayerData.getStrongholdBest(recordKey(this.mapId, d.id));
    this.bestText?.setText(best > 0 ? `BEST: WAVE ${best}` : 'NO RECORD YET');
  }

  // ── Maps ──────────────────────────────────────────────────────────

  /** Three map plates across the top, each with a drawn preview of its roads and water. */
  private renderMaps(): void {
    for (const o of this.mapObjects) o.destroy();
    this.mapObjects = [];
    const pw = 306, ph = 118, gap = 6, y = 74;
    const x0 = this.scale.width / 2 - ((pw + gap) * STRONGHOLD_MAPS.length - gap) / 2;
    STRONGHOLD_MAPS.forEach((m, i) => {
      const x = x0 + i * (pw + gap), box = { x: x + pw / 2, y: y + ph / 2, w: pw, h: ph };
      const on = m.id === this.mapId;
      const g = this.add.graphics().setDepth(DEPTH.content);
      this.mapObjects.push(g);
      paintLean(g, box, on ? m.tagColor : mix(m.tagColor, 0x0a0812, 0.7), { hot: on, dots: on });
      // Preview: the field squashed into a window.
      const px = x + 14, py = y + 23, pW = 128, pH = 72;
      const sx = pW / 960, sy = pH / 492;
      const P = (pt: { x: number; y: number }): { x: number; y: number } => ({ x: px + Phaser.Math.Clamp(pt.x, 0, 960) * sx, y: py + Phaser.Math.Clamp(pt.y - 56, 0, 492) * sy });
      g.fillStyle(m.theme.ground[0], 1); g.fillRect(px, py, pW, pH);
      g.fillStyle(m.theme.water.shallow, 1);
      for (const w of m.water) {
        if (w.kind === 'ellipse') { const c = P(w); g.fillEllipse(c.x, c.y, w.rx * 2 * sx, w.ry * 2 * sy); }
        else if (w.kind === 'rect') { const c = P(w); g.fillRect(c.x, c.y, Math.min(w.w * sx, px + pW - c.x), Math.min(w.h * sy, py + pH - c.y)); }
        else { g.lineStyle(Math.max(2, w.hw * 2 * sx), m.theme.water.shallow, 1); g.beginPath(); const a = P(w.pts[0]); g.moveTo(a.x, a.y); for (const q of w.pts.slice(1)) { const b = P(q); g.lineTo(b.x, b.y); } g.strokePath(); }
      }
      g.fillStyle(m.theme.hazard.glow, 1);
      for (const w of m.hazards) {
        if (w.kind === 'ellipse') { const c = P(w); g.fillEllipse(c.x, c.y, w.rx * 2 * sx, w.ry * 2 * sy); }
        else if (w.kind === 'river') { g.lineStyle(Math.max(2, w.hw * 2 * sx), m.theme.hazard.glow, 1); g.beginPath(); const a = P(w.pts[0]); g.moveTo(a.x, a.y); for (const q of w.pts.slice(1)) { const b = P(q); g.lineTo(b.x, b.y); } g.strokePath(); }
      }
      for (const tr of m.tracks) {
        g.lineStyle(3, m.theme.road[2], 1);
        g.beginPath(); const a = P(tr[0]); g.moveTo(a.x, a.y);
        for (const q of tr.slice(1)) { const b = P(q); g.lineTo(b.x, b.y); }
        g.strokePath();
      }
      const k = P(m.tracks[0][m.tracks[0].length - 1]);
      g.fillStyle(C.gold, 1); g.fillRect(k.x - 3, k.y - 4, 6, 7);
      g.lineStyle(2, 0x05030a, 1); g.strokeRect(px, py, pW, pH);

      const tx = x + 153, small = (dy: number, s: string): Phaser.GameObjects.Text =>
        this.add.text(tx, y + dy, s, { fontSize: '12px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#ffffff', wordWrap: { width: 146 }, lineSpacing: -1 }).setShadow(0, 1, '#000000', 3, false, true).setDepth(DEPTH.content + 1);
      this.mapObjects.push(posterText(this, tx, y + 16, m.name, { size: 17, ox: 0, max: 148, depth: DEPTH.content + 1 }),
        small(28, `${m.tag}${m.tracks.length > 1 ? ', TWO ROADS' : ''}`), small(44, m.blurb));
      const z = this.add.zone(x + pw / 2, y + ph / 2, pw, ph).setInteractive({ useHandCursor: true }).setDepth(DEPTH.content + 1);
      z.on('pointerdown', () => { if (this.mapId === m.id) return; Sfx.click(); this.mapId = m.id; this.renderMaps(); this.refreshDifficulty(); });
      this.mapObjects.push(z);
    });
  }

  // ── Roster ────────────────────────────────────────────────────────

  /** Every element that can stand as a tower, on one page. */
  private renderGrid(): void {
    const { width } = this.scale, top = 258, floor = 470, gap = 4;
    const all = [...this.roster, ...lockedElements().filter((e) => !!TOWER_DEFS[e.id])];
    const { cols, tileW, tileH } = fitTiles(all.length, width - 70, floor - top, { max: 96, min: 32, gap, aspect: 0.82 });
    const rows = Math.ceil(all.length / cols), y0 = top + (floor - top - rows * (tileH + gap) + gap) / 2 + tileH / 2;
    const tiles = all.map((el, i) => {
      const row = Math.floor(i / cols), inRow = Math.min(cols, all.length), grey = i >= this.roster.length;
      const box = { w: tileW, h: tileH, y: y0 + row * (tileH + gap), x: width / 2 + ((i % cols) - (inRow - 1) / 2) * (tileW + gap) + ((rows - 1) / 2 - row) * (tileH + gap) * LEAN };
      const tile = addRosterTile(this, { id: el.id, name: el.name, color: el.color, grey, ...box });
      if (grey) {
        wireUnlockTip(this, tile, el, box);
        tile.hit.on('pointerover', () => tile.paint({ state: 'hot' })).on('pointerout', () => tile.paint({ state: 'idle' }));
        return tile;
      }
      this.tiles.set(el.id, tile);
      tile.hit.on('pointerover', () => { this.paint(el.id, true); this.showTower(el.id); });
      tile.hit.on('pointerout', () => this.paint(el.id, false));
      tile.hit.on('pointerdown', (p: Phaser.Input.Pointer) => { if (p.rightButtonDown()) this.openJournal(el.id); else this.toggle(el.id); });
      return tile;
    });
    bakeTiles(this, tiles);
  }

  private paint(id: string, hot: boolean): void {
    const on = this.picks.includes(id);
    this.tiles.get(id)?.paint({ state: on ? 'on' : hot ? 'hot' : 'idle', muted: !on && this.picks.length >= MAX_TOWER_PICKS });
  }

  /** The strip under the roster: how the tower being pointed at plays. */
  private showTower(id: string | null): void {
    for (const o of this.detailObjects) o.destroy();
    this.detailObjects = [];
    const el = id ? this.roster.find((e) => e.id === id) : undefined, y = 514, { width } = this.scale;
    this.detailObjects.push(addPosterButton(this, { x: width - 76, y, w: 124, h: 44, label: 'JOURNAL', icon: 'book', size: 14, color: 0xb8860b, onClick: () => this.openJournal(id ?? undefined) }).container);
    if (!el) {
      this.detailObjects.push(posterText(this, 24, y, 'POINT AT AN ELEMENT TO SEE HOW ITS TOWER PLAYS', { size: 20, ox: 0, max: 760 }));
      return;
    }
    const def = TOWER_DEFS[el.id], g = this.add.graphics().setDepth(DEPTH.panel), box = { x: 62, y: y + 1, w: 96, h: 66 };
    paintLean(g, box, el.color);
    const words = (dy: number, s: string, color = '#ffffff'): void => {
      const t = this.add.text(268, y + dy, s, { fontSize: '13px', fontFamily: FONT_UI, color }).setOrigin(0, 0.5).setDepth(DEPTH.content);
      fitText(t, 536);
      this.detailObjects.push(t);
    };
    this.detailObjects.push(g,
      new ElementPortrait(this, { x: box.x, y: box.y, w: box.w, h: box.h, elementId: el.id, mastered: false, depth: DEPTH.panel + 1, scale: 0.82, mask: leanPoints(box, -2), foot: 0.5 }),
      posterText(this, 122, y - 14, el.name.toUpperCase(), { size: 22, ox: 0, max: 134 }),
      posterText(this, 122, y + 14, `${def.cost} COINS`, { size: 15, ox: 0, color: T.gold }));
    words(-22, `${ROLE_LABEL[def.role]}  ·  ${BODY_LABEL[def.body.kind]}  ·  ${def.signature.name}`, hex(mix(el.color, 0xffffff, 0.6)));
    words(0, def.blurb);
    words(22, `Paths: ${def.paths.map((p) => p.name).join(', ')}. Right-click for its journal page.`, T.normal);
  }

  /** Every tower's paths and every husk family, over this screen. */
  private openJournal(focus?: string): void {
    if (this.scene.isActive('StrongholdJournalScene')) return;
    Sfx.click();
    this.scene.launch('StrongholdJournalScene', { loadout: this.picks, focus: focus ?? this.picks[0], caller: 'StrongholdSetupScene' });
    this.scene.bringToTop('StrongholdJournalScene');
  }

  private toggle(id: string): void {
    const at = this.picks.indexOf(id);
    if (at >= 0) { this.picks.splice(at, 1); Sfx.play('ui-toggle-off'); }
    else if (this.picks.length >= MAX_TOWER_PICKS) { Sfx.denied(); showToast(this, 'Six towers is the limit. Remove one first.', { accent: C.blood }); return; }
    else { this.picks.push(id); Sfx.play('ui-toggle-on'); }
    for (const e of this.roster) this.paint(e.id, false);
    this.renderLoadout();
  }

  // ── Loadout strip ─────────────────────────────────────────────────

  private renderLoadout(): void {
    for (const o of this.loadoutObjects) o.destroy();
    this.loadoutObjects = [];
    const y = this.scale.height - 40, w = 98, h = 62, g = this.add.graphics().setDepth(DEPTH.panel), photos: ReturnType<typeof addRosterPhoto>[] = [];
    this.loadoutObjects.push(g);
    for (let i = 0; i < MAX_TOWER_PICKS; i++) {
      const box = { x: 66 + i * (w + 4), y, w, h }, el = this.roster.find((e) => e.id === this.picks[i]);
      if (!el) {
        g.fillStyle(0x15121f, 1); g.fillPoints(leanPoints(box), true, true); g.lineStyle(2, 0x44405a, 1); g.strokePoints(leanPoints(box), true, true);
        this.loadoutObjects.push(posterText(this, box.x, y, `${i + 1}`, { size: 26, color: '#5c5876' }));
        continue;
      }
      paintLean(g, box, el.color, { dots: false });
      const photo = addRosterPhoto(this, el.id, box.x + 2, y - 10, 38, DEPTH.content);
      photos.push(photo);
      const z = this.add.zone(box.x, y, w, h).setInteractive({ useHandCursor: true }).setDepth(DEPTH.content + 2);
      z.on('pointerdown', () => this.toggle(el.id));
      z.on('pointerover', () => this.showTower(el.id));
      this.loadoutObjects.push(photo.image, z, posterText(this, box.x - 4, y + 20, el.name.toUpperCase(), { size: 13, max: w - 12, stroke: 3 }));
    }
    this.loadoutObjects.push(bakeTiles(this, photos));
    this.startBtn?.setDisabled(this.picks.length === 0);
  }

  private start(): void {
    if (this.picks.length === 0) { Sfx.denied(); showToast(this, 'Pick at least one element to build with.', { accent: C.blood }); return; }
    Sfx.play('scene-transition');
    this.scene.start('StrongholdScene', { elements: [...this.picks], difficulty: this.difficulty, map: this.mapId });
  }
}
