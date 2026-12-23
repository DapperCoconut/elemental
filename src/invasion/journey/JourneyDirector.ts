import Phaser from 'phaser';
import { Fighter } from '../../entities/Fighter';
import type { Element } from '../../elements/Element';
import { Sfx, Music } from '../../audio';
import type { BossAoeOpts, Husk } from '../Husk';
import { BASIC_HUSK, getHuskVariant, huskTextureKey, rollLightningVariant, type HuskVariantDef, type InvasionTheme } from '../HuskVariants';
import { journeyScreens } from './content';
import { blankState, JourneyCore, RETRIES, TUBE_X, type CoreWorld, type Focus } from './JourneyCore';
import { frontRect, inRect } from './JourneyHazards';
import { PLAY } from './JourneyNav';
import type { BossHost, Host, Job, Person, Rule } from './JourneyScript';
import { JourneyMap } from './JourneyMap';
import { JourneyParty, type BotJob } from './JourneyParty';
import {
  T_CARRIED, T_DELIVERED, T_DONE, T_GROUND, T_LIVE, T_WAIT, type JourneyEv, type JourneyResult, type JourneyRunOptions, type LayerId, type Mob, type NetJourneyState, type Pt, type Rect,
} from './JourneyTypes';

export interface DirectorWorld extends Omit<CoreWorld, 'standPlayer'> {
  readonly map: JourneyMap;
  readonly elementId: string;
  readonly difficultyId: string;
  /** Co-op players on the other machines. Empty when solo. */
  allies(): { slot: number; fighter: Fighter; downed: boolean }[];
  readonly online: boolean;
  /** Co-op: the host's own down state lives in the co-op kit. */
  standOnline(): void;
  reviveAlly(slot: number): void;
  relay(e: JourneyEv): void;
  spawn(v: HuskVariantDef, x: number, y: number): Husk | null;
  clearHusks(): void;
  /** The number husk health, bite and pace are scaled by. */
  setLevel(n: number): void;
  damageTarget(t: Fighter, n: number): void;
  aoe(from: Husk, o: BossAoeOpts): void;
  warn(x: number, y: number, r: number, c: number, ms: number): void;
  addShards(n: number): void;
  /** `n` screens of the journey are behind you. */
  screenCleared(n: number): void;
  finish(): void;
}

type Worker = Person;
/** One of the dead on its way up, under a green circle. */
interface Rising { v: HuskVariantDef; x: number; y: number; at: number; ms: number }

const NPC_ELEMENT: Element = { id: 'journey-npc', name: 'Survivor', color: 0xffffff, emoji: '', abilities: [] };
const STEP_GAP = 700;
const CANNON_MS = 13000;
/** How long a green circle shows before what is under it is out. */
const RISE_MS = 1350;
/** The holes of a den, around its middle. */
const DEN: [number, number][] = [[0, 0], [-52, -14], [50, -18], [-26, 36], [32, 34]];
/** Few, but each one matters: how the numbers written on the screens become the dead you meet. */
const HORDE = { count: 0.5, every: 1.85, hp: 2.4, bite: 2.6 };

/** Somebody the dead can smell. What you see of them is drawn by the stage. */
class Survivor extends Fighter {
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, huskTextureKey(BASIC_HUSK), NPC_ELEMENT, 100000, 0);
    const b = this.body as Phaser.Physics.Arcade.Body;
    b.setImmovable(true); b.moves = false;
    this.setAlpha(0).setHealthBarVisible(false);
  }
}

/** Runs a journey: the host's machine, or a solo player's. */
export class JourneyDirector extends JourneyCore {
  readonly party: JourneyParty;
  kills = 0;
  escaped = false;
  private readonly humans: number;
  private readonly partySize: number;
  private stepKills = 0;
  /** Solo: the section whose second wind has been spent. */
  private windUsed = -1;
  private stepAt = 0;
  private gap = 0;
  private spawnAt = 0;
  private spawned = 0;
  private surges = 0;
  private leaveIn = -1;
  private openFor = 0;
  private downFor = 0;
  private ended = false;
  private opened = 0;
  private npc: Survivor | null = null;
  private npcHelp = 0;
  private pumpV = 0;
  private cartLen = 0;
  private boss: Husk | null = null;
  private bossNext = 0;
  private bossRally = 0;
  private intents = new Map<number, boolean>();
  private lightHp = new Map<number, number>();
  private fuses = new Map<Husk, number>();
  private gnaw = new Map<Husk, { i: number; at: number }>();
  private ways = new Map<Husk, { until: number; x: number; y: number }>();
  private pots: { x: number; y: number; from: number; until: number; tick: number }[] = [];
  private floorAt = 0;
  private bombFor = new Set<Husk>();
  private standing: Rect[] = [];
  private rising: Rising[] = [];
  private denTurn = 0;
  private folk: Person[] = [];
  private wards = new Map<string, { f: Survivor; hp: number; seen: number }>();
  private hosts!: Record<LayerId, Host>;
  private began: Record<LayerId, number> = { w: 0, u: 0, v: 0 };
  private dt = 0;
  private struckNow = 0;
  private huskHp = new Map<Husk, number>();
  private lastHps = new Map<number, number>();
  private pads = new Map<Husk, Record<string, number>>();
  private takenJobs = new Map<number, Job>();
  private lost: string | null = null;
  private frame = 0;
  private held0 = new Map<number, boolean>();

  constructor(private w: DirectorWorld, opts: JourneyRunOptions) {
    super({
      get scene() { return w.scene; }, get player() { return w.player; }, get mySlot() { return w.mySlot; }, get harm() { return w.harm; },
      husks: () => w.husks(), standPlayer: () => {},
    }, opts.isle);
    this.humans = opts.humans ?? 1;
    this.partySize = Math.max(this.humans, Math.min(4, opts.partySize));
    const me = this;
    this.cw = {
      get scene() { return w.scene; }, get player() { return w.player; }, get mySlot() { return w.mySlot; }, get harm() { return w.harm; },
      husks: () => w.husks(),
      standPlayer: (frac) => { if (w.online) { w.standOnline(); w.player.heal(Math.round(w.player.maxHp * frac)); } else me.party.standPlayer(frac); },
    };
    this.party = new JourneyParty({
      get scene() { return w.scene; }, map: w.map, get player() { return w.player; }, core: null, get elementId() { return w.elementId; },
      livingHusks: () => w.husks(), showFloatingText: () => { /* no words over the fight */ }, get wave() { return me.level * 0.5; },
      get nav() { return me.nav; },
      anchor: () => me.anchor(), jobFor: (i) => me.jobFor(i),
      leaving: () => (me.st.ex && me.def && (me.def.exit.r ?? 0) < 400 ? me.def.exit : null),
      danger: (x, y) => me.dangerAt(x, y) || me.pots.some((p) => w.scene.time.now < p.until && Math.hypot(p.x - x, p.y - y) < 52),
      fallen: () => me.fallen(), reviveHuman: (f) => me.reviveHuman(f),
    });
    this.party.reset(this.partySize - this.humans, !w.online);
    this.hosts = { w: this.makeHost('w'), u: this.makeHost('u'), v: this.makeHost('v') };
    this.go(0);
  }

  destroy(): void {
    this.party.destroyAll();
    this.npc?.destroy(); this.npc = null;
    this.dropWards();
    super.destroy();
  }

  get level(): number { return 1 + Math.max(0, this.st.s) * 0.3; }
  get result(): JourneyResult {
    return { isle: this.journey.isle, escaped: this.escaped, section: this.flat?.section ?? this.journey.sections.length - 1, screen: Math.min(this.st.s, this.screens.length - 1), screens: this.screens.length, ms: this.elapsed, kills: this.kills };
  }

  // ── Bookkeeping InvasionKit asks for ───────────────────────────────

