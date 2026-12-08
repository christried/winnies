import type { WinnieRow } from "~/stores/winnies";
import type { CreateWinnieForm } from "~/utils/create-winnie-form";
import { useWinnieStore } from "~/stores/winnies";
import { createWinnieForm } from "~/utils/create-winnie-form";

/**
 * The Create Winnie form wired to the product (#398): POSTs `/api/winnies`, selects the new Winnie, says so in a toast,
 * and words the Quota's wait by the surface clock. The modal's container and the welcome (#399) each call it once
 * in their setup and hand its state to the presentational parts (`WinnieNameField`, `WinnieQuotaNotice`).
 * @param onCreated what the caller does after the store has the new Winnie, e.g. close the modal
 * @returns the form's state and actions
 */
export function useCreateWinnie(onCreated: (created: WinnieRow) => void = () => {}): CreateWinnieForm {
  const winnieStore = useWinnieStore();
  const clock = useSurfaceClock();
  const { t } = useI18n();
  return createWinnieForm<WinnieRow>({
    create: async (name, settings) => {
      const created = await $fetch("/api/winnies", {
        method: "POST",
        body: { name, ...settings },
      });
      return created;
    },
    onCreated: (created) => {
      winnieStore.addWinnie(created);
      useToast().success(t("workspace.createModal.created", { name: created.name }));
      onCreated(created);
    },
    now: () => clock.now.value,
    failureMessage: thrown => apiErrorMessage(thrown, t),
    t,
  });
}
