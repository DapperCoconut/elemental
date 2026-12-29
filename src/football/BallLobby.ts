import type Phaser from 'phaser';
import { findElementDef } from '../data/ElementRoster';
import * as PlayerData from '../data/PlayerData';
import { botCard, BOTS, getBot } from '../hub/HubBots';
import { Calls } from '../hub/HubCalls';
import { Hub, HubListener } from '../hub/HubNet';
import { hubElement } from '../hub/HubSave';
import { BallSlot, cleanBall, isBallMsg, LobbyAsk, LobbyState, Seat, SEATS, Team, teamOf } from './BallTypes';

/**
 * Two sides being picked. There is one lobby in a Hub: whoever steps up first keeps it and tells everybody how it stands, the
 * rest ask them for things, and if they go the next person in it takes over. Seats nobody has taken belong to regulars.
 */

const WAIT_MS = 30_000, READY_MS = 3000, JOINED_MS = 12_000, TICK = 200, SAY_MS = 500, LOST_MS = 5000;
/** Which seat of a side goes first. */
const ORDER = [1, 2, 0];

export function startBall(scene: Phaser.Scene, id: string, slots: BallSlot[]): void {
  const me = slots.find((s) => !s.bot && s.who === Hub.uid), el = me?.el ?? 'fire';
  scene.scene.start('ArenaScene', { elementId: el, enemyElementId: 'fire', difficulty: 1, playerFocus: PlayerData.getEquippedFocus(el), hub: { mode: 'ball', id, slots } });
}

const myself = (): BallSlot => { const c = Hub.cardOf(Hub.uid), el = hubElement(); return { who: Hub.uid, bot: false, name: c?.name || 'Somebody', el, skin: PlayerData.getEquippedSkin(el), mastered: PlayerData.isMasteryEnabled(el) }; };

class FootballLobby {
  state: LobbyState | null = null;
  onChange: (() => void) | null = null;
  private go: ((id: string, slots: BallSlot[]) => void) | null = null;
  /** Still standing on the grass, and not in some other screen. */
  private there: () => boolean = () => false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private heardAt = 0;
  private sayIn = 0;
  private tickAt = 0;
  private askedAt = 0;

  open(go: (id: string, slots: BallSlot[]) => void, there: () => boolean): void {
    this.close();
    this.go = go; this.there = there; this.state = null; this.askedAt = 0; this.tickAt = Date.now();
    Hub.listeners.add(this.listener);
    this.timer = setInterval(() => this.tick(), TICK);
  }
  close(): void {
    if (!this.go) return;
    if (this.seat >= 0) this.leave();
    if (this.timer) clearInterval(this.timer);
    this.timer = null; this.go = null; this.state = null;
    Hub.listeners.delete(this.listener);
  }

  /** Where I sit, or -1. */
  get seat(): number { return this.state?.seats.findIndex((s) => !s.bot && s.who === Hub.uid) ?? -1; }
  get mine(): boolean { return this.state?.owner === Hub.uid; }
  get people(): number { return this.state?.seats.filter((s) => !s.bot).length ?? 0; }
  get full(): boolean { return this.people >= SEATS; }

  // ── What anybody can do ──────────────────────────────────────────────

  join(): void {
    if (this.seat >= 0 || !this.go) return;
    if (this.state) { this.askedAt = Date.now(); this.ask('join'); return; }
    const pool = this.pool(new Set()), me = myself();
    this.state = { id: `${Hub.uid}-l`, owner: Hub.uid, left: WAIT_MS, seats: Array.from({ length: SEATS }, (_, i) => (i === 1 ? { ...me, ready: false, asked: false } : pool.shift()!)) };
    this.changed();
  }
  leave(): void {
    const s = this.state;
    if (!s) return;
    if (!this.mine) { this.ask('leave'); this.state = null; this.onChange?.(); return; }
    this.free(this.seat);
    const next = s.seats.find((x) => !x.bot);
    if (next) { s.owner = next.who; this.tell(s); } else this.tell(null);
    this.state = null;
    this.onChange?.();
  }
  side(): void { this.ask('side'); }
  ready(): void { this.ask('ready'); }
  /** Ask for a regular to play as this. */
  pick(seat: number, el: string): void { this.ask('pick', seat, el); }
  /** I have changed what I am playing. */
  me(): void { if (this.seat >= 0) this.ask('me'); }

