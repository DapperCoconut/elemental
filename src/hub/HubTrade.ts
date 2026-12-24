import * as PlayerData from '../data/PlayerData';
import { Barter } from './HubBarter';
import { BOTS, getBot, stockSlot } from './HubBots';
import { goodsName, goodsState, hasOnlyOne, ownsGoods, receiveGoods, takeGoods } from './HubGoods';
import { myPlot } from './HubMe';
import { Hub } from './HubNet';
import { boughtFrom, markBought, myListings, noteSale, unlist } from './HubSave';
import { cleanState, HubDirect, Listing } from './HubTypes';
import { saleMs, worthOf } from './HubWorth';

/**
 * Buying and selling. The two saves live on two machines with nobody between them, so a sale is a short exchange:
 *
 *   buyer: buy → seller: deal (held for them) → buyer pays, takes the charm: paid → seller gives it up, banks: done
 *
 * The buyer repeats `paid` until it is answered. If a connection dies in the one moment that matters, the charm is
 * in both collections rather than in neither: nobody can lose a charm or shards to a dropped line.
 *
 * The regulars shop too, at any stall that is open: the better the price, the sooner (`saleMs`). Only the stall's own
 * machine rolls for it, so nothing is sent.
 */

const HOLD_MS = 12_000;
const ASK_MS = 9000;

interface Offer { tx: string; to: string; id: string; price: number; until: number; paid: boolean }
interface Ask { tx: string; from: string; item: Listing; at: number }
interface Owed { tx: string; to: string; id: string; tries: number; at: number }

export interface TradeEvents { note(s: string, good: boolean): void; changed(): void }

class HubTrade {
  private offers: Offer[] = [];
  private asking: Ask | null = null;
  private owed: Owed[] = [];
  private browsed = Date.now();
  events: TradeEvents | null = null;
  /** The auction's say (`HubAuction`): what is on the block, who has won something of mine at what price, and that it is paid for. */
  auction: { holds(id: string): boolean; owes(to: string, id: string, price: number): boolean; sold(id: string): void } | null = null;

  /** A purchase is waiting on the other side. */
  get pending(): string | null { return this.asking?.item.id ?? null; }

  constructor() {
    Hub.listeners.add({ onDirect: (from, m) => this.hear(from, m) });
    setInterval(() => this.tick(), 1000);
  }

  /** Why this cannot be bought right now, or null. */
  blocker(seller: string, item: Listing): string | null {
    if (seller === Hub.uid) return 'YOURS';
    if (getBot(seller) && boughtFrom(stockSlot(Hub.now), item.id)) return 'SOLD';
    if (hasOnlyOne(item.id) && ownsGoods(item.id)) return 'OWNED';
    if (PlayerData.getShards() < item.price) return 'TOO DEAR';
    return null;
  }

  buy(seller: string, item: Listing): void {
    if (this.asking || this.blocker(seller, item)) return;
    const bot = getBot(seller);
    if (bot) {
      if (!PlayerData.spendShards(item.price)) return;
      receiveGoods(item.id, cleanState(item));
      markBought(stockSlot(Hub.now), item.id);
      this.events?.note(`Bought the ${goodsName(item.id)} from ${bot.name}`, true);
      this.events?.changed();
      return;
    }
    this.ask(seller, item);
  }

  /** Collect something I won off another player at the auction. */
  claim(seller: string, item: Listing): void { if (!this.asking) this.ask(seller, item); }

  private ask(seller: string, item: Listing): void {
    const tx = `${Hub.uid}-${Date.now().toString(36)}`;
    this.asking = { tx, from: seller, item, at: Date.now() };
    Hub.sendTo(seller, { k: 'buy', tx, id: item.id, price: item.price });
    this.events?.changed();
  }

