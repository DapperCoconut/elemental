import { openCrest } from '../scenes/CrestScene';
import Phaser from 'phaser';
import * as PlayerData from '../data/PlayerData';
import { getMasteryDef } from '../data/Mastery';
import { allSelectableElements, ElementDef, ELEMENT_DATA_MAP, findElementDef, lockedElements } from '../data/ElementRoster';
import { getElementProfile } from '../data/ElementProfiles';
import { C, T, DEPTH, FONT_DISPLAY, FONT_UI, hex, mix } from './Theme';
import { addPagerButton } from './Button';
import { fillStar, strokeStar } from './Shapes';
import { ElementPanels } from './ElementPanels';
import { addFighterCard, addPosterButton, addVsMark, HEADER_H, LEAN, leanPoints, leanSpan, posterText } from './Poster';
import { addRosterTile, bakeTiles, fitTiles, legible, TileLook } from './RosterTiles';
import { wireUnlockTip } from './UnlockTip';

export interface ElementGridOptions {
  /** Where the roster starts; it fills down to the match-up strip. Under the poster header by default. */
  top?: number;
  /** Which page is showing — only used when the roster outgrows one screen. */
  page: number;
  onPageChange: (page: number) => void;
  onSelect: (elementId: string) => void;
  /** Overlay host — the INFO, MASTERY and CUSTOMIZE buttons open panels on it. */
  panels: ElementPanels;
  /** Pager tint. Defaults to the arcane accent the main menu uses. */
  accent?: number;
  /**
   * A tile that may be seen but not picked, and the one-line reason the strip prints
   * instead of CONTINUE. Returning null (the default) means every tile is pickable.
   */
  lockedLabel?: (el: ElementDef) => string | null;
  /** Already taken, where several are picked: their tiles stay lit instead of being struck out. */
  chosen?: readonly string[];
  /** Pressing CONTINUE on a locked pick. Without this the button is simply disabled. */
  onLockedSelect?: (elementId: string) => void;
  /** Loadout belongs to the element you are about to play — enemy pickers pass false. */
  showCustomize?: boolean;
  /** Which corner of the match-up is being chosen. The player's (left) by default. */
  side?: 'player' | 'enemy';
  /** Who already stands in the other corner; a question mark without it. `null` leaves the corner out. */
  other?: { elementId: string | null; tag?: string } | null;
  /** The small line over the name being chosen. */
  tag?: string;
  /** Shown in the grid when the roster is empty (it never is: the base five are always there). */
  emptyText?: string;
}

const MARGIN = 18;
/** Height of the match-up strip along the bottom. */
const STRIP_H = 192;

/**
 * The picked-but-not-confirmed element, per scene. Callers re-render the whole grid after a
 * panel closes (mastery toggled, skin equipped), and the pick has to survive that. Keyed by
 * the corner, so MenuScene's enemy phase does not open on the player's pick.
 */
const selection = new WeakMap<Phaser.Scene, { key: string; id: string }>();
const shutdownHooked = new WeakSet<Phaser.Scene>();

