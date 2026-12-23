import type { Fighter } from '../../entities/Fighter';
import type { G } from '../../isles/art/IsleArt';
import type { Husk } from '../Husk';
import type { JourneyNav } from './JourneyNav';
import type { NetJourneyState, NetThing, NpcLook, Pt, Rect, ScreenDef } from './JourneyTypes';

/** A name in `src/audio/SoundLibrary.ts`; the checker knows the real ones. */
export type SfxId = string;

/**
 * Bespoke objectives and rules, written as plain objects beside an isle's content.
 *
 * Three layers share one interface: the isle's own rule (`JourneyDef.rule`: the tide, the poison),
 * a screen's rule (`ScreenDef.rule`: a hazard or a mechanism that lasts the whole room) and a step's
 * script (`{ kind: 'script', script }`: the objective). All of them run in that order.
 *
 * THE ONE LAW: every number anybody needs to see lives in `v` (or in `th`). The host runs `begin`,
 * `tick`, `use`, `jobs`, `lure`, `pace`, `killed` and `bitten`; every machine runs `focus`, `paint`,
 * `harm`, `danger`, `speed`, `drift`, `walls`, `lights`, `dark`, `gauge` and `goal` off the numbers it
 * was sent. So those read `view` and nothing else: no module variables, no closures that change.
 */

/** Somebody who can do a job. `id`: a player's seat (0–3), or 10 + a bot's index. */
export interface Person {
  id: number;
  f: Fighter;
  x: number;
  y: number;
  bot: boolean;
  /** Holding E (a bot: at its job, and working). */
  hold: boolean;
  /** Pressed E this very frame. For switches and rhythm; a bot at work taps about twice a second. */
  tap: boolean;
  /** How fast they work: 1 for a player, less for a bot. Multiply progress by it. */
  rate: number;
}

/** What every machine can see. */
export interface View {
  readonly st: NetJourneyState;
  /** This layer's own numbers. Sent to guests as they are (two decimals): keep them few. */
  readonly v: number[];
  /** The isle rule's numbers, for a screen or step that needs to read them. */
  readonly isle: number[];
  /** The screen rule's numbers. */
  readonly room: number[];
  /** Things that can be picked up: see `T_*`. The engine moves carried ones and drops them when their carrier falls. */
  readonly th: NetThing[];
  readonly def: ScreenDef;
  readonly nav: JourneyNav;
  /** Milliseconds this screen has been live. */
  readonly clock: number;
  /** This machine's own player, and their seat. */
  readonly me: Fighter;
  readonly mySlot: number;
  readonly husks: Husk[];
  /** Where a person is, by id. */
  whereIs(id: number): Pt | null;
  /** Everybody on their feet, bots too. */
  everyone(): { id: number; x: number; y: number }[];
  /** Index into `th` of what they are carrying, or -1. */
  carrying(id: number): number;
}

