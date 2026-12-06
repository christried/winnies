import type { Translate } from "./translate";
import { MAX_WINNIE_NAME_LENGTH } from "../../shared/constants";
import { counterState } from "./text-input";

/** How close to the limit the soft counter appears (#172). */
const SOFT_COUNTER_WINDOW = 10;

/**
 * The counter of a soft-limited field (#172): hidden further than 10 characters from the limit, `n / max` from there
 * on, and over (Cherry) past the limit. The field itself takes any length; the submit refuses.
 * @param value the text in the field
 * @param limit the most characters the field keeps
 * @returns the counter to show, or null for none
 */
export function softCounter(value: string, limit: number): { text: string; over: boolean } | null {
  return value.length < limit - SOFT_COUNTER_WINDOW
    ? null
    : counterState(value, limit);
}

/**
 * What a submit of this Winnie name is refused with, in the words of #187 and #172. The name counts as the server
 * keeps it, trimmed. The server checks the same limit with its own wording (`winnieNameSchema`), which the UI never
 * reaches for these two cases.
 * @param t the reader's translate function
 * @param value the text in the field
 * @param what what is being named: a Winnie, or Play this myself!'s copy (#489)
 * @returns the message, or null when the name can be sent
 */
export function winnieNameProblem(t: Translate, value: string, what: "Winnie" | "copy" = "Winnie"): string | null {
  const name = value.trim();
  if (name.length === 0) {
    return t(what === "copy"
      ? "workspace.winnieName.emptyCopy"
      : "workspace.winnieName.empty");
  }
  if (name.length > MAX_WINNIE_NAME_LENGTH)
    return t("workspace.winnieName.tooLong", { max: MAX_WINNIE_NAME_LENGTH, count: name.length });
  return null;
}

/** What a rename does with its text (#186): nothing, a refusal with its message, or a save of the trimmed name. */
export type RenameOutcome = { action: "cancel" } | { action: "refuse"; message: string } | { action: "save"; name: string };

/**
 * The summary's rename rule (#186, #412): an empty or unchanged name cancels silently, which makes opening the rename by
 * accident cost nothing; a name past the limit is refused as Create Winnie refuses it; any other is sent trimmed.
 * @param t the Owner's translate function, for the refusal
 * @param draft the text in the rename's input
 * @param current the Winnie's name now
 * @returns what to do with the draft
 */
export function renameOutcome(t: Translate, draft: string, current: string): RenameOutcome {
  const name = draft.trim();
  if (name === "" || name === current)
    return { action: "cancel" };
  const problem = winnieNameProblem(t, name);
  return problem
    ? { action: "refuse", message: problem }
    : { action: "save", name };
}
