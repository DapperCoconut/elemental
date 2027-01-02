import { hasJournal, readyCount, refreshGivers } from '../quests/Quests';
import Phaser from 'phaser';
import * as PlayerData from '../data/PlayerData';
import * as Cheats from '../data/Cheats';
import { GUIDED_FIGHT, type Door, fightsUntil, needsGuide, newlyOpen, openEverything } from '../data/FirstSteps';
import { CRACK_PINK, drawCrack, kiriProgress } from '../mountain/Crack';
import { createCheatSave, topUpCheatSave, verifyCheatSave, applyKonamiCheat } from '../data/CheatSave';
import { GAUNTLET_COST } from '../data/GauntletData';
// Straight from their modules: the `../ui` index brings in the ability codex and half the kits, and this screen is the first download.
import { C, T, DEPTH, FONT_DISPLAY, FONT_UI, hex, mix } from '../ui/Theme';
import { addCurrencyMenu } from '../ui/CurrencyMenu';
import { addIconButton, addToggle } from '../ui/Button';
import { showToast } from '../ui/Text';
import { drawIcon, IconName } from '../ui/Icons';
import { drawGlow, drawMeter } from '../ui/Shapes';
import { fitText, addPosterAlert, addPosterBackdrop, addPosterHeader, addPosterPanel, leanSpan, PosterFighter, PosterPanel, posterText } from '../ui/Poster';
import { warmRoster } from '../ui/RosterTiles';
import * as Ranked from '../data/RankedData';
import { allSelectableElements } from '../data/ElementRoster';
import { addRankBadge, rankMetal } from '../ui/RankBadges';
import { Music } from '../audio';

/** Logo colours at 0 and 100 clicks — the title bleeds from ember to blood-red. */
const LOGO_COLD = 0xff8a2b;
const LOGO_HOT = 0xff1133;

/** One mode inside a category. `fighter` is the element that poses on its panel. */
interface HubMode {
  label: string; blurb: string; icon: IconName; fighter: string;
  accent: number; badge?: string; /** Shut at first for a new player (`FirstSteps`). */ door?: Door; /** Somebody there is waiting for the player. */ alert?: boolean; action: (() => void) | null;
}

/** One panel of the title's mosaic. */
interface HubCategory {
  label: string; blurb: string; accent: number;
  modes: HubMode[];
  door?: Door;
  /** A place of its own rather than a set of modes: the panel opens straight onto it. */
  enter?: () => void;
  /** Fights a new player still has to finish before anything in here opens. */
  shut?: number;
}

export class TitleScene extends Phaser.Scene {
  /** The mosaic's panels, put away while a category is open. */
  private mosaic: PosterPanel[] = [];
  /** Everything the open category owns; empty when none is up. */
  private overlayObjects: { destroy(): void }[] = [];

  constructor() {
    super({ key: 'TitleScene' });
  }

