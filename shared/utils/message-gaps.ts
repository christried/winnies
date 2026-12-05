// The completeness check of the message files (spec #483): what one language's file has and another's lacks. Pure, so a
// unit test runs it on the real files and the build calls it (`nuxt.config.ts`).

/** A message file, or a part of one: sentences under nested keys. */
export interface MessageTree {
  [key: string]: string | MessageTree;
}

/** One thing a language's file lacks that another's has. */
export interface MessageGap {
  /** The message's key path, as `t()` takes it. */
  key: string;
  /** The language whose file lacks it. */
  language: string;
  /** What is missing: the whole message, one of its named values, or a matching number of plural forms. */
  problem: "missing" | "named-value" | "plural-forms";
  /** The named value's name, or the plural forms each side has. */
  detail?: string;
}

function flatten(tree: MessageTree, prefix = "", into = new Map<string, string>()) {
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix
      ? `${prefix}.${key}`
      : key;
    if (typeof value === "string")
      into.set(path, value);
    else
      flatten(value, path, into);
  }
  return into;
}

/**
 * The named values a message takes: every `{name}` in it.
 * @param message a message in vue-i18n's format
 * @returns the names, each once
 */
function namedValues(message: string) {
  return new Set([
    ...message.matchAll(/\{\s*(\w+)\s*\}/g),
  ].map(match => match[1]!));
}

function pluralForms(message: string) {
  return message.split("|").length;
}

/**
 * Compares the message files, every pair of them.
 * @param files each language's message file, by its code
 * @returns every gap, in the files' order; empty when they hold the same keys, named values and plural forms
 */
export function messageGaps(files: Record<string, MessageTree>): MessageGap[] {
  const flat = Object.entries(files).map(([language, tree]) => ({
    language,
    messages: flatten(tree),
  }));
  const gaps: MessageGap[] = [];

  for (const reference of flat) {
    for (const other of flat) {
      if (other === reference)
        continue;
      for (const [key, message] of reference.messages) {
        const translated = other.messages.get(key);
        if (translated === undefined) {
          gaps.push({ key, language: other.language, problem: "missing" });
          continue;
        }
        const theirs = namedValues(translated);
        for (const name of namedValues(message)) {
          if (!theirs.has(name)) {
            gaps.push({
              key,
              language: other.language,
              problem: "named-value",
              detail: name,
            });
          }
        }
        // Reported once per pair, on the later language
        if (flat.indexOf(other) > flat.indexOf(reference) && pluralForms(message) !== pluralForms(translated)) {
          gaps.push({
            key,
            language: other.language,
            problem: "plural-forms",
            detail: `${pluralForms(translated)} instead of ${reference.language}'s ${pluralForms(message)}`,
          });
        }
      }
    }
  }

  return gaps;
}

/**
 * The gaps as lines a person reads in a failed build or test.
 * @param gaps what `messageGaps` found
 * @returns one line per gap
 */
export function describeMessageGaps(gaps: readonly MessageGap[]): string {
  return gaps.map((gap) => {
    if (gap.problem === "missing")
      return `- "${gap.key}" is missing in ${gap.language}`;
    if (gap.problem === "named-value")
      return `- "${gap.key}" has no {${gap.detail}} in ${gap.language}`;
    return `- "${gap.key}" has ${gap.detail} plural forms in ${gap.language}`;
  }).join("\n");
}
