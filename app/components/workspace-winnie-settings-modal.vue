<script setup lang="ts">
import type { WinnieSettings } from "~/utils/winnie-settings";
import { shareLinks } from "#shared/utils/share-links";
import { apiErrorMessage } from "~/utils/api-error";
import { resetPreviewFacts } from "~/utils/reset-preview";
import { defaultWinnieSettings, winnieSettingsOf } from "~/utils/winnie-settings";

// The container of the Winnie settings dialog (#618): the shown Winnie's settings in, each change saved on its own
// through the store, which shows it at once and takes it back if the server refuses. The dialog says each save that went
// through and, in place of the toast that its scrim would cover, why one did not. The Discord notifications (#623) are
// requests of their own (`useSavedDiscord`). `WinnieSettingsModal` draws.

const winnieStore = useWinnieStore();
const { t } = useI18n();
const modal = useTemplateRef("modal");

const saves = ref(0);
const error = ref<string>();

const settings = computed(() => winnieSettingsOf(winnieStore.currentWinnie ?? defaultWinnieSettings()));
// What a Gauntlet's settings read of the Winnie (spec #698): its name and Run for the dialog before a switch, its
// Challenges' Losses in the Run for the floor of the Lives
const name = computed(() => winnieStore.currentWinnie?.name ?? "");
const runNumber = computed(() => winnieStore.currentWinnie?.runNumber ?? 1);
const run = computed(() => winnieStore.currentWinnie?.challenges ?? []);
// The team's size, for the Players group's summary (#797)
const players = computed(() => winnieStore.currentWinnie?.players.length ?? 0);
// The Reset post's preview (#738, frame 25j): this Winnie's numbers as if the Reset happened now, on the surface's clock
const clock = useSurfaceClock();
const requestUrl = useRequestURL();
const resetPreview = computed(() => {
  const winnie = winnieStore.currentWinnie;
  return winnie
    ? resetPreviewFacts(winnie, clock.now.value, shareLinks(requestUrl.origin, winnie).view)
    : null;
});

// The Discord notifications (#623): each action saves on its own and says itself whether it went through.
const discord = useSavedDiscord();

/**
 * Saves one change; the dialog's feedback follows the answer.
 * @param changes only what changed
 */
async function change(changes: Partial<WinnieSettings>) {
  error.value = undefined;
  const taken = await winnieStore.saveWinnieSettings(changes, (failure) => {
    error.value = apiErrorMessage(failure, t);
  });
  if (taken)
    saves.value++;
}

defineExpose({
  open: () => {
    saves.value = 0;
    error.value = undefined;
    discord.open();
    modal.value?.open();
  },
  close: () => modal.value?.close(),
});
</script>

<template>
  <WinnieSettingsModal
    ref="modal"
    :settings
    :discord="discord.form"
    :saves
    :error
    :name
    :run-number
    :run
    :reset-preview
    :players
    @change="change"
  />
</template>
