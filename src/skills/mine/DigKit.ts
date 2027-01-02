import Phaser from 'phaser';
import { Sfx } from '../../audio';
import type { Fighter } from '../../entities/Fighter';
import { DIFFICULTY_PRESETS, NpcOpponent } from '../../entities/NpcOpponent';
import type { HubArenaApi } from '../../hub/HubArenaKit';
import type { HubReturn } from '../../hub/HubDuel';
import { rockMult } from '../../potions/PotionSave';
import { FONT_DISPLAY, FONT_UI, mix, showToast } from '../../ui';
import { deed, deedCount } from '../Deeds';
import { can, needText } from '../Ladders';
import { elite, xpOn, yieldOn } from '../Lists';
import { drawKeg, drawMat } from '../MatArt';
import { getMat, xpAt } from '../Materials';
import { addMat, bonus, doneToday, gain, keep, markToday, matCount, SK, socketCount, tool, wears } from '../Skills';
import { drawBelts, drawHatch, drawLift, drawNode, drawProp, paintFloor, drawSwing } from './DigArt';
import { BOX, type FloorPlan, H, layFloor, LIFT, type NodeSpec, nodeHp, ORE_HP, pickOre, W } from './DigFloor';
import { DigKegs, KEGS, openKegs } from './DigKegs';
import { DigLight, type Light } from './DigLight';
import { DigMobs, newMob, roomIn } from './DigMobs';
import { drawChain, drawMob } from './DigMobArt';
import { type BlastKind, type DigWorld, type G, type Loose, type Mob, type MobKind, mobsOf, nodesOf, type Thing } from './DigTypes';
import { DEEP_FROM, floorOres, guardOn, isGuardFloor, type MineDef, MINES } from './Mines';
import { motherOf } from './MineDoor';

/**
 * A court's mine, run inside ArenaScene: you fight the rock with your real kit. Everything that can be hit is an ordinary fighter's body with its
 * health kept here, so every ability in the game works on it. Floors change under the same match, so health, cooldowns and whatever your kit has
 * built come down with you. What was dug is in `SK().dig` from floor to floor and is paid on `HaulScene`.
 */

const BODY_HP = 400, BLANK = 'hub-blank', USE = 0.85, MAX_BLOW = 260;
/** What a pickaxe multiplies damage to rock by. */
export const PICK = [1, 1.4, 1.9, 2.5, 3.3, 4.3, 5.5];
const LAMP_R = [104, 215, 275, 310, 470], DIM_R = 92;
export interface DigHub { mode: 'dig'; site: string; floor: number; area: string; pos: { x: number; y: number } }
/** What the way out is told. */
export interface DigOver { site: string; floor: number; alive: boolean; haul: Record<string, number>; mult: number; xp: number; notes: string[]; area: string; pos: { x: number; y: number }; floors: number }

interface Chip { x: number; y: number; vx: number; vy: number; life: number; c: number; s: number }
interface Ring { x: number; y: number; r: number; c: number; t: number; len: number }
interface Echo { x: number; y: number; t: number; r: number }
interface Kept { things: Thing[]; loose: Loose[]; plan: FloorPlan; hatch: { x: number; y: number } | null; player: { x: number; y: number }; t: number }
type Room = { kind: 'hoard' | 'choice' | 'rush' | 'hearts'; left: number; done: boolean };

export class DigKit implements DigWorld {
  readonly def: MineDef;
  plan!: FloorPlan;
  floor = 1;
  things: Thing[] = [];
  loose: Loose[] = [];
  t = 0;
  readonly mobs: DigMobs;
  readonly kegs: DigKegs;
  private light: DigLight;
  private pool: Fighter[] = [];
  private present = new Set<Fighter>();
  private chips: Chip[] = []; private rings: Ring[] = []; private echoes: Echo[] = [];
  private under: G; private g: G; private over: G; private hud: G;
  private title: Phaser.GameObjects.Text; private note: Phaser.GameObjects.Text; private hint: Phaser.GameObjects.Text; private tag: Phaser.GameObjects.Text; private liftText: Phaser.GameObjects.Text; private counts: Phaser.GameObjects.Text[] = [];
  private ground: Phaser.GameObjects.RenderTexture | null = null;
  private hatch: { x: number; y: number } | null = null;
  private liftFill = 0; private hatchFill = 0; private liftArmed = false; private hatchArmed = true;
  private room: Room | null = null; private back: Kept | null = null;
  private haul: Record<string, number> = {};
  private fresh: Record<string, number> = {}; private xp = 0; private paidXp = 0; private flushAt = 0;
  private dimmed = false; private kegKind = 0; private free = 0; private carried = 0;
  private falling = 0; private follow: Record<number, number> = {}; private heartsDone = 0;
  private pet: { ate: Record<string, number>; full: number } | null = null; private runaway: { ate: Record<string, number>; full: number } | null = null;
  private starAt = 0; private stars: { x: number; y: number; t: number }[] = []; private caveAt = 0; private groan = 0;
  private busy = false; private gone = false; private started: number; private notes: string[] = []; private pulse = 0; private caught = 0; private blowHurt = 0;
  /** The swing in hand: how far through it is, which way, and when the next may start. */
  private swing = { t: 1, ang: 0, next: 0 };
  private onKey = (e: KeyboardEvent): void => this.key(e);

  constructor(private api: HubArenaApi, private hub: DigHub) {
    this.def = MINES[hub.site];
    this.started = hub.floor;
    const { scene } = api;
    if (!scene.textures.exists(BLANK)) scene.textures.createCanvas(BLANK, 64, 64);
    this.under = scene.add.graphics().setDepth(1); this.g = scene.add.graphics().setDepth(6); this.over = scene.add.graphics().setDepth(13); this.hud = scene.add.graphics().setDepth(21);
    this.light = new DigLight(scene);
    const text = (x: number, y: number, size: number, ox = 0.5, font = FONT_DISPLAY): Phaser.GameObjects.Text => scene.add.text(x, y, '', { fontFamily: font, fontSize: `${size}px`, color: '#ffe9c4', stroke: '#120d12', strokeThickness: 5, align: 'center' }).setOrigin(ox, 0.5).setDepth(22);
    this.title = text(W / 2, 74, 17); this.note = text(W / 2, 150, 32).setAlpha(0); this.hint = text(W - 16, 722, 14, 1, FONT_UI).setOrigin(1, 1).setAlign('right'); this.tag = text(0, 0, 13, 0.5, FONT_UI).setDepth(16); this.liftText = text(LIFT.x, LIFT.y + 38, 13, 0.5, FONT_UI).setDepth(5);
    const s = SK(), bagged = s.bought.includes('kegs') ? 4 : 0;
    this.free = can('keg') && elite('fire') ? 3 : 0;
    this.carried = can('keg') ? 4 + tool('pouch') * 2 + bagged : 0;
    s.dig = { site: hub.site, floor: hub.floor, hp: 0, kegs: 0, bait: 0, haul: [], best: 0, brew: 0, vein: 0, pet: null, xp: 0 };
    s.left[`mine-seen:${hub.site}`] = Date.now();
    this.mobs = new DigMobs(this); this.kegs = new DigKegs(this);
    this.present.add(api.npc); this.wire(api.npc);
    scene.input.keyboard?.on('keydown', this.onKey);
    this.openFloor(hub.floor);
  }

  get scene(): Phaser.Scene { return this.api.scene; }
  get player(): Fighter { return this.api.player; }
  owns(f: Fighter): boolean { return this.things.some((o) => o.f === f); }
  close(): void { this.scene.input.keyboard?.off('keydown', this.onKey); }

  // ── Bodies ───────────────────────────────────────────────────────────

