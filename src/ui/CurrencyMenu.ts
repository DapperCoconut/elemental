import Phaser from 'phaser';
import * as CP from '../data/CampaignProgress';
import * as PlayerData from '../data/PlayerData';
import { Sfx } from '../audio';
import { C, DEPTH, FONT_DISPLAY, FONT_UI, hex, mix, T, tintPlate } from './Theme';
import { ALL_CORNERS, fillNotched, fillNotchedGradient, strokeNotched } from './Shapes';
import { drawIcon, IconName } from './Icons';

export type CurrencyId = 'shards' | 'nuclei' | 'corrupt' | 'fuel' | 'divine' | 'element' | 'keys' | 'sparks';

interface Currency {
  id: CurrencyId; name: string; icon: IconName; color: number;
  get(slot: 0 | 1 | 2): number;
  /** Left off the list until this is true. Always listed when absent. */
  known?(slot: 0 | 1 | 2): boolean;
}

/** Every currency there is, in list order. A new one needs a row here and nothing else. */
const CURRENCIES: Currency[] = [
  { id: 'shards', name: 'Shards', icon: 'shard', color: C.gold, get: PlayerData.getShards },
  { id: 'nuclei', name: 'Nuclei', icon: 'nucleus', color: 0x7df9ff, get: PlayerData.getNuclei },
  { id: 'corrupt', name: 'Corrupt shards', icon: 'corrupt', color: C.corrupt, get: PlayerData.getCorruptShards },
  { id: 'fuel', name: 'Nightmare fuel', icon: 'flame', color: 0xa66ae0, get: PlayerData.getNightmareFuel },
  {
    id: 'divine', name: 'Divine nuclei', icon: 'star', color: 0xc98aff, get: PlayerData.getDivineNuclei,
    known: () => PlayerData.isKingDefeated() || PlayerData.getDivineNuclei() > 0,
  },
  {
    id: 'element', name: 'Element shards', icon: 'rock', color: C.verdant, get: PlayerData.getElementShardTotal,
    known: () => PlayerData.getElementShardTotal() > 0,
  },
];

/** Kept per campaign save, so these are listed only where a slot is given. */
const SLOT_CURRENCIES: Currency[] = [
  { id: 'keys', name: 'Keys', icon: 'key', color: C.gold, get: CP.getKeys },
  { id: 'sparks', name: 'Sparks', icon: 'bolt', color: 0x2ee6c0, get: CP.getSparks },
];

const PILL_H = 22;
const ROW_H = 20;
/** Narrowest the list gets. Big balances widen it. */
const MENU_W = 140;

const show = (n: number): string => n.toLocaleString('en-US');

/**
 * The purse in the top right corner: a small pill with the one currency this screen spends, which
 * drops down a list of all of them. `x` is its right edge. Everything is made up front, because
 * the campaign towns pin their HUD once and anything made later would land in the world.
 */
