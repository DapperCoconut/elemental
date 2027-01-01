import { ARMOR_MAP, ARMOR_SLOTS, type ArmorSlot, type Boon, DYES, DYE_PARTS, type DyePart, FISTS, isSize, LOOKS, LOOK_SORTS, type LookSort, MAX_BASE_POURS, MAX_GEAR_POURS, ORE_MAP, ORES, oreNeeded, POTION_MAP, SIZES, type SizeId, TRAIT_MAP, WEAPON_MAP, WEAPONS, WOOD_MAP } from './Parts';
import { type Skill, skill, worthOf } from './Skill';
import { buildSkill, MOD_MAP, modFits, SKILL_SLOTS, type SkillSlot, TECH_MAP } from './Techniques';

/**
 * A High Lab champion: how one is written down (saved, posted, sent to the other player), checked, worked out into the
 * numbers it fights with, and priced. No Phaser here: the fight, the lab, the menu and the test script all read this.
 */

/** A forged thing. `t` is its mold; `m` its ores, one for each the mold takes; `h` its handle. */
export interface Gear { t: string; m: string[]; h?: string; /** Transmogrified. */ gun?: 1; /** Potions poured on it. */ p?: string[]; /** Dye. */ d?: number }
export interface Training { t: string; m: string[] }
export interface Champion {
  v: 1;
  /** Its name, and who made it. */
  n: string; by: string;
  size: SizeId;
  /** How good a one of its size it is: health, speed and damage, 0 to 100. */
  roll: [number, number, number];
  trait: string;
  weapon: Gear | null;
  armor: Partial<Record<ArmorSlot, Gear>>;
  skills: Partial<Record<SkillSlot, Training>>;
  p: string[];
  dye: Partial<Record<DyePart, number>>;
  look: Record<LookSort, string>;
}

/** The god's whole POWER: nothing dearer can ever be sent down. */
export const MAX_PRICE = 400;
export const MIN_PRICE = 40;
export const NAME_MAX = 18;

export function freshChampion(size: SizeId, roll: [number, number, number], trait = '', name = ''): Champion {
  return { v: 1, n: name, by: '', size, roll, trait, weapon: null, armor: {}, skills: {}, p: [], dye: {}, look: { aura: '', trail: '', hair: 'short', face: 'smile' } };
}
export const copyChampion = (c: Champion): Champion => JSON.parse(JSON.stringify(c)) as Champion;

// ── Checking ─────────────────────────────────────────────────────────────

const list = (v: unknown, ok: (s: string) => boolean, max: number): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && ok(x)).slice(0, max) : []);
const dyeOf = (v: unknown): number | undefined => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < DYES.length ? v : undefined);

export function cleanGear(v: unknown, kind: 'weapon' | 'armor'): Gear | null {
  const g = (v ?? null) as Partial<Gear> | null;
  if (!g || typeof g !== 'object' || typeof g.t !== 'string') return null;
  const def = kind === 'weapon' ? WEAPON_MAP.get(g.t) : undefined;
  if (kind === 'weapon' ? !def : !ARMOR_MAP.has(g.t)) return null;
  const m = list(g.m, (s) => ORE_MAP.has(s), oreNeeded(g.t));
  if (m.length !== oreNeeded(g.t)) return null;
  const out: Gear = { t: g.t, m }, d = dyeOf(g.d), p = list(g.p, (s) => POTION_MAP.get(s)?.on === 'gear', MAX_GEAR_POURS);
  if (def?.handle) { if (typeof g.h !== 'string' || !WOOD_MAP.has(g.h)) return null; out.h = g.h; }
  if (def && g.gun === 1) out.gun = 1;
  if (p.length) out.p = p;
  if (d !== undefined) out.d = d;
  return out;
}