/** What the host can do about it. */
export interface Host extends View {
  /** Seconds since the last frame. */
  readonly dt: number;
  /** Seconds since this layer began. */
  readonly age: number;
  readonly people: Person[];
  /** How many set out, bots included. 1 = nobody is coming to help: anything that needs two people must have another way. */
  readonly party: number;
  /** Health the dead lost this frame, all together: how loud the fighting is. */
  readonly struck: number;
  /** Random, but only ever on the host. */
  rnd(): number;
  person(id: number): Person | undefined;
  /** The nearest person to a point (within `r`). */
  nearest(x: number, y: number, r?: number): Person | null;
  /** How many people are within `r`. */
  count(x: number, y: number, r: number): number;
  say(text: string, who?: string): void;
  /** Everybody hears it. */
  sfx(id: SfxId, volume?: number): void;
  /** An explosion, drawn and heard everywhere. `hurt`: what a player in it takes. `dead`: what husks take. */
  blast(x: number, y: number, r: number, color: number, hurt: number, dead: number): void;
  /** Runs `onFx` of this same layer on every machine: a splash, a crack, a note. */
  fx(kind: string, ...n: number[]): void;
  hurt(id: number, n: number): void;
  /** Mend a share of full health (0–1). */
  heal(id: number, share: number): void;
  /** Throw somebody, in px/s. */
  shove(id: number, vx: number, vy: number): void;
  /** One of the dead, out of a green circle. No position: the room's den. `null` variant: whatever this section sends. `ms`: how long the circle shows. */
  summon(variant?: string | null, x?: number, y?: number, ms?: number): void;
  /** Everything dead in a circle takes this. */
  smite(x: number, y: number, r: number, n: number): void;
  /** Put something in their arms. */
  take(i: number, id: number): void;
  /** Put it down where it is. */
  drop(i: number): void;
  /** Somebody the dead will go for, who is not a player. Call it every frame they are there; returns their health. Leaves when you stop calling. */
  ward(key: number, x: number, y: number, maxHp: number): { hp: number };
  setWard(key: number, hp: number): void;
  /** Take a blocker away, or put it back. */
  open(blocker: string): void;
  close(blocker: string): void;
  shards(n: number): void;
  /** The plate: how many of how many, a clock (seconds), and a bar (0–1). */
  tally(done: number, of: number): void;
  timer(secs: number): void;
  progress(k: number): void;
  /** Step scripts only: that's it, next. */
  done(): void;
  /** The section starts again, costing a retry. Only for losing something that cannot be got back. */
  lose(why: string): void;
}

/** Something for a spare pair of hands to do. The first one in the list nobody else is doing gets done. */
export interface Job {
  /** The same job must keep the same key from frame to frame. */
  key: string;
  x: number;
  y: number;
  /** Hold E there. */
  work?: boolean;
  near?: number;
  /** More than one of them can be on it at once. */
  many?: boolean;
  /** Everybody has to do this, however many the `crew` is: get across, get aboard. */
  all?: boolean;
}

export type See = (key: number, x: number, y: number, text: string, k?: number, reach?: number) => void;

/** Everything a painter gets. `g` is under people, `hi` over them, `air` over everything but the HUD. */
export interface Paint {
  g: G;
  hi: G;
  air: G;
  v: View;
  /** Seconds, for wobbling. */
  t: number;
  delta: number;
  ring(x: number, y: number, r: number, color: number): void;
  bar(x: number, y: number, w: number, k: number, color: number): void;
  arrow(x: number, y: number, angle: number, color: number, alpha?: number): void;
  npc(look: NpcLook, x: number, y: number, pose?: { moving?: boolean; look?: number; cower?: boolean; talking?: boolean; over?: boolean }): void;
  /** Words in the world. The same key every frame; gone when you stop. */
  text(key: string, x: number, y: number, s: string, size?: number, color?: string, alpha?: number): void;
}

