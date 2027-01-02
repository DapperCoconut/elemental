import { Sfx } from '../../audio';
import * as Save from '../../isles/IslesSave';
import { MATS, missing, shipFaults, shipStats, TIERS } from '../../isles/sea/ShipBlocks';
import type { Row } from '../../isles/world/Counters';
import { deedCount } from '../Deeds';
import { can, needText } from '../Ladders';
import { drawMat, drawToolIcon } from '../MatArt';
import { costText, enough, listOf } from '../Pay';
import { doneToday, markToday, SK, tool } from '../Skills';
import { drawGulper, drawSailor } from './GulperArt';
import { ISLETS, markIslet, unknownNear } from './Islets';
import { type G } from './Parts';
import { getPower, POWERS, powerAt, powerCost, setPower } from './Powers';
import { drawHaul } from './TokenArt';
import { bounty, CREW, crewAt, cargoes, crewPrice, claimBounty, destOf, dropCargo, hire, known, lodestarChart, mayRun, portOf, takeCargo, takeTrawl, trawled } from './TradeRules';
import { SIDE_SEAS, shutOut } from './Waters';
import { drawWreck } from './WreckArt';
import { bestFor, patchBill } from './Yardwork';
import type { Yard } from './Yards';

/** The pages of a dock's and a quay's book that are about the sea. */

type Draw = NonNullable<Row['draw']>;
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
const toolDraw = (id: string, l = 2): Draw => (g, x, y, r) => drawToolIcon(g, id, x, y, r, l);
const wait = (ms: number): string => { const m = Math.max(1, Math.ceil(ms / 60000)); return m > 90 ? `${Math.round(m / 60)} h` : `${m} min`; };
const cratePic = (hot: boolean): Draw => (g, x, y, r) => { g.fillStyle(0x1e120a, 1); g.fillRect(x - r, y - r * 0.8, r * 2, r * 1.6); g.fillStyle(hot ? 0x4a3a5a : 0xa8743a, 1); g.fillRect(x - r * 0.88, y - r * 0.68, r * 1.76, r * 1.36); g.lineStyle(2, 0x1e120a, 1); g.lineBetween(x - r * 0.88, y - r * 0.68, x + r * 0.88, y + r * 0.68); g.fillStyle(hot ? 0xff6a8a : 0xffe08a, 1); g.fillCircle(x, y, r * 0.26); };

/** What is in the hold, and what wants taking somewhere. `cast`: put to sea with it at once, where that can be done. */
export function cargoRows(isle: string, court?: string, cast?: () => void): Row[] {
  if (!can('cargo')) return [{ icon: '', draw: cratePic(false), name: 'Cargo', right: needText('cargo'), detail: ['Take a cargo at one dock and land it at another.'], verb: null, dim: true }];
  const c = SK().cargo, d = c && destOf(c.to), rows: Row[] = [], go = (): null => { cast?.(); return null; };
  if (c && d) {
    const left = (c.until < 0 ? -c.until * 1000 : c.until - Date.now()) / 1000;
    rows.push({ icon: '', draw: cratePic(!!c.hot), name: `Aboard: ${c.what}`, right: `to ${d.name}`, rightColor: '#ffe08a', detail: [`Pays ${Math.round(c.pay * (left > 0 ? 1.5 : 1))} coins, and something from the sea.`, '', c.until < 0 ? `You have ${clock(left)} from the moment you sail.` : left > 0 ? `${clock(left)} left for the quick price.` : 'Late. It still pays the plain price.', ...(c.hot ? ['', 'Patrols will look for it. Stay out of their light.'] : []), '', 'The chart shows where it goes. Sail up and press E.'], verb: cast ? 'SET SAIL' : null, act: go });
    rows.push({ icon: '', draw: cratePic(false), name: 'Put it back', right: '', detail: ['Leave the cargo here. Nobody minds.'], verb: 'LEAVE IT', act: () => { dropCargo(); return 'Back on the quay.'; } });
    return rows;
  }
  const list = cargoes(isle, court), fault = shipFaults(Save.S().boat.cells)[0];
  for (const o of list) rows.push({
    icon: '', draw: cratePic(o.hot), name: `${o.what} to ${o.to.name}`, right: `${Math.round(o.coins * 1.5)} coins`, rightColor: o.hot ? '#ff9ab0' : '#ffd27a',
    detail: [`${Math.round(o.coins * 1.5)} coins if it lands within ${clock(o.secs)}, ${o.coins} after that.`, 'Something from the sea comes with it.', ...(o.hot ? ['', 'Smuggled. Patrols will be out on the way. If one comes alongside, the cargo is lost and nothing else.'] : []), ...(fault ? ['', fault] : [])],
    verb: fault ? null : 'TAKE IT', act: () => { if (!takeCargo(o)) return null; Sfx.play('ui-confirm'); return 'Aboard. The clock starts when you sail.'; },
  });
  if (!rows.length) rows.push({ icon: '', draw: cratePic(false), name: 'Nothing waiting', right: '', detail: ['New cargo comes in every hour.'], verb: null });
  if (!mayRun('smuggle', court) && can('smuggle')) rows.push({ icon: '', draw: cratePic(true), name: 'Smuggling', right: 'The Cloak Landing', detail: ['The first run starts at the Cloak Court, on Fangmire. After that every dock has some.'], verb: null, dim: true });
  return rows;
}

