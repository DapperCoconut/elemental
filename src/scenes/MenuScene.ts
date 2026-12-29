import { renderJourneyChart } from '../ui/JourneyChart';
import Phaser from 'phaser';
import { DIFFICULTY_PRESETS } from '../entities/NpcOpponent';
import { SHARD_REWARDS } from '../data/Upgrades';
import { chosenMutations, mutationColor, mutationLevel, mutationRewardMult, rollMutations, sortedBuild } from '../data/MutationTree';
import { openMutationTree } from '../ui/MutationTreeView';
import * as PlayerData from '../data/PlayerData';
import { applyKonamiCheat } from '../data/CheatSave';
import { focusLabel, rollNpcFocus } from '../data/Focuses';
import { buildNpcLoadout } from '../data/NpcLoadout';
import { INVASION_DIFFICULTIES, InvasionDifficultyId } from '../invasion/InvasionKit';
import { elementsUsed, VENOM_PAY } from '../boss/venom/VenomSave';
import { CRATES } from '../potions/Crates';
import { TagTeamState, freshVenomTagTeam } from '../data/FightFormats';
import { DUEL_FORMATS, type DuelFormat, formatPay } from '../data/DuelFormats';
import {
  SECRET_MODES, SCREWS_PER_PLATE, SecretModeDef, SecretModeId,
  secretModeForDifficulty, getSecretMode, freshSecretTag,
} from '../data/SecretModes';
import { SECRET_MAPS, SecretMapId } from '../data/SecretMaps';
import { setProgressLocked } from '../data/ProgressLock';
import { ENCOUNTER_TIERS, MAX_ENCOUNTER_LEVEL } from '../data/Encounters';
import { DIFFICULTY_COLORS as DIFF_COLORS } from './EncounterScene';
import { hasForbiddenKey, openBounties } from '../quests/Quests';
import { bountyFight } from '../quests/BountyFoes';
import { drawBountyPosters } from '../ui/quests/BountyPosters';
import { getUnstableRecipe } from '../data/UnstableRecipes';

import { ElementDef, findElementDef } from '../data/ElementRoster';
import {
  C, T, DEPTH, FONT_DISPLAY, FONT_UI, hex, mix, addSlider, addSectionLabel, addWell, ElementPanels, renderElementGrid,
  addDial, addFighterCard, addPosterBackdrop, addPosterButton, addPosterHeader, addPosterPanel, addVsMark, leanSpan, type PosterButton, PosterHeader, posterText,
} from '../ui';
import { paintMap } from '../ui/MapArt';
import { Music, Sfx } from '../audio';


// WWSSADADBA (Konami-style, using WASD mapping: W=Up S=Down A=Left D=Right then B A)
const KONAMI_SEQUENCE = ['W','W','S','S','A','D','A','D','B','A'];

/** What FIGHT was last set to, so coming back to it finds it as it was. Not saved. */
const encounterSetup: { difficulty: number; level: number; format: DuelFormat } = { difficulty: 2, level: 5, format: 'duel' };

/** What a difficulty's name and numbers do not say. */
const DIFF_DESCRIPTIONS = [
  'Misses often, rarely casts',
  'Some misses, some casts',
  'Accurate, uses its full kit, dodges',
  'Very accurate, dodges actively',
  'Perfect aim, fastest, never stops dodging',
];

/** How many elements a Tag Team side fields. */
const TAG_TEAM_SIZE = 3;

/** The rung a stabilisation bout is fought at. Expert — see `DIFFICULTY_PRESETS`. */
const STABILISE_DIFFICULTY = 4;

export class MenuScene extends Phaser.Scene {
  private selectionPhase:
    | 'player' | 'enemy' | 'difficulty'
    // A plain duel asks FIGHT or CUSTOM once the player has an element. FIGHT needs only a mutation level.
    | 'encounterChoice' | 'encounterSetup' | 'questBounty'
    // A 2V2's ally, picked after either set-up screen.
    | 'partner'
    // Secret-mode follow-ups, each entered from the difficulty screen.
    | 'duoEnemy' | 'teamPlayer' | 'teamEnemy' | 'mapSelect' = 'player';
  private playerChoice: string | null = null;
  private enemyChoice: string | null = null;
  private elemPage = 0;
  /** The secret mode being loaded out, while its extra picks are being made. */
  private pendingSecret: SecretModeId | null = null;
  /** The set-up screen a 2V2 or tag team's extra picks were entered from, and go back to. */
  private setupPhase: 'encounterSetup' | 'difficulty' = 'encounterSetup';
  /** 2V2: the bot fighting beside the player. */
  private partnerChoice: string | null = null;
  /** Tag Team benches, built up over the two team phases. */
  private teamPlayer: string[] = [];
  private teamEnemy: string[] = [];
  private isInvasion = false;
  /**
   * The Venom boss reuses this screen rather than carrying its own
   * element picker — masteries, skins, focuses and the info panels all live here,
   * and a secret fight should still be loaded out like any other.
   */
  private isBoss = false;
  /** The hard mode, by the Forbidden Key. */
  private isBossHard = false;
  /**
   * Venom's tag-team run: three elements, two switches. Present from the
   * first pick onward, and handed back here by ArenaScene every time an element
   * falls — carrying the elements already burned and the body it is in.
   */
  private bossTag: TagTeamState | null = null;
  /**
   * The unstable forge this visit is here to settle, read off the save rather
   * than passed in — the Disgraced Lab records it before it sends us here, so a
   * reload cannot lose track of a nucleus that has already been spent.
   */
  private stabilize: PlayerData.PendingUnstableForge | null = null;
  private invasionDifficultyId: InvasionDifficultyId = 'normal';
  /** The isle to escape from. */
  private invasionIsle = 'fire';
  /** The party, bots included, 1–4. */
  private invasionParty = 4;

  /** The info / mastery / customize / dictionary overlays behind the element cards. */
  private panels!: ElementPanels;

  private phaseObjects: Phaser.GameObjects.GameObject[] = [];
  /** Closes the full-screen mutation tree, while it is open. */
  private closeTree: (() => void) | null = null;
  private header!: PosterHeader;
  private konamiBuffer: string[] = [];

  constructor() {
    super({ key: 'MenuScene' });
  }

