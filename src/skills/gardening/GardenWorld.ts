import type Phaser from 'phaser';
import { Sfx } from '../../audio';
import { FONT_DISPLAY } from '../../ui';
import { drawBees } from '../../hub/GardenArt';
import type { Poi, Pt } from '../../isles/IslesTypes';
import { getPlant } from '../../isles/trades/Goods';
import { queenId } from '../../isles/trades/TradeFights';
import { drawBellows, drawHive, drawToken } from '../../isles/trades/TradeArt';
import type { TradeHost } from '../../isles/trades/TradeWorld';
import {
  bedAt, bellowsWait, BELLOWS_FUEL, canTap, cap, feedBed, fuelBellows, type Growing, handyFeed, harvest, HIVE_MAX, hiveFill, hurry, isFat, isStalk, leavesAt, maxFed, plantSeed,
  pollinate, restBellows, setDown, splashGrow, takeCombs, tap, timeText, whyNot, yieldOf,
} from '../../isles/trades/Works';
import type { Row } from '../../isles/world/Counters';
import { deed } from '../Deeds';
import { can, needText } from '../Ladders';
import { drawMat } from '../MatArt';
import { getMat } from '../Materials';
import { have, listOf, pay, split, tokenName } from '../Pay';
import { keep, SK, today } from '../Skills';
import { drawCarried, drawGrowth, drawGrub, drawGrubQueen, drawLink, drawPlot, drawPot, drawSnapjaw, drawSprinkler, drawVisitor, drawWorldBloom } from './BedArt';
import { bedPage, nameOf } from './BedPage';
import { Flights } from './Flights';
import { CutComb, type GameKit, type GardenGame, PullBloom, Squash, Stoke, WalkingGiant } from './GardenGames';
import { grubQueenId, leafFoe } from './GardenFoes';
import { bedSpot, forgetLayout, gardenOf, isPot, learned, neighbours, potsBeside, potsOpen, tierOfCourt } from './Layout';
import { arrive, endBloom, giantShows, mayCross, mayJoin, type Order, plucked, serve, settle, sprinkled, squashGrub, tendAway, visitorsAt, WORLD_PETALS, worldBloom } from './Nature';
import { drawCrop } from './PlantArt';

/** A garden, out in the open world: beds and pots, the bellows, the hives, whoever has come to buy, and the World Bloom. `TradeWorld` owns one and hands it the frame. */

interface Place { type: 'bed' | 'pot' | 'bellows' | 'hive'; court: string; key: string; at: Pt; g: Phaser.GameObjects.Graphics }
export interface Spot { x: number; y: number; r: number; prio: number; label: () => string; use: () => void; src?: Pt }
const HUD = 29000, AWAY = -9999;
/** One good pump: how much of a plant's growing it saves. */
const PUMP = 0.04;
/** Which day the World Bloom was last spoken of. */
let told = 0;

export class GardenWorld {
  private places: Place[] = [];
  private court: string | null = null;
  private game: GardenGame | null = null;
  private hud: Phaser.GameObjects.Graphics;
  private over: Phaser.GameObjects.Graphics;
  private label: Phaser.GameObjects.Text;
  private card: Phaser.GameObjects.Graphics;
  private words: (Phaser.GameObjects.Text | undefined)[] = [];
  private extra: Phaser.GameObjects.Graphics;
  private fx: Flights;
  private kit: GameKit;
  private more: Phaser.Input.Keyboard.Key | undefined;
  /** Bees following you about, until they lose interest. */
  private swarm: { x: number; y: number; until: number; left: number; run: number } | null = null;
  private last: Pt;
  private settled = 0;
  private hello = 0.6;
  private orders: Order[] = [];
  private bloomHere = false;
  /** Beds that have just been planted or picked give a little jump. */
  private jump = new Map<string, number>();
  /** A giant out of its bed while it is being held down is drawn by the game. */
  private frame: Pt;

