import { describe, expect, it } from "vitest";
import { adminPageFailure } from "./admin-page";

// An admin page whose read the API refuses shows the 404 page, never saying the panel is there (#584, spec #566).
describe("adminPageFailure", () => {
  it("is the 404 page for a refused read", () => {
    expect(adminPageFailure(404)).toEqual({ statusCode: 404, fatal: true });
  });

  it("is the 404 page for an id that is no id", () => {
    expect(adminPageFailure(400)).toEqual({ statusCode: 404, fatal: true });
  });

  it("is the 500 page for anything else", () => {
    expect(adminPageFailure(500)).toEqual({ statusCode: 500, fatal: true });
    expect(adminPageFailure(undefined)).toEqual({ statusCode: 500, fatal: true });
  });
});
