<script setup lang="ts">
import type { FillWinnieForm } from "~/utils/fill-winnie-form";

// An empty Winnie's Surprise (spec #849 stories 30–32, #859): the empty state's "Or let Winnies surprise you" opens it.
// It is Create Winnie's Surprise (`WinnieCreateWinnieSurprise`) without the name field and open at once, in the same wide
// dialog, a sheet on a phone; its last button is Add to Winnie, which sends the drawn list into the Winnie, whose name and
// Winnie settings stay. It only draws: the form comes in as one prop, a `fillWinnieForm` (the product's container is
// `WorkspaceFillWinnieModal`).

const props = defineProps<{
  /** The form's state and actions: the product's from `useFillWinnie`, a component test's from fixtures. */
  form: FillWinnieForm;
}>();

const emit = defineEmits<{
  /** The dialog has closed, filled or cancelled, and its leave has played. */
  closed: [];
}>();

const { pending, formError, surprise } = props.form;

const { t } = useI18n();
const modal = useTemplateRef("modal");

defineExpose({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="t('workspace.fillModal.title')"
    icon="casino"
    :action-label="t('workspace.fillModal.action')"
    :busy-label="t('workspace.fillModal.busy')"
    :pending="pending"
    size="wide-settings"
    sheet
    @action="form.submit()"
    @closed="emit('closed')"
  >
    <div class="flex flex-col gap-4 pt-6 pb-2">
      <p class="m-0">
        {{ t("workspace.fillModal.lead") }}
      </p>
      <WinnieCreateWinnieSurprise
        :surprise="surprise"
        :disabled="pending"
        unfolded
      />
      <UiFieldMessage v-if="formError" variant="error">
        {{ formError }}
      </UiFieldMessage>
    </div>
  </UiModal>
</template>
