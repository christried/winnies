import type { Language } from "../../shared/constants";
import type { WinnieState } from "../../shared/utils/winnie-state";
import type { AdminChallengeBody } from "./admin-challenge-form";
import type { MessageKey } from "./translate";
import { DATE_FORMAT, DATE_LOCALES } from "../../shared/constants";

// The words and dates of the admin panel's list of Winnies (#584), and the writes of its Winnie page (#585).

/** The word of each Winnie state (`GLOSSARY.md`), as its message key. */
export const ADMIN_STATE_WORDS: Record<WinnieState, MessageKey> = {
  "not-started": "admin.winnies.state.notStarted",
  "running": "admin.winnies.state.running",
  "paused": "admin.winnies.state.paused",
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
 * The admin panel's writes on one Winnie (#585), as the Winnie page hands them to its drawing: each resolves once the
 * server took it and throws what `$fetch` throws. The page's send the requests and load the Winnie again; a story's are
 * its own.
 */
export interface AdminWinnieActions {
  rename: (name: string) => Promise<void>;
  deleteWinnie: () => Promise<void>;
  editChallenge: (challengeId: string, body: AdminChallengeBody) => Promise<void>;
  deleteChallenge: (challengeId: string) => Promise<void>;
}
