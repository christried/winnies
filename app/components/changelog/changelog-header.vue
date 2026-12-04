<script lang="ts" setup>
// The Changelog's header's container (#465): reads the session and the Preference, hands them to `ChangelogNav`, and
// signs in when the nav asks. Kept apart from `app-header.vue`, the Workspace's, whose forms have an account menu.
const user = useCurrentUser();
const { theme: preference, systemTheme, reduceMotion, deviceReducesMotion, setTheme, setReduceMotion } = usePreference();
const signingIn = ref(false);

// The theme popover stays open after a pick, but not across a page change (#397).
const nav = useTemplateRef("nav");
const route = useRoute();
watch(() => route.fullPath, () => nav.value?.closePopovers());

/** Leaves for Discord's sign-in, or gives the button back when the sign-in could not start. */
async function signIn() {
  signingIn.value = true;
  if (!await signInWithDiscord())
    signingIn.value = false;
}
</script>

<template>
  <header>
    <ChangelogNav
      ref="nav"
      :signed-in="Boolean(user)"
      :theme-preference="preference"
      :system-theme
      :reduce-motion
      :device-reduces-motion
      :signing-in
      @theme="setTheme"
      @motion="setReduceMotion"
      @sign-in="signIn()"
    />
  </header>
</template>
