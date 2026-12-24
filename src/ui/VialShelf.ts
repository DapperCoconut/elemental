import Phaser from 'phaser';
import * as PlayerData from '../data/PlayerData';
import { LAB_MADE_IDS } from '../data/FocusRecipes';
import { findElementDef } from '../data/ElementRoster';
import { Sfx } from '../audio';
import { C, DEPTH, FONT_DISPLAY, FONT_UI, T, hex, mix } from './Theme';
import { addButton } from './Button';
import { BenchElement, LabBench } from './LabBench';

/** Vials for the Lab-made elements this save owns. */
export function labMadeVials(): BenchElement[] {
  return LAB_MADE_IDS.filter((id) => PlayerData.isElementUnlocked(id)).flatMap((id) => findElementDef(id) ?? []);
}

const PER_PAGE = 5;

/**
 * The wall shelf both labs share: the abstract vials, then the Lab-made ones, five to a page.
 * What is already in the flask stays there when the page turns.
 */
export class VialShelf {
  private pages: { title: string; els: BenchElement[] }[] = [];
  private page = 0;
  private title: Phaser.GameObjects.Text;
  private empty: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, private bench: LabBench, private opts: {
    /** Left end and top of the plank, and its length. */
    x: number; y: number; w: number;
    abstract: BenchElement[]; made: BenchElement[]; accent: number;
    /** Keeps an empty ABSTRACT page, saying this. */
    noAbstract?: string;
  }) {
    const { x, y, w, abstract, made } = opts;
    if (abstract.length || opts.noAbstract) this.pages.push({ title: 'ABSTRACT', els: abstract });
    const n = Math.ceil(made.length / PER_PAGE);
    for (let i = 0; i < n; i++) this.pages.push({ title: `LAB-MADE  ${i + 1}/${n}`, els: made.slice(i * PER_PAGE, (i + 1) * PER_PAGE) });

    const rowY = y - 88;
    this.title = scene.add.text(x + w / 2, rowY, '', {
      fontSize: '9px', fontFamily: FONT_DISPLAY, color: hex(mix(C.corrupt, 0xffffff, 0.3)), letterSpacing: 3,
    }).setOrigin(0.5).setDepth(DEPTH.content);
    this.empty = scene.add.text(x + w / 2, y - 30, opts.noAbstract ?? '', {
      fontSize: '10px', fontFamily: FONT_UI, color: T.ghost,
    }).setOrigin(0.5).setDepth(DEPTH.content);
    if (this.pages.length > 1) {
      for (const dir of [-1, 1]) {
        addButton(scene, {
          x: x + w / 2 + dir * 100, y: rowY, w: 40, h: 24, label: dir < 0 ? '◀' : '▶', accent: opts.accent, fontSize: 12,
          depth: DEPTH.content, onClick: () => this.turn(dir),
        });
      }
    }
    this.fill();
  }

  private turn(dir: number): void {
    if (this.bench.busy) return;
    Sfx.play('ui-click', { volume: 0.4 });
    this.bench.removeVials(this.pages[this.page].els.map((e) => e.id));
    this.page = (this.page + dir + this.pages.length) % this.pages.length;
    this.fill();
  }

  private fill(): void {
    const { x, y, w } = this.opts;
    const { title, els } = this.pages[this.page];
    this.title.setText(title);
    this.empty.setVisible(els.length === 0);
    const step = w / Math.max(els.length, 3);
    els.forEach((el, i) => this.bench.addVial(el, x + step * (i + 0.5), y - 1));
  }
}
