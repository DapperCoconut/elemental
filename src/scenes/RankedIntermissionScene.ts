import Phaser from 'phaser';
import * as Ranked from '../data/RankedData';
import * as PlayerData from '../data/PlayerData';
import { findElementDef } from '../data/ElementRoster';
import { chosenMutations } from '../data/MutationTree';
import { clearConsumedItems } from '../data/Items';
import { buildNpcLoadout } from '../data/NpcLoadout';
import { setProgressLocked } from '../data/ProgressLock';
import {
  C, T, DEPTH, FONT_UI, hex, mix, addFighterCard, addPosterBackdrop, addPosterButton,
  drawMeter, drawIcon, fillDiamond, leanPoints, leanSpan, posterText,
} from '../ui';
import { addRankBadge, rankMetal } from '../ui/RankBadges';
import { Music, Sfx } from '../audio';

/**
 * Launch one game of a ranked series. Every game of the series goes through here, so the
 * fair-play rules live in one place: no mutations, no consumed items, the rung's
 * interpolated bot, and the loadout/focus rolled once at series start. The series is
 * mirrored into the save first, so walking out of the arena is settled as a forfeit.
 */
export function startRankedGame(scene: Phaser.Scene, series: Ranked.RankedSeries): void {
  Ranked.setActiveSeries(series);
  chosenMutations.clear();
  clearConsumedItems();
  const diff = Ranked.rankedDifficulty(series.step);
  scene.scene.start('ArenaScene', {
    elementId: series.playerElement,
    enemyElementId: series.enemyElement,
    difficulty: diff.level,
    npcDifficulty: diff,
    mutations: [],
    playerFocus: PlayerData.getEquippedFocus(series.playerElement),
    npcFocus: series.npcFocus,
    npcLoadout: series.npcLoadout ?? buildNpcLoadout(series.enemyElement, diff.level),
    ranked: series,
  });
}

/**
 * Between games of a ranked series, and its final result.
 *
 * ArenaScene hands back the series plus who won the game. Under two wins a side, this
 * shows the score and starts the next game with the same elements; at two, it settles
 * the series (`RankedData.applySeriesResult`) and animates the RP bar, promotion or
 * demotion, the badge swap, and the shard payout.
 */
export class RankedIntermissionScene extends Phaser.Scene {
  constructor() {
    super({ key: 'RankedIntermissionScene' });
  }

  create(data: { ranked: Ranked.RankedSeries; playerWon: boolean; forfeit?: boolean }): void {
    setProgressLocked(false);
    this.input.enabled = true;
    if (data.forfeit) {
      // Walked out from between games: the series as it stands, settled as a loss.
      this.showResult(data.ranked, true);
      return;
    }
    const series: Ranked.RankedSeries = {
      ...data.ranked,
      wins: data.ranked.wins + (data.playerWon ? 1 : 0),
      losses: data.ranked.losses + (data.playerWon ? 0 : 1),
    };
    if (series.wins >= 2 || series.losses >= 2) {
      this.showResult(series);
    } else {
      Ranked.setActiveSeries(series);
      this.showIntermission(series, data.playerWon);
    }
  }

  // ── Shared pieces ──────────────────────────────────────────────────

  /** Three game slots: lit green for a game won, red for a game lost, empty for unplayed. */
  private drawScorePips(cx: number, y: number, series: Ranked.RankedSeries): void {
    const g = this.add.graphics().setDepth(DEPTH.content);
    const results: Array<'w' | 'l' | null> = [];
    // Order is unknown beyond the counts, so wins are shown first — it is a tally.
    for (let i = 0; i < series.wins; i++) results.push('w');
    for (let i = 0; i < series.losses; i++) results.push('l');
    while (results.length < 3) results.push(null);
    results.forEach((r, i) => {
      const x = cx + (i - 1) * 46;
      const col = r === 'w' ? C.verdant : r === 'l' ? C.blood : C.line;
      if (r) {
        for (let k = 4; k >= 1; k--) { g.fillStyle(col, 0.06); g.fillCircle(x, y, 12 + k * 4); }
      }
      fillDiamond(g, x, y, 15, r ? mix(col, 0x000000, 0.35) : C.well, 1);
      g.lineStyle(2, r ? mix(col, 0xffffff, 0.3) : C.line, r ? 1 : 0.7);
      g.beginPath();
      g.moveTo(x, y - 15); g.lineTo(x + 15, y); g.lineTo(x, y + 15); g.lineTo(x - 15, y); g.closePath();
      g.strokePath();
      if (r) drawIcon(g, r === 'w' ? 'check' : 'cross', x, y, 7, mix(col, 0xffffff, 0.6));
    });
  }

