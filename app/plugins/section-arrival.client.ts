import { forgetArrival, pendingArrival } from "~/utils/section-arrival";

// The page load at an address with a section (#639, spec #629): the inline script in <head> took the hash out of the
// address, so the page rendered at its top (`SECTION_ARRIVAL_SCRIPT`). Once the page has hydrated and laid out, its
// images and fonts included (the window's `load`), the hash goes back into the address through the router, whose
// scroll (`router.options.ts`) glides from the top to the section. A page that has moved on by then forgets it.
export default defineNuxtPlugin((nuxtApp) => {
  const arrival = pendingArrival();
  if (!arrival)
    return;
  const router = useRouter();

  nuxtApp.hook("app:suspense:resolve", async () => {
    if (document.readyState !== "complete")
      await new Promise(resolve => window.addEventListener("load", resolve, { once: true }));
    await new Promise(requestAnimationFrame);
    forgetArrival();
    const route = router.currentRoute.value;
    if (route.path !== arrival.path || route.hash)
      return;
    await router.replace({ path: route.path, query: route.query, hash: arrival.hash });
  });
});
