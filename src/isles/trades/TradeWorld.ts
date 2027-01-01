import Phaser from 'phaser';
import { Sfx } from '../../audio';
import { drawFish } from '../art/FishArt';
import { allFish, courtOfArea, isleOf } from '../IslesRegistry';
import * as Save from '../IslesSave';
import type { AreaDef, FishDef, IslesFightPayload, Poi, Pt } from '../IslesTypes';
import type { LedgerPanel, Row, Tab } from '../world/Counters';
import { FONT_DISPLAY } from '../../ui';
import { drawBees } from '../../hub/GardenArt';
import { CRAFTS, GOALS, GOODS, getPlant, PLANTS, SEED_STOCK, TOOLS } from './Goods';
import { drawBellows, drawBoard, drawCrop, drawDigMouth, drawGood, drawHive, drawMite, drawPlot, drawSeed, drawToken } from './TradeArt';
import { fishBossId } from './FishBoss';
import { queenId } from './TradeFights';
import { DIG_SITES } from './DigSites';
import {
  bedAt, bellowsWait, BELLOWS_FUEL, clearMites, costText, craft, craftDone, craftNeeds, deed, deedCount, enough, feedFish, fishFood, fuelBellows, goalDone, harvest, hasMites, HIVE_MAX,
  hiveFill, hurry, listOf, MAX_FED, pay, plantSeed, pollinate, restBellows, splashGrow, T, takeCombs, timeText, tokenName,
} from './Works';

/**
 * A court's trade, out in the open world: beds to plant, bellows to work, hives to rob, a mine to go down and the board
 * that pays for all of it. `IsleWorldScene` owns one and gives it the frame; places come from `Places.ts`.
 */

export interface TradeHost {
  scene: Phaser.Scene;
  def: AreaDef;
  at(): Pt;
  ledger: LedgerPanel;
  say(msg: string[]): void;
  /** In a party, or in somebody else's world: no fights of your own and no mine. */
  party(): boolean;
  fight(p: Pick<IslesFightPayload, 'id' | 'court' | 'trade'>, element: string, difficulty: number, boss?: string): void;
  leave(key: string, data: object): void;
}

type Place = Extract<Poi, { kind: 'trade' }> & { type: string; court: string; key: string; g: Phaser.GameObjects.Graphics };
interface Spot { x: number; y: number; r: number; prio: number; label: () => string; use: () => void }

type Game =
  | { kind: 'stoke'; court: string; left: number; good: number; fill: number; holding: boolean; mark: number; band: number; flash: number; hit: boolean }
  | { kind: 'mites'; key: string; at: Pt; mites: { x: number; y: number; a: number; turn: number }[]; got: number; until: number; pops: { x: number; y: number; t: number }[] }
  | { kind: 'hive'; key: string; at: Pt; ready: number; got: number; cut: number; anger: number; hum: number; next: number; t: number };

const HUD = 29000;
/** One good pump, one squashed mite: how much of a plant's growing it saves. */
const PUMP = 0.04, MITE = 0.015, MITES = 6;
/** A hive's hum: how long the warning is, and how long it lasts. */
const HUM_WARN = 0.55, HUM = 1.0;

export class TradeWorld {
  private places: Place[] = [];
  private game: Game | null = null;
  private hud: Phaser.GameObjects.Graphics;
  private over: Phaser.GameObjects.Graphics;
  private label: Phaser.GameObjects.Text;
  /** Bees following you about, until they lose interest. */
  private swarm: { x: number; y: number; until: number; left: number; run: number } | null = null;
  private last: Pt;
  private squeeze = 0;

  constructor(private h: TradeHost) {
    const { scene, def } = h;
    for (const p of def.pois) {
      if (p.kind !== 'trade') continue;
      const [type, court, n] = p.id.split(':');
      this.places.push({ ...p, type, court, key: `${court}:${n ?? 0}`, g: scene.add.graphics().setDepth(type === 'bed' ? p.at.y - 6 : p.at.y) });
    }
    this.over = scene.add.graphics().setDepth(9400);
    this.hud = scene.add.graphics().setScrollFactor(0).setDepth(HUD);
    this.label = scene.add.text(0, 0, '', { fontFamily: FONT_DISPLAY, fontSize: '16px', color: '#ffffff', stroke: '#000', strokeThickness: 5, align: 'center' }).setOrigin(0.5).setScrollFactor(0).setDepth(HUD + 1).setVisible(false);
    this.last = { ...h.at() };
  }

