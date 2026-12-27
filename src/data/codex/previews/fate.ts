import Phaser from 'phaser';
import { PreviewScript, PreviewCtx } from '../../../ui/AbilityPreview';
import { BaseAvatar } from '../../../elements/kits/ElementVisuals';
import {
  FATE, FateAvatar, FateFx, HOUSE_TONES, fateCardLayered, fateChip, fatePlayingCard, suitInk,
} from '../../../elements/kits/FateVisuals';
import {
  ALL_IN_PER_CARD, ALL_IN_PER_USE, BASE_HAND_SIZE, CARD_RANKS, CARD_SUITS, CARD_USES, DRAW_INTERVAL_MS,
  CLOVER_PASS_DMG, FateCardType, HOLD_MULT_PER_S, HOLD_SHRINK_PER_S, LEAF_ORBIT_R, LOAD_STEP_MS, SHUFFLE_DIST,
} from '../../../elements/kits/FateKit';
import { FATE_DECKS, TarotId } from '../../../elements/kits/FateCards';
import {
  CLOVER_COLORS, CloverKind, WEAVE, WeaverAvatar, WeaverFx, drawClover, drawCloverLeaf, drawCutter, drawFateBar, drawLuckButton,
  drawTarotCard, drawWeaverShot,
} from '../../../elements/kits/WeaverVisuals';

/**
 * Fate's showcases.
 *
 * The thing that must be in frame in every single loop is **the hand**. Fate's click does not
 * have an effect of its own — it has whichever card is highlighted — so a preview that shows a
 * laser without showing the card it came off documents a laser element. Every script here draws
 * the fan along the bottom, highlights a card, and then throws that card.
 *
 * Fate puts no sprite in the world: cards, chips, the roulette wheel and every card effect are
 * Graphics repainted per frame out of `FateVisuals`, so `ctx.fly` is useless throughout.
 *
 * Containment: `ctx.at` and `ctx.onFrame` run outside the harness's capture window, so anything
 * built inside one goes through `ctx.adopt`. `FateFx` carries a sticky sink.
 */

// ── The kit's constants, mirrored ─────────────────────────────────────

const ALL_IN_ORBIT_MS = 3000;
const ALL_IN_ORBIT_R = 100;
const ALL_IN_RADIUS = 50;

/** The seventeen cards, exactly as `FATE_CARD_DEFS` lists them. */
interface CardDef { type: string; name: string; emoji: string; color: number; blurb: string; dmg: number }
const CARDS: CardDef[] = [
  { type: 'laser', name: 'Laser', emoji: '🔴', color: 0xff3333, blurb: '15 dmg hitscan laser', dmg: 15 },
  { type: 'burst', name: 'Burst', emoji: '💥', color: 0xff8800, blurb: '5× 7 dmg cone blast', dmg: 7 },
  { type: 'barrier', name: 'Barrier', emoji: '🛡️', color: 0x4488ff, blurb: '18× 5 dmg ring + 1 shield', dmg: 5 },
  { type: 'explosion', name: 'Explosion', emoji: '💣', color: 0xcc2222, blurb: '20 dmg AoE bomb', dmg: 20 },
  { type: 'infect', name: 'Infect', emoji: '☠️', color: 0x55cc55, blurb: '3× 6 dmg + poison', dmg: 6 },
  { type: 'coin', name: 'Coin', emoji: '🪙', color: 0xffcc00, blurb: 'Reflects bullets ×2 dmg', dmg: 0 },
  { type: 'heal', name: 'Heal', emoji: '💚', color: 0x44dd88, blurb: '12 orbs, 10 HP each', dmg: 10 },
  { type: 'buff', name: 'Buff', emoji: '💪', color: 0xdd88ff, blurb: '+20% spd/dmg/DR (8s)', dmg: 0 },
  { type: 'lightning', name: 'Lightning', emoji: '⚡', color: 0xffee44, blurb: '20 dmg + 2s stun', dmg: 20 },
  { type: 'boomerang', name: 'Boomerang', emoji: '🪃', color: 0xb87333, blurb: 'Orbits you 3s, 15 dmg', dmg: 15 },
  { type: 'slash', name: 'Slash', emoji: '⚔️', color: 0x8b0000, blurb: 'Close red slash, 15 dmg', dmg: 15 },
  { type: 'phase', name: 'Phase', emoji: '💨', color: 0x00c2c7, blurb: 'Dash at cursor, 10 dmg', dmg: 10 },
  { type: 'striker', name: 'Striker', emoji: '⚫', color: 0x333344, blurb: 'Very slow shot, 35 dmg', dmg: 35 },
  { type: 'pulse', name: 'Pulse', emoji: '🌀', color: 0x00a3ff, blurb: '10 dmg AoE + knockback', dmg: 10 },
  { type: 'chill', name: 'Chill', emoji: '❄️', color: 0xa8e6ff, blurb: '5 dmg + big 50% slow', dmg: 5 },
  { type: 'chain', name: 'Chain', emoji: '🔗', color: 0x7b2ff7, blurb: '10 dmg chaining lightning', dmg: 10 },
  { type: 'emperor', name: 'Emperor', emoji: '👑', color: 0xffffff, blurb: '12× 3 dmg volley (rare)', dmg: 3 },
];

interface Mark { x: number; y: number }

function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

// ── Shared staging ────────────────────────────────────────────────────

interface Stage { fx: FateFx; av: BaseAvatar; at: Mark }

function stageIt(ctx: PreviewCtx): Stage {
  const fx = ctx.capture(() => new FateFx(ctx.scene, ctx.tint).setSink(ctx.sink));
  const av = ctx.useAvatar(() => new FateAvatar(ctx.scene, ctx.tint, HOUSE_TONES));
  av.setFacing(ctx.aim);
  return { fx, av, at: { x: ctx.cx, y: ctx.cy } };
}

function drivenCaster(ctx: PreviewCtx, at: Mark): Stage {
  const fx = ctx.capture(() => new FateFx(ctx.scene, ctx.tint).setSink(ctx.sink));
  if (ctx.scene.textures.exists('elem-fate')) {
    const body = ctx.adopt(ctx.scene.add.image(at.x, at.y, 'elem-fate').setDepth(5));
    ctx.onFrame(() => body.setPosition(at.x, at.y));
  }
  const av = ctx.useAvatar(() => new FateAvatar(ctx.scene, ctx.tint, HOUSE_TONES));
  av.setFacing(ctx.aim);
  ctx.onFrame((dt) => av.update(dt, at.x, at.y, 1));
  return { fx, av, at };
}

