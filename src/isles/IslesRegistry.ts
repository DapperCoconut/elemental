import type {
  AreaDef, ArenaFloor, CourtDef, CutsceneDef, DockUpgradeDef, EncounterDef, FishDef, FisheryDef,
  GeneTree, GimmickDef, IsleBundle, IsleDef, MeteorDef, QuestDef, RodDef, UberDef, WandererDef,
} from './IslesTypes';
import type { WorldBossDef } from '../boss/framework/BossDefs';
import { bindRegistry, hasActive, S } from './IslesSave';
import { isCheatMode } from '../data/Cheats';
import { registerBossResolver } from '../boss/bosses';
import { fishBoss } from './trades/FishBoss';
import { TRADE_PLACES } from './trades/Places';
import { TRADE_FOES } from './trades/TradeFights';
import { FALLPOINT } from './content/meteor/spec';
import { DOCK_UPGRADES } from './content/sea';
import { FISH, FISHERIES, RODS } from './content/stores';
import { THIEVES } from '../skills/fishing/Kinds';

/**
 * Every isle's content, flattened into lookup tables. Isles register by being listed in `BUNDLES`
 * (`content/all.ts`); nothing else in the engine names an isle.
 *
 * The content is a separate download, so these tables are empty until `loadIsles()` (`IslesLoad.ts`) has finished. `ui/LateScenes.ts`
 * holds every screen that reads them until then: a new screen that does belongs in its `needsIsles`.
 */

let BUNDLES: IsleBundle[] = [];

/** The ten isles. The Obsidian Pinnacle is not one of them — it is `PINNACLE` (and `getIsle('pinnacle')`). */
export const ISLES: IsleDef[] = [];
export let PINNACLE: IsleDef;
let meteor: typeof import('./content/all').METEOR_BUNDLE;

/** The ten isles in chart order — the ones not yet built are drawn as uncharted. */
export const ALL_ISLE_IDS = ['fire', 'water', 'life', 'air', 'earth', 'electricity', 'slime', 'fate', 'sound', 'light'];

const areas = new Map<string, AreaDef>();
const courts = new Map<string, CourtDef>();
const encounters = new Map<string, EncounterDef>();
const gimmicks = new Map<string, GimmickDef>();
const bosses = new Map<string, WorldBossDef>();
const fish = new Map<string, FishDef>(FISH.map((f) => [f.id, f]));
const fisheries = new Map<string, FisheryDef>(FISHERIES.map((f) => [f.id, f]));
const rods = new Map<string, RodDef>(RODS.map((r) => [r.id, r]));
const genes = new Map<string, GeneTree>();
const quests = new Map<string, QuestDef>();
const ubers = new Map<string, UberDef>();
const wanderers = new Map<string, WandererDef>();
const floors = new Map<string, ArenaFloor>();
const isleOfArea = new Map<string, string>();
const cutscenes = new Map<string, CutsceneDef>();
/** A court's Fallen Five (hard mode), by court id. */
const fallenByCourt = new Map<string, EncounterDef[]>();

function put<T>(m: Map<string, T>, id: string, v: T, what: string): void {
  if (m.has(id)) console.warn(`[isles] duplicate ${what} id: ${id}`);
  m.set(id, v);
}

registerBossResolver((id) => bosses.get(id) ?? fishBoss(id));

/** The Pinnacle's councilors, by the bench (area id) they sit on. */
const seatsByBench = new Map<string, string[]>();
const allSeats: string[] = [];

