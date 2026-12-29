import { benchKeeper } from '../boss/venom/VenomSave';
import { note, wants } from '../quests/Quests';
import Phaser from 'phaser';
import * as PlayerData from '../data/PlayerData';
import { isCheatMode } from '../data/Cheats';
import { findRecipe, Recipe } from '../data/Recipes';
import { FocusDef } from '../data/Focuses';
import { findFocusMix, isAbstractVial, isLabMade } from '../data/FocusRecipes';
import { ABSTRACT_ELEMENT_IDS, ABSTRACT_ELEMENT_UNLOCK_MAP } from '../data/AbstractElements';
import { findElementDef } from '../data/ElementRoster';
import {
  C, T, DEPTH, FONT_DISPLAY, FONT_UI, hex, mix,
  addBackButton, addButton, addCurrencyMenu, addModal, addElementCrest,
} from '../ui';
import { LabBench } from '../ui/LabBench';
import { labMadeVials, VialShelf } from '../ui/VialShelf';
import { showFocusCard } from '../ui/FocusCard';
import { drawPlank, WOOD } from '../ui/Woodwork';
import { SpeechBubble } from '../ui/SpeechBubble';
import { ElementKeeper } from '../ui/characters/ElementKeeper';
import { Music, Sfx } from '../audio';

/** Two vials to a fusion. Two plain ones make an element; a Lab-made one and a base make a focus. */
const CAPACITY = 2;

/** A forge ingredient. */
interface LabElement { id: string; name: string; emoji: string; color: number }

const BASE_ELEMENTS: LabElement[] = [
  { id: 'fire',  name: 'Fire',  emoji: '🔥', color: 0xff4400 },
  { id: 'water', name: 'Water', emoji: '💧', color: 0x0088ff },
  { id: 'life',  name: 'Life',  emoji: '🌿', color: 0x44cc44 },
  { id: 'air',   name: 'Air',   emoji: '💨', color: 0xaaddff },
  { id: 'earth', name: 'Earth', emoji: '🪨', color: 0x887755 },
];

const ALL_ABSTRACT_ELEMENTS: LabElement[] = [
  { id: 'electricity', name: 'Electricity', emoji: '⚡', color: 0xffee00 },
  { id: 'slime',       name: 'Acid',        emoji: '🟢', color: 0x66cc44 },
  { id: 'fate',        name: 'Fate',        emoji: '🃏', color: 0x88eecc },
  { id: 'sound',       name: 'Sound',       emoji: '🔊', color: 0xff66cc },
  { id: 'light',       name: 'Light',       emoji: '✨', color: 0xfff4a8 },
];

/** What pressing COMBINE amounts to, decided before anything is animated. */
type Outcome =
  | { kind: 'say'; say: string; mood: 'thinking' | 'grumpy' }
  | { kind: 'explode'; say: string }
  | { kind: 'element' | 'sample'; recipe: Recipe; say: string }
  | { kind: 'focus'; focus: FocusDef; say: string };

const FLASK_X = 480;
const FLASK_Y = 338;
const BENCH_Y = 446;

export class LabScene extends Phaser.Scene {
  /** The flask, the vials and every animation between them. */
  private bench!: LabBench;

