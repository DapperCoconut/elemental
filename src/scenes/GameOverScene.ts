import { JOURNEYS } from '../invasion/journey/content';
import type { JourneyResult } from '../invasion/journey/JourneyTypes';
import { note } from '../quests/Quests';
import Phaser from 'phaser';
import * as PlayerData from '../data/PlayerData';
import { SHARD_REWARDS } from '../data/Upgrades';
import { CRATES, crateForWin, isleCrate } from '../potions/Crates';
import { type CrateId, giveCrate } from '../potions/PotionSave';
import { corruptWin } from '../potions/VoidCrate';
import { drawCrate } from '../potions/PotionArt';
import { settleVenom } from '../boss/venom/VenomSave';
import { getGiver } from '../quests/QuestData';
import { getSecretMode } from '../data/SecretModes';
import { getUnstableRecipe } from '../data/UnstableRecipes';
import { setProgressLocked } from '../data/ProgressLock';
import {
  C, T, DEPTH, FONT_DISPLAY, FONT_UI, hex, mix, fillDiamond, fitText,
  addPosterBackdrop, addPosterButton, addPosterPanel, leanPoints, leanSpan, posterText, PosterButton,
} from '../ui';
import { Sfx } from '../audio';
import type { EncounterFight } from '../data/Encounters';
import { DIFFICULTY_PRESETS } from '../entities/NpcOpponent';
import { findElementDef } from '../data/ElementRoster';
import { startEncounterFight } from './EncounterScene';

