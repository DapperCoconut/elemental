import Phaser from 'phaser';
import { Sfx } from '../../audio';
import type { Row } from '../../isles/world/Counters';
import { bottleText, lastsText, parseBottle } from '../../potions/PotionDefs';
import { drawBottle } from '../../potions/PotionArt';
import { drawToken } from '../../isles/trades/TradeArt';
import { getCourt } from '../../isles/IslesRegistry';
import { islesReady } from '../../isles/IslesLoad';
import { openQuestLog } from '../../quests/QuestHotkey';
import { canMix, make, masterBrew, MASTER_NEEDS, mayMaster, raise, setStone } from '../../skills/Bench';
import { can, type Rung, TRACKS, type Track } from '../../skills/Ladders';
import { drawMat, drawToolIcon } from '../../skills/MatArt';
import { getMat, MATS } from '../../skills/Materials';
import { costText, enough, pay, SUPPLIES, tokenName } from '../../skills/Pay';
import { type BenchTab, RECIPES, type Recipe, recipeBlocker, SOCKETS, socketsOpen, TOOLS, toolBlocker, toolName } from '../../skills/Recipes';
import { addMat, everHad, keep, level, matCount, MAX_LEVEL, realLevel, SK, skillDef, SKILLS, type SkillId, tool, totalLevel, towards, xpFor } from '../../skills/Skills';
import * as Save from '../../isles/IslesSave';
import { POTIONS, mixOf, bottleName, bottleKey } from '../../potions/PotionDefs';
import { bag, givePotion, takePotion } from '../../potions/PotionSave';
import { C, hex, mix, T } from '../Theme';
import { type BagHost, bagHit, bagList, bagSay, bagTabs, bagText, type ListState } from './Bag';
import { chaseRows } from './ChaseRows';

/**
 * The skills, in the TAB menu. GUIDE says what every level does, for every mechanic; BENCH makes things, at a workbench or in the Hub;
 * the rest is what there is to chase. The guide reads `Ladders.ts`, which is the same table the game asks.
 */

export type SkillsPage = 'guide' | 'bench' | 'things' | 'job' | 'lists' | 'museum' | 'capes';
const PAGES: { id: SkillsPage; label: string }[] = [
  { id: 'guide', label: 'WHAT LEVELS DO' }, { id: 'bench', label: 'WORKBENCH' }, { id: 'things', label: 'MATERIALS' }, { id: 'job', label: 'JOBS' }, { id: 'lists', label: 'CHECKLISTS' }, { id: 'museum', label: 'MUSEUM' }, { id: 'capes', label: 'CAPES' },
];
const ACCENT = 0x8ad06a, GOOD = '#9dffb0', BAD = '#ff9a8a', PRICE = '#ffd27a';
let page: SkillsPage = 'guide', skill: SkillId = 'mining', track = '', bench: BenchTab = 'tools', atBench = false, scroll = 0;
const lists: Record<string, ListState> = {};
const list = (k: string): ListState => (lists[k] ??= { sel: 0, scroll: 0 });

/** Open on a page. `bench`: standing at a workbench, so things can be made. */
export function openSkills(game: Phaser.Game, p: SkillsPage = 'guide', o: { bench?: boolean; tab?: BenchTab; skill?: SkillId } = {}): void {
  page = p; atBench = !!o.bench; if (o.tab) bench = o.tab; if (o.skill) { skill = o.skill; track = ''; }
  openQuestLog(game, 'skills');
}
/** Shut: whoever opens it next with TAB is not at a bench. */
export function skillsLeft(): void { atBench = false; }
const mayMake = (h: BagHost): boolean => atBench || h.place === 'hub' || mayMaster();

export function skillsWheel(dir: number): void {
  if (page === 'guide') scroll = Math.max(0, scroll + dir); else list(page === 'bench' ? `bench:${bench}` : page).scroll += dir;
}

export function renderSkills(h: BagHost): void {
  const top = bagTabs(h, PAGES, page, ACCENT, (p) => { page = p; scroll = 0; h.render(); });
  if (page === 'guide') guide(h, top);
  else if (page === 'bench') benchPage(h, top);
  else if (page === 'things') bagList(h, thingRows(), list('things'), top, ACCENT, 'Nothing yet. Every rock, fish, plant and wreck gives something.');
  else bagList(h, chaseRows(page, h.place), list(page), top, ACCENT, 'Nothing here yet.');
}