  constructor(private h: TradeHost, pois: readonly Poi[]) {
    const { scene } = h;
    forgetLayout();
    for (const p of [...pois.filter((q): q is Extract<Poi, { kind: 'trade' }> => q.kind === 'trade'), ...(potsOpen() ? potsBeside(pois) : [])]) {
      const [type, court, n] = p.id.split(':');
      if (type !== 'bed' && type !== 'pot' && type !== 'bellows' && type !== 'hive') continue;
      if (type === 'pot' && !potsOpen()) continue;
      this.places.push({ type, court, key: type === 'pot' ? `${court}:p${n}` : `${court}:${n ?? 0}`, at: p.at, g: scene.add.graphics().setDepth(type === 'bed' ? p.at.y - 6 : p.at.y) });
      if (type === 'bed') this.court = court;
    }
    const beds = this.places.filter((p) => p.type === 'bed'), xs = beds.map((p) => p.at.x), ys = beds.map((p) => p.at.y), poi = (id: string): Pt | undefined => pois.find((p): p is Extract<Poi, { kind: 'trade' }> => p.kind === 'trade' && p.id === id)?.at;
    const mid = beds.length ? { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 } : { x: AWAY, y: AWAY };
    this.frame = { x: Math.min(...xs, 1e6), y: mid.y };
    this.mid = mid;
    this.bloomAt = poi(`worldbloom:${this.court}`) ?? { x: mid.x, y: Math.max(300, Math.min(...ys, 1e6) - 84) };
    this.guestAt = (i) => poi(`visitor:${this.court}:${i}`) ?? { x: this.frame.x - 96, y: this.frame.y + 4 + i * 74 };
    this.extra = scene.add.graphics().setDepth(mid.y);
    this.bloomG = scene.add.graphics().setDepth(this.bloomAt.y);
    this.card = scene.add.graphics().setDepth(9380);
    this.over = scene.add.graphics().setDepth(9400);
    this.hud = scene.add.graphics().setScrollFactor(0).setDepth(HUD);
    this.label = scene.add.text(0, 0, '', { fontFamily: FONT_DISPLAY, fontSize: '16px', color: '#ffffff', stroke: '#000', strokeThickness: 5, align: 'center' }).setOrigin(0.5).setScrollFactor(0).setDepth(HUD + 1).setVisible(false);
    this.fx = new Flights(scene, () => h.at());
    this.kit = {
      scene, hud: this.hud, over: this.over, fx: this.fx, now: () => this.now,
      tell: (t, dx = 0, y = 122) => { this.label.setVisible(true).setPosition(scene.scale.width / 2 + dx, y).setText(t); },
      shake: (n) => scene.cameras.main.shake(110, n),
    };
    this.more = scene.input.keyboard?.addKey('R', false);
    this.last = { ...h.at() };
  }
  private mid: Pt;
  private bloomAt: Pt;
  private bloomG: Phaser.GameObjects.Graphics;
  private guestAt: (i: number) => Pt;
  private get now(): number { return this.h.scene.time.now / 1000; }
  get busy(): boolean { return !!this.game; }
  private say(m: string[]): void { if (m.length) this.h.say(m); }
  private no(m: string): void { this.say([m]); Sfx.play('ui-denied'); }

  // ── What can be done ─────────────────────────────────────────────────

  spots(): Spot[] {
    const out = this.places.map((p): Spot => {
      const s = { x: p.at.x, y: p.at.y, r: 62, prio: 2 };
      if (p.type === 'bellows') return { ...s, label: () => this.bellowsLabel(p.court), use: () => this.useBellows(p.court) };
      if (p.type === 'hive') return { ...s, label: () => { const n = Math.floor(hiveFill(p.key)); return `Hive: ${n} ${n === 1 ? 'comb' : 'combs'} ready`; }, use: () => this.useHive(p) };
      return { ...s, r: 52, label: () => this.bedLabel(p), use: () => this.useBed(p) };
    });
    if (!this.court) return out;
    for (let i = 0; i < (gardenOf(this.court)?.visitors ?? 1); i++) {
      const at = this.guestAt(i), here = (): Order | undefined => this.orders.find((o) => o.i === i);
      out.push({ x: AWAY, y: AWAY, r: 56, prio: 2, src: { get x() { return here() ? at.x : AWAY; }, get y() { return at.y; } }, label: () => { const o = here(); return o ? `Visitor: ${o.n} ${getMat(o.mat)?.name} for ${o.coins} coins  (you have ${have(`good:${o.mat}:1`)})` : ''; }, use: () => { const o = here(); if (o) this.sell(o, at); } });
    }
    const w = this;
    out.push({ x: AWAY, y: AWAY, r: 84, prio: 1, src: { get x() { return w.bloomHere ? w.bloomAt.x : AWAY; }, get y() { return w.bloomAt.y; } }, label: () => 'Pull the petals off the World Bloom', use: () => this.pull() });
    return out;
  }
  private bellowsLabel(court: string): string {
    if (!learned(can('bellows'), 'bellows')) return `Bellows: needs ${needText('bellows')}`;
    const w = bellowsWait(court);
    return w ? `Bellows: cold for ${timeText(w)}, or burn ${BELLOWS_FUEL} Clinker` : 'Work the bellows';
  }

