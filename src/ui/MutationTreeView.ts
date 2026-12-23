import Phaser from 'phaser';
import { Sfx } from '../audio';
import {
  APEX_ID, canGrow, getBranch, getMutation, MUTATION_BRANCHES, MUTATION_NODES, MutationNode,
  mutationColor, mutationLevel, mutationRewardMult, pruneMutations, rollMutations,
} from '../data/MutationTree';
import { addButton, UiButton } from './Button';
import { addOverlayChrome, addPanel } from './Panel';
import { C, darken, FONT_DISPLAY, FONT_UI, hex, lighten, mix, T } from './Theme';

type Pt = { x: number; y: number };

const RADII = [0, 62, 108, 156, 203, 252];
const TIER_SIZE = [0, 15, 14, 14, 17, 21];

/** Where a node sits round the core, before scaling. Branches are 60° apart; grafts sit in the gaps. */
export function mutationNodePos(n: MutationNode): Pt {
  if (n.id === APEX_ID) return { x: 0, y: 0 };
  const i = MUTATION_BRANCHES.findIndex((b) => b.id === n.branch);
  let deg = -90 + i * 60;
  if (n.graft) deg += 30;
  else if (/-[23]a$/.test(n.id)) deg -= 13;
  else if (/-[23]b$/.test(n.id)) deg += 13;
  else if (n.capstone) deg += MUTATION_NODES.filter((m) => m.branch === n.branch && m.capstone && m.id !== APEX_ID).indexOf(n) ? 11 : -11;
  const a = Phaser.Math.DegToRad(deg), r = RADII[n.graft ? 3 : n.tier] + (n.graft ? 6 : 0);
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}

/**
 * The mutation tree itself: grown wood for what a body has, dotted buds for what it could take next, bare
 * outlines beyond. Read-only unless `onChange` is given.
 */
export class MutationTreeView {
  readonly objects: Phaser.GameObjects.GameObject[] = [];
  private g: Phaser.GameObjects.Graphics;
  private labels = new Map<string, Phaser.GameObjects.Text>();
  private hovered: string | null = null;

  constructor(private scene: Phaser.Scene, private o: {
    x: number; y: number; scale?: number; depth: number; owned: Set<string>;
    onChange?: () => void; onHover?: (n: MutationNode | null) => void;
  }) {
    this.g = scene.add.graphics().setDepth(o.depth);
    this.objects.push(this.g);
    for (const n of MUTATION_NODES) {
      const p = this.at(n), r = this.size(n);
      const t = scene.add.text(p.x, p.y, n.emoji, { fontSize: `${Math.round(r * 1.05)}px` }).setOrigin(0.5).setDepth(o.depth + 1);
      const hit = scene.add.circle(p.x, p.y, r + 3, 0xffffff, 0).setDepth(o.depth + 2).setInteractive({ useHandCursor: !!o.onChange });
      hit.on('pointerover', () => { this.hovered = n.id; this.redraw(); o.onHover?.(n); });
      hit.on('pointerout', () => { if (this.hovered === n.id) { this.hovered = null; this.redraw(); o.onHover?.(null); } });
      hit.on('pointerdown', () => this.press(n));
      this.labels.set(n.id, t);
      this.objects.push(t, hit);
    }
    MUTATION_BRANCHES.forEach((b, i) => {
      const a = Phaser.Math.DegToRad(-90 + i * 60), s = o.scale ?? 1, r = (RADII[5] + 33) * s;
      const name = scene.add.text(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, b.name.toUpperCase(), {
        fontSize: '11px', fontFamily: FONT_DISPLAY, color: hex(lighten(b.color, 0.35)), letterSpacing: 2,
      }).setOrigin(0.5).setDepth(o.depth + 1);
      this.objects.push(name);
    });
    this.redraw();
  }

  private at(n: MutationNode): Pt {
    const p = mutationNodePos(n), s = this.o.scale ?? 1;
    return { x: this.o.x + p.x * s, y: this.o.y + p.y * s };
  }
  private size(n: MutationNode): number { return (n.id === APEX_ID ? 25 : TIER_SIZE[n.tier]) * (this.o.scale ?? 1); }