/** Called once, by `loadIsles()`. */
export function fillIsles(content: typeof import('./content/all')): void {
  const { PINNACLE_ISLE, METEOR_BUNDLE } = content;
  BUNDLES = content.BUNDLES;
  ISLES.push(...BUNDLES.filter((b) => !b.isle.pinnacle).map((b) => b.isle));
  PINNACLE = PINNACLE_ISLE.isle;
  meteor = METEOR_BUNDLE;

  for (const b of BUNDLES) {
    wanderers.set(b.isle.id, b.wanderer);
    for (const a of b.areas) { put(areas, a.id, a, 'area'); isleOfArea.set(a.id, b.isle.id); }
    for (const q of b.quests) put(quests, q.id, q, 'quest');
    for (const e of b.encounters) put(encounters, e.id, e, 'encounter');
    for (const g of b.gimmicks) put(gimmicks, g.id, g, 'gimmick');
    for (const d of b.bosses) put(bosses, d.worldId, d, 'boss');
    for (const t of b.genes) put(genes, t.element, t, 'gene tree');
    for (const u of b.ubers) put(ubers, u.id, u, 'uber');
    for (const [k, f] of Object.entries(b.floors)) floors.set(k, f);
    for (const c of b.cutscenes ?? []) put(cutscenes, c.id, c, 'cutscene');
    for (const cb of b.courts) {
      const c = cb.court;
      put(courts, c.id, c, 'court');
      put(areas, cb.area.id, cb.area, 'area');
      isleOfArea.set(cb.area.id, b.isle.id);
      floors.set(c.id, c.floor);
      for (const e of c.encounters) put(encounters, e.id, e, 'encounter');
      for (const q of c.quests) put(quests, q.id, q, 'quest');
      for (const g of cb.gimmicks) put(gimmicks, g.id, g, 'gimmick');
      if (cb.fallen) {
        const five = cb.fallen.encounters.map((e) => ({ ...e, fallen: true }));
        fallenByCourt.set(c.id, five);
        for (const e of five) put(encounters, e.id, e, 'encounter');
        for (const g of cb.fallen.gimmicks) put(gimmicks, g.id, g, 'gimmick');
      }
      put(bosses, cb.boss.worldId, cb.boss, 'boss');
    }
  }

  // The courts' trades: their places join the areas, and what guards them joins the foes.
  for (const [id, pois] of Object.entries(TRADE_PLACES)) { const a = areas.get(id); if (a) a.pois.push(...pois); }
  for (const e of TRADE_FOES) put(encounters, e.id, e, 'encounter');

  // The unrest's street-fight rules.
  for (const g of content.UNREST_GIMMICKS) put(gimmicks, g.id, g, 'gimmick');

  // Fallpoint — the meteor's shoal — rides the Pinnacle's bundle (the Ferryman is its wanderer there too).
  put(areas, METEOR_BUNDLE.area.id, METEOR_BUNDLE.area, 'area');
  isleOfArea.set(METEOR_BUNDLE.area.id, PINNACLE_ISLE.isle.id);
  for (const m of METEOR_BUNDLE.cutscenes) put(cutscenes, m.id, m, 'cutscene');
  if (METEOR_BUNDLE.ferryman.length) PINNACLE_ISLE.wanderer.byArea[FALLPOINT] = METEOR_BUNDLE.ferryman;

  // Quest duel foes fight through the encounter pipeline, so they live in the same table.
  for (const q of quests.values()) {
    for (const st of q.stages) {
      if (st.objective.kind === 'duel') put(encounters, st.objective.foe.id, { ...st.objective.foe, quest: q.id }, 'encounter');
    }
  }

  for (const e of PINNACLE_ISLE.encounters) {
    if (!e.mastered) continue;
    seatsByBench.set(e.court, [...(seatsByBench.get(e.court) ?? []), e.id]);
  }
  allSeats.push(...[...seatsByBench.values()].flat());
}

/**
 * The champions standing in a court *in the world the save is in*: its five, and inside the Fall its
 * Fallen Five as well. Everything that counts champions (the prince's gate, the HUD, the map) asks this.
 */
export function courtChampions(court: CourtDef): EncounterDef[] {
  const fall = hasActive() && S().hard;
  return fall ? [...court.encounters, ...(fallenByCourt.get(court.id) ?? [])] : court.encounters;
}
/** A court's Fallen Five whatever world the save is in (empty until its builder lands). */
export const fallenFive = (courtId: string): EncounterDef[] => fallenByCourt.get(courtId) ?? [];
export const getMeteor = (): MeteorDef => meteor.meteor;
export const meteorArea = (): AreaDef => meteor.area;

bindRegistry({
  // A court's champions (ten inside the Fall) — or a Pinnacle bench's six seats, so `{ courtReady: '<bench>' }` gates its stair.
  courtEncounters: (court) => {
    const c = courts.get(court);
    return c ? courtChampions(c).map((e) => e.id) : seatsByBench.get(court) ?? [];
  },
  islePrinces: (isle) => [...courts.values()].filter((c) => c.isle === isle).map((c) => c.prince.id),
  councilSeats: () => allSeats,
});

