import Phaser from 'phaser';
import { Music, Sfx } from '../../audio';
import { findElementDef } from '../../data/ElementRoster';
import { drawMat } from '../../skills/MatArt';
import { enough, listOf, spend, split, tokenName } from '../../skills/Pay';
import { matCount } from '../../skills/Skills';
import { bestFor, billFor, needsAt, patchBill, payBill, raftOwed, takeRaft, work, layRaft } from '../../skills/seafaring/Yardwork';
import { yardOf } from '../../skills/seafaring/Yards';
import { FONT_DISPLAY, FONT_MONO, FONT_UI } from '../../ui';
import * as Save from '../IslesSave';
import type { Pt } from '../IslesTypes';
import { onRightClick, woodButton } from '../world/IslesUi';
import {
  at, Blueprint, blueprintCells, BLUEPRINTS, copyCells, dismantle, FIT_IDS, FitKind, FITS, inYard, keyOf, Mat, MAT_IDS, MATS,
  partsOf, patch, shipFaults, shipStats, stockUp, TIERS,
} from './ShipBlocks';
import { drawBlock, drawFit, ShipDeck } from './ShipDeck';

/**
 * The shipwright's: a slipway on the left to build on, the parts on the right. A part comes out of the player's stock if
 * there is one, and is made of materials on the spot if not (`Yardwork.ts`; coins buy nothing here); whatever comes off the ship goes back into the stock, so nothing built
 * is ever wasted. Paint with the left button, take away with the right.
 */

type Tool = Mat | FitKind | 'remove';
const YARD = { x: 18, y: 64, w: 520, h: 558 };
const PX = 556, PW = 388;

export class ShipyardScene extends Phaser.Scene {
  private back: { area: string; pos: Pt } = { area: 'emberport', pos: { x: -1, y: -1 } };
  /** A seafaring court's own yard, where some things take half the materials. */
  private court: string | undefined;
  private tool: Tool = 'wood';
  private mirror = false;
  private prints = false;
  private cell = 40;
  private g!: Phaser.GameObjects.Graphics;
  private gShip!: Phaser.GameObjects.Graphics;
  private gFits!: Phaser.GameObjects.Graphics;
  private gHover!: Phaser.GameObjects.Graphics;
  private dyn: { destroy(): void }[] = [];
  private note!: Phaser.GameObjects.Text;
  /** What the held button is doing, and the last square it did it to. */
  private stroke: { off: boolean; last: string } | null = null;
  private accent = 0xff7a2f;

  constructor() { super('ShipyardScene'); }

  init(d: { area?: string; pos?: Pt }): void {
    this.court = yardOf(d.area)?.court;
    this.back = { area: d.area ?? 'emberport', pos: d.pos ?? { x: -1, y: -1 } };
    this.tool = 'wood'; this.mirror = false; this.prints = false; this.dyn = []; this.stroke = null;
  }

  create(): void {
    if (!Save.hasActive()) { this.scene.start('IslesSlotScene'); return; }
    Music.play('campaign');
    this.accent = findElementDef(Save.S().element)?.color ?? this.accent;
    this.drawRoom();
    this.g = this.add.graphics(); this.gShip = this.add.graphics(); this.gFits = this.add.graphics(); this.gHover = this.add.graphics();
    this.add.text(20, 14, 'THE SHIPYARD', { fontFamily: FONT_DISPLAY, fontSize: '28px', color: '#ffe2b0', stroke: '#1a0c04', strokeThickness: 6 });
    this.note = this.add.text(YARD.x + YARD.w / 2, YARD.y + YARD.h - 14, '', { fontFamily: FONT_DISPLAY, fontSize: '15px', color: '#ffe2b0', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5).setDepth(20);
    woodButton(this, 884, 30, 116, 32, 'Back (ESC)', () => this.leave(), { fontSize: 14 });
    this.input.mouse?.disableContextMenu();
    onRightClick(this, () => { if (this.prints) { this.prints = false; this.render(); } });
    const born = this.time.now;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const k = this.under(p);
      if (this.prints || !k || this.time.now - born < 200) return;
      this.stroke = { off: p.rightButtonDown() || this.tool === 'remove', last: '' };
      this.work(k);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { const k = this.under(p); if (this.stroke && k && p.isDown) this.work(k); });
    this.input.on('pointerup', () => { if (this.stroke) { this.stroke = null; Save.persist(); } });
    const kb = this.input.keyboard!;
    kb.on('keydown-ESC', () => { if (this.prints) { this.prints = false; this.render(); } else this.leave(); });
    kb.on('keydown-M', () => { this.mirror = !this.mirror; this.render(); });
    [...MAT_IDS, ...FIT_IDS].forEach((t, i) => kb.on(`keydown-${['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN'][i]}`, () => { this.tool = t; this.render(); }));
    this.render();
  }

