# Penny Dreadful mini-game for Foundry VTT

A Foundry VTT module for **[Penny Dreadful](https://baphelon.itch.io/penny-dreadful)**, a horror-movie game by
[Daniel Fitzpatrick](https://baphelon.itch.io/) with exactly one mechanic:
flip your pennies. The Penny Dreadful mini-game provides a fully automated
scoreboard to run Penny Dreadful inside an existing Foundry world, with any
system.

The Game Master is **The Director**. Every player starts with one penny. When the
Director asks for a check or a save they name a Difficulty Level (1 to 5); the
player flips all of their pennies at once by pressing a single button. Each
head counts 1, and meeting the DL is a success. A failure adds a penny. A
failure with ten pennies is the end of the rope for that character. NPCs play by the same rule with a smaller hand: five pennies at
most by default, and a failure with a full hand is the end of them. The
Director can set the NPC hand anywhere from five to ten in the game settings
(NPC Penny Limit); it applies to every NPC.

There are no character sheets. Instead, there is a scoreboard for tracking
every PC's and NPC's pennies and flips:

![The Director's view: the board with a PC in the spotlight asked to flip against DL 3 and an NPC below, and in the chat an ask, a successful flip and a pending Flip button](docs/director-pov.png)

## What the module does

- **The scoreboard**: a compact, semi-transparent window that opens for everyone
  while the mini-game runs.
  One row per character, ten penny slots, an eleventh column for the dead; the
  rows sit under their own PCs and NPCs headers. Players can drag it, pop it
  out into its own browser window, or close it with its X; the coin in the
  Token controls, or Alt+B, brings it back. A size dropdown (100% to 200%,
  starting at 110%) resizes it for whoever picks. A book icon opens the
  rules. In the sidebar's Actors tab every Penny Dreadful actor is labelled
  (PC-PD) or (NPC-PD), so the two are told apart at a glance, and new PCs and
  NPCs are filed in a *Penny Dreadful* folder. Your system's own actors are
  never tagged.
- **Who flips**: only the Director and the PC's own player can flip a PC's
  pennies; only the Director flips for NPCs.
- **The Director's controls**: DL buttons 1 to 5 on each row issue a challenge
  (a DL higher than the pennies the row holds cannot be met, so its button is
  greyed out); minus and plus adjust pennies by hand; a star marks whose
  turn it is and a Next arrow advances it; PCs and NPCs can be taken off the board (a
  confirm asks first, and nothing is deleted — the actor stays in the Actors
  tab) and added back or created by name from the toolbar.
- **New one-shot**: a clapperboard on the board resets the mini-game for the
  next session — one confirm, then every Penny Dreadful PC is deleted, the
  mini-game's own chat messages are cleared, NPCs leave the board but are
  kept, and, while the game runs and automatic PCs are on, a fresh PC is
  created for each connected player. Your campaign's own actors and chat are
  untouched.
- **The flip**: the Director's request lands in chat as a card with a Flip
  button; the player flips from the card or from the board, and Foundry rolls
  the pennies as coins. The result lands in chat as a card of copper cents,
  and the board updates itself. No other module is needed.
- **If Dice So Nice happens to be active** (it is never required): the coins
  fly as that module's coins, the board waits for them to land, and the
  Director gets a thumbtack that holds each flip's coins on every screen
  until a broom button clears them.
- **The odds**: every DL button shows the chance of success for that row's
  pennies, and a percent button opens a table for every hand of 1 to 10
  pennies against every DL from 1 to 5.
- **New PCs are created automatically**: when the mini-game starts, each
  connected player without a Penny Dreadful PC gets one, and so does anyone
  who connects while it runs (a world setting turns this off). Nothing is
  created while the game is off.
- **The rules**: shipped as a journal in the *Penny Dreadful* compendium folder,
  beside the odds table and the How To.

## Installing

Foundry VTT 14.365 or newer. In Setup, Add-on Modules, Install Module, paste:

```
https://github.com/domfortunato/penny-dreadful-foundryvtt/releases/latest/download/module.json
```

Enable it in the world, and the GM starts the mini-game with the coin
button in the Token controls (or, with no scene active, from the board's
header menu ⋮ — Alt+B opens the board — or Configure Settings): the
scoreboard opens on every screen. The coin only ever starts the game or
brings a closed board back; ending is the board's ⋮ menu, which asks first
and closes the board everywhere. As a guest in your campaign the module
behaves itself: the board opens, and PCs are created for players, only while
the mini-game runs; its "new one-shot" reset deletes only the mini-game's
own actors and chat messages; and your world's labels and players' own
characters are never touched.
Its PCs and NPCs appear in the Actors tab as their own clearly labelled
types beside your system's, in their own *Penny Dreadful* folder. The board
itself works the same in the system and the module.

## The system

The same game also ships as a **system**. In Setup, Game Systems, Install
System, paste:

```
https://github.com/domfortunato/penny-dreadful-foundryvtt/releases/latest/download/system.json
```

The board is the same; what differs is that the system owns its world. There
is no mini-game to start or end: the board opens for everyone as they join.
Foundry's Game Master role is called the Director, every player gets a PC
the first time they connect, and the new one-shot clears the whole chat log.
Typing `/board` or `/scoreboard` in chat also brings the board back (the
module leaves chat commands to your world).

Both the system and the module open a short **How To** by themselves the
first time each person joins (tick "Show this next time" to see it at every
startup), and the board's ? button brings it back.

## Developing

Plain ES modules, no bundler. The compendium is built from YAML:

```
npm install
npm run import:rules     # the rules, the odds table and the How To (docs/*.md) -> src/packs/rules/*.yml
npm run build:packs      # src/packs/ -> packs/   (stop Foundry first)
npm run check            # syntax, manifest, i18n and lint gates
```

Releases are cut with `npm run release X.Y.Z` on `master`; see
[RELEASE.md](RELEASE.md).

## Credits and licences

This distribution is not under a single licence; see [LICENSE.txt](LICENSE.txt).

- **Game text** (`docs/player-facing-rules.md` and the Penny Dreadful Rules
  journal built from it): Penny Dreadful (c) 2026 by Daniel Fitzpatrick is licensed under
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The text
  shipped here is an adaptation for Foundry VTT under the same licence.
  Daniel Fitzpatrick wrote the game; he is not involved in this Foundry module
  and does not endorse it.
- **Code** (`module/`, `templates/`, `css/`, `lang/`, `tools/`, `system.json`,
  `module.json`) and the documentation about it, the How To and the odds
  table included: MIT, (c) 2026 Dom Bosco.
- Icons are [Font Awesome](https://fontawesome.com/) as bundled with Foundry VTT.
- The code was written with the help of Claude Code. No game text was generated
  by AI.
