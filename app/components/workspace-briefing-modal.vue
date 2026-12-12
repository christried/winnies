<script setup lang="ts">
import { briefingSchema } from "#shared/schemas/winnie";
import { apiErrorMessage, fieldErrorMessage } from "~/utils/api-error";

// The container of the Briefing dialog (#766): it reads the shown Winnie's Briefing once, when it opens, so what is typed
// stays while the live Workspace brings a change (1.7.0's forms rule). Save checks the text by the server's own rules
// (`briefingSchema`): past 1000 characters it is refused in place with the field's error, and nothing is sent. Otherwise
// the store saves it, shown at once behind the dialog; the dialog stays busy until the server took it and closes, or
// keeps the text and says why it failed. Saving it empty removes the Briefing. A Winnie switched away from meanwhile
// closes it, as every dialog open for that Winnie does.
const winnieStore = useWinnieStore();
const { currentWinnie } = storeToRefs(winnieStore);
const { t } = useI18n();

const modal = useTemplateRef("modal");
const text = ref("");
const editing = ref(false);
const error = ref<string>();
const pending = ref(false);

let askedOn: string | undefined;
watch(() => currentWinnie.value?.id, (id) => {
  if (id !== askedOn)
    modal.value?.close();
});

// A changed text takes the last refusal's message away.
watch(text, () => {
  if (!pending.value)
    error.value = undefined;
});

/** Checks the text and saves it, or refuses it in place. */
async function save() {
  if (pending.value)
    return;
  const parsed = briefingSchema.safeParse(text.value);
  if (!parsed.success) {
    const message = fieldErrorMessage(parsed.error.issues[0]?.message, t);
    if (error.value === message)
      modal.value?.shake();
    error.value = message;
    return;
  }
  if (currentWinnie.value?.id !== askedOn)
    return;
  pending.value = true;
  const taken = await winnieStore.saveBriefing(parsed.data, (failure) => {
    error.value = apiErrorMessage(failure, t);
  });
  pending.value = false;
  if (taken)
    modal.value?.close();
}

defineExpose({
  open: () => {
    askedOn = currentWinnie.value?.id;
    text.value = currentWinnie.value?.briefing ?? "";
    editing.value = Boolean(currentWinnie.value?.briefing);
    error.value = undefined;
    pending.value = false;
    modal.value?.open();
  },
});
</script>

<template>
  <WinnieBriefingModal
    ref="modal"
    v-model="text"
    :editing="editing"
    :error="error"
    :pending="pending"
    @save="save"
  />
</template>
