import { findWinnieByShareCode } from "~~/server/db/queries/winnie";
import { DEFAULT_LANGUAGE } from "~~/shared/constants";

/**
 * The snapshot a Share Link's surfaces load and poll (spec #432): the Winnie, its Owner's language and the server's
 * time. The Shared View reads it as it is; the Overlay's own route adds its Owner's Overlay settings (#688).
 * @param code The share code taken from the Share Link, already checked.
 * @returns The snapshot; throws `winnie-not-found` (404, Gone) when no Winnie has the code.
 */
export async function shareSnapshot(code: string) {
  const found = await findWinnieByShareCode(code);

  if (!found) {
    throw apiError("winnie-not-found");
  }

  const serverNow = await serverTimestamp();
  // The Owner's language, which the Overlay speaks: OBS has no Preference of its own (spec #483, #545). An Owner who
  // never chose counts as English, whatever their browser says. The Shared View speaks its Viewer's and ignores it.
  const language = found.ownerLanguage ?? DEFAULT_LANGUAGE;
  return { winnie: found.winnie, language, serverNow };
}
