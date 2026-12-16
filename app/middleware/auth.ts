import { signInFirst } from "#shared/utils/return-path";

// A signed-in Owner's page: a visitor is sent to the Landing, where the sign-in is. A page that says so in its meta
// (`signInReturns`) has the Landing's sign-in bring them back to it (spec #477 story 13, the Overlay settings).
export default defineNuxtRouteMiddleware((to) => {
  const user = useCurrentUser();

  if (!user.value) {
    return navigateTo(to.meta.signInReturns
      ? signInFirst(to.path)
      : "/");
  }
});