function tick(ctx: PreviewCtx, x: number, y: number, text: string, color: number): void {
  const t = ctx.adopt(ctx.scene.add.text(x, y, text, {
    fontSize: '11px', fontFamily: '"Trebuchet MS", "Segoe UI", Tahoma, sans-serif',
    color: hex(color), stroke: '#04150f', strokeThickness: 3,
  }).setOrigin(0.5).setDepth(22));
  const y0 = y;
  let age = 0;
  ctx.onFrame((dt) => {
    age += dt;
    t.setY(y0 - (age / 760) * 20);
    t.setAlpha(Phaser.Math.Clamp(1 - age / 760, 0, 1));
  });
}

function label(ctx: PreviewCtx, x: number, y: number, text: string, color: number): void {
  ctx.adopt(ctx.scene.add.text(x, y, text, {
    fontSize: '9px', fontFamily: '"Trebuchet MS", "Segoe UI", Tahoma, sans-serif',
    color: hex(color), align: 'center',
  }).setOrigin(0.5).setDepth(21));
}

function dummy(ctx: PreviewCtx, at: Mark): void {
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(5));
  ctx.onFrame(() => {
    g.clear();
    g.fillStyle(0x2b2f3d, 1);
    g.fillCircle(at.x, at.y, 17);
    g.fillStyle(0x3c4254, 1);
    g.fillCircle(at.x, at.y, 13);
    g.fillStyle(0x8e97ad, 0.9);
    g.fillCircle(at.x - 5, at.y - 4, 3.2);
    g.fillCircle(at.x + 5, at.y - 4, 3.2);
    g.fillStyle(0x11131b, 1);
    g.fillCircle(at.x - 5.6, at.y - 4, 1.6);
    g.fillCircle(at.x + 4.4, at.y - 4, 1.6);
  });
}

/**
 * The fan of cards along the bottom of the screen, exactly as the arena draws it — face, emoji,
 * blurb, the gold rim of a wager, the purple of a glyph, and the
 * highlight on whichever one the click will throw.
 */
interface HandCard {
  def: CardDef; enchanted: boolean;
  uses: number; wear: number; seed: number;
}

/** The fan's cards are the arena HUD's own playing cards, shrunk to fit the stage. */
const PREVIEW_CARD_SCALE = 0.62;

