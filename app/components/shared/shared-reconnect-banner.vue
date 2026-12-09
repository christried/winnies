<script setup lang="ts">
import type { ReconnectBannerLook } from "~/utils/reconnect-banner";

// The Shared View's banner over its header (#441, frame 17e; B02 and B03, 03-components.md `reconnect-banner`,
// SharedView.dc.html's `data-rbanner`): a Mist pill with a spinner, "Reconnecting…", "Last update {m:ss} ago" and Retry
// now, that turns Matcha "Back live". What it says is `reconnectBanner`'s (`~/utils/reconnect-banner`); when it shows
// and when it leaves is the page's. It slides in as it mounts (B02) and its icon morphs as it turns Back live (B03); the
// page slides it out with `m.bannerOut` on its element. It is no live region: the line under the text counts every
// second, and the page's one polite region says Reconnecting and Back live once each. On a phone (17e-phone, D54; #672)
// it takes its own place above the header and pushes it down: the spinner, "Reconnecting…" over "Last update 0:42 ago",
// and Retry now (44px) on the same line.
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
      class="pointer-events-auto flex min-h-12 max-w-full flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-3xl py-[5px] pr-1.5 pl-4 font-body text-base font-[800] shadow-[0_0_0_4px_var(--color-keyline),0_7px_0_2px_var(--color-keyline)] max-sm:w-full max-sm:flex-nowrap max-sm:justify-start max-sm:rounded-[26px] max-sm:py-2.5 max-sm:pr-2.5 max-sm:pl-4 max-sm:shadow-[inset_0_0_0_2px_var(--color-gone-border)]"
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
      <!-- On a phone the words stand one over the other, beside the spinner and Retry now. -->
      <span class="contents max-sm:flex max-sm:min-w-0 max-sm:flex-1 max-sm:flex-col max-sm:gap-0.5">
        <span class="pr-2.5 max-sm:pr-0 max-sm:font-display max-sm:text-[16px]/[1.3] max-sm:font-normal">{{ look.text }}</span>
        <span
          v-if="look.detail"
          data-last-update
          class="flex items-center gap-1.5 pr-2.5 text-sm font-[700] max-sm:pr-0 max-sm:text-[13px]"
        >
          <span aria-hidden="true" class="size-2 rounded-full bg-gone-border max-sm:hidden" />
          {{ look.detail }}
        </span>
      </span>
      <UiButton
        v-if="look.retry"
        class="max-sm:h-11"
        size="sm"
        @click="emit('retry')"
      >
        {{ $t("shared.connection.retry") }}
      </UiButton>
    </div>
  </div>
</template>
