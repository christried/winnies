import type { Ref } from "vue";
import type { QuotaRefusal } from "../../shared/types/quota";
import type { SignInProvider } from "../../shared/utils/sign-in-provider";
import type { MaterialIconName } from "./material-icons";
import type { Translate } from "./translate";
import { computed, ref } from "vue";
import { serverFieldError } from "./api-error";
import { isNetworkFailure } from "./connection";
import { retryMessage, withRetryMessage } from "./retry-in";
import { SIGN_IN_WORDS } from "./sign-in-words";
import { winnieNameProblem } from "./winnie-name";

/** The Copy as the prompt's ready state (04h) shows it, from what the server answered. */
export interface MadeCopy {
  /** The new Winnie's id, for "Open my Winnie" (#490). */
  id: string;
  name: string;
  /** How many Challenges came along. */
  challengeCount: number;
}

/** 04i (#491): a Quota refused the Copy, so nothing was copied. Worded once when the step opens; it does not count down. */
export interface CopyRefusal {
  /** "That’s 10 for today", or the Challenge Quota's "Not enough Challenges left today". */
  title: string;
  /** The Quota's sentence, shown bold: "You can create 10 Winnies per day." */
  message: string;
  /** "Try again in 3 h 12 min.", or "It has 3 Challenges, and you have 2 of today’s 200 left."; null without a time. */
  detail: string | null;
}

/**
 * Why no Copy was made when no Quota refused (#491): the Winnie was deleted (`gone`) or emptied of its Challenges
 * (`emptied`) while the prompt was open, which no retry mends, or the request failed (`request`), which Try again sends
 * again with the name kept.
 */
export interface CopyFailure {
  reason: "gone" | "emptied" | "request";
  message: string;
}

/**
 * Where the prompt stands: one value, so the hand-off's frames are one switch in the component. Its steps today:
 * - `signed-out`: 04c, why a Copy needs an account, the three steps and the two sign-ins, Discord and Twitch (#574)
 * - `redirecting`: 04d, the browser is on its way to `provider`, every control locked, close included
 * - `form`: 04b, the name and what comes along; 04f is the form with an `error` on the name; 04e is the form with
 *   `back`, the Viewer just back from the sign-in the prompt sent them to
 * - `copying`: 04g, every control locked, close included
 * - `ready`: 04h, the Copy is made
 * - `refused`: 04i, a Quota refused; the form is replaced
 * - `failed`: no Copy for another reason; a failed request keeps the form and its name, and its action is Try again
 */
export type PlayMyselfStep
  = | { step: "signed-out" }
    | { step: "redirecting"; provider: SignInProvider }
    | { step: "form"; back?: boolean }
    | { step: "copying" }
    | { step: "ready"; copy: MadeCopy }
    | { step: "refused"; refusal: CopyRefusal }
    | { step: "failed"; failure: CopyFailure };

/** The Viewer's account, for a prompt whose Viewer may be signed out: the Shared View's (#492). */
export interface PlayMyselfAccount {
  /** Whether the Viewer is signed in, asked each time the prompt starts. */
  signedIn: () => boolean;
  /**
   * Starts the sign-in with a provider that comes back to this prompt. Resolves true when the browser is on its way
   * there, false when the sign-in could not start. It shows nothing itself: a toast lies under the open prompt, out
   * of reach.
   */
  signIn: (provider: SignInProvider) => Promise<boolean>;
}

/** What the prompt is built from. The product's are in `SharedPlayMyselfModal`. */
export interface PlayMyselfDeps {
  /**
   * The reader's translate function: a refusal or a failure is worded with it when its step opens, in the language the
   * page speaks then: a Quota's sentence and wait, and the name's code included.
   */
  t: Translate;
  /** Sends the name, trimmed; resolves with the Copy or throws what `$fetch` throws. */
  copy: (name: string) => Promise<MadeCopy>;
  /** The surface clock's reading, for the Winnie Quota's wait. */
  now: () => number;
  /**
   * The Viewer's account and its sign-in. Without it the prompt is for someone who is signed in, the Duplicate dialog's
   * Owner (#508): it never shows the sign-in.
   */
  account?: PlayMyselfAccount;
  /**
   * Words a Quota's refusal in the caller's own words (the Duplicate dialog's, #508). Without it, or when it returns
   * null, the prompt's own words speak.
   */
  refusal?: (thrown: unknown, now: number) => CopyRefusal | null;
  /** The sentence of a failed request that Try again may mend, in the caller's own words (#508). */
  failureMessage?: (thrown: unknown) => string;
  /**
   * Takes the made Copy instead of the ready step (the Duplicate dialog, #508): the prompt goes back to its form, and the
   * caller closes it.
   */
  made?: (copy: MadeCopy) => void;
}

