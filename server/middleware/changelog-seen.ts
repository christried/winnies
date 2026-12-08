import { APP_VERSION } from "../constants";
import { markReleaseSeen } from "../db/queries/user";

/** The Changelog's page: its anchors are the browser's, never sent. */
const CHANGELOG_PATH = "/changelog";

// What's new (#631, spec #640): a signed-in Owner who opens the Changelog has seen the newest Release, so What's new
// does not show them what they have just read. A page load of the Changelog marks it here, before the page renders,
// after `auth.ts` (middleware run in the order of their names) has read the session. The session the page renders
// with, and the one cached in the browser's cookie, carry the new version at once. A navigation to the Changelog inside
// the app loads no page from the server: the page marks it itself (`pages/changelog.vue`).
export default defineEventHandler(async (event) => {
  if (event.method !== "GET")
    return;

  const user = event.context.user;
  if (!user || user.releaseSeen === APP_VERSION || getRequestURL(event).pathname !== CHANGELOG_PATH)
    return;

  const { releaseSeen } = await markReleaseSeen(user.id, APP_VERSION, APP_VERSION);
  event.context.user = { ...user, releaseSeen };
  await refreshSessionCache(event);
});
