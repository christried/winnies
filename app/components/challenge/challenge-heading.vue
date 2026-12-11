<script setup lang="ts">
// The list's heading of frame 03 (#414, WW "Challenges"). No count and no cap beside it (#185). It stacks above the
// rows, so the topmost Pinned row's tape never covers it (#500).
//
// In order (#739, frame 25e, the kit's `orderline` and `chip--order`): beside the heading a chip says so, with "Top to
// bottom. You can reorder until the Run is played." while the order is free; once the Run is played the chip turns
// Cocoa with the lock and says "Order locked until the Reset". It wraps under the heading where the line is narrow.
defineProps<{
  /** In order: whether the order is still free or locked until the Reset; null without In order. */
  order?: "free" | "locked" | null;
}>();

const { t } = useI18n();

const CHIP = "inline-flex h-[34px] flex-none items-center gap-1.5 rounded-pill pr-[15px] pl-2.5 font-body text-sm leading-none font-[800] whitespace-nowrap";
</script>

<template>
  <div data-stag class="relative z-1 flex flex-wrap items-center gap-x-3.5 gap-y-2 px-3.5">
    <h2 class="m-0 mr-1 [font-family:var(--font-display)] text-xl leading-[1.45] [font-weight:var(--font-weight-display)]">
      {{ t("workspace.heading") }}
    </h2>
    <span
      v-if="order"
      data-order-line
      class="flex flex-wrap items-center gap-2.5 font-body text-sm leading-[1.35] font-[700] text-text-muted"
    >
      <span
        v-if="order === 'locked'"
        data-order-chip="locked"
        :class="CHIP"
        class="bg-text text-surface"
      >
        <UiIcon
          name="lock"
          size="sm"
          fill
          :weight="600"
        />{{ t("workspace.inOrder.locked") }}
      </span>
      <template v-else>
        <span
          data-order-chip="free"
          :class="CHIP"
          class="bg-surface-sunken text-text"
        >
          <UiIcon
            name="format_list_numbered"
            size="sm"
            fill
            :weight="600"
          />{{ t("workspace.inOrder.chip") }}
        </span>
        {{ t("workspace.inOrder.free") }}
      </template>
    </span>
  </div>
</template>