  private wire(f: Fighter): void {
    f.setTexture(BLANK); f.setMaxHp(BODY_HP); f.minHpFloor = 1; f.knockbackImmune = true; f.hideHealthBar();
    f.immortalityHitFilter = (n: number): number => { const o = this.things.find((x) => x.f === f); return o && this.takes(o) ? n : 0; };
    f.on('damaged', (n: number) => this.struck(f, n));
  }
  /** Whether a blow does anything to it just now. */
  private takes(o: Thing): boolean {
    const n = o.node;
    if (!o.up || this.busy || n?.hidden) return false;
    if (n?.kind === 'gate') return can(this.def.high);
    if (n?.kind === 'shadow') return n.solid > 0.5;
    if (o.mob) return !o.mob.under && !o.mob.pet && (!o.mob.shadow || this.lamplight(o.x, o.y) > 0.25);
    return true;
  }
  private body(): Fighter { const f = this.things.some((o) => o.f === this.api.npc) ? this.pool.pop() : this.api.npc; if (f) return f; const made = new NpcOpponent(this.scene, -200, -200, this.api.element, BLANK, DIFFICULTY_PRESETS[0]); this.wire(made); return made; }
  private stand(o: Thing): void {
    const f = (o.f ??= this.body()), b = f.body as Phaser.Physics.Arcade.Body, r = Math.min(31, o.r);
    f.setActive(true).setVisible(true).setPosition(o.x, o.y);
    if (!this.present.has(f)) { this.present.add(f); this.api.addEnemy(f); }
    b.enable = true; b.setCircle(r, 32 - r, 32 - r); b.reset(o.x, o.y); b.moves = false;
    f.hp = f.maxHp = BODY_HP; f.scorchedHp = 0; f.shieldHp = 0; f.hideHealthBar();
  }
  private lie(o: Thing): void {
    const f = o.f;
    o.f = null;
    if (!f) return;
    f.burningUntil = 0; f.toxicUntil = 0; f.bleeding = false; f.frozenUntil = 0; f.earthStunnedUntil = 0; f.stunnedUntil = 0; f.heartShockStacks = 0;
    f.burnAura?.destroy(); f.burnAura = null; f.toxicAura?.destroy(); f.toxicAura = null; f.bleedVisual?.destroy(); f.bleedVisual = null;
    if (this.present.delete(f)) this.api.removeEnemy(f);
    (f.body as Phaser.Physics.Arcade.Body).enable = false;
    f.setActive(false).setVisible(false).setPosition(-400, -400);
    if (f !== this.api.npc) { this.pool.push(f); return; }
    // Somebody must sit in the npc's seat, or kits are left aiming at nothing. Whatever is alive and nearest takes it.
    const p = this.player, next = this.things.filter((x) => x !== o && x.up && x.f && !x.node?.hidden).sort((a, b) => +!!b.mob - +!!a.mob || Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (!next) return;
    const was = next.f!;
    if (this.present.delete(was)) this.api.removeEnemy(was);
    (was.body as Phaser.Physics.Arcade.Body).enable = false; was.setActive(false).setVisible(false).setPosition(-400, -400); this.pool.push(was);
    next.f = f; this.stand(next);
  }

  private nodeThing(s: NodeSpec): Thing { return { f: null, x: s.x, y: s.y, r: s.r, hp: s.hp, max: s.hp, up: true, shown: 1, shake: 0, hitAt: -9, blowAt: -9, node: { ...s, vx: 0, vy: 0, solid: 0, heat: 0, cut: 0, fuse: 0, lit: 0 } }; }
  private addNode(s: NodeSpec): Thing { const o = this.nodeThing(s); this.things.push(o); if (!s.hidden) this.stand(o); return o; }

  addMob(kind: MobKind, x: number, y: number, m: Partial<Mob> = {}): Thing | null {
    if (mobsOf(this).length > 11) return null;
    const t = this.plan.tier, deep = 1 + Math.min(12, this.floor) * 0.03, guard = kind === 'guard', hp = ORE_HP[t] * ({ crawler: 1.0, spitter: 0.85, burster: 0.6, digger: 1.1, floater: 0.8, eater: 1.25, sleeper: 1.8, glutton: 9, old: 15, guard: 9 + this.floor * 0.75 })[kind] * deep;
    const mob: Mob = { ...newMob(kind, kind === 'sleeper' ? this.def.look.rock : this.def.foeColor, [0, 0.62, 0.8, 0.98, 1.16, 1.34][t] * (1 + this.floor * 0.02)), ...m }, r = { crawler: 21, spitter: 25, burster: 19, digger: 22, floater: 20, eater: 22, sleeper: 28, glutton: 54, old: 66, guard: 48 }[kind];
    const o: Thing = { f: null, x: Math.max(BOX.l, Math.min(BOX.r, x)), y: Math.max(BOX.t, Math.min(BOX.b, y)), r, hp, max: hp, up: true, shown: 1, shake: 0, hitAt: Math.random() * 9, blowAt: -9, mob };
    this.things.push(o); this.stand(o);
    if (kind !== 'guard' && kind !== 'eater') this.burst(x, y, mob.color, 8, 140);
    return o;
  }
  remove(o: Thing): void {
    if (!o.up) return;
    o.up = false;
    const m = o.mob;
    this.lie(o);
    this.things = this.things.filter((x) => x !== o);
    // Gone down with your ore: it will be on the next floor, no thinner.
    if (m && (m.kind === 'eater') && m.full > 0 && !m.pet && m.act === 'burrow') { this.runaway = { ate: m.ate, full: m.full }; this.say('IT GOT AWAY DOWN A FLOOR', '#ffb08a', 1700); }
  }

  // ── Blows ────────────────────────────────────────────────────────────

  private struck(f: Fighter, n: number): void {
    const o = this.things.find((x) => x.f === f);
    if (!o || !(n > 0) || !this.takes(o)) return;
    const d = o.node, rock = !!d, now = this.t;
    let a = Math.min(MAX_BLOW, n);
    if (d) {
      const pick = tool('pickaxe'), hard = Math.max(0, d.tier - Math.max(1, pick));
      a *= PICK[pick] * rockMult() * (1 + 0.08 * socketCount('fast', 'pickaxe')) * (hard ? 0.5 ** hard : 1);
      // The pickaxe lands with every blow, so an element that hits softly can still dig.
      if (now - o.blowAt > 0.18) { o.blowAt = now; a += 6 * PICK[pick] * (hard ? 0.5 : 1); }
      if (d.kind === 'heart' && this.sealed(o)) a *= 0.12;
      if (d.kind === 'barrel') { if (!d.fuse) { d.fuse = 0.55; Sfx.playAt('status-burn', o.x * 0.8); } return; }
      if (d.kind === 'post') { d.lit = 1e9; this.lie(o); Sfx.playAt('lantern', o.x * 0.8); this.ring(o.x, o.y, 150, 0xffd27a); return; }
      if (d.drift) { const p = this.player, q = Math.hypot(o.x - p.x, o.y - p.y) || 1, v = Math.min(260, 50 + n * 4); d.vx += ((o.x - p.x) / q) * v; d.vy += ((o.y - p.y) / q) * v; a *= 0.6; }
      if (d.kind === 'sleeper') { this.wakeUp(o); return; }
    } else if (!o.mob!.guard && o.mob!.kind !== 'old') a *= 1 + tool('pickaxe') * 0.06;
    o.hp -= a; o.shake = Math.min(1, o.shake + 0.3 + n / 90);
    if (now - o.hitAt > 0.07) { o.hitAt = now; this.burst(o.x, o.y - o.r * 0.3, rock ? (d!.mat && Math.random() < 0.5 ? getMat(d!.mat)!.color : this.def.look.rock) : o.mob!.color, 3, 130); if (rock && now - this.pulse > 0.09) { this.pulse = now; Sfx.playAt(d!.kind === 'heart' || d!.kind === 'geode' ? 'crystal-chime' : 'hammer-forge', o.x * 0.8, { rate: 1.25 - 0.4 * Math.max(0, o.hp / o.max) + Math.random() * 0.1, volume: 0.34 }); } }
  }
  /** A Heart stays shut until the vein has been followed to it. */
  private sealed(o: Thing): boolean { const v = o.node?.vein; return !!v && o.node!.kind === 'heart' && nodesOf(this).some((n) => n.node.vein?.id === v.id && !n.node.vein!.side && n.node.vein!.i === v.of - 1 && n !== o); }
  private nextOf(id: number): Thing | undefined { return nodesOf(this).filter((n) => n.node.vein?.id === id && !n.node.vein!.side).sort((a, b) => a.node.vein!.i - b.node.vein!.i)[0]; }

  smash(x: number, y: number, r: number, k: number): void {
    for (const o of nodesOf(this)) {
      if (o.node.hidden || o.node.kind === 'gate' || Math.hypot(o.x - x, o.y - y) > r + o.r * 0.7) continue;
      if (o.node.kind === 'barrel') { o.node.fuse ||= 0.3; continue; }
      if (o.node.kind === 'sleeper') { this.wakeUp(o); continue; }
      if (o.node.kind === 'post') continue;
      o.hp -= ORE_HP[this.plan.tier] * k; o.shake = 1;
    }
  }
  private wakeUp(o: Thing): void { const { x, y } = o; this.remove(o); this.say('IT WAS ONLY ASLEEP', '#ffb08a', 1100); Sfx.playAt('roar', x * 0.8); this.shake(160, 0.007); const m = this.addMob('sleeper', x, y); if (m) m.mob!.woke = 0; }

  finish(o: Thing, by: 'hand' | 'keg' | 'rock'): void {
    if (!o.up) return;
    if (o.mob) { this.slay(o, by); return; }
    const n = o.node!, c = n.mat ? getMat(n.mat)?.color ?? this.def.look.rock : this.def.look.rock, id = this.def.id, { x, y } = o;
    this.burst(x, y, this.def.look.rock, 14, 210); this.burst(x, y, c, 12, 260); this.ring(x, y, o.r * 1.6, c, 260); this.shake(70, 0.003);
    Sfx.playAt(n.kind === 'rock' ? 'explosion-small' : 'crystal-shatter', x * 0.8, { rate: 0.94 + Math.random() * 0.16, volume: 0.7 });
    if (n.hatch && !this.hatch) this.findHatch(x, y);
    this.remove(o);
    this.echo(x, y);
    switch (n.kind) {
      case 'rock': this.xp += xpAt(n.tier, 0.8); if (Math.random() < 0.34) this.drop(x, y, Math.random() < 0.55 ? 'clinker' : 'saltpetre', 1); break;
      case 'ore': case 'star': {
        let k = n.kind === 'star' ? (n.heat > 0.5 ? 3 : n.heat > 0 ? 2 : 1) : n.n;
        if (n.kind === 'star') this.say(n.heat > 0.5 ? 'STILL HOT' : n.heat > 0 ? 'STILL WARM' : 'GONE COLD', '#8af0ff', 1000);
        if (tool('pickaxe') >= 6 && Math.random() < 1 / 6) k *= 2;
        // Following a vein builds up: each piece in turn gives, and the next comes away easier.
        if (n.vein && !n.vein.side) { const run = this.follow[n.vein.id] = (this.follow[n.vein.id] ?? 0) + 1; const next = this.nextOf(n.vein.id); if (next) { if (next.node!.kind !== 'heart') next.hp = Math.min(next.hp, next.max * Math.max(0.35, 1 - run * 0.16)); this.ring(next.x, next.y, next.r * 2, 0xffffff, 300); } Sfx.playAt('crystal-chime', x * 0.8, { rate: 1 + run * 0.13 }); }
        if (n.vein?.side) for (const s of nodesOf(this)) if (s.node.vein?.id === n.vein.id && !s.node.vein!.side && s.node.kind === 'heart' && s.node.mat !== 'motherheart') s.node.cut = 99;
        this.drop(x, y, n.mat ?? 'clinker', k);
        if (this.def.special === 'chime' || n.mat === 'geode') for (const s of nodesOf(this)) if (s.node.mat === n.mat && !s.node.hidden && Math.hypot(s.x - x, s.y - y) < 220) { s.hp -= s.max * 0.5; s.shake = 1; this.ring(s.x, s.y, s.r * 1.5, c, 300); }
        break;
      }
      case 'shadow': this.drop(x, y, 'shadowore', n.n * (can('lamp-star') && tool('lamp') >= 4 ? 2 : 1)); break;
      case 'fossil': if (by === 'keg') this.say('THE KEG BROKE IT', '#ff9a8a', 1100); else { this.drop(x, y, 'fossil', 1); this.say('A WHOLE ONE', '#ffe9c4', 900); } break;
      case 'geode': this.drop(x, y, 'geode', 2); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6, gx = x + Math.cos(a) * 62, gy = y + Math.sin(a) * 52; if (gx > BOX.l && gx < BOX.r && gy > BOX.t && gy < BOX.b) this.addNode({ kind: 'ore', x: gx, y: gy, r: 18, mat: i % 2 ? this.def.ores[1]?.[0] ?? 'geode' : 'geode', n: 1, hp: nodeHp('ore', this.plan.tier, this.floor) * 0.3, tier: this.plan.tier, seed: i * 37 }); } break;
      case 'heart': this.heart(o, by); break;
      case 'door': this.enterSoon(); break;
      case 'gate': this.openSeam(x, y); break;
      case 'chest': this.chest(x, y); break;
      default:
    }
    if (n.vein && !['heart'].includes(n.kind) === false) void id;
    // Two thirds of the floor gone, and the way down gives itself up.
    const left = nodesOf(this).filter((q) => !q.node.hidden && q.node.kind !== 'gate').length;
    if (!this.hatch && !this.plan.guard && !this.room && left < this.plan.nodes.length * 0.36) { const h = nodesOf(this).find((q) => q.node.hatch); this.findHatch(h?.x ?? 600, h?.y ?? 340); if (h) h.node.hatch = undefined; }
  }

