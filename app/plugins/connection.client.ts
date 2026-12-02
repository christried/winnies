import { apiCallOf, isNetworkFailure } from "~/utils/connection";

// The one place that sees every request (#401). The writes are spread over the store and a dozen components, each with
// its own `$fetch` and its own rollback, and Nuxt binds the auto-imported `$fetch` at load, so wrapping `$fetch` would
// miss them. ofetch calls `globalThis.fetch` on each request, so this wraps the browser's fetch instead and only
// listens: a request to the app's API that gets an answer means online (a 2xx write is the last save), one that gets
// none for lack of network means offline. The request itself, its answer and its error pass through untouched.
export default defineNuxtPlugin((nuxtApp) => {
  const { record } = useConnection();
  const clock = useServerClock();

  window.addEventListener("offline", () => record({ kind: "browser-offline" }));
  window.addEventListener("online", () => record({ kind: "browser-online" }));

  // After hydration, so the served page (always online) and the first client render agree.
  nuxtApp.hook("app:mounted", () => {
    if (!navigator.onLine)
      record({ kind: "browser-offline" });
  });

  const browserFetch = window.fetch.bind(window);

  window.fetch = async (input, init) => {
    const call = apiCallOf(input, init, location.origin);
    if (!call)
      return browserFetch(input, init);

    try {
      const response = await browserFetch(input, init);
      record({
        kind: "response",
        write: call.write,
        ok: response.ok,
        at: clock.now(),
      });
      return response;
    }
    catch (error) {
      if (isNetworkFailure(error))
        record({ kind: "network-failure" });
      throw error;
    }
  };
});
