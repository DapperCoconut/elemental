// The per-frame speed-multiplier chain: every kit, mutation, mode and status that speeds up or
// slows down either duellist, folded into arena.playerSpeedMult / arena.npcSpeedMult.

import { Fighter } from '../../entities/Fighter';
import { OnlineKit } from '../../network/OnlineKit';
import { LightKit } from '../../elements/kits/LightKit';
import { LifeKit } from '../../elements/kits/LifeKit';
import { OilKit } from '../../elements/kits/OilKit';
import { HuntKit } from '../../elements/kits/HuntKit';
import { JusticeKit } from '../../elements/kits/JusticeKit';
import { DreamKit } from '../../elements/kits/DreamKit';
import { PaintKit } from '../../elements/kits/PaintKit';
import { ClayKit } from '../../elements/kits/ClayKit';
import { IllusionKit } from '../../elements/kits/IllusionKit';
import { DepthsKit } from '../../elements/kits/DepthsKit';
import { EmotionKit } from '../../elements/kits/EmotionKit';
import { RuinKit } from '../../elements/kits/RuinKit';
import { PaperKit } from '../../elements/kits/PaperKit';
import { DeathKit } from '../../elements/kits/DeathKit';
import { FortuneKit } from '../../elements/kits/FortuneKit';
import type { ArenaScene } from '../ArenaScene';

