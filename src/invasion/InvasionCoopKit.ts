import { note } from '../quests/Quests';
import Phaser from 'phaser';
import type { WoodGift } from '../elements/kits/WoodKit';
import { Fighter } from '../entities/Fighter';
import { CastContext } from '../elements/Ability';
import { Net, NetMsg, NetHuskState } from '../network/NetworkManager';
import { Husk } from './Husk';
import { InvasionKit, InvasionDifficultyDef, INVASION_DIFFICULTIES, WAVE_LABEL_Y, WAVE_BANNER_Y, formatWaveLabel, InvasionFx } from './InvasionKit';
import { huskVariantFromIndex, huskVariantIndex } from './HuskVariants';
import { Mansion, ROOM_META, ROOM_COUNT } from './Mansion';
import { CityGuest } from './city/CityGuest';
import { Companion } from './city/Companions';
import { JourneyGuest } from './journey/JourneyGuest';
import type { JourneyEv, JourneyResult, JourneyRunOptions } from './journey/JourneyTypes';
import { ELEMENT_MAP } from '../elements/ElementRegistry';
import type { CityRunOptions } from './city/CityDirector';
import type { CityLoadoutApi } from './city/CityDraft';

/** Narrow surface the invasion co-op kit needs from ArenaScene. */
export interface InvasionCoopArenaApi {
  readonly scene: Phaser.Scene;
  readonly player: Fighter;
  /** The parked 1v1 NPC slot, repurposed here as the first ally's full replica. */
  readonly npc: Fighter;
  readonly enemies: Fighter[];
  /** Host: the real wave/husk simulation. Guest: unused except onProjectileHitHusk. */
  readonly invasionKit: InvasionKit;
  addEnemy(h: Husk): void;
  removeEnemy(h: Husk): void;
  buildNpcContext(tx: number, ty: number): CastContext;
  /** Hand an ally's kit-private relay (see `isCoopRelayId`) to the kit that owns it. */
  replayNpcMastery(enhId: string, tx: number, ty: number): void;
  aim(): { x: number; y: number };
  spawnDamageNumber(x: number, y: number, amount: number): void;
  showFloatingText(x: number, y: number, text: string, color: string): void;
  spawnHitFlash(x: number, y: number, color: number): void;
  /** End the co-op run and show the results screen. */
  endCoopRun(wavesCompleted: number, shardsEarned: number, journey?: JourneyResult): void;
  /** City: the local player's drafted loadout. */
  readonly cityLoadout: CityLoadoutApi | null;
  latchPointer(): void;
  /** A Wood teammate's heal, sap or buff reached us (see `sendWoodGift`). */
  onWoodGift(g: WoodGift): void;
}

/** A downed defender in a City run stands back up at the plinth after this long. */
const CITY_RESPAWN_MS = 15000;

const STATE_SEND_INTERVAL_MS = 50;   // 20 Hz — ally position/vitals
const SNAP_SEND_INTERVAL_MS = 100;   // 10 Hz — husk batch (host → guest)
const CAST_DEDUPE_MS = 250;
const EXTRAPOLATION_CAP_MS = 200;
const SNAP_DISTANCE = 240;
const REVIVE_RADIUS = 70;
const REVIVE_DURATION_MS = 3000;
const REVIVE_HP_FRACTION = 0.4;

interface RemoteState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  recvAt: number;
}

/** A co-op partner past the first: who they are and what they look like. */
export interface CoopAllySpec {
  slot: number;
  elementId: string;
  skin: string | null;
}

/** Who sits where in a co-op run, from the lobby's `start`. */
export interface CoopParty {
  /** The player the `npc` slot replicates in full (their kit replayed). */
  npcSlot: number;
  /** Everyone else: lighter replicas wearing their element's body and rig. */
  extras: CoopAllySpec[];
}

/**
 * One other human. The first is the arena's `npc` — a full fighter whose casts replay through
 * its kit. The engine is two-sided, so the rest are Companion-bodied stand-ins: the right body
 * and rig, a swing for every cast, a health bar, and a hitbox husks can chase and bite (the
 * bite is forwarded to whoever it belongs to). Their real damage is dealt on their own sims.
 */
interface Ally {
  slot: number;
  fighter: Fighter;
  /** Set for a light replica; null for the npc slot's full one. */
  light: Companion | null;
  remote: RemoteState | null;
  room: number;
  downed: boolean;
  /** Left the run (disconnected). Their replica is hidden and no longer a target. */
  gone: boolean;
}

interface HuskReplica {
  husk: Husk;
  targetX: number;
  targetY: number;
  /** Mirrors NetHuskState.p so the tint only changes when possession flips. */
  possessed: boolean;
}

/** A guest-side husk shot: purely cosmetic, the host owns the damage. */
interface GhostShot {
  gfx: Phaser.GameObjects.Arc;
  vx: number;
  vy: number;
  expiresAt: number;
  room: number;
}

/**
 * Kit-private relays (pseudo-casts) that are also sent between co-op allies. Most of a kit's
 * online relays were written for a mirrored duel against an enemy; only the ones checked
 * against a shared, unmirrored arena belong here. `emx-`: Emotion's army. `stl-`: Steel's turrets (cosmetic). `mgm-`: Magma's crew and pumps. `wdx-`: Wood (cosmetic). `bnd-`: Bind (cosmetic). `sdx-`: Sand (cosmetic).
 * `spc-`: Space (its daggers are cosmetic; its pull, cuts and world move the husks). `led-`: Lead (cosmetic). `fte-`: Fate, whose replayed side has no targets while it is an ally. `soul-reap/drain`: the same. `pressure-`: its holds, banks and Build (its real cast ids never match). `snow-`: Snow's piles, walls and mastery, named one by one. `jvl-`: Festivity's gifts, refunds and cane (pictures: an ally's side has no targets).
 */
export function isCoopRelayId(id: string): boolean {
  // Alkaline's relays share the `alk-` prefix with its real cast ids, so they are named one by one.
  return id.startsWith('emx-') || id.startsWith('stl-') || id.startsWith('mgm-') || id.startsWith('wdx-') || id.startsWith('bnd-') || id.startsWith('sdx-') || id.startsWith('elx-') || id.startsWith('fte-') || id.startsWith('beastling') || /^pressure-(hold|lvl|drop|bank|comp|build|built)(:|$)/.test(id) || /^led-(pk|sel|qx|gd|cn|gx|bt|bo|ch|rs)(:|$)/.test(id) || /^soul-(reap|drain):/.test(id) || /^snow-(pile|ps|pg|carry|cone|ice|wall|wh|wx|dune|drop|ici|wind|coc)(:|$)/.test(id) || /^alk-(s|x|fm|db|ig|ak)(:|$)/.test(id) || id.startsWith('spc-') || /^flt-(rf|hu|bu)(:|$)/.test(id) || /^frc-(re|lp|ct|su|tg)(:|$)/.test(id) || /^jvl-(next|aim|gift|cut|wish|claim|rfd|pierce)(:|$)/.test(id) || /^ath-(sp|ps|dx|ar|vn|kt|bh|lw|sf|lt|em|pc|un)(:|$)/.test(id);
}

