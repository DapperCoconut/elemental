import Phaser from 'phaser';
import { Fighter } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { Husk } from '../Husk';
import { JOURNEYS, journeyScreens } from './content';
import { screenSolids, standingBlockers } from './JourneyGround';
import { bombsAt, frontRect, inRect, jetPhase } from './JourneyHazards';
import { JourneyHud } from './JourneyHud';
import { JourneyNav } from './JourneyNav';
import { clamp01, type Rule, type View } from './JourneyScript';
import { JourneyStage } from './JourneyStage';
import { followPlayer, onHud } from './JourneyView';
import {
  T_CARRIED, T_GROUND, T_LIVE, type FlatScreen, type ItemKind, type JourneyDef, type JourneyEv, type LayerId, type NetJourneyState, type Pt, type Rect, type ScreenDef,
  type SectionDef, type StationKind, type StepDef,
} from './JourneyTypes';

/** Retries a run starts with. */
export const RETRIES = 2;
export const REACH = 58;
const EPILOGUE_MS = 10500;
/** Where the back of the handcar is. */
export const TUBE_X = 346;

const WORK: Record<StationKind, string> = {
  damper: 'TURN THE DAMPER', winch: 'WORK THE WINCH', valve: 'SHUT THE VALVE', pylon: 'CHARGE THE PYLON', fuse: 'LIGHT THE FUSE', pump: 'PUMP', plank: 'LAY THE PLANK',
  cannon: 'FIRE THE GUN', beacon: 'LIGHT THE BEACON', taper: 'LIGHT THE TAPER', bell: 'RING THE BELL', door: 'FORCE THE DOOR',
};
const TAKE: Record<ItemKind, string> = { plank: 'TAKE THE TIMBER', keg: 'LIFT THE KEG', flame: 'TAKE A LIGHT', shot: 'LIFT THE SHOT', person: 'PICK THEM UP', gear: 'TAKE THE GEAR' };

/** Something E would do, for whoever is standing at (x, y). */
export interface Focus { what: 'station' | 'item' | 'source' | 'door' | 'npc' | 'pump' | 'crate' | 'mend' | 'gun' | 'rule'; /** For a rule: whose it is. */ l?: LayerId; i: number; x: number; y: number; text: string; k: number }

export interface CoreWorld {
  readonly scene: Phaser.Scene;
  readonly player: Fighter;
  /** This player's seat at the table: 0 is the host. */
  readonly mySlot: number;
  /** How hard the floor hits, by difficulty. */
  readonly harm: number;
  husks(): Husk[];
  /** Back on your feet, wherever your down state is kept, and mended by `frac`. */
  standPlayer(frac: number): void;
}

export const blankState = (): NetJourneyState => ({
  s: -1, k: -1, p: -1, t: -1, c: -1000, n: [0, 0], th: [], br: [], m: [0, 0, 0], fr: 0, ex: 0, rt: RETRIES, cn: 100, w: [], u: [], v: [], sp: [], dn: 0, b: [], kl: 0,
});

/**
 * The half of a journey that every machine runs for itself: the stage, the words, the walls under its
 * own player's feet, and the floor's own harm to that player. `JourneyDirector` (host) writes `st`;
 * `JourneyGuest` is sent it.
 */
export abstract class JourneyCore {
  st: NetJourneyState = blankState();
  readonly journey: JourneyDef;
  readonly screens: FlatScreen[];
  readonly stage: JourneyStage;
  readonly hud: JourneyHud;
  nav: JourneyNav | null = null;
  private key = '';
  private gone = 0;
  /** Holding E at something. */
  protected held = false;
  private focus: Focus | null = null;
  private hurtAt = 0;
  private started = 0;
  private left = false;
  private hudLow = false;
  private wasDown = false;
  private lastHp = 0;
  private staggerUntil = 0;
  /** Thrown: px/s, dying away. By person. */
  protected pushes = new Map<number, Pt>();
  private readonly views: Record<LayerId, View>;
  private wallKey = '';

