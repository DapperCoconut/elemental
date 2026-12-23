import { JOURNEYS } from '../invasion/journey/content';
import type { JourneyResult } from '../invasion/journey/JourneyTypes';
import { note } from '../quests/Quests';
import Phaser from 'phaser';
import * as PlayerData from '../data/PlayerData';
import * as CP from '../data/CampaignProgress';
import { SHARD_REWARDS } from '../data/Upgrades';
import { getCampaignReward } from '../data/CampaignFights';
import { getEffectiveFightDef } from '../data/CampaignFightsHard';
import { getAnyWorld } from '../data/AbstractWorlds';
import { currentBountySeed } from '../data/Bounties';
import { getSecretMode } from '../data/SecretModes';
import { getUnstableRecipe } from '../data/UnstableRecipes';
import { setProgressLocked } from '../data/ProgressLock';
import {
  C, T, DEPTH, FONT_DISPLAY, FONT_UI, hex, mix, fillDiamond, fitText,
  addPosterBackdrop, addPosterButton, addPosterPanel, leanPoints, leanSpan, posterText, PosterButton,
} from '../ui';
import { maybePlayStory } from './DialogueScene';
import { Sfx } from '../audio';
import type { EncounterFight } from '../data/Encounters';
import { DIFFICULTY_PRESETS } from '../entities/NpcOpponent';
import { findElementDef } from '../data/ElementRoster';
import { startEncounterFight } from './EncounterScene';

type CampaignPayload = {
  slot: 0 | 1 | 2; worldId: string; fightId: string; isChallenge: boolean; hardMode?: boolean;
};

/** One line in the rewards ledger. */
type RewardLine = { icon: string; text: string; color: string; big?: boolean };

