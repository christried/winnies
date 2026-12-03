import { describe, expect, it } from "vitest";
import { shareLinks } from "./share-links";

// A Winnie's two addresses (#396, #424): the Share menu and the Complete area hand out the same ones.
describe("shareLinks", () => {
  it("builds the Shared View from the origin and the Share Link's slug, and the Overlay under it", () => {
    expect(shareLinks("https://winnies.example", "abc-123")).toEqual({
      view: "https://winnies.example/shared/abc-123",
      overlay: "https://winnies.example/shared/abc-123/overlay",
    });
  });
});