function hand(
  ctx: PreviewCtx,
  read: () => { cards: HandCard[]; selected: number; hovered?: number; wagered?: Set<number> },
): void {
  const papers: Phaser.GameObjects.Graphics[] = [];
  const texts: Phaser.GameObjects.Text[] = [];
  const ranks: Phaser.GameObjects.Text[] = [];
  const y = ctx.h - 28;
  for (let i = 0; i < BASE_HAND_SIZE; i++) {
    papers.push(ctx.adopt(ctx.scene.add.graphics().setDepth(18).setScale(PREVIEW_CARD_SCALE)));
    texts.push(ctx.adopt(ctx.scene.add.text(0, 0, '', {
      fontSize: '9px', fontFamily: '"Trebuchet MS", "Segoe UI", Tahoma, sans-serif',
      color: '#ffffff', align: 'center',
    }).setOrigin(0.5).setDepth(19)));
    ranks.push(ctx.adopt(ctx.scene.add.text(0, 0, '', {
      fontSize: '7px', fontFamily: 'Georgia, serif', fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(19)));
  }
  const cw = 46, ch = 64;
  ctx.onFrame((_dt, elapsed) => {
    const t = elapsed / 1000;
    const st = read();
    for (let i = 0; i < BASE_HAND_SIZE; i++) {
      papers[i].clear().setVisible(false);
      texts[i].setVisible(false);
      ranks[i].setVisible(false);
    }
    const n = st.cards.length;
    const step = Math.min(32, (ctx.w - 24) / Math.max(1, n));
    for (let i = 0; i < n; i++) {
      const c = st.cards[i];
      const x = ctx.w / 2 + (i - (n - 1) / 2) * step;
      const sel = i === st.selected;
      const bet = !!st.wagered?.has(i);
      const cy = y - (bet ? 10 : sel ? 6 : 0);
      const suit = CARD_SUITS[c.def.type as FateCardType];
      const pulse = 0.5 + 0.5 * Math.sin(t * 6 + i);
      const border = bet ? FATE.gold : c.enchanted ? FATE.enchant : FATE.ash;
      const p = papers[i].setVisible(true).setPosition(x, cy);
      const dmg = fatePlayingCard(p, {
        w: cw, h: ch, suit, face: c.def.color, border,
        borderWidth: (bet || c.enchanted) ? 2 + pulse : 1.4,
        wear: c.wear, seed: c.seed, selected: sel, uses: c.uses,
      });
      if (st.hovered === i) {
        p.lineStyle(1.5, ctx.tint(FATE.mint), 0.9);
        p.strokeRect(-cw / 2 - 5, -ch / 2 - 5, cw + 10, ch + 10);
      }
      texts[i].setVisible(true).setPosition(x, cy)
        .setText(c.def.emoji);
      if (!dmg.topLeftGone) {
        ranks[i].setVisible(true)
          .setPosition(x + (-cw / 2 + 7) * PREVIEW_CARD_SCALE, cy + (-ch / 2 + 9) * PREVIEW_CARD_SCALE)
          .setText(CARD_RANKS[c.def.type as FateCardType])
          .setColor(suitInk(suit) === FATE.blood ? '#cc2233' : '#14141c');
      }
    }
  });
}

function randomCard(pool: CardDef[] = CARDS): HandCard {
  return fresh(pool[Math.floor(Math.random() * pool.length)]);
}

function fresh(def: CardDef): HandCard {
  return {
    def, enchanted: false,
    uses: CARD_USES, wear: 0, seed: Math.floor(Math.random() * 0x7fffffff),
  };
}

/** Spends one of a card's uses, tearing it; on its last one it is shredded out of the hand. */
function wearCard(ctx: PreviewCtx, s: Stage, cards: HandCard[], i: number): boolean {
  const c = cards[i];
  c.uses -= 1;
  c.wear += 1;
  if (c.uses > 0) return false;
  cards.splice(i, 1);
  s.fx.cards(ctx.cx, ctx.cy - 8, 7, { size: 5, speed: 90, life: 700, fall: 30, face: c.def.color });
  tick(ctx, ctx.cx, ctx.cy - 52, `💔 ${c.def.name.toUpperCase()} SHREDDED`, 0xff9a7a);
  return true;
}

/** The one card effect every loop reuses — the throw, drawn as the card's own colour. */
function throwCard(ctx: PreviewCtx, s: Stage, from: Mark, foe: Mark, c: HandCard): void {
  const mult = c.enchanted ? 2 : 1;
  const dmg = c.def.dmg * mult;
  s.av.play('punch', Math.atan2(foe.y - from.y, foe.x - from.x));
  s.fx.flick(from.x, from.y, Math.atan2(foe.y - from.y, foe.x - from.x), c.def.color, 1, 8, HOUSE_TONES);
  ctx.at(160, () => {
    s.fx.ring(foe.x, foe.y, 6, 40, c.def.color, 380, 4, 6);
    s.fx.cards(foe.x, foe.y, 5, { face: c.def.color, tones: HOUSE_TONES, depth: 9 });
    tick(ctx, foe.x, foe.y - 16, dmg > 0 ? `${dmg}` : c.def.blurb,
      c.enchanted ? FATE.enchant : c.def.color);
    tick(ctx, foe.x, foe.y - 34, `${c.def.emoji} ${c.def.name}${mult > 1 ? ` ×${mult}` : ''}`,
      c.def.color);
  });
}

// ── Click — Card Throw ────────────────────────────────────────────────

function throwLoop(ctx: PreviewCtx, opts: { deck: boolean }): void {
  const s = stageIt(ctx);
  const foe: Mark = { x: ctx.w * 0.76, y: ctx.h * 0.34 };
  dummy(ctx, foe);

  const deck = FATE_DECKS[0];
  const pool = opts.deck ? CARDS.filter((c) => c.type in deck.cards!) : CARDS;
  const cards: HandCard[] = Array.from({ length: BASE_HAND_SIZE }, () => randomCard(pool));
  let selected = 0;
  hand(ctx, () => ({ cards, selected }));

  // One card thrown until it tears apart, then another — each throw rips it a little further.
  for (let i = 0; i < 4; i++) {
    ctx.at(500 + i * 1300, () => {
      selected = 0;
      const c = cards[selected];
      throwCard(ctx, s, { x: ctx.cx, y: ctx.cy }, foe, c);
      // Its last use shreds it, and the empty slot refills on the deck's own five-second clock.
      wearCard(ctx, s, cards, selected);
    });
  }
  ctx.at(5600, () => {
    cards.push(randomCard(pool));
    s.fx.fan(ctx.cx, ctx.cy - 10, 34, 420, 6, HOUSE_TONES);
    tick(ctx, ctx.cx, ctx.cy - 40, `🂠 DEALT · every ${DRAW_INTERVAL_MS / 1000}s`, FATE.mint);
  });

  label(ctx, ctx.w * 0.5, 12,
    opts.deck ? `${deck.name}: ${pool.map((c) => c.name).join(' · ')}`
      : `17 card types · one draw every ${DRAW_INTERVAL_MS / 1000}s · 0.35s between throws`,
    FATE.mint);
}

export const cardThrow: PreviewScript = {
  duration: 6600,
  scale: 0.9,
  caption: 'Click — whatever the highlighted card is. The key has no effect of its own',
  run(ctx) { throwLoop(ctx, { deck: false }); },
};

export const cardThrowUpgraded: PreviewScript = {
  duration: 6600,
  scale: 0.9,
  caption: 'Stacked Decks: choose a deck at the start, and every card you draw comes out of it',
  run(ctx) { throwLoop(ctx, { deck: true }); },
};

// ── E — Side Shuffle ──────────────────────────────────────────────────

function shuffleLoop(ctx: PreviewCtx, opts: { cutter: boolean }): void {
  const home: Mark = { x: ctx.w * 0.36, y: ctx.h * 0.36 };
  const s = drivenCaster(ctx, home);
  const foe: Mark = { x: ctx.w * 0.82, y: ctx.h * 0.36 };
  dummy(ctx, foe);
  const pool = CARDS;
  const cards: HandCard[] = [randomCard(pool)];
  hand(ctx, () => ({ cards, selected: 0 }));
  interface Decoy { x: number; y: number; a: number; born: number; dead: boolean }
  interface Shot { x: number; y: number; vx: number; vy: number; dead: boolean }
  const decoys: Decoy[] = [];
  const shots: Shot[] = [];
  const cutters: { x: number; y: number; born: number }[] = [];
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
  const air = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
  let dashUntil = -1, dashVy = 0;
  ctx.onFrame((dt, elapsed) => {
    const step = dt / 1000;
    if (elapsed < dashUntil) home.y += dashVy * step;
    g.clear(); air.clear();
    for (const d of decoys) {
      if (d.dead) continue;
      if (opts.cutter && elapsed - d.born > 1700) { d.dead = true; cutters.push({ x: d.x, y: d.y, born: elapsed }); continue; }
      const drop = Phaser.Math.Clamp((elapsed - d.born) / 140, 0, 1);
      fateCardLayered(g, ctx.tint, HOUSE_TONES, d.x, d.y - (1 - drop) * 14, d.a, 13, 18, 1, 0.9 * drop, { faceDown: true });
      g.lineStyle(1.2, ctx.tint(FATE.mint), 0.35);
      g.strokeCircle(d.x, d.y, 18);
    }
    for (let i = cutters.length - 1; i >= 0; i--) {
      const c = cutters[i];
      const a = Math.atan2(foe.y - c.y, foe.x - c.x), age = elapsed - c.born;
      if (age > 320) { c.x += Math.cos(a) * 420 * step; c.y += Math.sin(a) * 420 * step; }
      drawCutter(air, ctx.tint, c.x, c.y, a, elapsed / 60, Math.min(1, age / 320));
      if (Phaser.Math.Distance.Between(c.x, c.y, foe.x, foe.y) > 20) continue;
      cutters.splice(i, 1);
      s.fx.cards(foe.x, foe.y, 3, { face: 0xd01528, tones: HOUSE_TONES, depth: 9 });
      tick(ctx, foe.x + (Math.random() - 0.5) * 24, foe.y - 16, '6', 0xff5566);
    }
    for (const b of shots) {
      if (b.dead) continue;
      b.x += b.vx * step; b.y += b.vy * step;
      const hitDecoy = decoys.find((d) => !d.dead && Phaser.Math.Distance.Between(b.x, b.y, d.x, d.y) <= 18);
      if (hitDecoy) {
        b.dead = true; hitDecoy.dead = true;
        s.fx.flash(hitDecoy.x, hitDecoy.y, 18, 8, FATE.mint);
        s.fx.sparkle(home.x, home.y - 10, 6, 22, 9, FATE.mint);
        if (cards.length < BASE_HAND_SIZE) cards.push(randomCard(pool));
        tick(ctx, hitDecoy.x, hitDecoy.y - 18, '🂠 DODGED · +1 CARD', FATE.mint);
        continue;
      }
      if (b.x < home.x - 60) { b.dead = true; continue; }
      air.fillStyle(ctx.tint(0xff5566), 0.95);
      air.fillCircle(b.x, b.y, 5);
    }
  });

  const shuffle = (at: number) => ctx.at(at, () => {
    // Aiming right at the foe, so "right of the aim" is straight down the screen.
    dashUntil = at + 190; dashVy = SHUFFLE_DIST * 0.55 / 0.19;
    s.av.play('dash', Math.PI / 2);
    s.fx.ring(home.x, home.y, 10, 34, FATE.mint, 260, 3, 5);
    for (let i = 0; i < 5; i++) {
      ctx.at(i * 38, () => decoys.push({ x: home.x, y: home.y, a: Math.PI / 2 + (Math.random() - 0.5) * 0.9, born: at + i * 38, dead: false }));
    }
  });
  const fire = (at: number, aimY: () => number) => ctx.at(at, () => {
    const a = Math.atan2(aimY() - foe.y, home.x - foe.x);
    shots.push({ x: foe.x, y: foe.y, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, dead: false });
  });
  // The foe shoots where you were standing; you shuffle out and the decoys eat it.
  fire(600, () => home.y);
  shuffle(1050);
  fire(3000, () => home.y);
  ctx.at(3300, () => { home.y = ctx.h * 0.36; if (!opts.cutter) decoys.length = 0; });
  shuffle(3450);

  label(ctx, ctx.w * 0.5, ctx.h - 52,
    opts.cutter ? 'decoys nobody shot turn red and fly at the enemy' : 'a sidestep right of your aim, five decoy cards left behind · a decoy that is shot draws you a card',
    FATE.teal);
}

export const sideShuffle: PreviewScript = {
  duration: 6000,
  scale: 0.9,
  bodyTexture: '',
  caption: 'E — sidestep, and leave decoy cards where you stood. Every one that gets shot is a free draw',
  run(ctx) { shuffleLoop(ctx, { cutter: false }); },
};

export const sideShuffleUpgraded: PreviewScript = {
  duration: 6000,
  scale: 0.9,
  bodyTexture: '',
  caption: 'Card Cutter: decoys that expire turn red and fly at the enemy',
  run(ctx) { shuffleLoop(ctx, { cutter: true }); },
};

// ── R — Dice of Doom ──────────────────────────────────────────────────

/** A die floating above the caster, rolling first and then holding its face. */
function heldDie(ctx: PreviewCtx, read: () => { face: number; rolledAt: number; at: Mark } | null): void {
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(11));
  ctx.onFrame((_dt, elapsed) => {
    g.clear();
    const d = read();
    if (!d) return;
    const t = elapsed / 1000;
    const rollT = Phaser.Math.Clamp((elapsed - d.rolledAt) / 520, 0, 1);
    const rolling = rollT < 1;
    const y = d.at.y - 50 + Math.sin(t * 4) * 2 - (rolling ? Math.sin(rollT * Math.PI) * 14 : 0);
    if (!rolling) {
      g.fillStyle(ctx.tint(FATE.gold), 0.18);
      g.fillCircle(d.at.x, y, 18);
    }
    FateFx.drawDie(g, ctx.tint, d.at.x, y, 17, rolling ? 1 + Math.floor((t * 22) % 6) : d.face,
      rolling ? rollT * 9 : 0, { tumble: rolling ? (rollT * 4) % 1 : 0, rim: rolling ? undefined : FATE.gold, shadow: false });
  });
}

function diceLoop(ctx: PreviewCtx, opts: { load: boolean }): void {
  const s = stageIt(ctx);
  const home: Mark = { x: ctx.cx, y: ctx.cy + 10 };
  const foe: Mark = { x: ctx.w * 0.8, y: ctx.h * 0.3 };
  dummy(ctx, foe);
  const barrier = CARDS.find((c) => c.type === 'barrier')!;
  const size = BASE_HAND_SIZE;
  const cards: HandCard[] = Array.from({ length: size }, () => randomCard());
  cards[1] = fresh(barrier);
  cards[0].uses = 1; cards[0].wear = 2;
  let selected = 1;
  hand(ctx, () => ({ cards, selected }));

  let die: { face: number; rolledAt: number; at: Mark } | null = null;
  heldDie(ctx, () => die);
  const roll = (at: number, face: number) => ctx.at(at, () => {
    die = { face, rolledAt: at, at: home };
    s.av.play('raise', -Math.PI / 2, 500);
  });

  // 1 — clicked: glyph the highlighted card.
  roll(300, 1);
  ctx.at(1300, () => {
    die = null;
    cards[1].enchanted = true;
    s.fx.chips(home.x, home.y - 50, 6, 26, 9, FATE.gold);
    s.fx.sparkle(home.x, home.y, 8, 30, 9, FATE.enchant);
    tick(ctx, home.x, home.y - 70, 'CLICK 1 · GLYPH: ×2', FATE.enchant);
  });
  // The glyphed Barrier.
  interface Bullet { a: number; r: number; speed: number }
  const bullets: Bullet[] = [];
  const bg = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
  ctx.onFrame((dt) => {
    bg.clear();
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.r += b.speed * dt / 1000;
      if (b.r > Math.max(ctx.w, ctx.h)) { bullets.splice(i, 1); continue; }
      bg.fillStyle(ctx.tint(barrier.color), 0.95);
      bg.fillCircle(home.x + Math.cos(b.a) * b.r, home.y + Math.sin(b.a) * b.r, 3.2);
    }
  });
  ctx.at(1900, () => {
    const count = 18;
    const speed = 260;
    for (let i = 0; i < count; i++) bullets.push({ a: (i / count) * Math.PI * 2, r: 14, speed });
    s.av.play('flex');
    s.fx.ring(home.x, home.y, 8, 44, barrier.color, 360, 4, 6);
    tick(ctx, home.x, home.y - 40, `🛡️ ${count} × 10 + 2 SHIELDS`, FATE.enchant);
    wearCard(ctx, s, cards, 1);
  });
  // 2 — clicked: repair the worn card.
  roll(2900, 2);
  ctx.at(3700, () => {
    die = null; selected = 0;
    cards[0].uses = CARD_USES; cards[0].wear = 0;
    s.fx.chips(home.x, home.y - 50, 6, 26, 9, FATE.gold);
    tick(ctx, home.x, home.y - 70, 'CLICK 2 · REPAIRED', FATE.gold);
  });
  // 6 — dragged: a very slow, very heavy die. Loaded, it is turned up there a face at a time.
  if (opts.load) {
    for (let f = 1; f <= 6; f++) ctx.at(4400 + (f - 1) * LOAD_STEP_MS * 0.3, () => {
      die = { face: f, rolledAt: -9999, at: home };
      if (f === 1 || f === 6) tick(ctx, home.x, home.y - 70, f === 1 ? 'HOLD R' : 'LET GO ON 6', FATE.gold);
    });
  } else roll(4400, 6);
  const shotG = ctx.adopt(ctx.scene.add.graphics().setDepth(10));
  let shot: { x: number; y: number; t0: number } | null = null;
  ctx.onFrame((_dt, elapsed) => {
    shotG.clear();
    if (!shot) return;
    const k = Phaser.Math.Clamp((elapsed - shot.t0) / 1600, 0, 1);
    const x = home.x + (foe.x - home.x) * k;
    const y = home.y - 50 + (foe.y - home.y + 50) * k;
    FateFx.drawDie(shotG, ctx.tint, x, y, 24, 6, elapsed / 300, { shadow: false });
    if (k >= 1) {
      shot = null;
      s.fx.payout(foe.x, foe.y, 56, { cards: 8, chips: 6, litter: false, depth: 9, face: FATE.gold, tones: HOUSE_TONES });
      tick(ctx, foe.x, foe.y - 16, '55', FATE.gold);
    }
  });
  ctx.at(5700, () => {
    die = null;
    shot = { x: home.x, y: home.y, t0: 5700 };
    s.av.play('punch', Math.atan2(foe.y - home.y, foe.x - home.x));
    tick(ctx, home.x, home.y - 70, 'DRAG 6 · 55 DAMAGE, VERY SLOW', FATE.gold);
  });

  label(ctx, ctx.w * 0.5, 12,
    opts.load ? `keep holding R: starts at 1, one higher every ${LOAD_STEP_MS / 1000}s, yours when you let go`
      : 'click it, drag it, or keep it held — six faces, three uses each', FATE.gold);
}

