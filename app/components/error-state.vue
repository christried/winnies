<script lang="ts" setup>
// The error card of frames 16a and 16b, in the page's language (#402, 03-components.md `error-page`, the prototype's `is404` and `is500`
// sections): the 404 with the requested path, and the 500 with its ref and Try again. One drawing for the error page
// (`app/error.vue`) and for a failed load of the Workspace (`app/pages/index.vue`), which shows the 500 in its body.
// The 404 draws "4·4" with Winniebert, Ready, as the zero; the 500 draws him Sweating, without his headband (#410). The
// page does not read the Winnies store, so his Mood is fixed. On show the 404's numerals wave and the 500's Winniebert
// shakes (the prototype's `m.wave` after 380 ms and `m.shake` after 520 ms). The 500 gives him no beat wrapper, so he
// breathes and does not beat with the clock. Below `sm` the "4·4" is zoomed to 70 %: at the handoff's sizes it is wider
// than a 390 px phone, and the phone floor allows no sideways scroll (spec #384).
// In Minimal (spec #653, #719, frames 26f and 26f-phone) there is no Winniebert and no entrance: the 404's code, "404" in
// small muted letters, and the 500's error chip take his place above the heading, which is the kit's `empty` heading at
// 24px. The words, the path and the actions stay Kawaii's.
const props = withDefaults(defineProps<{
  /** The 404 (`not-found`) or the 500 (`server`). */
  kind: "not-found" | "server";
  /** The path that was asked for, without its query: the 404's chip, and what Report an issue fills in on the 500. */
  path: string;
  /** The server's ref of a 500; null for an error the browser met on its own. */
  errorRef?: string | null;
  /** Whether an Owner is signed in: the 404's button goes to their Workspace, or to the winnies home. */
  signedIn?: boolean;
  /** Try again is under way. */
  retrying?: boolean;
}>(), {
  errorRef: null,
  signedIn: false,
  retrying: false,
});

defineEmits<{
  /** Try again was pressed. */
  retry: [];
}>();

/** What the 404's two numerals share: Mochiy at 170px. Each has its own tilt, colour and lip. */
const NUMERAL = "inline-block [font-family:var(--font-display)] text-[170px] leading-[1.2] [font-weight:var(--font-weight-display)]";

/** The shape of the path's or the error's chip. */
const CHIP = "flex h-11 max-w-full items-center gap-2 rounded-[22px] pr-[18px] pl-3.5 text-[15px] [font-weight:var(--font-weight-strong)] minimal:rounded-pill";

const notFound = computed(() => props.kind === "not-found");
const { t } = useI18n();
const look = useLook();
const label = computed(() => notFound.value
  ? props.path
  : props.errorRef
    ? t("errorPage.server.label", { ref: props.errorRef })
    : t("errorPage.server.labelWithoutRef"));

const m = useWinniesMotion();
const vLoop = useLoopDirective();
const numerals = useTemplateRef<HTMLElement>("numerals");
const shaker = useTemplateRef<HTMLElement>("shaker");
let entrance: ReturnType<typeof setTimeout> | undefined;
onMounted(() => {
  if (look.value === "minimal")
    return;
  entrance = notFound.value
    ? setTimeout(() => m.wave(numerals.value?.querySelectorAll("[data-dg]") ?? [], 2.4), 380)
    : setTimeout(() => m.shake(shaker.value), 520);
});
onBeforeUnmount(() => clearTimeout(entrance));
const reportHref = computed(() => notFound.value
  ? REPORT_ISSUE_URL
  : reportIssueUrl({ ref: props.errorRef, path: props.path }));
</script>

