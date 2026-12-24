import { openCrest } from './CrestScene';
import Phaser from 'phaser';
import { drawBottle } from '../potions/PotionArt';
import { cleanKeys, drunkKeys } from '../potions/PotionSave';
import * as PlayerData from '../data/PlayerData';
import { isMasteryComplete } from '../data/Mastery';
import { getQuantumLoadout, loadoutElements, upgradesFor } from '../data/QuantumLoadout';
import { focusLabel, getFocusesForElement } from '../data/Focuses';
import { Net, NetMsg, NetStatus, NetMatchMode, NetPartyMember, NetPartySel, MAX_PLAYERS } from '../network/NetworkManager';
import { JOURNEY_CHART, isJourneyOpen } from '../invasion/journey/content';
import type { InvasionMapId } from '../network/NetworkManager';
import { INVASION_DIFFICULTIES } from '../invasion/InvasionKit';
import { allSelectableElements, findElementDef, lockedElements } from '../data/ElementRoster';
import {
  C, T, DEPTH, FONT_DISPLAY, FONT_UI, hex, mix, showToast, ElementPortrait,
  addPosterBackdrop, addPosterButton, addPosterHeader, addPosterPanel, addRosterTile, bakeTiles, fitText, fitTiles,
  LEAN, leanPoints, leanSpan, paintLean, posterText, PosterButton, PosterHeader, RosterTile, wireUnlockTip,
} from '../ui';
import { Music } from '../audio';

type LobbyPhase = 'entry' | 'hosting' | 'joining' | 'room';

interface Loadout {
  elementId: string | null;
  focusId: string | null;
  upgrades: string[];
  masteryBinds: Record<string, string>;
  masteryOn: boolean;
  skin: string | null;
  /** Quantum only: the elements the loadout carries, Click's first. `elementId` is the first. */
  bond: string[] | null;
  potions: string[];
  ready: boolean;
}

/** Another player in the room, as their 'sel' messages describe them. */
interface OtherPlayer extends Loadout {
  /** False while they are still on a results screen. */
  inLobby: boolean;
}

/** One leaning card in the party column on the right. */
interface RosterRow {
  well: Phaser.GameObjects.Graphics;
  pots: Phaser.GameObjects.Graphics;
  box: { x: number; y: number; w: number; h: number };
  portrait: ElementPortrait | null;
  portraitId: string | null;
  placeholder: Phaser.GameObjects.Text | null;
  tag: Phaser.GameObjects.Text;
  name: Phaser.GameObjects.Text;
  focus: Phaser.GameObjects.Text;
  ready: Phaser.GameObjects.Text;
}

const blankLoadout = (): Loadout => ({
  elementId: null, focusId: null, upgrades: [], masteryBinds: {}, masteryOn: false, skin: null, bond: null, potions: [], ready: false,
});

/** The lobby's own accent — a teal that reads as "network", not "element". */
const ACCENT = 0x2ee6c0;

export class OnlineLobbyScene extends Phaser.Scene {
  private phase: LobbyPhase = 'entry';
  private phaseObjects: Phaser.GameObjects.GameObject[] = [];

  private mySel: Loadout = blankLoadout();
  /** Everyone else in the room, by player slot. */
  private others = new Map<number, OtherPlayer>();

  private roomMode: NetMatchMode = 'pvp';
  private roomInvasionDifficulty = 'normal';
  /** Co-op: the isle to escape, and the party size bots fill out to. */
  private roomInvasionMap: InvasionMapId = 'journey';
  private roomInvasionIsle = 'fire';
  private roomInvasionParty = 4;
  private mapLabel: Phaser.GameObjects.Text | null = null;
  private pvpPaint: ((on: boolean) => void) | null = null;
  private coopPaint: ((on: boolean) => void) | null = null;
  private diffLabel: Phaser.GameObjects.Text | null = null;

  private joinCode = '';
  private joinError = '';
  private toastText: Phaser.GameObjects.Text | null = null;
  private pingText: Phaser.GameObjects.Text | null = null;

  // Room-phase widgets that get refreshed in place
  /** The other players, one row each (up to three), with a live portrait per row. */
  private rosterRows: RosterRow[] = [];
  /** Your own card, at the head of the column. */
  private myRow: RosterRow | null = null;
  private header!: PosterHeader;
  private myFocusLabel: Phaser.GameObjects.Text | null = null;
  private readyBtn: PosterButton | null = null;
  private startBtn: PosterButton | null = null;
  private tileByElement = new Map<string, RosterTile>();
  private focusList: { id: string | null; name: string }[] = [];
  private focusIdx = 0;
  /** The FOCUS heading and its arrows, hidden for an element with none to pick. */
  private focusRow: { setVisible(on: boolean): unknown }[] = [];

  private readonly msgHandler = (msg: NetMsg, from: number) => this.onNetMessage(msg, from);
  private readonly statusHandler = (status: NetStatus, detail?: string) => this.onNetStatus(status, detail);
  private readonly peersHandler = () => this.onPeersChanged();

