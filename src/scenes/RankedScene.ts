import Phaser from 'phaser';
import * as Ranked from '../data/RankedData';
import { setProgressLocked } from '../data/ProgressLock';
import {
  C, T, DEPTH, FONT_UI, hex, mix, addPosterBackdrop, addPosterButton, addPosterHeader, addRosterPhoto, bakeTiles,
  drawMeter, halftone, leanPoints, leanSpan, LEAN, paintLean, posterText, showToast,
} from '../ui';
import { addRankBadge, rankMetal } from '../ui/RankBadges';
import { Music } from '../audio';

/**
 * The ranked lobby: your badge, your rank and RP, the whole six-tier ladder, your
 * record, what the bot at your rung fights like, and the PLAY RANKED button.
 *
 * Also the place an abandoned series is settled — see `RankedData.resolveAbandonedSeries`.
 */
export class RankedScene extends Phaser.Scene {
  constructor() {
    super({ key: 'RankedScene' });
  }

  create(): void {
    Music.play('menu');
    setProgressLocked(false);
    const forfeit = Ranked.resolveAbandonedSeries();

    const { width } = this.scale;
    const p = Ranked.getProfile();
    const accent = p.tier.color;
    const metal = rankMetal(p.tierIndex);
    const back = () => this.scene.start('TitleScene');
    addPosterBackdrop(this, accent, 0xe8213c);
    addPosterHeader(this, { title: 'RANKED', sub: 'Best of three. Five bans each. No mutations.', color: mix(accent, 0x000000, 0.2), onBack: back });
    this.input.keyboard?.on('keydown-ESC', back);
    const small = (x: number, y: number, s: string, color = '#ffffff', ox = 0.5, size = 13): Phaser.GameObjects.Text =>
      this.add.text(x, y, s, { fontSize: `${size}px`, fontFamily: FONT_UI, fontStyle: 'bold', color }).setOrigin(ox, 0.5).setDepth(DEPTH.content + 1);

    // ── Left: your badge ──────────────────────────────────────────────
    const box = leanSpan(-70, 440, 74, 524), g = this.add.graphics().setDepth(DEPTH.panel);
    paintLean(g, box, mix(accent, 0x000000, 0.25));
    const at = (y: number): number => 206 + (300 - y) * LEAN, badgeY = 188;
    halftone(g, { x: at(badgeY), y: badgeY, w: 260, h: 200 }, 0xffffff, 0.06);
    const badge = addRankBadge(this, { x: at(badgeY), y: badgeY, size: 88, step: p.step, depth: DEPTH.panel + 2 });
    this.tweens.add({ targets: badge, y: badgeY - 5, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    posterText(this, at(318), 318, p.name.toUpperCase(), { size: 44, max: 360 });
    small(at(352), 352, p.tier.motto);

    const barW = 310, summit = p.step >= Ranked.EXCELSIUS_STEP, bar = this.add.graphics().setDepth(DEPTH.content);
    drawMeter(bar, at(380) - barW / 2, 372, barW, 16, summit ? 1 : p.rp / p.rpToClear, metal.light);
    posterText(this, at(406), 406, summit ? `${p.rp.toLocaleString()} RP  ·  PEAK ${p.peakExcelsiusRp.toLocaleString()}` : `${p.rp} / ${p.rpToClear} RP`, { size: 18 });
    small(at(430), 430, p.shield ? 'PROMOTION SHIELD: your next loss cannot demote you'
      : summit ? 'The summit has no ceiling.' : `${p.rpToClear - p.rp} RP to ${Ranked.rankName(p.step + 1)}`, p.shield ? T.good : '#ffffff');

    // Recent series: who you were, who they were, and what it paid.
    const hist = p.history.slice(0, 6), photos: ReturnType<typeof addRosterPhoto>[] = [];
    if (!hist.length) small(at(480), 482, 'No series played yet.', T.normal);
    hist.forEach((h, i) => {
      const w = 60, x = at(482) + (i - (hist.length - 1) / 2) * (w + 4), col = h.won ? C.verdant : C.blood;
      g.fillStyle(mix(0x0a0812, col, 0.35), 1); g.fillPoints(leanPoints({ x, y: 482, w, h: 56 }), true, true);
      g.lineStyle(2, col, 1); g.strokePoints(leanPoints({ x, y: 482, w, h: 56 }), true, true);
      photos.push(addRosterPhoto(this, h.player, x - 13, 470, 22, DEPTH.content), addRosterPhoto(this, h.enemy, x + 15, 470, 22, DEPTH.content));
      posterText(this, x - 3, 496, `${h.score}  ${h.delta > 0 ? '+' : ''}${h.delta}`, { size: 12, stroke: 3, max: w - 6 });
    });
    bakeTiles(this, photos);

    // ── Right: the ladder ────────────────────────────────────────────
    const peakTier = Ranked.tierIndexOf(p.peakStep), rowH = 50, rowW = 440;
    for (let ti = 5; ti >= 0; ti--) {
      const y = 104 + (5 - ti) * rowH, tier = Ranked.RANK_TIERS[ti], here = ti === p.tierIndex, earned = ti <= peakTier;
      const x = 676 + (300 - y) * LEAN, row = this.add.graphics().setDepth(DEPTH.panel);
      paintLean(row, { x, y, w: rowW, h: rowH - 6 }, mix(tier.color, 0x000000, here ? 0.1 : 0.45), { hot: here, muted: !earned, dots: false });
      // Each rung's badge at division I (Excelsius has none): the flex wall.
      addRankBadge(this, {
        x: x - 184, y, size: 19, step: ti === 5 ? Ranked.EXCELSIUS_STEP : ti * 3 + 2,
        depth: DEPTH.panel + 2, showDivision: false, locked: !earned, animate: earned,
      });
      posterText(this, x - 152, y - 6, tier.name.toUpperCase(), { size: 20, ox: 0, color: earned ? '#ffffff' : '#8a8aa0' });
      small(x - 152, y + 13, ti === 5 ? 'Open-ended rating' : `III, II, I. ${tier.rpPerDivision} RP a division.`, earned ? '#ffffff' : '#8a8aa0', 0, 11);
      posterText(this, x + 200, y, here ? 'YOU' : earned ? 'REACHED' : 'LOCKED', { size: here ? 22 : 13, ox: 1, stroke: here ? 5 : 3, color: here ? '#ffd24a' : earned ? '#ffffff' : '#8a8aa0' });
    }

    // ── Record ───────────────────────────────────────────────────────
    const played = p.seriesWins + p.seriesLosses, strip = this.add.graphics().setDepth(DEPTH.panel);
    [
      ['SERIES', `${p.seriesWins}–${p.seriesLosses}`, played ? `${Math.round((p.seriesWins / played) * 100)}% won` : 'none played', C.verdant],
      ['STREAK', `${p.streak}`, `best ${p.bestStreak}`, C.ember],
      ['PEAK', p.peakName.toUpperCase(), 'highest rank', C.gold],
    ].forEach(([label, value, note, col], i) => {
      const y = 442, x = 676 + (300 - y) * LEAN + (i - 1) * 149;
      strip.fillStyle(0x05040a, 0.86); strip.fillPoints(leanPoints({ x, y, w: 143, h: 76 }), true, true);
      strip.fillStyle(col as number, 1); strip.fillPoints(leanPoints({ x: x + 36 * LEAN, y: y - 36, w: 143, h: 5 }), true, true);
      small(x + 4, y - 21, label as string, T.normal, 0.5, 12);
      posterText(this, x, y + 2, value as string, { size: 25, max: 126 });
      small(x - 3, y + 25, note as string, '#ffffff', 0.5, 12);
    });
    small(652, 502, `The ${p.name} bot: ${Ranked.describeBot(p.step)}`, '#ffffff', 0.5, 12).setWordWrapWidth(480).setAlign('center');

    addPosterButton(this, {
      x: width / 2, y: 584, w: 620, h: 88, label: 'PLAY RANKED', icon: 'sword', size: 42, color: 0xe8213c,
      sub: `Win: +${p.tier.winRp} RP and ${p.tier.shards} shards.   Loss: −${p.tier.lossRp} RP.`,
      onClick: () => this.scene.start('RankedBanScene'),
    }).pulse();

    if (forfeit) {
      showToast(this, `ABANDONED SERIES — FORFEIT\n${forfeit.delta} RP${forfeit.demoted ? '  ·  DEMOTED' : ''}`, { accent: C.blood, holdMs: 3600, y: 120 });
    }
  }
}