/** One line in the rewards ledger. */
type RewardLine = { icon: string; text: string; color: string; big?: boolean; crate?: CrateId; dark?: boolean };

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameOverScene' });
  }

  create(data: {
    playerWon: boolean;
    difficulty: number;
    /** Who fought, so the winner can pose. The foe is missing when it was not an element. */
    playerElementId?: string;
    enemyElementId?: string;
    rewardMult?: number;
    mode?: string;
    wavesCompleted?: number;
    corruptShardsEarned?: number;
    /** An island journey's end, whichever end it was. */
    journey?: JourneyResult;
    invasionDifficulty?: string;
    /** ArenaScene data to run the same journey again (solo). */
    relaunch?: Record<string, unknown>;
    online?: boolean;
    onlineReason?: string;
    bossHard?: boolean;
    venomChoice?: 'spare' | 'kill';
    /** Set for a fight that came out from under a difficulty plate. */
    secretMode?: string;
    /** Set for a stabilisation bout — the Disgraced Lab's second-tier forge rides on the result. */
    stabilize?: { result: string };
    /** Set for the duel menu's FIGHT: offers a rematch, or the next foe at the same mutation level. */
    encounter?: EncounterFight;
    /** The guided first fight: win or lose, it goes back to the title, where the next doors are open. */
    guide?: boolean;
  }): void {
    const { height } = this.scale;

    // The practice range's progress lock is lowered here, on the far side of
    // ArenaScene's own end-of-fight bookkeeping. This is the last screen every
    // bout passes through, so nothing can leave a profile frozen.
    setProgressLocked(false);

    // No music here on purpose: ArenaScene's victory/defeat sting is still
    // ringing out, and a track starting under it would step on the moment.
    // The reward chime below lands into that silence.
    if (data.playerWon) this.time.delayedCall(900, () => Sfx.play('reward-big'));

    const isInvasion = data.mode === 'invasion';
    const isBoss = data.mode === 'boss';
    const isOnline = !!data.online;

    // ── Venom, under the bench ──────────────────────────────────────
    // The element that was standing at the end is the one that gets the credit: new to the fight it pays in
    // Divine Nuclei, and after that in a crate. The first win of all opens the laboratory.
    const bossHard = isBoss && !!data.bossHard;
    const spoils = isBoss && data.playerWon ? settleVenom(data.playerElementId ?? 'fire', bossHard, data.venomChoice) : null;
    const bossShards = spoils?.first ? (bossHard ? 1200 : 500) : 0;
    if (spoils) {
      note({ on: 'venom', hard: bossHard, as: data.playerElementId ?? 'fire' });
      PlayerData.addShards(bossShards);
    }

    // ── Unstable synthesis ──────────────────────────────────────────
    // The forge's Divine Nucleus went in the moment it was struck. This is where
    // it turns into an element or into nothing — settled on both branches, so a
    // loss cannot leave a forge pending and re-fightable for free.
    const isStabilise = !!data.stabilize;
    const stabiliseRecipe = data.stabilize ? getUnstableRecipe(data.stabilize.result) : null;
    let stabilised = false;
    let forgeLost = false;
    if (isStabilise) {
      // Null means there was nothing pending — a re-entered results screen, or a
      // forge already settled. Neither branch should re-announce itself.
      const settled = PlayerData.resolvePendingUnstable(data.playerWon);
      stabilised = data.playerWon && !!settled;
      if (stabilised) note({ on: 'lab' });
      forgeLost = !data.playerWon && !!settled;
    }

    // ── Secret modes ────────────────────────────────────────────────
    // A mode from under a plate pays a flat purse of its own instead of the
    // difficulty table's, so the number on the button is the number you get.
    // Mutations still multiply it — with none equipped the multiplier is 1, so
    // the advertised figure is exactly what lands.
    const secretMode = getSecretMode(data.secretMode);
    const baseShard = secretMode
      ? (data.playerWon ? secretMode.shardReward : 0)
      : (!isInvasion && !isBoss && !isOnline && data.playerWon) ? SHARD_REWARDS[data.difficulty - 1] : 0;
    // The win is worth what it always was in shards; it is paid as a Treasure Crate that averages that much.
    const worth = Math.round(baseShard * (data.rewardMult ?? 1)), crates: CrateId[] = worth > 0 ? [crateForWin(worth)] : [];
    // An isle put behind you: Silence's husk-killers brew from what is in this, and each isle's holds an element of its own.
    if (data.journey?.escaped) crates.push(isleCrate(data.journey.isle));
    if (spoils?.crate) crates.push(spoils.crate);
    for (const c of crates) giveCrate(c);
    const darkWin = data.playerWon && corruptWin(data.playerElementId, crates[0]);

    // ── Headline ────────────────────────────────────────────────────
    let title: string, subtitle: string, accent: number;
    const j = data.journey, isle = j ? JOURNEYS[j.isle] : undefined;
    const newBest = !!j && PlayerData.recordJourneyBest(j.isle, data.invasionDifficulty ?? 'normal', j.escaped ? j.screens : j.screen);
    if (j && isle) {
      [title, subtitle, accent] = j.escaped
        ? ['ESCAPED', `${isle.name} is behind you.`, C.gold]
        : ['LOST', `${isle.name} kept you, at ${isle.sections[j.section]?.name ?? 'the last'}.`, C.corrupt];
    } else if (isOnline && isInvasion) {
      [title, subtitle, accent] = ['TEAM DOWN', `Waves cleared together: ${data.wavesCompleted ?? 0}`, C.corrupt];
    } else if (isOnline) {
      [title, subtitle, accent] = data.playerWon
        ? ['VICTORY', data.onlineReason ?? 'You beat your rival.', C.gold]
        : ['DEFEATED', data.onlineReason ?? 'Your rival takes this round.', C.frost];
    } else if (data.encounter) {
      const foeName = data.encounter.bounty?.id === 'mirror-match' ? 'Your reflection' : data.encounter.bounty?.name ?? findElementDef(data.encounter.foe.elementId)?.name ?? 'The challenger';
      [title, subtitle, accent] = data.playerWon
        ? [data.encounter.bounty ? 'BOUNTY CLAIMED' : 'VICTORY', data.encounter.format === 'tag' ? 'All three foes are beaten.' : data.encounter.format === 'pair' ? 'Both foes are beaten.' : `${foeName} is beaten.`, C.gold]
        : ['DEFEATED', `${foeName} stands.`, C.frost];
    } else {
      [title, subtitle, accent] = data.playerWon
        ? ['VICTORY', `${findElementDef(data.playerElementId ?? '')?.name ?? 'You'} wins the fight.`, C.gold]
        : ['DEFEATED', `${findElementDef(data.enemyElementId ?? '')?.name ?? 'Your foe'} wins the fight.`, C.frost];
    }

    // ── The winner, on their own colour ─────────────────────────────
    // A loss with nobody to show for it (a horde, a boss) shows the player's fighter, greyed.
    const foeWon = !data.playerWon && !!findElementDef(data.enemyElementId ?? '');
    const posing = findElementDef((foeWon ? data.enemyElementId : data.playerElementId) ?? data.encounter?.playerElement ?? '');
    const splash = posing && (data.playerWon || foeWon) ? posing.color : accent;
    addPosterBackdrop(this, splash, accent);
    if (posing) {
      const box = leanSpan(-140, 430, -10, height + 10), beaten = !data.playerWon && !foeWon;
      const mastered = !foeWon && PlayerData.isMasteryEnabled(posing.id);
      const panel = addPosterPanel(this, {
        ...box, color: posing.color, label: posing.name.toUpperCase(), sub: beaten ? 'BEATEN' : 'WINNER', size: 58, from: 'left', muted: beaten,
        textAt: { x: 26 - box.x, y: box.h / 2 - 92, ox: 0 }, textW: 330,
        fighters: [{ id: posing.id, mastered, scale: 6.2, dx: 66, dy: -30, look: 'right', skinId: foeWon ? null : undefined }],
      });
      if (!beaten) [500, 1500, 3200].forEach((ms, i) => this.time.delayedCall(ms, () => panel.portraits[0]?.poke((['raise', 'flex', 'clap'] as const)[i])));
    }

    // Everything else stands to the right of that leaning edge.
    const L = 500, R = 936, mid = (L + R) / 2;
    const headline = posterText(this, R + 500, 82, title, { size: 82, ox: 1, max: R - L, color: hex(mix(accent, 0xffffff, 0.35)), stroke: 12 });
    this.tweens.add({ targets: headline, x: R, duration: 320, delay: 120, ease: 'Back.easeOut', easeParams: [0.8] });
    const under = this.add.text(R - 6, 140, subtitle, { fontSize: '17px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#ffffff', align: 'right', wordWrap: { width: R - L } }).setOrigin(1, 0.5).setDepth(DEPTH.content);
    if (data.playerWon) this.burstSparks(mid, 82, accent);

    // ── Rewards ledger ──────────────────────────────────────────────
    const lines: RewardLine[] = [];
    if (j && isle) {
      const s = Math.round(j.ms / 1000);
      lines.push({ icon: '🧭', text: j.escaped ? `All ${isle.sections.length} sections, in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `Section ${j.section + 1} of ${isle.sections.length}${newBest ? ',  your furthest yet' : ''}`, color: T.bright, big: true });
      lines.push({ icon: '💀', text: `${j.kills}  put back down`, color: T.normal });
    }

    for (const c of crates) lines.push({ icon: '', crate: c, dark: darkWin && c === crates[0], text: `${darkWin && c === crates[0] ? 'Corrupted ' : ''}${CRATES[c].name}`, color: hex(mix(CRATES[c].color, 0xffffff, 0.5)), big: true });
    if (isInvasion && (data.corruptShardsEarned ?? 0) > 0) {
      lines.push({ icon: '🩸', text: `+${data.corruptShardsEarned}  Corrupt Shards`, color: hex(mix(C.corrupt, 0xffffff, 0.4)) });
    }
    if (bossShards > 0) {
      lines.push({ icon: '💎', text: `+${bossShards}  shards`, color: T.gold, big: true });
    }
    if (spoils?.divine) {
      const el = findElementDef(data.playerElementId ?? '')?.name ?? 'a new element';
      lines.push({ icon: '💠', text: `+${spoils.divine}  Divine Nucle${spoils.divine === 1 ? 'us' : 'i'}  (first win with ${el})`, color: hex(mix(C.corrupt, 0xffffff, 0.55)), big: true });
    }
    if (spoils?.first && !bossHard) {
      lines.push({ icon: '⚰', text: 'DISGRACED LAB OPEN: press SPACE in the Lab', color: hex(mix(C.corrupt, 0xffffff, 0.5)), big: true });
      lines.push({ icon: '📜', text: `${getGiver('venomHard').name} has a second line of quests for you.`, color: T.normal });
    }
    if (bossHard && spoils && data.venomChoice) {
      const spared = data.venomChoice === 'spare';
      lines.push({ icon: spared ? '🌙' : '⚖️', text: `${spared ? 'DREAM' : 'JUSTICE'} is yours`, color: spared ? '#9fb8ff' : '#f0d68a', big: true });
      lines.push({ icon: spared ? '🥼' : '🔨', text: spared ? 'Venom is back at the bench, in white.' : 'Creation has taken over the bench.', color: T.normal });
      if (spoils.first) lines.push({ icon: '♾️', text: 'ENDLESS QUESTS at the Brewing Bench', color: hex(mix(C.verdant, 0xffffff, 0.45)), big: true });
    }
    if (stabilised && stabiliseRecipe) {
      lines.push({
        icon: stabiliseRecipe.resultEmoji,
        text: `${stabiliseRecipe.resultName.toUpperCase()} UNLOCKED — the abstract ${stabiliseRecipe.echoName}, held down and made to keep`,
        color: '#a8f070',
        big: true,
      });
      lines.push({ icon: '🛒', text: 'Its five upgrades are on sale in the Shop.', color: T.faint });
    } else if (forgeLost) {
      lines.push({
        icon: '💠',
        text: 'The forge collapsed. The Divine Nucleus is spent.',
        color: hex(mix(C.blood, 0xffffff, 0.4)),
        big: true,
      });
    }

    // Rows as tall as there is room for: a finale can hand over eight lines at once.
    const top = 172 + (under.height > 24 ? 10 : 0), floor = data.encounter ? 416 : 478, rowH = Math.min(50, (floor - top) / Math.max(1, lines.length));
    lines.forEach((line, i) => {
      const y = top + rowH * (i + 0.5), g = this.add.graphics().setDepth(DEPTH.panel), h = rowH - 5;
      g.fillStyle(0x05040a, 0.82); g.fillPoints(leanPoints({ x: mid, y, w: R - L, h }), true, true);
      g.fillStyle(line.big ? accent : mix(accent, 0x000000, 0.5), 1); g.fillPoints(leanPoints({ x: L + 4, y, w: 8, h }), true, true);
      const icon = this.add.text(L + 32, y, line.icon, { fontSize: line.big ? '21px' : '17px' }).setOrigin(0.5).setDepth(DEPTH.content);
      if (line.crate) drawCrate(g, line.crate, L + 32, y + h * 0.36, h * 0.86, { dark: line.dark });
      const wrap = line.text.length > (line.crate ? 32 : 46) && rowH >= 40;
      const text = this.add.text(L + (line.crate ? 66 : 54), y, line.text, {
        fontSize: wrap ? '13px' : line.big ? '18px' : '15px', fontFamily: line.big ? FONT_DISPLAY : FONT_UI, color: line.color === T.faint ? T.normal : line.color,
        ...(wrap ? { wordWrap: { width: R - L - 74 } } : {}),
      }).setOrigin(0, 0.5).setDepth(DEPTH.content);
      fitText(text, R - L - (line.crate ? 84 : 72));
      for (const o of [g, icon, text]) { const home = o.x; o.x = home + 520; this.tweens.add({ targets: o, x: home, duration: 260, delay: 260 + i * 70, ease: 'Cubic.easeOut' }); }
    });
    if (!lines.length) posterText(this, mid, (top + floor) / 2, 'NO SPOILS THIS TIME', { size: 22, color: T.normal });

    // ── Continue ────────────────────────────────────────────────────
    const goBack = () => {
      if (data.guide) {
        this.scene.start('TitleScene');
      } else if (isOnline) {
        this.scene.start('OnlineLobbyScene');
      } else if (isBoss) {
        this.scene.start('QuestScene', { giver: 'venom' });
      } else if (isStabilise) {
        this.scene.start('DisgracedLabScene');
      } else if (j) {
        this.scene.start('MenuScene', { mode: 'invasion' });
      } else {
        this.scene.start('TitleScene');
      }
    };

    // An island journey can be set out on again in place.
    const again = data.relaunch && j ? data.relaunch : null;
    const retry = () => { if (again) this.scene.start('ArenaScene', again); };

    if (data.encounter) {
      this.addEncounterButtons(data.encounter, mid, goBack);
      return;
    }

    const btnLabel = data.guide ? 'CONTINUE' : isOnline ? 'BACK TO LOBBY'
      : isBoss ? 'BACK TO THE TRAPDOOR'
      : isStabilise ? 'BACK TO THE BENCH'
      : j ? 'BACK TO THE CHART'
      : 'PLAY AGAIN';
    const button = (y: number, h: number, label: string, color: number, onClick: () => void): PosterButton =>
      addPosterButton(this, { x: mid - 10, y, w: R - L - 20, h, label, color, onClick });
    if (again) {
      button(530, 68, 'SET OUT AGAIN', 0xe8213c, retry).pulse();
      button(600, 46, btnLabel, 0x4a4a66, goBack);
    } else button(560, 76, btnLabel, 0xe8213c, goBack).pulse();

    this.input.keyboard!.on('keydown-ESC', goBack);

  }

  /** An encounter's three ways on: the same foe again, a new one at the same difficulty and mutation level, or out. */
  private addEncounterButtons(fight: EncounterFight, x: number, menu: () => void): void {
    const { foe, playerElement, bounty } = fight;
    addPosterButton(this, {
      x, y: 474, w: 426, h: 84, color: 0xe8213c, size: 34, icon: bounty ? 'scroll' : 'sword',
      label: bounty ? 'QUEST BOARD' : 'NEXT FIGHT',
      sub: bounty ? 'Back to the quest givers' : `${DIFFICULTY_PRESETS[foe.difficulty - 1].label}, mutation level ${foe.mutationLevel}`,
      onClick: () => (bounty ? this.scene.start('QuestScene') : this.scene.start('EncounterScene', { playerElement, difficulty: foe.difficulty, mutationLevel: foe.mutationLevel, format: fight.format, team: fight.team })),
    }).pulse();
    addPosterButton(this, { x: x - 116, y: 572, w: 212, h: 62, label: 'REMATCH', sub: fight.format === 'tag' || fight.format === 'pair' ? 'The same foes again' : 'The same foe again', color: 0xc4581c, size: 22, onClick: () => startEncounterFight(this, fight) });
    addPosterButton(this, { x: x + 100, y: 572, w: 212, h: 62, label: 'MAIN MENU', sub: 'ESC', color: 0x4a4a66, size: 22, quiet: true, onClick: menu });
    this.input.keyboard!.on('keydown-ESC', menu);
  }

  /** Diamond shards flung outward from the headline on a win. */
  private burstSparks(cx: number, cy: number, accent: number): void {
    for (let i = 0; i < 26; i++) {
      const a = (Math.PI * 2 * i) / 26 + Math.random() * 0.2;
      const g = this.add.graphics().setDepth(DEPTH.content - 1);
      fillDiamond(g, 0, 0, Phaser.Math.FloatBetween(2.5, 5), mix(accent, 0xffffff, Math.random() * 0.6), 1);
      g.setPosition(cx, cy);
      const dist = Phaser.Math.Between(150, 380);
      this.tweens.add({
        targets: g,
        x: cx + Math.cos(a) * dist,
        y: cy + Math.sin(a) * dist * 0.65,
        alpha: 0,
        scaleX: 0.3, scaleY: 0.3,
        duration: Phaser.Math.Between(700, 1500),
        ease: 'Cubic.easeOut',
        onComplete: () => g.destroy(),
      });
    }
  }
}
