import { findRole } from "~~/server/db/queries/admin";
import { deleteOwnAccount } from "~~/server/db/queries/user";
import { mayDeleteOwnAccount } from "~~/shared/utils/admin";

// An Owner deletes their own account on their Profile (#616, spec #602 stories 73 to 77): everything of theirs goes
// with it by the cascading foreign keys. An Admin is refused: by `mayDeleteOwnAccount` on the role as the database holds
// it now (a session's cookie cache may remember an older one), and again by the delete itself, which reads the role in
// the same statement. The answer also ends the session in the browser: the session's row went with the account, but the
// cookie that caches the session would keep the browser signed in until it runs out.
export default defineAuthenticatedEventHandler(async (event) => {
  if (!mayDeleteOwnAccount({ role: await findRole(event.context.user.id) }))
    throw apiError("admin-account");

  await deleteOwnAccount(event.context.user.id);

  const { headers } = await auth.api.signOut({ headers: event.headers, returnHeaders: true });
  for (const cookie of headers.getSetCookie())
    appendResponseHeader(event, "set-cookie", cookie);

  setResponseStatus(event, 204);
  return null;
});
