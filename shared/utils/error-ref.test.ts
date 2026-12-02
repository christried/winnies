import { describe, expect, it } from "vitest";
import { errorRefOf, makeErrorRef } from "./error-ref";

describe("makeErrorRef", () => {
  it("writes four random bytes as two groups of four upper-case hex digits", () => {
    expect(makeErrorRef(Uint8Array.of(0x7F, 0x3A, 0x91, 0xC2))).toBe("7F3A-91C2");
  });

  it("keeps the leading zeros of a byte", () => {
    expect(makeErrorRef(Uint8Array.of(0, 1, 0x0A, 0))).toBe("0001-0A00");
  });

  it("draws its own bytes when given none", () => {
    expect(makeErrorRef()).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}$/);
  });
});

describe("errorRefOf", () => {
  it("reads the ref the server put into an error's data", () => {
    expect(errorRefOf({ ref: "7F3A-91C2" })).toBe("7F3A-91C2");
  });

  it("reads it from data that arrives as JSON text", () => {
    expect(errorRefOf("{\"ref\":\"7F3A-91C2\"}")).toBe("7F3A-91C2");
  });

  it("has none for an error without one, so a client-only error shows no ref", () => {
    expect(errorRefOf(undefined)).toBeNull();
    expect(errorRefOf({ message: "x" })).toBeNull();
    expect(errorRefOf("not json")).toBeNull();
  });

  it("shows nothing that is not a ref", () => {
    expect(errorRefOf({ ref: "<script>" })).toBeNull();
    expect(errorRefOf({ ref: "7f3a-91c2" })).toBeNull();
  });
});
