import type { WoodGift } from '../elements/kits/WoodKit';

/**
 * Perfect Void: who fights him, where, and what the party's machines say to each other. The fight goes through the Hub's
 * own direct messages, so nobody leaves the Hub to have it. One machine (the host) runs the boss, his minions and the
 * bots and says how things stand ten times a second; an attack goes out as one event, and each machine decides whether
 * it caught its own player.
 */

export type VoidEl = 'electricity' | 'earth' | 'subterfuge' | 'gluttony';
/** The order of the platforms, and of the party. */
export const VOID_ELS: readonly VoidEl[] = ['subterfuge', 'gluttony', 'earth', 'electricity'];
export const isVoidEl = (s: string): s is VoidEl => (VOID_ELS as readonly string[]).includes(s);
export const VOID_COLOR: Record<VoidEl, number> = { electricity: 0xffe14a, earth: 0xc08a4a, subterfuge: 0xe0405a, gluttony: 0x8fd06a };

export interface VoidSlot { el: VoidEl; /** A Hub uid, or a bot's id. */ who: string; bot: boolean; name: string; skin: string | null; mastered: boolean }

/** The room is 1200×800; the tray covers what is under `b`. */
export const FLOOR = { l: 52, r: 1148, t: 272, b: 716 } as const;
export const FACE = { x: 600, y: 176 } as const;
export const HANDS: readonly { x: number; y: number }[] = [{ x: 262, y: 246 }, { x: 938, y: 246 }];
/** In the back right, clear of his hand. */
export const RUNE = { x: 1066, y: 356, r: 62 } as const;
export const RUNE_COST = [2, 3, 4, 5] as const;
export const BUTTON = { x: 230, y: 600, r: 46 } as const;
export const BRIDGE = { x: 600, w: 54, top: 96 } as const;

export type FoeKind = 'imp' | 'hurler' | 'laser' | 'caller' | 'brute';
export const FOE_KINDS: readonly FoeKind[] = ['imp', 'hurler', 'laser', 'caller', 'brute'];
export const FOES: Record<FoeKind, { hp: number; r: number; speed: number; name: string }> = {
  imp: { hp: 62, r: 18, speed: 122, name: 'Imp' },
  hurler: { hp: 54, r: 18, speed: 84, name: 'Hurler' },
  laser: { hp: 90, r: 21, speed: 54, name: 'Cannoneer' },
  caller: { hp: 110, r: 21, speed: 62, name: 'Caller' },
  brute: { hp: 240, r: 31, speed: 58, name: 'Brute' },
};

export const PHASE_HP = [0, 7000, 22_000, 25_000, 80_000, 6000] as const;
/** How hard he hits, by phase. */
export const PHASE_HURT = [1, 1.1, 1.3, 1.3, 1.35, 1.4] as const;
export const PHASE_NAME = ['', 'PERFECT VOID', 'ENRAGED', 'THE SWARM', 'VOID UNBOUND', 'THE HEART'] as const;
export const WIPES = 2;
export const JUMP_MS = 640;
export const TIRED_MS = 8000;
export const EMPOWER_MS = 10_000;
export const GUARD_R = 128;

export type Stage = 'intro' | 'fight' | 'turn' | 'shut' | 'open' | 'button' | 'bridge' | 'over';
export const STAGES: readonly Stage[] = ['intro', 'fight', 'turn', 'shut', 'open', 'button', 'bridge', 'over'];

export interface Orb { id: number; x: number; y: number; vx: number; vy: number; big: boolean; /** On its way to him, and what it is worth. */ fly: number; age: number }
export interface VoidFoe {
  id: number; kind: FoeKind; x: number; y: number; hp: number; max: number; face: number;
  /** 0–1 of whatever it is winding up. */ wind: number;
  // The host's own business.
  cool: number; act: number; slow: number; tx: number; ty: number; aim: number;
}
export interface BigRock { id: number; x: number; y: number }
/** The heart, in somebody. */
export interface Husk { slot: number; x: number; y: number; hp: number; max: number; face: number; stun: number; cool: number }

