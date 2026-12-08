<script setup lang="ts">
import type ChallengeRow from "~/components/challenge/challenge-row.vue";
import type WinnieSummary from "~/components/winnie/winnie-summary.vue";
import type { ExampleChange, ExampleRunState } from "~/utils/example-run";
import { winniebertMood } from "#shared/utils/mood";
import { playCompleteBurst } from "~/utils/complete-burst";
import { exampleCelebrates, exampleWorkspaceCard } from "~/utils/example-run";
import { playWon } from "~/utils/win-motion";

// The example run's Workspace card (#462, frame 19a's `data-wcard`): the Workspace's own summary and Challenge rows,
// fed with the example's state where the Workspace feeds them from its store. It sits in a `<DialectPart>` that speaks
// the Workspace's Dialect, so its tokens and its motion are the Workspace's. It plays what the Workspace's containers
// play around those components: a Won's jelly and fountain (C01) with Winniebert's Cheer, the rows' travel between
// the Groups (R17), and the round's first Complete (C02, #608): Winniebert's double jump and burst, the confetti from the
// part's own particle layer and the progress flash. It has no Complete area to unfurl. It announces nothing: the Landing
// has no live region.
//
// Its toggles are the visitor's (#463): a Challenge's play and Win toggles, its Counter, and Start or Pause Winnie each
// ask for a change (`drive`), which the example's state takes as the script's steps are taken. Nothing else in the card is
// a control: the summary's name is a plain heading with no rename and the rows have no grip and no edit card
// (`toggles-only`).
const props = defineProps<{
  /** The example's state */
  state: ExampleRunState;
}>();

const emit = defineEmits<{
  /** A toggle was pressed: the change it asks for */
  drive: [change: ExampleChange];
}>();

const m = useWinniesMotion();
const clock = useSurfaceClock();

const card = computed(() => exampleWorkspaceCard(props.state));
const mood = computed(() => winniebertMood(props.state.winnie, clock.now.value));

const summary = useTemplateRef<InstanceType<typeof WinnieSummary>>("summary");
const list = useTemplateRef<HTMLElement>("list");
const rows = new Map<string, InstanceType<typeof ChallengeRow>>();

/**
 * Keeps a row's component by its Challenge, for the Won's moment.
 * @param id the Challenge's id
 * @param row the row's component, or null when it unmounts
 */
function keep(id: string, row: unknown) {
  if (row)
    rows.set(id, row as InstanceType<typeof ChallengeRow>);
  else
    rows.delete(id);
}

useRowTravel({
  list: () => card.value.challenges,
  rows: () => [
    ...list.value?.querySelectorAll<HTMLElement>("[data-row]") ?? [],
  ].map(el => [el.dataset.row!, el]),
  announce: () => {},
});

// C01 on every new Won, before the list shows it: the row's parts are still where they were. The example's state is
// one for all three parts, so the Won is not held back for the jelly as the Workspace holds it for its request.
const wonIds = computed(() => card.value.challenges.filter(challenge => challenge.status === "won").map(challenge => challenge.id));
watch(wonIds, (now, before) => {
  const fresh = now.filter(id => !before.includes(id));
  // A reset wins nothing.
  if (!fresh.length)
    return;
  for (const id of fresh) {
    const row = rows.get(id);
    void playWon(m, row?.mid ?? null, row?.faceEl ?? null);
  }
  void summary.value?.cheer();
});

// C02 on the round's first Complete (`exampleCelebrates`), whether the script's last Won or the visitor's own made it, as
// the Workspace plays it: after the Won's C01 and the rows' travel. A reset or an un-win during the wait stops it. After
// the render, so the summary shows Complete. Under reduced motion it creates nothing and only the faces change.
watch(() => props.state, (now, before) => {
  if (!exampleCelebrates(before, now))
    return;
  void playCompleteBurst(m, {
    area: null,
    celebrate: () => summary.value?.celebrate(),
    shown: () => card.value.state === "complete",
  });
}, { flush: "post" });

/**
 * The list's rows, as S06 moves them.
 * @returns their elements, in the list's order
 */
function rowEls() {
  return [
    ...list.value?.querySelectorAll<HTMLElement>("[data-row]") ?? [],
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
  <div class="flex flex-col gap-6">
    <WinnieSummary
      ref="summary"
      :name="card.name"
      :state="card.state"
      :mood="mood"
      :total="card.total"
      :won="card.won"
      :challenge-count="card.challengeCount"
      toggles-only
      @toggle="emit('drive', { kind: card.state === 'running' ? 'pause-winnie' : 'start-winnie' })"
    />
    <ul
      ref="list"
      :aria-label="$t('workspace.heading')"
      class="relative m-0 flex list-none flex-col gap-(--row-gap) p-0"
    >
      <li
        v-for="challenge in card.challenges"
        :key="challenge.id"
        :data-row="challenge.id"
        class="relative"
      >
        <ChallengeRow
          :ref="row => keep(challenge.id, row)"
          :challenge="challenge"
          :winnie-state="card.state"
          toggles-only
          @play="emit('drive', { kind: $event ? 'start' : 'pause', id: challenge.id })"
          @win="emit('drive', { kind: $event ? 'win' : 'unwin', id: challenge.id })"
        >
          <template v-if="challenge.target > 0" #counter>
            <UiCounter
              :value="challenge.count"
              :target="challenge.target"
              :subject="challenge.game"
              @step="emit('drive', { kind: 'count', id: challenge.id, by: $event })"
              @set="emit('drive', { kind: 'count', id: challenge.id, by: $event - challenge.count })"
            />
          </template>
        </ChallengeRow>
      </li>
    </ul>
  </div>
</template>