  owns(f: Fighter): boolean { return f === this.npc || this.wardOf(f) !== null || this.party.owns(f); }
  damage(f: Fighter, n: number): void {
    if (this.st.c < 0 || this.st.ex === 99) return;
    if (f === this.npc) { if (this.st.npc && this.st.npc[2] > 0) this.st.npc[2] = Math.max(0, this.st.npc[2] - n * 0.24); return; }
    const ward = this.wardOf(f);
    if (ward) { ward.hp = Math.max(0, ward.hp - n); return; }
    f.takeDamage(n);
  }
  extraTargets(): Fighter[] { return [...this.party.inRoom(this.st.s), ...(this.npc && (this.st.npc?.[2] ?? 0) > 0 ? [this.npc] : []), ...[...this.wards.values()].filter((q) => q.hp > 0).map((q) => q.f)]; }
  isPlayerDowned(): boolean { return this.party.isPlayerDowned; }
  setIntent(slot: number, hold: boolean): void { this.intents.set(slot, hold); }
  onHuskKilled(h: Husk): void {
    this.fuses.delete(h); this.gnaw.delete(h); this.ways.delete(h); this.pads.delete(h);
    this.struckNow += this.huskHp.get(h) ?? 0; this.huskHp.delete(h);
    if (this.st.s < this.screens.length) for (const q of this.live()) q.rule.killed?.(this.hosts[q.l], h);
    if (this.st.s >= this.screens.length) return;
    this.kills++; this.stepKills++; this.st.kl = this.kills;
    if (h.variant.id === 'jrn-nest') { this.emit({ k: 'boom', x: h.x, y: h.y, r: 80, c: 0xff7a20, d: 0 }); this.w.addShards(4); }
  }
  /** For the snapshot. */
  netState(): NetJourneyState {
    const s = this.st, r = Math.round;
    return { ...s, p: r(s.p), t: r(s.t * 10) / 10, c: r(s.c), th: s.th.map((q) => [r(q[0]), r(q[1]), q[2], r(q[3])]), br: s.br.map(r), fr: r(s.fr), cn: r(s.cn), w: s.w.map(cents), u: s.u.map(cents), v: s.v.map(cents), npc: s.npc ? [r(s.npc[0]), r(s.npc[1]), r(s.npc[2]), s.npc[3]] : undefined, b: this.party.snapshot() };
  }

  private emit(e: JourneyEv): void { this.onEvent(e, this.w.scene.time.now); this.w.relay(e); }
  private say(lines: { who?: string; text: string }[] | undefined): void { for (const l of lines ?? []) this.emit({ k: 'say', ...l }); }

  // ── Rules and scripts ──────────────────────────────────────────────

  private ruleOn = false;
  private bossHost!: BossHost;

