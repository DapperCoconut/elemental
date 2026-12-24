import Phaser from 'phaser';
import { splashOf, type Fighter } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import type { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { economyElement } from '../economy';
import {
  EC, EconomyAvatar, STOCKS, drawCoin, drawCoinPile, drawDropMark, drawGoldBar, money,
} from './EconomyVisuals';

const BOTH: Owner[] = ['player', 'npc'];
type ColorFn = (base: number) => number;
type Slot = 'click' | 'e' | 'f' | 'q';

export const ECONOMY_ELEMENT_ID = 'economy';
export const ECO_ID = { click: 'eco-coins', e: 'eco-invest', r: 'eco-ruin', f: 'eco-insure', q: 'eco-trickle' };
const SLOT_OF: Record<string, Slot> = { 'eco-coins': 'click', 'eco-invest': 'e', 'eco-insure': 'f', 'eco-trickle': 'q' };

// ── Passive: Richer & Richer — money is health ───────────────────────────────
/** A full bank is $1M: whatever the fighter's max health is, it is worth $1M. */
const BANK = 1_000_000;
/** No spend may take the balance below this: you cannot bankrupt yourself by throwing coins. */
const FLOOR = 20_000;

// ── Click: Coin Toss ─────────────────────────────────────────────────────────
const CLICK_CD = 600;
const COIN_SPREAD = 0.2;
const COIN_SPEED = 620;
const COIN_RANGE = 470;
const COIN_R = 7;
const coinCost = (lv: number): number => 10_000 + 5_000 * lv;
const coinReturn = (lv: number): number => 1.7 + 0.35 * lv;
const coinDmg = (lv: number): number => 5 + lv;

// ── E: Self-Invest ───────────────────────────────────────────────────────────
const MAX_INVEST = 5;
const investCost = (lv: number): number => 40_000 * (lv + 1);
const INVEST_CD = 1200;

// ── R: Financial Ruin ────────────────────────────────────────────────────────
const LOAN = 200_000;
const INTEREST = 50_000;
const LOAN_MS = 30_000;
const LOAN_CD = 1000;
const HOLD_MS = 400;
const PICK_MS = 4000;
const MORTGAGE_PAY = 30_000;
const MORTGAGE_USES = 5;

// ── F: Insurance ─────────────────────────────────────────────────────────────
const INSURE_COST = 50_000;
const INSURE_MS = 12_000;
const INSURE_CAP = 150_000;
const INSURE_CD = 20_000;

// ── Passive: the stock market on the back wall ───────────────────────────────
const TICK_MS = 500;
const HISTORY = 64;
const MAX_SHARES = 10;
const START_PRICE = 20_000;
const VOL = [0.03, 0.085, 0.05];
const STRIP = 150;
/** The height Signal's TV strip takes, when a Signal is in the fight too. */
const SIGNAL_STRIP = 180;

// ── Q: Trickle Down Economics ────────────────────────────────────────────────
const STAKES = [100_000, 250_000, 500_000];
const STAKE_STEP_MS = 600;
const RAIN_R = 170;
const RAIN_MS = 2400;
const BAR_VALUE = 10_000;
const BAR_WARN = 420;
const BAR_R = 30;
const BAR_DMG = 8;
const PILE_VALUE = 6_000;
const PILE_MS = 9000;
const PILE_R = 26;

// Focuses
/** Loose Change: a wider toss, and what misses is still on the floor. */
const CHANGE_COINS = 5;
const CHANGE_SPREAD = 0.14;
const CHANGE_LOAN = 120_000;
const CHANGE_BAR_DMG = 5;
/** Day Trader: a share sold well above what it cost throws a coin (`gap` keeps a sell-off from being a volley). */
const TRADER_SHARES = 20;
const TRADER_PROFIT = 1.1;
const TRADER_COIN_DMG = 10;
const TRADER_GAP = 250;
const TRADER_RETURN = 0.3;
const TRADER_INSURE_MS = 8000;
/** Leverage: hit harder on borrowed money. */
const LEV_LOAN = 350_000;
const LEV_INTEREST = 125_000;
const LEV_MORTGAGE = 45_000;
const LEV_DMG = 1.4;
const LEV_INSURE_COST = 100_000;

interface Coin { owner: Owner; x: number; y: number; vx: number; vy: number; travelled: number; lv: number; spin: number; free?: boolean }
interface Bar { owner: Owner; x: number; y: number; land: number }
interface Pile { owner: Owner; x: number; y: number; born: number }
interface Rain { x: number; y: number; start: number; until: number; total: number; dropped: number }
interface Float { x: number; y: number; text: string; color: string; born: number }
interface Side {
  invest: number;
  loanDue: number;
  insuredUntil: number;
  mortgages: Map<Slot, number>;
  lost: Set<Slot>;
  pickUntil: number;
  rDownAt: number;
  qDownAt: number;
  stake: number;
  shares: [number, number, number];
  /** Average price paid per share held. */
  paid: [number, number, number];
  tradeCoinAt: number;
  readyAt: Record<string, number>;
  perHp: number;
  rain: Rain | null;
  ptrWasDown: boolean;
}
function makeSide(): Side {
  return {
    invest: 0, loanDue: 0, insuredUntil: 0, mortgages: new Map(), lost: new Set(), pickUntil: 0, rDownAt: -1, qDownAt: -1,
    stake: STAKES[0], shares: [0, 0, 0], paid: [0, 0, 0], tradeCoinAt: 0, readyAt: {}, perHp: 0, rain: null, ptrWasDown: false,
  };
}

/** A small seeded generator, so both machines online walk the same market. */
function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Economy (element id `economy`) — a stockbroker whose health is money. The bank balance is the
 * health bar read in dollars: a full bar is $1M, whatever max health the mode gives. Every
 * ability spends from it (straight off `hp`, never through `takeDamage`, and never below $20k),
 * and coin hits pay it back with profit (straight onto `hp`, up to max).
 *
 * Insurance is `Fighter.damageBudget` (the loss cap the damage pipeline already has). The stock
 * market is drawn on a strip above the arena: the camera zooms out about its bottom edge like
 * Signal's TV, and stacks above the TV when a Signal is in the fight as well. Prices walk on a
 * seeded generator from the match start, so both machines online see the same market.
 *
 * Online: the Economy's own sim spends, earns, rolls the rain and decides every hit; the cast
 * relays replay the visuals. Relays, all `ecn-`: `b:x:y` (a gold bar falls), `pk:x:y` (a coin
 * pile picked up), `st:i:n` (shares held), `mg:slot` (a mortgage taken).
 */
export class EconomyKit implements KitModule {
  readonly id = ECONOMY_ELEMENT_ID;
  private api: KitArenaApi;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private uiGfx: Phaser.GameObjects.Graphics | null = null;
  private texts: Phaser.GameObjects.Text[] = [];
  private textsUsed = 0;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private coins: Coin[] = [];
  private bars: Bar[] = [];
  private piles: Pile[] = [];
  private floats: Float[] = [];
  private budgeted = new Set<Fighter>();
  /** Bodies wearing the money flags (`uncappedHp`, `moneyPerHp`). */
  private flagged = new Set<Fighter>();
  private t = 0;
  private barsSig = '';

  // The market.
  private prices: number[] = [START_PRICE, START_PRICE, START_PRICE];
  private history: number[][] = [[], [], []];
  private nextTick = 0;
  private rng = mulberry(0xec0);

  // The strip.
  private camRef: Phaser.Cameras.Scene2D.Camera | null = null;
  private camZoomF = 1;
  private boardDown = false;
  private pressOnBoard = false;

  constructor(api: KitArenaApi) {
    this.api = api;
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
  private col(owner: Owner): ColorFn { return (base) => this.api.color(owner, base); }

  private focus(owner: Owner, name: 'change' | 'trader' | 'leverage'): boolean { return this.api.hasFocus(owner, `economy-${name}`); }
  private coinCount(owner: Owner): number { return this.focus(owner, 'change') ? CHANGE_COINS : 3; }
  private tossCost(owner: Owner): number { return coinCost(this.side(owner).invest) * this.coinCount(owner); }
  private loanOf(owner: Owner): number { return this.focus(owner, 'leverage') ? LEV_LOAN : this.focus(owner, 'change') ? CHANGE_LOAN : LOAN; }
  private interestOf(owner: Owner): number { return this.focus(owner, 'leverage') ? LEV_INTEREST : INTEREST; }
  private insureCost(owner: Owner): number { return this.focus(owner, 'leverage') ? LEV_INSURE_COST : INSURE_COST; }
  private insureMs(owner: Owner): number { return this.focus(owner, 'trader') ? TRADER_INSURE_MS : INSURE_MS; }
  private barDmg(owner: Owner): number { return this.focus(owner, 'change') ? CHANGE_BAR_DMG : BAR_DMG; }
  private maxShares(owner: Owner): number { return this.focus(owner, 'trader') ? TRADER_SHARES : MAX_SHARES; }

  isEconomy(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === ECONOMY_ELEMENT_ID : this.api.npcElementId === ECONOMY_ELEMENT_ID;
  }
  private anyEconomy(): boolean { return BOTH.some((o) => this.isEconomy(o)); }

  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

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

  private aimAngle(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player') return Math.atan2(this.api.pointer.worldY - f.y, this.api.pointer.worldX - f.x);
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? Math.atan2(tg.y - f.y, tg.x - f.x) : f.facingAngle;
  }

  private ready(owner: Owner, key: string): boolean { return this.now >= (this.side(owner).readyAt[key] ?? 0); }
  private wait(owner: Owner, key: string, ms: number): void { this.side(owner).readyAt[key] = this.now + ms; }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private avatar(owner: Owner): EconomyAvatar | null {
    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    return av instanceof EconomyAvatar ? av : null;
  }

  private float(x: number, y: number, text: string, color: string): void {
    this.floats.push({ x, y, text, color, born: this.now });
  }

  // ── Money ──────────────────────────────────────────────────────────────────

  /** Dollars per point of health for this side (a full bar is $1M). */
  private perHp(owner: Owner): number {
    const s = this.side(owner);
    if (s.perHp <= 0) {
      const f = this.fighter(owner);
      s.perHp = BANK / Math.max(1, f?.maxHp ?? 400);
    }
    return s.perHp;
  }

  /** The bank balance in dollars. */
  moneyOf(owner: Owner): number {
    const f = this.fighter(owner);
    return f ? Math.max(0, f.hp) * this.perHp(owner) : 0;
  }

  /** Whether `cost` can be spent without dropping under the floor. Replicas never check (their own machine did). */
  canAfford(owner: Owner, cost: number): boolean {
    if (!this.simulates(owner)) return true;
    return this.moneyOf(owner) - cost >= FLOOR;
  }

  private spend(owner: Owner, cost: number): void {
    const f = this.fighter(owner);
    if (!f || !this.simulates(owner) || !this.owns(f) || cost <= 0) return;
    f.hp = Math.max(1, f.hp - cost / this.perHp(owner));
  }

  private earn(owner: Owner, amount: number, x?: number, y?: number): void {
    const f = this.fighter(owner);
    if (!f || !this.simulates(owner) || !this.owns(f) || amount <= 0 || !this.alive(f)) return;
    // No ceiling: money piles up past $1M.
    f.hp += amount / this.perHp(owner);
    const av = this.avatar(owner);
    if (av) av.flash = 1;
    this.float(x ?? f.x, (y ?? f.y) - 30, `+${money(amount)}`, '#ffe066');
  }

  /** Money still covered by insurance (0 when uninsured). */
  insuranceLeft(owner: Owner): number {
    const f = this.fighter(owner);
    if (!f || this.now >= this.side(owner).insuredUntil || f.damageBudget < 0) return 0;
    return f.damageBudget * this.perHp(owner);
  }

  // ── Mortgages ──────────────────────────────────────────────────────────────

  slotUsable(owner: Owner, slot: Slot): boolean { return !this.side(owner).lost.has(slot); }

  /** A use of a mortgaged slot: $30k, and after the fifth the slot is gone. */
  private usedSlot(owner: Owner, slot: Slot): void {
    const s = this.side(owner);
    const left = s.mortgages.get(slot);
    if (left === undefined) return;
    if (this.simulates(owner)) this.earn(owner, this.focus(owner, 'leverage') ? LEV_MORTGAGE : MORTGAGE_PAY);
    if (left <= 1) {
      s.mortgages.delete(slot);
      s.lost.add(slot);
      this.sfx(owner, 'error-popup', this.fighter(owner)?.x ?? 0, 0.9, 0.5);
    } else {
      s.mortgages.set(slot, left - 1);
    }
  }

  mortgage(owner: Owner, slot: Slot): void {
    const s = this.side(owner);
    if (s.lost.has(slot) || s.mortgages.has(slot)) return;
    s.mortgages.set(slot, MORTGAGE_USES);
    s.pickUntil = 0;
    const f = this.fighter(owner);
    this.sfx(owner, 'judgement', f?.x ?? 0, 1.3, 0.5);
    if (owner === 'player') this.send(`ecn-mg:${slot}`);
  }

  // ── Click: Coin Toss ───────────────────────────────────────────────────────

  clickReady(owner: Owner): boolean {
    return this.slotUsable(owner, 'click') && this.ready(owner, 'click') && this.canAfford(owner, this.tossCost(owner));
  }

  doClick(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    if (this.simulates(owner) && !this.clickReady(owner)) return;
    this.wait(owner, 'click', CLICK_CD);
    const lv = s.invest;
    this.spend(owner, this.tossCost(owner));
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const n = this.coinCount(owner);
    const spread = n > 3 ? CHANGE_SPREAD : COIN_SPREAD;
    for (let i = 0; i < n; i++) {
      const a = ang + (i - (n - 1) / 2) * spread;
      this.coins.push({
        owner, x: f.x + Math.cos(a) * 16, y: f.y + Math.sin(a) * 16, vx: Math.cos(a) * COIN_SPEED, vy: Math.sin(a) * COIN_SPEED,
        travelled: 0, lv, spin: Math.random() * 6,
      });
    }
    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    av?.play('punch', ang);
    this.sfx(owner, 'money', f.x, 1.3, 0.35);
    this.usedSlot(owner, 'click');
  }

  private tickCoins(dt: number): void {
    const b = this.api.bounds;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.travelled += COIN_SPEED * dt;
      c.spin += dt * 18;
      let dead = c.travelled >= COIN_RANGE || !b.contains(c.x, c.y);
      if (!dead) {
        for (const t of this.targetsOf(c.owner)) {
          if (Math.hypot(t.x - c.x, t.y - c.y) > this.bodyR(t) + COIN_R) continue;
          this.hurt(c.owner, t, c.free ? TRADER_COIN_DMG : coinDmg(c.lv), c.x, c.y);
          if (!c.free) this.earn(c.owner, coinCost(c.lv) * (coinReturn(c.lv) - (this.focus(c.owner, 'trader') ? TRADER_RETURN : 0)), c.x, c.y);
          this.sfx(c.owner, 'money', c.x, 1.7, 0.3);
          dead = true;
          break;
        }
      } else if (!c.free && this.focus(c.owner, 'change')) {
        const p = this.clampRain(c.x, c.y);
        this.piles.push({ owner: c.owner, x: p.x, y: p.y, born: this.now });
      }
      if (dead) this.coins.splice(i, 1);
    }
  }

  /** Every hit the Economy's own sim decides. Returns what landed. */
  private hurt(owner: Owner, t: Fighter, dmg: number, x: number, y: number, aoe = false): number {
    if (!this.simulates(owner) || !this.alive(t) || dmg <= 0) return 0;
    t.lastDamageOwner = owner;
    t.lastIncomingDamage = 0;
    const k = this.focus(owner, 'leverage') && this.now < this.side(owner).loanDue ? LEV_DMG : 1;
    t.takeDamage(Math.max(1, Math.round(dmg * k)), { source: this.fighter(owner), sourceX: x, sourceY: y, aoe });
    return Math.max(0, t.lastIncomingDamage);
  }

  // ── E: Self-Invest ─────────────────────────────────────────────────────────

  eReady(owner: Owner): boolean {
    const s = this.side(owner);
    if (!this.slotUsable(owner, 'e') || !this.ready(owner, 'e')) return false;
    // A maxed portfolio still takes the press (a mortgaged E pays out on it).
    if (s.invest >= MAX_INVEST) return s.mortgages.has('e');
    return this.canAfford(owner, investCost(s.invest));
  }

  doE(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    if (this.simulates(owner) && !this.eReady(owner)) return;
    this.wait(owner, 'e', INVEST_CD);
    if (s.invest < MAX_INVEST) {
      this.spend(owner, investCost(s.invest));
      s.invest++;
      const av = this.avatar(owner);
      if (av) { av.invest = s.invest; av.flash = 1; }
      this.sfx(owner, 'ui-purchase', f.x, 1, 0.6);
      (owner === 'player' ? this.playerAvatar : this.npcAvatar)?.play('flex');
    }
    this.usedSlot(owner, 'e');
  }

  // ── R: Financial Ruin ──────────────────────────────────────────────────────

  rReady(owner: Owner): boolean {
    const s = this.side(owner);
    return this.ready(owner, 'r') && this.now >= s.loanDue;
  }

  /** The loan: $200k now, $250k back in 30s. */
  doR(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    if (this.simulates(owner) && !this.rReady(owner)) return;
    this.wait(owner, 'r', LOAN_CD);
    s.loanDue = this.now + LOAN_MS;
    this.earn(owner, this.loanOf(owner));
    this.sfx(owner, 'jackpot', f.x, 1.1, 0.45);
  }

  private tickLoans(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (s.loanDue <= 0 || now < s.loanDue) continue;
      s.loanDue = 0;
      const f = this.fighter(owner);
      if (!this.alive(f)) continue;
      const owed = this.loanOf(owner) + this.interestOf(owner);
      this.float(f.x, f.y - 44, `-${money(owed)}`, '#ff6a6a');
      this.sfx(owner, 'error-popup', f.x, 0.8, 0.6);
      // The one charge that can bankrupt you.
      if (this.simulates(owner) && this.owns(f)) f.applySelfDamage(owed / this.perHp(owner));
    }
  }

  // ── F: Insurance ───────────────────────────────────────────────────────────

  fReady(owner: Owner): boolean {
    return this.slotUsable(owner, 'f') && this.ready(owner, 'f') && this.canAfford(owner, this.insureCost(owner));
  }

  doF(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    if (this.simulates(owner) && !this.fReady(owner)) return;
    this.wait(owner, 'f', INSURE_CD);
    this.spend(owner, this.insureCost(owner));
    s.insuredUntil = this.now + this.insureMs(owner);
    if (this.simulates(owner) && this.owns(f)) {
      f.damageBudget = INSURE_CAP / this.perHp(owner);
      this.budgeted.add(f);
    }
    this.sfx(owner, 'shield-up', f.x, 1.1, 0.6);
    (owner === 'player' ? this.playerAvatar : this.npcAvatar)?.play('flex');
    this.usedSlot(owner, 'f');
  }

  private tickInsurance(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!f) continue;
      const av = this.avatar(owner);
      if (av) av.insured = now < s.insuredUntil;
      if (s.insuredUntil > 0 && now >= s.insuredUntil) {
        s.insuredUntil = 0;
        if (this.budgeted.has(f)) { f.damageBudget = -1; this.budgeted.delete(f); }
      }
    }
  }

  // ── The stock market ───────────────────────────────────────────────────────

  private gauss(): number {
    const u = Math.max(1e-6, this.rng()), v = this.rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  private tickMarket(): void {
    while (this.now >= this.nextTick) {
      this.nextTick += TICK_MS;
      for (let i = 0; i < 3; i++) {
        let p = this.prices[i];
        const pull = 0.025 * Math.log(START_PRICE / p);
        let step = pull + VOL[i] * this.gauss();
        // Now and then a stock booms or crashes.
        if (this.rng() < 0.012) step += (this.rng() < 0.5 ? -1 : 1) * (0.18 + this.rng() * 0.2);
        p = Phaser.Math.Clamp(p * Math.exp(step), 2_000, 150_000);
        this.prices[i] = p;
        const h = this.history[i];
        h.push(p);
        if (h.length > HISTORY) h.shift();
      }
    }
  }

  price(i: number): number { return Math.round(this.prices[i] / 100) * 100; }

  canBuy(owner: Owner, i: number): boolean {
    return this.side(owner).shares[i] < this.maxShares(owner) && this.canAfford(owner, this.price(i));
  }

  /** Buy (`buy`) or sell one share of stock `i`. */
  trade(owner: Owner, i: number, buy: boolean): boolean {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || !this.isEconomy(owner)) return false;
    if (buy) {
      if (!this.canBuy(owner, i)) return false;
      this.spend(owner, this.price(i));
      this.settle(owner, i, s.shares[i] + 1);
      this.sfx(owner, 'ui-purchase', f.x, 1.2, 0.35);
    } else {
      if (s.shares[i] <= 0) return false;
      this.settle(owner, i, s.shares[i] - 1);
      this.earn(owner, this.price(i));
      this.sfx(owner, 'money', f.x, 1.1, 0.4);
    }
    if (owner === 'player') this.send(`ecn-st:${i}:${s.shares[i]}`);
    return true;
  }

  /** Hold `n` of stock `i` now: keeps the average cost, and throws Day Trader's coin on a good sale. */
  private settle(owner: Owner, i: number, n: number): void {
    const s = this.side(owner);
    const had = s.shares[i], p = this.price(i);
    s.shares[i] = n;
    if (n > had) { s.paid[i] = (s.paid[i] * had + p * (n - had)) / n; return; }
    if (n === had || !this.focus(owner, 'trader') || p < s.paid[i] * TRADER_PROFIT || this.now < s.tradeCoinAt) return;
    const f = this.fighter(owner);
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    if (!tg) return;
    s.tradeCoinAt = this.now + TRADER_GAP;
    const a = Math.atan2(tg.y - f.y, tg.x - f.x);
    this.coins.push({ owner, x: f.x + Math.cos(a) * 16, y: f.y + Math.sin(a) * 16, vx: Math.cos(a) * COIN_SPEED, vy: Math.sin(a) * COIN_SPEED, travelled: 0, lv: s.invest, spin: 0, free: true });
  }

  portfolio(owner: Owner): number {
    const s = this.side(owner);
    return s.shares.reduce((a, n, i) => a + n * this.price(i), 0);
  }

  /** The average of a stock's recent prices. */
  private average(i: number, n = 24): number {
    const h = this.history[i];
    if (!h.length) return this.prices[i];
    const tail = h.slice(-n);
    return tail.reduce((a, b) => a + b, 0) / tail.length;
  }

  // ── Q: Trickle Down Economics ──────────────────────────────────────────────

  /** The stake a hold of `ms` has reached. */
  private stakeFor(ms: number): number {
    return STAKES[Math.min(STAKES.length - 1, Math.floor(Math.max(0, ms) / STAKE_STEP_MS))];
  }

  qReady(owner: Owner): boolean {
    const f = this.fighter(owner);
    return !!f && this.slotUsable(owner, 'q') && f.getCooldownRatio(ECO_ID.q) >= 1 && !this.side(owner).rain
      && this.canAfford(owner, Math.max(0, STAKES[0] - this.portfolio(owner)));
  }

  doQ(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const c = this.clampRain(tx, ty);
    let stake = s.stake;
    if (this.simulates(owner)) {
      // Cash out every stock first.
      for (let i = 0; i < 3; i++) while (s.shares[i] > 0) this.trade(owner, i, false);
      stake = Math.max(BAR_VALUE, Math.min(stake, this.moneyOf(owner) - FLOOR));
      // Insurance covers spending as well: what is left of the cap pays for the stake.
      const covered = Math.min(stake, this.insuranceLeft(owner));
      if (covered > 0 && f.damageBudget >= 0) f.damageBudget = Math.max(0, f.damageBudget - covered / this.perHp(owner));
      this.spend(owner, stake - covered);
    }
    const total = Math.max(1, Math.round(stake / BAR_VALUE));
    s.rain = { x: c.x, y: c.y, start: this.now, until: this.now + RAIN_MS, total: this.simulates(owner) ? total : 0, dropped: 0 };
    s.stake = STAKES[0];
    (owner === 'player' ? this.playerAvatar : this.npcAvatar)?.play('raise');
    this.sfx(owner, 'jackpot', f.x, 0.8, 0.8);
    this.usedSlot(owner, 'q');
  }

  private clampRain(x: number, y: number): { x: number; y: number } {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + 40, b.right - 40), y: Phaser.Math.Clamp(y, b.top + 40, b.bottom - 40) };
  }

  private dropBar(owner: Owner, x: number, y: number): void {
    this.bars.push({ owner, x, y, land: this.now + BAR_WARN });
    if (owner === 'player') this.send(`ecn-b:${Math.round(this.mx(x))}:${Math.round(y)}`);
  }

  private tickRain(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const r = s.rain;
      if (!r) continue;
      if (this.simulates(owner)) {
        const due = Math.min(r.total, Math.floor(((now - r.start) / RAIN_MS) * r.total) + 1);
        while (r.dropped < due) {
          r.dropped++;
          // Half the bars trickle onto whoever is standing in the rain; the rest fall anywhere in it.
          const victim = this.nearest(this.targetsOf(owner), r.x, r.y, RAIN_R + 30);
          let x: number, y: number;
          if (victim && Math.random() < 0.5) {
            x = victim.x + (Math.random() - 0.5) * 70;
            y = victim.y + (Math.random() - 0.5) * 70;
          } else {
            const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * RAIN_R;
            x = r.x + Math.cos(a) * d;
            y = r.y + Math.sin(a) * d * 0.8;
          }
          const p = this.clampRain(x, y);
          this.dropBar(owner, p.x, p.y);
        }
      }
      if (now >= r.until && (!this.simulates(owner) || r.dropped >= r.total)) s.rain = null;
    }
    for (let i = this.bars.length - 1; i >= 0; i--) {
      const b = this.bars[i];
      if (now < b.land) continue;
      this.bars.splice(i, 1);
      if (this.simulates(b.owner)) {
        const barR = splashOf(this.fighter(b.owner), BAR_R);
        for (const t of this.targetsOf(b.owner)) {
          if (Math.hypot(t.x - b.x, t.y - b.y) <= barR + this.bodyR(t)) this.hurt(b.owner, t, this.barDmg(b.owner), b.x, b.y, true);
        }
        this.api.notifyAoe(b.x, b.y, barR, b.owner, this.barDmg(b.owner));
      }
      this.piles.push({ owner: b.owner, x: b.x, y: b.y, born: now });
      this.sfx(b.owner, 'clang', b.x, 1.3 + Math.random() * 0.3, 0.25);
    }
  }

  private tickPiles(): void {
    const now = this.now;
    for (let i = this.piles.length - 1; i >= 0; i--) {
      const p = this.piles[i];
      if (now - p.born > PILE_MS) { this.piles.splice(i, 1); continue; }
      if (!this.simulates(p.owner) || !this.isEconomy(p.owner)) continue;
      const f = this.fighter(p.owner);
      if (!this.alive(f) || Math.hypot(f.x - p.x, f.y - p.y) > PILE_R + this.bodyR(f) * 0.5) continue;
      this.piles.splice(i, 1);
      this.earn(p.owner, PILE_VALUE, p.x, p.y);
      this.sfx(p.owner, 'money', p.x, 1.5, 0.3);
      if (p.owner === 'player') this.send(`ecn-pk:${Math.round(this.mx(p.x))}:${Math.round(p.y)}`);
    }
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.budgeted) f.damageBudget = -1;
    this.budgeted.clear();
    for (const f of this.flagged) { f.uncappedHp = false; f.moneyPerHp = 0; }
    this.flagged.clear();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.coins = [];
    this.bars = [];
    this.piles = [];
    this.floats = [];
    this.t = 0;
    this.barsSig = '';
    this.prices = [START_PRICE, START_PRICE, START_PRICE];
    this.history = [[], [], []];
    this.rng = mulberry(0xec0);
    this.nextTick = 0;
    this.boardDown = this.pressOnBoard = false;
    this.restoreCamera();
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx, this.uiGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.uiGfx = null;
    for (const t of this.texts) t.destroy();
    this.texts = [];
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(2.6);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.4);
    if (!this.uiGfx) this.uiGfx = scene.add.graphics().setDepth(9.3).setScrollFactor(0);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new EconomyAvatar(this.api.scene, (c) => this.api.color(owner, c));
  }

  private ensureAvatars(): void {
    if (this.isEconomy('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isEconomy('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isEconomy('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isEconomy('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
      if (!av) continue;
      const f = this.fighter(owner);
      const s = this.side(owner);
      if (av instanceof EconomyAvatar) av.invest = s.invest;
      av.setFacing(this.aimAngle(owner));
      av.setMastered(false);
      av.setHold(s.qDownAt >= 0 ? 'charge' : null, this.aimAngle(owner));
      av.update(delta, f?.x ?? 0, f?.y ?? 0, this.alive(f) ? 1 : 0);
    }
  }

  private idle(): boolean {
    if (this.anyEconomy()) return false;
    if (this.playerAvatar || this.npcAvatar || this.budgeted.size || this.flagged.size) return false;
    return !(this.coins.length || this.bars.length || this.piles.length || this.floats.length);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      if (this.camZoomF !== 1) this.restoreCamera();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    if (this.nextTick === 0) this.nextTick = this.now;
    this.ensureLayers();
    this.ensureAvatars();
    this.applyMoneyFlags();
    this.updateCamera(delta);
    this.tickMarket();
    this.tickCoins(dt);
    this.tickLoans();
    this.tickInsurance();
    this.tickRain();
    this.tickPiles();
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (s.pickUntil > 0 && this.now >= s.pickUntil) s.pickUntil = 0;
    }
    this.floats = this.floats.filter((fl) => this.now - fl.born < 1100);
    this.relabelBars();
    this.draw();
    this.updateAvatars(delta);
  }

  /** An Economy body's health is money: uncapped, and its bar drawn as a money bar. */
  private applyMoneyFlags(): void {
    const next = new Set<Fighter>();
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!f || !this.isEconomy(owner)) continue;
      f.uncappedHp = true;
      f.moneyPerHp = this.perHp(owner);
      next.add(f);
    }
    for (const f of this.flagged) if (!next.has(f)) { f.uncappedHp = false; f.moneyPerHp = 0; }
    this.flagged = next;
  }

  /** The tray: invest level and prices, mortgages left, foreclosed slots. */
  private relabelBars(): void {
    if (!this.isEconomy('player')) { this.barsSig = ''; return; }
    const s = this.side('player');
    const parts = [s.invest, s.pickUntil > 0 ? 1 : 0, ...[...s.mortgages].map(([k, v]) => `${k}${v}`), ...s.lost].join('|');
    if (parts === this.barsSig) return;
    this.barsSig = parts;
    this.api.abilityBars.forEach((bar) => {
      const ab = economyElement.abilities.find((a) => a.id === bar.abilityId);
      if (!ab) return;
      let name = ab.name;
      if (ab.id === ECO_ID.click) name += ` (${money(this.tossCost('player'))})`;
      if (ab.id === ECO_ID.e) name += s.invest >= MAX_INVEST ? ' MAX' : ` Lv${s.invest} (${money(investCost(s.invest))})`;
      if (ab.id === ECO_ID.r && s.pickUntil > 0) name = 'Mortgage: press a key';
      const slot = SLOT_OF[ab.id];
      if (slot && s.lost.has(slot)) name = `${ab.name} — FORECLOSED`;
      else if (slot && s.mortgages.has(slot)) name += ` [M${s.mortgages.get(slot)}]`;
      bar.lbl?.setText(`${ab.displayKey}  ${name}`);
    });
  }

  // ── Camera: the strip for the stock board ──────────────────────────────────

  private signalInFight(): boolean {
    return this.api.elementId === 'signal' || (!this.api.isInvasion && this.api.npcElementId === 'signal');
  }

  /** Where the board's strip begins above the arena (screen-logical y, negative). */
  private stripTop(): number { return -(this.signalInFight() ? SIGNAL_STRIP : 0) - STRIP; }

  private updateCamera(delta: number): void {
    const cam = this.api.scene.cameras.main;
    if (!cam) return;
    if (this.camRef !== cam) { this.camRef = cam; this.camZoomF = 1; }
    const H = this.api.height;
    const under = this.signalInFight() ? H + SIGNAL_STRIP : H;
    const goal = this.anyEconomy() ? under / (under + STRIP) : 1;
    if (this.camZoomF === goal) return;
    const k = 1 - Math.exp(-(delta / 1000) * 5);
    let zf = this.camZoomF + (goal - this.camZoomF) * k;
    if (Math.abs(goal - zf) < 0.002) zf = goal;
    // Zoom about the bottom edge: the arena and the HUD shrink together and the room opens on top.
    // Signal's TV zooms about the same edge: leave the origin to it while it is in the fight.
    if (zf !== 1) cam.setOrigin(0.5, 1);
    else if (!this.signalInFight()) cam.setOrigin(0.5, 0.5);
    cam.setZoom((cam.zoom / this.camZoomF) * zf);
    this.camZoomF = zf;
    this.api.scene.input.activePointer.updateWorldPoint(cam);
  }

  private restoreCamera(): void {
    const cam = this.api.scene.cameras?.main;
    if (cam && cam === this.camRef && this.camZoomF !== 1) {
      cam.setZoom(cam.zoom / this.camZoomF);
      if (!this.signalInFight()) cam.setOrigin(0.5, 0.5);
    }
    this.camZoomF = 1;
    this.camRef = null;
  }

  // ── The board's layout (screen-logical) ────────────────────────────────────

  private panelRect(i: number): { x: number; y: number; w: number; h: number } {
    const W = this.api.width;
    const left = 200, gap = 12;
    const w = (W - left - 20 - gap * 2) / 3;
    return { x: left + i * (w + gap), y: this.stripTop() + 10, w, h: STRIP - 22 };
  }

  private buttonRect(i: number, buy: boolean): { x: number; y: number; w: number; h: number } {
    const p = this.panelRect(i);
    const w = 44, h = 18;
    return { x: p.x + p.w - (buy ? 2 * w + 10 : w + 6), y: p.y + p.h - h - 6, w, h };
  }

  private boardRect(): { x: number; y: number; w: number; h: number } {
    return { x: 8, y: this.stripTop() + 4, w: this.api.width - 16, h: STRIP - 10 };
  }

  private inRect(px: number, py: number, r: { x: number; y: number; w: number; h: number }): boolean {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private text(x: number, y: number, s: string, o: { size?: number; color?: string; ox?: number; oy?: number; world?: boolean; bold?: boolean } = {}): void {
    let t = this.texts[this.textsUsed];
    if (!t) {
      t = this.api.scene.add.text(0, 0, '', { fontFamily: 'Arial', fontSize: '11px', color: '#ffffff' });
      this.texts.push(t);
    }
    this.textsUsed++;
    t.setScrollFactor(o.world ? 1 : 0).setDepth(o.world ? 9.1 : 9.35);
    t.setFontSize(o.size ?? 11);
    t.setFontStyle(o.bold ? 'bold' : '');
    t.setColor(o.color ?? '#ffffff');
    t.setOrigin(o.ox ?? 0, o.oy ?? 0);
    t.setText(s).setPosition(x, y).setVisible(true).setAlpha(1);
  }

  private draw(): void {
    const gg = this.groundGfx, ag = this.airGfx, ug = this.uiGfx;
    if (!gg || !ag || !ug) return;
    gg.clear(); ag.clear(); ug.clear();
    this.textsUsed = 0;
    const now = this.now;

    // Rain areas and the coin piles on the floor.
    for (const owner of BOTH) {
      const r = this.side(owner).rain;
      if (!r) continue;
      const k = Phaser.Math.Clamp((r.until - now) / RAIN_MS, 0, 1);
      gg.lineStyle(2, this.col(owner)(EC.gold), 0.25 + 0.35 * k);
      gg.strokeEllipse(r.x, r.y, RAIN_R * 2, RAIN_R * 1.6);
      gg.fillStyle(this.col(owner)(EC.gold), 0.06 * k);
      gg.fillEllipse(r.x, r.y, RAIN_R * 2, RAIN_R * 1.6);
    }
    for (const p of this.piles) {
      const left = PILE_MS - (now - p.born);
      const a = left < 1500 ? (Math.sin(now / 60) > 0 ? 0.9 : 0.35) : 1;
      drawCoinPile(gg, this.col(p.owner), p.x, p.y, this.t, a);
    }
    for (const b of this.bars) {
      const k = 1 - Phaser.Math.Clamp((b.land - now) / BAR_WARN, 0, 1);
      drawDropMark(gg, this.col(b.owner), b.x, b.y, splashOf(this.fighter(b.owner), 16), k);
      // The bar falls from high above its mark.
      drawGoldBar(ag, this.col(b.owner), b.x, b.y - (1 - k) * 260, 1.1, 0.4 + 0.6 * k);
    }
    for (const c of this.coins) drawCoin(ag, this.col(c.owner), c.x, c.y, COIN_R + Math.min(2, c.lv * 0.4), c.spin, c.lv);

    // Money over each Economy's head, and the floating payouts.
    for (const owner of BOTH) {
      if (!this.isEconomy(owner)) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) continue;
      const m = this.moneyOf(owner);
      this.text(f.x, f.y - 52, money(m), { size: 11, color: m < 200_000 ? '#ff7a7a' : '#ffe066', ox: 0.5, oy: 1, world: true, bold: true });
      const s = this.side(owner);
      if (s.loanDue > now) {
        this.text(f.x, f.y + 26, `LOAN ${Math.ceil((s.loanDue - now) / 1000)}s`, { size: 9, color: '#ff9a7a', ox: 0.5, world: true, bold: true });
      }
      if (owner === 'player' && s.qDownAt >= 0) {
        this.text(f.x, f.y - 66, `STAKE ${money(this.stakeFor(now - s.qDownAt))}`, { size: 11, color: '#fff1b0', ox: 0.5, oy: 1, world: true, bold: true });
      }
    }
    for (const fl of this.floats) {
      const k = (now - fl.born) / 1100;
      this.text(fl.x, fl.y - k * 26, fl.text, { size: 11, color: fl.color, ox: 0.5, oy: 1, world: true, bold: true });
      this.texts[this.textsUsed - 1].setAlpha(1 - k * k);
    }

    if (this.anyEconomy()) this.drawBoard(ug);
    for (let i = this.textsUsed; i < this.texts.length; i++) this.texts[i].setVisible(false);
  }

  private drawBoard(g: Phaser.GameObjects.Graphics): void {
    const b = this.boardRect();
    g.fillStyle(EC.board, 0.97);
    g.fillRoundedRect(b.x, b.y, b.w, b.h, 8);
    g.lineStyle(2, EC.boardEdge, 1);
    g.strokeRoundedRect(b.x, b.y, b.w, b.h, 8);
    // A ticker of who is who on the left.
    this.text(b.x + 12, b.y + 8, 'STOCK EXCHANGE', { size: 12, color: '#ffe066', bold: true });
    let y = b.y + 28;
    for (const owner of BOTH) {
      if (!this.isEconomy(owner)) continue;
      const s = this.side(owner);
      const who = owner === 'player' ? 'YOU' : 'THEM';
      this.text(b.x + 12, y, `${who}  ${money(this.moneyOf(owner))}`, { size: 11, color: owner === 'player' ? '#9fe8a8' : '#ff9a9a', bold: true });
      y += 15;
      const bits: string[] = [`stocks ${money(this.portfolio(owner))}`];
      if (this.now < s.insuredUntil) bits.push(`insured ${Math.ceil((s.insuredUntil - this.now) / 1000)}s`);
      this.text(b.x + 12, y, bits.join(' · '), { size: 9, color: '#b8c4d8' });
      y += 18;
    }
    const mine = this.isEconomy('player');
    for (let i = 0; i < 3; i++) this.drawPanel(g, i, mine);
  }

  private drawPanel(g: Phaser.GameObjects.Graphics, i: number, mine: boolean): void {
    const p = this.panelRect(i);
    const st = STOCKS[i];
    g.fillStyle(EC.grid, 0.8);
    g.fillRoundedRect(p.x, p.y, p.w, p.h, 5);
    const h = this.history[i];
    const price = this.price(i);
    const avg = this.average(i);
    const up = h.length < 2 || h[h.length - 1] >= h[Math.max(0, h.length - 9)];
    // The chart.
    const cx = p.x + 6, cy = p.y + 22, cw = p.w - 12, ch = p.h - 52;
    g.lineStyle(1, EC.boardEdge, 0.7);
    for (let k = 0; k <= 2; k++) g.lineBetween(cx, cy + (ch * k) / 2, cx + cw, cy + (ch * k) / 2);
    if (h.length > 1) {
      let lo = Infinity, hi = -Infinity;
      for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      const span = Math.max(hi - lo, hi * 0.08);
      const yOf = (v: number): number => cy + ch - ((v - lo) / span) * ch;
      g.lineStyle(2, st.color, 1);
      g.beginPath();
      h.forEach((v, k) => {
        const x = cx + (k / (HISTORY - 1)) * cw;
        if (k === 0) g.moveTo(x, yOf(v)); else g.lineTo(x, yOf(v));
      });
      g.strokePath();
      const lx = cx + ((h.length - 1) / (HISTORY - 1)) * cw;
      g.fillStyle(up ? EC.green : EC.red, 1);
      g.fillCircle(lx, yOf(h[h.length - 1]), 3);
    }
    const pct = ((price - avg) / avg) * 100;
    this.text(p.x + 6, p.y + 4, st.name, { size: 12, color: '#' + st.color.toString(16).padStart(6, '0'), bold: true });
    this.text(p.x + p.w - 6, p.y + 4, `${money(price)} ${pct >= 0 ? '▲' : '▼'}${Math.abs(pct).toFixed(0)}%`, { size: 11, color: up ? '#5cf08a' : '#ff6a6a', ox: 1, bold: true });
    // Holdings.
    const held: string[] = [];
    if (this.isEconomy('player')) held.push(`you ${this.side('player').shares[i]}`);
    if (this.isEconomy('npc')) held.push(`them ${this.side('npc').shares[i]}`);
    this.text(p.x + 6, p.y + p.h - 22, held.join(' · '), { size: 10, color: '#c8d0e0' });
    if (!mine) return;
    for (const buy of [true, false]) {
      const r = this.buttonRect(i, buy);
      const on = buy ? this.canBuy('player', i) : this.side('player').shares[i] > 0;
      g.fillStyle(buy ? 0x1f7a3e : 0x8a2a2a, on ? 1 : 0.35);
      g.fillRoundedRect(r.x, r.y, r.w, r.h, 4);
      this.text(r.x + r.w / 2, r.y + r.h / 2, buy ? 'BUY' : 'SELL', { size: 10, color: on ? '#ffffff' : '#9aa0aa', ox: 0.5, oy: 0.5, bold: true });
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  /** Presses on the board trade (for the Economy player) and never fire. */
  capturesPointer(pointer: Phaser.Input.Pointer): boolean {
    if (!this.anyEconomy() || this.camZoomF === 1) { this.boardDown = this.pressOnBoard = false; return false; }
    const down = pointer.leftButtonDown();
    const pressed = down && !this.boardDown;
    this.boardDown = down;
    const cam = this.api.scene.cameras.main;
    const sx = pointer.worldX - (cam?.scrollX ?? 0), sy = pointer.worldY - (cam?.scrollY ?? 0);
    if (pressed) {
      this.pressOnBoard = this.inRect(sx, sy, this.boardRect());
      if (this.pressOnBoard && this.isEconomy('player') && this.alive(this.api.player)) {
        for (let i = 0; i < 3; i++) {
          for (const buy of [true, false]) {
            if (!this.inRect(sx, sy, this.buttonRect(i, buy))) continue;
            if (!this.trade('player', i, buy)) Sfx.play('ui-denied', { volume: 0.3 });
          }
        }
      }
    }
    if (!down) {
      const was = this.pressOnBoard;
      this.pressOnBoard = false;
      return was;
    }
    return this.pressOnBoard;
  }

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isEconomy('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const s = this.side('player');
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const deny = (): void => { Sfx.play('ui-denied', { volume: 0.3 }); };
    const { eKey, rKey, fKey, qKey } = this.api;
    const down = pointer.leftButtonDown();
    const pressed = down && !s.ptrWasDown;
    s.ptrWasDown = down;
    const picking = s.pickUntil > 0;

    // R: tap for the loan, hold to choose an ability to mortgage.
    if (just(rKey)) s.rDownAt = this.now;
    if (s.rDownAt >= 0 && rKey.isDown && this.now - s.rDownAt >= HOLD_MS) {
      s.rDownAt = -1;
      s.pickUntil = this.now + PICK_MS;
      Sfx.play('ui-open', { volume: 0.4 });
    }
    if (s.rDownAt >= 0 && !rKey.isDown) {
      s.rDownAt = -1;
      if (this.rReady('player')) p.castAbility(ECO_ID.r, ctx()); else deny();
    }

    if (picking) {
      const pick = (slot: Slot): void => {
        if (s.lost.has(slot) || s.mortgages.has(slot)) deny(); else this.mortgage('player', slot);
      };
      if (pressed) pick('click');
      else if (just(eKey)) pick('e');
      else if (just(fKey)) pick('f');
      else if (just(qKey)) pick('q');
      return;
    }

    if (down && this.clickReady('player')) p.castAbility(ECO_ID.click, ctx());
    else if (pressed && !this.clickReady('player') && !this.slotUsable('player', 'click')) deny();

    if (just(eKey)) {
      if (this.eReady('player')) p.castAbility(ECO_ID.e, ctx()); else deny();
    }
    if (just(fKey)) {
      if (this.fReady('player')) p.castAbility(ECO_ID.f, ctx()); else deny();
    }
    // Q: hold to raise the stake, release to cast at the cursor.
    if (just(qKey)) {
      if (this.qReady('player')) s.qDownAt = this.now; else deny();
    }
    if (s.qDownAt >= 0 && !qKey.isDown) {
      s.stake = this.stakeFor(this.now - s.qDownAt);
      s.qDownAt = -1;
      if (this.qReady('player')) p.castAbility(ECO_ID.q, ctx()); else deny();
    }
  }

  cancelCharges(f: Fighter): string[] {
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f) continue;
      const s = this.side(owner);
      if (s.qDownAt >= 0) { s.qDownAt = -1; return ['Trickle Down Economics']; }
    }
    return [];
  }

  getBarRatio(abilityId: string, time: number): number | null {
    if (!this.isEconomy('player')) return null;
    const s = this.side('player');
    const slot = SLOT_OF[abilityId];
    if (slot && s.lost.has(slot)) return 0;
    const r = (key: string, ms: number): number => Phaser.Math.Clamp(1 - ((s.readyAt[key] ?? 0) - time) / ms, 0, 1);
    switch (abilityId) {
      case ECO_ID.click: return this.canAfford('player', this.tossCost('player')) ? r('click', CLICK_CD) : 0;
      case ECO_ID.e: return s.invest >= MAX_INVEST && !s.mortgages.has('e') ? 1 : r('e', INVEST_CD);
      case ECO_ID.r: return s.loanDue > time ? (s.loanDue - time) / LOAN_MS : r('r', LOAN_CD);
      case ECO_ID.f: return s.insuredUntil > time ? (s.insuredUntil - time) / this.insureMs('player') : r('f', INSURE_CD);
      case ECO_ID.q: return s.qDownAt >= 0 ? Math.min(1, (time - s.qDownAt) / (STAKE_STEP_MS * (STAKES.length - 1))) : null;
    }
    return null;
  }

  /** Online pseudo-casts, all `ecn-`. They describe the sender's Economy (our npc). */
  replayNet(id: string): boolean {
    if (!id.startsWith('ecn-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const s = this.side('npc');
    switch (head) {
      case 'ecn-b':
        this.bars.push({ owner: 'npc', x: this.mx(n(0)), y: n(1), land: this.now + BAR_WARN });
        break;
      case 'ecn-pk': {
        const x = this.mx(n(0)), y = n(1);
        const i = this.piles.findIndex((p) => p.owner === 'npc' && Math.hypot(p.x - x, p.y - y) < 20);
        if (i >= 0) this.piles.splice(i, 1);
        break;
      }
      case 'ecn-st': {
        const i = Phaser.Math.Clamp(Math.round(n(0)), 0, 2);
        this.settle('npc', i, Phaser.Math.Clamp(Math.round(n(1)), 0, this.maxShares('npc')));
        break;
      }
      case 'ecn-mg': {
        const slot = rest[0] as Slot;
        if (slot === 'click' || slot === 'e' || slot === 'f' || slot === 'q') this.mortgage('npc', slot);
        break;
      }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every check kit-side:
  //   Insurance → Trickle Down: the stake is paid out of what is left of the insurance cap, so the
  //     bot insures first and casts the rain while covered (`npcInsuredStake`).
  //   Stocks → Trickle Down: the rain sells every share first, so a rich portfolio at a high price
  //     makes the bot rain sooner (`portfolio`).
  //   Stocks: it buys a stock trading well under its average and sells one well over (`npcStockTrade`).
  //   Self-Invest → mortgage: once maxed, E costs nothing and does nothing, so the bot mortgages it
  //     and presses it five times for $150k (`npcMortgageE`).
  //   Loan → survival: it borrows only when it can still afford the repayment (`npcLoanSafe`).
  //   Coin piles: it walks over its own rain's coins to take the money back (`npcPileSpot`).

  /** The stake the bot can rain with now, paid for by insurance where possible. Side-effect free. */
  npcInsuredStake(): number {
    const spare = this.moneyOf('npc') - FLOOR - 250_000 + this.insuranceLeft('npc') + this.portfolio('npc');
    if (spare >= STAKES[2]) return STAKES[2];
    if (spare >= STAKES[1]) return STAKES[1];
    return spare >= STAKES[0] ? STAKES[0] : 0;
  }

  /** A trade worth making, or null. Side-effect free. */
  npcStockTrade(): { i: number; buy: boolean } | null {
    const s = this.side('npc');
    const trader = this.focus('npc', 'trader');
    for (let i = 0; i < 3; i++) {
      const p = this.prices[i], avg = this.average(i);
      if (trader && s.shares[i] > 0 && p >= s.paid[i] * TRADER_PROFIT && this.now >= s.tradeCoinAt) return { i, buy: false };
      if (!trader && s.shares[i] > 0 && p > avg * 1.12) return { i, buy: false };
    }
    if (this.moneyOf('npc') < 450_000) return null;
    let best = -1, bestDip = trader ? 0.95 : 0.88;
    for (let i = 0; i < 3; i++) {
      const dip = this.prices[i] / this.average(i);
      if (dip < bestDip && this.canBuy('npc', i)) { bestDip = dip; best = i; }
    }
    return best >= 0 ? { i: best, buy: true } : null;
  }

  /** E is maxed and free money once mortgaged. Side-effect free. */
  npcMortgageE(): boolean {
    const s = this.side('npc');
    return s.invest >= MAX_INVEST && !s.mortgages.has('e') && !s.lost.has('e');
  }

  /** The loan can be paid back with room to spare. Side-effect free. */
  npcLoanSafe(): boolean {
    // Leverage borrows to hit harder: all it must keep back is the interest.
    if (this.focus('npc', 'leverage')) return this.moneyOf('npc') + this.portfolio('npc') > LEV_INTEREST + 250_000;
    return this.moneyOf('npc') + this.portfolio('npc') > LOAN + INTEREST + 250_000 && this.moneyOf('npc') < 700_000;
  }

  /** The nearest coin pile of ours. Side-effect free. */
  npcPileSpot(): { x: number; y: number } | null {
    const f = this.fighter('npc');
    let best: Pile | null = null;
    let bd = 260;
    for (const p of this.piles) {
      if (p.owner !== 'npc') continue;
      const d = Math.hypot(p.x - f.x, p.y - f.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best ? { x: best.x, y: best.y } : null;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc');
    const tgt = b.target;
    const now = this.now;

    if (!b.skipSpecials) {
      // Rain, insured first.
      const stake = this.npcInsuredStake();
      if (this.qReady('npc') && stake > 0 && b.dist < 520) {
        if (now >= s.insuredUntil && this.fReady('npc')) { const c = cast(ECO_ID.f); if (c) return c; }
        if (now < s.insuredUntil || this.portfolio('npc') > 150_000 || !this.fReady('npc')) {
          s.stake = stake;
          const c = cast(ECO_ID.q, tgt.x, tgt.y);
          if (c) return c;
          s.stake = STAKES[0];
        }
      }
      // Insure when the hits are coming in.
      if (this.fReady('npc') && now >= s.insuredUntil && b.hpRatio < 0.6 && b.dist < 260) { const c = cast(ECO_ID.f); if (c) return c; }
      if (this.npcMortgageE()) this.mortgage('npc', 'e');
      if (s.mortgages.has('e') && s.invest >= MAX_INVEST && this.eReady('npc')) { const c = cast(ECO_ID.e); if (c) return c; }
      if (s.invest < MAX_INVEST && this.eReady('npc') && this.moneyOf('npc') - investCost(s.invest) > 550_000) { const c = cast(ECO_ID.e); if (c) return c; }
      if (this.rReady('npc') && this.npcLoanSafe() && (b.hpRatio < 0.55 || (this.focus('npc', 'leverage') && b.dist < COIN_RANGE))) { const c = cast(ECO_ID.r); if (c) return c; }
      const tr = this.npcStockTrade();
      if (tr && Math.random() < 0.25) this.trade('npc', tr.i, tr.buy);
    }

    const pile = this.npcPileSpot();
    if (pile && !s.rain) b.moveToward(pile.x, pile.y, 4);
    else if (b.dist < 200) {
      const a = Math.atan2(b.self.y - tgt.y, b.self.x - tgt.x) + 0.5;
      b.moveToward(b.self.x + Math.cos(a) * 120, b.self.y + Math.sin(a) * 120, 10);
    } else if (b.dist > COIN_RANGE - 80) b.moveToward(tgt.x, tgt.y, 300);
    else {
      const a = Math.atan2(tgt.y - b.self.y, tgt.x - b.self.x) + Math.PI / 2 * (Math.sin(this.t * 0.6) > 0 ? 1 : -1);
      b.moveToward(b.self.x + Math.cos(a) * 80, b.self.y + Math.sin(a) * 80, 10);
    }

    // Coins only when they are likely to land: every miss is money thrown away.
    if (this.clickReady('npc') && b.dist < COIN_RANGE - 60 && (b.hpRatio > 0.2 || b.dist < 260)) return cast(ECO_ID.click, b.aimX, b.aimY);
    return null;
  }
}

