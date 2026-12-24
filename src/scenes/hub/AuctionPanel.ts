import Phaser from 'phaser';
import * as PlayerData from '../../data/PlayerData';
import { Auction } from '../../hub/HubAuction';
import { goodsName, goodsState, ownsGoods } from '../../hub/HubGoods';
import { GOING_ONCE, GOING_TWICE, lotSeller, nextBid, stepOf } from '../../hub/HubLots';
import { Hub } from '../../hub/HubNet';
import { MAX_PRICE } from '../../hub/HubTypes';
import { priceNote, worthOf } from '../../hub/HubWorth';
import { addButton, addWell, C, DEPTH, drawIcon, T } from '../../ui';
import type { HubUiScene } from '../HubUiScene';

const RED = 0xe0566a;
const commas = (n: number): string => n.toLocaleString('en-US');
const five = (n: number): number => Math.max(5, Math.round(n / 5) * 5);

/** What you are about to put up, and what the bidding starts at. */
export interface Offering { id: string | null; open: number }
export const openingFor = (id: string): number => five(worthOf(id, goodsState(id)) * 0.5);

/** The auction: the lot that is up, or, with the block empty, yours to fill. */
export function buildAuctionPanel(ui: HubUiScene, o: Offering): void {
  if (Auction.lot) bidding(ui); else offering(ui, o);
}

function bidding(ui: HubUiScene): void {
  const l = Auction.lot!, worth = worthOf(l.it.id, l.it), next = nextBid(l), mine = l.by === Hub.uid;
  const p = ui.plate({ w: 720, h: 460, accent: RED, title: mine ? 'YOUR LOT' : 'THE AUCTION', subtitle: `Selling: ${mine ? 'you' : lotSeller(l)}` });
  ui.closeButton(p.r, p.t);
  ui.goodsDetail(l.it.id, l.it, p.l + 28, p.t + 12, 300);
  ui.label(p.l + 28, p.b - 34, `Recommended ${commas(worth)}`, 12, T.dim, { ui: true });
  const x = p.l + 540, g = ui.add.graphics().setDepth(DEPTH.modalContent);
  addWell(ui, x, p.t + 62, 316, 112, l.b === Hub.uid ? C.verdant : RED, DEPTH.modalContent - 2);
  ui.label(x, p.t + 22, l.end === 'sold' ? `SOLD TO ${l.bn.toUpperCase()}` : l.end ? 'NOT SOLD' : l.b === Hub.uid ? 'YOU ARE AHEAD' : l.b ? `${l.bn.toUpperCase()} IS AHEAD` : 'BIDDING STARTS AT', 12, l.b === Hub.uid ? '#9dffb0' : T.bright, { ox: 0.5 });
  const t = ui.label(x + 11, p.t + 56, commas(l.b ? l.p : l.it.price), 30, T.gold, { ox: 0.5 });
  drawIcon(g, 'shard', x - t.width / 2 - 8, p.t + 56, 11, C.gold);
  const clock = ui.label(x, p.t + 88, '', 12, T.normal, { ox: 0.5, ui: true }), bar = ui.add.graphics().setDepth(DEPTH.modalContent);
  ui.ticker = () => {
    const left = Math.max(0, l.ends - Hub.now), low = left < GOING_ONCE, k = Phaser.Math.Clamp(left / 11_000, 0, 1);
    clock.setText(l.end ? 'The hammer has fallen' : left < GOING_TWICE ? 'Going twice…' : low ? 'Going once…' : `${Math.ceil(left / 1000)}s`).setColor(low && !l.end ? '#ff9a8a' : '#e8e4f4');
    bar.clear();
    if (l.end) return;
    bar.fillStyle(0x0b0818, 0.9); bar.fillRoundedRect(x - 140, p.t + 102, 280, 6, 3); if (k > 0.02) { bar.fillStyle(low ? 0xff6a4a : C.gold, 1); bar.fillRoundedRect(x - 140, p.t + 102, 280 * k, 6, 3); }
  };
  ui.ticker();
  if (mine) {
    ui.label(x, p.t + 148, l.end ? '' : l.hot ? 'Everybody you called is here.' : 'Call out "I\'m auctioning!" to bring more bidders.', 12, T.normal, { ox: 0.5, ui: true });
  } else {
    const bids = [...new Set([next, next + stepOf(next) * 2, Math.max(next + stepOf(next) * 4, five(next * 1.25))])];
    bids.forEach((n, i) => {
      const why = Auction.bidBlocker(n);
      addButton(ui, { x: x - 107 + i * 107, y: p.t + 154, w: 100, h: 46, label: commas(n), iconArt: 'shard', fontSize: 14, accent: i ? C.ember : C.verdant, variant: 'solid', disabled: !!why, depth: DEPTH.modalContent, onClick: () => Auction.bid(n) });
    });
    ui.label(x, p.t + 192, Auction.bidBlocker(next) ?? `Your bid. You have ${commas(PlayerData.getShards())}`, 11, T.dim, { ox: 0.5, ui: true });
  }
  ui.label(x - 156, p.t + 222, `BIDS   ·   ${l.c}`, 11, T.dim);
  Auction.bids.forEach((b, i) => { ui.label(x - 156, p.t + 246 + i * 21, b.who, 13, i ? T.dim : T.bright, { ui: true }); ui.label(x + 156, p.t + 246 + i * 21, commas(b.p), 13, i ? T.dim : T.gold, { ox: 1 }); });
  if (!l.c) ui.label(x - 156, p.t + 246, 'None yet.', 12, T.dim, { ui: true });
}

