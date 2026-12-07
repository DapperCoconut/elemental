import Phaser from 'phaser';
import * as PlayerData from '../data/PlayerData';
import { getMasteryDef } from '../data/Mastery';
import { ElementDef, ELEMENTS, ELEMENT_DATA_MAP, unlockedExtraElements } from '../data/ElementRoster';
import { getElementProfile } from '../data/ElementProfiles';
import { C, T, DEPTH, FONT_DISPLAY, FONT_UI, hex, mix } from './Theme';
import { addButton, addIconButton, addPagerButton } from './Button';
import { fillStar, strokeStar } from './Shapes';
import { ElementPanels } from './ElementPanels';
import { ElementPortrait } from './ElementPortrait';
import { equippedSkin } from './AbilityPreview';
import { elementBodyTexture } from '../elements/kits/ElementAvatars';

export interface ElementGridOptions {
  /**
   * Where the old card row was centred (`height / 2 + 52` everywhere). The roster fills from
   * ~140px above it to the bottom of the screen, so callers' headers keep their room.
   */
  y: number;
  /** Which page is showing — only used when the roster outgrows one screen. */
  page: number;
  onPageChange: (page: number) => void;
  onSelect: (elementId: string) => void;
  /** Overlay host — the INFO, MASTERY and CUSTOMIZE buttons open panels on it. */
  panels: ElementPanels;
  /** Pager tint. Defaults to the arcane accent the main menu uses. */
  accent?: number;
  /**
   * A tile that may be seen but not picked, and the one-line reason the detail pane prints
   * instead of CONTINUE. Returning null (the default) means every tile is pickable.
   */
  lockedLabel?: (el: ElementDef) => string | null;
  /** Pressing CONTINUE on a locked pick. Without this the button is simply disabled. */
  onLockedSelect?: (elementId: string) => void;
  /** Loadout belongs to the element you are about to play — enemy pickers pass false. */
  showCustomize?: boolean;
  /** Top-right 📖 button. Off by default; the main menu turns it on. */
  showPerkDictionary?: boolean;
  /** Shown in the grid when the roster is empty (it never is: the base five are always there). */
  emptyText?: string;
}

// ── Layout ───────────────────────────────────────────────────────────────
const MARGIN = 16;
const PANE_W = 300;
const PANE_GAP = 12;
const TILE_GAP = 4;
const TILE_MAX = 66;
const TILE_MIN = 46;
/** Tile height / width. */
const TILE_ASPECT = 0.9;
/** Height of the name strip along a tile's bottom edge. */
const NAME_H = 12;
/** Baked tile photographs are this size (logical px) whatever size the tile is drawn at. */
const BAKE_W = 64;
const BAKE_H = 48;
const BAKE_SCALE = 0.7;
/** Tiles photographed per frame, so a cold roster fills in over a few frames, not one hitch. */
const BAKES_PER_FRAME = 4;

/**
 * The picked-but-not-confirmed element, per scene. Callers re-render the whole grid after a
 * panel closes (mastery toggled, skin equipped), and the pick has to survive that. Keyed by
 * whether CUSTOMIZE shows, so MenuScene's enemy phase does not open on the player's pick.
 */
const selection = new WeakMap<Phaser.Scene, { key: string; id: string }>();
const shutdownHooked = new WeakSet<Phaser.Scene>();

/**
 * Lighten a colour until it can carry text on the near-black plate.
 *
 * Silence is 0x1a0022 and Shadow is 0x330044 — printing either as-is makes the element's own
 * name the least readable thing on its tile.
 */
function legible(color: number): number {
  let out = color;
  for (let i = 0; i < 8; i++) {
    const r = (out >> 16) & 255, g = (out >> 8) & 255, b = out & 255;
    if (0.299 * r + 0.587 * g + 0.114 * b >= 148) break;
    out = mix(out, 0xffffff, 0.28);
  }
  return out;
}

/** The texture key a tile's photograph is cached under — mastery and skin change the picture. */
function tileKey(id: string, mastered: boolean): string {
  return `roster-tile-${id}-${mastered ? 'm' : 'b'}-${equippedSkin(id)?.id ?? 'none'}`;
}