  private leave(): void { Save.persist(); this.scene.start('IsleWorldScene', this.back); }

  // ── Building ─────────────────────────────────────────────────────────

  private get tier() { return TIERS[Save.S().boat.tier]; }
  private corner(): Pt { return { x: YARD.x + YARD.w / 2 - this.tier.w * this.cell / 2, y: YARD.y + (YARD.h - 26) / 2 - this.tier.h * this.cell / 2 }; }
  private spot(c: number, r: number): Pt { const o = this.corner(); return { x: o.x + (c + (this.tier.w - 1) / 2) * this.cell, y: o.y + r * this.cell }; }

  private under(p: Phaser.Input.Pointer): string | null {
    const o = this.corner(), c = Math.floor((p.worldX - o.x) / this.cell) - (this.tier.w - 1) / 2, r = Math.floor((p.worldY - o.y) / this.cell);
    return inYard(Save.S().boat.tier, c, r) ? keyOf(c, r) : null;
  }

  private work(key: string): void {
    if (!this.stroke || this.stroke.last === key) return;
    this.stroke.last = key;
    const [c, r] = at(key);
    let did = false;
    for (const k of this.mirror && c ? [key, keyOf(-c, r)] : [key]) did = (this.stroke.off ? this.take(k) : this.put(k)) || did;
    if (did) this.render();
  }

  private take(k: string): boolean {
    const b = Save.S().boat, x = b.cells[k];
    if (!x) return false;
    // What stands on a block comes off before the block does.
    if (x.f) { stockUp(b, x.f); delete x.f; } else { stockUp(b, x.b); delete b.cells[k]; }
    Sfx.play('ui-drop');
    return true;
  }

  private put(k: string): boolean {
    const s = Save.S(), b = s.boat, x = b.cells[k], part = this.tool as Mat | FitKind, isMat = part in MATS;
    if (isMat ? x?.b === part : x?.f === part) return false;
    if (!isMat && !x) { this.say('That needs a block under it.'); return false; }
    if (!(b.stock[part] ?? 0)) {
      const best = bestFor(part, this.court), needs = needsAt(best.r, this.court);
      if (!best.ok || !work(best.r, this.court)) { this.say(best.why ?? `${split(best.r.makes)[2]} of them take ${listOf(needs.map(tokenName))}.`); Sfx.play('ui-denied'); return false; }
    }
    b.stock[part]--;
    if (isMat) { if (x) stockUp(b, x.b); b.cells[k] = { ...(x ?? {}), b: part as Mat }; }
    else { if (x.f) stockUp(b, x.f); x.f = part as FitKind; }
    Sfx.play(isMat && part !== 'wood' ? 'clang' : 'hammer-forge');
    return true;
  }

  private say(t: string): void {
    this.note.setText(t).setAlpha(1);
    this.tweens.killTweensOf(this.note);
    this.tweens.add({ targets: this.note, alpha: 0, delay: 1800, duration: 500 });
  }

  // ── Drawing ──────────────────────────────────────────────────────────

