import Phaser from 'phaser';
import { splashOf, type Fighter } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { GRAFT_HP_MULT, GRAFT_MAX_STACKS, graftBoost, graftDamageMult, graftStacks } from '../../combat/SummonGraft';
import { ELEMENT_MAP } from '../ElementRegistry';
import {
  playHarvestCrack, playHarvestDrone, playHarvestGroan, playHarvestMusicBox, playHarvestStinger, playHarvestWhisper,
} from './HarvestSounds';
import {
  HV, HarvestAvatar, SeedKind, drawBeing, drawBeingPool, drawBloodThread, drawCrackedBody, drawCultistScare, drawDemon, drawEdgeFog, drawEgg,
  drawFeaster, drawFogEyes, drawFogHand, drawFogWatcher, drawKnifeSlash, drawLandingMark, drawMimic, drawMimicScare,
  drawMortarPlant, drawPollinated, drawPurplePlant, drawRedPlant, drawRitual, drawSanguinePlant, drawSaw, drawSeed, drawSeedBlast,
  drawShadowArm, drawShell, drawSpitterPlant, drawSpore, drawThorn, hrnd,
} from './HarvestVisuals';

const BOTH: Owner[] = ['player', 'npc'];
type ColorFn = (base: number) => number;

export const HARVEST_ELEMENT_ID = 'harvest';
export const HARVEST_ID = {
  click: 'hrv-sow',
  e: 'hrv-mortar',
  r: 'hrv-ritual',
  f: 'hrv-reap',
  q: 'hrv-egg',
};

// ── Plants ────────────────────────────────────────────────────────────────────
/** ms a purple / red plant spends in stage 1, then stage 2, before it grows. */
const GROW_MS = [0, 6000, 9000];
const SANG_GROW_MS = [0, 14000, 18000];
/** Sanguine: every point of damage the enemy takes is this much growing time. */
const SANG_MS_PER_DMG = 220;
const MAX_PLANTS = 16;
const MAX_SANGUINE = 5;
const PLANT_HP = 28;
const AMALGAM_HP = 60;
const AMALGAM_MS = 30000;

// ── Click: Sow Corruption ─────────────────────────────────────────────────────
const SOW_CD = 700;
const SOW_RANGE = 460;
const SOW_FLIGHT = 420;
const SOW_HIT_R = 26;
/** How close the seed must pass to a body to hit it in flight. */
const SOW_FLY_R = 9;
const SOW_ARC = 22;
const SOW_DMG = 12;
const THORN_R = 24;
const THORN_DMG = 5;
const THORN_TICK = 600;
const LASH_R = 100;
const LASH_DMG = 8;
const LASH_CD = 1100;

// ── E: Seed Mortar ────────────────────────────────────────────────────────────
const MORTAR_CD = 8000;
const MORTAR_RANGE = 480;
const MORTAR_SEEDS = 5;
const MORTAR_SCATTER = 85;
const MORTAR_FLIGHT = 620;
const MORTAR_R = 48;
const MORTAR_DMG = 9;
const MINE_TRIGGER = 22;
const MINE_R = 62;
const MINE_DMG = 16;
const MINE_RELOAD = 5000;
const PULSE_R = 105;
const PULSE_DMG = 7;
const PULSE_CD = 2200;

// ── R: Ritual ─────────────────────────────────────────────────────────────────
const RITUAL_CD = 9000;
const RITUAL_R = 160;
const RITUAL_HUSK_DMG = 25;
const GUN_RANGE = 340;
const GUN_CD = 1300;
const GUN_DMG = 6;
const MINIGUN_CD = 1700;
const MINIGUN_SHOTS = 7;
const MINIGUN_GAP = 70;
const MINIGUN_DMG = 2;
const BULLET_SPEED = 540;
const PLANT_MORTAR_RANGE = 430;
const PLANT_MORTAR_CD = 3200;
const SHELL_FLIGHT = 1250;
const SHELL_R = [0, 50, 68, 68];
const SHELL_DMG = [0, 10, 15, 15];
const SAW_MS = 2500;
const SAW_TICK = 300;
const SAW_DMG = 3;
const FEAST_SPEED = [0, 70, 70, 105];
const FEAST_REACH = 42;
const FEAST_CLAW_DMG = 7;
const FEAST_CLAW_CD = 800;
const FEAST_BURST = 4;
const FEAST_BURST_DMG = 4;
const FEAST_BURST_GAP = 120;
const FEAST_BURST_CD = 1100;
const FEAST_AURA_R = 130;
const FEAST_AURA_MULT = 1.4;
const FEAST_NOVA_R = 80;
const FEAST_NOVA_DMG = 10;
const FEAST_NOVA_CD = 4000;
const LOOK_RANGE = 380;
const LOOK_HALF = 0.5;

// ── The Mimic ─────────────────────────────────────────────────────────────────
const CRACK_MS = 2200;
const TORMENT_MS = 20000;
const LIGHT_RANGE = 300;
const LIGHT_HALF = 0.42;
const MIMIC_SPEED = 300;
const MIMIC_BACK_SPEED = 400;
const MIMIC_DMG = 16;
const MIMIC_GAP_MIN = 2600;
const MIMIC_GAP_MAX = 4600;
const LIT_SPEED = 1.35;

// ── F: Harvest ────────────────────────────────────────────────────────────────
const REAP_CD = 6000;
const REAP_DIST = 170;
const REAP_MS = 180;
const REAP_R = 30;
const REAP_DMG = 14;
const FEAR_MS = 3000;
const SPORE_SPEED = 300;
const SPORE_FLY_MS = 900;
const SPORE_MS = 5000;
const SPORE_R = 14;
const POLLEN_MS = 14000;

// ── Sanguine ──────────────────────────────────────────────────────────────────
const SANG_HEAL = 14;
const SANG_HEAL_CD = 5000;
const SANG_HEAL_R = 26;
const LINK_R = 170;
const LINK_BOOST = 2;
const REGEN_R = 260;
const REGEN_PER_S = 3;

// ── Q: Egg of Fate ────────────────────────────────────────────────────────────
/** Charge the egg needs to reach level 2, then level 3. A sanguine plant gives its stage per second. */
const EGG_CHARGE = [0, 0, 20, 55];
const BEING_MS = [0, 12000, 18000, 26000];
const BEING_R = 95;
const BEING_GRAB_CD = 5500;
const BEING_GRAB_RANGE = 430;
const BEING_SLASH_R = 170;
const BEING_SLASH_DMG = 9;
const BEING_SLASH_CD = 1500;
const GRAB_MS = 2400;
const GRAB_PRESSES = 8;
const GRAB_PULL = 55;
const BITE_DMG = 22;
const HUSK_BITE_DMG = 14;

// Focuses
/** Overgrowth: a garden that plants itself. */
const OVER_PLANTS = 22;
const OVER_GROW = 1.4;
const OVER_SEED_MS = 9000;
const OVER_SOW_DMG = 6;
/** Bumper Crop: more mines, quicker back, and one sets off its neighbours. */
const FIELD_SEEDS = 8;
const FIELD_RELOAD = 3500;
const FIELD_CHAIN_R = 90;
const FIELD_CHAIN_MAX = 3;
const FIELD_CHAIN_DMG = 8;
const FIELD_REAP_DMG = 8;
/** Skinwalker: the knife pollinates, and the Mimic is worse. */
const SKIN_TORMENT_MS = 28000;
const SKIN_MIMIC_DMG = 22;
const SKIN_PLANTS = 8;
const SKIN_SEEDS = 3;
const SKIN_REAP_REACH = REAP_DIST - 20;

const KEY_ID: Record<string, string> = { sow: HARVEST_ID.click, mortar: HARVEST_ID.e, ritual: HARVEST_ID.r, reap: HARVEST_ID.f };

interface Pt { x: number; y: number }
interface Plant {
  id: number; owner: Owner; kind: SeedKind; x: number; y: number; stage: number; prog: number; amalgam: boolean;
  hp: number; born: number; seed: number; until: number;
  nextAt: number; lashNext: number; lashAt: number; lashAng: number; armedAt: number; pulseNext: number; pulseAt: number;
  healAt: number; regen: number; aim: number; flashAt: number; burst: number; frozen: boolean; novaAt: number; syncAt: number; seedAt: number;
}
interface Lob { owner: Owner; kind: SeedKind | 'shell'; x0: number; y0: number; x1: number; y1: number; born: number; ms: number; stage: number; mult: number; seed: number; lastK: number }
interface Bullet { owner: Owner; x: number; y: number; vx: number; vy: number; dmg: number; until: number }
interface Spore { owner: Owner; x: number; y: number; vx: number; vy: number; born: number; seed: number }
interface Saw { owner: Owner; x: number; y: number; r: number; until: number; nextTick: number; mult: number }
interface Fx { kind: 'blast' | 'slash' | 'ritual' | 'ring' | 'claw'; owner: Owner; x: number; y: number; ang: number; r: number; born: number; ms: number; seed: number; tone: SeedKind | 'orange' }
interface Flee { owner: Owner; fx: number; fy: number; until: number }
interface Pollen { owner: Owner; until: number }
interface Grab { owner: Owner; victim: Fighter; x: number; y: number; start: number; until: number; have: number; nextBot: number; sim: boolean }
interface Mimic { x: number; y: number; state: 'out' | 'lurk' | 'rush' | 'back'; nextRush: number; tx: number; ty: number; repel: boolean; held: boolean; anim: number }
interface Torment { owner: Owner; victim: Fighter; start: number; until: number; sim: boolean; mimic: Mimic | null; litOwner: boolean; sentLit: boolean }
interface Egg { x: number; y: number; level: number; charge: number; born: number }
interface Being { x: number; y: number; level: number; start: number; until: number; nextGrab: number; nextSlash: number; slashAt: number; slashAng: number }
interface Dash { until: number; vx: number; vy: number; ang: number; hit: Set<Fighter>; cut: Set<number> }
interface Scare { kind: 'hand' | 'eyes' | 'watcher'; a: number; b: number; born: number; ms: number }
interface Side {
  readyAt: Record<string, number>;
  volley: { at: number; tx: number; ty: number; i: number }[];
  leanUntil: number;
  dash: Dash | null;
  egg: Egg | null;
  being: Being | null;
  litBoost: boolean;
}
function makeSide(): Side {
  return { readyAt: {}, volley: [], leanUntil: 0, dash: null, egg: null, being: null, litBoost: false };
}

/**
 * Harvest (element id `harvest`) — a cultist in a wendigo skull who farms the arena. Seeds that
 * miss plant themselves and grow through three stages; a Ritual turns nearby plants into
 * amalgams that stop growing and start attacking (purple ones spit thorns); the knife harvests plants into pollen, pollen
 * marks an enemy, and a marked enemy can be bled for sanguine seeds (which feed the Egg of Fate)
 * or ritualised into the Mimic, which hunts them in the dark for 20 seconds.
 *
 * Online: the Harvest's own sim owns its garden (creation, growth, conversion and removal are
 * relayed; the replica only animates) and decides every hit. What happens *to* a victim — fear
 * and its jumpscare, the pollen fog, the Mimic's torment, the Being's grab — runs on the victim's
 * sim from a relay. Relays, all `hvx-`: `pl:id:kind:x:y:stage`, `st:id:stage`, `rm:id`,
 * `am:ms:id,id…`, `fp:id:x:y`, `sp:x:y:ang:n`, `el:level:charge`, `be:level:ms`, `pol:1|0`, `fear:x:y`, `mim`,
 * `lt:1|0`, `grab`, `esc`, `bite:x:y`.
 */
export class HarvestKit implements KitModule {
  readonly id = HARVEST_ELEMENT_ID;
  private api: KitArenaApi;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private floorGfx: Phaser.GameObjects.Graphics | null = null;
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private darkGfx: Phaser.GameObjects.Graphics | null = null;
  /** Screen-space fog: over the arena, under the HUD. */
  private fogGfx: Phaser.GameObjects.Graphics | null = null;
  private scareGfx: Phaser.GameObjects.Graphics | null = null;
  private mashText: Phaser.GameObjects.Text | null = null;
  private spaceKey: Phaser.Input.Keyboard.Key | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private plants: Plant[] = [];
  private lobs: Lob[] = [];
  private bullets: Bullet[] = [];
  private spores: Spore[] = [];
  private saws: Saw[] = [];
  private fx: Fx[] = [];
  private flees = new Map<Fighter, Flee>();
  private pollen = new Map<Fighter, Pollen>();
  private grabs = new Map<Fighter, Grab>();
  private torments = new Map<Fighter, Torment>();
  private lastHp = new Map<Fighter, number>();
  private scares: Scare[] = [];
  private nextId = 1;
  private scareAt = -1e9;
  private scareKind: 'knife' | 'mimic' = 'knife';
  private scareShell = 0x888888;
  private fogK = 0;
  private nextScare = 0;
  private nextHeart = 0;
  private t = 0;

