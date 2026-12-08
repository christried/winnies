import type { EventHandler, EventHandlerRequest } from "h3";
import type { AuthenticatedEvent } from "./authenticated-handler";
import { isAdmin } from "../../shared/utils/admin";
import { findRole } from "../db/queries/admin";

/**
 * The one guard of the admin API (#584): every route under `server/api/admin/` is defined with it. Anyone who is not
 * an Admin, signed in or out, gets the 404 an address without a route gets, so nothing says a panel exists.
 *
 * The role is read from the database on every call, never from the session: Better Auth caches the session's user in
 * a cookie for five minutes (`server/utils/auth.ts`), and a role taken away has to count at once.
 * @param handler The route, reached by an Admin only.
 * @returns The event handler that answers 404 to everyone else.
 */
export function defineAdminEventHandler<T extends EventHandlerRequest, D>(
  handler: (event: AuthenticatedEvent) => Promise<D> | D,
): EventHandler<T, D> {
  return defineEventHandler<T>(async (event) => {
    const user = event.context.user;
    if (!user || !isAdmin({ role: await findRole(user.id) }))
      throw noSuchRoute(event.path);

    return handler(event as AuthenticatedEvent);
  });
};
