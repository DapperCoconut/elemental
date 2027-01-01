import { saveKey, isCheatMode } from './Cheats';
import { isProgressLocked } from './ProgressLock';
import { FocusDef, focusesLive, getAllFocuses, getFocusById } from './Focuses';
import { getPerksForElement, perkSlotsFor, splitPerkIds, PERK_SEP } from './Perks';
import { ALT_ULT_SLOT, hasAltUlt } from './AltUlts';

const STORAGE_BASE = 'elemental_save';

// Resolved per call, not cached — the key changes when cheat mode is toggled.
const storageKey = () => saveKey(STORAGE_BASE);

interface SaveData {
  shards: number;
  owned: Record<string, string[]>;   // elementId → owned slot keys
  active: Record<string, string[]>;  // elementId → toggled-on slot keys
  nuclei: number;                    // Elemental Nucleus count
  unlockedElements: string[];        // combined element IDs unlocked via Lab
  gauntletUnlocked: boolean;
  gauntletsCompleted: string[];      // base element IDs of completed gauntlets
  gauntletHardUnlocked: boolean;
  gauntletsCompletedHard: string[]; // base element IDs of hard-mode completed gauntlets
  labLevel: number;                  // 0 = base, 1-3 = upgraded
  corruptShards: number;             // currency earned in Invasion mode
  nightmareFuel: number;             // paid by Harvest's quests and the Elder Mimic; nothing spends it yet
  /** Elemental shards out of the mine's dungeons, elementId -> how many. Spent at the Hub's shrine, or sold. */
  elementShards: Record<string, number>;
  /**
   * Husk variant ids the player has personally put down, in discovery order. Fills the
   * Study's journal — a husk you have never killed is a `???` entry in the book, so the
   * bestiary is earned rather than handed over.
   */
  huskJournal: string[];
  /** True once the cellar's eye has been woken at least once. Gates nothing; it is a memory. */
  apocalypseSeen: boolean;
  unlockedPerks: Record<string, string[]>;   // elementId → owned perk ids
  equippedPerks: Record<string, string>;     // elementId → single equipped perk id
  equippedFocuses: Record<string, string>;   // elementId → its focus id (data/Focuses.ts)
  unlockedFocuses: string[];                 // focus ids this save has made or been given
  infinityBestFightNormal: number;   // furthest fight reached in Infinity (normal)
  infinityBestFightHard: number;     // furthest fight reached in Infinity (hard)
  masteryProgress: Record<string, Record<string, number>>; // elementId -> statKey -> count
  masteryEnabled: Record<string, boolean>;                 // elementId -> enabled
  masteryBinds: Record<string, Record<string, string>>;    // retired: mastery abilities are always on C; old saves keep their binds unread
  achievements: string[];                                  // unlocked achievement ids
  equippedSkins: Record<string, string>;                   // elementId -> equipped skin id
  divineNuclei: number;                // Divine Nucleus count — fuel for the Disgraced Lab
  kingDefeated: boolean;               // true once Venom, under the trapdoor, has been beaten
  devourerDefeated: boolean;           // the same for the hard form
  devourerChoice: string;              // '' | 'spare' | 'kill' — which ending was taken first
  passionQTaps: number;                // taps on Passion's Q row in the info panel — 10 unlocks the toggle
  passionQCensored: boolean;           // whether that toggle is currently on
  paperJournal: Record<string, PaperJournalRecord>; // enemy elementId -> fights won/lost as Paper
  quantumSlots: Record<string, string>; // Quantum: slot key (click/e/r/f/q) -> the elementId whose ability sits on it
  quantumResearched: string[];         // elementIds whose entanglement research is finished (pre-rework: "a+b" bond keys)
  quantumResearching: string;          // the one elementId being worked on now, '' if none
  quantumQuestProgress: Record<string, number>; // "<elementId>:<questId>" -> count so far
  quantumUpgrades: Record<string, boolean>; // Quantum: slot key -> that slot's ability upgrade is switched on (needs Third State)
  quantumPassive: string;              // Quantum mastery: the elementId whose mastery passive rides along, '' if none
  quantumSixth: string;                // Quantum mastery: "<elementId>:<enhId>" on the sixth (G) key, '' if empty
  quantumAltQ: boolean;                // Quantum mastery: the Q slot casts its element's alternate ultimate
  /**
   * Set once `migrateSubterfugeId` has run on this save. It must never run twice: after the
   * rename landed, `quantum` is a live element id again, and a second pass would hand the real
   * Quantum's unlock, upgrades, perks and mastery to Subterfuge.
   */
  migratedSubterfugeId: boolean;
  /** Set once `restoreMagmaChalkIds` has run — see that function. Fresh saves are born stamped. */
  restoredMagmaChalk: boolean;
  /** Set once `retireMagicKit` has run — see that function. Fresh saves are born stamped. */
  retiredMagicKit: boolean;
  /** The `REWORK_REFUNDS` rows already paid out on this save. Fresh saves are born with all of them. */
  refundedReworks: string[];
  /** True once the screwdriver has been picked up off a shop page. */
  screwdriverFound: boolean;
  /**
   * Which shop page it is lying on. Minted the first time the shop is opened and
   * then fixed for the life of the save, so "somewhere in the shop" is a hunt
   * rather than a lottery you re-roll by paging back and forth. -1 = not yet drawn.
   */
  screwdriverPage: number;
  /** secret mode id → which of the four corner screws have been taken out. */
  screwsRemoved: Record<string, number[]>;
  /** Secret mode ids whose plate has come all the way off. */
  secretModesUnlocked: string[];
  /**
   * An unstable synthesis whose Divine Nucleus has been spent and whose
   * stabilisation fight has not been settled yet.
   *
   * Persisted rather than carried in a scene payload so closing the tab
   * mid-loadout does not eat the nucleus silently — the Disgraced Lab offers
   * the fight again on the next visit. It is cleared either way the fight ends:
   * a win grants the element, a loss consumes the forge.
   */
  pendingUnstable: PendingUnstableForge | null;
  /**
   * All-time tally of player deaths by the enemy element that dealt them.
   * Feeds the Reality dungeon's fifth trial — a mirror of whatever has killed
   * this save the most. Only real roster elements are filed here; husks, kings
   * and dungeon hazards have no single element to blame.
   */
  deathsByElement: Record<string, number>;
  /** True once the fountain past the fifth trial has been touched — future dungeon entries skip to the chapel. */
  realityFountainLit: boolean;
  /** True once the piano monologue has played to the end. Later attempts open on a single line. */
  realityIntroSeen: boolean;
  /** True once Reality has been put down. Shrinks the crack and turns it red. */
  realityDefeated: boolean;
  /** Which twin died first on the winning run. Decides whose mastery the shard completes. */
  realityKillOrder: '' | 'chaos-first' | 'order-first';
  /** Stronghold (tower defense): furthest wave cleared, per difficulty id. */
  strongholdBest: Record<string, number>;
  /** Island journeys: screens put behind you in the best run, keyed `isle:difficulty`. All of them = escaped. */
  journeyBest: Record<string, number>;
  /** Element ids whose alternate ultimate has been unlocked (cheats only for now). */
  altUltsUnlocked: string[];
  /** Element ids that fight with the alternate ultimate in place of their base Q. */
  altUltsEquipped: string[];
  /** Time's evolution (2026-12-14): lifetime damage dealt as Time, and the era picked last. */
  timeEvolution: { xp: number; selected: number };
}

