import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { genreFormProblems } from "./admin-genre";

const en = translatorFor("en");
const de = translatorFor("de");

// The Genres tab's dialog (#836): a Genre without both names and a line, or with one too long, is refused before it is
// sent, under the field, in the reader's language, as the API would refuse it.
describe("genreFormProblems", () => {
  it("lets both names and a line through, counted without the blanks around them", () => {
    expect(genreFormProblems(en, {
      nameEn: " Deckbuilder ",
      nameDe: "x".repeat(40),
      description: "Games of cards.",
    })).toEqual({});
  });

  it("asks for each name and the line when there is none, also when it is only blanks", () => {
    expect(genreFormProblems(en, { nameEn: "  ", nameDe: "", description: " " })).toEqual({
      nameEn: "Name is required.",
      nameDe: "Name is required.",
      description: "Description is required.",
    });
    expect(genreFormProblems(de, { nameEn: "Deckbuilder", nameDe: "Deckbuilder", description: "" })).toEqual({
      description: "Die Beschreibung fehlt.",
    });
  });

  it("refuses a name over 40 characters and a line over 300", () => {
    expect(genreFormProblems(en, {
      nameEn: "x".repeat(41),
      nameDe: "Deckbuilder",
      description: "y".repeat(301),
    })).toEqual({
      nameEn: "Name is too long.",
      description: "Description is too long.",
    });
  });
});
