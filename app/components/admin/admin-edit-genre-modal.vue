<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { GenreBody } from "#shared/schemas/genre";
import type { AdminGenre } from "#shared/utils/genres";
import { MAX_GENRE_DESCRIPTION_LENGTH, MAX_GENRE_NAME_LENGTH } from "#shared/utils/genres";

// The Genres tab's dialog to add a Genre or to rename and describe one (ADR 0014, spec #808 stories 41 and 42, #836):
// both names and the line Winnies sorts by. Built from the kit on the app's modal, as the panel's fix of a name
// (`admin-fix-name-modal.vue`); the hand-off has no admin panel (`docs/design-deviations.md`). Presentational: the page
// checks and writes, says whether it is `pending`, and words a refusal into `errors` under a field or into `error`.

/** A field of the dialog, as the request names it. */
type GenreField = keyof GenreBody;

const props = defineProps<{
  /** The Genre to edit; none adds one. */
  genre?: AdminGenre | null;
  /** The write is in flight: "Saving…", and the fields take no typing. */
  pending?: boolean;
  /** Each field's refusal, worded, under it. */
  errors?: Partial<Record<GenreField, string>>;
  /** A refusal of the whole Genre, worded, such as a name another Genre has. */
  error?: string;
}>();

const emit = defineEmits<{
  /** Add Genre or Save Genre was pressed: what was typed. The page closes the dialog once it is written. */
  save: [body: GenreBody];
  /** The dialog has played its leave and given the focus back. */
  closed: [];
}>();

const { t, locale } = useI18n();
const modal = useTemplateRef("modal");
const nameEn = ref("");
const nameDe = ref("");
const description = ref("");

/** The Genre's name in the Admin's language, in the title. */
const name = computed(() => props.genre?.name[locale.value as Language] ?? "");

defineExpose({
  open: () => {
    nameEn.value = props.genre?.name.en ?? "";
    nameDe.value = props.genre?.name.de ?? "";
    description.value = props.genre?.description ?? "";
    modal.value?.open();
  },
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="genre ? t('admin.catalog.editGenre.editTitle', { name }) : t('admin.catalog.editGenre.addTitle')"
    :icon="genre ? 'edit' : 'add'"
    :action-label="t(genre ? 'admin.catalog.editGenre.save' : 'admin.catalog.editGenre.add')"
    :busy-label="t('admin.catalog.editGenre.busy')"
    :pending="pending"
    @action="emit('save', { nameEn, nameDe, description })"
    @closed="emit('closed')"
  >
    <div data-admin-edit-genre class="flex flex-col gap-3.5 text-text">
      <UiTextInput
        :model-value="nameEn"
        variant="inline"
        :label="t('admin.catalog.editGenre.nameEn')"
        autocomplete="off"
        autofocus
        :maxlength="MAX_GENRE_NAME_LENGTH"
        :readonly="pending"
        :error="errors?.nameEn"
        :hint="genre ? undefined : t('admin.catalog.editGenre.keyHint')"
        @update:model-value="nameEn = String($event ?? '')"
      />
      <UiTextInput
        :model-value="nameDe"
        variant="inline"
        :label="t('admin.catalog.editGenre.nameDe')"
        autocomplete="off"
        :maxlength="MAX_GENRE_NAME_LENGTH"
        :readonly="pending"
        :error="errors?.nameDe"
        @update:model-value="nameDe = String($event ?? '')"
      />
      <UiTextArea
        :model-value="description"
        :label="t('admin.catalog.editGenre.description')"
        :info="t('admin.catalog.editGenre.descriptionInfo')"
        :counter="MAX_GENRE_DESCRIPTION_LENGTH"
        trim-count
        :rows="3"
        :readonly="pending"
        :error="errors?.description"
        @update:model-value="description = String($event ?? '')"
      />
      <!-- A refusal of the whole Genre. It exists only after one, so its insert is announced. -->
      <p
        v-if="error"
        role="alert"
        class="m-0 flex items-start gap-2.5 rounded-lg bg-danger-surface px-4 py-3.5 text-[15px] leading-[1.45] [font-weight:var(--font-weight-strong)] text-danger-text shadow-[0_0_0_2px_var(--color-danger)]"
      >
        <UiIcon name="error" fill />
        <span class="min-w-0 [text-wrap:pretty]">{{ error }}</span>
      </p>
    </div>
  </UiModal>
</template>
