import { describe, expect, it } from "vitest";
import { catalogAddress } from "./admin-catalog-target";

describe("catalogAddress", () => {
  it("is the name fix of the Game or of the Win Condition", () => {
    expect(catalogAddress({ kind: "game", id: "g1", name: "CS2" }, "name")).toBe("/api/admin/catalog/games/g1/name");
    expect(catalogAddress({ kind: "win-condition", id: "w1", name: "No hit" }, "name")).toBe("/api/admin/catalog/win-conditions/w1/name");
  });

  it("is the merge of the Game or of the Win Condition", () => {
    expect(catalogAddress({ kind: "game", id: "g1", name: "CS2" }, "merge")).toBe("/api/admin/catalog/games/g1/merge");
    expect(catalogAddress({ kind: "win-condition", id: "w1", name: "No hit" }, "merge")).toBe("/api/admin/catalog/win-conditions/w1/merge");
  });
});
