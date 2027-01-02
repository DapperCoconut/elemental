import { Sfx } from '../../audio';
import type { TradeHost } from '../../isles/trades/TradeWorld';
import { drawToken } from '../../isles/trades/TradeArt';
import * as Save from '../../isles/IslesSave';
import type { Row } from '../../isles/world/Counters';
import { getEquippedFocus } from '../../data/PlayerData';
import { can, needText } from '../Ladders';
import { elite } from '../Lists';
import { getMat, xpAt } from '../Materials';
import { deedCount } from '../Deeds';
import { listOf, pay } from '../Pay';
import { bonus, doneToday, gain, keep, matCount, SK, today, tool } from '../Skills';
import { DEEP_FROM, floorTier, guardOn, type MineDef, MINE_LIST, MINES, isGuardFloor } from './Mines';
import type { DigHub } from './DigKit';

/** The way down into a mine: where to start from, what is there, and the ore cart. */

const beaten = (m: MineDef, floor: number): boolean => deedCount(`guard:${m.id}:${floor}`) > 0;
/** Which mine has the Mother Vein today: one you have been down, and it changes with the date. */
export function motherOf(): MineDef | undefined { if (!can('vein-mother')) return undefined; const list = MINE_LIST.filter((m) => beaten(m, 3)); return list[(today() * 7) % Math.max(1, list.length)]; }
/** The lift stops past every guardian that is down. */
export function starts(m: MineDef): number[] { const out = [1]; for (let f = 3; f < m.floors; f += 3) if (beaten(m, f) && (f + 1 < DEEP_FROM || can('deep'))) out.push(f + 1); return out; }

// ── The cart: it digs a mine you have cleared, at a quarter of your pace, until it is full ─────

const HOUR = 3_600_000, CART = 9;
const cartFull = (): number => (elite('electricity') ? 12 : 8);
export const cartAt = (): string | undefined => Object.keys(SK().left).find((k) => k.startsWith('cart:'))?.slice(5);
export const cartHours = (): number => { const at = cartAt(); return at ? Math.max(0, Math.min(cartFull(), (Date.now() - SK().left[`cart:${at}`]) / HOUR)) : 0; };
export function emptyCart(): string {
  const at = cartAt(), h = cartHours(), m = at ? MINES[at] : undefined;
  if (!m || h < 0.2) return 'There is nothing in it yet.';
  const n = Math.round(h * CART * bonus('mining')), sum = m.ores.reduce((s, [, w]) => s + w, 0), got = m.ores.map(([id, w]) => `good:${id}:${Math.round(n * w / sum)}`).filter((t) => !t.endsWith(':0'));
  SK().left[`cart:${at}`] = Date.now(); keep(); gain('mining', xpAt(m.tier, n * 0.6)); Sfx.play('ui-purchase');
  return got.length ? `${listOf(pay(got))}.` : 'There is nothing in it yet.';
}