  create(data?: { mode?: string; hard?: boolean; tagTeam?: TagTeamState; /** Back from the fight screen: the element already picked. */ encounterWith?: string; /** …and it was a quest bounty being looked at. */ bounties?: boolean }): void {
    Music.play('menu');
    // Backing out of the practice range comes through here. Lowering the lock on
    // the way past means nothing can strand a profile with its progress frozen.
    setProgressLocked(false);
    this.isInvasion = data?.mode === 'invasion';
    this.isBoss = data?.mode === 'boss';
    // Guarded rather than trusted: the door is the only way in, but a stale
    // scene payload must never open hard mode for a save that has not earned it.
    this.isBossHard = this.isBoss && data?.hard === true && hasForbiddenKey();
    // Absent on the way in through the door, present on every tag-in after a fall.
    this.bossTag = this.isBoss ? (data?.tagTeam ?? null) : null;
    this.stabilize = data?.mode === 'stabilize' ? PlayerData.getPendingUnstable() : null;
    this.invasionDifficultyId = 'normal';
    chosenMutations.clear();
    this.closeTree = null;
    this.selectionPhase = 'player';
    this.playerChoice = null;
    this.enemyChoice = null;
    this.elemPage = 0;
    this.phaseObjects = [];
    this.pendingSecret = null;
    this.partnerChoice = null;
    this.teamPlayer = [];
    this.teamEnemy = [];

    if (data?.encounterWith) {
      this.playerChoice = data.encounterWith;
      this.selectionPhase = data.bounties ? 'questBounty' : 'encounterSetup';
    }

    // A stabilisation walks straight into the bench picker: the far side is
    // already decided (it is the three things that came off the forge), so the
    // only question left is which three of yours go and hold them down.
    if (this.stabilize) {
      this.teamEnemy = [...this.stabilize.ingredients];
      this.selectionPhase = 'teamPlayer';
    }

    const { width, height } = this.scale;
    const cx = width / 2;

    // Rebuilt every entry: the overlays hold display-list handles, and a scene
    // restart has already destroyed the ones a previous visit was holding.
    this.panels = new ElementPanels(this, () => this.renderPhase(width, height, cx));

    // ── Persistent chrome ──────────────────────────────────────────
    const sceneAccent = this.isInvasion || this.isBoss ? C.corrupt
      : this.stabilize ? 0x7cc93d
      : 0xe8213c;
    this.sceneAccent = sceneAccent;
    addPosterBackdrop(this, sceneAccent, this.isBoss ? 0x101020 : 0x5b21b6);
    this.header = addPosterHeader(this, { title: '', color: sceneAccent, onBack: () => this.goBack() });
    this.controls = this.add.text(cx, height - 11, 'WASD move   ·   LMB / E / R / F / Q abilities   ·   SPACE dodge', {
      fontSize: '12px', fontFamily: FONT_UI, color: T.normal,
    }).setOrigin(0.5).setDepth(DEPTH.content);

    // Esc: close mutation info overlay, then element info overlay, then go back
    this.input.keyboard!.on('keydown-ESC', () => {
      if (this.closeTree) {
        this.closeTree();
      } else if (this.panels.isOpen()) {
        this.panels.closeElementInfo();
      } else {
        this.goBack();
      }
    });

    // Konami sequence listener (WWSSADADBA → currencies, abstract elements)
    this.konamiBuffer = [];
    this.input.keyboard!.on('keydown', (evt: KeyboardEvent) => {
      this.konamiBuffer.push(evt.key.toUpperCase());
      if (this.konamiBuffer.length > KONAMI_SEQUENCE.length) this.konamiBuffer.shift();
      if (this.konamiBuffer.join('') === KONAMI_SEQUENCE.join('')) {
        // Shared with TitleScene so both entry points grant the same thing.
        applyKonamiCheat();
        this.renderPhase(width, height, cx);
      }
    });

    this.renderPhase(width, height, cx);
  }

  private sceneAccent = 0xe8213c;
  /** How to play, along the foot of the screens where a fight is set up. */
  private controls!: Phaser.GameObjects.Text;

  private renderPhase(width: number, height: number, cx: number): void {
    for (const obj of this.rewardsPanelDynObjects) {
      if (obj.active) (obj as Phaser.GameObjects.GameObject & { destroy(): void }).destroy();
    }
    this.rewardsPanelDynObjects = [];
    for (const obj of this.phaseObjects) {
      if (obj.active) (obj as Phaser.GameObjects.GameObject & { destroy(): void }).destroy();
    }
    this.phaseObjects = [];

    this.controls.setVisible(!this.isInvasion && !this.isBoss && (this.selectionPhase === 'difficulty' || this.selectionPhase === 'encounterSetup'));

    if (this.selectionPhase === 'difficulty' && this.isInvasion) {
      const playerEl = findElementDef(this.playerChoice ?? '');
      this.renderInvasionStartPhase(width, height, cx, playerEl);
    } else if (this.selectionPhase === 'difficulty' && this.isBoss) {
      this.renderBossStartPhase(height, findElementDef(this.playerChoice ?? ''));
    } else if (this.selectionPhase === 'difficulty') {
      this.renderDifficultyPhase(width, height, cx);
    } else if (this.selectionPhase === 'mapSelect') {
      this.renderMapSelectPhase(width, height, cx);
    } else if (this.selectionPhase === 'encounterChoice') {
      this.renderEncounterChoicePhase(width, height, cx);
    } else if (this.selectionPhase === 'encounterSetup') {
      this.renderEncounterSetupPhase(cx);
    } else if (this.selectionPhase === 'questBounty') {
      this.renderQuestBountyPhase(width, cx);
    } else {
      this.renderElementPhase(width, height, cx);
    }
  }

  private renderElementPhase(width: number, height: number, cx: number): void {
    const isPlayerPhase = this.selectionPhase === 'player' || this.selectionPhase === 'teamPlayer' || this.selectionPhase === 'partner';
    const partnering = this.selectionPhase === 'partner', pairing = partnering || (this.selectionPhase === 'duoEnemy' && !this.pendingSecret);
    // Secret-mode phases pick several elements, so the grid's "already taken"
    // list and the heading both come from whichever bench is being filled.
    const secret = getSecretMode(this.pendingSecret);
    const bench = this.selectionPhase === 'teamPlayer' ? this.teamPlayer
      : this.selectionPhase === 'teamEnemy' ? this.teamEnemy
      : null;

    const nameOf = (id: string): string => findElementDef(id)?.name ?? id;
    // Mid-run the door is a tag-in, not a start: say so, and how many switches are left.
    const tagIn = !!this.bossTag && this.bossTag.usedElements.length > 0;
    const picked = bench?.length ? `: ${bench.map(nameOf).join(', ')}` : '';
    const [title, sub] = this.stabilize
      ? ['STABILISATION', `${getUnstableRecipe(this.stabilize.result)?.resultName ?? this.stabilize.result}. Your bench ${this.teamPlayer.length}/${TAG_TEAM_SIZE}${picked}. Against ${this.teamEnemy.map(nameOf).join(', ')}, on Expert.`]
      : bench ? [this.selectionPhase === 'teamPlayer' ? 'YOUR BENCH' : 'THEIR SIDE', `${secret?.name ?? 'TAG TEAM'}  ${bench.length}/${TAG_TEAM_SIZE}${picked}`]
      : partnering ? ['CHOOSE YOUR ALLY', 'A bot wearing this element fights beside you.']
      : this.selectionPhase === 'duoEnemy' ? ['SECOND FOE', `Already facing ${nameOf(this.enemyChoice ?? '')}.`]
      : !isPlayerPhase ? ['CHOOSE YOUR FOE', '']
      : tagIn ? ['TAG IN', `${this.bossTag!.pledgesLeft ?? 0} switches left. It kept every wound.`]
      : this.isInvasion ? ['INVASION', 'Choose your element']
      : this.isBoss ? [this.isBossHard ? 'THE FORBIDDEN KEY' : 'THE TRAPDOOR', 'Choose your element']
      : ['CHOOSE YOUR ELEMENT', ''];
    this.header.set(title, sub, isPlayerPhase ? this.sceneAccent : 0xd11f38);

    // Whoever already stands in the far corner of the match-up.
    const other = !isPlayerPhase ? { elementId: this.playerChoice }
      : this.isInvasion || this.isBoss ? null
      : this.stabilize ? { elementId: this.teamEnemy[0] ?? null }
      : { elementId: this.selectionPhase === 'teamPlayer' || partnering ? this.enemyChoice : null };

    this.phaseObjects.push(...renderElementGrid(this, {
      page: this.elemPage,
      accent: isPlayerPhase ? this.sceneAccent : 0xd11f38,
      side: isPlayerPhase ? 'player' : 'enemy',
      other,
      panels: this.panels,
      onPageChange: (pg) => { this.elemPage = pg; this.renderPhase(width, height, cx); },
      onSelect: (id) => this.handleElementClick(id, width, height, cx),
      // Tag team: an element fights Venom at most once per run. Burned ones
      // stay on the board, greyed, so the roster you have left is legible.
      lockedLabel: (el) => {
        if (isPlayerPhase && this.bossTag?.usedElements.includes(el.id) === true) return 'ALREADY FOUGHT';
        // A Tag Team side fields three *different* elements — one body cannot tag itself in.
        if (bench?.includes(el.id)) return 'ON THE BENCH';
        if (partnering && el.id === this.playerChoice) return 'THAT IS YOU';
        // Splice is several elements in one body, which a second cannot be.
        if (pairing && el.id === 'quantum') return 'FIGHTS ALONE';
        // Duo's two foes must be different, or "pick a second element" means nothing.
        if (this.selectionPhase === 'duoEnemy' && el.id === this.enemyChoice) return 'ALREADY FACING';
        return null;
      },
      // You load out the element you are about to play, not the one you are fighting.
      showCustomize: isPlayerPhase && !partnering,
    }));

  }