// ── The guide ──────────────────────────────────────────────────────────

const homeName = (t: Track): string => {
  if (!t.home) return '';
  const c = islesReady() ? getCourt(t.home) : undefined;
  return c?.name ?? t.home[0].toUpperCase() + t.home.slice(1);
};
const badge = (h: BagHost, x: number, y: number, n: number, open: boolean, next: boolean, color: number): void => {
  h.g.fillStyle(open ? mix(color, 0x000000, 0.35) : 0x1a1622, 1); h.g.fillCircle(x, y, 15); h.g.lineStyle(2, next ? C.gold : open ? color : 0x4a4458, 1); h.g.strokeCircle(x, y, 15);
  bagText(h, x, y, String(n), 14, next ? T.gold : open ? '#ffffff' : T.dim, { display: true, ox: 0.5, oy: 0.5 });
};

function guide(h: BagHost, top: number): void {
  const { x, y, w, h: ht } = h.box, bottom = y + ht - 12, colW = 158, color = skillDef(skill).color;
  SKILLS.forEach((s, i) => {
    const sh = 64, sy = top + i * (sh + 6), on = s.id === skill, lv = realLevel(s.id);
    h.g.fillStyle(mix(C.plate, s.color, on ? 0.34 : 0.1), 1); h.g.fillRoundedRect(x + 16, sy, colW, sh, 8); h.g.lineStyle(on ? 2 : 1, s.color, on ? 1 : 0.45); h.g.strokeRoundedRect(x + 16, sy, colW, sh, 8);
    bagText(h, x + 28, sy + 10, s.name.toUpperCase(), 14, hex(mix(s.color, 0xffffff, 0.5)), { display: true });
    bagText(h, x + 16 + colW - 10, sy + 6, String(lv), 22, '#ffffff', { display: true, ox: 1 });
    h.g.fillStyle(0x0c0a10, 1); h.g.fillRoundedRect(x + 28, sy + 38, colW - 24, 9, 4); h.g.fillStyle(s.color, 1); h.g.fillRoundedRect(x + 28, sy + 38, Math.max(6, (colW - 24) * towards(s.id)), 9, 4);
    bagText(h, x + 28, sy + 49, lv >= MAX_LEVEL ? 'Mastered' : `${(xpFor(lv + 1) - SK().xp[s.id]).toLocaleString()} xp to ${lv + 1}`, 10, T.dim);
    bagHit(h, x + 16, sy, colW, sh, () => { skill = s.id; track = ''; scroll = 0; Sfx.play('ui-tab'); h.render(); });
  });
  bagText(h, x + 16 + colW / 2, top + 5 * 70 + 8, `Total level ${totalLevel()}`, 13, T.gold, { ox: 0.5, display: true });

  // Its mechanics across the top, each with how far along it is.
  const px = x + colW + 30, pw = w - colW - 46, mine = TRACKS.filter((t) => t.skill === skill), now = level(skill);
  const chips: { id: string; label: string }[] = [{ id: '', label: 'Next up' }, ...mine.map((t) => ({ id: t.id, label: t.name }))], cw = (pw - (chips.length - 1) * 5) / chips.length;
  chips.forEach((c, i) => {
    const cx = px + i * (cw + 5), on = c.id === track, t = mine.find((q) => q.id === c.id), got = t ? t.rungs.filter((q) => now >= q.at).length : 0;
    h.g.fillStyle(on ? mix(C.plate, color, 0.45) : C.well, 1); h.g.fillRoundedRect(cx, top, cw, 36, 6); if (on) { h.g.lineStyle(1.5, color, 1); h.g.strokeRoundedRect(cx, top, cw, 36, 6); }
    bagText(h, cx + cw / 2, top + (t ? 13 : 18), c.label, 12, on ? '#fff4dc' : T.normal, { display: true, ox: 0.5, oy: 0.5 });
    if (t) t.rungs.forEach((_, k) => { h.g.fillStyle(k < got ? color : 0x3a3448, 1); h.g.fillCircle(cx + cw / 2 + (k - (t.rungs.length - 1) / 2) * Math.min(8, (cw - 12) / t.rungs.length), top + 27, 2.4); });
    bagHit(h, cx, top, cw, 36, () => { track = c.id; scroll = 0; Sfx.play('ui-tab'); h.render(); });
  });

  const t = mine.find((q) => q.id === track);
  const all: (Rung & { of?: string })[] = t ? t.rungs : mine.flatMap((q) => q.rungs.map((r) => ({ ...r, of: q.name }))).sort((a, b) => a.at - b.at);
  let ty = top + 46;
  bagText(h, px + 2, ty, t ? t.text : skillDef(skill).text, 13, T.bright, { wrap: pw - 4 });
  ty += 36;
  if (t?.home) { bagText(h, px + 2, ty - 16, `Home: ${homeName(t)}. ${t.atHome ?? ''}`, 12, T.gold, { wrap: pw }); ty += 6; }
  const rowH = 42, n = Math.floor((bottom - ty) / rowH), next = all.findIndex((r) => now < r.at);
  const start = t ? 0 : Math.max(0, (next < 0 ? all.length : next) - 2), max = Math.max(0, all.length - n);
  scroll = Phaser.Math.Clamp(scroll, -start, max - Math.min(start, max));
  const from = Phaser.Math.Clamp(Math.min(start, max) + scroll, 0, max);
  h.g.lineStyle(3, mix(color, 0x000000, 0.5), 1); h.g.lineBetween(px + 20, ty + 18, px + 20, ty + Math.min(n, all.length) * rowH - 24);
  all.slice(from, from + n).forEach((r, k) => {
    const ry = ty + k * rowH, open = now >= r.at, nxt = from + k === next;
    if (nxt) { h.g.fillStyle(C.gold, 0.1); h.g.fillRoundedRect(px + 42, ry + 1, pw - 52, rowH - 4, 6); }
    badge(h, px + 20, ry + 18, r.at, open, nxt, color);
    bagText(h, px + 50, ry + 3, r.name + (r.of ? `   ` : ''), 14, open ? hex(mix(color, 0xffffff, 0.6)) : nxt ? T.gold : T.normal, { display: true });
    if (r.of) bagText(h, px + pw - 18, ry + 4, r.of, 11, T.dim, { ox: 1 });
    bagText(h, px + 50, ry + 21, r.text, 12, open || nxt ? T.bright : T.dim, { wrap: pw - 70 });
  });
  if (max) { const span = n * rowH - 6, th = Math.max(20, span * n / all.length); h.g.fillStyle(C.well, 1); h.g.fillRoundedRect(px + pw - 6, ty, 5, span, 2); h.g.fillStyle(color, 0.9); h.g.fillRoundedRect(px + pw - 6, ty + (span - th) * from / max, 5, th, 2); }
  bagText(h, px + pw, bottom + 1, `Every level of ${skillDef(skill).name}: +0.5% to everything it yields`, 11, T.dim, { ox: 1, oy: 1 });
}