export function trawlRows(isle: string): Row[] {
  const h = trawled();
  if (SK().crew < 3 || !can('crew')) return [];
  return [{ icon: '', draw: toolDraw('net', 2), name: 'The crew\'s nets', right: h === null ? 'NO NET ABOARD' : `${Math.floor(h)} h`, rightColor: h && h >= 1 ? '#9dffb0' : '#a08a7a', detail: ['While you are away the crew trawl, up to a working day of it.', '', h === null ? 'The ship needs a net.' : h < 1 ? 'Nothing worth landing yet.' : 'The nets are full enough to land.'], verb: h && h >= 1 ? 'LAND IT' : null, act: () => { const l = takeTrawl(isle); if (l.length) Sfx.play('reward-big'); return l.join('   '); } }];
}

/** The ship herself: what she is, and what she still needs. */
export function shipRows(y: Yard, h: { sail(): void; yard(): void }): Row[] {
  const b = Save.S().boat, st = shipStats(b.cells, b.upgrades), fault = shipFaults(b.cells)[0], gone = missing(b).length, bill = patchBill(b), n = Object.keys(b.cells).length;
  const ship: Draw = (g, x, yy, r) => { g.fillStyle(0x2a1a0e, 1); g.fillPoints([{ x: x - r, y: yy }, { x: x + r, y: yy }, { x: x + r * 0.6, y: yy + r * 0.7 }, { x: x - r * 0.7, y: yy + r * 0.7 }] as Phaser.Geom.Point[], true); g.lineStyle(2, 0x2a1a0e, 1); g.lineBetween(x, yy, x, yy - r); g.fillStyle(y.sail, 1); g.fillTriangle(x + 2, yy - r, x + 2, yy - r * 0.15, x + r * 0.85, yy - r * 0.15); };
  const rows: Row[] = [{ icon: '', draw: ship, name: 'Set sail', right: fault ? 'NOT READY' : `${n} blocks`, rightColor: fault ? '#e08a7a' : '#9dffb0', detail: [fault ?? `Hull ${st.hull}. Speed ${Math.round(st.speed)}. Hold ${st.hold.toFixed(1)}.`, '', y.rule], verb: fault ? null : 'CAST OFF', act: () => { h.sail(); return null; } },
    { icon: '', draw: toolDraw('winch', 1), name: 'The shipyard', right: TIERS[b.tier].name, detail: ['Build her block by block, or from a blueprint. Everything is made from materials, as at the workbench.', ...(y.half ? ['', `Half the materials here: ${listOf([...y.half].map((p) => ({ wood: 'Wood', scrap: 'Scrap', refined: 'Refined metal', mast: 'Masts', engine: 'Engines', net: 'Nets', cannon: 'Cannons', yard: 'Bigger yards' } as Record<string, string>)[p]))}.`] : [])], verb: 'BUILD', act: () => { h.yard(); return null; } }];
  if (gone) rows.push({ icon: '', draw: toolDraw('pouch', 1), name: 'Patch her up', right: bill.ok ? 'READY' : 'SHORT', rightColor: bill.ok ? '#9dffb0' : '#e08a7a', detail: [`${gone} pieces are missing. The yard can put them back with:`, ...(bill.needs.length ? bill.needs.map(costText) : ['what you have in stock'])], verb: 'GO', act: () => { h.yard(); return null; } });
  rows.push(...SIDE_SEAS.map((s): Row => { const why = shutOut(s); return { icon: '', draw: (g, x, yy, r) => { g.fillStyle(s.water, 1); g.fillCircle(x, yy, r); g.lineStyle(2, s.color, 1); g.strokeCircle(x, yy, r); g.beginPath(); g.moveTo(x - r * 0.6, yy); g.lineTo(x - r * 0.2, yy - r * 0.25); g.lineTo(x + r * 0.2, yy + r * 0.2); g.lineTo(x + r * 0.6, yy - r * 0.05); g.strokePath(); }, name: s.name, right: why ? 'SHUT' : 'OPEN', rightColor: why ? '#a08a7a' : '#9dffb0', detail: [why ?? s.welcome, '', `Tier ${s.tier}.`], verb: null, dim: !!why }; }));
  return rows;
}

