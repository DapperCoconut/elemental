import type { EntityId } from '../entities/Entity';
import { director, hands } from './HauntBots';
import { FIVE, HAUNT_S, HauntNight, packView, readView, type HauntView } from './HauntNight';

/**
 * One haunted night between two fighters, seen from this machine's seat: `office` is the one being haunted, `map` is
 * Fear. Whoever is not at this machine is a bot, or a person on another machine (`remote`). The night itself is always
 * played where the office is; the map then only gets pictures of it (`receive`) and sends orders back.
 */
export type Seat = 'office' | 'map';
export interface DuelOpts {
  seat: Seat; remote: boolean;
  /** The bot in the other seat, 0 to 4. */
  level: number;
  /** Fear's focus: how long the night is, and how long its things rest. */
  seconds?: number; rest?: number;
  /** Both of them still standing, and the fight still on. */
  alive(): boolean;
  /** Something got in, on the machine that decides what it costs. */
  bite(by: EntityId): void;
  send(msg: string): void;
}
const VIEW_S = 0.2;
/** A map that has heard nothing for this long gives up. */
const SILENCE_S = 25;

export class HauntDuel {
  /** Null at the map of a night played on another machine. */
  readonly night: HauntNight | null;
  view: HauntView; started = false; done = false; bitten: EntityId[] = [];
  private bot: ((n: HauntNight, dt: number) => void) | null = null; private paid = 0; private sendIn = 0; private quiet = 0;
  constructor(readonly o: DuelOpts) {
    this.night = o.seat === 'map' && o.remote ? null : new HauntNight(o.seconds ?? HAUNT_S, o.rest ?? 1);
    this.view = (this.night ?? new HauntNight(o.seconds ?? HAUNT_S, o.rest ?? 1)).view();
    if (!o.remote) this.bot = o.seat === 'map' ? hands(o.level) : director(o.level);
  }
  get closed(): boolean { return this.done || !this.o.alive(); }
  /** Before the clock starts: tell the other machine we are still coming. */
  wait(dt: number): void { this.talk(dt); this.listen(dt); }
  /** The bot's turn. Call before the night moves on. */
  think(dt: number): void { if (this.night) this.bot?.(this.night, dt); }
  /** After it moved on: what got in, what the other side sees, and whether it is over. */
  settle(dt: number): void {
    const n = this.night; if (!n) { this.listen(dt); return; }
    for (; this.paid < n.bites.length; this.paid++) { const by = n.bites[this.paid]; this.bitten.push(by); if (this.o.remote) this.o.send(`nb:${FIVE.indexOf(by)}`); else this.o.bite(by); if (this.closed) return; }
    this.view = n.view(); this.talk(dt);
    if (n.over) { this.done = true; if (this.o.remote) this.o.send('ne'); }
  }
  private talk(dt: number): void { if (!this.o.remote || !this.night || (this.sendIn -= dt) > 0) return; this.sendIn = VIEW_S; this.o.send(`nv:${this.started ? 1 : 0}${packView(this.night.view())}`); }
  private listen(dt: number): void { if (this.night) return; if (this.started) this.view.t = Math.min(this.view.length, this.view.t + dt); if ((this.quiet += dt) > SILENCE_S) this.done = true; }
  order(who: EntityId, at: number): boolean {
    if (this.closed) return false; if (this.night) return this.night.order(who, at);
    this.o.send(`no:${FIVE.indexOf(who)}:${at}`); return true;
  }
  /** Word from the other machine, without its prefix. */
  receive(msg: string): void {
    if (!this.o.remote) return; const kind = msg.slice(0, 2), rest = msg.slice(3), n = this.night;
    if (kind === 'no' && n && this.started) { const [i, at] = rest.split(':').map(Number); if (FIVE[i] && Number.isFinite(at)) n.order(FIVE[i], at); }
    if (n) return;
    if (kind === 'nv') { const v = readView(rest.slice(1)); if (v) { this.view = v; this.started = rest[0] === '1'; this.quiet = 0; } }
    else if (kind === 'nb') { const by = FIVE[Number(rest)]; if (by && this.bitten.length < 30) { this.bitten.push(by); this.o.bite(by); } }
    else if (kind === 'ne') this.done = true;
  }
}
