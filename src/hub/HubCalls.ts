import * as PlayerData from '../data/PlayerData';
import type { IconName } from '../ui';
import { Auction } from './HubAuction';
import { Barter } from './HubBarter';
import { botPack, botPurse, BOTS, getBot, HubBot, stockSlot } from './HubBots';
import { allOwned, goodsKind, goodsName, goodsState, noRoomFor, ownsGoods, receiveGoods, takeGoods } from './HubGoods';
import { crowdOf } from './HubLots';
import { myPlot } from './HubMe';
import { Hub } from './HubNet';
import { boughtFrom, markBought, myListings, shiftPurse } from './HubSave';
import { Trade } from './HubTrade';
import type { Listing } from './HubTypes';
import { worthOf } from './HubWorth';
import { isVoidEl, VOID_ELS, VoidEl } from '../voidboss/VoidTypes';
import { VOID_PADS } from './HubMap';

/**
 * Callouts: say what you are up to, and a few of the regulars walk over about it. What is said goes out as chat, so every
 * machine sends some of them to whoever called; only the caller's own can be dealt with, and what they want is worked out there.
 */

export type CallId = 'mine' | 'sell' | 'buy' | 'trade' | 'fight' | 'bid' | 'void' | 'ball';
export const CALLS: readonly { id: CallId; say: string; what: string; icon: IconName; color: number }[] = [
  { id: 'mine', say: "I'm mining!", what: 'They come down the mine with you.', icon: 'rock', color: 0xc77dff },
  { id: 'sell', say: "I'm selling!", what: 'They make offers for your things.', icon: 'shard', color: 0xffc44d },
  { id: 'buy', say: "I'm buying!", what: 'They bring things to sell you.', icon: 'cart', color: 0x7ecb52 },
  { id: 'trade', say: "I'm trading!", what: 'They come with a swap in mind.', icon: 'scales', color: 0x2ee6c0 },
  { id: 'fight', say: "I'm fighting!", what: 'They come to challenge you.', icon: 'sword', color: 0xe8483c },
  { id: 'bid', say: "I'm auctioning!", what: 'More bidders for your lot.', icon: 'coin', color: 0xf08a3c },
  { id: 'void', say: 'To the shrine!', what: 'They take the empty platforms.', icon: 'skull', color: 0xa94dff },
  { id: 'ball', say: 'I want a match!', what: 'They come to the pitch and join in.', icon: 'target', color: 0x62b556 },
];

const letters = (s: string): string => s.toLowerCase().replace(/[^a-z]/g, '');
/** The callout in something said, however it was typed. */
export const callIn = (s: string): CallId | null => CALLS.find((c) => letters(c.say) === letters(s))?.id ?? null;

/** What one of them has come to say. `price` moves as you haggle; `last` is as far as they go. */
export interface Ask { kind: 'sell' | 'buy'; it: Listing; price: number; last: number; /** Times they have said that is as far as they go. */ firm: number }
export interface Visit {
  bot: HubBot;
  /** Who called. */
  who: string;
  call: CallId;
  /** Which side of the caller they stand on. */
  spot: number;
  /** `with`: going down the mine with you. */
  state: 'coming' | 'here' | 'with';
  /** Hub time of the last change of state. */
  at: number;
  ask: Ask | null;
  /** Called to the shrine: the platform they take, and what they come as. */
  el?: VoidEl;
}

const COME_MS = 25_000, STAY_MS = 45_000, WITH_MS = 240_000, AGAIN_MS = 20_000, PAD_MS = 180_000;
const five = (n: number): number => Math.max(5, Math.round(n / 5) * 5);
const some = <X>(a: readonly X[]): X | undefined => a[Math.floor(Math.random() * a.length)];

class HubCalls {
  visits: Visit[] = [];
  /** Going down the mine with me. */
  party: string[] = [];
  /** Say something over a bot's head. */
  speak: ((bot: string, s: string) => void) | null = null;
  private again = 0;

  /** Seconds before anybody would come again. */
  get rest(): number { return Math.max(0, Math.ceil((this.again - Date.now()) / 1000)); }

  /** Back on the Hub's ground: whoever came along has gone their way. */
  reset(): void { this.visits = []; this.party = []; }

  blocker(id: CallId): string | null {
    if (id === 'bid') return !Auction.isMine || !Auction.live ? 'Put something up first' : Auction.lot!.hot ? 'They are here already' : null;
    if (id === 'sell' && !this.mine().length) return 'You have nothing to sell';
    if (id === 'void' && !isVoidEl(Hub.cardOf(Hub.uid)?.element ?? '')) return 'Play as Subterfuge, Wood, Earth or Electricity';
    return this.rest ? `Ready in ${this.rest}s` : null;
  }