/** The one thing each court's quay is for. */
export function specialRows(y: Yard, cast: () => void): Row[] {
  const s = SK(), go = (verb = 'CAST OFF'): Pick<Row, 'verb' | 'act'> => (shipFaults(Save.S().boat.cells).length ? { verb: null } : { verb, act: () => { cast(); return null; } });
  const head = (id: string, name: string, draw: Draw, right: string, detail: string[], more: Partial<Row> = {}): Row => ({ icon: '', draw, name, right, detail, verb: null, dim: !can(id), ...more, ...(can(id) ? {} : { right: needText(id), verb: null }) });
  switch (y.court) {
    case 'boilerworks': { const left = (s.left['wreck:boilerworks'] ?? 0) + 3600_000 - Date.now(); return [head('wreck', 'The wreck off the point', (g, x, yy, r) => drawWreck(g, 'small', x, yy + r * 0.2, 0.3, r * 2.2, 5, 0, 1, 1, false), left > 0 ? wait(left) : 'FULL', ['It fills again every hour, with the best your winch can lift.', '', 'Sail out. The chart shows it right by the isle.'], left > 0 ? { rightColor: '#d8ccb8' } : { rightColor: '#9dffb0', ...go() }), head('wreck', 'Wrecks stripped', toolDraw('winch', Math.max(1, tool('winch'))), `${deedCount('wreck')}`, ['Hold to winch. Keep the strain in the green, and ease off before the red.', 'A swell pulls too: it can be seen coming along the bar.'])]; }
    case 'sailmaker': return [head('current', 'The long current', (g, x, yy, r) => { g.lineStyle(3, 0x7af0ff, 1); for (const k of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(x - r, yy + k * r); g.lineTo(x - r * 0.3, yy + (k - 0.3) * r); g.lineTo(x + r * 0.3, yy + (k + 0.25) * r); g.lineTo(x + r, yy + k * r); g.strokePath(); } }, 'OFF THE BOW', ['It starts a few lengths from this quay, and runs longer than most. Sail ring to ring, and take the cache at the last.'], go()), head('current-great', 'The Great Current', (g, x, yy, r) => { g.lineStyle(4, 0xffd24a, 1); g.strokeCircle(x, yy, r * 0.8); g.lineStyle(2, 0xffffff, 1); g.strokeCircle(x, yy, r * 0.5); }, doneToday('great-current') ? 'RIDDEN TODAY' : 'RUNNING', ['Once a day, round half the sea.'], doneToday('great-current') ? {} : go()), head('current', 'Currents finished', toolDraw('shiplamp', 1), `${deedCount('current')}`, ['A dark current only shows in a Ship\'s Lantern, from any workbench.'])];
    case 'heartwood': { const next = unknownNear(portOf(y.isle)), had = doneToday('heartwood-chart'), all = ISLETS.filter((i) => known(i.id)).length; return [{ icon: '', draw: toolDraw('compass', 1), name: 'Ask the foresters', right: had ? 'TOMORROW' : next ? 'READY' : 'ALL KNOWN', rightColor: had || !next ? '#a08a7a' : '#9dffb0', detail: ['Once a day they mark an island you have not found, the nearest first.', '', `${all} of ${ISLETS.length} known.`], verb: had || !next ? null : 'ASK', act: () => { if (!next || doneToday('heartwood-chart')) return null; markToday('heartwood-chart'); markIslet(next.id); Sfx.play('unlock'); return `${next.name} is on your chart.`; } }, ...ISLETS.filter((i) => known(i.id)).map((i): Row => ({ icon: '', draw: (g, x, yy, r) => { g.fillStyle(s.isles.includes(i.id) ? 0xffd24a : 0xe8d4a0, 1); g.fillEllipse(x, yy + r * 0.4, r * 1.8, r * 0.8); g.fillStyle(0x3a8a4a, 1); g.fillCircle(x, yy - r * 0.1, r * 0.55); }, name: i.name, right: s.isles.includes(i.id) ? 'LANDED' : 'MARKED', detail: [i.text], verb: null }))]; }
    case 'stormeye': return [head('race', 'Race the buoys', (g, x, yy, r) => { for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) { g.fillStyle((a + b) % 2 ? 0xffffff : 0x1a1a22, 1); g.fillRect(x - r + a * r * 0.5, yy - r * 0.75 + b * r * 0.5, r * 0.5, r * 0.5); } }, doneToday('stormeye-gold') ? 'GOLD TODAY' : 'DOUBLE PAY', ['The pontoon with the checkered flag lies off this isle. Bring her up to it and press E.', '', 'A new course every day. Each medal pays in full once a day, and the first gold here pays double.', ...(deedCount('race') ? ['', 'Other isles have a course of their own now.'] : ['', 'Finish one here, and the other isles lay out a course too.'])], go()), ...(s.n['race:air'] ? [{ icon: '', draw: toolDraw('rigging', 1), name: 'Your best here', right: `${(s.n['race:air'] / 1000).toFixed(1)} s`, detail: ['The course changes every day.'], verb: null }] : [])];
    case 'forge': return (['scrap', 'refined'] as const).map((p): Row => { const u = bestFor(p, y.court); return { icon: '', draw: (g, x, yy, r) => drawHaul(g, `part:${p}`, x, yy, r), name: `${MATS[p].name}, ${u.r.makes.split(':')[2]} blocks`, right: u.ok ? 'READY' : 'SHORT', rightColor: u.ok ? '#9dffb0' : '#e08a7a', detail: [MATS[p].text, '', 'Here they take half:', ...u.r.needs.map((t) => { const [k, a, n] = t.split(':'); return costText(`${k}:${a}:${Math.ceil(Number(n) / 2)}`); }), ...(u.why ? ['', u.why] : []), '', 'Made in the shipyard, under SHIP.'], verb: null }; });
    case 'lodestar': return [head('chart', 'Today\'s treasure chart', (g, x, yy, r) => { g.fillStyle(0xe8d4a0, 1); g.fillRect(x - r, yy - r * 0.75, r * 2, r * 1.5); g.lineStyle(3, 0xd8342a, 1); g.lineBetween(x - 4, yy - 4, x + 6, yy + 6); g.lineBetween(x + 6, yy - 4, x - 4, yy + 6); }, s.map ? 'FOLLOWING ONE' : doneToday('lodestar-chart') ? 'TOMORROW' : 'FREE', ['A cross on your sea chart. Sail to it, go ashore, follow the needle, and dig.', '', 'After the first, charts turn up in wrecks too.', ...(tool('compass') ? [] : ['', 'It takes a compass, from any workbench.'])], can('chart') && tool('compass') && !s.map && !doneToday('lodestar-chart') ? { rightColor: '#9dffb0', verb: 'TAKE IT', act: () => (lodestarChart() === 'ok' ? 'The cross is on your sea chart.' : null) } : s.map ? go() : {}), head('chart', 'Set the compass', toolDraw('compass', Math.max(1, tool('compass'))), 'ONE HOUR', ['Sail from here and the chart shows everything from half as far again, for an hour.'], go())];
    case 'cloak': return [...cargoRows(y.isle, y.court, cast).filter((r) => /Smuggled|Patrols|Aboard|first run/.test(r.name + r.detail.join())), head('smuggle', 'Runs landed', cratePic(true), `${deedCount('smuggle')}`, ['What you take from this landing pays half as much again.', '', 'Patrols carry a light. Cross it for a moment and they look twice. Any longer and they give chase.'])];
    case 'war': return [head('gulp', 'The slate', (g, x, yy, r) => drawGulper(g as G, { x, y: yy, a: 0, r: r * 0.66, kind: 'gulp', t: 0, seed: 0, mouth: 0.4, flash: 0, dazed: false, angry: false, charge: 0 }), `${bounty()}`, ['The War Court pays for every Gulper burst since it last paid, wherever that was. A Leviathan counts as five.', '', bounty() ? 'They owe you.' : 'Nothing owing.'], bounty() ? { rightColor: '#ffe08a', verb: 'COLLECT', act: () => { Sfx.play('money'); return claimBounty().join(' '); } } : {}), head('gulp-bait', 'Chum', (g, x, yy, r) => drawMat(g, 'chum', x, yy, r), `${s.mats.chum ?? 0}`, ['B throws it over the side, and a Gulper comes to your guns. Any workbench makes it from Barnacle Salt.']), head('gulp', 'Burst', toolDraw('bow', 1), `${deedCount('gulper')}`, ['They swallow what floats, and give it back and half again. Hit one while it eats or is dazed for twice as much.'])];
    case 'masque': return [...crewRows(y.court), ...trawlRows(y.isle)];
    case 'workshop': return powerRows(y.court);
    default: return [];
  }
}