  get busy(): boolean { return !!this.game; }
  private get now(): number { return this.h.scene.time.now / 1000; }

  // ── What can be done ─────────────────────────────────────────────────

  spots(): Spot[] {
    return this.places.map((p) => {
      const s = { x: p.at.x, y: p.at.y, r: 62, prio: 2 };
      switch (p.type) {
        case 'bed': return { ...s, r: 52, label: () => this.bedLabel(p.key), use: () => this.useBed(p) };
        case 'bellows': return { ...s, label: () => { const w = bellowsWait(p.court); return w ? `Bellows: cold for ${timeText(w)}, or burn ${BELLOWS_FUEL} Clinker` : 'Work the bellows'; }, use: () => this.useBellows(p.court) };
        case 'hive': return { ...s, label: () => { const n = Math.floor(hiveFill(p.key)); return `Hive: ${n} ${n === 1 ? 'comb' : 'combs'} ready`; }, use: () => this.useHive(p) };
        case 'dig': return { ...s, r: 74, label: () => (T().dig?.site === p.court ? 'Go back down' : `Go down into ${DIG_SITES[p.court].name}`), use: () => this.useDig(p.court) };
        default: return { ...s, label: () => 'Notice board', use: () => this.openBoard(p.court) };
      }
    });
  }

  private bedLabel(key: string): string {
    const b = bedAt(key);
    if (!b) return 'Plant something';
    if (!b.left) return `Harvest the ${b.plant.name}`;
    if (hasMites(key)) return `${b.plant.name}: get the cinder mites off it`;
    return b.plant.kills ? `${b.plant.name}: ${b.kills} of ${b.plant.kills} fights won` : `${b.plant.name}: ${timeText(b.left)} left`;
  }

  private useBed(p: Place): void {
    const b = bedAt(p.key), { scene } = this.h;
    if (b && !b.left) {
      const got = harvest(p.key);
      if (got) { Sfx.play('reward-big'); this.burst(p.at, b.plant.color); this.h.say(got); }
      return;
    }
    if (b && hasMites(p.key)) {
      this.game = {
        kind: 'mites', key: p.key, at: p.at, got: 0, until: this.now + 9, pops: [],
        mites: Array.from({ length: MITES }, (_, i) => ({ x: p.at.x + Math.cos(i) * 24, y: p.at.y + Math.sin(i) * 12, a: i, turn: 0 })),
      };
      scene.input.activePointer.updateWorldPoint(scene.cameras.main);
      return;
    }
    if (!b) {
      const rows = (): Row[] => {
        const mine = PLANTS.filter((s) => (T().seeds[s.id] ?? 0) > 0);
        if (!mine.length) return [{ icon: '', name: 'You have no seeds', right: '', detail: ['The notice board sells them.', '', 'Mites drop them, and there are some underground.'], verb: null, dim: true }];
        return mine.map((s) => ({
          icon: '', draw: (g, x, y, r) => drawSeed(g, s, x, y, r), name: s.name, right: `×${T().seeds[s.id]}`,
          detail: [s.text, '', s.kills ? `Grows with ${s.kills} fights won.` : `Ripe in ${timeText(s.ms * (s.home === p.court ? 0.8 : 1))}.`, ...(s.home === p.court ? ['It likes this soil: a fifth faster here.'] : []), ...(s.twice ? ['Bears twice.'] : [])],
          verb: 'PLANT', act: () => { if (!plantSeed(p.key, s.id)) return null; Sfx.play('vine-grow'); this.burst(p.at, 0x8a6a4a); this.h.ledger.close(); return null; },
        }));
      };
      this.h.ledger.open('AN EMPTY BED', [{ label: 'SEEDS', rows }], 0x7ac04a);
      return;
    }
    // Growing: there is always something that would help it along.
    const rows = (): Row[] => {
      const g = bedAt(p.key);
      if (!g) return [];
      const full = g.fed >= MAX_FED, mine = allFish().filter((f) => Save.count(f.id) > 0);
      const head: Row = {
        icon: '', draw: (gg, x, y, r) => drawSeed(gg, g.plant, x, y, r), name: g.plant.name, right: g.plant.kills ? `${g.kills}/${g.plant.kills}` : g.left ? timeText(g.left) : 'RIPE', verb: null,
        detail: [g.plant.text, '', g.bees ? 'Bees have been: it bears double.' : 'Bees make it bear double.', `Fish dug in: ${g.fed} of ${MAX_FED}.`, ...(g.plant.kills ? [] : ['', 'Bellows, mites and a Splash Growth hurry it too.'])],
      };
      return [head, ...mine.map((f): Row => ({
        icon: '', draw: (gg, x, y, r) => drawFish(gg, f, x, y, r), name: `${f.name}  ×${Save.count(f.id)}`, right: g.plant.kills ? '+1 fight' : `−${Math.round(fishFood(f.id) * 100)}%`, dim: full,
        detail: [full ? 'It has had all the fish it can take.' : g.plant.kills ? 'Counts as one fight won.' : `Takes ${Math.round(fishFood(f.id) * 100)}% off its growing time.`], verb: full || !g.left ? null : 'DIG IN',
        act: () => { if (!feedFish(p.key, f.id)) return null; Sfx.play('splash'); this.say(deed('feed')); return `${f.name} dug in.`; },
      }))];
    };
    this.h.ledger.open('A GROWING BED', [{ label: 'FEED IT', rows }], 0x7ac04a);
  }

