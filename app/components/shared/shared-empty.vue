<script setup lang="ts">
// The Shared View's empty state (#436, frame 17h; SharedView.dc.html's `noCh` section): "Nothing to watch yet" in the
// list's place while the Winnie has no Challenges, in a sunken card with a Ready Face that bobs and, on show, jellies
// once (the prototype's 500 ms). It names no Owner (#184, #187). The Workspace's empty list (`ChallengeEmpty`, frame 03)
// is the same card with an action; this one has none, as a Viewer has nothing to add. Presentational: nothing in, nothing
// out. Under reduced motion the engine creates no loop and no jelly, so the Face stands still. In Minimal (spec #653) no
// Face: the empty state's icon (`UiEmptyIcon`, the kit's `empty-ic`) stands still in its place, at Minimal's corners.
const look = useLook();
const m = useWinniesMotion();
const vLoop = useLoopDirective();
const face = useTemplateRef<HTMLElement>("face");
let entrance: ReturnType<typeof setTimeout> | undefined;

onMounted(() => {
  entrance = setTimeout(() => m.jelly("resp", face.value, 1), 500);
});
onBeforeUnmount(() => clearTimeout(entrance));
</script>

<template>
  <div
    data-shared-empty
    class="relative z-1 flex flex-col items-center gap-3.5 rounded-(--card-radius) bg-surface-sunken px-6 pt-12 pb-[52px] text-center shadow-well max-sm:gap-2.5 max-sm:rounded-[30px] max-sm:bg-surface max-sm:px-5 max-sm:pt-6 max-sm:pb-7 max-sm:shadow-(--shadow-raised-shared) sm:px-10 max-sm:minimal:rounded-[16px]"
  >
    <span
      v-if="look === 'kawaii'"
      ref="face"
      v-loop="'bob'"
      class="flex max-sm:[zoom:0.8]"
    >
      <UiFace mood="ready" :size="80" />
    </span>
    <UiEmptyIcon v-else icon="visibility" />
    <h3 class="m-0 mt-1.5 [font-family:var(--font-display)] text-[30px] leading-[1.3] [font-weight:var(--font-weight-display)] max-sm:text-[24px]">
      {{ $t("shared.empty.title") }}
    </h3>
    <p class="m-0 max-w-[560px] text-[19px] leading-[1.55] font-medium [text-wrap:pretty] text-text-muted max-sm:text-[15px] max-sm:font-semibold">
      {{ $t("shared.empty.body") }}
    </p>
  </div>
</template>
