// The error ref of the 500 page (#402, #185, #326 decision 15): a short code the server makes for an error, logs with
// it and hands to the error page, so a reported "Error 500 · ref 7F3A-91C2" can be found in the host's logs while they
// hold it. A client-only error has none.

const REF_PATTERN = /^[0-9A-F]{4}-[0-9A-F]{4}$/;

/**
 * A new error ref.
 *
 * @param bytes four bytes to write; random ones when left out
 * @returns the ref, two groups of four upper-case hex digits, e.g. `7F3A-91C2`
 */
export function makeErrorRef(bytes: Uint8Array = crypto.getRandomValues(new Uint8Array(4))): string {
  const hex = Array.from(bytes.subarray(0, 4), byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

/**
 * How a reported issue names the 500, in English whatever the page's language: "Error 500 · ref 7F3A-91C2", or
 * "Error 500" for a client-only error. The error page words its own chip from the message files.
 *
 * @param ref the server's ref, or null
 * @returns the label of the error chip
 */
export function serverErrorLabel(ref: string | null): string {
  return ref
    ? `Error 500 · ref ${ref}`
    : "Error 500";
}

/**
 * The ref an error carries in its data, as the error page gets it.
 *
 * @param data the error's `data`: an object, or its JSON text
 * @returns the ref, or null when there is none or it is not a ref
 */
export function errorRefOf(data: unknown): string | null {
  let value = data;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    }
    catch {
      return null;
    }
  }
  const ref = (value as { ref?: unknown } | null | undefined)?.ref;
  return typeof ref === "string" && REF_PATTERN.test(ref)
    ? ref
    : null;
}
