<script setup lang="ts">
import type { WinnieWithChallenges } from "~/stores/winnies";
import type { CopySourceFacts } from "~/utils/play-myself-prompt";
import { duplicateDialog } from "~/utils/duplicate-winnie";

// The container of the Duplicate dialog (#508): the Copy dialog that Play this myself! draws, in its Workspace form, for
// the shown Winnie. The Winnie's menu (Duplicate) and the Complete area ("Run it again") each open it through `open()`;
// it makes the Copy under the typed name, adds and selects it, closes, and hands the Copy to the caller, whose toast
// says so. A Quota's refusal and a failed request stay in the dialog, in Duplicate's words.

const emit = defineEmits<{
  /** The Copy is made, added and selected, and the dialog closes: the caller's toast speaks. */
  duplicated: [copy: WinnieWithChallenges];
}>();

const winnieStore = useWinnieStore();
const { currentWinnie, challenges } = storeToRefs(winnieStore);
const clock = useSurfaceClock();
const { t } = useI18n();
const modal = useTemplateRef("modal");

// Read once on open: the Winnie the dialog copies, its name, and its Briefing and the counts of "Comes with you".
const winnieId = ref("");
const winnieName = ref("");
const source = ref<CopySourceFacts>({ briefing: null, challenges: [] });
let made: WinnieWithChallenges | null = null;

const dialog = duplicateDialog({
  t,
  copy: async (name) => {
    const copy = await $fetch(`/api/winnies/${winnieId.value}/duplicate`, {
      method: "POST",
      body: { name },
    });
    made = copy;
    return { id: copy.id, name: copy.name, challengeCount: copy.challenges.length };
  },
  now: () => clock.now.value,
  made: () => {
    if (!made)
      return;
    winnieStore.addDuplicate(made);
    modal.value?.close();
    emit("duplicated", made);
  },
  failureMessage: thrown => apiErrorMessage(thrown, t),
});

defineExpose({
  /** Opens the dialog for the shown Winnie, its name prefilled as "{name} (copy)". */
  open: () => {
    const winnie = currentWinnie.value;
    if (!winnie)
      return;
    winnieId.value = winnie.id;
    winnieName.value = winnie.name;
    source.value = {
      briefing: winnie.briefing,
      challenges: challenges.value.map(c => ({ pinned: c.pinned, target: c.target, note: c.note })),
    };
    made = null;
    dialog.start({ name: winnie.name, challengeCount: challenges.value.length });
    modal.value?.open();
  },
  close: () => modal.value?.close(),
});
</script>

<template>
  <SharedPlayMyselfPrompt
    ref="modal"
    kind="duplicate"
    :prompt="dialog"
    :winnie-name="winnieName"
    :source
  />
</template>
