import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { BaseAvatar, ColorFn } from './ElementVisuals';
import {
  BLESSED_HEAL, CARD_MODS, CardModId, LASTING_USES_TAROT, MOD_BY_ID, SHARP_MULT, TAROT, TAROT_BY_ID, TWIN_DELAY_MS,
  TarotId, WEAVER_STARTERS, rollMods,
} from './FateCards';
import { FatePicker } from './FatePicker';
import type { FateFx } from './FateVisuals';
import {
  WEAVE, WeaverFx, WeaverShotKind, drawTarotCard, drawWeaverShot, modGlyph,
} from './WeaverVisuals';

/**
 * Fate Mastery — Fateweaver. A second way of playing Fate entirely: a deck you build during the
 * fight, one-use tarot cards, and karma, which is the price of everything good in it.
 *
 * The form keeps Fate's five ability ids (so cooldowns, sounds, the tray and online casts are
 * shared) and FateKit hands each one over while a side is in it. Owner-symmetric. A `mirror` side
 * is an online opponent's: it decides nothing itself and only plays out what the relays say.
 */

type Owner = 'player' | 'npc';

// ── Tuning ───────────────────────────────────────────────────────────────────
export const WEAVER_COOLDOWN_MS = 20000;
/** Cards the free draw fills you to, and the most you can hold at all. */
const HAND_FREE = 3;
const HAND_MAX = 5;
const FREE_DRAW_MS = 3750;
const MAX_KARMA = 100;
/** Karma for each thing that costs it. */
const K = { draw: 6, second: 15, mod: 5, modAgain: 22, purge: 18 };
/** Karma that comes off per point of damage taken. */
const KARMA_PER_DAMAGE = 0.6;
const KARMA_CRIT = 0.35;
const KARMA_HOMING_FROM = 25;
const KARMA_BOLT_FROM = 70;
const BOLT_DMG = 10;
const BOLT_RADIUS = 46;
const BOLT_WARN_MS = 650;
const CHOICE_MS = 8000;
const SECOND_PICK_MS = 2200;
const PURGE_MS = 12000;
const STARTER_MS = 12000;
const MOD_ROLL_MS = 620;
const SWIRL_MS = 1300;
const SWIRL_DMG = 9;
const PLAGUE_POWER = 1.35;
/** The bot stops drafting at this deck size: past it, the good cards come round too rarely. */
const BOT_DECK_MAX = 9;

const SERIF = 'Georgia, "Times New Roman", serif';
const CARD_W = 50;
const CARD_H = 70;
const GAP = 8;

interface WCard { uid: number; type: TarotId; mods: CardModId[]; uses: number }

interface Ball { ang: number; launchAt: number; fast: boolean; power: number; plague: boolean; hue: number; hitAt: Map<Fighter, number>; x: number; y: number }

interface Shot {
  owner: Owner; kind: WeaverShotKind; x: number; y: number; vx: number; vy: number;
  size: number; dmg: number; plague: boolean; hue: number; expiresAt: number;
  onHit?: (t: Fighter) => void;
}

interface Slashing { target: Fighter; owner: Owner; left: number; nextAt: number; dmg: number }

interface Side {
  owner: Owner;
  active: boolean;
  readyAt: number;
  /** The whole deck. `draw`, `hand` and `discard` split it between them. */
  deck: WCard[]; draw: WCard[]; hand: WCard[]; discard: WCard[];
  sel: number;
  drawAccum: number;
  karma: number;
  sentKarma: number;
  angelUntil: number;
  plagueNext: boolean;
  balls: Ball[];
  flame: { until: number; accum: number; power: number; plague: boolean } | null;
  charging: { at: number; power: number } | null;
  swirl: { at: number; hits: Map<Fighter, number> } | null;
  die: { mod: CardModId; at: number; card: WCard } | null;
  bolt: { x: number; y: number; at: number } | null;
  nextBoltAt: number;
  enteredAt: number;
}

export interface WeaverHost {
  readonly scene: Phaser.Scene;
  readonly projectiles: Phaser.Physics.Arcade.Group;
  casterOf(o: Owner): Fighter;
  opponentsOf(o: Owner): Fighter[];
  /** Where a side is aiming right now. */
  aim(o: Owner): { x: number; y: number };
  col(o: Owner): ColorFn;
  fx(o: Owner): FateFx;
  avatar(o: Owner): BaseAvatar | null;
  hasUpgrade(o: Owner, slot: string): boolean;
  /** An online opponent (or ally): their own game decides, this one plays along. */
  mirror(o: Owner): boolean;
  relay(id: string): void;
  power(o: Owner): number;
  addMod(o: Owner, stat: 'dmgTaken' | 'dmgDealt' | 'speed', mult: number, ms: number): void;
  slow(t: Fighter, factor: number, ms: number): void;
  shove(t: Fighter, vx: number, vy: number, ms: number): void;
  /** Cut what `t` deals to `by`. */
  weaken(t: Fighter, by: Owner, mult: number, ms: number): void;
  poison(t: Fighter, dps: number, ms: number): void;
  ignite(t: Fighter, ms: number): void;
  burning(t: Fighter): boolean;
  cutters(o: Owner, x: number, y: number, n: number, dmg: number): void;
  flash(x: number, y: number, color: number): void;
  setFormLabels(on: boolean): void;
  handY(): number;
  countDraw(): void;
}

/** A tarot card on the HUD: repainted only when what is on it changes. */
class CardSprite {
  readonly root: Phaser.GameObjects.Container;
  private g: Phaser.GameObjects.Graphics;
  private key = '';
  constructor(scene: Phaser.Scene, depth: number) {
    this.g = scene.add.graphics();
    this.root = scene.add.container(0, 0, [this.g]).setDepth(depth).setScrollFactor(0, 0, true);
  }
  paint(card: { type: TarotId; mods: readonly CardModId[] }, w: number, h: number, o: { selected?: boolean; plague?: boolean; dim?: boolean } = {}): void {
    const key = `${card.type}|${card.mods.join()}|${w}|${!!o.selected}|${!!o.plague}|${!!o.dim}`;
    if (key === this.key) return;
    this.key = key;
    this.g.clear();
    drawTarotCard(this.g, card.type, { w, h, mods: card.mods, ...o });
  }
}

interface Choice {
  options: TarotId[];
  picked: Set<number>;
  until: number;
  objs: Phaser.GameObjects.GameObject[];
  cards: CardSprite[];
  bar: Phaser.GameObjects.Graphics;
  hover: number;
}

interface Purge {
  marked: Set<WCard>;
  until: number;
  objs: Phaser.GameObjects.GameObject[];
  cards: { sprite: CardSprite; card: WCard; hover: boolean }[];
  ink: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
}

export class FateWeaver {
  private sides: Record<Owner, Side>;
  private uid = 0;
  private shots: Shot[] = [];
  private slashes: Slashing[] = [];
  private plagued = new Map<Fighter, number>();
  private wfx: Record<Owner, WeaverFx>;

  // Player HUD
  private slots: CardSprite[] = [];
  private pile: { g: Phaser.GameObjects.Graphics; n: Phaser.GameObjects.Text; hit: Phaser.GameObjects.Zone } | null = null;
  private label: Phaser.GameObjects.Text | null = null;
  private hovered = -1;
  private choice: Choice | null = null;
  private purge: Purge | null = null;
  private picker: FatePicker | null = null;
  /** The npc's three-card draw is settled on the spot, so only the player ever has one open. */
  private picking = false;

  constructor(private h: WeaverHost) {
    this.sides = { player: this.fresh('player'), npc: this.fresh('npc') };
    this.wfx = { player: new WeaverFx(h.scene, h.col('player')), npc: new WeaverFx(h.scene, h.col('npc')) };
  }

  private fresh(owner: Owner): Side {
    return {
      owner, active: false, readyAt: 0, deck: [], draw: [], hand: [], discard: [], sel: 0, drawAccum: 0,
      karma: 0, sentKarma: 0, angelUntil: 0, plagueNext: false, balls: [], flame: null, charging: null, swirl: null,
      die: null, bolt: null, nextBoltAt: 0, enteredAt: 0,
    };
  }

  reset(): void {
    this.teardownHud();
    this.sides = { player: this.fresh('player'), npc: this.fresh('npc') };
    this.shots = [];
    this.slashes = [];
    this.plagued.clear();
    this.picking = false;
  }

  private now(): number { return this.h.scene.time.now; }

  // ── Reads ──────────────────────────────────────────────────────────────────

  isActive(o: Owner): boolean { return this.sides[o].active; }
  karma(o: Owner): number { return this.sides[o].karma / MAX_KARMA; }
  /** Chance that a hit on this side is a crit. */
  critOn(o: Owner): number { return this.sides[o].active ? this.karma(o) * KARMA_CRIT : 0; }
  readyRatio(o: Owner): number { return Phaser.Math.Clamp(1 - (this.sides[o].readyAt - this.now()) / WEAVER_COOLDOWN_MS, 0, 1); }
  /** A deck picker or the Purge table is over the arena: nothing else may be cast. */
  get blocking(): boolean { return this.picking || !!this.purge; }
  /** Menus that put a hand over your eyes, for the menu guard. */
  get menuOpen(): boolean { return this.picking || !!this.purge; }
  deckSize(o: Owner): number { return this.sides[o].deck.length; }