  private heart(o: Thing, by: 'hand' | 'keg' | 'rock'): void {
    const n = o.node!, deep = this.falling, half = n.cut >= 99;
    let mat = n.mat === 'motherheart' ? 'motherheart' : deep > 0 || (!half && this.plan.tier >= 4) || elite('sound') ? 'veinheart' : 'smallheart', k = Math.max(1, deep);
    if (by === 'keg' && mat !== 'motherheart') { if (mat === 'veinheart') mat = 'smallheart'; else if (Math.random() < 0.5) k = 0; this.say('THE KEG BROKE HALF OF IT', '#ff9a8a', 1300); }
    if (mat === 'motherheart') { markToday('mother'); this.say('THE MOTHER HEART', '#ff6ad0', 2600); Sfx.play('reward-big'); this.shake(700, 0.012); this.burst(o.x, o.y, 0xff2a9a, 80, 380); }
    else if (by !== 'keg') { this.say(mat === 'veinheart' ? 'A VEIN HEART' : 'THE HEART OF IT', '#ff9aac', 1300); Sfx.play('achievement', { volume: 0.5 }); }
    if (k) this.drop(o.x, o.y, mat, k);
    this.xp += xpAt(this.plan.tier, mat === 'motherheart' ? 90 : 18 + deep * 10); this.tell(deed('vein', 1, this.def.isle)); this.heartsDone++;
    if (can('vein-deep') && !this.plan.guard && !this.room && Math.random() < 0.55) { this.falling = deep + 1; this.say('THE VEIN GOES ON BELOW', '#ffd27a', 2000); } else this.falling = 0;
    if (this.def.home === 'veins' && !this.room && can('vein') && !nodesOf(this).some((q) => q.node.kind === 'heart' && !q.node.hidden) && this.heartsDone >= 1) { this.say('EVERY PIPE IS PLAYED: THE HEART CHAMBER IS OPEN', '#ffe08a', 2600); this.addNode({ kind: 'door', x: o.x, y: o.y, r: 38, n: 1, hp: nodeHp('door', this.plan.tier, 1) * 0.3, tier: this.plan.tier, seed: 5, high: true }); }
  }

  private slay(o: Thing, by: 'hand' | 'keg' | 'rock'): void {
    const m = o.mob!, { x, y } = o, t = this.plan.tier, isle = this.def.isle;
    this.burst(x, y, m.color, 26, 260); this.ring(x, y, o.r * 1.8, m.color, 300);
    o.up = false; this.lie(o); this.things = this.things.filter((q) => q !== o);
    if (by === 'rock') return;
    Sfx.playAt('death-npc', x * 0.8, { volume: 0.6 });
    if (m.kind === 'eater' || m.kind === 'glutton' || m.kind === 'old') {
      const all = Object.entries(m.ate);
      for (const [id, n] of all) this.drop(x, y, id, Math.ceil(n * 1.5));
      if (Math.random() < 0.55 + socketCount('luck') * 0.03) this.drop(x, y, 'eaterhide', 1); if (Math.random() < 0.3 + m.full * 0.03) this.drop(x, y, 'eatertooth', 1);
      this.xp += xpAt(t, 10 + Math.min(20, m.full) * 2); this.shake(260, 0.01); Sfx.playAt('slime-splat', x * 0.8);
      this.tell(deed('eater', 1, isle));
      if (m.full) this.say(`IT HAD EATEN ${m.full}: ${Math.ceil(m.full * 1.5)} BACK`, '#ffe08a', 1700);
      if (m.kind !== 'eater') {
        this.drop(x, y, 'eatertooth', 2); this.drop(x, y, 'eaterhide', 2); for (let i = 0; i < 12; i++) this.drop(x, y, pickOre(floorOres(this.def, this.floor), Math.random), 1);
        this.haul[`crate:item-${m.kind === 'old' ? 'legend' : 'rare'}`] = (this.haul[`crate:item-${m.kind === 'old' ? 'legend' : 'rare'}`] ?? 0) + 1; this.xp += xpAt(t, m.kind === 'old' ? 160 : 70); this.say(m.kind === 'old' ? 'THE OLD GLUTTON IS EMPTY' : 'THE GLUTTON BURSTS', '#ffe08a', 2600); Sfx.play('reward-big'); this.tell(deed('glutton', 1, isle)); if (m.kind === 'old') markToday('oldglutton');
      }
      return;
    }
    if (m.kind === 'guard') { this.fallenGuard(o); return; }
    this.xp += xpAt(t, m.kind === 'sleeper' ? 9 : 4);
    if (m.kind === 'sleeper') { this.drop(x, y, this.def.ores[0][0], 4); this.drop(x, y, this.def.ores[1][0], 1); } else if (Math.random() < 0.5) this.drop(x, y, pickOre(floorOres(this.def, this.floor), Math.random), 1);
  }

  private fallenGuard(o: Thing): void {
    const key = `guard:${this.def.id}:${this.floor}`, first = !deedCount(key), p = this.player, ores = floorOres(this.def, this.floor);
    this.shake(700, 0.016); this.burst(o.x, o.y, o.mob!.guard!.trim, 90, 420); Sfx.play('victory'); this.ring(o.x, o.y, 300, o.mob!.guard!.trim, 700);
    this.say(`${o.mob!.guard!.name.toUpperCase()} IS DOWN`, '#ffe08a', 2800);
    for (let i = 0; i < 8 + Math.floor(this.floor / 3) * 2; i++) this.drop(o.x, o.y, pickOre(ores, Math.random), 1); this.drop(o.x, o.y, ores[1][0], 2); if (Math.random() < 0.35) this.drop(o.x, o.y, 'heartcoal', 1);
    const crate = `crate:${first ? 'item-rare' : Math.random() < 0.3 ? 'treasure-common' : ''}`; if (crate !== 'crate:') this.haul[crate] = (this.haul[crate] ?? 0) + 1;
    if (first) this.haul.marks = (this.haul.marks ?? 0) + 3 + this.floor;
    this.xp += xpAt(this.plan.tier, 45 + this.floor * 4); p.heal(Math.round(p.maxHp * 0.35)); for (const q of mobsOf(this)) if (!q.mob.pet) this.finish(q, 'rock');
    this.mobs.clear(); this.flush(); this.tell(deed(key, 1)); this.findHatch(600, 330);
    for (const q of mobsOf(this)) if (q.mob.pet) this.unchain(q);
  }

