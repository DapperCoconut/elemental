import Phaser from 'phaser';
import { Sfx } from '../../audio';
import * as Save from '../IslesSave';
import { allRods, getFishery, getRod } from '../IslesRegistry';
import { rodControl, rollHaul } from '../content/stores';
import { drawFish, WATER_TINT } from '../art/FishArt';
import { giveCrate, givePotion, spendSea } from '../../potions/PotionSave';
import { bottleName } from '../../potions/PotionDefs';
import { CRATES } from '../../potions/Crates';
import { deliverCatch, note } from '../../quests/Quests';
import type { FishDef, FisheryDef, Pt, Rect, RodDef } from '../IslesTypes';
import { type Landed, bank, landedText, landThief, raiseGrade, weigh, wildness } from '../trades/Catch';
import { deed } from '../../skills/Deeds';
import { can } from '../../skills/Ladders';
import { listOf } from '../../skills/Pay';
import { getMat } from '../../skills/Materials';
import { doneToday, keep, markToday, SK, tool } from '../../skills/Skills';
import { drawSupply } from '../../skills/MatArt';
import { rollFishCharm } from '../../data/charms/CharmSave';
import { revealCharm } from '../../ui/charms/CharmReveal';
import { baitCasts, BAITS, BaitStrip } from '../../skills/fishing/Bait';
import { bellyOf, bindIsle, GORGED, oldAbout, swallow, tagged, thiefFor, thieving } from '../../skills/fishing/Belly';
import { Board, drawSplash, showHaul, type Splash } from '../../skills/fishing/Card';
import { drawGauge, GAUGE_H, reelText } from '../../skills/fishing/GaugeArt';
import { bandMult, biteRate, fillMult, thiefLuck } from '../../skills/fishing/Gear';
import { bestGrade, GRADES, mayWager, wagerOdds } from '../../skills/fishing/Grades';
import { netFill, netSet, netWhy, trapFill, trapSet, trapWhy, workNet, workTrap } from '../../skills/fishing/Helpers';
import { GORGER, isThief, OLD_GORGER } from '../../skills/fishing/Kinds';
import { GUST_EVERY, gustIn, gusting, Reel, WARN } from '../../skills/fishing/Reel';
import { CAST_REACH, LEVEL, NOTICE, QUIET, School, type Shade, SPOOK } from '../../skills/fishing/School';
import { drawShoal, type Shoal, Shoals } from '../../skills/fishing/Shoals';
import { drawBait, drawCatch, drawFlyers, drawNet, drawSounding, drawStake, drawWind, type Flyer } from '../../skills/fishing/WaterArt';
import { learnt, RULES, runLeft, sinks, waterGate } from '../../skills/fishing/Waters';

/**
 * Fishing. The fish are there to be seen: aim at a shadow, land the bobber near it but not on it, sit through its nibbles, and strike
 * when it takes the hook. Then the reel (`skills/fishing/Reel.ts`), and the fish held up: keep it, stake it, or let it go.
 * This runs the line from one to the next. Who is in the water is `School.ts`, the rings `Shoals.ts`, and what a strange water asks `Waters.ts`.
 */

type Phase = 'idle' | 'aim' | 'cast' | 'sink' | 'wait' | 'bite' | 'reel' | 'landed' | 'wager';

const Z = 29000;
/** How long a Great Run boils for, and how long the silk hand net takes to dry. */
const RUN = 150, HANDNET = 40;

/** The water itself. It is fished over and over, until the player leaves it. */
export interface Waters {
  shape: Rect;
  /** An ellipse in that box, not the box. */
  round?: boolean;
  /** Said without leaving the water. */
  say(msg: string[]): void;
  /** This one will not come quietly. Missing where there is no fighting (a party, somebody else's world, a ship). */
  fight?(f: FishDef, size: number, water: string): void;
  /** One frame of strolling along the bank, and where that leaves you. */
  walk?(dtMs: number): Pt;
}
type Keys = Record<'B' | 'F' | 'R' | 'N' | 'T' | 'G' | 'ONE' | 'TWO' | 'THREE' | 'FOUR' | 'FIVE', Phaser.Input.Keyboard.Key>;

export class Fishing {
  private open: Waters | null = null;
  private school: School | null = null;
  private shoals: Shoals | null = null;
  private hooked: Shade | null = null;
  /** Coming up with it. */
  private also: Shade[] = [];
  private nibbles: number[] = [];
  private dip = -9;
  private phase: Phase = 'idle';
  private fishery: FisheryDef | null = null;
  /** Whose waters these are: each isle's hold their own charms. */
  private isle = '';
  /** Perma-potions only help in the campaign. */
  private campaign = true;
  private bob: Pt = { x: 0, y: 0 };
  private from: Pt = { x: 0, y: 0 };
  private t = 0;
  private castAt = 0;
  private biteAt = 0;
  private biteUntil = 0;
  private depth = 0;
  private reel: Reel | null = null;
  private fish: FishDef | null = null;
  /** The ring this cast is in, and whether a thief was asked for. */
  private ring: Shoal | null = null;
  private called = false;
  private catch: { l: Landed; at: number; staked: number; thief?: boolean } | null = null;
  private stake: { at: number; won: boolean } | null = null;
  /** The handful in the water has been used by this cast. */
  private baited = false;
  private runEnds = 0;
  private netAt = -999; private netted: Pt | null = null;
  private splashes: Splash[] = []; private flyers: Flyer[] = []; private leaps: { fish: FishDef; x: number; y: number; t: number }[] = [];
  private gWorld: Phaser.GameObjects.Graphics;
  private gHud: Phaser.GameObjects.Graphics;
  private board: Board;
  private strip: BaitStrip;
  private keys: Keys | null;
  private onEnd: ((msg: string[]) => void) | null = null;
  hauling = false;

