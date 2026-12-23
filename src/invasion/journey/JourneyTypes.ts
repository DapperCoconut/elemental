import type { G } from '../../isles/art/IsleArt';
import type { NpcLook, Pt, Rect, Solid } from '../../isles/IslesTypes';
import type { NetBotState } from '../../network/NetworkManager';
import type { HuskRole, Paint, Rule, Script } from './JourneyScript';

/**
 * An island journey: a chain of screens, each one a 1200×800 window onto a real area of the isle,
 * walked in order from the monarch's hold down to the harbour. A screen is a list of steps
 * (objectives); when the last one is done the way out opens.
 *
 * Everything in a `ScreenDef` is in window coordinates (0,0 = the screen's top-left). The floor is
 * `PLAY` in JourneyNav: x 32–1168, y 84–728. The HUD owns what is above it and the ability tray what
 * is below. Bespoke objectives and hazards are `Rule`s and `Script`s: see `JourneyScript`.
 */

export type Dir = 'n' | 's' | 'e' | 'w';

/** A thing you stand at and hold E to work. */
export type StationKind =
  | 'damper' | 'winch' | 'valve' | 'pylon' | 'fuse' | 'pump' | 'plank' | 'cannon' | 'beacon' | 'taper' | 'bell' | 'door';

/** A thing you pick up and carry. Carrying slows you; going down drops it. */
export type ItemKind = 'plank' | 'keg' | 'flame' | 'shot' | 'person' | 'gear';

export type ExtraHusk = { id: string; every: number; max?: number };

/** What the dead do while a step is live. */
export interface Mob {
  /** Milliseconds between spawns at a party of four. */
  every: number;
  /** Most alive at once. */
  cap: number;
  /** All at once, when the step starts. */
  burst?: number;
  /** These climb out of the floor where they lie, when the step starts. */
  rise?: Pt[];
  /** Which of the specials walk with them. Weights against the plain dead's 10. */
  mix?: Record<string, number>;
}

/** What finishing a step does to the screen. */
export interface After {
  /** Blockers (by id) that go. */
  open?: string[];
  /** Something goes up, hurting whatever stands there. */
  blast?: { x: number; y: number; r: number; /** Only the dead feel it. */ friendly?: boolean };
  say?: Line[];
}

export interface Line { who?: string; text: string }

interface StepBase {
  /** The objective plate, e.g. "Shut the furnace dampers". */
  goal: string;
  mob?: Mob;
  say?: Line[];
  after?: After;
}

export type StepDef = StepBase & (
  /** Put down this many of the dead. */
  | { kind: 'clear'; n: number }
  /** Hold out this long. With `at`, only while somebody stands in the ring. */
  | { kind: 'hold'; secs: number; at?: Pt & { r: number } }
  /** Work every station. `ordered`: only the lit one takes. */
  | { kind: 'work'; station: StationKind; at: Pt[]; secs: number; ordered?: boolean }
  /** Carry items to a place. `need` defaults to one per pickup. */
  | { kind: 'fetch'; item: ItemKind; from: Pt[]; to: Pt & { r?: number }; need?: number; look?: NpcLook }
  /** The other way round: one source, many places to light. The flame dies if its carrier is hit. */
  | { kind: 'relay'; item: ItemKind; station: StationKind; source: Pt; at: Pt[] }
  /** Stand with the cart and it rolls. The dead stop it. */
  | { kind: 'push'; path: Pt[]; speed: number }
  /** Tear these out of the ground. */
  | { kind: 'nests'; at: Pt[] }
  /** Try the doors. One hides what you want; the rest hide something else. */
  | { kind: 'search'; at: Pt[]; find: number; loot: ('dead' | 'supplies')[] }
  /** Keep them alive while they work. */
  | { kind: 'guard'; who: string; look: NpcLook; at: Pt; secs: number; hp: number }
  /** Somebody who used to have a name. */
  | { kind: 'boss'; variant: string; name: string; look: NpcLook; at: Pt }
  /** Pump the handcar. The faster it runs, the further ahead of the lava you stay. */
  | { kind: 'ride'; metres: number; pump: Pt }
  /** The last one: hold until the ship is in. */
  | { kind: 'stand'; secs: number }
  /** An isle's own objective. The other nine isles use nothing else: the plain steps above are Brandmark's. */
  | { kind: 'script'; script: Script }
);

