# Quests

Seven givers behind counters on the Quest Board (`QuestScene`, title → ADVENTURE → QUESTS). 135 quests in fixed lines.

- `src/quests/QuestData.ts`: the quests. A save stores only how many are done, so **only append at the end of a line**.
- `src/quests/Quests.ts`: the book-keeping (`elemental_quests`, one per profile). The game reports what happened through
  `note(event)`; nothing else moves a quest. A new kind of task = a `QuestTask` + `QuestEvent` member, its text in
  `QuestText.ts`, and one `note` call where it happens. Arena wins all go through `scenes/arena/ArenaQuests.ts`.
- Givers open by themselves (`refreshGivers`): Hunt always, Venom at the first lab fusion, Silence at wave 5 of an Invasion,
  Harvest at a level 10 foe, Depths at the first fish, Stone at the first thing broken in the Hub's mine, Myth at a Legend's last boss. Venom's last ten wait on the Disgraced King (`kingFrom`).
- Milestones pay elements (`QUEST_ELEMENTS` in `ElementRoster.ts`, no longer cheat-only) and journals. The hunter's
  journal is not pay, it comes with the first talk: `hunter-journal.md`.
- **Depths** (fishing): the Fishing Book (`src/ui/bag/FishBook.ts`, a TAB tab) on 3, quest rods on 5 and 15 (`quest: true` in `stores.ts`, never sold;
  `haul` = the chance a catch comes with a crate or potion, `rollHaul`), Tempest on 10, Corrosion on 20. Fish and rods belong to a campaign slot, so
  a reward earned without one is owed until `deliverCatch()` finds a slot.
- **Stone** (mining): pick-braces on 5 and 15 (`braceMult()`, read by `MineKit`), Amber on 10, Magic (`arcana`) on 20. Every quest adds 1.25% to
  `anomalyChance()` (15% to 40%).
- **Anomalies** (`src/elements/kits/AnomalyKit.ts`): a rune on the side wall of some plain bot duels and encounters; E beside it changes the foe
  (Twin, Shifting, Serpent, Living Rune). The foe stays the arena's `npc` and keeps its AI; the snake and the living arena only place its body last
  each frame and put `SpreadSection`s where the rest can be hit. Elements that own their body are left out (`OWN_BODY`, `OWN_SELF`: a new element
  that moves or replaces its body goes in there). Cheat mode has one every fight, cycling the four.
- **Bounties**: `BountyFoes.bountyFight` seeds an Encounter from the bounty's id, so it is always the same foe. Fought from the
  BOUNTY button under FIGHT (`MenuScene` phase `questBounty`), launched by `startEncounterFight` like any encounter.
- **MEGA mutations**: see `mutations.md`.
- **TAB** opens `QuestLogScene` over anything (`QuestHotkey.ts`), pausing what runs. Not in online matches; a scene can keep the
  key with `ownsTab()` (Stronghold with a tower chosen). In the Ten Isles TAB is the bag, so there it is **J**.
- Progress is told by toasts on menus, never during a fight.
- Stall art: `src/ui/quests/StallArt.ts`. Nothing may be painted past a stall's edges, or it lands on its neighbour.

Run `node .check-quests.mjs` after any change: it checks the data, builds every bounty foe and plays every line through.