  constructor(private scene: Phaser.Scene) {
    this.gWorld = scene.add.graphics().setDepth(9500);
    this.gHud = scene.add.graphics().setScrollFactor(0).setDepth(Z);
    this.board = new Board(scene); this.strip = new BaitStrip(scene);
    this.keys = (scene.input.keyboard?.addKeys('B,F,R,N,T,G,ONE,TWO,THREE,FOUR,FIVE', false) as Keys | undefined) ?? null;
    const wheel = (_p: unknown, _o: unknown, _x: number, dy: number): void => { if (this.phase === 'aim') this.strip.wheel(dy > 0 ? 1 : -1); };
    scene.input.on('wheel', wheel);
    // A fish in the hand is kept, whatever becomes of the scene.
    scene.events.once('shutdown', () => { scene.input.off('wheel', wheel); const c = this.catch; this.catch = null; this.phase = 'idle'; if (c) { if (c.thief) landThief(c.l.fish, this.fishery!.id, this.isle); else bank(c.l); } });
    bindIsle((w) => getFishery(w)?.isle ?? (this.fishery?.id === w ? this.isle : 'fire'));
  }

  get busy(): boolean { return this.phase !== 'idle'; }

  /** Why nothing can be fished right now, or null if it can. */
  static blocker(): string | null {
    if (!Save.hasActive()) return 'You need a campaign to keep fish and rods in.';
    deliverCatch();
    return Save.S().rod ? null : 'You need a fishing rod. Any port sells them, and so does the Hub.';
  }

  /** `water`: a fishery of the isles by id, the Hub's own pool, or one of the sea's (`seaWater`). `to` only says which way to look. */
  start(water: string | FisheryDef, from: Pt, _to: Pt, onEnd: (msg: string[]) => void, campaign: boolean, open: Waters): void {
    deliverCatch();
    const w = typeof water === 'string' ? getFishery(water) ?? null : water;
    if (!w) return;
    this.fishery = w; this.isle = w.isle; this.campaign = campaign; this.onEnd = onEnd; this.open = open;
    this.from = { ...from };
    this.t = 0; this.castAt = 0; this.dip = -9; this.nibbles = []; this.hooked = null; this.also = []; this.fish = null; this.reel = null; this.catch = null; this.stake = null; this.netAt = -999; this.netted = null; this.splashes = []; this.flyers = []; this.leaps = []; this.baited = false; this.runEnds = 0;
    for (const k of Object.values(this.keys ?? {})) Phaser.Input.Keyboard.JustDown(k);
    const why = waterGate(w) ?? (w.kind === 'lava' && !this.rod()?.heatproof && tool('line') < 1 ? 'Your line would burn before it sank. Lava needs a heatproof rod or a Fireproof Line.' : null);
    if (why) { this.end([why]); Sfx.play('ui-denied'); return; }
    this.phase = 'aim';
    this.school = new School(w, open.shape, !!open.round, campaign, () => this.rod(), this.from);
    this.shoals = new Shoals(w.id === 'dynamo-race');
    this.shoals.bounds = (x, y) => this.school!.outside(x, y);
    this.school.fill(0, this.crowd, true);
    const rules = this.school.rules;
    this.board.announce(w.name, rules.map((r) => RULES[r].text).join('\n'), 0, rules.length ? 6 : 3);
    if (rules.length) Sfx.play(RULES[rules[0]].sfx);
    if (campaign && runLeft(w.id)) {
      const k = SK(); if (!doneToday('run-began')) { markToday('run-began'); k.left['great-run'] = RUN; }
      this.runEnds = k.left['great-run'] ?? RUN;
      this.board.announce('THE GREAT RUN', 'Every fish counts for one more, and they bite at once.', 0, 5); Sfx.play('reward-big'); this.school.fill(0, this.crowd, true);
    }
  }

  private get crowd(): number { const s = this.open!.shape, n = Math.max(4, Math.min(7, Math.round(s.w * s.h / 16000) + 2)); return this.running ? n + 6 : n; }
  private get running(): boolean { return this.runEnds > this.t; }
  private get feet(): Pt { return { x: this.from.x, y: this.from.y - 30 }; }

  /** The rod in hand, or over lava the best one owned that will live through it. */
  private rod(): RodDef | undefined {
    const held = getRod(Save.S().rod ?? '');
    if (this.fishery?.kind !== 'lava' || held?.heatproof) return held;
    return allRods().filter((r) => r.heatproof && Save.count(r.id) > 0).sort((a, b) => b.control - a.control)[0] ?? held;
  }

  /** Back to looking at the water. */
  private again(msg: string[] = []): void {
    this.phase = 'aim'; this.hooked = null; this.also = []; this.fish = null; this.reel = null; this.ring = null; this.called = false; this.catch = null; this.stake = null; this.depth = 0;
    this.board.clearCard();
    if (this.baited) { this.baited = false; const b = this.school!.bait; if (b && --b.casts <= 0) this.school!.bait = null; }
    this.school!.fill(this.t, this.crowd);
    this.open!.say(msg);
  }
  private aim(): Pt {
    const p = this.scene.input.activePointer;
    p.updateWorldPoint(this.scene.cameras.main);
    let x = p.worldX, y = p.worldY;
    const d = Math.hypot(x - this.from.x, y - this.from.y);
    if (d > CAST_REACH) { x = this.from.x + (x - this.from.x) / d * CAST_REACH; y = this.from.y + (y - this.from.y) / d * CAST_REACH; }
    return this.school!.clampTo(x, y);
  }
  private splash(p: Pt, big: number): void { this.splashes.push({ ...p, t: this.t, big, c: WATER_TINT[this.fishery!.kind] }); this.splashes = this.splashes.slice(-6); }