export interface World {
  phase: number; stage: Stage; /** ms in this stage. */ at: number;
  hp: number; tired: number; bribed: number;
  /** Lightning's Heart Shock on him. */
  heart: number; wipes: number; rune: number; paid: number;
  orbs: Orb[]; foes: VoidFoe[]; rocks: BigRock[]; husk: Husk | null;
  /** Who is on the button, or -1; and how much of the bridge is out. */
  button: number; bridge: number;
}

export const freshWorld = (): World => ({ phase: 1, stage: 'intro', at: 0, hp: PHASE_HP[1], tired: 0, bribed: 0, heart: 0, wipes: 0, rune: 0, paid: 0, orbs: [], foes: [], rocks: [], husk: null, button: -1, bridge: 0 });

/** Things that happened, for every machine to play out. */
export type VoidEvent = 'punch' | 'slam' | 'sweep' | 'fall' | 'bite' | 'bolt' | 'laser' | 'stomp' | 'ring'
  | 'phase' | 'open' | 'shut' | 'hit' | 'pop' | 'die' | 'wipe' | 'take' | 'freed' | 'pressed' | 'end' | 'upgrade' | 'horde' | 'revive';
const EVENTS = new Set<string>(['punch', 'slam', 'sweep', 'fall', 'bite', 'bolt', 'laser', 'stomp', 'ring', 'phase', 'open', 'shut', 'hit', 'pop', 'die', 'wipe', 'take', 'freed', 'pressed', 'end', 'upgrade', 'horde', 'revive']);

/** What a machine's own player asks of the host. */
export type VoidAsk = 'orb' | 'pay' | 'rock' | 'bribe' | 'horde' | 'mash' | 'press' | 'drop';
const ASKS = new Set<string>(['orb', 'pay', 'rock', 'bribe', 'horde', 'mash', 'press', 'drop']);

/** x, y, facing, moving, hp, max hp, down (0/1), revive 0–1, jump ms left, shield 0–1, shocks absorbed, out (0/1/2 fell). */
export type MateNums = number[];
/** What was hit (b boss, o orb, f foe, h heart), which one, how hard, a rock, and what the kits have done to its legs. */
export type Blow = [what: number, id: number, n: number, rock: number, slow: number];

export type VoidMsg =
  | { k: 'vd-go'; id: string; slots: VoidSlot[] }
  | { k: 'vd-s'; id: string; ep: number; w: number[]; o: number[]; f: number[]; r: number[]; h: number[]; b: number[] }
  | { k: 'vd-e'; id: string; a: VoidEvent; v: number[] }
  | { k: 'vd-m'; id: string; m: MateNums }
  | { k: 'vd-a'; id: string; s: number; a: number; x: number; y: number }
  | { k: 'vd-h'; id: string; h: number[] }
  | { k: 'vd-q'; id: string; a: VoidAsk; v: number[] }
  | { k: 'vd-g'; id: string; to: number; g: WoodGift }
  | { k: 'vd-gd'; id: string; n: number }
  | { k: 'vd-rv'; id: string; to: number };

export const isVoidMsg = (m: { k: string }): m is VoidMsg => m.k.startsWith('vd-');

const nums = (v: unknown, max: number): number[] => (Array.isArray(v) ? v.slice(0, max).map((n) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(-1e6, Math.min(1e6, n)) : 0)) : []);