  /** A slipway running down into the harbour, sheds either side. */
  private drawRoom(): void {
    const g = this.add.graphics();
    g.fillStyle(0x2a1a10, 1); g.fillRect(0, 0, 960, 640);
    for (let i = 0; i < 24; i++) { g.fillStyle(i % 2 ? 0x34210f : 0x2e1d0f, 1); g.fillRect(i * 40, 0, 39, 640); g.fillStyle(0x1a0f07, 0.6); g.fillCircle(i * 40 + 20, (i * 97) % 640, 2); }
    g.fillStyle(0x0f0905, 1); g.fillRoundedRect(YARD.x - 6, YARD.y - 6, YARD.w + 12, YARD.h + 12, 10);
    g.fillStyle(0x173a50, 1); g.fillRoundedRect(YARD.x, YARD.y, YARD.w, YARD.h, 8);
    for (let i = 0; i < 26; i++) { g.fillStyle(0x9ad8ff, 0.09); g.fillEllipse(YARD.x + 30 + (i * 173) % (YARD.w - 60), YARD.y + 14 + (i * 67) % (YARD.h - 28), 46, 5); }
    g.fillStyle(0x1a0f07, 0.92); g.fillRoundedRect(PX - 6, 58, PW + 10, 570, 10);
    g.lineStyle(2, 0x8a5a2a, 1); g.strokeRoundedRect(PX - 6, 58, PW + 10, 570, 10);
  }

  private txt(x: number, y: number, s: string, size: number, color: string, o: Phaser.Types.GameObjects.Text.TextStyle = {}): Phaser.GameObjects.Text {
    const t = this.add.text(x, y, s, { fontFamily: FONT_UI, fontSize: `${size}px`, color, ...o });
    this.dyn.push(t);
    return t;
  }
  private btn(x: number, y: number, w: number, label: string, fn: () => void, off = false): void {
    this.dyn.push(woodButton(this, x, y, w, 30, label, fn, { fontSize: 13, disabled: off }));
  }

  /** What something takes, as pictures: green where there is enough. Returns where it ended. */
  private cost(needs: readonly string[], x: number, y: number, size = 12): number {
    for (const t of needs) {
      const [, id, n] = split(t);
      drawMat(this.g, id, x + 7, y + size / 2 + 1, 7);
      const tx = this.txt(x + 17, y, `${n}`, size, enough(t) ? '#9dffb0' : '#e07a6a', { fontFamily: FONT_MONO });
      x += 24 + tx.width;
    }
    return x;
  }
  /** What is in the store, along the top: whatever the yard has a use for and there is some of. */
  private store(): void {
    const ids = ['driftwood', 'scrapiron', 'sea1', 'sea2', 'sea3', 'sea4', 'ambergris'].filter((id, i) => i < 3 || matCount(id) > 0);
    let x = PX + 8;
    for (const id of ids) { drawMat(this.g, id, x + 8, 78, 8); x += 24 + this.txt(x + 19, 71, `${matCount(id)}`, 13, '#ffe2b0', { fontFamily: FONT_MONO }).width; }
  }

  private render(): void {
    for (const d of this.dyn) d.destroy();
    this.dyn = [];
    const s = Save.S(), b = s.boat, g = this.g, T = this.tier;
    g.clear(); this.gHover.clear();
    this.cell = Math.floor(Math.min(52, (YARD.h - 40) / T.h, (YARD.w - 24) / T.w));
    const C = this.cell, o = this.corner();
    // The slipway itself: timbers under every square there is room for.
    g.fillStyle(0x3a2814, 1); g.fillRect(o.x - 6, o.y - 6, T.w * C + 12, T.h * C + 12);
    for (let r = 0; r < T.h; r++) for (let c = 0; c < T.w; c++) { g.fillStyle((r + c) % 2 ? 0x4a3520 : 0x44301c, 1); g.fillRect(o.x + c * C + 1, o.y + r * C + 1, C - 2, C - 2); }
    g.lineStyle(1.5, 0xffd27a, 0.35); g.lineBetween(o.x + T.w * C / 2, o.y, o.x + T.w * C / 2, o.y + T.h * C);
    g.fillStyle(0xffd27a, 0.5); g.fillTriangle(o.x + T.w * C / 2 - 9, o.y - 10, o.x + T.w * C / 2 + 9, o.y - 10, o.x + T.w * C / 2, o.y - 22);
    this.gShip.clear();
    if (Object.keys(b.cells).length) this.deck().drawBlocks(this.gShip);
    if (this.prints) this.renderPrints(); else this.renderParts();
  }

