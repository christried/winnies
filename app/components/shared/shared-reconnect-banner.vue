<script setup lang="ts">
import type { ReconnectBannerLook } from "~/utils/reconnect-banner";

// The Shared View's banner over its header (#441, frame 17e; B02 and B03, 03-components.md `reconnect-banner`,
// SharedView.dc.html's `data-rbanner`): a Mist pill with a spinner, "Reconnecting…", "Last update {m:ss} ago" and Retry
// now, that turns Matcha "Back live". What it says is `reconnectBanner`'s (`~/utils/reconnect-banner`); when it shows
// and when it leaves is the page's. It slides in as it mounts (B02) and its icon morphs as it turns Back live (B03); the
// page slides it out with `m.bannerOut` on its element. It is no live region: the line under the text counts every
// second, and the page's one polite region says Reconnecting and Back live once each.
const props = defineProps<{
  /** What the banner shows */
  look: ReconnectBannerLook;
}>();

const emit = defineEmits<{
  /** Retry now was pressed */
  retry: [];
}>();

const m = useWinniesMotion();
const vLoop = useLoopDirective();
const pill = useTemplateRef<HTMLElement>("pill");
const icon = useTemplateRef<HTMLElement>("icon");

onMounted(() => m.bannerIn(pill.value));

watch(() => props.look.tone, (tone) => {
  if (tone === "back-live") {
    m.morph(icon.value);
    return;
  }
  // Lost again while Back live was leaving: the banner comes back in from where it went.
  pill.value?.getAnimations().forEach(a => a.cancel());
  m.bannerIn(pill.value);
}, { flush: "post" });

defineExpose({
  /** The pill, which the page slides out when Back live leaves (B03) */
  pill,
});

const TONES = {
  "reconnecting": "bg-offline-surface text-offline-text",
  "back-live": "bg-won text-on-accent",
} as const;
</script>

<template>
  <!-- SharedView.dc.html: 38px from the page's top, centred over the header's middle, above it. -->
  <div class="pointer-events-none absolute inset-x-0 top-3.5 z-[55] flex justify-center max-sm:static">
    <div
      ref="pill"
      data-reconnect-banner
      :data-tone="look.tone"
      class="pointer-events-auto flex min-h-12 max-w-full flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-3xl py-[5px] pr-1.5 pl-4 font-body text-base font-[800] shadow-[0_0_0_4px_var(--color-keyline),0_7px_0_2px_var(--color-keyline)]"
      :class="TONES[look.tone]"
    >
      <span ref="icon" class="flex">
        <UiIcon
          v-if="look.tone === 'reconnecting'"
          v-loop="'spin'"
          :name="look.icon"
          size="md"
          fill
        />
        <UiIcon
          v-else
          :name="look.icon"
          size="md"
          fill
        />
      </span>
      <span class="pr-2.5">{{ look.text }}</span>
      <span
        v-if="look.detail"
        data-last-update
        class="flex items-center gap-1.5 pr-2.5 text-sm font-[700]"
      >
        <span aria-hidden="true" class="size-2 rounded-full bg-gone-border" />
        {{ look.detail }}
      </span>
      <UiButton
        v-if="look.retry"
        size="sm"
        @click="emit('retry')"
      >
        {{ $t("shared.connection.retry") }}
      </UiButton>
    </div>
  </div>
</template>
