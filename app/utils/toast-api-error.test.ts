import { describe, expect, it } from "vitest";
import { fakeFetchError } from "../../tests/support/fetch-error";
import { apiErrorMessage } from "./toast-api-error";

describe("apiErrorMessage", () => {
  it("says the change was not saved when the request got no answer for lack of network", () => {
    const error = fakeFetchError({
      cause: new TypeError("Failed to fetch"),
    });

    expect(apiErrorMessage(error)).toBe("You appear to be offline, that change was not saved.");
  });

  it("shows the server's message when an answer came", () => {
    const error = fakeFetchError({
      response: { status: 429 },
      data: { message: "A Winnie can hold 50 Challenges." },
    });

    expect(apiErrorMessage(error)).toBe("A Winnie can hold 50 Challenges.");
  });

  it("falls back when nothing readable came back", () => {
    expect(apiErrorMessage(fakeFetchError({
      response: { status: 500 },
    }), "Couldn’t save.")).toBe("Couldn’t save.");
  });
});