  /** The bobber is down: whoever it landed on bolts, and the nearest that saw it comes over. */
  private settle(): void {
    const sc = this.school!, t = this.t, quiet = sc.has('quiet'), spook = quiet ? QUIET : SPOOK;
    const near = sc.shades.map((s) => ({ s, d: Math.hypot(s.x - this.bob.x, s.y - this.bob.y) })).sort((a, b) => a.d - b.d), ring = this.shoals!.at(this.bob).find((r) => r.fish);
    // A ring is too thick with them for anyone to mind where it lands.
    const hit = near.filter((n) => n.d < spook && !(ring && n.s.ring !== undefined) && Math.abs(n.s.depth - this.depth) < LEVEL);
    if (quiet && hit.length) { for (const n of near) sc.scare(n.s, t); this.miss(['Too close. Every one of them bolted.']); Sfx.play('whoosh'); return; }
    for (const n of hit) sc.scare(n.s, t);
    if (sc.has('light') && tool('line') < 3 && sc.inLight(this.bob)) { for (const n of near) if (n.d < NOTICE) sc.scare(n.s, t); this.miss(['They saw the line. Cast out of the light.']); return; }
    const see = (n: { s: Shade; d: number }): boolean => t >= n.s.scared && !hit.includes(n as never);
    const reach = sc.bait ? NOTICE * 1.4 : NOTICE, could = near.filter((n) => n.d < reach && see(n)), pick = ring ? could.find((n) => n.s.ring === ring.id) : undefined;
    this.hooked = (pick ?? could.find((n) => Math.abs(n.s.depth - this.depth) < LEVEL))?.s ?? null;
    if (!this.hooked) { this.miss([hit.length ? 'Right on its head. It bolted.' : could.length ? (could[0].s.depth > this.depth ? 'They are deeper than that.' : 'You sank right past them.') : 'Nothing saw it. Land it nearer a shadow.']); return; }
    this.ring = ring && this.hooked.ring === ring.id ? ring : null;
    if (this.ring) this.ring.kept = t;
    this.called = this.campaign && sc.onTrail(this.bob) && thieving(this.fishery!.id) || sc.bait?.id === 'bloodbait' && !!sc.lurker;
    this.baited = !!sc.bait && sc.bait.id !== 'goldbait';
    // It noses at the hook a few times before it means it.
    const speed = biteRate(this.campaign) * (this.running ? 4 : this.ring ? 1.8 : 1);
    let at = t + (1 + Math.random() * 0.9) / speed;
    this.nibbles = [];
    if (!this.running) for (let n = Math.floor(Math.random() * (this.ring ? 2 : 3.4)); n > 0; n--) { this.nibbles.push(at); at += (0.6 + Math.random() * 0.8) / Math.sqrt(speed); }
    this.biteAt = at + 0.15;
    // Over cloud they only mean it while it blows.
    if (sc.has('gust')) { const into = this.biteAt % GUST_EVERY; if (!gusting(this.biteAt) || into > GUST_EVERY - 0.75) this.biteAt += gustIn(this.biteAt) || 0.8 + gustIn(this.biteAt + 0.8); this.biteAt += 0.1; this.nibbles = this.nibbles.filter((n) => n < this.biteAt - 0.3); }
  }
  private miss(msg: string[]): void { this.again(msg); }

  // ── Every frame ──────────────────────────────────────────────────────

  /** `strike` = the action key went down this frame; `hold` = it is held. */
  update(dtMs: number, strike: boolean, hold: boolean, cancel: boolean): void {
    if (this.phase === 'idle') return;
    const dt = Math.min(0.1, dtMs / 1000), sc = this.school!, sh = this.shoals!;
    this.t += dt;
    if (cancel) {
      // Keep what is in the hand, then out of a cast, and out of the water last.
      if (this.phase === 'wager') return;
      if (this.catch) this.keepIt();
      else if (this.phase !== 'aim') { if (this.hooked) sc.scare(this.hooked, this.t); this.again(['You reel in your line.']); } else this.end([]);
      return;
    }
    const still = this.phase === 'reel' || this.phase === 'landed' || this.phase === 'wager';
    if (this.runEnds) {
      if (!this.running && !still) { this.runEnds = 0; markToday('great-run'); delete SK().left['great-run']; keep(); this.board.announce('The run has gone by', '', this.t, 3); sc.shades = sc.shades.slice(0, 6); } else if (still) this.runEnds += dt * 0.6;
    }
    const was = sh.list.length, ring = sh.tick(this.t, still ? 0 : dt, () => sc.spot(), () => sc.pick((f) => f.fight < 4 && (f.home !== 'any' || Math.random() < 0.5)), Math.max(36, Math.min(this.open!.shape.w, this.open!.shape.h) * 0.45));
    if (ring) { Sfx.play(ring.pale ? 'ghost-wail' : 'water-jet', { volume: 0.5 }); this.splash(ring, 1.1); }
    if (was > sh.list.length && !ring) this.ring = null;
    for (const r of sh.list) if (r.fish && !still && r !== (this.phase === 'bite' ? this.ring : null)) for (let n = sc.shades.filter((s) => s.ring === r.id && !s.double).length; n < 3; n++) sc.add(this.t, { fish: r.fish, at: { x: r.x, y: r.y }, ring: r.id });
    sc.swim(this.t, dt, this.hooked, this.phase === 'wait' || this.phase === 'bite' ? this.bob : null, sh.list);

    switch (this.phase) {
      case 'aim': this.aiming(dtMs, strike); break;
      case 'cast':
        if (this.t - this.castAt > 0.55) { Sfx.play(this.fishery!.kind === 'lava' ? 'sizzle' : this.fishery!.kind === 'sand' ? 'sand' : 'splash'); this.splash(this.bob, 0.7); this.depth = 0; if (hold && sinks(this.fishery!.id) > 0) this.phase = 'sink'; else { this.phase = 'wait'; this.settle(); } }
        break;
      case 'sink': {
        const most = sinks(this.fishery!.id), d = Math.min(most, this.depth + dt * 0.5);
        if (Math.floor(d * 8) > Math.floor(this.depth * 8)) Sfx.play('bubble', { volume: 0.4, rate: 1.3 - d * 0.6 });
        this.depth = d;
        if (!hold || d >= most) { this.phase = 'wait'; this.settle(); }
        break;
      }
      case 'wait':
        if (strike) { const quiet = sc.has('quiet'); if (quiet) for (const s of sc.shades) sc.scare(s, this.t); else if (this.hooked) sc.scare(this.hooked, this.t); this.again([quiet ? 'Only a nibble, and now they have all heard you.' : 'Only a nibble. It bolted.']); return; }
        if (this.nibbles.length && this.t >= this.nibbles[0]) { this.nibbles.shift(); this.dip = this.t; Sfx.play('ui-hover'); }
        if (this.t >= this.biteAt && this.hooked) { this.phase = 'bite'; this.fish = this.hooked.fish; this.biteUntil = this.t + 0.85; this.splash(this.bob, 0.6); this.frenzy(); Sfx.play(this.also.length ? 'roar' : 'ui-toast'); }
        break;
      case 'bite':
        if (strike) this.strike(); else if (this.t > this.biteUntil) { if (this.hooked) sc.scare(this.hooked, this.t); this.again(['It got away before you struck.']); return; }
        break;
      case 'reel': this.reeling(dt, hold); break;
      case 'landed': this.deciding(strike); break;
      case 'wager': if (this.t - this.stake!.at > 1.05) this.staked(); break;
    }
    if (this.phase !== ('idle' as Phase)) this.draw();
  }
  private tapped(k: keyof Keys): boolean { return !!this.keys && Phaser.Input.Keyboard.JustDown(this.keys[k]); }