  constructor(api: KitArenaApi) {
    this.api = api;
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private other(owner: Owner): Owner { return owner === 'player' ? 'npc' : 'player'; }
  private ownerOfFighter(f: Fighter): Owner | null { return f === this.api.player ? 'player' : f === this.api.npc ? 'npc' : null; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }
  private col(owner: Owner): ColorFn { return (base) => this.api.color(owner, base); }

  private focus(owner: Owner, name: 'overgrowth' | 'bumpercrop' | 'skinwalker'): boolean {
    return this.api.hasFocus(owner, `harvest-${name}`);
  }
  private maxPlants(owner: Owner): number {
    return this.focus(owner, 'overgrowth') ? OVER_PLANTS : this.focus(owner, 'skinwalker') ? SKIN_PLANTS : MAX_PLANTS;
  }
  private mortarSeeds(owner: Owner): number {
    return this.focus(owner, 'bumpercrop') ? FIELD_SEEDS : this.focus(owner, 'skinwalker') ? SKIN_SEEDS : MORTAR_SEEDS;
  }
  private mineReload(owner: Owner): number { return this.focus(owner, 'bumpercrop') ? FIELD_RELOAD : MINE_RELOAD; }
  private tormentMs(owner: Owner): number { return this.focus(owner, 'skinwalker') ? SKIN_TORMENT_MS : TORMENT_MS; }
  private sowDmg(owner: Owner): number { return this.focus(owner, 'overgrowth') ? OVER_SOW_DMG : SOW_DMG; }
  private cdMult(owner: Owner, key: string): number { return this.fighter(owner).focusCooldown?.(KEY_ID[key] ?? key) ?? 1; }

  private isHarvest(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === HARVEST_ELEMENT_ID : this.api.npcElementId === HARVEST_ELEMENT_ID;
  }

  /** Does this machine decide what `owner`'s Harvest does? */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  /** The two duellists — the only bodies fear, the Mimic and the Being's grab take hold of. */
  private duelist(f: Fighter): boolean { return f === this.api.player || f === this.api.npc; }

  private ready(owner: Owner, key: string): boolean { return this.now >= (this.side(owner).readyAt[key] ?? 0); }
  private spend(owner: Owner, key: string, ms: number): void { this.side(owner).readyAt[key] = this.now + ms * this.cdMult(owner, key); }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }
  private pan(x: number): number { return Phaser.Math.Clamp((x / this.api.width - 0.5) * 1.4, -0.8, 0.8); }

