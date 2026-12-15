<!-- app/components/ui/page-controls.vue -->
<script setup lang="ts">
import { listPageNumbers } from "~/utils/list-pages";

// A list's page controls (#824, spec #806 story 24): Back, the page numbers and Next, with "Page 2 of 5", under a list
// in pages. The Profile's Winnies use it first; the admin lists (#832) reuse it with a page-size choice. It holds no
// state: the parent says the page and the count, and hears which page was asked for. The parent leaves it out with a
// single page. The current page is the accent button with `aria-current="page"`; the others are ghost buttons; a gap
// stands where numbers are left out (`listPageNumbers`). Back on the first page and Next on the last are disabled but keep
// their focus, so a press that reaches an end doesn't drop it. "Page x of y" is a polite live region, so a turn is
// heard. Desktop: the count at the left, the buttons at the right, on one line. Phone: Back, the count and Next on the
// first line, the numbers under them. No hand-off frame draws them (`docs/design-deviations.md`).
const props = defineProps<{
  /** The current page, from 1. */
  page: number;
  /** How many pages there are. */
  pageCount: number;
  /** The navigation's accessible name; "Pages" unless given. */
  label?: string;
}>();

const emit = defineEmits<{
  /** A page was asked for: never the current one, never outside 1 to the count. */
  "update:page": [page: number];
}>();

const numbers = computed(() => listPageNumbers(props.page, props.pageCount));

/**
 * Asks for a page, if it is another one within the count.
 * @param page the page asked for, from 1
 */
function go(page: number) {
  if (page !== props.page && page >= 1 && page <= props.pageCount)
    emit("update:page", page);
}
</script>

<template>
  <nav
    data-page-controls
    :aria-label="label ?? $t('ui.pages.label')"
    class="flex flex-wrap items-center justify-end gap-x-2 gap-y-3 max-sm:justify-between"
  >
    <p
      data-page-count
      aria-live="polite"
      class="m-0 mr-auto text-sm leading-[1.3] [font-weight:var(--font-weight-strong)] text-text-muted max-sm:order-2 max-sm:mr-0 max-sm:flex-1 max-sm:text-center"
    >
      {{ $t("ui.pages.count", { page, count: pageCount }) }}
    </p>
    <UiButton
      size="sm"
      icon="arrow_back"
      class="max-sm:order-1"
      :disabled="page <= 1"
      focusable-when-disabled
      @click="go(page - 1)"
    >
      {{ $t("ui.pages.back") }}
    </UiButton>
    <ol class="m-0 flex list-none items-center gap-1 p-0 max-sm:order-4 max-sm:basis-full max-sm:justify-center">
      <li
        v-for="(number, i) in numbers"
        :key="number === 'gap' ? `gap-${i}` : number"
        class="flex"
      >
        <span
          v-if="number === 'gap'"
          data-page-gap
          aria-hidden="true"
          class="px-1 text-sm [font-weight:var(--font-weight-strong)] text-text-muted"
        >…</span>
        <UiButton
          v-else
          size="sm"
          :variant="number === page ? 'primary' : 'ghost'"
          :aria-label="$t('ui.pages.page', { page: number })"
          :aria-current="number === page ? 'page' : undefined"
          @click="go(number)"
        >
          {{ number }}
        </UiButton>
      </li>
    </ol>
    <UiButton
      size="sm"
      trailing-icon="arrow_forward"
      class="max-sm:order-3"
      :disabled="page >= pageCount"
      focusable-when-disabled
      @click="go(page + 1)"
    >
      {{ $t("ui.pages.next") }}
    </UiButton>
  </nav>
</template>