/**
 * Drives invasion co-op from inside ArenaScene: two players on one team vs.
 * husk waves. The host runs the real InvasionKit simulation (waves, husk AI,
 * HP); the guest renders lightweight husk replicas and forwards damage it
 * deals back to the host, which is the sole authority on husk HP and the run
 * lifecycle. Each side's own avatar is real and self-authoritative for its
 * own HP (same "victim computes its own damage" model as PvP OnlineKit); the
 * `npc` slot (unused in solo invasion) is repurposed here as the ally replica,
 * synced and cast-replayed exactly like OnlineKit's opponent — but never
 * mirrored, since both players share one arena instead of facing off.
 *
 * Downed/revive: hitting 0 HP doesn't end the run — the fighter goes "downed"
 * (frozen, ignored by husks) until the other player stands nearby for a few
 * seconds. The run only ends when both are downed simultaneously, decided
 * solely by the host (it knows both downed flags) via a `runEnd` broadcast.
 */
export class InvasionCoopKit {
  private isHost = false;
  private difficulty: InvasionDifficultyDef = INVASION_DIFFICULTIES[0];
  private allies: Ally[] = [];
  private party: CoopParty = { npcSlot: 1, extras: [] };
  private castQueue: Array<{ id: string; tx: number; ty: number }> = [];
  private lastCastSent = new Map<string, number>();
  private lastStateSentAt = 0;
  private lastSnapSentAt = 0;
  private matchEnded = false;
  private runEndSent = false;
  private attached = false;

  private localDowned = false;
  /** Who we are reviving, and how far along. Progress resets when the target changes. */
  private reviveSlot = -1;
  private reviveProgress = 0;

  private huskReplicas = new Map<number, HuskReplica>();
  private ghostShots: GhostShot[] = [];
  private wave = 0;
  private shards = 0;
  private remaining = 0;
  /** Last wave the guest has already shown a warning for — a split wave warns twice. */
  private guestWarnedWave = -1;
  /** Guest-side mansion: layout, doors and minimap; HP fed from the host's snaps. */
  private guestMansion: Mansion | null = null;
  /** City co-op: the run's options (null on a mansion run). */
  private city: CityRunOptions | null = null;
  /** City co-op, guest side: its own map, the All-Element and the bots, drawn from snaps. */
  private guestCity: CityGuest | null = null;
  /** An island journey: its options, and the guest's own copy of it. */
  private journey: JourneyRunOptions | null = null;
  private guestJourney: JourneyGuest | null = null;
  /** City: when the local player went down, for the plinth's fifteen-second stand-up. */
  private localDownedAt = 0;
  /** Guest-side cosmetic layer: orbitals/auras on replicas the host simulates. */
  private replicaFxG: Phaser.GameObjects.Graphics | null = null;
  private orbitAngle = 0;

  private downedBanner: Phaser.GameObjects.Text | null = null;
  private reviveHint: Phaser.GameObjects.Text | null = null;
  private waveLabel: Phaser.GameObjects.Text | null = null;
  private shardLabel: Phaser.GameObjects.Text | null = null;
  private leaveBtn: Phaser.GameObjects.Rectangle | null = null;
  private leaveLabel: Phaser.GameObjects.Text | null = null;

  private readonly msgHandler = (msg: NetMsg, from: number) => this.onMessage(msg, from);
  private readonly statusHandler = () => this.onStatusChange();
  private readonly peersHandler = () => this.onPeersChanged();
  private readonly onPlayerDamaged = (amount: number) => {
    if (amount > 0 && !this.matchEnded) Net.send({ t: 'hit', amount });
  };
  private readonly onLocalDefeated = () => {
    if (this.localDowned || this.matchEnded) return;
    this.localDowned = true;
    this.localDownedAt = this.api.scene.time.now;
    this.api.player.downed = true;
    this.reviveProgress = 0;
    this.downedBanner?.setVisible(true);
    if (!this.journey) this.api.showFloatingText(this.api.player.x, this.api.player.y - 50, 'DOWNED! An ally must revive you', '#ff6666');
    this.sendState(true);
  };
  private readonly onPlayerCast = (abilityId: string) => {
    if (this.matchEnded) return;
    const now = Date.now();
    if (now - (this.lastCastSent.get(abilityId) ?? 0) < CAST_DEDUPE_MS) return;
    this.lastCastSent.set(abilityId, now);
    const aim = this.api.aim();
    Net.send({ t: 'cast', id: abilityId, tx: aim.x, ty: aim.y });
  };

  /** Host-only hooks wired into InvasionKit — see InvasionCoopHooks. */
  private readonly hostHooks = {
    spawnMultiplier: 2,
    extraTargets: (room: number): Fighter[] => this.allies
      .filter((a) => !a.gone && a.room === room)
      .map((a) => a.fighter),
    onAllyBite: (target: Fighter, damage: number, x: number, y: number) => {
      const ally = this.allies.find((a) => a.fighter === target);
      if (!ally || ally.gone) return;
      Net.sendTo(ally.slot, { t: 'allyBite', damage });
      if (ally.room === this.myRoom()) this.api.spawnHitFlash(x, y, 0x88aa33);
    },
    allySlots: (): number[] => this.allies.filter((a) => !a.gone).map((a) => a.slot),
    onHuskDefeated: (husk: Husk, reward: number) => {
      Net.send({ t: 'huskDeath', id: husk.netId, reward, x: husk.x, y: husk.y });
    },
    onWaveCleared: (wave: number, bonus: number) => {
      Net.send({ t: 'waveClear', wave, bonus });
    },
    onFx: (fx: InvasionFx) => {
      Net.send({ t: 'huskFx', fx });
    },
    onBossSpawned: (name: string, color: string) => {
      Net.send({ t: 'boss', name, color });
    },
    onWaveAnnounced: (wave: number, room: number) => {
      Net.send({ t: 'waveWarn', wave, room });
    },
    onRoomLost: (room: number) => {
      Net.send({ t: 'roomLost', room });
    },
    onApocalypse: () => {
      Net.send({ t: 'apoc' });
    },
    onTonicTaken: (slot: number) => {
      Net.send({ t: 'tonic', slot });
    },
    onCorruption: (room: number, kind: 'seeded' | 'taken' | 'cleansed') => {
      Net.send({ t: 'corrupt', room, kind });
    },
    onCityWave: (wave: number, lanes: number[]) => {
      Net.send({ t: 'cityWarn', wave, lanes });
    },
    onJourney: (e: JourneyEv) => { Net.send({ t: 'jEv', e }); },
    journeyAllies: () => this.allies.filter((a) => !a.gone).map((a) => ({ slot: a.slot, fighter: a.fighter, downed: a.downed })),
    reviveSlot: (slot: number) => { if (slot < 0) this.onRevived(); else this.reviveTeammate(slot); },
  };

  constructor(private api: InvasionCoopArenaApi) {}

  /** Mutable so a City run can drop the mansion's flat ×2 — the City scales by party size itself. */

