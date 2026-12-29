# Ability tray

<!-- Moved out of CLAUDE.md to keep it short; CLAUDE.md links here. -->

The in-match tray prints no descriptions: each card is a keycap, the name, and RMB / HOLD / RECAST tags from `src/data/AbilityTags.ts` (keep it current when an ability's controls change), plus a charge readout on a charged ultimate. `UI.AbilityCardFace` draws it; kits still write the hidden `lbl`/`desc` texts and the face re-reads `lbl` ("E  Name" / "[E] Name").

How a key is used shows as a shape, so it reads without the words (and on Splice's half cards, which have no tag row):

- **Hold**: an amber rail along the foot that fills and stays full.
- **Recast**: a violet loop of arrows round the keycap.
- **Charges**: the card is cut into one cell per charge, with a pip each beside the tags. More than 6 (a magazine) prints as a count, "24/30".

Tables in `AbilityTags.ts`:

- `ABILITY_TAGS`: by ability id. A Click with `hold` is also left out of held-click auto-fire.
- `UPGRADE_TAGS`: tags that only show once that slot's upgrade is owned.
- `FORM_TAGS`: cards a kit renames mid-match (forms, eras, champions), by id then by the name on the card. **A renamed card that isn't listed shows no tags**, unless the new name starts with the real one ("Coin Toss ($30k)").

Charges come from the kit: `getCharges(abilityId, time)` returns `{ have, max, next?, reload? }`, and the tray sizes the card's fill from it instead of `getBarRatio`. Registered kits need nothing else; a legacy kit must also be in the list in `chargesOf` (`ArenaHudUpdate.ts`). Ammo another ability loads (hollow points, flares, the steed's rifle) goes on the card that fires it. Don't draw pips on a card from a kit.

Check: `node .verify-tray.mjs 1/4 [shots]` … `4/4` (every element, run the shards side by side) and `node .verify-tray.mjs forms`.
