import * as PlayerData from '../data/PlayerData';
import { botPack, botPurse, botTaste, getBot, HubBot, stockSlot } from './HubBots';
import { goodsKind, goodsName, goodsState, hasOnlyOne, ownsGoods, receiveGoods, takeGoods } from './HubGoods';
import { Hub } from './HubNet';
import { boughtFrom, markBought, noteEarned, shiftPurse, unlist } from './HubSave';
import { cleanListings, HubDirect, Listing, MAX_PRICE } from './HubTypes';
import { worthOf } from './HubWorth';

/**
 * Trading face to face: goods and shards from both sides, swapped at once. A regular answers on the spot. With another
 * player, whoever asked leads:
 *
 *   both: set (my side, numbered) … ok (to exactly these two numbers)
 *   lead: go → other: takes what it is given: done → lead: takes and gives: fin → other: gives
 *
 * `go` and `done` repeat until they are answered. As with a sale, a line that dies in the middle leaves something with
 * both and never with neither. Changing either side takes back both nods.
 */

export const MAX_GOODS = 4;
const ASK_MS = 25_000;
const AGAIN_MS = 2500;
const TRIES = 60;
/** After their side changes, how long before you can agree to it: nobody gets to swap something out under your click. */
export const LOOK_MS = 1500;

export interface Side { goods: Listing[]; shards: number; v: number; ok: boolean }
export interface Deal {
  id: string;
  who: string;
  bot: HubBot | null;
  lead: boolean;
  mine: Side;
  theirs: Side;
  /** When their side last changed. */
  changed: number;
  /** Bot only: its side is its own suggestion, and which one. Off once you ask for something yourself. */
  auto: boolean;
  pick: number;
  /** Agreed, and waiting on the line. */
  going: string | null;
}
interface TradeAsk { id: string; who: string; at: number }
interface Swap { tx: string; to: string; mine: Side; theirs: Side; at: number; tries: number; settled: boolean }

export interface BarterEvents { note(s: string, good: boolean): void; opened(): void; changed(): void; closed(): void; asked(): void }

const side = (): Side => ({ goods: [], shards: 0, v: 0, ok: false });
const empty = (s: Side): boolean => !s.goods.length && !s.shards;
export const sideWorth = (s: Side): number => s.goods.reduce((a, g) => a + worthOf(g.id, g), s.shards);
const listing = (id: string): Listing => { const s = goodsState(id); return { kind: goodsKind(id), id, price: 1, xp: s.xp, asc: s.asc }; };

class HubBarter {
  deal: Deal | null = null;
  incoming: TradeAsk[] = [];
  outgoing: TradeAsk | null = null;
  events: BarterEvents | null = null;
  /** On the auction block, so not to be traded away. */
  onBlock: (id: string) => boolean = () => false;
  /** Mine to lead: waiting for `done`. Kept after it, to answer a repeated one. */
  private led: Swap[] = [];
  /** Theirs to lead: I have what they gave, and owe my half until `fin`. */
  private owed: Swap[] = [];
  private paid = new Set<string>();

  constructor() {
    Hub.listeners.add({
      onDirect: (from, m) => this.hear(from, m),
      onGone: (uid) => {
        const n = this.incoming.length;
        this.incoming = this.incoming.filter((a) => a.who !== uid);
        if (this.outgoing?.who === uid) { this.outgoing = null; this.events?.note('They have left.', false); this.events?.asked(); } else if (n !== this.incoming.length) this.events?.asked();
        if (this.deal?.who === uid) this.close('They have left.');
      },
    });
    setInterval(() => this.tick(), 500);
  }

  /** On the table, or promised: the stall must not sell it meanwhile. */
  holds(id: string): boolean {
    return [this.deal?.mine, ...this.owed.map((s) => s.mine), ...this.led.filter((s) => !s.settled && s.tries < TRIES).map((s) => s.mine)].some((s) => s?.goods.some((g) => g.id === id));
  }

  // ── Sitting down ─────────────────────────────────────────────────────