export function crewRows(court?: string): Row[] {
  const s = SK();
  if (!can('crew')) return [{ icon: '', draw: (g, x, y, r) => drawSailor(g, x, y, r * 0.7, CREW[0].color, CREW[0].hat, 0.6, 0), name: 'Crew', right: needText('crew'), detail: ['They man the winch and the guns, and trawl while you are away.'], verb: null, dim: true }];
  if (!crewAt(court)) return [{ icon: '', draw: (g, x, y, r) => drawSailor(g, x, y, r * 0.7, CREW[0].color, CREW[0].hat, 0.6, 0), name: 'Crew', right: 'The Masquerade', detail: ['The first signs on at the Masquerade Stairs.'], verb: null, dim: true }];
  return CREW.map((c, i): Row => { const price = crewPrice(i, court), have = s.crew > i; return { icon: '', draw: (g, x, y, r) => drawSailor(g, x, y, r * 0.7, c.color, c.hat, 0.6, 0), name: c.name, right: have ? 'ABOARD' : i > s.crew ? 'NEXT' : `${price} coins`, rightColor: have ? '#9dffb0' : Save.S().coins >= price ? '#ffd27a' : '#c86a5a', detail: [c.does, '', 'Signed on for good.'], verb: have || i > s.crew ? null : 'SIGN ON', act: () => (hire(court) ? (Sfx.play('ui-confirm'), `${c.name}: aboard.`) : 'Not enough coins.'), dim: i > s.crew }; });
}
export function powerRows(court?: string): Row[] {
  if (!powerAt(court)) return [{ icon: '', draw: (g, x, y, r) => { g.fillStyle(0xffe08a, 1); g.fillCircle(x, y, r * 0.7); }, name: 'Masterworks', right: needText('power'), detail: ['Give your ship one great power.'], verb: null, dim: true }];
  const cost = powerCost(court), now = getPower(SK().power);
  return POWERS.map((p): Row => { const on = now?.id === p.id; return { icon: '', draw: (g, x, y, r) => { g.fillStyle(0x0a1622, 1); g.fillCircle(x, y, r); g.fillStyle(p.color, 0.45); g.fillCircle(x, y, r * 0.84); g.lineStyle(2.5, p.color, 1); g.strokeCircle(x, y, r * 0.84); g.fillStyle(0xffffff, 1); g.fillTriangle(x, y - r * 0.5, x + r * 0.34, y + r * 0.12, x - r * 0.34, y + r * 0.12); g.fillTriangle(x, y + r * 0.55, x + r * 0.34, y - r * 0.1, x - r * 0.34, y - r * 0.1); }, name: p.name, right: on ? 'FITTED' : cost.length ? (cost.every(enough) ? 'READY' : 'SHORT') : 'FREE', rightColor: on || cost.every(enough) ? '#9dffb0' : '#e08a7a', detail: [p.text, '', ...(on ? ['She has this one.'] : cost.length ? [now ? 'To change it here:' : 'To make it:', ...cost.map(costText)] : ['Changed here for nothing.'])], verb: on ? null : 'FIT', act: () => { if (!setPower(p.id, court)) return 'You are short of something.'; Sfx.play('craft-complete'); return `${p.name}: fitted.`; } }; });
}