  constructor(protected cw: CoreWorld, isle: string) {
    this.journey = JOURNEYS[isle] ?? Object.values(JOURNEYS)[0];
    this.screens = journeyScreens(this.journey.isle);
    this.stage = new JourneyStage(cw.scene);
    this.hud = new JourneyHud(cw.scene, this.journey);
    this.stage.onBombLanded = (x, y, r) => { Sfx.play('explosion-medium', { volume: 0.45 }); this.bombLanded(x, y, r); };
    this.started = Date.now();
    this.views = { w: this.makeView('w'), u: this.makeView('u'), v: this.makeView('v') };
  }

  // ── Rules ──────────────────────────────────────────────────────────

  private makeView(l: LayerId): View {
    const me = this;
    return {
      get st() { return me.st; }, get v() { return me.st[l]; }, get isle() { return me.st.w; }, get room() { return me.st.u; }, get th() { return me.st.th; },
      get def() { return me.def!; }, get nav() { return me.nav!; }, get clock() { return me.st.c; }, get me() { return me.cw.player; }, get mySlot() { return me.cw.mySlot; },
      get husks() { return me.cw.husks(); }, whereIs: (id) => me.whereIs(id), everyone: () => me.everyone(), carrying: (id) => me.carrying(id),
    };
  }

  /** Everybody on their feet. */
  abstract everyone(): { id: number; x: number; y: number }[];

  view(l: LayerId): View { return this.views[l]; }
  ruleOf(l: LayerId): Rule | undefined {
    if (l === 'w') return this.def ? this.journey.rule : undefined;
    if (l === 'u') return this.def?.rule;
    const s = this.step;
    return s?.kind === 'script' ? s.script : undefined;
  }
  /** Every rule whose numbers have arrived. */
  protected layers(): { l: LayerId; rule: Rule; view: View }[] {
    const out: { l: LayerId; rule: Rule; view: View }[] = [];
    if (this.def && this.nav && this.st.c >= 0) for (const l of ['w', 'u', 'v'] as const) { const rule = this.ruleOf(l); if (rule && (this.st[l].length || !rule.begin)) out.push({ l, rule, view: this.views[l] }); }
    return out;
  }
  /** The rules that still bite: a finished step's script is only there to be looked at. */
  protected live(): { l: LayerId; rule: Rule; view: View }[] { return this.layers().filter((q) => q.l !== 'v' || !this.st.dn); }
  ruleHarm(x: number, y: number, dead = false): number { let n = 0; for (const q of this.live()) if (!(dead && q.rule.sparesDead)) n = Math.max(n, q.rule.harm?.(q.view, x, y) ?? 0); return n; }
  ruleSpeed(who: number, x: number, y: number): number { let n = 1; for (const q of this.live()) n *= q.rule.speed?.(q.view, who, x, y) ?? 1; return n; }
  ruleDrift(who: number, x: number, y: number): Pt | null {
    let dx = 0, dy = 0;
    for (const q of this.live()) { const d = q.rule.drift?.(q.view, x, y, who); if (d) { dx += d.x; dy += d.y; } }
    const p = who >= 0 ? this.pushes.get(who) : undefined;
    if (p) { dx += p.x; dy += p.y; }
    return dx || dy ? { x: dx, y: dy } : null;
  }
  /** Carry a body along by whatever is pushing it. Call before `hold`. */
  protected blow(f: Fighter, who: number, delta: number): void {
    const b = f.body as Phaser.Physics.Arcade.Body | null, d = b ? this.ruleDrift(who, f.x, f.y) : null;
    if (b && d) { b.position.x += (d.x * delta) / 1000; b.position.y += (d.y * delta) / 1000; b.updateCenter(); }
  }
  protected shove(who: number, x: number, y: number): void { this.pushes.set(who, { x, y }); }
  protected fadePushes(delta: number): void { for (const [id, p] of this.pushes) { const k = Math.exp(-delta / 170); p.x *= k; p.y *= k; if (Math.hypot(p.x, p.y) < 14) this.pushes.delete(id); } }

  destroy(): void { this.stage.destroy(); this.hud.destroy(); this.cw.player?.setMenuGuard?.('journey-card', false); }

  get flat(): FlatScreen | null { return this.screens[this.st.s] ?? null; }
  get def(): ScreenDef | null { return this.flat?.def ?? null; }
  get section(): SectionDef { return this.journey.sections[this.flat?.section ?? this.journey.sections.length - 1]; }
  get step(): StepDef | null { return this.def?.steps[this.st.k] ?? null; }
  get elapsed(): number { return Date.now() - this.started; }

