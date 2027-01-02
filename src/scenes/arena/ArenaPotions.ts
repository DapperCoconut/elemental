// Potions in a fight: what each side has drunk, the round a fight costs, and the Divine Respite's second chance.

import { CharmEffect } from '../../data/charms/CharmTypes';
import { crestEffects, effectOf, formFor } from '../../data/charms/CharmSave';
import { getCharm } from '../../data/charms/CharmDefs';
import { PotionsKit } from '../../elements/kits/PotionsKit';
import { Husk } from '../../invasion/Husk';
import { buildBrew } from '../../legends/LegendsRun';
import { boostCharm, Brew, EMPTY_BREW } from '../../potions/PotionDefs';
import * as Potions from '../../potions/PotionSave';
import { onMountain } from '../../boss/secret/SecretBoss';
import type { ArenaScene } from '../ArenaScene';

/** Where the profile's own potions work: everywhere but ranked, a legend (which deals its own), practice and the Hub's mine. */
export function potionsWork(arena: ArenaScene): boolean {
  return !arena.rankedSeries && !arena.legends && !arena.dummyPractice && !arena.cityRun && (!arena.hubRoom || arena.inDig) && !onMountain(arena.secretRun);
}

/** Match start, before the charms are armed. Returns everything the player's `CharmsKit` should wear for the crest and the potions. */
export function armPotions(arena: ArenaScene): CharmEffect[] {
  arena.potionsKit ??= new PotionsKit({ get wearer() { return arena.player; }, over: () => arena.gameEnded });
  arena.npcPotionsKit ??= new PotionsKit({ get wearer() { return arena.npc; }, over: () => arena.gameEnded });
  arena.npcPotionsKit.reset(arena.legends ? buildBrew(arena.legends.foe) : EMPTY_BREW);
  arena.potionRound = false;
  const isles = !!arena.isles || arena.inDig, place = isles ? 'campaign' : 'other';
  if (arena.legends) { arena.potionsKit.reset(buildBrew(arena.legends.you)); return []; }
  const crest = arena.showcase || arena.inVoid ? [] : crestEffects(arena.elementId, place);
  if (!potionsWork(arena)) { arena.potionsKit.reset(EMPTY_BREW); return crest; }
  const brew: Brew = Potions.currentBrew(isles);
  arena.potionsKit.reset(brew);
  arena.potionRound = true;
  const extra = brew.charms.map((id) => getCharm(id)).filter((c) => !!c).map((c) => effectOf(c!, formFor(c!.id, place) ?? 'base'));
  const hp = Potions.growthHp();
  return [...[...crest, ...extra].map((e) => boostCharm(e, brew.charmBoost)), brew.effect, ...(hp ? [{ stats: { maxHp: hp } }] : [])];
}

/** The Slayer Potion, for `CharmsKit.foeMult`. Null when it is not running, so nothing is asked on every hit. */
export function slayer(arena: ArenaScene): ((f: unknown) => number) | null {
  const m = potionsWork(arena) ? Potions.huskMult() : 1;
  return m > 1 ? (f) => (f instanceof Husk ? m : 1) : null;
}

/** The fight is over, or was walked out of: one round off every potion that has been drunk. Safe to call twice. */
export function spendPotionRound(arena: Pick<ArenaScene, 'potionRound'>): void {
  if (!arena.potionRound) return;
  arena.potionRound = false;
  Potions.spendFight();
}

/**
 * You are down for good, unless there is a Divine Respite to drink. True when the choice has been put to the player, and
 * `lose` will be called if they turn it down. Another player's game cannot be held still, so never online.
 */
export function offerRespite(arena: ArenaScene, lose: () => void, rise: () => void): boolean {
  if (arena.isOnline || arena.gameEnded || !potionsWork(arena) || arena.potionsKit.revived) return false;
  const have = ['respite:x', 'respite:b'].filter((k) => Potions.countOf(k) > 0);
  if (!have.length) return false;
  arena.pausedAt = Date.now();
  arena.scene.launch('RespiteScene', {
    have,
    done: (key: string | null) => {
      arena.scene.resume();
      const p = arena.player;
      if (!key || !Potions.takePotion(key)) { lose(); return; }
      arena.potionsKit.revived = true;
      p.hp = Math.round(p.maxHp * (key.endsWith(':x') ? 1 : 0.5));
      p.isInvincible = true;
      arena.time.delayedCall(1500, () => { if (p.active) p.isInvincible = false; });
      rise();
    },
  });
  arena.scene.bringToTop('RespiteScene');
  arena.scene.pause();
  return true;
}
