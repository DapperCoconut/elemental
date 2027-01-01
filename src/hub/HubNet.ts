import Peer, { DataConnection } from 'peerjs';
import { isCheatMode } from '../data/Cheats';
import { NET_PROTOCOL_VERSION } from '../network/NetworkManager';
import { CHAT_MAX, cleanText } from './ChatFilter';
import { BOT_DPS, BOTS, botCard, botPos } from './HubBots';
import { cleanGems, digGem, freshGems, growGems, MAX_BLOW } from './HubMine';
import { botLot, heatLot, lotGap, newLot, placeBid, runLot } from './HubLots';
import { cleanCard, cleanListings, cleanLot, cleanPos, FromHost, GemState, HubCard, HubDirect, HubPos, Listing, Lot, ToHost } from './HubTypes';

/**
 * The Hub's own connection, separate from `Net` so that a duel or a co-op room can come and go without leaving it.
 *
 * There is no server, only PeerJS's broker, so a Hub is a room with a name everybody knows: `…-1`, `…-2`, and so on.
 * Whoever arrives first claims the name and hosts; later arrivals find them there. When the host leaves, whoever has
 * been there longest claims the name again and the rest follow, bringing the mine as they last saw it.
 *
 * You are always *in* a Hub: until a room is found (or with no internet at all) you host an empty one privately, bots
 * and all, and are moved across when there is somebody to join. Cheat profiles meet only each other.
 */

const HUB_VERSION = 10;
const HUBS = 4;
export const HUB_MAX = 16;
const SEND_MS = 110;
const STALE_MS = 12_000;
const JOIN_MS = 8000;

export type HubStatus = 'looking' | 'open' | 'joined' | 'alone';
export interface HubPlayer { uid: string; card: HubCard; pos: HubPos; /** Local time last heard from. */ at: number }

export interface HubListener {
  onSay?(uid: string, s: string): void;
  onDirect?(from: string, m: HubDirect): void;
  onGone?(uid: string): void;
  onStatus?(): void;
  /** A gem broke. `paid` = you are owed for it. */
  onBroke?(gem: number, paid: boolean, miners: number, mimic: boolean): void;
  /** Something changed on the auction block. */
  onLot?(lot: Lot | null): void;
}

type JoinResult = 'ok' | 'none' | 'no' | 'offline';
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const newUid = (): string => Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => (b % 36).toString(36)).join('');

class HubSession {
  /** Who I am, this visit. Not tied to the room, so it outlives a change of host. */
  uid = newUid();
  status: HubStatus = 'looking';
  room = 0;
  gems: GemState[] = freshGems();
  /** On the auction block. */
  lot: Lot | null = null;
  readonly others = new Map<string, HubPlayer>();
  readonly muted = new Set<string>();
  readonly listeners = new Set<HubListener>();

  private on = false;
  /** Bumped whenever the connection starts over; anything older gives up. */
  private gen = 0;
  private peer: Peer | null = null;
  private host: DataConnection | null = null;
  private guests = new Map<DataConnection, { uid: string; at: number }>();
  private card: HubCard | null = null;
  private pos: HubPos = { z: 'hub', x: 0, y: 0, f: 0, m: false };
  private ahead = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private sentAt = 0;
  private gemsAt = 0;
  private tickAt = 0;
  private peekAt = 0;
  private heardAt = 0;
  private dug = new Map<number, number>();
  /** Keeper only: when each gem was last hit. */
  private struck = new Map<number, number>();
  /** Keeper only: when a regular next puts something up. */
  private lotAt = 0;

  get active(): boolean { return this.on; }
  /** This machine keeps the room (or has none and keeps its own). */
  get isHost(): boolean { return !this.host; }
  /** Everyone's clock, which the bots live by. */
  get now(): number { return Date.now() + this.ahead; }
  get count(): number { return this.others.size + 1; }

  // ── Coming and going ─────────────────────────────────────────────────

  enter(card: HubCard, pos: HubPos): void {
    this.card = card;
    this.pos = pos;
    if (this.on) { this.setCard(card); return; }
    this.on = true;
    this.uid = newUid();
    this.gems = freshGems();
    this.lot = null;
    this.lotAt = 0;
    this.struck.clear();
    this.muted.clear();
    this.tickAt = Date.now();
    this.timer = setInterval(() => this.tick(), 100);
    window.addEventListener('pagehide', this.leaving);
    void this.look(1, ++this.gen);
  }