  private useBellows(court: string): void {
    const beds = this.places.filter((p) => p.type === 'bed' && p.court === court).map((p) => bedAt(p.key));
    if (!beds.some((b) => b && b.left && !b.plant.kills)) { this.h.say(['Nothing here is waiting on the heat.']); Sfx.play('ui-denied'); return; }
    if (bellowsWait(court) && !fuelBellows(court)) { this.h.say([`The coals are cold. They come back by themselves, or take ${BELLOWS_FUEL} Clinker.`]); Sfx.play('ui-denied'); return; }
    this.game = { kind: 'stoke', court, left: 5, good: 0, fill: 0, holding: false, mark: 0.72, band: 0.1, flash: 0, hit: false };
  }

  private useHive(p: Place): void {
    const ready = Math.floor(hiveFill(p.key));
    const rows = (): Row[] => [
      {
        icon: '', draw: (g, x, y, r) => drawGood(g, GOODS.find((o) => o.id === 'comb')!, x, y, r * 0.8), name: 'Cut comb', right: `${ready} of ${HIVE_MAX}`, dim: !ready, verb: ready ? 'CUT' : null,
        detail: ['Hold to cut. Stop when they hum: cutting through a hum is what makes them angry.', '', 'Leave whenever you like and keep what you have.', '', 'Push them too far and the queen comes out. Beat her for double and her Royal Jelly. Lose and she takes half back.'],
        act: () => { this.game = { kind: 'hive', key: p.key, at: p.at, ready, got: 0, cut: 0, anger: 0, hum: 0, next: 1.6, t: 0 }; this.h.ledger.close(); return null; },
      },
      {
        icon: '', draw: (g, x, y) => drawBees(g, x - 9, y + 8, this.now), name: 'Lead a swarm out', right: '', verb: 'LEAD', detail: ['They follow you for a while. Walk them past plants that are growing, and those bear double.', '', 'Do not run. They lose you.', '', 'It takes a comb to coax them out.'],
        act: () => {
          if (hiveFill(p.key) < 1) { Sfx.play('ui-denied'); return 'There is no comb to coax them with.'; }
          takeCombs(p.key, 1); this.swarm = { x: p.at.x, y: p.at.y - 40, until: this.now + 45, left: 3, run: 0 }; Sfx.play('unlock'); this.h.ledger.close(); return null;
        },
      },
    ];
    this.h.ledger.open('A HIVE', [{ label: 'BEES', rows }], 0xffc43a);
  }

  private useDig(site: string): void {
    if (this.h.party()) { this.h.say(['The mine only takes one at a time. Go down when you are on your own.']); Sfx.play('ui-denied'); return; }
    const d = DIG_SITES[site], run = T().dig, go = (floor: number): void => { Sfx.play('gear-turn'); this.h.leave('DigScene', { site, floor }); };
    if (run) { go(0); return; }
    const deep = deedCount(`guard:${site}:3`) > 0;
    const row = (floor: number, name: string, text: string[]): Row => ({ icon: '', draw: (g, x, y, r) => drawToken(g, floor > 1 ? 'good:heartcoal' : 'good:clinker', x, y, r), name, right: '', detail: text, verb: 'GO DOWN', act: () => { this.h.ledger.close(); go(floor); return null; } });
    this.h.ledger.open(d.name.toUpperCase(), [{
      label: 'THE WAY DOWN', rows: () => [
        row(1, 'From the top', [...d.how, '', 'Every floor hides a ladder. Dust drifts towards it.', '', 'Take the lift up whenever you like and keep it all. Lose your last heart and you keep half.']),
        ...(deep ? [row(4, 'From floor 4', ['The guardian of floor 3 is beaten, so the lift runs further.', '', 'Better ore, and worse company.'])] : []),
      ],
    }], d.color);
  }

