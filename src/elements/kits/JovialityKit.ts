import Phaser from 'phaser';
import { Fighter, DamageOpts } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  JovialityAvatar, JovialityColorFn, JOV,
  drawAimTag, drawGift, drawGiftPips, drawHeldScroll, drawLure, drawOrnament, drawPacify, drawScroll, drawShatter,
  drawTree, drawUnwrap,
} from './JovialityVisuals';
import { BaseAvatar } from './ElementVisuals';
import {
  ABSTRACT_COMBINED_ELEMENTS, ABSTRACT_ELEMENTS, COMBINED_ELEMENTS, DIVINE_ELEMENTS, ELEMENTS, type ElementDef,
  CRATE_ELEMENTS, GARDEN_ELEMENTS, VOID_ELEMENTS, INVASION_ELEMENTS, KING_ELEMENTS, MARKET_ELEMENTS, MINE_ELEMENTS, QUEST_ELEMENTS, SEA_ELEMENTS, TEST_ELEMENTS, TROPHY_ELEMENTS, UNSTABLE_ELEMENTS, VAULT_ELEMENTS,
} from '../../data/ElementRoster';

type Body = Phaser.Physics.Arcade.Body;
const BOTH: Owner[] = ['player', 'npc'];

export const JOVIALITY_ELEMENT_ID = 'joviality';
export const JOV_ID = {
  ornament: 'jov-ornament',
  gift: 'jov-gift',
  wishlist: 'jov-wishlist',
  pacify: 'jov-pacify',
  tree: 'jov-tree',
};

// ── Ornament (Click) ──────────────────────────────────────────────────────────
// No cooldown: one ornament per click. Each is red (damages) or green (heals) — whoever it hits.
const ORN_RANGE = 520;
const ORN_SPEED = 640;
const ORN_R = 8;
const ORN_PAD = 6;
const ORN_DMG = 7;
const ORN_HEAL = 7;
/** Thrown "into yourself": a little hop up off the hand and down onto your own head. */
const SELF_TOSS_MS = 260;
const SHATTER_MS = 320;
/** The bot has no click finger: it throws at most this often. */
const BOT_THROW_MS = 190;

// Focuses
/** Naughty List: colours in a fixed order (two reds to a green) and heavier reds. */
const NAUGHTY_ORN_DMG = 9;
const NAUGHTY_WISHES = 1;
const NAUGHTY_PACIFY_MS = 1000;
/** Dear Santa: quicker wishes that hurry each other, undone faster by damage. */
const SANTA_WISH_SECONDS = 16;
const SANTA_HURRY_SECONDS = 5;
const SANTA_PUSHBACK_MULT = 2;
const SANTA_LURE_MS = 2000;
/** Prankster: every gift goes off in their face. */
const PRANK_DMG = 18;
const PRANK_PACIFY_MS = 2200;
const PRANK_ORN_DMG = 5;

// ── Gift! (E) ─────────────────────────────────────────────────────────────────
const GIFT_RANGE = 400;
const GIFT_SIZE = 18;
/** How long the gift drags its recipient toward it. */
const LURE_MS = 4000;
/** How long an unclaimed gift sits on the floor (anyone it was meant for may still take it). */
const GIFT_MS = 9000;
const GIFT_TOUCH = 16;
const UNWRAP_MS = 520;

// ── Wishlist (R) ──────────────────────────────────────────────────────────────
const WISH_SECONDS = 24;
const WISH_MAX = 3;
/** Each point of damage taken pushes every wish back this many seconds. */
const WISH_PUSHBACK = 0.12;
/** Gift-units of each of the element's boons a delivered wish gives (the "max"). */
const WISH_UNITS = 3;
const SCROLL_UNROLL_MS = 260;

// ── Pacify (F) ────────────────────────────────────────────────────────────────
const PACIFY_MS = 1500;
/** Hits smaller than this are still turned away, but throw no gift (damage over time). */
const PACIFY_MIN_HIT = 3;
const PACIFY_MAX_GIFTS = 6;
const TOSS_MS = 480;

// ── Merry Christmas to All! (Q) ───────────────────────────────────────────────
const TREE_RANGE = 300;
const TREE_MS = 12000;
/** Presents stay on the floor this long after the tree goes. */
const PRESENT_LINGER_MS = 5000;
const PRESENT_DROP_MS = 520;
const PRESENT_TOUCH = 18;

// ── Buffs ─────────────────────────────────────────────────────────────────────
export type BoonKind = 'might' | 'ward' | 'haste' | 'vigor' | 'cheer' | 'quick' | 'shield';
const BOON_KINDS: BoonKind[] = ['might', 'ward', 'haste', 'vigor', 'cheer', 'quick', 'shield'];

/** Each buff has a wrapping colour, so a gift says what is inside it. */
export const BOON_COLOR: Record<BoonKind, number> = {
  might: 0xe0312f,
  ward: 0x3a7be0,
  haste: 0x3cc45a,
  vigor: 0xff6fae,
  cheer: 0xffc93c,
  quick: 0x9b5de5,
  shield: 0x9fe7ff,
};
const BOON_RIBBON: Record<BoonKind, number> = {
  might: JOV.gold, ward: JOV.white, haste: JOV.gold, vigor: JOV.white, cheer: JOV.red, quick: JOV.gold, shield: JOV.red,
};
/** The status-tray icon for each buff. */
const BOON_EMOJI: Record<BoonKind, string> = {
  might: '💪', ward: '🛡️', haste: '👟', vigor: '❤️', cheer: '🎶', quick: '⏳', shield: '🔰',
};
export const BOON_NAME: Record<BoonKind, string> = {
  might: 'Might', ward: 'Ward', haste: 'Haste', vigor: 'Vigor', cheer: 'Cheer', quick: 'Quickness', shield: 'Shield',
};

/** Per gift: +15% damage dealt (to +120%). */
const MIGHT_PER = 0.15;
const MIGHT_CAP = 2.2;
/** Per gift: ×0.88 damage taken (to ×0.4). */
const WARD_PER = 0.88;
const WARD_FLOOR = 0.4;
/** Per gift: +12% speed (to +75%). */
const HASTE_PER = 0.12;
const HASTE_CAP = 1.75;
/** Per gift: +25 max HP, healed at once. */
const VIGOR_HP = 25;
/** Per gift: 1.5 HP a second, healed in 2s chunks. */
const CHEER_HPS = 1.5;
const CHEER_EVERY = 2000;
/** Per gift: ×0.88 cooldowns (to ×0.45). */
const QUICK_PER = 0.88;
const QUICK_FLOOR = 0.45;
/** A one-hit shield every 15s, the interval divided by the gifts (to 3s). */
const SHIELD_EVERY = 15000;
const SHIELD_MIN = 3000;

