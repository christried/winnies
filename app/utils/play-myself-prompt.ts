import type { Ref } from "vue";
import type { MaterialIconName } from "./material-icons";
import { computed, ref } from "vue";
import { plural } from "./plural";
import { winnieNameProblem } from "./winnie-name";

/** The Copy as the prompt's ready state (04h) shows it, from what the server answered. */
export interface MadeCopy {
  /** The new Winnie's id, for "Open my Winnie" (#490). */
  id: string;
  name: string;
  /** How many Challenges came along. */
  challengeCount: number;
}

/**
 * Where the prompt stands: one value, so the hand-off's frames are one switch in the component. Its steps today:
 * - `form`: 04b, the name and what comes along; 04f is the form with an `error` on the name
 * - `copying`: 04g, every control locked, close included
 * - `ready`: 04h, the Copy is made
 *
 * The steps still to come extend this union and add their own branch: `signed-out` (04c) and `redirecting` (04d), and a
 * `back` flag on `form` for 04e's chip (#492); `refused` (04i) for either Quota, and `failed` for Gone, an emptied
 * Winnie and a failed request (#491).
 */
export type PlayMyselfStep
  = | { step: "form" }
    | { step: "copying" }
    | { step: "ready"; copy: MadeCopy };

/** What the prompt is built from. The product's are in `SharedPlayMyselfModal`. */
export interface PlayMyselfDeps {
  /** Sends the name, trimmed; resolves with the Copy or throws what `$fetch` throws. */
  copy: (name: string) => Promise<MadeCopy>;
  /** The sentence for a failure the prompt has no state of its own for yet. */
  failureMessage: (thrown: unknown) => string;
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
  /** Any other failure, said under the form until #491 gives each its own state. */
  formError: Ref<string | undefined>;
  /** The Copy is being made: nothing can be pressed and nothing closes the prompt. */
  locked: Readonly<Ref<boolean>>;
  /** Back to the form with the original's name, as when the button opens the prompt. */
  start: (originalName: string) => void;
  /** Takes an edit of the field; an edit takes the field's message away. */
  input: (value: string) => void;
  /** Checks the name and makes the Copy. Resolves true once it is made. */
  submit: () => Promise<boolean>;
}

/** What the server answers a refused name with, in `data`: the validation error's fields. */
interface FailedFetch {
  data?: {
    data?: {
      fieldErrors?: Record<string, string[] | undefined>;
    };
  };
}

/**
 * The Play this myself! prompt (#489, frames 04b, 04f, 04g, 04h): Create Winnie's name rule with "copy" for the
 * empty name, the locked copying step and the ready step. It knows no Nuxt, so a story drives it with fixtures.
 * @param deps the request and the wording of a failure
 * @returns the prompt's state and actions
 */
export function playMyselfPrompt(deps: PlayMyselfDeps): PlayMyselfPrompt {
  const state = ref<PlayMyselfStep>({ step: "form" });
  const name = ref("");
  const error = ref<string>();
  const refusals = ref(0);
  const formError = ref<string>();
  const locked = computed(() => state.value.step === "copying");

  function refuse(message: string) {
    error.value = message;
    refusals.value++;
  }

  function start(originalName: string) {
    state.value = { step: "form" };
    name.value = originalName;
    error.value = undefined;
    formError.value = undefined;
  }

  function input(value: string) {
    name.value = value;
    error.value = undefined;
  }

  async function submit() {
    if (state.value.step !== "form")
      return false;
    formError.value = undefined;
    const problem = winnieNameProblem(name.value, "copy");
    if (problem) {
      refuse(problem);
      return false;
    }
    error.value = undefined;
    state.value = { step: "copying" };
    try {
      state.value = { step: "ready", copy: await deps.copy(name.value.trim()) };
      return true;
    }
    catch (thrown) {
      state.value = { step: "form" };
      const fieldError = (thrown as FailedFetch).data?.data?.fieldErrors?.name?.[0];
      if (fieldError)
        refuse(fieldError);
      else
        formError.value = deps.failureMessage(thrown);
      return false;
    }
  }

  return {
    state,
    name,
    error,
    refusals,
    formError,
    locked,
    start,
    input,
    submit,
  };
}

/** One line of "Comes with you" or "Starts fresh". */
export interface CopyLine {
  icon: MaterialIconName;
  label: string;
  sub: string;
}

/** What the prompt reads of the Shared View's snapshot: the Challenges' Pinned and Target, nothing of their play. */
export interface CopySourceFacts {
  challenges: { pinned: boolean; target: number }[];
}

/**
 * The two lists of 04b, trimmed to what a Copy carries today (#486): no Losses, Notes or Players, and no Owner's name.
 * "Comes with you" counts the snapshot's Challenges, Pins and Counter Targets, and leaves out a line whose count is 0.
 * @param source the snapshot the Shared View shows
 * @returns the lines of each list, in the prototype's order
 */
export function copyContents(source: CopySourceFacts): { keeps: CopyLine[]; fresh: CopyLine[] } {
  const pins = source.challenges.filter(c => c.pinned).length;
  // A Target of 0 is no Counter
  const targets = source.challenges.map(c => c.target).filter(t => t > 0);
  const keeps: CopyLine[] = [
    {
      icon: "format_list_bulleted",
      label: plural(source.challenges.length, "Challenge"),
      sub: "Games and Win Conditions",
    },
    { icon: "swap_vert", label: "Their order", sub: "Exactly as they are here" },
  ];
  if (pins > 0) {
    keeps.push({
      icon: "push_pin",
      label: plural(pins, "Pin"),
      sub: "Still on top",
    });
  }
  if (targets.length > 0) {
    keeps.push({
      icon: "flag",
      label: plural(targets.length, "counter target"),
      sub: `Like 0 / ${targets[0]}`,
    });
  }
  return {
    keeps,
    fresh: [
      { icon: "timer", label: "Every timer", sub: "Total and Challenges at 0:00" },
      { icon: "exposure_zero", label: "Counter counts", sub: "Back to 0, targets kept" },
      { icon: "check_circle", label: "Won states", sub: "Nothing is Won yet" },
    ],
  };
}

/**
 * 04h's body, with the Copy's own Challenge count.
 * @param challengeCount how many Challenges the Copy has
 * @returns the sentence
 */
export function readyLine(challengeCount: number): string {
  return `It’s in your Workspace with ${plural(challengeCount, "Challenge")} in the same order. Every timer is at 0:00, so it’s your run now.`;
}