  /** (Re)initialise for a fresh co-op run. Called from ArenaScene.create(). */
  reset(isHost: boolean, difficulty: InvasionDifficultyDef, city: CityRunOptions | null = null, party?: CoopParty, journey: JourneyRunOptions | null = null): void {
    this.detach();
    this.isHost = isHost;
    this.city = city;
    this.journey = journey;
    this.party = party ?? { npcSlot: isHost ? 1 : 0, extras: [] };
    const humans = 2 + this.party.extras.length;
    // The City counts the extra humans in its own party maths; the mansion just sends more.
    this.hostHooks.spawnMultiplier = city || journey ? 1 : humans;
    this.difficulty = difficulty;
    this.castQueue = [];
    this.lastCastSent.clear();
    this.lastStateSentAt = 0;
    this.lastSnapSentAt = 0;
    this.matchEnded = false;
    this.runEndSent = false;
    this.localDowned = false;
    this.reviveSlot = -1;
    this.reviveProgress = 0;
    this.wave = 0;
    this.shards = 0;
    this.remaining = 0;
    this.guestWarnedWave = -1;
    this.buildAllies();

    for (const rep of this.huskReplicas.values()) { this.api.removeEnemy(rep.husk); rep.husk.destroy(); }
    this.huskReplicas.clear();
    for (const s of this.ghostShots) s.gfx.destroy();
    this.ghostShots = [];

    // Either side may reach an ally's torch — the first one standing in our room.
    this.api.invasionKit.allyProbe = () => {
      const a = this.allies.find((x) => !x.gone && x.room === this.myRoom());
      return a ? { fighter: a.fighter, room: a.room } : null;
    };

    // The guest walks its own copy of the mansion (layout and travel are
    // deterministic); only room HP/loss/target arrive from the host's snaps.
    if (!isHost && journey) {
      const api = this.api;
      const guest = new JourneyGuest({
        get scene() { return api.scene; },
        get player() { return api.player; },
        mySlot: Net.mySlot,
        harm: difficulty.dmgMult,
        husks: () => api.invasionKit.livingHusks(),
        allies: () => this.allies.filter((a) => !a.gone).map((a) => ({ slot: a.slot, x: a.fighter.x, y: a.fighter.y, downed: a.downed })),
        sendHold: (h) => Net.send({ t: 'jAct', h }),
        onScreen: (s) => { api.invasionKit.setGuestRoom(s); this.refreshReplicaVisibility(); this.sendState(true); },
        standPlayer: (frac) => { this.onRevived(); api.player.heal(Math.round(api.player.maxHp * frac)); },
      }, journey.isle);
      this.guestJourney = guest;
      this.replicaFxG?.destroy();
      this.replicaFxG = api.scene.add.graphics().setDepth(3.5);
      api.invasionKit.setGuestRoom(0);
      api.invasionKit.guestJourneyE = (k) => guest.handleE(k);
      api.invasionKit.guestMutationSpeed = () => guest.speedMult();
      api.invasionKit.guestRelay = null;
      api.invasionKit.guestMansionHook = null;
    } else if (!isHost && city) {
      const api = this.api;
      this.guestCity = new CityGuest({
        get scene() { return api.scene; },
        get player() { return api.player; },
        get loadout() { return api.cityLoadout; },
        onRoomChanged: (room) => {
          this.api.invasionKit.setGuestRoom(room);
          this.refreshReplicaVisibility();
          this.sendState(true);
        },
        sendPick: (kind, id) => Net.send({ t: 'cityPick', kind, id }),
        latchPointer: () => this.api.latchPointer(),
        showFloatingText: (x, y, t, c) => this.api.showFloatingText(x, y, t, c),
        livingHusks: () => this.api.invasionKit.livingHusks(),
        get projectiles() { return api.invasionKit.playerProjectiles; },
      });
      this.api.invasionKit.setGuestRoom(this.guestCity.currentRoom);
      const guestCity = this.guestCity;
      this.api.invasionKit.guestMutationSpeed = () => guestCity.mutations.speedMult() * guestCity.relics.speedMult;
      this.replicaFxG?.destroy();
      this.replicaFxG = this.api.scene.add.graphics().setDepth(3.5);
      this.api.invasionKit.guestRelay = null;
      this.api.invasionKit.guestMansionHook = null;
      this.api.invasionKit.guestOverlayProbe = () => !!this.guestCity?.isDraftOpen;
      this.api.invasionKit.prepareGuestContents(true);
    } else if (!isHost) {
      if (!this.guestMansion) {
        this.guestMansion = new Mansion(this.api.scene, {
          onRoomChanged: (room) => {
            this.api.invasionKit.setGuestRoom(room);
            this.refreshReplicaVisibility();
            this.sendState(true);
          },
        });
      }
      this.guestMansion.reset();
      this.api.invasionKit.setGuestRoom(this.guestMansion.currentRoom);
      this.replicaFxG?.destroy();
      this.replicaFxG = this.api.scene.add.graphics().setDepth(3.5);
      // The guest walks past the same table, shelf, goo and telescope the host
      // does, so it owns local copies of all four. Tonics and the eye relay
      // back rather than resolving locally — the shelf is shared.
      this.api.invasionKit.guestRelay = {
        onTonic: (slot) => Net.send({ t: 'tonic', slot }),
        onApocalypse: () => Net.send({ t: 'apoc' }),
        onSpend: (amount) => Net.send({ t: 'shardSpend', amount }),
      };
      this.api.invasionKit.guestMansionHook = (on) => this.guestMansion?.setApocalypse(on);
      this.api.invasionKit.prepareGuestContents();
    } else {
      this.api.invasionKit.guestRelay = null;
      this.api.invasionKit.guestMansionHook = null;
    }

    this.api.npc.netGhost = true;
    this.api.npc.downed = false;
    this.api.player.downed = false;
    // The ally sits in the npc slot and its casts are replayed locally, so every
    // npc-owned damage path aims at us. Block them for the run — only husk hits
    // (routed through Fighter.asNonAllyDamage) may touch the local player.
    this.api.player.allyDamageBlocked = true;
    this.api.player.onCastStamp = this.onPlayerCast;
    this.api.player.on('damaged', this.onPlayerDamaged);
    this.api.player.on('defeated', this.onLocalDefeated);
    Net.onMessage(this.msgHandler);
    Net.onStatus(this.statusHandler);
    Net.onPeers(this.peersHandler);
    this.attached = true;

    this.buildHud();

    if (isHost) {
      this.api.invasionKit.reset(difficulty, this.hostHooks, null, city ? { ...city, humans } : null, journey ? { ...journey, humans } : null);
    }

    this.sendState(true);
  }

  /** Remove all listeners and HUD. Safe to call repeatedly; called on scene shutdown. */
  detach(): void {
    if (this.attached) {
      this.attached = false;
      Net.offMessage(this.msgHandler);
      Net.offStatus(this.statusHandler);
      Net.offPeers(this.peersHandler);
      if (this.api.player) {
        this.api.player.allyDamageBlocked = false;
        this.api.player.onCastStamp = null;
        this.api.player.off('damaged', this.onPlayerDamaged);
        this.api.player.off('defeated', this.onLocalDefeated);
      }
    }
    this.destroyLightAllies();
    this.guestMansion?.destroyHud();
    this.guestMansion = null;
    this.guestCity?.destroy();
    this.guestCity = null;
    this.guestJourney?.destroy();
    this.guestJourney = null;
    if (this.api.invasionKit) { this.api.invasionKit.guestMutationSpeed = null; this.api.invasionKit.guestJourneyE = null; }
    this.replicaFxG?.destroy();
    this.replicaFxG = null;
    if (this.api.invasionKit) {
      this.api.invasionKit.allyProbe = null;
      this.api.invasionKit.guestRelay = null;
      this.api.invasionKit.guestMansionHook = null;
      this.api.invasionKit.guestOverlayProbe = null;
      if (!this.isHost) this.api.invasionKit.destroyContents();
    }
    this.destroyHud();
  }

  /** The room the LOCAL player is looking at, on either side of the wire. */
  private myRoom(): number {
    return this.isHost
      ? this.api.invasionKit.currentRoom()
      : (this.guestJourney?.st.s ?? this.guestCity?.currentRoom ?? this.guestMansion?.currentRoom ?? 0);
  }