  /** The ship where it stands on the slipway. */
  private deck(): ShipDeck {
    const keys = Object.keys(Save.S().boat.cells).map(at), cs = keys.map((k) => k[0]), rs = keys.map((k) => k[1]);
    const a = this.spot(Math.min(...cs), Math.min(...rs)), z = this.spot(Math.max(...cs) + 1, Math.max(...rs) + 1);
    return new ShipDeck(Save.S().boat.cells, this.cell, (a.x + z.x) / 2, (a.y + z.y) / 2);
  }

  private renderParts(): void {
    const s = Save.S(), b = s.boat, g = this.g;
    this.store();
    this.txt(PX + PW - 8, 71, `${this.tier.w}×${this.tier.h}`, 13, '#c8a888').setOrigin(1, 0);
    // Parts: three stuffs to build of, four things to bolt on.
    const card = (part: Mat | FitKind, x: number, y: number, w: number, h: number, key: number): void => {
      const on = this.tool === part, def = part in MATS ? MATS[part as Mat] : FITS[part as FitKind], have = b.stock[part] ?? 0;
      g.fillStyle(on ? 0x5a3416 : 0x2e1c0e, 1); g.fillRoundedRect(x, y, w, h, 8); g.lineStyle(2, on ? 0xffb05a : 0x6a4422, 1); g.strokeRoundedRect(x, y, w, h, 8);
      if (part in MATS) { drawBlock(g, part as Mat, x + 9, y + 9, 32, 3); g.lineStyle(2, 0x120c08, 1); g.strokeRect(x + 9, y + 9, 32, 32); } else drawFit(g, part as FitKind, x + 27, y + 26, part === 'mast' ? 17 : 28, 0, { accent: this.accent });
      this.txt(x + 54, y + 7, def.name, 14, '#ffe2b0', { fontFamily: FONT_DISPLAY });
      if (have) this.txt(x + 54, y + 26, `${have} in stock`, 12, '#9dffb0');
      else {
        const best = bestFor(part, this.court), n = split(best.r.makes)[2];
        if (best.why) this.txt(x + 54, y + 26, best.why.replace('Needs Seafaring or Crafting', 'Opens at level').replace('.', ''), 11, '#c8a888');
        else { const end = this.cost(needsAt(best.r, this.court), x + 52, y + 26, 11); if (n > 1) this.txt(end, y + 26, `for ${n}`, 11, '#c8a888'); }
      }
      this.txt(x + w - 7, y + h - 5, `${key}`, 11, '#8a6a4a').setOrigin(1, 1);
      const z = this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => { this.tool = part; Sfx.play('ui-click'); this.render(); });
      this.dyn.push(z);
    };
    MAT_IDS.forEach((m, i) => card(m, PX + 4 + (i % 2) * 192, 98 + Math.floor(i / 2) * 56, 186, 50, i + 1));
    FIT_IDS.forEach((f, i) => card(f, PX + 4 + (i % 2) * 192, 222 + Math.floor(i / 2) * 56, 186, 50, i + 4));
    // Fourth square of the first block: take things off.
    const rm = this.tool === 'remove', rx = PX + 196, ry = 154;
    g.fillStyle(rm ? 0x5a1e16 : 0x2e1c0e, 1); g.fillRoundedRect(rx, ry, 186, 50, 8); g.lineStyle(2, rm ? 0xff8a6a : 0x6a4422, 1); g.strokeRoundedRect(rx, ry, 186, 50, 8);
    g.lineStyle(5, 0xff7a5a, 1); g.lineBetween(rx + 15, ry + 14, rx + 37, ry + 36); g.lineBetween(rx + 37, ry + 14, rx + 15, ry + 36);
    this.txt(rx + 54, ry + 7, 'Take off', 14, '#ffe2b0', { fontFamily: FONT_DISPLAY }); this.txt(rx + 54, ry + 26, 'or right-click', 12, '#c8a888');
    const z = this.add.zone(rx + 93, ry + 25, 186, 50).setInteractive({ useHandCursor: true });
    z.on('pointerdown', () => { this.tool = 'remove'; Sfx.play('ui-click'); this.render(); }); this.dyn.push(z);

    const about = this.tool === 'remove' ? 'Whatever comes off goes into your stock.' : this.tool in MATS ? MATS[this.tool as Mat].text : FITS[this.tool as FitKind].text;
    this.txt(PX + 8, 334, about, 13, '#e8d0b0', { wordWrap: { width: PW - 16 }, fontStyle: 'italic' });