  create(): void {
    topUpCheatSave();
    Music.play('title');
    const { width, height } = this.scale;
    const cx = width / 2;
    // A ranked series walked out of mid-way (pause → quit, a reload) is settled here.
    const forfeit = Ranked.resolveAbandonedSeries();
    if (forfeit) {
      this.time.delayedCall(400, () => showToast(this,
        `RANKED SERIES ABANDONED — FORFEIT\n${forfeit.delta} RP${forfeit.demoted ? '  ·  DEMOTED' : ''}`,
        { accent: C.blood, holdMs: 3600 }));
    }

    addPosterBackdrop(this, 0xc2410c, 0x5b21b6);

    // ── Wordmark ────────────────────────────────────────────────────
    const title = posterText(this, 22, 46, 'ELEMENTAL', { size: 62, ox: 0, depth: DEPTH.content + 2, spacing: 1 })
      .setInteractive({ useHandCursor: true });
    this.tintLogo(title);
    this.wireLogoClicks(title);
    this.buildTitleEmbers(22 + title.width / 2, 46);

    this.overlayObjects = [];
    this.mosaic = [];
    this.buildMosaic();
    if (fightsUntil('ranked')) this.buildFirstSteps(); else this.buildRankedFlex();

    this.input.keyboard!.on('keydown-ESC', () => this.closeCategory());

    // ── Corner chrome ───────────────────────────────────────────────
    addIconButton(this, {
      x: width - 88, y: 58, r: 18, iconArt: 'trophy', accent: C.gold, tooltip: 'Achievements',
      onClick: () => this.scene.start('AchievementsScene'),
    });

    addIconButton(this, {
      x: width - 42, y: 58, r: 18, iconArt: 'speaker', accent: 0x2ee6c0, tooltip: 'Audio settings',
      onClick: () => {
        this.scene.pause();
        this.scene.launch('AudioSettingsScene', { parentSceneKey: this.scene.key });
      },
    });

    addCurrencyMenu(this);
    // Once the title has landed, get the element select's pictures ready.
    this.time.delayedCall(600, () => warmRoster(this));

    if (Cheats.isCheatMode()) {
      const markG = this.add.graphics().setDepth(DEPTH.content);
      drawIcon(markG, 'skull', 478, 50, 8, C.blood);
      posterText(this, 492, 50, 'CHEAT PROFILE', { size: 14, ox: 0, color: hex(mix(C.blood, 0xffffff, 0.3)) });
    }

    this.add.text(cx, height - 14, 'Copyright © 2025 Isaac Butikofer. All rights reserved.', {
      fontSize: '11px', fontFamily: FONT_UI, color: T.dim, letterSpacing: 1,
    }).setOrigin(0.5).setDepth(DEPTH.content);

    this.buildCrack(height);

    // Konami code: WWSSADADBA → currencies + legends + secret unlocks
    const KONAMI = ['W', 'W', 'S', 'S', 'A', 'D', 'A', 'D', 'B', 'A'];
    let konamiIdx = 0;

    this.input.keyboard!.on('keydown', (event: KeyboardEvent) => {
      const key = event.key.toUpperCase();

      if (key === KONAMI[konamiIdx]) {
        konamiIdx++;
        if (konamiIdx === KONAMI.length) {
          konamiIdx = 0;
          applyKonamiCheat();
          showToast(this, 'ALL BASE LEGENDS CLEARED\n+9999 shards  ·  +9999 corrupt', { accent: C.gold });
        }
      } else {
        konamiIdx = key === KONAMI[0] ? 1 : 0;
      }
    });

    // Cheat-mode toggle, bottom right — only once the logo has been unlocked
    if (Cheats.isUnlocked()) this.buildCheatToggle(width, height);
  }

  // ── Category hub ────────────────────────────────────────────────────

  /** Every destination, with the doors a new player has not reached yet shut. */
  private categories(): HubCategory[] {
    const wait = (door?: Door): number => (door ? fightsUntil(door) : 0);
    const opens = (n: number): string => (n > 1 ? `Opens after ${n} more fights.` : 'Opens after one more fight.');
    return this.allCategories().map((c) => {
      const modes = c.modes.map((m): HubMode => (wait(m.door) ? { ...m, action: null, alert: false, badge: undefined, icon: 'lock', blurb: opens(wait(m.door)) } : m));
      const shut = c.enter ? wait(c.door) : Math.min(...c.modes.map((m) => wait(m.door)));
      return shut ? { ...c, modes, shut, blurb: opens(shut) } : { ...c, modes };
    });
  }

