<script setup lang="ts">
import type { MadeCopy } from "~/utils/play-myself-prompt";
import type { SharedWinnie } from "~/utils/shared-view";
import { playMyselfPrompt, playReturnPath } from "~/utils/play-myself-prompt";

// The container of Play this myself! (#489): the prompt wired to the product, drawn by `SharedPlayMyselfPrompt`. It
// copies by the Share Link the page was opened with, never by anything of the source's Owner. The header's button opens
// it through `open()`, which starts it again with the original's name.
// A signed-out Viewer signs in from it (#492): the sign-in returns to this Shared View with the marker, and the page
// then opens the prompt through `openBack()`.

const props = defineProps<{
  /** The Share Link's slug, from the page's address. */
  slug: string;
  /** The snapshot the Shared View shows. */
  winnie: SharedWinnie;
}>();

const modal = useTemplateRef("modal");
const clock = useSurfaceClock();
const route = useRoute();
const user = useCurrentUser();

const prompt = playMyselfPrompt({
  copy: async (name): Promise<MadeCopy> => {
    const copy = await $fetch(`/api/share/${props.slug}/copy`, {
      method: "POST",
      body: { name },
    });
    return { id: copy.id, name: copy.name, challengeCount: copy.challenges.length };
  },
  now: () => clock.now.value,
  challengeCount: () => props.winnie.challenges.length,
  signedIn: () => !!user.value,
  // The page's own path and nothing else of its address; the sign-in's guard has the last word on it.
  signIn: () => startDiscordSignIn(playReturnPath(route.path)),
  signInFailedMessage: SIGN_IN_FAILED_MESSAGE,
});

/**
 * The browser's Back from Discord can show this page again as it was left, the prompt still locked on its way out.
 * @param event the page is shown, from the back-forward cache when `persisted`
 */
function onPageShow(event: PageTransitionEvent) {
  if (event.persisted)
    prompt.cameBack();
}
onMounted(() => window.addEventListener("pageshow", onPageShow));
onBeforeUnmount(() => window.removeEventListener("pageshow", onPageShow));

/**
 * Starts the prompt over and opens it.
 * @param back the Viewer is just back from the sign-in (04e)
 */
function open(back = false) {
  prompt.start(props.winnie.name, back);
  modal.value?.open();
}

/** "Open my Winnie" (#490): the Workspace opens in a new tab; here the prompt closes and the toast says where it went. */
function onOpenWinnie() {
  modal.value?.close();
  useToast().info("Opening your Workspace in a new tab.");
}

defineExpose({
  open: () => open(),
  // For a Viewer just back from the sign-in the prompt sent them to
  openBack: () => open(true),
  close: () => modal.value?.close(),
});
</script>

<template>
  <SharedPlayMyselfPrompt
    ref="modal"
    :prompt
    :winnie-name="winnie.name"
    :source="winnie"
    :viewer-name="user?.name"
    @open-winnie="onOpenWinnie"
  />
</template>
