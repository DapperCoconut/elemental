import type { AbilityCharges } from '../../data/AbilityTags';
import Phaser from 'phaser';
import { type Fighter, type DamageOpts, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar, TAU } from './ElementVisuals';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { immortalityElement } from '../immortality';
import { CodeUi } from './CodeUi';
import {
  CREATE_MS, HOSTS, HOST_MAP, HostId, START_POWER, Slot, abilityText, decodeMods, encodeMods, isHostId,
} from './ImmortalityDefs';
import {
  ChampLook, ChampionAvatar, IM, blankLook, inGold, paintChampionStatic, paintGod, paintStarfield, sizeOfLook,
} from './ImmortalityVisuals';

import { type Champion, build as buildLab, packChampion, unpackChampion } from '../../highlab/Champion';
import { LabFight, type LabBody, type Pose } from '../../highlab/LabFight';
import { labBestRange, labClickRange, labPick } from '../../highlab/LabBot';
import { paintLabChampion } from '../../highlab/LabLook';
import { botChampion } from '../../highlab/Makers';
import { LabSave } from '../../highlab/LabSave';
import { MOD_MAP, TECH_MAP } from '../../highlab/Techniques';
import { cleanText } from '../../hub/ChatFilter';

/** What the arena lends this kit beyond the shared api. */
export type ImmortalityArenaApi = KitArenaApi & {
  addEnemyBody(f: Fighter): void;
  removeEnemyBody(f: Fighter): void;
  /** The High Lab's champions may be sent down here. Ranked keeps to the four hosts. */
  labAllowed(): boolean;
};

const BOTH: Owner[] = ['player', 'npc'];
export const IMMORTALITY_ELEMENT_ID = 'immortality';
export const IMM_ID: Record<Slot, string> = { click: 'imm-click', e: 'imm-e', r: 'imm-r', f: 'imm-f', q: 'imm-q' };
const SLOTS: Slot[] = ['click', 'e', 'r', 'f', 'q'];

const HOST_SPEED: Record<HostId, number> = { sword: 1, archer: 1.18, gun: 0.85, jugg: 0.78 };

// ── Swordsman ────────────────────────────────────────────────────────────────
const SW = {
  clickCd: 450, slashR: 72, slashArc: 0.95, slashDmg: 10,
  thrustCd: 520, thrustLen: 125, thrustW: 24, thrustDmg: 11,
  eCd: 3500, sliceSpeed: 520, sliceRange: 460, sliceR: 18, sliceDmg: 16,
  lanceSpeed: 760, lanceRange: 580, lanceR: 10, lanceDmg: 18,
  rCd: 6000, spinR: 80, spinDmg: 8, sweepR: 105, sweepDmg: 7, spinGap: 200,
  fCd: 5000, dashDist: 220, chargeDist: 270, dashMs: 180, dashDmg: 14, chargeDmg: 16,
};
// ── Archer ───────────────────────────────────────────────────────────────────
const AR = {
  clickCd: 750, arrowSpeed: 620, arrowRange: 700, arrowDmg: 6, farBonus: 10, sniperBonus: 20, farAt: 520,
  closeAt: 350, eCd: 4000, volleyGap: 120,
  rCd: 4500, blinkDist: 190, blinkDmg: 12,
  fCd: 6000, hookSpeed: 950, hookRange: 440, hookDmg: 5, hookStick: 4000, pullSpeed: 950,
};
// ── Gunsman ──────────────────────────────────────────────────────────────────
const GN = {
  interval: 140, barrageInterval: 110, barrageMin: 55, barrageRampMs: 2000,
  miniInterval: 55, miniRevMs: 700, bulletSpeed: 780, bulletRange: 560, bulletDmg: 4.5, miniDmg: 3,
  spread: 0.05, miniSpread: 0.12, ammo: 20, strapped: 32, mini: 60, reloadMs: 6000,
  eCd: 5000, coneN: 8, coneArc: 0.87, coneRange: 340, coneDmg: 5,
  rCd: 9000, rollDist: 170, rollMs: 250,
  fCd: 10000, rainBase: 2000, rainPer5: 1000, rainR: 70, rainTick: 250, rainDmg: 3.5, rainFollow: 260,
  burnDps: 12,
};
// ── Juggernaut ───────────────────────────────────────────────────────────────
const JG = {
  clickCd: 900, slamAt: 72, slamR: 58, slamDmg: 15, flailAt: 150, flailR: 52, flailDmg: 13,
  eCd: 7000, quakeN: 5, quakeMs: 1000, quakeAt: 64, quakeFlailAt: 130, quakeR: 52, quakeDmg: 9,
  rocks: 4, rockMs: 900, rockR: 42, rockDmg: 16, rockMin: 60, rockMax: 240,
  rCd: 11000, shieldHp: 25, shieldMs: 10000, shieldCap: 5,
  fCd: 13000, rageMs: 6000, rageSpeed: 1.3, rageResist: 0.75, rageDmg: 1.3, berserkRage: 0.7,
};
// ── Martyrdom ────────────────────────────────────────────────────────────────
const Q = {
  brightMs: 1000, blastR: 160, base: 15, perHp: 0.45, chosenPerHp: 0.35,
  abyssDrain: 0.45, abyssMin: 0.1, abyssBase: 20, abyssPer: 1.1, abyssLethal: 1.3,
};

// Focuses
/** Legion: cheap, frail champions, each angrier than the last. */
const LEGION_HOST_COST = 0.6;
const LEGION_HP = 0.7;
const LEGION_DMG_PER = 0.08;
const LEGION_DMG_STEPS = 5;
/** Paragon: dear champions who earn their power back by lasting. */
const PARAGON_HP = 1.35;
const PARAGON_COST = 1.3;
const PARAGON_REGEN = 3;
const PARAGON_REGEN_MAX = 200;
const PARAGON_BLAST = 0.6;
/** Swansong: a wide, quick blast that pays some of its champion back. */
const SWANSONG_R = 216;
const SWANSONG_BRIGHT_MS = 600;
const SWANSONG_REFUND = 30;
const SWANSONG_HIT = 0.75;

interface Pt { x: number; y: number }

interface Champ {
  host: HostId | 'lab';
  /** Made in the High Lab: `LabFight` plays its abilities. */
  lab?: LabBody;
  mods: Set<string>;
  maxHp: number;
  speed: number;
  dmg: number;
  /** Cooldown / attack interval multiplier (lower is faster). */
  rate: number;
  resist: number;
  dodge: number;
  ammoMax: number;
  blessed: boolean;
  size: number;
}

function makeChamp(host: HostId, mods: Set<string>, blessed: boolean): Champ {
  const c: Champ = {
    host, mods, maxHp: HOST_MAP[host].hp, speed: HOST_SPEED[host], dmg: 1, rate: 1, resist: 1, dodge: 0,
    ammoMax: GN.ammo, blessed, size: 1,
  };
  const has = (m: string): boolean => mods.has(m);
  switch (host) {
    case 'sword':
      if (has('proficient')) c.rate *= 0.75;
      if (has('tough')) { c.maxHp += 60; c.resist *= 0.85; }
      if (has('sharpened')) c.dmg *= 1.3;
      if (has('gladiator')) c.dmg *= 1.1;
      if (has('chosen')) { c.maxHp += 200; c.dmg *= 1.6; c.rate *= 0.7; c.speed *= 1.15; c.resist *= 0.85; }
      break;
    case 'archer':
      if (has('speedy')) { c.rate *= 0.78; c.speed *= 1.15; }
      if (has('ninja')) c.dodge = 0.25;
      if (has('poacher')) { c.rate *= 0.45; c.dmg *= 0.5; }
      if (has('crossbow')) { c.maxHp += 60; c.dmg *= 1.4; c.rate *= 1.35; }
      break;
    case 'gun':
      if (has('strapped')) c.ammoMax = GN.strapped;
      if (has('commando')) { c.maxHp += 80; c.ammoMax = GN.mini + (has('strapped') ? 20 : 0); c.speed *= 0.85; }
      break;
    case 'jugg':
      if (has('fortified')) c.resist *= 0.88;
      if (has('berserker')) c.rate *= 0.8;
      break;
  }
  if (blessed) { c.maxHp = Math.round(c.maxHp * 1.25); c.dmg *= 1.2; c.speed *= 1.1; }
  c.size = sizeOfLook({ ...blankLook(host), mods });
  return c;
}

const s0 = (l: LabBody): string => packChampion(l.champ);
/** What the tray and the Creation screen say of a lab champion's ability. */
export function labText(l: LabBody, slot: Slot): { name: string; description: string; mods?: string } {
  if (slot === 'click') return { name: l.built.clickName, description: l.built.clickText };
  const k = l.champ.skills[slot], tech = k && TECH_MAP.get(k.t);
  if (!k || !tech) return slot === 'q' ? { name: 'Martyrdom', description: 'Glow, then explode. It costs this champion their life, and hits harder the more health they had left.' } : { name: 'Untrained', description: 'This champion was never taught anything here.' };
  const mods = k.m.map((id) => MOD_MAP.get(id)).filter((m) => !!m);
  const said = mods.map((m) => `${m.name}: ${m.text}`).join('  ');
  return { name: tech.name, description: said ? `${tech.text} ${said}` : tech.text, mods: said };
}

interface Dash { vx: number; vy: number; until: number; hit: Set<Fighter>; dmg: number; kind: 'dash' | 'roll' | 'pull'; r?: number; each?: (t: Fighter) => void; end?: () => void }
interface Hook { x: number; y: number; vx: number; vy: number; travelled: number; stuck: boolean; target: Fighter | null; until: number }
interface Rain { x: number; y: number; until: number; nextTick: number; nextRelay: number }
interface Creating { until: number; host: HostId; mods: Set<string>; botAt: number; lab: Champion | null }

interface Side {
  started: boolean;
  power: number;
  champ: Champ | null;
  creating: Creating | null;
  lastHost: HostId;
  /** The lab champion sent last, if it was one: picked again when the next Creation opens. */
  lastLab: Champion | null;
  readyAt: Record<string, number>;
  ammo: number;
  reloadUntil: number;
  holdMs: number;
  rev: number;
  trigUntil: number;
  focus: number;
  dash: Dash | null;
  spin: { next: number; left: number } | null;
  volley: { next: number; left: number; ang: number } | null;
  hook: Hook | null;
  rain: Rain | null;
  quake: { next: number; left: number } | null;
  shield: number;
  shieldUntil: number;
  shieldRegenAt: number;
  rageUntil: number;
  bright: { start: number; until: number } | null;
  abyss: { start: number; drained: number } | null;
  pendingBless: boolean;
  swingAt: number;
  swingKind: 'slash' | 'slam' | 'thrust' | 'spin';
  burnAcc: number;
  regenAcc: number;
  ptrWasDown: boolean;
  botAbyssUntil: number;
  spawnedAt: number;
  /** Champions sent down this fight (Legion), and power won back (Paragon). */
  sent: number;
  regained: number;
}

function makeSide(): Side {
  return {
    started: false, power: START_POWER, champ: null, creating: null, lastHost: 'sword', lastLab: null, readyAt: {},
    ammo: GN.ammo, reloadUntil: 0, holdMs: 0, rev: 0, trigUntil: 0, focus: 0,
    dash: null, spin: null, volley: null, hook: null, rain: null, quake: null,
    shield: 0, shieldUntil: 0, shieldRegenAt: 0, rageUntil: 0, bright: null, abyss: null, pendingBless: false,
    swingAt: -9999, swingKind: 'slash', burnAcc: 0, regenAcc: 0, ptrWasDown: false, botAbyssUntil: 0, spawnedAt: 0, sent: 0, regained: 0,
  };
}

type ShotKind = 'slice' | 'lance' | 'arrow' | 'bolt' | 'bullet';
interface Shot {
  owner: Owner; kind: ShotKind; x: number; y: number; vx: number; vy: number; travelled: number; range: number;
  dmg: number; r: number; pierce: boolean; hit: Set<Fighter>; arrowMode: 'far' | 'close' | 'flat'; bonus: number;
}
interface Rock { owner: Owner; x: number; y: number; at: number; born: number }
interface Fx {
  kind: 'arc' | 'ring' | 'slam' | 'beam' | 'line' | 'boom' | 'spark' | 'dodge';
  owner: Owner; x: number; y: number; x2: number; y2: number; ang: number; r: number; born: number; ms: number;
}

/**
 * Immortality (element id `immortality`) — a golden god who cannot be hurt floats at the top of the
 * arena and spends POWER (400) on champions. At the start, and each time its champion dies, the
 * starry Creation screen opens (15s, the fight goes on): a host and any of its mods, Complete, and
 * the champion descends on a beam of light. The champion is the fighter's body: its own health,
 * speed, size and five abilities (the tray is relabelled per build). A champion dying with less than
 * 75 power left is the god's defeat.
 *
 * Between champions the body is `immortalityGhost` (nothing lands), hidden, and parked where the
 * next one will land. Mods reach incoming hits through `Fighter.immortalityHitFilter` (resist,
 * Ninja's dodge, Burnout's immunity, the Juggernaut's shield, which caps projectiles at 5).
 *
 * Online: the god's own sim decides every hit and every death; relays, all `imx-`: `mk:host:mask:b`
 * (a champion made), `dn` (a champion down), `rk:x:y` (a falling rock), `rn:x:y` (where Bullet Rain
 * is), `ab:drained:lethal` (Abyss released), `sb` (the shield broke). The champion's mods ride on
 * the replica, so the attacker's sim applies their resist/dodge/Burnout; the shield is only ever
 * applied by the owner's sim.
 *
 * Champions out of the High Lab (`src/highlab/`) stand beside the four hosts everywhere but Ranked. The kit gives one its
 * body, cost, death and Martyrdom; `LabFight` plays what it was taught. Relays: `lb:champion:blessed` (one made), `st`
 * (what its hits did to the other body), `mn` / `mh` (its summons).
 */
