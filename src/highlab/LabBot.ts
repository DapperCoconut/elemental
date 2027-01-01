import type { KitBot } from '../elements/kits/KitModule';
import type { LabFight, LabSlot, Pt } from './LabFight';
import type { Skill } from './Skill';

/**
 * How a bot plays a lab champion it may never have seen before. Nothing here names a technique: it reads what each
 * ability would do right now and takes the best one. What the abilities make of each other comes first:
 *   - a hit that is slow to land (meteors, traps, wells) goes on an enemy already stunned, slowed or being dragged in;
 *   - Exposing and Weakening go on before the big hits, and a buff goes up when something to use it on is ready;
 *   - Executioner waits for the wounded, First Blood opens, Point Blank and Long Reach wait for their range;
 *   - a dash closes the gap for a champion who fights up close, and opens it for one who does not;
 *   - Hot Streak and Third Time are spent on hits that will land.
 */
const reach = (s: Skill): number => (s.form === 'arc' || s.form === 'ring' ? s.r + 12 : s.form === 'orbit' ? s.r + 40 : s.form === 'self' || s.form === 'minion' ? 520 : s.form === 'drop' && s.line > 0 ? s.line * s.n : s.form === 'zone' && s.follow ? s.r : s.form === 'shot' ? s.range * 0.85 : s.range);
/** The distance this champion wants to stand at, from its weapon. */
export function labBestRange(f: LabFight): number { const s = f.skill('npc', 'click'); if (!s) return 120; const r = reach(s); return s.form === 'arc' || s.form === 'ring' || r < 190 ? Math.max(38, r * 0.72) : s.far > 0 ? r * 0.8 : s.near > 0 ? Math.min(130, r * 0.5) : Math.min(330, r * 0.62); }

export function labPick(f: LabFight, b: KitBot, ultReady: boolean): { slot: LabSlot; x: number; y: number } | null {
  const t = b.target, me = b.self, w = f.woeOn(t), now = f.now, foe = t.hp / Math.max(1, t.maxHp), mine = b.hpRatio, best = labBestRange(f), melee = best < 150;
  const held = !!w && now < w.slowUntil || t.stunnedUntil > Date.now() || f.zones.some((z) => z.c.owner === 'npc' && z.c.s.pull > 0 && Math.hypot(z.x - t.x, z.y - t.y) < z.c.s.r + 20) || f.tethers.some((q) => q.c.owner === 'npc');
  const exposed = !!w && now < w.exposeUntil, away: Pt = { x: me.x + (me.x - t.x), y: me.y + (me.y - t.y) }, ready = (s: LabSlot): boolean => (s === 'q' ? ultReady : f.ready('npc', s));
  const others = (['e', 'r', 'f', 'q'] as const).filter((s) => ready(s) && (f.skill('npc', s)?.dmg ?? 0) > 6).length;
  let top: { slot: LabSlot; x: number; y: number } | null = null, score = 0.45;
  for (const slot of ['q', 'e', 'r', 'f'] as const) {
    const s = f.skill('npc', slot); if (!s || !ready(slot)) continue;
    let v = 0, x = b.aimX, y = b.aimY; const inside = b.dist < reach(s) + 18, slow = s.form === 'drop' ? s.delay > 350 : s.wind > 250 || s.form === 'trap' || s.form === 'zone';
    if (s.form === 'move') {
      const gap = s.move === 'leap' || s.dmg > 0;
      if (s.away) { v = b.dist < 130 && (!melee || mine < 0.35) ? 1.1 : 0; x = t.x; y = t.y; }
      else if (!melee && b.dist < 110 && s.dmg <= 0) { v = 1; x = away.x; y = away.y; }
      else if (melee && b.dist > best + 60 && b.dist < s.range + 70) v = 1.1; else if (gap && inside) v = 0.8;
      if (mine < 0.25 && s.dmg <= 0 && !melee) { v = 1.2; x = away.x; y = away.y; }
    } else if (s.form === 'self') {
      const guard = s.shield > 0 || s.ward > 0 || s.mirror > 0, hot = s.might > 0 || s.rush > 0;
      if (s.heal > 0) v = mine < 0.62 ? 1.2 : 0; if (guard) v = Math.max(v, b.dist < 260 && mine < 0.9 ? 0.85 : 0); if (hot) v = Math.max(v, b.dist < best + 90 && others > 0 ? 1.15 : b.dist < best + 40 ? 0.7 : 0);
    } else if (s.form === 'minion') { v = b.dist < 520 ? 1.05 : 0; if (s.minion === 'turret') { x = me.x + (t.x - me.x) * 0.35; y = me.y + (t.y - me.y) * 0.35; } }
    else if (s.form === 'orbit') v = b.dist < s.r + 80 ? 1 : 0;
    else if (inside) {
      v = 0.75; if (slow) v += held ? 0.5 : -0.15; if (s.expose > 0 && !exposed) v += 0.3; if (exposed && s.dmg > 12) v += 0.3; if (s.pull > 0 && !held && others > 1) v += 0.35;
      if (s.low > 0.3) v += foe < 0.34 ? 0.6 : -0.2; if (s.fresh > 0) v += foe > 0.85 ? 0.4 : 0; if (s.far > 0) v += b.dist > 260 ? 0.25 : -0.2; if (s.near > 0) v += b.dist < 110 ? 0.25 : -0.2; if (s.hurt > 0) v += (1 - mine) * 0.4; if (s.leech > 0 && mine < 0.6) v += 0.25; if (s.cost > 0 && mine < 0.25) v -= 0.6;
      if (s.form === 'trap') { x = me.x + (t.x - me.x) * 0.7; y = me.y + (t.y - me.y) * 0.7; } if (s.form === 'zone' || s.form === 'drop') { x = t.x; y = t.y; }
    }
    if (slot === 'q' && v > 0) v += foe < 0.4 || s.form === 'self' || s.form === 'minion' || held ? 0.4 : -0.1;
    if (v > score) { score = v; top = { slot, x, y }; }
  }
  return top;
}
export function labClickRange(f: LabFight): number { const s = f.skill('npc', 'click'); return s ? reach(s) + 14 : 60; }
