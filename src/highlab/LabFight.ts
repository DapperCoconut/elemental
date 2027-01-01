import Phaser from 'phaser';
import { clearDebuffs } from '../combat/StatusEffects';
import { Fighter, splashOf } from '../entities/Fighter';
import type { KitArenaApi, Owner } from '../elements/kits/KitModule';
import { TAU } from '../elements/kits/ElementVisuals';
import type { Built, Champion } from './Champion';
import { dyeColor } from './Champion';
import { LabMinions } from './LabMinions';
import type { Skill } from './Skill';
import type { SkillSlot } from './Techniques';
import { paintFight } from './LabFightArt';

/**
 * Plays whatever a High Lab champion was taught. `ImmortalityKit` owns the champion's body, power and death; this owns
 * its five abilities, and knows only the forms in `Skill.ts`, never one technique by name.
 *
 * Online each machine plays both sides' casts, but only the caster's hurts anyone. What a hit leaves on the other player
 * (slow, stun, shove, weakness) goes over as `imx-st`, and summons as the owner's machine has them (`LabMinions`).
 */
export type LabSlot = 'click' | SkillSlot;
export const LAB_SLOTS: readonly LabSlot[] = ['click', 'e', 'r', 'f', 'q'];
export interface Pt { x: number; y: number }
export type Pose = 'punch' | 'sweep' | 'slam' | 'dash' | 'flex' | 'raise';

export interface LabBody { champ: Champion; built: Built }

/** What the kit lends this. */
export interface LabHost {
  readonly api: KitArenaApi & { addEnemyBody(f: Fighter): void; removeEnemyBody(f: Fighter): void };
  readonly now: number;
  /** One against one with somebody else's machine. */
  readonly online: boolean;
  body(owner: Owner): LabBody | null;
  fighter(owner: Owner): Fighter;
  simulates(owner: Owner): boolean;
  targetsOf(owner: Owner): Fighter[];
  aim(owner: Owner): Pt;
  clamp(x: number, y: number, pad?: number): Pt;
  hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, o: { aoe?: boolean; dot?: boolean }): number;
  dash(owner: Owner, vx: number, vy: number, ms: number, each: (t: Fighter) => void, r: number, end: () => void): void;
  pose(owner: Owner, act: Pose, ang: number, ms?: number): void;
  sfx(owner: Owner, name: string, x: number, rate?: number, volume?: number): void;
  send(id: string): void;
  mx(x: number): number;
}

/** One use of an ability: everything it throws, leaves or calls keeps hold of this. */
export interface Cast {
  owner: Owner; slot: LabSlot; s: Skill; color: number; k: number;
  tx: number; ty: number; ang: number; third: boolean; paid: boolean; seed: number;
}
export interface Shot { c: Cast; x: number; y: number; vx: number; vy: number; gone: number; range: number; r: number; hits: Set<Fighter>; left: number; bounces: number; home: number; back: number; split: number; phase: number; born: number; lob: { x: number; y: number; ms: number } | null; k: number }
export interface Drop { c: Cast; x: number; y: number; born: number; at: number; on: Fighter | null; r: number; dmg: number }
export interface Zone { c: Cast; x: number; y: number; dx: number; dy: number; born: number; until: number; share: { next: number; hit: Set<Fighter> } }
export interface Trap { c: Cast; x: number; y: number; dx: number; dy: number; born: number; until: number }
export interface Orbit { c: Cast; born: number; until: number; hit: Map<Fighter, number>[] }
export interface Tether { c: Cast; on: Fighter; born: number; until: number; next: number }
export interface Fx { kind: 'arc' | 'ring' | 'beam' | 'burst' | 'spark' | 'zap' | 'puff' | 'gain' | 'dodge' | 'charge' | 'ghost'; look: Skill['look']; color: number; x: number; y: number; x2: number; y2: number; ang: number; fan: number; r: number; born: number; ms: number; dir: number }

interface Buff { until: number; k: number }
interface Side {
  uses: Record<LabSlot, { have: number; next: number }>; casts: Record<LabSlot, number>; windUntil: number; windFrom: number;
  shield: number; shieldUntil: number; haste: Buff; ward: Buff; might: Buff; rush: Buff; mirror: Buff; thorns: Buff;
  stillSince: number; lastX: number; lastY: number; moving: boolean; mx: number; my: number; regen: number; trailAt: number;
  grudge: Map<string, { n: number; until: number }>;
}
const off = (): Buff => ({ until: 0, k: 0 });
const side = (): Side => ({
  uses: { click: { have: 1, next: 0 }, e: { have: 1, next: 0 }, r: { have: 1, next: 0 }, f: { have: 1, next: 0 }, q: { have: 1, next: 0 } }, casts: { click: 0, e: 0, r: 0, f: 0, q: 0 }, windUntil: 0, windFrom: 0,
  shield: 0, shieldUntil: 0, haste: off(), ward: off(), might: off(), rush: off(), mirror: off(), thorns: off(), stillSince: 0, lastX: 0, lastY: 0, moving: false, mx: 1, my: 0, regen: 0, trailAt: 0, grudge: new Map(),
});
interface Woe { by: Owner; slow: number; slowUntil: number; burn: number; burnUntil: number; burnNext: number; bleed: number; bleedUntil: number; bleedAcc: number; x: number; y: number; expose: number; exposeUntil: number; weaken: number; weakenUntil: number }

const BOTH: readonly Owner[] = ['player', 'npc'];
const ECHO_MS = 380;
/** The most any one hit may take as a share of somebody's whole health. */
const GIANT_CAP = 14;

export class LabFight {
  shots: Shot[] = []; drops: Drop[] = []; zones: Zone[] = []; traps: Trap[] = []; orbits: Orbit[] = []; tethers: Tether[] = []; fx: Fx[] = [];
  readonly minions: LabMinions;
  private later: { at: number; owner: Owner; run: () => void }[] = [];
  private pushes: { f: Fighter; vx: number; vy: number; until: number }[] = [];
  private woes = new Map<Fighter, Woe>();
  private sides: Record<Owner, Side> = { player: side(), npc: side() };
  private sent = { at: 0, key: '' };

  constructor(readonly host: LabHost) { this.minions = new LabMinions(this); }

  get now(): number { return this.host.now; }
  side(o: Owner): Side { return this.sides[o]; }
  get busy(): boolean { return !!(this.shots.length || this.drops.length || this.zones.length || this.traps.length || this.orbits.length || this.tethers.length || this.fx.length || this.later.length || this.woes.size || this.pushes.length || this.minions.any); }

