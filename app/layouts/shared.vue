<script setup lang="ts">
// The Shared View speaks Broadcast (spec #257 § 5).
useDialect("broadcast");

const root = useTemplateRef<HTMLElement>("root");
const clock = provideSurfaceClock();
provideWinniesMotion({ root, interval: clock.interval });
const { toasts, dismiss } = useToast();
// Minimal draws no particles (spec #653): no layer, so no burst or rain has anywhere to start. The Viewer's own Look.
const look = useLook();
const { appVersion } = useRuntimeConfig().public;
</script>

<template>
  <div ref="root" class="min-h-dvh">
    <!-- SharedView.dc.html's page: up to 1440px wide, 24px over and 32px beside the content (#435); on a phone 12px over
         and 16px beside (17b-phone, #672). -->
    <div class="mx-auto box-border flex max-w-[1440px] flex-col gap-6 px-8 pt-6 max-sm:px-4 max-sm:pt-3">
      <slot />
      <AppFooter :version="appVersion" />
    </div>
    <ParticleLayer v-if="look === 'kawaii'" />
    <UiToastStack :toasts="toasts" @dismiss="dismiss" />
    <!-- The Shared View's one polite live region (spec #432): a Won (#439), Complete (#440), Reconnecting and Back live (#441). -->
    <LiveRegion />
  </div>
</template>