  start(uid: string): void {
    if (this.deal || this.outgoing) return;
    const bot = getBot(uid);
    if (bot) { this.open(`${uid}-${Date.now().toString(36)}`, uid, true, bot); return; }
    this.outgoing = { id: `${Hub.uid}-${Date.now().toString(36)}`, who: uid, at: Date.now() };
    Hub.sendTo(uid, { k: 'tr-ask', id: this.outgoing.id });
    this.events?.asked();
  }

  answer(a: TradeAsk, yes: boolean): void {
    this.incoming = this.incoming.filter((x) => x !== a);
    if (yes && !this.deal) {
      Hub.sendTo(a.who, { k: 'tr-yes', id: a.id });
      if (this.outgoing) this.unask();
      this.open(a.id, a.who, false, null);
    } else Hub.sendTo(a.who, { k: 'tr-no', id: a.id, why: 'Not right now.' });
    this.events?.asked();
  }

  unask(): void {
    if (this.outgoing) Hub.sendTo(this.outgoing.who, { k: 'tr-end', id: this.outgoing.id });
    this.outgoing = null;
    this.events?.asked();
  }

  private open(id: string, who: string, lead: boolean, bot: HubBot | null): void {
    this.deal = { id, who, bot, lead, mine: side(), theirs: side(), changed: 0, auto: true, pick: 0, going: null };
    this.events?.opened();
  }

  /** Get up from the table. A trade already agreed still goes through. */
  cancel(): void {
    const d = this.deal;
    if (!d) return;
    if (!d.bot) Hub.sendTo(d.who, { k: 'tr-end', id: d.id });
    this.close();
  }

  private close(note?: string, good = false): void {
    this.deal = null;
    if (note) this.events?.note(note, good);
    this.events?.closed();
  }

  // ── What is on the table ─────────────────────────────────────────────

  toggleMine(id: string): void {
    const d = this.deal;
    if (!d || d.going) return;
    const had = d.mine.goods.some((g) => g.id === id);
    if (!had && (d.mine.goods.length >= MAX_GOODS || !ownsGoods(id) || this.onBlock(id))) return;
    d.mine.goods = had ? d.mine.goods.filter((g) => g.id !== id) : [...d.mine.goods, listing(id)];
    this.mineChanged(d);
  }

  setMyShards(n: number): void {
    const d = this.deal;
    if (!d || d.going) return;
    d.mine.shards = Math.max(0, Math.min(n, PlayerData.getShards(), MAX_PRICE));
    this.mineChanged(d);
  }

  private mineChanged(d: Deal): void {
    d.mine.v++;
    d.mine.ok = d.theirs.ok = false;
    if (d.bot) { if (d.auto) this.suggest(d); } else this.sendMine(d);
    this.events?.changed();
  }

  private sendMine(d: Deal): void { Hub.sendTo(d.who, { k: 'tr-set', id: d.id, v: d.mine.v, g: d.mine.goods, s: d.mine.shards }); }

  // ── The regulars ─────────────────────────────────────────────────────

  /** What this one has to trade and has not already parted with. */
  pack(d: Deal): Listing[] { const slot = stockSlot(Hub.now); return d.bot ? botPack(d.bot, Hub.now).filter((g) => !boughtFrom(slot, g.id)) : []; }
  private botWorth(b: HubBot, s: Side): number { return s.goods.reduce((a, g) => a + worthOf(g.id, g) * botTaste(b, g.id, Hub.now), s.shards); }

  /** Ask a regular for something of theirs. */
  toggleTheirs(id: string): void {
    const d = this.deal;
    if (!d?.bot) return;
    const had = d.theirs.goods.some((g) => g.id === id), it = this.pack(d).find((g) => g.id === id);
    if (!had && (!it || d.theirs.goods.length >= MAX_GOODS || (hasOnlyOne(id) && ownsGoods(id)))) return;
    // Asking for one thing in particular starts from that thing alone.
    if (d.auto && !had) d.theirs = side();
    d.auto = false;
    d.theirs.goods = had ? d.theirs.goods.filter((g) => g.id !== id) : [...d.theirs.goods, it!];
    this.events?.changed();
  }