  /** The briefing before the trapdoor: there is no foe or difficulty to choose, only a loadout to go back and change. */
  private renderBossStartPhase(height: number, playerEl: ElementDef | undefined): void {
    const hard = this.isBossHard, accent = hard ? C.blood : 0x66cc44, cx = 652;
    this.header.set(hard ? 'THE FORBIDDEN KEY' : 'THE TRAPDOOR', 'Four bodies. Three elements, two switches.');

    // Your fighter down the left; everything else is centred on what is left of the screen.
    if (playerEl) {
      const box = leanSpan(-80, 320, 74, height + 6);
      this.phaseObjects.push(addPosterPanel(this, {
        ...box, color: playerEl.color, label: playerEl.name.toUpperCase(), size: 44, from: 'left', textAt: { x: 24 - box.x, y: box.h / 2 - 54, ox: 0 }, textW: 240,
        fighters: [{ id: playerEl.id, mastered: PlayerData.isMasteryEnabled(playerEl.id), scale: 3.9, dx: 36, dy: -40, look: 'right' }],
      }).container);
    }
    this.phaseObjects.push(posterText(this, cx, 148, hard ? 'VENOM, CORRUPTED' : 'VENOM', { size: 48, max: 560, color: hex(mix(accent, 0xffffff, 0.5)) }));

    if (playerEl) {
      const focusBadge = focusLabel(PlayerData.getEquippedFocus(playerEl.id));
      const bits = [playerEl.name.toUpperCase()];
      if (PlayerData.isMasteryEnabled(playerEl.id)) bits.push('MASTERY ON');
      if (focusBadge) bits.push(`${focusBadge.toUpperCase()} FOCUS`);
      const used = elementsUsed(hard).includes(playerEl.id), pay = VENOM_PAY[hard ? 'hard' : 'normal'];
      const prize = used ? CRATES[pay.crate].name : `${pay.divine} Divine Nucle${pay.divine === 1 ? 'us' : 'i'}`;
      this.phaseObjects.push(
        this.add.text(cx, 200, bits.join('   ·   '), { fontSize: '15px', fontFamily: FONT_UI, fontStyle: 'bold', color: T.gold }).setOrigin(0.5).setDepth(DEPTH.content),
        this.add.text(cx, 224, `Win with ${playerEl.name}: ${prize}`, { fontSize: '15px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5).setDepth(DEPTH.content),
      );
    }

    // Mid-run: what is left of the team.
    if (this.bossTag && this.bossTag.usedElements.length > 0) {
      const left = this.bossTag.pledgesLeft ?? 0;
      const burned = this.bossTag.usedElements.map((id) => findElementDef(id)?.name.toUpperCase() ?? id.toUpperCase()).join('  ·  ');
      this.phaseObjects.push(this.add.text(cx, 248, `⟳  ${'●'.repeat(left)}${'○'.repeat(this.bossTag.usedElements.length)}   SWITCHES LEFT      FALLEN:  ${burned}`, {
        fontSize: '12px', fontFamily: FONT_DISPLAY, color: hex(C.frost), letterSpacing: 1.5,
      }).setOrigin(0.5).setDepth(DEPTH.content));
    }

    const bodyY = 278;
    this.phaseObjects.push(addSectionLabel(this, { x: cx, y: bodyY, text: 'WHAT IS DOWN THERE', accent, width: 560 }));
    const lines = [
      hard ? 'It takes in abstract elements, two of them, then one too many.' : 'It starts plain, takes in one element, then a second, then one too many.',
      hard ? 'Every attack is worse. Its bubbles hatch by themselves.' : 'Which ones is different every time, and so is the fight.',
      hard ? 'One of the hatchlings heals it. Kill that one first.' : 'Its acid bubbles hurt whoever is beside them. That can be it.',
      hard ? 'At the end you choose what happens to it.' : 'The last body is fast, and is falling apart by itself.',
      '',
      'TAG TEAM: fall, and a fresh element takes over.',
      'It keeps the body it is in and every wound.',
    ];
    this.phaseObjects.push(this.add.text(cx, bodyY + 34, lines.join('\n'), {
      fontSize: '15px', fontFamily: FONT_UI, color: '#ffffff', align: 'center', lineSpacing: 8,
    }).setOrigin(0.5, 0).setDepth(DEPTH.content));

    const startBtn = addPosterButton(this, {
      x: cx - 20, y: height - 64, w: 480, h: 78, size: 34, label: hard ? 'TURN THE KEY' : 'GO DOWN', icon: 'door',
      color: mix(accent, 0x000000, 0.3), onClick: () => this.launchBoss(),
    });
    startBtn.pulse();
    this.phaseObjects.push(startBtn.container);
  }

  private launchBoss(): void {
    const elementId = this.playerChoice;
    if (!elementId) return;
    this.cameras.main.shake(this.isBossHard ? 420 : 240, this.isBossHard ? 0.010 : 0.006);
    this.scene.start('ArenaScene', {
      elementId,
      // The boss body sits in the npc slot, so it needs an element no kit reacts to: every attack comes from VenomKit.
      enemyElementId: 'venom-beast',
      difficulty: 3,
      mode: 'boss',
      bossHard: this.isBossHard,
      playerFocus: PlayerData.getEquippedFocus(elementId),
      // Carried across a tag-in; made here on the way in.
      tagTeam: this.bossTag ?? freshVenomTagTeam(),
    });
  }

  private renderInvasionStartPhase(_width: number, height: number, cx: number, playerEl: ElementDef | undefined): void {
    this.header.set('ESCAPE WHICH ISLE?', playerEl ? `Setting out as ${playerEl.name}` : '');
    this.phaseObjects.push(...renderJourneyChart(this, {
      cx, y: 82,
      isle: this.invasionIsle, difficulty: this.invasionDifficultyId, party: this.invasionParty,
      onIsle: (v) => { this.invasionIsle = v; },
      onDifficulty: (v) => { this.invasionDifficultyId = v; },
      onParty: (v) => { this.invasionParty = v; },
    }));
    const startBtn = addPosterButton(this, {
      x: cx, y: height - 40, w: 340, h: 56, label: 'SET OUT', color: C.corrupt, icon: 'sword',
      onClick: () => {
        this.scene.start('ArenaScene', {
          elementId: this.playerChoice,
          mode: 'invasion',
          invasionDifficulty: this.invasionDifficultyId,
          invasionMap: 'journey',
          invasionIsle: this.invasionIsle,
          invasionParty: this.invasionParty,
          playerFocus: PlayerData.getEquippedFocus(this.playerChoice ?? ''),
        });
      },
    });
    startBtn.pulse();
    this.phaseObjects.push(startBtn.container);
  }

  // ── FIGHT or CUSTOM ─────────────────────────────────────────────────

  private youSub(): string { return `You are ${findElementDef(this.playerChoice ?? '')?.name ?? '?'}`; }

  /** The fork in a plain duel: meet someone at random, or set the whole fight up by hand. */
  private renderEncounterChoicePhase(width: number, height: number, cx: number): void {
    this.header.set('HOW WILL YOU FIGHT?', this.youSub(), 0xe8213c);
    const go = (phase: 'encounterSetup' | 'questBounty' | 'enemy') => (): void => { this.selectionPhase = phase; this.elemPage = 0; this.renderPhase(width, height, cx); };
    const you = this.playerChoice ?? 'fire', wanted = openBounties().length;
    const fight = leanSpan(-60, 497, 74, 498), bounty = leanSpan(-60, 497, 504, height + 6), custom = leanSpan(503, width + 60, 74, height + 6);
    this.phaseObjects.push(
      addPosterPanel(this, {
        ...fight, color: 0xe8213c, label: 'FIGHT', sub: 'Pick a difficulty and a mutation level, and meet a random foe.', size: 72, from: 'left',
        textAt: { x: 26 - fight.x, y: fight.h / 2 - 96, ox: 0 }, textW: 390,
        fighters: [{ id: you, mastered: PlayerData.isMasteryEnabled(you), scale: 4.1, dx: -10, dy: -58, look: 'right' }], onClick: go('encounterSetup'),
      }).container,
      // Under FIGHT: whoever the quest givers have put a price on.
      addPosterPanel(this, {
        ...bounty, color: 0xe0702a, label: 'BOUNTY', size: 44, from: 'left', delay: 70, muted: !wanted, icon: 'target', iconSize: 36, iconAt: { x: 350 - bounty.x, y: 0 },
        sub: wanted ? `${wanted} quest target${wanted === 1 ? '' : 's'} waiting` : 'No targets. The Quest Board hands them out.',
        textAt: { x: 26 - bounty.x, y: -8, ox: 0 }, textW: 260, onClick: go('questBounty'),
      }).container,
      addPosterPanel(this, {
        ...custom, color: 0x7a3fe0, label: 'CUSTOM', sub: 'Choose who you face, how hard they fight and how they have mutated.', size: 60, from: 'right', delay: 40,
        textAt: { x: 480 - custom.x, y: custom.h / 2 - 98, ox: 0 }, textW: 400, icon: 'gear', iconSize: 104, iconAt: { x: 0, y: -70 }, onClick: go('enemy'),
      }).container,
    );
  }

  /** BOUNTY: the posters. One for every target on an accepted quest. */
  private renderQuestBountyPhase(width: number, cx: number): void {
    this.header.set('WANTED', this.youSub(), 0xe0702a);
    this.phaseObjects.push(...drawBountyPosters(this, openBounties(), this.playerChoice ?? '', { cx, cy: 354, width: width - 60 }, (b) => {
      const fight = bountyFight(b, this.playerChoice!);
      this.scene.start('EncounterScene', { playerElement: this.playerChoice, difficulty: fight.foe.difficulty, mutationLevel: b.level, fight });
    }));
  }

  /** The difficulty dial, with the picked one's numbers in its hub. Shared by both ways of setting up a duel. */
  private difficultyDial(x: number, y: number, r: number, onPick: () => void): ReturnType<typeof addDial> {
    const inner = r * 0.49, hp = posterText(this, x, y - 34, '', { size: 30 }), name = posterText(this, x, y - 8, '', { size: 16, stroke: 3 });
    const about = this.add.text(x, y + 10, '', { fontSize: '14px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#ffffff', align: 'center', wordWrap: { width: inner * 1.5 } }).setOrigin(0.5, 0).setDepth(DEPTH.content);
    const tell = (): void => {
      const i = encounterSetup.difficulty - 1, d = DIFFICULTY_PRESETS[i];
      hp.setText(`${d.hp} HP`); name.setText(d.label.toUpperCase()).setColor(hex(mix(DIFF_COLORS[i], 0xffffff, 0.4))); about.setText(DIFF_DESCRIPTIONS[i]);
    };
    const dial = addDial(this, {
      x, y, r, inner, value: encounterSetup.difficulty - 1,
      stops: DIFFICULTY_PRESETS.map((d, i) => ({ label: d.label, color: DIFF_COLORS[i] })),
      onPick: (i) => { encounterSetup.difficulty = DIFFICULTY_PRESETS[i].level; tell(); onPick(); },
    });
    tell();
    this.phaseObjects.push(...dial.objects, hp, name, about);
    return dial;
  }

  /** You and your foe (or a question mark) in the top right, with VS between. */
  private matchup(foeId: string | null, y0: number, y1: number): void {
    const card = (id: string | null, x0: number, x1: number, foe: boolean): void => {
      const el = findElementDef(id ?? ''), mastered = !!id && !foe && PlayerData.isMasteryEnabled(id);
      this.phaseObjects.push(...addFighterCard(this, {
        ...leanSpan(x0, x1, y0, y1), elementId: el?.id ?? null, color: el?.color ?? 0x7f1d2d, name: el?.name ?? '???', tag: foe ? 'FOE' : 'YOU',
        look: foe ? 'left' : 'right', mastered, scale: (y1 - y0) / 80, skinId: foe ? null : undefined,
      }).objects);
    };
    card(this.playerChoice, 470, 704, false);
    card(foeId, 708, 1000, true);
    this.phaseObjects.push(addVsMark(this, 706 + (320 - (y0 + y1) / 2) * 0.17, (y0 + y1) / 2, 40, DEPTH.content + 3, 60));
  }

  /** FIGHT's one screen: how hard, how mutated, and what a foe like that can be carrying. */
  private renderEncounterSetupPhase(cx: number): void {
    void cx;
    this.header.set('SET THE FIGHT', this.youSub(), 0xe8213c);
    this.formatPicker(112, 58, () => refresh());
    this.difficultyDial(236, 420, 214, () => refresh());
    this.matchup(null, 78, 226);

    const mid = 706, wellW = 452;
    this.phaseObjects.push(addWell(this, mid, 292, wellW, 104, C.verdant), posterText(this, mid, 262, 'MUTATION LEVEL', { size: 18 }));
    this.phaseObjects.push(...addSlider(this, {
      x: mid - 16, y: 304, w: 330, value: encounterSetup.level / MAX_ENCOUNTER_LEVEL, accent: C.verdant,
      steps: MAX_ENCOUNTER_LEVEL, ticks: 6, format: (v) => `${Math.round(v * MAX_ENCOUNTER_LEVEL)}`,
      onChange: (v) => { encounterSetup.level = Math.round(v * MAX_ENCOUNTER_LEVEL); refresh(); },
    }).objects);

    this.phaseObjects.push(addWell(this, mid, 428, wellW, 148, C.steel));
    const facts = ['UPGRADES', 'CHARMS', 'MASTERED', 'WIN'].map((label, i) => {
      const x = mid - wellW / 4 + (i % 2) * (wellW / 2), y = 392 + Math.floor(i / 2) * 70;
      const value = posterText(this, x, y + 8, '', { size: 21, color: i === 3 ? T.gold : '#ffffff' });
      this.phaseObjects.push(value, this.add.text(x, y - 16, label, { fontSize: '12px', fontFamily: FONT_UI, fontStyle: 'bold', color: T.normal, letterSpacing: 1 }).setOrigin(0.5).setDepth(DEPTH.content));
      return value;
    });
    const span = ([lo, hi]: readonly [number, number]): string => (lo === hi ? `${lo}` : `${lo}–${hi}`);
    const refresh = (): void => {
      const { difficulty, level } = encounterSetup, tier = ENCOUNTER_TIERS[difficulty - 1];
      [
        tier.upgrades[0] >= 5 ? 'All' : span(tier.upgrades),
        tier.charms[0] >= 9 ? 'Full crest' : span(tier.charms),
        tier.mastery === 0 ? 'Never' : tier.mastery >= 1 ? 'If it can be' : tier.mastery < 0.3 ? 'Rarely' : 'Often',
        // 7% a level, as `mutationRewardMult` pays; capstones add to it.
        `${Math.round(SHARD_REWARDS[difficulty - 1] * (1 + 0.07 * level) * formatPay(encounterSetup.format))}${level ? '+' : ''} shards`,
      ].forEach((v, i) => facts[i].setText(v));
      find?.setLabel(encounterSetup.format === 'duel' ? 'FIND A FOE' : encounterSetup.format === 'pair' ? 'PICK YOUR ALLY' : 'PICK YOUR TEAM');
    };

    const find: PosterButton = addPosterButton(this, {
      x: mid, y: 558, w: 440, h: 76, label: 'FIND A FOE', icon: 'sword', color: 0xe8213c, size: 34,
      onClick: () => { if (encounterSetup.format === 'duel') this.findFoe(); else this.pickSides('encounterSetup'); },
    }).pulse();
    this.phaseObjects.push(find.container);
    refresh();
  }

  private renderDifficultyPhase(width: number, height: number, cx: number): void {
    this.header.set('CUSTOM FIGHT', `${findElementDef(this.playerChoice ?? '')?.name ?? '?'} against ${findElementDef(this.enemyChoice ?? '')?.name ?? '?'}`, 0x7a3fe0);
    // Plates that have come off are a permanent second set of buttons, under the dial.
    const revealed = SECRET_MODES.filter((m) => PlayerData.isSecretModeUnlocked(m.id)), hasRow = revealed.length > 0;
    const dialY = hasRow ? 322 : 400, dialR = hasRow ? 182 : 212;
    this.formatPicker(hasRow ? 92 : 112, hasRow ? 44 : 58, () => this.refreshRewardsPanel());
    const dial = this.difficultyDial(236, dialY, dialR, () => this.refreshRewardsPanel());
    // The four screws on each plate are drawn from the very first visit, whether or not the
    // player owns anything that could turn them. They are the hint.
    DIFFICULTY_PRESETS.forEach((_d, i) => this.renderPlateScrews(i, dial.corners(i, 11), DIFF_COLORS[i], width, height, cx));
    if (hasRow) this.renderSecretRow(revealed, width, height, cx);

    this.phaseObjects.push(addPosterButton(this, {
      x: 236, y: hasRow ? 584 : 556, w: 420, h: hasRow ? 60 : 80, label: 'START FIGHT', icon: 'sword', color: 0xe8213c, size: 30,
      onClick: () => {
        if (encounterSetup.format === 'duel') this.launchCustom({}); else this.pickSides('difficulty');
      },
    }).pulse().container);

    this.matchup(this.enemyChoice, 78, 206);
    this.renderMutationPanel();
  }

  // ── How many a side ─────────────────────────────────────────────────

  /** 1V1, 2V2 or TAG TEAM, over the dial on both set-up screens. */
  private formatPicker(y: number, h: number, onPick: () => void): void {
    const buttons = DUEL_FORMATS.map((f, i) => addPosterButton(this, {
      x: 90 + i * 146, y, w: 138, h, label: f.label, sub: f.sub, size: h > 50 ? 21 : 17, color: 0x4a4a66,
      onClick: () => { encounterSetup.format = f.id; paint(); onPick(); },
    }));
    const paint = (): void => buttons.forEach((b, i) => {
      const on = DUEL_FORMATS[i].id === encounterSetup.format;
      b.setColor(on ? 0x1f8fd6 : 0x3a3a52);
      b.container.setAlpha(on ? 1 : 0.8);
    });
    paint();
    this.phaseObjects.push(...buttons.map((b) => b.container));
  }

  /** On to who else is fighting: an ally for a 2V2, a bench for a tag team. */
  private pickSides(from: 'encounterSetup' | 'difficulty'): void {
    const { width, height } = this.scale;
    this.setupPhase = from;
    this.pendingSecret = null;
    this.elemPage = 0;
    this.teamPlayer = this.playerChoice ? [this.playerChoice] : [];
    this.teamEnemy = from === 'difficulty' && this.enemyChoice ? [this.enemyChoice] : [];
    this.selectionPhase = encounterSetup.format === 'pair' ? 'partner' : 'teamPlayer';
    this.renderPhase(width, height, width / 2);
  }

  /** FIGHT, with everyone on your side settled: roll the other side. */
  private findFoe(team?: string[]): void {
    this.scene.start('EncounterScene', {
      playerElement: this.playerChoice, difficulty: encounterSetup.difficulty, mutationLevel: encounterSetup.level, format: encounterSetup.format, team,
    });
  }

  /** What a hand-picked foe fights with. Hard and up are upgraded; Nightmare is mastered. */
  private foeData(id: string): Record<string, unknown> {
    const { difficulty } = encounterSetup;
    return { enemyElementId: id, npcFocus: rollNpcFocus(id, difficulty), npcLoadout: buildNpcLoadout(id, difficulty) };
  }

  /** CUSTOM, with both sides settled. */
  private launchCustom(extra: Record<string, unknown>): void {
    this.scene.start('ArenaScene', {
      elementId: this.playerChoice,
      difficulty: encounterSetup.difficulty,
      mutations: [...chosenMutations],
      playerFocus: PlayerData.getEquippedFocus(this.playerChoice ?? ''),
      format: encounterSetup.format,
      ...this.foeData(this.enemyChoice ?? ''),
      ...extra,
    });
  }

  // ── Screws, plates, and what is under them ──────────────────────────

  /**
   * The four corner screws on one of the dial's plates.
   *
   * With no screwdriver they are decoration: still drawn, still shiny, entirely
   * inert. With one they come out a click at a time — persisted per corner, so
   * a half-opened plate stays half-opened between visits — and the fourth one
   * lifts the plate off for good.
   */
  private renderPlateScrews(
    index: number, corners: { x: number; y: number }[], accent: number,
    width: number, height: number, cx: number,
  ): void {
    const mode = secretModeForDifficulty(index);
    if (!mode) return;
    // Once the plate is off there is nothing left to unscrew — the mode lives
    // in the row below and the corners go back to being plain rivets.
    const done = PlayerData.isSecretModeUnlocked(mode.id);
    const removed = new Set(done ? [] : PlayerData.getRemovedScrews(mode.id));
    const hasTool = PlayerData.isScrewdriverFound();

    corners.forEach((pt, corner) => {
      const out = removed.has(corner);
      // Drawn at the origin and *moved* into place, so a hover scale grows the
      // screw rather than flinging it away from the canvas corner.
      const g = this.add.graphics().setDepth(DEPTH.content + 2).setPosition(pt.x, pt.y);
      this.phaseObjects.push(g);
      this.paintScrew(g, 0, 0, accent, out, done);

      // Inert without the tool, and never interactive once the plate is off —
      // the hit rect below would otherwise sit on top of the difficulty button.
      // (Phaser's input is top-only by default, so while it exists it does
      // consume the click, which is exactly what a screw should do.)
      if (!hasTool || out || done) return;

      const hit = this.add.circle(pt.x, pt.y, 9, 0xffffff, 0)
        .setDepth(DEPTH.content + 3)
        .setInteractive({ useHandCursor: true });
      this.phaseObjects.push(hit);
      hit.on('pointerover', () => g.setScale(1.3));
      hit.on('pointerout', () => g.setScale(1));
      hit.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
        ptr.event.stopPropagation();
        this.unscrew(mode, corner, pt.x, pt.y, width, height, cx);
      });
    });
  }

