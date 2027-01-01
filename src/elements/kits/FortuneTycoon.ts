/**
 * Gold's tycoon — the simulation, with no drawing in it.
 *
 * A strip of machinery along the top of the screen: droppers on the left let pieces of ore fall
 * onto a conveyor, the conveyor carries them right through whatever upgraders have been built
 * over it, and the refiner at the far end turns each piece into gold. Everything is bought on
 * pads (the next dropper, the next upgrader, the next refiner level), and when all eight have
 * been bought the tycoon is *complete* — the condition Rebirth (Q) waits for.
 *
 * The class is a plain state machine in strip-local coordinates (origin at the strip's top-left
 * corner), so the arena kit and the codex previews run exactly the same one. It pays out through
 * the callbacks handed to `update`; it never touches a purse itself.
 *
 * Gold's mastery, the Battle Pass (`FortunePass`), bolts on machines of its own (`machines`): they
 * stand in the gaps, on the roof and in the pad row, and like the glory machines survive a rebirth.
 */

import {
  CANNON_PIECES, CAT_CHANCE, CAT_MULT, COUPON_OFF, GOOSE_MS, GOOSE_VALUE, JET_BELT, METEOR_MS, METEOR_VALUE,
  MINER_CHANCE, OVERCLOCK_STEP, PORTAL_CHANCE, POLISH_STEP, PassMachine, TESLA_FLAT, TESLA_MS, VAULT_MS, mk,
} from './FortunePass';

/** The eight things gold buys. All eight bought = complete. */
export type PartId = 'drop2' | 'drop3' | 'drop4' | 'up1' | 'up2' | 'up3' | 'ref2' | 'ref3';
/** Q+ Golden Glory: the six machines a rebirth can leave behind. */
export type GloryId = 'midas' | 'drill' | 'dragon' | 'tunnel' | 'shredder' | 'furnace';
export type DropperId = 'base' | 'drop2' | 'drop3' | 'drop4' | 'midas' | 'drill';
export type UpgraderId = 'up1' | 'up2' | 'up3' | 'dragon' | 'tunnel';
export type OreKind = 'ore' | 'big' | 'midas' | 'drill' | 'egg' | 'meteor';
/** A pad is one of the eight parts, or the Click+ shard pad under the first dropper. */
export type PadId = PartId | 'shard';

export const PARTS: PartId[] = ['drop2', 'drop3', 'drop4', 'up1', 'up2', 'up3', 'ref2', 'ref3'];
export const GLORIES: GloryId[] = ['midas', 'drill', 'dragon', 'tunnel', 'shredder', 'furnace'];

/** Each chain is bought in order; only the next link of each shows a pad. */
const CHAINS: PartId[][] = [['drop2', 'drop3', 'drop4'], ['up1', 'up2', 'up3'], ['ref2', 'ref3']];

export const PART_PRICE: Record<PartId, number> = {
  drop2: 6, drop3: 12, drop4: 26,
  up1: 8, up2: 16, up3: 32,
  ref2: 20, ref3: 40,
};
/** Click+: the first dropper tripled. Paid in real shards, not gold. */
export const SHARD_PAD_PRICE = 10;
export const SHARD_DROPPER_MULT = 3;

export const PART_NAME: Record<PartId, string> = {
  drop2: 'Dropper', drop3: 'Dropper', drop4: 'Heavy Dropper',
  up1: 'Upgrader', up2: 'Upgrader', up3: 'Multiplier',
  ref2: 'Refiner II', ref3: 'Refiner III',
};
export const GLORY_NAME: Record<GloryId, string> = {
  midas: 'Midas Dropper', drill: 'Mega Drill', dragon: 'Dragon Upgrader',
  tunnel: 'Tunnel of Fortune', shredder: 'Shredder', furnace: 'Flaming Furnace',
};

// ── Layout (strip-local pixels) ──────────────────────────────────────────────
export const TYCOON_W = 456;
export const TYCOON_H = 80;
/** The top face of the belt: ore rides with its centre this far down. */
export const BELT_Y = 44;
export const BELT_X0 = 12;
/** Where the belt runs into the refiner's mouth. */
export const BELT_X1 = 404;
export const REFINER_X = 428;
/** Pads sit in a row under the belt. */
export const PAD_Y = 66;
export const PAD_W = 30;
export const PAD_H = 16;
/** A dropper's spout is this far above the belt. */
export const SPOUT_Y = 24;

