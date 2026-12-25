import * as PlayerData from '../data/PlayerData';
import { Barter } from './HubBarter';
import { getBot, isBot } from './HubBots';
import { goodsKind, goodsName, goodsState, noRoomFor, ownsGoods, receiveGoods, takeGoods } from './HubGoods';
import { nextBid } from './HubLots';
import { Hub } from './HubNet';
import { shiftPurse } from './HubSave';
import { Trade } from './HubTrade';
import { Listing, Lot, MAX_PRICE } from './HubTypes';

/**
 * My side of the auction: putting something up, bidding, and settling when the hammer falls. Nothing leaves anybody until
 * then. With a regular on the other side I settle on my own; between two players the winner collects it exactly as if
 * buying from a stall (`HubTrade`), so a dropped line cannot lose it.
 */

const PAY_MS = 25_000;

class HubAuction {
  /** The bids on the lot that is up, newest first, for the panel. */
  bids: { who: string; p: number }[] = [];
  /** For the panel, when it is open. */
  onChange: (() => void) | null = null;
  private was: Lot | null = null;
  private settled = new Set<string>();
  /** Sold to a player who has yet to collect it. */
  private owing: { to: string; id: string; price: number; until: number } | null = null;
  /** Won from a player, to collect as soon as the counter is free. */
  private due: { from: string; it: Listing } | null = null;
  /** Put up, and not on the block yet. */
  private asked: { id: string; at: number } | null = null;

  constructor() {
    Hub.listeners.add({ onLot: (l) => this.hear(l) });
    Trade.auction = {
      holds: (id) => this.holds(id),
      owes: (to, id, price) => this.owing?.to === to && this.owing.id === id && this.owing.price === price,
      sold: (id) => { if (this.owing?.id === id) this.owing = null; },
    };
    Barter.onBlock = (id) => this.holds(id);
    setInterval(() => this.tick(), 500);
  }

  get lot(): Lot | null { return Hub.lot; }
  get isMine(): boolean { return this.lot?.by === Hub.uid; }
  /** Somebody can still bid. */
  get live(): boolean { return !!this.lot && !this.lot.end; }

  /** Mine and spoken for: nothing else may sell it. */
  holds(id: string): boolean { return this.asked?.id === id || this.owing?.id === id || (this.isMine && this.live && this.lot!.it.id === id); }

  putUpBlocker(id: string): string | null {
    if (this.lot) return 'THE BLOCK IS TAKEN';
    if (this.asked) return 'ONE MOMENT…';
    if (!ownsGoods(id)) return 'YOU NO LONGER HAVE THAT';
    return Trade.promised(id) ? 'PROMISED TO SOMEBODY' : null;
  }

  putUp(id: string, opening: number): void {
    if (this.putUpBlocker(id)) return;
    const s = goodsState(id);
    this.asked = { id, at: Date.now() };
    Hub.putUp({ kind: goodsKind(id), id, price: Math.min(MAX_PRICE, Math.max(1, opening)), xp: s.xp, asc: s.asc });
  }

  bidBlocker(p: number): string | null {
    const l = this.lot;
    if (!l || l.end) return 'THE HAMMER HAS FALLEN';
    if (l.by === Hub.uid) return 'YOUR OWN LOT';
    if (l.b === Hub.uid) return 'YOU ARE AHEAD';
    const full = noRoomFor(l.it.id);
    if (full) return full === 'OWNED' ? 'YOU OWN THIS' : full;
    return PlayerData.getShards() < p ? 'NOT ENOUGH SHARDS' : null;
  }

  bid(p: number): void {
    const l = this.lot;
    if (!l || this.bidBlocker(p)) return;
    if (p < nextBid(l)) { Trade.events?.note('Somebody bid first.', false); return; }
    Hub.bid(l.id, p);
  }

  private hear(l: Lot | null): void {
    const was = this.was, me = Hub.uid;
    this.was = l && { ...l };
    if (this.asked && l) {
      if (l.by !== me) Trade.events?.note('Somebody else got to the block first.', false);
      this.asked = null;
    }
    if (l?.id !== was?.id) {
      this.bids = [];
      if (was && !was.end && was.by === me && !this.settled.has(was.id)) Trade.events?.note('Your lot was taken down. You still have it.', false);
    }
    if (l?.b && (l.id !== was?.id || l.c !== was.c)) this.bids = [{ who: l.bn, p: l.p }, ...this.bids].slice(0, 6);
    if (l && was?.id === l.id && was.b === me && l.b !== me && !l.end) Trade.events?.note(l.b ? `${l.bn} outbid you: ${l.p.toLocaleString('en-US')}` : 'The bidding starts again.', false);
    if (l?.end && !this.settled.has(l.id)) { this.settled.add(l.id); this.settle(l); }
    this.onChange?.();
  }

  private settle(l: Lot): void {
    const me = Hub.uid, name = goodsName(l.it.id);
    if (l.by === me) {
      if (l.end === 'none') { Trade.events?.note(`Nobody bid. You keep the ${name}.`, false); return; }
      if (!isBot(l.b)) { this.owing = { to: l.b, id: l.it.id, price: l.p, until: Date.now() + PAY_MS }; return; }
      if (!takeGoods(l.it.id)) return;
      shiftPurse(l.b, Hub.now, -l.p);
      Trade.sold(l.it.id, l.p, getBot(l.b)?.name ?? l.bn);
    } else if (l.end === 'sold' && l.b === me) {
      if (noRoomFor(l.it.id)) return;
      if (PlayerData.getShards() < l.p) { Trade.events?.note(`You could not pay for the ${name}.`, false); return; }
      if (!isBot(l.by)) { this.due = { from: l.by, it: { ...l.it, price: l.p } }; this.tick(); return; }
      if (!PlayerData.spendShards(l.p)) return;
      receiveGoods(l.it.id, { xp: l.it.xp, asc: l.it.asc });
      shiftPurse(l.by, Hub.now, l.p);
      Trade.events?.note(`The ${name} is yours for ${l.p.toLocaleString('en-US')}`, true);
      Trade.events?.changed();
    }
  }

  private tick(): void {
    const t = Date.now();
    if (this.due && !Trade.pending) { const d = this.due; this.due = null; Trade.claim(d.from, d.it); }
    if (this.asked && t - this.asked.at > 5000) { this.asked = null; Trade.events?.note('The auctioneer did not hear you.', false); this.onChange?.(); }
    if (this.owing && t > this.owing.until) {
      Trade.events?.note(`Nobody paid for the ${goodsName(this.owing.id)}. You still have it.`, false);
      this.owing = null;
      Trade.events?.changed();
    }
  }
}

export const Auction = new HubAuction();
