import type Phaser from 'phaser';
import { Sfx } from '../../audio';
import { openSkills } from '../../ui/bag/SkillsTab';
import { matCount, SK, skillDef } from '../../skills/Skills';
import { courtSkill } from '../../skills/Courts';
import { offers, rankNow, RANKS, takeJob, streakPay } from '../../skills/Jobs';
import { TOOLS, toolBlocker } from '../../skills/Recipes';
import { enough } from '../../skills/Pay';
import { drawToolIcon } from '../../skills/MatArt';
import { courtOfArea, ISLES, isleOf, routeOpen } from '../IslesRegistry';
import { tool } from '../../skills/Skills';
import type { Row } from '../world/Counters';
import type { TradeHost } from './TradeWorld';
import { drawBench, drawJobBoard, drawMineMouth } from './SpotArt';
import { MINES } from '../../skills/mine/Mines';
import { openMine } from '../../skills/mine/MineDoor';
import { QUAY } from '../sea/Quay';
import { TRAP } from './Traps';
import { SEEDS } from '../../skills/gardening/SeedStall';

/**
 * The places every court shares: the workbench, the job board, the way down into a mine, the quay and the crab trap. `TradeWorld` finds them
 * among an area's POIs by the first half of their id (`bench:hearth`) and asks here what to say, do and draw.
 */
export interface SpotKind {
  reach?: number;
  label(h: TradeHost, court: string): string;
  use(h: TradeHost, court: string): void;
  draw(g: Phaser.GameObjects.Graphics, x: number, y: number, t: number, near: boolean, h: TradeHost, court: string): void;
}
const accent = (h: TradeHost): number => courtOfArea(h.def.id)?.color ?? 0xff9d5c;
/** A tool is waiting to be made: the bench shows it. */
let toolAt = 0, toolReady = false;
const ready = (): boolean => { const now = Date.now(); if (now - toolAt > 1500) { toolAt = now; toolReady = TOOLS.some((d) => tool(d.id) < d.max && !toolBlocker(d) && d.needs[tool(d.id)].every(enough)); } return toolReady; };

const bench: SpotKind = {
  label: () => 'Workbench', use: (h) => { Sfx.play('ui-open'); openSkills(h.scene.game, 'bench', { bench: true }); },
  draw: (g, x, y, t, near, h) => drawBench(g, x, y, accent(h), ready(), t, near),
};

const TOOL_OF = { mining: 'pickaxe', fishing: 'reel', gardening: 'trowel', seafaring: 'winch', crafting: 'can', hunting: 'collar' } as const;
const board: SpotKind = {
  label: () => (SK().job ? `Job board: ${SK().job!.n} of ${SK().job!.count}` : 'Job board'),
  use: (h, court) => {
    const isle = isleOf(h.def.id) ?? 'fire', skill = courtSkill(court)?.skill ?? 'seafaring', reached = ISLES.filter((i) => routeOpen(i.id)).map((i) => i.id);
    const rows = (): Row[] => {
      const s = SK(), up = s.streak + 1, job = s.job;
      const mine: Row[] = job ? [{ icon: '', draw: (g, x, y, r) => drawToolIcon(g, TOOL_OF[job.skill], x, y, r, job.rank + 1), name: job.text, right: `${job.n}/${job.count}`, rightColor: '#9dffb0', detail: ['You have this one in hand.', '', 'Finish it anywhere. It pays the moment it is done.'], verb: null }] : [];
      return [...mine, ...offers(court, isle, skill, reached).map((j): Row => ({
        icon: '', draw: (g, x, y, r) => drawToolIcon(g, TOOL_OF[j.skill], x, y, r, j.rank + 1), name: j.text, right: `${Math.round(j.marks * streakPay(up))} Marks`, rightColor: '#ffd27a', dim: !!job,
        detail: [`Pays ${Math.round(j.marks * streakPay(up))} Marks and ${j.skill === 'hunting' ? 'xp in your lowest skill' : `${j.xp} ${skillDef(j.skill).name} xp`}.`, '', `This would be ${up} in a row.${up % 5 ? '' : ' A fifth pays far more.'}`, '', `Board rank: ${RANKS[rankNow()].name}.`],
        verb: job ? null : 'TAKE IT', act: () => { if (!takeJob(j)) return null; Sfx.play('ui-confirm'); return 'Yours. It pays when it is done.'; },
      })), { icon: '', draw: (g, x, y, r) => drawToolIcon(g, 'pouch', x, y, r, 3), name: 'Spend Marks', right: `${s.marks}`, detail: ['Focuses, blocks, boss jobs and more.'], verb: 'LOOK', act: () => { h.ledger.close(); openSkills(h.scene.game, 'job'); return null; } }];
    };
    h.ledger.open('JOB BOARD', [{ label: 'JOBS', rows }], accent(h));
  },
  draw: (g, x, y, t, near, h) => drawJobBoard(g, x, y, accent(h), !SK().job, t, near),
};

const dig: SpotKind = {
  reach: 74, label: (_h, c) => (SK().dig?.site === c ? 'Go back down' : `Go down into ${MINES[c].name}`), use: (h, c) => openMine(h, c),
  draw: (g, x, y, t, near, _h, c) => drawMineMouth(g, x, y, MINES[c], t, near),
};
void matCount;
export const SPOTS: Record<string, SpotKind> = { bench, board, dig, quay: QUAY, trap: TRAP, seeds: SEEDS };
