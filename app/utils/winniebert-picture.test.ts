import { describe, expect, it } from "vitest";
import { faceArtLayers } from "./face";
import { winniebertPicture } from "./winniebert-picture";

describe("winniebert as one picture", () => {
  it("draws him Locked in with the headband and no crown", () => {
    const { markup } = winniebertPicture("locked-in", 200);

    expect(markup).toContain("data-part=\"band\"");
    expect(markup).not.toContain("data-part=\"crown\"");
    expect(markup).toContain(faceArtLayers("run-1-locked-in").features);
  });

  it("draws him in Party with the crown, the face's sparkles and no headband", () => {
    const { markup } = winniebertPicture("party", 200);
    const party = faceArtLayers("party");

    expect(markup).toContain("data-part=\"crown\"");
    expect(markup).not.toContain("data-part=\"band\"");
    expect(markup).toContain(party.features);
    for (const accent of party.accents)
      expect(markup).toContain(accent.markup);
  });

  it("is one standalone SVG, sized from the body's width with room for the crown, the lip and the drop", () => {
    const picture = winniebertPicture("locked-in", 200);

    expect(picture.markup).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"[^>]* width="224" height="264"/);
    expect(picture.markup).toMatch(/<\/svg>$/);
    expect({ width: picture.width, height: picture.height }).toEqual({ width: 224, height: 264 });
    // No class and no custom property: the renderer reads neither.
    expect(picture.markup).not.toMatch(/var\(--|class="(?!sparkle)/);
  });
});