export const DROPPER_X: Record<DropperId, number> = {
  base: 28, drop2: 60, drop3: 92, drop4: 124, midas: 156, drill: 188,
};
export const UPGRADER_X: Record<UpgraderId, number> = {
  up1: 228, up2: 262, up3: 296, dragon: 334, tunnel: 372,
};

// Battle Pass machines: the goose walks the roof over the droppers, the rest stand still.
export const GOOSE_X0 = 24;
export const GOOSE_X1 = 200;
const GOOSE_SPEED = 26;
export const MINER_X = 206;
export const CAT_X = 340;
export const VAULT_X = 378;
export const TESLA_X = 396;
export const CANNON_X = 414;
/** The first upgraders' worth of a rebirth that Head Start leaves standing. */
export const HEAD_START: PartId[] = ['drop2', 'drop3', 'up1'];

// ── Numbers ──────────────────────────────────────────────────────────────────
export const BELT_SPEED = 78;
const FALL_MS = 160;
/** The first dropper, and the two bought after it: one piece worth 1 gold every 2 seconds. */
export const DROP_MS = 2000;
export const DROP_VALUE = 1;
/** The heavy dropper: slower, and worth more. */
export const HEAVY_MS = 5000;
export const HEAVY_VALUE = 5;
/** Midas Dropper: one piece on the belt at a time, and it is worth a great deal. */
export const MIDAS_VALUE = 14;
const MIDAS_REARM_MS = 500;
/** Mega Drill: a near-constant stream of grit. Flat upgraders add only a share to a piece this small. */
export const DRILL_MS = 400;
export const DRILL_VALUE = 0.2;
export const DRILL_FLAT_SHARE = 0.25;
/** Life-support (Click+): droppers run at three quarters speed. */
export const LIFE_SUPPORT_RATE = 0.75;

export const FLAT_BONUS = 1;
export const MULT_BONUS = 1.5;
export const DRAGON_MULT = 3;
export const DRAGON_BURN_CHANCE = 0.25;
export const TUNNEL_FLAT = 2;
export const TUNNEL_MULT = 1.25;
export const REFINER_MULT = [1, 1.25, 1.5];
/** Shredder: a piece nothing has upgraded is worth this many times as much. */
export const SHREDDER_RAW_MULT = 3;
/** Flaming Furnace: every piece fed in heats it; heat is bonus value, and it cools on its own. */
export const FURNACE_HEAT_PER_ORE = 0.1;
export const FURNACE_COOL_PER_SEC = 0.06;
export const FURNACE_MAX_BONUS = 1;

export interface Ore {
  kind: OreKind;
  x: number;
  /** ms since it left the spout; it rides the belt once this passes the fall time. */
  age: number;
  value: number;
  /** Nothing has upgraded it yet (the Shredder's condition). */
  raw: boolean;
  /** How many upgraders have touched it — drives how bright it is drawn. */
  tier: number;
  /** Upgraders already passed, by x, so each touches a piece once. */
  passed: number;
  seed: number;
  /** Battle Pass: the miner has had his swing at it, and the portal has sent it round once. */
  mined?: boolean;
  looped?: boolean;
}

export interface TycoonPad {
  id: PadId;
  x: number;
  y: number;
  price: number;
  currency: 'gold' | 'shards';
  name: string;
}

export interface TycoonEvents {
  /** A piece reached the refiner: `value` gold (or health, on life-support) at strip-local x. */
  paid(value: number): void;
  /** Visual hooks, all optional. */
  dropped?(id: DropperId): void;
  upgraded?(id: UpgraderId, ore: Ore): void;
  burned?(x: number): void;
  /** Battle Pass: the vault's interest is due, the cannon is loaded, the cat's paw came up. */
  interest?(): void;
  cannon?(): void;
  jackpot?(value: number): void;
}

export class Tycoon {
  owned = new Set<PartId>();
  glory = new Set<GloryId>();
  /** Click+: the shard pad has been paid for. Like the glory machines, it survives a rebirth. */
  shardDropper = false;
  lifeSupport = false;
  /** How fast every dropper runs; a focus changes it. */
  rate = 1;
  ores: Ore[] = [];
  /** Flaming Furnace heat, 0–1. */
  heat = 0;
  /** ms until each dropper's next piece. */
  private clocks: Partial<Record<DropperId, number>> = {};
  /** Flashes for the painter, 0–1, decaying. */
  dropFlash: Partial<Record<DropperId, number>> = {};
  upFlash: Partial<Record<UpgraderId, number>> = {};
  refineFlash = 0;
  private seed = 1;

