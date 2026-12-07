<script lang="ts" setup>
import type { SignInProvider } from "#shared/utils/sign-in-provider";
import { SIGN_IN_PROVIDERS } from "#shared/utils/sign-in-provider";
import { SIGN_IN_WORDS } from "~/utils/sign-in-words";

// A nav's sign-in (#575, spec #565): one "Sign in" button that opens the app's menu with Sign in with Discord and Sign
// in with Twitch, so the nav keeps one row at every width. Each item is the provider's `SignInButton`, the hero's
// (#574): its brand fill, white mark and word and the clay, full width in the wide panel, one under the other; the
// menu gives it the `menuitem` role and moves the focus. The items read "With Discord" and "With Twitch", since the
// button above them says Sign in; each is still named by its whole sentence (#606). The Landing's nav, the Changelog's (and the legal pages')
// and the app nav's account control show it. While any sign-in of the page is on its way, from this menu or from a
// pair in the page, the button turns busy with "Redirecting to …" (on a phone the spinner and "Sign in" in sight, the
// whole sentence its name), wears the brand fill of the provider it redirects to, as the hero's buttons do (the
// `UiButton` variant of that provider, white label and spinner), and opens nothing. It only draws and reports: its container starts the sign-in.
const props = defineProps<{
  /** The provider the browser is leaving for, while a sign-in is under way. */
  signingInWith?: SignInProvider;
}>();

defineEmits<{
  /** A provider was chosen in the menu. */
  signIn: [provider: SignInProvider];
}>();

/**
 * The menu's trigger props, without its keys while a sign-in is on its way: a busy button swallows the press that
 * would open the menu, and ArrowDown must not open it either.
 * @param trigger what `UiMenu` hands its trigger
 * @returns what the button binds
 */
function triggerProps(trigger: Record<string, unknown>) {
  if (!props.signingInWith)
    return trigger;
  const { onKeydown: _keys, ...rest } = trigger;
  return rest;
}
</script>

<template>
  <UiMenu wide>
    <template #trigger="{ trigger }">
      <UiButton
        v-bind="triggerProps(trigger)"
        :variant="signingInWith ?? 'primary'"
        :busy="!!signingInWith"
        :trailing-icon="signingInWith ? undefined : trigger['aria-expanded'] === 'true' ? 'expand_less' : 'expand_more'"
      >
        <!-- Busy, it says "Redirecting to …"; on a phone the spinner and "Sign in" in sight, so the nav keeps one row. -->
        <template v-if="signingInWith">
          <span class="max-sm:sr-only">{{ $t(SIGN_IN_WORDS[signingInWith].redirecting) }}</span>
          <span aria-hidden="true" class="sm:hidden">{{ $t("account.signIn") }}</span>
        </template>
        <template v-else>
          {{ $t("account.signIn") }}
        </template>
      </UiButton>
    </template>
    <!-- Each item is its provider's sign-in button, the hero's (#574), as a menu item: `UiMenu` moves the focus.
         The choice is heard on the wrapper, a plain element, not from the button's `signIn`: `UiMenu` closes the menu
         in the click's capture phase, and between two listeners of a real press the browser lets Vue unmount the
         panel, so the button's emit would come from an unmounted component and reach nobody. A busy or disabled
         button stops its click before it bubbles here. -->
    <div
      v-for="provider in SIGN_IN_PROVIDERS"
      :key="provider"
      role="none"
      class="flex not-last:mb-2"
      @click="$emit('signIn', provider)"
    >
      <SignInButton
        :provider
        :label="$t(SIGN_IN_WORDS[provider].menuItem)"
        role="menuitem"
        tabindex="-1"
        class="w-full"
      />
    </div>
  </UiMenu>
</template>
