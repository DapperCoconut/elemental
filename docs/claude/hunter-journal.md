# Hunter's Journal

The HUNTER tab of the TAB menu (`QuestLogScene`). It is to replace the Codex; so far only Fire is written up.

- `src/journal/JournalPage.ts`: the paper pages. Handwriting is Caveat (`src/assets/fonts`, OFL), loaded by `Ink.ts`; nothing is laid out before it is ready.
- **Content**: `JournalContent.ts` (types) and `chapters/<element>.ts`: pages of entries, two pages to a spread. A page with a heading holds two
  entries, one without three. Every entry needs a script in `MoveScripts.ts` and a photograph.
- **Getting it**: the first talk with the hunter at the Quest Board (`takeHunterJournal`, `JournalGift.ts`), whatever quest is on the counter. Until
  then `addPosterAlert` marks lead there: Adventure, Quests, the hunter, and the TAB menu's tab. It used to pay for quest 3, so a save with that done has it.
- **Pins**: red opens the full text, read from the Ability Codex (`getAbilityCodex`, `.upgrade`, `getMasteryCodex`), so the Codex data stays;
  combos carry their own `detail`. Grey is a combo not landed yet and shows its `hint`.
- **Unlocks** (`JournalSave.ts`): abilities by having the element, upgrades by owning them, mastery by completing it. Combos by landing them: the
  kit calls `landCombo('fire:one-two')` where it happens (safe to call every frame; ignored while progress is locked). Only combos are saved
  (`elemental_journal`). Told on the next menu, never in the fight. Fighting an element you do not own is to unlock random entries: not built.
- In a check script, hand the page back between fights (`await step(n)`): several started in one `evaluate` lock the headless browser up.
- Measure a chapter's figures against what `.snap-journal.mjs` prints (every hit dealt); the shop and Codex text has been wrong before.
- **Photographs** are stills in `src/assets/journal/<element>-<ability>.webp` (3-13 KB). Never video: the size has to stay small. Retake them with
  `node .snap-journal.mjs <element>` (dev server up) after an element is reworked.
- **A click opens the real game** (`JournalPreviewScene`): ArenaScene in practice mode with `showcase` in its data, its camera in a window
  (`scenes/arena/ArenaShowcase.ts`), looping by restarting the fight. The script in `MoveScripts.ts` presses keys
  and moves a stand-in pointer through `arena.input`; `upgrades` and `binds` (mastered) set what it is played with, the real mouse and keyboard are switched off for that scene until it shuts down.
- Every other scene is hidden while it is up, because some are drawn above the arena. Do not reorder scenes instead.
- Photographs do not open in a fight or the campaign, only from a menu or the Hub (`canLook`).
- A kit that builds its own camera or full-screen layer has not been tried in the window yet.

Run `node .verify-journal.mjs` (under a minute; also plays every combo and a new player's way to the hunter) after a change here, to `ArenaScene.create`, or to the TAB menu.
