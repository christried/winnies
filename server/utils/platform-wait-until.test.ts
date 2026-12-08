import { describe, expect, it, vi } from "vitest";
import { platformWaitUntil } from "./platform-wait-until";

// The host's `waitUntil` (#624): Vercel's, read off its request context, and none anywhere else.

describe("the host's waitUntil", () => {
  it("is Vercel's, from the request context its runtime keeps", () => {
    const waitUntil = vi.fn();
    const global = {
      [Symbol.for("@vercel/request-context")]: {
        get: () => ({ waitUntil }),
      },
    };

    const found = platformWaitUntil(global);
    const work = Promise.resolve();
    found?.(work);

    expect(waitUntil).toHaveBeenCalledWith(work);
  });

  it("is none on a host without that context, or with a context that has none", () => {
    expect(platformWaitUntil({})).toBeUndefined();
    expect(platformWaitUntil({
      [Symbol.for("@vercel/request-context")]: {
        get: () => ({}),
      },
    })).toBeUndefined();
    expect(platformWaitUntil({
      [Symbol.for("@vercel/request-context")]: {
        get: () => undefined,
      },
    })).toBeUndefined();
  });
});