/** A forge waiting on its three-on-three. */
export interface PendingUnstableForge {
  /** Element id the synthesis produces. */
  result: string;
  /** The two bases and the binder, in socket order — this is the enemy team. */
  ingredients: string[];
}

/**
 * Paper's Journal tally for one enemy element. Only ever counts fights taken *as Paper* — see
 * `src/data/PaperJournal.ts` for what the numbers buy. Kept past three of each on purpose: the
 * info panel shows the full record even though only the first three of each unlock anything.
 */
export interface PaperJournalRecord {
  wins: number;
  losses: number;
}

/**
 * Subterfuge shipped under the element id `quantum` for its whole life, because it began as
 * a revamp of an element by that name and kept the slot. The id was handed over when the real
 * Quantum element arrived, so every save written before that still files Subterfuge's
 * upgrades, perks, mastery, skins and journal under `quantum`.
 *
 * Rewrites those keys in place. Deliberately does *not* clobber: if a `subterfuge` key somehow
 * already exists it wins, and the stale one is dropped.
 *
 * **Runs exactly once per save, guarded by `migratedSubterfugeId`.** It used to run on every
 * load, which was wrong the moment the real Quantum shipped: `quantum` is a live element id
 * again, so every load ate whatever had just been written under it. Unlocking Quantum from the
 * Amalgam, and buying its Third State upgrade, both landed and were silently rewritten to
 * Subterfuge on the very next read — the upgrade could not be bought at all, in any profile,
 * cheat or not.
 */
function migrateSubterfugeId(d: SaveData): void {
  const OLD = 'quantum';
  const NEW = 'subterfuge';

  // A save that already mentions `subterfuge` anywhere has been through this before — the
  // unguarded version ran on every load, so every save still in circulation has. Its `quantum`
  // keys are therefore the *new* element's, not stale ones, and moving them would be the very
  // theft this guard exists to stop. Only a save that has never heard the name needs the rename.
  const migrated = [
    d.owned, d.active, d.unlockedPerks, d.equippedPerks, d.masteryProgress,
    d.masteryEnabled, d.masteryBinds, d.equippedSkins, d.paperJournal,
  ].some((rec) => NEW in rec)
    || [d.unlockedElements, d.gauntletsCompleted, d.gauntletsCompletedHard].some((l) => l.includes(NEW));
  if (migrated) return;

  // elementId-keyed records
  const records: Array<Record<string, unknown>> = [
    d.owned, d.active, d.unlockedPerks, d.equippedPerks, d.masteryProgress,
    d.masteryEnabled, d.masteryBinds, d.equippedSkins, d.paperJournal,
  ];
  for (const rec of records) {
    if (!(OLD in rec)) continue;
    if (!(NEW in rec)) rec[NEW] = rec[OLD];
    delete rec[OLD];
  }

  // elementId-valued arrays
  const lists: Array<string[]> = [
    d.unlockedElements, d.gauntletsCompleted, d.gauntletsCompletedHard,
  ];
  for (const list of lists) {
    const at = list.indexOf(OLD);
    if (at < 0) continue;
    if (list.includes(NEW)) list.splice(at, 1);
    else list[at] = NEW;
  }
}

/**
 * Undoes a rename that should never have shipped. An abandoned Wax/Clay draft replaced Magma
 * with Wax and Chalk with Clay outright, and its `load()` rewrote every save it touched:
 * `magma` → `wax` and `chalk` → `clay` across the unlock list, the gauntlet lists, the
 * element-keyed records and the pending Lab forge. Magma and Chalk were restored as their own
 * elements (Wax and Clay are independent, cheat-gated test elements), so a save that went
 * through that build is missing both of them and carries their history under the wrong ids.
 *
 * **Runs exactly once per save, guarded by `restoredMagmaChalk`.** Wax and Clay are live ids,
 * so this must never run on every load — see `migrateSubterfugeId` for how that ends. Each key
 * moves back only when its real owner is absent: a cheat profile rebuilt on the current code
 * holds all four legitimately and is left alone.
 *
 * The draft deleted Magma's shop upgrades, perks and mastery progress rather than renaming them,
 * so those cannot be brought back here; the unlock, Paper Journal, skins and death tally can.
 */
function restoreMagmaChalkIds(d: SaveData): void {
  const PAIRS: Array<[string, string]> = [['wax', 'magma'], ['clay', 'chalk']];
  const records: Array<Record<string, unknown>> = [
    d.owned, d.active, d.unlockedPerks, d.equippedPerks, d.masteryProgress,
    d.masteryEnabled, d.masteryBinds, d.equippedSkins, d.paperJournal, d.deathsByElement,
  ];
  const lists: Array<string[]> = [
    d.unlockedElements, d.gauntletsCompleted, d.gauntletsCompletedHard, d.quantumResearched,
  ];
  for (const [WRONG, REAL] of PAIRS) {
    for (const rec of records) {
      if (!(WRONG in rec) || REAL in rec) continue;
      rec[REAL] = rec[WRONG];
      delete rec[WRONG];
    }
    for (const list of lists) {
      const at = list.indexOf(WRONG);
      if (at < 0 || list.includes(REAL)) continue;
      list[at] = REAL;
    }
    if (d.pendingUnstable) {
      if (d.pendingUnstable.result === WRONG) d.pendingUnstable.result = REAL;
      const at = d.pendingUnstable.ingredients.indexOf(WRONG);
      if (at >= 0 && !d.pendingUnstable.ingredients.includes(REAL)) d.pendingUnstable.ingredients[at] = REAL;
    }
  }
}

/**
 * Magic became Math on 2026-11-23 and kept the element id `magic`. Its five shop upgrades, its
 * Thunder and Decay perks and its mastery (Levitate / Transmogrify) all modified spells that no
 * longer exist, so they were removed — and whatever a save paid for them is handed back here:
 * corrupt shards for each upgrade, 4 nuclei for Thunder, a Divine Nucleus for Decay.
 *
 * **Runs exactly once per save, guarded by `retiredMagicKit`.** The id is live, so a second pass
 * would strip and refund whatever Math is given later.
 */
function retireMagicKit(d: SaveData): void {
  const UPGRADE_PRICE: Record<string, number> = { click: 50, e: 75, r: 60, f: 50, q: 100 };
  for (const slot of d.owned.magic ?? []) d.corruptShards += UPGRADE_PRICE[slot] ?? 0;
  delete d.owned.magic;
  delete d.active.magic;
  const perks = d.unlockedPerks.magic ?? [];
  if (perks.includes('thunder')) d.nuclei += 4;
  if (perks.includes('decay')) d.divineNuclei += 1;
  delete d.unlockedPerks.magic;
  delete d.equippedPerks.magic;
  delete d.masteryProgress.magic;
  delete d.masteryEnabled.magic;
  delete d.masteryBinds.magic;
  if (d.quantumPassive === 'magic') d.quantumPassive = '';
  if (d.quantumSixth.startsWith('magic:')) d.quantumSixth = '';
}