    // What she would be like at sea.
    const st = shipStats(b.cells, b.upgrades), faults = shipFaults(b.cells);
    const bar = (i: number, label: string, v: number, max: number, text: string): void => {
      const y = 378 + i * 21;
      this.txt(PX + 8, y, label, 13, '#c8a888'); this.txt(PX + PW - 8, y, text, 13, '#ffe2b0', { fontFamily: FONT_MONO }).setOrigin(1, 0);
      g.fillStyle(0x0f0905, 1); g.fillRoundedRect(PX + 80, y + 3, 220, 10, 4); g.fillStyle([0x8ad8a0, 0x6ac8ff, 0xffc83a, 0xd8a0ff][i], 1); if (v > 0) g.fillRoundedRect(PX + 80, y + 3, Math.max(6, 220 * Math.min(1, v / max)), 10, 4);
    };
    bar(0, 'Hull', st.hull, 36, `${st.hull}`); bar(1, 'Speed', st.speed, 280, `${st.speed}`); bar(2, 'Turning', st.blocks ? st.handling : 0, 4, st.blocks ? st.handling.toFixed(1) : '0'); bar(3, 'Hold', st.blocks ? st.hold : 0, 2.8, `×${st.hold}`);
    this.txt(PX + 8, 466, faults.length ? `⚠ ${faults[0]}` : '✓ Ready to sail.', 14, faults.length ? '#ffb07a' : '#9dffb0', { wordWrap: { width: PW - 16 } });

