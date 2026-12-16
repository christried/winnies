<script setup lang="ts">
import { pageNumbers } from "~/utils/pages";

// The controls under a list in pages (#824, spec #806 story 24): Back, the page numbers, Next, and "Page 2 of 5". The
// Profile's Winnies use it first; the admin panel's lists follow with their own page sizes (#832). The caller holds the
// page (in the address) and shows the controls only when there is more than one page. Past seven pages the numbers keep
// seven places, gaps for the pages left out, so the controls keep their width (`pageNumbers`). Back and Next stay
// focusable at the ends, so a press on Next to the last page leaves the focus where it was. The hand-off draws no page
// controls: they are built from the kit (`docs/design-deviations.md`). Desktop: Back, the numbers and Next on one line,
// "Page 2 of 5" under them. Phone: the numbers on a line of their own, then Back and Next at the line's two ends, then
// "Page 2 of 5".
const props = defineProps<{
  /** The page shown, the first being 1. */
  page: number;
  /** How many pages there are. */
  pageCount: number;
  /** The accessible name of the controls, which says whose pages they are, such as "Pages of your Winnies". */
  label: string;
}>();

const emit = defineEmits<{
  /** A page was asked for: always another one, between 1 and `pageCount`. */
  "update:page": [page: number];
}>();

const places = computed(() => pageNumbers(props.page, props.pageCount));

/**
 * Asks for a page, unless it is the one shown or outside the pages.
 * @param page the page asked for, the first being 1
 */
function go(page: number) {
  if (page !== props.page && page >= 1 && page <= props.pageCount)
    emit("update:page", page);
}
</script>

<template>
  <nav
    data-page-controls
    :aria-label="label"
    class="flex flex-wrap items-center justify-center gap-x-3 gap-y-3 max-sm:justify-between"
  >
    <UiButton
      data-page-back
      class="max-sm:order-1"
      size="sm"
      icon="arrow_back"
      :disabled="page <= 1"
      focusable-when-disabled
      @click="go(page - 1)"
    >
      {{ $t("common.pages.back") }}
    </UiButton>
    <ol class="m-0 flex list-none items-center gap-1 p-0 max-sm:order-first max-sm:basis-full max-sm:justify-center">
      <li
        v-for="(place, i) in places"
        :key="place === 'gap' ? `gap-${i}` : place"
        class="flex"
      >
        <span
          v-if="place === 'gap'"
          data-page-gap
          aria-hidden="true"
          class="inline-flex size-(--icon-btn-sm) items-center justify-center text-text-muted"
        >…</span>
        <UiButton
          v-else
          data-page-number
          size="sm"
          icon-only
          :variant="place === page ? 'primary' : 'ghost'"
          :aria-label="$t('common.pages.page', { page: place })"
          :aria-current="place === page ? 'page' : undefined"
          @click="go(place)"
        >
          {{ place }}
        </UiButton>
      </li>
    </ol>
    <UiButton
      data-page-next
      class="max-sm:order-3"
      size="sm"
      trailing-icon="arrow_forward"
      :disabled="page >= pageCount"
      focusable-when-disabled
      @click="go(page + 1)"
    >
      {{ $t("common.pages.next") }}
    </UiButton>
    <p
      data-page-position
      class="m-0 basis-full text-center text-sm leading-[1.3] [font-weight:var(--font-weight-strong)] text-text-muted max-sm:order-4"
    >
      {{ $t("common.pages.position", { page, count: pageCount }) }}
    </p>
  </nav>
</template>
