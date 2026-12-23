import Phaser from 'phaser';
import * as Ranked from '../data/RankedData';
import { findElementDef } from '../data/ElementRoster';
import {
  C, DEPTH, FONT_UI, mix, addPosterBackdrop, addPosterButton, addPosterHeader, addPosterPanel, addRosterPhoto, addRosterTile, bakeTiles,
  fitTiles, HEADER_H, LEAN, leanPoints, leanSpan, PosterButton, PosterHeader, posterText, RosterTile,
} from '../ui';
import { Music, Sfx } from '../audio';

const RED = 0xe8213c;

/**
 * Ranked ban phase. The player strikes five elements from the bot's roster; then the
 * bot's five random strikes against the player's own pool are revealed card by card.
 * Both lists ride on to `RankedSelectScene`.
 */
export class RankedBanScene extends Phaser.Scene {
  private bans: string[] = [];
  private tiles = new Map<string, RosterTile>();
  private slots: Phaser.GameObjects.GameObject[] = [];
  private header!: PosterHeader;
  private confirmBtn!: PosterButton;
  private revealing = false;

  constructor() {
    super({ key: 'RankedBanScene' });
  }

  create(): void {
    Music.play('menu');
    this.bans = [];
    this.slots = [];
    this.tiles.clear();
    this.revealing = false;
    const { width, height } = this.scale;

    addPosterBackdrop(this, RED, 0x101020);
    const back = () => { if (!this.revealing) this.scene.start('RankedScene'); };
    this.header = addPosterHeader(this, { title: 'BAN PHASE', sub: '', color: RED, onBack: back });
    this.input.keyboard?.on('keydown-ESC', back);

    // ── The bot's roster ────────────────────────────────────────────
    const roster = Ranked.rankedBotRoster(), barTop = height - 92, top = HEADER_H + 8, gap = 4;
    const { cols, tileW, tileH } = fitTiles(roster.length, width - 90, barTop - top - 8, { max: 104, min: 40, gap, aspect: 0.82 });
    const rows = Math.ceil(roster.length / cols), y0 = top + (barTop - top - rows * (tileH + gap) + gap) / 2 + tileH / 2;
    const made = roster.map((el, i) => {
      const row = Math.floor(i / cols), inRow = Math.min(cols, roster.length - row * cols);
      const x = width / 2 + ((i % cols) - (inRow - 1) / 2) * (tileW + gap) + ((rows - 1) / 2 - row) * (tileH + gap) * LEAN;
      const tile = addRosterTile(this, { id: el.id, name: el.name, color: el.color, x, y: y0 + row * (tileH + gap), w: tileW, h: tileH });
      this.tiles.set(el.id, tile);
      tile.hit.on('pointerover', () => { if (!this.revealing) { this.paint(el.id, true); Sfx.hover(); } });
      tile.hit.on('pointerout', () => this.paint(el.id, false));
      tile.hit.on('pointerdown', () => this.toggle(el.id));
      return tile;
    });
    bakeTiles(this, made);

    // ── The bar: five strikes, and what to do with them ──────────────
    const bar = this.add.graphics().setDepth(DEPTH.panel);
    bar.fillStyle(0x05040a, 0.88); bar.fillRect(0, barTop, width, height - barTop);
    bar.fillStyle(RED, 1); bar.fillRect(0, barTop, width, 3);
    const y = barTop + 47;
    addPosterButton(this, { x: 86, y, w: 136, h: 48, label: 'RANDOM', size: 17, color: 0x55557a, onClick: () => this.fillRandom() });
    addPosterButton(this, { x: 226, y, w: 122, h: 48, label: 'CLEAR', size: 17, color: 0x55557a, quiet: true, onClick: () => { if (this.revealing) return; this.bans = []; this.repaintAll(); } });
    this.confirmBtn = addPosterButton(this, { x: 812, y, w: 262, h: 62, label: 'LOCK BANS', icon: 'lock', size: 25, color: RED, disabled: true, onClick: () => this.confirm() });
    this.repaintAll();
  }

  private paint(id: string, hot: boolean): void {
    const struck = this.bans.includes(id);
    this.tiles.get(id)?.paint({ state: hot ? 'hot' : 'idle', struck, muted: !struck && this.bans.length >= Ranked.RANKED_BAN_COUNT, edge: struck ? C.blood : undefined });
  }

  private toggle(id: string): void {
    if (this.revealing) return;
    const i = this.bans.indexOf(id);
    if (i >= 0) {
      this.bans.splice(i, 1);
      Sfx.play('ui-back');
    } else if (this.bans.length < Ranked.RANKED_BAN_COUNT) {
      this.bans.push(id);
      Sfx.play('ui-equip');
      this.cameras.main.shake(60, 0.002);
    } else {
      Sfx.play('ui-denied');
      return;
    }
    this.repaintAll();
  }

  private fillRandom(): void {
    if (this.revealing) return;
    const pool = Ranked.rankedBotRoster().map((e) => e.id).filter((id) => !this.bans.includes(id));
    while (this.bans.length < Ranked.RANKED_BAN_COUNT && pool.length) {
      const j = Math.floor(Math.random() * pool.length);
      this.bans.push(pool.splice(j, 1)[0]);
    }
    Sfx.play('ui-equip');
    this.repaintAll();
  }