/**
 * The character select: the whole roster on one page as small photograph tiles, and along the bottom the match-up it is
 * building — you in the left corner, your foe in the right, live and large, with the pick's dossier between them.
 * Elements still to be unlocked come last, in grey; pointing at one says how to get it.
 * Clicking a tile puts that fighter in the corner; CONTINUE (or the tile again) confirms it.
 *
 * Every screen that asks "which element" draws this: the duel, the campaign, Legends, ranked and the Hub. One grid, one
 * roster (`ElementRoster.ts`).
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
  const enemy = opts.side === 'enemy';
  const selKey = `${opts.side ?? 'player'}-${opts.showCustomize !== false}`;

  if (!shutdownHooked.has(scene)) {
    shutdownHooked.add(scene);
    scene.events.on(Phaser.Scenes.Events.SHUTDOWN, () => selection.delete(scene));
  }

  // ── Roster ─────────────────────────────────────────────────────────────
  const top = (opts.top ?? HEADER_H) + 6, stripTop = height - STRIP_H;
  // The block leans with everything else, so its rows need a little room to slide sideways in.
  const gridW = width - MARGIN * 2 - 50, GAP = 4;
  const owned = allSelectableElements(), roster: ElementDef[] = [...owned, ...lockedElements()];
  let gridH = stripTop - top - 8;
  const limits = { max: 104, min: 44, gap: GAP, aspect: 0.82 };
  let fit = fitTiles(roster.length, gridW, gridH, limits);
  if (fit.cols * fit.rows < roster.length) { gridH -= 30; fit = fitTiles(roster.length, gridW, gridH, limits); }
  const { cols, tileW, tileH } = fit, perPage = cols * fit.rows;
  const totalPages = Math.max(1, Math.ceil(roster.length / perPage));
  const page = Phaser.Math.Clamp(opts.page, 0, totalPages - 1);
  const shown = roster.slice(page * perPage, page * perPage + perPage);
  const usedRows = Math.max(1, Math.ceil(shown.length / cols)), usedCols = Math.min(cols, shown.length);
  const blockH = usedRows * (tileH + GAP) - GAP, blockW = usedCols * (tileW + GAP) - GAP;
  const gy0 = top + Math.max(0, (gridH - blockH) / 2);

  if (totalPages > 1) {
    const py = stripTop - 18;
    out.push(posterText(scene, cx, py, `${page + 1} / ${totalPages}`, { size: 14 }));
    for (const d of [-1, 1] as const) {
      if (page + d < 0 || page + d >= totalPages) continue;
      out.push(addPagerButton(scene, { x: cx + d * 70, y: py, dir: d < 0 ? 'left' : 'right', accent, onClick: () => opts.onPageChange(page + d) }).container.setScale(0.6));
    }
  }
  if (shown.length === 0) {
    out.push(scene.add.text(cx, top + 80, opts.emptyText ?? 'No elements.', {
      fontSize: '14px', fontFamily: FONT_UI, color: T.normal, align: 'center',
    }).setOrigin(0.5).setDepth(DEPTH.content));
  }

  type Tile = ReturnType<typeof addRosterTile> & { el: ElementDef; clickable: boolean; locked: string | null; color: number };
  const tiles: Tile[] = [];
  let hovered: string | null = null;
  const prior = selection.get(scene);
  let selectedId: string | null =
    prior && prior.key === selKey && roster.some((e) => e.id === prior.id) ? prior.id : null;
  const paint = (t: Tile): void => {
    const taken = !!opts.chosen?.includes(t.id), state: TileLook['state'] = t.id === selectedId || taken ? 'on' : t.id === hovered ? 'hot' : 'idle';
    t.paint({ state, muted: !t.clickable && !t.grey && !taken, struck: t.locked !== null && !t.grey && !taken });
  };

  // ── The strip: two corners, and the pick's dossier between them ────────
  const strip = scene.add.graphics().setDepth(DEPTH.panel);
  strip.fillStyle(0x05040a, 0.88); strip.fillRect(0, stripTop, width, STRIP_H);
  strip.fillStyle(accent, 1); strip.fillRect(0, stripTop, width, 3);
  out.push(strip);
  const CARD = 296, solo = opts.other === null;
  const corner = (right: boolean) => leanSpan(right ? width - CARD + 32 : -60, right ? width + 60 : CARD - 32, stripTop + 6, height + 4);
  // Laid out from the strip's own middle: the leaning cards take less room at the foot on the left than at the head.
  const midX = solo ? (CARD + width) / 2 - 20 : cx, midW = width - CARD * (solo ? 1 : 2) + (solo ? -60 : 8);

  if (!solo) {
    const o = opts.other, el = o?.elementId ? findElementDef(o.elementId) : null, right = !enemy;
    const box = corner(right);
    out.push(...addFighterCard(scene, {
      ...box, elementId: el?.id ?? null, color: el?.color ?? (right ? 0x7f1d2d : 0x1d4ed8), name: el?.name ?? '???',
      tag: o?.tag ?? (right ? 'FOE' : 'YOU'), look: right ? 'left' : 'right', scale: 2.3,
      mastered: !!el && !right && PlayerData.isMasteryEnabled(el.id), skinId: right ? null : undefined,
    }).objects);
  }

  let detail: Phaser.GameObjects.GameObject[] = [];
  const clearDetail = (): void => { for (const o of detail) if (o.active) o.destroy(); detail = []; };
  const handle = scene.add.zone(-10, -10, 1, 1);
  handle.once('destroy', clearDetail);
  out.push(handle);

  const confirm = (t: Tile): void => {
    if (!t.clickable) {
      if (!t.grey && t.el.available && opts.onLockedSelect) opts.onLockedSelect(t.id);
      return;
    }
    selection.delete(scene);
    opts.onSelect(t.id);
  };

  const showDetail = (t: Tile | null, slam: boolean): void => {
    clearDetail();
    const add = <O extends Phaser.GameObjects.GameObject>(o: O): O => { detail.push(o); return o; };
    const card = addFighterCard(scene, {
      ...corner(enemy), elementId: t?.id ?? null, color: t ? t.color : enemy ? 0x7f1d2d : 0x1d4ed8, name: t?.el.name ?? 'CHOOSE',
      tag: t?.mastered && !enemy ? 'MASTERED' : opts.tag ?? (enemy ? 'FOE' : 'YOU'), mastered: t?.mastered && !enemy, skinId: enemy ? null : undefined,
      look: enemy ? 'left' : 'right', scale: 2.3, from: slam ? (enemy ? 'right' : 'left') : undefined,
    });
    detail.push(...card.objects);
    card.portrait?.poke('flex');
    if (!t) {
      add(posterText(scene, midX, stripTop + 78, enemy ? 'CHOOSE YOUR FOE' : 'CHOOSE YOUR FIGHTER', { size: 28, max: midW - 70 }));
      add(scene.add.text(midX, stripTop + 112, 'Click a fighter to see what they do.', { fontSize: '14px', fontFamily: FONT_UI, color: T.normal }).setOrigin(0.5).setDepth(DEPTH.content));
      return;
    }
    const { el, clickable, color } = t, profile = getElementProfile(el.id), left = midX - midW / 2 + 16, right = midX + midW / 2 - 16;
    const stars = add(scene.add.graphics().setDepth(DEPTH.content));
    for (let s = 0; s < 5; s++) {
      const sx = right - 8 - (4 - s) * 15;
      if (s < profile.complexity) fillStar(stars, sx, stripTop + 21, 6.5, C.gold, 1);
      else strokeStar(stars, sx, stripTop + 21, 6.5, 0x6a6a88, 1, 1);
    }
    add(posterText(scene, left, stripTop + 21, profile.archetype.toUpperCase(), { size: 16, ox: 0, stroke: 3, max: right - left - 90, color: hex(legible(color)) }));
    const blurb = add(scene.add.text(left, stripTop + 36, profile.blurb, {
      fontSize: '13px', fontFamily: FONT_UI, color: '#ffffff', wordWrap: { width: right - left }, lineSpacing: 0,
    }).setDepth(DEPTH.content));

    // Abilities, two columns: keycap and name.
    const keys = add(scene.add.graphics().setDepth(DEPTH.content)), y0 = blurb.y + Math.max(18, blurb.height) + 8, half = (right - left) / 2;
    (ELEMENT_DATA_MAP[el.id]?.abilities ?? []).slice(0, 6).forEach((ab, i) => {
      const x = left + (i % 2) * half, y = y0 + Math.floor(i / 2) * 16;
      if (y > height - 80) return;
      keys.fillStyle(mix(0x15101f, color, 0.55), 1); keys.fillPoints(leanPoints({ x: x + 16, y, w: 30, h: 14 }), true, true);
      const cap = add(scene.add.text(x + 16, y, ab.displayKey, { fontSize: '9px', fontFamily: FONT_DISPLAY, color: '#ffffff' }).setOrigin(0.5).setDepth(DEPTH.content + 1));
      if (cap.width > 28) cap.setScale(28 / cap.width);
      const name = add(scene.add.text(x + 37, y, ab.name, { fontSize: '12px', fontFamily: FONT_UI, color: clickable ? '#ffffff' : T.dim }).setOrigin(0, 0.5).setDepth(DEPTH.content));
      if (name.width > half - 42) name.setScale((half - 42) / name.width);
    });

    const small = [
      { label: 'INFO', color: 0x2f7fc4, onClick: () => opts.panels.showElementInfo(el.id, width, height, cx) },
      // The rest is for a fighter you have.
      ...(t.grey ? [] : [{ label: 'MASTERY', color: t.mastered ? 0xb8860b : 0x55557a, onClick: () => opts.panels.openMastery(el.id, width, height, cx) },
      { label: 'CREST', color: 0xc4581c, onClick: () => openCrest(scene, el.id, 'other') }]),
      ...(opts.showCustomize !== false && !t.grey ? [{ label: 'CUSTOMIZE', color: 0x7a3fe0, onClick: () => opts.panels.openCustomize(el.id, width, height, cx) }] : []),
    ];
    const sw = (right - left - (small.length - 1) * 4) / small.length;
    small.forEach((b, i) => add(addPosterButton(scene, { x: left + sw / 2 + i * (sw + 4), y: height - 63, w: sw, h: 24, label: b.label, size: 11, color: b.color, onClick: b.onClick }).container));

    const locked = t.locked ?? (el.available ? null : 'COMING SOON');
    add(addPosterButton(scene, {
      x: midX, y: height - 26, w: right - left, h: 40, label: locked ?? 'CONTINUE', size: locked ? 15 : 21,
      color: enemy ? 0xd11f38 : 0x16a34a, disabled: locked !== null && (t.grey || !(el.available && opts.onLockedSelect)), onClick: () => confirm(t),
    }).container);
  };

  // ── Tiles ──────────────────────────────────────────────────────────────
  shown.forEach((el, i) => {
    const row = Math.floor(i / cols), y = gy0 + row * (tileH + GAP) + tileH / 2;
    const x = cx - blockW / 2 + (i % cols) * (tileW + GAP) + tileW / 2 + ((usedRows - 1) / 2 - row) * (tileH + GAP) * LEAN;
    const grey = page * perPage + i >= owned.length, locked = grey ? 'NOT UNLOCKED' : opts.lockedLabel?.(el) ?? null, mastered = !grey && el.available && PlayerData.isMasteryEnabled(el.id);
    const color = mastered ? getMasteryDef(el.id)?.enhancedColor ?? el.color : el.color;
    const t: Tile = Object.assign(addRosterTile(scene, { id: el.id, name: el.name, color, x, y, w: tileW, h: tileH, mastered, grey }), { el, locked, color, clickable: el.available && locked === null });
    tiles.push(t);
    paint(t);
    out.push(...t.objects);
    if (grey) wireUnlockTip(scene, t, el, { x, y, w: tileW, h: tileH });
    t.hit.on('pointerover', () => { hovered = el.id; paint(t); });
    t.hit.on('pointerout', () => { if (hovered === el.id) hovered = null; paint(t); });
    t.hit.on('pointerdown', () => {
      // A second click on the picked tile is the same as CONTINUE.
      if (selectedId === el.id) { confirm(t); return; }
      const prev = tiles.find((o) => o.id === selectedId);
      selectedId = el.id;
      selection.set(scene, { key: selKey, id: el.id });
      if (prev) paint(prev);
      paint(t);
      showDetail(t, true);
    });
  });

  showDetail(tiles.find((t) => t.id === selectedId) ?? null, false);
  out.push(bakeTiles(scene, tiles));
  return out;
}
