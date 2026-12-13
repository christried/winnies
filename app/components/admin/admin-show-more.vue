<script lang="ts" setup>
// "Show more" under one of the admin panel's long lists (spec #654, #702): the next part of it, after the last row
// shown (`AdminPart`). The page loads it; the button turns while it does.
defineProps<{
  /** The next part is being loaded. */
  busy?: boolean;
}>();

defineEmits<{
  /** The next part is asked for. */
  more: [];
}>();
</script>

<template>
  <div class="flex justify-center">
    <UiButton
      size="sm"
      variant="secondary"
      icon="expand_more"
      data-admin-show-more
      :busy="busy"
      @click="$emit('more')"
    >
      {{ $t("admin.catalog.showMore") }}
    </UiButton>
  </div>
</template>
