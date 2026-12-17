<script setup lang="ts">
import { textTags } from "#shared/utils/text-tags";
import { useWinnieStore } from "~/stores/winnies";
import { ALL } from "~/utils/players";

// Same route, two surfaces (spec #456): a signed-in Owner's Workspace in the default layout, which speaks no Dialect, and
// a visitor's Landing in the Showcase layout. The server knows the user, so the served HTML is already the right one and
// neither flashes first. The layout is picked before Vue renders, as Nuxt asks of a layout set on the server.
definePageMeta({
  middleware: () => {
    setPageLayout(useCurrentUser().value
      ? "default"
      : "showcase");
  },
});

const summary = useTemplateRef("summary");
const completeArea = useTemplateRef("completeArea");
useCompletion({
  summary: () => summary.value,
  area: () => completeArea.value,
});
// The give-up moment (C06, spec #763): the summary and the Faces in view, when the Owner gives the Winnie up here or on
// another device.
useGiveUpMoment(() => summary.value);

const user = useCurrentUser();
// The live Workspace (#669, spec #165): it follows the Owner's other devices every 5 s, and catches up at once on a
// return to the tab, which replaces its refresh on return. A visitor's Landing asks nothing.
if (user.value)
  useWorkspacePoll();
// The Workspace's entrance (#729, #821): its summary, the Reset's note, the Bench, the add row and the rows in view come in once per
// page load. The Landing has its own.
const workspace = useTemplateRef<HTMLElement>("workspace");
if (user.value)
  useWorkspaceEntrance(() => workspace.value);
// Text tags (#469, #189): the Landing's, indexable, for the visitor an unfurler is. The Workspace carries none.
useTextTags(() => user.value
  ? null
  : textTags({ page: "landing" }));
// The Landing's Preview Card (#470), for the visitor only, like the tags.
usePreviewCard(() => user.value
  ? null
  : "landing");

// A failed load of the Owner's Winnies is not "no Winnies" (#185, #402): the body shows the 500, and Try again
// loads again, back onto the Winnie the selection cookie still names.
const winnieStore = useWinnieStore();
const { loadState, winnies, pending } = storeToRefs(winnieStore);
// A Winnie switch that lasts 200 ms shows the skeleton until the Winnie is there (#428). The first load is the server's,
// with its data, and never pending.
const loading = useDelayed(pending);
// An Owner with no Winnies is welcomed (#399), also after deleting their last one.
const body = computed(() => workspaceBody(loadState.value, winnies.value.length));
const route = useRoute();
const retrying = ref(false);
// What's new waits for a page load on which Still running? does not ask (#631).
const stillRunningAsks = useStillRunningAsks();

// Players' chips drag between the Bench and the rows (#683): the page holds the drag, the Bench and the rows press into
// it, and every change of who plays what flies the chips that moved.
const team = useTeam();
providePlayerDrag(team.put, team.placesOf, [
  () => winnieStore.currentWinnie?.assignments,
  () => team.placesOf(ALL).join(" "),
]);
const header = useTemplateRef("header");
// The welcome opens the header's Create Winnie with its name, and takes the name back on a cancel (#793).
provideOpenCreateWinnie(name => header.value
  ? header.value.openCreateWinnie(name)
  : Promise.resolve({ created: false, name }));
// Runs (#736): one dialog, opened from the Run chip, the Winnie menu and the Reset's note
const runs = useTemplateRef("runs");
provideOpenRuns(() => runs.value?.open());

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
  <LandingPage v-if="!user" />

  <div
    v-else
    ref="workspace"
    class="flex flex-col gap-2"
  >
    <AppHeader ref="header" />

    <!-- Under the nav, on the Workspace only (#401): not on the Landing, the Shared View, the Overlay or an error page. -->
    <WorkspaceOfflineBanner />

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
      <WinnieSkeleton v-if="loading" />
      <!-- Hidden, not unmounted, under the skeleton: the list keeps its modal and the add row its state. -->
      <div v-show="!loading" class="contents">
        <WorkspaceWinnieSummary ref="summary" data-entrance="rise" />

        <!-- A Gauntlet's Reset leaves its note under the card (#735). -->
        <WorkspaceResetNote />

        <WorkspaceCompleteArea ref="completeArea" />

        <!-- The team, between the Winnie and its add row, while Players is on (spec #481). -->
        <WorkspaceBench />

        <ChallengeList @create="header?.openCreateWinnie()" />

        <PlayerDragLayer />
      </div>
      <!-- Outside the hidden part: a dialog under `display: none` would not show. -->
      <WorkspaceStillRunning />
      <WorkspaceRunsModal ref="runs" />
    </template>

    <!-- Whatever the body shows: an Owner with no Winnies is greeted with it too (#631). -->
    <WhatsNew :other-dialog-due="stillRunningAsks" />
  </div>
</template>
