<script lang="ts" setup>
// The Shared View's Gone (#443, frame 17j, 03-components.md `gone-state`, the prototype's `gone` section): what a Share
// Link shows once its Winnie is deleted, or when no Winnie ever had that link, in place of the Winnie and never as the
// 404 page. A Mist card with a dashed outline and no lip, the `link_off` disc, the one line "This Winnie doesn't exist
// (anymore)." (#527; the handoff's "Does it? Did it?" are gone), the link that led here and a way to `/`. On show the
// disc jellies, at the prototype's 380 ms; under reduced motion the engine plays none of it, so the disc stands still.
//
// In Minimal (spec #653, frames 26e and 26e-phone, the kit's `gone`) the card's dashed line is 2px at Minimal's corners
// (20px, 16px on a phone), and `link_off` sits in the empty state's sunken circle (`UiEmptyIcon`), which stands still;
// the words, the link and the way home are the same.
const props = defineProps<{
  /** The Share Link that led here, shown in the chip without its scheme. */
  url: string;
}>();

const link = computed(() => props.url.replace(/^https?:\/\//, ""));

const look = useLook();
const m = useWinniesMotion();
const disc = useTemplateRef<HTMLElement>("disc");
const entrance: ReturnType<typeof setTimeout>[] = [];

onMounted(() => {
  if (look.value === "minimal")
    return;
  entrance.push(setTimeout(() => m.jelly("resp", disc.value, 1.2), 380));
});
onBeforeUnmount(() => entrance.forEach(clearTimeout));
</script>

<template>
  <section
    aria-labelledby="shared-gone-title"
    data-gone
    class="relative mt-10 flex flex-col items-center gap-[18px] rounded-(--card-radius) bg-gone-surface px-6 pt-14 pb-[60px] text-center outline-4 -outline-offset-4 outline-gone-border outline-dashed max-sm:mt-0 max-sm:gap-3.5 max-sm:rounded-[30px] max-sm:px-5 max-sm:pt-8 max-sm:pb-8 sm:px-12 minimal:gap-3 minimal:rounded-[20px] minimal:outline-2 minimal:-outline-offset-2 max-sm:minimal:rounded-[16px]"
  >
    <UiEmptyIcon v-if="look === 'minimal'" icon="link_off" />
    <span
      v-else
      ref="disc"
      aria-hidden="true"
      class="flex size-28 items-center justify-center rounded-full bg-surface text-gone-text outline-3 -outline-offset-3 outline-gone-border outline-dashed"
    >
      <UiIcon name="link_off" :style="{ fontSize: '60px' }" />
    </span>
    <h1
      id="shared-gone-title"
      class="m-0 mt-1.5 flex flex-col items-center gap-1 [font-family:var(--font-display)] text-[46px] leading-[1.3] [font-weight:var(--font-weight-display)] [text-wrap:balance] minimal:mt-0 minimal:text-[24px] max-sm:minimal:text-[22px]"
    >
      {{ $t("shared.gone.title") }}
    </h1>
    <p class="m-0 max-w-[560px] text-[19px] leading-[1.55] font-medium [text-wrap:pretty] text-text-muted minimal:text-[16px] minimal:leading-normal minimal:font-normal">
      {{ $t("shared.gone.body") }}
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
      {{ $t("shared.gone.makeYourOwn") }}
    </UiButton>
  </section>
</template>
