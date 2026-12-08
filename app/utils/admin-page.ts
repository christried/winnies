/**
 * The error page an admin page shows when its read fails (#584, spec #566). What the API refuses, a Winnie that is not
 * there and an id that is no id are the 404 page, so the panel never says it exists; anything else is the 500 page.
 * @param statusCode the failed read's status, if it had one
 * @returns what `createError` takes
 */
export function adminPageFailure(statusCode: number | undefined) {
  return {
    statusCode: statusCode === 404 || statusCode === 400
      ? 404
      : 500,
    fatal: true,
  };
}