/**
 * Upgrades that were replaced by a rework. Whoever bought the old ones gets back what they paid and
 * starts without the new ones: the rule for every rework that gives an element different upgrades.
 *
 * A new rework adds a row at the end with a key never used before, and the **old** prices. Each row
 * runs once per save (`refundedReworks`): the element ids are live, so a second pass would take
 * the new purchases. Never edit or reuse a row that has shipped.
 */
const REWORK_REFUNDS: { key: string; elementId: string; currency: 'shards' | 'corruptShards'; prices: Record<string, number>;
  /** Only the slots priced here were replaced; the rest are kept. */ partial?: boolean }[] = [
  // Conquest became Emotion (2026-11-25), whose own five came on 2026-12-29.
  { key: 'conquest-emotion', elementId: 'conquest', currency: 'corruptShards', prices: { click: 100, e: 200, r: 350, f: 500, q: 750 } },
  // Myth's parry and beast went on 2026-12-29, and Outskilled and Beyonders with them. The other three carried over.
  { key: 'myth-legends', elementId: 'myth', currency: 'corruptShards', prices: { r: 350, f: 500 }, partial: true },
  // Wood's scarecrow-era five went on 2026-12-18 with nothing put in their place; the healer's own came on 2026-12-30.
  { key: 'gluttony-healer', elementId: 'gluttony', currency: 'corruptShards', prices: { click: 100, e: 200, r: 350, f: 500, q: 750 } },
  // Bind's soul-drinking five went on 2026-12-31, when it became the element of links.
  { key: 'bind-links', elementId: 'bind', currency: 'corruptShards', prices: { click: 100, e: 200, r: 350, f: 500, q: 750 } },
  // Sand's ruins, pyramid and trail went on 2026-12-31, and the five that changed them.
  { key: 'dune-adventure', elementId: 'dune', currency: 'corruptShards', prices: { click: 100, e: 200, r: 350, f: 500, q: 750 } },
];

function refundReworks(d: SaveData): void {
  for (const row of REWORK_REFUNDS) {
    if (d.refundedReworks.includes(row.key)) continue;
    d.refundedReworks.push(row.key);
    // A cheat save paid for nothing and is meant to own everything.
    if (isCheatMode()) continue;
    for (const slot of new Set(d.owned[row.elementId] ?? [])) d[row.currency] += row.prices[slot] ?? 0;
    if (row.partial) {
      for (const list of [d.owned, d.active]) if (list[row.elementId]) list[row.elementId] = list[row.elementId].filter((slot) => !(slot in row.prices));
      continue;
    }
    delete d.owned[row.elementId];
    delete d.active[row.elementId];
  }
}

/**
 * Quantum research used to unlock *pairs* ("fire+water"); it now unlocks single elements.
 * Any old pair key counts as both of its halves researched — nobody loses an element they had
 * already earned a bond for. Idempotent: element ids never contain '+'.
 */
function migrateEntanglements(list: string[]): string[] {
  const out: string[] = [];
  for (const key of list) {
    for (const id of key.split('+')) if (id && !out.includes(id)) out.push(id);
  }
  return out;
}

function load(): SaveData {
  try {
    const raw = localStorage.getItem(storageKey());
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      const d: SaveData = {
        shards: parsed.shards ?? 0,
        owned: parsed.owned ?? {},
        active: parsed.active ?? {},
        nuclei: parsed.nuclei ?? 0,
        unlockedElements: parsed.unlockedElements ?? [],
        gauntletUnlocked: parsed.gauntletUnlocked ?? false,
        gauntletsCompleted: parsed.gauntletsCompleted ?? [],
        gauntletHardUnlocked: parsed.gauntletHardUnlocked ?? false,
        gauntletsCompletedHard: parsed.gauntletsCompletedHard ?? [],
        labLevel: parsed.labLevel ?? 0,
        corruptShards: parsed.corruptShards ?? 0,
        nightmareFuel: parsed.nightmareFuel ?? 0,
        elementShards: parsed.elementShards ?? {},
        huskJournal: parsed.huskJournal ?? [],
        apocalypseSeen: parsed.apocalypseSeen ?? false,
        unlockedPerks: parsed.unlockedPerks ?? {},
        equippedPerks: parsed.equippedPerks ?? {},
        equippedFocuses: parsed.equippedFocuses ?? {},
        unlockedFocuses: parsed.unlockedFocuses ?? [],
        infinityBestFightNormal: parsed.infinityBestFightNormal ?? 0,
        infinityBestFightHard: parsed.infinityBestFightHard ?? 0,
        masteryProgress: parsed.masteryProgress ?? {},
        masteryEnabled: parsed.masteryEnabled ?? {},
        masteryBinds: parsed.masteryBinds ?? {},
        achievements: parsed.achievements ?? [],
        equippedSkins: parsed.equippedSkins ?? {},
        divineNuclei: parsed.divineNuclei ?? 0,
        kingDefeated: parsed.kingDefeated ?? false,
        devourerDefeated: parsed.devourerDefeated ?? false,
        devourerChoice: parsed.devourerChoice ?? '',
        passionQTaps: parsed.passionQTaps ?? 0,
        passionQCensored: parsed.passionQCensored ?? false,
        paperJournal: parsed.paperJournal ?? {},
        quantumSlots: parsed.quantumSlots ?? {},
        quantumResearched: migrateEntanglements(parsed.quantumResearched ?? []),
        quantumResearching: (parsed.quantumResearching ?? '').includes('+') ? '' : (parsed.quantumResearching ?? ''),
        quantumQuestProgress: parsed.quantumQuestProgress ?? {},
        quantumUpgrades: parsed.quantumUpgrades ?? {},
        quantumPassive: parsed.quantumPassive ?? '',
        quantumSixth: parsed.quantumSixth ?? '',
        quantumAltQ: parsed.quantumAltQ ?? false,
        migratedSubterfugeId: parsed.migratedSubterfugeId ?? false,
        restoredMagmaChalk: parsed.restoredMagmaChalk ?? false,
        retiredMagicKit: parsed.retiredMagicKit ?? false,
        refundedReworks: parsed.refundedReworks ?? [],
        screwdriverFound: parsed.screwdriverFound ?? false,
        screwdriverPage: parsed.screwdriverPage ?? -1,
        screwsRemoved: parsed.screwsRemoved ?? {},
        secretModesUnlocked: parsed.secretModesUnlocked ?? [],
        pendingUnstable: parsed.pendingUnstable ?? null,
        deathsByElement: parsed.deathsByElement ?? {},
        realityFountainLit: parsed.realityFountainLit ?? false,
        realityIntroSeen: parsed.realityIntroSeen ?? false,
        realityDefeated: parsed.realityDefeated ?? false,
        realityKillOrder: parsed.realityKillOrder ?? '',
        strongholdBest: parsed.strongholdBest ?? {},
        journeyBest: parsed.journeyBest ?? {},
        altUltsUnlocked: parsed.altUltsUnlocked ?? [],
        altUltsEquipped: parsed.altUltsEquipped ?? [],
        timeEvolution: { xp: parsed.timeEvolution?.xp ?? 0, selected: parsed.timeEvolution?.selected ?? 0 },
      };
      if (!d.migratedSubterfugeId) {
        migrateSubterfugeId(d);
        d.migratedSubterfugeId = true;
        // Stamped straight back to disk rather than waiting for the next write: until the flag
        // lands, every load would migrate again and keep eating Quantum's keys.
        save(d);
      }
      if (!d.restoredMagmaChalk) {
        restoreMagmaChalkIds(d);
        d.restoredMagmaChalk = true;
        // Same rule as above: stamped to disk inside load(), or it would fire again next read.
        save(d);
      }
      if (!d.retiredMagicKit) {
        retireMagicKit(d);
        d.retiredMagicKit = true;
        // Same rule again: `magic` is still a live id (it is Math now, and will get upgrades of
        // its own), so an unstamped save would refund Math's purchases on every load.
        save(d);
      }
      if (REWORK_REFUNDS.some((row) => !d.refundedReworks.includes(row.key))) {
        refundReworks(d);
        // Same rule again: the stamp goes to disk inside load().
        save(d);
      }
      // Sanity: clear equipped perk if no longer unlocked. A two-slot element stores both ids
      // joined (see PERK_SEP), so each half is checked; a half that lapsed is dropped alone.
      for (const el of Object.keys(d.equippedPerks)) {
        const kept = splitPerkIds(d.equippedPerks[el]).filter((id) => (d.unlockedPerks[el] ?? []).includes(id));
        if (kept.length === 0) delete d.equippedPerks[el];
        else d.equippedPerks[el] = kept.join(PERK_SEP);
      }
      return d;
    }
  } catch {
    // corrupted save — start fresh
  }
  // A save that never existed has nothing to migrate — born already stamped.
  return { shards: 0, owned: {}, active: {}, nuclei: 0, unlockedElements: [], gauntletUnlocked: false, gauntletsCompleted: [], gauntletHardUnlocked: false, gauntletsCompletedHard: [], labLevel: 0, corruptShards: 0, nightmareFuel: 0, elementShards: {}, huskJournal: [], apocalypseSeen: false, unlockedPerks: {}, equippedPerks: {}, equippedFocuses: {}, unlockedFocuses: [], infinityBestFightNormal: 0, infinityBestFightHard: 0, masteryProgress: {}, masteryEnabled: {}, masteryBinds: {}, achievements: [], equippedSkins: {}, divineNuclei: 0, kingDefeated: false, devourerDefeated: false, devourerChoice: '', passionQTaps: 0, passionQCensored: false, paperJournal: {}, quantumSlots: {}, quantumResearched: [], quantumResearching: '', quantumQuestProgress: {}, quantumUpgrades: {}, quantumPassive: '', quantumSixth: '', quantumAltQ: false, migratedSubterfugeId: true, restoredMagmaChalk: true, retiredMagicKit: true, refundedReworks: REWORK_REFUNDS.map((row) => row.key), screwdriverFound: false, screwdriverPage: -1, screwsRemoved: {}, secretModesUnlocked: [], pendingUnstable: null, deathsByElement: {}, realityFountainLit: false, realityIntroSeen: false, realityDefeated: false, realityKillOrder: '', strongholdBest: {}, journeyBest: {}, altUltsUnlocked: [], altUltsEquipped: [], timeEvolution: { xp: 0, selected: 0 } };
}

