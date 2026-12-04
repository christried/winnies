<script lang="ts" setup>
// The Changelog's own failure state (#467, frame CL-b, #190): the card the page shows in place of its hero and releases
// when the content cannot be loaded at run time, as on a client-side navigation while offline. "4 · Winniebert · 4"
// with him Sweating, "Changelog not found", Try again and Back to winnies. Try again really loads again (the page's
// `refresh`); there is no staged failure, no file-name chip and no link to release notes on GitHub. Each failed Try
// again shows "Still nothing…" and shakes the card (the engine's `m.shake`, R33) while Winniebert jellies; under reduced
// motion the line shows without the motion. On show the numerals wave, as the prototype's intro does after 380 ms.
// Below `sm` the numerals are zoomed to 60 %: at the handoff's 190px they are wider than a 390 px phone.
const props = withDefaults(defineProps<{
  /** Try again is under way. */
  retrying?: boolean;
  /** How many Try agains have failed: from the first, the card says "Still nothing…" and shakes at each new one. */
  failedRetries?: number;
}>(), {
  retrying: false,
  failedRetries: 0,
});

defineEmits<{
  /** Try again was pressed. */
  retry: [];
}>();

/** What the two numerals share: Mochiy at 190px. Each has its own tilt, colour and lip. */
const NUMERAL = "inline-block [font-family:var(--font-display)] text-[190px] leading-[1.2] [font-weight:var(--font-weight-display)]";

const m = useWinniesMotion();
const vLoop = useLoopDirective();
const card = useTemplateRef<HTMLElement>("card");
const numerals = useTemplateRef<HTMLElement>("numerals");
const mascot = useTemplateRef<HTMLElement>("mascot");

let entrance: ReturnType<typeof setTimeout> | undefined;
onMounted(() => {
  entrance = setTimeout(() => m.wave(numerals.value?.querySelectorAll("[data-dg]") ?? [], 2.4), 380);
});
onBeforeUnmount(() => clearTimeout(entrance));

watch(() => props.failedRetries, (failed, before) => {
  if (failed <= before)
    return;
  m.shake(card.value);
  m.jelly("resp", mascot.value, 0.7);
}, { flush: "post" });
</script>

<template>
  <main class="flex min-w-0 flex-col px-6 pt-[72px] pb-10 max-sm:px-0 max-sm:pt-10">
    <section
      ref="card"
      aria-labelledby="changelog-failure-title"
      data-changelog-failure
      class="relative mx-auto box-border flex w-full max-w-[1000px] flex-col items-center gap-[18px] rounded-(--card-radius) bg-surface px-14 pt-11 pb-14 text-center shadow-raised-lg max-sm:px-6"
    >
      <div
        ref="numerals"
        aria-hidden="true"
        class="relative flex items-center justify-center gap-[22px] max-sm:[zoom:0.6]"
      >
        <span data-dg class="inline-block origin-bottom">
          <span v-loop="{ name: 'bob', delay: 0 }" class="inline-block">
            <span
              :class="NUMERAL"
              class="-rotate-6 text-accent [text-shadow:0_4px_0_var(--color-accent-lip),0_8px_0_var(--color-accent-lip),0_13px_0_var(--color-accent-lip),0_22px_26px_rgba(0,0,0,.18)]"
            >4</span>
          </span>
        </span>
        <span data-dg class="mt-[34px] inline-block origin-bottom">
          <span ref="mascot" class="inline-block origin-bottom">
            <UiWinniebert
              mood="sweating"
              :size="170"
              :headband="false"
              :beat="false"
            />
          </span>
        </span>
        <span data-dg class="inline-block origin-bottom">
          <span v-loop="{ name: 'bob', delay: 1300 }" class="inline-block">
            <span
              :class="NUMERAL"
              class="rotate-5 text-pinned [text-shadow:0_4px_0_var(--color-pinned-lip),0_8px_0_var(--color-pinned-lip),0_13px_0_var(--color-pinned-lip),0_22px_26px_rgba(0,0,0,.18)]"
            >4</span>
          </span>
        </span>
      </div>

      <h1
        id="changelog-failure-title"
        class="m-0 [font-family:var(--font-display)] text-[54px] leading-[1.25] [font-weight:var(--font-weight-display)] [text-wrap:balance] max-sm:text-[40px]"
      >
        Changelog not found
      </h1>
      <p class="m-0 max-w-[620px] text-[19px] leading-[1.6] [font-weight:var(--font-weight-body)] [text-wrap:pretty] text-text-muted">
        We went to fetch the release notes and came back empty-handed. The file moved, the server sneezed, or it’s hiding
        in a Dark Souls III boss room and refuses to come out.
      </p>

      <div class="mt-3 flex flex-wrap justify-center gap-3.5">
        <UiButton
          variant="primary"
          size="lg"
          icon="refresh"
          :busy="retrying"
          busy-label="Looking again…"
          @click="$emit('retry')"
        >
          Try again
        </UiButton>
        <UiButton
          size="lg"
          icon="arrow_back"
          href="/"
        >
          Back to winnies
        </UiButton>
      </div>

      <div role="status">
        <p
          v-if="failedRetries > 0"
          class="m-0 flex items-center gap-2 rounded-[22px] bg-danger-surface py-2.5 pr-[18px] pl-3 text-base leading-[1.4] [font-weight:var(--font-weight-heavy)] text-danger-text"
        >
          <UiIcon
            name="error"
            fill
            size="md"
          />Still nothing…
        </p>
      </div>
    </section>
  </main>
</template>
