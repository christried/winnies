import type { GameMode, Language } from "../../shared/constants";
import type { AdminGameMode } from "../../shared/utils/admin-winnie";
import type { WinnieState } from "../../shared/utils/winnie-state";
import type { MaterialIconName } from "./material-icons";
import type { MessageKey, Translate } from "./translate";
import { DATE_FORMAT, DATE_LOCALES } from "../../shared/constants";

// The words and dates of the admin panel's list of Winnies (#584).

/**
 * The word of each Winnie state (`GLOSSARY.md`), as its message key. Its own map on purpose: these are the glossary's
 * words standing alone ("Not started"), where the Total Timer's (`SPOKEN_STATE` in `total-timer.ts`) are lower case
 * inside its spoken sentence and know Won too. The summaries' maps give the Total Timer its state, not a word.
 */
export const ADMIN_STATE_WORDS: Record<WinnieState, MessageKey> = {
  "not-started": "admin.winnies.state.notStarted",
  "running": "admin.winnies.state.running",
  "paused": "admin.winnies.state.paused",
  "given-up": "admin.winnies.state.givenUp",
  "complete": "admin.winnies.state.complete",
};

/**
 * The day a Winnie was created as the list shows it, in the form of the page's language (`DATE_LOCALES`): `06/12/26`
 * in English, `06.12.26` in German. The day is UTC's, so the server and every browser write the same one.
 * @param createdAt the moment the Winnie was created, as the API sends it
 * @param language the page's language
 * @returns the day, two digits each
 */
export function adminDateLabel(createdAt: string | Date, language: Language): string {
  return new Date(createdAt).toLocaleDateString(DATE_LOCALES[language], { ...DATE_FORMAT, timeZone: "UTC" });
}

/**
 * The calendar day a Winnie was created, for a `<time>`'s `datetime`.
 * @param createdAt the moment the Winnie was created, as the API sends it
 * @returns the UTC day, `YYYY-MM-DD`
 */
export function adminDateIso(createdAt: string | Date): string {
  return new Date(createdAt).toISOString().slice(0, 10);
}

/**
 * A Winnie's Game Mode as the admin panel names it (spec #698): "Standard", or "Gauntlet · Run 4".
 * @param winnie the Winnie as the admin API reads it
 * @param t the reader's translate function
 * @returns the words
 */
export function adminGameModeLabel(winnie: AdminGameMode, t: Translate): string {
  return winnie.gameMode === "gauntlet"
    ? t("admin.winnies.gameMode.gauntlet", { run: winnie.runNumber ?? 1 })
    : t("admin.winnies.gameMode.standard");
}

/**
 * How the admin panel's names stand out (spec #808 stories 11, 35 and 38, #834): a Winnie's, an Owner's and a Game's, in
 * the Look's accent ink and display font, so each Look and theme brings its own.
 */
export const ADMIN_NAME = "[font-family:var(--font-display)] [font-weight:var(--font-weight-display)] text-text-accent";

/**
 * Each Game Mode's chip in the admin panel (spec #808 story 33, #834): the Game Mode tokens the mode picker wears,
 * Standard in pink and Gauntlet in cherry with its flame, as the Gauntlet chip of the Workspace has it.
 */
export const ADMIN_MODE_CHIPS: Record<GameMode, { tone: string; icon?: MaterialIconName }> = {
  standard: { tone: "bg-(--mode-standard-disc) text-(--mode-standard-ink)" },
  gauntlet: { tone: "bg-(--mode-gauntlet-disc) text-(--mode-gauntlet-ink)", icon: "local_fire_department" },
};