function save(data: SaveData): void {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(data));
  } catch {
    // storage unavailable — silently ignore
  }
}

export function getShards(): number {
  return load().shards;
}

/** What an Economy or a Progression Potion does to gains. Bound by `PotionSave`, which reads this file. */
let boost = { earn: (): number => 1, progress: (): number => 1 };
export function bindBoosts(b: typeof boost): void { boost = b; }

/** `flat`: a sale, a refund or a cheat, which an Economy Potion does not add to. */
export function addShards(amount: number, flat = false): void {
  const data = load();
  data.shards += flat || amount <= 0 ? amount : Math.round(amount * boost.earn());
  save(data);
}

export function spendShards(amount: number): boolean {
  const data = load();
  if (data.shards < amount) return false;
  data.shards -= amount;
  save(data);
  return true;
}

export function isUpgradeOwned(elementId: string, slot: string): boolean {
  return (load().owned[elementId] ?? []).includes(slot);
}

export function isUpgradeActive(elementId: string, slot: string): boolean {
  return (load().active[elementId] ?? []).includes(slot);
}

export function purchaseUpgrade(elementId: string, slot: string): void {
  const data = load();
  if (!(data.owned[elementId] ?? []).includes(slot)) {
    data.owned[elementId] = [...(data.owned[elementId] ?? []), slot];
    // Auto-activate on purchase
    data.active[elementId] = [...(data.active[elementId] ?? []), slot];
  }
  save(data);
}

export function toggleUpgrade(elementId: string, slot: string): void {
  const data = load();
  const current = data.active[elementId] ?? [];
  if (current.includes(slot)) {
    data.active[elementId] = current.filter((s) => s !== slot);
  } else {
    data.active[elementId] = [...current, slot];
  }
  save(data);
}

/**
 * The upgrade slots a fight loads for this element. An equipped alternate ultimate rides in
 * this list as the pseudo-slot `alt-q` (ALT_ULT_SLOT) — every fight, the online lobby and a
 * quantum swap already carry upgrade lists end to end, so the choice reaches both sims free.
 */
export function getActiveUpgrades(elementId: string): string[] {
  const d = load();
  const active = d.active[elementId] ?? [];
  return isAltUltEquipped(elementId) ? [...active, ALT_ULT_SLOT] : active;
}

export function isAltUltUnlocked(elementId: string): boolean {
  return load().altUltsUnlocked.includes(elementId) && hasAltUlt(elementId);
}

export function unlockAltUlt(elementId: string): void {
  const data = load();
  if (data.altUltsUnlocked.includes(elementId)) return;
  data.altUltsUnlocked.push(elementId);
  save(data);
}

/** True when this element fights with its alternate ultimate (and still owns it). */
export function isAltUltEquipped(elementId: string): boolean {
  const d = load();
  return d.altUltsEquipped.includes(elementId) && d.altUltsUnlocked.includes(elementId) && hasAltUlt(elementId);
}

export function setAltUltEquipped(elementId: string, on: boolean): void {
  const data = load();
  data.altUltsEquipped = data.altUltsEquipped.filter((id) => id !== elementId);
  if (on) data.altUltsEquipped.push(elementId);
  save(data);
}

export function getNuclei(): number {
  return load().nuclei;
}

export function addNuclei(amount: number): void {
  const data = load();
  data.nuclei += amount;
  save(data);
}

export function spendNucleus(): boolean {
  const data = load();
  if (data.nuclei < 1) return false;
  data.nuclei -= 1;
  save(data);
  return true;
}

export function spendNuclei(n: number): boolean {
  const data = load();
  if (data.nuclei < n) return false;
  data.nuclei -= n;
  save(data);
  return true;
}

