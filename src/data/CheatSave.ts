/**
 * Cheat save construction and shared cheat grants.
 *
 * Separate from Cheats.ts because this module imports the whole data layer;
 * Cheats.ts must stay import-free so PlayerData can depend on it.
 */

import * as Cheats from './Cheats';
import * as PlayerData from './PlayerData';
import { ALL_UPGRADES } from './Upgrades';
import { ALL_PERKS } from './Perks';
import { DIVINE_PERKS } from './DivinePerks';
import { ALT_ULTS } from './AltUlts';
import { MASTERY_DEFS, isMasteryComplete } from './Mastery';
import { ACHIEVEMENTS } from './Achievements';
import { SKINS, isSkinUnlocked } from './Skins';
import { SECRET_MODES, SCREWS_PER_PLATE } from './SecretModes';
import { CHARMS } from './charms/CharmDefs';
import { charmState } from './charms/CharmSave';
import { ELEMENT_MAP } from '../elements/ElementRegistry';

const BASE_ELEMENTS = ['fire', 'water', 'life', 'air', 'earth'];

const MAX_SHARDS = 999999;
const MAX_NUCLEI = 999;

/**
 * Registry entries that are not player elements: the body Venom fights in as a boss.
 * Everything else in `ELEMENT_MAP` is something a cheat profile is supposed to own.
 */
const NON_PLAYER_ELEMENT_IDS = new Set(['venom-beast']);

/**
 * Every element the profile should have, taken from the element registry rather than from
 * the routes that normally grant them (Lab recipes, corrupt Venom's two endings, the
 * Obsidian King). Reading the registry is the point: an element added later is in the
 * cheat save the moment it exists, without anyone remembering to come back here.
 */
function allUnlockableElementIds(): string[] {
  return Object.keys(ELEMENT_MAP).filter((id) => !NON_PLAYER_ELEMENT_IDS.has(id));
}

/**
 * Fills the *currently active* profile with everything unlocked and every
 * currency maxed. Callers are responsible for putting cheat mode on first —
 * `createCheatSave()` below does that.
 */
function maxOutCurrentProfile(): void {
  // ── Currencies ─────────────────────────────────────────────────────
  PlayerData.addShards(MAX_SHARDS - PlayerData.getShards(), true);
  PlayerData.addCorruptShards(MAX_SHARDS - PlayerData.getCorruptShards(), true);
  PlayerData.addNuclei(MAX_NUCLEI - PlayerData.getNuclei());
  PlayerData.addDivineNuclei(MAX_NUCLEI - PlayerData.getDivineNuclei());
  PlayerData.addNightmareFuel(MAX_SHARDS - PlayerData.getNightmareFuel());

  // ── Lab: max level, then every element ─────────────────────────────
  while (PlayerData.upgradelab()) { /* climbs to the cap, then returns false */ }
  for (const id of allUnlockableElementIds()) PlayerData.unlockElement(id);

  // ── Shop upgrades ──────────────────────────────────────────────────
  for (const el of ALL_UPGRADES) {
    for (const up of el.upgrades) PlayerData.purchaseUpgrade(el.elementId, up.slot);
  }

  // ── Perks (unlocked, not auto-equipped — equipping is a choice) ─────
  for (const el of ALL_PERKS) {
    for (const perk of el.perks) PlayerData.unlockPerk(el.elementId, perk.id);
  }
  for (const perk of DIVINE_PERKS) PlayerData.unlockPerk(perk.elementId, perk.id);

  // ── Alternate ultimates (unlocked, not swapped in — that is a choice too) ──
  for (const elementId of Object.keys(ALT_ULTS)) PlayerData.unlockAltUlt(elementId);

  // ── Venom: trapdoor open, laboratory found ────────────────
  PlayerData.markVenomDefeated();
  // ...and the corrupt form of it. Recorded as the kill ending because that is the one
  // that grants Justice; both divine elements are unlocked above regardless.
  PlayerData.markVenomHardDefeated('kill');

  // ── Secret modes: screwdriver in hand, every plate already off ─────
  PlayerData.findScrewdriver();
  for (const mode of SECRET_MODES) {
    for (let corner = 0; corner < SCREWS_PER_PLATE; corner++) PlayerData.removeScrew(mode.id, corner);
    PlayerData.unlockSecretMode(mode.id);
  }

  // ── Achievements (skins unlock with them, not auto-equipped) ───
  for (const a of ACHIEVEMENTS) PlayerData.unlockAchievement(a.id);

  // ── Gauntlets: normal + hard, all elements ─────────────────────────
  PlayerData.unlockGauntlet();
  PlayerData.unlockGauntletHard();
  for (const id of BASE_ELEMENTS) {
    PlayerData.completeGauntlet(id);
    PlayerData.completeGauntletHard(id);
  }

  // ── Infinity records ───────────────────────────────────────────────
  PlayerData.setInfinityBestFight(999, false);
  PlayerData.setInfinityBestFight(999, true);

  // ── Mastery: every requirement met, mastery switched on ────────────
  for (const [elementId, def] of Object.entries(MASTERY_DEFS)) {
    for (const req of def.requirements) {
      PlayerData.recordMasteryBest(elementId, req.key, req.target);
    }
    PlayerData.setMasteryEnabled(elementId, true);
  }

  // ── Passion's Exhibition toggle (found by tapping, not by playing) ──
  for (let i = 0; i < PlayerData.PASSION_Q_TAPS_REQUIRED; i++) PlayerData.tapPassionQ();
}

