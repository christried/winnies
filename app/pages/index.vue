<script setup lang="ts">
import { useWinnieStore } from "~/stores/winnies";

const summary = useTemplateRef("summary");
const completeArea = useTemplateRef("completeArea");
useCompletion({
  summary: () => summary.value,
  area: () => completeArea.value,
});
useRefreshOnReturn();

// Same route, two surfaces: a signed-in Owner's Workspace speaks none, a visitor's Landing speaks Showcase.
// The server knows the user, so the served HTML already carries the right one.
const user = useCurrentUser();
useDialect(user.value ? null : "showcase");

// A failed load of the Owner's Winnies is not "no Winnies" (#185, #402): the body shows the 500, and Try again
// loads again, back onto the Winnie the selection cookie still names.
const winnieStore = useWinnieStore();
const { loadState, winnies } = storeToRefs(winnieStore);
// An Owner with no Winnies is welcomed (#399), also after deleting their last one.
const body = computed(() => user.value
  ? workspaceBody(loadState.value, winnies.value.length)
  : "winnie");
const route = useRoute();
const retrying = ref(false);
const header = useTemplateRef("header");

/** Try again: fetches the Owner's Winnies again. */
async function retry() {
  retrying.value = true;
  try {
    await winnieStore.init();
  }
  finally {
    retrying.value = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <AppHeader ref="header" />

    <!-- Under the nav, on the Workspace only (#401): not on the Landing, the Shared View, the Overlay or an error page. -->
    <WorkspaceOfflineBanner v-if="user" />

    <main v-if="body === 'failed'">
      <ErrorState
        kind="server"
        :path="route.path"
        :retrying
        @retry="retry()"
      />
    </main>

    <main v-else-if="body === 'welcome'">
      <WorkspaceWelcome />
    </main>

    <template v-else>
      <WorkspaceWinnieSummary ref="summary" />

      <WorkspaceCompleteArea ref="completeArea" />

      <ChallengeList @create="header?.openCreateWinnie()" />
    </template>
  </div>
</template>
