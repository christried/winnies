import type { CountedGenre } from "~~/shared/utils/genres";
import type { SurpriseDraw, SurpriseReroll } from "~~/shared/utils/surprise";
import type { WinnieRead } from "~/stores/winnies";
import type { FillWinnieForm } from "~/utils/fill-winnie-form";
import { useWinnieStore } from "~/stores/winnies";
import { fillWinnieForm } from "~/utils/fill-winnie-form";
import { surpriseForm } from "~/utils/surprise-form";

/**
 * An empty Winnie's Surprise wired to the product (spec #849 stories 30–32, #859): draws and rerolls through
 * `/api/surprise/*` as Create Winnie's does, reads the list of Genres the first time it opens (and again after a failed
 * read), and Add to Winnie POSTs the list to `/api/winnies/:id/surprise` for the Winnie shown. The store takes the filled
 * Winnie while it is still the one shown.
 * @param onFilled what the caller does after the store has the filled Winnie, e.g. close the dialog
 * @returns the form's state and actions
 */
export function useFillWinnie(onFilled: () => void = () => {}): FillWinnieForm {
  const winnieStore = useWinnieStore();
  const { t } = useI18n();
  const failureMessage = (thrown: unknown) => apiErrorMessage(thrown, t);
  const { data: list, status: listStatus, execute: readList } = useFetch<CountedGenre[]>("/api/catalog/genres", {
    server: false,
    immediate: false,
    default: () => [],
  });
  const surprise = surpriseForm({
    list,
    draw: (hours, genres) => $fetch<SurpriseDraw>("/api/surprise/draw", {
      method: "POST",
      body: { hours, genres },
    }),
    reroll: body => $fetch<SurpriseReroll>("/api/surprise/reroll", {
      method: "POST",
      body,
    }),
    failureMessage,
    t,
  });
  watch(surprise.open, (open) => {
    if (open && (listStatus.value === "idle" || listStatus.value === "error"))
      void readList();
  });
  return fillWinnieForm<WinnieRead>({
    surprise,
    fill: (choice) => {
      const winnie = winnieStore.currentWinnie;
      if (!winnie)
        throw new Error("No Winnie to fill.");
      return $fetch<WinnieRead>(`/api/winnies/${winnie.id}/surprise`, {
        method: "POST",
        body: choice,
      });
    },
    onFilled: (filled) => {
      if (winnieStore.currentWinnie?.id === filled.id)
        winnieStore.resyncWinnie(filled);
      onFilled();
    },
    failureMessage,
    t,
  });
}