  // ── The board ────────────────────────────────────────────────────────

  private news(court: string): boolean {
    return GOALS.some((g) => g.court === court && !goalDone(g) && deedCount(g.what) > 0 && deedCount(g.what) >= g.count * 0.6) || CRAFTS.some((c) => c.court === court && !craftDone(c) && craftNeeds(c).every(enough));
  }

  private openBoard(court: string): void {
    const good = '#9dffb0', bad = '#ff9a8a';
    const goals = (): Row[] => GOALS.filter((g) => g.court === court).map((g) => {
      const done = goalDone(g), n = Math.min(g.count, deedCount(g.what));
      return { icon: '', draw: (gg, x, y, r) => drawToken(gg, g.gives[0], x, y, r), name: g.text, right: done ? 'DONE' : `${n}/${g.count}`, rightColor: done ? good : undefined, dim: done, verb: null, detail: [done ? 'Paid:' : 'Pays:', ...g.gives.map((t) => `  ${tokenName(t)}`), ...(done ? [] : ['', 'Paid the moment it is done, wherever you are.'])] };
    });
    const makes = (): Row[] => CRAFTS.filter((c) => c.court === court).map((c) => {
      const needs = craftNeeds(c), done = craftDone(c), can = !done && needs.every(enough), tool = c.makes.startsWith('tool:') ? TOOLS.find((x) => `tool:${x.id}` === c.makes) : undefined, level = tool ? T().tools[tool.id] ?? 0 : 0;
      return {
        icon: '', draw: (g, x, y, r) => drawToken(g, c.makes, x, y, r), name: `${tokenName(c.makes)}${tool && !done ? ` ${level + 1}` : ''}`, right: done ? 'OWNED' : can ? 'READY' : '', rightColor: done || can ? good : bad, dim: done,
        detail: [...(tool ? [tool.text, `Level ${level} of ${tool.max}.`, ''] : []), ...(c.makes.startsWith('rod:') ? ['Its line lives through lava.', ''] : []), ...(done ? [] : ['Takes:', ...needs.map((t) => `  ${costText(t)}`)])],
        verb: can ? 'MAKE' : null, act: () => { const got = craft(c); if (!got) return null; Sfx.play('craft-complete'); return `Made: ${got}.`; },
      };
    });
    const seeds = (): Row[] => (SEED_STOCK[court] ?? []).map((id) => {
      const s = getPlant(id)!;
      return {
        icon: '', draw: (g, x, y, r) => drawSeed(g, s, x, y, r), name: `${s.name} Seed`, right: `${s.price} 🪙`, rightColor: Save.S().coins >= s.price ? good : bad,
        detail: [s.text, '', s.kills ? `Grows with ${s.kills} fights won.` : `Ripe in ${timeText(s.ms * (s.home === court ? 0.8 : 1))} here.`, `You have ${T().seeds[id] ?? 0}.`], verb: 'BUY',
        act: () => { if (!Save.spendCoins(s.price)) { Sfx.play('ui-denied'); return 'Not enough coins.'; } pay([`seed:${id}:1`]); Sfx.play('ui-purchase'); return `Bought a ${s.name} Seed.`; },
      };
    });
    const sells = (): Row[] => {
      const mine = GOODS.filter((d) => (T().goods[d.id] ?? 0) > 0);
      if (!mine.length) return [{ icon: '', name: 'Nothing to sell', right: '', detail: ['Ore comes out of the mines, and comb out of the hives.'], verb: null, dim: true }];
      return mine.map((d) => ({
        icon: '', draw: (g, x, y, r) => drawGood(g, d, x, y, r * 0.9), name: `${d.name}  ×${T().goods[d.id]}`, right: `+${d.sell} 🪙`, rightColor: good, detail: [d.text], verb: 'SELL ONE',
        act: () => { if ((T().goods[d.id] ?? 0) < 1) return null; T().goods[d.id]--; const got = pay([`coins:${d.sell}`]); Sfx.play('money'); return `Sold for ${got[0]}.`; },
      }));
    };
    const tabs: Tab[] = [{ label: 'WANTED', rows: goals }, { label: 'MAKE', rows: makes }, ...(SEED_STOCK[court] ? [{ label: 'SEEDS', rows: seeds }] : []), { label: 'SELL', rows: sells }];
    this.h.ledger.open(`${this.h.def.name.toUpperCase()}: NOTICE BOARD`, tabs, courtOfArea(this.h.def.id)?.color ?? 0xff9d5c);
  }

