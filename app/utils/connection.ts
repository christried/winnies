// The offline banner's state (#401, spec #384 "Offline banner", #177, #326 d.12), with no Nuxt and no browser in it so
// the node tests drive it. Offline is: the browser reports it, or a request fails for lack of network. Online again
// is: the browser reports it, or a request gets an answer. "Last saved" is the last successful write in this tab.
// Nothing is queued: a write that fails is rolled back where it was made.
import type { MessageKey } from "./translate";

/** Where this tab's connection stands. */
export interface ConnectionState {
  /** Whether the Workspace shows the offline banner. */
  offline: boolean;
  /** When the last write of this tab succeeded, in the surface clock's milliseconds; null before the first one. */
  lastSavedAt: number | null;
}

/** What can change the connection's state. */
export type ConnectionEvent
  = | { kind: "browser-offline" }
    | { kind: "browser-online" }
  /** A request to the app's API got no answer for lack of network. */
    | { kind: "network-failure" }
  /** A request to the app's API got an answer: `write` when it changes data, `ok` when the status is 2xx. */
    | { kind: "response"; write: boolean; ok: boolean; at: number };

/** A tab that has just loaded: online, nothing saved yet. */
export const CONNECTION_START: Readonly<ConnectionState> = Object.freeze({ offline: false, lastSavedAt: null });

/**
 * The connection's state after one event.
 *
 * @param state the state before
 * @param event what happened
 * @returns the state after; a new object
 */
export function connectionAfter(state: ConnectionState, event: ConnectionEvent): ConnectionState {
  switch (event.kind) {
    case "browser-offline":
    case "network-failure":
      return { ...state, offline: true };
    case "browser-online":
      return { ...state, offline: false };
    case "response":
      return {
        offline: false,
        lastSavedAt: event.write && event.ok
          ? event.at
          : state.lastSavedAt,
      };
  }
}

/**
 * The "{m:ss}" of "Last saved {m:ss} ago": whole minutes, unpadded and unbounded, then two-digit seconds.
 *
 * @param lastSavedAt when the last write of this tab succeeded, or null
 * @param now the surface clock's reading
 * @returns the time since, or null when nothing was saved in this tab (the line is left out)
 */
export function lastSavedAgo(lastSavedAt: number | null, now: number): string | null {
  if (lastSavedAt === null)
    return null;

  const seconds = Math.max(0, Math.floor((now - lastSavedAt) / 1000));
  return `${Math.floor(seconds / 60)}:${(seconds % 60).toString().padStart(2, "0")}`;
}

/**
 * Whether a request failed for lack of network: fetch rejected without an answer. ofetch wraps that rejection in a
 * FetchError with no response, the rejection as its cause. An abort or a timeout is not a lack of network.
 *
 * @param error what a fetch or `$fetch` threw
 * @returns true when no answer came for lack of network
 */
export function isNetworkFailure(error: unknown): boolean {
  const thrown = error as { name?: unknown; response?: unknown; cause?: unknown } | null | undefined;

  if (thrown?.name === "FetchError")
    return !thrown.response && isNetworkFailure(thrown.cause);

  // fetch rejects with a TypeError when the network fails; aborts and timeouts are DOMExceptions
  return thrown?.name === "TypeError";
}

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * What a fetch call is to the connection: a read or a write of the app's API, or nothing it counts.
 *
 * @param input the fetch's first argument
 * @param init the fetch's second argument
 * @param origin the page's origin, e.g. `location.origin`
 * @returns `{ write }` for a request to this origin's `/api/`, else null
 */
export function apiCallOf(input: RequestInfo | URL, init: RequestInit | undefined, origin: string): { write: boolean } | null {
  const isRequest = typeof input === "object" && "method" in input;
  const url = new URL(isRequest
    ? input.url
    : String(input), origin);

  if (url.origin !== origin || !url.pathname.startsWith("/api/"))
    return null;

  const method = (init?.method ?? (isRequest
    ? input.method
    : "GET")).toUpperCase();
  return { write: !READ_METHODS.has(method) };
}

/** The banner's sentence (#401), also what the Workspace's live region says when the banner comes. */
export const OFFLINE_BANNER_TEXT: MessageKey = "workspace.offline.banner";
