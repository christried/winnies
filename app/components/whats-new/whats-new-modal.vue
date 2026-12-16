<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { ChangelogRelease } from "~/utils/changelog";
import { releaseDateLabel } from "~/utils/changelog";

// What's new (GLOSSARY.md, #631, spec #640): a signed-in Owner's dialog with each Release they haven't seen yet. The
// handoff has no such dialog (`docs/design-deviations.md`): it is the app's dialog (`UiModal`, 660px), with Winniebert
// above one card per Release, newest first, each with its version, name and date and its notes, then "Full changelog"
// and "Got it". The list scrolls on its own, so the two actions stay in view. Presentational: the container (`WhatsNew`)
// decides when it opens, passes each Release's notes in through the slot, and marks the Releases as seen however the
// dialog closes, so the component tests render it without the content store. On a phone it is a sheet, Got it lowest (20e-phone,
// #674).

/** What the notes' slot gets. */
interface NotesSlotProps {
  /** The Release whose notes the slot draws. */
  release: ChangelogRelease;
}

defineProps<{
  /** The unseen Releases, newest first (`unseenReleases`). */
  releases: readonly ChangelogRelease[];
}>();

const emit = defineEmits<{
  /** Full changelog was pressed: the link leaves for the Changelog, and the dialog closes. */
  changelog: [];
  /** The dialog has closed: by Got it, Full changelog, Esc, the scrim or the close button. */
  closed: [];
}>();

defineSlots<{
  /** One Release's notes. */
  notes: (props: NotesSlotProps) => unknown;
}>();

const { t, locale } = useI18n();
const look = useLook();
const modal = useTemplateRef("modal");
const listId = useId();

/**
 * The id of a Release's heading, which names its card.
 * @param release a Release the dialog shows
 * @returns an id no other heading on the page has
 */
function headingId(release: ChangelogRelease) {
  return `${listId}-${release.version.replaceAll(".", "-")}`;
}

/** Full changelog: the link goes on to the Changelog, and the dialog closes behind it. */
function onChangelog() {
  emit("changelog");
  modal.value?.close();
}

defineExpose({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
});
</script>

<template>
  <!-- The action's labels are the modal's own contract; the two buttons below replace its Cancel and action. -->
  <UiModal
    ref="modal"
    :title="t('whatsNew.title')"
    :action-label="t('whatsNew.gotIt')"
    :busy-label="t('whatsNew.gotIt')"
    wide
    sheet
    :disc-icon="look === 'kawaii' ? undefined : 'campaign'"
    @closed="emit('closed')"
  >
    <!-- In Minimal (frame 26g) no Winniebert: the head's disc carries the campaign icon. -->
    <div class="flex flex-col items-center gap-3">
      <UiWinniebert
        v-if="look === 'kawaii'"
        mood="cheer"
        :size="96"
      />

      <!-- Its own scroll, so Got it stays in view under three long Releases: a stop of its own for the keyboard. -->
      <div
        role="region"
        :aria-label="t('whatsNew.releases')"
        tabindex="0"
        class="flex max-h-[min(56dvh,560px)] w-full flex-col gap-3.5 overflow-y-auto rounded-[30px] focus-halo-outline"
      >
        <section
          v-for="release in releases"
          :key="release.version"
          :aria-labelledby="headingId(release)"
          class="flex flex-col gap-4 rounded-[30px] bg-surface-sunken px-5 pt-4 pb-5 text-text shadow-[var(--shadow-well),inset_0_0_0_3px_var(--color-border)]"
        >
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3
              :id="headingId(release)"
              class="m-0 [font-family:var(--font-display)] text-[32px] leading-[1.25] [font-weight:var(--font-weight-display)]"
            >
              {{ release.version }}
            </h3>
            <template v-if="release.name">
              <span class="[font-family:var(--font-display)] text-lg leading-[1.45] [font-weight:var(--font-weight-display)]">{{ release.name }}</span>
              <span aria-hidden="true" class="size-1.5 rounded-full bg-text-muted" />
            </template>
            <time :datetime="release.date.iso" class="flex items-center gap-1.5 text-[15px] leading-[1.4] [font-weight:var(--font-weight-heavy)] text-text-muted">
              <UiIcon name="calendar_today" size="sm" />{{ releaseDateLabel(release.date, locale as Language) }}
            </time>
          </div>
          <ChangelogNotes>
            <slot name="notes" :release />
          </ChangelogNotes>
        </section>
      </div>
    </div>

    <template #actions>
      <UiButton
        variant="ghost"
        icon="arrow_forward"
        href="/changelog"
        @click="onChangelog"
      >
        {{ t("whatsNew.fullChangelog") }}
      </UiButton>
      <!-- First focus: a key meant for the page behind closes it, and it counts as seen. -->
      <UiButton
        variant="primary"
        type="button"
        autofocus
        @click="modal?.close()"
      >
        {{ t("whatsNew.gotIt") }}
      </UiButton>
    </template>
  </UiModal>
</template>
