import Phaser from 'phaser';
import { FONT_DISPLAY, FONT_UI } from './Theme';
import {
  CREATION_ITEMS, CREATION_NODES, CREATION_NODE_BY_ID, CREATION_RECIPES, buyNode, canPay, getFoundRecipes,
  getKnowledgePoints, getOwnedNodes, nodeState, recipeText,
  type CreationItemId, type CreationNode, type CreationNodeId, type CreationRecipe,
} from '../data/CreationTree';
import { drawItemIcon } from '../elements/kits/CreationCraftVisuals';
import { Sfx } from '../audio';

/**
 * Creation's Inventor's Journal (recipes found + the knowledge tree) and the in-match Craft menu.
 * Both are plain GameObjects in one container; every press lands on a Zone, so they work the same
 * in the arena (fixed to the camera) and on the element panel.
 */

const ident = (c: number): number => c;

const BRANCH_COLOR: Record<CreationNode['branch'], number> = {
  core: 0xffdd88, charge: 0xffcc33, rocket: 0xee7733, exo: 0x88aacc, enhance: 0x55aaff, resource: 0x77cc66,
};

const PAPER = 0x2a1f14;
const PAPER_EDGE = 0x8a6a3a;
const INK = '#f0dcb0';
const INK_DIM = '#8a7a5a';

export interface JournalHost {
  depth: number;
  /** Fixed to the camera (the arena), not to the world. */
  fixed: boolean;
  /** A node was just bought (the arena re-reads the tree). */
  onBought?: (id: CreationNodeId) => void;
  onClose?: () => void;
}

function panelBg(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number): void {
  g.fillStyle(0x000000, 0.55);
  g.fillRoundedRect(x + 4, y + 5, w, h, 10);
  g.fillStyle(PAPER, 0.97);
  g.fillRoundedRect(x, y, w, h, 10);
  g.lineStyle(2, PAPER_EDGE, 1);
  g.strokeRoundedRect(x, y, w, h, 10);
  g.lineStyle(1, PAPER_EDGE, 0.35);
  g.strokeRoundedRect(x + 5, y + 5, w - 10, h - 10, 7);
}

export class CreationJournalPanel {
  readonly container: Phaser.GameObjects.Container;
  private tab: 'recipes' | 'tree' = 'tree';
  private body: Phaser.GameObjects.GameObject[] = [];
  private hoverNode: CreationNodeId | null = null;
  private treeGfx: Phaser.GameObjects.Graphics | null = null;
  private tipText: Phaser.GameObjects.Text | null = null;
  private pointsText: Phaser.GameObjects.Text | null = null;
  private layout = new Map<CreationNodeId, { x: number; y: number }>();

  constructor(
    private scene: Phaser.Scene,
    readonly x: number, readonly y: number, readonly w: number, readonly h: number,
    private host: JournalHost,
  ) {
    this.container = scene.add.container(0, 0).setDepth(host.depth);
    if (host.fixed) this.container.setScrollFactor(0);
    this.build();
  }

  contains(sx: number, sy: number): boolean {
    return sx >= this.x && sx <= this.x + this.w && sy >= this.y && sy <= this.y + this.h;
  }

  destroy(): void { this.container.destroy(true); }

  private add<T extends Phaser.GameObjects.GameObject>(o: T, keep = false): T {
    this.container.add(o);
    if (!keep) this.body.push(o);
    if (this.host.fixed && 'setScrollFactor' in o) (o as unknown as Phaser.GameObjects.Components.ScrollFactor).setScrollFactor(0);
    return o;
  }

  private text(x: number, y: number, s: string, size: number, color: string, keep = false, font = FONT_UI): Phaser.GameObjects.Text {
    return this.add(this.scene.add.text(x, y, s, { fontSize: `${size}px`, fontFamily: font, color }), keep);
  }

