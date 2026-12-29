# Venom, the boss under the bench

A mutated slug form of Venom in an acid cellar, four bodies, three elements to beat it
with (the tag team). `src/boss/venom/`; his element id is `venom-beast`. In code: `isVenomDefeated`, `isVenomHardDefeated`; only the save
fields keep older names (`kingDefeated`, `devourerDefeated`, `devourerChoice`), so old saves still count.

- **Way in**: the trapdoor before Venom's counter on `QuestScene` (`ui/quests/Trapdoor.ts`). Trapdoor Key = Venom's quest 5, Forbidden Key
  (hard form) = quest 5 of the BELOW line. `hasTrapdoorKey` / `hasForbiddenKey` in `Quests.ts`. Then `MenuScene` `mode: 'boss'` → ArenaScene.
- **Bodies**: 0 plain, 1 one element, 2 the fusion of two, 3 one too many (`UNSTABLE`, hard: `FLESH`). Picked at random; `VenomKit.eaten` and
  the hp ride through a tag-in in `bossResume`.
- **A strain** (`VenomStrains.ts`; hard: `VenomStrainsHard.ts`) is everything one element does to him: palette, coat, stats, shot, floor, bubble,
  brood, beam and ultimate. 16 normal and 16 hard. New behaviour goes in the strain's spec first, then `VenomField.ts` (hazards, bubbles, minions) or
  `VenomKit.ts` (moves). Art: `VenomArt` (body, cellar), `VenomLooks` (everything thrown), `VenomShapes` (primitives).
- **His body** is the arena's `npc` for the head plus `SpreadSection`s (`entities/BodySection.ts`), so every element's kit can hit it.
- **Hard** adds: three beams 30° apart, homing orbs with 10 health, boulders when he hits a wall, bubbles that hatch by themselves, a healer with a
  tether, abstract elements, bursts and rests in the last body, then SPARE or KILL.
- **Pay** (`VenomSave.settleVenom`): only the element standing at the end counts. New to that form: 1 Divine Nucleus (hard 2). Used before: an Epic
  Item Crate (hard Legend). First win opens the Disgraced Lab and Venom's second line; first hard win the endless line. Spare gives Dream, kill Justice.
- **The keeper**: `benchKeeper()` says who stands at the bench and in the Lab after the latest hard ending: Venom, Venom in white (`EmperorAvatar`), or Creation.
- Every attack has to be avoidable at 200 px/s.

Run `node .verify-venom.mjs` (parts listed at its top; four at a time at most).
