import { describe, expect, it } from "vitest";
import { fakeFetchError } from "../../tests/support/fetch-error";
import { apiCallOf, CONNECTION_START, connectionAfter, isNetworkFailure, lastSavedAgo } from "./connection";

const AT = Date.parse("2026-03-01T12:00:00Z");

describe("connectionAfter", () => {
  it("starts online with nothing saved", () => {
    expect(CONNECTION_START).toEqual({ offline: false, lastSavedAt: null });
  });

  it("goes offline when the browser reports it", () => {
    expect(connectionAfter(CONNECTION_START, { kind: "browser-offline" }).offline).toBe(true);
  });

  it("goes offline when a request fails for lack of network", () => {
    expect(connectionAfter(CONNECTION_START, { kind: "network-failure" }).offline).toBe(true);
  });

  it("is online again when the browser reports it", () => {
    const offline = connectionAfter(CONNECTION_START, { kind: "browser-offline" });

    expect(connectionAfter(offline, { kind: "browser-online" }).offline).toBe(false);
  });

  it("is online again when a request gets an answer, even a refusal", () => {
    const offline = connectionAfter(CONNECTION_START, { kind: "network-failure" });

    expect(connectionAfter(offline, {
      kind: "response",
      write: false,
      ok: false,
      at: AT,
    }).offline).toBe(false);
  });

  it("remembers the time of a successful write as the last save", () => {
    const state = connectionAfter(CONNECTION_START, {
      kind: "response",
      write: true,
      ok: true,
      at: AT,
    });

    expect(state).toEqual({ offline: false, lastSavedAt: AT });
  });

  it("does not count a read or a refused write as a save", () => {
    const saved = connectionAfter(CONNECTION_START, {
      kind: "response",
      write: true,
      ok: true,
      at: AT,
    });

    expect(connectionAfter(saved, {
      kind: "response",
      write: false,
      ok: true,
      at: AT + 5000,
    }).lastSavedAt).toBe(AT);
    expect(connectionAfter(saved, {
      kind: "response",
      write: true,
      ok: false,
      at: AT + 5000,
    }).lastSavedAt).toBe(AT);
  });

  it("keeps the last save while offline", () => {
    const saved = connectionAfter(CONNECTION_START, {
      kind: "response",
      write: true,
      ok: true,
      at: AT,
    });

    expect(connectionAfter(saved, { kind: "browser-offline" })).toEqual({ offline: true, lastSavedAt: AT });
  });
});

describe("lastSavedAgo", () => {
  it("is left out when nothing was saved in this tab", () => {
    expect(lastSavedAgo(null, AT)).toBeNull();
  });

  it("counts minutes and seconds since the save", () => {
    expect(lastSavedAgo(AT, AT)).toBe("0:00");
    expect(lastSavedAgo(AT, AT + 42_900)).toBe("0:42");
    expect(lastSavedAgo(AT, AT + 61_000)).toBe("1:01");
    expect(lastSavedAgo(AT, AT + 75 * 60_000 + 3000)).toBe("75:03");
  });

  it("does not go below zero when the clock reads before the save", () => {
    expect(lastSavedAgo(AT, AT - 800)).toBe("0:00");
  });
});

describe("isNetworkFailure", () => {
  it("is true for a fetch that got no answer", () => {
    expect(isNetworkFailure(new TypeError("Failed to fetch"))).toBe(true);
    expect(isNetworkFailure(fakeFetchError({
      cause: new TypeError("Failed to fetch"),
    }))).toBe(true);
  });

  it("is false for an answer from the server, whatever its status", () => {
    expect(isNetworkFailure(fakeFetchError({
      response: { status: 500 },
      cause: undefined,
    }))).toBe(false);
    expect(isNetworkFailure(fakeFetchError({
      response: { status: 429 },
    }))).toBe(false);
  });

  it("is false for a request that was aborted or timed out", () => {
    expect(isNetworkFailure(new DOMException("aborted", "AbortError"))).toBe(false);
    expect(isNetworkFailure(fakeFetchError({
      cause: new DOMException("timed out", "TimeoutError"),
    }))).toBe(false);
  });

  it("is false for anything else", () => {
    expect(isNetworkFailure(undefined)).toBe(false);
    expect(isNetworkFailure(new Error("boom"))).toBe(false);
  });
});

describe("apiCallOf", () => {
  const ORIGIN = "https://winnies.example";

  it("is null for a request that does not go to the app's API", () => {
    expect(apiCallOf("https://discord.com/api/oauth2", undefined, ORIGIN)).toBeNull();
    expect(apiCallOf("/_nuxt/builds/latest.json", undefined, ORIGIN)).toBeNull();
    expect(apiCallOf("/apiary", undefined, ORIGIN)).toBeNull();
  });

  it("is a read for GET and HEAD, the default method", () => {
    expect(apiCallOf("/api/winnies", undefined, ORIGIN)).toEqual({ write: false });
    expect(apiCallOf(`${ORIGIN}/api/winnies/1`, { method: "get" }, ORIGIN)).toEqual({ write: false });
    expect(apiCallOf("/api/winnies", { method: "HEAD" }, ORIGIN)).toEqual({ write: false });
  });

  it("is a write for every other method, from the init or from a Request", () => {
    expect(apiCallOf("/api/winnies", { method: "POST" }, ORIGIN)).toEqual({ write: true });
    expect(apiCallOf(new URL("/api/challenges/1", ORIGIN), { method: "patch" }, ORIGIN)).toEqual({ write: true });
    expect(apiCallOf(new Request(`${ORIGIN}/api/winnies/1`, { method: "DELETE" }), undefined, ORIGIN))
      .toEqual({ write: true });
  });
});