  /** How long a screen's title stays up. The clock starts that far below zero. */
  protected cardMs(i: number, retry: boolean): number {
    if (i >= this.screens.length) return EPILOGUE_MS;
    if (i === 0 && !retry) return 8200;
    return this.screens[i].first || retry ? 2900 : 1100;
  }

  /** A blast lands on the local player's own machine, whoever set it off. */
  onEvent(e: JourneyEv, time: number): void {
    switch (e.k) {
      case 'say': this.hud.say(e.text, e.who); break;
      case 'boom':
        this.stage.boom(e.x, e.y, e.r, e.c);
        Sfx.play(e.r > 150 ? 'explosion-large' : 'explosion-medium', { volume: e.r > 150 ? 0.9 : 0.6 });
        if (e.d > 0 && Math.hypot(this.cw.player.x - e.x, this.cw.player.y - e.y) < e.r) this.hurt(e.d);
        break;
      case 'pot': this.stage.pot(e.x, e.y, e.x2, e.y2, e.ms); Sfx.play('whoosh', { volume: 0.4 }); break;
      case 'fx': { const q = this.ruleOf(e.l)?.onFx?.(e.f, e.n); if (q) { this.stage.addFx(q.ms, q.paint); if (q.sound) Sfx.play(q.sound); } break; }
      case 'sfx': Sfx.play(e.i, { volume: e.v }); break;
      case 'hurt': if (e.s === this.cw.mySlot) this.hurt(e.d); break;
      case 'shove': this.shove(e.s, e.x, e.y); break;
      case 'heal': if (e.s === this.cw.mySlot) { this.cw.player.heal(Math.round(this.cw.player.maxHp * e.f)); Sfx.play('potion-drink'); } break;
      default: break;
    }
    void time;
  }

  protected bombLanded(x: number, y: number, r: number): void {
    if (Math.hypot(this.cw.player.x - x, this.cw.player.y - y) < r) this.hurt(28);
  }

  protected hurt(n: number): void {
    const p = this.cw.player;
    if (p.downed || p.hp <= 0) return;
    Fighter.asNonAllyDamage(() => p.takeDamage(Math.round(n * this.cw.harm)));
  }

  // ── The local half of a frame ──────────────────────────────────────

  protected updateCore(time: number, delta: number): void {
    const key = `${this.st.s}:${this.st.rt}`;
    if (key !== this.key) this.enter(key, time);
    if (this.st.ex === 99 && !this.left) { this.left = true; this.hud.leave(); }
    const def = this.def, nav = this.nav, p = this.cw.player;
    // A heavy blow rocks you: slower for a moment, and you feel it.
    if (this.lastHp - p.hp >= p.maxHp * 0.055 && !p.downed && this.st.c > 0) { this.staggerUntil = time + 380; this.cw.scene.cameras.main.shake(130, 0.005); }
    this.lastHp = p.hp;
    // Reading a title card is not a time to be bitten.
    p.setMenuGuard('journey-card', this.st.c < 0);
    if (def && nav) {
      if (this.st.m[1] !== this.gone) { this.gone = this.st.m[1]; this.openWays(); }
      this.fadePushes(delta);
      const walls = JSON.stringify(this.layers().map((q) => q.rule.walls?.(q.view) ?? []));
      if (walls !== this.wallKey) { this.wallKey = walls; this.openWays(true); }
      if (this.st.c > 0 && !p.downed) this.blow(p, this.cw.mySlot, delta);
      if (!this.dragClear(p, delta)) this.hold(p, 16);
      followPlayer(this.cw.scene, p, delta);
      // Just helped up: a moment to get your feet off the coals.
      if (this.wasDown && !p.downed) this.hurtAt = time + 1800;
      this.wasDown = p.downed;
      if (this.st.c > 0 && this.st.ex !== 99) this.floor(time);
      this.stage.update({ st: this.st, step: this.step, nav: this.nav!, layers: this.layers(), player: p, carrier: (id) => this.whereIs(id), husks: this.cw.husks(), time, delta });
    }
    this.focus = def && !p.downed && this.st.c > 0 ? this.focusAt(p.x, p.y, this.cw.mySlot) : null;
    if (!this.focus) this.held = false;
    const step = this.step, last = step?.kind === 'stand' || (step?.kind === 'script' && !!step.script.finale);
    let said: string | null = null, gauge: ReturnType<NonNullable<Rule['gauge']>> = null;
    for (const q of this.live()) { said = q.rule.goal?.(q.view) ?? said; gauge = q.rule.gauge?.(q.view) ?? gauge; }
    const spot = this.focus ? onHud(this.cw.scene, this.focus.x, this.focus.y) : null;
    this.hud.update(time, delta, {
      goal: !def || this.st.c < 0 ? '' : this.st.ex ? (this.st.ex > 1 && this.st.ex < 99 ? 'Everyone to the way out' : this.isLast ? this.journey.leave ?? 'GET TO THE SHIP' : 'Get to the way out') : said ?? step?.goal ?? '',
      gauge,
      done: this.st.n[0], total: this.st.ex ? 0 : this.st.n[1],
      progress: this.st.ex ? -1 : this.st.p / 1000,
      secs: this.st.ex > 1 && this.st.ex < 99 ? this.st.ex - 1 : this.st.ex ? -1 : this.st.t,
      urgent: this.st.ex > 0 || (!!last && this.st.t >= 0 && this.st.t <= 10),
      section: this.flat?.section ?? 99, sectionName: def ? this.section.name : '', retries: this.st.rt,
      note: def?.notes?.find((n) => Math.hypot(n.x - p.x, n.y - p.y) < 40) ?? null,
      low: p.y > (this.hudLow ? 560 : 590) && (this.hudLow = true) || (this.hudLow = false),
      prompt: this.focus && spot ? { x: spot.x, y: spot.y - 66, text: this.focus.text, k: this.focus.k } : null,
    });
  }

