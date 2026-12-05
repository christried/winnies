import { describe, expect, it } from "vitest";
import { LANDING_FOR_OWNER, landingPath, WORKSPACE_PATH } from "./landing-path";

describe("landingPath", () => {
  it("is / for a visitor: their Landing is the front page", () => {
    expect(landingPath(false)).toBe("/");
  });

  it("is /home for a signed-in Owner, whose / is the Workspace", () => {
    expect(landingPath(true)).toBe("/home");
    expect(LANDING_FOR_OWNER).toBe("/home");
  });

  it("leaves / to the Workspace, where My Winnies leads", () => {
    expect(WORKSPACE_PATH).toBe("/");
  });
});