  /** True over anything of the form's that takes clicks. */
  overHud(mx: number, my: number): boolean {
    if (!this.sides.player.active) return false;
    if (this.blocking) return true;
    const y = this.h.handY(), W = this.h.scene.scale.width;
    const half = (HAND_MAX * (CARD_W + GAP)) / 2 + 60;
    if (Math.abs(mx - W / 2) < half && Math.abs(my - y) < CARD_H / 2 + 8) return this.slotAt(mx, my) >= 0 || this.overPile(mx, my);
    if (this.choice) return Math.abs(mx - W / 2) < 150 && Math.abs(my - (y + 124)) < 62;
    return false;
  }

  private slotX(i: number): number {
    const n = Math.max(1, this.sides.player.hand.length);
    return this.h.scene.scale.width / 2 + (i - (n - 1) / 2) * (CARD_W + GAP);
  }
  private pileX(): number {
    return this.h.scene.scale.width / 2 - (Math.max(HAND_FREE, this.sides.player.hand.length) * (CARD_W + GAP)) / 2 - 34;
  }
  private slotAt(mx: number, my: number): number {
    if (Math.abs(my - this.h.handY()) > CARD_H / 2 + 6) return -1;
    for (let i = 0; i < this.sides.player.hand.length; i++) if (Math.abs(mx - this.slotX(i)) <= CARD_W / 2 + 2) return i;
    return -1;
  }
  private overPile(mx: number, my: number): boolean {
    return Math.abs(mx - this.pileX()) < 24 && Math.abs(my - this.h.handY()) < 32;
  }

  // ── The form ───────────────────────────────────────────────────────────────

  canEnter(o: Owner): boolean { return !this.sides[o].active && this.now() >= this.sides[o].readyAt; }

  enter(o: Owner): void {
    const s = this.sides[o];
    if (s.active) return;
    s.active = true;
    s.enteredAt = this.now();
    s.nextBoltAt = this.now() + 2600;
    const c = this.h.casterOf(o);
    this.wfx[o].unfold(c.x, c.y, false);
    Sfx.playAt('incantation', c.x);
    if (this.h.mirror(o)) return;
    if (o === 'player') { this.h.relay('fte-form.1'); this.h.setFormLabels(true); this.buildHud(); }
    if (s.deck.length) return;
    // First time this fight: a deck to start from.
    if (this.h.hasUpgrade(o, 'click')) {
      if (o === 'player') { this.openStarters(); return; }
      this.deal(s, WEAVER_STARTERS[Math.floor(Math.random() * WEAVER_STARTERS.length)].cards);
    } else {
      const pool = TAROT.map((t) => t.id);
      const cards: TarotId[] = [];
      while (cards.length < 3) cards.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      this.deal(s, cards);
    }
  }

  leave(o: Owner, forced = false): void {
    const s = this.sides[o];
    if (!s.active) return;
    s.active = false;
    s.readyAt = this.now() + WEAVER_COOLDOWN_MS;
    s.flame = null; s.charging = null; s.swirl = null; s.die = null; s.bolt = null;
    s.balls = [];
    const c = this.h.casterOf(o);
    if (c?.active) this.wfx[o].unfold(c.x, c.y, true);
    if (o === 'player') {
      this.teardownHud();
      this.h.relay('fte-form.0');
      this.h.setFormLabels(false);
    }
  }

  private deal(s: Side, types: readonly TarotId[]): void {
    s.deck = types.map((t) => this.make(t));
    s.draw = Phaser.Utils.Array.Shuffle([...s.deck]);
    s.hand = []; s.discard = [];
    for (let i = 0; i < HAND_FREE; i++) this.drawOne(s, false);
  }

  private make(type: TarotId): WCard { return { uid: ++this.uid, type, mods: [], uses: 1 }; }
  private maxUses(c: WCard): number { return 1 + (c.mods.includes('lasting') ? LASTING_USES_TAROT : 0); }

  // ── Drawing ────────────────────────────────────────────────────────────────

  /** One card off the pile into the hand; an empty pile takes the discards back first. */
  private drawOne(s: Side, bought: boolean, avoid?: Set<WCard>): WCard | null {
    if (s.hand.length >= HAND_MAX + (avoid ? 1 : 0)) return null;
    const take = (): WCard | null => {
      const i = s.draw.findIndex((c) => !avoid?.has(c));
      return i < 0 ? null : s.draw.splice(i, 1)[0];
    };
    let c = take();
    if (!c && s.discard.length) {
      s.draw.push(...Phaser.Utils.Array.Shuffle(s.discard.splice(0)));
      c = take();
    }
    if (!c && avoid) { c = s.draw.shift() ?? null; }
    if (!c) return null;
    c.uses = this.maxUses(c);
    s.hand.push(c);
    if (s.owner === 'player') { this.h.countDraw(); Sfx.play('card-throw', { volume: bought ? 0.5 : 0.3, rate: 1.3 }); }
    if (bought) this.addKarma(s.owner, K.draw);
    return c;
  }

  /** Right-click, or a click on the pile: a card now, for karma. */
  buyDraw(o: Owner): boolean {
    const s = this.sides[o];
    if (!s.active || this.blocking && o === 'player' || (!s.draw.length && !s.discard.length)) return false;
    return !!this.drawOne(s, true);
  }

  private toDiscard(s: Side, c: WCard): void {
    const i = s.hand.indexOf(c);
    if (i >= 0) s.hand.splice(i, 1);
    s.discard.push(c);
    s.sel = Phaser.Math.Clamp(s.sel, 0, Math.max(0, s.hand.length - 1));
  }

  // ── Karma ──────────────────────────────────────────────────────────────────

  private addKarma(o: Owner, n: number): void {
    const s = this.sides[o];
    s.karma = Phaser.Math.Clamp(s.karma + n, 0, MAX_KARMA);
    if (o !== 'player') return;
    const step = Math.round(s.karma / 5) * 5;
    if (step !== s.sentKarma) { s.sentKarma = step; this.h.relay(`fte-k.${step}`); }
  }

  /** Damage taken pays karma off. */
  onHurt(o: Owner, amount: number): void {
    if (this.sides[o].karma > 0 && !this.h.mirror(o)) this.addKarma(o, -amount * KARMA_PER_DAMAGE);
  }

  private updateKarma(s: Side, time: number, delta: number): void {
    const o = s.owner;
    // Out of the form it lets go of you slowly.
    if (!s.active) { if (s.karma > 0 && !this.h.mirror(o)) this.addKarma(o, -delta * 0.003); return; }
    const me = this.h.casterOf(o);
    if (!me?.active) return;
    if (s.karma > KARMA_HOMING_FROM) {
      const turn = ((s.karma - KARMA_HOMING_FROM) / (MAX_KARMA - KARMA_HOMING_FROM)) * 1.9 * (delta / 1000);
      for (const p of this.h.projectiles.getChildren() as Projectile[]) {
        if (!p.active || p.isHeal || p.isFromPlayer === (o === 'player')) continue;
        if (Phaser.Math.Distance.Between(p.x, p.y, me.x, me.y) > 380) continue;
        const v = (p.body as Phaser.Physics.Arcade.Body).velocity;
        const sp = v.length();
        if (sp < 20) continue;
        const was = Math.atan2(v.y, v.x);
        const to = Phaser.Math.Angle.RotateTo(was, Math.atan2(me.y - p.y, me.x - p.x), turn);
        v.set(Math.cos(to) * sp, Math.sin(to) * sp);
        p.setRotation(p.rotation + to - was);
      }
    }
    if (this.h.mirror(o)) return;
    if (s.bolt) {
      if (time < s.bolt.at) return;
      const b = s.bolt;
      s.bolt = null;
      s.nextBoltAt = time + 3400 - 1500 * ((s.karma - KARMA_BOLT_FROM) / (MAX_KARMA - KARMA_BOLT_FROM));
      this.strike(o, b.x, b.y);
      if (o === 'player') this.h.relay(`fte-b.${Math.round(b.x)}.${Math.round(b.y)}`);
      if (Phaser.Math.Distance.Between(b.x, b.y, me.x, me.y) <= BOLT_RADIUS) {
        me.applySelfDamage(BOLT_DMG);
        this.addKarma(o, -BOLT_DMG * KARMA_PER_DAMAGE);
      }
      return;
    }
    if (s.karma >= KARMA_BOLT_FROM && time >= s.nextBoltAt) s.bolt = { x: me.x, y: me.y, at: time + BOLT_WARN_MS };
  }

  private strike(o: Owner, x: number, y: number): void {
    this.wfx[o].bolt(x, y);
    Sfx.playAt('thunder', x, { volume: 0.7 });
    this.h.scene.cameras.main.shake(140, 0.004);
  }

  // ── Click: using a card ────────────────────────────────────────────────────

