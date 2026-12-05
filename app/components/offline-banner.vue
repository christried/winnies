<script setup lang="ts">
// The offline banner of frame 11 (#401, 03-components.md `offline-banner`, the prototype's `offline` pill under the
// nav): a Mist pill with `cloud_off`, the sentence and, after a save in this tab, "Last saved {m:ss} ago". It only
// draws: the Workspace's container decides when it shows and passes the time. It is not a live region: the line
// counts up every second, and a status around it would speak each second. The container says it once through the
// Workspace's polite region when the banner comes.
import { OFFLINE_BANNER_TEXT } from "~/utils/connection";

defineProps<{
  /** The "{m:ss}" since the last save of this tab; null leaves the line out. */
  lastSaved: string | null;
}>();
</script>

<template>
  <!-- The prototype's icon is 20px; UiIcon's nearest size is sm (18px), as the `offline` state pill draws it (docs/design-deviations.md, #401). -->
  <div
    data-offline-banner
    class="flex min-h-10 max-w-full flex-wrap items-center justify-center gap-x-2.5 gap-y-1 self-center rounded-[20px] bg-offline-surface py-2 pr-[18px] pl-3 font-body text-sm leading-tight [font-weight:var(--font-weight-heavy)] text-offline-text [box-shadow:0_4px_0_-2px_var(--color-gone-border)]"
  >
    <UiIcon
      name="cloud_off"
      size="sm"
      fill
      :weight="600"
    />
    <span>{{ $t(OFFLINE_BANNER_TEXT) }}</span>
    <span
      v-if="lastSaved !== null"
      class="flex items-center gap-1.5 [font-weight:var(--font-weight-strong)]"
    >
      <span
        aria-hidden="true"
        class="size-2 rounded-full bg-gone-border"
      />
      {{ $t("workspace.offline.lastSaved", { time: lastSaved }) }}
    </span>
  </div>
</template>
