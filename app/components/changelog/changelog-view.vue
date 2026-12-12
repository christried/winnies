<script lang="ts" setup>
import type { ChangelogRelease } from "~/utils/changelog";
import { railAnchors } from "~/utils/changelog";

// The Changelog's page under its header (#465, frame CL-a): the hero, then the rail beside What's next? and the
// release cards, newest first. Only a drawing: the page loads the content and passes each body in through the slots
// (`whats-next` and `notes`), so a story renders the frame from fixtures without Nuxt Content. It follows the section
// in view for the rail's current mark (#466).

/** What a release's slot gets. */
interface ReleaseSlotProps {
  /** The release the slot draws for. */
  release: ChangelogRelease;
}

const props = defineProps<{
  /** The releases in the page's order, from `changelogReleases`. */
  releases: readonly ChangelogRelease[];
}>();

const slots = defineSlots<{
  /** What's next?'s notes; without the slot there is no card. */
  "whats-next"?: () => unknown;
  /** One release's notes. */
  "notes": (props: ReleaseSlotProps) => unknown;
  /** A release card's controls, at its top right (#466's copy link). */
  "actions"?: (props: ReleaseSlotProps) => unknown;
}>();

const current = useCurrentSection(() => railAnchors(props.releases, Boolean(slots["whats-next"])));
</script>

<template>
  <div class="flex flex-col">
    <ChangelogHero />

    <div class="grid grid-cols-[280px_minmax(0,880px)] items-start justify-center gap-[52px] px-6 max-lg:grid-cols-1 max-lg:gap-8 max-sm:px-0">
      <ChangelogRail
        data-entrance="left"
        :releases
        :whats-next="Boolean(slots['whats-next'])"
        :current
      />

      <main class="flex min-w-0 flex-col gap-[52px] pb-6">
        <ChangelogWhatsNext v-if="slots['whats-next']">
          <slot name="whats-next" />
        </ChangelogWhatsNext>

        <ChangelogRelease
          v-for="release in releases"
          :key="release.version"
          data-entrance="rise"
          :release
        >
          <slot name="notes" :release />
          <template #actions>
            <slot name="actions" :release />
          </template>
        </ChangelogRelease>
      </main>
    </div>
  </div>
</template>