/** Everything a message carries is checked here, before anybody acts on it. Null: not one of ours. */
export function cleanVoid(m: VoidMsg): VoidMsg | null {
  if (typeof m.id !== 'string') return null;
  const id = m.id.slice(0, 40), n = (v: unknown): number => nums([v], 1)[0];
  switch (m.k) {
    case 'vd-s': return { k: m.k, id, ep: n(m.ep), w: nums(m.w, 20), o: nums(m.o, 80), f: nums(m.f, 200), r: nums(m.r, 60), h: nums(m.h, 10), b: nums(m.b, 60) };
    case 'vd-e': return EVENTS.has(m.a) ? { k: m.k, id, a: m.a, v: nums(m.v, 40) } : null;
    case 'vd-m': return { k: m.k, id, m: nums(m.m, 14) };
    case 'vd-a': return { k: m.k, id, s: n(m.s), a: n(m.a), x: n(m.x), y: n(m.y) };
    case 'vd-h': return { k: m.k, id, h: nums(m.h, 200) };
    case 'vd-q': return ASKS.has(m.a) ? { k: m.k, id, a: m.a, v: nums(m.v, 6) } : null;
    case 'vd-gd': return { k: m.k, id, n: Math.max(0, Math.min(200, n(m.n))) };
    case 'vd-rv': return { k: m.k, id, to: n(m.to) };
    case 'vd-g': {
      const g = (m.g ?? {}) as unknown as Record<string, unknown>, out: Record<string, unknown> = {};
      for (const key of ['m', 'rg', 'rgMs', 'p', 'ms', 'pg', 'ext', 'tx', 'ty', 'fy']) if (g[key] !== undefined) out[key] = n(g[key]);
      for (const key of ['src', 'b']) if (typeof g[key] === 'string') out[key] = (g[key] as string).slice(0, 16);
      return { k: m.k, id, to: n(m.to), g: out as WoodGift };
    }
    default: return null;
  }
}

const r1 = (n: number): number => Math.round(n);
const r2 = (n: number): number => Math.round(n * 100) / 100;

export function packWorld(w: World): Pick<Extract<VoidMsg, { k: 'vd-s' }>, 'w' | 'o' | 'f' | 'r' | 'h'> {
  return {
    w: [w.phase, STAGES.indexOf(w.stage), r1(w.at), r1(w.hp), r1(w.tired), r1(w.bribed), w.heart, w.wipes, w.rune, w.paid, w.button, r2(w.bridge)],
    o: w.orbs.flatMap((o) => [o.id, r1(o.x), r1(o.y), +o.big, r1(o.fly), r1(o.age)]),
    f: w.foes.flatMap((f) => [f.id, FOE_KINDS.indexOf(f.kind), r1(f.x), r1(f.y), r1(f.hp), r1(f.max), r2(f.face), r2(f.wind)]),
    r: w.rocks.flatMap((k) => [k.id, r1(k.x), r1(k.y)]),
    h: w.husk ? [w.husk.slot, r1(w.husk.x), r1(w.husk.y), r1(w.husk.hp), w.husk.max, r2(w.husk.face), r1(w.husk.stun)] : [],
  };
}

const rows = (a: number[], n: number): number[][] => { const out: number[][] = []; for (let i = 0; i + n <= a.length; i += n) out.push(a.slice(i, i + n)); return out; };

/** Take the host's word for it. What already stands keeps where it is drawn, so it slides rather than jumps. */
export function unpackWorld(w: World, m: Extract<VoidMsg, { k: 'vd-s' }>): void {
  const [phase, stage, at, hp, tired, bribed, heart, wipes, rune, paid, button, bridge] = m.w;
  Object.assign(w, { phase: Math.max(1, Math.min(5, Math.round(phase || 1))), stage: STAGES[stage] ?? 'fight', at, hp, tired, bribed, heart, wipes, rune: Math.max(0, Math.min(4, rune || 0)), paid, button, bridge });
  w.orbs = rows(m.o, 6).map(([id, x, y, big, fly, age]) => { const was = w.orbs.find((o) => o.id === id); return { id, x: was?.x ?? x, y: was?.y ?? y, vx: x, vy: y, big: !!big, fly, age }; });
  w.foes = rows(m.f, 8).map(([id, kind, x, y, fhp, max, face, wind]) => {
    const was = w.foes.find((o) => o.id === id);
    return { id, kind: FOE_KINDS[kind] ?? 'imp', x: was?.x ?? x, y: was?.y ?? y, tx: x, ty: y, hp: fhp, max: Math.max(1, max), face, wind, cool: 0, act: 0, slow: was?.slow ?? 1, aim: 0 };
  });
  w.rocks = rows(m.r, 3).map(([id, x, y]) => ({ id, x, y }));
  const [slot, x, y, hhp, max, face, stun] = m.h;
  w.husk = m.h.length ? { slot, x: w.husk ? w.husk.x + (x - w.husk.x) * 0.5 : x, y: w.husk ? w.husk.y + (y - w.husk.y) * 0.5 : y, hp: hhp, max: Math.max(1, max), face, stun, cool: 1000 } : null;
}