export class ImmortalityKit implements KitModule {
  readonly id = IMMORTALITY_ELEMENT_ID;
  private api: ImmortalityArenaApi;
  private readonly fight: LabFight;
  private avatars: Record<Owner, ChampionAvatar | null> = { player: null, npc: null };

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private uiGfx: Phaser.GameObjects.Graphics | null = null;
  private labels: Phaser.GameObjects.Text[] = [];
  private ui: CodeUi | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private shots: Shot[] = [];
  private rocks: Rock[] = [];
  private fx: Fx[] = [];
  private ghosts = new Set<Fighter>();
  private hid = new Set<Fighter>();
  private sized = new Set<Fighter>();
  private defiers = new Map<Fighter, () => boolean>();
  private filters = new Map<Fighter, (amount: number, opts?: DamageOpts) => number>();
  private barsKey = '';
  private t = 0;

  constructor(api: ImmortalityArenaApi) {
    this.api = api;
    const kit = this;
    this.fight = new LabFight({
      api,
      get now() { return kit.now; },
      get online() { return kit.online; },
      body: (o) => kit.champ(o)?.lab ?? null,
      fighter: (o) => kit.fighter(o),
      simulates: (o) => kit.simulates(o),
      targetsOf: (o) => kit.targetsOf(o),
      aim: (o) => kit.aimPoint(o),
      clamp: (x, y, pad) => kit.clamp(x, y, pad),
      hurt: (o, t, base, x, y, opt) => kit.hurt(o, t, base, x, y, opt),
      dash: (o, vx, vy, ms, each, r, end) => { kit.side(o).dash = { vx, vy, until: kit.now + ms, hit: new Set(), dmg: 0, kind: 'dash', each, r, end }; },
      pose: (o, act: Pose, ang, ms) => { const s = kit.side(o); s.swingAt = kit.now; s.swingKind = act === 'sweep' ? 'slash' : act === 'slam' ? 'slam' : 'thrust'; kit.avatars[o]?.play(act, ang, ms); },
      sfx: (o, name, x, rate, volume) => kit.sfx(o, name, x, rate, volume),
      send: (id) => kit.send(id),
      mx: (x) => kit.mx(x),
    });
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }

  private focus(owner: Owner, name: 'legion' | 'paragon' | 'swansong'): boolean {
    return this.api.hasFocus(owner, `immortality-${name}`);
  }
  private hostCost(owner: Owner, host: HostId): number {
    const c = HOST_MAP[host].cost;
    return Math.round(c * (this.focus(owner, 'legion') ? LEGION_HOST_COST : this.focus(owner, 'paragon') ? PARAGON_COST : 1));
  }
  private modCost(owner: Owner, cost: number): number { return Math.round(cost * (this.focus(owner, 'paragon') ? PARAGON_COST : 1)); }
  /** What a build costs this side, focus and all. */
  private costOf(owner: Owner, host: HostId, mods: Iterable<string>): number {
    let c = this.hostCost(owner, host);
    for (const m of mods) c += this.modCost(owner, HOST_MAP[host].mods.find((d) => d.id === m)?.cost ?? 0);
    return c;
  }
  private minCost(owner: Owner): number { return Math.min(...HOSTS.map((h) => this.hostCost(owner, h.id)), ...this.team(owner).map((c) => this.labCost(owner, c))); }
  /** The lab champions this side brought. A bot rolls its own when the time comes (`botBuild`). */
  private team(owner: Owner): Champion[] { return owner === 'player' && this.api.labAllowed() ? LabSave.team() : []; }
  private labCost(owner: Owner, c: Champion): number { return Math.round(buildLab(c).price * (this.focus(owner, 'legion') ? LEGION_HOST_COST : this.focus(owner, 'paragon') ? PARAGON_COST : 1)); }
  private buildLabChamp(owner: Owner, champ: Champion, blessed: boolean): Champ {
    const b = buildLab(champ), c: Champ = { host: 'lab', lab: { champ, built: b }, mods: new Set(), maxHp: b.hp, speed: b.speed, dmg: b.dmg, rate: 1, resist: b.resist, dodge: b.dodge, ammoMax: 0, blessed, size: b.size };
    if (blessed) { c.maxHp *= 1.25; c.dmg *= 1.2; c.speed *= 1.1; }
    c.maxHp = Math.round(c.maxHp * this.hpMult(owner));
    if (this.focus(owner, 'legion')) c.dmg *= 1 + LEGION_DMG_PER * Math.min(LEGION_DMG_STEPS, this.side(owner).sent);
    return c;
  }
  private hpMult(owner: Owner): number { return this.focus(owner, 'legion') ? LEGION_HP : this.focus(owner, 'paragon') ? PARAGON_HP : 1; }
  private blastR(owner: Owner): number { return this.focus(owner, 'swansong') ? SWANSONG_R : Q.blastR; }
  private brightMs(owner: Owner): number { return this.focus(owner, 'swansong') ? SWANSONG_BRIGHT_MS : Q.brightMs; }
  private blastMult(owner: Owner): number { return this.focus(owner, 'paragon') ? PARAGON_BLAST : 1; }
  /** Swansong: a champion spent on a blast is not all wasted. */
  private refund(owner: Owner): void {
    if (this.focus(owner, 'swansong')) this.side(owner).power = Math.min(START_POWER, this.side(owner).power + SWANSONG_REFUND);
  }
  private build(owner: Owner, host: HostId, mods: Set<string>, blessed: boolean): Champ {
    const c = makeChamp(host, mods, blessed);
    c.maxHp = Math.round(c.maxHp * this.hpMult(owner));
    if (this.focus(owner, 'legion')) c.dmg *= 1 + LEGION_DMG_PER * Math.min(LEGION_DMG_STEPS, this.side(owner).sent);
    return c;
  }