  private button(x: number, y: number, w: number, h: number, label: string, on: boolean, cb: () => void, keep = false): void {
    const g = this.add(this.scene.add.graphics(), keep);
    g.fillStyle(on ? 0x6a4a22 : 0x3a2a18, 1);
    g.fillRoundedRect(x, y, w, h, 5);
    g.lineStyle(1.5, on ? 0xffcc66 : PAPER_EDGE, 1);
    g.strokeRoundedRect(x, y, w, h, 5);
    this.text(x + w / 2, y + h / 2, label, 11, on ? '#ffe0a0' : INK, keep, FONT_DISPLAY).setOrigin(0.5);
    const z = this.add(this.scene.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true }), keep);
    z.on('pointerdown', cb);
  }

  private build(): void {
    const { x, y, w, h } = this;
    const bg = this.add(this.scene.add.graphics(), true);
    panelBg(bg, x, y, w, h);
    // Swallow presses on the paper itself, so nothing underneath reacts.
    this.add(this.scene.add.zone(x, y, w, h).setOrigin(0).setInteractive(), true);
    this.text(x + 16, y + 10, "INVENTOR'S JOURNAL", 16, '#ffd890', true, FONT_DISPLAY);
    this.pointsText = this.text(x + w - 16, y + 14, '', 12, '#e8c8ff', true, FONT_DISPLAY).setOrigin(1, 0);
    if (this.host.onClose) {
      this.button(x + w - 34, y + h - 30, 24, 20, '✕', false, () => this.host.onClose?.(), true);
    }
    this.refresh();
  }

  refresh(): void {
    for (const o of this.body) o.destroy();
    this.body = [];
    this.treeGfx = null;
    this.tipText = null;
    const { x, y, w } = this;
    this.pointsText?.setText(`💡 ${getKnowledgePoints()} knowledge point${getKnowledgePoints() === 1 ? '' : 's'}`);
    this.button(x + 16, y + 36, 130, 22, 'KNOWLEDGE TREE', this.tab === 'tree', () => { this.tab = 'tree'; this.refresh(); });
    this.button(x + 152, y + 36, 110, 22, 'RECIPES', this.tab === 'recipes', () => { this.tab = 'recipes'; this.refresh(); });
    if (this.tab === 'tree') this.buildTree(); else this.buildRecipes();
    void w;
  }

  // ── Recipes ──

  private buildRecipes(): void {
    const { x, y, w, h } = this;
    const found = getFoundRecipes();
    this.text(x + w - 16, y + 40, `Found ${CREATION_RECIPES.filter((r) => found.has(r.out)).length} / ${CREATION_RECIPES.length}`, 11, INK_DIM)
      .setOrigin(1, 0);
    const top = y + 68, cols = w > 600 ? 3 : 2;
    const cw = (w - 32 - (cols - 1) * 8) / cols;
    const rows = Math.ceil(CREATION_RECIPES.length / cols);
    const ch = Math.min(52, (h - (top - y) - 40) / rows - 6);
    const g = this.add(this.scene.add.graphics());
    CREATION_RECIPES.forEach((r, i) => {
      const cx = x + 16 + (i % cols) * (cw + 8), cy = top + Math.floor(i / cols) * (ch + 6);
      const known = found.has(r.out);
      g.fillStyle(known ? 0x3e2e1a : 0x241a10, 1);
      g.fillRoundedRect(cx, cy, cw, ch, 6);
      g.lineStyle(1, known ? CREATION_ITEMS[r.out].color : 0x4a3a24, known ? 0.8 : 1);
      g.strokeRoundedRect(cx, cy, cw, ch, 6);
      if (known) {
        drawItemIcon(g, ident, r.out, cx + ch / 2, cy + ch / 2, ch * 0.62);
        this.text(cx + ch + 4, cy + 5, CREATION_ITEMS[r.out].name, 12, INK, false, FONT_DISPLAY);
        this.text(cx + ch + 4, cy + 21, recipeText(r), 10, '#ffcc77');
        this.text(cx + ch + 4, cy + 34, CREATION_ITEMS[r.out].blurb, 9, INK_DIM)
          .setWordWrapWidth(cw - ch - 8).setMaxLines(1);
      } else {
        g.fillStyle(0x4a3a24, 1);
        g.fillCircle(cx + ch / 2, cy + ch / 2, ch * 0.28);
        this.text(cx + ch / 2, cy + ch / 2, '?', 16, INK_DIM, false, FONT_DISPLAY).setOrigin(0.5);
        this.text(cx + ch + 4, cy + 8, '??? — not yet discovered', 11, INK_DIM);
        this.text(cx + ch + 4, cy + 24, 'Craft it once to write it down.', 9, '#6a5a40');
      }
    });
  }

  // ── Knowledge tree ──

  private computeLayout(cx: number, cy: number, ring: number): void {
    this.layout.clear();
    const kids = new Map<CreationNodeId | null, CreationNode[]>();
    for (const n of CREATION_NODES) {
      const list = kids.get(n.parent) ?? [];
      list.push(n);
      kids.set(n.parent, list);
    }
    const leaves = (id: CreationNodeId): number => {
      const k = kids.get(id) ?? [];
      return k.length ? k.reduce((s, c) => s + leaves(c.id), 0) : 1;
    };
    const place = (id: CreationNodeId, depth: number, a0: number, a1: number): void => {
      const am = (a0 + a1) / 2;
      this.layout.set(id, depth === 0 ? { x: cx, y: cy } : { x: cx + Math.cos(am) * ring * depth, y: cy + Math.sin(am) * ring * depth * 0.78 });
      const k = kids.get(id) ?? [];
      const total = k.reduce((s, c) => s + leaves(c.id), 0);
      let a = a0;
      for (const c of k) {
        const span = ((a1 - a0) * leaves(c.id)) / total;
        place(c.id, depth + 1, a, a + span);
        a += span;
      }
    };
    place('c1', 0, -Math.PI / 2, Math.PI * 1.5);
  }

  private buildTree(): void {
    const { x, y, w, h } = this;
    const areaTop = y + 64, areaH = h - 64 - 56;
    const cx = x + w / 2, cy = areaTop + areaH / 2;
    const ring = Math.min(w / 2 - 30, (areaH / 2 - 16) / 0.78) / 4;
    this.computeLayout(cx, cy, ring);
    this.treeGfx = this.add(this.scene.add.graphics());
    this.tipText = this.text(x + 16, y + h - 50, '', 11, INK);
    this.tipText.setWordWrapWidth(w - 70);
    const zone = this.add(this.scene.add.zone(x, areaTop, w, areaH).setOrigin(0).setInteractive({ useHandCursor: true }));
    const pick = (lx: number, ly: number): CreationNodeId | null => {
      let best: CreationNodeId | null = null, bd = 15;
      for (const [id, p] of this.layout) {
        const d = Math.hypot(p.x - (x + lx), p.y - (areaTop + ly));
        if (d < bd) { bd = d; best = id; }
      }
      return best;
    };
    zone.on('pointermove', (_p: Phaser.Input.Pointer, lx: number, ly: number) => {
      const id = pick(lx, ly);
      if (id !== this.hoverNode) { this.hoverNode = id; this.drawTree(); }
    });
    zone.on('pointerout', () => { if (this.hoverNode) { this.hoverNode = null; this.drawTree(); } });
    zone.on('pointerdown', (_p: Phaser.Input.Pointer, lx: number, ly: number) => {
      const id = pick(lx, ly);
      if (!id) return;
      if (buyNode(id)) {
        Sfx.play('craft-complete', { volume: 0.6 });
        this.host.onBought?.(id);
        this.refresh();
        this.hoverNode = id;
        this.drawTree();
      } else {
        Sfx.play('ui-denied', { volume: 0.35 });
      }
    });
    this.drawTree();
  }

  private drawTree(): void {
    const g = this.treeGfx;
    if (!g) return;
    g.clear();
    const owned = getOwnedNodes();
    const pts = getKnowledgePoints();
    for (const n of CREATION_NODES) {
      if (!n.parent) continue;
      const a = this.layout.get(n.id), b = this.layout.get(n.parent);
      if (!a || !b) continue;
      const lit = owned.has(n.id);
      g.lineStyle(lit ? 3 : 1.5, lit ? BRANCH_COLOR[n.branch] : 0x5a4a30, lit ? 0.9 : 0.8);
      g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(a.x, a.y); g.strokePath();
    }
    for (const n of CREATION_NODES) {
      const p = this.layout.get(n.id);
      if (!p) continue;
      const st = nodeState(n.id, owned);
      const col = BRANCH_COLOR[n.branch];
      const r = n.id === 'c1' ? 15 : 11;
      const hov = this.hoverNode === n.id;
      if (hov) { g.fillStyle(0xffffff, 0.18); g.fillCircle(p.x, p.y, r + 6); }
      g.fillStyle(0x1a120a, 1);
      g.fillCircle(p.x, p.y, r + 2);
      if (st === 'owned') {
        g.fillStyle(col, 1); g.fillCircle(p.x, p.y, r);
        g.fillStyle(0xffffff, 0.5); g.fillCircle(p.x - r * 0.3, p.y - r * 0.3, r * 0.3);
      } else if (st === 'available') {
        const afford = pts >= n.cost;
        g.fillStyle(col, afford ? 0.35 : 0.15); g.fillCircle(p.x, p.y, r);
        g.lineStyle(2, col, afford ? 1 : 0.5); g.strokeCircle(p.x, p.y, r);
        for (let i = 0; i < n.cost; i++) {
          g.fillStyle(afford ? 0xe8c8ff : 0x7a6a8a, 1);
          g.fillCircle(p.x + (i - (n.cost - 1) / 2) * 4.5, p.y, 1.8);
        }
      } else {
        g.fillStyle(0x3a2e20, 1); g.fillCircle(p.x, p.y, r);
        g.lineStyle(1, 0x5a4a30, 1); g.strokeCircle(p.x, p.y, r);
      }
    }
    const hn = this.hoverNode ? CREATION_NODE_BY_ID.get(this.hoverNode) : null;
    if (this.tipText) {
      if (hn) {
        const st = nodeState(hn.id, owned);
        const tag = st === 'owned' ? 'LEARNED' : st === 'available' ? `${hn.cost} point${hn.cost === 1 ? '' : 's'} — click to learn` : `needs ${CREATION_NODE_BY_ID.get(hn.parent!)?.name}`;
        this.tipText.setText(`${hn.name}  (${tag})\n${hn.desc}`);
      } else {
        this.tipText.setText('Eureka! (Q) earns knowledge points. Hover a node to read it; click to learn it. What you learn stays learned.');
      }
    }
  }
}

