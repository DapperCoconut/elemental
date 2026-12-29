import Phaser from 'phaser';
import { CRATES, crateForWin } from '../potions/Crates';
import { DIFFICULTY_PRESETS } from '../entities/NpcOpponent';
import { getCharm } from '../data/charms/CharmDefs';
import { socketsOf } from '../data/charms/Crests';
import { findElementDef } from '../data/ElementRoster';
import { type DuelFormat, formatPay } from '../data/DuelFormats';
import { encounterArena, type EncounterFight, type EncounterFoe, rollFight } from '../data/Encounters';
import { mutationColor, mutationLevel, mutationRewardMult, sortedBuild } from '../data/MutationTree';
import * as PlayerData from '../data/PlayerData';
import { getElementUpgrades, SHARD_REWARDS } from '../data/Upgrades';
import { cardFace } from '../legends/LegendsRun';
import type { Card } from '../legends/LegendsTypes';
import {
  addFighterCard, addPosterBackdrop, addPosterButton, addSectionLabel, addSilhouette, addVsMark, addWell,
  C, DEPTH, fitText, FONT_DISPLAY, FONT_UI, hex, LEAN, leanPoints, leanSpan, mix, posterText, T,
} from '../ui';
import { drawCrest } from '../ui/charms/CrestArt';
import { drawRune, drawSocketHole } from '../ui/charms/RuneArt';
import { CATEGORY_COLOR } from '../ui/charms/Strokes';
import { Music, Sfx } from '../audio';

/** Difficulty colours, Easy to Nightmare; the duel menu's plates use the same ones. */
export const DIFFICULTY_COLORS = [0x22cc44, 0x88cc22, 0xddaa00, 0xee5500, 0xcc0022];

/** Every encounter is launched here, a first meeting and a rematch alike. */
export function startEncounterFight(scene: Phaser.Scene, fight: EncounterFight): void {
  scene.scene.start('ArenaScene', encounterArena(fight));
}

export interface EncounterSceneData {
  playerElement: string;
  difficulty: number;
  mutationLevel: number;
  format?: DuelFormat;
  /** Who the player brought: a tag team's three, or themselves and their 2V2 ally. */
  team?: string[];
  /** Tag team: which of the three is being read up on. Set when one is clicked, which redraws the screen. */
  shown?: number;
  /** A fight already made up: a quest's bounty. */
  fight?: EncounterFight;
}

/** The fight screen: who has been rolled, and everything they are bringing, before the player commits to it. */
export class EncounterScene extends Phaser.Scene {
  private noteTitle!: Phaser.GameObjects.Text;
  private noteBody!: Phaser.GameObjects.Text;
  private foe!: EncounterFoe;
  private fight!: EncounterFight;

  constructor() {
    super({ key: 'EncounterScene' });
  }

  create(data: EncounterSceneData): void {
    Music.play('menu');
    const { width, height } = this.scale;
    const fight = (this.fight = data.fight ?? rollFight(data.playerElement, data.difficulty, data.mutationLevel, data.format ?? 'duel', data.team ?? []));
    const foe = (this.foe = fight.foes?.[data.shown ?? 0] ?? fight.foe), bounty = fight.bounty;
    const el = findElementDef(foe.elementId)!;
    const color = mix(el.color, 0xffffff, 0.15);
    const name = bounty?.id === 'mirror-match' ? 'YOURSELF' : (bounty?.name ?? el.name).toUpperCase();

    const back = (): void => { this.scene.start('MenuScene', { encounterWith: data.playerElement, bounties: !!bounty }); };
    let started = false, shown = false;
    const start = (): void => {
      if (started || !shown) return;
      started = true;
      Sfx.play('ui-equip');
      startEncounterFight(this, fight);
    };
    this.input.keyboard!.on('keydown-ESC', back);
    this.input.keyboard!.on('keydown-ENTER', start);
    const show = (): void => {
      shown = true;
      addPosterBackdrop(this, el.color, findElementDef(data.playerElement)?.color ?? C.steel);
      this.drawVersus(data.playerElement, name, bounty ? `WANTED  ·  ${el.name.toUpperCase()}` : foe.masteryOn ? 'MASTERED CHALLENGER' : 'CHALLENGER');
      this.drawFacts();
      this.drawCrestPanel(color);
      this.drawLoadout(color);
      this.drawNote(color);
      addPosterButton(this, { x: 60, y: 24, w: 88, h: 32, label: 'BACK', size: 14, color: 0x4a4a66, quiet: true, depth: DEPTH.content + 8, onClick: back });
      addPosterButton(this, { x: this.scale.width / 2, y: this.scale.height - 34, w: 420, h: 56, label: 'START FIGHT', icon: 'sword', size: 28, color: 0xe8213c, onClick: start }).pulse();
    };
    if (data.shown === undefined) this.splash(el.color, show); else show();
  }