  private press(n: MutationNode): void {
    if (!this.o.onChange) return;
    const owned = this.o.owned;
    if (owned.has(n.id)) {
      owned.delete(n.id);
      const kept = pruneMutations(owned);
      owned.clear();
      for (const id of kept) owned.add(id);
      Sfx.play('ui-toggle-off');
    } else if (canGrow(n, owned)) {
      owned.add(n.id);
      Sfx.play('ui-equip');
    } else { Sfx.play('ui-denied'); return; }
    this.redraw();
    this.o.onChange();
  }

  redraw(): void {
    const { g, o } = this, s = o.scale ?? 1, owned = o.owned;
    g.clear();
    for (let i = 1; i < RADII.length; i++) { g.lineStyle(1, C.line, 0.35); g.strokeCircle(o.x, o.y, RADII[i] * s); }

    const limb = (from: Pt, to: Pt, color: number, state: 'grown' | 'open' | 'bare', w: number): void => {
      // A slight bow, so the limbs read as grown rather than ruled.
      const mx = (from.x + to.x) / 2 - (to.y - from.y) * 0.1, my = (from.y + to.y) / 2 + (to.x - from.x) * 0.1;
      const curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(from.x, from.y), new Phaser.Math.Vector2(mx, my), new Phaser.Math.Vector2(to.x, to.y));
      const pts = curve.getPoints(12);
      if (state === 'grown') {
        g.lineStyle(w + 4, darken(color, 0.65), 1); g.strokePoints(pts);
        g.lineStyle(w, color, 1); g.strokePoints(pts);
        g.lineStyle(1.4, lighten(color, 0.55), 0.9); g.strokePoints(pts);
      } else if (state === 'open') {
        g.fillStyle(color, 0.8);
        for (let i = 1; i < pts.length - 1; i += 2) g.fillCircle(pts[i].x, pts[i].y, 1.7);
      } else { g.lineStyle(1.5, mix(C.line, color, 0.25), 0.6); g.strokePoints(pts); }
    };
    for (const n of MUTATION_NODES) {
      if (n.id === APEX_ID) continue;
      const to = this.at(n);
      const parents = n.needs.length ? n.needs.map((id) => getMutation(id)!) : [null];
      for (const p of parents) {
        const has = p === null || owned.has(p.id);
        const state = has && owned.has(n.id) ? 'grown' : has && canGrow(n, owned) ? 'open' : 'bare';
        const c = n.graft && p ? getBranch(p.branch).color : mutationColor(n);
        limb(p ? this.at(p) : { x: o.x, y: o.y }, to, c, state, (6 - Math.min(5, n.tier)) * 1.1 * s + 1);
      }
    }
    for (const n of MUTATION_NODES) {
      const { x, y } = this.at(n), r = this.size(n), has = owned.has(n.id), open = canGrow(n, owned), hot = this.hovered === n.id;
      const c = n.graft ? mix(getBranch(n.branch).color, getBranch(n.graft).color, 0.5) : mutationColor(n);
      if (has) { g.fillStyle(c, 0.22); g.fillCircle(x, y, r + 7); }
      if (n.capstone) {
        // Capstones are thorned, so the fight-changers are told apart at a glance.
        g.fillStyle(has ? c : open ? darken(c, 0.35) : mix(C.line, c, 0.2), 1);
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4 + Math.PI / 8;
          g.fillTriangle(x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6), x + Math.cos(a + 0.24) * r, y + Math.sin(a + 0.24) * r, x + Math.cos(a - 0.24) * r, y + Math.sin(a - 0.24) * r);
        }
      }
      g.fillStyle(has ? darken(c, 0.25) : darken(mix(C.plate, c, open ? 0.2 : 0.06), 0.1), 1); g.fillCircle(x, y, r);
      g.lineStyle(hot ? 3 : 2, has ? lighten(c, 0.45) : open ? c : mix(C.line, c, 0.3), 1); g.strokeCircle(x, y, r);
      this.labels.get(n.id)?.setAlpha(has ? 1 : open ? 0.85 : hot ? 0.8 : 0.32);
    }
  }

  destroy(): void { for (const x of this.objects) x.destroy(); this.objects.length = 0; }
}

/**
 * The tree, full screen, with what each node does. `edit` lets nodes be bought and refunded, which changes `owned`
 * in place. Returns a closer.
 */