/**
 * Runs `fn` against the cheat storage namespace, whatever mode is currently on, and puts
 * the mode back afterwards. The real save is never written to or read from inside it.
 */
function inCheatProfile<T>(fn: () => T): T {
  const previous = Cheats.isCheatMode();
  Cheats.setCheatMode(true);
  try {
    return fn();
  } finally {
    Cheats.setCheatMode(previous);
  }
}

/**
 * Builds (or rebuilds) the cheat profile with everything unlocked, then audits itself.
 *
 * Returns whatever `verifyCheatSave()` still found missing — empty when the profile is
 * genuinely complete. Callers can surface that; nothing has to.
 */
export function createCheatSave(): string[] {
  inCheatProfile(() => {
    maxOutCurrentProfile();
  });

  const gaps = verifyCheatSave();
  if (gaps.length) console.warn('[cheat save] still incomplete after rebuild:', gaps);
  return gaps;
}

let toppedUp = false;
/** A cheat profile made before some content existed gets it, once per page load, without leaving and re-entering cheat mode. */
export function topUpCheatSave(): void {
  if (toppedUp || !Cheats.isCheatMode()) return;
  toppedUp = true;
  if (verifyCheatSave().length > 0) createCheatSave();
}

/**
 * Audits the cheat profile against the live content tables and reports what it does not
 * have. Empty means complete.
 *
 * This exists because the cheat save is written by hand while the content it is supposed to
 * mirror keeps growing — the Corrupt Realm shipped and this file kept completing two realms
 * out of three, with nothing anywhere to say so. Every check below is derived from a
 * content table, so new content shows up as a reported gap rather than as a locked door
 * somebody trips over months later. When one fires, fix the grant above; do not delete the
 * check.
 */
export function verifyCheatSave(): string[] {
  return inCheatProfile(() => {
    const gaps: string[] = [];
    const want = (ok: boolean, what: string) => { if (!ok) gaps.push(what); };

    // ── Profile ──────────────────────────────────────────────────────
    for (const id of allUnlockableElementIds()) {
      want(PlayerData.isElementUnlocked(id), `element ${id} locked`);
    }
    for (const el of ALL_UPGRADES) {
      for (const up of el.upgrades) {
        want(PlayerData.isUpgradeOwned(el.elementId, up.slot), `upgrade ${el.elementId}/${up.slot} unowned`);
      }
    }
    for (const el of ALL_PERKS) {
      for (const perk of el.perks) {
        want(PlayerData.isPerkUnlocked(el.elementId, perk.id), `perk ${el.elementId}/${perk.id} locked`);
      }
    }
    for (const perk of DIVINE_PERKS) {
      want(PlayerData.isPerkUnlocked(perk.elementId, perk.id), `divine perk ${perk.id} locked`);
    }
    for (const elementId of Object.keys(ALT_ULTS)) {
      want(PlayerData.isAltUltUnlocked(elementId), `alternate ultimate ${elementId} locked`);
    }
    for (const a of ACHIEVEMENTS) want(PlayerData.isAchievementUnlocked(a.id), `achievement ${a.id} locked`);
    for (const s of SKINS) want(isSkinUnlocked(s.id), `skin ${s.id} locked`);
    for (const elementId of Object.keys(MASTERY_DEFS)) {
      want(isMasteryComplete(elementId), `mastery ${elementId} incomplete`);
    }

    // Granted by CharmSave itself whenever a cheat profile loads.
    for (const c of CHARMS) want(charmState(c.id)?.asc === 2, `charm ${c.id} not fully ascended`);

    want(PlayerData.getLabLevel() >= PlayerData.MAX_LAB_LEVEL, 'lab not fully upgraded');
    want(PlayerData.isGauntletUnlocked(), 'gauntlet locked');
    want(PlayerData.isGauntletHardUnlocked(), 'hard gauntlet locked');
    want(PlayerData.isVenomDefeated(), 'Venom not beaten');
    want(PlayerData.isVenomHardDefeated(), 'corrupt Venom not beaten');
    want(PlayerData.isScrewdriverFound(), 'screwdriver not found');
    for (const mode of SECRET_MODES) {
      want(PlayerData.isSecretModeUnlocked(mode.id), `secret mode ${mode.id} still bolted down`);
    }
    want(PlayerData.isPassionQUnlocked(), "Passion's Q toggle locked");

    return gaps;
  });
}

/**
 * The WWSSADADBA grant. Applies to whichever profile is currently active.
 *
 * Single source of truth for the code — TitleScene and MenuScene both call
 * this so the two entry points can never drift apart.
 */
export function applyKonamiCheat(): void {
  PlayerData.addShards(9999, true);
  PlayerData.addCorruptShards(9999, true);
  PlayerData.unlockGauntlet();
  for (const id of BASE_ELEMENTS) PlayerData.completeGauntlet(id);
}
