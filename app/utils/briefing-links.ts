/** A run of a Briefing's text as typed. */
export interface BriefingText {
  kind: "text";
  text: string;
}

/** A web address in a Briefing: shown as typed, opened at `href`, which is always an http or https address. */
export interface BriefingLink {
  kind: "link";
  text: string;
  href: string;
}

/** One part of a Briefing: plain text or a link, in the order they stand. */
export type BriefingPart = BriefingText | BriefingLink;

// An address runs from its scheme to the first blank, angle bracket or quote, straight or typographic
const ADDRESS = /https?:\/\/[^\s<>"“”„‚‘’«»]+/gi;
// Punctuation that ends a sentence or a clause after an address, rather than the address itself
const TRAILING = new Set([".", ",", ";", ":", "!", "?", "'", "*"]);
const CLOSERS: Record<string, string> = { ")": "(", "]": "[", "}": "{" };

function count(text: string, char: string): number {
  return text.split(char).length - 1;
}

/**
 * The address without what follows it in the sentence: trailing punctuation, and a closing bracket the address does
 * not open itself, so "(see https://a.example/x)" leaves the bracket out and ".../Celeste_(video_game)" keeps it.
 * @param match what the address pattern matched
 * @returns the address alone
 */
function trimAddress(match: string): string {
  let address = match;
  while (address.length > 0) {
    const last = address.at(-1)!;
    const opener = CLOSERS[last];
    if (TRAILING.has(last) || (opener && count(address, last) > count(address, opener)))
      address = address.slice(0, -1);
    else
      break;
  }
  return address;
}

/**
 * Splits a Briefing into plain parts and links (#740, spec #763). A web address (http or https) is a link; every other
 * character is plain text as typed: no Markdown, no HTML, no other scheme.
 * @param briefing the Briefing's text
 * @returns its parts in order, plain and link alternating; none for an empty Briefing
 */
export function briefingParts(briefing: string): BriefingPart[] {
  const parts: BriefingPart[] = [];
  let plainFrom = 0;
  for (const match of briefing.matchAll(ADDRESS)) {
    const address = trimAddress(match[0]);
    // A scheme with nothing after it is no address
    if (!/^https?:\/\/./i.test(address))
      continue;
    if (match.index > plainFrom) {
      parts.push({
        kind: "text",
        text: briefing.slice(plainFrom, match.index),
      });
    }
    parts.push({ kind: "link", text: address, href: address });
    plainFrom = match.index + address.length;
  }
  if (plainFrom < briefing.length) {
    parts.push({
      kind: "text",
      text: briefing.slice(plainFrom),
    });
  }
  return parts;
}
