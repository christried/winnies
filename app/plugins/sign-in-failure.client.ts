// A sign-in that did not end signed in comes back to `/?error=<code>` (`onAPIError.errorURL` in server/utils/auth.ts).
// A Cancel on Discord says nothing; any other code gets the sticky toast with Try again (#403). Both the toast and the
// address wait until the page has hydrated: the server rendered the toast stack empty, so a toast in the first client
// render would be a hydration mismatch, and with the error gone from the address a reload does not bring the toast back.
export default defineNuxtPlugin((nuxtApp) => {
  const route = useRoute();
  const router = useRouter();
  const error = route.query.error;
  if (route.path !== "/" || typeof error !== "string")
    return;

  nuxtApp.hook("app:suspense:resolve", async () => {
    if (error !== SIGN_IN_CANCELLED) {
      useToast().error(SIGN_IN_FAILED_MESSAGE, {
        label: "Try again",
        run: signInWithDiscord,
      });
    }
    const { error: _error, error_description: _description, ...query } = route.query;
    await router.replace({ query });
  });
});
