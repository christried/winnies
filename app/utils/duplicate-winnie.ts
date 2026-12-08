import type { QuotaRefusal } from "../../shared/types/quota";
import type { CopyRefusal, MadeCopy, PlayMyselfPrompt } from "./play-myself-prompt";
import type { MessageKey, Translate } from "./translate";
import { winnieCopyName } from "../../shared/utils/winnie-copy-name";
import { playMyselfPrompt } from "./play-myself-prompt";
import { retryMessage, withRetryMessage } from "./retry-in";

/** The success toast of Duplicate Winnie (#187). No action. */
export const DUPLICATED_MESSAGE: MessageKey = "workspace.duplicate.done";

/** The Winnie a Duplicate Winnie was asked for, as the dialog and the refusal name it. */
export interface DuplicateOriginal {
  name: string;
  /** How many Challenges the copy would have taken out of the Challenge Quota. */
  challengeCount: number;
}

interface FailedFetch {
  data?: {
    data?: Partial<QuotaRefusal>;
  };
}

/**
 * A Duplicate Winnie a Quota refused (#413, #187's copy), as the Duplicate dialog shows it (#508). Nothing was copied.
 * The title names the Quota as Play this myself!'s does; the message and the detail are the words of Duplicate's error
 * toast before the dialog, with the prompt's "so nothing was copied": the Winnie Quota's says when to try again, worded once as Create Winnie's (#172); the
 * Challenge Quota's says how many are left, then when the whole Copy fits (#550).
 * @param thrown what `$fetch` threw
 * @param original the Winnie that was to be copied
 * @param now the surface clock's reading, for the wait
 * @param t the reader's translate function, for the Quota's sentence and its wait
 * @returns the refusal, or null when no Quota refused
 */
export function duplicateRefusal(thrown: unknown, original: DuplicateOriginal, now: number, t: Translate): CopyRefusal | null {
  const refusal = (thrown as FailedFetch | null)?.data?.data;
  // Story 32: both Quotas say that nothing was copied, in the words of the prompt's failures; the titles and the
  // Challenge Quota's detail are the prompt's own
  if (refusal?.code === "winnie-quota") {
    return {
      title: t("shared.copyDialog.refused.winnieQuotaTitle", { limit: refusal.limit }),
      message: t("workspace.duplicate.winnieQuota", { name: original.name, limit: refusal.limit }),
      detail: refusal.retryAt
        ? retryMessage(refusal.retryAt, now, t)
        : null,
    };
  }
  if (refusal?.code === "challenge-quota") {
    return {
      title: t("shared.copyDialog.refused.challengeQuotaTitle"),
      message: t("workspace.duplicate.notCopied", { name: original.name }),
      detail: withRetryMessage(t("shared.copyDialog.refused.leftAsked", {
        asked: original.challengeCount,
        left: refusal.left,
        limit: refusal.limit,
      }, original.challengeCount), refusal.retryAt, now, t),
    };
  }
  return null;
}

/** What the Duplicate dialog is built from. The product's are in `WorkspaceDuplicateModal`. */
export interface DuplicateDialogDeps {
  /** The Owner's translate function, for the dialog's own words (`playMyselfPrompt`) and what the API refused. */
  t: Translate;
  /** Sends the name, trimmed; resolves with the Copy or throws what `$fetch` throws. */
  copy: (name: string) => Promise<MadeCopy>;
  /** The surface clock's reading, for the Quotas' wait. */
  now: () => number;
  /** Takes the made Copy: the caller closes the dialog and shows its toast. */
  made: (copy: MadeCopy) => void;
  /** The sentence of a failed request, as Duplicate's error toast said it. */
  failureMessage: (thrown: unknown) => string;
}

/** The Duplicate dialog: Play this myself!'s prompt, started from the Winnie to copy. */
export type DuplicateDialog = Omit<PlayMyselfPrompt, "start"> & {
  /**
   * Starts over with the name prefilled as "{name} (copy)", by the rule Duplicate named its copies with (#413).
   * @param original the Winnie to copy
   */
  start: (original: DuplicateOriginal) => void;
};

/**
 * The Duplicate dialog (#508): the Play this myself! prompt's form in the Workspace, opened by the Winnie menu's
 * Duplicate and the Complete area's "Run it again". The Owner is signed in, so there is no sign-in step; there is no
 * ready step either, the made Copy goes to `made`. A Quota's refusal and a failed request speak Duplicate's words.
 * @param deps the request, the clock, the made Copy's way out and the failure's words
 * @returns the dialog's state and actions
 */
export function duplicateDialog(deps: DuplicateDialogDeps): DuplicateDialog {
  let original: DuplicateOriginal = { name: "", challengeCount: 0 };
  const prompt = playMyselfPrompt({
    t: deps.t,
    copy: deps.copy,
    now: deps.now,
    refusal: (thrown, now) => duplicateRefusal(thrown, original, now, deps.t),
    failureMessage: deps.failureMessage,
    made: deps.made,
  });
  return {
    ...prompt,
    start: (from) => {
      original = from;
      prompt.start(winnieCopyName(from.name));
    },
  };
}
