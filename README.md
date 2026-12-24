# Penny Dreadful for Foundry VTT

[Penny Dreadful](https://baphelon.itch.io/penny-dreadful) by
[Daniel Fitzpatrick](https://baphelon.itch.io/) is a minimalist horror TTRPG
played using only pennies. This repo builds two Foundry VTT 14 packages from
the same code: a module that runs it as a mini-game inside a world of any
other system, and a standalone system. Both need Foundry 14.365 or later.

![A player's screen after a flip: five PCs and two NPCs on the scoreboard, four coins from Dice So Nice, and the result in chat](docs/player-pov.jpg)

## How it plays

Everyone starts with one penny. The Director (the GM) asks for a flip
against a DL from 1 to 5, you flip all your pennies, and if the heads meet
the DL you succeed. If not, you gain a penny. Fail while holding ten and your
character is done. NPCs cap at five pennies; the Director can raise that to
ten in the settings.

## What's in it

- A scoreboard with a row for each PC and NPC. The Director sets DLs, adjusts
  pennies and marks whose turn it is. Players flip from their row or from the
  request in chat, and the result is posted to chat.
- The odds of success on every DL button, plus a full odds table.
- A "new one-shot" button that clears out the last session's PCs and chat.
- A PC for each player when they join (in the module, only while the
  mini-game is running).
- The rules, the odds table and a short How To in a compendium.

## Install

The module is [listed on Foundry's site](https://foundryvtt.com/packages/penny-dreadful-module).
In Foundry, open **Add-on Modules**, click **Install Module**, search for
Penny Dreadful and install it. Then turn the module on in your world.

You can also install it from the manifest URL, at the bottom of the same
window:

    https://github.com/domfortunato/penny-dreadful-foundryvtt/releases/latest/download/module.json

The system isn't listed. To install it, open **Game Systems**, click
**Install System** and paste this manifest URL at the bottom of the window:

    https://github.com/domfortunato/penny-dreadful-foundryvtt/releases/latest/download/system.json

## Getting started

With the module, click the coins in the Token controls on the left to start
the mini-game, and the scoreboard opens for you and every player. Without an
active scene, press Alt+B and start it from the scoreboard's ⋮ menu. The
module only ever deletes its own actors and chat messages.

With the system, the scoreboard opens when you join. If you close it, Alt+B
or `/board` brings it back.

The question mark on the scoreboard opens the How To, which you can also
read here for the [module](docs/how-to-module.md) or the
[system](docs/how-to-system.md). The book opens the rules and the percent
sign the odds table. Options are in **Configure Settings** and keys are in
**Configure Controls**.

We recommend [Dice So Nice](https://foundryvtt.com/packages/dice-so-nice).
You don't need it, but with it the pennies tumble across everyone's screen,
and the Director can pin them there until they sweep them away.

If something breaks, or you want something added,
[open an issue](https://github.com/domfortunato/penny-dreadful-foundryvtt/issues).
The [changelog](CHANGELOG.md) says what changed in each release.

## Development

Plain ES modules with no bundler; the compendium is built from YAML in
`src/packs/`. Run `npm install`, then `npm run check` before pushing.
Releases are covered in [RELEASE.md](RELEASE.md).

## License

The game text (the rules journal, from `docs/player-facing-rules.md`) is
Penny Dreadful © 2026 Daniel Fitzpatrick, under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), adapted for
Foundry under the same license. Daniel isn't involved with this project and
doesn't endorse it.

Everything else, including the How To and the odds table, is MIT, © 2026
Dom Bosco. See [LICENSE.txt](LICENSE.txt).

## AI statement

An AI coding assistant was used to create this module and system, and will be
used to maintain them. They contain no AI-generated art, music or game
content, and never will.