  reset(): void {
    this.shots = []; this.drops = []; this.zones = []; this.traps = []; this.orbits = []; this.tethers = []; this.fx = []; this.later = []; this.pushes = [];
    for (const f of this.woes.keys()) f.immortalitySlowMult = 1;
    this.woes.clear(); this.sides = { player: side(), npc: side() }; this.minions.reset();
  }
  /** A new champion is down, or the last one is dead: nothing half-cast goes off. */
  fresh(owner: Owner): void {
    const b = this.host.body(owner), s = (this.sides[owner] = side());
    if (b) for (const slot of LAB_SLOTS) s.uses[slot].have = this.skill(owner, slot)?.stock ?? 1;
    s.stillSince = this.now;
    this.later = this.later.filter((l) => l.owner !== owner);
    this.orbits = this.orbits.filter((o) => o.c.owner !== owner); this.tethers = this.tethers.filter((o) => o.c.owner !== owner);
  }

  skill(owner: Owner, slot: LabSlot): Skill | null { const b = this.host.body(owner); return b ? (slot === 'click' ? b.built.click : b.built.skills[slot] ?? null) : null; }
  fxAdd(kind: Fx['kind'], c: { color: number; s: { look: Skill['look'] } }, x: number, y: number, o: Partial<Fx> = {}): void {
    this.fx.push({ kind, look: c.s.look, color: c.color, x, y, x2: x, y2: y, ang: 0, fan: 1.6, r: 30, born: this.now, ms: 260, dir: 1, ...o });
    if (this.fx.length > 260) this.fx.splice(0, this.fx.length - 260);
  }
  bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private alive(f: Fighter): boolean { return f.active && f.hp > 0; }
  private on(b: Buff): number { return this.now < b.until ? b.k : 0; }

  // ── What the kit reads ───────────────────────────────────────────────────

  dmgMult(owner: Owner): number { return 1 + this.on(this.sides[owner].might); }
  speedMult(owner: Owner): number { const s = this.sides[owner]; return (1 + this.on(s.haste)) * (this.now < s.windUntil ? 0.5 : 1); }
  resist(owner: Owner): number { return 1 - this.on(this.sides[owner].ward); }
  /** Interrupted: whatever was still to come of it does not. */
  cancel(owner: Owner): boolean { if (!this.winding(owner)) return false; this.sides[owner].windUntil = 0; this.later = this.later.filter((l) => l.owner !== owner); return true; }
  winding(owner: Owner): boolean { return this.now < this.sides[owner].windUntil; }
  shieldOf(owner: Owner): number { return this.now < this.sides[owner].shieldUntil ? this.sides[owner].shield : 0; }
  /** The kit's one answer for how much of a hit reaches the champion's health. */
  soak(owner: Owner, amount: number): number {
    const s = this.sides[owner], had = this.shieldOf(owner); if (had <= 0) return amount;
    const took = Math.min(had, amount); s.shield = had - took;
    if (s.shield <= 0) { this.host.sfx(owner, 'shield-break', this.host.fighter(owner).x, 1.2, 0.5); }
    return amount - took;
  }
  /** Weakened enemies deal less to the champion who weakened them. */
  weakness(owner: Owner, by: object | undefined): number {
    const w = by instanceof Fighter ? this.woes.get(by) : this.host.api.isInvasion ? undefined : this.woes.get(this.host.fighter(owner === 'player' ? 'npc' : 'player'));
    return w && w.by === owner && this.now < w.weakenUntil ? 1 - w.weaken : 1;
  }
  /** The champion was struck for `amount`: whatever bites back. Only ever on its own machine. */
  answer(owner: Owner, amount: number, by: object | undefined): void {
    const b = this.host.body(owner); if (!b || Fighter.effectHit || !this.host.simulates(owner)) return;
    const s = this.sides[owner], back = b.built.thorns + this.on(s.thorns) + amount * this.on(s.mirror); if (back < 1) return;
    const f = this.host.fighter(owner), foe = by instanceof Fighter && by.active && by !== f ? by : this.near(owner, f.x, f.y, 500); if (!foe || !this.alive(foe)) return;
    foe.lastDamageOwner = owner; Fighter.dealEffect(foe, Math.round(back), { source: f, sourceX: f.x, sourceY: f.y });
    this.fxAdd('zap', { color: this.colorOf(owner), s: { look: 'thorn' } }, f.x, f.y, { x2: foe.x, y2: foe.y, ms: 160 });
  }

  colorOf(owner: Owner): number { const b = this.host.body(owner); return this.host.api.color(owner, b ? dyeColor(b.champ, 'power') : 0xffd34a); }

  ready(owner: Owner, slot: LabSlot): boolean { return this.sides[owner].uses[slot].have > 0 && !this.winding(owner) && !!this.skill(owner, slot); }
  private cooldown(owner: Owner, slot: LabSlot): number { const b = this.host.body(owner); return b ? (this.skill(owner, slot)?.cd ?? 1000) * b.built.rate / (1 + this.on(this.sides[owner].rush)) : 1000; }
  /** 0 to 1, how near the next use is. */
  ratio(owner: Owner, slot: LabSlot): number { const u = this.sides[owner].uses[slot]; return u.have > 0 ? 1 : Phaser.Math.Clamp(1 - (u.next - this.now) / this.cooldown(owner, slot), 0, 1); }
  charges(owner: Owner, slot: LabSlot): { have: number; max: number; reload?: number } | null {
    const s = this.skill(owner, slot), u = this.sides[owner].uses[slot]; if (!s || s.stock < 2) return null;
    return { have: u.have, max: s.stock, reload: u.have < s.stock ? Phaser.Math.Clamp(1 - (u.next - this.now) / this.cooldown(owner, slot), 0, 1) : undefined };
  }

  near(owner: Owner, x: number, y: number, max = Infinity, not?: Fighter): Fighter | null {
    let best: Fighter | null = null, d = max;
    for (const t of this.host.targetsOf(owner)) { if (t === not) continue; const k = Math.hypot(t.x - x, t.y - y) - this.bodyR(t); if (k < d) { d = k; best = t; } }
    return best;
  }

  // ── Casting ──────────────────────────────────────────────────────────────

