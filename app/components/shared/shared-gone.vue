<script lang="ts" setup>
// The Shared View's Gone (#443, frame 17j, 03-components.md `gone-state`, the prototype's `gone` section): what a Share
// Link shows once its Winnie is deleted, or when no Winnie ever had that link, in place of the Winnie and never as the
// 404 page. A Mist card with a dashed outline and no lip, the `link_off` disc, the three lines of A6 (#187), the link
// that led here and a way to `/`. On show the disc jellies and "Does it?" and "Did it?" hop in turn, at the prototype's
// 380, 760 and 1180 ms; under reduced motion the engine plays none of it, so the lines stand still.
const props = defineProps<{
  /** The Share Link that led here, shown in the chip without its scheme. */
  url: string;
}>();

const link = computed(() => props.url.replace(/^https?:\/\//, ""));

const m = useWinniesMotion();
const disc = useTemplateRef<HTMLElement>("disc");
const doesIt = useTemplateRef<HTMLElement>("doesIt");
const didIt = useTemplateRef<HTMLElement>("didIt");
const entrance: ReturnType<typeof setTimeout>[] = [];

/**
 * One line's hop: the prototype's wave, stronger than a timer digit's.
 * @param line "Does it?" or "Did it?"
 */
function hop(line: HTMLElement | null) {
  if (line)
    m.wave([line], 1.8);
}

onMounted(() => {
  entrance.push(
    setTimeout(() => m.jelly("resp", disc.value, 1.2), 380),
    setTimeout(hop, 760, doesIt.value),
    setTimeout(hop, 1180, didIt.value),
  );
});
onBeforeUnmount(() => entrance.forEach(clearTimeout));
</script>

<template>
  <section
    aria-labelledby="shared-gone-title"
    data-gone
    class="relative mt-10 flex flex-col items-center gap-[18px] rounded-(--card-radius) bg-gone-surface px-6 pt-14 pb-[60px] text-center outline-4 -outline-offset-4 outline-gone-border outline-dashed sm:px-12"
  >
    <span
      ref="disc"
      aria-hidden="true"
      class="flex size-28 items-center justify-center rounded-full bg-surface text-gone-text outline-3 -outline-offset-3 outline-gone-border outline-dashed"
    >
      <UiIcon name="link_off" :style="{ fontSize: '60px' }" />
    </span>
    <h1
      id="shared-gone-title"
      class="m-0 mt-1.5 flex flex-col items-center gap-1 [font-family:var(--font-display)] text-[46px] leading-[1.3] [font-weight:var(--font-weight-display)] [text-wrap:balance]"
    >
      <span>This Winnie doesn’t exist.</span>{{ " " }}
      <span class="flex flex-wrap justify-center gap-x-[18px] text-gone-text">
        <span
          ref="doesIt"
          data-gone-hop
          class="inline-block"
        >Does it?</span>{{ " " }}
        <span
          ref="didIt"
          data-gone-hop
          class="inline-block"
        >Did it?</span>
      </span>
    </h1>
    <p class="m-0 max-w-[560px] text-[19px] leading-[1.55] font-medium [text-wrap:pretty] text-text-muted">
      The link may have been deleted by its Owner.
    </p>
    <span
      class="flex h-[46px] max-w-full items-center gap-2 rounded-[23px] bg-surface-sunken pr-5 pl-3.5 text-base [font-weight:var(--font-weight-strong)] shadow-well"
    >
      <UiIcon
        name="link_off"
        size="md"
        class="text-gone-text"
      />
      <span class="min-w-0 truncate">{{ link }}</span>
    </span>
    <UiButton
      variant="primary"
      icon="add"
      href="/"
      class="mt-2.5"
    >
      Make your own Winnie
    </UiButton>
  </section>
</template>
