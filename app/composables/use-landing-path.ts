/**
 * Where the Landing is for the person on the page (#533): `landingPath` of the session. The wordmarks and the footer's
 * Home link read it, so each leads to `/home` for an Owner and to `/` for a visitor.
 * @returns the Landing's address, which follows the session
 */
export function useLandingPath() {
  const user = useCurrentUser();
  return computed(() => landingPath(Boolean(user.value)));
}