  // ── Fish that fight ──────────────────────────────────────────────────

  /** What the world hands to `Fishing`, or undefined where nothing may jump out. */
  fishFight(): ((f: FishDef, size: number, water: string) => void) | undefined {
    if (this.h.party()) return undefined;
    return (f, size, water) => {
      const id = fishBossId(f.id, water);
      this.h.fight({ id, trade: { what: 'fish', fish: f.id, size, isle: isleOf(this.h.def.id) ?? 'fire', water } }, water.includes('lava') ? 'magma' : 'water', 1 + Math.min(2, Math.floor(f.fight / 2)), id);
    };
  }

  // ── Splashes ─────────────────────────────────────────────────────────

  /** Beds a bottle broken here would do something for. */
  splashed(key: string, x: number, y: number, reach: number): string[] {
    const pollen = key.startsWith('pollen');
    return this.places.filter((p) => p.type === 'bed' && Math.hypot(p.at.x - x, p.at.y - y) < reach + 26)
      .filter((p) => { const b = bedAt(p.key); return !!b && b.left > 0 && !(pollen && b.bees); }).slice(0, pollen ? 1 : 99).map((p) => p.key);
  }
  splash(key: string, beds: string[]): void {
    if (key.startsWith('pollen')) { for (const b of beds) pollinate(b); this.h.say(['The bees have found it. It will bear double.']); } else { const n = splashGrow(beds, key.endsWith(':x')); this.h.say([`${n} ${n === 1 ? 'plant' : 'plants'} shot up`]); }
  }

  // ── Frame ────────────────────────────────────────────────────────────

  private say(m: string[]): void { if (m.length) this.h.say(m); }
  private burst(p: Pt, color: number): void {
    const { scene } = this.h, g = scene.add.graphics().setDepth(9450), k = { v: 0 };
    scene.tweens.add({ targets: k, v: 1, duration: 620, ease: 'Cubic.easeOut', onUpdate: () => { g.clear(); for (let i = 0; i < 16; i++) { const a = i * 0.393 + (i % 3), d = 14 + (i % 4) * 13; g.fillStyle(i % 3 ? color : 0xffffff, 1 - k.v); g.fillCircle(p.x + Math.cos(a) * d * k.v * 1.4, p.y - 18 + Math.sin(a) * d * k.v - Math.sin(k.v * 3.14) * 24, 4 * (1 - k.v) + 1); } }, onComplete: () => g.destroy() });
  }

  /** `act`: a press this frame (key or click); `hold`: the key or the button is down. Only while `busy`. */
  play(dtMs: number, act: boolean, hold: boolean, cancel: boolean, click: boolean): void {
    const g = this.game, dt = Math.min(dtMs, 50) / 1000;
    if (!g) return;
    if (g.kind === 'stoke') this.stoke(g, dt, hold, cancel); else if (g.kind === 'mites') this.squash(g, dt, click, cancel); else this.cutComb(g, dt, hold, cancel);
    if (!this.game) { this.hud.clear(); this.over.clear(); this.label.setVisible(false); }
    void act;
  }

