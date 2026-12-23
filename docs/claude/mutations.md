# Mutations

A tree of 61 nodes in `src/data/MutationTree.ts`: six branches (Brawn, Swift, Mind, Blight, Vital, Hide), grafts between
neighbours, a capstone at the end of each path, and one apex. Low nodes are stats; capstones change the fight.

- Every node is a `CharmEffect` (`mutationEffects(ids)`), run by `CharmsKit`: one per side. Capstones are run by
  `src/mutations/MutationKit.ts` and drawn by `MutationVisuals.ts`.
- `rollMutations(level, rng, { lean, forPlayer, from })` grows a legal build of a given level. Fights store a level and a lean, not
  a list: campaign `mutation: { level, lean }`, bounties `mutationLevel`, Legends foes by depth.
- `mutationRewardMult` pays by level. `pruneMutations` drops nodes with nothing under them.
- UI: `openMutationTree` in `src/ui/MutationTreeView.ts` (hand-building, and read-only views).
- City Invasion runs in waves, so `CityMutations.ts` translates nodes into its own primitives.
- **MEGA** nodes (`MEGA_NODES`): six capstones far past their normal strength, each worth `MEGA_COST` levels. They are not in the tree and
  are never rolled; only quest bounties hand them out.