  setTheirShards(n: number): void {
    const d = this.deal;
    if (!d?.bot) return;
    d.auto = false;
    d.theirs.shards = Math.max(0, Math.min(n, botPurse(d.bot, Hub.now)));
    this.events?.changed();
  }

  /** "What would you give me for that?" Each time asked, something else. */
  another(): void {
    const d = this.deal;
    if (!d?.bot) return;
    d.pick = d.auto ? d.pick + 1 : 0;
    d.auto = true;
    this.suggest(d);
    this.events?.changed();
  }

  /** Up to three of its things, made up to about what yours are worth with shards. */
  private suggest(d: Deal): void {
    const b = d.bot!;
    d.theirs = side();
    // Shards alone are not something to make an offer for: they buy whatever you point at.
    if (!d.mine.goods.length) return;
    const worth = this.botWorth(b, d.mine), want = worth * [0.98, 0.95, 1, 0.93, 0.97][d.pick % 5], purse = botPurse(b, Hub.now);
    const free = this.pack(d).filter((g) => !(hasOnlyOne(g.id) && ownsGoods(g.id)));
    const ways: { goods: Listing[]; shards: number; score: number }[] = [];
    const go = (from: number, goods: Listing[]): void => {
      const left = want - this.botWorth(b, { ...side(), goods });
      if (left < 0) return;
      const shards = Math.min(purse, Math.floor(left / 5) * 5);
      // Short of the mark is worst; mostly shards is dull.
      ways.push({ goods, shards, score: (left - shards) * 3 + shards * 0.5 });
      if (goods.length < 3) for (let i = from; i < free.length; i++) go(i + 1, [...goods, free[i]]);
    };
    go(0, []);
    ways.sort((x, y) => x.score - y.score);
    const near = ways.filter((w) => want - this.botWorth(b, { ...side(), ...w }) < worth * 0.12).slice(0, 6), from = near.length ? near : ways.slice(0, 1), w = from[d.pick % from.length];
    d.theirs.goods = w.goods;
    d.theirs.shards = w.shards;
  }

  /** What a regular says to the table as it stands. `lack`: the shards that would settle it. */
  verdict(): { ok: boolean; text: string; lack: number } {
    const d = this.deal;
    if (!d?.bot) return { ok: false, text: '', lack: 0 };
    if (empty(d.mine)) return { ok: false, text: empty(d.theirs) ? 'What are you offering?' : 'And what do I get for it?', lack: Math.ceil(this.botWorth(d.bot, d.theirs) / 10) * 10 };
    if (empty(d.theirs)) return { ok: false, text: 'What would you like for it?', lack: 0 };
    const give = this.botWorth(d.bot, d.theirs), get = this.botWorth(d.bot, d.mine), lack = Math.ceil((give - get) / 10) * 10;
    if (lack > 0) return { ok: false, text: `I would need about ${lack.toLocaleString('en-US')} shards more.`, lack };
    return { ok: true, text: d.auto && give < get * 0.85 ? 'That is all I have. Yours is worth more.' : get > give * 1.15 ? 'Gladly.' : 'That is fair. Deal?', lack: 0 };
  }

  // ── Agreeing ─────────────────────────────────────────────────────────

  /** Why I cannot agree to this, or null. */
  blocker(): string | null {
    const d = this.deal;
    if (!d) return 'GONE';
    if (d.going) return 'SHAKING HANDS…';
    if (empty(d.mine) && empty(d.theirs)) return 'NOTHING OFFERED YET';
    if (d.mine.goods.some((g) => !ownsGoods(g.id)) || PlayerData.getShards() < d.mine.shards) return 'YOU NO LONGER HAVE THAT';
    const twice = d.theirs.goods.find((g) => hasOnlyOne(g.id) && ownsGoods(g.id));
    if (twice) return `YOU OWN THE ${goodsName(twice.id).toUpperCase()}`;
    if (d.bot) return this.verdict().ok ? null : 'NO DEAL YET';
    if (d.mine.ok) return 'WAITING FOR THEM…';
    return Date.now() - d.changed < LOOK_MS ? 'THEY CHANGED IT…' : null;
  }

