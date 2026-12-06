<script lang="ts" setup>
import type { SignInProvider } from "#shared/utils/sign-in-provider";
import { PROVIDER_MARKS } from "~/utils/provider-marks";
import { SIGN_IN_WORDS } from "~/utils/sign-in-words";

// Sign in with a provider (03-components.md `provider-button`, frames 15b and 15c; #574, spec #565): the primary clay
// button filled with the provider's brand colour, Discord's Blurple or Twitch's purple, with its official mark in
// white (05-assets.md) and, once pressed, the spinner and "Redirecting to Discord…" or "Redirecting to Twitch…" until
// the page leaves. The hand-off draws it on the accent with the Cocoa mark (`docs/design-deviations.md`). The two
// purples are close: the mark and the word tell the buttons apart. It only draws and reports: its container starts
// the sign-in. `SignInPair` draws both side by side.
const props = withDefaults(defineProps<{
  /** Whose sign-in it is. Discord where a nav has one button alone. */
  provider?: SignInProvider;
  /** This sign-in is under way: the spinner turns and presses are ignored, the button keeps its focus. */
  busy?: boolean;
  /** The other provider's sign-in is under way (15c): dimmed, and it takes no press and no focus. */
  disabled?: boolean;
  /** `md` in a nav and in a dialog, `lg` in the page. */
  size?: "md" | "lg";
  /**
   * On a phone it reads "Sign in" and keeps "with Discord" for assistive technology only, so a nav fits on one line
   * (#464). Its name stays "Sign in with Discord".
   */
  compact?: boolean;
}>(), {
  provider: "discord",
  busy: false,
  disabled: false,
  size: "md",
  compact: false,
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
    <template v-if="compact">
      <span class="max-sm:sr-only">{{ $t(words.signIn) }}</span>
      <span aria-hidden="true" class="sm:hidden">{{ $t("account.signIn") }}</span>
    </template>
    <template v-else>
      {{ $t(words.signIn) }}
    </template>
  </UiButton>
</template>