  useCard(o: Owner, tx: number, ty: number): boolean {
    const s = this.sides[o];
    if (o === 'npc') { const i = this.npcChoice(); if (i < 0) return false; s.sel = i; }
    const c = s.hand[s.sel];
    if (!c) return false;
    this.spend(s, c, tx, ty);
    // The Traitor does not wait to be asked.
    if (c.type === 'king' || c.type === 'queen') {
      s.hand.filter((x) => x.type === 'traitor').forEach((t, i) =>
        this.h.scene.time.delayedCall(260 + i * 200, () => { if (s.active && s.hand.includes(t)) this.spend(s, t, tx, ty); }));
    }
    return true;
  }

  private spend(s: Side, c: WCard, tx: number, ty: number): void {
    const o = s.owner;
    const attack = c.type !== 'angel' && c.type !== 'martyr' && c.type !== 'reaper';
    const plague = attack && s.plagueNext;
    if (plague) s.plagueNext = false;
    const kings = s.deck.filter((x) => x.type === 'king').length;
    const angel = this.now() < s.angelUntil ? 1 : 0;
    if (o === 'player') this.h.relay(`fte-w.${c.type}.${c.mods.map((m) => CARD_MODS.findIndex((d) => d.id === m)).join('')}.${plague ? 1 : 0}.${kings}`);
    this.playCard(o, c.type, c.mods, plague, kings, !!angel, tx, ty);
    c.uses--;
    if (c.uses <= 0) this.toDiscard(s, c);
    if (c.mods.includes('drawing')) this.drawOne(s, false);
  }

  /** Everything a card does, from its type and mods alone — which is also all a relay carries. */
  private playCard(o: Owner, type: TarotId, mods: readonly CardModId[], plague: boolean, kings: number, angel: boolean, tx: number, ty: number): void {
    const me = this.h.casterOf(o);
    const power = (mods.includes('sharp') ? SHARP_MULT : 1) * (plague ? PLAGUE_POWER : 1);
    const aim = Math.atan2(ty - me.y, tx - me.x);
    const def = TAROT_BY_ID.get(type)!;
    this.wfx[o].seal(me.x, me.y, 34, def.color, 420, 3, () => (me.active ? { x: me.x, y: me.y + 12 } : null));
    this.exec(o, type, power, plague, kings, angel, aim);
    if (mods.includes('twin')) this.h.scene.time.delayedCall(TWIN_DELAY_MS, () => {
      if (me.active && me.hp > 0) this.exec(o, type, power, plague, kings, true, this.aimAngle(o));
    });
    if (mods.includes('slicing')) this.h.cutters(o, me.x, me.y, 2, 8);
    if (mods.includes('blessed') && !this.h.mirror(o)) me.heal(BLESSED_HEAL);
  }

  private aimAngle(o: Owner): number {
    const me = this.h.casterOf(o), a = this.h.aim(o);
    return Math.atan2(a.y - me.y, a.x - me.x);
  }

  private shot(o: Owner, kind: WeaverShotKind, ang: number, speed: number, size: number, dmg: number, plague: boolean, life = 2200, onHit?: (t: Fighter) => void, hue = 0, from?: { x: number; y: number }): void {
    const me = from ?? this.h.casterOf(o);
    this.shots.push({
      owner: o, kind, x: me.x + Math.cos(ang) * 18, y: me.y + Math.sin(ang) * 18, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      size, dmg, plague, hue, expiresAt: this.now() + life, onHit,
    });
  }