  /** Per-frame update. */
  update(time: number, delta: number): void {
    if (this.matchEnded) return;
    this.sendState(false);
    for (const a of this.allies) this.interpolateAlly(a);

    if (this.isHost) {
      this.api.invasionKit.update(time, delta);
      this.sendHuskSnap();
      // In the City only the All-Element can lose the run; a downed party just waits on the plinth.
      if (!this.city && !this.journey && this.localDowned && this.allies.every((a) => a.gone || a.downed)) this.finishCoopRun();
    } else {
      this.interpolateHuskReplicas();
      this.updateGhostShots(delta);
      // Guest mansion: door travel, door pulses and the minimap husk counts.
      if (this.guestJourney) {
        this.guestJourney.update(time, delta);
      } else if (this.guestCity) {
        const counts = new Array<number>(ROOM_COUNT).fill(0);
        for (const rep of this.huskReplicas.values()) {
          if (rep.husk.active) counts[rep.husk.roomIndex] = (counts[rep.husk.roomIndex] ?? 0) + 1;
        }
        this.guestCity.update(time, delta, counts);
      } else if (this.guestMansion) {
        const counts = new Array<number>(ROOM_COUNT).fill(0);
        for (const rep of this.huskReplicas.values()) {
          if (rep.husk.active) counts[rep.husk.roomIndex] = (counts[rep.husk.roomIndex] ?? 0) + 1;
        }
        this.guestMansion.update(time, this.api.player, counts);
      }
      this.drawReplicaFx(time, delta);
      // Props, torch and traps are the guest's own — only corruption and husks
      // are the host's.
      this.api.invasionKit.updateGuestContents(time, delta);
    }

    // An ally only shows when you're both in the same room.
    this.updateAllyVisibility(delta);

    this.updateRevive(delta);
    if (this.city) this.tickCityRespawn(time);
  }

  /**
   * City: nobody came, so the All-Element stands its defender back up beside
   * the plinth. Each side runs its own clock for its own player.
   */
  private tickCityRespawn(time: number): void {
    if (!this.localDowned) return;
    const left = Math.max(0, CITY_RESPAWN_MS - (time - this.localDownedAt));
    this.downedBanner?.setText(`⚠ DOWNED — an ally can revive you, or the plinth will in ${Math.ceil(left / 1000)}s`);
    if (left > 0) return;
    if (this.isHost) this.api.invasionKit.jumpToMainStreet();
    else this.guestCity?.jumpHome();
    const p = this.api.player;
    (p.body as Phaser.Physics.Arcade.Body | null)?.reset(this.api.scene.scale.width / 2, this.api.scene.scale.height * 0.2 + 90);
    this.onRevived();
  }

  /** A kit's own news for the ally's machine, sent down the same pipe as a cast. */
  sendMasteryCast(enhId: string): void {
    this.onPlayerCast(enhId);
  }

  /** Replays at most one queued ally cast through the NPC cast path. */
  consumeNpcCast(): string | null {
    if (this.matchEnded) return null;
    const cast = this.castQueue.shift();
    if (!cast) return null;
    // An ally in another room is casting at husks we can't see — replaying it here would
    // throw their fireballs across our screen. Their real damage lands on their own sim.
    const primary = this.primaryAlly();
    if (!primary || primary.gone || primary.room !== this.myRoom()) return null;
    const npc = this.api.npc;
    const ability = npc.element.abilities.find((a) => a.id === cast.id);
    if (!ability) {
      if (isCoopRelayId(cast.id)) this.api.replayNpcMastery(cast.id, cast.tx, cast.ty);
      return null;
    }
    npc.startCooldown(cast.id);
    try {
      ability.cast(this.api.buildNpcContext(cast.tx, cast.ty));
    } catch (e) {
      console.error(`Invasion co-op: failed to replay ally cast ${cast.id}`, e);
    }
    return cast.id;
  }

  /** Leave button (either side): end the run for both players where possible. */
  leaveRun(): void {
    if (this.matchEnded) return;
    if (this.isHost) {
      this.finishCoopRun();
    } else {
      this.matchEnded = true;
      Net.disconnect();
      this.api.endCoopRun(this.wave, this.shards, this.journeyResult());
    }
  }

  /** How far this player's journey got. */
  private journeyResult(): JourneyResult | undefined {
    const g = this.guestJourney;
    if (!g) return this.api.invasionKit.journeyResult ?? undefined;
    return {
      isle: g.journey.isle, escaped: g.st.s >= g.screens.length, section: g.flat?.section ?? g.journey.sections.length - 1,
      screen: Math.max(0, Math.min(g.st.s, g.screens.length - 1)), screens: g.screens.length, ms: g.elapsed, kills: g.st.kl,
    };
  }

  isPlayerDowned(): boolean {
    return this.localDowned;
  }

  /**
   * True while the npc slot's ally is somewhere we can't see (another room, or gone). The
   * arena hides that fighter's rig with it — the sprite alone is not the whole character.
   */
  /**
   * Teammates in our room that can be helped: the npc slot's full replica and every light one,
   * with the slot that owns each body (their health lives on that machine).
   */
  teammates(): { slot: number; fighter: Fighter }[] {
    const room = this.myRoom();
    return this.allies
      .filter((a) => !a.gone && !a.downed && a.room === room && a.fighter.active && a.fighter.hp > 0)
      .map((a) => ({ slot: a.slot, fighter: a.fighter }));
  }

  /** Wood: hand a teammate whatever we just gave their replica — their machine applies it. */
  sendWoodGift(slot: number, g: WoodGift): void {
    if (this.matchEnded) return;
    Net.sendTo(slot, { t: 'woodGift', g });
  }

  /** Teammates lying downed in our room — Wood's ambrosia can stand them up. */
  downedTeammates(): { slot: number; fighter: Fighter }[] {
    const room = this.myRoom();
    return this.allies
      .filter((a) => !a.gone && a.downed && a.room === room && a.fighter.active)
      .map((a) => ({ slot: a.slot, fighter: a.fighter }));
  }

  /** Wood: revive a downed teammate on the spot (the same message a hands-on revive sends). */
  reviveTeammate(slot: number): void {
    const a = this.allies.find((x) => x.slot === slot && !x.gone);
    if (!a || !a.downed || this.matchEnded) return;
    a.downed = false;
    a.fighter.downed = false;
    Net.sendTo(slot, { t: 'revived' });
  }

  isNpcAllyHidden(): boolean {
    const a = this.primaryAlly();
    return !a || a.gone || a.room !== this.myRoom();
  }

  // ── Allies ───────────────────────────────────────────────────────

  private primaryAlly(): Ally | undefined {
    return this.allies.find((a) => a.light === null);
  }

  /** The npc slot plus one light replica per extra player. */
  private buildAllies(): void {
    this.destroyLightAllies();
    const scene = this.api.scene;
    const { width, height } = scene.scale;
    this.allies = [{
      slot: this.party.npcSlot, fighter: this.api.npc, light: null, remote: null,
      room: 0, downed: false, gone: false,
    }];
    this.party.extras.forEach((spec, i) => {
      const c = new Companion(scene, width / 2 + (i - 0.5) * 60, height / 2 + 40, spec.elementId, i);
      c.netGhost = true;
      c.roomIndex = 0;
      const name = ELEMENT_MAP[spec.elementId]?.name ?? spec.elementId;
      c.nameTag.setText(`P${spec.slot + 1} · ${name.toUpperCase()}`);
      this.allies.push({
        slot: spec.slot, fighter: c, light: c, remote: null,
        room: 0, downed: false, gone: false,
      });
    });
  }

  private destroyLightAllies(): void {
    for (const a of this.allies) a.light?.destroy();
    this.allies = this.allies.filter((a) => a.light === null);
  }

