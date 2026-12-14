<script setup lang="ts">
// The Showcase surface (spec #456): the Landing's frame, up to 1440px wide with 24px over and 40px beside the content
// (LandingPage.dc.html). It speaks Showcase, runs its own clock and motion engine with one particle layer, and stacks
// toasts, such as a failed sign-in's. It has no live region, no footer of its own and no tab title: the page sets
// those. The Workspace keeps `default`.
//
// The root clips sideways (#464): a press's jelly scales a control by up to a tenth, and a control near the edge, as the
// hero's Sign in in its redirecting state is on a phone, would make the page scroll sideways while it plays. `clip`,
// not `hidden`: it makes no scroll container, so the nav stays sticky.
useDialect("showcase");
// Always Kawaii (spec #653): the Landing with its Example run, the Changelog and the legal pages present Winnies in one
// Look, whatever the Preference says.
provideLook("kawaii");

const root = useTemplateRef<HTMLElement>("root");
const clock = provideSurfaceClock();
provideWinniesMotion({ root, interval: clock.interval });
const { toasts, dismiss } = useToast();
</script>

<template>
  <div ref="root" class="min-h-dvh overflow-x-clip">
    <div class="mx-auto box-border flex max-w-[1440px] flex-col px-10 pt-6 max-sm:px-3 max-sm:pt-3">
      <slot />
    </div>
    <ParticleLayer />
    <UiToastStack :toasts="toasts" @dismiss="dismiss" />
  </div>
</template>
