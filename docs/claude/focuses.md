# Focuses

A focus is one part of an element's kit to build a whole playstyle on: it pushes that part far past normal, takes
several other stats down to pay for it, and turns everything the element draws to its own hue. One per element.
They replaced perks on 2026-12-22. A normal save uses the ones it has unlocked; cheat mode has them all,
and bots only bring one in cheat mode (`focusesLive()` in `src/data/Focuses.ts`).

Done: all 100 elements, three each. An element with no entries simply shows no focus UI.

## Where things live

| Part | File |
|---|---|
| The table: name, tint, gains, costs, stats, `showcase` ability | `src/data/Focuses.ts` (base five, Lab fusions), `src/data/focuses/<set>.ts` (everything later, five elements a file, with their `homeHue` and `greyLift`) |
| Which focus each side has, and its plain numbers | `src/elements/kits/FocusKit.ts` |
| What it *does* | the element's own kit, behind `hasFocus(owner, id)` (`ctx.hasFocus(id)` in a `cast()`) |
| Tint in a fight | `SkinsKit.remap` / `pair` → `focusTint`, `focusPair` |
| Tint in menus | `skinnedColorFn`, `focusedPair` in `src/ui/AbilityPreview.ts` |
| Picker and info tab | `ElementPanels` (customize screen, FOCUS tab) |
| Saved choice | `PlayerData.getEquippedFocus` / `equipFocus` |

- `FocusStats` numbers go through `Fighter.focusHit` (every hit) and `Fighter.focusCooldown` (per ability id), so a kit
  never re-applies them. Fire's Burn and Destruction rules live in `FocusKit` because they mean "on any hit".
- Online, each sim runs its own player's numbers. The opponent's id (`focusId` in the lobby's `sel`) only drives how
  their kit looks and behaves. Changing what a focus does over the wire needs a `NET_PROTOCOL_VERSION` bump.
- A focus only counts while its element is the live one, so Splice, Mirror and tag swaps are safe.
- Bots roll one at difficulty 4 and up (`rollNpcFocus`). A focus that changes *when* an ability is worth casting needs
  its opportunity taught to the bot in the kit, as Bramble does in `npcSwingTarget` / `npcPlantPlan`.
  If the bot never casts the ability the focus is built on (Oil's train, Crystal's gates), mark it `playerOnly` and bots won't roll it.
- Anything that multiplies per bounce, pass or stack needs a ceiling under a focus: Crystal's shards ran away to thousands of damage
  when a bot filled the arena with mirrors (`bounceDamage`). Time's five overlapping Epoch bubbles are clamped in `bubbleSpeed` for the same reason.
- A tint turns everything to one hue. Where two colours *mean* different things (Time's blue and yellow bubbles), draw them
  untinted under a focus (`TimeKit.bubbleTint`).
- `Fighter.focusCooldown` is applied inside `Fighter`; a kit that computes a cooldown of its own (Growth's `baseCooldown`) must apply it too.
- Splice and Mirror lend their keys to other elements, so their kits get `ArenaScene.ownFocus()`: their own focus and tint hold the
  whole time, and nothing they carry or copy sees it. Splice's `focusId` is a `quantum-…` one; what the loadout carries brings none.
- A check that only reads "the bot dealt damage" can't pass for Death (deals none by design) or for Wood outside Briar.

## Getting them

`src/data/FocusRecipes.ts` holds both tables. A Lab-made element (the twenty in `Recipes.ts`) goes back in the flask with one plain vial:

- **Lab**: + a base vial, 1 nucleus. 100 mixes, exactly one focus for every element.
- **Disgraced Lab**: + an abstract vial, 1 Divine Nucleus. Another 100, one for every element.
- **The third focus** of each element has no source yet (`UNMIXED=1 node .check-focuses.mjs` lists them). Give one with `PlayerData.unlockFocus(id)`.

A mix should make sense for the focus it gives, not only for the element: Ice + Sound is Snow's Avalanche. `MIXES=1` prints all 200.
A focus can be made before its element is owned. Labs read the plain `isFocusUnlocked` flag, so they can be tried in cheat mode; pickers read
`getUsableFocuses`. The shelf that pages through the vials is `src/ui/VialShelf.ts`. In the game: `.verify-focus-labs.mjs <lab|disgraced|panels>`.

## Adding an element

1. Three entries in a set file under `src/data/focuses/`. Each should be a different way to play, not three sizes of the same buff, and every
   line in `gains` / `costs` must be true in the kit.
2. Its `homeHue` in the same file; `greyLift` if it draws mostly greys.
3. Behaviour in the kit. Registered kits already have `this.api.hasFocus`; a legacy kit's `ArenaApi` needs it added.
4. `node .check-focuses.mjs <element>` for the card text, ids and tints, then in `.verify-focuses/<set>.mjs`: one check per focus that its main effect works, and one screenshot for the tint. Run it
   for the new elements only, and don't re-run what passed. Bot fights (`PART=bot`) only for a focus that changes how
   the bot plays;
   `FOCUS=<name>` runs one of the three. To judge a bot's damage, step `Date.now()` along with the game clock, or it barely casts.

## Retired perks

`PERKS_RETIRED` in `src/data/Perks.ts` empties every perk list and `ArenaScene.hasPerk` always says no. The kits'
old perk branches are dormant, not deleted. Saves keep `unlockedPerks`, because the nuclei spent are owed back now that
focuses can be earned (not done yet). The two doors under the shop now want Lab fusions (10, then all of them); a save that already
met the old perk price stays open.
