// Per-frame HUD refresh: health gauge, status tray and every ability card's cooldown fill.

import { Fighter } from '../../entities/Fighter';
import { ARK_ID } from '../../elements/kits/PassionKit';
import type { ArenaScene } from '../ArenaScene';

export function updateArenaHud(arena: ArenaScene, time: number, delta: number): void {
  // ── Update HUD cooldown bars ─────────────────────────────────
  arena.updatePlayerHpBar();
  arena.statusHudKit.update(delta);
  arena.trayFx?.update(time);

  for (const entry of arena.abilityBars) {
    // Creation's Build Mode borrows all five slots for a second loadout with its own
    // timers, so it gets first refusal on every card before the per-ability chain below.
    // Registered kits likewise own their cards' fill when they return a ratio.
    const buildRatio = (arena.playerIs('creation')
      ? arena.creationKit.buildModeBarRatio(entry.abilityId, time) : null) ?? arena.kits.barRatio(entry.abilityId, time);
    if (buildRatio !== null) {
      entry.fill.setSize(entry.maxWidth * buildRatio, entry.fill.height);
    } else if (entry.abilityId === 'heatwave') {
      entry.fill.setSize(entry.maxWidth * arena.fireKit.getHeatwaveCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'siphon') {
      entry.fill.setSize(entry.maxWidth * arena.waterKit.getSiphonCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'turret') {
      entry.fill.setSize(entry.maxWidth * arena.oilKit.getTurretCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'reap') {
      entry.fill.setSize(entry.maxWidth * arena.lifeKit.getReapCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'dust-screen') {
      entry.fill.setSize(entry.maxWidth * arena.earthKit.getDustScreenCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'shadow-beacon') {
      entry.fill.setSize(entry.maxWidth * arena.shadowKit.getShadowBeaconCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'curling-bomb') {
      entry.fill.setSize(entry.maxWidth * arena.iceKit.getCurlingBombCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'kinetic-bomb') {
      entry.fill.setSize(entry.maxWidth * arena.electricityKit.getKineticBombCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'starfall') {
      entry.fill.setSize(entry.maxWidth * arena.gravityKit.getStarfallCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'crystal-shredder') {
      entry.fill.setSize(entry.maxWidth * arena.crystalKit.getShredderCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'steel-shield') {
      entry.fill.setSize(entry.maxWidth * arena.metalKit.getSteelShieldCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'shed-skin') {
      entry.fill.setSize(entry.maxWidth * arena.slimeKit.getShedRatio(), entry.fill.height);
    } else if ((entry.abilityId === 'growth-virus' || entry.abilityId === 'spore-spray')
        && arena.playerIs('growth') && arena.growthKit.hasSweating()) {
      entry.fill.setSize(entry.maxWidth * arena.growthKit.getChargeBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId === 'test-dummy') {
      entry.fill.setSize(entry.maxWidth * arena.radiationKit.getDummyCooldownRatio(), entry.fill.height);
    } else if (entry.abilityId === ARK_ID) {
      entry.fill.setSize(entry.maxWidth * arena.passionKit.getArkCooldownRatio(), entry.fill.height);
    } else if (entry.abilityId === 'forte-piano') {
      entry.fill.setSize(entry.maxWidth * arena.soundKit.getPianoCooldownRatio(), entry.fill.height);
    } else if (entry.abilityId === 'mag-lev') {
      entry.fill.setSize(entry.maxWidth * arena.magnetKit.getMagLevCooldownRatio(), entry.fill.height);
    } else if (arena.playerIs('magnet') && entry.abilityId.startsWith('magnet-')) {
      entry.fill.setSize(entry.maxWidth * arena.magnetKit.getBarRatio(entry.abilityId), entry.fill.height);
    } else if (entry.abilityId === 'time-bomb') {
      entry.fill.setSize(entry.maxWidth * arena.timeKit.getBombCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'echo-bloom') {
      entry.fill.setSize(entry.maxWidth * arena.echoKit.getBloomCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'killer-kebab') {
      entry.fill.setSize(entry.maxWidth * arena.lightKit.getKebabCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'grave-mistake') {
      entry.fill.setSize(entry.maxWidth * arena.soulKit.getGraveMistakeCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'mortar-command') {
      entry.fill.setSize(entry.maxWidth * arena.creationKit.getMortarCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'atom-nhilego') {
      entry.fill.setSize(entry.maxWidth * arena.rubberKit.getAtomNhilegoCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'overload') {
      entry.fill.setSize(entry.maxWidth * arena.gunpowderKit.getOverloadCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'plague-pal') {
      entry.fill.setSize(entry.maxWidth * arena.growthKit.getPalCooldownRatio(), entry.fill.height);
    } else if (entry.abilityId === 'hijack' || entry.abilityId === 'sub-cutter') {
      entry.fill.setSize(entry.maxWidth * arena.subterfugeKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId === 'smoke-break') {
      entry.fill.setSize(entry.maxWidth * arena.subterfugeKit.getSmokeBreakCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'give-life') {
      entry.fill.setSize(entry.maxWidth * arena.clayKit.getGiveLifeCooldownRatio('player'), entry.fill.height);
    } else if (entry.abilityId === 'beastling') {
      entry.fill.setSize(entry.maxWidth * arena.huntKit.getBeastlingCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'no-pain-no-gain') {
      entry.fill.setSize(entry.maxWidth * arena.fortuneKit.getPainCooldownRatio(), entry.fill.height);
    } else if (entry.abilityId.startsWith('dream-')) {
      // Sandmen's card is the magazine (or the reload), not a 125ms cooldown — the kit owns it.
      entry.fill.setSize(entry.maxWidth * arena.dreamKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId.startsWith('paint-') || entry.abilityId === 'yin-yang') {
      // Paint's cards spend much of their life showing a painting window, a canvas clock or
      // the Masterpiece rather than a cooldown — and Yin-Yang has no Fighter cooldown at all.
      entry.fill.setSize(entry.maxWidth * arena.chalkKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId.startsWith('illusion-') || entry.abilityId === 'masquerade') {
      // The pane's remaining seconds, the dance's own clock and a mask that has no duration
      // at all outlast their cooldowns.
      entry.fill.setSize(entry.maxWidth * arena.illusionKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId.startsWith('ruin-') || entry.abilityId === 'screeching-steel') {
      // The spike ring's two-second fuse is the only thing worth counting on these cards, and
      // Screeching Steel runs on the kit's own clock.
      entry.fill.setSize(entry.maxWidth * arena.ruinKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId.startsWith('paper-') || entry.abilityId === 'restructure') {
      // The click is gated by the Alien book's burst and reload rather than by its own
      // cooldown whenever that book is open, and a torn body's card counts the rebuild rather
      // than a cooldown nobody can spend — so the kit decides what these cards are counting.
      entry.fill.setSize(entry.maxWidth * arena.paperKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId.startsWith('dune-') || entry.abilityId === 'tempered-temptation') {
      // The click counts a reload the golden orb can halve, the two obby cards count how much
      // course is left to climb, and the Q counts a fuse and then a worm. Tempered Temptation
      // counts the glass down while it is up and its own cooldown afterwards.
      entry.fill.setSize(entry.maxWidth * arena.sandKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId.startsWith('fortune-')) {
      // Advance fills with the purse as well as the cooldown, and Rebirth fills with the tycoon.
      entry.fill.setSize(entry.maxWidth * arena.fortuneKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId.startsWith('myth-')) {
      // In Final Destiny the five cards are the five guns, and E's card counts the recast
      // window while a shard could still spend it.
      entry.fill.setSize(entry.maxWidth * arena.mythKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId.startsWith('ink-')) {
      // Skedaddle's run, the anvil's pull and hold, and Click+'s count to the thrown hand.
      entry.fill.setSize(entry.maxWidth * arena.inkKit.getBarRatio(entry.abilityId), entry.fill.height);
    } else if (entry.abilityId.startsWith('string-')) {
      // R stays lit while the hex strand is out: the press snaps it.
      entry.fill.setSize(entry.maxWidth * arena.stringKit.getBarRatio(entry.abilityId), entry.fill.height);
    } else if (entry.abilityId.startsWith('memory-')) {
      // E fills with the cane's spin, R stays lit while the line sweeps, F with the recording,
      // and Q counts Trauma's window.
      entry.fill.setSize(entry.maxWidth * arena.memoryKit.getBarRatio(entry.abilityId), entry.fill.height);
    } else if (entry.abilityId.startsWith('astra-')) {
      // Q is the mass bar and F the comet's spin; in the Singularity each card is that form's clock.
      entry.fill.setSize(entry.maxWidth * arena.astraKit.getBarRatio(entry.abilityId), entry.fill.height);
    } else if (entry.abilityId.startsWith('pressure-')) {
      // A held key shows the pressure it has built, the click the gear (Click+), and Release
      // its bank — all only once the cooldown underneath is done.
      entry.fill.setSize(entry.maxWidth * arena.pressureKit.getBarRatio(entry.abilityId), entry.fill.height);
    } else if (entry.abilityId.startsWith('tempest-')) {
      // The click is two charges earned by walking, and the Q is a three-second hold — the
      // kit decides what every card is showing.
      entry.fill.setSize(entry.maxWidth * arena.tempestKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId.startsWith('marrow-')) {
      // F is a strike until Dendricles arms it, and the kit decides what every card is showing.
      entry.fill.setSize(entry.maxWidth * arena.marrowKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId === 'wax-smoke-out') {
      // Wax Mastery: a held smoker, so the card is what is left in it.
      entry.fill.setSize(entry.maxWidth * arena.waxKit.getSmokeRatio(), entry.fill.height);
    } else if (entry.abilityId.startsWith('death-') || entry.abilityId === 'delay-the-inevitable') {
      // A blade being held out, the ten seconds of a deal and the mastery's eight all outlast
      // their own cooldowns, so the kit decides what those cards are counting.
      entry.fill.setSize(entry.maxWidth * arena.deathKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId.startsWith('depths-') || entry.abilityId === 'release-the-kraken') {
      // The line coming in, the drowning clock, the shark's eight seconds and the kraken's
      // twenty-five all outlast their own cooldowns, so the kit decides what these count.
      entry.fill.setSize(entry.maxWidth * arena.depthsKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId.startsWith('passion-')) {
      // Devotion: a held sermon, two bottles of holy water and the chariot's wind-up.
      entry.fill.setSize(entry.maxWidth * arena.passionKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId.startsWith('bind-') || entry.abilityId === 'false-idol') {
      // False Idol (mastery) is cast off the kit's own timer, not the cooldown map.
      entry.fill.setSize(entry.maxWidth * arena.bindKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId.startsWith('magma-')) {
      // The click's charges, drawn pistols, the numb window, an erupting core and the hull
      // all outlast their own cooldowns, so the kit decides what these five cards count.
      entry.fill.setSize(entry.maxWidth * arena.magmaKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId.startsWith('justice-') || entry.abilityId === 'vigilante-vengeance') {
      // Sheer Will, Flight and a hooked chain are states, not cooldowns, and Vigilante
      // Vengeance rides a private timer rather than the cooldown map — the kit owns the bar.
      entry.fill.setSize(entry.maxWidth * arena.justiceKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId.startsWith('hunt-')) {
      // Blast counts charges and Q counts the beast's own clock, so the kit owns every hunt bar.
      entry.fill.setSize(entry.maxWidth * arena.huntKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId.startsWith('emotion-')) {
      // Euphoria's card fills with its wind-up and Nationalism's drains with the standard.
      entry.fill.setSize(entry.maxWidth * arena.emotionKit.getBarRatio(entry.abilityId), entry.fill.height);
    } else if (entry.abilityId === 'pre-move') {
      // Pre-move is on the kit's own clock: the card shows the choosing/armed window, then
      // the cooldown.
      entry.fill.setSize(entry.maxWidth * arena.psychicKit.getBarRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId === 'unstable-orbital') {
      entry.fill.setSize(entry.maxWidth * arena.plasmaKit.getOrbitalCooldownRatio(time), entry.fill.height);
    } else if (entry.abilityId === 'tarot-of-fate') {
      entry.fill.setSize(entry.maxWidth * arena.fateKit.getTarotCooldownRatio(time), entry.fill.height);
    } else if ((entry.abilityId === 'fate-dice-of-doom' || entry.abilityId === 'fate-cursed-talisman')
        && arena.playerIs('fate') && arena.fateKit.isCurseLocked(entry.abilityId)) {
      // Purging curse holds these shut for 20s, well past their own cooldowns.
      entry.fill.setSize(entry.maxWidth * arena.fateKit.getCurseLockRatio(entry.abilityId, time), entry.fill.height);
    } else if (entry.abilityId === 'flame-body') {
      entry.fill.setSize(arena.fireKit.isFlameBodyActive() ? entry.maxWidth : 0, entry.fill.height);
    } else if (entry.abilityId === 'splash') {
      if (arena.waterKit.isSplashActive(time)) {
        entry.fill.setSize(entry.maxWidth, entry.fill.height);
      } else {
        entry.fill.setSize(entry.maxWidth * arena.player.getCooldownRatio('splash'), entry.fill.height);
      }
    } else if (entry.abilityId === 'cloud-cover' && arena.airKit.isCloaked('player')) {
      // While the cloak is on the card is its health, not a cooldown.
      entry.fill.setSize(entry.maxWidth * arena.airKit.getCoverRatio(), entry.fill.height);
    } else if (entry.abilityId === 'tornado-blade' && arena.airKit.isBladeActive('player')) {
      // Likewise the Blade: the card is the stamina it is spinning on.
      entry.fill.setSize(entry.maxWidth * arena.airKit.getBladeRatio(), entry.fill.height);
    } else if (entry.abilityId === 'grav-bomb') {
      if (arena.gravityKit.isGravBombHolding()) {
        entry.fill.setSize(entry.maxWidth * arena.player.chargeRatio, entry.fill.height);
      } else {
        entry.fill.setSize(entry.maxWidth * arena.player.getCooldownRatio('grav-bomb'), entry.fill.height);
      }
    } else if (entry.abilityId === 'time-remain' && arena.timeKit.isRemainPurgeLocked()) {
      entry.fill.setFillStyle(0x555555, 0.6);
      entry.fill.setSize(entry.maxWidth, entry.fill.height);
      if (!entry.lockedIcon) {
        entry.lockedIcon = arena.add.text(
          entry.fill.x, entry.fill.y, '🔒',
          { fontSize: '10px', fontFamily: 'Arial' },
        ).setOrigin(0.5).setDepth(entry.fill.depth + 1);
      }
      entry.lockedIcon.setPosition(entry.fill.x, entry.fill.y);
    } else {
      entry.fill.setSize(entry.maxWidth * arena.player.getCooldownRatio(entry.abilityId, entry.ability), entry.fill.height);
    }
  }
}