  /** Both fighters at the screen's edges, whatever the screen has to say between them. */
  private corners(series: Ranked.RankedSeries, y0: number, y1: number): void {
    const side = (id: string, x0: number, x1: number, foe: boolean): void => {
      const el = findElementDef(id), mastered = foe ? !!series.npcLoadout?.masteryOn : PlayerData.isMasteryEnabled(id);
      addFighterCard(this, {
        ...leanSpan(x0, x1, y0, y1), elementId: id, color: el?.color ?? C.steel, name: el?.name ?? '?', tag: foe ? 'THE BOT' : 'YOU', mastered,
        look: foe ? 'left' : 'right', scale: 3.3, skinId: foe ? null : undefined, from: foe ? 'right' : 'left',
      });
    };
    side(series.playerElement, -80, 288, false);
    side(series.enemyElement, 672, 1040, true);
  }

  // ── Between games ──────────────────────────────────────────────────

  private showIntermission(series: Ranked.RankedSeries, wonGame: boolean): void {
    Music.play('menu');
    const { width, height } = this.scale;
    const cx = width / 2;
    const gameNo = series.wins + series.losses;
    const accent = wonGame ? C.verdant : C.blood;
    const you = findElementDef(series.playerElement)?.color ?? C.verdant, foe = findElementDef(series.enemyElement)?.color ?? C.blood;

    addPosterBackdrop(this, wonGame ? you : foe, accent);
    this.corners(series, 128, 470);
    addRankBadge(this, { x: width - 52, y: 60, size: 34, step: series.step, depth: DEPTH.content });
    posterText(this, 40, 60, `GAME ${gameNo}`, { size: 26, ox: 0 });
    const title = posterText(this, cx, 66, wonGame ? 'VICTORY' : 'DEFEAT', { size: 84, stroke: 12, color: hex(mix(accent, 0xffffff, 0.45)) }).setScale(2).setAlpha(0);
    this.tweens.add({ targets: title, scale: 1, alpha: 1, duration: 260, ease: 'Cubic.easeIn', onComplete: () => this.cameras.main.shake(100, 0.004) });

    posterText(this, cx, 240, `${series.wins} – ${series.losses}`, { size: 104, stroke: 14 });
    this.add.text(cx, 312, 'FIRST TO TWO', { fontSize: '15px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5).setDepth(DEPTH.content);
    this.drawScorePips(cx, 356, series);
    const decider = series.wins === 1 && series.losses === 1;
    posterText(this, cx, 424, decider ? 'ONE GAME FOR EVERYTHING' : wonGame ? 'One more and the series is yours' : 'Win the next one or it is over', { size: 21, max: 330, color: decider ? '#ffd24a' : '#ffffff' });

    const next = () => {
      this.input.enabled = false;
      this.cameras.main.fadeOut(260, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => startRankedGame(this, series));
    };
    addPosterButton(this, { x: cx, y: height - 112, w: 460, h: 74, label: `GAME ${gameNo + 1}`, icon: 'sword', size: 34, color: 0x16a34a, onClick: next }).pulse();
    addPosterButton(this, { x: cx, y: height - 42, w: 250, h: 38, label: 'FORFEIT SERIES', size: 15, color: 0x55557a, quiet: true, onClick: () => this.scene.restart({ ranked: series, playerWon: false, forfeit: true }) });
    this.input.keyboard?.on('keydown-SPACE', next);
    this.input.keyboard?.on('keydown-ENTER', next);
  }

  // ── Series result ──────────────────────────────────────────────────

  private showResult(series: Ranked.RankedSeries, forfeit = false): void {
    const outcome = Ranked.applySeriesResult(series, forfeit);
    const { width, height } = this.scale;
    const cx = width / 2;
    const won = outcome.won;
    const accent = won ? C.gold : C.blood;
    const beforeTier = Ranked.tierOf(outcome.beforeStep);

    addPosterBackdrop(this, won ? Ranked.tierOf(outcome.afterStep).color : C.blood, won ? C.gold : 0x101020);
    this.time.delayedCall(500, () => Sfx.play(won ? 'victory' : 'defeat'));
    this.corners(series, 128, 470);
    const plate = this.add.graphics().setDepth(DEPTH.panel);
    plate.fillStyle(0x05040a, 0.72); plate.fillPoints(leanPoints(leanSpan(296, 664, 128, 526)), true, true);

    posterText(this, cx, 52, won ? 'SERIES WON' : forfeit ? 'SERIES FORFEITED' : 'SERIES LOST', { size: 70, stroke: 11, max: 720, color: hex(mix(accent, 0xffffff, 0.4)) });
    posterText(this, cx, 106, forfeit ? 'Walking out counts as a loss' : `${series.wins} – ${series.losses}`, { size: forfeit ? 18 : 28 });

    // ── Badge, then the swap if the rung changed ─────────────────────
    const by = 222;
    const aura = this.add.graphics().setDepth(DEPTH.panel);
    const paintAura = (col: number) => {
      aura.clear();
      for (let k = 8; k >= 1; k--) { aura.fillStyle(col, 0.03); aura.fillCircle(cx, by, 60 + k * 9); }
    };
    paintAura(beforeTier.color);
    let badge = addRankBadge(this, { x: cx, y: by, size: 78, step: outcome.beforeStep, depth: DEPTH.panel + 2 });

    const nameText = posterText(this, cx, 330, Ranked.rankName(outcome.beforeStep).toUpperCase(), { size: 32, max: 320, color: hex(mix(beforeTier.color, 0xffffff, 0.5)) });

    // ── RP bar ───────────────────────────────────────────────────────
    const barW = 320;
    const barX = cx - barW / 2;
    const barY = 356;
    const barG = this.add.graphics().setDepth(DEPTH.content);
    const rpText = posterText(this, cx, barY + 32, '', { size: 16 });
    const paintBar = (step: number, rp: number) => {
      barG.clear();
      const summit = step >= Ranked.EXCELSIUS_STEP;
      const need = Ranked.rpToClear(step);
      drawMeter(barG, barX, barY, barW, 16, summit ? 1 : rp / need, rankMetal(Ranked.tierIndexOf(step)).light);
      rpText.setText(summit ? `${Math.round(rp).toLocaleString()} RP` : `${Math.round(rp)} / ${need} RP`);
    };
    paintBar(outcome.beforeStep, outcome.beforeRp);

    const deltaText = posterText(this, cx, 424, `${outcome.delta > 0 ? '+' : ''}${outcome.delta} RP`, { size: 36, color: outcome.delta >= 0 ? T.good : T.bad }).setAlpha(0);

    const banner = posterText(this, cx, 146, '', { size: 26, color: T.gold, depth: DEPTH.content + 5 }).setAlpha(0);

    // Bonus lines + shards.
    const lines = [...outcome.bonusLines];
    if (outcome.shards > 0) lines.push(`+${outcome.shards} SHARDS`);
    if (outcome.newPeak && !outcome.demoted) lines.push('NEW PEAK');
    lines.forEach((l, i) => {
      const t = posterText(this, cx, 458 + i * 19, l, { size: 14, stroke: 3, max: 330, color: l.endsWith('SHARDS') || l === 'NEW PEAK' ? T.gold : '#ffffff' }).setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, duration: 260, delay: 900 + i * 160 });
    });

    // ── The animation ────────────────────────────────────────────────
    const counter = { rp: outcome.beforeRp };
    const swapBadge = (toStep: number, up: boolean) => {
      const t = Ranked.tierOf(toStep);
      badge.destroy();
      badge = addRankBadge(this, { x: cx, y: by, size: 78, step: toStep, depth: DEPTH.panel + 2 });
      badge.setScale(up ? 0.2 : 1.4).setAlpha(up ? 1 : 0);
      this.tweens.add({ targets: badge, scale: 1, alpha: 1, duration: up ? 520 : 380, ease: up ? 'Back.easeOut' : 'Cubic.easeOut' });
      paintAura(t.color);
      nameText.setText(Ranked.rankName(toStep).toUpperCase()).setColor(hex(mix(t.color, 0xffffff, 0.5)));
      this.tweens.add({ targets: nameText, scale: { from: 1.3, to: 1 }, duration: 300 });
      const flash = this.add.rectangle(cx, height / 2, width, height, up ? t.color : C.blood, up ? 0.5 : 0.35).setDepth(DEPTH.toast - 1);
      this.tweens.add({ targets: flash, alpha: 0, duration: 600, onComplete: () => flash.destroy() });
      if (up) this.burst(cx, by, t.color, outcome.newTier ? 46 : 24);
      this.cameras.main.shake(up ? 160 : 220, up ? 0.005 : 0.008);
      Sfx.play(up ? (outcome.newTier ? 'level-up' : 'unlock') : 'shield-break');
    };
    const showBanner = (text: string, col: number) => {
      banner.setText(text).setColor(hex(mix(col, 0xffffff, 0.45)));
      banner.setScale(1.6);
      this.tweens.add({ targets: banner, alpha: 1, scale: 1, duration: 320, ease: 'Back.easeOut' });
    };

    this.time.delayedCall(700, () => {
      this.tweens.add({ targets: deltaText, alpha: 1, y: 420, duration: 300 });
      Sfx.play(outcome.delta >= 0 ? 'shard-gain' : 'ui-denied');

      if (outcome.promoted) {
        // Fill to the brim, swap, then carry the remainder into the new rung.
        this.tweens.add({
          targets: counter, rp: Ranked.rpToClear(outcome.beforeStep), duration: 800, ease: 'Cubic.easeIn',
          onUpdate: () => paintBar(outcome.beforeStep, counter.rp),
          onComplete: () => {
            swapBadge(outcome.afterStep, true);
            const t = Ranked.tierOf(outcome.afterStep);
            showBanner(outcome.newTier ? `TIER UP: ${t.name.toUpperCase()}!` : 'PROMOTED!', t.color);
            counter.rp = 0;
            paintBar(outcome.afterStep, 0);
            this.tweens.add({
              targets: counter, rp: outcome.afterRp, duration: 600, delay: 300,
              onUpdate: () => paintBar(outcome.afterStep, counter.rp),
            });
          },
        });
      } else if (outcome.demoted) {
        this.tweens.add({
          targets: counter, rp: 0, duration: 600, ease: 'Cubic.easeIn',
          onUpdate: () => paintBar(outcome.beforeStep, counter.rp),
          onComplete: () => {
            swapBadge(outcome.afterStep, false);
            showBanner('DEMOTED', C.blood);
            counter.rp = Ranked.rpToClear(outcome.afterStep);
            paintBar(outcome.afterStep, counter.rp);
            this.tweens.add({
              targets: counter, rp: outcome.afterRp, duration: 500, delay: 250,
              onUpdate: () => paintBar(outcome.afterStep, counter.rp),
            });
          },
        });
      } else {
        this.tweens.add({
          targets: counter, rp: outcome.afterRp, duration: 900, ease: 'Cubic.easeOut',
          onUpdate: () => paintBar(outcome.afterStep, counter.rp),
          onComplete: () => {
            if (outcome.shielded) {
              showBanner('SHIELD HELD', C.frost);
              Sfx.play('shield-block');
            } else if (won) {
              this.burst(cx, by, Ranked.tierOf(outcome.afterStep).color, 14);
            }
          },
        });
      }
    });

    // ── Exits ────────────────────────────────────────────────────────
    addPosterButton(this, { x: cx - 160, y: height - 54, w: 380, h: 74, label: 'PLAY AGAIN', icon: 'sword', size: 32, color: 0xe8213c, onClick: () => this.scene.start('RankedBanScene') });
    addPosterButton(this, { x: cx + 184, y: height - 54, w: 290, h: 74, label: 'RANKED LOBBY', icon: 'crown', size: 21, color: 0x55557a, onClick: () => this.scene.start('RankedScene') });
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('RankedScene'));
  }

  private burst(x: number, y: number, color: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const d = 90 + Math.random() * 90;
      const p = this.add.graphics().setDepth(DEPTH.content + 4).setPosition(x, y);
      const r = 2 + Math.random() * 3;
      p.fillStyle(mix(color, 0xffffff, Math.random() * 0.6), 1);
      p.fillPoints([
        new Phaser.Geom.Point(0, -r * 2), new Phaser.Geom.Point(r, 0),
        new Phaser.Geom.Point(0, r * 2), new Phaser.Geom.Point(-r, 0),
      ], true);
      this.tweens.add({
        targets: p, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, angle: 180,
        duration: 700 + Math.random() * 400, ease: 'Cubic.easeOut', onComplete: () => p.destroy(),
      });
    }
  }
}
