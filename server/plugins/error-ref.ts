import type { H3Error } from "h3";
import { refServerError } from "~~/server/utils/error-ref-log";

// The 500's error ref (#402): every server error of 500 and above is logged with a fresh ref, and the ref travels in
// the error's data to `app/error.vue`. The hook runs before the error is answered, so it must stay synchronous.
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook("error", (error, { event }) => {
    if (event)
      refServerError(error as H3Error, event.path);
  });
});
