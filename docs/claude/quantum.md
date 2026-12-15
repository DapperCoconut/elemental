# Quantum (now Splice) and the `playerIs` gate

**2026-12-14: Quantum became Splice** (id still `quantum`, no migration). Splice has its *own* five
abilities (`src/elements/quantum.ts`, registered `SpliceKit`, art in `SpliceVisuals.ts`) on the same
keys as the five-slot loadout below. Right click flips the keys between the two sets
(`QuantumKit.toggleSpliceMode` / `isPlayerSpliceMode`); the fight opens on Splice's own. The tray
cuts every slot card in half (`ArenaHud`: Splice's row on top, the loadout's below, compact
`AbilityCardFace`; `ArenaScene.spliceTrayRows` → SpliceKit dims the idle row). `quantum` is always
in `loadoutSet`, so `playerIs('quantum')` is true all fight and SpliceKit's `api.elementId` always
reads `quantum` — ask `spliceMode()` for the live set. Splice's kit is no longer slottable;
Third State is now only the per-slot upgrade switches. New registry hooks: `graftSummons`
(`src/combat/SummonGraft.ts`, Graft's contract; legacy kits are duck-typed in
`ArenaScene.graftSummonsInCircle`) and `dodgeTeleport` (zone/storm dodge teleports). The npc's forms
always start with `quantum`. Known gap: in loadout mode a carried kit that reads the right button
also sees the RMB flip.


<!-- Moved out of CLAUDE.md to keep it short; CLAUDE.md links here. -->

Quantum is a five-slot loadout: each key carries one *entangled* element's ability for that same key, and a key press re-keys the player onto that slot's element before the kit sees it (`QuantumKit.routeInput`). Every element in the loadout is **live at once** for passives, forms, auras and mastery, so:

- In ArenaScene, a per-element gate is `this.playerIs('x')` (true for the live element *and* anything Quantum carries), never `this.elementId === 'x'`. The only two places that must know the *live* element — the `handleInput` else-if chain and the speed-multiplier chain — read `elementId` directly.
- A kit adapter reports `get elementId() { return arena.liveElementFor('x'); }`, `hasUpgrade: (slot) => arena.hasUpgradeFor('x', slot)` and `masteryBindFor: (slot) => arena.masteryBindForElement('x', slot)`, so a carried kit sees itself as the player's element and reads its own upgrades and binds. Keys and the pointer go through `arena.keyFor('x', arena.eKey)` / `arena.pointerFor('x')`: the live element's kit gets the real input, a carried kit gets an inert stand-in (never down, aim still valid), so a press for one slot cannot also drive a held ability in another kit's `update()`.
- **What a slot brings is Quantum's call, never the element's own page** (`QuantumLoadout.ts` resolves it): plain Quantum carries base abilities only — no upgrades, no perks, no masteries (`loadoutPerkIds` is empty, `playerPerkId` null). Third State (Quantum's one shop upgrade, `hasThirdState()`) adds a per-slot upgrade switch (`upgradesFor(lo, id)` is what `hasUpgradeFor` and `activeUpgrades` read) and makes Quantum's own kit slottable. Quantum Mastery (`MASTERY_DEFS.quantum`, `lo.mastered`) adds: a borrowed passive (`lo.passive`, that element joins `carriedElements` and `masteryOnFor` reports it mastered), a **sixth key G** (`lo.sixth = {elementId, enhId, over}`, routed by `QuantumKit.routeInput` as live slot `'x6'`; `quantumBindFor` reports the enhancement bound over `over` and `keyFor` hands that kit `gKey` in place of its `over` key while `quantumLiveSlot === 'x6'`), and an alternate-Q toggle (`lo.altQ`, rides as `alt-q` in `upgradesFor`). Mastery flags are set by `applyMasteryFlags()` and re-run on every routed press, because the sixth key's element is only mastered while reached through G.
- Rigs: every carried kit stands a player rig up; `BaseAvatar.rigFilter` (installed by ArenaScene) hides all but the body element's. Kit HUDs are not yet de-conflicted — that is the open follow-up.
- Entanglement research lives in `src/data/QuantumBonds.ts` (per element, three quests) and `QuantumLabScene`; the loadout in `src/data/QuantumLoadout.ts`; the customization page is `ElementPanels.showQuantumCustomizeScreen` (abilities + upgrade switches + ultimate + mastery, with chip pickers), separate from the generic per-element page.
