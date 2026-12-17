import type { DiscordDelivery } from "~~/server/db/schema/discord";
import type { CountedGenre } from "~~/shared/utils/genres";
import type { SurpriseDraw, SurpriseReroll } from "~~/shared/utils/surprise";
import type { WinnieRow } from "~/stores/winnies";
import type { CreateWinnieForm } from "~/utils/create-winnie-form";
import { useWinnieStore } from "~/stores/winnies";
import { createWinnieForm } from "~/utils/create-winnie-form";
import { surpriseForm } from "~/utils/surprise-form";

/**
 * The Create Winnie form wired to the product (#398): POSTs `/api/winnies`, selects the new Winnie, says so in a toast,
 * and words the Quota's wait by the surface clock. The modal's container calls it once in its setup and hands its state to
 * the presentational modal; the welcome opens that modal with its name (#793). Its Surprise (#714) draws and rerolls
 * through `/api/surprise/*`, and Create sends its list. It reads the list of Genres (ADR 0014) the first time the
 * Surprise opens, and again on an open after a failed read.
 * @param onCreated what the caller does after the store has the new Winnie, e.g. close the modal
 * @returns the form's state and actions
 */
export function useCreateWinnie(onCreated: (created: WinnieRow) => void = () => {}): CreateWinnieForm {
  const winnieStore = useWinnieStore();
  const clock = useSurfaceClock();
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
  return createWinnieForm<WinnieRow>({
    create: async (name, settings, discord, chosen) => {
      const created = await $fetch("/api/winnies", {
        method: "POST",
        body: {
          name,
          ...settings,
          ...(discord && { discord }),
          ...(chosen && { surprise: chosen }),
        },
      });
      return created;
    },
    // The Create Winnie dialog's test message, before the Winnie exists (#623): the webhook is sent along, never stored,
    // with the name typed so far, which the message says (#633)
    testWebhook: (webhook, winnie) => $fetch<{ delivery: DiscordDelivery }>("/api/discord/test", {
      method: "POST",
      body: {
        webhook,
        ...(winnie && { winnie }),
      },
    }),
    onCreated: (created) => {
      winnieStore.addWinnie(created);
      useToast().success(t("workspace.createModal.created", { name: created.name }));
      onCreated(created);
    },
    now: () => clock.now.value,
    surprise,
    failureMessage,
    t,
  });
}