/** Killing the Disgraced King. The first clear is the one that pays properly. */
const BOSS_FIRST_CLEAR_SHARDS = 400;
const BOSS_REPEAT_SHARDS = 150;
/** And the thing behind him, which is the end of the game. */
const DEVOURER_FIRST_CLEAR_SHARDS = 1200;
const DEVOURER_REPEAT_SHARDS = 450;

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
    isGauntlet?: boolean;
    mode?: string;
    wavesCompleted?: number;
    corruptShardsEarned?: number;
    /** An island journey's end, whichever end it was. */
    journey?: JourneyResult;
    invasionDifficulty?: string;
    /** ArenaScene data to run the same journey again (solo). */
    relaunch?: Record<string, unknown>;
    campaign?: CampaignPayload;
    bounty?: { key: string; reward: number };
    curseShardMult?: number;
    gauntletElement?: string;
    hardMode?: boolean;
    online?: boolean;
    onlineReason?: string;
    bossHard?: boolean;
    devourerChoice?: 'spare' | 'kill';
    /** Set for a fight that came out from under a difficulty plate. */
    secretMode?: string;
    /** Set for a stabilisation bout — the Disgraced Lab's second-tier forge rides on the result. */
    stabilize?: { result: string };
    /** Set for the duel menu's FIGHT: offers a rematch, or the next foe at the same mutation level. */
    encounter?: EncounterFight;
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
    const isCampaign = !!data.campaign;
    const isOnline = !!data.online;

    // ── The Disgraced King ──────────────────────────────────────────
    // The first kill is what opens his laboratory; every kill after that pays
    // in shards, so the door stays worth walking through.
    const isDevourer = isBoss && !!data.bossHard;
    let labUnlocked = false;
    let bossShards = 0;
    let devourerFirstClear = false;
    if (isBoss && data.playerWon) {
      labUnlocked = PlayerData.markKingDefeated();
      note({ on: 'king' });
      if (isDevourer) {
        // The element itself was already granted by the kit the moment the
        // player chose — this only records the clear and pays the shards.
        devourerFirstClear = PlayerData.markDevourerDefeated(data.devourerChoice ?? 'kill');
        bossShards = devourerFirstClear ? DEVOURER_FIRST_CLEAR_SHARDS : DEVOURER_REPEAT_SHARDS;
      } else {
        bossShards = labUnlocked ? BOSS_FIRST_CLEAR_SHARDS : BOSS_REPEAT_SHARDS;
      }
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

    // ── Bounty payout ───────────────────────────────────────────────
    // Marked against the live board's seed, so a contract cashed on an expired
    // board leaves nothing behind and cannot be claimed twice on this one.
    let divineEarned = 0;
    if (data.bounty && data.playerWon && !PlayerData.isBountyCompleted(data.bounty.key)) {
      divineEarned = data.bounty.reward;
      PlayerData.addDivineNuclei(divineEarned);
      PlayerData.markBountyCompleted(data.bounty.key, currentBountySeed());
      note({ on: 'contract' });
    }

    // ── Secret modes ────────────────────────────────────────────────
    // A mode from under a plate pays a flat purse of its own instead of the
    // difficulty table's, so the number on the button is the number you get.
    // Mutations still multiply it — with none equipped the multiplier is 1, so
    // the advertised figure is exactly what lands.
    const secretMode = getSecretMode(data.secretMode);
    const baseShard = secretMode
      ? (data.playerWon ? secretMode.shardReward : 0)
      : (!isInvasion && !isBoss && !isCampaign && !isOnline && data.playerWon) ? SHARD_REWARDS[data.difficulty - 1] : 0;
    const shardsEarned = Math.round(baseShard * (data.rewardMult ?? 1));
    if (shardsEarned > 0) {
      PlayerData.addShards(shardsEarned);
    }

    // Mark campaign progress on win and award currencies. The payout is the same
    // figure the fight briefing promised — both sides call getCampaignReward().
    let keysEarned = 0;
    let sparksEarned = 0;
    let campaignHardMode = false;
    // Worlds opened by this win — the five fights are the gate, not the challenge.
    let worldsOpened: string[] = [];
    /** Set only on the run that first pulls Quantum out of the Amalgam. */
    let quantumFirstUnlock = false;
    if (isCampaign && data.playerWon && data.campaign) {
      const c = data.campaign;
      note({ on: 'adventure', big: c.isChallenge });
      campaignHardMode = !!c.hardMode;
      const reward = getCampaignReward(c.worldId, c.fightId, c.isChallenge, campaignHardMode);
      if (c.isChallenge) {
        CP.markChallengeCompleted(c.slot, c.worldId);
        // The sealed 43rd element, behind the thing that was wearing all the others. Granted
        // on the profile rather than the slot: elements are account-wide, and a finale clear
        // on any save is a clear. `unlockElement` is idempotent, so replays are free.
        if (c.worldId === CP.AMALGAM_WORLD_ID) {
          quantumFirstUnlock = !PlayerData.isElementUnlocked('quantum');
          PlayerData.unlockElement('quantum');
        }
      } else {
        const wasAlreadyWon = CP.isFightCompleted(c.slot, c.worldId, c.fightId);
        CP.markFightCompleted(c.slot, c.worldId, c.fightId);
        if (!wasAlreadyWon && CP.areFightsCleared(c.slot, c.worldId)) {
          worldsOpened = CP.getUnlockedChildWorlds(c.slot, c.worldId)
            .flatMap((id) => { const w = getAnyWorld(id); return w ? [w.name] : []; });
        }
      }
      if (reward.keys > 0) {
        CP.addKeys(c.slot, reward.keys);
        keysEarned = reward.keys;
      }
      CP.addSparks(c.slot, reward.sparks);
      sparksEarned = reward.sparks;
    }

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
    } else if (data.isGauntlet && !data.playerWon) {
      [title, subtitle, accent] = ['GAUNTLET FAILED', 'Your run has ended.', C.blood];
    } else if (isCampaign && data.campaign) {
      // Campaign results name the bout that was won or lost, so a run reads as a story.
      const boutName = getEffectiveFightDef(data.campaign.fightId, !!data.campaign.hardMode)?.name;
      const hardTag = data.campaign.hardMode ? '  ·  HARD MODE' : '';
      [title, subtitle, accent] = data.playerWon
        ? ['VICTORY', boutName ? `${boutName} cleared${hardTag}` : 'The world bends a little further.', C.gold]
        : ['DEFEATED', boutName ? `${boutName} holds${hardTag}` : 'The world holds. Try again.', C.frost];
    } else if (data.encounter) {
      const foeName = data.encounter.bounty?.id === 'mirror-match' ? 'Your reflection' : data.encounter.bounty?.name ?? findElementDef(data.encounter.foe.elementId)?.name ?? 'The challenger';
      [title, subtitle, accent] = data.playerWon
        ? [data.encounter.bounty ? 'BOUNTY CLAIMED' : 'VICTORY', `${foeName} is beaten.`, C.gold]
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

    if (shardsEarned > 0) {
      const multLabel = (data.rewardMult ?? 1) > 1 ? `   ×${data.rewardMult!.toFixed(2)} bonus` : '';
      lines.push({ icon: '💎', text: `+${shardsEarned}  shards${multLabel}`, color: T.gold, big: true });
    }
    if (sparksEarned > 0) {
      const hardLabel = campaignHardMode ? '   ×1.75 HARD MODE' : '';
      lines.push({ icon: '⚡', text: `+${sparksEarned}  Sparks${hardLabel}`, color: '#7cf5d8', big: true });
    }
    if (keysEarned > 0) {
      lines.push({ icon: '🗝️', text: `+${keysEarned}  Key${keysEarned === 1 ? '' : 's'}`, color: T.gold });
    }
    if (isInvasion && (data.corruptShardsEarned ?? 0) > 0) {
      lines.push({ icon: '🩸', text: `+${data.corruptShardsEarned}  Corrupt Shards`, color: hex(mix(C.corrupt, 0xffffff, 0.4)) });
    }
    if (bossShards > 0) {
      lines.push({ icon: '💎', text: `+${bossShards}  shards`, color: T.gold, big: true });
    }
    if (labUnlocked) {
      lines.push({
        icon: '⚰',
        text: 'DISGRACED LABORATORY UNLOCKED — press SPACE in the Lab',
        color: hex(mix(C.corrupt, 0xffffff, 0.5)),
        big: true,
      });
    }
    if (isDevourer && data.playerWon && data.devourerChoice) {
      const spared = data.devourerChoice === 'spare';
      lines.push({
        icon: spared ? '🌙' : '⚖️',
        text: `${spared ? 'DREAM' : 'JUSTICE'} UNLOCKED — a new element, ${spared ? 'from what it was dreaming' : 'from what it owed'}`,
        color: spared ? '#9fb8ff' : '#f0d68a',
        big: true,
      });
      lines.push({
        icon: '🔒',
        text: 'Its abilities are not built yet — the element is yours, the kit comes later.',
        color: T.faint,
      });
      if (devourerFirstClear) {
        lines.push({
          icon: '☠',
          text: 'THE DEVOURER OF KINGS — first clear',
          color: hex(mix(C.blood, 0xffffff, 0.45)),
          big: true,
        });
      }
    }
    if (quantumFirstUnlock) {
      lines.push({
        icon: '⚛️',
        text: 'QUANTUM UNLOCKED — the sealed element, from behind what was wearing the others',
        color: '#7df9ff',
        big: true,
      });
      lines.push({
        icon: '🔗',
        text: 'It has no abilities of its own. Bond two elements to it in the Entanglement Lab.',
        color: T.faint,
      });
    }
    if (stabilised && stabiliseRecipe) {
      lines.push({
        icon: stabiliseRecipe.resultEmoji,
        text: `${stabiliseRecipe.resultName.toUpperCase()} UNLOCKED — the abstract ${stabiliseRecipe.echoName}, held down and made to keep`,
        color: '#a8f070',
        big: true,
      });
      lines.push({
        icon: '🔒',
        text: 'Its five upgrades are locked behind its own Corrupt world — one per fight, from the second on.',
        color: T.faint,
      });
    } else if (forgeLost) {
      lines.push({
        icon: '💠',
        text: 'The forge collapsed. The Divine Nucleus is spent.',
        color: hex(mix(C.blood, 0xffffff, 0.4)),
        big: true,
      });
    }
    if (divineEarned > 0) {
      lines.push({
        icon: '💠',
        text: `+${divineEarned}  Divine Nucle${divineEarned === 1 ? 'us' : 'i'} — bounty claimed`,
        color: hex(mix(C.corrupt, 0xffffff, 0.55)),
        big: true,
      });
    }
    if (worldsOpened.length > 0) {
      lines.push({
        icon: '🗺️',
        text: `World${worldsOpened.length === 1 ? '' : 's'} opened — ${worldsOpened.join(', ')}`,
        color: hex(mix(C.gold, 0xffffff, 0.3)),
      });
    }

    // Rows as tall as there is room for: a finale can hand over eight lines at once.
    const top = 172 + (under.height > 24 ? 10 : 0), floor = data.encounter ? 416 : 478, rowH = Math.min(50, (floor - top) / Math.max(1, lines.length));
    lines.forEach((line, i) => {
      const y = top + rowH * (i + 0.5), g = this.add.graphics().setDepth(DEPTH.panel), h = rowH - 5;
      g.fillStyle(0x05040a, 0.82); g.fillPoints(leanPoints({ x: mid, y, w: R - L, h }), true, true);
      g.fillStyle(line.big ? accent : mix(accent, 0x000000, 0.5), 1); g.fillPoints(leanPoints({ x: L + 4, y, w: 8, h }), true, true);
      const icon = this.add.text(L + 32, y, line.icon, { fontSize: line.big ? '21px' : '17px' }).setOrigin(0.5).setDepth(DEPTH.content);
      const wrap = line.text.length > 46 && rowH >= 40;
      const text = this.add.text(L + 54, y, line.text, {
        fontSize: wrap ? '13px' : line.big ? '18px' : '15px', fontFamily: line.big ? FONT_DISPLAY : FONT_UI, color: line.color === T.faint ? T.normal : line.color,
        ...(wrap ? { wordWrap: { width: R - L - 74 } } : {}),
      }).setOrigin(0, 0.5).setDepth(DEPTH.content);
      fitText(text, R - L - 72);
      for (const o of [g, icon, text]) { const home = o.x; o.x = home + 520; this.tweens.add({ targets: o, x: home, duration: 260, delay: 260 + i * 70, ease: 'Cubic.easeOut' }); }
    });
    if (!lines.length) posterText(this, mid, (top + floor) / 2, 'NO SPOILS THIS TIME', { size: 22, color: T.normal });

    // ── Continue ────────────────────────────────────────────────────
    const goBack = () => {
      if (isOnline) {
        this.scene.start('OnlineLobbyScene');
      } else if (isBoss) {
        // Back to the door itself — 999 clamps to the last shop page.
        this.scene.start('ShopScene', { page: 999 });
      } else if (data.bounty) {
        this.scene.start('DisgracedLabScene', { tab: 'bounties' });
      } else if (isStabilise) {
        this.scene.start('DisgracedLabScene', { tab: 'synthesis' });
      } else if (data.campaign?.worldId === 'amalgam') {
        // The finale has no world of its own — its pit is in Ruin Town's square.
        this.scene.start('CampaignWorldScene', { worldId: 'ruin', slotIdx: data.campaign.slot });
      } else if (data.campaign) {
        this.scene.start('CampaignWorldScene', {
          worldId: data.campaign!.worldId,
          slotIdx: data.campaign!.slot,
        });
      } else if (j) {
        this.scene.start('MenuScene', { mode: 'invasion' });
      } else {
        this.scene.start('TitleScene');
      }
    };

    // A lost campaign bout offers a one-click rematch — walking back through the
    // world map to retry the fight you just lost is pure friction.
    // Only scripted bouts can be retried in place — invasion and gauntlet runs are
    // re-entered from their own nodes.
    const again = data.relaunch && j ? data.relaunch : null;
    const canRetry = !!again || (isCampaign && !data.playerWon && !!data.campaign && !data.isGauntlet && !isInvasion);
    const retry = () => {
      if (again) { this.scene.start('ArenaScene', again); return; }
      const c = data.campaign!;
      this.scene.start('CampaignFightMenuScene', {
        worldId: c.worldId,
        nodeId: c.fightId,
        isChallenge: c.isChallenge,
        kind: c.isChallenge ? 'challenge' : 'fight',
        slotIdx: c.slot,
        hardMode: !!c.hardMode,
      });
    };

    if (data.encounter) {
      this.addEncounterButtons(data.encounter, mid, goBack);
      return;
    }

    const btnLabel = isOnline ? 'BACK TO LOBBY'
      : isBoss ? 'BACK TO THE DOOR'
      : data.bounty ? 'BACK TO CONTRACTS'
      : isStabilise ? 'BACK TO THE BENCH'
      : data.campaign ? 'BACK TO WORLD'
      : j ? 'BACK TO THE CHART'
      : 'PLAY AGAIN';
    const button = (y: number, h: number, label: string, color: number, onClick: () => void): PosterButton =>
      addPosterButton(this, { x: mid - 10, y, w: R - L - 20, h, label, color, onClick });
    if (canRetry) {
      button(530, 68, again ? 'SET OUT AGAIN' : 'RETRY', 0xe8213c, retry).pulse();
      button(600, 46, btnLabel, 0x4a4a66, goBack);
    } else button(560, 76, btnLabel, 0xe8213c, goBack).pulse();

    this.input.keyboard!.on('keydown-ESC', goBack);

    // A freed Sovereign gets the last word — once, on the first clear.
    if (isCampaign && data.playerWon && data.campaign?.isChallenge) {
      this.time.delayedCall(600, () => {
        maybePlayStory(this, data.campaign!.slot, `boss-post:${data.campaign!.worldId}`);
      });
    }
  }

  /** An encounter's three ways on: the same foe again, a new one at the same difficulty and mutation level, or out. */
  private addEncounterButtons(fight: EncounterFight, x: number, menu: () => void): void {
    const { foe, playerElement, bounty } = fight;
    addPosterButton(this, {
      x, y: 474, w: 426, h: 84, color: 0xe8213c, size: 34, icon: bounty ? 'scroll' : 'sword',
      label: bounty ? 'QUEST BOARD' : 'NEXT FIGHT',
      sub: bounty ? 'Back to the quest givers' : `${DIFFICULTY_PRESETS[foe.difficulty - 1].label}, mutation level ${foe.mutationLevel}`,
      onClick: () => (bounty ? this.scene.start('QuestScene') : this.scene.start('EncounterScene', { playerElement, difficulty: foe.difficulty, mutationLevel: foe.mutationLevel })),
    }).pulse();
    addPosterButton(this, { x: x - 116, y: 572, w: 212, h: 62, label: 'REMATCH', sub: 'The same foe again', color: 0xc4581c, size: 22, onClick: () => startEncounterFight(this, fight) });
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
