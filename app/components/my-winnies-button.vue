<script lang="ts" setup>
// "My Winnies" (#533, spec #518): a signed-in Owner's way back to the Workspace, on the Winnie that was selected. It
// stands where a visitor has Sign in with Discord: in the Landing's nav, hero and final call, and in the Changelog's
// header. A link in the kit's primary button look; it doesn't wiggle.
withDefaults(defineProps<{
  /** `md` in a nav, `lg` in the page. */
  size?: "md" | "lg";
}>(), {
  size: "md",
});
</script>

<template>
  <UiButton
    variant="primary"
    :size
    :href="WORKSPACE_PATH"
  >
    {{ $t("common.myWinnies") }}
  </UiButton>
</template>