/** What a delivered wish for each element brings (an element missing here gets three by its name). */
const ELEMENT_BOONS: Record<string, BoonKind[]> = {
  fire: ['might', 'haste', 'quick'],
  water: ['cheer', 'ward', 'vigor'],
  earth: ['ward', 'vigor', 'shield'],
  air: ['haste', 'quick', 'might'],
  life: ['cheer', 'vigor', 'ward'],
  ice: ['ward', 'shield', 'might'],
  snow: ['ward', 'shield', 'vigor'],
  metal: ['ward', 'shield', 'might'],
  lightning: ['haste', 'might', 'quick'],
  sand: ['quick', 'haste', 'cheer'],
  space: ['haste', 'might', 'quick'],
  gold: ['vigor', 'shield', 'ward'],
  magma: ['might', 'ward', 'vigor'],
  astra: ['might', 'vigor', 'quick'],
  silence: ['might', 'haste', 'ward'],
  joviality: ['cheer', 'vigor', 'shield'],
};

export function boonsFor(elementId: string): BoonKind[] {
  const known = ELEMENT_BOONS[elementId];
  if (known) return known;
  let h = 7;
  for (let i = 0; i < elementId.length; i++) h = (h * 31 + elementId.charCodeAt(i)) >>> 0;
  const pool = [...BOON_KINDS];
  const out: BoonKind[] = [];
  for (let i = 0; i < 3; i++) {
    out.push(pool.splice(h % pool.length, 1)[0]);
    h = (h * 2654435761) >>> 0;
  }
  return out;
}

/** Every element a wishlist can ask for (the boss finales excepted). */
function wishRoster(): ElementDef[] {
  const seen = new Set<string>();
  const out: ElementDef[] = [];
  for (const d of [
    ...ELEMENTS, ...COMBINED_ELEMENTS, ...ABSTRACT_ELEMENTS, ...ABSTRACT_COMBINED_ELEMENTS, ...DIVINE_ELEMENTS,
    ...VAULT_ELEMENTS, ...UNSTABLE_ELEMENTS, ...QUEST_ELEMENTS, ...MINE_ELEMENTS, ...CRATE_ELEMENTS, ...MARKET_ELEMENTS, ...SEA_ELEMENTS, ...INVASION_ELEMENTS, ...KING_ELEMENTS, ...GARDEN_ELEMENTS, ...VOID_ELEMENTS, ...TROPHY_ELEMENTS, ...TEST_ELEMENTS,
  ]) {
    if (seen.has(d.id)) continue;
    seen.add(d.id);
    out.push(d);
  }
  return out;
}

interface Pt { x: number; y: number }
interface Ornament { x: number; y: number; ang: number; born: number; red: boolean; self: boolean; travelled: number; dead: boolean }
interface Burst { x: number; y: number; born: number; color: number; ms: number; kind: 'shatter' | 'unwrap' }
interface Gift { x: number; y: number; kind: BoonKind; born: number; until: number; lureUntil: number; recipient: Fighter | null }
interface Toss { x0: number; y0: number; target: Fighter; kind: BoonKind; born: number }
interface Wish { id: string; emoji: string; name: string; left: number }
interface Present { x: number; y: number; fromX: number; fromY: number; kind: BoonKind; born: number; until: number }
interface Tree { x: number; y: number; born: number; until: number }

interface Side {
  ornaments: Ornament[];
  /** The colour of the next ornament (shown by the hat and the bauble over the head). */
  nextRed: boolean;
  /** Right-click: the next ornaments go straight into yourself, not at the enemy. */
  selfAim: boolean;
  lastThrowAt: number;
  /** Naughty List: ornaments thrown, for the fixed colour order. */
  thrown: number;
  bursts: Burst[];
  gifts: Gift[];
  tosses: Toss[];
  wishes: Wish[];
  /** The wish the next Wishlist cast writes down (set by the menu or the bot just before casting). */
  pendingWish: string | null;
  pacifyUntil: number;
  pacifyBorn: number;
  pacifyGifts: number;
  pacifyFlash: number;
  /** The absorber Pacify displaced, put back when the spin ends. */
  prevAbsorber: ((amount: number) => boolean) | null;
  absorber: ((amount: number) => boolean) | null;
  tree: Tree | null;
  presents: Present[];
  /** Every gift this side's enemies have opened this match (Q drops one present for each). */
  given: BoonKind[];
  lastHp: number;
  lastHitAt: number;
}

const makeSide = (): Side => ({
  ornaments: [], nextRed: Math.random() < 0.5, selfAim: false, lastThrowAt: -99999, thrown: 0, bursts: [], gifts: [], tosses: [], wishes: [], pendingWish: null,
  pacifyUntil: 0, pacifyBorn: 0, pacifyGifts: 0, pacifyFlash: 0, prevAbsorber: null, absorber: null,
  tree: null, presents: [], given: [], lastHp: -1, lastHitAt: -99999,
});

interface Boons {
  units: Record<BoonKind, number>;
  cheerClock: number;
  shieldClock: number;
  /** Colours of every gift opened, oldest first (the pips under them). */
  pips: number[];
}

