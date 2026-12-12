import { describe, expect, it } from "vitest";
import { briefingSchema } from "./winnie";

// A Winnie's Briefing (spec #763, #740): plain text up to 1000 characters, by the Note's rules: its ends trimmed, its
// line breaks kept, a blank one none.
describe("briefingSchema", () => {
  it("drops the blanks around a Briefing and keeps its line breaks", () => {
    expect(briefingSchema.parse("  Download everything first.\nPlay the tutorial.  "))
      .toBe("Download everything first.\nPlay the tutorial.");
  });

  it("makes a Briefing of only blanks no Briefing", () => {
    expect(briefingSchema.parse("")).toBeNull();
    expect(briefingSchema.parse(" \n\t ")).toBeNull();
    expect(briefingSchema.parse(null)).toBeNull();
  });

  it("takes 1000 characters and refuses 1001 with the Briefing's own code", () => {
    expect(briefingSchema.parse("a".repeat(1000))).toBe("a".repeat(1000));
    const refused = briefingSchema.safeParse("a".repeat(1001));
    expect(refused.success).toBe(false);
    expect(refused.error?.issues[0]?.message).toBe("briefing-too-long");
  });

  it("counts the Briefing without the blanks around it", () => {
    expect(briefingSchema.parse(`  ${"a".repeat(1000)}  `)).toBe("a".repeat(1000));
  });

  it("keeps markup as the text it is", () => {
    expect(briefingSchema.parse("<b>bold</b> [link](https://example.com)")).toBe("<b>bold</b> [link](https://example.com)");
  });
});