export function addCurrencyMenu(scene: Phaser.Scene, opts: {
  lead?: CurrencyId; slot?: 0 | 1 | 2; x?: number; y?: number; depth?: number;
} = {}): { container: Phaser.GameObjects.Container; refresh: () => void } {
  const slot = opts.slot ?? 0;
  const all = opts.slot === undefined ? CURRENCIES : [...SLOT_CURRENCIES, ...CURRENCIES];
  const lead = all.find((c) => c.id === (opts.lead ?? 'shards')) ?? all[0];
  const container = scene.add.container(opts.x ?? scene.scale.width - 12, opts.y ?? 18).setDepth(opts.depth ?? DEPTH.content + 5);

  const g = scene.add.graphics();
  const value = scene.add.text(0, 0, '', {
    fontSize: '11px', fontFamily: FONT_DISPLAY, color: hex(mix(lead.color, 0xffffff, 0.55)), letterSpacing: 0.5,
  }).setOrigin(1, 0.5);
  const hit = scene.add.zone(0, 0, 10, PILL_H).setOrigin(1, 0.5).setInteractive({ useHandCursor: true });
  // Swallows clicks meant for the list, so they never reach what it covers.
  const back = scene.add.zone(0, 0, 10, 10).setOrigin(1, 0).setInteractive().setVisible(false);
  container.add([g, back, value, hit]);
  const rows = all.map((c) => {
    const name = scene.add.text(0, 0, c.name, { fontSize: '11px', fontFamily: FONT_UI, color: T.normal }).setOrigin(0, 0.5).setVisible(false);
    const amount = scene.add.text(0, 0, '', {
      fontSize: '11px', fontFamily: FONT_DISPLAY, color: hex(mix(c.color, 0xffffff, 0.55)),
    }).setOrigin(1, 0.5).setVisible(false);
    container.add([name, amount]);
    return { c, name, amount };
  });

  let open = false, hot = false, restDepth = container.depth;

  const refresh = (): void => {
    value.setText(show(lead.get(slot))).setX(-24);
    const w = value.width + 24 + 26;
    hit.setSize(w, PILL_H);
    (hit.input!.hitArea as Phaser.Geom.Rectangle).setSize(w, PILL_H);

    g.clear();
    const edge = open || hot ? mix(lead.color, 0xffffff, 0.35) : lead.color;
    fillNotchedGradient(g, -w, -PILL_H / 2, w, PILL_H, tintPlate(lead.color, 0.24), mix(tintPlate(lead.color, 0.14), 0x000000, 0.45), 0.95, 7, ALL_CORNERS, 6);
    strokeNotched(g, -w, -PILL_H / 2, w, PILL_H, edge, open || hot ? 0.95 : 0.55, 1.2, 7, ALL_CORNERS);
    drawIcon(g, lead.icon, -w + 14, 0, 6, lead.color);
    const tip = open ? -2.5 : 2.5;
    g.fillStyle(edge, 1);
    g.fillTriangle(-17, -tip, -9, -tip, -13, tip);

    const top = PILL_H / 2 + 4;
    let n = 0;
    const listed = rows.filter((r) => open && (r.c.known?.(slot) ?? true));
    const h = listed.length * ROW_H + 10;
    for (const r of listed) r.amount.setText(show(r.c.get(slot)));
    const menuW = Math.ceil(Math.max(MENU_W, ...listed.map((r) => 29 + r.name.width + 14 + r.amount.width + 10)));
    if (open) {
      fillNotched(g, -menuW, top, menuW, h, mix(C.plateLit, C.well, 0.5), 0.97, 8, ALL_CORNERS);
      strokeNotched(g, -menuW, top, menuW, h, lead.color, 0.6, 1.2, 8, ALL_CORNERS);
    }
    for (const r of rows) {
      const on = listed.includes(r);
      r.name.setVisible(on); r.amount.setVisible(on);
      if (!on) continue;
      const y = top + 5 + ROW_H * (n++ + 0.5);
      drawIcon(g, r.c.icon, -menuW + 16, y, 6, r.c.color);
      r.name.setPosition(-menuW + 29, y);
      r.amount.setPosition(-10, y);
    }
    back.setVisible(open).setPosition(0, top).setSize(menuW, h);
    (back.input!.hitArea as Phaser.Geom.Rectangle).setSize(menuW, h);
  };

  const toggle = (on: boolean): void => {
    if (on === open) return;
    open = on;
    // Over everything while it is down, and back where it was afterwards.
    if (on) { restDepth = container.depth; container.setDepth(Math.max(restDepth, DEPTH.toast - 1)); } else container.setDepth(restDepth);
    refresh();
  };

  hit.on('pointerover', () => { hot = true; Sfx.hover(); refresh(); });
  hit.on('pointerout', () => { hot = false; refresh(); });
  hit.on('pointerdown', () => { Sfx.click(); toggle(!open); });
  const outside = (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void => {
    if (open && !over.includes(hit) && !over.includes(back)) toggle(false);
  };
  scene.input.on('pointerdown', outside);
  container.once('destroy', () => scene.input?.off('pointerdown', outside));

  refresh();
  return { container, refresh };
}