export const diceOfDoom: PreviewScript = {
  duration: 7600,
  scale: 0.9,
  caption: 'R — roll a die over your head: click it for a boost, drag it to throw it, or hold it for a passive',
  run(ctx) { diceLoop(ctx, { load: false }); },
};

export const diceOfDoomUpgraded: PreviewScript = {
  duration: 7600,
  scale: 0.9,
  caption: 'Loaded Dice: hold R to turn the die up a face at a time, and let go on the one you want',
  run(ctx) { diceLoop(ctx, { load: true }); },
};

// ── F — Clover Cleave ─────────────────────────────────────────────────

function cloverLoop(ctx: PreviewCtx, kinds: [CloverKind, boolean][]): void {
  const home: Mark = { x: ctx.w * 0.34, y: ctx.h * 0.42 };
  const s = drivenCaster(ctx, home);
  const foe: Mark = { x: ctx.w * 0.74, y: ctx.h * 0.42 };
  dummy(ctx, foe);
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
  const R = LEAF_ORBIT_R * 0.8, RUN = 2600, GAP = 3600;
  let hitAt = 0;
  ctx.onFrame((dt, elapsed) => {
    g.clear();
    const i = Math.floor(elapsed / GAP), t = elapsed - i * GAP;
    const cast = kinds[i];
    if (!cast) return;
    const [kind, pass] = cast;
    const tone = CLOVER_COLORS[kind];
    // Walk the leaves into them to hand it over, or stay back to keep it.
    const goal = pass && t < RUN ? foe.x - R - 26 : ctx.w * 0.34;
    home.x += Phaser.Math.Clamp(goal - home.x, -0.17 * dt, 0.17 * dt);
    if (t < RUN) {
      g.lineStyle(4, ctx.tint(tone.leaf), 0.9);
      g.beginPath(); g.arc(home.x, home.y, R + 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - t / RUN)); g.strokePath();
      for (let k = 0; k < 4; k++) {
        const a = elapsed / 240 + k * Math.PI / 2;
        const x = home.x + Math.cos(a) * R, y = home.y + Math.sin(a) * R;
        drawCloverLeaf(g, ctx.tint, x, y, a, 17, kind);
        if (elapsed - hitAt > 340 && Phaser.Math.Distance.Between(x, y, foe.x, foe.y) < 30) {
          hitAt = elapsed;
          tick(ctx, foe.x + (k - 1.5) * 8, foe.y - 16, '5', tone.leaf);
          s.fx.sparkle(x, y, 5, 18, 9, tone.lit);
        }
      }
    } else {
      const at = pass ? foe : home;
      drawClover(g, ctx.tint, at.x, at.y - 42, 11, Math.sin(elapsed / 400) * 0.25, kind);
    }
  });
  kinds.forEach(([kind, pass], i) => ctx.at(i * GAP + RUN, () => {
    const at = pass ? foe : home;
    s.fx.ring(at.x, at.y, 60, 12, CLOVER_COLORS[kind].leaf, 420, 5, 8);
    s.fx.sparkle(at.x, at.y, 14, 40, 10, CLOVER_COLORS[kind].lit);
    tick(ctx, at.x, at.y - 60, kind === 'bad' ? 'ALL STATS DOWN' : kind === 'good' ? 'ALL STATS UP' : 'JACKPOT', CLOVER_COLORS[kind].leaf);
  }));
  label(ctx, ctx.w * 0.5, 12, `5 seconds · deal ${CLOVER_PASS_DMG} damage to an enemy first and it happens to them`, FATE.mint);
}

