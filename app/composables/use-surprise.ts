import type { SurpriseDraw, SurpriseReroll } from "~~/shared/utils/surprise";
import type { SurpriseForm } from "~/utils/surprise-form";
import type { Translate } from "~/utils/translate";
import { surpriseForm } from "~/utils/surprise-form";

/**
 * A Surprise wired to the product (#714, #859): draws and rerolls through `/api/surprise/*`, and reads the list of
 * Genres the first time the Surprise opens, and again on an open after a failed read. Create Winnie's and an empty
 * Winnie's.
 * @param failureMessage words a failed request
 * @param t the translate function
 * @returns the Surprise's state and actions
 */
export function useSurprise(failureMessage: (thrown: unknown) => string, t: Translate): SurpriseForm {
  const genres = useGenreList();
  const surprise = surpriseForm({
    list: genres.list,
    draw: (hours, chosen) => $fetch<SurpriseDraw>("/api/surprise/draw", {
      method: "POST",
      body: { hours, genres: chosen },
    }),
    reroll: body => $fetch<SurpriseReroll>("/api/surprise/reroll", {
      method: "POST",
      body,
    }),
    failureMessage,
    t,
  });
  watch(surprise.open, (open) => {
    if (open)
      genres.read();
  });
  return surprise;
}
