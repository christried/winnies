import { winnieBelongsTo } from "~~/server/db/queries/ownership";
import { readRuns } from "~~/server/db/queries/runs";

// Runs (#736, spec #698): the Owner's read of a Gauntlet's Runs, loaded when Runs opens. Another Owner's Winnie is
// refused, and a Winnie that plays Standard has none.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  if (!await winnieBelongsTo(winnieId, event.context.user.id))
    throw apiError("not-your-winnie");

  return readRuns(winnieId);
});