  cast(owner: Owner, slot: LabSlot, tx: number, ty: number): boolean {
    const s = this.skill(owner, slot), f = this.host.fighter(owner), me = this.sides[owner];
    if (!s || !this.host.body(owner)) return false;
    if (this.host.simulates(owner) && !this.ready(owner, slot)) return false;
    const u = me.uses[slot]; if (u.have >= s.stock) u.next = this.now + this.cooldown(owner, slot);
    u.have = Math.max(0, u.have - 1); me.casts[slot]++;
    // The height is the one thing both machines agree on to the pixel, so what is scattered lands in the same places.
    const c: Cast = { owner, slot, s, color: this.colorOf(owner), k: 1, tx, ty, ang: Math.atan2(ty - f.y, tx - f.x), third: s.third > 0 && me.casts[slot] % 3 === 0, paid: false, seed: Math.round(ty) * 7 + me.casts[slot] };
    if (s.cost > 0 && !f.netGhost) { const n = Math.min(f.hp - 1, f.maxHp * s.cost); if (n > 0) f.hp -= n; this.fxAdd('spark', { color: 0xd03040, s }, f.x, f.y, { r: 30 }); }
    if (s.gift > 0) this.drops.push({ c, x: f.x, y: f.y, born: this.now, at: this.now + 900, on: null, r: splashOf(f, 70), dmg: s.gift });
    if (s.step > 0 && s.form !== 'move') { const n = Math.hypot(me.mx, me.my) || 1; this.host.dash(owner, (me.mx / n) * s.step / 0.13, (me.my / n) * s.step / 0.13, 130, () => undefined, 0, () => undefined); }
    if (slot === 'q') { this.fxAdd('ring', c, f.x, f.y, { r: 90, ms: 520 }); this.host.sfx(owner, 'holy-chord', f.x, 1.25, 0.5); }
    if (s.wind > 0) {
      me.windFrom = this.now; me.windUntil = this.now + s.wind;
      this.fxAdd('charge', c, f.x, f.y, { ms: s.wind, r: 34 }); if (s.wind > 250) this.host.sfx(owner, 'beam-charge', f.x, 1.4, 0.4);
      this.after(owner, s.wind, () => this.release(c));
    } else this.release(c);
    if (s.echo > 0) this.after(owner, s.wind + Math.max(ECHO_MS, s.times * s.every + 160), () => this.release({ ...c, k: c.k * s.echo }));
    return true;
  }
  after(owner: Owner, ms: number, run: () => void): void { this.later.push({ at: this.now + ms, owner, run }); }

  /** The wind-up is over: every repeat of it, and what it does for the caster. */
  private release(c: Cast): void {
    const { s, owner } = c; if (!this.host.body(owner)) return;
    this.boons(c);
    for (let i = 0; i < Math.max(1, s.times); i++) if (i === 0) this.perform(c, 0); else this.after(owner, i * s.every, () => this.perform(c, i));
    if (s.after > 0 && s.form !== 'move') this.after(owner, (s.times - 1) * s.every + 110, () => this.shock(c, s.after));
    if (s.trail > 0) this.after(owner, (s.times - 1) * s.every + 60, () => this.throwOne({ ...c, s: { ...s, form: 'shot', look: 'crescent', dmg: s.trail, speed: 540, range: 380, r: 22, pierce: 9, trail: 0 } }, this.aimOf(c), 0));
  }
  private aimOf(c: Cast): number {
    // The player's own keep to the cursor from one repeat to the next; everybody else's go where they were first sent.
    if (c.owner !== 'player') return c.ang;
    const f = this.host.fighter('player'), p = this.host.aim('player'); return Math.atan2(p.y - f.y, p.x - f.x);
  }
  private shock(c: Cast, dmg: number): void {
    const f = this.host.fighter(c.owner), r = splashOf(f, 88);
    this.fxAdd('burst', c, f.x, f.y, { r, ms: 360 }); this.host.sfx(c.owner, 'explosion-small', f.x, 1.1, 0.45); this.blast(c, f.x, f.y, r, dmg);
  }

  private boons(c: Cast): void {
    const { s, owner, k } = c, me = this.sides[owner], f = this.host.fighter(owner), until = this.now + s.selfMs, set = (b: Buff, v: number): void => { if (v <= 0) return; b.k = Math.max(this.on(b), v); b.until = Math.max(b.until, until); };
    set(me.haste, s.haste); set(me.ward, s.ward); set(me.might, s.might); set(me.rush, s.rush); set(me.mirror, s.mirror); set(me.thorns, s.thorns);
    if (s.shield > 0) { me.shield = Math.max(this.shieldOf(owner), s.shield * k); me.shieldUntil = Math.max(me.shieldUntil, until); }
    if (!f.netGhost) { if (s.heal > 0) f.heal(s.heal * k); if (s.cleanse) clearDebuffs(f); }
    if (s.heal + s.shield + s.haste + s.ward + s.might + s.rush + s.mirror + s.thorns > 0 || s.cleanse) this.fxAdd('gain', c, f.x, f.y, { ms: 620, r: 34 });
    if (s.form === 'self') { this.host.pose(owner, 'flex', c.ang); this.host.sfx(owner, s.shield || s.ward || s.mirror ? 'shield-up' : s.heal ? 'holy-chord' : 'roar', f.x, 1.1, 0.5); }
  }