  get isLast(): boolean { return this.st.s === this.screens.length - 1; }

  /** A different screen (or the same one again). */
  private enter(key: string, time: number): void {
    const retry = !!this.key && this.st.rt < RETRIES && this.key.split(':')[1] !== String(this.st.rt);
    this.key = key;
    this.left = false;
    this.held = false;
    const f = this.flat;
    if (!f) {
      this.nav = null;
      if (this.st.s >= this.screens.length) { this.hud.card(`${this.journey.name.toUpperCase()} IS BEHIND YOU`, this.journey.epilogue.join('\n'), EPILOGUE_MS + 4000, time); Sfx.play('victory'); }
      return;
    }
    const def = f.def, sec = this.journey.sections[f.section];
    this.pushes.clear(); this.wallKey = '[]';
    this.gone = this.st.m[1];
    this.nav = new JourneyNav([...screenSolids(def), ...standingBlockers(def, this.gone).map((r) => ({ kind: 'rect' as const, ...r }))], def.enter);
    this.stage.show(def, this.journey, this.st.s / Math.max(1, this.screens.length - 1));
    const at = this.nav.nearest(def.enter.x + [0, -44, 44, 0][this.cw.mySlot % 4], def.enter.y + (this.cw.mySlot === 3 ? 34 : 0));
    (this.cw.player.body as Phaser.Physics.Arcade.Body | null)?.reset(at.x, at.y);
    followPlayer(this.cw.scene, this.cw.player, 0, true);
    this.cw.standPlayer(retry ? 1 : 0.45);
    const ms = this.cardMs(this.st.s, retry);
    if (retry) this.hud.card('FROM THE TOP', `${sec.name}. ${this.st.rt === 0 ? 'There is nobody left to come back for you after this.' : 'You get one more after this.'}`, ms - 700, time);
    else if (this.st.s === 0) this.hud.card(this.journey.name.toUpperCase(), this.journey.prologue.join('\n'), ms - 700, time);
    else if (f.first) this.hud.card(def.title, `${sec.name}   ·   ${f.section + 1} of ${this.journey.sections.length}`, ms - 700, time);
    else this.hud.card(def.title, '', ms - 500, time);
  }

  /** The rects a rule has put up. Safe to call before its numbers arrive. */
  private ruleWalls(): Rect[] { return this.layers().flatMap((q) => q.rule.walls?.(q.view) ?? []); }

