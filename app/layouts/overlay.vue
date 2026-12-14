<script setup lang="ts">
// The Overlay's own layout: the page renders into an OBS browser source, so the root carries no class, padding,
// min-height or background, and the page lands where it did before this layout existed. It exists to hold the
// surface's motion instance and particle layer (#300).
const root = useTemplateRef<HTMLElement>("root");
const clock = provideSurfaceClock();
// Reduced motion plays the calm variants here, not nothing (spec #432): the card's entrance fades in.
provideWinniesMotion({ root, interval: clock.interval, reducedIsCalm: true });
// The Overlay's own Look (spec #653, #720), which the page writes from its Owner's settings. Provided here, so the layout
// sees it as well as the page: Minimal draws no particles, so it renders no layer.
const look = useOverlayLook();
provideLook(look);
</script>

<template>
  <div ref="root">
    <slot />
    <!-- In the browser only: the server renders this layout before the page has read the Look from its snapshot. -->
    <ClientOnly>
      <ParticleLayer v-if="look === 'kawaii'" />
    </ClientOnly>
  </div>
</template>
