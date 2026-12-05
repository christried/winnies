<script setup lang="ts">
import { textTags } from "#shared/utils/text-tags";
import { changelogReleases } from "~/utils/changelog";

// The Changelog (#465, frame CL-a, #190): one content file per release, newest first, and What's next? above them. It
// shares the Landing's Showcase layout (#458), which leaves the footer to the page.
definePageMeta({ layout: "showcase" });

const { t } = useI18n();

const { data: changelog, status, refresh } = await useAsyncData("changelog", async () => {
  const [files, whatsNext] = await Promise.all([
    queryCollection("releases").all(),
    queryCollection("whatsNext").first(),
  ]);
  return {
    releases: changelogReleases(files),
    whatsNext,
  };
});

// The Changelog's own failure state (#467, frame CL-b), not the 404 page: a build has at least one release file
// (`content.config.ts`), so an error or no release means the content did not load at run time, as on a client-side
// navigation while offline. Try again loads both collections again; each Try again that fails counts. Nuxt Content's
// browser database kept a failed load's promise, so every later query failed too:
// `patches/@nuxt__content@3.16.2.patch` drops it, and a Try again fetches afresh.
const loaded = computed(() => Boolean(changelog.value?.releases.length));
const failedRetries = ref(0);

/** Try again: runs the load again, and counts it when the content still does not come. */
async function retry() {
  await refresh();
  if (!loaded.value)
    failedRetries.value++;
}

const { brand } = useAppConfig();
const { appVersion } = useRuntimeConfig().public;

// Text tags (#469, #189): its own title, in the page's language, and line, and indexable. The search result's line is
// the link preview's, English whatever the language (spec #483).
const tags = textTags({ page: "changelog" });
useSeoMeta({
  title: () => t("changelog.title", { brand: brand.name }),
  description: tags.description,
});
/** A link to a release (#466): the clipboard refused and the link is selected; the sticky toast names the key to press. */
function onCopyRefused() {
  useToast().error(clipboardBlockedMessage(t));
}

useTextTags(() => tags);
// The Landing's Preview Card (#470, #189): the Changelog has no card of its own.
usePreviewCard(() => "landing");
</script>

<template>
  <div class="flex flex-col">
    <ChangelogHeader />

    <ChangelogView v-if="changelog && loaded" :releases="changelog.releases">
      <template v-if="changelog.whatsNext" #whats-next>
        <ContentRenderer :value="changelog.whatsNext" class="contents" />
      </template>
      <template #notes="{ release }">
        <ContentRenderer :value="release.file" class="contents" />
      </template>
      <template #actions="{ release }">
        <ChangelogCopyLink :version="release.version" @refused="onCopyRefused" />
      </template>
    </ChangelogView>
    <ChangelogFailure
      v-else
      :retrying="status === 'pending'"
      :failed-retries
      @retry="retry()"
    />

    <AppFooter :version="appVersion" />
  </div>
</template>