export function openMutationTree(scene: Phaser.Scene, opts: {
  owned: Set<string>; edit: boolean; title: string; subtitle?: string; depth?: number;
  /** Show what the build multiplies a win's shards by. */
  reward?: boolean; onClose?: () => void;
}): () => void {
  const depth = opts.depth ?? 200, { width, height } = scene.scale;
  const objects: Phaser.GameObjects.GameObject[] = [], buttons: UiButton[] = [];
  let view: MutationTreeView | null = null;
  const close = (): void => {
    if (!view) return;
    view.destroy(); view = null;
    for (const b of buttons) b.destroy();
    for (const o of objects) o.destroy();
    opts.onClose?.();
  };
  const chrome = addOverlayChrome(scene, { title: opts.title, subtitle: opts.subtitle, accent: C.verdant, depth, onBack: close });
  objects.push(...chrome.objects);

  const paneW = 292, px = width - paneW / 2 - 18, cy = height / 2 + 36;
  const pane = addPanel(scene, { x: px, y: cy, w: paneW, h: height - 110, accent: C.verdant, depth: depth + 1 });
  objects.push(...pane.objects);
  const text = (y: number, size: number, color: string, display = true): Phaser.GameObjects.Text => {
    const t = scene.add.text(pane.left + 20, y, '', {
      fontSize: `${size}px`, fontFamily: display ? FONT_DISPLAY : FONT_UI, color, wordWrap: { width: paneW - 40 }, lineSpacing: 4,
    }).setDepth(depth + 2);
    objects.push(t);
    return t;
  };
  const level = text(pane.top + 18, 22, T.bright), pay = text(pane.top + 48, 12, T.gold);
  const kind = text(pane.top + 88, 10, T.dim), name = text(pane.top + 106, 18, T.bright);
  const desc = text(pane.top + 136, 13, T.normal, false), foot = text(pane.top + 250, 11, T.dim, false);

  const summary = (): void => {
    const lvl = mutationLevel(opts.owned);
    level.setText(`🧬 LEVEL ${lvl}`);
    pay.setText(opts.reward ? `💎 ×${mutationRewardMult(opts.owned).toFixed(2)} shards for a win` : '');
  };
  const show = (n: MutationNode | null): void => {
    if (!n) {
      kind.setText(''); name.setText('');
      desc.setText(opts.edit ? 'Click a lit node to grow it, a grown one to cut it back. The thorned nodes at the tips change the fight itself.' : 'Point at a node to read it.');
      foot.setText('');
      return;
    }
    const b = getBranch(n.branch);
    kind.setText(`${n.id === APEX_ID ? 'THE CORE' : n.graft ? `${b.name} + ${getBranch(n.graft).name}`.toUpperCase() : b.name.toUpperCase()}   ·   ${n.cost} LEVEL${n.cost > 1 ? 'S' : ''}`)
      .setColor(hex(lighten(mutationColor(n), 0.3)));
    name.setText(`${n.emoji}  ${n.name}`);
    desc.setText(n.desc);
    foot.setY(desc.y + desc.height + 16);
    const needs = n.needs.map((id) => getMutation(id)!.name).join(n.any ? ' or ' : ' and ');
    foot.setText(opts.owned.has(n.id) ? 'Grown.' : needs && !canGrow(n, opts.owned) ? `Needs ${needs}.` : '');
  };
  view = new MutationTreeView(scene, {
    x: (width - paneW) / 2 - 4, y: cy, scale: 0.92, depth: depth + 1, owned: opts.owned,
    onChange: opts.edit ? summary : undefined, onHover: show,
  });
  if (opts.edit) {
    const set = (ids: string[]): void => { opts.owned.clear(); for (const id of ids) opts.owned.add(id); view?.redraw(); summary(); };
    const by = pane.bottom - 28;
    buttons.push(
      addButton(scene, { x: px, y: by - 46, w: paneW - 40, h: 34, label: 'RANDOMIZE THIS LEVEL', accent: C.arcane, fontSize: 12, depth: depth + 3,
        onClick: () => set(rollMutations(mutationLevel(opts.owned) || 5)) }),
      addButton(scene, { x: px, y: by, w: paneW - 40, h: 34, label: 'CUT IT ALL BACK', accent: C.blood, variant: 'quiet', fontSize: 12, depth: depth + 3, onClick: () => set([]) }),
    );
  }
  summary(); show(null);
  return close;
}