  /** Mine was said. False if nobody was free to come. */
  call(id: CallId): boolean {
    if (this.blocker(id)) return true;
    if (id === 'bid') { Hub.heat(Auction.lot!.id); return true; }
    this.again = Date.now() + AGAIN_MS;
    // A new errand sends the last lot home, but not those already going down with me.
    this.visits = this.visits.filter((v) => v.who !== Hub.uid || v.state === 'with');
    return this.send(Hub.uid, id);
  }

  /** Somebody else's was heard. */
  heard(uid: string, id: CallId): void {
    if (id === 'bid' || this.visits.some((v) => v.who === uid)) return;
    this.send(uid, id);
  }

  private send(who: string, call: CallId): boolean {
    const lot = Hub.lot, busy = new Set([...this.visits.map((v) => v.bot.id), ...(lot && !lot.end ? [lot.by, ...crowdOf(lot).map((b) => b.id)] : [])]);
    const free = BOTS.filter((b) => b.job === 'regular' && !busy.has(b.id)).sort(() => Math.random() - 0.5), used = new Set<string>();
    let n = 2 + Math.floor(Math.random() * 2), spot = 0;
    if (call === 'ball') {
      // The same five for everybody, so whoever keeps the lobby sits down the ones who are walking there.
      free.sort((a, b) => (a.id < b.id ? -1 : 1)).slice(0, 5).forEach((bot, i) => this.visits.push({ bot, who, call, spot: i, state: 'coming', at: Hub.now, ask: null }));
      return free.length > 0;
    }
    if (call === 'void') {
      // Everybody works out the same bots for the same platforms, so all of a party see it filled.
      const mine = Hub.cardOf(who)?.element, stood = (el: VoidEl, i: number): boolean => [...Hub.others.values()].some((o) => o.uid !== who && o.pos.z === 'hub' && o.card.element === el && Math.hypot(o.pos.x - VOID_PADS[i].x, o.pos.y - VOID_PADS[i].y) < 60) || this.visits.some((v) => v.el === el);
      const want = VOID_ELS.filter((el, i) => el !== mine && !stood(el, i));
      free.sort((a, b) => (a.id < b.id ? -1 : 1));
      want.forEach((el, i) => { if (free[i]) this.visits.push({ bot: free[i], who, call, spot: i, state: 'coming', at: Hub.now, ask: null, el }); });
      return want.length === 0 || free.length > 0;
    }
    for (const bot of free) {
      if (!n) break;
      const ask = who === Hub.uid ? this.think(bot, call, used) : null;
      if (who === Hub.uid && !ask && (call === 'sell' || call === 'buy' || call === 'trade')) continue;
      if (ask) used.add(ask.it.id);
      this.visits.push({ bot, who, call, spot: spot++, state: 'coming', at: Hub.now, ask });
      n--;
    }
    return spot > 0;
  }

  // ── What they want ───────────────────────────────────────────────────

  /** What of mine they would ask after: what is on my open stall first, else anything. */
  private mine(): Listing[] {
    const out = myPlot() === null ? [] : myListings(), ids = out.length ? out.map((l) => l.id) : allOwned();
    return ids.filter((id) => !Trade.promised(id)).map((id) => { const s = goodsState(id); return { kind: goodsKind(id), id, price: out.find((l) => l.id === id)?.price ?? 0, xp: s.xp, asc: s.asc }; });
  }

  private packOf(b: HubBot): Listing[] { const slot = stockSlot(Hub.now); return botPack(b, Hub.now).filter((g) => !boughtFrom(slot, g.id) && !noRoomFor(g.id)); }

  private think(b: HubBot, call: CallId, used: Set<string>): Ask | null {
    if (call === 'sell') {
      const purse = botPurse(b, Hub.now), it = some(this.mine().filter((g) => !used.has(g.id) && worthOf(g.id, g) * 0.8 <= purse));
      if (!it) return null;
      const worth = worthOf(it.id, it), last = Math.min(purse, five(worth * (0.9 + Math.random() * 0.25))), first = Math.min(last, five(worth * (0.72 + Math.random() * 0.25)));
      // A stall's price is there to be read: nobody offers over it, and a fair one is often just paid.
      const tag = it.price || Infinity;
      return { kind: 'sell', it, price: Math.min(tag, tag <= last && Math.random() < 0.6 ? tag : first), last: Math.min(tag, last), firm: 0 };
    }
    if (call !== 'buy' && call !== 'trade') return null;
    const it = some(this.packOf(b).filter((g) => !used.has(g.id)));
    if (!it) return null;
    return { kind: 'buy', it, price: it.price, last: Math.min(it.price, five(worthOf(it.id, it) * (0.8 + Math.random() * 0.2))), firm: 0 };
  }

