<script lang="ts" setup>
import type { NuxtError } from "#app";

// The one error page (#402, frames 16a and 16b, #185, #326 decisions 15 and 16): the 404 for an unknown address and
// the 500 for any other fatal page error, under the nav that fits the session. An error page has no current Winnie,
// so an Owner gets the nav's no-winnies form (wordmark, theme, avatar). It is its own shell and its own
// nav container, not the default layout and `AppHeader`: those read the Winnies' store, and an error page must render
// when the store is what broke. It speaks no dialect (tests/e2e/dialect.spec.ts).

/** The error as the page gets it: the server adds the address it happened on. */
interface PageError extends NuxtError {
  /** The address the error happened on, when the server rendered it. */
  url?: string;
}

const props = defineProps<{
  /** The error to show. */
  error: PageError;
}>();

const root = useTemplateRef<HTMLElement>("root");
const clock = provideSurfaceClock();
provideWinniesMotion({ root, interval: clock.interval });

const { toasts, dismiss } = useToast();
const user = useCurrentUser();
const route = useRoute();
const { appVersion } = useRuntimeConfig().public;
const { theme: preference, systemTheme, reduceMotion, deviceReducesMotion, language, look, setTheme, setReduceMotion, setLanguage, setLook } = usePreference();
const { signingInWith, signIn } = useSignIn();

// Kawaii's particles only: Minimal has none (spec #653), so the layer is not there to start a burst.
const lookInForce = useLook();
const { brand } = useAppConfig();

useDialect(null);
useHead({ title: brand.name });

const notFound = computed(() => props.error.statusCode === 404);
// The address that failed. On the server the page renders for an inner request, so the error's own url is the one.
const path = computed(() => (props.error.url || route.fullPath).split(/[?#]/)[0] || "/");
const errorRef = computed(() => errorRefOf(props.error.data));
const retrying = ref(false);

/** Try again: loads the address afresh. */
function retry() {
  retrying.value = true;
  window.location.reload();
}
</script>

<template>
  <div ref="root" class="min-h-dvh">
    <div class="mx-auto flex max-w-270 flex-col gap-2 p-4">
      <header>
        <AppNav
          :form="user ? 'no-winnies' : 'signed-out'"
          :theme-preference="preference"
          :system-theme
          :reduce-motion
          :device-reduces-motion
          :language
          :look
          :user
          :signing-in-with
          @theme="setTheme"
          @motion="setReduceMotion"
          @language="setLanguage"
          @look="setLook"
          @sign-in="signIn"
          @sign-out="signOutToLanding()"
        />
      </header>
      <main>
        <ErrorState
          :kind="notFound ? 'not-found' : 'server'"
          :path
          :error-ref
          :signed-in="!!user"
          :retrying
          @retry="retry()"
        />
      </main>
      <AppFooter :version="appVersion" />
    </div>
    <ParticleLayer v-if="lookInForce === 'kawaii'" />
    <UiToastStack :toasts="toasts" @dismiss="dismiss" />
  </div>
</template>
