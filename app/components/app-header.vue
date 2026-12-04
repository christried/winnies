<script lang="ts" setup>
import { useWinnieStore } from "~/stores/winnies";
import { shareLinks } from "~/utils/share-links";

// The nav's container (#394): it reads the session, the store, the runtime config and the request, hands them to
// `AppNav`, and acts on what the nav reports. `AppNav` and its controls only draw, so their stories need none of this.
const winnieStore = useWinnieStore();
const { winnies, currentWinnie, loadState } = storeToRefs(winnieStore);
const user = useCurrentUser();
const { appVersion } = useRuntimeConfig().public;
const { theme: preference, systemTheme, reduceMotion, deviceReducesMotion, setTheme, setReduceMotion } = usePreference();
const requestUrl = useRequestURL();

// A pick in the picker plays the Winnie switch (R26, #428).
const switchWinnie = useWinnieSwitch();

const createWinnie = useTemplateRef("createWinnie");
const nav = useTemplateRef("nav");

// The theme popover stays open after a pick, but not across a page change (#397): the router is here, not in the nav.
const route = useRoute();
watch(() => route.fullPath, () => nav.value?.closePopovers());
const signingIn = ref(false);

// An Owner with no Winnie gets no picker, no Share and no Create Winnie: the welcome creates the first one (#399, #326).
const form = computed(() => workspaceNavForm(Boolean(user.value), loadState.value, winnies.value.length));

const shareUrl = computed(() => currentWinnie.value
  ? shareLinks(requestUrl.origin, currentWinnie.value.shareSlug).view
  : "");

// The full add row's "start a new Winnie" opens the same Create Winnie as the nav (#415); the page passes it on.
defineExpose({
  openCreateWinnie: () => createWinnie.value?.open(),
});

/** Leaves for Discord's sign-in, or gives the button back when the sign-in could not start. */
async function signIn() {
  signingIn.value = true;
  if (!await signInWithDiscord())
    signingIn.value = false;
}
</script>

<template>
  <header>
    <AppNav
      ref="nav"
      :form
      :version="appVersion"
      :theme-preference="preference"
      :system-theme
      :reduce-motion
      :device-reduces-motion
      :user
      :winnies
      :current-winnie
      :share-url
      :signing-in
      @select="winnie => switchWinnie(winnie.id)"
      @create="createWinnie?.open()"
      @theme="setTheme"
      @motion="setReduceMotion"
      @sign-in="signIn()"
      @sign-out="signOutToLanding()"
    />
    <WorkspaceCreateWinnieModal
      v-if="user"
      ref="createWinnie"
      @created="createWinnie?.close()"
    />
  </header>
</template>
