import type { OverlaySettings, OverlaySettingsPatch } from "#shared/schemas/overlay-settings";
import { OVERLAY_SETTINGS_DEFAULTS } from "#shared/schemas/overlay-settings";
import { savedAfterWrite, shownAfterFailedWrite } from "~/utils/overlay-settings/writes";

// The signed-in Owner's Overlay settings on their page (#688, spec #477; frame 29a's notes): each control writes on
// change, with no save button and no toast; the preview is the feedback. A failed write shows the usual error toast and
// its control goes back. Reset to default writes every field at once.

const PATH = "/api/user/overlay-settings";

/**
 * Loads the Owner's Overlay settings and keeps them while the page writes them. Await it in the page's setup: the
 * server renders the page with them.
 *
 * @returns `settings`, the settings in hand, which the controls and the preview show; `show`, which shows a change
 *   without writing it (a slider while it is dragged); `write`, which shows and writes one; and `reset`
 */
export async function useOverlaySettings() {
  const { t } = useI18n();
  const { data, error } = await useFetch<OverlaySettings>(PATH);
  if (error.value)
    throw createError({ statusCode: error.value.statusCode ?? 500, fatal: true });

  const settings = ref<OverlaySettings>({
    ...(data.value ?? OVERLAY_SETTINGS_DEFAULTS),
  });
  // What the server last confirmed of each field: where a failed write goes back to.
  let saved: OverlaySettings = { ...settings.value };

  /**
   * Shows a change in hand, without writing it.
   * @param patch the fields that change
   */
  function show(patch: OverlaySettingsPatch) {
    settings.value = {
      ...settings.value,
      ...patch,
    };
  }

  /**
   * Shows a change at once and writes it; a failed write puts its fields back and says so.
   * @param patch the fields that change
   */
  async function write(patch: OverlaySettingsPatch) {
    show(patch);
    try {
      const answer = await $fetch<OverlaySettings>(PATH, { method: "PATCH", body: patch });
      saved = savedAfterWrite(saved, answer, patch);
    }
    catch (failure) {
      settings.value = shownAfterFailedWrite(settings.value, saved, patch);
      toastApiError(failure, t("overlaySettings.saveFailed"));
    }
  }

  /** Puts every setting back to its default at once and writes it; a failed reset puts them back and says so. */
  async function reset() {
    const before = settings.value;
    settings.value = { ...OVERLAY_SETTINGS_DEFAULTS };
    try {
      saved = await $fetch<OverlaySettings>(`${PATH}/reset`, { method: "POST" });
    }
    catch (failure) {
      settings.value = before;
      toastApiError(failure, t("overlaySettings.reset.failed"));
    }
  }

  return {
    settings: readonly(settings),
    show,
    write,
    reset,
  };
}
