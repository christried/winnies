<script lang="ts" setup>
import { useWinnieStore } from "~/stores/winnies";

// The nav's container (#394): it reads the session, the store, the runtime config and the request, hands them to
// `AppNav`, and acts on what the nav reports. `AppNav` and its controls only draw, so their stories need none of this.
const winnieStore = useWinnieStore();
const { winnies, currentWinnie } = storeToRefs(winnieStore);
const user = useCurrentUser();
const { appVersion } = useRuntimeConfig().public;
const { theme: preference, systemTheme, reduceMotion, deviceReducesMotion, setTheme, setReduceMotion } = usePreference();
const requestUrl = useRequestURL();

const newWinnie = useTemplateRef("newWinnie");
const nav = useTemplateRef("nav");

// The theme popover stays open after a pick, but not across a page change (#397): the router is here, not in the nav.
const route = useRoute();
watch(() => route.fullPath, () => nav.value?.closePopovers());
const signingIn = ref(false);

// An Owner with no Winnie still gets the full nav until the Welcome (#399) is there to create the first one.
const form = computed<NavForm>(() => user.value
  ? "owner"
  : "signed-out");

const shareUrl = computed(() => currentWinnie.value
  ? `${requestUrl.origin}/shared/${currentWinnie.value.shareSlug}`
  : "");

/** Leaves for Discord's sign-in. */
async function signIn() {
  signingIn.value = true;
  await signInWithDiscord();
}

/** Signs the Owner out and reloads the page as a visitor's. */
async function signOut() {
  await authClient.signOut();
  await reloadNuxtApp({ path: "/" });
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
      @select="winnie => winnieStore.selectWinnie(winnie.id)"
      @create="newWinnie?.open()"
      @theme="setTheme"
      @motion="setReduceMotion"
      @sign-in="signIn()"
      @sign-out="signOut()"
    />
    <WinnieNewWinnieModal
      v-if="user"
      ref="newWinnie"
      @created="newWinnie?.close()"
    />
  </header>
</template>
