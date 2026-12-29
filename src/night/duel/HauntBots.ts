import { SIDES, type Side } from '../Night';
import { FIVE, MAX_OUT, type HauntNight } from './HauntNight';

/** The two seats of a haunted night, played by a bot of level 0 to 4: the hands in the office, and the one who sends the five. */

const HANDS = [
  { slow: 2.5, pace: 1.15, slip: 0.34 }, { slow: 2.2, pace: 1, slip: 0.28 }, { slow: 1.95, pace: 0.88, slip: 0.24 },
  { slow: 1.75, pace: 0.76, slip: 0.2 }, { slow: 1.5, pace: 0.66, slip: 0.17 },
];

/**
 * In the chair. It acts only on what can be seen or heard, `slow` seconds after it could be, one act every `pace`
 * seconds; now and then (`slip`) something goes unnoticed for a while.
 */
export function hands(level: number, rand: () => number = Math.random): (n: HauntNight, dt: number) => void {
  const { slow, pace, slip } = HANDS[Math.max(0, Math.min(4, Math.round(level)))], since: Record<string, number> = {};
  let busy = 0, peek = 0;
  const seen = (k: string, on: boolean, t: number): boolean => { if (!on) { delete since[k]; return false; } since[k] ??= t + (rand() < slip ? 2 + rand() * 3 : 0); return t - since[k] >= slow; };
  return (n, dt) => {
    const [tall, run, crawl, girls, moth] = n.pack, t = n.t; busy -= dt;
    const act = (f: () => void): void => { f(); busy = pace; };
    if (n.out) return;
    const running = seen(`run${run.run?.side}`, !!run.run, t), stands = seen(`tall${tall.at}`, !!tall.at, t), vent = seen(`vent${crawl.grate}`, crawl.active && crawl.near > 0.1, t), giggle = seen(`girls${girls.real}`, !!girls.real, t), wings = seen('moth', moth.inside, t);
    for (const s of SIDES) { if (run.run?.side !== s) delete since[`run${s}`]; if (tall.at !== s) delete since[`tall${s}`]; if (girls.real !== s) delete since[`girls${s}`]; }
    for (const g of [0, 1, 2]) if (g !== crawl.grate) delete since[`vent${g}`];
    if (peek > 0) { peek -= dt; if (peek <= 0) { for (const s of SIDES) n.light(s, false); if (girls.real && !n.doors[girls.real].shut) act(() => n.door(girls.real!, true)); } return; }
    if (busy > 0) return;
    if (running && !n.doors[run.run!.side].shut) return act(() => n.door(run.run!.side, true));
    if (stands && !n.doors[tall.at!].shut) return act(() => n.door(tall.at!, true));
    if (vent && n.heatReady) return act(() => { n.heat(crawl.grate); });
    if (giggle && !n.doors[girls.real!].shut) { n.light(girls.real!, true); peek = pace; return; }
    if (wings && n.lamp) return act(() => n.switchLamp(false));
    if (!moth.inside && !n.lamp) return act(() => n.switchLamp(true));
    for (const s of SIDES) if (n.doors[s].shut && tall.at !== s && run.run?.side !== s && girls.real !== s && t - n.doors[s].at > 0.9) return act(() => n.door(s, false));
  };
}

const MIND = [{ every: 3, out: 1, trick: 0 }, { every: 2.3, out: 2, trick: 0.15 }, { every: 1.7, out: 2, trick: 0.4 }, { every: 1.2, out: 3, trick: 0.65 }, { every: 0.85, out: 3, trick: 0.85 }];

/** At the map. The better ones wait for a door to shut and send the other way. */
export function director(level: number, rand: () => number = Math.random): (n: HauntNight, dt: number) => void {
  const { every, out, trick } = MIND[Math.max(0, Math.min(4, Math.round(level)))]; let next = 1.2; const tried: Record<string, number> = {};
  const other = (s: Side): number => (s === 'left' ? 1 : 0);
  return (n, dt) => {
    const [tall, run, crawl, girls] = n.pack;
    // Each trick is weighed once an outing, a beat after it could be played.
    const once = (k: string, on: boolean, wait: number): boolean => { if (!on) { delete tried[k]; return false; } tried[k] ??= wait; if (tried[k] <= 0) return false; tried[k] -= dt; return tried[k] <= 0 && rand() < trick; };
    if (once('run', !!run.run && n.doors[run.run.side].shut, 0.25)) n.order('sprinter', other(run.run!.side));
    if (once('tall', !!tall.at && n.doors[tall.at].shut, 0.7)) n.order('longlegs', other(tall.at!));
    if (once('girls', !!girls.real, 1.4)) n.order('twins', other(girls.real!));
    if (once('vent', crawl.active, 2.2)) n.order('skitter', (crawl.grate + 1 + Math.floor(rand() * 2)) % 3);
    next -= dt; if (next > 0) return; next = every * (0.7 + rand() * 0.6);
    if (n.outNow >= Math.min(out, MAX_OUT)) return;
    const able = FIVE.filter((id, i) => n.pack[i].ready >= 1); if (!able.length) return;
    const who = able[Math.floor(rand() * able.length)];
    const open = SIDES.filter((s) => !n.doors[s].shut), side = open.length === 1 && rand() < 0.3 + trick ? other(open[0] === 'left' ? 'right' : 'left') : rand() < 0.5 ? 0 : 1;
    n.order(who, who === 'skitter' ? Math.floor(rand() * 3) : who === 'lightsout' ? 0 : side);
  };
}
