import Phaser from 'phaser';
import { type Fighter, splashOf } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { CodeUi } from './CodeUi';
import {
  ACTIONS, APP_H, APP_W, CODEX_CHANGES, CODEX_STEP, DRAWBACKS, EDIT_MS, IF_MAX, TERM_H, TERM_W, EFFECT_IDS, EffectId, MOD, MODIFIERS, MOD_NAMES, MOD_SLOTS, ModDef, ModSlot, ModSlots,
  StatId, TRIGGER_IDS, TriggerId, actionDef, decodeMods, effectDef, encodeMods, modCooldown, randomMod, triggerDef,
} from './CodeDefs';
import { CD, CodeAvatar, drawBeam, drawBolt, drawFirewall, drawGlyphs, drawRedBlock, drawSlash, rnd } from './CodeVisuals';
import { drawCodexApp, drawEditor, drawIfApp, drawTerminalIdle } from './CodeApps';

const BOTH: Owner[] = ['player', 'npc'];

export const CODE_ELEMENT_ID = 'code';
export const CODE_ID = { click: 'cde-blast', e: 'cde-if', r: 'cde-codex', f: 'cde-quit', q: 'cde-mod' };

// ── Passive: Terminal ─────────────────────────────────────────────────────────
const TERM_TICK = 500;
const TERM_DMG = 5;
const DRAG_SPEED = 70;
const BOT_DRAG_SPEED = 55;

// ── Click: Code Blast ─────────────────────────────────────────────────────────
const BLAST_DMG = 16;
const BLAST_SPEED = 520;
const BLAST_LIFE = 1400;
const BLAST_R = 6;
const FRAG_DMG = 10;
const FRAG_SPREAD = 0.26;
const LOOP_DMG = 14;
const LOOP_BOUNCES = 3;
const LOOP_SPEED = 480;
const LOOP_LIFE = 3200;
const BAD_DMG = 34;
const BAD_DELAY = 2000;
const BAD_SPEED = 1100;
const DUPE_DMG = 7;
const DUPE_GAP = 100;
const SPLICE_DMG = 20;
const SPLICE_RANGE = 260;
const SPLICE_HALF = 0.44;
const SPLICE_MS = 260;
const CLICK_CD = [500, 550, 900, 550, 700];
const MOD_SWAP_MS = 650;

// ── E: If[] ───────────────────────────────────────────────────────────────────
const IF_RATE = 2000;
const IF_TICK = 4000;
const IF_NEAR = 150;
const E_CD = 4000;
const IF_HEAL = 8;
const IF_SHIELD = 20;
/** If[] shields top you up to this and no further, however many statements fire. */
const IF_SHIELD_CAP = 60;
const IF_HASTE = 1.3;
const IF_HASTE_MS = 2000;
const IF_SLOW = 0.7;
const IF_SLOW_MS = 2000;
const IF_PULSE = 20;
const IF_MOVE = 80;
const IF_KNOCK = 120;

// ── R: Codex ──────────────────────────────────────────────────────────────────
const CODEX_MS = 15000;
const CODEX_CAP = 0.6;
const CODEX_WINDOW = 1500;
const R_CD = 12000;

// ── F: Force Quit ─────────────────────────────────────────────────────────────
const QUIT_CD = 9000;
/** The red block runs along the aim: 180 long (it starts 15px out, like the original 90-long one). */
const QUIT_W = 180;
const QUIT_H = 60;
const QUIT_AHEAD = 105;
const QUIT_DMG = 24;
const APP_BOOM_DMG = 40;

// ── Q: Mod Editor ─────────────────────────────────────────────────────────────
const BOT_EDIT_MS = 5000;
const MOD_MS = 50000;
const LANCE_LEN = 520;
const LANCE_W = 14;
const LANCE_DMG = 45;
const FORK_DMG = 18;
const WALL_MS = 4000;
const WALL_HALF = 65;
const HEAP_HEAL = 35;
const HEAP_MS = 3000;
const BLINK_MAX = 320;
const OVERCLOCK_MS = 4000;
const OVERCLOCK_MULT = 1.4;
const NULL_R = 110;
const NULL_DMG = 30;
const NULL_RANGE = 300;
const NULL_SILENCE = 1000;
const STACK_SHIELD = 40;
const BOUNCE_DMG = 25;
const LEAK_DPS = 6;
const LEAK_MS = 5000;
const LEAK_RANGE = 450;
const WINDUP_MS = 2000;
const SELF_HIT = 15;
const REVERSE_MS = 2000;
const SELF_SLOW = 0.5;
const SELF_SLOW_MS = 3000;
const DRAIN_FRAC = 0.2;
const FEED_ULT = 15;
const FIZZLE = 0.35;

// Focuses
/** Daemon: more statements, looping sooner, but weak at keeping him alive (so ten heals never outrun six). */
const DAEMON_IFS = 5;
const DAEMON_RATE = 1500;
const DAEMON_SUSTAIN = 0.5;
const DAEMON_CLICK = 1.35;
/** Mainframe: the terminal as a weapon, and as a lens for his own shots. */
const MAIN_TERM_DMG = 9;
const MAIN_DRAG = 160;
const MAIN_BOT_DRAG = 125;
const MAIN_BLAST = 1.5;
const MAIN_IFS = 1;
const MAIN_QUIT_CD = 13000;
/** Segfault: apps are bombs, and a Codex crash is one. */
const SEG_BOOM_DMG = 60;
const SEG_REACH = 80;
const SEG_CODEX_CD = 8000;
const SEG_BLAST = 0.75;
const APP_REACH = 30;

interface Pt { x: number; y: number }
export interface Term {
  x: number; y: number; w: number; h: number;
  log: string[]; burnAt: number; crashAt: number; boomAt: number;
  sentAt: number; sentX: number; sentY: number; tx: number; ty: number;
}
export interface IfStmt { trig: TriggerId; fx: EffectId[]; lastAt: number; flashAt: number }
export interface Draft { slot: number; trig: TriggerId | null; fx: EffectId[] }
export interface Editor { start: number; until: number; slots: ModSlots; bot: boolean; doneAt: number; sim: boolean }
export type App = 'none' | 'if' | 'codex';
interface Side {
  readyAt: Record<string, number>;
  mod: number; prevMod: number; modAt: number;
  term: Term | null;
  app: App;
  ifs: IfStmt[];
  draft: Draft | null;
  tickAt: number;
  codexPick: number;
  codexChanges: number;
  codexTarget: Fighter | null;
  editor: Editor | null;
  invSet: boolean;
  hasteUntil: number;
}
const makeSide = (): Side => ({
  readyAt: {}, mod: 0, prevMod: 0, modAt: -1e9, term: null, app: 'none', ifs: [], draft: null, tickAt: 0,
  codexPick: -1, codexChanges: 0, codexTarget: null, editor: null, invSet: false, hasteUntil: 0,
});

interface Bolt {
  owner: Owner; x: number; y: number; vx: number; vy: number; r: number; dmg: number; color: number;
  bounces: number; aimHome: boolean; until: number; homing: boolean; seed: number; src: 'blast' | 'mod'; hot?: boolean;
}
interface Pending { owner: Owner; x: number; y: number; at: number; seed: number }
interface Burst { owner: Owner; at: number }
interface Slash { owner: Owner; x: number; y: number; ang: number; born: number; seed: number }
interface Fx {
  kind: 'block' | 'boom' | 'beam' | 'ring' | 'blink' | 'fizzle' | 'leak';
  owner: Owner; x: number; y: number; x2: number; y2: number; ang: number; r: number; born: number; ms: number; color: number;
}
interface StatEdit { abilityId: string; stat: StatId; delta: number; until: number }
interface ModEntry { slot: ModSlot; def: ModDef; readyAt: number }
interface ModState { codeOwner: Owner; until: number; slots: Map<string, ModEntry> }
interface Windup { f: Fighter; owner: Owner; abilityId: string; def: ModDef; at: number; x: number; y: number }
interface Wall { owner: Owner; x1: number; y1: number; x2: number; y2: number; until: number }
interface Push { f: Fighter; dx: number; dy: number; born: number; ms: number; done: number }
interface Dot { owner: Owner; t: Fighter; until: number; next: number }
interface Hot { f: Fighter; until: number; next: number; per: number }
interface HuskMod { until: number; slow: number; out: number }

/**
 * Code (element id `code`) — a green-and-black being with drifting code and floating screens.
 *
 * Passive, the Terminal: a translucent screen on the field (one per Code fighter) that burns anyone
 * under it, its owner too. Press on it to drag it slowly toward the cursor (that press never fires).
 * It hosts the apps: If[] (E — Scratch-like `if (trigger) { effects }`, up to 3, run all round) and
 * the Codex (R — ±20% edits to the enemy's per-ability damage / cooldown / speed / size for 15s,
 * crashing after 5). The Mod Editor (Q) turns it screen-wide: 30s to give the enemy's E, R and F a
 * new action plus drawbacks for 50s, through `Fighter.abilityOverride`.
 *
 * Codex edits ride three generic Fighter hooks: `abilityCooldownMults` (cooldown), and — because
 * projectiles do not remember which ability made them — a 1.5s window opened by the edited
 * ability's cast: shared-group projectiles that fighter adds during it are rescaled (damage, speed,
 * size), and every hit naming it as `source` meanwhile is multiplied (`codeOutgoingMult`).
 *
 * Online: the Code's sim decides its hits (attacker-authoritative). Victim-side effects travel as
 * relays (`cdx-`): `tm:x:y` terminal, `ap:<app>` app open/closed, `md:n` modifier, `ed:1|0` editor,
 * `cx:<ability>:<stat>:<±1>` a Codex edit, `mod:<enc>` the mods (installed on the victim's own sim,
 * where the victim casts them), `ma:<action>:<x>:<y>` a mod action (back to the Code for visuals),
 * `fq` Force Quit (interrupt + detonate own apps), `kb:<ang>:<px>`, `sl:<pct>:<ms>`, `uc:<n>`, `tg:x:y`.
 */
export class CodeKit implements KitModule {
  readonly id = CODE_ELEMENT_ID;
  private api: KitArenaApi;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private floorGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private termUi: CodeUi | null = null;
  private editorUi: CodeUi | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private bolts: Bolt[] = [];
  private pendings: Pending[] = [];
  private bursts: Burst[] = [];
  private slashes: Slash[] = [];
  private fx: Fx[] = [];
  private stats = new Map<Fighter, StatEdit[]>();
  private windows = new Map<Fighter, { abilityId: string; until: number }>();
  private cdTouched = new Map<Fighter, Set<string>>();
  private outTouched = new Set<Fighter>();
  private seenProj = new WeakSet<object>();
  private mods = new Map<Fighter, ModState>();
  private overrides = new Map<Fighter, (abilityId: string, ctx: CastContext) => boolean | undefined>();
  private windups: Windup[] = [];
  private walls: Wall[] = [];
  private pushes: Push[] = [];
  private dots: Dot[] = [];
  private hots: Hot[] = [];
  private slows = new Map<Fighter, { mult: number; until: number }>();
  private reversed = new Map<Fighter, number>();
  private overclock = new Map<Fighter, number>();
  private huskMods = new Map<Fighter, HuskMod>();
  private slowTouched = new Set<Fighter>();
  private listeners = new Map<Fighter, { cast: (id: string) => void; dmg: (n: number) => void }>();
  private botTermGoal: Pt | null = null;
  private lDown = false;
  private rDown = false;
  private pressMode: 'none' | 'ui' | 'drag' | 'fire' = 'none';
  private barsMode = '';
  private t = 0;