/**
 * The character-select roster, fighting-game style: every element at once as a small
 * photograph tile, so the roster is read by eye rather than paged through. Clicking a tile
 * opens the detail pane on the right — the live character at full size, its name, archetype,
 * complexity, blurb and abilities — and CONTINUE (or clicking the tile again) picks it.
 *
 * Every screen that asks "which element" draws this: the main menu, the campaign, the
 * gauntlet and ranked. One grid, one roster (`ElementRoster.ts`).
 *
 * Tiles are baked once into textures (`ElementPortrait.bake`): fifty live rigs on one screen
 * would be fifty masks and update hooks. Only the detail pane runs a live portrait.
 *
 * Returns everything it created; the caller destroys the list on its next re-render.
 */
export function renderElementGrid(
  scene: Phaser.Scene, opts: ElementGridOptions,
): Phaser.GameObjects.GameObject[] {
  const { width, height } = scene.scale;
  const cx = width / 2;
  const accent = opts.accent ?? C.arcane;
  const out: Phaser.GameObjects.GameObject[] = [];
  const selKey = String(opts.showCustomize !== false);

  if (!shutdownHooked.has(scene)) {
    shutdownHooked.add(scene);
    scene.events.on(Phaser.Scenes.Events.SHUTDOWN, () => selection.delete(scene));
  }

  // ── Regions ────────────────────────────────────────────────────────────
  const top = opts.y - 140;
  const bottom = height - 12;
  const paneX = width - MARGIN - PANE_W;
  const gridL = MARGIN;
  const gridR = paneX - PANE_GAP;
  const gridW = gridR - gridL;

  const roster: ElementDef[] = [...ELEMENTS, ...unlockedExtraElements()];

  // Largest tile that fits the whole roster; past the minimum size, page instead.
  const fit = (tileW: number, h: number): { cols: number; rows: number; tileH: number } => {
    const tileH = Math.round(tileW * TILE_ASPECT);
    return {
      cols: Math.max(1, Math.floor((gridW + TILE_GAP) / (tileW + TILE_GAP))),
      rows: Math.max(1, Math.floor((h + TILE_GAP) / (tileH + TILE_GAP))),
      tileH,
    };
  };
  let tileW = TILE_MAX;
  let gridH = bottom - top;
  let layout = fit(tileW, gridH);
  while (tileW > TILE_MIN && layout.cols * layout.rows < roster.length) {
    tileW -= 1;
    layout = fit(tileW, gridH);
  }
  let perPage = layout.cols * layout.rows;
  if (perPage < roster.length) {
    gridH -= 30; // room for the pager row
    layout = fit(tileW, gridH);
    perPage = layout.cols * layout.rows;
  }
  const { cols, tileH } = layout;
  const totalPages = Math.max(1, Math.ceil(roster.length / perPage));
  const page = Phaser.Math.Clamp(opts.page, 0, totalPages - 1);
  const shown = roster.slice(page * perPage, page * perPage + perPage);
  const usedRows = Math.max(1, Math.ceil(shown.length / cols));
  const usedCols = Math.min(cols, Math.max(1, shown.length));
  const blockW = usedCols * tileW + (usedCols - 1) * TILE_GAP;
  const gx0 = gridL + (gridW - blockW) / 2;
  const gy0 = top;

  if (totalPages > 1) {
    const py = gy0 + usedRows * (tileH + TILE_GAP) + 14;
    const pcx = gridL + gridW / 2;
    out.push(scene.add.text(pcx, py, `${page + 1}  /  ${totalPages}`, {
      fontSize: '11px', fontFamily: FONT_DISPLAY, color: T.faint, letterSpacing: 3,
    }).setOrigin(0.5).setDepth(DEPTH.content));
    if (page > 0) {
      out.push(addPagerButton(scene, {
        x: pcx - 70, y: py, dir: 'left', accent, onClick: () => opts.onPageChange(page - 1),
      }).container.setScale(0.6));
    }
    if (page < totalPages - 1) {
      out.push(addPagerButton(scene, {
        x: pcx + 70, y: py, dir: 'right', accent, onClick: () => opts.onPageChange(page + 1),
      }).container.setScale(0.6));
    }
  }

  if (shown.length === 0) {
    out.push(scene.add.text(gridL + gridW / 2, top + 80, opts.emptyText ?? 'No elements.', {
      fontSize: '14px', fontFamily: FONT_UI, color: T.faint, align: 'center',
    }).setOrigin(0.5).setDepth(DEPTH.content));
  }

  // ── Per-element state ──────────────────────────────────────────────────
  interface TileState {
    el: ElementDef;
    clickable: boolean;
    locked: string | null;
    masteryOn: boolean;
    displayColor: number;
    frame: Phaser.GameObjects.Graphics;
    image: Phaser.GameObjects.Image;
    x: number; y: number;
    bakeKey: string;
  }
  const tiles: TileState[] = [];
  let hovered: string | null = null;

  const prior = selection.get(scene);
  let selectedId: string | null =
    prior && prior.key === selKey && roster.some((e) => e.id === prior.id) ? prior.id : null;

  const paintTile = (t: TileState): void => {
    const g = t.frame;
    g.clear();
    const sel = t.el.id === selectedId;
    const hot = t.el.id === hovered;
    const edgeColor = t.clickable ? (t.masteryOn ? mix(t.displayColor, C.gold, 0.5) : t.displayColor) : C.steel;
    const x = t.x, y = t.y, w = tileW, h = tileH;

    if (sel) {
      for (let k = 4; k >= 1; k--) {
        g.lineStyle(2, mix(edgeColor, 0xffffff, 0.4), 0.09 * (5 - k));
        g.strokeRoundedRect(x - k * 2, y - k * 2, w + k * 4, h + k * 4, 6 + k);
      }
    }
    // Backing: the element's own colour pooling up from the bottom.
    const base = t.clickable ? mix(C.plate, t.displayColor, hot || sel ? 0.3 : 0.16) : mix(C.plate, 0x000000, 0.4);
    g.fillStyle(mix(base, 0x000000, 0.35), 1);
    g.fillRoundedRect(x, y, w, h, 5);
    g.fillStyle(base, 1);
    g.fillRoundedRect(x, y + h * 0.45, w, h * 0.55, { tl: 0, tr: 0, bl: 5, br: 5 });
    if (t.clickable) {
      g.fillStyle(t.displayColor, hot || sel ? 0.22 : 0.1);
      g.fillCircle(x + w / 2, y + (h - NAME_H) * 0.62, w * 0.36);
    }
    // Name strip.
    g.fillStyle(0x000000, 0.62);
    g.fillRoundedRect(x, y + h - NAME_H, w, NAME_H, { tl: 0, tr: 0, bl: 5, br: 5 });
    // Edge.
    const edge = sel ? 0xffffff : hot ? mix(edgeColor, 0xffffff, 0.45) : edgeColor;
    g.lineStyle(sel ? 2.5 : hot ? 2 : 1.25, edge, t.clickable ? (sel || hot ? 1 : 0.65) : 0.35);
    g.strokeRoundedRect(x, y, w, h, 5);
    if (t.masteryOn) {
      // Mastered: a gold corner notch.
      g.fillStyle(C.gold, 0.95);
      g.fillTriangle(x + w - 13, y + 1, x + w - 1, y + 1, x + w - 1, y + 13);
    }
    if (t.locked !== null || !t.el.available) {
      g.lineStyle(2, mix(C.blood, 0x000000, 0.2), 0.75);
      g.beginPath();
      g.moveTo(x + w - 14, y + 4); g.lineTo(x + w - 5, y + 13);
      g.moveTo(x + w - 5, y + 4); g.lineTo(x + w - 14, y + 13);
      g.strokePath();
    }
  };

  // ── Detail pane ────────────────────────────────────────────────────────
  // Rebuilt in place on every pick, so it keeps its own object list; a handle in `out`
  // tears whatever is showing down with the rest of the grid.
  let detailObjs: Phaser.GameObjects.GameObject[] = [];
  let detailPortrait: ElementPortrait | null = null;
  const clearDetail = (): void => {
    for (const o of detailObjs) if (o.active) o.destroy();
    detailObjs = [];
    detailPortrait?.destroy();
    detailPortrait = null;
  };
  const paneHandle = scene.add.zone(-10, -10, 1, 1);
  paneHandle.once('destroy', clearDetail);
  out.push(paneHandle);

  const paneH = bottom - top;
  const paneCx = paneX + PANE_W / 2;
  const paneBg = scene.add.graphics().setDepth(DEPTH.panel);
  out.push(paneBg);
  const paintPane = (color: number | null): void => {
    paneBg.clear();
    paneBg.fillStyle(mix(C.void_, color ?? C.plate, color ? 0.12 : 0.3), 0.96);
    paneBg.fillRoundedRect(paneX, top, PANE_W, paneH, 8);
    paneBg.lineStyle(1.5, color ?? C.line, color ? 0.7 : 0.8);
    paneBg.strokeRoundedRect(paneX, top, PANE_W, paneH, 8);
  };

  const confirm = (t: TileState): void => {
    if (!t.clickable) {
      if (t.el.available && opts.onLockedSelect) opts.onLockedSelect(t.el.id);
      return;
    }
    selection.delete(scene);
    opts.onSelect(t.el.id);
  };

  const showDetail = (t: TileState | null): void => {
    clearDetail();
    paintPane(t ? t.displayColor : null);
    const add = <O extends Phaser.GameObjects.GameObject>(o: O): O => { detailObjs.push(o); return o; };

    if (!t) {
      add(scene.add.text(paneCx, top + paneH * 0.42, 'CHOOSE YOUR\nFIGHTER', {
        fontSize: '20px', fontFamily: FONT_DISPLAY, color: T.faint, align: 'center',
        letterSpacing: 3, lineSpacing: 6,
      }).setOrigin(0.5).setDepth(DEPTH.content));
      add(scene.add.text(paneCx, top + paneH * 0.42 + 46, 'Click an element to see it up close.', {
        fontSize: '11px', fontFamily: FONT_UI, color: T.ghost,
      }).setOrigin(0.5).setDepth(DEPTH.content));
      return;
    }

    const { el, clickable, masteryOn, displayColor } = t;
    const profile = getElementProfile(el.id);
    const nameColor = clickable ? legible(displayColor) : 0x6a6a88;

    // Portrait well + the live character.
    const wellW = PANE_W - 20;
    const wellH = Math.min(150, Math.max(110, paneH - 250));
    const wellY = top + 10;
    const well = add(scene.add.graphics().setDepth(DEPTH.panel + 1));
    well.fillStyle(C.void_, 1);
    well.fillRoundedRect(paneX + 10, wellY, wellW, wellH, 6);
    for (let k = 7; k >= 1; k--) {
      well.fillStyle(displayColor, clickable ? 0.05 : 0.02);
      well.fillCircle(paneCx, wellY + wellH * 0.6, 14 + k * 9);
    }
    well.lineStyle(1, displayColor, 0.4);
    well.strokeRoundedRect(paneX + 10, wellY, wellW, wellH, 6);
    detailPortrait = new ElementPortrait(scene, {
      x: paneCx, y: wellY + wellH / 2, w: wellW - 4, h: wellH - 4,
      elementId: el.id, mastered: masteryOn, muted: !clickable,
      depth: DEPTH.panel + 2, scale: 1.25,
    });
    detailPortrait.poke();
    if (masteryOn) {
      const ry = wellY + wellH - 1;
      const ribbon = add(scene.add.graphics().setDepth(DEPTH.content + 1));
      ribbon.fillStyle(mix(C.gold, 0x000000, 0.55), 0.95);
      ribbon.fillRoundedRect(paneCx - 46, ry - 7, 92, 14, 3);
      add(scene.add.text(paneCx, ry, 'MASTERED', {
        fontSize: '9px', fontFamily: FONT_DISPLAY, color: T.gold, letterSpacing: 2,
      }).setOrigin(0.5).setDepth(DEPTH.content + 2));
    }

    // Name, archetype, complexity.
    let y = wellY + wellH + 18;
    add(scene.add.text(paneCx, y, el.name.toUpperCase(), {
      fontSize: '22px', fontFamily: FONT_DISPLAY, color: hex(nameColor), letterSpacing: 2,
      stroke: hex(mix(nameColor, 0x000000, 0.82)), strokeThickness: 4,
    }).setOrigin(0.5).setDepth(DEPTH.content));
    y += 20;
    add(scene.add.text(paneCx, y, profile.archetype.toUpperCase(), {
      fontSize: '9px', fontFamily: FONT_DISPLAY, color: T.dim, letterSpacing: 2.5,
    }).setOrigin(0.5).setDepth(DEPTH.content));
    y += 15;
    const stars = add(scene.add.graphics().setDepth(DEPTH.content));
    for (let s = 0; s < 5; s++) {
      const sx = paneCx + (s - 2) * 14;
      if (s < profile.complexity) {
        fillStar(stars, sx, y, 6, C.gold, 0.95);
        strokeStar(stars, sx, y, 6, mix(C.gold, 0xffffff, 0.55), 0.9, 1);
      } else {
        strokeStar(stars, sx, y, 6, C.line, 0.8, 1);
      }
    }
    y += 12;

    // Blurb.
    const blurb = add(scene.add.text(paneCx, y, profile.blurb, {
      fontSize: '11px', fontFamily: FONT_UI, color: T.normal, align: 'center',
      wordWrap: { width: PANE_W - 28 }, lineSpacing: 1,
    }).setOrigin(0.5, 0).setDepth(DEPTH.content));
    y += blurb.height + 8;

    // Abilities: keycap + name, one row each.
    const btnRowY = bottom - 62;
    const abilities = (ELEMENT_DATA_MAP[el.id]?.abilities ?? []).slice(0, 5);
    const rowH = Math.min(15, Math.max(11, (btnRowY - 16 - y) / Math.max(1, abilities.length)));
    const keys = add(scene.add.graphics().setDepth(DEPTH.content));
    abilities.forEach((ab, i) => {
      const ry = y + i * rowH + rowH / 2;
      if (ry > btnRowY - 18) return;
      const kx = paneX + 22;
      keys.fillStyle(mix(C.plate, displayColor, 0.25), 1);
      keys.fillRoundedRect(kx - 14, ry - 6, 28, 12, 3);
      add(scene.add.text(kx, ry, ab.displayKey, {
        fontSize: '8px', fontFamily: FONT_DISPLAY, color: T.bright,
      }).setOrigin(0.5).setDepth(DEPTH.content + 1));
      add(scene.add.text(kx + 20, ry, ab.name, {
        fontSize: '11px', fontFamily: FONT_UI, color: clickable ? T.normal : T.faint,
      }).setOrigin(0, 0.5).setDepth(DEPTH.content));
    });

    // INFO / MASTERY / CUSTOMIZE.
    const showCustomize = opts.showCustomize !== false;
    const small = [
      { label: 'INFO', accent: C.frost, onClick: () => opts.panels.showElementInfo(el.id, width, height, cx) },
      { label: 'MASTERY', accent: masteryOn ? C.gold : C.steel, onClick: () => opts.panels.openMastery(el.id, width, height, cx) },
      ...(showCustomize ? [{ label: 'CUSTOMIZE', accent: C.arcane, onClick: () => opts.panels.openCustomize(el.id, width, height, cx) }] : []),
    ];
    const sw = (PANE_W - 20 - (small.length - 1) * 6) / small.length;
    small.forEach((b, i) => {
      add(addButton(scene, {
        x: paneX + 10 + sw / 2 + i * (sw + 6), y: btnRowY, w: sw, h: 24,
        label: b.label, fontSize: 9, accent: b.accent, variant: 'ghost', cut: 6,
        depth: DEPTH.content + 3, onClick: b.onClick,
      }).container);
    });

    // CONTINUE.
    const locked = t.locked ?? (el.available ? null : 'COMING SOON');
    const go = addButton(scene, {
      x: paneCx, y: bottom - 24, w: PANE_W - 20, h: 34,
      label: locked ?? 'CONTINUE  ▶', fontSize: locked ? 11 : 14,
      accent: locked ? C.steel : mix(displayColor, 0xffffff, 0.15),
      variant: locked ? 'ghost' : 'solid', cut: 8,
      depth: DEPTH.content + 3,
      disabled: locked !== null && !(el.available && opts.onLockedSelect),
      onClick: () => confirm(t),
    });
    add(go.container);
  };

  // ── Tiles ──────────────────────────────────────────────────────────────
  /** Scale a baked photograph into the space above a tile's name strip, keeping its aspect. */
  const fitPhoto = (img: Phaser.GameObjects.Image): void => {
    const s = Math.min((tileW - 4) / BAKE_W, (tileH - NAME_H - 2) / BAKE_H);
    img.setDisplaySize(BAKE_W * s, BAKE_H * s);
  };
  shown.forEach((el, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = gx0 + col * (tileW + TILE_GAP);
    const y = gy0 + row * (tileH + TILE_GAP);

    const locked = opts.lockedLabel?.(el) ?? null;
    const clickable = el.available && locked === null;
    const masteryDef = getMasteryDef(el.id);
    const masteryOn = el.available && PlayerData.isMasteryEnabled(el.id);
    const displayColor = masteryOn && masteryDef ? masteryDef.enhancedColor : el.color;

    const frame = scene.add.graphics().setDepth(DEPTH.panel);
    out.push(frame);

    const bakeKey = tileKey(el.id, masteryOn);
    const imgCx = x + tileW / 2;
    const imgCy = y + (tileH - NAME_H) / 2 + 1;
    // Until the photograph is baked, the bare body stands in.
    const startKey = scene.textures.exists(bakeKey) ? bakeKey : elementBodyTexture(scene, el.id);
    // Cloth, Marrow and Tempest paint their own bodies and have no texture to stand in:
    // their tile stays empty for the frame or two before the photograph lands.
    const image = scene.add.image(imgCx, imgCy, startKey ?? '__DEFAULT').setDepth(DEPTH.panel + 1);
    if (!startKey) image.setVisible(false);
    else if (startKey === bakeKey) fitPhoto(image);
    else image.setScale(0.6);
    if (!clickable) image.setAlpha(0.35).setTint(0x8888a0);
    out.push(image);

    const nameColor = clickable ? legible(displayColor) : 0x50506a;
    const label = scene.add.text(x + tileW / 2, y + tileH - NAME_H / 2, el.name.toUpperCase(), {
      fontSize: '8px', fontFamily: FONT_DISPLAY, color: hex(nameColor), letterSpacing: 0.5,
    }).setOrigin(0.5).setDepth(DEPTH.content);
    if (label.width > tileW - 4) label.setScale((tileW - 4) / label.width);
    out.push(label);

    const t: TileState = { el, clickable, locked, masteryOn, displayColor, frame, image, x, y, bakeKey };
    tiles.push(t);
    paintTile(t);

    const hit = scene.add.zone(x + tileW / 2, y + tileH / 2, tileW, tileH)
      .setDepth(DEPTH.content + 1)
      .setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => { hovered = el.id; paintTile(t); });
    hit.on('pointerout', () => { if (hovered === el.id) hovered = null; paintTile(t); });
    hit.on('pointerdown', () => {
      // A second click on the picked tile is the same as CONTINUE.
      if (selectedId === el.id) { confirm(t); return; }
      const prev = tiles.find((o) => o.el.id === selectedId);
      selectedId = el.id;
      selection.set(scene, { key: selKey, id: el.id });
      if (prev) paintTile(prev);
      paintTile(t);
      showDetail(t);
    });
    out.push(hit);
  });

  showDetail(tiles.find((t) => t.el.id === selectedId) ?? null);

  // ── Progressive baking ─────────────────────────────────────────────────
  const pending = tiles.filter((t) => t.image.texture.key !== t.bakeKey);
  if (pending.length > 0) {
    const baker = (): void => {
      for (let n = 0; n < BAKES_PER_FRAME && pending.length > 0; n++) {
        const t = pending.shift()!;
        if (!t.image.active) continue;
        try {
          ElementPortrait.bake(scene, t.bakeKey, {
            elementId: t.el.id, mastered: t.masteryOn, w: BAKE_W, h: BAKE_H, scale: BAKE_SCALE,
          });
        } catch (err) {
          // One rig that cannot be photographed keeps its bare body; the roster carries on.
          console.warn(`roster tile bake failed for ${t.el.id}`, err);
          continue;
        }
        t.image.setTexture(t.bakeKey).setScale(1).setVisible(true);
        fitPhoto(t.image);
      }
      if (pending.length === 0) scene.events.off(Phaser.Scenes.Events.UPDATE, baker);
    };
    scene.events.on(Phaser.Scenes.Events.UPDATE, baker);
    const bakeHandle = scene.add.zone(-10, -10, 1, 1);
    bakeHandle.once('destroy', () => scene.events.off(Phaser.Scenes.Events.UPDATE, baker));
    out.push(bakeHandle);
  }

  if (opts.showPerkDictionary) {
    out.push(addIconButton(scene, {
      x: width - 40, y: 38, r: 19, icon: '📖', accent: C.arcane,
      depth: DEPTH.content + 5, tooltip: 'Perk dictionary',
      onClick: () => opts.panels.showPerkDictionary(width, height, cx),
    }));
  }

  return out;
}
