import type { Fighter } from '../../../../entities/Fighter';
import type { Husk } from '../../../Husk';
import { isleHusk, type Host, type Rule, type View } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { blindfold, gong, ripples } from './art';

/** What a room does with sound. */
export interface DinData {
  /** Gongs: ring one and they all go to it. Two at most. */
  gongs?: Pt[];
  /** How well the place carries: snow swallows it, stone gives it back. */
  carry?: number;
  /** He is listening to something else in here: no din. */
  still?: boolean;
}
const data = (v: View): DinData => (v.def.data ?? {}) as DinData;
const DEAF = isleHusk('sound', 'shusher'), SOPRANO = isleHusk('sound', 'soprano'), MAESTRO = isleHusk('sound', 'conductor');
/** They hear you breathe from here. */
const BREATH = 150;
const ROUSED = 7, REST = 13, GONG = 4;
/** What one of them dying costs, in din. */
const DEATH = 0.068;

/** Host only: what each of them had left a moment ago, and where everybody's feet were. */
const hps = new WeakMap<Husk, number>(), feet = new WeakMap<Fighter, { x: number; y: number; v: number }>();

/** Make a noise. `loud`: 0.3 running, 1 a fight, 4 a gong; the loudest thing lately is what they walk to. `din`: how much nearer it brings the lot of them. */
export function cry(h: Host, x: number, y: number, loud: number, din = 0): void {
  const w = h.isle;
  if (w.length < 5) return;
  if (loud >= w[3]) { w[1] = x; w[2] = y; w[3] = loud; }
  if (din && w[4] <= 0) w[0] = Math.min(1, w[0] + din * (data(h).carry ?? 1));
}
/** How loud the last thing still is. */
export const loudness = (v: View): number => v.isle[3] ?? 0;