  private repaintAll(): void {
    for (const id of this.tiles.keys()) this.paint(id, false);
    const n = this.bans.length, max = Ranked.RANKED_BAN_COUNT;
    this.header.set('BAN PHASE', n < max ? `Strike ${max - n} more the ${Ranked.getProfile().name} bot may not field.` : 'Lock them in. The bot strikes back.', RED);
    this.confirmBtn.setDisabled(n < max);
    for (const o of this.slots) o.destroy();
    this.slots = this.strikes(this.bans, 484, this.scale.height - 45, 72, 62, DEPTH.content);
  }

  /** A row of small struck-out portraits, with empty places for the bans still to come. */
  private strikes(ids: string[], cx: number, y: number, w: number, h: number, depth: number): Phaser.GameObjects.GameObject[] {
    const g = this.add.graphics().setDepth(depth), over = this.add.graphics().setDepth(depth + 2), photos: ReturnType<typeof addRosterPhoto>[] = [];
    for (let i = 0; i < Ranked.RANKED_BAN_COUNT; i++) {
      const box = { x: cx + (i - (Ranked.RANKED_BAN_COUNT - 1) / 2) * (w + 4), y, w, h }, id = ids[i];
      g.fillStyle(id ? mix(0x0a0812, findElementDef(id)?.color ?? C.steel, 0.5) : 0x15121f, 1); g.fillPoints(leanPoints(box), true, true);
      g.lineStyle(2, id ? C.blood : 0x44405a, 1); g.strokePoints(leanPoints(box), true, true);
      if (!id) continue;
      photos.push(addRosterPhoto(this, id, box.x, y, h - 12, depth + 1));
      const [a, , c] = leanPoints(box, -4);
      over.lineStyle(8, 0x05030a, 1); over.lineBetween(a.x, a.y, c.x, c.y); over.lineStyle(4, C.blood, 1); over.lineBetween(a.x, a.y, c.x, c.y);
    }
    return [g, over, ...photos.map((p) => p.image), bakeTiles(this, photos)];
  }

  // ── The bot's answer ────────────────────────────────────────────────

  private confirm(): void {
    if (this.revealing || this.bans.length < Ranked.RANKED_BAN_COUNT) return;
    this.revealing = true;
    const botBans = Ranked.rollBotBans();
    const playerBans = [...this.bans];
    const { width, height } = this.scale, depth = DEPTH.overlay, floor = 496;

    this.add.rectangle(width / 2, height / 2, width, height, 0x0a0610, 1).setDepth(depth).setInteractive();
    addPosterHeader(this, {
      title: 'THE BOT STRIKES BACK', color: RED, depth: depth + 14,
      sub: botBans.length < Ranked.RANKED_BAN_COUNT ? `Your roster is small. It bans ${botBans.length}.` : 'You cannot play these.',
    });
    if (!botBans.length) posterText(this, width / 2, 280, 'YOU OWN ONE ELEMENT. NOTHING TO BAN.', { size: 28, depth: depth + 2 });

    const n = Math.max(1, botBans.length), w = width / n;
    botBans.forEach((id, i) => {
      const el = findElementDef(id), x0 = i === 0 ? -60 : w * i, x1 = i === n - 1 ? width + 60 : w * (i + 1), box = leanSpan(x0 + 3, x1 - 3, 74, floor);
      const delay = 350 + i * 380, left = Math.max(12, x0 + 14 - (box.y + box.h / 2 - 48 - height / 2) * LEAN);
      const panel = addPosterPanel(this, {
        ...box, color: el?.color ?? C.steel, label: (el?.name ?? id).toUpperCase(), size: 30, depth: depth + 1, from: i % 2 ? 'bottom' : 'top', delay,
        textAt: { x: left - box.x, y: box.h / 2 - 34, ox: 0 }, textW: w - 36,
        fighters: [{ id, scale: Math.min(3.4, w / 58), dx: i === 0 ? 24 : i === n - 1 ? -24 : 0, dy: -20 }],
      });
      this.time.delayedCall(delay, () => Sfx.play('ui-open'));
      this.time.delayedCall(delay + 300, () => {
        const slash = this.add.graphics().setDepth(depth + 6), cx = Phaser.Math.Clamp(box.x, w / 2, width - w / 2), r = Math.min(w * 0.42, 110);
        for (const [t, c] of [[20, 0x05030a], [12, C.blood]]) { slash.lineStyle(t, c, 1); slash.lineBetween(cx - r, box.y - 120, cx + r, box.y + 70); slash.lineBetween(cx + r, box.y - 120, cx - r, box.y + 70); }
        const stamp = posterText(this, cx, box.y + 104, 'BANNED', { size: 26, color: '#ff5c6e', depth: depth + 7 }).setScale(2);
        this.tweens.add({ targets: stamp, scale: 1, duration: 140, ease: 'Cubic.easeIn' });
        panel.portraits[0]?.poke('slam');
        Sfx.play('hit-medium'); this.cameras.main.shake(80, 0.004);
      });
    });

    // Your own strikes, for the record.
    this.add.text(24, 520, 'YOU BANNED', { fontSize: '13px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#ffffff' }).setOrigin(0, 0.5).setDepth(depth + 8);
    this.strikes(playerBans, 214, 576, 72, 62, depth + 8);

    this.time.delayedCall(350 + botBans.length * 380 + 350, () => {
      addPosterButton(this, {
        x: 700, y: 570, w: 470, h: 82, label: 'CHOOSE YOUR ELEMENT', size: 27, color: 0x16a34a, depth: depth + 9,
        onClick: () => this.scene.start('RankedSelectScene', { playerBans, botBans }),
      }).pulse();
    });
  }
}
