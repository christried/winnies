<script setup lang="ts">
import { lastSavedAgo, OFFLINE_BANNER_TEXT } from "~/utils/connection";

// The Workspace's container of the offline banner (#401): it reads this tab's connection and the surface clock, says
// the banner once through the Workspace's polite region when it comes, and reloads the Workspace's data when the
// connection is back. Nothing is queued: a write made offline was rolled back where it was made.
const { connection } = useConnection();
const { now } = useSurfaceClock();
const { announce } = useLiveRegion();
const winnieStore = useWinnieStore();
const { t } = useI18n();

const offline = computed(() => connection.value.offline);
const lastSaved = computed(() => lastSavedAgo(connection.value.lastSavedAt, now.value));

watch(offline, (isOffline, wasOffline) => {
  if (isOffline) {
    announce(t(OFFLINE_BANNER_TEXT));
    return;
  }
  // Back online: the server's state wins. A reload that fails keeps the Workspace that is showing (the store's `init`
  // turns a failure into the 500 state only before a first load).
  if (wasOffline)
    void winnieStore.init();
});
</script>

<template>
  <OfflineBanner
    v-if="offline"
    :last-saved="lastSaved"
  />
</template>