// ── The workbench ──────────────────────────────────────────────────────

const BENCH: { id: BenchTab | 'mix' | 'master'; label: string }[] = [{ id: 'tools', label: 'TOOLS' }, { id: 'supplies', label: 'SUPPLIES' }, { id: 'potions', label: 'POTIONS' }, { id: 'ship', label: 'SHIP' }, { id: 'sockets', label: 'SOCKETS' }];
function benchPage(h: BagHost, top: number): void {
  const color = skillDef('crafting').color, open = mayMake(h);
  let bx = h.box.x + 16;
  for (const b of BENCH) {
    const on = b.id === bench, txt = bagText(h, bx + 10, top + 12, b.label, 11, on ? '#fff4dc' : T.dim, { display: true, oy: 0.5 }), w = txt.width + 20;
    h.g.fillStyle(on ? mix(C.plate, color, 0.4) : C.well, 1); h.g.fillRoundedRect(bx, top, w, 24, 6);
    bagHit(h, bx, top, w, 24, () => { bench = b.id as BenchTab; Sfx.play('ui-tab'); h.render(); });
    bx += w + 5;
  }
  bagText(h, h.box.x + h.box.w - 18, top + 12, open ? `Crafting ${level('crafting')}` : 'Make things at any court\'s workbench, or in the Hub', 12, open ? hex(mix(color, 0xffffff, 0.5)) : T.gold, { ox: 1, oy: 0.5 });
  bagList(h, benchRows(open), list(`bench:${bench}`), top + 32, color, 'Nothing to make here yet.');
}

const need = (n: readonly string[]): string[] => ['', 'Takes:', ...n.map((t) => `  ${costText(t)}`)];
const say = (m: string[] | null): string | null => { if (!m) { Sfx.play('ui-denied'); return null; } Sfx.play('craft-complete'); return m.join('  '); };

