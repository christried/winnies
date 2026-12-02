<script setup lang="ts">
import { useWinnieStore } from "~/stores/winnies";

useCompletion();
useRefreshOnReturn();

// Same route, two surfaces: a signed-in Owner's Workspace speaks none, a visitor's Landing speaks Showcase.
// The server knows the user, so the served HTML already carries the right one.
const user = useCurrentUser();
useDialect(user.value ? null : "showcase");

// A failed load of the Owner's Winnies is not "no Winnies" (#185, #402): the body shows the 500, and Try again
// loads again, back onto the Winnie the selection cookie still names.
const winnieStore = useWinnieStore();
const { loadState } = storeToRefs(winnieStore);
const route = useRoute();
const retrying = ref(false);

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
    <AppHeader />

    <!-- Under the nav, on the Workspace only (#401): not on the Landing, the Shared View, the Overlay or an error page. -->
    <WorkspaceOfflineBanner v-if="user" />

    <main v-if="loadState === 'failed'">
      <ErrorState
        kind="server"
        :path="route.path"
        :retrying
        @retry="retry()"
      />
    </main>

    <template v-else>
      <WinnieCard />

      <WinnieCompleteBanner />

      <ChallengeList />
    </template>
  </div>
</template>
