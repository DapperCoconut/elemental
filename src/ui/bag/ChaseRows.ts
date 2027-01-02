import { Sfx } from '../../audio';
import { drawToken } from '../../isles/trades/TradeArt';
import type { Row } from '../../isles/world/Counters';
import { isFocusUnlocked } from '../../data/PlayerData';
import { ISLE_NAMES } from '../../potions/PotionDefs';
import { deedCount } from '../../skills/Deeds';
import { ISLE_IDS } from '../../skills/Courts';
import { FOCUS_MARKS } from '../../skills/FocusHomes';
import { blockJob, blocksOpen, dropJob, kindName, MARK_GOODS, owns, rankNow, RANKS, streakPay, unblock } from '../../skills/Jobs';
import { ladderDone, LIST_TIERS, listReady, markList, PAYS, PERKS, tasksOf, taskDone } from '../../skills/Lists';
import { MUSEUM, pageFull, pagePaid, pagePays, pageSeen } from '../../skills/Museum';
import { listOf, pay, tokenName } from '../../skills/Pay';
import { drawCape } from '../../skills/CapeArt';
import { keep, realLevel, SK, skillDef, SKILLS, type SkillId, wears } from '../../skills/Skills';
import type { BagPlace } from './Bag';

/** The pages of things to chase: the job in hand and what Marks buy, checklists, the museum, and capes. */

const GOOD = '#9dffb0', PRICE = '#ffd27a';
let dropAt = 0;

export function chaseRows(page: string, _place: BagPlace): Row[] {
  return page === 'job' ? jobRows() : page === 'lists' ? listRows() : page === 'museum' ? museumRows() : capeRows();
}

function jobRows(): Row[] {
  const s = SK(), j = s.job, r = rankNow(), n = s.n.job ?? 0, next = RANKS[r + 1], up = s.streak + 1;
  const head: Row = j ? {
    icon: '', draw: (g, x, y, q) => drawToken(g, j.skill === 'mining' ? 'tool:pickaxe' : j.skill === 'fishing' ? 'tool:reel' : j.skill === 'gardening' ? 'tool:trowel' : j.skill === 'seafaring' ? 'tool:winch' : 'crate:item-rare', x, y, q), name: j.text, right: `${j.n}/${j.count}`,
    detail: [`Pays ${Math.round(j.marks * streakPay(up))} Marks and ${j.skill === 'hunting' ? 'xp in your lowest skill' : `${j.xp} ${skillDef(j.skill).name} xp`}.`, '', `${s.streak} jobs in a row. Every 5th pays two and a half times, and every 10th five times.`, '', 'Giving it up breaks the run.'],
    verb: 'GIVE IT UP', act: () => { if (Date.now() - dropAt > 3000) { dropAt = Date.now(); return 'Again, to be sure.'; } dropJob(); Sfx.play('ui-back'); return 'Gone.'; },
  } : { icon: '', draw: (g, x, y, q) => drawToken(g, 'marks:1', x, y, q), name: 'No job in hand', right: '', verb: null, detail: ['There is a job board in every court. Take one at a time.', '', `${s.streak} jobs in a row so far.`] };
  const rank: Row = { icon: '', draw: (g, x, y, q) => drawToken(g, 'crate:treasure-rare', x, y, q), name: `Rank: ${RANKS[r].name}`, right: `${s.marks} Marks`, rightColor: PRICE, verb: null, detail: [`${n} jobs done.`, next ? `${next.name} at ${next.at}: jobs ask for more and pay ${next.marks} Marks.` : 'There is nothing above this.'] };
  const buy = MARK_GOODS.map((m): Row => {
    const have = !m.gives && owns(m.id);
    return { icon: '', draw: (g, x, y, q) => drawToken(g, m.gives?.[0] ?? (m.id === 'kegs' ? 'keep:keg' : m.id === 'sack' ? 'good:eaterhide' : 'marks:1'), x, y, q), name: m.name, right: have ? 'YOURS' : `${m.price} Marks`, rightColor: have || s.marks >= m.price ? GOOD : PRICE, dim: have, detail: [m.text], verb: have || s.marks < m.price ? null : 'BUY', act: () => { if (SK().marks < m.price) return null; SK().marks -= m.price; if (m.gives) pay(m.gives, true); else SK().bought.push(m.id); keep(); Sfx.play('ui-purchase'); return `${m.name}: bought.`; } };
  });
  const focuses = FOCUS_MARKS.map(([f, price]): Row => {
    const have = isFocusUnlocked(f);
    return { icon: '', draw: (g, x, y, q) => drawToken(g, `focus:${f}`, x, y, q), name: tokenName(`focus:${f}`).replace(/^the /, ''), right: have ? 'YOURS' : `${price} Marks`, rightColor: have || s.marks >= price ? GOOD : PRICE, dim: have, detail: ['A focus, for good.'], verb: have || s.marks < price ? null : 'BUY', act: () => { if (SK().marks < price) return null; SK().marks -= price; pay([`focus:${f}`]); Sfx.play('reward-big'); return 'It is yours.'; } };
  });
  const blocks: Row[] = [];
  for (const b of s.blocked) blocks.push({ icon: '', draw: (g, x, y, q) => drawToken(g, 'marks:1', x, y, q), name: `Blocked: ${kindName(b)}`, right: '', detail: ['No board will offer this.'], verb: 'UNBLOCK', act: () => { unblock(b); return 'Back on the boards.'; } });
  if (j && s.blocked.length < blocksOpen()) blocks.push({ icon: '', draw: (g, x, y, q) => drawToken(g, 'marks:1', x, y, q), name: `Block: ${kindName(j.id.split('@')[0])}`, right: '', detail: ['Gives up this job without breaking the run, and no board will offer it again.'], verb: 'BLOCK', act: () => (blockJob(j.id.split('@')[0]) ? 'Blocked.' : null) });
  return [head, rank, ...blocks, ...buy, ...focuses];
}