const makeBoons = (): Boons => ({
  units: { might: 0, ward: 0, haste: 0, vigor: 0, cheer: 0, quick: 0, shield: 0 },
  cheerClock: 0, shieldClock: 0, pips: [],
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

/**
 * Joviality — a Christmas elf. See `src/elements/joviality.ts` for the five keys.
 *
 * - **Ornament** — no cooldown, one per click: red damages, green heals, whoever it hits. The hat
 *   and a bauble over the head show the next colour; right-click swaps between throwing at the
 *   cursor and smashing it on yourself.
 * - **Gift!** — a wrapped gift at the cursor; the enemy is drawn to it and, opening it, keeps a
 *   random buff (the wrapping's colour) for the rest of the match.
 * - **Wishlist** — the elf unrolls a scroll of every element; the one picked joins a wishlist in
 *   the top right whose timer runs down (damage taken pushes it back). When it runs out, the elf
 *   gets every one of that element's boons at full strength.
 * - **Pacify** — 1.5s spinning: every hit is turned away, and a gift is thrown at the enemy instead.
 * - **Merry Christmas to All!** — a tree that drops one present for every gift the enemy has opened
 *   this match. Only the elf can open them; each is the same buff the enemy got.
 *
 * Buffs: this kit is the one writer of `giftIncomingMult` / `giftCooldownMult` / `giftSpeedMult`
 * on every body it has buffed. Might is folded into the *victim's* incoming factor (a duel's two
 * bodies, the Invasion husks), so it needs no outgoing-damage hook.
 *
 * Online: each machine decides what happens to its own body (a gift reached, a present opened, a
 * wish delivered, a hit turned away) and relays it (`jvl-*`); both machines keep the same buffs.
 */
export class JovialityKit implements KitModule {
  readonly id = JOVIALITY_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: JovialityColorFn;
  private readonly ncol: JovialityColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;
  private hudTexts: Phaser.GameObjects.Text[] = [];
  private hudKey = '';
  /** Gift buffs currently shown in the player's status tray (cleared when they go). */
  private trayIds = new Set<string>();

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private boons = new Map<Fighter, Boons>();
  private menu: Menu | null = null;
  /** A click that closed the menu must be let go before it throws an ornament. */
  private clickLatched = false;
  private rmbLatched = false;
  private t = 0;

  constructor(api: KitArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): JovialityColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Body | null)?.halfWidth || 20; }
  private mirrorX(x: number): number { return this.api.width - x; }
  private get duelOnline(): boolean { return this.api.isOnline && !this.api.isInvasion; }

  private focus(owner: Owner, name: 'naughty' | 'santa' | 'prankster'): boolean {
    return this.api.hasFocus(owner, `joviality-${name}`);
  }
  /** Red, green and a gift's wrapping are codes, so a focus leaves them their own colours. */
  private codeCol(owner: Owner): JovialityColorFn {
    const f = this.focus(owner, 'naughty') || this.focus(owner, 'santa') || this.focus(owner, 'prankster');
    return f ? (c) => c : this.col(owner);
  }
  private ornDmg(owner: Owner): number {
    return this.focus(owner, 'naughty') ? NAUGHTY_ORN_DMG : this.focus(owner, 'prankster') ? PRANK_ORN_DMG : ORN_DMG;
  }
  private pacifyMs(owner: Owner): number {
    return this.focus(owner, 'naughty') ? NAUGHTY_PACIFY_MS : this.focus(owner, 'prankster') ? PRANK_PACIFY_MS : PACIFY_MS;
  }
  private wishMax(owner: Owner): number { return this.focus(owner, 'naughty') ? NAUGHTY_WISHES : WISH_MAX; }
  private wishSeconds(owner: Owner): number { return this.focus(owner, 'santa') ? SANTA_WISH_SECONDS : WISH_SECONDS; }

  private isJov(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === JOVIALITY_ELEMENT_ID : this.api.npcElementId === JOVIALITY_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent or co-op ally is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private nearestTarget(owner: Owner, x: number, y: number): Fighter | null {
    let best: Fighter | null = null;
    let bestD = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bestD) { bestD = d; best = t; }
    }
    return best;
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.duelOnline) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private hit(owner: Owner, t: Fighter, dmg: number, opts?: DamageOpts): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: f, sourceX: f.x, sourceY: f.y, ...opts });
  }

  private clampToArena(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private within(f: Fighter, x: number, y: number, range: number, pad = 24): Pt {
    const d = Math.hypot(x - f.x, y - f.y);
    const k = d > range ? range / d : 1;
    return this.clampToArena(f.x + (x - f.x) * k, f.y + (y - f.y) * k, pad);
  }

  // ── Buffs ──────────────────────────────────────────────────────────────────

  private boonsOf(f: Fighter): Boons {
    let b = this.boons.get(f);
    if (!b) { b = makeBoons(); this.boons.set(f, b); }
    return b;
  }

  private units(f: Fighter, k: BoonKind): number { return this.boons.get(f)?.units[k] ?? 0; }

  /** `f` opens a gift of `kind`. `giver` is the Joviality side it came from (it counts toward their tree). */
  private grant(f: Fighter, kind: BoonKind, giver: Owner | null, units = 1): void {
    // Prankster: it goes off first, so the Shield or Ward inside cannot soften it.
    if (giver && this.focus(giver, 'prankster')) {
      this.side(giver).bursts.push({ x: f.x, y: f.y, born: this.now, color: JOV.red, ms: SHATTER_MS, kind: 'shatter' });
      this.sfx(giver, 'flame-burst', f.x, 1.5, 0.45);
      this.hit(giver, f, PRANK_DMG);
      if (!this.alive(f)) return;
    }
    const b = this.boonsOf(f);
    b.units[kind] += units;
    for (let i = 0; i < units; i++) b.pips.push(BOON_COLOR[kind]);
    if (giver) this.side(giver).given.push(kind);
    if (kind === 'vigor') f.raiseMaxHp(VIGOR_HP * units);
    if (kind === 'shield' && !f.netGhost) f.shieldCharges = Math.max(f.shieldCharges, 1);
    const owner: Owner = giver ?? (f === this.api.player ? 'player' : 'npc');
    this.side(owner).bursts.push({ x: f.x, y: f.y, born: this.now, color: BOON_COLOR[kind], ms: UNWRAP_MS, kind: 'unwrap' });
    Sfx.playAt('sparkle', f.x, { rate: 1.1 + Math.random() * 0.2, volume: 0.5 });
  }

  private mightOf(f: Fighter | null | undefined): number {
    return f ? Math.min(MIGHT_CAP, 1 + MIGHT_PER * this.units(f, 'might')) : 1;
  }

  private wardOf(f: Fighter): number { return Math.max(WARD_FLOOR, Math.pow(WARD_PER, this.units(f, 'ward'))); }
  private hasteOf(f: Fighter): number { return Math.min(HASTE_CAP, 1 + HASTE_PER * this.units(f, 'haste')); }

  /** Single writer of every gift field. Might rides on the *victim's* incoming factor. */
  private applyBoons(dt: number): void {
    const p = this.api.player;
    const n = this.api.npc;
    const touched = new Set<Fighter>(this.boons.keys());
    const pm = this.mightOf(p);
    if (pm > 1) for (const e of this.api.enemies) touched.add(e);
    if (this.boons.size === 0 && pm <= 1) return;
    for (const f of touched) {
      if (!f || !f.active) { this.boons.delete(f); continue; }
      let incoming = this.wardOf(f);
      if (f === p) incoming *= this.api.isInvasion ? 1 : this.mightOf(n);
      else if (f === n) incoming *= this.api.isInvasion ? 1 : pm;
      else incoming *= pm; // a husk the player is fighting
      f.giftIncomingMult = incoming;
      f.giftCooldownMult = Math.max(QUICK_FLOOR, Math.pow(QUICK_PER, this.units(f, 'quick')));
      f.giftSpeedMult = this.hasteOf(f);
      const b = this.boons.get(f);
      if (!b || f.netGhost || f.hp <= 0) continue;
      if (b.units.cheer > 0) {
        b.cheerClock += dt * 1000;
        if (b.cheerClock >= CHEER_EVERY) {
          b.cheerClock -= CHEER_EVERY;
          f.heal(Math.round(CHEER_HPS * b.units.cheer * (CHEER_EVERY / 1000)));
        }
      }
      if (b.units.shield > 0) {
        b.shieldClock += dt * 1000;
        const every = Math.max(SHIELD_MIN, SHIELD_EVERY / b.units.shield);
        if (b.shieldClock >= every) {
          b.shieldClock = 0;
          f.shieldCharges = Math.max(f.shieldCharges, 1);
        }
      }
    }
  }

  /** What one buff does at `n` gifts, for the tray tooltip. */
  private boonText(f: Fighter, k: BoonKind, n: number): string {
    const pct = (v: number): string => `${Math.round(v * 100)}%`;
    switch (k) {
      case 'might': return `Gifted: you deal ${pct(this.mightOf(f) - 1)} more damage.`;
      case 'ward': return `Gifted: you take ${pct(1 - this.wardOf(f))} less damage.`;
      case 'haste': return `Gifted: you move ${pct(this.hasteOf(f) - 1)} faster.`;
      case 'vigor': return `Gifted: +${VIGOR_HP * n} max HP.`;
      case 'cheer': return `Gifted: you heal ${+(CHEER_HPS * n).toFixed(1)} HP a second.`;
      case 'quick': return `Gifted: your cooldowns are ${pct(1 - Math.max(QUICK_FLOOR, Math.pow(QUICK_PER, n)))} shorter.`;
      case 'shield': return `Gifted: a one-hit shield every ${(Math.max(SHIELD_MIN, SHIELD_EVERY / n) / 1000).toFixed(1)}s.`;
    }
  }

  /** Every gift buff on the local player, one tray box each, the count = gifts of that kind. */
  private updateTray(): void {
    const p = this.api.player;
    const b = p && p.active ? this.boons.get(p) : undefined;
    const live = new Set<string>();
    if (b) {
      for (const k of BOON_KINDS) {
        const n = b.units[k];
        if (n <= 0) continue;
        const id = `jov-gift-${k}`;
        live.add(id);
        this.api.setStatusIndicator(id, {
          name: `Gift: ${BOON_NAME[k]}`, emoji: BOON_EMOJI[k], color: BOON_COLOR[k],
          description: this.boonText(p, k, n), count: n, priority: 125,
        });
      }
    }
    for (const id of this.trayIds) if (!live.has(id)) this.api.setStatusIndicator(id, null);
    this.trayIds = live;
  }

  private clearTray(): void {
    for (const id of this.trayIds) this.api.setStatusIndicator(id, null);
    this.trayIds.clear();
  }

  private clearBoonFields(f: Fighter): void {
    f.giftIncomingMult = 1;
    f.giftCooldownMult = 1;
    f.giftSpeedMult = 1;
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  doOrnament(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.ornaments.push({ x: f.x, y: f.y, ang, born: this.now, red: s.nextRed, self: s.selfAim, travelled: 0, dead: false });
    s.lastThrowAt = this.now;
    this.avatar(owner)?.play('punch', s.selfAim ? -Math.PI / 2 : ang, 140);
    this.sfx(owner, 'whoosh', f.x, 1.6, 0.3);
    // The next one is rolled by whoever throws it (an online opponent's arrives as `jvl-next`).
    if (this.simulates(owner)) {
      s.nextRed = this.focus(owner, 'naughty') ? ++s.thrown % 3 !== 0 : Math.random() < 0.5;
      this.relay(owner, `jvl-next:${s.nextRed ? 'r' : 'g'}`);
    }
  }

  /** Right-click: throw at the cursor ⇄ straight into yourself. */
  private toggleAim(owner: Owner): void {
    const s = this.side(owner);
    s.selfAim = !s.selfAim;
    this.relay(owner, `jvl-aim:${s.selfAim ? 's' : 'e'}`);
    this.sfx(owner, 'crystal-chime', this.fighter(owner).x, s.selfAim ? 1.4 : 1.8, 0.3);
  }

  /** An ornament lands on `t`: red hurts, green heals — friend or foe. */
  private smash(owner: Owner, o: Ornament, t: Fighter): void {
    const s = this.side(owner);
    s.bursts.push({ x: t.x, y: t.y - (o.self ? 10 : 0), born: this.now, color: o.red ? JOV.red : JOV.green, ms: SHATTER_MS, kind: 'shatter' });
    this.sfx(owner, 'crystal-shatter', t.x, 1.3 + Math.random() * 0.2, 0.4);
    if (!this.simulates(owner)) return;
    const f = this.fighter(owner);
    if (o.red) {
      if (t === f) Fighter.asNonAllyDamage(() => f.takeDamage(this.ornDmg(owner)));
      else this.hit(owner, t, this.ornDmg(owner));
    } else if (t.netGhost) {
      // Their machine owns their health: tell it.
      if (t === this.api.npc && this.duelOnline) this.api.broadcast(`jvl-heal:${ORN_HEAL}`);
    } else {
      t.heal(ORN_HEAL);
    }
  }

  doGift(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const p = this.within(f, tx, ty, GIFT_RANGE, 20);
    const kind = this.duelOnline ? this.giftKindAtStable(p.x, p.y) : BOON_KINDS[Math.floor(Math.random() * BOON_KINDS.length)];
    const recipient = this.nearestTarget(owner, p.x, p.y);
    const now = this.now;
    this.side(owner).gifts.push({ x: p.x, y: p.y, kind, born: now, until: now + GIFT_MS, lureUntil: now + (this.focus(owner, 'santa') ? SANTA_LURE_MS : LURE_MS), recipient });
    this.avatar(owner)?.play('punch', Math.atan2(p.y - f.y, p.x - f.x));
    this.sfx(owner, 'crystal-chime', p.x, 1.2, 0.55);
  }

  /** Online: the buff comes from where the gift lands (mirror-proof), so both machines wrap the same one. */
  private giftKindAtStable(x: number, y: number): BoonKind {
    const ax = Math.round(Math.abs(x - this.api.width / 2) / 4);
    const ay = Math.round(y / 4);
    const h = (Math.imul(ax, 73856093) ^ Math.imul(ay, 19349663)) >>> 0;
    return BOON_KINDS[h % BOON_KINDS.length];
  }

  doWishlist(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const id = s.pendingWish;
    s.pendingWish = null;
    this.avatar(owner)?.play('flex');
    this.sfx(owner, 'crystal-chime', f.x, 0.8, 0.5);
    if (!id || !this.simulates(owner)) return; // their wish is theirs to keep: it arrives as `jvl-wish`
    const def = wishRoster().find((d) => d.id === id);
    if (!def || s.wishes.length >= this.wishMax(owner)) return;
    s.wishes.push({ id, emoji: def.emoji, name: def.name, left: this.wishSeconds(owner) });
  }

  doPacify(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.pacifyBorn = this.now;
    s.pacifyUntil = this.now + this.pacifyMs(owner);
    s.pacifyGifts = 0;
    this.sfx(owner, 'skate', f.x, 1.4, 0.6);
    if (!this.simulates(owner) || f.netGhost) return;
    if (s.absorber && f.damageAbsorber === s.absorber) return;
    s.prevAbsorber = f.damageAbsorber;
    s.absorber = (amount: number): boolean => {
      if (this.now >= s.pacifyUntil) return s.prevAbsorber ? s.prevAbsorber(amount) : false;
      s.pacifyFlash = 1;
      if (amount >= PACIFY_MIN_HIT && s.pacifyGifts < PACIFY_MAX_GIFTS) {
        s.pacifyGifts++;
        const kind = BOON_KINDS[Math.floor(Math.random() * BOON_KINDS.length)];
        this.toss(owner, kind);
        this.relay(owner, `jvl-toss:${kind}`);
      }
      return true;
    };
    f.damageAbsorber = s.absorber;
  }

  private endPacify(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.absorber && f && f.damageAbsorber === s.absorber) f.damageAbsorber = s.prevAbsorber;
    s.absorber = null;
    s.prevAbsorber = null;
  }

  private toss(owner: Owner, kind: BoonKind): void {
    const f = this.fighter(owner);
    const target = this.nearestTarget(owner, f.x, f.y);
    if (!target) return;
    this.side(owner).tosses.push({ x0: f.x, y0: f.y, target, kind, born: this.now });
    this.avatar(owner)?.play('punch', Math.atan2(target.y - f.y, target.x - f.x), 160);
    this.sfx(owner, 'whoosh', f.x, 1.2, 0.4);
  }

  doTree(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const p = this.within(f, tx, ty, TREE_RANGE, 60);
    const now = this.now;
    s.tree = { x: p.x, y: p.y, born: now, until: now + TREE_MS };
    // One present per gift the enemy has opened, spilling out round the tree on a fixed spiral
    // (mirrored for an online opponent, so both machines lay them in the same places).
    const flip = owner === 'npc' && this.duelOnline ? -1 : 1;
    const n = s.given.length;
    const stagger = n > 0 ? Math.min(180, 3000 / n) : 0;
    s.presents = s.given.map((kind, i) => {
      const ang = i * 2.39996 + 0.6;
      const r = 62 + ((i * 37) % 70);
      const land = this.clampToArena(p.x + Math.cos(ang) * r * flip, p.y + 18 + Math.sin(ang) * r * 0.8, 20);
      return { x: land.x, y: land.y, fromX: p.x, fromY: p.y - 80, kind, born: now + 300 + i * stagger, until: now + TREE_MS + PRESENT_LINGER_MS };
    });
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'stone-rise', p.x, 1.3, 0.6);
    this.sfx(owner, 'crystal-chime', p.x, 1, 0.7);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const o of BOTH) this.endPacify(o);
    for (const f of this.boons.keys()) this.clearBoonFields(f);
    this.boons.clear();
    for (const f of [this.api.player, this.api.npc]) if (f) this.clearBoonFields(f);
    this.closeMenu();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.t = 0;
    this.clickLatched = false;
    this.rmbLatched = false;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    for (const g of [this.groundGfx, this.airGfx, this.hudGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.hudGfx = null;
    this.clearHudTexts();
    this.trayIds.clear(); // the tray's own reset already dropped them
  }

  private clearHudTexts(): void {
    for (const tx of this.hudTexts) tx.destroy();
    this.hudTexts = [];
    this.hudKey = '';
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.2);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.3);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new JovialityAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isJov('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isJov('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isJov('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isJov('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private busy(owner: Owner): boolean {
    const s = this.side(owner);
    return !!(s.ornaments.length || s.bursts.length || s.gifts.length || s.tosses.length
      || s.wishes.length || s.tree || s.presents.length || this.now < s.pacifyUntil || s.absorber);
  }

  private idle(): boolean {
    if (this.isJov('player') || this.isJov('npc')) return false;
    if (this.boons.size || this.playerAvatar || this.npcAvatar || this.menu) return false;
    return !BOTH.some((o) => this.busy(o));
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      this.clearTray();
      if (this.groundGfx || this.airGfx || this.hudGfx) {
        for (const g of [this.groundGfx, this.airGfx, this.hudGfx]) g?.destroy();
        this.groundGfx = this.airGfx = this.hudGfx = null;
        this.clearHudTexts();
      }
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();

    for (const owner of BOTH) {
      const live = this.isJov(owner) && this.alive(this.fighter(owner));
      const s = this.side(owner);
      if (!live) {
        s.pacifyUntil = Math.min(s.pacifyUntil, this.now);
        s.wishes = [];
        if (owner === 'player') this.closeMenu();
      }
      if (s.absorber && this.now >= s.pacifyUntil) this.endPacify(owner);
      s.pacifyFlash = Math.max(0, s.pacifyFlash - dt * 4);
      this.tickOrnaments(owner, dt);
      this.tickGifts(owner, dt);
      this.tickTosses(owner);
      this.tickWishes(owner, dt);
      this.tickTree(owner);
      s.bursts = s.bursts.filter((b) => this.now - b.born < b.ms);
    }
    this.applyBoons(dt);
    this.updateTray();
    this.draw();
    this.drawHud();
    this.updateMenu();
    this.updateAvatars(delta);
  }

  private tickOrnaments(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const targets = this.targetsOf(owner);
    const b = this.api.bounds;
    for (const o of s.ornaments) {
      if (o.self) {
        if (this.now - o.born < SELF_TOSS_MS) continue;
        o.dead = true;
        if (this.alive(f)) this.smash(owner, o, f);
        continue;
      }
      const step = ORN_SPEED * dt;
      o.x += Math.cos(o.ang) * step;
      o.y += Math.sin(o.ang) * step;
      o.travelled += step;
      for (const t of targets) {
        if (Math.hypot(t.x - o.x, t.y - o.y) > this.bodyR(t) + ORN_PAD) continue;
        o.dead = true;
        this.smash(owner, o, t);
        break;
      }
      if (o.dead) continue;
      if (o.travelled >= ORN_RANGE || o.x < b.left || o.x > b.right || o.y < b.top || o.y > b.bottom) {
        o.dead = true;
        s.bursts.push({ x: o.x, y: o.y, born: this.now, color: o.red ? JOV.red : JOV.green, ms: SHATTER_MS, kind: 'shatter' });
      }
    }
    s.ornaments = s.ornaments.filter((o) => !o.dead);
  }

  private tickGifts(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const now = this.now;
    const targets = this.targetsOf(owner);
    s.gifts = s.gifts.filter((g) => {
      if (now >= g.until) return false;
      // Invasion: a husk on the lure is walked to the gift here (husks steer themselves otherwise).
      const r = g.recipient;
      if (r && now < g.lureUntil && this.alive(r) && !r.netGhost && r !== this.api.player && r !== this.api.npc) {
        const d = Math.hypot(g.x - r.x, g.y - r.y);
        if (d > 4) {
          const step = Math.min(d, r.speed * r.giftSpeedMult * dt);
          r.setPosition(r.x + ((g.x - r.x) / d) * step, r.y + ((g.y - r.y) / d) * step);
        }
      }
      for (const t of targets) {
        if (Math.hypot(t.x - g.x, t.y - g.y) > this.bodyR(t) + GIFT_TOUCH) continue;
        // That body's own machine says when it reached the gift (`jvl-got`).
        if (t.netGhost) continue;
        this.grant(t, g.kind, owner);
        if (t === this.api.player && owner === 'npc' && this.duelOnline) {
          this.api.broadcast(`jvl-got:${Math.round(g.x)}:${Math.round(g.y)}`);
        }
        return false;
      }
      return true;
    });
  }

  private tickTosses(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    s.tosses = s.tosses.filter((ts) => {
      if (now - ts.born < TOSS_MS) return true;
      if (this.alive(ts.target)) this.grant(ts.target, ts.kind, owner);
      return false;
    });
  }

  private tickWishes(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!f) return;
    // Damage taken this frame pushes every wish back.
    const took = s.lastHp >= 0 && f.hp < s.lastHp ? s.lastHp - f.hp : 0;
    s.lastHp = f.hp;
    if (took > 0) s.lastHitAt = this.now;
    if (!s.wishes.length || !this.simulates(owner)) return;
    const santa = this.focus(owner, 'santa');
    const back = took * WISH_PUSHBACK * (santa ? SANTA_PUSHBACK_MULT : 1);
    for (const w of s.wishes) w.left = Math.min(this.wishSeconds(owner), w.left - dt + back);
    const done = s.wishes.filter((w) => w.left <= 0);
    if (!done.length) return;
    s.wishes = s.wishes.filter((w) => w.left > 0);
    if (santa) for (const w of s.wishes) w.left -= SANTA_HURRY_SECONDS * done.length;
    for (const w of done) {
      this.deliverWish(owner, w.id);
      this.relay(owner, `jvl-wish:${w.id}`);
    }
  }

  private deliverWish(owner: Owner, elementId: string): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    for (const k of boonsFor(elementId)) this.grant(f, k, null, WISH_UNITS);
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'heal', f.x, 1.2, 0.7);
    this.sfx(owner, 'crystal-chime', f.x, 1.5, 0.7);
  }

  private tickTree(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    if (s.tree && now >= s.tree.until) s.tree = null;
    if (!s.presents.length) return;
    const f = this.fighter(owner);
    s.presents = s.presents.filter((p) => {
      if (now >= p.until) return false;
      if (now < p.born + PRESENT_DROP_MS) return true;
      // Only the elf opens these — and only on the elf's own machine.
      if (!this.simulates(owner) || !this.alive(f) || !this.isJov(owner)) return true;
      if (Math.hypot(f.x - p.x, f.y - p.y) > this.bodyR(f) + PRESENT_TOUCH) return true;
      this.grant(f, p.kind, null);
      this.relay(owner, `jvl-claim:${Math.round(p.x)}:${Math.round(p.y)}:${p.kind}`);
      return false;
    });
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    gg.clear();
    ag.clear();
    const now = this.now;
    const t = this.t;

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      const code = this.codeCol(owner);
      const f = this.fighter(owner);
      if (s.tree) {
        const grow = (now - s.tree.born) / 450;
        const a = Math.min(1, (s.tree.until - now) / 500);
        drawTree(gg, col, s.tree.x, s.tree.y, t, grow, a);
      }
      for (const p of s.presents) {
        const k = (now - p.born) / PRESENT_DROP_MS;
        if (k < 0) continue;
        const e = Math.min(1, k);
        const x = p.fromX + (p.x - p.fromX) * e;
        const y = p.fromY + (p.y - p.fromY) * e - Math.sin(e * Math.PI) * 50;
        const bob = e >= 1 ? Math.sin(t * 3 + p.x) * 1.5 : 0;
        drawGift(gg, code, x, y + bob, 15, BOON_COLOR[p.kind], BOON_RIBBON[p.kind], t + p.x, 1);
      }
      for (const g of s.gifts) {
        const r = g.recipient;
        if (r && now < g.lureUntil && this.alive(r)) drawLure(gg, col, r.x, r.y, g.x, g.y, t, 1);
        const pop = Math.min(1, (now - g.born) / 240);
        const fade = Math.min(1, (g.until - now) / 400);
        const bob = Math.sin(t * 3 + g.x) * 2;
        drawGift(gg, code, g.x, g.y + bob - (1 - pop) * 30, GIFT_SIZE * (0.4 + 0.6 * Phaser.Math.Easing.Back.Out(pop)),
          BOON_COLOR[g.kind], BOON_RIBBON[g.kind], t + g.x, fade);
      }
      if (now < s.pacifyUntil && this.alive(f)) {
        const a = Math.min(1, (now - s.pacifyBorn) / 120, (s.pacifyUntil - now) / 200);
        drawPacify(ag, col, f.x, f.y, t, a, s.pacifyFlash);
      }
      for (const o of s.ornaments) {
        const hue = o.red ? JOV.red : JOV.green;
        if (o.self) {
          // Up off the hand and back down onto the head.
          if (!this.alive(f)) continue;
          const k = Math.min(1, (now - o.born) / SELF_TOSS_MS);
          drawOrnament(ag, code, f.x, f.y - 14 - Math.sin(k * Math.PI) * 46, ORN_R, hue, t * 9);
        } else {
          drawOrnament(ag, code, o.x, o.y - 6, ORN_R, hue, t * 9);
        }
      }
      // The next ornament's colour floats over the elf's head (and which way it will go).
      if (this.isJov(owner) && this.alive(f) && f.visible && f.alpha > 0.2) {
        const bob = Math.sin(t * 3) * 1.5;
        drawOrnament(ag, code, f.x, f.y - 60 + bob, 5, s.nextRed ? JOV.red : JOV.green, t * 2);
        if (s.selfAim) drawAimTag(ag, col, f.x + 11, f.y - 61 + bob);
      }
      for (const ts of s.tosses) {
        const k = Math.min(1, (now - ts.born) / TOSS_MS);
        const x = ts.x0 + (ts.target.x - ts.x0) * k;
        const y = ts.y0 + (ts.target.y - ts.y0) * k - Math.sin(k * Math.PI) * 60;
        drawGift(ag, code, x, y, 13, BOON_COLOR[ts.kind], BOON_RIBBON[ts.kind], t * 3 + k * 8, 1);
      }
      for (const b of s.bursts) {
        const k = (now - b.born) / b.ms;
        if (b.kind === 'shatter') drawShatter(ag, code, b.x, b.y, k, b.color);
        else drawUnwrap(ag, code, b.x, b.y, k, b.color);
      }
      if (owner === 'player' && this.menu && this.alive(f)) drawHeldScroll(ag, col, f.x, f.y, f.facingAngle, t);
    }

    // Everyone carrying gifts wears one small box per gift beneath them.
    for (const [f, b] of this.boons) {
      if (!this.alive(f) || !f.visible || f.alpha < 0.2) continue;
      drawGiftPips(ag, f.x, f.y + 34, b.pips, 0.95);
    }
  }

  /** The wishlist, top right: each wished element, its emoji, and the time left on it. */
  private drawHud(): void {
    const s = this.sides.player;
    const show = this.isJov('player') && s.wishes.length > 0;
    if (!show) {
      if (this.hudGfx) { this.hudGfx.destroy(); this.hudGfx = null; }
      if (this.hudTexts.length) this.clearHudTexts();
      return;
    }
    const scene = this.api.scene;
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(40).setScrollFactor(0);
    const g = this.hudGfx;
    g.clear();
    const W = this.api.width;
    const x = W - 196;
    // Under the status tray (two rows from y 60, shifted a row in Invasion), not behind it.
    const y = 60 + 2 * 38 + 8 + (this.api.isInvasion ? 38 : 0);
    const rowH = 30;
    const h = 30 + s.wishes.length * rowH;
    const key = s.wishes.map((w) => w.id).join(',');
    if (key !== this.hudKey) {
      this.clearHudTexts();
      this.hudKey = key;
      const mk = (tx: number, ty: number, str: string, size: number, color: string): Phaser.GameObjects.Text =>
        scene.add.text(tx, ty, str, { fontFamily: 'Georgia, serif', fontSize: `${size}px`, color })
          .setDepth(41).setScrollFactor(0);
      this.hudTexts.push(mk(x + 12, y + 6, 'WISHLIST', 13, '#5a3418'));
      s.wishes.forEach((w, i) => {
        this.hudTexts.push(mk(x + 10, y + 26 + i * rowH, w.emoji, 18, '#000000'));
        this.hudTexts.push(mk(x + 38, y + 26 + i * rowH, w.name, 12, '#3a2412'));
      });
    }
    // Parchment card.
    g.fillStyle(0x000000, 0.3);
    g.fillRoundedRect(x + 3, y + 4, 184, h, 6);
    g.fillStyle(this.pcol(JOV.paperDark), 1);
    g.fillRoundedRect(x, y, 184, h, 6);
    g.fillStyle(this.pcol(JOV.paper), 1);
    g.fillRoundedRect(x + 3, y + 3, 178, h - 6, 5);
    g.fillStyle(this.pcol(JOV.red), 1);
    g.fillRect(x + 3, y + 22, 178, 2);
    s.wishes.forEach((w, i) => {
      const ry = y + 26 + i * rowH;
      const k = 1 - Phaser.Math.Clamp(w.left / this.wishSeconds('player'), 0, 1);
      const hurt = this.now - s.lastHitAt < 400;
      g.fillStyle(this.pcol(JOV.paperDark), 0.8);
      g.fillRoundedRect(x + 38, ry + 16, 136, 7, 3);
      g.fillStyle(this.codeCol('player')(hurt ? JOV.red : JOV.green), 1);
      g.fillRoundedRect(x + 38, ry + 16, Math.max(4, 136 * k), 7, 3);
      // A ribbon tick where the wish comes true.
      g.fillStyle(this.pcol(JOV.gold), 1);
      g.fillTriangle(x + 174, ry + 13, x + 178, ry + 19.5, x + 174, ry + 26);
      // The little gift colours this element will bring.
      boonsFor(w.id).forEach((b, j) => {
        g.fillStyle(BOON_COLOR[b], 1);
        g.fillRect(x + 140 + j * 11, ry + 3, 8, 8);
        g.fillStyle(0xffffff, 0.9);
        g.fillRect(x + 143.4 + j * 11, ry + 3, 1.2, 8);
      });
    });
  }

  // ── The wishlist scroll (the player's menu) ─────────────────────────────────

  private openMenu(): void {
    if (this.menu) return;
    const scene = this.api.scene;
    const gfx = scene.add.graphics().setDepth(45);
    const roster = wishRoster();
    const title = scene.add.text(0, 0, 'Wishlist', { fontFamily: 'Georgia, serif', fontSize: '22px', color: '#5a3418', fontStyle: 'bold' })
      .setOrigin(0.5, 0).setDepth(46).setVisible(false);
    const hover = scene.add.text(0, 0, '', { fontFamily: 'Georgia, serif', fontSize: '13px', color: '#3a2412' })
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
    const bottom = area.y + area.h - 22;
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
    m.hover.setPosition(cx, area.y + area.h + 4).setVisible(ready)
      .setText(h ? `${h.name} — ${boonsFor(h.id).map((b) => BOON_NAME[b]).join(', ')}` : 'Pick an element to wish for');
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
    const now = this.now;
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      let ang = f.facingAngle;
      if (owner === 'npc') {
        const t = this.nearestTarget('npc', f.x, f.y) ?? this.api.player;
        if (t) ang = Math.atan2(t.y - f.y, t.x - f.x);
      }
      const spinning = now < s.pacifyUntil;
      if (av instanceof JovialityAvatar) { av.spin = spinning ? 1 : 0; av.hatRed = s.nextRed; av.hatTint = this.codeCol(owner); }
      if (!spinning) av.setFacing(ang);
      av.setMastered(false);
      const reading = owner === 'player' && !!this.menu;
      av.setHold(spinning ? 'ride' : reading ? 'draw' : null, ang);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  /** The player's keys. Click (one ornament each), right-click (aim at the enemy ⇄ yourself), E, R (opens the scroll), F, Q. */
  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isJov('player')) { this.closeMenu(); return; }
    const p = this.api.player;
    if (!this.alive(p)) { this.closeMenu(); return; }
    const s = this.sides.player;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const down = pointer.leftButtonDown();
    if (!down) this.clickLatched = false;
    const rdown = pointer.rightButtonDown();
    const rjust = rdown && !this.rmbLatched;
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
      if (down && !this.clickLatched) {
        this.clickLatched = true;
        p.castAbility(JOV_ID.ornament, ctx());
      }
    }

    if (just(eKey)) p.castAbility(JOV_ID.gift, ctx());
    if (!this.menu && just(rKey) && p.getCooldownRatio(JOV_ID.wishlist) >= 1 && s.wishes.length < this.wishMax('player')) this.openMenu();
    if (just(fKey) && this.now >= s.pacifyUntil) p.castAbility(JOV_ID.pacify, ctx());
    if (just(qKey)) p.castAbility(JOV_ID.tree, ctx());
  }

  getPlayerSpeedMult(): number { return this.hasteOf(this.api.player); }
  getNpcSpeedMult(): number { return this.hasteOf(this.api.npc); }

  /** A gift on the floor for the player: they walk to it, whatever the keys say. */
  private lureFor(f: Fighter): Gift | null {
    const now = this.now;
    for (const o of BOTH) {
      for (const g of this.side(o).gifts) if (g.recipient === f && now < g.lureUntil && now < g.until) return g;
    }
    return null;
  }

  playerVelocity(speed: number): { vx: number; vy: number } | null {
    const p = this.api.player;
    const g = this.lureFor(p);
    if (!g) return null;
    const d = Math.hypot(g.x - p.x, g.y - p.y);
    if (d < 2) return { vx: 0, vy: 0 };
    const sp = Math.min(speed, d * 12);
    return { vx: ((g.x - p.x) / d) * sp, vy: ((g.y - p.y) / d) * sp };
  }

  isPlayerControlLost(): boolean { return !!this.lureFor(this.api.player); }

  npcObjective(): { x: number; y: number } | null {
    const n = this.api.npc;
    if (!this.simulates('npc') || !this.alive(n)) return null;
    const g = this.lureFor(n);
    return g ? { x: g.x, y: g.y } : null;
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === JOV_ID.pacify && time < s.pacifyUntil) return (s.pacifyUntil - time) / this.pacifyMs('player');
    if (abilityId === JOV_ID.tree && s.tree && time < s.tree.until) return (s.tree.until - time) / TREE_MS;
    if (abilityId === JOV_ID.wishlist && s.wishes.length >= this.wishMax('player')) return 0;
    return null;
  }

  /** Gifts on the floor, the tree and its presents are all made things. */
  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let killed = 0;
    for (const owner of BOTH) {
      if (owner === exceptOwner) continue;
      const s = this.side(owner);
      const keep = <T extends Pt>(list: T[]): T[] => list.filter((o) => {
        if (Math.hypot(o.x - x, o.y - y) > radius) return true;
        killed++;
        report?.(o.x, o.y);
        return false;
      });
      s.gifts = keep(s.gifts);
      s.presents = keep(s.presents);
      if (s.tree && Math.hypot(s.tree.x - x, s.tree.y - y) <= radius) {
        report?.(s.tree.x, s.tree.y);
        s.tree = null;
        killed++;
      }
    }
    return killed;
  }

  /** Online pseudo-casts: `jvl-*` (cast ids are `jov-*`). */
  replayNet(id: string): boolean {
    if (!id.startsWith('jvl-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const kindAt = (i: number): BoonKind => (BOON_KINDS.includes(parts[i] as BoonKind) ? parts[i] as BoonKind : 'might');
    switch (parts[0]) {
      case 'jvl-got': {
        // They reached one of our gifts on their machine.
        const x = this.mirrorX(n(1));
        const y = n(2);
        const s = this.sides.player;
        let best = -1;
        let bestD = 80;
        s.gifts.forEach((g, i) => { const d = Math.hypot(g.x - x, g.y - y); if (d < bestD) { bestD = d; best = i; } });
        if (best >= 0) {
          const [g] = s.gifts.splice(best, 1);
          this.grant(this.api.npc, g.kind, 'player');
        }
        break;
      }
      case 'jvl-next':
        this.sides.npc.nextRed = parts[1] === 'r';
        break;
      case 'jvl-aim':
        this.sides.npc.selfAim = parts[1] === 's';
        break;
      case 'jvl-heal':
        // Their green ornament hit us.
        this.api.player.heal(Math.max(0, Math.min(50, n(1))));
        break;
      case 'jvl-toss':
        this.toss('npc', kindAt(1));
        break;
      case 'jvl-wish':
        this.deliverWish('npc', parts[1] ?? '');
        break;
      case 'jvl-claim': {
        const x = this.mirrorX(n(1));
        const y = n(2);
        const s = this.sides.npc;
        let best = -1;
        let bestD = 80;
        s.presents.forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d < bestD) { bestD = d; best = i; } });
        if (best >= 0) s.presents.splice(best, 1);
        this.grant(this.api.npc, kindAt(3), null);
        break;
      }
      default:
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Ornament colour: red at the enemy; green into ourselves when hurt — never green at the enemy
  //     (right-click flips the aim to match the colour showing on the hat).
  //   Gift → Ornament: a lured enemy walks a known line to the gift — lead the throw onto it.
  //   Gift → position: a far-off enemy is fetched into ornament range by a gift dropped near us.
  //   Pacify → tree: every hit turned away is a gift thrown, i.e. one more present under the tree.
  //   Tree → presents: walk the presents up before they go.
  //   Prankster focus: gifts go straight to their feet, where they go off.
  //   Wishlist: write it down while nobody is hitting us (damage pushes it back).

  /** Where to throw at a lured target: where they will be when the ornament gets there. */
  npcJovLureShot(target: Fighter): Pt | null {
    const g = this.lureFor(target);
    const n = this.api.npc;
    if (!g || !this.alive(n)) return null;
    const dist = Math.hypot(target.x - n.x, target.y - n.y);
    if (dist > ORN_RANGE) return null;
    const lead = dist / ORN_SPEED;
    const d = Math.hypot(g.x - target.x, g.y - target.y);
    const step = Math.min(d, target.speed * lead);
    return {
      x: target.x + (d > 0 ? ((g.x - target.x) / d) * step : 0),
      y: target.y + (d > 0 ? ((g.y - target.y) / d) * step : 0),
    };
  }

  /**
   * What the next ornament should do: 'enemy' (red, in range), 'self' (green, and we are missing
   * health worth it), or null (hold it — a green is never thrown at the enemy).
   */
  npcJovOrnamentPlan(dist: number): 'enemy' | 'self' | null {
    const s = this.sides.npc;
    const n = this.api.npc;
    if (s.nextRed) return dist < ORN_RANGE ? 'enemy' : null;
    return n.hp <= n.maxHp - ORN_HEAL ? 'self' : null;
  }

  /** A gift close to us when the target is far, to walk them into range. */
  npcJovGiftSpot(target: Fighter): Pt | null {
    const n = this.api.npc;
    const d = Math.hypot(target.x - n.x, target.y - n.y);
    if (this.sides.npc.gifts.length) return null;
    // Prankster: the gift is the weapon, so it lands at their feet whatever the distance.
    if (this.focus('npc', 'prankster') && d < GIFT_RANGE) return { x: target.x, y: target.y };
    if (d < 300) return null;
    const ang = Math.atan2(target.y - n.y, target.x - n.x);
    return { x: n.x + Math.cos(ang) * 110, y: n.y + Math.sin(ang) * 110 };
  }

  /** Enough gifts given that the tree is worth it. */
  npcJovTreeWorth(): boolean {
    return this.sides.npc.given.length >= 3 && !this.sides.npc.tree;
  }

  /** The nearest unopened present of our own, to walk to. */
  npcJovPresentToFetch(): Pt | null {
    const n = this.api.npc;
    let best: Present | null = null;
    let bestD = Infinity;
    for (const p of this.sides.npc.presents) {
      if (this.now < p.born + PRESENT_DROP_MS) continue;
      const d = Math.hypot(p.x - n.x, p.y - n.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  /** Pacify is worth it when hits are coming: we were just hit, or they are on top of us. */
  npcJovPacifyWorth(target: Fighter): boolean {
    const s = this.sides.npc;
    return this.now - s.lastHitAt < 300 || Math.hypot(target.x - this.api.npc.x, target.y - this.api.npc.y) < 130;
  }

  /** Quiet for a while: a good moment to write a wish down. */
  npcJovWishWorth(): boolean {
    const s = this.sides.npc;
    return s.wishes.length < this.wishMax('npc') && this.now - s.lastHitAt > 2000;
  }

  private botWishPick(): string {
    const roster = wishRoster();
    // Something with Might or Ward in it, if possible.
    const strong = roster.filter((d) => boonsFor(d.id).some((b) => b === 'might' || b === 'ward'));
    const pool = strong.length ? strong : roster;
    const taken = new Set(this.sides.npc.wishes.map((w) => w.id));
    const free = pool.filter((d) => !taken.has(d.id));
    return (free.length ? free : pool)[Math.floor(Math.random() * (free.length || pool.length))].id;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const s = this.sides.npc;

    const present = this.npcJovPresentToFetch();
    if (present) b.moveToward(present.x, present.y, 6);

    if (!b.skipSpecials) {
      if (this.npcJovPacifyWorth(t) && this.now >= s.pacifyUntil) { const c = cast(JOV_ID.pacify); if (c) return c; }
      if (this.npcJovTreeWorth()) {
        const n = this.api.npc;
        const c = cast(JOV_ID.tree, n.x + (t.x - n.x) * 0.2, n.y + (t.y - n.y) * 0.2);
        if (c) return c;
      }
      if (this.npcJovWishWorth() && b.self.getCooldownRatio(JOV_ID.wishlist) >= 1) {
        s.pendingWish = this.botWishPick();
        const c = cast(JOV_ID.wishlist);
        s.pendingWish = null;
        if (c) return c;
      }
      const spot = this.npcJovGiftSpot(t);
      if (spot) { const c = cast(JOV_ID.gift, spot.x, spot.y); if (c) return c; }
    }
    // Ornaments: flip the aim (right-click) to match the colour on the hat, then throw.
    if (this.now - s.lastThrowAt < BOT_THROW_MS) return null;
    const plan = this.npcJovOrnamentPlan(b.dist);
    if (!plan) {
      // A green and nothing to heal: toss it away from them rather than wait forever.
      if (!s.nextRed && this.now - s.lastThrowAt > 1200) {
        if (s.selfAim) this.toggleAim('npc');
        const n = b.self;
        return cast(JOV_ID.ornament, n.x - (b.aimX - n.x), n.y - (b.aimY - n.y));
      }
      return null;
    }
    if ((plan === 'self') !== s.selfAim) this.toggleAim('npc');
    if (plan === 'self') return cast(JOV_ID.ornament, b.self.x, b.self.y);
    const lureShot = this.npcJovLureShot(t);
    if (lureShot) return cast(JOV_ID.ornament, lureShot.x, lureShot.y);
    return cast(JOV_ID.ornament, b.aimX, b.aimY);
    return null;
  }
}