function benchRows(open: boolean): Row[] {
  if (bench === 'tools') return TOOLS.map((d): Row => {
    const have = tool(d.id), next = have + 1, full = have >= d.max, why = toolBlocker(d), needs = full ? [] : d.needs[next - 1], ok = !why && needs.every(enough);
    return {
      icon: '', draw: (g, x, y, r) => drawToolIcon(g, d.id, x, y, r, full ? have : next), name: toolName(d, full ? have : next), right: full ? 'BEST' : why ? why.replace('Needs ', '').replace('.', '') : ok ? 'READY' : have ? `have ${have}/${d.max}` : '', rightColor: full || ok ? GOOD : why ? BAD : PRICE, dim: !!why && !have,
      detail: [...(have ? [`Yours: ${toolName(d, have)}. ${d.does[have - 1]}`, ''] : []), ...(full ? [] : [d.does[next - 1], ...(why ? ['', why] : []), ...need(needs)])],
      verb: open && ok ? 'MAKE' : null, act: () => say(raise(d)),
    };
  });
  if (bench === 'sockets') return [...RECIPES.filter((r) => r.tab === 'sockets').map((r) => recipeRow(r, open)), ...setRows(open)];
  const rows = RECIPES.filter((r) => r.tab === bench && (bench !== 'ship' || Save.hasActive())).map((r) => recipeRow(r, open));
  if (bench === 'potions') {
    // What can be made now first, then by level.
    const order = (r: Row): number => (r.right === 'READY' ? 0 : r.dim ? 2 : 1);
    return [...mixRows(open), ...masterRows(open), ...rows.map((r, i) => ({ r, i })).sort((a, b) => order(a.r) - order(b.r) || a.i - b.i).map((x) => x.r)];
  }
  return rows;
}

function recipeRow(r: Recipe, open: boolean): Row {
  const why = recipeBlocker(r), ok = !why && r.needs.every(enough), bottle = parseBottle(r.makes), [k, a] = r.makes.split(':'), stone = k === 'stone' ? SOCKETS.find((s) => s.id === a) : undefined;
  const text = bottle ? [...bottleText(r.makes), lastsText(r.makes)] : stone ? [stone.text] : k === 'keep' ? [SUPPLIES[a].text] : k === 'good' ? [getMat(a)!.text] : k === 'part' ? ['Goes into the shipwright\'s stock.'] : k === 'yard' ? ['Room for a bigger ship.'] : [];
  const held = k === 'keep' || k === 'good' ? matCount(a) : stone ? matCount(`stone-${a}`) : bottle ? bag()[r.makes] ?? 0 : 0, done = k === 'yard' && Save.hasActive() && Save.S().boat.tier >= Number(a), bulk = can('hands-bulk') && k !== 'yard';
  return {
    icon: '', draw: (g, x, y, q) => { if (bottle) drawBottle(g, r.makes, x, y, q); else drawToken(g, r.makes, x, y, q); }, name: tokenName(r.makes).replace(/^the /, ''), right: done ? 'DONE' : why ? why.replace('Needs ', '').replace('.', '') : ok ? 'READY' : '', rightColor: ok || done ? GOOD : BAD, dim: !!why || done,
    detail: [...text.filter(Boolean), ...(held ? [`You have ${held}.`] : []), ...(why ? ['', why] : []), ...need(r.needs)],
    verb: open && ok && !done ? (bulk ? 'MAKE UP TO 5' : 'MAKE') : null, act: () => say(make(r, bulk ? 5 : 1)),
  };
}

/** Setting stones: one row for every stone held and tool owned. */
let socketTool = 0;
function setRows(open: boolean): Row[] {
  const mine = TOOLS.filter((d) => tool(d.id) && d.max > 1), slots = socketsOpen();
  if (!mine.length || !slots) return [];
  const d = mine[socketTool % mine.length], set = SK().sockets[d.id] ?? [], names = set.map((s) => SOCKETS.find((q) => q.id === s)!.name);
  return [
    { icon: '', draw: (g, x, y, r) => drawToolIcon(g, d.id, x, y, r, tool(d.id)), name: `Setting: ${toolName(d, tool(d.id))}`, right: `${set.length}/${slots} set`, verb: 'NEXT TOOL', detail: [names.length ? `Holds ${names.join(', ')}.` : 'Nothing set in it.', '', 'A new stone in a full tool breaks the oldest.'], act: () => { socketTool++; return null; } },
    ...SOCKETS.filter((s) => matCount(`stone-${s.id}`) > 0).map((s): Row => ({
      icon: '', draw: (g, x, y, r) => drawMat(g, `stone-${s.id}`, x, y, r), name: `Set a ${s.name}`, right: `×${matCount(`stone-${s.id}`)}`, detail: [s.text, '', `Goes in the ${toolName(d, tool(d.id))}.`], verb: open ? 'SET' : null,
      act: () => { const m = setStone(d.id, s.id); if (m) Sfx.play('craft-complete'); return m; },
    })),
  ];
}

