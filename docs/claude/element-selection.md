# Element selection screens

<!-- Moved out of CLAUDE.md to keep it short; CLAUDE.md links here. -->

`MenuScene`, `CampaignElementSelectScene`, `RankedSelectScene`, `LegendsScene`, `IslesSlotScene` and `HubPickScene` draw the shared grid; `OnlineLobbyScene`, `RankedBanScene` and `StrongholdSetupScene` lay out the same tiles (`src/ui/RosterTiles.ts`) themselves. They must never hand-copy the roster — that is what left the campaign and gauntlet years out of date. Instead:

- `src/data/ElementRoster.ts` — the roster tables plus `unlockedExtraElements()`, `allSelectableElements()` and `findElementDef()`.
- `src/ui/ElementSelectGrid.ts` — `renderElementGrid(scene, opts)` draws the character select: every element at once as a small photograph tile (name strip, gold corner = mastered, red cross = locked), auto-sized to fit one page. Along the bottom is the match-up: you in the left corner, your foe in the right (`side` says which is being picked, `other` who stands in the far one, `null` for nobody), with the pick's archetype, stars, blurb, abilities and INFO / MASTERY / CREST / CUSTOMIZE between them. **CONTINUE**, or clicking the picked tile again, calls `onSelect`. The pick survives the caller's re-renders (per-scene `WeakMap`). Only the two corners run live rigs. **No emoji on a tile.** Returns the objects it made; the caller destroys them on its next render.
- **Locked elements** (`lockedElements()`) follow the owned ones as grey tiles (`addRosterTile({ grey: true })`), and `wireUnlockTip` shows how to get one on hover. The words come from `howToGet` in `src/data/ElementObtain.ts`, which reads the tables that give elements away (recipes, quests, runes, crates, seeds, Perfect Void). An element given out by code alone needs a line in its `ONE_OFFS`.
- `src/data/ElementProfiles.ts` — the per-element `archetype`, `blurb` and 1–5 `complexity` rating the cards print. A new element needs an entry here or it falls back to an "unknown" dossier. **Blurb: one sentence, 80 characters max** ("<Role> who <does one thing>") — not a list of the kit.
- `src/ui/ElementPortrait.ts` — the live portrait: the real `elem-<id>` body with the element's real rig standing on it (mastered silhouette and equipped skin included), inside a scaled, masked container. Not a GameObject — the grid hands it out on a Zone handle that destroys it.
- `src/elements/kits/ElementAvatars.ts` — element id → its `BaseAvatar` factory, for anything that must build a rig for an id it does not know at author time. Mind the id traps: `sand` is Time and `dune` is Sand; `slime` is Acid and `gum` is Slime; `chalk` is Paint.
- `src/ui/ElementPanels.ts` — the four full-screen overlays behind those buttons. Construct one per scene with a redraw callback: `new ElementPanels(this, () => this.renderElements())`.

The style these screens share is in `menu-style.md`.