/** A champion from a save, or from a stranger's machine: anything that could not have been made in the lab is dropped. Null if there is no body left. */
export function cleanChampion(v: unknown, cleanName: (s: string) => string = (s) => s): Champion | null {
  const c = (v ?? null) as Partial<Champion> | null;
  if (!c || typeof c !== 'object' || !isSize(c.size)) return null;
  const roll = [0, 1, 2].map((i) => { const n = Array.isArray(c.roll) ? c.roll[i] : 50; return typeof n === 'number' && Number.isFinite(n) ? Math.round(Math.min(100, Math.max(0, n))) : 50; }) as [number, number, number];
  const text = (s: unknown, max: number): string => (typeof s === 'string' ? cleanName(s.slice(0, max)).slice(0, max) : '');
  const out = freshChampion(c.size, roll, typeof c.trait === 'string' && TRAIT_MAP.has(c.trait) ? c.trait : '', text(c.n, NAME_MAX));
  out.by = text(c.by, 14);
  out.weapon = cleanGear(c.weapon, 'weapon');
  for (const s of ARMOR_SLOTS) { const g = cleanGear(c.armor?.[s], 'armor'); if (g && g.t === s) out.armor[s] = g; }
  for (const s of SKILL_SLOTS) {
    const k = c.skills?.[s], tech = typeof k?.t === 'string' ? TECH_MAP.get(k.t) : undefined;
    if (!k || !tech || (tech.ult && s !== 'q')) continue;
    const mods = [...new Set(list(k.m, (id) => MOD_MAP.has(id) && modFits(MOD_MAP.get(id)!, tech), 8))].slice(0, 2);
    out.skills[s] = { t: k.t, m: mods };
  }
  out.p = list(c.p, (s) => POTION_MAP.get(s)?.on === 'base', MAX_BASE_POURS);
  for (const part of DYE_PARTS) { const d = dyeOf(c.dye?.[part]); if (d !== undefined) out.dye[part] = d; }
  for (const s of LOOK_SORTS) { const id = c.look?.[s]; if (typeof id === 'string' && LOOKS[s].some((l) => l.id === id)) out.look[s] = id; }
  return out;
}

/** For a relay, whose parts are cut at colons. */
export const packChampion = (c: Champion): string => btoa(unescape(encodeURIComponent(JSON.stringify(c))));
export function unpackChampion(s: string, cleanName?: (s: string) => string): Champion | null {
  try { return cleanChampion(JSON.parse(decodeURIComponent(escape(atob(s)))), cleanName); } catch { return null; }
}

// ── Working out ──────────────────────────────────────────────────────────

export interface Built {
  hp: number; speed: number; dmg: number; /** Cooldowns, lower is faster. */ rate: number;
  /** What is left of a hit. */ resist: number;
  dodge: number; regen: number; thorns: number; crit: number; leech: number; low: number;
  size: number;
  click: Skill; clickName: string; clickText: string;
  skills: Partial<Record<SkillSlot, Skill>>;
  price: number;
}

const mixOre = (m: readonly string[], f: (o: (typeof ORES)[number]) => number): number => m.reduce((n, id) => n + f(ORE_MAP.get(id)!), 0) / Math.max(1, m.length);

/** The ability a weapon gives: its shape, its metal and handle, and what was poured on it. */
export function weaponSkill(g: Gear | null): Skill {
  if (!g) return { ...FISTS };
  const def = WEAPON_MAP.get(g.t)!, s = skill(g.gun ? def.gun.hit : def.hit), wood = g.h ? WOOD_MAP.get(g.h) : undefined;
  s.dmg *= mixOre(g.m, (o) => o.dmg) * (wood?.dmg ?? 1);
  s.cd *= mixOre(g.m, (o) => o.rate) * (wood?.rate ?? 1);
  if (s.form === 'arc' || s.form === 'ring') s.r *= wood?.reach ?? 1; else s.range *= wood?.reach ?? 1;
  const part = 1 / g.m.length;
  const boons: [Boon, number][] = [...g.m.flatMap((id): [Boon, number][] => { const b = ORE_MAP.get(id)!.boon; return b ? [[b, part]] : []; }), ...(wood?.boon ? [[wood.boon, 1] as [Boon, number]] : [])];
  for (const id of g.p ?? []) { const p = POTION_MAP.get(id)!; s.dmg *= p.gearDmg ?? 1; s.cd *= p.gearRate ?? 1; if (p.boon) boons.push([p.boon, 1]); }
  // Weapons that hit all the time leave as much on a body in a second as those that hit once.
  const often = Math.min(1, (s.cd / Math.max(1, s.n * s.times * 0.7)) / 520);
  for (const [b, k] of boons) {
    s.burn += ((b.burn ?? 0) + (b.poison ?? 0)) * k; s.bleed += (b.bleed ?? 0) * k;
    s.slow = Math.min(0.55, s.slow + (b.slow ?? 0) * k); s.zap += (b.zap ?? 0) * k; s.leech += (b.leech ?? 0) * k; s.crit += (b.crit ?? 0) * k;
    s.expose += (b.expose ?? 0) * k; s.weaken += (b.weaken ?? 0) * k; s.low += (b.low ?? 0) * k; s.knock += (b.knock ?? 0) * k;
    if (b.stun) s.stun += b.stun * k * 380 * often;
  }
  return s;
}