/** The six seat ids of a Pinnacle bench (by its area id). */
export const benchSeats = (bench: string): string[] => seatsByBench.get(bench) ?? [];
export const councilSeatCount = (): number => allSeats.length;
export const getCutscene = (id: string) => cutscenes.get(id);
export const allCutscenes = (): CutsceneDef[] => [...cutscenes.values()];
/** Every boss def the Isles register (princes, monarchs, the Obsidian King). */
export const allIslesBosses = (): WorldBossDef[] => [...bosses.values()];

export const getArea = (id: string) => areas.get(id);
export const getCourt = (id: string) => courts.get(id);
/**
 * Fights that are not in any bundle — the unrest's agitators, insurgents and ringleaders are written from
 * the save by `systems/Unrest`, which registers itself here.
 */
let dynamicEncounter: (id: string) => EncounterDef | undefined = () => undefined;
export function registerEncounterResolver(f: (id: string) => EncounterDef | undefined): void { dynamicEncounter = f; }
export const getEncounter = (id: string) => encounters.get(id) ?? dynamicEncounter(id);
export const allGimmicks = (): GimmickDef[] => [...gimmicks.values()];
export const getGimmick = (id: string) => gimmicks.get(id);
export const getIslesBoss = (worldId: string) => bosses.get(worldId);
export const getFish = (id: string) => fish.get(id) ?? THIEVES.find((f) => f.id === id);
export const getFishery = (id: string) => fisheries.get(id);
export const getRod = (id: string) => rods.get(id);
export const getGeneTree = (element: string) => genes.get(element);
export const getQuest = (id: string) => quests.get(id);
export const getUber = (id: string) => ubers.get(id);
export const getWanderer = (isle: string) => wanderers.get(isle);
export const getFloor = (key: string) => floors.get(key);
export const getIsle = (id: string) => BUNDLES.find((b) => b.isle.id === id)?.isle;
export const isleOf = (areaId: string) => isleOfArea.get(areaId);

export const allQuests = (): QuestDef[] => [...quests.values()];
export const allCourts = (): CourtDef[] => [...courts.values()];
export const allAreas = (): AreaDef[] => [...areas.values()];
/** Every fight the registry knows: court champions, dungeon wardens and quest duel foes. */
export const allEncounters = (): EncounterDef[] => [...encounters.values()];
export const allFish = (): FishDef[] => [...fish.values()];
export const allUbers = (): UberDef[] => [...ubers.values()];
export const allRods = (): RodDef[] => [...rods.values()];

export function courtOfArea(areaId: string): CourtDef | undefined {
  return [...courts.values()].find((c) => c.area === areaId);
}

/** The court whose prince this is. */
export function courtOfPrince(princeId: string): CourtDef | undefined {
  return [...courts.values()].find((c) => c.prince.id === princeId);
}

export function questsInArea(areaId: string): QuestDef[] {
  return [...quests.values()].filter((q) => q.area === areaId);
}

export const dockUpgrades = (): DockUpgradeDef[] => DOCK_UPGRADES;

/**
 * Whether a ship may sail for this isle: you have landed there before, or the isle before it on
 * the chart has lost its monarch (Brandmark's King opens the Drowned Reach, and so on). A cheat
 * save may sail for any charted isle.
 */
export function routeOpen(isleId: string): boolean {
  const isle = getIsle(isleId);
  if (!isle) return false;
  if (S().waystones.includes(isle.port) || isCheatMode()) return true;
  // The Pinnacle's storm wall — the Shroud — stands until the last of the ten monarchs falls.
  if (isle.pinnacle) return ISLES.every((i) => S().monarchs.includes(i.monarch.id));
  const i = ALL_ISLE_IDS.indexOf(isleId);
  const prev = i > 0 ? getIsle(ALL_ISLE_IDS[i - 1]) : undefined;
  return !!prev && S().monarchs.includes(prev.monarch.id);
}

/** World-boss id for a prince / monarch id. */
export const bossIdFor = (id: string): string => `isle:${id}`;
