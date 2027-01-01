/**
 * What an ability of a High Lab champion is made of. A technique (or a weapon's own attack) starts from `skill({...})`,
 * two mods change its numbers, and `LabFight` plays whatever comes out: it knows the forms below and nothing about any
 * one technique, so a new technique or mod is only ever a row in `Techniques.ts`.
 */

/**
 * - `shot`: `n` flying things in a fan. `beam`: a straight line that hits at once. `arc`: a swing in front. `ring`: a burst round the caster.
 * - `drop`: circles that go off after `delay`, at the target (`line` > 0: marching out from the caster instead; `stick`: on the enemy).
 * - `zone`: ground that stays. `trap`: sits until somebody comes near. `move`: dash, blink or leap. `self`: only what it does for the caster.
 * - `minion`: critters that fight. `orbit`: things that circle the caster. `tether`: a line held to an enemy.
 */
export type Form = 'shot' | 'beam' | 'arc' | 'ring' | 'drop' | 'zone' | 'trap' | 'move' | 'self' | 'minion' | 'orbit' | 'tether';
export type MinionKind = 'squire' | 'archer' | 'bomber' | 'wolf' | 'turret';
/** How it is drawn. */
export type Look = 'orb' | 'bolt' | 'arrow' | 'bullet' | 'crescent' | 'disc' | 'bomb' | 'spike' | 'star' | 'hook' | 'needle' | 'shell' | 'feather' | 'holy' | 'fire' | 'frost' | 'thorn' | 'void' | 'steel';

export interface Skill {
  form: Form; look: Look;
  dmg: number;
  /** How many at once, the angle they fan over (radians), and how far apart or scattered (px). */
  n: number; fan: number; gap: number;
  /** Goes off this many times, this far apart, after this long a wind-up (ms). */
  times: number; every: number; wind: number;
  cd: number;
  speed: number; range: number; r: number;
  pierce: number; bounce: number; home: number; back: boolean; split: number; boom: number; weave: number; lob: boolean; reel: boolean;
  delay: number; line: number; stick: boolean;
  life: number; tick: number; follow: boolean; pull: number; grow: number;
  move: 'dash' | 'blink' | 'leap'; ms: number; away: boolean;
  minion: MinionKind; hp: number; loyal: boolean; burst: number;
  /** What it leaves on whoever it hits. Times in ms; `slow`, `expose` and `weaken` are shares. */
  slow: number; slowMs: number; stun: number; burn: number; burnMs: number; knock: number; expose: number; weaken: number; bleed: number; doom: number; zap: number;
  /** What each hit is worth more for. */
  far: number; near: number; low: number; fresh: number; hurt: number; moving: number; planted: number; giant: number; third: number; grudge: number; behind: number; crit: number;
  /** What casting it does for the caster. */
  heal: number; shield: number; haste: number; ward: number; might: number; rush: number; thorns: number; mirror: number; selfMs: number; cost: number; cleanse: boolean; step: number;
  leech: number; refund: number; stock: number; echo: number; after: number; gift: number; /** A crescent of this much damage flies on from the last swing. */ trail: number;
}

const BASE: Skill = {
  form: 'shot', look: 'orb', dmg: 0, n: 1, fan: 0, gap: 0, times: 1, every: 120, wind: 0, cd: 5000,
  speed: 520, range: 520, r: 8, pierce: 0, bounce: 0, home: 0, back: false, split: 0, boom: 0, weave: 0, lob: false, reel: false,
  delay: 600, line: 0, stick: false, life: 0, tick: 400, follow: false, pull: 0, grow: 0,
  move: 'dash', ms: 180, away: false, minion: 'squire', hp: 30, loyal: false, burst: 0,
  slow: 0, slowMs: 1600, stun: 0, burn: 0, burnMs: 3000, knock: 0, expose: 0, weaken: 0, bleed: 0, doom: 0, zap: 0,
  far: 0, near: 0, low: 0, fresh: 0, hurt: 0, moving: 0, planted: 0, giant: 0, third: 0, grudge: 0, behind: 0, crit: 0,
  heal: 0, shield: 0, haste: 0, ward: 0, might: 0, rush: 0, thorns: 0, mirror: 0, selfMs: 3000, cost: 0, cleanse: false, step: 0,
  leech: 0, refund: 0, stock: 1, echo: 0, after: 0, gift: 0, trail: 0,
};

export const skill = (o: Partial<Skill>): Skill => ({ ...BASE, ...o });

/** What a mod may need of the ability it goes on. */
export type Tag = 'hit' | 'shot' | 'area' | 'swing' | 'lasting' | 'spread' | 'placed' | 'summon' | 'move';