export function isPerkUnlocked(elementId: string, perkId: string): boolean {
  return (load().unlockedPerks[elementId] ?? []).includes(perkId);
}

export function unlockPerk(elementId: string, perkId: string): void {
  const data = load();
  if (!(data.unlockedPerks[elementId] ?? []).includes(perkId)) {
    data.unlockedPerks[elementId] = [...(data.unlockedPerks[elementId] ?? []), perkId];
  }
  save(data);
}

export function getUnlockedPerks(elementId: string): string[] {
  return load().unlockedPerks[elementId] ?? [];
}

/** Has this save been given the focus? The plain flag: cheat mode's free use of all of them doesn't count here. */
export function isFocusUnlocked(focusId: string): boolean {
  return load().unlockedFocuses.includes(focusId);
}

/** Hand the save a focus, whatever paid for it. Kept even if its element isn't owned yet. */
export function unlockFocus(focusId: string): void {
  const data = load();
  if (!data.unlockedFocuses.includes(focusId)) data.unlockedFocuses = [...data.unlockedFocuses, focusId];
  save(data);
}

/** The focuses the player may pick for this element: the unlocked ones, or all of them in cheat mode. */
export function getUsableFocuses(elementId: string): FocusDef[] {
  return getAllFocuses(elementId).filter((f) => focusesLive() || isFocusUnlocked(f.id));
}

/** The focus this element fights with, or null. */
export function getEquippedFocus(elementId: string): string | null {
  const def = getFocusById(load().equippedFocuses[elementId]);
  if (def?.elementId !== elementId) return null;
  return focusesLive() || isFocusUnlocked(def.id) ? def.id : null;
}

export function equipFocus(elementId: string, focusId: string | null): void {
  const data = load();
  if (focusId === null) delete data.equippedFocuses[elementId];
  else data.equippedFocuses[elementId] = focusId;
  save(data);
}

/**
 * Every perk forged in the Lab, summed across all elements. Gates the secret
 * door on the last Shop page — the door wants a breadth of mastery, not one
 * element taken far.
 */
export function getTotalForgedPerkCount(): number {
  const perks = load().unlockedPerks;
  let total = 0;
  for (const el of Object.keys(perks)) total += (perks[el] ?? []).length;
  return total;
}

/**
 * The equipped perk as fights receive it. An element with two perk slots stores both ids
 * joined by PERK_SEP, and that joined string is what travels through every scene payload and
 * the online lobby untouched — `ArenaScene.hasPerk` splits it. Retired perks still sitting in
 * an old save are filtered out here rather than deleted from it.
 */
export function getEquippedPerk(elementId: string): string | null {
  const ids = getEquippedPerkIds(elementId);
  return ids.length > 0 ? ids.join(PERK_SEP) : null;
}

/** Each equipped perk id on its own (at most `perkSlotsFor(elementId)` of them). */
export function getEquippedPerkIds(elementId: string): string[] {
  const live = new Set(getPerksForElement(elementId).map((p) => p.id));
  return splitPerkIds(load().equippedPerks[elementId] ?? null)
    .filter((id) => live.has(id))
    .slice(0, perkSlotsFor(elementId));
}

export function isPerkEquipped(elementId: string, perkId: string): boolean {
  return getEquippedPerkIds(elementId).includes(perkId);
}

/**
 * Click a perk row: unequip it if it is on, otherwise equip it — into a free slot, or in place
 * of the oldest pick once every slot is full. One-slot elements behave exactly as before.
 */
export function togglePerkEquipped(elementId: string, perkId: string): void {
  const ids = getEquippedPerkIds(elementId);
  if (ids.includes(perkId)) {
    equipPerk(elementId, ids.filter((id) => id !== perkId).join(PERK_SEP) || null);
    return;
  }
  const next = [...ids, perkId].slice(-perkSlotsFor(elementId));
  equipPerk(elementId, next.join(PERK_SEP));
}

export function equipPerk(elementId: string, perkId: string | null): void {
  const data = load();
  if (perkId === null) {
    delete data.equippedPerks[elementId];
  } else {
    data.equippedPerks[elementId] = perkId;
  }
  save(data);
}

export function isElementUnlocked(id: string): boolean {
  return load().unlockedElements.includes(id);
}

export function unlockElement(id: string): void {
  const data = load();
  if (!data.unlockedElements.includes(id)) {
    data.unlockedElements = [...data.unlockedElements, id];
  }
  save(data);
}

export function isGauntletUnlocked(): boolean {
  return load().gauntletUnlocked;
}

export function unlockGauntlet(): void {
  const data = load();
  data.gauntletUnlocked = true;
  save(data);
}

export function getCompletedGauntlets(): string[] {
  return load().gauntletsCompleted;
}

export function completeGauntlet(elementId: string): void {
  const data = load();
  if (!data.gauntletsCompleted.includes(elementId)) {
    data.gauntletsCompleted = [...data.gauntletsCompleted, elementId];
  }
  save(data);
}

export function isGauntletHardUnlocked(): boolean {
  return load().gauntletHardUnlocked;
}

export function unlockGauntletHard(): void {
  const data = load();
  data.gauntletHardUnlocked = true;
  save(data);
}

export function getCompletedGauntletsHard(): string[] {
  return load().gauntletsCompletedHard;
}

export function completeGauntletHard(elementId: string): void {
  const data = load();
  if (!data.gauntletsCompletedHard.includes(elementId)) {
    data.gauntletsCompletedHard = [...data.gauntletsCompletedHard, elementId];
  }
  save(data);
}

// ── Secret modes ─────────────────────────────────────────────────────
// The screwdriver, the four screws on every difficulty plate, and the modes
// that come off with them. See `src/data/SecretModes.ts` for the table.

export function isScrewdriverFound(): boolean {
  return load().screwdriverFound;
}

export function findScrewdriver(): void {
  const data = load();
  if (data.screwdriverFound) return;
  data.screwdriverFound = true;
  save(data);
}

/**
 * Which shop page the screwdriver is lying on, drawing it once if it has never
 * been placed. `pageCount` is the shop's current page total — a save made
 * before an element was unlocked would otherwise hide it on a page that does
 * not exist yet, so the draw happens on first sight of the real page count.
 */
export function getScrewdriverPage(pageCount: number): number {
  const data = load();
  if (data.screwdriverPage >= 0 && data.screwdriverPage < pageCount) return data.screwdriverPage;
  data.screwdriverPage = Math.floor(Math.random() * Math.max(1, pageCount));
  save(data);
  return data.screwdriverPage;
}

/** Corner indices (0-3) already unscrewed on this mode's plate. */
export function getRemovedScrews(modeId: string): number[] {
  return load().screwsRemoved[modeId] ?? [];
}

/** Idempotent. Returns the new count of removed screws. */
export function removeScrew(modeId: string, corner: number): number {
  const data = load();
  const had = data.screwsRemoved[modeId] ?? [];
  if (had.includes(corner)) return had.length;
  const next = [...had, corner];
  data.screwsRemoved = { ...data.screwsRemoved, [modeId]: next };
  save(data);
  return next.length;
}

export function isSecretModeUnlocked(modeId: string): boolean {
  return load().secretModesUnlocked.includes(modeId);
}