  // ── The splash: a shape in the dark ────────────────────────────────

  /** "CHALLENGER APPROACHING" over the foe's silhouette. A click or a key gets on with it. */
  private splash(color: number, done: () => void): void {
    const { width, height } = this.scale, { foe } = this, depth = DEPTH.modal;
    const ground = this.add.rectangle(width / 2, height / 2, width, height, mix(color, 0x000000, 0.25), 1).setDepth(depth).setInteractive();
    const rays = this.add.graphics().setDepth(depth + 1).setPosition(width / 2, height / 2 - 30);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2, b = a + Math.PI / 18;
      rays.fillStyle(mix(color, 0xffffff, 0.35), 0.45);
      rays.fillTriangle(0, 0, Math.cos(a) * 900, Math.sin(a) * 900, Math.cos(b) * 900, Math.sin(b) * 900);
    }
    this.tweens.add({ targets: rays, rotation: 0.5, duration: 1700 });
    const shape = addSilhouette(this, width / 2, height / 2 - 40, foe.elementId, foe.masteryOn, 5.4).setDepth(depth + 2);
    const size = shape.scaleX;
    shape.setScale(size * 0.2);
    this.tweens.add({ targets: shape, scale: size, duration: 420, ease: 'Back.easeOut' });
    const band = this.add.graphics().setDepth(depth + 3);
    band.fillStyle(0x05030a, 0.94); band.fillPoints(leanPoints({ x: width / 2, y: 506, w: width + 200, h: 116 }), true, true);
    band.fillStyle(0xffd24a, 1); band.fillRect(0, 446, width, 5); band.fillRect(0, 561, width, 5);
    const text = posterText(this, width / 2 + width, 506, 'CHALLENGER APPROACHING!', { size: 60, max: width - 60, depth: depth + 4, color: '#ffd24a' });
    this.tweens.add({ targets: text, x: width / 2, duration: 300, delay: 160, ease: 'Cubic.easeOut' });
    this.time.delayedCall(170, () => { Sfx.play('boss-intro'); this.cameras.main.shake(160, 0.006); });
    let over = false;
    const finish = (): void => {
      if (over) return;
      over = true;
      this.input.keyboard?.off('keydown', finish);
      for (const o of [ground, rays, shape, band, text]) { this.tweens.killTweensOf(o); o.destroy(); }
      const flash = this.add.rectangle(width / 2, height / 2, width, height, 0xffffff, 0.9).setDepth(DEPTH.toast);
      this.tweens.add({ targets: flash, alpha: 0, duration: 260, onComplete: () => flash.destroy() });
      done();
    };
    ground.on('pointerdown', finish);
    // Escape already leaves the screen; anything else skips the splash.
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => { if (e.key !== 'Escape') finish(); });
    this.time.delayedCall(1450, finish);
  }

  // ── Top: the match-up ──────────────────────────────────────────────

  private drawVersus(playerElement: string, name: string, tag: string): void {
    const { fight } = this;
    if (fight.format === 'tag' || fight.format === 'pair') { this.drawSides(fight); return; }
    const { width } = this.scale, { foe } = this, you = findElementDef(playerElement), el = findElementDef(foe.elementId)!;
    const mastered = PlayerData.isMasteryEnabled(playerElement);
    addFighterCard(this, { ...leanSpan(-90, 477, -8, 200), elementId: playerElement, color: you?.color ?? C.steel, name: you?.name ?? '?', tag: 'YOU', mastered, look: 'right', scale: 2.5, from: 'left' });
    const card = addFighterCard(this, { ...leanSpan(483, width + 90, -8, 200), elementId: foe.elementId, color: el.color, name, tag, mastered: foe.masteryOn, look: 'left', scale: 2.5, skinId: null, from: 'right' });
    card.portrait?.poke('flex');
    addVsMark(this, width / 2 + (320 - 96) * LEAN, 92, 72, DEPTH.content + 6);
  }

  /** More than one a side: a card each. A tag team's foes can be clicked to see what each brings. */
  private drawSides(fight: EncounterFight): void {
    const { width } = this.scale, tag = fight.format === 'tag', team = fight.team ?? [], shown = fight.foes?.indexOf(this.foe) ?? 0;
    const row = (ids: string[], foe: boolean): void => {
      const n = ids.length, x0 = foe ? 483 : 0, w = 477 / n;
      ids.forEach((id, i) => {
        const el = findElementDef(id), first = i === 0, last = i === n - 1;
        const span = leanSpan(!foe && first ? -90 : x0 + w * i + (first ? 0 : 3), foe && last ? width + 90 : x0 + w * (i + 1) - (last ? 0 : 3), -8, 200);
        const lead = foe ? (tag ? i === shown : first) : first;
        addFighterCard(this, {
          ...span, elementId: id, color: lead || !tag || !foe ? el?.color ?? C.steel : mix(el?.color ?? C.steel, 0x0a0812, 0.55), name: el?.name ?? '?',
          tag: tag ? (foe ? `FOE ${i + 1}` : first ? 'YOU START' : `THEN ${i + 1}`) : foe ? (first ? 'CHALLENGER' : 'ITS SECOND') : first ? 'YOU' : 'YOUR ALLY',
          mastered: foe ? (tag ? fight.foes![i].masteryOn : first && this.foe.masteryOn) : (tag || first) && PlayerData.isMasteryEnabled(id),
          look: foe ? 'left' : 'right', scale: tag ? 1.9 : 2.2, skinId: foe || (!tag && !first) ? null : undefined, from: foe ? 'right' : 'left',
        });
        if (!foe || !tag) return;
        this.add.zone(x0 + w * (i + 0.5), 100, w - 8, 196).setDepth(DEPTH.content + 5).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
          if (i === shown) return;
          Sfx.click();
          this.scene.restart({ playerElement: fight.playerElement, difficulty: this.foe.difficulty, mutationLevel: this.foe.mutationLevel, fight, shown: i } satisfies EncounterSceneData);
        });
      });
    };
    row(team, false);
    row(tag ? fight.foes!.map((f) => f.elementId) : [this.foe.elementId, fight.second!], true);
    addVsMark(this, width / 2 + (320 - 96) * LEAN, 70, 60, DEPTH.content + 6);
  }

  /** How strong it is and what beating it pays, in one strip under the match-up. */
  private drawFacts(): void {
    const { width } = this.scale, { foe } = this, rung = DIFFICULTY_COLORS[foe.difficulty - 1], preset = DIFFICULTY_PRESETS[foe.difficulty - 1];
    const g = this.add.graphics().setDepth(DEPTH.content);
    g.fillStyle(0x05040a, 0.9); g.fillRect(0, 204, width, 36);
    g.fillStyle(rung, 1); g.fillPoints(leanPoints({ x: 100, y: 222, w: 210, h: 36 }), true, true);
    posterText(this, 106, 222, preset.label.toUpperCase(), { size: 20, max: 180, depth: DEPTH.content + 1 });
    // The likelier of the crates this foe can drop.
    const label = CRATES[crateForWin(Math.round(SHARD_REWARDS[foe.difficulty - 1] * mutationRewardMult(foe.mutations) * formatPay(this.fight.format)), () => 0.5)].tier.toUpperCase();
    [[320, `${preset.hp} HP`, '#ffffff'], [530, `MUTATION LEVEL ${mutationLevel(foe.mutations)}`, hex(mix(C.verdant, 0xffffff, 0.5))], [800, `WIN  ${label} CRATE`, T.gold]]
      .forEach(([x, s, c]) => posterText(this, x as number, 222, s as string, { size: 18, stroke: 3, color: c as string, depth: DEPTH.content + 1 }));
  }

  // ── Left: the crest ──────────────────────────────────────────────

  private drawCrestPanel(color: number): void {
    const { foe } = this, cx = 146, cy = 396, k = 0.76;
    addWell(this, cx, 380, 256, 264, color);
    const sockets = socketsOf(foe.elementId, foe.masteryOn);
    addSectionLabel(this, { x: cx, y: 264, text: `CREST  ${foe.charms.length}/${sockets.length}`, accent: color, width: 230 });
    const g = this.add.graphics().setDepth(DEPTH.content);
    drawCrest(g, foe.elementId, cx, cy, k, { mastered: foe.masteryOn, ignite: foe.charms.length === sockets.length ? 0.6 : 0 });
    sockets.forEach((s, i) => {
      const x = cx + s.x * k, y = cy + s.y * k, worn = foe.charms.find((c) => c.socket === i);
      drawSocketHole(g, s.category, x, y, 14, CATEGORY_COLOR[s.category]);
      const def = worn && getCharm(worn.id);
      if (!worn || !def) return;
      drawRune(g, def, x, y, 14, { greater: worn.form === 'greater' });
      const hit = this.add.circle(x, y, 18, 0xffffff, 0).setDepth(DEPTH.content + 1).setInteractive();
      this.explain(hit, { kind: 'charm', id: worn.id, form: worn.form });
    });
  }

  // ── Middle and right: upgrades, mastery, focus, then mutations ─────────────────────

  private drawLoadout(color: number): void {
    const { foe } = this, w = 312;
    let left = 294, right = left + w, y = 264;
    for (const x of [450, 782]) addWell(this, x, 380, w + 16, 264, color);
    const heading = (text: string, accent: number): void => {
      addSectionLabel(this, { x: (left + right) / 2, y, text, accent, width: w - 20 });
      y += 20;
    };
    const row = (card: Card, tag: string, x: number, rw: number): void => {
      const face = cardFace({ element: foe.elementId, build: foe }, card);
      const plate = this.add.rectangle(x, y, rw, 26, mix(C.plate, face.color, 0.16)).setOrigin(0, 0)
        .setStrokeStyle(1, mix(face.color, C.line, 0.4)).setDepth(DEPTH.content).setInteractive();
      const cap = this.add.text(x + 8, y + 13, tag, { fontSize: '10px', fontFamily: FONT_DISPLAY, color: hex(mix(face.color, 0xffffff, 0.5)) }).setOrigin(0, 0.5).setDepth(DEPTH.content + 1);
      const name = this.add.text(cap.x + cap.width + 8, y + 13, face.title, { fontSize: '13px', fontFamily: FONT_UI, color: T.bright }).setOrigin(0, 0.5).setDepth(DEPTH.content + 1);
      fitText(name, x + rw - 6 - name.x);
      this.explain(plate, card);
    };

    const total = getElementUpgrades(foe.elementId).length, half = (w - 6) / 2;
    heading(`UPGRADES  ${foe.upgrades.length}/${total}`, C.frost);
    foe.upgrades.forEach((slot, i) => {
      row({ kind: 'upgrade', slot }, slot === 'click' ? 'LMB' : slot.toUpperCase(), left + (i % 2) * (half + 6), half);
      if (i % 2 === 1 || i === foe.upgrades.length - 1) y += 30;
    });
    if (!foe.upgrades.length) { this.none(left, y, w); y += 26; }

    if (foe.masteryOn || foe.focus) {
      y += 17;
      heading(foe.masteryOn && foe.focus ? 'MASTERY AND FOCUS' : foe.masteryOn ? 'MASTERY' : 'FOCUS', C.gold);
      if (foe.masteryOn) { row({ kind: 'mastery' }, '★', left, w); y += 30; }
      if (foe.focus) { row({ kind: 'focus', id: foe.focus }, 'FOCUS', left, w); y += 30; }
    }

    left = 626; right = left + w; y = 264;
    heading(`MUTATIONS  ·  LEVEL ${mutationLevel(foe.mutations)}`, C.verdant);
    const nodes = sortedBuild(foe.mutations), last = 506 - 42;
    if (!nodes.length) this.none(left, y, w);
    let x = left;
    for (const [i, n] of nodes.entries()) {
      const chip = this.add.text(0, 0, `${n.emoji} ${n.name}`, {
        fontSize: '11px', fontFamily: n.capstone ? FONT_DISPLAY : FONT_UI, color: hex(mix(mutationColor(n), 0xffffff, 0.45)),
        backgroundColor: hex(mix(C.plate, mutationColor(n), n.capstone ? 0.3 : 0.14)), padding: { x: 6, y: 3 },
      }).setDepth(DEPTH.content);
      if (x + chip.width > right) { x = left; y += 25; }
      if (y > last) {
        // Out of room: say how many more there are, and list them in the note.
        chip.destroy();
        const rest = nodes.slice(i);
        const more = this.add.text(right, 508, `+${rest.length} more`, { fontSize: '11px', fontFamily: FONT_DISPLAY, color: T.gold })
          .setOrigin(1, 1).setDepth(DEPTH.content).setInteractive();
        more.on('pointerover', () => this.tell('More mutations', C.verdant, rest.map((r) => `${r.emoji} ${r.name}: ${r.desc}`)));
        break;
      }
      chip.setPosition(x, y).setInteractive();
      x += chip.width + 5;
      this.explain(chip, { kind: 'mutation', id: n.id });
    }
  }

  private none(x: number, y: number, w: number): void {
    this.add.text(x + w / 2, y + 10, 'None', { fontSize: '12px', fontFamily: FONT_UI, color: T.dim }).setOrigin(0.5).setDepth(DEPTH.content);
  }

  // ── The note: whatever is being pointed at, explained ──────────────

  private static readonly NOTE = { y: 544, h: 54 };

  private drawNote(color: number): void {
    const { width } = this.scale, { y, h } = EncounterScene.NOTE;
    addWell(this, width / 2, y, width - 36, h, color);
    this.noteTitle = this.add.text(32, y - h / 2 + 5, '', { fontSize: '13px', fontFamily: FONT_DISPLAY, color: T.bright }).setDepth(DEPTH.content);
    this.noteBody = this.add.text(32, y - h / 2 + 21, '', { fontSize: '12px', fontFamily: FONT_UI, color: T.normal, wordWrap: { width: width - 64 } }).setDepth(DEPTH.content);
    this.tell('What it is bringing', color, [
      this.fight.format === 'tag' ? 'Click a foe to see what it brings.' : this.fight.format === 'pair' ? 'All of this is the challenger\'s. Its second brings only its element.' : '',
      'Point at a charm, an upgrade or a mutation to read it.',
    ].filter(Boolean));
  }

  private explain(target: Phaser.GameObjects.GameObject, card: Card): void {
    target.on('pointerover', () => {
      const f = cardFace({ element: this.foe.elementId, build: this.foe }, card);
      this.tell(f.title, f.color, f.lines);
    });
  }

  private tell(title: string, color: number, lines: string[]): void {
    this.noteTitle.setText(title).setColor(hex(mix(color, 0xffffff, 0.5)));
    const body = this.noteBody, room = EncounterScene.NOTE.h - 22;
    let size = 12;
    body.setFontSize(size).setText(lines.join('   ·   '));
    while (body.height > room && size > 9) body.setFontSize(--size);
    if (body.height <= room) return;
    const all = body.getWrappedText();
    for (let k = all.length - 1; k > 0 && body.height > room; k--) body.setText(`${all.slice(0, k).join('\n')}…`);
  }
}