  /** Room gate for every ally, plus the light replicas' rigs and name tags. */
  private updateAllyVisibility(delta: number): void {
    const room = this.myRoom();
    for (const a of this.allies) {
      const on = !a.gone && a.room === room;
      const f = a.fighter;
      if (f.visible !== on) {
        f.setVisible(on);
        f.setHealthBarVisible(on);
      }
      const c = a.light;
      if (!c) continue;
      c.roomIndex = a.room;
      c.downed = a.downed;
      c.setAngle(a.downed ? 90 : 0);
      c.nameTag.setVisible(on).setPosition(c.x, c.y - 44);
      if (on) c.setAlpha(c.bodyless ? 0 : (a.downed ? 0.5 : 1));
      c.avatar?.setFacing(c.facingAngle);
      c.avatar?.update(delta, c.x, c.y, on ? (a.downed ? 0.45 : 1) : 0);
    }
  }

  /** A light replica's ally cast something: a swing and a flash where they aimed. */
  private playLightCast(a: Ally, tx: number, ty: number): void {
    const c = a.light;
    if (!c || a.gone || a.room !== this.myRoom()) return;
    const ang = Math.atan2(ty - c.y, tx - c.x);
    c.facingAngle = ang;
    c.avatar?.play('punch', ang);
    const fx = this.api.scene.add.circle(c.x + Math.cos(ang) * 26, c.y + Math.sin(ang) * 26, 20, c.tint, 0.55).setDepth(6);
    this.api.scene.tweens.add({ targets: fx, scale: 1.8, alpha: 0, duration: 260, onComplete: () => fx.destroy() });
  }

  /** Somebody left the room. Their replica stops being a target; their pending draft is waived. */
  private onPeersChanged(): void {
    if (this.matchEnded) return;
    const live = new Set(Net.slots);
    for (const a of this.allies) {
      if (a.gone || live.has(a.slot)) continue;
      a.gone = true;
      a.downed = false;
      a.fighter.setVisible(false);
      a.fighter.setHealthBarVisible(false);
      a.light?.nameTag.setVisible(false);
      if (a.light) a.light.avatar?.update(0, a.light.x, a.light.y, 0);
      this.api.showFloatingText(this.api.player.x, this.api.player.y - 60, `PLAYER ${a.slot + 1} LEFT THE RUN`, '#ffaa66');
      if (this.isHost) this.api.invasionKit.noteAllyPick(a.slot, 'none', '');
    }
  }

  /** Called by ArenaScene when the match ends for any reason. */
  onMatchEnded(): void {
    this.matchEnded = true;
  }

  // ── Internals ────────────────────────────────────────────────────

  private finishCoopRun(): void {
    if (this.runEndSent) return;
    this.runEndSent = true;
    this.matchEnded = true;
    const wavesCompleted = this.api.invasionKit.wavesCompleted;
    const shardsEarned = this.api.invasionKit.shardsEarned;
    const j = this.journeyResult();
    Net.send({ t: 'runEnd', wavesCompleted, shardsEarned, j });
    this.api.endCoopRun(wavesCompleted, shardsEarned, j);
  }

  private sendState(force: boolean): void {
    const now = Date.now();
    if (!force && now - this.lastStateSentAt < STATE_SEND_INTERVAL_MS) return;
    this.lastStateSentAt = now;
    const p = this.api.player;
    const body = p.body as Phaser.Physics.Arcade.Body | null;
    Net.send({
      t: 'state',
      x: p.x,
      y: p.y,
      vx: body?.velocity.x ?? 0,
      vy: body?.velocity.y ?? 0,
      hp: p.hp,
      maxHp: p.maxHp,
      shieldHp: p.shieldHp,
      shieldCharges: p.shieldCharges,
      downed: this.localDowned,
      room: this.myRoom(),
      // Where our torch is pointing — in the apocalypse dark, the ally's beam
      // cutting our fog is the only way to see where they are.
      fa: p.facingAngle,
      sap: Math.round(p.sapHp),
      ghp: Math.round(p.goldHp),
      bhp: Math.round(p.bloodHp),
      tmp: Math.round(p.temperedHp),
    });
  }

  private sendHuskSnap(): void {
    const now = Date.now();
    if (now - this.lastSnapSentAt < SNAP_SEND_INTERVAL_MS) return;
    this.lastSnapSentAt = now;
    const husks: NetHuskState[] = this.api.enemies
      .filter((e): e is Husk => e instanceof Husk)
      // A demon riding a husk is invisible and untouchable — omitting it drops
      // the guest's replica too, and it reappears when the demon is released.
      .filter((h) => !h.possessing)
      .map((h) => ({
        id: h.netId,
        x: h.x,
        y: h.y,
        hp: h.hp,
        maxHp: h.maxHp,
        v: huskVariantIndex(h.variant),
        p: !!h.possessedBy,
        r: h.roomIndex,
      }));
    Net.send({
      t: 'huskSnap',
      wave: this.api.invasionKit.currentWave,
      shards: this.api.invasionKit.shardsEarned,
      // Count husks still queued to spawn too, so the guest's counter matches
      // the host's instead of ticking up as the wave trickles in.
      remaining: this.api.invasionKit.remainingThisWave,
      husks,
      m: this.city || this.journey ? undefined : this.api.invasionKit.mansionState(),
      c: this.api.invasionKit.cityState(),
      j: this.api.invasionKit.journeyState(),
    });
  }

  private interpolateAlly(ally: Ally): void {
    const remote = ally.remote;
    const npc = ally.fighter;
    if (!remote || !npc.active || ally.gone) return;
    const body = npc.body as Phaser.Physics.Arcade.Body | null;
    if (!body) return;

    const ageS = Math.min(EXTRAPOLATION_CAP_MS, Date.now() - remote.recvAt) / 1000;
    const targetX = remote.x + remote.vx * ageS;
    const targetY = remote.y + remote.vy * ageS;
    const dx = targetX - npc.x;
    const dy = targetY - npc.y;

    if (Math.hypot(dx, dy) > SNAP_DISTANCE) {
      body.reset(targetX, targetY);
      return;
    }
    body.setVelocity(dx * 10, dy * 10);
  }

  /**
   * Replay a host-side husk effect locally. Every branch here is cosmetic:
   * damage from explosions and shots is resolved on the host and arrives
   * separately as an 'allyBite'. Effects stamped with a room the guest isn't
   * looking at are skipped outright.
   */
  private playFx(fx: InvasionFx): void {
    const scene = this.api.scene;
    if (fx.rm !== undefined && fx.rm !== this.myRoom()) return;
    switch (fx.k) {
      case 'boom': {
        const ring = scene.add.circle(fx.x, fx.y, fx.r, fx.c ?? 0xff5522, 0.45).setDepth(6).setScale(0.25);
        scene.tweens.add({ targets: ring, scaleX: 1, scaleY: 1, alpha: 0, duration: 320, onComplete: () => ring.destroy() });
        scene.cameras.main.shake(160, 0.004);
        break;
      }
      case 'warn':
        // A boss telegraph. The host owns the blast; this is only the warning,
        // and the guest has to see it or the fight is unplayable for them.
        this.api.invasionKit.drawBossWarning(fx.x, fx.y, fx.r, fx.c, fx.ms, fx.ring, this.myRoom());
        break;
      case 'heal': {
        const ring = scene.add.circle(fx.x, fx.y, fx.r, 0x66ff88, 0.18).setDepth(3).setScale(0.4);
        scene.tweens.add({ targets: ring, scaleX: 1, scaleY: 1, alpha: 0, duration: 500, onComplete: () => ring.destroy() });
        break;
      }
      case 'lane':
        this.api.invasionKit.drawLane(fx.x, fx.y, fx.x2, fx.y2, fx.c, fx.ms);
        break;
      case 'shot': {
        const gfx = scene.add.circle(fx.x, fx.y, fx.rr ?? 7, fx.c ?? 0x9944cc, 1)
          .setDepth(7).setStrokeStyle(2, 0x220022, 0.8);
        this.ghostShots.push({ gfx, vx: fx.vx, vy: fx.vy, expiresAt: Date.now() + fx.ms, room: fx.rm ?? this.myRoom() });
        break;
      }
      case 'possess': {
        const ring = scene.add.circle(fx.x, fx.y, 60, 0x880022, 0.45).setDepth(6).setScale(0.25);
        scene.tweens.add({ targets: ring, scaleX: 1, scaleY: 1, alpha: 0, duration: 320, onComplete: () => ring.destroy() });
        this.api.showFloatingText(fx.x, fx.y - 44, 'POSSESSED!', '#ff4466');
        break;
      }
      case 'bolt':
        this.api.invasionKit.drawLightning(fx.x, fx.y, fx.c);
        break;
      case 'zone': {
        const zone = scene.add.circle(fx.x, fx.y, fx.r, fx.c, 0.22).setDepth(3.5);
        scene.tweens.add({
          targets: zone, alpha: 0, duration: Math.min(fx.ms, 5000),
          onComplete: () => zone.destroy(),
        });
        break;
      }
    }
  }