  // ── Battle Pass ──
  /** Pass machines by level; absent = not built. */
  machines: Partial<Record<PassMachine, number>> = {};
  jet = false;
  coupon = false;
  overclocks = 0;
  polishes = 0;
  gooseX = GOOSE_X0;
  gooseDir: 1 | -1 = 1;
  /** Flashes for the painter, 0–1, decaying. */
  passFlash: Partial<Record<PassMachine, number>> = {};
  /** Pieces the cannon has been fed since it last fired. */
  cannonLoad = 0;
  private passClocks: Partial<Record<PassMachine, number>> = {};

  /** Rebirth: everything gold bought is gone. The glory machines and the shard dropper stay. */
  rebirth(keepDroppers = false, headStart = false): void {
    for (const id of [...this.owned]) if (!keepDroppers || !id.startsWith('drop')) this.owned.delete(id);
    if (headStart) for (const id of HEAD_START) this.owned.add(id);
    this.ores = [];
    this.clocks = {};
    this.heat = 0;
  }

  level(id: PassMachine): number { return this.machines[id] ?? 0; }
  get beltSpeed(): number { return BELT_SPEED * (this.jet ? JET_BELT : 1); }
  price(id: PartId): number { return Math.max(1, Math.round(PART_PRICE[id] * (this.coupon ? 1 - COUPON_OFF : 1))); }

  get refinerLevel(): number { return this.owned.has('ref3') ? 3 : this.owned.has('ref2') ? 2 : 1; }
  get complete(): boolean { return this.owned.size >= PARTS.length; }
  /** 0–1: how much of the tycoon has been bought. */
  get progress(): number { return this.owned.size / PARTS.length; }

  droppers(): DropperId[] {
    const out: DropperId[] = ['base'];
    for (const id of ['drop2', 'drop3', 'drop4'] as const) if (this.owned.has(id)) out.push(id);
    if (this.glory.has('midas')) out.push('midas');
    if (this.glory.has('drill')) out.push('drill');
    return out;
  }

  upgraders(): UpgraderId[] {
    const out: UpgraderId[] = [];
    for (const id of ['up1', 'up2', 'up3'] as const) if (this.owned.has(id)) out.push(id);
    if (this.glory.has('dragon')) out.push('dragon');
    if (this.glory.has('tunnel')) out.push('tunnel');
    return out;
  }

  /** The pads showing right now: the next link of each chain, and the shard pad if it is offered. */
  pads(shardPadOffered: boolean): TycoonPad[] {
    const out: TycoonPad[] = [];
    for (const chain of CHAINS) {
      const next = chain.find((id) => !this.owned.has(id));
      if (!next) continue;
      const x = next.startsWith('drop') ? DROPPER_X[next as DropperId]
        : next.startsWith('up') ? UPGRADER_X[next as UpgraderId] : REFINER_X;
      out.push({ id: next, x, y: PAD_Y, price: this.price(next), currency: 'gold', name: PART_NAME[next] });
    }
    if (shardPadOffered && !this.shardDropper) {
      out.push({ id: 'shard', x: DROPPER_X.base, y: PAD_Y, price: SHARD_PAD_PRICE, currency: 'shards', name: 'Triple Dropper' });
    }
    return out;
  }

  /** The cheapest gold pad on show, or null when the tycoon is complete. */
  cheapest(): TycoonPad | null {
    let best: TycoonPad | null = null;
    for (const p of this.pads(false)) if (!best || p.price < best.price) best = p;
    return best;
  }

  /** True if `id` is the next link of its chain. */
  canBuy(id: PartId): boolean {
    return this.pads(false).some((p) => p.id === id);
  }

  buy(id: PartId): void { this.owned.add(id); }

  private interval(id: DropperId): number {
    const base = id === 'drop4' ? HEAVY_MS : id === 'drill' ? DRILL_MS : DROP_MS;
    return base / ((this.lifeSupport ? LIFE_SUPPORT_RATE : 1) * this.rate * (1 + OVERCLOCK_STEP * this.overclocks));
  }