export const cloverCleave: PreviewScript = {
  duration: 7200,
  scale: 0.9,
  bodyTexture: '',
  caption: 'F: four leaves and a timer. Keep a green one, or hit them enough to make a red one theirs',
  run(ctx) { cloverLoop(ctx, [['good', false], ['bad', true]]); },
};

export const cloverCleaveUpgraded: PreviewScript = {
  duration: 3600,
  scale: 0.9,
  bodyTexture: '',
  caption: 'Jackpot!: one clover in ten comes up gold',
  run(ctx) { cloverLoop(ctx, [['jackpot', false]]); },
};

// ── Q — All In! ───────────────────────────────────────────────────────

function allInLoop(ctx: PreviewCtx, opts: { hold: boolean }): void {
  const s = stageIt(ctx);
  const foe: Mark = { x: ctx.w * 0.72, y: ctx.h * 0.36 };
  dummy(ctx, foe);
  const cards: HandCard[] = Array.from({ length: BASE_HAND_SIZE }, () => randomCard());
  cards[2].uses = 1; cards[2].wear = 2;
  const picked = new Set<number>();
  hand(ctx, () => ({ cards, selected: -1, wagered: picked }));

  const cardWorth = (c: HandCard) => (ALL_IN_PER_CARD + ALL_IN_PER_USE * c.uses) * (c.enchanted ? 2 : 1);
  let wager = 0;
  const orbitMs = ALL_IN_ORBIT_MS;
  let spinFrom = -1;
  const wheel: Mark = { x: ctx.cx + ALL_IN_ORBIT_R * 0.5, y: ctx.cy };
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(10));

  ctx.onFrame((_dt, elapsed) => {
    const t = elapsed / 1000;
    g.clear();
    if (spinFrom < 0) return;
    const a = Math.sin((elapsed - spinFrom) / 700) * 1.1 - 0.4;
    wheel.x = ctx.cx + Math.cos(a) * ALL_IN_ORBIT_R * 0.55;
    wheel.y = ctx.cy + Math.sin(a) * ALL_IN_ORBIT_R * 0.55;
    const ready = Phaser.Math.Clamp((elapsed - spinFrom) / orbitMs, 0, 1);
    FateFx.drawWheel(g, ctx.tint, wheel.x, wheel.y, ALL_IN_RADIUS * 0.55 * (1 - held(elapsed) * HOLD_SHRINK_PER_S), t, ready, held(elapsed) > 0, 1);
  });

  const held = (elapsed: number) => (opts.hold && spinFrom >= 0 ? Phaser.Math.Clamp((elapsed - spinFrom) / 1000, 0, orbitMs / 1000) : 0);

  // Q opens the table, the cards are clicked onto it one by one, Q again bets them.
  ctx.at(300, () => { s.fx.ring(ctx.cx, ctx.cy, 70, 30, FATE.gold, 360, 3, 5); tick(ctx, ctx.cx, ctx.cy - 34, 'Q · PICK THE WAGER', FATE.gold); });
  [0, 1].forEach((i, k) => ctx.at(800 + k * 450, () => { picked.add(i); s.fx.sparkle(ctx.cx, ctx.cy - 10, 4, 16, 10, FATE.gold); }));
  const spinAt = 1900;
  ctx.at(spinAt, () => {
    const bet = [...picked].map((i) => cards[i]);
    wager = bet.reduce((n, c) => n + cardWorth(c), 0);
    for (const i of [...picked].sort((a, b) => b - a)) cards.splice(i, 1);
    picked.clear();
    spinFrom = spinAt;
    s.av.play('raise', -Math.PI / 2, 900);
    s.fx.ante(ctx.cx, ctx.cy, 52, Math.min(1200, orbitMs), () => ({ x: ctx.cx, y: ctx.cy }), 5, HOUSE_TONES);
    s.fx.ring(ctx.cx, ctx.cy, 10, 96, FATE.gold, 480, 5, 5);
    tick(ctx, ctx.cx, ctx.cy - 34, `🎰 ALL IN! 2 CARDS = ${wager}`, FATE.gold);
  });
  ctx.at(spinAt + orbitMs, () => {
    if (opts.hold) wager = Math.round(wager * (1 + HOLD_MULT_PER_S * orbitMs / 1000));
    spinFrom = -1;
    s.fx.payout(wheel.x, wheel.y, ALL_IN_RADIUS, { cards: 14, chips: 12, depth: 9, face: FATE.gold, tones: HOUSE_TONES });
    s.fx.dealtBeam(wheel.x, wheel.y, foe.x, foe.y, FATE.gold, 10, HOUSE_TONES, 6);
    ctx.scene.cameras.main.shake(180, 0.005);
    tick(ctx, foe.x, foe.y - 16, `${wager}`, FATE.gold);
  });

  label(ctx, ctx.w * 0.5, 12,
    opts.hold ? `keep holding Q: +${HOLD_MULT_PER_S * 100}% damage and ${HOLD_SHRINK_PER_S * 100}% smaller every second`
      : `each card is worth ${ALL_IN_PER_CARD} + ${ALL_IN_PER_USE} per use left · a miss throws them away`,
    FATE.gold);
}