export function openMine(h: TradeHost, site: string): void {
  const m = MINES[site], held = SK().dig;
  // A run that never reached the top: the haul is waiting at the lift.
  if (held) { const got = pay(held.haul.flatMap((t) => t.split('|')).filter(Boolean)); SK().dig = null; keep(); if (got.length) h.say([`Left at the lift: ${listOf(got)}.`]); }
  if (h.party()) { h.say(['The mine only takes one at a time. Go down when you are on your own.']); Sfx.play('ui-denied'); return; }
  const go = (floor: number): void => {
    const s = Save.S(); h.ledger.close(); Sfx.play('gear-turn');
    h.leave('ArenaScene', { elementId: s.element, enemyElementId: 'fire', difficulty: 1, playerFocus: getEquippedFocus(s.element), hub: { mode: 'dig', site, floor, area: h.def.id, pos: { x: Math.round(h.at().x), y: Math.round(h.at().y) } } satisfies DigHub });
  };
  const kegs = matCount('keg'), pouch = 4 + tool('pouch') * 2 + (SK().bought.includes('kegs') ? 4 : 0);
  const down = (): Row[] => [
    ...starts(m).map((f): Row => ({
      icon: '', draw: (g, x, y, r) => drawToken(g, `good:${m.ores[Math.min(m.ores.length - 1, f > 6 ? 1 : 0)][0]}`, x, y, r), name: f === 1 ? 'From the top' : `From floor ${f}`, right: m.dark <= f ? 'DARK' : '', rightColor: '#a89ad0',
      detail: [m.how, '', `On the way: ${m.ores.slice(0, 3).map(([id]) => getMat(id)!.name).join(', ')}.`, `Floor ${f + 2 - ((f + 2) % 3)}: ${guardOn(m, f + 2 - ((f + 2) % 3)).name}${beaten(m, f + 2 - ((f + 2) % 3)) ? ', beaten before' : ''}.`, '', ...(m.dark <= f + 2 && (!tool('lamp') || !can('lamp')) ? ['It is dark down there, and you have no lamp.', ''] : []), ...(can('keg') ? [`Kegs: ${Math.min(kegs, pouch)} of ${pouch} in the pouch.`, ''] : []), 'Take the lift up whenever you like and keep it all. Fall, and you keep half.'],
      verb: 'GO DOWN', act: () => { go(f); return null; },
    })),
    ...(m.floors >= DEEP_FROM && !can('deep') && beaten(m, 6) ? [{ icon: '', draw: (g, x, y, r) => drawToken(g, 'tool:pickaxe', x, y, r), name: 'Floors 7 to 12', right: needText('deep'), dim: true, verb: null, detail: ['Propped open once you know how.'] } satisfies Row] : []),
  ];
  const about = (): Row[] => {
    const rows: Row[] = Object.entries(Object.fromEntries(m.ores)).map(([id]): Row => { const d = getMat(id)!; return { icon: '', draw: (g, x, y, r) => drawToken(g, `good:${id}`, x, y, r), name: d.name, right: `${SK().ever[id] ?? 0} dug`, verb: null, detail: [d.text, '', `You have ${matCount(id)}.`, '', d.tier > Math.max(1, tool('pickaxe')) ? `Hard for your pickaxe. Tier ${d.tier} wants a better one.` : 'Your pickaxe is good for it.'] }; });
    for (let f = 3; f <= Math.min(12, m.floors); f += 3) if (isGuardFloor(f)) { const k = guardOn(m, f); rows.push({ icon: '', draw: (g, x, y, r) => drawToken(g, 'good:eatertooth', x, y, r), name: `Floor ${f}: ${k.name}`, right: beaten(m, f) ? 'BEATEN' : '', rightColor: '#9dffb0', verb: null, detail: [`Guards floor ${f}. Tier ${floorTier(m, f)}.`, '', 'Getting it to do your digging is half the trick: what it charges into breaks.', '', 'The first time pays Marks and a crate, and the lift stops past it from then on.'] }); }
    return rows;
  };
  const cart = (): Row[] => { const at = cartAt(), here = at === m.id, hours = cartHours(); return [{ icon: '', draw: (g, x, y, r) => drawToken(g, 'good:brasslode', x, y, r), name: here ? 'The cart is working here' : at ? `The cart is at ${MINES[at].name}` : 'An ore cart', right: at ? `${Math.round(hours / cartFull() * 100)}% full` : '', detail: [`It digs a mine's ordinary ore by itself and is full after ${cartFull()} hours.`, '', beaten(m, 3) ? 'Empty it here, or from any other mine.' : 'It needs the guardian of floor 3 gone first.'], verb: at && hours > 0.2 ? 'EMPTY IT' : here ? null : beaten(m, 3) ? 'PUT IT HERE' : null, act: () => { if (at && hours > 0.2) return emptyCart(); for (const k of Object.keys(SK().left)) if (k.startsWith('cart:')) delete SK().left[k]; SK().left[`cart:${m.id}`] = Date.now(); keep(); Sfx.play('train-horn'); return 'Off it goes.'; } }]; };
  const mother = motherOf();
  if (mother?.id === m.id && !doneToday('mother')) h.say(['The Mother Vein is in this mine today, on floor 4 or below.']);
  h.ledger.open(m.name.replace(/^the /, '').toUpperCase(), [{ label: 'THE WAY DOWN', rows: down }, { label: 'WHAT IS THERE', rows: about }, ...(can('cart') ? [{ label: 'CART', rows: cart }] : [])], m.look.glow);
}