  private avatar(owner: Owner): HarvestAvatar | null {
    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    return av instanceof HarvestAvatar ? av : null;
  }
  private gesture(owner: Owner, g: 'punch' | 'slam' | 'dash' | 'raise', ang?: number): void {
    (owner === 'player' ? this.playerAvatar : this.npcAvatar)?.play(g, ang);
    const av = this.avatar(owner);
    if (av) av.flare = 1;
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

  private inRadius(owner: Owner, x: number, y: number, r: number): Fighter[] {
    return this.targetsOf(owner).filter((t) => Math.hypot(t.x - x, t.y - y) <= r + this.bodyR(t));
  }

  private aimAngle(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player') return Math.atan2(this.api.pointer.worldY - f.y, this.api.pointer.worldX - f.x);
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? Math.atan2(tg.y - f.y, tg.x - f.x) : f.facingAngle;
  }

  private addFx(kind: Fx['kind'], owner: Owner, x: number, y: number, o: Partial<Fx> = {}): void {
    this.fx.push({ kind, owner, x, y, ang: 0, r: 40, born: this.now, ms: 300, seed: Math.random() * 100, tone: 'purple', ...o });
  }

  /** Where `v` is looking: the cursor for the local player, the way it is walking for anyone else. */
  private lookAngle(v: Fighter): number {
    if (v === this.api.player) return Math.atan2(this.api.pointer.worldY - v.y, this.api.pointer.worldX - v.x);
    const body = v.body as Phaser.Physics.Arcade.Body | null;
    if (body && Math.hypot(body.velocity.x, body.velocity.y) > 20) return Math.atan2(body.velocity.y, body.velocity.x);
    return v.facingAngle;
  }

  private inCone(v: Fighter, x: number, y: number, range: number, half: number): boolean {
    const d = Math.hypot(x - v.x, y - v.y);
    if (d > range) return false;
    return Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - v.y, x - v.x) - this.lookAngle(v))) < half;
  }

  private shellColor(v: Fighter): number {
    const o = this.ownerOfFighter(v);
    const id = o === 'player' ? this.api.elementId : o === 'npc' ? this.api.npcElementId : '';
    return ELEMENT_MAP[id]?.color ?? 0x8a8a92;
  }

  // ── Damage ─────────────────────────────────────────────────────────────────

  /** Every hit the Harvest's own sim decides. Returns what landed. */
  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, aoe = false, dot = false): number {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return 0;
    const dmg = Math.max(1, Math.round(base));
    t.lastDamageOwner = owner;
    t.lastIncomingDamage = 0;
    t.takeDamage(dmg, { source: this.fighter(owner), sourceX: x, sourceY: y, aoe, dot });
    return Math.max(0, t.lastIncomingDamage);
  }

  /** A hit decided on the victim's sim (the Mimic, the Being's bite): offline it is an ordinary hit. */
  private victimHurt(owner: Owner, t: Fighter, dmg: number, x: number, y: number): void {
    if (!this.alive(t)) return;
    if (this.simulates(owner)) { this.hurt(owner, t, dmg, x, y); return; }
    if (!this.owns(t)) return;
    t.lastIncomingDamage = 0;
    t.takeDamage(Math.round(dmg), { source: this.fighter(owner), sourceX: x, sourceY: y, netApplied: true });
  }

  /** `r` as the owner's splash radius makes it. */
  private splash(owner: Owner, r: number): number { return splashOf(this.fighter(owner), r); }

  /** An explosion (of base radius `r`): paint it, hurt everything in it, tell the field. Returns how many bodies were inside. */
  private blast(owner: Owner, x: number, y: number, r: number, dmg: number, tone: Fx['tone'], loud = 0.5): number {
    this.sfx(owner, r > 60 ? 'explosion-medium' : 'explosion-small', x, 0.9 + Math.random() * 0.2, loud);
    r = this.splash(owner, r);
    this.addFx('blast', owner, x, y, { r, ms: 380, tone });
    const inside = this.inRadius(owner, x, y, r);
    for (const t of inside) this.hurt(owner, t, dmg, x, y, true);
    if (this.simulates(owner)) this.api.notifyAoe(x, y, r, owner, dmg);
    return inside.length;
  }

  // ── The garden ─────────────────────────────────────────────────────────────

  private makePlant(id: number, owner: Owner, kind: SeedKind, x: number, y: number, stage: number): Plant {
    const now = this.now;
    return {
      id, owner, kind, x, y, stage, prog: 0, amalgam: false, hp: PLANT_HP, born: now, seed: Math.random() * 10, until: 0,
      nextAt: 0, lashNext: 0, lashAt: -1e9, lashAng: 0, armedAt: 0, pulseNext: 0, pulseAt: -1e9, healAt: 0, regen: 0,
      aim: -Math.PI / 2, flashAt: -1e9, burst: 0, frozen: false, novaAt: now + FEAST_NOVA_CD, syncAt: 0, seedAt: 0,
    };
  }

  /** Put a seed in the ground (the owner's sim only; the replica hears about it). */
  private plant(owner: Owner, kind: SeedKind, x: number, y: number): Plant | null {
    if (!this.simulates(owner)) return null;
    const p0 = this.clamp(x, y, 18);
    // A seed that lands on one of your own plants feeds it instead.
    const near = this.plants.find((p) => p.owner === owner && !p.amalgam && Math.hypot(p.x - p0.x, p.y - p0.y) < 16);
    if (near) { near.prog += 1500; return null; }
    const mine = this.plants.filter((p) => p.owner === owner && !p.amalgam);
    const same = kind === 'sanguine' ? mine.filter((p) => p.kind === 'sanguine') : [];
    if (same.length >= MAX_SANGUINE) this.removePlant(same[0], false);
    else if (mine.length >= this.maxPlants(owner)) {
      const old = mine.find((p) => p.kind !== 'sanguine') ?? mine[0];
      this.removePlant(old, false);
    }
    const p = this.makePlant(this.nextId++, owner, kind, p0.x, p0.y, 1);
    this.plants.push(p);
    this.sfx(owner, 'burrow', p.x, 1.4, 0.25);
    if (owner === 'player') this.send(`hvx-pl:${p.id}:${kind}:${Math.round(this.mx(p.x))}:${Math.round(p.y)}:1`);
    return p;
  }

  private removePlant(p: Plant, burst: boolean): void {
    const i = this.plants.indexOf(p);
    if (i < 0) return;
    this.plants.splice(i, 1);
    if (burst) this.addFx('blast', p.owner, p.x, p.y - 6, { r: 22, ms: 300, tone: p.kind });
    if (p.owner === 'player' && this.simulates('player')) this.send(`hvx-rm:${p.id}`);
  }

  private setStage(p: Plant, stage: number): void {
    p.stage = stage;
    p.prog = 0;
    p.born = this.now - 250;
    if (p.owner === 'player') this.send(`hvx-st:${p.id}:${stage}`);
  }

  /** Is this plant inside a level-3 Feaster's black aura? */
  private boosted(p: Plant): boolean {
    if (!p.amalgam) return false;
    return this.plants.some((f) => f !== p && f.owner === p.owner && f.amalgam && f.kind === 'sanguine' && f.stage >= 3
      && Math.hypot(f.x - p.x, f.y - p.y) <= FEAST_AURA_R);
  }
  private mult(p: Plant): number { return (this.boosted(p) ? FEAST_AURA_MULT : 1) * graftDamageMult(p); }

  /** Is this plant tied to a level-3 sanguine plant's red thread? */
  private linked(p: Plant): Plant | null {
    if (p.amalgam) return null;
    return this.plants.find((s) => s !== p && s.owner === p.owner && !s.amalgam && s.kind === 'sanguine' && s.stage >= 3
      && Math.hypot(s.x - p.x, s.y - p.y) <= LINK_R) ?? null;
  }

  /** Damage `owner`'s enemies took since last frame (what sanguine seeds grow on). */
  private enemyDamage(owner: Owner): number {
    if (owner === 'npc' && this.api.isInvasion) return 0;
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    let sum = 0;
    for (const f of list) {
      const last = this.lastHp.get(f);
      if (last !== undefined && f.hp < last) sum += last - f.hp;
    }
    return sum;
  }

  private tickPlants(dt: number): void {
    const now = this.now;
    const dmgFor: Record<Owner, number> = { player: this.enemyDamage('player'), npc: this.enemyDamage('npc') };
    if (this.lastHp.size > 300) this.lastHp.clear();
    for (const f of [...this.api.enemies, ...this.api.player.bodies()]) this.lastHp.set(f, f.hp);
    for (const p of [...this.plants]) {
      const sim = this.simulates(p.owner);
      const targets = this.targetsOf(p.owner);
      if (sim && p.hp <= 0) { this.removePlant(p, true); continue; }
      if (p.amalgam) {
        if (sim && now >= p.until) { this.removePlant(p, true); continue; }
        // A replica whose removal never arrives (a Graft gave it a fresh id) still dies of old age.
        if (!sim && now >= p.until + 1500) { this.plants.splice(this.plants.indexOf(p), 1); continue; }
        if (p.kind === 'purple') this.tickGun(p, targets);
        else if (p.kind === 'red') this.tickMortarPlant(p, targets);
        else this.tickFeaster(p, targets, dt);
        continue;
      }
      // Growth.
      if (sim && p.stage < 3) {
        const need = (p.kind === 'sanguine' ? SANG_GROW_MS : GROW_MS)[p.stage];
        let gain = dt * 1000 * (this.linked(p) ? LINK_BOOST : 1) * (this.focus(p.owner, 'overgrowth') ? OVER_GROW : 1);
        if (p.kind === 'sanguine') gain += dmgFor[p.owner] * SANG_MS_PER_DMG;
        p.prog += gain;
        if (p.prog >= need) {
          this.setStage(p, p.stage + 1);
          this.addFx('ring', p.owner, p.x, p.y - 4, { r: 26, ms: 420, tone: p.kind });
          this.sfx(p.owner, 'vine-grow', p.x, 0.8 + p.stage * 0.15, 0.35);
        }
      }
      if (p.kind === 'purple') {
        if (sim && p.stage >= 3 && this.focus(p.owner, 'overgrowth')) this.selfSeed(p);
        if (p.stage >= 2 && now >= p.nextAt) {
          const on = targets.filter((t) => Math.hypot(t.x - p.x, t.y - p.y) <= THORN_R + this.bodyR(t));
          if (on.length) {
            p.nextAt = now + THORN_TICK;
            for (const t of on) this.hurt(p.owner, t, THORN_DMG, p.x, p.y, false, true);
            this.sfx(p.owner, 'thorn', p.x, 1.1, 0.3);
          }
        }
        if (p.stage >= 3 && now >= p.lashNext) {
          const t = this.nearest(targets, p.x, p.y, LASH_R);
          if (t) {
            p.lashNext = now + LASH_CD;
            p.lashAt = now;
            p.lashAng = Math.atan2(t.y - (p.y - 27), t.x - p.x);
            this.hurt(p.owner, t, LASH_DMG, p.x, p.y);
            this.sfx(p.owner, 'whip', p.x, 0.9, 0.4);
          }
        }
      } else if (p.kind === 'red') {
        if (p.stage >= 2 && now >= p.armedAt && targets.some((t) => Math.hypot(t.x - p.x, t.y - p.y) <= MINE_TRIGGER + this.bodyR(t))) {
          p.armedAt = now + this.mineReload(p.owner);
          this.sfx(p.owner, 'trap-snap', p.x, 1, 0.5);
          this.blast(p.owner, p.x, p.y, MINE_R, MINE_DMG, 'orange', 0.6);
          if (this.focus(p.owner, 'bumpercrop')) this.chainMines(p);
        }
        if (p.stage >= 3 && now >= p.pulseNext && targets.some((t) => Math.hypot(t.x - p.x, t.y - p.y) <= this.splash(p.owner, PULSE_R) + this.bodyR(t))) {
          p.pulseNext = now + PULSE_CD;
          p.pulseAt = now;
          this.blast(p.owner, p.x, p.y, PULSE_R, PULSE_DMG, 'red', 0.4);
        }
      } else {
        this.tickSanguine(p, dt);
      }
    }
  }

  /** Overgrowth: a fully grown plant drops a seed of its own beside it, while there is room. */
  private selfSeed(p: Plant): void {
    if (!p.seedAt) { p.seedAt = this.now + OVER_SEED_MS; return; }
    if (this.now < p.seedAt) return;
    p.seedAt = this.now + OVER_SEED_MS;
    if (this.plants.filter((q) => q.owner === p.owner && !q.amalgam).length >= OVER_PLANTS) return;
    const a = Math.random() * TAU, r = 60 + Math.random() * 30;
    this.plant(p.owner, 'purple', p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
  }

  /** Bumper Crop: a mine going off takes its nearest armed neighbours with it. */
  private chainMines(p: Plant): void {
    const d = (q: Plant): number => Math.hypot(q.x - p.x, q.y - p.y);
    const near = this.plants.filter((q) => q !== p && q.owner === p.owner && !q.amalgam && q.kind === 'red' && q.stage >= 2 && this.now >= q.armedAt && d(q) <= FIELD_CHAIN_R
      // One being stood on goes off by itself, at full strength.
      && !this.targetsOf(q.owner).some((t) => Math.hypot(t.x - q.x, t.y - q.y) <= MINE_TRIGGER + this.bodyR(t)));
    for (const q of near.sort((a, b) => d(a) - d(b)).slice(0, FIELD_CHAIN_MAX)) {
      q.armedAt = this.now + this.mineReload(q.owner);
      this.blast(q.owner, q.x, q.y, MINE_R, FIELD_CHAIN_DMG, 'orange', 0.4);
    }
  }

  private tickSanguine(p: Plant, dt: number): void {
    const now = this.now;
    const me = this.fighter(p.owner);
    const s = this.side(p.owner);
    if (this.simulates(p.owner) && s.egg && s.egg.level < 3) {
      s.egg.charge += p.stage * dt;
      if (s.egg.charge >= EGG_CHARGE[s.egg.level + 1]) {
        s.egg.level++;
        this.addFx('ring', p.owner, s.egg.x, s.egg.y - 20, { r: 60, ms: 600, tone: 'sanguine' });
        this.sfx(p.owner, 'heartbeat', s.egg.x, 0.7, 0.8);
        if (p.owner === 'player') this.send(`hvx-el:${s.egg.level}:${Math.round(s.egg.charge)}`);
      }
    }
    if (!this.alive(me) || !this.owns(me)) return;
    const d = Math.hypot(me.x - p.x, me.y - p.y);
    if (p.stage >= 2 && now >= p.healAt && d <= SANG_HEAL_R + this.bodyR(me) && me.hp < me.maxHp) {
      p.healAt = now + SANG_HEAL_CD;
      me.heal(SANG_HEAL);
      this.addFx('ring', p.owner, p.x, p.y - 4, { r: 30, ms: 400, tone: 'sanguine' });
      this.sfx(p.owner, 'potion-drink', p.x, 0.8, 0.45);
    }
    if (p.stage >= 3 && d <= REGEN_R && me.hp < me.maxHp) {
      p.regen += REGEN_PER_S * dt;
      if (p.regen >= 1) { p.regen -= 1; me.heal(1); }
    }
  }

  private tickGun(p: Plant, targets: Fighter[]): void {
    const now = this.now;
    const t = this.nearest(targets, p.x, p.y, GUN_RANGE);
    if (t) p.aim = Math.atan2(t.y - (p.y - 8), t.x - p.x);
    const fire = (off: number, dmg: number, spread: number): void => {
      const a = p.aim + (Math.random() - 0.5) * spread;
      const sx = p.x + Math.cos(p.aim) * 18 - Math.sin(p.aim) * off, sy = p.y - 8 + Math.sin(p.aim) * 18 + Math.cos(p.aim) * off;
      this.bullets.push({ owner: p.owner, x: sx, y: sy, vx: Math.cos(a) * BULLET_SPEED, vy: Math.sin(a) * BULLET_SPEED, dmg: dmg * this.mult(p), until: now + 800 });
      p.flashAt = now;
    };
    if (p.burst > 0) {
      if (now >= p.nextAt) {
        p.burst--;
        p.nextAt = now + (p.burst > 0 ? MINIGUN_GAP : MINIGUN_CD);
        fire(0, MINIGUN_DMG, 0.16);
        this.sfx(p.owner, 'thorn', p.x, 1.5, 0.2);
      }
      return;
    }
    if (!t || now < p.nextAt) return;
    if (p.stage >= 3) { p.burst = MINIGUN_SHOTS; return; }
    p.nextAt = now + GUN_CD;
    if (p.stage === 2) { fire(-3.2, GUN_DMG, 0.05); fire(3.2, GUN_DMG, 0.05); }
    else fire(0, GUN_DMG, 0.04);
    this.sfx(p.owner, 'acid-spray', p.x, 1.3, 0.3);
    this.sfx(p.owner, 'thorn', p.x, 0.9, 0.3);
  }

  private tickMortarPlant(p: Plant, targets: Fighter[]): void {
    const now = this.now;
    if (now < p.nextAt) return;
    const t = this.nearest(targets, p.x, p.y, PLANT_MORTAR_RANGE);
    if (!t) return;
    p.nextAt = now + PLANT_MORTAR_CD;
    p.flashAt = now;
    const body = t.body as Phaser.Physics.Arcade.Body | null;
    const lead = this.clamp(t.x + (body?.velocity.x ?? 0) * 0.55, t.y + (body?.velocity.y ?? 0) * 0.55, 12);
    this.lobs.push({ owner: p.owner, kind: 'shell', x0: p.x, y0: p.y - 26, x1: lead.x, y1: lead.y, born: now, ms: SHELL_FLIGHT, stage: p.stage, mult: this.mult(p), seed: Math.random() * 10, lastK: 0 });
    this.sfx(p.owner, 'mortar-launch', p.x, 1, 0.45);
  }

  private tickFeaster(p: Plant, targets: Fighter[], dt: number): void {
    const now = this.now;
    const t = this.nearest(targets, p.x, p.y);
    if (!t) { p.frozen = false; return; }
    const d = Math.hypot(t.x - p.x, t.y - p.y);
    p.aim = Math.atan2(t.y - p.y, t.x - p.x);
    p.frozen = targets.some((v) => this.inCone(v, p.x, p.y, LOOK_RANGE, LOOK_HALF));
    const reach = FEAST_REACH + this.bodyR(t);
    if (!p.frozen && d > reach * 0.8 && this.simulates(p.owner)) {
      const q = this.clamp(p.x + Math.cos(p.aim) * FEAST_SPEED[p.stage] * dt, p.y + Math.sin(p.aim) * FEAST_SPEED[p.stage] * dt, 16);
      p.x = q.x; p.y = q.y;
      if (p.owner === 'player' && this.online && now >= p.syncAt) {
        p.syncAt = now + 400;
        this.send(`hvx-fp:${p.id}:${Math.round(this.mx(p.x))}:${Math.round(p.y)}`);
      }
    }
    const claw = (dmg: number): void => {
      p.flashAt = now;
      this.addFx('claw', p.owner, t.x, t.y, { ang: p.aim + (Math.random() - 0.5), r: 26, ms: 200, tone: 'sanguine' });
      this.hurt(p.owner, t, dmg * this.mult(p), p.x, p.y);
      this.sfx(p.owner, 'claw', p.x, 1 + Math.random() * 0.3, 0.3);
    };
    if (p.burst > 0) {
      if (now >= p.nextAt) {
        p.burst--;
        p.nextAt = now + (p.burst > 0 ? FEAST_BURST_GAP : FEAST_BURST_CD);
        if (d <= reach + 14) claw(FEAST_BURST_DMG);
      }
    } else if (d <= reach && now >= p.nextAt) {
      if (p.stage >= 2) p.burst = FEAST_BURST;
      else { p.nextAt = now + FEAST_CLAW_CD; claw(FEAST_CLAW_DMG); }
    }
    const novaR = this.splash(p.owner, FEAST_NOVA_R);
    if (p.stage >= 3 && now >= p.novaAt && d <= novaR + this.bodyR(t)) {
      p.novaAt = now + FEAST_NOVA_CD;
      this.addFx('ring', p.owner, p.x, p.y, { r: novaR, ms: 320, tone: 'sanguine' });
      for (let i = 0; i < 6; i++) this.addFx('claw', p.owner, p.x + Math.cos((i / 6) * TAU) * 50, p.y + Math.sin((i / 6) * TAU) * 50, { ang: (i / 6) * TAU + 1.2, r: 34, ms: 260, tone: 'sanguine' });
      for (const v of this.inRadius(p.owner, p.x, p.y, novaR)) this.hurt(p.owner, v, FEAST_NOVA_DMG * this.mult(p), p.x, p.y, true);
      if (this.simulates(p.owner)) this.api.notifyAoe(p.x, p.y, novaR, p.owner, FEAST_NOVA_DMG * graftDamageMult(p));
      this.sfx(p.owner, 'slash', p.x, 0.6, 0.6);
    }
  }

  // ── Things in the air ──────────────────────────────────────────────────────

  private tickLobs(): void {
    const now = this.now;
    for (let i = this.lobs.length - 1; i >= 0; i--) {
      const l = this.lobs[i];
      if (now - l.born < l.ms) {
        // A purple seed hits the first enemy it flies through on its way to the cursor.
        if (l.kind !== 'purple') continue;
        const k = (now - l.born) / l.ms;
        const ax = l.x0 + (l.x1 - l.x0) * l.lastK, ay = l.y0 + (l.y1 - l.y0) * l.lastK;
        const bx = l.x0 + (l.x1 - l.x0) * k, by = l.y0 + (l.y1 - l.y0) * k;
        l.lastK = k;
        const seg = new Phaser.Geom.Line(ax, ay, bx, by);
        const hit = this.targetsOf(l.owner).find((t) => {
          const near = Phaser.Geom.Line.GetNearestPoint(seg, new Phaser.Geom.Point(t.x, t.y));
          const nx = Phaser.Math.Clamp(near.x, Math.min(ax, bx), Math.max(ax, bx)), ny = Phaser.Math.Clamp(near.y, Math.min(ay, by), Math.max(ay, by));
          return Math.hypot(t.x - nx, t.y - ny) <= this.bodyR(t) + SOW_FLY_R;
        });
        if (!hit) continue;
        this.lobs.splice(i, 1);
        this.addFx('blast', l.owner, hit.x, hit.y, { r: SOW_HIT_R, ms: 260, tone: 'purple' });
        this.hurt(l.owner, hit, this.sowDmg(l.owner), l.x0, l.y0);
        this.sfx(l.owner, 'slime-splat', hit.x, 1.2, 0.4);
        continue;
      }
      this.lobs.splice(i, 1);
      const sim = this.simulates(l.owner);
      if (l.kind === 'purple') {
        const hit = this.inRadius(l.owner, l.x1, l.y1, SOW_HIT_R)[0];
        this.addFx('blast', l.owner, l.x1, l.y1, { r: SOW_HIT_R, ms: 260, tone: 'purple' });
        if (hit) { this.hurt(l.owner, hit, this.sowDmg(l.owner), l.x0, l.y0); this.sfx(l.owner, 'slime-splat', l.x1, 1.2, 0.4); }
        else if (sim) this.plant(l.owner, 'purple', l.x1, l.y1);
      } else if (l.kind === 'red') {
        const n = this.blast(l.owner, l.x1, l.y1, MORTAR_R, MORTAR_DMG, 'orange', 0.4);
        if (n === 0 && sim) this.plant(l.owner, 'red', l.x1, l.y1);
      } else if (l.kind === 'shell') {
        const r = SHELL_R[l.stage];
        this.blast(l.owner, l.x1, l.y1, r, SHELL_DMG[l.stage] * l.mult, 'orange', 0.55);
        if (l.stage >= 3) {
          this.saws.push({ owner: l.owner, x: l.x1, y: l.y1, r: this.splash(l.owner, r), until: now + SAW_MS, nextTick: now + 150, mult: l.mult });
          this.sfx(l.owner, 'gear-turn', l.x1, 1.6, 0.4);
        }
      }
    }
  }

  private tickBullets(dt: number): void {
    const now = this.now;
    const b = this.api.bounds;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const s = this.bullets[i];
      s.x += s.vx * dt; s.y += s.vy * dt;
      const hit = this.targetsOf(s.owner).find((t) => Math.hypot(t.x - s.x, t.y - s.y) < this.bodyR(t) + 5);
      if (hit) this.hurt(s.owner, hit, s.dmg, s.x - s.vx * 0.05, s.y - s.vy * 0.05);
      if (hit || now >= s.until || s.x < b.left || s.x > b.right || s.y < b.top || s.y > b.bottom) this.bullets.splice(i, 1);
    }
  }

  private tickSaws(): void {
    const now = this.now;
    this.saws = this.saws.filter((s) => now < s.until);
    for (const s of this.saws) {
      if (now < s.nextTick) continue;
      s.nextTick = now + SAW_TICK;
      for (const t of this.inRadius(s.owner, s.x, s.y, s.r)) this.hurt(s.owner, t, SAW_DMG * s.mult, s.x, s.y, true, true);
    }
  }

  private tickSpores(dt: number): void {
    const now = this.now;
    for (let i = this.spores.length - 1; i >= 0; i--) {
      const s = this.spores[i];
      const age = now - s.born;
      if (age >= SPORE_MS) { this.spores.splice(i, 1); continue; }
      const k = Math.max(0, 1 - age / SPORE_FLY_MS);
      const q = this.clamp(s.x + s.vx * k * dt, s.y + s.vy * k * dt, 10);
      s.x = q.x; s.y = q.y;
      if (!this.simulates(s.owner)) continue;
      const hit = this.targetsOf(s.owner).find((t) => Math.hypot(t.x - s.x, t.y - s.y) < this.bodyR(t) + SPORE_R);
      if (!hit) continue;
      this.spores.splice(i, 1);
      this.pollinate(s.owner, hit);
    }
  }

  private pollinate(owner: Owner, t: Fighter): void {
    const fresh = !this.pollen.has(t);
    this.pollen.set(t, { owner, until: this.now + POLLEN_MS });
    if (fresh) {
      this.sfx(owner, 'spore', t.x, 0.8, 0.5);
      if (t === this.api.player) playHarvestWhisper(0.6, 0);
    }
    if (owner === 'player' && t === this.api.npc) this.send('hvx-pol:1');
  }

  private clearPollen(t: Fighter): void {
    const p = this.pollen.get(t);
    if (!p) return;
    this.pollen.delete(t);
    if (p.owner === 'player' && t === this.api.npc) this.send('hvx-pol:0');
  }

  private dropSanguine(owner: Owner, x: number, y: number): void {
    this.addFx('blast', owner, x, y, { r: 24, ms: 320, tone: 'sanguine' });
    this.sfx(owner, 'status-bleed', x, 0.8, 0.5);
    this.plant(owner, 'sanguine', x, y);
  }

  // ── Click: Sow Corruption ──────────────────────────────────────────────────

  clickReady(owner: Owner): boolean { return this.ready(owner, 'sow'); }

  doClick(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    if (this.simulates(owner) && !this.clickReady(owner)) return;
    this.spend(owner, 'sow', SOW_CD);
    const d = Math.hypot(tx - f.x, ty - f.y);
    const k = d > SOW_RANGE ? SOW_RANGE / d : 1;
    const p = this.clamp(f.x + (tx - f.x) * k, f.y + (ty - f.y) * k, 14);
    this.lobs.push({ owner, kind: 'purple', x0: f.x, y0: f.y - 6, x1: p.x, y1: p.y, born: this.now, ms: SOW_FLIGHT, stage: 1, mult: 1, seed: Math.random() * 10, lastK: 0 });
    this.gesture(owner, 'punch', Math.atan2(p.y - f.y, p.x - f.x));
    this.sfx(owner, 'whoosh', f.x, 1.3, 0.3);
  }

  // ── E: Seed Mortar ─────────────────────────────────────────────────────────

  eReady(owner: Owner): boolean { return this.ready(owner, 'mortar'); }

  doE(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    if (this.simulates(owner) && !this.eReady(owner)) return;
    this.spend(owner, 'mortar', MORTAR_CD);
    const s = this.side(owner);
    const d = Math.hypot(tx - f.x, ty - f.y);
    const k = d > MORTAR_RANGE ? MORTAR_RANGE / d : 1;
    const cx = f.x + (tx - f.x) * k, cy = f.y + (ty - f.y) * k;
    // The scatter is seeded off the aim, so both machines online throw the same barrage (mirrored).
    const seed = Math.round(cy) * 0.37 + Math.round(d) * 0.11;
    const flip = this.online && owner === 'npc' ? -1 : 1;
    const seeds = this.mortarSeeds(owner);
    for (let i = 0; i < seeds; i++) {
      const a = hrnd(seed, i) * TAU, r = Math.sqrt(hrnd(seed, i + 20)) * MORTAR_SCATTER;
      s.volley.push({ at: this.now + 220 + i * 95, tx: cx + Math.cos(a) * r * flip, ty: cy + Math.sin(a) * r, i });
    }
    s.leanUntil = this.now + 220 + seeds * 95 + 160;
    this.sfx(owner, 'roar', f.x, 0.6, 0.45);
    playHarvestGroan(owner === 'player' ? 0.35 : 0.25, this.pan(f.x), 0.7);
    const av = this.avatar(owner);
    if (av) av.flare = 1;
  }

  private tickVolleys(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const av = this.avatar(owner);
      if (av) av.leanTo = now < s.leanUntil ? 1 : 0;
      if (!s.volley.length) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { s.volley = []; continue; }
      while (s.volley.length && now >= s.volley[0].at) {
        const v = s.volley.shift()!;
        const p = this.clamp(v.tx, v.ty, 14);
        this.lobs.push({ owner, kind: 'red', x0: f.x, y0: f.y - 4, x1: p.x, y1: p.y, born: now, ms: MORTAR_FLIGHT + v.i * 25, stage: 1, mult: 1, seed: v.i + 1, lastK: 0 });
        this.sfx(owner, 'mortar-launch', f.x, 1.3 + v.i * 0.06, 0.4);
      }
    }
  }

  // ── R: Ritual ──────────────────────────────────────────────────────────────

  rReady(owner: Owner): boolean { return this.ready(owner, 'ritual'); }

  doR(owner: Owner, _tx: number, _ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const sim = this.simulates(owner);
    if (sim && !this.rReady(owner)) return;
    this.spend(owner, 'ritual', RITUAL_CD);
    this.gesture(owner, 'slam');
    const ritualR = this.splash(owner, RITUAL_R);
    this.addFx('ritual', owner, f.x, f.y + 12, { r: ritualR, ms: 1100 });
    this.sfx(owner, 'stab', f.x, 0.7, 0.7);
    this.sfx(owner, 'curse-cast', f.x, 0.7, 0.6);
    playHarvestCrack(owner === 'player' ? 0.5 : 0.35, this.pan(f.x));
    this.api.scene.cameras.main.shake(160, 0.005);
    if (!sim) return;
    const s = this.side(owner);
    // Plants in the ring mutate and stop growing.
    const turned = this.plants.filter((p) => p.owner === owner && !p.amalgam && Math.hypot(p.x - f.x, p.y - f.y) <= ritualR);
    const until = this.now + AMALGAM_MS;
    for (const p of turned) this.amalgamate(p, until);
    if (turned.length && owner === 'player') this.send(`hvx-am:${AMALGAM_MS}:${turned.map((p) => p.id).join(',')}`);
    // The Egg hatches.
    if (s.egg && !s.being && Math.hypot(s.egg.x - f.x, s.egg.y - f.y) <= ritualR + 30) {
      const level = s.egg.level;
      this.hatch(owner, level, BEING_MS[level]);
      if (owner === 'player') this.send(`hvx-be:${level}:${BEING_MS[level]}`);
    }
    // A pollinated enemy in the ring is cracked open.
    for (const t of this.inRadius(owner, f.x, f.y, ritualR)) {
      const pol = this.pollen.get(t);
      if (!pol || pol.owner !== owner) continue;
      this.clearPollen(t);
      if (!this.duelist(t)) {
        this.addFx('blast', owner, t.x, t.y, { r: 30, ms: 320, tone: 'sanguine' });
        this.hurt(owner, t, RITUAL_HUSK_DMG, f.x, f.y);
        continue;
      }
      if (this.torments.has(t)) continue;
      this.startTorment(owner, t, this.owns(t));
      if (!this.owns(t) && owner === 'player') this.send('hvx-mim');
    }
  }

  private amalgamate(p: Plant, until: number): void {
    p.amalgam = true;
    p.until = until;
    p.hp = AMALGAM_HP;
    p.born = this.now;
    p.nextAt = this.now + 500 + Math.random() * 400;
    p.burst = 0;
    this.addFx('blast', p.owner, p.x, p.y - 6, { r: 28, ms: 380, tone: p.kind });
    this.sfx(p.owner, 'mutate', p.x, 0.8 + Math.random() * 0.3, 0.4);
  }

  // ── The Mimic ──────────────────────────────────────────────────────────────

  private startTorment(owner: Owner, v: Fighter, sim: boolean): void {
    const now = this.now;
    this.torments.set(v, {
      owner, victim: v, start: now, until: now + CRACK_MS + this.tormentMs(owner), sim, mimic: null,
      litOwner: false, sentLit: false,
    });
    playHarvestCrack(v === this.api.player ? 1 : 0.6, this.pan(v.x));
    this.sfx(owner, 'bone', v.x, 0.6, 0.7);
    if (v === this.api.player) {
      playHarvestDrone((CRACK_MS + this.tormentMs(owner)) / 1000, 0.4);
      Sfx.play('fear-breath', { volume: 0.7 });
    }
  }

  private edgePoint(ang: number): Pt {
    const b = this.api.bounds;
    const r = Math.hypot(b.width, b.height) * 0.5 + 60;
    return { x: b.centerX + Math.cos(ang) * r, y: b.centerY + Math.sin(ang) * r };
  }

  private endTorment(v: Fighter): void {
    const tm = this.torments.get(v);
    if (!tm) return;
    this.torments.delete(v);
    if (tm.sim && tm.sentLit && !this.simulates(tm.owner)) this.send('hvx-lt:0');
    if (this.simulates(tm.owner)) this.side(tm.owner).litBoost = false;
  }

  private tickTorments(dt: number): void {
    const now = this.now;
    for (const [v, tm] of [...this.torments]) {
      if (!this.alive(v) || now >= tm.until) { this.endTorment(v); continue; }
      if (!tm.sim) continue;
      const me = this.fighter(tm.owner);
      const cracking = now - tm.start < CRACK_MS;
      if (cracking) {
        // Rooted to the spot while the hands climb out.
        if (v !== this.api.player) (v.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
        continue;
      }
      if (!tm.mimic) {
        // It climbs out and makes for the dark.
        const a = Math.atan2(v.y - this.api.bounds.centerY, v.x - this.api.bounds.centerX);
        const e = this.edgePoint(a);
        tm.mimic = { x: v.x, y: v.y, state: 'out', nextRush: 0, tx: e.x, ty: e.y, repel: false, held: false, anim: 0 };
        if (v !== this.api.player) (v.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
        playHarvestGroan(v === this.api.player ? 0.7 : 0.4, this.pan(v.x), 0.9);
      }
      const m = tm.mimic;
      // The flashlight on the Harvest itself only makes it faster.
      const lit = this.alive(me) && this.lit(v, me.x, me.y);
      tm.litOwner = lit;
      if (this.simulates(tm.owner)) this.side(tm.owner).litBoost = lit;
      else if (lit !== tm.sentLit) { tm.sentLit = lit; this.send(`hvx-lt:${lit ? 1 : 0}`); }
      const step = (speed: number): boolean => {
        const d = Math.hypot(m.tx - m.x, m.ty - m.y);
        m.anim += dt;
        if (d <= speed * dt) { m.x = m.tx; m.y = m.ty; return true; }
        m.x += ((m.tx - m.x) / d) * speed * dt;
        m.y += ((m.ty - m.y) / d) * speed * dt;
        return false;
      };
      if (m.state === 'out' || m.state === 'back') {
        if (step(MIMIC_BACK_SPEED)) {
          m.state = 'lurk';
          m.nextRush = now + MIMIC_GAP_MIN + Math.random() * (MIMIC_GAP_MAX - MIMIC_GAP_MIN);
        }
      } else if (m.state === 'lurk') {
        if (now >= m.nextRush && tm.until - now > 1500) {
          // From somewhere they are not looking.
          const a = this.lookAngle(v) + Math.PI + (Math.random() - 0.5) * 2.4;
          const e = this.edgePoint(a);
          m.x = e.x; m.y = e.y;
          m.state = 'rush';
          m.repel = v !== this.api.player && Math.random() < 0.2 + this.api.npcLevel * 0.15;
          playHarvestGroan(v === this.api.player ? 0.8 : 0.4, this.pan(m.x), 1.2);
        }
      } else {
        m.tx = v.x; m.ty = v.y;
        const d = Math.hypot(v.x - m.x, v.y - m.y);
        // A human's flashlight only stops it: it stands in the beam, and comes on again when the beam moves off.
        const wasHeld = m.held;
        m.held = v === this.api.player && this.lit(v, m.x, m.y) && d >= 22 + this.bodyR(v);
        if (m.held) {
          if (!wasHeld) this.sfx(tm.owner, 'hush', m.x, 1.4, 0.5);
          continue;
        }
        if (wasHeld) playHarvestGroan(0.6, this.pan(m.x), 0.7);
        // A bot turns it back instead (it cannot hold a beam on it).
        const caught = v !== this.api.player && m.repel && d < 140;
        if (caught) {
          const e = this.edgePoint(Math.atan2(m.y - v.y, m.x - v.x));
          m.tx = e.x; m.ty = e.y;
          m.state = 'back';
          this.addFx('ring', tm.owner, m.x, m.y, { r: 30, ms: 300, tone: 'sanguine' });
          this.sfx(tm.owner, 'hush', m.x, 1.4, 0.6);
        } else if (d < 22 + this.bodyR(v)) {
          this.victimHurt(tm.owner, v, this.focus(tm.owner, 'skinwalker') ? SKIN_MIMIC_DMG : MIMIC_DMG, m.x, m.y);
          this.addFx('claw', tm.owner, v.x, v.y, { ang: Math.random() * TAU, r: 40, ms: 260, tone: 'sanguine' });
          if (v === this.api.player) this.jumpscare('mimic', this.shellColor(v));
          else this.sfx(tm.owner, 'fear-scream', v.x, 0.9, 0.5);
          const e = this.edgePoint(Math.atan2(m.y - v.y, m.x - v.x) + (Math.random() - 0.5));
          m.tx = e.x; m.ty = e.y;
          m.state = 'back';
        } else step(MIMIC_SPEED);
      }
    }
  }

  private lit(v: Fighter, x: number, y: number): boolean {
    if (Math.hypot(x - v.x, y - v.y) < 44) return true;
    return this.inCone(v, x, y, LIGHT_RANGE, LIGHT_HALF);
  }

  private jumpscare(kind: 'knife' | 'mimic', shell = 0x888888): void {
    this.scareAt = this.now;
    this.scareKind = kind;
    this.scareShell = shell;
    playHarvestStinger(1, 0);
    Sfx.play('fear-jumpscare', { volume: 0.8, force: true });
    this.api.scene.cameras.main.shake(520, 0.025);
  }

  // ── F: Harvest ─────────────────────────────────────────────────────────────

  fReady(owner: Owner): boolean { return this.ready(owner, 'reap'); }

  doF(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    if (this.simulates(owner) && !this.fReady(owner)) return;
    this.spend(owner, 'reap', REAP_CD);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const sp = REAP_DIST / (REAP_MS / 1000);
    this.side(owner).dash = { until: this.now + REAP_MS, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, ang, hit: new Set(), cut: new Set() };
    this.gesture(owner, 'dash', ang);
    this.addFx('slash', owner, f.x, f.y, { ang, r: REAP_DIST, ms: 320 });
    this.sfx(owner, 'dash', f.x, 1.2, 0.5);
    this.sfx(owner, 'slash', f.x, 1.2, 0.5);
  }

  private tickDashes(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const d = s.dash;
      if (!d) continue;
      const f = this.fighter(owner);
      const body = f?.body as Phaser.Physics.Arcade.Body | null;
      if (!this.alive(f) || now >= d.until) {
        s.dash = null;
        if (owner === 'npc' && this.owns(f)) body?.setVelocity(0, 0);
        continue;
      }
      if (owner === 'npc' && this.owns(f)) body?.setVelocity(d.vx, d.vy);
      // Enemies in the knife's path: cut, scared, and bled if they carry pollen.
      for (const t of this.targetsOf(owner)) {
        if (d.hit.has(t) || Math.hypot(t.x - f.x, t.y - f.y) > REAP_R + this.bodyR(t)) continue;
        d.hit.add(t);
        this.hurt(owner, t, this.focus(owner, 'bumpercrop') ? FIELD_REAP_DMG : REAP_DMG, f.x, f.y);
        this.addFx('claw', owner, t.x, t.y, { ang: d.ang + 1.2, r: 34, ms: 240, tone: 'sanguine' });
        this.sfx(owner, 'stab', t.x, 1, 0.6);
        const av = this.avatar(owner);
        if (av) av.bloody = 1;
        if (this.simulates(owner)) {
          const pol = this.pollen.get(t);
          if (pol && pol.owner === owner) this.dropSanguine(owner, t.x, t.y);
          else if (this.focus(owner, 'skinwalker')) this.pollinate(owner, t);
          if (this.duelist(t)) {
            if (this.owns(t)) this.applyFear(owner, t, f.x, f.y);
            else if (owner === 'player') this.send(`hvx-fear:${Math.round(this.mx(f.x))}:${Math.round(f.y)}`);
          }
        }
      }
      if (!this.simulates(owner)) continue;
      // Plants in the path are harvested: cut back to a shoot, their pollen thrown ahead.
      for (const p of this.plants) {
        if (p.owner !== owner || p.amalgam || p.kind === 'sanguine' || d.cut.has(p.id)) continue;
        if (Math.hypot(p.x - f.x, p.y - f.y) > REAP_R + 8) continue;
        d.cut.add(p.id);
        const n = 2 + p.stage;
        for (let i = 0; i < n; i++) {
          const a = d.ang + (n > 1 ? (i / (n - 1) - 0.5) : 0) * 1.1 + (Math.random() - 0.5) * 0.15;
          const sp = SPORE_SPEED * (0.75 + Math.random() * 0.5);
          this.spores.push({ owner, x: p.x, y: p.y - 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, born: now, seed: Math.random() * 10 });
        }
        this.addFx('blast', owner, p.x, p.y - 6, { r: 24, ms: 300, tone: p.kind });
        this.sfx(owner, 'petal-burst', p.x, 0.8, 0.5);
        if (owner === 'player') this.send(`hvx-sp:${Math.round(this.mx(p.x))}:${Math.round(p.y)}:${Math.round(d.ang * 100)}:${n}`);
        if (p.stage > 1) this.setStage(p, 1);
        else p.prog = 0;
      }
    }
  }

  private applyFear(owner: Owner, t: Fighter, x: number, y: number): void {
    if (!this.owns(t)) return;
    if (!t.unstoppable) this.flees.set(t, { owner, fx: x, fy: y, until: this.now + FEAR_MS });
    if (t === this.api.player) this.jumpscare('knife');
    else { playHarvestStinger(0.3, this.pan(t.x)); }
  }

  private tickFlees(): void {
    const now = this.now;
    for (const [t, fl] of [...this.flees]) {
      if (!this.alive(t) || now >= fl.until) {
        this.flees.delete(t);
        if (this.alive(t) && t !== this.api.player) (t.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
        continue;
      }
      if (t === this.api.player) continue;
      // Walk away from where the Harvest is now, not where the cut landed.
      const src = this.fighter(fl.owner);
      const sx = this.alive(src) ? src.x : fl.fx, sy = this.alive(src) ? src.y : fl.fy;
      const d = Math.max(1, Math.hypot(t.x - sx, t.y - sy));
      const sp = 200 * this.api.speedMultOf(t);
      (t.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(((t.x - sx) / d) * sp, ((t.y - sy) / d) * sp);
    }
  }

  // ── Q: Egg of Fate ─────────────────────────────────────────────────────────

  private eggSpot(owner: Owner): Pt {
    const b = this.api.bounds;
    const off = this.isHarvest(this.other(owner)) ? (owner === 'player' ? -60 : 60) : 0;
    return { x: b.centerX + off, y: b.centerY + 10 };
  }

  qReady(owner: Owner): boolean { const s = this.side(owner); return !s.egg && !s.being; }

  doQ(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    if (s.egg || s.being) return;
    const p = this.eggSpot(owner);
    s.egg = { x: p.x, y: p.y, level: 1, charge: 0, born: this.now };
    this.gesture(owner, 'raise');
    this.addFx('ring', owner, p.x, p.y, { r: 90, ms: 700, tone: 'sanguine' });
    this.sfx(owner, 'stone-slam', p.x, 0.6, 0.8);
    playHarvestMusicBox(owner === 'player' ? 0.45 : 0.3);
    this.api.scene.cameras.main.shake(260, 0.008);
  }

  private hatch(owner: Owner, level: number, ms: number): void {
    const s = this.side(owner);
    const p = s.egg ?? this.eggSpot(owner);
    const now = this.now;
    s.egg = null;
    s.being = { x: p.x, y: p.y, level, start: now, until: now + ms, nextGrab: now + 1800, nextSlash: now + 1000, slashAt: -1e9, slashAng: 0 };
    this.addFx('blast', owner, p.x, p.y - 26, { r: 80, ms: 600, tone: 'sanguine' });
    playHarvestCrack(0.9, this.pan(p.x));
    playHarvestDrone(ms / 1000, 0.3);
    playHarvestGroan(0.7, this.pan(p.x), 1.6);
    this.api.scene.cameras.main.shake(400, 0.012);
  }

  private tickBeings(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const be = s.being;
      if (!be) continue;
      if (now >= be.until) {
        s.being = null;
        this.addFx('ring', owner, be.x, be.y, { r: BEING_R, ms: 500, tone: 'sanguine' });
        for (const [v, g] of [...this.grabs]) if (g.owner === owner && !g.sim) this.grabs.delete(v);
        continue;
      }
      const targets = this.targetsOf(owner);
      if (now >= be.nextSlash) {
        const t = this.nearest(targets.filter((x) => !this.grabs.has(x)), be.x, be.y, BEING_SLASH_R);
        if (t) {
          be.nextSlash = now + BEING_SLASH_CD;
          be.slashAt = now;
          be.slashAng = Math.atan2(t.y - be.y, t.x - be.x);
          this.hurt(owner, t, BEING_SLASH_DMG, be.x, be.y);
          this.addFx('claw', owner, t.x, t.y, { ang: be.slashAng + 1.3, r: 44, ms: 260, tone: 'sanguine' });
          this.sfx(owner, 'claw', t.x, 0.6, 0.6);
        }
      }
      if (!this.simulates(owner) || now < be.nextGrab || be.until - now < GRAB_MS) continue;
      const t = this.nearest(targets.filter((x) => !this.grabs.has(x)), be.x, be.y, BEING_GRAB_RANGE);
      if (!t) continue;
      be.nextGrab = now + BEING_GRAB_CD;
      this.sfx(owner, 'tentacle', t.x, 0.6, 0.7);
      if (!this.duelist(t)) {
        // A husk has no hands to fight with: it is simply bitten.
        this.hurt(owner, t, HUSK_BITE_DMG, be.x, be.y);
        this.dropSanguine(owner, t.x, t.y);
        continue;
      }
      const sim = this.owns(t);
      this.grabs.set(t, { owner, victim: t, x: be.x, y: be.y, start: now, until: now + GRAB_MS, have: 0, nextBot: now + 300, sim });
      if (!sim && owner === 'player') this.send('hvx-grab');
    }
  }

  private tickGrabs(): void {
    const now = this.now;
    for (const [v, g] of [...this.grabs]) {
      if (!this.alive(v)) { this.grabs.delete(v); continue; }
      if (!g.sim) {
        if (now > g.until + 1500) this.grabs.delete(v);
        continue;
      }
      if (v !== this.api.player) {
        const d = Math.hypot(g.x - v.x, g.y - v.y);
        const body = v.body as Phaser.Physics.Arcade.Body | null;
        if (d > 40) body?.setVelocity(((g.x - v.x) / d) * GRAB_PULL, ((g.y - v.y) / d) * GRAB_PULL);
        else body?.setVelocity(0, 0);
        if (now >= g.nextBot) {
          const rate = 1.6 + this.api.npcLevel * 0.65;
          g.nextBot = now + (1000 / rate) * (0.8 + Math.random() * 0.4);
          g.have++;
        }
      } else if (this.spaceKey && Phaser.Input.Keyboard.JustDown(this.spaceKey)) {
        g.have++;
        Sfx.play('ui-click', { volume: 0.3, rate: 0.8 + g.have * 0.05 });
      }
      if (g.have >= GRAB_PRESSES) {
        this.grabs.delete(v);
        this.addFx('ring', g.owner, v.x, v.y, { r: 30, ms: 300, tone: 'sanguine' });
        this.sfx(g.owner, 'snap-back', v.x, 1, 0.6);
        if (!this.simulates(g.owner)) this.send('hvx-esc');
        continue;
      }
      if (now >= g.until) {
        this.grabs.delete(v);
        this.victimHurt(g.owner, v, BITE_DMG, g.x, g.y);
        this.addFx('blast', g.owner, v.x, v.y, { r: 36, ms: 360, tone: 'sanguine' });
        this.sfx(g.owner, 'bone', v.x, 0.7, 0.8);
        playHarvestCrack(v === this.api.player ? 0.9 : 0.5, this.pan(v.x));
        if (v === this.api.player) this.api.scene.cameras.main.shake(300, 0.018);
        if (this.simulates(g.owner)) this.dropSanguine(g.owner, v.x, v.y);
        else this.send(`hvx-bite:${Math.round(this.mx(v.x))}:${Math.round(v.y)}`);
      }
    }
  }

  // ── Fog and the things in it (the local player's screen) ───────────────────

  private tickFog(dt: number): void {
    const now = this.now;
    const me = this.api.player;
    for (const [t, p] of [...this.pollen]) if (!this.alive(t) || now >= p.until) this.pollen.delete(t);
    const fogged = this.alive(me) && (this.pollen.has(me) || this.torments.has(me));
    this.fogK += ((fogged ? 1 : 0) - this.fogK) * Math.min(1, dt * 1.6);
    this.scares = this.scares.filter((s) => now - s.born < s.ms);
    if (!fogged) { this.nextScare = now + 1800; return; }
    if (now >= this.nextHeart) {
      this.nextHeart = now + 1300;
      Sfx.play('heartbeat', { volume: 0.35, rate: 0.85 });
    }
    if (now < this.nextScare) return;
    this.nextScare = now + 2200 + Math.random() * 2800;
    const roll = Math.random();
    if (roll < 0.45) {
      this.scares.push({ kind: 'hand', a: Math.floor(Math.random() * 4), b: 0.15 + Math.random() * 0.7, born: now, ms: 1500 });
      playHarvestGroan(0.3, (Math.random() - 0.5) * 1.4, 0.8);
    } else if (roll < 0.8) {
      this.scares.push({ kind: 'eyes', a: Math.random(), b: Math.random(), born: now, ms: 1900 });
      playHarvestWhisper(0.55, (Math.random() - 0.5) * 1.6);
    } else {
      this.scares.push({ kind: 'watcher', a: Math.random() < 0.5 ? 0.06 + Math.random() * 0.08 : 0.86 + Math.random() * 0.08, b: 0.55 + Math.random() * 0.4, born: now, ms: 2600 });
      playHarvestWhisper(0.7, (Math.random() - 0.5) * 1.6);
      Sfx.play('fear-breath', { volume: 0.4 });
    }
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    this.sides = { player: makeSide(), npc: makeSide() };
    this.plants = [];
    this.lobs = [];
    this.bullets = [];
    this.spores = [];
    this.saws = [];
    this.fx = [];
    this.flees.clear();
    this.pollen.clear();
    this.grabs.clear();
    this.torments.clear();
    this.lastHp.clear();
    this.scares = [];
    this.nextId = 1;
    this.scareAt = -1e9;
    this.fogK = 0;
    this.nextScare = 0;
    this.nextHeart = 0;
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.floorGfx, this.groundGfx, this.airGfx, this.darkGfx, this.fogGfx, this.scareGfx]) g?.destroy();
    this.floorGfx = this.groundGfx = this.airGfx = this.darkGfx = this.fogGfx = this.scareGfx = null;
    this.mashText?.destroy();
    this.mashText = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.floorGfx) this.floorGfx = scene.add.graphics().setDepth(2.6);
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.4);
    if (!this.darkGfx) this.darkGfx = scene.add.graphics().setDepth(15);
    if (!this.fogGfx) this.fogGfx = scene.add.graphics().setDepth(16).setScrollFactor(0);
    if (!this.scareGfx) this.scareGfx = scene.add.graphics().setDepth(5000).setScrollFactor(0);
    if (!this.spaceKey) this.spaceKey = scene.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE, false) ?? null;
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new HarvestAvatar(this.api.scene, (c) => this.api.color(owner, c));
  }

  private ensureAvatars(): void {
    if (this.isHarvest('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isHarvest('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isHarvest('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isHarvest('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  /** While the local player is being tormented, the Harvest across from them is drawn as the demon instead. */
  private demonFor(owner: Owner): boolean {
    if (owner !== 'npc') return false;
    const tm = this.torments.get(this.api.player);
    return !!tm && tm.owner === 'npc' && this.now - tm.start >= CRACK_MS;
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
      if (!av) continue;
      const f = this.fighter(owner);
      const d = this.side(owner).dash;
      av.setFacing(d ? d.ang : this.aimAngle(owner));
      av.setMastered(false);
      const show = this.alive(f) && !this.demonFor(owner);
      av.update(delta, f?.x ?? 0, f?.y ?? 0, show ? (f.forceInvisible ? 0 : f.alpha) : 0);
    }
  }

  private idle(): boolean {
    if (BOTH.some((o) => this.isHarvest(o))) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return !(this.plants.length || this.lobs.length || this.bullets.length || this.spores.length || this.saws.length || this.fx.length
      || this.flees.size || this.pollen.size || this.grabs.size || this.torments.size || this.scares.length || this.fogK > 0.01
      || BOTH.some((o) => this.side(o).egg || this.side(o).being || this.side(o).volley.length));
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      this.lastHp.clear();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();
    this.tickVolleys();
    this.tickLobs();
    this.tickPlants(dt);
    this.tickBullets(dt);
    this.tickSaws();
    this.tickSpores(dt);
    this.tickDashes();
    this.tickFlees();
    this.tickTorments(dt);
    this.tickBeings();
    this.tickGrabs();
    this.tickFog(dt);
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.draw();
    this.updateAvatars(delta);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const fg = this.floorGfx!, gg = this.groundGfx!, ag = this.airGfx!, dg = this.darkGfx!, sc = this.scareGfx!;
    fg.clear(); gg.clear(); ag.clear(); dg.clear(); sc.clear(); this.fogGfx!.clear();
    const now = this.now;
    const t = this.t;

    // Floor: ritual rings, saws' scorch, landing marks, blood threads.
    for (const e of this.fx) {
      if (e.kind === 'ritual') drawRitual(fg, e.x, e.y, e.r, (now - e.born) / e.ms, t, this.col(e.owner));
    }
    for (const l of this.lobs) {
      const k = (now - l.born) / l.ms;
      if (l.kind === 'shell') drawLandingMark(fg, l.x1, l.y1, this.splash(l.owner, SHELL_R[l.stage]), k, this.col(l.owner));
      else if (l.kind === 'red') drawLandingMark(fg, l.x1, l.y1, this.splash(l.owner, MORTAR_R), k, this.col(l.owner));
    }
    for (const p of this.plants) {
      if (p.amalgam || p.kind !== 'sanguine') continue;
      const col = this.col(p.owner);
      const s = this.side(p.owner);
      if (s.egg) drawBloodThread(fg, p.x, p.y - 6, s.egg.x, s.egg.y - 26, t, 0.8, col);
      if (p.stage < 3) continue;
      for (const q of this.plants) {
        if (q !== p && this.linked(q) === p) drawBloodThread(fg, p.x, p.y - 20, q.x, q.y - 6, t, 0.9, col);
      }
      const me = this.fighter(p.owner);
      if (this.alive(me) && Math.hypot(me.x - p.x, me.y - p.y) <= REGEN_R) drawBloodThread(fg, p.x, p.y - 20, me.x, me.y, t, 1, col);
    }

    // The Being's pool sits under everything that stands in it.
    for (const owner of BOTH) {
      const be = this.side(owner).being;
      if (!be) continue;
      const k = Math.min(1, (now - be.start) / 700) * Math.min(1, (be.until - now) / 500);
      const tgt = this.nearest(this.targetsOf(owner), be.x, be.y);
      drawBeingPool(fg, be.x, be.y, BEING_R, k, t, Math.min(1, k * 1.5));
      drawBeing(ag, be.x, be.y, k, tgt ? Math.atan2(tgt.y - be.y, tgt.x - be.x) : 0, t, Math.min(1, k * 1.5));
      // The slashing arm.
      const sk = (now - be.slashAt) / 320;
      if (sk >= 0 && sk < 1) {
        const a = be.slashAng + (sk - 0.5) * 1.6;
        const reach = BEING_SLASH_R * Math.sin(sk * Math.PI);
        drawShadowArm(ag, be.x, be.y - 62, be.x + Math.cos(a) * reach, be.y + Math.sin(a) * reach, t, 0.1, 1, 8);
      }
      // Remaining time, as a ring of teeth closing round the pool.
      const left = (be.until - now) / BEING_MS[be.level];
      fg.lineStyle(2, HV.blood, 0.7);
      fg.beginPath();
      fg.arc(be.x, be.y, BEING_R * 1.25, -Math.PI / 2, -Math.PI / 2 + TAU * Phaser.Math.Clamp(left, 0, 1));
      fg.strokePath();
    }

    // Plants, back to front.
    const sorted = [...this.plants].sort((a, b) => a.y - b.y);
    for (const p of sorted) {
      const col = this.col(p.owner);
      const grow = (now - p.born) / 320;
      if (!p.amalgam) {
        if (p.kind === 'purple') drawPurplePlant(gg, p.x, p.y, p.stage, grow, t, p.seed, col, (now - p.lashAt) / 300, p.lashAng);
        else if (p.kind === 'red') {
          const armed = p.stage >= 2 ? Phaser.Math.Clamp(1 - (p.armedAt - now) / this.mineReload(p.owner), 0, 1) : 1;
          drawRedPlant(gg, p.x, p.y, p.stage, grow, t, p.seed, col, armed, Math.max(0, 1 - (now - p.pulseAt) / 400));
        } else drawSanguinePlant(gg, p.x, p.y, p.stage, grow, t, p.seed, col, Phaser.Math.Clamp(1 - (p.healAt - now) / SANG_HEAL_CD, 0, 1));
        // Growth pip: how close the next stage is.
        if (p.stage < 3) {
          const need = (p.kind === 'sanguine' ? SANG_GROW_MS : GROW_MS)[p.stage];
          gg.fillStyle(0x000000, 0.5);
          gg.fillRect(p.x - 9, p.y + 7, 18, 2.5);
          gg.fillStyle(col(p.kind === 'purple' ? HV.purpleLit : p.kind === 'red' ? HV.redLit : HV.bloodLit), 0.9);
          gg.fillRect(p.x - 9, p.y + 7, 18 * Phaser.Math.Clamp(p.prog / need, 0, 1), 2.5);
        }
        continue;
      }
      const flash = Math.max(0, 1 - (now - p.flashAt) / 180);
      const boost = this.boosted(p) ? 1 : 0;
      if (p.kind === 'purple') drawSpitterPlant(gg, p.x, p.y, p.stage, p.aim, flash, t, p.seed, col, boost);
      else if (p.kind === 'red') drawMortarPlant(gg, p.x, p.y, p.stage, flash, t, p.seed, col, boost);
      else drawFeaster(ag, p.x, p.y - 8, p.stage, p.aim, t, p.seed, p.frozen, flash, 1, col);
      // What is left of its life.
      const left = Phaser.Math.Clamp((p.until - now) / AMALGAM_MS, 0, 1);
      gg.fillStyle(0x000000, 0.5);
      gg.fillRect(p.x - 10, p.y + 9, 20, 2.5);
      gg.fillStyle(0xe8e0d0, 0.8);
      gg.fillRect(p.x - 10, p.y + 9, 20 * left, 2.5);
    }

    // Eggs.
    for (const owner of BOTH) {
      const egg = this.side(owner).egg;
      if (!egg) continue;
      const lo = EGG_CHARGE[egg.level], hi = EGG_CHARGE[Math.min(3, egg.level + 1)];
      drawEgg(gg, egg.x, egg.y, egg.level, hi > lo ? (egg.charge - lo) / (hi - lo) : 1, (now - egg.born) / 500, t, this.col(owner));
    }

    // Saws.
    for (const s of this.saws) {
      const a = Math.min(1, (s.until - now) / 300);
      for (let i = 0; i < 3; i++) {
        const an = t * 2.4 + (i / 3) * TAU;
        drawSaw(ag, s.x + Math.cos(an) * s.r * 0.55, s.y + Math.sin(an) * s.r * 0.55 * 0.62, 13, t + i, a, this.col(s.owner));
      }
    }

    // Seeds and shells in flight.
    for (const l of this.lobs) {
      const k = Phaser.Math.Clamp((now - l.born) / l.ms, 0, 1);
      const col = this.col(l.owner);
      if (l.kind === 'shell') {
        // Up out of sight, then straight down onto the mark.
        if (k < 0.4) drawShell(ag, l.x0, l.y0 - (k / 0.4) ** 0.7 * 700, 1, t, col);
        else if (k > 0.6) {
          const kk = (k - 0.6) / 0.4;
          const y = l.y1 - (1 - kk * kk) * 700;
          ag.lineStyle(3, col(HV.orange), 0.5);
          ag.lineBetween(l.x1, y - 34, l.x1, y);
          drawShell(ag, l.x1, y, 1 + kk * 0.6, t, col);
        }
        continue;
      }
      const arc = Math.sin(k * Math.PI) * (l.kind === 'red' ? 120 : SOW_ARC);
      const x = l.x0 + (l.x1 - l.x0) * k, y = l.y0 + (l.y1 - l.y0) * k - arc;
      ag.fillStyle(0x000000, 0.25);
      ag.fillEllipse(x, y + arc + 4, 10, 4);
      drawSeed(ag, x, y, l.kind === 'red' ? 5.5 : 5, l.kind, t + l.seed, 1, col);
    }

    // Bullets.
    for (const s of this.bullets) {
      drawThorn(ag, s.x, s.y, Math.atan2(s.vy, s.vx), 1, this.col(s.owner));
    }

    // Spores and pollen.
    for (const s of this.spores) {
      const age = now - s.born;
      drawSpore(ag, s.x, s.y, t, s.seed, Math.min(1, age / 150) * Math.min(1, (SPORE_MS - age) / 600), this.col(s.owner));
    }
    for (const [v, p] of this.pollen) {
      if (this.alive(v)) drawPollinated(ag, v.x, v.y, t, Math.min(1, (p.until - now) / 800), this.col(p.owner));
    }

    // One-shot effects.
    for (const e of this.fx) {
      const k = (now - e.born) / e.ms;
      const col = this.col(e.owner);
      if (e.kind === 'blast') drawSeedBlast(ag, e.x, e.y, e.r, k, e.seed, e.tone, col);
      else if (e.kind === 'slash') drawKnifeSlash(ag, e.x, e.y, e.ang, e.r, k, col);
      else if (e.kind === 'ring') {
        ag.lineStyle(3 * (1 - k) + 0.5, col(e.tone === 'purple' ? HV.purpleLit : e.tone === 'red' ? HV.redLit : HV.bloodLit), 1 - k);
        ag.strokeEllipse(e.x, e.y, e.r * 2 * k, e.r * 2 * k * 0.7);
      } else if (e.kind === 'claw') {
        const c = Math.cos(e.ang), s = Math.sin(e.ang);
        for (let i = -1; i <= 1; i++) {
          ag.lineStyle(3 * (1 - k) + 0.6, i === 0 ? 0xffffff : col(HV.bloodLit), 1 - k);
          ag.lineBetween(e.x - c * e.r + s * i * 7, e.y - s * e.r - c * i * 7, e.x - c * e.r + c * e.r * 2 * Math.min(1, k * 2.5) + s * i * 7, e.y - s * e.r + s * e.r * 2 * Math.min(1, k * 2.5) - c * i * 7);
        }
      }
    }

    // The Being's grabbing arm.
    for (const g of this.grabs.values()) {
      if (!this.alive(g.victim)) continue;
      const k = Math.min(1, (now - g.start) / 260);
      const v = g.victim;
      drawShadowArm(ag, g.x, g.y - 62, g.x + (v.x - g.x) * k, g.y - 62 + (v.y - (g.y - 62)) * k, t, 0.5 + 0.5 * k, 1, 9);
    }

    this.drawTorments(dg, ag);
    this.drawScreenFx(sc);
  }

  /** The dark, the flashlight, the Mimic and the demon. */
  private drawTorments(dg: Phaser.GameObjects.Graphics, ag: Phaser.GameObjects.Graphics): void {
    const b = this.api.bounds;
    const now = this.now;
    const t = this.t;
    for (const tm of this.torments.values()) {
      const v = tm.victim;
      if (!this.alive(v)) continue;
      const local = v === this.api.player;
      const age = now - tm.start;
      if (age < CRACK_MS) {
        drawCrackedBody(ag, v.x, v.y, age / CRACK_MS, t);
        continue;
      }
      const fade = Math.min(1, (age - CRACK_MS) / 700) * Math.min(1, (tm.until - now) / 700);
      const ang = this.lookAngle(v);
      if (local) {
        const L = b.left - 60, T = b.top - 60, R = b.right + 60, B = b.bottom + 60;
        const pts: Phaser.Geom.Point[] = [
          new Phaser.Geom.Point(L, T), new Phaser.Geom.Point(R, T), new Phaser.Geom.Point(R, B), new Phaser.Geom.Point(L, B), new Phaser.Geom.Point(L, T),
        ];
        const shape: Phaser.Geom.Point[] = [];
        for (let i = 0; i <= 18; i++) {
          const a = ang - LIGHT_HALF + (i / 18) * LIGHT_HALF * 2;
          shape.push(new Phaser.Geom.Point(v.x + Math.cos(a) * LIGHT_RANGE, v.y + Math.sin(a) * LIGHT_RANGE));
        }
        for (let i = 0; i <= 16; i++) {
          const a = ang + LIGHT_HALF + (i / 16) * (TAU - LIGHT_HALF * 2);
          shape.push(new Phaser.Geom.Point(v.x + Math.cos(a) * 44, v.y + Math.sin(a) * 44));
        }
        shape.reverse();
        pts.push(...shape, shape[0], new Phaser.Geom.Point(L, T));
        dg.fillStyle(0x000000, 0.96 * fade);
        dg.fillPoints(pts, true);
        for (const side of [-1, 1]) {
          const a0 = ang + side * LIGHT_HALF;
          dg.fillStyle(0x000000, 0.45 * fade);
          dg.slice(v.x, v.y, LIGHT_RANGE, side > 0 ? a0 - 0.08 : a0, side > 0 ? a0 : a0 + 0.08, false);
          dg.fillPath();
        }
        dg.fillStyle(0xfff0c0, 0.06 * fade);
        dg.slice(v.x, v.y, LIGHT_RANGE, ang - LIGHT_HALF, ang + LIGHT_HALF, false);
        dg.fillPath();
        // The Harvest: a grin in the dark, the whole demon in the light.
        const me = this.fighter(tm.owner);
        if (this.alive(me)) drawDemon(dg, me.x, me.y, Math.atan2(v.y - me.y, v.x - me.x), t, (tm.litOwner ? 1 : 0.4) * fade, tm.litOwner);
      } else {
        ag.fillStyle(0x000000, 0.4 * fade);
        ag.fillCircle(v.x, v.y, 64);
        ag.fillStyle(0xfff0c0, 0.08 * fade);
        ag.slice(v.x, v.y, LIGHT_RANGE, ang - LIGHT_HALF, ang + LIGHT_HALF, false);
        ag.fillPath();
      }
      const m = tm.mimic;
      if (m && m.state !== 'lurk') {
        const layer = local ? dg : ag;
        drawMimic(layer, m.x, m.y, Math.atan2(m.ty - m.y, m.tx - m.x), m.anim, fade, this.shellColor(v));
      }
    }
  }

  /** Fog and its visitors, the two jumpscares, and the MASH SPACE prompt — screen space. */
  private drawScreenFx(sc: Phaser.GameObjects.Graphics): void {
    const W = this.api.width, H = this.api.height;
    const now = this.now;
    const t = this.t;
    if (this.fogK > 0.01) {
      const fog = this.fogGfx!;
      drawEdgeFog(fog, W, H, this.fogK, t);
      for (const s of this.scares) {
        const k = (now - s.born) / s.ms;
        if (s.kind === 'hand') drawFogHand(fog, W, H, s.a, s.b, k, t);
        else if (s.kind === 'eyes') {
          // Somewhere in the fog band, never the middle of the screen.
          const edge = Math.floor(s.a * 4);
          const x = edge === 1 ? W - 46 : edge === 3 ? 46 : 60 + s.b * (W - 120);
          const y = edge === 0 ? 40 : edge === 2 ? H - 40 : 60 + s.b * (H - 120);
          drawFogEyes(fog, x, y, k, 5 + (s.b * 7) % 4);
        } else drawFogWatcher(fog, s.a * W, H * s.b + 60, 150, k, t);
      }
    }
    const sk = (now - this.scareAt) / 800;
    if (sk >= 0 && sk < 1) {
      if (sk < 0.07) { sc.fillStyle(0xffffff, 1); sc.fillRect(0, 0, W, H); }
      else {
        sc.fillStyle(0x000000, 0.94 * (1 - Math.max(0, sk - 0.75) / 0.25));
        sc.fillRect(0, 0, W, H);
        sc.fillStyle(0x4a0008, 0.35);
        sc.fillRect(0, 0, W, H);
        if (sk < 0.86) {
          if (this.scareKind === 'knife') drawCultistScare(sc, W / 2, H / 2, H * 0.52, sk, t);
          else drawMimicScare(sc, W / 2, H / 2, H * 0.8, sk, t, this.scareShell);
        }
      }
    }
    const g = this.grabs.get(this.api.player);
    if (g && g.sim) {
      if (!this.mashText) {
        this.mashText = this.api.scene.add.text(W / 2, H * 0.72, 'MASH SPACE!', {
          fontFamily: 'Arial Black, Arial', fontSize: '28px', color: '#ffffff', stroke: '#000000', strokeThickness: 6,
        }).setOrigin(0.5).setScrollFactor(0).setDepth(5001);
      }
      this.mashText.setVisible(true).setScale(1 + Math.sin(t * 20) * 0.05);
      sc.fillStyle(0x000000, 0.7);
      sc.fillRect(W / 2 - 102, H * 0.72 + 24, 204, 14);
      sc.fillStyle(0xe8e0d0, 1);
      sc.fillRect(W / 2 - 100, H * 0.72 + 26, 200 * (g.have / GRAB_PRESSES), 10);
      sc.fillStyle(HV.bloodLit, 1);
      sc.fillRect(W / 2 - 100 + 200 * (1 - (g.until - now) / GRAB_MS), H * 0.72 + 26, 2, 10);
    } else if (this.mashText) {
      this.mashText.setVisible(false);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isHarvest('player')) return;
    const p = this.api.player;
    if (!this.alive(p) || this.side('player').dash) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const press = (key: Phaser.Input.Keyboard.Key, ok: boolean, id: string): void => {
      if (!just(key)) return;
      if (ok) p.castAbility(id, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    };
    const { eKey, rKey, fKey, qKey } = this.api;
    if (pointer.leftButtonDown() && this.clickReady('player')) p.castAbility(HARVEST_ID.click, ctx());
    press(eKey, this.eReady('player'), HARVEST_ID.e);
    press(rKey, this.rReady('player'), HARVEST_ID.r);
    press(fKey, this.fReady('player'), HARVEST_ID.f);
    if (just(qKey) && this.qReady('player')) p.castAbility(HARVEST_ID.q, ctx());
  }

  getPlayerSpeedMult(): number { return this.isHarvest('player') && this.side('player').litBoost ? LIT_SPEED : 1; }
  getNpcSpeedMult(): number { return this.isHarvest('npc') && this.side('npc').litBoost ? LIT_SPEED : 1; }

  playerVelocity(speed: number): { vx: number; vy: number } | null {
    const p = this.api.player;
    if (!this.alive(p)) return null;
    const d = this.side('player').dash;
    if (d && this.isHarvest('player')) return { vx: d.vx, vy: d.vy };
    const g = this.grabs.get(p);
    if (g && g.sim) {
      const dist = Math.hypot(g.x - p.x, g.y - p.y);
      return dist > 40 ? { vx: ((g.x - p.x) / dist) * GRAB_PULL, vy: ((g.y - p.y) / dist) * GRAB_PULL } : { vx: 0, vy: 0 };
    }
    const tm = this.torments.get(p);
    if (tm && tm.sim && this.now - tm.start < CRACK_MS) return { vx: 0, vy: 0 };
    const fl = this.flees.get(p);
    if (fl) {
      const src = this.fighter(fl.owner);
      const sx = this.alive(src) ? src.x : fl.fx, sy = this.alive(src) ? src.y : fl.fy;
      const dist = Math.max(1, Math.hypot(p.x - sx, p.y - sy));
      return { vx: ((p.x - sx) / dist) * speed * 0.85, vy: ((p.y - sy) / dist) * speed * 0.85 };
    }
    return null;
  }

  isPlayerControlLost(): boolean {
    const p = this.api.player;
    if (!p) return false;
    const tm = this.torments.get(p);
    return this.flees.has(p) || !!this.grabs.get(p)?.sim || (!!tm && tm.sim && this.now - tm.start < CRACK_MS);
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    if (!n || !this.owns(n)) return false;
    const tm = this.torments.get(n);
    if (this.flees.has(n) || !!this.grabs.get(n)?.sim || (!!tm && tm.sim && this.now - tm.start < CRACK_MS)) return true;
    return this.isHarvest('npc') && !!this.side('npc').dash;
  }

  /** Anyone's AoE tears up the other side's garden. Only the garden's own machine counts the damage. */
  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    for (const p of this.plants) {
      if (p.owner === attacker || !this.simulates(p.owner)) continue;
      if (Math.hypot(p.x - x, p.y - y) <= radius + 10) p.hp -= damage;
    }
  }

  /** A summon purge: amalgams inside the circle are unmade. */
  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    for (const p of [...this.plants]) {
      if (!p.amalgam || p.owner === exceptOwner || Math.hypot(p.x - x, p.y - y) > radius) continue;
      report?.(p.x, p.y);
      n++;
      if (this.simulates(p.owner)) this.removePlant(p, true);
      else p.hp = 0;
    }
    return n;
  }

  /**
   * Splice's Graft, same scope as the purge (amalgams): an enemy amalgam in the circle becomes the
   * caster's (fresh id, keeps its kind, stage and remaining life); the caster's own get tougher and
   * hit harder (folded into `mult`).
   */
  graftSummons(x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    let n = 0;
    for (const p of this.plants) {
      if (!p.amalgam || p.hp <= 0 || Math.hypot(p.x - x, p.y - y) > radius) continue;
      if (p.owner !== caster) {
        if (!dryRun) {
          p.owner = caster;
          p.id = this.nextId++;
          p.burst = 0;
          p.frozen = false;
          p.syncAt = 0;
        }
        report?.(p.x, p.y, true);
        n++;
      } else if (dryRun) {
        if (graftStacks(p) >= GRAFT_MAX_STACKS) continue;
        report?.(p.x, p.y, false);
        n++;
      } else if (graftBoost(p)) {
        p.hp *= GRAFT_HP_MULT;
        report?.(p.x, p.y, false);
        n++;
      }
    }
    return n;
  }

  getBarRatio(abilityId: string, time: number): number | null {
    if (!this.isHarvest('player')) return null;
    const s = this.side('player');
    const r = (key: string, ms: number): number => Phaser.Math.Clamp(1 - ((s.readyAt[key] ?? 0) - time) / (ms * this.cdMult('player', key)), 0, 1);
    switch (abilityId) {
      case HARVEST_ID.click: return r('sow', SOW_CD);
      case HARVEST_ID.e: return r('mortar', MORTAR_CD);
      case HARVEST_ID.r: return r('ritual', RITUAL_CD);
      case HARVEST_ID.f: return r('reap', REAP_CD);
      case HARVEST_ID.q:
        if (s.being) return Math.max(0, s.being.until - time) / BEING_MS[s.being.level];
        if (s.egg) return s.egg.level >= 3 ? 1 : Phaser.Math.Clamp((s.egg.charge - EGG_CHARGE[s.egg.level]) / (EGG_CHARGE[s.egg.level + 1] - EGG_CHARGE[s.egg.level]), 0, 1);
        return null;
    }
    return null;
  }

  /** Online pseudo-casts, all `hvx-`. They describe the sender's Harvest (our npc) or our own body. */
  replayNet(id: string): boolean {
    if (!id.startsWith('hvx-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const me = this.api.player;
    const s = this.side('npc');
    const find = (pid: number): Plant | undefined => this.plants.find((p) => p.owner === 'npc' && p.id === pid);
    switch (head) {
      case 'hvx-pl': {
        const kind = (rest[1] === 'red' || rest[1] === 'sanguine' ? rest[1] : 'purple') as SeedKind;
        if (!find(n(0))) this.plants.push(this.makePlant(n(0), 'npc', kind, this.mx(n(2)), n(3), Phaser.Math.Clamp(n(4), 1, 3)));
        break;
      }
      case 'hvx-st': {
        const p = find(n(0));
        if (p) { p.stage = Phaser.Math.Clamp(n(1), 1, 3); p.prog = 0; p.born = this.now - 250; }
        break;
      }
      case 'hvx-rm': {
        const p = find(n(0));
        if (p) { this.plants.splice(this.plants.indexOf(p), 1); this.addFx('blast', 'npc', p.x, p.y - 6, { r: 22, ms: 300, tone: p.kind }); }
        break;
      }
      case 'hvx-am':
        for (const pid of (rest[1] ?? '').split(',')) {
          const p = find(Number(pid));
          if (p) this.amalgamate(p, this.now + n(0));
        }
        break;
      case 'hvx-fp': {
        const p = find(n(0));
        if (p) { p.x = this.mx(n(1)); p.y = n(2); }
        break;
      }
      case 'hvx-sp': {
        const cnt = Phaser.Math.Clamp(n(3), 1, 6);
        const ang = Math.PI - n(2) / 100;
        for (let i = 0; i < cnt; i++) {
          const a = ang + (cnt > 1 ? (i / (cnt - 1) - 0.5) : 0) * 1.1;
          this.spores.push({ owner: 'npc', x: this.mx(n(0)), y: n(1) - 6, vx: Math.cos(a) * SPORE_SPEED, vy: Math.sin(a) * SPORE_SPEED, born: this.now, seed: Math.random() * 10 });
        }
        break;
      }
      case 'hvx-el':
        if (s.egg) { s.egg.level = Phaser.Math.Clamp(n(0), 1, 3); s.egg.charge = n(1); }
        break;
      case 'hvx-be':
        this.hatch('npc', Phaser.Math.Clamp(n(0), 1, 3), n(1));
        break;
      case 'hvx-pol':
        if (rest[0] === '1') {
          if (this.alive(me)) {
            if (!this.pollen.has(me)) playHarvestWhisper(0.6, 0);
            this.pollen.set(me, { owner: 'npc', until: this.now + POLLEN_MS });
          }
          // The sender's own spores are gone from its screen; clear the ones nearest us here too.
          this.spores = this.spores.filter((sp) => sp.owner !== 'npc' || Math.hypot(sp.x - me.x, sp.y - me.y) > 60);
        } else this.pollen.delete(me);
        break;
      case 'hvx-fear':
        if (this.alive(me)) this.applyFear('npc', me, this.mx(n(0)), n(1));
        break;
      case 'hvx-mim':
        if (this.alive(me) && !this.torments.has(me)) { this.pollen.delete(me); this.startTorment('npc', me, true); }
        break;
      case 'hvx-lt':
        this.side('player').litBoost = rest[0] === '1';
        break;
      case 'hvx-grab': {
        const be = s.being;
        if (be && this.alive(me) && !this.grabs.has(me)) {
          this.grabs.set(me, { owner: 'npc', victim: me, x: be.x, y: be.y, start: this.now, until: this.now + GRAB_MS, have: 0, nextBot: 0, sim: true });
        }
        break;
      }
      case 'hvx-esc':
        this.grabs.delete(this.api.npc);
        break;
      case 'hvx-bite':
        this.grabs.delete(this.api.npc);
        this.dropSanguine('player', this.mx(n(0)), n(1));
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every geometry check kit-side:
  //   Grown plant → Harvest → pollen: the bot dashes its knife through one of its own grown plants
  //     when that throws the spores at the target (`npcReapLine`).
  //   Pollen → Ritual → Mimic: a pollinated target inside the ring is ritualised (`npcMimicReady`);
  //     one outside it is walked down.
  //   Pollen → Harvest → sanguine seed: with the Ritual spent (or a torment already running), the
  //     bot knifes the pollinated target for a seed instead.
  //   Plants → Ritual → amalgams: it stabs when enough grown plants stand in the ring (`npcRitualWorth`).
  //   Sanguine → Egg → Ritual → Being: it lays the Egg once a sanguine plant can feed it, and walks
  //     to the Egg to hatch it when it is level 2+ or the fight is going badly (`npcEggSpot`).
  //   Sanguine bloom → heal: hurt, it walks over a ready bloom (`npcHealSpot`).

  /** Aim for a Harvest that cuts an own grown plant and throws its pollen at the target. Side-effect free. */
  npcReapLine(target: Fighter): Pt | null {
    const f = this.api.npc;
    for (const p of this.plants) {
      if (p.owner !== 'npc' || p.amalgam || p.kind === 'sanguine' || p.stage < 2) continue;
      const d = Math.hypot(p.x - f.x, p.y - f.y);
      if (d > REAP_DIST - 20 || d < 12) continue;
      const a = Math.atan2(p.y - f.y, p.x - f.x);
      if (Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(target.y - p.y, target.x - p.x) - a)) > 0.45) continue;
      if (Math.hypot(target.x - p.x, target.y - p.y) > 300) continue;
      return { x: f.x + Math.cos(a) * REAP_DIST, y: f.y + Math.sin(a) * REAP_DIST };
    }
    return null;
  }

  /** The target carries the bot's pollen and nothing is hunting it yet. Side-effect free. */
  npcMimicReady(target: Fighter): boolean {
    const pol = this.pollen.get(target);
    return !!pol && pol.owner === 'npc' && !this.torments.has(target) && this.duelist(target);
  }

  /** Would a Ritual here be worth the cooldown? Side-effect free. */
  npcRitualWorth(): boolean {
    const f = this.api.npc;
    const near = this.plants.filter((p) => p.owner === 'npc' && !p.amalgam && Math.hypot(p.x - f.x, p.y - f.y) <= RITUAL_R);
    const grown = near.filter((p) => p.stage >= 2).length;
    return grown >= 3 || near.some((p) => p.stage >= 3 && p.kind !== 'sanguine') && grown >= 2;
  }

  /** Where to stand to hatch the Egg, when hatching it is the play. Side-effect free. */
  npcEggSpot(hpRatio: number): Pt | null {
    const s = this.side('npc');
    if (!s.egg || s.being) return null;
    if (s.egg.level < 2 && hpRatio > 0.4) return null;
    return { x: s.egg.x, y: s.egg.y + 40 };
  }

  /** A ready sanguine bloom to walk over. Side-effect free. */
  npcHealSpot(): Pt | null {
    const p = this.plants.find((q) => q.owner === 'npc' && !q.amalgam && q.kind === 'sanguine' && q.stage >= 2 && this.now >= q.healAt);
    return p ? { x: p.x, y: p.y } : null;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc');
    const tgt = b.target;
    const me = b.self;
    if (s.dash) return null;
    const pollinated = this.npcMimicReady(tgt);
    const carries = this.pollen.get(tgt)?.owner === 'npc';

    if (!b.skipSpecials) {
      // Pollen → Ritual (the Mimic), or walk them down for it.
      if (pollinated && this.rReady('npc')) {
        if (b.dist <= RITUAL_R - 10) { const c = cast(HARVEST_ID.r); if (c) return c; }
        else { b.moveToward(tgt.x, tgt.y, RITUAL_R - 30); }
      }
      // Skinwalker: the knife itself carries pollen, so open with it when the Ritual can follow.
      if (this.focus('npc', 'skinwalker') && !carries && !this.torments.has(tgt) && this.fReady('npc') && this.rReady('npc') && b.dist < SKIN_REAP_REACH) {
        const c = cast(HARVEST_ID.f, tgt.x, tgt.y);
        if (c) return c;
      }
      // Pollen → knife (a sanguine seed).
      if (carries && this.fReady('npc') && b.dist < REAP_DIST - 20 && (!this.rReady('npc') || !pollinated)) {
        const c = cast(HARVEST_ID.f, tgt.x, tgt.y);
        if (c) return c;
      }
      // Hatch the Egg.
      const egg = this.npcEggSpot(b.hpRatio);
      if (egg && this.rReady('npc')) {
        if (Math.hypot(me.x - egg.x, me.y - egg.y) < RITUAL_R * 0.6) { const c = cast(HARVEST_ID.r); if (c) return c; }
        else { b.moveToward(egg.x, egg.y, 30); return this.clickReady('npc') && b.dist < SOW_RANGE ? cast(HARVEST_ID.click, b.aimX, b.aimY) : null; }
      }
      // Lay the Egg once something can feed it (or as a last resort).
      if (this.qReady('npc') && me.getCooldownRatio(HARVEST_ID.q) >= 1
        && (this.plants.some((p) => p.owner === 'npc' && p.kind === 'sanguine' && !p.amalgam) || b.hpRatio < 0.4)) {
        const c = cast(HARVEST_ID.q);
        if (c) return c;
      }
      // Grown plants → amalgams.
      if (this.rReady('npc') && !pollinated && this.npcRitualWorth()) { const c = cast(HARVEST_ID.r); if (c) return c; }
      // Grown plant → pollen.
      if (this.fReady('npc') && !carries) {
        const line = this.npcReapLine(tgt);
        if (line) { const c = cast(HARVEST_ID.f, line.x, line.y); if (c) return c; }
      }
      if (this.eReady('npc') && b.dist < MORTAR_RANGE) { const c = cast(HARVEST_ID.e, b.aimX, b.aimY); if (c) return c; }
      // Knife to make room when cornered.
      if (this.fReady('npc') && b.dist < 90) { const c = cast(HARVEST_ID.f, tgt.x, tgt.y); if (c) return c; }
    }

    // Movement: tend the garden from mid range; go and drink when hurt.
    const heal = b.hpRatio < 0.6 ? this.npcHealSpot() : null;
    if (heal) b.moveToward(heal.x, heal.y, 8);
    else if (pollinated && this.rReady('npc')) b.moveToward(tgt.x, tgt.y, RITUAL_R - 30);
    else if (b.dist < 190) {
      const a = Math.atan2(me.y - tgt.y, me.x - tgt.x);
      b.moveToward(me.x + Math.cos(a) * 120, me.y + Math.sin(a) * 120, 10);
    } else if (b.dist > 380) b.moveToward(tgt.x, tgt.y, 320);
    else b.stop();

    if (!this.clickReady('npc')) return null;
    // In range: throw at them (a miss still plants). Out of range: sow the ground between.
    if (b.dist < SOW_RANGE && Math.random() < 0.7) return cast(HARVEST_ID.click, b.aimX, b.aimY);
    const a = Math.atan2(tgt.y - me.y, tgt.x - me.x) + (Math.random() - 0.5) * 1.4;
    const r = 70 + Math.random() * 110;
    return cast(HARVEST_ID.click, me.x + Math.cos(a) * r, me.y + Math.sin(a) * r);
  }
}