  /** One screw head, or the empty hole it left behind. */
  private paintScrew(
    g: Phaser.GameObjects.Graphics, x: number, y: number, accent: number,
    out: boolean, plateOff: boolean,
  ): void {
    if (out) {
      // An empty countersunk hole: dark well, thin lit rim on the low side.
      g.fillStyle(C.void_, 0.95);
      g.fillCircle(x, y, 4.2);
      g.lineStyle(1, mix(accent, 0x000000, 0.5), 0.8);
      g.strokeCircle(x, y, 4.2);
      return;
    }
    const head = plateOff ? mix(accent, 0x000000, 0.45) : mix(C.steel, 0xffffff, 0.35);
    g.fillStyle(mix(head, 0x000000, 0.55), 1);
    g.fillCircle(x, y + 0.8, 4.6);
    g.fillStyle(head, 1);
    g.fillCircle(x, y, 4.4);
    // Cross slot, tilted so the five plates do not read as a stamped pattern.
    g.lineStyle(1.4, mix(head, 0x000000, 0.7), 1);
    g.beginPath(); g.moveTo(x - 3, y - 1.2); g.lineTo(x + 3, y + 1.2); g.strokePath();
    g.beginPath(); g.moveTo(x - 1.2, y + 3); g.lineTo(x + 1.2, y - 3); g.strokePath();
    // Highlight — this is a metal thing under a light.
    g.fillStyle(0xffffff, 0.35);
    g.fillCircle(x - 1.4, y - 1.6, 1.1);
  }