  private openWays(quiet = false): void {
    const def = this.def;
    if (!def) return;
    this.nav = new JourneyNav([...screenSolids(def), ...[...standingBlockers(def, this.gone), ...this.ruleWalls()].map((r) => ({ kind: 'rect' as const, ...r }))], def.enter);
    if (!quiet) Sfx.play('chain', { volume: 0.7 });
    this.navChanged();
  }
  protected navChanged(): void { /* the host puts its barricades back */ }

  /** Keep a body out of the walls. The physics step has already run, so it is the body that is moved. */
  protected hold(f: Fighter, r: number, more: Rect[] = []): void {
    const b = f.body as Phaser.Physics.Arcade.Body | null;
    if (!b || !this.nav) return;
    const n = this.nav.resolve(b.center.x, b.center.y, r, more);
    if (!n) return;
    const dx = n.x - b.center.x, dy = n.y - b.center.y;
    if (Math.abs(dx) > 90 || Math.abs(dy) > 90) { b.reset(n.x, n.y); return; }
    b.position.x += dx; b.position.y += dy; b.updateCenter();
    // Slide along it rather than grinding into it.
    const l = Math.hypot(dx, dy) || 1, into = (b.velocity.x * dx + b.velocity.y * dy) / l;
    if (into < 0) { b.velocity.x -= (into * dx) / l; b.velocity.y -= (into * dy) / l; }
  }

  /** Someone lying in the lava's way is hauled along ahead of it, or they could never be got up again. */
  protected dragClear(f: Fighter, delta: number): boolean {
    const def = this.def, r = def ? frontRect(def, this.st.fr) : null, b = f.body as Phaser.Physics.Arcade.Body | null;
    if (!f.downed || !def?.front || !r || !b || !this.nav || def.backdrop === 'tube' || !inRect(r, f.x, f.y, 34)) return false;
    const from = def.front.from, n = this.nav.nearest(
      from === 'w' ? r.x + r.w + 52 : from === 'e' ? r.x - 52 : f.x, from === 'n' ? r.y + r.h + 52 : from === 's' ? r.y - 52 : f.y);
    const k = Math.min(1, delta / 160);
    b.reset(f.x + (n.x - f.x) * k, f.y + (n.y - f.y) * k);
    return true;
  }

  /** Lava, flame and steam underfoot. */
  private floor(time: number): void {
    const p = this.cw.player;
    if (time < this.hurtAt || p.downed) return;
    const n = this.floorHarm(p.x, p.y);
    if (n > 0) { this.hurtAt = time + 420; this.hurt(n); Sfx.play('sizzle', { volume: 0.5 }); }
  }

  /** What standing here costs, every four tenths of a second. */
  floorHarm(x: number, y: number, dead = false): number {
    const def = this.def;
    if (!def) return 0;
    const own = this.ruleHarm(x, y, dead);
    if (own > 0) return own;
    if (def.backdrop === 'tube') { if (x < TUBE_X + this.st.fr - 52) return 18; } else { const r = frontRect(def, this.st.fr - 6); if (r && inRect(r, x, y)) return 18; }
    for (const h of def.hazards ?? []) if (h.kind === 'jet' && this.jetsOn(h.until) && jetPhase(h, this.st.c) === 'on' && inRect(h.rect, x, y + 8, 5)) return 20;
    return 0;
  }

  jetsOn(until: number | undefined): boolean { return until === undefined || (this.st.k <= until && !this.st.ex); }

  /** Will this floor hurt in the next moment? (For bots.) */
  dangerAt(x: number, y: number): boolean {
    const def = this.def;
    if (!def || !this.nav || this.st.c < 0) return false;
    for (const q of this.live()) if (q.rule.danger ? q.rule.danger(q.view, x, y) : (q.rule.harm?.(q.view, x, y) ?? 0) > 0) return true;
    if (def.backdrop === 'tube') { if (x < TUBE_X + this.st.fr - 20) return true; } else { const r = frontRect(def, this.st.fr); if (r && this.st.fr > 0 && inRect(r, x, y, 34)) return true; }
    for (const h of def.hazards ?? []) if (h.kind === 'jet' && this.jetsOn(h.until) && jetPhase(h, this.st.c) !== 'off' && inRect(h.rect, x, y + 8, 12)) return true;
    return bombsAt(def, this.nav, this.st.c).some((b) => b.left > 0 && Math.hypot(b.x - x, b.y - y) < b.r + 12);
  }