  private spawn(id: DropperId): void {
    const kind: OreKind = id === 'drop4' ? 'big' : id === 'midas' ? 'midas' : id === 'drill' ? 'drill' : 'ore';
    const value = id === 'drop4' ? HEAVY_VALUE
      : id === 'midas' ? MIDAS_VALUE
        : id === 'drill' ? DRILL_VALUE
          : DROP_VALUE * (id === 'base' && this.shardDropper ? SHARD_DROPPER_MULT : 1);
    this.push(kind, DROPPER_X[id], value);
    this.dropFlash[id] = 1;
  }

  /** One piece meets one upgrader. False when the Dragon ate it. */
  private upgrade(id: UpgraderId, o: Ore): boolean {
    const flat = o.kind === 'drill' ? DRILL_FLAT_SHARE : 1;
    switch (id) {
      case 'up1':
      case 'up2': o.value += FLAT_BONUS * flat; break;
      case 'up3': o.value *= MULT_BONUS; break;
      case 'tunnel': o.value = (o.value + TUNNEL_FLAT * flat) * TUNNEL_MULT; break;
      case 'dragon':
        if (Math.random() < DRAGON_BURN_CHANCE) return false;
        o.value *= DRAGON_MULT;
        break;
    }
    o.raw = false;
    o.tier++;
    return true;
  }

  /** What the refiner makes of a piece worth `o.value`. */
  refine(o: Ore): number {
    let v = o.value * REFINER_MULT[this.refinerLevel - 1] * (1 + POLISH_STEP * this.polishes);
    if (this.glory.has('shredder') && o.raw) v *= SHREDDER_RAW_MULT;
    if (this.glory.has('furnace')) v *= 1 + this.heat * FURNACE_MAX_BONUS;
    return v;
  }

  private push(kind: OreKind, x: number, value: number): Ore {
    this.seed = (this.seed * 16807) % 2147483647;
    const o: Ore = { kind, x, age: 0, value, raw: true, tier: 0, passed: 0, seed: this.seed % 997 };
    this.ores.push(o);
    return o;
  }

  /** True each time `id`'s clock comes round. Only ever asked of a machine that is built. */
  private due(id: PassMachine, every: number, dtMs: number): boolean {
    const left = (this.passClocks[id] ?? every) - dtMs;
    this.passClocks[id] = left > 0 ? left : left + every;
    if (left <= 0) this.passFlash[id] = 1;
    return left <= 0;
  }

  /** The pass machines that run on a clock. */
  private updateMachines(dtMs: number, ev: TycoonEvents): void {
    const dt = dtMs / 1000;
    for (const k of Object.keys(this.passFlash) as PassMachine[]) this.passFlash[k] = Math.max(0, (this.passFlash[k] ?? 0) - dt * 3);
    const goose = this.level('goose');
    if (goose) {
      this.gooseX += this.gooseDir * GOOSE_SPEED * dt;
      if (this.gooseX >= GOOSE_X1) { this.gooseX = GOOSE_X1; this.gooseDir = -1; }
      if (this.gooseX <= GOOSE_X0) { this.gooseX = GOOSE_X0; this.gooseDir = 1; }
      if (this.due('goose', GOOSE_MS, dtMs)) this.push('egg', this.gooseX, GOOSE_VALUE * mk(goose));
    }
    const meteor = this.level('meteor');
    if (meteor && this.due('meteor', METEOR_MS, dtMs)) {
      this.push('meteor', GOOSE_X0 + Math.random() * (GOOSE_X1 - GOOSE_X0), METEOR_VALUE * mk(meteor));
    }
    const tesla = this.level('tesla');
    if (tesla && this.due('tesla', TESLA_MS, dtMs)) {
      // The zap leaves a piece raw: it is not an upgrader, so the Shredder still wants it.
      for (const o of this.ores) {
        if (o.age < FALL_MS) continue;
        o.value += TESLA_FLAT * mk(tesla) * (o.kind === 'drill' ? DRILL_FLAT_SHARE : 1);
        o.tier++;
      }
    }
    if (this.level('vault') && this.due('vault', VAULT_MS, dtMs)) ev.interest?.();
  }

  /** The Hired Miner's swing at a piece going by: sometimes it comes away as two. */
  private mine(o: Ore): void {
    o.mined = true;
    if (Math.random() >= MINER_CHANCE * mk(this.level('miner'))) return;
    this.passFlash.miner = 1;
    const half = this.push(o.kind, o.x - 7, o.value);
    Object.assign(half, { age: FALL_MS, raw: o.raw, tier: o.tier, passed: o.passed, looped: o.looped, mined: true });
  }

