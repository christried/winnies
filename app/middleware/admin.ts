// Hides the admin panel's pages (#584): anyone who is not an Admin, signed in or out, gets the 404 page an unknown
// address gets, so nothing says a panel exists. Never the only guard: every admin API route checks the role itself, in
// the database (`server/utils/admin-handler.ts`), and a page whose data is refused shows the same 404. This one reads
// the session's user, which Better Auth may have cached for up to five minutes.
export default defineNuxtRouteMiddleware(() => {
  if (!isAdmin(useCurrentUser().value))
    return abortNavigation(createError({ statusCode: 404, fatal: true }));
});
