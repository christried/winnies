<script setup lang="ts">
// The welcome, frame 02 (#399, copy #187 as amended by #189 and spec #791): the Workspace's body while the Owner has no
// Winnies. Its field is Create Winnie's `WinnieNameField`; its Create Winnie creates nothing itself, it asks to open the
// Create Winnie dialog with the field's name, also an empty one (#793), and the dialog refuses what it refuses. It only
// draws: the container is `WorkspaceWelcome`. Winniebert (#410) stands above the title, Ready, the boopable one as on every
// other surface (#793): the page does not know a Winnie, so his Mood is fixed. In Minimal there is no Winniebert.

defineProps<{
  /** The Owner's display name. */
  ownerName: string;
}>();

const emit = defineEmits<{
  /** Create Winnie was pressed, or Enter in the field: open the dialog with the field's name. */
  create: [];
}>();

/** The field's name, which the dialog starts with and gives back on a cancel. */
const name = defineModel<string>("name", { required: true });

const { t } = useI18n();
const look = useLook();
</script>

<template>
  <section
    aria-labelledby="welcome-title"
    class="relative flex flex-col items-center gap-[18px] rounded-(--card-radius) bg-surface px-6 pt-[52px] pb-12 text-center shadow-raised-lg sm:px-10"
  >
    <!-- In Minimal (frame 26b) no Winniebert: the welcome starts with its heading. -->
    <div v-if="look === 'kawaii'" class="relative mb-2">
      <UiWinniebertButton mood="ready" :size="180" />
    </div>
    <h1
      id="welcome-title"
      class="m-0 [font-family:var(--font-display)] text-[44px] leading-[1.25] [font-weight:var(--font-weight-display)] [text-wrap:balance] [overflow-wrap:break-word] max-sm:text-[28px]"
    >
      {{ t("workspace.welcome.title", { name: ownerName }) }}
    </h1>
    <p class="m-0 max-w-[600px] text-lg leading-[1.55] font-medium [text-wrap:pretty] text-text-muted">
      {{ t("workspace.welcome.lead") }}
    </p>

    <form
      class="mt-2 flex w-full max-w-[620px] flex-col items-stretch gap-3 text-left sm:flex-row sm:items-start"
      novalidate
      @submit.prevent="emit('create')"
    >
      <div class="flex min-w-0 flex-1 flex-col">
        <WinnieNameField
          v-model="name"
          hide-label
          :placeholder="t('workspace.welcome.placeholder')"
        />
      </div>
      <UiButton
        type="submit"
        variant="primary"
        icon="add"
        class="flex-none"
      >
        {{ t("nav.createWinnie") }}
      </UiButton>
    </form>
  </section>
</template>