  /** The next sensible thing to do with a bed: what the prompt says, and what one key does. */
  private next(p: Place): { text: string; page?: true; go(): void } {
    const g = bedAt(p.key), s = SK(), page = { page: true as const, go: () => this.open(p) };
    if (!g) {
      const c = s.carry && getPlant(s.carry.bed.seed);
      if (c) return { text: `Set the ${c.name} down`, go: () => { if (setDown(p.key)) { Sfx.play('vine-grow'); this.thud(p); } } };
      const l = s.lastBed[p.key], q = l && getPlant(l.seed);
      if (q && (s.seeds[q.id] ?? 0) > 0 && !whyNot(p.key, q)) return { text: `Plant ${q.name} again`, go: () => { if (plantSeed(p.key, q.id, l.soil)) this.planted(p.key); } };
      return { text: 'Plant something', ...page };
    }
    const n = nameOf(g);
    if (g.bed.queen) return { text: 'A Grub Queen has the whole harvest: fight her', go: () => this.fightQueen(p) };
    if (g.grub) return { text: `Squash the ${isFat(g) ? 'fat grub' : 'grub'} on the ${n}`, go: () => this.squash(p, g) };
    if (g.bed.walk === 1 && giantShows(g)) return { text: `Hold the ${n} down`, go: () => this.hold(p, g) };
    if (isStalk(g.plant)) return g.left ? { text: `${n}: ${timeText(g.left)} left`, ...page } : { text: `Climb to leaf ${(g.bed.leaf ?? 0) + 1} of ${leavesAt(p.key)}`, go: () => this.climb(p, g) };
    if (!g.left) return { text: `Harvest the ${n}`, go: () => this.pick(p) };
    if (canTap(g)) return { text: `Tap the ${n}`, go: () => { const got = tap(p.key); if (got) { Sfx.play('bubble'); this.fx.send(got, p.at); this.say([`Tapped: ${listOf(got.map(tokenName))}`]); } } };
    const food = can('feed') && g.fed < maxFed(g.bed) && !g.dark ? handyFeed() : null, left = g.plant.kills ? `${g.kills} of ${g.plant.kills} fights won` : g.dark ? 'waiting for shade' : `${timeText(g.left)} left`;
    if (food) return { text: `${n}, ${left}: dig in ${tokenName(food).replace(/^1 /, '')}`, go: () => { if (feedBed(p.key, food)) this.fed(p.key, food); } };
    return { text: `${n}: ${left}`, ...page };
  }
  private bedLabel(p: Place): string { const n = this.next(p); return n.page ? n.text : `${n.text}     [R]  more`; }
  private useBed(p: Place): void { this.next(p).go(); }
  private open(p: Place): void {
    const page = bedPage(p.key, {
      close: () => this.h.ledger.close(), say: (l) => this.say(l), planted: (k) => this.planted(k), fed: (k, t) => this.fed(k, t), moved: (k) => { const at = this.spotOf(k); if (at) this.thud(at); },
    });
    this.h.ledger.open(page.title, page.tabs, gardenOf(p.court)?.rim ?? 0x7ac04a);
  }
  private spotOf(key: string): Place | undefined { return this.places.find((p) => p.key === key && (p.type === 'bed' || p.type === 'pot')); }
  private thud(p: Place): void { this.jump.set(p.key, this.now); this.fx.burst({ x: p.at.x, y: p.at.y }, gardenOf(p.court)?.soil ?? 0x6a4a30, 12, 110, 70); }

  private planted(key: string): void { Sfx.play('vine-grow'); const p = this.spotOf(key); if (p) this.thud(p); this.settled = 0; }
  private fed(key: string, token: string): void {
    Sfx.play(token.startsWith('fish') ? 'splash' : 'bubble');
    const p = this.spotOf(key);
    if (p) { this.thud(p); this.fx.burst({ x: p.at.x, y: p.at.y - 24 }, 0x9aff8a, 10, 60, 90); }
    this.say(deed('fed'));
  }
  private pick(p: Place): void {
    const g = bedAt(p.key), at = g?.giant ? this.middle(p.key, g.giant) : p.at, got = harvest(p.key);
    if (!got) return;
    const big = got.giant || got.grade >= 3;
    Sfx.play(big ? 'jackpot' : 'reward-big');
    for (const k of got.beds) this.jump.set(k, this.now);
    this.fx.burst({ x: at.x, y: at.y - 24 }, got.color, big ? 46 : 18, big ? 320 : 150);
    if (big) this.h.scene.cameras.main.shake(180, 0.005);
    this.fx.send(got.got, { x: at.x, y: at.y - (big ? 60 : 10) }, big ? 90 : 46);
    this.say([got.names.length ? `${got.giant ? 'A giant' : got.grade === 4 ? 'Prismatic' : 'Picked'}: ${listOf(got.names)}` : 'Nothing at all in it.', ...got.lines]);
    this.settled = 0;
  }
  private middle(a: string, b: string): Pt { const p = bedSpot(a)!, q = bedSpot(b) ?? p; return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; }