/** The state and the actions of one Play this myself! prompt. */
export interface PlayMyselfPrompt {
  state: Ref<PlayMyselfStep>;
  /** The name in the field, kept across steps so a failure never costs it. */
  name: Ref<string>;
  /** The message on the field (04f). */
  error: Ref<string | undefined>;
  /** Goes up on every refused submit of the name, so the field shakes each time. */
  refusals: Ref<number>;
  /** A sign-in that could not start, said under the two sign-in buttons, which are also the way to try again. */
  signInError: Ref<string | undefined>;
  /** The Copy is being made, or the browser is leaving for a provider: nothing can be pressed and nothing closes the prompt. */
  locked: Readonly<Ref<boolean>>;
  /**
   * Starts over with the original's name, as when the button opens the prompt: the form for a signed-in Viewer, the
   * signed-out step for anyone else.
   * @param originalName the Winnie's name, which the field starts with
   * @param back the Viewer is just back from the sign-in this prompt sent them to (04e); only a signed-in Viewer is
   */
  start: (originalName: string, back?: boolean) => void;
  /** A sign-in button on the signed-out step. Resolves true when the browser is on its way to the provider. */
  signIn: (provider: SignInProvider) => Promise<boolean>;
  /** The page is shown again without having left for good (the browser's Back from the provider): the sign-in is offered again. */
  cameBack: () => void;
  /** Takes an edit of the field; an edit takes the field's message away. */
  input: (value: string) => void;
  /**
   * Whether a hold of the confirm may start (#509): on the form or as Try again, with a name that can be sent. A name
   * that can't shows the field's error, so the field shakes, and nothing is sent.
   */
  check: () => boolean;
  /** Checks the name and makes the Copy, from the form or as Try again. Resolves true once it is made. */
  submit: () => Promise<boolean>;
}

/**
 * What `$fetch` throws when the Copy's request fails, as far as the prompt reads it: the status, and in the answer's
 * `data` a Quota's refusal or another code.
 */
interface FailedCopyRequest {
  statusCode?: number;
  data?: {
    data?: Partial<Omit<QuotaRefusal, "code">> & {
      code?: QuotaRefusal["code"] | "no-challenges";
    };
  };
}

/**
 * What the prompt says of a Copy that failed with anything but a name the server refused (#491). The Quotas word their
 * refusal as Create Winnie and Duplicate do (#172, #413): the relative wait, never "midnight".
 * The Challenge Quota's sentence counts the Challenges the server tried to copy (`asked`), which can be more or fewer
 * than the page last showed, and ends with when the whole Copy fits (#550).
 * A Gone or emptied Winnie no Try again can mend; a request that got no answer for lack of network, or a server error,
 * Try again may. Each says that nothing was copied.
 * @param t the reader's translate function
 * @param thrown what `$fetch` threw
 * @param now the surface clock's reading, for the wait
 * @param words the caller's own words for a refusal and a failed request, when it has them
 * @returns the `refused` or `failed` step
 */
function stepAfterFailedCopy(t: Translate, thrown: unknown, now: number, words: Pick<PlayMyselfDeps, "refusal" | "failureMessage">): PlayMyselfStep {
  const failed = thrown as FailedCopyRequest | null;
  const own = words.refusal?.(thrown, now);
  if (own)
    return { step: "refused", refusal: own };
  const refusal = failed?.data?.data;
  if (refusal?.code === "winnie-quota") {
    return {
      step: "refused",
      refusal: {
        title: t("shared.copyDialog.refused.winnieQuotaTitle", { limit: refusal.limit }),
        message: t("errors.winnieQuota", { limit: refusal.limit }),
        detail: refusal.retryAt
          ? retryMessage(refusal.retryAt, now, t)
          : null,
      },
    };
  }
  if (refusal?.code === "challenge-quota") {
    return {
      step: "refused",
      refusal: {
        title: t("shared.copyDialog.refused.challengeQuotaTitle"),
        message: t("errors.challengeQuota", { limit: refusal.limit }),
        detail: withRetryMessage(refusal.asked === undefined
          ? t("shared.copyDialog.refused.left", { left: refusal.left, limit: refusal.limit })
          : t("shared.copyDialog.refused.leftAsked", { asked: refusal.asked, left: refusal.left, limit: refusal.limit }, refusal.asked), refusal.retryAt, now, t),
      },
    };
  }
  if (failed?.statusCode === 404) {
    return {
      step: "failed",
      failure: {
        reason: "gone",
        message: t("shared.copyDialog.failed.gone"),
      },
    };
  }
  if (refusal?.code === "no-challenges") {
    return {
      step: "failed",
      failure: {
        reason: "emptied",
        message: t("shared.copyDialog.failed.emptied"),
      },
    };
  }
  return {
    step: "failed",
    failure: {
      reason: "request",
      message: words.failureMessage?.(thrown)
        ?? (isNetworkFailure(thrown)
          ? t("shared.copyDialog.failed.offline")
          : t("shared.copyDialog.failed.request")),
    },
  };
}