  isImm(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === IMMORTALITY_ELEMENT_ID : this.api.npcElementId === IMMORTALITY_ELEMENT_ID;
  }

  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }
  private botDriven(owner: Owner): boolean { return owner === 'npc' && this.simulates('npc'); }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private nearest(list: Fighter[], x: number, y: number, max = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bd = max;
    for (const f of list) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  private clamp(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const u = l2 > 0 ? Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
    return Math.hypot(px - (ax + dx * u), py - (ay + dy * u));
  }

  private aimPoint(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }
  private aimAngle(owner: Owner): number {
    const f = this.fighter(owner);
    const p = this.aimPoint(owner);
    return Math.atan2(p.y - f.y, p.x - f.x);
  }

  private addFx(kind: Fx['kind'], owner: Owner, x: number, y: number, o: Partial<Fx> = {}): void {
    this.fx.push({ kind, owner, x, y, x2: x, y2: y, ang: 0, r: 30, born: this.now, ms: 300, ...o });
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private champ(owner: Owner): Champ | null { return this.side(owner).champ; }
  has(owner: Owner, mod: string): boolean { return !!this.champ(owner)?.mods.has(mod); }
  private hostOf(owner: Owner): HostId | 'lab' | null { return this.champ(owner)?.host ?? null; }

  private ready(owner: Owner, key: string): boolean { return this.now >= (this.side(owner).readyAt[key] ?? 0); }
  private spend(owner: Owner, key: string, ms: number): void {
    this.side(owner).readyAt[key] = this.now + ms * this.rateOf(owner);
  }

  private raging(owner: Owner): boolean { return this.now < this.side(owner).rageUntil; }

  private rateOf(owner: Owner): number {
    const c = this.champ(owner);
    if (!c) return 1;
    let r = c.rate;
    if (c.host === 'jugg' && this.raging(owner) && c.mods.has('berserker')) r *= JG.berserkRage;
    return r;
  }

  /** Busy with something that keeps the other slots shut (Martyrdom, a dash). */
  private busy(owner: Owner): boolean {
    const s = this.side(owner);
    return !s.champ || !!s.creating || !!s.bright || !!s.abyss;
  }

  // ── Damage ─────────────────────────────────────────────────────────────────

  private dmgMult(owner: Owner, t: Fighter): number {
    const c = this.champ(owner);
    if (!c) return 1;
    let m = c.dmg;
    if (c.lab) return m * this.fight.dmgMult(owner);
    if (c.host === 'jugg' && this.raging(owner)) m *= JG.rageDmg;
    if (c.host === 'gun' && c.mods.has('focus') && t === this.focusTarget(owner)) m *= 1 + 0.6 * this.side(owner).focus;
    return m;
  }

  /** Every hit the god's own sim decides. Returns what landed. */
  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, o: { aoe?: boolean; raw?: boolean; blast?: boolean; dot?: boolean } = {}): number {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return 0;
    const soft = this.focus(owner, 'swansong') && !o.blast ? SWANSONG_HIT : 1;
    const dmg = Math.max(1, Math.round(o.raw ? base : base * this.dmgMult(owner, t) * soft));
    t.lastDamageOwner = owner;
    t.lastIncomingDamage = 0;
    t.takeDamage(dmg, { source: this.fighter(owner), sourceX: x, sourceY: y, aoe: o.aoe, ...(o.dot ? { dot: true } : {}) });
    return Math.max(0, t.lastIncomingDamage);
  }

  private aoe(owner: Owner, x: number, y: number, r: number, base: number, raw = false, blast = false): void {
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) > r + this.bodyR(t)) continue;
      this.hurt(owner, t, base, x, y, { aoe: true, raw, blast });
    }
    if (this.simulates(owner)) this.api.notifyAoe(x, y, r, owner, base);
  }

  /** Damage resistance the champion carries right now (multiplier on incoming). */
  resistOf(owner: Owner): number {
    const c = this.champ(owner);
    if (!c) return 1;
    let m = c.resist;
    if (c.lab) m *= this.fight.resist(owner);
    if (c.host === 'jugg' && this.raging(owner)) m *= JG.rageResist;
    if (c.host === 'archer' && c.mods.has('crossbow')) {
      const f = this.fighter(owner);
      const foe = this.nearest(this.targetsOf(owner), f.x, f.y);
      const d = foe ? Math.hypot(foe.x - f.x, foe.y - f.y) : 0;
      m *= 1 - 0.4 * Phaser.Math.Clamp((d - 150) / 150, 0, 1);
    }
    return m;
  }

  private filterFor(f: Fighter, owner: Owner): (amount: number, opts?: DamageOpts) => number {
    let fn = this.filters.get(f);
    if (!fn) {
      fn = (amount, opts) => {
        if (!this.isImm(owner) || this.fighter(owner) !== f) return amount;
        const s = this.side(owner);
        const c = s.champ;
        if (!c) return amount;
        if (!opts?.netApplied) {
          if (c.host === 'gun' && c.mods.has('burnout')) return 0;
          if (c.dodge > 0 && Math.random() < c.dodge) {
            this.addFx('dodge', owner, f.x, f.y - 30, { ms: 500 });
            return 0;
          }
          amount *= this.resistOf(owner);
          if (c.lab) amount *= this.fight.weakness(owner, opts?.source);
        }
        if (c.lab && this.owns(f)) {
          amount = this.fight.soak(owner, amount);
          this.fight.answer(owner, amount, opts?.source);
          return amount;
        }
        // The shield is the owner's alone: a replica never spends it.
        if (this.owns(f) && s.shield > 0 && this.projectileHit(f, opts)) {
          s.shield = Math.max(0, s.shield - Math.min(JG.shieldCap, amount));
          this.sfx(owner, 'shield-block', f.x, 1.2, 0.45);
          if (s.shield <= 0) this.breakShield(owner);
          return 0;
        }
        return amount;
      };
      this.filters.set(f, fn);
    }
    return fn;
  }

  /** A shot rather than a swing or a blast: no area flag, and from afar (or from nowhere said). */
  private projectileHit(f: Fighter, opts?: DamageOpts): boolean {
    if (opts?.aoe || opts?.fireDot) return false;
    if (opts?.sourceX === undefined || opts.sourceY === undefined) return true;
    return Math.hypot(opts.sourceX - f.x, opts.sourceY - f.y) > 90;
  }

  private breakShield(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.shield = 0;
    s.shieldUntil = 0;
    this.sfx(owner, 'shield-break', f.x, 1, 0.6);
    this.addFx('ring', owner, f.x, f.y, { r: 40, ms: 300 });
    if (owner === 'player') this.send('imx-sb');
  }

  // ── Death and Creation ─────────────────────────────────────────────────────

  private defierFor(f: Fighter, owner: Owner): () => boolean {
    let d = this.defiers.get(f);
    if (!d) {
      d = () => {
        if (!this.isImm(owner) || this.fighter(owner) !== f) return false;
        // A replica's death is its owner's call (it relays `imx-dn` or the match ends from there).
        if (!this.owns(f)) { f.hp = 1; return true; }
        const s = this.side(owner);
        if (s.creating || !s.champ) { f.hp = Math.max(1, f.hp); return true; }
        return this.championDown(owner);
      };
      this.defiers.set(f, d);
    }
    return d;
  }

  private installHooks(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!f) continue;
      const d = this.defierFor(f, owner);
      const fl = this.filterFor(f, owner);
      if (this.isImm(owner) && (this.owns(f) || this.online)) {
        if (f.deathDefier !== d) f.deathDefier = d;
      } else if (f.deathDefier === d) f.deathDefier = null;
      if (this.isImm(owner)) {
        if (f.immortalityHitFilter !== fl) f.immortalityHitFilter = fl;
      } else if (f.immortalityHitFilter === fl) f.immortalityHitFilter = null;
    }
  }

  /** The champion fell. False (the god is beaten) when there is not power for another. */
  private championDown(owner: Owner): boolean {
    const s = this.side(owner);
    const f = this.fighter(owner);
    this.addFx('boom', owner, f.x, f.y, { r: 50, ms: 500 });
    this.sfx(owner, 'holy-chord', f.x, 0.7, 0.6);
    if (s.power < this.minCost(owner)) return false;
    f.hp = Math.max(1, f.maxHp);
    this.openCreation(owner);
    if (owner === 'player') this.send('imx-dn');
    return true;
  }

  /** Martyrdom / Burnout took the last of the champion's health. */
  private killChampion(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.owns(f) || !f.active) return;
    f.hp = 0;
    if (this.championDown(owner)) return;
    f.emit('defeated');
    Sfx.playAt(f.isPlayerFighter ? 'death-player' : 'death-npc', f.x);
  }

  private clearChampionState(s: Side): void {
    s.champ = null;
    s.dash = null; s.spin = null; s.volley = null; s.hook = null; s.rain = null; s.quake = null;
    s.shield = 0; s.shieldUntil = 0; s.rageUntil = 0; s.bright = null; s.abyss = null;
    s.holdMs = 0; s.rev = 0; s.focus = 0; s.reloadUntil = 0; s.readyAt = {};
    this.fight.fresh(s === this.sides.player ? 'player' : 'npc');
  }

  private openCreation(owner: Owner): void {
    const s = this.side(owner);
    this.clearChampionState(s);
    const host = s.power >= this.hostCost(owner, s.lastHost) ? s.lastHost : (HOSTS.find((h) => this.hostCost(owner, h.id) <= s.power)?.id ?? 'sword');
    s.creating = { until: this.now + CREATE_MS, host, mods: new Set(), botAt: this.now + 1400 + Math.random() * 1800, lab: null };
    const again = s.lastLab ? this.team(owner).find((c) => c.n === s.lastLab!.n) : null;
    if (again && this.labCost(owner, again) <= s.power) s.creating.lab = again;
    const f = this.fighter(owner);
    if (this.owns(f) && f.active) {
      const p = this.spawnSpot(owner);
      f.setPosition(p.x, p.y);
      (f.body as Phaser.Physics.Arcade.Body | null)?.stop();
    }
    f?.setHealthBarVisible(false);
  }

  /** Where the next champion lands: the far side of the arena from the enemy. */
  private spawnSpot(owner: Owner): Pt {
    const f = this.fighter(owner);
    const foe = this.nearest(this.targetsOf(owner), f.x, f.y);
    const w = this.api.width;
    const x = foe ? (foe.x < w / 2 ? w * 0.78 : w * 0.22) : f.x;
    return this.clamp(x, this.api.height / 2, 40);
  }

  /** Spend the power and send the champion down. The sim that owns the god decides; the relay mirrors. */
  completeCreation(owner: Owner, host: HostId, mods: Set<string>, relayed = false): boolean {
    const s = this.side(owner);
    const cost = this.costOf(owner, host, mods);
    if (!relayed && cost > s.power) { Sfx.play('ui-denied', { volume: 0.4 }); return false; }
    const blessed = s.pendingBless;
    s.lastHost = host;
    s.lastLab = null;
    this.descend(owner, this.build(owner, host, mods, blessed), cost);
    if (owner === 'player' && !relayed) this.send(`imx-mk:${host}:${encodeMods(host, mods)}:${blessed ? 1 : 0}`);
    return true;
  }

  /** The same, for one out of the High Lab. */
  completeLab(owner: Owner, champ: Champion, relayed = false): boolean {
    const s = this.side(owner), cost = this.labCost(owner, champ);
    if (!relayed && cost > s.power) { Sfx.play('ui-denied', { volume: 0.4 }); return false; }
    const blessed = s.pendingBless;
    s.lastLab = champ;
    this.descend(owner, this.buildLabChamp(owner, champ, blessed), cost);
    if (owner === 'player' && !relayed) { this.send(`imx-lb:${packChampion(champ)}:${blessed ? 1 : 0}`); LabSave.note('sent'); }
    return true;
  }

  private descend(owner: Owner, c: Champ, cost: number): void {
    const s = this.side(owner);
    s.power = Math.max(0, s.power - cost);
    s.pendingBless = false;
    s.creating = null;
    s.sent += 1;
    s.champ = c;
    s.ammo = c.ammoMax;
    s.spawnedAt = this.now;
    const f = this.fighter(owner);
    if (this.owns(f) && f.active) {
      f.setMaxHp(c.maxHp);
      f.ultCharge = 0;
    }
    f.setHealthBarVisible(true);
    const god = this.godPos(owner);
    this.addFx('beam', owner, god.x, god.y, { x2: f.x, y2: f.y, ms: 700 });
    this.addFx('ring', owner, f.x, f.y, { r: 60, ms: 500 });
    this.sfx(owner, 'holy-chord', f.x, 1.1, 0.7);
    this.sfx(owner, 'wings', f.x, 1, 0.4);
    this.fight.fresh(owner);
  }

  /** Time ran out: send what is picked if it fits, else drop mods, else the dearest host that fits. */
  private autoComplete(owner: Owner): void {
    const s = this.side(owner);
    const cr = s.creating;
    if (!cr) return;
    if (cr.lab && this.labCost(owner, cr.lab) <= s.power) { this.completeLab(owner, cr.lab); return; }
    let host = cr.host;
    let mods = new Set(cr.mods);
    if (this.hostCost(owner, host) > s.power) {
      host = [...HOSTS].reverse().find((h) => this.hostCost(owner, h.id) <= s.power)?.id ?? 'sword';
      mods = new Set();
    }
    for (const m of [...mods].reverse()) if (this.costOf(owner, host, mods) > s.power) mods.delete(m);
    this.completeCreation(owner, host, mods);
  }

  /** The bot's champion: a host it can afford, then mods at random, keeping a reserve for one more. */
  private botBuild(owner: Owner): { host: HostId; mods: Set<string> } {
    const s = this.side(owner);
    const affordable = HOSTS.filter((h) => this.hostCost(owner, h.id) <= s.power);
    const pick = affordable[Math.floor(Math.random() * affordable.length)] ?? HOSTS[0];
    const mods = new Set<string>();
    const min = this.minCost(owner);
    const reserve = s.power - this.hostCost(owner, pick.id) >= min * 2 ? min : 0;
    const order = Phaser.Utils.Array.Shuffle([...pick.mods]);
    for (const m of order) {
      if (m.id === 'chosen' && Math.random() < 0.6) continue;
      if (Math.random() < 0.45) continue;
      if (this.costOf(owner, pick.id, [...mods, m.id]) <= s.power - reserve) mods.add(m.id);
    }
    return { host: pick.id, mods };
  }

  private tickCreation(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!this.isImm(owner)) { if (s.started) this.sides[owner] = makeSide(); continue; }
      const f = this.fighter(owner);
      if (!f) continue;
      if (!s.started && f.active) {
        s.started = true;
        this.openCreation(owner);
      }
      const cr = s.creating;
      if (!cr) continue;
      if (this.owns(f) && f.active) {
        // Parked: the god's body sits still where the champion will land.
        (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
      }
      if (this.botDriven(owner) && now >= cr.botAt) {
        const own = this.api.labAllowed() ? botChampion(this.api.npcLevel, s.power / (this.focus(owner, 'legion') ? LEGION_HOST_COST : this.focus(owner, 'paragon') ? PARAGON_COST : 1)) : null;
        if (own && this.completeLab(owner, own)) continue;
        const b = this.botBuild(owner);
        this.completeCreation(owner, b.host, b.mods);
        continue;
      }
      if (owner === 'player' && now >= cr.until) this.autoComplete(owner);
    }
  }

  /** Hide / untouchable / size bookkeeping, one place, every frame. */
  private applyBodyStates(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!f) continue;
      const imm = this.isImm(owner);
      const ghost = imm && !s.champ;
      const body = f.body as Phaser.Physics.Arcade.Body | null;
      if (ghost && !this.ghosts.has(f)) {
        this.ghosts.add(f);
        f.immortalityGhost = true;
        if (body) body.checkCollision.none = true;
      } else if (!ghost && this.ghosts.has(f)) {
        this.ghosts.delete(f);
        f.immortalityGhost = false;
        if (body) body.checkCollision.none = false;
      }
      if (ghost && !this.hid.has(f)) {
        this.hid.add(f);
        f.forceInvisible = true;
        f.setAlpha(0);
      } else if (!ghost && this.hid.has(f)) {
        this.hid.delete(f);
        f.forceInvisible = false;
        f.setAlpha(1);
      }
      const size = imm && s.champ ? s.champ.size : 1;
      if (f.immortalitySizeMult !== size && f.active && f.body) {
        f.immortalitySizeMult = size;
        f.applySizeMult();
        if (size !== 1) this.sized.add(f); else this.sized.delete(f);
      }
    }
  }

  // ── Click ──────────────────────────────────────────────────────────────────

  clickReady(owner: Owner): boolean {
    const s = this.side(owner);
    if (this.busy(owner) || s.dash) return false;
    if (s.champ!.lab) return this.fight.ready(owner, 'click');
    if (s.champ!.host === 'gun') return this.gunReady(owner);
    return this.ready(owner, 'click');
  }

  /** The gun can fire this instant: loaded, not reloading, revved (minigun), off its interval. */
  gunReady(owner: Owner): boolean {
    const s = this.side(owner);
    if (this.busy(owner) || s.rain) return false;
    if (s.ammo <= 0 || this.now < s.reloadUntil) return false;
    if (this.has(owner, 'commando') && s.rev < 1) return false;
    return this.ready(owner, 'click');
  }

  private gunInterval(owner: Owner): number {
    const s = this.side(owner);
    if (this.has(owner, 'commando')) return GN.miniInterval;
    if (this.has(owner, 'barrage')) {
      const k = Phaser.Math.Clamp(s.holdMs / GN.barrageRampMs, 0, 1);
      return Phaser.Math.Linear(GN.barrageInterval, GN.barrageMin, k);
    }
    return GN.interval;
  }

  doClick(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const c = s.champ;
    const f = this.fighter(owner);
    if (!c || !this.alive(f) || s.creating) return;
    if (this.simulates(owner) && !this.clickReady(owner)) return;
    if (c.lab) { this.fight.cast(owner, 'click', tx, ty); return; }
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const av = this.avatars[owner];
    switch (c.host) {
      case 'sword': {
        if (c.mods.has('gladiator')) {
          this.spend(owner, 'click', SW.thrustCd);
          const ex = f.x + Math.cos(ang) * SW.thrustLen, ey = f.y + Math.sin(ang) * SW.thrustLen;
          for (const t of this.targetsOf(owner)) {
            if (this.segDist(t.x, t.y, f.x, f.y, ex, ey) > SW.thrustW / 2 + this.bodyR(t)) continue;
            this.hurt(owner, t, SW.thrustDmg, f.x, f.y);
          }
          this.addFx('line', owner, f.x, f.y, { x2: ex, y2: ey, r: 6, ms: 180 });
          s.swingKind = 'thrust';
          av?.play('punch', ang);
          this.sfx(owner, 'stab', f.x, 1, 0.5);
        } else {
          this.spend(owner, 'click', SW.clickCd);
          const R = SW.slashR * (c.mods.has('chosen') ? 1.15 : 1);
          for (const t of this.targetsOf(owner)) {
            const d = Math.hypot(t.x - f.x, t.y - f.y);
            if (d > R + this.bodyR(t)) continue;
            const da = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - f.y, t.x - f.x) - ang));
            if (d > 26 && da > SW.slashArc) continue;
            this.hurt(owner, t, SW.slashDmg, f.x, f.y);
          }
          this.addFx('arc', owner, f.x, f.y, { ang, r: R, ms: 200 });
          s.swingKind = 'slash';
          av?.play('sweep', ang);
          this.sfx(owner, 'slash', f.x, 1 + Math.random() * 0.15, 0.5);
        }
        s.swingAt = this.now;
        break;
      }
      case 'archer': {
        this.spend(owner, 'click', AR.clickCd);
        this.fireArrow(owner, ang);
        av?.play('punch', ang);
        break;
      }
      case 'gun': {
        this.spend(owner, 'click', this.gunInterval(owner));
        this.fireBullet(owner, ang);
        s.ammo = Math.max(0, s.ammo - 1);
        if (s.ammo <= 0) this.startReload(owner);
        av?.play('punch', ang, 120);
        break;
      }
      case 'jugg': {
        const flail = c.mods.has('flail');
        this.spend(owner, 'click', flail ? JG.clickCd * 1.1 : JG.clickCd);
        const at = flail ? JG.flailAt : JG.slamAt;
        const d = Math.min(at, Math.hypot(tx - f.x, ty - f.y) || at);
        const p = this.clamp(f.x + Math.cos(ang) * Math.max(d, at * 0.6), f.y + Math.sin(ang) * Math.max(d, at * 0.6), 10);
        const r = splashOf(f, flail ? JG.flailR : JG.slamR);
        this.aoe(owner, p.x, p.y, r, flail ? JG.flailDmg : JG.slamDmg);
        this.addFx('slam', owner, p.x, p.y, { r, ms: 360 });
        s.swingKind = 'slam';
        s.swingAt = this.now;
        av?.play('slam', ang);
        this.sfx(owner, flail ? 'flail-swing' : 'stone-slam', p.x, 1, 0.55);
        break;
      }
    }
  }

  private fireArrow(owner: Owner, ang: number): void {
    const c = this.champ(owner);
    const f = this.fighter(owner);
    if (!c) return;
    const bolt = c.mods.has('crossbow');
    const poacher = c.mods.has('poacher');
    const sniper = c.mods.has('sniper');
    const speed = bolt ? AR.arrowSpeed * 1.1 : AR.arrowSpeed * (poacher ? 1.15 : 1);
    this.shots.push({
      owner, kind: bolt ? 'bolt' : 'arrow', x: f.x + Math.cos(ang) * 20, y: f.y + Math.sin(ang) * 20,
      vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, travelled: 0, range: AR.arrowRange * (sniper ? 1.25 : 1),
      dmg: AR.arrowDmg, r: bolt ? 6 : 5, pierce: sniper, hit: new Set(),
      arrowMode: poacher ? 'close' : 'far', bonus: sniper ? AR.sniperBonus : AR.farBonus,
    });
    this.sfx(owner, 'crossbow', f.x, bolt ? 0.8 : 1.15, 0.45);
  }

  private fireBullet(owner: Owner, ang: number, o: { dmg?: number; range?: number; spread?: number } = {}): void {
    const f = this.fighter(owner);
    const mini = this.has(owner, 'commando');
    const sp = o.spread ?? (mini ? GN.miniSpread : GN.spread);
    const a = ang + (Math.random() * 2 - 1) * sp;
    this.shots.push({
      owner, kind: 'bullet', x: f.x + Math.cos(a) * 22, y: f.y + Math.sin(a) * 22,
      vx: Math.cos(a) * GN.bulletSpeed, vy: Math.sin(a) * GN.bulletSpeed, travelled: 0, range: o.range ?? GN.bulletRange,
      dmg: o.dmg ?? (mini ? GN.miniDmg : GN.bulletDmg), r: 3.5, pierce: false, hit: new Set(), arrowMode: 'flat', bonus: 0,
    });
    this.sfx(owner, 'musket', f.x, mini ? 1.6 : 1.3 + Math.random() * 0.1, mini ? 0.18 : 0.3);
  }

  private startReload(owner: Owner): void {
    const s = this.side(owner);
    s.ammo = 0;
    s.reloadUntil = this.now + GN.reloadMs;
    this.sfx(owner, 'reload', this.fighter(owner).x, 0.9, 0.5);
  }

  private finishReload(owner: Owner): void {
    const s = this.side(owner);
    const c = s.champ;
    if (!c) return;
    s.ammo = c.ammoMax;
    s.reloadUntil = 0;
  }

  // ── E ──────────────────────────────────────────────────────────────────────

  private cdKey(slot: Slot): string { return slot; }

  eReady(owner: Owner): boolean { return !this.busy(owner) && !this.side(owner).dash && (this.champ(owner)!.lab ? this.fight.ready(owner, 'e') : this.ready(owner, 'e')); }

  doE(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const c = s.champ;
    const f = this.fighter(owner);
    if (!c || !this.alive(f)) return;
    if (this.simulates(owner) && !this.eReady(owner)) return;
    if (c.lab) { this.fight.cast(owner, 'e', tx, ty); return; }
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const av = this.avatars[owner];
    switch (c.host) {
      case 'sword': {
        this.spend(owner, this.cdKey('e'), SW.eCd);
        const lance = c.mods.has('gladiator');
        const speed = lance ? SW.lanceSpeed : SW.sliceSpeed;
        this.shots.push({
          owner, kind: lance ? 'lance' : 'slice', x: f.x + Math.cos(ang) * 24, y: f.y + Math.sin(ang) * 24,
          vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, travelled: 0, range: lance ? SW.lanceRange : SW.sliceRange,
          dmg: lance ? SW.lanceDmg : SW.sliceDmg, r: lance ? SW.lanceR : SW.sliceR, pierce: true, hit: new Set(), arrowMode: 'flat', bonus: 0,
        });
        s.swingKind = lance ? 'thrust' : 'slash';
        s.swingAt = this.now;
        av?.play(lance ? 'punch' : 'sweep', ang);
        this.sfx(owner, 'space-slash', f.x, 1.2, 0.5);
        break;
      }
      case 'archer':
        this.spend(owner, 'e', AR.eCd);
        s.volley = { next: this.now, left: 3, ang };
        break;
      case 'gun': {
        this.spend(owner, 'e', GN.eCd);
        for (let i = 0; i < GN.coneN; i++) {
          const a = ang - GN.coneArc / 2 + (GN.coneArc * i) / (GN.coneN - 1);
          this.fireBullet(owner, a, { dmg: GN.coneDmg, range: GN.coneRange, spread: 0.04 });
        }
        av?.play('punch', ang);
        this.sfx(owner, 'shotgun', f.x, 1, 0.6);
        break;
      }
      case 'jugg': {
        this.spend(owner, 'e', JG.eCd);
        s.quake = { next: this.now, left: JG.quakeN };
        if (this.simulates(owner)) {
          for (let i = 0; i < JG.rocks; i++) {
            const a = Math.random() * TAU;
            const d = JG.rockMin + Math.random() * (JG.rockMax - JG.rockMin);
            const p = this.clamp(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, 20);
            this.dropRock(owner, p.x, p.y, i * 120);
            if (owner === 'player') this.send(`imx-rk:${Math.round(this.mx(p.x))}:${Math.round(p.y)}:${i * 120}`);
          }
        }
        this.sfx(owner, 'roar', f.x, 0.9, 0.4);
        break;
      }
    }
  }

  private dropRock(owner: Owner, x: number, y: number, delay: number): void {
    this.rocks.push({ owner, x, y, born: this.now + delay, at: this.now + delay + JG.rockMs });
  }

  // ── R ──────────────────────────────────────────────────────────────────────

  rReady(owner: Owner): boolean { return !this.busy(owner) && !this.side(owner).dash && (this.champ(owner)!.lab ? this.fight.ready(owner, 'r') : this.ready(owner, 'r')); }

  doR(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const c = s.champ;
    const f = this.fighter(owner);
    if (!c || !this.alive(f)) return;
    if (this.simulates(owner) && !this.rReady(owner)) return;
    if (c.lab) { this.fight.cast(owner, 'r', tx, ty); return; }
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const av = this.avatars[owner];
    switch (c.host) {
      case 'sword':
        this.spend(owner, 'r', SW.rCd);
        s.spin = { next: this.now, left: 3 };
        break;
      case 'archer': {
        this.spend(owner, 'r', AR.rCd);
        const p = this.clamp(f.x + Math.cos(ang) * AR.blinkDist, f.y + Math.sin(ang) * AR.blinkDist);
        for (const t of this.targetsOf(owner)) {
          if (this.segDist(t.x, t.y, f.x, f.y, p.x, p.y) > this.bodyR(t) + 14) continue;
          this.hurt(owner, t, AR.blinkDmg, f.x, f.y);
        }
        this.addFx('line', owner, f.x, f.y, { x2: p.x, y2: p.y, r: 10, ms: 320 });
        this.addFx('ring', owner, f.x, f.y, { r: 26, ms: 260 });
        if (this.owns(f)) f.setPosition(p.x, p.y);
        this.addFx('ring', owner, p.x, p.y, { r: 30, ms: 300 });
        s.hook = null;
        this.sfx(owner, 'blink', f.x, 1.1, 0.55);
        break;
      }
      case 'gun': {
        this.spend(owner, 'r', GN.rCd);
        const back = ang + Math.PI;
        const sp = GN.rollDist / (GN.rollMs / 1000);
        s.dash = { vx: Math.cos(back) * sp, vy: Math.sin(back) * sp, until: this.now + GN.rollMs, hit: new Set(), dmg: 0, kind: 'roll' };
        this.finishReload(owner);
        av?.play('dash', back);
        this.sfx(owner, 'reload', f.x, 1.3, 0.6);
        this.sfx(owner, 'whoosh', f.x, 1, 0.4);
        break;
      }
      case 'jugg':
        this.spend(owner, 'r', JG.rCd);
        s.shield = JG.shieldHp;
        s.shieldUntil = this.now + JG.shieldMs;
        s.shieldRegenAt = this.now + 2000;
        av?.play('flex');
        this.sfx(owner, 'shield-up', f.x, 1, 0.6);
        break;
    }
  }

  // ── F ──────────────────────────────────────────────────────────────────────

  fReady(owner: Owner): boolean {
    const s = this.side(owner);
    if (this.busy(owner) || s.dash) return false;
    if (s.champ!.lab) return this.fight.ready(owner, 'f');
    if (s.champ!.host === 'archer' && s.hook?.stuck) return true;
    if (s.champ!.host === 'archer' && s.hook) return false;
    if (s.champ!.host === 'gun' && (s.rain || s.ammo <= 0)) return false;
    return this.ready(owner, 'f');
  }

  doF(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const c = s.champ;
    const f = this.fighter(owner);
    if (!c || !this.alive(f)) return;
    if (this.simulates(owner) && !this.fReady(owner)) return;
    if (c.lab) { this.fight.cast(owner, 'f', tx, ty); return; }
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const av = this.avatars[owner];
    switch (c.host) {
      case 'sword': {
        this.spend(owner, 'f', SW.fCd);
        const glad = c.mods.has('gladiator');
        const dist = glad ? SW.chargeDist : SW.dashDist;
        const sp = dist / (SW.dashMs / 1000);
        s.dash = { vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, until: this.now + SW.dashMs, hit: new Set(), dmg: glad ? SW.chargeDmg : SW.dashDmg, kind: 'dash' };
        s.swingKind = 'thrust';
        s.swingAt = this.now;
        av?.play('dash', ang);
        this.sfx(owner, 'dash', f.x, 1.1, 0.55);
        break;
      }
      case 'archer': {
        if (s.hook?.stuck) {
          // Recast: haul yourself to the hook.
          const hk = s.hook;
          const a = Math.atan2(hk.y - f.y, hk.x - f.x);
          const d = Math.hypot(hk.x - f.x, hk.y - f.y);
          s.dash = { vx: Math.cos(a) * AR.pullSpeed, vy: Math.sin(a) * AR.pullSpeed, until: this.now + (d / AR.pullSpeed) * 1000, hit: new Set(), dmg: 0, kind: 'pull' };
          s.hook = null;
          this.spend(owner, 'f', AR.fCd);
          av?.setHold('reach', a);
          this.sfx(owner, 'grapple', f.x, 1.2, 0.5);
          break;
        }
        s.hook = { x: f.x, y: f.y, vx: Math.cos(ang) * AR.hookSpeed, vy: Math.sin(ang) * AR.hookSpeed, travelled: 0, stuck: false, target: null, until: 0 };
        av?.play('punch', ang);
        this.sfx(owner, 'grapple', f.x, 1, 0.5);
        break;
      }
      case 'gun': {
        this.spend(owner, 'f', GN.fCd);
        const ms = GN.rainBase + GN.rainPer5 * Math.floor(s.ammo / 5);
        s.rain = { x: tx, y: ty, until: this.now + ms, nextTick: this.now + 200, nextRelay: 0 };
        this.startReload(owner);
        av?.play('raise');
        for (let i = 0; i < 6; i++) this.time(i * 60, () => this.sfx(owner, 'musket', f.x, 1.5, 0.25));
        break;
      }
      case 'jugg':
        this.spend(owner, 'f', JG.fCd);
        s.rageUntil = this.now + JG.rageMs;
        av?.play('flex');
        this.sfx(owner, 'roar', f.x, 0.8, 0.7);
        this.addFx('ring', owner, f.x, f.y, { r: 70, ms: 420 });
        break;
    }
  }

  private time(ms: number, fn: () => void): void { this.api.scene.time.delayedCall(ms, fn); }

  // ── Q: Martyrdom ───────────────────────────────────────────────────────────

  doQ(owner: Owner, tx?: number, ty?: number): void {
    const s = this.side(owner);
    const c = s.champ;
    const f = this.fighter(owner);
    if (!c || !this.alive(f) || s.bright || s.abyss) return;
    if (c.lab?.built.skills.q) { const p = this.aimPoint(owner); this.fight.cast(owner, 'q', tx ?? p.x, ty ?? p.y); return; }
    s.dash = null; s.spin = null; s.volley = null; s.quake = null;
    if (c.host === 'jugg' && c.mods.has('abyss')) {
      s.abyss = { start: this.now, drained: 0 };
      if (this.botDriven(owner)) s.botAbyssUntil = this.now + this.botAbyssHold();
      this.sfx(owner, 'dark-drain', f.x, 0.8, 0.7);
      return;
    }
    s.bright = { start: this.now, until: this.now + this.brightMs(owner) };
    this.avatars[owner]?.play('raise');
    this.sfx(owner, 'beam-charge', f.x, 1, 0.7);
  }

  private explode(owner: Owner): void {
    const s = this.side(owner);
    const c = s.champ;
    const f = this.fighter(owner);
    s.bright = null;
    if (!c) return;
    const chosen = c.mods.has('chosen');
    const hp = Math.max(0, f.hp);
    const dmg = (Q.base + (chosen ? Q.chosenPerHp : Q.perHp) * hp) * this.blastMult(owner);
    const r = splashOf(f, this.blastR(owner));
    this.aoe(owner, f.x, f.y, r, dmg, false, true);
    this.addFx('boom', owner, f.x, f.y, { r, ms: 650 });
    this.sfx(owner, 'explosion-large', f.x, 1, 0.9);
    this.sfx(owner, 'holy-chord', f.x, 1.3, 0.5);
    if (!chosen) { this.refund(owner); this.killChampion(owner); }
  }

  /** Abyss: let go of Q. `drained` is what the owner poured in (the relay carries it). */
  releaseAbyss(owner: Owner, drainedIn?: number, lethalIn?: boolean): void {
    const s = this.side(owner);
    const c = s.champ;
    const f = this.fighter(owner);
    const ab = s.abyss;
    if (!c) return;
    s.abyss = null;
    let drained = drainedIn ?? ab?.drained ?? 0;
    let lethal = lethalIn ?? false;
    if (drainedIn === undefined && this.owns(f)) {
      // A tap still costs something.
      const min = c.maxHp * Q.abyssMin;
      if (drained < min) {
        const extra = Math.min(min - drained, f.hp);
        f.hp -= extra;
        drained += extra;
      }
      if (f.hp <= 0.5) lethal = true;
    }
    let dmg = (Q.abyssBase + Q.abyssPer * drained) * this.blastMult(owner);
    if (lethal) dmg *= Q.abyssLethal;
    const r = splashOf(f, (130 + drained * 0.3) * (this.blastR(owner) / Q.blastR));
    this.aoe(owner, f.x, f.y, r, dmg, false, true);
    this.addFx('boom', owner, f.x, f.y, { r, ms: 700 });
    this.addFx('ring', owner, f.x, f.y, { r: r * 1.1, ms: 600 });
    this.sfx(owner, 'black-hole', f.x, 1.1, 0.7);
    this.sfx(owner, 'explosion-large', f.x, 0.8, 0.8);
    if (owner === 'player') this.send(`imx-ab:${Math.round(drained)}:${lethal ? 1 : 0}`);
    if (lethal) {
      s.pendingBless = true;
      this.refund(owner);
      this.killChampion(owner);
    }
  }

  private tickMartyrdom(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (s.bright && now >= s.bright.until) this.explode(owner);
      const ab = s.abyss;
      const f = this.fighter(owner);
      if (!ab || !s.champ) continue;
      if (!this.owns(f)) {
        if (now - ab.start > 15000) s.abyss = null;
        continue;
      }
      const take = Math.min(f.hp, s.champ.maxHp * Q.abyssDrain * dt * (1 + (now - ab.start) / 2000));
      f.hp -= take;
      ab.drained += take;
      if (f.hp <= 0.5) { this.releaseAbyss(owner); continue; }
      if (this.botDriven(owner) && now >= s.botAbyssUntil) this.releaseAbyss(owner);
    }
  }

  // ── Ticks ──────────────────────────────────────────────────────────────────

  private tickDashes(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const d = s.dash;
      if (!d) continue;
      const f = this.fighter(owner);
      if (now >= d.until || !this.alive(f) || !s.champ) {
        s.dash = null;
        if (d.kind === 'pull') this.avatars[owner]?.setHold(null);
        if (d.end && s.champ && this.alive(f)) d.end();
        continue;
      }
      if (owner === 'npc' && this.owns(f)) {
        const p = this.clamp(f.x + d.vx * dt, f.y + d.vy * dt, 20);
        f.setPosition(p.x, p.y);
      }
      if (d.each) for (const t of this.targetsOf(owner)) if (Math.hypot(t.x - f.x, t.y - f.y) < this.bodyR(t) + (d.r ?? 26)) d.each(t);
      if (d.dmg > 0) {
        for (const t of this.targetsOf(owner)) {
          if (d.hit.has(t) || Math.hypot(t.x - f.x, t.y - f.y) > this.bodyR(t) + 26) continue;
          d.hit.add(t);
          this.hurt(owner, t, d.dmg, f.x, f.y);
          this.addFx('spark', owner, t.x, t.y, { r: 16, ms: 220 });
        }
      }
    }
  }

  private tickSpins(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const c = s.champ;
      if (s.spin && c && now >= s.spin.next) {
        const f = this.fighter(owner);
        const glad = c.mods.has('gladiator');
        const r = glad ? SW.sweepR : SW.spinR * (c.mods.has('chosen') ? 1.15 : 1);
        this.aoe(owner, f.x, f.y, r, glad ? SW.sweepDmg : SW.spinDmg);
        this.addFx('ring', owner, f.x, f.y, { r, ms: 220 });
        s.swingKind = 'spin';
        s.swingAt = now;
        this.avatars[owner]?.play('sweep', f.facingAngle + Math.PI * (3 - s.spin.left));
        this.sfx(owner, 'slash', f.x, 0.9 + (3 - s.spin.left) * 0.1, 0.5);
        s.spin.left--;
        s.spin.next = now + SW.spinGap * this.rateOf(owner);
        if (s.spin.left <= 0) s.spin = null;
      } else if (s.spin && !c) s.spin = null;

      if (s.volley && c && now >= s.volley.next) {
        const f = this.fighter(owner);
        // The player's volley tracks the cursor shot to shot; the others keep the cast's aim.
        const ang = owner === 'player' ? this.aimAngle('player') : s.volley.ang;
        this.fireArrow(owner, ang);
        this.avatars[owner]?.play('punch', ang, 110);
        s.volley.left--;
        s.volley.next = now + AR.volleyGap;
        if (s.volley.left <= 0) s.volley = null;
        void f;
      } else if (s.volley && !c) s.volley = null;

      if (s.quake && c && now >= s.quake.next) {
        const f = this.fighter(owner);
        const a = Math.random() * TAU;
        const at = c.mods.has('flail') ? JG.quakeFlailAt : JG.quakeAt;
        const p = this.clamp(f.x + Math.cos(a) * at, f.y + Math.sin(a) * at, 10);
        const r = splashOf(f, JG.quakeR);
        this.aoe(owner, p.x, p.y, r, JG.quakeDmg);
        this.addFx('slam', owner, p.x, p.y, { r, ms: 320 });
        s.swingKind = 'slam';
        s.swingAt = now;
        this.avatars[owner]?.play('slam', a, 180);
        this.sfx(owner, 'quake', p.x, 1.1, 0.4);
        s.quake.left--;
        s.quake.next = now + JG.quakeMs / JG.quakeN;
        if (s.quake.left <= 0) s.quake = null;
      } else if (s.quake && !c) s.quake = null;
    }
  }

  private tickShots(dt: number): void {
    const b = this.api.bounds;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const sh = this.shots[i];
      const step = Math.hypot(sh.vx, sh.vy) * dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.travelled += step;
      let dead = sh.travelled >= sh.range || !b.contains(sh.x, sh.y);
      if (!dead) {
        for (const t of this.targetsOf(sh.owner)) {
          if (sh.hit.has(t) || Math.hypot(t.x - sh.x, t.y - sh.y) > this.bodyR(t) + sh.r) continue;
          sh.hit.add(t);
          let dmg = sh.dmg;
          if (sh.arrowMode === 'far') dmg += sh.bonus * Math.min(1, sh.travelled / AR.farAt);
          else if (sh.arrowMode === 'close') dmg += AR.farBonus * (1 - Math.min(1, sh.travelled / AR.closeAt));
          this.hurt(sh.owner, t, dmg, sh.x, sh.y);
          this.addFx('spark', sh.owner, sh.x, sh.y, { r: 10, ms: 180 });
          if (!sh.pierce) { dead = true; break; }
        }
      }
      if (dead) this.shots.splice(i, 1);
    }
  }

  private tickHooks(dt: number): void {
    const now = this.now;
    const b = this.api.bounds;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const hk = s.hook;
      if (!hk) continue;
      if (!s.champ) { s.hook = null; continue; }
      if (hk.stuck) {
        if (hk.target) {
          if (!this.alive(hk.target)) { s.hook = null; continue; }
          hk.x = hk.target.x; hk.y = hk.target.y;
        }
        if (now >= hk.until) s.hook = null;
        continue;
      }
      hk.x += hk.vx * dt;
      hk.y += hk.vy * dt;
      hk.travelled += AR.hookSpeed * dt;
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(t.x - hk.x, t.y - hk.y) > this.bodyR(t) + 8) continue;
        hk.stuck = true;
        hk.target = t;
        hk.until = now + AR.hookStick;
        this.hurt(owner, t, AR.hookDmg, hk.x, hk.y, { raw: true });
        this.sfx(owner, 'chain', hk.x, 1.2, 0.4);
        break;
      }
      if (hk.stuck) continue;
      if (!b.contains(hk.x, hk.y) || hk.travelled >= AR.hookRange) {
        const p = this.clamp(hk.x, hk.y, 6);
        hk.x = p.x; hk.y = p.y;
        hk.stuck = true;
        hk.until = now + AR.hookStick;
        this.sfx(owner, 'nail', hk.x, 1, 0.4);
      }
    }
  }

  private tickRain(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const rn = s.rain;
      if (!rn) continue;
      if (now >= rn.until || !s.champ) { s.rain = null; continue; }
      const dt = Math.min(0.05, this.api.scene.game.loop.delta / 1000);
      if (owner === 'player' || this.botDriven(owner)) {
        const goal = owner === 'player' ? this.aimPoint('player') : this.aimPoint('npc');
        const d = Math.hypot(goal.x - rn.x, goal.y - rn.y);
        const stepL = Math.min(d, GN.rainFollow * dt);
        if (d > 0.5) { rn.x += ((goal.x - rn.x) / d) * stepL; rn.y += ((goal.y - rn.y) / d) * stepL; }
        if (owner === 'player' && now >= rn.nextRelay) {
          rn.nextRelay = now + 200;
          this.send(`imx-rn:${Math.round(this.mx(rn.x))}:${Math.round(rn.y)}`);
        }
      }
      if (now >= rn.nextTick) {
        rn.nextTick = now + GN.rainTick;
        this.aoe(owner, rn.x, rn.y, splashOf(this.fighter(owner), GN.rainR), GN.rainDmg);
        if (Math.random() < 0.5) this.sfx(owner, 'projectile-impact', rn.x, 1.4, 0.2);
      }
    }
  }

  private tickRocks(): void {
    const now = this.now;
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i];
      if (now < r.at) continue;
      const rockR = splashOf(this.fighter(r.owner), JG.rockR);
      this.aoe(r.owner, r.x, r.y, rockR, JG.rockDmg);
      this.addFx('slam', r.owner, r.x, r.y, { r: rockR, ms: 380 });
      this.sfx(r.owner, 'rock-throw', r.x, 0.8, 0.45);
      this.rocks.splice(i, 1);
    }
  }

  /** Gun ammo / reload / rev / focus, shields, regen, Burnout, Chosen... the champion's clock. */
  private tickChampions(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const c = s.champ;
      if (!c) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) continue;
      // Paragon: a champion who lasts pays for the next one, up to a point.
      if (this.focus(owner, 'paragon')) {
        const back = Math.min(PARAGON_REGEN * dt, PARAGON_REGEN_MAX - s.regained, START_POWER - s.power);
        if (back > 0) { s.regained += back; s.power += back; }
      }
      // Gun.
      if (c.host === 'gun') {
        if (s.reloadUntil && now >= s.reloadUntil) this.finishReload(owner);
        const held = owner === 'player' ? s.ptrWasDown : now < s.trigUntil;
        if (held) s.holdMs += dt * 1000; else s.holdMs = 0;
        if (c.mods.has('commando')) s.rev = Phaser.Math.Clamp(s.rev + (held ? dt * 1000 / GN.miniRevMs : -dt * 1.5), 0, 1);
        if (c.mods.has('focus') && this.simulates(owner)) {
          const t = this.focusTarget(owner);
          const on = !!t && (owner === 'player'
            ? Math.hypot(this.api.pointer.worldX - t.x, this.api.pointer.worldY - t.y) < this.bodyR(t) + 14
            : Math.random() < 0.6 + this.api.npcLevel * 0.08);
          s.focus = Phaser.Math.Clamp(s.focus + (on ? dt * 1.2 : -dt * 2.5), 0, 1);
        }
        if (c.mods.has('burnout') && this.owns(f)) {
          s.burnAcc += GN.burnDps * dt;
          if (s.burnAcc >= 1) {
            const n = Math.floor(s.burnAcc);
            s.burnAcc -= n;
            f.hp -= n;
            if (f.hp <= 0) { this.killChampion(owner); continue; }
          }
        }
      }
      // Juggernaut.
      if (c.host === 'jugg') {
        if (s.shield > 0 && now >= s.shieldUntil) { s.shield = 0; }
        if (s.shield > 0 && c.mods.has('fortified') && now >= s.shieldRegenAt) {
          s.shieldRegenAt = now + 2000;
          s.shield = Math.min(JG.shieldHp, s.shield + 5);
        }
        if (c.mods.has('eternal') && this.owns(f) && !s.abyss) {
          s.regenAcc += (s.shield > 0 ? 5 : 2) * dt;
          if (s.regenAcc >= 1) {
            const n = Math.floor(s.regenAcc);
            s.regenAcc -= n;
            f.hp = Math.min(f.maxHp, f.hp + n);
          }
        }
      }
    }
  }

  /** The enemy Focus builds on: the one under the cursor for the player, the nearest for a bot. */
  private focusTarget(owner: Owner): Fighter | null {
    const f = this.fighter(owner);
    const list = this.targetsOf(owner);
    if (owner === 'player') {
      const p = this.api.pointer;
      return this.nearest(list, p.worldX, p.worldY, 120) ?? this.nearest(list, f.x, f.y);
    }
    return this.nearest(list, f.x, f.y);
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.ghosts) { f.immortalityGhost = false; const b = f.body as Phaser.Physics.Arcade.Body | null; if (b) b.checkCollision.none = false; }
    for (const f of this.hid) { f.forceInvisible = false; if (f.active) f.setAlpha(1); }
    for (const f of this.sized) { f.immortalitySizeMult = 1; if (f.active && f.body) f.applySizeMult(); }
    for (const [f, d] of this.defiers) if (f.deathDefier === d) f.deathDefier = null;
    for (const [f, fl] of this.filters) if (f.immortalityHitFilter === fl) f.immortalityHitFilter = null;
    for (const owner of BOTH) {
      const f = this.fighter(owner) as Fighter | undefined;
      if (f) { f.immortalityGhost = false; f.immortalitySizeMult = 1; }
    }
    this.sides = { player: makeSide(), npc: makeSide() };
    this.fight.reset();
    this.shots = [];
    this.rocks = [];
    this.fx = [];
    this.ghosts.clear();
    this.hid.clear();
    this.sized.clear();
    this.defiers.clear();
    this.filters.clear();
    this.barsKey = '';
    this.t = 0;
    for (const o of BOTH) { this.avatars[o]?.destroy(); this.avatars[o] = null; }
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx, this.uiGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.uiGfx = null;
    for (const l of this.labels) l.destroy();
    this.labels = [];
    this.ui?.destroy();
    this.ui = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(2.6);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.4);
    if (!this.uiGfx) this.uiGfx = scene.add.graphics().setDepth(9.2);
    if (!this.ui) this.ui = new CodeUi(scene, 5000, true, 'Georgia, "Times New Roman", serif');
    while (this.labels.length < 2) {
      this.labels.push(scene.add.text(0, 0, '', { fontFamily: 'Georgia, serif', fontSize: '10px', color: '#fff0b0', fontStyle: 'bold' })
        .setOrigin(0.5, 0.5).setDepth(9.3).setStroke('#3a2a08', 3));
    }
  }

  private ensureAvatars(): void {
    for (const owner of BOTH) {
      const want = this.isImm(owner);
      const av = this.avatars[owner];
      if (want && !av) this.avatars[owner] = new ChampionAvatar(this.api.scene, (c) => this.api.color(owner, c));
      if (!want && av) { av.destroy(); this.avatars[owner] = null; }
    }
  }

  private updateAvatars(delta: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const av = this.avatars[owner];
      if (!av) continue;
      const f = this.fighter(owner);
      const s = this.side(owner);
      const c = s.champ;
      av.setFacing(this.aimAngle(owner));
      if (c) {
        const look: ChampLook = av.look;
        look.host = c.host === 'lab' ? 'sword' : c.host;
        look.lab = c.lab ? { champ: c.lab.champ, size: c.size } : null;
        look.mods = c.mods;
        look.rage = c.host === 'jugg' && this.raging(owner);
        look.shield = s.shield;
        look.blessed = c.blessed;
        look.spin += (c.mods.has('commando') ? s.rev * 40 + (now - (s.readyAt.click ?? 0) < 120 ? 20 : 0) : 0) * delta / 1000;
        look.bright = s.bright ? Phaser.Math.Clamp((now - s.bright.start) / this.brightMs(owner), 0, 1)
          : s.abyss ? Math.min(1, 0.3 + (now - s.abyss.start) / 3000) : 0;
        // Swing: a slash sweeps across, a slam lifts then drops.
        const k = (now - s.swingAt) / 200;
        look.swing = k >= 0 && k < 1
          ? (s.swingKind === 'slash' ? -1.3 + 2.6 * k : s.swingKind === 'slam' ? -1.6 * Math.sin(k * Math.PI) : s.swingKind === 'spin' ? k * TAU : 0)
          : 0;
        av.setRigScale(c.size);
        if (s.abyss) av.setHold('charge', this.aimAngle(owner));
        else if (c.host === 'gun' && (s.holdMs > 0 || s.rain)) av.setHold(s.rain ? null : 'gun', this.aimAngle(owner));
        else if (!(s.dash?.kind === 'pull')) av.setHold(null);
      }
      const show = !!c && this.alive(f);
      av.update(delta, f?.x ?? 0, f?.y ?? 0, show ? 1 : 0);
    }
  }

  private anyImm(): boolean { return BOTH.some((o) => this.isImm(o)); }

  private idle(): boolean {
    if (this.anyImm()) return false;
    if (this.avatars.player || this.avatars.npc) return false;
    return !(this.fight.busy || this.shots.length || this.fx.length || this.rocks.length || this.ghosts.size || this.hid.size || this.sized.size);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();
    this.installHooks();
    this.tickCreation();
    this.applyBodyStates();
    this.tickMartyrdom(dt);
    this.tickChampions(dt);
    this.tickDashes(dt);
    this.tickSpins();
    this.tickShots(dt);
    this.tickHooks(dt);
    this.tickRain();
    this.tickRocks();
    this.fight.update(dt);
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.relabelBars();
    this.draw();
    this.drawCreation();
    this.updateAvatars(delta);
  }

  /** The tray: the current champion's five abilities. */
  private relabelBars(): void {
    if (!this.isImm('player')) { this.barsKey = ''; return; }
    const c = this.champ('player');
    const key = c ? c.lab ? `lab:${s0(c.lab)}` : `${c.host}:${[...c.mods].sort().join(',')}` : 'creating';
    if (key === this.barsKey) return;
    this.barsKey = key;
    this.api.abilityBars.forEach((bar) => {
      const ab = immortalityElement.abilities.find((a) => a.id === bar.abilityId);
      if (!ab) return;
      const slot = SLOTS.find((sl) => IMM_ID[sl] === ab.id);
      if (!slot) return;
      if (!c) {
        bar.lbl?.setText(`${ab.displayKey}  —`);
        bar.desc?.setText('Choose a champion in the Creation screen.');
        return;
      }
      const tx = c.host === 'lab' ? labText(c.lab!, slot) : abilityText(c.host, c.mods, slot);
      bar.lbl?.setText(`${ab.displayKey}  ${tx.name}`);
      bar.desc?.setText(tx.description);
    });
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private godPos(owner: Owner): Pt {
    const w = this.api.width;
    const both = this.isImm('player') && this.isImm('npc');
    const x = both ? (owner === 'player' ? w * 0.38 : w * 0.62) : w / 2;
    return { x, y: this.api.bounds.top + 30 };
  }

  private draw(): void {
    const gg = this.groundGfx, ag = this.airGfx, ug = this.uiGfx;
    if (!gg || !ag || !ug) return;
    gg.clear(); ag.clear(); ug.clear();
    const now = this.now;
    const t = this.t;
    const col = (owner: Owner, c: number): number => this.api.color(owner, c);

    // Rain zones and rock shadows on the floor.
    for (const owner of BOTH) {
      const rn = this.side(owner).rain;
      if (!rn) continue;
      const rainR = splashOf(this.fighter(owner), GN.rainR);
      gg.fillStyle(col(owner, IM.gold), 0.12);
      gg.fillCircle(rn.x, rn.y, rainR);
      gg.lineStyle(1.5, col(owner, IM.gold), 0.5);
      gg.strokeCircle(rn.x, rn.y, rainR);
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * TAU, d = Math.random() * rainR;
        const x = rn.x + Math.cos(a) * d, y = rn.y + Math.sin(a) * d;
        ag.lineStyle(1.5, col(owner, IM.goldLit), 0.8);
        ag.lineBetween(x, y - 14, x, y - 4);
        gg.fillStyle(0x000000, 0.25);
        gg.fillCircle(x, y, 1.6);
      }
    }
    for (const r of this.rocks) {
      if (now < r.born) continue;
      const k = Phaser.Math.Clamp((now - r.born) / JG.rockMs, 0, 1);
      const rockR = splashOf(this.fighter(r.owner), JG.rockR);
      gg.fillStyle(0x000000, 0.15 + 0.3 * k);
      gg.fillEllipse(r.x, r.y, rockR * 2 * (0.4 + 0.6 * k), rockR * 0.9 * (0.4 + 0.6 * k));
      gg.lineStyle(1, 0xff5a3a, 0.4 * k);
      gg.strokeCircle(r.x, r.y, rockR);
      const ry = r.y - (1 - k) * 320;
      ag.fillStyle(0x6b5a48, 1);
      ag.fillCircle(r.x, ry, 13);
      ag.fillStyle(0x8a7860, 1);
      ag.fillCircle(r.x - 3, ry - 3, 7);
    }

    this.fight.draw(gg, ag, t);

    // Shots.
    for (const sh of this.shots) {
      const a = Math.atan2(sh.vy, sh.vx);
      const c = Math.cos(a), s = Math.sin(a);
      switch (sh.kind) {
        case 'slice':
          ag.lineStyle(5, col(sh.owner, IM.goldLit), 0.9);
          ag.beginPath(); ag.arc(sh.x - c * 8, sh.y - s * 8, sh.r, a - 1.2, a + 1.2); ag.strokePath();
          ag.lineStyle(2, 0xffffff, 1);
          ag.beginPath(); ag.arc(sh.x - c * 8, sh.y - s * 8, sh.r, a - 1, a + 1); ag.strokePath();
          break;
        case 'lance':
          ag.lineStyle(6, col(sh.owner, IM.gold), 0.6);
          ag.lineBetween(sh.x - c * 40, sh.y - s * 40, sh.x, sh.y);
          ag.lineStyle(2, 0xffffff, 1);
          ag.lineBetween(sh.x - c * 36, sh.y - s * 36, sh.x + c * 4, sh.y + s * 4);
          break;
        case 'arrow':
        case 'bolt': {
          const len = sh.kind === 'bolt' ? 14 : 18;
          ag.lineStyle(sh.kind === 'bolt' ? 3 : 2, IM.wood, 1);
          ag.lineBetween(sh.x - c * len, sh.y - s * len, sh.x, sh.y);
          ag.fillStyle(IM.steel, 1);
          ag.fillTriangle(sh.x + c * 5, sh.y + s * 5, sh.x - s * 3, sh.y + c * 3, sh.x + s * 3, sh.y - c * 3);
          ag.fillStyle(col(sh.owner, IM.gold), 1);
          ag.fillTriangle(sh.x - c * len, sh.y - s * len, sh.x - c * (len - 5) - s * 3, sh.y - s * (len - 5) + c * 3, sh.x - c * (len - 5) + s * 3, sh.y - s * (len - 5) - c * 3);
          if (sh.pierce) { ag.lineStyle(1, 0x9ff6ff, 0.6); ag.lineBetween(sh.x - c * 30, sh.y - s * 30, sh.x, sh.y); }
          break;
        }
        case 'bullet':
          ag.lineStyle(2, col(sh.owner, IM.goldLit), 0.5);
          ag.lineBetween(sh.x - c * 10, sh.y - s * 10, sh.x, sh.y);
          ag.fillStyle(col(sh.owner, IM.gold), 1);
          ag.fillCircle(sh.x, sh.y, 2.6);
          break;
      }
    }

    // Hooks.
    for (const owner of BOTH) {
      const hk = this.side(owner).hook;
      if (!hk) continue;
      const f = this.fighter(owner);
      ag.lineStyle(1.5, IM.steel, 0.9);
      ag.lineBetween(f.x, f.y, hk.x, hk.y);
      ag.fillStyle(IM.steelDark, 1);
      ag.fillCircle(hk.x, hk.y, 4);
      ag.lineStyle(2, IM.steel, 1);
      ag.beginPath(); ag.arc(hk.x, hk.y, 6, -0.5, 1.4); ag.strokePath();
      if (hk.stuck) { ag.lineStyle(1, IM.gold, 0.5 + 0.4 * Math.sin(t * 10)); ag.strokeCircle(hk.x, hk.y, 9); }
    }

    // Effects.
    for (const e of this.fx) {
      const k = (now - e.born) / e.ms;
      const a = 1 - k;
      const c = col(e.owner, IM.gold);
      switch (e.kind) {
        case 'arc':
          ag.lineStyle(6 * a + 1, c, 0.7 * a);
          ag.beginPath(); ag.arc(e.x, e.y, e.r * (0.8 + 0.2 * k), e.ang - SW.slashArc, e.ang + SW.slashArc); ag.strokePath();
          ag.lineStyle(2, 0xffffff, 0.9 * a);
          ag.beginPath(); ag.arc(e.x, e.y, e.r * (0.75 + 0.2 * k), e.ang - SW.slashArc * 0.8, e.ang + SW.slashArc * 0.8); ag.strokePath();
          break;
        case 'ring':
          ag.lineStyle(4 * a + 1, c, 0.7 * a);
          ag.strokeCircle(e.x, e.y, e.r * (0.6 + 0.4 * k));
          break;
        case 'slam':
          gg.fillStyle(c, 0.3 * a);
          gg.fillCircle(e.x, e.y, e.r);
          ag.lineStyle(3, IM.goldLit, 0.8 * a);
          ag.strokeCircle(e.x, e.y, e.r * (0.5 + 0.5 * k));
          for (let i = 0; i < 6; i++) {
            const an = (i / 6) * TAU;
            gg.lineStyle(2, 0x3a2a10, 0.5 * a);
            gg.lineBetween(e.x + Math.cos(an) * e.r * 0.2, e.y + Math.sin(an) * e.r * 0.2, e.x + Math.cos(an + 0.2) * e.r * 0.8, e.y + Math.sin(an + 0.2) * e.r * 0.8);
          }
          break;
        case 'beam':
          ag.lineStyle(22 * a, IM.goldLit, 0.35 * a);
          ag.lineBetween(e.x, e.y, e.x2, e.y2);
          ag.lineStyle(6 * a + 1, 0xffffff, 0.8 * a);
          ag.lineBetween(e.x, e.y, e.x2, e.y2);
          break;
        case 'line':
          ag.lineStyle(e.r * a + 1, c, 0.7 * a);
          ag.lineBetween(e.x, e.y, e.x2, e.y2);
          break;
        case 'boom':
          ag.fillStyle(0xffffff, 0.6 * a);
          ag.fillCircle(e.x, e.y, e.r * (0.3 + 0.7 * k));
          ag.fillStyle(c, 0.35 * a);
          ag.fillCircle(e.x, e.y, e.r * (0.5 + 0.5 * k));
          ag.lineStyle(4, IM.goldLit, a);
          ag.strokeCircle(e.x, e.y, e.r * k);
          break;
        case 'spark':
          for (let i = 0; i < 5; i++) {
            const an = (i / 5) * TAU + e.born;
            ag.lineStyle(2, IM.goldLit, a);
            ag.lineBetween(e.x + Math.cos(an) * e.r * k * 0.4, e.y + Math.sin(an) * e.r * k * 0.4, e.x + Math.cos(an) * e.r * k, e.y + Math.sin(an) * e.r * k);
          }
          break;
        case 'dodge':
          ag.lineStyle(2, 0xffffff, a);
          ag.strokeCircle(e.x, e.y + 30, 20 + 14 * k);
          break;
      }
    }

    // The gods, their power, and the champions' own bars.
    let li = 0;
    for (const owner of BOTH) {
      if (!this.isImm(owner)) continue;
      const s = this.side(owner);
      const gp = this.godPos(owner);
      const f = this.fighter(owner);
      const look = s.champ && f ? Math.atan2(f.y - gp.y, f.x - gp.x) : Math.PI / 2;
      inGold((c) => col(owner, c), () => paintGod(ug, gp.x, gp.y, 24, look, t, !!s.creating));
      const bw = 120;
      const bx = gp.x - bw / 2, by = gp.y + 32;
      ug.fillStyle(0x1a1208, 0.85);
      ug.fillRoundedRect(bx - 2, by - 2, bw + 4, 12, 4);
      ug.fillStyle(col(owner, IM.gold), 1);
      ug.fillRoundedRect(bx, by, bw * Phaser.Math.Clamp(s.power / START_POWER, 0, 1), 8, 3);
      ug.lineStyle(1, IM.goldLit, 0.8);
      ug.strokeRoundedRect(bx - 2, by - 2, bw + 4, 12, 4);
      const lbl = this.labels[li++];
      if (lbl) {
        lbl.setVisible(true).setPosition(gp.x, by + 18)
          .setText(s.creating ? `POWER ${Math.round(s.power)}  ·  CREATING ${Math.ceil(Math.max(0, s.creating.until - now) / 1000)}s` : `POWER ${Math.round(s.power)}`);
      }
      // Ammo / reload under the gunsman; focus under its target.
      const c = s.champ;
      if (c && this.alive(f) && c.host === 'gun') {
        const y = f.y + 30 * c.size;
        if (now < s.reloadUntil) {
          const k = 1 - (s.reloadUntil - now) / GN.reloadMs;
          ug.lineStyle(3, 0x000000, 0.5); ug.strokeCircle(f.x + 26, f.y - 26, 7);
          ug.lineStyle(3, IM.gold, 1);
          ug.beginPath(); ug.arc(f.x + 26, f.y - 26, 7, -Math.PI / 2, -Math.PI / 2 + TAU * k); ug.strokePath();
        } else {
          const n = c.ammoMax;
          const w = Math.min(46, n * 2.4);
          for (let i = 0; i < n; i++) {
            ug.fillStyle(i < s.ammo ? IM.gold : 0x3a3020, i < s.ammo ? 0.95 : 0.5);
            ug.fillRect(f.x - w / 2 + (i * w) / n, y, Math.max(1, w / n - 0.6), 4);
          }
        }
        if (c.mods.has('commando') && s.rev > 0 && s.rev < 1) {
          ug.fillStyle(IM.laser, 0.8);
          ug.fillRect(f.x - 20, y + 6, 40 * s.rev, 2);
        }
        if (c.mods.has('focus') && s.focus > 0.01) {
          const tg = this.focusTarget(owner);
          if (tg) {
            ug.fillStyle(0x000000, 0.6); ug.fillRect(tg.x - 24, tg.y + 30, 48, 5);
            ug.fillStyle(IM.laser, 1); ug.fillRect(tg.x - 24, tg.y + 30, 48 * s.focus, 5);
          }
        }
      }
      if (c && this.alive(f) && s.abyss) {
        ug.fillStyle(IM.violet, 0.9);
        ug.fillRect(f.x - 25, f.y - 40 * c.size, 50 * Math.min(1, s.abyss.drained / Math.max(1, c.maxHp)), 4);
      }
    }
    for (; li < this.labels.length; li++) this.labels[li].setVisible(false);
  }

  // ── The Creation screen ─────────────────────────────────────────────────────

  private drawCreation(): void {
    const ui = this.ui;
    if (!ui) return;
    const s = this.side('player');
    const cr = s.creating;
    if (!this.isImm('player') || !cr) { ui.hide(); return; }
    const W = this.api.width, H = this.api.height;
    const t = this.t;
    const now = this.now;
    ui.begin();
    paintStarfield(ui.g, W, H, t, 1);
    const hue = (c: number): number => this.api.color('player', c);
    const gold = hue(IM.gold), lit = hue(IM.goldLit);
    ui.text(W / 2, 26, 'CREATION', { size: 26, color: lit, ox: 0.5, oy: 0.5, bold: true });
    const team = this.team('player');
    const cost = cr.lab ? this.labCost('player', cr.lab) : this.costOf('player', cr.host, cr.mods);
    const left = Math.max(0, cr.until - now);
    ui.text(W / 2, 52, `POWER ${Math.floor(s.power)}   ·   ${Math.ceil(left / 1000)}s`, { size: 13, color: gold, ox: 0.5, oy: 0.5 });
    ui.box(W / 2 - 200, 62, 400, 3, 0x3a2a08, 0.9);
    ui.box(W / 2 - 200, 62, 400 * (left / CREATE_MS), 3, gold, 1);

    // Hosts.
    const n = HOSTS.length + team.length, gap = n > 4 ? 8 : 20, cw = n > 4 ? Math.min(170, (W - 44 - gap * (n - 1)) / n) : 195, chh = 168, x0 = 60, y0 = 78, first = (W - (cw * n + gap * (n - 1))) / 2;
    HOSTS.forEach((h, i) => {
      const x = first + i * (cw + gap);
      const sel = !cr.lab && cr.host === h.id;
      const price = this.hostCost('player', h.id);
      const can = price <= s.power;
      ui.box(x, y0, cw, chh, sel ? 0x2a1e08 : 0x0d0b20, sel ? 0.95 : 0.8, sel ? lit : (can ? 0x8a6a2a : 0x3a3048), 1, sel ? 2 : 1);
      const look = { ...blankLook(h.id), mods: sel ? cr.mods : new Set<string>() };
      inGold(hue, () => paintChampionStatic(ui.g, x + cw / 2, y0 + 62, Math.min(1.5, cw / 100), look, t + i, can ? 1 : 0.35));
      ui.text(x + cw / 2, y0 + 112, h.name, { size: 15, color: can ? lit : 0x7a7088, ox: 0.5, oy: 0.5, bold: true, maxW: cw - 8 });
      ui.text(x + cw / 2, y0 + 131, `${price} power  ·  ${Math.round(h.hp * this.hpMult('player'))} health`, { size: 11, color: can ? gold : 0x7a7088, ox: 0.5, oy: 0.5, maxW: cw - 8 });
      if (n <= 4) ui.text(x + cw / 2, y0 + 150, h.desc.replace(`${h.hp} health`, `${Math.round(h.hp * this.hpMult('player'))} health`), { size: 10, color: 0xd8d0e8, ox: 0.5, oy: 0.5, maxW: cw - 12 });
      ui.button(x, y0, cw, chh, '', () => {
        if (!can) { Sfx.play('ui-denied', { volume: 0.4 }); return; }
        if (cr.host !== h.id || cr.lab) { cr.lab = null; cr.host = h.id; cr.mods = new Set(); Sfx.play('ui-click', { volume: 0.5 }); }
      }, { fillAlpha: 0, stroke: sel ? lit : 0x000000 });
    });

    // The champions out of the High Lab, beside them.
    team.forEach((l, i) => {
      const x = first + (HOSTS.length + i) * (cw + gap), sel = cr.lab === l, price = this.labCost('player', l), can = price <= s.power, b = buildLab(l);
      ui.box(x, y0, cw, chh, sel ? 0x2a1e08 : 0x0d0b20, sel ? 0.95 : 0.8, sel ? lit : (can ? 0x8a6a2a : 0x3a3048), 1, sel ? 2 : 1);
      paintLabChampion(ui.g, x + cw / 2, y0 + 62, Math.min(1.5, cw / 100), l, b.size, t + i, can ? 1 : 0.35, hue);
      ui.text(x + cw / 2, y0 + 112, l.n || 'Nameless', { size: 15, color: can ? lit : 0x7a7088, ox: 0.5, oy: 0.5, bold: true, maxW: cw - 8 });
      ui.text(x + cw / 2, y0 + 131, `${price} power  ·  ${Math.round(b.hp * this.hpMult('player'))} health`, { size: 11, color: can ? gold : 0x7a7088, ox: 0.5, oy: 0.5, maxW: cw - 8 });
      ui.text(x + cw / 2, y0 + 150, 'High Lab', { size: 10, color: 0xd8d0e8, ox: 0.5, oy: 0.5 });
      ui.button(x, y0, cw, chh, '', () => {
        if (!can) { Sfx.play('ui-denied', { volume: 0.4 }); return; }
        if (cr.lab !== l) { cr.lab = l; Sfx.play('ui-click', { volume: 0.5 }); }
      }, { fillAlpha: 0, stroke: sel ? lit : 0x000000 });
    });

    // Mods for the picked host.
    const host = HOST_MAP[cr.host];
    const mx = x0, my = 262, mw = 560, mh = 42;
    if (cr.lab) {
      const lb: LabBody = { champ: cr.lab, built: buildLab(cr.lab) };
      ui.text(mx, my - 10, `${(cr.lab.n || 'Nameless').toUpperCase()}${cr.lab.by ? `  (made by ${cr.lab.by})` : ''}`, { size: 11, color: lit, oy: 0.5, bold: true, maxW: mw });
      SLOTS.forEach((sl, i) => {
        const y = my + i * 58, tx = labText(lb, sl);
        ui.box(mx, y, mw, 52, 0x0d0b20, 0.85, 0x6a5020);
        ui.text(mx + 12, y + 14, `${immortalityElement.abilities[i].displayKey}   ${tx.name}`, { size: 13, color: lit, oy: 0.5, bold: true, maxW: mw - 24 });
        ui.text(mx + 12, y + 29, tx.mods ? tx.description.slice(0, -tx.mods.length - 1) : tx.description, { size: 10, color: 0xd8d0e8, oy: 0.5, maxW: mw - 24 });
        if (tx.mods) ui.text(mx + 12, y + 43, tx.mods, { size: 10, color: gold, oy: 0.5, maxW: mw - 24 });
      });
    } else {
    ui.text(mx, my - 10, `${host.name.toUpperCase()} MODS  (pick any)`, { size: 11, color: lit, oy: 0.5, bold: true });
    host.mods.forEach((m, i) => {
      const y = my + i * (mh + 6);
      const on = cr.mods.has(m.id);
      const price = this.modCost('player', m.cost);
      const fits = on || cost + price <= s.power;
      ui.box(mx, y, mw, mh, on ? 0x2a1e08 : 0x0d0b20, 0.85, on ? lit : (fits ? 0x6a5020 : 0x3a3048), 1, on ? 2 : 1);
      ui.box(mx + 10, y + 13, 16, 16, on ? gold : 0x000000, on ? 1 : 0.4, fits ? gold : 0x5a5068);
      if (on) ui.text(mx + 18, y + 21, '✓', { size: 13, color: 0x2a1a00, ox: 0.5, oy: 0.5, bold: true });
      ui.text(mx + 36, y + 12, m.name, { size: 13, color: fits ? lit : 0x7a7088, oy: 0.5, bold: true });
      ui.text(mx + mw - 10, y + 12, `${price}`, { size: 13, color: fits ? gold : 0x7a7088, ox: 1, oy: 0.5, bold: true });
      ui.text(mx + 36, y + 30, m.desc, { size: 10, color: 0xd8d0e8, oy: 0.5, maxW: mw - 48 });
      ui.button(mx, y, mw, mh, '', () => {
        if (on) { cr.mods.delete(m.id); Sfx.play('ui-toggle-off', { volume: 0.5 }); return; }
        if (!fits) { Sfx.play('ui-denied', { volume: 0.4 }); return; }
        cr.mods.add(m.id);
        Sfx.play('ui-toggle-on', { volume: 0.5 });
      }, { fillAlpha: 0, stroke: 0x000000 });
    });
    }

    // The build: big preview, totals, Complete.
    const px = x0 + mw + 30, pw = W - x0 - px;
    const look = { ...blankLook(cr.host), mods: cr.mods, blessed: s.pendingBless };
    if (cr.lab) paintLabChampion(ui.g, px + pw / 2, 352, 2.6, cr.lab, buildLab(cr.lab).size, t, 1, hue);
    else inGold(hue, () => paintChampionStatic(ui.g, px + pw / 2, 352, 2.6, look, t, 1));
    const after = Math.floor(s.power) - cost;
    const ok = cost <= s.power;
    ui.text(px + pw / 2, 440, `Cost ${cost}`, { size: 16, color: ok ? lit : 0xff6a5a, ox: 0.5, oy: 0.5, bold: true });
    ui.text(px + pw / 2, 460, ok ? `${after} power left after` : 'Not enough power', { size: 11, color: ok ? gold : 0xff6a5a, ox: 0.5, oy: 0.5 });
    if (s.pendingBless) ui.text(px + pw / 2, 478, 'Blessed by the Abyss: +25% health, +20% damage', { size: 10, color: 0xc8a0ff, ox: 0.5, oy: 0.5, maxW: pw });
    if (ok && after < this.minCost('player')) ui.text(px + pw / 2, 494, 'Your last champion', { size: 10, color: 0xffa07a, ox: 0.5, oy: 0.5 });
    const c = cr.lab ? this.buildLabChamp('player', cr.lab, s.pendingBless) : this.build('player', cr.host, cr.mods, s.pendingBless);
    ui.text(mx, cr.lab ? 562 : 512, `${c.maxHp} health`, { size: 11, color: gold, oy: 0.5 });
    if (!cr.lab) SLOTS.forEach((sl, i) => {
      const tx = abilityText(cr.host, cr.mods, sl);
      ui.text(mx, 530 + i * 16, `${immortalityElement.abilities[i].displayKey}  ${tx.name} — ${tx.description}`, { size: 10, color: 0xd8d0e8, oy: 0.5, maxW: mw });
    });
    ui.button(px + 10, 560, pw - 20, 50, 'COMPLETE', () => {
      if (cr.lab ? this.completeLab('player', cr.lab) : this.completeCreation('player', cr.host, new Set(cr.mods))) Sfx.play('ui-purchase', { volume: 0.6 });
    }, { fill: ok ? 0x6a4a10 : 0x2a2030, stroke: ok ? lit : 0x5a5068, color: ok ? 0xffffff : 0x8a8098, size: 18, bold: true });
    ui.end();
  }

  // ── Input ──────────────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isImm('player')) return;
    const s = this.side('player');
    const down = pointer.leftButtonDown();
    const pressed = down && !s.ptrWasDown;
    s.ptrWasDown = down;
    if (s.creating) {
      if (pressed && this.ui) this.ui.hit(pointer.worldX, pointer.worldY)?.act();
      return;
    }
    const p = this.api.player;
    const c = s.champ;
    if (!c || !this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;

    if (s.abyss) {
      if (!qKey.isDown) this.releaseAbyss('player');
      return;
    }
    if (s.bright) return;

    if (down && this.clickReady('player')) p.castAbility(IMM_ID.click, ctx());
    const press = (k: Phaser.Input.Keyboard.Key, ready: boolean, id: string): void => {
      if (!just(k)) return;
      if (ready) p.castAbility(id, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    };
    press(eKey, this.eReady('player'), IMM_ID.e);
    press(rKey, this.rReady('player'), IMM_ID.r);
    press(fKey, this.fReady('player'), IMM_ID.f);
    if (just(qKey) && !this.busy('player')) p.castAbility(IMM_ID.q, ctx());
  }

  // ── Movement ───────────────────────────────────────────────────────────────

  private speedMult(owner: Owner): number {
    if (!this.isImm(owner)) return 1;
    const s = this.side(owner);
    const c = s.champ;
    if (!c) return 0;
    let m = c.speed;
    if (c.lab) m *= this.fight.speedMult(owner);
    if (c.host === 'jugg' && this.raging(owner)) m *= JG.rageSpeed;
    if (s.bright) m *= 0.5;
    if (s.abyss) m *= 0.35;
    if (c.host === 'gun' && c.mods.has('commando') && s.holdMs > 0) m *= 0.7;
    return m;
  }

  getPlayerSpeedMult(): number { return this.speedMult('player') * this.api.player.immortalitySlowMult; }
  getNpcSpeedMult(): number { return this.speedMult('npc') * this.api.npc.immortalitySlowMult; }

  playerVelocity(_speed: number): { vx: number; vy: number } | null {
    if (!this.isImm('player')) return null;
    const s = this.side('player');
    if (s.creating || !s.champ) return { vx: 0, vy: 0 };
    if (s.dash) return { vx: s.dash.vx, vy: s.dash.vy };
    return null;
  }

  isPlayerControlLost(): boolean {
    return this.isImm('player') && !!this.side('player').creating;
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    if (!n || !this.owns(n) || !this.isImm('npc')) return false;
    const s = this.side('npc');
    return !!s.creating || !s.champ || !!s.dash;
  }

  cancelCharges(f: Fighter): string[] {
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f || !this.isImm(owner)) continue;
      const s = this.side(owner);
      if (s.bright) { s.bright = null; return ['Martyrdom']; }
      if (s.abyss) { s.abyss = null; return ['Abyssal Martyrdom']; }
      if (s.champ?.lab && this.fight.cancel(owner)) return ['Wind-up'];
    }
    return [];
  }

  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number { return this.fight.minions.purge(x, y, radius, exceptOwner, report); }
  graftSummons(x: number, y: number, radius: number, caster: Owner, report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number { return this.fight.minions.graft(x, y, radius, caster, report, dryRun); }

  getCharges(abilityId: string, time: number): AbilityCharges | null {
    const lab = this.isImm('player') && this.champ('player')?.lab ? SLOTS.find((sl) => IMM_ID[sl] === abilityId) : undefined;
    if (lab) return this.fight.charges('player', lab);
    if (abilityId !== IMM_ID.click || !this.isImm('player')) return null;
    const s = this.side('player');
    if (s.champ?.host !== 'gun') return null;
    return { have: s.ammo, max: s.champ.ammoMax, reload: time < s.reloadUntil ? 1 - (s.reloadUntil - time) / GN.reloadMs : undefined };
  }

  getBarRatio(abilityId: string, time: number): number | null {
    if (!this.isImm('player')) return null;
    const s = this.side('player');
    const c = s.champ;
    if (!c) return abilityId.startsWith('imm-') ? 0 : null;
    const r = (key: string, ms: number): number =>
      Phaser.Math.Clamp(1 - ((s.readyAt[key] ?? 0) - time) / (ms * this.rateOf('player')), 0, 1);
    if (c.host === 'lab') {
      const slot = SLOTS.find((sl) => IMM_ID[sl] === abilityId);
      if (slot === 'q' || !slot) return s.bright ? 1 - (time - s.bright.start) / this.brightMs('player') : null;
      return slot === 'click' ? 1 : c.lab!.built.skills[slot] ? this.fight.ratio('player', slot) : 0;
    }
    const cds: Record<HostId, Record<'e' | 'r' | 'f', number>> = {
      sword: { e: SW.eCd, r: SW.rCd, f: SW.fCd },
      archer: { e: AR.eCd, r: AR.rCd, f: AR.fCd },
      gun: { e: GN.eCd, r: GN.rCd, f: GN.fCd },
      jugg: { e: JG.eCd, r: JG.rCd, f: JG.fCd },
    };
    switch (abilityId) {
      case IMM_ID.click:
        if (c.host === 'gun') return time < s.reloadUntil ? 1 - (s.reloadUntil - time) / GN.reloadMs : s.ammo / c.ammoMax;
        return 1;
      case IMM_ID.e: return r('e', cds[c.host].e);
      case IMM_ID.r: return c.host === 'jugg' && s.shield > 0 ? s.shield / JG.shieldHp : r('r', cds[c.host].r);
      case IMM_ID.f:
        if (c.host === 'archer' && s.hook?.stuck) return 1;
        if (c.host === 'gun' && s.rain) return Math.max(0, s.rain.until - time) / GN.rainBase;
        if (c.host === 'jugg' && this.raging('player')) return (s.rageUntil - time) / JG.rageMs;
        return r('f', cds[c.host].f);
      case IMM_ID.q:
        if (s.bright) return 1 - (time - s.bright.start) / this.brightMs('player');
        return null;
    }
    return null;
  }

  /** Online pseudo-casts, all `imx-`. They describe the sender's god (our npc). */
  replayNet(id: string): boolean {
    if (!id.startsWith('imx-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const s = this.side('npc');
    switch (head) {
      case 'imx-mk': {
        const host = rest[0];
        if (!isHostId(host)) break;
        s.pendingBless = n(2) === 1;
        this.completeCreation('npc', host, decodeMods(host, n(1)), true);
        break;
      }
      case 'imx-lb': {
        const c = unpackChampion(rest[0] ?? '', cleanText);
        if (!c) break;
        s.pendingBless = n(1) === 1;
        this.completeLab('npc', c, true);
        break;
      }
      case 'imx-st': this.fight.hear(rest.map(Number)); break;
      case 'imx-mn': this.fight.minions.hear(rest[1] ?? ''); break;
      case 'imx-mh': this.fight.minions.hit(n(0), Phaser.Math.Clamp(n(1), 0, 400)); break;
      case 'imx-dn':
        this.addFx('boom', 'npc', this.api.npc.x, this.api.npc.y, { r: 50, ms: 500 });
        this.openCreation('npc');
        break;
      case 'imx-rk':
        this.dropRock('npc', this.mx(n(0)), n(1), n(2));
        break;
      case 'imx-rn':
        if (s.rain) { s.rain.x = this.mx(n(0)); s.rain.y = n(1); }
        break;
      case 'imx-ab':
        if (s.champ) {
          s.abyss = s.abyss ?? { start: this.now, drained: 0 };
          this.releaseAbyss('npc', n(0), n(1) === 1);
          if (n(1) === 1) s.pendingBless = true;
        }
        break;
      case 'imx-sb':
        if (s.shield > 0) { s.shield = 0; this.addFx('ring', 'npc', this.api.npc.x, this.api.npc.y, { r: 40, ms: 300 }); }
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every check kit-side:
  //   Creation: it builds within its power, keeping a reserve for one more champion (`botBuild`).
  //   Gunsman: Combat Roll's instant reload → it rolls the moment the magazine runs dry (`npcRollReloads`);
  //     Bullet Rain lasts longer with more rounds → it only rains from a full-ish magazine (`npcRainWorth`).
  //   Archer: Grapple → recast: it throws the hook away from a close enemy and pulls itself out
  //     (`npcEscapeHook`); a distance-scaling arrow → it kites at its best range (`npcBestRange`).
  //   Swordsman: Piercing Dash lines up through the target into Whirlwind range.
  //   Juggernaut: Bulwark caps shots → it raises it while closing in on a ranged foe; Holy Rage before
  //     Quake; Abyss → it charges to death for the blessing when the champion is doomed anyway.
  //   Martyrdom: worth more the more health is left, so it goes off when the blast would finish the
  //     enemy (`npcMartyrdomKills`), or (Chosen One) whenever it is ready in range.

  /** The range this champion hits hardest from. Side-effect free. */
  npcBestRange(): number {
    const c = this.champ('npc');
    if (!c) return 200;
    switch (c.host) {
      case 'lab': return labBestRange(this.fight);
      case 'sword': return c.mods.has('gladiator') ? 95 : 55;
      case 'archer': return c.mods.has('poacher') ? 170 : c.mods.has('sniper') ? 480 : 400;
      case 'gun': return c.mods.has('commando') ? 260 : 300;
      case 'jugg': return c.mods.has('flail') ? 140 : 70;
    }
  }

  /** Martyrdom's blast would finish the target from here. Side-effect free. */
  npcMartyrdomKills(target: Fighter): boolean {
    const c = this.champ('npc');
    const f = this.api.npc;
    if (!c || Math.hypot(target.x - f.x, target.y - f.y) > this.blastR('npc') * 0.85) return false;
    const dmg = (Q.base + (c.mods.has('chosen') ? Q.chosenPerHp : Q.perHp) * f.hp) * c.dmg * this.blastMult('npc');
    return dmg >= target.hp;
  }

  npcRollReloads(): boolean {
    const s = this.side('npc');
    return s.champ?.host === 'gun' && s.ammo <= 0 && this.rReady('npc');
  }

  npcRainWorth(): boolean {
    const s = this.side('npc');
    return !!s.champ && s.ammo >= Math.min(15, s.champ.ammoMax * 0.6);
  }

  /** A spot to hook away from the target when it is too close. Side-effect free. */
  npcEscapeHook(target: Fighter): Pt | null {
    const f = this.api.npc;
    if (Math.hypot(target.x - f.x, target.y - f.y) > 170) return null;
    const a = Math.atan2(f.y - target.y, f.x - target.x);
    return this.clamp(f.x + Math.cos(a) * AR.hookRange, f.y + Math.sin(a) * AR.hookRange, 10);
  }

  private botAbyssHold(): number {
    const f = this.api.npc;
    const c = this.champ('npc');
    if (!c) return 300;
    // Doomed anyway (low health): pour it all in for the blessing. Otherwise a medium charge.
    return f.hp / c.maxHp < 0.4 ? 99999 : 500 + Math.random() * 600;
  }

  bot(b: KitBot): string | null {
    const s = this.side('npc');
    const c = s.champ;
    if (!c || s.creating || s.dash || s.bright || s.abyss) return null;
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const tgt = b.target;
    const qReady = b.self.getCooldownRatio(IMM_ID.q) >= 1;

    // Martyrdom first: a sure kill, a Chosen One's free burst, or a doomed champion in range.
    if (!b.skipSpecials && qReady && !c.lab?.built.skills.q && b.dist < this.blastR('npc') * 0.8) {
      const chosen = c.mods.has('chosen');
      // Martyr: the blast is the plan, so it does not wait until there is no health left to spend.
      const doomed = b.hpRatio < (this.focus('npc', 'swansong') ? 0.6 : 0.22);
      const abyss = c.host === 'jugg' && c.mods.has('abyss');
      if (this.npcMartyrdomKills(tgt) || chosen || (doomed && !abyss) || (abyss && b.hpRatio < 0.45)) {
        const r = cast(IMM_ID.q); if (r) return r;
      }
    }

    // Movement: hold the best range; Archers kite, melee closes.
    const best = this.npcBestRange();
    const shoots = c.host === 'archer' || c.host === 'gun' || (c.host === 'lab' && best > 150);
    if (b.dist > best + 30) b.moveToward(tgt.x, tgt.y, best);
    else if (b.dist < best - 60 && shoots) {
      const a = Math.atan2(b.self.y - tgt.y, b.self.x - tgt.x) + 0.5;
      b.moveToward(b.self.x + Math.cos(a) * 120, b.self.y + Math.sin(a) * 120, 10);
    } else if (shoots) {
      const a = Math.atan2(tgt.y - b.self.y, tgt.x - b.self.x) + Math.PI / 2 * (Math.sin(this.t * 0.6) > 0 ? 1 : -1);
      b.moveToward(b.self.x + Math.cos(a) * 80, b.self.y + Math.sin(a) * 80, 10);
    } else b.moveToward(tgt.x, tgt.y, best * 0.6);

    if (c.host === 'lab') {
      const p = b.skipSpecials || this.fight.winding('npc') ? null : labPick(this.fight, b, qReady && !!c.lab!.built.skills.q);
      if (p) { const r = cast(IMM_ID[p.slot], p.x, p.y); if (r) return r; }
      return b.dist < labClickRange(this.fight) && this.clickReady('npc') ? cast(IMM_ID.click, b.aimX, b.aimY) : null;
    }

    if (!b.skipSpecials) {
      switch (c.host) {
        case 'sword':
          if (this.fReady('npc') && b.dist > 110 && b.dist < (c.mods.has('gladiator') ? SW.chargeDist : SW.dashDist)) {
            const r = cast(IMM_ID.f, tgt.x, tgt.y); if (r) return r;
          }
          if (this.rReady('npc') && b.dist < (c.mods.has('gladiator') ? SW.sweepR : SW.spinR) + 10) { const r = cast(IMM_ID.r); if (r) return r; }
          if (this.eReady('npc') && b.dist < 420) { const r = cast(IMM_ID.e, b.aimX, b.aimY); if (r) return r; }
          break;
        case 'archer': {
          if (s.hook?.stuck && !s.hook.target && this.fReady('npc')) { const r = cast(IMM_ID.f); if (r) return r; }
          const esc = this.npcEscapeHook(tgt);
          if (esc && !s.hook && this.fReady('npc')) { const r = cast(IMM_ID.f, esc.x, esc.y); if (r) return r; }
          if (b.dist < 130 && this.rReady('npc')) {
            const a = Math.atan2(b.self.y - tgt.y, b.self.x - tgt.x);
            const r = cast(IMM_ID.r, b.self.x + Math.cos(a) * 200, b.self.y + Math.sin(a) * 200); if (r) return r;
          }
          if (this.eReady('npc') && b.dist < 560) { const r = cast(IMM_ID.e, b.aimX, b.aimY); if (r) return r; }
          break;
        }
        case 'gun':
          if (this.npcRollReloads()) {
            const r = cast(IMM_ID.r, tgt.x, tgt.y); if (r) return r;
          }
          if (this.fReady('npc') && this.npcRainWorth() && b.dist < 520) { const r = cast(IMM_ID.f, tgt.x, tgt.y); if (r) return r; }
          if (this.eReady('npc') && b.dist < GN.coneRange - 60) { const r = cast(IMM_ID.e, b.aimX, b.aimY); if (r) return r; }
          break;
        case 'jugg':
          if (this.rReady('npc') && s.shield <= 0 && b.dist > 180) { const r = cast(IMM_ID.r); if (r) return r; }
          if (this.fReady('npc') && b.dist < 220) { const r = cast(IMM_ID.f); if (r) return r; }
          if (this.eReady('npc') && b.dist < (c.mods.has('flail') ? JG.quakeFlailAt : JG.quakeAt) + 60) { const r = cast(IMM_ID.e); if (r) return r; }
          break;
      }
    }

    if (c.host === 'gun') {
      if (b.dist < GN.bulletRange) s.trigUntil = this.now + 300;
      if (this.gunReady('npc')) return cast(IMM_ID.click, b.aimX, b.aimY);
      return null;
    }
    const reach = c.host === 'archer' ? AR.arrowRange * 0.9
      : c.host === 'sword' ? (c.mods.has('gladiator') ? SW.thrustLen : SW.slashR + 10)
        : (c.mods.has('flail') ? JG.flailAt + JG.flailR : JG.slamAt + JG.slamR);
    if (b.dist < reach && this.clickReady('npc')) return cast(IMM_ID.click, b.aimX, b.aimY);
    return null;
  }
}
