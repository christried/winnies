import type { SignedInOwner } from "../support/owner";
import process from "node:process";
import { inject } from "vitest";

declare module "vitest" {
  export interface ProvidedContext {
    // The built server under test, started once by global-setup.ts.
    serverUrl: string;
  }
}

// Better Auth counts its routes' requests per client address and path, and refuses the 101st with 429 while they keep
// coming less than 10 s apart. The server under test has no proxy in front of it to name the address, so every request
// would share one bucket, and a busy run's reads of the session would be refused. Each session is its own client, as
// each browser is on Vercel: the same address for the same cookies, another for others (the e2e suite does the same per
// test, `tests/e2e/fixtures.ts`). The worker's number keeps two test files apart.
const addresses = new Map<string, string>();
const worker = Number(process.env.VITEST_POOL_ID ?? 0) & 255;

/**
 * The client address of a session's requests.
 * @param cookie the session's cookies, as sent
 * @returns an address no other session of this worker has
 */
function clientAddress(cookie: string): string {
  let address = addresses.get(cookie);
  if (!address) {
    const n = addresses.size + 1;
    address = `10.${worker}.${(n >> 8) & 255}.${n & 255}`;
    addresses.set(cookie, address);
  }
  return address;
}

/**
 * A request to the server under test, optionally as a signed-in Owner. No assertions here.
 *
 * @param path the path on the server, such as `/api/winnies`
 * @param options the Owner to sign in as, the method, and a JSON body
 * @param options.as the Owner whose session cookie is sent, or whoever holds these cookies
 * @param options.method the HTTP method, GET unless given
 * @param options.json a body, sent as JSON
 * @param options.file a body sent as it is, under its type: an uploaded file
 * @param options.file.bytes the file's bytes
 * @param options.file.type the file's MIME type
 * @param options.redirect "manual" to get a redirect itself as the answer; followed unless given
 * @returns the raw response
 */
export function api(path: string, options: { as?: Pick<SignedInOwner, "headers">; method?: string; json?: unknown; file?: { bytes: Uint8Array<ArrayBuffer>; type: string }; redirect?: RequestRedirect } = {}): Promise<Response> {
  const headers = new Headers(options.as?.headers);
  const cookie = headers.get("cookie");
  if (cookie)
    headers.set("x-forwarded-for", clientAddress(cookie));
  if (options.json !== undefined) {
    headers.set("content-type", "application/json");
  }
  if (options.file) {
    headers.set("content-type", options.file.type);
  }
  return fetch(new URL(path, inject("serverUrl")), {
    method: options.method,
    redirect: options.redirect,
    headers,
    body: options.file?.bytes ?? (options.json === undefined
      ? undefined
      : JSON.stringify(options.json)),
  });
}