  constructor() {
    super({ key: 'OnlineLobbyScene' });
  }

  create(): void {
    Music.play('online');
    const { width } = this.scale;

    this.phaseObjects = [];
    this.rosterRows = [];
    this.myRow = null;
    this.mySel = blankLoadout();
    this.others.clear();
    // Back in the lobby: the room takes joiners again.
    Net.locked = false;
    this.roomMode = 'pvp';
    this.roomInvasionDifficulty = 'normal';
    this.roomInvasionMap = 'journey';
    this.roomInvasionIsle = 'fire';
    this.roomInvasionParty = 4;
    this.joinCode = '';
    this.joinError = '';
    this.toastText = null;

    addPosterBackdrop(this, 0x0f9f86, 0x3f2bb0);
    this.header = addPosterHeader(this, { title: 'ONLINE', color: 0x0f9f86, onBack: () => this.leave() });

    this.pingText = this.add.text(width - 16, 35, '', {
      fontSize: '14px', fontFamily: FONT_DISPLAY, color: hex(mix(ACCENT, 0xffffff, 0.4)), letterSpacing: 1,
    }).setOrigin(1, 0.5).setDepth(DEPTH.content + 10);
    this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        this.pingText?.setText(Net.connected ? `${Net.latencyMs} ms` : '');
      },
    });

    Net.onMessage(this.msgHandler);
    Net.onStatus(this.statusHandler);
    Net.onPeers(this.peersHandler);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      Net.offMessage(this.msgHandler);
      Net.offStatus(this.statusHandler);
      Net.offPeers(this.peersHandler);
    });

    this.input.keyboard!.on('keydown', this.handleKey, this);

    // Coming back from a finished match (or a mid-session revisit): if the
    // connection is still alive, drop straight into the room.
    if (Net.connected) {
      Net.send({ t: 'lobby' });
      this.syncOthers();
      this.showRoom();
      this.pushMySelection();
    } else if (Net.status === 'hosting') {
      this.showHosting();
    } else {
      Net.disconnect();
      this.showEntry();
    }
  }

  // ── Phase rendering ──────────────────────────────────────────────

  private clearPhase(): void {
    for (const o of this.phaseObjects) o.destroy();
    this.phaseObjects = [];
    for (const r of this.rosterRows) r.portrait?.destroy();
    this.rosterRows = [];
    this.myRow?.portrait?.destroy();
    this.myRow = null;
    this.myFocusLabel = null;
    this.readyBtn = null;
    this.startBtn = null;
    this.pvpPaint = null;
    this.coopPaint = null;
    this.diffLabel = null;
    this.tileByElement.clear();
  }

  /** BACK, on every step: out of a room or a code, then out of the lobby. */
  private leave(): void {
    Net.disconnect();
    if (this.phase === 'entry') this.scene.start('TitleScene');
    else this.showEntry();
  }

  private showEntry(): void {
    this.clearPhase();
    this.phase = 'entry';
    this.joinCode = '';
    const { width, height } = this.scale;
    this.header.set('ONLINE', `Duel a friend, or escape a ruined isle with up to ${MAX_PLAYERS - 1} of them.`);
    const host = leanSpan(-60, 477, 74, height + 6), join = leanSpan(483, width + 60, 74, height + 6);
    this.phaseObjects.push(
      addPosterPanel(this, {
        ...host, color: 0x16a34a, label: 'HOST', sub: 'Get a room code and share it.', size: 74, from: 'left', textAt: { x: 26 - host.x, y: host.h / 2 - 96, ox: 0 }, textW: 370,
        fighters: [{ id: 'light', scale: 5, dx: 20, dy: -60, look: 'right' }], onClick: () => { Net.host(); this.showHosting(); },
      }).container,
      addPosterPanel(this, {
        ...join, color: 0x2563eb, label: 'JOIN', sub: "Type a friend's room code.", size: 74, from: 'right', textAt: { x: 466 - join.x, y: join.h / 2 - 96, ox: 0 }, textW: 400,
        fighters: [{ id: 'water', scale: 5, dx: -10, dy: -60, look: 'left' }], onClick: () => this.showJoining(),
      }).container,
    );
  }

  /** The leaning plate both code screens stand on. */
  private codePlate(color: number): void {
    const g = this.add.graphics().setDepth(DEPTH.panel);
    paintLean(g, { x: this.scale.width / 2, y: 286, w: 640, h: 240 }, color);
    this.phaseObjects.push(g);
  }

  private showHosting(): void {
    this.clearPhase();
    this.phase = 'hosting';
    const cx = this.scale.width / 2;
    this.header.set('HOST A ROOM', `Friends pick JOIN and type this code. Up to ${MAX_PLAYERS} players in co-op.`);
    this.codePlate(0x16a34a);
    const codeText = posterText(this, cx, 270, Net.roomCode ?? '····', { size: 118, spacing: 14, color: '#ffd24a', stroke: 14 });
    const waiting = posterText(this, cx, 372, 'WAITING FOR PLAYERS', { size: 22 });
    this.phaseObjects.push(posterText(this, cx, 190, 'ROOM CODE', { size: 24 }), codeText, waiting);
    this.tweens.add({ targets: waiting, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });

    // Room code may not be claimed yet — refresh once it is.
    if (!Net.roomCode) {
      this.time.addEvent({
        delay: 200,
        repeat: 24,
        callback: () => {
          if (this.phase === 'hosting' && Net.roomCode && codeText.active) {
            codeText.setText(Net.roomCode);
          }
        },
      });
    }
    this.makeButton(cx, 500, 280, 58, 'CANCEL', 0x55557a, () => this.leave());
  }

  private showJoining(): void {
    this.clearPhase();
    this.phase = 'joining';
    const cx = this.scale.width / 2;
    this.header.set('JOIN A ROOM', 'Type the 4-letter code, then press ENTER.');
    this.codePlate(0x2563eb);
    const codeText = posterText(this, cx, 270, this.joinCode.padEnd(4, '·'), { size: 118, spacing: 14, stroke: 14 }).setName('joinCodeText');
    const error = posterText(this, cx, 372, '', { size: 19, max: 560 }).setName('joinErrorText');
    this.phaseObjects.push(posterText(this, cx, 190, 'ROOM CODE', { size: 24 }), codeText, error);
    this.makeButton(cx, 500, 380, 84, 'JOIN', 0x16a34a, () => this.tryJoin());
  }

  private tryJoin(): void {
    if (this.joinCode.length < 4) {
      this.setJoinError('Code must be 4 characters');
      return;
    }
    this.setJoinError('');
    this.setJoinStatus('Connecting…');
    Net.join(this.joinCode);
  }

  private setJoinError(msg: string): void {
    this.joinError = msg;
    const t = this.children.getByName('joinErrorText') as Phaser.GameObjects.Text | null;
    if (t) { t.setColor('#ff8a94'); t.setText(msg); }
  }

  private setJoinStatus(msg: string): void {
    const t = this.children.getByName('joinErrorText') as Phaser.GameObjects.Text | null;
    if (t) { t.setColor('#ffffff'); t.setText(msg); }
  }

  // ── Room (connected) phase ───────────────────────────────────────

  private showRoom(): void {
    this.clearPhase();
    this.phase = 'room';
    const { height } = this.scale;
    this.mySel.ready = false;
    this.header.set(`ROOM ${Net.roomCode ?? ''}`, Net.isHost ? 'You are hosting.' : `You are player ${Net.mySlot + 1}. The host picks the mode.`);

    // ── Match mode, and where a co-op party is going (host-controlled) ──
    const rowY = 94, splitX = 610;
    const modeTile = (x: number, label: string, accent: number, onPick: () => void) => {
      const g = this.add.graphics().setDepth(DEPTH.panel), t = posterText(this, x, rowY, label, { size: 17 });
      this.phaseObjects.push(g, t);
      if (Net.isHost) this.phaseObjects.push(this.add.zone(x, rowY, 118, 34).setDepth(DEPTH.content + 1).setInteractive({ useHandCursor: true }).on('pointerdown', onPick));
      return (on: boolean): void => { g.clear(); paintLean(g, { x, y: rowY, w: 116, h: 34 }, accent, { hot: on, muted: !on, dots: false }); t.setAlpha(on ? 1 : 0.5); };
    };
    this.pvpPaint = modeTile(86, 'DUEL', 0xe8213c, () => this.setRoomMode('pvp'));
    this.coopPaint = modeTile(210, 'CO-OP', 0x7a3fe0, () => this.setRoomMode('invasion'));
    this.diffLabel = posterText(this, 356, rowY, '', { size: 17, max: 150 });
    // Isle + party: one label the host clicks through.
    this.mapLabel = posterText(this, 520, rowY, '', { size: 14, stroke: 3 });
    this.phaseObjects.push(this.diffLabel, this.mapLabel);
    if (Net.isHost) {
      this.diffLabel.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.cycleInvasionDifficulty(1));
      this.mapLabel.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.cycleInvasionMap());
    }

    // ── Your pick: the whole roster, on one page ──────────────────────
    const owned = allSelectableElements(), pool = [...owned, ...lockedElements()], top = 118, floor = 508, gap = 4;
    const { cols, tileW, tileH } = fitTiles(pool.length, splitX - 74, floor - top, { max: 92, min: 30, gap, aspect: 0.82 });
    const rows = Math.ceil(pool.length / cols), blockW = Math.min(cols, pool.length) * (tileW + gap) - gap;
    const gx0 = splitX / 2 - blockW / 2 + tileW / 2, gy0 = top + Math.max(0, (floor - top - rows * (tileH + gap) + gap) / 2) + tileH / 2;
    const tiles = pool.map((el, i) => {
      const row = Math.floor(i / cols), grey = i >= owned.length;
      const box = { w: tileW, h: tileH, y: gy0 + row * (tileH + gap), x: gx0 + (i % cols) * (tileW + gap) + ((rows - 1) / 2 - row) * (tileH + gap) * LEAN };
      const tile = addRosterTile(this, { id: el.id, name: el.name, color: el.color, grey, ...box });
      if (grey) wireUnlockTip(this, tile, el, box);
      this.phaseObjects.push(...tile.objects);
      this.tileByElement.set(el.id, tile);
      const rest = (): void => tile.paint({ state: this.mySel.elementId === el.id ? 'on' : 'idle' });
      tile.hit.on('pointerover', () => { if (this.mySel.elementId !== el.id) tile.paint({ state: 'hot' }); });
      tile.hit.on('pointerout', rest);
      if (!grey) tile.hit.on('pointerdown', () => this.pickElement(el.id));
      return tile;
    });
    this.phaseObjects.push(bakeTiles(this, tiles));

    // Focus cycler
    const focusY = 530;
    this.focusRow = [];
    for (const [x, dir] of [[splitX / 2 - 170, -1], [splitX / 2 + 170, 1]] as const) {
      const b = addPosterButton(this, { x, y: focusY, w: 44, h: 28, label: dir < 0 ? '<' : '>', size: 16, color: 0x55557a, onClick: () => this.cycleFocus(dir) });
      this.focusRow.push(b.container);
      this.phaseObjects.push(b.container);
    }
    this.myFocusLabel = posterText(this, splitX / 2, focusY, '', { size: 16, stroke: 3, color: '#ffd9a0' });
    this.phaseObjects.push(this.myFocusLabel);

    // ── The party, you first ─────────────────────────────────────────
    const rowH = 103;
    const row = (i: number): RosterRow => {
      const y = top + rowH * (i + 0.5) - 4, box = { x: 780 + (320 - y) * LEAN * 0.5 + (i - 1.5) * -6, y, w: 300, h: rowH - 8 };
      const well = this.add.graphics().setDepth(DEPTH.panel);
      const line = (dy: number, size: number): Phaser.GameObjects.Text => posterText(this, box.x - 24 - dy * LEAN, y + dy, '', { size, ox: 0, stroke: Math.max(3, size * 0.18) });
      const pots = this.add.graphics().setDepth(DEPTH.content + 2);
      const r: RosterRow = { well, pots, box, portrait: null, portraitId: null, placeholder: null, tag: line(-32, 12), name: line(-9, 22), focus: line(13, 12), ready: line(33, 14) };
      this.phaseObjects.push(well, pots, r.tag, r.name, r.focus, r.ready);
      return r;
    };
    this.myRow = row(0);
    for (let i = 1; i < MAX_PLAYERS; i++) this.rosterRows.push(row(i));

    // ── Bottom bar ──────────────────────────────────────────────────
    const by = height - 42;
    const add = (b: PosterButton): PosterButton => { this.phaseObjects.push(b.container); return b; };
    add(addPosterButton(this, { x: 92, y: by, w: 140, h: 54, label: 'CREST', size: 18, color: 0xc4581c, onClick: () => openCrest(this, this.mySel.elementId ?? 'fire', 'other') }));
    this.readyBtn = add(addPosterButton(this, { x: 330, y: by, w: 310, h: 62, label: 'READY UP', size: 28, color: 0xd99a1c, onClick: () => this.toggleReady() }));
    if (Net.isHost) this.startBtn = add(addPosterButton(this, { x: 726, y: by, w: 440, h: 62, label: 'START BATTLE', icon: 'sword', size: 28, color: 0xe8213c, onClick: () => this.hostStart() }));
    else this.phaseObjects.push(posterText(this, 726, by, 'THE HOST STARTS THE BATTLE', { size: 17, max: 420 }));

    // Default selection: fire + its equipped focus
    this.pickElement(this.mySel.elementId ?? 'fire');

    if (Net.versionMismatch) {
      this.toast('Different game versions. The battle may go out of step.');
    }

    this.refreshRoomWidgets();
  }

  private pickElement(elementId: string): void {
    // Quantum has to resolve to a real element before any of the loadout below means anything:
    // the upgrades, binds and skin all belong to the element being worn. The element list
    // travels alongside so the peer can build a replica that shifts with us.
    if (elementId === 'quantum') {
      const lo = getQuantumLoadout();
      const forms = loadoutElements(lo);
      this.pickElement(forms[0]);
      // What the opening element brings is the loadout's call, not its own page's: Third
      // State's per-slot upgrades, Quantum's own mastery (the borrowed passive). The focus is Splice's.
      this.mySel.upgrades = upgradesFor(lo, forms[0]);
      this.mySel.masteryOn = lo.passive === forms[0];
      this.mySel.masteryBinds = {};
      this.loadFocuses('quantum');
      this.mySel.bond = forms;
      this.refreshRoomWidgets();
      this.pushMySelection();
      return;
    }
    if (this.mySel.ready) this.toggleReady();
    // Picking anything else drops a loadout we were carrying.
    if (this.mySel.elementId !== elementId) this.mySel.bond = null;
    this.mySel.elementId = elementId;
    this.mySel.upgrades = PlayerData.getActiveUpgrades(elementId);
    // Gold and Wood replaced elements whose retired masteries may have left the flag on in an
    // old save, and Psychic's mastery was redone; the arena gates those three on the new mastery
    // being finished, so the lobby does too.
    this.mySel.masteryOn = PlayerData.isMasteryEnabled(elementId)
      && ((elementId !== 'fortune' && elementId !== 'gluttony' && elementId !== 'psychic' && elementId !== 'magnet' && elementId !== 'radiation' && elementId !== 'passion' && elementId !== 'sound' && elementId !== 'dream') || isMasteryComplete(elementId));
    this.mySel.masteryBinds = this.mySel.masteryOn ? PlayerData.getMasteryBinds(elementId) : {};
    this.mySel.skin = PlayerData.getEquippedSkin(elementId);

    this.loadFocuses(elementId);

    this.refreshRoomWidgets();
    this.pushMySelection();
  }

  /** The focuses this element can take. Empty outside cheat mode, and then the row is hidden. */
  private loadFocuses(elementId: string): void {
    const equipped = PlayerData.getEquippedFocus(elementId);
    this.focusList = [{ id: null, name: 'No focus' },
      ...getFocusesForElement(elementId).map((f) => ({ id: f.id as string | null, name: `${f.emoji} ${f.name} Focus` }))];
    this.focusIdx = Math.max(0, this.focusList.findIndex((p) => p.id === equipped));
    this.mySel.focusId = this.focusList[this.focusIdx].id;
  }

  private cycleFocus(dir: -1 | 1): void {
    if (this.focusList.length === 0) return;
    if (this.mySel.ready) this.toggleReady();
    this.focusIdx = (this.focusIdx + dir + this.focusList.length) % this.focusList.length;
    this.mySel.focusId = this.focusList[this.focusIdx].id;
    this.refreshRoomWidgets();
    this.pushMySelection();
  }

  private toggleReady(): void {
    if (!this.mySel.elementId) return;
    this.mySel.ready = !this.mySel.ready;
    this.refreshRoomWidgets();
    this.pushMySelection();
  }

  private pushMySelection(): void {
    this.mySel.potions = drunkKeys();
    if (this.myRow) this.drawPotions(this.myRow, this.mySel.potions);
    Net.send({ t: 'sel', elementId: this.mySel.elementId, focusId: this.mySel.focusId, upgrades: this.mySel.upgrades, masteryBinds: this.mySel.masteryBinds, masteryOn: this.mySel.masteryOn, skin: this.mySel.skin, bond: this.mySel.bond, potions: this.mySel.potions, ready: this.mySel.ready });
  }

  /** What somebody has drunk for the fight, along the foot of their card. */
  private drawPotions(row: RosterRow, keys: string[]): void {
    if (!row.pots.active) return;
    row.pots.clear();
    keys.forEach((k, i) => drawBottle(row.pots, k, row.box.x + 124 - i * 17, row.box.y + 32, 9));
  }

  private refreshRoomWidgets(): void {
    if (this.phase !== 'room') return;

    // Element tile highlight
    for (const [id, tile] of this.tileByElement) {
      tile.paint({ state: id === this.mySel.elementId ? 'on' : 'idle' });
    }

    if (this.myFocusLabel?.active) {
      const any = this.focusList.length > 1;
      for (const o of this.focusRow) o.setVisible(any);
      this.myFocusLabel.setText(any ? this.focusList[this.focusIdx]?.name ?? '' : '');
    }

    if (this.readyBtn) {
      this.readyBtn.setLabel(this.mySel.ready ? 'READY!' : 'READY UP');
      this.readyBtn.setColor(this.mySel.ready ? 0x16a34a : 0xd99a1c);
    }

    const say = (row: RosterRow, tag: string, name: string, focus: string, ready: string, ok = false): void => {
      row.tag.setText(tag); row.name.setText(name); fitText(row.name, 160); row.focus.setText(focus); fitText(row.focus, 160);
      row.ready.setText(ready).setColor(ok ? '#8dffb0' : '#ff9aa6');
    };
    if (this.myRow?.name.active) {
      this.drawPotions(this.myRow, drunkKeys());
      this.setRowPortrait(this.myRow, this.mySel.elementId, 'waiting');
      say(this.myRow, `YOU · PLAYER ${Net.mySlot + 1}`, (findElementDef(this.mySel.elementId ?? '')?.name ?? '').toUpperCase(), this.mySel.masteryOn ? 'Mastered' : '', this.mySel.ready ? 'READY' : 'NOT READY', this.mySel.ready);
    }

    // Roster: the other players in slot order, empty rows for the open seats.
    const slots = [...this.others.keys()].sort((x, y) => x - y);
    this.rosterRows.forEach((row, i) => {
      if (!row.name.active) return;
      const slot = slots[i];
      const other = slot !== undefined ? this.others.get(slot) : undefined;
      this.drawPotions(row, other?.inLobby ? other.potions : []);
      // In PvP only the first other seat is ever filled; the rest stay dark.
      if (!other) {
        const open = this.roomMode === 'invasion' || i === 0;
        this.setRowPortrait(row, null, open ? 'waiting' : 'away');
        say(row, open ? `PLAYER ${i + 2}` : '', open ? (i === 0 ? 'WAITING' : 'OPEN SEAT') : '', '', '');
        return;
      }
      const tag = `PLAYER ${slot + 1}${slot === 0 ? ' · HOST' : ''}`;
      if (!other.inLobby) {
        this.setRowPortrait(row, null, 'away');
        say(row, tag, 'AT THE RESULTS', '', 'AWAY');
        return;
      }
      const el = other.elementId ? findElementDef(other.elementId) : null;
      this.setRowPortrait(row, el?.id ?? null, 'waiting');
      say(row, tag, el ? el.name.toUpperCase() : 'CHOOSING', focusLabel(other.focusId) ?? (other.masteryOn ? 'Mastered' : ''), other.ready ? 'READY' : 'NOT READY', other.ready);
    });

    // Start button state (host only) — disabled until everyone is locked in.
    if (this.startBtn) {
      this.startBtn.setDisabled(this.startBlocker() !== null);
    }

    // Match mode + invasion difficulty
    if (this.pvpPaint && this.coopPaint) {
      const isCoop = this.roomMode === 'invasion';
      this.pvpPaint(!isCoop);
      this.coopPaint(isCoop);
    }
    if (this.diffLabel?.active) {
      const diff = INVASION_DIFFICULTIES.find((d) => d.id === this.roomInvasionDifficulty) ?? INVASION_DIFFICULTIES[0];
      this.diffLabel.setText(this.roomMode === 'invasion' ? diff.label.toUpperCase() : '').setColor(diff.colorHex);
      this.diffLabel.setVisible(this.roomMode === 'invasion');
    }
    if (this.mapLabel?.active) {
      this.mapLabel.setVisible(this.roomMode === 'invasion').setText(
        `${(JOURNEY_CHART.find((j) => j.isle === this.roomInvasionIsle)?.name ?? 'Brandmark').toUpperCase()} · ${this.roomInvasionParty > this.humans() ? `PARTY OF ${this.roomInvasionParty}` : 'NO BOTS'}`);
      fitText(this.mapLabel, 180);
    }
  }

  private sendRoomMode(): void {
    Net.send({
      t: 'mode', mode: this.roomMode, invasionDifficulty: this.roomInvasionDifficulty,
      invasionMap: this.roomInvasionMap, invasionParty: this.roomInvasionParty, invasionIsle: this.roomInvasionIsle,
    });
  }

  /** Humans in the room right now — a party is never smaller than that. */
  private humans(): number {
    return 1 + this.others.size;
  }

  /** Party of N → 4 (bots fill the seats past the humans), then the next isle. */
  private cycleInvasionMap(): void {
    if (!Net.isHost || this.phase !== 'room') return;
    const min = Math.max(2, this.humans());
    if (this.roomInvasionParty < 4) this.roomInvasionParty = Math.max(min, this.roomInvasionParty + 1);
    else {
      const open = JOURNEY_CHART.filter((j) => isJourneyOpen(j.isle));
      this.roomInvasionIsle = open[(open.findIndex((j) => j.isle === this.roomInvasionIsle) + 1) % open.length].isle;
      this.roomInvasionParty = min;
    }
    this.sendRoomMode();
    this.refreshRoomWidgets();
  }

  private setRoomMode(mode: NetMatchMode): void {
    if (!Net.isHost || this.phase !== 'room') return;
    this.roomMode = mode;
    this.sendRoomMode();
    this.refreshRoomWidgets();
  }

  private cycleInvasionDifficulty(dir: -1 | 1): void {
    if (!Net.isHost || this.phase !== 'room') return;
    const idx = Math.max(0, INVASION_DIFFICULTIES.findIndex((d) => d.id === this.roomInvasionDifficulty));
    this.roomInvasionDifficulty = INVASION_DIFFICULTIES[(idx + dir + INVASION_DIFFICULTIES.length) % INVASION_DIFFICULTIES.length].id;
    this.sendRoomMode();
    this.refreshRoomWidgets();
  }

  /** Why the host can't start yet, or null when everyone is set. */
  private startBlocker(): string | null {
    if (!this.mySel.ready || !this.mySel.elementId) return 'Pick an element and ready up!';
    if (this.others.size === 0) return 'Waiting for players to join';
    if (this.roomMode === 'pvp' && this.others.size > 1) return 'A duel is one on one. Switch to CO-OP for a bigger party.';
    for (const o of this.others.values()) {
      if (!o.inLobby || !o.ready || !o.elementId) return 'Everyone must be ready!';
    }
    return null;
  }

  private static partySel(l: Loadout): NetPartySel {
    return {
      elementId: l.elementId ?? 'fire', focusId: l.focusId, upgrades: l.upgrades, masteryBinds: l.masteryBinds,
      masteryOn: l.masteryOn, skin: l.skin, bond: l.bond, potions: l.potions,
    };
  }

  private hostStart(): void {
    if (!Net.isHost) return;
    const blocker = this.startBlocker();
    if (blocker) { this.toast(blocker); return; }
    // At least every human has a seat.
    if (this.roomMode === 'invasion') this.roomInvasionParty = Math.max(this.roomInvasionParty, this.humans());
    const party: NetPartyMember[] = [{ slot: 0, sel: OnlineLobbyScene.partySel(this.mySel) }];
    for (const [slot, o] of [...this.others].sort((x, y) => x[0] - y[0])) {
      party.push({ slot, sel: OnlineLobbyScene.partySel(o) });
    }
    Net.send({
      t: 'start',
      mode: this.roomMode,
      invasionDifficulty: this.roomMode === 'invasion' ? this.roomInvasionDifficulty : undefined,
      invasionMap: this.roomInvasionMap,
      invasionParty: this.roomInvasionParty,
      invasionIsle: this.roomInvasionIsle,
      party,
    });
    this.startMatch(party);
  }

  private startMatch(party: NetPartyMember[]): void {
    const isCoop = this.roomMode === 'invasion';
    const mine = party.find((m) => m.slot === Net.mySlot)?.sel;
    // Our arena's `npc` slot carries one other player in full (their kit replayed); in co-op
    // the rest ride along as lighter replicas. The lowest other slot takes the npc seat.
    const others = party.filter((m) => m.slot !== Net.mySlot).sort((a, b) => a.slot - b.slot);
    const primary = others[0];
    if (!mine || !primary) return;
    Net.locked = true;
    const theirs = primary.sel;
    // An element list means that side is Quantum: hand ArenaScene `'quantum'` so it builds a
    // shifting fighter rather than a plain one stuck as the starting element. Our own loadout
    // is read from the save; theirs rides in as the replica's rotation list.
    const myBond = mine.bond && mine.bond.length >= 1 ? mine.bond : undefined;
    const theirBond = theirs.bond && theirs.bond.length >= 1 ? theirs.bond : undefined;
    this.scene.start('ArenaScene', {
      elementId: myBond ? 'quantum' : mine.elementId,
      enemyElementId: theirBond ? 'quantum' : theirs.elementId,
      npcQuantumForms: theirBond,
      difficulty: 3,
      playerFocus: mine.focusId,
      npcFocus: theirs.focusId,
      mode: isCoop ? 'invasion' : undefined,
      invasionDifficulty: isCoop ? this.roomInvasionDifficulty : undefined,
      invasionMap: isCoop ? this.roomInvasionMap : undefined,
      invasionParty: isCoop ? Math.max(this.roomInvasionParty, party.length) : undefined,
      invasionIsle: isCoop ? this.roomInvasionIsle : undefined,
      online: {
        isHost: Net.isHost,
        npcUpgrades: theirs.upgrades ?? [],
        npcMasteryBinds: theirs.masteryBinds ?? {},
        npcMasteryOn: theirs.masteryOn ?? false,
        npcSkin: theirs.skin ?? null,
        npcPotions: isCoop ? [] : cleanKeys(theirs.potions),
        mySlot: Net.mySlot,
        npcSlot: primary.slot,
        extraAllies: isCoop
          ? others.slice(1).map((m) => ({ slot: m.slot, elementId: m.sel.bond?.[0] ?? m.sel.elementId, skin: m.sel.skin ?? null }))
          : [],
      },
    });
  }

  // ── Network events ───────────────────────────────────────────────

  /** Match `others` to the room's membership: new slots get a blank seat, departed ones go. */
  private syncOthers(): void {
    const live = new Set(Net.otherSlots);
    for (const slot of [...this.others.keys()]) if (!live.has(slot)) this.others.delete(slot);
    for (const slot of live) {
      if (!this.others.has(slot)) this.others.set(slot, { ...blankLoadout(), inLobby: true });
    }
  }

  private onPeersChanged(): void {
    const before = this.others.size;
    this.syncOthers();
    if (this.others.size > before) this.toast('A player joined');
    else if (this.others.size < before) this.toast('A player left');
    // A newcomer has seen nobody's loadout yet — everyone re-announces theirs.
    this.pushMySelection();
    if (Net.isHost) {
      // Keep at least as many seats as humans.
      this.roomInvasionParty = Math.max(this.roomInvasionParty, Math.min(4, this.humans()));
      if (this.others.size > 1 && this.roomMode === 'pvp') this.roomMode = 'invasion';
      this.sendRoomMode();
    }
    this.refreshRoomWidgets();
  }

  private onNetMessage(msg: NetMsg, from: number): void {
    switch (msg.t) {
      case 'sel': {
        const other = this.others.get(from) ?? { ...blankLoadout(), inLobby: true };
        Object.assign(other, {
          elementId: msg.elementId, focusId: msg.focusId, upgrades: msg.upgrades ?? [], masteryBinds: msg.masteryBinds ?? {},
          masteryOn: msg.masteryOn ?? false, skin: msg.skin ?? null, bond: msg.bond ?? null, potions: cleanKeys(msg.potions), ready: msg.ready, inLobby: true,
        });
        this.others.set(from, other);
        this.refreshRoomWidgets();
        break;
      }
      case 'lobby': {
        // A player (re-)entered the lobby — refresh their view of us.
        const other = this.others.get(from);
        if (other) { other.inLobby = true; other.ready = false; }
        this.pushMySelection();
        if (Net.isHost) this.sendRoomMode();
        this.refreshRoomWidgets();
        break;
      }
      case 'mode':
        if (!Net.isHost) {
          this.roomMode = msg.mode;
          this.roomInvasionDifficulty = msg.invasionDifficulty;
          this.roomInvasionMap = msg.invasionMap ?? 'journey';
          this.roomInvasionIsle = msg.invasionIsle ?? 'fire';
          this.roomInvasionParty = msg.invasionParty ?? 2;
          this.refreshRoomWidgets();
        }
        break;
      case 'start':
        if (!Net.isHost && msg.party.every((m) => !!m.sel.elementId)) {
          this.roomMode = msg.mode;
          this.roomInvasionDifficulty = msg.invasionDifficulty ?? 'normal';
          this.roomInvasionMap = msg.invasionMap ?? 'journey';
          this.roomInvasionIsle = msg.invasionIsle ?? 'fire';
          this.roomInvasionParty = msg.invasionParty ?? 2;
          this.startMatch(msg.party);
        }
        break;
      default:
        break;
    }
  }

  private onNetStatus(status: NetStatus, detail?: string): void {
    if (status === 'connected') {
      this.syncOthers();
      this.showRoom();
      this.pushMySelection();
      if (Net.isHost) this.sendRoomMode();
    } else if (status === 'hosting' && this.phase === 'room') {
      this.others.clear();
      this.toast(detail ?? 'Your friend disconnected');
      this.showHosting();
    } else if (status === 'error') {
      if (this.phase === 'joining') {
        this.setJoinError(detail ?? 'Connection failed');
      } else {
        this.toast(detail ?? 'Connection lost');
        this.showEntry();
      }
    }
  }

  // ── Input & misc helpers ─────────────────────────────────────────

  private handleKey(event: KeyboardEvent): void {
    if (this.phase === 'joining') {
      const key = event.key.toUpperCase();
      if (/^[A-Z0-9]$/.test(key) && this.joinCode.length < 4) {
        this.joinCode += key;
      } else if (event.key === 'Backspace') {
        this.joinCode = this.joinCode.slice(0, -1);
        this.setJoinError('');
      } else if (event.key === 'Enter') {
        this.tryJoin();
        return;
      }
      const t = this.children.getByName('joinCodeText') as Phaser.GameObjects.Text | null;
      if (t) t.setText(this.joinCode.padEnd(4, '·'));
      if (event.key === 'Escape') this.leave();
    } else if (event.key === 'Escape' && this.phase === 'entry') this.leave();
  }

  private toast(msg: string): void {
    this.toastText?.destroy();
    this.toastText = null;
    showToast(this, msg, { accent: C.gold, y: this.scale.height - 34 });
  }

  /**
   * Show `elementId`'s live fighter in a roster row's well, or a placeholder mark when there is
   * nobody to show. Rebuilds only when the id actually changes — a portrait owns a scene
   * update hook, and tearing one down every network tick would thrash the display list.
   */
  private setRowPortrait(row: RosterRow, elementId: string | null, state: 'waiting' | 'away'): void {
    if (!row.well.active) return;
    if (elementId === row.portraitId && elementId !== null) return;
    if (elementId === null && row.placeholder) {
      row.placeholder.setText(state === 'away' ? '' : '?');
      return;
    }

    row.portrait?.destroy();
    row.portrait = null;
    row.placeholder?.destroy();
    row.placeholder = null;
    row.portraitId = elementId;

    const { box } = row, accent = (elementId ? findElementDef(elementId)?.color : null) ?? 0x55557a;
    row.well.clear();
    paintLean(row.well, box, accent, { muted: !elementId, dots: !!elementId });
    const px = box.x - box.w / 2 + 62;
    if (!elementId) {
      row.placeholder = posterText(this, px, box.y, state === 'away' ? '' : '?', { size: 58, color: '#77778c' });
      this.phaseObjects.push(row.placeholder);
      return;
    }
    row.portrait = new ElementPortrait(this, {
      x: px, y: box.y, w: 120, h: box.h, elementId, mastered: false, depth: DEPTH.panel + 1, scale: 1.05, mask: leanPoints(box, -2), foot: 0.5, look: 'right',
    });
  }

  /** Phase-scoped button — torn down with the rest of the phase. */
  private makeButton(x: number, y: number, w: number, h: number, label: string, color: number, onClick: () => void): void {
    const btn = addPosterButton(this, { x, y, w, h, label, color, onClick });
    this.phaseObjects.push(btn.container);
  }
}
