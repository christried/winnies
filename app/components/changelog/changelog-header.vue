<script lang="ts" setup>
// The Changelog's header's container (#465): reads the session and the Preference, hands them to `ChangelogNav`, and
// signs in when the nav asks. Kept apart from `app-header.vue`, the Workspace's, whose forms have an account menu.
const user = useCurrentUser();
const { theme: preference, systemTheme, reduceMotion, deviceReducesMotion, language, look, setTheme, setReduceMotion, setLanguage, setLook } = usePreference();
const { signingInWith, signIn } = useSignIn();

// The settings popover stays open after a pick, but not across a page change (#397).
const nav = useTemplateRef("nav");
const route = useRoute();
watch(() => route.fullPath, () => nav.value?.closePopovers());
</script>

<template>
  <header>
    <ChangelogNav
      ref="nav"
      :owner="Boolean(user)"
      :theme-preference="preference"
      :system-theme
      :reduce-motion
      :device-reduces-motion
      :language
      :look
      :signing-in-with
      @theme="setTheme"
      @motion="setReduceMotion"
      @language="setLanguage"
      @look="setLook"
      @sign-in="signIn"
    />
  </header>
</template>