    const next = TIERS[b.tier + 1], fix = b.plan ? patchBill(b) : { parts: 0, needs: [], ok: false }, owed = raftOwed(b);
    this.btn(PX + 97, 506, 186, `Mirror (M): ${this.mirror ? 'ON' : 'OFF'}`, () => { this.mirror = !this.mirror; this.render(); });
    this.btn(PX + 291, 506, 186, 'Blueprints', () => { this.prints = true; Sfx.play('ui-page'); this.render(); });
    if (owed) this.btn(PX + 97, 542, 186, 'Take a free raft', () => { takeRaft(b); layRaft(b); Save.persist(); Sfx.play('craft-complete'); this.say('A raft, for nothing. Nobody is left ashore.'); this.render(); });
    else this.btn(PX + 97, 542, 186, 'Take it all apart', () => { if (!Object.keys(b.cells).length) return; dismantle(b); Save.persist(); Sfx.play('ui-drop'); this.render(); }, !st.blocks);
    this.btn(PX + 291, 542, 186, fix.parts ? `Patch ${fix.parts} ${fix.parts === 1 ? 'part' : 'parts'}` : 'Nothing to patch', () => {
      if (!spend(fix.needs)) { this.say(`Takes ${listOf(fix.needs.map(tokenName))}.`); Sfx.play('ui-denied'); return; }
      patch(b); b.plan = null; Save.persist(); Sfx.play('craft-complete'); this.say('She is as she was.'); this.render();
    }, !fix.parts);
    const grow = next ? bestFor(`yard:${b.tier + 1}`, this.court) : null;
    this.btn(PX + 97, 580, 186, next ? `Bigger yard: ${next.w}×${next.h}` : 'The biggest yard', () => {
      if (!next || !grow) return;
      const needs = needsAt(grow.r, this.court);
      if (!work(grow.r, this.court)) { this.say(grow.why ?? `The ${next.name} takes ${listOf(needs.map(tokenName))}.`); Sfx.play('ui-denied'); return; }
      Save.persist(); Sfx.play('craft-complete'); this.say(`${next.name}: up to ${next.w}×${next.h} blocks.`); this.render();
    }, !next);
    if (fix.parts && fix.needs.length) { this.txt(PX + 198, 566, 'Patch:', 11, '#8a6a4a'); this.cost(fix.needs, PX + 236, 565, 11); }
    if (grow) { if (grow.why) this.txt(PX + 198, 584, grow.why, 11, '#c8a888'); else this.cost(needsAt(grow.r, this.court), PX + 196, 585, 11); }
    this.txt(PX + PW / 2, 612, 'Left button builds, right button takes off. 1–7 picks a part.', 12, '#8a6a4a').setOrigin(0.5);
  }

  private renderPrints(): void {
    const s = Save.S(), g = this.g;
    this.store();
    this.txt(PX + PW - 8, 71, 'BLUEPRINTS', 15, '#ffe2b0', { fontFamily: FONT_DISPLAY }).setOrigin(1, 0);
    BLUEPRINTS.forEach((p, i) => {
      const y = 98 + i * 118, cells = blueprintCells(p), bill = this.bill(p), st = shipStats(cells), small = p.tier > s.boat.tier;
      g.fillStyle(0x16324a, 1); g.fillRoundedRect(PX + 4, y, PW - 10, 110, 8); g.lineStyle(1.5, 0x6ab0d8, 0.8); g.strokeRoundedRect(PX + 4, y, PW - 10, 110, 8);
      g.lineStyle(1, 0x6ab0d8, 0.14); for (let k = 1; k < 9; k++) g.lineBetween(PX + 4, y + k * 12, PX + 104, y + k * 12);
      const rows = p.rows.length, deck = new ShipDeck(cells, Math.min(14, 98 / rows), PX + 56, y + 55);
      deck.drawBlocks(g, false); deck.drawFits(g, 0, { accent: this.accent });
      this.txt(PX + 112, y + 8, p.name, 15, '#e8f4ff', { fontFamily: FONT_DISPLAY });
      this.txt(PX + 112, y + 28, p.text, 11, '#a8cce4', { wordWrap: { width: 262 } });
      this.txt(PX + 112, y + 56, `Hull ${st.hull} · speed ${st.speed}`, 12, '#ffe2b0');
      if (bill.why) this.txt(PX + 112, y + 74, bill.why, 12, '#ffb07a'); else if (bill.needs.length) this.cost(bill.needs, PX + 110, y + 73, 11); else this.txt(PX + 112, y + 74, 'You have all of it.', 12, '#9dffb0');
      this.btn(PX + 316, y + 92, 116, small ? `Needs ${TIERS[p.tier].name}` : 'Lay her down', () => this.buy(p), small || !bill.ok);
    });
    this.btn(PX + PW / 2, 590, 200, 'Back to the parts', () => { this.prints = false; this.render(); });
  }

  /** What a blueprint takes past the stock and the ship that stands here now, which is taken apart for it. */
  private bill(p: Blueprint): ReturnType<typeof billFor> {
    const b = Save.S().boat, stock = { ...b.stock };
    for (const [part, n] of Object.entries(partsOf(b.cells))) stock[part] = (stock[part] ?? 0) + n;
    return billFor(partsOf(blueprintCells(p)), stock, this.court);
  }

  /** The old ship goes into the stock and the new one is laid down whole. */
  private buy(p: Blueprint): void {
    const b = Save.S().boat, bill = this.bill(p);
    if (!bill.ok) { this.say(bill.why ?? `Takes ${listOf(bill.needs.map(tokenName))}.`); return; }
    dismantle(b);
    if (!payBill(bill, this.court)) { this.say('Not enough materials.'); this.render(); return; }
    b.cells = copyCells(blueprintCells(p)); b.plan = null;
    for (const [part, n] of Object.entries(partsOf(b.cells))) b.stock[part] -= n;
    Save.persist();
    Sfx.play('craft-complete');
    this.prints = false;
    this.render();
    this.say(`${p.name}. Change whatever you like.`);
  }

  update(time: number): void {
    if (!this.gFits) return;
    const g = this.gHover, k = this.prints ? null : this.under(this.input.activePointer), C = this.cell;
    this.gFits.clear();
    if (Object.keys(Save.S().boat.cells).length) this.deck().drawFits(this.gFits, time / 1000, { accent: this.accent });
    g.clear();
    if (!k) return;
    const [c, r] = at(k);
    for (const x of this.mirror && c ? [c, -c] : [c]) {
      const p = this.spot(x, r);
      if (this.tool in MATS) { g.fillStyle(MATS[this.tool as Mat].lit, 0.35); g.fillRect(p.x, p.y, C, C); }
      g.lineStyle(2.5, this.tool === 'remove' ? 0xff7a5a : 0xffe2b0, 0.9); g.strokeRect(p.x + 1, p.y + 1, C - 2, C - 2);
    }
  }
}
