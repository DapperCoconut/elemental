import { crestCharms, formFor } from '../data/charms/CharmSave';
import { findElementDef } from '../data/ElementRoster';
import { bountyDifficulty, type EncounterFight, type EncounterFoe, rollEncounter } from '../data/Encounters';
import { isMasteryComplete, masteryBinds } from '../data/Mastery';
import { seededRng } from '../data/MutationTree';
import * as PlayerData from '../data/PlayerData';
import { emptyBuild } from '../legends/LegendsTypes';
import type { QuestBounty } from './QuestTypes';

/** Elements no bot can play as itself: a build made at a bench, a god nothing can hurt, and one that is already the other fighter. */
const NO_REFLECTION = ['quantum', 'immortality', 'mirror'];

/** Why this element cannot take this bounty on, or null when it can. */
export const bountyBlock = (b: QuestBounty, playerElement: string): string | null =>
  b.mirror && NO_REFLECTION.includes(playerElement) ? `${findElementDef(playerElement)?.name ?? 'This element'} casts no reflection. Pick another.` : null;

/** The player, as an opponent: everything they would bring to this fight themselves. */
function reflection(element: string): EncounterFoe {
  const masteryOn = PlayerData.isMasteryEnabled(element) && isMasteryComplete(element);
  return {
    ...emptyBuild(), elementId: element, difficulty: 5, mutationLevel: 0, masteryOn,
    upgrades: PlayerData.getActiveUpgrades(element),
    binds: masteryOn ? masteryBinds(element) : {},
    focus: PlayerData.getEquippedFocus(element),
    charms: crestCharms(element, 'other').flatMap((id, socket) => (id ? [{ id, form: formFor(id, 'other')!, socket }] : [])),
  };
}

/** A bounty's fight. The same foe every time, or it would not be the one on the poster. */
export function bountyFight(b: QuestBounty, playerElement: string): EncounterFight {
  if (b.mirror) return { playerElement, foe: reflection(playerElement), bounty: { id: b.id, name: b.name } };
  const foe = rollEncounter(playerElement, bountyDifficulty(b.level), b.level, { element: b.element, rng: seededRng(b.id) });
  const duo = b.pair ? { format: 'pair' as const, team: [playerElement, b.pair.ally], second: b.pair.second } : {};
  return { playerElement, ...duo, foe: { ...foe, mutations: [...foe.mutations, ...(b.mega ?? [])] }, bounty: { id: b.id, name: b.name } };
}
