import Phaser from 'phaser';
import { Fighter, DamageOpts, splashOf } from '../../entities/Fighter';
import { TroopBody } from '../../entities/TroopBody';
import type { Projectile } from '../../combat/Projectile';
import type { Infusable } from '../../combat/Infusables';
import { graftBoost, graftDamageMult } from '../../combat/SummonGraft';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, KitObjective, Owner } from './KitModule';
import {
  JovialityAvatar, JovialityColorFn, JOV,
  drawAimTag, drawGift, drawGiftPips, drawHeldScroll, drawOrnament, drawScroll, drawShatter, drawTree, drawUnwrap,
} from './JovialityVisuals';
import {
  drawCaneSpear, drawConfetti, drawDropMark, drawGiantGift, drawGoldenGift, drawGrandTree, drawKrampusOrnament, drawMimic, drawMimicTell,
  drawPaperBurst, drawPaperRoll, drawPremiumTrim, drawRefund, drawRefundSlips, drawSapped, drawSleigh,
} from './FestivityUpgradeVisuals';
import { BOON_COLOR, BOON_EMOJI, BOON_KINDS, BOON_NAME, BOON_RIBBON, BoonBook, GIFT_KINDS, type BoonKind, type GiftKind } from './FestivityBoons';
import { BOX_HP, WrapDesk, spend, type Box, type Roll } from './FestivityWrap';
import { BaseAvatar } from './ElementVisuals';
import { WISHES, wishesOf, wishText } from '../../data/FestivityWishes';
import {
  ABSTRACT_COMBINED_ELEMENTS, ABSTRACT_ELEMENTS, COMBINED_ELEMENTS, DIVINE_ELEMENTS, ELEMENTS, type ElementDef,
  CRATE_ELEMENTS, GARDEN_ELEMENTS, VOID_ELEMENTS, INVASION_ELEMENTS, KING_ELEMENTS, MARKET_ELEMENTS, MINE_ELEMENTS, QUEST_ELEMENTS, SEA_ELEMENTS, TEST_ELEMENTS, TROPHY_ELEMENTS, FINALE_ELEMENTS, UNSTABLE_ELEMENTS, VAULT_ELEMENTS,
} from '../../data/ElementRoster';

type Body = Phaser.Physics.Arcade.Body;
const BOTH: Owner[] = ['player', 'npc'];

export const JOVIALITY_ELEMENT_ID = 'joviality';
export const JOV_ID = { ornament: 'jov-ornament', gift: 'jov-gift', wishlist: 'jov-wishlist', wrap: 'jov-wrap', tree: 'jov-tree', pierce: 'jov-pierce' };

// ── Ornament (Click) ──────────────────────────────────────────────────────────
// No cooldown: one ornament per click. Each is red (damages) or green (heals) — whoever it hits.
const ORN_RANGE = 520, ORN_SPEED = 640, ORN_R = 13, ORN_PAD = 11, ORN_DMG = 14, ORN_HEAL = 14, ORN_BURST = 1.5;
/** Thrown "into yourself": a little hop up off the hand and down onto your own head. */
const SELF_TOSS_MS = 260;
const SHATTER_MS = 320;
/** The bot has no click finger: it throws at most this often. */
const BOT_THROW_MS = 190;

// Refunds (Click upgrade): a green on an enemy or a red on yourself is taken back.
const REFUND_MAX = 3, REFUND_MS = 5000, REFUND_SHOW_MS = 620;

// ── Focuses ───────────────────────────────────────────────────────────────────
/** Naughty List: colours in a fixed order (two reds to a green) and heavier reds; one wish, thinner paper. */
const NAUGHTY_ORN_DMG = 18, NAUGHTY_WISHES = 1, NAUGHTY_BOX_HP = 20;
/** Dear Santa: quicker wishes that hurry each other, undone faster by damage; gifts do not wait around. */
const SANTA_WISH_SECONDS = 16, SANTA_HURRY_SECONDS = 5, SANTA_PUSHBACK_MULT = 2, SANTA_GIFT_MULT = 0.5;
/** Prankster: every gift goes off in their face; thicker paper. */
const PRANK_DMG = 18, PRANK_BOX_HP = 50, PRANK_ORN_DMG = 10;

// ── Gift! (E) ─────────────────────────────────────────────────────────────────
const GIFT_RANGE = 400, GIFT_SIZE = 18, GIFT_MS = 20000, GIFT_TOUCH = 16, UNWRAP_MS = 520;
/** How near a husk comes before it wanders over to a gift. */
const GIFT_NOTICE = 150;
// Kill of kindness (E upgrade): it comes off a sleigh and goes off where it lands.
const SLEIGH_MS = 750, SLEIGH_R = 95, SLEIGH_DMG = 22, CONFETTI_MS = 900;
// Personalized gift (R upgrade)
const PREMIUM_UNITS = 2;

// ── Wishlist (R) ──────────────────────────────────────────────────────────────
const WISH_SECONDS = 24, WISH_MAX = 3;
/** Each point of damage taken pushes every wish back this many seconds. */
const WISH_PUSHBACK = 0.12;
const SCROLL_UNROLL_MS = 260;

// ── Wrap (F) ──────────────────────────────────────────────────────────────────
const ROLL_SPEED = 430, ROLL_RANGE = 620, ROLL_R = 24, ROLL_GIFTS = 6;
/** A kit's own shot is told from its summons by how fast it goes. */
const SHOT_SPEED = 230;
/** Somebody who cannot be held is only hit by it. */
const ROLL_DMG = 15;
// Speedy delivery (F upgrade)
const GRAB_R = 82, THROW_RANGE = 470, THROW_DMG = 26, THROW_SPLASH_R = 70, THROW_SPLASH_DMG = 14, CARRY_SLOW = 0.8;

// ── Merry Christmas to All! (Q) ───────────────────────────────────────────────
const TREE_RANGE = 300, TREE_MS = 12000;
/** Presents stay on the floor this long after the tree goes. */
const PRESENT_LINGER_MS = 5000, PRESENT_DROP_MS = 520, PRESENT_TOUCH = 18;
/** Ultimate Joy (Q upgrade). */
const JOY_GOLD = 3;

// ── Mastery: Krampus ──────────────────────────────────────────────────────────
const MIMIC_CHANCE = 0.5, MIMIC_DMG = 14;
const MIMIC_MIN = 2, MIMIC_MAX = 5, MIMIC_SPEED = 165, MIMIC_ROAM_MS = 12000, MIMIC_LATCH_MS = 8000, MIMIC_HEAL = 3, MIMIC_HEAL_EVERY = 1000;
const CANE_CD_MS = 10000, CANE_SPEED = 860, CANE_RANGE = 1100, CANE_PAD = 16, CANE_DMG = 16, CANE_PER = 4, CANE_CAP = 90, CANE_GIFT_R = 30;

/** Relays a co-op ally should see too (the arena is shared there, so nothing is turned round). */
const SHARED_RELAY = /^jvl-(next|aim|gift|cut|wish|claim|rfd|pierce)(:|$)/;

/** Every element a wishlist can ask for. */
function wishRoster(): ElementDef[] {
  const seen = new Set<string>();
  const out: ElementDef[] = [];
  for (const d of [
    ...ELEMENTS, ...COMBINED_ELEMENTS, ...ABSTRACT_ELEMENTS, ...ABSTRACT_COMBINED_ELEMENTS, ...DIVINE_ELEMENTS,
    ...VAULT_ELEMENTS, ...UNSTABLE_ELEMENTS, ...QUEST_ELEMENTS, ...MINE_ELEMENTS, ...CRATE_ELEMENTS, ...MARKET_ELEMENTS, ...SEA_ELEMENTS, ...INVASION_ELEMENTS, ...KING_ELEMENTS, ...GARDEN_ELEMENTS, ...VOID_ELEMENTS, ...TROPHY_ELEMENTS, ...TEST_ELEMENTS, ...FINALE_ELEMENTS,
  ]) {
    if (seen.has(d.id)) continue;
    seen.add(d.id);
    out.push(d);
  }
  return out;
}

export interface JovialityExtras {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
  addEnemyBody(f: Fighter): void;
  removeEnemyBody(f: Fighter): void;
  addPlayerPart(f: Fighter): void;
  removePlayerPart(f: Fighter): void;
  /** Everything on the field that is not a fighter: the paper catches every kit's shots, not only the arena's. */
  things(): Infusable[];
  stripTop(): number;
}

interface Pt { x: number; y: number }
interface Ornament { x: number; y: number; ang: number; born: number; red: boolean; self: boolean; travelled: number; dead: boolean }
interface Burst { x: number; y: number; born: number; color: number; ms: number; r?: number; kind: 'shatter' | 'unwrap' | 'refund' | 'confetti' | 'paper' | 'sapped' }
interface Gift {
  id: number; x: number; y: number; kind: GiftKind; units: number; mimic: boolean;
  born: number; until: number;
  /** It is still up in a sleigh until then (Kill of kindness), or already down. */
  landAt: number; sky: boolean; landed: boolean;
  /** When a bot starts to care about it. */
  wantAt: number;
}
interface Wish { id: string; emoji: string; name: string; left: number }
interface Present { id: number; x: number; y: number; fromX: number; fromY: number; kind: GiftKind; units: number; born: number; until: number }
interface Tree { x: number; y: number; born: number; until: number; grand: boolean }
interface Mimic { x: number; y: number; color: number; born: number; until: number; latchedAt: number; healAt: number; seat: number; seed: number }
interface Cane { x: number; y: number; ang: number; k: number; dmg: number; travelled: number; hit: Set<Fighter>; dead: boolean }

interface Side {
  ornaments: Ornament[];
  /** The colour of the next ornament (shown by the hat and the bauble over the head). */
  nextRed: boolean;
  /** Right-click: the next ornaments go straight into yourself, not at the enemy. */
  selfAim: boolean;
  lastThrowAt: number;
  /** Naughty List: ornaments thrown, for the fixed colour order. */
  thrown: number;
  /** Refunds (Click upgrade): when each spent slot was spent. */
  refunds: number[];
  bursts: Burst[];
  gifts: Gift[];
  rolls: Roll[];
  wishes: Wish[];
  /** The wish the next Wishlist cast writes down (set by the menu or the bot just before casting). */
  pendingWish: string | null;
  /** Personalized gift: what may be inside, and how it is wrapped. */
  picks: Set<BoonKind>; premium: boolean; golden: boolean;
  tree: Tree | null;
  presents: Present[];
  mimics: Mimic[];
  canes: Cane[];
  caneAt: number;
  /** Every gift this side's enemies have opened this match (Q drops one present for each). */
  given: { kind: GiftKind; units: number }[];
  lastHp: number;
  lastHitAt: number;
}

const makeSide = (): Side => ({
  ornaments: [], nextRed: Math.random() < 0.5, selfAim: false, lastThrowAt: -99999, thrown: 0, refunds: [], bursts: [], gifts: [], rolls: [], wishes: [], pendingWish: null,
  picks: new Set(), premium: false, golden: false, tree: null, presents: [], mimics: [], canes: [], caneAt: -99999, given: [], lastHp: -1, lastHitAt: -99999,
});

interface Menu {
  openedAt: number;
  cells: { x: number; y: number; def: ElementDef; text: Phaser.GameObjects.Text }[];
  title: Phaser.GameObjects.Text;
  hover: Phaser.GameObjects.Text;
  gfx: Phaser.GameObjects.Graphics;
  area: { x: number; y: number; w: number; h: number };
  cx: number;
  cy: number;
}

const BAR_CELL = 32, BAR_GAP = 4;