<template>
  <section
    aria-labelledby="error-state-title"
    class="relative flex flex-col items-center gap-4 rounded-(--card-radius) bg-surface px-6 pb-[52px] text-center shadow-raised-lg sm:px-10 minimal:gap-3.5 minimal:py-12"
    :class="notFound ? 'pt-9' : 'pt-[52px]'"
  >
    <template v-if="look === 'minimal'">
      <span
        v-if="notFound"
        data-error-code
        aria-hidden="true"
        class="text-[15px] leading-none font-medium tracking-[.08em] text-text-muted"
      >404</span>
      <span
        v-else
        data-error-chip
        :class="CHIP"
        class="bg-danger-surface text-danger-text shadow-[inset_0_0_0_1px_var(--color-danger)]"
      >
        <UiIcon
          name="error"
          fill
          size="md"
          class="text-danger-text"
        />
        <span class="min-w-0 truncate">{{ label }}</span>
      </span>
    </template>
    <div
      v-else-if="notFound"
      ref="numerals"
      aria-hidden="true"
      data-error-numerals
      class="relative flex items-center justify-center gap-5 max-sm:[zoom:0.7]"
    >
      <span
        data-dg
        class="inline-block origin-bottom"
      >
        <span v-loop="{ name: 'bob', delay: 0 }" class="inline-block">
          <span
            data-numeral
            :class="NUMERAL"
            class="-rotate-6 text-accent [text-shadow:0_3px_0_var(--color-accent-lip),0_6px_0_var(--color-accent-lip),0_10px_0_var(--color-accent-lip),0_18px_22px_rgba(0,0,0,.18)]"
          >4</span>
        </span>
      </span>
      <span
        data-dg
        class="mt-[30px] inline-block origin-bottom"
      >
        <UiWinniebert mood="ready" :size="150" />
      </span>
      <span
        data-dg
        class="inline-block origin-bottom"
      >
        <span v-loop="{ name: 'bob', delay: 1300 }" class="inline-block">
          <span
            data-numeral
            :class="NUMERAL"
            class="rotate-5 text-pinned [text-shadow:0_3px_0_var(--color-pinned-lip),0_6px_0_var(--color-pinned-lip),0_10px_0_var(--color-pinned-lip),0_18px_22px_rgba(0,0,0,.18)]"
          >4</span>
        </span>
      </span>
    </div>
    <div
      v-else
      ref="shaker"
      class="relative mb-2.5"
    >
      <UiWinniebert
        mood="sweating"
        :size="170"
        :headband="false"
        :beat="false"
      />
    </div>
    <h1
      id="error-state-title"
      class="m-0 [font-family:var(--font-display)] text-[44px] leading-[1.25] [font-weight:var(--font-weight-display)] [text-wrap:balance] minimal:text-[24px] minimal:tracking-[-.01em]"
    >
      {{ notFound ? $t("errorPage.notFound.title") : $t("errorPage.server.title") }}
    </h1>
    <p class="m-0 max-w-[580px] text-lg leading-[1.55] font-medium [text-wrap:pretty] text-text-muted minimal:max-w-[420px] minimal:text-base minimal:font-normal">
      <template v-if="notFound">
        {{ $t("errorPage.notFound.line") }}
      </template>
      <template v-else>
        {{ $t("errorPage.server.line") }}
      </template>
    </p>

    <span
      v-if="notFound || look === 'kawaii'"
      :class="CHIP"
      class="bg-surface-sunken shadow-well"
    >
      <UiIcon
        :name="notFound ? 'link_off' : 'error'"
        :fill="!notFound"
        size="md"
        :class="notFound ? 'text-gone-text' : 'text-danger-text'"
      />
      <span class="min-w-0 truncate">{{ label }}</span>
    </span>

    <div class="mt-2.5 flex flex-wrap justify-center gap-3">
      <UiButton
        v-if="notFound"
        variant="primary"
        icon="arrow_back"
        href="/"
      >
        {{ signedIn ? $t("errorPage.notFound.goToMyWinnies") : $t("errorPage.notFound.winniesHome") }}
      </UiButton>
      <UiButton
        v-else
        variant="primary"
        icon="refresh"
        :busy="retrying"
        :busy-label="$t('errorPage.server.tryingAgain')"
        @click="$emit('retry')"
      >
        {{ $t("errorPage.server.tryAgain") }}
      </UiButton>
      <UiButton
        icon="bug_report"
        :href="reportHref"
        target="_blank"
        rel="noopener"
      >
        {{ $t("errorPage.reportIssue") }}
      </UiButton>
    </div>
  </section>
</template>