  private aiming(dtMs: number, strike: boolean): void {
    const sc = this.school!, o = this.open!, w = this.fishery!;
    if (o.walk) {
      this.from = { ...o.walk(dtMs) }; sc.from = this.from;
      const s = o.shape, q = { x: Phaser.Math.Clamp(this.from.x, s.x, s.x + s.w), y: Phaser.Math.Clamp(this.from.y, s.y, s.y + s.h) };
      if (Math.hypot(q.x - this.from.x, q.y - this.from.y) > 72) { this.end([]); return; }
    }
    (['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'] as const).forEach((k, i) => { if (this.tapped(k)) { this.strip.pick(i); Sfx.play('ui-hover'); } });
    if (this.tapped('B')) {
      const held = this.strip.held, at = this.aim();
      if (!held) { Sfx.play('ui-denied'); o.say([this.strip.why()]); } else { const id = this.strip.use()!; sc.throwIn(id, at, this.t, baitCasts(w.id), this.shoals!.list); this.splash(at, 0.9); Sfx.play(id === 'bloodbait' ? 'roar' : id === 'nightbait' ? 'dream-chime' : 'splash'); o.say([BAITS.find((b) => b.id === id)!.did]); }
    }
    const helps = this.campaign && !!getFishery(w.id);
    if (this.tapped('T') && helps) { const r = workTrap(w.id); Sfx.play(r.ok ? 'trap-set' : 'ui-denied'); o.say(r.say); if (r.got) this.fly(r.got, this.feet); }
    if (this.tapped('N') && helps) { const r = workNet(w.id); Sfx.play(r.ok ? 'splash' : 'ui-denied'); o.say(r.say); }
    if (this.tapped('G') && w.id === 'web-pool') this.handNet();
    if (strike) { this.bob = this.aim(); this.phase = 'cast'; this.castAt = this.t; this.board.announce('', '', this.t, 0.01); Sfx.play('whoosh'); }
  }
  /** The Silk Pool's own: a net thrown by hand over whatever small fry is under it. */
  private handNet(): void {
    const left = HANDNET - (this.t - this.netAt);
    if (left > 0) { Sfx.play('ui-denied'); this.open!.say([`The silk is still wet. ${Math.ceil(left)} seconds.`]); return; }
    const at = this.aim(), sc = this.school!, got = sc.shades.filter((s) => !s.double && s.fish.fight <= 3 && !s.fish.legend && Math.hypot(s.x - at.x, (s.y - at.y) / 0.6) < 62);
    this.netAt = this.t; this.netted = at; this.splash(at, 1.3); Sfx.play('splash'); this.scene.cameras.main.shake(90, 0.002);
    this.pull(got);
    if (!got.length) this.open!.say(['Nothing in the net.']);
  }
  /** Landed all together, and none of them held up. */
  private pull(list: readonly Shade[]): void {
    const said: string[] = []; let xp = 0, oils = 0, oil = '';
    for (const s of list) { const l = this.weighed(s, s.fish, 0, 1, false), b = bank(l); xp += b.xp; oils += b.oils; oil = b.oil; this.leaps.push({ fish: s.fish, x: s.x, y: s.y, t: this.t + Math.random() * 0.35 }); this.school!.drop(s); said.push(...b.news, ...(l.grade ? [landedText(l)] : [])); this.fly(b.tokens, s); }
    if (list.length) { this.tally(); Sfx.play('reward-big'); this.open!.say([`${list.length} more: +${oils} ${getMat(oil)!.name}, ${xp} xp`, ...said.slice(0, 3)]); }
  }

  /** At the top of a chain the whole ring takes the hook. */
  private frenzy(): void {
    const sh = this.shoals!, r = this.ring, sc = this.school!;
    this.also = [];
    if (!r) return;
    if (can('shoal-frenzy') && sh.chain >= sh.cap) { r.boil = true; for (let i = sc.shades.filter((s) => s.ring === r.id).length; i < 6; i++) sc.add(this.t, { fish: r.fish, at: { x: r.x, y: r.y }, ring: r.id }); this.also = sc.shades.filter((s) => s.ring === r.id && s !== this.hooked && !s.double).slice(0, 5); this.board.announce('FRENZY!', '', this.t, 1.6); this.scene.cameras.main.shake(200, 0.004); } else if (can('shoal-cross')) { const other = sh.at(this.bob).find((x) => x !== r && x.fish), s = other && sc.shades.find((x) => x.ring === other.id && !x.double); if (s) this.also = [s]; }
  }

  private strike(): void {
    const s = this.hooked!, w = this.fishery!, sc = this.school!;
    if (s.double) { Sfx.play('prism'); sc.drop(s); this.again(['There was nothing there. The real one leaves bubbles.']); return; }
    const f = s.fish, old = this.campaign && !f.legend && thieving(w.id) && oldAbout(this.called), chance = 0.1 * thiefLuck() * (bellyOf(w.id).tag !== undefined ? 2.5 : 1) * (w.id === 'wildhunt-ford' ? 1.6 : 1);
    const thief = this.campaign && thieving(w.id) && !f.legend && !this.also.length && (old || this.called || Math.random() < chance);
    this.phase = 'reel'; this.called = old;
    this.reel = this.newReel(f, thief ? 1.1 + Math.random() * 1.3 : undefined);
    sc.drop(s); for (const a of this.also) sc.drop(a);
    Sfx.play('whip'); this.splash(this.bob, 0.9);
  }
  private newReel(f: FishDef, thiefAt?: number, belly?: number): Reel {
    const rod = this.rod(), line = tool('line');
    return new Reel({
      fish: f, rules: this.school!.rules, band: (0.09 + 0.05 * (rod ? rodControl(rod, this.isle) : 1)) * bandMult() - Math.min(5, f.fight) * 0.008, fill: fillMult(),
      heatproof: Math.max(rod?.heatproof ?? 0, line >= 1 ? 1.5 : 1), hidden: line >= 3, slips: f.home === 'spirit' && line < 4, belly, thiefAt,
    });
  }