  private alchemist: ElementKeeper | null = null;
  private bubble: SpeechBubble | null = null;
  private purse!: { refresh: () => void };
  private combineLabel!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'LabScene' });
  }

  init(): void {
    this.alchemist = null;
    this.bubble = null;
  }

  create(): void {
    Music.play('lab');
    const { width, height } = this.scale;
    const cx = width / 2;
    const accent = C.arcane;
    const labLevel = PlayerData.getLabLevel();

    this.paintRoom(width, height, accent, labLevel);

    const back = () => this.scene.start('TitleScene');
    addBackButton(this, back);
    this.input.keyboard!.on('keydown-ESC', back);

    // The Disgraced Lab is below this one. Nothing hints at it until Venom's trapdoor fight is won — after
    // that the floor is quietly marked.
    if (PlayerData.isVenomDefeated()) {
      const prompt = this.add.text(cx, height - 16, '◈   P R E S S   S P A C E   ◈', {
        fontSize: '10px', fontFamily: FONT_DISPLAY, color: hex(mix(C.corrupt, 0x000000, 0.25)), letterSpacing: 4,
      }).setOrigin(0.5).setDepth(DEPTH.content);
      this.tweens.add({ targets: prompt, alpha: { from: 0.35, to: 1 }, duration: 2000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.input.keyboard!.on('keydown-SPACE', () => {
        this.cameras.main.fade(280, 0, 0, 0);
        this.time.delayedCall(300, () => this.scene.start('DisgracedLabScene'));
      });
    }

    // The Entanglement Lab, where Quantum is taught a new element. Cheat mode counts as
    // unlocked for the same reason the rosters treat it that way.
    if (PlayerData.isElementUnlocked('quantum') || isCheatMode()) {
      addButton(this, {
        x: 96, y: height - 36, w: 150, h: 32, label: '⚛ ENTANGLEMENT', accent: 0x7df9ff, fontSize: 11,
        onClick: () => this.scene.start('QuantumLabScene'),
      });
    }

    addButton(this, {
      x: 260, y: height - 36, w: 150, h: 32, label: 'MIX POTIONS', iconArt: 'flask', accent: 0x43c463, fontSize: 11,
      onClick: () => { this.scene.launch('PotionBenchScene'); this.scene.bringToTop('PotionBenchScene'); this.scene.pause(); },
    });

    this.purse = addCurrencyMenu(this, { lead: 'nuclei' });

    // ── The bench: Venom, flask, vials, the big red button ──
    this.alchemist = new ElementKeeper(this, 150, BENCH_Y, { elementId: benchKeeper().element, skinId: benchKeeper().skinId, scale: 3, depth: DEPTH.panel + 2 });
    // The bubble sits over his head in the top-left (x ≤ 250): clear of the flask, the vials
    // and the result cards, which all live right of x = 250.
    const m = this.alchemist.mouth();
    this.bubble = new SpeechBubble(this, {
      anchorX: m.x - 10, anchorY: m.y - 38, side: 'right', width: 190, offsetX: -120, accent: accent,
      depth: DEPTH.modal + 60, onTalk: (on) => this.alchemist?.setTalking(on),
    });

    this.bench = new LabBench(this, {
      flaskX: FLASK_X, flaskY: FLASK_Y, capacity: CAPACITY,
      elements: this.getAvailableElements(),
      canPour: (id, poured) => {
        const both = [...poured, id];
        if (both.filter(isLabMade).length === 2) return 'Two Lab-made elements don\'t mix. Lab-made needs a base.';
        if (both.some(isLabMade) && both.some(isAbstractVial)) return 'Lab-made with an abstract takes a Divine Nucleus. Not in this flask.';
        return null;
      },
      fullLine: 'Flask is full. Press COMBINE, or click the flask to empty it.',
      say: (line) => { this.alchemist?.setMood('grumpy'); this.bubble?.say([line]); },
      onPoured: (el, _poured, left) => {
        this.alchemist?.setMood('pleased');
        this.refreshNuclei();
        this.bubble?.say([left > 0 ? `${el.name} in. ${left} more.` : `${el.name} in. The flask is full — press COMBINE.`]);
      },
      onEmptied: () => { this.refreshNuclei(); this.bubble?.say(['Flask emptied. Nothing spent.']); },
    });

    this.buildVials(width);
    this.buildCombineButton(cx, accent);

    this.time.delayedCall(350, () => this.bubble?.say([this.openingLine()], { silent: true }));
  }

  update(_time: number, delta: number): void {
    this.bench.update(delta);
  }

  // ── The room ───────────────────────────────────────────────────────

  /** Slate tiles, a chalkboard with the title and the instruction, the bench, a wall shelf. */
  private paintRoom(width: number, height: number, accent: number, labLevel: number): void {
    const g = this.add.graphics().setDepth(DEPTH.backdrop);
    g.fillStyle(0x0d1216, 1); g.fillRect(0, 0, width, height);
    // Tiles, offset every other row, grout dark.
    const tw = 48;
    const th = 30;
    for (let row = 0; row * th < BENCH_Y; row++) {
      for (let col = -1; col * tw < width + tw; col++) {
        const x = col * tw + (row % 2 ? tw / 2 : 0);
        const y = row * th;
        const h = Math.sin((row * 7 + col * 13) * 12.9898) * 43758.5453;
        const u = h - Math.floor(h);
        g.fillStyle(mix(0x1c2a30, 0x24363c, u), 1);
        g.fillRect(x + 1, y + 1, tw - 2, th - 2);
        g.fillStyle(0xffffff, 0.04); g.fillRect(x + 1, y + 1, tw - 2, 1.5);
      }
    }
    // Light falls from above the bench; the top of the wall darkens.
    for (let k = 0; k < 14; k++) { g.fillStyle(0x000000, 0.05); g.fillRect(0, k * 10, width, 10); }
    for (let k = 10; k >= 1; k--) { g.fillStyle(accent, 0.012); g.fillCircle(FLASK_X, FLASK_Y, k * 30); }
    // Floor below the bench front: dark boards.
    g.fillStyle(0x0a0d10, 1); g.fillRect(0, BENCH_Y, width, height - BENCH_Y);
    // Vignette.
    for (let k = 0; k < 18; k++) {
      g.fillStyle(0x000000, 0.04 * (1 - k / 18));
      g.fillRect(k * 5, 0, 5, height); g.fillRect(width - k * 5 - 5, 0, 5, height);
      g.fillRect(0, height - k * 5 - 5, width, 5);
    }

    // ── Chalkboard ──
    const bx = width / 2;
    const bw = 540;
    const bh = 104;
    const by = 72;
    const b = this.add.graphics().setDepth(DEPTH.panel);
    g.fillStyle(0x000000, 0.4); g.fillRect(bx - bw / 2 + 4, by - bh / 2 + 6, bw, bh);
    drawPlank(b, bx - bw / 2 - 8, by - bh / 2 - 8, bw + 16, 8, { seed: 1 });
    drawPlank(b, bx - bw / 2 - 8, by + bh / 2, bw + 16, 8, { seed: 2 });
    drawPlank(b, bx - bw / 2 - 8, by - bh / 2, 8, bh, { seed: 3, vertical: true });
    drawPlank(b, bx + bw / 2, by - bh / 2, 8, bh, { seed: 4, vertical: true });
    b.fillStyle(0x1f3a2e, 1); b.fillRect(bx - bw / 2, by - bh / 2, bw, bh);
    // Chalk dust and half-erased ghosts of old formulas.
    for (let i = 0; i < 9; i++) {
      const h = Math.sin(i * 91.7) * 43758.5453;
      const u = h - Math.floor(h);
      b.fillStyle(0xffffff, 0.035); b.fillEllipse(bx - bw / 2 + u * bw, by - bh / 2 + ((u * 3.7) % 1) * bh, 40 + u * 60, 10);
    }
    b.lineStyle(1, 0xffffff, 0.08);
    for (let i = 0; i < 4; i++) {
      const y = by - bh / 2 + 14 + i * 24;
      b.lineBetween(bx - bw / 2 + 12, y, bx - bw / 2 + 12 + 60 + (i * 37) % 80, y + (i % 2 ? 2 : -2));
    }
    // Chalk tray with a stub of chalk.
    b.fillStyle(WOOD.dark, 1); b.fillRect(bx - 90, by + bh / 2 + 8, 180, 6);
    b.fillStyle(0xf1ece0, 1); b.fillRect(bx + 40, by + bh / 2 + 4, 16, 5);
    b.fillStyle(mix(accent, 0xffffff, 0.5), 1); b.fillRect(bx + 62, by + bh / 2 + 4, 12, 5);

    this.add.text(bx, by - 30, labLevel === 0 ? 'THE LAB' : `THE LAB  ·  LEVEL ${labLevel}`, {
      fontSize: '22px', fontFamily: FONT_DISPLAY, color: '#f1ece0', letterSpacing: 4,
    }).setOrigin(0.5).setDepth(DEPTH.content).setAlpha(0.92);
    const chalkAccent = hex(mix(accent, 0xffffff, 0.55));
    this.add.text(bx, by + 2, this.instruction(), {
      fontSize: '13px', fontFamily: FONT_UI, color: chalkAccent, align: 'center', wordWrap: { width: bw - 40 },
    }).setOrigin(0.5).setDepth(DEPTH.content).setAlpha(0.9);
    this.add.text(bx, by + 30, `${CAPACITY} VIALS  →  COMBINE  ·  ${this.costLine()}`, {
      fontSize: '10px', fontFamily: FONT_DISPLAY, color: '#cfd8d0', letterSpacing: 2,
    }).setOrigin(0.5).setDepth(DEPTH.content).setAlpha(0.75);

    // ── Bench ──
    const bench = this.add.graphics().setDepth(DEPTH.panel + 3);
    drawPlank(bench, -4, BENCH_Y, width + 8, 18, { seed: 21, lit: 0.12, nails: false });
    bench.fillStyle(WOOD.dark, 1); bench.fillRect(-4, BENCH_Y + 18, width + 8, 4);
    drawPlank(bench, -4, BENCH_Y + 22, width + 8, height - BENCH_Y - 22, { seed: 22, lit: -0.2 });
    // Drawers along the front, with brass pulls.
    for (const dx of [250, 640, 790]) {
      bench.fillStyle(0x000000, 0.3); bench.fillRoundedRect(dx - 56, BENCH_Y + 40, 112, 44, 3);
      bench.lineStyle(1, WOOD.lit, 0.35); bench.strokeRoundedRect(dx - 52, BENCH_Y + 44, 104, 36, 2);
      bench.fillStyle(0xc89a3c, 1); bench.fillRoundedRect(dx - 10, BENCH_Y + 60, 20, 5, 2);
    }
    // Stains and a scorch on the bench top around the flask.
    bench.fillStyle(0x000000, 0.25); bench.fillEllipse(FLASK_X, BENCH_Y + 8, 150, 12);
    bench.fillStyle(mix(accent, 0x000000, 0.5), 0.25); bench.fillEllipse(FLASK_X - 90, BENCH_Y + 9, 30, 6);
    bench.fillStyle(0x3a6a2a, 0.3); bench.fillEllipse(610, BENCH_Y + 7, 22, 5);
    // Open notebook and a quill on the left of the flask, by Venom's hand.
    bench.fillStyle(0xe6d7b0, 1); bench.fillRect(286, BENCH_Y - 10, 70, 12);
    bench.fillStyle(0xd0c09a, 1); bench.fillRect(321, BENCH_Y - 10, 35, 12);
    bench.lineStyle(1, 0x4a3a2a, 0.6);
    for (let i = 0; i < 3; i++) { bench.lineBetween(292, BENCH_Y - 7 + i * 3, 316, BENCH_Y - 7 + i * 3); bench.lineBetween(326, BENCH_Y - 7 + i * 3, 350, BENCH_Y - 7 + i * 3); }
    bench.lineStyle(2, 0x2a2a3a, 1); bench.lineBetween(360, BENCH_Y - 2, 384, BENCH_Y - 26);
  }

  private instruction(): string {
    return 'Pour two vials into the flask and press COMBINE.\nLab-made element + base = a focus.';
  }

  private costLine(): string {
    return '1 ⚛️  (3 ⚛️ ABSTRACT)';
  }

  private openingLine(): string {
    return `Nuclei: ${PlayerData.getNuclei()}. One a mix, three for two abstracts. Lab-made and a base make a focus.`;
  }

  // ── Vials ──────────────────────────────────────────────────────────

  private getUnlockedAbstractElements(): LabElement[] {
    const completed = PlayerData.getCompletedGauntlets();
    return ALL_ABSTRACT_ELEMENTS.filter((el) => {
      const needed = ABSTRACT_ELEMENT_UNLOCK_MAP[el.id];
      return needed ? completed.includes(needed) : false;
    });
  }

  private getAvailableElements(): LabElement[] {
    return [...BASE_ELEMENTS, ...this.getUnlockedAbstractElements(), ...labMadeVials()];
  }

  /** Base vials in a rack on the bench; abstract and Lab-made vials on a wall shelf above, a page at a time. */
  private buildVials(width: number): void {
    const rackLeft = 590;
    const rackW = width - rackLeft - 40;
    const step = rackW / BASE_ELEMENTS.length;
    // The rack: a plank with holes the vials stand in.
    const rack = this.add.graphics().setDepth(DEPTH.panel + 4);
    drawPlank(rack, rackLeft, BENCH_Y - 22, rackW, 10, { seed: 31, lit: 0.05 });
    for (let i = 0; i < BASE_ELEMENTS.length; i++) {
      rack.fillStyle(0x0a0806, 1); rack.fillEllipse(rackLeft + step * (i + 0.5), BENCH_Y - 17, 24, 7);
    }
    for (const lx of [rackLeft + 8, rackLeft + rackW - 8]) {
      rack.fillStyle(WOOD.dark, 1); rack.fillRect(lx - 3, BENCH_Y - 14, 6, 14);
    }
    BASE_ELEMENTS.forEach((el, i) => this.bench.addVial(el, rackLeft + step * (i + 0.5), BENCH_Y - 18));

    const abstract = this.getUnlockedAbstractElements();
    const made = labMadeVials();
    if (abstract.length + made.length > 0) {
      const shelfY = 300;
      const shelf = this.add.graphics().setDepth(DEPTH.panel);
      for (let i = 0; i < 5; i++) { shelf.fillStyle(0x000000, 0.1 * (1 - i / 5)); shelf.fillRect(rackLeft, shelfY + 10 + i * 2, rackW, 2); }
      drawPlank(shelf, rackLeft, shelfY, rackW, 10, { seed: 32 });
      shelf.fillStyle(WOOD.dark, 1); shelf.fillRect(rackLeft, shelfY + 10, rackW, 3);
      for (const bx of [rackLeft + 20, rackLeft + rackW - 20]) {
        shelf.lineStyle(3, 0x3b3a44, 1); shelf.beginPath(); shelf.moveTo(bx, shelfY + 12); shelf.lineTo(bx, shelfY + 30); shelf.lineTo(bx + 14, shelfY + 12); shelf.strokePath();
      }
      new VialShelf(this, this.bench, { x: rackLeft, y: shelfY, w: rackW, abstract, made, accent: C.arcane });
    }
  }

  // ── Combine ────────────────────────────────────────────────────────

  /** The big red button on the bench front. */
  private buildCombineButton(cx: number, accent: number): void {
    const bx = cx;
    const by = BENCH_Y + 96;
    const g = this.add.graphics().setDepth(DEPTH.content);
    const paint = (down: number, lit: number): void => {
      g.clear();
      // Brass plate screwed to the drawer front.
      g.fillStyle(0x000000, 0.35); g.fillRoundedRect(bx - 68, by - 48, 136, 100, 8);
      g.fillStyle(0x8a6a2a, 1); g.fillRoundedRect(bx - 66, by - 50, 132, 100, 8);
      g.fillStyle(0xc89a3c, 1); g.fillRoundedRect(bx - 62, by - 46, 124, 92, 6);
      g.lineStyle(1, 0xf0d48a, 0.5); g.strokeRoundedRect(bx - 58, by - 42, 116, 84, 5);
      for (const [sx, sy] of [[bx - 56, by - 40], [bx + 56, by - 40], [bx - 56, by + 40], [bx + 56, by + 40]]) {
        g.fillStyle(0x3b3a44, 1); g.fillCircle(sx, sy, 2.4);
        g.fillStyle(0x9a9aae, 1); g.fillRect(sx - 2, sy - 0.5, 4, 1);
      }
      // The button: a fat red dome in a dark well, sinking when pressed.
      g.fillStyle(0x1a0a0a, 1); g.fillCircle(bx, by - 8, 32);
      const r = 28 - down * 2;
      const dy = down * 4;
      g.fillStyle(mix(C.blood, 0x000000, 0.45), 1); g.fillCircle(bx, by - 8 + dy + 3, r);
      g.fillStyle(mix(C.blood, 0xffffff, lit * 0.2), 1); g.fillCircle(bx, by - 8 + dy, r);
      g.fillStyle(mix(C.blood, 0xffffff, 0.35 + lit * 0.2), 1); g.fillCircle(bx - 6, by - 16 + dy, r * 0.5);
      g.fillStyle(0xffffff, 0.75); g.fillEllipse(bx - 10, by - 20 + dy, 10, 5);
      for (let k = 3; k >= 1; k--) { g.fillStyle(accent, 0.05 * lit); g.fillCircle(bx, by - 8, 34 + k * 8); }
    };
    paint(0, 0);
    this.combineLabel = this.add.text(bx, by + 32, `COMBINE  ·  ${this.combineCost()}`, {
      fontSize: '10px', fontFamily: FONT_DISPLAY, color: '#2a1a08', letterSpacing: 2,
    }).setOrigin(0.5).setDepth(DEPTH.content + 1);

    const hit = this.add.circle(bx, by - 8, 34, 0xffffff, 0).setDepth(DEPTH.content + 2).setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => { paint(0, 1); Sfx.play('ui-hover'); });
    hit.on('pointerout', () => paint(0, 0));
    hit.on('pointerdown', () => {
      paint(1, 1);
      this.time.delayedCall(140, () => paint(0, 1));
      this.combine();
    });
  }

  /** The nuclei the current flask would cost, for the label under the button. */
  private combineCost(): string {
    const abs = this.bench.poured.filter((id) => ABSTRACT_ELEMENT_IDS.includes(id)).length;
    return abs === 2 ? '3 ⚛️' : '1 ⚛️';
  }

  private names(ids: string[]): string {
    return ids.map((id) => this.getAvailableElements().find((e) => e.id === id)?.name ?? id).join(' + ');
  }

  /** Decide what the flask makes — and pay for it — without animating anything yet. */
  private evaluate(): Outcome {
    const cap = CAPACITY;
    const ids = this.bench.poured;
    if (ids.length < cap) {
      return { kind: 'say', mood: 'thinking', say: `${cap - ids.length} more vial${cap - ids.length === 1 ? '' : 's'} first.` };
    }
    const have = PlayerData.getNuclei();
    const broke = (cost: number): Outcome => ({ kind: 'say', mood: 'grumpy', say: `That mix needs ${cost} nucle${cost === 1 ? 'us' : 'i'}. You have ${have}. The shop sells them.` });

    const [a, b] = ids;
    if (isLabMade(a) || isLabMade(b)) {
      const focus = findFocusMix('lab', a, b);
      if (!focus) return { kind: 'say', mood: 'thinking', say: `${this.names(ids)}: Lab-made needs a base. Nothing spent.` };
      const owner = findElementDef(focus.elementId)?.name ?? focus.elementId;
      if (PlayerData.isFocusUnlocked(focus.id)) return { kind: 'say', mood: 'thinking', say: `${this.names(ids)} → ${focus.name}, a ${owner} focus. Already made. Nothing spent.` };
      if (!PlayerData.spendNucleus()) return broke(1);
      PlayerData.unlockFocus(focus.id);
      this.refreshNuclei();
      return { kind: 'focus', focus, say: `${this.names(ids)} → ${focus.name}, a ${owner} focus. One nucleus spent, ${PlayerData.getNuclei()} left.` };
    }
    const a1 = ABSTRACT_ELEMENT_IDS.includes(a);
    const a2 = ABSTRACT_ELEMENT_IDS.includes(b);
    // Mixed base + abstract: fails and wastes 1 nucleus.
    if (a1 !== a2) {
      if (!PlayerData.spendNucleus()) return broke(1);
      this.refreshNuclei();
      note({ on: 'explode', grave: false });
      return { kind: 'explode', say: `${this.names(ids)}: base and abstract don't mix. One nucleus wasted. ${PlayerData.getNuclei()} left.` };
    }
    if (a1 && a2 && PlayerData.getLabLevel() < 1) {
      return { kind: 'say', mood: 'grumpy', say: 'Abstract fusion needs Lab level 1. The shop sells it.' };
    }
    const recipe = findRecipe(a, b);
    if (!recipe) {
      note({ on: 'explode', grave: false });
      return { kind: 'explode', say: `${this.names(ids)} → nothing. No recipe. Nothing spent.` };
    }
    if (PlayerData.isElementUnlocked(recipe.result)) {
      if (wants('sample')) {
        note({ on: 'sample', result: recipe.result });
        return { kind: 'sample', recipe, say: `${this.names(ids)} → ${recipe.resultName}. A sample, on the house. Nothing spent.` };
      }
      return { kind: 'say', mood: 'thinking', say: `${this.names(ids)} → ${recipe.resultName}. Already discovered. Nothing spent.` };
    }
    const cost = a1 && a2 ? 3 : 1;
    if (!PlayerData.spendNuclei(cost)) return broke(cost);
    PlayerData.unlockElement(recipe.result);
    note({ on: 'lab' });
    this.refreshNuclei();
    return { kind: 'element', recipe, say: `${this.names(ids)} → ${recipe.resultName}. ${cost} nucle${cost === 1 ? 'us' : 'i'} spent, ${PlayerData.getNuclei()} left.` };
  }

  private combine(): void {
    if (this.bench.busy) return;
    const outcome = this.evaluate();
    if (outcome.kind === 'say') {
      Sfx.play('ui-denied');
      this.alchemist?.setMood(outcome.mood);
      this.bubble?.say([outcome.say]);
      return;
    }
    this.bubble?.hide();
    this.alchemist?.lookAt(FLASK_X, FLASK_Y);
    // Heat the flask: the burner comes up and the mix boils for a beat before it resolves.
    this.bench.heatThen(() => {
      if (outcome.kind === 'explode') {
        this.alchemist?.blacken(1);
        this.bench.explode(() => this.bubble?.say([outcome.say], { hold: 1200 }));
        return;
      }
      if (outcome.kind === 'focus') {
        this.alchemist?.setMood('pleased');
        this.bench.succeed(outcome.focus.tint, () => {
          showFocusCard(this, outcome.focus, () => this.resetBench());
          this.bubble?.say([outcome.say], { hold: 1500 });
        });
        return;
      }
      const color = findElementDef(outcome.recipe.result)?.color ?? C.arcane;
      this.alchemist?.setMood('pleased');
      this.bench.succeed(color, () => {
        if (outcome.kind === 'sample') { this.resetBench(); this.bubble?.say([outcome.say], { hold: 1200 }); return; }
        this.showDiscoveryPopup(outcome.recipe.result, outcome.recipe.resultName, outcome.recipe.resultEmoji);
        this.bubble?.say([outcome.say], { hold: 1500 });
      });
    });
  }

  private refreshNuclei(): void {
    this.purse.refresh();
    this.combineLabel?.setText(`COMBINE  ·  ${this.combineCost()}`);
  }

  /** Clear the bench after a card is dismissed. */
  private resetBench(): void {
    this.bench.reset();
    this.refreshNuclei();
  }

  // ── Cards ──────────────────────────────────────────────────────────

  /**
   * The payoff moment for a fusion: the element you just made, standing in the frame.
   */
  private showDiscoveryPopup(elementId: string, name: string, emoji: string): void {
    const { width } = this.scale;
    const cx = width / 2;
    const accent = findElementDef(elementId)?.color ?? C.arcane;
    const objects: Phaser.GameObjects.GameObject[] = [];

    const modal = addModal(this, {
      w: 460, h: 344, accent, glow: 0.6, title: '✨  NEW ELEMENT DISCOVERED', depth: DEPTH.modal + 40,
    });
    objects.push(modal.scrim, ...modal.objects);

    const crest = addElementCrest(this, {
      x: cx, y: modal.contentTop + 78, w: 172, h: 138, elementId, name: `${emoji}  ${name}`, accent,
      mastered: PlayerData.isMasteryEnabled(elementId), depth: DEPTH.modal + 41, portraitScale: 0.78,
    });
    objects.push(...crest.objects);

    objects.push(this.add.text(cx, modal.contentTop + 168, `${emoji}  ${name.toUpperCase()}`, {
      fontSize: '28px', fontFamily: FONT_DISPLAY, color: hex(mix(accent, 0xffffff, 0.6)), letterSpacing: 2,
      stroke: hex(mix(accent, 0x000000, 0.8)), strokeThickness: 4,
    }).setOrigin(0.5).setDepth(DEPTH.modal + 42));
    objects.push(this.add.text(cx, modal.contentTop + 196, 'Now available in Element Select', {
      fontSize: '12px', fontFamily: FONT_UI, color: T.dim, letterSpacing: 1,
    }).setOrigin(0.5).setDepth(DEPTH.modal + 42));

    objects.push(addButton(this, {
      x: cx, y: modal.bottom - 38, w: 180, h: 44, label: 'CONTINUE', icon: '✔', accent, variant: 'solid', fontSize: 15,
      depth: DEPTH.modal + 42,
      onClick: () => { for (const o of objects) o.destroy(); this.resetBench(); },
    }).container);
  }
}