/**
 * Whether the prompt takes a submit: on the form, and after a failed request, as Try again.
 * @param state where the prompt stands
 * @returns true when Make my copy or Try again is offered
 */
export function canSubmit(state: PlayMyselfStep): boolean {
  return state.step === "form" || (state.step === "failed" && state.failure.reason === "request");
}

/**
 * The Play this myself! prompt (#489, frames 04b, 04f, 04g, 04h): Create Winnie's name rule with "copy" for the
 * empty name, the locked copying step and the ready step. A signed-out Viewer gets the sign-in instead (#492, frames
 * 04c, 04d) and finds the form again once back (04e). A Quota's refusal is 04i, and a Gone or emptied Winnie or a
 * failed request says why no Copy was made (#491). It knows no Nuxt, so a component test drives it with fixtures.
 * @param deps the request, the clock for a refusal's wait, and the sign-in
 * @returns the prompt's state and actions
 */
export function playMyselfPrompt(deps: PlayMyselfDeps): PlayMyselfPrompt {
  const { account } = deps;
  const signedIn = () => account?.signedIn() ?? true;
  const state = ref<PlayMyselfStep>(signedIn()
    ? { step: "form" }
    : { step: "signed-out" });
  const name = ref("");
  const error = ref<string>();
  const refusals = ref(0);
  const signInError = ref<string>();
  const locked = computed(() => state.value.step === "copying" || state.value.step === "redirecting");

  function refuse(message: string) {
    error.value = message;
    refusals.value++;
  }

  function start(originalName: string, back = false) {
    if (!signedIn())
      state.value = { step: "signed-out" };
    else if (back)
      state.value = { step: "form", back: true };
    else
      state.value = { step: "form" };
    name.value = originalName;
    error.value = undefined;
    signInError.value = undefined;
  }

  function input(value: string) {
    name.value = value;
    error.value = undefined;
  }

  async function signIn(provider: SignInProvider) {
    if (state.value.step !== "signed-out" || !account)
      return false;
    signInError.value = undefined;
    state.value = { step: "redirecting", provider };
    if (await account.signIn(provider))
      return true;
    state.value = { step: "signed-out" };
    signInError.value = deps.t(SIGN_IN_WORDS[provider].failed);
    return false;
  }

  function cameBack() {
    if (state.value.step === "redirecting")
      state.value = { step: "signed-out" };
  }

  function check() {
    if (!canSubmit(state.value))
      return false;
    const problem = winnieNameProblem(deps.t, name.value, "copy");
    if (problem) {
      refuse(problem);
      return false;
    }
    return true;
  }

  async function submit() {
    if (!check())
      return false;
    error.value = undefined;
    state.value = { step: "copying" };
    try {
      const copy = await deps.copy(name.value.trim());
      if (deps.made) {
        state.value = { step: "form" };
        deps.made(copy);
      }
      else {
        state.value = { step: "ready", copy };
      }
      return true;
    }
    catch (thrown) {
      const fieldError = serverFieldError(thrown, "name", deps.t);
      if (fieldError) {
        state.value = { step: "form" };
        refuse(fieldError);
      }
      else {
        state.value = stepAfterFailedCopy(deps.t, thrown, deps.now(), {
          refusal: deps.refusal,
          failureMessage: deps.failureMessage,
        });
      }
      return false;
    }
  }

  return {
    state,
    name,
    error,
    refusals,
    signInError,
    locked,
    start,
    signIn,
    cameBack,
    input,
    check,
    submit,
  };
}

/**
 * The query parameter that tells the Shared View to open the prompt on arrival (#492): the sign-in's return path
 * carries it, and the page takes it out of the address once read.
 */
export const PLAY_MARKER = "play";

/**
 * Where the sign-in started from the prompt comes back to: the same Shared View, with the marker.
 * @param sharedViewPath the Shared View's own path, without a query
 * @returns the return path for the sign-in
 */
export function playReturnPath(sharedViewPath: string): string {
  return `${sharedViewPath}?${PLAY_MARKER}=1`;
}

/**
 * 04e's chip. It names the Viewer's own display name, never anyone else's.
 * @param t the reader's translate function
 * @param viewerName the signed-in Viewer's display name
 * @returns the sentence
 */
