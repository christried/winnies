<script setup lang="ts">
import { textTags } from "#shared/utils/text-tags";
import { changelogReleases } from "~/utils/changelog";

// The Changelog (#465, frame CL-a, #190): one content file per release, newest first, and What's next? above them. It
// shares the Landing's Showcase layout (#458), which leaves the footer to the page.
definePageMeta({ layout: "showcase" });

const { data: changelog } = await useAsyncData("changelog", async () => {
  const [files, whatsNext] = await Promise.all([
    queryCollection("releases").all(),
    queryCollection("whatsNext").first(),
  ]);
  return {
    releases: changelogReleases(files),
    whatsNext,
  };
});

// A build has at least one release file (`content.config.ts`), so no release means the content did not load.
// #467 replaces this with the Changelog's own failure state (frame CL-b) and its Try again.
if (!changelog.value?.releases.length)
  throw createError({ statusCode: 404, statusMessage: "Changelog not found" });

const { brand } = useAppConfig();
const { appVersion } = useRuntimeConfig().public;

useSeoMeta({
  title: `Changelog · ${brand.name}`,
  description: "Everything new in Winnies, newest first.",
});
/** A link to a release (#466): the clipboard refused and the link is selected; the sticky toast names the key to press. */
function onCopyRefused() {
  useToast().error(clipboardBlockedMessage(browserPlatform()));
}

// Text tags (#469, #189): its own title and line, and indexable.
useTextTags(() => textTags({ page: "changelog" }));
// The Landing's Preview Card (#470, #189): the Changelog has no card of its own.
usePreviewCard(() => "landing");
</script>

<template>
  <div class="flex flex-col">
    <ChangelogHeader />

    <ChangelogView v-if="changelog" :releases="changelog.releases">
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

    <AppFooter :version="appVersion" />
  </div>
</template>