  // ── What falls out ───────────────────────────────────────────────────

  drop(x: number, y: number, mat: string, n: number): void { for (let i = 0; i < n && this.loose.length < 140; i++) { const a = Math.random() * 6.28, v = 60 + Math.random() * 130; this.loose.push({ x, y, z: 12, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8, vz: 170 + Math.random() * 110, mat, t: 0, spin: Math.random() * 6 }); } }
  private runLoose(dt: number): void {
    const p = this.player, reach = 118;
    for (const l of this.loose) {
      l.t += dt;
      if (l.z > 0 || l.vz > 0) { l.vz -= 720 * dt; l.z += l.vz * dt; l.x += l.vx * dt; l.y += l.vy * dt; if (l.z <= 0) { l.z = 0; l.vz = l.vz < -90 ? -l.vz * 0.34 : 0; l.vx *= 0.45; l.vy *= 0.45; } }
      l.x = Math.max(BOX.l - 20, Math.min(BOX.r + 20, l.x)); l.y = Math.max(BOX.t - 20, Math.min(BOX.b + 20, l.y));
      for (const b of this.plan.belts) if (l.z <= 0 && Math.abs(l.y - b.y) < 30) { l.x += 64 * b.dir * dt; const end = b.dir > 0 ? b.x + b.w - 34 : b.x + 34; if (!l.crushed && (b.dir > 0 ? l.x >= end : l.x <= end)) { l.crushed = true; Sfx.playAt('anvil', l.x * 0.8, { volume: 0.5 }); this.burst(end, b.y, getMat(l.mat)?.color ?? 0xffffff, 10, 200); for (let i = 0; i < 2; i++) this.loose.push({ ...l, x: end - b.dir * 60, y: b.y, z: 20, vx: -b.dir * (160 + Math.random() * 120), vy: (Math.random() - 0.5) * 200, vz: 260, t: 0.05, crushed: true }); l.t = -99; } }
      const d = Math.hypot(p.x - l.x, p.y - l.y);
      if (l.t > 0.32 && d < reach && p.hp > 0) { const v = 260 + (reach - d) * 7; l.x += ((p.x - l.x) / d) * Math.min(d, v * dt); l.y += ((p.y - l.y) / d) * Math.min(d, v * dt); l.z = Math.max(0, l.z - 60 * dt); }
      if (l.t > 0.25 && d < 32 && p.hp > 0) { this.take(l.mat); l.t = -99; }
    }
    this.loose = this.loose.filter((l) => l.t > -50);
  }
  private take(mat: string): void {
    const m = getMat(mat);
    this.haul[`good:${mat}`] = (this.haul[`good:${mat}`] ?? 0) + 1; this.fresh[mat] = (this.fresh[mat] ?? 0) + 1;
    this.xp += m?.rare ? xpAt(m.tier, 6) : xpAt(m?.tier ?? 1, 2.5);
    this.caught = this.caught > this.t - 0.5 ? this.t : this.t; Sfx.play('shard-gain', { rate: 1 + Math.min(0.9, this.loose.length * 0.01) + Math.random() * 0.1, volume: 0.35 }); this.burst(this.player.x, this.player.y - 20, m?.color ?? 0xffffff, 2, 70);
  }
  /** Told in lumps: every piece by itself would be a save and a toast each. */
  private flush(): void {
    const isle = this.def.isle; let n = 0;
    for (const [id, k] of Object.entries(this.fresh)) { n += k; this.tell(deed(`mined:${id}`, k)); }
    if (n) this.tell(deed('mined', n, isle));
    this.fresh = {};
    if (this.xp >= 1) { const g = Math.round(this.xp * xpOn(isle)); this.paidXp += gain('mining', g).xp; this.xp = 0; }
    const d = SK().dig; if (d) { d.floor = this.floor; d.haul = Object.entries(this.haul).map(([k, v]) => (k === 'marks' ? `marks:${v}` : k.startsWith('crate') ? Array<string>(v).fill(k).join('|') : `${k}:${v}`)); d.hp = this.mult(); keep(); }
  }
  private tell(lines: string[]): void { for (const l of lines) { this.notes.push(l); if (!/^Job: /.test(l)) showToast(this.scene, l, { accent: 0x9dd8ff, y: 560 }); } }
  /** What the haul is multiplied by when it reaches the top. */
  mult(): number {
    const run = this.def.special === 'greed' ? this.floor * 0.16 : can('run') ? Math.max(0, this.floor - this.started + 1 - 3) * 0.08 : 0;
    return bonus('mining') * (1 + tool('pouch') * 0.06) * (1 + 0.05 * socketCount('yield', 'pickaxe')) * yieldOn(this.def.isle) * (1 + run);
  }

  // ── Floors ───────────────────────────────────────────────────────────

  private openFloor(floor: number): void {
    const s = SK(), { player } = this;
    this.floor = floor;
    const rested = Date.now() - (s.left[`mine:${this.def.id}`] ?? 0) > 4 * 3_600_000 && floor === this.started, rng = Phaser.Math.RND.frac.bind(Phaser.Math.RND);
    this.plan = layFloor(this.def, floor, rng, { luck: socketCount('luck', 'pickaxe') * 0.02, rested, falling: this.falling, mother: motherOf()?.id === this.def.id && !doneToday('mother') && floor >= 4 && !isGuardFloor(floor), deepRun: floor - this.started });
    for (const o of [...this.things]) { o.up = false; this.lie(o); }
    this.things = []; this.loose = []; this.hatch = null; this.room = null; this.back = null; this.follow = {}; this.heartsDone = 0; this.t = 0; this.stars = []; this.echoes = [];
    this.mobs?.clear(); this.kegs?.clear();
    this.repaint();
    for (const n of this.plan.nodes) this.addNode(n);
    if (!this.plan.guard) for (const f of this.plan.foes) this.addMob(f.kind, f.x, f.y, { ...(f.shadow ? { shadow: true as const } : {}), ...(f.nose ? { nose: true as const } : {}) });
    else { const g = guardOn(this.def, floor), o = this.addMob('guard', 600, 300, { guard: g, color: g.color }); if (o) o.mob!.cool = 1.6; Sfx.play('boss-intro'); }
    // The one that got away is down here, and so is the Old Glutton now and then.
    if (this.runaway && !this.plan.guard) { const e = this.addMob('eater', 260, 220, { ate: this.runaway.ate, full: this.runaway.full }); if (e) { e.max *= 1.07 ** this.runaway.full; e.hp = e.max; } this.runaway = null; }
    if (can('eater-old') && floor >= 8 && !this.plan.guard && !doneToday('oldglutton') && Math.random() < 0.14) { const o = this.addMob('old', 600, 240, { ate: { [this.def.ores[0][0]]: 14, [this.def.ores[1][0]]: 6, veinheart: 1 }, full: 21 }); if (o) this.scene.time.delayedCall(900, () => this.say('THE OLD GLUTTON', '#ff9a8a', 2600)); }
    if (this.pet) { const o = this.addMob('eater', LIFT.x - 50, LIFT.y + 10, { ate: this.pet.ate, full: this.pet.full, pet: true }); if (o) { o.hp = o.max *= 1.07 ** this.pet.full; this.hush(o); } }
    (player.body as Phaser.Physics.Arcade.Body).reset(LIFT.x, LIFT.y - 8);
    this.liftArmed = false; this.hatchArmed = true; this.liftFill = this.hatchFill = 0;
    this.starAt = this.def.special === 'stars' ? 5 : can('star') && Math.random() < (elite('air') ? 0.5 : 0.25) ? 6 + Math.random() * 16 : 1e9;
    this.caveAt = this.plan.props.length ? 12 + Math.random() * 6 : 1e9; this.groan = 0;
    this.flush();
    this.say(this.plan.guard ? guardOn(this.def, floor).name.toUpperCase() : `FLOOR ${floor}`, this.plan.guard ? '#ff9a8a' : '#ffe9c4', 1700);
    this.seat();
  }
  private seat(): void { if (!this.things.some((o) => o.f === this.api.npc)) { const { npc } = this.api; if (this.present.delete(npc)) this.api.removeEnemy(npc); (npc.body as Phaser.Physics.Arcade.Body).enable = false; npc.setActive(false).setVisible(false).setPosition(-400, -400); } }
  private repaint(): void { this.ground?.destroy(); this.ground = paintFloor(this.scene, this.def, this.plan); }
  private dark(then: () => void): void {
    if (this.busy) return;
    this.busy = true;
    const cam = this.scene.cameras.main;
    Sfx.play('whoosh'); cam.fadeOut(190, 6, 4, 10);
    this.scene.time.delayedCall(220, () => { this.busy = false; if (this.api.gameEnded()) return; then(); cam.fadeIn(260, 6, 4, 10); });
  }
  private findHatch(x: number, y: number): void { this.hatch = { x: Math.max(BOX.l + 20, Math.min(BOX.r - 20, x)), y }; this.hatchFill = 0; this.hatchArmed = Math.hypot(this.player.x - x, this.player.y - y) > 50; if (!this.plan.guard) { Sfx.play('fear-door'); this.tell(deed(`floor:${this.def.id}`, 1)); } this.ring(x, y, 90, 0xffe08a, 600); }
  private blocked(): string | null { const next = this.floor + 1; return next > this.def.floors ? 'THE BOTTOM' : next >= DEEP_FROM && !can('deep') ? `${needText('deep').toUpperCase()}: PIT PROPS` : null; }