/**
 * Festivity (id `joviality`): a Christmas elf. See `src/elements/joviality.ts` for the five keys.
 *
 * It hands the enemy boosts that last the match and gets every one of them back under its tree. Gifts lie where they are
 * put and only enemies can open them: a bot wanders over when it suits it, a person is never made to. What boosts are worth
 * is `FestivityBoons`; a wish gives an element's real ones (`data/FestivityWishes.ts`); the present somebody is shut in is
 * `FestivityWrap`.
 *
 * Buffs: this kit is the one writer of `giftIncomingMult` / `giftCooldownMult` / `giftSpeedMult` / `giftDodge` on every body
 * it has buffed. Damage dealt is folded into the *victim's* incoming factor, so it needs no outgoing-damage hook.
 *
 * Online (`jvl-*`): the giver's machine decides what is in a gift and where it is, and sends it with an id; whoever opens one
 * says so by id from their own machine. Both keep the same boosts. Ids, never positions, are what the two agree on.
 */
export class JovialityKit implements KitModule {
  readonly id = JOVIALITY_ELEMENT_ID;
  private api: KitArenaApi & JovialityExtras;
  private readonly pcol: JovialityColorFn;
  private readonly ncol: JovialityColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  /** The giant presents, over every layer of whoever is inside (and under the health bars, at 10). */
  private boxGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;
  private hudTexts: Phaser.GameObjects.Text[] = [];
  private hudKey = '';
  /** Gift buffs currently shown in the player's status tray (cleared when they go). */
  private trayIds = new Set<string>();

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private book = new BoonBook();
  private desk: WrapDesk;
  private menu: Menu | null = null;
  /** A click that closed the menu must be let go before it throws an ornament. */
  private clickLatched = false;
  private rmbLatched = false;
  private t = 0;
  private seq = 1;
  /** R upgrade: a press that began on the wishlist bar belongs to it. */
  private barDown = false;
  private barOwns = false;
  private barHover = -1;
  /** Where kits' own things were a moment ago, while a roll is out, to tell shots from summons. */
  private seen = new Map<object, { x: number; y: number; at: number }>();
  /** Health of everyone in the fight last frame, for lifesteal. */
  private hpWas = new Map<Fighter, number>();
  /** The bot strolls to a gift in short spells. */
  private strollUntil = 0;
  private strollNext = 0;
  private grabbedAt = 0;