  private stoke(g: Extract<Game, { kind: 'stoke' }>, dt: number, hold: boolean, cancel: boolean): void {
    const speed = 0.62 + (5 - g.left) * 0.13;
    g.flash = Math.max(0, g.flash - dt * 2.2);
    const drop = (hit: boolean): void => {
      g.hit = hit; g.flash = 1; g.holding = false; g.left--;
      if (hit) { g.good++; Sfx.play('flame-burst'); } else Sfx.play('smoke');
      g.mark = 0.42 + Math.random() * 0.46; g.band = 0.1 - (5 - g.left) * 0.008;
    };
    if (hold && g.left > 0 && (g.holding || g.fill <= 0.02)) {
      g.holding = true; g.fill += speed * dt;
      if (g.fill >= 1) { g.fill = 1; drop(false); }
    } else {
      if (g.holding) drop(Math.abs(g.fill - g.mark) <= g.band);
      g.fill = Math.max(0, g.fill - dt * 3.4);
    }
    this.squeeze = g.fill;
    if ((g.left <= 0 && g.flash <= 0) || cancel) {
      this.squeeze = 0; this.game = null;
      if (g.left === 5) return;
      restBellows(g.court);
      let n = 0;
      if (g.good) for (const p of this.places) if (p.type === 'bed' && p.court === g.court && hurry(p.key, PUMP * g.good)) n++;
      this.h.say([g.good ? `${g.good} good ${g.good === 1 ? 'pump' : 'pumps'}: ${n} ${n === 1 ? 'plant is' : 'plants are'} ${Math.round(PUMP * g.good * 100)}% nearer ripe` : 'Not one of them drew.', ...deed('stoke', g.good)]);
      return;
    }
    // A gauge with the bellows over it.
    const h = this.hud, W = this.h.scene.scale.width, H = this.h.scene.scale.height, x = W / 2 - 190, y = H - 150, w = 380;
    h.clear();
    h.fillStyle(0x000000, 0.6); h.fillRoundedRect(x - 26, y - 128, w + 52, 220, 16); h.lineStyle(2, 0xff9a4a, 0.8); h.strokeRoundedRect(x - 26, y - 128, w + 52, 220, 16);
    h.save(); h.translateCanvas(W / 2, y - 20); h.scaleCanvas(1.5, 1.5); drawBellows(h, 0, 0, g.fill, g.hit ? g.flash : 0, this.now); h.restore();
    h.fillStyle(0x1a100c, 1); h.fillRoundedRect(x, y + 20, w, 24, 8);
    h.fillStyle(0x6aff9a, 0.75); h.fillRect(x + (g.mark - g.band) * w, y + 20, g.band * 2 * w, 24); h.fillStyle(0xffffff, 0.8); h.fillRect(x + g.mark * w - 1, y + 20, 2, 24);
    h.fillStyle(g.fill > g.mark + g.band ? 0xff4a3a : 0xffb04a, 0.8); h.fillRoundedRect(x, y + 26, Math.max(4, g.fill * w), 12, 5); h.fillStyle(0xffffff, 1); h.fillRect(x + g.fill * w - 2, y + 15, 4, 34);
    if (g.flash > 0) { h.lineStyle(4, g.hit ? 0x6aff9a : 0xff5a4a, g.flash); h.strokeRoundedRect(x - 4, y + 16, w + 8, 32, 10); }
    for (let i = 0; i < 5; i++) { h.fillStyle(i < g.left ? 0x5a4a40 : 0xffb04a, 1); h.fillCircle(x + 14 + i * 20, y + 66, 6); }
    this.label.setVisible(true).setPosition(W / 2 + 60, y + 66).setText('Hold to draw. Let go on the green.');
  }

  private squash(g: Extract<Game, { kind: 'mites' }>, dt: number, click: boolean, cancel: boolean): void {
    const { scene } = this.h, p = scene.input.activePointer, t = this.now;
    p.updateWorldPoint(scene.cameras.main);
    const mx = p.worldX, my = p.worldY;
    for (const m of g.mites) {
      const near = Math.hypot(m.x - mx, m.y - my) < 46;
      if (t > m.turn) { m.a = near ? Math.atan2(m.y - my, m.x - mx) + (Math.random() - 0.5) * 1.8 : Math.random() * 6.28; m.turn = t + (near ? 0.22 : 0.35 + Math.random() * 0.5); }
      const v = (near ? 135 : 78) * dt; m.x += Math.cos(m.a) * v; m.y += Math.sin(m.a) * v * 0.8;
      const dx = m.x - g.at.x, dy = (m.y - g.at.y + 14) * 1.5, d = Math.hypot(dx, dy);
      if (d > 78) { m.x -= dx / d * (d - 78); m.y -= dy / d * (d - 78) / 1.5; m.a = Math.atan2(-dy, -dx) + (Math.random() - 0.5); }
    }
    if (click) {
      const hit = g.mites.map((m) => ({ m, d: Math.hypot(m.x - mx, m.y - my) })).sort((a, b) => a.d - b.d)[0];
      if (hit && hit.d < 24) { g.mites.splice(g.mites.indexOf(hit.m), 1); g.got++; g.pops.push({ x: hit.m.x, y: hit.m.y, t }); Sfx.play('rock-throw'); } else Sfx.play('whoosh');
    }
    if (!g.mites.length || t > g.until || cancel) {
      this.game = null;
      if (!g.got) { this.h.say(['They are still on it.']); return; }
      clearMites(g.key); hurry(g.key, MITE * g.got);
      const seed = g.got === MITES && Math.random() < 0.35 ? (Math.random() < 0.3 ? 'emberthirst' : Math.random() < 0.5 ? 'emberpepper' : 'ashbloom') : null;
      this.h.say([`${g.got} of ${MITES} squashed: ${Math.round(MITE * g.got * 100)}% nearer ripe`, ...(seed ? [`One of them was carrying ${listOf(pay([`seed:${seed}:1`]))}`] : []), ...deed('mite', g.got)]);
      return;
    }
    const o = this.over; o.clear();
    for (const m of g.mites) drawMite(o, m.x, m.y, m.a, t);
    for (const q of g.pops) { const k = (t - q.t) / 0.4; if (k < 1) for (let i = 0; i < 8; i++) { o.fillStyle(i % 2 ? 0xff8a3a : 0x5a1a0a, 1 - k); o.fillCircle(q.x + Math.cos(i * 0.785) * 24 * k, q.y + Math.sin(i * 0.785) * 18 * k, 4 * (1 - k) + 1); } }
    o.lineStyle(2.5, 0xffffff, 0.9); o.strokeCircle(mx, my, 15); o.lineBetween(mx - 21, my, mx - 9, my); o.lineBetween(mx + 9, my, mx + 21, my); o.lineBetween(mx, my - 21, mx, my - 9); o.lineBetween(mx, my + 9, mx, my + 21);
    this.label.setVisible(true).setPosition(scene.scale.width / 2, scene.scale.height - 56).setText(`Click the mites   ${g.got}/${MITES}   ${Math.ceil(g.until - t)}s`);
  }