/** THEY HUNT BY EAR. `v`: [din 0–1, where the noise was (x, y), how loud it still is, roused (s), then each gong's rest (s)]. */
export const din: Rule = {
  begin: (h) => { h.v.push(0.08, h.def.enter.x, h.def.enter.y, 0.6, 0, 0, 0); },
  tick: (h) => {
    const v = h.v, d = data(h);
    v[3] = Math.max(0, v[3] - h.dt * 0.45);
    for (const i of [5, 6]) v[i] = Math.max(0, v[i] - h.dt);
    for (const k of h.husks) {
      const was = hps.get(k); hps.set(k, k.hp);
      if (was === undefined || was - k.hp < 0.5 || k.variant.isBoss) continue;
      const p = h.nearest(k.x, k.y, 340) ?? k;
      cry(h, p.x, p.y, 1, ((was - Math.max(0, k.hp)) / k.maxHp) * DEATH);
    }
    for (const p of h.people) {
      const f = feet.get(p.f) ?? { x: p.x, y: p.y, v: 0 }, now = Math.hypot(p.x - f.x, p.y - f.y) / Math.max(0.004, h.dt);
      f.v += (Math.min(400, now) - f.v) * 0.2; f.x = p.x; f.y = p.y; feet.set(p.f, f);
      if (f.v > 120) { if (v[3] < 0.3) cry(h, p.x, p.y, 0.3); v[0] = Math.min(1, v[0] + h.dt * 0.0035); }
    }
    if (d.still) { v[0] = 0; return; }
    if (v[4] > 0) { v[4] = Math.max(0, v[4] - h.dt); v[0] = Math.max(0.12, v[0] - h.dt * 0.125); return; }
    if (v[0] < 1) { v[0] = Math.max(0, v[0] - h.dt * 0.032); return; }
    v[4] = ROUSED; h.sfx('screech', 0.6); h.fx('roused', v[1], v[2]);
    for (let i = 0; i < (h.party === 1 ? 1 : 3); i++) h.summon(i ? null : SOPRANO);
  },
  killed: (h, k) => {
    const was = hps.get(k) ?? 0, p = h.nearest(k.x, k.y, 340) ?? k;
    cry(h, p.x, p.y, 1, Math.min(1, was / k.maxHp) * DEATH); hps.delete(k);
    // The last thing she does is hit the note.
    if (k.variant.id === SOPRANO) { cry(h, k.x, k.y, 2.4, 0.05); h.fx('high', k.x, k.y); h.sfx('screech', 0.35); }
  },
  focus: (v, _who, see) => (data(v).gongs ?? []).forEach((q, i) => { if (v.v[5 + i] <= 0) see(90 + i, q.x, q.y, 'Ring the gong. They will go to it', 0, 62); }),
  use: (h, key, p) => {
    const i = key - 90, q = data(h).gongs?.[i];
    if (!q || h.v[5 + i] > 0 || !(p.tap || p.bot)) return;
    h.v[5 + i] = REST; cry(h, q.x, q.y, GONG, 0.04); h.sfx('clang', 0.9); h.sfx('anvil', 0.5); h.fx('gong', q.x, q.y);
  },
  // A bot with nothing better to do rings one when somebody else is being crowded.
  jobs: (h, p) => !p.bot ? [] : (data(h).gongs ?? []).flatMap((q, i) => {
    if (h.v[5 + i] > 0 || h.v[3] > 2) return [];
    const mobbed = h.people.some((o) => o.id !== p.id && Math.hypot(o.x - q.x, o.y - q.y) > 240 && h.husks.filter((k) => Math.hypot(k.x - o.x, k.y - o.y) < 190).length >= 3);
    return mobbed ? [{ key: `gong${i}`, x: q.x, y: q.y + 8, work: true }] : [];
  }),
  lure: (h, k) => {
    const v = h.v;
    // The wardens in the earmuffs heard nothing. They still have their eyes.
    if (k.variant.id === DEAF || k.variant.id === MAESTRO || v[4] > 0 || data(h).still) return null;
    if (v[3] < 2 && h.nearest(k.x, k.y, BREATH)) return null;
    return v[3] >= 2 && h.nearest(k.x, k.y, 58) ? null : { x: v[1], y: v[2] };
  },
  pace: (h, k) => (k.variant.id === DEAF || k.variant.id === MAESTRO || data(h).still ? 1 : h.v[4] > 0 ? 1.28 : h.v[3] < 0.12 && !h.nearest(k.x, k.y, BREATH) ? 0.5 : 1),
  gauge: (v) => {
    const [n, , , , up] = v.v;
    if (data(v).still || n === undefined) return null;
    if (up > 0) return { label: `THEY ALL HEARD THAT ${Math.ceil(up)}s`, k: up / ROUSED, color: 0xff5a4a, urgent: true };
    return { label: n > 0.72 ? 'TOO LOUD. HUSH!' : n > 0.38 ? 'THEY ARE LISTENING' : 'QUIET', k: n, color: n > 0.72 ? 0xff7a4a : n > 0.38 ? 0xe8b84a : 0x9ab8d8, urgent: n > 0.72 };
  },
  paint: ({ g, hi, v, t, ring }) => {
    const [n, x, y, loud, up] = v.v, d = data(v);
    if (n === undefined) return;
    if (loud > 0.05 && !d.still) ripples(g, x, y, t, loud, up > 0 ? 0xff6a5a : loud > 2 ? 0xffd878 : 0xe8ddf0);
    (d.gongs ?? []).forEach((q, i) => { const rest = v.v[5 + i] ?? 0, on = rest > REST - 5; if (rest <= 0) ring(q.x, q.y + 6, 34, 0xe8b84a); gong(g, hi, q.x, q.y, 1 - rest / REST, on ? Math.sin(t * 13) * ((rest - REST + 5) / 5) : 0); });
    for (const k of v.husks) if (k.variant.id !== DEAF && k.variant.id !== MAESTRO) blindfold(hi, k.x, k.y - 5 * k.sizeMult, 17 * k.sizeMult, t);
  },
  onFx: (kind, [x, y]) => ({ ms: kind === 'gong' ? 1100 : kind === 'roused' ? 1300 : 600, paint: ({ hi }, k) => {
    const c = kind === 'gong' ? 0xffd878 : kind === 'roused' ? 0xff6a5a : 0xf0d8ff, far = kind === 'gong' ? 420 : kind === 'roused' ? 640 : 150;
    for (let i = 0; i < 3; i++) { const q = Math.max(0, Math.min(1, k * 1.35 - i * 0.16)); if (q <= 0) continue; hi.lineStyle(9 * (1 - q) + 1, c, 0.75 * (1 - q)); hi.strokeEllipse(x, y, far * 2 * q, far * 1.5 * q); }
  } }),
};
