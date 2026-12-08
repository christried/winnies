<script setup lang="ts">
import { unseenReleases } from "#shared/utils/release-seen";
import { changelogReleases } from "~/utils/changelog";
import { whatsNewDue } from "~/utils/whats-new";

// The container of What's new (#631, spec #640), on the Workspace and the Profile: it opens the dialog once per page
// load when the rule says so (`whatsNewDue`), with the Releases the Owner hasn't seen in their language, and marks the
// newest it showed as seen however the dialog closes. The server renders the page load's Releases into the payload: the
// account's version says whether there are any (the current Release is the newest, so an account that has seen it has
// seen them all), and only then are the release files read. A navigation inside the app is no page load and reads
// nothing, so the browser never loads the Changelog's content for it.
const props = defineProps<{
  /** Another dialog opens by itself on this page load: Still running? on the Workspace, which goes first. */
  otherDialogDue?: boolean;
}>();

const user = useCurrentUser();
const route = useRoute();
const { language } = usePreference();
const { appVersion } = useRuntimeConfig().public;
const { markSeen } = useReleaseSeen();
const modal = useTemplateRef("modal");

const { data: unseen } = await useAsyncData(() => `whats-new-${language.value}`, async () => {
  const seen = user.value?.releaseSeen;
  if (import.meta.client || !user.value || unseenReleases(seen, [
    { version: appVersion },
  ]).length === 0) {
    return [];
  }
  const files = await queryCollection("releases").where("path", "LIKE", `/releases/${language.value}/%`).all();
  return unseenReleases(seen, changelogReleases(files));
}, {
  default: () => [],
});

// The newest Release the dialog showed: what its close marks as seen, once.
let newestShown: string | undefined;

onMounted(() => {
  if (!whatsNewDue({
    signedIn: user.value !== null,
    path: route.path,
    unseen: unseen.value.length,
    otherDialogOpen: document.querySelector("dialog[open]") !== null,
    otherDialogDue: props.otherDialogDue ?? false,
  })) {
    return;
  }
  newestShown = unseen.value[0]?.version;
  modal.value?.open();
});

/** The dialog closed, or Full changelog leaves for the Changelog: the newest Release it showed is seen. */
function seen() {
  const version = newestShown;
  newestShown = undefined;
  // A mark that fails shows the dialog again on the next page load: nothing the Owner needs to act on now.
  if (version)
    markSeen(version).catch(() => {});
}
</script>

<template>
  <WhatsNewModal
    v-if="unseen.length"
    ref="modal"
    :releases="unseen"
    @changelog="seen()"
    @closed="seen()"
  >
    <template #notes="{ release }">
      <ContentRenderer :value="release.file" class="contents" />
    </template>
  </WhatsNewModal>
</template>