  /**
   * Take one screw out. The fourth one takes the whole plate with it.
   */
  private unscrew(
    mode: SecretModeDef, corner: number, sx: number, sy: number,
    width: number, height: number, cx: number,
  ): void {
    // The reveal holds the old plate on screen for a beat before repainting, so
    // the fourth screw's hit rect outlives its own click. Nothing to do twice.
    if (PlayerData.isSecretModeUnlocked(mode.id)) return;
    const count = PlayerData.removeScrew(mode.id, corner);
    Sfx.play('ui-toggle-off');

    // The screw itself, spinning off the plate.
    const spinner = this.add.graphics().setDepth(DEPTH.content + 6);
    this.paintScrew(spinner, 0, 0, mode.color, false, false);
    spinner.setPosition(sx, sy);
    this.tweens.add({
      targets: spinner,
      x: sx + Phaser.Math.Between(-40, 40), y: sy + 70,
      angle: 720, alpha: 0, duration: 620, ease: 'Quad.easeIn',
      onComplete: () => spinner.destroy(),
    });

    if (count < SCREWS_PER_PLATE) {
      const left = SCREWS_PER_PLATE - count;
      this.showLoosePlateHint(sx, sy - 22, `${left} LEFT`, mode.color);
      this.renderPhase(width, height, cx);
      return;
    }

    // ── The plate comes off ───────────────────────────────────────────
    PlayerData.unlockSecretMode(mode.id);
    Sfx.play('reward-big');
    this.cameras.main.shake(260, 0.006);
    this.cameras.main.flash(240, 255, 230, 170);

    const banner = this.add.text(cx, 196, `${mode.icon}  ${mode.name}`, {
      fontSize: '30px', fontFamily: FONT_DISPLAY,
      color: hex(mix(mode.color, 0xffffff, 0.6)),
      stroke: hex(mix(mode.color, 0x000000, 0.8)), strokeThickness: 6, letterSpacing: 4,
    }).setOrigin(0.5).setDepth(80).setAlpha(0);
    const sub = this.add.text(cx, 232, mode.tagline.toUpperCase(), {
      fontSize: '13px', fontFamily: FONT_DISPLAY, color: T.gold, letterSpacing: 2,
    }).setOrigin(0.5).setDepth(80).setAlpha(0);
    this.tweens.add({ targets: [banner, sub], alpha: 1, duration: 260 });
    this.tweens.add({
      targets: [banner, sub], alpha: 0, delay: 1200, duration: 400,
      onComplete: () => { banner.destroy(); sub.destroy(); },
    });

    this.time.delayedCall(1100, () => {
      if (this.scene.isActive()) this.renderPhase(width, height, cx);
    });
  }