  // ── Games and fights ─────────────────────────────────────────────────

  private play_(g: GardenGame): void { this.game = g; this.card.clear(); for (const w of this.words) w?.setVisible(false); }
  private squash(p: Place, g: Growing): void {
    const fat = isFat(g);
    this.play_(new Squash(this.kit, p.key, p.at, {
      fat: Math.min(1, fat ? 0.6 + g.grub!.ate : g.grub!.ate * 3), fatOne: fat, full: g.grub!.full, slow: !!gardenOf(p.court)?.snapjaws, tier: tierOfCourt(p.court),
      done: (won) => {
        const r = won ? squashGrub(p.key) : null;
        if (!r) { this.say(['It is still down there.']); return; }
        Sfx.play('reward-big'); this.fx.send(r.got, p.at);
        const now = bedAt(p.key), back = Math.round(r.share * 100);
        this.say([r.extra > 0.01 ? `Squashed: ripe, and ${Math.round(r.extra * 100)}% more in it` : back ? `Squashed: ${back}% of its growing back${now?.left ? '' : ', and it is ripe'}` : 'Squashed, before it got a bite', ...(r.got.length ? [`Out of it: ${listOf(r.got.map(tokenName))}`] : []), ...r.lines]);
      },
    }));
  }
  private hold(p: Place, g: Growing): void {
    const beds = [p.key, g.giant!], at = this.middle(beds[0], beds[1]), size = giantSize(g);
    this.play_(new WalkingGiant(this.kit, beds, at, (gr, x, y, sx, sy) => { gr.save(); gr.translateCanvas(x, y); gr.scaleCanvas(sx, sy); drawCrop(gr, 0, 0, { plant: g.plant, k: g.k, ripe: !g.left, size, bees: g.bees, grade: g.bed.grade, kills: g.kills }, this.now); gr.restore(); }, (held) => {
      for (const k of beds) { const b = SK().beds[k]; if (b && held) b.walk = 2; else if (b) delete b.walk; }
      keep(); this.fx.burst(at, 0xffd88a, 20, 200);
      if (held) Sfx.play('victory');
      this.say([held ? 'Pegged down: it will bear twice as much' : 'It settles down by itself. A giant all the same.']);
    }));
  }
  private fightQueen(p: Place): void {
    if (this.h.party()) { this.no('She will not fight a whole party. Come back on your own.'); return; }
    Sfx.play('roar');
    this.h.fight({ id: grubQueenId(p.court), court: p.court, trade: { what: 'grub', bed: p.key } }, 'harvest', Math.min(4, tierOfCourt(p.court)));
  }
  private climb(p: Place, g: Growing): void {
    if (this.h.party()) { this.no('The stalk only holds one. Come back on your own.'); return; }
    const leaf = (g.bed.leaf ?? 0) + 1, f = leafFoe(tierOfCourt(p.court), leaf);
    Sfx.play('vine-grow');
    this.h.fight({ id: f.id, court: p.court, trade: { what: 'leaf', bed: p.key, leaf } }, f.el, f.d);
  }
  private sell(o: Order, at: Pt): void {
    const l = serve(this.court!, o);
    if (!l) { this.no(`They want ${o.n} ${getMat(o.mat)?.name}, and you have ${have(`good:${o.mat}:1`)}.`); return; }
    Sfx.play('money'); this.fx.send([`coins:${o.coins}`, ...(o.extra ? [o.extra] : [])], at, 60); this.say(l); this.settled = 0;
  }
  private pull(): void {
    const court = this.court!, s = SK(), day = today(), had = s.left.petals ?? 0, left = Math.floor(had / 10) === day ? had % 10 : WORLD_PETALS;
    this.play_(new PullBloom(this.kit, this.bloomAt, left, (i) => {
      const got = plucked(court, i); pay(got); s.left.petals = day * 10 + (WORLD_PETALS - 1 - i); keep();
      this.fx.send(got, { x: this.bloomAt.x, y: this.bloomAt.y - 128 }, 60);
    }, (all) => { if (!all) return; delete s.left.petals; this.bloomHere = false; this.h.scene.cameras.main.shake(260, 0.007); this.say(['The World Bloom is yours. Another will wake tomorrow.', ...endBloom(court)]); }));
  }
  private useBellows(court: string): void {
    if (!learned(can('bellows'), 'bellows')) { this.no(`Needs ${needText('bellows')}.`); return; }
    const beds = this.places.filter((p) => p.type === 'bed' && p.court === court), waiting = beds.some((p) => { const b = bedAt(p.key); return b && b.left && !b.plant.kills; });
    if (!waiting) { this.no('Nothing here is waiting on the heat.'); return; }
    if (bellowsWait(court) && !fuelBellows(court)) { this.no(`The coals are cold. They come back by themselves, or take ${BELLOWS_FUEL} Clinker.`); return; }
    this.play_(new Stoke(this.kit, (good, begun) => {
      if (!begun) return;
      restBellows(court);
      // Both halves of a giant are hurried through either, so it is only done once.
      const seen = new Set<string>();
      let n = 0;
      if (good) for (const p of beds) { if (seen.has(p.key)) continue; const g = bedAt(p.key); if (g?.giant) seen.add(g.giant); if (hurry(p.key, PUMP * good)) { n++; this.fx.burst({ x: p.at.x, y: p.at.y - 10 }, 0xff9a4a, 10, 80, 90); } }
      this.say([good ? `${good} good ${good === 1 ? 'pump' : 'pumps'}: ${n} ${n === 1 ? 'plant is' : 'plants are'} ${Math.round(PUMP * good * 100)}% nearer ripe` : 'Not one of them drew.', ...deed('stoke', good)]);
    }));
  }
  private useHive(p: Place): void {
    const ready = Math.floor(hiveFill(p.key)), lead = learned(can('bees'), 'bees'), visits = gardenOf(p.court)?.swarm ?? 3;
    const rows = (): Row[] => [
      {
        icon: '', draw: (g, x, y, r) => drawMat(g, 'comb', x, y, r), name: 'Cut comb', right: `${ready} of ${HIVE_MAX}`, dim: !ready, verb: ready ? 'CUT' : null,
        detail: ['Hold to cut. Stop when they hum: cutting through a hum is what makes them angry.', '', 'Leave whenever you like and keep what you have.', '', 'Push them too far and the queen comes out. Beat her for double and her Royal Jelly. Lose and she takes half back.'],
        act: () => { this.h.ledger.close(); this.play_(new CutComb(this.kit, p.at, ready, (got, angry) => this.cut(p, got, angry))); return null; },
      },
      {
        icon: '', draw: (g, x, y) => drawBees(g, x - 9, y + 8, this.now), name: 'Lead a swarm out', right: lead ? `${visits} plants` : needText('bees'), dim: !lead, verb: lead ? 'LEAD' : null, detail: ['They follow you for a while. Walk them past plants that are growing, and those bear double.', '', 'Do not run. They lose you.', '', 'It takes a comb to coax them out.'],
        act: () => {
          if (hiveFill(p.key) < 1) { Sfx.play('ui-denied'); return 'There is no comb to coax them with.'; }
          takeCombs(p.key, 1); this.swarm = { x: p.at.x, y: p.at.y - 40, until: this.now + 45, left: visits, run: 0 }; Sfx.play('unlock'); this.h.ledger.close(); return null;
        },
      },
    ];
    this.h.ledger.open('A HIVE', [{ label: 'BEES', rows }], 0xffc43a);
  }
  private cut(p: Place, got: number, angry: boolean): void {
    const combs = (n: number): string[] => { if (n <= 0) return []; const t = [`good:comb:${n}`]; this.fx.send(t, p.at); return [listOf(pay(t)), ...deed('comb', n)]; };
    if (!angry) { if (got) { takeCombs(p.key, got); this.say(combs(got)); } return; }
    takeCombs(p.key, Math.max(1, got));
    if (this.h.party()) { this.say(['They drive you off, and take half of it back.', ...combs(Math.floor(got / 2))]); return; }
    Sfx.play('roar');
    this.h.fight({ id: queenId(p.court), court: p.court, trade: { what: 'hive', hive: p.key, combs: got } }, 'wax', 3);
  }