  constructor(api: KitArenaApi & JovialityExtras) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
    const kit = this;
    this.desk = new WrapDesk({
      api, get now() { return kit.now; },
      onOpened: (owner, box, x, y) => this.boxOpened(owner, box, x, y),
      onLanded: (owner, box) => this.boxLanded(owner, box),
    });
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): JovialityColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Body | null)?.halfWidth || 20; }
  private get duelOnline(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  /** An x or an angle off the wire: a duel's other machine sees the arena turned round, a co-op ally does not. */
  private mx(x: number): number { return this.duelOnline ? this.api.width - x : x; }
  private ma(a: number): number { return this.duelOnline ? Math.PI - a : a; }

  private focus(owner: Owner, name: 'naughty' | 'santa' | 'prankster'): boolean { return this.api.hasFocus(owner, `joviality-${name}`); }
  /** Red, green and a gift's wrapping are codes, so a focus leaves them their own colours. */
  private codeCol(owner: Owner): JovialityColorFn {
    const f = this.focus(owner, 'naughty') || this.focus(owner, 'santa') || this.focus(owner, 'prankster');
    return f ? (c) => c : this.col(owner);
  }
  private ornDmg(owner: Owner): number { return this.focus(owner, 'naughty') ? NAUGHTY_ORN_DMG : this.focus(owner, 'prankster') ? PRANK_ORN_DMG : ORN_DMG; }
  private boxHp(owner: Owner): number { return this.focus(owner, 'naughty') ? NAUGHTY_BOX_HP : this.focus(owner, 'prankster') ? PRANK_BOX_HP : BOX_HP; }
  private giftMs(owner: Owner): number { return GIFT_MS * (this.focus(owner, 'santa') ? SANTA_GIFT_MULT : 1); }
  private wishMax(owner: Owner): number { return this.focus(owner, 'naughty') ? NAUGHTY_WISHES : WISH_MAX; }
  private wishSeconds(owner: Owner): number { return this.focus(owner, 'santa') ? SANTA_WISH_SECONDS : WISH_SECONDS; }

  private isJov(owner: Owner): boolean { return (owner === 'player' ? this.api.elementId : this.api.npcElementId) === JOVIALITY_ELEMENT_ID; }
  private up(owner: Owner, slot: string): boolean { return this.isJov(owner) && this.api.hasUpgrade(owner, slot); }
  private mastered(owner: Owner): boolean { return this.isJov(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn()); }
  private hasPierce(owner: Owner): boolean { return this.mastered(owner) && (owner === 'player' ? this.api.masteryBind('shift') : this.api.npcMasteryBind('shift')) === JOV_ID.pierce; }
  private stat(owner: Owner, key: string, n = 1): void { if (owner === 'player') this.api.addMasteryStat(key, n); }
  /** Not silenced, disarmed or stunned: the extra buttons go by the same rule as the abilities. */
  private free(f: Fighter): boolean { return Date.now() >= Math.max(f.disarmedUntil, f.silencedUntil, f.stunnedUntil); }

  /** Whether this sim decides what this side's kit does (an online opponent or co-op ally is only drawn here). */
  private simulates(owner: Owner): boolean { return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion); }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }
  /** Those with hands: a soldier's or a present's body opens nothing and cannot be wrapped. */
  private peopleOf(owner: Owner): Fighter[] { return this.targetsOf(owner).filter((f) => !(f instanceof TroopBody)); }

  private nearestTarget(owner: Owner, x: number, y: number): Fighter | null {
    let best: Fighter | null = null, bestD = Infinity;
    for (const t of this.peopleOf(owner)) { const d = Math.hypot(t.x - x, t.y - y); if (d < bestD) { bestD = d; best = t; } }
    return best;
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && (!this.api.isInvasion || SHARED_RELAY.test(id))) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void { Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 }); }
  private burst(owner: Owner, kind: Burst['kind'], x: number, y: number, color: number, ms: number, r?: number): void { this.side(owner).bursts.push({ x, y, born: this.now, color, ms, r, kind }); }

  private hit(owner: Owner, t: Fighter, dmg: number, opts?: DamageOpts): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: f, sourceX: f.x, sourceY: f.y, ...opts });
  }
  private blast(owner: Owner, x: number, y: number, r: number, dmg: number, except?: Fighter): void {
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) if (t !== except && Math.hypot(t.x - x, t.y - y) <= r + this.bodyR(t) * 0.6) this.hit(owner, t, dmg, { sourceX: x, sourceY: y, aoe: true });
    this.api.notifyAoe(x, y, r, owner, dmg);
  }

  private clampToArena(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }
  private within(f: Fighter, x: number, y: number, range: number, pad = 24): Pt {
    const d = Math.hypot(x - f.x, y - f.y), k = d > range ? range / d : 1;
    return this.clampToArena(f.x + (x - f.x) * k, f.y + (y - f.y) * k, pad);
  }

  // ── Boosts ─────────────────────────────────────────────────────────────────

  /** `f` opens a gift. `giver` is the Festivity side it came from (it counts toward their tree); null for their own presents. */
  private grant(f: Fighter, kind: GiftKind, giver: Owner | null, units = 1, mimic = false): void {
    const at = { x: f.x, y: f.y };
    if (giver) {
      // Banked first: the tree remembers it even if what is inside finishes them.
      this.side(giver).given.push({ kind, units });
      this.stat(giver, 'giftsOpened');
      if (mimic) { this.sfx(giver, 'crystal-shatter', f.x, 0.6, 0.5); this.burst(giver, 'sapped', f.x, f.y, JOV.red, 420); this.hit(giver, f, MIMIC_DMG); }
      // Prankster: it goes off before the Shield or Ward inside can soften it.
      if (this.focus(giver, 'prankster')) { this.burst(giver, 'shatter', f.x, f.y, JOV.red, SHATTER_MS); this.sfx(giver, 'flame-burst', f.x, 1.5, 0.45); this.hit(giver, f, PRANK_DMG); }
      if (!this.alive(f)) return;
    }
    this.book.addGift(f, kind, units);
    this.burst(giver ?? (f === this.api.player ? 'player' : 'npc'), 'unwrap', at.x, at.y, BOON_COLOR[kind], UNWRAP_MS);
    Sfx.playAt('sparkle', f.x, { rate: (kind === 'gold' ? 0.8 : 1.1) + Math.random() * 0.2, volume: 0.5 });
  }

  /** Single writer of every gift field. Damage dealt rides on the *victim's* incoming factor. */
  private applyBoons(dt: number): void {
    const p = this.api.player, n = this.api.npc, book = this.book;
    if (!book.all.size) return;
    const mine = book.totals(p), theirs = this.api.isInvasion ? null : book.totals(n);
    const touched = new Set<Fighter>(book.all.keys());
    touched.add(p);
    for (const e of this.api.enemies) touched.add(e);
    if (!this.api.isInvasion) touched.add(n);
    for (const f of touched) {
      if (!f || !f.active) { book.all.delete(f); this.hpWas.delete(f); continue; }
      const t = book.totals(f);
      f.giftIncomingMult = t.taken * (f === p ? theirs?.dmg ?? 1 : f === n && this.api.isInvasion ? 1 : mine.dmg);
      f.giftCooldownMult = t.cd; f.giftSpeedMult = t.speed; f.giftDodge = t.dodge;
      book.tick(f, t, dt);
      // Lifesteal: what the other side lost since last frame.
      const was = this.hpWas.get(f); this.hpWas.set(f, f.hp);
      const thief = f === p ? n : p, rate = f === p ? theirs?.leech ?? 0 : mine.leech;
      if (was !== undefined && f.hp < was && rate > 0 && this.alive(thief) && !thief.netGhost && !(f instanceof TroopBody)) thief.heal(Math.max(1, Math.round((was - f.hp) * rate)));
    }
  }

  /** Every boost on the local player: a box a gift, the count being how many, and a box for each element wished for. */
  private updateTray(): void {
    const p = this.api.player, b = p && p.active ? this.book.all.get(p) : undefined, live = new Set<string>();
    const show = (id: string, name: string, emoji: string, color: number, description: string, count: number): void => { live.add(id); this.api.setStatusIndicator(id, { name, emoji, color, description, count, priority: 125 }); };
    if (b) {
      for (const k of GIFT_KINDS) if (b.units[k] > 0 || (k === 'gold' && b.sap > 0)) show(`jov-gift-${k}`, k === 'gold' ? 'Potency' : `Gift: ${BOON_NAME[k]}`, BOON_EMOJI[k], BOON_COLOR[k], this.book.giftText(p, k), Math.max(1, b.units[k]));
      const times = new Map<string, number>();
      for (const w of b.wishes) times.set(w.element, (times.get(w.element) ?? 0) + 1);
      for (const [id, n] of times) { const d = this.def(id); show(`jov-wish-${id}`, `Wish: ${d?.name ?? id}`, d?.emoji ?? '📜', d?.color ?? JOV.gold, this.book.wishText(id), Math.round(n / Math.max(1, wishesOf(id).length))); }
    }
    for (const id of this.trayIds) if (!live.has(id)) this.api.setStatusIndicator(id, null);
    this.trayIds = live;
  }
  private clearTray(): void { for (const id of this.trayIds) this.api.setStatusIndicator(id, null); this.trayIds.clear(); }
  private clearBoonFields(f: Fighter): void { f.giftIncomingMult = 1; f.giftCooldownMult = 1; f.giftSpeedMult = 1; f.giftDodge = 0; }

  private roster: ElementDef[] | null = null;
  private wishable(): ElementDef[] { return this.roster ??= wishRoster().filter((d) => WISHES[d.id]); }
  private def(id: string): ElementDef | undefined { return this.wishable().find((d) => d.id === id); }

  // ── Ornament ──────────────────────────────────────────────────────

  doOrnament(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner), f = this.fighter(owner), ang = Math.atan2(ty - f.y, tx - f.x);
    s.ornaments.push({ x: f.x, y: f.y, ang, born: this.now, red: s.nextRed, self: s.selfAim, travelled: 0, dead: false });
    s.lastThrowAt = this.now;
    this.avatar(owner)?.play('punch', s.selfAim ? -Math.PI / 2 : ang, 140);
    this.sfx(owner, 'whoosh', f.x, 1.6, 0.3);
    this.rollNext(owner);
  }

  /** The next one is rolled by whoever throws it (an online opponent's arrives as `jvl-next`). */
  private rollNext(owner: Owner): void {
    if (!this.simulates(owner)) return;
    const s = this.side(owner);
    s.nextRed = this.focus(owner, 'naughty') ? ++s.thrown % 3 !== 0 : Math.random() < 0.5;
    this.relay(owner, `jvl-next:${s.nextRed ? 'r' : 'g'}`);
  }

  /** Right-click: throw at the cursor ⇄ straight into yourself. */
  private toggleAim(owner: Owner): void {
    const s = this.side(owner);
    s.selfAim = !s.selfAim;
    this.relay(owner, `jvl-aim:${s.selfAim ? 's' : 'e'}`);
    this.sfx(owner, 'crystal-chime', this.fighter(owner).x, s.selfAim ? 1.4 : 1.8, 0.3);
  }

  /** Red hurts, green heals: friend, foe or yourself. */
  private bless(owner: Owner, t: Fighter, red: boolean, dmg: number, heal: number, opts?: DamageOpts): void {
    if (!this.simulates(owner) || !this.alive(t)) return;
    const f = this.fighter(owner);
    if (red) { if (t === f) Fighter.asNonAllyDamage(() => f.takeDamage(dmg, { selfInflicted: true })); else this.hit(owner, t, dmg, opts); }
    // Their machine owns their health: tell it.
    else if (t.netGhost) { if (t === this.api.npc && this.duelOnline) this.api.broadcast(`jvl-heal:${heal}`); }
    else if (!(t instanceof TroopBody)) t.heal(heal);
  }

  private smash(owner: Owner, o: Ornament, t: Fighter): void {
    this.burst(owner, 'shatter', t.x, t.y - (o.self ? 10 : 0), o.red ? JOV.red : JOV.green, SHATTER_MS, ORN_BURST);
    this.sfx(owner, 'crystal-shatter', t.x, 1.3 + Math.random() * 0.2, 0.4);
    // Healing them or hurting yourself is a mistake a refund slot can pay for.
    if (this.simulates(owner) && !(t instanceof TroopBody) && o.red === (t === this.fighter(owner)) && this.refund(owner, t, o.red)) return;
    this.bless(owner, t, o.red, this.ornDmg(owner), ORN_HEAL);
  }

  // ── Refunds (Click upgrade) ────────────────────────────────────────────────

  /** Slots still to spend. Each one comes back on its own clock. Side-effect free. */
  private refundsLeft(owner: Owner): number { return this.up(owner, 'click') ? REFUND_MAX - this.side(owner).refunds.filter((at) => this.now - at < REFUND_MS).length : 0; }
  /** Taken back: the ornament that should not have landed does nothing, and a slot is spent. */
  private refund(owner: Owner, t: Fighter, red: boolean): boolean {
    // Nothing to undo: they had no health to gain.
    if (!this.refundsLeft(owner) || (!red && t.hp >= t.maxHp)) return false;
    this.showRefund(owner, t.x, t.y, red);
    this.relay(owner, `jvl-rfd:${Math.round(t.x)}:${Math.round(t.y)}:${red ? 'r' : 'g'}`);
    return true;
  }
  private showRefund(owner: Owner, x: number, y: number, red: boolean): void {
    const s = this.side(owner);
    s.refunds = [...s.refunds.filter((at) => this.now - at < REFUND_MS), this.now].slice(-REFUND_MAX);
    this.burst(owner, 'refund', x, y, red ? JOV.red : JOV.green, REFUND_SHOW_MS);
    this.sfx(owner, 'crystal-chime', x, 2, 0.55);
  }

  // ── Gifts ──────────────────────────────────────────────────────────────────

  /** What goes in the next one: anything, or with Personalized gift only what is ticked on the bar. */
  private wrapUp(owner: Owner): { kind: GiftKind; units: number } {
    const s = this.side(owner), own = this.up(owner, 'r');
    const units = own && s.premium ? PREMIUM_UNITS : 1;
    if (own && s.golden) return { kind: 'gold', units };
    const pool = own && s.picks.size ? [...s.picks] : BOON_KINDS;
    return { kind: pool[Math.floor(Math.random() * pool.length)], units };
  }

  doGift(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner), p = this.within(f, tx, ty, GIFT_RANGE, 20), sky = this.up(owner, 'e');
    this.avatar(owner)?.play(sky ? 'raise' : 'punch', Math.atan2(p.y - f.y, p.x - f.x));
    if (this.simulates(owner)) this.newGift(owner, p.x, p.y, sky);
  }

  private newGift(owner: Owner, x: number, y: number, sky: boolean): void {
    const w = this.wrapUp(owner), mimic = this.mastered(owner) && Math.random() < MIMIC_CHANCE, id = this.seq++;
    this.layGift(owner, id, x, y, w.kind, w.units, mimic, sky);
    this.relay(owner, `jvl-gift:${id}:${Math.round(x)}:${Math.round(y)}:${w.kind}:${w.units}:${(mimic ? 'm' : '') + (sky ? 's' : '')}`);
  }

  private layGift(owner: Owner, id: number, x: number, y: number, kind: GiftKind, units: number, mimic: boolean, sky: boolean): void {
    const now = this.now, landAt = now + (sky ? SLEIGH_MS : 0);
    this.side(owner).gifts.push({ id, x, y, kind, units, mimic, born: now, until: landAt + this.giftMs(owner), landAt, sky, landed: !sky, wantAt: landAt + 1200 + Math.random() * 2800 });
    this.sfx(owner, 'crystal-chime', x, sky ? 1.6 : 1.2, 0.55);
  }

  private tickGifts(owner: Owner, dt: number): void {
    const s = this.side(owner), now = this.now;
    if (!s.gifts.length) return;
    const people = this.peopleOf(owner);
    s.gifts = s.gifts.filter((g) => {
      if (now >= g.until) return false;
      if (now < g.landAt) return true;
      if (!g.landed) {
        g.landed = true;
        const r = splashOf(this.fighter(owner), SLEIGH_R);
        this.burst(owner, 'confetti', g.x, g.y, BOON_COLOR[g.kind], CONFETTI_MS, r);
        this.sfx(owner, 'flame-burst', g.x, 1.2, 0.7); this.sfx(owner, 'sparkle', g.x, 0.9, 0.6);
        this.blast(owner, g.x, g.y, r, SLEIGH_DMG);
      }
      for (const t of people) {
        if (!this.alive(t)) continue;
        const d = Math.hypot(t.x - g.x, t.y - g.y);
        if (d > this.bodyR(t) + GIFT_TOUCH) {
          // A husk nearby ambles over; it keeps whatever it was doing otherwise.
          if (d < GIFT_NOTICE && now > g.wantAt && !t.netGhost && t !== this.api.player && t !== this.api.npc && !t.unstoppable) { const st = Math.min(d, t.speed * 0.45 * dt); t.setPosition(t.x + ((g.x - t.x) / d) * st, t.y + ((g.y - t.y) / d) * st); }
          continue;
        }
        // In a duel that body's own machine says when it opened one (`jvl-got`).
        if (this.duelOnline ? t.netGhost : !this.simulates(owner)) continue;
        this.grant(t, g.kind, owner, g.units, g.mimic);
        if (owner === 'npc') { if (this.duelOnline) this.api.broadcast(`jvl-got:${g.id}`); } else this.relay(owner, `jvl-cut:g:${g.id}`);
        return false;
      }
      return true;
    });
  }

  // ── Wishlist ───────────────────────────────────────────────────────────────

  doWishlist(owner: Owner): void {
    const s = this.side(owner), f = this.fighter(owner), id = s.pendingWish;
    s.pendingWish = null;
    this.avatar(owner)?.play('flex');
    this.sfx(owner, 'crystal-chime', f.x, 0.8, 0.5);
    if (!id || !this.simulates(owner)) return; // their wish is theirs to keep: it arrives as `jvl-wish`
    const def = this.def(id);
    if (!def || s.wishes.length >= this.wishMax(owner)) return;
    s.wishes.push({ id, emoji: def.emoji, name: def.name, left: this.wishSeconds(owner) });
  }

  private tickWishes(owner: Owner, dt: number): void {
    const s = this.side(owner), f = this.fighter(owner);
    if (!f) return;
    // Damage taken this frame pushes every wish back.
    const took = s.lastHp >= 0 && f.hp < s.lastHp ? s.lastHp - f.hp : 0;
    s.lastHp = f.hp;
    if (took > 0) s.lastHitAt = this.now;
    if (!s.wishes.length || !this.simulates(owner)) return;
    const santa = this.focus(owner, 'santa'), back = took * WISH_PUSHBACK * (santa ? SANTA_PUSHBACK_MULT : 1);
    for (const w of s.wishes) w.left = Math.min(this.wishSeconds(owner), w.left - dt + back);
    const done = s.wishes.filter((w) => w.left <= 0);
    if (!done.length) return;
    s.wishes = s.wishes.filter((w) => w.left > 0);
    if (santa) for (const w of s.wishes) w.left -= SANTA_HURRY_SECONDS * done.length;
    for (const w of done) { this.deliverWish(owner, w.id); this.relay(owner, `jvl-wish:${w.id}`); this.stat(owner, 'wishesGranted'); }
  }

  /** The element's own boosts, as strong as it ever gets them, for the rest of the match. */
  private deliverWish(owner: Owner, elementId: string): void {
    const f = this.fighter(owner);
    if (!this.alive(f) || !WISHES[elementId]) return;
    this.book.addWish(f, elementId, this.def(elementId)?.color ?? JOV.gold);
    this.burst(owner, 'unwrap', f.x, f.y, this.def(elementId)?.color ?? JOV.gold, UNWRAP_MS);
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'heal', f.x, 1.2, 0.7); this.sfx(owner, 'crystal-chime', f.x, 1.5, 0.7);
  }

  // ── Wrap ───────────────────────────────────────────────────────────────────

  doWrap(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner), ang = Math.atan2(ty - f.y, tx - f.x);
    this.side(owner).rolls.push({ x: f.x + Math.cos(ang) * 26, y: f.y + Math.sin(ang) * 26, ang, born: this.now, travelled: 0, turned: 0, dead: false });
    this.avatar(owner)?.play('punch', ang, 260);
    this.sfx(owner, 'skate', f.x, 0.8, 0.6);
  }

  private tickRolls(owner: Owner, dt: number): void {
    const s = this.side(owner), b = this.api.bounds;
    if (!s.rolls.length) return;
    const r = splashOf(this.fighter(owner), ROLL_R), people = this.peopleOf(owner);
    for (const o of s.rolls) {
      const step = ROLL_SPEED * dt;
      o.x += Math.cos(o.ang) * step; o.y += Math.sin(o.ang) * step; o.travelled += step; o.turned += step / 12;
      if (o.travelled >= ROLL_RANGE || o.x < b.left + 8 || o.x > b.right - 8 || o.y < b.top + 8 || o.y > b.bottom - 8) { o.dead = true; this.burst(owner, 'paper', o.x, o.y, JOV.red, 420, 46); continue; }
      const t = people.find((q) => this.alive(q) && Math.hypot(q.x - o.x, q.y - o.y) < this.bodyR(q) + r);
      if (!t) continue;
      o.dead = true;
      this.burst(owner, 'paper', o.x, o.y, JOV.red, 420, 60);
      if (!this.simulates(owner)) continue; // theirs to say: `jvl-wrap`
      if (!this.desk.canWrap(t)) { this.hit(owner, t, ROLL_DMG); continue; }
      const hp = this.boxHp(owner);
      this.shutIn(owner, t, hp);
      if (t === this.api.npc) this.relay(owner, `jvl-wrap:${hp}`);
      this.stat(owner, 'wrapped');
    }
    this.catchShots(owner, s.rolls.filter((o) => !o.dead), r);
    s.rolls = s.rolls.filter((o) => !o.dead);
  }

  private shutIn(owner: Owner, t: Fighter, hp: number): void {
    this.desk.wrap(owner, t, hp);
    this.burst(owner, 'unwrap', t.x, t.y, JOV.gold, UNWRAP_MS);
    this.sfx(owner, 'stone-rise', t.x, 1.7, 0.6);
  }

  /**
   * Anything they have in the air that the paper goes over is wrapped up as a gift for them. Both machines sweep their own
   * copy of the shot (the shooter's is the one that hurts); only the roller's lays the gift.
   */
  private catchShots(owner: Owner, rolls: Roll[], r: number): void {
    const now = this.now, foe: Owner = owner === 'player' ? 'npc' : 'player';
    if (!rolls.length) return;
    if (this.api.isInvasion && owner === 'npc') return;
    const over = (x: number, y: number, pad: number): boolean => rolls.some((o) => Math.hypot(o.x - x, o.y - y) < r + pad);
    const got: Pt[] = [];
    for (const c of this.api.projectiles.getChildren()) {
      const p = c as Projectile;
      if (p.active && p.isFromPlayer === (foe === 'player') && over(p.x, p.y, 10)) { got.push({ x: p.x, y: p.y }); spend(p); }
    }
    for (const t of this.api.things()) {
      if (t.owner !== foe || t.flat || t.r > 30 || t.name.startsWith('joviality.')) continue;
      const p = t.pos(); if (!p) continue;
      const was = this.seen.get(t.key);
      this.seen.set(t.key, { x: p.x, y: p.y, at: now });
      if (!was || now <= was.at || now - was.at > 120 || !over(p.x, p.y, Math.min(14, t.r))) continue;
      const v = Math.hypot(p.x - was.x, p.y - was.y) / ((now - was.at) / 1000);
      if (v < SHOT_SPEED || v > 4000) continue;
      got.push({ x: p.x, y: p.y }); t.destroy();
    }
    if (got.length) this.sfx(owner, 'whoosh', got[0].x, 1.9, 0.4);
    if (!this.simulates(owner)) return;
    for (const p of got) {
      if (this.side(owner).gifts.length >= ROLL_GIFTS) return;
      // Spread a volley, so six gifts are not one pile.
      const a = Math.random() * Math.PI * 2, q = this.clampToArena(p.x + Math.cos(a) * 22, p.y + Math.sin(a) * 22);
      this.newGift(owner, q.x, q.y, false);
    }
  }

  private boxOpened(owner: Owner, _box: Box, x: number, y: number): void {
    this.burst(owner, 'paper', x, y, JOV.red, 620, 96);
    this.sfx(owner, 'crystal-shatter', x, 0.9, 0.6);
    if (!this.duelOnline) return;
    this.api.broadcast(owner === 'npc' ? 'jvl-unbox' : 'jvl-pop');
  }

  /** Speedy delivery: it comes down on something. The machine of whoever threw it says what that cost. */
  private boxLanded(owner: Owner, box: Box): void {
    if (!this.simulates(owner)) return;
    const { x, y, target } = box;
    this.desk.open(owner, box);
    this.hit(owner, target, THROW_DMG, { sourceX: x, sourceY: y });
    this.blast(owner, x, y, splashOf(this.fighter(owner), THROW_SPLASH_R), THROW_SPLASH_DMG, target);
  }

  private held(owner: Owner): Box | null { return this.desk.boxes[owner].find((b) => b.held) ?? null; }
  /** A present of ours within arm's reach. Side-effect free. */
  private reachable(owner: Owner): Box | null {
    if (!this.up(owner, 'f')) return null;
    const f = this.fighter(owner);
    return this.desk.boxes[owner].find((b) => !b.held && !b.fly && (!b.target.netGhost || this.duelOnline) && Math.hypot(b.x - f.x, b.y - f.y) < GRAB_R) ?? null;
  }
  private grab(owner: Owner): boolean {
    const b = this.reachable(owner);
    if (!b || !this.free(this.fighter(owner))) return false;
    b.held = true; this.grabbedAt = this.now;
    this.relay(owner, 'jvl-grab');
    this.sfx(owner, 'whoosh', b.x, 0.8, 0.5);
    return true;
  }
  private throwBox(owner: Owner, ang: number): boolean {
    const b = this.held(owner);
    if (!b) return false;
    this.launchBox(owner, b, ang);
    this.relay(owner, `jvl-throw:${ang.toFixed(3)}`);
    return true;
  }
  private launchBox(owner: Owner, b: Box, ang: number): void {
    b.held = false; b.fly = { ang, left: THROW_RANGE };
    this.avatar(owner)?.play('punch', ang, 300);
    this.sfx(owner, 'whoosh', b.x, 0.6, 0.8);
  }

  // ── Tree, presents, mimics ─────────────────────────────────────────────────

  doTree(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner), f = this.fighter(owner), p = this.within(f, tx, ty, TREE_RANGE, 60), now = this.now, grand = this.up(owner, 'q');
    s.tree = { x: p.x, y: p.y, born: now, until: now + TREE_MS, grand };
    // One present per gift the enemy has opened, spilling out round the tree on a fixed spiral
    // (mirrored for an online opponent, so both machines lay them in the same places).
    const flip = owner === 'npc' && this.duelOnline ? -1 : 1;
    const load: { kind: GiftKind; units: number }[] = [...s.given];
    if (grand) for (let i = 0; i < JOY_GOLD; i++) load.splice(Math.min(load.length, i * 2), 0, { kind: 'gold', units: 1 });
    const n = load.length, stagger = n > 0 ? Math.min(180, 3000 / n) : 0;
    s.presents = load.map((g, i) => {
      const ang = i * 2.39996 + 0.6, r = 62 + ((i * 37) % 70);
      const land = this.clampToArena(p.x + Math.cos(ang) * r * flip, p.y + 18 + Math.sin(ang) * r * 0.8, 20);
      return { id: i, x: land.x, y: land.y, fromX: p.x, fromY: p.y - 80, kind: g.kind, units: g.units, born: now + 300 + i * stagger, until: now + TREE_MS + PRESENT_LINGER_MS };
    });
    if (this.mastered(owner)) {
      const m = Phaser.Math.Clamp(Math.ceil(n / 2), MIMIC_MIN, MIMIC_MAX);
      for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI * 2 + 0.3, born = now + 500 + i * 260; s.mimics.push({ x: p.x + Math.cos(a) * 40 * flip, y: p.y + 20 + Math.sin(a) * 26, color: BOON_COLOR[BOON_KINDS[(i * 3) % 7]], born, until: born + MIMIC_ROAM_MS, latchedAt: 0, healAt: 0, seat: i, seed: i * 1.7 }); }
    }
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'stone-rise', p.x, 1.3, 0.6); this.sfx(owner, 'crystal-chime', p.x, grand ? 0.75 : 1, 0.7);
  }

  private tickTree(owner: Owner): void {
    const s = this.side(owner), now = this.now;
    if (s.tree && now >= s.tree.until) s.tree = null;
    if (!s.presents.length) return;
    const f = this.fighter(owner);
    s.presents = s.presents.filter((p) => {
      if (now >= p.until) return false;
      // Only the elf opens these — and only on the elf's own machine.
      if (now < p.born + PRESENT_DROP_MS || !this.simulates(owner) || !this.alive(f) || !this.isJov(owner)) return true;
      if (Math.hypot(f.x - p.x, f.y - p.y) > this.bodyR(f) + PRESENT_TOUCH) return true;
      this.grant(f, p.kind, null, p.units);
      this.relay(owner, `jvl-claim:${p.id}:${p.kind}:${p.units}`);
      this.stat(owner, 'presentsOpened');
      return false;
    });
  }

  /** They hop to whoever they belong to, clamp on, and give back what they have swallowed. */
  private tickMimics(owner: Owner, dt: number): void {
    const s = this.side(owner), f = this.fighter(owner), now = this.now;
    if (!s.mimics.length) return;
    s.mimics = s.mimics.filter((m) => {
      if (now < m.born) return true;
      if (now >= m.until || !this.alive(f)) { this.burst(owner, 'paper', m.x, m.y, m.color, 320, 30); return false; }
      if (!m.latchedAt) {
        const d = Math.hypot(f.x - m.x, f.y - m.y);
        if (d < this.bodyR(f) + 8) { m.latchedAt = now; m.healAt = now + MIMIC_HEAL_EVERY; m.until = now + MIMIC_LATCH_MS; this.sfx(owner, 'crystal-chime', m.x, 0.6, 0.35); return true; }
        const st = Math.min(d, MIMIC_SPEED * dt); m.x += ((f.x - m.x) / d) * st; m.y += ((f.y - m.y) / d) * st;
        return true;
      }
      const a = m.seat * 1.3 + 0.5; m.x = f.x + Math.cos(a) * 21; m.y = f.y + 4 + Math.sin(a) * 15;
      if (now >= m.healAt) { m.healAt += MIMIC_HEAL_EVERY; if (!f.netGhost) f.heal(Math.round(MIMIC_HEAL * graftDamageMult(m))); }
      return true;
    });
  }

  // ── Sinner's Pierce (C) ────────────────────────────────────────────────────

  /** What the cane would hit for now, and how much of its full size that is. Side-effect free. */
  private caneWorth(owner: Owner): number { return Math.min(CANE_CAP, CANE_DMG + CANE_PER * this.book.count(this.fighter(owner))); }
  private caneReady(owner: Owner): boolean { return this.hasPierce(owner) && this.now >= this.side(owner).caneAt + CANE_CD_MS && this.free(this.fighter(owner)); }
  doPierce(owner: Owner, ang: number): boolean {
    if (!this.caneReady(owner)) return false;
    const f = this.fighter(owner), dmg = this.caneWorth(owner), k = (dmg - CANE_DMG) / (CANE_CAP - CANE_DMG);
    this.side(owner).caneAt = this.now;
    this.throwCane(owner, f.x, f.y, ang, k, dmg);
    this.relay(owner, `jvl-pierce:${Math.round(f.x)}:${Math.round(f.y)}:${ang.toFixed(3)}:${k.toFixed(2)}`);
    return true;
  }
  private throwCane(owner: Owner, x: number, y: number, ang: number, k: number, dmg: number): void {
    this.side(owner).canes.push({ x, y, ang, k, dmg, travelled: 0, hit: new Set(), dead: false });
    this.avatar(owner)?.play('punch', ang, 260);
    this.sfx(owner, 'whoosh', x, 0.7, 0.9); this.sfx(owner, 'crystal-shatter', x, 0.5, 0.35);
  }

  private tickCanes(owner: Owner, dt: number): void {
    const s = this.side(owner), b = this.api.bounds;
    if (!s.canes.length) return;
    const targets = this.targetsOf(owner);
    for (const c of s.canes) {
      const step = CANE_SPEED * dt, ca = Math.cos(c.ang), sa = Math.sin(c.ang);
      c.x += ca * step; c.y += sa * step; c.travelled += step;
      if (c.travelled >= CANE_RANGE || c.x < b.left - 30 || c.x > b.right + 30 || c.y < b.top - 30 || c.y > b.bottom + 30) { c.dead = true; continue; }
      if (!this.simulates(owner)) continue;
      // Along the whole shaft, not only the point, so a long frame never skips anybody.
      const near = (x: number, y: number, r: number): boolean => { const along = Phaser.Math.Clamp((x - c.x) * ca + (y - c.y) * sa, -36 - step, 36); return Math.hypot(x - c.x - ca * along, y - c.y - sa * along) < r; };
      for (const t of targets) {
        if (c.hit.has(t) || !this.alive(t) || !near(t.x, t.y, this.bodyR(t) + CANE_PAD)) continue;
        c.hit.add(t);
        const box = this.desk.boxes[owner].find((q) => q.target === t);
        if (box) this.desk.open(owner, box);
        this.hit(owner, t, c.dmg);
        if (t instanceof TroopBody || !this.alive(t)) continue;
        this.sap(owner, t);
        if (t === this.api.npc) this.relay(owner, 'jvl-sap');
      }
      // "Hit presents are destroyed", whoever they were for.
      for (const o of BOTH) {
        if (o !== owner && !this.duelOnline && !this.simulates(o)) continue;
        const q = this.side(o);
        for (const g of q.gifts) if (g.landed && near(g.x, g.y, CANE_GIFT_R)) this.cut(owner, o, 'g', g.id);
        for (const p of q.presents) if (this.now > p.born + PRESENT_DROP_MS && near(p.x, p.y, CANE_GIFT_R)) this.cut(owner, o, 'p', p.id);
      }
    }
    s.canes = s.canes.filter((c) => !c.dead);
  }

  /** Every boost on them gets weaker, for the match. */
  private sap(owner: Owner, t: Fighter): void {
    this.book.of(t).sap++;
    this.burst(owner, 'sapped', t.x, t.y, JOV.red, 640);
    this.sfx(owner, 'crystal-shatter', t.x, 0.45, 0.6);
  }
  private cut(by: Owner, owner: Owner, list: 'g' | 'p', id: number): void {
    this.drop(owner, list, id);
    // `o`: it was the other side's: whose it is reads the other way round there.
    this.relay(by, `jvl-cut:${list}:${id}${owner === by ? '' : ':o'}`);
  }
  private drop(owner: Owner, list: 'g' | 'p', id: number): void {
    const s = this.side(owner), it = (list === 'g' ? s.gifts : s.presents).find((q) => q.id === id);
    if (!it) return;
    this.burst(owner, 'paper', it.x, it.y, JOV.red, 420, 44);
    if (list === 'g') s.gifts = s.gifts.filter((q) => q !== it); else s.presents = s.presents.filter((q) => q !== it);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    this.desk.clear(true);
    for (const f of this.book.all.keys()) this.clearBoonFields(f);
    for (const f of [this.api.player, this.api.npc, ...this.hpWas.keys()]) if (f) this.clearBoonFields(f);
    this.book = new BoonBook();
    this.hpWas.clear(); this.seen.clear();
    this.closeMenu();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.t = 0;
    this.clickLatched = this.rmbLatched = this.barDown = this.barOwns = false;
    this.strollUntil = this.strollNext = this.grabbedAt = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    for (const g of [this.groundGfx, this.airGfx, this.boxGfx, this.hudGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.boxGfx = this.hudGfx = null;
    this.clearHudTexts();
    this.trayIds.clear(); // the tray's own reset already dropped them
  }

  private clearHudTexts(): void { for (const tx of this.hudTexts) tx.destroy(); this.hudTexts = []; this.hudKey = ''; }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.2);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.3);
    if (!this.boxGfx) this.boxGfx = scene.add.graphics().setDepth(9.5);
  }

  private makeAvatar(owner: Owner): BaseAvatar { return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new JovialityAvatar(this.api.scene, this.col(owner)); }

  private ensureAvatars(): void {
    if (this.isJov('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isJov('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isJov('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isJov('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private busy(owner: Owner): boolean {
    const s = this.side(owner);
    return !!(s.ornaments.length || s.bursts.length || s.gifts.length || s.rolls.length || s.wishes.length || s.tree || s.presents.length || s.mimics.length || s.canes.length || this.desk.boxes[owner].length);
  }

  private idle(): boolean {
    if (this.isJov('player') || this.isJov('npc')) return false;
    if (this.book.all.size || this.playerAvatar || this.npcAvatar || this.menu) return false;
    return !BOTH.some((o) => this.busy(o));
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.trayIds.size) this.clearTray();
      if (this.groundGfx || this.airGfx || this.hudGfx) {
        for (const g of [this.groundGfx, this.airGfx, this.boxGfx, this.hudGfx]) g?.destroy();
        this.groundGfx = this.airGfx = this.boxGfx = this.hudGfx = null;
        this.clearHudTexts();
      }
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();

    for (const owner of BOTH) {
      const f = this.fighter(owner), live = this.isJov(owner) && this.alive(f), s = this.side(owner);
      if (!live) {
        s.wishes = [];
        if (owner === 'player') this.closeMenu();
        const b = this.held(owner);
        if (b) { b.held = false; if (this.simulates(owner)) this.desk.open(owner, b); }
      }
      this.tickOrnaments(owner, dt);
      this.tickGifts(owner, dt);
      this.tickRolls(owner, dt);
      this.desk.tick(owner, dt, () => { const a = this.aimOf(f); return this.clampToArena(f.x + Math.cos(a) * 30, f.y - 20 + Math.sin(a) * 20, 24); }, (q) => this.aimOf(q));
      this.tickWishes(owner, dt);
      this.tickTree(owner);
      this.tickMimics(owner, dt);
      this.tickCanes(owner, dt);
      s.bursts = s.bursts.filter((b) => this.now - b.born < b.ms);
    }
    if (this.seen.size && !this.sides.player.rolls.length && !this.sides.npc.rolls.length) this.seen.clear();
    this.applyBoons(dt);
    this.updateTray();
    this.draw();
    this.drawHud();
    this.updateMenu();
    this.updateAvatars(delta);
  }

  /** Which way somebody means to attack. */
  private aimOf(f: Fighter): number {
    if (f === this.api.player) return Math.atan2(this.api.pointer.worldY - f.y, this.api.pointer.worldX - f.x);
    if (f === this.api.npc && !this.api.isOnline) return Math.atan2(this.api.player.y - f.y, this.api.player.x - f.x);
    return f.facingAngle;
  }

  private tickOrnaments(owner: Owner, dt: number): void {
    const s = this.side(owner), f = this.fighter(owner), b = this.api.bounds;
    if (!s.ornaments.length) return;
    const targets = this.targetsOf(owner);
    for (const o of s.ornaments) {
      if (o.self) {
        if (this.now - o.born < SELF_TOSS_MS) continue;
        o.dead = true;
        if (this.alive(f)) this.smash(owner, o, f);
        continue;
      }
      const step = ORN_SPEED * dt;
      o.x += Math.cos(o.ang) * step; o.y += Math.sin(o.ang) * step; o.travelled += step;
      const t = targets.find((q) => Math.hypot(q.x - o.x, q.y - o.y) <= this.bodyR(q) + ORN_PAD);
      if (t) { o.dead = true; this.smash(owner, o, t); continue; }
      if (o.travelled >= ORN_RANGE || o.x < b.left || o.x > b.right || o.y < b.top || o.y > b.bottom) { o.dead = true; this.burst(owner, 'shatter', o.x, o.y, o.red ? JOV.red : JOV.green, SHATTER_MS, ORN_BURST); }
    }
    s.ornaments = s.ornaments.filter((o) => !o.dead);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private drawWrapped(g: Phaser.GameObjects.Graphics, col: JovialityColorFn, x: number, y: number, size: number, it: { kind: GiftKind; units: number }, seed: number, a: number): void {
    if (it.kind === 'gold') { drawGoldenGift(g, col, x, y, size, this.t + seed, a, it.units > 1); return; }
    const sz = size * (it.units > 1 ? 1.25 : 1);
    drawGift(g, col, x, y, sz, BOON_COLOR[it.kind], BOON_RIBBON[it.kind], this.t + seed, a);
    if (it.units > 1) drawPremiumTrim(g, col, x, y, sz, this.t + seed, a);
  }

  private draw(): void {
    const gg = this.groundGfx!, ag = this.airGfx!, bg = this.boxGfx!, now = this.now, t = this.t;
    gg.clear(); ag.clear(); bg.clear();
    for (const owner of BOTH) {
      const s = this.side(owner), col = this.col(owner), code = this.codeCol(owner), f = this.fighter(owner), krampus = this.mastered(owner);
      const ornament = krampus ? drawKrampusOrnament : drawOrnament;
      if (s.tree) (s.tree.grand ? drawGrandTree : drawTree)(gg, col, s.tree.x, s.tree.y, t, (now - s.tree.born) / 450, Math.min(1, (s.tree.until - now) / 500));
      for (const p of s.presents) {
        const k = (now - p.born) / PRESENT_DROP_MS;
        if (k < 0) continue;
        const e = Math.min(1, k), x = p.fromX + (p.x - p.fromX) * e, y = p.fromY + (p.y - p.fromY) * e - Math.sin(e * Math.PI) * 50;
        this.drawWrapped(gg, code, x, y + (e >= 1 ? Math.sin(t * 3 + p.x) * 1.5 : 0), 15, p, p.x, Math.min(1, (p.until - now) / 400));
      }
      for (const g of s.gifts) {
        const bob = Math.sin(t * 3 + g.x) * 2;
        if (now < g.landAt) {
          // The sleigh crosses, lets go half way, and it drops.
          const k = (now - g.born) / (g.landAt - g.born), dir = f.x <= g.x ? 1 : -1;
          drawDropMark(gg, col, g.x, g.y, splashOf(f, SLEIGH_R), k, t);
          drawSleigh(ag, gg, col, g.x + dir * (k - 0.5) * 620, g.y, dir, t, Math.min(1, k * 5, (1 - k) * 5), krampus);
          if (k > 0.5) this.drawWrapped(ag, code, g.x, g.y - 120 * (1 - ((k - 0.5) * 2) ** 2), GIFT_SIZE, g, g.x, 1);
          continue;
        }
        const pop = g.sky ? 1 : Math.min(1, (now - g.born) / 240), size = GIFT_SIZE * (0.4 + 0.6 * Phaser.Math.Easing.Back.Out(pop)), fade = Math.min(1, (g.until - now) / 400), y = g.y + bob - (1 - pop) * 30;
        this.drawWrapped(gg, code, g.x, y, size, g, g.x, fade);
        // Only the giver is in on it.
        if (g.mimic && owner === 'player') drawMimicTell(gg, col, g.x, y, size, t, fade);
      }
      for (const o of s.rolls) drawPaperRoll(ag, col, o.x, o.y, o.ang, splashOf(f, ROLL_R), o.turned, t, Math.min(1, (now - o.born) / 90));
      for (const m of s.mimics) if (now >= m.born) drawMimic(m.latchedAt ? ag : gg, code, m.x, m.y, m.latchedAt ? 13 : 20, m.color, this.alive(f) ? Math.atan2(f.y - m.y, f.x - m.x) + (m.latchedAt ? Math.PI : 0) : 0, t + m.seed, Math.min(1, (m.until - now) / 300), t * 8 + m.seed, !!m.latchedAt);
      for (const b of this.desk.boxes[owner]) {
        const lift = b.held || b.fly ? 16 : 0;
        if (lift) { gg.fillStyle(0x000000, 0.25); gg.fillEllipse(b.x, b.y + 34, 60, 16); }
        drawGiantGift(bg, col, b.x, b.y - lift, Math.max(0, b.hp / b.max), Math.max(0, 1 - (now - b.hurtAt) / 220), t, (now - b.born) / 260, 1);
      }
      const near = owner === 'player' ? this.reachable(owner) : null;
      if (near && !this.held(owner)) { bg.lineStyle(2, this.pcol(JOV.gold), 0.6 + 0.4 * Math.sin(t * 7)); bg.strokeCircle(near.x, near.y, 46); }
      for (const o of s.ornaments) {
        const hue = o.red ? JOV.red : JOV.green;
        if (!o.self) { ornament(ag, code, o.x, o.y - 6, ORN_R, hue, t * 9); continue; }
        // Up off the hand and back down onto the head.
        if (this.alive(f)) ornament(ag, code, f.x, f.y - 14 - Math.sin(Math.min(1, (now - o.born) / SELF_TOSS_MS) * Math.PI) * 46, ORN_R, hue, t * 9);
      }
      for (const c of s.canes) drawCaneSpear(ag, col, c.x, c.y, c.ang, c.k, t, 1);
      // The next ornament's colour floats over the elf's head (and which way it will go).
      if (this.isJov(owner) && this.alive(f) && f.visible && f.alpha > 0.2) {
        const hue = s.nextRed ? JOV.red : JOV.green, bob = Math.sin(t * 3) * 1.5, hy = f.y - (krampus ? 70 : 60) + bob;
        ornament(ag, code, f.x, hy, 5, hue, t * 2);
        // One receipt a slot, filling back up once it is spent.
        if (this.up(owner, 'click')) drawRefundSlips(ag, col, f.x, hy - 17, Array.from({ length: REFUND_MAX }, (_, i) => { const spent = s.refunds.filter((at) => now - at < REFUND_MS); return i < REFUND_MAX - spent.length ? 1 : (now - spent[i - (REFUND_MAX - spent.length)]) / REFUND_MS; }));
        if (s.selfAim) drawAimTag(ag, col, f.x + 11, hy - 1);
      }
      for (const b of s.bursts) {
        const k = (now - b.born) / b.ms;
        if (b.kind === 'shatter') drawShatter(ag, code, b.x, b.y, k, b.color, b.r);
        else if (b.kind === 'unwrap') drawUnwrap(ag, code, b.x, b.y, k, b.color);
        else if (b.kind === 'refund') drawRefund(ag, code, b.x, b.y, k, b.color, krampus);
        else if (b.kind === 'confetti') drawConfetti(ag, col, b.x, b.y, k, b.r ?? SLEIGH_R);
        else if (b.kind === 'paper') drawPaperBurst(ag, col, b.x, b.y, k, b.r);
        else drawSapped(ag, col, b.x, b.y, k);
      }
      if (owner === 'player' && this.menu && this.alive(f)) drawHeldScroll(ag, col, f.x, f.y, f.facingAngle, t);
    }
    // Everyone carrying gifts wears one small box per gift beneath them.
    for (const [f, b] of this.book.all) if (this.alive(f) && f.visible && f.alpha >= 0.2) drawGiftPips(ag, f.x, f.y + 34, b.pips.slice(-14), 0.95);
  }

  // ── The wishlist bar (R upgrade), and the wishes in the corner ──────────────

  private barShown(): boolean { return this.up('player', 'r') && this.alive(this.api.player) && !this.menu; }
  private barCells(): { x: number; y: number; kind: BoonKind | 'premium' | 'golden' }[] {
    const all = [...BOON_KINDS, 'premium', 'golden'] as const, step = BAR_CELL + BAR_GAP, w = all.length * step + 10, x0 = this.api.width / 2 - w / 2, y = this.api.stripTop() + 4;
    return all.map((kind, i) => ({ x: x0 + i * step + (i >= BOON_KINDS.length ? 10 : 0), y, kind }));
  }
  private barAt(x: number, y: number): number { return this.barCells().findIndex((c) => x >= c.x - 2 && x <= c.x + BAR_CELL + 2 && y >= c.y && y <= c.y + BAR_CELL); }

  /** A press on the bar ticks a box and never throws an ornament. */
  capturesPointer(pointer: Phaser.Input.Pointer): boolean {
    if (!this.barShown()) { this.barDown = this.barOwns = false; this.barHover = -1; return false; }
    const cam = this.api.scene.cameras.main, down = pointer.leftButtonDown(), pressed = down && !this.barDown;
    this.barDown = down;
    this.barHover = this.barAt(pointer.worldX - (cam?.scrollX ?? 0), pointer.worldY - (cam?.scrollY ?? 0));
    if (pressed) {
      this.barOwns = this.barHover >= 0;
      if (this.barOwns) this.tick(this.barCells()[this.barHover].kind);
    }
    const mine = this.barOwns;
    if (!down) this.barOwns = false;
    return mine;
  }
  private tick(kind: BoonKind | 'premium' | 'golden'): void {
    const s = this.sides.player;
    if (kind === 'premium') s.premium = !s.premium;
    else if (kind === 'golden') s.golden = !s.golden;
    else if (!s.picks.delete(kind)) s.picks.add(kind);
    Sfx.play('ui-click', { volume: 0.4 });
  }

  private drawBar(g: Phaser.GameObjects.Graphics): void {
    const s = this.sides.player, cells = this.barCells(), a = cells[0], z = cells[cells.length - 1], w = z.x + BAR_CELL - a.x;
    g.fillStyle(0x000000, 0.3); g.fillRoundedRect(a.x - 7, a.y - 3, w + 16, BAR_CELL + 12, 7);
    g.fillStyle(this.pcol(JOV.paperDark), 1); g.fillRoundedRect(a.x - 9, a.y - 5, w + 18, BAR_CELL + 11, 7);
    g.fillStyle(this.pcol(JOV.paper), 1); g.fillRoundedRect(a.x - 7, a.y - 3, w + 14, BAR_CELL + 7, 6);
    for (const [i, c] of cells.entries()) {
      const wrap = c.kind === 'premium' || c.kind === 'golden', on = c.kind === 'premium' ? s.premium : c.kind === 'golden' ? s.golden : s.picks.has(c.kind), off = !wrap && s.golden;
      g.fillStyle(this.pcol(on ? JOV.green : JOV.paperDark), on ? 0.9 : 0.5); g.fillRoundedRect(c.x, c.y, BAR_CELL, BAR_CELL, 5);
      if (this.barHover === i) { g.lineStyle(2, this.pcol(JOV.gold), 1); g.strokeRoundedRect(c.x, c.y, BAR_CELL, BAR_CELL, 5); }
      const al = off ? 0.3 : 1, cx = c.x + BAR_CELL / 2, cy = c.y + BAR_CELL / 2 + 2;
      if (c.kind === 'golden') drawGoldenGift(g, this.pcol, cx, cy, 14, this.t, al);
      else { drawGift(g, this.codeCol('player'), cx, cy, 15, c.kind === 'premium' ? JOV.trim : BOON_COLOR[c.kind], c.kind === 'premium' ? JOV.red : BOON_RIBBON[c.kind], this.t, al); if (c.kind === 'premium') drawPremiumTrim(g, this.pcol, cx, cy, 15, this.t, al); }
      if (on) { g.lineStyle(3, this.pcol(JOV.white), 1); g.beginPath(); g.moveTo(c.x + 20, c.y + 25); g.lineTo(c.x + 24, c.y + 29); g.lineTo(c.x + 31, c.y + 20); g.strokePath(); }
    }
  }
  private barText(): string {
    const c = this.barCells()[this.barHover], s = this.sides.player;
    if (!c) return '';
    if (c.kind === 'premium') return `Premium: gifts hold twice as much (${s.premium ? 'on' : 'off'})`;
    if (c.kind === 'golden') return `Golden: gifts make every boost they have stronger (${s.golden ? 'on' : 'off'})`;
    return `${BOON_NAME[c.kind]}: ${s.picks.has(c.kind) ? 'in your gifts' : s.picks.size ? 'left out' : 'nothing ticked, so any'}`;
  }

  /** The wishlist, top right: each wished element, its emoji, and the time left on it. */
  private drawHud(): void {
    const s = this.sides.player, bar = this.barShown(), list = this.isJov('player') && s.wishes.length > 0;
    if (!bar && !list) {
      if (this.hudGfx) { this.hudGfx.destroy(); this.hudGfx = null; }
      if (this.hudTexts.length) this.clearHudTexts();
      return;
    }
    const scene = this.api.scene;
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(40).setScrollFactor(0);
    const g = this.hudGfx;
    g.clear();
    const x = this.api.width - 196;
    // Under the status tray (two rows from y 60, shifted a row in Invasion), not behind it.
    const y = 60 + 2 * 38 + 8 + (this.api.isInvasion ? 38 : 0), rowH = 30, h = 30 + s.wishes.length * rowH, tip = bar ? this.barText() : '';
    const key = `${s.wishes.map((w) => w.id).join(',')}|${tip}`;
    if (key !== this.hudKey) {
      this.clearHudTexts();
      this.hudKey = key;
      const mk = (tx: number, ty: number, str: string, size: number, color: string): Phaser.GameObjects.Text => { const o = scene.add.text(tx, ty, str, { fontFamily: 'Georgia, serif', fontSize: `${size}px`, color }).setDepth(41).setScrollFactor(0); this.hudTexts.push(o); return o; };
      if (list) {
        mk(x + 12, y + 6, 'WISHLIST', 13, '#5a3418');
        s.wishes.forEach((w, i) => { mk(x + 10, y + 26 + i * rowH, w.emoji, 18, '#000000'); mk(x + 38, y + 26 + i * rowH, w.name, 12, '#3a2412'); });
      }
      if (tip) mk(this.api.width / 2, this.barCells()[0].y + BAR_CELL + 10, tip, 13, '#ffffff').setOrigin(0.5, 0).setStroke('#2a1408', 4);
    }
    if (bar) this.drawBar(g);
    if (!list) return;
    // Parchment card.
    g.fillStyle(0x000000, 0.3); g.fillRoundedRect(x + 3, y + 4, 184, h, 6);
    g.fillStyle(this.pcol(JOV.paperDark), 1); g.fillRoundedRect(x, y, 184, h, 6);
    g.fillStyle(this.pcol(JOV.paper), 1); g.fillRoundedRect(x + 3, y + 3, 178, h - 6, 5);
    g.fillStyle(this.pcol(JOV.red), 1); g.fillRect(x + 3, y + 22, 178, 2);
    s.wishes.forEach((w, i) => {
      const ry = y + 26 + i * rowH, k = 1 - Phaser.Math.Clamp(w.left / this.wishSeconds('player'), 0, 1), hurt = this.now - s.lastHitAt < 400;
      g.fillStyle(this.pcol(JOV.paperDark), 0.8); g.fillRoundedRect(x + 38, ry + 16, 136, 7, 3);
      g.fillStyle(this.codeCol('player')(hurt ? JOV.red : JOV.green), 1); g.fillRoundedRect(x + 38, ry + 16, Math.max(4, 136 * k), 7, 3);
      // A ribbon tick where the wish comes true.
      g.fillStyle(this.pcol(JOV.gold), 1); g.fillTriangle(x + 174, ry + 13, x + 178, ry + 19.5, x + 174, ry + 26);
    });
  }

  // ── The wishlist scroll (the player's menu) ─────────────────────────────────

  private openMenu(): void {
    if (this.menu) return;
    const scene = this.api.scene;
    const gfx = scene.add.graphics().setDepth(45);
    const roster = this.wishable();
    const title = scene.add.text(0, 0, 'Wishlist', { fontFamily: 'Georgia, serif', fontSize: '22px', color: '#5a3418', fontStyle: 'bold' })
      .setOrigin(0.5, 0).setDepth(46).setVisible(false);
    const hover = scene.add.text(0, 0, '', { fontFamily: 'Georgia, serif', fontSize: '12px', color: '#3a2412', align: 'center', wordWrap: { width: 530 } })
      .setOrigin(0.5, 1).setDepth(46).setVisible(false);
    const cells = roster.map((def) => ({
      x: 0, y: 0, def,
      text: scene.add.text(0, 0, def.emoji, { fontSize: '20px' }).setOrigin(0.5).setDepth(46).setVisible(false),
    }));
    this.menu = { openedAt: this.now, cells, title, hover, gfx, area: { x: 0, y: 0, w: 0, h: 0 }, cx: 0, cy: 0 };
    this.sfx('player', 'whoosh', this.api.player.x, 0.7, 0.4);
  }

  private closeMenu(): void {
    const m = this.menu;
    if (!m) return;
    m.gfx.destroy();
    m.title.destroy();
    m.hover.destroy();
    for (const c of m.cells) c.text.destroy();
    this.menu = null;
  }

  /** Lays the scroll out at the centre of the view (in world space, so the cursor reads straight). */
  private updateMenu(): void {
    const m = this.menu;
    if (!m) return;
    // Not `worldView`: under the 2× supersample patch it is canvas-sized and centres off screen.
    const cam = this.api.scene.cameras.main;
    const vw = this.api.width / cam.zoom;
    const vh = this.api.height / cam.zoom;
    const midX = cam.scrollX + this.api.width / 2; // zoom pivots on the camera's centre
    const midY = cam.scrollY + this.api.height / 2;
    const view = { x: midX - vw / 2, y: midY - vh / 2, width: vw, height: vh };
    const cx = midX;
    const cy = midY - 10;
    const W = 560;
    const H = 380;
    const unroll = (this.now - m.openedAt) / SCROLL_UNROLL_MS;
    m.gfx.clear();
    m.gfx.fillStyle(0x000000, 0.25 * Math.min(1, unroll));
    m.gfx.fillRect(view.x, view.y, view.width, view.height);
    const area = drawScroll(m.gfx, this.pcol, cx, cy, W, H, unroll);
    m.area = area;
    m.cx = cx;
    m.cy = cy;
    const ready = unroll >= 0.85;
    m.title.setPosition(cx, area.y - 4).setVisible(ready);
    const cols = 13;
    const top = area.y + 28;
    const bottom = area.y + area.h - 34;
    const rows = Math.ceil(m.cells.length / cols);
    const cw = area.w / cols;
    const ch = Math.min(34, (bottom - top) / Math.max(1, rows));
    const ptr = this.api.pointer;
    let hovered: ElementDef | null = null;
    const already = new Set(this.sides.player.wishes.map((w) => w.id));
    m.cells.forEach((c, i) => {
      c.x = area.x + cw * ((i % cols) + 0.5);
      c.y = top + ch * (Math.floor(i / cols) + 0.5);
      const over = ready && Math.abs(ptr.worldX - c.x) < cw / 2 && Math.abs(ptr.worldY - c.y) < ch / 2;
      if (over) hovered = c.def;
      c.text.setPosition(c.x, c.y).setVisible(ready).setScale(over ? 1.3 : 1).setAlpha(already.has(c.def.id) ? 0.35 : 1);
      if (over && ready) {
        m.gfx.fillStyle(this.pcol(JOV.gold), 0.35);
        m.gfx.fillCircle(c.x, c.y, Math.min(cw, ch) * 0.55);
      }
    });
    const h = hovered as ElementDef | null;
    m.hover.setPosition(cx, area.y + area.h + 6).setVisible(ready)
      .setText(h ? `${h.name}. ${wishesOf(h.id).map(([name, st]) => `${name}: ${wishText(st)}`).join('. ')}` : 'Pick an element to wish for');
  }

  /** The element under the cursor on the open scroll, or null (or 'outside' if off the scroll). */
  private menuPick(x: number, y: number): ElementDef | 'outside' | null {
    const m = this.menu;
    if (!m) return null;
    const a = m.area;
    if (x < a.x - 24 || x > a.x + a.w + 24 || y < a.y - 30 || y > a.y + a.h + 30) return 'outside';
    const cols = 13;
    const cw = a.w / cols;
    for (const c of m.cells) {
      const ch = Math.abs(m.cells[cols]?.y - m.cells[0].y) || 34;
      if (Math.abs(x - c.x) < cw / 2 && Math.abs(y - c.y) < ch / 2) return c.def;
    }
    return null;
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner), ang = owner === 'npc' && this.api.isInvasion ? f.facingAngle : this.aimOf(f), mastered = this.mastered(owner);
      if (av instanceof JovialityAvatar) {
        av.hatRed = s.nextRed; av.hatTint = this.codeCol(owner);
        av.power = mastered ? Math.min(1, (this.caneWorth(owner) - CANE_DMG) / (CANE_CAP - CANE_DMG)) * 0.7 : 0;
      }
      av.setFacing(ang);
      av.setMastered(mastered);
      const reading = owner === 'player' && !!this.menu;
      av.setHold(this.held(owner) ? 'ride' : reading ? 'draw' : null, ang);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  /** Click (one ornament each), right-click (aim at yourself), E, R (the scroll), F, Q, C, and Space on a present. */
  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    const p = this.api.player;
    if (!this.isJov('player') || !this.alive(p)) { this.closeMenu(); return; }
    const s = this.sides.player, ang = Math.atan2(mouseY - p.y, mouseX - p.x);
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const down = pointer.leftButtonDown(), rdown = pointer.rightButtonDown(), rjust = rdown && !this.rmbLatched;
    if (!down) this.clickLatched = false;
    this.rmbLatched = rdown;

    if (this.menu) {
      if (just(rKey) || rjust) { this.closeMenu(); return; }
      if (down && !this.clickLatched) {
        this.clickLatched = true;
        const pick = this.menuPick(mouseX, mouseY);
        if (pick === 'outside') { this.closeMenu(); return; }
        if (pick && !s.wishes.some((w) => w.id === pick.id)) {
          s.pendingWish = pick.id;
          if (!p.castAbility(JOV_ID.wishlist, ctx())) s.pendingWish = null;
          this.closeMenu();
        }
      }
    } else {
      if (rjust) this.toggleAim('player');
      // One ornament per click (no cooldown to hold it down against).
      if (down && !this.clickLatched) { this.clickLatched = true; p.castAbility(JOV_ID.ornament, ctx()); }
    }

    if (this.claimsSpace() && just(this.api.spaceKey)) { if (this.held('player')) this.throwBox('player', ang); else this.grab('player'); }
    if (just(eKey)) p.castAbility(JOV_ID.gift, ctx());
    if (!this.menu && just(rKey) && p.getCooldownRatio(JOV_ID.wishlist) >= 1 && s.wishes.length < this.wishMax('player')) this.openMenu();
    if (just(fKey)) p.castAbility(JOV_ID.wrap, ctx());
    if (just(qKey)) p.castAbility(JOV_ID.tree, ctx());
    if (this.hasPierce('player') && just(this.api.masteryKey)) this.doPierce('player', ang);
  }

  private speedOf(owner: Owner): number { return this.book.totals(this.fighter(owner)).speed * (this.held(owner) ? CARRY_SLOW : 1); }
  getPlayerSpeedMult(): number { return this.speedOf('player'); }
  getNpcSpeedMult(): number { return this.speedOf('npc'); }

  /** Shut in a present: nobody walks anywhere, but every ability still works. */
  playerVelocity(): { vx: number; vy: number } | null { return this.desk.boxOf(this.api.player) ? { vx: 0, vy: 0 } : null; }
  isPlayerControlLost(): boolean { return !!this.desk.boxOf(this.api.player); }
  claimsSpace(): boolean { return this.isJov('player') && this.up('player', 'f') && !!(this.held('player') || this.reachable('player')); }
  blocksProjectile(proj: Projectile): boolean { return this.desk.blocksShot(proj); }

  /** A bot in a present hits the paper between its other casts. One with a gift lying about goes for it when it suits. */
  npcObjective(): KitObjective | null {
    const n = this.api.npc, now = this.now;
    if (!this.simulates('npc') || !this.alive(n)) return null;
    const box = this.desk.boxOf(n);
    if (box?.body) return now % 1400 < 700 ? { x: box.body.x, y: box.body.y } : null;
    if (now < this.strollNext) return null;
    const g = this.giftForBot();
    if (!g) return null;
    if (!this.strollUntil) this.strollUntil = now + 900;
    if (now >= this.strollUntil) { this.strollUntil = 0; this.strollNext = now + 700 + Math.random() * 1100; return null; }
    return { x: g.x, y: g.y };
  }
  /** The gift the bot would pick up now: near it, or left lying a good while, and nobody has just hit it. Side-effect free. */
  private giftForBot(): Gift | null {
    const n = this.api.npc, now = this.now;
    if (this.sides.npc.lastHitAt > now - 600) return null;
    let best: Gift | null = null, bestD = Infinity;
    for (const g of this.sides.player.gifts) {
      const d = Math.hypot(g.x - n.x, g.y - n.y);
      if (now >= g.wantAt && d < bestD && (d < 280 || now - g.landAt > 6000)) { best = g; bestD = d; }
    }
    return best;
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (!abilityId.startsWith('jov-') || !this.isJov('player')) return null;
    if (abilityId === JOV_ID.tree && s.tree && time < s.tree.until) return (s.tree.until - time) / TREE_MS;
    if (abilityId === JOV_ID.wishlist && s.wishes.length >= this.wishMax('player')) return 0;
    if (abilityId === JOV_ID.pierce) return Phaser.Math.Clamp((time - s.caneAt) / CANE_CD_MS, 0, 1);
    return null;
  }

  /** Gifts on the floor, the tree, its presents and the mimics are all made things. */
  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let killed = 0;
    for (const owner of BOTH) {
      if (owner === exceptOwner) continue;
      const s = this.side(owner);
      const keep = <T extends Pt>(list: T[]): T[] => list.filter((o) => {
        if (Math.hypot(o.x - x, o.y - y) > radius) return true;
        killed++; report?.(o.x, o.y);
        return false;
      });
      s.gifts = keep(s.gifts); s.presents = keep(s.presents); s.mimics = keep(s.mimics);
      if (s.tree && Math.hypot(s.tree.x - x, s.tree.y - y) <= radius) { report?.(s.tree.x, s.tree.y); s.tree = null; killed++; }
    }
    return killed;
  }

  /** Only the mimics walk: a turned one runs to its new owner. */
  graftSummons(x: number, y: number, radius: number, caster: Owner, report?: (px: number, py: number, converted: boolean) => void, dryRun = false): number {
    let n = 0;
    // Listed first: one that changes sides must not be met again on the other.
    for (const [owner, m] of BOTH.flatMap((o) => this.side(o).mimics.map((q) => [o, q] as const))) {
      if (this.now < m.born || Math.hypot(m.x - x, m.y - y) > radius) continue;
      const turned = owner !== caster;
      n++; report?.(m.x, m.y, turned);
      if (dryRun) continue;
      if (!turned) { graftBoost(m); continue; }
      this.side(owner).mimics = this.side(owner).mimics.filter((q) => q !== m);
      m.latchedAt = 0; m.until = this.now + MIMIC_ROAM_MS; this.side(caster).mimics.push(m);
    }
    return n;
  }

  /** Online pseudo-casts: `jvl-*` (cast ids are `jov-*`). */
  replayNet(id: string): boolean {
    if (!id.startsWith('jvl-')) return false;
    const parts = id.split(':'), s = this.sides.npc, me = this.api.player, them = this.api.npc;
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const kind = (i: number): GiftKind => (GIFT_KINDS.includes(parts[i] as GiftKind) ? parts[i] as GiftKind : 'might');
    const units = (i: number): number => Phaser.Math.Clamp(Math.round(n(i)), 1, PREMIUM_UNITS);
    switch (parts[0]) {
      case 'jvl-gift': this.layGift('npc', n(1), this.mx(n(2)), n(3), kind(4), units(5), (parts[6] ?? '').includes('m'), (parts[6] ?? '').includes('s')); break;
      case 'jvl-got': {
        // They opened one of ours on their machine.
        const g = this.sides.player.gifts.find((q) => q.id === n(1));
        if (!g) break;
        this.sides.player.gifts = this.sides.player.gifts.filter((q) => q !== g);
        this.grant(them, g.kind, 'player', g.units, g.mimic);
        break;
      }
      case 'jvl-cut': this.drop(parts[3] === 'o' ? 'player' : 'npc', parts[1] === 'p' ? 'p' : 'g', n(2)); break;
      case 'jvl-next': s.nextRed = parts[1] === 'r'; break;
      case 'jvl-aim': s.selfAim = parts[1] === 's'; break;
      case 'jvl-heal': if (this.duelOnline) me.heal(Phaser.Math.Clamp(n(1), 0, 50)); break;
      case 'jvl-rfd': this.showRefund('npc', this.mx(n(1)), n(2), parts[3] === 'r'); break;
      case 'jvl-wish': this.deliverWish('npc', parts[1] ?? ''); break;
      case 'jvl-claim': s.presents = s.presents.filter((p) => p.id !== n(1)); this.grant(them, kind(2), null, units(3)); break;
      case 'jvl-wrap': if (!this.desk.boxOf(me)) this.shutIn('npc', me, Phaser.Math.Clamp(n(1), 1, 100)); break;
      case 'jvl-box': { const b = this.desk.boxes.player[0]; if (b) { b.hp = n(1); b.hurtAt = this.now; } break; }
      case 'jvl-unbox': { const b = this.desk.boxes.player.find((q) => q.target === them); if (b) this.desk.open('player', b); break; }
      case 'jvl-pop': { const b = this.desk.boxOf(me); if (b) this.desk.open('npc', b); break; }
      case 'jvl-grab': { const b = this.desk.boxOf(me); if (b) b.held = true; break; }
      case 'jvl-throw': { const b = this.desk.boxOf(me); if (b) this.launchBox('npc', b, this.ma(n(1))); break; }
      case 'jvl-pierce': this.throwCane('npc', this.mx(n(1)), n(2), this.ma(n(3)), Phaser.Math.Clamp(n(4), 0, 1), 0); break;
      case 'jvl-sap': this.sap('npc', me); break;
      default: break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Ornament colour: red at the enemy; green into ourselves when hurt, never green at the enemy.
  //   Refunds → ornament colour: a green with no use goes at the enemy at once while a slot will undo it, for the next red sooner.
  //   Wrap → everything: rolled down a clear line, or at a shot on its way, which comes back as a gift, i.e. a present.
  //   Wrap → ornaments: they cannot step away. Wrap → Space: carry them off and throw them (`reachable`).
  //   Gift → tree: gifts are laid where they will be walked over; Q once three are banked.
  //   Tree → presents: walk them up. Personalized gift: premium while healthy, of things that hurt us least.
  //   Boosts → cane: thrown once it is worth throwing, or at somebody fat with gifts (`npcJovPierceWorth`).
  //   Wishlist: written down while nobody is hitting us (damage pushes it back).

  /** 'enemy' (red, in range), 'self' (green, and we are missing health worth it), 'enemy' for a green too when a refund will undo it, or null (hold it). Side-effect free. */
  npcJovOrnamentPlan(dist: number): 'enemy' | 'self' | null {
    const n = this.api.npc;
    if (this.sides.npc.nextRed) return dist < ORN_RANGE ? 'enemy' : null;
    if (n.hp <= n.maxHp - ORN_HEAL) return 'self';
    // Greens already on their way will want a slot each.
    return dist < ORN_RANGE && this.refundsLeft('npc') > this.sides.npc.ornaments.filter((o) => !o.red && !o.self).length ? 'enemy' : null;
  }

  /** Rolling now would catch them or something they threw. Side-effect free. */
  npcJovWrapAim(target: Fighter): Pt | null {
    const n = this.api.npc, d = Math.hypot(target.x - n.x, target.y - n.y);
    for (const c of this.api.projectiles.getChildren()) {
      const p = c as Projectile, v = (p.body as Body | null)?.velocity;
      if (!p.active || !p.isFromPlayer || !v) continue;
      const q = Math.hypot(p.x - n.x, p.y - n.y);
      if (q < 240 && q > 50 && v.x * (n.x - p.x) + v.y * (n.y - p.y) > 0) return { x: p.x, y: p.y };
    }
    if (d > 360 || !this.desk.canWrap(target)) return null;
    const tv = (target.body as Body | null)?.velocity, lead = (d / ROLL_SPEED) * 0.8;
    return { x: target.x + (tv?.x ?? 0) * lead, y: target.y + (tv?.y ?? 0) * lead };
  }

  /** Somewhere they will walk: just ahead of them, or at their feet when what lands there goes off. Side-effect free. */
  npcJovGiftSpot(target: Fighter): Pt | null {
    const n = this.api.npc, d = Math.hypot(target.x - n.x, target.y - n.y);
    if (d > GIFT_RANGE + 40 || this.sides.npc.gifts.length >= 3) return null;
    const v = (target.body as Body | null)?.velocity, lead = this.up('npc', 'e') ? SLEIGH_MS / 1000 : 0.35;
    return { x: target.x + (v?.x ?? 0) * lead, y: target.y + (v?.y ?? 0) * lead };
  }

  npcJovTreeWorth(): boolean { const s = this.sides.npc; return !s.tree && (s.given.length >= 3 || (this.up('npc', 'q') && s.given.length >= 1)); }

  /** The nearest unopened present of our own, to walk to. Side-effect free. */
  npcJovPresentToFetch(): Pt | null {
    const n = this.api.npc;
    let best: Present | null = null, bestD = Infinity;
    for (const p of this.sides.npc.presents) {
      if (this.now < p.born + PRESENT_DROP_MS) continue;
      const d = Math.hypot(p.x - n.x, p.y - n.y) * (p.kind === 'gold' ? 0.6 : 1);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  npcJovPierceWorth(target: Fighter): boolean { return this.caneReady('npc') && (this.caneWorth('npc') >= 32 || this.book.count(target) >= 3 || target.hp <= this.caneWorth('npc')); }

  /** Quiet for a while: a good moment to write a wish down. Side-effect free. */
  npcJovWishWorth(): boolean { const s = this.sides.npc; return s.wishes.length < this.wishMax('npc') && this.now - s.lastHitAt > 2000; }

  /** Something that hits harder or takes less, that is not on the list already. */
  private botWishPick(): string {
    const taken = new Set(this.sides.npc.wishes.map((w) => w.id));
    const pool = this.wishable().filter((d) => !taken.has(d.id) && wishesOf(d.id).some(([, s]) => (s.dmg ?? 0) >= 0.3 || (s.armor ?? 0) >= 0.3));
    return pool[Math.floor(Math.random() * pool.length)]?.id ?? 'fire';
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target, n = b.self, s = this.sides.npc, boxed = this.desk.boxOf(n);
    const toward = Math.atan2(t.y - n.y, t.x - n.x);

    // Somebody in our arms goes at the nearest wall.
    if (this.held('npc')) {
      if (this.now - this.grabbedAt > 350) {
        const w = this.api.bounds, sides = [[n.x - w.left, Math.PI], [w.right - n.x, 0], [n.y - w.top, -Math.PI / 2], [w.bottom - n.y, Math.PI / 2]].sort((p, q) => p[0] - q[0]);
        this.throwBox('npc', sides[0][1]);
      }
      return null;
    }
    const mine = this.up('npc', 'f') && !boxed ? this.desk.boxes.npc.find((q) => !q.fly) : null;
    if (mine) { if (this.grab('npc')) return null; b.moveToward(mine.x, mine.y, 20); }

    const present = this.npcJovPresentToFetch();
    if (present && !mine) b.moveToward(present.x, present.y, 6);

    if (!b.skipSpecials) {
      if (this.npcJovPierceWorth(t) && this.doPierce('npc', Math.atan2(b.aimY - n.y, b.aimX - n.x))) return JOV_ID.pierce;
      if (this.npcJovTreeWorth()) { const c = cast(JOV_ID.tree, n.x + (t.x - n.x) * 0.2, n.y + (t.y - n.y) * 0.2); if (c) return c; }
      const roll = this.npcJovWrapAim(t);
      if (roll) { const c = cast(JOV_ID.wrap, roll.x + (b.aimX - t.x), roll.y + (b.aimY - t.y)); if (c) return c; }
      if (this.npcJovWishWorth() && n.getCooldownRatio(JOV_ID.wishlist) >= 1) {
        s.pendingWish = this.botWishPick();
        const c = cast(JOV_ID.wishlist);
        s.pendingWish = null;
        if (c) return c;
      }
      if (this.up('npc', 'r')) { s.picks = new Set<BoonKind>(['haste', 'cheer', 'vigor']); s.premium = b.hpRatio > 0.55; }
      const spot = this.npcJovGiftSpot(t);
      if (spot) { const c = cast(JOV_ID.gift, spot.x, spot.y); if (c) return c; }
    }
    // Ornaments: flip the aim (right-click) to match the colour on the hat, then throw.
    if (this.now - s.lastThrowAt < BOT_THROW_MS) return null;
    const plan = this.npcJovOrnamentPlan(b.dist);
    if (!plan) {
      // A green and nothing to heal: toss it away from them rather than wait forever.
      if (s.nextRed || this.now - s.lastThrowAt <= 1200) return null;
      if (s.selfAim) this.toggleAim('npc');
      return cast(JOV_ID.ornament, n.x - (b.aimX - n.x), n.y - (b.aimY - n.y));
    }
    if ((plan === 'self') !== s.selfAim) this.toggleAim('npc');
    return plan === 'self' ? cast(JOV_ID.ornament, n.x, n.y) : cast(JOV_ID.ornament, b.aimX, b.aimY);
  }
}