export function computeSpeedMults(arena: ArenaScene, time: number, delta: number): void {
  // ── Speed multipliers ─────────────────────────────────────────
  if (arena.elementId === 'fire') {
    arena.playerSpeedMult = arena.fireKit.getPlayerSpeedMult();
    if (arena.player.intoxicationSlowUntil > time) arena.playerSpeedMult *= 0.5;
  } else if (arena.elementId === 'hunt') {
    // Form, trail, adrenaline and every other hunt contribution arrive together below,
    // through HuntKit.getPlayerSpeedMult().
    arena.playerSpeedMult = 1;
  } else if (arena.elementId === 'life') {
    // Lotus essence: the stride a dash-spent lotus leaves behind.
    arena.playerSpeedMult = arena.lifeKit.getPlayerSpeedMult();
  } else if (arena.elementId === 'sand') {
    arena.playerSpeedMult = arena.timeKit.getPlayerSpeedMult();
  } else if (arena.elementId === 'earth') {
    arena.playerSpeedMult = 1;
    if (arena.earthKit.isRepairActive()) arena.playerSpeedMult *= 0.2;
    if (arena.earthKit.isTitanActive()) arena.playerSpeedMult = 0; // Q+ Titan Form: you are the golem, rooted
    if (arena.earthKit.isBiomeRiteActive()) arena.playerSpeedMult = 0; // Q Biome Builder: on the dais, choosing
    if (arena.hasPerk('player', 'obsidian')) arena.playerSpeedMult *= 0.85;
  } else if (arena.elementId === 'crystal') {
    arena.playerSpeedMult = time < arena.playerGeyserBuffUntil ? 1.5 : 1;
    // F+: 20% speed boost for 3s after portal teleport
    if (time < arena.crystalKit.getPortalSpeedBuffUntil()) arena.playerSpeedMult *= 1.2;
    // Mastery — Resonance: 3x speed for 0.2s after getting hit by your own Diamond Shard
    if (time < arena.crystalKit.getResonanceSpeedUntil()) arena.playerSpeedMult *= 3;
  } else if (arena.elementId === 'creation') {
    arena.playerSpeedMult = arena.creationKit.computePlayerSpeedMult(
      time, time < arena.playerGeyserBuffUntil ? 1.5 : 1,
    );
  } else if (arena.elementId === 'slime') {
    arena.playerSpeedMult = arena.slimeKit.getPlayerSpeedMult();
  } else if (arena.elementId === 'fate') {
    arena.playerSpeedMult = 1;
    // Kit applies Buff/Dice of Doom speed mods via applyPlayerSpeedMult
  } else if (arena.elementId === 'light') {
    // Light Lance drives the player body directly (car-mode physics) while held —
    // see LightKit.update(). This mult only matters for the moments it isn't.
    arena.playerSpeedMult = time < arena.playerGeyserBuffUntil ? 1.5 : 1;
  } else if (arena.elementId === 'echo') {
    arena.playerSpeedMult = time < arena.playerGeyserBuffUntil ? 1.5 : 1;
    arena.playerSpeedMult *= arena.echoKit.getPlayerSpeedMult();
  } else if (arena.elementId === 'oil') {
    arena.playerSpeedMult = time < arena.playerGeyserBuffUntil ? 1.5 : 1;
    arena.playerSpeedMult *= arena.oilKit.getPlayerSpeedMult();
  } else if (arena.elementId === 'sound') {
    arena.playerSpeedMult = time < arena.playerGeyserBuffUntil ? 1.5 : 1;
    arena.playerSpeedMult *= arena.soundKit.getPlayerSpeedMult();
  } else if (arena.elementId === 'subterfuge') {
    arena.playerSpeedMult = time < arena.playerGeyserBuffUntil ? 1.5 : 1;
    arena.playerSpeedMult *= arena.subterfugeKit.getPlayerSpeedMult();
  } else if (arena.elementId === 'water') {
    arena.playerSpeedMult = time < arena.playerGeyserBuffUntil ? 1.5 : 1;
    // Water Mastery — Slipstream: +25% while standing in your own water.
    arena.playerSpeedMult *= arena.waterKit.getPlayerSpeedMult();
  } else if (arena.elementId === 'air') {
    arena.playerSpeedMult = time < arena.playerGeyserBuffUntil ? 1.5 : 1;
    // Air: the held barrage is thrown standing nearly still.
    arena.playerSpeedMult *= arena.airKit.getPlayerSpeedMult();
  } else if (arena.elementId === 'technology') {
    arena.playerSpeedMult = time < arena.playerGeyserBuffUntil ? 1.5 : 1;
    // Adrenaline dose + the admin console's ;fly and ;speed
    arena.playerSpeedMult *= arena.techKit.getPlayerSpeedMult();
  } else if (arena.elementId === 'growth') {
    arena.playerSpeedMult = time < arena.playerGeyserBuffUntil ? 1.5 : 1;
    // Growth Mastery — Viral Consumption: +20% after eating a healthy virus.
    arena.playerSpeedMult *= arena.growthKit.getPlayerSpeedMult();
  } else {
    arena.playerSpeedMult = time < arena.playerGeyserBuffUntil ? 1.5 : 1;
  }

  // Registered kits, while either side is their element (Fear: the slasher's crawl, cut legs).
  const kitsInPlay = arena.kits.all.filter((k) => arena.playerIs(k.id) || arena.npcElement.id === k.id);
  for (const k of kitsInPlay) arena.playerSpeedMult *= k.getPlayerSpeedMult?.() ?? 1;

  arena.npcSpeedMult = 1;
  const fireNpcSpeed = arena.fireKit.getNpcSpeedMult();
  if (fireNpcSpeed !== null) arena.npcSpeedMult = fireNpcSpeed;
  else if (time < arena.npcGeyserBuffUntil) arena.npcSpeedMult = 1.5;
  for (const k of kitsInPlay) arena.npcSpeedMult *= k.getNpcSpeedMult?.() ?? 1;
  // Creation NPC: Speed Potion + Leaden hex
  if (arena.npcElement.id === 'creation') {
    arena.npcSpeedMult = arena.creationKit.computeNpcSpeedMult(time, arena.npcSpeedMult);
  }
  // Air NPC: likewise, while the kit is jabbing for it.
  if (arena.npcElement.id === 'air') {
    arena.npcSpeedMult *= arena.airKit.getNpcSpeedMult();
  }
  // Water NPC: a Sulphur eruption they set off under themselves.
  if (arena.npcElement.id === 'water') {
    arena.npcSpeedMult *= arena.waterKit.getNpcSpeedMult();
  }
  // Technology NPC: the admin console's ;fly and ;speed.
  if (arena.npcElement.id === 'technology') {
    arena.npcSpeedMult *= arena.techKit.getNpcSpeedMult();
  }
  // Sound: the bot's soul song and its Crescendo dance.
  if (arena.npcElement.id === 'sound') {
    arena.npcSpeedMult *= arena.soundKit.getNpcSpeedMult();
  }
  // Time kit speed mults (puddles, bounty aura, speed aura)
  if (arena.playerIs('sand') || arena.npcElement.id === 'sand') {
    if (!arena.playerIs('sand')) arena.playerSpeedMult *= arena.timeKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.timeKit.getNpcSpeedMult();
  }

  // Soul: clouds of decay (E+) slow anything standing in the rot.
  if (arena.playerIs('soul') || arena.npcElement.id === 'soul') {
    arena.playerSpeedMult *= arena.soulKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.soulKit.getNpcSpeedMult();
  }

  // Life: a Frost Lily shard's chill, on whichever duelist it rimed. Pulled for the same
  // reason Soul's is — LifeKit.update() runs after the frame's movement has resolved.
  if (arena.playerIs('life') || arena.npcElement.id === 'life') {
    arena.playerSpeedMult *= arena.lifeKit.getChillSpeedMult(arena.player);
    arena.npcSpeedMult *= arena.lifeKit.getChillSpeedMult(arena.npc);
  }

  // Oil puddle slows — managed by OilKit
  if (arena.playerIs('oil') || arena.npcElement.id === 'oil') {
    arena.npcSpeedMult *= arena.oilKit.getNpcSpeedMult();
  }
  // Echo NPC speed (bat form, attach)
  if (arena.npcElement.id === 'echo') {
    arena.npcSpeedMult *= arena.echoKit.getNpcSpeedMult();
  }
  // Shadow String-perk tripline slows
  if (arena.playerIs('shadow') || arena.npcElement.id === 'shadow') {
    arena.npcSpeedMult *= arena.shadowKit.getNpcSpeedMult(time);
    arena.playerSpeedMult *= arena.shadowKit.getPlayerSpeedMult(time);
  }
  // Mutations: Frostbite's freeze, Quicksand's drag, a Duel's haste, an Anchor face on the
  // roulette wheel and the Warden's chains. Pulled for the same reason Fortune is — the kit
  // updates long after this block has resolved the frame's movement.
  arena.playerSpeedMult *= arena.mutationKit.getPlayerSpeedMult();
  arena.npcSpeedMult *= arena.mutationKit.getNpcSpeedMult();
  // Gold (id `fortune`): Stride, Gilded Augment and a heart attack's stop. Pulled for the same
  // reason Justice is — FortuneKit.update() runs long after movement has resolved — and
  // unconditional, because a heart attack outlives whoever caused it.
  arena.playerSpeedMult *= arena.fortuneKit.getPlayerSpeedMult();
  arena.npcSpeedMult *= arena.fortuneKit.getNpcSpeedMult();
  // Magnet: rooted while the Mecha Massacre gathers and while piloting, and the stun of a mech
  // slam or a live shard. Pulled for the same reason Gold is.
  arena.playerSpeedMult *= arena.magnetKit.getPlayerSpeedMult();
  arena.npcSpeedMult *= arena.magnetKit.getNpcSpeedMult();
  // Paper: the Journal's footwork entries against this specific opponent (player-side only —
  // the journal lives in the save, so an npc Paper has nothing written up), plus both halves of
  // the mastery's stance, which either side can be wearing: the Fantasy book's stride, and the
  // Bible book's slow on whoever its holder is fighting. Pulled for the same reason Justice is:
  // PaperKit.update() runs long after movement has resolved.
  if (arena.playerIs('paper') || arena.npcElement.id === 'paper') {
    arena.playerSpeedMult *= arena.paperKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.paperKit.getNpcSpeedMult();
  }
  // Justice: Sheer Will and Flight on whoever is wearing it, plus the flame pillar's
  // wade on whoever is standing in one. Pulled, not pushed — JusticeKit.update() runs
  // long after this block has already resolved the frame's movement.
  if (arena.playerIs('justice') || arena.npcElement.id === 'justice') {
    arena.playerSpeedMult *= arena.justiceKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.justiceKit.getNpcSpeedMult();
  }
  // Paint: blue paint and the slows it throws. Pulled for the same reason Justice is —
  // PaintKit.update() runs after the frame's movement resolves.
  if (arena.playerIs('chalk') || arena.npcElement.id === 'chalk') {
    arena.playerSpeedMult *= arena.chalkKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.chalkKit.getNpcSpeedMult();
  }
  // Emotion: winding up Euphoria (rooted) or carrying the grand standard (faster).
  // Pulled for the same reason Justice is — EmotionKit.update() runs after movement resolves.
  if (arena.playerIs('conquest') || arena.npcElement.id === 'conquest') {
    arena.playerSpeedMult *= arena.emotionKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.emotionKit.getNpcSpeedMult();
  }
  // Dream: a Good Dream's haste on the dreamer, and a Night Terror's exhaustion on whoever
  // came out of the corridor. Pulled for the same reason — DreamKit.update() runs after the
  // frame's movement has already resolved.
  if (arena.playerIs('dream') || arena.npcElement.id === 'dream') {
    arena.playerSpeedMult *= arena.dreamKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.dreamKit.getNpcSpeedMult();
  }
  // Earth: Symbiosis' Ocean haste on its owner, and an enemy Ice quarter's slow on whoever
  // is standing in it. Pulled for the same reason — and kept alive past the Earth check
  // because Dark Treachery can leave weather behind with no Earth in the match.
  if (arena.playerIs('earth') || arena.npcElement.id === 'earth' || arena.earthKit.hasActiveBiomeWorld()) {
    arena.playerSpeedMult *= arena.earthKit.getPlayerBiomeSpeedMult();
    arena.npcSpeedMult *= arena.earthKit.getNpcBiomeSpeedMult();
  }
  // Clay: the fused body's haste on whoever is wearing it, and a slip puddle's slow on whoever
  // is standing in one. Pulled for the same reason — ClayKit.update() runs after movement.
  if (arena.playerIs('clay') || arena.npcElement.id === 'clay') {
    arena.playerSpeedMult *= arena.clayKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.clayKit.getNpcSpeedMult();
  }
  // Depths: the lure's feeding frenzy and an icefish's chill, on whoever is wearing either.
  // Pulled for the same reason Chalk and Magma are — DepthsKit.update() runs after the
  // frame's movement has already resolved.
  if (arena.playerIs('depths') || arena.npcElement.id === 'depths') {
    arena.playerSpeedMult *= arena.depthsKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.depthsKit.getNpcSpeedMult();
  }
  // Ruin: Unstoppable Decay's 10%-per-stack slow, on whoever the rot is working against.
  // Pulled for the same reason Depths and Magma are — RuinKit.update() runs after the
  // frame's movement has already resolved.
  if (arena.playerIs('ruin') || arena.npcElement.id === 'ruin') {
    arena.playerSpeedMult *= arena.ruinKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.ruinKit.getNpcSpeedMult();
  }
  // Death: a Styx brand's 15%-per-stack slow on whoever is wearing it, plus Disarm's and the
  // Deal's boosts on the reaper. Pulled for the same reason Ruin is — DeathKit.update() runs
  // after the frame's movement has already resolved.
  if (arena.playerIs('death') || arena.npcElement.id === 'death') {
    arena.playerSpeedMult *= arena.deathKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.deathKit.getNpcSpeedMult();
  }
  // Illusion: a Phantom's blast leaves whoever it caught 30% slower. Pulled for the same
  // reason Death and Ruin are — IllusionKit.update() runs after movement has resolved.
  if (arena.playerIs('illusion') || arena.npcElement.id === 'illusion') {
    arena.playerSpeedMult *= arena.illusionKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.illusionKit.getNpcSpeedMult();
  }
  // Cloth's bound bodies are slowed and a wall-pinned one cannot move; the bot tailor lurches
  // on an imaginary scarf — pulled here, after movement has resolved, because the kit runs last.
  if (arena.playerIs('cloth') || arena.npcElement.id === 'cloth') {
    arena.playerSpeedMult *= arena.clothKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.clothKit.getNpcSpeedMult();
  }
  // Marrow's fever is a haste on its own host and its NETs are a slow on whoever is standing
  // in one — both pulled here, after movement has resolved, because the kit's update runs last.
  if (arena.playerIs('marrow') || arena.npcElement.id === 'marrow') {
    arena.playerSpeedMult *= arena.marrowKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.marrowKit.getNpcSpeedMult();
  }
  // Tempest drifts at half speed in the air. Pulled for the same reason the kits above are.
  if (arena.playerIs('tempest') || arena.npcElement.id === 'tempest') {
    arena.playerSpeedMult *= arena.tempestKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.tempestKit.getNpcSpeedMult();
  }
  // Pressure walks slowly while a key is held. Pulled for the same reason.
  if (arena.playerIs('pressure') || arena.npcElement.id === 'pressure') {
    arena.playerSpeedMult *= arena.pressureKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.pressureKit.getNpcSpeedMult();
  }
  // Astra's mass slows it; the punch's wind-up and the finale root it. Pulled for the same reason.
  if (arena.playerIs('astra') || arena.npcElement.id === 'astra') {
    arena.playerSpeedMult *= arena.astraKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.astraKit.getNpcSpeedMult();
  }
  // Memory walks slowly while its cane spins up a Snatch.
  if (arena.playerIs('memory') || arena.npcElement.id === 'memory') {
    arena.playerSpeedMult *= arena.memoryKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.memoryKit.getNpcSpeedMult();
  }
  // Ink hauls and holds its anvil at a walk. Pulled for the same reason.
  if (arena.playerIs('ink') || arena.npcElement.id === 'ink') {
    arena.playerSpeedMult *= arena.inkKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.inkKit.getNpcSpeedMult();
  }
  // Myth: the flip's 20% and a World Shatter rift's 30%. Pulled for the same reason.
  if (arena.playerIs('myth') || arena.npcElement.id === 'myth') {
    arena.playerSpeedMult *= arena.mythKit.getPlayerSpeedMult();
    arena.npcSpeedMult *= arena.mythKit.getNpcSpeedMult();
  }
  // Psychic: knight auras, and the queen, who has no legs at all. Pulled here rather than
  // pushed onto the body for the same reason Death and Ruin are — the kit updates last.
  arena.playerSpeedMult *= arena.psychicKit.getPlayerSpeedMult();
  arena.npcSpeedMult *= arena.psychicKit.getNpcSpeedMult();
  // Radiation's Rod Baton pins a stunned body outright. Bind's is the permanent tithe the patron charges for the
  // barrage. Both are pulled here for the same reason Psychic is — the kits update after
  // the frame's movement has already resolved.
  arena.playerSpeedMult *= arena.radiationKit.getPlayerSpeedMult();
  arena.npcSpeedMult *= arena.radiationKit.getNpcSpeedMult();
  arena.playerSpeedMult *= arena.bindKit.getPlayerSpeedMult();
  arena.npcSpeedMult *= arena.bindKit.getNpcSpeedMult();
  // Savor's Lemon candies, Diffusion, Sugar Rush, a drained body's slump and the Salt Crash
  // spears. Pulled here for the same reason the two above are.
  arena.playerSpeedMult *= arena.savorKit.getPlayerSpeedMult();
  arena.npcSpeedMult *= arena.savorKit.getNpcSpeedMult();
  // Ice: frost/permafrost slow, block-up slow, own-trail boost, Rink perk (NPC)
  arena.npcSpeedMult *= arena.iceKit.getNpcSpeedMultContribution(time);
  // Ice: frost/permafrost slow, block-up slow, skate-trail boost, Rink perk (player)
  arena.playerSpeedMult *= arena.iceKit.getPlayerSpeedMultContribution(time, arena.playerIs('ice'));

  // Hunt: form, trail, adrenaline, roar slows and the Beastling's own roar all arrive
  // as one number per side. Pulled here rather than pushed from HuntKit.update(), which
  // runs after player movement has already resolved for the frame.
  if (arena.playerIs('hunt') || arena.npcElement.id === 'hunt') {
    arena.playerSpeedMult *= arena.huntKit.getPlayerSpeedMult(time);
    if (!arena.isInvasion) arena.npcSpeedMult *= arena.huntKit.getNpcSpeedMult(time);
  }
  // Rage perk: standing in the tracks builds the meter, and 100 forces the beast out early.
  if (arena.playerIs('hunt') && arena.hasPerk('player', 'rage')) {
    if (arena.huntKit.isPlayerOnOwnTrail()) {
      arena.playerHuntRage = Math.min(100, arena.playerHuntRage + 10 * (delta / 1000));
    }
    if (arena.playerHuntRage >= 100 && !arena.huntKit.isBeastForm('player') && !arena.huntKit.isHybridForm('player')) {
      arena.playerHuntRage = 0;
      arena.playerHuntRageTriggeredBeast = true;
      arena.huntKit.forceBeast('player');
      const burst = arena.add.circle(arena.player.x, arena.player.y, 20, 0xcc2233, 0.8).setDepth(8);
      arena.tweens.add({ targets: burst, scaleX: 3, scaleY: 3, alpha: 0, duration: 350, onComplete: () => burst.destroy() });
      arena.showFloatingText(arena.player.x, arena.player.y - 30, '🩸 RAGE', '#cc2233');
    }
  }
  // Card — Cripple: 15% slow on NPC for 2s after any player hit
  if (arena.cardCrippleActive && time < arena.cardCrippleSlowUntil) arena.npcSpeedMult *= 0.70;

  // ── Online PvP: the slow the opponent's sim is applying to us ─────
  // Their machine owns every slow they land (see OnlineKit's `fx` mirror), so it is
  // folded in here as one factor rather than relying on each kit's npc-side replay.
  if (arena.isOnline && !arena.isInvasion) arena.playerSpeedMult *= arena.player.netSpeedMult;

  // ── Disgraced King: cleaves and grasping hands leave you wading ───
  if (arena.isBossFight && arena.bossKit) arena.playerSpeedMult *= arena.bossKit.getPlayerSpeedMult();
  if (arena.reality?.kind === 'boss' && arena.realityBossKit) arena.playerSpeedMult *= arena.realityBossKit.getPlayerSpeedMult();
  // ── World Sovereigns hold their slows the same way ────────────────
  if (arena.worldBossId && arena.worldBossKit) arena.playerSpeedMult *= arena.worldBossKit.getPlayerSpeedMult();
  if (arena.isles && arena.islesKit) arena.playerSpeedMult *= arena.islesKit.getPlayerSpeedMult();

  // ── World Shift: what the ground itself is doing to you ───────────
  // Pulled, like every other contribution on this chain — the whole value is
  // rebuilt each frame, so a map that wrote into it would be overwritten.
  if (arena.secretMapKit.mapId) arena.playerSpeedMult *= arena.secretMapKit.speedMultFor(arena.player);

  // ── Ruin's spikes: a speed buff comes back as the same-sized slow ──
  // The one-shot flip in RuinKit can only reach fields on `Fighter`; a boost owned by some
  // other kit is only ever visible here, as a number greater than 1.
  if (time < arena.player.buffsInvertedUntil && arena.playerSpeedMult > 1) {
    arena.playerSpeedMult = Math.max(0.25, 2 - arena.playerSpeedMult);
  }
  if (time < arena.npc.buffsInvertedUntil && arena.npcSpeedMult > 1) {
    arena.npcSpeedMult = Math.max(0.25, 2 - arena.npcSpeedMult);
  }

  // ── Quantum's Effect Split: half strength, whichever way it points ─
  // The other half of the ability lives in `Fighter.takeDamage`; between the two, every
  // generic multiplier in the game is covered without any kit having to know about it. After
  // Ruin's flip on purpose — a split buff turned inside out should still be a split.
  if (time < arena.player.effectSplitUntil) arena.playerSpeedMult = 1 + (arena.playerSpeedMult - 1) * 0.5;
  if (time < arena.npc.effectSplitUntil) arena.npcSpeedMult = 1 + (arena.npcSpeedMult - 1) * 0.5;

  // ── Venom: an npc serpent under the acid, or shed down to quicker scales ──
  arena.npcSpeedMult *= arena.slimeKit.getNpcSpeedMult();
  // ── Venom Purge: suppress positive speed multipliers while purged ──
  if (time < arena.player.purgedUntil) arena.playerSpeedMult = Math.min(arena.playerSpeedMult, 1);
  if (time < arena.npc.purgedUntil) arena.npcSpeedMult = Math.min(arena.npcSpeedMult, 1);
  // ── Silence F+ Despress: 10% slower per stack ──
  arena.playerSpeedMult *= arena.player.despressSlowMult();
  arena.npcSpeedMult *= arena.npc.despressSlowMult();
  // ── Devotion Q+: the yellow-fire pillars. Online the opponent's copy reaches us in `spd`. ──
  if (!arena.isOnline) arena.playerSpeedMult *= arena.player.devotionSlowMult();
  arena.npcSpeedMult *= arena.npc.devotionSlowMult();
  // ── Wood: gummed up in an ent's sap. Online, likewise, through `spd`. ──
  if (!arena.isOnline) arena.playerSpeedMult *= arena.player.woodSlowMult();
  arena.npcSpeedMult *= arena.npc.woodSlowMult();
  // ── Pressure: punched, vented or steamed. Online, likewise, through `spd`. ──
  if (!arena.isOnline) arena.playerSpeedMult *= arena.player.pressureSlowMult();
  arena.npcSpeedMult *= arena.npc.pressureSlowMult();
  // ── Astra: smitten. Online, likewise, through `spd`. ──
  if (!arena.isOnline) arena.playerSpeedMult *= arena.player.astraSlowMult();
  arena.npcSpeedMult *= arena.npc.astraSlowMult();
  // ── Air: winded and out of stamina. Online, likewise, through `spd`. ──
  if (!arena.isOnline) arena.playerSpeedMult *= arena.player.airWindedSpeedMult();
  arena.npcSpeedMult *= arena.npc.airWindedSpeedMult();
  // ── Emotion: depressed. Online, likewise, through `spd`. ──
  if (!arena.isOnline) arena.playerSpeedMult *= arena.player.emotionSlowMult();
  arena.npcSpeedMult *= arena.npc.emotionSlowMult();
  // ── Ink: flattened by an anvil. Online, likewise, through `spd`. ──
  if (!arena.isOnline) arena.playerSpeedMult *= arena.player.inkFlatSlowMult();
  arena.npcSpeedMult *= arena.npc.inkFlatSlowMult();
  // ── String: hexed or snared. Online, likewise, through `spd`. ──
  if (!arena.isOnline) arena.playerSpeedMult *= arena.player.stringSlowMult();
  arena.npcSpeedMult *= arena.npc.stringSlowMult();
  // ── Sound Mastery: Dissonance, two Out of Tune stacks. Online it reaches us in `spd` too. ──
  if (!arena.isOnline) arena.playerSpeedMult *= arena.player.soundDissonanceSlowMult();
  arena.npcSpeedMult *= arena.npc.soundDissonanceSlowMult();

  // ── Light Mastery — Unstoppable: no slow and no hard control sticks ──
  // Runs after every other speed contribution (Purge included) so it always wins.
  if (arena.player.unstoppable) {
    arena.playerSpeedMult = Math.max(arena.playerSpeedMult, 1);
    arena.player.walkSpeedMult = Math.max(arena.player.walkSpeedMult, 1);
    arena.player.purgeSpeedMult = 1;
    arena.player.frozenUntil = 0;
    arena.player.magicChainBound = false;
    arena.player.earthStunnedUntil = 0;
    arena.player.stunnedUntil = 0;
    arena.player.highGravityUntil = 0;
    if (arena.iceKit.getPlayerFrozenUntil() > 0) arena.iceKit.setPlayerFrozenUntil(0);
  }
  if (arena.npc.unstoppable) {
    arena.npcSpeedMult = Math.max(arena.npcSpeedMult, 1);
    arena.npc.walkSpeedMult = Math.max(arena.npc.walkSpeedMult, 1);
    arena.npc.purgeSpeedMult = 1;
    arena.npc.frozenUntil = 0;
    arena.npc.magicChainBound = false;
    arena.npc.earthStunnedUntil = 0;
    arena.npc.stunnedUntil = 0;
    arena.npc.highGravityUntil = 0;
  }

  // ── High Gravity (Gravity F+/Q+): every movement *effect* is dead weight ──
  // Runs last so it beats Unstoppable's floor — Unstoppable already cleared the
  // timer above, so anything still crushed here is genuinely crushed.
  if (time < arena.player.highGravityUntil) {
    arena.playerSpeedMult = Math.min(arena.playerSpeedMult, 1);
    arena.player.walkSpeedMult = Math.min(arena.player.walkSpeedMult, 1);
  }
  if (time < arena.npc.highGravityUntil) {
    arena.npcSpeedMult = Math.min(arena.npcSpeedMult, 1);
    arena.npc.walkSpeedMult = Math.min(arena.npc.walkSpeedMult, 1);
  }
}
