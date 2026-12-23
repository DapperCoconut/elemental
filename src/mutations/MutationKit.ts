import Phaser from 'phaser';
import { Sfx } from '../audio';
import { CharmLiveStats } from '../data/charms/CharmTypes';
import { APEX_ID, CapstoneId, getBranch, getMutation, megaCapstones, MutationBranch, mutationCapstones } from '../data/MutationTree';
import { Fighter } from '../entities/Fighter';
import { NpcOpponent } from '../entities/NpcOpponent';
import {
  paintApexCrown, paintCocoon, paintCut, paintFrenzy, paintGaze, paintGrowth, paintHeartroot, paintLane, paintMega, paintPlates,
  paintQuakeRing, paintThornRing, paintThread, paintVent, paintWatcher, paintWinded, paintWindBand,
} from './MutationVisuals';

/**
 * The capstones of the mutation tree (`src/data/MutationTree.ts`), and the look of a mutated body.
 *
 * The plain growths never come here: they are `CharmEffect`s, and each duellist's `CharmsKit` runs them. A
 * capstone that raises a stat for a while writes it into that same kit's `extra`, so every percentage in a
 * build passes through one engine and one set of caps.
 *
 * Either duellist can be mutated. A capstone marked `foeOnly` in the tree moves its body about or throws its
 * abilities, so it is only ever given to the bot.
 */

type Side = 'player' | 'npc';

export interface MutationArenaApi {
  readonly scene: Phaser.Scene;
  readonly player: Fighter;
  readonly npc: Fighter;
  readonly gameEnded: boolean;
  /** Everyone `side` is fighting. */
  foesOf(side: Side): Fighter[];
  /** The live-stat overlay of that side's `CharmsKit`. */
  extraOf(side: Side): CharmLiveStats;
  spawnHitFlash(x: number, y: number, color: number): void;
}

const FRENZY_MAX = 10;
const PLATES = 4;
const COCOON_MS = 5000;
const RING_MS = 45_000;
const REPRISE_CHANCE = 0.45;

interface Dash { x1: number; y1: number; x2: number; y2: number; at: number; ms: number; hit: boolean; charge: boolean }

const freshState = () => ({
  apex: false,
  jugAt: 5000, charges: 0, mark: null as null | { x1: number; y1: number; x2: number; y2: number; at: number }, windedUntil: 0,
  dash: null as Dash | null,
  frenzy: 0, frenzyAt: 0, frenzyHurt: 0,
  cutAt: 4000, cutsLeft: 0, cuts: [] as { x1: number; y1: number; x2: number; y2: number; at: number; struck: boolean }[],
  wind: { a: Math.random() * Math.PI, off: -1, dir: 1 }, inWind: false,
  eyes: [] as { x: number; y: number; look: number }[], eyeTurn: 0, eyeAt: 2500, gazes: [] as { eye: number; a: number; at: number; fired: boolean }[],
  ventAt: 3000, vents: [] as { x: number; y: number; at: number; seed: number; blown: boolean }[],
  ringTick: 0,
  rootAt: 4000, roots: [] as { x: number; y: number; at: number; tear: number }[], healBank: 0,
  cocoonAt: -1, hatched: false, chrysalisSpent: false,
  plates: PLATES, plateDmg: 0, exposedUntil: 0, regrowAt: 0,
  quakeAt: 4500, slam: -1, waves: [] as { x: number; y: number; at: number; gap: number; hit: Set<Fighter> }[],
});

interface Body {
  side: Side;
  self: Fighter;
  caps: Set<CapstoneId>;
  /** Those of `caps` that are the MEGA kind. */
  mega: Set<CapstoneId>;
  /** Branches it has grown along, and how many nodes of each. */
  growths: [MutationBranch, number][];
  st: ReturnType<typeof freshState>;
}

