import { useOf, parseBottle } from '../potions/PotionDefs';
import { can } from './Ladders';
import { xpAt } from './Materials';
import { enough, listOf, pay, spend, split, tokenName } from './Pay';
import { type Recipe, recipeBlocker, socketsOpen, type ToolDef, toolBlocker, toolName } from './Recipes';
import { deed } from './Deeds';
import { gain, keep, level, SK, tool, wears, matCount, addMat, type Socket } from './Skills';

/** Making things. The rules only; the page is `ui/bag/SkillsTab.ts`. */

/** Of ten, how many crafts give their materials back. */
const spare = (): number => (can('hands-spare2') ? 0.2 : can('hands-spare') ? 0.1 : 0);
const twice = (): number => (can('hands-five') || wears('crafting') ? 0.2 : can('hands-double') ? 0.05 : 0);

/** Tells everybody who counts that `n` of a recipe were made, here or in a shipyard. */
export const made = (r: Recipe, n: number): string[] => [...deed('craft', n), ...deed(`craft:${r.tab}`, n), ...deed(`craft:${split(r.makes)[1] && !parseBottle(r.makes) ? split(r.makes)[1] : r.makes.split(':')[0]}`, n)];

/** Makes `times` of a recipe. Returns what to say, or null when nothing could be made. */
export function make(r: Recipe, times = 1): string[] | null {
  const won: string[] = [];
  let kept = 0, two = 0, n = 0;
  for (; n < times; n++) {
    if (recipeBlocker(r) || !r.needs.every(enough)) break;
    if (Math.random() < spare()) kept++; else spend(r.needs);
    won.push(r.makes);
    if (parseBottle(r.makes) && Math.random() < twice()) { won.push(r.makes); two++; }
  }
  if (!n) return null;
  const names = pay(won, true);
  gain('crafting', xpAt(r.tier, r.tab === 'potions' ? 16 : r.tab === 'sockets' ? 30 : 9) * n);
  const out = [`Made ${listOf([...new Set(names)])}${won.length > 1 && parseBottle(r.makes) ? ` ×${won.length}` : ''}.`];
  if (kept) out.push(kept === 1 ? 'Nothing was used up.' : `${kept} of them used nothing up.`);
  if (two) out.push('One batch filled two bottles.');
  out.push(...made(r, n));
  return out;
}

export function raise(d: ToolDef): string[] | null {
  const next = tool(d.id) + 1;
  if (toolBlocker(d) || !spend(d.needs[next - 1])) return null;
  pay([`tool:${d.id}`]);
  gain('crafting', xpAt(Math.min(5, Math.max(1, Math.ceil(d.at[next - 1] / 20))), 60));
  return [`Made the ${toolName(d, next)}. ${d.does[next - 1]}`, ...deed('craft', 1), ...deed('craft:tools', 1), ...deed(`craft:${d.id}`, 1)];
}

/** Sets a stone in a tool. A full tool gives up its oldest, which breaks. */
export function setStone(toolId: string, s: Socket): string | null {
  const open = socketsOpen();
  if (!open || !tool(toolId) || matCount(`stone-${s}`) < 1) return null;
  const k = SK(), list = (k.sockets[toolId] ??= []);
  while (list.length >= open) list.shift();
  list.push(s);
  addMat(`stone-${s}`, -1);
  keep();
  return 'Set.';
}

// ── Mixing, and the bench of the Master's Cape ─────────────────────────

/** Two Greater bottles become one that does both: `PotionDefs.mixOf` says which may. */
export const canMix = (): boolean => can('brew-mix');
/** The Master's Cape brews any potion at all for a handful of the best of everything. */
export const MASTER_NEEDS = ['any:5:20', 'good:shadowore:4', 'good:giantsap:2', 'good:spiritscale:2', 'good:ambergris:2'];
export const mayMaster = (): boolean => SK().cape === 'master';
export function masterBrew(key: string): string[] | null {
  if (!mayMaster() || useOf(key) === 'inert' || !spend(MASTER_NEEDS)) return null;
  pay([key], true);
  gain('crafting', 150);
  return [`Made ${tokenName(key)}.`];
}
export const benchLevel = (): number => level('crafting');