function offering(ui: HubUiScene, o: Offering): void {
  const p = ui.plate({ w: 640, h: 512, accent: RED, title: 'PUT SOMETHING UP', subtitle: 'The highest bid takes it' });
  ui.closeButton(p.r, p.t);
  const g = ui.add.graphics().setDepth(DEPTH.modalContent), x = p.l + 322;
  ui.goodsGrid(g, p.l + 24, p.t + 16, RED, { on: (id) => o.id === id, marked: () => false, pick: (id) => { o.id = id; o.open = openingFor(id); ui.redo(); } });
  if (!o.id || !ownsGoods(o.id)) { ui.label(x + 140, p.t + 180, 'Pick something to auction.', 14, T.dim, { ox: 0.5, ui: true }); return; }
  const id = o.id, worth = worthOf(id, goodsState(id)), note = priceNote(o.open, worth), why = Auction.putUpBlocker(id), set = (n: number): void => { o.open = Phaser.Math.Clamp(n, 5, MAX_PRICE); ui.redo(); };
  ui.goodsDetail(id, goodsState(id), x, p.t + 8, 284);
  const y = p.t + 304;
  ui.label(x, y - 28, 'BIDDING STARTS AT', 10, T.dim);
  ui.stepper(x, y, o.open, set);
  ui.label(x + 128, y + 28, `Recommended value ${commas(worth)}`, 11, T.dim, { ox: 0.5, ui: true });
  ui.label(x + 128, y + 45, o.open > worth * 0.95 ? 'Few will open this high' : note.side < 0 && o.open < worth * 0.35 ? 'It could go for very little' : 'It never sells for less than this', 11, o.open > worth * 0.95 ? '#ffb38a' : T.normal, { ox: 0.5, ui: true });
  addButton(ui, { x: x + 142, y: y + 80, w: 284, h: 46, label: why ?? 'PUT IT UP', fontSize: why ? 13 : 16, accent: C.verdant, variant: 'solid', disabled: !!why, depth: DEPTH.modalContent, onClick: () => { ui.closePanel(); Auction.putUp(id, o.open); ui.toast(`The ${goodsName(id)} is on its way to the block.`); } });
}
