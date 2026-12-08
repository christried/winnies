// The host's own `waitUntil` (#624): what keeps a request's work alive after its answer, such as the Discord posts.
// Nitro's `event.waitUntil` hands a promise to `event.context.waitUntil` when the host set one; Nitro 2's Vercel preset
// sets none. Vercel's Node runtime keeps each request's context under a global symbol, which its `@vercel/functions`
// package reads for its own `waitUntil`; this reads it the same way, without that package. Elsewhere (a local or test
// server) there is none, and the promise simply runs on in the process.

/** The symbol Vercel's runtime keeps the current request's context under. */
const VERCEL_REQUEST_CONTEXT = Symbol.for("@vercel/request-context");

/** What a promise is handed to, to be kept alive past the answer. */
export type WaitUntil = (promise: Promise<unknown>) => void;

interface RequestContextHolder {
  get?: () => { waitUntil?: WaitUntil } | undefined;
}

/**
 * The host's `waitUntil` for the request being handled, read when it is called.
 * @param global where the host keeps it; `globalThis` unless given
 * @returns the host's `waitUntil`, or undefined where the host has none
 */
export function platformWaitUntil(global: object = globalThis): WaitUntil | undefined {
  const holder = (global as Record<symbol, RequestContextHolder | undefined>)[VERCEL_REQUEST_CONTEXT];
  const waitUntil = holder?.get?.()?.waitUntil;
  return typeof waitUntil === "function"
    ? waitUntil
    : undefined;
}