export interface Rule {
  begin?(h: Host): void;
  tick?(h: Host): void;
  /** What E would do for person `who`, standing anywhere: call `see` for each thing; the nearest in reach wins. */
  focus?(v: View, who: number, see: See): void;
  /** Every frame a person holds E on `key`. */
  use?(h: Host, key: number, p: Person): void;
  /** For bots (and the test player): what wants doing, most urgent first. `p` may be carrying something. */
  jobs?(h: Host, p: Person): Job[];
  /** Where the fight should be, when a bot has nothing to do. */
  anchor?(h: Host): (Pt & { r: number }) | null;
  paint?(p: Paint): void;
  /** What a one-off sent by `h.fx` looks like: return a painter, drawn for `ms`, `k` 0–1. */
  onFx?(kind: string, n: number[]): { ms: number; paint(p: Paint, k: number): void; sound?: SfxId } | null;
  /** What standing here costs, every four tenths of a second (18 is lava). The dead and the bots pay it too. */
  harm?(v: View, x: number, y: number): number;
  /** Will it hurt in the next moment? Bots stay out. Defaults to `harm > 0`. */
  danger?(v: View, x: number, y: number): boolean;
  /** Do the dead burn in this too? Default yes. */
  sparesDead?: boolean;
  /** Walking speed for person `who` (−1: the dead), as a multiplier. */
  speed?(v: View, who: number, x: number, y: number): number;
  /** Something pushing: wind, a current. px/s. `who` −1: one of the dead. */
  drift?(v: View, x: number, y: number, who: number): Pt | null;
  /** Walls that come and go. Change them rarely: each change re-thinks every path. */
  walls?(v: View): Rect[];
  /** Holes in the dark. */
  lights?(v: View): { x: number; y: number; r: number; a?: number }[];
  /** How dark it is, over the screen's own number. */
  dark?(v: View): number;
  /** Something other than people for a husk to go for. */
  lure?(h: Host, husk: Husk): Pt | null;
  /** The lure also beats a shooter's habit of keeping its distance. Without it, shooters only follow while nobody is near them. */
  lureAll?: boolean;
  /** How fast this husk moves (1 = as ever, 0 = rooted). */
  pace?(h: Host, husk: Husk): number;
  killed?(h: Host, husk: Husk): void;
  /** One of the dead has just hurt somebody. */
  bitten?(h: Host, p: Person, n: number): void;
  /** Something carried hit the floor because its carrier fell. */
  dropped?(h: Host, i: number): void;
  /** Isle rule only: the small dial under the route. */
  gauge?(v: View): { label: string; k: number; color: number; urgent?: boolean } | null;
  /** Overrides the step's `goal` line. */
  goal?(v: View): string | null;
}

/** A step's objective. */
export interface Script extends Rule {
  /** What sort of objective it is, in a few words. No two scripts in the game may share one. */
  name: string;
  /** The last thing on the isle: music up, and the clock shown large in its final ten seconds. */
  finale?: boolean;
  /** How many bots pitch in. The rest keep the dead off. Default 1. */
  crew?: number;
}

/** What one of an isle's own dead does and looks like. */
export interface HuskRole {
  /** It never moves. */
  rooted?: boolean;
  /** Its own sprite is hidden: `paint` draws the whole of it. */
  bodiless?: boolean;
  /** Host, every frame. `m` is this husk's own scratch pad. */
  tick?(h: BossHost, husk: Husk, m: Record<string, number>): void;
  /** Over the husk. */
  paint?(p: Paint, husk: Husk): void;
}

export interface BossHost extends Host {
  /** A warned circle that then lands. */
  aoe(from: Husk, x: number, y: number, r: number, damage: number, color: number, warnMs: number): void;
  /** Whoever is nearest to it. */
  prey(husk: Husk): Person | null;
}

/** For a `mix`, a boss or a `summon`: the id an isle's own husk goes by. */
export const isleHusk = (isle: string, id: string): string => `jrn-${isle}-${id}`;

export const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));
export const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);
/** Distance from a point to a segment, and how far along it (0–1). */
export function toSegment(p: Pt, a: Pt, b: Pt): { d: number; k: number } {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1, k = clamp01(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2);
  return { d: Math.hypot(p.x - a.x - dx * k, p.y - a.y - dy * k), k };
}
/** The point `k` (0–1) of the way along a path. */
export function along(path: Pt[], k: number): Pt {
  let total = 0;
  for (let i = 1; i < path.length; i++) total += dist(path[i - 1], path[i]);
  let go = clamp01(k) * total;
  for (let i = 1; i < path.length; i++) {
    const l = dist(path[i - 1], path[i]);
    if (go <= l || i === path.length - 1) { const q = l ? Math.min(1, go / l) : 0; return { x: path[i - 1].x + (path[i].x - path[i - 1].x) * q, y: path[i - 1].y + (path[i].y - path[i - 1].y) * q }; }
    go -= l;
  }
  return { ...path[0] };
}