  update(dtMs: number, ev: TycoonEvents): void {
    const dt = dtMs / 1000;
    this.updateMachines(dtMs, ev);
    for (const k of Object.keys(this.dropFlash) as DropperId[]) this.dropFlash[k] = Math.max(0, (this.dropFlash[k] ?? 0) - dt * 4);
    for (const k of Object.keys(this.upFlash) as UpgraderId[]) this.upFlash[k] = Math.max(0, (this.upFlash[k] ?? 0) - dt * 4);
    this.refineFlash = Math.max(0, this.refineFlash - dt * 4);
    this.heat = Math.max(0, this.heat - FURNACE_COOL_PER_SEC * dt);

    // Droppers.
    for (const id of this.droppers()) {
      if (id === 'midas') {
        // One piece at a time: the next is cut only after the last one is gone.
        if (this.ores.some((o) => o.kind === 'midas')) { this.clocks.midas = MIDAS_REARM_MS; continue; }
        const left = (this.clocks.midas ?? MIDAS_REARM_MS) - dtMs;
        if (left > 0) { this.clocks.midas = left; continue; }
        this.clocks.midas = MIDAS_REARM_MS;
        this.spawn('midas');
        ev.dropped?.('midas');
        continue;
      }
      let left = (this.clocks[id] ?? this.interval(id)) - dtMs;
      while (left <= 0) {
        left += this.interval(id);
        this.spawn(id);
        ev.dropped?.(id);
      }
      this.clocks[id] = left;
    }

    // The belt.
    const ups = this.upgraders();
    for (let i = this.ores.length - 1; i >= 0; i--) {
      const o = this.ores[i];
      o.age += dtMs;
      if (o.age < FALL_MS) continue;
      const from = o.x;
      o.x += this.beltSpeed * dt;
      if (!o.mined && this.level('miner') && o.x >= MINER_X) this.mine(o);
      let gone = false;
      for (let u = 0; u < ups.length; u++) {
        const id = ups[u];
        const ux = UPGRADER_X[id];
        const bit = 1 << Object.keys(UPGRADER_X).indexOf(id);
        if (o.passed & bit || from > ux || o.x < ux) continue;
        o.passed |= bit;
        this.upFlash[id] = 1;
        if (this.upgrade(id, o)) {
          ev.upgraded?.(id, o);
        } else {
          ev.burned?.(ux);
          gone = true;
          break;
        }
      }
      if (gone) { this.ores.splice(i, 1); continue; }
      if (o.x < BELT_X1) continue;
      // Second Pass: back to the start of the belt, and under every upgrader again. Once a piece.
      if (!o.looped && this.level('portal') && Math.random() < PORTAL_CHANCE) {
        Object.assign(o, { looped: true, x: BELT_X0 + 4, passed: 0 });
        this.passFlash.portal = 1;
        continue;
      }
      this.ores.splice(i, 1);
      if (this.glory.has('furnace')) this.heat = Math.min(1, this.heat + FURNACE_HEAT_PER_ORE);
      this.refineFlash = 1;
      let pays = this.refine(o);
      const cat = this.level('cat');
      if (cat && Math.random() < CAT_CHANCE * mk(cat)) {
        pays *= CAT_MULT;
        this.passFlash.cat = 1;
        ev.jackpot?.(pays);
      }
      ev.paid(pays);
      if (this.level('cannon')) {
        // Drill grit is a quarter of a load.
        this.cannonLoad += o.kind === 'drill' ? DRILL_FLAT_SHARE : 1;
        if (this.cannonLoad >= CANNON_PIECES) {
          this.cannonLoad = 0;
          this.passFlash.cannon = 1;
          ev.cannon?.();
        }
      }
    }
  }

  static falling(o: Ore): boolean { return o.age < FALL_MS; }

  /** Where a piece is drawn, strip-local: falling from the spout, then riding the belt. */
  static orePos(o: Ore): { x: number; y: number } {
    if (o.age >= FALL_MS) return { x: o.x, y: BELT_Y - 4 };
    const u = o.age / FALL_MS;
    // An egg falls from the roof the goose walks on, a meteor from well above it.
    const from = o.kind === 'egg' ? 4 : o.kind === 'meteor' ? -46 : SPOUT_Y;
    return { x: o.x + (o.kind === 'meteor' ? (1 - u) * 26 : 0), y: from + (BELT_Y - 4 - from) * u * u };
  }
}
