# Menu style: the posters

Every selection screen (title, element select, duel setup, encounter, results, ranked, online, Stronghold, Invasion, save
slots, pause, audio) is built from `src/ui/Poster.ts`: colour panels that all lean the same way, heavy italic lettering,
live fighters as the art. The Shop, Labs, Vault, trophy hall, Quest Board, Hub and Legends map keep their own rooms
(`menu-dioramas.md`) and only share the wipe.

- **One lean.** `LEAN` is the slope of every slanted edge. Lay neighbours out with `leanSpan(x0, x1, y0, y1)`: the x positions
  are measured at mid-screen, so two panels that share a number share an edge. Outer panels run about 60px off the screen, so
  no wedge of background shows. To place something on a tall panel at height y, add `(320 - y) * LEAN`.
- **Pieces.** `addPosterBackdrop`, `addPosterHeader` (title strip with BACK; `set()` renames it between phases),
  `addPosterPanel` (one big choice, fighters included), `addPosterButton`, `addFighterCard` (half a match-up with a name banner; `null` is a
  question mark), `addVsMark`, `playVersus`, `addDial`, `addSilhouette`, `posterText`. Lettering that must fit takes `max`.
- **Panels are three layers** (plate, portrait, lettering), so destroy or hide one through its handle, or by destroying `container`.
  Put extra things on it with `add()`, in the panel's own coordinates.
- **Rosters.** `src/ui/RosterTiles.ts` photographs fighters into textures: `fitTiles` picks the biggest tile that shows everyone on one page,
  `addRosterTile` / `addRosterPhoto` draw them, `bakeTiles` takes the pictures a few a frame.
- **Currencies.** `addCurrencyMenu` (`src/ui/CurrencyMenu.ts`) is the one purse, top right: a small pill with the currency this screen
  spends (`lead`) that drops down the full list. Don't add a chip per currency; a new currency is a row in its table.
- **Cost.** Phaser re-triangulates a Graphics every frame. Halftone dots are two-triangle diamonds for that reason; circles made
  a menu frame three to five times heavier.
- **The wipe** (`src/ui/SceneWipe.ts`) patches `scene.start`. It plays only between scenes in its `MENUS` table, and only within 120 ms of a
  real click or key, so scripts and automatic scene changes are instant. A new menu scene needs a row there.
- **Check it** with `.shot-menus.mjs` (usage at the top of the file). Headless Chrome has no Arial Black or emoji; the user's browser may.