export const allIn: PreviewScript = {
  duration: 6400,
  scale: 0.9,
  caption: 'Q — pick cards to wager and steer the wheel onto them. Land it for their worth, miss and they are gone',
  run(ctx) { allInLoop(ctx, { hold: false }); },
};

export const allInUpgraded: PreviewScript = {
  duration: 6400,
  scale: 0.9,
  caption: 'Never Quit!: hold Q while the wheel is out. It hits harder the longer you hold, and gets much smaller',
  run(ctx) { allInLoop(ctx, { hold: true }); },
};

// ── Passives ──────────────────────────────────────────────────────────

export const theHand: PreviewScript = {
  duration: 9000,
  scale: 0.9,
  caption: 'Three cards, dealt at random, one back every 5 seconds — and one of them is highlighted',
  run(ctx) {
    const s = stageIt(ctx);
    const cards: HandCard[] = Array.from({ length: BASE_HAND_SIZE }, () => randomCard());
    // The card thrown at the end is already on its last use, torn from the two before it.
    cards[2].uses = 1;
    cards[2].wear = CARD_USES - 1;
    let selected = 0;
    hand(ctx, () => ({ cards, selected }));

    // The number keys walking along the fan.
    const keys = ctx.adopt(ctx.scene.add.text(ctx.w * 0.5, ctx.h - 52, '', {
      fontSize: '10px', fontFamily: '"Trebuchet MS", "Segoe UI", Tahoma, sans-serif',
      color: hex(FATE.mint),
    }).setOrigin(0.5).setDepth(21));
    ctx.onFrame(() => keys.setText(`press ${selected + 1}  ·  ${cards[selected]?.def.blurb ?? ''}`));

    for (let i = 0; i < 6; i++) {
      ctx.at(400 + i * 700, () => {
        selected = (i % 3) % Math.max(1, cards.length);
        s.fx.sparkle(ctx.cx, ctx.cy - 10, 4, 18, 10, FATE.mint);
      });
    }
    // A card spent, and the deck dealing one back on its own clock.
    ctx.at(4800, () => {
      const c = cards[selected];
      s.fx.flick(ctx.cx, ctx.cy, 0, c.def.color, 1, 8, HOUSE_TONES);
      wearCard(ctx, s, cards, selected);
      selected = 0;
      tick(ctx, ctx.cx, ctx.cy - 34, `${c.def.emoji} THROWN — LAST USE`, c.def.color);
    });
    ctx.at(4800 + DRAW_INTERVAL_MS * 0.7, () => {
      cards.push(randomCard());
      s.fx.fan(ctx.cx, ctx.cy - 10, 34, 420, 6, HOUSE_TONES);
      tick(ctx, ctx.cx, ctx.cy - 34, '🂠 DEALT', FATE.mint);
    });

    label(ctx, ctx.w * 0.5, 12,
      'the click throws whatever is raised — that is the whole element', FATE.teal);
  },
};

