<script setup lang="ts">
// One pill block of the skeleton (#428, H/03 `skeleton`): `--color-skeleton` with the shimmer moving across it (the loop
// `skel`, R30). The engine leaves the loop out under Reduce motion, so the block stays flat. Size and radius come from
// the caller's classes.
const vLoop = useLoopDirective();
</script>

<template>
  <span class="relative block overflow-hidden bg-skeleton">
    <span
      v-loop="'skel'"
      data-skel
      class="absolute inset-0 [background:var(--texture-shimmer)]"
    />
  </span>
</template>