export function backLine(t: Translate, viewerName: string): string {
  return t("shared.copyDialog.back", { name: viewerName });
}

/** One line of "Comes with you" or "Starts fresh". */
export interface CopyLine {
  icon: MaterialIconName;
  label: string;
  sub: string;
}

/**
 * What the prompt reads of the Shared View's snapshot: the Winnie's Briefing and the Challenges' Pinned, Target and
 * note, nothing of their play.
 */
export interface CopySourceFacts {
  briefing: string | null;
  challenges: { pinned: boolean; target: number; note: string | null }[];
}

/**
 * The two lists of 04b, trimmed to what a Copy carries today (#486, #583): no Losses or Players, and no Owner's name.
 * "Comes with you" counts the snapshot's Challenges, Pins, Counter Targets and Notes, and leaves out a line whose count is 0.
 * The Notes' line is where the dialog says "Notes come along too.", and a Briefing (#740) adds the last line, which
 * says it comes along.
 * @param t the reader's translate function
 * @param source the snapshot the Shared View shows
 * @returns the lines of each list, in the prototype's order
 */
export function copyContents(t: Translate, source: CopySourceFacts): { keeps: CopyLine[]; fresh: CopyLine[] } {
  const pins = source.challenges.filter(c => c.pinned).length;
  // A Target of 0 is no Counter
  const targets = source.challenges.map(c => c.target).filter(t => t > 0);
  const notes = source.challenges.filter(c => c.note !== null).length;
  const keeps: CopyLine[] = [
    {
      icon: "format_list_bulleted",
      label: t("shared.copyDialog.keeps.challenges", { count: source.challenges.length }, source.challenges.length),
      sub: t("shared.copyDialog.keeps.challengesSub"),
    },
    {
      icon: "swap_vert",
      label: t("shared.copyDialog.keeps.order"),
      sub: t("shared.copyDialog.keeps.orderSub"),
    },
  ];
  if (pins > 0) {
    keeps.push({
      icon: "push_pin",
      label: t("shared.copyDialog.keeps.pins", { count: pins }, pins),
      sub: t("shared.copyDialog.keeps.pinsSub"),
    });
  }
  if (targets.length > 0) {
    keeps.push({
      icon: "flag",
      label: t("shared.copyDialog.keeps.targets", { count: targets.length }, targets.length),
      sub: t("shared.copyDialog.keeps.targetsSub", { target: targets[0] }),
    });
  }
  if (notes > 0) {
    keeps.push({
      icon: "sticky_note_2",
      label: t("shared.copyDialog.keeps.notes", { count: notes }, notes),
      sub: t("shared.copyDialog.keeps.notesSub"),
    });
  }
  if (source.briefing !== null) {
    keeps.push({
      icon: "assignment",
      label: t("shared.copyDialog.keeps.briefing"),
      sub: t("shared.copyDialog.keeps.briefingSub"),
    });
  }
  return {
    keeps,
    fresh: [
      {
        icon: "timer",
        label: t("shared.copyDialog.fresh.timers"),
        sub: t("shared.copyDialog.fresh.timersSub"),
      },
      {
        icon: "exposure_zero",
        label: t("shared.copyDialog.fresh.counts"),
        sub: t("shared.copyDialog.fresh.countsSub"),
      },
      {
        icon: "check_circle",
        label: t("shared.copyDialog.fresh.wons"),
        sub: t("shared.copyDialog.fresh.wonsSub"),
      },
    ],
  };
}

/**
 * 04h's body, with the Copy's own Challenge count.
 * @param t the reader's translate function
 * @param challengeCount how many Challenges the Copy has
 * @returns the sentence
 */
export function readyLine(t: Translate, challengeCount: number): string {
  return t("shared.copyDialog.ready", { count: challengeCount }, challengeCount);
}

/**
 * What the prompt's live region says of a step (#491, story 50): copying, ready, refused and failed are announced; the
 * form says nothing, its name errors are alerts of their own.
 * @param t the reader's translate function
 * @param state where the prompt stands
 * @returns the sentence, or "" for the form
 */
export function promptAnnouncement(t: Translate, state: PlayMyselfStep): string {
  switch (state.step) {
    case "copying":
      return t("shared.copyDialog.busy");
    case "ready":
      return `${t("shared.copyDialog.readyTitle")} ${readyLine(t, state.copy.challengeCount)}`;
    case "refused":
      return [`${state.refusal.title}.`, state.refusal.message, state.refusal.detail].filter(Boolean).join(" ");
    case "failed":
      return state.failure.message;
    default:
      return "";
  }
}