  private cutComb(g: Extract<Game, { kind: 'hive' }>, dt: number, hold: boolean, cancel: boolean): void {
    g.t += dt;
    if (g.t > g.next + HUM_WARN + HUM) g.next = g.t + 0.9 + Math.random() * 1.7;
    const warned = g.t > g.next, loud = g.t > g.next + HUM_WARN;
    if (loud && !g.hum) Sfx.play('ui-toast');
    g.hum = loud ? 1 : 0;
    if (hold) { g.cut += dt / 1.15; g.anger += dt * (loud ? 0.95 : 0.1); } else g.anger = Math.max(0, g.anger - dt * (loud ? 0 : 0.055));
    if (g.cut >= 1) { g.cut = 0; g.got++; Sfx.play('reward-big'); this.burst({ x: g.at.x, y: g.at.y - 20 }, 0xffc43a); }
    const court = g.key.split(':')[0];
    if (g.anger >= 1) {
      this.game = null;
      takeCombs(g.key, Math.max(1, g.got));
      if (this.h.party()) { this.h.say(['They drive you off, and take half of it back.', ...this.combs(Math.floor(g.got / 2))]); return; }
      Sfx.play('roar');
      this.h.fight({ id: queenId(court), court, trade: { what: 'hive', hive: g.key, combs: g.got } }, 'wax', 3);
      return;
    }
    if (cancel || g.got >= g.ready) {
      this.game = null;
      if (g.got) { takeCombs(g.key, g.got); this.h.say(this.combs(g.got)); }
      return;
    }
    const h = this.hud, W = this.h.scene.scale.width, H = this.h.scene.scale.height, x = W / 2 - 170, y = H - 96, w = 340, t = this.now;
    h.clear();
    h.fillStyle(0x000000, 0.6); h.fillRoundedRect(x - 60, y - 46, w + 120, 122, 14);
    h.lineStyle(loud ? 5 : 2, loud ? 0xff4a3a : warned ? 0xffc43a : 0x8a6a3a, 1); h.strokeRoundedRect(x - 60 + (loud ? Math.sin(t * 60) * 2 : 0), y - 46, w + 120, 122, 14);
    h.fillStyle(0x2a1a0a, 1); h.fillRoundedRect(x, y - 12, w, 16, 6); h.fillStyle(0xffc43a, 1); if (g.cut > 0.02) h.fillRoundedRect(x, y - 12, w * g.cut, 16, 6);
    h.fillStyle(0x2a1210, 1); h.fillRoundedRect(x, y + 14, w, 12, 5); h.fillStyle(g.anger > 0.7 ? 0xff3a2a : 0xff8a4a, 1); if (g.anger > 0.02) h.fillRoundedRect(x, y + 14, w * g.anger, 12, 5);
    for (let i = 0; i < g.ready; i++) { h.fillStyle(i < g.got ? 0xffc43a : 0x4a3a24, 1); h.fillCircle(x + 10 + i * 24, y + 48, 8); }
    drawBees(h, x - 32, y + 4, t * (loud ? 2.4 : 1)); drawBees(h, x + w + 32, y + 4, t * (loud ? 2.4 : 1) + 2);
    const o = this.over; o.clear();
    for (let i = 0; i < (loud ? 16 : warned ? 9 : 4); i++) { const a = t * (loud ? 9 : 4) + i * 2.4, r = 30 + (i % 4) * 12; o.fillStyle(0x2a1c10, 1); o.fillCircle(g.at.x + Math.cos(a) * r, g.at.y - 40 + Math.sin(a * 1.3) * r * 0.6, 3.4); o.fillStyle(loud ? 0xff7a3a : 0xffc93a, 1); o.fillCircle(g.at.x + Math.cos(a) * r, g.at.y - 40 + Math.sin(a * 1.3) * r * 0.6, 2.4); }
    this.label.setVisible(true).setPosition(W / 2, y - 30).setText(loud ? 'STOP! They are humming' : warned ? 'Easy…' : 'Hold to cut   [Esc] take what you have');
  }