  /** Drift the cosmetic husk shots the host told us about, and retire them. */
  private updateGhostShots(delta: number): void {
    if (this.ghostShots.length === 0) return;
    const dt = delta / 1000;
    const now = Date.now();
    const room = this.myRoom();
    for (let i = this.ghostShots.length - 1; i >= 0; i--) {
      const s = this.ghostShots[i];
      s.gfx.x += s.vx * dt;
      s.gfx.y += s.vy * dt;
      s.gfx.setVisible(s.room === room);
      // Pop it on contact so the visual lands with the host's damage report,
      // rather than sailing on through whoever it just hit.
      const hit = s.room === room && [this.api.player, ...this.allies.filter((a) => !a.gone && a.room === room).map((a) => a.fighter)]
        .some((f) => f.active && f.hp > 0 && Phaser.Math.Distance.Between(s.gfx.x, s.gfx.y, f.x, f.y) <= 22 + 22 * f.sizeMult);
      if (hit || now >= s.expiresAt) {
        s.gfx.destroy();
        this.ghostShots.splice(i, 1);
      }
    }
  }

  /** Re-gate every replica's visibility after the guest walks through a door. */
  private refreshReplicaVisibility(): void {
    const room = this.myRoom();
    for (const rep of this.huskReplicas.values()) {
      if (!rep.husk.active) continue;
      const inRoom = rep.husk.roomIndex === room;
      rep.husk.setVisible(inRoom);
      rep.husk.setHealthBarVisible(inRoom && rep.husk.hp > 0);
    }
  }

  /**
   * Guest-side cosmetic layer: the host simulates orbitals and auras, but
   * their damage arrives as plain 'allyBite's — draw the shapes locally so the
   * guest can at least see what's hitting them.
   */
  private drawReplicaFx(time: number, delta: number): void {
    const g = this.replicaFxG;
    if (!g) return;
    g.clear();
    this.orbitAngle += (delta / 1000) * 2.4;
    const room = this.myRoom();
    for (const rep of this.huskReplicas.values()) {
      const h = rep.husk;
      if (!h.active || h.hp <= 0 || h.roomIndex !== room) continue;
      const el = h.variant.elementId;
      if (el === 'gravity' || el === 'magnet') {
        const count = el === 'magnet' ? 3 : 2;
        const radius = el === 'magnet' ? 62 : 52;
        for (let i = 0; i < count; i++) {
          const a = this.orbitAngle + (i / count) * Math.PI * 2;
          g.fillStyle(el === 'magnet' ? 0xcc2244 : 0x8844cc, 0.85);
          g.fillCircle(h.x + Math.cos(a) * radius, h.y + Math.sin(a) * radius, 8);
        }
      } else if (el === 'radiation') {
        g.lineStyle(2, 0x7cff3d, 0.25 + Math.sin(time / 200) * 0.12);
        g.strokeCircle(h.x, h.y, 84);
      } else if (el === 'conquest') {
        g.lineStyle(2, 0xc23a2e, 0.3);
        g.strokeCircle(h.x, h.y, 140);
      }
    }
  }

  /** Guest-side wave warning — the host's own banner lives inside InvasionKit. */
  private showGuestWarning(wave: number, room: number): void {
    const scene = this.api.scene;
    const meta = ROOM_META[room];
    const { width } = scene.scale;
    const text = scene.add.text(width / 2, WAVE_BANNER_Y,
      `WAVE ${wave}  —  ${meta.emoji} THEY'RE COMING FOR THE ${meta.name}!`, {
        fontSize: '20px', fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif',
        color: '#ffcc66', stroke: '#1d2e0f', strokeThickness: 4,
      }).setOrigin(0.5).setDepth(25);
    scene.tweens.add({ targets: text, alpha: 0, delay: 4200, duration: 700, onComplete: () => text.destroy() });
  }

  /**
   * Guest → host: Silence Mastery is steering husk `id`. We drive our own replica so it
   * stays responsive under our hand, and stream the result for the host to mirror onto
   * the real husk. No-op as host or offline, where the husk is already ours to move.
   */
  sendHuskPuppet(id: number, on: boolean, x: number, y: number): void {
    if (this.isHost) return;
    Net.send({ t: 'huskPuppet', id, on, x, y });
  }

  private interpolateHuskReplicas(): void {
    const now = this.api.scene.time.now;
    for (const rep of this.huskReplicas.values()) {
      if (!rep.husk.active) continue;
      // A husk we are currently possessing is driven by SilenceKit, not by the snap
      // stream — lerping it back toward the host's stale position would fight the hand
      // that is steering it.
      if (rep.husk.puppetControlledUntil > now) continue;
      const body = rep.husk.body as Phaser.Physics.Arcade.Body | null;
      if (!body) continue;
      const dx = rep.targetX - rep.husk.x;
      const dy = rep.targetY - rep.husk.y;
      if (Math.hypot(dx, dy) > SNAP_DISTANCE) {
        body.reset(rep.targetX, rep.targetY);
      } else {
        body.setVelocity(dx * 8, dy * 8);
      }
    }
  }

  private updateRevive(delta: number): void {
    const room = this.myRoom();
    const downed = this.localDowned ? [] : this.allies.filter((a) => !a.gone && a.downed);
    if (downed.length === 0) {
      this.reviveSlot = -1;
      this.reviveProgress = 0;
      this.reviveHint?.setText('');
      return;
    }
    // Rooms share screen coordinates, so a bare distance check could "revive
    // through a wall" — you must actually be in the same room.
    const here = downed.filter((a) => a.room === room);
    if (here.length === 0) {
      this.reviveSlot = -1;
      this.reviveProgress = 0;
      this.reviveHint?.setText(downed.length > 1 ? 'Allies are down in other rooms!' : 'An ally is down in another room!');
      return;
    }
    const p = this.api.player;
    let near: Ally | null = null;
    let best = REVIVE_RADIUS;
    for (const a of here) {
      const d = Phaser.Math.Distance.Between(p.x, p.y, a.fighter.x, a.fighter.y);
      if (d <= best) { best = d; near = a; }
    }
    if (!near) {
      this.reviveSlot = -1;
      this.reviveProgress = 0;
      this.reviveHint?.setText('Stand by a downed ally to revive them');
      return;
    }
    if (near.slot !== this.reviveSlot) { this.reviveSlot = near.slot; this.reviveProgress = 0; }
    this.reviveProgress += delta;
    const pct = Math.min(100, Math.round((this.reviveProgress / REVIVE_DURATION_MS) * 100));
    this.reviveHint?.setText(`REVIVING P${near.slot + 1}… ${pct}%`);
    if (this.reviveProgress >= REVIVE_DURATION_MS) {
      this.reviveProgress = 0;
      this.reviveSlot = -1;
      Net.sendTo(near.slot, { t: 'revived' });
      near.downed = false;
      near.fighter.downed = false;
      this.api.showFloatingText(near.fighter.x, near.fighter.y - 40, 'ALLY REVIVED!', '#66ff88');
    }
  }

