// A sign-in that did not end signed in comes back to `/?error=<code>` (`onAPIError.errorURL` in server/utils/auth.ts).
// A Cancel on Discord says nothing; any other code gets the sticky toast with Try again (#403). The error leaves the
// address once the page has hydrated, so a reload does not bring the toast back.
export default defineNuxtPlugin((nuxtApp) => {
  const route = useRoute();
  const router = useRouter();
  const error = route.query.error;
  if (route.path !== "/" || typeof error !== "string")
    return;

  if (error !== SIGN_IN_CANCELLED) {
    useToast().error(SIGN_IN_FAILED_MESSAGE, {
      label: "Try again",
      run: signInWithDiscord,
    });
  }

  nuxtApp.hook("app:suspense:resolve", async () => {
    const { error: _error, error_description: _description, ...query } = route.query;
    await router.replace({ query });
  });
});