/** Idempotent. Returns true only the first time, so the menu can celebrate once. */
export function unlockSecretMode(modeId: string): boolean {
  const data = load();
  if (data.secretModesUnlocked.includes(modeId)) return false;
  data.secretModesUnlocked = [...data.secretModesUnlocked, modeId];
  save(data);
  return true;
}

export function getUnlockedSecretModes(): string[] {
  return load().secretModesUnlocked;
}

export function getLabLevel(): number {
  return load().labLevel;
}

/** Highest Lab level the Nucleus upgrades climb to. */
export const MAX_LAB_LEVEL = 4;

export function upgradelab(): boolean {
  const data = load();
  if (data.labLevel >= MAX_LAB_LEVEL) return false;
  data.labLevel += 1;
  save(data);
  return true;
}

/** Nightmare Fuel: what a mutation leaves behind. Earned from quests, banked for later. */
export function getNightmareFuel(): number {
  return load().nightmareFuel;
}

export function addNightmareFuel(amount: number): void {
  const data = load();
  data.nightmareFuel += amount;
  save(data);
}

export function getElementShards(id: string): number {
  return load().elementShards[id] ?? 0;
}

/** Element shards of every kind, added up. */
export function getElementShardTotal(): number {
  return Object.values(load().elementShards).reduce((a, b) => a + b, 0);
}

export function addElementShard(id: string): void {
  const data = load();
  data.elementShards = { ...data.elementShards, [id]: (data.elementShards[id] ?? 0) + 1 };
  save(data);
}

/** Give one up. False when there is none to give. */
export function takeElementShard(id: string): boolean {
  const data = load(), n = data.elementShards[id] ?? 0;
  if (n < 1) return false;
  data.elementShards = { ...data.elementShards, [id]: n - 1 };
  save(data);
  return true;
}

export function getCorruptShards(): number {
  return load().corruptShards;
}

export function addCorruptShards(amount: number, flat = false): void {
  const data = load();
  data.corruptShards += flat || amount <= 0 ? amount : Math.round(amount * boost.earn());
  save(data);
}

/** Every husk variant id the player has killed — the Study journal's unlock list. */
export function getHuskJournal(): string[] {
  return load().huskJournal;
}

/** Idempotent. Returns true only on the *first* kill of this variant (worth a banner). */
export function recordHuskKill(variantId: string): boolean {
  const data = load();
  if (data.huskJournal.includes(variantId)) return false;
  data.huskJournal = [...data.huskJournal, variantId];
  save(data);
  return true;
}

export function isApocalypseSeen(): boolean {
  return load().apocalypseSeen;
}

export function markApocalypseSeen(): void {
  const data = load();
  if (data.apocalypseSeen) return;
  data.apocalypseSeen = true;
  save(data);
}

export function spendCorruptShards(amount: number): boolean {
  const data = load();
  if (data.corruptShards < amount) return false;
  data.corruptShards -= amount;
  save(data);
  return true;
}

export function getInfinityBestFight(hardMode: boolean): number {
  const d = load();
  return hardMode ? d.infinityBestFightHard : d.infinityBestFightNormal;
}

export function setInfinityBestFight(fightNum: number, hardMode: boolean): void {
  const data = load();
  if (hardMode) {
    if (fightNum > data.infinityBestFightHard) {
      data.infinityBestFightHard = fightNum;
      save(data);
    }
  } else {
    if (fightNum > data.infinityBestFightNormal) {
      data.infinityBestFightNormal = fightNum;
      save(data);
    }
  }
}

export function getMasteryStat(elementId: string, key: string): number {
  const have = load().masteryProgress[elementId]?.[key] ?? 0;
  // Heist replaced Dark Treachery: what was done toward its "steal 10 ultimates" still counts.
  if (elementId === 'subterfuge' && key === 'heistCash') return Math.max(have, 4 * (load().masteryProgress.subterfuge?.stolenElements ?? 0));
  // Evidence replaced Justice's executions: ten of those were forty exhibits' worth of work.
  if (elementId === 'justice' && key === 'evidence') return Math.max(have, 4 * (load().masteryProgress.justice?.executions ?? 0));
  return have;
}

/** Progress under a Progression Potion. Whole steps stay whole: a half is paid every other time. */
function quicker(n: number): number {
  const m = boost.progress(), x = n * m;
  return m === 1 || !Number.isInteger(n) ? x : Math.floor(x + Math.random());
}

/** Elements the player is only borrowing right now (the Mirror's copies): what they do teaches nothing. */
let borrowedElements: ReadonlySet<string> = new Set();
export function setBorrowedElements(ids: Iterable<string>): void { borrowedElements = new Set(ids); }

export function addMasteryStat(elementId: string, key: string, amount: number): void {
  if (borrowedElements.has(elementId)) return;
  // Practice fights teach you the element; they do not grind it. See ProgressLock.
  if (isProgressLocked()) return;
  const data = load();
  const el = { ...(data.masteryProgress[elementId] ?? {}) };
  el[key] = (el[key] ?? 0) + quicker(amount);
  data.masteryProgress = { ...data.masteryProgress, [elementId]: el };
  save(data);
}

export function recordMasteryBest(elementId: string, key: string, value: number): void {
  if (borrowedElements.has(elementId)) return;
  if (isProgressLocked()) return;
  const data = load();
  const el = { ...(data.masteryProgress[elementId] ?? {}) };
  if (value > (el[key] ?? 0)) {
    el[key] = value;
    data.masteryProgress = { ...data.masteryProgress, [elementId]: el };
    save(data);
  }
}

export function isMasteryEnabled(elementId: string): boolean {
  return load().masteryEnabled[elementId] ?? false;
}

export function setMasteryEnabled(elementId: string, on: boolean): void {
  const data = load();
  data.masteryEnabled = { ...data.masteryEnabled, [elementId]: on };
  save(data);
}

// ── Achievements + skins ─────────────────────────────────────────────

export function isAchievementUnlocked(id: string): boolean {
  return load().achievements.includes(id);
}

/** Idempotent. Returns true only on the first unlock so callers can show the popup once. */
export function unlockAchievement(id: string): boolean {
  // A dummy that cannot fight back is not an achievement. See ProgressLock.
  if (isProgressLocked()) return false;
  const data = load();
  if (data.achievements.includes(id)) return false;
  data.achievements = [...data.achievements, id];
  save(data);
  return true;
}

export function getUnlockedAchievements(): string[] {
  return load().achievements;
}

// ── Venom, the boss (saved as `king…`) ───────────────────────────────────────────────

export function getDivineNuclei(): number {
  return load().divineNuclei;
}

export function addDivineNuclei(amount: number): void {
  const data = load();
  data.divineNuclei += amount;
  save(data);
}

export function spendDivineNuclei(n: number): boolean {
  const data = load();
  if (data.divineNuclei < n) return false;
  data.divineNuclei -= n;
  save(data);
  return true;
}

// ── Unstable synthesis (Disgraced Lab, tier two) ─────────────────────

/** The forge waiting on its stabilisation fight, or null. */
export function getPendingUnstable(): PendingUnstableForge | null {
  return load().pendingUnstable;
}

