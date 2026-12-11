import type { PreviewChoice } from "./preview";
import { describe, expect, it } from "vitest";
import { previewWinnie } from "./preview";

/**
 * One Winnie of the Owner's list, made up.
 * @param id its id, also its name and share code
 * @param lastPlayedAt when it was Last played, or null
 * @param running whether its Total Timer runs
 * @returns its entry, as the list sends it
 */
function winnie(id: string, lastPlayedAt: string | null, running = false): PreviewChoice {
  return {
    id,
    name: id,
    shareCode: id,
    createdAt: "2026-12-01T10:00:00.000Z",
    lastPlayedAt,
    totalRunningSince: running ? lastPlayedAt : null,
  };
}

const OLD = winnie("old", "2026-12-02T10:00:00.000Z");
const NEW = winnie("new", "2026-12-09T10:00:00.000Z");
const NEVER = winnie("never", null);

describe("the Winnie the preview shows", () => {
  it("is the one this device's Workspace had open last", () => {
    expect(previewWinnie([NEW, OLD], "old")).toBe(OLD);
  });

  it("is the one picked on the page, over the Workspace's", () => {
    expect(previewWinnie([NEW, OLD, NEVER], "old", "never")).toBe(NEVER);
  });

  it("is the most recently played when the Workspace's is none of the Owner's", () => {
    expect(previewWinnie([OLD, NEVER, NEW], null)).toBe(NEW);
    expect(previewWinnie([OLD, NEVER, NEW], "deleted")).toBe(NEW);
  });

  it("is a Running one first of all", () => {
    const running = winnie("running", "2026-12-01T10:00:00.000Z", true);
    expect(previewWinnie([NEW, running], null)).toBe(running);
  });

  it("is none without Winnies: the preview shows the Example run's sample", () => {
    expect(previewWinnie([], "old")).toBeNull();
  });
});