  private makeHost(l: LayerId): Host {
    const me = this, view = this.view(l);
    const host = {
      get dt() { return me.dt; }, get age() { return (me.w.scene.time.now - me.began[l]) / 1000; }, get people() { return me.folk; },
      get party() { return me.partySize; }, get struck() { return me.struckNow; },
      rnd: () => Math.random(),
      person: (id) => me.folk.find((p) => p.id === id),
      nearest: (x, y, r = 1e9) => { let best: Person | null = null, bd = r; for (const p of me.folk) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } } return best; },
      count: (x, y, r) => me.folk.filter((p) => Math.hypot(p.x - x, p.y - y) < r).length,
      say: (text, who) => me.say([{ who, text }]),
      sfx: (id, volume = 0.6) => me.emit({ k: 'sfx', i: id, v: volume }),
      blast: (x, y, r, color, hurt, dead) => me.blast(x, y, r, color, hurt, dead),
      fx: (f, ...n) => me.emit({ k: 'fx', l, f, n: n.map(cents) }),
      hurt: (id, n) => { if (id >= 10) me.party.list[id - 10]?.takeDamage(Math.round(n * 0.7)); else me.emit({ k: 'hurt', s: id, d: n }); },
      heal: (id, share) => { if (id >= 10) { const c = me.party.list[id - 10]; c?.heal(Math.round(c.maxHp * share)); } else me.emit({ k: 'heal', s: id, f: share }); },
      shove: (id, x, y) => { if (id >= 10) me.shove(id, x, y); else me.emit({ k: 'shove', s: id, x, y }); },
      summon: (v, x, y, ms = RISE_MS) => {
        const at = x === undefined || y === undefined ? me.denHole() : { x, y };
        if (at && me.w.husks().length + me.rising.length < 40) me.raise(at.x, at.y, v ? getHuskVariant(v) : me.rollDead(), ms);
      },
      smite: (x, y, r, n) => { for (const h of me.w.husks()) if (Math.hypot(h.x - x, h.y - y) < r + 12) h.takeForeignDamage(n); },
      take: (i, id) => { const q = me.st.th[i]; if (q) { q[2] = T_CARRIED; q[3] = id * 1000 + 100; me.emit({ k: 'sfx', i: 'ui-equip', v: 0.5 }); } },
      drop: (i) => { const q = me.st.th[i]; if (!q || q[2] !== T_CARRIED) return; const at = me.whereIs(Math.floor(q[3] / 1000)) ?? { x: q[0], y: q[1] }, n = me.nav!.nearest(at.x, at.y); q[0] = n.x; q[1] = n.y; q[2] = T_GROUND; q[3] = 0; },
      ward: (key, x, y, max) => {
        const id = l + key; let q = me.wards.get(id);
        if (!q) me.wards.set(id, q = { f: new Survivor(me.w.scene, x, y), hp: max, seen: 0 });
        q.seen = me.frame; q.f.setPosition(x, y); (q.f.body as Phaser.Physics.Arcade.Body).updateFromGameObject?.(); q.f.downed = q.hp <= 0;
        return { hp: q.hp };
      },
      setWard: (key, hp) => { const q = me.wards.get(l + key); if (q) q.hp = hp; },
      open: (b) => me.block(b, false), close: (b) => me.block(b, true),
      shards: (n) => me.w.addShards(n),
      tally: (a, b) => { me.st.n = [Math.min(a, b), b]; }, timer: (t) => { me.st.t = t; }, progress: (k) => { me.st.p = Math.max(0, Math.min(1, k)) * 1000; },
      done: () => { if (l === 'v') me.finishStep(); },
      lose: (why) => { me.lost ??= why; },
    } as Omit<Host, keyof typeof view>;
    const out = Object.create(null) as Host;
    for (const src of [view, host]) Object.defineProperties(out, Object.getOwnPropertyDescriptors(src));
    if (l === 'v') this.bossHost = Object.defineProperties(Object.create(null), {
      ...Object.getOwnPropertyDescriptors(out),
      aoe: { value: (h: Husk, x: number, y: number, r: number, d: number, color: number, warnMs: number) => me.w.aoe(h, { x, y, radius: r, damage: d * me.w.harm, color, warnMs }) },
      prey: { value: (h: Husk) => out.nearest(h.x, h.y) },
    }) as BossHost;
    return out;
  }

  private block(id: string, on: boolean): void {
    const i = (this.def?.blockers ?? []).findIndex((b) => b.id === id);
    if (i >= 0) { if (on) this.st.m[1] &= ~(1 << i); else this.st.m[1] |= 1 << i; }
  }

  private startRule(l: LayerId): void {
    this.began[l] = this.w.scene.time.now;
    const rule = this.ruleOf(l);
    if (!rule) return;
    this.st[l] = [];
    rule.begin?.(this.hosts[l]);
    if (rule.begin && !this.st[l].length) this.st[l].push(0);
  }

  private tickRules(): void {
    for (const l of ['w', 'u'] as const) if (this.st[l].length || !this.ruleOf(l)?.begin) this.ruleOf(l)?.tick?.(this.hosts[l]);
    for (const [id, q] of this.wards) if (this.frame - q.seen > 3) { q.f.destroy(); this.wards.delete(id); }
  }

  private dropWards(): void { for (const q of this.wards.values()) q.f.destroy(); this.wards.clear(); }
  private wardOf(f: Fighter): { hp: number } | null { for (const q of this.wards.values()) if (q.f === f) return q; return null; }

  roleOf(h: Husk) { return this.stage.roleOf(h.variant.id); }

  /** Who has just been bitten, and how hard the dead are being hit. */
  private senseHarm(people: Worker[], alive: Husk[]): void {
    for (const h of alive) { const was = this.huskHp.get(h); if (was !== undefined && h.hp < was) this.struckNow += was - h.hp; this.huskHp.set(h, h.hp); }
    for (const p of people) {
      const was = this.lastHps.get(p.id) ?? p.f.hp, lost = was - p.f.hp;
      this.lastHps.set(p.id, p.f.hp);
      if (lost < 1 || !alive.some((h) => Math.hypot(h.x - p.x, h.y - p.y) < 74 * h.sizeMult)) continue;
      for (const q of this.live()) q.rule.bitten?.(this.hosts[q.l], p, lost);
    }
  }

  private everybody(): { id: number; f: Fighter }[] {
    return [{ id: this.w.mySlot, f: this.w.player }, ...this.w.allies().map((a) => ({ id: a.slot, f: a.fighter })), ...this.party.list.map((c, i) => ({ id: 10 + i, f: c as Fighter }))];
  }
  everyone(): { id: number; x: number; y: number }[] { return this.everybody().filter((p) => p.f.active && p.f.hp > 0 && !p.f.downed).map((p) => ({ id: p.id, x: p.f.x, y: p.f.y })); }

  /** What there is to do, best first, for anybody. */
  jobsFor(p: Person): Job[] {
    if (this.st.ex || this.gap > 0) return [];
    return (['u', 'v', 'w'] as const).flatMap((l) => (l === 'v' && this.st.dn ? [] : this.ruleOf(l)?.jobs?.(this.hosts[l], p) ?? []));
  }

  /** Spare hands: each bot takes the first job nobody has. They let the players choose first. */
  private assignJobs(people: Worker[]): void {
    const s = this.step, crew = s?.kind === 'script' ? s.script.crew ?? 1 : 1;
    const bots = people.filter((p) => p.bot), taken = new Set<string>(), had = this.takenJobs;
    this.takenJobs = new Map();
    if (this.st.ex || (this.w.scene.time.now - this.stepAt < 2600 && this.humans > 0 && !this.w.player.downed)) return;
    let n = 0;
    for (const p of [...bots].sort((a, b) => Number(this.carrying(b.id) >= 0) - Number(this.carrying(a.id) >= 0) || Number(had.has(b.id)) - Number(had.has(a.id)))) {
      const full = n >= crew + (this.w.player.downed ? 1 : 0), open = this.jobsFor(p).filter((j) => j.all || full ? j.all : j.many || (!taken.has(j.key) && !people.some((q) => !q.bot && q.hold && Math.hypot(q.x - j.x, q.y - j.y) < REACH2)));
      const was = had.get(p.id), j = open.find((q) => q.key === was?.key) ?? open[0];
      if (!j) continue;
      taken.add(j.key); this.takenJobs.set(p.id, j); n++;
    }
  }
  private atWork(i: number): boolean {
    const j = this.jobFor(i), c = this.party.list[i];
    return !!j?.work && (this.step?.kind !== 'script' || Math.hypot(c.x - j.x, c.y - j.y) < REACH2);
  }

  /** Bots walk at whatever pace the ground lets them. */
  private pace(c: Fighter, who: number, _delta: number): void {
    const k = this.ruleSpeed(who, c.x, c.y), b = c.body as Phaser.Physics.Arcade.Body | null;
    if (b && k !== 1) b.setVelocity(b.velocity.x * k, b.velocity.y * k);
  }

  // ── Moving through it ──────────────────────────────────────────────

  private go(i: number, retry = false): void {
    this.w.clearHusks();
    this.npc?.destroy(); this.npc = null; this.boss = null;
    this.dropWards(); this.rising = []; this.denTurn = 0; this.huskHp.clear(); this.lastHps.clear(); this.pads.clear(); this.takenJobs.clear(); this.pushes.clear(); this.lost = null; this.ruleOn = false;
    this.fuses.clear(); this.gnaw.clear(); this.ways.clear(); this.pots = []; this.bombFor.clear();
    const rt = this.st.rt - (retry ? 1 : 0), def = journeyScreens(this.journey.isle)[i]?.def;
    this.st = { ...blankState(), s: i, rt, kl: this.kills, c: -this.cardMs(i, retry), br: (def?.barricades ?? []).map(() => 1000) };
    this.leaveIn = -1; this.openFor = 0; this.downFor = 0; this.gap = 0; this.intents.clear(); this.lightHp.clear();
    this.w.map.currentRoom = i;
    this.w.setLevel(this.level);
    if (!def) return;
    this.w.map.home = { ...def.enter };
    this.party.outfit(this.level);
    this.placeDue = true;
    Music.play('invasion', { intensity: Math.min(1, 0.35 + (i / this.screens.length) * 0.4) });
  }
  private placeDue = false;

  protected navChanged(): void { this.standing = []; this.syncBarricades(); }

  private syncBarricades(): void {
    const up = (this.def?.barricades ?? []).filter((_, i) => this.st.br[i] > 0).map((b) => b.rect);
    if (up.length !== this.standing.length) { this.standing = up; this.nav?.setBarricades(up); }
  }

  private begin(k: number): void {
    const st = this.st, def = this.def!;
    st.v = []; st.dn = 0; this.takenJobs.clear();
    st.k = k; st.p = -1; st.t = -1; st.n = [0, 0]; st.th = []; st.npc = undefined;
    this.npc?.destroy(); this.npc = null;
    this.stepKills = 0; this.spawned = 0; this.surges = 0; this.opened = 0;
    this.stepAt = this.w.scene.time.now; this.spawnAt = this.stepAt + 300;
    const s = def.steps[k];
    if (k === 0) this.say(def.intro);
    this.say(s.say);
    const thing = (p: Pt, state: number): [number, number, number, number] => [p.x, p.y, state, 0];
    switch (s.kind) {
      case 'clear': st.n = [0, this.toKill(s.n)]; break;
      case 'hold': st.t = s.secs; break;
      case 'work': st.th = s.at.map((p, i) => thing(p, s.ordered && i > 0 ? T_WAIT : T_LIVE)); st.n = [0, s.at.length]; break;
      case 'fetch': st.th = s.from.map((p) => thing(p, T_GROUND)); st.n = [0, s.need ?? s.from.length]; break;
      case 'relay': st.th = s.at.map((p) => thing(p, T_LIVE)); st.n = [0, s.at.length]; break;
      case 'push': {
        st.th = [thing(s.path[0], T_LIVE)]; st.p = 0; this.cartLen = 0;
        for (let i = 1; i < s.path.length; i++) this.cartLen += Math.hypot(s.path[i].x - s.path[i - 1].x, s.path[i].y - s.path[i - 1].y);
        break;
      }
      case 'nests': for (const p of s.at) { const h = this.w.spawn(getHuskVariant('jrn-nest'), p.x, p.y); if (h) { const b = h.body as Phaser.Physics.Arcade.Body; b.setImmovable(true); b.moves = false; } } st.n = [0, s.at.length]; break;
      case 'search': st.th = s.at.map((p) => thing(p, T_LIVE)); break;
      case 'guard': st.npc = [s.at.x, s.at.y, s.hp, s.hp]; st.t = s.secs; st.p = 0; this.npc = new Survivor(this.w.scene, s.at.x, s.at.y); break;
      case 'boss': {
        const at = this.nav!.nearest(s.at.x, s.at.y);
        this.boss = this.w.spawn(getHuskVariant(s.variant), at.x, at.y);
        if (this.boss) { const q = 0.55 + this.partySize * 0.1125; this.boss.maxHp = Math.round(this.boss.maxHp * q); this.boss.hp = this.boss.maxHp; }
        this.bossNext = this.stepAt + 3200; this.bossRally = this.stepAt + 9000;
        Sfx.play('boss-intro'); Music.play('boss', { intensity: 0.7 });
        this.say([{ text: s.name }]);
        break;
      }
      case 'ride': st.th = [thing(s.pump, T_LIVE)]; st.p = 0; this.pumpV = 0.5; break;
      case 'stand': st.t = s.secs; st.p = 0; Music.play('invasion', { intensity: 0.95 }); break;
      case 'script': this.startRule('v'); if (s.script.finale) Music.play('invasion', { intensity: 0.95 }); break;
      default: break;
    }
    for (const p of s.mob?.rise ?? []) this.raise(p.x, p.y, this.rollDead());
    for (let i = 0; i < this.some(s.mob?.burst ?? 0); i++) this.spawnOne(s.mob!);
  }

  private finishStep(): void {
    const st = this.st, def = this.def!, s = def.steps[st.k], a = s.after;
    if (st.dn) return;
    st.dn = 1; this.takenJobs.clear();
    // Whatever was in anybody's arms is put down with the job.
    st.th = st.th.filter((q) => q[2] !== T_CARRIED);
    for (const id of a?.open ?? []) { const i = (def.blockers ?? []).findIndex((b) => b.id === id); if (i >= 0) st.m[1] |= 1 << i; }
    if (a?.blast) this.blast(a.blast.x, a.blast.y, a.blast.r, 0xff8a30, a.blast.friendly ? 0 : 46, 900);
    this.say(a?.say);
    this.w.addShards(2 + Math.round(this.level));
    Sfx.play('star', { volume: 0.6 });
    if (s.kind === 'boss') Music.play('invasion', { intensity: 0.6 });
    if (st.k + 1 < def.steps.length) { this.gap = STEP_GAP; st.p = -1; st.t = -1; return; }
    st.ex = 1; st.p = -1; st.t = -1; this.openFor = 0;
    this.spawnAt = this.w.scene.time.now + 1500;
    this.w.screenCleared(st.s + 1);
    Sfx.play('unlock', { volume: 0.7 });
  }

  // ── A frame ────────────────────────────────────────────────────────

  update(time: number, delta: number, alive: Husk[]): void {
    const st = this.st;
    if (this.ended) { this.updateCore(time, delta); return; }
    st.c += delta;
    if (st.s >= this.screens.length) {
      if (st.c >= 0) { this.ended = true; this.w.finish(); }
      this.updateCore(time, delta);
      return;
    }
    this.updateCore(time, delta);
    if (this.placeDue && this.nav) { this.placeDue = false; this.party.place(this.def!.enter, st.s, 0.4); this.standing = []; this.syncBarricades(); }
    const body = this.w.player.body as Phaser.Physics.Arcade.Body | null;
    if (st.c < 0) { body?.setVelocity(0, 0); this.party.update(time, delta); return; }

    if (st.ex === 99) {
      this.leaveIn -= delta;
      if (this.leaveIn <= 0) {
        if (this.isLast) { this.escaped = true; this.w.addShards(40 + st.rt * 15); this.go(this.screens.length); } else this.go(st.s + 1);
      }
      return;
    }
    this.dt = delta / 1000; this.frame++;
    if (!this.ruleOn) { this.ruleOn = true; this.startRule('w'); this.startRule('u'); }
    if (st.k < 0) { this.begin(0); }
    else if (this.gap > 0) { this.gap -= delta; if (this.gap <= 0) this.begin(st.k + 1); }

    const people = this.workers();
    this.folk = people;
    this.senseHarm(people, alive);
    this.assignJobs(people);
    for (const h of alive) this.special(h, time);
    this.moveBodies(alive, time);
    this.tickFloor(alive, time, delta);
    this.tickFront(delta);
    this.workAll(people, delta, time);
    this.tickRules();
    if (!st.ex && this.gap <= 0) this.tickStep(people, alive, delta, time);
    this.struckNow = 0;
    this.tickRising(time);
    if (this.lost) { const why = this.lost; this.lost = null; this.failSection(why); return; }
    this.tickSpawns(time, alive);
    this.party.update(time, delta);
    this.party.list.forEach((c, i) => {
      if (!c.downed) { this.pace(c, 10 + i, delta); this.blow(c, 10 + i, delta); }
      if (!this.dragClear(c, delta)) this.hold(c, 15);
    });
    if (st.cn < 100 && this.def?.cannon) st.cn = Math.min(100, st.cn + (delta / CANNON_MS) * 100);
    if (st.ex) this.tickExit(people, delta);
    this.checkWipe(delta);
  }

  private workers(): Worker[] {
    const me = this.w.player, out: Worker[] = [{ id: this.w.mySlot, f: me, x: me.x, y: me.y, bot: false, hold: this.held, tap: false, rate: 1 }];
    for (const a of this.w.allies()) out.push({ id: a.slot, f: a.fighter, x: a.fighter.x, y: a.fighter.y, bot: false, hold: !!this.intents.get(a.slot), tap: false, rate: 1 });
    this.party.list.forEach((c, i) => out.push({ id: 10 + i, f: c, x: c.x, y: c.y, bot: true, hold: this.atWork(i), tap: false, rate: this.step?.kind === 'script' ? 0.62 : 0.42 }));
    for (const p of out) {
      p.tap = p.hold && (p.bot ? (this.frame + p.id * 7) % 30 === 0 : !this.held0.get(p.id));
      this.held0.set(p.id, p.hold);
    }
    return out.filter((p) => p.f.active && p.f.hp > 0 && !p.f.downed);
  }

  whereIs(id: number): Pt | null {
    if (id >= 10) return this.party.list[id - 10] ?? null;
    if (id === this.w.mySlot) return this.w.player;
    return this.w.allies().find((a) => a.slot === id)?.fighter ?? null;
  }

  /** What each pair of hands is doing about it. */
  private workAll(people: Worker[], delta: number, time: number): void {
    const st = this.st, s = this.step;
    // Whatever a fallen carrier had, they drop. A torch in a fight does not last.
    for (let i = st.th.length - 1; i >= 0; i--) {
      const q = st.th[i];
      if (q[2] !== T_CARRIED) continue;
      const id = Math.floor(q[3] / 1000), p = people.find((w) => w.id === id), at = p?.f ?? this.whereIs(id);
      if (s?.kind === 'relay') {
        const hp = p?.f.hp ?? 0, was = this.lightHp.get(id) ?? hp;
        if (hp < was - 0.5) q[3] = id * 1000 + Math.max(0, (q[3] % 1000) - 30);
        this.lightHp.set(id, hp);
        if (!p || q[3] % 1000 <= 0) { st.th.splice(i, 1); Sfx.play('sizzle'); if (at) this.say([{ text: 'The light has gone out. Fetch another.' }]); }
      } else if (!p) { const n = this.nav!.nearest(at?.x ?? this.def!.enter.x, at?.y ?? this.def!.enter.y); q[0] = n.x; q[1] = n.y; q[2] = T_GROUND; q[3] = 0; for (const l of this.live()) l.rule.dropped?.(this.hosts[l.l], i); }
      else { q[0] = p.f.x; q[1] = p.f.y; }
    }
    const touched = new Set<number>();
    let pumping = 0, helping = false;
    for (const w of people) {
      if (!w.hold) continue;
      const f = this.focusAt(w.f.x, w.f.y, w.id);
      if (!f) continue;
      const add = (secs: number): boolean => { const q = st.th[f.i]; touched.add(f.i); q[3] += (delta / 1000 / secs) * 100 * w.rate; return q[3] >= 100; };
      switch (f.what) {
        case 'station':
          if (s?.kind === 'work') { if (Math.random() < delta / 300) Sfx.play(s.station === 'pylon' ? 'electric-charge' : 'gear-turn', { volume: 0.25 }); if (add(s.secs)) this.stationDone(f.i); }
          else if (s?.kind === 'relay' && add(0.9)) { const c = this.carrying(w.id); this.stationDone(f.i); if (c >= 0) st.th.splice(c, 1); Sfx.play('flame-burst', { volume: 0.5 }); }
          break;
        case 'item': st.th[f.i][2] = T_CARRIED; st.th[f.i][3] = w.id * 1000 + 100; Sfx.play('ui-equip', { volume: 0.6 }); break;
        case 'source': st.th.push([f.x, f.y, T_CARRIED, w.id * 1000 + 100]); this.lightHp.set(w.id, w.f.hp); Sfx.play('fireball', { volume: 0.4 }); break;
        case 'door': if (s?.kind === 'search') { if (Math.random() < delta / 420) Sfx.play('drum-hit', { volume: 0.35 }); if (add(1.6)) this.openDoor(f.i, w); } break;
        case 'npc': helping = true; this.npcHelp += (delta / 1000) * w.rate; if (this.npcHelp > 2.2 && st.npc) { st.npc[2] = st.npc[3] * 0.6; this.npcHelp = 0; Sfx.play('heal'); } break;
        case 'pump': pumping = Math.max(pumping, w.rate > 0.9 ? 1 : 0.62); break;
        case 'crate': if (!w.bot || w.f.hp < w.f.maxHp * 0.5) this.openCrate(f.i, w); break;
        case 'mend': st.br[f.i] = Math.min(1000, st.br[f.i] + (delta / 1000) * 330 * w.rate); if (Math.random() < delta / 260) Sfx.play('hammer-forge', { volume: 0.3 }); break;
        case 'gun': this.fire(f); break;
        case 'rule': this.ruleOf(f.l!)?.use?.(this.hosts[f.l!], f.i, w); break;
        default: break;
      }
    }
    if (!helping) this.npcHelp = 0;
    // Half-done work slips back a little when it's left.
    if (s?.kind === 'work' || s?.kind === 'search') st.th.forEach((q, i) => { if (q[2] === T_LIVE && !touched.has(i)) q[3] = Math.max(0, q[3] - (delta / 1000) * 3); });
    if (s?.kind === 'ride' && !st.ex) {
      this.pumpV += (pumping - this.pumpV) * Math.min(1, delta / 750);
      st.th[0][3] = this.pumpV * 100;
    }
    this.syncBarricades();
    void time;
  }

  private stationDone(i: number): void {
    const st = this.st, s = this.step;
    st.th[i][2] = T_DONE; st.th[i][3] = 100; st.n[0]++;
    if (s?.kind === 'work' && s.ordered && st.th[i + 1]) st.th[i + 1][2] = T_LIVE;
    Sfx.play('craft-complete', { volume: 0.6 });
  }

  private openDoor(i: number, w: Worker): void {
    const st = this.st, s = this.step;
    if (s?.kind !== 'search') return;
    st.th[i][2] = T_DONE; st.th[i][3] = 100; this.opened++;
    Sfx.play('fear-door', { volume: 0.7 });
    // Never the first one. Often not the second.
    if (this.opened >= s.at.length || (this.opened > 1 && Math.random() < 1 / (s.at.length - this.opened + 1))) { st.p = 1000; return; }
    const loot = s.loot[i];
    if (loot === 'supplies') { this.heal(w, 0.45); this.say([{ text: 'Nobody home. A table laid for five, and a medicine chest they forgot.' }]); return; }
    this.say([{ text: ['They were home.', 'They had been told to wait inside. They did.', 'All of them, still at the table.'][this.opened % 3] }]);
    for (let k = 0; k < this.some(4); k++) this.raise(s.at[i].x + (k - 1.5) * 24, s.at[i].y + 22, k === 0 ? getHuskVariant('jrn-runner') : BASIC_HUSK);
  }

  private openCrate(i: number, w: Worker): void {
    if (this.st.m[0] & (1 << i)) return;
    this.st.m[0] |= 1 << i;
    this.heal(w, 0.5);
    for (const c of this.party.list) if (!c.downed && Math.hypot(c.x - w.f.x, c.y - w.f.y) < 180) c.heal(Math.round(c.maxHp * 0.35));
  }
  private heal(w: Worker, f: number): void { if (w.bot) w.f.heal(Math.round(w.f.maxHp * f)); else this.emit({ k: 'heal', s: w.id, f }); }

  private fire(f: Focus): void {
    if (this.st.cn < 100) return;
    this.st.cn = 0;
    for (const [dy, r] of [[-70, 80], [-128, 105], [-178, 125]] as const) this.blast(f.x, f.y + dy, r, 0xffb040, 0, 120);
  }

  /** Goes up. `d` is what a player in it takes; the dead take `dead`. */
  private blast(x: number, y: number, r: number, c: number, d: number, dead: number): void {
    this.emit({ k: 'boom', x, y, r, c, d });
    for (const h of this.w.husks()) if (Math.hypot(h.x - x, h.y - y) < r + 14 && h !== this.boss) h.takeForeignDamage(dead * (h.variant.id === 'jrn-nest' ? 0.3 : 1));
    if (d > 0) for (const b of this.party.list) if (!b.downed && Math.hypot(b.x - x, b.y - y) < r) b.takeDamage(Math.round(d * 0.7));
  }

  // ── Objectives ─────────────────────────────────────────────────────

  private tickStep(people: Worker[], alive: Husk[], delta: number, time: number): void {
    const st = this.st, s = this.step, dt = delta / 1000;
    if (!s) return;
    const humans = people.filter((p) => !p.bot);
    switch (s.kind) {
      case 'clear': st.n[0] = Math.min(st.n[1], this.stepKills); st.p = (st.n[0] / st.n[1]) * 1000; if (this.stepKills >= st.n[1]) this.finishStep(); break;
      case 'hold': {
        const at = s.at;
        if (!at || humans.some((p) => Math.hypot(p.f.x - at.x, (p.f.y - at.y) * 1.33) < at.r)) st.t -= dt;
        st.p = (1 - Math.max(0, st.t) / s.secs) * 1000;
        if (st.t <= 0) this.finishStep();
        break;
      }
      case 'work': { let p = 0; for (const q of st.th) p += q[3]; st.p = (p / st.th.length) * 10; if (st.n[0] >= s.at.length) this.finishStep(); break; }
      case 'relay': st.p = (st.n[0] / s.at.length) * 1000; if (st.n[0] >= s.at.length) this.finishStep(); break;
      case 'fetch':
        for (const q of st.th) if (q[2] === T_CARRIED && Math.hypot(q[0] - s.to.x, q[1] - s.to.y) < (s.to.r ?? 46) + 8) { q[2] = T_DELIVERED; q[3] = 0; st.n[0]++; Sfx.play('ui-drop', { volume: 0.8 }); this.w.addShards(1); }
        st.p = (st.n[0] / st.n[1]) * 1000;
        if (st.n[0] >= st.n[1]) this.finishStep();
        break;
      case 'push': {
        const q = st.th[0], near = people.filter((p) => Math.hypot(p.f.x - q[0], p.f.y - q[1]) < 82), hands = near.reduce((n, p) => n + (p.bot ? 0.25 : 0.8), 0);
        const foul = alive.some((h) => Math.hypot(h.x - q[0], h.y - q[1]) < 62);
        q[2] = foul || hands <= 0 ? T_WAIT : T_LIVE;
        if (q[2] === T_LIVE) {
          let go = (st.p / 1000) * this.cartLen + s.speed * dt * Math.min(1.5, hands + 0.2);
          st.p = Math.min(1000, (go / this.cartLen) * 1000); q[3] = st.p / 10;
          for (let i = 1; i < s.path.length; i++) {
            const a = s.path[i - 1], b = s.path[i], l = Math.hypot(b.x - a.x, b.y - a.y);
            if (go <= l || i === s.path.length - 1) { const k = Math.min(1, go / l); q[0] = a.x + (b.x - a.x) * k; q[1] = a.y + (b.y - a.y) * k; break; }
            go -= l;
          }
          if (st.p >= 1000) this.finishStep();
        }
        break;
      }
      case 'nests': { const left = this.w.husks().filter((h) => h.variant.id === 'jrn-nest'); st.n[0] = s.at.length - left.length; st.p = (1 - left.reduce((n, h) => n + h.hp / h.maxHp, 0) / s.at.length) * 1000; if (left.length === 0) this.finishStep(); break; }
      case 'search': if (st.p >= 1000) { st.th.forEach((q) => { if (q[2] === T_LIVE) q[2] = T_WAIT; }); this.finishStep(); } break;
      case 'guard': if (st.npc && this.npc) { this.npc.downed = st.npc[2] <= 0; if (st.npc[2] > 0) { st.t -= dt; st.npc[2] = Math.min(st.npc[3], st.npc[2] + dt * 3); } st.p = (1 - st.t / s.secs) * 1000; if (st.t <= 0) { this.npc.destroy(); this.npc = null; this.finishStep(); st.npc = undefined; } } break;
      case 'boss': if (this.boss?.active && this.boss.hp > 0) { st.p = (this.boss.hp / this.boss.maxHp) * 1000; this.captain(this.boss, time); } else { this.boss = null; this.finishStep(); } break;
      case 'ride':
        st.p += ((this.pumpV * 15 * dt) / s.metres) * 1000;
        st.fr = Math.max(0, Math.min(270, st.fr + (0.66 - this.pumpV) * 46 * dt));
        if (st.p >= 1000) { st.fr = 0; this.finishStep(); }
        break;
      case 'stand': {
        st.t -= dt; const k = 1 - st.t / s.secs; st.p = k * 1000;
        // Three times the whole town comes at once.
        if (k > [0.28, 0.56, 0.84][this.surges]) {
          this.surges++;
          Sfx.play('roar', { volume: 0.8 });
          this.say([{ who: 'Odile Brack', text: ['Here they come! All of them!', 'She is past the mole! Hold them! HOLD!', 'Last of it! Do not let go of this pier!'][this.surges - 1] }]);
          for (let i = 0; i < this.some(6 + this.surges * 2); i++) this.spawnOne(s.mob!);
          for (let i = 0; i < Math.min(2, this.surges); i++) this.spawnOne({ ...s.mob!, mix: { 'jrn-armour': 1000 } });
        }
        if (st.t <= 0) { st.t = 0; this.finishStep(); }
        break;
      }
      case 'script': if (!st.dn) s.script.tick?.(this.hosts.v); break;
      default: break;
    }
  }

  /** Volley, then the sabre. He still gives the orders. */
  private captain(h: Husk, time: number): void {
    const hurt = h.hp / h.maxHp;
    if (time >= this.bossNext) {
      this.bossNext = time + (hurt < 0.5 ? 3600 : 5200);
      const t = this.prey().sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
      if (t) {
        const a = Math.atan2(t.y - h.y, t.x - h.x);
        const fan = hurt < 0.5 ? [-0.42, 0, 0.42] : [0];
        for (const q of fan) for (let i = 1; i <= 5; i++) this.w.aoe(h, { x: h.x + Math.cos(a + q) * i * 74, y: h.y + Math.sin(a + q) * i * 74, radius: 40, damage: 24 * this.w.harm, color: 0xff7a2a, warnMs: 780 + i * 110 });
        Sfx.play('reload');
      }
    }
    if (time >= this.bossRally) {
      this.bossRally = time + 14000;
      this.say([{ who: 'Captain Embry', text: ['Close... the line...', 'Hold... until relieved...', 'Names... I have... your names...'][Math.floor(Math.random() * 3)] }]);
      for (let i = 0; i < this.some(3); i++) this.raise(h.x + (i - 1) * 54, h.y + 66, i === 1 ? getHuskVariant('jrn-armour') : BASIC_HUSK);
    }
  }

  // ── The dead ───────────────────────────────────────────────────────

  /** Fewer of you, fewer of them; more real players, more again; and a few less each time a section has beaten you. */
  private get crowd(): number { return ([0.35, 0.35, 0.56, 0.8, 1][this.partySize] + (this.humans - 1) * 0.12) * (1 - (RETRIES - this.st.rt) * 0.12); }

  private prey(): Fighter[] {
    return [this.w.player, ...this.w.allies().map((a) => a.fighter), ...this.extraTargets()].filter((f) => f.active && f.hp > 0 && !f.downed);
  }

  /** A count written for the old thick crowds, as it is sent now. Never nobody. */
  private some(n: number): number { return n > 0 ? Math.max(1, Math.round(n * HORDE.count * this.crowd)) : 0; }
  private toKill(n: number): number { return Math.max(3, Math.round(n * 0.6 * Math.min(1, this.crowd))); }

  /** One of the ordinary dead, at the strength they come at on a journey. */
  private spawnDead(v: HuskVariantDef, x: number, y: number): Husk | null {
    const h = this.w.spawn(v, x, y);
    // Most of a room is elemental now, so each of them is a little less than its mansion self.
    const ease = h?.variant.elementId ? 0.82 : 1;
    if (h) { h.maxHp = Math.round(h.maxHp * HORDE.hp * ease * (this.partySize === 1 ? 0.8 : this.partySize === 2 ? 0.9 : 1)); h.hp = h.maxHp; h.biteDamage = Math.round(h.biteDamage * HORDE.bite * ease * (this.partySize === 1 ? 0.85 : 1)); }
    return h;
  }

  private raise(x: number, y: number, v: HuskVariantDef, ms = RISE_MS): void {
    const n = this.nav!.nearest(x, y);
    if (ms <= 0) { this.arrive(v, n.x, n.y); return; }
    this.rising.push({ v, x: n.x, y: n.y, at: this.w.scene.time.now, ms });
  }

  private arrive(v: HuskVariantDef, x: number, y: number): Husk | null {
    const h = this.spawnDead(v, x, y);
    if (h && v.id === 'jrn-armour') h.shieldHp = Math.round(h.maxHp * 0.5);
    if (h && v.isBoss) { h.maxHp = Math.round(h.maxHp * (0.55 + this.partySize * 0.1125)); h.hp = h.maxHp; }
    if (h && this.roleOf(h)?.rooted) { const b = h.body as Phaser.Physics.Arcade.Body; b.setImmovable(true); b.moves = false; }
    Sfx.play('bone', { volume: 0.25 });
    return h;
  }

  /** The circles fill, and out they come. */
  private tickRising(time: number): void {
    for (let i = this.rising.length - 1; i >= 0; i--) {
      const q = this.rising[i];
      if (time - q.at < q.ms) continue;
      this.rising.splice(i, 1);
      this.arrive(q.v, q.x, q.y);
    }
    this.st.sp = this.rising.map((q) => [Math.round(q.x), Math.round(q.y), Math.round(((time - q.at) / q.ms) * 100)]);
  }

  /** The dead of this place: the section's own court first, then the rest of the isle's six. Nobody else's. */
  private rollDead(): HuskVariantDef {
    const own = this.section.element, kin = new Set([own, ...this.journey.kin]);
    const theme: InvasionTheme = { elementId: own, name: '', emoji: '', color: 0, kin };
    const n = Math.round(2 + this.st.s * 0.42);
    for (let i = 0; i < 2; i++) { const v = rollLightningVariant(n, this.w.difficultyId, Math.random, theme); if (v) return v; }
    return BASIC_HUSK;
  }

  private tickSpawns(time: number, alive: Husk[]): void {
    const st = this.st, s = this.step;
    // Once the way out is open they only ever come to hurry you along.
    const mob: Mob | undefined = st.ex ? { every: 1500, cap: 10, mix: { 'jrn-runner': 4 } } : this.gap > 0 ? undefined : s?.mob;
    if (!mob || !s || time < this.spawnAt) return;
    let rush = 1;
    if (s.kind === 'stand') rush = 1 - 0.42 * (st.p / 1000);
    this.spawnAt = time + (mob.every * HORDE.every * rush) / this.crowd;
    const live = alive.filter((h) => h.variant.id !== 'jrn-nest' && !this.roleOf(h)?.rooted).length + this.rising.length;
    if (live >= Math.max(this.partySize === 1 ? 2 : 3, mob.cap * HORDE.count * Math.min(1.2, this.crowd))) return;
    // No point sending more than were asked for.
    if (s.kind === 'clear' && !st.ex && this.stepKills + live >= st.n[1] + 1) return;
    this.spawnOne(mob);
  }

  private spawnOne(mob: Mob): void {
    const nests = this.st.k >= 0 && this.step?.kind === 'nests' ? this.w.husks().filter((h) => h.variant.id === 'jrn-nest') : [];
    let at = this.denHole();
    if (nests.length && Math.random() < 0.5) { const n = nests[Math.floor(Math.random() * nests.length)]; at = { x: n.x + (Math.random() - 0.5) * 60, y: n.y + 46 }; }
    if (!at) return;
    let v: HuskVariantDef | null = null, total = 10;
    for (const q of Object.values(mob.mix ?? {})) total += q;
    let roll = Math.random() * total;
    for (const [id, q] of Object.entries(mob.mix ?? {})) { roll -= q; if (roll <= 0) { v = getHuskVariant(id); break; } }
    this.raise(at.x, at.y, v ?? this.rollDead());
    this.spawned++;
  }

  /** The next hole of this room's den, or null once the floor there has gone. */
  private denHole(): Pt | null {
    const def = this.def!, st = this.st, d = def.den, r = frontRect(def, st.fr + 40);
    if (st.fr > 0 && r && def.backdrop !== 'tube' && inRect(r, d.x, d.y)) return null;
    const holes = def.backdrop === 'tube' ? [[0, 0], [0, 120], [90, 0], [90, 120]] : DEN;
    for (let i = 0; i < holes.length; i++) {
      const [dx, dy] = holes[this.denTurn++ % holes.length], p = this.nav!.nearest(d.x + dx, d.y + dy);
      if (def.backdrop === 'tube' && p.x < TUBE_X + st.fr) continue;
      return p;
    }
    return null;
  }

  /** Lantern husks: a pot in an arc, and a pool of fire where it breaks. */
  throwPot(from: Husk, tx: number, ty: number): void {
    const ms = 850, d = Math.hypot(tx - from.x, ty - from.y), k = Math.min(1, 380 / Math.max(1, d)), x = from.x + (tx - from.x) * k, y = from.y + (ty - from.y) * k, now = this.w.scene.time.now;
    this.emit({ k: 'pot', x: from.x, y: from.y - 10, x2: x, y2: y, ms });
    this.pots.push({ x, y, from: now + ms, until: now + ms + 3500, tick: 0 });
  }

  private special(h: Husk, time: number): void {
    const b = h.body as Phaser.Physics.Arcade.Body | null, role = this.roleOf(h);
    if (role) {
      if (role.rooted) b?.setVelocity(0, 0);
      if (role.tick) { let m = this.pads.get(h); if (!m) this.pads.set(h, m = {}); role.tick(this.bossHost, h, m); }
      return;
    }
    if (h.variant.id === 'jrn-bomber') {
      const at = this.fuses.get(h);
      if (at === undefined) {
        const wall = this.standing.some((r) => inRect(r, h.x, h.y, 40));
        if (wall || this.prey().some((p) => Math.hypot(p.x - h.x, p.y - h.y) < 82)) { this.fuses.set(h, time + 900); h.effectRageUntil = time + 1200; this.w.warn(h.x, h.y, 118, 0xff6a2a, 900); Sfx.play('sizzle', { volume: 0.6 }); }
      } else {
        b?.setVelocity(0, 0);
        if (time >= at) { this.fuses.delete(h); (this.st.br).forEach((n, i) => { const r = this.def!.barricades![i].rect; if (n > 0 && inRect(r, h.x, h.y, 90)) this.st.br[i] = Math.max(0, n - 360); }); h.takeForeignDamage(h.hp + h.shieldHp + 9999); }
      }
    } else if (h.variant.id === 'jrn-nest') b?.setVelocity(0, 0);
  }

  /** Drawn by something it cannot back away from (`lureAll`), spitters included. */
  spellbound(h: Husk): boolean { return this.live().some((q) => !!q.rule.lureAll && !!q.rule.lure?.(this.hosts[q.l], h)); }

  /** The way round. Null: nothing in between, walk straight. */
  steer(h: Husk, tx: number, ty: number): Pt | null {
    const nav = this.nav;
    if (!nav || h.variant.id === 'jrn-nest' || this.roleOf(h)?.rooted) return { x: 0, y: 0 };
    const now = this.w.scene.time.now, c = this.ways.get(h);
    if (c && now < c.until) return c;
    let gx = tx, gy = ty, key = 'prey', goals: Pt[] = [], pace = this.ruleSpeed(-1, h.x, h.y);
    for (const q of this.live()) {
      pace *= q.rule.pace?.(this.hosts[q.l], h) ?? 1;
      const to = q.rule.lure?.(this.hosts[q.l], h);
      if (to) { gx = to.x; gy = to.y; key = `l${Math.round(gx / 20)},${Math.round(gy / 20)}`; goals = [to]; }
    }
    if (h.variant.id === 'jrn-sapper') {
      const q = this.sapTarget(h);
      if (q && Math.hypot(tx - h.x, ty - h.y) > 90) { gx = q.x; gy = q.y; key = `s${Math.round(gx / 20)},${Math.round(gy / 20)}`; goals = [q]; }
    }
    if (key === 'prey') goals = this.prey();
    let x = gx - h.x, y = gy - h.y;
    if (!nav.sees(h.x, h.y, gx, gy, true)) { const d = nav.dir(nav.field(key, goals, now, true), h.x, h.y); if (d) { x = d.x; y = d.y; } }
    const l = Math.hypot(x, y) || 1;
    // Already there, when it is a place and not a person.
    if (key !== 'prey' && Math.hypot(gx - h.x, gy - h.y) < 14) pace = 0;
    let out = { x: (x / l) * pace, y: (y / l) * pace };
    // Timber in the way: stop and get through it.
    const i = (this.def?.barricades ?? []).findIndex((b, n) => this.st.br[n] > 0 && inRect(b.rect, h.x + out.x * 32, h.y + out.y * 32, 14));
    if (i >= 0) { if (!this.gnaw.has(h) || this.gnaw.get(h)!.i !== i) this.gnaw.set(h, { i, at: now + 500 }); out = { x: out.x * 0.12, y: out.y * 0.12 }; } else this.gnaw.delete(h);
    this.ways.set(h, { until: now + 90 + (h.netId % 5) * 14, ...out });
    return out;
  }

  private sapTarget(h: Husk): Pt | null {
    const out: Pt[] = [];
    (this.def?.barricades ?? []).forEach((b, i) => { if (this.st.br[i] > 0) out.push({ x: b.rect.x + b.rect.w / 2, y: b.rect.y + b.rect.h / 2 }); });
    if (this.npc) out.push(this.npc);
    return out.sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0] ?? null;
  }

  private moveBodies(alive: Husk[], time: number): void {
    for (const h of alive) {
      if (h.variant.id === 'jrn-nest' || this.roleOf(h)?.rooted) continue;
      this.blow(h, -1, this.dt * 1000);
      this.hold(h, 14 * h.sizeMult, this.standing);
      const g = this.gnaw.get(h);
      if (g && time >= g.at) {
        if (this.st.br[g.i] <= 0) { this.gnaw.delete(h); continue; }
        g.at = time + 950;
        this.st.br[g.i] = Math.max(0, this.st.br[g.i] - ((h.biteDamage * (h.variant.id === 'jrn-sapper' ? 2.4 : 0.7)) / (this.def!.barricades![g.i].hp)) * 1000);
        Sfx.play(this.st.br[g.i] <= 0 ? 'explosion-small' : 'drum-hit', { volume: 0.3 });
        this.w.scene.tweens.add({ targets: h, scaleX: h.sizeMult * 1.22, scaleY: h.sizeMult * 1.22, duration: 90, yoyo: true });
      }
    }
  }

  // ── The floor ──────────────────────────────────────────────────────

  protected bombLanded(x: number, y: number, r: number): void {
    super.bombLanded(x, y, r);
    for (const h of this.w.husks()) if (Math.hypot(h.x - x, h.y - y) < r && h !== this.boss) h.takeForeignDamage(70);
    for (const c of this.party.list) if (!c.downed && Math.hypot(c.x - x, c.y - y) < r) c.takeDamage(22);
  }

  private tickFloor(alive: Husk[], time: number, delta: number): void {
    const def = this.def!, st = this.st;
    if (time >= this.floorAt) {
      this.floorAt = time + 420;
      for (const h of alive) { const n = h === this.boss ? 0 : this.roleOf(h)?.rooted ? 0 : this.floorHarm(h.x, h.y, true); if (n) h.takeForeignDamage(n * 2.2); }
      for (const c of this.party.list) if (!c.downed) { const n = this.floorHarm(c.x, c.y); if (n) c.takeDamage(n * 0.6); }
      for (const p of this.pots) if (time > p.from) for (const f of this.prey()) if (Math.hypot(f.x - p.x, (f.y - p.y) * 1.4) < 46) this.w.damageTarget(f, Math.round((f === this.w.player ? 15 : 11) * this.w.harm));
      this.pots = this.pots.filter((p) => time < p.until);
    }
    for (const h of def.hazards ?? []) if (h.kind === 'mines') h.at.forEach((m, i) => {
      if (st.m[2] & (1 << i)) return;
      const feet: { x: number; y: number }[] = [...alive, this.w.player, ...this.w.allies().map((a) => a.fighter)];
      if (feet.some((f) => Math.hypot(f.x - m.x, f.y + 8 - m.y) < 17)) { st.m[2] |= 1 << i; this.blast(m.x, m.y, 84, 0xffa040, 38, 130); }
    });
    void delta;
  }

  private tickFront(delta: number): void {
    const f = this.def!.front, st = this.st;
    if (!f) return;
    const on = f.onExit ? st.ex > 0 && this.openFor > (f.delay ?? 2.5) * 1000 : st.c > (f.delay ?? 0) * 1000;
    if (!on) return;
    if (st.fr === 0) { st.fr = 1; Sfx.play('quake', { volume: 0.8 }); this.say([{ text: ['The mountain is coming down. Move.', 'Lava. Behind you. Go.', 'It is not going to wait for you.'][st.s % 3] }]); this.w.scene.cameras.main.shake(700, 0.006); }
    st.fr = Math.min(f.reach, st.fr + (f.speed * delta) / 1000);
  }

  // ── Bots ───────────────────────────────────────────────────────────

  private anchor(): Pt & { r: number } {
    const s = this.step, st = this.st, def = this.def, p = this.w.player;
    if (!def || !s || st.ex) return { x: p.x, y: p.y, r: 150 };
    for (const l of ['v', 'u'] as const) { const a = this.live().find((q) => q.l === l)?.rule.anchor?.(this.hosts[l]); if (a) return a; }
    if (s.kind === 'hold' && s.at) return { ...s.at, r: s.at.r };
    if (s.kind === 'push' && st.th[0]) return { x: st.th[0][0], y: st.th[0][1], r: 130 };
    if (s.kind === 'guard') return { ...s.at, r: 130 };
    if (s.kind === 'stand' && def.cannon) return { x: def.cannon.x, y: def.cannon.y + 40, r: 190 };
    if (s.kind === 'nests') { const n = this.w.husks().filter((h) => h.variant.id === 'jrn-nest').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (n) return { x: (n.x + p.x) / 2, y: (n.y + p.y) / 2, r: 170 }; }
    if (p.downed) { const a = this.w.allies().find((q) => !q.downed); if (a) return { x: a.fighter.x, y: a.fighter.y, r: 160 }; }
    return { x: p.x, y: p.y, r: 165 };
  }

  private jobFor(i: number): BotJob | null {
    const s = this.step, st = this.st, id = 10 + i;
    if (s?.kind === 'script' || this.def?.rule?.jobs || this.journey.rule?.jobs) {
      const j = this.takenJobs.get(id);
      if (j) return { x: j.x, y: j.y, work: !!j.work, near: j.near ?? 34 };
    }
    if (!s || st.ex || this.gap > 0) return null;
    // The first bot still standing is the one with spare hands; a second pitches in on the big jobs.
    const up = this.party.list.map((c, n) => (c.downed ? -1 : n)).filter((n) => n >= 0), rank = up.indexOf(i);
    const me = this.party.list[i], c = this.carrying(id), late = this.w.scene.time.now - this.stepAt > 4500, down = this.w.player.downed;
    const near = <T extends { x: number; y: number }>(l: T[]): T | undefined => [...l].sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
    const free = (x: number, y: number): boolean => !(this.held && Math.hypot(this.w.player.x - x, this.w.player.y - y) < REACH2);
    const pts = (state: number, max = 99): Pt[] => st.th.filter((q, n) => q[2] === state && n < max && free(q[0], q[1])).map((q) => ({ x: q[0], y: q[1] }));
    const hands = rank === 0 || (down && rank === 1);
    switch (s.kind) {
      case 'fetch': if (c >= 0) return { ...s.to, work: false, near: 20 }; if (hands && late) { const p = near(pts(T_GROUND)); if (p && !st.th.some((q) => q[2] === T_CARRIED && q[3] >= 10000)) return { ...p, work: true, near: 30 }; } return null;
      case 'relay': if (c >= 0) { const p = near(pts(T_LIVE, s.at.length)); return p ? { ...p, work: true, near: 40 } : null; } return hands && late && !st.th.some((q) => q[2] === T_CARRIED && q[3] >= 10000) ? { ...s.source, work: true, near: 40 } : null;
      case 'work': { if (!hands || !late) return null; const p = near(pts(T_LIVE)); return p ? { ...p, work: true, near: 40 } : null; }
      case 'search': { if (!hands || this.w.scene.time.now - this.stepAt < 14000) return null; const p = near(pts(T_LIVE)); return p ? { ...p, work: true, near: 40 } : null; }
      case 'ride': return rank === 0 && !(this.held && Math.hypot(this.w.player.x - s.pump.x, this.w.player.y - s.pump.y) < 80) ? { x: s.pump.x, y: s.pump.y + 26, work: true, near: 26 } : null;
      case 'guard': return hands && st.npc && st.npc[2] <= 0 ? { x: st.npc[0], y: st.npc[1], work: true, near: 40 } : null;
      case 'stand': {
        if (rank === 1 && st.cn >= 100 && this.def?.cannon && this.w.husks().filter((h) => h.y < this.def!.cannon!.y && Math.abs(h.x - this.def!.cannon!.x) < 120).length >= 6) return { x: this.def.cannon.x, y: this.def.cannon.y + 24, work: true, near: 34 };
        if (rank !== 0) return null;
        const w = (this.def?.barricades ?? []).map((b, n) => ({ x: b.rect.x + b.rect.w / 2, y: Math.min(PLAY.y + PLAY.h, b.rect.y + b.rect.h / 2 + (b.rect.w > b.rect.h ? 28 : 0)), k: st.br[n] })).filter((b) => b.k < 650).sort((a, b) => a.k - b.k)[0];
        return w ? { x: w.x, y: w.y, work: true, near: 30 } : null;
      }
      default: return null;
    }
  }

  // ── Falling, and leaving ───────────────────────────────────────────

  private fallen(): Fighter[] {
    const out: Fighter[] = this.party.list.filter((c) => c.downed);
    if (this.party.isPlayerDowned || (this.w.online && this.w.player.downed)) out.unshift(this.w.player);
    for (const a of this.w.allies()) if (a.downed) out.unshift(a.fighter);
    return out;
  }
  private reviveHuman(f: Fighter): void {
    if (f === this.w.player) { if (this.w.online) this.w.standOnline(); else this.party.standUp(); return; }
    const a = this.w.allies().find((q) => q.fighter === f);
    if (a) this.w.reviveAlly(a.slot);
  }

  private checkWipe(delta: number): void {
    const up = !this.w.player.downed && !this.party.isPlayerDowned && this.w.player.hp > 0;
    if (up || !this.party.allDown || this.w.allies().some((a) => !a.downed)) { this.downFor = 0; return; }
    this.downFor += delta;
    if (this.downFor < 1700) return;
    // Alone, there is nobody to come for you: once a section, you get yourself up.
    const here = this.flat!.section;
    if (this.partySize === 1 && this.windUsed !== here) {
      this.windUsed = here; this.downFor = 0;
      this.party.standPlayer(0.25);
      for (const h of this.w.husks()) if (h !== this.boss && Math.hypot(h.x - this.w.player.x, h.y - this.w.player.y) < 150) h.takeForeignDamage(60);
      this.emit({ k: 'boom', x: this.w.player.x, y: this.w.player.y, r: 150, c: 0xffe0a0, d: 0 });
      this.say([{ text: 'You get up. Not twice, though. Not on this road.' }]);
      return;
    }
    this.failSection();
  }

  /** From the top of the section, or not at all. */
  private failSection(why?: string): void {
    if (why) this.say([{ text: why }]);
    if (this.st.rt <= 0) { this.ended = true; this.hud.leave(); this.w.finish(); return; }
    Sfx.play('defeat', { volume: 0.7 });
    const sec = this.flat!.section;
    this.windUsed = -1;
    this.go(this.screens.findIndex((f) => f.section === sec), true);
  }

  private tickExit(people: Worker[], delta: number): void {
    const e = this.def!.exit, st = this.st, r = e.r ?? 60;
    this.openFor += delta;
    if (this.openFor < 900) return;
    const humans = people.filter((p) => !p.bot), here = humans.filter((p) => Math.hypot(p.f.x - e.x, (p.f.y - e.y) * 1.2) < r + 10);
    if (here.length === 0) { st.ex = 1; this.leaveIn = -1; return; }
    if (this.leaveIn < 0) this.leaveIn = 9000;
    this.leaveIn -= delta;
    st.ex = 2 + Math.max(0, this.leaveIn / 1000);
    if (here.length === humans.length || this.leaveIn <= 0) { st.ex = 99; this.leaveIn = 420; Sfx.play('scene-transition', { volume: 0.6 }); }
  }
}

const REACH2 = 62;
const cents = (n: number): number => Math.round(n * 100) / 100;
