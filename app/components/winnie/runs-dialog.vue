<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { Runs } from "#shared/utils/runs";
import { currentRunCard, endedRunCard, runsSubtitle } from "~/utils/runs";

// Runs (spec #698, #736, frame 25g, 03-components.md Part 10 `runs`): the record of a Gauntlet's Runs, newest first. The
// current Run on top, ringed and running; then each ended Run, the newest of them open. With none ended, the sentence
// that no Run has ended yet. The Workspace's and, read-only with "View only" in its subtitle, the Shared View's: it
// changes nothing either way. The settings' wide dialog, its body scrolling; a full sheet on a phone. It only draws: the
// containers load the Runs when it opens.
const props = defineProps<{
  /** The Gauntlet's name. */
  name: string;
  /** Its Runs, once loaded. */
  runs: Runs | null;
  /** Why they could not be loaded. */
  error?: string;
  /** On the Shared View: "View only". */
  viewOnly?: boolean;
}>();

const emit = defineEmits<{
  /** The Runs failed to load and Try again was pressed. */
  retry: [];
}>();

const { t, locale } = useI18n();
const modal = useTemplateRef("modal");

/** Which Runs show their Challenges, by number: the newest ended Run when they load. */
const opened = ref(new Set<number>());
watch(() => props.runs, (runs) => {
  opened.value = new Set(runs?.ended[0]
    ? [runs.ended[0].number]
    : []);
}, { immediate: true });

/**
 * Shows or hides a Run's Challenges.
 * @param run its number
 * @param open whether they show
 */
function toggle(run: number, open: boolean) {
  const next = new Set(opened.value);
  if (open)
    next.add(run);
  else
    next.delete(run);
  opened.value = next;
}

const subtitle = computed(() => props.runs
  ? runsSubtitle(t, { name: props.name, ...props.runs }, props.viewOnly ?? false)
  : props.name);
const current = computed(() => props.runs && currentRunCard(t, props.runs.current, props.runs));
const ended = computed(() => (props.runs?.ended ?? []).map(run => ({
  run,
  words: endedRunCard(t, locale.value as Language, run),
})));

defineExpose({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="t('runs.title')"
    :subtitle="subtitle"
    icon="history"
    size="wide-settings"
    sheet
    :action-label="t('common.close')"
    :busy-label="t('common.close')"
  >
    <div data-runs class="pt-[18px] pb-1.5">
      <p v-if="error" class="m-0 flex flex-col items-center gap-3 px-5 py-6 text-center font-body text-[15px] leading-normal font-semibold text-text-muted">
        <span>{{ error }}</span>
        <UiButton
          variant="secondary"
          icon="refresh"
          @click="emit('retry')"
        >
          {{ t("common.tryAgain") }}
        </UiButton>
      </p>
      <p
        v-else-if="!runs"
        role="status"
        class="m-0 px-5 py-6 text-center font-body text-[15px] leading-normal font-semibold text-text-muted"
      >
        {{ t("runs.loading") }}
      </p>
      <template v-else>
        <ol class="m-0 flex list-none flex-col gap-2.5 p-0">
          <WinnieRunCard
            :number="runs.current.number"
            :words="current!"
            now
            :length="{ accumulatedSeconds: runs.current.seconds, runningSince: runs.current.runningSince }"
            :challenges="runs.current.challenges"
            :open="opened.has(runs.current.number)"
            @update:open="toggle(runs.current.number, $event)"
          />
          <WinnieRunCard
            v-for="{ run, words } in ended"
            :key="run.number"
            :number="run.number"
            :words="words"
            :length="{ accumulatedSeconds: run.seconds, runningSince: null }"
            :challenges="run.challenges"
            :open="opened.has(run.number)"
            @update:open="toggle(run.number, $event)"
          />
        </ol>
        <div
          v-if="runs.ended.length === 0"
          data-runs-empty
          class="flex flex-col items-center gap-2.5 px-5 pt-[26px] pb-[30px] text-center"
        >
          <UiIcon
            name="history"
            class="text-[40px]! text-text-muted"
          />
          <p class="m-0 max-w-[380px] font-body text-[15px] leading-normal font-semibold [text-wrap:pretty] text-text-muted">
            {{ t("runs.empty") }}
          </p>
        </div>
      </template>
    </div>
    <template #actions>
      <UiButton @click="modal?.close()">
        {{ t("common.close") }}
      </UiButton>
    </template>
  </UiModal>
</template>