  private allCategories(): HubCategory[] {
    const legendsOpen = PlayerData.isGauntletUnlocked();
    const rp = Ranked.getProfile();
    refreshGivers();
    // A new player is led to the hunter, who hands over the journal.
    const ready = readyCount(), hunter = !hasJournal('hunter');
    return [
      {
        label: 'HUB', door: 'hub', accent: 0x2ee6c0,
        blurb: 'Trade, mine and duel.',
        modes: [], enter: () => this.scene.start('HubScene', {}),
      },
      {
        label: 'BATTLE', accent: 0xe8213c,
        blurb: 'Element against element.',
        modes: [
          {
            label: 'DUEL', door: 'duel', fighter: 'fire', icon: 'sword', accent: 0xe8213c,
            blurb: 'Meet a random challenger, or set the fight up yourself.',
            // Explicit {} (not omitted) — Phaser only overwrites scene data when the
            // argument is truthy, so omitting it here would leak a stale
            // { mode: 'invasion' } from a previous visit to the INVASION button.
            action: () => this.scene.start('MenuScene', {}),
          },
          {
            label: 'RANKED', door: 'ranked', fighter: 'justice', icon: 'crown', accent: rp.tier.color,
            blurb: 'Ban five, climb six tiers, Bronze to Excelsius.',
            badge: rp.name.toUpperCase(),
            action: () => this.scene.start('RankedScene'),
          },
          {
            label: 'ONLINE', door: 'online', fighter: 'signal', icon: 'globe', accent: 0x2ee6c0,
            blurb: 'Challenge a friend over a direct link.',
            action: () => this.scene.start('OnlineLobbyScene'),
          },
        ],
      },
      {
        label: 'ADVENTURE', accent: C.ember,
        blurb: 'Worlds to cross.',
        modes: [
          {
            label: 'CAMPAIGN', door: 'campaign', fighter: 'magma', icon: 'map', accent: C.ember,
            blurb: 'Ten tyrants, sixty courts, one sea. Walk ashore at Emberport.',
            action: () => this.scene.start('IslesSlotScene'),
          },
          {
            label: 'LEGENDS', door: 'legends', fighter: 'astra', icon: legendsOpen ? 'trophy' : 'lock',
            accent: C.gold,
            blurb: legendsOpen
              ? 'Climb three maps, take everything, fight the sky.'
              : `Sealed until you buy the key — ${GAUNTLET_COST} shards.`,
            action: legendsOpen ? () => this.scene.start('LegendsScene') : null,
          },
          {
            label: 'QUESTS', door: 'quests', fighter: 'hunt', icon: 'scroll', accent: 0xe0a060,
            blurb: hunter ? 'The hunter has something for you.' : 'Eight quest givers, named targets, new elements to earn.',
            alert: hunter,
            badge: ready ? `${ready} DONE` : undefined,
            action: () => this.scene.start('QuestScene'),
          },
        ],
      },
      {
        label: 'SIEGE', accent: C.corrupt,
        blurb: 'Hold the line.',
        modes: [
          {
            label: 'INVASION', door: 'invasion', fighter: 'death', icon: 'husk', accent: C.corrupt,
            blurb: 'Fight your way off a ruined isle.',
            action: () => this.scene.start('MenuScene', { mode: 'invasion' }),
          },
          {
            label: 'STRONGHOLD', door: 'stronghold', fighter: 'metal', icon: 'castle', accent: 0x60a5fa,
            blurb: 'Your elements as towers. Hold the road.',
            action: () => this.scene.start('StrongholdSetupScene'),
          },
        ],
      },
      {
        label: 'WORKSHOP', accent: C.arcane,
        blurb: 'Upgrade, fuse and forge.',
        modes: [
          {
            label: 'SHOP', door: 'shop', fighter: 'fortune', icon: 'shard', accent: C.frost,
            blurb: 'Turn shards into ability upgrades.',
            action: () => this.scene.start('ShopScene'),
          },
          {
            label: 'LAB', door: 'lab', fighter: 'slime', icon: 'flask', accent: C.arcane,
            blurb: 'Fuse two elements into a new one.',
            action: () => this.scene.start('LabScene'),
          },
          {
            label: 'TROPHIES', door: 'trophies', fighter: 'light', icon: 'trophy', accent: C.gold,
            blurb: 'Every feat, and the skins they earned.',
            action: () => this.scene.start('AchievementsScene'),
          },
        ],
      },
    ];
  }

  /** Two of your own elements, different ones each visit, square up on the Battle panel. */
  private sparringPair(): [string, string] {
    const pool = Phaser.Utils.Array.Shuffle(allSelectableElements().filter((e) => e.id !== 'quantum').map((e) => e.id));
    return [pool[0] ?? 'fire', pool[1] ?? 'water'];
  }