  private reeling(dt: number, hold: boolean): void {
    const r = this.reel!, w = this.fishery!, before = r.dodged, was = r.shock, f = this.fish!, out = r.update(dt, hold, this.t);
    if (r.dodged > before) { const said = deed('surge'); if (said.length) this.open!.say(said); }
    if (r.shock > was) this.scene.cameras.main.shake(120, 0.005);
    if (!out) return;
    if (out.what === 'land') { this.land(); return; }
    this.shoals!.lost();
    if (out.what === 'taken') {
      const old = this.called, b = old ? bellyOf(w.id) : swallow(w.id, f.id), t = thiefFor(w.id, old);
      if (!old && !isThief(f.id)) this.also = [];
      this.scene.cameras.main.shake(260, 0.007); this.splash(this.bob, 1.7); Sfx.play('roar');
      if (t.id === OLD_GORGER.id || t.id === GORGER.id) {
        // It has had enough to come out and see who is pulling.
        if (this.open!.fight) { const go = this.open!.fight, size = Math.round(t.size[0] + Math.random() * (t.size[1] - t.size[0])); this.end([`${t.name} comes up after the line!`]); go(t, size, w.id); return; }
      }
      this.fish = t; this.reel = this.newReel(t, undefined, old ? 8 : b.ate.length);
      this.reel.progress = 0.42;
      this.board.announce(t.name.toUpperCase(), old ? 'It took your fish.' : b.ate.length > 1 ? `It took your fish. ${b.ate.length} in it now.` : 'It took your fish. Reel it in.', this.t, 2.6);
      return;
    }
    const thief = isThief(f.id), n = bellyOf(w.id).ate.length;
    if (out.what === 'burnt') Sfx.play('sizzle'); if (out.what === 'frozen') Sfx.play('ice-shatter');
    this.again([out.what === 'burnt' ? 'The line burned through. Let go now and then, and it cools.' : out.what === 'frozen' ? 'The hole froze shut on the line. Swing into the ice to break it.' : thief ? `The ${f.name.replace('The ', '')} got away with ${n} fish in it.` : `The ${f.name} snapped free.`]);
  }

  /** Every fish landed brings the water's Legend a little nearer. */
  private tally(): void { if (!can('legend')) return; const s = SK(), k = `legend:${this.fishery!.id}`; s.dry[k] = (s.dry[k] ?? 0) + 1; keep(); }
  private weighed(s: { fish: FishDef; depth: number; big?: boolean }, f: FishDef, extra: number, luck: number, main: boolean): Landed {
    const sk = SK(), freed = main ? sk.freed[f.id] : undefined; let u = Math.random();
    if (Math.random() < s.depth) u = Math.max(u, 0.55 + Math.random() * 0.45);
    if (s.big) u = 1;
    const size = freed ? Math.min(f.size[1] * 3, Math.round(freed * 1.5)) : Math.round(f.size[0] + u * (f.size[1] - f.size[0]));
    if (freed) { delete sk.freed[f.id]; keep(); }
    const b = this.school!.bait, gilded = main && b?.id === 'goldbait';
    if (gilded && --b!.casts <= 0) this.school!.bait = null;
    return weigh(f, size, this.fishery!, this.campaign, { extra: extra + (s.depth > 0.8 ? 1 : 0) + (this.running ? 1 : 0), luck: luck * (1 + s.depth * 0.6), gilded });
  }

  private land(): void {
    const f = this.fish!, r = this.reel!, w = this.fishery!, sh = this.shoals!;
    spendSea();
    if (isThief(f.id)) {
      const size = Math.round(f.size[0] + Math.random() * (f.size[1] - f.size[0]));
      this.phase = 'landed'; this.catch = { l: { fish: f, size, grade: 0, n: 1, extra: 0, water: w.id, isle: this.isle, tier: 1, campaign: this.campaign, first: false, best: size }, at: this.t, staked: 0, thief: true };
      Sfx.play('reward-big'); this.splash(this.bob, 1.8); this.scene.cameras.main.shake(180, 0.005); this.show();
      return;
    }
    let extra = 0; const said: string[] = [], ring = this.ring && sh.list.includes(this.ring) ? this.ring : null;
    if (ring || this.running) { if (sh.landed()) { said.push(...deed('chain', 1, this.isle || undefined)); Sfx.play('jackpot'); } extra = sh.extra; if (ring) { ring.kept = this.t; ring.life = Math.min(40, ring.life + 7); } }
    const l = this.weighed(this.hooked ?? { fish: f, depth: 0 }, f, extra, r.clean ? 1.3 : 1, true);
    this.tally();
    if (this.also.length) { const many = this.also; this.also = []; this.pull(many); }
    if (ring?.boil) sh.spent(ring);
    if (said.length) this.open!.say(said);
    if (this.open!.fight && Math.random() < wildness(f)) { const go = this.open!.fight; Sfx.play('roar'); this.end([]); go(f, l.size, w.id); return; }
    this.phase = 'landed'; this.catch = { l, at: this.t, staked: 0 };
    Sfx.play(l.grade >= 3 || f.legend ? 'jackpot' : l.grade ? 'reward-big' : 'splash'); this.splash(this.bob, 1 + l.grade * 0.15); if (l.grade >= 2) this.scene.cameras.main.shake(140, 0.002 + l.grade * 0.001);
    this.show();
  }

  // ── In the hand ──────────────────────────────────────────────────────