  // ── E ──────────────────────────────────────────────────────────────

  /** Where player `id` (or bot 10 + n) is standing. */
  abstract whereIs(id: number): Pt | null;

  carrying(slot: number): number { return this.st.th.findIndex((q) => q[2] === T_CARRIED && Math.floor(q[3] / 1000) === slot); }

  focusAt(x: number, y: number, slot: number): Focus | null {
    const def = this.def, st = this.st, s = this.step;
    if (!def) return null;
    let best: Focus | null = null, bd = REACH;
    const see = (what: Focus['what'], i: number, px: number, py: number, text: string, k = 0, reach = REACH): void => {
      const d = Math.hypot(px - x, py - y) * (REACH / reach);
      if (d < bd) { bd = d; best = { what, i, x: px, y: py, text, k }; }
    };
    const has = this.carrying(slot);
    if (!st.ex) for (const q of this.live()) q.rule.focus?.(q.view, slot, (key, px, py, text, k = 0, reach = REACH) => {
      const d = Math.hypot(px - x, py - y) * (REACH / reach);
      if (d < bd) { bd = d; best = { what: 'rule', l: q.l, i: key, x: px, y: py, text, k: clamp01(k) }; }
    });
    if (s && !st.ex) {
      if (s.kind === 'work') st.th.forEach((q, i) => { if (q[2] === T_LIVE) see('station', i, q[0], q[1], WORK[s.station], q[3] / 100, 64); });
      else if (s.kind === 'fetch' && has < 0) st.th.forEach((q, i) => { if (q[2] === T_GROUND) see('item', i, q[0], q[1], TAKE[s.item]); });
      else if (s.kind === 'relay') {
        if (has < 0) see('source', 0, s.source.x, s.source.y, TAKE.flame);
        else st.th.forEach((q, i) => { if (i < s.at.length && q[2] === T_LIVE) see('station', i, q[0], q[1], WORK[s.station], q[3] / 100, 64); });
      } else if (s.kind === 'search') st.th.forEach((q, i) => { if (q[2] === T_LIVE) see('door', i, q[0], q[1], 'KNOCK', q[3] / 100, 64); });
      else if (s.kind === 'guard' && st.npc && st.npc[2] <= 0) see('npc', 0, st.npc[0], st.npc[1], `GET ${s.who.toUpperCase()} UP`, st.p < 0 ? 0 : 0, 74);
      else if (s.kind === 'ride') see('pump', 0, s.pump.x, s.pump.y, WORK.pump, 0, 74);
    }
    (def.crates ?? []).forEach((c, i) => { if (!(st.m[0] & (1 << i))) see('crate', i, c.x, c.y, 'OPEN THE MEDICINE CHEST'); });
    if (def.cannon && st.cn >= 100 && st.k >= 0) see('gun', 0, def.cannon.x, def.cannon.y, WORK.cannon);
    (def.barricades ?? []).forEach((b, i) => {
      if ((st.br[i] ?? 0) >= 880) return;
      const px = Math.max(b.rect.x, Math.min(b.rect.x + b.rect.w, x)), py = Math.max(b.rect.y, Math.min(b.rect.y + b.rect.h, y));
      see('mend', i, px, py, 'MEND THE BARRICADE', (st.br[i] ?? 0) / 1000, 46);
    });
    return best;
  }

  /** The E key, before the element sees it. True: E was for us. */
  handleE(eKey: Phaser.Input.Keyboard.Key): boolean {
    const was = this.held;
    this.held = !!this.focus && eKey.isDown;
    // Swallow the press, or finishing a job with E still down would throw your E.
    if (this.focus) Phaser.Input.Keyboard.JustDown(eKey);
    if (was !== this.held) this.heldChanged();
    return this.held;
  }
  protected heldChanged(): void { /* the guest tells the host */ }

  /** Both arms full. */
  speedMult(): number {
    const i = this.carrying(this.cw.mySlot), s = this.step;
    const rocked = (this.cw.scene.time.now < this.staggerUntil ? 0.62 : 1) * this.ruleSpeed(this.cw.mySlot, this.cw.player.x, this.cw.player.y);
    if (i < 0 || !s) return rocked;
    return (s.kind === 'fetch' ? (s.item === 'person' ? 0.8 : 0.85) : 0.96) * rocked;
  }
}