  private showLoosePlateHint(x: number, y: number, text: string, color: number): void {
    const t = this.add.text(x, y, text, {
      fontSize: '11px', fontFamily: FONT_DISPLAY,
      color: hex(mix(color, 0xffffff, 0.6)), letterSpacing: 1.5,
    }).setOrigin(0.5).setDepth(80);
    this.tweens.add({
      targets: t, y: y - 22, alpha: 0, duration: 900, ease: 'Quad.easeOut',
      onComplete: () => t.destroy(),
    });
  }

  /**
   * The second row: every plate that has already come off, permanently.
   *
   * These are not difficulties — they are whole modes, and each one either
   * launches straight into a fight or steps sideways into the extra picks it
   * needs (a second foe, two benches, a map).
   */
  private renderSecretRow(modes: SecretModeDef[], width: number, height: number, cx: number): void {
    this.phaseObjects.push(posterText(this, 236, 376, 'UNDER THE PLATES', { size: 15, color: T.gold }));
    modes.forEach((mode, i) => {
      // An odd one out at the end takes the whole row.
      const alone = i === modes.length - 1 && i % 2 === 0, w = alone ? 420 : 206;
      this.phaseObjects.push(addPosterButton(this, {
        x: alone ? 236 : 129 + (i % 2) * 214, y: 409 + Math.floor(i / 2) * 47, w, h: 41, label: mode.name, size: 17, color: mix(mode.color, 0x000000, 0.25),
        sub: mode.shardReward > 0 ? `+${mode.shardReward} shards` : 'no reward', onClick: () => this.startSecretMode(mode, width, height, cx),
      }).container);
    });
  }

  // ── Secret mode entry ───────────────────────────────────────────────

  /**
   * Clicking a secret mode. Two of them start the fight on the spot; the other
   * three need something more from the player first and step into their own
   * selection phase to get it.
   */
  private startSecretMode(mode: SecretModeDef, width: number, height: number, cx: number): void {
    Sfx.play('ui-equip');
    this.pendingSecret = mode.id;

    switch (mode.id) {
      case 'duo':
        this.selectionPhase = 'duoEnemy';
        this.elemPage = 0;
        this.renderPhase(width, height, cx);
        return;
      case 'tagteam':
        // The two picks already made are the first name on each bench — there is
        // no sense making the player choose them twice.
        this.teamPlayer = this.playerChoice ? [this.playerChoice] : [];
        this.teamEnemy = this.enemyChoice ? [this.enemyChoice] : [];
        this.selectionPhase = 'teamPlayer';
        this.elemPage = 0;
        this.renderPhase(width, height, cx);
        return;
      case 'worldshift':
        this.selectionPhase = 'mapSelect';
        this.renderPhase(width, height, cx);
        return;
      case 'dummy':
      case 'truenightmare':
        this.launchSecretFight(mode, {});
        return;
    }
  }