/** Everything about the body itself: its size, roll, trait, potions, armor and what rare metal lends it. */
function bodyOf(c: Champion): Omit<Built, 'click' | 'clickName' | 'clickText' | 'skills' | 'price'> {
  const z = SIZES[c.size], at = (r: readonly [number, number], n: number): number => r[0] + (r[1] - r[0]) * (n / 100);
  const b = { hp: at(z.hp, c.roll[0]), speed: at(z.speed, c.roll[1]), dmg: at(z.dmg, c.roll[2]), rate: 1, resist: 1, dodge: 0, regen: 0, thorns: 0, crit: 0, leech: 0, low: 0, size: z.scale };
  let flat = 0;
  const add = (o: Boon | undefined, k = 1): void => {
    if (!o) return;
    b.hp *= 1 + (o.hp ?? 0) * k; b.speed *= 1 + (o.speed ?? 0) * k; b.dmg *= 1 + (o.dmg ?? 0) * k; b.rate *= 1 - (o.haste ?? 0) * k; b.resist *= 1 - (o.resist ?? 0) * k;
    b.dodge += (o.dodge ?? 0) * k; b.regen += (o.regen ?? 0) * k; b.thorns += (o.thorns ?? 0) * k; b.crit += (o.crit ?? 0) * k; b.leech += (o.leech ?? 0) * k; b.low += (o.low ?? 0) * k;
  };
  const trait = TRAIT_MAP.get(c.trait);
  add(trait?.boon); b.size *= trait?.scale ?? 1;
  for (const id of c.p) { const p = POTION_MAP.get(id)!; add(p.boon); b.size *= p.scale ?? 1; }
  for (const s of ARMOR_SLOTS) {
    const g = c.armor[s];
    if (!g) continue;
    for (const id of g.m) { const o = ORE_MAP.get(id)!; flat += o.hp; b.resist *= 1 - o.resist; b.speed *= 1 - o.weight; add(o.armor, 1 / g.m.length); }
    for (const id of g.p ?? []) { const p = POTION_MAP.get(id)!, q = p.boon ?? {}; flat += p.gearHp ?? 0; add({ thorns: q.thorns, resist: q.resist, haste: q.haste, speed: q.speed, leech: (q.leech ?? 0) / 2, crit: (q.crit ?? 0) / 2 }); }
  }
  const wood = c.weapon?.h ? WOOD_MAP.get(c.weapon.h)?.boon : undefined;
  b.regen += wood?.regen ?? 0;
  b.hp = Math.round(b.hp + flat);
  b.dodge = Math.min(0.32, b.dodge); b.resist = Math.max(0.45, b.resist); b.rate = Math.max(0.55, b.rate); b.speed = Math.max(0.6, Math.min(1.6, b.speed)); b.size = Math.max(0.62, Math.min(1.65, b.size));
  return b;
}

/** A Swordsman with no mods has about 5,000 of this and costs 75. */
const PER_POWER = 72;

export function build(c: Champion): Built {
  const b = bodyOf(c), click = weaponSkill(c.weapon), def = c.weapon ? WEAPON_MAP.get(c.weapon.t)! : null;
  // The body's own luck, thirst and cruelty go into everything it does.
  const lend = (s: Skill): Skill => { s.crit += b.crit; s.leech += b.leech; s.low += b.low; return s; };
  lend(click);
  const skills: Built['skills'] = {};
  let worth = worthOf(click, b.rate) * (click.form === 'shot' ? 1.1 : 1);
  for (const slot of SKILL_SLOTS) {
    const k = c.skills[slot], tech = k && TECH_MAP.get(k.t);
    if (!k || !tech) continue;
    skills[slot] = lend(buildSkill(tech, k.m.map((id) => MOD_MAP.get(id)), slot));
    worth += worthOf(skills[slot]!, b.rate, slot === 'q');
  }
  // An untrained Q is Martyrdom, which is worth about this to any body.
  if (!skills.q) worth += b.hp / 40;
  const tough = (b.hp + b.regen * 18) / b.resist / (1 - b.dodge) * (1 + b.thorns * 0.02) * (1 + (1 - b.size) * 0.25);
  // Strength wants both halves: a body twice as tough is worth twice as much of whatever it can do.
  const raw = (tough * Math.max(6, worth * b.dmg) * Math.pow(b.speed, 0.6)) / PER_POWER;
  return {
    ...b, click, clickName: def ? (c.weapon!.gun ? def.gun.name : def.name) : 'Bare Fists', clickText: def ? (c.weapon!.gun ? def.gun.text : def.text) : 'Quick, weak punches.', skills,
    price: Math.max(MIN_PRICE, Math.round(raw / 5) * 5),
  };
}

