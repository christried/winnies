<script setup lang="ts">
import type ChallengeRow from "~/components/challenge/challenge-row.vue";
import type WinnieSummary from "~/components/winnie/winnie-summary.vue";
import type { ExampleRunState } from "~/utils/example-run";
import { winniebertMood } from "#shared/utils/mood";
import { exampleWorkspaceCard } from "~/utils/example-run";
import { playWon } from "~/utils/win-motion";

// The example run's Workspace card (#462, frame 19a's `data-wcard`): the Workspace's own summary and Challenge rows,
// fed with the example's state where the Workspace feeds them from its store. It sits in a `<DialectPart>` that speaks
// the Workspace's Dialect, so its tokens and its motion are the Workspace's. It plays what the Workspace's containers
// play around those components: a Won's jelly and fountain (C01) with Winniebert's Cheer, and the rows' travel between
// the Groups (R17). It announces nothing: the Landing has no live region.
const props = defineProps<{
  /** The example's state */
  state: ExampleRunState;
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
</script>

<template>
  <div class="flex flex-col gap-6">
    <WinnieSummary
      ref="summary"
      :name="card.name"
      :created-at="card.createdAt"
      :state="card.state"
      :mood="mood"
      :total="card.total"
      :won="card.won"
      :challenge-count="card.challengeCount"
      :running-count="card.runningCount"
    />
    <ul
      ref="list"
      aria-label="Challenges"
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
        >
          <template v-if="challenge.target > 0" #counter>
            <UiCounter
              :value="challenge.count"
              :target="challenge.target"
              :subject="challenge.game"
            />
          </template>
        </ChallengeRow>
      </li>
    </ul>
  </div>
</template>