const segDist = (px: number, py: number, x1: number, y1: number, x2: number, y2: number): number => {
  const dx = x2 - x1, dy = y2 - y1, k = Phaser.Math.Clamp(((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(px - x1 - dx * k, py - y1 - dy * k);
};

export class MutationKit {
  private bodies: Body[] = [];
  private under: Phaser.GameObjects.Graphics | null = null;
  private over: Phaser.GameObjects.Graphics | null = null;
  private t = 0;
  private slowed = new Map<Fighter, number>();

  constructor(private api: MutationArenaApi) {}

  /** Every match start; also clears whatever the last match left behind. */
  reset(): void {
    for (const b of this.bodies) if (b.self.deathDefier === this.defiers.get(b.self)) b.self.deathDefier = null;
    this.bodies = [];
    this.defiers.clear();
    this.slowed.clear();
    this.t = 0;
    this.under?.destroy(); this.over?.destroy();
    this.under = this.over = null;
  }

  /** After the fighters exist. Stat nodes are the caller's business (`mutationEffects`). */
  arm(side: Side, ids: Iterable<string>): void {
    const list = [...ids];
    if (list.length === 0) return;
    const self = this.api[side];
    const caps = new Set(mutationCapstones(list)), mega = new Set(megaCapstones(list));
    const count = new Map<MutationBranch, number>();
    for (const id of list) {
      const n = getMutation(id);
      if (!n || id === APEX_ID) continue;
      for (const br of n.graft ? [n.branch, n.graft] : [n.branch]) count.set(br, (count.get(br) ?? 0) + (n.mega ? 6 : 1));
    }
    // Three branches' growths at most, or the character under them stops being readable.
    const growths = [...count].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3);
    if (growths.length === 0) growths.push([...count][0]);
    const b: Body = { side, self, caps, mega, growths, st: freshState() };
    // A MEGA body is half again the size, and as easy to hit as it looks.
    if (mega.size && self instanceof NpcOpponent) { self.megaSizeMult = 1.45; self.applySizeMult(); }
    this.bodies.push(b);
    if (!this.under) {
      this.under = this.api.scene.add.graphics().setDepth(3);
      this.over = this.api.scene.add.graphics().setDepth(9);
    }
    if (caps.has('watchers')) this.openEyes(b);
    if (caps.has('reprise') && self instanceof NpcOpponent) self.repriseChance = REPRISE_CHANCE;
    if (caps.has('chrysalis')) this.defiers.set(self, () => this.cocoon(b));

    const prev = self.onDamaged;
    self.onDamaged = (n) => { prev?.(n); if (n > 0) this.onHurt(b, n); };
    const foe = side === 'npc' ? this.api.player : this.api.npc;
    const prevFoe = foe.onDamaged;
    foe.onDamaged = (n) => { prevFoe?.(n); if (n > 0) this.onLanded(b); };
  }

  private defiers = new Map<Fighter, () => boolean>();

  // ── Shared pieces ───────────────────────────────────────────────────────

  private get field(): { l: number; t: number; r: number; b: number; cx: number; cy: number } {
    const w = this.api.scene.physics.world.bounds;
    return { l: w.x + 24, t: w.y + 24, r: w.right - 24, b: w.bottom - 24, cx: w.centerX, cy: w.centerY };
  }
  private inField(x: number, y: number): { x: number; y: number } {
    const f = this.field;
    return { x: Phaser.Math.Clamp(x, f.l, f.r), y: Phaser.Math.Clamp(y, f.t, f.b) };
  }

  private foe(b: Body): Fighter | null {
    let best: Fighter | null = null, bd = Infinity;
    for (const f of this.api.foesOf(b.side)) {
      if (!f.active || f.hp <= 0) continue;
      const d = Phaser.Math.Distance.Between(f.x, f.y, b.self.x, b.self.y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  private hit(b: Body, f: Fighter, n: number, dot = false): void {
    if (this.api.gameEnded || !f.active || f.hp <= 0) return;
    f.lastDamageOwner = b.side;
    const mult = b.side === 'npc' ? b.self.outgoingDamageMult : 1;
    f.takeDamage(Math.max(1, Math.round(n * mult)), dot ? { dot: true } : { aoe: true, source: b.self });
    if (!dot) this.api.spawnHitFlash(f.x, f.y, 0xffd27a);
  }
  private hitWhere(b: Body, n: number, inside: (f: Fighter) => boolean): void {
    for (const f of [...this.api.foesOf(b.side)]) if (f.active && f.hp > 0 && inside(f)) this.hit(b, f, n);
  }

  /** Keep a body where it stands, this frame. */
  private hold(b: Body): void {
    if (b.side === 'npc') b.self.earthStunnedUntil = Math.max(b.self.earthStunnedUntil, this.api.scene.time.now + 60);
    (b.self.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
  }

  /** Is this body in a state to start something? */
  private free(b: Body): boolean {
    const f = b.self, now = this.api.scene.time.now;
    return b.st.cocoonAt < 0 && !b.st.dash && !b.st.mark && b.st.slam < 0 && this.t >= b.st.windedUntil
      && f.frozenUntil <= now && f.earthStunnedUntil <= now + 60 && f.stunnedUntil <= Date.now()
      && !f.glassAway && !f.woodTreeForm && !f.atomInside && !f.forsakeHell && f.projectilePhase !== true;
  }
  /** Time to the next one: sooner in Apex Form. */
  private next(b: Body, ms: number): number { return this.t + ms * (b.st.apex ? 0.75 : 1); }

  // ── Events ──────────────────────────────────────────────────────────────

  private onHurt(b: Body, n: number): void {
    const s = b.st;
    if (b.caps.has('frenzy')) {
      s.frenzyHurt += n;
      while (s.frenzyHurt >= 40) { s.frenzyHurt -= 40; s.frenzy = Math.max(0, s.frenzy - 3); }
    }
    if (b.caps.has('carapace') && s.plates > 0) {
      s.plateDmg += n;
      const each = Math.max(18, b.self.maxHp * 0.045);
      while (s.plateDmg >= each && s.plates > 0) {
        s.plateDmg -= each; s.plates--;
        Sfx.playAt(s.plates ? 'shield-absorb' : 'shield-break', b.self.x);
        if (s.plates === 0) { s.exposedUntil = this.t + 4500; s.regrowAt = this.t + 11_000; s.plateDmg = 0; }
      }
    }
  }

  private onLanded(b: Body): void {
    const s = b.st;
    if (!b.caps.has('frenzy') || this.t < s.frenzyAt) return;
    // A beam or a burn lands many times a second; it counts as four.
    s.frenzyAt = this.t + 250;
    s.frenzy = Math.min(FRENZY_MAX, s.frenzy + 1);
  }

  private cocoon(b: Body): boolean {
    const s = b.st, f = b.self;
    if (s.chrysalisSpent) return false;
    s.chrysalisSpent = true;
    s.cocoonAt = this.t;
    s.mark = s.dash = null; s.slam = -1;
    f.hp = Math.max(1, Math.round(f.maxHp * 0.35));
    f.deathDefier = null;
    Sfx.playAt('mutate', f.x);
    return true;
  }

  // ── Frame ───────────────────────────────────────────────────────────────

  update(time: number, delta: number): void {
    if (this.bodies.length === 0 || !this.under || !this.over) return;
    this.under.clear(); this.over.clear();
    if (this.api.gameEnded) return;
    this.t += delta;
    for (const side of ['player', 'npc'] as const) {
      const f = this.api[side], x = this.api.extraOf(side);
      x.speed = (this.slowed.get(f) ?? 0) > this.t ? -40 : 0;
      x.damage = x.armor = 0;
    }
    for (const b of this.bodies) {
      if (!b.self.active || b.self.hp <= 0) continue;
      this.tick(b, delta, time);
      if (this.api.gameEnded) return;
      this.paint(b);
    }
  }

  private tick(b: Body, dt: number, time: number): void {
    const s = b.st, me = b.self, has = (c: CapstoneId): boolean => b.caps.has(c), foe = this.foe(b);

    if (has('apex') && !s.apex && me.hp < me.maxHp / 2) {
      s.apex = true;
      Sfx.playAt('beast-transform', me.x);
      this.api.scene.cameras.main.flash(180, 255, 220, 120);
    }

    if (has('chrysalis')) {
      // Some elements hold this slot for a second life of their own; ours waits until it is free.
      if (!s.chrysalisSpent && !me.deathDefier) me.deathDefier = this.defiers.get(me)!;
      if (s.cocoonAt >= 0) {
        this.hold(b);
        me.applyDisarm(120);
        if (this.t - s.cocoonAt >= COCOON_MS) {
          s.cocoonAt = -1; s.hatched = true;
          me.hp = Math.max(me.hp, Math.round(me.maxHp * 0.6));
          Sfx.playAt('roar', me.x);
        }
      }
    }

    if (s.dash) this.tickDash(b, s.dash);
    if (has('juggernaut')) this.tickJuggernaut(b, foe);
    if (has('crosscut')) this.tickCrosscut(b, foe);
    if (has('slipstream')) this.tickWind(b, dt);
    if (has('watchers')) this.tickEyes(b, foe);
    if (has('eruption')) this.tickVents(b, foe);
    if (has('closingRing')) this.tickRing(b, dt);
    if (has('heartroot')) this.tickRoots(b, foe, dt);
    if (has('quake')) this.tickQuake(b, foe);
    if (has('carapace') && s.plates === 0 && this.t >= s.regrowAt) { s.plates = PLATES; Sfx.playAt('shield-up', me.x); }
    void time;

    const x = this.api.extraOf(b.side);
    x.damage = (x.damage ?? 0) + s.frenzy * 5 + (s.apex ? 25 : 0) + (s.hatched ? 20 : 0);
    x.speed = (x.speed ?? 0) + s.frenzy * 3 + (s.apex ? 15 : 0) + (s.inWind ? 50 : 0);
    x.armor = (x.armor ?? 0) + (this.t < s.windedUntil ? -35 : 0)
      + (has('carapace') ? (s.plates > 0 ? 45 : this.t < s.exposedUntil ? -30 : 0) : 0);
  }

  private startDash(b: Body, x2: number, y2: number, ms: number, charge: boolean): Dash {
    b.st.dash = { x1: b.self.x, y1: b.self.y, x2, y2, at: this.t, ms, hit: false, charge };
    Sfx.playAt(charge ? 'roar' : 'slash', b.self.x);
    return b.st.dash;
  }

  private tickDash(b: Body, d: Dash): void {
    const k = Math.min(1, (this.t - d.at) / d.ms), me = b.self;
    this.hold(b);
    me.setPosition(d.x1 + (d.x2 - d.x1) * k, d.y1 + (d.y2 - d.y1) * k);
    if (d.charge && !d.hit) this.hitWhere(b, b.mega.has('juggernaut') ? 42 : 26, (f) => {
      if (d.hit || Phaser.Math.Distance.Between(f.x, f.y, me.x, me.y) > 42) return false;
      return (d.hit = true);
    });
    if (k < 1) return;
    b.st.dash = null;
    if (!d.charge) return;
    if (b.st.charges > 0) {
      // MEGA: straight round and at you again, on a shorter warning.
      const f = this.foe(b);
      b.st.charges--;
      if (f) { this.markLane(b, f, 420); return; }
    }
    b.st.windedUntil = this.t + 1200;
    me.applyDisarm(1200);
    Sfx.playAt('stone-slam', me.x);
    this.api.scene.cameras.main.shake(140, 0.005);
  }

  private tickJuggernaut(b: Body, foe: Fighter | null): void {
    const s = b.st, me = b.self;
    if (this.t < s.windedUntil) { this.hold(b); return; }
    if (s.mark) {
      this.hold(b);
      if (this.t - s.mark.at >= 850) { const m = s.mark; s.mark = null; this.startDash(b, m.x2, m.y2, 380, true); }
      return;
    }
    if (!foe || this.t < s.jugAt || !this.free(b)) return;
    s.jugAt = this.next(b, 10_000);
    s.charges = b.mega.has('juggernaut') ? 2 : 0;
    this.markLane(b, foe, 850);
  }

  /** Paint the lane it is about to charge down, `warn` ms ahead. */
  private markLane(b: Body, foe: Fighter, warn: number): void {
    const me = b.self, a = Math.atan2(foe.y - me.y, foe.x - me.x);
    const len = Math.max(240, Phaser.Math.Distance.Between(foe.x, foe.y, me.x, me.y) + 130);
    const end = this.inField(me.x + Math.cos(a) * len, me.y + Math.sin(a) * len);
    b.st.mark = { x1: me.x, y1: me.y, x2: end.x, y2: end.y, at: this.t - (850 - warn) };
    Sfx.playAt('beam-charge', me.x);
  }

  private tickCrosscut(b: Body, foe: Fighter | null): void {
    const s = b.st, me = b.self;
    for (let i = s.cuts.length - 1; i >= 0; i--) {
      const c = s.cuts[i], age = this.t - c.at;
      if (!c.struck && age >= 700) {
        c.struck = true;
        Sfx.playAt('space-slash', c.x2);
        this.hitWhere(b, b.mega.has('crosscut') ? 28 : 20, (f) => segDist(f.x, f.y, c.x1, c.y1, c.x2, c.y2) < 34);
      }
      if (age >= 1000) s.cuts.splice(i, 1);
    }
    if (!foe || this.t < s.cutAt || !this.free(b)) return;
    const d = Phaser.Math.Distance.Between(foe.x, foe.y, me.x, me.y);
    if (d > 430) return;
    if (b.mega.has('crosscut')) {
      if (s.cutsLeft <= 0) s.cutsLeft = 3;
      s.cutsLeft--;
      s.cutAt = s.cutsLeft > 0 ? this.t + 420 : this.next(b, 6000);
    } else s.cutAt = this.next(b, 7000);
    const a = Math.atan2(foe.y - me.y, foe.x - me.x), end = this.inField(me.x + Math.cos(a) * (d + 100), me.y + Math.sin(a) * (d + 100));
    const dash = this.startDash(b, end.x, end.y, 130, false);
    s.cuts.push({ x1: dash.x1, y1: dash.y1, x2: dash.x2, y2: dash.y2, at: this.t, struck: false });
  }

  private windCentre(b: Body): { x: number; y: number } {
    const f = this.field, w = b.st.wind, span = Math.hypot(f.r - f.l, f.b - f.t) / 2, n = w.a + Math.PI / 2;
    return { x: f.cx + Math.cos(n) * w.off * span, y: f.cy + Math.sin(n) * w.off * span };
  }
  private tickWind(b: Body, dt: number): void {
    const w = b.st.wind;
    w.off += w.dir * dt / 11_000;
    if (Math.abs(w.off) > 1) { w.dir = -Math.sign(w.off); w.off = Math.sign(w.off); w.a = Math.random() * Math.PI * 2; }
    const c = this.windCentre(b), n = w.a + Math.PI / 2;
    const inside = (f: Fighter): boolean => Math.abs((f.x - c.x) * Math.cos(n) + (f.y - c.y) * Math.sin(n)) < 62;
    b.st.inWind = inside(b.self);
    for (const f of this.api.foesOf(b.side)) {
      if (!f.active || f.hp <= 0 || f.unstoppable || !inside(f)) continue;
      const to = this.inField(f.x + Math.cos(w.a) * 75 * dt / 1000, f.y + Math.sin(w.a) * 75 * dt / 1000);
      f.setPosition(to.x, to.y);
    }
  }

  private openEyes(b: Body): void {
    const f = this.field;
    const spots = [{ x: f.l + 4, y: f.t + 40 }, { x: f.r - 4, y: f.t + 40 }, { x: f.cx, y: f.b - 2 }];
    if (b.mega.has('watchers')) spots.push({ x: f.l + 4, y: f.b - 40 }, { x: f.r - 4, y: f.b - 40 }, { x: f.cx, y: f.t + 2 });
    b.st.eyes = spots.map((e) => ({ ...e, look: 0 }));
  }
  private tickEyes(b: Body, foe: Fighter | null): void {
    const s = b.st, mega = b.mega.has('watchers');
    for (const e of s.eyes) if (foe) e.look = Math.atan2(foe.y - e.y, foe.x - e.x);
    for (let i = s.gazes.length - 1; i >= 0; i--) {
      const z = s.gazes[i], e = s.eyes[z.eye], age = this.t - z.at;
      if (age < 600) z.a = e.look; // it stops following 0.3s before it fires
      if (!z.fired && age >= 900) {
        z.fired = true;
        Sfx.playAt('beam-fire', e.x);
        this.hitWhere(b, mega ? 20 : 12, (f) => segDist(f.x, f.y, e.x, e.y, e.x + Math.cos(z.a) * 1400, e.y + Math.sin(z.a) * 1400) < 24);
      }
      e.look = z.a;
      if (age >= 1150) s.gazes.splice(i, 1);
    }
    if (!foe || s.gazes.length > 0 || this.t < s.eyeAt) return;
    s.eyeAt = this.next(b, 2600);
    s.eyeTurn = (s.eyeTurn + 1) % s.eyes.length;
    // MEGA: every other eye opens fire together, so the beams cross.
    for (let k = 0; k < (mega ? 3 : 1); k++) {
      const eye = (s.eyeTurn + k * 2) % s.eyes.length;
      s.gazes.push({ eye, a: s.eyes[eye].look, at: this.t + k * 160, fired: false });
    }
  }

  private tickVents(b: Body, foe: Fighter | null): void {
    const s = b.st;
    for (let i = s.vents.length - 1; i >= 0; i--) {
      const v = s.vents[i], age = this.t - v.at;
      if (!v.blown && age >= 1100) {
        v.blown = true;
        Sfx.playAt('explosion-medium', v.x);
        this.hitWhere(b, b.mega.has('eruption') ? 32 : 22, (f) => Phaser.Math.Distance.Between(f.x, f.y, v.x, v.y) < 66);
      }
      if (age >= 1500) s.vents.splice(i, 1);
    }
    if (!foe || this.t < s.ventAt) return;
    const many = b.mega.has('eruption');
    s.ventAt = this.next(b, many ? 4000 : 6000);
    for (let i = 0; i < (many ? 8 : 3); i++) {
      const a = Math.random() * Math.PI * 2, d = i === 0 ? 0 : 90 + Math.random() * (many ? 230 : 110);
      s.vents.push({ ...this.inField(foe.x + Math.cos(a) * d, foe.y + Math.sin(a) * d), at: this.t, seed: a, blown: false });
    }
    Sfx.playAt('status-burn', foe.x);
  }

  private ringRadius(): number {
    const f = this.field, full = Math.hypot(f.r - f.l, f.b - f.t) / 2;
    return full + (155 - full) * Math.min(1, this.t / RING_MS);
  }
  private tickRing(b: Body, dt: number): void {
    const s = b.st, f = this.field, r = this.ringRadius();
    s.ringTick += dt;
    if (s.ringTick < 500) return;
    s.ringTick -= 500;
    for (const e of [...this.api.foesOf(b.side)]) if (Phaser.Math.Distance.Between(e.x, e.y, f.cx, f.cy) > r) this.hit(b, e, 4, true);
  }

  private tickRoots(b: Body, foe: Fighter | null, dt: number): void {
    const s = b.st, me = b.self;
    const many = b.mega.has('heartroot');
    if (this.t >= s.rootAt && s.roots.length < (many ? 6 : 3)) {
      s.rootAt = this.next(b, many ? 7000 : 15_000);
      const f = this.field;
      let x = f.cx, y = f.cy;
      for (let i = 0; i < 12; i++) {
        x = f.l + 30 + Math.random() * (f.r - f.l - 60); y = f.t + 30 + Math.random() * (f.b - f.t - 60);
        if (!foe || Phaser.Math.Distance.Between(x, y, foe.x, foe.y) > 200) break;
      }
      s.roots.push({ x, y, at: this.t, tear: 0 });
      Sfx.playAt('vine-grow', x);
    }
    for (let i = s.roots.length - 1; i >= 0; i--) {
      const r = s.roots[i];
      const trodden = this.api.foesOf(b.side).some((f) => f.active && f.hp > 0 && Phaser.Math.Distance.Between(f.x, f.y, r.x, r.y) < 38);
      r.tear = Math.max(0, r.tear + (trodden ? dt : -dt * 0.5) / 1000);
      if (r.tear >= 1) { s.roots.splice(i, 1); Sfx.playAt('bone', r.x); this.api.spawnHitFlash(r.x, r.y, 0x5fe07a); continue; }
      s.healBank += me.maxHp * (many ? 0.01 : 0.015) * dt / 1000;
    }
    const whole = Math.floor(s.healBank);
    if (whole >= 1) { s.healBank -= whole; me.heal(whole); }
  }

  private tickQuake(b: Body, foe: Fighter | null): void {
    const s = b.st, me = b.self, GAP = 0.42;
    if (s.slam >= 0) {
      this.hold(b);
      if (this.t - s.slam >= 600) {
        s.slam = -1;
        const from = Math.random() * Math.PI * 2;
        (b.mega.has('quake') ? [0, 480, 960, 1440, 1920] : [0, 480]).forEach((lag, k) => s.waves.push({ x: me.x, y: me.y, at: this.t + lag, gap: Phaser.Math.Angle.Wrap(b.mega.has('quake') ? from + k * 1.1 : Math.random() * Math.PI * 2), hit: new Set() }));
        Sfx.playAt('quake', me.x);
        this.api.scene.cameras.main.shake(200, 0.007);
      }
    } else if (foe && this.t >= s.quakeAt && this.free(b)) {
      s.quakeAt = this.next(b, b.mega.has('quake') ? 6000 : 8000);
      s.slam = this.t;
      Sfx.playAt('stone-rise', me.x);
    }
    for (let i = s.waves.length - 1; i >= 0; i--) {
      const w = s.waves[i], r = (this.t - w.at) * 0.25;
      if (r < 0) continue;
      if (r > 560) { s.waves.splice(i, 1); continue; }
      this.hitWhere(b, b.mega.has('quake') ? 24 : 16, (f) => {
        const d = Phaser.Math.Distance.Between(f.x, f.y, w.x, w.y);
        if (w.hit.has(f) || Math.abs(d - r) > 16) return false;
        w.hit.add(f); // met it once, hit or slipped through
        if (Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(f.y - w.y, f.x - w.x) - w.gap)) < GAP) return false;
        this.slowed.set(f, this.t + 1500);
        return true;
      });
    }
  }

  // ── Paint ───────────────────────────────────────────────────────────────

  private paint(b: Body): void {
    const g = this.under!, o = this.over!, s = b.st, me = b.self, t = this.t, f = this.field;
    const has = (c: CapstoneId): boolean => b.caps.has(c);

    if (has('closingRing')) paintThornRing(g, f.cx, f.cy, this.ringRadius(), t);
    if (has('slipstream')) { const c = this.windCentre(b); paintWindBand(g, c.x, c.y, s.wind.a, 62, 900, t, getBranch('swift').color); }
    if (s.mark) paintLane(g, s.mark.x1, s.mark.y1, s.mark.x2, s.mark.y2, 34, Math.min(1, (t - s.mark.at) / 850), t, 0xff5a3c);
    for (const v of s.vents) paintVent(g, v.x, v.y, 58, Math.min(1, (t - v.at) / 1100), v.blown ? Math.min(1, (t - v.at - 1100) / 400) : 0, v.seed, t);
    for (const r of s.roots) { paintHeartroot(g, r.x, r.y, r.tear, t - r.at, t); paintThread(o, r.x, r.y, me.x, me.y, t); }
    for (const w of s.waves) { const r = (t - w.at) * 0.25; if (r > 8) paintQuakeRing(g, w.x, w.y, r, w.gap, 0.42, Math.min(1, (560 - r) / 120), t); }
    if (s.slam >= 0) { g.lineStyle(4, 0xffe0a8, 0.9); g.strokeCircle(me.x, me.y, 90 * (1 - (t - s.slam) / 600) + 20); }
    s.eyes.forEach((e, i) => {
      const z = s.gazes.find((q) => q.eye === i) ?? null, age = z ? Math.max(0, t - z.at) : 0;
      if (z) paintGaze(o, e.x, e.y, z.a, 1400, Math.min(1, age / 900), z.fired ? Math.max(0.05, 1 - (age - 900) / 250) : 0, getBranch('mind').color);
      paintWatcher(o, e.x, e.y, e.look, z ? Math.min(1, age / 900) : 0, t, getBranch('mind').color);
    });
    for (const c of s.cuts) paintCut(o, c.x1, c.y1, c.x2, c.y2, Math.min(1, (t - c.at) / 700), c.struck ? (t - c.at - 700) / 300 : 0, t);

    if (s.cocoonAt >= 0) { paintCocoon(o, me.x, me.y, (t - s.cocoonAt) / COCOON_MS, t); return; }
    // Anything that hides a body hides what is growing on it.
    if (me.forceInvisible || !me.visible && me.alpha === 0) return;
    const size = Phaser.Math.Clamp((me.body as Phaser.Physics.Arcade.Body | null)?.halfWidth ?? 22, 14, 60) / 22;
    if (b.mega.size) paintMega(g, o, me.x, me.y, size, t, b.growths.map(([br]) => getBranch(br).color));
    for (const [br, n] of b.growths) paintGrowth(g, o, br, n, me.x, me.y, size, t);
    if (has('carapace')) paintPlates(o, me.x, me.y, s.plates, t < s.exposedUntil, t);
    if (s.frenzy > 0) paintFrenzy(o, me.x, me.y, s.frenzy, t);
    if (s.apex) paintApexCrown(o, me.x, me.y, size, t);
    if (t < s.windedUntil) paintWinded(o, me.x, me.y, t);
  }
}
