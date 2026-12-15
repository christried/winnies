<script lang="ts" setup>
import type { CreateWinnieOutcome } from "~/composables/use-open-create-winnie";
import { shareLinks } from "#shared/utils/share-links";
import { useWinnieStore } from "~/stores/winnies";

// The nav's container (#394): it reads the session, the store, the runtime config and the request, hands them to
// `AppNav`, and acts on what the nav reports. `AppNav` and its controls only draw, so their component tests need none of this.
const winnieStore = useWinnieStore();
const { winnies, currentWinnie, loadState } = storeToRefs(winnieStore);
const user = useCurrentUser();
const { theme: preference, systemTheme, reduceMotion, deviceReducesMotion, language, look, setTheme, setReduceMotion, setLanguage, setLook } = usePreference();
const requestUrl = useRequestURL();

// A pick in the picker plays the Winnie switch (R26, #428).
const switchWinnie = useWinnieSwitch();

const createWinnie = useTemplateRef("createWinnie");
const nav = useTemplateRef("nav");

// The settings popover stays open after a pick, but not across a page change (#397): the router is here, not in the nav.
const route = useRoute();
watch(() => route.fullPath, () => nav.value?.closePopovers());
const { signingInWith, signIn } = useSignIn();

// An Owner with no Winnie gets no picker, no Share and no Create Winnie: the welcome opens it for the first one (#399, #326,
// #793).
const form = computed(() => workspaceNavForm(Boolean(user.value), loadState.value, winnies.value.length));

const shareUrl = computed(() => currentWinnie.value
  ? shareLinks(requestUrl.origin, currentWinnie.value).view
  : "");

// The full add row's "start a new Winnie" opens the same Create Winnie as the nav (#415), and the welcome opens it with
// its name (#793); the page passes them on.
defineExpose({
  /**
   * Opens Create Winnie.
   * @param name what its field starts with; none when left out
   * @returns once the dialog has closed: how it ended; cancelled with no name when there is no dialog
   */
  openCreateWinnie: async (name?: string): Promise<CreateWinnieOutcome> => await createWinnie.value?.open(name) ?? { created: false },
});
</script>

<template>
  <header>
    <AppNav
      ref="nav"
      :form
      :theme-preference="preference"
      :system-theme
      :reduce-motion
      :device-reduces-motion
      :language
      :look
      :user
      :winnies
      :current-winnie
      :share-url
      :signing-in-with
      @select="winnie => switchWinnie(winnie.id)"
      @create="createWinnie?.open()"
      @theme="setTheme"
      @motion="setReduceMotion"
      @language="setLanguage"
      @look="setLook"
      @sign-in="signIn"
      @sign-out="signOutToLanding()"
    />
    <WorkspaceCreateWinnieModal
      v-if="user"
      ref="createWinnie"
      @created="createWinnie?.close()"
    />
  </header>
</template>
