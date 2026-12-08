import { platformWaitUntil } from "~~/server/utils/platform-wait-until";

// Hands `event.waitUntil` to the host's own (#624): on Vercel, its request context's, so work a route leaves running
// after its answer (the Discord posts) is not cut off when the answer is sent. Without a host's, Nitro keeps the promise
// and the process runs it on.
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook("request", (event) => {
    if (event.context.waitUntil)
      return;
    const waitUntil = platformWaitUntil();
    if (waitUntil)
      event.context.waitUntil = waitUntil;
  });
});