  // ── Splashes ─────────────────────────────────────────────────────────

  /** Beds a bottle broken here would do something for. */
  splashed(key: string, x: number, y: number, reach: number): string[] {
    const pollen = key.startsWith('pollen');
    return this.places.filter((p) => (p.type === 'bed' || p.type === 'pot') && Math.hypot(p.at.x - x, p.at.y - y) < reach + 26)
      .filter((p) => { const b = bedAt(p.key); return !!b && b.left > 0 && !(pollen && b.bees); }).slice(0, pollen ? 1 : 99).map((p) => p.key);
  }
  splash(key: string, beds: string[]): void {
    if (key.startsWith('pollen')) { for (const b of beds) pollinate(b); this.say(['The bees have found it. It will bear double.']); } else { const n = splashGrow(beds, key.endsWith(':x')); this.say([`${n} ${n === 1 ? 'plant' : 'plants'} shot up`]); }
  }

  // ── Frame ────────────────────────────────────────────────────────────

  /** `act`: a press this frame (key or click); `hold`: the key or the button is down. Only while `busy`. */
  play(dtMs: number, act: boolean, hold: boolean, cancel: boolean): void {
    const g = this.game;
    if (!g || !g.step(Math.min(dtMs, 50) / 1000, { act, hold, cancel })) return;
    if (this.game === g) this.game = null;
    this.hud.clear(); this.over.clear(); this.label.setVisible(false);
  }

