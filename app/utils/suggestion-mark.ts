import { catalogKey } from "#shared/utils/catalog-key";

// What a combobox's option marks of its text (spec #213, 03-components.md `combobox`): the typed part, where a word of
// the text starts with the first typed word as the Catalog's key reads both. Only the first such word. No import from
// Vue or Nuxt.

const WORD_CHARACTER = /[\p{L}\p{Nd}]/u;
const APOSTROPHE = /['‘’ʼ`´＇]/;

/**
 * Whether a word of the text starts at an index: a letter or a digit with none before it, an apostrophe inside a word
 * not counting as a break.
 * @param text the option's text
 * @param index a position in it
 * @returns true at a word's first character
 */
function startsWord(text: string, index: number): boolean {
  if (!WORD_CHARACTER.test(text[index] ?? ""))
    return false;
  let before = index - 1;
  while (before >= 0 && APOSTROPHE.test(text[before]!))
    before--;
  return before < 0 || !WORD_CHARACTER.test(text[before]!);
}

/**
 * The option's text cut around its typed part.
 * @param text the option's text: a Game's name or a Win Condition
 * @param typed what the Owner has typed in the field
 * @returns the text before the mark, the marked part and the rest; null when no word of the text starts with it
 */
export function suggestionMark(text: string, typed: string): [string, string, string] | null {
  const word = catalogKey(typed).split(" ")[0];
  if (!word || !WORD_CHARACTER.test(word))
    return null;

  for (let start = 0; start < text.length; start++) {
    if (!startsWord(text, start))
      continue;
    for (let end = start + 1; end <= text.length; end++) {
      const key = catalogKey(text.slice(start, end));
      if (key === word && !/\p{M}/u.test(text[end] ?? "")) {
        return [
          text.slice(0, start),
          text.slice(start, end),
          text.slice(end),
        ];
      }
      if (!word.startsWith(key))
        break;
    }
  }
  return null;
}
