<script setup lang="ts">
// The Changelog's layout (#465): the Changelog speaks Showcase (spec #257 § 5, frame CL-a), on a page up to 1440px wide,
// 24px over and 40px beside the content (ChangelogPage.dc.html), with the footer, the surface's clock, its motion and
// particle layer, the toast stack and one polite live region. Its own, not the Workspace's `default`, which draws the
// Workspace's 1080px frame and tab title.
useDialect("showcase");

const root = useTemplateRef<HTMLElement>("root");
const clock = provideSurfaceClock();
provideWinniesMotion({ root, interval: clock.interval });
const { toasts, dismiss } = useToast();
const { appVersion } = useRuntimeConfig().public;
</script>

<template>
  <div ref="root" class="min-h-dvh">
    <div class="mx-auto box-border flex max-w-[1440px] flex-col px-10 pt-6 max-sm:px-4">
      <slot />
      <AppFooter :version="appVersion" />
    </div>
    <ParticleLayer />
    <UiToastStack :toasts="toasts" @dismiss="dismiss" />
    <LiveRegion />
  </div>
</template>
