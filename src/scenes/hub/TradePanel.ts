import Phaser from 'phaser';
import { Sfx } from '../../audio';
import * as PlayerData from '../../data/PlayerData';
import { Barter, Deal, LOOK_MS, MAX_GOODS, Side, sideWorth } from '../../hub/HubBarter';
import { botPurse } from '../../hub/HubBots';
import { drawGoods, goodsKind, goodsState, noRoomFor } from '../../hub/HubGoods';
import { Hub } from '../../hub/HubNet';
import type { Listing } from '../../hub/HubTypes';
import { worthOf } from '../../hub/HubWorth';
import { addButton, addWell, C, DEPTH, drawIcon, mix, T } from '../../ui';
import type { HubUiScene } from '../HubUiScene';

const TEAL = 0x2ee6c0;
const commas = (n: number): string => n.toLocaleString('en-US');

/** The table between you and somebody else: your things on the left, both offers in the middle, theirs on the right. */
export function buildTrade(ui: HubUiScene): void {
  const d = Barter.deal;
  if (!d) return;
  const name = Hub.cardOf(d.who)?.name ?? 'Somebody';
  const p = ui.plate({ w: 880, h: 552, accent: TEAL, title: `TRADE WITH ${name.toUpperCase()}`, subtitle: 'Values are only recommendations' }, !!d.bot);
  ui.closeButton(p.r, p.t);
  const g = ui.add.graphics().setDepth(DEPTH.modalContent);

  // Right: what they have, and whatever you are pointing at.
  const rx = p.l + 626, pack = Barter.pack(d), detailY = d.bot ? p.t + 164 : p.t + 40;
  let detail: Phaser.GameObjects.GameObject[] = [], shown = '';
  const hint = ui.label(rx, detailY + 16, d.bot ? 'Point at something to read it.\nClick to put it on the table.' : 'Point at something to read it.\nClick your own things to put them on the table.', 12, T.dim, { oy: 0, wrap: 232, ui: true });
  const read = (it: Listing): void => {
    if (shown === it.id) return;
    shown = it.id;
    hint.setVisible(false);
    for (const o of detail) o.destroy();
    detail = ui.later(() => { ui.goodsDetail(it.id, it, rx, detailY, 232); });
  };
  const mine = (id: string): Listing => ({ kind: goodsKind(id), id, price: 1, ...goodsState(id) });

  // Left: everything you own.
  ui.goodsGrid(g, p.l + 22, p.t + 16, TEAL, {
    on: (id) => d.mine.goods.some((x) => x.id === id), marked: () => false,
    pick: (id) => { Barter.toggleMine(id); }, hover: (id) => read(mine(id)),
  });
  ui.label(p.l + 22, p.t + 402, `Up to ${MAX_GOODS} things a side, and any shards.`, 11, T.dim, { ui: true });

  if (d.bot) {
    ui.label(rx, p.t + 16, `${name.toUpperCase()} HAS`, 11, T.dim);
    pack.forEach((it, i) => {
      const x = rx + 27 + (i % 4) * 58, y = p.t + 60 + Math.floor(i / 4) * 58, on = d.theirs.goods.some((x2) => x2.id === it.id), have = noRoomFor(it.id);
      cell(ui, g, it, x, y, on, have ? (have === 'OWNED' ? 'OWNED' : 'NO BAG') : '');
      ui.hit(x, y, 56, 56, () => { if (have) { Sfx.play('ui-denied'); ui.toast(have === 'OWNED' ? 'You already own that one.' : 'Fish go in a campaign bag. Start the Ten Isles first.', C.blood); } else { Sfx.play('ui-click'); Barter.toggleTheirs(it.id); } }, () => read(it));
    });
    if (!pack.length) ui.label(rx, p.t + 50, 'Nothing left just now.', 12, T.dim, { ui: true });
  }

  // Middle: the table.
  const mx = p.l + 302;
  offer(ui, g, d.mine, mx, p.t + 8, 'YOU GIVE', C.gold, (id) => Barter.toggleMine(id), read, (n) => Barter.setMyShards(n), PlayerData.getShards());
  offer(ui, g, d.theirs, mx, p.t + 160, `${name.toUpperCase()} GIVES`, TEAL, d.bot ? (id) => Barter.toggleTheirs(id) : null, read, d.bot ? (n) => Barter.setTheirShards(n) : null, d.bot ? botPurse(d.bot, Hub.now) : 0);
  answer(ui, d, name, mx, p.t + 330, p.b);
}

