# Immortality's High Lab and the Nexus

Immortality (id `immortality`) has no shop upgrades and no mastery. It has the High Lab: a first-person 3D room where a player builds
champions of their own, and the Nexus, a computer in the Hub where they are shared. All of it is in `src/highlab/`, plus `src/hub/Nexus.ts`.

## The user's decisions (2026-12-31)
- Lab champions stand **beside** the four usual hosts on the Creation screen; up to 4 of 24 saved are taken to fights. Not in Ranked (`labAllowed`).
- Balance is a **power price** (`build(c).price`, 40 to 400): everything on a champion adds to it.
- Blocky in the room, round orb bodies in fights, the same colours and gear.
- Opening it costs 5 divine nuclei once; things are found where they were left.
- The weapon decides Click. E, R, F and Q are trained: one technique, two mods. Only Q takes a `Finishers` technique, and pays with ultimate charge. An untrained Q is Martyrdom.
- Mine and forest: press and wait. Potions are the lab's own and endless, but only a few enhancing pours stick.
- Posts are carried by players from Hub to Hub. There is no server.
- Harder bots bring lab champions. Immortality itself stays cheat-only for now.
- Owed by the user later: what the cabinets hold (immortal keys are saved up already), more books.

## Files
| File | Holds |
| --- | --- |
| `Parts.ts` | sizes, traits, ores, woods, weapons, armor, potions, dyes, looks |
| `Skill.ts`, `Techniques.ts` | a skill as numbers and a `form`; 56 techniques, 61 mods, `modFits` |
| `Champion.ts` | the record, `cleanChampion` (saves, relays and posts all go through it), `build` (stats, skills, price) |
| `Makers.ts` | the regulars' ten champions, `botChampion` |
| `LabFight.ts`, `LabMinions.ts`, `LabFightArt.ts`, `LabLook.ts` | fighting with them; one engine plays every `form` |
| `LabBot.ts` | which ability a bot should use now |
| `LabSave.ts` | the save, tasks and keys |
| `HighLabScene.ts` | what the hands can do; launched **over** another scene with `{ over, closed }` |
| `LabRoom.ts`, `LabModels.ts` | the room and its models. The only files that import `three`, reached by a dynamic import so nobody else downloads it |
| `LabUi.ts` | `Plate`, and the words a champion is written out with |
| `../ui/HighLabSection.ts` | the customize screen's part |
| `../hub/Nexus.ts`, `NexusArt.ts`, `../scenes/hub/NexusPanel.ts` | posts and how they travel, the computer, its screen |

## Adding to it
- **A technique**: a row in `TECHS`. If its `form` exists nothing else is needed; a new form needs a case in `LabFight` and a word in `LabBot`.
- **A mod**: a row in `MODS` that changes numbers on a `Skill`; say which techniques it `fits`.
- **An ore, wood, potion or dye**: a row in `Parts.ts`. Never rename an id: saved and posted champions hold them, and `cleanChampion` drops what it does not know.
- **A weapon**: a row in `WEAPONS`, a model in `weaponModel`, a drawing in `paintGear`.
- **A task**: a row in `LAB_TASKS` and a `note()`.

## Online
The caster's machine decides everything: `imx-lb` (a champion comes down), `imx-st` (afflictions), `imx-mn` (summons), `imx-mh` (a hit on a summon).
The Nexus speaks `nx-has` / `nx-want` / `nx-post` over the Hub's direct line. A post's id is made from what is in it, and a post is kept only if
this machine asked for that id and the contents still give it. Taking a post down removes it here; whoever has it keeps it.

## Checks
`node .check-highlab.mjs [prices]`, and `node .verify-highlab.mjs <tech1|tech2|guns|mods1|mods2|create|bot|bots|net|modes|room|build|menu|nexus|look|shots|all>`
(`URL=` for another server; four at a time). `OUT=<dir>` is where pictures go, `PICS='["front"]'` picks some of `shots`.
