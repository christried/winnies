<script setup lang="ts">
import { unseenReleases } from "#shared/utils/release-seen";
import { changelogTextTags } from "#shared/utils/text-tags";
import { queryReleases } from "~/utils/release-query";

// The Changelog (#465, frame CL-a, #190): one content file per release, newest first, and What's next? above them. It
// shares the Landing's Showcase layout (#458), which leaves the footer to the page. The Releases and What's next? speak
// the reader's language (#641), `content/releases/<language>/` and `content/whats-next/<language>.md`, as the legal
// pages do, and a choice in the cog fetches the other language's in place.
definePageMeta({ layout: "showcase" });

const { t } = useI18n();
const { language } = usePreference();

// Keyed by the language, so a choice in the cog fetches the other language's files.
const { data: changelog, status, refresh } = await useAsyncData(() => `changelog-${language.value}`, async () => {
  const [releases, whatsNext] = await Promise.all([
    queryReleases(language.value),
    queryCollection("whatsNext").path(`/whats-next/${language.value}`).first(),
  ]);
  return {
    releases,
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

// What's new (#631): a signed-in Owner who opens the Changelog has seen its newest Release. A page load is marked by the
// server before it renders (`server/middleware/changelog-seen.ts`), so the session is up to date here and nothing is
// sent; a visit from inside the app loads no page, and is marked from here.
const user = useCurrentUser();
const { markSeen } = useReleaseSeen();
onMounted(() => {
  const newest = changelog.value?.releases[0];
  if (user.value && newest && unseenReleases(user.value.releaseSeen, [newest]).length > 0)
    markSeen(newest.version).catch(() => {});
});

const { brand } = useAppConfig();
const { appVersion } = useRuntimeConfig().public;

// Text tags (#469, #189): its own title and line, and indexable, in the page's language as its notes (#641). The search
// result's line is the link preview's.
const tags = computed(() => changelogTextTags(t));
useSeoMeta({
  title: () => t("changelog.title", { brand: brand.name }),
  description: () => tags.value.description,
});
/** A link to a release (#466): the clipboard refused and the link is selected; the sticky toast names the key to press. */
function onCopyRefused() {
  useToast().error(clipboardBlockedMessage(t));
}

useTextTags(() => tags.value);

// The Changelog's entrance (#729): its hero, its rail, each Release and the footer come in as the Landing's parts below
// its hero do, as they scroll into view, once per page load.
const root = useTemplateRef<HTMLElement>("root");
usePageEntrance("changelog", () => root.value, () => ({ heroInView: false }));
// The Landing's Preview Card (#470, #189), in the page's language (#641): the Changelog has no card of its own.
usePreviewCard(() => "landing", {
  language: () => language.value,
});
</script>

<template>
  <div ref="root" class="flex flex-col">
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

    <AppFooter data-entrance="rise" :version="appVersion" />
  </div>
</template>