  /** The front page: five leaning panels, Battle the biggest, a fighter posing on each. */
  private buildMosaic(): void {
    const [hub, home, adventure, siege, workshop] = this.categories();
    const guide = needsGuide();
    const battle: HubCategory = guide ? { ...home, label: 'START HERE', blurb: 'Your first fight. Learn to play as Fire.', shut: 0, enter: () => this.scene.start('ArenaScene', GUIDED_FIGHT) } : home;
    const [a, b] = guide ? ['fire', 'water'] : this.sparringPair();
    const GAP = 5, top = 92, mid = 300, floor = 500;
    const panel = (cat: HubCategory, x0: number, x1: number, y0: number, y1: number, size: number, from: 'left' | 'right' | 'bottom', delay: number, textX: number, fighters: PosterFighter[]): void => {
      const box = leanSpan(x0 + GAP / 2, x1 - GAP / 2, y0 + GAP / 2, y1 - GAP / 2);
      const made = addPosterPanel(this, {
        ...box, color: cat.accent, label: cat.label, sub: cat.blurb, size, fighters, from, delay,
        // Outer panels run off the screen, so their lettering is placed from the screen's edge, not the panel's.
        textAt: { x: textX - box.x, y: box.h / 2 - size * 0.62 - 26, ox: 0 },
        muted: !!cat.shut,
        onClick: () => {
          if (cat.shut) showToast(this, `${cat.label}\n${cat.blurb}`, { accent: cat.accent });
          else if (cat.enter) cat.enter(); else this.openCategory(cat);
        },
      });
      if (cat.modes.some((m) => m.alert)) made.add([addPosterAlert(this, 908 - box.x, y0 + 40 - box.y)]);
      this.mosaic.push(made);
    };
    panel(battle, -120, 452, top, floor, guide ? 54 : 66, 'left', 0, 26, [
      { id: a, scale: 4.4, dx: -30, dy: -52, look: 'right' }, { id: b, scale: 3.5, dx: 176, dy: 2, look: 'left' },
    ]);
    panel(adventure, 452, 1080, top, mid, 44, 'right', 60, 516, [{ id: 'air', scale: 3.1, dx: 46, dy: -14, look: 'left' }]);
    panel(siege, 452, 700, mid, floor, 36, 'bottom', 120, 470, [{ id: 'earth', scale: 2.7, dx: 34, dy: -24, look: 'left' }]);
    panel(hub, 700, 1080, mid, floor, 36, 'right', 160, 718, [{ id: 'fortune', scale: 2.7, dx: -14, dy: -24, look: 'left' }]);
    panel(workshop, 560, 1080, floor, 596, 34, 'right', 210, 566, [{ id: 'creation', scale: 1.9, dx: 24, dy: 0, look: 'left' }]);
  }

  private showMosaic(on: boolean): void {
    for (const p of this.mosaic) p.setShown(on);
  }

  /** A category opened out: the whole screen, one tall panel a mode. */
  private openCategory(cat: HubCategory): void {
    this.closeCategory();
    this.showMosaic(false);
    const { width, height } = this.scale, out = this.overlayObjects, depth = DEPTH.overlay;
    const ground = this.add.rectangle(width / 2, height / 2, width, height, mix(0x07060e, cat.accent, 0.12), 1).setDepth(depth).setInteractive();
    out.push(ground, ...addPosterHeader(this, { title: cat.label, sub: cat.blurb, color: cat.accent, depth: depth + 12, onBack: () => this.closeCategory() }).objects);
    // The outer edges run off the screen so the lean leaves no wedge of background at the sides.
    const n = cat.modes.length, over = 60, w = width / n;
    cat.modes.forEach((mode, i) => {
      const x0 = i === 0 ? -over : w * i, x1 = i === n - 1 ? width + over : w * (i + 1);
      const box = leanSpan(x0 + 3, x1 - 3, 72, height + 6), size = n > 3 ? 27 : 38, ty = box.h / 2 - 84;
      const left = (i === 0 ? 0 : x0) + (height / 2 - (box.y + ty)) * 0.17 + (i === 0 ? 62 : 20);
      const made = addPosterPanel(this, {
        ...box, color: mode.accent, label: mode.label, sub: mode.blurb, size, depth: depth + 1, muted: !mode.action, badge: mode.badge,
        textAt: { x: left - box.x, y: ty, ox: 0 }, textW: w - 74,
        fighters: [{ id: mode.fighter, scale: n > 3 ? 3.4 : 4.6, dx: i === 0 ? 24 : i === n - 1 ? -24 : 0, dy: -46 }],
        from: i % 2 ? 'bottom' : 'top', delay: i * 60, onClick: () => mode.action?.(),
      });
      if (mode.alert) made.add([addPosterAlert(this, left - box.x + 208, ty, 21)]);
      out.push(made);
    });
  }

