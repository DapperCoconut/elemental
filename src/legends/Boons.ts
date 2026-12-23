import type { CharmEffect } from '../data/charms/CharmTypes';
import type { Rarity } from './LegendsTypes';

/**
 * Boons: the plain power of a legend. Any of them can be held any number of times, which is where a run stops being
 * reasonable. They are `CharmEffect`s, so `CharmsKit` runs them and `describeCharm` writes their text.
 */
export interface Boon { id: string; name: string; emoji: string; rarity: Rarity; effect: CharmEffect }

const b = (id: string, name: string, emoji: string, rarity: Rarity, effect: CharmEffect): Boon => ({ id, name, emoji, rarity, effect });

export const BOONS: Boon[] = [
  b('might', 'Might', '⚔️', 'common', { stats: { damage: 21 } }),
  b('vigor', 'Vigor', '❤️', 'common', { stats: { maxHp: 60 } }),
  b('haste', 'Haste', '⏱️', 'common', { stats: { cdr: 9 } }),
  b('stride', 'Stride', '👟', 'common', { stats: { speed: 8, dodge: 2 } }),
  b('hide', 'Thick Hide', '🛡️', 'common', { stats: { armor: 8 } }),
  b('keen', 'Keen Edge', '🎯', 'common', { stats: { crit: 9 } }),
  b('mend', 'Mending', '🌿', 'common', { stats: { regen: 2.2 } }),
  b('bulwark', 'Bulwark', '🧱', 'common', { stats: { shieldHp: 68 } }),
  b('kindling', 'Kindling', '🕯️', 'common', { stats: { dotDmg: 33, dotDur: 15 } }),
  b('reach', 'Long Reach', '🌊', 'common', { stats: { splash: 21, damage: 8 } }),
  b('spark', 'First Spark', '🔋', 'common', { stats: { ultStart: 25, ultCost: 6 } }),
  b('opener', 'Opening Act', '🎬', 'common', { when: { opening: { damage: 52, speed: 12 } } }),

  b('fury', 'Fury', '🔥', 'rare', { stats: { damage: 39 } }),
  b('giant', "Giant's Heart", '💗', 'rare', { stats: { maxHp: 105, heal: 15 } }),
  b('leech', 'Leech', '🩸', 'rare', { stats: { lifesteal: 7 } }),
  b('ruin', 'Ruinous Crits', '💢', 'rare', { stats: { crit: 10, critDmg: 68 } }),
  b('mirror', 'Mirror Skin', '🪞', 'rare', { stats: { reflect: 33, armor: 5 } }),
  b('dancer', 'Blade Dancer', '💃', 'rare', { when: { moving: { damage: 36, dodge: 7 } } }),
  b('rooted', 'Rooted', '🌲', 'rare', { when: { still: { damage: 60, regen: 4.5 } } }),
  b('brawler', 'Brawler', '🥊', 'rare', { when: { close: { damage: 39, armor: 10 } } }),
  b('marksman', 'Marksman', '🏹', 'rare', { when: { far: { damage: 39, crit: 10 } } }),
  b('chain', 'Chain Casting', '⛓️', 'rare', { powers: { castChain: 0.5 } }),
  b('zap', 'Static Hands', '⚡', 'rare', { powers: { castZap: 21 } }),
  b('patch', 'Patchwork', '🧵', 'rare', { powers: { castHeal: 9 } }),
  b('steel', 'Folded Steel', '🗡️', 'rare', { powers: { flat: 3 } }),
  b('hunter', 'Headhunter', '💀', 'rare', { when: { foeLow: { damage: 68 } } }),

  b('wildfire', 'Wildfire', '🌋', 'epic', { stats: { dotDmg: 52 }, powers: { bleed: 52 } }),
  b('echo', 'Echoing Blows', '🔔', 'epic', { powers: { echo: 36 } }),
  b('overclock', 'Overclock', '⚙️', 'epic', { stats: { cdr: 18, speed: 8 } }),
  b('titan', 'Titanblood', '🗿', 'epic', { stats: { maxHp: 195, armor: 8 } }),
  b('vampire', 'Vampire', '🦇', 'epic', { stats: { lifesteal: 12, damage: 21 } }),
  b('lastStand', 'Last Stand', '🚩', 'epic', { when: { low: { damage: 105, armor: 30, lifesteal: 10 } } }),
  b('war', 'War Drums', '🥁', 'epic', { powers: { war: 75 } }),
  b('blur', 'Blur', '💨', 'epic', { stats: { dodge: 13, speed: 10 } }),
  b('crown', 'Heavy Crown', '👑', 'epic', { stats: { ultCost: 25, ultStart: 25 }, when: { ult: { damage: 68 } } }),
  b('plated', 'Plated', '🔰', 'epic', { powers: { plate: 10 } }),

  b('godhand', 'Godhand', '✋', 'legendary', { stats: { damage: 90, splash: 22 } }),
  b('undying', 'Undying', '🕊️', 'legendary', { stats: { maxHp: 120 }, powers: { cheatDeath: 135 } }),
  b('timeless', 'Timeless', '⌛', 'legendary', { stats: { cdr: 28 }, powers: { freeCast: 18 } }),
  b('triple', 'Loaded Fate', '🎲', 'legendary', { stats: { crit: 10 }, powers: { fate: 14 } }),
  b('sunheart', 'Sunheart', '☀️', 'legendary', { stats: { regen: 8, heal: 38 }, powers: { healDamage: 45 } }),
  b('collapse', 'Half-Life', '☢️', 'legendary', { stats: { damage: 22 }, powers: { halflife: 14 } }),
  b('eternalQ', 'Endless Finale', '🌠', 'legendary', { stats: { ultCost: 30 }, powers: { ultRefund: 40 } }),
];

const BY_ID = new Map(BOONS.map((x) => [x.id, x]));
export const getBoon = (id: string): Boon | undefined => BY_ID.get(id);