  private perform(c: Cast, i: number): void {
    const { s, owner } = c, h = this.host, f = h.fighter(owner); if (!h.body(owner) || !f.active) return;
    const ang = this.aimOf(c), sim = h.simulates(owner), r = splashOf(f, s.r + s.grow * i);
    switch (s.form) {
      case 'shot': {
        for (let j = 0; j < s.n; j++) this.throwOne(c, s.n > 1 ? ang + s.fan * (j / (s.n - 1) - 0.5) : ang, j);
        h.pose(owner, 'punch', ang, Math.min(300, s.cd));
        h.sfx(owner, { bullet: 'musket', arrow: 'crossbow', needle: 'musket', shell: 'shotgun', disc: 'metal-chakram', hook: 'grapple', bomb: 'whoosh', star: 'sparkle', bolt: 'zap' }[s.look as string] ?? 'whoosh', f.x, s.look === 'needle' ? 1.7 : 1.1 + Math.random() * 0.15, s.cd < 260 ? 0.24 : 0.42); break;
      }
      case 'beam': {
        const a = s.fan > 0 && s.times > 1 ? c.ang + s.fan * (i / (s.times - 1) - 0.5) : ang, ex = f.x + Math.cos(a) * s.range, ey = f.y + Math.sin(a) * s.range;
        const held = s.look === 'steel' || s.look === 'thorn';
        this.fxAdd('beam', c, f.x + Math.cos(a) * 18, f.y + Math.sin(a) * 18, { x2: ex, y2: ey, r: s.r, ms: held ? 170 : 240, ang: a });
        if (sim) for (const t of h.targetsOf(owner)) if (this.offLine(t, f.x, f.y, ex, ey) < s.r + this.bodyR(t)) this.strike(c, t, s.dmg, f.x, f.y, Math.hypot(t.x - f.x, t.y - f.y));
        h.pose(owner, 'punch', a, held ? 200 : 150); h.sfx(owner, held ? (s.look === 'thorn' ? 'whip' : 'stab') : 'light-beam', f.x, held ? 1 : 1.25, s.times > 3 || s.cd < 300 ? 0.2 : 0.45); break;
      }
      case 'arc': {
        this.fxAdd('arc', c, f.x, f.y, { ang, fan: s.fan, r, ms: Math.min(230, 120 + r), dir: (this.sides[owner].casts[c.slot] + i) % 2 ? 1 : -1 });
        if (sim) for (const t of h.targetsOf(owner)) { const d = Math.hypot(t.x - f.x, t.y - f.y), off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - f.y, t.x - f.x) - ang)); if (d < r + this.bodyR(t) && (d < 30 || off < s.fan / 2 + 0.15)) this.strike(c, t, s.dmg, f.x, f.y, d); }
        h.pose(owner, 'sweep', ang, 220); h.sfx(owner, 'slash', f.x, (s.dmg > 14 ? 0.8 : 1.1) + Math.random() * 0.15, s.times > 6 ? 0.25 : 0.45); break;
      }
      case 'ring': this.fxAdd(s.look === 'steel' ? 'arc' : 'burst', c, f.x, f.y, { r, fan: TAU, ang: ang + i * 2, ms: 320 }); this.blast(c, f.x, f.y, r, s.dmg); h.pose(owner, s.look === 'steel' ? 'sweep' : 'slam', ang + i * 2, 260); h.sfx(owner, s.look === 'steel' ? 'slash' : s.look === 'spike' ? 'quake' : 'explosion-small', f.x, 0.9 + i * 0.08, 0.5); break;
      case 'drop': this.dropAll(c, ang); h.pose(owner, s.r > 70 || s.n > 3 ? 'raise' : 'slam', ang, 320); break;
      case 'zone': this.layZones(c, ang); h.pose(owner, 'raise', ang, 400); h.sfx(owner, { fire: 'sizzle', frost: 'frost-blast', thorn: 'vine-grow', holy: 'holy-chord', void: 'black-hole' }[s.look as string] ?? 'whoosh', f.x, 1.1, 0.45); break;
      case 'trap': for (let j = 0; j < s.n; j++) { const at = this.reachable(c, s.range), a = (j / s.n) * TAU, p = h.clamp(at.x + (s.n > 1 ? Math.cos(a) * s.gap : 0), at.y + (s.n > 1 ? Math.sin(a) * s.gap : 0)); this.traps.push({ c, x: p.x, y: p.y, dx: p.x - f.x, dy: p.y - f.y, born: this.now, until: this.now + s.life * this.lasts(owner) }); } h.sfx(owner, 'nail', f.x, 1, 0.4); h.pose(owner, 'slam', ang, 260); break;
      case 'move': this.move(c, ang); break;
      case 'minion': if (sim) this.minions.call(c); h.pose(owner, 'raise', ang, 500); h.sfx(owner, 'holy-chord', f.x, 1.35, 0.4); break;
      case 'orbit': this.orbits.push({ c, born: this.now, until: this.now + s.life * this.lasts(owner), hit: Array.from({ length: s.n }, () => new Map<Fighter, number>()) }); h.pose(owner, 'flex', ang); h.sfx(owner, 'metal-chakram', f.x, 1, 0.4); break;
      case 'tether': {
        const p = c.owner === 'player' ? h.aim('player') : { x: c.tx, y: c.ty }, all = h.targetsOf(owner).filter((t) => Math.hypot(t.x - f.x, t.y - f.y) < s.range + this.bodyR(t)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
        for (const t of all.slice(0, s.n)) this.tethers.push({ c, on: t, born: this.now, until: this.now + s.life, next: this.now });
        if (!all.length) { this.fxAdd('beam', c, f.x, f.y, { x2: f.x + Math.cos(ang) * s.range * 0.6, y2: f.y + Math.sin(ang) * s.range * 0.6, r: 3, ms: 200 }); }
        h.pose(owner, 'punch', ang, 400); h.sfx(owner, s.look === 'bolt' ? 'zap' : 'dark-drain', f.x, 1.1, 0.45); break;
      }
      case 'self': break;
    }
  }
  /** Everything on the floor lasts as long as anybody else's would. */
  private lasts(_o: Owner): number { return 1; }

  private reachable(c: Cast, range: number): Pt { const f = this.host.fighter(c.owner), p = c.owner === 'player' ? this.host.aim('player') : { x: c.tx, y: c.ty }, d = Math.hypot(p.x - f.x, p.y - f.y), k = d > range ? range / d : 1; return this.host.clamp(f.x + (p.x - f.x) * k, f.y + (p.y - f.y) * k, 14); }
  private offLine(t: Pt, ax: number, ay: number, bx: number, by: number): number { const dx = bx - ax, dy = by - ay, u = Phaser.Math.Clamp(((t.x - ax) * dx + (t.y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(t.x - ax - dx * u, t.y - ay - dy * u); }

  private throwOne(c: Cast, ang: number, j: number): void {
    const { s, owner } = c, f = this.host.fighter(owner), x = f.x + Math.cos(ang) * 20, y = f.y + Math.sin(ang) * 20;
    let lob: Shot['lob'] = null;
    if (s.lob) { const p = this.reachable(c, s.range), a = Math.atan2(p.y - f.y, p.x - f.x) + (ang - this.aimOf(c)), d = Math.max(30, Math.hypot(p.x - f.x, p.y - f.y)), q = this.host.clamp(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, 14); lob = { x: q.x, y: q.y, ms: (d / s.speed) * 1000 + 160 }; }
    this.shots.push({ c, x, y, vx: Math.cos(ang) * s.speed, vy: Math.sin(ang) * s.speed, gone: 0, range: s.range, r: s.r, hits: new Set(), left: s.pierce, bounces: s.bounce, home: s.home, back: s.back ? 1 : 0, split: s.split, phase: j * 1.7, born: this.now, lob, k: 1 });
  }

  private dropAll(c: Cast, ang: number): void {
    const { s, owner } = c, f = this.host.fighter(owner), r = splashOf(f, s.r), add = (x: number, y: number, ms: number, on: Fighter | null = null): void => { const p = this.host.clamp(x, y, 8); this.drops.push({ c, x: p.x, y: p.y, born: this.now, at: this.now + ms, on, r, dmg: s.dmg }); };
    if (s.stick) { const p = this.reachable(c, s.range), t = this.near(owner, p.x, p.y, s.range); add(t?.x ?? p.x, t?.y ?? p.y, s.delay, t); this.host.sfx(owner, 'status-mark', f.x, 0.9, 0.4); return; }
    if (s.line > 0) { for (let i = 0; i < s.n; i++) { const d = s.line * (i + 1); add(f.x + Math.cos(ang) * d, f.y + Math.sin(ang) * d, s.delay + s.every * i); } return; }
    // Seeded, and thrown the other way round on the other machine, where everything is seen mirrored.
    const at = this.reachable(c, s.range), flip = owner === 'npc' && this.host.online ? -1 : 1, rnd = (n: number): number => { const v = Math.sin((c.seed + n) * 12.9898) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < s.n; i++) { const a = rnd(i * 2) * TAU, d = i ? Math.sqrt(rnd(i * 2 + 1)) * s.gap : 0; add(at.x + Math.cos(a) * d * flip, at.y + Math.sin(a) * d, s.delay + s.every * i); }
  }
  private layZones(c: Cast, ang: number): void {
    const { s, owner } = c, f = this.host.fighter(owner), at = s.follow && s.look === 'holy' ? { x: f.x, y: f.y } : this.reachable(c, s.range), share = { next: this.now + 150, hit: new Set<Fighter>() };
    for (let i = 0; i < s.n; i++) {
      let x = at.x, y = at.y;
      if (s.line > 0) { const o = (i - (s.n - 1) / 2) * s.line; x += Math.cos(ang + Math.PI / 2) * o; y += Math.sin(ang + Math.PI / 2) * o; } else if (i > 0) { x += Math.cos(i * 2.4) * s.r * 1.2; y += Math.sin(i * 2.4) * s.r * 1.2; }
      const p = this.host.clamp(x, y, 6); this.zones.push({ c, x: p.x, y: p.y, dx: p.x - f.x, dy: p.y - f.y, born: this.now, until: this.now + s.life, share });
    }
  }

  private move(c: Cast, ang: number): void {
    const { s, owner } = c, h = this.host, f = h.fighter(owner), a = s.away ? ang + Math.PI : ang;
    const land = (): void => { if (s.after > 0) this.shock(c, s.after); if (s.move === 'leap') { const r = splashOf(f, s.r); this.fxAdd('burst', c, f.x, f.y, { r, ms: 420 }); this.blast(c, f.x, f.y, r, s.dmg); h.pose(owner, 'slam', a); h.sfx(owner, 'stone-slam', f.x, 1, 0.6); } };
    if (s.move === 'blink') {
      const p = this.reachable(c, s.range * Math.min(1, 0.4 + c.k * 0.6)), hits = s.dmg > 0 ? h.targetsOf(owner).filter((t) => this.offLine(t, f.x, f.y, p.x, p.y) < this.bodyR(t) + s.r) : [];
      this.fxAdd('puff', c, f.x, f.y, { r: 34, ms: 380 }); for (const t of hits) this.strike(c, t, s.dmg, f.x, f.y, 0);
      if (!f.netGhost) f.setPosition(p.x, p.y); this.fxAdd('puff', c, p.x, p.y, { r: 40, ms: 420 }); h.sfx(owner, 'blink', p.x, 1.1, 0.5); land(); return;
    }
    let d = s.range * (c.k < 1 ? 0.6 : 1); if (s.move === 'leap') { const p = this.reachable(c, s.range); d = Math.max(40, Math.hypot(p.x - f.x, p.y - f.y)); }
    const v = d / (s.ms / 1000), hit = new Set<Fighter>();
    h.dash(owner, Math.cos(a) * v, Math.sin(a) * v, s.ms, (t) => { if (s.move === 'leap' || s.dmg <= 0 || hit.has(t)) return; hit.add(t); this.strike(c, t, s.dmg, f.x, f.y, 0); }, s.r, land);
    h.pose(owner, s.move === 'leap' ? 'raise' : 'dash', a, s.ms + 60); h.sfx(owner, 'dash', f.x, s.move === 'leap' ? 0.8 : 1.1, 0.5);
  }

  // ── Landing ──────────────────────────────────────────────────────────────

  blast(c: Cast, x: number, y: number, r: number, dmg: number, skip?: Fighter): void {
    if (!this.host.simulates(c.owner)) return;
    for (const t of this.host.targetsOf(c.owner)) if (t !== skip && Math.hypot(t.x - x, t.y - y) < r + this.bodyR(t)) this.strike(c, t, dmg, x, y, Math.hypot(t.x - x, t.y - y), true);
    this.host.api.notifyAoe(x, y, r, c.owner, dmg * c.k);
  }

  /** One hit of an ability on one body: everything its mods make of it. `way`: how far it came. */
  strike(c: Cast, t: Fighter, base: number, x: number, y: number, way: number, aoe = false): number {
    const { s, owner } = c, h = this.host; if (!h.simulates(owner) || !this.alive(t) || base <= 0) return 0;
    const f = h.fighter(owner), me = this.sides[owner], hp = t.hp / Math.max(1, t.maxHp); let k = c.k;
    if (s.far) k *= 1 + s.far * Math.min(1, way / 520);
    if (s.near) k *= 1 + s.near * (1 - Math.min(1, Math.hypot(t.x - f.x, t.y - f.y) / 260));
    if (s.low) k *= hp < 0.34 ? 1 + s.low : 1;
    if (s.fresh) k *= hp > 0.85 ? 1 + s.fresh : 1;
    if (s.hurt) k *= 1 + s.hurt * (1 - f.hp / Math.max(1, f.maxHp));
    if (s.moving && me.moving) k *= 1 + s.moving;
    if (s.planted && !me.moving && this.now - me.stillSince > 500) k *= 1 + s.planted;
    if (s.behind && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(f.y - t.y, f.x - t.x) - t.facingAngle)) > 1.9) k *= 1 + s.behind;
    if (c.third) k *= 1 + s.third;
    if (s.grudge) { const key = `${c.slot}`, all = me.grudge, g = all.get(key), same = g && g.until > this.now && this.grudgeOn === t; const n = same ? Math.min(10, g.n + 1) : 0; all.set(key, { n, until: this.now + 4000 }); this.grudgeOn = t; k *= 1 + s.grudge * n; }
    const crit = s.crit > 0 && Math.random() < s.crit; if (crit) k *= 2;
    const w = this.woes.get(t); if (w && w.by === owner && this.now < w.exposeUntil) k *= 1 + w.expose;
    const extra = s.giant > 0 ? Math.min(GIANT_CAP, t.maxHp * s.giant) * Math.min(1, c.k) : 0;
    const got = h.hurt(owner, t, base * k + extra, x, y, { aoe });
    this.fxAdd('spark', c, t.x + (Math.random() - 0.5) * 12, t.y + (Math.random() - 0.5) * 12, { r: crit ? 34 : 17, ms: crit ? 330 : 210 });
    if (crit) h.sfx(owner, 'crit', t.x, 1.2, 0.35);
    if (got <= 0) return 0;
    if (s.leech > 0 && !f.netGhost) f.heal(got * s.leech);
    if (s.refund > 0 && !c.paid) { c.paid = true; const u = me.uses[c.slot]; u.next -= this.cooldown(owner, c.slot) * s.refund; }
    this.afflict(c, t, x, y);
    if (s.zap > 0) { const n = this.near(owner, t.x, t.y, 200, t) ?? t, z = base * k * s.zap; this.after(owner, 110, () => { if (!this.alive(n)) return; this.fxAdd('zap', { color: c.color, s: { look: 'bolt' } }, t.x, t.y - (n === t ? 60 : 0), { x2: n.x, y2: n.y, ms: 200 }); h.hurt(owner, n, z, n.x, n.y, {}); }); }
    if (s.doom > 0) { const z = got * s.doom; this.after(owner, 1000, () => { if (!this.alive(t)) return; this.fxAdd('puff', { color: 0x9040ff, s: { look: 'void' } }, t.x, t.y, { r: 30, ms: 360 }); h.hurt(owner, t, z / Math.max(0.1, this.lent(owner)), t.x, t.y, { dot: true }); }); }
    return got;
  }
  private grudgeOn: Fighter | null = null;
  /** What `hurt` will multiply by, for damage that is already in the enemy's health. */
  private lent(owner: Owner): number { const b = this.host.body(owner); return b ? b.built.dmg * this.dmgMult(owner) : 1; }

  private woe(t: Fighter, by: Owner): Woe {
    let w = this.woes.get(t);
    if (!w) { w = { by, slow: 0, slowUntil: 0, burn: 0, burnUntil: 0, burnNext: 0, bleed: 0, bleedUntil: 0, bleedAcc: 0, x: t.x, y: t.y, expose: 0, exposeUntil: 0, weaken: 0, weakenUntil: 0 }; this.woes.set(t, w); }
    w.by = by; return w;
  }
  private afflict(c: Cast, t: Fighter, x: number, y: number): void {
    const { s, owner } = c, now = this.now, dur = t.statusDurMult ?? 1;
    if (!(s.slow || s.burn || s.bleed || s.expose || s.weaken || s.stun || s.knock || s.pull)) return;
    const w = this.woe(t, owner);
    if (s.burn) { if (now >= w.burnUntil) w.burnNext = now + 500; w.burn = Math.max(now < w.burnUntil ? w.burn : 0, s.burn); w.burnUntil = Math.max(w.burnUntil, now + s.burnMs * dur); }
    if (s.bleed) { w.bleed = Math.max(now < w.bleedUntil ? w.bleed : 0, s.bleed); w.bleedUntil = now + 3000 * dur; }
    if (s.expose) { w.expose = Math.max(now < w.exposeUntil ? w.expose : 0, s.expose); w.exposeUntil = now + 3500 * dur; }
    const f = this.host.fighter(owner);
    // Thrown away from the caster, or for a blast somewhere else, from its middle.
    let px = 0, py = 0; const push = s.knock - (s.form === 'ring' || s.form === 'drop' || s.form === 'trap' || s.form === 'move' ? s.pull : 0);
    if (push) { const mid = s.form === 'drop' || s.form === 'trap', a = mid ? Math.atan2(t.y - y, t.x - x) : Math.atan2(t.y - f.y, t.x - f.x), far = push < 0 ? Math.max(push, -Math.max(0, Math.hypot(t.x - (mid ? x : f.x), t.y - (mid ? y : f.y)) - 44) * 3.2) : push; const k = Math.min(1, c.k + 0.3) * (s.cd < 300 ? 0.4 : 1); px = Math.cos(a) * far * k; py = Math.sin(a) * far * k; }
    this.lay(t, owner, s.slow, s.slow ? s.slowMs * dur : 0, s.stun * dur, px, py, s.weaken, s.weaken ? 3500 * dur : 0);
  }
  /** The part of an affliction that has to happen on the machine that owns the body. */
  lay(t: Fighter, by: Owner, slow: number, slowMs: number, stun: number, px: number, py: number, weaken: number, weakMs: number): void {
    const now = this.now, w = this.woe(t, by);
    if (slowMs > 0) { w.slow = Math.max(now < w.slowUntil ? w.slow : 0, slow); w.slowUntil = Math.max(w.slowUntil, now + slowMs); }
    if (weakMs > 0) { w.weaken = Math.max(now < w.weakenUntil ? w.weaken : 0, weaken); w.weakenUntil = Math.max(w.weakenUntil, now + weakMs); }
    if (t.netGhost) {
      const key = `${slow.toFixed(2)}:${weaken.toFixed(2)}`; if (!stun && !px && !py && key === this.sent.key && now - this.sent.at < 300) return;
      this.sent = { at: now, key }; this.host.send(`imx-st:${Math.round(slow * 100)}:${Math.round(slowMs)}:${Math.round(stun)}:${Math.round(-px)}:${Math.round(py)}:${Math.round(weaken * 100)}:${Math.round(weakMs)}`); return;
    }
    if (t.unstoppable) return;
    if (stun > 40) { t.applyDisarm(stun); t.stunnedUntil = Math.max(t.stunnedUntil, Date.now() + stun); if (!t.isPlayerFighter) t.earthStunnedUntil = Math.max(t.earthStunnedUntil, now + stun); }
    if ((px || py) && !t.knockbackImmune) { this.pushes = this.pushes.filter((p) => p.f !== t); this.pushes.push({ f: t, vx: px * 3.4, vy: py * 3.4, until: now + 230 }); }
  }
  /** `imx-st`, off the other machine: what its champion did to us. */
  hear(v: number[]): void { if (v.length >= 7 && v.every(Number.isFinite)) { const [slow, ms, stun, px, py, weak, weakMs] = v, c = Phaser.Math.Clamp; this.lay(this.host.api.player, 'npc', c(slow / 100, 0, 0.6), c(ms, 0, 6000), c(stun, 0, 1500), c(px, -600, 600), c(py, -600, 600), c(weak / 100, 0, 0.5), c(weakMs, 0, 8000)); } }

  // ── Every frame ──────────────────────────────────────────────────────────

  update(dt: number): void {
    const now = this.now, h = this.host;
    for (const o of BOTH) this.tickSide(o, dt);
    if (this.later.length) { const due = this.later.filter((l) => l.at <= now); if (due.length) { this.later = this.later.filter((l) => l.at > now); for (const l of due) l.run(); } }
    this.tickShots(dt);
    for (const d of [...this.drops]) {
      if (d.on && this.alive(d.on)) { d.x = d.on.x; d.y = d.on.y; }
      if (now < d.at) continue;
      this.drops.splice(this.drops.indexOf(d), 1); this.fxAdd('burst', d.c, d.x, d.y, { r: d.r, ms: 380 });
      h.sfx(d.c.owner, d.c.s.look === 'spike' ? 'rock-throw' : d.r > 70 ? 'explosion-large' : 'explosion-small', d.x, 1, d.c.s.n > 5 ? 0.25 : 0.5); this.blast(d.c, d.x, d.y, d.r, d.dmg);
    }
    this.tickZones(dt); this.tickTraps(); this.tickOrbits(); this.tickTethers(dt);
    this.minions.update(dt);
    this.tickWoes(dt);
    this.pushes = this.pushes.filter((p) => { if (now >= p.until || !this.alive(p.f)) return false; const k = (p.until - now) / 230, q = h.clamp(p.f.x + p.vx * dt * k, p.f.y + p.vy * dt * k, 22); p.f.setPosition(q.x, q.y); return true; });
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
  }
  private tickSide(owner: Owner, dt: number): void {
    const b = this.host.body(owner), s = this.sides[owner], f = this.host.fighter(owner); if (!b || !f) return;
    const dx = f.x - s.lastX, dy = f.y - s.lastY, moving = Math.hypot(dx, dy) > 30 * dt; s.lastX = f.x; s.lastY = f.y;
    if (moving) { s.stillSince = this.now; s.mx = dx; s.my = dy; } s.moving = moving;
    for (const slot of LAB_SLOTS) { const u = s.uses[slot], max = this.skill(owner, slot)?.stock ?? 1; if (u.have < max && this.now >= u.next) { u.have++; u.next = this.now + this.cooldown(owner, slot); } }
    if (moving && b.champ.look.trail && this.now > s.trailAt) { s.trailAt = this.now + 55; const tr = b.champ.look.trail, y = f.y + 12 * b.built.size; if (tr === 'ghost') this.fxAdd('ghost', { color: dyeColor(b.champ, 'skin'), s: { look: 'orb' } }, f.x, f.y, { r: 17 * b.built.size, ms: 300 }); else this.fxAdd('puff', { color: this.colorOf(owner), s: { look: tr === 'ember' ? 'fire' : tr === 'frost' ? 'frost' : 'star' } }, f.x, y, { r: 9, ms: 420 }); }
    if (b.built.regen > 0 && !f.netGhost && this.alive(f)) { s.regen += b.built.regen * dt; if (s.regen >= 1) { const n = Math.floor(s.regen); s.regen -= n; if (f.hp < f.maxHp) f.hp = Math.min(f.maxHp, f.hp + n); } }
  }

  private tickShots(dt: number): void {
    const h = this.host, box = h.api.bounds;
    for (const q of [...this.shots]) {
      const { s, owner } = q.c, f = h.fighter(owner); let dead = false, burst = false;
      if (q.lob) {
        const k = Math.min(1, (this.now - q.born) / q.lob.ms); q.x += (q.lob.x - q.x) * Math.min(1, dt * 1000 / Math.max(16, q.lob.ms * (1 - k) + 16)); q.y += (q.lob.y - q.y) * Math.min(1, dt * 1000 / Math.max(16, q.lob.ms * (1 - k) + 16));
        if (k < 1) continue; q.x = q.lob.x; q.y = q.lob.y; dead = burst = true;
      } else {
        const v = Math.hypot(q.vx, q.vy);
        if (q.back === 2) { const a = Math.atan2(f.y - q.y, f.x - q.x); q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v; if (Math.hypot(f.x - q.x, f.y - q.y) < 22) dead = true; }
        else if (q.home > 0) { const t = this.near(owner, q.x, q.y, 340); if (t && !q.hits.has(t)) { const a = Math.atan2(q.vy, q.vx), n = a + Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(Math.atan2(t.y - q.y, t.x - q.x) - a), -q.home * dt, q.home * dt); q.vx = Math.cos(n) * v; q.vy = Math.sin(n) * v; } }
        q.x += q.vx * dt; q.y += q.vy * dt; q.gone += v * dt;
        if (s.weave > 0) { const a = Math.atan2(q.vy, q.vx) + Math.PI / 2, was = Math.sin(q.phase) * s.weave; q.phase += dt * 11; const d = Math.sin(q.phase) * s.weave - was; q.x += Math.cos(a) * d; q.y += Math.sin(a) * d; }
        if (q.back !== 2 && !box.contains(q.x, q.y)) {
          if (q.bounces > 0) { q.bounces--; if (q.x < box.left || q.x > box.right) q.vx *= -1; if (q.y < box.top || q.y > box.bottom) q.vy *= -1; q.x = Phaser.Math.Clamp(q.x, box.left + 1, box.right - 1); q.y = Phaser.Math.Clamp(q.y, box.top + 1, box.bottom - 1); q.hits.clear(); this.fxAdd('spark', q.c, q.x, q.y, { r: 12 }); h.sfx(owner, 'nail', q.x, 1.2, 0.25); }
          else if (q.back === 1) { q.back = 2; q.hits.clear(); } else dead = burst = true;
        }
        if (q.gone >= q.range && q.back !== 2) { if (q.back === 1) { q.back = 2; q.hits.clear(); } else dead = burst = true; }
        if (q.gone > q.range * 2 + 900) dead = true;
      }
      if (!q.lob && !dead) for (const t of h.targetsOf(owner)) {
        if (q.hits.has(t) || Math.hypot(t.x - q.x, t.y - q.y) > this.bodyR(t) + q.r) continue;
        q.hits.add(t); this.strike({ ...q.c, k: q.c.k * q.k }, t, s.dmg, q.x, q.y, q.gone);
        if (s.reel && h.simulates(owner)) { const d = Math.hypot(f.x - t.x, f.y - t.y), a = Math.atan2(f.y - t.y, f.x - t.x), p = Math.max(0, d - 60) * 3.0; this.lay(t, owner, 0, 0, 0, Math.cos(a) * p, Math.sin(a) * p, 0, 0); }
        if (q.left > 0) { q.left--; if (s.boom > 0) this.pop(q, t); } else { dead = burst = true; break; }
      }
      if (!dead) continue;
      this.shots.splice(this.shots.indexOf(q), 1);
      if (burst && s.boom > 0) this.pop(q, [...q.hits].pop());
      if (burst && q.split > 0) { const a = Math.atan2(q.vy, q.vx); for (let i = 0; i < q.split; i++) { const n = a + (i / Math.max(1, q.split - 1) - 0.5) * 2.4 + (q.hits.size ? 0 : 0), v = Math.max(300, Math.hypot(q.vx, q.vy) * 0.8); this.shots.push({ ...q, x: Phaser.Math.Clamp(q.x, box.left + 2, box.right - 2), y: Phaser.Math.Clamp(q.y, box.top + 2, box.bottom - 2), vx: Math.cos(n) * v, vy: Math.sin(n) * v, gone: 0, range: 190, r: q.r * 0.7, hits: new Set(q.hits), left: 0, bounces: 0, back: 0, split: 0, lob: null, k: q.k * 0.4, born: this.now }); } }
      if (burst && !s.boom) this.fxAdd('puff', q.c, q.x, q.y, { r: q.r * 1.8, ms: 200 });
    }
  }
  private pop(q: Shot, hit?: Fighter): void {
    const { s, owner } = q.c, r = splashOf(this.host.fighter(owner), s.boom) * (q.k < 1 ? 0.7 : 1);
    this.fxAdd('burst', q.c, q.x, q.y, { r, ms: 340 }); this.host.sfx(owner, 'explosion-small', q.x, 1.1, s.cd < 400 ? 0.2 : 0.45);
    // Whoever it struck has had the whole of it; a lob strikes nobody until it bursts.
    this.blast({ ...q.c, k: q.c.k * q.k * (q.lob ? 1 : 0.6) }, q.x, q.y, r, s.dmg, q.lob ? undefined : hit);
  }

  private tickZones(dt: number): void {
    const h = this.host, now = this.now;
    for (const z of [...this.zones]) {
      const { s, owner } = z.c, f = h.fighter(owner), sim = h.simulates(owner), k = (now - z.born) / Math.max(1, z.until - z.born), r = splashOf(f, s.r) + s.grow * k;
      if (s.follow) { const sp = Math.min(1, dt * 5); z.x += ((s.look === 'holy' ? f.x : f.x + z.dx * 0.5) - z.x) * sp; z.y += ((s.look === 'holy' ? f.y : f.y + z.dy * 0.5) - z.y) * sp; }
      if (now >= z.until) { this.zones.splice(this.zones.indexOf(z), 1); if (s.burst > 0) { this.fxAdd('burst', z.c, z.x, z.y, { r: r * 1.1 }); this.blast(z.c, z.x, z.y, r * 1.1, s.burst); h.sfx(owner, 'explosion-small', z.x, 1, 0.4); } continue; }
      if (now >= z.share.next) { z.share.next = now + s.tick; z.share.hit.clear(); }
      for (const t of h.targetsOf(owner)) {
        const d = Math.hypot(t.x - z.x, t.y - z.y); if (d > r + this.bodyR(t) * 0.6) continue;
        // Only our own body is ours to drag; the other machine drags its own.
        if (s.pull > 0 && !t.netGhost && !t.knockbackImmune && !t.unstoppable && d > 14) { const q = Math.min(d, s.pull * dt) / d; t.setPosition(t.x + (z.x - t.x) * q, t.y + (z.y - t.y) * q); }
        if (!sim || z.share.hit.has(t)) continue; z.share.hit.add(t); this.strike({ ...z.c, s: { ...s, knock: s.knock * 0.3, pull: 0, stun: s.stun * 0.3 } }, t, s.dmg, z.x, z.y, 0, true);
      }
    }
  }
  private tickTraps(): void {
    const h = this.host, now = this.now;
    for (const z of [...this.traps]) {
      const { s, owner } = z.c, f = h.fighter(owner), r = splashOf(f, s.r) + s.grow * ((now - z.born) / Math.max(1, z.until - z.born));
      if (s.follow) { const p = h.clamp(f.x + z.dx * 0.6, f.y + z.dy * 0.6); z.x += (p.x - z.x) * 0.06; z.y += (p.y - z.y) * 0.06; }
      const over = now >= z.until, armed = now - z.born > 500, on = armed && h.targetsOf(owner).some((t) => Math.hypot(t.x - z.x, t.y - z.y) < r * 0.6 + this.bodyR(t)); if (!over && !on) continue;
      this.traps.splice(this.traps.indexOf(z), 1); const dmg = on ? s.dmg + s.burst : s.burst; if (dmg <= 0) continue;
      this.fxAdd('burst', z.c, z.x, z.y, { r, ms: 380 }); h.sfx(owner, 'explosion-small', z.x, 0.95, 0.55); this.blast(z.c, z.x, z.y, r, dmg);
    }
  }
  /** Where a circling blade is. */
  orbitAt(o: Orbit, i: number): Pt { const f = this.host.fighter(o.c.owner), k = (this.now - o.born) / Math.max(1, o.until - o.born), a = ((this.now - o.born) / 1000) * 3.4 + (i / o.c.s.n) * TAU, r = (o.c.s.r + o.c.s.grow * k) * Math.min(1, (this.now - o.born) / 260); return { x: f.x + Math.cos(a) * r, y: f.y + Math.sin(a) * r }; }
  private tickOrbits(): void {
    for (const o of [...this.orbits]) {
      const { s, owner } = o.c, h = this.host;
      if (this.now >= o.until || !h.body(owner)) { this.orbits.splice(this.orbits.indexOf(o), 1); if (s.burst > 0 && h.body(owner)) for (let i = 0; i < s.n; i++) { const p = this.orbitAt(o, i); this.fxAdd('burst', o.c, p.x, p.y, { r: 50 }); this.blast(o.c, p.x, p.y, 50, s.burst / 2); } continue; }
      for (let i = 0; i < s.n; i++) { const p = this.orbitAt(o, i); for (const t of h.targetsOf(owner)) { if ((o.hit[i].get(t) ?? 0) > this.now || Math.hypot(t.x - p.x, t.y - p.y) > this.bodyR(t) + 13) continue; o.hit[i].set(t, this.now + 700 * (s.tick / 400)); this.strike(o.c, t, s.dmg, p.x, p.y, 0); h.sfx(owner, 'slash', p.x, 1.5, 0.2); } }
    }
  }
  private tickTethers(dt: number): void {
    for (const q of [...this.tethers]) {
      const { s, owner } = q.c, h = this.host, f = h.fighter(owner), t = q.on, ok = h.body(owner) && this.alive(t);
      if (!ok || this.now >= q.until || Math.hypot(t.x - f.x, t.y - f.y) > s.range * 1.35 + this.bodyR(t)) { this.tethers.splice(this.tethers.indexOf(q), 1); if (ok && s.burst > 0) { this.fxAdd('burst', q.c, t.x, t.y, { r: 46 }); this.blast(q.c, t.x, t.y, 46, s.burst); } continue; }
      if (s.pull > 0 && !t.netGhost && !t.knockbackImmune && !t.unstoppable) { const d = Math.hypot(f.x - t.x, f.y - t.y); if (d > 60) t.setPosition(t.x + ((f.x - t.x) / d) * s.pull * 0.6 * dt, t.y + ((f.y - t.y) / d) * s.pull * 0.6 * dt); }
      if (this.now >= q.next) { q.next = this.now + s.tick; this.strike({ ...q.c, s: { ...s, knock: s.knock * 0.3, stun: s.stun * 0.25, pull: 0 } }, t, s.dmg, t.x, t.y, Math.hypot(t.x - f.x, t.y - f.y)); }
    }
  }

  private tickWoes(dt: number): void {
    const now = this.now;
    for (const [t, w] of this.woes) {
      if (!this.alive(t)) { t.immortalitySlowMult = 1; this.woes.delete(t); continue; }
      t.immortalitySlowMult = now < w.slowUntil ? 1 - w.slow : 1;
      const f = this.host.fighter(w.by), tick = (n: number): void => { if (!this.host.simulates(w.by) || !f) return; t.lastDamageOwner = w.by; t.takeDamage(n, { source: f, sourceX: t.x, sourceY: t.y, dot: true }); };
      if (now < w.burnUntil && now >= w.burnNext) { w.burnNext = now + 500; tick(Math.max(1, Math.round(w.burn / 2))); this.fxAdd('puff', { color: 0xff7020, s: { look: 'fire' } }, t.x, t.y - 6, { r: 14, ms: 300 }); }
      const d = Math.hypot(t.x - w.x, t.y - w.y); w.x = t.x; w.y = t.y;
      if (now < w.bleedUntil && d > 20 * dt && d < 60) { w.bleedAcc += w.bleed * dt; if (w.bleedAcc >= 2) { w.bleedAcc -= 2; tick(2); this.fxAdd('spark', { color: 0xc01830, s: { look: 'thorn' } }, t.x, t.y + 8, { r: 12, ms: 300 }); } }
      if (now > Math.max(w.slowUntil, w.burnUntil, w.bleedUntil, w.exposeUntil, w.weakenUntil)) { t.immortalitySlowMult = 1; this.woes.delete(t); }
    }
  }
  /** What is on somebody right now, for the art. */
  woeOn(t: Fighter): Woe | undefined { return this.woes.get(t); }
  eachWoe(fn: (t: Fighter, w: Woe) => void): void { this.woes.forEach((w, t) => fn(t, w)); }
  slowOf(f: Fighter): number { return f.immortalitySlowMult; }

  draw(ground: Phaser.GameObjects.Graphics, air: Phaser.GameObjects.Graphics, t: number): void { paintFight(this, ground, air, t); }
}