  constructor(api: KitArenaApi) {
    this.api = api;
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  get now(): number { return this.api.scene.time.now; }
  side(owner: Owner): Side { return this.sides[owner]; }
  fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private other(owner: Owner): Owner { return owner === 'player' ? 'npc' : 'player'; }
  private ownerOfFighter(f: Fighter): Owner | null { return f === this.api.player ? 'player' : f === this.api.npc ? 'npc' : null; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }
  private col(owner: Owner): (c: number) => number { return (c) => this.api.color(owner, c); }

  isCode(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === CODE_ELEMENT_ID : this.api.npcElementId === CODE_ELEMENT_ID;
  }

  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  /** The one the Codex reads and the Mod Editor rewrites: the other duellist, or the nearest husk. */
  opponent(owner: Owner): Fighter | null {
    if (this.api.isInvasion) {
      const f = this.fighter(owner);
      return this.nearest(this.targetsOf(owner), f.x, f.y);
    }
    const o = this.fighter(this.other(owner));
    return this.alive(o) ? o : null;
  }

  private ready(owner: Owner, key: string): boolean { return this.now >= (this.side(owner).readyAt[key] ?? 0); }
  private spend(owner: Owner, key: string, ms: number): void { this.side(owner).readyAt[key] = this.now + ms; }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private focus(owner: Owner, name: 'daemon' | 'mainframe' | 'segfault'): boolean { return this.api.hasFocus(owner, `code-${name}`); }
  ifMax(owner: Owner): number { return this.focus(owner, 'daemon') ? DAEMON_IFS : this.focus(owner, 'mainframe') ? MAIN_IFS : IF_MAX; }
  private sustain(owner: Owner): number { return this.focus(owner, 'daemon') ? DAEMON_SUSTAIN : 1; }
  private clickCd(owner: Owner): number { return CLICK_CD[this.side(owner).mod] * (this.focus(owner, 'daemon') ? DAEMON_CLICK : 1); }
  private codexCd(owner: Owner): number { return this.focus(owner, 'segfault') ? SEG_CODEX_CD : R_CD; }
  private quitCd(owner: Owner): number { return this.focus(owner, 'mainframe') ? MAIN_QUIT_CD : QUIT_CD; }
  private blastMult(owner: Owner): number { return this.focus(owner, 'segfault') ? SEG_BLAST : 1; }
  private appReach(owner: Owner): number { return this.focus(owner, 'segfault') ? SEG_REACH : APP_REACH; }

  /** An effect block as this side's If[] runs it. */
  fxDef(owner: Owner, id: EffectId): ReturnType<typeof effectDef> {
    const d = effectDef(id), k = this.sustain(owner);
    if (k === 1 || (id !== 'heal' && id !== 'shield')) return d;
    const n = (id === 'heal' ? IF_HEAL : IF_SHIELD) * k;
    return { ...d, code: `${id}(${n})`, name: `${id === 'heal' ? 'Heal' : 'Shield'} ${n}` };
  }

  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private flare(owner: Owner, red = false): void {
    const av = this.avatar(owner);
    if (av instanceof CodeAvatar) { av.flare = 1; if (red) av.redAt = this.t * 1000; }
  }

  aimPoint(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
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

  private addFx(kind: Fx['kind'], owner: Owner, x: number, y: number, o: Partial<Fx> = {}): void {
    this.fx.push({ kind, owner, x, y, x2: x, y2: y, ang: 0, r: 40, born: this.now, ms: 300, color: CD.green, ...o });
  }

  log(owner: Owner, line: string): void {
    const term = this.side(owner).term;
    if (!term) return;
    term.log.push(line);
    if (term.log.length > 14) term.log.shift();
  }

  // ── Damage ─────────────────────────────────────────────────────────────────

  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, aoe = false, dot = false): number {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return 0;
    t.lastDamageOwner = owner;
    t.lastIncomingDamage = 0;
    t.takeDamage(Math.max(1, Math.round(base)), { source: this.fighter(owner), sourceX: x, sourceY: y, aoe, dot });
    return Math.max(0, t.lastIncomingDamage);
  }

  private selfHurt(f: Fighter, dmg: number): void {
    if (!this.owns(f) || !this.alive(f) || dmg <= 0) return;
    f.takeDamage(Math.round(dmg), { selfInflicted: true });
  }

  private applySlow(t: Fighter, mult: number, ms: number): void {
    if (this.online && (t === this.api.npc) && !this.owns(t)) {
      this.send(`cdx-sl:${Math.round(mult * 100)}:${ms}`);
    }
    const cur = this.slows.get(t);
    if (!cur || cur.until < this.now || cur.mult > mult) this.slows.set(t, { mult, until: this.now + ms });
    else cur.until = Math.max(cur.until, this.now + ms);
  }

  private push(f: Fighter, ang: number, px: number, ms: number): void {
    if (f.knockbackImmune || f.unstoppable) return;
    if (!this.owns(f)) {
      if (this.online && f === this.api.npc) this.send(`cdx-kb:${Math.round((Math.PI - ang) * 1000)}:${Math.round(px)}`);
      return;
    }
    this.pushes = this.pushes.filter((p) => p.f !== f);
    this.pushes.push({ f, dx: Math.cos(ang) * px, dy: Math.sin(ang) * px, born: this.now, ms, done: 0 });
  }

  // ── Terminal ───────────────────────────────────────────────────────────────

  private ensureTerm(owner: Owner): Term {
    const s = this.side(owner);
    if (!s.term) {
      const f = this.fighter(owner);
      const p = this.clamp(f.x + (owner === 'player' ? 60 : -60), f.y - 110, 70);
      s.term = {
        x: p.x, y: p.y, w: TERM_W, h: TERM_H, log: ['> boot term.exe', '> ready_'], burnAt: this.now + TERM_TICK,
        crashAt: -1e9, boomAt: -1e9, sentAt: 0, sentX: p.x, sentY: p.y, tx: p.x, ty: p.y,
      };
    }
    return s.term;
  }

  under(term: Term, x: number, y: number, pad = 0): boolean {
    return Math.abs(x - term.x) <= term.w / 2 + pad && Math.abs(y - term.y) <= term.h / 2 + pad;
  }

  private appOpen(owner: Owner): boolean {
    const s = this.side(owner);
    return s.app !== 'none' || !!s.editor;
  }

  private moveTerm(term: Term, x: number, y: number): void {
    const b = this.api.bounds;
    term.x = Phaser.Math.Clamp(x, b.left + term.w / 2, b.right - term.w / 2);
    term.y = Phaser.Math.Clamp(y, b.top + term.h / 2, b.bottom - term.h / 2);
    term.tx = term.x;
    term.ty = term.y;
  }

  private tickTerminals(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!this.isCode(owner)) { s.term = null; continue; }
      const term = this.ensureTerm(owner);
      const big = s.app !== 'none';
      const tw = big ? APP_W : TERM_W, th = big ? APP_H : TERM_H;
      term.w += (tw - term.w) * Math.min(1, dt * 12);
      term.h += (th - term.h) * Math.min(1, dt * 12);
      const sim = this.simulates(owner);
      if (sim) {
        let goal: Pt | null = null;
        let speed = this.focus(owner, 'mainframe') ? MAIN_DRAG : DRAG_SPEED;
        if (owner === 'player' && this.pressMode === 'drag' && this.lDown) goal = { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
        else if (owner === 'npc' && this.botTermGoal) { goal = this.botTermGoal; speed = this.focus(owner, 'mainframe') ? MAIN_BOT_DRAG : BOT_DRAG_SPEED; }
        if (goal && !s.editor) {
          const dx = goal.x - term.x, dy = goal.y - term.y;
          const d = Math.hypot(dx, dy);
          if (d > 2) {
            const step = Math.min(d, speed * dt);
            this.moveTerm(term, term.x + (dx / d) * step, term.y + (dy / d) * step);
          }
        } else {
          this.moveTerm(term, term.x, term.y);
        }
        if (owner === 'player' && this.online && now - term.sentAt > 120 && Math.hypot(term.x - term.sentX, term.y - term.sentY) > 2) {
          term.sentAt = now;
          term.sentX = term.x;
          term.sentY = term.y;
          this.send(`cdx-tm:${Math.round(this.mx(term.x))}:${Math.round(term.y)}`);
        }
      } else {
        term.x += (term.tx - term.x) * Math.min(1, dt * 10);
        term.y += (term.ty - term.y) * Math.min(1, dt * 10);
      }
      // The burn — off while the Mod Editor has it screen-wide.
      if (s.editor) { term.burnAt = now + TERM_TICK; continue; }
      if (now >= term.burnAt) {
        term.burnAt = now + TERM_TICK;
        const burn = this.focus(owner, 'mainframe') ? MAIN_TERM_DMG : TERM_DMG;
        for (const t of this.targetsOf(owner)) {
          if (this.under(term, t.x, t.y)) this.hurt(owner, t, burn, term.x, term.y);
        }
        const me = this.fighter(owner);
        if (this.alive(me) && this.under(term, me.x, me.y)) this.selfHurt(me, burn);
      }
    }
  }

  // ── Click: Code Blast ──────────────────────────────────────────────────────

  clickReady(owner: Owner): boolean { return this.ready(owner, 'click') && !this.side(owner).editor; }

  doClick(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    if (this.simulates(owner) && !this.clickReady(owner)) return;
    this.spend(owner, 'click', this.clickCd(owner));
    this.fireModifier(owner, tx, ty, true);
  }