  private closeCategory(): void {
    if (!this.overlayObjects.length) return;
    for (const o of this.overlayObjects) o.destroy();
    this.overlayObjects = [];
    this.showMosaic(true);
  }

  // ── A new player's first hour ───────────────────────────────────────

  /** Where the ranked strip will be: how the doors open, and a way to have them all now. */
  private buildFirstSteps(): void {
    const box = leanSpan(-120, 557.5, 502.5, 596), left = fightsUntil('ranked');
    const strip = addPosterPanel(this, {
      ...box, color: 0x3a3558, label: 'PLAYED BEFORE?', size: 26, sub: `Doors open as you fight: ${left} to go. Click to open them all now.`,
      textAt: { x: 26 - box.x, y: -12, ox: 0 }, textW: 480, from: 'left', delay: 100,
      onClick: () => { openEverything(); this.scene.restart(); },
    });
    this.mosaic.push(strip);
    const fresh = newlyOpen();
    if (fresh.length) this.time.delayedCall(500, () => showToast(this, `NOW OPEN\n${fresh.map((d) => d.toUpperCase()).join('  ·  ')}`, { accent: C.gold, holdMs: 3200 }));
  }

  // ── Ranked flex ─────────────────────────────────────────────────────

  /** The strip under Battle: the player's badge, rank and RP. It opens the ranked lobby. */
  private buildRankedFlex(): void {
    const p = Ranked.getProfile(), box = leanSpan(-120, 557.5, 502.5, 596);
    const summit = p.step >= Ranked.EXCELSIUS_STEP;
    const badge = addRankBadge(this, { x: 0, y: 0, size: 32, step: p.step, depth: 1 }).setPosition(116 - box.x, 0);
    const name = posterText(this, 166 - box.x, -14, p.name.toUpperCase(), { size: 28, ox: 0, max: 210 });
    const bar = this.add.graphics();
    drawMeter(bar, 168 - box.x, 12, 210, 10, summit ? 1 : p.rp / p.rpToClear, rankMetal(p.tierIndex).light);
    const small = (x: number, y: number, s: string): Phaser.GameObjects.Text => {
      const t = this.add.text(x - box.x, y, s, { fontSize: '13px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#ffffff' }).setOrigin(0, 0.5);
      fitText(t, 112);
      return t;
    };
    const flex = addPosterPanel(this, {
      ...box, color: mix(p.tier.color, 0x000000, 0.25), label: '', from: 'left', delay: 100, onClick: () => this.scene.start('RankedScene'),
    });
    flex.add([badge, name, bar, small(390, -14, 'RANKED'), small(390, 17, `${summit ? p.rp.toLocaleString() : `${p.rp}/${p.rpToClear}`} RP   ${p.seriesWins}W ${p.seriesLosses}L`)]);
    this.mosaic.push(flex);
  }

  // ── The crack in the world ──────────────────────────────────────────