  accept(): void {
    const d = this.deal;
    if (!d || this.blocker()) return;
    if (d.bot) { this.shakeBot(d, d.bot); return; }
    d.mine.ok = true;
    Hub.sendTo(d.who, { k: 'tr-ok', id: d.id, a: d.mine.v, b: d.theirs.v });
    if (d.lead && d.theirs.ok) this.lead(d);
    this.events?.changed();
  }

  private shakeBot(d: Deal, b: HubBot): void {
    const slot = stockSlot(Hub.now), pack = this.pack(d);
    // Its things change on the clock, and the panel may have been open a while.
    if (d.theirs.goods.some((g) => !pack.some((p) => p.id === g.id)) || d.theirs.shards > botPurse(b, Hub.now)) { d.auto = true; this.suggest(d); this.events?.note(`${b.name} no longer has that.`, false); this.events?.changed(); return; }
    this.give(d.mine);
    this.take(d.theirs);
    this.bank(d.mine, d.theirs);
    for (const g of d.theirs.goods) markBought(slot, g.id);
    shiftPurse(b.id, Hub.now, d.mine.shards - d.theirs.shards);
    d.mine = side(); d.theirs = side(); d.auto = true; d.pick = 0;
    this.events?.note(`Traded with ${b.name}`, true);
    this.events?.changed();
  }

  private give(s: Side): void {
    for (const g of s.goods) if (takeGoods(g.id)) unlist(g.id);
    if (s.shards) PlayerData.spendShards(Math.min(s.shards, PlayerData.getShards()));
  }
  private take(s: Side): void {
    for (const g of s.goods) receiveGoods(g.id, { xp: g.xp, asc: g.asc });
    if (s.shards) PlayerData.addShards(s.shards, true);
  }

  /** Goods handed over for shards are a sale, less any shards that went the other way. */
  private bank(mine: Side, theirs: Side): void { if (mine.goods.length) noteEarned(theirs.shards - mine.shards); }

  private lead(d: Deal): void {
    const tx = `${d.id}:${d.mine.v}:${d.theirs.v}`;
    d.going = tx;
    this.led = [...this.led, { tx, to: d.who, mine: d.mine, theirs: d.theirs, at: 0, tries: 0, settled: false }].slice(-20);
    this.tick();
  }

