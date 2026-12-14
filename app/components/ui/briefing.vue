<script setup lang="ts">
import { briefingParts } from "~/utils/briefing-links";

// A Winnie's Briefing (#766, spec #763; frames 31c–31e, `03-components.md` Part 13, the kit's `.brief`): the Sky badge
// with `assignment`, the title "Briefing" and the toggle pill, then the text with its line breaks and its web addresses
// as links (`briefingParts`), each opening a new tab with `noopener noreferrer` and `open_in_new` after it. The whole
// head is one button with `aria-expanded`: its name is the title, and the pill ("Collapse" open, "Expand" folded) is only its
// look. Folded, the head alone shows, one line. Nothing else of the text is formatted.
//
// `card` is the Shared View's `briefing-card`, on the Broadcast keyline under the Winnie's head; `panel` is the
// Workspace's `briefing-panel`, the raised panel across the Winnie summary, with the `edit` slot beside the head for its
// pencil. Presentational: the text and whether it is open come in, a press on the head goes out as `toggle`; the fold
// rule is the caller's (`briefingOpen`). The `highlight` slot holds the Shared View's change highlight (B01).
//
// Its motion (04-motion-and-sound.md Part 13), the engine's and none of it under reduced motion: on a change of `open`
// the text's wrapper eases its height open or shut (`m.disclose`), the chevron turns 180° (`m.chevronTurn`) and the
// pill's word swaps at the midpoint. Folding, the text stays until it has eased shut. The gap above the text and the
// open card's taller bottom are padding of a part inside the wrapper (the wrapper has none, so its height can reach 0),
// so they ease with it.
const props = withDefaults(defineProps<{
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

const m = useWinniesMotion();
const body = useTemplateRef<HTMLElement>("body");
const chevron = useTemplateRef<HTMLElement>("chevron");
// Whether the text's wrapper shows: while it eases shut too. And the pill's word, which swaps halfway.
const shown = ref(props.open);
const word = ref(props.open);
let turns = 0;

watch(() => props.open, async (open) => {
  const id = ++turns;
  const el = body.value;
  // An ease cut short starts the next one from where it was.
  const from = shown.value && el
    ? el.getBoundingClientRect().height
    : 0;
  el?.getAnimations().forEach(a => a.cancel());
  shown.value = true;
  await nextTick();
  if (id !== turns)
    return;
  const to = open
    ? body.value?.getBoundingClientRect().height ?? 0
    : 0;
  if (body.value)
    body.value.style.overflow = "hidden";
  const ease = m.disclose(body.value, from, to);
  m.chevronTurn(chevron.value, open
    ? -180
    : 180);
  if (!ease) {
    word.value = open;
    shown.value = open;
  }
  else {
    void m.wait(m.T().D.base / 2).then(() => {
      if (id === turns)
        word.value = open;
    });
  }
  await m.done(ease);
  if (id !== turns)
    return;
  if (body.value)
    body.value.style.overflow = "";
  shown.value = open;
});
</script>

<template>
  <section
    data-briefing
    :data-folded="open ? undefined : ''"
    :aria-label="$t('briefing.title')"
    class="relative flex flex-col rounded-[30px] text-text"
    :class="variant === 'card'
      ? 'bg-surface pt-4 pr-4 pb-4 pl-5 shadow-(--shadow-raised-shared) max-sm:pt-3 max-sm:pr-3 max-sm:pb-3 max-sm:pl-3.5'
      : 'bg-surface-raised pt-3 pr-3 pb-3 pl-4 shadow-[0_4px_0_-1px_var(--color-border)]'"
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
          {{ word ? $t("briefing.collapse") : $t("briefing.expand") }}
          <span
            ref="chevron"
            data-briefing-chevron
            class="inline-flex"
            :class="open && 'rotate-180'"
          >
            <UiIcon name="expand_more" size="sm" />
          </span>
        </span>
      </button>
      <slot name="edit" />
    </div>

    <!-- The wrapper has no padding of its own: a height of 0 on a border-box with padding stops at the padding, and the
         last frames of a fold would jump when `display: none` took it away. The gap above the text (10px) and the open
         card's taller bottom (6px more) are the inner part's, so the wrapper's height ease carries them. -->
    <div
      v-show="shown"
      ref="body"
      data-briefing-body
    >
      <div class="pt-2.5 pb-1.5">
        <p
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
      </div>
    </div>
  </section>
</template>