  private get mayFree(): boolean { const c = this.catch!; return !c.thief && !c.l.fish.legend && !c.l.fish.home.startsWith('spirit') && can('free') && learnt('free', 'remembrance-lethe', this.fishery!.id); }
  private get mayTag(): boolean { return !!this.catch!.thief && can('snatch-tag') && this.campaign && this.catch!.l.fish.id !== OLD_GORGER.id; }
  private get mayBet(): boolean { const c = this.catch!; return !c.thief && !c.l.fish.legend && mayWager(c.l.grade, c.staked); }
  private show(): void {
    const c = this.catch!, l = c.l, keys: string[] = [];
    if (this.mayBet) keys.push(c.staked ? 'Double or nothing [F]' : 'Wager [F]');
    if (this.mayFree) keys.push('Let it go [R]');
    if (this.mayTag) keys.push('Let it go with a tag [R]');
    if (keys.length) keys.unshift('Keep [E / click]');
    const inside = bellyOf(this.fishery!.id).ate.length;
    if (c.thief) this.board.card(l.fish.name, 0xffc89a, `${l.size} cm, with ${inside} fish in it`, keys.join('        '));
    else this.board.card(`${l.grade ? `${GRADES[l.grade].name} ` : ''}${l.fish.name}`, l.fish.legend ? 0xffd86a : GRADES[l.grade].color, `${l.size} cm${l.n > 1 ? `     counts as ${l.n}` : ''}${l.first ? '     new!' : l.size > l.best ? '     record!' : l.grade > bestGrade(l.fish.id) && !l.first ? '     best grade yet' : ''}`, keys.join('        '));
  }
  private deciding(strike: boolean): void {
    const c = this.catch!, age = this.t - c.at, wait = this.mayBet || this.mayFree || this.mayTag ? 6 : 1.9;
    if (age < 0.25) return;
    if (this.mayBet && this.tapped('F')) { this.phase = 'wager'; this.stake = { at: this.t, won: Math.random() < wagerOdds(this.fishery!.id) }; this.board.clearCard(); Sfx.play('dice'); return; }
    if (this.mayTag && this.tapped('R')) { tagged(this.fishery!.id); this.catch = null; Sfx.play('chain'); this.splash(this.bob, 1.5); const sc = this.school!; if (!sc.lurker) sc.lurker = { ...this.bob, a: 0, tx: this.bob.x + 60, ty: this.bob.y, trail: [] }; this.again([`Tagged. It steals for you until you land it.${bellyOf(this.fishery!.id).ate.length >= GORGED - 1 && can('snatch-gorge') ? ' With five in it, it will fight.' : ''}`]); return; }
    if (this.mayFree && this.tapped('R')) {
      const s = SK(), id = c.l.fish.id; s.freed[id] = Math.max(s.freed[id] ?? 0, c.l.size); keep(); this.catch = null; this.splash(this.bob, 1); Sfx.play('dream-chime');
      this.again([`The ${c.l.fish.name} goes home. It will be half as big again.`, ...deed('freed', 1, this.isle || undefined)]); return;
    }
    if (strike || age > wait) this.keepIt();
  }
  private staked(): void {
    const c = this.catch!, won = this.stake!.won;
    this.stake = null;
    if (won) { raiseGrade(c.l); c.staked++; c.at = this.t; this.phase = 'landed'; Sfx.play('jackpot'); this.scene.cameras.main.shake(140, 0.004); this.splash(this.bob, 1.4); this.show(); } else { this.catch = null; this.splash(this.bob, 0.9); Sfx.play('ui-denied'); this.again([`Lost. The ${c.l.fish.name} goes back.`]); }
  }
  private fly(tokens: readonly string[], at: Pt): void { let lag = 0; for (const x of tokens) { const [k, id, n] = x.split(':'); if (k !== 'good') continue; for (let i = 0; i < Math.min(5, +n); i++) this.flyers.push({ mat: id, x: at.x, y: at.y - 20, t: this.t, lag: lag += 0.06 }); } }

  private keepIt(): void {
    const c = this.catch!, f = c.l.fish;
    this.catch = null;
    if (c.thief) { const msg = landThief(f, this.fishery!.id, this.isle); if (this.school?.lurker && this.fishery!.id !== 'wildhunt-ford') this.school.lurker = null; Sfx.play('reward-big'); this.fly(['good:bigfin:3', `good:oil${c.l.tier}:3`], this.mid); this.again(msg); return; }
    const b = bank(c.l), msg = [`+${listOf(b.got)}, ${b.xp} xp`, ...b.news];
    this.fly(b.tokens, this.mid); Sfx.play('money', { volume: 0.5 });
    const rod = this.rod(), haul = rod ? rollHaul(rod) : null;
    if (haul) {
      if ('crate' in haul) giveCrate(haul.crate); else givePotion(haul.potion);
      note({ on: 'haul' });
      msg.push(`${'crate' in haul ? CRATES[haul.crate].name : bottleName(haul.potion)} came up on the grapple`);
      this.hauling = true; showHaul(this.scene, haul, this.from, this.bob, WATER_TINT[this.fishery!.kind], () => { this.hauling = false; });
    }
    // Now and then there is a bottle on the line as well.
    if (Math.random() < 0.03) { const key = Math.random() < 0.08 ? 'angler:x' : Math.random() < 0.5 ? 'angler:l' : 'angler:b'; givePotion(key); msg.push(`${bottleName(key)} came up with it`); }
    const charm = rollFishCharm(this.isle);
    if (charm) { msg.push(`${charm.name} was in the net`); revealCharm(this.scene, charm); }
    this.again(msg);
  }

  private end(msg: string[]): void {
    if (this.runEnds) { SK().left['great-run'] = Math.max(0, this.runEnds - this.t); keep(); this.runEnds = 0; }
    this.phase = 'idle';
    this.gWorld.clear(); this.gHud.clear();
    this.board.hide(); this.strip.hide();
    this.school = null; this.shoals = null; this.hooked = null; this.also = []; this.reel = null; this.catch = null; this.open = null;
    const cb = this.onEnd;
    this.onEnd = null;
    cb?.(msg);
  }

  // ── Drawing ──────────────────────────────────────────────────────────

  /** The middle of what is on the screen, where a catch is held up. */
  private get mid(): Pt { const c = this.scene.cameras.main; return { x: c.scrollX + this.scene.scale.width / 2, y: c.scrollY + this.scene.scale.height / 2 - 52 }; }