  /** What the garden did by itself, about once a second. */
  private settle(dt: number): void {
    if (!this.court || this.game) return;
    if (this.hello > 0) {
      this.hello -= dt;
      if (this.hello > 0) return;
      const at = worldBloom(), first = told !== today();
      if (at) told = today();
      this.say([...arrive(this.court), ...tendAway(this.court), ...(at && (first || at === this.court) ? [at === this.court ? 'The World Bloom has woken up, here.' : `The World Bloom has woken up in ${cap(at)}.`] : [])]);
    }
    if ((this.settled -= dt) > 0) return;
    this.settled = 1;
    const news = settle(this.court);
    for (const n of news) { const at = bedSpot(n.key); if (at) this.fx.burst({ x: at.x, y: at.y - 14 }, n.kind === 'prism' ? 0xffb0ff : n.kind === 'grub' ? 0xd8e07a : 0x9aff9a, 14, 120); }
    if (news.length) { Sfx.play(news.some((n) => n.kind === 'queen') ? 'roar' : news.some((n) => n.kind === 'prism' || n.kind === 'giant' || n.kind === 'cross') ? 'sparkle' : 'ui-toast'); this.say([...new Set(news.map((n) => n.text))].slice(0, 5)); }
    this.orders = visitorsAt(this.court);
    this.bloomHere = worldBloom() === this.court;
  }

  /** Every frame, whatever the player is doing. */
  draw(dtMs: number, view: { x: number; y: number; w: number; h: number }): void {
    const t = this.now, me = this.h.at(), dt = Math.min(dtMs, 100) / 1000, held = this.game?.beds ?? [];
    this.settle(dt);
    let near: Place | null = null, best = 52;
    for (const p of this.places) if (p.type === 'bed' || p.type === 'pot') { const d = Math.hypot(p.at.x - me.x, p.at.y - me.y); if (d < best) { best = d; near = p; } }
    if (this.busy || this.h.ledger.isOpen) near = null;
    const snap = !!this.court && !!gardenOf(this.court)?.snapjaws;
    for (const p of this.places) {
      p.g.clear();
      if (p.at.x < view.x - 200 || p.at.x > view.x + view.w + 200 || p.at.y < view.y - 60 || p.at.y > view.y + view.h + 260) continue;
      const { x, y } = p.at;
      if (p.type === 'bellows') { const g = this.game; drawBellows(p.g, x, y, g instanceof Stoke ? g.fill : 0, bellowsWait(p.court) ? 0 : 0.55 + Math.sin(t * 3) * 0.15, t); continue; }
      if (p.type === 'hive') { drawHive(p.g, x, y, hiveFill(p.key) / HIVE_MAX, t, !this.busy && Math.hypot(x - me.x, y - me.y) < 52); continue; }
      if (p === near) this.links(p, t);
      this.bed(p, p === near, held.includes(p.key), t);
      if (snap) drawSnapjaw(p.g, x + 46, y + 10, t, !!bedAt(p.key)?.grub);
    }
    this.extra.clear(); this.bloomG.clear();
    if (this.court) {
      for (const o of this.orders) { const at = this.guestAt(o.i); drawVisitor(this.extra, at.x, at.y, o.who, t, o.mat); }
      if (sprinkled(this.court)) drawSprinkler(this.extra, this.mid.x, this.mid.y + 4, t);
      if (this.bloomHere) { const g = this.game, had = SK().left.petals ?? 0; drawWorldBloom(this.bloomG, this.bloomAt.x, this.bloomAt.y, g instanceof PullBloom ? g.left : Math.floor(had / 10) === today() ? had % 10 : WORLD_PETALS, t, !this.busy && Math.hypot(this.bloomAt.x - me.x, this.bloomAt.y - me.y) < 84); }
    }
    this.write(near, view);
    this.lead(dt, me, t);
    const c = SK().carry;
    if (c) drawCarried(this.over, me.x, me.y - 62 + Math.sin(t * 3) * 1.5, c.bed.seed, c.bed.at / 1000, t);
    this.fx.draw(dt);
    if (near && this.more && this.pressed(this.more) && !this.h.occupied?.()) this.open(near);
    this.last = { ...me };
  }
  private wasDown = false;
  private pressed(k: Phaser.Input.Keyboard.Key): boolean { const d = k.isDown, hit = d && !this.wasDown; this.wasDown = d; return hit; }

