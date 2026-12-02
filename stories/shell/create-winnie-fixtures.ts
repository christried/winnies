// The fixtures of the Create Winnie stories (#398): what the server answers, invented. The form under the stories is the
// product's (`createWinnieForm`); only its request and its clock are the stories' own.

import { fakeFetchError } from "../../tests/support/fetch-error";

/** The clock the Quota's countdown is worded by. */
export const NOW = Date.UTC(2026, 11, 2, 10, 0, 0);

/** A row as `/api/winnies` answers it, with only what the form reads. */
export interface CreatedRow { id: string; name: string }

/** A name that fits. */
export const NAME = "Kitty vs. the world";

/** Frame 13c's: 39 characters. */
export const LONG_NAME = "Kitty vs. the world: Soulsborne edition";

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

/** What the form says under the field for a failure that is neither the name nor the Quota; no story reaches it. */
export const FAILURE = "Something went wrong. Please try again.";
