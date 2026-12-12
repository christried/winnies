/**
 * What the counter of a text input shows and whether it is over the limit. The length is the string's UTF-16 length,
 * as zod's `.max` counts it, so the counter turns Cherry exactly when the validation would refuse.
 * @param value the text in the input
 * @param limit the most characters the field allows
 * @param o how it counts
 * @param o.trim count the text without the blanks around it, for a field whose schema trims before it checks the length
 *   (the Briefing's, #766), so the count and the check agree
 * @returns the `n / limit` text and whether `n` is above the limit (at the limit is not over)
 */
export function counterState(value: string, limit: number, o: { trim?: boolean } = {}): { text: string; over: boolean } {
  const length = (o.trim
    ? value.trim()
    : value).length;
  return { text: `${length} / ${limit}`, over: length > limit };
}

/**
 * Whether a text is digits only, or empty: no sign, no point, no exponent, no space (#662).
 * @param text the text to check, a whole value or a piece typed into one
 * @returns whether every character is a digit
 */
export function onlyDigits(text: string): boolean {
  return /^\d*$/.test(text);
}

/**
 * Whether a number input with `digits` takes a text: digits only, and at most `max` of them (#662). No sign, no point and
 * no exponent, so a Target can never be typed past what the server takes.
 * @param text the native input's `value`, or `null` for text the browser cannot read as a number
 * @param max the most digits the field takes
 * @returns whether the text stands
 */
export function fitsDigits(text: string | null, max: number): boolean {
  return text !== null && onlyDigits(text) && text.length <= max;
}

/**
 * The value a number input hands to `v-model`: a number when the raw text parses, else `""`. `""` is today's contract:
 * the add row's zod `preprocess` maps it to `undefined`.
 * @param raw the native input's `value`
 * @returns the number, or `""` for an empty or unparsable string
 */
export function numberValue(raw: string): number | "" {
  if (raw === "")
    return "";
  const n = Number(raw);
  return Number.isNaN(n)
    ? ""
    : n;
}
