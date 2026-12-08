import { describe, expect, it } from "vitest";
import { displayNameSchema } from "./user";

// An Owner's Display name (#613, spec #602): 1 to 30 characters, with the blanks at either end dropped.
describe("displayNameSchema", () => {
  it("drops the blanks at either end", () => {
    expect(displayNameSchema.parse("  Kitty  ")).toBe("Kitty");
  });

  it("takes 1 and 30 characters", () => {
    expect(displayNameSchema.parse("K")).toBe("K");
    expect(displayNameSchema.parse("a".repeat(30))).toBe("a".repeat(30));
  });

  it("refuses an empty name and a name of only blanks with the name's own code", () => {
    for (const name of ["", "   ", "\t\n"]) {
      const refused = displayNameSchema.safeParse(name);
      expect(refused.success).toBe(false);
      expect(refused.error?.issues[0]?.message).toBe("name-required");
    }
  });

  it("refuses 31 characters with the name's own code", () => {
    const refused = displayNameSchema.safeParse("a".repeat(31));
    expect(refused.success).toBe(false);
    expect(refused.error?.issues[0]?.message).toBe("name-too-long");
  });

  it("counts the name without the blanks around it", () => {
    expect(displayNameSchema.parse(`  ${"a".repeat(30)}  `)).toBe("a".repeat(30));
  });

  it("refuses anything but text", () => {
    expect(displayNameSchema.safeParse(42).success).toBe(false);
    expect(displayNameSchema.safeParse(null).success).toBe(false);
  });
});