  private bed(p: Place, near: boolean, hidden: boolean, t: number): void {
    const { x, y } = p.at, g = bedAt(p.key), soil = g?.bed.soil ?? 0;
    if (p.type === 'pot') drawPot(p.g, x, y, near, soil); else drawPlot(p.g, x, y, p.court, near, t, soil);
    if (!g) return;
    const j = (t - (this.jump.get(p.key) ?? -9)) / 0.35, hop = j < 1 ? 1 + Math.sin(j * Math.PI) * 0.18 : 1, big = giantShows(g);
    if (p.type === 'bed') drawGrowth(p.g, x, y, g.k, g.plant.color, !g.left, t);
    const show = { plant: g.plant, k: g.k, ripe: !g.left, kills: g.kills, bees: g.bees, odd: g.bed.odd !== undefined, grade: g.bed.grade, dark: g.dark, leaves: isStalk(g.plant) ? leavesAt(p.key) : undefined, climbed: g.bed.leaf };
    if (g.bed.queen) { drawGrubQueen(p.g, x, y, t); return; }
    if (big) {
      // One plant for two beds, drawn by whichever is in front.
      const o = bedSpot(g.giant!);
      if (hidden || !o || o.y > y || (o.y === y && g.giant! > p.key)) return;
      const walk = g.bed.walk === 1 ? Math.abs(Math.sin(t * 3)) * 7 : 0;
      drawCrop(p.g, (x + o.x) / 2, (y + o.y) / 2 + 4 - walk, { ...show, size: giantSize(g) }, t);
      return;
    }
    drawCrop(p.g, x, y - (p.type === 'pot' ? 2 : 0), { ...show, size: (p.type === 'pot' ? 0.72 : 1) * hop }, t);
    if (g.bed.tapped && g.left) { p.g.fillStyle(0x3a2414, 1); p.g.fillRect(x + 6, y - 20, 10, 3); p.g.fillStyle(0x9aa0a8, 1); p.g.fillRect(x + 9, y - 15, 11, 10); }
    if (g.grub && !hidden) { const a = t * 0.5, fat = Math.min(1, isFat(g) ? 0.6 + g.grub.ate : g.grub.ate * 3); drawGrub(p.g, x + Math.cos(a) * 27, y + 9 + Math.sin(a) * 5, 9, fat, t, { face: Math.sin(a) > 0 ? -1 : 1 }); }
  }
  /** What the bed you are at has to do with the ones around it. */
  private links(p: Place, t: number): void {
    const me = bedAt(p.key), by = neighbours(p.key).map((k) => ({ at: bedSpot(k)!, g: bedAt(k) })).filter((n): n is { at: Pt; g: Growing } => !!n.g && !n.g.giant);
    if (isPot(p.key) || me?.giant) return;
    if (!me) { for (const a of by) if (by.some((b) => b !== a && mayCross(a.g.plant, b.g.plant))) drawLink(p.g, a.at, p.at, 0xff8ad0, t); return; }
    for (const n of by) {
      if (mayJoin(me.plant, n.g.plant)) drawLink(p.g, p.at, n.at, 0xffd24a, t);
      else if (mayCross(me.plant, n.g.plant)) drawLink(p.g, p.at, n.at, 0xff8ad0, t);
      else if (me.plant.kind === 'shade' && n.g.plant.tall) drawLink(p.g, n.at, p.at, 0x8ab0ff, t);
    }
  }
  /** The card over the bed you are standing at: what it is, how long it has to go, and what will come of it. */
  private write(p: Place | null, view: { x: number; y: number; w: number; h: number }): void {
    const g = p && bedAt(p.key), c = this.card;
    c.clear();
    for (const w of this.words) w?.setVisible(false);
    if (!p || !g) return;
    const m = yieldOf(p.key) * (g.giant ? 2 : 1), other = g.giant ? bedSpot(g.giant) : undefined, bears = g.bed.odd === -1 || g.bed.queen ? [] : g.bed.got.slice(0, 4);
    const notes = [g.bees ? 'bees' : '', g.bed.soil ? ['', 'compost', 'rich', 'black soil'][g.bed.soil] : '', g.fed ? `fed ${g.fed}/${maxFed(g.bed)}` : '', g.bed.odd !== undefined ? 'strange' : '', g.bed.grade === 4 ? 'prismatic' : g.bed.grade === 3 ? 'golden' : '', g.bed.walk === 2 ? 'pegged' : '', g.dark ? 'no shade' : '', g.grub ? (isFat(g) ? 'fat grub' : 'grub') : ''].filter(Boolean);
    const rows = [nameOf(g), g.left ? (g.plant.kills ? `${g.kills} of ${g.plant.kills} fights` : timeText(g.left)) : isStalk(g.plant) ? 'Ready to climb' : 'Ripe', notes.join(', ')];
    const put = (i: number, s: string, x: number, y: number, size: number, col: string, ox = 0): Phaser.GameObjects.Text => { const w = (this.words[i] ??= this.h.scene.add.text(0, 0, '', { fontFamily: FONT_DISPLAY, fontSize: '14px', color: '#ffffff' }).setDepth(9381)); return w.setVisible(true).setFontSize(size).setColor(col).setOrigin(ox, 0.5).setPosition(x, y).setText(s); };
    const w = Math.max(132, 24 + Math.max(...rows.map((r, i) => r.length * (i ? 7 : 9.2))), 24 + bears.length * 42), h = 48 + (rows[2] ? 16 : 0) + (bears.length ? 32 : 0);
    const right = !(other && other.x > p.at.x + 20) && p.at.x + 66 + w < view.x + view.w - 8, x = right ? p.at.x + 66 : p.at.x - 66 - w, y = Math.max(view.y + 70, p.at.y - 40 - h / 2);
    c.fillStyle(0x140e0c, 0.84); c.fillRoundedRect(x, y, w, h, 10); c.fillStyle(g.plant.color, 1); c.fillRoundedRect(right ? x : x + w - 5, y, 5, h, 2);
    put(0, rows[0], x + 13, y + 15, 15, '#fff4dc'); put(1, rows[1], x + 13, y + 34, 13, g.left ? '#c8bca8' : '#ffe98a'); if (rows[2]) put(2, rows[2], x + 13, y + 50, 12, '#9ad8ff');
    bears.forEach((tok, i) => { const [k, a, b] = split(tok), base = k === 'good' || k === 'keep' ? b * m : k === 'coins' || k === 'shards' ? Number(a) * Math.min(6, m) : 0, tx = x + 24 + i * 42, ty = y + h - 17; drawToken(c, tok, tx, ty, 10); if (base) put(3 + i, `${Math.round(base)}`, tx + 11, ty + 4, 13, '#ffffff'); });
  }

