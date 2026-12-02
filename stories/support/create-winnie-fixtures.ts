// The fixtures of the Create Winnie form's stories (#398, and the welcome's, #399): what the server answers, invented. The form under the stories is the
// product's (`createWinnieForm`); only its request and its clock are the stories' own.

import { fakeFetchError } from "../../tests/support/fetch-error";
import { CURRENT_WINNIE } from "./shell-fixtures";

/** The clock the Quota's countdown is worded by. */
export const NOW = Date.UTC(2026, 11, 2, 10, 0, 0);

/** A row as `/api/winnies` answers it, with only what the form reads. */
export interface CreatedRow { id: string; name: string }

/** A name that fits. */
export const NAME = CURRENT_WINNIE.name;

/** Frame 13c's: 39 characters. */
export const LONG_NAME = `${NAME}: Soulsborne edition`;

/**
 * The server creates the Winnie.
 * @param name the name the form sends
 * @returns the created row
 */
export async function created(name: string): Promise<CreatedRow> {
  return { id: "winnie-new", name };
}

/**
 * The server never answers: the form stays busy.
 * @returns a promise that never settles
 */
export function hanging(): Promise<CreatedRow> {
  return new Promise(() => {});
}

/**
 * The Winnie Quota refuses, as `/api/winnies` does at its tenth creation in 24 hours: the oldest one frees up in
 * 3 h 11 min 20 s, which the countdown rounds up to 3 h 12 min.
 * @returns never; it throws what `$fetch` throws
 */
export async function atQuota(): Promise<CreatedRow> {
  const retryAt = new Date(NOW + ((3 * 60 + 11) * 60 + 20) * 1000).toISOString();
  throw fakeFetchError({
    response: { status: 429 },
    data: {
      statusCode: 429,
      message: "You can create 10 Winnies per day.",
      data: {
        message: "You can create 10 Winnies per day.",
        reason: "winnie-quota",
        limit: 10,
        left: 0,
        retryAt,
      },
    },
  });
}

/**
 * The form's sentence for a failure that is neither the name's nor the Quota's. No story reaches it, so it is not the
 * product's copy (`apiErrorMessage` words that).
 */
export const FAILURE = "(a failure no story reaches)";