  leave(): void {
    if (!this.on) return;
    this.on = false;
    this.drop();
    this.others.clear();
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    window.removeEventListener('pagehide', this.leaving);
  }

  private leaving = (): void => this.leave();

  private drop(): void {
    this.gen++;
    const { peer, host } = this;
    const guests = [...this.guests.keys()];
    this.peer = null;
    this.host = null;
    this.guests.clear();
    this.ahead = 0;
    this.lotAt = 0;
    this.room = 0;
    try { host?.close(); for (const c of guests) c.close(); peer?.destroy(); } catch { /* gone already */ }
  }

  private setStatus(s: HubStatus, room = this.room): void {
    this.status = s;
    this.room = room;
    for (const l of [...this.listeners]) l.onStatus?.();
  }

  private forget(uid: string): void {
    if (this.others.delete(uid)) for (const l of [...this.listeners]) l.onGone?.(uid);
  }

  // ── Finding a room ───────────────────────────────────────────────────

  private name(n: number): string { return `elemental-hub-${HUB_VERSION}-${NET_PROTOCOL_VERSION}-${isCheatMode() ? 'c' : 'n'}-${n}`; }

  /** Try each known room in turn: join it, or claim it if nobody has. */
  private async look(from: number, gen: number): Promise<void> {
    if (gen !== this.gen) return;
    this.setStatus('looking');
    for (let n = from; n <= HUBS; n++) {
      for (let tries = 0; tries < 2; tries++) {
        const r = await this.join(n, gen);
        if (gen !== this.gen || r === 'ok') return;
        if (r === 'offline') { n = HUBS; break; }
        if (r === 'no') break;
        const c = await this.claim(n, gen);
        if (gen !== this.gen || c === 'ok') return;
        // Somebody claimed it a moment before we did: they are the ones to join.
        await wait(900);
      }
    }
    if (gen !== this.gen) return;
    this.setStatus('alone', 0);
    await wait(20_000);
    void this.look(1, gen);
  }