  private ask(a: LobbyAsk, seat = 0, el?: string): void {
    const s = this.state, me = myself();
    if (!s) return;
    const m = { k: 'fb-j', id: s.id, a, seat, el: el ?? me.el, n: me.name, skin: me.skin, mastered: me.mastered } as const;
    if (this.mine) this.grant(Hub.uid, m.a, m.seat, m.el, me); else Hub.sendTo(s.owner, m);
  }

  // ── Keeping it ───────────────────────────────────────────────────────

  /** Regulars for empty seats: those who were called come first, then the two who are always here. */
  private pool(taken: Set<string>): Seat[] {
    const now = Hub.now, rank = (id: string, job: string): number => (Calls.visitOf(id)?.call === 'ball' ? 0 : job === 'player' ? 1 : Calls.visitOf(id) ? 3 : 2);
    return BOTS.filter((b) => (b.job === 'regular' || b.job === 'player') && !taken.has(b.id)).sort((a, b) => rank(a.id, a.job) - rank(b.id, b.job)).map((b) => ({ who: b.id, bot: true, name: b.name, el: botCard(b, now).element, skin: null, mastered: false, ready: true, asked: false }));
  }
  private free(i: number): void { const s = this.state!; if (i >= 0) s.seats[i] = this.pool(new Set(s.seats.map((x) => x.who)))[0]; }

  private grant(from: string, a: LobbyAsk, seat: number, el: string, who: BallSlot): void {
    const s = this.state!, i = s.seats.findIndex((x) => !x.bot && x.who === from), open = (t: Team): number => ORDER.map((k) => k + t * 3).find((k) => s.seats[k].bot) ?? -1;
    if (a === 'join') {
      if (i >= 0) return;
      const n = [0, 1].map((t) => s.seats.filter((x, k) => !x.bot && teamOf(k) === t).length), side: Team = n[0] <= n[1] ? 0 : 1, at = open(side) >= 0 ? open(side) : open(side ? 0 : 1);
      if (at < 0) return;
      s.seats[at] = { ...who, who: from, bot: false, ready: false, asked: false };
      s.left = Math.max(s.left, JOINED_MS);
    } else if (i < 0) return;
    else if (a === 'leave') this.free(i);
    else if (a === 'ready') s.seats[i].ready = !s.seats[i].ready;
    else if (a === 'me') s.seats[i] = { ...s.seats[i], el: who.el, skin: who.skin, mastered: who.mastered };
    else if (a === 'side') { const at = open(teamOf(i) ? 0 : 1); if (at < 0) return; [s.seats[i], s.seats[at]] = [s.seats[at], s.seats[i]]; } else if (a === 'pick') { if (!s.seats[seat]?.bot || !findElementDef(el)) return; s.seats[seat] = { ...s.seats[seat], el, asked: true }; }
    this.changed();
  }

  /** Whoever has come because they were called takes the place of a regular nobody has asked anything of. */
  private seatCallers(): boolean {
    const s = this.state!, called = (id: string): boolean => Calls.visitOf(id)?.call === 'ball';
    const c = this.pool(new Set(s.seats.map((x) => x.who))).find((b) => called(b.who) && Calls.visitOf(b.who)?.state === 'here'), i = c ? s.seats.findIndex((x) => x.bot && !x.asked && !called(x.who)) : -1;
    if (!c || i < 0) return false;
    s.seats[i] = c;
    return true;
  }

  private changed(): void { if (this.mine) { this.sayIn = SAY_MS; this.tell(this.state); } this.onChange?.(); }
  /** Everybody walking about hears how it stands, so the pitch can say so. */
  private tell(l: LobbyState | null): void { for (const o of Hub.others.values()) if (o.pos.z === 'hub') Hub.sendTo(o.uid, { k: 'fb-l', l }); }