  private draw(): void {
    const g = this.gWorld, h = this.gHud, sc = this.school!, sh = this.shoals!, w = this.fishery!, t = this.t, { from, bob, phase } = this, lab = this.board.label;
    g.clear(); h.clear();
    const tint = WATER_TINT[w.kind], W = this.scene.scale.width, H = this.scene.scale.height;
    this.board.tick(t);
    for (const s of sh.list) drawShoal(g, s, t);
    if (this.running) for (let i = 0; i < 9; i++) { const k = (t * 0.9 + i * 0.37) % 1, n = Math.floor(t * 0.9 + i * 0.37), s = sc.shape, x = s.x + ((n * 97 + i * 53) % 100) / 100 * s.w, y = s.y + ((n * 61 + i * 29) % 100) / 100 * s.h; g.lineStyle(2, 0xffffff, 1 - k); g.strokeEllipse(x, y, 10 + k * 40, 5 + k * 18); }
    sc.draw(g, t, tint, tool('line') >= 3);
    if (sc.has('gust')) drawWind(g, sc.shape, t);
    if (sc.bait) drawBait(g, sc.bait.x, sc.bait.y, t - sc.bait.at, { groundbait: 0xc89a5a, sweetbait: 0xff9ac8, nightbait: 0xa890ff, bloodbait: 0xe0303a, goldbait: 0xffd24a }[sc.bait.id], sc.bait.casts);
    if (trapSet(w.id) && this.campaign) this.float(g, 0xe03a2a, trapFill(w.id) > 0, 0.14);
    if (netSet(w.id) && this.campaign) { const p = sc.clampTo(sc.shape.x + sc.shape.w * 0.86, sc.shape.y + sc.shape.h * 0.3); drawNet(g, p.x, p.y, Math.min(40, sc.shape.h * 0.25), t, true); }
    if (this.netted && t - this.netAt < 1.2) { const k = Math.min(1, (t - this.netAt) * 3); drawNet(g, this.netted.x, this.netted.y - (1 - k) * 60, 62 * (0.3 + 0.7 * k), t, false); }
    for (const s of this.splashes) drawSplash(g, s, t);
    this.leaps = this.leaps.filter((l) => t - l.t < 0.8);
    for (const l of this.leaps) { const k = (t - l.t) / 0.8; if (k < 0) continue; const e = k * k * (3 - 2 * k), to = this.feet; g.save(); g.translateCanvas(l.x + (to.x - l.x) * e, l.y + (to.y - l.y) * e - Math.sin(k * Math.PI) * 90); g.rotateCanvas(k * 7); drawFish(g, l.fish, 0, 0, 16, t); g.restore(); }
    this.flyers = this.flyers.filter((f) => t - f.t - f.lag < 0.7);
    drawFlyers(g, this.flyers, this.feet, t);
    this.board.chain(h, sh, t);
    if (this.running) { const k = (this.runEnds - t) / RUN; h.fillStyle(0x0c141c, 0.7); h.fillRoundedRect(W / 2 - 104, 24, 208, 12, 6); h.fillStyle(0xffe08a, 1); h.fillRoundedRect(W / 2 - 102, 26, Math.max(8, 204 * Math.min(1, k)), 8, 4); }

    if (phase === 'aim') {
      const at = this.aim(), sp = sc.has('quiet') ? QUIET : SPOOK, risky = (sc.has('light') && tool('line') < 3 && sc.inLight(at)) || (sc.has('quiet') && sc.shades.some((s) => Math.hypot(s.x - at.x, s.y - at.y) < QUIET));
      g.lineStyle(1.5, 0xffffff, 0.25); g.strokeCircle(from.x, from.y, CAST_REACH);
      const mx = (from.x + at.x) / 2, my = (from.y + at.y) / 2 - 80;
      for (let i = 1; i < 12; i++) { const q = (i + this.t * 4 % 1) / 12, z = 1 - q; g.fillStyle(0xffffff, 0.7); g.fillCircle(z * z * (from.x + 14) + 2 * z * q * mx + q * q * at.x, z * z * (from.y - 36) + 2 * z * q * my + q * q * at.y, 1.8); }
      g.lineStyle(risky ? 3.5 : 2, risky ? 0xff3a2a : 0xff6a5a, risky ? 1 : 0.8); g.strokeEllipse(at.x, at.y, sp * 2, sp * 1.7);
      g.lineStyle(1.5, 0xffffff, 0.45);
      for (let i = 0; i < 14; i++) { const a = i * 0.449 + t * 0.4; g.beginPath(); g.arc(at.x, at.y, NOTICE, a, a + 0.24); g.strokePath(); }
      this.strip.draw(H);
      const held = this.strip.held, helps = this.campaign && !!getFishery(w.id), line = [`Cast ${sinks(w.id) ? '(hold to sink) ' : ''}[E / click]`];
      if (held) { line.push('Bait [B]'); drawSupply(g, held.id, at.x + 20, at.y - 20, 8); }
      if (w.id === 'web-pool') line.push('Throw net [G]');
      if (helps && !trapWhy(w.id)) line.push(trapSet(w.id) ? `Trap ${trapFill(w.id)} [T]` : 'Set trap [T]');
      if (helps && !netWhy(w.id)) line.push(netSet(w.id) ? `Net ${netFill(w.id)} [N]` : 'Set net [N]');
      line.push('Leave [Esc]');
      lab.setVisible(true).setAlpha(0.95).setScale(0.85).setPosition(W / 2 + (BAITS[0].open() ? 110 : 0), H - 40).setText(line.join('      '));
      return;
    }
    this.strip.hide();
    if (phase === 'landed' || phase === 'wager') {
      const c = this.catch!, k = Math.min(1, (t - c.at) / 0.42), to = this.mid, x = bob.x + (to.x - bob.x) * k, y = bob.y + (to.y - bob.y) * k - Math.sin(k * Math.PI) * 50;
      lab.setVisible(false);
      if (phase === 'wager') { drawStake(g, to.x, to.y + 30, (t - this.stake!.at) / 0.85, t - this.stake!.at > 0.85 ? this.stake!.won : null); return; }
      drawCatch(g, c.l, x, y, c.staked && k < 1 ? 1 : k, t);
      return;
    }
    this.line(g, tint);
    if (phase === 'sink') { lab.setVisible(true).setAlpha(1).setScale(0.9).setPosition(W / 2, H * 0.28).setText('Let go at the right depth'); return; }
    if (phase === 'bite') lab.setVisible(true).setAlpha(1).setPosition(W / 2, H * 0.28).setText('STRIKE!  [E / click]').setScale(1.15 + Math.sin(t * 20) * 0.1);
    else if (phase === 'wait') lab.setVisible(true).setAlpha(0.75).setPosition(W / 2, H * 0.28).setScale(1).setText(t - this.dip < 0.5 ? 'A nibble...' : sc.has('gust') && !gusting(t) ? 'Wait for the gust...' : 'Wait for the bite...');
    else if (phase === 'reel') {
      const gx = W - 130, gy = H / 2 - GAUGE_H / 2 + 26;
      drawGauge(h, gx, gy, this.reel!, this.also.map((s) => s.fish), tint, t);
      lab.setVisible(true).setAlpha(1).setPosition(gx + 16, gy - 28).setScale(0.8).setText(reelText(this.reel!, t));
    } else lab.setVisible(false);
  }
  /** A float over something left in the water. */
  private float(g: Phaser.GameObjects.Graphics, c: number, full: boolean, u: number): void { const sc = this.school!, p = sc.clampTo(sc.shape.x + sc.shape.w * u, sc.shape.y + sc.shape.h * 0.34), y = p.y + Math.sin(this.t * 2.2) * 2; g.lineStyle(1.3, 0xffffff, 0.5); g.strokeEllipse(p.x, y + 5, 26 + Math.sin(this.t * 2) * 4, 9); g.fillStyle(0xffffff, 1); g.fillCircle(p.x, y, 8); g.fillStyle(c, 1); g.fillCircle(p.x, y - 2, 7); g.fillStyle(0xffffff, 1); g.fillRect(p.x - 7, y - 3, 14, 2.6); g.lineStyle(2, 0x3a2616, 1); g.lineBetween(p.x, y - 9, p.x, y - 18); if (full) { g.fillStyle(0xffe08a, 1); g.fillTriangle(p.x, y - 18, p.x + 13, y - 14, p.x, y - 10); } }

