<script lang="ts" setup>
import type { SignInProvider } from "#shared/utils/sign-in-provider";
import { PROVIDER_MARKS } from "~/utils/provider-marks";
import { SIGN_IN_WORDS } from "~/utils/sign-in-words";

// Sign in with a provider (03-components.md `provider-button`, frames 15b and 15c; #574, spec #565): the primary clay
// button filled with the provider's brand colour, Discord's Blurple or Twitch's purple, with its official mark in
// white (05-assets.md) and, once pressed, the spinner and "Redirecting to Discord…" or "Redirecting to Twitch…" until
// the page leaves. The hand-off draws it on the accent with the Cocoa mark (`docs/design-deviations.md`). The two
// purples are close: the mark and the word tell the buttons apart. It only draws and reports: its container starts
// the sign-in. `SignInPair` draws both side by side; a nav has `SignInMenu` instead, whose items show a short label of their own.
const props = withDefaults(defineProps<{
  /** Whose sign-in it is. */
  provider: SignInProvider;
  /** This sign-in is under way: the spinner turns and presses are ignored, the button keeps its focus. */
  busy?: boolean;
  /** The other provider's sign-in is under way (15c): dimmed, and it takes no press and no focus. */
  disabled?: boolean;
  /** `md` in a nav and in a dialog, `lg` in the page. */
  size?: "md" | "lg";
  /**
   * The visible words, from the caller (#606): a menu under a "Sign in" button says "With Discord". The button's
   * name stays the whole sentence, which holds them. Without it the button shows the whole sentence.
   */
  label?: string;
}>(), {
  busy: false,
  disabled: false,
  size: "md",
  label: undefined,
});

defineEmits<{
  /** The button was pressed. */
  signIn: [];
}>();

const words = computed(() => SIGN_IN_WORDS[props.provider]);
</script>

<template>
  <UiButton
    :variant="provider"
    :size
    :busy
    :disabled
    :busy-label="$t(words.redirecting)"
    :data-provider="provider"
    :aria-label="label && !busy ? $t(words.signIn) : undefined"
    @click="$emit('signIn')"
  >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      class="shrink-0"
      :class="size === 'lg' ? 'size-[30px]' : 'size-6'"
    >
      <path :d="PROVIDER_MARKS[provider]" />
    </svg>
    <!-- The hook a menu's type-ahead reads, where the nav's Sign in shows this button as an item (#575). -->
    <span data-menu-label>{{ label ?? $t(words.signIn) }}</span>
  </UiButton>
</template>