/**
 * Records a forge whose nucleus has just been spent. Only one can be pending at
 * a time — the lab refuses a second while one is outstanding, so an overwrite
 * here would mean a bug upstream rather than a lost nucleus.
 */
export function setPendingUnstable(forge: PendingUnstableForge): void {
  const data = load();
  data.pendingUnstable = forge;
  save(data);
}

/** Settles the pending forge. `won` grants the element; either way it stops being pending. */
export function resolvePendingUnstable(won: boolean): PendingUnstableForge | null {
  const data = load();
  const forge = data.pendingUnstable;
  if (!forge) return null;
  data.pendingUnstable = null;
  if (won && !data.unlockedElements.includes(forge.result)) {
    data.unlockedElements.push(forge.result);
  }
  save(data);
  return forge;
}

export function isVenomDefeated(): boolean {
  return load().kingDefeated;
}

/** Idempotent. Returns true only on the first kill, so the unlock banner shows once. */
export function markVenomDefeated(): boolean {
  const data = load();
  if (data.kingDefeated) return false;
  data.kingDefeated = true;
  save(data);
  return true;
}

// ── Venom, corrupted (hard mode; the save fields keep an older name, `devourer…`) ────────────────────────────────

/**
 * The two elements the endings of the hard fight grant — kill → justice, spare → dream.
 *
 * Neither is unlockable through the Lab, so they are absent from `RECIPES` and from the
 * abstract ID lists. Anything that wants "every element in the game" (the cheat save above
 * all) has to name them explicitly. `MenuScene.DIVINE_ELEMENTS` is the matching display
 * table — keep the two in step.
 */
export const DIVINE_ELEMENT_IDS: string[] = ['justice', 'dream'];

export function isVenomHardDefeated(): boolean {
  return load().devourerDefeated;
}

/** '' until the fight has been finished once; then whichever ending was taken. */
export function getVenomHardChoice(): '' | 'spare' | 'kill' {
  const c = load().devourerChoice;
  return c === 'spare' || c === 'kill' ? c : '';
}

/**
 * Records a finished hard-mode fight and the ending taken. Returns true only on
 * the first clear, so the results screen can pay the first kill properly.
 * The choice is only written once — the first ending is the canonical one, but
 * either element stays unlocked once earned.
 */
export function markVenomHardDefeated(choice: 'spare' | 'kill'): boolean {
  const data = load();
  const first = !data.devourerDefeated;
  data.devourerDefeated = true;
  if (!data.devourerChoice) data.devourerChoice = choice;
  save(data);
  return first;
}

// ── Reality (the crack behind the title screen) ──────────────────────

/**
 * Files one player death under the element that dealt it. ArenaScene calls this
 * from the player's `defeated` handler; it is the only writer. Practice fights
 * are locked out the same way every other tally is.
 */
export function recordDeathToElement(elementId: string): void {
  if (isProgressLocked()) return;
  const data = load();
  data.deathsByElement = {
    ...data.deathsByElement,
    [elementId]: (data.deathsByElement[elementId] ?? 0) + 1,
  };
  save(data);
}

/**
 * The element this save has died to the most. `isValid` is the caller's roster
 * test (PlayerData cannot import ElementRoster — the import runs the other
 * way), so a renamed or deleted element can never be asked to fight. Null when
 * nothing valid has a single kill on record.
 */
export function mostDiedToElement(isValid: (id: string) => boolean): string | null {
  const tally = load().deathsByElement;
  let best: string | null = null;
  let bestCount = 0;
  for (const id of Object.keys(tally)) {
    if (!isValid(id)) continue;
    const n = tally[id] ?? 0;
    if (n > bestCount) { best = id; bestCount = n; }
  }
  return best;
}

export function isRealityFountainLit(): boolean {
  return load().realityFountainLit;
}

export function lightRealityFountain(): void {
  const data = load();
  if (data.realityFountainLit) return;
  data.realityFountainLit = true;
  save(data);
}

export function isRealityIntroSeen(): boolean {
  return load().realityIntroSeen;
}

export function markRealityIntroSeen(): void {
  const data = load();
  if (data.realityIntroSeen) return;
  data.realityIntroSeen = true;
  save(data);
}

export function isRealityDefeated(): boolean {
  return load().realityDefeated;
}

export function getRealityKillOrder(): '' | 'chaos-first' | 'order-first' {
  const o = load().realityKillOrder;
  return o === 'chaos-first' || o === 'order-first' ? o : '';
}

/**
 * Records the kill. Returns true only on the first one, so the outro can pay
 * the shard once. The kill order is only written that first time — the canon
 * run is the run that actually ended it.
 */
export function markRealityDefeated(order: 'chaos-first' | 'order-first'): boolean {
  const data = load();
  const first = !data.realityDefeated;
  data.realityDefeated = true;
  if (!data.realityKillOrder) data.realityKillOrder = order;
  save(data);
  return first;
}

// ── Passion: the Exhibition easter egg ───────────────────────────────

/** Taps on Passion's Q row before the toggle appears. */
export const PASSION_Q_TAPS_REQUIRED = 10;

/**
 * Records one tap on the Q ability row in Passion's info panel and returns the running total.
 * Stops counting once the toggle is out, so the number can't run away.
 */
export function tapPassionQ(): number {
  const data = load();
  if (data.passionQTaps >= PASSION_Q_TAPS_REQUIRED) return data.passionQTaps;
  data.passionQTaps += 1;
  save(data);
  return data.passionQTaps;
}

export function getPassionQTaps(): number {
  return load().passionQTaps;
}

export function isPassionQUnlocked(): boolean {
  return load().passionQTaps >= PASSION_Q_TAPS_REQUIRED;
}

/** The alternate Exhibition pose. Only ever true once the toggle has been found. */
export function isPassionQCensored(): boolean {
  const d = load();
  return d.passionQTaps >= PASSION_Q_TAPS_REQUIRED && d.passionQCensored;
}

export function setPassionQCensored(on: boolean): void {
  const data = load();
  data.passionQCensored = on;
  save(data);
}

// ── Paper's Journal ──────────────────────────────────────────────────────────

const EMPTY_JOURNAL: PaperJournalRecord = { wins: 0, losses: 0 };

/**
 * Paper's record against one enemy element. Returns a shared frozen-in-practice zero record
 * rather than undefined, because every caller wants the numbers and none of them wants the
 * null check — `journalBonuses` runs this every frame.
 */
export function getPaperJournal(elementId: string): PaperJournalRecord {
  return load().paperJournal[elementId] ?? EMPTY_JOURNAL;
}

/** Add one finished fight to the journal. Only ArenaScene's end-of-match path calls this. */
export function addPaperJournalResult(elementId: string, won: boolean): void {
  const data = load();
  const prev = data.paperJournal[elementId] ?? EMPTY_JOURNAL;
  data.paperJournal = {
    ...data.paperJournal,
    [elementId]: { wins: prev.wins + (won ? 1 : 0), losses: prev.losses + (won ? 0 : 1) },
  };
  save(data);
}

/** Every element Paper has fought at least once. */
export function getPaperJournalElements(): string[] {
  return Object.keys(load().paperJournal);
}

