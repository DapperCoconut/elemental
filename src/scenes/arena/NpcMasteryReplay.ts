// Replays a remote peer's mastery casts on the local replica of their fighter (online play).

import { OnlineKit } from '../../network/OnlineKit';
import { ShadowKit } from '../../elements/kits/ShadowKit';
import { ARK_ID } from '../../elements/kits/PassionKit';
import type { ArenaScene } from '../ArenaScene';

export function replayNpcMastery(arena: ArenaScene, enhId: string, tx: number, ty: number): void {
  // Myth: the four shard recasts are presses that never touch a cooldown — and the mastery's
  // wormhole, its catch and the last stand all travel the same way.
  if (enhId.startsWith('myth-')) {
    if (arena.npcElement.id === 'myth') arena.mythKit.replayNet(enhId, tx, ty);
    return;
  }
  // Shadow: which trap the remote shadow's last (or next) R planted — see ShadowKit.trapKindFor.
  if (enhId.startsWith('shadow-trap:')) {
    arena.shadowKit.noteNpcTrapKind(enhId.slice('shadow-trap:'.length), tx, ty);
    return;
  }
  // Tempest Mastery: Gale Uppercut runs off the kit's own clock.
  if (enhId === 'tempest-gale-uppercut') {
    if (arena.npcElement.id === 'tempest') arena.tempestKit.replayNet(enhId, tx, ty);
    return;
  }
  // Subterfuge: money-bar purchases and Hijack rides never touch a cooldown.
  if (enhId.startsWith('subx-')) {
    if (arena.npcElement.id === 'subterfuge') arena.subterfugeKit.replayNet(enhId, tx, ty);
    return;
  }
  // Oil: arm-laser shots, drones off the line and drone volleys are presses, not cooldown casts.
  if (enhId.startsWith('oil-')) {
    if (arena.npcElement.id === 'oil') arena.oilKit.replayNet(enhId);
    return;
  }
  // Sound: the baton's position, the free detonation and the solo's notes are not cooldown casts.
  if (enhId.startsWith('sound-')) {
    if (arena.npcElement.id === 'sound') arena.soundKit.replayNet(enhId, tx, ty);
    return;
  }
  // Dream: surfacing from a dream and pulling a leech never touch a cooldown.
  if (enhId.startsWith('dream-')) {
    if (arena.npcElement.id === 'dream') arena.dreamKit.replayNet(enhId);
    return;
  }
  // Wood: the arc flip, the re-carve, the brew's boil and spill, sprout deaths and apples — the
  // events only the owner's sim decides; an index rides in the id.
  if (enhId.startsWith('wood-')) {
    if (arena.npcElement.id === 'gluttony') arena.gluttonyKit.replayNet(enhId);
    return;
  }
  // Venom: surfacing from Burrow, pulling the bomb out and bursting it are presses, not casts.
  if (enhId.startsWith('acid-')) {
    if (arena.npcElement.id === 'slime') arena.slimeKit.replayNet(enhId);
    return;
  }
  // Pressure: holds, banks, compressions and the level the next cast goes off at. (Real ability
  // ids never come through here — OnlineKit replays those as casts.)
  if (enhId.startsWith('pressure-')) {
    if (arena.npcElement.id === 'pressure') arena.pressureKit.replayNet(enhId);
    return;
  }
  // Air: the sky, the stab as it actually landed, the cloak, the Combo's presses and the Blade.
  if (enhId.startsWith('airx-')) {
    arena.airKit.replayNet(enhId);
    return;
  }
  // Emotion: the army's snapshot, what was taken off one of our soldiers, and the standard's slam.
  if (enhId.startsWith('emx-')) {
    arena.emotionKit.replayNet(enhId);
    return;
  }
  // Registered kits claim their own pseudo-casts (Fear: the meter, the rune, the statues, the maze).
  if (arena.kits.replayNet(enhId)) return;
  // Math: pillar counts, the ring's cursor and the exam's seed come from a Math opponent; the
  // verdict on each of *our* exam's problems (`math-ans`) comes from whatever they are playing.
  if (enhId.startsWith('math-') && !arena.npcElement.abilities.some((a) => a.id === enhId)) {
    arena.mathKit.replayNet(enhId);
    return;
  }
  // Astra: its mass and pickups, early detonations, the comet's catch and throw, and what the
  // black hole does to a body — which lands on our own, so only we may apply it.
  if (enhId.startsWith('astra-') && !arena.npcElement.abilities.some((a) => a.id === enhId)) {
    if (arena.npcElement.id === 'astra') arena.astraKit.replayNet(enhId);
    return;
  }
  // String: where a string landed, a snap, the puppet's arrows and the tomb — and `string-yank`,
  // our own string broken by their body on their machine, which comes from whatever they play.
  if (enhId.startsWith('string-') && !arena.npcElement.abilities.some((a) => a.id === enhId)) {
    arena.stringKit.replayNet(enhId);
    return;
  }
  // Memory: Rebirth's strike, and the snatch and the drain — which land on our own body — and
  // `memory-ultgive`, what our own Shutdown took from their bank, which comes from whatever they play.
  if (enhId.startsWith('memory-') && !arena.npcElement.abilities.some((a) => a.id === enhId)) {
    if (arena.npcElement.id === 'memory' || enhId.startsWith('memory-ultgive:')) arena.memoryKit.replayNet(enhId);
    return;
  }
  // Bind: the curse, detonations, chains, souls, revenants, cultists, the ritual and the idol.
  if (enhId.startsWith('bind-') && !arena.npcElement.abilities.some((a) => a.id === enhId)) {
    if (arena.npcElement.id === 'bind') arena.bindKit.replayNet(enhId);
    return;
  }
  // Savor: forms, stacks, candies, loans, drains, the stalactite's release and the race.
  if (enhId.startsWith('savor-') && !arena.npcElement.abilities.some((a) => a.id === enhId)) {
    arena.savorKit.replayNet(enhId);
    return;
  }
  // Cloth: throws, wraps, carries, flings, the jacket's steering, cushion punches and the
  // self-pin — the owner's sim decides them; coordinates ride in the id, already mirrored.
  if (enhId.startsWith('cloth-') && !arena.npcElement.abilities.some((a) => a.id === enhId)) {
    if (arena.npcElement.id === 'cloth') arena.clothKit.replayNet(enhId);
    return;
  }
  // Ink: peels, pops, slams, crushes, the hand and the item-get — the owner's sim names them.
  if (enhId.startsWith('ink-')) {
    if (arena.npcElement.id === 'ink') arena.inkKit.replayNet(enhId);
    return;
  }
  // Wax Mastery: the smoker is held, not cast, and the Honey Shell cracks and sets on the owner's sim.
  if (enhId === 'wax-smoke-out' || enhId === 'wax-smoke-end' || enhId === 'wax-honey-pop' || enhId === 'wax-honey-up') {
    if (arena.npcElement.id === 'wax') arena.waxKit.replayNet(enhId, tx, ty);
    return;
  }
  // Marrow Mastery: Brainstem is taken and let go of off the kit's own clock; the cell rides in the id.
  if (enhId.startsWith('marrow-brainstem')) {
    if (arena.npcElement.id === 'marrow') arena.marrowKit.replayNet(enhId);
    return;
  }
  // Soul: the beam release is a held press, not a cooldown cast — its charge rides in the id.
  if (enhId.startsWith('soul-beam:')) {
    if (arena.npcElement.id === 'soul') arena.soulKit.replayBeam(enhId, tx, ty);
    return;
  }
  // Fire: Supernova's aim and its early stop never touch a cooldown.
  if (enhId.startsWith('fire-')) {
    if (arena.npcElement.id === 'fire') arena.fireKit.replayNet(enhId, tx, ty);
    return;
  }
  // Light: likewise its Supernova's aim, and the stop — the replica can't know the speed it had.
  if (enhId.startsWith('light-nova-')) {
    if (arena.npcElement.id === 'light') arena.lightKit.replayNet(enhId, tx, ty);
    return;
  }
      // Life: the seed the peer just picked — their next planting grows it.
  if (enhId.startsWith('life-seed:')) {
    if (arena.npcElement.id === 'life') arena.lifeKit.setNpcSeed(enhId);
    return;
  }
  // Devotion: how long the peer preached their next sermon, sent just ahead of the cast.
  if (enhId.startsWith('devotion-charge:')) {
    if (arena.npcElement.id === 'passion') arena.passionKit.setNpcSermonCharge(enhId);
    return;
  }
  // Devotion upgrades: the pocket crucifix (F+) and the sky ride's fire pillars (Q+) bypass
  // `castAbility`, so each action rides its own pseudo-cast.
  // Gold: tycoon pads, the life-support switch, a rebirth's machine, cue shots and the mastery
  // dagger are all decided on the alchemist's own machine and never go through `castAbility`.
  if (enhId.startsWith('gold-net:')) {
    if (arena.npcElement.id === 'fortune') arena.fortuneKit.replayNet(enhId);
    return;
  }
  // Magnet Mastery: Mag-Lev is cast off the kit's own clock, and every patch of the track is
  // relayed with the cursor it was laid toward.
  if (enhId === 'mag-lev' || enhId.startsWith('maglev-step:')) {
    if (arena.npcElement.id === 'magnet') arena.magnetKit.replayNet(enhId, tx, ty);
    return;
  }
  // Magnet Q+ Salvage Salvo: each part picked while the scrap gathers.
  if (enhId.startsWith('salvo-pick:')) {
    if (arena.npcElement.id === 'magnet') arena.magnetKit.replayNet(enhId, tx, ty);
    return;
  }
  // Radiation Mastery: the Test Dummy is thrown off the kit's own clock, and its HP and its
  // breaking are decided on the thrower's machine.
  if (enhId === 'test-dummy' || enhId.startsWith('rad-dummy-')) {
    if (arena.npcElement.id === 'radiation') arena.radiationKit.replayNet(enhId, tx, ty);
    return;
  }
  // Devotion Mastery: the Ark is set down off the kit's own clock.
  if (enhId === ARK_ID) {
    if (arena.npcElement.id === 'passion') arena.passionKit.replayArk(tx, ty);
    return;
  }
  if (enhId.startsWith('devotion-') && enhId !== 'devotion-crash') {
    if (arena.npcElement.id === 'passion') arena.passionKit.replayNpcUpgradeAct(enhId, tx, ty);
    return;
  }
  switch (enhId) {
    case 'starfall':
      if (arena.npcElement.id === 'gravity') arena.gravityKit.doNpcStarfall(tx, ty);
      break;
    case 'beastling':
      if (arena.npcElement.id === 'hunt') arena.huntKit.doNpcBeastling();
      break;
    case 'heatwave':
      if (arena.npcElement.id === 'fire') arena.fireKit.doNpcHeatwave(tx, ty);
      break;
    case 'kinetic-bomb':
      if (arena.npcElement.id === 'electricity') arena.electricityKit.doNpcKineticBomb(tx, ty);
      break;
    case 'siphon':
      if (arena.npcElement.id === 'water') arena.waterKit.doNpcSiphon(tx, ty);
      break;
    // Devotion: the chariot dropped the peer's priest — draw the crash where it landed.
    case 'devotion-crash':
      if (arena.npcElement.id === 'passion') arena.passionKit.doNpcCrash(tx, ty);
      break;
    // Ruin Mastery — Screeching Steel. The shriek is a full circle centred on the caster, so no
    // aim crosses the wire; it has to throw our player on this sim, the one that owns the body.
    case 'screeching-steel':
      if (arena.npcElement.id === 'ruin') arena.ruinKit.doNpcScreechingSteel();
      break;
    // Paper Mastery — Restructure. The aim carries, because the cursor is the point the
    // pieces reassemble at and therefore where the opponent's body ends up on this sim too.
    case 'restructure':
      if (arena.npcElement.id === 'paper') arena.paperKit.doNpcRestructure(tx, ty);
      break;
    // Wax — the three presses that bypass the cooldown: strapping the bombs on, and the two
    // kinds of detonation. The replica's own bombs are what go off, so no aim crosses the wire.
    // Clay Mastery — only the fact of it crosses the wire. What the opponent drew is three
    // seconds of their mouse, so the replica wakes the bot's own star.
    case 'give-life':
      if (arena.npcElement.id === 'clay') arena.clayKit.doNpcGiveLife(tx, ty);
      break;
    case 'wax-rule-beetanica':
      if (arena.npcElement.id === 'wax') arena.waxKit.doNpcRuleBeetanica();
      break;
    case 'wax-detonate':
      if (arena.npcElement.id === 'wax') arena.waxKit.doNpcDetonate(false);
      break;
    case 'wax-detonate-self':
      if (arena.npcElement.id === 'wax') arena.waxKit.doNpcDetonate(true);
      break;
    // Paint Mastery — Yin-Yang travels as its own `pnt` message (what was painted where), so
    // there is nothing to replay here.
    case 'shadow-beacon':
      if (arena.npcElement.id === 'shadow') arena.shadowKit.doNpcShadowBeacon(tx, ty);
      break;
    case 'curling-bomb':
      if (arena.npcElement.id === 'ice') arena.iceKit.doNpcCurlingBomb(tx, ty);
      break;
    case 'crystal-shredder':
      if (arena.npcElement.id === 'crystal') arena.crystalKit.doNpcShredder(tx, ty);
      break;
    case 'dust-screen':
      if (arena.npcElement.id === 'earth') arena.earthKit.doNpcDustScreen(tx, ty);
      break;
    // Death: the window is entirely about the caster's own body and clock, so the replay only
    // has to open the same eight seconds on the replica — there is no aim to carry.
    case 'delay-the-inevitable':
      if (arena.npcElement.id === 'death') arena.deathKit.doNpcDelay();
      break;
    // Psychic: Pre-move was cast, and the psychic is choosing a key. Only the tell is drawn
    // here — the key itself arrives as `k:'premove'`, and this sim is the one that arms it.
    case 'pre-move':
      if (arena.npcElement.id === 'psychic') arena.psychicKit.doNpcPremoveCast();
      break;
    // Depths: the kraken is placed at a point, so the aim is the whole of the replay.
    case 'release-the-kraken':
      if (arena.npcElement.id === 'depths') arena.depthsKit.doNpcKraken(tx, ty);
      break;
    case 'turret':
      if (arena.npcElement.id === 'oil') arena.oilKit.doNpcTurret(tx, ty);
      break;
    case 'steel-shield':
      if (arena.npcElement.id === 'metal') arena.metalKit.doNpcSteelShield(tx, ty);
      break;
    case 'shed-skin':
      if (arena.npcElement.id === 'slime') arena.slimeKit.doNpcShed();
      break;
    // Magnet: the presses that never touch a cooldown — holding coins, ripping nails out,
    // riding to a spike, and every key of the mech.
    case 'magnet-hover-on': case 'magnet-hover-off': case 'magnet-recall': case 'magnet-zip': case 'magnet-spike-land':
    case 'mecha-smash': case 'mecha-rail': case 'mecha-avalanche': case 'mecha-cannon': case 'mecha-destruct': case 'mecha-end':
      if (arena.npcElement.id === 'magnet') arena.magnetKit.replayNet(enhId, tx, ty);
      break;
    // Sand: one signal for both edges. Tempered Temptation is a toggle, and the kit's own
    // handler already reads "am I glass right now?" to decide which way this press goes.
    case 'tempered-temptation':
      if (arena.npcElement.id === 'dune') arena.sandKit.doNpcTemperedTemptation();
      break;
    // Time Bomb is three separate signals: throw, arm, detonate (the caster owns the timing).
    case 'time-bomb':
      if (arena.npcElement.id === 'sand') arena.timeKit.doNpcTimeBomb(tx, ty);
      break;
    case 'time-bomb-arm':
      if (arena.npcElement.id === 'sand') arena.timeKit.doNpcTimeBombArm();
      break;
    case 'time-bomb-boom':
      if (arena.npcElement.id === 'sand') arena.timeKit.doNpcTimeBombDetonate(false);
      break;
    case 'time-bomb-boom-perfect':
      if (arena.npcElement.id === 'sand') arena.timeKit.doNpcTimeBombDetonate(true);
      break;
    // Echo Bloom is four separate signals: plant, shoot, hop, warp.
    case 'echo-bloom':
      if (arena.npcElement.id === 'echo') arena.echoKit.doNpcEchoBloom(tx, ty);
      break;
    case 'echo-bloom-shot':
      if (arena.npcElement.id === 'echo') arena.echoKit.doNpcBloomShot(tx, ty);
      break;
    case 'echo-bloom-cycle':
      if (arena.npcElement.id === 'echo') arena.echoKit.doNpcBloomCycle();
      break;
    case 'echo-bloom-warp':
      if (arena.npcElement.id === 'echo') arena.echoKit.doNpcBloomWarp();
      break;
    case 'killer-kebab':
      if (arena.npcElement.id === 'light') arena.lightKit.doNpcKillerKebab();
      break;
    case 'mortar-command':
      if (arena.npcElement.id === 'creation') arena.creationKit.doNpcMortarCommand(tx, ty);
      break;
    case 'unstable-orbital':
      if (arena.npcElement.id === 'plasma') arena.plasmaKit.doNpcUnstableOrbital();
      break;
    // Plasma: recasting R halts a current mid-flight — a press that never touches a cooldown.
    case 'plasma-current-halt':
      if (arena.npcElement.id === 'plasma') arena.plasmaKit.doNpcHaltCurrents();
      break;
    case 'atom-nhilego':
      if (arena.npcElement.id === 'rubber') arena.rubberKit.doNpcAtomNhilego();
      break;
    case 'overload':
      if (arena.npcElement.id === 'gunpowder') arena.gunpowderKit.doNpcOverload();
      break;
    case 'plague-pal':
      if (arena.npcElement.id === 'growth') arena.growthKit.doNpcPlaguePal(tx, ty);
      break;
    // Smoke Break is two signals: lighting up, then flicking the butt away.
    case 'smoke-break':
      if (arena.npcElement.id === 'subterfuge') arena.subterfugeKit.doNpcSmokeBreak();
      break;
    case 'smoke-break-toss':
      if (arena.npcElement.id === 'subterfuge') arena.subterfugeKit.doNpcSmokeToss(tx, ty);
      break;
    default:
      break;
  }
}