export function tagsOf(s: Skill): Set<Tag> {
  const t = new Set<Tag>();
  if (s.dmg > 0) t.add('hit');
  if (s.form === 'shot') t.add('shot');
  if (s.form === 'ring' || s.form === 'drop' || s.form === 'zone' || s.form === 'trap' || (s.form === 'move' && s.move === 'leap')) t.add('area');
  if (s.form === 'arc' || s.form === 'ring' || s.form === 'beam') t.add('swing');
  if (s.form === 'zone' || s.form === 'orbit' || s.form === 'tether' || s.form === 'trap') t.add('lasting');
  if (s.form === 'zone' || s.form === 'orbit' || s.form === 'trap') t.add('spread');
  if (s.form === 'zone' || s.form === 'trap' || s.form === 'minion') t.add('placed');
  if (s.form === 'minion') t.add('summon');
  if (s.form === 'move') t.add('move');
  return t;
}

/**
 * What an ability is worth each second in plain damage, from its own numbers. Prices come from this, so an ability made
 * stronger costs more without anybody having to remember to say so. `ult`: used about once in twelve seconds.
 */
export function worthOf(s: Skill, rate = 1, ult = false): number {
  const cd = Math.max(0.12, (ult ? 12000 : s.cd * rate) / 1000);
  // How many of its hits land on one enemy who is trying to get away.
  const many = s.form === 'shot' ? 1 + (s.n - 1) * (s.home ? 0.7 : Math.max(0.2, 0.65 - s.fan * 0.4)) : s.form === 'drop' ? 1 + (s.n - 1) * 0.3 : s.form === 'trap' ? 1 + (s.n - 1) * 0.3 : 1;
  const sure = { shot: s.home ? 0.85 : 0.68, beam: 0.7, arc: 0.85, ring: 0.8, drop: s.stick ? 0.95 : 0.55, zone: 0.4, trap: 0.5, move: 0.7, self: 1, minion: 0.55, orbit: 0.55, tether: 0.7 }[s.form];
  let per = s.dmg * many * s.times * sure;
  if (s.form === 'zone' || s.form === 'tether') per = s.dmg * (s.form === 'tether' ? 1 + (s.n - 1) * 0.3 : 1 + (s.n - 1) * (s.line > 0 ? 0.1 : 0.35)) * (s.life / s.tick) * sure;
  if (s.form === 'orbit') per = s.dmg * s.n * (s.life / 900) * sure;
  if (s.form === 'minion') { const k = 1 + (s.n - 1) * 0.6; per = s.dmg * k * (s.life / 1000) * sure + s.hp * k * 0.12 + s.burst * k * 0.6; }
  const bonus = 1 + s.far * 0.45 + s.near * 0.4 + s.low * 0.35 + s.fresh * 0.2 + s.hurt * 0.4 + s.moving * 0.7 + s.planted * 0.45 + s.third / 3 + s.grudge * 2.4 + s.behind * 0.25 + s.crit
    + s.expose * 0.6 + s.doom * 0.8 + s.zap * 0.7 + (s.form === 'shot' ? s.pierce * 0.03 + Math.min(s.bounce, 3) * 0.05 + (s.back ? 0.35 : 0) + s.split * 0.1 : 0);
  const splash = s.boom > 0 ? 1 + s.boom / 400 : 1, reach = 1 + Math.min(700, s.form === 'arc' || s.form === 'ring' ? s.r : s.range) / 2800;
  let v = (per * bonus + s.giant * 90) * splash * reach;
  const hits = Math.min(4, Math.max(1, s.times * many)), landed = s.dmg > 0 ? sure : 0;
  // Damage over time does not stack with itself, so it cannot be worth more than running without a break.
  v += Math.min(s.burn * s.burnMs / 1000, s.burn * cd) * landed + Math.min(s.bleed * 3, s.bleed * cd) * landed * 0.7;
  v += (s.slow * s.slowMs / 1000 * 5 + s.stun / 1000 * 16 + Math.abs(s.knock) / 110 + s.weaken * 14) * landed + s.pull / 30;
  v += (per * bonus) * s.leech * 0.9 + s.giant * 50 * (hits - 1) + s.echo * per * 0.8 + s.after * 0.7 + s.trail * 0.7 + s.gift * 0.5;
  v += s.heal * 0.8 + s.shield * 0.65 + s.selfMs / 1000 * (s.haste * 7 + s.ward * 14 + s.might * 16 + s.rush * 16 + s.mirror * 12) + s.thorns * 1.3 + (s.cleanse ? 5 : 0) + s.step / 40;
  v += s.form === 'move' ? 7 + s.range / 60 : 0;
  v *= 1 + s.refund * 0.6 + (s.stock - 1) * 0.12;
  v -= s.cost * 90;
  return Math.max(0.4, v / cd);
}