  private combs(n: number): string[] { return n > 0 ? [`+${listOf(pay([`good:comb:${n}`]))}`, ...deed('comb', n)] : []; }

  /** Every frame, whatever the player is doing. */
  draw(dtMs: number, view: { x: number; y: number; w: number; h: number }): void {
    const t = this.now, me = this.h.at(), dt = dtMs / 1000;
    for (const p of this.places) {
      p.g.clear();
      if (p.at.x < view.x - 80 || p.at.x > view.x + view.w + 80 || p.at.y < view.y - 40 || p.at.y > view.y + view.h + 110) continue;
      const near = Math.hypot(p.at.x - me.x, p.at.y - me.y) < 52, { x, y } = p.at;
      if (p.type === 'bed') {
        drawPlot(p.g, x, y, p.court, near && !this.busy);
        const b = bedAt(p.key);
        if (b) drawCrop(p.g, x, y, b, t);
        if (b && hasMites(p.key) && !(this.game?.kind === 'mites' && this.game.key === p.key)) for (let i = 0; i < 3; i++) { const a = t * 1.3 + i * 2.1; drawMite(p.g, x + Math.cos(a) * 25, y - 6 + Math.sin(a) * 10, a + 1.57, t, 6); }
      } else if (p.type === 'bellows') drawBellows(p.g, x, y, this.squeeze, bellowsWait(p.court) ? 0 : 0.55 + Math.sin(t * 3) * 0.15, t);
      else if (p.type === 'hive') drawHive(p.g, x, y, hiveFill(p.key) / HIVE_MAX, t, near && !this.busy);
      else if (p.type === 'dig') drawDigMouth(p.g, x, y, p.court, t);
      else drawBoard(p.g, x, y, courtOfArea(this.h.def.id)?.color ?? 0xff9d5c, this.news(p.court), t);
    }
    this.lead(dt, me, t);
    this.last = { ...me };
  }

  /** The swarm at your shoulder. */
  private lead(dt: number, me: Pt, t: number): void {
    const s = this.swarm;
    if (this.game?.kind !== 'mites' && this.game?.kind !== 'hive') this.over.clear();
    if (!s) return;
    const v = Math.hypot(me.x - this.last.x, me.y - this.last.y) / Math.max(0.001, dt);
    s.run = Math.max(0, s.run + (v > 260 ? dt : -dt * 2));
    const k = Math.min(1, dt * 3); s.x += (me.x - s.x) * k; s.y += (me.y - 58 - s.y) * k;
    if (s.run > 0.6 || t > s.until || s.left <= 0) { this.swarm = null; if (s.left > 0) this.h.say([s.run > 0.6 ? 'You ran, and the bees lost you.' : 'The bees go home.']); return; }
    for (const p of this.places) {
      if (p.type !== 'bed' || Math.hypot(p.at.x - me.x, p.at.y - me.y) > 56 || !pollinate(p.key)) continue;
      s.left--; Sfx.play('unlock'); this.burst(p.at, 0xffd86a);
      this.h.say([`The bees have been at the ${bedAt(p.key)?.plant.name}: it bears double`, ...deed('bees')]);
    }
    for (let i = 0; i < 5; i++) drawBees(this.over, s.x + Math.sin(t * 2 + i * 1.9) * 16, s.y + Math.cos(t * 1.6 + i * 2.6) * 10, t + i * 1.3);
  }
}
