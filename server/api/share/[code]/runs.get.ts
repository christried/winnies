import { readRuns, winnieIdByShareCode } from "~~/server/db/queries/runs";

// PUBLIC Route so no AuthenticatedEventHandler

// Runs (#736, spec #698): everyone's read of a Gauntlet's Runs by its share code, the same as the Owner's, loaded when
// the Shared View opens Runs. A Winnie that plays Standard has none.
export default defineEventHandler(async (event) => {
  const { code } = routeParams(event, shareCodeParamSchema);

  return readRuns(await winnieIdByShareCode(code));
});