  // ── Rooms behind doors ───────────────────────────────────────────────

  private enterSoon(): void {
    if (this.room || this.back) return;
    const hearts = this.def.home === 'veins' && this.heartsDone > 0 && !nodesOf(this).some((n) => n.node.kind === 'heart'), pick = Math.random(), kind: Room['kind'] = hearts ? 'hearts' : pick < 0.36 ? 'hoard' : pick < 0.68 ? 'choice' : 'rush';
    this.scene.time.delayedCall(350, () => this.dark(() => this.enterRoom(kind)));
  }
  private enterRoom(kind: Room['kind']): void {
    const p = this.player, t = this.plan.tier;
    this.back = { things: this.things, loose: this.loose, plan: this.plan, hatch: this.hatch, player: { x: p.x, y: p.y }, t: this.t };
    for (const o of this.things) this.lie(o);
    this.things = []; this.loose = []; this.mobs.clear(); this.kegs.clear(); this.hatch = null;
    this.plan = { ...this.plan, nodes: [], foes: [], oil: [], belts: [], props: [], guard: false, dark: false, veins: 0 };
    this.room = { kind, left: kind === 'rush' ? 15 : kind === 'hearts' ? 18 : 999, done: false };
    this.repaint(); (p.body as Phaser.Physics.Arcade.Body).reset(LIFT.x, LIFT.y - 8); this.liftArmed = false;
    const ores = floorOres(this.def, this.floor), ore = (x: number, y: number, mat: string, k: NodeSpec['kind'] = 'ore', n = 2): void => { this.addNode({ kind: k, x, y, r: 31, mat, n, hp: nodeHp(k, t, this.floor) * 0.6, tier: t, seed: Math.floor(x + y) }); };
    if (kind === 'hoard') { for (const x of [430, 600, 770]) this.addNode({ kind: 'chest', x, y: 250, r: 30, n: 1, hp: nodeHp('chest', t, 1), tier: t, seed: x }); for (let i = 0; i < 4; i++) this.addMob(this.def.foes[i % 3], 360 + i * 160, 380); this.say('SOMEBODY IS STILL HOME', '#ffb08a', 1700); }
    if (kind === 'choice') { for (const x of [380, 600, 820]) this.addNode({ kind: 'chest', x, y: 300, r: 34, n: 2, hp: nodeHp('chest', t, 1), tier: t, seed: x }); this.say('ONE OF THREE', '#ffe08a', 1700); }
    if (kind === 'rush') { for (let i = 0; i < 18; i++) ore(260 + (i % 6) * 136, 200 + Math.floor(i / 6) * 130, pickOre(ores, Math.random)); this.say('THE ROOF WILL NOT HOLD', '#ff9a8a', 1700); }
    if (kind === 'hearts') { for (let i = 0; i < 6; i++) ore(600 + Math.cos(i * 1.047) * 250, 350 + Math.sin(i * 1.047) * 150, i % 3 ? 'smallheart' : 'veinheart', 'ore', 1); this.say('THE HEART CHAMBER', '#ffe08a', 1700); }
    this.tell(deed('room', 1, this.def.isle)); this.seat();
  }
  private leaveRoom(): void {
    const b = this.back;
    if (!b) return;
    for (const l of this.loose) this.take(l.mat);
    for (const o of this.things) { o.up = false; this.lie(o); }
    this.things = b.things; this.loose = b.loose; this.plan = b.plan; this.hatch = b.hatch; this.room = null; this.back = null; this.t = b.t;
    this.mobs.clear(); this.kegs.clear(); this.repaint();
    for (const o of this.things) if (!o.node?.hidden && !(o.node?.kind === 'post' && o.node.lit)) this.stand(o);
    for (const o of mobsOf(this)) if (o.mob.pet) this.hush(o);
    (this.player.body as Phaser.Physics.Arcade.Body).reset(b.player.x, b.player.y); this.liftArmed = false; this.seat();
  }
  private chest(x: number, y: number): void {
    const t = this.plan.tier, big = this.room?.kind === 'choice', roll = Math.random();
    const put = (k: string, n = 1): void => { this.haul[k] = (this.haul[k] ?? 0) + n; };
    this.burst(x, y, 0xffd24a, 40, 300); Sfx.play('reward-big');
    this.drop(x, y, 'relic', big ? 3 : 1); this.drop(x, y, this.def.ores[1][0], big ? 4 : 2); put('coins', (big ? 60 : 24) * t);
    if (big ? roll < 0.5 : roll < 0.2) { put(`crate:${t > 3 ? 'item-epic' : 'item-rare'}`); this.say('A CRATE', '#ffe08a', 1200); } else if (roll > 0.86) put('orbs', 1);
    this.xp += xpAt(t, 14);
    if (this.room?.kind === 'choice') for (const o of nodesOf(this)) if (o.node.kind === 'chest') { this.burst(o.x, o.y, 0x6a6a74, 16, 160); this.remove(o); }
  }
  /** The rich seam behind the gate: the next tier of ore, three to a piece. */
  private openSeam(x: number, y: number): void {
    const t = this.plan.tier, next = ['', 'boneiron', 'brandsteel', 'duskgold', 'sunsteel', 'sunsteel'][t], gem = ['', 'amber', 'geode', 'onyx', 'prism', 'prism'][t], s = x > 600 ? -1 : 1;
    this.say('THE HIGH SEAM', '#ffe08a', 2000); Sfx.play('unlock'); this.shake(300, 0.008);
    for (let i = 0; i < 7; i++) { const nx = x + s * (30 + Math.floor(i / 2) * 70), ny = y + (i % 2 ? 1 : -1) * (40 + (i % 3) * 36); for (const o of nodesOf(this)) if (!o.node.vein && Math.hypot(o.x - nx, o.y - ny) < 44) { o.x += s * 52; o.node.x = o.x; } this.addNode({ kind: 'ore', x: nx, y: ny, r: 32, mat: i % 4 === 3 ? gem : next, n: 3, hp: nodeHp('ore', Math.min(5, t + 1), 6) * 1.5, tier: Math.min(5, t + 1), seed: i * 91, high: true }); }
  }

  // ── Keys ─────────────────────────────────────────────────────────────