  /** The swarm at your shoulder. */
  private lead(dt: number, me: Pt, t: number): void {
    const s = this.swarm;
    if (!this.game) this.over.clear();
    if (!s) return;
    const v = Math.hypot(me.x - this.last.x, me.y - this.last.y) / Math.max(0.001, dt);
    s.run = Math.max(0, s.run + (v > 260 ? dt : -dt * 2));
    const k = Math.min(1, dt * 3); s.x += (me.x - s.x) * k; s.y += (me.y - 58 - s.y) * k;
    if (s.run > 0.6 || t > s.until || s.left <= 0) { this.swarm = null; if (s.left > 0) this.say([s.run > 0.6 ? 'You ran, and the bees lost you.' : 'The bees go home.']); return; }
    for (const p of this.places) {
      if ((p.type !== 'bed' && p.type !== 'pot') || s.left <= 0 || Math.hypot(p.at.x - me.x, p.at.y - me.y) > 56 || !pollinate(p.key)) continue;
      s.left--; Sfx.play('unlock'); this.fx.burst({ x: p.at.x, y: p.at.y - 24 }, 0xffd86a);
      this.say([`The bees have been at the ${getPlant(SK().beds[p.key].seed)?.name}: it bears double`, ...deed('bees')]);
    }
    for (let i = 0; i < 5; i++) drawBees(this.over, s.x + Math.sin(t * 2 + i * 1.9) * 16, s.y + Math.cos(t * 1.6 + i * 2.6) * 10, t + i * 1.3);
  }
}
/** As big as it can be and still fit on the screen. */
const giantSize = (g: Growing): number => Math.min(2.5, 210 / g.plant.look.h);