  private onRevived(): void {
    if (!this.localDowned) return;
    this.localDowned = false;
    const p = this.api.player;
    p.downed = false;
    p.hp = Math.max(1, Math.round(p.maxHp * REVIVE_HP_FRACTION));
    this.downedBanner?.setVisible(false);
    this.api.showFloatingText(p.x, p.y - 50, 'REVIVED!', '#66ff88');
    this.sendState(true);
  }

  private applyHuskSnap(msg: Extract<NetMsg, { t: 'huskSnap' }>): void {
    this.wave = msg.wave;
    this.shards = msg.shards;
    this.remaining = msg.remaining;
    // The host already nets out anything either of us has spent on the sky.
    this.api.invasionKit.setGuestShardTotal(msg.shards);
    if (msg.m && this.guestMansion) {
      // The snap is the backstop for the 'apoc' message: a guest that joined
      // late, or dropped the packet, still ends up in the same house.
      if (msg.m.ap) this.api.invasionKit.beginApocalypse();
      this.guestMansion.applyRemoteState(msg.m.hp, msg.m.lost, msg.m.target, msg.m.t2 ?? -1, !!msg.m.ap);
      // The host owns corruption and the shared shelf; adopt both wholesale.
      if (msg.m.co) {
        const levels = this.api.invasionKit.applyRemoteCorruption(msg.m.co.map((v) => v / 255));
        this.guestMansion.setCorruptionReadout(levels);
      }
      if (msg.m.tn !== undefined) this.api.invasionKit.applyRemoteTonics(msg.m.tn);
    }
    if (msg.c) this.guestCity?.applySnap(msg.c);
    if (msg.j) this.guestJourney?.apply(msg.j);
    this.updateGuestHud();

    const myRoom = this.myRoom();
    const seen = new Set<number>();
    for (const hs of msg.husks) {
      seen.add(hs.id);
      const rep = this.huskReplicas.get(hs.id);
      if (!rep) {
        const variant = huskVariantFromIndex(hs.v ?? 0);
        const husk = new Husk(this.api.scene, hs.x, hs.y, hs.maxHp, 0, 0, 950, variant);
        husk.dress();
        husk.netId = hs.id;
        husk.netGhost = true;
        husk.hp = hs.hp;
        husk.roomIndex = hs.r ?? 0;
        if (hs.p) husk.setTint(0xaa1133);
        husk.onGhostDamage = (amount, opts) => {
          Net.send({ t: 'huskDamage', id: hs.id, amount, ...(opts?.scorch ? { sc: 1 as const } : {}) });
          if (opts?.scorch) husk.addScorch(amount);
          this.guestCity?.mutations.onHuskHit(husk, amount);
          this.guestCity?.relics.onHitDealt(husk, amount);
          if (husk.visible) this.api.spawnDamageNumber(husk.x, husk.y - 20, amount);
        };
        husk.onGhostStatus = (s) => Net.send({ t: 'huskStatus', id: hs.id, s });
        this.api.addEnemy(husk);
        if (husk.roomIndex !== myRoom) {
          husk.setVisible(false);
          husk.setHealthBarVisible(false);
        }
        this.huskReplicas.set(hs.id, { husk, targetX: hs.x, targetY: hs.y, possessed: !!hs.p });
      } else {
        rep.targetX = hs.x;
        rep.targetY = hs.y;
        rep.husk.roomIndex = hs.r ?? 0;
        const inRoom = rep.husk.roomIndex === myRoom;
        if (rep.husk.visible !== inRoom) {
          rep.husk.setVisible(inRoom);
          rep.husk.setHealthBarVisible(inRoom && rep.husk.hp > 0);
        }
        rep.husk.netSyncVitals(hs.hp, hs.maxHp, 0, 0);
        // Possession can start or end mid-life; keep the tint in step.
        if (rep.possessed !== !!hs.p) {
          rep.possessed = !!hs.p;
          // The body colour lives in the texture, so un-possessing clears the
          // tint rather than re-applying the variant colour on top of itself.
          if (rep.possessed) rep.husk.setTint(0xaa1133); else rep.husk.clearTint();
        }
      }
    }
    for (const [id, rep] of [...this.huskReplicas]) {
      if (!seen.has(id)) { this.api.removeEnemy(rep.husk); rep.husk.destroy(); this.huskReplicas.delete(id); }
    }
  }

  private applyHuskDeath(id: number, reward: number, x: number, y: number): void {
    this.shards += reward;
    this.updateGuestHud();
    const rep = this.huskReplicas.get(id);
    // A kill in another room pays the shared purse, but its pop-up stays over there.
    if (reward > 0 && !this.guestJourney && rep && rep.husk.roomIndex === this.myRoom()) this.api.showFloatingText(x, y - 30, `+${reward} 🩸`, '#cc44ff');
    if (!rep) return;
    if (reward > 0) {
      const v = rep.husk.variant;
      note({ on: 'husk', element: v.elementId, tier: v.tier ?? 0, category: v.category, boss: !!v.isBoss, difficulty: this.difficulty.id });
    }
    this.huskReplicas.delete(id);
    const husk = rep.husk;
    husk.hideHealthBar();
    husk.setTint(0x334411);
    this.api.scene.tweens.add({
      targets: husk,
      scaleX: 0.3,
      scaleY: 0.3,
      alpha: 0,
      duration: 350,
      ease: 'Power2',
      onComplete: () => { this.api.removeEnemy(husk); if (husk.scene) husk.destroy(); },
    });
  }