  /**
   * Bottom-left: a fissure that appears once Venom's boss form is down, widens as Dream and Justice come home, and opens
   * outright when the Obsidian King falls (which is also what gives Astra; Splice counts too, since he used to give that).
   * Mount Kiri is behind it (`src/mountain/`), and petals blow out. Beaten, it stays, smaller, and can be climbed again.
   */
  private buildCrack(height: number): void {
    if (!PlayerData.isVenomDefeated()) return;
    const ax = 26, ay = height - 30, climb = kiriProgress(), divines = ['dream', 'justice'].filter((id) => PlayerData.isElementUnlocked(id)).length;
    const open = climb.won || climb.begun || PlayerData.isElementUnlocked('astra') || PlayerData.isElementUnlocked('quantum'), size = climb.won ? 48 : open ? 92 : 26 + divines * 16;
    const g = this.add.graphics().setDepth(DEPTH.content + 7); drawCrack(g, ax, ay, size, CRACK_PINK);
    this.tweens.add({ targets: g, alpha: { from: 0.75, to: 1 }, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (!open) return;
    for (let i = 0; i < (climb.won ? 4 : 9); i++) {
      const p = this.add.ellipse(0, 0, 7, 4, i % 3 ? 0xffb9d0 : 0xffffff).setDepth(DEPTH.content + 7), blow = (): void => {
        p.setPosition(ax + Math.random() * size * 0.5, ay - Math.random() * size * 0.5).setAlpha(0).setAngle(Math.random() * 360);
        this.tweens.add({ targets: p, x: p.x + 60 + Math.random() * 110, y: p.y - 40 - Math.random() * 90, angle: p.angle + 260, duration: 2600 + Math.random() * 1800, delay: Math.random() * 1800, ease: 'Sine.easeOut', onComplete: blow });
        this.tweens.add({ targets: p, alpha: { from: 0, to: 0.95 }, duration: 500, hold: 900, yoyo: true, delay: 200 });
      };
      blow();
    }
    const zone = this.add.zone(ax + size * 0.35, ay - size * 0.35, size * 1.6, size * 1.6).setInteractive({ useHandCursor: true }).setDepth(DEPTH.content + 8);
    zone.on('pointerdown', () => {
      this.input.enabled = false; this.cameras.main.fadeOut(900, 255, 225, 236);
      // A climb that has been begun goes on from its last red gate.
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(climb.begun ? 'MountainScene' : 'MountainPickScene', {}));
    });
  }

  /** Sparks lifting off the top of the letterforms, as if the wordmark were still cooling. */
  private buildTitleEmbers(cx: number, cy: number): void {
    const colors = [0xffd27a, 0xffa040, C.ember];
    for (let i = 0; i < 16; i++) {
      const spark = this.add.circle(0, 0, 1.6, colors[i % colors.length], 1).setDepth(DEPTH.content + 3);
      const launch = (): void => {
        const sx = cx + Phaser.Math.Between(-190, 190);
        spark.setPosition(sx, cy + Phaser.Math.Between(-18, 6));
        spark.setAlpha(Phaser.Math.FloatBetween(0.6, 1));
        spark.setScale(Phaser.Math.FloatBetween(0.6, 1.4));
        this.tweens.add({
          targets: spark,
          x: sx + Phaser.Math.Between(-24, 24),
          y: spark.y - Phaser.Math.Between(40, 90),
          alpha: 0, scale: 0.2,
          duration: Phaser.Math.Between(1300, 2600),
          ease: 'Sine.easeOut',
          onComplete: () => { if (spark.active) this.time.delayedCall(Phaser.Math.Between(0, 900), launch); },
        });
      };
      spark.setAlpha(0);
      this.time.delayedCall(Phaser.Math.Between(0, 2400), launch);
    }
  }

  // ── Logo cheat unlock ────────────────────────────────────────────────

  /**
   * Ember→red gradient tracking click progress. Once unlocked the logo only
   * stays red while the cheat profile is loaded — in normal mode it reverts to
   * ember, so the title screen gives nothing away.
   */
  private tintLogo(title: Phaser.GameObjects.Text): void {
    const t = Cheats.isUnlocked()
      ? (Cheats.isCheatMode() ? 1 : 0)
      : Cheats.getLogoProgress();

    const body = mix(LOGO_COLD, LOGO_HOT, t);
    title.setStroke(hex(mix(body, 0x000000, 0.72)), 6);
    title.setShadow(0, 5, hex(mix(body, 0x000000, 0.85)), 14, false, true);
    // Molten fill: white-hot crown, the body colour through the middle, cooling to a deep
    // glow at the feet. The canvas is drawn at logical scale, so stops use logical pixels.
    const grd = title.context.createLinearGradient(0, 0, 0, title.height);
    grd.addColorStop(0.18, hex(mix(body, 0xffffff, 0.82)));
    grd.addColorStop(0.5, hex(mix(body, 0xffffff, 0.28)));
    grd.addColorStop(0.82, hex(mix(body, 0x000000, 0.12)));
    title.setFill(grd);
  }

  private wireLogoClicks(title: Phaser.GameObjects.Text): void {
    // No counter, by design — the reddening is the only tell.
    title.on('pointerdown', () => {
      if (Cheats.isUnlocked()) return;

      const clicks = Cheats.bumpLogoClicks();
      this.tintLogo(title);

      // Squash-and-recover so each click registers physically
      this.tweens.killTweensOf(title);
      title.setScale(1);
      this.tweens.add({ targets: title, scaleX: 1.07, scaleY: 0.93, duration: 60, yoyo: true });

      if (clicks >= Cheats.LOGO_CLICK_TARGET) this.onCheatsUnlocked();
    });
  }

  private onCheatsUnlocked(): void {
    Cheats.unlock();
    const { width, height } = this.scale;

    const flash = this.add.rectangle(width / 2, height / 2, width, height, 0xff0022, 0.55).setDepth(DEPTH.toast - 1);
    this.tweens.add({ targets: flash, alpha: 0, duration: 700, onComplete: () => flash.destroy() });

    showToast(this, 'CHEATS UNLOCKED\nUse the toggle in the bottom-right corner', { accent: C.blood, holdMs: 4000 });
    this.buildCheatToggle(width, height);
  }

  // ── Cheat mode toggle ────────────────────────────────────────────────

  private buildCheatToggle(width: number, height: number): void {
    const on = Cheats.isCheatMode();
    const bx = width - 132;
    const by = height - 34;

    // The label is baked into a small plate so the toggle reads as a control,
    // not a stray switch floating over the footer.
    const plate = this.add.graphics().setDepth(DEPTH.content);
    const accent = on ? C.blood : C.steel;
    drawGlow(plate, bx - 96, by - 18, 192, 36, accent, on ? 0.4 : 0.15, 3, 2.5, 8);

    drawIcon(plate, on ? 'skull' : 'shield', bx - 90, by, 7,
      on ? mix(C.blood, 0xffffff, 0.4) : C.steel);
    this.add.text(bx - 78, by, on ? 'CHEATS' : 'NORMAL', {
      fontSize: '12px', fontFamily: FONT_DISPLAY,
      color: on ? hex(mix(C.blood, 0xffffff, 0.5)) : T.faint,
      letterSpacing: 1,
    }).setOrigin(0, 0.5).setDepth(DEPTH.content + 1);

    addToggle(this, {
      x: bx + 42, y: by, value: on, accent: C.blood,
      onChange: () => this.toggleCheatMode(),
    });

    // Rebuild button — re-maxes the cheat profile after new content is added
    if (on) {
      addIconButton(this, {
        x: bx - 124, y: by, r: 16, iconArt: 'refresh', accent: C.steel, tooltip: 'Rebuild cheat save',
        onClick: () => {
          // A rebuild that cannot reach some content is the one moment anybody would ever
          // notice, so say so here rather than only in the console.
          const gaps = createCheatSave();
          if (gaps.length) {
            showToast(this, `CHEAT SAVE INCOMPLETE\n${gaps.length} gap${gaps.length === 1 ? '' : 's'} — see console`, { accent: C.blood, holdMs: 4000 });
          } else {
            this.scene.restart();
          }
        },
      });
    }
  }

  private toggleCheatMode(): void {
    const goingCheat = !Cheats.isCheatMode();

    // First entry mints the fully-unlocked profile. Later entries reuse it, but a profile
    // minted before some content existed is short of it — so audit and top it up rather
    // than leaving whole realms locked until somebody finds the rebuild button.
    if (goingCheat) {
      if (!Cheats.cheatSaveExists()) createCheatSave();
      else if (verifyCheatSave().length > 0) createCheatSave();
    }

    Cheats.setCheatMode(goingCheat);
    this.scene.restart();
  }
}