/** The one skin equipped on an element, or null for that element's default look. */
export function getEquippedSkin(elementId: string): string | null {
  return load().equippedSkins[elementId] ?? null;
}

export function setEquippedSkin(elementId: string, skinId: string | null): void {
  const data = load();
  const next = { ...data.equippedSkins };
  if (skinId === null) {
    delete next[elementId];
  } else {
    next[elementId] = skinId;
  }
  data.equippedSkins = next;
  save(data);
}

// ── Quantum: the loadout and entanglement research ───────────────────

/**
 * The raw slot table — slot key -> elementId. Slots never written are missing; the shape the
 * arena consumes is resolved in `QuantumLoadout.ts`, which fills the gaps.
 */
export function getQuantumSlots(): Record<string, string> {
  return { ...load().quantumSlots };
}

export function setQuantumSlot(slot: string, elementId: string): void {
  const data = load();
  data.quantumSlots = { ...data.quantumSlots, [slot]: elementId };
  save(data);
}

/**
 * The raw per-slot upgrade switches. Whether a switch *counts* — Third State owned, the slot's
 * element owns that upgrade — is resolved in `QuantumLoadout.ts`; the save only remembers the
 * player's choice, so switching a slot's element and back does not lose it.
 */
export function isQuantumUpgradeOn(slot: string): boolean {
  return load().quantumUpgrades[slot] ?? false;
}

export function setQuantumUpgradeOn(slot: string, on: boolean): void {
  const data = load();
  data.quantumUpgrades = { ...data.quantumUpgrades, [slot]: on };
  save(data);
}

/** Quantum mastery: the element whose mastery passive the loadout borrows, or null. Raw — validated in `QuantumLoadout.ts`. */
export function getQuantumPassive(): string | null {
  return load().quantumPassive || null;
}

export function setQuantumPassive(elementId: string | null): void {
  const data = load();
  data.quantumPassive = elementId ?? '';
  save(data);
}

/** Quantum mastery: the mastery ability on the sixth key, or null. Raw — validated in `QuantumLoadout.ts`. */
export function getQuantumSixth(): { elementId: string; enhId: string } | null {
  const raw = load().quantumSixth;
  const at = raw.indexOf(':');
  if (at <= 0) return null;
  return { elementId: raw.slice(0, at), enhId: raw.slice(at + 1) };
}

export function setQuantumSixth(pick: { elementId: string; enhId: string } | null): void {
  const data = load();
  data.quantumSixth = pick ? `${pick.elementId}:${pick.enhId}` : '';
  save(data);
}

/** Quantum mastery: whether the Q slot is in alternate-ultimate mode. Raw — needs the Q element to have one unlocked. */
export function isQuantumAltQ(): boolean {
  return load().quantumAltQ;
}

export function setQuantumAltQ(on: boolean): void {
  const data = load();
  data.quantumAltQ = on;
  save(data);
}

/**
 * Fire and Water are granted, not researched. A Quantum with nothing entangled is an element
 * with no abilities, so something has to be available from the start — and the two elements
 * every save owns are the only honest candidates.
 */
export const STARTER_ENTANGLED: readonly string[] = ['fire', 'water'];

/** Whether Quantum may put this element's abilities on its keys. */
export function isElementEntangled(elementId: string): boolean {
  // A cheat profile is supposed to have everything; answering yes is the grant without the
  // storage, and it is what makes the slot roster usable for testing.
  if (isCheatMode()) return true;
  if (STARTER_ENTANGLED.includes(elementId)) return true;
  return load().quantumResearched.includes(elementId);
}

export function getEntangledElements(): string[] {
  return [...new Set([...STARTER_ENTANGLED, ...load().quantumResearched])];
}

/** The element currently being researched, or null. Only ever one at a time. */
export function getResearchingElement(): string | null {
  return load().quantumResearching || null;
}

/**
 * Picks the element to work on. Switching away does *not* wipe the progress already banked
 * on the old one — quest counts are keyed by element, so coming back resumes where it left off.
 */
export function setResearchingElement(elementId: string | null): void {
  const data = load();
  data.quantumResearching = elementId ?? '';
  save(data);
}

export function getEntangleQuestProgress(elementId: string, questId: string): number {
  return load().quantumQuestProgress[`${elementId}:${questId}`] ?? 0;
}

/** Adds to one quest's tally. Only counts toward the element currently being researched. */
export function addEntangleQuestProgress(elementId: string, questId: string, amount: number): void {
  if (amount <= 0) return;
  const data = load();
  if (data.quantumResearching !== elementId) return;
  const at = `${elementId}:${questId}`;
  data.quantumQuestProgress[at] = (data.quantumQuestProgress[at] ?? 0) + quicker(amount);
  save(data);
}

/** Marks an element entangled and clears it as the active research slot. Idempotent. */
export function completeEntanglement(elementId: string): void {
  const data = load();
  if (!data.quantumResearched.includes(elementId)) data.quantumResearched.push(elementId);
  if (data.quantumResearching === elementId) data.quantumResearching = '';
  save(data);
  noteEntangledCount();
}

/** Quantum's mastery counts entangled elements; banked as a best so an old save catches up on any call. */
export function noteEntangledCount(): void {
  recordMasteryBest('quantum', 'entangled', getEntangledElements().length);
}

// ── Stronghold ───────────────────────────────────────────────────────

/** Furthest wave cleared in Stronghold on this difficulty. */
export function getJourneyBest(isle: string, difficultyId: string): number {
  return load().journeyBest[`${isle}:${difficultyId}`] ?? 0;
}

/** Record a journey's furthest screen; returns true when it beats the old best. */
export function recordJourneyBest(isle: string, difficultyId: string, screens: number): boolean {
  const data = load(), key = `${isle}:${difficultyId}`;
  if (screens <= (data.journeyBest[key] ?? 0)) return false;
  data.journeyBest = { ...data.journeyBest, [key]: screens };
  save(data);
  return true;
}

export function getStrongholdBest(difficultyId: string): number {
  return load().strongholdBest[difficultyId] ?? 0;
}

/** Records a Stronghold run. Returns true when it is a new record for the difficulty. */
export function recordStrongholdBest(difficultyId: string, wavesCleared: number): boolean {
  const data = load();
  const prev = data.strongholdBest[difficultyId] ?? 0;
  if (wavesCleared <= prev) return false;
  data.strongholdBest = { ...data.strongholdBest, [difficultyId]: wavesCleared };
  save(data);
  return true;
}

// ── Time's evolution ─────────────────────────────────────────────────

/** Lifetime damage dealt as Time and the era last picked (see `data/TimeEras.ts`). */
export function getTimeEvolution(): { xp: number; selected: number } {
  const t = load().timeEvolution;
  return { xp: t.xp, selected: t.selected };
}

/** Bank damage toward Time's next era and/or remember the era in hand. */
export function saveTimeEvolution(addXp: number, selected?: number): void {
  const data = load();
  data.timeEvolution = {
    xp: Math.max(0, data.timeEvolution.xp + Math.max(0, addXp)),
    selected: selected ?? data.timeEvolution.selected,
  };
  save(data);
}