  private join(n: number, gen: number): Promise<JoinResult> {
    return new Promise((resolve) => {
      const peer = new Peer();
      let settled = false, opened = false;
      const finish = (r: JoinResult): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (r !== 'ok') try { peer.destroy(); } catch { /* never opened */ }
        resolve(r);
      };
      const timer = setTimeout(() => finish(opened ? 'no' : 'offline'), JOIN_MS);
      peer.on('error', (e) => {
        if (settled) return;
        finish((e as { type?: string }).type === 'peer-unavailable' ? 'none' : opened ? 'no' : 'offline');
      });
      peer.on('open', () => {
        opened = true;
        if (gen !== this.gen) { finish('no'); return; }
        const conn = peer.connect(this.name(n), { reliable: true, serialization: 'json' });
        conn.on('open', () => this.raw(conn, { k: 'hi', uid: this.uid, card: this.card!, pos: this.pos }));
        conn.on('data', (d) => {
          const m = d as FromHost;
          if (!m || typeof m.k !== 'string') return;
          if (this.host === conn) { this.fromHost(m); return; }
          if (settled) return;
          if (m.k === 'full') finish('no');
          else if (m.k === 'welcome') {
            if (gen !== this.gen) { finish('no'); return; }
            this.peer = peer;
            this.host = conn;
            finish('ok');
            this.fromHost(m);
            this.setStatus('joined', n);
          }
        });
        const lost = (): void => {
          if (!settled) { finish('no'); return; }
          if (this.host === conn) this.hostGone();
        };
        conn.on('close', lost);
        conn.on('error', lost);
      });
    });
  }

  /** The host has left. Those who have been here longest try for the room first, so the rest find them in it. */
  private hostGone(): void {
    const n = this.room;
    const rank = [...this.others.keys(), this.uid].sort().indexOf(this.uid);
    this.drop();
    const gen = this.gen;
    if (!this.on) return;
    this.setStatus('looking');
    for (const o of this.others.values()) o.at = Date.now();
    void wait(300 + rank * 700).then(() => this.look(n || 1, gen));
  }

  private claim(n: number, gen: number): Promise<'ok' | 'taken'> {
    return new Promise((resolve) => {
      const peer = new Peer(this.name(n));
      let settled = false;
      const finish = (r: 'ok' | 'taken'): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (r !== 'ok') try { peer.destroy(); } catch { /* never opened */ }
        resolve(r);
      };
      const timer = setTimeout(() => finish('taken'), JOIN_MS);
      peer.on('open', () => {
        if (settled) return;
        if (gen !== this.gen) { finish('taken'); return; }
        this.peer = peer;
        this.peekAt = Date.now() + 25_000 + Math.random() * 15_000;
        finish('ok');
        this.setStatus('open', n);
      });
      peer.on('connection', (c) => this.admit(c, peer));
      peer.on('error', () => finish('taken'));
      // The broker hung up. Links already made keep working; take the name back so newcomers can still find us.
      peer.on('disconnected', () => { if (this.peer === peer && !peer.destroyed) setTimeout(() => { if (this.peer === peer && !peer.destroyed) peer.reconnect(); }, 1500); });
    });
  }

  /** Alone in a room, look in on the others now and then: two half-empty Hubs should be one. */
  private peek(): void {
    const { peer, room, gen } = this;
    if (!peer) return;
    for (let n = 1; n <= HUBS; n++) {
      if (n === room) continue;
      const conn = peer.connect(this.name(n), { reliable: true, serialization: 'json' });
      if (!conn) return;
      const shut = setTimeout(() => conn.close(), 7000);
      conn.on('open', () => this.raw(conn, { k: 'peek' }));
      conn.on('data', (d) => {
        const m = d as FromHost;
        if (m?.k !== 'peeked') return;
        clearTimeout(shut);
        conn.close();
        if (gen !== this.gen || this.guests.size || m.count >= HUB_MAX || (m.count < 2 && n > room)) return;
        this.drop();
        void this.look(n, this.gen);
      });
    }
  }

  // ── Host ─────────────────────────────────────────────────────────────

  private admit(conn: DataConnection, peer: Peer): void {
    conn.on('data', (d) => {
      const m = d as ToHost;
      if (this.peer !== peer || !m || typeof m.k !== 'string') return;
      const g = this.guests.get(conn);
      if (!g) {
        if (m.k === 'peek') { this.raw(conn, { k: 'peeked', n: this.room, count: this.count }); return; }
        if (m.k !== 'hi') return;
        const uid = typeof m.uid === 'string' ? m.uid.slice(0, 16) : '';
        if (this.guests.size >= HUB_MAX - 1 || !uid || uid === this.uid || uid.startsWith('bot-') || [...this.guests.values()].some((x) => x.uid === uid)) {
          this.raw(conn, { k: 'full' });
          setTimeout(() => conn.close(), 400);
          return;
        }
        const card = cleanCard(m.card), pos = cleanPos(m.pos);
        this.guests.set(conn, { uid, at: Date.now() });
        this.others.set(uid, { uid, card, pos, at: Date.now() });
        this.raw(conn, {
          k: 'welcome', now: this.now, gems: this.gems, lot: this.lot,
          all: [{ uid: this.uid, card: this.card!, pos: this.pos }, ...[...this.others.values()].filter((o) => o.uid !== uid).map(({ uid: u, card: c, pos: p }) => ({ uid: u, card: c, pos: p }))],
        });
        this.tell({ k: 'card', uid, card }, uid);
        this.setStatus('open');
        return;
      }
      g.at = Date.now();
      this.fromGuest(g.uid, m);
      // A hidden tab's timers all but stop; the messages coming in do not, so they keep the room moving.
      this.tick();
    });
    const gone = (): void => {
      const g = this.guests.get(conn);
      if (!g) return;
      this.guests.delete(conn);
      this.forget(g.uid);
      this.tell({ k: 'bye', uid: g.uid });
      this.setStatus(this.status);
    };
    conn.on('close', gone);
    conn.on('error', gone);
  }

  private fromGuest(uid: string, m: ToHost): void {
    const o = this.others.get(uid);
    if (!o) return;
    o.at = Date.now();
    switch (m.k) {
      case 'p': o.pos = cleanPos(m.pos); return;
      case 'card': o.card = cleanCard(m.card); this.tell({ k: 'card', uid, card: o.card }, uid); return;
      case 'say': { const s = this.words(m.s); if (s) { this.tell({ k: 'say', uid, s }, uid); this.heard(uid, s); } return; }
      case 'dig': if (typeof m.a === 'number' && Number.isInteger(m.g)) this.work(m.g, uid, m.a); return;
      case 'lot': { const it = cleanListings([m.it])[0]; if (it) this.offerLot(uid, o.card.name, it); return; }
      case 'bid': if (typeof m.p === 'number' && Number.isFinite(m.p) && o.card.shards >= m.p) this.takeBid(uid, o.card.name, m.id, Math.floor(m.p)); return;
      case 'heat': if (this.lot?.id === m.id && this.lot.by === uid && heatLot(this.lot, this.now)) this.lotChanged(); return;
      case 'to':
        if (!m.m || typeof m.m.k !== 'string') return;
        if (m.to === this.uid) this.direct(uid, m.m);
        else for (const [c, g] of this.guests) if (g.uid === m.to) this.raw(c, { k: 'from', from: uid, m: m.m });
        return;
      default: return;
    }
  }

  private tell(m: FromHost, except?: string): void { for (const [c, g] of this.guests) if (g.uid !== except) this.raw(c, m); }

  private work(i: number, who: string, amount: number): void {
    const pay = digGem(this.gems, i, who, amount, this.now), mimic = !!this.gems[i]?.m;
    this.struck.set(i, this.now);
    if (!pay) return;
    this.struck.delete(i);
    this.gemsAt = 0;
    this.tell({ k: 'broke', g: i, pay, ...(mimic ? { m: 1 as const } : {}) });
    this.broke(i, pay, mimic);
  }

  private offerLot(uid: string, name: string, it: Listing): void {
    if (this.lot) return;
    this.lot = newLot(uid, name, it, this.now);
    this.lotChanged();
  }
  private takeBid(uid: string, name: string, id: string, p: number): void {
    if (this.lot?.id === id && placeBid(this.lot, uid, name, p, this.now)) this.lotChanged();
  }
  private lotChanged(): void {
    this.tell({ k: 'lot', lot: this.lot });
    this.lotNews();
  }
  private lotNews(): void { for (const l of [...this.listeners]) l.onLot?.(this.lot); }

  private runBlock(now: number): void {
    if (!this.lotAt) this.lotAt = now + lotGap(true);
    if (this.lot) {
      const r = runLot(this.lot, now, (uid) => uid === this.uid || this.others.has(uid));
      if (r === 'same') return;
      if (r === 'over') { this.lot = null; this.lotAt = now + lotGap(false); }
      this.lotChanged();
    } else if (now >= this.lotAt) { this.lot = botLot(now); this.lotChanged(); }
  }

  // ── Guest ────────────────────────────────────────────────────────────

  private fromHost(m: FromHost): void {
    this.heardAt = Date.now();
    switch (m.k) {
      case 'welcome':
        this.clock(m.now, true);
        for (const uid of [...this.others.keys()]) if (!m.all.some((o) => o.uid === uid)) this.forget(uid);
        for (const o of m.all.slice(0, HUB_MAX)) if (o.uid !== this.uid) this.others.set(String(o.uid).slice(0, 16), { uid: o.uid, card: cleanCard(o.card), pos: cleanPos(o.pos), at: Date.now() });
        this.gems = cleanGems(m.gems);
        this.lot = cleanLot(m.lot);
        this.lotNews();
        return;
      case 'lot': this.lot = cleanLot(m.lot); this.lotNews(); return;
      case 'all':
        this.clock(m.now);
        for (const [uid, pos] of m.p) { const o = this.others.get(uid); if (o) { o.pos = cleanPos(pos); o.at = Date.now(); } }
        if (m.gems) this.gems = cleanGems(m.gems);
        return;
      case 'card': {
        if (m.uid === this.uid) return;
        const o = this.others.get(m.uid), card = cleanCard(m.card);
        if (o) o.card = card;
        else if (this.others.size < HUB_MAX) this.others.set(m.uid, { uid: m.uid, card, pos: { z: 'hub', x: -100, y: -100, f: 0, m: false }, at: Date.now() });
        this.setStatus(this.status);
        return;
      }
      case 'bye': this.forget(m.uid); this.setStatus(this.status); return;
      case 'say': { const s = this.words(m.s); if (s) this.heard(m.uid, s); return; }
      case 'broke': if (Array.isArray(m.pay)) this.broke(m.g, m.pay, !!m.m); return;
      case 'from': if (m.m && typeof m.m.k === 'string') this.direct(m.from, m.m); return;
      default: return;
    }
  }

  private clock(theirs: number, first = false): void {
    if (typeof theirs !== 'number' || !Number.isFinite(theirs)) return;
    const d = theirs - Date.now();
    // Late packets only ever make the host look slower than it is.
    this.ahead = first || Math.abs(d - this.ahead) > 5000 ? d : Math.max(this.ahead - 1, d);
  }

  // ── Both ─────────────────────────────────────────────────────────────

  private raw(c: DataConnection, m: ToHost | FromHost): void { try { if (c.open) c.send(m); } catch { /* died mid-send */ } }
  private words(s: unknown): string { return typeof s === 'string' ? cleanText(s.slice(0, CHAT_MAX)) : ''; }
  private heard(uid: string, s: string): void { if (!this.muted.has(uid)) for (const l of [...this.listeners]) l.onSay?.(uid, s); }
  private direct(from: string, m: HubDirect): void { if (this.others.has(from)) for (const l of [...this.listeners]) l.onDirect?.(from, m); }
  private broke(i: number, pay: string[], mimic: boolean): void {
    for (const l of [...this.listeners]) l.onBroke?.(i, pay.includes(this.uid), pay.length, mimic);
  }

  setCard(card: HubCard): void {
    this.card = card;
    if (this.host) this.raw(this.host, { k: 'card', card });
    else this.tell({ k: 'card', uid: this.uid, card });
  }

  setPos(pos: HubPos): void { this.pos = pos; }

  say(text: string): string {
    const s = this.words(text);
    if (!s) return '';
    if (this.host) this.raw(this.host, { k: 'say', s });
    else this.tell({ k: 'say', uid: this.uid, s });
    return s;
  }

  /** Put something on the block. It may be taken by the time this arrives. */
  putUp(it: Listing): void { if (this.host) this.raw(this.host, { k: 'lot', it }); else this.offerLot(this.uid, this.card!.name, it); }
  bid(id: string, p: number): void { if (this.host) this.raw(this.host, { k: 'bid', id, p }); else this.takeBid(this.uid, this.card!.name, id, p); }
  /** More people for my lot. */
  heat(id: string): void { if (this.host) this.raw(this.host, { k: 'heat', id }); else if (this.lot?.id === id && heatLot(this.lot, this.now)) this.lotChanged(); }

  sendTo(uid: string, m: HubDirect): void {
    if (this.host) { this.raw(this.host, { k: 'to', to: uid, m }); return; }
    for (const [c, g] of this.guests) if (g.uid === uid) this.raw(c, { k: 'from', from: this.uid, m });
  }

  /** My blow landed on a gem. */
  dig(i: number, amount: number): void {
    const a = Math.min(MAX_BLOW, amount);
    if (a > 0) this.dug.set(i, (this.dug.get(i) ?? 0) + a);
  }
  /** What I have hit a gem for that its keeper has not been told of yet. */
  undelivered(i: number): number { return this.dug.get(i) ?? 0; }

  private tick(): void {
    const t = Date.now();
    if (!this.on || t - this.sentAt < SEND_MS) return;
    this.sentAt = t;
    const dug = [...this.dug];
    this.dug.clear();
    if (this.host) {
      this.raw(this.host, { k: 'p', pos: this.pos });
      for (const [g, a] of dug) this.raw(this.host, { k: 'dig', g, a: Math.round(a) });
      if (t - this.heardAt > STALE_MS) this.hostGone();
      return;
    }
    const now = this.now;
    growGems(this.gems, this.struck, now);
    this.runBlock(now);
    for (const [g, a] of dug) this.work(g, this.uid, a);
    const dt = Math.min(2000, t - this.tickAt) / 1000;
    this.tickAt = t;
    for (const b of BOTS) if (b.job === 'miner') { const p = botPos(b, now, this.gems); if ((p.g ?? -1) >= 0) this.work(p.g!, b.id, BOT_DPS * dt); }
    if (!this.guests.size) {
      for (const [uid, o] of this.others) if (t - o.at > STALE_MS) this.forget(uid);
      if (this.status === 'open' && t > this.peekAt) { this.peekAt = t + 50_000 + Math.random() * 20_000; this.peek(); }
      return;
    }
    for (const [c, g] of this.guests) if (t - g.at > STALE_MS) c.close();
    const withGems = t - this.gemsAt > 400;
    if (withGems) this.gemsAt = t;
    this.tell({ k: 'all', now, p: [[this.uid, this.pos], ...[...this.others.values()].map((o): [string, HubPos] => [o.uid, o.pos])], ...(withGems ? { gems: this.gems } : {}) });
  }

  /** Anybody's card, bot or not. */
  cardOf(uid: string): HubCard | null {
    if (uid === this.uid) return this.card;
    const b = BOTS.find((x) => x.id === uid);
    return b ? botCard(b, this.now) : this.others.get(uid)?.card ?? null;
  }
}

export const Hub = new HubSession();