export type DecorKind =
  | 'fire' | 'smoke' | 'rubble' | 'bodies' | 'luggage' | 'cart' | 'cross' | 'lavacrack' | 'scorch' | 'ashdrift'
  | 'candles' | 'brokencage' | 'toy' | 'chair' | 'flagpole' | 'sandbags' | 'wreck' | 'helmet' | 'tents' | 'chalk';

/** `k`: one of the common ones, or a name from the isle's own `JourneyDef.decor`. */
export interface DecorDef { k: DecorKind | (string & {}); x: number; y: number; s?: number; /** For `chalk`: what it says. */ text?: string; solid?: boolean }

/** Something in the way until a step opens it. */
export interface BlockerDef { id: string; kind: 'gate' | 'rubble' | 'lava' | 'gap' | 'custom'; rect: Rect; /** For `custom`. */ paint?(p: Paint, r: Rect): void }

export interface BarricadeDef { rect: Rect; hp: number }

export type HazardDef =
  /** Fire out of a grate, on a beat. */
  | { kind: 'jet'; rect: Rect; period: number; on: number; offset?: number; color?: number; until?: number }
  /** The mountain throws things. */
  | { kind: 'bombs'; every: number; r?: number; color?: number }
  /** Buried charges, flagged if you look. Anyone's foot will do. */
  | { kind: 'mines'; at: Pt[] };

/** The isle's own pursuer: on Brandmark, lava, coming in from one side. */
export interface FrontDef {
  from: Dir;
  /** Pixels a second. */
  speed: number;
  /** Starts after this many seconds on the screen… */
  delay?: number;
  /** …or when the way out opens. */
  onExit?: boolean;
  /** How far in it comes. */
  reach: number;
}

export interface NoteDef { x: number; y: number; title: string; text: string }

export interface ScreenDef {
  id: string;
  /** The isle area under it, and where in that area the window sits. 'tube' screens paint their own. */
  area: string;
  at?: Pt;
  /** 'tube' is Brandmark's lava tube. A function paints (once) a set piece that is no real place: a lift, a deck. */
  backdrop?: 'tube' | ((g: G) => void);
  /** Shown big on the way in. */
  title: string;
  enter: Pt;
  exit: Pt & { dir: Dir; r?: number };
  /** The one place the dead come up in this room: a small cluster of holes around here. Well away from `enter`. */
  den: Pt;
  steps: StepDef[];
  /** Something that lasts the whole room: a machine, a hazard, a crowd to look after. */
  rule?: Rule;
  /** Numbers and places for the isle's rule to read (what floods, what is shaded…). The isle says what it means. */
  data?: Record<string, unknown>;
  intro?: Line[];
  /** The window's walls beyond the area's own solids. */
  walls?: Solid[];
  /** Area solids to ignore (they contain this window point): a bridge laid, a door gone. */
  clear?: Pt[];
  decor?: DecorDef[];
  notes?: NoteDef[];
  blockers?: BlockerDef[];
  barricades?: BarricadeDef[];
  cannon?: Pt;
  crates?: Pt[];
  hazards?: HazardDef[];
  front?: FrontDef;
  /** 0–1: how dark it is. */
  dark?: number;
  lights?: (Pt & { r: number })[];
  /** Multiplied over the baked ground. */
  tint?: number;
  /** Where the escape ship comes in. */
  ship?: { from: Pt; to: Pt };
}

export interface SectionDef { id: string; name: string; /** The court's element: colours its dead. */ element: string; screens: ScreenDef[] }