export const theDeck: PreviewScript = {
  duration: 11000,
  scale: 0.83,
  caption: 'Seventeen card types in one pool, and the Emperor is ten times rarer than any of them',
  run(ctx) {
    stageIt(ctx);
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(8));
    const texts = CARDS.map(() => ctx.adopt(ctx.scene.add.text(0, 0, '', {
      fontSize: '8px', fontFamily: '"Trebuchet MS", "Segoe UI", Tahoma, sans-serif',
      color: '#ffffff', align: 'center',
    }).setOrigin(0.5).setDepth(9)));

    // Every card in the pool, laid out.
    ctx.onFrame((_dt, elapsed) => {
      const t = elapsed / 1000;
      g.clear();
      CARDS.forEach((c, i) => {
        const row = i >= 9 ? 1 : 0;
        const col = row ? i - 9 : i;
        const per = row ? 8 : 9;
        const x = ctx.w * 0.5 + (col - (per - 1) / 2) * (ctx.w * 0.09);
        const y = ctx.h * (row === 0 ? 0.4 : 0.74);
        const lit = Math.floor(elapsed / 550) % CARDS.length === i;
        fateCardLayered(g, ctx.tint, HOUSE_TONES, x, y - (lit ? 4 : 0), 0, 22, 32, 1,
          lit ? 1 : 0.7, { face: c.color });
        if (c.type === 'emperor') {
          g.lineStyle(1.4, ctx.tint(FATE.gold), 0.5 + 0.4 * Math.sin(t * 5));
          g.strokeRect(x - 13, y - 18, 26, 36);
        }
        texts[i].setPosition(x, y - (lit ? 4 : 0)).setText(c.emoji);
      });
    });

    label(ctx, ctx.w * 0.5, ctx.h - 10,
      '👑 Emperor is 10× rarer than anything else · 🪙 💚 💪 deal no damage at all', FATE.teal);
  },
};

// ── Perk — Paper ──────────────────────────────────────────────────────

export const perkPaper: PreviewScript = {
  duration: 8000,
  scale: 0.9,
  caption: 'Right-click fires five cards at once, worth whatever poker hand they make',
  run(ctx) {
    const s = stageIt(ctx);
    const foe: Mark = { x: ctx.w * 0.78, y: ctx.h * 0.3 };
    dummy(ctx, foe);
    const cards: HandCard[] = Array.from({ length: BASE_HAND_SIZE }, () => randomCard());
    hand(ctx, () => ({ cards, selected: 0 }));

    const HANDS = [
      { name: 'HIGH CARD', per: 1 },
      { name: 'PAIR', per: 2 },
      { name: 'THREE OF A KIND', per: 6 },
      { name: 'FOUR OF A KIND', per: 20 },
    ];
    HANDS.forEach((h, i) => {
      ctx.at(500 + i * 1800, () => {
        s.av.play('sweep', Math.atan2(foe.y - ctx.cy, foe.x - ctx.cx));
        const base = Math.atan2(foe.y - ctx.cy, foe.x - ctx.cx);
        for (let k = 0; k < 5; k++) {
          const a = base + (k / 4 - 0.5) * 0.5;
          s.fx.flick(ctx.cx, ctx.cy, a, CARDS[(i * 3 + k) % CARDS.length].color, 1, 8, HOUSE_TONES);
        }
        ctx.at(200, () => {
          s.fx.cards(foe.x, foe.y, 7, { face: FATE.gold, tones: HOUSE_TONES, depth: 9 });
          tick(ctx, foe.x, foe.y - 16, `5 × ${h.per} = ${h.per * 5}`, FATE.gold);
          tick(ctx, foe.x, foe.y - 34, h.name, FATE.glint);
        });
      });
    });

    label(ctx, ctx.w * 0.5, 12,
      'high card 1 · pair 2 · two pair 4 · trips 6 · straight 8 · flush 10 · full house 14 · quads 20 · straight flush 30 · royal 40',
      FATE.gold);
    label(ctx, ctx.w * 0.5, ctx.h - 52,
      'a narrowed draw pool makes pairs and better far more likely', FATE.teal);
  },
};

// ── Mastery ───────────────────────────────────────────────────────────