function cell(ui: HubUiScene, g: Phaser.GameObjects.Graphics, it: Listing, x: number, y: number, on: boolean, dim = ''): void {
  const c = ui.tint(it.id);
  g.fillStyle(on ? mix(0x1c1830, c, 0.4) : 0x131022, 0.95); g.fillRoundedRect(x - 27, y - 27, 54, 54, 7);
  if (on) { g.lineStyle(2, mix(c, 0xffffff, 0.3), 1); g.strokeRoundedRect(x - 27, y - 27, 54, 54, 7); }
  drawGoods(g, it.id, x, y - 7, 15, it.asc > 0);
  if (dim) { g.fillStyle(0x131022, 0.65); g.fillRoundedRect(x - 27, y - 27, 54, 54, 7); }
  ui.label(x, y + 18, dim || commas(worthOf(it.id, it)), 10, dim ? T.dim : T.gold, { ox: 0.5 });
}

/** One side of the table. */
function offer(ui: HubUiScene, g: Phaser.GameObjects.Graphics, s: Side, x: number, y: number, title: string, accent: number, drop: ((id: string) => void) | null, read: (it: Listing) => void, setShards: ((n: number) => void) | null, most: number): void {
  const W = 300;
  addWell(ui, x + W / 2, y + 71, W, 142, s.ok ? C.verdant : accent, DEPTH.modalContent - 2);
  ui.label(x + 12, y + 14, title, 11, T.bright);
  const sum = ui.label(x + W - 12, y + 14, s.ok ? 'AGREED' : `worth ${commas(sideWorth(s))}`, 11, s.ok ? '#9dffb0' : T.gold, { ox: 1 });
  if (s.ok) drawIcon(g, 'check', x + W - 24 - sum.width, y + 14, 7, C.verdant);
  for (let i = 0; i < MAX_GOODS; i++) {
    const it = s.goods[i], cx = x + 45 + i * 70, cy = y + 56;
    if (!it) { g.lineStyle(1.5, 0x3a3458, 0.9); g.strokeRoundedRect(cx - 27, cy - 27, 54, 54, 7); continue; }
    cell(ui, g, it, cx, cy, true);
    ui.hit(cx, cy, 56, 56, drop ? () => { Sfx.play('ui-click'); drop(it.id); } : null, () => read(it));
  }
  const py = y + 116;
  if (setShards) ui.stepper(x + 22, py, s.shards, (n) => setShards(Phaser.Math.Clamp(n, 0, most)));
  else { const t = ui.label(x + W / 2 + 10, py, commas(s.shards), 17, s.shards ? T.gold : T.dim, { ox: 0.5 }); drawIcon(g, 'shard', x + W / 2 - t.width / 2 - 6, py, 8, C.gold); }
}

/** What they make of it, and shaking on it. */
function answer(ui: HubUiScene, d: Deal, name: string, x: number, y: number, bottom: number): void {
  const v = Barter.verdict(), why = Barter.blocker(), mid = x + 150;
  const gap = sideWorth(d.theirs) - sideWorth(d.mine), both = sideWorth(d.mine) > 0 && sideWorth(d.theirs) > 0;
  const text = d.bot ? v.text : d.theirs.ok ? `${name} agrees to this.` : both ? (Math.abs(gap) < sideWorth(d.mine) * 0.05 ? 'About even.' : `You come out ${commas(Math.abs(gap))} ${gap > 0 ? 'ahead' : 'behind'}.`) : 'Put something on the table.';
  ui.label(mid, y, text, 14, d.bot ? (v.ok ? '#9dffb0' : T.bright) : T.bright, { ox: 0.5, wrap: 300, ui: true });
  if (d.bot) {
    const add = v.lack > 0 && d.mine.shards + v.lack <= PlayerData.getShards() && (d.theirs.goods.length > 0 || d.theirs.shards > 0);
    addButton(ui, { x: mid - 76, y: y + 38, w: 146, h: 36, label: 'ANOTHER OFFER', iconArt: 'refresh', fontSize: 11, accent: TEAL, disabled: !d.mine.goods.length, depth: DEPTH.modalContent, onClick: () => Barter.another() });
    addButton(ui, { x: mid + 76, y: y + 38, w: 146, h: 36, label: add ? `ADD ${commas(v.lack)}` : 'ADD SHARDS', iconArt: 'shard', fontSize: 11, accent: C.gold, disabled: !add, depth: DEPTH.modalContent, onClick: () => Barter.setMyShards(d.mine.shards + v.lack) });
  }
  addButton(ui, { x: mid, y: bottom - 44, w: 300, h: 50, label: why ?? 'AGREE', iconArt: why ? undefined : 'check', fontSize: why ? 13 : 16, accent: C.verdant, variant: 'solid', disabled: !!why, depth: DEPTH.modalContent, onClick: () => Barter.accept() });
  // The button wakes once you have had time to see what changed.
  const wait = d.changed + LOOK_MS - Date.now();
  if (!d.bot && wait > 0) { const at = d.changed; ui.time.delayedCall(wait + 40, () => { if (Barter.deal === d && d.changed === at) ui.redo(); }); }
}