export interface JourneyDef {
  isle: string;
  name: string;
  tagline: string;
  /** What the last screen says once the way out is open. */
  leave?: string;
  /** What hunts you here from the first screen to the last. */
  threat: string;
  /** 1–5. */
  rating: number;
  color: number;
  /** The isle's own rule, live on every screen. Its `v` starts empty on every screen: fill it in `begin`. */
  rule?: Rule;
  /** The six courts: the elemental dead are only ever these. */
  kin: string[];
  /** Habits and looks of the isle's own dead, by the ids in its `husks.ts`: `isleHusk(isle, id)` in a `mix`. */
  husks?: Record<string, HuskRole>;
  /** The isle's own decor: `live` ones are drawn every frame, the rest once. */
  decor?: Record<string, { live?: boolean; paint(g: G, d: DecorDef, r: () => number, t: number): void }>;
  /** What is in the air, and what colour the place has gone. */
  mood?: { motes?: number[]; fall?: number; sway?: number; count?: number; edge?: [number, number]; soot?: number };
  prologue: string[];
  epilogue: string[];
  sections: SectionDef[];
}

/** A screen with its place in the journey worked out. */
export interface FlatScreen { def: ScreenDef; section: number; index: number; first: boolean }

export interface JourneyRunOptions { isle: string; partySize: number; humans?: number }

/** Host → guests, once each: the parts of a journey a snapshot can't carry. `d` is what a blast does to a player in it. */
export type JourneyEv =
  | { k: 'say'; who?: string; text: string }
  | { k: 'boom'; x: number; y: number; r: number; c: number; d: number }
  | { k: 'pot'; x: number; y: number; x2: number; y2: number; ms: number }
  | { k: 'heal'; s: number; f: number }
  | { k: 'end'; escaped: boolean }
  /** A rule's one-off, by the layer it belongs to. */
  | { k: 'fx'; l: LayerId; f: string; n: number[] }
  | { k: 'sfx'; i: string; v: number }
  | { k: 'hurt'; s: number; d: number }
  | { k: 'shove'; s: number; x: number; y: number };

/** Whose numbers: the isle's (w), the screen's (u) or the step's (v). */
export type LayerId = 'w' | 'u' | 'v';

/** What the results screen needs. */
export interface JourneyResult { isle: string; escaped: boolean; section: number; screen: number; screens: number; ms: number; kills: number }

// ── The wire ─────────────────────────────────────────────────────────

/** What one interactive thing is doing: [x, y, state, progress 0–100]. See `JourneyState`. */
export type NetThing = [number, number, number, number];

/** States of a `NetThing`. Carried: the last number is carrier × 1000 + strength (a flame's life, 0–100). */
export const T_WAIT = 0, T_LIVE = 1, T_DONE = 2, T_GROUND = 3, T_CARRIED = 4, T_DELIVERED = 5;

/** Host → guest, inside `huskSnap`: everything about the journey that isn't a husk. */
export interface NetJourneyState {
  s: number;
  k: number;
  /** Step progress, 0–1000. */
  p: number;
  /** Seconds left on a clock, or -1. */
  t: number;
  /** Milliseconds this screen has been live: hazards run off it. */
  c: number;
  /** Things done / to do, for the plate. */
  n: [number, number];
  th: NetThing[];
  br: number[];
  /** Crates already opened, blockers already gone, mines already blown: bitmasks. */
  m: [number, number, number];
  fr: number;
  /** The way out: 0 shut, 1 open, 2–60 open with (n − 1) seconds until everyone goes, 99 going now. */
  ex: number;
  /** Retries left. */
  rt: number;
  /** Cannon reload, 0–100. */
  cn: number;
  npc?: [number, number, number, number];
  /** Numbers belonging to the isle's rule, the screen's and the step's script. */
  w: number[];
  u: number[];
  v: number[];
  /** Green circles: [x, y, how far along 0–100]. */
  sp: [number, number, number][];
  /** 1: this step is finished, and its script only paints. */
  dn: number;
  b: NetBotState[];
  kl: number;
}

export type { NpcLook, Pt, Rect, Solid };
