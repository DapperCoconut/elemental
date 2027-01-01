import { mutationCapstones, mutationLevel } from '../../data/MutationTree';
import { feedBlood } from '../../isles/trades/Works';
import { note } from '../../quests/Quests';
import type { ArenaScene } from '../ArenaScene';

/**
 * A foe is down: tell the quests. Called once for each foe of a chain and once for the fight itself.
 * People do not count, only bots; husks and waves are reported from `InvasionKit`.
 */
export function noteFoeBeaten(arena: ArenaScene): void {
  if (arena.isInvasion || (arena.isOnline && !arena.isles)) return;
  feedBlood();
  const ids = arena.mutationsLive ? [...arena.mutations] : [];
  const anomaly = arena.anomalyKit?.active;
  if (anomaly) note({ on: 'anomaly', kind: anomaly });
  note({
    on: 'win', as: arena.elementId, vs: arena.anomalyKit?.homeElement ?? arena.npcElement.id, difficulty: arena.npcDifficulty.level,
    mutation: mutationLevel(ids), capstone: mutationCapstones(ids).length > 0,
    hp: Math.max(0, arena.player.hp) / Math.max(1, arena.player.maxHp), seconds: arena.fightMs / 1000,
    bounty: arena.encounter?.bounty?.id, focus: !!arena.focusKit?.def('player'),
  });
}
