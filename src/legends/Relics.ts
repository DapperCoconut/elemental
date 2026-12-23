import { ARTIFACTS, getArtifact } from '../data/Artifacts';
import type { CharmEffect } from '../data/charms/CharmTypes';
import { describeCharm } from '../data/charms/CharmTypes';
import { describeEffect, ITEMS, ItemBehavior, ItemEffect } from '../data/Items';
import { allItems } from '../isles/IslesRegistry';
import type { Rarity } from './LegendsTypes';

/**
 * Every item and artifact the campaigns own, as a legend deals them: one shape for the old campaign's shop items,
 * the Ten Isles' items and artifacts, and the Vault's.
 *
 * An item's plain numbers are turned into a `CharmEffect`, for two reasons: either fighter can then carry it
 * (`CharmsKit` runs one per side), and it stacks with everything else through the same caps. "The foe has less"
 * becomes the same edge written on the wearer. The card text comes from the translated effect, so what it says is
 * what is applied. Triggered behaviours and scripts are run by `LegendsKit`.
 */
export interface Relic {
  id: string;
  name: string;
  emoji: string;
  kind: 'item' | 'artifact';
  rarity: Rarity;
  effect: CharmEffect;
  behaviors: ItemBehavior[];
  /** Ten Isles script id, and how hard it lands. */
  script?: string;
  potency: number;
  lines: string[];
}

const up = (m: number | undefined): number => (m === undefined ? 0 : Math.round((m - 1) * 100));
const down = (m: number | undefined): number => (m === undefined ? 0 : Math.round((1 - m) * 100));

export function toCharmEffect(e: ItemEffect): CharmEffect {
  const stats: Record<string, number> = {
    maxHp: e.maxHp ?? 0, shieldCharges: (e.shieldCharges ?? 0) + (e.invincibleMs ? Math.max(1, Math.round(e.invincibleMs / 2000)) : 0),
    shieldHp: e.shieldHp ?? 0, regen: +((e.regenPerSecond ?? 0) - (e.selfDamagePerSec ?? 0)).toFixed(1), lifesteal: Math.round((e.lifestealFrac ?? 0) * 100),
    damage: up(e.damageMult) + (e.enemyMaxHpMult ? Math.round((1 / e.enemyMaxHpMult - 1) * 100) : 0),
    crit: Math.round((e.critChance ?? 0) * 100), critDmg: Math.max(0, Math.round(((e.critMult ?? 2) - 2) * 100)),
    dotDur: up(e.statusDurMult), dotDmg: up(e.statusDmgMult), armor: down(e.damageTakenMult) + down(e.enemyDamageMult),
    dodge: Math.round((e.dodgeChance ?? 0) * 100), reflect: Math.round((e.reflectFraction ?? 0) * 100),
    speed: up(e.speedMult) + Math.round(down(e.enemySpeedMult) / 2), cdr: down(e.cooldownMult), ultCost: down(e.ultimateCooldownMult),
  };
  for (const k of Object.keys(stats)) if (!stats[k]) delete stats[k];
  return { stats, ...(e.reviveHpFrac ? { powers: { cheatDeath: Math.round(e.reviveHpFrac * 220) } } : {}) };
}

function relic(id: string, name: string, emoji: string, kind: Relic['kind'], rarity: Rarity, e: ItemEffect | undefined, more: Partial<Relic> = {}, text: string[] = []): Relic {
  const effect = e ? toCharmEffect(e) : {}, behaviors = e?.behaviors ?? [];
  return { id, name, emoji, kind, rarity, effect, behaviors, potency: 1, ...more, lines: [...describeCharm(effect), ...(behaviors.length ? describeEffect({ behaviors }) : []), ...text] };
}

let cache: Map<string, Relic> | null = null;

/** Built on first use: the isles' registry is large and nothing before a legend needs it. */
function all(): Map<string, Relic> {
  if (cache) return cache;
  cache = new Map();
  for (const i of ITEMS) cache.set(i.id, relic(i.id, i.name, i.emoji, 'item', i.priceSparks < 10 ? 'common' : i.priceSparks < 18 ? 'rare' : 'epic', i.effect));
  for (const a of ARTIFACTS) cache.set(a.id, relic(a.id, a.name, a.emoji, 'artifact', 'legendary', undefined, {}, a.lines));
  for (const i of allItems()) {
    if ((i.kind !== 'item' && i.kind !== 'artifact') || !i.script || cache.has(i.id)) continue;
    const price = i.price ?? 200;
    const rarity: Rarity = i.kind === 'artifact' ? 'legendary' : i.id.startsWith('dark-') ? 'epic' : price < 75 ? 'common' : price < 170 ? 'rare' : 'epic';
    cache.set(i.id, relic(i.id, i.name, i.emoji, i.kind, rarity, i.effect, { script: i.script, potency: i.potency ?? 1 }, i.scriptText ?? []));
  }
  return cache;
}

export const getRelic = (id: string): Relic | undefined => all().get(id);
export const relicPool = (kind: Relic['kind'], rarity?: Rarity): Relic[] => [...all().values()].filter((r) => r.kind === kind && (!rarity || r.rarity === rarity));
/** True for the Vault's rule-changers, which `ArtifactsKit` runs. */
export const isVaultArtifact = (id: string): boolean => !!getArtifact(id);
