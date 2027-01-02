# Charms and crests

150 rune stat boosts that slot into an element's crest. (The things Ten Isles shops sell for wearing are **items**;
until 2026-12-22 those were called charms, and many ids still say `charm-…`.)

| File | What |
|---|---|
| `src/data/charms/CharmTypes.ts` | stats, conditions, card text (`describeCharm`), `mergeCharms` |
| `src/data/charms/CharmDefs.ts` | the table: 120 court (2 each), 18 fishing, 12 star signs |
| `src/data/charms/CharmSave.ts` | one collection per profile; levels, ascension, crest loadouts, fishing roll |
| `src/data/charms/Crests.ts` | every element's crest: sockets + mirrored line art in one string (format in its header) |
| `src/elements/kits/CharmsKit.ts` | makes the numbers real in a match |
| `src/ui/charms/*` | `RuneArt`, `CrestArt`, `CharmReveal`; `src/scenes/CrestScene.ts` is the screen (`openCrest(host, element, place)`) |

Run `node .check-charms.mjs` after touching any of them.

**Rules**
- A new element needs a line in `Crests.ts` (the check fails without one). A new mastery needs the mastered half of its line:
  extra sockets, extra strokes, a colour; `npm run build` fails if it is missing. Mastery only ever *adds*; sockets never move or change category.
- Two loadouts per element: `campaign` (Ten Isles; any owned charm) and `other` (every other mode; ascended only).
- Track: level 1→3 by winning Isles fights with it set (champion 1, prince/councilor 2, monarch 3; 3 then 5 points).
  First ascension: greater form in the campaign, base form elsewhere, back to level 1. Second: greater form everywhere.
- A charm only changes its own wearer, so it needs no relay online. Splash is the exception for *art*: `spr` in the state packet.
- **No near-duplicates.** Plain stats belong to one or two charms each; the rest carry a one-off power (`own(...)` rows in
  `CharmDefs`, text in `POWER_TEXT`, behaviour in `CharmsKit`). The check fails if two charms share a power or the same mix of stats.
- An ascended charm's greater form can be switched off and on from the crest screen (`toggleGreater`, `CharmState.plain`), for every mode at once.
- Cheat saves own all 150 fully ascended (forced in `CharmSave.load`, so old cheat saves get it too).
- Star signs are owned only by cheat saves until their unlock is designed.

**Damage.** `CharmsKit` hooks `Fighter.charmHit`, which every hit passes, so nothing else has to multiply by charm damage.
New kits must do three things for charms (and Isles status items) to work on them:
1. pass `{ dot: true }` (or `fireDot`) to `takeDamage` for damage-over-time ticks;
2. multiply a damage-over-time status's duration by `victim.statusDurMult` where it is put on;
3. wrap blast and dropped-area radii in `splashOf(owner, r)` once, and use the result for both the hit test and the art.