  /**
   * Every secret mode ends up here. The extras each one gathered ride along in
   * `extra`; everything shared — loadout, mutations, the mode's own difficulty
   * rung and its flat payout — is assembled once.
   */
  private launchSecretFight(mode: SecretModeDef, extra: Record<string, unknown>): void {
    this.scene.start('ArenaScene', {
      elementId: this.playerChoice,
      enemyElementId: this.enemyChoice,
      difficulty: mode.difficultyLevel,
      mutations: [...chosenMutations],
      playerFocus: PlayerData.getEquippedFocus(this.playerChoice ?? ''),
      npcFocus: rollNpcFocus(this.enemyChoice ?? '', mode.difficultyLevel),
      // A secret mode is still a solo 1v1 off the plate wall, so its rung buys the same
      // loadout — except the practice dummy, which is a target, not an opponent.
      npcLoadout: mode.id === 'dummy' ? undefined : buildNpcLoadout(this.enemyChoice ?? '', mode.difficultyLevel),
      secretMode: mode.id,
      ...extra,
    });
  }

  /**
   * The stabilisation bout: your three against the three that came off the
   * forge, on Expert.
   *
   * Mechanically this is Secret Tag Team — same chain, same carried wounds —
   * but it is deliberately *not* launched as one: a secret mode pays a flat
   * purse and this fight's reward is the element. `stabilize` rides the boot
   * payload so ArenaScene hands it back to the results screen, which is where
   * the forge is actually settled.
   */
  private launchStabilisation(): void {
    const pending = this.stabilize;
    if (!pending) return;
    Sfx.play('ui-equip');

    this.scene.start('ArenaScene', {
      elementId: this.teamPlayer[0],
      enemyElementId: this.teamEnemy[0],
      difficulty: STABILISE_DIFFICULTY,
      mutations: [...chosenMutations],
      playerFocus: PlayerData.getEquippedFocus(this.teamPlayer[0]),
      npcFocus: null,
      secretTag: freshSecretTag([...this.teamPlayer], [...this.teamEnemy]),
      stabilize: { result: pending.result },
    });
  }

  /** World Shift: the five grounds. */
  private renderMapSelectPhase(width: number, height: number, cx: number): void {
    void cx;
    this.header.set('CHOOSE YOUR GROUND', 'Every hazard hurts whichever of you is standing in it.', getSecretMode('worldshift')!.color);
    const floor = 514, box = this.add.graphics().setDepth(DEPTH.panel);
    box.fillStyle(0x05040a, 0.85); box.fillRect(0, floor + 6, width, height - floor);
    const idle = 'Point at a ground to read its rules.';
    const rules = this.add.text(width / 2, (floor + height) / 2 + 3, idle, {
      fontSize: '14px', fontFamily: FONT_UI, color: '#ffffff', align: 'center', lineSpacing: 3, wordWrap: { width: width - 80 },
    }).setOrigin(0.5).setDepth(DEPTH.content);
    this.phaseObjects.push(box, rules);
    const n = SECRET_MAPS.length, w = width / n;
    SECRET_MAPS.forEach((map, i) => {
      const x0 = i === 0 ? -50 : w * i, x1 = i === n - 1 ? width + 50 : w * (i + 1), span = leanSpan(x0 + 3, x1 - 3, 74, floor);
      const left = (i === 0 ? 16 : x0 + 12) - (span.y + span.h / 2 - 78 - 320) * 0.17 + (i === 0 ? 20 : 0);
      this.phaseObjects.push(addPosterPanel(this, {
        ...span, color: mix(map.accent, map.floor, 0.45), label: map.name, sub: map.tagline, size: 22, from: i % 2 ? 'bottom' : 'top', delay: i * 45,
        textAt: { x: left - span.x, y: span.h / 2 - 78, ox: 0 }, textW: i === 0 ? w - 44 : w - 34, art: (g) => paintMap(g, map, span.h), clipArt: true,
        onHover: () => rules.setText(map.rules.join(' ')), onOut: () => rules.setText(idle), onClick: () => this.launchWorldShift(map.id),
      }).container);
    });
  }

  private launchWorldShift(mapId: SecretMapId): void {
    const mode = getSecretMode('worldshift');
    if (!mode) return;
    Sfx.play('ui-equip');
    this.launchSecretFight(mode, { secretMap: mapId });
  }

  // ── Mutations: a level to roll, or the tree to grow by hand ─────────

  private rewardsPanelDynObjects: Phaser.GameObjects.GameObject[] = [];

  /** Where the custom fight's mutations live: the right-hand side, under the match-up. */
  private static readonly MUT = { left: 480, right: 930, top: 222, bottom: 606 };

  private renderMutationPanel(): void {
    const { left, right, top, bottom } = MenuScene.MUT, mid = (left + right) / 2;
    this.phaseObjects.push(addWell(this, mid, (top + bottom) / 2, right - left, bottom - top, C.verdant, 4));
    const roll = (level: number): void => {
      const next = rollMutations(Phaser.Math.Clamp(level, 0, 30));
      chosenMutations.clear();
      for (const id of next) chosenMutations.add(id);
      this.refreshRewardsPanel();
    };
    const button = (x: number, y: number, w: number, h: number, label: string, color: number, onClick: () => void): void => {
      this.phaseObjects.push(addPosterButton(this, { x, y, w, h, label, color, depth: 6, onClick }).container);
    };
    button(left + 46, top + 34, 54, 42, '−', 0x15803d, () => roll(mutationLevel(chosenMutations) - 1));
    button(right - 46, top + 34, 54, 42, '+', 0x15803d, () => roll(mutationLevel(chosenMutations) + 1));
    button(mid - 104, top + 82, 200, 36, 'RANDOMIZE', 0x7a3fe0, () => roll(mutationLevel(chosenMutations) || 5));
    button(mid + 104, top + 82, 200, 36, 'GROW BY HAND', 0x15803d, () => {
      this.closeTree = openMutationTree(this, {
        owned: chosenMutations, edit: true, reward: true, title: 'MUTATION TREE', subtitle: 'WHAT THE ENEMY WILL HAVE GROWN',
        onClose: () => { this.closeTree = null; this.refreshRewardsPanel(); },
      });
    });
    this.refreshRewardsPanel();
  }

  /** The level, the nodes it bought, and what a win is worth at the difficulty being pointed at. */
  private refreshRewardsPanel(): void {
    for (const obj of this.rewardsPanelDynObjects) if (obj.active) obj.destroy();
    const box = MenuScene.MUT, out: Phaser.GameObjects.GameObject[] = (this.rewardsPanelDynObjects = []);
    const level = mutationLevel(chosenMutations), left = box.left + 14, right = box.right - 14, nodes = sortedBuild(chosenMutations);
    out.push(posterText(this, (left + right) / 2, box.top + 34, `MUTATION LEVEL ${level}`, { size: 24, depth: 6 }));
    if (nodes.length === 0) {
      out.push(this.add.text((left + right) / 2, box.top + 190, 'The enemy has not mutated.\nHigher levels pay more shards.', {
        fontSize: '14px', fontFamily: FONT_UI, color: T.normal, align: 'center', lineSpacing: 5,
      }).setOrigin(0.5).setDepth(6));
    }
    let x = left, y = box.top + 112;
    const last = box.bottom - 98;
    for (const [i, n] of nodes.entries()) {
      const chip = this.add.text(0, 0, `${n.emoji} ${n.name}`, {
        fontSize: n.capstone ? '13px' : '11px', fontFamily: n.capstone ? FONT_DISPLAY : FONT_UI, color: hex(mix(mutationColor(n), 0xffffff, 0.45)),
        backgroundColor: hex(mix(C.plate, mutationColor(n), n.capstone ? 0.3 : 0.14)), padding: { x: 7, y: 4 },
      }).setDepth(6).setInteractive();
      if (x + chip.width > right) { x = left; y += 27; }
      if (y > last) { chip.setText(`+${nodes.length - i} more`); chip.setPosition(right - chip.width, y - 27); out.push(chip); break; }
      chip.setPosition(x, y);
      x += chip.width + 6;
      const tip = (): void => { this.mutTip?.setText(n.desc); };
      chip.on('pointerover', tip).on('pointerout', () => this.mutTip?.setText(''));
      out.push(chip);
    }
    this.mutTip = this.add.text(left, box.bottom - 66, '', { fontSize: '12px', fontFamily: FONT_UI, color: '#ffffff', wordWrap: { width: right - left } }).setDepth(6);
    const mult = mutationRewardMult(chosenMutations), shards = Math.round((SHARD_REWARDS[encounterSetup.difficulty - 1] ?? 0) * mult * formatPay(encounterSetup.format));
    out.push(this.mutTip, posterText(this, right, box.bottom - 18, `WIN  +${shards} SHARDS   ×${mult.toFixed(2)}`, { size: 18, ox: 1, color: T.gold, depth: 6 }));
  }
  private mutTip: Phaser.GameObjects.Text | null = null;

