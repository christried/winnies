// A Player's initials (GLOSSARY.md, spec #481): what their chip shows. Shared, so the server's reads and the client's
// prediction of a new Player agree.

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/**
 * The initials of a Player's name: the first grapheme of each of its first two words, upper-cased where the script has
 * case. A grapheme is what a reader sees as one character, so an emoji or a letter with its mark stays whole.
 * @param name the Player's name, as stored (trimmed, never empty)
 * @returns one or two graphemes, such as "BT" for "Big Tom" and "M" for "Max"
 */
export function initials(name: string): string {
  return name.trim()
    .split(/\s+/u)
    .slice(0, 2)
    .map(word => graphemes.segment(word)[Symbol.iterator]().next().value?.segment ?? "")
    .join("")
    .toUpperCase();
}