  private line(g: Phaser.GameObjects.Graphics, tint: number): void {
    const { from, bob, t, phase, reel: r } = this, k = phase === 'cast' ? Math.min(1, (t - this.castAt) / 0.55) : 1, bx = bob.x + (from.x - bob.x) * (1 - k), by = from.y + (bob.y - from.y) * k - Math.sin(k * Math.PI) * 80, hx = from.x + 14, hy = from.y - 36;
    const thrash = r ? Math.min(1, Math.abs(r.fishV)) : 0, tug = phase === 'bite' ? Math.sin(t * 40) * 3 : r ? Math.sin(t * 25) * (2 + thrash * 3) : t - this.dip < 0.22 ? 4 * Math.sin((t - this.dip) / 0.22 * Math.PI) : Math.sin(t * 3) * 1.2, x = bx + (r ? Math.sin(t * 5) * 12 * thrash : 0);
    // Slack while it waits, and taut once something has hold of it.
    const sag = r ? 2 : phase === 'cast' ? 0 : 20; g.lineStyle(r?.has('heat') ? 1.2 + r.heat * 2.4 : 1.2, r?.has('heat') && r.heat > 0.3 ? (r.heat > 0.75 ? 0xffffff : 0xffb03a) : 0xf2f2f2, 0.85); g.beginPath(); g.moveTo(hx, hy); for (let i = 1; i <= 8; i++) { const q = i / 8; g.lineTo(hx + (x - hx) * q, hy + (by + tug - hy) * q + Math.sin(q * Math.PI) * sag); } g.strokePath();
    if (phase !== 'cast') for (let i = 0; i < 3; i++) { const ph = (t * (r ? 1.6 : 0.8) + i / 3) % 1; g.lineStyle(1.5, 0xffffff, (1 - ph) * 0.5); g.strokeEllipse(x, by + 2, 10 + ph * (34 + thrash * 30), 4 + ph * (12 + thrash * 10)); }
    if (r && thrash > 0.25) for (let i = 0; i < 5; i++) { const q = (t * 2.4 + i / 5) % 1; g.fillStyle(i % 2 ? 0xffffff : tint, 1 - q); g.fillCircle(x + Math.cos(i * 2.3 + Math.floor(t * 2.4)) * 24 * q, by - Math.sin(q * Math.PI) * 20 * thrash, 2.4); }
    g.fillStyle(0xffffff, 1); g.fillCircle(x, by + tug - 2, 4.6); g.fillStyle(0xe03a2a, 1); g.fillCircle(x, by + tug + 1, 4.4); g.fillStyle(0xffffff, 0.9); g.fillCircle(x - 1.5, by + tug - 3, 1.4);
    if (phase === 'sink' || (phase === 'wait' && this.depth > 0.03)) drawSounding(g, x, by, this.depth, sinks(this.fishery!.id), this.school!.shades.filter((s) => !s.double && Math.hypot(s.x - bob.x, s.y - bob.y) < NOTICE).map((s) => s.depth), t);
    if (!r?.has('surge')) return;
    const till = r.surgeAt - r.t;
    if (till >= WARN) return;
    // It climbs the line from the water, and arrives.
    const live = till <= 0, q = live ? 1 : 1 - till / WARN; g.lineStyle(live ? 4 : 2.4, live ? 0xffffff : 0xe8b0ff, 1); g.beginPath(); g.moveTo(x, by);
    for (let i = 1; i <= 8; i++) { const z = q * i / 8; g.lineTo(x + (hx - x) * z + (Math.random() - 0.5) * 12, by + (hy - by) * z + (Math.random() - 0.5) * 12); }
    g.strokePath();
    g.fillStyle(0xffffff, 0.8); g.fillCircle(x + (hx - x) * q, by + (hy - by) * q, live ? 9 : 5);
  }
}
