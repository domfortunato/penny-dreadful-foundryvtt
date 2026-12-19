# UI Strings Worksheet

This worksheet lists every piece of interface text in Penny Dreadful, the
module and the system alike (they share one strings file).

**How to fill it in**

- Type your wording after `Your text:` on the same line.
- Keep every `{placeholder}` exactly as shown. The code swaps in the real
  value, such as a character's name or a DL number.
- Some strings come in pairs, one for exactly 1 and one for any other number
  ("1 penny" against "3 pennies"). Write both.
- **Module only** and **System only** mark text that only one flavor shows.
  Everything else appears in both.
- Window titles and menu entries are in title case; tooltips, notices and
  hints are sentences.
- Periods: none on short text (labels, buttons, hover text, card headings,
  card status lines). Periods only on full messages: pop-up notices, dialog
  messages and setting hints. (Dom's rule, 2026-10-04.)

`npm run import:strings` copies the text into `lang/en.json`.

---

## 1. The Board Window

#### `PENNYDREADFUL.Board.Title`
Where: the board window's title bar. Everyone.
Does: names the window. It is the game's name.
Your text: Penny Dreadful

#### `PENNYDREADFUL.Board.Pcs`
Where: the divider above the player characters' rows. Everyone.
Does: labels the PC section.
Your text: PCs

#### `PENNYDREADFUL.Board.Npcs`
Where: the divider above the NPCs' rows. Everyone.
Does: labels the NPC section.
Your text: NPCs

#### `PENNYDREADFUL.Board.Empty`
Where: inside the board when no one has a row yet. Everyone.
Does: explains why the board is blank.
Your text: No one is on the board yet.

#### `PENNYDREADFUL.Board.Zoom`
Where: hover text and screen-reader label of the size dropdown (100% to 200%). Everyone.
Does: names the control that makes the board bigger or smaller.
Your text: Board size

## 2. The Board's Toolbar (hover text on the icons)

#### `PENNYDREADFUL.Board.Rules`
Where: the book icon. Everyone.
Does: opens the rules journal.
Your text: Read the rules

#### `PENNYDREADFUL.Board.Odds`
Where: the % icon. Everyone.
Does: opens the table of odds for every hand against every DL.
Your text: Odds of success

#### `PENNYDREADFUL.Board.HowTo`
Where: the ? icon. Everyone.
Does: opens the How To window.
Your text: How to play at this table

#### `PENNYDREADFUL.Board.HoldCoins`
Where: the thumbtack, while it is OFF. Director only, and only with Dice So Nice active.
Does: turning it on keeps each flip's 3D coins on every screen until the Director clears them.
Your text: Hold each flip's coins on every screen until you clear them

#### `PENNYDREADFUL.Board.HoldCoinsOn`
Where: the thumbtack, while it is ON.
Does: says coins are being held on every screen, and that clicking again stops it.
Your text: Coins are being held on every screen; press again to stop

#### `PENNYDREADFUL.Board.ClearCoins`
Where: the broom, shown while coins are held. Director only, Dice So Nice only.
Does: sweeps the held coins off every screen.
Your text: Clear the coins from every screen

#### `PENNYDREADFUL.Board.Next`
Where: the skip-forward icon. Director only.
Does: moves the spotlight (the gold star) to the next row.
Your text: Spotlight the next row

#### `PENNYDREADFUL.Board.AddCharacter`
Where: the person-plus icon. Director only.
Does: opens a dialog to put a PC on the board, either one already in the Actors tab or a new one by name.
Your text: Add a PC to the board

#### `PENNYDREADFUL.Board.AddNpc`
Where: the stranger (trench coat) icon. Director only.
Does: the same, for an NPC.
Your text: Add an NPC to the board

#### `PENNYDREADFUL.Board.NewOneShot` (System only)
Where: the clapperboard. Director only.
Does: resets the world for a new one-shot: deletes every PC, clears the WHOLE chat log, takes NPCs off the board (keeping them), and makes fresh PCs for connected players. It asks first.
Your text: Start a new one-shot (deletes every PC and clears the chat log)

#### `PENNYDREADFUL.Board.NewOneShotModule` (Module only)
Where: the clapperboard. Director only.
Does: the same, but in the module it deletes only the mini-game's own chat messages, never the host campaign's.
Your text: Start a new one-shot (deletes every PC and the mini-game's own chat messages)

## 3. The Board's Header Menu (⋮) (Module only, Director only)

#### `PENNYDREADFUL.Board.MiniGameStart`
Where: a menu entry, shown while the mini-game is off.
Does: starts the mini-game, which opens the board on every player's screen.
Your text: Start the Penny Dreadful Mini-Game

#### `PENNYDREADFUL.Board.MiniGameEnd`
Where: a menu entry, shown while the mini-game runs.
Does: ends it, closing the board on every screen. It asks first.
Your text: End the Penny Dreadful Mini-Game

## 4. A Row on the Board

#### `PENNYDREADFUL.Board.Edit`
Where: hover text on a character's name. Only the Director, and a player on their own PC, see it.
Does: clicking the name opens the character to rename it (and, for the Director, choose its player).
Your text: Edit

#### `PENNYDREADFUL.Board.PlayerOnline`
Where: hover text on the small player-name line under a PC's name.
Does: says the player `{name}` is connected right now.
Must keep: `{name}` (the player's account name)
Your text: {name} (Online)

#### `PENNYDREADFUL.Board.PlayerOffline`
Where: the same line, when that player is not connected.
Does: says `{name}` is offline.
Must keep: `{name}`
Your text: {name} (Offline)

#### `PENNYDREADFUL.Board.Penny`
Where: hover text on each penny slot in a row.
Does: numbers the slot (the 1st penny, the 2nd…).
Must keep: `{n}` (the slot's number)
Your text: Penny {n}

#### `PENNYDREADFUL.Board.Dead`
Where: hover text on the skull of a dead character's row.
Does: says the character is dead.
Your text: Dead

#### `PENNYDREADFUL.Board.Challenge`
Where: hover text on a DL number button (1 to 5) on a row. Director only.
Does: clicking asks that row to flip against this DL; it also shows the chance of success.
Must keep: `{ds}` (1 to 5) and `{chance}` (a percentage, like 62.3%)
Your text: Ask for a flip at DL {ds} ({chance} chance of success)

#### `PENNYDREADFUL.Board.ChallengeDead`
Where: hover text on every DL button of a dead row, all greyed out. Director only.
Does: says why none can be clicked: the dead don't flip.
Your text: Dead: no flip can be asked

#### `PENNYDREADFUL.Board.ChallengeImpossible`
Where: hover text on a greyed-out DL button. Director only.
Does: explains the DL can't be asked, because it is higher than the pennies the row holds.
Must keep: `{ds}`
Your text: DL {ds} is out of reach with the pennies this row holds

#### `PENNYDREADFUL.Board.ClearChallenge`
Where: hover text on the DL button that is currently asked. Director only.
Does: clicking it again withdraws the ask.
Must keep: `{ds}`
Your text: Withdraw the DL {ds} challenge

#### `PENNYDREADFUL.Board.Flip`
Where: the Flip button, on the row and on the chat card. The row's player and the Director.
Does: flips all the row's pennies against the asked DL.
Must keep: `{ds}`
Your text: Flip vs DL {ds}

#### `PENNYDREADFUL.Board.Flipping`
Where: replaces the Flip button while the coins are in the air.
Does: says a flip is in progress.
Your text: Flipping

#### `PENNYDREADFUL.Board.Pending`
Where: a short label on a row with an ask waiting, seen by those who can't flip it.
Does: shows which DL was asked.
Must keep: `{ds}`
Your text: DL {ds}

#### `PENNYDREADFUL.Board.PendingHint`
Where: hover text on that label.
Does: says the row is waiting to flip, with its chance of success.
Must keep: `{chance}`
Your text: Waiting for the flip ({chance} chance of success)

#### `PENNYDREADFUL.Board.RemovePenny`
Where: hover text on the − button. Director only.
Does: takes one penny away. On a dead row it brings the character back to life first.
Your text: Remove a penny (revives a dead character)

#### `PENNYDREADFUL.Board.AddPenny`
Where: hover text on the + button. Director only.
Does: adds one penny.
Your text: Add a penny

#### `PENNYDREADFUL.Board.RemoveCharacter`
Where: hover text on the slashed-person button on a PC's row. Director only.
Does: takes the PC off the board. Nothing is deleted; it stays in the Actors tab.
Your text: Take this PC off the board (nothing is deleted)

#### `PENNYDREADFUL.Board.RemoveNpc`
Where: the same button on an NPC's row.
Does: the same, for an NPC.
Your text: Take this NPC off the board (nothing is deleted)

#### `PENNYDREADFUL.Board.Spotlight`
Where: hover text on a row's hollow star. Director only.
Does: puts this row in the spotlight (marks whose turn it is).
Your text: Spotlight this row

#### `PENNYDREADFUL.Board.SpotlightNow`
Where: hover text on the gold star of the row in the spotlight.
Does: says this row is in the spotlight now.
Your text: In the spotlight

## 5. The Chat Card That Asks for a Flip

#### `PENNYDREADFUL.Chat.RequestTitle`
Where: the card's heading, posted when the Director clicks a DL.
Does: says the Director asks `{name}` to flip against DL `{ds}`.
Must keep: `{name}` (the character) and `{ds}`
Your text: The Director asks {name} to flip against DL {ds}

#### `PENNYDREADFUL.Chat.RequestWaiting`
Where: on the card, for everyone except the player who flips (and the Director).
Does: says the ask is waiting for `{name}` to flip.
Must keep: `{name}` (the PLAYER's account name)
Your text: Waiting for {name} to flip

#### `PENNYDREADFUL.Chat.RequestWaitingDirector`
Where: the same, on an NPC's ask (only the Director flips NPCs).
Does: says it is waiting for the Director to flip.
Your text: Waiting for the Director to flip

#### `PENNYDREADFUL.Chat.RequestFlipped`
Where: on the card once the flip is done.
Does: says `{name}` has flipped.
Must keep: `{name}` (the character)
Your text: {name} flipped

#### `PENNYDREADFUL.Chat.RequestWithdrawn`
Where: on the card when the Director clicked the DL again to cancel.
Does: says the Director withdrew the ask.
Your text: Withdrawn by the Director

#### `PENNYDREADFUL.Chat.RequestEnded`
Where: on the card when the row died, left the board or was deleted before flipping.
Does: says the ask no longer stands.
Your text: No longer pending

## 6. The Chat Card With the Flip's Result

#### `PENNYDREADFUL.Chat.FlavorOne` and `PENNYDREADFUL.Chat.Flavor`
Where: the result card's heading.
Does: says `{name}` flips `{n}` penny/pennies against DL `{ds}`. Write the 1-penny version, then the version for any other number.
Must keep: `{name}`, `{n}`, `{ds}`
Your text (1 penny): {name} flips {n} penny against DL {ds}
Your text (other numbers): {name} flips {n} pennies against DL {ds}

#### `PENNYDREADFUL.Chat.HeadsOne` and `PENNYDREADFUL.Chat.Heads`
Where: the line under the coins.
Does: counts the heads against the DL.
Must keep: `{heads}` and `{ds}`
Your text (1 head): {heads} head against DL {ds}
Your text (other numbers): {heads} heads against DL {ds}

#### `PENNYDREADFUL.Chat.HeadsLabel`
Where: hover text on a coin that landed heads.
Your text: Heads

#### `PENNYDREADFUL.Chat.TailsLabel`
Where: hover text on a coin that landed tails.
Your text: Tails

#### `PENNYDREADFUL.Chat.Success`
Where: the green badge on a successful flip.
Your text: Success

#### `PENNYDREADFUL.Chat.Failure`
Where: the badge on a failed flip.
Your text: Failure!

#### `PENNYDREADFUL.Chat.FailDetail`
Where: the line under a failure.
Does: says doom comes closer and how many pennies `{name}` holds now.
Must keep: `{name}` and `{pennies}`
Your text: Doom comes closer: {name} now holds {pennies} pennies.

#### `PENNYDREADFUL.Chat.DeathDetail`
Where: the line under a failure with a full hand.
Does: says this is the end for `{name}`, who held `{pennies}` pennies.
Must keep: `{pennies}` and `{name}`
Your text: With {pennies} pennies, this is the end for {name}.

## 7. Dialogs

### Adding a PC or NPC (the person-plus and stranger buttons)

#### `PENNYDREADFUL.Dialog.AddCharacterTitle`
Where: the window title when adding a PC.
Your text: Add a PC to the board

#### `PENNYDREADFUL.Dialog.AddNpcTitle`
Where: the window title when adding an NPC.
Your text: Add an NPC to the board

#### `PENNYDREADFUL.Dialog.AddCharacterPick`
Where: the label of the dropdown of PCs that are off the board.
Your text: Existing PC

#### `PENNYDREADFUL.Dialog.AddNpcPick`
Where: the same, for NPCs.
Your text: Existing NPC

#### `PENNYDREADFUL.Dialog.AddCharacterNone`
Where: shown instead of the dropdown when no PC is off the board.
Does: says so, and that typing a name creates a new one.
Your text: No PCs are waiting off the board. Type a name to create one.

#### `PENNYDREADFUL.Dialog.AddNpcNone`
Where: the same, for NPCs.
Your text: No NPC actors are waiting off the board. Type a name to create one.

#### `PENNYDREADFUL.Dialog.AddCharacterNew`
Where: the label in front of the name box, for making a new PC.
Does: offers to create a new PC with the name typed.
Your text: Or create a new PC named

#### `PENNYDREADFUL.Dialog.AddNpcNew`
Where: the same, for a new NPC.
Your text: Or create a new NPC named

#### `PENNYDREADFUL.Dialog.AddPlaceholder`
Where: the grey hint inside the empty name box.
Your text: Name

#### `PENNYDREADFUL.Dialog.AddCandidate`
Where: how an off-board PC is listed in the dropdown when it has a player.
Does: shows the character's name with its player's name.
Must keep: `{name}` (the character) and `{player}`
Your text: {name} ({player})

#### `PENNYDREADFUL.Dialog.Add`
Where: the dialog's confirm button.
Your text: Add

#### `PENNYDREADFUL.Dialog.Cancel`
Where: the Cancel button of this and every other dialog.
Your text: Cancel

### Taking a Row Off the Board (the slashed-person button)

#### `PENNYDREADFUL.Dialog.RemovePcTitle`
Where: the confirm's title, for a PC. It should read as a question.
Your text: Remove PC from board?

#### `PENNYDREADFUL.Dialog.RemoveNpcTitle`
Where: the same, for an NPC.
Your text: Remove NPC from board?

#### `PENNYDREADFUL.Dialog.RemoveBody`
Where: the confirm's message.
Does: says (in the future tense) `{name}` will leave the board; nothing is deleted; it stays in the Actors tab and can be added back.
Must keep: `{name}`
Your text: {name} will leave the board. Nothing is deleted: the actor stays in the Actors tab and can be added back later.

#### `PENNYDREADFUL.Dialog.Remove`
Where: the confirm button.
Your text: Remove

### Starting a New One-Shot (the clapperboard)

The message is built from the sentences below that apply, in this order.

#### `PENNYDREADFUL.Dialog.OneShotTitle`
Where: the confirm's title. A question.
Your text: Start a new one-shot?

#### `PENNYDREADFUL.Dialog.OneShotPcsOne` and `PENNYDREADFUL.Dialog.OneShotPcs`
Does: says how many PCs will be deleted.
Must keep: `{characters}` (the count)
Your text (1 PC): {characters} PC is deleted.
Your text (other numbers): {characters} PCs are deleted.

#### `PENNYDREADFUL.Dialog.OneShotChatOne` and `PENNYDREADFUL.Dialog.OneShotChat` (System only)
Does: says the whole chat log will be cleared, and how many messages.
Must keep: `{messages}`
Your text (1 message): The chat log is cleared ({messages} message).
Your text (other numbers): The chat log is cleared ({messages} messages).

#### `PENNYDREADFUL.Dialog.OneShotChatModuleOne` and `PENNYDREADFUL.Dialog.OneShotChatModule` (Module only)
Does: says only the mini-game's own chat messages will be cleared, and how many.
Must keep: `{messages}`
Your text (1 message): The mini-game's own chat is cleared ({messages} message).
Your text (other numbers): The mini-game's own chat is cleared ({messages} messages).

#### `PENNYDREADFUL.Dialog.OneShotNpcs`
Does: says NPCs will leave the board but are kept.
Your text: NPCs leave the board but are kept.

#### `PENNYDREADFUL.Dialog.OneShotRecreate`
Does: says each connected player will get a fresh PC. (Shown only when automatic PCs are on.)
Your text: A fresh character is created for each connected player.

#### `PENNYDREADFUL.Dialog.OneShotHostUntouched` (Module only)
Does: reassures that the host campaign's actors and chat are left alone.
Your text: The host campaign's actors and chat are untouched.

### Ending the Mini Game (Module only)

#### `PENNYDREADFUL.Dialog.EndMiniGameTitle`
Where: the confirm's title. A question.
Your text: End the mini-game for everyone?

#### `PENNYDREADFUL.Dialog.EndMiniGameBody`
Does: says every player's board will close; nothing is deleted; starting again brings the board back as it was.
Your text: Every player's Penny Dreadful board will close. Nothing is deleted: the rows, pennies and chat cards stay, and starting the mini-game again brings the board back as it was.

#### `PENNYDREADFUL.Dialog.EndMiniGame`
Where: the confirm button.
Your text: End

## 8. Notices (pop-ups at the top of the screen)

#### `PENNYDREADFUL.Notify.CharacterCreated`
Who: the Director, when a PC was made automatically for a player.
Must keep: `{player}`
Your text: Created a character for {player}.

#### `PENNYDREADFUL.Notify.Dead`
Who: whoever tries to ask for, or make, a flip for a dead character.
Must keep: `{name}`
Your text: {name} is dead.

#### `PENNYDREADFUL.Notify.DsOverPennies`
Who: the Director, on asking a DL higher than the row's pennies.
Must keep: `{name}` and `{ds}`
Your text: {name} cannot meet DL {ds} with the pennies they hold.

#### `PENNYDREADFUL.Notify.NoChallenge`
Who: someone who tries to flip when no flip was asked.
Must keep: `{name}`
Your text: The Director has not asked {name} for a flip.

#### `PENNYDREADFUL.Notify.NotOwner`
Who: someone who tries to flip a row that isn't theirs.
Does: says only that character's player or the Director can flip.
Must keep: `{name}`
Your text: Only the player of {name} or the Director can flip.

#### `PENNYDREADFUL.Notify.AlreadyResolved`
Who: someone whose flip arrived after the ask was already answered (two people clicked at once).
Must keep: `{name}`
Your text: The flip for {name} was already resolved.

#### `PENNYDREADFUL.Notify.FlipNotRecorded`
Who: a player, when the flip reached chat but the board could not record it (a rare connection hiccup).
Does: tells them to ask the Director to check the pennies.
Must keep: `{name}`
Your text: The flip for {name} is in chat but was not recorded on the board. Ask the Director to check the pennies.

#### `PENNYDREADFUL.Notify.FlipNotRecordedDirector`
Who: the Director, in the same case.
Does: tells the Director to check the pennies.
Must keep: `{name}`
Your text: The flip for {name} is in chat but was not recorded on the board. Check the pennies.

#### `PENNYDREADFUL.Notify.JournalMissing`
Who: anyone, if the rules or odds journal is missing from the compendium.
Must keep: `{name}` (the journal's name)
Your text: "{name}" could not be found in the compendium.

#### `PENNYDREADFUL.Notify.MiniGameStillRunning` (Module only)
Who: the Director, after cancelling End.
Does: confirms the game is still running.
Your text: The Penny Dreadful mini-game is still running.

#### `PENNYDREADFUL.Notify.ModuleInSystemWorld` (Module only)
Who: the GM, if the module is enabled in a world that already runs the Penny Dreadful system. Shown again to anyone who tries to create one of the module's two actor types there; the module refuses.
Does: says the module stays off there because the system already plays the game, and to disable it in Manage Modules.
Your text: Penny Dreadful Mini-Game stays off in this world: the Penny Dreadful system already plays the game here. Disable the module in Manage Modules.

## 9. Settings (Configure Settings → Penny Dreadful)

#### `PENNYDREADFUL.Settings.AutoCreate.label`
Does: names the switch for making PCs for players automatically.
Your text: Create a character for each player

#### `PENNYDREADFUL.Settings.AutoCreate.hint` (System only)
Does: explains: when a player connects without a character, one named after them is made and put on the board.
Your text: When a player connects without a character, create one named after them and put it on the scoreboard.

#### `PENNYDREADFUL.Settings.AutoCreate.hintModule` (Module only)
Does: explains: while the mini-game runs, each player without a PC gets one named after them, on the board.
Your text: While the Penny Dreadful mini-game is running, give each player without a PC one named after them, on the board.

#### `PENNYDREADFUL.Settings.MiniGame.label` (Module only)
Does: names the switch that starts and ends the mini-game.
Your text: Penny Dreadful Mini-Game Running

#### `PENNYDREADFUL.Settings.MiniGame.hint` (Module only)
Does: explains: on opens the board on every screen, off closes it everywhere; it's the same switch as Start/End in the board's ⋮ menu; the coins can start the game but never end it.
Your text: On opens the Penny Dreadful board on every screen; off closes it everywhere. The same switch as the Start/End entry in the board's header menu (⋮); the coin in the Token controls can start the game but never ends it.

#### `PENNYDREADFUL.Settings.NpcMaxPennies.label`
Does: names the setting for the most pennies an NPC can hold.
Your text: NPC Penny Limit

#### `PENNYDREADFUL.Settings.NpcMaxPennies.hint`
Does: explains: 5 to 10, applies to every NPC, and a failure while holding that many is the end of the NPC.
Your text: The most pennies an NPC can hold, from 5 to 10. It applies to every NPC, and a failure while holding this many is the end of that NPC.

#### `PENNYDREADFUL.Settings.ShowHowTo.label`
Does: names the per-person switch to show the How To at every startup.
Your text: Show the How To at Every Startup

#### `PENNYDREADFUL.Settings.ShowHowTo.hint`
Does: explains: the How To opens by itself the first time you join; tick this (or "Show this next time" in its window) to see it every time; the board's ? button opens it any time.
Your text: The Penny Dreadful How To opens by itself the first time you join. Tick this (or "Show this next time" in its window) to see it every time; the board's ? button opens it whenever you like.

#### `PENNYDREADFUL.Keybind.Scoreboard`
Where: Configure Controls, the name of the Alt+B shortcut.
Does: opens the board.
Your text: Open the scoreboard

## 10. The Character Sheet (click a name on the board)

#### `PENNYDREADFUL.Sheet.Name`
Where: the label of the name field.
Your text: Name

#### `PENNYDREADFUL.Sheet.Player`
Where: the label of the player dropdown.
Your text: Player

#### `PENNYDREADFUL.Sheet.PlayerNone`
Where: the dropdown's choice for no player. Director only.
Your text: No player

#### `PENNYDREADFUL.Sheet.NoPlayer`
Where: shown to players instead of the dropdown when the character has no player.
Your text: No player owns this character

#### `PENNYDREADFUL.Sheet.Pennies`
Where: the label of the pennies field.
Your text: Pennies

#### `PENNYDREADFUL.Sheet.Dead`
Where: the label of the dead checkbox.
Your text: Dead

#### `PENNYDREADFUL.Sheet.OnBoard`
Where: the label of the on-the-board checkbox. Director only.
Your text: On the scoreboard

#### `PENNYDREADFUL.Sheet.Label`
Where: Foundry's sheet chooser (a character's ⋮ → Sheet), the name of our sheet.
Your text: Penny Dreadful

## 11. The How To Window

#### `PENNYDREADFUL.HowTo.Title`
Where: the window's title bar. (The compendium journal with the same pages is named "Scoreboard Instructions", which is not a UI string.)
Your text: How to Play Penny Dreadful

#### `PENNYDREADFUL.HowTo.ShowNextTime`
Where: the checkbox at the bottom.
Your text: Show this next time

#### `PENNYDREADFUL.HowTo.Close`
Where: the button at the bottom.
Your text: Close

## 12. Names Foundry Shows Elsewhere

#### `PENNYDREADFUL.Controls.MiniGame` (Module only)
Where: hover text on the coins in the Token controls, while the game is off. Director only.
Does: says clicking starts the mini-game, opening the board on every screen.
Your text: Start the Penny Dreadful mini-game (opens the board on every screen)

#### `PENNYDREADFUL.Controls.ScoreboardModule` (Module only)
Where: the same coins, while the game runs, and for players.
Does: says clicking opens the Penny Dreadful board.
Your text: Open the Penny Dreadful scoreboard

#### `PENNYDREADFUL.Controls.Scoreboard` (System only)
Where: the same coins in a Penny Dreadful world.
Your text: Scoreboard

#### `TYPES.Actor.penny-dreadful-module.character` (Module only)
Where: Foundry's Create Actor dialog, the type list, beside the host system's own types.
Does: names our PC type and says it is Penny Dreadful's.
Your text: Character (Penny Dreadful)

#### `TYPES.Actor.penny-dreadful-module.npc` (Module only)
Where: the same, for our NPC type.
Your text: NPC (Penny Dreadful)

#### `PENNYDREADFUL.Directory.PcTag`
Where: the Actors tab, after each Penny Dreadful PC's name. Your convention from 2026-09-27.
Your text: (PC-PD)

#### `PENNYDREADFUL.Directory.NpcTag`
Where: the same, after each NPC's name. Your convention.
Your text: (NPC-PD)

#### `PENNYDREADFUL.ActorFolder`
Where: the Actors tab, the name of the folder new PCs and NPCs go into.
Your text: Penny Dreadful

#### `PENNYDREADFUL.Pack.rules`
Where: the Compendium tab, the name of the compendium holding the rules, odds and How To.
Your text: Rules

#### `PENNYDREADFUL.Director` (System only)
Where: the GM role's name in the player list, and the renamed GM account. The rules call the GM "The Director".
Your text: The Director

#### `PENNYDREADFUL.AssistantDirector` (System only)
Where: the Assistant GM role's name.
Your text: Assistant Director