  private hear(from: string, m: HubDirect): void {
    const d = this.deal && this.deal.who === from && !this.deal.bot ? this.deal : null;
    switch (m.k) {
      case 'tr-ask': {
        const id = String(m.id).slice(0, 40), out = this.outgoing;
        // We asked each other in the same breath: one of the two asks stands.
        if (out?.who === from && !this.deal && this.events) {
          if (Hub.uid < from) return;
          this.outgoing = null;
          this.answer({ id, who: from, at: 0 }, true);
          return;
        }
        if (!this.events || this.deal || Hub.muted.has(from)) { Hub.sendTo(from, { k: 'tr-no', id, why: 'They are busy.' }); return; }
        this.incoming = [...this.incoming.filter((a) => a.who !== from), { id, who: from, at: Date.now() }].slice(-3);
        this.events.asked();
        return;
      }
      case 'tr-yes':
        if (this.outgoing?.id !== m.id || this.outgoing.who !== from || this.deal || !this.events) { Hub.sendTo(from, { k: 'tr-end', id: m.id }); return; }
        this.outgoing = null;
        this.events.asked();
        this.open(m.id, from, true, null);
        return;
      case 'tr-no':
        if (this.outgoing?.id !== m.id || this.outgoing.who !== from) return;
        this.outgoing = null;
        this.events?.note(typeof m.why === 'string' ? m.why.slice(0, 40) : 'They said no.', false);
        this.events?.asked();
        return;
      case 'tr-end':
        this.incoming = this.incoming.filter((a) => a.id !== m.id || a.who !== from);
        this.events?.asked();
        if (d?.id === m.id) this.close(d.going ? undefined : 'They left the table.');
        return;
      case 'tr-set': {
        if (d?.id !== m.id || typeof m.v !== 'number' || m.v < d.theirs.v) return;
        const s = typeof m.s === 'number' && Number.isFinite(m.s) ? Math.floor(Math.min(MAX_PRICE, Math.max(0, m.s))) : 0;
        d.theirs = { goods: cleanListings(m.g).slice(0, MAX_GOODS), shards: s, v: m.v, ok: false };
        d.mine.ok = false;
        d.changed = Date.now();
        this.events?.changed();
        return;
      }
      case 'tr-ok':
        if (d?.id !== m.id || m.a !== d.theirs.v || m.b !== d.mine.v) return;
        d.theirs.ok = true;
        if (d.lead && d.mine.ok && !d.going) this.lead(d);
        this.events?.changed();
        return;
      case 'tr-go': {
        const tx = String(m.tx).slice(0, 80);
        if (this.paid.has(tx) || this.owed.some((o) => o.tx === tx && o.to === from)) { Hub.sendTo(from, { k: 'tr-done', tx }); return; }
        if (!d || d.lead || d.id !== m.id || !d.mine.ok || m.a !== d.theirs.v || m.b !== d.mine.v || d.theirs.goods.some((g) => hasOnlyOne(g.id) && ownsGoods(g.id))) { Hub.sendTo(from, { k: 'tr-void', tx }); return; }
        this.take(d.theirs);
        this.bank(d.mine, d.theirs);
        this.owed.push({ tx, to: from, mine: d.mine, theirs: d.theirs, at: 0, tries: 0, settled: false });
        this.close(`Traded with ${Hub.cardOf(from)?.name ?? 'them'}`, true);
        this.tick();
        return;
      }
      case 'tr-void': {
        const s = this.led.find((x) => x.tx === m.tx && x.to === from);
        if (!s || s.settled) return;
        this.led = this.led.filter((x) => x !== s);
        if (d?.going === s.tx) { d.going = null; d.mine.ok = d.theirs.ok = false; this.sendMine(d); this.events?.changed(); }
        return;
      }
      case 'tr-done': {
        const s = this.led.find((x) => x.tx === m.tx && x.to === from);
        if (!s) return;
        if (!s.settled) {
          s.settled = true;
          this.give(s.mine);
          this.take(s.theirs);
          this.bank(s.mine, s.theirs);
          const note = `Traded with ${Hub.cardOf(from)?.name ?? 'them'}`;
          if (this.deal?.going === s.tx) this.close(note, true); else { this.events?.note(note, true); this.events?.changed(); }
        }
        Hub.sendTo(from, { k: 'tr-fin', tx: s.tx });
        return;
      }
      case 'tr-fin': {
        const s = this.owed.find((x) => x.tx === m.tx && x.to === from);
        if (!s) return;
        this.owed = this.owed.filter((x) => x !== s);
        this.paid.add(s.tx);
        this.give(s.mine);
        this.events?.changed();
        return;
      }
      default: return;
    }
  }

  private tick(): void {
    const t = Date.now(), n = this.incoming.length;
    if (this.outgoing && t - this.outgoing.at > ASK_MS) { this.outgoing = null; this.events?.note('No answer.', false); this.events?.asked(); }
    this.incoming = this.incoming.filter((a) => t - a.at < ASK_MS);
    if (n !== this.incoming.length) this.events?.asked();
    for (const s of this.led) {
      if (s.settled || s.tries >= TRIES || t - s.at < AGAIN_MS) continue;
      const [a, b] = [s.mine.v, s.theirs.v];
      s.at = t; s.tries++;
      Hub.sendTo(s.to, { k: 'tr-go', tx: s.tx, id: s.tx.split(':')[0], a, b });
    }
    for (const s of this.owed) if (t - s.at >= AGAIN_MS) { s.at = t; s.tries++; Hub.sendTo(s.to, { k: 'tr-done', tx: s.tx }); }
    this.owed = this.owed.filter((s) => s.tries < TRIES);
  }
}

export const Barter = new HubBarter();