  private onMessage(msg: NetMsg, from: number): void {
    if (this.matchEnded) return;
    const ally = this.allies.find((a) => a.slot === from && !a.gone);
    switch (msg.t) {
      case 'state': {
        if (!ally) break;
        ally.remote = { x: msg.x, y: msg.y, vx: msg.vx, vy: msg.vy, recvAt: Date.now() };
        ally.fighter.netSyncVitals(msg.hp, msg.maxHp, msg.shieldHp, msg.shieldCharges);
        ally.fighter.sapHp = msg.sap ?? 0;
        ally.fighter.goldHp = msg.ghp ?? 0;
        ally.fighter.bloodHp = msg.bhp ?? 0;
        ally.fighter.temperedHp = msg.tmp ?? 0;
        ally.downed = msg.downed ?? false;
        ally.fighter.downed = ally.downed;
        const moved = ally.room !== (msg.room ?? 0);
        ally.room = msg.room ?? 0;
        if (msg.fa !== undefined) ally.fighter.facingAngle = msg.fa;
        // Walking out mid-cast: whatever the full replica still had queued belongs to the old room.
        if (moved && !ally.light) this.castQueue = [];
        break;
      }
      case 'woodGift':
        if (ally && msg.g) this.api.onWoodGift(msg.g);
        break;
      case 'cast':
        if (!ally) break;
        // A light ally has no kit here to hand a relay to, and it is not a cast to act out.
        if (ally.light) { if (!isCoopRelayId(msg.id)) this.playLightCast(ally, msg.tx, msg.ty); }
        else this.castQueue.push({ id: msg.id, tx: msg.tx, ty: msg.ty });
        break;
      case 'hit': {
        const f = ally?.fighter;
        if (f?.active && f.visible) this.api.spawnDamageNumber(f.x, f.y - 34, msg.amount);
        break;
      }
      case 'huskSnap':
        if (!this.isHost) this.applyHuskSnap(msg);
        break;
      case 'huskDeath':
        if (!this.isHost) this.applyHuskDeath(msg.id, msg.reward, msg.x, msg.y);
        break;
      case 'waveClear':
        if (!this.isHost) {
          this.shards += msg.bonus;
          note({ on: 'wave', wave: msg.wave, difficulty: this.difficulty.id });
          this.updateGuestHud();
          this.api.showFloatingText(this.api.player.x, this.api.player.y - 50, `WAVE ${msg.wave} CLEARED  +${msg.bonus} 🩸`, '#88ff44');
          this.guestCity?.openDraft(msg.wave);
        }
        break;
      case 'cityWarn':
        if (!this.isHost) this.guestCity?.showWarning(msg.wave, msg.lanes);
        break;
      case 'jEv':
        if (!this.isHost) this.guestJourney?.onEvent(msg.e, this.api.scene.time.now);
        break;
      case 'jAct':
        if (this.isHost) this.api.invasionKit.journeyDirector?.setIntent(from, msg.h);
        break;
      case 'cityPick':
        if (this.isHost) this.api.invasionKit.noteAllyPick(from, msg.kind, msg.id);
        break;
      case 'huskDamage':
        if (this.isHost) this.api.invasionKit.applyNetworkDamage(msg.id, msg.amount, !!msg.sc);
        break;
      case 'huskStatus':
        if (this.isHost) this.api.invasionKit.applyNetworkStatus(msg.id, msg.s);
        break;
      case 'huskPuppet':
        if (this.isHost) this.api.invasionKit.applyNetworkPuppet(msg.id, msg.on, msg.x, msg.y);
        break;
      case 'huskFx':
        if (!this.isHost) this.playFx(msg.fx);
        break;
      case 'boss':
        if (!this.isHost) this.api.invasionKit.showBossBanner(msg.name, msg.color);
        break;
      case 'waveWarn':
        if (!this.isHost) {
          // An apocalypse wave can announce twice for one wave (two rooms at
          // once); the second call fills in the mansion's secondary target
          // rather than replacing the first.
          if (this.guestWarnedWave === msg.wave && this.guestMansion) {
            this.guestMansion.setTarget(this.guestMansion.targetRoom, msg.room);
          } else {
            this.guestWarnedWave = msg.wave;
            this.guestMansion?.setTarget(msg.room);
            this.api.invasionKit.onWaveBeganLocal();
          }
          this.showGuestWarning(msg.wave, msg.room);
        }
        break;
      case 'roomLost':
        if (!this.isHost) {
          this.api.invasionKit.showRoomLostBanner(msg.room);
          this.api.scene.cameras.main.shake(500, 0.008);
        }
        break;
      // Either player can open the eye; both houses fall in together.
      case 'apoc':
        this.api.invasionKit.beginApocalypse();
        // A guest woke it: the host passes the news on to everyone else.
        if (this.isHost) this.forwardFrom(from, msg);
        break;
      // The shelf is shared. Whoever took the bottle, it is gone for everyone.
      case 'tonic':
        this.api.invasionKit.noteTonicTaken(msg.slot);
        if (this.isHost) this.forwardFrom(from, msg);
        break;
      case 'corrupt':
        if (!this.isHost) this.api.invasionKit.showCorruptionBanner(msg.room, msg.kind);
        break;
      case 'shardSpend':
        if (this.isHost) this.api.invasionKit.noteRemoteSpend(msg.amount);
        break;
      case 'allyBite':
        // A husk on the host's sim bit us — hostile, so it goes through the block.
        Fighter.asNonAllyDamage(() => this.api.player.takeDamage(msg.damage));
        this.api.spawnHitFlash(this.api.player.x, this.api.player.y, 0x88aa33);
        break;
      case 'revived':
        this.onRevived();
        break;
      case 'runEnd':
        this.matchEnded = true;
        this.api.endCoopRun(msg.wavesCompleted, msg.shardsEarned, msg.j);
        break;
      default:
        break;
    }
  }

  /** Host: hand a guest's shared-world news to every other guest. */
  private forwardFrom(from: number, msg: NetMsg): void {
    for (const s of Net.otherSlots) if (s !== from) Net.sendTo(s, msg);
  }

  private onStatusChange(): void {
    if (this.matchEnded) return;
    if (!Net.connected) {
      if (this.isHost) {
        this.finishCoopRun();
      } else {
        this.matchEnded = true;
        this.api.endCoopRun(this.wave, this.shards, this.journeyResult());
      }
    }
  }

  // ── HUD ──────────────────────────────────────────────────────────

  private buildHud(): void {
    this.destroyHud();
    const scene = this.api.scene;
    const { width } = scene.scale;

    this.downedBanner = scene.add.text(width / 2, 100, '⚠ DOWNED — your ally must revive you!', {
      fontSize: '16px', fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif', color: '#ff6666', stroke: '#330000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(30).setVisible(false);

    this.reviveHint = scene.add.text(width / 2, 128, '', {
      fontSize: '13px', fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif', color: '#66ff88',
    }).setOrigin(0.5).setDepth(30);

    if (!this.isHost) {
      this.waveLabel = scene.add.text(width / 2, WAVE_LABEL_Y, '', {
        fontSize: '14px', fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif', color: '#aacc88',
        stroke: '#101c08', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(25);
      this.shardLabel = scene.add.text(width - 16, 16, '🩸 0', {
        fontSize: '16px', fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif', color: '#cc44ff',
      }).setOrigin(1, 0).setDepth(25);
      this.leaveBtn = scene.add.rectangle(62, 30, 92, 30, 0x221111, 0.9)
        .setStrokeStyle(1, 0xcc4444).setDepth(25).setInteractive({ useHandCursor: true });
      this.leaveLabel = scene.add.text(62, 30, '🚪 LEAVE', {
        fontSize: '13px', fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif', color: '#cc6666',
      }).setOrigin(0.5).setDepth(26);
      this.leaveBtn
        .on('pointerover', () => { this.leaveBtn!.setStrokeStyle(2, 0xff8888); this.leaveLabel!.setColor('#ffaaaa'); })
        .on('pointerout', () => { this.leaveBtn!.setStrokeStyle(1, 0xcc4444); this.leaveLabel!.setColor('#cc6666'); })
        .on('pointerdown', () => this.leaveRun());
    }
  }

  private updateGuestHud(): void {
    const target = this.guestMansion?.targetRoom ?? -1;
    const roomName = this.guestCity ? this.guestCity.laneLabel
      : target >= 0 ? `${ROOM_META[target].emoji} ${ROOM_META[target].name}` : undefined;
    if (!this.guestJourney) this.waveLabel?.setText(formatWaveLabel(this.wave, this.remaining, roomName));
    this.shardLabel?.setText(`🩸 ${this.shards}`);
  }

  private destroyHud(): void {
    this.downedBanner?.destroy(); this.downedBanner = null;
    this.reviveHint?.destroy(); this.reviveHint = null;
    this.waveLabel?.destroy(); this.waveLabel = null;
    this.shardLabel?.destroy(); this.shardLabel = null;
    this.leaveBtn?.destroy(); this.leaveBtn = null;
    this.leaveLabel?.destroy(); this.leaveLabel = null;
  }
}
