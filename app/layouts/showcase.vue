<script setup lang="ts">
// The Showcase surface (spec #456): the Landing's frame, up to 1440px wide with 24px over and 40px beside the content
// (LandingPage.dc.html). It speaks Showcase, runs its own clock and motion engine with one particle layer, and stacks
// toasts, such as a failed sign-in's. It has no live region, no footer of its own and no tab title: the page sets
// those. The Workspace keeps `default`.
useDialect("showcase");

const root = useTemplateRef<HTMLElement>("root");
const clock = provideSurfaceClock();
provideWinniesMotion({ root, interval: clock.interval });
const { toasts, dismiss } = useToast();
</script>

<template>
  <div ref="root" class="min-h-dvh">
    <div class="mx-auto box-border flex max-w-[1440px] flex-col px-10 pt-6 max-sm:px-3 max-sm:pt-3">
      <slot />
    </div>
    <ParticleLayer />
    <UiToastStack :toasts="toasts" @dismiss="dismiss" />
  </div>
</template>