export const masteryLuck: PreviewScript = {
  duration: 8000,
  scale: 0.9,
  caption: 'Bad breaks fill the bar. Pour it out and the next thing you do is very lucky',
  run(ctx) {
    const s = stageIt(ctx);
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(20));
    let luck = 0.35, stake = 0, pour = false;
    let die: { face: number; rolledAt: number; at: Mark } | null = null;
    const home: Mark = { x: ctx.cx, y: ctx.cy + 26 };
    heldDie(ctx, () => die);
    ctx.onFrame((dt, elapsed) => {
      if (pour) { const n = Math.min(luck, dt / 2600); luck -= n; stake += n; }
      const t = elapsed / 1000;
      g.clear();
      drawFateBar(g, ctx.tint, { x: ctx.w / 2, y: 16, w: Math.min(220, ctx.w * 0.7), h: 9, value: luck, staked: stake, karma: false, t });
      drawLuckButton(g, ctx.tint, ctx.w / 2, 34, 110, 13, false, pour, stake, luck > 0);
      for (let i = 0; i < Math.floor(stake * 6); i++) {
        const a = -t * 2.4 + i * 1.05;
        drawClover(g, ctx.tint, ctx.cx + Math.cos(a) * 36, ctx.cy + Math.sin(a) * 30, 6, a, 'jackpot');
      }
    });
    const roll = (at: number, face: number, gain: number) => ctx.at(at, () => {
      die = { face, rolledAt: at, at: home };
      s.av.play('raise', -Math.PI / 2, 500);
      ctx.at(560, () => { luck = Math.min(1, luck + gain); if (gain) tick(ctx, ctx.w / 2, 54, `ROLLED ${face} · LUCK UP`, FATE.gold); });
    });
    roll(400, 1, 0.3);
    roll(1700, 2, 0.35);
    ctx.at(3000, () => { pour = true; die = null; });
    ctx.at(5700, () => {
      pour = false; stake = 0; luck = 0;
      s.fx.ring(ctx.cx, ctx.cy, 14, 100, FATE.gold, 420, 6, 6);
      s.fx.chips(ctx.cx, ctx.cy, 12, 60, 9, FATE.gold);
      die = { face: 6, rolledAt: 5700, at: { x: home.x - 14, y: home.y } };
      const twin = { face: 6, rolledAt: 5700, at: { x: home.x + 14, y: home.y } };
      heldDie(ctx, () => twin);
      tick(ctx, ctx.w / 2, 54, 'WHOLE BAR: TWO SIXES', FATE.gold);
    });
    label(ctx, ctx.w * 0.5, ctx.h - 12, 'hold the button, or right-click, to pour', FATE.mint);
  },
};

export const masteryFateweaver: PreviewScript = {
  duration: 9000,
  scale: 0.9,
  bodyTexture: '',
  caption: 'A hooded scribe with a deck of tarot cards, a price in karma, and every key changed',
  run(ctx) {
    const at: Mark = { x: ctx.w * 0.34, y: ctx.h * 0.42 };
    const foe: Mark = { x: ctx.w * 0.76, y: ctx.h * 0.42 };
    dummy(ctx, foe);
    if (ctx.scene.textures.exists('elem-fate')) ctx.adopt(ctx.scene.add.image(at.x, at.y, 'elem-fate').setDepth(5));
    const wfx = ctx.capture(() => new WeaverFx(ctx.scene, ctx.tint).setSink(ctx.sink));
    const rig: { av?: WeaverAvatar } = {};
    const av = ctx.useAvatar(() => (rig.av = new WeaverAvatar(ctx.scene, ctx.tint)));
    let karma = 0.1;
    ctx.onFrame((dt) => { av.setFacing(0); rig.av?.setKarma(karma); av.update(dt, at.x, at.y, 1); });
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    const hud = ctx.adopt(ctx.scene.add.graphics().setDepth(20));
    const cards = (['fool', 'stick', 'queen'] as TarotId[]).map((id, i) => {
      const c = ctx.adopt(ctx.scene.add.graphics().setDepth(19).setPosition(ctx.w / 2 + (i - 1) * 42, ctx.h - 32));
      drawTarotCard(c, id, { w: 34, h: 48 });
      return c;
    });
    let balls = 0, fast = false;
    let orb = -1;
    ctx.onFrame((_dt, elapsed) => {
      const t = elapsed / 1000;
      g.clear(); hud.clear();
      drawFateBar(hud, ctx.tint, { x: ctx.w / 2, y: 14, w: Math.min(220, ctx.w * 0.7), h: 9, value: karma, staked: 0, karma: true, t });
      for (let i = 0; i < balls; i++) {
        const a = t * (fast ? 11 : 3.8) + i * 2.09;
        drawWeaverShot(g, ctx.tint, 'ball', at.x + Math.cos(a) * 46, at.y + Math.sin(a) * 46, a, 9, t, false, i);
      }
      if (orb >= 0) {
        const k = (elapsed - orb) / 700;
        drawWeaverShot(g, ctx.tint, 'orb', at.x + (foe.x - at.x) * k, at.y, 0, 15, t, false);
        if (k >= 1) { orb = -1; wfx.motes(foe.x, foe.y, 0xffc4ea, 14, 24, 30); tick(ctx, foe.x, foe.y - 16, '30', 0xff8ad0); }
      }
    });
    ctx.at(300, () => wfx.unfold(at.x, at.y, false));
    ctx.at(1300, () => { balls = 3; av.play('raise', -Math.PI / 2, 500); cards[0].setAlpha(0.25); tick(ctx, at.x, at.y - 60, 'THE FOOL', WEAVE.glint); });
    ctx.at(3100, () => { fast = true; av.play('sweep', 0, 320); wfx.staff(() => at, 0, 70, false); cards[1].setAlpha(0.25); tick(ctx, at.x, at.y - 60, 'THE STICK: FASTER, LONGER', WEAVE.glint); });
    ctx.at(5200, () => { orb = 5200; av.play('clap', 0); cards[2].setAlpha(0.25); tick(ctx, at.x, at.y - 60, 'THE QUEEN', WEAVE.glint); });
    ctx.at(6300, () => { karma = 0.85; tick(ctx, ctx.w / 2, 34, 'DRAW NOW · KARMA UP', WEAVE.karmaHot); for (const c of cards) c.setAlpha(1); });
    ctx.at(7400, () => { wfx.bolt(at.x, at.y); karma = 0.7; tick(ctx, at.x, at.y - 60, 'KARMA STRIKES', WEAVE.karmaHot); });
  },
};