  private key(e: KeyboardEvent): void {
    if (e.repeat || this.busy || this.gone || this.api.gameEnded() || this.player.hp <= 0 || this.scene.sys.isPaused()) return;
    const k = e.key.toLowerCase(), p = this.scene.input.activePointer;
    if (k === 'g') {
      const list = openKegs(), d = list[Math.min(this.kegKind, list.length - 1)];
      if (!d) { this.say(`KEGS: ${needText('keg').toUpperCase()}`, '#c8c0b8', 900); return; }
      if (this.kegsLeft() < d.cost) { Sfx.play('ui-denied'); this.say(matCount('keg') || this.free ? 'THE POUCH IS EMPTY' : 'NO KEGS: MAKE THEM AT A WORKBENCH', '#ff9a8a', 1100); return; }
      for (let i = 0; i < d.cost; i++) { if (this.free > 0) this.free--; else { this.carried--; addMat('keg', -1); } }
      this.kegs.throwAt(d.id as BlastKind, p.worldX, p.worldY);
    } else if (k === 'v') { const n = openKegs().length; if (n > 1) { this.kegKind = (Math.min(this.kegKind, n - 1) + 1) % n; Sfx.play('ui-tab'); this.say(openKegs()[this.kegKind].name.toUpperCase(), '#ffd27a', 800); } }
    else if (k === 't') { if (can('lamp-hood') && tool('lamp') >= 3) { this.dimmed = !this.dimmed; Sfx.play(this.dimmed ? 'ui-toggle-off' : 'ui-toggle-on'); } }
    else if (k === 'b') this.bait();
  }
  private kegsLeft(): number { return this.free + Math.min(this.carried, matCount('keg')); }
  /** Ore for an Eater: on the floor for a wild one, straight in for the one on the chain. */
  private bait(): void {
    if (!can('eater-bait')) { this.say(`BAIT: ${needText('eater-bait').toUpperCase()}`, '#c8c0b8', 900); return; }
    const top = Object.entries(this.haul).filter(([k, n]) => k.startsWith('good:') && n > 0 && !getMat(k.slice(5))?.rare).sort((a, b) => b[1] - a[1])[0], p = this.player;
    if (!top) { this.say('NOTHING TO THROW', '#c8c0b8', 800); return; }
    const mat = top[0].slice(5), held = mobsOf(this).find((o) => o.mob.pet), eaters = mobsOf(this).filter((o) => o.mob.kind === 'eater' && !o.mob.pet).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)), near = eaters[0];
    const spendOne = (): void => { if (!--this.haul[top[0]]) delete this.haul[top[0]]; };
    if (held) { if (held.mob.full >= roomIn(this, held.mob)) { this.say('IT CANNOT HOLD ANY MORE', '#ffb08a', 900); return; } for (let i = 0; i < 2 && (this.haul[top[0]] ?? 0) > 0 && held.mob.full < roomIn(this, held.mob); i++) { spendOne(); this.mobs.swallow(held, null, mat); } this.pet = { ate: held.mob.ate, full: held.mob.full }; return; }
    if (near && can('eater-collar') && tool('collar') && near.mob.baited > 0 && Math.hypot(near.x - p.x, near.y - p.y) < 130) { near.mob.pet = true; near.mob.act = 'idle'; near.hp = near.max; this.pet = { ate: near.mob.ate, full: near.mob.full }; this.hush(near); this.say('ON THE CHAIN: B FEEDS IT', '#ffe08a', 2000); Sfx.play('chain'); return; }
    spendOne(); this.loose.push({ x: p.x, y: p.y, z: 20, vx: 0, vy: 0, vz: 120, mat, t: -2.5, spin: 0 }); Sfx.play('whoosh', { rate: 1.3 });
    const a = this.scene.input.activePointer, l = this.loose[this.loose.length - 1], d = Math.hypot(a.worldX - p.x, a.worldY - p.y) || 1, v = Math.min(300, d * 1.7); l.vx = ((a.worldX - p.x) / d) * v; l.vy = ((a.worldY - p.y) / d) * v; l.vz = 210;
    l.t = -1.2; for (const o of eaters) { o.mob.baited = 8; o.mob.chew = null; o.mob.stay += 6; }
  }
  /** On the chain it is nobody's target. */
  private hush(o: Thing): void { const f = o.f; if (!f) return; this.lie(o); }
  private unchain(o: Thing): void { const m = o.mob!; m.pet = undefined; this.pet = null; m.woke = 0; m.stay = 999; m.cool = 0.6; o.hp = o.max; this.stand(o); this.say('THE CHAIN BREAKS', '#ffb08a', 1700); Sfx.play('chain'); this.shake(200, 0.008); if (m.full >= 10 && can('eater-glutton')) { m.kind = 'glutton'; m.bite *= 1.4; o.r = 50; o.max *= 1.6; o.hp = o.max; } }

  // ── Every frame ──────────────────────────────────────────────────────

  update(_time: number, delta: number): void {
    if (this.gone) return;
    const dt = Math.min(0.05, delta / 1000), p = this.player;
    if (!this.busy) this.t += dt;
    const live = !this.busy && !this.api.gameEnded();
    if (live) {
      this.mobs.update(dt); this.kegs.update(dt); this.runLoose(dt); this.events(dt);
      for (const o of [...this.things]) this.tend(o, dt);
      this.solid(); this.pads(dt);
      if (this.t > this.flushAt || this.flushAt > this.t + 3) { this.flushAt = this.t + 2; this.flush(); }
      if (this.room) this.tendRoom(dt);
      this.swingPick(dt);
    }
    for (const b of this.plan.belts) if (live && Math.abs(p.y - b.y) < 30) p.x += 52 * b.dir * dt;
    this.draw(dt);
  }

  /** Close up, your click swings the pickaxe as well as whatever it does: every element can dig, whatever its click is for. */
  private swingPick(dt: number): void {
    const w = this.swing, a = this.scene.input.activePointer, p = this.player; w.t = Math.min(1, w.t + dt / 0.26);
    if (!a.leftButtonDown() || this.t < w.next || p.hp <= 0) return;
    const aim = Math.atan2(a.worldY - p.y, a.worldX - p.x);
    let best: Thing | null = null, bd = 1e9;
    for (const o of nodesOf(this)) {
      if (o.node.hidden || !o.f || !this.takes(o)) continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y), off = Math.abs(Math.atan2(Math.sin(Math.atan2(o.y - p.y, o.x - p.x) - aim), Math.cos(Math.atan2(o.y - p.y, o.x - p.x) - aim)));
      if (d < 50 + o.r && off < 1.05 && d + off * 40 < bd) { bd = d + off * 40; best = o; }
    }
    if (!best) return;
    w.t = 0; w.ang = Math.atan2(best.y - p.y, best.x - p.x); w.next = this.t + 0.42; best.f!.takeDamage(5); best.shake = 1;
  }

  private tend(o: Thing, dt: number): void {
    if (!o.up) return;
    const n = o.node;
    if (o.hp <= 0) { this.finish(o, 'hand'); return; }
    o.shown += (Math.max(0, o.hp / o.max) - o.shown) * Math.min(1, dt * 12); o.shake = Math.max(0, o.shake - dt * 4);
    if (n) {
      n.cut = n.cut >= 99 ? n.cut : Math.max(0, n.cut - dt);
      if (n.fuse > 0 && (n.fuse -= dt) <= 0) { const { x, y } = o; this.remove(o); this.kegs.blast(x, y, this.kegs.reach * 1.12, 'plain'); return; }
      if (n.kind === 'shadow') { const was = n.solid > 0.5, lit2 = tool('lamp') > 0 && can('shadow-ore') ? this.lamplight(o.x, o.y) : 0; n.solid = Math.max(0, Math.min(1, n.solid + (lit2 > 0.16 ? dt * 1.8 : -dt * 1.2))); if (!was && n.solid > 0.5) { Sfx.playAt('crystal-chime', o.x * 0.8, { rate: 0.7, volume: 0.5 }); this.ring(o.x, o.y, o.r * 1.5, 0xb48aff, 300); } }
      if (n.kind === 'star') n.heat = Math.max(0, n.heat - dt / 18);
      if (n.kind === 'sleeper' && this.plan.dark && !this.dimmed && tool('lamp') && this.lamplight(o.x, o.y) > 0.5) { n.lit += dt; if (n.lit > 1.1) { this.wakeUp(o); return; } }
      if (n.drift || n.vx || n.vy) this.float(o, dt);
      // A living vein draws back from you, unless a blast has cut it.
      if (n.vein?.living && n.cut <= 0) { const p = this.player, d = Math.hypot(o.x - p.x, o.y - p.y); if (d < 190 && d > 1) { o.x = Math.max(BOX.l, Math.min(BOX.r, o.x + ((o.x - p.x) / d) * 34 * dt)); o.y = Math.max(BOX.t, Math.min(BOX.b, o.y + ((o.y - p.y) / d) * 34 * dt)); } }
      if (n.hidden) return;
    } else if (o.mob!.baited > 0) o.mob!.baited -= dt;
    const f = o.f;
    if (!f) return;
    f.maxHp = BODY_HP; f.hp = Math.max(1, (o.hp / o.max) * BODY_HP); f.shieldHp = 0;
    (f.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    const up = o.mob ? o.mob.z * 0.5 : 0, r = Math.min(31, o.r); if (o.mob && Math.abs((f.body as Phaser.Physics.Arcade.Body).radius - r) > 2) (f.body as Phaser.Physics.Arcade.Body).setCircle(r, 32 - r, 32 - r);
    if (f.x !== o.x || f.y !== o.y - up) f.setPosition(o.x, o.y - up);
  }
  private float(o: Thing, dt: number): void {
    const n = o.node!; n.vx += Math.sin(this.t + n.seed) * 4 * dt; n.vy += Math.cos(this.t * 0.8 + n.seed) * 4 * dt; n.vx *= 1 - 0.5 * dt; n.vy *= 1 - 0.5 * dt; o.x += n.vx * dt; o.y += n.vy * dt;
    if (o.x < BOX.l || o.x > BOX.r) { n.vx *= -0.8; o.x = Math.max(BOX.l, Math.min(BOX.r, o.x)); } if (o.y < BOX.t || o.y > BOX.b) { n.vy *= -0.8; o.y = Math.max(BOX.t, Math.min(BOX.b, o.y)); }
    for (const q of nodesOf(this)) if (q !== o && q.node.drift && q.node.kind === 'ore' && Math.hypot(q.x - o.x, q.y - o.y) < (q.r + o.r) * 0.82 && Math.hypot(n.vx - q.node.vx, n.vy - q.node.vy) > 40 && o.up) {
      // Two become one, worth more than both.
      q.node.n = Math.min(12, q.node.n + n.n + 1); if (getMat(n.mat ?? '')!.tier * 10 + +(getMat(n.mat ?? '')!.look === 'gem') > getMat(q.node.mat ?? '')!.tier * 10 + +(getMat(q.node.mat ?? '')!.look === 'gem')) q.node.mat = n.mat;
      q.r = Math.min(52, q.r + 5); q.max += o.max * 0.35; q.hp = Math.min(q.max, q.hp + o.max * 0.2); q.node.vx = (q.node.vx + n.vx) / 2; q.node.vy = (q.node.vy + n.vy) / 2; this.ring(q.x, q.y, q.r * 2, 0xa8c0ff, 400); this.burst(q.x, q.y, 0xffffff, 14, 200); Sfx.playAt('crystal-chime', q.x * 0.8, { rate: 0.8 + q.node.n * 0.06 }); this.say(`KNOCKED TOGETHER: ${q.node.n}`, '#c0d0ff', 900); if (n.hatch) q.node.hatch = true; this.remove(o); return;
    }
  }
  /** Rock is rock: you walk round it. A dash goes over. */
  private solid(): void {
    const p = this.player, b = p.body as Phaser.Physics.Arcade.Body;
    // The walls of the mine stand further in than the arena's own.
    p.x = Math.max(BOX.l - 26, Math.min(BOX.r + 26, p.x)); p.y = Math.max(BOX.t - 30, Math.min(BOX.b + 22, p.y));
    if (b.speed > 420) return;
    for (const o of this.things) { if (!o.up || !o.node || o.node.hidden || o.node.kind === 'star') continue; const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy) || 1, want = o.r * 0.82 + 11; if (d < want) { const k = Math.min(want - d, 5); p.x += (dx / d) * k; p.y += (dy / d) * k; } }
  }

  private events(dt: number): void {
    const near = (): { x: number; y: number } => ({ x: BOX.l + 60 + Math.random() * (BOX.r - BOX.l - 120), y: BOX.t + 40 + Math.random() * (BOX.b - BOX.t - 120) });
    if (this.room) return;
    if (this.t > this.starAt) { this.stars.push({ ...near(), t: 1.7 }); this.starAt = this.def.special === 'stars' ? this.t + 11 + Math.random() * 8 : 1e9; Sfx.play('space-slash', { volume: 0.5 }); }
    for (const s of this.stars) { s.t -= dt; if (s.t > 0) continue; this.shake(360, 0.014); Sfx.playAt('meteor', s.x * 0.8); this.burst(s.x, s.y, 0x8af0ff, 50, 380); this.ring(s.x, s.y, 130, 0x8af0ff, 500); this.smash(s.x, s.y, 108, 1.2); if (Math.hypot(this.player.x - s.x, this.player.y - s.y) < 92) this.hurt(40 * (0.5 + this.plan.tier * 0.15)); for (const m of mobsOf(this)) if (!m.mob.pet && Math.hypot(m.x - s.x, m.y - s.y) < 110) m.hp -= m.mob.guard ? m.max * 0.08 : m.max; const o = this.addNode({ kind: 'star', x: s.x, y: s.y, r: 27, mat: 'starmetal', n: 1, hp: nodeHp('star', this.plan.tier, this.floor), tier: Math.min(2, this.plan.tier), seed: 1 }); o.node!.heat = 1; }
    this.stars = this.stars.filter((s) => s.t > 0);
    if (this.t > this.caveAt) { if (this.groan <= 0) { this.groan = 2.1; this.say('THE ROOF IS COMING DOWN', '#ffd27a', 1400); Sfx.play('quake'); this.shake(1900, 0.004); } this.groan -= dt; if (this.groan <= 0) { this.mobs.rain(26, 30 * (0.5 + this.plan.tier * 0.15), false, this.plan.props); this.caveAt = this.t + (this.def.special === 'props' ? 17 : 30) + Math.random() * 6; } }
  }
  private echo(x: number, y: number): void {
    const loud = this.def.special === 'echo';
    if (!loud && !can('sound')) return;
    this.echoes.push({ x, y, t: 0, r: loud ? 340 : 270 }); this.ring(x, y, loud ? 340 : 270, 0x7affea, 900);
    for (const n of nodesOf(this)) if (n.node.hidden && Math.hypot(n.x - x, n.y - y) < (loud ? 340 : 270)) this.reveal(n);
  }
  private reveal(n: Thing): void { n.node!.hidden = undefined; this.stand(n); this.ring(n.x, n.y, 60, 0x7affea, 500); this.burst(n.x, n.y, this.def.look.rock, 12, 180); Sfx.playAt('sonic-pulse', n.x * 0.8, { rate: 1.4, volume: 0.5 }); }
  private tendRoom(dt: number): void {
    const r = this.room!; r.left -= dt;
    if (r.done) return;
    if (r.left <= 0) { r.done = true; this.say('OUT', '#ff9a8a', 900); this.shake(600, 0.014); Sfx.play('quake'); this.dark(() => this.leaveRoom()); }
    else if (!nodesOf(this).length && !this.loose.length) { r.done = true; this.dark(() => this.leaveRoom()); }
  }

  private pads(dt: number): void {
    const p = this.player, up = Math.hypot(p.x - LIFT.x, p.y - LIFT.y) < 42, h = this.hatch, down = !!h && Math.hypot(p.x - h.x, p.y - h.y) < 40;
    if (!up) { this.liftArmed = true; this.liftFill = Math.max(0, this.liftFill - dt * 3); } else if (this.liftArmed && p.hp > 0) { this.liftFill += dt / (this.room ? 0.4 : USE * 1.5); if (this.liftFill >= 1) { this.liftFill = 0; this.liftArmed = false; if (this.room) { this.room.done = true; this.dark(() => this.leaveRoom()); return; } const held = mobsOf(this).find((o) => o.mob.pet); if (held && held.mob.full) { this.unchain(held); return; } this.surface(); return; } }
    if (!down) { this.hatchArmed = true; this.hatchFill = Math.max(0, this.hatchFill - dt * 3); } else if (this.hatchArmed && p.hp > 0 && !this.blocked()) { this.hatchFill += dt / USE; if (this.hatchFill >= 1) { this.hatchFill = 0; for (const l of this.loose) this.take(l.mat); this.dark(() => this.openFloor(this.floor + 1)); } }
  }

  // ── Out ──────────────────────────────────────────────────────────────

  private result(alive: boolean): DigOver {
    if (alive) for (const l of this.loose) if (Math.hypot(l.x - this.player.x, l.y - this.player.y) < 240) this.take(l.mat);
    this.flush();
    return { site: this.def.id, floor: this.floor, alive, haul: this.haul, mult: this.mult() * (wears('mining') ? 1.1 : 1), xp: this.paidXp, notes: this.notes, area: this.hub.area, pos: this.hub.pos, floors: this.floor - this.started + 1 };
  }
  private surface(): void { if (this.gone) return; this.gone = true; this.busy = true; Sfx.play('gear-turn'); this.api.leave({ from: 'dig', dig: this.result(true) }); }
  finishRun(won: boolean): HubReturn { this.gone = true; return { from: 'dig', dig: this.result(won) }; }

  // ── For the parts ────────────────────────────────────────────────────

  burst(x: number, y: number, c: number, n: number, v: number): void { for (let k = 0; k < n && this.chips.length < 420; k++) { const a = Math.random() * 6.28, q = v * (0.3 + Math.random()); this.chips.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 90, life: 0.35 + Math.random() * 0.5, c: mix(c, 0xffffff, Math.random() * 0.4), s: 2 + Math.random() * 4 }); } }
  ring(x: number, y: number, r: number, c: number, ms = 380): void { this.rings.push({ x, y, r, c, t: 0, len: ms / 1000 }); }
  shake(ms: number, k: number): void { this.scene.cameras.main.shake(ms, k * 0.8); }
  hurt(n: number): void { const p = this.player; if (p.hp > 0 && !this.busy) { p.takeDamage(Math.round(n)); this.blowHurt = 1; } }
  get lampR(): number { const l = tool('lamp'), on = can('lamp') ? l : 0; return this.dimmed ? DIM_R : LAMP_R[Math.min(4, on)]; }
  lamplight(x: number, y: number): number { const r = this.lampR, d = Math.hypot(this.player.x - x, this.player.y - y); return Math.max(0, 1 - d / r); }
  say(s: string, color = '#ffe9c4', ms = 1500): void { const { scene } = this; scene.tweens.killTweensOf(this.note); this.note.setText(s).setColor(color).setAlpha(1).setScale(1.25); scene.tweens.add({ targets: this.note, scale: 1, duration: 200, ease: 'Back.easeOut' }); scene.tweens.add({ targets: this.note, alpha: 0, delay: ms, duration: 380 }); }

  // ── Drawing ──────────────────────────────────────────────────────────

  private draw(dt: number): void {
    const { under, g, over, t } = this, p = this.player;
    under.clear(); g.clear(); over.clear();
    drawBelts(under, this.plan, t); this.kegs.drawGround(under, t);
    drawLift(under, LIFT.x, LIFT.y, this.liftFill, t, this.def.look.glow); if (this.hatch) drawHatch(under, this.hatch.x, this.hatch.y, this.hatchFill, t, !!this.blocked());
    for (const s of this.stars) { const k = 1 - s.t / 1.7; under.fillStyle(0x4ac0ff, 0.1 + k * 0.2); under.fillEllipse(s.x, s.y, 200, 168); under.lineStyle(3, 0x8af0ff, 0.5 + k * 0.5); under.strokeEllipse(s.x, s.y, 200 * (2 - k), 168 * (2 - k)); const x = s.x + s.t * 330, y = s.y - s.t * 620; for (let i = 0; i < 10; i++) { over.fillStyle([0xffffff, 0x8af0ff, 0x4a8aff][i % 3], 0.8 - i * 0.07); over.fillCircle(x + i * 13, y - i * 25, 19 - i * 1.6); } }
    this.mobs.drawGround(under, t);
    for (const q of this.plan.props) drawProp(g, q.x, q.y, t, this.groan > 0 || this.mobs.falls.length > 12);
    const glints = new Set<Thing>(); for (const id of new Set(nodesOf(this).map((n) => n.node.vein?.id).filter((x): x is number => x !== undefined))) { const n = this.nextOf(id); if (n) glints.add(n); }
    for (const l of this.loose) { g.fillStyle(0x000000, 0.3); g.fillEllipse(l.x, l.y + 7, 17, 6); drawMat(g, l.mat, l.x, l.y - l.z, 9.5, t); }
    let tag = '';
    for (const o of [...this.things].sort((a, b) => a.y - b.y)) {
      if (!o.up) continue;
      if (o.node) {
        if (o.node.hidden) { if (o.node.kind === 'door' && can('lamp-brass') && tool('lamp') >= 2 && this.lamplight(o.x, o.y) > 0.05) { g.lineStyle(3, 0xffd27a, 0.35 + Math.sin(t * 4) * 0.2); g.strokeRoundedRect(o.x - 24, o.y - 36, 48, 62, 14); if (this.lamplight(o.x, o.y) > 0.55) this.reveal(o); } continue; }
        const locked = o.node.kind === 'gate' && !can(this.def.high) ? needText(this.def.high) : null;
        drawNode(g, this.def, o, t, glints.has(o), this.sealed(o), locked);
        if (o.node.kind === 'gate' && Math.hypot(o.x - p.x, o.y - p.y) < 170) { tag = locked ? `The high seam. Needs ${locked}.` : 'The high seam. Break the gate.'; this.tag.setPosition(Math.min(W - 120, o.x), o.y - 78); }
      } else { if (o.mob!.pet) drawChain(g, p.x, p.y, o.x, o.y + o.r * 0.6); drawMob(g, this.def, o, t, this.lamplight(o.x, o.y) * 2); if (o.mob!.kind === 'eater' && o.mob!.full) { const k = o.mob!.full / roomIn(this, o.mob!); g.lineStyle(4, 0x120d12, 0.7); g.strokeCircle(o.x, o.y - o.r - 18, 8); g.lineStyle(3, k > 0.79 ? 0xff5a4a : 0xffd27a, 1); g.beginPath(); g.arc(o.x, o.y - o.r - 18, 8, -1.57, -1.57 + 6.28 * Math.min(1, k)); g.strokePath(); } }
    }
    if (this.hatch && this.blocked() && Math.hypot(this.hatch.x - p.x, this.hatch.y - p.y) < 130) { tag = this.blocked()!; this.tag.setPosition(this.hatch.x, this.hatch.y - 46); }
    if (this.tag.text !== tag) this.tag.setText(tag);
    if (this.swing.t < 1) { const k = 1 - (1 - this.swing.t) ** 3, a = this.swing.ang + (Math.cos(this.swing.ang) < 0 ? 1 : -1) * (1.5 - 2.1 * k); drawSwing(over, p.x, p.y, a, tool('pickaxe'), 1 - Math.max(0, this.swing.t - 0.75) * 4); }
    this.kegs.draw(g, t); this.mobs.drawAir(over, t);
    for (const c of this.chips) { c.life -= dt; c.vy += 430 * dt; c.x += c.vx * dt; c.y += c.vy * dt; g.fillStyle(c.c, Math.max(0, Math.min(1, c.life * 3))); g.fillTriangle(c.x - c.s, c.y + c.s * 0.6, c.x + c.s, c.y + c.s * 0.4, c.x + c.s * 0.2, c.y - c.s); }
    this.chips = this.chips.filter((c) => c.life > 0);
    for (const r of this.rings) { r.t += dt; const k = Math.min(1, r.t / r.len), q = 1 - (1 - k) ** 2; over.lineStyle(7 * (1 - k) + 1, r.c, 1 - k); over.strokeEllipse(r.x, r.y, r.r * 2 * q, r.r * 1.8 * q); } this.rings = this.rings.filter((r) => r.t < r.len);
    for (const e of this.echoes) e.t += dt; this.echoes = this.echoes.filter((e) => e.t < 3.4);
    if (this.kegs.flash > 0.01) { over.fillStyle(0xffe0a0, this.kegs.flash * 0.14); over.fillRect(0, 0, W, H); }
    this.lights(dt); this.drawHud(t);
  }
  private lights(dt: number): void {
    const p = this.player, l: Light[] = [{ x: p.x, y: p.y, r: this.lampR * (1 + Math.sin(this.t * 7) * 0.012) }, { x: LIFT.x, y: LIFT.y - 20, r: 120, a: 0.7 }];
    if (this.hatch) l.push({ x: this.hatch.x, y: this.hatch.y, r: 84, a: 0.7 });
    for (const f of this.kegs.fires.slice(0, 24)) l.push({ x: f.x, y: f.y, r: f.r * 2.1, a: 0.5 }); for (const k of this.kegs.kegs) l.push({ x: k.x, y: k.y, r: 100, a: 0.6 }); for (const b of this.mobs.bolts.slice(0, 20)) l.push({ x: b.x, y: b.y, r: 44, a: 0.6 }); for (const e of this.echoes) l.push({ x: e.x, y: e.y, r: e.r * Math.min(1, e.t * 2.4), a: Math.max(0, 1 - e.t / 3.4) * 0.75 });
    for (const o of this.things) { const k = o.node?.kind; if (k === 'post' && o.node!.lit > 0) l.push({ x: o.x, y: o.y - 20, r: 230 }); else if (k === 'star' || k === 'heart') l.push({ x: o.x, y: o.y, r: 80, a: 0.6 }); else if (o.mob && !o.mob.under && !o.mob.shadow) l.push({ x: o.x, y: o.y, r: o.r * (o.mob.guard ? 4.4 : 1.7), a: o.mob.guard ? 0.8 : 0.35 }); }
    if (this.kegs.flash > 0) l.push({ x: W / 2, y: H / 2, r: 900, a: this.kegs.flash * 0.7 });
    this.light.update(this.plan.dark && !this.room ? 0.93 : 0, this.def.special === 'echo' ? '#02080c' : '#050308', l, dt);
  }

  private drawHud(t: number): void {
    const { hud } = this, boss = mobsOf(this).find((o) => o.mob.guard || o.mob.kind === 'old'), run = this.def.special === 'greed' ? this.floor * 16 : can('run') ? Math.max(0, this.floor - this.started - 2) * 8 : 0;
    hud.clear();
    const s = this.room ? (this.room.left < 100 ? `${Math.ceil(this.room.left)}` : 'A BURIED ROOM') : boss ? (boss.mob.kind === 'guard' ? boss.mob.guard!.name.toUpperCase() : boss.mob.kind === 'old' ? 'THE OLD GLUTTON' : 'GLUTTON') : `${this.def.name.replace(/^the /, '').toUpperCase()}   FLOOR ${this.floor}${run ? `   HAUL +${run}%` : ''}`;
    if (this.title.text !== s) this.title.setText(s);
    if (boss) { hud.fillStyle(0x0b0812, 0.9); hud.fillRoundedRect(W / 2 - 234, 88, 468, 17, 7); hud.fillStyle(boss.hp < boss.max / 2 ? 0xff4a3a : 0xffa04a, 1); hud.fillRoundedRect(W / 2 - 231, 91, Math.max(8, 462 * boss.shown), 11, 5); hud.fillStyle(0xffffff, 0.25); hud.fillRect(W / 2 - 226, 93, Math.max(2, 450 * boss.shown), 3); }
    // The haul, down the left; what is in the pouch, on the right.
    const list = Object.entries(this.haul).filter(([k]) => k.startsWith('good:')).sort((a, b) => (getMat(b[0].slice(5))?.sell ?? 0) - (getMat(a[0].slice(5))?.sell ?? 0)).slice(0, 12);
    list.forEach(([k, n], i) => { const y = 128 + i * 33; hud.fillStyle(0x0b0812, 0.62); hud.fillRoundedRect(8, y - 14, 76, 28, 9); drawMat(hud, k.slice(5), 24, y, 11, t); const c = (this.counts[i] ??= this.scene.add.text(42, y, '', { fontFamily: FONT_DISPLAY, fontSize: '16px', color: '#fff4dc', stroke: '#120d12', strokeThickness: 4 }).setOrigin(0, 0.5).setDepth(22)); const s2 = String(n); if (c.text !== s2) { c.setText(s2).setScale(1.5); this.scene.tweens.add({ targets: c, scale: 1, duration: 180 }); } });
    for (let i = list.length; i < this.counts.length; i++) this.counts[i].setText('');
    const kinds = openKegs(), lines: string[] = [];
    if (kinds.length) { const d = kinds[Math.min(this.kegKind, kinds.length - 1)]; hud.fillStyle(0x0b0812, 0.62); hud.fillRoundedRect(W - 74, 570, 62, 62, 12); drawKeg(hud, W - 43, 604, 19, d.band, d.wood); lines.push(`G  ${d.name}  ${this.kegsLeft()}${d.cost > 1 ? ` (uses ${d.cost})` : ''}`); if (kinds.length > 1) lines.push('V  another kind'); }
    if (can('eater-bait')) lines.push(mobsOf(this).some((o) => o.mob.pet) ? 'B  feed it' : 'B  throw ore'); if (can('lamp-hood') && tool('lamp') >= 3) lines.push(`T  lamp ${this.dimmed ? 'dim' : 'up'}`);
    const h = lines.join('\n'); if (this.hint.text !== h) this.hint.setText(h);
    const up = this.room ? 'BACK' : 'UP, WITH THE HAUL'; if (this.liftText.text !== up) this.liftText.setText(up); void KEGS; void this.blowHurt;
  }
}