  private tick(): void {
    const now = Date.now(), gap = Math.min(1000, now - this.tickAt), s = this.state;
    this.tickAt = now;
    if (!s) return;
    if (this.seat >= 0 && !this.there()) { this.leave(); return; }
    if (!this.mine) {
      s.left = Math.max(0, s.left - gap);
      if (now - this.heardAt > LOST_MS) this.ownerGone();
      return;
    }
    let moved = this.seatCallers();
    s.seats.forEach((x, i) => { if (!x.bot && x.who !== Hub.uid && Hub.others.get(x.who)?.pos.z !== 'hub') { this.free(i); moved = true; } });
    const eager = s.seats.every((x) => x.bot || x.ready);
    s.left = Math.max(0, Math.min(s.left - gap, eager ? READY_MS : Infinity));
    if (moved) this.changed(); else if ((this.sayIn -= gap) <= 0) { this.sayIn = SAY_MS; this.tell(s); }
    if (s.left <= 0) this.start();
  }

  private ownerGone(): void {
    const s = this.state!, i = s.seats.findIndex((x) => !x.bot && x.who === s.owner);
    if (this.seat < 0) { this.state = null; this.onChange?.(); return; }
    this.free(i);
    s.owner = s.seats.find((x) => !x.bot)!.who;
    this.heardAt = Date.now();
    this.changed();
  }

  private start(): void {
    const s = this.state!, go = this.go, id = `${Hub.uid}-${Date.now().toString(36)}`, slots = s.seats.map(({ who, bot, name, el, skin, mastered }): BallSlot => ({ who, bot, name, el, skin, mastered }));
    for (const x of slots) if (!x.bot && x.who !== Hub.uid) Hub.sendTo(x.who, { k: 'fb-go', id, slots });
    for (const o of Hub.others.values()) if (!slots.some((x) => x.who === o.uid)) Hub.sendTo(o.uid, { k: 'fb-l', l: null });
    this.state = null;
    go?.(id, slots);
  }

  // ── The line ─────────────────────────────────────────────────────────

  private listener: HubListener = {
    onGone: (uid) => { if (this.state?.owner === uid) this.ownerGone(); },
    onDirect: (from, raw) => {
      if (!isBallMsg(raw)) return;
      const m = cleanBall(raw), s = this.state;
      if (!m) return;
      if (m.k === 'fb-j') { if (this.mine && !getBot(from)) this.grant(from, m.a, m.seat, m.el, { who: from, bot: false, name: m.n, el: m.el, skin: m.skin, mastered: m.mastered }); return; }
      if (m.k === 'fb-go') {
        // Only for somebody standing there waiting for it, and as what they are really playing.
        const i = m.slots.findIndex((x) => !x.bot && x.who === Hub.uid);
        if (!s || from !== s.owner || this.seat < 0 || i < 0 || !m.id.startsWith(`${from}-`) || !this.there()) return;
        m.slots[i] = myself();
        this.state = null;
        this.go?.(m.id, m.slots);
        return;
      }
      if (m.k !== 'fb-l') return;
      if (!m.l) { if (s?.owner === from) { this.state = null; this.onChange?.(); } return; }
      // The one leaving names who comes after them.
      const heir = s?.owner === from && m.l.seats.some((x) => !x.bot && x.who === m.l!.owner);
      if (m.l.owner !== from && !heir) return;
      if (s && s.owner !== m.l.owner && !heir) {
        // Two begun at once: the lower name keeps theirs, and everybody in the other asks to come over.
        const mine = this.seat >= 0;
        if (mine && (m.l.owner > s.owner || m.l.seats.every((x) => !x.bot))) return;
        this.state = m.l; this.heardAt = Date.now();
        if (mine) this.ask('join');
        this.onChange?.();
        return;
      }
      const was = JSON.stringify([s?.owner, s?.seats]);
      this.state = m.l; this.heardAt = Date.now();
      if (was !== JSON.stringify([m.l.owner, m.l.seats])) this.onChange?.();
    },
  };

  /** Asked to come in, and not answered yet. */
  get asking(): boolean { return this.seat < 0 && Date.now() - this.askedAt < 2500; }
}

export const Football = new FootballLobby();
