import type { SignedInOwner } from "../support/owner";
import { inject } from "vitest";

declare module "vitest" {
  export interface ProvidedContext {
    // The built server under test, started once by global-setup.ts.
    serverUrl: string;
  }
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