/** Two bottles into one: every pair in the bag that will go. */
function mixRows(open: boolean): Row[] {
  if (!canMix()) return [];
  const mine = Object.keys(bag()).filter((k) => bag()[k] > 0 && /:[gbx]$/.test(k)), out: Row[] = [];
  mine.forEach((a, i) => mine.slice(i + 1).forEach((b) => {
    const m = mixOf(a, b);
    if (!('key' in m)) return;
    out.push({ icon: '', draw: (g, x, y, r) => drawBottle(g, m.key, x, y, r), name: bottleName(m.key), right: 'MIX', rightColor: GOOD, detail: [...bottleText(m.key), '', `Takes ${bottleName(a)} and ${bottleName(b)}.`], verb: open ? 'MIX' : null, act: () => { if (!takePotion(a)) return null; if (!takePotion(b)) { givePotion(a); return null; } givePotion(m.key); Sfx.play('craft-complete'); return `Made ${bottleName(m.key)}.`; } });
  }));
  return out.slice(0, 12);
}
function masterRows(open: boolean): Row[] {
  if (!mayMaster()) return [];
  const ok = MASTER_NEEDS.every(enough);
  return POTIONS.filter((p) => !['inert', 'sea'].includes(p.use) && p.id !== 'chalice' && p.id !== 'cure').map((p): Row => {
    const key = bottleKey([p.id], p.xText ? 'x' : 'b');
    return { icon: '', draw: (g, x, y, r) => drawBottle(g, key, x, y, r), name: `${bottleName(key)}`, right: ok ? 'MASTER' : '', rightColor: PRICE, dim: !ok, detail: ['The Master\'s Cape brews anything.', ...bottleText(key), ...need(MASTER_NEEDS)], verb: open && ok ? 'BREW' : null, act: () => say(masterBrew(key)) };
  });
}

// ── What you have ──────────────────────────────────────────────────────

function usedFor(id: string): string[] {
  const out = new Set<string>();
  for (const r of RECIPES) if (r.needs.some((n) => n.startsWith(`good:${id}:`))) out.add(tokenName(r.makes).replace(/^\d+ × /, '').replace(/^(Lesser|Basic|Greater) /, ''));
  for (const d of TOOLS) d.needs.forEach((n, i) => { if (n.some((t) => t.startsWith(`good:${id}:`))) out.add(toolName(d, i + 1)); });
  return [...out];
}
function thingRows(): Row[] {
  const rows: Row[] = MATS.filter((m) => matCount(m.id) > 0 || everHad(m.id) > 0).map((m): Row => {
    const n = matCount(m.id), use = usedFor(m.id);
    return {
      icon: '', draw: (g, x, y, r) => drawMat(g, m.id, x, y, r), name: m.name, right: `×${n}`, rightColor: n ? PRICE : T.dim, dim: !n,
      detail: [m.text, '', `${skillDef(m.skill).name}, tier ${m.tier}${m.rare ? ', a rare find' : ''}.`, ...(use.length ? [`Makes: ${use.slice(0, 7).join(', ')}${use.length > 7 ? ` and ${use.length - 7} more` : ''}.`] : []), '', `Worth ${m.sell} coins each.`],
      verb: n && Save.hasActive() ? `SELL ${Math.min(10, n)}` : null,
      act: () => { const k = Math.min(10, matCount(m.id)); if (!k) return null; addMat(m.id, -k); const got = pay([`coins:${m.sell * k}`]); Sfx.play('money'); return `Sold for ${got[0]}.`; },
    };
  });
  for (const [id, s] of Object.entries(SUPPLIES)) if (matCount(id)) rows.unshift({ icon: '', draw: (g, x, y, r) => drawMat(g, id, x, y, r), name: s.name, right: `×${matCount(id)}`, detail: [s.text], verb: null });
  return rows;
}
void keep; void bagSay;