  /** The current modifier's shot from the Code toward (tx, ty) — the click, and If[]'s `blast()`. */
  private fireModifier(owner: Owner, tx: number, ty: number, fromClick: boolean): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.flare(owner);
    this.avatar(owner)?.play('punch', ang);
    switch (s.mod) {
      case MOD.frag:
        for (const k of [-1, 0, 1]) this.addBolt(owner, f.x, f.y, ang + k * FRAG_SPREAD, FRAG_DMG, BLAST_SPEED, CD.green, 'blast');
        this.sfx(owner, 'zap', f.x, 1.3, 0.4);
        break;
      case MOD.loop:
        this.addBolt(owner, f.x, f.y, ang, LOOP_DMG, LOOP_SPEED, CD.cyan, 'blast', { bounces: LOOP_BOUNCES, aimHome: true, life: LOOP_LIFE });
        this.sfx(owner, 'zap', f.x, 1.1, 0.4);
        break;
      case MOD.bad:
        this.pendings.push({ owner, x: f.x + Math.cos(ang) * 30, y: f.y + Math.sin(ang) * 30, at: this.now + BAD_DELAY, seed: Math.random() * 100 });
        this.sfx(owner, 'beam-charge', f.x, 1.4, 0.35);
        break;
      case MOD.dupe:
        for (let i = 0; i < 3; i++) this.bursts.push({ owner, at: this.now + i * DUPE_GAP });
        break;
      case MOD.splice:
        this.splice(owner, f, ang);
        break;
    }
    if (fromClick && owner === 'player') this.log(owner, `> blast(${MODIFIERS[s.mod].toLowerCase()})`);
  }

  private addBolt(
    owner: Owner, x: number, y: number, ang: number, dmg: number, speed: number, color: number, src: Bolt['src'],
    o: { bounces?: number; aimHome?: boolean; life?: number; homing?: boolean; r?: number } = {},
  ): void {
    this.bolts.push({
      owner, x: x + Math.cos(ang) * 18, y: y + Math.sin(ang) * 18, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      r: o.r ?? BLAST_R, dmg, color, bounces: o.bounces ?? 0, aimHome: !!o.aimHome, until: this.now + (o.life ?? BLAST_LIFE),
      homing: !!o.homing, seed: Math.random() * 100, src,
    });
  }

  private splice(owner: Owner, f: Fighter, ang: number): void {
    this.slashes.push({ owner, x: f.x, y: f.y, ang, born: this.now, seed: Math.random() * 100 });
    this.avatar(owner)?.play('sweep', ang);
    this.sfx(owner, 'slash', f.x, 0.9, 0.6);
    let hit = false;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d > SPLICE_RANGE + this.bodyR(t)) continue;
      const da = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - f.y, t.x - f.x) - ang));
      if (da > SPLICE_HALF + Math.atan2(this.bodyR(t), Math.max(1, d))) continue;
      this.hurt(owner, t, SPLICE_DMG * this.blastMult(owner), f.x, f.y);
      hit = true;
    }
    if (hit) this.fireTrigger(owner, 'hit');
  }

  cycleMod(owner: Owner): void {
    const s = this.side(owner);
    s.prevMod = s.mod;
    s.mod = (s.mod + 1) % MODIFIERS.length;
    s.modAt = this.now;
    this.sfx(owner, 'ui-click', this.fighter(owner).x, 1.2, 0.35);
    this.log(owner, `> mod = ${MODIFIERS[s.mod]}`);
    if (owner === 'player') this.send(`cdx-md:${s.mod}`);
  }

  private tickBolts(dt: number): void {
    const now = this.now;
    const b = this.api.bounds;
    for (const p of this.pendings) {
      if (now < p.at) continue;
      const aim = this.aimPoint(p.owner);
      const ang = Math.atan2(aim.y - p.y, aim.x - p.x);
      this.bolts.push({
        owner: p.owner, x: p.x, y: p.y, vx: Math.cos(ang) * BAD_SPEED, vy: Math.sin(ang) * BAD_SPEED, r: 8, dmg: BAD_DMG,
        color: CD.red, bounces: 0, aimHome: false, until: now + 900, homing: false, seed: p.seed, src: 'blast',
      });
      this.sfx(p.owner, 'beam-fire', p.x, 1.4, 0.5);
    }
    this.pendings = this.pendings.filter((p) => now < p.at);
    for (const u of this.bursts) {
      if (now < u.at) continue;
      const f = this.fighter(u.owner);
      if (!this.alive(f)) continue;
      const aim = this.aimPoint(u.owner);
      const ang = Math.atan2(aim.y - f.y, aim.x - f.x) + (Math.random() - 0.5) * 0.08;
      this.addBolt(u.owner, f.x, f.y, ang, DUPE_DMG, BLAST_SPEED * 1.1, CD.greenLit, 'blast', { r: 4.5 });
      this.sfx(u.owner, 'zap', f.x, 1.6, 0.3);
    }
    this.bursts = this.bursts.filter((u) => now < u.at);

    const keep: Bolt[] = [];
    for (const bl of this.bolts) {
      if (now >= bl.until) continue;
      if (bl.homing) {
        const tg = this.nearest(this.targetsOf(bl.owner), bl.x, bl.y, 420);
        if (tg) {
          const sp = Math.hypot(bl.vx, bl.vy);
          const cur = Math.atan2(bl.vy, bl.vx);
          const want = Math.atan2(tg.y - bl.y, tg.x - bl.x);
          const na = cur + Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(want - cur), -4 * dt, 4 * dt);
          bl.vx = Math.cos(na) * sp;
          bl.vy = Math.sin(na) * sp;
        }
      }
      bl.x += bl.vx * dt;
      bl.y += bl.vy * dt;
      let bounced = false;
      if (bl.x < b.left || bl.x > b.right) { bl.vx = -bl.vx; bl.x = Phaser.Math.Clamp(bl.x, b.left, b.right); bounced = true; }
      if (bl.y < b.top || bl.y > b.bottom) { bl.vy = -bl.vy; bl.y = Phaser.Math.Clamp(bl.y, b.top, b.bottom); bounced = true; }
      if (bounced) {
        if (bl.bounces <= 0) continue;
        bl.bounces--;
        if (bl.aimHome) {
          const aim = this.aimPoint(bl.owner);
          const sp = Math.hypot(bl.vx, bl.vy);
          const a = Math.atan2(aim.y - bl.y, aim.x - bl.x);
          bl.vx = Math.cos(a) * sp;
          bl.vy = Math.sin(a) * sp;
        }
        this.sfx(bl.owner, 'hit-light', bl.x, 1.5, 0.25);
      }
      if (this.wallBlocks(bl.owner, bl.x, bl.y, bl.r)) { this.addFx('fizzle', bl.owner, bl.x, bl.y, { color: bl.color, ms: 220 }); continue; }
      if (bl.src === 'blast' && !bl.hot && this.focus(bl.owner, 'mainframe')) {
        const term = this.side(bl.owner).term;
        if (term && this.under(term, bl.x, bl.y)) {
          bl.hot = true;
          bl.dmg *= MAIN_BLAST;
          bl.r *= 1.6;
          this.addFx('ring', bl.owner, bl.x, bl.y, { r: 20, ms: 240, color: CD.greenLit });
        }
      }
      let gone = false;
      for (const t of this.targetsOf(bl.owner)) {
        if (Math.hypot(t.x - bl.x, t.y - bl.y) > bl.r + this.bodyR(t)) continue;
        this.hurt(bl.owner, t, bl.dmg * (bl.src === 'blast' ? this.blastMult(bl.owner) : 1), bl.x, bl.y);
        this.addFx('ring', bl.owner, bl.x, bl.y, { r: 16, ms: 220, color: bl.color });
        if (bl.src === 'blast') this.fireTrigger(bl.owner, 'hit');
        gone = true;
        break;
      }
      if (!gone) keep.push(bl);
    }
    this.bolts = keep;
    this.slashes = this.slashes.filter((s) => now - s.born < SPLICE_MS);
  }

  // ── E: If[] ────────────────────────────────────────────────────────────────

  eReady(owner: Owner): boolean { return this.ready(owner, 'e') && !this.side(owner).editor; }

  doE(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    const sim = this.simulates(owner);
    if (sim && !this.eReady(owner)) return;
    this.flare(owner);
    this.sfx(owner, 'ui-click', f.x, 0.9, 0.5);
    if (owner === 'npc' && sim) {
      // A bot writes a random statement into a free slot, or over its oldest.
      const stmt: IfStmt = {
        trig: TRIGGER_IDS[Math.floor(Math.random() * TRIGGER_IDS.length)],
        fx: [EFFECT_IDS[Math.floor(Math.random() * EFFECT_IDS.length)]],
        lastAt: -1e9, flashAt: this.now,
      };
      if (Math.random() < 0.6) {
        const e2 = EFFECT_IDS[Math.floor(Math.random() * EFFECT_IDS.length)];
        if (e2 !== stmt.fx[0]) stmt.fx.push(e2);
      }
      if (s.ifs.length >= this.ifMax(owner)) s.ifs.shift();
      s.ifs.push(stmt);
      this.log(owner, `> ${this.stmtCode(stmt, owner)}`);
      this.spend(owner, 'e', E_CD);
      return;
    }
    this.openApp(owner, 'if');
  }

  stmtCode(st: IfStmt, owner: Owner): string {
    return `if(${triggerDef(st.trig).code}){${st.fx.map((e) => this.fxDef(owner, e).code).join(';')}}`;
  }

  private openApp(owner: Owner, app: App): void {
    const s = this.side(owner);
    s.app = app;
    if (app === 'if') {
      s.draft = { slot: Math.min(s.ifs.length, this.ifMax(owner) - 1), trig: null, fx: [] };
      this.loadDraft(owner, s.draft.slot);
      this.log(owner, '> open if[].exe');
    }
    if (app === 'codex') {
      s.codexPick = -1;
      s.codexChanges = 0;
      s.codexTarget = this.opponent(owner);
      this.log(owner, `> open codex://${s.codexTarget?.element.name.toLowerCase() ?? 'null'}`);
    }
  }

  /** Close an app. `crashed` paints the crash; R's cooldown starts when its app closes. */
  closeApp(owner: Owner, crashed = false): void {
    const s = this.side(owner);
    if (s.app === 'none') return;
    if (s.app === 'codex') this.spend(owner, 'r', this.codexCd(owner));
    s.app = 'none';
    s.draft = null;
    if (crashed && s.term) s.term.crashAt = this.now;
    if (owner === 'player') this.send('cdx-ap:none');
  }

  /** If[] app: pick which statement slot to edit (loads it into the draft). */
  loadDraft(owner: Owner, slot: number): void {
    const s = this.side(owner);
    if (!s.draft) return;
    const st = s.ifs[slot];
    s.draft = { slot, trig: st?.trig ?? null, fx: st ? [...st.fx] : [] };
  }

  draftTrigger(owner: Owner, trig: TriggerId): void {
    const d = this.side(owner).draft;
    if (d) d.trig = trig;
  }

  draftEffect(owner: Owner, eff: EffectId): void {
    const d = this.side(owner).draft;
    if (!d) return;
    if (d.fx.length >= 2) d.fx.shift();
    d.fx.push(eff);
  }

  draftRemoveEffect(owner: Owner, i: number): void {
    const d = this.side(owner).draft;
    if (d) d.fx.splice(i, 1);
  }

  /** SAVE: write the draft into its slot and close the app. */
  saveDraft(owner: Owner): void {
    const s = this.side(owner);
    const d = s.draft;
    if (!d || !d.trig || !d.fx.length) { Sfx.play('ui-denied', { volume: 0.3 }); return; }
    const st: IfStmt = { trig: d.trig, fx: [...d.fx], lastAt: -1e9, flashAt: this.now };
    if (d.slot < s.ifs.length) s.ifs[d.slot] = st;
    else s.ifs.push(st);
    this.log(owner, `> ${this.stmtCode(st, owner)}`);
    this.log(owner, '> saved.');
    this.sfx(owner, 'status-buff', this.fighter(owner).x, 1.2, 0.4);
    this.closeApp(owner);
    this.spend(owner, 'e', E_CD);
  }

  deleteDraft(owner: Owner): void {
    const s = this.side(owner);
    const d = s.draft;
    if (!d) return;
    if (d.slot < s.ifs.length) s.ifs.splice(d.slot, 1);
    d.slot = Math.min(d.slot, s.ifs.length);
    this.loadDraft(owner, Math.min(d.slot, this.ifMax(owner) - 1));
  }

  private fireTrigger(owner: Owner, trig: TriggerId): void {
    if (!this.isCode(owner) || !this.simulates(owner)) return;
    const s = this.side(owner);
    const now = this.now;
    const rate = this.focus(owner, 'daemon') ? DAEMON_RATE : IF_RATE;
    for (const st of s.ifs) {
      if (st.trig !== trig || now - st.lastAt < rate) continue;
      st.lastAt = now;
      st.flashAt = now;
      for (const e of st.fx) this.runEffect(owner, e);
      this.log(owner, `> ${this.stmtCode(st, owner)}`);
    }
  }

  private runEffect(owner: Owner, e: EffectId): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    switch (e) {
      case 'blast':
        if (tg) this.fireModifier(owner, tg.x, tg.y, false);
        break;
      case 'heal':
        if (this.owns(f)) f.heal(IF_HEAL * this.sustain(owner));
        break;
      case 'shield':
        if (this.owns(f)) f.shieldHp += Phaser.Math.Clamp(IF_SHIELD_CAP - f.shieldHp, 0, IF_SHIELD * this.sustain(owner));
        break;
      case 'haste':
        s.hasteUntil = this.now + IF_HASTE_MS;
        break;
      case 'slow':
        if (tg && Math.hypot(tg.x - f.x, tg.y - f.y) < 420) this.applySlow(tg, IF_SLOW, IF_SLOW_MS);
        break;
      case 'pulse': {
        const term = s.term;
        if (!term) break;
        term.boomAt = this.now;
        this.addFx('boom', owner, term.x, term.y, { r: Math.max(term.w, term.h) * 0.6, ms: 320, color: CD.green });
        for (const t of this.targetsOf(owner)) if (this.under(term, t.x, t.y, 10)) this.hurt(owner, t, IF_PULSE, term.x, term.y, true);
        this.sfx(owner, 'zap', term.x, 0.8, 0.5);
        break;
      }
      case 'move': {
        const term = s.term;
        if (!term || !tg) break;
        const d = Math.hypot(tg.x - term.x, tg.y - term.y);
        if (d > 1) this.moveTerm(term, term.x + ((tg.x - term.x) / d) * Math.min(d, IF_MOVE), term.y + ((tg.y - term.y) / d) * Math.min(d, IF_MOVE));
        break;
      }
      case 'knock':
        if (tg && Math.hypot(tg.x - f.x, tg.y - f.y) < 260) this.push(tg, Math.atan2(tg.y - f.y, tg.x - f.x), IF_KNOCK, 220);
        break;
      case 'cool':
        if (this.owns(f)) f.reduceCooldowns(1000);
        for (const k of Object.keys(s.readyAt)) s.readyAt[k] -= 1000;
        break;
      case 'cycle':
        this.cycleMod(owner);
        break;
    }
  }

  private tickIfs(): void {
    const now = this.now;
    for (const owner of BOTH) {
      if (!this.isCode(owner) || !this.simulates(owner)) continue;
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!this.alive(f) || !s.ifs.length) continue;
      if (now >= s.tickAt) { s.tickAt = now + IF_TICK; this.fireTrigger(owner, 'tick'); }
      const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
      if (tg && Math.hypot(tg.x - f.x, tg.y - f.y) < IF_NEAR) this.fireTrigger(owner, 'near');
      if (f.hp / Math.max(1, f.maxHp) < 0.5) this.fireTrigger(owner, 'low');
      const term = s.term;
      if (term && !s.editor) {
        if (this.under(term, f.x, f.y)) this.fireTrigger(owner, 'meUnder');
        if (this.targetsOf(owner).some((t) => this.under(term, t.x, t.y))) this.fireTrigger(owner, 'foeUnder');
      }
    }
  }

  // ── R: Codex ───────────────────────────────────────────────────────────────

  rReady(owner: Owner): boolean { return this.ready(owner, 'r') && !this.side(owner).editor; }

  doR(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const sim = this.simulates(owner);
    if (sim && !this.rReady(owner)) return;
    const target = this.opponent(owner);
    if (sim && !target) return;
    this.flare(owner);
    this.sfx(owner, 'ui-click', f.x, 0.8, 0.5);
    if (owner === 'npc' && sim && target) {
      // A bot spends its five edits nerfing at once: the target's longest-cooldown ability.
      const abs = target.element.abilities.filter((a) => a.displayKey !== 'Q');
      for (let i = 0; i < CODEX_CHANGES; i++) {
        const a = abs[Math.floor(Math.random() * abs.length)];
        if (!a) break;
        const stat: StatId = (['dmg', 'cd', 'spd', 'size'] as StatId[])[Math.floor(Math.random() * 4)];
        this.addStatEdit(target, a.id, stat, stat === 'cd' ? 1 : -1);
      }
      if (this.side(owner).term) this.side(owner).term!.crashAt = this.now;
      this.crashBoom(owner);
      this.log(owner, `> codex.edit(${target.element.name}) x5`);
      this.spend(owner, 'r', this.codexCd(owner));
      return;
    }
    this.openApp(owner, 'codex');
  }

  codexPick(owner: Owner, i: number): void { this.side(owner).codexPick = i; }

  /** One arrow click: ±20% on one stat of one ability for 15s. The fifth crashes the app. */
  codexChange(owner: Owner, abilityId: string, stat: StatId, dir: 1 | -1): void {
    const s = this.side(owner);
    const target = s.codexTarget;
    if (!target || !this.alive(target) || s.codexChanges >= CODEX_CHANGES) return;
    this.addStatEdit(target, abilityId, stat, dir);
    s.codexChanges++;
    this.log(owner, `> ${abilityId}.${stat} ${dir > 0 ? '+=' : '-='} 20%`);
    this.sfx(owner, dir > 0 ? 'status-buff' : 'dark-drain', this.fighter(owner).x, 1.3, 0.4);
    if (owner === 'player' && target === this.api.npc) this.send(`cdx-cx:${abilityId}:${stat}:${dir}`);
    if (s.codexChanges >= CODEX_CHANGES) {
      this.log(owner, '> FATAL: codex.exe has stopped');
      this.sfx(owner, 'crystal-shatter', this.fighter(owner).x, 1.6, 0.4);
      this.crashBoom(owner);
      this.closeApp(owner, true);
    }
  }

  /** Segfault: the Codex goes down like an app Force Quit found open. */
  private crashBoom(owner: Owner): void {
    const term = this.side(owner).term;
    if (term && this.focus(owner, 'segfault')) this.detonate(owner, term);
  }

  /** `owner` blows up an app in `term`, his own or theirs. */
  private detonate(owner: Owner, term: Term): void {
    const seg = this.focus(owner, 'segfault');
    const reach = this.appReach(owner);
    term.boomAt = this.now;
    this.addFx('boom', owner, term.x, term.y, { r: Math.max(term.w, term.h) * 0.7 + reach - APP_REACH, ms: 450, color: CD.red });
    for (const t of this.targetsOf(owner)) if (this.under(term, t.x, t.y, reach)) this.hurt(owner, t, seg ? SEG_BOOM_DMG : APP_BOOM_DMG, term.x, term.y, true);
  }

  private addStatEdit(f: Fighter, abilityId: string, stat: StatId, dir: number): void {
    const list = this.stats.get(f) ?? [];
    list.push({ abilityId, stat, delta: dir * CODEX_STEP, until: this.now + CODEX_MS });
    this.stats.set(f, list);
  }

  /** The summed, capped edit on one stat of one ability (0 = untouched). */
  statSum(f: Fighter, abilityId: string, stat: StatId): number {
    const list = this.stats.get(f);
    if (!list) return 0;
    let s = 0;
    for (const e of list) if (e.abilityId === abilityId && e.stat === stat && e.until > this.now) s += e.delta;
    return Phaser.Math.Clamp(s, -CODEX_CAP, CODEX_CAP);
  }

  private onFighterCast(f: Fighter, abilityId: string): void {
    const list = this.stats.get(f);
    if (list && list.some((e) => e.abilityId === abilityId && e.stat !== 'cd' && e.until > this.now)) {
      this.windows.set(f, { abilityId, until: this.now + CODEX_WINDOW });
    }
    for (const owner of BOTH) {
      if (this.isCode(owner) && this.fighter(owner) !== f && this.targetsOf(owner).includes(f)) this.fireTrigger(owner, 'cast');
    }
  }

  private tickStats(): void {
    const now = this.now;
    for (const [f, list] of this.stats) {
      const live = list.filter((e) => e.until > now);
      if (live.length) this.stats.set(f, live); else this.stats.delete(f);
    }
    // Cooldowns.
    for (const [f, ids] of this.cdTouched) {
      for (const id of ids) f.abilityCooldownMults.delete(id);
    }
    this.cdTouched.clear();
    for (const [f, list] of this.stats) {
      const ids = new Set(list.filter((e) => e.stat === 'cd').map((e) => e.abilityId));
      for (const id of ids) f.abilityCooldownMults.set(id, 1 + this.statSum(f, id, 'cd'));
      if (ids.size) this.cdTouched.set(f, ids);
    }
    // Outgoing damage: the edited ability's window, a modded Overclock, a rewritten husk.
    for (const f of this.outTouched) f.codeOutgoingMult = 1;
    this.outTouched.clear();
    for (const [f, w] of this.windows) {
      if (w.until <= now) { this.windows.delete(f); continue; }
      f.codeOutgoingMult *= 1 + this.statSum(f, w.abilityId, 'dmg');
      this.outTouched.add(f);
    }
    for (const [f, until] of this.overclock) {
      if (until <= now) { this.overclock.delete(f); continue; }
      f.codeOutgoingMult *= OVERCLOCK_MULT;
      this.outTouched.add(f);
    }
    for (const [f, h] of this.huskMods) {
      if (h.until <= now || !f.active) { this.huskMods.delete(f); continue; }
      f.codeOutgoingMult *= h.out;
      this.outTouched.add(f);
    }
    // Projectiles the windowed fighter put in the shared group this frame. Every new one is marked
    // seen at once, so a shot from before a window opened is never rescaled later.
    if (this.api.isInvasion) return;
    for (const obj of this.api.projectiles.getChildren()) {
      if (this.seenProj.has(obj)) continue;
      this.seenProj.add(obj);
      if (!this.windows.size) continue;
      const proj = obj as Projectile;
      const f = proj.isFromPlayer ? this.api.player : this.api.npc;
      const w = this.windows.get(f);
      if (!w) continue;
      const dm = 1 + this.statSum(f, w.abilityId, 'dmg');
      const sp = 1 + this.statSum(f, w.abilityId, 'spd');
      const sz = 1 + this.statSum(f, w.abilityId, 'size');
      proj.damage = Math.max(1, Math.round(proj.damage * dm));
      const body = proj.body as Phaser.Physics.Arcade.Body | null;
      if (body && sp !== 1) body.velocity.scale(sp);
      if (sz !== 1) proj.setScale(proj.scaleX * sz, proj.scaleY * sz);
    }
  }

  // ── F: Force Quit ──────────────────────────────────────────────────────────

  fReady(owner: Owner): boolean { return this.ready(owner, 'quit') && !this.side(owner).editor; }

  doF(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const sim = this.simulates(owner);
    if (sim && !this.fReady(owner)) return;
    if (sim) this.spend(owner, 'quit', this.quitCd(owner));
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const cx = f.x + Math.cos(ang) * QUIT_AHEAD, cy = f.y + Math.sin(ang) * QUIT_AHEAD;
    this.flare(owner, true);
    this.avatar(owner)?.play('clap', ang);
    this.addFx('block', owner, cx, cy, { ang, ms: 420, color: CD.red });
    this.sfx(owner, 'crystal-shatter', f.x, 1.8, 0.5);
    const c = Math.cos(ang), s = Math.sin(ang);
    for (const t of this.targetsOf(owner)) {
      const dx = t.x - cx, dy = t.y - cy;
      const u = dx * c + dy * s, v = -dx * s + dy * c;
      if (Math.abs(u) <= QUIT_W / 2 + this.bodyR(t) && Math.abs(v) <= QUIT_H / 2 + this.bodyR(t)) this.hurt(owner, t, QUIT_DMG, cx, cy);
    }
    // Every open app in every terminal detonates.
    for (const o of BOTH) {
      const so = this.side(o);
      if (!so.term || !this.appOpen(o)) continue;
      this.detonate(owner, so.term);
      if (this.simulates(o)) {
        if (so.editor && o !== owner) this.endEditor(o, false);
        this.closeApp(o, true);
      }
    }
    this.sfx(owner, 'explosion-small', cx, 1.3, 0.5);
    // Forms and charge-ups end.
    const opp = this.opponent(owner);
    if (opp && !this.api.isInvasion) {
      if (this.owns(opp)) {
        const ended = this.api.interruptBody(opp);
        if (ended.length) this.log(owner, `> kill -9 ${ended.join(', ')}`);
      } else if (owner === 'player') {
        this.send('cdx-fq');
      }
    }
    if (owner === 'player') this.log(owner, '> force_quit()');
  }

  // ── Q: Mod Editor ──────────────────────────────────────────────────────────

  doQ(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    if (s.editor) return;
    const sim = this.simulates(owner);
    const bot = owner === 'npc' && sim;
    this.closeApp(owner);
    s.editor = {
      start: this.now, until: this.now + (bot ? BOT_EDIT_MS : EDIT_MS), slots: { e: null, r: null, f: null }, bot, doneAt: 0, sim,
    };
    if (bot) for (const k of MOD_SLOTS) s.editor.slots[k] = randomMod();
    this.flare(owner);
    this.sfx(owner, 'beam-charge', f.x, 0.6, 0.6);
    this.log(owner, '> open mod_editor.exe');
    if (owner === 'player') this.send('cdx-ed:1');
  }

  editorPickAction(owner: Owner, slot: ModSlot, i: number): void {
    const ed = this.side(owner).editor;
    if (!ed || ed.doneAt) return;
    const a = ACTIONS[i];
    if (!a) return;
    const cur = ed.slots[slot];
    if (cur && cur.action === a.id) { ed.slots[slot] = null; return; }
    ed.slots[slot] = { action: a.id, drawbacks: cur?.drawbacks ?? [] };
    Sfx.play('ui-click', { volume: 0.25 });
  }

  editorToggleDrawback(owner: Owner, slot: ModSlot, i: number): void {
    const ed = this.side(owner).editor;
    if (!ed || ed.doneAt) return;
    const m = ed.slots[slot];
    const d = DRAWBACKS[i];
    if (!m || !d) { Sfx.play('ui-denied', { volume: 0.25 }); return; }
    const at = m.drawbacks.indexOf(d.id);
    if (at >= 0) m.drawbacks.splice(at, 1);
    else {
      if (m.drawbacks.length >= 2) m.drawbacks.shift();
      m.drawbacks.push(d.id);
    }
    Sfx.play('ui-click', { volume: 0.25 });
  }

  /** DONE: a short "compiling…" and the mods go in. */
  editorDone(owner: Owner): void {
    const ed = this.side(owner).editor;
    if (!ed || ed.doneAt) return;
    ed.doneAt = this.now;
    ed.until = Math.min(ed.until, this.now + 700);
    this.sfx(owner, 'clock-tick', this.fighter(owner).x, 1.5, 0.4);
  }

  /** End the editor; `apply` installs the mods (a detonated editor applies nothing). */
  private endEditor(owner: Owner, apply: boolean): void {
    const s = this.side(owner);
    const ed = s.editor;
    if (!ed) return;
    s.editor = null;
    const f = this.fighter(owner);
    if (s.invSet) { f.isInvincible = false; s.invSet = false; }
    if (owner === 'player') this.send('cdx-ed:0');
    if (!ed.sim) return;
    if (apply) this.applyMods(owner, ed.slots);
    else this.log(owner, '> mod_editor.exe: segfault');
  }

  private tickEditors(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!s.editor) continue;
      if (!this.isCode(owner) || !this.alive(f)) { this.endEditor(owner, false); continue; }
      if (this.owns(f)) { f.isInvincible = true; s.invSet = true; }
      if (s.editor.sim && now >= s.editor.until) this.endEditor(owner, true);
    }
  }

  private applyMods(codeOwner: Owner, slots: ModSlots): void {
    const n = MOD_SLOTS.reduce((k, s) => k + (slots[s] ? 1 + slots[s]!.drawbacks.length : 0), 0);
    if (!n) return;
    this.log(codeOwner, '> compiled. mods installed (50s)');
    this.sfx(codeOwner, 'status-buff', this.fighter(codeOwner).x, 0.7, 0.6);
    if (this.api.isInvasion) {
      // Husks have no E/R/F to rewrite: the mods land as a 50s sabotage — slower, weaker.
      const until = this.now + MOD_MS;
      for (const t of this.targetsOf(codeOwner)) {
        this.huskMods.set(t, { until, slow: 1 - Math.min(0.6, 0.1 + 0.08 * n), out: 1 - Math.min(0.5, 0.1 + 0.06 * n) });
      }
      return;
    }
    const victim = this.fighter(this.other(codeOwner));
    if (!this.alive(victim)) return;
    this.installMods(victim, codeOwner, slots);
    if (!this.owns(victim)) this.send(`cdx-mod:${encodeMods(slots)}`);
  }

  private installMods(victim: Fighter, codeOwner: Owner, slots: ModSlots): void {
    const map = new Map<string, ModEntry>();
    for (const k of MOD_SLOTS) {
      const def = slots[k];
      if (!def) continue;
      const ab = victim.element.abilities.find((a) => a.displayKey === k.toUpperCase());
      if (ab) map.set(ab.id, { slot: k, def, readyAt: 0 });
    }
    if (!map.size) return;
    this.mods.set(victim, { codeOwner, until: this.now + MOD_MS, slots: map });
    let fn = this.overrides.get(victim);
    if (!fn) {
      fn = (id, ctx) => this.override(victim, id, ctx);
      this.overrides.set(victim, fn);
    }
    victim.abilityOverride = fn;
  }

  private moving(f: Fighter): boolean {
    const body = f.body as Phaser.Physics.Arcade.Body | null;
    return !!body && Math.hypot(body.velocity.x, body.velocity.y) > 25;
  }

  /** A press of a modded ability. */
  private override(f: Fighter, abilityId: string, ctx: CastContext): boolean | undefined {
    const m = this.mods.get(f);
    if (!m || this.now >= m.until || f.netGhost) return undefined;
    const e = m.slots.get(abilityId);
    if (!e) return undefined;
    const wall = Date.now();
    if (wall < f.disarmedUntil || wall < f.silencedUntil) return false;
    if (this.now < e.readyAt) return false;
    if (this.windups.some((w) => w.f === f)) return false;
    const d = e.def;
    if (d.drawbacks.includes('still') && this.moving(f)) return false;
    e.readyAt = this.now + modCooldown(d);
    const owner = this.ownerOfFighter(f);
    if (!owner) return false;
    let ax = ctx.targetX, ay = ctx.targetY;
    if (d.drawbacks.includes('random')) {
      const dist = Math.max(120, Math.hypot(ax - f.x, ay - f.y));
      const a = Math.random() * TAU;
      ax = f.x + Math.cos(a) * dist;
      ay = f.y + Math.sin(a) * dist;
    }
    this.onFighterCast(f, abilityId);
    // The costs land whether or not it fizzles.
    for (const db of d.drawbacks) {
      switch (db) {
        case 'selfhit': this.selfHurt(f, SELF_HIT); break;
        case 'reverse': this.reversed.set(f, this.now + REVERSE_MS); break;
        case 'selfslow': this.slows.set(f, { mult: SELF_SLOW, until: this.now + SELF_SLOW_MS }); break;
        case 'drain': this.selfHurt(f, Math.max(1, f.hp * DRAIN_FRAC)); break;
        case 'feed': {
          const cf = this.fighter(m.codeOwner);
          if (this.owns(cf)) cf.addUltCharge(FEED_ULT);
          else this.send(`cdx-uc:${FEED_ULT}`);
          break;
        }
        case 'terminal': {
          const term = this.side(m.codeOwner).term;
          if (term) this.moveTerm(term, f.x, f.y);
          if (!this.simulates(m.codeOwner)) this.send(`cdx-tg:${Math.round(this.mx(f.x))}:${Math.round(f.y)}`);
          break;
        }
        default: break;
      }
    }
    if (d.drawbacks.includes('fizzle') && Math.random() < FIZZLE) {
      this.addFx('fizzle', owner, f.x, f.y - 26, { ms: 600, color: CD.red });
      this.sfx(owner, 'ui-denied', f.x, 0.8, 0.5);
      return true;
    }
    if (d.drawbacks.includes('windup')) {
      this.windups.push({ f, owner, abilityId, def: d, at: this.now + WINDUP_MS, x: ax, y: ay });
      this.sfx(owner, 'beam-charge', f.x, 0.9, 0.5);
      return true;
    }
    this.castMod(owner, f, abilityId, d, ax, ay);
    return true;
  }

  private castMod(owner: Owner, f: Fighter, abilityId: string, d: ModDef, ax: number, ay: number): void {
    this.runAction(owner, f, abilityId, d.action, ax, ay);
    if (this.online && owner === 'player') {
      this.send(`cdx-ma:${ACTIONS.findIndex((a) => a.id === d.action)}:${Math.round(this.mx(ax))}:${Math.round(ay)}`);
    }
  }

  private tickWindups(): void {
    const now = this.now;
    const due = this.windups.filter((w) => now >= w.at);
    this.windups = this.windups.filter((w) => now < w.at);
    for (const w of due) if (this.alive(w.f)) this.castMod(w.owner, w.f, w.abilityId, w.def, w.x, w.y);
  }

  /** One Mod Editor action, cast by `f` (side `owner`). Damage is decided where `owner` simulates. */
  private runAction(owner: Owner, f: Fighter, abilityId: string, action: ModDef['action'], ax: number, ay: number): void {
    const ang = Math.atan2(ay - f.y, ax - f.x);
    const def = actionDef(action);
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    this.avatar(owner)?.play('punch', ang);
    switch (action) {
      case 'lance': {
        const x2 = f.x + Math.cos(ang) * LANCE_LEN, y2 = f.y + Math.sin(ang) * LANCE_LEN;
        this.addFx('beam', owner, f.x, f.y, { x2, y2, ms: 300, color: def.color, r: LANCE_W });
        for (const t of this.targetsOf(owner)) {
          if (this.segDist(t.x, t.y, f.x, f.y, x2, y2) <= LANCE_W + this.bodyR(t)) this.hurt(owner, t, LANCE_DMG, f.x, f.y);
        }
        this.sfx(owner, 'beam-fire', f.x, 1.1, 0.6);
        break;
      }
      case 'fork':
        for (const k of [-0.35, 0, 0.35]) this.addBolt(owner, f.x, f.y, ang + k, FORK_DMG, 420, def.color, 'mod', { homing: true, life: 2200 });
        this.sfx(owner, 'zap', f.x, 0.9, 0.5);
        break;
      case 'wall': {
        const cx = f.x + Math.cos(ang) * 70, cy = f.y + Math.sin(ang) * 70;
        const px = -Math.sin(ang) * WALL_HALF, py = Math.cos(ang) * WALL_HALF;
        this.walls.push({ owner, x1: cx - px, y1: cy - py, x2: cx + px, y2: cy + py, until: this.now + WALL_MS });
        this.sfx(owner, 'stone-rise', cx, 1.3, 0.5);
        break;
      }
      case 'heal':
        if (this.owns(f)) this.hots.push({ f, until: this.now + HEAP_MS, next: this.now + 500, per: HEAP_HEAL / 6 });
        this.addFx('ring', owner, f.x, f.y, { r: 30, ms: 600, color: def.color });
        break;
      case 'blink': {
        const d = Math.min(BLINK_MAX, Math.hypot(ax - f.x, ay - f.y));
        const p = this.clamp(f.x + Math.cos(ang) * d, f.y + Math.sin(ang) * d);
        this.addFx('blink', owner, f.x, f.y, { x2: p.x, y2: p.y, ms: 350, color: def.color });
        if (this.owns(f)) f.setPosition(p.x, p.y);
        this.sfx(owner, 'teleport', p.x, 1, 0.5);
        break;
      }
      case 'overclock':
        this.overclock.set(f, this.now + OVERCLOCK_MS);
        this.addFx('ring', owner, f.x, f.y, { r: 36, ms: 500, color: def.color });
        this.sfx(owner, 'status-buff', f.x, 1.4, 0.5);
        break;
      case 'null': {
        const d = Math.min(NULL_RANGE, Math.hypot(ax - f.x, ay - f.y));
        const cx = f.x + Math.cos(ang) * d, cy = f.y + Math.sin(ang) * d;
        const r = splashOf(f, NULL_R);
        this.addFx('boom', owner, cx, cy, { r, ms: 450, color: def.color });
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - cx, t.y - cy) > r + this.bodyR(t)) continue;
          this.hurt(owner, t, NULL_DMG, cx, cy, true);
          if (this.simulates(owner)) t.silencedUntil = Math.max(t.silencedUntil, Date.now() + NULL_SILENCE);
        }
        this.sfx(owner, 'explosion-small', cx, 0.8, 0.5);
        break;
      }
      case 'shield':
        if (this.owns(f)) f.shieldHp += STACK_SHIELD;
        this.addFx('ring', owner, f.x, f.y, { r: 28, ms: 500, color: def.color });
        this.sfx(owner, 'shield-block', f.x, 1.2, 0.5);
        break;
      case 'bounce':
        this.addBolt(owner, f.x, f.y, ang, BOUNCE_DMG, 560, def.color, 'mod', { bounces: 3, life: 3500, r: 7 });
        this.sfx(owner, 'zap', f.x, 1, 0.5);
        break;
      case 'leak':
        if (tg && Math.hypot(tg.x - f.x, tg.y - f.y) <= LEAK_RANGE) {
          this.dots = this.dots.filter((d) => d.t !== tg || d.owner !== owner);
          this.dots.push({ owner, t: tg, until: this.now + LEAK_MS * tg.statusDurMult, next: this.now + 1000 });
          this.addFx('leak', owner, f.x, f.y, { x2: tg.x, y2: tg.y, ms: 400, color: def.color });
          this.sfx(owner, 'dark-drain', tg.x, 1, 0.5);
        }
        break;
      case 'grapple':
        if (tg) {
          const a = Math.atan2(tg.y - f.y, tg.x - f.x);
          const d = Math.max(0, Math.hypot(tg.x - f.x, tg.y - f.y) - 50);
          this.addFx('leak', owner, f.x, f.y, { x2: tg.x, y2: tg.y, ms: 300, color: def.color });
          if (this.owns(f)) this.push(f, a, d, 260);
          this.sfx(owner, 'chain', f.x, 1, 0.5);
        }
        break;
      case 'recompile': {
        if (this.owns(f)) {
          for (const a of f.element.abilities) if (a.displayKey !== 'Q' && a.id !== abilityId) f.resetCooldown(a.id);
          const m = this.mods.get(f);
          if (m) for (const [id, e] of m.slots) if (id !== abilityId) e.readyAt = 0;
        }
        this.addFx('ring', owner, f.x, f.y, { r: 40, ms: 500, color: def.color });
        this.sfx(owner, 'clock-tick', f.x, 1.2, 0.5);
        break;
      }
    }
  }

  private segDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy || 1;
    const k = Phaser.Math.Clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1);
    return Math.hypot(px - (x1 + dx * k), py - (y1 + dy * k));
  }

  /** A firewall that is not `shooter`'s stands across (x, y). */
  private wallBlocks(shooter: Owner, x: number, y: number, r: number): boolean {
    for (const w of this.walls) {
      if (w.owner === shooter) continue;
      if (this.segDist(x, y, w.x1, w.y1, w.x2, w.y2) <= r + 6) return true;
    }
    return false;
  }

  blocksProjectile(proj: Projectile): boolean {
    if (!this.walls.length) return false;
    const shooter: Owner = proj.isFromPlayer ? 'player' : 'npc';
    if (!this.wallBlocks(shooter, proj.x, proj.y, 6)) return false;
    this.addFx('fizzle', shooter, proj.x, proj.y, { ms: 220, color: CD.amber });
    proj.destroy();
    return true;
  }

  private tickMods(): void {
    const now = this.now;
    for (const [f, m] of this.mods) {
      if (now < m.until && f.active) continue;
      this.mods.delete(f);
      if (f.abilityOverride === this.overrides.get(f)) f.abilityOverride = null;
    }
    this.walls = this.walls.filter((w) => w.until > now);
    // Firewalls stop shared-group shots in flight, not only at the moment one touches a body.
    if (this.walls.length) {
      for (const obj of [...this.api.projectiles.getChildren()]) {
        const proj = obj as Projectile;
        if (proj.active) this.blocksProjectile(proj);
      }
    }
    for (const d of this.dots) {
      if (now < d.next || !this.alive(d.t)) continue;
      d.next += 1000;
      this.hurt(d.owner, d.t, LEAK_DPS, d.t.x, d.t.y, false, true);
    }
    this.dots = this.dots.filter((d) => d.until > now && this.alive(d.t));
    for (const h of this.hots) {
      if (now < h.next || !this.alive(h.f)) continue;
      h.next += 500;
      h.f.heal(h.per);
    }
    this.hots = this.hots.filter((h) => h.until > now);
    for (const [f, until] of this.reversed) if (until <= now) this.reversed.delete(f);
    for (const [f, sl] of this.slows) if (sl.until <= now) this.slows.delete(f);
  }

  private tickPushes(): void {
    const now = this.now;
    for (const p of this.pushes) {
      if (!this.alive(p.f)) { p.done = 1; continue; }
      const k = Math.min(1, (now - p.born) / p.ms);
      const step = k - p.done;
      p.done = k;
      const q = this.clamp(p.f.x + p.dx * step, p.f.y + p.dy * step, 18);
      p.f.setPosition(q.x, q.y);
    }
    this.pushes = this.pushes.filter((p) => p.done < 1);
  }

  /** Husk slows live on `codeSlowMult`; duellists' on the kit speed mult. */
  private tickHuskSlows(): void {
    for (const f of this.slowTouched) f.codeSlowMult = 1;
    this.slowTouched.clear();
    if (!this.api.isInvasion) return;
    for (const [f, sl] of this.slows) {
      if (f === this.api.player || f === this.api.npc) continue;
      f.codeSlowMult *= sl.mult;
      this.slowTouched.add(f);
    }
    for (const [f, h] of this.huskMods) {
      f.codeSlowMult *= h.slow;
      this.slowTouched.add(f);
    }
  }

  // ── Listeners ──────────────────────────────────────────────────────────────

  private syncListeners(): void {
    for (const f of [this.api.player, this.api.npc]) {
      if (!f || this.listeners.has(f)) continue;
      const cast = (id: string): void => this.onFighterCast(f, id);
      const dmg = (n: number): void => {
        if (!(n > 0)) return;
        const o = this.ownerOfFighter(f);
        if (o && this.isCode(o)) this.fireTrigger(o, 'hurt');
      };
      f.on('cast', cast);
      f.on('damaged', dmg);
      this.listeners.set(f, { cast, dmg });
    }
  }

  private dropListeners(): void {
    for (const [f, l] of this.listeners) {
      f.off('cast', l.cast);
      f.off('damaged', l.dmg);
    }
    this.listeners.clear();
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner) as Fighter | undefined;
      if (f && s.invSet) f.isInvincible = false;
    }
    for (const [f, ids] of this.cdTouched) for (const id of ids) f.abilityCooldownMults.delete(id);
    for (const f of this.outTouched) f.codeOutgoingMult = 1;
    for (const f of this.slowTouched) f.codeSlowMult = 1;
    for (const [f, fn] of this.overrides) if (f.abilityOverride === fn) f.abilityOverride = null;
    this.dropListeners();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.bolts = [];
    this.pendings = [];
    this.bursts = [];
    this.slashes = [];
    this.fx = [];
    this.stats.clear();
    this.windows.clear();
    this.cdTouched.clear();
    this.outTouched.clear();
    this.seenProj = new WeakSet();
    this.mods.clear();
    this.overrides.clear();
    this.windups = [];
    this.walls = [];
    this.pushes = [];
    this.dots = [];
    this.hots = [];
    this.slows.clear();
    this.reversed.clear();
    this.overclock.clear();
    this.huskMods.clear();
    this.slowTouched.clear();
    this.botTermGoal = null;
    this.lDown = this.rDown = false;
    this.pressMode = 'none';
    this.barsMode = '';
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    this.floorGfx?.destroy(); this.floorGfx = null;
    this.airGfx?.destroy(); this.airGfx = null;
    this.termUi?.destroy(); this.termUi = null;
    this.editorUi?.destroy(); this.editorUi = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.floorGfx) this.floorGfx = scene.add.graphics().setDepth(2.6);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.4);
    if (!this.termUi) this.termUi = new CodeUi(scene, 9.7, false);
    if (!this.editorUi) this.editorUi = new CodeUi(scene, 5000, true);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new CodeAvatar(this.api.scene, (c) => this.api.color(owner, c));
  }

  private ensureAvatars(): void {
    if (this.isCode('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isCode('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isCode('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isCode('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      const p = this.aimPoint(owner);
      av.setFacing(Math.atan2(p.y - f.y, p.x - f.x));
      av.setMastered(false);
      if (av instanceof CodeAvatar) av.cocoon = this.side(owner).editor ? 1 : 0;
      av.update(delta, f?.x ?? 0, f?.y ?? 0, this.alive(f) ? (f.forceInvisible ? 0 : f.alpha) : 0);
    }
  }

  private idle(): boolean {
    if (this.isCode('player') || this.isCode('npc')) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return !(this.bolts.length || this.fx.length || this.mods.size || this.stats.size || this.windups.length || this.walls.length
      || this.dots.length || this.hots.length || this.slows.size || this.overclock.size || this.huskMods.size || this.pushes.length
      || this.outTouched.size || this.cdTouched.size || this.slowTouched.size);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.airGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();
    this.syncListeners();
    this.tickEditors();
    this.tickTerminals(dt);
    this.tickBolts(dt);
    this.tickIfs();
    this.tickStats();
    this.tickWindups();
    this.tickMods();
    this.tickPushes();
    this.tickHuskSlows();
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.relabelBars();
    this.draw();
    this.updateAvatars(delta);
  }

  /** The tray: a modded player's E/R/F read as the mods while they last. */
  private relabelBars(): void {
    const p = this.api.player;
    const m = p ? this.mods.get(p) : undefined;
    const mode = m ? [...m.slots.values()].map((e) => `${e.slot}${e.def.action}${e.def.drawbacks.join('')}`).join('|') : '';
    if (mode === this.barsMode) return;
    const was = this.barsMode;
    this.barsMode = mode;
    if (!mode && !was) return;
    for (const bar of this.api.abilityBars) {
      const ab = p.element.abilities.find((a) => a.id === bar.abilityId);
      if (!ab) continue;
      const e = m?.slots.get(bar.abilityId);
      if (e) {
        const act = actionDef(e.def.action);
        const cons = e.def.drawbacks.map((d) => DRAWBACKS.find((x) => x.id === d)?.name).filter(Boolean).join(', ');
        bar.lbl?.setText(`${ab.displayKey}  MOD: ${act.name}`);
        bar.desc?.setText(`${act.desc}${cons ? ` Drawbacks: ${cons}.` : ''}`);
      } else {
        bar.lbl?.setText(`${ab.displayKey}  ${ab.name}`);
        bar.desc?.setText(ab.description);
      }
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const fg = this.floorGfx!, ag = this.airGfx!;
    fg.clear();
    ag.clear();
    const now = this.now;
    // Firewalls.
    for (const w of this.walls) {
      const k = Math.min(1, (w.until - now) / 300);
      drawFirewall(ag, w.x1, w.y1, w.x2, w.y2, k, this.t, this.col(w.owner));
    }
    // Bad Processing, charging.
    for (const p of this.pendings) {
      const k = 1 - (p.at - now) / BAD_DELAY;
      const aim = this.aimPoint(p.owner);
      const col = this.col(p.owner);
      ag.lineStyle(1, col(CD.red), 0.25 + k * 0.4);
      ag.lineBetween(p.x, p.y, aim.x, aim.y);
      drawBolt(ag, p.x, p.y, Math.atan2(aim.y - p.y, aim.x - p.x), 4 + k * 5, CD.red, 0.6 + k * 0.4, p.seed, col);
      drawGlyphs(ag, `${Math.ceil((p.at - now) / 1000)}`, p.x, p.y - 16, 1.4, col(CD.redLit), 0.9);
    }
    for (const b of this.bolts) drawBolt(ag, b.x, b.y, Math.atan2(b.vy, b.vx), b.r, b.color, 1, b.seed, this.col(b.owner));
    for (const s of this.slashes) {
      drawSlash(ag, s.x, s.y, s.ang, SPLICE_RANGE, SPLICE_HALF, (now - s.born) / SPLICE_MS, 1, s.seed, this.col(s.owner));
    }
    for (const e of this.fx) {
      const k = (now - e.born) / e.ms;
      const col = this.col(e.owner);
      switch (e.kind) {
        case 'block': drawRedBlock(ag, e.x, e.y, e.ang, QUIT_W, QUIT_H, 1 - k * k, this.t, col); break;
        case 'boom':
          ag.fillStyle(col(e.color), 0.3 * (1 - k));
          ag.fillCircle(e.x, e.y, e.r * (0.5 + k * 0.6));
          ag.lineStyle(3, col(e.color), 1 - k);
          ag.strokeCircle(e.x, e.y, e.r * (0.5 + k * 0.6));
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * TAU + rnd(e.born, i);
            const rr = e.r * (0.3 + k);
            drawGlyphs(ag, '01'[i % 2], e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr, 1.4, col(e.color), 1 - k);
          }
          break;
        case 'beam': drawBeam(ag, e.x, e.y, e.x2, e.y2, e.r * (1 - k * 0.6), 1 - k, e.color, col); break;
        case 'ring':
          ag.lineStyle(2, col(e.color), 1 - k);
          ag.strokeCircle(e.x, e.y, e.r * (0.6 + k * 0.6));
          break;
        case 'blink':
          for (const [x, y] of [[e.x, e.y], [e.x2, e.y2]]) {
            ag.lineStyle(2, col(e.color), 1 - k);
            ag.strokeRect(x - 16 * (1 - k), y - 20 * (1 - k), 32 * (1 - k), 40 * (1 - k));
          }
          break;
        case 'fizzle':
          drawGlyphs(ag, 'x', e.x, e.y - k * 10, 2, col(e.color), 1 - k);
          break;
        case 'leak':
          ag.lineStyle(2, col(e.color), 0.8 * (1 - k));
          ag.lineBetween(e.x, e.y, e.x2, e.y2);
          break;
      }
    }
    // Memory leaks and modded/edited marks over their victims.
    for (const d of this.dots) {
      for (let i = 0; i < 3; i++) {
        const yy = d.t.y - 30 - ((this.t * 30 + i * 9) % 26);
        drawGlyphs(ag, '0', d.t.x + (i - 1) * 6, yy, 1, CD.red, 0.8);
      }
    }
    for (const [f, m] of this.mods) {
      if (!this.alive(f)) continue;
      const k = (m.until - now) / MOD_MS;
      ag.fillStyle(CD.black, 0.6);
      ag.fillRect(f.x - 14, f.y - 46, 28, 9);
      ag.lineStyle(1, CD.green, 0.9);
      ag.strokeRect(f.x - 14, f.y - 46, 28, 9);
      ag.fillStyle(CD.green, 0.8);
      ag.fillRect(f.x - 13, f.y - 39, 26 * k, 1.5);
      drawGlyphs(ag, '{}', f.x, f.y - 42, 1, CD.green, 1);
    }
    for (const [f, list] of this.stats) {
      if (!this.alive(f) || !list.length) continue;
      const up = list.some((e) => (e.stat === 'cd' ? -e.delta : e.delta) > 0);
      drawGlyphs(fg, up ? '+' : '!', f.x + 18, f.y - 30, 1.4, up ? CD.green : CD.red, 0.9);
    }
    for (const w of this.windups) {
      const k = 1 - (w.at - now) / WINDUP_MS;
      ag.lineStyle(2, CD.amber, 0.8);
      ag.beginPath();
      ag.arc(w.f.x, w.f.y, 26, -Math.PI / 2, -Math.PI / 2 + k * TAU);
      ag.strokePath();
    }
    for (const [f, until] of this.reversed) {
      if (until > now && this.alive(f)) drawGlyphs(ag, '?', f.x, f.y - 34, 1.6, CD.amber, 0.9);
    }
    this.drawTerminals();
  }

  private drawTerminals(): void {
    const ui = this.termUi!;
    ui.begin();
    for (const owner of BOTH) {
      const s = this.side(owner);
      const term = s.term;
      if (!term || s.editor) continue;
      const interactive = owner === 'player' && this.simulates('player');
      const col = this.col(owner);
      if (s.app === 'if') drawIfApp(ui, this, owner, term, interactive, col);
      else if (s.app === 'codex') drawCodexApp(ui, this, owner, term, interactive, col);
      else drawTerminalIdle(ui, this, owner, term, col);
    }
    // The RMB swap: a little terminal over the Code's head backspaces the old name and types the new.
    for (const owner of BOTH) {
      const s = this.side(owner);
      const k = (this.now - s.modAt) / MOD_SWAP_MS;
      if (!this.isCode(owner) || k < 0 || k > 1.6) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) continue;
      const half = 0.45;
      const prev = MOD_NAMES[s.prevMod], next = MOD_NAMES[s.mod];
      const shown = k < half ? prev.slice(0, Math.ceil(prev.length * (1 - k / half))) : next.slice(0, Math.ceil(next.length * Math.min(1, (k - half) / half)));
      const w = 104, h = 18, x = f.x - w / 2, y = f.y - 64;
      const a = k > 1.2 ? 1 - (k - 1.2) / 0.4 : 1;
      ui.box(x, y, w, h, CD.screen, 0.8 * a, this.col(owner)(CD.green), a);
      ui.text(x + 4, y + h / 2, `$ ${shown}${Math.floor(this.t * 6) % 2 ? '_' : ''}`, { size: 9, color: CD.green, oy: 0.5, alpha: a });
    }
    ui.end();
    const eu = this.editorUi!;
    eu.begin();
    const s = this.side('player');
    if (s.editor && this.isCode('player') && this.simulates('player')) drawEditor(eu, this, s.editor, this.api.width, this.api.height);
    eu.end();
  }

  // ── Input ──────────────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isCode('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const s = this.side('player');
    const down = pointer.leftButtonDown();
    const rdown = pointer.rightButtonDown();
    const pressed = down && !this.lDown;
    const rpressed = rdown && !this.rDown;
    this.lDown = down;
    this.rDown = rdown;
    const wx = pointer.worldX, wy = pointer.worldY;
    if (s.editor) {
      if (pressed) this.editorUi?.hit(wx, wy)?.act();
      this.pressMode = 'none';
      return;
    }
    if (pressed) {
      const b = s.app !== 'none' ? this.termUi?.hit(wx, wy) : null;
      if (b) { b.act(); this.pressMode = 'ui'; }
      else if (s.term && this.under(s.term, wx, wy)) this.pressMode = 'drag';
      else this.pressMode = 'fire';
    }
    if (!down) this.pressMode = 'none';
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const deny = (): void => { Sfx.play('ui-denied', { volume: 0.3 }); };
    if (down && this.pressMode === 'fire' && this.clickReady('player')) p.castAbility(CODE_ID.click, ctx());
    if (rpressed) this.cycleMod('player');
    const { eKey, rKey, fKey, qKey } = this.api;
    if (just(eKey)) {
      if (s.app === 'if') this.closeApp('player');
      else if (this.eReady('player')) { this.closeApp('player'); p.castAbility(CODE_ID.e, ctx()); }
      else deny();
    }
    if (just(rKey)) {
      if (s.app === 'codex') this.closeApp('player');
      else if (this.rReady('player') && this.opponent('player')) { this.closeApp('player'); p.castAbility(CODE_ID.r, ctx()); }
      else deny();
    }
    if (just(fKey)) {
      if (this.fReady('player')) p.castAbility(CODE_ID.f, ctx());
      else deny();
    }
    if (just(qKey)) p.castAbility(CODE_ID.q, ctx());
  }

  // ── Movement ───────────────────────────────────────────────────────────────

  getPlayerSpeedMult(): number { return this.speedMult(this.api.player, 'player'); }
  getNpcSpeedMult(): number { return this.speedMult(this.api.npc, 'npc'); }

  private speedMult(f: Fighter | undefined, owner: Owner): number {
    if (!f || !this.alive(f)) return 1;
    let m = 1;
    const sl = this.slows.get(f);
    if (sl && sl.until > this.now) m *= sl.mult;
    if ((this.overclock.get(f) ?? 0) > this.now) m *= OVERCLOCK_MULT;
    if (this.isCode(owner) && this.side(owner).hasteUntil > this.now) m *= IF_HASTE;
    return m;
  }

  private rooted(f: Fighter, owner: Owner): boolean {
    return (this.isCode(owner) && !!this.side(owner).editor) || this.windups.some((w) => w.f === f);
  }

  playerVelocity(speed: number): { vx: number; vy: number } | null {
    const p = this.api.player;
    if (!this.alive(p)) return null;
    if (this.rooted(p, 'player')) return { vx: 0, vy: 0 };
    if ((this.reversed.get(p) ?? 0) > this.now) {
      let dx = 0, dy = 0;
      if (this.api.aKey.isDown) dx -= 1;
      if (this.api.dKey.isDown) dx += 1;
      if (this.api.wKey.isDown) dy -= 1;
      if (this.api.sKey.isDown) dy += 1;
      const d = Math.hypot(dx, dy);
      return d ? { vx: (-dx / d) * speed, vy: (-dy / d) * speed } : { vx: 0, vy: 0 };
    }
    return null;
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    if (!n || !this.owns(n)) return false;
    return this.rooted(n, 'npc');
  }

  /** A bot with reversed controls stumbles about rather than closing in. */
  npcBlinded(): boolean {
    const n = this.api.npc;
    return !!n && (this.reversed.get(n) ?? 0) > this.now;
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const p = this.api.player;
    const m = p ? this.mods.get(p) : undefined;
    const e = m?.slots.get(abilityId);
    if (e) {
      const cd = modCooldown(e.def);
      return Phaser.Math.Clamp(1 - (e.readyAt - time) / cd, 0, 1);
    }
    if (!this.isCode('player')) return null;
    const s = this.side('player');
    const r = (key: string, ms: number): number => Phaser.Math.Clamp(1 - ((s.readyAt[key] ?? 0) - time) / ms, 0, 1);
    switch (abilityId) {
      case CODE_ID.click: return r('click', this.clickCd('player'));
      case CODE_ID.e: return s.app === 'if' ? 1 : r('e', E_CD);
      case CODE_ID.r: return s.app === 'codex' ? 1 : r('r', this.codexCd('player'));
      case CODE_ID.f: return r('quit', this.quitCd('player'));
      case CODE_ID.q: return s.editor ? Math.max(0, s.editor.until - time) / EDIT_MS : null;
    }
    return null;
  }

  // ── Online ─────────────────────────────────────────────────────────────────

  /** Online pseudo-casts, all `cdx-`. They describe the sender's Code (our npc) or act on our own body. */
  replayNet(id: string): boolean {
    if (!id.startsWith('cdx-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const me = this.api.player;
    const them = this.api.npc;
    const s = this.side('npc');
    switch (head) {
      case 'cdx-tm': {
        const term = this.ensureTerm('npc');
        term.tx = this.mx(n(0));
        term.ty = n(1);
        break;
      }
      case 'cdx-ap':
        if (rest[0] === 'none') { s.app = 'none'; s.draft = null; s.codexChanges = 0; }
        break;
      case 'cdx-md':
        s.prevMod = s.mod;
        s.mod = Phaser.Math.Clamp(Math.round(n(0)), 0, MODIFIERS.length - 1);
        s.modAt = this.now;
        break;
      case 'cdx-ed':
        if (rest[0] === '0') s.editor = null;
        break;
      case 'cdx-cx':
        if (this.alive(me) && ['dmg', 'cd', 'spd', 'size'].includes(rest[1]) && (rest[2] === '1' || rest[2] === '-1')) {
          this.addStatEdit(me, rest[0], rest[1] as StatId, Number(rest[2]));
          if (++s.codexChanges === CODEX_CHANGES) this.crashBoom('npc');
        }
        break;
      case 'cdx-mod':
        if (this.alive(me)) this.installMods(me, 'npc', decodeMods(rest.join(':')));
        break;
      case 'cdx-ma': {
        const a = ACTIONS[n(0)];
        if (a && this.alive(them)) {
          this.onFighterCast(them, '');
          this.runAction('npc', them, '', a.id, this.mx(n(1)), n(2));
        }
        break;
      }
      case 'cdx-fq':
        if (this.alive(me)) this.api.interruptBody(me);
        for (const o of BOTH) if (this.side(o).term && this.appOpen(o) && this.simulates(o)) {
          if (this.side(o).editor) this.endEditor(o, false);
          this.closeApp(o, true);
        }
        break;
      case 'cdx-kb':
        if (this.alive(me)) this.push(me, n(0) / 1000, n(1), 220);
        break;
      case 'cdx-sl':
        if (this.alive(me)) this.slows.set(me, { mult: n(0) / 100, until: this.now + n(1) });
        break;
      case 'cdx-uc':
        if (this.alive(me)) me.addUltCharge(n(0));
        break;
      case 'cdx-tg': {
        const term = this.side('player').term;
        if (term) this.moveTerm(term, this.mx(n(0)), n(1));
        break;
      }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every geometry read kit-side and side-effect free:
  //   Terminal → burn + If[] `foe.under`: the bot drags its terminal over the target
  //     (`npcTermGoal`) and steps out from under it itself (`npcOffTerminal`).
  //   Force Quit → detonation: with an app open in any terminal near the target, or the target
  //     right in front, it snaps (`npcQuitValue`).
  //   Modifier ↔ range: it right-clicks toward the modifier that suits the distance (`npcWantMod`).
  //   If[] (random statements, as designed), the Codex's five nerfs, and the Mod Editor on charge.

  /** Where the bot wants its terminal: over the target, led a little along their motion. */
  npcTermGoal(target: Fighter): Pt {
    const body = target.body as Phaser.Physics.Arcade.Body | null;
    return { x: target.x + (body?.velocity.x ?? 0) * 0.4, y: target.y + (body?.velocity.y ?? 0) * 0.4 };
  }

  /** A step out from under the bot's own terminal, or null when clear. */
  npcOffTerminal(self: Fighter): Pt | null {
    const term = this.side('npc').term;
    if (!term || !this.under(term, self.x, self.y, 14)) return null;
    const dx = self.x - term.x, dy = self.y - term.y;
    const exitX = Math.abs(dx) / term.w > Math.abs(dy) / term.h;
    return exitX
      ? this.clamp(term.x + Math.sign(dx || 1) * (term.w / 2 + 40), self.y)
      : this.clamp(self.x, term.y + Math.sign(dy || 1) * (term.h / 2 + 40));
  }

  /** Worth a Force Quit: the target in the block, or an open app in a terminal by the target. */
  npcQuitValue(target: Fighter, dist: number): boolean {
    if (dist < QUIT_AHEAD + QUIT_W / 2) return true;
    for (const o of BOTH) {
      const so = this.side(o);
      if (so.term && this.appOpen(o) && this.under(so.term, target.x, target.y, this.appReach('npc'))) return true;
    }
    return false;
  }

  /** Worth opening the Codex. Segfault waits for the target to be in the crash, but not forever. */
  npcCodexValue(target: Fighter, dist: number): boolean {
    const s = this.side('npc');
    if (!this.focus('npc', 'segfault')) return dist < 600;
    return (!!s.term && this.under(s.term, target.x, target.y, SEG_REACH)) || this.now > (s.readyAt.r ?? 0) + 6000;
  }

  npcWantMod(dist: number): number {
    if (dist < 170) return MOD.splice;
    if (dist > 380) return MOD.bad;
    if (dist > 270) return MOD.loop;
    return Math.floor(this.t / 6) % 2 ? MOD.frag : MOD.dupe;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc');
    const tgt = b.target;
    if (s.editor) { this.botTermGoal = null; return null; }
    this.botTermGoal = this.npcTermGoal(tgt);

    if (!b.skipSpecials) {
      if (b.self.getCooldownRatio(CODE_ID.q) >= 1 && b.dist < 520) { const c = cast(CODE_ID.q); if (c) return c; }
      if (this.fReady('npc') && this.npcQuitValue(tgt, b.dist)) { const c = cast(CODE_ID.f, tgt.x, tgt.y); if (c) return c; }
      if (this.eReady('npc') && (s.ifs.length < this.ifMax('npc') || Math.random() < 0.15)) { const c = cast(CODE_ID.e); if (c) return c; }
      if (this.rReady('npc') && this.npcCodexValue(tgt, b.dist)) { const c = cast(CODE_ID.r); if (c) return c; }
    }

    const want = this.npcWantMod(b.dist);
    if (s.mod !== want && this.now - s.modAt > 500) this.cycleMod('npc');

    const off = this.npcOffTerminal(b.self);
    if (off) b.moveToward(off.x, off.y, 6);
    else if (b.dist < 150) {
      const a = Math.atan2(b.self.y - tgt.y, b.self.x - tgt.x);
      b.moveToward(b.self.x + Math.cos(a) * 120, b.self.y + Math.sin(a) * 120, 10);
    } else if (b.dist > 360) b.moveToward(tgt.x, tgt.y, 300);

    const range = s.mod === MOD.splice ? SPLICE_RANGE : s.mod === MOD.bad ? 900 : 560;
    if (this.clickReady('npc') && b.dist < range) return cast(CODE_ID.click, b.aimX, b.aimY);
    return null;
  }
}