  private hear(from: string, m: HubDirect): void {
    switch (m.k) {
      case 'buy': {
        const no = (why: string): void => Hub.sendTo(from, { k: 'no', tx: m.tx, why });
        const won = ownsGoods(m.id) && !!this.auction?.owes(from, m.id, m.price);
        const item = won ? { price: m.price } : myListings().find((l) => l.id === m.id), stall = Hub.cardOf(Hub.uid)?.stall;
        if ((!stall && !won) || !item) { no('That has just gone.'); return; }
        if (item.price !== m.price) { no('The price has changed.'); return; }
        if (!won && this.promised(m.id)) { no('Somebody else is buying that.'); return; }
        const s = goodsState(m.id);
        this.offers.push({ tx: String(m.tx).slice(0, 40), to: from, id: m.id, price: item.price, until: Date.now() + HOLD_MS, paid: false });
        this.offers = this.offers.slice(-40);
        Hub.sendTo(from, { k: 'deal', tx: m.tx, id: m.id, price: item.price, st: { xp: s.xp, asc: s.asc } });
        return;
      }
      case 'deal': {
        const a = this.asking;
        if (!a || a.tx !== m.tx || a.from !== from) return;
        this.asking = null;
        // Paid what was agreed to, for what was agreed to, whatever the message says.
        if ((hasOnlyOne(a.item.id) && ownsGoods(a.item.id)) || !PlayerData.spendShards(a.item.price)) { this.events?.changed(); return; }
        receiveGoods(a.item.id, cleanState(m.st));
        this.owed.push({ tx: a.tx, to: from, id: a.item.id, tries: 0, at: 0 });
        this.tick();
        this.events?.note(`Bought the ${goodsName(a.item.id)} from ${Hub.cardOf(from)?.name ?? 'a trader'}`, true);
        this.events?.changed();
        return;
      }
      case 'no':
        if (this.asking?.tx !== m.tx || this.asking.from !== from) return;
        this.asking = null;
        this.events?.note(typeof m.why === 'string' ? m.why.slice(0, 40) : 'No sale.', false);
        this.events?.changed();
        return;
      case 'paid': {
        const o = this.offers.find((x) => x.tx === m.tx && x.to === from);
        if (!o) return;
        if (!o.paid) {
          o.paid = true;
          if (takeGoods(o.id)) this.sold(o.id, o.price, Hub.cardOf(from)?.name ?? 'somebody');
        }
        Hub.sendTo(from, { k: 'done', tx: o.tx });
        return;
      }
      case 'done': this.owed = this.owed.filter((x) => x.tx !== m.tx); return;
      default: return;
    }
  }

  /** Somebody is already in the middle of getting this. */
  promised(id: string): boolean { return Barter.holds(id) || !!this.auction?.holds(id) || this.offers.some((o) => o.id === id && !o.paid && o.until > Date.now()); }

  /** The regulars look over my stall. */
  private browse(t: number): void {
    const dt = Math.min(60_000, t - this.browsed);
    this.browsed = t;
    if (!Hub.active || myPlot() === null) return;
    for (const it of myListings()) {
      if (Math.random() >= dt / saleMs(it.price, worthOf(it.id, it)) || this.promised(it.id) || !takeGoods(it.id)) continue;
      this.sold(it.id, it.price, BOTS[Math.floor(Math.random() * BOTS.length)].name);
      return;
    }
  }

  /** Mine is gone: bank it, and say so. */
  sold(id: string, price: number, who: string): void {
    this.auction?.sold(id);
    PlayerData.addShards(price, true);
    unlist(id);
    noteSale(id, price, who);
    this.events?.note(`${who} bought your ${goodsName(id)} for ${price} shards`, true);
    this.events?.changed();
  }

  private tick(): void {
    const t = Date.now();
    this.browse(t);
    if (this.asking && t - this.asking.at > ASK_MS) {
      this.asking = null;
      this.events?.note('No answer. Nothing was spent.', false);
      this.events?.changed();
    }
    for (const o of this.owed) if (t - o.at > 2500) { o.at = t; o.tries++; Hub.sendTo(o.to, { k: 'paid', tx: o.tx, id: o.id }); }
    this.owed = this.owed.filter((o) => o.tries < 60);
  }
}

export const Trade = new HubTrade();
