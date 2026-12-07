<script lang="ts" setup>
import type { SignInProvider } from "#shared/utils/sign-in-provider";
import { SIGN_IN_PROVIDERS } from "#shared/utils/sign-in-provider";

// The two sign-ins side by side (frame 15c; #574, spec #565): Sign in with Discord and Sign in with Twitch, one under
// the other where they don't fit on one line. While one is on its way, with its spinner and "Redirecting to …", the
// other is dimmed and takes no press. It only draws and reports: its container starts the sign-in. The Landing's hero
// and final call and Play this myself!'s sign-in show it. The caller's `class` aligns the line.
defineProps<{
  /** The provider the browser is leaving for, while a sign-in is under way. */
  signingInWith?: SignInProvider;
  /** `md` in a dialog, `lg` in the page. */
  size?: "md" | "lg";
}>();

defineEmits<{
  /** One of the two was pressed. */
  signIn: [provider: SignInProvider];
}>();
</script>

<template>
  <div data-sign-in-pair class="flex max-w-full flex-wrap items-center gap-3.5">
    <SignInButton
      v-for="provider in SIGN_IN_PROVIDERS"
      :key="provider"
      :provider
      :size
      :busy="signingInWith === provider"
      :disabled="!!signingInWith && signingInWith !== provider"
      @sign-in="$emit('signIn', provider)"
    />
  </div>
</template>
