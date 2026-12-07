# Element selection screens

<!-- Moved out of CLAUDE.md to keep it short; CLAUDE.md links here. -->

Four screens pick an element for a fight: `MenuScene`, `CampaignElementSelectScene`, `GauntletElementSelectScene` and `OnlineLobbyScene`. They must never hand-copy the roster — that is what left the campaign and gauntlet years out of date. Instead:

- `src/data/ElementRoster.ts` — the roster tables plus `unlockedExtraElements()`, `allSelectableElements()` and `findElementDef()`.
- `src/ui/ElementSelectGrid.ts` — `renderElementGrid(scene, opts)` draws the fighting-game roster: every element at once as a small photograph tile (name strip, gold corner = mastered, red ✖ = locked), auto-sized to fit one screen and paging only past the minimum tile size. Clicking a tile opens the detail pane on the right (live portrait, name, archetype, complexity stars, blurb, abilities, INFO / MASTERY / CUSTOMIZE); **CONTINUE** — or clicking the picked tile again — calls `onSelect`. The pick survives the caller's re-renders (per-scene `WeakMap`). Tiles are baked once into cached textures via `ElementPortrait.bake` (a few per frame); only the pane runs a live rig. **No emoji on a tile.** Returns the objects it made; the caller destroys them on its next render.
- `src/data/ElementProfiles.ts` — the per-element `archetype`, `blurb` and 1–5 `complexity` rating the cards print. A new element needs an entry here or it falls back to an "unknown" dossier. **Blurb: one sentence, 80 characters max** ("<Role> who <does one thing>") — not a list of the kit.
- `src/ui/ElementPortrait.ts` — the live portrait: the real `elem-<id>` body with the element's real rig standing on it (mastered silhouette and equipped skin included), inside a scaled, masked container. Not a GameObject — the grid hands it out on a Zone handle that destroys it.
- `src/elements/kits/ElementAvatars.ts` — element id → its `BaseAvatar` factory, for anything that must build a rig for an id it does not know at author time. Mind the id traps: `sand` is Time and `dune` is Sand; `slime` is Acid and `gum` is Slime; `chalk` is Paint.
- `src/ui/ElementPanels.ts` — the four full-screen overlays behind those buttons. Construct one per scene with a redraw callback: `new ElementPanels(this, () => this.renderElements())`.

The lobby draws its own compact tile grid (it lives inside a panel), but still reads `allSelectableElements()`.
