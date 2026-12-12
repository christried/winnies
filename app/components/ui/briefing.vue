<script setup lang="ts">
import { briefingParts } from "~/utils/briefing-links";

// A Winnie's Briefing (#766, spec #763; frames 31c–31e, `03-components.md` Part 13, the kit's `.brief`): the Sky badge
// with `assignment`, the title "Briefing" and the toggle pill, then the text with its line breaks and its web addresses
// as links (`briefingParts`), each opening a new tab with `noopener noreferrer` and `open_in_new` after it. The whole
// head is one button with `aria-expanded`: its name is the title, and the pill ("Fold" open, "Read" folded) is only its
// look. Folded, the head alone shows, one line. Nothing else of the text is formatted.
//
// `card` is the Shared View's `briefing-card`, on the Broadcast keyline under the Winnie's head; `panel` is the
// Workspace's `briefing-panel`, the raised panel across the Winnie summary, with the `edit` slot beside the head for its
// pencil. Presentational: the text and whether it is open come in, a press on the head goes out as `toggle`; the fold
// rule is the caller's (`briefingOpen`). The `highlight` slot holds the Shared View's change highlight (B01).
withDefaults(defineProps<{
  /** The Briefing's text, as the Owner wrote it */
  text: string;
  /** Whether the text shows; folded, the head alone */
  open: boolean;
  /** The Shared View's card, or the Workspace's panel inside the summary */
  variant?: "card" | "panel";
}>(), { variant: "card" });

const emit = defineEmits<{
  /** The head was pressed: open it, or fold it */
  toggle: [];
}>();

defineSlots<{
  /** Beside the head: the Workspace's pencil */
  edit?: () => unknown;
  /** The change highlight, laid over the card */
  highlight?: () => unknown;
}>();

const bodyId = useId();
</script>

<template>
  <section
    data-briefing
    :data-folded="open ? undefined : ''"
    :aria-label="$t('briefing.title')"
    class="relative flex flex-col gap-2.5 rounded-[30px] text-text"
    :class="[
      variant === 'card'
        ? ['bg-surface pt-4 pr-4 pl-5 shadow-(--shadow-raised-shared) max-sm:pt-3 max-sm:pr-3 max-sm:pl-3.5', open ? 'pb-[22px] max-sm:pb-[18px]' : 'pb-4 max-sm:pb-3']
        : ['bg-surface-raised pt-3 pr-3 pl-4 shadow-[0_4px_0_-1px_var(--color-border)]', open ? 'pb-[18px]' : 'pb-3'],
    ]"
  >
    <slot name="highlight" />

    <div class="flex items-center gap-1">
      <button
        type="button"
        data-briefing-head
        :aria-expanded="open ? 'true' : 'false'"
        :aria-controls="bodyId"
        class="focus-halo relative flex min-h-12 w-full min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-[24px] border-0 bg-transparent p-0 text-left text-inherit [--focus-radius:24px]"
        @click="emit('toggle')"
      >
        <span aria-hidden="true" class="flex size-11 flex-none items-center justify-center rounded-full bg-ready text-on-accent shadow-[0_4px_0_-1px_var(--color-ready-lip)]">
          <UiIcon name="assignment" fill />
        </span>
        <span class="min-w-0 flex-1 font-display text-[22px]/[1.25] max-sm:text-[20px]">{{ $t("briefing.title") }}</span>
        <span aria-hidden="true" class="inline-flex h-10 flex-none items-center gap-0.5 rounded-pill bg-control pr-2.5 pl-4 font-display text-[15px]/none whitespace-nowrap shadow-[0_4px_0_-1px_var(--color-control-lip)] [--icon-sm:20px]">
          {{ open ? $t("briefing.fold") : $t("briefing.read") }}
          <UiIcon :name="open ? 'expand_less' : 'expand_more'" size="sm" />
        </span>
      </button>
      <slot name="edit" />
    </div>

    <p
      v-show="open"
      :id="bodyId"
      data-briefing-text
      class="m-0 max-w-[72ch] pr-2 pl-14 font-body text-base/[1.6] font-semibold [text-wrap:pretty] [overflow-wrap:anywhere] whitespace-pre-wrap max-sm:px-1 max-sm:text-[15.5px]"
    >
      <!-- A plain part on one line: the text keeps its own blanks and line breaks (`pre-wrap`), the template adds none. -->
      <template v-for="(part, index) in briefingParts(text)" :key="index">
        <a
          v-if="part.kind === 'link'"
          :href="part.href"
          target="_blank"
          rel="noopener noreferrer"
          class="rounded-sm font-extrabold text-link underline decoration-2 underline-offset-3 focus-halo-outline [--icon-sm:16px] hover:text-link-hover"
        >{{ part.text }}<UiIcon
          name="open_in_new"
          size="sm"
          :weight="600"
          class="ml-0.5 align-[-3px]"
        /><span class="sr-only">{{ ` ${$t("briefing.newTab")}` }}</span></a>
        <span v-else>{{ part.text }}</span>
      </template>
    </p>
  </section>
</template>