function listRows(): Row[] {
  return ISLE_IDS.flatMap((id) => LIST_TIERS.map((tier): Row => {
    const tasks = tasksOf(id, tier), got = tasks.filter(taskDone).length, done = ladderDone(id, tier), ready = listReady(id, tier), name = ISLE_NAMES[id].replace(/^the /, '');
    return {
      icon: '', draw: (g, x, y, r) => drawToken(g, PAYS[tier](id)[0], x, y, r), name: `${name[0].toUpperCase()}${name.slice(1)}: ${tier}`, right: done ? 'DONE' : ready ? 'COLLECT' : `${got}/${tasks.length}`, rightColor: done || ready ? GOOD : PRICE, dim: done,
      detail: [...tasks.map((t) => `${taskDone(t) ? '✓' : '·'} ${t.text}${!taskDone(t) && t.n > 1 ? ` (${Math.min(t.n, deedCount(t.what))}/${t.n})` : ''}`), '', `For good: ${PERKS[tier](id)}`, ...(done ? [] : [`Pays ${listOf(PAYS[tier](id).map(tokenName))}.`])],
      verb: ready ? 'COLLECT' : null, act: () => { if (!listReady(id, tier)) return null; markList(id, tier); const got2 = pay(PAYS[tier](id)); Sfx.play('reward-big'); return `${listOf(got2)}.`; },
    };
  }));
}

function museumRows(): Row[] {
  return MUSEUM.map((p): Row => {
    const things = p.things(), paid = pagePaid(p), full = pageFull(p);
    return {
      icon: '', draw: (g, x, y, r) => drawToken(g, things[0]?.token ?? 'orbs:1', x, y, r), name: p.name, right: paid ? 'DONE' : full ? 'COLLECT' : `${pageSeen(p)}/${things.length}`, rightColor: paid || full ? GOOD : PRICE, dim: paid,
      detail: [p.text, '', ...things.map((e) => `${e.seen() ? '✓' : '·'} ${e.name}`), ...(paid ? [] : ['', `Pays ${listOf(pagePays(p).map(tokenName))}.`])],
      verb: full && !paid ? 'COLLECT' : null, act: () => { if (!pageFull(p) || pagePaid(p)) return null; SK().paid.push(`page:${p.id}`); const got = pay(pagePays(p)); Sfx.play('reward-big'); return `${listOf(got)}.`; },
    };
  });
}

export const CAPES: Record<SkillId, string> = {
  mining: 'One rock in ten pays twice, in every mine.', fishing: 'Angler Potions last twice as long.', gardening: 'One harvest in three gives its seed back.', seafaring: 'Wrecks and cargoes pay a crate one time in four.', crafting: 'One potion in five fills two bottles.',
};
function capeRows(): Row[] {
  const s = SK(), master = SKILLS.every((k) => realLevel(k.id) >= 99);
  const one = SKILLS.map((k): Row => {
    const l = realLevel(k.id), got = l >= 99, on = s.cape === k.id, second = s.cape === 'master' && s.cape2 === k.id;
    return {
      icon: '', draw: (g, x, y, r) => drawCape(g, x, y, r, got ? k.id : null), name: `Cape of ${k.name}`, right: on ? 'WORN' : second ? 'SECOND' : got ? 'YOURS' : `${l}/99`, rightColor: got ? GOOD : PRICE, dim: !got,
      detail: [CAPES[k.id], '', 'Worn over whoever you play, in the isles and the Hub.', ...(wears(k.id) ? ['', 'Its perk is on.'] : [])], verb: got ? (on || second ? 'TAKE OFF' : s.cape === 'master' ? 'ADD ITS PERK' : 'WEAR') : null,
      act: () => { if (s.cape === 'master') s.cape2 = second ? null : k.id; else s.cape = on ? null : k.id; keep(); Sfx.play('ui-click'); return null; },
    };
  });
  return [...one, {
    icon: '', draw: (g, x, y, r) => drawCape(g, x, y, r, master ? 'master' : null), name: 'The Master\'s Cape', right: s.cape === 'master' ? 'WORN' : master ? 'YOURS' : `${SKILLS.filter((k) => realLevel(k.id) >= 99).length}/5`, rightColor: master ? GOOD : PRICE, dim: !master,
    detail: ['For level 99 in all five.', '', 'Any workbench of yours brews any potion there is, X sizes too, and you may craft anywhere.', '', 'Wear one other cape\'s perk with it.'], verb: master ? (s.cape === 'master' ? 'TAKE OFF' : 'WEAR') : null,
    act: () => { s.cape = s.cape === 'master' ? null : 'master'; keep(); Sfx.play('ui-click'); return null; },
  }];
}
