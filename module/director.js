import { IS_MODULE, NS, TYPE_NPC, TYPE_PC, canSetWorld, pluralKey, t, warn } from "./constants.js";
import { boardWindowOptions, miniGameActive } from "./scoreboard.js";
import { ensureCharacterFor } from "./players.js";
import { setSpotlight } from "./spotlight.js";

const DEFAULT_GM_NAMES = ["gamemaster", "game master"];
const CLEARED = { ds: null, issuedBy: "", issuedAt: null };

/**
 * Reset the world for the next one-shot, behind one confirm: the spotlight
 * goes out, on-board NPCs are benched (an NPC is the Director's prep and is
 * kept), every character is deleted, the chat log is cleared, and a fresh
 * character is made for each connected player (the auto-create setting still
 * rules; `force` skips only the designated-GM check, because the Director
 * who clicked need not be `game.users.activeGM`). The order matters:
 * everything is re-read AFTER the confirm (a row deleted while the dialog
 * sat open would make the batch throw on its stale id — core looks each id
 * up with `strict: true`); the spotlight is cleared FIRST, because the
 * keeper's hooks fire on the bench (`onBoard` false) and on the delete — a
 * spotlight left on an NPC would hop onto a PC the next step deletes, and a
 * second GM's keeper could write that hop after this client's own clear;
 * with the spotlight already dark neither hook matches. (An Assistant
 * Director cannot write the setting; the keeper then walks the spotlight to
 * "" through the delete step instead, benched NPCs first so it never lands
 * on one.) The chat is cleared last, so a failure earlier leaves the log
 * intact: the system via the flush dialog's own yes-callback
 * (`deleteDocuments([], {deleteAll: true})` — `game.messages.flush()`
 * would ask again in a second dialog of its own), the module by deleting
 * only the messages that carry its flags, because a guest never wipes a
 * host campaign's chat.
 */
export const startNewOneShot = async () => {
  if (!game.user.isGM) return;
  const fmt = new Intl.NumberFormat(game.i18n.lang);
  // The module is a guest: it deletes only the messages its own cards wrote
  // (they all carry our flags), never a host campaign's chat. The system
  // owns the world and clears the whole log.
  const ourMessages = () => (IS_MODULE ? game.messages.filter((m) => !!m.flags?.[NS]) : null);
  const messageCount = IS_MODULE ? ourMessages().length : game.messages.size;
  const pcCount = game.actors.filter((a) => a.type === TYPE_PC).length;
  // One whole sentence per key, so each count picks its own plural form and
  // the body says only what this reset will do: fresh characters only when
  // ensureCharacterFor will make them (auto-create on and, in the module,
  // the mini-game running: Alt+B opens the board while it is off), and in
  // a host campaign that the host's things are left alone.
  const sentences = [
    t(pluralKey(pcCount, { one: "PENNYDREADFUL.Dialog.OneShotPcsOne", other: "PENNYDREADFUL.Dialog.OneShotPcs" }), {
      characters: fmt.format(pcCount),
    }),
    t(IS_MODULE
      ? pluralKey(messageCount, { one: "PENNYDREADFUL.Dialog.OneShotChatModuleOne", other: "PENNYDREADFUL.Dialog.OneShotChatModule" })
      : pluralKey(messageCount, { one: "PENNYDREADFUL.Dialog.OneShotChatOne", other: "PENNYDREADFUL.Dialog.OneShotChat" }), {
      messages: fmt.format(messageCount),
    }),
    t("PENNYDREADFUL.Dialog.OneShotNpcs"),
  ];
  if (game.settings.get(NS, "autoCreateCharacters") && miniGameActive()) sentences.push(t("PENNYDREADFUL.Dialog.OneShotRecreate"));
  if (IS_MODULE) sentences.push(t("PENNYDREADFUL.Dialog.OneShotHostUntouched"));
  const confirmed = await foundry.applications.api.DialogV2.confirm({
    window: { title: "PENNYDREADFUL.Dialog.OneShotTitle", icon: "fa-solid fa-clapperboard" },
    classes: ["penny-dreadful", "pd-dialog"],
    content: `<p>${sentences.join(" ")}</p>`,
    rejectClose: false,
    renderOptions: boardWindowOptions(),
  });
  if (confirmed !== true) return;
  if (canSetWorld()) await setSpotlight("");
  const benched = game.actors
    .filter((a) => a.type === TYPE_NPC && a.system.onBoard)
    .map((a) => ({ _id: a.id, "system.onBoard": false, "system.challenge": { ...CLEARED } }));
  if (benched.length) await foundry.documents.Actor.updateDocuments(benched);
  const characters = game.actors.filter((a) => a.type === TYPE_PC).map((a) => a.id);
  if (characters.length) await foundry.documents.Actor.deleteDocuments(characters);
  if (IS_MODULE) {
    // Re-read after the confirm, like the actors above: core looks each id
    // up with `strict: true`, and the dialog may have sat open a while.
    const ids = ourMessages().map((m) => m.id);
    if (ids.length) await foundry.documents.ChatMessage.deleteDocuments(ids);
  } else {
    await foundry.documents.ChatMessage.deleteDocuments([], { deleteAll: true });
  }
  for (const user of game.users) {
    if (user.active) await ensureCharacterFor(user, { force: true });
  }
};

/**
 * The Gamemaster is The Director. Override the localized role labels at
 * `setup`, before any UI that reads them renders (Players list, User
 * Management, permission dialogs). Same shape as Air Bladder's Warden.
 */
export const relabelDirector = () => {
  foundry.utils.setProperty(game.i18n.translations, "USER.RoleGamemaster", t("PENNYDREADFUL.Director"));
  foundry.utils.setProperty(game.i18n.translations, "USER.RoleAssistant", t("PENNYDREADFUL.AssistantDirector"));
};

/**
 * Rename the default Gamemaster account to The Director, once. Only the
 * active GM writes. Two flags mark an account this system renamed:
 * `renamedFrom` (its name before) and `renamedTo` (the name written). The
 * label is re-applied (a language switch) only while the account still bears
 * the name written, so a GM renamed by hand afterwards keeps its name, and a
 * deliberately-named GM is never touched. Idempotent: writes only when the
 * names differ.
 */
export const renameDirector = async () => {
  if (!game.user.isGM) return;
  if (game.users.activeGM && game.users.activeGM !== game.user) return;
  const director = t("PENNYDREADFUL.Director");
  // Foundry enforces unique user names and rejects the update outright.
  const nameTaken = (name, self) => game.users.some((x) => x.id !== self.id && x.name === name);

  for (const u of game.users) {
    if (u.role !== CONST.USER_ROLES.GAMEMASTER) continue;
    const from = u.getFlag(NS, "renamedFrom");
    const to = u.getFlag(NS, "renamedTo");
    try {
      if (from !== undefined && to === undefined) {
        // Renamed before `renamedTo` existed: adopt it only if it still bears
        // the label; any other name may be the GM's own choice.
        if (u.name !== director) continue;
        await u.setFlag(NS, "renamedTo", director);
        continue;
      }
      if (from !== undefined && u.name !== to) continue; // renamed by hand since
      if (from === undefined && !DEFAULT_GM_NAMES.includes(u.name.trim().toLowerCase())) continue;
      if (u.name === director || nameTaken(director, u)) continue;
      await u.update({
        name: director,
        [`flags.${NS}.renamedFrom`]: from ?? u.name,
        [`flags.${NS}.renamedTo`]: director
      });
    } catch (err) {
      warn(`could not rename user "${u.name}":`, err);
    }
  }
};