// ── The in-match Craft menu ─────────────────────────────────────────────────

export interface CraftHost {
  inventory(): CreationItemId[];
  /** Craft `r`; `nexus` adds the Nexus for the bigger yield. Returns false if refused. */
  craft(r: CreationRecipe, nexus: boolean): boolean;
  yieldMult(): number;
  openJournal(): void;
  close(): void;
}

export class CreationCraftMenu {
  readonly container: Phaser.GameObjects.Container;
  private body: Phaser.GameObjects.GameObject[] = [];
  private useNexus = false;
  private sig = '';
  readonly x: number; readonly y: number; readonly w = 330; readonly h: number;

  constructor(private scene: Phaser.Scene, cx: number, top: number, maxH: number, private host: CraftHost, depth: number) {
    this.x = cx - this.w / 2;
    this.y = top;
    this.h = Math.min(maxH, 380);
    this.container = scene.add.container(0, 0).setDepth(depth).setScrollFactor(0);
    this.refresh(true);
  }

  contains(sx: number, sy: number): boolean {
    return sx >= this.x && sx <= this.x + this.w && sy >= this.y && sy <= this.y + this.h;
  }

  destroy(): void { this.container.destroy(true); }

  private add<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.container.add(o);
    this.body.push(o);
    if ('setScrollFactor' in o) (o as unknown as Phaser.GameObjects.Components.ScrollFactor).setScrollFactor(0);
    return o;
  }

  private text(x: number, y: number, s: string, size: number, color: string, font = FONT_UI): Phaser.GameObjects.Text {
    return this.add(this.scene.add.text(x, y, s, { fontSize: `${size}px`, fontFamily: font, color }));
  }

  /** Rebuild when the inventory or the found list changes (cheap to call every frame). */
  refresh(force = false): void {
    const inv = this.host.inventory();
    const found = getFoundRecipes();
    const sig = `${inv.join(',')}|${[...found].join(',')}|${this.useNexus}`;
    if (!force && sig === this.sig) return;
    this.sig = sig;
    for (const o of this.body) o.destroy();
    this.body = [];
    const { x, y, w, h } = this;
    const g = this.add(this.scene.add.graphics());
    panelBg(g, x, y, w, h);
    this.add(this.scene.add.zone(x, y, w, h).setOrigin(0).setInteractive());
    this.text(x + 14, y + 10, 'CRAFTING', 15, '#ffd890', FONT_DISPLAY);
    this.text(x + w - 14, y + 13, 'F: close', 9, INK_DIM).setOrigin(1, 0);

    const hasNexus = inv.includes('nexus');
    if (!hasNexus) this.useNexus = false;
    // Terraria-style: what you could make right now, plus everything already in the Journal.
    const list = CREATION_RECIPES.filter((r) => found.has(r.out) || canPay(inv, r));
    const rowH = 34, top = y + 36;
    const room = Math.floor((h - 36 - 64) / (rowH + 4));
    if (!list.length) {
      this.text(x + 14, top + 6, 'Nothing to make yet. Scavenge (E) for parts:\na Gear and a Wire make a Cog Bomb.', 10, INK_DIM);
    }
    list.slice(0, room).forEach((r, i) => {
      const ry = top + i * (rowH + 4);
      const pay = canPay(inv, r);
      const known = found.has(r.out);
      g.fillStyle(pay ? 0x4a3418 : 0x241a10, 1);
      g.fillRoundedRect(x + 10, ry, w - 20, rowH, 5);
      g.lineStyle(1, pay ? CREATION_ITEMS[r.out].color : 0x4a3a24, pay ? 0.9 : 1);
      g.strokeRoundedRect(x + 10, ry, w - 20, rowH, 5);
      drawItemIcon(g, ident, r.out, x + 10 + rowH / 2, ry + rowH / 2, rowH * 0.7);
      const n = this.useNexus && pay ? this.host.yieldMult() : 1;
      this.text(x + 12 + rowH, ry + 3, `${CREATION_ITEMS[r.out].name}${n > 1 ? ` ×${n}` : ''}${known ? '' : '  ★ NEW'}`, 11, pay ? INK : INK_DIM, FONT_DISPLAY);
      // Ingredients as little icons, each with how many you hold.
      let ix = x + 14 + rowH;
      for (const [id, need] of Object.entries(r.inputs) as Array<[CreationItemId, number]>) {
        const have = inv.filter((h2) => h2 === id).length;
        drawItemIcon(g, ident, id, ix + 7, ry + 24, 13);
        this.text(ix + 15, ry + 18, `${have}/${need}`, 9, have >= need ? '#aaffaa' : '#ff9a8a');
        ix += 46;
      }
      if (pay) {
        const z = this.add(this.scene.add.zone(x + 10, ry, w - 20, rowH).setOrigin(0).setInteractive({ useHandCursor: true }));
        z.on('pointerdown', () => {
          if (!this.host.craft(r, this.useNexus)) Sfx.play('ui-denied', { volume: 0.35 });
          this.refresh(true);
        });
      }
    });
    if (list.length > room) this.text(x + 14, top + room * (rowH + 4), `…and ${list.length - room} more`, 9, INK_DIM);

    // Footer: the Nexus toggle and the Journal.
    const fy = y + h - 30;
    if (hasNexus) {
      const on = this.useNexus;
      g.fillStyle(on ? 0x5a2a7a : 0x2a1a34, 1);
      g.fillRoundedRect(x + 10, fy, 170, 22, 5);
      g.lineStyle(1.5, 0xbb66ff, on ? 1 : 0.5);
      g.strokeRoundedRect(x + 10, fy, 170, 22, 5);
      drawItemIcon(g, ident, 'nexus', x + 22, fy + 11, 16);
      this.text(x + 34, fy + 5, on ? `NEXUS ON: ×${this.host.yieldMult()} yield` : 'Add Nexus to the craft', 10, on ? '#f0d0ff' : '#b89ad0', FONT_DISPLAY);
      const z = this.add(this.scene.add.zone(x + 10, fy, 170, 22).setOrigin(0).setInteractive({ useHandCursor: true }));
      z.on('pointerdown', () => { this.useNexus = !this.useNexus; this.refresh(true); });
    }
    g.fillStyle(0x3a2a18, 1);
    g.fillRoundedRect(x + w - 100, fy, 90, 22, 5);
    g.lineStyle(1.5, PAPER_EDGE, 1);
    g.strokeRoundedRect(x + w - 100, fy, 90, 22, 5);
    this.text(x + w - 55, fy + 11, '📓 JOURNAL', 10, INK, FONT_DISPLAY).setOrigin(0.5);
    const jz = this.add(this.scene.add.zone(x + w - 100, fy, 90, 22).setOrigin(0).setInteractive({ useHandCursor: true }));
    jz.on('pointerdown', () => this.host.openJournal());
  }
}
