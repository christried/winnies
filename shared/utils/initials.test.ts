import { describe, expect, it } from "vitest";
import { initials } from "./initials";

describe("initials", () => {
  it("takes the first letter of each of two words", () => {
    expect(initials("Big Tom")).toBe("BT");
  });

  it("takes one letter of one word", () => {
    expect(initials("Max")).toBe("M");
  });

  it("takes only the first two words of more", () => {
    expect(initials("Mia Sophie von Berg")).toBe("MS");
  });

  it("upper-cases the letters", () => {
    expect(initials("big tom")).toBe("BT");
    expect(initials("élodie ünal")).toBe("ÉÜ");
  });

  it("ignores spaces around and between the words", () => {
    expect(initials("  Big    Tom  ")).toBe("BT");
  });

  it("keeps an emoji whole, also one made of several code points", () => {
    expect(initials("😺 Kitty")).toBe("😺K");
    expect(initials("👩‍👩‍👧 Family")).toBe("👩‍👩‍👧F");
    expect(initials("🇩🇪 Fan")).toBe("🇩🇪F");
  });

  it("keeps a letter with a combining mark whole", () => {
    expect(initials("émile")).toBe("É");
  });

  it("reads scripts without case as they are", () => {
    expect(initials("山田 太郎")).toBe("山太");
    expect(initials("Алексей Смирнов")).toBe("АС");
    expect(initials("علي حسن")).toBe("عح");
  });
});
