/**
 * Marks a Release as seen for the signed-in Owner (What's new, #631): What's new's close and a visit of the Changelog
 * inside the app. The account remembers it on every device; the session in this tab takes the version the server
 * answers, so no What's new of this page load shows it again.
 * @returns `markSeen`, which sends the version and settles once the account has it or refused it
 */
export function useReleaseSeen() {
  const user = useCurrentUser();

  /**
   * Marks a version as seen. Kept alive past the page: Full changelog leaves for the Changelog at once.
   * @param version the newest Release shown
   */
  async function markSeen(version: string) {
    const saved = await $fetch("/api/user/release-seen", {
      method: "PUT",
      body: { version },
      keepalive: true,
    });
    if (user.value)
      user.value.releaseSeen = saved.releaseSeen;
  }

  return { markSeen };
}
