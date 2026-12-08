import type { RouterConfig } from "@nuxt/schema";
import type { RouteLocationNormalized, RouterScrollBehavior } from "vue-router";
import { START_LOCATION } from "vue-router";
import { arrivalScroll, pendingArrival } from "~/utils/section-arrival";

// The router's scroll (#639, spec #629), in place of Nuxt's own: an arrival at a section, from outside or within the
// app, shows the page at its top and then glides to the section once the page has laid out; under Reduce motion it
// jumps (`utils/section-arrival.ts` decides). Back and Forward keep their place, as Nuxt's do. A move to another page
// waits, as Nuxt's does, until the new page has rendered.

/**
 * Waits until the new page has rendered and laid out, as Nuxt's own scroll does.
 * @param to where the move goes
 * @returns whether the move still stands: false when another one has overtaken it
 */
function rendered(to: RouteLocationNormalized): Promise<boolean> {
  const nuxtApp = useNuxtApp();
  const router = useRouter();
  return new Promise((resolve) => {
    nuxtApp.hooks.hookOnce("page:loading:end", () => {
      requestAnimationFrame(() => resolve(router.currentRoute.value.fullPath === to.fullPath));
    });
  });
}

/**
 * How far above a section the page stops: its scroll margin, as Nuxt's own scroll keeps it.
 * @param hash the section's hash, with its `#`
 * @returns the margin in px
 */
function marginAbove(hash: string): number {
  const el = document.getElementById(hash.slice(1));
  if (!el)
    return 0;
  return (Number.parseFloat(getComputedStyle(el).scrollMarginTop) || 0)
    + (Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0);
}

const scrollBehavior: RouterScrollBehavior = async (to, from, savedPosition) => {
  const load = from === START_LOCATION;
  const plan = arrivalScroll(to, load ? null : from, {
    // A page load whose section waits starts at the top, whatever place the browser kept for a reload.
    saved: !!savedPosition && !(load && pendingArrival()),
    reduced: usePreference().motionReduced.value,
  });
  if (plan.to === "stay")
    return false;
  const changesPage = !load && to.path.replace(/\/$/, "") !== from.path.replace(/\/$/, "");
  if (changesPage && !await rendered(to))
    return false;
  if (plan.to === "saved")
    return savedPosition ?? false;
  if (plan.to === "top")
    return { left: 0, top: 0 };
  if (plan.fromTop) {
    window.scrollTo({ left: 0, top: 0, behavior: "instant" });
    // One more frame, so the page has laid out at its top before the glide.
    await new Promise(requestAnimationFrame);
  }
  return {
    el: to.hash,
    top: marginAbove(to.hash),
    behavior: plan.behavior,
  };
};

export default {
  scrollBehavior,
} satisfies RouterConfig;