  /** What they say as they arrive. */
  opener(v: Visit): string {
    const a = v.ask, p = a?.price.toLocaleString('en-US');
    if (v.call === 'mine') return 'Room for one more down there?';
    if (v.call === 'void') return 'Ready.';
    if (v.call === 'ball') return 'Which side am I on?';
    if (v.call === 'fight') return 'I will take you on.';
    if (!a) return 'What have you got?';
    return a.kind === 'sell' ? `${p} for your ${goodsName(a.it.id)}?` : v.call === 'trade' ? `Swap you for my ${goodsName(a.it.id)}?` : `${goodsName(a.it.id)}, ${p}.`;
  }

  visitOf(bot: string): Visit | undefined { return this.visits.find((v) => v.bot.id === bot); }
  /** One of them, here to see me. */
  waiting(bot: string): Visit | null { const v = this.visitOf(bot); return v && v.who === Hub.uid && v.call !== 'void' && v.call !== 'ball' && v.state === 'here' ? v : null; }

  // ── Dealing with them ────────────────────────────────────────────────

  /** Why their offer cannot be taken, or null. */
  dealBlocker(a: Ask): string | null {
    if (a.kind === 'sell') return !ownsGoods(a.it.id) ? 'YOU NO LONGER HAVE THAT' : Trade.promised(a.it.id) ? 'PROMISED TO SOMEBODY' : null;
    const full = noRoomFor(a.it.id);
    return full ? (full === 'OWNED' ? 'YOU OWN THIS' : full) : boughtFrom(stockSlot(Hub.now), a.it.id) ? 'IT HAS GONE' : PlayerData.getShards() < a.price ? 'NOT ENOUGH SHARDS' : null;
  }

  take(v: Visit): void {
    const a = v.ask;
    if (!a || this.dealBlocker(a)) return;
    if (a.kind === 'sell') {
      if (!takeGoods(a.it.id)) return;
      shiftPurse(v.bot.id, Hub.now, -a.price);
      Trade.sold(a.it.id, a.price, v.bot.name);
    } else {
      if (!PlayerData.spendShards(a.price)) return;
      receiveGoods(a.it.id, { xp: a.it.xp, asc: a.it.asc });
      markBought(stockSlot(Hub.now), a.it.id);
      shiftPurse(v.bot.id, Hub.now, a.price);
      Trade.events?.note(`Bought the ${goodsName(a.it.id)} from ${v.bot.name}`, true);
      Trade.events?.changed();
    }
    this.leave(v, 'Pleasure.');
  }

  /** Ask for a better price. They come a good part of the way to their last word, then stop; push past that and they may go. */
  haggle(v: Visit): 'moved' | 'firm' | 'gone' {
    const a = v.ask!, gap = a.last - a.price;
    v.at = Hub.now;
    if (Math.abs(gap) >= 5) { a.price = Math.abs(gap) <= 15 ? a.last : five(a.price + gap * (0.45 + Math.random() * 0.4)); return 'moved'; }
    if (!a.firm++ || Math.random() < 0.5) return 'firm';
    this.leave(v, 'Then no.');
    return 'gone';
  }

  /** Sit down with them, what they came about already on the table. */
  swap(v: Visit): void {
    const a = v.ask;
    this.leave(v);
    Barter.start(v.bot.id);
    if (a && Barter.deal?.bot?.id === v.bot.id) { if (a.kind === 'sell') Barter.toggleMine(a.it.id); else Barter.toggleTheirs(a.it.id); }
  }

  bring(v: Visit): void {
    v.state = 'with';
    v.at = Hub.now;
    this.party = [...this.party.filter((id) => id !== v.bot.id), v.bot.id];
    this.speak?.(v.bot.id, 'Lead on.');
  }

  leave(v: Visit, words?: string): void {
    this.visits = this.visits.filter((x) => x !== v);
    this.party = this.party.filter((id) => id !== v.bot.id);
    if (words) this.speak?.(v.bot.id, words);
  }

  arrived(v: Visit): void {
    if (v.state !== 'coming') return;
    v.state = 'here';
    v.at = Hub.now;
    this.speak?.(v.bot.id, v.who === Hub.uid ? this.opener(v) : v.call === 'mine' ? 'Room for one more?' : v.call === 'void' ? 'Ready.' : v.call === 'ball' ? 'Which side am I on?' : 'What have you got?');
  }

  /** Time runs out on them. `open`: the one being talked to, who waits. */
  tick(now: number, there: (uid: string) => boolean, open: string | null): void {
    for (const v of [...this.visits]) {
      if (v.bot.id === open) { v.at = now; continue; }
      const age = now - v.at, most = { coming: COME_MS, here: v.call === 'void' || v.call === 'ball' ? PAD_MS : STAY_MS, with: WITH_MS }[v.state];
      if (!there(v.who) || !getBot(v.bot.id)) this.leave(v);
      // Never got through to where you are, or you moved on.
      else if (age > most || age < -5000) this.leave(v, v.state === 'coming' ? undefined : 'Another time.');
    }
  }
}

export const Calls = new HubCalls();