export const gearName = (g: Gear): string => {
  const w = WEAPON_MAP.get(g.t), most = [...new Set(g.m)].sort((a, b) => g.m.filter((x) => x === b).length - g.m.filter((x) => x === a).length).slice(0, 2).map((id) => ORE_MAP.get(id)!.name).join('-');
  return `${most} ${w ? (g.gun ? w.gun.name : w.name) : ARMOR_MAP.get(g.t)?.name ?? ''}`;
};
/** What color its metal is: the dye on it, or its ores together. */
export function gearColor(g: Gear): number {
  if (g.d !== undefined) return DYES[g.d].color;
  const c = [0, 0, 0];
  for (const id of g.m) { const o = ORE_MAP.get(id)!.color; c[0] += o >> 16; c[1] += (o >> 8) & 255; c[2] += o & 255; }
  return c.reduce((n, v) => (n << 8) | Math.round(v / g.m.length), 0);
}
export const gearGlow = (g: Gear): number | undefined => g.m.map((id) => ORE_MAP.get(id)!.glow).find((x) => x !== undefined);

const HAIR = 0x4a3020, SKIN = 0xf0c060, SHIRT = 0x8a6a2a, PANTS = 0x4a3a28;
/** Undyed, a base is the plain gold of whoever made it. */
export function dyeColor(c: Champion, part: DyePart): number {
  const d = c.dye[part];
  return d !== undefined ? DYES[d].color : { skin: SKIN, hair: HAIR, shirt: SHIRT, pants: PANTS, power: 0xffd34a }[part];
}

// ── Making one up ────────────────────────────────────────────────────────

const FIRST = ['Auro', 'Bram', 'Cass', 'Dorn', 'Eska', 'Fenn', 'Gild', 'Hale', 'Ixo', 'Jora', 'Kest', 'Lumen', 'Mirek', 'Nyx', 'Orrin', 'Pell', 'Quill', 'Rook', 'Sable', 'Thane', 'Umber', 'Vex', 'Wren', 'Zeph'];
const LAST = ['the Gilded', 'the Second', 'Ironjaw', 'Halfgod', 'the Loud', 'Goldhand', 'the Unfinished', 'of the Vat', 'Longstride', 'the Patient', 'Brightblade', 'the Spare', 'Nine-Lives', 'the Bold'];
const pick = <T,>(l: readonly T[], r: () => number): T => l[Math.floor(r() * l.length)];
export const randomName = (r: () => number = Math.random): string => { const s = r() < 0.6 ? `${pick(FIRST, r)} ${pick(LAST, r)}` : pick(FIRST, r); return s.length > NAME_MAX ? s.split(' ')[0] : s; };

/** A whole champion out of nothing but dice, for the bots. Never dearer than `budget`. */
export function rollChampion(budget: number, r: () => number = Math.random, best = 4): Champion {
  const ores = ORES.filter((o) => o.rarity <= best), woods = [...WOOD_MAP.values()].filter((w) => w.rarity <= best), techs = [...TECH_MAP.values()], mods = [...MOD_MAP.values()];
  let last: Champion | null = null;
  for (let tries = 0; tries < 60; tries++) {
    const c = freshChampion(pick(['small', 'normal', 'normal', 'big'] as const, r), [r() * 100, r() * 100, r() * 100].map(Math.round) as [number, number, number], r() < 0.4 ? pick([...TRAIT_MAP.keys()], r) : '', randomName(r));
    const w = pick(WEAPONS, r), metal = pick(ores, r).id;
    c.weapon = { t: w.id, m: Array.from({ length: w.ore }, () => (r() < 0.7 ? metal : pick(ores, r).id)), ...(w.handle ? { h: pick(woods, r).id } : {}), ...(r() < 0.35 ? { gun: 1 as const } : {}) };
    const plate = pick(ores, r).id;
    for (const s of ARMOR_SLOTS) if (r() < 0.45) c.armor[s] = { t: s, m: Array.from({ length: oreNeeded(s) }, () => plate) };
    for (const slot of SKILL_SLOTS) {
      if (slot === 'q' && r() < 0.25) continue;
      const pool = techs.filter((x) => (slot === 'q' ? x.ult || r() < 0.3 : !x.ult) && !Object.values(c.skills).some((k) => k?.t === x.id)), tech = pick(pool, r);
      if (!tech) continue;
      const fit = mods.filter((x) => modFits(x, tech)), a = pick(fit, r), b = pick(fit, r);
      c.skills[slot] = { t: tech.id, m: a === b ? [a.id] : [a.id, b.id] };
    }
    for (let i = 0; i < 3; i++) if (r() < 0.4) c.p.push(pick([...POTION_MAP.values()].filter((p) => p.on === 'base'), r).id);
    for (const part of DYE_PARTS) if (r() < 0.75) c.dye[part] = Math.floor(r() * DYES.length);
    for (const s of LOOK_SORTS) c.look[s] = pick(LOOKS[s], r).id;
    const price = build(c).price;
    if (price <= budget && price >= Math.min(60, budget * 0.6)) return c;
    if (price <= budget) last = c;
  }
  return last ?? freshChampion('small', [0, 0, 0], '', randomName(r));
}
