/**
 * A count with its noun: "1 minute", "2 minutes", "0 Challenges".
 *
 * @param n the count
 * @param word the noun in the singular; its plural adds an s
 * @returns the count and the noun
 */
export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1
    ? ""
    : "s"}`;
}
