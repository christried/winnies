import { describe, expect, it } from "vitest";
import { noteSchema } from "./challenge";

// A Challenge's Note (#581): plain text up to 200 characters, its ends trimmed, its line breaks kept, a blank one none.
describe("noteSchema", () => {
  it("drops the blanks around a note and keeps its line breaks", () => {
    expect(noteSchema.parse("  Any% glitchless\nno wrong warps  ")).toBe("Any% glitchless\nno wrong warps");
  });

  it("makes a note of only blanks no note", () => {
    expect(noteSchema.parse("")).toBeNull();
    expect(noteSchema.parse(" \n\t ")).toBeNull();
    expect(noteSchema.parse(null)).toBeNull();
  });

  it("takes 200 characters and refuses 201 with the note's own code", () => {
    expect(noteSchema.parse("a".repeat(200))).toBe("a".repeat(200));
    const refused = noteSchema.safeParse("a".repeat(201));
    expect(refused.success).toBe(false);
    expect(refused.error?.issues[0]?.message).toBe("note-too-long");
  });

  it("counts the note without the blanks around it", () => {
    expect(noteSchema.parse(`  ${"a".repeat(200)}  `)).toBe("a".repeat(200));
  });

  it("keeps markup as the text it is", () => {
    expect(noteSchema.parse("<b>bold</b> [link](https://example.com)")).toBe("<b>bold</b> [link](https://example.com)");
  });
});