  private exec(o: Owner, type: TarotId, power: number, plague: boolean, kings: number, angel: boolean, aim: number): void {
    const s = this.sides[o];
    const me = this.h.casterOf(o);
    const scene = this.h.scene;
    const now = this.now();
    const pow = power * this.h.power(o);
    const av = this.h.avatar(o);
    const live = () => me.active && me.hp > 0;
    switch (type) {
      case 'fool':
        av?.play('raise', -Math.PI / 2, 500);
        for (let i = 0; i < 3; i++) {
          s.balls.push({ ang: aim + (i / 3) * Math.PI * 2, launchAt: now + 3000 + i * 280, fast: false, power: pow, plague, hue: i, hitAt: new Map(), x: me.x, y: me.y });
        }
        Sfx.playAt('boing', me.x);
        break;
      case 'king':
        for (let i = 0; i < 3; i++) scene.time.delayedCall(i * 260, () => {
          if (!live()) return;
          const a = this.aimAngle(o);
          this.h.avatar(o)?.play('punch', a);
          this.shot(o, 'sword', a, 640, 15, Math.round(13 * pow), plague);
          Sfx.playAt('spear-throw', me.x);
        });
        break;
      case 'angel': {
        const amount = Math.round(22 * power);
        if (!this.h.mirror(o)) me.heal(amount);
        this.h.addMod(o, 'dmgTaken', 0.65, 4000);
        s.angelUntil = now + 4000;
        av?.play('raise', -Math.PI / 2, 600);
        this.wfx[o].motes(me.x, me.y, 0xfff2b8, 18, 28, 60);
        this.wfx[o].seal(me.x, me.y, 56, 0xfff2b8, 900, 6, () => (me.active ? { x: me.x, y: me.y } : null));
        Sfx.playAt('holy-chord', me.x);
        break;
      }
      case 'martyr':
        if (!angel && !this.h.mirror(o)) me.applySelfDamage(Math.min(12, Math.max(0, Math.ceil(me.hp) - 1)));
        this.h.addMod(o, 'dmgDealt', 1 + 0.35 * power, 5000);
        this.h.addMod(o, 'speed', 1.3, 5000);
        av?.play('flex', aim, 500);
        this.wfx[o].cuts(me.x, me.y, WEAVE.karma, 24, 3);
        this.wfx[o].motes(me.x, me.y, WEAVE.karmaHot, 14, 24, 34);
        Sfx.playAt('torment', me.x);
        break;
      case 'stick': {
        const r = splashOf(me, 110);
        av?.play('sweep', aim, 320);
        this.wfx[o].staff(() => me, aim, r, plague);
        for (const t of this.targets(o)) if (Phaser.Math.Distance.Between(me.x, me.y, t.x, t.y) <= r + 18) this.hurt(o, t, Math.round(24 * pow), plague);
        // Struck, the balls stay up four seconds longer and go round three times as fast.
        for (const b of s.balls) { b.launchAt = Math.max(b.launchAt, now) + 4000; b.fast = true; }
        Sfx.playAt('whoosh', me.x);
        break;
      }
      case 'flame':
        s.flame = { until: now + (plague ? 3000 : 2000), accum: 0, power: pow * (plague ? 1.15 : 1), plague };
        Sfx.playAt('inferno', me.x);
        break;
      case 'demon':
        av?.play('punch', aim);
        this.shot(o, 'fork', aim, 600, 17, Math.round(10 * pow), plague, 1600, (t) => {
          this.slashes.push({ target: t, owner: o, left: plague ? 12 : 8, nextAt: this.now() + 250, dmg: (plague ? 5 : 4) * pow });
        });
        Sfx.playAt('spear-throw', me.x, { rate: 0.75 });
        break;
      case 'queen':
        av?.play('clap', aim);
        this.shot(o, 'orb', aim, 400, 14 + Math.min(8, kings * 2), Math.round((18 + 12 * kings) * pow), plague, 2600);
        Sfx.playAt('spellbook', me.x);
        break;
      case 'executioner': {
        av?.play('dash', aim);
        this.h.shove(me, Math.cos(aim) * 940, Math.sin(aim) * 940, 160);
        scene.time.delayedCall(140, () => {
          if (!live()) return;
          const r = splashOf(me, 105);
          const foes = this.targets(o).filter((t) => Phaser.Math.Distance.Between(me.x, me.y, t.x, t.y) <= r + 16
            && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - me.y, t.x - me.x) - aim)) < 1.35);
          let heavy = false;
          for (const t of foes) {
            const missing = 1 - Phaser.Math.Clamp(t.hp / Math.max(1, t.maxHp), 0, 1);
            const sick = plague || (this.plagued.get(t) ?? 0) > this.now();
            heavy ||= missing > 0.5;
            this.hurt(o, t, Math.round(20 * pow * (1 + missing * (sick ? 2.2 : 1.4))), plague);
          }
          this.h.avatar(o)?.play('slam', aim);
          this.wfx[o].axe(() => me, aim, r, plague, heavy);
          Sfx.playAt('slash', me.x, { rate: 0.7 });
        });
        break;
      }
      case 'traitor':
        for (let i = 0; i < 20; i++) scene.time.delayedCall(i * 60, () => {
          if (!live()) return;
          const a = this.aimAngle(o) + Math.sin(i * 2.4) * 0.09;
          this.shot(o, 'knife', a, 700, 9, Math.max(1, Math.round((i % 2 ? 2 : 3) * pow)), plague, 1300);
          if (i % 4 === 0) { this.h.avatar(o)?.play('punch', a, 160); Sfx.playAt('stab', me.x, { volume: 0.4, rate: 1.3 }); }
        });
        break;
      case 'reaper':
        s.charging = { at: now + 700, power: pow };
        av?.play('clap', aim, 700);
        Sfx.playAt('beam-charge', me.x, { rate: 0.7, volume: 0.7 });
        break;
    }
  }

  private targets(o: Owner): Fighter[] { return this.h.opponentsOf(o).filter((t) => t?.active && t.hp > 0); }

  private hurt(o: Owner, t: Fighter, dmg: number, plague: boolean): void {
    t.takeDamage(dmg, { source: this.h.casterOf(o) });
    this.h.flash(t.x, t.y, this.h.col(o)(plague ? WEAVE.plague : WEAVE.karmaHot));
    if (plague) this.infect(o, t);
  }

  /** The Reaper's sickness: a rot that ticks, drags the legs, and takes the weight out of their blows. */
  private infect(o: Owner, t: Fighter): void {
    const ms = Math.round(5000 * t.statusDurMult);
    this.plagued.set(t, this.now() + ms);
    this.h.poison(t, 3, 5000);
    this.h.slow(t, 0.65, ms);
    this.h.weaken(t, o, 0.75, ms);
    this.wfx[o].motes(t.x, t.y, WEAVE.plague, 12, 22, 30);
  }

  // ── E: Draw ────────────────────────────────────────────────────────────────

  /** Dash back out, then choose one of three cards to add to the deck. */
  doDraw(o: Owner, aimX: number, aimY: number): void {
    const s = this.sides[o];
    const me = this.h.casterOf(o);
    const back = Math.atan2(aimY - me.y, aimX - me.x) + Math.PI;
    this.h.shove(me, Math.cos(back) * 860, Math.sin(back) * 860, 175);
    this.h.avatar(o)?.play('dash', back);
    this.h.fx(o).riffle(me.x, me.y, 38, 9);
    if (this.h.mirror(o)) return;
    const pool = TAROT.map((t) => t.id);
    const options: TarotId[] = [];
    while (options.length < 3) options.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    if (o === 'player') { this.closeChoice(); this.openChoice(options); return; }
    // The bot: throw them if its deck is full, else take whatever its deck wants most.
    if (s.deck.length >= BOT_DECK_MAX) {
      if (this.h.hasUpgrade('npc', 'e')) this.h.cutters('npc', me.x, me.y, 3, 10);
      return;
    }
    const best = [...options].sort((a, b) => this.npcWants(s, b) - this.npcWants(s, a));
    this.addToDeck(s, best[0]);
    if (s.karma < 25 && s.deck.length < 6) { this.addToDeck(s, best[1]); this.addKarma('npc', K.second); }
  }

  /** New cards go to your hand if it has room, else on top of the pile, so you see what you chose. */
  private addToDeck(s: Side, type: TarotId): void {
    const c = this.make(type);
    s.deck.push(c);
    if (s.hand.length < HAND_MAX) s.hand.push(c); else s.draw.unshift(c);
    if (s.owner === 'player') this.h.countDraw();
  }

  private openChoice(options: TarotId[]): void {
    const scene = this.h.scene, W = scene.scale.width, y = this.h.handY() + 118;
    const objs: Phaser.GameObjects.GameObject[] = [];
    const bar = scene.add.graphics().setDepth(203).setScrollFactor(0);
    objs.push(bar);
    const cards = options.map((id, i) => {
      const x = W / 2 + (i - 1) * 96;
      const c = new CardSprite(scene, 205);
      c.root.setPosition(x, y);
      const def = TAROT_BY_ID.get(id)!;
      const name = scene.add.text(x, y + 46, `${i + 1}  ${def.name}`, {
        fontSize: '11px', fontFamily: SERIF, fontStyle: 'bold', color: '#ffe3a0', stroke: '#0c0714', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(206).setScrollFactor(0);
      const hit = scene.add.zone(x, y, 74, 100).setDepth(207).setScrollFactor(0).setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => { if (this.choice) this.choice.hover = i; });
      hit.on('pointerout', () => { if (this.choice?.hover === i) this.choice.hover = -1; });
      hit.on('pointerdown', () => this.pick(i));
      objs.push(c.root, name, hit);
      return c;
    });
    this.choice = { options, picked: new Set(), until: this.now() + CHOICE_MS, objs, cards, bar, hover: -1 };
  }

  private pick(i: number): void {
    const c = this.choice, s = this.sides.player;
    if (!c || c.picked.has(i) || i >= c.options.length) return;
    c.picked.add(i);
    this.addToDeck(s, c.options[i]);
    Sfx.play('craft-complete', { volume: 0.5 });
    if (c.picked.size > 1) { this.addKarma('player', K.second); this.closeChoice(); return; }
    c.until = Math.min(c.until, this.now() + SECOND_PICK_MS);
  }

  /** Time's up, or E again. With nothing picked: E+ throws all three, otherwise one is picked for you. */
  private passChoice(): void {
    const c = this.choice;
    if (!c) return;
    if (!c.picked.size) {
      if (this.h.hasUpgrade('player', 'e')) {
        const me = this.h.casterOf('player');
        this.h.cutters('player', me.x, me.y, 3, 10);
      } else this.addToDeck(this.sides.player, c.options[Math.floor(Math.random() * 3)]);
    }
    this.closeChoice();
  }

  private closeChoice(): void {
    for (const o of this.choice?.objs ?? []) o.destroy();
    this.choice = null;
  }
  get choosing(): boolean { return !!this.choice; }

  // ── R: Modify ──────────────────────────────────────────────────────────────

  private modLimit(o: Owner): number { return this.h.hasUpgrade(o, 'r') ? 3 : 1; }
  private npcModCard(): number {
    const s = this.sides.npc;
    const lim = s.karma > 45 ? 1 : this.modLimit('npc');
    return s.hand.findIndex((c) => c.mods.length < lim && c.type !== 'martyr');
  }

  canModify(o: Owner): boolean {
    const s = this.sides[o];
    if (s.die) return false;
    const c = o === 'npc' ? s.hand[this.npcModCard()] : s.hand[s.sel];
    return !!c && c.mods.length < this.modLimit(o);
  }

  /** Rolls a die with a modifier on each face; the card in your hand keeps what comes up for good. */
  doModify(o: Owner): void {
    const s = this.sides[o];
    const me = this.h.casterOf(o);
    this.h.avatar(o)?.play('raise', -Math.PI / 2, 600);
    Sfx.playAt('dice', me.x);
    if (this.h.mirror(o)) return;
    const card = o === 'npc' ? s.hand[this.npcModCard()] : s.hand[s.sel];
    if (!card) return;
    s.die = { mod: rollMods(card.mods, 1)[0], at: this.now() + MOD_ROLL_MS, card };
    if (o === 'player') this.h.relay(`fte-m.${CARD_MODS.findIndex((d) => d.id === s.die!.mod)}`);
  }

  private settleMod(s: Side): void {
    const d = s.die!;
    s.die = null;
    const me = this.h.casterOf(s.owner);
    const col = MOD_BY_ID.get(d.mod)!.color;
    this.h.fx(s.owner).ring(me.x, me.y - 58, 6, 34, col, 320, 3, 9);
    this.wfx[s.owner].motes(me.x, me.y - 46, col, 10, 16, 24);
    if (this.h.mirror(s.owner) || !s.deck.includes(d.card)) return;
    const again = d.card.mods.length > 0;
    d.card.mods.push(d.mod);
    if (d.mod === 'lasting') d.card.uses += LASTING_USES_TAROT;
    this.addKarma(s.owner, again ? K.modAgain : K.mod);
    if (s.owner === 'player') Sfx.play('craft-complete', { volume: 0.6 });
  }

  // ── F: Reroll ──────────────────────────────────────────────────────────────

  doReroll(o: Owner): void {
    const s = this.sides[o];
    const me = this.h.casterOf(o);
    s.swirl = { at: this.now(), hits: new Map() };
    this.h.avatar(o)?.play('sweep', this.aimAngle(o), 420);
    Sfx.playAt('dark-drain', me.x);
    if (this.h.mirror(o)) return;
    const plus = this.h.hasUpgrade(o, 'f');
    const old = s.hand.splice(0);
    const n = old.length + (plus ? 1 : 0);
    if (plus) {
      // The old hand stays out of the pile until the new one is dealt, so every card is a new one if there are enough.
      const avoid = new Set(old);
      s.discard.push(...old);
      for (let i = 0; i < n; i++) if (!this.drawOne(s, false, avoid)) break;
    } else {
      s.draw = Phaser.Utils.Array.Shuffle([...s.draw, ...old]);
      for (let i = 0; i < n; i++) this.drawOne(s, false);
    }
    s.sel = 0;
  }

  private swirlPoint(s: Side, i: number, time: number): { x: number; y: number; k: number } {
    const me = this.h.casterOf(s.owner);
    const k = Phaser.Math.Clamp((time - s.swirl!.at) / SWIRL_MS, 0, 1);
    const r = 26 + (splashOf(me, 130) - 26) * k;
    const a = (i / 6) * Math.PI * 2 + k * 9;
    return { x: me.x + Math.cos(a) * r, y: me.y + Math.sin(a) * r, k };
  }

  // ── Q: Purge ───────────────────────────────────────────────────────────────

  canPurge(o: Owner): boolean { return this.sides[o].deck.length > 1 && !this.purge; }

  openPurge(): void {
    const s = this.sides.player;
    const scene = this.h.scene, W = scene.scale.width, H = scene.scale.height;
    this.closeChoice();
    const objs: Phaser.GameObjects.GameObject[] = [];
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => { objs.push(o); return o; };
    const bg = add(scene.add.graphics().setDepth(500).setScrollFactor(0));
    bg.fillStyle(0x080308, 0.84); bg.fillRect(-20, -20, W + 40, H + 40);
    // An altar cloth: a dark board with thorns down each side.
    bg.fillStyle(0x1b0a12, 0.96); bg.fillRoundedRect(W / 2 - 420, 54, 840, H - 118, 16);
    bg.lineStyle(3, WEAVE.karma, 0.9); bg.strokeRoundedRect(W / 2 - 420, 54, 840, H - 118, 16);
    bg.lineStyle(1, WEAVE.trim, 0.6); bg.strokeRoundedRect(W / 2 - 411, 63, 822, H - 136, 11);
    bg.fillStyle(WEAVE.karma, 0.85);
    for (let y = 92; y < H - 100; y += 26) for (const d of [-1, 1]) bg.fillTriangle(W / 2 + d * 420, y - 5, W / 2 + d * 420, y + 5, W / 2 + d * 431, y);
    add(scene.add.text(W / 2, 90, 'Purge', {
      fontSize: '28px', fontFamily: SERIF, fontStyle: 'bold', color: '#ff8a7a', stroke: '#12040a', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(501).setScrollFactor(0));
    const label = add(scene.add.text(W / 2, 116, '', { fontSize: '13px', fontFamily: SERIF, color: '#f4dccf' })
      .setOrigin(0.5).setDepth(501).setScrollFactor(0));

    const per = Math.min(10, s.deck.length <= 16 ? 8 : 10);
    const scale = s.deck.length > 20 ? 0.8 : 1;
    const cw = 60 * scale, ch = 84 * scale;
    const cards = s.deck.map((card, i) => {
      const row = Math.floor(i / per), inRow = Math.min(per, s.deck.length - row * per);
      const x = W / 2 + ((i % per) - (inRow - 1) / 2) * (cw + 18), y = 186 + row * (ch + 14);
      const sprite = new CardSprite(scene, 502);
      sprite.root.setPosition(x, y);
      sprite.paint(card, cw, ch);
      const entry = { sprite, card, hover: false };
      const hit = add(scene.add.zone(x, y, cw + 8, ch + 8).setDepth(504).setScrollFactor(0).setInteractive({ useHandCursor: true }));
      hit.on('pointerover', () => { entry.hover = true; });
      hit.on('pointerout', () => { entry.hover = false; });
      hit.on('pointerdown', () => this.markPurge(card));
      objs.push(sprite.root);
      return entry;
    });
    const button = (x: number, text: string, color: number, fn: () => void): void => {
      const g = add(scene.add.graphics().setDepth(502).setScrollFactor(0));
      g.fillStyle(0x000000, 0.5); g.fillRoundedRect(x - 82, H - 104, 164, 34, 10);
      g.fillStyle(color, 1); g.fillRoundedRect(x - 82, H - 108, 164, 34, 10);
      g.lineStyle(1.5, 0xffe0c0, 0.7); g.strokeRoundedRect(x - 82, H - 108, 164, 34, 10);
      add(scene.add.text(x, H - 91, text, { fontSize: '14px', fontFamily: SERIF, fontStyle: 'bold', color: '#fff3e4' }).setOrigin(0.5).setDepth(503).setScrollFactor(0));
      add(scene.add.zone(x, H - 91, 164, 34).setDepth(504).setScrollFactor(0).setInteractive({ useHandCursor: true })).on('pointerdown', fn);
    };
    button(W / 2 - 96, 'Burn them (Q)', 0xa81626, () => this.confirmPurge());
    button(W / 2 + 96, 'Keep them all', 0x3a2a3e, () => this.closePurge());
    const ink = add(scene.add.graphics().setDepth(503).setScrollFactor(0));
    this.purge = { marked: new Set(), until: this.now() + PURGE_MS, objs, cards, ink, label };
  }

  private markPurge(card: WCard): void {
    const p = this.purge;
    if (!p) return;
    if (p.marked.has(card)) p.marked.delete(card);
    else if (p.marked.size < this.sides.player.deck.length - 1) p.marked.add(card);
    else Sfx.play('ui-denied', { volume: 0.4 });
  }

  /** Set by FateKit: pays for the ultimate, and says whether it could. */
  payForPurge: () => boolean = () => true;

  confirmPurge(): void {
    const p = this.purge;
    if (!p) return;
    const marked = [...p.marked];
    this.closePurge();
    if (marked.length && this.payForPurge()) this.burnCards('player', marked);
  }

  get purging(): boolean { return !!this.purge; }
  private closePurge(): void {
    for (const o of this.purge?.objs ?? []) o.destroy();
    this.purge = null;
  }

  /** The bot's Purge: whatever its deck wants least, down to a tight five. */
  npcPurge(): void {
    const s = this.sides.npc;
    const n = Phaser.Math.Clamp(Math.ceil(s.karma / K.purge), 1, Math.max(1, s.deck.length - 4));
    const worst = [...s.deck].sort((a, b) => a.mods.length - b.mods.length || this.npcWants(s, a.type) - this.npcWants(s, b.type));
    this.burnCards('npc', worst.slice(0, Math.min(n, s.deck.length - 1)));
  }

  private burnCards(o: Owner, cards: WCard[]): void {
    const s = this.sides[o];
    const gone = new Set(cards);
    for (const k of ['deck', 'draw', 'hand', 'discard'] as const) s[k] = s[k].filter((c) => !gone.has(c));
    s.sel = Phaser.Math.Clamp(s.sel, 0, Math.max(0, s.hand.length - 1));
    this.addKarma(o, -K.purge * cards.length);
    const field = this.h.hasUpgrade(o, 'q');
    if (o === 'player') this.h.relay(`fte-q.${cards.length}.${field ? 1 : 0}`);
    this.purgeBurst(o, cards.length, field);
  }

  private purgeBurst(o: Owner, n: number, field: boolean): void {
    const me = this.h.casterOf(o);
    this.h.avatar(o)?.play('raise', -Math.PI / 2, 800);
    this.wfx[o].motes(me.x, me.y, WEAVE.karmaHot, 12 + n * 4, 40, 90, 900);
    this.wfx[o].seal(me.x, me.y, 60, WEAVE.karma, 800, 5);
    Sfx.playAt('curse-cast', me.x);
    if (!field) return;
    const r = splashOf(me, 170);
    this.wfx[o].seal(me.x, me.y, r, WEAVE.karma, 1000, 4);
    this.h.fx(o).ring(me.x, me.y, 20, r, WEAVE.karmaHot, 460, 8, 7);
    this.h.scene.cameras.main.shake(260, 0.007);
    const pow = this.h.power(o);
    for (const t of this.targets(o)) if (Phaser.Math.Distance.Between(me.x, me.y, t.x, t.y) <= r) this.hurt(o, t, Math.round((10 + 6 * n) * pow), false);
    const shots = 8 * n;
    for (let i = 0; i < shots; i++) this.h.scene.time.delayedCall(120 + Math.floor(i / 8) * 130, () => {
      if (me.active) this.shot(o, 'spark', (i / 8) * Math.PI * 2 + Math.floor(i / 8) * 0.24, 430, 8, Math.round(5 * pow), false, 1800);
    });
  }

  // ── Input (player) ─────────────────────────────────────────────────────────

  /** Form-only input. Returns false while a menu of ours is taking everything. */
  handleInput(mx: number, my: number, clicked: boolean, rightClicked: boolean, numbers: Phaser.Input.Keyboard.Key[]): boolean {
    const s = this.sides.player;
    if (this.blocking) return false;
    this.hovered = this.slotAt(mx, my);
    for (let i = 0; i < numbers.length; i++) {
      if (!Phaser.Input.Keyboard.JustDown(numbers[i])) continue;
      if (this.choice && i < 3) this.pick(i);
      else if (i < s.hand.length) s.sel = i;
    }
    if (clicked && this.hovered >= 0) s.sel = this.hovered;
    if ((rightClicked && !this.overHud(mx, my)) || ((clicked || rightClicked) && this.overPile(mx, my))) this.buyDraw('player');
    return true;
  }

  /** E while three cards are up: be done with them. */
  passKey(): boolean {
    if (!this.choice) return false;
    this.passChoice();
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────

  /** How much a deck wants another of this card: it builds toward the pairs that feed each other. */
  private npcWants(s: Side, t: TarotId): number {
    const n = (id: TarotId) => s.deck.filter((c) => c.type === id).length;
    const base: Record<TarotId, number> = {
      fool: 3 + (n('stick') ? 1.5 : 0), king: 4 + n('queen') + n('traitor'), angel: 3, martyr: n('angel') ? 2.6 : 1.4,
      stick: 2.4 + (n('fool') ? 2 : 0), flame: 2.8 + n('demon') + (n('reaper') ? 1 : 0), demon: 3.6 + n('flame'),
      queen: 3.4 + n('king') * 1.6, executioner: 3.2 + n('reaper'), traitor: 2.8 + n('king') + n('queen'), reaper: 3.4,
    };
    return base[t] - n(t) * 1.1 + Math.random() * 0.6;
  }

  /**
   * The card the bot should play now, or -1 to hold. Every pair in the deck is played in order:
   * Reaper before Flame or Demon, Flame before Demon, Fool before Stick, Angel before Martyr, King or
   * Queen to set off a held Traitor, and the Executioner once they are low.
   */
  private npcChoice(): number {
    const s = this.sides.npc;
    const me = this.h.casterOf('npc');
    const foe = this.targets('npc')[0];
    if (!me || !foe || !s.hand.length) return -1;
    const now = this.now();
    const d = Phaser.Math.Distance.Between(me.x, me.y, foe.x, foe.y);
    const mine = me.hp / Math.max(1, me.maxHp), theirs = foe.hp / Math.max(1, foe.maxHp);
    const has = (t: TarotId) => s.hand.some((c) => c.type === t);
    const owns = (t: TarotId) => s.deck.some((c) => c.type === t);
    const score = (t: TarotId): number => {
      switch (t) {
        case 'angel': return mine < 0.5 ? 10 : has('martyr') && mine < 0.9 ? 6 : 0;
        case 'martyr': return now < s.angelUntil ? 9 : mine > 0.55 && !owns('angel') ? 3 : 0;
        case 'stick': return s.balls.length && d < 170 ? 9 : d < 120 ? 5 : 0;
        case 'fool': return d < 420 ? 5 : 2;
        case 'reaper': return s.plagueNext || s.charging ? 0 : d < 480 ? 7 : 0;
        case 'flame': return d < 190 ? (s.plagueNext ? 9 : 6) : 0;
        case 'demon': return d < 480 ? (s.plagueNext || this.h.burning(foe) ? 8.5 : has('flame') && d < 190 ? 3 : 4.5) : 0;
        case 'executioner': return d < 230 ? (theirs < 0.5 ? 8 : 3.5) : 0;
        case 'king': return has('traitor') ? 7.5 : 5;
        case 'queen': return has('traitor') ? 7.4 : owns('king') ? 5.5 : 4;
        case 'traitor': return owns('king') || owns('queen') ? 0 : d < 520 ? 4.5 : 0;
      }
    };
    let best = -1, top = 0.5;
    s.hand.forEach((c, i) => { const v = score(c.type) + c.mods.length * 0.4; if (score(c.type) > 0 && v > top) { top = v; best = i; } });
    return best;
  }

  npcReads(): { play: boolean; draft: boolean; modify: boolean; reroll: boolean; purge: boolean } {
    const s = this.sides.npc;
    const best = this.npcChoice();
    return {
      play: best >= 0,
      draft: s.deck.length < BOT_DECK_MAX || this.h.hasUpgrade('npc', 'e'),
      modify: this.canModify('npc') && s.karma < 60,
      reroll: best < 0 && s.hand.length >= 2,
      purge: s.deck.length > 4 && s.karma >= 55,
    };
  }

  /** When the bot takes the hood up, puts it down, and buys a card. */
  private npcTick(s: Side, time: number, mastered: boolean): void {
    if (this.h.mirror('npc')) return;
    if (!s.active) {
      if (mastered && this.canEnter('npc') && s.karma < 40 && time - this.bornAt > 7000) this.enter('npc');
      return;
    }
    if (s.karma >= 92 && s.deck.length <= 4 && time - s.enteredAt > 9000) { this.leave('npc'); return; }
    if (!s.hand.length && s.karma < 45 && time - this.npcBoughtAt > 900) { this.npcBoughtAt = time; this.buyDraw('npc'); }
  }
  private npcBoughtAt = 0;
  private bornAt = 0;

  // ── Per frame ──────────────────────────────────────────────────────────────

  update(time: number, delta: number, npcMastered: boolean): void {
    if (!this.bornAt || time < this.bornAt) this.bornAt = time;
    for (const o of ['player', 'npc'] as const) {
      const s = this.sides[o];
      const me = this.h.casterOf(o);
      if (!me) continue;
      if (o === 'npc') this.npcTick(s, time, npcMastered);
      if (s.active && (!me.active || me.hp <= 0)) { this.leave(o, true); continue; }
      this.updateKarma(s, time, delta);
      if (s.active && !this.h.mirror(o) && !(o === 'player' && this.picking)) {
        if (s.hand.length < HAND_FREE) {
          s.drawAccum += delta;
          if (s.drawAccum >= FREE_DRAW_MS) { s.drawAccum = 0; this.drawOne(s, false); }
        } else s.drawAccum = 0;
      }
      if (s.die && time >= s.die.at) this.settleMod(s);
      this.updateBalls(s, time, delta);
      this.updateFlame(s, time, delta);
      if (s.charging && time >= s.charging.at) {
        const p = s.charging.power, a = this.aimAngle(o);
        s.charging = null;
        this.h.avatar(o)?.play('punch', a);
        this.shot(o, 'plague', a, 360, 20, Math.round(16 * p), true, 3000);
        s.plagueNext = true;
        Sfx.playAt('acid-spray', me.x, { rate: 0.7 });
      }
      if (s.swirl) this.updateSwirl(s, time);
    }
    this.updateShots(time, delta);
    this.updateSlashes(time);
    for (const [f, until] of this.plagued) if (time > until || !f.active) this.plagued.delete(f);
    if (this.picker) this.picker.update(delta);
    if (this.choice && time >= this.choice.until) this.passChoice();
    if (this.purge && time >= this.purge.until) this.closePurge();
    this.refreshHud(time);
  }

  private updateBalls(s: Side, time: number, delta: number): void {
    const me = this.h.casterOf(s.owner);
    for (let i = s.balls.length - 1; i >= 0; i--) {
      const b = s.balls[i];
      b.ang += (delta / 1000) * (b.fast ? 11.4 : 3.8);
      b.x = me.x + Math.cos(b.ang) * 64;
      b.y = me.y + Math.sin(b.ang) * 64;
      for (const t of this.targets(s.owner)) {
        if (Phaser.Math.Distance.Between(b.x, b.y, t.x, t.y) > 32) continue;
        if (time - (b.hitAt.get(t) ?? -9999) < (b.fast ? 380 : 500)) continue;
        b.hitAt.set(t, time);
        this.hurt(s.owner, t, Math.round(6 * b.power), b.plague);
        Sfx.playAt('boing', t.x, { volume: 0.4, rate: 1.3 });
      }
      if (time < b.launchAt) continue;
      const a = this.h.aim(s.owner);
      this.shot(s.owner, 'ball', Math.atan2(a.y - b.y, a.x - b.x), 600, 11, Math.round(14 * b.power), b.plague, 2000, undefined, b.hue, b);
      this.h.avatar(s.owner)?.play('punch', Math.atan2(a.y - me.y, a.x - me.x), 200);
      s.balls.splice(i, 1);
    }
  }

  private updateFlame(s: Side, time: number, delta: number): void {
    const f = s.flame;
    const av = this.h.avatar(s.owner);
    if (!f) return;
    if (time >= f.until) { s.flame = null; av?.setHold(null); return; }
    const me = this.h.casterOf(s.owner);
    const a = this.aimAngle(s.owner);
    av?.setHold('spray', a);
    f.accum += delta;
    while (f.accum >= 125) {
      f.accum -= 125;
      const r = splashOf(me, 195);
      for (const t of this.targets(s.owner)) {
        const d = Phaser.Math.Distance.Between(me.x, me.y, t.x, t.y);
        if (d > r + 16 || (d > 34 && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - me.y, t.x - me.x) - a)) > 0.44)) continue;
        // 2.5 a tick, sixteen ticks: whole numbers either side of it.
        this.hurt(s.owner, t, Math.max(1, Math.floor(2.5 * f.power + Math.random())), f.plague && Math.random() < 0.2);
        this.h.ignite(t, f.plague ? 4500 : 2500);
      }
    }
  }

  private updateSwirl(s: Side, time: number): void {
    if (time - s.swirl!.at > SWIRL_MS) { s.swirl = null; return; }
    for (let i = 0; i < 6; i++) {
      const p = this.swirlPoint(s, i, time);
      for (const t of this.targets(s.owner)) {
        if (Phaser.Math.Distance.Between(p.x, p.y, t.x, t.y) > 30 || time - (s.swirl!.hits.get(t) ?? -9999) < 260) continue;
        s.swirl!.hits.set(t, time);
        this.hurt(s.owner, t, Math.round(SWIRL_DMG * this.h.power(s.owner)), false);
      }
    }
  }

  private updateShots(time: number, delta: number): void {
    const dt = delta / 1000;
    const { width: W, height: H } = this.h.scene.scale;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const b = this.shots[i];
      b.x += b.vx * dt; b.y += b.vy * dt;
      const t = this.targets(b.owner).find((f) => Phaser.Math.Distance.Between(b.x, b.y, f.x, f.y) <= b.size * 0.7 + 19);
      if (t) {
        this.hurt(b.owner, t, b.dmg, b.plague);
        b.onHit?.(t);
        const heavy = b.kind === 'orb' || b.kind === 'plague' || b.kind === 'sword';
        if (b.kind === 'knife' || b.kind === 'spark') this.wfx[b.owner].cuts(b.x, b.y, WEAVE.karma, 11);
        else this.h.fx(b.owner).ring(b.x, b.y, 6, heavy ? 44 : 30, b.plague ? WEAVE.plague : b.kind === 'orb' ? 0xff8ad0 : 0xffd76a, 260, 4, 8);
        if (heavy) this.wfx[b.owner].motes(b.x, b.y, b.plague ? WEAVE.plague : b.kind === 'orb' ? 0xffc4ea : 0xffe9b0, 10, 18, 22, 420);
      }
      if (t || time > b.expiresAt || b.x < -40 || b.x > W + 40 || b.y < -40 || b.y > H + 40) this.shots.splice(i, 1);
    }
  }

  private updateSlashes(time: number): void {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      if (!s.target.active || s.target.hp <= 0 || s.left <= 0) { this.slashes.splice(i, 1); continue; }
      if (time < s.nextAt) continue;
      s.nextAt = time + 375;
      s.left--;
      const lit = this.h.burning(s.target);
      this.wfx[s.owner].cuts(s.target.x, s.target.y, lit ? 0xff8a2a : WEAVE.karma, 24, 2);
      s.target.takeDamage(Math.max(1, Math.round(s.dmg * (lit ? 1.5 : 1))), { dot: true, source: this.h.casterOf(s.owner) });
    }
  }

  // ── Painting ───────────────────────────────────────────────────────────────

  /** Repainted into FateKit's own two layers: `ground` under the fighters, `air` over them. */
  drawWorld(ground: Phaser.GameObjects.Graphics, air: Phaser.GameObjects.Graphics, time: number): void {
    const t = time / 1000;
    for (const o of ['player', 'npc'] as const) {
      const s = this.sides[o];
      const me = this.h.casterOf(o);
      const col = this.h.col(o);
      if (!me?.active) continue;
      if (s.balls.length) {
        ground.lineStyle(1.4, col(0xffd24a), 0.25);
        ground.strokeCircle(me.x, me.y, 64);
        for (const b of s.balls) {
          if (b.fast) for (let k = 1; k <= 5; k++) {
            air.fillStyle(col([0xff5a5a, 0x5fd0ff, 0x8fe07a][b.hue % 3]), 0.4 - k * 0.07);
            air.fillCircle(me.x + Math.cos(b.ang - k * 0.17) * 64, me.y + Math.sin(b.ang - k * 0.17) * 64, 10 - k);
          }
          drawWeaverShot(air, col, 'ball', b.x, b.y, b.ang + Math.PI / 2, 10, t, b.plague, b.hue);
        }
      }
      if (s.flame) this.drawFlame(air, col, o, t, s.flame.plague);
      if (s.charging) {
        const k = 1 - Phaser.Math.Clamp((s.charging.at - time) / 700, 0, 1), a = this.aimAngle(o);
        drawWeaverShot(air, col, 'plague', me.x + Math.cos(a) * 34, me.y + Math.sin(a) * 34, a, 4 + k * 16, t * 2, true);
      }
      if (s.active && s.plagueNext) for (let i = 0; i < 5; i++) {
        const a = t * 2 + i * 1.256;
        air.fillStyle(col(WEAVE.plague), 0.75);
        air.fillCircle(me.x + Math.cos(a) * 27, me.y + Math.sin(a) * 27 + Math.sin(t * 5 + i) * 3, 3 + (i % 2));
      }
      if (time < s.angelUntil) {
        // Folded wings of light at the back.
        const beat = 1 + Math.sin(t * 6) * 0.08;
        for (const d of [-1, 1]) for (let i = 0; i < 4; i++) {
          ground.fillStyle(col(i % 2 ? 0xfff2b8 : 0xffffff), 0.5);
          ground.fillTriangle(me.x + d * 14, me.y + 2, me.x + d * (44 - i * 5) * beat, me.y - 26 + i * 13, me.x + d * 16, me.y + 12);
        }
      }
      if (s.swirl) for (let i = 0; i < 6; i++) {
        for (let k = 3; k >= 0; k--) {
          const p = this.swirlPoint(s, i, time - k * 26);
          const a = (1 - p.k * 0.6) * (1 - k * 0.24);
          air.fillStyle(col(0x5a2a8a), 0.4 * a); air.fillCircle(p.x, p.y, 14 - k * 2);
          if (k) continue;
          air.fillStyle(col(0x0c0714), a); air.fillCircle(p.x, p.y, 9.5);
          air.lineStyle(2, col(0xb06cff), a); air.strokeCircle(p.x, p.y, 9.5);
          air.fillStyle(col(0xd9b8ff), a); air.fillCircle(p.x - 3, p.y - 3, 2.4);
        }
      }
      if (s.die) this.drawModDie(air, col, me.x, me.y - 60, s.die, time);
      if (s.bolt) {
        const k = 1 - Phaser.Math.Clamp((s.bolt.at - time) / BOLT_WARN_MS, 0, 1);
        ground.fillStyle(col(WEAVE.karma), 0.16 + k * 0.2); ground.fillCircle(s.bolt.x, s.bolt.y, BOLT_RADIUS);
        ground.lineStyle(3, col(WEAVE.karmaHot), 0.9); ground.strokeCircle(s.bolt.x, s.bolt.y, BOLT_RADIUS * (1.35 - k * 0.35));
        for (let i = 0; i < 6; i++) {
          const a = i * 1.047 + t * 4;
          ground.lineBetween(s.bolt.x + Math.cos(a) * BOLT_RADIUS * 0.5, s.bolt.y + Math.sin(a) * BOLT_RADIUS * 0.5, s.bolt.x + Math.cos(a) * BOLT_RADIUS * 0.85, s.bolt.y + Math.sin(a) * BOLT_RADIUS * 0.85);
        }
      }
    }
    for (const b of this.shots) drawWeaverShot(air, this.h.col(b.owner), b.kind, b.x, b.y, Math.atan2(b.vy, b.vx), b.size, t, b.plague, b.hue);
    for (const f of this.plagued.keys()) for (let i = 0; i < 4; i++) {
      const p = (t * 0.8 + i / 4) % 1;
      air.fillStyle(WEAVE.plague, 0.75 * (1 - p));
      air.fillCircle(f.x + Math.sin(i * 4 + t * 2) * 17, f.y - 6 - p * 30, 3.6 * (1 - p) + 1);
    }
    for (const sl of this.slashes) {
      // The Demon's mark: a little pair of horns over whoever is being cut.
      const c = this.h.col(sl.owner), x = sl.target.x, y = sl.target.y - 46 + Math.sin(t * 6) * 2;
      air.fillStyle(c(0xe0283c), 0.95); air.fillCircle(x, y, 5);
      air.fillStyle(c(0xf0e6cc), 1);
      for (const d of [-1, 1]) air.fillTriangle(x + d * 2, y - 3, x + d * 6, y - 2, x + d * 8, y - 10);
    }
  }

  private drawFlame(g: Phaser.GameObjects.Graphics, col: ColorFn, o: Owner, t: number, plague: boolean): void {
    const me = this.h.casterOf(o), a = this.aimAngle(o), r = splashOf(me, 195);
    const hues = plague ? [0x2f5a1c, 0x5fae2a, 0xa8e060, 0xf0ffc0] : [0xa81c08, 0xf0501a, 0xffa030, 0xfff0a0];
    for (let layer = 0; layer < 4; layer++) for (let i = 0; i < 13; i++) {
      const p = (t * 2.6 + i / 13 + layer * 0.03) % 1;
      if (p > 1 - layer * 0.17) continue;
      const spread = Math.sin(i * 7.3 + layer) * 0.4 * p;
      const d = 26 + p * (r - 30);
      g.fillStyle(col(hues[layer]), (1 - p) * 0.75 + 0.1);
      g.fillCircle(me.x + Math.cos(a + spread) * d, me.y + Math.sin(a + spread) * d - p * 6, (7 + p * 21) * (1 - layer * 0.21));
    }
  }

  private drawModDie(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, d: { mod: CardModId; at: number }, time: number): void {
    const k = 1 - Phaser.Math.Clamp((d.at - time) / MOD_ROLL_MS, 0, 1);
    const mod = k > 0.8 ? d.mod : CARD_MODS[Math.floor(time / 55) % CARD_MODS.length].id;
    const def = MOD_BY_ID.get(mod)!;
    const lift = Math.sin(k * Math.PI) * 18, spin = (1 - k) * 8, c = Math.cos(spin) * 12, s = Math.sin(spin) * 12;
    const pts = [[-c + s, -s - c], [c + s, s - c], [c - s, s + c], [-c - s, -s + c]].map(([px, py]) => new Phaser.Math.Vector2(x + px, y - lift + py));
    g.fillStyle(col(0x0c0714), 1); g.fillPoints(pts.map((p) => new Phaser.Math.Vector2(p.x + 2, p.y + 3)), true);
    g.fillStyle(col(def.color), 1); g.fillPoints(pts, true);
    g.lineStyle(2, col(WEAVE.glint), 1); g.strokePoints(pts, true, true);
    modGlyph(g, mod, x, y - lift, 6);
  }

  // ── Player HUD ─────────────────────────────────────────────────────────────

  private buildHud(): void {
    if (this.pile) return;
    const scene = this.h.scene;
    for (let i = 0; i < HAND_MAX + 1; i++) this.slots.push(new CardSprite(scene, 200));
    const g = scene.add.graphics().setDepth(200).setScrollFactor(0);
    const n = scene.add.text(0, 0, '', { fontSize: '12px', fontFamily: SERIF, fontStyle: 'bold', color: '#ffe3a0', stroke: '#0c0714', strokeThickness: 3 })
      .setOrigin(0.5).setDepth(201).setScrollFactor(0);
    const hit = scene.add.zone(0, 0, 46, 62).setDepth(202).setScrollFactor(0).setInteractive({ useHandCursor: true });
    this.pile = { g, n, hit };
    this.label = scene.add.text(scene.scale.width / 2, this.h.handY() + CARD_H / 2 + 17, '', {
      fontSize: '11px', fontFamily: SERIF, color: '#f6ead0', stroke: '#0c0714', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(201).setScrollFactor(0);
  }

  private teardownHud(): void {
    this.closeChoice();
    this.closePurge();
    this.picker?.destroy();
    this.picker = null;
    this.picking = false;
    for (const s of this.slots) s.root.destroy();
    this.slots = [];
    if (this.pile) { this.pile.g.destroy(); this.pile.n.destroy(); this.pile.hit.destroy(); this.pile = null; }
    this.label?.destroy();
    this.label = null;
  }

  private openStarters(): void {
    this.picking = true;
    this.picker = new FatePicker(this.h.scene, 'Choose a deck', 'Three cards to weave with. You add the rest as you go.',
      WEAVER_STARTERS.map((d) => ({
        name: d.name, tagline: d.tagline, color: d.color,
        fan: d.cards.map((id) => ({ paint: (g: Phaser.GameObjects.Graphics, w: number, h: number) => drawTarotCard(g, id, { w, h }) })),
        lines: d.cards.map((id) => ({ text: TAROT_BY_ID.get(id)!.name, note: '', color: TAROT_BY_ID.get(id)!.color })),
      })),
      (i) => {
        this.picker?.destroy();
        this.picker = null;
        this.picking = false;
        this.deal(this.sides.player, WEAVER_STARTERS[i].cards);
      }, STARTER_MS, Math.floor(Math.random() * WEAVER_STARTERS.length));
  }

  private refreshHud(time: number): void {
    const s = this.sides.player;
    if (!s.active || !this.pile) return;
    const y = this.h.handY(), t = time / 1000;
    this.slots.forEach((c, i) => {
      const card = s.hand[i];
      c.root.setVisible(!!card && !this.picking);
      if (!card) return;
      const sel = i === s.sel, hov = i === this.hovered;
      const attack = card.type !== 'angel' && card.type !== 'martyr' && card.type !== 'reaper';
      c.paint(card, CARD_W, CARD_H, { selected: sel, plague: s.plagueNext && attack });
      c.root.setPosition(this.slotX(i), y + (sel ? 6 : hov ? 3 : 0) + Math.sin(t * 2 + i) * 0.8).setScale(sel ? 1.1 : hov ? 1.05 : 1);
    });

    const px = this.pileX(), g = this.pile.g;
    g.clear();
    g.setVisible(!this.picking);
    this.pile.n.setVisible(!this.picking).setPosition(px, y + 18).setText(`${s.draw.length}/${s.deck.length}`);
    this.pile.hit.setPosition(px, y);
    const thick = Math.min(4, Math.ceil(s.draw.length / 2));
    for (let i = thick; i >= 0; i--) {
      g.fillStyle(i ? 0x120a1c : WEAVE.robeDark, s.draw.length ? 1 : 0.35);
      g.fillRoundedRect(px - 19 + i * 1.6, y - 27 + i * 1.6, 38, 54, 5);
      g.lineStyle(1.4, WEAVE.trim, s.draw.length ? 0.9 : 0.3);
      g.strokeRoundedRect(px - 19 + i * 1.6, y - 27 + i * 1.6, 38, 54, 5);
    }
    g.fillStyle(WEAVE.robeLit, 1);
    g.fillTriangle(px, y - 16, px + 11, y, px - 11, y); g.fillTriangle(px, y + 16, px + 11, y, px - 11, y);
    g.fillStyle(WEAVE.eye, 1); g.fillEllipse(px, y, 15, 9);
    g.fillStyle(WEAVE.ink, 1); g.fillCircle(px, y, 3.2);
    // The free card on its way.
    if (s.hand.length < HAND_FREE) {
      g.fillStyle(WEAVE.trim, 0.9);
      g.fillRect(px - 19, y + 29, 38 * Math.min(1, s.drawAccum / FREE_DRAW_MS), 2.6);
    }

    const card = s.hand[this.hovered >= 0 ? this.hovered : s.sel];
    if (this.choice) {
      const c = this.choice;
      const id = c.hover >= 0 ? c.options[c.hover] : null;
      const plus = this.h.hasUpgrade('player', 'e');
      this.label?.setText(id ? `${TAROT_BY_ID.get(id)!.name}: ${TAROT_BY_ID.get(id)!.blurb}`
        : c.picked.size ? `Take a second for ${K.second} karma, or press E to finish`
        : plus ? 'Take a card, or press E to throw all three' : 'Take a card for your deck');
      const cy = y + 118;
      c.bar.clear();
      c.bar.fillStyle(0x0c0714, 0.55); c.bar.fillRoundedRect(this.h.scene.scale.width / 2 - 146, cy - 54, 292, 114, 12);
      c.bar.fillStyle(WEAVE.trim, 0.9);
      c.bar.fillRect(this.h.scene.scale.width / 2 - 60, cy + 58, 120 * Phaser.Math.Clamp((c.until - time) / (c.picked.size ? SECOND_PICK_MS : CHOICE_MS), 0, 1), 2.4);
      c.cards.forEach((sp, i) => {
        sp.paint({ type: c.options[i], mods: [] }, 58, 80, { selected: c.hover === i, dim: c.picked.has(i) });
        sp.root.setY(cy - 8 - (c.hover === i ? 5 : 0));
      });
    } else if (card) {
      const def = TAROT_BY_ID.get(card.type)!;
      const mods = card.mods.map((m) => MOD_BY_ID.get(m)!.name).join(' ');
      this.label?.setText(`${mods ? mods + ' ' : ''}${def.name}: ${card.type === 'queen' ? `${def.blurb} (${s.deck.filter((x) => x.type === 'king').length})` : def.blurb}${card.uses > 1 ? ` · ${card.uses} uses` : ''}`);
    } else this.label?.setText('Right-click to draw a card for karma');
    this.label?.setVisible(!this.picking).setY(this.choice ? y + 118 + 72 : y + CARD_H / 2 + 17);

    if (this.purge) {
      const p = this.purge;
      const n = p.marked.size;
      p.label.setText(n ? `${n} card${n === 1 ? '' : 's'} gone for good, −${Math.min(Math.ceil(s.karma), n * K.purge)} karma${this.h.hasUpgrade('player', 'q') ? `, ${n * 8} red shots` : ''}`
        : 'Click the cards you want out of your deck. One has to stay.');
      p.ink.clear();
      for (const c of p.cards) {
        const on = p.marked.has(c.card);
        c.sprite.root.setScale(on ? 0.94 : c.hover ? 1.08 : 1);
        if (!on) continue;
        const { x, y: cy } = c.sprite.root;
        p.ink.fillStyle(0x5a0510, 0.45); p.ink.fillRoundedRect(x - 29, cy - 40, 58, 80, 6);
        p.ink.lineStyle(6, 0x2a0208, 1); p.ink.lineBetween(x - 22, cy - 30, x + 22, cy + 30); p.ink.lineBetween(x + 22, cy - 30, x - 22, cy + 30);
        p.ink.lineStyle(3, WEAVE.karmaHot, 1); p.ink.lineBetween(x - 22, cy - 30, x + 22, cy + 30); p.ink.lineBetween(x + 22, cy - 30, x - 22, cy + 30);
      }
    }
  }

  // ── Online ─────────────────────────────────────────────────────────────────

  /** What the other player's own game says their Fateweaver did. */
  replay(parts: string[], tx: number, ty: number): void {
    const s = this.sides.npc;
    const me = this.h.casterOf('npc');
    const num = (i: number) => Number(parts[i]) || 0;
    switch (parts[0]) {
      case 'form': if (num(1)) this.enter('npc'); else this.leave('npc', true); break;
      case 'k': s.karma = Phaser.Math.Clamp(num(1), 0, MAX_KARMA); break;
      // Their screen is this one flipped, so the strike lands on them rather than on raw coordinates.
      case 'b': this.strike('npc', me.x, me.y); break;
      case 'w': {
        const mods = [...(parts[2] ?? '')].map((d) => CARD_MODS[Number(d)]?.id).filter((m): m is CardModId => !!m);
        if (TAROT_BY_ID.has(parts[1] as TarotId)) this.playCard('npc', parts[1] as TarotId, mods, parts[3] === '1', num(4), true, tx, ty);
        break;
      }
      case 'm': { const mod = CARD_MODS[num(1)]; if (mod) s.die = { mod: mod.id, at: this.now() + MOD_ROLL_MS, card: this.make('fool') }; break; }
      case 'q': this.purgeBurst('npc', Phaser.Math.Clamp(num(1), 1, 30), parts[2] === '1'); break;
    }
  }

  /** Used by headless checks. */
  peek(o: Owner): Side { return this.sides[o]; }
}
