// The one rule for "the same" in the Catalog (ADR 0011, spec #213): two texts are one Game, or one Win Condition of a
// Game, when their keys are equal. Shared, so the browser and the server agree.
//
// The 2.0 migration (`server/db/migrations/0023_*.sql`) and the Win Conditions' (`0033_*.sql`, #701) make the same key in
// SQL (`catalog_key()`) for the Challenges that existed before them, and their tests hold the two to the same texts: a
// change here is a change there, in a new migration that re-keys the Games and the Win Conditions.

// The apostrophes a game's name is typed with: dropped, so "Assassin's" and "Assassins" are one word. The acute accent
// and the full-width apostrophe are among them, before normalising would make a space or a plain apostrophe of them.
// One of them; the combobox's mark reads a word across them too (`app/utils/suggestion-mark.ts`).
export const APOSTROPHE = /['\u2018\u2019\u02BC`\u00B4\uFF07]/;
const APOSTROPHES = new RegExp(APOSTROPHE.source, "g");

// The combining accents: the marks of the Unicode blocks Combining Diacritical Marks (and its Extended and Supplement),
// Combining Diacritical Marks for Symbols and Combining Half Marks. What a decomposed "é" or "ñ" carries. The marks of
// other scripts are no accents: the Japanese voicing marks stay on their kana.
// eslint-disable-next-line no-misleading-character-class -- a class of combining marks themselves, each removed alone
const COMBINING_ACCENTS = /[\u0300-\u036F\u1AB0-\u1AFF\u1DC0-\u1DFF\u20D0-\u20FF\uFE20-\uFE2F]/g;

// Everything that is not a letter or a decimal digit of some script, in runs.
const NOT_A_WORD = /[^\p{L}\p{Nd}]+/gu;

/**
 * The key of a game's or a Win Condition's text: decomposed (NFKD) with its combining accents removed and composed
 * again, lower-cased, apostrophes removed, every other character that is not a letter or a digit of any script turned
 * into a space, spaces collapsed and trimmed. A text of which nothing is left (emoji or symbols only) keys as its
 * trimmed, lower-cased self.
 * @param text What an Owner typed.
 * @returns The key; equal for "Pokémon" and "pokemon", for "Counter-Strike" and "counter strike".
 */
export function catalogKey(text: string): string {
  const key = text
    .replace(APOSTROPHES, "")
    .normalize("NFKD")
    .replace(COMBINING_ACCENTS, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(NOT_A_WORD, " ")
    .trim();

  return key || text.trim().toLowerCase();
}
