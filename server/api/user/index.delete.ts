import { deleteOwnAccount } from "~~/server/db/queries/user";

// An Owner deletes their own account on their Profile (#616, spec #602 stories 73 to 77): everything of theirs goes
// with it by the cascading foreign keys, an Admin is refused. The answer also ends the session in the browser: the
// session's row went with the account, but the cookie that caches the session would keep the browser signed in until
// it runs out.
export default defineAuthenticatedEventHandler(async (event) => {
  await deleteOwnAccount(event.context.user.id);

  const { headers } = await auth.api.signOut({ headers: event.headers, returnHeaders: true });
  for (const cookie of headers.getSetCookie())
    appendResponseHeader(event, "set-cookie", cookie);

  setResponseStatus(event, 204);
  return null;
});