  private goBack(): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    if (this.selectionPhase === 'player') {
      // Each mode backs out to wherever it was entered from.
      if (this.isBoss) this.scene.start('QuestScene', { giver: 'venom' });
      else this.scene.start('TitleScene');
    } else if (this.selectionPhase === 'enemy' || this.selectionPhase === 'encounterSetup' || this.selectionPhase === 'questBounty') {
      this.selectionPhase = 'encounterChoice';
      this.renderPhase(width, height, cx);
    } else if (this.selectionPhase === 'encounterChoice') {
      this.playerChoice = null;
      this.selectionPhase = 'player';
      this.elemPage = 0;
      this.renderPhase(width, height, cx);
    } else if (this.selectionPhase === 'partner' || (this.selectionPhase === 'duoEnemy' && !this.pendingSecret)) {
      this.selectionPhase = this.selectionPhase === 'partner' ? this.setupPhase : 'partner';
      this.elemPage = 0;
      this.renderPhase(width, height, cx);
    } else if (this.selectionPhase === 'duoEnemy' || this.selectionPhase === 'mapSelect') {
      // Both are one step past the difficulty screen — back out to it.
      this.pendingSecret = null;
      this.selectionPhase = 'difficulty';
      this.elemPage = 0;
      this.renderPhase(width, height, cx);
    } else if (this.selectionPhase === 'teamPlayer' && this.stabilize) {
      // The forge is already paid for and stays pending — backing out here is a
      // pause, not a forfeit. The lab offers it again the moment you walk in.
      if (this.teamPlayer.length > 0) {
        this.teamPlayer.pop();
        this.elemPage = 0;
        this.renderPhase(width, height, cx);
      } else {
        this.scene.start('DisgracedLabScene');
      }
    } else if (this.selectionPhase === 'teamPlayer' || this.selectionPhase === 'teamEnemy') {
      // Backs a pick off the bench at a time; emptying your bench leaves the mode.
      const bench = this.selectionPhase === 'teamPlayer' ? this.teamPlayer : this.teamEnemy;
      if (bench.length > 1) {
        bench.pop();
      } else if (this.selectionPhase === 'teamEnemy') {
        this.teamEnemy = [];
        this.selectionPhase = 'teamPlayer';
        this.teamPlayer.pop();
      } else {
        this.selectionPhase = this.pendingSecret ? 'difficulty' : this.setupPhase;
        this.pendingSecret = null;
        this.teamPlayer = [];
      }
      this.elemPage = 0;
      this.renderPhase(width, height, cx);
    } else if (this.selectionPhase === 'difficulty') {
      if (this.isInvasion || this.isBoss) {
        // These modes skip the enemy phase, so back up to element selection.
        this.playerChoice = null;
        this.selectionPhase = 'player';
      } else {
        this.enemyChoice = null;
        this.selectionPhase = 'enemy';
      }
      this.elemPage = 0;
      this.renderPhase(width, height, cx);
    }
  }

  /**
   * Whether an element can be picked as the half currently being chosen in the bond builder.
   *
   * Before a first half is picked this asks the looser question — "is this element in any
   * researched bond at all" — so the roster greys out everything the player could not
   * finish a pair with, rather than letting them pick a first half and hit a dead end.
   */
  private handleElementClick(elementId: string, width: number, height: number, cx: number): void {
    // Locking in a choice moves the whole screen on, so it gets the heavier
    // equip sound rather than the plain button click.
    Sfx.play('ui-equip');
    if (this.selectionPhase === 'player') {
      this.playerChoice = elementId;
      if (this.isInvasion || this.isBoss) {
        // These modes have no enemy to pick — the fight is already decided.
        this.selectionPhase = 'difficulty';
      } else {
        this.selectionPhase = 'encounterChoice';
      }
    } else if (this.selectionPhase === 'enemy') {
      this.enemyChoice = elementId;
      this.selectionPhase = 'difficulty';
    } else if (this.selectionPhase === 'partner') {
      this.partnerChoice = elementId;
      if (this.setupPhase === 'encounterSetup') { this.findFoe([this.playerChoice!, elementId]); return; }
      this.selectionPhase = 'duoEnemy';
      this.elemPage = 0;
    } else if (this.selectionPhase === 'duoEnemy' && !this.pendingSecret) {
      this.launchCustom({ pair: { ally: this.partnerChoice, foe: elementId } });
      return;
    } else if (this.selectionPhase === 'duoEnemy') {
      // The second foe: nothing left to ask, so this click is the start button.
      const mode = getSecretMode('duo');
      if (mode) { this.launchSecretFight(mode, { duoEnemyElementId: elementId }); return; }
    } else if (this.selectionPhase === 'teamPlayer' && this.stabilize) {
      if (!this.teamPlayer.includes(elementId)) this.teamPlayer.push(elementId);
      if (this.teamPlayer.length >= TAG_TEAM_SIZE) {
        this.launchStabilisation();
        return;
      }
    } else if (this.selectionPhase === 'teamPlayer') {
      if (!this.teamPlayer.includes(elementId)) this.teamPlayer.push(elementId);
      if (this.teamPlayer.length >= TAG_TEAM_SIZE) {
        // Your bench is set — the element at the front of it is the one that
        // takes the floor, so it becomes the loadout the fight actually boots with.
        this.playerChoice = this.teamPlayer[0];
        // FIGHT rolls the other three.
        if (!this.pendingSecret && this.setupPhase === 'encounterSetup') { this.findFoe([...this.teamPlayer]); return; }
        this.selectionPhase = 'teamEnemy';
        this.elemPage = 0;
      }
    } else if (this.selectionPhase === 'teamEnemy') {
      if (!this.teamEnemy.includes(elementId)) this.teamEnemy.push(elementId);
      if (this.teamEnemy.length >= TAG_TEAM_SIZE) {
        if (!this.pendingSecret) {
          this.enemyChoice = this.teamEnemy[0];
          const foeData = this.teamEnemy.map((id) => this.foeData(id));
          this.launchCustom({ ...foeData[0], secretTag: { ...freshSecretTag([...this.teamPlayer], [...this.teamEnemy]), foeData } });
          return;
        }
        const mode = getSecretMode('tagteam');
        if (mode) {
          this.enemyChoice = this.teamEnemy[0];
          this.launchSecretFight(mode, {
            secretTag: freshSecretTag([...this.teamPlayer], [...this.teamEnemy]),
          });
          return;
        }
      }
    }
    this.renderPhase(width, height, cx);
  }
}
