import { MAX_WINNIE_NAME_LENGTH } from "../constants";

const COPY_MARK = " (copy)";

/**
 * Names the copy Duplicate Winnie makes: "{name} (copy)", the name part cut so the whole fits a Winnie name.
 * The cut counts the way the name's limit does (UTF-16 units) but never splits an emoji.
 * @param name The original Winnie's name.
 * @returns The copy's name, at most `MAX_WINNIE_NAME_LENGTH` long.
 */
export function winnieCopyName(name: string): string {
  const room = MAX_WINNIE_NAME_LENGTH - COPY_MARK.length;
  const characters = Array.from(name);

  while (characters.join("").length > room)
    characters.pop();

  return `${characters.join("").trimEnd()}${COPY_MARK}`;
}
