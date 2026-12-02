<script setup lang="ts">
// The Workspace's one polite live region (#396): visually hidden, in the page from the start (a region built with its
// content is announced unreliably), and filled through `useLiveRegion().announce(text)`.
const { message } = useLiveRegion();
</script>

<template>
  <div
    data-live-region
    aria-live="polite"
    aria-atomic="true"
    class="sr-only"
  >
    {{ message }}
  </div>
</template>
