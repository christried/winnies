import type { DiscordDelivery } from "~~/server/db/schema/discord";
import type { DiscordSettingsForm, DiscordSummaryRow } from "~/utils/discord-settings";
import { useWinnieStore } from "~/stores/winnies";
import { apiErrorMessage } from "~/utils/api-error";
import { discordSettingsForm } from "~/utils/discord-settings";

/**
 * The Discord notifications of the Winnie settings dialog, wired to the product (#623): each action is a request on the
 * shown Winnie's routes, and the store keeps the summary the server answers. The dialog's container calls it once and
 * hands the form to `WinnieSettingsModal`; `open` points it at the Winnie shown when the dialog opens.
 * @returns the form, and `open`, which resets it to the shown Winnie's Discord notifications
 */
export function useSavedDiscord(): { form: DiscordSettingsForm; open: () => void } {
  const winnieStore = useWinnieStore();
  const { t } = useI18n();
  let winnieId = "";
  const path = () => `/api/winnies/${winnieId}/discord`;

  // The answers' types are spelled out: inferred through the routes, they are too deep for the compiler.
  const form = discordSettingsForm({
    save: webhook => $fetch<DiscordSummaryRow>(path(), {
      method: "PUT",
      body: { webhook },
    }),
    remove: async () => {
      await $fetch(path(), { method: "DELETE" });
    },
    test: () => $fetch<{ delivery: DiscordDelivery; discord: DiscordSummaryRow | null }>(`${path()}/test`, { method: "POST" }),
    setSwitches: changes => $fetch<DiscordSummaryRow>(path(), { method: "PATCH", body: changes }),
    onChange: (summary) => {
      winnieStore.setDiscord(winnieId, summary);
    },
    failureMessage: thrown => apiErrorMessage(thrown, t),
    t,
  }, null);

  return {
    form,
    open: () => {
      winnieId = winnieStore.currentWinnie?.id ?? "";
      form.reset(winnieStore.currentWinnie?.discord ?? null);
    },
  };
}
