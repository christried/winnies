import { describe, expect, it } from "vitest";
import { workspaceBody, workspaceNavForm } from "./workspace-view";

// What the Workspace shows (#399, #402): the welcome only for an Owner whose Winnies loaded and are none; a failed load
// is the 500, never "no Winnies".

describe("workspaceBody", () => {
  it("welcomes an Owner whose Winnies loaded and are none", () => {
    expect(workspaceBody("loaded", 0)).toBe("welcome");
  });

  it("shows the Winnie once there is one", () => {
    expect(workspaceBody("loaded", 1)).toBe("winnie");
    expect(workspaceBody("loaded", 7)).toBe("winnie");
  });

  it("shows the 500 for a failed load, also with no Winnies known", () => {
    expect(workspaceBody("failed", 0)).toBe("failed");
    expect(workspaceBody("failed", 3)).toBe("failed");
  });

  it("does not welcome before the Winnies are loaded", () => {
    expect(workspaceBody("unloaded", 0)).toBe("winnie");
  });
});

describe("workspaceNavForm", () => {
  it("is the signed-out form without an Owner", () => {
    expect(workspaceNavForm(false, "unloaded", 0)).toBe("signed-out");
  });

  it("is the no-winnies form while the welcome shows", () => {
    expect(workspaceNavForm(true, "loaded", 0)).toBe("no-winnies");
  });

  it("is the Owner's full form once there is a Winnie", () => {
    expect(workspaceNavForm(true, "loaded", 2)).toBe("owner");
  });

  it("has no picker or Share with nothing loaded to pick or share", () => {
    expect(workspaceNavForm(true, "failed", 0)).toBe("no-winnies");
  });

  it("keeps the full form when a Try again fails over Winnies already loaded", () => {
    expect(workspaceNavForm(true, "failed", 2)).toBe("owner");
  });
});
