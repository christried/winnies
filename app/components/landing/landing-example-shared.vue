<script setup lang="ts">
import type SharedSummary from "~/components/shared/shared-summary.vue";
import type { ExampleRunState } from "~/utils/example-run";
import { winniebertMood } from "#shared/utils/mood";
import { exampleCelebrates, exampleSharedView } from "~/utils/example-run";
import { sharedSummary } from "~/utils/shared-view";

// The example run's Shared View part (#462, frame 19a's Shared View frame): the Shared View's own summary and read-only
// rows, fed with the example's state where the Shared View feeds them a snapshot of the poll. Each new state is
// compared with the one before as a new snapshot is (`useSharedChanges`), so a changed row gets its gold ring and chip
// and travels to its Group (B01). It sits in a `<DialectPart>` that speaks Broadcast. Not the whole `SharedView`: that
// one brings the header with its own theme popover and Copy link, and the example has neither (#191). Winniebert sits in
// its summary as on the Shared View (#537), in the Mood of the Workspace card's, but no button: the part is hidden and
// inert. While it is open, the round's first Complete plays the Shared View's C05 (#608): the confetti from the part's
// own particle layer, and the summary's gold ring, waving digits and progress flash. The part has no Complete card to
// unfurl. Opened after the Complete, it shows the resting Complete.
const props = defineProps<{
  /** The example's state */
  state: ExampleRunState;
}>();

const winnie = computed(() => exampleSharedView(props.state));
const summary = computed(() => sharedSummary(winnie.value));
const clock = useSurfaceClock();
const mood = computed(() => winniebertMood(winnie.value, clock.now.value));
const total = computed(() => ({
  accumulatedSeconds: winnie.value.totalAccumulatedSeconds,
  runningSince: winnie.value.totalRunningSince,
}));

const root = useTemplateRef<HTMLElement>("root");
const { highlights, chipOf, faded } = useSharedChanges({
  winnie: () => winnie.value,
  root: () => root.value,
});

const m = useWinniesMotion();
const summaryPart = useTemplateRef<InstanceType<typeof SharedSummary>>("summaryPart");

// After the render that shows the Complete, as the Shared View's page plays it. Under reduced motion it creates nothing.
watch(() => props.state, (now, before) => {
  if (!exampleCelebrates(before, now))
    return;
  m.rain("cel");
  summaryPart.value?.celebrate();
}, { flush: "post" });

/**
 * The list's rows, as S06 moves them.
 * @returns their elements, in the list's order
 */
function rowEls() {
  return [
    ...root.value?.querySelectorAll<HTMLElement>("[data-row]") ?? [],
  ];
}

defineExpose({
  /**
   * S06's first half: the rows leave.
   * @returns when they are gone
   */
  leave: () => m.stagOut(rowEls()),
  /** S06's second half: the rows come back. */
  enter: () => {
    m.stagIn(rowEls());
  },
});
</script>

<template>
  <div ref="root" class="flex flex-col gap-6">
    <SharedSummary
      ref="summaryPart"
      :name="winnie.name"
      :state="summary.state"
      :total="total"
      :won="summary.won"
      :challenge-count="summary.count"
      :mood="mood"
      :boopable="false"
    />
    <ul
      :aria-label="$t('shared.list.heading')"
      class="relative z-1 m-0 flex list-none flex-col gap-[26px] p-0"
    >
      <li
        v-for="challenge in winnie.challenges"
        :key="challenge.id"
        :data-row="challenge.id"
      >
        <SharedChallengeRow
          :challenge="challenge"
          :winnie-state="summary.state"
        >
          <template #highlight>
            <SharedHighlight
              v-if="highlights[challenge.id]"
              :key="highlights[challenge.id]!.key"
              :chip="chipOf(challenge.id)"
              @done="faded(challenge.id, highlights[challenge.id]!.key)"
            />
          </template>
        </SharedChallengeRow>
      </li>
    </ul>
  </div>
</template>
